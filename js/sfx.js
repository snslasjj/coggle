/* Tiny WebAudio synth – no audio files */
(function(){
  let ctx=null, muted = localStorage.getItem('trillion_muted')==='1';
  function ac(){ if(!ctx){ try{ ctx = new (window.AudioContext||window.webkitAudioContext)(); }catch(e){ return null; } } if(ctx.state==='suspended') ctx.resume(); return ctx; }
  function tone(freq, dur=0.15, type='sine', vol=0.08, delay=0, slide=0){
    if(muted) return; const c=ac(); if(!c) return;
    const t=c.currentTime+delay, o=c.createOscillator(), g=c.createGain();
    o.type=type; o.frequency.setValueAtTime(freq,t); if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(20,freq*slide), t+dur);
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+0.01); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t+dur+0.02);
  }
  const SFX = {
    click(){ tone(660,0.06,'triangle',0.05); },
    tick(){ tone(1200,0.04,'square',0.025); },
    submit(){ tone(440,0.1,'triangle',0.06); tone(660,0.12,'triangle',0.05,0.06); },
    award(score){ const n={5:1,10:2,20:3,50:4,100:6}[score]||1; const base=[262,330,392,523,659,784];
      for(let i=0;i<n;i++) tone(base[i],0.25,'triangle',0.07,i*0.08);
      if(score>=50) tone(130,0.9,'sawtooth',0.04,0,4); if(score===100) tone(1568,0.6,'sine',0.04,0.5); },
    timeout(){ tone(300,0.4,'sawtooth',0.05,0,0.4); },
    fanfare(){ [523,659,784,1047,784,1047].forEach((f,i)=>tone(f,0.3,'triangle',0.07,i*0.13)); },
    get muted(){ return muted; },
    toggle(){ muted=!muted; localStorage.setItem('trillion_muted',muted?'1':'0'); return muted; }
  };
  window.SFX = SFX;
})();
