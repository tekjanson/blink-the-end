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

## What's Inside (v3.0.11)

- **Boss-Gated Progression (Starts Pure Blade):** Floor 1 starts clean with pure Blade & Footwork — beat Boss 1 for **Blink Execute**, Boss 2 for **Glide Harness**, Boss 3 for **Sky-Blink & Flyers**, Boss 4 for the **Wetware Card Deck**, and Boss 5 for the **Tech Tree & Forge**. Auto-fire turrets come strictly from Deck Drones / M-09 Turret (no fake floating charm orb).
- **4 Distinct Playable Hero Kits & Animations:**
  - **Drift Runner (Marcy):** Air-Vault double-jump (360° flip) & Twin-Blade X-Combo
  - **Hull Breacher (Arthur):** Seismic Jump-Slam & Heavy Cleave Earthbreaker
  - **Fault Tracer (Lexi):** Cyber-Skate drift & piercing Volt-Lance
  - **Arc Weaver (Dr. Miller):** Mag-Lev float & chain-lightning Arc Lash
- **9×9×4 Extended Floors & Healing Sanctuary Rooms:** Multi-zone floors gated by Relay Seals and an Elite Guardian, plus random **Sanctuary Altar** rooms with a glowing Restoration Pillar (`+55%` missing HP or `+15` Shield at full HP).
- **11 Self-Contained Voiced Story Cutscenes:** Chronological Chapters 1–10 + Epilogue spanning Floors 1–10, freshly re-voiced with 7 distinct neural voices over ducked BGM and beat-synced subtitles (`0.00s` drift).
- **24 Individual Field Journal Notes:** Pickup entries open an in-level parchment reader popup with author, location, and date bylines, plus full archive browsing (`[L]`).
- **Mobile Touch & Tactical Map Overhaul:** Large translucent right-thumb buttons with `14px` hit-slop, smart nearest-button fallback, Floor 1 thumb-centered HIT, hold-to-slash, bounding-box auto-fit minimap, and tap-to-expand Tactical Floor Map with legend.
- **Automated Style & Balance Auditing:** Built-in 29-check deterministic balance simulator (`/api/balance`), 14-rule style audit (`/api/style-audit`), and game-loop knowledge graph (`/api/loop-graph`).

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
