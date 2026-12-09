# COGGLE — A-level Revision Arena

Run: open index.html in a browser, or serve the folder:
  python3 -m http.server 8000  → http://localhost:8000
No dependencies, no build step.

## Subjects & scenes (scene advances with your running total, 0 → 10,000)
- AQA Physics — Rocket to the Milky Way: launch pad → Moon → Mars → Jupiter → Saturn → Milky Way
- AQA Maths — Through the Ages: Iron Age → Classical → Medieval → Renaissance → Industrial → Modern → Far Future
- Edexcel Economics A — Treasure Dig: plain dirt → coins, gems, gold bars, necklaces, crowns → overflowing chest

## How it plays
- Short (10 s) · Medium (30 s) · Long (60 s); 10 questions per run, difficulty rising
- Question and feedback appear inside the scene (Mission Control / The Chronicle / Dig Log)
- Grading: keyword/mark-point matching → 5/10/20/50/100, ×10 → max 10,000
- Extras: 3-2-1 intro, streaks, personal bests, session history chart, answer review, copy-result button
- Keys: Enter submit/next · Shift+Enter new line · M mute · Esc quit
- No repeats: seen question IDs stored in localStorage until the pool is used up ("Reset progress" on the home screen clears it)

## Question bank (145 questions)
Edit tools/build_questions.py, run it (writes data/questions.json + js/questions-data.js), then run
`node tools/selftest.js` — every model answer must score 100.
