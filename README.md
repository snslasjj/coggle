# COGGLE — A-level Revision Arena

Run: open index.html in a browser, or serve the folder:
  python3 -m http.server 8000  → http://localhost:8000
No dependencies, no build step. (Payments need `netlify dev` or a Netlify deploy for the /api functions.)

## Subjects & scenes (scene advances with your running total, 0 → 10,000)
Every subject uses the same purple-to-peach sky and COGGLE cog style; only the colour, background motif and progress visual change.
Each scene has the subject's cog in the corner (spins faster as the answer streak grows), a progress visual that moves through
the subject's five tier names, and a special effect for rare (perfect 100) answers. Themes live in js/visuals.js.
- Maths (yellow) — floating maths symbols; climb a number line (Integer → Rational → Irrational → Transcendental → Imaginary); rare: π digits spill out
- Physics (pink) — nebula and orbit rings; a star evolves (Nebula → Main Sequence → Red Giant → Supernova → Black Hole); rare: a particle zips round the orbit
- Economics (orange) — stock ticker; a rising share-price chart (Price Taker → Market Maker → Oligopolist → Monopolist → Black Swan); rare: shower of coins
- English Literature (crimson) — drifting pages; a book filling with ink (Footnote → Verse → Chapter → Classic → Canon); rare: words fly off like birds
- English Language (teal) — floating letters; a sentence builds itself (Phoneme → Morpheme → Lexeme → Syntax → Discourse); rare: a speech bubble pops
- Biology (green) — cells and a DNA helix made of cogs; a cell grows (Cell → Tissue → Organ → Organism → Ecosystem); rare: leaves burst out
- Chemistry (bright blue) — molecules; a bubbling flask fills (Atom → Ion → Molecule → Catalyst → Noble Gas); rare: a fizz of bubbles
- Religious Studies (lilac) — soft light rays; a lantern glows brighter (Question → Belief → Argument → Philosophy → Enlightenment); rare: a ripple of light
- Sociology (royal blue) — a network of linked dots; the network grows (Individual → Group → Community → Institution → Society); rare: all links light up
- History (bronze) — a faded map; a marker moves along a timeline through the ages (Artefact → Source → Event → Era → Legacy); rare: a wax seal stamps down

The home page shows every subject as a cog in its colour, in two rows. `node tools/scenetest.js` smoke-tests all ten scenes.

## How it plays
- No length picker: pick subject → level → board and the run starts. Questions get longer as your score climbs — Short to start, Medium from 1,500 pts, Long from 4,000 pts
- Each question's timer matches that question: Short 20–35 s · Medium 45–65 s · Long 90–120 s (harder/numerical questions get longer); difficulty rises within each length
- Question and feedback sit on a plain, easy-to-read panel beside the scene
- Each answer pops up its tier title, points and any milestone ("Reached Mars!", "New era: Renaissance!", "Found: Gold bars!")
- Grading: keyword/mark-point matching → 5/10/20/50/100, ×10 → max 10,000
- Daily streak: answer at least one question each day to grow your 🔥 streak; the home screen shows the current streak, best streak and the last 7 days, and warns when today's go is still needed (kept when you "Reset progress")
- Extras: 3-2-1 intro, answer streaks, personal bests, session history chart, answer review, copy-result button
- Keys: Enter submit/next · Shift+Enter new line · M mute · Esc quit
- No repeats: never-asked questions always come first; only after the whole bank is used do the longest-ago ones return ("Reset progress" clears history)

## Plans & payments (Stripe)
- Free: 1 subject · Plus: 3 subjects · Pro: unlimited subjects. Upgrade opens Stripe Checkout for the Plus or Pro price (IDs in netlify/lib/stripe.mts).
- After checkout the browser remembers only the Stripe customer ID. On every visit /api/subscription asks Stripe whether that customer has an active (or trialing) subscription, and only then unlocks Plus/Pro.
- "Manage subscription" opens the Stripe Customer Portal (/api/portal) to cancel, switch plan or update the card. Without a remembered customer ID (new device, cleared browser) it opens the Stripe billing login link set in js/config.js instead.
- Needs the STRIPE_SECRET_KEY environment variable (a secret key, sk_ or rk_ — not the publishable pk_ key) and the Customer Portal enabled in Stripe.
- Functions live in netlify/functions; run locally with `netlify dev`.

## Question bank (2347 questions)
Questions are shared between AQA and Edexcel unless tagged with boards=. New banks go in tools/banks/<subject>.py using G(subject, level, length, ...).
Edit tools/build_questions.py (or the tools/extra_*.py files it loads), run it (writes data/questions.json + js/questions-data.js), then run
`node tools/selftest.js` — every model answer must score 100.
