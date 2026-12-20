import React, {useEffect, useRef, useState} from 'react';
import './book-tree.css';
import {PlatformIcon} from './platform-icon.jsx';

const endpoint = '/api/books/2027';
const key = 'philoshelf.2027';
const spots = [[150,84],[115,132],[185,132],[150,155],[85,194],[215,194],[126,211],[174,211],[55,254],[245,254],[103,267],[197,267],[150,275]];

function Ornament({id, width, height}) {
  const shape = (id-1)%5;
  const color = ['#de4950','#ffc053','#84d7e3','#eb829b','#b497ed'][(id-1)%5];
  return <svg width={width} height={height} viewBox="0 0 40 44" aria-hidden="true">
    <path d="M20 1v9" stroke="#ffe4a3" strokeWidth="2"/>
    <rect x="15" y="6" width="10" height="6" rx="2" fill="#ebc27c"/>
    <g fill={color} stroke="#fff1cb" strokeWidth="1.3" strokeLinejoin="round">
      {shape===0 && <><circle cx="20" cy="25" r="15"/><path d="M6 21q14 9 28 0M6 27q14 9 28 0" fill="none"/></>}
      {shape===1 && <path d="M20 7l5 11 12 1-9 9 2 12-10-6-10 6 2-12-9-9 12-1z"/>}
      {shape===2 && <path d="M20 9Q-4 27 20 42Q44 27 20 9ZM20 10Q11 27 20 41Q29 27 20 10Z" fillRule="evenodd"/>}
      {shape===3 && <path d="M20 40C-14 17 11 3 20 16C29 3 54 17 20 40Z"/>}
      {shape===4 && <><circle cx="20" cy="37" r="4" fill="#ffcf6e"/><path d="M4 35C14 26 4 12 20 10C36 12 26 26 36 35ZM7 31H33"/></>}
    </g>
    <ellipse cx={shape===1?18:14} cy="18" rx="2" ry="3" fill="#fff9" transform="rotate(30 14 18)"/>
  </svg>;
}

function Branches({suffix=''}) {
  return <>
      <defs>
        <linearGradient id={"needles"+suffix} x2="0" y2="1">
          <stop stopColor="#163d34"/><stop offset=".76" stopColor="#33775a"/><stop offset="1" stopColor="#589477"/>
        </linearGradient>
        <radialGradient id={"halo"+suffix}><stop stopColor="#ffcf63" stopOpacity=".8"/><stop offset="1" stopColor="#ffd785" stopOpacity="0"/></radialGradient>
      </defs>
      {Array.from({length:48},(_,i)=><circle key={i} cx={(i*83)%299} cy={(i*i*31+17)%304} r={i%3*.55+.5} fill="#fff9"/>)}
      <ellipse cx="150" cy="315" rx="98" ry="6" fill="#d5f7ec33"/>
      <path fill="#ad7851" d="M138 275h24v40h-24z"/>
      {[3,2,1,0].map(i => <g key={i} transform={`translate(150 ${32+i*46}) scale(${.48+i*.19} ${.76+i*.065})`}>
        <path fill={`url(#needles${suffix})`} d="M0 0 Q-42 87 -132 119 Q-91 129 -64 119 L-82 133 Q-42 133 0 119 Q42 133 82 133 L64 119 Q91 129 132 119 Q42 87 0 0"/>
        <path d="M-90 93 Q0 144 90 93" fill="none" stroke="#e6bd76" strokeWidth="1.4"/>
        {Array.from({length:5+i*2},(_,j)=>{
          const t=j/(4+i*2);
          return <g key={j} className="pine-light" style={{animationDelay:`-${(j*1.7+i*.9)%5}s`}}
            transform={`translate(${180*t-90} ${93+102*t*(1-t)})`}>
            <circle r="13" fill={`url(#halo${suffix})`}/><circle r="2.8" fill="#fff5ba"/>
          </g>;
        })}
      </g>)}
      <circle cx="150" cy="25" r="40" fill={`url(#halo${suffix})`}/>
      <path fill="#ffdb83" stroke="#fff4bd" d="M150 1l6 16 17 1-13 11 4 17-14-9-14 9 4-17-13-11 17-1z"/>
      <path fill="#fff6c9" d="M150 2v23l-22-7 16-1zm0 23 14 20-4-16 12-11z"/>
  </>;
}

