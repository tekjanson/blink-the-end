# Changelog

All notable **Build-in-Public** releases for *Blink the End*.

## v3.0.18 — Balance Rework, Multi-Button Controls & Modular Hygiene Refactor (2026-12-27)
- **Complete Public Release:** Added clean Android Gradle project (`android/`), standalone builder (`scripts/build-android.sh`), GitHub Actions CI + debug APK artifacts, GitHub Pages deployment, and public GitHub Release APK publishing.
- **Modular Zero-Build Refactor:** Split `styles.css`, `game-engine.js`, and `app.js` into 48 focused modules (every file `<= 613` lines) with permanent rule #16 (`code-hygiene-modular-files`, max `650` lines/file) in `lib/style-audit.js` (`16/16 = 100/100`).
- **Multi-Button Controls & Decoupled `Interact`:** Bind up to **3 buttons or keys per action** (`+ ADD` / `×` chips, `bb.controls.v2` with automatic `v1` migration). Dedicated `interact` action decoupled from `attack`, with live dynamic prompts and priority over shared menu shortcuts (e.g. rebinding `Interact` to `Y` opens Merchant Shop instead of Inventory when standing at a prompt).
- **Economy & Progression Rebalance:**
  - Sky Courses: **0G per coin** (no farming exploit), touching the floor resets all coins for a true single-run challenge, clear reward trimmed to `+10G / +5 HP`.
  - Slower Blink XP curve (`blinkXpNext >= 26`), trimmed Treasure rooms (`+12G` + gear), scaled enemy HP/damage curves.
  - Earned **Sword/Blade mastery leveling** (`gainBladeXp()`, `bladeLvl` 1–5) boosting damage, swing speed, and reach.
  - Balanced **Merchant Shop** featuring rotating permanent Combat Tonics and Field Medkit (`+35 HP`).

## v3.0.17 — Controller Menus, Mobile Loop Graph & Persistent Rebinding
- Fixed `phaseLockMs` countdown outside active combat so gamepad navigation never stalls on menus or cutscenes.
- Mapped `DPAD_CENTER` → `A`, `BACK` → `B`, and latched HAT D-Pad rising edges in Android `MainActivity.java`.
- Rebuilt the Loop Graph UI with 3 mobile-first tabs (`Loops`, `Canvas`, `Scores`) and interactive docs for all 22 nodes.
- Added persistent Controller, Keyboard, and Touch control reconfiguration with presets.

## v3.0.16 — Android 9 / WebView 74 Compatibility & Behavioral E2E Suite
- Replaced raw `inset: 0;` and `ctx.roundRect()` with WebView 74-safe explicit edges and `drawRoundedRectPath()`.
- Added window `blur` transient-input cleanup and `window.__BB_RENDER_ERRORS__` trap.
- Introduced realistic multi-viewport human E2E behavioral testing (Retroid 640×480, Phone Landscape/Portrait, Desktop, Controller-Only, Built AAB compat gate).

## v3.0.15 — Chronological Story Order, Re-Voiced Continuity & Perf Pass
- Locked canonical chronological cutscene flow: Chapters 1–10 → Epilogue across Floors 1–10.
- Fixed Chapter 3 continuity (Moth does not speak before her Chapter 4 intro).
- Eliminated menu hover jitter (fixed border widths + delegated hover sync), cached sky gradient, and froze non-playing backdrops.

## v3.0.14 — Android Cutscene Fit, Anti-Strand Touch & Hero Visual Growth
- Added `100dvh`, `safe-area-inset-*`, scrollable cutscene dialogue, and short-landscape media rules.
- Added touch anti-strand guard so Pause stays reachable without a hardware controller.
- Added adaptive round Android launcher icon and visible hero gear/weapon silhouette growth.

## v3.0.13 — Google Play Wrapper, Toggleable Dev Ads & 60s Auto-Demo
- Launched Android WebView wrapper (`tekjanson.blink_the_end`) on Google Play Internal Testing.
- Added toggleable ads defaulting **OFF** with a permanent developer kill switch (`ad-manager.js`).
- Extended title auto-demo idle timeout to 60 seconds with full input reset and iOS Safari canvas compatibility.

## v3.0.12 — Paper-Motion Engine, Scaling Clarity & Reward Toasts
- Renamed Slot 0 to `BLADE CORE` with real swing speed, reach, and Forge before/after previews.
- Made `Thermal Heart-Cell` restore full HP and replaced hardcoded level-up text with live damage values.
- Added Reward Toasts with one-tap equip and vacuum pickup swoops on room clear.
