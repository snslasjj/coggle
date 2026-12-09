# COGGLE — A-level Revision Arena

Run: open index.html in a browser, or serve the folder:
  python3 -m http.server 8000  → http://localhost:8000
No dependencies, no build step.

## Subjects & scenes (scene advances with your running total, 0 → 10,000)
- AQA Physics — Rocket to the Milky Way: launch pad → Moon → Mars → Jupiter → Saturn → Milky Way
- AQA Maths — Through the Ages: Iron Age → Classical → Medieval → Renaissance → Industrial → Modern → Far Future
- Edexcel Economics A — Treasure Dig: plain dirt → coins, gems, gold bars, necklaces, crowns → overflowing chest

## How it plays
- Timers per question: Short 20–35 s · Medium 45–65 s · Long 90–120 s (harder/numerical questions get longer); 10 questions per run, difficulty rising
- Question and feedback sit on an in-scene prop: a hologram beamed from the rocket, a tablet that changes material each era, a wooden board hung in the dig
- Each answer pops up its tier title, points and any milestone ("Reached Mars!", "New era: Renaissance!", "Found: Gold bars!")
- Grading: keyword/mark-point matching → 5/10/20/50/100, ×10 → max 10,000
- Daily streak: answer at least one question each day to grow your 🔥 streak; the home screen shows the current streak, best streak and the last 7 days, and warns when today's go is still needed (kept when you "Reset progress")
- Extras: 3-2-1 intro, answer streaks, personal bests, session history chart, answer review, copy-result button
- Keys: Enter submit/next · Shift+Enter new line · M mute · Esc quit
- No repeats: never-asked questions always come first; only after the whole bank is used do the longest-ago ones return ("Reset progress" clears history)

## Question bank (737 questions)
Questions are shared between AQA and Edexcel unless tagged with boards=. New banks go in tools/banks/<subject>.py using G(subject, level, length, ...).
Edit tools/build_questions.py (or the tools/extra_*.py files it loads), run it (writes data/questions.json + js/questions-data.js), then run
`node tools/selftest.js` — every model answer must score 100.
