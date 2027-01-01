import React, {useEffect,useState} from 'react';
import './newsletter.css';

const labels={sent:'Gönderildi',pending:'Bekliyor',failed:'Başarısız',skipped:'Atlandı'};
export function NewsletterPanel({api}) {
  const [data,setData]=useState(null);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [filter,setFilter]=useState('all');
  const subscribers=data?.subscribers || [];
  const active=subscribers.filter(item=>!item.departed).length;
  async function load() {
    setBusy(true);
    try {setData(await api('/newsletter'));}
    catch(e) {setNotice(e.message);}
    finally {setBusy(false);}
  }
  useEffect(()=>{load();},[]);
  async function send(event) {
    event.preventDefault();
    const form=event.currentTarget;
    const {subject,content}=Object.fromEntries(new FormData(form));
    if (!window.confirm('“'+subject+'” başlıklı bülten '+active+' aktif abone için '+(data.preview?'önizleme klasörüne yazılsın mı?':'gönderilsin mi?'))) return;
    setBusy(true);
    try {
      const result=await api('/newsletter','POST',{subject,content,count:active});
      setNotice(result.count+' ileti sıraya alındı. Durumu görmek için listeyi yenile.');
      form.reset();
      await load();
    } catch(e) {setNotice(e.message);}
    finally {setBusy(false);}
  }
  return <section className="panel newsletter-panel">
    <div className="day-nav"><h2>Philoshelf Çevresi</h2><button disabled={busy} onClick={load}>Yenile</button></div>
    <p role="status">{notice}</p>
    {data && <>
      <p><strong>{active} aktif abone</strong> · {subscribers.length-active} ayrılan · {subscribers.length} toplam doğrulanmış adres</p>
      {!data.ready && <p>E-posta servisi yapılandırılmadı. Abonelik ve gönderim kapalı.</p>}
      {data.preview && <p>Önizleme modu açık. Gerçek e-posta gönderilmez.</p>}
      <form onSubmit={send}>
        <label>Konu<input name="subject" maxLength={120} required/></label>
        <label>Bülten metni<textarea rows={6} name="content" maxLength={3000} required/></label>
        <small>Her iletiye kişisel ayrılma bağlantısı eklenir.</small>
        <button disabled={!data.ready || !active || busy || data.stats.some(s=>s.state==='pending')}>{data.preview?'Önizleme oluştur':'Bülteni gönder'}</button>
      </form>
      {!!data.stats.length && <p>Son bülten · {data.stats.map(s=>labels[s.state]+' '+s.count).join(' · ')}</p>}
      <label>Aboneler<select value={filter} onChange={e=>setFilter(e.target.value)}>
        <option value="all">Tümü</option><option value="active">Aktif</option><option value="left">Ayrılanlar</option>
      </select></label>
      {subscribers.filter(s=>filter==='all'||(s.departed?'left':'active')===filter).map(s=>
        <p key={s.email}>{s.email} · {s.departed?'Ayrıldı':'Onaylandı'} · {new Date(s.departed||s.verified).toLocaleDateString('tr-TR')}</p>)}
    </>}
  </section>;
}
