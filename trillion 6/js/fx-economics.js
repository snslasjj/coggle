// Economics: Build a Monopoly — share = 5% + 95% * total/10000; every answer buys out one rival
window.FX = window.FX || {};
FX.economics = function (cv) {
  const ctx = cv.getContext('2d');
  const NAMES = ['Gizmo Ltd', 'Acme plc', 'Widget & Co', 'NovaMart', 'Brightside', 'Kestrel', 'Orbitex', 'Pennyworth', 'Quill Bros', 'Zenith'];
  const COLS = ['#ff6b6b', '#4dabf7', '#b197fc', '#ffa94d', '#63e6be', '#f783ac', '#74c0fc', '#ffd43b', '#a9e34b', '#e599f7'];
  let W = 1, H = 1, total = 0, share = 5, bought = 0, coins = [], ticker = 'MARKET OPEN · You hold 5% · 10 rivals compete', tick = 0, hist = [5];
  const rivals = NAMES.map((n, i) => ({ n, c: COLS[i], alive: true, a: i / 10 * 6.283, state: 0, t: 0 }));
  let city = [];
  function resize() {
    const dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth || 600; H = cv.clientHeight || 400; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    city = []; let x = 0; while (x < W) { const w = 26 + Math.random() * 40; city.push({ x, w, h: 40 + Math.random() * 90, lit: Math.random() }); x += w + 4; }
  }
  const target = () => 5 + 95 * total / 10000;
  function frame(dt, t) {
    share += (target() - share) * Math.min(1, dt * 1.5);
    // sky
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#03140e'); g.addColorStop(1, '#0a3a26');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // trading grid
    ctx.strokeStyle = 'rgba(46,229,157,.07)'; ctx.lineWidth = 1;
    const gs = 32, go = (t * 20) % gs;
    for (let x = -go; x < W; x += gs) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += gs) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    // share history sparkline
    ctx.strokeStyle = 'rgba(255,210,63,.55)'; ctx.lineWidth = 2; ctx.beginPath();
    hist.forEach((v, i) => { const x = 20 + i / 10 * (W - 40), y = H * .82 - v / 100 * H * .6; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.stroke();
    // skyline
    const base = H;
    city.forEach((b, i) => {
      ctx.fillStyle = '#062419'; ctx.fillRect(b.x, base - b.h, b.w, b.h);
      ctx.fillStyle = 'rgba(255,220,120,.5)';
      for (let wy = base - b.h + 8; wy < base - 6; wy += 11) for (let wx = b.x + 5; wx < b.x + b.w - 5; wx += 9)
        if (Math.sin(wx * 12.9 + wy * 78.2 + i + Math.floor(t * .3 + b.lit * 5)) > .35) ctx.fillRect(wx, wy, 4, 5);
    });
    // your HQ tower
    const tw = Math.max(46, W * .08), th = 60 + share / 100 * (H * .62), tx = W / 2 - tw / 2, ty = base - th;
    const tg = ctx.createLinearGradient(tx, 0, tx + tw, 0); tg.addColorStop(0, '#0f6b48'); tg.addColorStop(.5, '#2ee59d'); tg.addColorStop(1, '#0f6b48');
    ctx.save(); ctx.shadowColor = '#2ee59d'; ctx.shadowBlur = 30; ctx.fillStyle = tg; ctx.fillRect(tx, ty, tw, th); ctx.restore();
    ctx.fillStyle = 'rgba(0,40,25,.6)';
    for (let wy = ty + 12; wy < base - 8; wy += 14) ctx.fillRect(tx + 6, wy, tw - 12, 5);
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(tx - 4, ty); ctx.lineTo(W / 2, ty - 26); ctx.lineTo(tx + tw + 4, ty); ctx.fill();
    ctx.fillStyle = '#04140d'; ctx.font = '900 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('YOU', W / 2, ty - 6);
    // donut
    const dx = W / 2, dy = Math.min(H * .34, ty - 80 > 90 ? H * .34 : H * .3), R = Math.min(W, H) * .2;
    const alive = rivals.filter(r => r.alive), each = alive.length ? (100 - share) / alive.length : 0;
    let a0 = -Math.PI / 2;
    ctx.lineWidth = R * .32;
    const segs = [{ v: share, c: '#ffd23f' }].concat(alive.map(r => ({ v: each, c: r.c })));
    segs.forEach((s, i) => { const a1 = a0 + s.v / 100 * 6.283; ctx.strokeStyle = s.c; ctx.save(); if (!i) { ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 25; } ctx.beginPath(); ctx.arc(dx, dy, R, a0 + .01, a1 - .01); ctx.stroke(); ctx.restore(); a0 = a1; });
    ctx.fillStyle = '#fff'; ctx.font = '900 ' + Math.round(R * .42) + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(share.toFixed(1) + '%', dx, dy); ctx.font = '600 11px system-ui'; ctx.fillStyle = '#9fe8c8'; ctx.fillText('MARKET SHARE', dx, dy + R * .32);
    // rivals orbiting
    rivals.forEach(r => {
      if (!r.alive && r.state === 0) return;
      r.a += dt * .25;
      let rx = dx + Math.cos(r.a) * R * 1.75, ry = dy + Math.sin(r.a) * R * 1.05, sc = 1;
      if (r.state === 1) { r.t += dt * .9; const k = Math.min(1, r.t), e = k * k; rx += (dx - rx) * e; ry += (dy - ry) * e; sc = 1 - e * .8; if (k >= 1) { r.state = 0; for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, v = 60 + Math.random() * 180; coins.push({ x: dx, y: dy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, l: 1.4 }); } } }
      ctx.save(); ctx.translate(rx, ry); ctx.scale(sc, sc);
      ctx.fillStyle = r.c; ctx.shadowColor = r.c; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#04140d'; ctx.font = '800 12px system-ui'; ctx.fillText(r.n[0], 0, 1);
      ctx.fillStyle = 'rgba(230,255,240,.8)'; ctx.font = '600 10px system-ui'; ctx.fillText(r.n, 0, 26);
      ctx.restore();
    });
    for (let i = coins.length - 1; i >= 0; i--) { const c = coins[i]; c.l -= dt; c.vy += 220 * dt; c.x += c.vx * dt; c.y += c.vy * dt; if (c.l <= 0) { coins.splice(i, 1); continue; } ctx.globalAlpha = Math.min(1, c.l); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 5 * Math.abs(Math.cos(c.l * 8)) + 1, 5, 0, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; }
    // ticker
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, 0, W, 24);
    tick -= dt * 70; ctx.font = '700 12px ui-monospace,Consolas,monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#2ee59d';
    const tw2 = ctx.measureText(ticker + '     ').width; if (tick < -tw2) tick += tw2;
    for (let x = tick; x < W; x += tw2) ctx.fillText(ticker + '     ', x, 12);
    ctx.textBaseline = 'alphabetic';
  }
  function setTotal(T, gained) {
    total = T; const r = rivals.find(r => r.alive);
    if (r) { r.alive = false; r.state = 1; r.t = 0; bought++; }
    hist.push(+target().toFixed(2));
    ticker = (r ? 'BREAKING: You acquire ' + r.n + ' (+' + gained + ' pts)' : 'MARKET CORNERED') + ' · Share ' + target().toFixed(1) + '% · Rivals left ' + rivals.filter(x => x.alive).length + ' · ';
  }
  function readout() {
    const alive = rivals.filter(r => r.alive).length, each = alive ? (100 - share) / alive : 0;
    const hhi = Math.round(share * share + alive * each * each);
    return '<div><small>Market share</small><b>' + share.toFixed(1) + '%</b></div><div><small>Rivals left</small><b>' + alive + '</b></div><div><small>HHI</small><b>' + hhi + '</b></div><div><small>Valuation</small><b>£' + (share * share * 0.12).toFixed(1) + 'bn</b></div>';
  }
  resize();
  return { resize, frame, setTotal, readout, finalLine: T => { const s = 5 + 95 * T / 10000; return 'You finished with ' + s.toFixed(1) + '% market share — ' + (s > 90 ? 'the CMA is on the phone.' : s > 50 ? 'a dominant firm by any definition.' : s > 25 ? 'the legal monopoly threshold is 25%. Congrats?' : 'still a price taker at heart.'); } };
};
