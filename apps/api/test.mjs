import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp, rm, readdir, readFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';

test('kimlik doğrulama, token yenileme, içerik yaşam döngüsü', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'philoshelf-'));
  const socket = net.createServer();
  await new Promise((r) => socket.listen(0, '127.0.0.1', r));
  const port = socket.address().port;
  await new Promise((r) => socket.close(r));
  let child;
  const start = async () => {
    child = spawn(process.execPath, ['apps/api/server.mjs'], {
      env: {
        ...process.env,
        DATA_DIR: dir,
        NEWSLETTER_PREVIEW_DIR: dir,
        NEWSLETTER_ORIGIN: 'http://localhost:5173',
        RESEND_API_KEY: '',
        PORT: String(port),
        AUTH_SECRET: 'test-auth-secret',
      },
      stdio: 'ignore',
    });
    for (let i = 0; i < 100; i++) {
      try {
        if ((await fetch(`http://127.0.0.1:${port}/api/health`)).ok) return;
      } catch {}
      await new Promise((r) => setTimeout(r, 30));
    }
    throw Error('API başlamadı');
  };
  const stop = () => new Promise((r) => {
    child.once('exit', r);
    child.kill();
  });
  const req = (p, method = 'GET', b, token) =>
    fetch(`http://127.0.0.1:${port}/api${p}`, {
      method,
      headers: {
        ...(token ? {Authorization: `Bearer ${token}`} : {}),
        'Content-Type': 'application/json',
      },
      ...(b ? {body: JSON.stringify(b)} : {}),
    });

  try {
    await start();
    const bookPath = '/books/2027';
    const suggestion = {guestName:'Okur',reader: crypto.randomUUID(), title: 'Dönüşüm', author: 'Franz Kafka', reason: 'Yabancılaşmayı çok iyi anlatıyor.'};
    assert.equal((await req(bookPath, 'POST', {...suggestion, title:' '})).status, 400);
    for (const reason of [undefined, '  ', 'a'.repeat(501)]) {
      assert.equal((await req(bookPath, 'POST', {...suggestion, reason})).status, 400);
    }
    const firstBook = await (await req(bookPath, 'POST', suggestion)).json();
    assert.ok(firstBook.id);
    const updated = await (await req(bookPath, 'POST', {...suggestion, id:firstBook.id, title:'Dava'})).json();
    assert.deepEqual(updated, {id:firstBook.id, title:'Dava', author:'Franz Kafka', reason:suggestion.reason});
    const second = await (await req(bookPath, 'POST', {...suggestion,title:'Şato'})).json();
    const third = await (await req(bookPath, 'POST', suggestion)).json();
    assert.equal((await req(bookPath, 'POST', suggestion)).status,409);
    assert.equal((await req(bookPath, 'POST', {...suggestion,id:second.id,reader:crypto.randomUUID()})).status,404);
    const other = await (await req(bookPath, 'POST', {...suggestion, reader:crypto.randomUUID()})).json();
    assert.notEqual(other.id, firstBook.id);
    assert.deepEqual(await (await req(bookPath)).json(), [other, third, second, updated]);


    assert.equal((await req('/admin/links', 'GET', null)).status, 401);
    assert.equal(
      (await req('/admin/login', 'POST', {email: 'wrong@example.com', password: 'Sarikedi98!'})).status,
      401
    );

    const login = await req('/admin/login', 'POST', {
      email: 'altuncansu98@gmail.com',
      password: 'Sarikedi98!',
    });
    assert.equal(login.status, 200);
    let tokens = await login.json();
    assert.ok(tokens.accessToken);
    assert.ok(tokens.refreshToken);

    assert.equal((await req('/admin/links', 'GET', null, tokens.accessToken)).status, 200);

    const subscription = {email:'reader@example.org',consent:true};
    const subscribe = '/newsletter/subscribe';
    const panel = '/admin/newsletter';
    const list = async () => (await req(panel,'GET',null,tokens.accessToken)).json();
    const sendBulletin = () => req(panel,'POST',{subject:'Kitap kulübü',content:'Yeni seçim',count:1},tokens.accessToken);
    async function mailToken(action) {
      for (let i=0;i<50;i++) {
        for (const file of (await readdir(dir)).filter(name=>name.endsWith('.json'))) {
          const message = await readFile(path.join(dir,file),'utf8');
          const match = message.match(new RegExp('#'+action+'/([a-f0-9]{64})'));
          if (match) return {secret:match[1]};
        }
        await new Promise(resolve=>setTimeout(resolve,40));
      }
      assert.fail('Bülten bağlantısı bulunamadı');
    }
    assert.equal((await req(panel)).status,401);
    assert.equal((await req(subscribe,'POST',{...subscription,consent:false})).status,400);
    assert.equal((await req(subscribe,'POST',subscription)).status,202);
    assert.equal((await list()).subscribers.length,0);
    assert.equal((await sendBulletin()).status,409);
    const confirmToken = await mailToken('onay');
    assert.equal((await req('/newsletter/onay','POST',confirmToken)).status,200);
    assert.equal((await req('/newsletter/onay','POST',confirmToken)).status,400);
    assert.equal((await list()).subscribers[0].email,subscription.email);
    assert.equal((await sendBulletin()).status,202);
    assert.equal((await sendBulletin()).status,409);
    const unsubscribeToken = await mailToken('ayril');
    assert.equal((await req('/newsletter/ayril','POST',unsubscribeToken)).status,200);
    assert.ok((await list()).subscribers[0].departed);
    assert.equal((await sendBulletin()).status,409);

    const refreshed = await req('/admin/refresh', 'POST', {refreshToken: tokens.refreshToken});
    assert.equal(refreshed.status, 200);
    const next = await refreshed.json();
    assert.ok(next.accessToken);
    assert.ok(next.refreshToken);
    assert.equal(
      (await req('/admin/refresh', 'POST', {refreshToken: tokens.refreshToken})).status,
      401
    );
    tokens = next;

    const link = {
      title: 'Okuma listesi',
      description: 'Kitaplar',
      category: 'Kitap',
      url: 'https://example.com',
      position: 1,
      active: false,
    };
    let r = await req('/admin/links', 'POST', link, tokens.accessToken);
    assert.equal(r.status, 201);
    const {id} = await r.json();
    assert.equal((await (await req('/public')).json()).links.length, 0);
    assert.equal((await req('/admin/links', 'PUT', link, tokens.accessToken)).status, 404);
    assert.equal(
      (await req('/admin/links/' + id, 'PUT', {...link, active: true}, tokens.accessToken)).status,
      200
    );
    assert.equal((await (await req('/public')).json()).links[0].title, link.title);
    assert.equal(
      (await req('/admin/links', 'POST', {...link, url: 'javascript:alert(1)'}, tokens.accessToken)).status,
      400
    );
    assert.equal(
      (await req('/admin/profile', 'PUT', {name: 'Yeni profil', bio: 'Merhaba'}, tokens.accessToken)).status,
      200
    );

    await stop();
    await start();
    assert.deepEqual(await (await req(bookPath)).json(), [other, third, second, updated]);


    const again = await req('/admin/login', 'POST', {
      email: 'altuncansu98@gmail.com',
      password: 'Sarikedi98!',
    });
    assert.equal(again.status, 200);
    tokens = await again.json();

    const data = await (await req('/public')).json();
    assert.equal(data.profile.name, 'Yeni profil');
    assert.equal(data.links.length, 1);
    assert.equal((await req('/admin/links/' + id, 'DELETE', null, tokens.accessToken)).status, 200);
    assert.equal((await (await req('/public')).json()).links.length, 0);
    assert.equal((await req('/admin/links/' + id, 'DELETE', null, tokens.accessToken)).status, 404);

    assert.equal((await req('/admin/logout', 'POST', {refreshToken: tokens.refreshToken})).status, 200);
    assert.equal(
      (await req('/admin/refresh', 'POST', {refreshToken: tokens.refreshToken})).status,
      401
    );

    // 30 günlük seri & kullanıcı ilerleme akışı
    const seriesPublic = await (await req('/series')).json();
    assert.equal(seriesPublic.config.total_days, 30);
    assert.equal(seriesPublic.days.length, 30);
    assert.equal(seriesPublic.user, null);

    const adminRelogin = await (await req('/admin/login', 'POST', {
      email: 'altuncansu98@gmail.com',
      password: 'Sarikedi98!',
    })).json();

    assert.equal(
      (await req('/admin/series/config', 'PUT', {
        title: '15 Dakikalık Felsefe Serisi',
        subtitle: 'Her gün 15 dakika okuma',
        duration_minutes: 15,
      }, adminRelogin.accessToken)).status,
      200
    );
    assert.equal(
      (await req('/admin/series/days/1', 'PUT', {
        title: 'Sokrates ve Merak',
        description: 'İlk 15 dakikalık başlangıç.',
        url: 'https://youtube.com/watch?v=test123',
        duration_minutes: 15,
        published: true,
      }, adminRelogin.accessToken)).status,
      200
    );
    assert.equal(
      (await req('/admin/series/days/2', 'PUT', {
        title: 'Taslak Gün',
        description: 'Gizli içerik',
        url: 'https://example.com/draft',
        duration_minutes: 15,
        published: false,
      }, adminRelogin.accessToken)).status,
      200
    );

    const afterEdit = await (await req('/series')).json();
    assert.equal(afterEdit.config.title, '15 Dakikalık Felsefe Serisi');
    assert.equal(afterEdit.days[0].title, 'Sokrates ve Merak');
    assert.equal(afterEdit.days[1].published, 0);
    assert.equal(afterEdit.days[1].description, '');
    assert.equal(afterEdit.days[1].url, '');

    const reg = await req('/auth/register', 'POST', {
      name: 'Deniz',
      email: 'deniz@example.com',
      password: 'password123',
    });
    assert.equal(reg.status, 201);
    let userAuth = await reg.json();
    assert.equal(userAuth.user.name, 'Deniz');
    const avatar = '/me/avatar';
    const pixels = Buffer.alloc(144*144*4, 127).toString('base64');
    assert.equal((await req(avatar)).status,401);
    assert.equal((await req(avatar,'PUT',{pixels:'bad'},userAuth.accessToken)).status,400);
    assert.equal((await req(avatar,'PUT',{pixels},userAuth.accessToken)).status,200);
    assert.deepEqual(await (await req(avatar,'GET',null,userAuth.accessToken)).json(),{pixels});
    const secondAccount = await (await req('/auth/register','POST',{
      name:'Ada',email:'ada@example.org',password:'password123'
    })).json();
    assert.deepEqual(await (await req(avatar,'GET',null,secondAccount.accessToken)).json(),{pixels:null});
    assert.equal((await req("/admin/users/"+secondAccount.user.id,"DELETE",null,adminRelogin.accessToken)).status,200);
    assert.equal((await req(avatar,'DELETE',null,userAuth.accessToken)).status,200);
    assert.deepEqual(await (await req(avatar,'GET',null,userAuth.accessToken)).json(),{pixels:null});
    assert.equal((await req('/admin/books/2027')).status,401);
    const memberBook = await (await req(bookPath,'POST',suggestion,userAuth.accessToken)).json();
    const adminBooks = await (await req('/admin/books/2027','GET',null,adminRelogin.accessToken)).json();
    assert.equal(adminBooks.books[0].email,'deniz@example.com');
    assert.equal(adminBooks.books[0].id,memberBook.id);
    assert.equal(adminBooks.books[1].guest_name,'Okur');
    const publicBooks = await (await req(bookPath)).json();
    assert.deepEqual(Object.keys(publicBooks[0]).sort(),['author','id','reason','title']);

    for (const title of ['İkinci', 'Üçüncü']) {
      assert.equal((await req(bookPath,'POST',{...suggestion,title,reader:crypto.randomUUID()},userAuth.accessToken)).status,200);
    }
    assert.equal((await req(bookPath,'POST',{...suggestion,reader:crypto.randomUUID()},userAuth.accessToken)).status,409);
    assert.equal((await req(bookPath,'POST',{...suggestion,id:memberBook.id})).status,404);
    assert.equal((await req(bookPath,'POST',{...suggestion,id:memberBook.id},userAuth.accessToken)).status,200);
    const removeMember = {id:memberBook.id,reader:suggestion.reader};
    assert.equal((await req(bookPath,'DELETE',removeMember)).status,404);
    assert.equal((await req(bookPath,'DELETE',{id:firstBook.id},userAuth.accessToken)).status,404);
    assert.equal((await req(bookPath,'DELETE',removeMember,userAuth.accessToken)).status,200);
    assert.equal((await req(bookPath,'POST',suggestion,userAuth.accessToken)).status,200);
    assert.equal((await req(bookPath,'DELETE',{id:firstBook.id,reader:crypto.randomUUID()})).status,404);
    assert.equal((await req(bookPath,'DELETE',{id:firstBook.id,reader:suggestion.reader})).status,200);
    assert.equal((await req(bookPath,'POST',suggestion)).status,200);
    const target = adminBooks.books[1];
    const adminBookPath = '/admin/books/2027/'+target.id;
    assert.equal((await req(adminBookPath,'DELETE',target)).status,401);
    assert.equal((await req(adminBookPath,'DELETE',target,userAuth.accessToken)).status,401);
    assert.equal((await req(adminBookPath,'DELETE',{...target,title:'Farklı'},adminRelogin.accessToken)).status,409);
    assert.equal((await req(adminBookPath,'DELETE',target,adminRelogin.accessToken)).status,200);
    assert.ok(!(await (await req(bookPath)).json()).some(book=>book.id===target.id));
    // Duplicate email rejected
    assert.equal(
      (await req('/auth/register', 'POST', {
        name: 'Deniz 2',
        email: 'deniz@example.com',
        password: 'password123',
      })).status,
      409
    );

    // User token cannot access admin routes
    assert.equal((await req('/admin/links', 'GET', null, userAuth.accessToken)).status, 401);

    // Progress updates
    assert.equal((await req('/series/progress/1', 'PUT', {completed: true})).status, 401);
    const done1 = await req('/series/progress/1', 'PUT', {completed: true}, userAuth.accessToken);
    assert.equal(done1.status, 200);
    assert.deepEqual((await done1.json()).progress.map((p) => p.day), [1]);

    // Unpublished day cannot be completed
    assert.equal(
      (await req('/series/progress/2', 'PUT', {completed: true}, userAuth.accessToken)).status,
      400
    );

    // Refresh rotation
    const uRefresh = await req('/auth/refresh', 'POST', {refreshToken: userAuth.refreshToken});
    assert.equal(uRefresh.status, 200);
    const nextUserAuth = await uRefresh.json();
    assert.equal(
      (await req('/auth/refresh', 'POST', {refreshToken: userAuth.refreshToken})).status,
      401
    );
    userAuth = nextUserAuth;

    const withAuth = await (await req('/series', 'GET', null, userAuth.accessToken)).json();
    assert.equal(withAuth.user.email, 'deniz@example.com');
    assert.deepEqual(withAuth.progress.map((p) => p.day), [1]);

    // Admin users listing, progress reset, and deletion
    const adminUsers = await (await req('/admin/users', 'GET', null, adminRelogin.accessToken)).json();
    assert.equal(adminUsers.users.length, 1);
    assert.equal(adminUsers.users[0].email, 'deniz@example.com');
    assert.deepEqual(adminUsers.users[0].completed_days, [1]);
    assert.equal(adminUsers.users[0].completed_count, 1);

    assert.equal(
      (await req(`/admin/users/${adminUsers.users[0].id}/progress`, 'DELETE', null, adminRelogin.accessToken)).status,
      200
    );
    const afterReset = await (await req('/admin/users', 'GET', null, adminRelogin.accessToken)).json();
    assert.equal(afterReset.users[0].completed_count, 0);

    // Re-check & uncheck day 1 via user endpoint
    assert.equal((await req('/series/progress/1', 'PUT', {completed: true}, userAuth.accessToken)).status, 200);
    const undone1 = await req('/series/progress/1', 'PUT', {completed: false}, userAuth.accessToken);
    assert.equal(undone1.status, 200);
    assert.deepEqual((await undone1.json()).progress, []);

    assert.equal((await req('/auth/logout', 'POST', {refreshToken: userAuth.refreshToken})).status, 200);
    assert.equal(
      (await req('/auth/refresh', 'POST', {refreshToken: userAuth.refreshToken})).status,
      401
    );

    assert.equal(
      (await req(`/admin/users/${adminUsers.users[0].id}`, 'DELETE', null, adminRelogin.accessToken)).status,
      200
    );
    const afterDelete = await (await req('/admin/users', 'GET', null, adminRelogin.accessToken)).json();
    assert.equal(afterDelete.users.length, 0);
  } finally {
    if (child?.exitCode === null) await stop();
    await rm(dir, {recursive: true, force: true});
  }
});
