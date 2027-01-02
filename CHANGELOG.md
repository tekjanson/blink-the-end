# Changelog

All notable **Build-in-Public** releases for *Blink the End*.

## v3.0.73 — Voice Mic Push-to-Done, Clean Sprites, Blink/Minimap Spacing, Shop Sell & Cutscene Sync (2027-01-01)
- **Row 116 — Voice Bug Mic Push-to-Finish:** Speech segments now accumulate in a persistent draft across pauses instead of auto-submitting early; explicit `DONE ✓` and `✕` controls live right inside the caption bar.
- **Row 118 — Clean Hero Sprites:** Removed pasted-on shoulder epaulet dots, waist diamond badges, and overlaid weapon strokes from `hero-rig-renderer.js` so `512×512` cel art renders cleanly with subtle rim highlight only.
- **Row 119 — Zero Blink ↔ Minimap Collision:** Compacted the right-thumb touch pad in short landscape and added live DOM `touchBlink` collision avoidance & `recordHudRect("touchBlink", ...)` in `hud-map.js`.
- **Row 120 — Zero Passive Blink Recharge:** With `earnedBlink`, 0 Blink charges no longer passively recharge over time — charges only restore from enemy kills or crystals (HUD progress bar stays empty while waiting).
- **Row 121 — Sell Gear at the Merchant Shop:** Added a `SELL FROM BACKPACK` counter section inside `#shopOverlay` showing `SELL +XXG` buttons; Gear Bag now strictly shows `DISCARD [X]` when `merchantOnly` is enabled.
- **Row 122 — Exact Cutscene Voice & Subtitle Alignment:** Re-measured `durationSec` and speech-start `beatTimes` across all 12 MP4 cutscenes with `ffmpeg` and reset beat tracking cleanly on video loops.
- **Row 123 — Gear Page Clipping Fix:** Enabled clean scrolling (`overflow-y: auto; min-height: 0;`) on `.bb-bag-grid-compact` and `.bb-equipped-list`, and clipped `renderInvPreview()` inside its `280×230` armory frame at `1.52×` scale.
- **GWT Tier 2 Reliability:** Added stuck-position recovery and increased Floor 1 seal-loop budget in `gwt-tier2-chromium.mjs`.

## v3.0.72 — Gate Hardening, 512px HD-2D Cast & Normals, B2E ES5/Batching & Audio Polish (2027-01-01)
- **Deploy & Watcher Gate Hardening:** `deploy-blink-everywhere.sh` now blocks deploys unless `verify.test.js`, `b2e-engine.test.js`, and `blink-negative-gate.js` pass. `watch-blink-drive.mjs` and `blink-drive-lib.mjs` surface failing test/assertion headlines at the top of Build & Test Status before tail truncation.
- **Canonical B2E Engine v1.3.0 Runtime Order & Hygiene:** Reordered all 19 `./b2e-engine/*.js` `<script>` tags in `public/index.html` to exact canonical `RUNTIME_FILES` order and annotated `./js/waymark-auth.js` as Blink's voice bug-report queue wrapper over `B2eWaymarkAuth`. Converted `cel-player.js`, `rig-25d.js`, and `rig-motion-clips.js` to strict ES5 (19/19 runtime modules WebView 74 safe and `<= 650` LOC). Added `.r` fallback in `sprite-lighting.js` and 56 KiB `keepalive` payload guard in `drive-world-store.js`.
- **Scene Consolidation & WebGL Batching:** Added `B2eSceneSpec.normalizeLight` / `normalizeRoomScene`, `modular-room.js` `toSceneSpec`, `vision-room.js` `getNormalizedScene`, and material-grouped mesh batching + 1-draw-call contact-shadow batching (`getLastRenderStats()`) in `B2eScene3d`.
- **512×512 HD-2D Cast, Ground Foes & VFX Upgrade:** Upgraded `hero-marcy`, `hero-lexi`, `hero-arthur`, `hero-miller`, `enemy-swarmer`, `enemy-brute`, `enemy-charger`, `enemy-sniper`, `enemy-elite`, `fx-blink-burst`, and `fx-slash-arc` to `512×512` `<= 4096px` WebGL-safe grids with `FASTOCTREE` export quantization, added dedicated `idle-4` & `walk-6` clips for Swarmer/Brute/Elite, and re-baked aligned tangent-space normal maps.
- **Audio & Docs Polish:** Lowered default BGM gain (`0.30 → 0.24`, `soft: 0.15 → 0.12`), deepened speech/bark ducking (`0.52 → 0.38`), added gentle voice-bark fade-out envelopes, and updated `README.md` (`MAX_BLADE_LVL = 10`, `execBaseMult = 2.15`, B2E v1.3.0 architecture).
- **Video Studio Test Parity:** Resolved all 6 stale legacy-module test failures (`275/275` passing).

