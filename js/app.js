/* COGGLE — game controller */
(function(){
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const SCORES = [5,10,20,50,100];
  const SUBJ = {
    maths:     {name:'Maths',     icon:'∑', game:'Through the Ages',        label:'THE CHRONICLE',   tiers:['Integer','Rational','Irrational','Transcendental','Imaginary']},
    physics:   {name:'Physics',   icon:'🚀', game:'Rocket to the Milky Way', label:'MISSION CONTROL', tiers:['Nebula','Main Sequence','Red Giant','Supernova','Black Hole']},
    chemistry: {name:'Chemistry', icon:'⚗️', game:'Cog Tower', label:'LAB NOTES',     tiers:['Atom','Molecule','Compound','Catalyst','Nobel Laureate']},
    biology:   {name:'Biology',   icon:'🧬', game:'Cog Tower', label:'FIELD JOURNAL', tiers:['Cell','Tissue','Organ','Organism','Ecosystem']},
    economics: {name:'Economics', icon:'📈', game:'Treasure Dig', label:'DIG LOG',     tiers:['Price Taker','Market Maker','Oligopolist','Monopolist','Black Swan']},
    englit:    {name:'English Literature', icon:'📖', game:'Cog Tower', label:'MARGIN NOTES', tiers:['Reader','Critic','Scholar','Laureate','Shakespeare']},
    englang:   {name:'English Language',   icon:'✒️', game:'Cog Tower', label:'THE DRAFT',    tiers:['Word','Phrase','Sentence','Rhetoric','Wordsmith']},
    rs:        {name:'Religious Studies',  icon:'🕊️', game:'Cog Tower', label:'THE SCROLL',   tiers:['Seeker','Pilgrim','Scholar','Sage','Enlightened']},
    sociology: {name:'Sociology', icon:'👥', game:'Cog Tower', label:'FIELD NOTES',   tiers:['Individual','Group','Institution','Society','Durkheim']},
    history:   {name:'History',   icon:'🏛️', game:'Cog Tower', label:'THE ARCHIVE',   tiers:['Footnote','Chronicle','Era','Empire','Legend']}
  };
  const LEVELS = {gcse:'GCSE', alevel:'A-level'}, BOARDS = {aqa:'AQA', edexcel:'Edexcel'};
  const PLANS = {free:{name:'Free',price:'£0',limit:1}, basic:{name:'Basic',price:'£1/month',limit:3}, pro:{name:'Pro',price:'£5/month',limit:Infinity}};
  const courseKey = c => c.subj+'|'+c.level+'|'+c.board;
  const courseName = c => SUBJ[c.subj].name+' · '+LEVELS[c.level]+' · '+BOARDS[c.board];
  const bankFor = c => (window.QUESTIONS||[]).filter(q => q.subject===c.subj && q.level===c.level && q.boards.includes(c.board));
  const hasBank = (subj, level) => (window.QUESTIONS||[]).some(q => q.subject===subj && (!level || q.level===level));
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

  const PASS = 20; // a "wrong" answer = under half the mark points (score 5 or 10)
  const dayKey = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const today = () => dayKey(new Date());
  const daysAgo = n => { const d=new Date(); d.setHours(12,0,0,0); d.setDate(d.getDate()-n); return d; };
  const playedToday = c => store.get('played_'+courseKey(c), '') === today();
  const untilMidnight = () => { const d=new Date(), m=new Date(d); m.setHours(24,0,0,0); const mins=Math.ceil((m-d)/60000); return mins>=60 ? Math.floor(mins/60)+'h '+(mins%60)+'m' : mins+'m'; };
  const visTotal = t => 10000*(1-Math.exp(-t/6000)); // unlimited score -> 0..10000 progress for the scene
  let S_remaining = 0, S = null, vis = null, timerRAF = 0, statsTimer = 0, introTimers = [];

  /* ---------- helpers ---------- */
  function show(id){ $$('.screen').forEach(s => s.classList.toggle('active', s.id === id)); document.body.classList.toggle('playing', id !== 'home'); }
  function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove('show'),2200); }
  function restartAnim(el){ el.style.animation='none'; void el.offsetWidth; el.style.animation=''; }
  function countUp(el, from, to, ms){ const t0=performance.now(); const f=t=>{ const k=Math.min(1,(t-t0)/ms), e=1-Math.pow(1-k,3); el.textContent=fmt(from+(to-from)*e); if(k<1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
  function confetti(n){ const cols=['#22d3ee','#ff4fa3','#facc15','#4ade80','#b15cff','#fff']; for(let i=0;i<n;i++){ const d=document.createElement('div'); d.className='confetti'; d.style.left=Math.random()*100+'vw'; d.style.background=cols[i%cols.length]; d.style.animationDuration=(1.8+Math.random()*2)+'s'; d.style.animationDelay=(Math.random()*0.6)+'s'; document.body.appendChild(d); setTimeout(()=>d.remove(),4800); } }

  /* ---------- account / plan (stored in this browser; real billing needs a server — see js/config.js) ---------- */
  const account = () => store.get('account', {plan:'free', courses:[]});
  const saveAccount = ac => store.set('account', ac);
  const canPlay = c => account().courses.includes(courseKey(c));
  function renderPlan(){ const ac=account(), p=PLANS[ac.plan];
    $('#planBar').innerHTML = '<span class="plan-badge plan-'+ac.plan+'">'+p.name+'</span><span class="plan-use">'+(p.limit===Infinity?'Unlimited subjects':ac.courses.length+' / '+p.limit+' subject'+(p.limit>1?'s':'')+' used')+'</span>'
      + (ac.courses.length?'<span class="plan-courses">'+ac.courses.map(k=>{ const [s,l,b]=k.split('|'); return esc(courseName({subj:s,level:l,board:b})); }).join(' · ')+'</span>':'')
      + (ac.plan!=='pro'?'<button class="btn small" id="upgradeBtn">Upgrade</button>':'<button class="link small" id="upgradeBtn">Manage plan</button>');
    $('#upgradeBtn').onclick = () => openPlans(); }
  function openPlans(reason){ const ac=account(); $('#planReason').textContent = reason || 'Play more subjects every day.';
    $('#planCards').innerHTML = Object.entries(PLANS).map(([k,p])=>'<div class="plan-card'+(k===ac.plan?' current':'')+'"><h3>'+p.name+'</h3><div class="price">'+p.price+'</div><p>'+(p.limit===Infinity?'Unlimited subjects':p.limit+' subject'+(p.limit>1?'s':''))+'</p><p class="hint">One run per subject per day · all question lengths</p>'
      +(k===ac.plan?'<button class="btn ghost" disabled>Current plan</button>':k==='free'?'':'<button class="btn" data-buy="'+k+'">Choose '+p.name+'</button>')+'</div>').join('');
    $$('[data-buy]').forEach(b => b.onclick = () => buy(b.dataset.buy));
    $('#plans').classList.add('show'); }
  function buy(plan){ const link=(window.COGGLE_CONFIG||{}).paymentLinks?.[plan];
    if(link){ window.open(link, '_blank', 'noopener'); toast('Complete payment in the new tab'); }
    else toast('Payments are not switched on yet — coming soon!'); }
  $('#plansClose').onclick = () => $('#plans').classList.remove('show');
  $('#plans').addEventListener('click', e => { if(e.target.id==='plans') $('#plans').classList.remove('show'); });

  /* ---------- daily streak: consecutive days with at least one answered question ---------- */
  const daily = () => { const d=store.get('daily', {last:'', count:0, best:0, days:[]}); d.days=d.days||[];
    // a streak is still alive if the last play was today or yesterday
    d.alive = d.last===today() || d.last===dayKey(daysAgo(1)); d.current = d.alive ? d.count : 0; return d; };
  function recordDay(){ const d=daily(), t=today(); if(d.last===t) return null;
    const count = d.last===dayKey(daysAgo(1)) ? d.count+1 : 1, best=Math.max(d.best||0, count);
    store.set('daily', {last:t, count, best, days:d.days.filter(x=>x!==t).concat([t]).slice(-60)});
    return {count, best, isBest: count>(d.best||0) && count>1}; }
  const DOW = ['S','M','T','W','T','F','S'];
  function renderDaily(){ const d=daily(), t=today(), playedT=d.last===t, n=d.current;
    const week = [6,5,4,3,2,1,0].map(i => { const day=daysAgo(i), k=dayKey(day), on=d.days.includes(k);
      return '<span class="ds-day'+(on?' on':'')+(i===0?' today':'')+'" title="'+k+(on?' · played':'')+'"><i>'+(on?'🔥':'')+'</i><small>'+DOW[day.getDay()]+'</small></span>'; }).join('');
    const msg = playedT ? 'Done for today ✓ — come back tomorrow to make it '+(n+1)+'.'
      : n ? 'Answer a question today to keep your '+n+'-day streak · '+untilMidnight()+' left'
      : (d.best ? 'Your streak ended — start a new one today!' : 'Answer a question today to start a streak.');
    const el=$('#dailyStreak'); el.classList.toggle('at-risk', !playedT && n>0); el.classList.toggle('done', playedT);
    el.innerHTML = '<div class="ds-count"><span class="ds-flame">🔥</span><b>'+n+'</b><small>day'+(n===1?'':'s')+'<br>streak</small></div>'
      + '<div class="ds-mid"><div class="ds-week">'+week+'</div><p class="ds-msg">'+esc(msg)+'</p></div>'
      + '<div class="ds-best"><small>Best</small><b>'+(d.best||0)+'</b></div>'; }

  /* ---------- home: subject -> level -> board -> length ---------- */
  let pick = {};
  const STEPS = ['stepSubject','stepLevel','stepBoard','stepLength'];
  function goStep(id){ STEPS.forEach(s => $('#'+s).classList.toggle('hidden', s!==id)); restartAnim($('#'+id));
    $('#crumbs').innerHTML = [pick.subj&&SUBJ[pick.subj].name, pick.level&&LEVELS[pick.level], pick.board&&BOARDS[pick.board]].filter(Boolean).map(esc).join(' › '); }
  function renderSubjects(){
    $('#subjGrid').innerHTML = Object.entries(SUBJ).map(([k,s]) => { const ok=hasBank(k);
      return '<button class="card subj tile'+(ok?'':' soon')+'" data-subject="'+k+'"><span class="tile-ico">'+s.icon+'</span><h3>'+esc(s.name)+'</h3>'+(ok?'':'<span class="soon-tag">Coming soon</span>')+'</button>'; }).join('');
    $$('.subj').forEach(b => b.onclick = () => { const k=b.dataset.subject; if(!hasBank(k)){ toast(SUBJ[k].name+' questions are coming soon'); return; }
      SFX.click(); pick={subj:k}; document.body.dataset.subject=k;
      $$('.lvl').forEach(l => { const ok=hasBank(k,l.dataset.level); l.classList.toggle('soon',!ok); l.querySelector('.soon-tag').classList.toggle('hidden',ok); });
      goStep('stepLevel'); }); }
  $$('.lvl').forEach(b => b.onclick = () => { if(b.classList.contains('soon')){ toast(LEVELS[b.dataset.level]+' '+SUBJ[pick.subj].name+' is coming soon'); return; } SFX.click(); pick.level=b.dataset.level; delete pick.board; goStep('stepBoard'); renderBoards(); });
  function renderBoards(){ $$('.brd').forEach(b => { const c={...pick, board:b.dataset.board}, n=bankFor(c).length, locked=playedToday(c);
      b.classList.toggle('locked', locked); b.querySelector('.brd-info').textContent = locked ? '✓ Played today · back in '+untilMidnight() : n+' questions'; }); }
  $$('.brd').forEach(b => b.onclick = () => { const c={...pick, board:b.dataset.board};
    if(playedToday(c)){ toast('Already played today — back in '+untilMidnight()); return; }
    if(!canPlay(c)){ const ac=account(), lim=PLANS[ac.plan].limit;
      if(ac.courses.length >= lim){ openPlans('Your '+PLANS[ac.plan].name+' plan includes '+lim+' subject'+(lim>1?'s':'')+'. Upgrade to add '+courseName(c)+'.'); return; }
      if(!confirm('Add '+courseName(c)+' to your plan?'+(lim===1?' On the Free plan this will be your only subject.':' You\'ll have '+(lim-ac.courses.length-1)+' slot(s) left.'))) return;
      ac.courses.push(courseKey(c)); saveAccount(ac); renderPlan(); }
    SFX.click(); pick.board=b.dataset.board; renderPBs(); goStep('stepLength'); });
  $$('.back').forEach(b => b.onclick = () => { const i=STEPS.indexOf(STEPS.find(s=>!$('#'+s).classList.contains('hidden')));
    if(i===1){ pick={}; document.body.dataset.subject=''; } if(i===2) delete pick.level; if(i===3) delete pick.board; goStep(STEPS[Math.max(0,i-1)]); if(i===3) renderBoards(); });
  function renderBests(){
    const all=store.get('scores',[]).filter(r=>r.level), ac=account();
    const keys=[...new Set(ac.courses.concat(all.map(r=>r.subj+'|'+r.level+'|'+r.board)))].slice(0,6);
    $('#hsSubjects').innerHTML = keys.length ? keys.map(k=>{ const [s,l,bd]=k.split('|'), mine=all.filter(r=>r.subj===s&&r.level===l&&r.board===bd), b=mine.length?Math.max(...mine.map(r=>r.total)):null, q=mine.length?Math.max(...mine.map(r=>r.n)):0;
      return '<div class="hs-sub" data-s="'+s+'"><small>'+esc(SUBJ[s].name)+' · '+LEVELS[l]+' · '+BOARDS[bd]+'</small><b>'+(b==null?'—':fmt(b))+'</b><span>'+(q?'best run '+q+' Qs':'not played yet')+'</span></div>'; }).join('') : '';
    $('#hsTable').innerHTML = all.length ? all.slice(0,10).map((r,i)=>'<li><span class="hs-rank">'+(i+1)+'</span><span class="hs-subj" data-s="'+r.subj+'">'+esc(courseName(r))+' · '+LEN[r.len].label+'</span><span class="hs-q">'+r.n+' Qs</span><span class="hs-date">'+esc(r.date)+'</span><b>'+fmt(r.total)+'</b></li>').join('') : '<li class="hs-empty">No runs yet — your best scores will appear here.</li>'; }
  function renderPBs(){ const all=store.get('scores',[]); $$('.pb').forEach(p => { const m=all.filter(r=>r.subj===pick.subj&&r.level===pick.level&&r.board===pick.board&&r.len===p.dataset.pb); p.textContent = m.length ? 'Best: '+fmt(m[0].total) : ''; }); }
  function goHome(){ stopGame(); S=null; document.body.dataset.subject=''; pick={}; goStep('stepSubject'); renderSubjects(); renderBests(); renderPlan(); renderDaily(); show('home'); }
  $$('.len').forEach(b => b.addEventListener('click', () => { const c={subj:pick.subj, level:pick.level, board:pick.board}; if(playedToday(c)||!canPlay(c)){ goHome(); return; } SFX.click(); startGame(c, b.dataset.len); }));
  $$('.time').forEach(p => p.textContent = '⏱ ' + RANGE[p.dataset.t] + ' per question');
  setInterval(() => { if($('#home').classList.contains('active')){ renderBests(); renderDaily(); if(pick.level) renderBoards(); } }, 30000);
  $('#resetProgress').addEventListener('click', () => { if(!confirm('Reset best scores, history and seen questions? (Your plan, subjects and daily streak are kept.)')) return;
    Object.keys(localStorage).filter(k => k.startsWith(KEY) && k !== KEY+'muted' && k !== KEY+'account' && k !== KEY+'daily' && !k.startsWith(KEY+'played_')).forEach(k => localStorage.removeItem(k)); renderBests(); toast('Progress reset'); });

  /* ---------- question selection: no repeats until the pool is used up ---------- */
  function pickQuestions(c, len){
    const pool = bankFor(c).filter(q => q.length===len);
    const asked = store.get('asked_'+c.subj+'_'+c.level+'_'+len, {});
    const shuffle = x => { for(let i=x.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [x[i],x[j]]=[x[j],x[i]]; } return x; };
    // never-asked first, then longest-ago; within each, easy -> hard so difficulty rises through the run
    const fresh = shuffle(pool.filter(q => !(q.id in asked))).sort((x,y) => x.diff - y.diff);
    const old = shuffle(pool.filter(q => q.id in asked)).sort((x,y) => asked[x.id] - asked[y.id]);
    S_remaining = fresh.length;
    return fresh.concat(old.sort((x,y) => x.diff - y.diff));
  }
  function markAsked(q){ const k='asked_'+q.subject+'_'+q.level+'_'+q.length, asked=store.get(k,{}), tick=store.get('tick',0)+1; store.set('tick',tick); asked[q.id]=tick; store.set(k,asked); }

  /* ---------- game ---------- */
  function startGame(c, len){
    stopGame(); const subj=c.subj;
    S = {subj, level:c.level, board:c.board, len, qs: pickQuestions(c, len), i:-1, total:0, res:[], phase:'intro', streak:0, bestStreak:0, over:false};
    store.set('played_'+courseKey(c), today()); // the day's attempt is used as soon as a run starts
    document.body.dataset.subject = subj;
    $('#hudSubj').textContent = SUBJ[subj].name; $('#hudGame').textContent = LEVELS[c.level]+' · '+BOARDS[c.board]+' · '+SUBJ[subj].game; $('#consoleLabel').textContent = SUBJ[subj].label;
    $('#hudScore').textContent = '0'; $('#hudTier').textContent = '—'; $('#hudTier').style.color=''; setStreak();
    $('#ladder').innerHTML = SCORES.map((s,i) => '<div class="rung" style="--rc:'+TC[s]+'"><b>'+s+'</b>'+esc(SUBJ[subj].tiers[i])+'</div>').join('');
    $('#dots').innerHTML = '';
    $('#qView').classList.add('hidden'); $('#fbView').classList.add('hidden');
    show('game');
    requestAnimationFrame(() => { vis = Visuals.create(subj, $('#stage')); updateStats(); statsTimer = setInterval(updateStats, 150); intro(); });
  }
  function intro(){
    const el=$('#intro'), c=$('#introCount'); $('#introGame').textContent = SUBJ[S.subj].game; toast('Keep going until you miss one — one run per subject per day!'); el.classList.add('show');
    const seq=['3','2','1','GO!']; seq.forEach((n,i) => introTimers.push(setTimeout(() => { c.textContent=n; restartAnim(c); c.classList.add('tick'); n==='GO!'?SFX.submit():SFX.tick(); }, i*650)));
    introTimers.push(setTimeout(() => { el.classList.remove('show'); nextQ(); }, seq.length*650));
  }
  function stopGame(){ cancelAnimationFrame(timerRAF); clearInterval(statsTimer); introTimers.forEach(clearTimeout); introTimers=[]; $('#intro').classList.remove('show'); if(vis){ vis.stop(); vis=null; } }
  function updateStats(){ if(!vis) return; document.body.dataset.era = vis.era(); $('#stats').innerHTML = vis.stats().map(s => '<div class="stat"><small>'+esc(s.l)+'</small><b>'+esc(s.v)+'</b></div>').join(''); }
  function setStreak(){ const s = S ? S.streak : 0; $('#hudStreak').textContent = s; $('#streakBox').classList.toggle('hot', s >= 3); }

  function nextQ(){
    if(S.over) return finish();
    S.i++; if(S.i >= S.qs.length){ S.qs = S.qs.concat(pickQuestions(S, S.len)); }
    const q = S.qs[S.i]; S.phase = 'q'; markAsked(q);
    $('#hudQ').textContent = S.i+1;
    $('#dots').insertAdjacentHTML('beforeend','<div class="dot cur"></div>'); const ds=$$('.dot'); if(ds.length>20) ds[0].remove();
    $('#qNum').textContent = 'Question '+(S.i+1);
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
    const dayUp = recordDay(); if(dayUp){ S.dayUp = dayUp; setTimeout(() => toast(dayUp.count>1 ? '🔥 '+dayUp.count+'-day streak!' : '🔥 Daily streak started!'), 2400); }
    if(!timedOut) SFX.submit(); setTimeout(()=>SFX.award(r.score),150);
    S.over = r.score < PASS;
    const mile = vis ? vis.award(r.score, visTotal(S.total)) : null;
    const fv=$('#fbView'); fv.style.setProperty('--tc', TC[r.score]);
    $('#fbScore').textContent=r.score; $('#fbTier').textContent=tier; $('#fbPts').textContent='+'+fmt(pts)+' pts · total '+fmt(S.total);
    $('#fbNote').textContent=(S.over?'❌ Missed it — that ends today\'s run. ':'')+(timedOut?(ans?'⏱ Time up — auto-submitted. ':'⏱ Time up! '):'')+(r.note||'');
    $('#fbHit').innerHTML = r.hits.length ? r.hits.map((h,i)=>'<span class="mtag hit" style="animation-delay:'+(i*70)+'ms">✔ '+esc(h)+'</span>').join('') : '<span class="mtag none">—</span>';
    $('#fbMiss').innerHTML = r.missed.length ? r.missed.map((h,i)=>'<span class="mtag miss" style="animation-delay:'+(i*70)+'ms">✘ '+esc(h)+'</span>').join('') : '<span class="mtag hit">Nothing — flawless!</span>';
    $('#fbModel').textContent=q.model;
    $('#fbYour').textContent = ans ? 'You wrote: "'+(ans.length>120?ans.slice(0,120)+'…':ans)+'"' : 'No answer given.';
    $('#next').textContent = S.over ? 'See results ★' : 'Next ▶';
    $('#qView').classList.add('hidden'); fv.classList.remove('hidden'); restartAnim(fv);
    countUp($('#hudScore'), S.total-pts, S.total, 900);
    $('#hudTier').textContent=tier; $('#hudTier').style.color=TC[r.score];
    const d=$$('.dot').at(-1); d.classList.remove('cur'); d.style.background=TC[r.score];
    const idx=SCORES.indexOf(r.score); $$('.rung').forEach((el,i)=>{ if(i<=idx) setTimeout(()=>{ el.classList.add('lit'); if(i===idx) el.classList.add('top'); },i*120); });
    const pop=$('#tierPop'); pop.style.setProperty('--tc',TC[r.score]); pop.innerHTML='<div class="pt-badge">'+r.score+'</div><div class="pt-title">'+esc(tier)+'</div><div class="pt-pts">+'+fmt(pts)+' points</div><div class="pt-mile">'+(mile?esc(mile):'')+'</div>'; pop.classList.remove('show'); void pop.offsetWidth; pop.classList.add('show');
    if(r.score===100) confetti(36);
    setTimeout(()=>$('#next').focus({preventScroll:true}),60);
  }

  /* ---------- results ---------- */
  function finish(){
    S.phase='done'; cancelAnimationFrame(timerRAF);
    const headline = vis ? vis.headline() : ''; stopGame();
    const tot=S.total, n=S.res.length, all=store.get('scores',[]), best=all.filter(r=>r.subj===S.subj&&r.level===S.level&&r.board===S.board).reduce((m,r)=>Math.max(m,r.total),0), isPB = tot>best && n>0;
    if(n){ all.push({subj:S.subj,level:S.level,board:S.board,len:S.len,total:tot,n,date:today()}); all.sort((x,y)=>y.total-x.total); store.set('scores',all.slice(0,50)); }
    const rank = n ? all.findIndex(r=>r.total===tot&&r.date===today()&&r.subj===S.subj)+1 : 0;
    const hk='hist_'+S.subj+'_'+S.level+'_'+S.board+'_'+S.len, hist=store.get(hk,[]).concat([tot]).slice(-12); store.set(hk,hist);
    show('results'); SFX.fanfare();
    $('#rTitle').textContent = courseName(S)+' · '+LEN[S.len].label+(isPB?' · New personal best!':(rank&&rank<=10?' · #'+rank+' on your high scores':''));
    countUp($('#rTotal'),0,tot,1800);
    const avg=n?tot/n/10:0; let ti=0; SCORES.forEach((s,i)=>{ if(avg>=s*0.8) ti=i; });
    $('#rRank').textContent='Final tier: '+SUBJ[S.subj].tiers[ti]; $('#rRank').style.color=TC[SCORES[ti]];
    $('#rHeadline').textContent=n+' question'+(n===1?'':'s')+' answered · '+SUBJ[S.subj].game+' reached '+headline+' · next run in '+untilMidnight();
    const dd=daily(), du=S.dayUp; $('#rDaily').innerHTML = dd.current ? '🔥 <b>'+dd.current+'-day streak</b>'+(du ? (du.isBest?' · new best!':du.count>1?' · +1 today':' · started today') : ' · already counted today')+(dd.best>dd.current?' · best '+dd.best:'') : '';
    $('#rDaily').classList.toggle('hidden', !dd.current);
    $('#kAvg').textContent=Math.round(avg); $('#kPerfect').textContent=S.res.filter(r=>r.score===100).length; $('#kStreak').textContent=n; $('#kPB').textContent=fmt(Math.max(best,tot));
    // history sparkline
    const W=300,H=70, hn=hist.length; let svg='<line x1="0" y1="'+(H-1)+'" x2="'+W+'" y2="'+(H-1)+'" stroke="rgba(255,255,255,.15)"/>';
    const pts=hist.map((v,i)=>[hn<2?W/2:i*(W-20)/(hn-1)+10, H-8-v/Math.max(1,...hist)*(H-16)]);
    if(hn>1) svg+='<polyline points="'+pts.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linejoin="round"/>';
    pts.forEach((p,i)=>svg+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+(i===hn-1?5:3)+'" fill="'+(i===hn-1?'var(--acc)':'#fff')+'"><title>'+fmt(hist[i])+'</title></circle>');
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
    const txt='COGGLE · '+courseName(S)+' ('+LEN[S.len].label+') — '+fmt(S.total)+' pts in '+S.res.length+' Qs'+(daily().current>1?' · 🔥 '+daily().current+'-day streak':'')+'\n'+S.res.map(r=>blocks[r.score]).join('');
    try{ await navigator.clipboard.writeText(txt); toast('Result copied 📋'); }catch(e){ prompt('Copy your result:', txt); }
  }

  /* ---------- controls ---------- */
  $('#submit').addEventListener('click', () => submit(false));
  $('#next').addEventListener('click', () => { if(S && S.phase==='fb'){ SFX.click(); nextQ(); } });
  $('#answer').addEventListener('keydown', e => { if(e.key==='Enter' && !e.shiftKey){ e.preventDefault(); e.stopPropagation(); submit(false); } });
  document.addEventListener('keydown', e => {
    if(e.key==='Enter' && S && S.phase==='fb' && document.activeElement!==$('#next')){ e.preventDefault(); nextQ(); }
    if(e.key==='Escape' && S && $('#game').classList.contains('active')) quit();
    if((e.key==='m'||e.key==='M') && document.activeElement!==$('#answer')) toggleMute();
  });
  $('#replay').addEventListener('click', () => { SFX.click(); goHome(); });
  $('#share').addEventListener('click', share);
  function quit(){ if(!confirm('End this run? It still counts as today\'s go.')) return; if(S && S.res.length){ cancelAnimationFrame(timerRAF); finish(); } else goHome(); }
  $('#quit').addEventListener('click', quit);
  function toggleMute(){ const m=SFX.toggle(); $('#mute').textContent=m?'🔇':'🔊'; }
  $('#mute').addEventListener('click', toggleMute); $('#mute').textContent = SFX.muted ? '🔇' : '🔊';

  HomeBG($('#homeBg'));
  goHome();
  window.__coggle = { get state(){ return S; }, startGame, submit, nextQ }; // test hook
})();
