// Ambient animated background + celebration bursts
(function () {
  const cv = document.getElementById('bg'), ctx = cv.getContext('2d');
  let W, H, dpr, parts = [], burst = [], colA = '#8aa7ff', colB = '#ff7ad9';
  function resize() { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  resize(); addEventListener('resize', resize);
  for (let i = 0; i < 90; i++) parts.push({ x: Math.random(), y: Math.random(), r: Math.random() * 2 + .3, s: Math.random() * .02 + .004, p: Math.random() * 6.28 });
  function readTheme() { const cs = getComputedStyle(document.body); colA = cs.getPropertyValue('--a').trim() || colA; colB = cs.getPropertyValue('--b').trim() || colB; }
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; const t = now / 1000;
    ctx.clearRect(0, 0, W, H);
    // soft aurora blobs
    for (let k = 0; k < 2; k++) {
      const x = W * (.3 + .4 * Math.sin(t * .07 + k * 3)), y = H * (.4 + .3 * Math.cos(t * .05 + k * 2));
      const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(W, H) * .45);
      g.addColorStop(0, (k ? colB : colA) + '22'); g.addColorStop(1, 'transparent');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    for (const p of parts) {
      p.y -= p.s * dt * 3; if (p.y < -.02) { p.y = 1.02; p.x = Math.random(); }
      const a = .35 + .35 * Math.sin(t * 2 + p.p);
      ctx.globalAlpha = a; ctx.fillStyle = p.r > 1.6 ? colB : colA;
      ctx.beginPath(); ctx.arc(p.x * W + Math.sin(t * .5 + p.p) * 12, p.y * H, p.r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = burst.length - 1; i >= 0; i--) {
      const b = burst[i]; b.life -= dt; b.vy += 260 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt;
      if (b.life <= 0 || b.y > H + 20) { burst.splice(i, 1); continue; }
      ctx.save(); ctx.globalAlpha = Math.min(1, b.life); ctx.translate(b.x, b.y); ctx.rotate(b.rot); ctx.fillStyle = b.c; ctx.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); ctx.restore();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  window.BG = {
    theme() { setTimeout(readTheme, 30); },
    confetti(n = 160, x = W / 2, y = H / 3) {
      const cols = [colA, colB, '#ffffff', '#ffe066'];
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 200 + Math.random() * 500; burst.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 250, s: 6 + Math.random() * 8, c: cols[i % 4], life: 2 + Math.random() * 2, rot: 0, vr: (Math.random() - .5) * 14 }); }
    }
  };
  readTheme();
})();
