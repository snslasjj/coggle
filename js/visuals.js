/* COGGLE scenes (progress p = running total / 10000)
   Physics   : Rocket to the Milky Way
   Maths     : Through the Ages
   Economics : Treasure Dig
   Each scene: create(cv) -> {stop, stats(), award(score,total) -> milestone|null, headline(), era()} */
(function(){
  'use strict';
  const TAU=Math.PI*2, rand=(a,b)=>a+Math.random()*(b-a), clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), lerp=(a,b,t)=>a+(b-a)*t;
  function seeded(s){ return function(){ s=(s*16807)%2147483647; return (s-1)/2147483646; }; }
  function fit(cv){ const d=Math.min(2,window.devicePixelRatio||1), w=cv.clientWidth||600, h=cv.clientHeight||400;
    if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){ cv.width=Math.round(w*d); cv.height=Math.round(h*d); }
    return {w:cv.width,h:cv.height,d}; }
  function loop(fn){ let id, last=performance.now(), alive=true; const f=t=>{ if(!alive) return; const dt=Math.min(0.05,Math.max(0,(t-last)/1000)); last=t; try{ fn(dt,t/1000); }catch(e){ console.error(e); alive=false; return; } id=requestAnimationFrame(f); }; id=requestAnimationFrame(f); return ()=>{alive=false; cancelAnimationFrame(id);} }
  const ease=(cur,tgt,k,dt)=>cur+(tgt-cur)*(1-Math.exp(-k*dt));
  function fmt(n,dp=0){ const p=n.toFixed(dp).split('.'); p[0]=p[0].replace(/\B(?=(\d{3})+(?!\d))/g,','); return p.join('.'); }
  function mix(c1,c2,t){ const a=c1.match(/\w\w/g).map(x=>parseInt(x,16)), b=c2.match(/\w\w/g).map(x=>parseInt(x,16)); return 'rgb('+a.map((v,i)=>Math.round(lerp(v,b[i],t))).join(',')+')'; }
  function vgrad(g,y0,y1,stops){ const s=g.createLinearGradient(0,y0,0,y1); stops.forEach((c,i)=>s.addColorStop(i/(stops.length-1),c)); return s; }
  function glow(g,x,y,r,col){ if(r<=0) return; const gr=g.createRadialGradient(x,y,0,x,y,r); gr.addColorStop(0,col); gr.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=gr; g.beginPath(); g.arc(x,y,r,0,TAU); g.fill(); }
  function circle(g,x,y,r,f){ g.fillStyle=f; g.beginPath(); g.arc(x,y,Math.max(0,r),0,TAU); g.fill(); }
  function flashOverlay(g,w,h,f,col){ if(f>0){ g.globalAlpha=f*0.3; g.fillStyle=col; g.fillRect(0,0,w,h); g.globalAlpha=1; } }
  function KX(cv){ return (cv.clientWidth||0)>900 ? 0.68 : 1; }
  // rectangle of the in-scene console, in canvas pixels (null when not overlaid)
  function panelRect(cv){ const el=document.getElementById('console'); if(!el||!el.offsetParent) return null; if(getComputedStyle(el).position!=='absolute') return null;
    const a=el.getBoundingClientRect(), b=cv.getBoundingClientRect(), d=cv.width/(b.width||1); return {x:(a.left-b.left)*d,y:(a.top-b.top)*d,w:a.width*d,h:a.height*d}; }
  function cloud(g,x,y,s,a){ g.globalAlpha=a; circle(g,x,y+s*0.15,s*0.9,'rgba(190,205,225,0.9)'); for(const [dx,dy,r] of [[-0.9,0.1,0.6],[-0.35,-0.25,0.75],[0.35,-0.35,0.85],[1,0.05,0.6]]) circle(g,x+dx*s,y+dy*s,r*s,'#ffffff'); g.globalAlpha=1; }
  function bird(g,x,y,s,t){ const f=Math.sin(t*8)*s*0.4; g.beginPath(); g.moveTo(x-s,y-f); g.quadraticCurveTo(x-s*0.4,y-s*0.5,x,y); g.quadraticCurveTo(x+s*0.4,y-s*0.5,x+s,y-f); g.stroke(); }
  const COL={5:'#94a3b8',10:'#4ade80',20:'#fb923c',50:'#e879f9',100:'#fde047'};

  /* ============================ PHYSICS ============================ */
  function Physics(cv){
    const g=cv.getContext('2d'); let target=0, p=0, boost=0, flash=0, fcol='#fff', vel=0, lastWhere='Launch pad';
    const R1=seeded(7);
    const stars=Array.from({length:380},()=>({x:R1(),y:R1(),r:R1()*1.6+0.3,tw:R1()*TAU,c:R1()<0.15?'#ffd6a0':(R1()<0.2?'#a8c8ff':'#ffffff')}));
    const clouds=Array.from({length:16},()=>({x:R1(),y:R1()*0.8,s:0.6+R1()*0.9}));
    const conts=Array.from({length:7},()=>{ const cx=R1()*1.6-0.8, cy=R1()*1.2-0.6, n=14, r0=0.12+R1()*0.22; return Array.from({length:n},(_,i)=>{ const a=i/n*TAU, r=r0*(0.65+R1()*0.6); return [cx+Math.cos(a)*r, cy+Math.sin(a)*r*0.8]; }); });
    const craters=Array.from({length:14},()=>({a:R1()*TAU,r:R1()*0.8,s:0.05+R1()*0.14}));
    const rocks=Array.from({length:40},()=>({x:R1(),y:R1(),s:2+R1()*7,rot:R1()*TAU,v:(R1()-0.5)*0.6,pts:Array.from({length:7},(_,i)=>0.6+R1()*0.5)}));
    const galaxy=Array.from({length:2400},()=>{ const arm=Math.floor(R1()*4), r=Math.pow(R1(),0.65), a=arm*TAU/4+r*5.4+(R1()-0.5)*0.7*(1.1-r); return {r,a,c:R1()<0.5?'#cfe3ff':(R1()<0.5?'#ffd6f0':'#fff3c4'),s:0.5+R1()*1.4}; });
    const smoke=[], meteors=[];
    const STOPS=[[0,0,'Launch pad'],[0.05,12,'Lower atmosphere'],[0.12,100,'Edge of space'],[0.2,400,'Low Earth orbit'],[0.32,384400,'The Moon'],[0.45,7.8e7,'Mars'],[0.53,3e8,'Asteroid belt'],[0.6,6.3e8,'Jupiter'],[0.72,1.28e9,'Saturn'],[0.82,1.8e10,'Edge of the Solar System'],[0.9,4e13,'Interstellar space'],[0.98,2.5e17,'The Milky Way'],[1,2.6e17,'The Milky Way']];
    function altKm(q){ for(let i=1;i<STOPS.length;i++){ if(q<=STOPS[i][0]){ const a=STOPS[i-1], b=STOPS[i], t=(q-a[0])/(b[0]-a[0]); return Math.pow(10,lerp(Math.log10(a[1]+1),Math.log10(b[1]+1),t))-1; } } return 2.6e17; }
    function where(q){ let s=STOPS[0][2]; for(const x of STOPS) if(q>=x[0]-0.02) s=x[2]; return s; }
    function next(q){ for(const x of STOPS) if(x[0]>q+0.02) return x[2]; return 'You made it!'; }
    function altStr(km){ if(km<1) return Math.round(km*1000)+' m'; if(km<1e8) return fmt(km)+' km'; if(km<1e13) return fmt(km/1.496e8,1)+' AU'; return fmt(km/9.461e12)+' ly'; }
    function shade(x,y,r){ const s=g.createRadialGradient(x+r*0.35,y+r*0.35,r*0.2,x,y,r*1.05); s.addColorStop(0,'rgba(0,0,0,0)'); s.addColorStop(0.7,'rgba(0,0,0,0.35)'); s.addColorStop(1,'rgba(0,0,0,0.75)'); g.fillStyle=s; g.beginPath(); g.arc(x,y,r,0,TAU); g.fill(); }
    function onScreen(y,r,h){ return y+r*2.5>0 && y-r*2.5<h; }
    function moon(x,y,r){ if(!onScreen(y,r,cv.height)) return; circle(g,x,y,r,'#cfcfcf'); g.save(); g.beginPath(); g.arc(x,y,r,0,TAU); g.clip();
      g.fillStyle='rgba(120,120,130,0.5)'; for(const [dx,dy,s] of [[-0.3,-0.2,0.45],[0.25,0.3,0.35],[0.1,-0.5,0.25]]){ g.beginPath(); g.ellipse(x+dx*r,y+dy*r,s*r,s*r*0.8,0.4,0,TAU); g.fill(); }
      for(const c of craters){ const cx=x+Math.cos(c.a)*c.r*r, cy=y+Math.sin(c.a)*c.r*r; circle(g,cx,cy,c.s*r,'rgba(90,90,100,0.55)'); circle(g,cx-c.s*r*0.2,cy-c.s*r*0.2,c.s*r*0.75,'rgba(225,225,230,0.5)'); }
      g.restore(); shade(x,y,r); }
    function mars(x,y,r,t){ if(!onScreen(y,r,cv.height)) return; const gr=g.createRadialGradient(x-r*0.3,y-r*0.3,r*0.1,x,y,r); gr.addColorStop(0,'#ffb27a'); gr.addColorStop(1,'#a3361a'); circle(g,x,y,r,gr);
      g.save(); g.beginPath(); g.arc(x,y,r,0,TAU); g.clip(); g.fillStyle='rgba(110,30,10,0.45)'; for(const [dx,dy,a,b] of [[-0.2,0.1,0.5,0.15],[0.3,-0.2,0.35,0.12],[0,0.45,0.6,0.1]]){ g.beginPath(); g.ellipse(x+dx*r,y+dy*r,a*r,b*r,0.2,0,TAU); g.fill(); }
      g.fillStyle='rgba(255,255,255,0.9)'; g.beginPath(); g.ellipse(x,y-r*0.92,r*0.35,r*0.14,0,0,TAU); g.fill(); g.restore(); shade(x,y,r);
      circle(g,x+Math.cos(t*0.6)*r*1.7,y+Math.sin(t*0.6)*r*0.4,r*0.07,'#bba08a'); circle(g,x+Math.cos(t*0.35+2)*r*2.3,y+Math.sin(t*0.35+2)*r*0.5,r*0.05,'#9c8a7a'); }
    function jupiter(x,y,r,t){ if(!onScreen(y,r,cv.height)) return; g.save(); g.beginPath(); g.arc(x,y,r,0,TAU); g.clip();
      const cols=['#f3d7b0','#c98c55','#ead2ae','#b8733f','#f6e3c6','#a8673a','#efd9b8','#c48a5c','#f1dcc0'];
      for(let i=0;i<cols.length;i++){ const y0=y-r+i*2*r/cols.length; g.fillStyle=cols[i]; g.beginPath(); g.moveTo(x-r,y0); for(let k=0;k<=20;k++){ const xx=x-r+k*r/10; g.lineTo(xx,y0+Math.sin(k*1.3+t*0.3+i)*r*0.02); } g.lineTo(x+r,y0+2*r/cols.length+2); g.lineTo(x-r,y0+2*r/cols.length+2); g.fill(); }
      g.fillStyle='#b5442a'; g.beginPath(); g.ellipse(x+r*0.35,y+r*0.28,r*0.2,r*0.11,0,0,TAU); g.fill(); g.strokeStyle='rgba(255,220,190,0.6)'; g.lineWidth=r*0.02; g.stroke();
      g.restore(); shade(x,y,r); }
    function saturn(x,y,r){ if(!onScreen(y,r,cv.height)) return; const ring=(front)=>{ g.save(); g.translate(x,y); g.rotate(-0.3); for(const [rr,c,lw] of [[2.25,'rgba(210,190,150,0.55)',0.16],[1.95,'rgba(235,215,170,0.85)',0.22],[1.62,'rgba(190,170,130,0.7)',0.12]]){ g.strokeStyle=c; g.lineWidth=r*lw; g.beginPath(); g.ellipse(0,0,r*rr,r*rr*0.24,0,front?0:Math.PI,front?Math.PI:TAU); g.stroke(); } g.restore(); };
      ring(false); g.save(); g.beginPath(); g.arc(x,y,r,0,TAU); g.clip(); const cols=['#f7e7b8','#e3c98a','#f2dda4','#d7b97a','#f5e4b5','#cfae6c']; for(let i=0;i<cols.length;i++){ g.fillStyle=cols[i]; g.fillRect(x-r,y-r+i*2*r/cols.length,2*r,2*r/cols.length+1); } g.restore(); shade(x,y,r); ring(true); }
    function earth(x,y,R,t){ if(y-R>cv.height) return; const og=g.createRadialGradient(x,y,R*0.9,x,y,R*1.12); og.addColorStop(0,'rgba(120,190,255,0.6)'); og.addColorStop(1,'rgba(120,190,255,0)'); g.fillStyle=og; g.beginPath(); g.arc(x,y,R*1.12,0,TAU); g.fill();
      const sea=g.createRadialGradient(x-R*0.3,y-R*0.5,R*0.1,x,y,R); sea.addColorStop(0,'#3d8fe0'); sea.addColorStop(1,'#0b2d6b'); circle(g,x,y,R,sea);
      g.save(); g.beginPath(); g.arc(x,y,R,0,TAU); g.clip(); const rot=t*0.01;
      for(const c of conts){ g.fillStyle='#3f8f45'; g.beginPath(); c.forEach(([u,v],i)=>{ const X=x+((u+rot+1.6)%3.2-1.6)*R, Y=y+v*R; i?g.lineTo(X,Y):g.moveTo(X,Y); }); g.fill(); g.fillStyle='rgba(200,180,110,0.35)'; g.fill(); }
      g.fillStyle='rgba(255,255,255,0.75)'; for(let i=0;i<10;i++){ const u=((i*0.37+rot*1.6)%2)-1, v=Math.sin(i*2.1)*0.7; g.beginPath(); g.ellipse(x+u*R,y+v*R,R*0.18,R*0.035,0.2,0,TAU); g.fill(); }
      circle(g,x,y-R*0.97,R*0.3,'rgba(255,255,255,0.9)'); g.restore(); shade(x,y,R); }
    function launchSite(w,h,gy){ // hills, trees, pad, gantry
      g.fillStyle='#5d8f4e'; g.beginPath(); g.moveTo(0,gy); for(let i=0;i<=10;i++) g.lineTo(i*w/10,gy-h*0.05-Math.sin(i*1.7)*h*0.03); g.lineTo(w,gy); g.fill();
      g.fillStyle=vgrad(g,gy,cv.height,['#4c9a3f','#2f6b2a']); g.fillRect(0,gy,w,cv.height-gy);
      for(let i=0;i<9;i++){ const tx=(i*0.11+0.02)*w, s=h*0.03; g.fillStyle='#5a3b1f'; g.fillRect(tx-2,gy-s,4,s); circle(g,tx,gy-s*1.4,s*0.8,'#2e7d32'); circle(g,tx-s*0.4,gy-s*1.1,s*0.6,'#388e3c'); }
      const W=w*KX(cv), px=W/2, pw=w*0.18; g.fillStyle='#8a8f99'; g.fillRect(px-pw/2,gy-h*0.03,pw,h*0.03); g.fillStyle='#5b6069'; g.fillRect(px-pw*0.15,gy-h*0.03,pw*0.3,h*0.03); g.fillStyle='#2b2f36'; g.fillRect(px-pw*0.1,gy-h*0.025,pw*0.2,h*0.025);
      const tx=px+w*0.07, th=h*0.5, tw=w*0.03; g.strokeStyle='#c0392b'; g.lineWidth=Math.max(2,w*0.003); g.strokeRect(tx,gy-th,tw,th); for(let k=0;k<12;k++){ const y=gy-th+k*th/12; g.beginPath(); g.moveTo(tx,y); g.lineTo(tx+tw,y+th/12); g.moveTo(tx+tw,y); g.lineTo(tx,y+th/12); g.stroke(); }
      g.beginPath(); g.moveTo(tx,gy-th*0.75); g.lineTo(px+w*0.015,gy-th*0.75); g.moveTo(tx,gy-th*0.5); g.lineTo(px+w*0.015,gy-th*0.5); g.stroke(); g.fillStyle='#ddd'; g.fillRect(tx-w*0.01,gy-th-h*0.03,w*0.003,h*0.03);
      g.fillStyle='#e8e8e8'; g.fillRect(w*0.06,gy-h*0.12,w*0.02,h*0.12); g.beginPath(); g.ellipse(w*0.07,gy-h*0.13,w*0.025,h*0.03,0,0,TAU); g.fill(); g.fillStyle='#333'; g.font='bold '+Math.round(h*0.014)+'px system-ui'; g.textAlign='center'; g.fillText('COGGLE',w*0.07,gy-h*0.125); }
    function rocket(x,y,S,t,space){ const fl=S*(1.4+boost*2.4+Math.random()*0.35);
      g.save(); g.translate(x,y);
      const fg=g.createLinearGradient(0,S,0,S+fl); fg.addColorStop(0,'#ffffff'); fg.addColorStop(0.15,'#fff3b0'); fg.addColorStop(0.45,'#ff9f1a'); fg.addColorStop(1,'rgba(255,50,0,0)'); g.fillStyle=fg;
      g.beginPath(); g.moveTo(-S*0.24,S); g.quadraticCurveTo(-S*0.15,S+fl*0.7,0,S+fl*1.1); g.quadraticCurveTo(S*0.15,S+fl*0.7,S*0.24,S); g.fill();
      for(let k=1;k<4;k++){ g.fillStyle='rgba(255,255,255,'+(0.55-k*0.12)+')'; g.beginPath(); g.ellipse(0,S+fl*0.18*k,S*0.1,S*0.05,0,0,TAU); g.fill(); }
      glow(g,0,S*1.25,S*1.4,'rgba(255,160,40,0.45)');
      for(const sx of [-1,1]){ g.fillStyle=vgrad(g,0,0,['#e0e4ea','#9aa1ad']); g.beginPath(); g.moveTo(sx*S*0.42,S*0.95); g.lineTo(sx*S*0.42,-S*0.15); g.quadraticCurveTo(sx*S*0.52,-S*0.45,sx*S*0.62,-S*0.15); g.lineTo(sx*S*0.62,S*0.95); g.fill();
        g.fillStyle='#c0392b'; g.fillRect(sx*S*0.42-(sx<0?0:0),S*0.75,sx*S*0.2,S*0.08); g.fillStyle='#2c3038'; g.fillRect(sx*S*0.45,S*0.95,sx*S*0.14,S*0.08);
        g.fillStyle=vgrad(g,S*0.5,S*1.15,['#d63a2a','#8e1f14']); g.beginPath(); g.moveTo(sx*S*0.62,S*0.55); g.lineTo(sx*S*0.88,S*1.15); g.lineTo(sx*S*0.62,S*1.0); g.fill(); }
      const body=g.createLinearGradient(-S*0.36,0,S*0.36,0); body.addColorStop(0,'#8c93a1'); body.addColorStop(0.35,'#ffffff'); body.addColorStop(0.6,'#e6e9ee'); body.addColorStop(1,'#6f7684'); g.fillStyle=body;
      g.beginPath(); g.moveTo(0,-S*1.45); g.bezierCurveTo(S*0.5,-S*0.9,S*0.38,S*0.3,S*0.34,S); g.lineTo(-S*0.34,S); g.bezierCurveTo(-S*0.38,S*0.3,-S*0.5,-S*0.9,0,-S*1.45); g.fill();
      g.strokeStyle='rgba(60,70,90,0.35)'; g.lineWidth=1; for(const yy of [-0.55,0.05,0.55]){ g.beginPath(); g.moveTo(-S*0.38,S*yy); g.lineTo(S*0.38,S*yy); g.stroke(); }
      g.fillStyle='rgba(60,70,90,0.5)'; for(let k=-3;k<=3;k++){ circle(g,k*S*0.1,S*0.08,S*0.012,'rgba(60,70,90,0.5)'); circle(g,k*S*0.1,S*0.58,S*0.012,'rgba(60,70,90,0.5)'); }
      g.fillStyle=vgrad(g,-S*1.45,-S*0.8,['#ff5a4a','#a5231a']); g.beginPath(); g.moveTo(0,-S*1.45); g.bezierCurveTo(S*0.27,-S*1.18,S*0.4,-S*0.95,S*0.42,-S*0.82); g.lineTo(-S*0.42,-S*0.82); g.bezierCurveTo(-S*0.4,-S*0.95,-S*0.27,-S*1.18,0,-S*1.45); g.fill();
      circle(g,0,-S*0.32,S*0.2,'#cfd5de'); const pw=g.createRadialGradient(-S*0.06,-S*0.38,S*0.02,0,-S*0.32,S*0.16); pw.addColorStop(0,'#9fe3ff'); pw.addColorStop(1,'#123a66'); circle(g,0,-S*0.32,S*0.155,pw); circle(g,-S*0.06,-S*0.38,S*0.04,'rgba(255,255,255,0.8)');
      g.save(); g.translate(S*0.02,S*0.2); g.rotate(Math.PI/2); g.fillStyle='#1d3557'; g.font='900 '+Math.round(S*0.15)+'px system-ui'; g.textAlign='center'; g.fillText('COGGLE',S*0.18,S*0.05); g.restore();
      g.fillStyle='#2c3038'; g.beginPath(); g.moveTo(-S*0.2,S); g.lineTo(-S*0.27,S*1.12); g.lineTo(S*0.27,S*1.12); g.lineTo(S*0.2,S); g.fill();
      g.restore(); }
    const stop=loop((dt,t)=>{ const {w,h}=fit(cv); const old=p; p=ease(p,target,1.1,dt); vel=(p-old)/Math.max(dt,1e-3); boost=Math.max(0,boost-dt*0.45); flash=Math.max(0,flash-dt*1.5);
      const W=w*KX(cv), K=h*6, dark=clamp(p/0.16,0,1);
      g.fillStyle=vgrad(g,0,h,[mix('2f7fd6','02030a',dark),mix('9fd0ff','05081a',dark),mix('dff1ff','070b1f',dark)]); g.fillRect(0,0,w,h);
      for(const s of stars){ s.y=(s.y+dt*(0.003+vel*2.5)*s.r)%1; const a=dark*(0.45+0.55*Math.sin(t*2+s.tw)); if(a<=0.02) continue; g.globalAlpha=a; g.fillStyle=s.c; const z=s.r*(w/800); g.fillRect(s.x*w,s.y*h,z,z+vel*h*0.02); }
      g.globalAlpha=1;
      if(dark>0.9 && Math.random()<0.01) meteors.push({x:rand(0,w),y:rand(0,h*0.5),vx:rand(-600,-300),vy:rand(150,300),l:1});
      for(const m of meteors){ m.x+=m.vx*dt*(w/1000); m.y+=m.vy*dt*(w/1000); m.l-=dt*1.4; g.strokeStyle='rgba(255,255,255,'+Math.max(0,m.l)+')'; g.lineWidth=2; g.beginPath(); g.moveTo(m.x,m.y); g.lineTo(m.x-m.vx*0.06,m.y-m.vy*0.06); g.stroke(); }
      for(let i=meteors.length-1;i>=0;i--) if(meteors[i].l<=0) meteors.splice(i,1);
      const neb=clamp((p-0.78)/0.15,0,1); if(neb>0){ g.globalAlpha=neb*0.7; glow(g,w*0.18,h*0.3,w*0.42,'rgba(170,70,255,0.45)'); glow(g,W*0.8,h*0.7,w*0.38,'rgba(40,150,255,0.4)'); glow(g,W*0.5,h*0.15,w*0.3,'rgba(255,90,160,0.3)'); g.globalAlpha=1; }
      if(dark<1){ g.globalAlpha=1-dark; glow(g,w*0.12,h*0.12,w*0.12,'rgba(255,250,220,0.95)'); g.globalAlpha=1; }
      const sy=h*0.22+(p-0.6)*K*0.45; if(dark>0.5 && p<0.9){ glow(g,W*0.88,sy,w*0.16,'rgba(255,200,80,0.45)'); circle(g,W*0.88,sy,w*0.045,'#fff3b0'); }
      moon(W*0.2,h*0.42+(p-0.32)*K,w*0.085);
      mars(W*0.78,h*0.42+(p-0.45)*K,w*0.065,t);
      const by=(p-0.53)*K; if(Math.abs(by)<h*1.5){ for(const r of rocks){ const x=((r.x+t*0.01*r.v)%1+1)%1*W, y=r.y*h*1.3-h*0.15+by; r.rot+=dt*r.v; g.save(); g.translate(x,y); g.rotate(r.rot); g.fillStyle='#6b625a'; g.beginPath(); r.pts.forEach((q,i)=>{ const a=i/r.pts.length*TAU; i?g.lineTo(Math.cos(a)*q*r.s*(w/700),Math.sin(a)*q*r.s*(w/700)):g.moveTo(Math.cos(a)*q*r.s*(w/700),Math.sin(a)*q*r.s*(w/700)); }); g.fill(); g.fillStyle='rgba(255,255,255,0.15)'; g.fillRect(-r.s*0.3,-r.s*0.3,r.s*0.4,r.s*0.2); g.restore(); } }
      jupiter(W*0.22,h*0.45+(p-0.6)*K,w*0.13,t);
      saturn(W*0.76,h*0.42+(p-0.72)*K,w*0.075);
      const vy=h*0.4+(p-0.84)*K; if(Math.abs(vy-h/2)<h){ g.save(); g.translate(W*0.3,vy); g.rotate(-0.4); g.fillStyle='#d9d9d9'; g.fillRect(-4,-4,8,8); g.strokeStyle='#bbb'; g.lineWidth=2; g.beginPath(); g.moveTo(0,0); g.lineTo(30,0); g.moveTo(0,0); g.lineTo(-10,22); g.stroke(); g.fillStyle='#eee'; g.beginPath(); g.arc(0,-14,12,0,Math.PI); g.fill(); g.restore(); g.fillStyle='rgba(255,255,255,0.7)'; g.font=Math.round(h*0.02)+'px system-ui'; g.textAlign='left'; g.fillText('Voyager 1',W*0.3+20,vy+30); }
      const gv=clamp((p-0.86)/0.12,0,1); if(gv>0){ const gx=W*0.5, gy=h*0.36+(p-1)*K*0.6, gs=Math.min(W,h)*(0.3+gv*0.35);
        g.globalAlpha=gv; glow(g,gx,gy,gs*0.6,'rgba(255,230,180,0.5)'); glow(g,gx,gy,gs*0.18,'rgba(255,250,230,1)');
        for(const s of galaxy){ const a=s.a+t*0.04, x=gx+Math.cos(a)*s.r*gs, y=gy+Math.sin(a)*s.r*gs*0.5; g.fillStyle=s.c; g.fillRect(x,y,s.s,s.s); }
        g.globalAlpha=1; }
      const R=w*(5*Math.exp(-13*p)+0.12), ecy=h*0.9+R+p*h*2.6; if(p>0.01) earth(W/2,ecy,R,t);
      if(p<0.07){ g.save(); g.translate(0,p*K); launchSite(w,h,h*0.9); g.restore(); }
      for(const c of clouds){ const y=c.y*h*0.95+p*h*9-h*0.15; if(y>-80&&y<h+80) cloud(g,c.x*w,y,c.s*h*0.05,0.95); }
      const iy=h*0.3+(p-0.2)*K; if(Math.abs(iy-h/2)<h*0.8){ const ix=W*0.7+Math.sin(t*0.2)*20; g.fillStyle='#c9ced6'; g.fillRect(ix-30,iy-3,60,6); g.fillStyle='#1f3b73'; for(const dx of [-28,-14,8,22]){ g.fillRect(ix+dx,iy-26,8,20); g.fillRect(ix+dx,iy+6,8,20); } g.fillStyle='#eee'; g.fillRect(ix-8,iy-6,16,12); g.fillStyle='rgba(255,255,255,0.7)'; g.font=Math.round(h*0.02)+'px system-ui'; g.textAlign='center'; g.fillText('ISS',ix,iy+44); }
      const S=Math.min(w,h)*0.085, rx=W/2+Math.sin(t*1.3)*w*0.006+(boost>0?rand(-1.5,1.5)*boost:0), ry=h*0.58;
      if(Math.random()<(dark<0.8?0.7:0.2)) smoke.push({x:rx+rand(-6,6),y:ry+S*2,r:rand(5,10),l:1});
      for(const s of smoke){ s.y+=dt*(80+vel*h*0.4); s.r+=dt*16; s.l-=dt*0.7; g.fillStyle='rgba(225,225,232,'+(Math.max(0,s.l)*0.4*(1-dark*0.8))+')'; g.beginPath(); g.arc(s.x,s.y,s.r,0,TAU); g.fill(); }
      for(let i=smoke.length-1;i>=0;i--) if(smoke[i].l<=0) smoke.splice(i,1);
      const pr=panelRect(cv); if(pr){ const bx=rx+S*0.05, byy=ry-S*0.32; const bg=g.createLinearGradient(bx,0,pr.x,0); bg.addColorStop(0,'rgba(34,211,238,0.35)'); bg.addColorStop(1,'rgba(34,211,238,0.06)'); g.fillStyle=bg; g.beginPath(); g.moveTo(bx,byy-3); g.lineTo(pr.x,pr.y+pr.h*0.08); g.lineTo(pr.x,pr.y+pr.h*0.92); g.lineTo(bx,byy+3); g.fill(); circle(g,bx,byy,4,'rgba(160,240,255,0.9)'); }
      rocket(rx,ry,S,t,dark>0.5);
      flashOverlay(g,w,h,flash,fcol);
    });
    return { stop,
      stats(){ return [{l:'Altitude',v:altStr(altKm(p))},{l:'Location',v:where(p)},{l:'Next stop',v:next(p)}]; },
      award(s,total){ target=clamp(total/10000,0,1); boost=0.5+s/100; flash=s>=50?0.8:0.25; fcol=COL[s]; const w2=where(target); if(w2!==lastWhere){ lastWhere=w2; return 'Reached '+w2+'!'; } return null; },
      headline(){ return where(target)+' ('+altStr(altKm(target))+')'; }, era(){ return 0; } };
  }

  /* ============================ MATHS ============================ */
  function Maths(cv){
    const g=cv.getContext('2d'); let target=0, p=0, flash=0, fcol='#fff', W=600, lastEra=0;
    const ERAS=[
      {n:'Iron Age',y:-800,m:'Tally marks & counting',top:'6fb3e8',bot:'f6e2b3',gr:'5e8c3a'},
      {n:'Classical Greece',y:-300,m:'Euclid\'s geometry',top:'3d9be9',bot:'d9f0ff',gr:'b9a46a'},
      {n:'Medieval',y:1200,m:'Algebra & Fibonacci',top:'7b9ccf',bot:'e7d9c4',gr:'4f7a33'},
      {n:'Renaissance',y:1500,m:'Perspective & logarithms',top:'e98f4a',bot:'ffe1b0',gr:'8a7a4a'},
      {n:'Industrial Revolution',y:1850,m:'Calculus & statistics',top:'6f625a',bot:'c9b39a',gr:'4a3f36'},
      {n:'Modern Day',y:2025,m:'Computers & algorithms',top:'1d5fa8',bot:'9fd3ff',gr:'3a3f47'},
      {n:'Far Future',y:3000,m:'Quantum computing & AI',top:'0b0420',bot:'5a1a8a',gr:'140a2a'}];
    const R1=seeded(11);
    const st=Array.from({length:200},()=>({x:R1(),y:R1()*0.6,r:R1()*1.5+0.3}));
    const clouds=Array.from({length:6},()=>({x:R1(),y:0.08+R1()*0.25,s:0.6+R1()*0.6,v:0.004+R1()*0.006}));
    const birds=Array.from({length:6},()=>({x:R1(),y:0.15+R1()*0.2,v:0.02+R1()*0.02}));
    const sheep=Array.from({length:6},()=>({x:0.05+R1()*0.5,o:R1()*TAU}));
    const smoke=[]; const cars=Array.from({length:10},(_,i)=>({x:R1(),y:0.1+R1()*0.42,v:(0.05+R1()*0.12)*(i%2?1:-1),c:['#00f0ff','#ff3df0','#ffe14d'][i%3]}));
    const wins=Array.from({length:600},()=>R1());
    function smokeAt(x,y,col,rate){ if(Math.random()<rate) smoke.push({x,y,r:rand(4,8),l:1,c:col}); }
    function tree(x,gy,s,c){ g.fillStyle='#5b3a1e'; g.fillRect(x-s*0.08,gy-s*0.6,s*0.16,s*0.6); circle(g,x,gy-s*0.8,s*0.42,c||'#2e7d32'); circle(g,x-s*0.25,gy-s*0.62,s*0.3,'#388e3c'); circle(g,x+s*0.25,gy-s*0.66,s*0.3,'#1b5e20'); }
    function hut(x,gy,s){ g.fillStyle=vgrad(g,gy-s,gy,['#9c7a4c','#6e5332']); g.fillRect(x-s,gy-s*0.9,s*2,s*0.9); g.fillStyle=vgrad(g,gy-s*2.3,gy-s*0.85,['#e0bd6e','#a8843e']); g.beginPath(); g.moveTo(x-s*1.3,gy-s*0.82); g.lineTo(x,gy-s*2.35); g.lineTo(x+s*1.3,gy-s*0.82); g.fill();
      g.strokeStyle='rgba(110,80,30,0.55)'; g.lineWidth=1; for(let i=1;i<9;i++){ g.beginPath(); g.moveTo(x,gy-s*2.35); g.lineTo(x-s*1.3+i*s*0.29,gy-s*0.82); g.stroke(); } g.fillStyle='#2a1a0a'; g.beginPath(); g.moveTo(x-s*0.22,gy); g.lineTo(x-s*0.22,gy-s*0.45); g.arc(x,gy-s*0.45,s*0.22,Math.PI,0); g.lineTo(x+s*0.22,gy); g.fill(); }
    function fire(x,gy,s,t){ for(let i=0;i<3;i++){ g.fillStyle=['#ff4500','#ffa500','#fff1a0'][i]; const f=s*(1-i*0.3)*(1+0.18*Math.sin(t*12+i)); g.beginPath(); g.moveTo(x-f*0.5,gy); g.quadraticCurveTo(x,gy-f*2.2,x+f*0.5,gy); g.fill(); } glow(g,x,gy-s,s*5,'rgba(255,150,50,0.3)'); }
    function person(x,gy,s,c,t,ph){ g.strokeStyle=c; g.lineWidth=Math.max(1.5,s*0.14); const sw=Math.sin(t*4+ph)*s*0.25; g.beginPath(); g.arc(x,gy-s*1.75,s*0.22,0,TAU); g.moveTo(x,gy-s*1.5); g.lineTo(x,gy-s*0.75); g.lineTo(x-sw,gy); g.moveTo(x,gy-s*0.75); g.lineTo(x+sw,gy); g.moveTo(x-s*0.35,gy-s*1.2); g.lineTo(x+s*0.35,gy-s*1.2); g.stroke(); }
    function era(i,w,h,gy,t,dt){ const u=Math.min(w,h)/420;
      if(i===0){ g.fillStyle='#7aa452'; g.beginPath(); g.moveTo(0,gy); g.quadraticCurveTo(W*0.3,gy-h*0.26,W*0.62,gy); g.quadraticCurveTo(W*0.85,gy-h*0.16,w,gy); g.fill();
        g.strokeStyle='rgba(80,60,30,0.35)'; g.lineWidth=2; for(let k=0;k<8;k++){ g.beginPath(); g.moveTo(W*0.6+k*12*u,gy); g.lineTo(W*0.7+k*16*u,gy-h*0.08); g.stroke(); }
        for(let k=0;k<5;k++){ g.fillStyle=vgrad(g,gy-h*0.1,gy,['#a3a3a3','#6e6e6e']); g.fillRect(W*0.78+k*W*0.04,gy-h*0.1,W*0.018,h*0.1); } g.fillStyle='#8c8c8c'; g.fillRect(W*0.78,gy-h*0.115,W*0.18,h*0.016);
        g.fillStyle='#6b4a2b'; for(let k=0;k<26;k++){ const x=k*W*0.022; g.beginPath(); g.moveTo(x,gy); g.lineTo(x,gy-18*u); g.lineTo(x+4*u,gy-23*u); g.lineTo(x+8*u,gy-18*u); g.lineTo(x+8*u,gy); g.fill(); }
        tree(W*0.06,gy-20*u,46*u); hut(W*0.18,gy,28*u); hut(W*0.42,gy,38*u); hut(W*0.66,gy,24*u); fire(W*0.3,gy,9*u,t); smokeAt(W*0.3,gy-24*u,'150,150,150',0.3); smokeAt(W*0.42,gy-88*u,'170,170,170',0.12);
        for(const s of sheep){ const x=w*s.x*0.3+W*0.5+Math.sin(t*0.3+s.o)*6; circle(g,x,gy-6*u,6*u,'#f5f5f0'); circle(g,x+6*u,gy-8*u,3*u,'#333'); }
        for(let k=0;k<3;k++) person(W*(0.5+k*0.035),gy,12*u,'#3a2a1a',t,k); }
      if(i===1){ g.fillStyle=vgrad(g,gy-h*0.08,gy,['#3a9ad9','#1d6fa8']); g.fillRect(0,gy-h*0.08,w,h*0.08); g.strokeStyle='rgba(255,255,255,0.35)'; g.lineWidth=1.5; for(let k=0;k<12;k++){ const x=((k*0.09+t*0.01)%1)*w; g.beginPath(); g.moveTo(x,gy-h*0.05); g.quadraticCurveTo(x+8*u,gy-h*0.055,x+16*u,gy-h*0.05); g.stroke(); }
        const sx=((t*0.015)%1.3-0.15)*w, sy=gy-h*0.07; g.fillStyle='#6b3e1e'; g.beginPath(); g.moveTo(sx-30*u,sy); g.lineTo(sx+30*u,sy); g.lineTo(sx+22*u,sy+8*u); g.lineTo(sx-22*u,sy+8*u); g.fill(); g.fillStyle='#f2e6c9'; g.beginPath(); g.moveTo(sx,sy-36*u); g.lineTo(sx+20*u,sy-4*u); g.lineTo(sx,sy-4*u); g.fill(); g.strokeStyle='#4a2a10'; g.beginPath(); g.moveTo(sx,sy); g.lineTo(sx,sy-38*u); g.stroke();
        const cx=W*0.5, tw=W*0.56, base=gy-h*0.08; for(let k=0;k<3;k++){ g.fillStyle=k%2?'#e6dcc4':'#f3ead6'; g.fillRect(cx-tw/2-k*8*u-10*u,base-(k+1)*6*u,tw+k*16*u+20*u,6*u); }
        const top=base-18*u-h*0.32; for(let k=0;k<8;k++){ const x=cx-tw/2+tw*(k+0.5)/8; const cg=g.createLinearGradient(x-8*u,0,x+8*u,0); cg.addColorStop(0,'#cbbf9f'); cg.addColorStop(0.5,'#fffaf0'); cg.addColorStop(1,'#b7ab8e'); g.fillStyle=cg; g.fillRect(x-7*u,top,14*u,base-18*u-top); g.fillStyle='rgba(0,0,0,0.08)'; for(let f=-1;f<=1;f++) g.fillRect(x+f*4*u,top,1.2*u,base-18*u-top); g.fillStyle='#efe6d0'; g.fillRect(x-10*u,top-5*u,20*u,5*u); }
        g.fillStyle='#f3ead6'; g.fillRect(cx-tw/2-6*u,top-16*u,tw+12*u,11*u); g.fillStyle='#d9ccb0'; for(let k=0;k<16;k++) g.fillRect(cx-tw/2+k*tw/16,top-14*u,tw/32,7*u);
        g.fillStyle='#f7efdc'; g.beginPath(); g.moveTo(cx-tw/2-12*u,top-16*u); g.lineTo(cx,top-h*0.13); g.lineTo(cx+tw/2+12*u,top-16*u); g.fill(); g.strokeStyle='#cdbf9e'; g.lineWidth=2; g.stroke();
        for(const x of [W*0.08,W*0.92]){ g.fillStyle='#6b4f2a'; g.fillRect(x-3*u,gy-h*0.08-46*u,6*u,40*u); circle(g,x,gy-h*0.08-56*u,22*u,'#7d9a4a'); circle(g,x-12*u,gy-h*0.08-48*u,14*u,'#6b8a3c'); }
        g.fillStyle='#e8e0cc'; g.fillRect(W*0.2,base-30*u,10*u,30*u); circle(g,W*0.2+5*u,base-36*u,6*u,'#e8e0cc'); }
      if(i===2){ g.fillStyle='#6a9445'; g.beginPath(); g.moveTo(0,gy); g.quadraticCurveTo(W/2,gy-h*0.14,w,gy); g.fill();
        g.fillStyle=vgrad(g,gy-h*0.02,gy+4,['#4f7fb0','#2c5a88']); g.fillRect(W*0.2,gy-h*0.02,W*0.6,h*0.02+4);
        const cx=W/2, by=gy-h*0.07, cw=W*0.5, wh=h*0.24; const stone=vgrad(g,by-wh,by,['#a39e94','#7d786f']);
        g.fillStyle=stone; g.fillRect(cx-cw/2,by-wh,cw,wh); for(let k=0;k<13;k++) g.fillRect(cx-cw/2+k*cw/13,by-wh-10*u,cw/26,10*u);
        g.strokeStyle='rgba(0,0,0,0.12)'; g.lineWidth=1; for(let yy=by-wh+8*u;yy<by;yy+=8*u){ g.beginPath(); g.moveTo(cx-cw/2,yy); g.lineTo(cx+cw/2,yy); g.stroke(); }
        for(const tx of [cx-cw/2,cx+cw/2,cx]){ const th=wh*(tx===cx?1.75:1.4), tw2=W*0.085; g.fillStyle=vgrad(g,by-th,by,['#9a958b','#726d64']); g.fillRect(tx-tw2/2,by-th,tw2,th); for(let k=0;k<4;k++) g.fillRect(tx-tw2/2+k*tw2/4,by-th-9*u,tw2/8,9*u);
          g.fillStyle='#4a3b6b'; g.beginPath(); g.moveTo(tx-tw2/2-4*u,by-th-9*u); g.lineTo(tx,by-th-38*u); g.lineTo(tx+tw2/2+4*u,by-th-9*u); g.fill();
          g.strokeStyle='#333'; g.lineWidth=2; g.beginPath(); g.moveTo(tx,by-th-38*u); g.lineTo(tx,by-th-64*u); g.stroke(); g.fillStyle=tx===cx?'#c0392b':'#f1c40f'; g.beginPath(); g.moveTo(tx,by-th-64*u); g.quadraticCurveTo(tx+12*u,by-th-60*u+Math.sin(t*4+tx)*4,tx+24*u,by-th-58*u); g.lineTo(tx,by-th-50*u); g.fill();
          g.fillStyle='#1d1a16'; for(const f of [0.35,0.6]){ g.beginPath(); g.moveTo(tx-3*u,by-th*f+10*u); g.lineTo(tx-3*u,by-th*f); g.arc(tx,by-th*f,3*u,Math.PI,0); g.lineTo(tx+3*u,by-th*f+10*u); g.fill(); } }
        g.fillStyle='#2a1d12'; g.beginPath(); g.moveTo(cx-15*u,by); g.lineTo(cx-15*u,by-26*u); g.arc(cx,by-26*u,15*u,Math.PI,0); g.lineTo(cx+15*u,by); g.fill(); g.fillStyle='#6b4a2b'; g.fillRect(cx-15*u,by,30*u,h*0.05);
        const mx=W*0.12, my=gy-h*0.04; g.fillStyle='#d9c7a5'; g.beginPath(); g.moveTo(mx-12*u,my); g.lineTo(mx-8*u,my-50*u); g.lineTo(mx+8*u,my-50*u); g.lineTo(mx+12*u,my); g.fill(); g.fillStyle='#8b4a2b'; g.beginPath(); g.moveTo(mx-11*u,my-50*u); g.lineTo(mx,my-62*u); g.lineTo(mx+11*u,my-50*u); g.fill();
        g.save(); g.translate(mx,my-50*u); g.rotate(t*0.8); g.fillStyle='#efe3c8'; for(let k=0;k<4;k++){ g.rotate(TAU/4); g.fillRect(-2*u,0,4*u,34*u); g.fillRect(1*u,6*u,8*u,26*u); } g.restore();
        hut(W*0.86,gy-h*0.02,16*u); hut(W*0.96,gy-h*0.01,13*u); }
      if(i===3){ for(let k=0;k<11;k++){ const x=k*W/11-W*0.02, hh=h*(0.11+0.05*((k*7)%3)); g.fillStyle=['#d98b4f','#e6b07a','#c9704a','#e3a35e'][k%4]; g.fillRect(x+2,gy-hh,W/11-4,hh); g.fillStyle='#a2452c'; g.beginPath(); g.moveTo(x-2,gy-hh); g.lineTo(x+W/22,gy-hh-12*u); g.lineTo(x+W/11+2,gy-hh); g.fill();
          g.fillStyle='#3e2616'; for(const f of [0.3,0.7]) g.fillRect(x+W/11*f-3*u,gy-hh*0.75,6*u,9*u); g.fillStyle='#6b3e1e'; g.fillRect(x+W/22-4*u,gy-14*u,8*u,14*u); }
        const cx=W*0.48, by=gy-h*0.18, R=W*0.11; g.fillStyle='#f3e6cf'; g.fillRect(cx-R*1.5,by-h*0.12,R*3,h*0.3); g.fillStyle='#e0cfaf'; g.fillRect(cx-R*1.5,by-h*0.12,R*3,6*u);
        g.fillStyle='#3e7a5a'; for(let k=0;k<6;k++) g.fillRect(cx-R*1.3+k*R*0.5,by-h*0.06,R*0.18,h*0.1); circle(g,cx,by-h*0.02,R*0.22,'#d6b25c');
        g.fillStyle='#ead9b8'; g.fillRect(cx-R*1.05,by-h*0.21,R*2.1,h*0.09); g.fillStyle='#c76a3a'; g.beginPath(); g.ellipse(cx,by-h*0.21,R,R*1.15,0,Math.PI,TAU); g.fill();
        g.strokeStyle='#f7ead2'; g.lineWidth=2.5; for(let k=-3;k<=3;k++){ g.beginPath(); g.ellipse(cx,by-h*0.21,Math.abs(k)*R/3.4+0.5,R*1.15,0,Math.PI,TAU); g.stroke(); }
        g.fillStyle='#f3e3c8'; g.fillRect(cx-7*u,by-h*0.21-R*1.15-18*u,14*u,18*u); circle(g,cx,by-h*0.21-R*1.15-22*u,6*u,'#e2b84a');
        const bx=W*0.8; g.fillStyle=vgrad(g,gy-h*0.5,gy,['#efe0c2','#d9c39b']); g.fillRect(bx,gy-h*0.48,W*0.05,h*0.48); g.fillStyle='#b5532c'; g.beginPath(); g.moveTo(bx-3*u,gy-h*0.48); g.lineTo(bx+W*0.025,gy-h*0.56); g.lineTo(bx+W*0.05+3*u,gy-h*0.48); g.fill(); g.fillStyle='#3e2616'; g.fillRect(bx+W*0.015,gy-h*0.44,W*0.02,h*0.05);
        g.fillStyle=vgrad(g,gy,gy+h*0.04,['#3a7fa8','#245d80']); g.fillRect(0,gy,w,h*0.04); const gx=((t*0.03)%1.2-0.1)*w; g.fillStyle='#111'; g.beginPath(); g.moveTo(gx-26*u,gy+4*u); g.quadraticCurveTo(gx,gy+12*u,gx+26*u,gy+2*u); g.lineTo(gx-26*u,gy+4*u); g.fill(); person(gx+14*u,gy+4*u,10*u,'#222',t,0); }
      if(i===4){ for(let k=0;k<4;k++){ const x=W*(0.04+k*0.24), fw=W*0.2, fh=h*(0.16+0.03*(k%2)); g.fillStyle=vgrad(g,gy-fh,gy,['#8a4330','#5e2a1d']); g.fillRect(x,gy-fh,fw,fh);
          g.strokeStyle='rgba(0,0,0,0.15)'; g.lineWidth=1; for(let yy=gy-fh+5*u;yy<gy;yy+=5*u){ g.beginPath(); g.moveTo(x,yy); g.lineTo(x+fw,yy); g.stroke(); }
          g.fillStyle='#4a2318'; for(let j=0;j<4;j++){ g.beginPath(); g.moveTo(x+j*fw/4,gy-fh); g.lineTo(x+j*fw/4,gy-fh-15*u); g.lineTo(x+(j+1)*fw/4,gy-fh); g.fill(); }
          for(let j=0;j<4;j++){ g.fillStyle=(Math.sin(t*2+j+k)>-0.6)?'#ffcf6a':'#7a5a2a'; g.fillRect(x+6*u+j*fw/4,gy-fh*0.62,fw/8,fh*0.22); }
          const chx=x+fw*0.8, cht=h*(0.3+0.06*(k%2)); g.fillStyle=vgrad(g,gy-cht,gy,['#6e3424','#4a2318']); g.fillRect(chx,gy-cht,13*u,cht); g.fillStyle='#2e150f'; g.fillRect(chx-2*u,gy-cht,17*u,5*u); smokeAt(chx+6*u,gy-cht,'70,62,58',0.55); }
        for(let k=0;k<5;k++){ const lx=W*(0.1+k*0.2); g.fillStyle='#222'; g.fillRect(lx,gy-34*u,2*u,34*u); glow(g,lx+1*u,gy-36*u,12*u,'rgba(255,210,120,0.7)'); }
        const trx=((t*0.07)%1.5-0.25)*w; g.fillStyle='#2a2a2a'; g.fillRect(0,gy-3*u,w,3*u); for(let k=0;k<w;k+=10*u) g.fillRect(k,gy-1*u,5*u,2*u);
        g.fillStyle='#1d1d1d'; g.fillRect(trx,gy-28*u,64*u,22*u); g.fillRect(trx+44*u,gy-46*u,10*u,18*u); g.fillStyle='#5a0d0d'; g.fillRect(trx-4*u,gy-40*u,22*u,18*u); g.fillStyle='#8b0000'; for(const o of [-52,-104]) g.fillRect(trx+o*u,gy-26*u,48*u,20*u);
        g.fillStyle='#ffd47a'; for(const o of [-48,-36,-24,-100,-88,-76]) g.fillRect(trx+o*u,gy-22*u,7*u,6*u);
        g.fillStyle='#444'; for(const o of [10,30,50,-44,-20,-96,-72]){ g.beginPath(); g.arc(trx+o*u,gy-5*u,5*u,0,TAU); g.fill(); } smokeAt(trx+49*u,gy-48*u,'215,215,215',0.5);
        g.fillStyle='rgba(120,100,80,0.15)'; g.fillRect(0,0,w,gy); }
      if(i===5){ for(let k=0;k<16;k++){ const bw=w/16, x=k*bw, bh=h*(0.18+0.44*Math.abs(Math.sin(k*2.3+0.4))); const bgc=g.createLinearGradient(x,0,x+bw,0); bgc.addColorStop(0,['#5d7fa6','#6b8fb3','#4e6e94'][k%3]); bgc.addColorStop(1,'#22324a'); g.fillStyle=bgc; g.fillRect(x+2,gy-bh,bw-4,bh);
          if(k%4===1){ g.strokeStyle='#ccc'; g.lineWidth=1; g.beginPath(); g.moveTo(x+bw/2,gy-bh); g.lineTo(x+bw/2,gy-bh-24*u); g.stroke(); circle(g,x+bw/2,gy-bh-24*u,2*u,Math.sin(t*4)>0?'#ff3333':'#550000'); }
          let wi=k*37; g.fillStyle='rgba(255,240,180,0.85)'; for(let yy=gy-bh+6;yy<gy-6;yy+=9*u) for(let xx=x+5;xx<x+bw-7;xx+=7*u){ wi++; if(wins[wi%600]>0.45) g.fillRect(xx,yy,3*u,4*u); } }
        for(let k=0;k<7;k++) tree(W*(0.05+k*0.14),gy,22*u,'#2e7d32');
        g.fillStyle='#2b2b2b'; g.fillRect(0,gy,w,10*u); g.fillStyle='#ddd'; for(let k=0;k<w;k+=30*u) g.fillRect(k,gy+4*u,14*u,1.5*u);
        for(let k=0;k<7;k++){ const x=((t*0.08*(k%2?1:-1)+k/7)%1+1)%1*w; g.fillStyle=['#e74c3c','#f1c40f','#3498db','#ecf0f1'][k%4]; g.fillRect(x,gy+(k%2?5:1)*u,18*u,5*u); g.fillStyle='rgba(0,0,0,0.5)'; g.fillRect(x+4*u,gy+(k%2?5:1)*u,6*u,2*u); }
        const px=((t*0.03)%1.3-0.15)*w; g.fillStyle='#eee'; g.beginPath(); g.ellipse(px,h*0.13,26*u,4*u,0,0,TAU); g.fill(); g.beginPath(); g.moveTo(px-4*u,h*0.13); g.lineTo(px-14*u,h*0.13-14*u); g.lineTo(px+2*u,h*0.13); g.fill(); g.fillRect(px-24*u,h*0.13-9*u,4*u,9*u);
        const wx=W*0.92, wy=gy-h*0.25; g.fillStyle='#eee'; g.fillRect(wx-2*u,wy,4*u,h*0.25); g.save(); g.translate(wx,wy); g.rotate(t*1.4); for(let k=0;k<3;k++){ g.rotate(TAU/3); g.fillRect(-1.5*u,0,3*u,30*u); } g.restore(); }
      if(i===6){ g.fillStyle='#fff'; for(const s of st){ g.globalAlpha=Math.max(0,0.5+0.5*Math.sin(t*2+s.x*40))*g.globalAlpha; g.fillRect(s.x*w,s.y*h,s.r,s.r); } g.globalAlpha=1;
        const plx=W*0.82, ply=h*0.2, pr=W*0.07; const pg=g.createRadialGradient(plx-pr*0.3,ply-pr*0.3,1,plx,ply,pr); pg.addColorStop(0,'#ff9ef5'); pg.addColorStop(1,'#4b1a8a'); circle(g,plx,ply,pr,pg); g.strokeStyle='rgba(0,240,255,0.6)'; g.lineWidth=3; g.beginPath(); g.ellipse(plx,ply,pr*1.9,pr*0.4,-0.3,0,TAU); g.stroke();
        g.strokeStyle='rgba(180,220,255,0.35)'; g.lineWidth=2; g.beginPath(); g.moveTo(W*0.62,gy); g.lineTo(W*0.62,0); g.stroke(); const ey=((t*0.1)%1)*gy; g.fillStyle='#bfe9ff'; g.fillRect(W*0.62-5*u,gy-ey,10*u,8*u);
        for(let k=0;k<10;k++){ const x=W*(0.05+k*0.1), sh=h*(0.3+0.4*Math.abs(Math.sin(k*1.7+1))), sw=W*0.034; const sg=g.createLinearGradient(x-sw,0,x+sw,0); sg.addColorStop(0,'#1a1440'); sg.addColorStop(0.5,'#3d2f8a'); sg.addColorStop(1,'#120c30'); g.fillStyle=sg;
          g.beginPath(); g.moveTo(x-sw,gy); g.lineTo(x-sw*0.4,gy-sh); g.lineTo(x,gy-sh-32*u); g.lineTo(x+sw*0.4,gy-sh); g.lineTo(x+sw,gy); g.fill();
          const nc=['#00f0ff','#ff3df0','#ffe14d'][k%3]; g.strokeStyle=nc; g.shadowBlur=14; g.shadowColor=nc; g.lineWidth=2; g.beginPath(); g.moveTo(x-sw*0.4,gy-sh); g.lineTo(x,gy-sh-32*u); g.lineTo(x+sw*0.4,gy-sh); g.stroke();
          g.fillStyle=nc; for(let yy=gy-sh+10;yy<gy-10;yy+=14*u){ g.globalAlpha=0.4+0.5*Math.abs(Math.sin(t*3+yy*0.05+k)); g.fillRect(x-sw*0.3,yy,sw*0.6,2); } g.globalAlpha=1; g.shadowBlur=0; }
        g.fillStyle='rgba(120,220,255,0.16)'; g.strokeStyle='rgba(120,220,255,0.75)'; g.lineWidth=2; g.beginPath(); g.arc(W*0.45,gy,W*0.12,Math.PI,TAU); g.fill(); g.stroke(); for(let k=1;k<4;k++){ g.beginPath(); g.ellipse(W*0.45,gy,W*0.12*k/4,W*0.12,0,Math.PI,TAU); g.stroke(); }
        for(const c of cars){ c.x=(c.x+c.v*dt+1.2)%1.2; const x=c.x*w-0.1*w, y=c.y*h+Math.sin(t*2+c.y*20)*4; g.strokeStyle=c.c; g.globalAlpha=0.4; g.lineWidth=3; g.beginPath(); g.moveTo(x,y); g.lineTo(x-Math.sign(c.v)*44*u,y); g.stroke(); g.globalAlpha=1; g.fillStyle='#e0e6ff'; g.beginPath(); g.ellipse(x,y,10*u,3.5*u,0,0,TAU); g.fill(); g.fillStyle='rgba(0,200,255,0.7)'; g.beginPath(); g.ellipse(x,y-2.5*u,5*u,2.5*u,0,Math.PI,TAU); g.fill(); glow(g,x,y+3*u,10*u,c.c); }
        g.strokeStyle='#00f0ff'; g.shadowBlur=12; g.shadowColor='#00f0ff'; g.lineWidth=3; g.beginPath(); g.moveTo(0,gy-h*0.12); g.lineTo(w,gy-h*0.12); g.stroke(); g.shadowBlur=0;
        const hx=((t*0.25)%1.4-0.2)*w; g.fillStyle='#f0f4ff'; g.fillRect(hx,gy-h*0.12-12*u,90*u,10*u); g.fillStyle='#00f0ff'; for(let k=0;k<8;k++) g.fillRect(hx+6*u+k*10*u,gy-h*0.12-10*u,6*u,3*u);
        g.strokeStyle='rgba(255,61,240,0.35)'; g.lineWidth=1; for(let k=0;k<12;k++){ g.beginPath(); g.moveTo(0,gy+k*k*1.5*u); g.lineTo(w,gy+k*k*1.5*u); g.stroke(); } }
    }
    const stop=loop((dt,t)=>{ const {w,h}=fit(cv); W=w*KX(cv); p=ease(p,target,1.0,dt); flash=Math.max(0,flash-dt*1.4);
      const f=p*(ERAS.length-1), i=Math.min(ERAS.length-1,Math.floor(f)), fr=f-i, j=Math.min(ERAS.length-1,i+1), a=ERAS[i], b=ERAS[j], gy=h*0.82;
      g.fillStyle=vgrad(g,0,gy,[mix(a.top,b.top,fr),mix(a.bot,b.bot,fr)]); g.fillRect(0,0,w,gy);
      const night=clamp((f-5.3)/0.6,0,1); if(night<1){ g.globalAlpha=1-night; glow(g,W*0.62,h*0.16,w*0.09,'rgba(255,245,200,0.95)'); circle(g,W*0.62,h*0.16,w*0.025,'#fffbe6'); g.globalAlpha=1; }
      g.fillStyle=mix('8aa7c2','2a1a4a',night); g.globalAlpha=0.5; g.beginPath(); g.moveTo(0,gy); for(let k=0;k<=12;k++) g.lineTo(k*w/12,gy-h*0.12-Math.abs(Math.sin(k*1.9))*h*0.1); g.lineTo(w,gy); g.fill(); g.globalAlpha=1;
      if(f<5.5) for(const c of clouds){ c.x=(c.x+c.v*dt)%1.2; cloud(g,c.x*w*1.1-w*0.1,c.y*h,c.s*h*0.045,0.85*(1-night)); }
      if(f<3.6){ g.strokeStyle='rgba(30,30,40,0.7)'; g.lineWidth=1.5; for(const bd of birds){ bd.x=(bd.x+bd.v*dt)%1.1; bird(g,bd.x*w,bd.y*h+Math.sin(t+bd.x*10)*6,6*Math.min(w,h)/420,t+bd.y*9); } }
      g.fillStyle=vgrad(g,gy,h,[mix(a.gr,b.gr,fr),'#1a140e']); g.fillRect(0,gy,w,h-gy);
      const cf=clamp((fr-0.35)/0.3,0,1); g.globalAlpha=1-cf; if(cf<1) era(i,w,h,gy,t,dt);
      if(cf>0 && j!==i){ g.globalAlpha=cf; era(j,w,h,gy,t,dt); } g.globalAlpha=1;
      for(const s of smoke){ s.y-=dt*25; s.x+=dt*10; s.r+=dt*8; s.l-=dt*0.35; g.fillStyle='rgba('+s.c+','+Math.max(0,s.l)*0.45+')'; g.beginPath(); g.arc(s.x,s.y,s.r,0,TAU); g.fill(); }
      for(let k=smoke.length-1;k>=0;k--) if(smoke[k].l<=0) smoke.splice(k,1);
      const pr=panelRect(cv); if(pr){ g.fillStyle='rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(pr.x+pr.w/2,gy+h*0.07,pr.w*0.55,h*0.025,0,0,TAU); g.fill(); }
      const e=ERAS[Math.round(f)]; const fs=Math.round(Math.min(h*0.05,w*0.032)); g.font='800 '+fs+'px system-ui'; const bw=Math.max(g.measureText(e.n).width+fs*1.4,w*0.16), bx=fs*0.8, by=fs*0.8;
      g.fillStyle='rgba(0,0,0,0.45)'; g.fillRect(bx,by,bw,fs*1.9); g.fillStyle='#fff'; g.textAlign='left'; g.fillText(e.n,bx+fs*0.7,by+fs*1.3); g.fillStyle='rgba(255,255,255,0.2)'; g.fillRect(bx,by+fs*1.9,bw,4); g.fillStyle='#ff4fa3'; g.fillRect(bx,by+fs*1.9,bw*p,4);
      flashOverlay(g,w,h,flash,fcol);
    });
    function yr(q){ const f=q*(ERAS.length-1), i=Math.min(ERAS.length-2,Math.floor(f)); const y=Math.round(lerp(ERAS[i].y,ERAS[i+1].y,f-i)); return y<0?(-y)+' BC':y+' AD'; }
    return { stop,
      stats(){ const e=ERAS[Math.round(p*(ERAS.length-1))]; return [{l:'Era',v:e.n},{l:'Year',v:yr(p)},{l:'Maths unlocked',v:e.m}]; },
      award(s,total){ target=clamp(total/10000,0,1); flash=s>=50?0.8:0.25; fcol=COL[s]; const ei=Math.round(target*(ERAS.length-1)); if(ei!==lastEra){ lastEra=ei; return 'New era: '+ERAS[ei].n+'!'; } return null; },
      headline(){ return ERAS[Math.round(target*(ERAS.length-1))].n+' ('+yr(target)+')'; },
      era(){ return Math.round(p*(ERAS.length-1)); } };
  }

  /* ============================ ECONOMICS ============================ */
  function Economics(cv){
    const g=cv.getContext('2d'); let target=0, p=0, flash=0, fcol='#fff', dirt=[], swing=0, lastFind='Just dirt…';
    const ORDER=['coin','gem','bar','necklace','goblet','crown','chest'];
    const NAMES={coin:'Gold coins',gem:'Gemstones',bar:'Gold bars',necklace:'Pearl necklaces',goblet:'Jewelled goblets',crown:'Royal crowns',chest:'Overflowing treasure chest'};
    const R1=seeded(5);
    const TH=[['coin',0],['gem',0.15],['bar',0.28],['necklace',0.42],['goblet',0.56],['crown',0.7]];
    const items=Array.from({length:170},(_,i)=>{ const q=i/170; let ty='coin'; for(const t of TH) if(q>=t[1]) ty=t[0]; if(R1()<0.45) ty='coin';
      return {q,ty,u:R1()*2-1,v:Math.pow(R1(),0.8),rot:(R1()-0.5)*1.2,c:['#e0115f','#50c878','#0f52ba','#9966cc','#00d4ff'][i%5],tw:R1()*TAU}; });
    const pebbles=Array.from({length:300},()=>({x:R1(),y:R1(),r:1+R1()*4,c:R1()}));
    const roots=Array.from({length:14},()=>({x:R1(),l:0.3+R1()*0.7,b:R1()}));
    const worms=Array.from({length:5},()=>({x:R1(),y:0.03+R1()*0.12,o:R1()*TAU}));
    const crystals=Array.from({length:9},()=>({x:R1(),y:0.62+R1()*0.33,c:['#a855f7','#22d3ee','#f472b6'][Math.floor(R1()*3)],s:0.6+R1()*0.8}));
    const tufts=Array.from({length:60},()=>R1());
    const flowers=Array.from({length:14},()=>({x:R1(),c:['#ff6b9a','#ffd23f','#fff','#b388ff'][Math.floor(R1()*4)]}));
    function coin(x,y,s){ g.fillStyle='#9a6f0b'; g.beginPath(); g.ellipse(x,y+s*0.12,s,s*0.55,0,0,TAU); g.fill(); g.fillStyle='#ffd700'; g.beginPath(); g.ellipse(x,y,s,s*0.55,0,0,TAU); g.fill(); g.strokeStyle='#d4a300'; g.lineWidth=Math.max(1,s*0.12); g.beginPath(); g.ellipse(x,y,s*0.65,s*0.33,0,0,TAU); g.stroke(); g.fillStyle='rgba(255,255,255,0.6)'; g.fillRect(x-s*0.45,y-s*0.2,s*0.3,s*0.1); }
    function gem(x,y,s,c){ g.fillStyle=c; g.beginPath(); g.moveTo(x-s*0.8,y-s*0.25); g.lineTo(x-s*0.4,y-s*0.75); g.lineTo(x+s*0.4,y-s*0.75); g.lineTo(x+s*0.8,y-s*0.25); g.lineTo(x,y+s); g.fill(); g.fillStyle='rgba(255,255,255,0.5)'; g.beginPath(); g.moveTo(x-s*0.4,y-s*0.75); g.lineTo(x,y-s*0.25); g.lineTo(x+s*0.4,y-s*0.75); g.fill(); g.fillStyle='rgba(0,0,0,0.25)'; g.beginPath(); g.moveTo(x,y-s*0.25); g.lineTo(x+s*0.8,y-s*0.25); g.lineTo(x,y+s); g.fill(); }
    function bar(x,y,s){ g.fillStyle='#b8860b'; g.beginPath(); g.moveTo(x-s*1.3,y+s*0.5); g.lineTo(x+s*1.3,y+s*0.5); g.lineTo(x+s*0.9,y-s*0.4); g.lineTo(x-s*0.9,y-s*0.4); g.fill(); g.fillStyle='#ffe066'; g.fillRect(x-s*0.9,y-s*0.4,s*1.8,s*0.28); g.fillStyle='#e6b800'; g.font='bold '+Math.round(s*0.5)+'px system-ui'; g.textAlign='center'; g.fillText('999',x,y+s*0.35); }
    function necklace(x,y,s,c){ for(let k=0;k<13;k++){ const a=Math.PI*0.08+k/12*Math.PI*0.84; circle(g,x+Math.cos(a)*s*1.4,y-s*0.6+Math.sin(a)*s*1.2,s*0.2,k%2?'#fff8e7':'#ffd700'); } gem(x,y+s*0.85,s*0.45,c); }
    function goblet(x,y,s,c){ g.fillStyle='#e6b422'; g.beginPath(); g.moveTo(x-s*0.8,y-s*1.4); g.quadraticCurveTo(x,y+s*0.2,x+s*0.8,y-s*1.4); g.fill(); g.fillStyle='#ffd95a'; g.fillRect(x-s*0.8,y-s*1.45,s*1.6,s*0.15); g.fillStyle='#e6b422'; g.fillRect(x-s*0.12,y-s*0.6,s*0.24,s*0.9); g.fillRect(x-s*0.6,y+s*0.25,s*1.2,s*0.2); gem(x,y-s*0.9,s*0.25,c); }
    function crown(x,y,s,c){ g.fillStyle='#ffcc00'; g.beginPath(); g.moveTo(x-s*1.2,y+s*0.5); g.lineTo(x-s*1.2,y-s*0.6); g.lineTo(x-s*0.6,y-s*0.1); g.lineTo(x,y-s); g.lineTo(x+s*0.6,y-s*0.1); g.lineTo(x+s*1.2,y-s*0.6); g.lineTo(x+s*1.2,y+s*0.5); g.fill(); for(const px of [-1.2,0,1.2]) circle(g,x+px*s,y-(px?0.6:1)*s,s*0.13,'#fff3b0'); g.fillStyle='#b8860b'; g.fillRect(x-s*1.2,y+s*0.25,s*2.4,s*0.25); gem(x,y+s*0.05,s*0.3,c); gem(x-s*0.7,y+s*0.1,s*0.2,'#50c878'); gem(x+s*0.7,y+s*0.1,s*0.2,'#0f52ba'); }
    function chest(x,y,s,t){ glow(g,x,y-s*1.4,s*5,'rgba(255,215,0,'+(0.3+0.15*Math.sin(t*3))+')');
      g.fillStyle=vgrad(g,y-s,y+s*0.4,['#7a4a22','#4e2c12']); g.fillRect(x-s*1.6,y-s,s*3.2,s*1.4); g.fillStyle='#c9a227'; g.fillRect(x-s*1.6,y-s,s*0.15,s*1.4); g.fillRect(x+s*1.45,y-s,s*0.15,s*1.4); g.fillRect(x-s*1.6,y-s*0.3,s*3.2,s*0.15);
      g.fillStyle=vgrad(g,y-s*2.5,y-s,['#9a6232','#6b3e1e']); g.beginPath(); g.moveTo(x-s*1.6,y-s); g.lineTo(x-s*1.25,y-s*2.5); g.lineTo(x+s*1.95,y-s*2.5); g.lineTo(x+s*1.6,y-s); g.fill(); g.fillStyle='#c9a227'; g.fillRect(x-s*0.15,y-s*0.95,s*0.3,s*0.45); circle(g,x,y-s*0.7,s*0.07,'#3a2a10');
      g.fillStyle='#ffd700'; g.beginPath(); g.ellipse(x,y-s,s*1.5,s*0.55,0,Math.PI,TAU); g.fill(); for(let k=0;k<7;k++) coin(x-s*1.2+k*s*0.4,y-s*1.05-(k%2)*s*0.25,s*0.24); gem(x-s*0.4,y-s*1.4,s*0.25,'#e0115f'); gem(x+s*0.5,y-s*1.35,s*0.22,'#50c878'); necklace(x+s*1.6,y-s*0.3,s*0.35,'#0f52ba'); }
    function sparkle(x,y,s,a){ if(a<=0) return; g.globalAlpha=a; g.fillStyle='#fff'; g.beginPath(); g.moveTo(x,y-s); g.lineTo(x+s*0.2,y-s*0.2); g.lineTo(x+s,y); g.lineTo(x+s*0.2,y+s*0.2); g.lineTo(x,y+s); g.lineTo(x-s*0.2,y+s*0.2); g.lineTo(x-s,y); g.lineTo(x-s*0.2,y-s*0.2); g.fill(); g.globalAlpha=1; }
    function ammonite(x,y,s){ g.strokeStyle='rgba(225,210,180,0.6)'; g.lineWidth=Math.max(1.5,s*0.12); g.beginPath(); for(let a=0;a<TAU*2.6;a+=0.2){ const r=s*0.08*Math.exp(a*0.18); const px=x+Math.cos(a)*r, py=y+Math.sin(a)*r; a?g.lineTo(px,py):g.moveTo(px,py); } g.stroke(); }
    function skull(x,y,s){ g.fillStyle='rgba(232,224,200,0.75)'; g.beginPath(); g.moveTo(x-s,y); g.quadraticCurveTo(x-s*0.9,y-s*0.7,x,y-s*0.6); g.quadraticCurveTo(x+s*1.4,y-s*0.5,x+s*1.6,y); g.lineTo(x+s*1.3,y+s*0.2); for(let k=0;k<5;k++){ g.lineTo(x+s*(1.1-k*0.4),y+s*0.38); g.lineTo(x+s*(0.95-k*0.4),y+s*0.2); } g.lineTo(x-s,y+s*0.25); g.fill(); circle(g,x-s*0.2,y-s*0.2,s*0.18,'rgba(60,45,35,0.9)'); g.strokeStyle='rgba(232,224,200,0.6)'; g.lineWidth=s*0.12; for(let k=0;k<6;k++){ g.beginPath(); g.moveTo(x-s*1.2-k*s*0.45,y+s*0.1); g.lineTo(x-s*1.2-k*s*0.45,y+s*0.6); g.stroke(); } g.beginPath(); g.moveTo(x-s,y+s*0.05); g.lineTo(x-s*3.9,y+s*0.15); g.stroke(); }
    const stop=loop((dt,t)=>{ const {w,h}=fit(cv); p=ease(p,target,1.2,dt); flash=Math.max(0,flash-dt*1.4); swing+=dt*6;
      const surf=h*0.2, u=Math.min(w,h)/420, W=w*KX(cv);
      g.fillStyle=vgrad(g,0,surf,['#4b9be0','#bfe3ff']); g.fillRect(0,0,w,surf); glow(g,w*0.06,h*0.06,w*0.06,'rgba(255,240,180,0.95)');
      for(let k=0;k<4;k++){ const cx2=((k*0.27+t*0.006)%1.2-0.1)*w; cloud(g,cx2,h*(0.05+k%2*0.04),h*0.025,0.9); }
      g.strokeStyle='rgba(30,30,40,0.6)'; g.lineWidth=1.3; for(let k=0;k<3;k++) bird(g,((k*0.3+t*0.02)%1.1)*w,h*(0.06+k*0.02),5*u,t+k);
      // strata with wavy boundaries
      const L=[['#7a5632','#6b4a2b',0.0],['#5e3d22','#52341d',0.2],['#86663f','#735634',0.38],['#5b5550','#4d4843',0.6],['#3d3532','#2e2725',0.82]];
      for(let k=0;k<L.length;k++){ const y0=surf+(h-surf)*L[k][2]; g.fillStyle=vgrad(g,y0,h,[L[k][0],L[k][1]]); g.beginPath(); g.moveTo(0,h); g.lineTo(0,y0); for(let x=0;x<=w;x+=w/24) g.lineTo(x,y0+Math.sin(x*0.012+k*2)*h*0.012); g.lineTo(w,h); g.fill(); }
      for(const pb of pebbles){ const x=pb.x*w, y=surf+pb.y*(h-surf); circle(g,x,y,pb.r*u,pb.c<0.5?'rgba(0,0,0,0.22)':'rgba(255,255,255,0.1)'); if(pb.c>0.85) circle(g,x-pb.r*u*0.3,y-pb.r*u*0.3,pb.r*u*0.35,'rgba(255,255,255,0.18)'); }
      g.strokeStyle='rgba(60,35,15,0.65)'; for(const r of roots){ g.lineWidth=2*u; g.beginPath(); g.moveTo(r.x*w,surf); g.bezierCurveTo(r.x*w+10*u,surf+r.l*h*0.05,r.x*w-12*u,surf+r.l*h*0.09,r.x*w+(r.b-0.5)*20*u,surf+r.l*h*0.13); g.stroke(); }
      g.strokeStyle='#d98a8a'; g.lineWidth=3*u; g.lineCap='round'; for(const wm of worms){ const x=wm.x*w, y=surf+wm.y*(h-surf); g.beginPath(); for(let k=0;k<6;k++){ const px=x+k*4*u, py=y+Math.sin(t*3+wm.o+k)*2*u; k?g.lineTo(px,py):g.moveTo(px,py); } g.stroke(); } g.lineCap='butt';
      ammonite(w*0.12,surf+(h-surf)*0.5,22*u); ammonite(W*0.82,surf+(h-surf)*0.3,14*u); skull(W*0.15,surf+(h-surf)*0.72,16*u);
      for(const c of crystals){ const x=c.x*w, y=surf+c.y*(h-surf), s=10*u*c.s; glow(g,x,y,s*2.5,c.c+'55'); for(let k=-1;k<=1;k++){ g.fillStyle=c.c; g.beginPath(); g.moveTo(x+k*s*0.5-s*0.2,y); g.lineTo(x+k*s*0.7,y-s*(1.4-Math.abs(k)*0.4)); g.lineTo(x+k*s*0.5+s*0.2,y); g.fill(); } g.fillStyle='rgba(255,255,255,0.4)'; g.fillRect(x-s*0.05,y-s*1.2,s*0.1,s*0.8); }
      // surface
      g.fillStyle=vgrad(g,surf-8*u,surf+6*u,['#5cc04f','#3d8a35']); g.fillRect(0,surf-6*u,w,12*u);
      g.strokeStyle='#4fb043'; g.lineWidth=1.5*u; tufts.forEach((r,k)=>{ const x=r*w; g.beginPath(); g.moveTo(x,surf-4*u); g.lineTo(x-3*u,surf-12*u); g.moveTo(x,surf-4*u); g.lineTo(x+1*u,surf-14*u); g.moveTo(x,surf-4*u); g.lineTo(x+4*u,surf-11*u); g.stroke(); });
      for(const fl of flowers){ const x=fl.x*w; g.strokeStyle='#3d8a35'; g.lineWidth=1.5; g.beginPath(); g.moveTo(x,surf-4*u); g.lineTo(x,surf-14*u); g.stroke(); for(let k=0;k<5;k++){ const a=k/5*TAU; circle(g,x+Math.cos(a)*3*u,surf-16*u+Math.sin(a)*3*u,2.2*u,fl.c); } circle(g,x,surf-16*u,1.8*u,'#ffcf3f'); }
      const tx=w*0.94; g.fillStyle='#5b3a1e'; g.fillRect(tx-5*u,surf-60*u,10*u,56*u); circle(g,tx,surf-74*u,30*u,'#2e7d32'); circle(g,tx-20*u,surf-60*u,20*u,'#388e3c'); circle(g,tx+18*u,surf-62*u,20*u,'#1b5e20');
      // shaft
      const cx=W*0.42, bottom=surf+h*0.07+p*(h-surf-h*0.17), sw=w*0.065;
      g.fillStyle='#160d07'; g.fillRect(cx-sw/2,surf-2,sw,bottom-surf);
      g.fillStyle='#8b5e34'; for(let y=surf+14*u;y<bottom-12*u;y+=46*u){ g.fillRect(cx-sw/2,y,sw,5*u); g.fillRect(cx-sw/2,y,5*u,30*u); g.fillRect(cx+sw/2-5*u,y,5*u,30*u); }
      g.strokeStyle='#a0784a'; g.lineWidth=2.5*u; g.beginPath(); g.moveTo(cx-sw*0.22,surf); g.lineTo(cx-sw*0.22,bottom); g.moveTo(cx+sw*0.22,surf); g.lineTo(cx+sw*0.22,bottom); g.stroke(); for(let y=surf+10*u;y<bottom;y+=14*u){ g.beginPath(); g.moveTo(cx-sw*0.22,y); g.lineTo(cx+sw*0.22,y); g.stroke(); }
      // chamber
      const cw=W*(0.16+p*0.78), ch=h*(0.06+p*0.22);
      const cg=g.createRadialGradient(cx,bottom,1,cx,bottom,cw*0.6); cg.addColorStop(0,'#2e1d10'); cg.addColorStop(1,'#130b06'); g.fillStyle=cg; g.beginPath(); g.ellipse(cx,bottom,cw/2,ch,0,Math.PI,TAU); g.lineTo(cx+cw/2,bottom+h*0.035); g.lineTo(cx-cw/2,bottom+h*0.035); g.fill();
      if(p>0.15){ g.strokeStyle='#6b4a2b'; g.lineWidth=5*u; for(const s of [-0.42,0.42]){ g.beginPath(); g.moveTo(cx+s*cw,bottom+h*0.03); g.lineTo(cx+s*cw*0.92,bottom-ch*0.75); g.stroke(); } g.beginPath(); g.moveTo(cx-cw*0.4,bottom-ch*0.72); g.lineTo(cx+cw*0.4,bottom-ch*0.72); g.stroke(); }
      if(p>0.02) for(const s of [-1,1]){ const lx=cx+s*cw*0.36, ly=bottom-ch*0.55, fl=1+0.15*Math.sin(t*12+s); glow(g,lx,ly,46*u*fl,'rgba(255,170,70,0.5)'); g.fillStyle='#5b3a1e'; g.fillRect(lx-2*u,ly,4*u,14*u); g.fillStyle='#ffb347'; g.beginPath(); g.moveTo(lx-4*u,ly); g.quadraticCurveTo(lx,ly-14*u*fl,lx+4*u,ly); g.fill(); }
      const n=Math.floor(p*items.length), mh=ch*0.75*Math.min(1,p*1.4);
      if(p>0.03){ g.fillStyle=vgrad(g,bottom-mh,bottom,['#ffe680','#b8860b']); g.beginPath(); g.moveTo(cx-cw*0.46,bottom+h*0.035); g.quadraticCurveTo(cx,bottom-mh*2,cx+cw*0.46,bottom+h*0.035); g.fill(); glow(g,cx,bottom-mh*0.5,cw*0.45,'rgba(255,215,0,'+(0.12+p*0.25)+')'); }
      for(let k=0;k<n;k++){ const it=items[k], x=cx+it.u*cw*0.4*(1-it.v*0.55), y=bottom+h*0.025-it.v*mh*0.95*(1-Math.abs(it.u)*0.5), s=7*u;
        g.save(); g.translate(x,y); g.rotate(it.rot); g.translate(-x,-y);
        if(it.ty==='coin') coin(x,y,s); else if(it.ty==='gem') gem(x,y,s,it.c); else if(it.ty==='bar') bar(x,y,s); else if(it.ty==='necklace') necklace(x,y,s,it.c); else if(it.ty==='goblet') goblet(x,y,s*1.2,it.c); else crown(x,y,s*1.3,it.c);
        g.restore(); if(k%4===0) sparkle(x,y-s,4*u+3*u*Math.sin(t*4+it.tw),Math.sin(t*3+it.tw)); }
      if(p>0.85){ g.globalAlpha=clamp((p-0.85)/0.1,0,1); chest(cx+cw*0.14,bottom-mh*0.55,12*u,t); g.globalAlpha=1; }
      if(p>0.3){ const mx2=cx-cw*0.3, my2=bottom+h*0.02; g.strokeStyle='#555'; g.lineWidth=2*u; g.beginPath(); g.moveTo(cx-cw*0.46,my2+6*u); g.lineTo(cx-cw*0.12,my2+6*u); g.stroke(); g.fillStyle='#5a5f66'; g.beginPath(); g.moveTo(mx2-16*u,my2-14*u); g.lineTo(mx2+16*u,my2-14*u); g.lineTo(mx2+12*u,my2+2*u); g.lineTo(mx2-12*u,my2+2*u); g.fill(); for(let k=0;k<5;k++) coin(mx2-10*u+k*5*u,my2-16*u-(k%2)*3*u,4*u); circle(g,mx2-8*u,my2+4*u,3.5*u,'#222'); circle(g,mx2+8*u,my2+4*u,3.5*u,'#222'); }
      const mx=cx-sw*0.1, my=bottom+h*0.02; const strike=Math.sin(swing); if(strike>0.97 && Math.random()<0.5) for(let k=0;k<4;k++) dirt.push({x:mx+20*u,y:my-10*u,vx:rand(-80,80),vy:rand(-160,-60),l:0.5,s:2,c:'#ffe680'});
      circle(g,mx,my-34*u,7.5*u,'#f4c542'); g.fillStyle='#f4c542'; g.fillRect(mx-9*u,my-35*u,18*u,3*u); glow(g,mx+7*u,my-37*u,16*u,'rgba(255,255,200,0.75)'); circle(g,mx,my-28*u,5*u,'#f1c27d');
      g.strokeStyle='#2c5aa0'; g.lineWidth=4*u; g.beginPath(); g.moveTo(mx,my-23*u); g.lineTo(mx,my-11*u); g.stroke(); g.strokeStyle='#33302c'; g.lineWidth=3*u; g.beginPath(); g.moveTo(mx,my-11*u); g.lineTo(mx-5*u,my); g.moveTo(mx,my-11*u); g.lineTo(mx+5*u,my); g.stroke();
      const sa=-0.8+strike*0.9; g.save(); g.translate(mx,my-20*u); g.rotate(sa); g.strokeStyle='#8b5a2b'; g.lineWidth=2.5*u; g.beginPath(); g.moveTo(0,0); g.lineTo(19*u,0); g.stroke(); g.strokeStyle='#aaa'; g.lineWidth=3*u; g.beginPath(); g.moveTo(19*u,-8*u); g.quadraticCurveTo(24*u,0,19*u,8*u); g.stroke(); g.restore();
      g.strokeStyle='#5a3a1a'; g.lineWidth=4*u; g.beginPath(); g.moveTo(cx-sw,surf); g.lineTo(cx,surf-44*u); g.lineTo(cx+sw,surf); g.stroke(); circle(g,cx,surf-44*u,5*u,'#3a2a10'); g.strokeStyle='#d8cfb8'; g.lineWidth=1; const bky=surf+((Math.sin(t*0.5)+1)/2)*(bottom-surf-60*u); g.beginPath(); g.moveTo(cx+4*u,surf-44*u); g.lineTo(cx+4*u,bky); g.stroke(); g.fillStyle='#6b4a2b'; g.fillRect(cx,bky,8*u,8*u);
      g.fillStyle='#8b5a2b'; g.fillRect(w*0.2,surf-34*u,4*u,30*u); g.fillStyle='#d2a679'; g.fillRect(w*0.2-26*u,surf-52*u,56*u,20*u); g.fillStyle='#3a2410'; g.font='bold '+Math.round(9*u)+'px system-ui'; g.textAlign='center'; g.fillText('DIG HERE',w*0.2+2*u,surf-38*u);
      const pr=panelRect(cv); if(pr){ g.strokeStyle='#c8b48a'; g.lineWidth=2.5*u; for(const fx of [0.15,0.85]){ const ax=pr.x+pr.w*fx; g.beginPath(); g.moveTo(ax,pr.y+6); g.lineTo(ax+(fx<0.5?-1:1)*20*u,surf-8*u); g.stroke(); g.fillStyle='#6b4a2b'; g.fillRect(ax+(fx<0.5?-1:1)*20*u-3*u,surf-22*u,6*u,18*u); } }
      for(const d of dirt){ d.x+=d.vx*dt; d.y+=d.vy*dt; d.vy+=500*dt; d.l-=dt; g.fillStyle=d.c; g.fillRect(d.x,d.y,d.s,d.s); } dirt=dirt.filter(d=>d.l>0);
      flashOverlay(g,w,h,flash,fcol);
    });
    function value(q){ return Math.round(Math.pow(q,1.6)*25000000/1000)*1000; }
    function best(q){ const n=Math.floor(q*items.length); if(n<1) return 'Just dirt…'; if(q>0.85) return NAMES.chest; let b='coin'; for(let k=0;k<n;k++) if(ORDER.indexOf(items[k].ty)>ORDER.indexOf(b)) b=items[k].ty; return NAMES[b]; }
    return { stop,
      stats(){ return [{l:'Depth',v:(p*120).toFixed(1)+' m'},{l:'Treasure',v:'£'+fmt(value(p))},{l:'Items',v:String(Math.floor(p*items.length))},{l:'Best find',v:best(p)}]; },
      award(s,total){ target=clamp(total/10000,0,1); flash=s>=50?0.8:0.25; fcol=s>=50?'#ffd700':COL[s];
        const {w,h}=fit(cv); const bx=w*KX(cv)*0.42, by=h*0.27+target*(h*0.8-h*0.17); for(let i=0;i<25+s/2;i++) dirt.push({x:bx,y:by-10,vx:rand(-220,220),vy:rand(-420,-150),l:1.4,s:rand(2,5),c:Math.random()<s/120?'#ffd700':'#6b4a2b'});
        const b=best(target); if(b!==lastFind){ lastFind=b; return 'Found: '+b+'!'; } return null; },
      headline(){ return '£'+fmt(value(target))+' of treasure at '+(target*120).toFixed(1)+' m'; }, era(){ return 0; } };
  }

  window.Visuals = { create(subj, cv){ return ({physics:Physics,maths:Maths,economics:Economics})[subj](cv); } };

  /* Homepage: light lavender ombre, soft clouds, subtle purple cogs */
  window.HomeBG = function(cv){ const g=cv.getContext('2d'); let gears=[], lw=0, lh=0; const R0=seeded(9);
    // depth layers: far clouds (small, faint, slow) -> gears -> near clouds; all parallax with the pointer
    const far=Array.from({length:7},()=>({x:R0(),y:0.08+R0()*0.5,s:0.45+R0()*0.4,v:0.002+R0()*0.003}));
    const near=Array.from({length:4},()=>({x:R0(),y:0.15+R0()*0.55,s:0.9+R0()*0.6,v:0.006+R0()*0.006}));
    const sparks=Array.from({length:40},()=>({x:R0(),y:R0(),p:R0()*TAU,r:0.6+R0()*1.2}));
    let mx=0,my=0,px=0,py=0; addEventListener('pointermove',e=>{ mx=e.clientX/innerWidth-0.5; my=e.clientY/innerHeight-0.5; });
    const SH=['#8a6acb','#a184d8','#7a5cc0','#b9a0e4','#9576d1'];
    function gearPath(r,n,depth){ g.beginPath(); const N=n*4; for(let i=0;i<=N;i++){ const a=i/N*TAU, k=i%4, rr=(k===1||k===2)?r+depth:r-depth*0.1; i?g.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):g.moveTo(Math.cos(a)*rr,Math.sin(a)*rr); } g.closePath(); }
    function build(w,h){ const S=Math.min(w,h); gears=[];
      [[0,0,0.28,1],[w,0,0.22,-1],[0,h,0.24,-1],[w,h,0.3,1],[w*0.5,h+S*0.1,0.18,1],[-S*0.02,h*0.5,0.13,1],[w+S*0.02,h*0.45,0.15,-1]].forEach(([x,y,r,dir],i)=>{
        const rr=S*r, n=Math.round(rr/(S*0.022)); gears.push({x,y,r:rr,n,w:0.05*dir,ph:0,c:SH[i%5]});
        const r2=rr*0.45, n2=Math.max(8,Math.round(n*0.45)); const a=Math.atan2(h/2-y,w/2-x)+(dir>0?0.55:-0.55), d=rr+r2+S*0.004;
        gears.push({x:x+Math.cos(a)*d,y:y+Math.sin(a)*d,r:r2,n:n2,w:-0.05*dir*n/n2,ph:Math.PI/n2+a*(1+n/n2),c:SH[(i+2)%5]}); }); }
    const PUFFS=[[-1.25,0.2,0.42],[-0.85,-0.05,0.58],[-0.35,-0.38,0.72],[0.2,-0.5,0.8],[0.7,-0.28,0.66],[1.15,0.05,0.5],[1.45,0.25,0.36],[-0.5,0.22,0.6],[0.3,0.2,0.68],[0.95,0.25,0.55]];
    function cloud(x,y,s,al=0.92){ g.save(); g.globalAlpha=al;
      g.fillStyle='rgba(120,90,180,0.10)'; g.beginPath(); g.ellipse(x+0.1*s,y+0.62*s,1.6*s,0.16*s,0,0,TAU); g.fill();
      for(const [dx,dy,r] of PUFFS){ const px=x+dx*s, py=y+dy*s, rr=r*s; const gr=g.createRadialGradient(px-rr*0.3,py-rr*0.45,rr*0.1,px,py,rr); gr.addColorStop(0,'#ffffff'); gr.addColorStop(0.65,'#fbf8ff'); gr.addColorStop(1,'#e6dcf6'); g.fillStyle=gr; g.beginPath(); g.arc(px,py,rr,0,TAU); g.fill(); }
      g.fillStyle='#ffffff'; g.beginPath(); g.ellipse(x+0.1*s,y+0.3*s,1.45*s,0.3*s,0,0,TAU); g.fill();
      g.globalAlpha=0.7; for(const [dx,dy,r] of PUFFS.slice(1,6)){ circle(g,x+(dx-0.15*r)*s,y+(dy-0.35*r)*s,r*s*0.35,'#ffffff'); }
      g.restore(); }
    return loop((dt,t)=>{ const {w,h}=fit(cv); if(w!==lw||h!==lh){ lw=w; lh=h; build(w,h); }
      px+=(mx-px)*Math.min(1,dt*3); py+=(my-py)*Math.min(1,dt*3); const S=Math.min(w,h), P=(k)=>[-px*k*40,-py*k*28];
      g.fillStyle=vgrad(g,0,h,['#9d7fd8','#b298e2','#c6b1ec','#d9c9f4','#ebe1fa']); g.fillRect(0,0,w,h);
      // soft light behind the title: the focal point
      glow(g,w*0.5,h*0.2,Math.max(w,h)*0.45,'rgba(255,248,255,0.55)');
      g.save(); g.translate(w*0.5,h*0.2); g.rotate(t*0.02); g.globalAlpha=0.07; g.fillStyle='#fff';
      for(let i=0;i<12;i++){ g.rotate(TAU/12); g.beginPath(); g.moveTo(0,0); g.lineTo(Math.max(w,h),-S*0.06); g.lineTo(Math.max(w,h),S*0.06); g.closePath(); g.fill(); } g.restore();
      let [ox,oy]=P(0.25); for(const c of far){ c.x=(c.x+c.v*dt)%1.3; cloud(c.x*w*1.3-w*0.2+ox,c.y*h+oy,c.s*S*0.06,0.55); }
      [ox,oy]=P(0.5); g.save(); g.translate(ox,oy);
      for(const gr of gears){ g.save(); g.translate(gr.x,gr.y); g.rotate(gr.ph+gr.w*t); g.globalAlpha=0.45; gearPath(gr.r,gr.n,gr.r*0.1); g.fillStyle=gr.c; g.fill();
        g.fillStyle='rgba(255,255,255,0.35)'; for(let s=0;s<6;s++){ const sa=s/6*TAU; g.beginPath(); g.arc(0,0,gr.r*0.68,sa+0.2,sa+TAU/6-0.2); g.arc(0,0,gr.r*0.32,sa+TAU/6-0.2,sa+0.2,true); g.closePath(); g.fill(); }
        circle(g,0,0,gr.r*0.12,'rgba(255,255,255,0.6)'); g.restore(); } g.restore(); g.globalAlpha=1;
      for(const s of sparks){ const a=Math.max(0,Math.sin(t*1.3+s.p)); if(a<0.05) continue; g.globalAlpha=a*0.8; circle(g,s.x*w,s.y*h*0.7,s.r*(0.6+a*0.6),'#ffffff'); } g.globalAlpha=1;
      [ox,oy]=P(1); for(const c of near){ c.x=(c.x+c.v*dt)%1.4; cloud(c.x*w*1.4-w*0.25+ox,c.y*h+oy,c.s*S*0.07,0.85); }
      // cloud bank along the bottom so the subject cogs float above a soft floor
      [ox,oy]=P(1.4); for(let i=-1;i<=8;i++){ const cx=(i/7)*w+((t*6)%(w/7))+ox, cy=h*0.97+Math.sin(i*1.7)*S*0.025+oy; cloud(cx,cy,S*(0.09+0.02*Math.sin(i*2.3)),1); }
      // gentle vignette
      const vg=g.createRadialGradient(w/2,h*0.45,S*0.35,w/2,h*0.5,Math.max(w,h)*0.8); vg.addColorStop(0,'rgba(60,30,110,0)'); vg.addColorStop(1,'rgba(60,30,110,0.22)'); g.fillStyle=vg; g.fillRect(0,0,w,h); }); };

  /* "coggle" written in small white gears */
  window.GearTitle = function(cv){ const g=cv.getContext('2d'); let pts=[], lw=0, sprite=null, step=10;
    function build(w,h){ const off=document.createElement('canvas'); off.width=w; off.height=h; const o=off.getContext('2d');
      let fs=h*0.95; o.font='900 '+fs+'px "Arial Rounded MT Bold","Nunito","Segoe UI",system-ui,sans-serif'; const tw=o.measureText('coggle').width; if(tw>w*0.96){ fs*=w*0.96/tw; o.font='900 '+fs+'px "Arial Rounded MT Bold","Nunito","Segoe UI",system-ui,sans-serif'; }
      o.textAlign='center'; o.textBaseline='middle'; o.fillStyle='#000'; o.fillText('coggle',w/2,h*0.52);
      step=Math.max(6,Math.round(fs/13)); const d=o.getImageData(0,0,w,h).data; pts=[];
      for(let y=step/2;y<h;y+=step) for(let x=step/2;x<w;x+=step){ if(d[(Math.floor(y)*w+Math.floor(x))*4+3]>120) pts.push({x,y,dir:((Math.round(x/step)+Math.round(y/step))%2?1:-1),ph:Math.random()*TAU,b:Math.random()}); }
      const r=step*0.5; sprite=document.createElement('canvas'); sprite.width=sprite.height=Math.ceil(r*2+4); const s=sprite.getContext('2d'); s.translate(sprite.width/2,sprite.height/2);
      s.beginPath(); const n=8, N=n*4; for(let i=0;i<=N;i++){ const a=i/N*TAU, k=i%4, rr=(k===1||k===2)?r:r*0.72; i?s.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):s.moveTo(Math.cos(a)*rr,Math.sin(a)*rr); } s.closePath(); s.fillStyle='#8b6cc9'; s.fill(); s.globalCompositeOperation='destination-out'; s.beginPath(); s.arc(0,0,r*0.25,0,TAU); s.fill(); }
    return loop((dt,t)=>{ const {w,h}=fit(cv); if(w!==lw){ lw=w; build(w,h); } g.clearRect(0,0,w,h);
      g.shadowColor='rgba(110,70,170,0.45)'; g.shadowBlur=step*0.6; const half=sprite.width/2;
      for(const p of pts){ const pulse=1+0.08*Math.sin(t*3+p.x*0.02); g.save(); g.translate(p.x,p.y); g.rotate(p.ph+p.dir*t*1.2); g.scale(pulse,pulse); g.globalAlpha=0.85+0.15*p.b; g.drawImage(sprite,-half,-half); g.restore(); }
      g.shadowBlur=0; g.globalAlpha=1; }); };
})();
