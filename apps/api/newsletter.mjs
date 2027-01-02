import {randomBytes, randomUUID, createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const token = () => randomBytes(32).toString('hex');
const hash = value => createHash('sha256').update(value).digest('hex');
const hour = 3600000;

export function newsletter(db, body) {
  const {NEWSLETTER_ORIGIN:origin, RESEND_API_KEY:key, NEWSLETTER_FROM:from, NEWSLETTER_PREVIEW_DIR:preview} = process.env;
  const local = preview && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  const ready = Boolean(local || (!preview && key && from && /^https:\/\/[a-z0-9.-]+$/i.test(origin)));
  db.exec(`
    CREATE TABLE IF NOT EXISTS subscribers (
      email TEXT PRIMARY KEY, requested INTEGER NOT NULL, verified INTEGER, departed INTEGER,
      confirmation TEXT UNIQUE, removal TEXT UNIQUE, consent TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS newsletter_jobs (
      id INTEGER PRIMARY KEY, batch TEXT NOT NULL, email TEXT NOT NULL, removal TEXT NOT NULL,
      subject TEXT NOT NULL, content TEXT NOT NULL, created INTEGER NOT NULL,
      state TEXT DEFAULT 'pending', attempts INTEGER DEFAULT 0, due INTEGER DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS newsletter_queue ON newsletter_jobs(state,due);
  `);
  const link = (action,secret) => origin+'/abonelik#'+action+'/'+secret;
  async function deliver(to,subject,text,id) {
    if (local) {
      await writeFile(join(preview,id+'.json'),JSON.stringify({to,subject,text}),{mode:0o600});
      return;
    }
    const response = await fetch('https://api.resend.com/emails',{
      method:'POST', signal:AbortSignal.timeout(12000),
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':id},
      body:JSON.stringify({from,to:[to],subject,text})
    });
    if (!response.ok) throw Error('Mail delivery failed');
  }

  // One delivery at a time. Check consent again immediately before sending.
  async function dispatch() {
    const job = db.prepare("SELECT * FROM newsletter_jobs WHERE state='pending' AND due<=? ORDER BY id LIMIT 1").get(Date.now());
    if (!job) return;
    const finish = state => db.prepare('UPDATE newsletter_jobs SET state=? WHERE id=?').run(state,job.id);
    const active = db.prepare('SELECT 1 FROM subscribers WHERE email=? AND removal=? AND verified IS NOT NULL AND departed IS NULL').get(job.email,job.removal);
    if (!active) return finish('skipped');
    if (Date.now()-job.created>23*hour) return finish('failed');
    try {
      await deliver(job.email,job.subject,job.content+'\n\nPhiloshelf Haftalık Bülten · Abonelikten ayrıl\n'+link('ayril',job.removal),job.batch+'-'+job.id);
      finish('sent');
    } catch {
      if (job.attempts>=2) return finish('failed');
      db.prepare('UPDATE newsletter_jobs SET attempts=attempts+1,due=? WHERE id=?').run(Date.now()+60000*(job.attempts+1),job.id);
    }
  }
  async function tick() {
    try { await dispatch(); } catch { console.error('Bülten kuyruğu okunamadı.'); }
    setTimeout(tick,local?100:650).unref();
  }
  if (ready) tick();

  let windowStart=0, requests=0;
  async function subscribe(req,send) {
    const data=await body(req);
    const email=typeof data.email==='string'?data.email.trim().toLowerCase():'';
    if (data.consent!==true || email.length>190 || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email))
      return send(400,{error:'Geçerli bir e-posta adresi girip bülten iznini onayla.'});
    if (!ready) return send(503,{error:'Abonelik henüz açılmadı. Lütfen daha sonra tekrar dene.'});
    const now=Date.now();
    if (now-windowStart>=60000) { windowStart=now; requests=0; }
    if (++requests>20) return send(429,{error:'Lütfen bir dakika sonra tekrar dene.'});
    db.prepare('DELETE FROM subscribers WHERE verified IS NULL AND requested<?').run(now-24*hour);
    const existing=db.prepare('SELECT * FROM subscribers WHERE email=?').get(email);
    if (existing && ((existing.verified && !existing.departed) || now-existing.requested<60000))
      return send(202,{ok:true});
    const secret=token();
    db.prepare(`INSERT INTO subscribers(email,requested,confirmation,consent) VALUES (?,?,?,'cevre-v1')
      ON CONFLICT(email) DO UPDATE SET requested=excluded.requested,confirmation=excluded.confirmation,consent=excluded.consent`)
      .run(email,now,hash(secret));
    try {
      await deliver(email,'Philoshelf Haftalık Bülten · Aboneliğini onayla',
        'Kitap önerileri ve etkinlik duyuruları için ücretsiz aboneliğini 24 saat içinde onayla.\n'+link('onay',secret)+'\n\nBu isteği sen yapmadıysan e-postayı yok sayabilirsin.',randomUUID());
      return send(202,{ok:true});
    } catch {
      db.prepare('DELETE FROM subscribers WHERE confirmation=? AND verified IS NULL').run(hash(secret));
      db.prepare('UPDATE subscribers SET confirmation=NULL,requested=0 WHERE confirmation=?').run(hash(secret));
      return send(503,{error:'Doğrulama e-postası gönderilemedi. Lütfen tekrar dene.'});
    }
  }

  async function publicRoute(req,path,send) {
    if (req.method!=='POST') return send(405,{error:'Geçersiz işlem.'});
    if (path==='/api/newsletter/subscribe') return subscribe(req,send);
    const {secret}=await body(req);
    if (typeof secret!=='string'||!/^[a-f0-9]{64}$/.test(secret)) return send(400,{error:'Geçersiz bağlantı.'});
    const now=Date.now();
    if (path==='/api/newsletter/onay') {
      const result=db.prepare(`UPDATE subscribers SET verified=?,departed=NULL,confirmation=NULL,removal=?
        WHERE confirmation=? AND requested>=?`).run(now,token(),hash(secret),now-24*hour);
      if (result.changes) return send(200,{ok:true});
    }
    if (path==='/api/newsletter/ayril') {
      const result=db.prepare('UPDATE subscribers SET departed=?,removal=NULL,requested=0 WHERE removal=?').run(now,secret);
      if (result.changes) return send(200,{ok:true});
    }
    return send(400,{error:'Bağlantı kullanılmış veya süresi dolmuş.'});
  }

  async function admin(req,send) {
    if (req.method==='GET') {
      const subscribers=db.prepare('SELECT email,verified,departed FROM subscribers WHERE verified IS NOT NULL ORDER BY verified DESC').all();
      const stats=db.prepare('SELECT state,count(*) AS count FROM newsletter_jobs WHERE batch=(SELECT batch FROM newsletter_jobs ORDER BY id DESC LIMIT 1) GROUP BY state').all();
      return send(200,{subscribers,stats,ready,preview:Boolean(local)});
    }
    if (!ready || req.method!=='POST') return send(400,{error:'E-posta servisi hazır değil.'});
    const {subject,content,count}=await body(req);
    if (typeof subject!=='string'||!subject.trim()||subject.length>120||/[\r\n]/.test(subject)||
        typeof content!=='string'||!content.trim()||content.length>3000)
      return send(400,{error:'Konu ve mesajı kontrol et.'});
    const active=db.prepare('SELECT count(*) AS n FROM subscribers WHERE verified IS NOT NULL AND departed IS NULL').get().n;
    if (!active || active!==count) return send(409,{error:'Alıcı sayısı değişti. Listeyi yenile.'});
    const now=Date.now();
    if (db.prepare("SELECT 1 FROM newsletter_jobs WHERE state='pending' OR (subject=? AND content=? AND created>?) LIMIT 1").get(subject.trim(),content.trim(),now-10*60000))
      return send(409,{error:'Gönderim devam ediyor veya aynı bülten az önce gönderildi.'});
    db.prepare(`INSERT INTO newsletter_jobs(batch,email,removal,subject,content,created)
      SELECT ?,email,removal,?,?,? FROM subscribers WHERE verified IS NOT NULL AND departed IS NULL`)
      .run(randomUUID(),subject.trim(),content.trim(),now);
    return send(202,{count:active});
  }
  return {publicRoute,admin,ready};
}