## v3.0.70–v3.0.71 — Mobile Toast Alignment & Stabilization (2027-01-01)
- Centered mobile/tablet toast stack to clear the touch pad and finished E2E S1–S9 checks.
- Fixed Floor 2 exit mask parity and B2E modular-room light radius consistency.

## v3.0.64–v3.0.69 — Metric 3D Boston Streets, Modular Rooms, World Grammar & 3-Tier GWT Suite (2026-12-31)
- **v3.0.69:** True 3D metric world (`B2eSceneSpec` + `B2eScene3d`), Floor 0 HD-2D Boston streets, and native OS rotation.
- **v3.0.68:** Option A FOV scaling, Floor 0 Streets of Boston, diegetic coach, and blind-audited re-voiced cutscenes.
- **v3.0.67:** Option C hybrid Floor 1 modular kit, bespoke Boss Arena, and `B2eModularRoom`.
- **v3.0.66:** `B2eWorldGrammar` districts & ontology, blended diegetic doorways, and 3-state map Fog of War.
- **v3.0.65:** `B2eSafePlacement` distance-transform placement, segmented occluders, asset auditor, and visual sweep.
- **v3.0.64:** 3-tier GWT suite (`test:gwt`), quality oracles, blind-review HUD fixes, and KG negative collector.

## v3.0.22–v3.0.63 — Vision HD-2D Rooms, Cel Sheet Factory, Co-op P2P & Stability (2026-12-28 to 2026-12-31)
- Added 2.75D Vision Rooms, normal-mapped sprite lighting, mobile co-op QR/WebRTC P2P (`B2eP2pNet`), Drive cold-storage chunk store (`B2eDriveWorldStore`), 12-frame Cel Sheet Factory, and `QuotaExceededError` Door-2 fix.

## v3.0.21 — Native iOS App, PWA Support & Automated TestFlight Pipeline (2026-12-27)
- **Native Swift iOS App (`ios/`):** Universal iPhone/iPad `WKWebView` wrapper (`com.swiftirons.blinktheend`, iOS 16+) with XcodeGen `project.yml`, custom `OfflineSchemeHandler` (`blinktheend://`) with full HTTP `206` byte-range streaming for offline MP4/MP3 cutscenes, native `GCController` gamepad bridge (inverted Y-axis normalized to engine coordinates), UIKit haptics, default-OFF ad hook, `AVAudioSession` playback, opaque 1024×1024 AppIcon, and `PrivacyInfo.xcprivacy`.
- **Zero-Mac CI Builds & TestFlight Ready:** Added `ios-build` (`macos-latest`) producing verified `BlinkTheEnd-v*-unsigned.ipa` artifacts on every push, plus opt-in `ios-testflight` automated App Store Connect API (`.p8`) upload job.
- **iOS PWA Support:** Added `manifest.webmanifest`, `180×180` `apple-touch-icon.png`, `512×512` `icon-512.png`, and Apple full-screen web-app meta tags.

## v3.0.20 — Soft-Lock Fix, Dedicated Activate Bind, Hero Parity & Mobile Menus (2026-12-27)
- Fixed Burn DoT lethal tick room soft-lock and added anti-soft-lock enemy sweeps.
- Added dedicated non-movement `Activate` bind (`BLINK ON A` preset) with dynamic world/HUD prompts.
- Equalized base DPS across all 4 heroes and tuned challenge curve.
- Rebuilt Title, Pause, and Controls menus for portrait mobile clarity.

## v3.0.19 — Per-Run Season Unlocks, Title Controls & Touch Pad Defaults (2026-12-27)
- Every Season run starts fresh at pure Blade & Footwork (only Eternal Vault keeps all moves unlocked).
- Added Title `CONTROLS [H]`, 1-tap `RESET WEEK`, and `ON-SCREEN PAD` (`Auto` / `Always On` / `Off`) with touch buttons UP by default.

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
