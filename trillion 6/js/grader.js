// Grader: keyword / mark-point matching -> one of 5,10,20,50,100
(function () {
  const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', 'ˣ': 'x', 'ⁿ': 'n' };
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[−–—]/g, '-').replace(/[×·]/g, '*').replace(/[’‘]/g, "'")
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹ˣⁿ]+/g, r => '^' + [...r].map(c => SUP[c]).join('')).replace(/\*\*/g, '^')
      .replace(/\s+/g, ' ').trim();
  }
  const strip = s => s.replace(/\s+/g, '');
  function numbers(s) {
    return (s.replace(/(\d),(\d{3})/g, '$1$2').match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
  }
  function altHit(alt, ans, ansS, nums) {
    if (alt[0] === '#') { const v = Number(alt.slice(1)); return nums.some(n => Math.abs(n - v) < 1e-9); }
    if (alt[0] === '=') return ansS === strip(norm(alt.slice(1)));
    return ansS.includes(strip(norm(alt)));
  }
  function grade(q, answer, length) {
    const ans = norm(answer), ansS = strip(ans), nums = numbers(ans);
    const hits = [], misses = [];
    q.points.forEach(p => (p.k.some(a => altHit(a, ans, ansS, nums)) ? hits : misses).push(p.t));
    const need = q.need || q.points.length;
    const frac = ans ? Math.min(1, hits.length / need) : 0;
    const words = ans ? ans.split(' ').length : 0;
    let score;
    if (!ans) score = 5;
    else if (frac >= 1) {
      const thin = (length === 'long' && words < 14) || (length === 'medium' && words < 4 && q.points.length > 2);
      score = thin ? 50 : 100;
    } else if (frac >= 0.75) score = 50;
    else if (frac >= 0.5) score = 20;
    else if (frac > 0) score = 10;
    else score = 5;
    return { score, hits, misses, frac, need, thin: frac >= 1 && score === 50 };
  }
  window.Grader = { grade, norm };
})();
