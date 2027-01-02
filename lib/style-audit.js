"use strict";

/**
 * Blink the End — Style & Issue Detection System
 *
 * Encodes every visual/style/progression/balance issue surfaced in playtesting
 * into deterministic, weighted detectors that drive the autonomous Qwen
 * eval + improve loop (`scripts/game-eval-loop.js --game blink-breaker-web`).
 *
 * Zero npm dependencies. Works offline in tests, CLI, and via GET /api/style-audit.
 */

const fs = require("fs");
const http = require("http");
const path = require("path");

const baseContent = require("../public/game-content");
const { createEngine } = require("../public/game-engine");
const { evaluateBalance } = require("./balance-model");
const { analyzeLoopGraph } = require("./loop-graph");

const APP_DIR = path.resolve(__dirname, "..");

const STYLE_RULES = [
  { id: "no-sphere-slash-vfx", category: "visualStyle", severity: "high", weight: 12, file: "apps/blink-breaker/public/app.js", marker: "g.slashT > 0" },
  { id: "directional-slash-hitbox-sync", category: "visualStyle", severity: "high", weight: 8, file: "apps/blink-breaker/public/game-engine.js", marker: "if (g.slashReq && g.slashCd <= 0)" },
  { id: "no-fake-orbiting-charm", category: "visualStyle", severity: "high", weight: 10, file: "apps/blink-breaker/public/app.js", marker: "renderHeroRig(" },
  { id: "no-passive-body-autofire", category: "visualStyle", severity: "high", weight: 10, file: "apps/blink-breaker/public/game-engine.js", marker: "g.gunAim = taim;" },
  { id: "camera-viewport-punch", category: "visualStyle", severity: "medium", weight: 10, file: "apps/blink-breaker/public/app.js", marker: "CAM_ZOOM" },
  { id: "vfx-proportion-and-clarity", category: "visualStyle", severity: "medium", weight: 6, file: "apps/blink-breaker/public/app.js", marker: "const ps = pt.size" },
  { id: "floor1-minimal-complexity", category: "progressionPacing", severity: "high", weight: 12, file: "apps/blink-breaker/public/game-engine.js", marker: "hasMechanic(\"blink\")" },
  { id: "boss-gated-unlock-ladder", category: "progressionPacing", severity: "high", weight: 10, file: "apps/blink-breaker/public/game-content.js", marker: "MECHANIC_MILESTONES" },
  { id: "hud-progressive-disclosure", category: "progressionPacing", severity: "medium", weight: 6, file: "apps/blink-breaker/public/app.js", marker: "const canGlide = engine.hasMechanic(\"glide\")" },
  { id: "floor-depth-and-seals", category: "depthBalance", severity: "medium", weight: 8, file: "apps/blink-breaker/public/game-engine.js", marker: "floorSealsRequired" },
  { id: "hero-kit-differentiation", category: "visualStyle", severity: "high", weight: 10, file: "apps/blink-breaker/public/game-engine.js", marker: "getHeroKit" },
  { id: "touch-and-minimap-readability", category: "visualStyle", severity: "medium", weight: 8, file: "apps/blink-breaker/public/app.js", marker: "drawFloorMapGrid" },
  { id: "hud-and-reward-clarity", category: "ux", severity: "high", weight: 8, file: "apps/blink-breaker/public/app.js", marker: "rewardToastStack" },
  { id: "balance-and-loop-health", category: "depthBalance", severity: "high", weight: 8, file: "apps/blink-breaker/lib/balance-model.js", marker: "evaluateBalance" },
  { id: "code-hygiene-modular-files", category: "codeHygiene", severity: "high", weight: 8, file: "apps/blink-breaker/public/app.js", marker: "BlinkClient" },
  { id: "book-biome-parity", category: "worldCraft", severity: "medium", weight: 6, file: "apps/blink-breaker/public/game-content.js", marker: "BIOMES" },
  { id: "grounded-architecture-only", category: "worldCraft", severity: "high", weight: 8, file: "apps/blink-breaker/public/js/world-atmosphere.js", marker: "drawPlatformSupports" },
  { id: "no-programmer-art-and-restraint", category: "worldCraft", severity: "medium", weight: 6, file: "apps/blink-breaker/public/js/world-atmosphere.js", marker: "getRoomVignettes" },
  { id: "articulated-rig-25d", category: "animation", severity: "medium", weight: 6, file: "shared/b2e-engine/runtime/cel-player.js", marker: "drawCelFrame" },
  { id: "state-driven-enemy-anim", category: "animation", severity: "medium", weight: 6, file: "apps/blink-breaker/public/js/world-renderer-entities.js", marker: "stateFi" },
  { id: "steward-and-moth-canon", category: "worldCraft", severity: "medium", weight: 6, file: "apps/blink-breaker/public/js/world-renderer-entities.js", marker: "drawStewardGimbal25d" },
  { id: "no-blocking-midrun-popups", category: "ux", severity: "high", weight: 8, file: "apps/blink-breaker/public/engine/vfx-interact.js", marker: "spawnGroundLoot" },
  { id: "cluster-deploy-sync", category: "deployParity", severity: "info", weight: 0, file: "apps/blink-breaker/package.json", marker: "version" },
];

function readSource(relFromApp, overrideMap, key) {
  if (overrideMap && typeof overrideMap[key] === "string") return overrideMap[key];
  const bundleDirs = {
    "public/styles.css": "public/css",
    "public/game-engine.js": "public/engine",
    "public/app.js": "public/js",
  };
  const ext = relFromApp.endsWith(".css") ? ".css" : ".js";
  const parts = [];
  const full = path.join(APP_DIR, relFromApp);
  if (fs.existsSync(full)) parts.push(fs.readFileSync(full, "utf8"));
  const subDirRel = bundleDirs[relFromApp];
  if (subDirRel) {
    const subDir = path.join(APP_DIR, subDirRel);
    if (fs.existsSync(subDir)) {
      const files = fs.readdirSync(subDir).filter((f) => f.endsWith(ext) && f !== "ab-sat-noon-renderer.js").sort();
      for (const f of files) {
        parts.push(fs.readFileSync(path.join(subDir, f), "utf8"));
      }
    }
  }
  return parts.join("\n");
}

function parseVersion(ver) {
  const m = String(ver || "0.0.0").match(/(\d+)\.(\d+)\.(\d+)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0];
}

function isVersionBehind(liveVer, localVer) {
  const a = parseVersion(liveVer);
  const b = parseVersion(localVer);
  for (let i = 0; i < 3; i += 1) {
    if (a[i] < b[i]) return true;
    if (a[i] > b[i]) return false;
  }
  return false;
}

