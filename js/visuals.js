/* Subject visualisations (progress p = total/10000):
   Physics  = Rocket to the Milky Way (launch pad -> Milky Way)
   Maths    = Through the Ages (Iron Age -> far future)
   Economics= Treasure Dig (plain dirt -> mountain of gold & jewels) */
(function(){
  const TAU=Math.PI*2, rand=(a,b)=>a+Math.random()*(b-a), clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), lerp=(a,b,t)=>a+(b-a)*t;
  function fit(cv){ const d=Math.min(2,window.devicePixelRatio||1), w=cv.clientWidth||600, h=cv.clientHeight||400;
    if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){ cv.width=Math.round(w*d); cv.height=Math.round(h*d); }
    return {w:cv.width,h:cv.height,d}; }
  function loop(fn){ let id, last=performance.now(), alive=true; const f=t=>{ if(!alive) return; const dt=Math.min(0.05,Math.max(0,(t-last)/1000)); last=t; fn(dt,t/1000); id=requestAnimationFrame(f); }; id=requestAnimationFrame(f); return ()=>{alive=false; cancelAnimationFrame(id);} }
  const ease=(cur,tgt,k,dt)=>cur+(tgt-cur)*(1-Math.exp(-k*dt));
  function fmt(n,dp=0){ const p=n.toFixed(dp).split('.'); p[0]=p[0].replace(/\B(?=(\d{3})+(?!\d))/g,','); return p.join('.'); }
  function mix(c1,c2,t){ const a=c1.match(/\w\w/g).map(x=>parseInt(x,16)), b=c2.match(/\w\w/g).map(x=>parseInt(x,16)); return 'rgb('+a.map((v,i)=>Math.round(lerp(v,b[i],t))).join(',')+')'; }
  function sky(g,w,h,top,bot,y1){ const s=g.createLinearGradient(0,0,0,y1||h); s.addColorStop(0,top); s.addColorStop(1,bot); g.fillStyle=s; g.fillRect(0,0,w,y1||h); }
  function glow(g,x,y,r,col){ const gr=g.createRadialGradient(x,y,0,x,y,r); gr.addColorStop(0,col); gr.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=gr; g.beginPath(); g.arc(x,y,r,0,TAU); g.fill(); }
  function flashOverlay(g,w,h,f,col){ if(f>0){ g.globalAlpha=f*0.35; g.fillStyle=col; g.fillRect(0,0,w,h); g.globalAlpha=1; } }
  function KX(cv){ return (cv.clientWidth||0)>900 ? 0.72 : 1; }
  const COL={5:'#94a3b8',10:'#4ade80',20:'#fb923c',50:'#e879f9',100:'#fde047'};

  /* ================= PHYSICS: ROCKET ================= */
  function Physics(cv){
    const g=cv.getContext('2d'); let target=0, p=0, boost=0, flash=0, fcol='#fff', vel=0;
    const stars=Array.from({length:300},()=>({x:Math.random(),y:Math.random(),r:Math.random()*1.5+0.3,tw:Math.random()*TAU}));
    const clouds=Array.from({length:14},(_,i)=>({x:Math.random(),y:Math.random()*0.7,s:rand(0.6,1.4)}));
    const galaxy=Array.from({length:1800},()=>{ const arm=Math.floor(Math.random()*4), r=Math.pow(Math.random(),0.7), a=arm*TAU/4+r*5.2+rand(-0.35,0.35)*(1.1-r); return {r,a,c:Math.random()<0.5?'#cfe3ff':(Math.random()<0.5?'#ffd6f0':'#fff3c4'),s:rand(0.4,1.6)}; });
    const smoke=[];
    const STOPS=[[0,0,'Launch pad'],[0.05,12,'Lower atmosphere'],[0.12,100,'Edge of space (Kármán line)'],[0.2,400,'Low Earth orbit'],[0.32,384400,'The Moon'],[0.45,7.8e7,'Mars'],[0.6,6.3e8,'Jupiter'],[0.72,1.28e9,'Saturn'],[0.82,1.8e10,'Edge of the Solar System'],[0.9,4e13,'Interstellar space'],[0.98,2.5e17,'The Milky Way'],[1,2.6e17,'The Milky Way']];
    function altKm(q){ for(let i=1;i<STOPS.length;i++){ if(q<=STOPS[i][0]){ const a=STOPS[i-1], b=STOPS[i], t=(q-a[0])/(b[0]-a[0]); return Math.pow(10,lerp(Math.log10(a[1]+1),Math.log10(b[1]+1),t))-1; } } return 2.6e17; }
    function where(q){ let s=STOPS[0][2]; for(const x of STOPS) if(q>=x[0]-0.02) s=x[2]; return s; }
    function next(q){ for(const x of STOPS) if(x[0]>q+0.02) return x[2]; return 'You made it!'; }
    function altStr(km){ if(km<1) return Math.round(km*1000)+' m'; if(km<1e8) return fmt(km)+' km'; if(km<1e13) return fmt(km/1.496e8,1)+' AU'; return fmt(km/9.461e12)+' light-years'; }
    function planet(x,y,r,c1,c2,ring){ if(y-r*2>99999) return; const gr=g.createRadialGradient(x-r*0.4,y-r*0.4,r*0.1,x,y,r); gr.addColorStop(0,c1); gr.addColorStop(1,c2); 
      if(ring){ g.save(); g.translate(x,y); g.rotate(-0.35); g.strokeStyle='rgba(230,210,160,0.75)'; g.lineWidth=r*0.18; g.beginPath(); g.ellipse(0,0,r*2.1,r*0.5,0,Math.PI,TAU); g.stroke(); g.restore(); }
      g.fillStyle=gr; g.beginPath(); g.arc(x,y,r,0,TAU); g.fill();
      if(ring){ g.save(); g.translate(x,y); g.rotate(-0.35); g.strokeStyle='rgba(230,210,160,0.85)'; g.lineWidth=r*0.18; g.beginPath(); g.ellipse(0,0,r*2.1,r*0.5,0,0,Math.PI); g.stroke(); g.restore(); } }
    const stop=loop((dt,t)=>{ const {w,h}=fit(cv); const old=p; p=ease(p,target,1.2,dt); vel=(p-old)/Math.max(dt,1e-3); boost=Math.max(0,boost-dt*0.5); flash=Math.max(0,flash-dt*1.5);
      const W=w*KX(cv), K=h*6, dark=clamp(p/0.16,0,1);
      // sky
      sky(g,w,h,mix('3b8fe0','03040c',dark),mix('bfe3ff','060814',dark));
      // stars (parallax, faster when climbing)
      for(const s of stars){ s.y=(s.y+dt*(0.004+vel*3)*s.r)%1; g.globalAlpha=dark*(0.5+0.5*Math.sin(t*2+s.tw)); g.fillStyle='#fff'; g.fillRect(s.x*w,s.y*h,s.r*(w/700),s.r*(w/700)); }
      g.globalAlpha=1;
      // nebula glow late
      const neb=clamp((p-0.78)/0.15,0,1); if(neb>0){ g.globalAlpha=neb*0.6; glow(g,w*0.2,h*0.3,w*0.4,'rgba(170,80,255,0.5)'); glow(g,W*0.85,h*0.6,w*0.35,'rgba(60,160,255,0.45)'); g.globalAlpha=1; }
      // sun far away
      planet(W*0.85,h*0.25+(p-0.55)*K*0.5,w*0.05,'#fff7c2','#ffb300'); if(p<0.9) { g.globalAlpha=0.4; glow(g,w*0.85,h*0.25+(p-0.55)*K*0.5,w*0.14,'rgba(255,210,90,0.8)'); g.globalAlpha=1; }
      // bodies passing by
      planet(W*0.22,h*0.45+(p-0.32)*K,w*0.09,'#f2f2f2','#7a7a7a');           // Moon
      planet(W*0.78,h*0.45+(p-0.45)*K,w*0.07,'#ff9a66','#8a2b0e');           // Mars
      planet(W*0.2,h*0.45+(p-0.6)*K,w*0.14,'#f3d1a6','#a0522d');             // Jupiter
      g.globalAlpha=0.6; for(let i=0;i<4;i++){ const yy=h*0.45+(p-0.6)*K; g.fillStyle=i%2?'rgba(160,90,40,0.6)':'rgba(255,240,220,0.4)'; g.fillRect(W*0.2-w*0.13,yy-w*0.06+i*w*0.035,w*0.26,w*0.012); } g.globalAlpha=1;
      planet(W*0.8,h*0.45+(p-0.72)*K,w*0.08,'#f8e6b0','#b8913e',true);     // Saturn
      // Milky Way
      const gv=clamp((p-0.86)/0.12,0,1); if(gv>0){ const gx=W*0.5, gy=h*0.36+(p-1)*K*0.6, gs=Math.min(w,h)*(0.25+gv*0.35);
        g.globalAlpha=gv; glow(g,gx,gy,gs*0.45,'rgba(255,240,200,0.9)');
        for(const s of galaxy){ const a=s.a+t*0.05, x=gx+Math.cos(a)*s.r*gs, y=gy+Math.sin(a)*s.r*gs*0.55; g.fillStyle=s.c; g.fillRect(x,y,s.s,s.s); }
        g.globalAlpha=1; }
      // Earth: ground -> globe -> gone
      const R=w*(5*Math.exp(-13*p)+0.12), ecy=h*0.9+R+p*h*2.6;
      if(ecy-R<h){ const eg=g.createRadialGradient(W/2-R*0.3,ecy-R*0.6,R*0.1,W/2,ecy,R); eg.addColorStop(0,'#4fb35a'); eg.addColorStop(0.6,'#2a7bd0'); eg.addColorStop(1,'#0c2a66');
        g.fillStyle=eg; g.beginPath(); g.arc(W/2,ecy,R,0,TAU); g.fill(); g.strokeStyle='rgba(140,200,255,'+(0.3+dark*0.5)+')'; g.lineWidth=Math.max(3,R*0.03); g.stroke();
        if(p<0.05){ g.fillStyle='#3d8b3d'; g.fillRect(0,h*0.9+p*K,w,h); g.fillStyle='#777'; g.fillRect(W*0.42,h*0.86+p*K,w*0.16,h*0.04);
          g.strokeStyle='#c0392b'; g.lineWidth=4; const tx=W*0.62, ty=h*0.9+p*K; g.beginPath(); g.moveTo(tx,ty); g.lineTo(tx,ty-h*0.45); g.stroke(); for(let i=0;i<8;i++){ g.beginPath(); g.moveTo(tx,ty-i*h*0.055); g.lineTo(tx+14,ty-(i+1)*h*0.055); g.stroke(); } } }
      // clouds
      for(const c of clouds){ const y=c.y*h*0.9+p*h*9-h*0.1; if(y>-60&&y<h+60){ g.fillStyle='rgba(255,255,255,0.85)'; for(let k=0;k<4;k++){ g.beginPath(); g.arc(c.x*w+k*22*c.s,y-(k%2)*10*c.s,22*c.s*(w/800+0.4),0,TAU); g.fill(); } } }
      // rocket
      const rx=W/2+Math.sin(t*1.3)*w*0.01+(boost>0?rand(-2,2)*boost:0), ry=h*0.6, S=Math.min(w,h)*0.09;
      const fl=S*(1.2+boost*2.5+Math.random()*0.4);
      const fg=g.createLinearGradient(0,ry+S,0,ry+S+fl); fg.addColorStop(0,'#fff6c0'); fg.addColorStop(0.3,'#ffb000'); fg.addColorStop(1,'rgba(255,60,0,0)'); g.fillStyle=fg;
      g.beginPath(); g.moveTo(rx-S*0.28,ry+S); g.quadraticCurveTo(rx,ry+S+fl*1.1,rx+S*0.28,ry+S); g.fill(); glow(g,rx,ry+S*1.2,S*1.2,'rgba(255,170,40,0.5)');
      if(Math.random()<0.6) smoke.push({x:rx+rand(-5,5),y:ry+S+fl*0.8,r:rand(4,9),life:1});
      for(const s of smoke){ s.y+=dt*(60+vel*h*0.4); s.r+=dt*14; s.life-=dt*0.8; g.fillStyle='rgba(220,220,230,'+(Math.max(0,s.life)*0.35*(1-dark*0.7))+')'; g.beginPath(); g.arc(s.x,s.y,s.r,0,TAU); g.fill(); }
      for(let i=smoke.length-1;i>=0;i--) if(smoke[i].life<=0) smoke.splice(i,1);
      g.fillStyle='#c0392b'; g.beginPath(); g.moveTo(rx-S*0.32,ry+S*0.55); g.lineTo(rx-S*0.65,ry+S*1.1); g.lineTo(rx-S*0.32,ry+S*0.95); g.fill(); g.beginPath(); g.moveTo(rx+S*0.32,ry+S*0.55); g.lineTo(rx+S*0.65,ry+S*1.1); g.lineTo(rx+S*0.32,ry+S*0.95); g.fill();
      const bg=g.createLinearGradient(rx-S*0.32,0,rx+S*0.32,0); bg.addColorStop(0,'#9aa3b5'); bg.addColorStop(0.4,'#ffffff'); bg.addColorStop(1,'#7d8597'); g.fillStyle=bg;
      g.beginPath(); g.moveTo(rx,ry-S*1.3); g.bezierCurveTo(rx+S*0.45,ry-S*0.8,rx+S*0.34,ry+S*0.3,rx+S*0.32,ry+S); g.lineTo(rx-S*0.32,ry+S); g.bezierCurveTo(rx-S*0.34,ry+S*0.3,rx-S*0.45,ry-S*0.8,rx,ry-S*1.3); g.fill();
      g.fillStyle='#c0392b'; g.beginPath(); g.moveTo(rx,ry-S*1.3); g.bezierCurveTo(rx+S*0.25,ry-S*1.05,rx+S*0.36,ry-S*0.85,rx+S*0.37,ry-S*0.75); g.lineTo(rx-S*0.37,ry-S*0.75); g.bezierCurveTo(rx-S*0.36,ry-S*0.85,rx-S*0.25,ry-S*1.05,rx,ry-S*1.3); g.fill();
      g.fillStyle='#1e3a5f'; g.beginPath(); g.arc(rx,ry-S*0.3,S*0.17,0,TAU); g.fill(); g.strokeStyle='#d0d6e0'; g.lineWidth=S*0.06; g.stroke(); g.fillStyle='rgba(120,200,255,0.8)'; g.beginPath(); g.arc(rx-S*0.05,ry-S*0.35,S*0.06,0,TAU); g.fill();
      g.fillStyle='#c0392b'; g.fillRect(rx-S*0.04,ry+S*0.3,S*0.08,S*0.7);
      flashOverlay(g,w,h,flash,fcol);
    });
    return { stop,
      stats(){ return [{l:'Altitude',v:altStr(altKm(p))},{l:'Location',v:where(p)},{l:'Next stop',v:next(p)}]; },
      award(s,total){ target=clamp(total/10000,0,1); boost=0.4+s/100; flash=s>=50?0.9:0.3; fcol=COL[s]; },
      headline(){ return where(target)+' ('+altStr(altKm(target))+')'; } };
  }

  /* ================= MATHS: THROUGH THE AGES ================= */
  function Maths(cv){
    const g=cv.getContext('2d'); let target=0, p=0, flash=0, fcol='#fff', W=600;
    const ERAS=[
      {n:'Iron Age',y:-800,m:'Tally marks & counting',top:'6fb3e8',bot:'f6e2b3',gr:'5e8c3a'},
      {n:'Classical Greece',y:-300,m:'Euclid\'s geometry',top:'4aa3f0',bot:'d9f0ff',gr:'b9a46a'},
      {n:'Medieval',y:1200,m:'Algebra & Fibonacci',top:'7b9ccf',bot:'e7d9c4',gr:'4f7a33'},
      {n:'Renaissance',y:1500,m:'Perspective & logarithms',top:'f0a65a',bot:'ffe6b8',gr:'8a7a4a'},
      {n:'Industrial Revolution',y:1850,m:'Calculus & statistics',top:'7d7068',bot:'c9b39a',gr:'4a3f36'},
      {n:'Modern Day',y:2025,m:'Computers & algorithms',top:'1d5fa8',bot:'9fd3ff',gr:'3a3f47'},
      {n:'Far Future',y:3000,m:'Quantum computing & AI',top:'0b0420',bot:'5a1a8a',gr:'140a2a'}];
    const st=Array.from({length:160},()=>({x:Math.random(),y:Math.random()*0.6,r:Math.random()*1.4+0.3}));
    const smoke=[]; const cars=Array.from({length:9},(_,i)=>({x:Math.random(),y:rand(0.12,0.5),v:rand(0.05,0.18)*(i%2?1:-1),c:['#00f0ff','#ff3df0','#ffe14d'][i%3]}));
    function hut(x,gy,s){ g.fillStyle='#8b6b43'; g.fillRect(x-s,gy-s*0.9,s*2,s*0.9); g.fillStyle='#c9a25a'; g.beginPath(); g.moveTo(x-s*1.25,gy-s*0.85); g.lineTo(x,gy-s*2.3); g.lineTo(x+s*1.25,gy-s*0.85); g.fill(); g.strokeStyle='rgba(120,90,40,0.6)'; g.lineWidth=1; for(let i=1;i<6;i++){ g.beginPath(); g.moveTo(x,gy-s*2.3); g.lineTo(x-s*1.25+i*s*0.42,gy-s*0.85); g.stroke(); } g.fillStyle='#2a1a0a'; g.fillRect(x-s*0.2,gy-s*0.55,s*0.4,s*0.55); }
    function fire(x,gy,s,t){ for(let i=0;i<3;i++){ g.fillStyle=['#ff4500','#ffa500','#fff1a0'][i]; const f=s*(1-i*0.3)*(1+0.15*Math.sin(t*12+i)); g.beginPath(); g.moveTo(x-f*0.5,gy); g.quadraticCurveTo(x,gy-f*2,x+f*0.5,gy); g.fill(); } glow(g,x,gy-s,s*4,'rgba(255,150,50,0.35)'); }
    function smokeAt(x,y,col,rate,dt){ if(Math.random()<rate) smoke.push({x,y,r:rand(4,8),l:1,c:col}); }
    function era(i,w,h,gy,t,dt){ const u=Math.min(w,h)/400;
      if(i===0){ g.fillStyle='#6f9a45'; g.beginPath(); g.moveTo(0,gy); g.quadraticCurveTo(w*0.3,gy-h*0.25,w*0.6,gy); g.quadraticCurveTo(w*0.8,gy-h*0.15,w,gy); g.fill();
        for(let k=0;k<5;k++){ g.fillStyle='#8d8d8d'; g.fillRect(w*0.72+k*w*0.035,gy-h*0.09,w*0.015,h*0.09); }
        hut(w*0.2,gy,30*u); hut(w*0.45,gy,38*u); hut(w*0.85,gy,26*u); fire(w*0.32,gy,9*u,t); smokeAt(w*0.32,gy-25*u,'150,150,150',0.3);
        for(let k=0;k<3;k++){ const x=w*(0.55+k*0.04)+Math.sin(t+k)*4; g.strokeStyle='#3a2a1a'; g.lineWidth=2*u; g.beginPath(); g.arc(x,gy-22*u,4*u,0,TAU); g.moveTo(x,gy-18*u); g.lineTo(x,gy-8*u); g.lineTo(x-4*u,gy); g.moveTo(x,gy-8*u); g.lineTo(x+4*u,gy); g.stroke(); } }
      if(i===1){ g.fillStyle='#2f7fc1'; g.fillRect(0,gy-h*0.05,w,h*0.05); const cx=W*0.5, tw=W*0.6, base=gy-h*0.05; g.fillStyle='#efe6d2';
        for(let k=0;k<3;k++) g.fillRect(cx-tw/2-k*8*u,base-k*6*u-6*u,tw+k*16*u,6*u);
        const top=base-18*u-h*0.32; for(let k=0;k<8;k++){ const x=cx-tw/2+tw*(k+0.5)/8; const cg=g.createLinearGradient(x-8*u,0,x+8*u,0); cg.addColorStop(0,'#cfc4ab'); cg.addColorStop(0.5,'#fffaf0'); cg.addColorStop(1,'#bfb49a'); g.fillStyle=cg; g.fillRect(x-7*u,top,14*u,base-18*u-top); }
        g.fillStyle='#f3ead6'; g.fillRect(cx-tw/2-6*u,top-12*u,tw+12*u,12*u); g.beginPath(); g.moveTo(cx-tw/2-10*u,top-12*u); g.lineTo(cx,top-h*0.12); g.lineTo(cx+tw/2+10*u,top-12*u); g.fill();
        for(const x of [w*0.1,w*0.9]){ g.fillStyle='#6b4f2a'; g.fillRect(x-3*u,gy-50*u,6*u,40*u); g.fillStyle='#6f8f3f'; g.beginPath(); g.arc(x,gy-55*u,20*u,0,TAU); g.fill(); } }
      if(i===2){ g.fillStyle='#5f8a3d'; g.beginPath(); g.moveTo(0,gy); g.quadraticCurveTo(w/2,gy-h*0.12,w,gy); g.fill(); const cx=W/2, by=gy-h*0.06, cw=W*0.5, wh=h*0.22; g.fillStyle='#8f8a80';
        g.fillRect(cx-cw/2,by-wh,cw,wh); for(let k=0;k<12;k++) g.fillRect(cx-cw/2+k*cw/12,by-wh-10*u,cw/24,10*u);
        for(const tx of [cx-cw/2,cx+cw/2,cx]){ const th=wh*(tx===cx?1.7:1.4), tw2=w*0.08; g.fillStyle='#7e7970'; g.fillRect(tx-tw2/2,by-th,tw2,th); for(let k=0;k<4;k++) g.fillRect(tx-tw2/2+k*tw2/4,by-th-8*u,tw2/8,8*u);
          g.strokeStyle='#333'; g.lineWidth=2; g.beginPath(); g.moveTo(tx,by-th-8*u); g.lineTo(tx,by-th-40*u); g.stroke(); g.fillStyle='#c0392b'; g.beginPath(); g.moveTo(tx,by-th-40*u); g.quadraticCurveTo(tx+12*u,by-th-36*u+Math.sin(t*4+tx)*4,tx+24*u,by-th-34*u); g.lineTo(tx,by-th-26*u); g.fill(); g.fillStyle='#222'; g.fillRect(tx-3*u,by-th*0.6,6*u,12*u); }
        g.fillStyle='#3a2a1a'; g.beginPath(); g.moveTo(cx-14*u,by); g.lineTo(cx-14*u,by-24*u); g.arc(cx,by-24*u,14*u,Math.PI,0); g.lineTo(cx+14*u,by); g.fill(); }
      if(i===3){ for(let k=0;k<9;k++){ const x=k*w/9, hh=h*(0.1+0.06*((k*7)%3)); g.fillStyle=['#d98b4f','#e6b07a','#c9704a'][k%3]; g.fillRect(x+2,gy-hh,w/9-4,hh); g.fillStyle='#a2452c'; g.beginPath(); g.moveTo(x,gy-hh); g.lineTo(x+w/18,gy-hh-12*u); g.lineTo(x+w/9,gy-hh); g.fill(); g.fillStyle='#4a3020'; g.fillRect(x+w/18-4*u,gy-hh*0.6,8*u,10*u); }
        const cx=W*0.5, by=gy-h*0.18, R=W*0.11; g.fillStyle='#efe0c8'; g.fillRect(cx-R*1.4,by-h*0.12,R*2.8,h*0.12+h*0.18-h*0.02); g.fillStyle='#e8d5b0'; g.fillRect(cx-R*1.05,by-h*0.2,R*2.1,h*0.09);
        g.fillStyle='#b5532c'; g.beginPath(); g.ellipse(cx,by-h*0.2,R,R*1.1,0,Math.PI,TAU); g.fill(); g.strokeStyle='#f3e3c8'; g.lineWidth=2; for(let k=-2;k<=2;k++){ g.beginPath(); g.ellipse(cx,by-h*0.2,Math.abs(k)*R/2.5+0.1,R*1.1,0,Math.PI,TAU); g.stroke(); }
        g.fillStyle='#f3e3c8'; g.fillRect(cx-6*u,by-h*0.2-R*1.1-16*u,12*u,16*u); g.beginPath(); g.arc(cx,by-h*0.2-R*1.1-18*u,5*u,0,TAU); g.fill(); }
      if(i===4){ for(let k=0;k<4;k++){ const x=w*(0.05+k*0.24), fw=w*0.2, fh=h*0.16; g.fillStyle='#7a3b2a'; g.fillRect(x,gy-fh,fw,fh); g.fillStyle='#5c2c20'; for(let j=0;j<4;j++){ g.beginPath(); g.moveTo(x+j*fw/4,gy-fh); g.lineTo(x+j*fw/4,gy-fh-14*u); g.lineTo(x+(j+1)*fw/4,gy-fh); g.fill(); }
          g.fillStyle='#ffcf6a'; for(let j=0;j<4;j++) g.fillRect(x+6*u+j*fw/4,gy-fh*0.6,fw/8,fh*0.2);
          const chx=x+fw*0.8, cht=h*(0.28+0.05*(k%2)); g.fillStyle='#5a2b1e'; g.fillRect(chx,gy-cht,12*u,cht); smokeAt(chx+6*u,gy-cht,'70,60,55',0.5); }
        const trx=((t*0.08)%1.4-0.2)*w; g.fillStyle='#222'; g.fillRect(0,gy-3*u,w,3*u); g.fillStyle='#1d1d1d'; g.fillRect(trx,gy-28*u,60*u,22*u); g.fillRect(trx+40*u,gy-44*u,10*u,16*u); g.fillStyle='#8b0000'; g.fillRect(trx-50*u,gy-24*u,45*u,18*u); g.fillRect(trx-100*u,gy-24*u,45*u,18*u);
        g.fillStyle='#444'; for(const o of [10,30,50,-40,-20,-90,-70]){ g.beginPath(); g.arc(trx+o*u,gy-5*u,5*u,0,TAU); g.fill(); } smokeAt(trx+45*u,gy-46*u,'200,200,200',0.4); }
      if(i===5){ for(let k=0;k<14;k++){ const bw=w/14, x=k*bw, bh=h*(0.18+0.42*Math.abs(Math.sin(k*2.3))); const bgc=g.createLinearGradient(x,0,x+bw,0); bgc.addColorStop(0,'#4d6a8c'); bgc.addColorStop(1,'#26364a'); g.fillStyle=bgc; g.fillRect(x+2,gy-bh,bw-4,bh);
          g.fillStyle='rgba(255,240,180,0.8)'; for(let yy=gy-bh+6;yy<gy-6;yy+=9*u) for(let xx=x+5;xx<x+bw-7;xx+=7*u) if(((xx*13+yy*7)|0)%5>1) g.fillRect(xx,yy,3*u,4*u); }
        g.fillStyle='#2b2b2b'; g.fillRect(0,gy,w,8*u); for(let k=0;k<6;k++){ const x=((t*0.1+k/6)%1)*w; g.fillStyle=['#e74c3c','#f1c40f','#3498db'][k%3]; g.fillRect(x,gy+1,16*u,6*u); }
        const px=((t*0.03)%1.3-0.15)*w; g.fillStyle='#ddd'; g.beginPath(); g.ellipse(px,h*0.15,22*u,4*u,0,0,TAU); g.fill(); g.fillRect(px-4*u,h*0.15-10*u,6*u,10*u); }
      if(i===6){ g.fillStyle='#fff'; for(const s of st){ g.globalAlpha=0.5+0.5*Math.sin(t*2+s.x*40); g.fillRect(s.x*w,s.y*h,s.r,s.r); } g.globalAlpha=1;
        const plx=W*0.82, ply=h*0.2, pr=w*0.07; const pg=g.createRadialGradient(plx-pr*0.3,ply-pr*0.3,1,plx,ply,pr); pg.addColorStop(0,'#ff9ef5'); pg.addColorStop(1,'#4b1a8a'); g.fillStyle=pg; g.beginPath(); g.arc(plx,ply,pr,0,TAU); g.fill(); g.strokeStyle='rgba(0,240,255,0.6)'; g.lineWidth=3; g.beginPath(); g.ellipse(plx,ply,pr*1.9,pr*0.4,-0.3,0,TAU); g.stroke();
        for(let k=0;k<9;k++){ const x=w*(0.06+k*0.11), sh=h*(0.3+0.38*Math.abs(Math.sin(k*1.7+1))), sw=w*0.035; const sg=g.createLinearGradient(x-sw,0,x+sw,0); sg.addColorStop(0,'#1a1440'); sg.addColorStop(0.5,'#3d2f8a'); sg.addColorStop(1,'#120c30'); g.fillStyle=sg;
          g.beginPath(); g.moveTo(x-sw,gy); g.lineTo(x-sw*0.4,gy-sh); g.lineTo(x,gy-sh-30*u); g.lineTo(x+sw*0.4,gy-sh); g.lineTo(x+sw,gy); g.fill();
          g.strokeStyle=['#00f0ff','#ff3df0','#ffe14d'][k%3]; g.shadowBlur=12; g.shadowColor=g.strokeStyle; g.lineWidth=2; g.beginPath(); g.moveTo(x-sw*0.4,gy-sh); g.lineTo(x,gy-sh-30*u); g.lineTo(x+sw*0.4,gy-sh); g.stroke();
          for(let yy=gy-sh+10;yy<gy-10;yy+=14*u){ g.globalAlpha=0.5+0.5*Math.sin(t*3+yy+k); g.fillStyle=g.strokeStyle; g.fillRect(x-sw*0.3,yy,sw*0.6,2); } g.globalAlpha=1; g.shadowBlur=0; }
        g.fillStyle='rgba(120,220,255,0.18)'; g.strokeStyle='rgba(120,220,255,0.7)'; g.lineWidth=2; g.beginPath(); g.arc(W*0.5,gy,W*0.13,Math.PI,TAU); g.fill(); g.stroke();
        for(const c of cars){ c.x=(c.x+c.v*dt+1.2)%1.2; const x=c.x*w-0.1*w, y=c.y*h+Math.sin(t*2+c.y*20)*4; g.strokeStyle=c.c; g.globalAlpha=0.35; g.lineWidth=3; g.beginPath(); g.moveTo(x,y); g.lineTo(x-Math.sign(c.v)*40*u,y); g.stroke(); g.globalAlpha=1; g.fillStyle='#e0e6ff'; g.beginPath(); g.ellipse(x,y,9*u,3.5*u,0,0,TAU); g.fill(); glow(g,x,y,10*u,c.c); }
        g.strokeStyle='#00f0ff'; g.shadowBlur=10; g.shadowColor='#00f0ff'; g.lineWidth=3; g.beginPath(); g.moveTo(0,gy-h*0.12); g.lineTo(w,gy-h*0.12); g.stroke(); g.shadowBlur=0;
        const hx=((t*0.25)%1.4-0.2)*w; g.fillStyle='#f0f4ff'; g.beginPath(); g.roundRect ? g.roundRect(hx,gy-h*0.12-12*u,80*u,10*u,5*u) : g.rect(hx,gy-h*0.12-12*u,80*u,10*u); g.fill(); }
    }
    const stop=loop((dt,t)=>{ const {w,h}=fit(cv); W=w*KX(cv); p=ease(p,target,1.0,dt); flash=Math.max(0,flash-dt*1.4);
      const f=p*(ERAS.length-1), i=Math.min(ERAS.length-1,Math.floor(f)), fr=f-i, j=Math.min(ERAS.length-1,i+1);
      const a=ERAS[i], b=ERAS[j], gy=h*0.82;
      sky(g,w,h,mix(a.top,b.top,fr),mix(a.bot,b.bot,fr),gy);
      if(i<6){ glow(g,W*0.62,h*0.16,w*0.07,'rgba(255,245,200,0.9)'); }
      g.fillStyle=mix(a.gr,b.gr,fr); g.fillRect(0,gy,w,h-gy);
      const cf=clamp((fr-0.35)/0.3,0,1); g.globalAlpha=1-cf; if(cf<1) era(i,w,h,gy,t,dt);
      if(cf>0 && j!==i){ g.globalAlpha=cf; era(j,w,h,gy,t,dt); }
      g.globalAlpha=1;
      for(const s of smoke){ s.y-=dt*25; s.x+=dt*10; s.r+=dt*8; s.l-=dt*0.35; g.fillStyle='rgba('+s.c+','+Math.max(0,s.l)*0.45+')'; g.beginPath(); g.arc(s.x,s.y,s.r,0,TAU); g.fill(); }
      for(let k=smoke.length-1;k>=0;k--) if(smoke[k].l<=0) smoke.splice(k,1);
      // era banner
      const e=ERAS[Math.round(f)]; const fs=Math.round(Math.min(h*0.05,w*0.035)); g.font='800 '+fs+'px system-ui'; const bw=Math.max(g.measureText(e.n).width+fs*1.4, w*0.18); const bx=fs*0.8, by=fs*0.8;
      g.fillStyle='rgba(0,0,0,0.45)'; g.fillRect(bx,by,bw,fs*1.9); g.fillStyle='#fff'; g.textAlign='left'; g.fillText(e.n,bx+fs*0.7,by+fs*1.3);
      g.fillStyle='rgba(255,255,255,0.2)'; g.fillRect(bx,by+fs*1.9,bw,4); g.fillStyle='#ff4fa3'; g.fillRect(bx,by+fs*1.9,bw*p,4);
      flashOverlay(g,w,h,flash,fcol);
    });
    function yr(q){ const f=q*(ERAS.length-1), i=Math.min(ERAS.length-2,Math.floor(f)); const y=Math.round(lerp(ERAS[i].y,ERAS[i+1].y,f-i)); return y<0?(-y)+' BC':y+' AD'; }
    return { stop,
      stats(){ const e=ERAS[Math.round(p*(ERAS.length-1))]; return [{l:'Era',v:e.n},{l:'Year',v:yr(p)},{l:'Maths unlocked',v:e.m}]; },
      award(s,total){ target=clamp(total/10000,0,1); flash=s>=50?1:0.35; fcol=COL[s]; },
      headline(){ return ERAS[Math.round(target*(ERAS.length-1))].n+' ('+yr(target)+')'; } };
  }

  /* ================= ECONOMICS: TREASURE DIG ================= */
  function Economics(cv){
    const g=cv.getContext('2d'); let target=0, p=0, flash=0, fcol='#fff', dirt=[], swing=0;
    const TYPES=[['coin',0],['coin',0.04],['gem',0.15],['bar',0.28],['necklace',0.42],['goblet',0.56],['crown',0.7],['chest',0.85]];
    const NAMES={coin:'Gold coins',gem:'Gemstones',bar:'Gold bars',necklace:'Pearl & gold necklaces',goblet:'Jewelled goblets',crown:'Royal crowns',chest:'Overflowing treasure chest'};
    const items=Array.from({length:160},(_,i)=>{ const q=i/160; let ty='coin'; for(const t of TYPES) if(q>=t[1]) ty=t[0]; if(Math.random()<0.45 && ty!=='chest') ty='coin'; if(ty==='chest') ty='crown';
      return {q,ty,u:rand(-1,1),v:Math.pow(Math.random(),0.8),rot:rand(-0.6,0.6),c:['#e0115f','#50c878','#0f52ba','#9966cc','#00d4ff'][i%5],tw:rand(0,TAU)}; });
    const pebbles=Array.from({length:220},()=>({x:Math.random(),y:Math.random(),r:rand(1,4),c:Math.random()}));
    const bones=Array.from({length:5},()=>({x:Math.random(),y:rand(0.45,0.9),r:rand(-1,1)}));
    function coin(x,y,s){ g.fillStyle='#b8860b'; g.beginPath(); g.ellipse(x,y+1,s,s*0.55,0,0,TAU); g.fill(); g.fillStyle='#ffd700'; g.beginPath(); g.ellipse(x,y,s,s*0.55,0,0,TAU); g.fill(); g.fillStyle='rgba(255,255,255,0.5)'; g.fillRect(x-s*0.4,y-s*0.15,s*0.3,s*0.12); }
    function gem(x,y,s,c){ g.fillStyle=c; g.beginPath(); g.moveTo(x,y-s); g.lineTo(x+s*0.8,y-s*0.2); g.lineTo(x,y+s); g.lineTo(x-s*0.8,y-s*0.2); g.fill(); g.fillStyle='rgba(255,255,255,0.55)'; g.beginPath(); g.moveTo(x,y-s); g.lineTo(x+s*0.3,y-s*0.2); g.lineTo(x-s*0.3,y-s*0.2); g.fill(); }
    function bar(x,y,s){ g.fillStyle='#d4a017'; g.beginPath(); g.moveTo(x-s*1.3,y+s*0.5); g.lineTo(x+s*1.3,y+s*0.5); g.lineTo(x+s*0.9,y-s*0.4); g.lineTo(x-s*0.9,y-s*0.4); g.fill(); g.fillStyle='#ffe066'; g.fillRect(x-s*0.9,y-s*0.4,s*1.8,s*0.25); }
    function necklace(x,y,s,c){ for(let k=0;k<11;k++){ const a=Math.PI*0.1+k/10*Math.PI*0.8; g.fillStyle=k%2?'#fff8e7':'#ffd700'; g.beginPath(); g.arc(x+Math.cos(a)*s*1.4,y-s*0.6+Math.sin(a)*s*1.2,s*0.22,0,TAU); g.fill(); } gem(x,y+s*0.85,s*0.45,c); }
    function goblet(x,y,s,c){ g.fillStyle='#e6b422'; g.beginPath(); g.moveTo(x-s*0.8,y-s*1.4); g.quadraticCurveTo(x,y+s*0.2,x+s*0.8,y-s*1.4); g.fill(); g.fillRect(x-s*0.12,y-s*0.6,s*0.24,s*0.9); g.fillRect(x-s*0.6,y+s*0.25,s*1.2,s*0.2); gem(x,y-s*0.9,s*0.25,c); }
    function crown(x,y,s,c){ g.fillStyle='#ffcc00'; g.beginPath(); g.moveTo(x-s*1.2,y+s*0.5); g.lineTo(x-s*1.2,y-s*0.6); g.lineTo(x-s*0.6,y-s*0.1); g.lineTo(x,y-s*1); g.lineTo(x+s*0.6,y-s*0.1); g.lineTo(x+s*1.2,y-s*0.6); g.lineTo(x+s*1.2,y+s*0.5); g.fill(); g.fillStyle='#b8860b'; g.fillRect(x-s*1.2,y+s*0.25,s*2.4,s*0.25); gem(x,y+s*0.05,s*0.3,c); gem(x-s*0.7,y+s*0.1,s*0.2,'#50c878'); gem(x+s*0.7,y+s*0.1,s*0.2,'#0f52ba'); }
    function chest(x,y,s,t){ g.fillStyle='#6b3e1e'; g.fillRect(x-s*1.6,y-s,s*3.2,s*1.4); g.fillStyle='#8b5a2b'; g.beginPath(); g.moveTo(x-s*1.6,y-s); g.lineTo(x-s*1.3,y-s*2.4); g.lineTo(x+s*1.9,y-s*2.4); g.lineTo(x+s*1.6,y-s); g.fill(); g.fillStyle='#ffd700'; g.beginPath(); g.ellipse(x,y-s,s*1.5,s*0.5,0,Math.PI,TAU); g.fill(); g.fillStyle='#c9a227'; g.fillRect(x-s*1.6,y-s*0.3,s*3.2,s*0.18); g.fillRect(x-s*0.15,y-s,s*0.3,s*1.4);
      glow(g,x,y-s*1.3,s*4,'rgba(255,215,0,'+(0.35+0.15*Math.sin(t*3))+')'); for(let k=0;k<6;k++) coin(x-s*1.1+k*s*0.45,y-s*1.05-(k%2)*s*0.2,s*0.25); }
    function sparkle(x,y,s,a){ g.globalAlpha=a; g.fillStyle='#fff'; g.beginPath(); g.moveTo(x,y-s); g.lineTo(x+s*0.2,y-s*0.2); g.lineTo(x+s,y); g.lineTo(x+s*0.2,y+s*0.2); g.lineTo(x,y+s); g.lineTo(x-s*0.2,y+s*0.2); g.lineTo(x-s,y); g.lineTo(x-s*0.2,y-s*0.2); g.fill(); g.globalAlpha=1; }
    const stop=loop((dt,t)=>{ const {w,h}=fit(cv); p=ease(p,target,1.2,dt); flash=Math.max(0,flash-dt*1.4); swing+=dt*6;
      const surf=h*0.2, u=Math.min(w,h)/400;
      sky(g,w,h,'#5aa9e6','#cfe9ff',surf); glow(g,w*0.06,h*0.07,w*0.06,'rgba(255,240,180,0.95)');
      // layers
      const L=[['#6b4a2b',0.18],['#5a3a22',0.3],['#7a5a3a',0.5],['#4a4440',0.75],['#3a302c',1]]; let y0=surf;
      for(const [c,f] of L){ const y1=surf+(h-surf)*f; g.fillStyle=c; g.fillRect(0,y0,w,y1-y0+1); y0=y1; }
      for(const pb of pebbles){ g.fillStyle=pb.c<0.5?'rgba(0,0,0,0.25)':'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(pb.x*w,surf+pb.y*(h-surf),pb.r*u,0,TAU); g.fill(); }
      g.strokeStyle='rgba(235,225,200,0.55)'; g.lineWidth=3*u; for(const b of bones){ const x=b.x*w, y=surf+b.y*(h-surf); g.save(); g.translate(x,y); g.rotate(b.r); g.beginPath(); g.moveTo(-12*u,0); g.lineTo(12*u,0); g.stroke(); for(const s of [-1,1]){ g.beginPath(); g.arc(s*12*u,-3*u,3*u,0,TAU); g.arc(s*12*u,3*u,3*u,0,TAU); g.stroke(); } g.restore(); }
      g.fillStyle='#4caf50'; g.fillRect(0,surf-6*u,w,8*u);
      // shaft
      const W=w*KX(cv), cx=W*0.5, bottom=surf+h*0.06+p*(h-surf-h*0.16), sw=w*0.07;
      g.fillStyle='#1c120b'; g.fillRect(cx-sw/2,surf-2,sw,bottom-surf);
      g.strokeStyle='#8b6b43'; g.lineWidth=3*u; for(let y=surf+10*u;y<bottom-10*u;y+=16*u){ g.beginPath(); g.moveTo(cx-sw*0.3,y); g.lineTo(cx+sw*0.3,y); g.stroke(); } g.beginPath(); g.moveTo(cx-sw*0.3,surf); g.lineTo(cx-sw*0.3,bottom); g.moveTo(cx+sw*0.3,surf); g.lineTo(cx+sw*0.3,bottom); g.stroke();
      // chamber
      const cw=W*(0.14+p*0.8), ch=h*(0.05+p*0.22);
      const cg=g.createRadialGradient(cx,bottom,1,cx,bottom,cw*0.6); cg.addColorStop(0,'#2a1a0e'); cg.addColorStop(1,'#150d07'); g.fillStyle=cg; g.beginPath(); g.ellipse(cx,bottom,cw/2,ch,0,Math.PI,TAU); g.lineTo(cx+cw/2,bottom+h*0.03); g.lineTo(cx-cw/2,bottom+h*0.03); g.fill();
      // lanterns
      if(p>0.02) for(const s of [-1,1]){ const lx=cx+s*cw*0.4, ly=bottom-ch*0.7; glow(g,lx,ly,40*u,'rgba(255,190,90,0.55)'); g.fillStyle='#ffcf6a'; g.fillRect(lx-3*u,ly-5*u,6*u,10*u); }
      // gold mound
      const n=Math.floor(p*items.length), mh=ch*0.75*Math.min(1,p*1.4);
      if(p>0.03){ const mg=g.createLinearGradient(0,bottom-mh,0,bottom); mg.addColorStop(0,'#ffe066'); mg.addColorStop(1,'#b8860b'); g.fillStyle=mg; g.beginPath(); g.moveTo(cx-cw*0.45,bottom+h*0.03); g.quadraticCurveTo(cx,bottom-mh*2,cx+cw*0.45,bottom+h*0.03); g.fill(); glow(g,cx,bottom-mh*0.5,cw*0.45,'rgba(255,215,0,'+(0.15+p*0.25)+')'); }
      for(let k=0;k<n;k++){ const it=items[k], x=cx+it.u*cw*0.4*(1-it.v*0.55), y=bottom+h*0.02-it.v*mh*0.95*(1-Math.abs(it.u)*0.5), s=7*u*(it.ty==='chest'?2.2:1);
        g.save(); g.translate(x,y); g.rotate(it.ty==='chest'?0:it.rot); g.translate(-x,-y);
        if(it.ty==='coin') coin(x,y,s); else if(it.ty==='gem') gem(x,y,s,it.c); else if(it.ty==='bar') bar(x,y,s); else if(it.ty==='necklace') necklace(x,y,s,it.c); else if(it.ty==='goblet') goblet(x,y,s*1.2,it.c); else crown(x,y,s*1.3,it.c);
        g.restore(); if(k%4===0) sparkle(x,y-s,4*u+3*u*Math.sin(t*4+it.tw),Math.max(0,Math.sin(t*3+it.tw))); }
      if(p>0.85){ const ca=clamp((p-0.85)/0.1,0,1); g.globalAlpha=ca; chest(cx+cw*0.12,bottom-mh*0.55,11*u,t); g.globalAlpha=1; }
      // miner
      const mx=cx-sw*0.1, my=bottom; g.strokeStyle='#222'; g.lineWidth=3*u; g.fillStyle='#f4c542'; g.beginPath(); g.arc(mx,my-34*u,7*u,Math.PI,TAU); g.fill(); glow(g,mx+6*u,my-36*u,14*u,'rgba(255,255,200,0.7)');
      g.fillStyle='#f1c27d'; g.beginPath(); g.arc(mx,my-30*u,5*u,0,TAU); g.fill(); g.strokeStyle='#2c5aa0'; g.beginPath(); g.moveTo(mx,my-25*u); g.lineTo(mx,my-12*u); g.lineTo(mx-5*u,my); g.moveTo(mx,my-12*u); g.lineTo(mx+5*u,my); g.stroke();
      const sa=-0.8+Math.sin(swing)*0.9; g.save(); g.translate(mx,my-22*u); g.rotate(sa); g.strokeStyle='#8b5a2b'; g.lineWidth=2.5*u; g.beginPath(); g.moveTo(0,0); g.lineTo(18*u,0); g.stroke(); g.strokeStyle='#999'; g.beginPath(); g.moveTo(18*u,-7*u); g.quadraticCurveTo(22*u,0,18*u,7*u); g.stroke(); g.restore();
      // surface bits: winch + sign
      g.strokeStyle='#5a3a1a'; g.lineWidth=4*u; g.beginPath(); g.moveTo(cx-sw,surf); g.lineTo(cx,surf-40*u); g.lineTo(cx+sw,surf); g.stroke(); g.strokeStyle='#ccc'; g.lineWidth=1; g.beginPath(); g.moveTo(cx,surf-40*u); g.lineTo(cx,bottom-40*u); g.stroke();
      g.fillStyle='#8b5a2b'; g.fillRect(w*0.12,surf-34*u,4*u,30*u); g.fillStyle='#d2a679'; g.fillRect(w*0.12-24*u,surf-50*u,52*u,20*u); g.fillStyle='#3a2410'; g.font='bold '+Math.round(9*u)+'px system-ui'; g.textAlign='center'; g.fillText('DIG HERE',w*0.12+2*u,surf-36*u);
      for(const d of dirt){ d.x+=d.vx*dt; d.y+=d.vy*dt; d.vy+=500*dt; d.l-=dt; g.fillStyle=d.c; g.fillRect(d.x,d.y,d.s,d.s); } dirt=dirt.filter(d=>d.l>0);
      flashOverlay(g,w,h,flash,fcol);
    });
    function value(q){ return Math.round(Math.pow(q,1.6)*25000000/1000)*1000; }
    function latest(q){ const n=Math.floor(q*items.length); if(n<1) return 'Just dirt…'; let best='coin'; for(let k=0;k<n;k++){ const order=['coin','gem','bar','necklace','goblet','crown','chest']; if(order.indexOf(items[k].ty)>order.indexOf(best)) best=items[k].ty; } if(q>0.85) best='chest'; return NAMES[best]; }
    return { stop,
      stats(){ return [{l:'Depth',v:(p*120).toFixed(1)+' m'},{l:'Treasure value',v:'£'+fmt(value(p))},{l:'Items found',v:String(Math.floor(p*items.length))},{l:'Best find',v:latest(p)}]; },
      award(s,total){ target=clamp(total/10000,0,1); flash=s>=50?0.9:0.3; fcol=s>=50?'#ffd700':COL[s];
        const {w,h}=fit(cv); const by=h*0.2+h*0.06+target*(h*0.8-h*0.16); for(let i=0;i<25+s/2;i++) dirt.push({x:w*KX(cv)/2,y:by-10,vx:rand(-220,220),vy:rand(-420,-150),l:1.4,s:rand(2,5),c:Math.random()<s/120?'#ffd700':'#6b4a2b'}); },
      headline(){ return '£'+fmt(value(target))+' of treasure at '+(target*120).toFixed(1)+' m'; } };
  }

  window.Visuals = { create(subj, cv){ return ({physics:Physics,maths:Maths,economics:Economics})[subj](cv); } };

  window.HomeBG = function(cv){ const g=cv.getContext('2d'); const P=Array.from({length:90},()=>({x:Math.random(),y:Math.random(),vx:rand(-.02,.02),vy:rand(-.02,.02),h:rand(180,320)}));
    return loop((dt,t)=>{ const {w,h}=fit(cv); g.fillStyle='rgba(5,6,18,0.35)'; g.fillRect(0,0,w,h);
      for(const p of P){ p.x=(p.x+p.vx*dt+1)%1; p.y=(p.y+p.vy*dt+1)%1; }
      g.lineWidth=1; const lim=w*0.11; for(let i=0;i<P.length;i++) for(let j=i+1;j<P.length;j++){ const dx=(P[i].x-P[j].x)*w, dy=(P[i].y-P[j].y)*h, d=Math.hypot(dx,dy); if(d<lim){ g.strokeStyle='hsla('+P[i].h+',90%,65%,'+((1-d/lim)*0.35)+')'; g.beginPath(); g.moveTo(P[i].x*w,P[i].y*h); g.lineTo(P[j].x*w,P[j].y*h); g.stroke(); } }
      for(const p of P){ g.fillStyle='hsl('+(p.h+Math.sin(t)*20)+',90%,70%)'; g.beginPath(); g.arc(p.x*w,p.y*h,2,0,TAU); g.fill(); } }); };
})();
