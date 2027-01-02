import React, {useLayoutEffect, useRef, useState} from 'react';
import './journey.css';

export function Journey() {
  const root = useRef(null);
  const canvas = useRef(null);
  const replay = new URLSearchParams(location.search).get('intro')==='1';
  const [enabled,setEnabled] = useState(()=> replay || !location.hash && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  useLayoutEffect(()=>{
    if (!enabled) return;
    const el=root.current;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const restoration=history.scrollRestoration;
    history.scrollRestoration='manual';
    window.scrollTo(0,0);
    if (replay) {
      const url=new URL(location.href);
      url.searchParams.delete('intro');
      history.replaceState(history.state,'',url);
    }
    let stopped=false, world, frame, flat=false;
    let start, lastFrame, scroll=0, lead=0, walking=true;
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
    function render(now) {
      frame=0;
      const top=-el.getBoundingClientRect().top;
      const view=el.firstElementChild.offsetHeight;
      if (top>0) walking=false;
      if (top>=el.offsetHeight-1 || (!world && !flat)) return;
      // Freeze the opening distance on the first scroll to avoid a jump.
      if (walking) {
        start ??= now;
        const t=Math.min(1,(now-start)/2400);
        lead=.16*t*(1+t-t*t);
        if (t<1) schedule();
        else walking=false;
      }
      // Smooth the camera only, leaving native scrolling and the skip button intact.
      const targetScroll=Math.max(0,Math.min(1,top/(el.offsetHeight-view)));
      const dt=lastFrame==null ? 16 : Math.min(64,now-lastFrame);
      lastFrame=now;
      scroll+=(targetScroll-scroll)*(1-Math.exp(-dt/100));
      if (Math.abs(targetScroll-scroll)<.0002) {
        scroll=targetScroll;
        lastFrame=undefined;
      }
      else schedule();
      const progress=lead+(1-lead)*scroll;
      const exit=Math.max(0,(top-el.offsetHeight+view)/view);
      el.style.setProperty('--fade',Math.min(1,exit*1.4));
      el.style.setProperty('--progress',progress);
      if (flat) {
        const index=Math.round(progress*59);
        el.style.setProperty('--column',(index%6)*20+'%');
        el.style.setProperty('--row',Math.floor(index/6)*100/9+'%');
      } else if (world) {
        try {
          world.draw(progress,el.clientWidth,view);
          el.classList.add('painted');
        }
        catch { fallback(); }
      }
    }
    function schedule() {
      if (!frame) frame=requestAnimationFrame(render);
    }
    import('./trail.js').then(({createTrail})=>{
      if (stopped) return;
      world=createTrail(canvas.current);
      schedule();
    }).catch(fallback);
    const target=canvas.current;
    target.addEventListener('webglcontextlost',fallback);
    window.addEventListener('resize',schedule);
    window.addEventListener('scroll',schedule,{passive:true});
    motion.addEventListener('change',reduce);
    return ()=>{
      stopped=true;
      history.scrollRestoration=restoration;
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
        const home=document.getElementById('anasayfa');
        home.focus({preventScroll:true});
        home.scrollIntoView();
      }}>Girişi atla ↓</button>
      <div className="trail-hint">Yolu takip etmek için kaydır</div>
    </div>
  </section>;
}
