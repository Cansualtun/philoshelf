import React, {useEffect, useState} from 'react';
import './account.css';
import {Avatar} from './avatar.jsx';

const key = 'philoshelf.user.refresh';

async function request(path, body, token) {
  const response = await fetch('/api/' + path, body ? {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  } : {headers:{Authorization:'Bearer '+token}});
  const data = await response.json();
  if (!response.ok) {
    if (path === 'auth/refresh' && response.status === 401 && localStorage.getItem(key) === body.refreshToken) {
      localStorage.removeItem(key);
    }
    throw new Error(data.error || 'İşlem tamamlanamadı.');
  }
  return data;
}

export function Account() {
  const [token,setToken] = useState('');
  const [user,setUser] = useState(null);
  const [busy,setBusy] = useState(true);
  const [register,setRegister] = useState(false);
  const [error,setError] = useState('');
  const [series,setSeries] = useState(null);
  const [books,setBooks] = useState(null);

  async function authenticate(action,body) {
    setBusy(true);
    setError('');
    try {
      const session = await request('auth/'+action,body);
      localStorage.setItem(key,session.refreshToken);
      setToken(session.accessToken);
      setUser(session.user);
      const [reading,tree] = await Promise.allSettled([
        request('series',null,session.accessToken),
        request('books/2027',null,session.accessToken)
      ]);
      if (reading.status==='fulfilled' && reading.value.user) setSeries(reading.value);
      if (tree.status==='fulfilled') setBooks(tree.value.filter(book=>book.mine));
    } catch(e) {
      setError(e.message);
    } finally { setBusy(false); }
  }

  useEffect(()=>{
    document.title='Hesabım · Philoshelf';
    const refreshToken=localStorage.getItem(key);
    if (refreshToken) authenticate('refresh',{refreshToken});
    else setBusy(false);
    // Recheck the session when restored from the browser's back-forward cache.
    function restore(event) { if(event.persisted) location.reload(); }
    window.addEventListener('pageshow',restore);
    return ()=>window.removeEventListener('pageshow',restore);
  },[]);

  async function logout() {
    setBusy(true);
    const refreshToken=localStorage.getItem(key);
    localStorage.removeItem(key);
    setToken('');
    setUser(null);
    setBooks(null);
    setSeries(null);
    setRegister(false);
    setError('');
    try { await request('auth/logout',{refreshToken}); }
    catch { setError('Bu cihazdan çıkıldı. Sunucuya ulaşılamadı.'); }
    finally { setBusy(false); }
  }

  return <main className="account">
    <header><a href="/">← Philoshelf</a>
      {user && <button disabled={busy} onClick={logout}>Çıkış yap</button>}
    </header>
    {busy ? <p role="status">Hesap bilgileri yükleniyor…</p> : user ? <>
      <Avatar name={user.name} token={token}/>
      <h1>{user.name}</h1><p>{user.email}</p>
      <section>
        <h2>Okuma serim</h2>
        {series ? <>
          <p>{series.progress.length} / {series.config.total_days} gün tamamlandı</p>
          <progress value={series.progress.length} max={series.config.total_days}/>
        </> : <p>İlerleme yüklenemedi.</p>}
        <a href="/series">Seriye git →</a>
      </section>
      <section>
        <h2>Ağaca astığım kitaplar</h2>
        {!books ? <p>Kitaplar yüklenemedi.</p> : books.length ?
          <ul>{books.map(book=><li key={book.id}>{book.title} · <i>{book.author}</i></li>)}</ul>
          : <p>Bu hesapla henüz kitap önermedin.</p>}
        <a href="/2027">Kitap ağacına git →</a>
      </section>
      {(!series || !books) && <button onClick={()=>location.reload()}>Tekrar dene</button>}
    </> : <section>
      <h1>{register?'Hesap oluştur':'Hesabım'}</h1>
      <p>Okuma serini ve kitap önerilerini burada takip edebilirsin.</p>
      <form onSubmit={event=>{
        event.preventDefault();
        authenticate(register?'register':'login',Object.fromEntries(new FormData(event.currentTarget)));
      }}>
        {register && <label>Adın<input name="name" autoComplete="name" maxLength={80} required/></label>}
        <label>E-posta<input type="email" name="email" autoComplete="email" required/></label>
        <label>Şifre<input type="password" name="password" autoComplete={register?'new-password':'current-password'} minLength={8} maxLength={200} required/></label>
        {register && <small>En az 8 karakter</small>}
        {error && <p role="alert">{error}</p>}
        <button>{register?'Hesap oluştur':'Giriş yap'}</button>
      </form>
      <button onClick={()=>{setRegister(!register);setError('');}}>{register?'Zaten hesabım var':'Yeni hesap oluştur'}</button>
    </section>}
  </main>;
}
