// node tools/scenetest.js [subject ...]  -> smoke-tests every registered scene against a mock canvas
// Runs each scene for many frames across the whole 0..10,000 score range, with and without the in-scene console,
// and checks the scene API: stop(), stats() -> [{l,v}], award(score,total) -> string|null, headline() -> string, era() -> number.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
let rafQ = [], now = 0, withPanel = false;
const grad = { addColorStop(){} };
function mockCtx(){ return new Proxy({}, { get(t, k){ if(k in t) return t[k];
  if(k==='createLinearGradient'||k==='createRadialGradient'||k==='createConicGradient'||k==='createPattern') return () => grad;
  if(k==='measureText') return s => ({ width: String(s).length * 7 });
  if(k==='getTransform') return () => ({ a:1,b:0,c:0,d:1,e:0,f:0 });
  if(k==='getLineDash') return () => [];
  if(k==='isPointInPath') return () => false;
  return () => {}; }, set(t, k, v){ t[k] = v; return true; } }); }
function mockCanvas(w, h){ const ctx = mockCtx(); return { clientWidth:w, clientHeight:h, width:0, height:0, getContext: () => ctx,
  getBoundingClientRect: () => ({ left:0, top:0, width:w, height:h }) }; }
const consoleEl = { offsetParent:{}, getBoundingClientRect: () => ({ left:820, top:16, width:440, height:600 }) };
global.window = global; global.devicePixelRatio = 1;
global.performance = { now: () => now };
global.requestAnimationFrame = f => { rafQ.push(f); return rafQ.length; };
global.cancelAnimationFrame = () => {};
global.document = { getElementById: id => (id==='console' && withPanel ? consoleEl : null), body: {}, createElement: () => mockCanvas(10,10) };
global.getComputedStyle = () => ({ position:'absolute', getPropertyValue: () => '' });
let errors = [];
const origErr = console.error; console.error = (...a) => { errors.push(a.map(x => x && x.stack ? x.stack.split('\n').slice(0,3).join(' | ') : String(x)).join(' ')); };
require(path.join(root, 'js', 'visuals.js'));
const dir = path.join(root, 'js', 'scenes');
for(const f of fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []) if(f.endsWith('.js')) require(path.join(dir, f));
const want = process.argv.slice(2);
const subs = want.length ? want : ['physics','maths','economics', ...(fs.existsSync(dir) ? fs.readdirSync(dir).filter(f=>f.endsWith('.js')).map(f=>f.replace(/\.js$/,'')) : [])];
function frames(n){ for(let i=0;i<n;i++){ now += 16.7; const q = rafQ; rafQ = []; q.forEach(f => f(now)); } }
let fail = 0;
for(const subj of subs){
  const probs = [];
  if(!Visuals.has(subj)) { console.log('✗', subj, '— no scene registered (falls back to Cog Tower)'); fail++; continue; }
  for(const [w,h,panel] of [[1280,720,true],[600,420,false],[390,300,false]]){
    errors = []; rafQ = []; withPanel = panel;
    let v; try { v = Visuals.create(subj, mockCanvas(w,h)); } catch(e){ probs.push('create threw: '+e.message); continue; }
    for(const fn of ['stop','stats','award','headline','era']) if(typeof v[fn] !== 'function') probs.push('missing '+fn+'()');
    if(probs.length) break;
    frames(30); let total = 0, miles = [];
    const scores = [5,10,20,50,100];
    for(let i=0;i<160;i++){ const s = scores[(i*7)%5]; total = Math.min(10000, total + s*10*(i<40?1:2));
      let m; try { m = v.award(s, total); } catch(e){ probs.push('award threw at '+total+': '+e.message); break; }
      if(m!=null && typeof m!=='string') probs.push('award returned non-string'); if(m) miles.push(m);
      frames(6);
      try { const st = v.stats(); if(!Array.isArray(st) || st.some(x => typeof x.l!=='string' || typeof x.v!=='string')) probs.push('stats() must return [{l:string,v:string}]');
        const hl = v.headline(); if(typeof hl!=='string' || !hl) probs.push('headline() must return a non-empty string');
        const er = v.era(); if(typeof er!=='number') probs.push('era() must return a number'); } catch(e){ probs.push('api threw: '+e.message); break; }
      if(errors.length){ probs.push('frame error at total '+total+': '+errors[0]); break; } }
    frames(120); if(errors.length) probs.push('frame error at end: '+errors[0]);
    v.stop(); frames(5);
    if(w===1280) console.log('  '+subj+' milestones ('+miles.length+'):', miles.slice(0,14).join(' · ')+(miles.length>14?' …':''), '| headline:', v.headline(), '| stats:', v.stats().map(s=>s.l+'='+s.v).join(', '));
    if(probs.length) break;
  }
  const uniq = [...new Set(probs)];
  console.log(uniq.length ? '✗ '+subj+'\n    '+uniq.join('\n    ') : '✓ '+subj);
  if(uniq.length) fail++;
}
console.error = origErr;
process.exit(fail ? 1 : 0);
