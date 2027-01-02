import {Newsletter} from './newsletter.jsx';
import passage from './passage.webp';
import React, {useState, useEffect, useRef} from 'react';
import './journal.css';

const questions = [
  'Kimse senden bir şey beklemeseydi bugün ne yapardın?',
  'En son ne zaman bir fikrini değiştirdin?',
  'Bir anıyı kokusuyla saklayabilseydin hangisini seçerdin?',
  'Çocukken kurduğun hangi hayal hâlâ seninle?',
  'Hangi kitabı ilk kez okuyormuş gibi okumak isterdin?',
  'Kendini en çok nerede evinde hissediyorsun?',
  'Bugün hangi küçük ayrıntıyı hatırlamak istersin?',
  'Hangi soruyu sormaya henüz cesaret edemedin?',
  'Bir günlüğüne hangi alışkanlığına ara verirdin?',
  'Hangi konuda kendine biraz daha nazik davranabilirsin?',
  'Zamanın geçtiğini en çok ne yaparken unutuyorsun?',
  'Bir dostunun hangi sözü hâlâ sana eşlik ediyor?',
  'Bugün bir şeye yeniden başlasan bu ne olurdu?',
  'Sence iyi bir günü sıradan bir günden ne ayırır?',
];
const moods = [
  ['Huzura','M4 20Q6 12 16 8M6 16Q0 5 21 3Q21 21 6 16','Bir dakika boyunca çevrendeki en uzak sesi dinle. Sonra en yakındaki sesi bul.'],
  ['İlhama','M12 2Q13 11 21 12Q13 13 12 22Q11 13 3 12Q11 11 12 2M19 2v5m-2-2h4','İtalo Calvino’nun Görünmez Kentler kitabından bir kent seç. Senin hayalindeki kent hangi duyguyu taşırdı?'],
  ['Odaklanmaya','M2 12h4m12 0h4M12 2v4m0 12v4M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M10 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0','Telefonunu sessize al. Önündeki on dakikada bitirebileceğin tek bir iş seç ve ilk adımı at.'],
  ['Kendimi tanımaya','M12 21C-4 11 5 0 12 7C19 0 28 11 12 21Z','Bugün verdiğin bir kararı düşün. Kimin beklentisi bu kararda en çok söz sahibiydi?'],
  ['Şaşırt beni','M3 6h3c6 0 6 12 12 12h3l-3-3m3 3-3 3M3 18q4 0 6-3m6-7q1-2 6-2l-3-3m3 3-3 3','Yanındaki kitabın 23. sayfasını aç. Gözünün takıldığı ilk kelimeyle kısa bir öyküye başla.']
];
const shelf = [
  ['Kendime Düşünceler','Marcus Aurelius','Bugün seni meşgul eden şeylerin hangileri senin elinde?'],
  ['Kendine Ait Bir Oda','Virginia Woolf','Düşünebilmek için nasıl bir alana ihtiyaç duyuyorsun?'],
  ['Küçük Prens','Antoine de Saint-Exupéry','Birine zaman ayırmak aranızdaki bağı nasıl değiştiriyor?'],
  ['Denemeler','Montaigne','Kendini anlatırken hangi çelişkilerini saklıyorsun?']
];
const bookmark = 'M6 21V4q0-1 1-1h10q1 0 1 1v17l-6-4z';
function Icon({path, filled}) {
  return <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill={filled?'currentColor':'none'}><path d={path}/></svg>;
}
function dayNumber() {
  const d = new Date();
  return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()) / 86400000;
}
const storageKey = 'philoshelf.questions';
export function Journal({newsletterReady,profile,series,onNavigateSeries}) {
  const [day,setDay] = useState(dayNumber);
  useEffect(()=>{
    const timer = setInterval(()=>setDay(dayNumber()),30000);
    return ()=>clearInterval(timer);
  },[]);
  const [saved,setSaved] = useState(()=>{
    try {
      const items = JSON.parse(localStorage.getItem(storageKey));
      return Array.isArray(items) ? items.filter(item=>typeof item==='string') : [];
    } catch { return []; }
  });
  const [notice,setNotice] = useState('');
  const [mood,setMood] = useState(null);
  const [draw,setDraw] = useState(null);
  const library = useRef(null);
  const compass = useRef(null);
  const dialog = useRef(null);
  const clubDate = new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'});
  const joining = clubDate < '2027-01-04';
  const today = questions[day%questions.length];
  const [book,author,prompt] = shelf[Math.floor((day+3)/7)%shelf.length];
  function toggle(question) {
    const next = saved.includes(question) ? saved.filter(q=>q!==question) : [question,...saved];
    try {
      localStorage.setItem(storageKey,JSON.stringify(next));
      setSaved(next);
      setNotice('');
    } catch { setNotice('Tarayıcı kayda izin vermedi.'); }
  }
  async function share() {
    try {
      if (navigator.share) await navigator.share({text:today,url:location.origin});
      else {
        await navigator.clipboard.writeText(today+' — '+location.origin);
        setNotice('Soru kopyalandı.');
      }
    } catch(e) { if(e.name!=='AbortError') setNotice('Soruyu seçerek kopyalayabilirsin.'); }
  }
  function pick() {
    const pool = questions.filter(q=>q!==draw && q!==today);
    setDraw(pool[Math.floor(Math.random()*pool.length)]);
  }
  const name = profile?.name || 'Philoshelf';
  return <>
    <header className="mast">
      <div className="imprint"><span aria-hidden="true">✦</span><div><h1>{name}<span>.</span></h1><div className="byline">Bir kitap, bir fikir, yeni bir bakış.</div></div></div>
      <nav aria-label="Kişisel menü">
        <a href="#cevre"><Icon path="M2 5h20v14H2zM2 5l10 8L22 5"/>Bülten</a>
      <button onClick={()=>{setDraw(null);dialog.current.showModal();}}><Icon path={bookmark}/>Kaydettiklerim</button>
        <a href="/profil"><Icon path="M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4 21a8 8 0 0 1 16 0"/>Hesabım</a>
      </nav>
    </header>
    <section className="cover">
      <div className="cover-copy">
      <div className="folio">GÜNÜN SORUSU <span>✦</span> {new Date(day*86400000).toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).toLocaleUpperCase('tr')}</div>
      <h2>{today.slice(0,today.lastIndexOf(' '))} <em>{today.slice(today.lastIndexOf(' ')+1)}</em></h2>
      <div className="actions">
        <button aria-pressed={saved.includes(today)} onClick={()=>toggle(today)}><Icon path={bookmark} filled={saved.includes(today)}/>{saved.includes(today)?'Kaydedildi':'Kaydet'}</button>
        <button onClick={share}><Icon path="M12 15V2m-5 5 5-5 5 5M4 11v9h16v-9"/>Paylaş</button>
      </div>
      <small role="status">{notice}</small>
      </div>
      <a className="replay" href="/?intro=1">
        <img src={passage} alt="Açık bir kitabın sayfalarından dağlara uzanan bir patika"/>
        <span>▶ Yürüyüşü başlat</span>
      </a>
    </section>
    {clubDate < '2027-02-01' && <section className="book-club" id="kitap-kulubu" aria-labelledby="club-title">
      <div>
        <div className="folio">KİTAP KULÜBÜ · KİM AE-RAN</div>
        <h2 id="club-title">Benim Mükemmel Hayatım</h2>
        <p><time dateTime="2027-01-04">4 Ocak 2027</time>’de {joining ? 'birlikte okumaya başlıyoruz.' : 'okumaya başladık.'}</p>
        {joining ? <p>Katılmak için 3 Ocak sonuna kadar Instagram’da <a href="https://www.instagram.com/philoshelf/" target="_blank" rel="noopener noreferrer">@philoshelf</a> hesabıma DM at.</p> : <p>25 Ocak haftasında kitabı konuşmak için çevrim içi buluşuyoruz.</p>}
      </div>
      {joining && <a className="club-dm" href="https://ig.me/m/philoshelf" target="_blank" rel="noopener noreferrer">
        <Icon path="M21 3 3 10l7 3 3 8 8-18ZM10 13 21 3"/> Instagram’dan DM gönder
      </a>}
    </section>}
    <nav className="index-strip" aria-label="İçindekiler">
      <button onClick={()=>library.current.showModal()}><span>01</span> Haftanın rafı</button>
      <button onClick={()=>compass.current.showModal()}><span>02</span> Ruh hâli pusulası</button>
      <button onClick={()=>{pick();dialog.current.showModal();}}><span>03</span> Düşünce kavanozu</button>
    </nav>
    <dialog ref={compass} aria-label="Pusula">
      <button className="close" aria-label="Kapat" onClick={()=>compass.current.close()}>×</button>
    <section className="moods">
      <h2>Bugün neye ihtiyacın var?</h2>
      <div>{moods.map(([label,path],i)=><button key={label} aria-pressed={mood===i} onClick={()=>setMood(mood===i?null:i)}><Icon path={path}/>{label}</button>)}</div>
      <div aria-live="polite">{mood!==null && <p>{moods[mood][2]}</p>}</div>
    </section>
    </dialog>
    <h2 className="discover">Biraz keşfet</h2>
    <div className="tiles">
      <a href="/series" onClick={e=>{
        if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
        e.preventDefault(); onNavigateSeries();
      }}><Icon path="M12 7Q8 3 2 5v14q6-2 10 2 4-4 10-2V5q-6-2-10 2v14"/><strong>{series?.title||'15 Dakikalık Seri'}</strong>{series?.total_days||30} gün boyunca her gün {series?.duration_minutes||15} dakika oku.</a>
      <a href="/2027"><Icon path="M12 2l-6 8h3l-6 9h18l-6-9h3zM12 19v3"/><strong>2027 Kitap Ağacı</strong>Bir kitap as, okurların önerilerini keşfet.</a>
    </div>
    <a className="questions-link" href="/12-soru"><span aria-hidden="true">✦</span> 12 ay, 12 soru <span>→</span></a>
    <dialog ref={library} aria-label="Haftanın rafı">
      <button className="close" aria-label="Kapat" onClick={()=>library.current.close()}>×</button>
    <section className="shelf">
      <div className="folio">HAFTANIN RAFI</div>
      <h2>{book}</h2><i>{author}</i>
      <p>{prompt}</p>
    </section>
    </dialog>
    <Newsletter ready={newsletterReady}/>
    {profile?.bio && <p className="about">{profile.bio}</p>}
    <dialog ref={dialog} aria-label={draw?'Düşünce kavanozu':'Kaydettiklerim'}>
      <button className="close" aria-label="Kapat" onClick={()=>dialog.current.close()}>×</button>
      {draw ? <>
        <h2>Düşünce kavanozu</h2>
        <p aria-live="polite">{draw}</p>
        <div className="actions"><button onClick={pick}>Bir tane daha çek</button>
        <button onClick={()=>toggle(draw)}>{saved.includes(draw)?'Kaydı kaldır':'Kaydet'}</button></div>
      </> : <>
        <h2>Kaydettiklerim</h2>
        <small>Sorular yalnızca bu tarayıcıda saklanır.</small>
        {!saved.length && <p>Henüz bir soru kaydetmedin.</p>}
        {saved.map(q=><div key={q}><p>{q}</p><button onClick={()=>toggle(q)}>Kaydı kaldır</button></div>)}
      </>}
      <small role="status">{notice}</small>
    </dialog>
  </>;
}
