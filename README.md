# TRILLION — A-level Revision Arena

Run: open index.html in a browser, or
  cd trillion && python3 -m http.server 8000  → http://localhost:8000

- Subjects: AQA Physics (Rocket to the Milky Way), AQA Maths (Through the Ages), Edexcel A Economics (Treasure Dig)
- Scenes advance with your running total (0 → 10,000): launch pad → Milky Way; Iron Age → far future; plain dirt → hoard of gold & jewels
- Lengths: Short 10s · Medium 30s · Long 60s · 10 questions per run, difficulty rising
- Grading: keyword/mark-point matching → 5/10/20/50/100, ×10 → max 10,000
- Question bank (145 Qs): edit tools/build_questions.py, run it (writes data/questions.json + js/questions-data.js), then `node tools/selftest.js`
- Sound: WebAudio-synthesised SFX (no files). Toggle with the 🔊 button or the M key.
- No repeats: seen question IDs stored in localStorage per subject+length until the pool is exhausted.
  Reset with localStorage.clear() in the browser console.