export function StoryArt({books}) {
  return <svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920" textAnchor="middle" fill="#fff5dc" fontFamily="Georgia">
    <defs>
      <radialGradient id="night"><stop stopColor="#28594b"/><stop offset="1" stopColor="#102f2b"/></radialGradient>
      <path id="spark" d="M0-22Q2-2 15 0Q2 2 0 22Q-2 2-15 0Q-2-2 0-22Z"/>
    </defs>
    <rect width="1080" height="1920" fill="#f6efdf"/>
    <g fill="#75332f">
      <text x="540" y="226" fontSize="43" fontStyle="italic">Philoshelf</text>
      <path d="M210 211H388M692 211H870" stroke="#b09063" strokeWidth="2"/>
      <text x="540" y="369" fontSize="110" letterSpacing="-4">2027’de ne</text>
      <text x="540" y="489" fontSize="132" letterSpacing="-5" fontStyle="italic">okuyalım?</text>
    </g>
    <path d="M155 1344V940a385 385 0 0 1 770 0v404Z" fill="none" stroke="#b3925a" strokeWidth="3"/>
    <path d="M171 1328V940a369 369 0 0 1 738 0v388Z" fill="url(#night)"/>
    {[[305,815,1],[746,787,.7],[820,980,1],[244,1040,.7],[411,675,.55],[667,695,.45],[350,943,.4],[707,911,.5]].map(([x,y,k],i)=>
      <use key={i} href="#spark" transform={`translate(${x} ${y}) scale(${k})`} fill="#efd097"/>)}
    <g transform="translate(225 611) scale(2.1)">
      <Branches suffix="-story"/>
      {books.map(({id},i)=><g key={id} transform={`translate(${spots[i][0]-16} ${spots[i][1]-17.6})`}>
        <Ornament id={id} width={32} height={35.2}/>
      </g>)}
    </g>
    <text x="540" y="1459" fontSize="78" fontStyle="italic" fill="#75332f">Sen de kitap öner</text>
    <text x="540" y="1536" fontSize="38" fill="#284638">Sevdiğin bir kitapla ağacımızı süsle.</text>
  </svg>;
}

function StoryIcon() {
  return <span className="story-badge" aria-hidden="true"><PlatformIcon url="https://www.instagram.com/"/></span>;
}

