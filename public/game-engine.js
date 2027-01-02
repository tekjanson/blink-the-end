(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.ArenaForgeEngine = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const PI = Math.PI;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  function makeRng(seed) {
    let s = (seed >>> 0) || 123456789;
    return function rand() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function loadMod(key, relPath) {
    if (typeof require === "function") return require(relPath);
    if (root && root.BlinkEngineModules && root.BlinkEngineModules[key]) return root.BlinkEngineModules[key];
    throw new Error("Missing BlinkEngineModules." + key + " (" + relPath + ")");
  }

  const createInitialState = loadMod("initialState", "./engine/initial-state");
  const MOD_LIST = [
    loadMod("progressionDeck", "./engine/progression-deck"),
    loadMod("combatStatus", "./engine/combat-status"),
    loadMod("statsGear", "./engine/stats-gear"),
    loadMod("roomCollision", "./engine/room-collision"),
    loadMod("roomLayout", "./engine/room-layout"),
    loadMod("vfxInteract", "./engine/vfx-interact"),
    loadMod("floorGen", "./engine/floor-gen"),
    loadMod("prologueFloor", "./engine/prologue-floor"),
    loadMod("runInit", "./engine/run-init"),
    loadMod("combatDamage", "./engine/combat-damage"),
    loadMod("combatBlink", "./engine/combat-blink"),
    loadMod("gameplayProfiler", "./engine/gameplay-profiler"),
    loadMod("demoHumanBrain", "./engine/demo-human-brain"),
    loadMod("demoDirector", "./engine/demo-director"),
    loadMod("stepPlayer", "./engine/step-player"),
    loadMod("stepMotion", "./engine/step-motion"),
    loadMod("stepWorld", "./engine/step-world"),
    loadMod("enemyRoster", "./engine/enemy-roster"),
    loadMod("codexVignettes", "./engine/codex-vignettes"),
  ];

  function createEngine(opts = {}) {
    const content = opts.content || (typeof window !== "undefined" ? window.ArenaForgeContent : null);
    if (!content) throw new Error("ArenaForgeEngine requires content");
    const { ROOM_W, ROOM_H, BOSS_NAMES } = content;

    function compactInPlace(arr, keepFn) {
      let w = 0;
      for (let i = 0; i < arr.length; i += 1) {
        const item = arr[i];
        if (keepFn(item)) {
          if (w !== i) arr[w] = item;
          w += 1;
        }
      }
      arr.length = w;
    }

    const rawOnSfx = typeof opts.onSfx === "function" ? opts.onSfx : () => {};
    const ctx = {
      content, opts, PI, clamp, makeRng, compactInPlace,
      onLoreUnlock: typeof opts.onLoreUnlock === "function" ? opts.onLoreUnlock : () => {},
      onCutsceneSeen: typeof opts.onCutsceneSeen === "function" ? opts.onCutsceneSeen : () => {},
      onProgressionChange: typeof opts.onProgressionChange === "function" ? opts.onProgressionChange : () => {},
      onRoomEnter: typeof opts.onRoomEnter === "function" ? opts.onRoomEnter : null,
      onDecal: typeof opts.onDecal === "function" ? opts.onDecal : null,
      capturedSfx: [],
      nextGearUid: 1,
      nextToastUid: 1,
      rng: makeRng(opts.seed || Date.now()),
      vfxRng: makeRng((((opts.seed || 1337) ^ 0x9e3779b9) >>> 0) || 1),
    };
    ctx.onSfx = (name) => {
      ctx.capturedSfx.push({ t: 0, sfx: name });
      if (ctx.capturedSfx.length > 64) ctx.capturedSfx.shift();
      rawOnSfx(name);
    };
    ctx.stampDecal = (kind, x, y, decalOpts) => {
      if (typeof ctx.onDecal === "function") ctx.onDecal(kind, x, y, decalOpts || null);
    };
    ctx.rand = () => ctx.rng();
    ctx.randInt = (n) => Math.floor(ctx.rng() * n);
    ctx.randf = (a, b) => a + ctx.rng() * (b - a);
    ctx.vfxRand = () => ctx.vfxRng();
    ctx.vfxRandf = (a, b) => a + ctx.vfxRng() * (b - a);

    let paperMathMod = opts.paperMath || (typeof PaperMotionMath !== "undefined" ? PaperMotionMath : null);
    let paperDirMod = opts.paperDirector || (typeof PaperDirector !== "undefined" ? PaperDirector : null);
    if (!paperMathMod && typeof require === "function") {
      try { paperMathMod = require("./paper-motion/motion-math"); } catch (e) { paperMathMod = null; }
    }
    if (!paperDirMod && typeof require === "function") {
      try { paperDirMod = require("./paper-motion/director"); } catch (e) { paperDirMod = null; }
    }
    ctx.paperMathMod = paperMathMod;
    ctx.paperDirMod = paperDirMod;
    ctx.director = (paperDirMod && typeof paperDirMod.createPaperDirector === "function")
      ? paperDirMod.createPaperDirector({ enabled: opts.disableDirector ? false : true })
      : { active: false, state: { active: false, mode: "idle", letterbox: 0, zoom: 1, timeScale: 1, titleCard: null }, triggerBossIntro: () => false, triggerKillCam: () => false, skip: () => false, reset: () => {}, step: () => ({ active: false, mode: "idle", letterbox: 0, zoom: 1, timeScale: 1, titleCard: null }), getSnapshot: () => ({ active: false, mode: "idle", letterbox: 0, zoom: 1, timeScale: 1, titleCard: null }), applyScriptedCues: () => ({}) };

    const init = createInitialState(content);
    ctx.g = init.g;
    ctx.emptyRoom = init.emptyRoom;
    ctx.createEmptyGrid = init.createEmptyGrid;
    ctx.createEmptyGrid3d = init.createEmptyGrid3d;
    ctx.curRoom = init.curRoom;
    ctx.setPhase = (next) => {
      if (ctx.g.phase !== next) {
        if (["controls", "lore", "deck", "graph"].includes(next) && ctx.g.phase !== "cutscene") ctx.g.overlayOrigin = ctx.g.phase;
        if (next === "title" || next === "victory") ctx.g.runActive = false;
        ctx.g.phase = next;
        ctx.g.phaseLockMs = 220;
      }
    };
    ctx.setBanner = (txt, dur) => {
      ctx.g.bannerText = String(txt || "");
      ctx.g.bannerT = Number(dur) || 1.8;
    };

    for (let i = 0; i < MOD_LIST.length; i += 1) {
      MOD_LIST[i](ctx);
    }

    ctx.step = function step(rawDt) {
      const g = ctx.g;
      if (rawDt > 0.05) rawDt = 0.05;
      if (g.phaseLockMs > 0) g.phaseLockMs = Math.max(0, g.phaseLockMs - rawDt * 1000);
      if (g.demoMode) ctx.stepDemoAi(rawDt);
      for (const m of g.motes) {
        m.x += m.vx * rawDt; m.y += m.vy * rawDt;
        if (m.x < -12) m.x = ROOM_W + 12; if (m.x > ROOM_W + 12) m.x = -12;
        if (m.y < -12) m.y = ROOM_H + 12; if (m.y > ROOM_H + 12) m.y = -12;
      }
      if (g.phase !== "playing") {
        g.time += rawDt;
        if (ctx.stepProfiler) ctx.stepProfiler(rawDt);
        return;
      }
      if (g.bannerT > 0) g.bannerT = Math.max(0, g.bannerT - rawDt);
      if (g.rewardToasts && g.rewardToasts.length) {
        for (let ti = g.rewardToasts.length - 1; ti >= 0; ti -= 1) {
          g.rewardToasts[ti].life -= rawDt;
          if (g.rewardToasts[ti].life <= 0) g.rewardToasts.splice(ti, 1);
        }
      }
      if (g.codexNotice && g.codexNotice.life > 0) {
        g.codexNotice.life -= rawDt;
        if (g.codexNotice.life <= 0) g.codexNotice = null;
      }
      if (g.swingKillResetT > 0) {
        g.swingKillResetT -= rawDt;
        if (g.swingKillResetT <= 0) g.swingKillCount = 0;
      }
      if (g.bossIntroPending) {
        const liveBoss = g.enemies.find((en) => en && en.hp > 0 && (ctx.isBossKind(en.kind) || en.isBoss));
        if (liveBoss) {
          g.bossIntroPending = false;
          ctx.director.triggerBossIntro(liveBoss, {
            title: liveBoss.kind === 10 ? "THE STEWARD AI" : (BOSS_NAMES[g.floorNum - 1] || "WARDEN"),
            sub: "FLOOR " + g.floorNum + " BOSS",
            accent: "#f97316",
            dur: 1.8,
          });
          // Row 81: Queue organic non-blocking 2-beat Hero ↔ Boss intro commentary
          const banterTbl = content.BOSS_INTRO_BANTER || {};
          const banterSpec = banterTbl[g.floorNum] || banterTbl[1];
          if (banterSpec) {
            const curHero = (content.HEROES && content.HEROES[g.heroIdx]) || (content.HEROES && content.HEROES[0]) || { id: "rift-assassin", name: "Marcy", color: "#38bdf8" };
            const heroShort = curHero.name.indexOf(" (") >= 0 ? curHero.name.split(" (")[1].replace(")", "") : curHero.name;
            const heroLine = (banterSpec.heroLines && banterSpec.heroLines[curHero.id]) || (banterSpec.heroLines && banterSpec.heroLines["rift-assassin"]) || "Step aside — I'm going up.";
            g.bossBanter = {
              idx: 0,
              beats: [
                { side: "boss", speaker: banterSpec.bossSpeaker || "WARDEN", text: banterSpec.bossLine || "", color: "#fb923c", timer: 3.0, maxTimer: 3.0 },
                { side: "hero", speaker: heroShort.toUpperCase(), text: heroLine, color: curHero.color || "#38bdf8", timer: 3.0, maxTimer: 3.0 },
              ],
            };
          }
        }
      }
      if (g.bossBanter && Array.isArray(g.bossBanter.beats)) {
        const rmNowB = ctx.curRoom ? ctx.curRoom() : null;
        const bossAlive = g.enemies.some((en) => en && en.hp > 0 && ctx.isBossKind(en.kind));
        if (!bossAlive || (rmNowB && rmNowB.cleared)) {
          g.bossBanter = null;
        } else {
          const curBeat = g.bossBanter.beats[g.bossBanter.idx];
          if (!curBeat) {
            g.bossBanter = null;
          } else {
            curBeat.timer -= rawDt;
            if (curBeat.timer <= 0) {
              g.bossBanter.idx += 1;
              if (g.bossBanter.idx >= g.bossBanter.beats.length) {
                g.bossBanter = null;
              } else {
                ctx.onSfx("scrap");
              }
            }
          }
        }
      }
      if (ctx.director.state.active && (g.slashReq || g.blinkExecReq || g.jumpReq)) {
        ctx.director.skip();
      }
      const dirSnap = ctx.director.step(rawDt, { x: g.px, y: g.py });
      if (paperMathMod && paperMathMod.stepHitStop && (g.hitStopT || 0) > 0) {
        const hs = paperMathMod.stepHitStop(g.hitStopT, rawDt);
        g.hitStopT = hs.remaining;
        if (hs.effectiveDt <= 0) return;
      }
      if (g.recentUnlock && g.recentUnlock.timer > 0) {
        g.recentUnlock.timer -= rawDt;
        if (g.recentUnlock.timer <= 0) g.recentUnlock = null;
      }
      if (g.hitstop > 0) { g.hitstop -= rawDt; return; }
      if (!Number.isFinite(g.hp) || g.hp < 0.5) {
        g.hp = 0;
        if (ctx.triggerPlayerDeath()) return;
      }
      const slowScale = (g.coachSlowMo && g.coachSlowMo.active) ? 0.15 : 1.0;
      const frame = { dirSnap, dt: rawDt * slowScale, rm: ctx.curRoom(), gz: 0 };
      if (ctx.stepPlayer(rawDt, frame) === false || g.phase !== "playing") return;
      ctx.stepMotion(rawDt * slowScale, frame.dt, frame.rm, frame);
      if (g.phase !== "playing") return;
      ctx.stepWorld(rawDt * slowScale, frame.dt, frame.rm, frame);
      if (typeof ctx.stepPrologue === "function") ctx.stepPrologue(rawDt, frame.rm);
      if (g.phase === "playing" && (!Number.isFinite(g.hp) || g.hp < 0.5)) {
        g.hp = 0;
        ctx.triggerPlayerDeath();
      }
      if (ctx.stepProfiler) ctx.stepProfiler(rawDt);
    };

    ctx.captureFloorEntrySnapshot = () => {
      const gs = ctx.g;
      if (!gs || gs.runActive === false || gs.demoMode || !gs.roomCount) return null;
      gs.floorEntrySnapshot = JSON.parse(JSON.stringify({
        floorNum: gs.floorNum, runSeed: gs.runSeed, heroIdx: gs.heroIdx, danger: gs.danger,
        gold: gs.gold, totalGoldEarned: gs.totalGoldEarned, score: gs.score, kills: gs.kills,
        equipped: gs.equipped, bag: gs.bag, techs: gs.techs, evos: gs.evos, skillPts: gs.skillPts,
        blinkLvl: gs.blinkLvl, blinkXp: gs.blinkXp, blinkXpNext: gs.blinkXpNext,
        bladeLvl: gs.bladeLvl, bladeXp: gs.bladeXp, bladeXpNext: gs.bladeXpNext,
        activeDeck: gs.activeDeck, deckMode: gs.deckMode, presetIdUsed: gs.presetIdUsed,
        floorPowerups: gs.floorPowerups || [], bonusBlinkCharges: gs.bonusBlinkCharges || 0,
        bonusBlinkDmg: gs.bonusBlinkDmg || 0, bonusHp: gs.bonusHp || 0, bonusArmor: gs.bonusArmor || 0,
        bonusGunDmg: gs.bonusGunDmg || 0, bonusCrit: gs.bonusCrit || 0, bonusSpd: gs.bonusSpd || 0,
        bonusJump: gs.bonusJump || 0, bonusGlide: gs.bonusGlide || 0,
        bonusSwingSpdPct: gs.bonusSwingSpdPct || 0, bonusSlashReach: gs.bonusSlashReach || 0,
        flaskCharge: gs.flaskCharge || 50, flaskCharges: gs.flaskCharges || 0, flaskMaxCharges: gs.flaskMaxCharges || 2,
        runBossUnlockLevel: gs.runBossUnlockLevel || 0, bossesDefeatedRun: gs.bossesDefeatedRun || 0,
      }));
      return gs.floorEntrySnapshot;
    };

    ctx.initBgMotes();

    const g = ctx.g;
    return {
      state: g, isBossKind: ctx.isBossKind, director: ctx.director, curRoom: ctx.curRoom, setPhase: ctx.setPhase, setBanner: ctx.setBanner,
      // Verify a new host grid off-screen before replacing any guest state.
      validateHostRoom(p) {
        const candidate = createEngine({ content, seed: p.runSeed, skipCutscenes: true });
        candidate.startRun({ seed: p.runSeed, danger: p.danger, startFloor: p.floorNum, exploreBoston: p.exploreBoston });
        if (p.floorNum !== candidate.state.floorNum || p.floorSeed !== candidate.state.floorSeed) candidate.generateFloor(p.floorNum, p.floorSeed);
        const layer = candidate.state.rooms3d[p.roomZ];
        const room = layer && layer[p.roomY] && layer[p.roomY][p.roomX];
        return Boolean(room && room.exists && room.doors === p.doors && room.type === p.type);
      },
      startRun: ctx.startRun, startDemo: ctx.startDemo, stopDemo: ctx.stopDemo, stepDemoAi: ctx.stepDemoAi,
      startProfiling: ctx.startProfiling, stopProfiling: ctx.stopProfiling,
      getProfilerSnapshot: ctx.getProfilerSnapshot, isProfiling: ctx.isProfiling,
      getLastDemoSession: () => ctx.lastDemoProfileSession || null,
      getLastProfileSession: () => ctx.lastCompletedProfileSession || null,
      setDemoProfile: ctx.setDemoProfile, getDemoProfile: ctx.getDemoProfile,
      step: ctx.step, generateFloor: ctx.generateFloor, enterRoom: ctx.enterRoom,
      spawnWaveEnemies: ctx.spawnWaveEnemies, waveCountFor: ctx.waveCountFor, shopPriceFor: ctx.shopPriceFor,
      loadScenario: ctx.loadScenario, stepScripted: ctx.stepScripted, seekToTime: ctx.seekToTime,
      decorateRoom3d: ctx.decorateRoom3d, groundZAt: ctx.groundZAt, supportPlatformAt: ctx.supportPlatformAt,
      decodeVisionGrid: ctx.decodeVisionGrid, rampZAt: ctx.rampZAt, resolveVisionGridPush: ctx.resolveVisionGridPush,
      clampBlinkToVision: ctx.clampBlinkToVision, resolvePillarPush: ctx.resolvePillarPush,
      resolvePlatformWalls: ctx.resolvePlatformWalls, navBfsDir: ctx.navBfsDir, spawnEnemy: ctx.spawnEnemy,
      damageEnemy: ctx.damageEnemy, hurtPlayer: ctx.hurtPlayer, updateBlinkTarget: ctx.updateBlinkTarget,
      executeBlink: ctx.executeBlink, tryTriggerQte: ctx.tryTriggerQte, executeQteCounter: ctx.executeQteCounter,
      rollGear: ctx.rollGear, spawnGroundLoot: ctx.spawnGroundLoot, getNearestGroundLoot: ctx.getNearestGroundLoot, pickupGroundLoot: ctx.pickupGroundLoot, addGearToBag: ctx.addGearToBag, equipBagItem: ctx.equipBagItem,
      dismissCodexNotice: () => { ctx.g.codexNotice = null; },
      setSkipCutscenes: (skip) => { opts.skipCutscenes = Boolean(skip); return opts.skipCutscenes; },
      setRunRule: (rule) => { ctx.g.runRule = rule === "retry-floor" ? "retry-floor" : "roguelite"; return ctx.g.runRule; },
      setBarkVoiceHook: (fn) => { ctx.onBarkVoice = typeof fn === "function" ? fn : null; },
      captureFloorEntrySnapshot: ctx.captureFloorEntrySnapshot,
      retryCurrentFloor: () => {
        const gs = ctx.g;
        const snap = gs && gs.floorEntrySnapshot;
        if (!snap || typeof snap.floorNum !== "number") return false;
        const copy = JSON.parse(JSON.stringify(snap));
        const keys = Object.keys(copy);
        for (let i = 0; i < keys.length; i += 1) gs[keys[i]] = copy[keys[i]];
        gs.floorRetries = (gs.floorRetries || 0) + 1;
        gs.roundRecorded = false;
        gs.scoreSubmitted = false;
        gs.execStumbleT = 0;
        gs.pendingRewards = [];
        gs.rewardToasts = [];
        gs.codexNotice = null;
        gs.runSeenVignettes = [];
        if (snap.resumeAsFloorRetry && gs.floorEntrySnapshot) {
          ctx.syncComplexityTier();
          const retryFn = () => {
            const copy = JSON.parse(JSON.stringify(gs.floorEntrySnapshot));
            const cKeys = Object.keys(copy);
            for (let ci = 0; ci < cKeys.length; ci += 1) gs[cKeys[ci]] = copy[cKeys[ci]];
            gs.floorRetries = (gs.floorRetries || 0) + 1;
            gs.roundRecorded = false; gs.scoreSubmitted = false; gs.execStumbleT = 0;
            gs.pendingRewards = []; gs.rewardToasts = []; gs.codexNotice = null; gs.runSeenVignettes = [];
            ctx.recomputeStats(true); ctx.syncBlinkCaps();
            gs.hp = gs.maxHp; gs.blinkCharges = gs.blinkMaxCharges;
            ctx.generateFloor(gs.floorNum, ((gs.runSeed || 1337) + gs.floorNum * 101 + gs.floorRetries * 997) >>> 0);
            ctx.setPhase("playing");
            ctx.setBanner("RESUMED FLOOR " + gs.floorNum + " (FULL HP)", 2.2);
          };
          retryFn();
          return true;
        }
        ctx.syncComplexityTier();
        ctx.recomputeStats(true);
        ctx.syncBlinkCaps();
        gs.hp = gs.maxHp;
        gs.blinkCharges = gs.blinkMaxCharges;
        ctx.generateFloor(gs.floorNum, ((gs.runSeed || 1337) + gs.floorNum * 101 + gs.floorRetries * 997) >>> 0);
        ctx.setPhase("playing");
        ctx.setBanner("RETRYING FLOOR " + gs.floorNum + " (FULL HP)", 2.2);
        return true;
      },
      equipBagItemByUid: ctx.equipBagItemByUid, salvageBagItem: ctx.salvageBagItem, forgeCostFor: ctx.forgeCostFor,
      forgeUpgradeEquipped: ctx.forgeUpgradeEquipped, previewForgeUpgrade: ctx.previewForgeUpgrade,
      pushRewardToast: ctx.pushRewardToast, dismissRewardToast: ctx.dismissRewardToast,
      formatGearDiffParts: ctx.formatGearDiffParts, openShop: ctx.openShop, buyShopSlot: ctx.buyShopSlot,
      canUnlockTech: ctx.canUnlockTech, unlockTech: ctx.unlockTech, respecTechs: ctx.respecTechs,
      getRespecCost: ctx.getRespecCost, previewTechStats: ctx.previewTechStats, applyEvo: ctx.applyEvo,
      gainBlinkXp: ctx.gainBlinkXp, gainBladeXp: ctx.gainBladeXp, completeRoomObjective: ctx.completeRoomObjective,
      drawRoomHand: ctx.drawRoomHand, triggerRoomTrap: ctx.triggerRoomTrap, hasRoomCard: ctx.hasRoomCard,
      hasEnemyCard: ctx.hasEnemyCard, setDeckCard: ctx.setDeckCard, selectPreset: ctx.selectPreset,
      saveCustomPreset: ctx.saveCustomPreset, setProgression: ctx.setProgression, getProgression: ctx.getProgression,
      setDeckMode: ctx.setDeckMode, selectEternalDeck: ctx.selectEternalDeck, saveEternalDeck: ctx.saveEternalDeck,
      promoteSeasonToEternal: ctx.promoteSeasonToEternal, generateDraftChoices: ctx.generateDraftChoices,
      pickDraftCard: ctx.pickDraftCard, pickBossDraftCard: ctx.pickBossDraftCard, recordRoundEnded: ctx.recordRoundEnded,
      syncComplexityTier: ctx.syncComplexityTier, hasMechanic: ctx.hasMechanic, hasHeroTrait: ctx.hasHeroTrait,
      getEffectiveUnlockLevel: ctx.getEffectiveUnlockLevel, setWeeklyResetUnlocks: ctx.setWeeklyResetUnlocks,
      resetSeasonLoopNow: ctx.resetSeasonLoopNow, interactRoom: ctx.interactRoom, interactPrompt: ctx.interactPrompt,
      applyFloorPowerup: ctx.applyFloorPowerup, setUnlockedLore: ctx.setUnlockedLore,
      unlockNextLoreRelic: ctx.unlockNextLoreRelic, startCutscene: ctx.startCutscene,
      startCutsceneReel: ctx.startCutsceneReel, advanceCutscene: ctx.advanceCutscene,
      skipCutscene: ctx.skipCutscene, closeJournalNote: ctx.closeJournalNote, activateHealAltar: ctx.activateHealAltar,
      getBlinkRange: ctx.getBlinkRange, getBlinkDmg: ctx.getBlinkDmg, getExecMult: ctx.getExecMult,
      getExpectedBlinkDmg: ctx.getExpectedBlinkDmg, isEnemyExecReady: ctx.isEnemyExecReady,
      getBlinkRechargeDur: ctx.getBlinkRechargeDur, getMoveSpeed: ctx.getMoveSpeed, getGlideMult: ctx.getGlideMult,
      getSidearmDmg: ctx.getSidearmDmg, getSlashDmg: ctx.getSlashDmg, getSlashCooldown: ctx.getSlashCooldown,
      getSlashReach: ctx.getSlashReach, getHeroKit: ctx.getHeroKit, getDrPct: ctx.getDrPct,
      currentGunId: ctx.currentGunId, getBranchCount: ctx.getBranchCount, getBranchMasteryMult: ctx.getBranchMasteryMult,
      getActiveHybridCombos: ctx.getActiveHybridCombos, hasHybridCombo: ctx.hasHybridCombo,
      getActiveSynergies: ctx.getActiveSynergies,
      isHeroUnlocked: ctx.isHeroUnlocked, getUnlockedHeroes: ctx.getUnlockedHeroes,
      unlockHero: ctx.unlockHero, addFlaskCharge: ctx.addFlaskCharge, useFieldFlask: ctx.useFieldFlask,
      recordEnemySeen: ctx.recordEnemySeen, recordEnemyKill: ctx.recordEnemyKill,
      getCodexProgress: ctx.getCodexProgress, getCodexDamageMult: ctx.getCodexDamageMult,
      getRoomVignettesCached: ctx.getRoomVignettesCached, getNearestRoomVignette: ctx.getNearestRoomVignette,
      inspectVignette: ctx.inspectVignette,
      getPowerSummary: () => ({
        floorNum: g.floorNum, danger: g.danger, slashDmg: Math.round(ctx.getSlashDmg()),
        slashCd: Number(ctx.getSlashCooldown().toFixed(3)), slashReach: ctx.getSlashReach(),
        blinkDmg: Math.round(ctx.getBlinkDmg()), execDmg: Math.round(ctx.getBlinkDmg() * ctx.getExecMult()),
        sidearmDmg: Math.round(ctx.getSidearmDmg()), armor: g.armor, drPct: ctx.getDrPct(),
        synergies: ctx.getActiveSynergies(), hybridCombos: ctx.getActiveHybridCombos(),
        branchMastery: [ctx.getBranchMasteryMult(0), ctx.getBranchMasteryMult(1), ctx.getBranchMasteryMult(2)],
      }),
      getDerivedStats: ctx.buildDerivedStats,
      serializeRunState() {
        const gs = ctx.g;
        const canSaveRetryGameover = Boolean(gs && gs.phase === "gameover" && gs.runRule === "retry-floor" && gs.floorEntrySnapshot);
        if (!gs || gs.runActive === false || gs.demoMode || !gs.roomCount || gs.phase === "title" || gs.phase === "victory" || (gs.phase === "gameover" && !canSaveRetryGameover)) return null;
        const cleanRooms3d = Array.isArray(gs.rooms3d) ? gs.rooms3d.map((layer) => (
          Array.isArray(layer) ? layer.map((row) => (
            Array.isArray(row) ? row.map((rm) => {
              if (!rm || typeof rm !== "object") return rm;
              if (!rm.exists) return { exists: false, type: 0, doors: 0 };
              if (!rm.visionMap && !rm.visionGrid && !rm._origGeom && !rm._visionAppliedId && !rm._visionSanitizedKey && !rm._decodedGrid && !rm.biomePalette && !rm.biomeGrammar && !rm.biomeLandmark && !rm.noise && !rm.biomeName && !rm.layoutArchetype) return rm;
              const copy = Object.assign({}, rm);
              if (rm._origGeom && typeof rm._origGeom === "object") {
                const og = rm._origGeom;
                if (og.plats !== undefined) copy.plats = og.plats;
                if (og.ramps !== undefined) copy.ramps = og.ramps;
                if (og.pillars !== undefined) copy.pillars = og.pillars;
                if (og.gaps !== undefined) copy.gaps = og.gaps;
                if (og.pads !== undefined) copy.pads = og.pads;
                if (og.skyAnchors !== undefined) copy.skyAnchors = og.skyAnchors;
              }
              delete copy.visionMap;
              delete copy.visionGrid;
              delete copy.visionDoorBounds;
              delete copy._origGeom;
              delete copy._visionAppliedId;
              delete copy._visionSanitizedKey;
              delete copy._decodedGrid;
              delete copy.biomePalette;
              delete copy.biomeGrammar;
              delete copy.biomeLandmark;
              delete copy.noise;
              delete copy.biomeName;
              delete copy.layoutArchetype;
              return copy;
            }) : row
          )) : layer
        )) : gs.rooms3d;
        return JSON.parse(JSON.stringify({
          v: 2, savedAt: Date.now(),
          streetState: gs.floorNum === 0 ? { enemies: gs.enemies, crates: gs.crates } : null,
          floorSeed: gs.floorSeed,
          exploreBoston: gs.exploreBoston,
          merchantOnly: gs.merchantOnly,
          earnedBlink: gs.earnedBlink,
          prologueTinTaken: gs.prologueTinTaken,
          prologueArthurMet: gs.prologueArthurMet,
          prologueSlowMoDone: gs.prologueSlowMoDone,
          prologueDiscovery: gs.prologueDiscovery,
          cutscenesSeen: gs.cutscenesSeen,
          blinkRechargeT: gs.blinkRechargeT,
          resumeAsFloorRetry: canSaveRetryGameover,
          runRule: gs.runRule || "roguelite",
          floorRetries: gs.floorRetries || 0,
          floorEntrySnapshot: gs.floorEntrySnapshot || null,
          runSeenVignettes: gs.runSeenVignettes || [],
          heroIdx: gs.heroIdx, danger: gs.danger, runSeed: gs.runSeed,
          deckMode: gs.deckMode, presetIdUsed: gs.presetIdUsed, activeDeck: gs.activeDeck,
          floorNum: gs.floorNum, roomZ: gs.roomZ, roomX: gs.roomX, roomY: gs.roomY, roomCount: gs.roomCount,
          rooms3d: cleanRooms3d, floorShopRolled: gs.floorShopRolled, bossDefeatedFloor: gs.bossDefeatedFloor,
          floorSealsRequired: gs.floorSealsRequired, floorSealsBroken: gs.floorSealsBroken,
          floorActiveLayers: gs.floorActiveLayers, maxFloorDepth: gs.maxFloorDepth,
          px: gs.px, py: gs.py, pz: 0,
          hp: gs.hp, maxHp: gs.maxHp, baseMaxHp: gs.baseMaxHp, baseArmor: gs.baseArmor, armor: gs.armor,
          roomShieldHp: gs.roomShieldHp || 0, gold: gs.gold, totalGoldEarned: gs.totalGoldEarned, score: gs.score,
          kills: gs.kills, equipped: gs.equipped, bag: gs.bag, techs: gs.techs, evos: gs.evos, skillPts: gs.skillPts,
          blinkLvl: gs.blinkLvl, blinkXp: gs.blinkXp, blinkXpNext: gs.blinkXpNext,
          bladeLvl: gs.bladeLvl, bladeXp: gs.bladeXp, bladeXpNext: gs.bladeXpNext,
          heroLvl: gs.heroLvl || 1, heroXp: gs.heroXp || 0, heroXpNext: gs.heroXpNext || 100,
          bonusHeroDmgPct: gs.bonusHeroDmgPct || 0,
          bostonVisitedArchs: gs.bostonVisitedArchs || [], bostonLootClaimed: gs.bostonLootClaimed || [],
          bostonOpenedCrates: gs.bostonOpenedCrates || [], bostonEventsDone: gs.bostonEventsDone || [],
          bostonEventsTriggered: gs.bostonEventsTriggered || 0,
          bostonCachesOpened: gs.bostonCachesOpened || 0, bostonDistrictsFound: gs.bostonDistrictsFound || 0,
          blinkCharges: gs.blinkCharges, blinkMaxCharges: gs.blinkMaxCharges,
          runBossUnlockLevel: gs.runBossUnlockLevel || 0, bossesDefeatedRun: gs.bossesDefeatedRun || 0,
          floorPowerups: gs.floorPowerups || [], bonusBlinkCharges: gs.bonusBlinkCharges || 0,
          bonusBlinkDmg: gs.bonusBlinkDmg || 0, bonusHp: gs.bonusHp || 0, bonusArmor: gs.bonusArmor || 0,
          bonusGunDmg: gs.bonusGunDmg || 0, bonusCrit: gs.bonusCrit || 0, bonusSpd: gs.bonusSpd || 0,
          bonusJump: gs.bonusJump || 0, bonusGlide: gs.bonusGlide || 0,
          bonusSwingSpdPct: gs.bonusSwingSpdPct || 0, bonusSlashReach: gs.bonusSlashReach || 0,
          flaskCharge: gs.flaskCharge || 0, flaskCharges: gs.flaskCharges || 0, flaskMaxCharges: gs.flaskMaxCharges || 2,
          pendingRewards: gs.pendingRewards || [], pendingCutsceneQueue: gs.pendingCutsceneQueue || [],
          shop: gs.shop || [], time: gs.time || 0, roomsCleared: gs.roomsCleared || 0,
          doorsTraversed: gs.doorsTraversed || 0, floorsDescended: gs.floorsDescended || 0,
        }));
      },
      restoreRunState(snap) {
        if (!snap || typeof snap !== "object" || !Array.isArray(snap.rooms3d) || !snap.rooms3d.length) return false;
        const gs = ctx.g;
        const savedRoom = snap.rooms3d[snap.roomZ || 0] && snap.rooms3d[snap.roomZ || 0][snap.roomY] && snap.rooms3d[snap.roomZ || 0][snap.roomY][snap.roomX];
        if (!savedRoom || !savedRoom.exists) return false;
        gs.runActive = true;
        gs.coachSlowMo = null;
        gs.exploreBoston = gs.merchantOnly = gs.earnedBlink = true;
        gs.prologueTinTaken = gs.prologueArthurMet = gs.prologueSlowMoDone = gs.prologueDiscovery = false;
        const keys = [
          "floorSeed", "exploreBoston", "merchantOnly", "earnedBlink", "prologueTinTaken", "prologueArthurMet", "prologueSlowMoDone", "prologueDiscovery", "cutscenesSeen", "blinkRechargeT",
          "runRule", "floorRetries", "floorEntrySnapshot", "runSeenVignettes",
          "heroIdx", "danger", "runSeed", "deckMode", "presetIdUsed", "activeDeck",
          "floorNum", "roomZ", "roomX", "roomY", "roomCount", "rooms3d",
          "floorShopRolled", "bossDefeatedFloor", "floorSealsRequired", "floorSealsBroken",
          "floorActiveLayers", "maxFloorDepth", "px", "py", "hp", "maxHp", "baseMaxHp",
          "baseArmor", "armor", "roomShieldHp", "gold", "totalGoldEarned", "score", "kills",
          "equipped", "bag", "techs", "evos", "skillPts", "blinkLvl", "blinkXp", "blinkXpNext",
          "bladeLvl", "bladeXp", "bladeXpNext", "heroLvl", "heroXp", "heroXpNext", "bonusHeroDmgPct",
          "bostonVisitedArchs", "bostonLootClaimed", "bostonOpenedCrates", "bostonEventsDone", "bostonEventsTriggered", "bostonCachesOpened", "bostonDistrictsFound",
          "blinkCharges", "blinkMaxCharges",
          "runBossUnlockLevel", "bossesDefeatedRun", "floorPowerups", "bonusBlinkCharges",
          "bonusBlinkDmg", "bonusHp", "bonusArmor", "bonusGunDmg", "bonusCrit", "bonusSpd",
          "bonusJump", "bonusGlide", "bonusSwingSpdPct", "bonusSlashReach",
          "flaskCharge", "flaskCharges", "flaskMaxCharges",
          "pendingRewards", "pendingCutsceneQueue", "shop", "time", "roomsCleared",
          "doorsTraversed", "floorsDescended",
        ];
        for (let i = 0; i < keys.length; i += 1) {
          const k = keys[i];
          if (snap[k] !== undefined) gs[k] = JSON.parse(JSON.stringify(snap[k]));
        }
        gs.rooms = gs.rooms3d[clamp(gs.roomZ || 0, 0, gs.rooms3d.length - 1)] || gs.rooms3d[0];
        gs.pz = 0; gs.pvx = 0; gs.pvy = 0; gs.pvz = 0;
        gs.demoMode = false; gs.enemies = []; gs.eprojs = []; gs.projs = []; gs.shocks = [];
        gs.pickups = []; gs.crates = []; gs.cores = []; gs.parts = []; gs.rings = []; gs.texts = []; gs.ghosts = [];
        gs.bloodDrops = []; gs.bloodPuddles = []; gs.rewardToasts = [];
        gs.roundRecorded = false; gs.scoreSubmitted = false;
        if (snap.resumeAsFloorRetry && gs.floorEntrySnapshot) {
          ctx.syncComplexityTier();
          const retryFn = () => {
            const copy = JSON.parse(JSON.stringify(gs.floorEntrySnapshot));
            const cKeys = Object.keys(copy);
            for (let ci = 0; ci < cKeys.length; ci += 1) gs[cKeys[ci]] = copy[cKeys[ci]];
            gs.floorRetries = (gs.floorRetries || 0) + 1;
            gs.roundRecorded = false; gs.scoreSubmitted = false; gs.execStumbleT = 0;
            gs.pendingRewards = []; gs.rewardToasts = []; gs.codexNotice = null; gs.runSeenVignettes = [];
            ctx.recomputeStats(true); ctx.syncBlinkCaps();
            gs.hp = gs.maxHp; gs.blinkCharges = gs.blinkMaxCharges;
            ctx.generateFloor(gs.floorNum, ((gs.runSeed || 1337) + gs.floorNum * 101 + gs.floorRetries * 997) >>> 0);
            ctx.setPhase("playing");
            ctx.setBanner("RESUMED FLOOR " + gs.floorNum + " (FULL HP)", 2.2);
          };
          retryFn();
          return true;
        }
        ctx.syncComplexityTier();
        ctx.recomputeStats(false);
        ctx.syncBlinkCaps();
        if (gs.floorNum === 0) {
          gs.roomCount = gs.rooms.flat().filter(rm => rm.exists).length;
          ctx.curRoom().streetState = snap.streetState || { enemies: [], crates: [] };
        }
        ctx.enterRoom(gs.roomX, gs.roomY, gs.floorNum === 0 ? -1 : 0, gs.roomZ);
        ctx.setPhase("playing");
        ctx.setBanner("RESUMED — FLOOR " + gs.floorNum, 2.0);
        return true;
      },
      setInput(inp = {}) {
        if (typeof inp.moveX === "number") g.moveX = inp.moveX;
        if (typeof inp.moveY === "number") g.moveY = inp.moveY;
        if (typeof inp.aimX === "number") g.aimX = inp.aimX;
        if (typeof inp.aimY === "number") g.aimY = inp.aimY;
        if (typeof inp.aimActive === "boolean") g.aimActive = inp.aimActive;
        if (typeof inp.jumpHeld === "boolean") g.jumpHeld = inp.jumpHeld;
        if (inp.jumpReq) g.jumpReq = true;
        if (inp.slashReq) g.slashReq = true;
        if (typeof inp.blinkHeld === "boolean") { g.prevBlinkHeld = g.blinkHeld; g.blinkHeld = g.phase === "playing" ? inp.blinkHeld : false; }
        if (inp.blinkExecReq) g.blinkExecReq = true;
      },
      enterBioFusion: (e) => (ctx.enterBioFusion ? ctx.enterBioFusion(e) : false),
      unfuseBioForm: (lbl, x, y) => (ctx.unfuseBioForm ? ctx.unfuseBioForm(lbl, x, y) : false),
      setBioFusionListener: (fn) => { ctx.onBioFusionChange = typeof fn === "function" ? fn : null; },
      setRoomEnterHook: (fn) => { ctx.onRoomEnter = typeof fn === "function" ? fn : null; },
      getActiveEvolutions: () => (ctx.getActiveEvolutions ? ctx.getActiveEvolutions() : { active: [], newlyUnlocked: [], modifiers: {} }),
      setV14Hooks: (h) => {
        ctx.onChemistryReaction = (h && typeof h.onChemistryReaction === "function") ? h.onChemistryReaction : null;
        ctx.onEvolutionUnlock = (h && typeof h.onEvolutionUnlock === "function") ? h.onEvolutionUnlock : null;
        ctx.querySurfaceAt = (h && typeof h.querySurfaceAt === "function") ? h.querySurfaceAt : null;
        ctx.onDecal = (h && typeof h.onDecal === "function") ? h.onDecal : null;
      },
      areDoorsOpen: (rm) => (ctx.areDoorsOpen ? ctx.areDoorsOpen(rm) : Boolean(rm && rm.cleared)),
      buildCustomTestRoom: (spec) => (ctx.buildCustomTestRoom ? ctx.buildCustomTestRoom(ctx.curRoom(), spec) : null),
      _debug: () => g,
    };
  }

  return { createEngine, makeRng };
});
