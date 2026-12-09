// TRILLION — game controller
(function () {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const SUBJ = {
    physics: { name: 'Physics', game: 'Particle Accelerator', board: 'AQA', tiers: ['Nebula', 'Main Sequence', 'Red Giant', 'Supernova', 'Black Hole'] },
    maths: { name: 'Maths', game: 'Infinite Fractal', board: 'AQA', tiers: ['Integer', 'Rational', 'Irrational', 'Transcendental', 'Imaginary'] },
    economics: { name: 'Economics', game: 'Build a Monopoly', board: 'Edexcel A', tiers: ['Price Taker', 'Market Maker', 'Oligopolist', 'Monopolist', 'Black Swan'] }
  };
  const LEN = { short: { name: 'Short', secs: 10 }, medium: { name: 'Medium', secs: 30 }, long: { name: 'Long', secs: 60 } };
  const SCORES = [5, 10, 20, 50, 100];
  const QUIPS = { 100: ['Flawless. Examiners weep.', 'Mark-scheme perfect!', 'Textbook. Literally.'], 50: ['Very strong — nearly there.', 'Solid answer, a point or two short.'], 20: ['Half the marks — keep pushing.', 'Decent start.'], 10: ['A glimmer of credit.', 'One mark point found.'], 5: ['Participation points. Read the model!', 'Ouch — study that model answer.'] };
  const S = { subject: null, len: null, qs: [], i: 0, total: 0, res: [], timer: null, left: 0, done: false, fx: null };
  const ring = $('#timerRing'), CIRC = 163.36;
  const muteBtn = $('#muteBtn');
  const paintMute = () => { muteBtn.textContent = SFX.muted ? '🔇' : '🔊'; muteBtn.classList.toggle('off', SFX.muted); };
  paintMute(); muteBtn.onclick = () => { SFX.toggle(); paintMute(); };
  document.addEventListener('keydown', e => { if ((e.key === 'm' || e.key === 'M') && document.activeElement !== $('#answer')) { SFX.toggle(); paintMute(); } });
  document.addEventListener('pointerdown', () => SFX.unlock(), { once: true });
  $$('.cta').forEach(b => b.addEventListener('click', () => SFX.click()));

  // ---------- question selection: no repeats until the pool is exhausted (persisted in localStorage)
  const key = () => 'trillion_seen_' + S.subject + '_' + S.len;
  function seen() { try { return JSON.parse(localStorage.getItem(key()) || '[]'); } catch (e) { return []; } }
  function saveSeen(a) { try { localStorage.setItem(key(), JSON.stringify(a)); } catch (e) { } }
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
  function pick() {
    const pool = window.QBANK[S.subject][S.len], s = new Set(seen());
    let fresh = shuffle(pool.filter(q => !s.has(q.id))), chosen;
    if (fresh.length >= 10) { chosen = fresh.slice(0, 10); saveSeen([...s, ...chosen.map(q => q.id)]); }
    else { // finish the cycle, then start a new one
      const rest = shuffle(pool.filter(q => s.has(q.id))).slice(0, 10 - fresh.length);
      chosen = fresh.concat(rest); saveSeen(rest.map(q => q.id));
    }
    return chosen.sort((a, b) => a.d - b.d); // rising difficulty
  }
  function poolInfo() {
    if (!S.subject || !S.len) return '';
    const n = window.QBANK[S.subject][S.len].length, u = n - seen().length;
    return n + ' questions in this bank · ' + Math.max(0, u) + ' not yet seen';
  }

  // ---------- screens
  function show(id) { $$('.screen').forEach(s => s.classList.toggle('active', s.id === id)); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  function theme(t) { document.body.dataset.theme = t; BG.theme(); }

  $$('.subj').forEach(b => b.onclick = () => {
    $$('.subj').forEach(x => x.classList.toggle('sel', x === b)); S.subject = b.dataset.subject; theme(S.subject); SFX.select();
    $('#lenStep').classList.add('show'); upd();
  });
  $$('.len').forEach(b => b.onclick = () => { $$('.len').forEach(x => x.classList.toggle('sel', x === b)); S.len = b.dataset.len; SFX.select(); upd(); });
  function upd() { $('#startBtn').disabled = !(S.subject && S.len); $('#poolInfo').textContent = poolInfo(); }
  $('#startBtn').onclick = start;
  $('#replayBtn').onclick = start;
  $('#homeBtn').onclick = () => { stopTimer(); theme(S.subject || 'home'); upd(); show('home'); };

  // ---------- FX loop
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (S.fx && $('#game').classList.contains('active')) {
      try { S.fx.frame(dt, now / 1000); $('#readout').innerHTML = S.fx.readout(); } catch (e) { console.error(e); }
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  addEventListener('resize', () => S.fx && S.fx.resize());

  function start() {
    S.qs = pick(); S.i = 0; S.total = 0; S.res = [];
    const sj = SUBJ[S.subject];
    $('#hudSubj').textContent = sj.name; $('#hudGame').textContent = sj.board + ' · ' + sj.game;
    $('#hudTier').textContent = '—'; $('#hudTier').className = 'tier t0';
    setScore(0, true);
    SFX.start();
    show('game');
    buildLadder();
    requestAnimationFrame(() => { S.fx = FX[S.subject]($('#fx')); ask(); });
  }

  // ---------- score display (count-up)
  let shownScore = 0, anim = null;
  function setScore(v, instant) {
    $('#hudBar').style.width = (v / 100) + '%';
    if (instant) { shownScore = v; $('#hudScore').textContent = v.toLocaleString(); return; }
    const from = shownScore, t0 = performance.now(); cancelAnimationFrame(anim);
    const step = now => { const k = Math.min(1, (now - t0) / 1200), e = 1 - Math.pow(1 - k, 3); shownScore = Math.round(from + (v - from) * e); $('#hudScore').textContent = fmt(shownScore); if (k < 1) anim = requestAnimationFrame(step); };
    anim = requestAnimationFrame(step);
  }
  const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  // ---------- climb scale (per-answer ladder + cumulative staircase)
  const RC = ['var(--t0)', 'var(--t1)', 'var(--t2)', 'var(--t3)', 'var(--t4)'];
  const rungX = i => (i / 4 * 100);
  function buildLadder() {
    const tiers = SUBJ[S.subject].tiers, tr = $('#ladTrack');
    tr.querySelectorAll('.rung').forEach(r => r.remove());
    SCORES.forEach((s, i) => { const d = document.createElement('div'); d.className = 'rung'; d.style.left = rungX(i) + '%'; d.style.setProperty('--c', RC[i]); d.innerHTML = '<i>' + s + '</i><span>' + tiers[i] + '</span>'; tr.appendChild(d); });
    resetLadder(); drawStairs(false);
  }
  function resetLadder() {
    $$('#ladTrack .rung').forEach(r => r.classList.remove('lit', 'hit'));
    $('#ladFill').style.width = '0%'; const p = $('#ladPuck'); p.classList.remove('on'); p.style.left = '0%';
  }
  function climbLadder(ti) {
    const p = $('#ladPuck'), rungs = $$('#ladTrack .rung'); p.classList.add('on');
    let k = 0;
    const step = () => {
      rungs[k].classList.add('lit'); p.style.left = rungX(k) + '%'; $('#ladFill').style.width = rungX(k) + '%';
      SFX.tick(false);
      if (k < ti) { k++; setTimeout(step, 220); } else { rungs[k].classList.add('hit'); }
    };
    step();
  }
  const HGT = { 5: .14, 10: .3, 20: .5, 50: .75, 100: 1 };
  function drawStairs(animateLast) {
    const svg = $('#stairs'), W = 400, H = 70, cw = W / 10;
    let out = '<defs><linearGradient id="sg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--a)"/><stop offset="1" stop-color="var(--b)"/></linearGradient></defs>';
    for (let i = 0; i < 10; i++) {
      const r = S.res[i], x = i * cw + 4, w = cw - 8;
      out += '<rect x="' + x + '" y="2" width="' + w + '" height="' + (H - 4) + '" rx="5" fill="rgba(255,255,255,.05)"' + (i === S.res.length && S.res.length < 10 ? ' stroke="var(--a)" stroke-dasharray="3 3"' : '') + '/>';
      if (r) { const h = (H - 4) * HGT[r.score], last = animateLast && i === S.res.length - 1;
        out += '<rect x="' + x + '" y="' + (H - 2 - h) + '" width="' + w + '" height="' + h + '" rx="5" fill="' + RC[r.ti] + '" opacity=".9">' + (last ? '<animate attributeName="height" from="0" to="' + h + '" dur=".8s" fill="freeze"/><animate attributeName="y" from="' + (H - 2) + '" to="' + (H - 2 - h) + '" dur=".8s" fill="freeze"/>' : '') + '</rect>';
      }
    }
    // cumulative climbing line
    let run = 0, pts = '0,' + H;
    S.res.forEach((r, i) => { run += r.pts; const y = H - run / 10000 * H; pts += ' ' + (i * cw) + ',' + y + ' ' + ((i + 1) * cw) + ',' + y; });
    out += '<polyline points="' + pts + '" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" style="filter:drop-shadow(0 0 4px var(--a))"' + (animateLast ? ' stroke-dasharray="2000" stroke-dashoffset="2000"><animate attributeName="stroke-dashoffset" from="2000" to="0" dur="1.4s" fill="freeze"/></polyline>' : '/>');
    if (S.res.length) { const y = H - run / 10000 * H; out += '<circle cx="' + (S.res.length * cw) + '" cy="' + y + '" r="4" fill="#fff" style="filter:drop-shadow(0 0 6px var(--b))"/>'; }
    svg.innerHTML = out;
    $('#climbTotal').textContent = fmt(S.total);
  }

  // ---------- question flow
  function ask() {
    const q = S.qs[S.i]; S.done = false;
    $('#askPane').classList.remove('hidden'); $('#fbPane').classList.add('hidden');
    restartAnim($('#askPane'));
    $('#hudQ').textContent = (S.i + 1) + '/10';
    resetLadder(); drawStairs(false);
    $('#qTopic').textContent = q.topic;
    $('#qDiff').textContent = '◆'.repeat(q.d) + '◇'.repeat(3 - q.d);
    $('#qText').textContent = q.q;
    const ta = $('#answer'); ta.value = ''; ta.disabled = false; ta.rows = S.len === 'short' ? 2 : 6;
    ta.style.minHeight = S.len === 'short' ? '80px' : S.len === 'medium' ? '140px' : '220px';
    $('#hint').textContent = S.len === 'short' ? 'Enter to submit' : 'Ctrl/⌘ + Enter to submit';
    setTimeout(() => ta.focus(), 120);
    startTimer(LEN[S.len].secs);
  }
  function restartAnim(el) { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
  function startTimer(secs) {
    stopTimer(); S.left = secs; const tEl = $('#hudTime'), box = $('.timer');
    ring.style.transition = 'none'; ring.style.strokeDashoffset = 0; void ring.offsetWidth; ring.style.transition = '';
    const paint = () => { tEl.textContent = S.left; ring.style.strokeDashoffset = CIRC * (1 - S.left / secs); box.classList.toggle('low', S.left <= Math.min(10, secs / 4)); };
    paint();
    S.timer = setInterval(() => { S.left--; paint(); if (S.left > 0 && S.left <= 5) SFX.tick(true); if (S.left <= 0) { stopTimer(); submit(true); } }, 1000);
  }
  function stopTimer() { clearInterval(S.timer); S.timer = null; }

  $('#submitBtn').onclick = () => submit(false);
  $('#answer').addEventListener('keydown', e => {
    if (e.key === 'Enter' && (S.len === 'short' ? !e.shiftKey : (e.ctrlKey || e.metaKey))) { e.preventDefault(); submit(false); }
  });
  $('#nextBtn').onclick = next;
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && !$('#fbPane').classList.contains('hidden') && $('#game').classList.contains('active') && document.activeElement !== $('#answer')) { e.preventDefault(); next(); } });

  function submit(timedOut) {
    if (S.done) return; S.done = true; stopTimer();
    const q = S.qs[S.i], ans = $('#answer').value; $('#answer').disabled = true;
    const g = Grader.grade(q, ans, S.len), ti = SCORES.indexOf(g.score), pts = g.score * 10;
    S.total += pts; S.res.push({ q, ans, ...g, pts, ti });
    if (timedOut) SFX.timeout(); else SFX.submit();
    setTimeout(() => SFX.score(ti, S.subject), timedOut ? 400 : 150);
    const tiers = SUBJ[S.subject].tiers;
    // feedback
    $('#askPane').classList.add('hidden'); const fb = $('#fbPane'); fb.classList.remove('hidden'); restartAnim(fb);
    $('#fbScore').textContent = '+' + fmt(pts); restartAnim($('#fbScore'));
    $('#fbTier').textContent = tiers[ti]; $('#fbTier').className = 'tier big t' + ti;
    const quip = QUIPS[g.score][Math.random() * QUIPS[g.score].length | 0];
    $('#fbRaw').innerHTML = (timedOut ? '⏰ Time up! ' : '') + 'Score <b>' + g.score + '</b> × 10 = <b>' + pts + '</b> pts · ' + g.hits.length + '/' + g.need + ' mark points needed' + (g.thin ? ' (all points hit, but too brief for the full 100)' : '') + '. ' + quip;
    $('#fbHit').innerHTML = g.hits.length ? g.hits.map((h, i) => '<li style="animation-delay:' + i * 70 + 'ms">' + esc(h) + '</li>').join('') : '<li>None this time</li>';
    $('#fbMiss').innerHTML = g.misses.length ? g.misses.map((h, i) => '<li style="animation-delay:' + i * 70 + 'ms">' + esc(h) + '</li>').join('') : '<li>Nothing — clean sweep!</li>';
    $('#fbModel').textContent = q.model;
    $('#fbTotal').textContent = fmt(S.total);
    $('#nextBtn').textContent = S.i === 9 ? 'See results ★' : 'Next ▶';
    $('#hudTier').textContent = tiers[ti]; $('#hudTier').className = 'tier t' + ti;
    setScore(S.total);
    S.fx.setTotal(S.total, pts);
    climbLadder(ti); drawStairs(true);
    if (g.score >= 50) { const f = $('#flash'); f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 60); }
    if (g.score === 100) BG.confetti(90, innerWidth * .7, innerHeight * .35);
    setTimeout(() => $('#nextBtn').focus(), 300);
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function next() {
    if (!S.done) return;
    S.i++;
    if (S.i < 10) ask(); else results();
  }

  // ---------- results
  function results() {
    stopTimer(); show('results');
    const sj = SUBJ[S.subject], avg = S.total / 100; // average raw score
    let ti = 0; SCORES.forEach((s, i) => { if (avg >= s) ti = i; });
    $('#resSubj').textContent = sj.board + ' ' + sj.name + ' · ' + sj.game + ' · ' + LEN[S.len].name + ' answers';
    $('#resTier').textContent = 'Overall tier: ' + sj.tiers[ti]; $('#resTier').className = 'tier big t' + ti;
    $('#resLine').textContent = S.fx.finalLine(S.total);
    const t0 = performance.now(), el = $('#resTotal');
    const step = now => { const k = Math.min(1, (now - t0) / 1800), e = 1 - Math.pow(1 - k, 4); el.textContent = fmt(Math.round(S.total * e)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
    $('#resBar').style.width = '0%'; setTimeout(() => $('#resBar').style.width = (S.total / 100) + '%', 100);
    const topics = {};
    S.res.forEach(r => { (topics[r.q.topic] = topics[r.q.topic] || []).push(r.score); });
    const tl = Object.entries(topics).map(([t, a]) => ({ t, avg: a.reduce((x, y) => x + y, 0) / a.length }));
    const strong = tl.filter(x => x.avg >= 50).sort((a, b) => b.avg - a.avg), weak = tl.filter(x => x.avg < 50).sort((a, b) => a.avg - b.avg);
    const li = x => '<li>' + esc(x.t) + ' <span class="fine">(avg ' + Math.round(x.avg) + ')</span></li>';
    $('#resStrong').innerHTML = strong.length ? strong.map(li).join('') : '<li>No 50+ topics yet — the model answers are your friend.</li>';
    $('#resWeak').innerHTML = weak.length ? weak.slice(0, 6).map(li).join('') : '<li>None! Every topic scored 50+.</li>';
    $('#resBreak').innerHTML = S.res.map((r, i) => '<div class="brow" style="animation-delay:' + i * 60 + 'ms"><span>Q' + (i + 1) + '</span><span title="' + esc(r.q.q) + '">' + esc(r.q.topic) + ' <span class="tier t' + r.ti + '">· ' + sj.tiers[r.ti] + '</span></span><span class="mini"><i style="width:' + r.score + '%"></i></span><b>' + r.pts + '</b></div>').join('');
    if (S.total >= 5000) BG.confetti(220);
    setTimeout(() => SFX.fanfare(S.total / 10000), 300);
  }

  // test hook
  window.__trillion = { S, submit, next, start };
})();