function StoryShare({books}) {
  const art = useRef(null);
  const preview = useRef(null);
  const [status,setStatus] = useState('');
  const [file,setFile] = useState(null);
  const [ready,setReady] = useState(false);
  const [imageUrl,setImageUrl] = useState('');
  const [manualCopy,setManualCopy] = useState(false);
  const url = 'https://links.philoshelf.com/2027';
  const treeId = books.map(book=>book.id).join(',');
  useEffect(()=>{
    let active = true;
    let objectUrl;
    setReady(false);
    setFile(null);
    setImageUrl('');
    async function prepare() {
      try {
        const img = new Image();
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(art.current.firstElementChild));
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 1080;
        canvas.height = 1920;
        canvas.getContext('2d').drawImage(img,0,0);
        const blob = await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
        if (!blob) throw Error();
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setImageUrl(objectUrl);
        setFile(new File([blob],'philoshelf-2027.png',{type:'image/png'}));
      } catch {
        if (active) setStatus('Görsel hazırlanamadı. Bağlantıyı paylaşabilirsin.');
      } finally {
        if (active) setReady(true);
      }
    }
    prepare();
    return ()=>{
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  },[treeId]);
  const canShare = file && navigator.share && navigator.canShare?.({files:[file]});
  async function share() {
    setManualCopy(false);
    if (file) setStatus('');
    if (!preview.current.open) preview.current.showModal();
    if (!canShare) return;
    try {
      await navigator.share({files:[file]});
    } catch (error) {
      if (error.name !== 'AbortError') setStatus('Görseli indirip hikâyene ekleyebilirsin.');
    }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(url); setManualCopy(false); setStatus('Bağlantı kopyalandı.'); }
    catch { setManualCopy(true); setStatus('Bağlantıyı seçip kopyalayabilirsin.'); }
  }
  return <>
    <button className="story-open" aria-label="Paylaş" aria-haspopup="dialog" onClick={share}>
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 15V2.5m-4.25 4.25L12 2.5l4.25 4.25M7 10H5.5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2H17"/>
      </svg>
    </button>
    <dialog ref={preview} className="story-share" aria-labelledby="story-heading"
      onClick={e=>{if(e.target===preview.current) preview.current.close();}}>
      <section>
        <header><h2 id="story-heading">Instagram hikâyesi</h2>
          <button aria-label="Kapat" onClick={()=>preview.current.close()}>×</button>
        </header>
        <div ref={art} hidden><StoryArt books={books}/></div>
        {imageUrl && <img className="story-image" src={imageUrl} alt="2027 Kitap Ağacı hikâye görseli"/>}
        {canShare && <button type="button" className="story-camera" aria-label="Hikâye görselini paylaş" onClick={share}><StoryIcon/></button>}
        {imageUrl && <a className="story-download" href={imageUrl} download="philoshelf-2027.png">Hikâye görselini indir</a>}
        <button onClick={copy}>Bağlantıyı kopyala</button>
        {manualCopy && <input aria-label="Kitap ağacı bağlantısı" readOnly value={url} onFocus={e=>e.target.select()}/>}
        <p role="status">{status || (!ready ? 'Görsel hazırlanıyor…' : 'Görseli kaydetmek için üzerine basılı tutabilirsin.')}</p>
      </section>
    </dialog>
  </>;
}

function Pine({books, choose}) {
  return <div className="pine">
    <svg viewBox="0 0 300 325" aria-hidden="true">
      <Branches/>
    </svg>
    {books.map((book,i) => <button key={book.id} type="button" aria-label={book.title+' — '+book.author}
      aria-haspopup="dialog" onClick={()=>choose(book.id)}
      style={{left:spots[i][0]/3+'%',top:spots[i][1]/3.25+'%'}}><Ornament id={book.id}/></button>)}
  </div>;
}

