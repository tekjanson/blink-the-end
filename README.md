# Blink the End

**A Companion to *The End of Us* — Boston, Massachusetts**

![Blink the End key art](./public/assets/cutscene-intro.jpg)

A 2D action roguelite + wetware deck duel set across a quiet, overgrown autumn Boston. Play as **Marcy** alongside **M-09 "Moth"**, follow **Lexi's** clues up a decaying 10-tier tower, uncover 24 relics and 11 fully voiced animated cutscenes, and silence **The Steward AI**.

## Play Live Right Now

**[Play in your browser → swiftirons.com/blink-the-end](https://swiftirons.com/blink-the-end/)**

**[Read the story → Waymark Blog post](https://swiftirons.com/waymark/public/10E2JZM0eBqKatngdUz8bPd0Tq586752ekesMk4bU0mg/post/1hgAmKIKZaYGSyPtcG9A6yGJoHSTE90Q__mEXFp1XhAE)**

- **100% static & zero-tracking:** No accounts, no servers collecting data, no backend access.
- **Saves stay on your device:** Progression, decks, lore unlocks, and high scores live in browser `localStorage`.
- **Works anywhere:** Desktop keyboard, mobile touch joystick + buttons, or Bluetooth gamepad.

## Read the Full Novel

**[Read *The End of Us* on GitHub → THE-END-OF-US.md](./THE-END-OF-US.md)** *(Boston / New England Polished Edition v5.1 — 38 sections, ~46,500 words)*

You can also read it right inside the game via **READ NOVEL `[N]`** on the title screen or inside **Lore & Story**, with saved bookmarks, part filters, and adjustable text size.

## What's Inside

- **10-Floor Procedural 3D-Layered Dungeons:** Unique jump puzzles, sky-blinks, flying dive-bombers, and staircase rooms every run.
- **Weekly Seasons & Eternal Decks:** Build fresh 9-card seasonal decks each week or keep long-term Eternal builds.
- **Balanced Risk-Reward Combat:** Multi-hit early encounters, lethal Execute-Ready indicators, Stumble punishment on bad dashes, and deep synergy curves — verified by a 28-check deterministic balance simulator.
- **11 Voiced Story Cutscenes:** 33 beat-matched scenes across 6 distinct character voices and 4 broadcast-ducked music beds.
- **Full Lore Archive:** Read all 24 relics or binge the entire 11-episode story reel from the title menu.

## Controls

- **Move / Aim Blink:** `WASD` / Arrow keys, left stick, or on-screen touch joystick
- **Jump / Glide:** `Space` / `Z` / `A` / Touch `JUMP`
- **Slash / Interact:** `J` / `X` / Touch `HIT`
- **Blink Dash / Execute:** `Shift` / `K` / Touch `BLINK`
- **Decks / Lore / Graph:** `D` / `L` / `G`

## Run Locally (Zero Dependencies)

Requires **Node.js 18+**. No `npm install` needed.

```bash
git clone https://github.com/tekjanson/blink-the-end.git
cd blink-the-end
npm start
```

Open `http://127.0.0.1:5400/` to play with local file persistence, or run the built-in tests:

```bash
npm test
```

## Architecture

- `public/` — Zero-build HTML/CSS/Canvas game engine, sprites, music, 11 H.264 Baseline L3.1 cutscenes, and `static-boot.js` (auto-switches `./api/*` to `localStorage` on public static hosts).
- `server.js` — Lightweight zero-dependency Node server with HTTP 206 byte-range video/audio streaming and strict security headers.
- `lib/balance-model.js` — Deterministic combat, card economy, and power-curve simulator.
- `lib/loop-graph.js` — Game-loop knowledge graph & closure analyzer.

## License

MIT — © 2026 Jamie Levine
