(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.runInit = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  return function attach_runInit(ctx) {
    const { g, content, opts, director, clamp, makeRng, onSfx } = ctx;
    const {
      HEROES, TECHS, MAX_FLOORS, ROOM_W, ROOM_H, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM,
      RAR_EPIC, BIOMES, FLOOR_STORY_CUTSCENES, GRID_SZ, GRID_LAYERS, ROOM_BOSS, STARTER_DECKS,
    } = content;
    function startRun(runOpts = {}) {
      runOpts = Object.assign({}, runOpts.demoLaunch || runOpts.instantBoss ? {} : g.nextRun, runOpts);
      if (typeof runOpts.heroIdx === "number") g.heroIdx = clamp(runOpts.heroIdx, 0, HEROES.length - 1);
      if (typeof runOpts.danger === "number") g.danger = clamp(runOpts.danger, 0, 5);
      const instantBoss = Boolean(runOpts.instantBoss);
      const seed = Number(runOpts.seed) || opts.seed || (Date.now() >>> 0);
      g.runSeed = seed;
      g.runActive = !runOpts.demoLaunch;
      g.exploreBoston = runOpts.exploreBoston !== undefined ? Boolean(runOpts.exploreBoston) : true;
      g.merchantOnly = runOpts.merchantOnly !== undefined ? Boolean(runOpts.merchantOnly) : true;
      g.earnedBlink = runOpts.earnedBlink !== undefined ? Boolean(runOpts.earnedBlink) : true;
      g.bioFusion = null;
      ctx.rng = makeRng(seed);
      ctx.vfxRng = makeRng((((seed || 1337) ^ 0x9e3779b9) >>> 0) || 1);
      const h = HEROES[g.heroIdx];
      g.baseMaxHp = h.hp; g.baseArmor = h.armor;
      g.techs = new Array(TECHS.length).fill(0);
      g.evos = new Array(TECHS.length).fill(0);
      g.skillPts = instantBoss ? 3 : 0;
      g.freeRespecsLeft = 1;
      g.respecCount = 0;
      g.sidearmHitCount = 0;
      g.lastShotT = -10;
      g.bloodDrops = [];
      g.bloodPuddles = [];
      g.turretCd = 0.9; g.maxAirZ = 0;
      g.flowStacks = 0; g.flowT = 0;
      g.techSel = 0;
      g.pendingDraft = [];
      g.draftsRemaining = 0;
      g.bossesDefeatedRun = 0;
      g.runBossUnlockLevel = 0;
      g.recentUnlock = null;
      g.pendingBossUnlockDraft = false;
      g.instantBossMode = instantBoss;
      g.execStumbleT = 0;
      g.draftPicked = false;
      g.roundRecorded = false;
      g.lastRunRewardText = "";
      if (typeof runOpts.presetIdx === "number" || instantBoss || runOpts.demoLaunch || runOpts.unlockAll) {
        if (typeof runOpts.presetIdx === "number") ctx.selectPreset(runOpts.presetIdx);
        else g.activeDeck = (g.savedPresets[g.activePresetIdx] || STARTER_DECKS[0]).cardIds.slice(0, 9);
        g.presetIdUsed = (g.savedPresets[g.activePresetIdx] || STARTER_DECKS[0]).id;
        g.forceFullComplexity = true;
      } else if (g.deckMode === "eternal") {
        const ed = g.progression.eternalDecks[g.progression.activeEternalIdx] || g.progression.eternalDecks[0];
        g.activeDeck = ed ? ed.cardIds.slice(0, 9) : STARTER_DECKS[0].cardIds.slice(0, 9);
        g.presetIdUsed = ed ? ed.id : "eternal-1";
        g.forceFullComplexity = false;
      } else {
        g.activeDeck = g.progression.seasonDeck.slice(0, 9);
        g.presetIdUsed = "season-" + g.progression.seasonId;
        g.forceFullComplexity = false;
      }
      ctx.syncComplexityTier();
      g.roomHand = []; g.roomFusion = -1; g.enemyHand = []; g.duelBannerT = 0;
      g.trapArmed = false; g.trapCooldown = 0; g.trapFlashT = 0; g.trapFlashText = ""; g.roomShieldHp = 0;
      g.cardsDrawn = 0; g.fusionsTriggered = 0; g.trapsSprung = 0; g.summonHits = 0; g.enemyCardsFaced = 0;
      g.equipped = [
        ctx.makeStarterGear(SLOT_SIDEARM, h.startGun),
        ctx.makeStarterGear(SLOT_ARMOR, 0),
        ctx.makeStarterGear(SLOT_BOOTS, 0),
        ctx.makeStarterGear(SLOT_CHARM, 0),
      ];
      g.bag = [];
      g.invSel = 0; g.forgeSel = 0;
      g.maxHp = h.hp; ctx.recomputeStats(true); g.hp = g.maxHp;
      g.gold = instantBoss ? 120 : ((ctx.BAL.economy && ctx.BAL.economy.startGold) || 12); g.totalGoldEarned = g.gold; g.goldFrac = 0;
      g.score = 0; g.kills = 0; g.combo = 0; g.maxCombo = 0; g.comboT = 0;
      g.time = 0; g.hitstop = 0; g.shake = 0; g.invuln = 0; g.pFlash = 0; g.portalCd = 0;
      g.pFacing = 1; g.faceBlend = 1; g.bodyLean = 0; g.squashY = 1; g.capeLagX = 0; g.capeLagY = 0;
      g.gliding = false; g.jumpHeld = false; g.jumpReq = false;
      g.blinkHeld = false; g.prevBlinkHeld = false; g.blinkAiming = false; g.blinkExecReq = false;
      g.slashReq = false; g.slashT = 0; g.slashDur = (h.attackKit && h.attackKit.dur) || 0.18; g.slashCd = 0; g.slashDir = 1;
      g.slashCombo = 0; g.slashComboT = 0; g.slashStyle = (h.attackKit && h.attackKit.style) || "twin-crescent";
      g.slashFinisher = false; g.slashArcChain = [];
      g.airJumpsLeft = (h.moveKit && h.moveKit.maxAirJumps) || 0;
      g.spinT = 0; g.lungeStretch = 0; g.afterimageT = 0; g.stompCd = 0; g.elemCycle = 0;
      g.gunCd = 0; g.gunMuzzleT = 0; g.gunRecoil = 0;
      g.habitBlinks = 0; g.habitRanged = 0; g.habitGrounded = 0;
      const bCurve = content.BLINK_XP_CURVE || [45, 70, 105, 150, 205, 270, 350, 445, 560];
      const sCurve = content.BLADE_XP_CURVE || [60, 95, 140, 195, 260, 340, 435, 550, 690];
      g.blinkLvl = instantBoss ? 4 : 1; g.blinkXp = 0; g.blinkXpNext = bCurve[Math.min(bCurve.length - 1, g.blinkLvl - 1)] || 45;
      g.bladeLvl = instantBoss ? 3 : 1; g.bladeXp = 0; g.bladeXpNext = sCurve[Math.min(sCurve.length - 1, g.bladeLvl - 1)] || 60;
      const hCurve = content.HERO_XP_CURVE || [100, 145, 200, 265, 340, 425, 520, 625, 740, 865, 1000, 1150, 1310, 1480];
      g.heroLvl = instantBoss ? 5 : 1; g.heroXp = 0; g.heroXpNext = hCurve[Math.min(hCurve.length - 1, g.heroLvl - 1)] || 100;
      g.bonusHeroDmgPct = instantBoss ? 12 : 0;
      g.bostonVisitedArchs = []; g.bostonLootClaimed = []; g.bostonCachesOpened = 0; g.bostonDistrictsFound = 0;
      ctx.syncBlinkCaps(); g.blinkCharges = g.blinkMaxCharges; g.blinkRechargeT = 0; g.blinkFlashT = 0;
      g.blinkChain = 0; g.blinkChainT = 0;
      g.doorsTraversed = 0; g.roomsCleared = 0; g.floorsDescended = 0;
      g.blinkKills = 0; g.blinkChainKills = 0; g.exposedExecutes = 0; g.techUnlocks = 0;
      g.kothClears = 0; g.beaconClears = 0; g.vipClears = 0; g.surviveClears = 0;
      g.freeQteBlinks = 0; g.qteCounters = 0; g.jumps = 0; g.shockwavesJumped = 0;
      g.backstabs = 0; g.plungeCrits = 0; g.forgeUpgrades = 0; g.shrinesCleared = 0;
      g.cratesSmashed = 0; g.tntDetonations = 0; g.treasuresClaimed = 0; g.shopBuys = 0;
      g.gearDropped = 0; g.gearEquipped = 0; g.gearSalvaged = 0;
      g.strategistDefeated = false; g.scoreSubmitted = false;
      g.floorPowerups = [];
      g.bonusBlinkCharges = 0; g.bonusBlinkDmg = 0; g.bonusHp = 0; g.bonusArmor = 0;
      g.bonusGunDmg = 0; g.bonusCrit = 0; g.bonusSpd = 0; g.bonusJump = 0; g.bonusGlide = 0;
      g.bonusSwingSpdPct = 0; g.bonusSlashReach = 0;
      g.rewardToasts = [];
      g.pendingRewards = [];
      g.pendingCutsceneQueue = [];
      g.hitStopT = 0;
      g.heroSpringY = { value: 1, velocity: 0 };
      g.heroSpringX = { value: 1, velocity: 0 };
      g.swingKillCount = 0;
      g.swingKillResetT = 0;
      g.bossIntroPending = false;
      g.bossBanter = null;
      director.reset();
      g.activeJournalNote = null;
      g.activeVignetteBark = null;
      g.vignetteDwellKey = "";
      g.vignetteDwellT = 0;
      g.runSeenVignettes = [];
      g.codexNotice = null;
      g.floorEntrySnapshot = null;
      g.floorRetries = 0;
      g.flaskCharge = 50;
      g.flaskCharges = 0;
      g.flaskMaxCharges = 2;
      g.flaskAdrenalineT = 0;
      g.healAltarsUsed = 0;
      g.loreCollectedRun = 0; g.bossDropsClaimed = 0;
      g.skyCoursesCleared = 0; g.stepDustT = 0; g.stairsTraversed = 0;
      g.groundZ = 0; g.airHeight = 0; g.onGround = true; g.camZ = 0; g.blinkSnapAnchorIdx = -1; g.hoverSkyAnchorIdx = -1; g.blinkTz = 0; g.skyChargeT = 0; g.skyGlideGraceT = 0;
      g.parts = []; g.rings = []; g.texts = []; g.ghosts = []; g.shop = [];

      if (instantBoss) {
        g.techs[0] = 1; g.techs[4] = 1; g.techs[8] = 1; g.techs[9] = 1;
        g.equipped[SLOT_ARMOR] = ctx.rollGear(SLOT_ARMOR, MAX_FLOORS, RAR_EPIC);
        g.equipped[SLOT_BOOTS] = ctx.rollGear(SLOT_BOOTS, MAX_FLOORS, RAR_EPIC);
        ctx.recomputeStats(true); g.hp = g.maxHp;
        ctx.generateFloor(MAX_FLOORS, (seed + MAX_FLOORS * 101) >>> 0);
        for (let z = GRID_LAYERS - 1; z >= 0; z -= 1) {
          for (let y = 0; y < GRID_SZ; y += 1) for (let x = 0; x < GRID_SZ; x += 1) {
            if (g.rooms3d[z][y][x].type === ROOM_BOSS) { ctx.enterRoom(x, y, 0, z); ctx.setPhase("playing"); return; }
          }
        }
      }
      const wantPrologue = runOpts.startFloor === 0 || (!runOpts.skipPrologue && !runOpts.skipCutscene && !opts.skipCutscenes && !runOpts.demoLaunch && (g.exploreBoston || !(g.progression && g.progression.prologueDone)));
      if (wantPrologue && typeof ctx.generatePrologueFloor === "function") {
        ctx.generatePrologueFloor((seed + 17) >>> 0);
        ctx.setPhase("playing");
        return;
      }
      ctx.generateFloor(1, (seed + 101) >>> 0);
      if (!runOpts.skipCutscene && !opts.skipCutscenes && !runOpts.demoLaunch) {
        ctx.startCutscene(0, "playing", false);
      } else {
        ctx.setPhase("playing");
        ctx.setBanner(BIOMES[0].fullName, 2.2);
      }
    }

    ctx.startRun = startRun;
  };
});