export function BookTree() {
  const [session,setSession] = useState(null);
  const [books,setBooks] = useState(null);
  const [selected,choose] = useState(null);
  const dialog = useRef(null);
  function openBook(id) {
    choose(id);
    setMessage('');
    dialog.current.showModal();
  }
  const [page,setPage] = useState(0);
  const [editing,setEditing] = useState(null);
  const editor = useRef(null);
  function editBook(book) {
    if (!book?.mine || saving) return;
    dialog.current.close();
    setEditing(book);
    setMessage('');
    requestAnimationFrame(()=>{
      editor.current?.elements.namedItem('title')?.focus({preventScroll:true});
      editor.current?.scrollIntoView({block:'start'});
    });
  }
  const mine = books?.filter(book=>book.mine) || [];
  const [message,setMessage] = useState('');
  const [saving,setSaving] = useState(false);
  async function load() {
    setMessage('');
    try {
      const reader = localStorage.getItem(key);
      const refreshKey = 'philoshelf.user.refresh';
      const refreshToken = localStorage.getItem(refreshKey);
      const headers = reader ? {'X-Book-Reader':reader} : {};
      if (refreshToken) {
        const refreshed = await fetch('/api/auth/refresh', {
          method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({refreshToken}),
        });
        if (refreshed.ok) {
          const next = await refreshed.json();
          localStorage.setItem(refreshKey,next.refreshToken);
          setSession({user:next.user,accessToken:next.accessToken});
          headers.Authorization = 'Bearer '+next.accessToken;
        } else if (refreshed.status === 401) {
          setSession(null);
        } else throw Error();
      }
      const response = await fetch(endpoint,{headers});
      if (!response.ok) throw Error();
      const list = await response.json();
      setBooks(list);
      choose(list[0]?.id);

    } catch { setMessage('Öneriler yüklenemedi.'); }
  }
  useEffect(()=>{ document.title='2027 Kitap Ağacı · Philoshelf'; load(); },[]);
  async function save(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    setMessage('');
    try {
      const reader = localStorage.getItem(key) || crypto.randomUUID();
      localStorage.setItem(key,reader);
      const response = await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',...(session ? {Authorization:'Bearer '+session.accessToken} : {})},
        body:JSON.stringify({...Object.fromEntries(new FormData(form)),reader,id:editing?.id})});
      const book = await response.json();
      if (!response.ok) return setMessage(book.error || 'Öneri kaydedilemedi.');
      if (!session) {
        book.guestName = form.elements.guestName.value.trim();
        localStorage.setItem(key+'.name',book.guestName);
      }
      book.mine = true;
      setBooks([book,...books.filter(b=>b.id!==book.id)]);
      setPage(0);
      choose(book.id);
      setEditing(null);
      form.reset();
      setMessage(editing ? 'Önerin güncellendi.' : 'Önerin ağaçta!');
    } catch { setMessage('Öneri kaydedilemedi. Lütfen tekrar dene.'); }
    finally { setSaving(false); }
  }
  async function removeBook(book) {
    if (!book?.mine || saving || !window.confirm(`“${book.title}” önerini silmek istiyor musun? Bu işlem geri alınamaz.`)) return;
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch(endpoint,{
        method:'DELETE',
        headers:{'Content-Type':'application/json',...(session ? {Authorization:'Bearer '+session.accessToken} : {})},
        body:JSON.stringify({id:book.id,reader:localStorage.getItem(key)}),
      });
      const result = await response.json();
      if (!response.ok) return setMessage(result.error || 'Öneri silinemedi.');
      const next = books.filter(item=>item.id!==book.id);
      setBooks(next);
      setPage(p=>Math.min(p,Math.max(0,Math.ceil(next.length/spots.length)-1)));
      if (editing?.id===book.id) setEditing(null);
      if (selected===book.id) choose(null);
      dialog.current.close();
      setMessage('Önerin silindi. Bir öneri hakkın geri geldi.');
    } catch { setMessage('Öneri silinemedi. Lütfen tekrar dene.'); }
    finally { setSaving(false); }
  }
  const size = spots.length;
  const visible = books?.slice(page*size,(page+1)*size) || [];
  const current = visible.find(b=>b.id===selected);
  return <main className="book-year">
    <header className="year-bar"><a href="/">← Philoshelf</a><a href="#onerilerim">Önerilerim</a><StoryShare books={visible}/></header>
    <h1>2027’de Okunabilecek Kitaplar</h1>
    <p>Yeni yıl ağacına bir kitap as. Başkalarının önerilerini keşfetmek için süslere dokun.</p>
    <section id="tree" className="winter">
      <Pine books={visible} choose={openBook}/>
      {!books?.length && <div aria-live="polite">{books ? 'İlk kitabı sen öner!' : message || 'Yükleniyor…'}</div>}
      {books?.length>size && <nav aria-label="Ağaçlar"><span aria-live="polite">Ağaç {page+1} / {Math.ceil(books.length/size)}</span>{[-1,1].map(step=><button key={step}
        disabled={!books[(page+step)*size]} onClick={()=>{setPage(page+step);choose(books[(page+step)*size].id);}}>
        {step<0?'← Önceki':'Sonraki →'}</button>)}</nav>}
    </section>
    <dialog ref={dialog} className="book-gift" aria-labelledby="gift-title"
      onClick={event=>{if (event.target===event.currentTarget) dialog.current.close();}}>
      <article>
        <button type="button" aria-label="Kapat" onClick={()=>dialog.current.close()}>×</button>
        <span aria-hidden="true">✦</span>
        <p>2027 · KİTAP AĞACI</p>
        <h2 id="gift-title">{current?.title}</h2>
        <div>{current?.author}</div>
        {current?.reason && <blockquote><b>Okurun notu</b>{current.reason}</blockquote>}
        {current?.mine && <button type="button" className="gift-edit" disabled={saving}
          onClick={()=>editBook(current)}>Önerimi düzenle</button>}
        {current?.mine && <button className="remove-book" disabled={saving} onClick={()=>removeBook(current)}>Önerimi sil</button>}
        {message && current?.mine && <p role="status">{message}</p>}
      </article>
    </dialog>
    {!books && message && <button onClick={load}>Tekrar dene</button>}
    <section id="onerilerim" className="my-books">
      <h2>Önerilerim</h2>
      {books && <>
        <p>{mine.length===3 ? 'Üç öneri hakkını da kullandın.' : `${3-mine.length} kitap önerme hakkın kaldı.`}</p>
        {!mine.length && <small>Henüz burada bir önerin görünmüyor. Kitap eklediğinde buradan düzenleyebilir veya silebilirsin.</small>}
        {mine.map(book=><div className="my-book-row" key={book.id}>
          <span>{book.title}</span>
          <button disabled={saving} onClick={()=>editBook(book)} aria-label={book.title+' önerisini düzenle'}>Düzenle</button>
          <button disabled={saving} onClick={()=>removeBook(book)} aria-label={book.title+' önerisini sil'}>Sil</button>
        </div>)}
      </>}
    </section>
    {books && <div role="status">{message}</div>}
    {books && (mine.length<3 || editing) && <form ref={editor} key={editing?.id ?? 'new'} onSubmit={save}>
      {session ? <small>{session.user.name} olarak öneriyorsun. Adını ve e-postanı yalnızca yönetici görebilir.</small> :
        <label>Adın veya rumuzun<input name="guestName" defaultValue={editing?.guestName ?? localStorage.getItem(key+'.name') ?? ''} required maxLength={80} readOnly={saving}/>
          <small>Adını veya rumuzunu yalnızca yönetici görebilir.</small>
        </label>}
      <label>Kitap adı<input name="title" defaultValue={editing?.title} required pattern=".*\S.*" maxLength={120} readOnly={saving}/></label>
      <label>Yazar<input name="author" defaultValue={editing?.author} required pattern=".*\S.*" maxLength={80} readOnly={saving}/></label>
      <label>Bu kitabı neden öneriyorsun?
        <textarea name="reason" defaultValue={editing?.reason} required maxLength={500} rows={4} readOnly={saving}
          placeholder="Sende nasıl bir iz bıraktı? Kimlerin seveceğini düşünüyorsun?"
          onInput={e=>e.target.setCustomValidity(e.target.value.trim() ? '' : 'Lütfen öneri nedenini yaz.')}/>
        <small>En fazla 500 karakter. Notun kitapla birlikte herkese açık olacak.</small>
      </label>
      <button disabled={saving}>{saving?'Kaydediliyor…':editing?'Önerimi güncelle':'Ağaca kitap ekle'}</button>
      {editing && <button type="button" disabled={saving} onClick={()=>setEditing(null)}>Vazgeç</button>}
    </form>}
    {!!books?.length && <section><h2>Okuma listesi · {books.length} öneri</h2>
      {books.map((b,i)=><a className="book-row" href="#tree" key={b.id} onClick={()=>{setPage(Math.floor(i/size));openBook(b.id);}}>
        <b>{b.title}</b> {b.author}</a>)}</section>}
  </main>;
}
