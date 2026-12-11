/* COGGLE — game controller */
(function(){
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const SCORES = [5,10,20,50,100];
  // Subjects in home-page order. Colour, cog abbreviation, game name and tier names come from the subject's visual theme (js/visuals.js).
  const SUBJ = {};
  [['maths','Maths'],['physics','Physics'],['economics','Economics'],['englit','English Literature'],['englang','English Language'],
   ['biology','Biology'],['chemistry','Chemistry'],['rs','Religious Studies'],['sociology','Sociology'],['history','History']]
    .forEach(([k,name]) => { const t=Visuals.theme(k); SUBJ[k] = {name, color:t.color, abbr:t.abbr, game:t.game, label:name.toUpperCase(), tiers:t.tiers}; });
  const LEVELS = {gcse:'GCSE', alevel:'A-level'}, BOARDS = {aqa:'AQA', edexcel:'Edexcel'};
  const PLANS = {free:{name:'Free',price:'£0',limit:1}, plus:{name:'Plus',price:'£1/month',limit:3}, pro:{name:'Pro',price:'£5/month',limit:Infinity}};
  const courseKey = c => c.subj+'|'+c.level+'|'+c.board;
  const courseName = c => SUBJ[c.subj].name+' · '+LEVELS[c.level]+' · '+BOARDS[c.board];
  const bankFor = c => (window.QUESTIONS||[]).filter(q => q.subject===c.subj && q.level===c.level && q.boards.includes(c.board) && (!c.topic || q.topic===c.topic));
  const topicLabel = c => c.topic ? ' · '+c.topic : '';
  const hasBank = (subj, level) => (window.QUESTIONS||[]).some(q => q.subject===subj && (!level || q.level===level));
  // Per-question timers: base by length, more time for harder / numerical questions
  const STEP = {short:5, medium:10, long:15};
  function timeFor(q){ let s = LEN[q.length].secs + (q.diff-1)*STEP[q.length]; if(q.length==='short' && /\d/.test(q.q)) s += 5; return s; }
  // Question length grows with the run's score: short to start, medium from 1,500 pts, long from 4,000 pts
  const LEN_AT = [['long',4000],['medium',1500],['short',0]];
  const lenFor = total => LEN_AT.find(([,min]) => total >= min)[0];
  const lenLabel = r => r && r.len && LEN[r.len] ? ' · '+LEN[r.len].label : '';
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
  // developer mode (see DEV_HASH below) lifts the one-run-per-subject-per-day limit
  const devMode = () => store.get('dev', false) === true;
  // each course gets PLAYS runs per day; the day's high score is the best of them
  const PLAYS = 3;
  const playsUsed = c => { const v=store.get('played_'+courseKey(c), null); if(!v) return 0; if(typeof v==='string') return v===today()?1:0; return v.d===today()?v.n:0; };
  const playsLeft = c => devMode() ? Infinity : Math.max(0, PLAYS - playsUsed(c));
  const playedToday = c => playsLeft(c) <= 0;
  const usePlay = c => store.set('played_'+courseKey(c), {d:today(), n:playsUsed(c)+1});
  const untilMidnight = () => { const d=new Date(), m=new Date(d); m.setHours(24,0,0,0); const mins=Math.ceil((m-d)/60000); return mins>=60 ? Math.floor(mins/60)+'h '+(mins%60)+'m' : mins+'m'; };
  const nextRun = () => 'at 00:00 (in '+untilMidnight()+')'; // runs reset at local midnight each day, not 24h after the last run
  const visTotal = t => 10000*(1-Math.exp(-t/6000)); // unlimited score -> 0..10000 progress for the scene
  let S_remaining = 0, S = null, vis = null, timerRAF = 0, statsTimer = 0, introTimers = [];

  /* ---------- helpers ---------- */
  // subject theme: the page keeps the shared sky; only the accent colour changes
  const hexRGB = h => [1,3,5].map(i => parseInt(h.slice(i,i+2),16));
  function setTheme(k){ const b=document.body; b.dataset.subject = k || '';
    if(!k || !SUBJ[k]){ ['--acc','--acc2','--ink'].forEach(v => b.style.removeProperty(v)); return; }
    const c=SUBJ[k].color, [r,g,bl]=hexRGB(c), lum=(0.299*r+0.587*g+0.114*bl)/255;
    b.style.setProperty('--acc', c); b.style.setProperty('--acc2', 'rgb('+[r,g,bl].map(v=>Math.round(v+(255-v)*0.45)).join(',')+')');
    b.style.setProperty('--ink', lum>0.55 ? '#1b1030' : '#ffffff'); }
  function show(id){ $$('.screen').forEach(s => s.classList.toggle('active', s.id === id)); document.body.classList.toggle('playing', id !== 'home'); }
  function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove('show'),2200); }
  function restartAnim(el){ el.style.animation='none'; void el.offsetWidth; el.style.animation=''; }
  function countUp(el, from, to, ms){ const t0=performance.now(); const f=t=>{ const k=Math.min(1,(t-t0)/ms), e=1-Math.pow(1-k,3); el.textContent=fmt(from+(to-from)*e); if(k<1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
  function confetti(n){ const cols=['#22d3ee','#ff4fa3','#facc15','#4ade80','#b15cff','#fff']; for(let i=0;i<n;i++){ const d=document.createElement('div'); d.className='confetti'; d.style.left=Math.random()*100+'vw'; d.style.background=cols[i%cols.length]; d.style.animationDuration=(1.8+Math.random()*2)+'s'; d.style.animationDelay=(Math.random()*0.6)+'s'; document.body.appendChild(d); setTimeout(()=>d.remove(),4800); } }

  /* ---------- account / plan ----------
     Subjects picked are stored in this browser. The paid plan is never trusted from the browser: after Stripe Checkout we
     remember only the Stripe customer ID, and on every visit /api/subscription asks Stripe whether the subscription is
     still active. Only a verified active subscription unlocks Plus or Pro (Unlimited). */
  const BILLING_GRACE = 24*3600e3; // if Stripe can't be reached, keep the last verified plan for up to a day
  const billing = () => store.get('billing', {customer:'', plan:'free', checked:0});
  let verifiedPlan = null, billingCheck = null, billingError = false;
  // developer mode: a secret ?dev= code unlocks Pro and unlimited daily plays in this browser (only its SHA-256 is kept here); ?dev=off clears it
  const DEV_HASH = 'ae80c184961f8640e6dec0fca5bdef0ddb038ad191ddb4c2e80ba8689c3a7e90';
  async function checkDevParam(){ const q=new URLSearchParams(location.search); if(!q.has('dev')) return;
    const code=(q.get('dev')||'').trim().replace(/^\[|\]$/g,'').toLowerCase(); q.delete('dev');
    history.replaceState(null, '', location.pathname + (q.toString() ? '?'+q : '') + location.hash);
    if(code==='off'){ try{ localStorage.removeItem(KEY+'dev'); }catch(e){} renderPlan(); renderBests(); return; }
    try { const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
      if([...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('') === DEV_HASH){ store.set('dev', true); renderPlan(); renderBests(); }
    } catch(e){} }
  function currentPlan(){ if(devMode()) return 'pro'; if(verifiedPlan) return verifiedPlan;
    const b=billing(); return billingError && b.customer && PLANS[b.plan] && Date.now()-b.checked < BILLING_GRACE ? b.plan : 'free'; }
  const account = () => { const a=store.get('account', {courses:[]}); return {plan:currentPlan(), courses:a.courses||[]}; };
  const saveAccount = ac => store.set('account', {courses:ac.courses});
  // after a downgrade only the first `limit` subjects stay playable
  const canPlay = c => { const ac=account(), i=ac.courses.indexOf(courseKey(c)); return i>=0 && i<PLANS[ac.plan].limit; };
  const api = async (path, body) => { const r = await fetch('/api/'+path, body ? {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(body)} : {});
    const d = await r.json().catch(()=>({})); if(!r.ok) throw new Error(d.error || 'Request failed ('+r.status+')'); return d; };
  function applyBilling(d){ const plan = PLANS[d.plan] ? d.plan : 'free';
    store.set('billing', {customer:d.customer||billing().customer, plan, checked:Date.now(), renews:d.renews||null, cancelAt:d.cancelAt||null});
    verifiedPlan = plan; billingError = false; return plan; }
  function checkSubscription(){ const b=billing();
    if(!b.customer){ verifiedPlan='free'; return Promise.resolve('free'); }
    billingCheck = api('subscription?customer='+encodeURIComponent(b.customer)).then(applyBilling)
      .catch(e => { billingError = true; console.warn('Subscription check failed:', e.message); return currentPlan(); })
      .finally(() => { billingCheck = null; renderPlan(); renderBests(); });
    renderPlan(); return billingCheck; }
  const whenVerified = () => billingCheck || Promise.resolve();
  const dateStr = t => new Date(t*1000).toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric'});
  function renderPlan(){ const ac=account(), p=PLANS[ac.plan], b=billing(), playable=ac.courses.slice(0, p.limit);
    const status = billingCheck ? '<span class="plan-use">Checking subscription…</span>'
      : (b.cancelAt && ac.plan!=='free' ? '<span class="plan-use">Ends '+esc(dateStr(b.cancelAt))+'</span>' : '');
    $('#planBar').innerHTML = '<span class="plan-badge plan-'+ac.plan+'">'+p.name+'</span><span class="plan-use">'+(p.limit===Infinity?'Unlimited subjects':playable.length+' / '+p.limit+' subject'+(p.limit>1?'s':'')+' used')+'</span>'
      + status
      + (playable.length?'<span class="plan-courses">'+playable.map(k=>{ const [s,l,bd]=k.split('|'); return esc(courseName({subj:s,level:l,board:bd})); }).join(' · ')+'</span>':'')
      + '<span class="plan-actions">'
      + (ac.plan!=='pro'?'<button class="btn small" id="upgradeBtn">Upgrade</button>':'')
      + (b.customer?'<button class="link small" id="manageBtn">Manage subscription</button>':'')
      + '</span>';
    if($('#upgradeBtn')) $('#upgradeBtn').onclick = () => openPlans();
    if($('#manageBtn')) $('#manageBtn').onclick = e => manage(null, e.currentTarget); }
  let livePrices = null;
  const loadPrices = () => livePrices || (livePrices = api('prices').then(d => { Object.keys(d).forEach(k => { if(d[k] && PLANS[k]) PLANS[k].price = d[k]; }); }).catch(()=>{}));
  function openPlans(reason){ const ac=account(), b=billing(); $('#planReason').textContent = reason || 'Play more subjects every day.';
    $('#planCards').innerHTML = Object.entries(PLANS).map(([k,p])=>'<div class="plan-card'+(k===ac.plan?' current':'')+'"><h3>'+p.name+'</h3><div class="price" data-price="'+k+'">'+esc(p.price)+'</div><p>'+(p.limit===Infinity?'Unlimited subjects':p.limit+' subject'+(p.limit>1?'s':''))+'</p><p class="hint">'+PLAYS+' plays per subject per day · best score counts</p>'
      +(k===ac.plan?'<button class="btn ghost" disabled>Current plan</button>'
        : k==='free'?(ac.plan!=='free'?'<button class="btn ghost" data-manage="1">Cancel in portal</button>':'')
        : '<button class="btn" data-buy="'+k+'">'+(ac.plan!=='free'?'Switch to ':'Choose ')+p.name+'</button>')+'</div>').join('');
    $('#planManage').innerHTML = b.customer ? 'Update your card, switch plan or cancel any time — <button class="link small" data-manage="1">Manage subscription</button>' : (portalLink() ? 'Already subscribed on another device? <button class="link small" data-manage="1">Manage billing</button>' : 'Secure payment by Stripe · cancel any time');
    $$('[data-buy]').forEach(el => el.onclick = () => buy(el.dataset.buy, el));
    $$('[data-manage]').forEach(el => el.onclick = () => manage(null, el));
    $('#plans').classList.add('show');
    loadPrices().then(() => $$('[data-price]').forEach(el => { el.textContent = PLANS[el.dataset.price].price; })); }
  function busy(el, label){ if(!el) return () => {}; const t=el.textContent; el.disabled=true; el.textContent=label; return () => { el.disabled=false; el.textContent=t; }; }
  async function buy(plan, el){ const done=busy(el, 'Opening checkout…');
    try { const d = await api('checkout', {plan, customer:billing().customer||undefined});
      if(d.manage){ done(); toast('You already subscribe — confirm the switch in the portal'); return manage(plan, el); }
      location.href = d.url; }
    catch(e){ done(); toast(e.message || 'Could not start checkout'); } }
  // Manage subscription: with a remembered customer ID, open their Stripe portal directly (no login needed);
  // otherwise, or if that fails, fall back to Stripe's billing login page where they sign in with their email.
  const portalLink = () => (window.COGGLE_CONFIG||{}).billingPortalLink || '';
  async function manage(plan, el){ const customer=billing().customer, link=portalLink();
    if(!customer){ if(link) location.href = link; else toast('No subscription found in this browser'); return; }
    const done=busy(el, 'Opening…');
    try { const d = await api('portal', {customer, plan:plan||undefined}); location.href = d.url; }
    catch(e){ if(link){ location.href = link; return; } done(); toast(e.message || 'Could not open the subscription portal'); } }
  // on load: confirm a finished Checkout, or re-check the remembered customer's subscription with Stripe
  async function initBilling(){ const q=new URLSearchParams(location.search), status=q.get('checkout'), sid=q.get('session_id'), fromPortal=q.has('portal');
    if(status || fromPortal) history.replaceState(null, '', location.pathname + location.hash);
    if(status==='success' && sid){
      billingCheck = api('subscription?session_id='+encodeURIComponent(sid)).then(applyBilling).finally(() => { billingCheck=null; renderPlan(); renderBests(); });
      renderPlan();
      try { const plan = await billingCheck; if(plan!=='free'){ toast('Welcome to '+PLANS[plan].name+'! 🎉'); confetti(90); } else toast('Payment received — your plan will appear shortly'); }
      catch(e){ toast('Could not confirm your payment yet — refresh in a moment'); checkSubscription(); }
      return; }
    if(status==='cancel') toast('Checkout cancelled — no payment taken');
    const before=billing().plan, plan=await checkSubscription();
    if(fromPortal && plan!==before) toast(plan==='free' ? 'Your subscription has ended' : 'You\'re now on '+PLANS[plan].name); }
  $('#plansClose').onclick = () => $('#plans').classList.remove('show');
  $('#plans').addEventListener('click', e => { if(e.target.id==='plans') $('#plans').classList.remove('show'); });
  // re-check when the player returns to the tab after a while (e.g. they cancelled in another tab)
  let lastCheck = Date.now();
  document.addEventListener('visibilitychange', () => { if(document.visibilityState==='visible' && Date.now()-lastCheck > 10*60e3 && !billingCheck){ lastCheck=Date.now(); checkSubscription(); } });

  /* ---------- daily streak: consecutive days with at least one answered question ---------- */
  const daily = () => { const d=store.get('daily', {last:'', count:0, best:0, days:[]}); d.days=d.days||[];
    // a streak is still alive if the last play was today or yesterday
    d.alive = d.last===today() || d.last===dayKey(daysAgo(1)); d.current = d.alive ? d.count : 0; return d; };
  /* ---------- streak badges: unlocked once for good when a daily streak reaches each milestone ---------- */
  const BADGES = [[3,'Spark','🔥'],[5,'Kindling','🪵'],[7,'Week Warrior','📅'],[14,'Fortnight Force','⚡'],[30,'Monthly Master','🌙'],[50,'Half-Century','🏅'],[100,'Centurion','💯'],[200,'Unstoppable','🚀'],[365,'Year of Cogs','👑']];
  const badges = () => store.get('badges', {});
  function unlockBadges(streak){ const got=badges(), fresh=[];
    BADGES.forEach(([n,name,icon]) => { if(streak>=n && !got[n]){ got[n]=today(); fresh.push({n,name,icon}); } });
    if(fresh.length) store.set('badges', got); return fresh; }
  function renderBadges(){ const got=badges(), cur=daily().current, next=BADGES.find(([n])=>!got[n]);
    $('#badges').innerHTML = '<div class="bd-head"><span>🏆 Streak badges</span><small>'+Object.keys(got).length+' / '+BADGES.length+(next?' · next: <b>'+esc(next[1])+'</b> in '+Math.max(1,next[0]-cur)+' day'+(next[0]-cur===1?'':'s'):' · all unlocked!')+'</small></div><div class="bd-row">'
      + BADGES.map(([n,name,icon]) => '<div class="badge'+(got[n]?' on':'')+'" title="'+esc(name)+' — '+n+'-day streak'+(got[n]?' · unlocked '+got[n]:'')+'"><span class="bd-ico">'+(got[n]?icon:'🔒')+'</span><b>'+esc(name)+'</b><small>'+n+' days</small></div>').join('') + '</div>'; }
  function celebrateBadges(list, delay){ list.forEach((b,i) => setTimeout(() => { toast(b.icon+' Badge unlocked: '+b.name+' ('+b.n+'-day streak)!'); confetti(70); SFX.fanfare && SFX.fanfare(); }, delay + i*2600)); }
  function recordDay(){ const d=daily(), t=today(); if(d.last===t) return null;
    const count = d.last===dayKey(daysAgo(1)) ? d.count+1 : 1, best=Math.max(d.best||0, count);
    store.set('daily', {last:t, count, best, days:d.days.filter(x=>x!==t).concat([t]).slice(-60)});
    return {count, best, isBest: count>(d.best||0) && count>1, badges: unlockBadges(count)}; }
  const DOW = ['S','M','T','W','T','F','S'];
  function renderDaily(){ const d=daily(), t=today(), playedT=d.last===t, n=d.current;
    const week = [6,5,4,3,2,1,0].map(i => { const day=daysAgo(i), k=dayKey(day), on=d.days.includes(k);
      return '<span class="ds-day'+(on?' on':'')+(i===0?' today':'')+'" title="'+k+(on?' · played':'')+'"><i>'+(on?'🔥':'')+'</i><small>'+DOW[day.getDay()]+'</small></span>'; }).join('');
    const msg = playedT ? 'Done for today ✓ — come back tomorrow to make it '+(n+1)+'.'
      : n ? 'Answer a question today to keep your '+n+'-day streak · '+untilMidnight()+' left until 00:00'
      : (d.best ? 'Your streak ended — start a new one today!' : 'Answer a question today to start a streak.');
    const el=$('#dailyStreak'); el.classList.toggle('at-risk', !playedT && n>0); el.classList.toggle('done', playedT);
    el.innerHTML = '<div class="ds-count"><span class="ds-flame">🔥</span><b>'+n+'</b><small>day'+(n===1?'':'s')+'<br>streak</small></div>'
      + '<div class="ds-mid"><div class="ds-week">'+week+'</div><p class="ds-msg">'+esc(msg)+'</p></div>'
      + '<div class="ds-best"><small>Best</small><b>'+(d.best||0)+'</b></div>'; }

  /* ---------- home: subject -> level -> board, then the run starts ---------- */
  let pick = {};
  const STEPS = ['stepSubject','stepLevel','stepBoard','stepTopic'];
  function goStep(id){ STEPS.forEach(s => $('#'+s).classList.toggle('hidden', s!==id)); restartAnim($('#'+id));
    $('#crumbs').innerHTML = [pick.subj&&SUBJ[pick.subj].name, pick.level&&LEVELS[pick.level], pick.board&&BOARDS[pick.board], pick.topic].filter(Boolean).map(esc).join(' › '); }
  const ICONS = {
    maths:'M5 7h5M7.5 4.5v5M14 7h5M5.5 15.5l4 4M9.5 15.5l-4 4M14 16h5M14 19.5h5',
    physics:'M12 12m-1.6 0a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0M3.5 12a8.5 3.4 0 1 0 17 0a8.5 3.4 0 1 0-17 0M7.75 4.64a8.5 3.4 60 1 0 8.5 14.72a8.5 3.4 60 1 0-8.5-14.72M16.25 4.64a8.5 3.4-60 1 0-8.5 14.72a8.5 3.4-60 1 0 8.5-14.72',
    economics:'M4 4v16h16M7 15l4-4 3 3 6-6M15.5 8H20v4.5',
    englit:'M12 7c-2.5-1.8-5.5-2.2-8.5-1.5v13c3-.7 6-.3 8.5 1.5c2.5-1.8 5.5-2.2 8.5-1.5v-13c-3-.7-6-.3-8.5 1.5zM12 7v13',
    englang:'M4.5 5h15a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H11l-4.5 3.5V16h-2A1.5 1.5 0 0 1 3 14.5v-8A1.5 1.5 0 0 1 4.5 5zM7.5 9.5h9M7.5 12.5h6',
    biology:'M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9M9.2 6.5h5.6M9.2 17.5h5.6',
    chemistry:'M9 3h6M10 3v6.2L5 18a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-8.8V3M7.4 14.5h9.2',
    rs:'M12 3.5c2.8 3.6 5 6 5 9.5a5 5 0 0 1-10 0c0-3.5 2.2-5.9 5-9.5zM12 13.2c1 1.3 1.9 2.2 1.9 3.3a1.9 1.9 0 0 1-3.8 0c0-1.1.9-2 1.9-3.3z',
    sociology:'M6 7.5m-2.3 0a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0-4.6 0M18 7.5m-2.3 0a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0-4.6 0M12 18m-2.3 0a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0-4.6 0M8.3 7.5h7.4M7.2 9.5l3.6 6.5M16.8 9.5l-3.6 6.5',
    history:'M3.5 9L12 4.5 20.5 9zM5.5 9.5v8M10 9.5v8M14 9.5v8M18.5 9.5v8M4 17.5h16M3 20.5h18'
  };
  function renderSubjects(){
    // every subject is a shaded cog in its own colour (8 teeth, like the COGGLE logo) with a line icon on a fixed centre face
    const shade = (c, t, to) => '#'+hexRGB(c).map(v => Math.round(v+((to?255:0)-v)*t).toString(16).padStart(2,'0')).join('');
    const TEETH = [0,45,90,135,180,225,270,315].map(r => '<rect x="41" y="3" width="18" height="20" rx="4.5" transform="rotate('+r+' 50 50)"/>').join('');
    const BOLTS = [22.5,67.5,112.5,157.5,202.5,247.5,292.5,337.5].map(a => { const r=a*Math.PI/180; return '<circle cx="'+(50+Math.cos(r)*31).toFixed(2)+'" cy="'+(50+Math.sin(r)*31).toFixed(2)+'" r="1.8"/>'; }).join('');
    $('#subjGrid').innerHTML = Object.entries(SUBJ).map(([k,s]) => { const ok=hasBank(k), c=s.color, hi=shade(c,0.38,1), lo=shade(c,0.38,0), id='cg-'+k;
      return '<button class="cogbtn subj'+(ok?'':' soon')+'" data-subject="'+k+'" style="--c1:'+c+';--c1hi:'+hi+';--c1lo:'+lo+'" aria-label="'+esc(s.name)+(ok?'':' (coming soon)')+'">'
        + '<span class="cogwrap"><svg class="cogsvg" viewBox="0 0 100 100" aria-hidden="true">'
        +   '<defs><radialGradient id="'+id+'" cx="50" cy="50" r="49" gradientUnits="userSpaceOnUse"><stop offset=".5" stop-color="'+hi+'"/><stop offset=".7" stop-color="'+c+'"/><stop offset=".86" stop-color="'+c+'"/><stop offset="1" stop-color="'+lo+'"/></radialGradient></defs>'
        +   '<g class="turn"><g class="spin" fill="url(#'+id+')">'+TEETH+'<circle cx="50" cy="50" r="37"/><circle cx="50" cy="50" r="31" fill="none" stroke="'+lo+'" stroke-opacity=".45" stroke-width="1.4"/><g fill="'+lo+'" fill-opacity=".55">'+BOLTS+'</g></g></g>'
        +   '<path class="gloss" d="M24.5 40 A27 27 0 0 1 60 23.6" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2.6" stroke-linecap="round"/>'
        + '</svg><span class="cog-face"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(ICONS[k]||'')+'"/></svg></span></span>'
        + '<span class="cog-name">'+esc(s.name)+'</span>'+(ok?'':'<span class="soon-tag">Coming soon</span>')+'</button>'; }).join('');
    $$('.subj').forEach(b => b.onclick = () => { const k=b.dataset.subject; if(!hasBank(k)){ toast(SUBJ[k].name+' questions are coming soon'); return; }
      SFX.click(); pick={subj:k}; setTheme(k);
      $$('.lvl').forEach(l => { const ok=hasBank(k,l.dataset.level); l.classList.toggle('soon',!ok); l.querySelector('.soon-tag').classList.toggle('hidden',ok); });
      goStep('stepLevel'); }); }
  $$('.lvl').forEach(b => b.onclick = () => { if(b.classList.contains('soon')){ toast(LEVELS[b.dataset.level]+' '+SUBJ[pick.subj].name+' is coming soon'); return; } SFX.click(); pick.level=b.dataset.level; delete pick.board; goStep('stepBoard'); renderBoards(); });
  function renderBoards(){ $$('.brd').forEach(b => { const c={...pick, board:b.dataset.board}, n=bankFor(c).length, locked=playedToday(c);
      b.classList.toggle('locked', locked); const left=playsLeft(c); b.querySelector('.brd-info').textContent = !n ? 'Not offered by this board' : locked ? '✓ All '+PLAYS+' plays used · new plays '+nextRun() : n+' questions · '+(left===Infinity?'unlimited plays':left+' of '+PLAYS+' plays left today'); b.classList.toggle('soon', !n); }); }
  $$('.brd').forEach(b => b.onclick = async () => { const c={...pick, board:b.dataset.board}; await whenVerified();
    if(!bankFor(c).length){ toast(SUBJ[c.subj].name+' '+LEVELS[c.level]+' is not offered by '+BOARDS[c.board]); return; }
    if(playedToday(c)){ toast('All '+PLAYS+' plays used today — new plays '+nextRun()); return; }
    if(!canPlay(c)){ const ac=account(), lim=PLANS[ac.plan].limit;
      if(ac.courses.length >= lim){ openPlans('Your '+PLANS[ac.plan].name+' plan includes '+lim+' subject'+(lim>1?'s':'')+'. Upgrade to add '+courseName(c)+'.'); return; }
      if(!confirm('Add '+courseName(c)+' to your plan?'+(lim===1?' On the Free plan this will be your only subject.':' You\'ll have '+(lim-ac.courses.length-1)+' slot(s) left.'))) return;
      ac.courses.push(courseKey(c)); saveAccount(ac); renderPlan(); }
    SFX.click(); pick.board=b.dataset.board; delete pick.topic; renderTopics(); goStep('stepTopic'); });
  // topic step: "All topics" or a single topic from this course's bank
  function renderTopics(){ const c={subj:pick.subj,level:pick.level,board:pick.board}, all=bankFor(c), counts={};
    all.forEach(q => counts[q.topic]=(counts[q.topic]||0)+1);
    const tiles=[['',all.length,'All topics']].concat(Object.keys(counts).sort().map(t=>[t,counts[t],t]));
    $('#topicGrid').innerHTML = tiles.map(([t,n,label]) => '<button class="card topic'+(t?'':' all')+'" data-topic="'+esc(t)+'"><h3>'+esc(label)+'</h3><p class="desc">'+n+' question'+(n===1?'':'s')+'</p></button>').join('');
    $$('.topic').forEach(b => b.onclick = () => { const c2={...c, topic:b.dataset.topic||undefined}; if(playedToday(c2)||!canPlay(c2)){ goHome(); return; } SFX.click(); startGame(c2); }); }
  $$('.back').forEach(b => b.onclick = () => { const i=STEPS.indexOf(STEPS.find(s=>!$('#'+s).classList.contains('hidden')));
    if(i===1){ pick={}; setTheme(''); } if(i===2) delete pick.level; if(i===3){ delete pick.board; delete pick.topic; } goStep(STEPS[Math.max(0,i-1)]); });
  function renderBests(){
    const all=store.get('scores',[]).filter(r=>r.level), ac=account();
    const keys=[...new Set(ac.courses.slice(0,PLANS[ac.plan].limit).concat(all.map(r=>r.subj+'|'+r.level+'|'+r.board)))].slice(0,6);
    $('#hsSubjects').innerHTML = keys.length ? keys.map(k=>{ const [s,l,bd]=k.split('|'), mine=all.filter(r=>r.subj===s&&r.level===l&&r.board===bd), b=mine.length?Math.max(...mine.map(r=>r.total)):null, q=mine.length?Math.max(...mine.map(r=>r.n)):0;
      return '<div class="hs-sub" style="--hc:'+SUBJ[s].color+'"><small>'+esc(SUBJ[s].name)+' · '+LEVELS[l]+' · '+BOARDS[bd]+'</small><b>'+(b==null?'—':fmt(b))+'</b><span>'+(q?'best run '+q+' Qs':'not played yet')+'</span></div>'; }).join('') : '';
    $('#hsTable').innerHTML = all.length ? all.slice(0,10).map((r,i)=>'<li><span class="hs-rank">'+(i+1)+'</span><span class="hs-subj" style="--hc:'+SUBJ[r.subj].color+'">'+esc(courseName(r)+topicLabel(r)+lenLabel(r))+'</span><span class="hs-q">'+r.n+' Qs</span><span class="hs-date">'+esc(r.date)+'</span><b>'+fmt(r.total)+'</b></li>').join('') : '<li class="hs-empty">No runs yet — your best scores will appear here.</li>'; }
  function goHome(){ stopGame(); S=null; setTheme(''); pick={}; goStep('stepSubject'); renderSubjects(); renderBests(); renderPlan(); renderDaily(); renderBadges(); show('home'); }
  setInterval(() => { if($('#home').classList.contains('active')){ renderBests(); renderDaily(); if(pick.level) renderBoards(); } }, 30000);
  $('#resetProgress').addEventListener('click', () => { if(!confirm('Reset best scores, history and seen questions? (Your subscription, subjects and daily streak are kept.)')) return;
    Object.keys(localStorage).filter(k => k.startsWith(KEY) && k !== KEY+'muted' && k !== KEY+'account' && k !== KEY+'billing' && k !== KEY+'dev' && k !== KEY+'daily' && !k.startsWith(KEY+'played_')).forEach(k => localStorage.removeItem(k)); renderBests(); toast('Progress reset'); });

  /* ---------- question selection: no repeats until the pool is used up ---------- */
  function pickQuestions(c, len){
    let pool = bankFor(c).filter(q => q.length===len); if(!pool.length) pool = bankFor(c); // small topics: fall back to any length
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
  function startGame(c){
    stopGame(); const subj=c.subj;
    S = {subj, level:c.level, board:c.board, topic:c.topic, len:'short', queues:{}, qs:[], i:-1, total:0, res:[], phase:'intro', streak:0, bestStreak:0, over:false};
    usePlay(c); S.play = playsUsed(c); // a play is used as soon as a run starts
    setTheme(subj);
    $('#hudSubj').textContent = SUBJ[subj].name; $('#hudGame').textContent = LEVELS[c.level]+' · '+BOARDS[c.board]+topicLabel(c)+' · '+SUBJ[subj].game; $('#consoleLabel').textContent = SUBJ[subj].label;
    $('#hudScore').textContent = '0'; $('#hudTier').textContent = '—'; $('#hudTier').style.color=''; setStreak();
    $('#ladder').innerHTML = SCORES.map((s,i) => '<div class="rung" style="--rc:'+TC[s]+'"><b>'+s+'</b>'+esc(SUBJ[subj].tiers[i])+'</div>').join('');
    $('#dots').innerHTML = '';
    $('#qView').classList.add('hidden'); $('#fbView').classList.add('hidden');
    show('game');
    requestAnimationFrame(() => { vis = Visuals.create(subj, $('#stage')); vis.streak(0); updateStats(); statsTimer = setInterval(updateStats, 150); intro(); });
  }
  function intro(){
    const el=$('#intro'), c=$('#introCount'); $('#introGame').textContent = SUBJ[S.subj].game; toast(devMode()?'Dev mode — unlimited plays':'Play '+S.play+' of '+PLAYS+' today — your best run counts!'); el.classList.add('show');
    const seq=['3','2','1','GO!']; seq.forEach((n,i) => introTimers.push(setTimeout(() => { c.textContent=n; restartAnim(c); c.classList.add('tick'); n==='GO!'?SFX.submit():SFX.tick(); }, i*650)));
    introTimers.push(setTimeout(() => { el.classList.remove('show'); nextQ(); }, seq.length*650));
  }
  function stopGame(){ cancelAnimationFrame(timerRAF); clearInterval(statsTimer); introTimers.forEach(clearTimeout); introTimers=[]; $('#intro').classList.remove('show'); if(vis){ vis.stop(); vis=null; } }
  function updateStats(){ if(!vis) return; document.body.dataset.era = vis.era(); $('#stats').innerHTML = vis.stats().map(s => '<div class="stat"><small>'+esc(s.l)+'</small><b>'+esc(s.v)+'</b></div>').join(''); }
  function setStreak(){ const s = S ? S.streak : 0; $('#hudStreak').textContent = s; $('#streakBox').classList.toggle('hot', s >= 3); if(vis) vis.streak(s); }

  function nextQ(){
    if(S.over) return finish();
    S.i++;
    const len = lenFor(S.total), stepUp = len !== S.len; S.len = len;
    if(!(S.queues[len]||[]).length) S.queues[len] = pickQuestions(S, len);
    const q = S.queues[len].shift(); S.qs[S.i] = q; S.phase = 'q'; markAsked(q);
    if(stepUp) toast(len==='long' ? '📜 Long questions unlocked — more time to write!' : '✍️ Medium questions unlocked — more time per answer');
    $('#hudQ').textContent = S.i+1;
    $('#dots').insertAdjacentHTML('beforeend','<div class="dot cur"></div>'); const ds=$$('.dot'); if(ds.length>20) ds[0].remove();
    $('#qNum').textContent = 'Question '+(S.i+1)+' · '+LEN[q.length].label+' · ⏱ '+timeFor(q)+' s';
    $('#qTopic').textContent = q.topic; $('#qDiff').textContent = '★'.repeat(q.diff)+'☆'.repeat(3-q.diff);
    $('#qText').textContent = q.q;
    const a = $('#answer'); a.value=''; a.rows = LEN[q.length].rows; a.placeholder = LEN[q.length].ph; updateWC();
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
    const dayUp = recordDay(); if(dayUp){ S.dayUp = dayUp; setTimeout(() => toast(dayUp.count>1 ? '🔥 '+dayUp.count+'-day streak!' : '🔥 Daily streak started!'), 2400); celebrateBadges(dayUp.badges, 4800); }
    if(!timedOut) SFX.submit(); setTimeout(()=>SFX.award(r.score),150);
    S.over = r.score < PASS;
    const mile = vis ? vis.award(r.score, visTotal(S.total)) : null;
    const fv=$('#fbView'); fv.style.setProperty('--tc', TC[r.score]);
    $('#fbScore').textContent=r.score; $('#fbTier').textContent=tier; $('#fbPts').textContent='+'+fmt(pts)+' pts · total '+fmt(S.total);
    $('#fbNote').textContent=(S.over?'❌ Missed it — that ends this run. ':'')+(timedOut?(ans?'⏱ Time up — auto-submitted. ':'⏱ Time up! '):'')+(r.note||'');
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
    // one high-score entry per course per day: keep the best of the day's plays
    const same = r => r.subj===S.subj&&r.level===S.level&&r.board===S.board&&r.date===today();
    const prevToday = all.find(same), counts = n && (!prevToday || tot > prevToday.total);
    if(counts){ const kept=all.filter(r=>!same(r)); kept.push({subj:S.subj,level:S.level,board:S.board,topic:S.topic||'',total:tot,n,date:today()}); kept.sort((x,y)=>y.total-x.total); all.length=0; all.push(...kept); store.set('scores',all.slice(0,50)); }
    const rank = counts ? all.findIndex(same)+1 : 0, left = playsLeft(S);
    const hk='hist_'+S.subj+'_'+S.level+'_'+S.board, hist=store.get(hk,[]).concat([tot]).slice(-12); store.set(hk,hist);
    show('results'); SFX.fanfare();
    $('#rTitle').textContent = courseName(S)+topicLabel(S)+(S.len!=='short'?' · reached '+LEN[S.len].label+' questions':'')+(isPB?' · New personal best!':(rank&&rank<=10?' · #'+rank+' on your high scores':''))+(prevToday&&!counts?' · today\'s best is still '+fmt(prevToday.total):'');
    countUp($('#rTotal'),0,tot,1800);
    const avg=n?tot/n/10:0; let ti=0; SCORES.forEach((s,i)=>{ if(avg>=s*0.8) ti=i; });
    $('#rRank').textContent='Final tier: '+SUBJ[S.subj].tiers[ti]; $('#rRank').style.color=TC[SCORES[ti]];
    $('#rHeadline').textContent=n+' question'+(n===1?'':'s')+' answered · '+SUBJ[S.subj].game+' reached '+headline+(devMode()?' · dev mode: play again any time':left>0?' · '+left+' play'+(left===1?'':'s')+' left today — best one counts':' · new plays '+nextRun());
    const ag=$('#again'); ag.classList.toggle('hidden', !(left>0)); ag.textContent='↻ Play again'+(left===Infinity?'':' ('+left+' left)');
    const dd=daily(), du=S.dayUp; $('#rDaily').innerHTML = dd.current ? '🔥 <b>'+dd.current+'-day streak</b>'+(du ? (du.isBest?' · new best!':du.count>1?' · +1 today':' · started today') : ' · already counted today')+(dd.best>dd.current?' · best '+dd.best:'') : '';
    if(du && du.badges && du.badges.length) $('#rDaily').innerHTML += '<br>'+du.badges.map(b=>'<span class="rbadge">'+b.icon+' '+esc(b.name)+' unlocked!</span>').join(' ');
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
    const txt='COGGLE · '+courseName(S)+' — '+fmt(S.total)+' pts in '+S.res.length+' Qs'+(daily().current>1?' · 🔥 '+daily().current+'-day streak':'')+'\n'+S.res.map(r=>blocks[r.score]).join('');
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
  $('#again').addEventListener('click', () => { if(!S) return; const c={subj:S.subj,level:S.level,board:S.board,topic:S.topic}; if(playedToday(c)||!canPlay(c)){ goHome(); return; } SFX.click(); startGame(c); });
  $('#share').addEventListener('click', share);
  function quit(){ if(!confirm('End this run? It still uses one of today\'s '+PLAYS+' plays.')) return; if(S && S.res.length){ cancelAnimationFrame(timerRAF); finish(); } else goHome(); }
  $('#quit').addEventListener('click', quit);
  function toggleMute(){ const m=SFX.toggle(); $('#mute').textContent=m?'🔇':'🔊'; }
  $('#mute').addEventListener('click', toggleMute); $('#mute').textContent = SFX.muted ? '🔇' : '🔊';

  unlockBadges(daily().best||0); // backfill for players whose best streak already passed a milestone
  HomeBG($('#homeBg'));
  goHome();
  checkDevParam();
  initBilling();
  window.__coggle = { get state(){ return S; }, startGame, submit, nextQ }; // test hook
})();
