// Maths: Infinite Fractal — animated Mandelbrot zoom; depth = 10^(12 * total/10000)
window.FX = window.FX || {};
FX.maths = function (cv) {
  const ctx = cv.getContext('2d');
  const CX = -0.743643887037158704752191506114774, CY = 0.131825904205311970493132056385139;
  const MAXLOG = 12;
  let W = 1, H = 1, total = 0, lz = 0, target = 0, ambient = 0;
  // palette (cosine palette — magenta / gold / violet)
  const PAL = new Uint8ClampedArray(1024 * 3);
  const STOPS = [[0, 11, 2, 33], [.18, 91, 31, 143], [.38, 255, 79, 216], [.55, 255, 209, 102], [.66, 255, 246, 224], [.8, 120, 40, 170], [1, 11, 2, 33]];
  for (let i = 0; i < 1024; i++) {
    const t = i / 1024; let k = 0; while (STOPS[k + 1][0] < t) k++;
    const a = STOPS[k], b = STOPS[k + 1], u = (t - a[0]) / (b[0] - a[0]), s = u * u * (3 - 2 * u);
    for (let c = 0; c < 3; c++) PAL[i * 3 + c] = a[c + 1] + (b[c + 1] - a[c + 1]) * s;
  }
  const lo = { c: document.createElement('canvas'), buf: null, w: 0, h: 0, img: null };
  const hi = { c: document.createElement('canvas'), buf: null, w: 0, h: 0, img: null, row: 0, z: -1, done: false };
  function alloc(L, w, h) { L.w = w; L.h = h; L.c.width = w; L.c.height = h; L.buf = new Float32Array(w * h); L.img = L.c.getContext('2d').createImageData(w, h); }
  function resize() {
    const dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth || 600; H = cv.clientHeight || 400; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const hw = Math.round(Math.min(W * dpr * .8, 680)), hh = Math.round(hw * H / W);
    alloc(hi, hw, hh); alloc(lo, Math.max(60, hw >> 2), Math.max(40, hh >> 2)); hi.z = -1; hi.done = false; hi.row = 0; lo.z = -1;
  }
  const iters = z => Math.floor(200 + 30 * z * z + 20 * z);
  function computeRows(L, z, y0, y1) {
    const w = L.w, h = L.h, scale = 3.4 / Math.pow(10, z) / w, maxIt = iters(z), buf = L.buf;
    for (let y = y0; y < y1; y++) {
      const ci = CY + (y - h / 2) * scale;
      for (let x = 0; x < w; x++) {
        const cr = CX + (x - w / 2) * scale;
        // cardioid / bulb test
        const q = (cr - .25) * (cr - .25) + ci * ci;
        if (q * (q + (cr - .25)) <= .25 * ci * ci || (cr + 1) * (cr + 1) + ci * ci <= .0625) { buf[y * w + x] = -1; continue; }
        let zr = 0, zi = 0, zr2 = 0, zi2 = 0, n = 0;
        while (n < maxIt && zr2 + zi2 <= 256) { zi = 2 * zr * zi + ci; zr = zr2 - zi2 + cr; zr2 = zr * zr; zi2 = zi * zi; n++; }
        buf[y * w + x] = n >= maxIt ? -1 : n + 1 - Math.log2(Math.log2(zr2 + zi2) / 2);
      }
    }
  }
  function colorize(L, off, rows) {
    const d = L.img.data, b = L.buf, n = L.w * (rows == null ? L.h : rows);
    let mn = Infinity; for (let i = 0; i < n; i += 7) { const v = b[i]; if (v >= 0 && v < mn) mn = v; }
    if (!isFinite(mn)) mn = 0; mn = Math.max(0, mn - 1);
    for (let i = 0; i < n; i++) {
      const v = b[i], j = i * 4;
      if (v < 0) { d[j] = 8; d[j + 1] = 0; d[j + 2] = 18; d[j + 3] = 255; continue; }
      const k = ((Math.log(v - mn + 1) * 170 + off) % 1024 + 1024) % 1024 | 0;
      d[j] = PAL[k * 3]; d[j + 1] = PAL[k * 3 + 1]; d[j + 2] = PAL[k * 3 + 2]; d[j + 3] = 255;
    }
    L.c.getContext('2d').putImageData(L.img, 0, 0);
  }
  let rings = [];
  function frame(dt, t) {
    target = MAXLOG * total / 10000;
    lz += (target - lz) * Math.min(1, dt * 1.8) + Math.sign(target - lz) * Math.min(Math.abs(target - lz), dt * .05);
    if (Math.abs(target - lz) < .004) lz = target;
    const moving = lz !== target;
    const off = t * 60;
    if (moving || lo.z !== lz) { computeRows(lo, lz, 0, lo.h); lo.z = lz; }
    if (moving) { hi.done = false; hi.row = 0; hi.z = -1; }
    if (!moving && !hi.done) {
      if (hi.z !== lz) { hi.z = lz; hi.row = 0; }
      const t0 = performance.now();
      while (hi.row < hi.h && performance.now() - t0 < 14) { const r1 = Math.min(hi.h, hi.row + 8); computeRows(hi, lz, hi.row, r1); hi.row = r1; }
      if (hi.row >= hi.h) hi.done = true;
    }
    ctx.imageSmoothingEnabled = true;
    // gentle "breathing" zoom for life
    const br = 1 + .025 * Math.sin(t * .6);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(br, br); ctx.rotate(Math.sin(t * .1) * .02); ctx.translate(-W / 2, -H / 2);
    if (hi.done) { colorize(hi, off); ctx.drawImage(hi.c, 0, 0, W, H); }
    else {
      colorize(lo, off); ctx.drawImage(lo.c, 0, 0, W, H);
      if (hi.row > 0 && hi.z === lz) { colorize(hi, off, hi.row); ctx.drawImage(hi.c, 0, 0, hi.w, hi.row, 0, 0, W, H * hi.row / hi.h); }
    }
    ctx.restore();
    // vignette + crosshair
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75);
    vg.addColorStop(0, 'transparent'); vg.addColorStop(1, 'rgba(10,0,20,.75)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,209,102,.5)'; ctx.lineWidth = 1;
    const s = 14 + 3 * Math.sin(t * 3);
    ctx.strokeRect(W / 2 - s, H / 2 - s, 2 * s, 2 * s);
    for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.r *= 1 + dt * 2.5; r.l -= dt; if (r.l <= 0) { rings.splice(i, 1); continue; } ctx.strokeStyle = 'rgba(255,79,216,' + r.l + ')'; ctx.lineWidth = 2; ctx.strokeRect(W / 2 - r.r, H / 2 - r.r * H / W, 2 * r.r, 2 * r.r * H / W); }
    ctx.fillStyle = 'rgba(255,230,250,.75)'; ctx.font = '600 11px ui-monospace,Consolas,monospace';
    ctx.fillText('z ↦ z² + c   ·   max iterations ' + iters(lz), 14, 22);
  }
  function setTotal(T, gained) { total = T; for (let i = 0; i < 1 + gained / 300; i++) rings.push({ r: 6 + i * 10, l: 1.2 }); }
  function readout() {
    const mag = Math.pow(10, lz);
    return '<div><small>Magnification</small><b>' + (mag < 1e4 ? mag.toFixed(1) : '10^' + lz.toFixed(2)) + '×</b></div><div><small>Window width</small><b>' + (3.4 / mag).toExponential(2) + '</b></div><div><small>c</small><b>−0.74364 + 0.13183i</b></div>';
  }
  resize();
  return { resize, frame, setTotal, readout, finalLine: T => 'You dived to 10^' + (MAXLOG * T / 10000).toFixed(2) + '× magnification in Seahorse Valley.' };
};
