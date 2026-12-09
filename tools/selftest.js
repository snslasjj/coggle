// node tools/selftest.js  -> every model answer must self-grade 100
const path=require('path'); global.window={};
require(path.join(__dirname,'..','js','grader.js')); require(path.join(__dirname,'..','js','questions-data.js'));
const G=window.Grader, Q=window.QUESTIONS; const bad=[];
for(const q of Q){ const r=G.grade(q,q.model); if(r.score!==100) bad.push(q.id+' '+r.score+' missed:'+r.missed.join(';'));
  const z=G.grade(q,'I do not know'); if(z.score>10) bad.push('NOKNOW '+q.id+' '+z.score); }
console.log(bad.join('\n')||'all ok', Q.length);
