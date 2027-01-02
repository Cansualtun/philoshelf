import React, {useState} from 'react';
import './newsletter.css';

async function submit(action,data) {
  const response=await fetch('/api/newsletter/'+action,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
  });
  if (!response.ok) {
    const result=await response.json().catch(()=>({}));
    throw Error(result.error || 'İşlem tamamlanamadı. Tekrar dene.');
  }
}

export function Newsletter({manage=false,ready}) {
  const [busy,setBusy]=useState(false);
  const [done,setDone]=useState(false);
  const [error,setError]=useState('');
  const [action,secret]=location.hash.slice(1).split('/');
  const leaving=action==='ayril';
  const valid=!manage || (['onay','ayril'].includes(action) && /^[a-f0-9]{64}$/.test(secret));
  async function handle(event) {
    event.preventDefault();
    if (!manage && !ready) return;
    setBusy(true);
    setError('');
    const form=new FormData(event.currentTarget);
    try {
      await submit(manage?action:'subscribe',manage?{secret}:{email:form.get('email'),consent:form.has('consent')});
      setDone(true);
    } catch(e) {setError(e.message);}
    finally {setBusy(false);}
  }
  return <section className={manage?'circle circle-page':'circle'} id="cevre">
    <div className="folio">ÜCRETSİZ BÜLTEN</div>
    <h2>Philoshelf Çevresi</h2>
    {!valid ? <p>Bağlantı eksik. E-postandaki bağlantıyı tekrar aç.</p> :
      done ? <p role="status">{!manage?'Zaten abone değilsen e-postana gelen bağlantıyla kaydını onayla.':
        leaving?'Aboneliğin sona erdi.':'Aramıza hoş geldin! Aboneliğin onaylandı.'}</p> :
      <form onSubmit={handle}>
        {manage ? <p>{leaving?'Bülten aboneliğini sonlandırmak istiyor musun? Hesabın ve okuma kayıtların korunur.':'Kitap önerileri ve etkinlik duyuruları almak için aboneliğini onayla.'}</p> :
          <>
            <p>Sana haftada bir e-posta göndereceğim. Her hafta içeriği farklı olacak. Bazen bir kitap önerisi, bazen aklıma takılan bir soru, bazen de bir buluşma daveti…</p>
            <input disabled={!ready} name="email" type="email" aria-label="E-posta adresin" autoComplete="email" placeholder="E-posta adresin" maxLength={190} required/>
            <label><input disabled={!ready} name="consent" type="checkbox" required/>Philoshelf’ten kitap önerileri ve etkinlik duyuruları almayı kabul ediyorum.</label>
          </>}
        {error && <p role="alert">{error}</p>}
        <button disabled={busy || (!manage && !ready)}>{busy?'İşleniyor…':!manage?'Aramıza katıl →':leaving?'Abonelikten ayrıl':'Aboneliğimi onayla'}</button>
        {!manage && !ready ? <small role="status">Bülten kayıtları şu anda kapalı.</small> : !manage && <small>Üyelik gerekmez. Dilediğin zaman bültenin altındaki bağlantıdan ayrılabilirsin.</small>}
      </form>}
    {manage && <a href="/">← Philoshelf’e dön</a>}
  </section>;
}
