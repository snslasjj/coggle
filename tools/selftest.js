
global.window={}; require('/mnt/session/outputs/trillion/js/grader.js'); require('/mnt/session/outputs/trillion/js/questions-data.js');
const G=window.Grader, Q=window.QUESTIONS; let bad=[];
for(const q of Q){ const r=G.grade(q,q.model); if(r.score!==100) bad.push(q.id+' '+r.score+' missed:'+r.missed.join(';')+' note:'+r.note); 
 const z=G.grade(q,'I do not know'); if(z.score>10) bad.push('NOKNOW '+q.id+' '+z.score+' '+z.hits);}
console.log(bad.join('\n')||'all ok', Q.length);
