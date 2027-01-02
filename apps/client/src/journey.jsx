import React, {useEffect, useRef, useState} from 'react';
import './journey.css';

function seen() {
  try { return sessionStorage.getItem('philoshelf.intro')==='1'; }
  catch { return false; }
}
function remember() {
  try { sessionStorage.setItem('philoshelf.intro','1'); }
  catch { /* Storage can be unavailable in private browsing. */ }
}

export function Journey() {
  const root = useRef(null);
  const canvas = useRef(null);
  const [enabled,setEnabled] = useState(()=> !location.hash && !matchMedia('(prefers-reduced-motion: reduce)').matches && !seen());
  useEffect(()=>{
    if (!enabled) return;
    const el=root.current;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    let stopped=false, world, frame;
    function fallback() {
      if (!stopped) { remember(); setEnabled(false); }
    }
    function render() {
      frame=0;
      const top=-el.getBoundingClientRect().top;
      const view=el.firstElementChild.offsetHeight;
      if (top>=el.offsetHeight-1) {
        remember();
        return;
      }
      const progress=Math.max(0,Math.min(1,top/(el.offsetHeight-view)));
      const exit=Math.max(0,(top-el.offsetHeight+view)/view);
      el.style.setProperty('--fade',Math.min(1,exit*1.4));
      el.style.setProperty('--progress',progress);
      world?.draw(progress,el.clientWidth,view);
    }
    function schedule() {
      if (!frame) frame=requestAnimationFrame(render);
    }
    import('./trail.js').then(({createTrail})=>{
      if (stopped) return;
      world=createTrail(canvas.current);
      render();
      el.classList.add('painted');
    }).catch(fallback);
    const target=canvas.current;
    target.addEventListener('webglcontextlost',fallback);
    window.addEventListener('resize',schedule);
    window.addEventListener('scroll',schedule,{passive:true});
    motion.addEventListener('change',fallback);
    return ()=>{
      stopped=true;
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll',schedule);
      window.removeEventListener('resize',schedule);
      motion.removeEventListener('change',fallback);
      target.removeEventListener('webglcontextlost',fallback);
      world?.dispose();
    };
  },[enabled]);

  if(!enabled) return null;
  return <section ref={root} className="journey" aria-label="Philoshelf’e giriş">
    <div>
      <canvas ref={canvas} aria-hidden="true"/>
      <strong>Philoshelf<span>.</span></strong>
      <button onClick={()=>{
        remember();
        const home=document.getElementById('anasayfa');
        home.focus({preventScroll:true});
        home.scrollIntoView();
      }}>Girişi atla ↓</button>
      <div className="trail-hint">Yolu takip etmek için kaydır</div>
    </div>
  </section>;
}
