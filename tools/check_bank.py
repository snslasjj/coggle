#!/usr/bin/env python3
"""Check one question bank on its own: python3 tools/check_bank.py tools/banks/gcse_history.py
Loads only that bank, prints counts per length/difficulty, flags duplicate questions, then runs the grader:
every model answer must score 100 and 'I do not know' must score 10 or less. Writes nothing into the site."""
import json, os, sys, subprocess, tempfile
from collections import Counter
QS = []
def G(subj, level, length, diff, topic, q, model, points, boards=('aqa','edexcel')):
    assert length in ('short','medium','long'), length
    assert diff in (1,2,3), diff
    assert level in ('gcse','alevel'), level
    assert all(b in ('aqa','edexcel') for b in boards) and boards, boards
    assert points and all(len(p)==2 and p[1] for p in points), q
    pre = f"{subj}-{level}-{length[0]}"
    n = sum(1 for x in QS if x['id'].startswith(pre)) + 1
    QS.append(dict(id=f"{pre}{n:03d}", subject=subj, level=level, boards=list(boards), length=length, diff=diff, topic=topic,
                   q=q, model=model, points=[dict(label=l, kw=k) for l, k in points]))
for f in sys.argv[1:]:
    exec(open(f, encoding='utf-8').read())
print(len(QS), 'questions')
for k, v in sorted(Counter((q['subject'], q['level'], q['length']) for q in QS).items()): print(' ', k, v)
print('  by difficulty:', dict(sorted(Counter((q['length'], q['diff']) for q in QS).items())))
print('  by board:', dict(Counter(tuple(q['boards']) for q in QS)))
d = [q for q, c in Counter(x['q'].strip().lower() for x in QS).items() if c > 1]
if d: print('DUPLICATE QUESTIONS:', d)
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as t:
    t.write('window.QUESTIONS = ' + json.dumps(QS, ensure_ascii=False) + ';\n'); tmp = t.name
js = """const path=require('path'); global.window={}; require(path.join(%r,'js','grader.js')); require(%r);
const G=window.Grader, bad=[]; for(const q of window.QUESTIONS){ const r=G.grade(q,q.model); if(r.score!==100) bad.push(q.id+' model scores '+r.score+' missed: '+r.missed.join('; ')+'  | Q: '+q.q);
 const z=G.grade(q,'I do not know'); if(z.score>10) bad.push('NOKNOW '+q.id+' scores '+z.score); }
console.log(bad.join('\\n')||'grader: all ok');""" % (root, tmp)
r = subprocess.run(['node', '-e', js], capture_output=True, text=True); os.unlink(tmp)
print(r.stdout.strip(), r.stderr.strip())
sys.exit(1 if (d or 'all ok' not in r.stdout) else 0)
