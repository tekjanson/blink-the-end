# Blink the End

[![CI, Android & iOS Builds & GitHub Pages](https://github.com/tekjanson/blink-the-end/actions/workflows/ci-and-pages.yml/badge.svg)](https://github.com/tekjanson/blink-the-end/actions/workflows/ci-and-pages.yml)
[![Release](https://img.shields.io/github/v/release/tekjanson/blink-the-end)](https://github.com/tekjanson/blink-the-end/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

**A Companion to *The End of Us* — Boston, Massachusetts** *(Built in Public)*

![Blink the End key art](./public/assets/cutscene-intro.jpg)

A 2D action roguelite + wetware deck duel set across a quiet, overgrown autumn Boston. Play as **Marcy** alongside **M-09 "Moth"**, follow **Lexi's** clues up a decaying 10-tier tower, uncover 24 relics and 11 fully voiced animated cutscenes, and silence **The Steward AI**.

## Play & Download Right Now (v3.0.85)

| Platform | Link |
|---|---|
| **Play in Browser (Main)** | **[swiftirons.com/blink-the-end](https://swiftirons.com/blink-the-end/)** |
| **Play in Browser (GitHub Pages)** | **[tekjanson.github.io/blink-the-end](https://tekjanson.github.io/blink-the-end/)** |
| **Android APK (Direct Download)** | **[Latest GitHub Release](https://github.com/tekjanson/blink-the-end/releases/latest)** |
| **iOS IPA (SideStore / AltStore)** | **[Latest GitHub Release](https://github.com/tekjanson/blink-the-end/releases/latest)** *(or Safari → Add to Home Screen)* |
| **Google Play (Internal Testing)** | **[Join Internal Test](https://play.google.com/apps/internaltest/4701756522806655644)** |
| **Companion Blog Post** | **[Read on Waymark Blog](https://swiftirons.com/waymark/public/10E2JZM0eBqKatngdUz8bPd0Tq586752ekesMk4bU0mg/post/1hgAmKIKZaYGSyPtcG9A6yGJoHSTE90Q__mEXFp1XhAE)** |

- **100% static & zero-tracking:** No accounts, no servers collecting data, no backend access.
- **Saves stay on your device:** Progression, decks, lore unlocks, controls, and high scores live in browser `localStorage`.
- **Works anywhere:** Desktop keyboard, mobile touch joystick + buttons, or Bluetooth gamepad (including Android 9 handhelds like Retroid Pocket 2+).

## Read the Full Novel

**[Read *The End of Us* on GitHub → THE-END-OF-US.md](./THE-END-OF-US.md)** *(Boston / New England Polished Edition v5.1 — 38 sections, ~46,500 words)*

You can also read it right inside the game via **READ NOVEL `[N]`** on the title screen or inside **Lore & Story**, with saved bookmarks, part filters, and adjustable text size.

## What's Inside (v3.0.85)

- **Boss-Gated Progression (Starts Pure Blade):** Floor 1 starts clean with pure Blade & Footwork — beat Boss 1 for **Blink Execute** (`execBaseMult = 2.15`), Boss 2 for **Glide Harness**, Boss 3 for **Sky-Blink & Flyers**, Boss 4 for the **Wetware Card Deck**, and Boss 5 for the **Tech Tree & Forge**.
- **Balanced Economy, Sky Courses & Blade Mastery:** Single-run **Sky Courses** (0G per coin, touching the ground resets coins, `+10G / +5 HP` clear reward), earned **Sword/Blade XP leveling** (`MAX_BLADE_LVL = 10`), slower Blink ramp, trimmed Treasure rooms, and **Merchant Shop** Combat Tonics + Field Medkit (`+35 HP`).
- **4 Distinct Playable Hero Kits & Animations:**
  - **Drift Runner (Marcy):** Air-Vault double-jump (360° flip) & Twin-Blade X-Combo
  - **Hull Breacher (Arthur):** Seismic Jump-Slam & Heavy Cleave Earthbreaker
  - **Fault Tracer (Lexi):** Cyber-Skate drift & piercing Volt-Lance
  - **Arc Weaver (Dr. Miller):** Mag-Lev float & chain-lightning Arc Lash
- **Multi-Button Controls & Decoupled `Interact`:** Bind up to **3 buttons or keys per action** (`+ ADD` / `×` chips, e.g. `LB + RB + LT` for Blink) with presets for Controller, Keyboard, and Touch. Contextual `Interact` is decoupled from `Attack` and takes priority over shared menu shortcuts when standing at a prompt.
- **9×9×4 Extended Floors & Healing Sanctuary Rooms:** Multi-zone floors gated by Relay Seals and an Elite Guardian, plus random **Sanctuary Altar** rooms with a glowing Restoration Pillar.
- **11 Chronological Voiced Cutscenes & 24 Journal Notes:** Linear Chapters 1–10 + Epilogue spanning Floors 1–10 with beat-synced subtitles, plus in-level parchment journal pickups.
- **B2E Engine v1.3.0 (HD-2D + Metric 3D):** Powered by 19 strictly ES5 (`<= 650` lines/file, WebView 74 safe) runtime modules (`B2eSimClock`, `B2eSceneSpec`, `B2eScene3d` with material & shadow batching, `B2eSafePlacement`, `B2eWorldGrammar`, `B2eModularRoom`, `B2eWaymarkAuth`, `B2eDriveWorldStore` with 56 KiB keepalive guard, `B2eP2pNet`), `512×512` normal-mapped HD-2D cel atlases (`<= 4096px` WebGL safe), and 3-tier GWT regression tests.

See [CHANGELOG.md](./CHANGELOG.md) for the full release history.

## Controls (Defaults — Fully Rebindable)

- **Move / Aim Blink:** `WASD` / Arrow keys, left stick, or on-screen touch joystick
- **Attack / Slash:** `F` / Gamepad `A` / Touch `HIT`
- **Interact (Shop / Loot / Door):** `E` / `Enter` / Gamepad `A` (decoupled from Attack)
- **Jump / Glide:** `Space` / Gamepad `B` / Touch `JUMP`
- **Blink Dash / Execute:** `Shift` / `X` / Gamepad `LB` / `RB` / `X` / Touch `BLINK`
- **Inventory / Tech / Deck / Lore / Graph:** `Y`/`I`, `T`, `D`, `L`, `G`

## Run Locally (Zero npm Dependencies)

Requires **Node.js 18+**. No `npm install` needed.

```bash
git clone https://github.com/tekjanson/blink-the-end.git
cd blink-the-end
npm start
```

Open `http://127.0.0.1:5400/` to play with local file persistence, or run the full checks:

```bash
npm test
node lib/style-audit.js
node lib/balance-model.js
```

## Build Android Locally

Requires **JDK 17+**, **Android SDK** (`ANDROID_HOME` or `~/Android/Sdk`), **Node.js 18+**, and **Python 3**:

```bash
./scripts/build-android.sh --debug    # -> dist/BlinkTheEnd-v3.0.18-debug.apk
./scripts/build-android.sh --release  # unsigned unless PLAY_KEYSTORE_PATH/PASS are set
./scripts/build-android.sh --aab      # Google Play App Bundle
```

Every push to `main` automatically runs tests, builds fresh Android debug APK & iOS unsigned `.ipa` artifacts, and deploys `public/` to GitHub Pages via [ci-and-pages.yml](./.github/workflows/ci-and-pages.yml).

## Build iOS Locally

Requires **macOS**, **Xcode 15/16+**, **XcodeGen**, **Node.js 18+**, and **Python 3**:

```bash
./scripts/build-ios.sh --unsigned    # -> dist/BlinkTheEnd-v3.0.21-unsigned.ipa
```

See [ios/README.md](./ios/README.md) for SideStore/AltStore sideloading and automated **TestFlight** CI setup (`APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8_BASE64`).

## Architecture

- `public/` — Zero-build HTML/CSS/Canvas game loaded in canonical B2E Engine `v1.3.0` order (96 modular JS files across `b2e-engine/`, `engine/`, `js/`, all WebView 74 safe), PWA manifest & icons, `512×512` normal-mapped cel atlases, music, 11 H.264 Baseline L3.1 cutscenes, and `static-boot.js` (auto-switches `./api/*` to `localStorage` on static hosts, Android WebView, and iOS WKWebView).
- `android/` — Clean Gradle Android wrapper (`tekjanson.blink_the_end`, `minSdk 26`, `targetSdk 36`, native gamepad bridge, WebView 74+ safe).
- `ios/` — Clean XcodeGen Swift `WKWebView` wrapper (`com.swiftirons.blinktheend`, iOS 16+, HTTP 206 offline media scheme handler, native `GCController` bridge, haptics, `PrivacyInfo.xcprivacy`).
- `scripts/build-android.sh` — Self-contained Android APK/AAB builder with automated WebView 74 compatibility pass.
- `scripts/build-ios.sh` — Self-contained iOS `.ipa` builder and optional App Store Connect API TestFlight uploader.
- `server.js` — Lightweight zero-dependency Node server with HTTP 206 byte-range video/audio streaming and strict security headers.
- `lib/` — `balance-model.js`, `loop-graph.js`, `style-audit.js`, and `store.js`.

## Contributing & License

See [CONTRIBUTING.md](./CONTRIBUTING.md) for architecture rules, WebView 74 constraints, and PR checks.

MIT — © 2026 Jamie Levine