function fetchJsonSync(url) {
  // Optional async probe helper kept separate so runStyleAudit stays synchronous when skipDeployCheck=true
  return new Promise((resolve) => {
    const req = http.get(url, { timeout: 2500 }, (res) => {
      let body = "";
      res.on("data", (ch) => { body += ch; });
      res.on("end", () => {
        try { resolve(JSON.parse(body)); } catch { resolve(null); }
      });
    });
    req.on("error", () => resolve(null));
    req.on("timeout", () => { req.destroy(); resolve(null); });
  });
}

function evaluateStyleChecks(opts = {}) {
  const overrides = opts.overrideSources || null;
  const appJs = readSource("public/app.js", overrides, "app.js");
  const engineJs = readSource("public/game-engine.js", overrides, "game-engine.js");
  const contentJs = readSource("public/game-content.js", overrides, "game-content.js");
  const indexHtml = readSource("public/index.html", overrides, "index.html");
  const stylesCss = readSource("public/styles.css", overrides, "styles.css");
  const pkgRaw = readSource("package.json", overrides, "package.json");

  const checks = [];
  const push = (ruleId, ok, title, detail, fixHint) => {
    const rule = STYLE_RULES.find((r) => r.id === ruleId);
    checks.push({
      id: rule.id,
      category: rule.category,
      severity: rule.severity,
      weight: rule.weight,
      ok: Boolean(ok),
      title,
      detail,
      file: rule.file,
      marker: rule.marker,
      fixHint,
    });
  };

  // 1. No 360° sphere/ring slash VFX — must use directional tapered crescent
  const hasRingOnSlash = /if\s*\(\s*g\.slashT\s*>\s*0\s*\)\s*(?:A\.)?drawRingOn\s*\(/.test(appJs);
  const hasSlashArcHelper = appJs.includes("function drawSwordSlashArc(") && /if\s*\(\s*g\.slashT\s*>\s*0\s*\)\s*(?:A\.)?drawSwordSlashArc\s*\(/.test(appJs);
  push(
    "no-sphere-slash-vfx",
    !hasRingOnSlash && hasSlashArcHelper,
    "Directional sword slash crescent (no 360° sphere)",
    hasRingOnSlash
      ? "Detected 360° drawRingOn() circle on g.slashT > 0 instead of directional blade arc."
      : (hasSlashArcHelper ? "Using drawSwordSlashArc() tapered crescent synced to g.slashAng." : "Missing drawSwordSlashArc() directional slash renderer."),
    "Replace any `if (g.slashT > 0) drawRingOn(...)` with `drawSwordSlashArc(ctx, pex, pey, sc, g, HEROES[g.heroIdx].color || \"#38bdf8\")` rendering a tapered directional crescent."
  );

  // 2. Directional slash hitbox sync + forehand/backhand alternation
  const hasSlashDirFlip = /g\.slashDir\s*=\s*-\(g\.slashDir/.test(engineJs);
  const hasDirectionalDot = /const\s+sdot\s*=/.test(engineJs) && /sdot\s*>=\s*(?:-0\.08|coneDot)/.test(engineJs);
  push(
    "directional-slash-hitbox-sync",
    hasSlashDirFlip && hasDirectionalDot,
    "Sword slash hitbox matches forward cleave arc & alternates swings",
    (hasSlashDirFlip && hasDirectionalDot)
      ? "slashDir alternates forehand/backhand and hitbox uses forward dot-product cleave + point-blank forgiveness."
      : `slashDirFlip=${hasSlashDirFlip}, directionalDot=${hasDirectionalDot}`,
    "Toggle `g.slashDir = -(g.slashDir || 1)` on every swing and filter melee hits with a forward cosine dot-product cone centered on `g.slashAng`."
  );

  // 2b. No fake orbiting Charm sphere next to hero (only real Deck Drones & M-09 Turret orbit!)
  const hasFakeCharmOrb = appJs.includes("Orbiting Floating Charm Relic") || appJs.includes("RIG_PIVOTS.charm");
  push(
    "no-fake-orbiting-charm",
    !hasFakeCharmOrb,
    "No fake orbiting Charm sphere next to hero",
    hasFakeCharmOrb
      ? "renderHeroRig() still draws a floating Charm Relic orb that mimics an auto-fire turret."
      : "No fake floating Charm orb rendered; only Deck Drones & M-09 Turret orbit the hero.",
    "Remove the `// 6. Orbiting Floating Charm Relic` drawing block using `RIG_PIVOTS.charm` from `renderHeroRig()` in app.js."
  );

  // 2c. No passive hero-body auto-fire projectiles
  const hasPassiveAutoFire = /if\s*\(\s*g\.gunCd\s*<=\s*0\s*&&\s*found/.test(engineJs);
  const eNoFire = createEngine({ content: baseContent, seed: 44109, skipCutscenes: true });
  eNoFire.setProgression(baseContent.createDefaultProgression("2026-12-23T12:00:00Z"), "2026-12-23T12:00:00Z");
  eNoFire.startRun({ heroIdx: 0, danger: 0, seed: 44109, skipCutscene: true });
  eNoFire.state.phase = "playing";
  eNoFire.state.enemies = [];
  const fProbe = eNoFire.spawnEnemy(0, eNoFire.state.px + 180, eNoFire.state.py);
  fProbe.spawnT = 0;
  for (let _fi = 0; _fi < 45; _fi += 1) eNoFire.step(baseContent.FIXED_DT);
  const liveProjsZero = eNoFire.state.projs.length === 0;
  push(
    "no-passive-body-autofire",
    !hasPassiveAutoFire && liveProjsZero,
    "No passive hero-body auto-fire (auto-fire comes only from Deck Drones / M-09 Turret)",
    (!hasPassiveAutoFire && liveProjsZero)
      ? "Verified 0 passive body projectiles spawned over 0.75s with enemy in front."
      : `hasPassiveAutoFire=${hasPassiveAutoFire}, projsFiredAtRank0=${eNoFire.state.projs.length}`,
    "Remove the passive `if (g.gunCd <= 0 && found && !g.blinkAiming)` projectile loop from `step()` in game-engine.js so only Deck Drones & M-09 Turret fire autonomously."
  );

  // 3. Camera viewport punch-in (CAM_ZOOM within 1.35..1.95) & HUD isolation
  const zoomMatch = appJs.match(/\bCAM_ZOOM\s*=\s*([0-9.]+)/);
  const camZoom = zoomMatch ? Number(zoomMatch[1]) : 1.0;
  const worldScScaled = (appJs.includes("sc = hudSc * CAM_ZOOM") || appJs.includes("sc = worldScale * 1.50")) && (appJs.includes("* CAM_ZOOM") || appJs.includes("W / 760"));
  const hudRestored = appJs.includes("sc = hudSc;");
  const zoomOk = Boolean(zoomMatch) && camZoom >= 1.35 && camZoom <= 1.95 && worldScScaled && hudRestored;
  push(
    "camera-viewport-punch",
    zoomOk,
    "Punched-in gameplay viewport with un-zoomed HUD",
    `CAM_ZOOM=${camZoom}, worldScScaled=${worldScScaled}, hudRestored=${hudRestored}`,
    "Scale world `sc` from Tactical FOV `worldScale` (or `hudSc * CAM_ZOOM`), and restore `sc = hudSc;` immediately after the world clip."
  );

  // 4. VFX proportion, execute readability & motion.css token link
  const scaledParticles = appJs.includes("pt.size * CAM_ZOOM");
  const execCue = appJs.includes('"KILL!"') && appJs.includes("bloodDrops");
  const motionLinked = indexHtml.includes("./shared-ui/motion.css");
  push(
    "vfx-proportion-and-clarity",
    scaledParticles && execCue && motionLinked,
    "Scaled VFX particles, execute bleed cues & motion.css linked",
    `scaledParticles=${scaledParticles}, execCue=${execCue}, motionLinked=${motionLinked}`,
    "Scale world particles by `CAM_ZOOM`, keep `KILL!` + blood drip execute telegraphs, and link `./shared-ui/motion.css` in index.html."
  );

  // 5. Floor 1 minimal complexity (Blade, Footwork & 1-charge Starter Blink Dash at Rank 0; Blink Execute & advanced moves gated)
  const e0 = createEngine({ content: baseContent, seed: 44101, skipCutscenes: true });
  const freshProg = baseContent.createDefaultProgression("2026-12-23T12:00:00Z");
  e0.setProgression(freshProg, "2026-12-23T12:00:00Z");
  e0.startRun({ heroIdx: 0, danger: 0, seed: 44101, skipCutscene: true });
  const g0 = e0.state;
  g0.phase = "playing"; g0.pz = 120; g0.pvz = -20; g0.jumpHeld = true;
  e0.step(baseContent.FIXED_DT);
  const f1Ok = e0.hasMechanic("blink")
    && !e0.hasMechanic("blinkExec")
    && g0.blinkMaxCharges === 1
    && !e0.hasMechanic("glide")
    && !e0.hasMechanic("skyBlink")
    && !e0.hasMechanic("deck")
    && !e0.hasMechanic("techForge")
    && g0.gliding === false
    && g0.projs.length === 0
    && g0.floorActiveLayers === 1
    && e0.curRoom().skyAnchors.length === 0
    && e0.curRoom().gaps.length === 0
    && e0.tryTriggerQte(null, 0) === false;
  push(
    "floor1-minimal-complexity",
    f1Ok,
    "Floor 1 starts minimal (Blade & Footwork only, no Blink/Glide/Crystals/Deck/Auto-Fire/QTE)",
    f1Ok
      ? "Fresh Rank 0 starts with 1 layer, 0 crystals, 0 gaps, no Blink, no gliding, no auto-fire, no deck, and no QTE."
      : `blink=${e0.hasMechanic("blink")} glide=${e0.hasMechanic("glide")} gliding=${g0.gliding} projs=${g0.projs.length} layers=${g0.floorActiveLayers}`,
    "Gate Blink, gliding, sky-anchors, void gaps, deck draws, tech tree, and QTE behind `hasMechanic(...)` so Floor 1 stays pure Blade & Footwork."
  );

  // 6. Per-run boss-gated unlock ladder, Eternal vault override & safe legacy migration
  const legacyNorm = baseContent.normalizeProgression({ seasonBossesSlain: 0, seasonDeck: [12] });
  const eU = createEngine({ content: baseContent, seed: 44102, skipCutscenes: true });
  eU.setProgression(baseContent.createDefaultProgression("2026-12-23T12:00:00Z"), "2026-12-23T12:00:00Z");
  eU.startRun({ heroIdx: 0, danger: 0, seed: 44102, skipCutscene: true });
  eU.state.runBossUnlockLevel = 1;
  const ok1 = eU.hasMechanic("blink") && eU.hasMechanic("blinkExec") && !eU.hasMechanic("glide");
  eU.state.runBossUnlockLevel = 2;
  const ok2 = eU.hasMechanic("glide") && !eU.hasMechanic("skyBlink");
  eU.state.runBossUnlockLevel = 3;
  const ok3 = eU.hasMechanic("skyBlink") && !eU.hasMechanic("deck");
  eU.state.runBossUnlockLevel = 4;
  const ok4 = eU.hasMechanic("deck") && !eU.hasMechanic("techForge");
  eU.state.runBossUnlockLevel = 5;
  const ok5 = eU.hasMechanic("techForge");
  // Fresh Season run resets moves back to Level 0 even after highestBossCleared === 5; Eternal keeps all unlocked
  eU.state.progression.highestBossCleared = 5;
  eU.startRun({ heroIdx: 0, danger: 0, seed: 44103, skipCutscene: true });
  const okReset = eU.getEffectiveUnlockLevel() === 0 && eU.hasMechanic("blink") && !eU.hasMechanic("blinkExec");
  eU.setDeckMode("eternal");
  const okEternal = eU.getEffectiveUnlockLevel() === 9 && eU.hasMechanic("techForge");
  const hasMilestonesSrc = contentJs.includes("MECHANIC_MILESTONES");
  push(
    "boss-gated-unlock-ladder",
    ok1 && ok2 && ok3 && ok4 && ok5 && okReset && okEternal && legacyNorm.highestBossCleared === 0 && hasMilestonesSrc,
    "Per-run boss unlock ladder (F1 Blink, F2 Glide, F3 Sky-Blink, F4 Deck, F5 Tech/Forge), Eternal override & safe legacy migration",
    `ok1=${ok1} ok2=${ok2} ok3=${ok3} ok4=${ok4} ok5=${ok5} reset=${okReset} eternal=${okEternal} legacyInferred=${legacyNorm.highestBossCleared}`,
    "Keep Season runs starting at Level 0 per run via runBossUnlockLevel, allow Eternal mode to unlock all moves (9), and infer legacy rank only from seasonBossesSlain."
  );

  // 7. HUD progressive disclosure
  const deckGated = appJs.includes("tryOpenDeck(");
  const techGated = appJs.includes("tryOpenTech(");
  const glideLabelGated = appJs.includes('const canGlide = engine.hasMechanic("glide")') || appJs.includes('const canGlide = A.engine.hasMechanic("glide")');
  push(
    "hud-progressive-disclosure",
    deckGated && techGated && glideLabelGated,
    "HUD hides/labels locked Deck, Tech Tree & Glide controls cleanly",
    `deckGated=${deckGated}, techGated=${techGated}, glideLabelGated=${glideLabelGated}`,
    "Route Deck/Tech buttons through `tryOpenDeck()`/`tryOpenTech()` and guard the mobile GLIDE jump label with `engine.hasMechanic(\"glide\")`."
  );

  // 8. Extended floor depth & Relay Seals
  const eD = createEngine({ content: baseContent, seed: 44103, skipCutscenes: true });
  eD.startRun({ heroIdx: 0, danger: 0, seed: 44103, skipCutscene: true, unlockAll: true });
  eD.generateFloor(4, 44104);
  const allD = eD.state.rooms3d.flat(2).filter((r) => r.exists);
  const hasElite = allD.some((r) => r.isEliteRoom);
  const depthOk = baseContent.GRID_SZ >= 9 && baseContent.GRID_LAYERS >= 4 && eD.state.maxFloorDepth >= 4 && eD.state.floorSealsRequired >= 2 && hasElite;
  push(
    "floor-depth-and-seals",
    depthOk,
    "Extended 9x9x4 floor depth, Relay Seals & Elite Guardian room",
    `grid=${baseContent.GRID_SZ}x${baseContent.GRID_LAYERS} maxDepth=${eD.state.maxFloorDepth} seals=${eD.state.floorSealsRequired} elite=${hasElite}`,
    "Maintain GRID_SZ >= 9, GRID_LAYERS >= 4, maxFloorDepth >= 4, >=2 Relay Seals locking Boss doors, and 1 guaranteed Elite Guardian room per floor."
  );

  // 8b. Hero kit differentiation (all 4 heroes have distinct movement, attacks & animations)
  const heroes = baseContent.HEROES || [];
  const moveStyles = new Set(heroes.map((h) => h.moveKit && h.moveKit.style));
  const atkStyles = new Set(heroes.map((h) => h.attackKit && h.attackKit.style));
  const animStyles = new Set(heroes.map((h) => h.animKit && h.animKit.style));
  const uniqueKitStyles = heroes.length === 4 && moveStyles.size === 4 && atkStyles.size === 4 && animStyles.size === 4;

  // Dynamic simulation probes
  const simHero = (idx) => {
    const eh = createEngine({ content: baseContent, seed: 44200 + idx, skipCutscenes: true });
    eh.setProgression(baseContent.createDefaultProgression("2026-12-23T12:00:00Z"), "2026-12-23T12:00:00Z");
    eh.startRun({ heroIdx: idx, danger: 0, seed: 44200 + idx, skipCutscene: true });
    eh.state.phase = "playing";
    eh.curRoom().pillars = [];
    eh.curRoom().plats = [];
    eh.curRoom().gaps = [];
    eh.curRoom().pads = [];
    eh.state.enemies = [];
    eh.state.crates = [];
    eh.state.px = 500; eh.state.py = 500; eh.state.pz = 0; eh.state.pvz = 0;
    return eh;
  };

  // Hero 0 (Marcy): Air-Vault Double Jump
  const eM = simHero(0);
  eM.setInput({ jumpReq: true }); eM.step(baseContent.FIXED_DT);
  for (let i = 0; i < 6; i += 1) eM.step(baseContent.FIXED_DT);
  eM.setInput({ jumpReq: true }); eM.step(baseContent.FIXED_DT);
  const marcyDoubleJump = eM.state.spinT > 0 && eM.state.pvz > 200;

  // Hero 1 (Arthur): Heavy slow cleave + Seismic Stomp landing
  const eA = simHero(1);
  const arthurHeavy = eA.getSlashDmg() > eM.getSlashDmg() && (baseContent.HEROES[1].attackKit.cd > 0.32);
  const eAFoe = eA.spawnEnemy(0, eA.state.px + 75, eA.state.py);
  eAFoe.spawnT = 0; eAFoe.x = eA.state.px + 75; eAFoe.y = eA.state.py;
  const eAHp0 = eAFoe.hp;
  eA.state.pz = 42; eA.state.maxAirZ = 42; eA.state.pvz = -240;
  for (let i = 0; i < 20 && eA.state.pz > 0; i += 1) eA.step(baseContent.FIXED_DT);
  const arthurStomp = eAFoe.hp < eAHp0;

  // Hero 2 (Lexi): Piercing Volt-Lance hits 150px straight ahead, misses flank (50, 95), triggers lastShotT
  const eL = simHero(2);
  eL.state.pAngle = 0; eL.state.pFacing = 1;
  const lFront = eL.spawnEnemy(0, 650, 500);
  lFront.spawnT = 0; lFront.x = 650; lFront.y = 500;
  const lFlank = eL.spawnEnemy(0, 550, 595);
  lFlank.spawnT = 0; lFlank.x = 550; lFlank.y = 595;
  const lfHp0 = lFront.hp, lflHp0 = lFlank.hp;
  eL.setInput({ aimX: 1, aimY: 0, aimActive: true, slashReq: true });
  eL.step(baseContent.FIXED_DT);
  const lexiLanceOk = lFront.hp < lfHp0 && lFlank.hp === lflHp0 && eL.state.lastShotT >= eL.state.time - 0.1;

  // Hero 3 (Dr. Miller): Lower gravity fall speed than Arthur + chains lightning
  const eD3 = simHero(3);
  eD3.state.pz = 120; eD3.state.pvz = 0; eD3.step(baseContent.FIXED_DT);
  const eAgrav = simHero(1);
  eAgrav.state.pz = 120; eAgrav.state.pvz = 0; eAgrav.step(baseContent.FIXED_DT);
  const millerFloat = eD3.state.pvz > eAgrav.state.pvz;
  eD3.state.pz = 0; eD3.state.pvz = 0; eD3.state.pAngle = 0;
  const m1 = eD3.spawnEnemy(0, 590, 500); m1.spawnT = 0; m1.x = 590; m1.y = 500;
  const m2 = eD3.spawnEnemy(0, 695, 560); m2.spawnT = 0; m2.x = 695; m2.y = 560;
  const m2Hp0 = m2.hp;
  eD3.setInput({ aimX: 1, aimY: 0, aimActive: true, slashReq: true });
  eD3.step(baseContent.FIXED_DT);
  const millerChain = m2.hp < m2Hp0 && eD3.state.slashArcChain.length >= 1;

  const appRendersAllAtk = ["twin-crescent", "seismic-cleave", "volt-lance", "arc-whip"].every((s) => appJs.includes(s));
  const appRendersAllAnim = ["acrobat", "juggernaut", "skater", "levitator"].every((s) => appJs.includes(s));
  const heroDiffOk = uniqueKitStyles && marcyDoubleJump && arthurHeavy && arthurStomp && lexiLanceOk && millerFloat && millerChain && appRendersAllAtk && appRendersAllAnim;
  push(
    "hero-kit-differentiation",
    heroDiffOk,
    "All 4 heroes have distinct movement kits, attack movesets & rig animations",
    heroDiffOk
      ? "4/4 unique move/attack/anim kits verified (double-jump, stomp, piercing volt-lance, float + chain-arc)."
      : `unique=${uniqueKitStyles} mDJ=${marcyDoubleJump} aHvy=${arthurHeavy} aStmp=${arthurStomp} lLance=${lexiLanceOk} mFlt=${millerFloat} mChn=${millerChain} atkVfx=${appRendersAllAtk} anim=${appRendersAllAnim}`,
    "Give every hero a unique moveKit, attackKit, and animKit in game-content.js, simulate them in game-engine.js (with getHeroKit()), and render all 4 styles in app.js."
  );

  // 8c. Touch controls size/translucency & bounding-box auto-fit minimap readability
  const parseBtnW = (cls) => {
    const m = stylesCss.match(new RegExp("(?:^|\\n)\\." + cls + "\\s*\\{[^}]*width:\\s*(\\d+)px"));
    return m ? Number(m[1]) : 0;
  };
  const baseBtnAlphaM = stylesCss.match(/\.bb-tbtn\s*\{[^}]*background:\s*rgba\([^,]+,[^,]+,[^,]+,\s*([0-9.]+)\)/);
  const baseBtnAlpha = baseBtnAlphaM ? Number(baseBtnAlphaM[1]) : 1;
  const hitW = parseBtnW("bb-tbtn-hit");
  const blinkW = parseBtnW("bb-tbtn-blink");
  const jumpW = parseBtnW("bb-tbtn-jump");
  const hasHitSlop = /\.bb-tbtn::after\s*\{/.test(stylesCss);
  const padBlockM = stylesCss.match(/(?:^|\n)\.bb-touch-pad\s*\{([^}]*)\}/);
  const padBlock = padBlockM ? padBlockM[1] : "";
  const colGapM = padBlock.match(/(?:column-gap|gap):\s*(\d+)px/);
  const rowGapM = padBlock.match(/(?:row-gap|gap):\s*(\d+)px/);
  const colGap = colGapM ? Number(colGapM[1]) : 0;
  const rowGap = rowGapM ? Number(rowGapM[1]) : 0;
  const slopBlockM = stylesCss.match(/\.bb-tbtn::after\s*\{([^}]*)\}/);
  const slopBlock = slopBlockM ? slopBlockM[1] : "";
  const slopInsetM = slopBlock.match(/inset:\s*-(\d+)px/);
  const sideSlops = ["top", "right", "bottom", "left"].map((side) => {
    const m = slopBlock.match(new RegExp(`\\b${side}:\\s*-(\\d+)px`));
    return m ? Number(m[1]) : null;
  });
  const slopPx = slopInsetM
    ? Number(slopInsetM[1])
    : sideSlops.every((v) => v != null)
      ? Math.max(...sideSlops)
      : 99;
  const hasAutoFitMap = appJs.includes("function drawFloorMapGrid(") && appJs.includes("minX") && appJs.includes("maxX");
  const hasExpandMap = appJs.includes("mapExpanded") && appJs.includes("lastMinimapRect");
  const hasTouchErgos = appJs.includes("touchHitHeld") && appJs.includes("bb-touch-no-blink");
  const spacingOk = colGap >= 22 && rowGap >= 22 && slopPx <= 8;
  const touchMapOk = hitW >= 84 && blinkW >= 90 && jumpW >= 76 && baseBtnAlpha <= 0.45 && hasHitSlop && spacingOk && hasAutoFitMap && hasExpandMap && hasTouchErgos;
  push(
    "touch-and-minimap-readability",
    touchMapOk,
    "Large spacious translucent touch controls & high-contrast auto-fit minimap",
    touchMapOk
      ? `hit=${hitW}px blink=${blinkW}px jump=${jumpW}px gap=${colGap}x${rowGap}px slop=${slopPx}px alpha=${baseBtnAlpha} autoFit=${hasAutoFitMap}`
      : `hit=${hitW} blink=${blinkW} jump=${jumpW} gap=${colGap}x${rowGap} slop=${slopPx} alpha=${baseBtnAlpha} hitSlop=${hasHitSlop} autoFit=${hasAutoFitMap} expand=${hasExpandMap} ergos=${hasTouchErgos}`,
    "Keep touch buttons >= 76/84/90px with >=22px column/row gap, ::after inset <= -8px, translucent alpha <= 0.45 in styles.css, plus drawFloorMapGrid() auto-fit and tap-to-expand in app.js."
  );

  // 8d. HUD & reward clarity (3-tier combo visible post-Blink, BLADE CORE naming, Thermal Heart-Cell full heal, no lying 230 DMG, WV74-clean)
  const slot0Ok = Array.isArray(baseContent.SLOT_NAMES) && baseContent.SLOT_NAMES[0] === "BLADE CORE";
  const heartCell = (baseContent.FLOOR_POWERUPS || []).find((p) => p.id === 2);
  const heartOk = Boolean(heartCell && heartCell.fullHeal === true);
  const noFake230 = !engineJs.includes("230 DMG");
  const scalingFnsOk = engineJs.includes("getSlashCooldown") && engineJs.includes("getSlashReach") && engineJs.includes("previewForgeUpgrade");
  const toastDomOk = indexHtml.includes('id="rewardToastStack"') && indexHtml.includes('id="touchHitPips"');
  const pill2AlwaysBlade = (appJs.includes('ctx.fillText("BLD"') || appJs.includes('fit(["BLADE", "BLD"]')) && appJs.includes('"RECHARGE"') && appJs.includes("FLOW x");
  const wv74Clean = !(/\?\.|\?\?/).test(appJs) && !(/\?\.|\?\?/).test(engineJs) && !(/\?\.|\?\?/).test(contentJs);
  const clarityOk = slot0Ok && heartOk && noFake230 && scalingFnsOk && toastDomOk && pill2AlwaysBlade && wv74Clean;
  push(
    "hud-and-reward-clarity",
    clarityOk,
    "HUD 3-tier combo persistence, BLADE CORE scaling, Reward Toasts & WebView-74 safety",
    clarityOk
      ? "SLOT_NAMES[0]=BLADE CORE, Thermal Heart-Cell fullHeal=true, dynamic Blink LV text, swing/reach scaling, toasts, HIT pips & WV74 clean."
      : `slot0=${slot0Ok} heart=${heartOk} no230=${noFake230} scaleFns=${scalingFnsOk} toastDom=${toastDomOk} pill2Bld=${pill2AlwaysBlade} wv74=${wv74Clean}`,
    "Keep 3-tier combo pips visible post-Blink, rename Slot 0 to BLADE CORE, keep fullHeal:true on Thermal Heart-Cell, scale slash CD/reach, and avoid ?. / ??."
  );

  // 9. Balance model & loop graph health (Row 61: 100% immersion + systemAlignment >= 95)
  const bal = evaluateBalance({ skipSim: Boolean(opts.skipBalanceSim) });
  let loopSnap = null;
  try {
    const snapPath = path.join(__dirname, "last-swarm-snapshot.json");
    if (fs.existsSync(snapPath)) loopSnap = JSON.parse(fs.readFileSync(snapPath, "utf8"));
  } catch { loopSnap = null; }
  const lg = analyzeLoopGraph(loopSnap);
  const sccCov = lg && lg.scc ? Number(lg.scc.coverage || 0) : 0;
  const immPct = lg && lg.immersionCoverage ? Number(lg.immersionCoverage.coveragePct || 0) : 0;
  const sysAlign = lg && lg.subScores ? Number(lg.subScores.systemAlignment || 0) : 0;
  const balOk = bal.pass && bal.balanceScore >= 85 && sccCov >= 0.9 && immPct === 100 && sysAlign >= 95;
  push(
    "balance-and-loop-health",
    balOk,
    "Balance model & game loop graph health",
    `balanceScore=${bal.balanceScore}/100 failed=${bal.failedCount} funScore=${lg.funScore}/100 scc=${sccCov} immersion=${immPct}% align=${sysAlign}`,
    "Fix failing checks reported by `apps/blink-breaker/lib/balance-model.js` and keep loop-graph v12 immersionCoverage=100% & systemAlignment>=95."
  );

  // 10. Code hygiene: every modular CSS, Engine & Client JS file stays <= 650 lines
  const MAX_MODULE_LINES = 650;
  const hygieneTargets = [
    ["public/app.js", "public/js", ".js"],
    ["public/game-engine.js", "public/engine", ".js"],
    ["public/styles.css", "public/css", ".css"],
  ];
  const bloated = [];
  let scannedCount = 0;
  for (const [entryRel, dirRel, ext] of hygieneTargets) {
    const entryFull = path.join(APP_DIR, entryRel);
    if (fs.existsSync(entryFull)) {
      scannedCount += 1;
      const lines = fs.readFileSync(entryFull, "utf8").split("\n").length;
      if (lines > MAX_MODULE_LINES) bloated.push(`${entryRel}:${lines}`);
    }
    const dirFull = path.join(APP_DIR, dirRel);
    if (fs.existsSync(dirFull)) {
      for (const fn of fs.readdirSync(dirFull).filter((f) => f.endsWith(ext)).sort()) {
        scannedCount += 1;
        const lines = fs.readFileSync(path.join(dirFull, fn), "utf8").split("\n").length;
        if (lines > MAX_MODULE_LINES) bloated.push(`${dirRel}/${fn}:${lines}`);
      }
    }
  }
  push(
    "code-hygiene-modular-files",
    bloated.length === 0 && scannedCount >= 30,
    `Modular code hygiene (all ${scannedCount} CSS/Engine/Client files <= ${MAX_MODULE_LINES} lines)`,
    bloated.length === 0
      ? `All ${scannedCount} modular files stay within <= ${MAX_MODULE_LINES} lines.`
      : `Oversized files: ${bloated.join(", ")}`,
    `Split any file over ${MAX_MODULE_LINES} lines into a focused module under public/css/, public/engine/, or public/js/.`
  );

  // 11. Book-grounded biome packs & 10-floor visual differentiation (Rows 59 & 60)
  const requiredPacks = ["courtyard", "foundry", "coolant", "archives", "conservatory"];
  const biomeList = Array.isArray(baseContent.BIOMES) ? baseContent.BIOMES : [];
  const biomePacks = new Set(biomeList.map((b) => b && b.pack).filter(Boolean));
  const missingPacks = requiredPacks.filter((p) => !biomePacks.has(p));
  const missingBiomeFiles = [];
  for (const p of requiredPacks) {
    if (!fs.existsSync(path.join(APP_DIR, `public/assets/biomes/floor-${p}.jpg`))) missingBiomeFiles.push(`floor-${p}.jpg`);
    if (!fs.existsSync(path.join(APP_DIR, `public/assets/biomes/wall-${p}.png`))) missingBiomeFiles.push(`wall-${p}.png`);
  }
  if (!fs.existsSync(path.join(APP_DIR, "public/assets/biomes/sky-boston-harbor.png"))) missingBiomeFiles.push("sky-boston-harbor.png");
  const floorSpecsOk = biomeList.length === 10 &&
    biomeList[0].environment === "outdoor" &&
    biomeList[1].environment === "indoor" &&
    biomeList.every((b) => b.environment && b.obstacleStyle && b.stonePattern && b.floorGlaze && b.atmosphere);
  push(
    "book-biome-parity",
    missingPacks.length === 0 && missingBiomeFiles.length === 0 && floorSpecsOk,
    "All 5 Boston biome packs & 10 distinct floor architectures (F1 outdoor -> F2-F9 indoor -> F10 conservatory)",
    (missingPacks.length === 0 && missingBiomeFiles.length === 0 && floorSpecsOk)
      ? "All 5 Boston biome packs & 10 distinct floor environment specs wired and on disk."
      : `missingPacks=[${missingPacks.join(",")}] missingFiles=[${missingBiomeFiles.join(",")}] floorSpecsOk=${floorSpecsOk}`,
    "Add pack keys & per-floor environment/obstacleStyle/stonePattern/floorGlaze/atmosphere specs in BIOMES[] and compile floor/wall/sky assets."
  );

  // 12. Grounded architecture only (NO floating sky-islands, physical supports under elevated catwalks)
  const bgJs = readSource("public/js/world-renderer-bg.js", overrides, "world-renderer-bg.js");
  const platJs = readSource("public/js/world-renderer-platforms.js", overrides, "world-renderer-platforms.js");
  const entJs = readSource("public/js/world-renderer-entities.js", overrides, "world-renderer-entities.js");
  const atmoJs = readSource("public/js/world-atmosphere.js", overrides, "world-atmosphere.js");
  const heroRigJs = readSource("public/js/hero-rig-renderer.js", overrides, "hero-rig-renderer.js");
  const domRefsJs = readSource("public/js/dom-refs.js", overrides, "dom-refs.js");
  const hasNorthFacade = atmoJs.includes("function drawNorthFacade") && bgJs.includes("drawNorthFacade(");
  const hasSupports = atmoJs.includes("function drawPlatformSupports") && platJs.includes("drawPlatformSupports(");
  const noDeckLabels = !platJs.includes('"SOUTH DECK"') && !platJs.includes('"SKY DECK"');
  push(
    "grounded-architecture-only",
    hasNorthFacade && hasSupports && noDeckLabels,
    "Grounded Boston architecture (North facade + steel/stone supports, zero floating deck labels)",
    `northFacade=${hasNorthFacade} supports=${hasSupports} noDeckLabels=${noDeckLabels}`,
    "Use worldAtmo.drawNorthFacade() and drawPlatformSupports(), and remove permanent SOUTH DECK/SKY DECK labels."
  );

  // 13. No programmer-art stand-ins & rare full-book vignette restraint budget (Row 58)
  const bookVigJs = readSource("public/engine/book-vignettes.js", overrides, "book-vignettes.js");
  const vigCount = Object.keys(baseContent.ENVIRONMENTAL_VIGNETTES || {}).length;
  const paperOffDefault = /A\.paperRimEnabled\s*=\s*false;/.test(domRefsJs);
  const hasRestraint = vigCount >= 24 && bookVigJs.includes("chancePct") && (bookVigJs.includes("20") || bookVigJs.includes("<= 25"));
  const noTntBlock = !platJs.includes('fillText("TNT"');
  const noLegendRemoved = !indexHtml.includes('id="hudLegendWrap"');
  push(
    "no-programmer-art-and-restraint",
    paperOffDefault && hasRestraint && noTntBlock && noLegendRemoved,
    "Warm-ink grounding default, rare 24+ book vignettes (<=1/room), zero TNT placeholders, HUD ? removed",
    `paperOffDefault=${paperOffDefault} restraint=${hasRestraint} vignettes=${vigCount} noTnt=${noTntBlock} noHudLegend=${noLegendRemoved}`,
    "Default paperRimEnabled=false, keep >=24 book vignettes in engine/book-vignettes.js with rare <=25% spawn gating, use prop-oil-drum, and remove #hudLegendWrap."
  );

  // 14. Standard cel animation pipeline for heroes & VFX + zero legacy/experimental gates
  const celDir = path.join(APP_DIR, "public/assets/cel-sheets");
  const heroCelPacks = ["hero-marcy", "hero-arthur", "hero-lexi", "hero-miller", "fx-slash-arc", "fx-blink-burst"];
  const missingHeroCel = heroCelPacks.filter((id) =>
    !fs.existsSync(path.join(celDir, `${id}-cel12.png`)) || !fs.existsSync(path.join(celDir, `${id}-cel12.json`))
  );
  const hasHeroCel = heroRigJs.includes("A.celPlayer.drawCelFrame(") &&
    !heroRigJs.includes("isLegacyAnimMode") &&
    !heroRigJs.includes("isCel12Mode") &&
    !heroRigJs.includes("drawHeroRig25d");
  const hasCelScript = indexHtml.includes("./b2e-engine/cel-player.js") || indexHtml.includes("./js/cel-player.js");
  push(
    "articulated-rig-25d",
    missingHeroCel.length === 0 && hasHeroCel && hasCelScript,
    "Standard cel animation pipeline wired unconditionally for heroes & VFX",
    `missingHeroCel=[${missingHeroCel.join(",")}] heroCel=${hasHeroCel} celScript=${hasCelScript}`,
    "Keep all 4 hero + 2 VFX cel packs in public/assets/cel-sheets/ and render heroes unconditionally via A.celPlayer.drawCelFrame without legacy/cel12 gates."
  );

  // 15. AI-state-driven enemy animation via standard cel pipeline + species motion poses
  const enemyCelPacks = ["enemy-swarmer", "enemy-brute", "enemy-charger", "enemy-sniper", "enemy-sky-striker", "enemy-dive-hawk", "enemy-elite", "enemy-orbiter"];
  const missingEnemyCel = enemyCelPacks.filter((id) =>
    !fs.existsSync(path.join(celDir, `${id}-cel12.png`)) || !fs.existsSync(path.join(celDir, `${id}-cel12.json`))
  );
  const hasStateFi = entJs.includes("const stateFi =") && entJs.includes("drawAnimFrame(A.ctx, spKey, stateFi,");
  const hasEnemyCel = entJs.includes("A.celPlayer.drawCelFrame(") &&
    entJs.includes("sampleEnemyMotionPose(") &&
    !entJs.includes("isLegacyAnimMode") &&
    !entJs.includes("isCel12Mode") &&
    !entJs.includes("drawEnemyRig25d");
  push(
    "state-driven-enemy-anim",
    missingEnemyCel.length === 0 && hasStateFi && hasEnemyCel,
    "Enemies animate from AI state via standard cel sheets & species motion poses",
    `missingEnemyCel=[${missingEnemyCel.join(",")}] stateFi=${hasStateFi} enemyCel=${hasEnemyCel}`,
    "Keep all 8 enemy cel packs on disk, drive enemy animations unconditionally via A.celPlayer.drawCelFrame and sampleEnemyMotionPose, and retain stateFi fallback while loading."
  );

  // 16. Steward AI & M-09 Moth canon + core Boston props on disk
  const hasSteward = entJs.includes("drawStewardGimbal25d(");
  const hasMoth = entJs.includes("drawMothCompanion(");
  const coreProps = ["prop-glider-harness.png", "prop-clinic-kiosk.png", "prop-arthur-bench.png", "prop-salvage-stall.png", "prop-cookie-tin-plinth.png", "prop-oil-drum.png"];
  const missingProps = coreProps.filter((f) => !fs.existsSync(path.join(APP_DIR, "public/assets/props", f)));
  push(
    "steward-and-moth-canon",
    hasSteward && hasMoth && missingProps.length === 0,
    "Steward AI gimbal monolith, M-09 Moth companion & canon Boston centerpieces present",
    (hasSteward && hasMoth && missingProps.length === 0)
      ? "Steward AI gimbal + M-09 Moth wired; all 6 canon Boston props compiled."
      : `steward=${hasSteward} moth=${hasMoth} missingProps=[${missingProps.join(",")}]`,
    "Render Steward AI via drawStewardGimbal25d, M-09 Moth via drawMothCompanion (F4+), and keep all 6 canon Boston props compiled."
  );

  // 17. Anti-popup guard (Rows 76 & 78): zero blocking journalNote modals or accept/dismiss toast buttons mid-run
  const vfxSrc = fs.existsSync(path.join(APP_DIR, "public/engine/vfx-interact.js"))
    ? fs.readFileSync(path.join(APP_DIR, "public/engine/vfx-interact.js"), "utf8") : "";
  const codexVigSrc = fs.existsSync(path.join(APP_DIR, "public/engine/codex-vignettes.js"))
    ? fs.readFileSync(path.join(APP_DIR, "public/engine/codex-vignettes.js"), "utf8") : "";
  const combatBlinkSrc = fs.existsSync(path.join(APP_DIR, "public/engine/combat-blink.js"))
    ? fs.readFileSync(path.join(APP_DIR, "public/engine/combat-blink.js"), "utf8") : "";
  const profSrc = fs.existsSync(path.join(APP_DIR, "public/js/profile-storage.js"))
    ? fs.readFileSync(path.join(APP_DIR, "public/js/profile-storage.js"), "utf8") : "";
  const toastFnMatch = profSrc.match(/function syncRewardToastsDom[\s\S]*?\n  \}/);
  const toastFnSrc = toastFnMatch ? toastFnMatch[0] : "";
  const noJournalPopup = !vfxSrc.includes('setPhase("journalNote")') && !codexVigSrc.includes('setPhase("journalNote")');
  const noToastButtons = !toastFnSrc.includes("bb-toast-btn") && !toastFnSrc.includes("bb-toast-actions");
  const badDirectBag = [
    ...combatBlinkSrc.split("\n"),
    ...vfxSrc.split("\n"),
  ].filter((ln) => ln.includes("addGearToBag(") && !ln.includes("else ctx.addGearToBag(") && !ln.includes("else { ctx.addGearToBag("));
  push(
    "no-blocking-midrun-popups",
    noJournalPopup && noToastButtons && badDirectBag.length === 0,
    "Zero blocking mid-run popups, journal modals, or accept/dismiss toast buttons",
    (noJournalPopup && noToastButtons && badDirectBag.length === 0)
      ? "All pickups/upgrades/lore use non-blocking crystal pills or world ground loot."
      : `noJournalPopup=${noJournalPopup} noToastButtons=${noToastButtons} badDirectBag=${badDirectBag.length}`,
    "Route chest/seal/boss gear through spawnGroundLoot and keep reward toasts pointer-events:none with zero buttons."
  );

  let localVersion = "0.0.0";
  try { localVersion = JSON.parse(pkgRaw || "{}").version || "0.0.0"; } catch { localVersion = "0.0.0"; }

  return { checks, localVersion, balanceScore: bal.balanceScore, funScore: lg.funScore };
}

function finalizeReport(checks, extra = {}) {
  const totalWeight = checks.reduce((s, c) => s + (c.weight || 0), 0);
  const earnedWeight = checks.reduce((s, c) => s + (c.ok ? (c.weight || 0) : 0), 0);
  const styleScore = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 100;

  const categories = {};
  for (const c of checks) {
    if (!categories[c.category]) categories[c.category] = { earned: 0, total: 0, failed: 0 };
    categories[c.category].total += c.weight || 0;
    if (c.ok) categories[c.category].earned += c.weight || 0;
    else categories[c.category].failed += 1;
  }
  const categoryScores = {};
  for (const [k, v] of Object.entries(categories)) {
    categoryScores[k] = v.total > 0 ? Math.round((v.earned / v.total) * 100) : (v.failed === 0 ? 100 : 0);
  }

  const issues = checks.filter((c) => !c.ok);
  const passed = checks.filter((c) => c.ok);
  const hasHighFail = issues.some((i) => i.severity === "high" || i.severity === "critical");
  const ok = styleScore >= 85 && !hasHighFail;

  return {
    ok,
    app: "blink-breaker",
    styleScore,
    categoryScores,
    issueCount: issues.length,
    passedCount: passed.length,
    totalChecks: checks.length,
    issues,
    passed,
    ...extra,
    generatedAt: new Date().toISOString(),
  };
}

function runStyleAudit(opts = {}) {
  const res = evaluateStyleChecks(opts);
  if (opts.skipDeployCheck !== false) {
    const rule = STYLE_RULES.find((r) => r.id === "cluster-deploy-sync");
    res.checks.push({
      id: rule.id, category: rule.category, severity: rule.severity, weight: rule.weight,
      ok: true, title: "Cluster deploy parity (skipped)", detail: `local=v${res.localVersion}`,
      file: rule.file, marker: rule.marker, fixHint: "",
    });
  }
  return finalizeReport(res.checks, {
    localVersion: res.localVersion,
    balanceScore: res.balanceScore,
    funScore: res.funScore,
  });
}

async function runStyleAuditWithDeployCheck(opts = {}) {
  const res = evaluateStyleChecks(opts);
  const liveUrl = opts.liveHealthUrl || "http://127.0.0.1:8080/blink-breaker/api/health";
  const health = await fetchJsonSync(liveUrl);
  const rule = STYLE_RULES.find((r) => r.id === "cluster-deploy-sync");
  if (health && health.version) {
    const behind = isVersionBehind(health.version, res.localVersion);
    res.checks.push({
      id: rule.id, category: rule.category, severity: behind ? "medium" : "info", weight: 0,
      ok: !behind,
      title: behind ? "stale-cluster-deploy" : "Cluster live version in sync",
      detail: `local=v${res.localVersion} live=v${health.version}`,
      file: rule.file, marker: rule.marker,
      fixHint: behind ? "Run `./scripts/clusterctl apps deploy blink-breaker` to sync live web nodes." : "",
    });
  } else {
    res.checks.push({
      id: rule.id, category: rule.category, severity: "info", weight: 0,
      ok: true, title: "Cluster deploy check (unreachable)", detail: `local=v${res.localVersion}`,
      file: rule.file, marker: rule.marker, fixHint: "",
    });
  }
  return finalizeReport(res.checks, {
    localVersion: res.localVersion,
    liveVersion: health && health.version ? health.version : null,
    balanceScore: res.balanceScore,
    funScore: res.funScore,
  });
}

module.exports = { STYLE_RULES, runStyleAudit, runStyleAuditWithDeployCheck };

if (require.main === module) {
  const withDeploy = process.argv.includes("--check-deploy");
  const fullSim = process.argv.includes("--full-sim");
  const run = withDeploy ? runStyleAuditWithDeployCheck : runStyleAudit;
  Promise.resolve(run({ skipDeployCheck: !withDeploy, skipBalanceSim: !fullSim })).then((rep) => {
    console.log(JSON.stringify(rep, null, 2));
    process.exit(rep.ok ? 0 : 1);
  });
}
