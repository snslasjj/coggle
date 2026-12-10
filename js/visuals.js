/* COGGLE scenes — one shared look for every subject.
   Every subject page uses the same purple-to-peach sky and the COGGLE cog. Only four things change per subject:
   its colour, a background motif, a progress visual (driven by the running total, p = total / 10000, in five
   stages named after the subject's tiers) and a special effect for rare (perfect 100) answers.
   The subject's cog sits in the corner and spins faster as the answer streak grows.
   Scene API: create(subj, cv) -> {stop, stats(), award(score,total) -> milestone|null, headline(), era(), streak(n)} */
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
  function vgrad(g,y0,y1,stops){ const s=g.createLinearGradient(0,y0,0,y1); stops.forEach((c,i)=>s.addColorStop(i/(stops.length-1),c)); return s; }
  function glow(g,x,y,r,col){ if(!(r>0)) return; const gr=g.createRadialGradient(x,y,0,x,y,r); gr.addColorStop(0,col); gr.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=gr; g.beginPath(); g.arc(x,y,r,0,TAU); g.fill(); }
  function circle(g,x,y,r,f){ g.fillStyle=f; g.beginPath(); g.arc(x,y,Math.max(0,r),0,TAU); g.fill(); }
  function ring(g,x,y,r,col,lw){ g.strokeStyle=col; g.lineWidth=lw; g.beginPath(); g.arc(x,y,Math.max(0,r),0,TAU); g.stroke(); }
  function seg(g,x1,y1,x2,y2){ g.beginPath(); g.moveTo(x1,y1); g.lineTo(x2,y2); g.stroke(); }
  function flashOverlay(g,w,h,f,col){ if(f>0){ g.globalAlpha=f*0.3; g.fillStyle=col; g.fillRect(0,0,w,h); g.globalAlpha=1; } }
  const ca=(hex,a)=>{ const n=parseInt(hex.slice(1),16); return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+a+')'; };
  // rectangle of the in-scene console, in canvas pixels (null when the console sits below the scene)
  function panelRect(cv){ const el=document.getElementById('console'); if(!el||!el.offsetParent) return null; if(getComputedStyle(el).position!=='absolute') return null;
    const a=el.getBoundingClientRect(), b=cv.getBoundingClientRect(), d=cv.width/(b.width||1); return {x:(a.left-b.left)*d,y:(a.top-b.top)*d,w:a.width*d,h:a.height*d}; }
  const an=w=>(/^[AEIOU]/.test(w)?'an ':'a ')+w;
  const COL={5:'#94a3b8',10:'#4ade80',20:'#fb923c',50:'#e879f9',100:'#fde047'};

  /* ---------- shared look: the sky and the cog ---------- */
  const SKY=[[0,'#24153f'],[0.36,'#4f2f78'],[0.66,'#a2608f'],[0.88,'#f0a184'],[1,'#ffcca0']];
  function sky(g,w,h){ const s=g.createLinearGradient(0,0,0,h); SKY.forEach(([o,c])=>s.addColorStop(o,c)); g.fillStyle=s; g.fillRect(0,0,w,h); }
  // the COGGLE cog (same shape as the logo): 8 square teeth round a disc, with a see-through hole
  function cogPath(g,x,y,r,rot,hole){ g.beginPath();
    for(let i=0;i<8;i++){ const a=rot+i*TAU/8, dx=Math.cos(a), dy=Math.sin(a), nx=-dy, ny=dx, hw=r*0.17;
      const P=[[0.5,-1],[1,-1],[1,1],[0.5,1]].map(([k,s])=>[x+dx*r*k+nx*hw*s, y+dy*r*k+ny*hw*s]);
      g.moveTo(P[0][0],P[0][1]); for(let j=1;j<4;j++) g.lineTo(P[j][0],P[j][1]); g.closePath(); }
    g.moveTo(x+r*0.75,y); g.arc(x,y,r*0.75,0,TAU);
    if(hole!==false){ g.moveTo(x+r*0.31,y); g.arc(x,y,r*0.31,0,TAU,true); } }
  function cog(g,x,y,r,rot,col,hole){ cogPath(g,x,y,r,rot,hole); g.fillStyle=col; g.fill(); }

  // tiny particle system shared by every subject
  function Parts(){ let list=[];
    return { add(p){ list.push(Object.assign({x:0,y:0,vx:0,vy:0,g:0,drag:0,rot:0,vr:0,delay:0,life:1},p,{max:p.life||1})); },
      step(g,dt){ for(const p of list){ if(p.delay>0){ p.delay-=dt; continue; }
          p.vx*=1-Math.min(1,p.drag*dt); p.vy*=1-Math.min(1,p.drag*dt); p.vy+=p.g*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.rot+=p.vr*dt; p.life-=dt;
          if(p.life>0){ g.globalAlpha=clamp(p.life/p.max*2.2,0,1); p.draw(g,p); } }
        g.globalAlpha=1; list=list.filter(p=>p.life>0); },
      get n(){ return list.length; } }; }

  function T(E,s,x,y,size,col,align,weight,family){ const g=E.g; g.font=(weight||'700')+' '+Math.round(Math.max(10*E.d,size))+'px '+(family||'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif');
    g.fillStyle=col; g.textAlign=align||'center'; g.textBaseline='middle'; g.fillText(s,x,y); }
  const spark=(g,p)=>circle(g,p.x,p.y,p.s,p.c);

  /* ============================ SUBJECT THEMES ============================ */
  const THEMES = {

  /* ---------- Maths (yellow): floating symbols · a number line you climb · rare: π digits spill out ---------- */
  maths:{ color:'#facc15', abbr:'Ma', game:'The Number Line', tiers:['Integer','Rational','Irrational','Transcendental','Imaginary'],
    mile:t=>'Climbed to the '+(t==='Rational'?'Rationals':t==='Irrational'?'Irrationals':t==='Integer'?'Integers':t+' numbers')+'!',
    headline:(E,t)=>'the '+t+' numbers ('+Math.round(E.p*100)+'% up the line)',
    make(E){ const g=E.g, R=E.R, SY=['+','−','×','÷','=','π','√','∑','∞','∫','%','θ','≠','≈','∆','φ','x²','∂'];
      const syms=Array.from({length:30},()=>({x:R(),y:R(),s:14+R()*26,c:SY[Math.floor(R()*SY.length)],v:0.012+R()*0.025,r:(R()-0.5)*0.6,vr:(R()-0.5)*0.4,ph:R()*TAU}));
      const NUMS=['1  2  3','½  ¾','√2','π  e','i'], PI='3.14159265358979323846264338327950288419716939937510582097494459';
      return {
        motif(){ for(const s of syms){ s.y-=s.v*E.dt; if(s.y<-0.08){ s.y=1.08; s.x=R(); } s.r+=s.vr*E.dt;
            g.save(); g.translate(s.x*E.w+Math.sin(E.t*0.4+s.ph)*10*E.u, s.y*E.h); g.rotate(s.r); g.globalAlpha=0.2;
            T(E,s.c,0,0,s.s*E.u,s.c==='π'?E.col:'#fff4d6','center','700','Georgia,"Times New Roman",serif'); g.restore(); }
          g.globalAlpha=1; },
        progress(){ const {h,u,cx,p,t}=E, yb=h*0.86, yt=h*0.12, ym=lerp(yb,yt,p); g.lineCap='round';
          g.strokeStyle='rgba(255,255,255,0.3)'; g.lineWidth=7*u; seg(g,cx,yb,cx,yt);
          g.strokeStyle=E.col; seg(g,cx,yb,cx,ym);
          g.lineWidth=2.2*u; for(let k=0;k<=25;k++){ const y=lerp(yb,yt,k/25), L=(k%5===0?17:8)*u; g.strokeStyle=k/25<=p+1e-6?E.col:'rgba(255,255,255,0.45)'; seg(g,cx-L,y,cx+L,y); }
          for(let k=0;k<5;k++){ const y=lerp(yb,yt,(k+0.5)/5), on=p>=k/5-1e-6;
            T(E,NUMS[k],cx-28*u,y,21*u,on?'#ffffff':'rgba(255,255,255,0.45)','right','700','Georgia,"Times New Roman",serif');
            T(E,E.tiers[k],cx+28*u,y,13*u,on?E.col:'rgba(255,255,255,0.5)','left','800'); }
          g.lineCap='butt'; E.ax=cx; E.ay=ym;
          glow(g,cx,ym,44*u,ca(E.col,0.5)); cog(g,cx,ym,16*u,t*1.6,E.col); },
        rare(){ for(let i=0;i<PI.length;i++){ const ch=PI[i], side=i%2?1:-1;
            E.parts.add({x:E.ax,y:E.ay,vx:side*rand(40,230)*E.u,vy:rand(-300,-120)*E.u,g:380*E.u,life:2.6,delay:i*0.03,vr:rand(-2,2),
              draw:(g,q)=>{ g.save(); g.translate(q.x,q.y); g.rotate(q.rot*0.3); T(E,ch,0,0,24*E.u,i%3?'#fff8dc':E.col,'center','800','Georgia,"Times New Roman",serif'); g.restore(); }}); }
          E.parts.add({x:E.ax,y:E.ay-30*E.u,vy:-40*E.u,life:1.6,draw:(g,q)=>T(E,'π',q.x,q.y,70*E.u*(1.4-q.life/q.max*0.4),E.col,'center','900','Georgia,serif')}); },
        metric:()=>({l:'Climbed',v:Math.round(E.p*100)+'% of the line'}) }; } },

  /* ---------- Physics (pink): nebula + orbit rings · a star that evolves · rare: a particle zips round the orbit ---------- */
  physics:{ color:'#ff6fb5', abbr:'Ph', game:'Life of a Star', tiers:['Nebula','Main Sequence','Red Giant','Supernova','Black Hole'],
    mile:t=>t==='Main Sequence'?'Your star joined the Main Sequence!':t==='Supernova'?'Your star went Supernova!':t==='Black Hole'?'Your star collapsed into a Black Hole!':'Your star is now '+an(t)+'!',
    headline:(E,t)=>(t==='Main Sequence'?'a Main Sequence star':an(t))+' ('+(E.p*13.8).toFixed(1)+' bn years old)',
    make(E){ const g=E.g, R=E.R;
      const stars=Array.from({length:90},()=>({x:R(),y:R()*0.75,r:0.6+R()*1.5,ph:R()*TAU}));
      const gas=Array.from({length:80},()=>({a:R()*TAU,r:0.25+R()*0.75,s:2+R()*5,sp:0.15+R()*0.5}));
      const debris=Array.from({length:28},()=>({a:R()*TAU,s:0.7+R()*0.6}));
      let zip=0, trail=[];
      const RR=()=>Math.min(E.W,E.h)*0.13, orbit=k=>{ const rx=RR()*(1.75+k*0.6); return {rx,ry:rx*0.32}; }, TILT=-0.22;
      function onOrbit(k,a){ const o=orbit(k), x=Math.cos(a)*o.rx, y=Math.sin(a)*o.ry; return [E.cx+x*Math.cos(TILT)-y*Math.sin(TILT), E.cy+x*Math.sin(TILT)+y*Math.cos(TILT)]; }
      function star(st,fr){ const {cx,cy,t}=E, R0=RR();
        if(st===0){ const rad=R0*(1.9-fr*0.9); glow(g,cx,cy,rad*1.3,'rgba(255,140,200,0.35)');
          for(const q of gas){ const a=q.a+t*q.sp, r=q.r*rad; circle(g,cx+Math.cos(a)*r,cy+Math.sin(a)*r*0.75,q.s*E.u,'rgba(255,200,230,0.45)'); }
          glow(g,cx,cy,R0*(0.25+fr*0.45),'rgba(255,245,250,0.9)'); }
        if(st===1){ const r=R0*0.5*(1+0.03*Math.sin(t*2)); glow(g,cx,cy,r*3.4,'rgba(255,230,150,0.55)');
          const gr=g.createRadialGradient(cx-r*0.3,cy-r*0.3,r*0.1,cx,cy,r); gr.addColorStop(0,'#ffffff'); gr.addColorStop(0.5,'#fff1a8'); gr.addColorStop(1,'#ffb84d'); circle(g,cx,cy,r,gr); }
        if(st===2){ const r=R0*(0.6+fr*0.6)*(1+0.02*Math.sin(t*1.3)); glow(g,cx,cy,r*2.3,'rgba(255,110,80,0.45)');
          const gr=g.createRadialGradient(cx-r*0.25,cy-r*0.25,r*0.1,cx,cy,r); gr.addColorStop(0,'#ffd8a8'); gr.addColorStop(0.55,'#ff7043'); gr.addColorStop(1,'#b3261e'); circle(g,cx,cy,r,gr); }
        if(st===3){ const sh=R0*(0.9+fr*1.5); glow(g,cx,cy,sh*1.4,'rgba(255,120,190,0.35)');
          ring(g,cx,cy,sh,'rgba(255,200,230,0.85)',8*E.u); ring(g,cx,cy,sh*0.8,'rgba(255,111,181,0.6)',4*E.u);
          for(const d of debris){ const r=sh*d.s; circle(g,cx+Math.cos(d.a)*r,cy+Math.sin(d.a)*r,2.5*E.u,'#ffe1f0'); }
          g.strokeStyle='rgba(255,255,255,0.55)'; g.lineWidth=2*E.u; for(let k=0;k<12;k++){ const a=k/12*TAU+t*0.2, l=R0*(0.5+0.25*Math.sin(t*6+k)); seg(g,cx,cy,cx+Math.cos(a)*l,cy+Math.sin(a)*l); }
          glow(g,cx,cy,R0*0.6,'rgba(255,255,255,0.95)'); }
        if(st===4){ const rr=R0*0.42, disk=(front)=>{ for(let k=0;k<6;k++){ const rx=R0*(0.62+k*0.13), ry=rx*0.28;
              g.strokeStyle=k<2?'rgba(255,230,190,0.9)':k<4?'rgba(255,140,90,0.75)':'rgba(255,111,181,0.5)'; g.lineWidth=(6-k*0.6)*E.u;
              g.beginPath(); g.ellipse(cx,cy,rx,ry,TILT,front?0:Math.PI,front?Math.PI:TAU); g.stroke(); } };
          glow(g,cx,cy,R0*1.6,'rgba(255,150,120,0.3)'); disk(false); circle(g,cx,cy,rr,'#05020a'); ring(g,cx,cy,rr*1.04,'rgba(255,215,180,0.9)',2.5*E.u); disk(true);
          g.fillStyle='rgba(255,240,220,0.9)'; for(let k=0;k<5;k++){ const a=t*2.2+k*1.25, p2=[cx+Math.cos(a)*R0*0.8, cy+Math.sin(a)*R0*0.8*0.28]; circle(g,p2[0],p2[1],1.8*E.u,'#fff'); } } }
      return {
        motif(){ const {w,h,u,t}=E;
          for(const s of stars){ g.globalAlpha=0.25+0.5*Math.abs(Math.sin(t*1.5+s.ph)); circle(g,s.x*w,s.y*h,s.r*E.d,'#fff'); } g.globalAlpha=1;
          glow(g,E.W*(0.2+0.03*Math.sin(t*0.05)),h*0.3,Math.max(E.W,h)*0.4,'rgba(255,111,181,0.22)');
          glow(g,E.W*(0.78+0.03*Math.cos(t*0.04)),h*0.22,Math.max(E.W,h)*0.35,'rgba(160,110,255,0.22)');
          glow(g,E.W*0.55,h*(0.8+0.02*Math.sin(t*0.07)),Math.max(E.W,h)*0.35,'rgba(255,170,210,0.18)');
          for(let k=0;k<3;k++){ const o=orbit(k); g.strokeStyle='rgba(255,255,255,0.2)'; g.lineWidth=1.6*u; g.beginPath(); g.ellipse(E.cx,E.cy,o.rx,o.ry,TILT,0,TAU); g.stroke();
            const [px,py]=onOrbit(k,t*0.35/(k+1)+k*2); circle(g,px,py,(4+k*1.5)*u,['#ffd1e8','#c9b6ff','#ffe0b8'][k]); } },
        progress(){ const k=E.stage>0?clamp(E.frac/0.12,0,1):1;
          if(k<1){ g.globalAlpha=1-k; star(E.stage-1,1); } g.globalAlpha=k; star(E.stage,E.frac); g.globalAlpha=1; E.ax=E.cx; E.ay=E.cy; },
        over(){ if(zip<=0) return; zip-=E.dt; const a=(2.8-zip)*7.5, [x,y]=onOrbit(1,a); trail.push([x,y]); if(trail.length>28) trail.shift();
          trail.forEach(([tx,ty],i)=>circle(g,tx,ty,(1+i/trail.length*5)*E.u,'rgba(255,200,230,'+(i/trail.length*0.8)+')'));
          glow(g,x,y,26*E.u,'rgba(255,255,255,0.9)'); circle(g,x,y,5*E.u,'#fff'); if(zip<=0) trail=[]; },
        rare(){ zip=2.8; trail=[]; },
        metric:()=>({l:'Star age',v:(E.p*13.8).toFixed(1)+' bn yrs'}) }; } },

  /* ---------- Economics (orange): stock ticker · a rising share-price chart · rare: shower of coins ---------- */
  economics:{ color:'#fb923c', abbr:'Ec', game:'The Share Price', tiers:['Price Taker','Market Maker','Oligopolist','Monopolist','Black Swan'],
    mile:t=>'Share price surge — you\'re now '+an(t)+'!',
    headline:(E,t)=>'a share price of £'+E.sub.price(),
    make(E){ const g=E.g, R=E.R, NAMES=['COG','GEAR','SPRK','BOLT','AXLE','LEVR','PULY','RIVT','CRNK','SPKE','FLYW','BRNG'];
      const tick=NAMES.map(n=>{ const up=R()<0.65; return {s:n+' '+(up?'▲':'▼')+(R()*4+0.1).toFixed(2)+'%',c:up?'#86efac':'#fda4af'}; });
      let off=0, mx=130; const pts=[100], price=q=>100*Math.pow(10,q);
      return {
        price:()=>fmt(pts[pts.length-1],2),
        motif(){ const {w,d}=E, th=Math.round(26*d); E.top=th; off-=E.dt*60*d;
          g.fillStyle='rgba(24,12,44,0.62)'; g.fillRect(0,0,w,th); g.fillStyle=ca(E.col,0.8); g.fillRect(0,th-2*d,w,2*d);
          g.font='700 '+Math.round(12*d)+'px ui-monospace,Menlo,Consolas,monospace'; g.textBaseline='middle'; g.textAlign='left';
          const widths=tick.map(x=>g.measureText(x.s+'    ').width), total=widths.reduce((a,b)=>a+b,0); if(off<-total) off+=total;
          for(let x0=off;x0<w;x0+=total){ let x=x0; tick.forEach((k,i)=>{ if(x<w && x+widths[i]>0){ g.fillStyle=k.c; g.fillText(k.s,x,th/2); } x+=widths[i]; }); } },
        progress(){ const {h,u,t}=E, x0=E.W*0.12, x1=E.W*0.9, y0=E.top+h*0.12, y1=h*0.8, n=Math.max(12,pts.length);
          mx=ease(mx,Math.max(...pts)*1.2,2,E.dt);
          const X=i=>x0+(x1-x0)*i/(n-1), Y=v=>y1-(y1-y0)*v/mx;
          g.strokeStyle='rgba(255,255,255,0.14)'; g.lineWidth=1.2*u; for(let k=0;k<=4;k++){ const y=lerp(y1,y0,k/4); seg(g,x0,y,x1,y); T(E,'£'+fmt(mx*k/4),x1+6*u,y,10*u,'rgba(255,255,255,0.55)','left','600'); }
          g.strokeStyle='rgba(255,255,255,0.5)'; g.lineWidth=2*u; seg(g,x0,y0,x0,y1); seg(g,x0,y1,x1,y1);
          const live=i=>pts[i]*(i===pts.length-1?1+0.006*Math.sin(t*3)+0.003*Math.sin(t*7.3):1);
          g.beginPath(); g.moveTo(X(0),y1); pts.forEach((v,i)=>g.lineTo(X(i),Y(live(i)))); g.lineTo(X(pts.length-1),y1); g.closePath(); g.fillStyle=vgrad(g,y0,y1,[ca(E.col,0.5),ca(E.col,0.04)]); g.fill();
          g.beginPath(); pts.forEach((v,i)=>i?g.lineTo(X(i),Y(live(i))):g.moveTo(X(i),Y(live(i)))); g.strokeStyle=E.col; g.lineWidth=3.5*u; g.lineJoin='round'; g.stroke();
          const lx=X(pts.length-1), ly=Y(live(pts.length-1)); E.ax=lx; E.ay=ly; glow(g,lx,ly,22*u,ca(E.col,0.7)); circle(g,lx,ly,5*u,'#fff');
          const lab='£'+fmt(live(pts.length-1),2); g.font='800 '+Math.round(Math.max(10*E.d,15*u))+'px system-ui,sans-serif'; const lw=g.measureText(lab).width+14*u, bx=clamp(lx-lw/2,x0,x1-lw);
          g.fillStyle='rgba(24,12,44,0.75)'; g.fillRect(bx,ly-36*u,lw,24*u); T(E,lab,bx+lw/2,ly-24*u,15*u,'#fff','center','800'); },
        award(s,q){ const last=pts[pts.length-1], tgt=Math.max(last*1.002,price(q))*(1+rand(-0.01,0.02));
          pts.push(lerp(last,tgt,0.35)*(s<20?rand(0.9,0.96):rand(0.97,1.03)), lerp(last,tgt,0.7)*rand(0.97,1.03), tgt); while(pts.length>90) pts.shift(); },
        rare(){ for(let i=0;i<54;i++) E.parts.add({x:rand(0,E.W),y:-20*E.u-rand(0,E.h*0.3),vx:rand(-30,30)*E.u,vy:rand(60,200)*E.u,g:520*E.u,life:2.8,vr:rand(5,11),s:rand(7,12)*E.u,
            draw:(g,q)=>{ const sx=Math.abs(Math.cos(q.rot))*q.s+1; g.fillStyle='#b7791f'; g.beginPath(); g.ellipse(q.x,q.y+q.s*0.18,sx,q.s,0,0,TAU); g.fill(); g.fillStyle='#ffd34d'; g.beginPath(); g.ellipse(q.x,q.y,sx,q.s,0,0,TAU); g.fill();
              if(sx>q.s*0.5) T(E,'£',q.x,q.y,q.s*1.1,'#b7791f','center','900'); }}); },
        metric:()=>({l:'Share price',v:'£'+fmt(pts[pts.length-1],2)}) }; } },

  /* ---------- English Literature (crimson): drifting pages · a book filling with ink · rare: words fly off like birds ---------- */
  englit:{ color:'#e0294f', abbr:'Li', game:'The Ink Book', tiers:['Footnote','Verse','Chapter','Classic','Canon'],
    mile:t=>'The ink rises — your book is now '+an(t)+'!',
    headline:(E,t)=>an(t)+' — '+Math.round(E.p*100)+'% inked',
    make(E){ const g=E.g, R=E.R, LINES=13;
      const pages=Array.from({length:12},()=>({x:R(),y:R(),r:R()*TAU,vr:(R()-0.5)*0.5,vx:0.008+R()*0.012,vy:-0.004-R()*0.01,s:0.7+R()*0.6}));
      const segs=Array.from({length:LINES*2},(_,i)=>{ const out=[]; let x=0; const end=(i%LINES===LINES-1)?0.55:0.92+R()*0.08; while(x<end){ const l=0.06+R()*0.16; out.push([x,Math.min(end,x+l)]); x+=l+0.035; } return out; });
      const WORDS=['dream','sorrow','light','raven','hope','storm','rose','night','soul','tempest','love','ghost','wild','grace'];
      let geo=null;
      function pen(){ const f=E.p*LINES*2, i=Math.min(LINES*2-1,Math.floor(f)), lf=E.p>=1?1:f-i; return line(i,lf); }
      function line(i,lf){ const {bx,by,pw,ph}=geo, page=i<LINES?0:1, row=i%LINES, y=by+ph*0.12+row*(ph*0.78/(LINES-1)), xs=page?bx+pw*0.09:bx-pw*0.91, wid=pw*0.82; return {y,xs,wid,x:xs+lf*wid}; }
      return {
        motif(){ const {w,h,u,dt}=E;
          for(const pg of pages){ pg.x+=pg.vx*dt; pg.y+=pg.vy*dt; pg.r+=pg.vr*dt; if(pg.x>1.1) pg.x=-0.1; if(pg.y<-0.1) pg.y=1.1;
            const pw=34*u*pg.s, ph=44*u*pg.s; g.save(); g.translate(pg.x*w,pg.y*h); g.rotate(pg.r); g.fillStyle='rgba(255,246,232,0.17)'; g.fillRect(-pw/2,-ph/2,pw,ph);
            g.strokeStyle='rgba(120,30,50,0.2)'; g.lineWidth=1.2*u; for(let k=0;k<5;k++){ const y=-ph*0.3+k*ph*0.15; seg(g,-pw*0.35,y,pw*(k===4?0.05:0.35),y); } g.restore(); } },
        progress(){ const {h,u,cx,cy,p,t}=E, pw=Math.min(E.W*0.36,h*0.46), ph=pw*1.22, bx=cx, by=cy-ph/2; geo={bx,by,pw,ph};
          g.fillStyle='rgba(0,0,0,0.25)'; g.fillRect(bx-pw-14*u,by-6*u,pw*2+28*u,ph+22*u);
          g.fillStyle=E.col; g.fillRect(bx-pw-12*u,by-10*u,pw*2+24*u,ph+20*u); g.fillStyle='rgba(0,0,0,0.25)'; g.fillRect(bx-4*u,by-10*u,8*u,ph+20*u);
          g.fillStyle='#fbf3e4'; g.fillRect(bx-pw,by,pw,ph); g.fillStyle='#f6ead4'; g.fillRect(bx,by,pw,ph);
          const sg=g.createLinearGradient(bx-24*u,0,bx+24*u,0); sg.addColorStop(0,'rgba(0,0,0,0)'); sg.addColorStop(0.5,'rgba(80,30,40,0.25)'); sg.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=sg; g.fillRect(bx-24*u,by,48*u,ph);
          const filled=p*LINES*2; g.lineCap='round';
          for(let i=0;i<LINES*2;i++){ const L=line(i,0), lf=clamp(filled-i,0,1);
            g.strokeStyle='rgba(60,30,60,0.08)'; g.lineWidth=1*u; seg(g,L.xs,L.y+3*u,L.xs+L.wid,L.y+3*u);
            if(lf<=0) continue; g.strokeStyle='#2a1838'; g.lineWidth=2.6*u; for(const [a,b] of segs[i]){ if(a>=lf) break; seg(g,L.xs+a*L.wid,L.y,L.xs+Math.min(b,lf)*L.wid,L.y); } }
          g.lineCap='butt';
          const P=pen(), qx=P.x, qy=P.y+Math.sin(t*7)*1.5*u; E.ax=qx; E.ay=qy;
          if(p<1){ circle(g,qx,qy,3*u,'#2a1838'); g.save(); g.translate(qx,qy); g.rotate(-0.75+Math.sin(t*7)*0.06);
            g.fillStyle='#fff8f0'; g.strokeStyle='rgba(120,40,60,0.6)'; g.lineWidth=1.5*u; g.beginPath(); g.moveTo(0,0); g.quadraticCurveTo(10*u,-40*u,4*u,-86*u); g.quadraticCurveTo(-14*u,-44*u,0,0); g.fill(); g.stroke();
            g.strokeStyle='#6b2a3a'; g.lineWidth=1.6*u; seg(g,0,0,4*u,-82*u); g.restore(); }
          else glow(g,cx,cy,pw*1.4,ca(E.col,0.25)); },
        rare(){ if(!geo) return; for(let i=0;i<14;i++){ const L=line(Math.floor(rand(0,LINES*2)),rand(0.1,0.9)), word=WORDS[i%WORDS.length], ph=rand(0,TAU);
            E.parts.add({x:L.x,y:L.y,vx:rand(70,220)*E.u*(Math.random()<0.3?-1:1),vy:rand(-230,-120)*E.u,g:-25*E.u,life:3,delay:i*0.07,
              draw:(g,q)=>{ const fl=Math.sin(E.t*16+ph)*7*E.u, ww=14*E.u; g.strokeStyle='#fff6ea'; g.lineWidth=2.2*E.u; g.lineCap='round';
                g.beginPath(); g.moveTo(q.x-ww,q.y-14*E.u-fl); g.quadraticCurveTo(q.x-ww*0.4,q.y-20*E.u,q.x,q.y-13*E.u); g.quadraticCurveTo(q.x+ww*0.4,q.y-20*E.u,q.x+ww,q.y-14*E.u-fl); g.stroke(); g.lineCap='butt';
                T(E,word,q.x,q.y,16*E.u,'#fff6ea','center','italic 700','Georgia,"Times New Roman",serif'); }}); } },
        metric:()=>({l:'Ink',v:Math.round(E.p*100)+'% of the book'}) }; } },

  /* ---------- English Language (teal): floating letters · a sentence building itself · rare: speech bubble pops ---------- */
  englang:{ color:'#2dd4bf', abbr:'La', game:'The Growing Sentence', tiers:['Phoneme','Morpheme','Lexeme','Syntax','Discourse'],
    mile:t=>'Your sentence reached the '+t+' level!',
    headline:(E,t)=>E.sub.count()+' words built — '+t+' level',
    make(E){ const g=E.g, R=E.R, AB='abcdefghijklmnopqrstuvwxyzAEIOUʃθŋ';
      const letters=Array.from({length:34},()=>({x:R(),y:R(),c:AB[Math.floor(R()*AB.length)],s:16+R()*30,vx:(R()-0.5)*0.02,vy:-0.006-R()*0.014,r:(R()-0.5)*0.8,vr:(R()-0.5)*0.4}));
      const WORDS='Sounds build words, words build phrases, phrases build sentences, and sentences build whole conversations.'.split(' '), N=WORDS.length;
      const born=WORDS.map(()=>-1); let bub=null;
      const count=()=>Math.min(N,1+Math.floor(E.p*(N-1)+1e-6));
      return {
        count,
        motif(){ const {w,h,u,dt}=E;
          for(const l of letters){ l.x+=l.vx*dt; l.y+=l.vy*dt; l.r+=l.vr*dt; if(l.y<-0.08){ l.y=1.08; l.x=R(); } if(l.x<-0.05) l.x=1.05; if(l.x>1.05) l.x=-0.05;
            g.save(); g.translate(l.x*w,l.y*h); g.rotate(l.r); g.globalAlpha=0.2; T(E,l.c,0,0,l.s*u,l.c===l.c.toUpperCase()?E.col:'#e6fffb','center','800','Georgia,"Times New Roman",serif'); g.restore(); }
          g.globalAlpha=1; },
        progress(){ const {u,cx,cy,t}=E, fs=Math.max(15*E.d,25*u), n=count(), maxW=E.W*0.8, gap=fs*0.32;
          g.font='800 '+Math.round(fs)+'px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
          const ws=WORDS.map(x=>g.measureText(x).width), lines=[[]]; let lw=0;
          WORDS.forEach((x,i)=>{ if(lw+ws[i]>maxW && lines[lines.length-1].length){ lines.push([]); lw=0; } lines[lines.length-1].push(i); lw+=ws[i]+gap; });
          const lh=fs*1.45, top=cy-lines.length*lh/2+lh/2;
          g.fillStyle='rgba(20,10,40,0.35)'; g.fillRect(cx-maxW/2-fs*0.6,top-lh*0.75,maxW+fs*1.2,lines.length*lh+lh*0.5);
          lines.forEach((L,li)=>{ const tw=L.reduce((a,i)=>a+ws[i],0)+gap*(L.length-1); let x=cx-tw/2; const y=top+li*lh;
            L.forEach(i=>{ const wx=x+ws[i]/2;
              if(i<n){ if(born[i]<0) born[i]=t; const age=t-born[i], sc=age<0.35?1+0.35*(1-age/0.35):1; g.save(); g.translate(wx,y); g.scale(sc,sc);
                T(E,WORDS[i],0,0,fs,i===n-1?E.col:'#ffffff','center','800'); g.restore(); if(i===n-1){ E.ax=wx; E.ay=y; if(Math.sin(t*6)>0){ g.fillStyle=E.col; g.fillRect(x+ws[i]+gap*0.35,y-fs*0.55,3*u,fs*1.1); } } }
              else { g.strokeStyle='rgba(255,255,255,0.25)'; g.lineWidth=2.5*u; g.setLineDash([6*u,6*u]); seg(g,x,y+fs*0.42,x+ws[i],y+fs*0.42); g.setLineDash([]); }
              x+=ws[i]+gap; }); }); },
        over(){ if(!bub) return; const {u}=E; bub.t+=E.dt; const k=bub.t;
          if(k<1.15){ const sc=k<0.3?Math.sin(k/0.3*Math.PI/2)*1.1:1+0.04*Math.sin(k*20), rx=78*u*sc, ry=48*u*sc, x=bub.x, y=bub.y;
            g.fillStyle='#ffffff'; g.strokeStyle=E.col; g.lineWidth=4*u; g.beginPath(); g.ellipse(x,y,rx,ry,0,0,TAU); g.fill(); g.stroke();
            g.beginPath(); g.moveTo(x-rx*0.25,y+ry*0.85); g.lineTo(x-rx*0.55,y+ry*1.55); g.lineTo(x+rx*0.05,y+ry*0.95); g.fill(); g.stroke();
            g.fillStyle='#ffffff'; g.fillRect(x-rx*0.3,y+ry*0.7,rx*0.4,ry*0.3); T(E,'Wow!',x,y,30*u*sc,'#0f766e','center','900'); }
          else { for(let i=0;i<22;i++){ const a=i/22*TAU, v=rand(200,420)*u; E.parts.add({x:bub.x+Math.cos(a)*60*u,y:bub.y+Math.sin(a)*38*u,vx:Math.cos(a)*v,vy:Math.sin(a)*v,drag:2.5,g:160*u,life:1.1,vr:rand(-8,8),
                draw:(g,q)=>{ g.save(); g.translate(q.x,q.y); g.rotate(q.rot); g.fillStyle=i%3?'#ffffff':E.col; g.fillRect(-6*u,-2.5*u,12*u,5*u); g.restore(); }}); }
            E.parts.add({x:bub.x,y:bub.y,vy:-60*u,life:1,draw:(g,q)=>T(E,'POP!',q.x,q.y,44*u*(1.5-q.life/q.max*0.5),'#ffffff','center','900')}); bub=null; } },
        rare(){ bub={t:0,x:clamp(E.ax+E.W*0.12,E.W*0.2,E.W*0.8),y:Math.max(E.h*0.2,E.ay-E.h*0.24)}; },
        metric:()=>({l:'Sentence',v:count()+' / '+N+' words'}) }; } },

  /* ---------- Biology (green): cells + a DNA helix of cogs · a cell growing · rare: leaves burst out ---------- */
  biology:{ color:'#4ade80', abbr:'Bi', game:'The Living Cell', tiers:['Cell','Tissue','Organ','Organism','Ecosystem'],
    mile:t=>t==='Tissue'?'Your cell grew into Tissue!':'Your cell grew into '+an(t)+'!',
    headline:(E,t)=>'the '+t+' stage ('+Math.round(10+E.p*90)+' µm cell)',
    make(E){ const g=E.g, R=E.R;
      const cells=Array.from({length:12},()=>({x:R(),y:R(),r:14+R()*26,vx:(R()-0.5)*0.012,vy:(R()-0.5)*0.012,ph:R()*TAU}));
      const orgs=Array.from({length:18},(_,i)=>({a:R()*TAU,d:0.45+R()*0.38,k:i%3,rot:R()*TAU,s:0.8+R()*0.5}));
      const LEAF=['#4ade80','#22c55e','#a3e635','#86efac','#16a34a'];
      return {
        motif(){ const {w,h,u,t,dt}=E;
          for(const c of cells){ c.x=(c.x+c.vx*dt+1.1)%1.1; c.y=(c.y+c.vy*dt+1.1)%1.1; const x=c.x*w-0.05*w, y=c.y*h-0.05*h, r=c.r*u*(1+0.05*Math.sin(t+c.ph));
            circle(g,x,y,r,'rgba(190,255,205,0.08)'); ring(g,x,y,r,'rgba(210,255,220,0.22)',1.5*u); circle(g,x+r*0.2,y-r*0.1,r*0.3,'rgba(120,220,140,0.2)'); }
          const hx=E.W*0.9, A=24*u, N=18, span=h*1.15, scroll=(t*26*u)%(span/N);
          const rungs=[]; for(let k=-1;k<=N;k++){ const y=k*span/N+scroll-h*0.05, ph=y/h*TAU*1.4+t*0.6; rungs.push({y,s:Math.sin(ph),c:Math.cos(ph)}); }
          g.strokeStyle='rgba(255,255,255,0.22)'; g.lineWidth=2*u; for(const r of rungs) seg(g,hx+r.s*A,r.y,hx-r.s*A,r.y);
          for(const r of rungs){ const front=r.c>0; cog(g,hx+r.s*A,r.y,(6+1.6*r.c)*u,t*2,ca(E.col,front?0.75:0.35)); cog(g,hx-r.s*A,r.y,(6-1.6*r.c)*u,-t*2,front?'rgba(230,255,235,0.35)':'rgba(230,255,235,0.7)'); } },
        progress(){ const {u,cx,cy,p,t,stage}=E, R0=Math.min(E.W,E.h)*(0.08+p*0.17);
          for(let k=0;k<stage*2;k++){ const a=k/(stage*2)*TAU+t*0.15, d=R0*1.55, x=cx+Math.cos(a)*d, y=cy+Math.sin(a)*d*0.85, r=R0*0.3;
            circle(g,x,y,r,ca(E.col,0.25)); ring(g,x,y,r,ca(E.col,0.8),2*u); circle(g,x,y,r*0.35,'rgba(40,110,60,0.5)'); }
          g.beginPath(); for(let i=0;i<=48;i++){ const a=i/48*TAU, r=R0*(1+0.045*Math.sin(a*5+t*1.6)+0.03*Math.sin(a*3-t)); const x=cx+Math.cos(a)*r, y=cy+Math.sin(a)*r; i?g.lineTo(x,y):g.moveTo(x,y); } g.closePath();
          const gr=g.createRadialGradient(cx-R0*0.3,cy-R0*0.3,R0*0.1,cx,cy,R0*1.05); gr.addColorStop(0,'rgba(220,255,225,0.55)'); gr.addColorStop(1,ca(E.col,0.3)); g.fillStyle=gr; g.fill(); g.strokeStyle=E.col; g.lineWidth=3.5*u; g.stroke();
          const n=3+Math.floor(p*15); for(let i=0;i<n;i++){ const o=orgs[i], a=o.a+t*0.06, x=cx+Math.cos(a)*o.d*R0, y=cy+Math.sin(a)*o.d*R0, s=R0*0.11*o.s;
            if(o.k===0){ g.save(); g.translate(x,y); g.rotate(o.rot+t*0.1); g.fillStyle='#fb923c'; g.beginPath(); g.ellipse(0,0,s*1.4,s*0.7,0,0,TAU); g.fill(); g.strokeStyle='#ffedd5'; g.lineWidth=1.2*u; g.beginPath(); g.moveTo(-s,0); for(let k=1;k<=6;k++) g.lineTo(-s+k*s/3,(k%2?-1:1)*s*0.35); g.stroke(); g.restore(); }
            else if(o.k===1) circle(g,x,y,s*0.9,'rgba(255,255,255,0.45)');
            else for(let k=0;k<4;k++) circle(g,x+Math.cos(k*1.7)*s,y+Math.sin(k*1.7)*s,1.8*u,'#14532d'); }
          circle(g,cx,cy,R0*0.3,'rgba(30,100,50,0.6)'); ring(g,cx,cy,R0*0.3,'rgba(200,255,210,0.7)',2*u); circle(g,cx+R0*0.06,cy-R0*0.05,R0*0.1,'#0f3d1f');
          E.ax=cx; E.ay=cy; },
        rare(){ for(let i=0;i<36;i++){ const a=rand(0,TAU), v=rand(180,420)*E.u, c=LEAF[i%LEAF.length], s=rand(8,15)*E.u;
            E.parts.add({x:E.cx,y:E.cy,vx:Math.cos(a)*v,vy:Math.sin(a)*v,drag:1.4,g:120*E.u,life:2.6,rot:a,vr:rand(-5,5),
              draw:(g,q)=>{ g.save(); g.translate(q.x,q.y); g.rotate(q.rot); g.fillStyle=c; g.beginPath(); g.moveTo(-s,0); g.quadraticCurveTo(0,-s*0.75,s,0); g.quadraticCurveTo(0,s*0.75,-s,0); g.fill();
                g.strokeStyle='rgba(20,83,45,0.7)'; g.lineWidth=1.2*E.u; seg(g,-s*1.25,0,s*0.8,0); g.restore(); }}); } },
        metric:()=>({l:'Cell size',v:Math.round(10+E.p*90)+' µm'}) }; } },

  /* ---------- Chemistry (bright blue): molecules · a bubbling flask · rare: fizz of bubbles ---------- */
  chemistry:{ color:'#29a8ff', abbr:'Ch', game:'The Bubbling Flask', tiers:['Atom','Ion','Molecule','Catalyst','Noble Gas'],
    mile:t=>'Reaction! You\'re now '+an(t)+'!',
    headline:(E,t)=>'the '+t+' stage (flask '+Math.round(10+E.p*90)+'% full)',
    make(E){ const g=E.g, R=E.R;
      const mols=Array.from({length:10},()=>({x:R(),y:R(),r:R()*TAU,vr:(R()-0.5)*0.5,vx:(R()-0.5)*0.015,vy:-0.005-R()*0.01,n:2+Math.floor(R()*3),s:0.7+R()*0.7}));
      let bubs=[], geo={};
      function flask(cx,yb,fw,fh){ const nw=fw*0.3, nh=fh*0.34, top=yb-fh; g.beginPath(); g.moveTo(cx-nw/2,top); g.lineTo(cx-nw/2,top+nh); g.lineTo(cx-fw/2,yb-fw*0.1);
        g.quadraticCurveTo(cx-fw/2,yb,cx-fw/2+fw*0.1,yb); g.lineTo(cx+fw/2-fw*0.1,yb); g.quadraticCurveTo(cx+fw/2,yb,cx+fw/2,yb-fw*0.1); g.lineTo(cx+nw/2,top+nh); g.lineTo(cx+nw/2,top); g.closePath(); }
      return {
        motif(){ const {w,h,u,dt}=E;
          for(const m of mols){ m.x+=m.vx*dt; m.y+=m.vy*dt; m.r+=m.vr*dt; if(m.y<-0.08){ m.y=1.08; m.x=R(); } if(m.x<-0.08) m.x=1.08; if(m.x>1.08) m.x=-0.08;
            const x=m.x*w, y=m.y*h, L=20*u*m.s; g.strokeStyle='rgba(255,255,255,0.25)'; g.lineWidth=2.5*u*m.s;
            for(let k=0;k<m.n;k++){ const a=m.r+k/m.n*TAU; seg(g,x,y,x+Math.cos(a)*L,y+Math.sin(a)*L); circle(g,x+Math.cos(a)*L,y+Math.sin(a)*L,5*u*m.s,ca(E.col,0.4)); }
            circle(g,x,y,8*u*m.s,'rgba(255,255,255,0.3)'); } },
        progress(){ const {u,cx,cy,p,t,dt}=E, fw=Math.min(E.W*0.34,E.h*0.42), fh=fw*1.25, yb=cy+fh*0.5, lvl=(0.1+p*0.68)*fh, ly=yb-lvl; geo={fw,fh,yb,ly};
          const fl=(12+p*34)*u*(1+0.12*Math.sin(t*18)); g.strokeStyle='rgba(40,30,60,0.8)'; g.lineWidth=4*u; seg(g,cx-fw*0.45,yb+6*u,cx+fw*0.45,yb+6*u); seg(g,cx-fw*0.35,yb+6*u,cx-fw*0.42,yb+fl+30*u); seg(g,cx+fw*0.35,yb+6*u,cx+fw*0.42,yb+fl+30*u);
          g.fillStyle='rgba(90,170,255,0.85)'; g.beginPath(); g.moveTo(cx-9*u,yb+fl+26*u); g.quadraticCurveTo(cx,yb+10*u,cx+9*u,yb+fl+26*u); g.fill(); g.fillStyle='rgba(255,255,255,0.8)'; g.beginPath(); g.moveTo(cx-4*u,yb+fl+26*u); g.quadraticCurveTo(cx,yb+fl*0.5+18*u,cx+4*u,yb+fl+26*u); g.fill();
          flask(cx,yb,fw,fh); g.fillStyle='rgba(255,255,255,0.12)'; g.fill();
          g.save(); flask(cx,yb,fw,fh); g.clip();
          g.beginPath(); g.moveTo(cx-fw,yb+2); for(let x=-fw;x<=fw;x+=fw/16) g.lineTo(cx+x,ly+Math.sin(x*0.05/u+t*3)*3*u); g.lineTo(cx+fw,yb+2); g.closePath(); g.fillStyle=vgrad(g,ly,yb,[ca(E.col,0.75),ca(E.col,0.95)]); g.fill();
          if(Math.random()<dt*(3+p*22)) bubs.push({x:cx+rand(-0.38,0.38)*fw,y:yb-4*u,r:rand(2,6)*u,v:rand(40,100)*u,ph:rand(0,TAU)});
          for(const b of bubs){ b.y-=b.v*dt; ring(g,b.x+Math.sin(E.t*4+b.ph)*3*u,b.y,b.r,'rgba(255,255,255,0.75)',1.5*u); } bubs=bubs.filter(b=>b.y>ly);
          g.restore();
          flask(cx,yb,fw,fh); g.strokeStyle='rgba(255,255,255,0.9)'; g.lineWidth=3.5*u; g.stroke();
          g.strokeStyle='rgba(255,255,255,0.4)'; g.lineWidth=3*u; seg(g,cx-fw*0.3,yb-fw*0.2,cx-fw*0.12,yb-fh*0.55);
          g.fillStyle='rgba(255,255,255,0.9)'; g.fillRect(cx-fw*0.19,yb-fh-4*u,fw*0.38,7*u);
          if(p>0.4 && Math.random()<dt*p*6) E.parts.add({x:cx+rand(-6,6)*u,y:yb-fh,vy:-rand(30,60)*u,vx:rand(-15,15)*u,life:1.6,r:rand(6,12)*u,draw:(g,q)=>circle(g,q.x,q.y,q.r*(2-q.life/q.max),'rgba(255,255,255,0.35)')});
          E.ax=cx; E.ay=ly; },
        rare(){ const {fh,yb}=geo; if(fh==null) return; for(let i=0;i<70;i++){ const r=rand(3,10)*E.u; E.parts.add({x:E.cx+rand(-8,8)*E.u,y:yb-fh,vx:rand(-150,150)*E.u,vy:rand(-460,-160)*E.u,g:90*E.u,drag:0.9,life:rand(1,2.2),delay:i*0.012,
            draw:(g,q)=>{ ring(g,q.x,q.y,r,i%3?'rgba(255,255,255,0.9)':ca(E.col,0.9),1.8*E.u); circle(g,q.x-r*0.3,q.y-r*0.3,r*0.25,'rgba(255,255,255,0.8)'); }}); } },
        metric:()=>({l:'Flask',v:Math.round(10+E.p*90)+'% full'}) }; } },

  /* ---------- Religious Studies (lilac): soft light rays · a lantern glowing brighter · rare: ripple of light ---------- */
  rs:{ color:'#c9a8ff', abbr:'RS', game:'The Lantern', tiers:['Question','Belief','Argument','Philosophy','Enlightenment'],
    mile:t=>'Your lantern glows brighter — '+t+'!',
    headline:(E,t)=>'the '+t+' stage ('+Math.round(10+E.p*990)+' lumens)',
    make(E){ const g=E.g, R=E.R, motes=Array.from({length:44},()=>({x:R(),y:R(),s:1+R()*2.2,v:0.008+R()*0.018,ph:R()*TAU}));
      let geo={L:40};
      return {
        motif(){ const {w,h,u,t,dt}=E, ox=E.W*0.5, oy=-h*0.2, rg=g.createLinearGradient(0,oy,0,h); rg.addColorStop(0,'rgba(255,246,235,0.2)'); rg.addColorStop(1,'rgba(255,246,235,0)'); g.fillStyle=rg;
          for(let i=0;i<9;i++){ const a=Math.PI/2+(i-4)*0.17+Math.sin(t*0.15+i*1.3)*0.04, wd=0.035+0.02*Math.sin(t*0.3+i), L=h*1.6;
            g.beginPath(); g.moveTo(ox,oy); g.lineTo(ox+Math.cos(a-wd)*L,oy+Math.sin(a-wd)*L); g.lineTo(ox+Math.cos(a+wd)*L,oy+Math.sin(a+wd)*L); g.closePath(); g.fill(); }
          for(const m of motes){ m.y-=m.v*dt; if(m.y<-0.02){ m.y=1.02; m.x=R(); } g.globalAlpha=0.25+0.35*Math.abs(Math.sin(t*1.4+m.ph)); circle(g,m.x*w+Math.sin(t*0.5+m.ph)*8*u,m.y*h,m.s*u,'#fff7ee'); } g.globalAlpha=1; },
        progress(){ const {u,cx,cy,p,t}=E, L=Math.min(E.W,E.h)*0.14, ly=cy+L*0.15; geo={L,ly};
          g.strokeStyle='rgba(50,35,75,0.85)'; g.lineWidth=2.5*u; for(let y=E.top;y<ly-L*1.45;y+=9*u){ g.beginPath(); g.ellipse(cx,y+4*u,3*u,5*u,0,0,TAU); g.stroke(); }
          const fl=1+0.06*Math.sin(t*11)+0.04*Math.sin(t*17);
          glow(g,cx,ly,L*(1.4+p*5.2)*fl,'rgba(255,226,170,'+(0.22+p*0.5)+')'); glow(g,cx,ly,L*(1+p*3)*fl,ca(E.col,0.3+p*0.35));
          g.fillStyle='#3a2b52'; g.beginPath(); g.moveTo(cx-L*0.75,ly-L); g.lineTo(cx-L*0.4,ly-L*1.35); g.lineTo(cx+L*0.4,ly-L*1.35); g.lineTo(cx+L*0.75,ly-L); g.closePath(); g.fill(); ring(g,cx,ly-L*1.45,L*0.12,'#3a2b52',3*u);
          const gl=g.createLinearGradient(0,ly-L,0,ly+L); gl.addColorStop(0,'rgba(255,245,225,'+(0.35+p*0.55)+')'); gl.addColorStop(1,ca(E.col,0.35+p*0.5)); g.fillStyle=gl; g.fillRect(cx-L*0.62,ly-L,L*1.24,L*1.9);
          const fs=L*(0.28+p*0.3)*fl, fy=ly+L*0.45; glow(g,cx,fy-fs*0.6,fs*2.4,'rgba(255,240,200,0.9)');
          const fg=g.createLinearGradient(0,fy-fs*2,0,fy); fg.addColorStop(0,'rgba(255,255,255,0.95)'); fg.addColorStop(0.5,'#ffe08a'); fg.addColorStop(1,'#ff9a4d'); g.fillStyle=fg;
          g.beginPath(); g.moveTo(cx,fy-fs*2); g.quadraticCurveTo(cx+fs*0.75,fy-fs*0.6,cx,fy); g.quadraticCurveTo(cx-fs*0.75,fy-fs*0.6,cx,fy-fs*2); g.fill();
          g.strokeStyle='#3a2b52'; g.lineWidth=4*u; g.strokeRect(cx-L*0.62,ly-L,L*1.24,L*1.9); seg(g,cx-L*0.2,ly-L,cx-L*0.2,ly+L*0.9); seg(g,cx+L*0.2,ly-L,cx+L*0.2,ly+L*0.9);
          g.fillStyle='#3a2b52'; g.beginPath(); g.moveTo(cx-L*0.72,ly+L*0.9); g.lineTo(cx+L*0.72,ly+L*0.9); g.lineTo(cx+L*0.5,ly+L*1.15); g.lineTo(cx-L*0.5,ly+L*1.15); g.closePath(); g.fill();
          E.ax=cx; E.ay=ly; },
        rare(){ const {L,ly}=geo; if(ly==null) return; for(let i=0;i<5;i++) E.parts.add({x:E.cx,y:ly,life:2.2,delay:i*0.25,
            draw:(g,q)=>{ const age=q.max-q.life, r=L*0.8+age*Math.max(E.W,E.h)*0.42; ring(g,q.x,q.y,r,'rgba(255,248,235,'+(q.life/q.max*0.9)+')',(6*q.life/q.max+1)*E.u); ring(g,q.x,q.y,r*0.94,ca(E.col,q.life/q.max*0.6),3*E.u); }}); },
        metric:()=>({l:'Brightness',v:Math.round(10+E.p*990)+' lumens'}) }; } },

  /* ---------- Sociology (royal blue): a network of linked dots · the network growing · rare: all links light up ---------- */
  sociology:{ color:'#4f6bff', abbr:'So', game:'The Network', tiers:['Individual','Group','Community','Institution','Society'],
    mile:t=>'Your network grew into '+an(t)+'!',
    headline:(E,t)=>an(t)+' of '+E.sub.count()+' people',
    make(E){ const g=E.g, R=E.R, MAX=41;
      const bg=Array.from({length:30},()=>({x:R(),y:R(),vx:(R()-0.5)*0.02,vy:(R()-0.5)*0.02}));
      const nodes=Array.from({length:MAX},(_,i)=>{ const r=i?Math.sqrt(i)*0.155:0, a=i*2.39996+R()*0.35; return {x:Math.cos(a)*r,y:Math.sin(a)*r*0.82,born:-1}; });
      const links=[]; for(let i=1;i<MAX;i++){ const d=nodes.slice(0,i).map((n,j)=>[Math.hypot(n.x-nodes[i].x,n.y-nodes[i].y),j]).sort((a,b)=>a[0]-b[0]); links.push([d[0][1],i]); if(i%3===0&&d[1]) links.push([d[1][1],i]); if(i%7===0&&d[2]) links.push([d[2][1],i]); }
      let light=0; const count=()=>Math.min(MAX,3+Math.round(E.p*(MAX-3)));
      return {
        count,
        motif(){ const {w,h,u,dt}=E, D=Math.max(w,h)*0.2, pts=bg.map(b=>{ b.x+=b.vx*dt; b.y+=b.vy*dt; if(b.x<0||b.x>1) b.vx*=-1; if(b.y<0||b.y>1) b.vy*=-1; b.x=clamp(b.x,0,1); b.y=clamp(b.y,0,1); return [b.x*w,b.y*h]; });
          const L=light>0?clamp(light/0.4,0,1):0;
          for(let i=0;i<pts.length;i++) for(let j=i+1;j<pts.length;j++){ const d=Math.hypot(pts[i][0]-pts[j][0],pts[i][1]-pts[j][1]); if(d<D){ g.strokeStyle=L?'rgba(200,215,255,'+((1-d/D)*(0.2+0.6*L))+')':'rgba(255,255,255,'+((1-d/D)*0.2)+')'; g.lineWidth=(1.2+L*1.5)*u; seg(g,pts[i][0],pts[i][1],pts[j][0],pts[j][1]); } }
          for(const p of pts) circle(g,p[0],p[1],2.6*u,'rgba(255,255,255,0.4)'); },
        progress(){ const {u,cx,cy,t,dt}=E, S=Math.min(E.W,E.h)*0.42, n=count(); light=Math.max(0,light-dt); const L=light>0?clamp(light/0.4,0,1):0;
          const P=i=>[cx+nodes[i].x*S+Math.sin(t*0.6+i)*2*u, cy+nodes[i].y*S+Math.cos(t*0.5+i*1.3)*2*u];
          for(const [a,b] of links){ if(b>=n) continue; const [x1,y1]=P(a),[x2,y2]=P(b);
            if(L){ g.strokeStyle='rgba(180,200,255,'+(0.35*L)+')'; g.lineWidth=10*u; seg(g,x1,y1,x2,y2); g.strokeStyle='rgba(255,255,255,'+(0.6+0.4*L)+')'; g.lineWidth=3.5*u; seg(g,x1,y1,x2,y2);
              const f=(t*1.8+b*0.37)%1; circle(g,lerp(x1,x2,f),lerp(y1,y2,f),3.5*u,'#ffffff'); }
            else { g.strokeStyle=ca(E.col,0.85); g.lineWidth=2.8*u; seg(g,x1,y1,x2,y2); } }
          for(let i=0;i<n;i++){ const nd=nodes[i]; if(nd.born<0) nd.born=t; const age=t-nd.born, sc=age<0.4?Math.sin(age/0.4*Math.PI/2)*1.25:1, [x,y]=P(i), r=(i?6.5:12)*u*sc;
            if(L) glow(g,x,y,r*3,'rgba(200,215,255,'+(0.5*L)+')'); circle(g,x,y,r,'#ffffff'); ring(g,x,y,r,E.col,(i?2.6:4)*u); if(!i) circle(g,x,y,r*0.4,E.col); }
          const [ax,ay]=P(n-1); E.ax=ax; E.ay=ay; },
        rare(){ light=2; },
        metric:()=>({l:'Network',v:count()+' people'}) }; } },

  /* ---------- History (bronze): faded map + timeline · a marker moving through the ages · rare: a wax seal stamps down ---------- */
  history:{ color:'#cd8a3e', abbr:'Hi', game:'Through the Ages', tiers:['Artefact','Source','Event','Era','Legacy'],
    mile:(t,st)=>'Into the '+['Ancient','Classical','Medieval','Early Modern','Modern'][st]+' age — '+t+'!',
    headline:(E,t)=>E.sub.year()+' — '+t+' stage',
    make(E){ const g=E.g, R=E.R, AGES=['Ancient','Classical','Medieval','Early Modern','Modern'], YEARS=[-3000,-500,500,1500,1800,2025];
      const lands=Array.from({length:6},()=>{ const cx=R(), cy=0.15+R()*0.7, r=0.07+R()*0.12; return Array.from({length:16},(_,i)=>{ const a=i/16*TAU, k=r*(0.6+R()*0.6); return [cx+Math.cos(a)*k,cy+Math.sin(a)*k*1.3]; }); });
      const route=Array.from({length:7},()=>[R(),0.2+R()*0.6]); let seal=null;
      const yr=q=>{ const f=clamp(q,0,1)*5, i=Math.min(4,Math.floor(f)); return Math.round(lerp(YEARS[i],YEARS[i+1],f-i)); }, ys=y=>y<0?(-y)+' BC':'AD '+y;
      return {
        year:()=>ys(yr(E.p)),
        motif(){ const {w,h,u}=E; g.fillStyle='rgba(245,210,160,0.1)'; g.fillRect(0,0,w,h);
          g.strokeStyle='rgba(255,235,205,0.09)'; g.lineWidth=1.2*u; for(let k=1;k<6;k++){ g.beginPath(); g.ellipse(w/2,h/2,w*k/10,h*0.7,0,0,TAU); g.stroke(); } for(let k=1;k<5;k++) seg(g,0,h*k/5,w,h*k/5);
          for(const L of lands){ g.beginPath(); L.forEach(([x,y],i)=>i?g.lineTo(x*w,y*h):g.moveTo(x*w,y*h)); g.closePath(); g.fillStyle='rgba(120,70,30,0.16)'; g.fill(); g.strokeStyle='rgba(255,225,190,0.2)'; g.lineWidth=1.5*u; g.stroke(); }
          g.strokeStyle='rgba(120,50,30,0.3)'; g.lineWidth=2*u; g.setLineDash([5*u,7*u]); g.beginPath(); route.forEach(([x,y],i)=>i?g.lineTo(x*w,y*h):g.moveTo(x*w,y*h)); g.stroke(); g.setLineDash([]);
          const rx=E.W*0.86, ry=h*0.2, rr=34*u; g.fillStyle='rgba(255,235,205,0.22)'; for(let k=0;k<8;k++){ const a=k/8*TAU-Math.PI/2, l=k%2?rr*0.5:rr; g.beginPath(); g.moveTo(rx,ry); g.lineTo(rx+Math.cos(a-0.22)*rr*0.25,ry+Math.sin(a-0.22)*rr*0.25); g.lineTo(rx+Math.cos(a)*l,ry+Math.sin(a)*l); g.closePath(); g.fill(); }
          ring(g,rx,ry,rr*0.35,'rgba(255,235,205,0.25)',1.5*u); T(E,'N',rx,ry-rr*1.25,12*u,'rgba(255,235,205,0.4)','center','800','Georgia,serif'); },
        progress(){ const {h,u,p,t}=E, x0=E.W*0.1, x1=E.W*0.9, y=h*0.56, mx=lerp(x0,x1,p);
          g.lineCap='round'; g.strokeStyle='rgba(60,32,12,0.55)'; g.lineWidth=12*u; seg(g,x0,y,x1,y); g.strokeStyle=E.col; g.lineWidth=8*u; seg(g,x0,y,mx,y); g.lineCap='butt';
          for(let k=0;k<=5;k++){ const x=lerp(x0,x1,k/5), on=p>=k/5-1e-6; circle(g,x,y,7*u,on?E.col:'rgba(60,32,12,0.9)'); ring(g,x,y,7*u,'rgba(255,235,205,0.8)',2*u);
            T(E,ys(YEARS[k]).replace('AD ',''),x,y+24*u,10.5*u,'rgba(255,240,220,0.8)','center','700'); }
          for(let k=0;k<5;k++){ const x=lerp(x0,x1,(k+0.5)/5), on=p>=k/5-1e-6; T(E,AGES[k],x,y+(k%2?70:48)*u,13*u,on?'#fff4e2':'rgba(255,240,220,0.5)','center','800','Georgia,"Times New Roman",serif'); }
          const by=y-30*u+Math.sin(t*2.5)*3*u; g.fillStyle=E.col; g.beginPath(); g.moveTo(mx,y-6*u); g.lineTo(mx-12*u,by+8*u); g.arc(mx,by,15*u,Math.PI*0.8,Math.PI*0.2); g.closePath(); g.fill(); g.strokeStyle='#5a3414'; g.lineWidth=2*u; g.stroke();
          cog(g,mx,by,10*u,t*1.2,'#fff4e2');
          const lab=ys(yr(p)); g.font='800 '+Math.round(Math.max(10*E.d,14*u))+'px system-ui,sans-serif'; const lw=g.measureText(lab).width+16*u, bx=clamp(mx-lw/2,4,E.W-lw-4);
          g.fillStyle='rgba(40,20,8,0.75)'; g.fillRect(bx,by-48*u,lw,24*u); T(E,lab,bx+lw/2,by-36*u,14*u,'#fff4e2','center','800');
          E.ax=mx; E.ay=by; },
        over(){ if(!seal) return; const {u}=E; seal.t+=E.dt; const k=seal.t, sc=k<0.22?lerp(2.8,1,Math.pow(k/0.22,2)):1, a=k<2.4?1:clamp(1-(k-2.4)/0.6,0,1);
          if(k>=0.22 && !seal.hit){ seal.hit=true; E.shake=0.35; for(let i=0;i<16;i++){ const an=rand(0,TAU), v=rand(80,200)*u; E.parts.add({x:seal.x,y:seal.y,vx:Math.cos(an)*v,vy:Math.sin(an)*v,drag:3,life:0.7,draw:(g,q)=>circle(g,q.x,q.y,3*u,'rgba(255,230,200,0.8)')}); } }
          const r=40*u*sc; g.globalAlpha=a; g.save(); g.translate(seal.x,seal.y); g.rotate(seal.r);
          if(k<0.22){ g.globalAlpha=a*0.35; circle(g,6*u,10*u,r,'rgba(0,0,0,0.5)'); g.globalAlpha=a; }
          g.beginPath(); for(let i=0;i<=20;i++){ const an=i/20*TAU, rr=r*(1+0.07*Math.sin(i*2.7)); i?g.lineTo(Math.cos(an)*rr,Math.sin(an)*rr):g.moveTo(Math.cos(an)*rr,Math.sin(an)*rr); } g.closePath();
          const sg=g.createRadialGradient(-r*0.3,-r*0.3,r*0.1,0,0,r*1.1); sg.addColorStop(0,'#e0414c'); sg.addColorStop(1,'#7f1019'); g.fillStyle=sg; g.fill();
          ring(g,0,0,r*0.72,'rgba(60,0,8,0.45)',3*u); cog(g,0,0,r*0.5,0,'#a3141f'); cogPath(g,0,0,r*0.5,0); g.strokeStyle='rgba(255,170,170,0.35)'; g.lineWidth=1.5*u; g.stroke();
          g.restore(); g.globalAlpha=1; if(k>3) seal=null; },
        rare(){ seal={t:0,x:clamp(E.ax,E.W*0.25,E.W*0.75),y:E.h*0.3,r:rand(-0.3,0.3)}; },
        metric:()=>({l:'Year',v:ys(yr(E.p))}) }; } }
  };

  /* ============================ ENGINE ============================ */
  function Scene(key, cv){ const def=THEMES[key], g=cv.getContext('2d');
    const E={g,col:def.color,tiers:def.tiers,w:1,h:1,W:1,d:1,u:1,cx:0,cy:0,p:0,t:0,dt:0,stage:0,frac:0,ax:0,ay:0,top:0,shake:0,parts:Parts(),R:seeded(key.length*977+13)};
    const sub=def.make(E); E.sub=sub;
    let target=0, flash=0, fcol='#fff', lastStage=0, streak=0, spin=0, omega=0.5;
    const stop=loop((dt,t)=>{ const {w,h,d}=fit(cv), pr=panelRect(cv);
      E.w=w; E.h=h; E.d=d; E.W=pr?Math.max(w*0.4,pr.x-w*0.01):w; E.u=Math.max(0.6*d,Math.min(E.W,h)/420); E.cx=E.W/2; E.cy=h*0.5; E.t=t; E.dt=dt; E.top=0;
      E.p=ease(E.p,target,1.4,dt); const f=E.p*5; E.stage=Math.min(4,Math.floor(f)); E.frac=clamp(f-E.stage,0,1);
      flash=Math.max(0,flash-dt*1.6); E.shake=Math.max(0,E.shake-dt);
      sky(g,w,h);
      g.save(); if(E.shake>0) g.translate(rand(-1,1)*E.shake*16*E.u,rand(-1,1)*E.shake*16*E.u);
      if(sub.motif) sub.motif();
      glow(g,E.cx,E.cy,Math.min(E.W,h)*0.55,ca(E.col,0.16));
      sub.progress(); E.parts.step(g,dt); if(sub.over) sub.over();
      g.restore();
      // the subject's cog in the corner: spins faster as the streak grows
      omega=ease(omega,Math.min(10,0.5+streak*0.9),2.5,dt); spin+=omega*dt;
      const cr=Math.max(20*d,Math.min(w,h)*0.07), ccx=cr*1.3, ccy=pr?E.top+cr*1.3:h-cr*1.3;
      if(streak>=2) glow(g,ccx,ccy,cr*(1.8+Math.min(1.2,streak*0.12)),ca(E.col,Math.min(0.6,0.15+streak*0.05)));
      g.save(); g.shadowColor='rgba(20,8,40,0.5)'; g.shadowBlur=10*d; cog(g,ccx,ccy,cr,spin,E.col); g.restore();
      if(streak>0) T(E,String(streak),ccx,ccy+1,cr*(streak>9?0.36:0.46),'#ffffff','center','900');
      flashOverlay(g,w,h,flash,fcol); });
    const tierAt=q=>Math.min(4,Math.floor(clamp(q,0,1)*5+1e-9));
    return { stop,
      stats(){ const st=tierAt(E.p); return [{l:'Stage',v:def.tiers[st]}, sub.metric(), {l:'Next',v:st<4?def.tiers[st+1]:'Top stage!'}]; },
      award(s,total){ target=clamp(total/10000,0,1); flash=s>=50?0.55:0.18; fcol=s>=50?E.col:'#ffffff';
        for(let i=0;i<6+s/4;i++) E.parts.add({x:E.ax,y:E.ay,vx:rand(-1,1)*200*E.u,vy:rand(-1,0.4)*200*E.u,g:220*E.u,drag:1,life:rand(0.5,1.1),s:rand(2,4.5)*E.u,c:i%3?E.col:'#ffffff',draw:spark});
        if(sub.award) sub.award(s,target);
        if(s===100) sub.rare();
        const st=tierAt(target); if(st>lastStage){ lastStage=st; return def.mile?def.mile(def.tiers[st],st):'Reached '+def.tiers[st]+'!'; } return null; },
      headline(){ return def.headline?def.headline(E,def.tiers[tierAt(E.p)]):def.tiers[tierAt(E.p)]; },
      era(){ return E.stage; },
      streak(n){ streak=Math.max(0,n|0); } };
  }

  window.Visuals = {
    kit: {TAU, rand, clamp, lerp, seeded, fit, loop, ease, fmt, vgrad, glow, circle, ring, flashOverlay, panelRect, sky, cog, cogPath, ca, COL},
    subjects(){ return Object.keys(THEMES); },
    theme(subj){ const d=THEMES[subj]; return d ? {color:d.color, abbr:d.abbr, game:d.game, tiers:d.tiers.slice()} : null; },
    color(subj){ return THEMES[subj] ? THEMES[subj].color : '#9b8cff'; },
    register(subj, def){ THEMES[subj] = def; },
    has(subj){ return !!THEMES[subj]; },
    create(subj, cv){ return Scene(THEMES[subj] ? subj : 'maths', cv); } };

  /* Home background: the same purple-to-peach sky with slow cogs in every subject's colour */
  window.HomeBG = function(cv){ const g=cv.getContext('2d'); let cogs=[], lw=0, lh=0;
    const cols=Object.values(THEMES).map(t=>t.color), R0=seeded(42);
    const stars=Array.from({length:70},()=>({x:R0(),y:R0()*0.45,r:0.5+R0()*1.3,ph:R0()*TAU}));
    function build(w,h){ cogs=[]; const R=seeded(42), S=Math.min(w,h);
      const spots=[[0.06,0.16,0.16],[0.95,0.1,0.12],[0.9,0.74,0.2],[0.08,0.82,0.14],[0.5,1.04,0.18],[0.24,0.5,0.06],[0.78,0.42,0.07],[0.36,0.08,0.05],[0.64,0.9,0.06],[0.98,0.44,0.08]];
      spots.forEach(([x,y,r],i)=>{ cogs.push({x:x*w,y:y*h,r:r*S*1.4,c:cols[i%cols.length],w:(i%2?1:-1)*(0.05+R()*0.08),ph:R()*TAU}); }); }
    return loop((dt,t)=>{ const {w,h}=fit(cv); if(w!==lw||h!==lh){ lw=w; lh=h; build(w,h); }
      sky(g,w,h);
      for(const s of stars){ g.globalAlpha=0.2+0.5*Math.abs(Math.sin(t*0.8+s.ph)); circle(g,s.x*w,s.y*h,s.r*(w/1200+0.6),'#fff'); } g.globalAlpha=1;
      glow(g,w*0.5,h*0.95,Math.max(w,h)*0.5,'rgba(255,200,160,0.25)');
      for(const c of cogs){ g.globalAlpha=0.2; cog(g,c.x,c.y,c.r,c.ph+c.w*t,c.c); }
      g.globalAlpha=1; }); };
})();
