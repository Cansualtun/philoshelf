import React, {useEffect, useRef, useState} from 'react';

const size = 144;

async function avatarRequest(token, method, pixels) {
  const response = await fetch('/api/me/avatar', {
    method,
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:pixels ? JSON.stringify({pixels}) : undefined
  });
  if (response.status === 401) throw Error('Oturum süren doldu. Sayfayı yenile.');
  if (!response.ok) throw Error('Fotoğraf işlemi başarısız. Tekrar dene.');
  return response.json();
}

async function crop(file) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10*1024*1024)
    throw Error('En fazla 10 MB boyutunda JPG, PNG veya WebP seç.');
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  const side = Math.min(bitmap.width,bitmap.height);
  context.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,size,size);
  bitmap.close();
  const data = context.getImageData(0,0,size,size).data;
  let bytes = '';
  for (let i=0;i<data.length;i+=4096) bytes += String.fromCharCode(...data.subarray(i,i+4096));
  return btoa(bytes);
}

export function Avatar({name,token}) {
  const input = useRef(null);
  const canvas = useRef(null);
  const [photo,setPhoto] = useState(null);
  const [draft,setDraft] = useState(null);
  const [busy,setBusy] = useState(true);
  const [message,setMessage] = useState('');
  const current = draft || photo;

  useEffect(()=>{
    avatarRequest(token,'GET').then(data=>setPhoto(data.pixels))
      .catch(error=>setMessage(error.message)).finally(()=>setBusy(false));
  },[token]);

  useEffect(()=>{
    if (!current) return;
    const data = Uint8ClampedArray.from(atob(current),c=>c.charCodeAt(0));
    canvas.current.getContext('2d').putImageData(new ImageData(data,size,size),0,0);
  },[current]);

  async function choose(event) {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = '';
    setBusy(true);
    setMessage('');
    try { setDraft(await crop(file)); }
    catch(error) { setMessage(error.name==='Error' ? error.message : 'Fotoğraf okunamadı. Başka bir görsel seç.'); }
    finally { setBusy(false); }
  }

  async function save(next) {
    if (!next && !window.confirm('Profil fotoğrafını kaldırmak istiyor musun?')) return;
    setBusy(true);
    try {
      await avatarRequest(token,next?'PUT':'DELETE',next);
      setPhoto(next);
      setDraft(null);
      setMessage(next?'Fotoğraf kaydedildi.':'Fotoğraf kaldırıldı.');
    } catch(error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  return <div className="avatar">
    {current ? <canvas width={size} height={size} ref={canvas} role="img" aria-label="Profil fotoğrafı"/> :
      <div className="initial">{name[0].toLocaleUpperCase('tr')}</div>}
    <input hidden type="file" ref={input} accept="image/jpeg,image/png,image/webp" onChange={choose}/>
    {draft ? <>
      <button disabled={busy} onClick={()=>save(draft)}>Fotoğrafı kaydet</button>
      <button disabled={busy} onClick={()=>{setDraft(null);setMessage('');}}>Vazgeç</button>
    </> : <>
      <button disabled={busy} onClick={()=>input.current.click()}>{photo?'Fotoğrafı değiştir':'Fotoğraf ekle'}</button>
      {photo && <button disabled={busy} onClick={()=>save(null)}>Kaldır</button>}
    </>}
    <small role="status">{busy?'Fotoğraf yükleniyor…':message}</small>
  </div>;
}
