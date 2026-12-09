/* TRILLION – game controller */
(function(){
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const SCORES = [5,10,20,50,100];
  const SUBJ = {
    physics:  {name:'Physics',  game:'Rocket to the Milky Way', tiers:['Nebula','Main Sequence','Red Giant','Supernova','Black Hole']},
    maths:    {name:'Maths',    game:'Through the Ages', tiers:['Integer','Rational','Irrational','Transcendental','Imaginary']},
    economics:{name:'Economics',game:'Treasure Dig', tiers:['Price Taker','Market Maker','Oligopolist','Monopolist','Black Swan']}
  };
  // Timers per earlier user request: Short 10s / Medium 30s / Long 60s
  const LEN = {short:{label:'Short',secs:10}, medium:{label:'Medium',secs:30}, long:{label:'Long',secs:60}};
  const TIER_COL = {5:'#7aa2ff',10:'#7dffb0',20:'#ffb347',50:'#ff5edb',100:'#ffffff'};
  const tierOf = (subj, s) => SUBJ[subj].tiers[SCORES.indexOf(s)];
  const fmt = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const store = { get(k,d){ try{ const v=localStorage.getItem(k); return v==null?d:JSON.parse(v); }catch(e){ return d; } }, set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} } };

  let S = null, vis = null, homeStop = null, timerRAF = 0, statsTimer = 0;

  /* ---------- screens ---------- */
  function show(id){ $$('.screen').forEach(s => s.classList.toggle('active', s.id === id)); document.body.classList.toggle('playing', id !== 'home'); }
  function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove('show'),2200); }

  /* ---------- home ---------- */
  let pickedSubj = null;
  function renderBests(){ const parts=[]; for(const s in SUBJ) for(const l in LEN){ const b=store.get('trillion_best_'+s+'_'+l,null); if(b!=null) parts.push(SUBJ[s].name+' '+LEN[l].label+': '+fmt(b)); }
    $('#bests').textContent = parts.length ? 'Best — ' + parts.join(' · ') : ''; }
  function goHome(){ stopGame(); document.body.dataset.subject=''; pickedSubj=null; $('#stepSubject').classList.remove('hidden'); $('#stepLength').classList.add('hidden'); renderBests(); show('home'); }
  $$('.subj').forEach(b => b.addEventListener('click', () => { SFX.click(); pickedSubj=b.dataset.subject; document.body.dataset.subject=pickedSubj;
    $('#stepSubject').classList.add('hidden'); $('#stepLength').classList.remove('hidden'); }));
  $$('.len').forEach(b => b.addEventListener('click', () => { SFX.click(); startGame(pickedSubj, b.dataset.len); }));
  $('#backSubj').addEventListener('click', () => { document.body.dataset.subject=''; $('#stepLength').classList.add('hidden'); $('#stepSubject').classList.remove('hidden'); });
  $$('.time').forEach(p => p.textContent = '⏱ ' + LEN[p.dataset.t].secs + ' seconds each');

  /* ---------- question selection (no repeats until pool exhausted) ---------- */
  function pickQuestions(subj, len){
    const pool = (window.QUESTIONS||[]).filter(q => q.subject===subj && q.length===len);
    const key = 'trillion_seen_'+subj+'_'+len; let seen = store.get(key, []);
    const shuffle = a => { for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
    let fresh = shuffle(pool.filter(q => !seen.includes(q.id)));
    let chosen = fresh.slice(0,10);
    if(chosen.length < 10){ // pool exhausted: start a new cycle
      const extra = shuffle(pool.filter(q => !chosen.includes(q))).slice(0, 10-chosen.length);
      seen = []; chosen = chosen.concat(extra);
    }
    store.set(key, seen.concat(chosen.map(q=>q.id)).filter((v,i,a)=>a.indexOf(v)===i));
    return chosen.sort((a,b) => a.diff - b.diff); // difficulty rises gradually
  }

  /* ---------- game ---------- */
  function startGame(subj, len){
    stopGame();
    S = {subj, len, qs: pickQuestions(subj, len), i: -1, total: 0, res: [], phase: 'q', lastTier: '—'};
    document.body.dataset.subject = subj;
    $('#hudSubj').textContent = SUBJ[subj].name; $('#hudGame').textContent = SUBJ[subj].game;
    $('#hudScore').textContent = '0'; $('#hudTier').textContent = '—';
    buildLadder(); drawStairs();
    show('game');
    requestAnimationFrame(() => { vis = Visuals.create(subj, $('#stage')); updateStats(); statsTimer = setInterval(updateStats, 120); nextQ(); });
  }
  function stopGame(){ cancelAnimationFrame(timerRAF); clearInterval(statsTimer); if(vis){ vis.stop(); vis=null; } }
  function updateStats(){ if(!vis) return; $('#stats').innerHTML = vis.stats().map(s => '<div class="stat"><small>'+esc(s.l)+'</small><b>'+esc(s.v)+'</b></div>').join(''); }

  function nextQ(){
    S.i++; if(S.i >= S.qs.length) return finish();
    const q = S.qs[S.i]; S.phase = 'q';
    $('#hudQ').textContent = (S.i+1) + '/10'; $('#qbarFill').style.width = (S.i*10) + '%';
    $('#qTopic').textContent = q.topic; $('#qDiff').textContent = '★'.repeat(q.diff) + '☆'.repeat(3-q.diff);
    $('#qText').textContent = q.q;
    const a = $('#answer'); a.value=''; a.rows = S.len==='short'?1:(S.len==='medium'?3:6);
    a.placeholder = S.len==='short' ? 'One word / short answer…' : (S.len==='medium' ? 'A sentence or two…' : 'About 3 sentences or a worked method…');
    $('#fb').classList.add('hidden'); const qc=$('#qcard'); qc.classList.remove('hidden'); qc.style.animation='none'; void qc.offsetWidth; qc.style.animation='';
    resetLadder();
    setTimeout(() => a.focus(), 50);
    startTimer(LEN[S.len].secs);
  }
  function startTimer(secs){
    cancelAnimationFrame(timerRAF);
    const end = performance.now() + secs*1000, ring = $('#timerRing'), C = 2*Math.PI*19; let lastSec = secs+1;
    const tick = () => { const left = Math.max(0, end - performance.now()), s = Math.ceil(left/1000);
      ring.style.strokeDashoffset = String(C * (1 - left/(secs*1000)));
      if(s !== lastSec){ lastSec = s; $('#hudTime').textContent = s; $('.timer').classList.toggle('warn', s <= 5 && s > 0); if(s<=5 && s>0) SFX.tick(); }
      if(left <= 0){ $('.timer').classList.remove('warn'); SFX.timeout(); submit(true); return; }
      timerRAF = requestAnimationFrame(tick); };
    tick();
  }
  function submit(timedOut){
    if(!S || S.phase !== 'q') return;
    S.phase = 'fb'; cancelAnimationFrame(timerRAF); $('.timer').classList.remove('warn');
    const q = S.qs[S.i], ans = $('#answer').value.trim();
    const r = Grader.grade(q, ans);
    const pts = r.score * 10; S.total += pts;
    const tier = tierOf(S.subj, r.score);
    S.res.push({q, ans, score: r.score, tier, hits: r.hits, missed: r.missed});
    if(!timedOut) SFX.submit();
    setTimeout(() => SFX.award(r.score), 150);
    vis && vis.award(r.score, S.total);
    // feedback panel
    const fb = $('#fb'); fb.style.setProperty('--tc', TIER_COL[r.score]);
    $('#fbScore').textContent = r.score; $('#fbTier').textContent = tier; $('#fbPts').textContent = '+' + fmt(pts) + ' pts · total ' + fmt(S.total);
    $('#fbNote').textContent = (timedOut && !ans ? '⏱ Time up! ' : (timedOut ? '⏱ Time up — answer auto-submitted. ' : '')) + (r.note||'');
    $('#fbHit').innerHTML = r.hits.length ? r.hits.map((h,i) => '<li style="animation-delay:'+(i*80)+'ms">✔ '+esc(h)+'</li>').join('') : '<li class="hint">—</li>';
    $('#fbMiss').innerHTML = r.missed.length ? r.missed.map((h,i) => '<li style="animation-delay:'+(i*80)+'ms">✘ '+esc(h)+'</li>').join('') : '<li style="color:var(--good)">Nothing — flawless!</li>';
    $('#fbModel').textContent = q.model;
    $('#fbYour').textContent = ans ? 'You: "' + (ans.length>90 ? ans.slice(0,90)+'…' : ans) + '"' : 'No answer given';
    $('#next').textContent = S.i === 9 ? 'See results ★' : 'Next ▶';
    $('#qcard').classList.add('hidden'); fb.classList.remove('hidden'); fb.style.animation='none'; void fb.offsetWidth; fb.style.animation='';
    $('#qbarFill').style.width = ((S.i+1)*10) + '%';
    countUp($('#hudScore'), S.total - pts, S.total, 900);
    $('#hudTier').textContent = tier; $('#hudTier').style.color = TIER_COL[r.score];
    climbLadder(r.score); drawStairs();
    const pop = $('#tierPop'); pop.innerHTML = esc(tier) + '<small>+' + fmt(pts) + '</small>'; pop.style.color = TIER_COL[r.score]; pop.classList.remove('show'); void pop.offsetWidth; pop.classList.add('show');
    if(r.score === 100) confetti(40);
    setTimeout(() => $('#next').focus(), 60);
  }
  function countUp(el, from, to, ms){ const t0 = performance.now(); const f = t => { const k = Math.min(1, (t-t0)/ms), e = 1-Math.pow(1-k,3); el.textContent = fmt(from + (to-from)*e); if(k<1) requestAnimationFrame(f); }; requestAnimationFrame(f); }

  /* ---------- climb scale ---------- */
  function buildLadder(){ $('#ladder').innerHTML = SCORES.map((s,i) => '<div class="rung" data-s="'+s+'"><b>'+s+'</b>'+esc(SUBJ[S.subj].tiers[i])+'</div>').join(''); }
  function resetLadder(){ $$('.rung').forEach(r => r.classList.remove('lit','top')); }
  function climbLadder(score){ const idx = SCORES.indexOf(score); $$('.rung').forEach((r,i) => { if(i<=idx) setTimeout(() => { r.classList.add('lit'); if(i===idx) r.classList.add('top'); SFX.tick(); }, i*140); }); }
  function drawStairs(){ const svg = $('#stairs'); if(!S) return; let h = '', cum = 0, pts = [];
    for(let i=0;i<10;i++){ const x = i*30+3, r = S.res[i];
      if(r){ const bh = 8 + Math.log10(r.score/5+1)/Math.log10(21)*44; cum += r.score*10; h += '<rect x="'+x+'" y="'+(58-bh)+'" width="24" height="'+bh+'" rx="3" fill="'+TIER_COL[r.score]+'" opacity=".85"/>'; }
      else h += '<rect x="'+x+'" y="54" width="24" height="4" rx="2" fill="rgba(255,255,255,.15)"/>';
      if(r) pts.push((x+12)+','+(58 - cum/10000*56)); }
    if(pts.length) h += '<polyline points="'+pts.join(' ')+'" fill="none" stroke="var(--acc2)" stroke-width="2"/>';
    svg.innerHTML = h; }

  /* ---------- results ---------- */
  function finish(){
    S.phase = 'done'; cancelAnimationFrame(timerRAF);
    const headline = vis ? vis.headline() : ''; stopGame();
    const tot = S.total, key = 'trillion_best_'+S.subj+'_'+S.len, best = store.get(key, 0);
    if(tot > best){ store.set(key, tot); setTimeout(() => toast('🏆 New personal best!'), 1500); }
    show('results'); SFX.fanfare();
    countUp($('#rTotal'), 0, tot, 1800);
    const avg = tot/100; let ti = 0; SCORES.forEach((s,i) => { if(avg >= s*0.8) ti = i; });
    $('#rRank').textContent = 'Final tier: ' + SUBJ[S.subj].tiers[ti]; $('#rRank').style.color = TIER_COL[SCORES[ti]];
    $('#rHeadline').textContent = SUBJ[S.subj].game + ' finished at ' + headline + ' · ' + LEN[S.len].label + ' questions';
    const topics = {}; S.res.forEach(r => { (topics[r.q.topic] = topics[r.q.topic] || []).push(r.score); });
    const avgT = Object.entries(topics).map(([t,a]) => [t, a.reduce((x,y)=>x+y,0)/a.length]);
    const strong = avgT.filter(([,a]) => a >= 50).sort((a,b)=>b[1]-a[1]), weak = avgT.filter(([,a]) => a < 50).sort((a,b)=>a[1]-b[1]);
    $('#rStrong').innerHTML = strong.length ? strong.map(([t,a]) => '<li><b>'+esc(t)+'</b> — avg '+Math.round(a)+'</li>').join('') : '<li>Keep going — no topic hit 50+ yet.</li>';
    $('#rWeak').innerHTML = weak.length ? weak.map(([t,a]) => { const miss = S.res.filter(r=>r.q.topic===t).flatMap(r=>r.missed).slice(0,2); return '<li><b>'+esc(t)+'</b> — avg '+Math.round(a)+(miss.length?' <span class="hint">(missed: '+esc(miss.join('; '))+')</span>':'')+'</li>'; }).join('') : '<li>Nothing! Every topic scored 50+. 🔥</li>';
    $('#rBreak').innerHTML = S.res.map((r,i) => '<div class="brow" style="animation-delay:'+(i*60)+'ms"><span>'+(i+1)+'</span><div>'+esc(r.q.q)+'<div class="bar" style="width:'+r.score+'%;background:'+TIER_COL[r.score]+';animation-delay:'+(300+i*60)+'ms"></div></div><span class="sc" style="color:'+TIER_COL[r.score]+'">'+fmt(r.score*10)+'</span></div>').join('');
    if(tot >= 5000) confetti(120);
  }
  function confetti(n){ const cols=['#5cc8ff','#ff5edb','#ffd166','#3ef08a','#a66bff','#fff']; for(let i=0;i<n;i++){ const d=document.createElement('div'); d.className='confetti'; d.style.left=Math.random()*100+'vw'; d.style.background=cols[i%cols.length]; d.style.animationDuration=(1.8+Math.random()*2)+'s'; d.style.animationDelay=(Math.random()*0.6)+'s'; document.body.appendChild(d); setTimeout(()=>d.remove(),4600); } }

  /* ---------- controls ---------- */
  $('#submit').addEventListener('click', () => submit(false));
  $('#next').addEventListener('click', () => { if(S && S.phase==='fb'){ SFX.click(); nextQ(); } });
  $('#answer').addEventListener('keydown', e => { if(e.key==='Enter' && !e.shiftKey){ e.preventDefault(); e.stopPropagation(); submit(false); } });
  document.addEventListener('keydown', e => {
    if(e.key==='Enter' && S && S.phase==='fb' && document.activeElement !== $('#next')){ e.preventDefault(); nextQ(); }
    if((e.key==='m'||e.key==='M') && document.activeElement !== $('#answer')) toggleMute();
  });
  $('#replay').addEventListener('click', () => { SFX.click(); startGame(S.subj, S.len); });
  $('#home2').addEventListener('click', () => { SFX.click(); goHome(); });
  $('#quit').addEventListener('click', () => { if(confirm('Quit this session?')) goHome(); });
  function toggleMute(){ const m = SFX.toggle(); $('#mute').textContent = m ? '🔇' : '🔊'; }
  $('#mute').addEventListener('click', toggleMute); $('#mute').textContent = SFX.muted ? '🔇' : '🔊';

  homeStop = HomeBG($('#homeBg'));
  renderBests();
  window.__trillion = { get state(){ return S; }, startGame, submit, nextQ }; // test hook
})();
