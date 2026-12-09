/* COGGLE — game controller */
(function(){
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const SCORES = [5,10,20,50,100];
  const SUBJ = {
    physics:  {name:'Physics',  game:'Rocket to the Milky Way', label:'MISSION CONTROL', tiers:['Nebula','Main Sequence','Red Giant','Supernova','Black Hole']},
    maths:    {name:'Maths',    game:'Through the Ages',        label:'THE CHRONICLE',   tiers:['Integer','Rational','Irrational','Transcendental','Imaginary']},
    economics:{name:'Economics',game:'Treasure Dig',            label:'DIG LOG',         tiers:['Price Taker','Market Maker','Oligopolist','Monopolist','Black Swan']}
  };
  // Per-question timers: base by length, more time for harder / numerical questions
  const STEP = {short:5, medium:10, long:15}, RANGE = {short:'20–35 s', medium:'45–65 s', long:'90–120 s'};
  function timeFor(q){ let s = LEN[q.length].secs + (q.diff-1)*STEP[q.length]; if(q.length==='short' && /\d/.test(q.q)) s += 5; return s; }
  const LEN = {short:{label:'Short',secs:20,rows:1,ph:'One word or a short answer…'}, medium:{label:'Medium',secs:45,rows:3,ph:'A sentence or two…'}, long:{label:'Long',secs:90,rows:6,ph:'About 3 sentences or a worked method…'}};
  const TC = {5:'#94a3b8',10:'#4ade80',20:'#fb923c',50:'#e879f9',100:'#fde047'};
  const KEY = 'coggle_';
  const tierOf = (subj, s) => SUBJ[subj].tiers[SCORES.indexOf(s)];
  const fmt = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const store = { get(k,d){ try{ const v=localStorage.getItem(KEY+k); return v==null?d:JSON.parse(v); }catch(e){ return d; } },
                  set(k,v){ try{ localStorage.setItem(KEY+k,JSON.stringify(v)); }catch(e){} } };

  let S_remaining = 0, S = null, vis = null, timerRAF = 0, statsTimer = 0, introTimers = [];

  /* ---------- helpers ---------- */
  function show(id){ $$('.screen').forEach(s => s.classList.toggle('active', s.id === id)); document.body.classList.toggle('playing', id !== 'home'); }
  function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove('show'),2200); }
  function restartAnim(el){ el.style.animation='none'; void el.offsetWidth; el.style.animation=''; }
  function countUp(el, from, to, ms){ const t0=performance.now(); const f=t=>{ const k=Math.min(1,(t-t0)/ms), e=1-Math.pow(1-k,3); el.textContent=fmt(from+(to-from)*e); if(k<1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
  function confetti(n){ const cols=['#22d3ee','#ff4fa3','#facc15','#4ade80','#b15cff','#fff']; for(let i=0;i<n;i++){ const d=document.createElement('div'); d.className='confetti'; d.style.left=Math.random()*100+'vw'; d.style.background=cols[i%cols.length]; d.style.animationDuration=(1.8+Math.random()*2)+'s'; d.style.animationDelay=(Math.random()*0.6)+'s'; document.body.appendChild(d); setTimeout(()=>d.remove(),4800); } }

  /* ---------- home ---------- */
  let picked = null;
  function renderBests(){ const parts=[]; for(const s in SUBJ) for(const l in LEN){ const b=store.get('best_'+s+'_'+l,null); if(b!=null) parts.push(SUBJ[s].name+' '+LEN[l].label+' '+fmt(b)); }
    $('#bests').textContent = parts.length ? '🏆 ' + parts.join(' · ') : ''; }
  function renderPBs(){ $$('.pb').forEach(p => { const b = picked ? store.get('best_'+picked+'_'+p.dataset.pb, null) : null; p.textContent = b!=null ? 'Best: '+fmt(b) : ''; }); }
  function goHome(){ stopGame(); S=null; document.body.dataset.subject=''; picked=null; $('#stepSubject').classList.remove('hidden'); $('#stepLength').classList.add('hidden'); renderBests(); show('home'); }
  $$('.subj').forEach(b => b.addEventListener('click', () => { SFX.click(); picked=b.dataset.subject; document.body.dataset.subject=picked; renderPBs();
    $('#stepSubject').classList.add('hidden'); $('#stepLength').classList.remove('hidden'); restartAnim($('#stepLength')); }));
  $$('.len').forEach(b => b.addEventListener('click', () => { SFX.click(); startGame(picked, b.dataset.len); }));
  $('#backSubj').addEventListener('click', () => { document.body.dataset.subject=''; $('#stepLength').classList.add('hidden'); $('#stepSubject').classList.remove('hidden'); });
  $$('.time').forEach(p => p.textContent = '⏱ ' + RANGE[p.dataset.t] + ' per question');
  $('#resetProgress').addEventListener('click', () => { if(!confirm('Reset best scores, history and seen questions?')) return;
    Object.keys(localStorage).filter(k => k.startsWith(KEY) && k !== KEY+'muted').forEach(k => localStorage.removeItem(k)); renderBests(); toast('Progress reset'); });

  /* ---------- question selection: no repeats until the pool is used up ---------- */
  function pickQuestions(subj, len){
    const pool = (window.QUESTIONS||[]).filter(q => q.subject===subj && q.length===len);
    const k = 'asked_'+subj+'_'+len; const asked = store.get(k, {}); const tick = store.get('tick', 0) + 1; store.set('tick', tick);
    const shuffle = a => { for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
    // never-asked first; once every question has been asked, use the ones asked longest ago
    const fresh = shuffle(pool.filter(q => !(q.id in asked)));
    const old = shuffle(pool.filter(q => q.id in asked)).sort((a,b) => asked[a.id] - asked[b.id]);
    const chosen = fresh.concat(old).slice(0,10);
    chosen.forEach(q => asked[q.id] = tick); store.set(k, asked);
    S_remaining = Math.max(0, fresh.length - 10);
    return chosen.sort((a,b) => a.diff - b.diff); // gradual difficulty
  }

  /* ---------- game ---------- */
  function startGame(subj, len){
    stopGame();
    S = {subj, len, qs: pickQuestions(subj, len), i:-1, total:0, res:[], phase:'intro', streak:0, bestStreak:0};
    document.body.dataset.subject = subj;
    $('#hudSubj').textContent = SUBJ[subj].name; $('#hudGame').textContent = SUBJ[subj].game; $('#consoleLabel').textContent = SUBJ[subj].label;
    $('#hudScore').textContent = '0'; $('#hudTier').textContent = '—'; $('#hudTier').style.color=''; setStreak();
    $('#ladder').innerHTML = SCORES.map((s,i) => '<div class="rung" style="--rc:'+TC[s]+'"><b>'+s+'</b>'+esc(SUBJ[subj].tiers[i])+'</div>').join('');
    $('#dots').innerHTML = '<div class="dot"></div>'.repeat(10);
    $('#qView').classList.add('hidden'); $('#fbView').classList.add('hidden');
    show('game');
    requestAnimationFrame(() => { vis = Visuals.create(subj, $('#stage')); updateStats(); statsTimer = setInterval(updateStats, 150); intro(); });
  }
  function intro(){
    const el=$('#intro'), c=$('#introCount'); $('#introGame').textContent = SUBJ[S.subj].game; toast(S_remaining>0 ? S_remaining+' brand-new questions still waiting after this round' : 'You have now seen every question in this bank — oldest ones recycle next'); el.classList.add('show');
    const seq=['3','2','1','GO!']; seq.forEach((n,i) => introTimers.push(setTimeout(() => { c.textContent=n; restartAnim(c); c.classList.add('tick'); n==='GO!'?SFX.submit():SFX.tick(); }, i*650)));
    introTimers.push(setTimeout(() => { el.classList.remove('show'); nextQ(); }, seq.length*650));
  }
  function stopGame(){ cancelAnimationFrame(timerRAF); clearInterval(statsTimer); introTimers.forEach(clearTimeout); introTimers=[]; $('#intro').classList.remove('show'); if(vis){ vis.stop(); vis=null; } }
  function updateStats(){ if(!vis) return; document.body.dataset.era = vis.era(); $('#stats').innerHTML = vis.stats().map(s => '<div class="stat"><small>'+esc(s.l)+'</small><b>'+esc(s.v)+'</b></div>').join(''); }
  function setStreak(){ const s = S ? S.streak : 0; $('#hudStreak').textContent = s; $('#streakBox').classList.toggle('hot', s >= 3); }

  function nextQ(){
    S.i++; if(S.i >= S.qs.length) return finish();
    const q = S.qs[S.i]; S.phase = 'q';
    $('#hudQ').textContent = (S.i+1)+'/10';
    $$('.dot').forEach((d,i) => d.classList.toggle('cur', i===S.i));
    $('#qNum').textContent = 'Question '+(S.i+1)+' of 10';
    $('#qTopic').textContent = q.topic; $('#qDiff').textContent = '★'.repeat(q.diff)+'☆'.repeat(3-q.diff);
    $('#qText').textContent = q.q;
    const a = $('#answer'); a.value=''; a.rows = LEN[S.len].rows; a.placeholder = LEN[S.len].ph; updateWC();
    $('#fbView').classList.add('hidden'); const qv=$('#qView'); qv.classList.remove('hidden'); restartAnim(qv);
    $$('.rung').forEach(r => r.classList.remove('lit','top'));
    setTimeout(() => a.focus({preventScroll:true}), 40);
    startTimer(timeFor(q));
  }
  function updateWC(){ const a=$('#answer'), n=a.value.trim()?a.value.trim().split(/\s+/).length:0; $('#wc').textContent = S && S.len!=='short' ? n+' word'+(n===1?'':'s')+' · Enter to submit' : 'Enter to submit'; }
  $('#answer').addEventListener('input', updateWC);
  function startTimer(secs){
    cancelAnimationFrame(timerRAF);
    const end=performance.now()+secs*1000, ring=$('#timerRing'), bar=$('#tbarFill'), C=2*Math.PI*19; let last=-1;
    const tick=()=>{ const left=Math.max(0,end-performance.now()), s=Math.ceil(left/1000), f=left/(secs*1000);
      ring.style.strokeDashoffset=String(C*(1-f)); bar.style.transform='scaleX('+f+')';
      if(s!==last){ last=s; $('#hudTime').textContent=s; const warn=s<=5&&s>0; $('#timerBox').classList.toggle('warn',warn); if(warn) SFX.tick(); }
      if(left<=0){ $('#timerBox').classList.remove('warn'); SFX.timeout(); submit(true); return; }
      timerRAF=requestAnimationFrame(tick); };
    tick();
  }
  function submit(timedOut){
    if(!S || S.phase!=='q') return;
    S.phase='fb'; cancelAnimationFrame(timerRAF); $('#timerBox').classList.remove('warn');
    const q=S.qs[S.i], ans=$('#answer').value.trim(), r=Grader.grade(q, ans), pts=r.score*10, tier=tierOf(S.subj, r.score);
    S.total+=pts; S.streak = r.score>=50 ? S.streak+1 : 0; S.bestStreak=Math.max(S.bestStreak,S.streak); setStreak();
    if(S.streak===3||S.streak===5||S.streak===8) toast('🔥 '+S.streak+' in a row!');
    S.res.push({q, ans, score:r.score, tier, hits:r.hits, missed:r.missed});
    if(!timedOut) SFX.submit(); setTimeout(()=>SFX.award(r.score),150);
    const mile = vis ? vis.award(r.score, S.total) : null;
    const fv=$('#fbView'); fv.style.setProperty('--tc', TC[r.score]);
    $('#fbScore').textContent=r.score; $('#fbTier').textContent=tier; $('#fbPts').textContent='+'+fmt(pts)+' pts · total '+fmt(S.total);
    $('#fbNote').textContent=(timedOut?(ans?'⏱ Time up — auto-submitted. ':'⏱ Time up! '):'')+(r.note||'');
    $('#fbHit').innerHTML = r.hits.length ? r.hits.map((h,i)=>'<span class="mtag hit" style="animation-delay:'+(i*70)+'ms">✔ '+esc(h)+'</span>').join('') : '<span class="mtag none">—</span>';
    $('#fbMiss').innerHTML = r.missed.length ? r.missed.map((h,i)=>'<span class="mtag miss" style="animation-delay:'+(i*70)+'ms">✘ '+esc(h)+'</span>').join('') : '<span class="mtag hit">Nothing — flawless!</span>';
    $('#fbModel').textContent=q.model;
    $('#fbYour').textContent = ans ? 'You wrote: "'+(ans.length>120?ans.slice(0,120)+'…':ans)+'"' : 'No answer given.';
    $('#next').textContent = S.i===9 ? 'See results ★' : 'Next ▶';
    $('#qView').classList.add('hidden'); fv.classList.remove('hidden'); restartAnim(fv);
    countUp($('#hudScore'), S.total-pts, S.total, 900);
    $('#hudTier').textContent=tier; $('#hudTier').style.color=TC[r.score];
    const d=$$('.dot')[S.i]; d.classList.remove('cur'); d.style.background=TC[r.score];
    const idx=SCORES.indexOf(r.score); $$('.rung').forEach((el,i)=>{ if(i<=idx) setTimeout(()=>{ el.classList.add('lit'); if(i===idx) el.classList.add('top'); },i*120); });
    const pop=$('#tierPop'); pop.style.setProperty('--tc',TC[r.score]); pop.innerHTML='<div class="pt-badge">'+r.score+'</div><div class="pt-title">'+esc(tier)+'</div><div class="pt-pts">+'+fmt(pts)+' points</div><div class="pt-mile">'+(mile?esc(mile):'')+'</div>'; pop.classList.remove('show'); void pop.offsetWidth; pop.classList.add('show');
    if(r.score===100) confetti(36);
    setTimeout(()=>$('#next').focus({preventScroll:true}),60);
  }

  /* ---------- results ---------- */
  function finish(){
    S.phase='done'; cancelAnimationFrame(timerRAF);
    const headline = vis ? vis.headline() : ''; stopGame();
    const tot=S.total, bk='best_'+S.subj+'_'+S.len, best=store.get(bk,0), isPB = tot>best;
    if(isPB) store.set(bk,tot);
    const hk='hist_'+S.subj+'_'+S.len, hist=store.get(hk,[]).concat([tot]).slice(-12); store.set(hk,hist);
    show('results'); SFX.fanfare();
    $('#rTitle').textContent = SUBJ[S.subj].name+' · '+LEN[S.len].label+(isPB?' · New personal best!':'');
    countUp($('#rTotal'),0,tot,1800);
    const avg=tot/100; let ti=0; SCORES.forEach((s,i)=>{ if(avg>=s*0.8) ti=i; });
    $('#rRank').textContent='Final tier: '+SUBJ[S.subj].tiers[ti]; $('#rRank').style.color=TC[SCORES[ti]];
    $('#rHeadline').textContent=SUBJ[S.subj].game+' — you reached '+headline;
    $('#kAvg').textContent=Math.round(avg); $('#kPerfect').textContent=S.res.filter(r=>r.score===100).length; $('#kStreak').textContent=S.bestStreak; $('#kPB').textContent=fmt(Math.max(best,tot));
    // history sparkline
    const W=300,H=70, n=hist.length; let svg='<line x1="0" y1="'+(H-1)+'" x2="'+W+'" y2="'+(H-1)+'" stroke="rgba(255,255,255,.15)"/>';
    const pts=hist.map((v,i)=>[n<2?W/2:i*(W-20)/(n-1)+10, H-8-v/10000*(H-16)]);
    if(n>1) svg+='<polyline points="'+pts.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linejoin="round"/>';
    pts.forEach((p,i)=>svg+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+(i===n-1?5:3)+'" fill="'+(i===n-1?'var(--acc)':'#fff')+'"><title>'+fmt(hist[i])+'</title></circle>');
    $('#hist').innerHTML=svg;
    const topics={}; S.res.forEach(r=>{ (topics[r.q.topic]=topics[r.q.topic]||[]).push(r.score); });
    const avgT=Object.entries(topics).map(([t,a])=>[t,a.reduce((x,y)=>x+y,0)/a.length]);
    const strong=avgT.filter(([,a])=>a>=50).sort((a,b)=>b[1]-a[1]), weak=avgT.filter(([,a])=>a<50).sort((a,b)=>a[1]-b[1]);
    $('#rStrong').innerHTML = strong.length ? strong.map(([t,a])=>'<li><b>'+esc(t)+'</b> — avg '+Math.round(a)+'</li>').join('') : '<li>No topic hit 50+ yet — keep going!</li>';
    $('#rWeak').innerHTML = weak.length ? weak.map(([t,a])=>{ const miss=S.res.filter(r=>r.q.topic===t).flatMap(r=>r.missed).slice(0,2); return '<li><b>'+esc(t)+'</b> — avg '+Math.round(a)+(miss.length?' <span class="hint">(missed: '+esc(miss.join('; '))+')</span>':'')+'</li>'; }).join('') : '<li>Nothing — every topic scored 50+. 🔥</li>';
    $('#rBreak').innerHTML = S.res.map((r,i)=>'<details class="brow" style="animation-delay:'+(i*50)+'ms"><summary><span>'+(i+1)+'</span><div>'+esc(r.q.q)+'<div class="bar" style="width:'+r.score+'%;background:'+TC[r.score]+';animation-delay:'+(300+i*60)+'ms"></div></div><span class="sc" style="color:'+TC[r.score]+'">'+fmt(r.score*10)+'</span></summary>'
      +'<div class="detail"><b>You:</b> '+(r.ans?esc(r.ans):'<i>no answer</i>')+'<br><b>Model:</b> '+esc(r.q.model)+(r.missed.length?'<br><b>Missed:</b> '+esc(r.missed.join('; ')):'')+'</div></details>').join('');
    if(tot>=5000) confetti(110);
  }
  async function share(){
    if(!S) return; const blocks={5:'⬜',10:'🟩',20:'🟧',50:'🟪',100:'🟨'};
    const txt='COGGLE · '+SUBJ[S.subj].name+' ('+LEN[S.len].label+') — '+fmt(S.total)+'/10,000\n'+S.res.map(r=>blocks[r.score]).join('');
    try{ await navigator.clipboard.writeText(txt); toast('Result copied 📋'); }catch(e){ prompt('Copy your result:', txt); }
  }

  /* ---------- controls ---------- */
  $('#submit').addEventListener('click', () => submit(false));
  $('#next').addEventListener('click', () => { if(S && S.phase==='fb'){ SFX.click(); nextQ(); } });
  $('#answer').addEventListener('keydown', e => { if(e.key==='Enter' && !e.shiftKey){ e.preventDefault(); e.stopPropagation(); submit(false); } });
  document.addEventListener('keydown', e => {
    if(e.key==='Enter' && S && S.phase==='fb' && document.activeElement!==$('#next')){ e.preventDefault(); nextQ(); }
    if(e.key==='Escape' && S && $('#game').classList.contains('active')){ if(confirm('Quit this session?')) goHome(); }
    if((e.key==='m'||e.key==='M') && document.activeElement!==$('#answer')) toggleMute();
  });
  $('#replay').addEventListener('click', () => { SFX.click(); startGame(S.subj, S.len); });
  $('#share').addEventListener('click', share);
  $('#home2').addEventListener('click', () => { SFX.click(); goHome(); });
  $('#quit').addEventListener('click', () => { if(confirm('Quit this session?')) goHome(); });
  function toggleMute(){ const m=SFX.toggle(); $('#mute').textContent=m?'🔇':'🔊'; }
  $('#mute').addEventListener('click', toggleMute); $('#mute').textContent = SFX.muted ? '🔇' : '🔊';

  HomeBG($('#homeBg')); GearTitle($('#gearTitle'));
  renderBests();
  window.__coggle = { get state(){ return S; }, startGame, submit, nextQ }; // test hook
})();
