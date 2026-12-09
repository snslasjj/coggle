/* Grader: keyword / mark-point matching -> one of 5,10,20,50,100 */
(function(){
  const SUP = {'⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9','⁻':'-','ˣ':'x','ⁿ':'n'};
  function norm(s){
    s = String(s||'').toLowerCase();
    s = s.replace(/[−–—]/g,'-').replace(/×/g,'x').replace(/π/g,'pi').replace(/µ/g,'μ').replace(/[‘’]/g,"'").replace(/≥/g,'>=').replace(/≤/g,'<=').replace(/½/g,'1/2').replace(/¼/g,'1/4');
    s = s.replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹⁻ˣⁿ]+)/g, m => '^' + m.split('').map(c=>SUP[c]).join(''));
    s = s.replace(/\*\*/g,'^');
    return s.replace(/\s+/g,' ').trim();
  }
  const strip = s => s.replace(/\s+/g,'');
  function numbers(st){
    let t = st.replace(/,(?=\d{3})/g,'').replace(/(\d)(?:x|\*)10\^\(?(-?\d+)\)?/g,'$1e$2').replace(/(^|[^\d.])10\^\(?(-?\d+)\)?/g,'$11e$2');
    const out = [];
    const re = /(-?\d*\.?\d+(?:e-?\d+)?)(?:\/(\d*\.?\d+))?/g; let m;
    while((m = re.exec(t))){ let v = parseFloat(m[1]); if(m[2]) { out.push(v); v = v/parseFloat(m[2]); } out.push(v); if(m[1][0]==='-') out.push(-v); }
    return out;
  }
  function lev(a,b){ const d=[]; for(let i=0;i<=a.length;i++){d[i]=[i];} for(let j=1;j<=b.length;j++)d[0][j]=j;
    for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++) d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
    return d[a.length][b.length]; }
  // returns fraction 0..1 of an alternative matched
  function altScore(alt, A){
    if(alt[0]==='=') return A.st === strip(norm(alt.slice(1))) ? 1 : 0;
    if(alt[0]==='#'){ const v = parseFloat(alt.slice(1)); const tol = Math.max(Math.abs(v)*0.02, 1e-9);
      return A.nums.some(n => Math.abs(n - v) <= tol) ? 1 : 0; }
    const parts = alt.split(' && ').map(p=>norm(p)); let hit = 0;
    for(const p of parts){ if(A.sp.includes(p) || (strip(p) && A.st.includes(strip(p)))) hit++; }
    return hit/parts.length;
  }
  function grade(q, answer){
    const sp = norm(answer), st = strip(sp);
    const A = {sp, st, nums: numbers(st)};
    const words = sp ? sp.split(' ').length : 0;
    const hits = [], missed = []; let got = 0, close = false;
    for(const p of q.points){
      let best = 0; for(const a of p.kw) best = Math.max(best, altScore(a, A));
      if(best >= 1){ hits.push(p.label); got += 1; }
      else { missed.push(p.label); got += best*0.5;
        if(q.length==='short' && st.length>=3) for(const a of p.kw){ if(/^[#=]/.test(a)||a.includes('&&')) continue; const k=strip(norm(a)); if(k.length>=4 && lev(st,k) <= Math.max(1,Math.floor(k.length/5))) close = true; } }
    }
    const r = q.points.length ? got/q.points.length : 0;
    let score;
    if(!st) score = 5;
    else if(r >= 0.999) score = 100;
    else if(close || r >= 0.75) score = 50;
    else if(r >= 0.5) score = 20;
    else if(r > 0) score = 10;
    else score = 5;
    let note = '';
    if(score===100 && q.length==='long' && words < 14){ score = 50; note = 'All points hit, but too brief for full marks — write it out in full sentences (14+ words).'; }
    if(close && score===50 && !hits.length) note = 'So close — check your spelling!';
    return {score, hits, missed, ratio:r, note};
  }
  window.Grader = {grade, norm, numbers};
})();
