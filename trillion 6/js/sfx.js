// SFX — tiny WebAudio synth (no audio files). Mute state persisted.
(function () {
  let ac = null, master = null, muted = localStorage.getItem('trillion_muted') === '1';
  function ctx() {
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); master = ac.createGain(); master.gain.value = .35; master.connect(ac.destination); }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(f, t0, dur, type = 'sine', vol = .3, f2) {
    const c = ctx(); if (!c || muted) return;
    const o = c.createOscillator(), g = c.createGain(), s = c.currentTime + t0;
    o.type = type; o.frequency.setValueAtTime(f, s); if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + dur);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .01); g.gain.exponentialRampToValueAtTime(.0001, s + dur);
    o.connect(g); g.connect(master); o.start(s); o.stop(s + dur + .05);
  }
  function noise(t0, dur, vol = .2, freq = 1200) {
    const c = ctx(); if (!c || muted) return;
    const b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), s = c.currentTime + t0;
    f.type = 'bandpass'; f.frequency.setValueAtTime(freq, s); f.frequency.exponentialRampToValueAtTime(freq * 4, s + dur);
    g.gain.value = vol; src.buffer = b; src.connect(f); f.connect(g); g.connect(master); src.start(s);
  }
  const NOTES = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
  const SFX = {
    get muted() { return muted; },
    toggle() { muted = !muted; localStorage.setItem('trillion_muted', muted ? '1' : '0'); if (!muted) SFX.click(); return muted; },
    unlock() { ctx(); },
    click() { tone(880, 0, .06, 'triangle', .15); },
    select() { tone(660, 0, .08, 'triangle', .2); tone(990, .06, .12, 'triangle', .18); },
    start() { [0, 1, 2, 3].forEach(i => tone(NOTES[i], i * .08, .25, 'square', .1)); noise(0, .5, .15, 400); },
    tick(low) { tone(low ? 1200 : 900, 0, .05, 'square', low ? .12 : .05); },
    submit() { tone(440, 0, .08, 'triangle', .2, 660); },
    timeout() { tone(220, 0, .35, 'sawtooth', .18, 110); tone(207, .05, .35, 'sawtooth', .12, 100); },
    score(tierIdx, subject) {
      const n = tierIdx + 1; // 1..5 notes
      for (let i = 0; i < n; i++) tone(NOTES[i], i * .09, .35, tierIdx >= 3 ? 'square' : 'triangle', tierIdx >= 3 ? .12 : .2);
      if (subject === 'physics') { tone(120, 0, .6 + tierIdx * .15, 'sawtooth', .12, 120 * (2 + tierIdx)); noise(0, .4 + tierIdx * .1, .12, 800); }
      if (subject === 'maths') for (let i = 0; i < 3 + tierIdx; i++) tone(1568 * Math.pow(1.122, i), .25 + i * .07, .5, 'sine', .07);
      if (subject === 'economics') for (let i = 0; i < 2 + tierIdx * 2; i++) { tone(2093, .2 + i * .06, .08, 'square', .06); tone(2637, .23 + i * .06, .12, 'square', .05); }
      if (tierIdx === 4) [0, 2, 4, 5].forEach((k, i) => tone(NOTES[k] * 2, .5 + i * .1, .4, 'triangle', .12));
    },
    fanfare(frac) {
      const seq = frac > .7 ? [0, 1, 2, 3, 2, 3, 4, 5] : frac > .35 ? [0, 1, 2, 3, 4] : [2, 1, 0];
      seq.forEach((k, i) => tone(NOTES[k], i * .13, .4, 'square', .1));
      seq.forEach((k, i) => tone(NOTES[k] / 2, i * .13, .4, 'triangle', .12));
    }
  };
  window.SFX = SFX;
})();
