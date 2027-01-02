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
  const replay = new URLSearchParams(location.search).get('intro')==='1';
  const [enabled,setEnabled] = useState(()=> replay || !location.hash && !matchMedia('(prefers-reduced-motion: reduce)').matches && !seen());
  useEffect(()=>{
    if (!enabled) return;
    const el=root.current;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    if (replay) {
      const url=new URL(location.href);
      url.searchParams.delete('intro');
      history.replaceState(history.state,'',url);
      window.scrollTo(0,0);
    }
    let stopped=false, world, frame, flat=false;
    function reduce() {
      if (motion.matches) setEnabled(false);
    }
    function fallback() {
      if (stopped || flat) return;
      flat=true;
      el.classList.remove('painted');
      el.classList.add('frames');
      schedule();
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
      if (flat) {
        const index=Math.round(progress*59);
        el.style.setProperty('--column',(index%6)*20+'%');
        el.style.setProperty('--row',Math.floor(index/6)*100/9+'%');
      } else if (world) {
        try { world.draw(progress,el.clientWidth,view); }
        catch { fallback(); }
      }
    }
    function schedule() {
      if (!frame) frame=requestAnimationFrame(render);
    }
    import('./trail.js').then(({createTrail})=>{
      if (stopped) return;
      world=createTrail(canvas.current);
      render();
      if (!flat) el.classList.add('painted');
    }).catch(fallback);
    const target=canvas.current;
    target.addEventListener('webglcontextlost',fallback);
    window.addEventListener('resize',schedule);
    window.addEventListener('scroll',schedule,{passive:true});
    motion.addEventListener('change',reduce);
    return ()=>{
      stopped=true;
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll',schedule);
      window.removeEventListener('resize',schedule);
      motion.removeEventListener('change',reduce);
      target.removeEventListener('webglcontextlost',fallback);
      world?.dispose();
    };
  },[enabled]);

  if(!enabled) return null;
  return <section ref={root} className="journey" aria-label="Philoshelf’e giriş">
    <div>
      <div className="trail-frames" aria-hidden="true"/>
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
