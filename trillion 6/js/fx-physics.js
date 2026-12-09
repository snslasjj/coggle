// Physics: Particle Accelerator — proton in a storage ring, v = 1 - 0.5*10^(-total/1000)
window.FX = window.FX || {};
FX.physics = function (cv) {
  const ctx = cv.getContext('2d');
  let W = 1, H = 1, total = 0, shown = 0, ang = 0, flash = 0, sparks = [], shock = [];
  const MP = 938.272; // MeV
  const stars = Array.from({ length: 260 }, () => ({ a: Math.random() * 6.283, d: Math.random(), z: Math.random() }));
  const eps = T => 0.5 * Math.pow(10, -T / 1000);
  function resize() { const dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth || 600; H = cv.clientHeight || 400; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function stats(T) { const e = eps(T), v = 1 - e, g = 1 / Math.sqrt(e * (2 - e)); return { e, v, g, E: g * MP, nines: Math.log10(1 / (2 * e)) }; }
  function fmtV(s) { const d = Math.min(13, Math.max(2, Math.floor(-Math.log10(s.e)) + 2)); return s.v.toFixed(d) + 'c'; }
  function fmtE(m) { return m < 1e3 ? m.toFixed(1) + ' MeV' : m < 1e6 ? (m / 1e3).toFixed(m < 1e4 ? 2 : 1) + ' GeV' : (m / 1e6).toFixed(2) + ' TeV'; }
  function frame(dt, t) {
    shown += (total - shown) * Math.min(1, dt * 1.8);
    const s = stats(shown), warp = s.nines;
    const cx = W / 2, cy = H * .5, rx = W * .38, ry = Math.min(rx * .42, H * .3);
    // deep space
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(W, H) * .8);
    g.addColorStop(0, '#0d1b4d'); g.addColorStop(.55, '#050a22'); g.addColorStop(1, '#010208');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // warp-star streaks (length grows with nines)
    ctx.lineCap = 'round';
    for (const st of stars) {
      st.d += dt * (.03 + warp * .05) * (0.3 + st.z); if (st.d > 1) { st.d = 0.02; st.a = Math.random() * 6.283; }
      const R = Math.max(W, H) * .75 * st.d * st.d, len = 1 + warp * 6 * st.d;
      const x = cx + Math.cos(st.a) * R, y = cy + Math.sin(st.a) * R;
      ctx.strokeStyle = 'rgba(' + (180 + 70 * st.z | 0) + ',220,255,' + (.25 + .6 * st.d) + ')'; ctx.lineWidth = .6 + st.z * 1.4 * st.d;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(st.a) * len, y - Math.sin(st.a) * len); ctx.stroke();
    }
    // nebula glow
    const ng = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx * 1.2);
    ng.addColorStop(0, 'rgba(162,107,255,' + (.12 + warp * .02) + ')'); ng.addColorStop(1, 'transparent');
    ctx.fillStyle = ng; ctx.fillRect(0, 0, W, H);
    // beam pipe
    ctx.save();
    ctx.lineWidth = 18; ctx.strokeStyle = '#141a33'; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 6.283); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(79,195,255,.55)'; ctx.shadowColor = '#4fc3ff'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 6.283); ctx.stroke();
    ctx.restore();
    // dipole magnets
    const N = 24, speed = 1.1 + warp * 1.15;
    ang += dt * speed;
    for (let i = 0; i < N; i++) {
      const a = i / N * 6.283, x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
      let d = ((ang - a) % 6.283 + 6.283) % 6.283; const hot = Math.max(0, 1 - d / 1.2);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx));
      ctx.fillStyle = hot > 0 ? 'rgba(' + (60 + 195 * hot | 0) + ',' + (120 + 100 * hot | 0) + ',255,1)' : '#26305a';
      ctx.shadowColor = '#7fd8ff'; ctx.shadowBlur = 20 * hot;
      ctx.fillRect(-9, -14, 18, 28); ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(-9, -14, 18, 5);
      ctx.restore();
    }
    // proton trail
    const trail = Math.min(5.5, .5 + warp * .6);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 60; k++) {
      const f = k / 60, a = ang - f * trail;
      const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
      ctx.fillStyle = 'rgba(' + (120 + 135 * (1 - f) | 0) + ',' + (170 + 60 * (1 - f) | 0) + ',255,' + (.5 * (1 - f)) + ')';
      ctx.beginPath(); ctx.arc(x, y, 5 * (1 - f) + 1, 0, 6.283); ctx.fill();
    }
    const px = cx + Math.cos(ang) * rx, py = cy + Math.sin(ang) * ry, pr = 7 + Math.log10(s.g) * 2.2;
    const pg = ctx.createRadialGradient(px, py, 0, px, py, pr * 4);
    pg.addColorStop(0, '#ffffff'); pg.addColorStop(.25, '#9fe3ff'); pg.addColorStop(.6, 'rgba(162,107,255,.35)'); pg.addColorStop(1, 'transparent');
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px, py, pr * 4, 0, 6.283); ctx.fill();
    if (Math.random() < .3 + warp * .07) sparks.push({ x: px, y: py, vx: (Math.random() - .5) * 120, vy: (Math.random() - .5) * 120, l: .6 });
    for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.l <= 0) { sparks.splice(i, 1); continue; } ctx.fillStyle = 'rgba(160,220,255,' + p.l + ')'; ctx.fillRect(p.x, p.y, 2, 2); }
    for (let i = shock.length - 1; i >= 0; i--) { const sh = shock[i]; sh.r += dt * 520; sh.l -= dt * .8; if (sh.l <= 0) { shock.splice(i, 1); continue; } ctx.strokeStyle = 'rgba(160,220,255,' + sh.l + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(sh.x, sh.y, sh.r, 0, 6.283); ctx.stroke(); }
    ctx.restore();
    // detector label
    ctx.fillStyle = 'rgba(200,230,255,.7)'; ctx.font = '600 11px ui-monospace,Consolas,monospace';
    ctx.fillText('SYNCHROTRON · p⁺ · ' + Math.round(speed * 60 / 6.283 * 10) / 10 + ' laps/s (visual)', 14, 22);
    if (flash > 0) { flash -= dt; ctx.fillStyle = 'rgba(180,230,255,' + flash * .5 + ')'; ctx.fillRect(0, 0, W, H); }
  }
  function setTotal(T, gained) {
    total = T; flash = .5 + gained / 1500;
    const s = stats(shown), x = W / 2 + Math.cos(ang) * W * .38, y = H / 2 + Math.sin(ang) * Math.min(W * .38 * .42, H * .3);
    for (let i = 0; i < 1 + gained / 250; i++) shock.push({ x, y, r: 5 + i * 25, l: 1 });
  }
  function readout() {
    const s = stats(shown);
    return '<div><small>Speed</small><b>' + fmtV(s) + '</b></div><div><small>Lorentz γ</small><b>' + (s.g < 1000 ? s.g.toFixed(3) : s.g.toExponential(3)) + '</b></div><div><small>Energy</small><b>' + fmtE(s.E) + '</b></div>' + (s.E > 6.8e6 ? '<div><small>vs LHC</small><b>' + (s.E / 6.8e6).toFixed(1) + '×</b></div>' : '');
  }
  resize();
  return { resize, frame, setTotal, readout, finalLine: T => { const s = stats(T); return 'Your proton hit ' + fmtV(s) + ' with γ = ' + (s.g < 1000 ? s.g.toFixed(2) : s.g.toExponential(2)) + ' and E = ' + fmtE(s.E) + '.'; } };
};
