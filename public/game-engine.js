(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ArenaForgeEngine = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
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

  function createEngine(opts = {}) {
    const content = opts.content || (typeof window !== "undefined" ? window.ArenaForgeContent : null);
    if (!content) throw new Error("ArenaForgeEngine requires content");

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
    let capturedSfx = [];
    const onSfx = (name) => {
      capturedSfx.push({ t: 0, sfx: name });
      if (capturedSfx.length > 64) capturedSfx.shift();
      rawOnSfx(name);
    };
    const onLoreUnlock = typeof opts.onLoreUnlock === "function" ? opts.onLoreUnlock : () => {};
    const onCutsceneSeen = typeof opts.onCutsceneSeen === "function" ? opts.onCutsceneSeen : () => {};
    const onProgressionChange = typeof opts.onProgressionChange === "function" ? opts.onProgressionChange : () => {};
    let paperMathMod = opts.paperMath || (typeof PaperMotionMath !== "undefined" ? PaperMotionMath : null);
    let paperDirMod = opts.paperDirector || (typeof PaperDirector !== "undefined" ? PaperDirector : null);
    if (!paperMathMod && typeof require === "function") {
      try { paperMathMod = require("./paper-motion/motion-math"); } catch (e) { paperMathMod = null; }
    }
    if (!paperDirMod && typeof require === "function") {
      try { paperDirMod = require("./paper-motion/director"); } catch (e) { paperDirMod = null; }
    }
    const director = (paperDirMod && typeof paperDirMod.createPaperDirector === "function")
      ? paperDirMod.createPaperDirector({ enabled: opts.disableDirector ? false : true })
      : { active: false, state: { active: false, mode: "idle", letterbox: 0, zoom: 1, timeScale: 1, titleCard: null }, triggerBossIntro: () => false, triggerKillCam: () => false, skip: () => false, reset: () => {}, step: () => ({ active: false, mode: "idle", letterbox: 0, zoom: 1, timeScale: 1, titleCard: null }), getSnapshot: () => ({ active: false, mode: "idle", letterbox: 0, zoom: 1, timeScale: 1, titleCard: null }), applyScriptedCues: () => ({}) };
    let nextGearUid = 1;
    let nextToastUid = 1;

    const {
      ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, MAX_FLOORS,
      BAG_SIZE, MAX_SHOPS, MAX_BG_MOTES, MAX_GHOSTS,
      CRATE_GOLD, CRATE_TNT, PROTO_SNARES, PROTO_AEGIS, PROTO_SEISMIC,
      ROOM_EMPTY, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL,
      FLOOR_STORY_CUTSCENES,
      STORY_CUTSCENE_ORDER,
      OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE,
      SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, GEAR_SLOTS,
      CARD_MONSTER, CARD_SPELL, CARD_TRAP, CARDS, FUSIONS, ENEMY_CARDS, STARTER_DECKS,
      RAR_COMMON, RAR_RARE, RAR_EPIC, RAR_MYTHIC,
      HEROES, SIDEARMS, BLINK_BASE_DMG, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES,
      ARMOR_NAMES, BOOTS_NAMES, CHARM_NAMES, TECHS,
      DANGER_HP, DANGER_DMG, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, DX, DY,
      getSeasonInfo, handSizeForDeck, computeComplexityTier, gritNeededForDeck,
      isMechanicUnlocked, getMilestoneForLevel, getNextMilestone,
      createDefaultProgression, rolloverSeasonIfNeeded, uniqueCardIds, clone,
    } = content;

    let rng = makeRng(opts.seed || Date.now());
    let vfxRng = makeRng((((opts.seed || 1337) ^ 0x9e3779b9) >>> 0) || 1);
    const rand = () => rng();
    const randInt = (n) => Math.floor(rand() * n);
    const randf = (a, b) => a + rand() * (b - a);
    const vfxRand = () => vfxRng();
    const vfxRandf = (a, b) => a + vfxRng() * (b - a);

    const g = {
      phase: "title",
      phaseLockMs: 0,
      heroIdx: 0,
      danger: 0,
      controlMode: 0,
      menuSel: 0,
      invSel: 0,
      forgeSel: 0,
      techSel: 0,
      deckSel: 0,
      collectionSel: 0,
      runSeed: 0,
      demoMode: false,
      demoRunIdx: 0,
      demoElapsed: 0,
      demoEndHold: 0,
      demoStuckT: 0,
      demoLastRoomKey: "",
      demoTicks: 0,
      demoReadT: 0,
      demoAimT: 0,
      demoStrafeDir: 1,
      demoStrafeT: 2.2,
      demoMenuState: 0,
      demoMenuT: 0,
      demoMenuSteps: 0,
      demoMenuTarget: 0,
      titleIdleT: 0,
      faceBlend: 1,
      bodyLean: 0,
      squashY: 1,
      capeLagX: 0,
      capeLagY: 0,

      // v14 Story, Cutscenes, Lore Relics & Floor Power-Ups
      loreUnlocked: [],
      cutscenesSeen: [],
      loreTab: -1,
      loreSel: 0,
      cutsceneId: 0,
      cutsceneBeat: 0,
      cutsceneAfterPhase: "playing",
      cutsceneReturnLore: false,
      cutsceneReel: false,
      activeJournalNote: null,
      healAltarsUsed: 0,
      floorPowerups: [],
      bonusBlinkCharges: 0,
      bonusBlinkDmg: 0,
      bonusHp: 0,
      bonusArmor: 0,
      bonusGunDmg: 0,
      bonusCrit: 0,
      bonusSpd: 0,
      bonusJump: 0,
      bonusGlide: 0,
      loreCollectedRun: 0,
      bossDropsClaimed: 0,

      // v11 Yu-Gi-Oh! Room-Loadout Deck Duel & Presets
      activePresetIdx: 0,
      savedPresets: STARTER_DECKS.map((d) => ({ id: d.id, name: d.name, heroId: d.heroId, cardIds: d.cardIds.slice(), isCustom: false }))
        .concat([0, 1, 2, 3].map((i) => ({ id: `custom-${i + 1}`, name: `Custom ${i + 1}`, heroId: "rift-assassin", cardIds: STARTER_DECKS[i].cardIds.slice(), isCustom: true }))),
      activeDeck: [],
      // v12 Weekly Season Deck Growth, Eternal Decks & Progressive Complexity
      progression: createDefaultProgression(),
      deckMode: "season",
      complexityTier: 0,
      unlockLevel: 0,
      runBossUnlockLevel: 0,
      recentUnlock: null,
      pendingBossUnlockDraft: false,
      instantBossMode: false,
      floorSealsRequired: 0,
      floorSealsBroken: 0,
      floorActiveLayers: 1,
      maxFloorDepth: 0,
      forceFullComplexity: false,
      pendingDraft: [],
      draftsRemaining: 0,
      bossesDefeatedRun: 0,
      execStumbleT: 0,
      draftPicked: false,
      roundRecorded: false,
      lastRunRewardText: "",
      roomHand: [],
      roomFusion: -1,
      enemyHand: [],
      duelBannerT: 0,
      trapArmed: false,
      trapCooldown: 0,
      trapFlashT: 0,
      trapFlashText: "",
      summonCd: 1.2,
      golemShieldCd: 0,
      phoenixNovaCd: 2.2,
      roomShieldHp: 0,
      trapMidTriggered: false,
      cardsDrawn: 0,
      fusionsTriggered: 0,
      trapsSprung: 0,
      summonHits: 0,
      enemyCardsFaced: 0,
      presetIdUsed: STARTER_DECKS[0].id,

      floorNum: 1,
      roomX: 3,
      roomY: 3,
      roomZ: 0,
      roomCount: 0,
      rooms: [],
      rooms3d: [],
      floorShopRolled: false,
      bossDefeatedFloor: false,
      stairsTraversed: 0,

      camX: (ROOM_W - VIEW_W) * 0.5,
      camY: (ROOM_H - VIEW_H) * 0.5,

      blinkLvl: 1,
      blinkXp: 0,
      blinkXpNext: 16,
      blinkCharges: 2,
      blinkMaxCharges: 2,
      blinkRechargeT: 0,
      blinkChain: 0,
      blinkChainT: 0,
      flowStacks: 0,
      flowT: 0,
      blinkAiming: false,
      blinkTx: ROOM_W * 0.5,
      blinkTy: ROOM_H * 0.5,
      blinkTz: 0,
      blinkSnapUid: 0,
      blinkSnapAnchorIdx: -1,
      hoverSkyAnchorIdx: -1,
      skyChargeT: 0,
      skyGlideGraceT: 0,
      blinkFlashT: 0,

      qte: { active: false, btn: 0, timer: 0, srcUid: 0 },
      techs: new Array(TECHS.length).fill(0),
      evos: new Array(TECHS.length).fill(0),
      skillPts: 0,
      freeRespecsLeft: 1,
      respecCount: 0,
      sidearmHitCount: 0,
      lastShotT: -10,
      bloodDrops: [],
      bloodPuddles: [],
      evoChoices: [0, 4, 8],
      breathUsedFloor: false,
      turretCd: 0.9,
      maxAirZ: 0,

      habitBlinks: 0,
      habitRanged: 0,
      habitGrounded: 0,
      strategistProto: PROTO_AEGIS,
      strategistProtoT: 7,

      equipped: [null, null, null, null],
      bag: [],
      baseMaxHp: 115,
      baseArmor: 1,
      gunCd: 0,
      gunAim: 0,
      gunMuzzleT: 0,
      gunRecoil: 0,

      motes: [],

      time: 0,
      hitstop: 0,
      shake: 0,
      px: ROOM_W * 0.5,
      py: ROOM_H * 0.5,
      pz: 0,
      groundZ: 0,
      airHeight: 0,
      onGround: true,
      camZ: 0,
      stepDustT: 0,
      skyCoursesCleared: 0,
      pvx: 0,
      pvy: 0,
      pvz: 0,
      pAngle: 0,
      lastSafeX: ROOM_W * 0.5,
      lastSafeY: ROOM_H * 0.5,
      jumpHeld: false,
      gliding: false,
      jumpReq: false,
      coyoteT: 0,
      jumpBufT: 0,
      slashT: 0,
      slashDur: 0.18,
      slashCd: 0,
      slashAng: 0,
      slashDir: 1,
      slashCombo: 0,
      slashComboT: 0,
      slashStyle: "twin-crescent",
      slashFinisher: false,
      slashArcChain: [],
      airJumpsLeft: 0,
      spinT: 0,
      lungeStretch: 0,
      afterimageT: 0,
      stompCd: 0,
      elemCycle: 0,
      hp: 115,
      maxHp: 115,
      armor: 1,
      gold: 20,
      totalGoldEarned: 20,
      score: 0,
      kills: 0,
      combo: 0,
      maxCombo: 0,
      comboT: 0,
      invuln: 0,
      pFlash: 0,
      walkPhase: 0,
      portalCd: 0,
      pFacing: 1,

      doorsTraversed: 0,
      roomsCleared: 0,
      floorsDescended: 0,
      blinkKills: 0,
      blinkChainKills: 0,
      exposedExecutes: 0,
      techUnlocks: 0,
      kothClears: 0,
      beaconClears: 0,
      vipClears: 0,
      surviveClears: 0,
      freeQteBlinks: 0,
      qteCounters: 0,
      jumps: 0,
      shockwavesJumped: 0,
      backstabs: 0,
      plungeCrits: 0,
      groundCampT: 0,
      aerialClashes: 0,
      diveBombsTriggered: 0,
      crystalBounces: 0,
      forgeUpgrades: 0,
      shrinesCleared: 0,
      cratesSmashed: 0,
      tntDetonations: 0,
      treasuresClaimed: 0,
      shopBuys: 0,
      gearDropped: 0,
      gearEquipped: 0,
      gearSalvaged: 0,
      strategistDefeated: false,

      uidSeq: 0,
      crates: [],
      enemies: [],
      projs: [],
      eprojs: [],
      shocks: [],
      parts: [],
      rings: [],
      pickups: [],
      texts: [],
      cores: [],
      ghosts: [],
      shop: [],

      moveX: 0,
      moveY: 0,
      aimX: 0,
      aimY: 0,
      aimActive: false,
      blinkHeld: false,
      prevBlinkHeld: false,
      blinkExecReq: false,
      slashReq: false,
      bannerText: "",
      bannerT: 0,
      scoreSubmitted: false,
    };

    const emptyRoom = (layer) => ({
      exists: false, layer: layer || 0, type: ROOM_EMPTY, cleared: false, visited: false, spawned: false,
      rewardTaken: false, shrineActive: false, healStandT: 0, doors: 0, wavesLeft: 0,
      depth: 0, zone: 0, hasSeal: false, sealBroken: false, isEliteRoom: false,
      objType: OBJ_NONE, objProg: 0, objMax: 100, objDone: false,
      kothX: ROOM_W * 0.5, kothY: ROOM_H * 0.5, kothR: 150, kothShifted: false,
      beacons: [],
      gaps: [], plats: [], pillars: [], pads: [],
      bossDrop: { active: false, claimed: false, x: ROOM_W * 0.38, y: ROOM_H * 0.5, powerupId: 0 },
      portal: { active: false, x: ROOM_W * 0.62, y: ROOM_H * 0.5, targetFloor: 2 },
      lorePuzzle: { active: false, collected: false, x: 1320, y: 285, z: 168, relicId: -1 },
      skyAnchors: [],
      skyCoins: [],
      skyCourseCleared: false,
      stairUp: null,
      stairDown: null,
    });

    function createEmptyGrid(layer) {
      return Array.from({ length: GRID_SZ }, () => Array.from({ length: GRID_SZ }, () => emptyRoom(layer)));
    }

    function createEmptyGrid3d() {
      return Array.from({ length: GRID_LAYERS }, (_, z) => createEmptyGrid(z));
    }

    function curRoom() {
      const layer = g.rooms3d && g.rooms3d[g.roomZ];
      if (layer && layer[g.roomY] && layer[g.roomY][g.roomX]) return layer[g.roomY][g.roomX];
      return (g.rooms[g.roomY] && g.rooms[g.roomY][g.roomX]) || emptyRoom(g.roomZ);
    }

    function setPhase(next) {
      if (g.phase !== next) {
        g.phase = next;
        g.phaseLockMs = 220;
      }
    }

    function setBanner(txt, dur) {
      g.bannerText = String(txt || "");
      g.bannerT = Number(dur) || 1.8;
    }

    const upgMult = (it) => {
      const lvl = (it && it.upgradeLvl) || 0;
      return 1 + lvl * 0.22 + lvl * lvl * 0.04;
    };
    const sumGear = (key, scaleUpg = false) =>
      g.equipped.reduce((acc, it) => acc + (it ? Math.round((it[key] || 0) * (scaleUpg ? upgMult(it) : 1)) : 0), 0);
    const sumGearArmor = () => {
      const raw = g.equipped.reduce((acc, it) => acc + (it ? (it.armorBonus || 0) + Math.floor((it.upgradeLvl || 0) / 2) : 0), 0);
      return (g.heroIdx === 1 && hasHeroTrait()) ? Math.round(raw * 1.25) : raw;
    };
    const TECH_TUNING = content.TECH_TUNING || {
      shadowReachRange: 80,
      shadowReachExecPct: 20,
      shadowReachFlowPct: 8,
      mastery3Mult: 1.20,
      mastery4Mult: 1.45,
      respecGoldCost: 25,
      hybridAerialExecBonus: 0.25,
      hybridShockDropDmg: 24,
      hybridShieldSlayerGain: 12,
    };
    const getBranchCount = (br) => {
      const base = br * 4;
      return (g.techs[base] ? 1 : 0) + (g.techs[base + 1] ? 1 : 0) + (g.techs[base + 2] ? 1 : 0) + (g.techs[base + 3] ? 1 : 0);
    };
    const getTotalTechs = () => g.techs.reduce((a, b) => a + (b ? 1 : 0), 0);
    const getBranchMasteryMult = (br) => {
      const cnt = getBranchCount(br);
      if (cnt >= 4) return TECH_TUNING.mastery4Mult;
      if (cnt >= 3) return TECH_TUNING.mastery3Mult;
      return 1.0;
    };
    const HYBRID_COMBOS = content.HYBRID_COMBOS || [];
    const hasHybridCombo = (idx) => {
      const hc = HYBRID_COMBOS[idx];
      if (!hc || !Array.isArray(hc.branches)) return false;
      return getBranchCount(hc.branches[0]) >= 2 && getBranchCount(hc.branches[1]) >= 2;
    };
    const getActiveHybridCombos = () => HYBRID_COMBOS.filter((_, idx) => hasHybridCombo(idx)).map((hc) => hc.name);
    const getMaxFlowStacks = () => ((g.techs[2] || hasFusion(0)) ? 8 : 5);
    const getCryoSourceCount = () =>
      (currentGunId() === 0 ? 1 : 0) + (hasRoomCard(1) ? 1 : 0) + (hasRoomCard(7) ? 1 : 0) + (hasRoomCard(13) ? 1 : 0) + (hasFusion(1) ? 1 : 0);
    const getSolarSourceCount = () =>
      (currentGunId() === 3 ? 1 : 0) + (hasRoomCard(5) ? 1 : 0) + (hasRoomCard(11) ? 1 : 0) + (hasRoomCard(17) ? 1 : 0) + (hasFusion(5) ? 1 : 0);
    const sumGearCrit = () => {
      const flowCritPerStack = (g.techs[2] || hasFusion(0)) ? 7 : 4;
      return Math.min(85, 5 + g.flowStacks * flowCritPerStack + (g.bonusCrit || 0) + g.equipped.reduce((acc, it) => acc + (it ? (it.critPct || 0) + (it.upgradeLvl || 0) : 0), 0));
    };
    const sumGearBlinkCdPct = () => Math.min(48, sumGear("blinkCdPct"));
    const sumGearLifesteal = () => sumGear("lifesteal");
    const currentGunId = () => (g.equipped[SLOT_SIDEARM] ? g.equipped[SLOT_SIDEARM].gunId % 4 : 0);
    const hasPhantomFlow = () => Boolean(g.techs[0] || g.techs[2] || hasFusion(0));
    const hasSafeBouncePerk = () => Boolean(g.techs[1] || hasFusion(0));
    const hasAegisThorns = () => Boolean(g.armor >= 6 || hasFusion(4) || g.techs[9]);
    const hasDominoSynergy = () => Boolean(g.techs[6] || currentGunId() === 1 || hasFusion(3));
    const getActiveSynergies = () => {
      const list = [];
      if (hasFusion(1) || getCryoSourceCount() >= 2) list.push("CRYO SHATTER");
      if (hasDominoSynergy()) list.push("DOMINO SLAM");
      if (hasFusion(2) || (currentGunId() === 2 && (hasRoomCard(2) || g.techs[10]))) list.push("TESLA CHAIN");
      if (g.techs[2] || g.techs[3] || hasFusion(0)) list.push("REAPER FLOW");
      if (hasAegisThorns()) list.push("AEGIS THORNS");
      if (hasFusion(5) || getSolarSourceCount() >= 2) list.push("SOLAR FLARE");
      for (let br = 0; br < 3; br += 1) {
        const cnt = getBranchCount(br);
        if (cnt >= 4) list.push(br === 0 ? "PHANTOM M4" : (br === 1 ? "SKY M4" : "TACTIC M4"));
      }
      return list;
    };

    function hasRoomCard(cardId) { return g.roomHand.includes(cardId); }
    function hasEnemyCard(cardId) { return g.enemyHand.includes(cardId); }
    function hasFusion(fid) { return g.roomFusion === fid; }

    function selectPreset(idx) {
      if (idx < 0 || idx >= g.savedPresets.length) return false;
      g.activePresetIdx = idx;
      const pr = g.savedPresets[idx];
      g.activeDeck = pr.cardIds.slice(0, 9);
      g.presetIdUsed = pr.id;
      const hIdx = HEROES.findIndex((h) => h.id === pr.heroId);
      if (hIdx >= 0) g.heroIdx = hIdx;
      return true;
    }

    function getEffectiveUnlockLevel() {
      if (g.forceFullComplexity || g.deckMode === "eternal" || g.danger >= 1 || g.demoMode) return 9;
      return clamp(Math.max(g.progression.highestBossCleared || 0, g.runBossUnlockLevel || 0), 0, 9);
    }

    function hasMechanic(id) {
      if (typeof isMechanicUnlocked !== "function") return true;
      return isMechanicUnlocked(getEffectiveUnlockLevel(), id);
    }

    function hasHeroTrait() {
      if (g.forceFullComplexity || g.deckMode === "eternal" || g.danger >= 1 || g.demoMode) return true;
      if (g.progression && g.progression.weeklyResetUnlocks === false) return true;
      return getEffectiveUnlockLevel() >= 1;
    }

    function setWeeklyResetUnlocks(enabled) {
      g.progression.weeklyResetUnlocks = Boolean(enabled);
      syncComplexityTier();
      notifyProgression();
      return g.progression.weeklyResetUnlocks;
    }

    function resetSeasonLoopNow() {
      g.progression.seasonRuns = 0;
      g.progression.seasonGrit = 0;
      g.progression.seasonBossesSlain = 0;
      g.progression.seasonDeck = [];
      g.progression.seasonPool = [];
      g.progression.highestBossCleared = 0;
      g.runBossUnlockLevel = 0;
      if (g.deckMode === "season") g.activeDeck = [];
      syncComplexityTier();
      notifyProgression();
      return clone(g.progression);
    }

    function syncComplexityTier() {
      g.unlockLevel = getEffectiveUnlockLevel();
      g.complexityTier = computeComplexityTier({
        mode: g.deckMode,
        seasonRuns: g.progression.seasonRuns,
        deckLen: g.activeDeck.length,
        floorNum: g.floorNum,
        danger: g.danger,
        unlockLevel: g.unlockLevel,
        forceFull: g.forceFullComplexity,
      });
      return g.complexityTier;
    }

    function notifyProgression() {
      onProgressionChange(clone(g.progression));
    }

    function setProgression(rawProg, nowDate) {
      const rolled = rolloverSeasonIfNeeded(rawProg, nowDate);
      g.progression = rolled.progression;
      g.deckMode = g.progression.activeMode === "eternal" ? "eternal" : "season";
      if (g.deckMode === "season") {
        g.activeDeck = g.progression.seasonDeck.slice(0, 9);
      } else {
        const ed = g.progression.eternalDecks[g.progression.activeEternalIdx] || g.progression.eternalDecks[0];
        g.activeDeck = ed ? ed.cardIds.slice(0, 9) : [];
      }
      g.forceFullComplexity = false;
      syncComplexityTier();
      return { progression: clone(g.progression), rolledOver: rolled.rolledOver };
    }

    function getProgression() {
      return clone(g.progression);
    }

    function setDeckMode(mode) {
      const next = mode === "eternal" ? "eternal" : "season";
      g.deckMode = next;
      g.progression.activeMode = next;
      if (next === "season") {
        g.activeDeck = g.progression.seasonDeck.slice(0, 9);
        g.presetIdUsed = "season-" + g.progression.seasonId;
      } else {
        const ed = g.progression.eternalDecks[g.progression.activeEternalIdx] || g.progression.eternalDecks[0];
        g.activeDeck = ed ? ed.cardIds.slice(0, 9) : [];
        g.presetIdUsed = ed ? ed.id : "eternal-1";
      }
      g.forceFullComplexity = false;
      syncComplexityTier();
      notifyProgression();
      return next;
    }

    function selectEternalDeck(idx) {
      const clampedIdx = clamp(Math.floor(idx || 0), 0, 3);
      g.progression.activeEternalIdx = clampedIdx;
      const ed = g.progression.eternalDecks[clampedIdx] || g.progression.eternalDecks[0];
      if (g.deckMode === "eternal" && ed) {
        g.activeDeck = ed.cardIds.slice(0, 9);
        g.presetIdUsed = ed.id;
        const hIdx = HEROES.findIndex((h) => h.id === ed.heroId);
        if (hIdx >= 0) g.heroIdx = hIdx;
      }
      syncComplexityTier();
      notifyProgression();
      return ed ? clone(ed) : null;
    }

    function saveEternalDeck(slotIdx, name, cardIds) {
      const targetIdx = clamp(Math.floor(slotIdx || 0), 0, 3);
      const srcCards = Array.isArray(cardIds) ? cardIds : g.activeDeck;
      const clean = srcCards
        .map((v) => Math.round(Number(v)))
        .filter((v) => isFinite(v) && v >= 0 && v < CARDS.length)
        .slice(0, 9);
      const saved = {
        id: "eternal-" + String(targetIdx + 1),
        name: String(name || ("Eternal " + String(targetIdx + 1))).slice(0, 32),
        heroId: HEROES[g.heroIdx].id,
        cardIds: clean,
      };
      g.progression.eternalDecks[targetIdx] = saved;
      g.progression.eternalUnlocked = uniqueCardIds([].concat(g.progression.eternalUnlocked, clean));
      g.progression.activeEternalIdx = targetIdx;
      notifyProgression();
      return clone(saved);
    }

    function promoteSeasonToEternal(slotIdx, customName) {
      const targetIdx = clamp(Math.floor(slotIdx !== undefined ? slotIdx : g.progression.activeEternalIdx), 0, 3);
      const src = g.progression.seasonDeck.slice(0, 9);
      if (src.length === 0) return null;
      const nm = customName || (g.progression.seasonId + " " + HEROES[g.heroIdx].name.split(" ")[0]);
      const saved = saveEternalDeck(targetIdx, nm, src);
      setBanner("PROMOTED TO ETERNAL: " + saved.name.toUpperCase(), 2.2);
      return saved;
    }

    function generateDraftChoices(count) {
      const need = count || 3;
      const season = getSeasonInfo();
      const feat = season.featuredTags || [0, 1];
      const deckCounts = [0, 0, 0];
      for (let i = 0; i < g.progression.seasonDeck.length; i += 1) {
        const d = CARDS[g.progression.seasonDeck[i]];
        if (d) deckCounts[d.type] += 1;
      }
      // Prefer underrepresented card type (Monster/Spell/Trap) first for smooth synergy curve
      const pool = [];
      for (let cid = 0; cid < CARDS.length; cid += 1) {
        const c = CARDS[cid];
        const isFeatured = feat.indexOf(c.tag) >= 0;
        const alreadyInPool = g.progression.seasonPool.indexOf(cid) >= 0;
        const typeNeed = Math.max(0, 3 - deckCounts[c.type]);
        const weight = (isFeatured ? 3.2 : 1.0) + (alreadyInPool ? 0.2 : 1.8) + typeNeed * 0.9;
        pool.push({ cid, score: weight * (0.65 + rand() * 0.7) });
      }
      pool.sort((a, b) => b.score - a.score);
      const picked = [];
      const seenType = {};
      // Try to offer 3 distinct card types when possible
      for (let i = 0; i < pool.length && picked.length < need; i += 1) {
        const c = CARDS[pool[i].cid];
        if (!seenType[c.type]) {
          seenType[c.type] = true;
          picked.push(pool[i].cid);
        }
      }
      for (let i = 0; i < pool.length && picked.length < need; i += 1) {
        if (picked.indexOf(pool[i].cid) < 0) picked.push(pool[i].cid);
      }
      return picked;
    }

    function pickDraftCard(cardId) {
      const cid = Math.round(Number(cardId));
      if (!isFinite(cid) || cid < 0 || cid >= CARDS.length) return false;
      g.progression.seasonPool = uniqueCardIds([].concat(g.progression.seasonPool, [cid]));
      g.progression.eternalUnlocked = uniqueCardIds([].concat(g.progression.eternalUnlocked, [cid]));
      if (g.progression.seasonDeck.length < 9) {
        g.progression.seasonDeck.push(cid);
      } else {
        const slot = clamp(g.deckSel, 0, 8);
        g.progression.seasonDeck[slot] = cid;
      }
      if (g.deckMode === "season") {
        g.activeDeck = g.progression.seasonDeck.slice(0, 9);
      }
      g.draftsRemaining = Math.max(0, (g.draftsRemaining || 1) - 1);
      const prevTier = g.complexityTier;
      const newTier = syncComplexityTier();
      const cName = CARDS[cid] ? CARDS[cid].name : "Card";
      const stageMsg = newTier > prevTier ? (" · STAGE " + String(newTier) + " UNLOCKED!") : "";
      if (g.draftsRemaining > 0) {
        g.pendingDraft = generateDraftChoices(3);
        g.draftPicked = false;
        g.lastRunRewardText = "DRAFTED " + cName.toUpperCase() + "! PICK NEXT CARD (" + String(g.draftsRemaining) + " LEFT)" + stageMsg;
      } else {
        g.pendingDraft = [];
        g.draftPicked = true;
        g.lastRunRewardText = "DRAFTED " + cName.toUpperCase() + " (" + String(g.progression.seasonDeck.length) + "/9)" + stageMsg;
      }
      setBanner(g.lastRunRewardText, 2.4);
      onSfx("levelUp");
      notifyProgression();
      return true;
    }

    function pickBossDraftCard(cardId) {
      const ok = pickDraftCard(cardId);
      if (!ok) return false;
      g.pendingBossUnlockDraft = false;
      g.pendingDraft = [];
      g.draftsRemaining = 0;
      g.draftPicked = false;
      setPhase("playing");
      setBanner("DECK READY! CARD ADDED FOR FLOOR " + String(Math.min(MAX_FLOORS, g.floorNum + 1)) + "!", 2.8);
      return true;
    }

    function recordRoundEnded(won) {
      if (g.demoMode || g.roundRecorded) return false;
      g.roundRecorded = true;
      g.progression.totalRuns += 1;
      const ec = BAL.cardEconomy || {
        gritByDeckSize: [2, 3, 3, 4, 4, 4, 5, 5, 5],
        minRoomsForGrit: 1,
        minKillsForGrit: 3,
        bossDraftReward: 1,
        maxDraftsPerRun: 2,
      };
      if (g.deckMode === "season") {
        g.progression.seasonRuns += 1;
        if (!hasMechanic("deck")) {
          g.draftsRemaining = 0;
          g.pendingDraft = [];
          g.draftPicked = false;
          const nextMs = typeof getNextMilestone === "function" ? getNextMilestone(getEffectiveUnlockLevel()) : null;
          if (nextMs) {
            g.lastRunRewardText = "NEXT UNLOCK: BEAT FLOOR " + String(nextMs.bossFloor) + " BOSS → " + nextMs.name.toUpperCase() + "!";
          } else {
            g.lastRunRewardText = won ? "ASCENT COMPLETE!" : "PUSH DEEPER TO UNLOCK NEW MECHANICS!";
          }
          syncComplexityTier();
          notifyProgression();
          return true;
        }
        const bossDrafts = Math.min(ec.maxDraftsPerRun, (g.bossesDefeatedRun || 0) * ec.bossDraftReward);
        const meaningfulRun = g.roomsCleared >= ec.minRoomsForGrit || g.kills >= ec.minKillsForGrit;
        const need = typeof gritNeededForDeck === "function"
          ? gritNeededForDeck(g.progression.seasonDeck.length)
          : ec.gritByDeckSize[clamp(g.progression.seasonDeck.length, 0, ec.gritByDeckSize.length - 1)];
        let gritDrafts = 0;
        if (bossDrafts === 0 && !won && meaningfulRun) {
          g.progression.seasonGrit = (g.progression.seasonGrit || 0) + 1;
          if (g.progression.seasonGrit >= need) {
            g.progression.seasonGrit -= need;
            gritDrafts = 1;
          }
        }
        const totalDrafts = Math.min(ec.maxDraftsPerRun, bossDrafts + gritDrafts);
        g.draftsRemaining = totalDrafts;
        if (totalDrafts > 0) {
          g.pendingDraft = generateDraftChoices(3);
          g.draftPicked = false;
          if (bossDrafts > 0) {
            g.lastRunRewardText = "BOSS SLAIN! DRAFT " + String(totalDrafts) + " SEASON CARD" + (totalDrafts > 1 ? "S" : "");
          } else {
            g.lastRunRewardText = "GRIT FULL! DRAFT 1 SEASON CARD";
          }
        } else {
          g.pendingDraft = [];
          g.draftPicked = false;
          if (!meaningfulRun) {
            g.lastRunRewardText = "NO GRIT EARNED — CLEAR 1 ROOM OR BEAT A BOSS TO EARN CARDS";
          } else {
            g.lastRunRewardText = "GRIT " + String(g.progression.seasonGrit || 0) + "/" + String(need) + " LOSSES TO NEXT CARD DRAFT (OR BEAT ANY BOSS!)";
          }
        }
      } else {
        g.draftsRemaining = 0;
        g.pendingDraft = [];
        g.draftPicked = false;
        g.lastRunRewardText = won ? "ETERNAL VICTORY!" : "ETERNAL RUN COMPLETE";
      }
      syncComplexityTier();
      notifyProgression();
      return true;
    }

    function setDeckCard(slotIdx, cardId) {
      if (slotIdx < 0 || slotIdx >= 9 || cardId < 0 || cardId >= CARDS.length) return false;
      if (g.deckMode === "season" && !g.forceFullComplexity) {
        if (slotIdx < g.progression.seasonDeck.length) {
          g.progression.seasonDeck[slotIdx] = cardId;
        } else {
          return false;
        }
        g.activeDeck = g.progression.seasonDeck.slice(0, 9);
        notifyProgression();
        return true;
      }
      g.activeDeck[slotIdx] = cardId;
      if (g.deckMode === "eternal") {
        const ed = g.progression.eternalDecks[g.progression.activeEternalIdx];
        if (ed) {
          ed.cardIds = g.activeDeck.slice(0, 9);
          notifyProgression();
        }
      }
      return true;
    }

    function saveCustomPreset(slotIdx, name) {
      const targetIdx = 4 + clamp(slotIdx, 0, 3);
      const id = `custom-${targetIdx - 3}`;
      g.savedPresets[targetIdx] = {
        id,
        name: String(name || `Custom ${targetIdx - 3}`).slice(0, 32),
        heroId: HEROES[g.heroIdx].id,
        cardIds: g.activeDeck.slice(0, 9),
        isCustom: true,
      };
      g.activePresetIdx = targetIdx;
      g.presetIdUsed = id;
      return g.savedPresets[targetIdx];
    }

    function drawRoomHand() {
      const deck = g.activeDeck.slice(0, 9);
      const handLimit = hasMechanic("deck") ? handSizeForDeck(deck) : 0;
      if (handLimit <= 0) {
        g.roomHand = [];
        g.roomFusion = -1;
        g.enemyHand = [];
        g.duelBannerT = 0;
        g.trapArmed = false;
        g.trapCooldown = 0;
        g.roomShieldHp = 0;
        recomputeStats(false);
        return;
      }
      const byType = [[], [], []];
      for (const cid of deck) {
        const def = CARDS[cid];
        if (def) byType[def.type].push(cid);
      }
      const hand = [];
      const usedIdx = new Set();
      for (let t = 0; t < 3 && hand.length < handLimit; t += 1) {
        if (byType[t].length > 0) {
          const pick = byType[t][randInt(byType[t].length)];
          hand.push(pick);
          const di = deck.indexOf(pick);
          if (di >= 0) usedIdx.add(di);
        }
      }
      const rest = deck.filter((_, i) => !usedIdx.has(i));
      while (hand.length < handLimit && rest.length > 0) {
        const ri = randInt(rest.length);
        hand.push(rest.splice(ri, 1)[0]);
      }
      g.roomHand = hand;

      // Detect Fusion: active when hand has >= 2 cards (2+ matching tags, or 3 distinct types -> Trinity)
      const tagCnt = [0, 0, 0, 0, 0, 0];
      const typesSeen = new Set();
      for (const cid of hand) {
        const def = CARDS[cid];
        if (!def) continue;
        tagCnt[def.tag] += 1;
        typesSeen.add(def.type);
      }
      g.roomFusion = -1;
      if (hand.length >= 2 && hasMechanic("qteFusion")) {
        for (let tg = 0; tg < 6; tg += 1) {
          if (tagCnt[tg] >= 2) { g.roomFusion = tg; break; }
        }
        if (g.roomFusion < 0 && typesSeen.size >= 3 && hasMechanic("shrineDuel")) g.roomFusion = 6;
      }

      // Opponent Duel Cards unlock at Full Duelist (Floor 6 Boss)!
      const ePool = [0, 1, 2, 3, 4, 5];
      const eNeed = !hasMechanic("shrineDuel") ? 0 : (g.floorNum >= 4 ? 2 : 1);
      const eHand = [];
      for (let k = 0; k < eNeed; k += 1) {
        const pi = randInt(ePool.length);
        eHand.push(ePool.splice(pi, 1)[0]);
      }
      g.enemyHand = eHand;

      // Immediate room-entry buffs from drawn Cards & Fusions
      g.trapArmed = true;
      g.trapCooldown = 0;
      g.trapMidTriggered = false;
      g.duelBannerT = 2.2;
      g.summonCd = 0.8;
      g.golemShieldCd = 0;
      g.phoenixNovaCd = 1.8;
      g.roomShieldHp = (hasRoomCard(10) ? 28 : 0) + (hasFusion(4) ? 20 : 0);
      if (hasRoomCard(11)) { g.flowStacks = Math.max(g.flowStacks, 2); g.flowT = 6.0; }
      syncBlinkCaps();
      if (hasRoomCard(6)) g.blinkCharges = g.blinkMaxCharges;
      recomputeStats(hasRoomCard(4));

      g.cardsDrawn += hand.length;
      g.enemyCardsFaced += eHand.length;
      if (g.roomFusion >= 0) g.fusionsTriggered += 1;
    }

    function applyStaticStack(e, stacksToAdd, allowDischarge) {
      if (!e || e.hp <= 0 || e.spawnT > 0) return;
      e.shockStacks = Math.min(6, (e.shockStacks || 0) + stacksToAdd);
      if (allowDischarge && e.shockStacks >= 3) {
        triggerTeslaChain(e);
      }
    }

    function applyBurnStack(e, stacksToAdd) {
      if (!e || e.hp <= 0 || e.spawnT > 0) return;
      e.burnStacks = Math.min(6, (e.burnStacks || 0) + stacksToAdd);
      e.burnT = 4.5;
    }

    function triggerTeslaChain(origin) {
      if (!origin) return 0;
      const stacks = origin.shockStacks || 0;
      if (stacks < 3) return 0;
      origin.shockStacks = 0;
      const floorScale = 1 + (g.floorNum - 1) * 0.24;
      const elemMult = (g.heroIdx === 3 && hasHeroTrait()) ? 1.20 : 1.0;
      const chainDmg = Math.round(34 * stacks * floorScale * getBranchMasteryMult(2) * elemMult);
      spawnRing(origin.x, origin.y, 175, "#38bdf8", 0.34);
      spawnText(origin.x, origin.y - origin.radius - 32, `TESLA CHAIN! ${chainDmg}`, "#67e8f9");
      onSfx("railgun");
      let chained = 0;
      for (const o of g.enemies.slice()) {
        if (!o || o.hp <= 0 || o.spawnT > 0) continue;
        if (o === origin || (chained < 4 && Math.hypot(o.x - origin.x, o.y - origin.y) < 260)) {
          o.exposedT = 4.0;
          if (o !== origin) chained += 1;
          damageEnemy(o, chainDmg, 110, Math.atan2(o.y - origin.y, o.x - origin.x), o === origin ? "TESLA!" : "ARC!", false, origin.x, origin.y, false, false);
        }
      }
      return chainDmg;
    }

    function triggerAegisThorns(srcX, srcY) {
      if (!hasAegisThorns()) return 0;
      const floorScale = 1 + (g.floorNum - 1) * 0.20;
      const thornDmg = Math.round((g.armor * 10 + g.roomShieldHp * 1.4) * floorScale * getBranchMasteryMult(2));
      if (thornDmg <= 0) return 0;
      spawnRing(srcX, srcY, 210, "#cbd5e1", 0.36);
      spawnText(srcX, srcY - g.pz - 56, `AEGIS THORNS! ${thornDmg}`, "#e2e8f0");
      if (g.blinkCharges < g.blinkMaxCharges) g.blinkCharges += 1;
      for (const e of g.enemies.slice()) {
        if (!e || e.hp <= 0 || e.spawnT > 0) continue;
        if (Math.hypot(e.x - srcX, e.y - srcY) < 210 + e.radius) {
          e.exposedT = 4.0;
          damageEnemy(e, thornDmg, 280, Math.atan2(e.y - srcY, e.x - srcX), "THORNS!", false, srcX, srcY, false, false);
        }
      }
      return thornDmg;
    }

    function triggerSolarFlare(origin) {
      if (!origin) return 0;
      const stacks = origin.burnStacks || 0;
      if (stacks <= 0) return 0;
      origin.burnStacks = 0;
      origin.burnT = 0;
      const floorScale = 1 + (g.floorNum - 1) * 0.25;
      const elemMult = (g.heroIdx === 3 && hasHeroTrait()) ? 1.20 : 1.0;
      const flareDmg = Math.round(36 * stacks * floorScale * elemMult);
      spawnRing(origin.x, origin.y, 170, "#facc15", 0.38);
      spawnText(origin.x, origin.y - origin.radius - 36, `SOLAR FLARE! ${flareDmg}`, "#facc15");
      onSfx("explosion");
      for (const o of g.enemies.slice()) {
        if (!o || o.hp <= 0 || o.spawnT > 0) continue;
        if (Math.hypot(o.x - origin.x, o.y - origin.y) < 170 + o.radius) {
          o.exposedT = 4.0;
          if (o !== origin) applyBurnStack(o, 1);
          damageEnemy(o, flareDmg, 240, Math.atan2(o.y - origin.y, o.x - origin.x), "FLARE!", false, origin.x, origin.y, false, false);
        }
      }
      return flareDmg;
    }

    function triggerRoomTrap(reason, targetEnemy = null) {
      if (!g.trapArmed) return false;
      const trapId = g.roomHand.find((cid) => CARDS[cid] && CARDS[cid].type === CARD_TRAP);
      if (trapId === undefined) return false;
      g.trapArmed = false;
      g.trapCooldown = 8.0;
      g.trapsSprung += 1;
      const tdef = CARDS[trapId];
      const tagFusionBonus = hasFusion(tdef.tag) ? 1.65 : 1.0;
      const floorScale = 1 + (g.floorNum - 1) * 0.20;
      const trapMult = tagFusionBonus * floorScale;
      g.trapFlashT = 1.8;
      g.trapFlashText = `TRAP SPRUNG: ${tdef.name.toUpperCase()}!`;
      spawnRing(g.px, g.py, 210, "#e879f9", 0.45);
      onSfx("crit");

      if (trapId === 12) {
        for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 220) {
          e.exposedT = 4.0;
          damageEnemy(e, Math.round(48 * trapMult), 260, Math.atan2(e.y - g.py, e.x - g.px), "AMBUSH!", false, g.px, g.py, false, false);
        }
      } else if (trapId === 13) {
        for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 220) {
          e.slowT = 3.5; e.stunT = Math.max(e.stunT, 1.2); e.exposedT = 4.0;
          damageEnemy(e, Math.round(35 * trapMult), 160, Math.atan2(e.y - g.py, e.x - g.px), "SNARED!", false, g.px, g.py, false, false);
        }
      } else if (trapId === 14) {
        g.eprojs = [];
        for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 260) {
          e.exposedT = 4.0;
          damageEnemy(e, Math.round(44 * trapMult), 420, Math.atan2(e.y - g.py, e.x - g.px), "MIRROR!", false, g.px, g.py, false, false);
        }
      } else if (trapId === 15) {
        for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 220) {
          e.exposedT = 4.0;
          damageEnemy(e, Math.round(42 * trapMult), 380, Math.atan2(e.y - g.py, e.x - g.px), "UPDRAFT!", false, g.px, g.py, true, false);
        }
      } else if (trapId === 16) {
        g.roomShieldHp += 25;
        for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 210) {
          e.stunT = Math.max(e.stunT, 1.5); e.exposedT = 4.0;
        }
        if (hasAegisThorns()) triggerAegisThorns(g.px, g.py);
      } else if (trapId === 17) {
        for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 320) {
          e.exposedT = 4.0;
          applyBurnStack(e, 2);
          damageEnemy(e, Math.round(65 * trapMult), 380, Math.atan2(e.y - g.py, e.x - g.px), "SOLAR NOVA!", false, g.px, g.py, true, false);
        }
      }
      if (targetEnemy && targetEnemy.hp > 0) targetEnemy.exposedT = 4.0;
      void reason;
      return true;
    }

    function recomputeStats(grantHpGain) {
      let newMax = g.baseMaxHp + (g.bonusHp || 0) + sumGear("hpBonus", true) + (g.techs[9] ? 28 : 0) + (hasRoomCard(4) ? 20 : 0);
      if (newMax < 50) newMax = 50;
      const oldMax = g.maxHp;
      g.maxHp = newMax;
      if (grantHpGain && newMax > oldMax) g.hp = Math.min(g.maxHp, g.hp + (newMax - oldMax));
      if (g.hp > g.maxHp) g.hp = g.maxHp;
      g.armor = g.baseArmor + (g.bonusArmor || 0) + sumGearArmor() + (g.techs[9] ? 3 : 0) + (hasRoomCard(4) ? 2 : 0) + (hasRoomCard(10) ? 2 : 0) + (hasFusion(4) ? 3 : 0);
    }

    const getBlinkRange = () => (315 + (g.blinkLvl - 1) * 40 + sumGear("blinkRange", true) + (g.techs[0] ? TECH_TUNING.shadowReachRange : 0) + (hasRoomCard(6) ? 90 : 0)) * (hasEnemyCard(3) ? 0.82 : 1.0) * (g.skyChargeT > 0 ? 1.45 : 1.0);
    const getBlinkDmg = () => {
      const idx = clamp(g.blinkLvl - 1, 0, BLINK_BASE_DMG.length - 1);
      return (BLINK_BASE_DMG[idx] + (g.bonusBlinkDmg || 0)) * (1 + sumGear("dmgPct", true) / 100) * (hasFusion(6) ? 1.15 : 1.0) * getBranchMasteryMult(0);
    };
    const BAL = content.BALANCE_PARAMS || {
      floorHpBase: 1.24,
      floorDmgBase: 1.13,
      execBaseMult: 2.15,
      blinkBaseCd: 1.60,
      roomClearHeal: 12,
      execKillHeal: 4,
      enemyBase: {
        swarmer: { hp: 66, dmg: 10 },
        brute: { hp: 148, dmg: 15 },
        charger: { hp: 98, dmg: 13 },
        sniper: { hp: 76, dmg: 11 },
        skyStriker: { hp: 70, dmg: 17, cruiseZ: 124 },
        diveHawk: { hp: 102, dmg: 22, cruiseZ: 148 },
        bossBase: 440,
        bossStep: 135,
        bossDmg: 16,
        finalBossHp: 3400,
        finalBossDmg: 22,
      },
    };
    const getExecMult = () => {
      const flowBonus = hasPhantomFlow() ? (g.flowStacks * (TECH_TUNING.shadowReachFlowPct / 100)) : 0;
      const bonus = (g.techs[0] ? (TECH_TUNING.shadowReachExecPct / 100) : 0) + (hasRoomCard(11) ? 0.22 : 0) + (hasFusion(0) ? 0.35 : 0) + flowBonus;
      return BAL.execBaseMult * (1 + bonus);
    };
    const isEnemyExecReady = (e) => hasMechanic("blink") && Boolean(e && e.hp > 0 && e.spawnT <= 0 && e.hp <= getExpectedBlinkDmg(e));
    const isFlyerAttacking = (e) => Boolean(e && e.isFlying && (e.flyState === "dash_windup" || e.flyState === "dashing" || e.flyState === "dive_windup" || e.flyState === "diving"));
    const spawnBloodBurst = (x, y, count, speed, baseZ = 0) => {
      const colors = ["#dc2626", "#ef4444", "#991b1b", "#f43f5e"];
      for (let i = 0; i < count; i += 1) {
        if (g.bloodDrops.length >= 70) g.bloodDrops.shift();
        const a = randf(0, PI * 2);
        const s = randf(speed * 0.25, speed);
        g.bloodDrops.push({
          x: x + randf(-10, 10),
          y: y + randf(-8, 8),
          z: Math.max(0, baseZ) + randf(16, 40),
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s * 0.55,
          vz: randf(40, 150),
          size: randf(2.6, 5.2),
          color: colors[i % colors.length],
          life: randf(0.45, 0.85),
        });
      }
      for (let p = 0; p < Math.min(2, Math.ceil(count / 7)); p += 1) {
        if (g.bloodPuddles.length >= 40) g.bloodPuddles.shift();
        g.bloodPuddles.push({
          x: x + randf(-16, 16),
          y: y + randf(-6, 14),
          rx: randf(11, 20),
          ry: randf(4.5, 8.5),
          life: 6.5,
          maxLife: 6.5,
        });
      }
    };
    const getGoldFindPct = () => sumGear("goldPct") + ((g.heroIdx === 3 && hasHeroTrait()) ? 15 : 0) + (hasMechanic("apexCharge") ? 15 : 0);
    const getExpectedBlinkDmg = (e) => {
      const wasStun = e && e.stunT > 0.46;
      const wasPlunge = (g.airHeight != null ? g.airHeight : Math.max(0, g.pz - (g.groundZ || 0))) >= 34;
      const isClash = isFlyerAttacking(e);
      const isExposed = (e && e.exposedT > 0) || isClash;
      let d = getBlinkDmg() * (isExposed ? getExecMult() : 1.0) * (wasStun ? 1.28 : 1.0) * (isClash ? 1.25 : 1.0);
      if (wasPlunge && g.techs[7]) d *= 1.35;
      if (wasPlunge && hasFusion(3)) d *= 1.45;
      if (e && e.slowT > 0 && hasFusion(1)) d *= 1.45;
      else if (e && e.slowT > 0 && getCryoSourceCount() >= 1) d *= 1.22;
      if (e && e.hasShield && e.shieldBrokenT <= 0 && !wasPlunge && !isExposed) d *= 0.65;
      else if (e && isExposed) d *= 1.15;
      if (e && e.kind === 10 && g.cores.some((c) => c.hp > 0)) d *= 0.35;
      return d;
    };
    const getBlinkRechargeDur = () => Math.max(0.55, (BAL.blinkBaseCd - (g.blinkLvl - 1) * 0.12) * (1 - sumGearBlinkCdPct() / 100) * (g.techs[2] ? 0.8 : 1) * (hasRoomCard(6) ? 0.75 : 1) * (hasFusion(6) ? 0.85 : 1));
    const getMoveSpeed = () => {
      const fireBoost = (g.heroIdx === 2 && hasHeroTrait() && (g.time - (g.lastShotT || -10)) < 0.7) ? 1.10 : 1.0;
      return (HEROES[g.heroIdx].speed + (g.bonusSpd || 0)) * (1 + sumGear("spdPct") / 100) * (1 + g.flowStacks * 0.05) * fireBoost;
    };
    const getGlideMult = () => 1.38 * (1 + (g.bonusGlide || 0)) * (g.techs[4] ? 1.25 : 1.0) * (hasRoomCard(9) ? 1.25 : 1.0);
    const getSidearmDmg = () => {
      const sd = SIDEARMS[currentGunId()];
      const eq = g.equipped[SLOT_SIDEARM];
      return (sd.dmg + (g.bonusGunDmg || 0)) * (1 + ((eq && eq.rarity) || 0) * 0.25) * upgMult(eq) * (1 + sumGear("dmgPct", true) / 100) * (g.techs[8] ? 1.35 : 1) * (hasRoomCard(8) ? 1.30 : 1) * (hasFusion(2) ? 1.25 : 1) * (hasFusion(6) ? 1.15 : 1) * getBranchMasteryMult(2);
    };
    const getHeroKit = () => HEROES[g.heroIdx] || HEROES[0];
    const getSlashDmg = () => {
      const eq = g.equipped[SLOT_SIDEARM];
      const hk = getHeroKit();
      const kitMult = (hk && hk.attackKit && typeof hk.attackKit.dmgMult === "number") ? hk.attackKit.dmgMult : 1.0;
      const flatBonus = (g.bonusGunDmg || 0) * 0.85;
      return ((g.techs[6] ? 34 : 24) + flatBonus) * kitMult * (1 + ((eq && eq.rarity) || 0) * 0.16) * upgMult(eq) * (1 + sumGear("dmgPct", true) / 100) * (hasFusion(6) ? 1.15 : 1) * (g.techs[6] ? getBranchMasteryMult(1) : 1.0);
    };
    const getSlashCooldown = () => {
      const eq = g.equipped[SLOT_SIDEARM];
      const hk = getHeroKit();
      const baseCd = (hk && hk.attackKit && typeof hk.attackKit.cd === "number") ? hk.attackKit.cd : 0.26;
      const rarPct = ((eq && eq.rarity) || 0) * 4;
      const upgPct = ((eq && eq.upgradeLvl) || 0) * 3;
      const gearPct = sumGear("swingSpdPct", false);
      const pwPct = g.bonusSwingSpdPct || 0;
      const totalPct = Math.min(48, rarPct + upgPct + gearPct + pwPct);
      return Math.max(0.13, baseCd / (1 + totalPct / 100));
    };
    const getSlashReach = () => {
      const eq = g.equipped[SLOT_SIDEARM];
      const hk = getHeroKit();
      const baseRange = (hk && hk.attackKit && typeof hk.attackKit.range === "number") ? hk.attackKit.range : 118;
      const rarBonus = ((eq && eq.rarity) || 0) * 6;
      const upgBonus = ((eq && eq.upgradeLvl) || 0) * 5;
      const gearBonus = sumGear("slashReachBonus", false);
      const pwBonus = g.bonusSlashReach || 0;
      const totalBonus = Math.min(54, rarBonus + upgBonus + gearBonus + pwBonus);
      return Math.round(baseRange + totalBonus);
    };
    const getDrPct = () => Math.round((1 - 100 / (100 + g.armor * 9)) * 100);
    const forgeCostFor = (it) => (!it || !it.valid || it.upgradeLvl >= 5 ? 0 : 35 + it.upgradeLvl * 25);

    function formatGearDiffParts(it, eq) {
      const parts = [];
      if (!it) return parts;
      const cur = eq || { dmgPct: 0, swingSpdPct: 0, slashReachBonus: 0, hpBonus: 0, armorBonus: 0, critPct: 0, spdPct: 0, blinkRange: 0, blinkCdPct: 0, lifesteal: 0, goldPct: 0 };
      const addDiff = (label, a, b, suffix) => {
        const d = Math.round((a || 0) - (b || 0));
        if (d !== 0) parts.push((d > 0 ? "+" : "") + d + (suffix || "") + " " + label);
      };
      addDiff("DMG%", it.dmgPct, cur.dmgPct, "%");
      addDiff("SWING%", it.swingSpdPct, cur.swingSpdPct, "%");
      addDiff("REACH", it.slashReachBonus, cur.slashReachBonus, "px");
      addDiff("HP", it.hpBonus, cur.hpBonus, "");
      addDiff("ARM", it.armorBonus, cur.armorBonus, "");
      addDiff("CRIT%", it.critPct, cur.critPct, "%");
      addDiff("SPD%", it.spdPct, cur.spdPct, "%");
      addDiff("BLK RNG", it.blinkRange, cur.blinkRange, "px");
      addDiff("BLK CD-", it.blinkCdPct, cur.blinkCdPct, "%");
      addDiff("LEECH%", it.lifesteal, cur.lifesteal, "%");
      return parts;
    }

    function pushRewardToast(info) {
      if (!g.rewardToasts) g.rewardToasts = [];
      const toast = {
        id: nextToastUid++,
        kind: info.kind || "loot",
        title: String(info.title || "REWARD"),
        subtitle: String(info.subtitle || ""),
        stats: Array.isArray(info.stats) ? info.stats.slice(0, 4) : [],
        rarity: typeof info.rarity === "number" ? info.rarity : 0,
        isUpgrade: Boolean(info.isUpgrade),
        powerDelta: typeof info.powerDelta === "number" ? info.powerDelta : 0,
        bagItemUid: info.bagItemUid || 0,
        color: info.color || "#38bdf8",
        life: typeof info.life === "number" ? info.life : 5.0,
        maxLife: typeof info.life === "number" ? info.life : 5.0,
      };
      g.rewardToasts.unshift(toast);
      if (g.rewardToasts.length > 4) g.rewardToasts.length = 4;
      return toast;
    }

    function dismissRewardToast(toastId) {
      if (!g.rewardToasts) return false;
      const before = g.rewardToasts.length;
      g.rewardToasts = g.rewardToasts.filter((t) => t.id !== toastId);
      return g.rewardToasts.length !== before;
    }

    function previewForgeUpgrade(slot) {
      if (slot < 0 || slot >= GEAR_SLOTS) return null;
      const it = g.equipped[slot];
      if (!it || !it.valid) return null;
      const cost = forgeCostFor(it);
      const maxed = it.upgradeLvl >= 5;
      const prevLvl = it.upgradeLvl;
      const prevDmg = Math.round(getSlashDmg());
      const prevSpd = Number((1 / getSlashCooldown()).toFixed(1));
      const prevReach = getSlashReach();
      const prevHp = Math.round(g.maxHp);
      const prevArm = g.armor;
      const prevBlkDmg = Math.round(getBlinkDmg());
      const prevBlkRng = Math.round(getBlinkRange());
      const prevScore = it.score;
      const afterScore = maxed ? prevScore : (Math.round(it.score * 1.15) + 6);
      const gains = [];
      let before = {};
      let after = {};
      if (!maxed) {
        it.upgradeLvl = prevLvl + 1;
        const nextDmg = Math.round(getSlashDmg());
        const nextSpd = Number((1 / getSlashCooldown()).toFixed(1));
        const nextReach = getSlashReach();
        recomputeStats(false);
        const nextHp = Math.round(g.maxHp);
        const nextArm = g.armor;
        const nextBlkDmg = Math.round(getBlinkDmg());
        const nextBlkRng = Math.round(getBlinkRange());
        it.upgradeLvl = prevLvl;
        recomputeStats(false);
        before = { lvl: prevLvl, score: prevScore, slashDmg: prevDmg, swingRate: prevSpd, reach: prevReach, maxHp: prevHp, armor: prevArm, blinkDmg: prevBlkDmg, blinkRange: prevBlkRng };
        after = { lvl: prevLvl + 1, score: afterScore, slashDmg: nextDmg, swingRate: nextSpd, reach: nextReach, maxHp: nextHp, armor: nextArm, blinkDmg: nextBlkDmg, blinkRange: nextBlkRng };
        if (nextDmg !== prevDmg) gains.push("DMG " + prevDmg + "→" + nextDmg);
        if (nextSpd !== prevSpd) gains.push("SPD " + prevSpd + "→" + nextSpd + "/s");
        if (nextReach !== prevReach) gains.push("REACH " + prevReach + "→" + nextReach + "px");
        if (nextHp !== prevHp) gains.push("HP " + prevHp + "→" + nextHp);
        if (nextArm !== prevArm) gains.push("ARM " + prevArm + "→" + nextArm);
        if (nextBlkDmg !== prevBlkDmg) gains.push("BLK " + prevBlkDmg + "→" + nextBlkDmg);
        if (nextBlkRng !== prevBlkRng) gains.push("RNG " + prevBlkRng + "→" + nextBlkRng + "px");
        if (!gains.length) gains.push("PWR " + prevScore + "→" + afterScore);
      } else {
        before = { lvl: prevLvl, score: prevScore, slashDmg: prevDmg, swingRate: prevSpd, reach: prevReach };
        after = before;
      }
      return { cost, maxed, before, after, gains };
    }

    function forgeUpgradeEquipped(slot) {
      if (slot < 0 || slot >= GEAR_SLOTS) return false;
      const it = g.equipped[slot];
      const cost = forgeCostFor(it);
      if (!cost) return false;
      if (g.gold < cost) {
        setBanner("NOT ENOUGH GOLD", 1.2);
        onSfx("hurt");
        return false;
      }
      const pv = previewForgeUpgrade(slot);
      g.gold -= cost;
      it.upgradeLvl += 1;
      it.score = Math.round(it.score * 1.15) + 6;
      g.forgeUpgrades += 1;
      recomputeStats(slot === SLOT_ARMOR);
      pushRewardToast({
        kind: "forge",
        title: "FORGED: " + it.name + " +" + it.upgradeLvl,
        subtitle: SLOT_NAMES[slot],
        stats: pv && pv.gains ? pv.gains : ["PWR +" + (it.score - (pv ? pv.before.score : 0))],
        rarity: it.rarity,
        isUpgrade: true,
        color: "#f97316",
      });
      setBanner(`FORGED: ${it.name} +${it.upgradeLvl}!`, 1.8);
      onSfx("levelUp");
      return true;
    }

    function rollGear(slot, floorNum, minRarity) {
      const sl = (slot >= 0 && slot < GEAR_SLOTS) ? slot : randInt(GEAR_SLOTS);
      const rroll = randInt(100);
      let rar = rroll < 3 + floorNum * 5 ? RAR_MYTHIC : (rroll < 16 + floorNum * 9 ? RAR_EPIC : (rroll < 52 ? RAR_RARE : RAR_COMMON));
      if (rar < minRarity) rar = minRarity;
      if (rar > RAR_MYTHIC) rar = RAR_MYTHIC;
      const mult = rar + 1;
      const dmgRanges = [[3, 5], [9, 13], [17, 23], [28, 36]];
      const dLo = dmgRanges[rar][0], dHi = dmgRanges[rar][1];
      const rollDmg = () => dLo + randInt(dHi - dLo + 1);
      const it = {
        uid: nextGearUid++,
        valid: true, slot: sl, rarity: rar, upgradeLvl: 0, gunId: 0,
        hpBonus: 0, armorBonus: 0, dmgPct: 0, critPct: 0,
        swingSpdPct: 0, slashReachBonus: 0,
        blinkRange: 0, blinkCdPct: 0, spdPct: 0, lifesteal: 0, goldPct: 0,
        score: 0, salvageVal: 4 + rar * 3, name: "",
      };
      if (sl === SLOT_SIDEARM) {
        it.gunId = randInt(4);
        it.dmgPct = rollDmg();
        it.critPct = rar === 0 ? 1 : (rar * 3);
        it.swingSpdPct = rar * 4 + randInt(3);
        it.slashReachBonus = rar * 5 + (rar >= 2 ? 4 : 0);
        it.name = SIDEARMS[it.gunId].name;
      } else if (sl === SLOT_ARMOR) {
        it.hpBonus = (rar === 0 ? 6 : 8 * mult) + floorNum * 2 + randInt(5);
        it.armorBonus = rar === 0 ? 1 : (rar + (randInt(100) < 40 ? 1 : 0));
        it.spdPct = rar >= 2 ? 4 * (rar - 1) : 0;
        it.name = ARMOR_NAMES[rar];
      } else if (sl === SLOT_BOOTS) {
        it.blinkRange = 14 * mult + floorNum * 6;
        it.blinkCdPct = rar === 0 ? 3 : 5 * mult;
        it.spdPct = rar === 0 ? 3 : 4 * mult;
        it.name = BOOTS_NAMES[rar];
      } else {
        it.critPct = rar === 0 ? 2 : 5 * mult;
        it.dmgPct = rollDmg();
        it.lifesteal = rar >= 1 ? 2 * rar : 0;
        it.goldPct = rar >= 2 ? 8 * rar : 4;
        it.name = CHARM_NAMES[rar];
      }
      it.score = Math.round(
        it.hpBonus + it.armorBonus * 12 + it.dmgPct * 3 + it.critPct * 3 +
        it.swingSpdPct * 2.5 + it.slashReachBonus * 1.4 +
        it.blinkRange / 3 + it.blinkCdPct * 4 + it.spdPct * 2 + it.lifesteal * 5 +
        (sl === SLOT_SIDEARM ? it.gunId * 8 : 0)
      );
      return it;
    }

    function makeStarterGear(slot, gunId) {
      const nm = slot === SLOT_SIDEARM ? SIDEARMS[gunId].name : (slot === SLOT_ARMOR ? "Worn Cloak" : (slot === SLOT_BOOTS ? "Worn Boots" : "Dull Charm"));
      return {
        uid: nextGearUid++,
        valid: true, slot, rarity: RAR_COMMON, upgradeLvl: 0, gunId: slot === SLOT_SIDEARM ? gunId : 0,
        hpBonus: 0, armorBonus: 0, dmgPct: 0, critPct: 0,
        swingSpdPct: 0, slashReachBonus: 0,
        blinkRange: 0, blinkCdPct: 0, spdPct: 0, lifesteal: 0, goldPct: 0,
        score: 5, salvageVal: 4, name: nm,
      };
    }

    function addGearToBag(it) {
      g.gearDropped += 1;
      if (!it.uid) it.uid = nextGearUid++;
      const eq = g.equipped[it.slot];
      const delta = it.score - (eq ? eq.score : 0);
      const stats = formatGearDiffParts(it, null);
      if (g.bag.length < BAG_SIZE) {
        g.bag.push(it);
        pushRewardToast({
          kind: "loot",
          title: it.name,
          subtitle: RARITY_NAMES[it.rarity] + " " + SLOT_NAMES[it.slot],
          stats: stats.length ? stats : ["PWR " + it.score],
          rarity: it.rarity,
          isUpgrade: delta > 0,
          powerDelta: delta,
          bagItemUid: it.uid,
          color: RARITY_COLORS[it.rarity] || "#38bdf8",
        });
      } else {
        g.gold += it.salvageVal;
        g.totalGoldEarned += it.salvageVal;
        pushRewardToast({
          kind: "salvage",
          title: "AUTO-SALVAGED +" + it.salvageVal + "G",
          subtitle: "BAG FULL (" + it.name + ")",
          stats: ["+" + it.salvageVal + " GOLD"],
          rarity: it.rarity,
          color: "#facc15",
          life: 3.4,
        });
      }
    }

    function equipBagItemByUid(uid) {
      if (!uid || !g.bag) return false;
      const idx = g.bag.findIndex((x) => x && x.uid === uid);
      if (idx < 0) return false;
      const ok = equipBagItem(idx);
      if (ok && g.rewardToasts) {
        g.rewardToasts = g.rewardToasts.filter((t) => t.bagItemUid !== uid);
      }
      return ok;
    }

    function equipBagItem(bagIdx) {
      if (bagIdx < 0 || bagIdx >= g.bag.length) return false;
      const picked = g.bag[bagIdx];
      if (!picked || !picked.valid) return false;
      const prev = g.equipped[picked.slot];
      g.equipped[picked.slot] = picked;
      if (prev && prev.valid) g.bag[bagIdx] = prev;
      else {
        g.bag.splice(bagIdx, 1);
        if (g.invSel >= g.bag.length && g.invSel > 0) g.invSel -= 1;
      }
      g.gearEquipped += 1;
      recomputeStats(false);
      onSfx("shopBuy");
      return true;
    }

    function salvageBagItem(bagIdx) {
      if (bagIdx < 0 || bagIdx >= g.bag.length) return 0;
      const val = g.bag[bagIdx].salvageVal;
      g.gold += val;
      g.totalGoldEarned += val;
      g.gearSalvaged += 1;
      g.bag.splice(bagIdx, 1);
      if (g.invSel >= g.bag.length && g.invSel > 0) g.invSel -= 1;
      onSfx("scrap");
      return val;
    }

    /* 2.5D Elevation & Pillar Collision */
    function supportPlatformAt(rm, x, y, curZ) {
      let best = null;
      if (!rm || !rm.plats) return null;
      for (let i = 0; i < rm.plats.length; i += 1) {
        const pl = rm.plats[i];
        if (x >= pl.x - 6 && x <= pl.x + pl.w + 6 && y >= pl.y - 6 && y <= pl.y + pl.h + 6 && curZ >= pl.z - 18) {
          if (!best || pl.z > best.z) best = pl;
        }
      }
      return best;
    }

    function groundZAt(rm, x, y, curZ) {
      const pl = supportPlatformAt(rm, x, y, curZ);
      return pl ? pl.z : 0;
    }

    function resolvePillarPush(rm, obj, rad) {
      for (const pl of rm.pillars) {
        const cx = clamp(obj.x, pl.x, pl.x + pl.w);
        const cy = clamp(obj.y, pl.y, pl.y + pl.h);
        const dx = obj.x - cx;
        const dy = obj.y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 < rad * rad) {
          if (d2 < 0.01) {
            const dl = Math.abs(obj.x - pl.x), dr = Math.abs(pl.x + pl.w - obj.x);
            const dt = Math.abs(obj.y - pl.y), db = Math.abs(pl.y + pl.h - obj.y);
            const m = Math.min(dl, dr, dt, db);
            if (m === dl) obj.x = pl.x - rad;
            else if (m === dr) obj.x = pl.x + pl.w + rad;
            else if (m === dt) obj.y = pl.y - rad;
            else obj.y = pl.y + pl.h + rad;
          } else {
            const d = Math.sqrt(d2);
            obj.x = cx + (dx / d) * rad;
            obj.y = cy + (dy / d) * rad;
          }
        }
      }
    }

    function resolvePlatformWalls(rm, obj, z, rad) {
      for (const pl of rm.plats) {
        if (pl.floating) continue;
        if (z + 20 >= pl.z) continue;
        const cx = clamp(obj.x, pl.x, pl.x + pl.w);
        const cy = clamp(obj.y, pl.y, pl.y + pl.h);
        const dx = obj.x - cx;
        const dy = obj.y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 < rad * rad) {
          if (d2 < 0.01) {
            const dl = Math.abs(obj.x - pl.x), dr = Math.abs(pl.x + pl.w - obj.x);
            const dt = Math.abs(obj.y - pl.y), db = Math.abs(pl.y + pl.h - obj.y);
            const m = Math.min(dl, dr, dt, db);
            if (m === dl) obj.x = pl.x - rad;
            else if (m === dr) obj.x = pl.x + pl.w + rad;
            else if (m === dt) obj.y = pl.y - rad;
            else obj.y = pl.y + pl.h + rad;
          } else {
            const d = Math.sqrt(d2);
            obj.x = cx + (dx / d) * rad;
            obj.y = cy + (dy / d) * rad;
          }
        }
      }
    }

    const pointInPillar = (rm, x, y, pad) =>
      rm.pillars.some((pl) => x > pl.x - pad && x < pl.x + pl.w + pad && y > pl.y - pad && y < pl.y + pl.h + pad);

    function navBfsDir(wantPortalOnly = false) {
      const sx = g.roomX, sy = g.roomY, sz = g.roomZ || 0;
      const grid3d = g.rooms3d && g.rooms3d.length === GRID_LAYERS ? g.rooms3d : [g.rooms];
      const maxL = grid3d.length;
      const vis = Array.from({ length: maxL }, () => Array.from({ length: GRID_SZ }, () => new Array(GRID_SZ).fill(false)));
      vis[sz][sy][sx] = true;
      const q = [];
      const cur = grid3d[sz] && grid3d[sz][sy] && grid3d[sz][sy][sx];
      if (!cur) return -1;
      for (let d = 0; d < 4; d += 1) {
        if (!(cur.doors & (1 << d))) continue;
        const nx = sx + DX[d], ny = sy + DY[d];
        if (nx < 0 || nx >= GRID_SZ || ny < 0 || ny >= GRID_SZ || !grid3d[sz][ny][nx].exists) continue;
        vis[sz][ny][nx] = true;
        q.push({ x: nx, y: ny, z: sz, first: d });
      }
      if ((cur.doors & DOOR_UP) && sz + 1 < maxL && grid3d[sz + 1][sy][sx].exists) {
        vis[sz + 1][sy][sx] = true;
        q.push({ x: sx, y: sy, z: sz + 1, first: 4 });
      }
      if ((cur.doors & DOOR_DOWN) && sz - 1 >= 0 && grid3d[sz - 1][sy][sx].exists) {
        vis[sz - 1][sy][sx] = true;
        q.push({ x: sx, y: sy, z: sz - 1, first: 5 });
      }
      let fbBoss = -1, fbSeal = -1, fbAny = -1;
      const needSeals = (g.floorSealsBroken || 0) < (g.floorSealsRequired || 0);
      while (q.length > 0) {
        const { x, y, z, first } = q.shift();
        const rm = grid3d[z][y][x];
        if (rm.type === ROOM_BOSS && rm.cleared && g.floorNum < MAX_FLOORS) return first;
        if (!wantPortalOnly) {
          if (needSeals && rm.hasSeal && !rm.sealBroken) { if (fbSeal < 0) fbSeal = first; }
          if (rm.type === ROOM_BOSS && !rm.cleared && !needSeals) { if (fbBoss < 0) fbBoss = first; }
          if (!needSeals && rm.type === ROOM_TREASURE && !rm.rewardTaken) return first;
          if (!needSeals && rm.type === ROOM_COMBAT && !rm.cleared) return first;
          if (!rm.visited && fbAny < 0) fbAny = first;
        }
        for (let d = 0; d < 4; d += 1) {
          if (!(rm.doors & (1 << d))) continue;
          const nx = x + DX[d], ny = y + DY[d];
          if (nx < 0 || nx >= GRID_SZ || ny < 0 || ny >= GRID_SZ || !grid3d[z][ny][nx].exists || vis[z][ny][nx]) continue;
          vis[z][ny][nx] = true;
          q.push({ x: nx, y: ny, z, first });
        }
        if ((rm.doors & DOOR_UP) && z + 1 < maxL && grid3d[z + 1][y][x].exists && !vis[z + 1][y][x]) {
          vis[z + 1][y][x] = true;
          q.push({ x, y, z: z + 1, first });
        }
        if ((rm.doors & DOOR_DOWN) && z - 1 >= 0 && grid3d[z - 1][y][x].exists && !vis[z - 1][y][x]) {
          vis[z - 1][y][x] = true;
          q.push({ x, y, z: z - 1, first });
        }
      }
      if (fbSeal >= 0) return fbSeal;
      return fbBoss >= 0 ? fbBoss : fbAny;
    }

    function makePlat(x, y, w, h, z, extra) {
      const base = {
        x, y, w, h, z,
        baseX: x, baseY: y, baseZ: z,
        floating: false, thick: 26,
        moveAxis: null, moveAmp: 0, moveSpeed: 0, movePhase: 0,
        dx: 0, dy: 0, dz: 0,
        label: "",
      };
      if (extra) {
        for (const k in extra) {
          if (Object.prototype.hasOwnProperty.call(extra, k)) base[k] = extra[k];
        }
      }
      return base;
    }

    function makePad(x, y, z, r, power) {
      return { x, y, z: z || 0, r: r || 38, power: power || 690, bounceT: 0 };
    }

    function addCoinArc(rm, x0, y0, z0, x1, y1, z1, count, peakBoost) {
      const n = Math.max(1, count || 3);
      const peak = peakBoost || 52;
      for (let i = 0; i < n; i += 1) {
        const t = n === 1 ? 0.5 : (i + 1) / (n + 1);
        const arc = 4 * t * (1 - t) * peak;
        rm.skyCoins.push({
          x: x0 + (x1 - x0) * t,
          y: y0 + (y1 - y0) * t,
          z: z0 + (z1 - z0) * t + arc,
          taken: false,
          val: 3,
        });
      }
    }

    function decorateRoom3d(rm, floorNum, variant, customSeed) {
      rm.gaps = []; rm.plats = []; rm.pillars = []; rm.pads = [];
      rm.skyAnchors = []; rm.skyCoins = []; rm.skyCourseCleared = false;
      rm.stairUp = null; rm.stairDown = null;
      rm.lorePuzzle = { active: false, collected: false, x: 1320, y: 285, z: 168, relicId: -1 };

      // Room-local deterministic PRNG (never mutates main floor rng!)
      const rawSeed = typeof customSeed === "number"
        ? (customSeed >>> 0)
        : ((((g.runSeed || 1337) * 2654435761) ^ ((floorNum + 3) * 1597334677) ^ (((variant || 0) + 11) * 3812015801) ^ (((rm.layer || 0) + 5) * 974634777) ^ (((rm.type || 1) + 7) * 2246822519)) >>> 0) || 17;
      const rr = makeRng(rawSeed);
      const rf = (a, b) => a + rr() * (b - a);
      const ri = (n) => Math.floor(rr() * n);
      const pick = (arr) => arr[ri(arr.length)];
      const chance = (p) => rr() < p;

      const MIN_X = WALL_T + 84;
      const MAX_X = ROOM_W - WALL_T - 84;
      const MIN_Y = WALL_T + 84;
      const MAX_Y = ROOM_H - WALL_T - 84;

      const clampBox = (x, y, w, h) => ({
        x: clamp(Math.round(x), MIN_X, MAX_X - w),
        y: clamp(Math.round(y), MIN_Y, MAX_Y - h),
        w: Math.round(w),
        h: Math.round(h),
      });

      const solidBoxes = () => rm.plats.filter((p) => !p.floating).concat(rm.pillars);

      const blockedByDoorOrCenter = (x, y, w, h, keepCenter) => {
        const x1 = x + w, y1 = y + h;
        // Doorway corridors: N/S center lane and W/E center lane
        if (x < ROOM_W * 0.5 + 190 && x1 > ROOM_W * 0.5 - 190 && (y < WALL_T + 150 || y1 > ROOM_H - WALL_T - 150)) return true;
        if (y < ROOM_H * 0.5 + 165 && y1 > ROOM_H * 0.5 - 165 && (x < WALL_T + 160 || x1 > ROOM_W - WALL_T - 160)) return true;
        if (keepCenter) {
          const cx = x + w * 0.5, cy = y + h * 0.5;
          if (Math.abs(cx - ROOM_W * 0.5) < (w * 0.5 + 195) && Math.abs(cy - ROOM_H * 0.5) < (h * 0.5 + 145)) return true;
        }
        return false;
      };

      const overlapsBoxes = (x, y, w, h, boxes, pad) => {
        const p = pad == null ? 44 : pad;
        for (let i = 0; i < boxes.length; i += 1) {
          const b = boxes[i];
          if (x - p < b.x + b.w && x + w + p > b.x && y - p < b.y + b.h && y + h + p > b.y) return true;
        }
        return false;
      };

      const addAnchorSafe = (x, y, z, nextX, nextY, nextZ, minDist) => {
        const ax = Math.round(clamp(x, MIN_X + 20, MAX_X - 20));
        const ay = Math.round(clamp(y, MIN_Y + 20, MAX_Y - 20));
        const az = Math.round(clamp(z, 108, 266));
        const md = minDist == null ? 185 : minDist;
        for (let i = 0; i < rm.skyAnchors.length; i += 1) {
          if (Math.hypot(rm.skyAnchors[i].x - ax, rm.skyAnchors[i].y - ay) < md) return false;
        }
        rm.skyAnchors.push({
          x: ax, y: ay, z: az, r: 34, cooldown: 0,
          nextX: Math.round(clamp(nextX != null ? nextX : ax, MIN_X, MAX_X)),
          nextY: Math.round(clamp(nextY != null ? nextY : ay, MIN_Y, MAX_Y)),
          nextZ: Math.round(clamp(nextZ != null ? nextZ : az, 0, 276)),
        });
        return true;
      };

      const addRandomPillars = (targetCount, keepCenter) => {
        let added = 0;
        for (let attempt = 0; attempt < 90 && added < targetCount; attempt += 1) {
          const pw = Math.round(rf(64, 86));
          const ph = Math.round(rf(64, 86));
          const px = Math.round(rf(MIN_X + 70, MAX_X - pw - 70));
          const py = Math.round(rf(MIN_Y + 60, MAX_Y - ph - 60));
          if (blockedByDoorOrCenter(px, py, pw, ph, keepCenter)) continue;
          if (overlapsBoxes(px, py, pw, ph, solidBoxes(), 64)) continue;
          // Also keep pillar away from StairUp/StairDown edges
          rm.pillars.push({ x: px, y: py, w: pw, h: ph, height: Math.round(rf(104, 132)) });
          added += 1;
        }
      };

      const findOpenFloorSpot = (prefX, prefY, r, keepCenter) => {
        const candidates = [[prefX, prefY]];
        for (let i = 0; i < 40; i += 1) {
          candidates.push([rf(MIN_X + 80, MAX_X - 80), rf(MIN_Y + 80, MAX_Y - 80)]);
        }
        for (let i = 0; i < candidates.length; i += 1) {
          const [cx, cy] = candidates[i];
          const x = cx - r, y = cy - r, s = r * 2;
          if (x < MIN_X || y < MIN_Y || x + s > MAX_X || y + s > MAX_Y) continue;
          if (blockedByDoorOrCenter(x, y, s, s, keepCenter)) continue;
          if (overlapsBoxes(x, y, s, s, solidBoxes(), 42)) continue;
          return { x: Math.round(cx), y: Math.round(cy) };
        }
        return { x: Math.round(clamp(prefX, MIN_X + 40, MAX_X - 40)), y: Math.round(clamp(prefY, MIN_Y + 40, MAX_Y - 40)) };
      };

      const buildSteppedCourse = (archetype, optsC) => {
        const optionsC = optsC || {};
        const flipX = typeof optionsC.flipX === "boolean" ? optionsC.flipX : chance(0.5);
        const zLevels = [
          Math.round(rf(58, 68)),
          Math.round(rf(128, 142)),
          Math.round(rf(194, 210)),
          Math.round(rf(254, 270)),
        ];
        const tierCount = optionsC.tiers || 4;
        let pts;
        if (archetype === "SOUTH_TERRACE") {
          const baseY = ROOM_H - 285;
          pts = [
            [330 + rf(-45, 45), baseY + rf(-55, 25)],
            [700 + rf(-55, 55), baseY + rf(-85, 15)],
            [1110 + rf(-55, 55), baseY + rf(-75, 20)],
            [1510 + rf(-65, 50), baseY + rf(-60, 20)],
          ];
        } else if (archetype === "DIAGONAL_NW_SE") {
          pts = [
            [320 + rf(-40, 50), 260 + rf(-30, 55)],
            [740 + rf(-60, 60), 420 + rf(-55, 55)],
            [1160 + rf(-60, 60), 615 + rf(-55, 55)],
            [1560 + rf(-70, 50), 795 + rf(-55, 35)],
          ];
        } else if (archetype === "DIAGONAL_NE_SW") {
          pts = [
            [1560 + rf(-50, 45), 260 + rf(-30, 55)],
            [1150 + rf(-60, 60), 430 + rf(-55, 55)],
            [740 + rf(-60, 60), 625 + rf(-55, 55)],
            [350 + rf(-40, 60), 805 + rf(-55, 35)],
          ];
        } else if (archetype === "CENTER_TOWER") {
          const sideY = rf(255, 340);
          pts = [
            [340 + rf(-45, 50), sideY + (chance(0.5) ? 0 : 410)],
            [680 + rf(-50, 50), 420 + rf(-70, 70)],
            [1020 + rf(-85, 85), 425 + rf(-80, 75)],
            [1020 + rf(-95, 95), 270 + rf(-40, 55)],
          ];
        } else if (archetype === "PERIMETER_GALLERY") {
          const rightSide = flipX;
          const xEdge = rightSide ? (ROOM_W - 350) : 330;
          const xTurn = rightSide ? 1180 : 860;
          const xEnd = rightSide ? 760 : 1280;
          pts = [
            [xEdge + rf(-35, 35), 760 + rf(-55, 40)],
            [xEdge + rf(-40, 40), 445 + rf(-55, 55)],
            [xTurn + rf(-60, 60), 255 + rf(-35, 45)],
            [xEnd + rf(-70, 70), 245 + rf(-35, 45)],
          ];
        } else {
          // NORTH_ARC
          pts = [
            [340 + rf(-45, 45), 255 + rf(-35, 45)],
            [725 + rf(-55, 55), 255 + rf(-35, 55)],
            [1125 + rf(-55, 55), 250 + rf(-35, 55)],
            [1515 + rf(-65, 55), 250 + rf(-35, 50)],
          ];
        }
        if (flipX && archetype !== "DIAGONAL_NW_SE" && archetype !== "DIAGONAL_NE_SW" && archetype !== "PERIMETER_GALLERY") {
          pts = pts.map(([px, py]) => [ROOM_W - px, py]);
        }

        const tiers = [];
        for (let i = 0; i < tierCount; i += 1) {
          const isSolid = i === 0;
          const w = Math.round(isSolid ? rf(230, 290) : (i === tierCount - 1 ? rf(240, 300) : rf(205, 255)));
          const h = Math.round(isSolid ? rf(125, 160) : (i === tierCount - 1 ? rf(122, 154) : rf(104, 130)));
          let box = clampBox(pts[i][0] - w * 0.5, pts[i][1] - h * 0.5, w, h);
          if (isSolid && blockedByDoorOrCenter(box.x, box.y, box.w, box.h, true)) {
            box.x = box.x + box.w * 0.5 < ROOM_W * 0.5 ? MIN_X + 40 : MAX_X - box.w - 40;
            box.y = box.y + box.h * 0.5 < ROOM_H * 0.5 ? MIN_Y + 40 : MAX_Y - box.h - 40;
          }
          const extra = {
            floating: !isSolid,
            thick: i === tierCount - 1 ? 28 : 26,
            label: isSolid ? "" : (i === tierCount - 1 ? (optionsC.summitLabel || "SKY DECK") : "SKY STEP"),
          };
          const mustMoveX = Boolean(optionsC.requireMoveX && i === 2);
          const mustStatic = Boolean(optionsC.requireStaticFloat && i === 1);
          if (!isSolid && !mustStatic && (mustMoveX || (i < tierCount - 1 && chance(0.55)))) {
            const rollAxis = mustMoveX ? "x" : pick(["x", "x", "y", "z"]);
            if (rollAxis === "x") {
              const roomLeft = box.x - MIN_X;
              const roomRight = MAX_X - (box.x + box.w);
              const maxAmp = Math.min(62, Math.floor(Math.min(roomLeft, roomRight) - 16));
              if (maxAmp >= 24) {
                extra.moveAxis = "x";
                extra.moveAmp = Math.round(rf(24, maxAmp));
                extra.moveSpeed = Number(rf(1.15, 1.65).toFixed(2));
                extra.movePhase = mustMoveX ? 0 : Number(rf(0, 6.28).toFixed(2));
                extra.label = "2D BRIDGE";
              }
            } else if (rollAxis === "y") {
              const roomUp = box.y - MIN_Y;
              const roomDown = MAX_Y - (box.y + box.h);
              const maxAmp = Math.min(54, Math.floor(Math.min(roomUp, roomDown) - 16));
              if (maxAmp >= 22) {
                extra.moveAxis = "y";
                extra.moveAmp = Math.round(rf(22, maxAmp));
                extra.moveSpeed = Number(rf(1.1, 1.55).toFixed(2));
                extra.movePhase = Number(rf(0, 6.28).toFixed(2));
                extra.label = "SHUTTLE";
              }
            } else {
              extra.moveAxis = "z";
              extra.moveAmp = Math.round(rf(18, 28));
              extra.moveSpeed = Number(rf(1.15, 1.5).toFixed(2));
              extra.movePhase = Number(rf(0, 6.28).toFixed(2));
              extra.label = "ELEVATOR";
            }
          }
          const plat = makePlat(box.x, box.y, box.w, box.h, zLevels[i], extra);
          rm.plats.push(plat);
          tiers.push(plat);
        }

        // Ground spring pad beside Tier 0 bastion (facing away from wall)
        const p0 = tiers[0];
        const p0cx = p0.x + p0.w * 0.5, p0cy = p0.y + p0.h * 0.5;
        const padX = p0cx < ROOM_W * 0.5 ? Math.max(MIN_X + 10, p0.x - 52) : Math.min(MAX_X - 10, p0.x + p0.w + 52);
        rm.pads.push(makePad(Math.round(padX), Math.round(p0cy), 0, 38, 690));

        if (optionsC.elevatedPad && tiers.length >= 2) {
          rm.pads.push(makePad(Math.round(p0.x + p0.w - 44), Math.round(p0cy), p0.z, 34, 650));
        }

        // Bridge Jump Crystals & Golden Sky-Coin Arcs between consecutive tiers
        for (let i = 0; i < tiers.length - 1; i += 1) {
          const a = tiers[i], b = tiers[i + 1];
          const ax = a.x + a.w * 0.5, ay = a.y + a.h * 0.5;
          const bx = b.x + b.w * 0.5, by = b.y + b.h * 0.5;
          addCoinArc(rm, ax, ay, a.z + 12, bx, by, b.z + 12, i === 1 ? 3 : 2, Math.round(rf(46, 58)));
          if (i >= 1) {
            const mx = ax + (bx - ax) * 0.5;
            const my = ay + (by - ay) * 0.5;
            addAnchorSafe(mx, my, b.z - 8, bx, by, b.z, optionsC.minCrystalDist || 175);
          }
        }
        return tiers;
      };

      const applyStairs = () => {
        if (rm.doors & DOOR_UP) {
          let summit = null;
          for (let i = 0; i < rm.plats.length; i += 1) {
            const p = rm.plats[i];
            if (!summit || p.z > summit.z) summit = p;
          }
          if (!summit || summit.z < 180) {
            const extTiers = buildSteppedCourse(pick(["NORTH_ARC", "SOUTH_TERRACE", "DIAGONAL_NW_SE", "DIAGONAL_NE_SW"]), { tiers: 3, summitLabel: "STAIR DECK" });
            summit = extTiers[extTiers.length - 1];
          }
          rm.stairUp = {
            x: Math.round(summit.x + summit.w * 0.5),
            y: Math.round(summit.y + summit.h * 0.48),
            z: summit.z,
            targetZ: Math.min(GRID_LAYERS - 1, (rm.layer || 0) + 1),
          };
        }
        if (rm.doors & DOOR_DOWN) {
          const spot = findOpenFloorSpot(rf(340, 560), ROOM_H - 145, 56, true);
          rm.stairDown = { x: spot.x, y: spot.y, z: 0, targetZ: Math.max(0, (rm.layer || 0) - 1) };
        }
      };

      const allowGlide = hasMechanic("glide");
      const allowSky = hasMechanic("skyBlink");

      if (!allowGlide) {
        // Level 0 (Floor 1 Core Grind): clean open arena, 1-2 low hoppable ledges, zero gaps/crystals/coins
        if (rm.type === ROOM_START) {
          rm.layoutArchetype = "CORE_COURTYARD";
          rm.plats.push(makePlat(Math.round(ROOM_W * 0.5 - 140), Math.round(rf(220, 265)), 280, 128, 56));
          addRandomPillars(2, true);
        } else if (rm.type === ROOM_TREASURE) {
          rm.layoutArchetype = "CORE_VAULT";
          rm.plats.push(makePlat(Math.round(ROOM_W * 0.5 - 150), Math.round(rf(215, 255)), 300, 124, 60));
          rm.pads.push(makePad(Math.round(ROOM_W * 0.5 - 210), 275, 0, 36, 540));
          addRandomPillars(2, true);
        } else if (rm.type === ROOM_BOSS) {
          rm.layoutArchetype = "CORE_BOSS";
          rm.plats.push(makePlat(260, 250, 270, 165, 58));
          rm.plats.push(makePlat(ROOM_W - 530, 250, 270, 165, 58));
          addRandomPillars(2, true);
        } else if (rm.type === ROOM_COMBAT || rm.type === ROOM_SHRINE) {
          rm.layoutArchetype = "CORE_ARENA";
          const pCnt = chance(0.5) ? 1 : 2;
          for (let pi = 0; pi < pCnt; pi += 1) {
            const w = Math.round(rf(230, 280)), h = Math.round(rf(125, 155));
            const px = pi === 0 ? Math.round(rf(240, 420)) : Math.round(ROOM_W - rf(520, 680));
            const py = Math.round(pi === 0 ? rf(230, 330) : (ROOM_H - rf(380, 460)));
            const bx = clampBox(px, py, w, h);
            if (!blockedByDoorOrCenter(bx.x, bx.y, bx.w, bx.h, true) && !overlapsBoxes(bx.x, bx.y, bx.w, bx.h, solidBoxes(), 60)) {
              rm.plats.push(makePlat(bx.x, bx.y, bx.w, bx.h, Math.round(rf(54, 64))));
            }
          }
          addRandomPillars(2 + ri(2), true);
        }
        return;
      }

      if (allowGlide && !allowSky) {
        // Level 1 (Floor 2 Glide Grind): elevated gliding platforms, spring pads, coin arcs, void chasms, NO crystals yet
        const buildGlideCourse = (arch, tiers) => {
          const zL = [60, 122, 176];
          const tOut = [];
          const flipX = chance(0.5);
          const pts = arch === "SOUTH_TERRACE"
            ? [[360, ROOM_H - 290], [880, ROOM_H - 295], [1420, ROOM_H - 290]]
            : [[360, 270], [880, 260], [1420, 265]];
          const ord = flipX ? pts.map(([px, py]) => [ROOM_W - px, py]) : pts;
          for (let i = 0; i < Math.min(tiers || 3, ord.length); i += 1) {
            const isSolid = i === 0;
            const w = Math.round(isSolid ? 255 : 230);
            const h = Math.round(isSolid ? 140 : 118);
            const bx = clampBox(ord[i][0] - w * 0.5, ord[i][1] - h * 0.5, w, h);
            const extra = { floating: !isSolid, thick: 26, label: isSolid ? "" : (i === 1 ? "GLIDE BRIDGE" : "GLIDE DECK") };
            if (!isSolid && i === 1) {
              extra.moveAxis = "x"; extra.moveAmp = 42; extra.moveSpeed = 1.25; extra.movePhase = 0;
            }
            const pl = makePlat(bx.x, bx.y, bx.w, bx.h, zL[i], extra);
            rm.plats.push(pl); tOut.push(pl);
          }
          const p0 = tOut[0];
          const padX = (p0.x + p0.w * 0.5) < ROOM_W * 0.5 ? Math.max(MIN_X + 10, p0.x - 52) : Math.min(MAX_X - 10, p0.x + p0.w + 52);
          rm.pads.push(makePad(Math.round(padX), Math.round(p0.y + p0.h * 0.5), 0, 38, 680));
          for (let i = 0; i < tOut.length - 1; i += 1) {
            const a = tOut[i], b = tOut[i + 1];
            addCoinArc(rm, a.x + a.w * 0.5, a.y + a.h * 0.5, a.z + 14, b.x + b.w * 0.5, b.y + b.h * 0.5, b.z + 14, 3, 52);
          }
          return tOut;
        };
        if (rm.type === ROOM_START) {
          rm.layoutArchetype = "GLIDE_START";
          buildGlideCourse("NORTH_ARC", 3);
          addRandomPillars(2, true);
        } else if (rm.type === ROOM_TREASURE) {
          rm.layoutArchetype = "GLIDE_TREASURE";
          const gt = buildGlideCourse(pick(["NORTH_ARC", "SOUTH_TERRACE"]), 3);
          const p0 = gt[0];
          rm.pads.push(makePad(Math.round(p0.x + p0.w - 42), Math.round(p0.y + p0.h * 0.5), p0.z, 34, 650));
          addRandomPillars(2, true);
        } else if (rm.type === ROOM_BOSS) {
          rm.layoutArchetype = "GLIDE_BOSS";
          rm.plats.push(makePlat(240, 225, 290, 180, 62));
          rm.plats.push(makePlat(ROOM_W - 530, 225, 290, 180, 62));
          rm.plats.push(makePlat(240, ROOM_H - 365, 290, 165, 60));
          rm.plats.push(makePlat(ROOM_W - 530, ROOM_H - 365, 290, 165, 60));
          rm.plats.push(makePlat(Math.round(ROOM_W * 0.5 - 240), 205, 480, 110, 138, { floating: true, thick: 26, label: "GLIDE BRIDGE" }));
          rm.pads = [
            makePad(175, 315, 0, 38, 690),
            makePad(ROOM_W - 175, 315, 0, 38, 690),
            makePad(175, ROOM_H - 275, 0, 38, 690),
            makePad(ROOM_W - 175, ROOM_H - 275, 0, 38, 690),
          ];
          addRandomPillars(2, true);
        } else if (rm.type === ROOM_COMBAT || rm.type === ROOM_SHRINE) {
          const arch = pick(["NORTH_ARC", "SOUTH_TERRACE"]);
          rm.layoutArchetype = "GLIDE_" + arch;
          buildGlideCourse(arch, 3);
          for (const side of [-1, 1]) {
            const gw = Math.round(rf(122, 150)), gh = Math.round(rf(200, 250));
            const gx = side < 0 ? Math.round(rf(420, 520)) : Math.round(ROOM_W - rf(560, 660));
            const gy = Math.round(rf(395, 455));
            if (!blockedByDoorOrCenter(gx, gy, gw, gh, true) && !overlapsBoxes(gx, gy, gw, gh, solidBoxes(), 36)) {
              rm.gaps.push({ x: gx, y: gy, w: gw, h: gh });
            }
          }
          addRandomPillars(2 + ri(2), true);
        }
        return;
      }

      if (rm.type === ROOM_START) {
        const arch = pick(["NORTH_ARC", "DIAGONAL_NW_SE", "DIAGONAL_NE_SW"]);
        rm.layoutArchetype = arch;
        const startTiers = buildSteppedCourse(arch, {
          tiers: 4,
          requireStaticFloat: true,
          requireMoveX: true,
          summitLabel: "SKY DECK",
          minCrystalDist: 225,
        });
        // Guarantee rm.skyAnchors[0] has clean open approach space on its West side (x >= 400)
        if (rm.skyAnchors.length > 0 && rm.skyAnchors[0].x < 420) {
          const s0 = startTiers[1] || startTiers[0];
          rm.skyAnchors[0].x = Math.round(Math.max(460, s0.x + s0.w * 0.5));
        }
        // Two randomized lower combat-practice Jump Crystals flanking open floor (never blocking neutral South ray at x=900)
        addAnchorSafe(rf(500, 680), rf(680, 770), Math.round(rf(112, 128)), 1020, 640, 124, 210);
        addAnchorSafe(rf(1300, 1520), rf(680, 770), Math.round(rf(112, 128)), 1020, 640, 124, 210);
        applyStairs();
        return;
      }

      if (rm.type === ROOM_HEAL) {
        rm.layoutArchetype = "SANCTUARY_ALTAR";
        rm.plats = [];
        rm.gaps = [];
        rm.pads = [];
        rm.skyAnchors = [];
        rm.skyCoins = [];
        rm.pillars = [
          { x: 520, y: ROOM_H * 0.5, r: 36, h: 120, color: "#10b981" },
          { x: ROOM_W - 520, y: ROOM_H * 0.5, r: 36, h: 120, color: "#10b981" },
        ];
        applyStairs();
        return;
      }

      if (rm.type === ROOM_TREASURE) {
        const arch = pick(["NORTH_ARC", "SOUTH_TERRACE", "DIAGONAL_NW_SE", "DIAGONAL_NE_SW", "CENTER_TOWER", "PERIMETER_GALLERY"]);
        rm.layoutArchetype = arch;
        const tTiers = buildSteppedCourse(arch, {
          tiers: 4,
          elevatedPad: true,
          requireMoveX: true,
          summitLabel: "SUMMIT",
          minCrystalDist: 195,
        });
        const summit = tTiers[tTiers.length - 1];
        rm.lorePuzzle = {
          active: true, collected: false,
          x: Math.round(summit.x + summit.w * 0.5),
          y: Math.round(summit.y + summit.h * 0.5),
          z: summit.z,
          relicId: -1,
        };
        applyStairs();
        return;
      }

      if (rm.type === ROOM_BOSS) {
        const bossArch = pick(["FOUR_BASTION", "TWIN_CATWALK", "CRESCENT_FORTRESS"]);
        rm.layoutArchetype = bossArch;
        if (bossArch === "TWIN_CATWALK") {
          const b1 = clampBox(rf(230, 300), rf(230, 310), rf(260, 330), rf(165, 200));
          const b2 = clampBox(ROOM_W - rf(540, 600), rf(230, 310), rf(260, 330), rf(165, 200));
          rm.plats.push(makePlat(b1.x, b1.y, b1.w, b1.h, Math.round(rf(58, 66))));
          rm.plats.push(makePlat(b2.x, b2.y, b2.w, b2.h, Math.round(rf(58, 66))));
          rm.plats.push(makePlat(Math.round(rf(680, 780)), Math.round(rf(185, 225)), Math.round(rf(460, 560)), 108, Math.round(rf(136, 152)), { floating: true, moveAxis: chance(0.55) ? "x" : null, moveAmp: 46, moveSpeed: 1.25, label: "SKY BRIDGE" }));
          rm.plats.push(makePlat(Math.round(rf(680, 780)), ROOM_H - Math.round(rf(295, 335)), Math.round(rf(460, 560)), 108, Math.round(rf(128, 144)), { floating: true, label: "SOUTH DECK" }));
        } else if (bossArch === "CRESCENT_FORTRESS") {
          const off = Math.round(rf(-35, 35));
          rm.plats.push(makePlat(240 + off, 230, Math.round(rf(280, 340)), Math.round(rf(170, 205)), 62));
          rm.plats.push(makePlat(ROOM_W - 560 - off, 230, Math.round(rf(280, 340)), Math.round(rf(170, 205)), 62));
          rm.plats.push(makePlat(Math.round(rf(720, 810)), Math.round(rf(190, 230)), Math.round(rf(440, 520)), 112, 146, { floating: true, label: "HIGH ARCH" }));
          rm.plats.push(makePlat(Math.round(rf(250, 330)), ROOM_H - 350, Math.round(rf(280, 340)), 165, 60));
          rm.plats.push(makePlat(ROOM_W - Math.round(rf(580, 640)), ROOM_H - 350, Math.round(rf(280, 340)), 165, 60));
        } else {
          // FOUR_BASTION (jittered sizes & heights)
          const jx = Math.round(rf(-35, 35)), jy = Math.round(rf(-25, 25));
          rm.plats.push(makePlat(240 + jx, 220 + jy, Math.round(rf(270, 335)), Math.round(rf(175, 210)), Math.round(rf(56, 68))));
          rm.plats.push(makePlat(ROOM_W - 560 - jx, 220 - jy, Math.round(rf(270, 335)), Math.round(rf(175, 210)), Math.round(rf(56, 68))));
          rm.plats.push(makePlat(240 - jx, ROOM_H - 360 + jy, Math.round(rf(270, 335)), Math.round(rf(165, 195)), Math.round(rf(54, 66))));
          rm.plats.push(makePlat(ROOM_W - 560 + jx, ROOM_H - 360 - jy, Math.round(rf(270, 335)), Math.round(rf(165, 195)), Math.round(rf(54, 66))));
          rm.plats.push(makePlat(Math.round(rf(740, 800)), Math.round(rf(188, 225)), Math.round(rf(460, 540)), 112, Math.round(rf(136, 152)), { floating: true, thick: 26, label: "SKY BRIDGE" }));
        }
        rm.pads = [
          makePad(175, Math.round(rf(295, 345)), 0, 38, 690),
          makePad(ROOM_W - 175, Math.round(rf(295, 345)), 0, 38, 690),
          makePad(175, ROOM_H - Math.round(rf(250, 295)), 0, 38, 690),
          makePad(ROOM_W - 175, ROOM_H - Math.round(rf(250, 295)), 0, 38, 690),
        ];
        // Randomized quadrant-covering boss Jump Crystals (5–6 crystals)
        addAnchorSafe(rf(540, 680), rf(230, 300), rf(126, 146), 1020, 250, 142, 190);
        addAnchorSafe(ROOM_W - rf(540, 680), rf(230, 300), rf(126, 146), 1020, 250, 142, 190);
        addAnchorSafe(ROOM_W * 0.5 + rf(-85, 85), rf(450, 550), rf(136, 158), 1020, 250, 142, 190);
        addAnchorSafe(rf(450, 610), ROOM_H - rf(300, 390), rf(118, 136), 1020, 510, 144, 190);
        addAnchorSafe(ROOM_W - rf(450, 610), ROOM_H - rf(300, 390), rf(118, 136), 1020, 510, 144, 190);
        addRandomPillars(chance(0.5) ? 2 : 3, true);
        applyStairs();
        return;
      }

      if (rm.type !== ROOM_COMBAT && rm.type !== ROOM_SHRINE) {
        applyStairs();
        return;
      }

      // === Procedural Combat & Shrine Rooms (6 distinct spatial archetypes) ===
      const combatArch = pick(["NORTH_ARC", "SOUTH_TERRACE", "DIAGONAL_NW_SE", "DIAGONAL_NE_SW", "CENTER_TOWER", "PERIMETER_GALLERY"]);
      rm.layoutArchetype = combatArch;
      const tierCnt = (rm.doors & DOOR_UP) ? 4 : pick([3, 4, 4]);
      buildSteppedCourse(combatArch, { tiers: tierCnt, minCrystalDist: 175 });

      // Optional 2nd flanking solid bastion in opposite corner for rich tactical cover & verticality
      if (chance(0.8)) {
        const p0 = rm.plats[0];
        const oppX = p0.x + p0.w * 0.5 < ROOM_W * 0.5 ? (ROOM_W - rf(540, 620)) : rf(220, 310);
        const oppY = p0.y + p0.h * 0.5 < ROOM_H * 0.5 ? (ROOM_H - rf(360, 440)) : rf(200, 260);
        const b2 = clampBox(oppX, oppY, rf(240, 320), rf(150, 195));
        if (!blockedByDoorOrCenter(b2.x, b2.y, b2.w, b2.h, true) && !overlapsBoxes(b2.x, b2.y, b2.w, b2.h, solidBoxes(), 72)) {
          rm.plats.push(makePlat(b2.x, b2.y, b2.w, b2.h, Math.round(rf(58, 68))));
          const b2PadX = b2.x + b2.w * 0.5 < ROOM_W * 0.5 ? Math.min(MAX_X - 10, b2.x + b2.w + 48) : Math.max(MIN_X + 10, b2.x - 48);
          rm.pads.push(makePad(Math.round(b2PadX), Math.round(b2.y + b2.h * 0.5), 0, 36, 690));
        }
      }

      // Optional void gaps on Sky-Bridge floors (never blocking doors/center/solid bastions)
      if ((floorNum === 2 || floorNum === 6) && chance(0.55)) {
        for (const side of [-1, 1]) {
          const gw = Math.round(rf(120, 148)), gh = Math.round(rf(200, 260));
          const gx = side < 0 ? Math.round(rf(420, 520)) : Math.round(ROOM_W - rf(560, 660));
          const gy = Math.round(rf(380, 450));
          if (!blockedByDoorOrCenter(gx, gy, gw, gh, true) && !overlapsBoxes(gx, gy, gw, gh, solidBoxes(), 36)) {
            rm.gaps.push({ x: gx, y: gy, w: gw, h: gh });
          }
        }
      }

      // Randomized cover pillars (2–4 per room, strictly non-overlapping & clear of doors)
      addRandomPillars(2 + ri(3), true);

      // Quadrant + Center Jump Crystal Constellation (6–8 crystals total, <=420px worst quadrant dist)
      const quadTargets = [
        [rf(400, 560), rf(370, 500), rf(116, 134)],
        [ROOM_W - rf(400, 560), rf(370, 500), rf(118, 138)],
        [ROOM_W * 0.5 + rf(-95, 95), rf(520, 635), rf(136, 156)],
        [rf(420, 610), ROOM_H - rf(265, 365), rf(114, 130)],
        [ROOM_W - rf(420, 610), ROOM_H - rf(265, 365), rf(116, 132)],
      ];
      for (let qi = 0; qi < quadTargets.length; qi += 1) {
        const [qx, qy, qz] = quadTargets[qi];
        addAnchorSafe(qx, qy, qz, ROOM_W * 0.5, 570, 142, 165);
      }
      // Guarantee at least 6 crystals per combat/shrine room even if one overlapped
      for (let fill = 0; fill < 24 && rm.skyAnchors.length < 6; fill += 1) {
        addAnchorSafe(rf(360, ROOM_W - 360), rf(250, ROOM_H - 250), rf(114, 150), ROOM_W * 0.5, 570, 140, 130);
      }

      applyStairs();
    }

    function initBgMotes() {
      g.motes = [];
      for (let i = 0; i < MAX_BG_MOTES; i += 1) {
        g.motes.push({
          x: randf(0, ROOM_W), y: randf(0, ROOM_H),
          vx: g.floorNum === 2 ? randf(28, 72) : randf(-16, 16),
          vy: g.floorNum === 2 ? randf(-12, 12) : randf(-42, -12),
          r: randf(3, 9), alpha: randf(45, 130) / 255, phase: randf(0, 6.28),
        });
      }
    }

    function spawnText(x, y, text, color, z) {
      if (g.texts.length >= 44) g.texts.shift();
      g.texts.push({ x, y, z: z || 0, vy: -48, life: 0.9, text: String(text), color: color || "#f8fafc" });
    }
    function spawnRing(x, y, maxR, color, dur, z) {
      if (g.rings.length >= 24) g.rings.shift();
      g.rings.push({ x, y, z: z || 0, r: 16, maxR, life: dur, maxLife: dur, color: color || "#38bdf8" });
    }
    function spawnShockwave(x, y, maxR, speed, dmg, color) {
      if (g.shocks.length >= 12) g.shocks.shift();
      g.shocks.push({ x, y, r: 28, maxR, speed, thickness: 24, dmg, jumpedOver: false, hitPlayer: false, color: color || "#facc15" });
      onSfx("wallSlam");
    }
    function spawnParts(x, y, color, n, spd, z) {
      for (let k = 0; k < n; k += 1) {
        if (g.parts.length >= 180) g.parts.shift();
        const a = randf(0, 2 * PI), s = randf(spd * 0.35, spd);
        g.parts.push({ x, y, z: z || 0, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: randf(4, 8), life: randf(0.22, 0.44), maxLife: 0.44, color });
      }
    }
    function spawnGhost(x, y, z, color) {
      if (g.ghosts.length >= MAX_GHOSTS) g.ghosts.shift();
      g.ghosts.push({ x, y, z, life: 0.28, color });
    }
    function spawnPickup(x, y, kind, val) {
      if (g.pickups.length >= 96) g.pickups.shift();
      g.pickups.push({ x, y, life: 38, kind, val });
    }
    function spawnCrate(x, y, kind, bossDrop) {
      if (g.crates.length >= 14) return;
      g.crates.push({ x: clamp(x, 160, ROOM_W - 160), y: clamp(y, 160, ROOM_H - 160), r: 28, kind, fuseT: 0, hitFlash: 0, bossDrop: Boolean(bossDrop) });
    }

    function syncBlinkCaps() {
      g.blinkMaxCharges = (g.blinkLvl >= 5 ? 4 : (g.blinkLvl >= 3 ? 3 : 2)) + (g.techs[2] ? 1 : 0) + (hasRoomCard(6) ? 1 : 0) + (hasMechanic("apexCharge") ? 1 : 0) + (g.bonusBlinkCharges || 0);
      if (g.blinkCharges > g.blinkMaxCharges) g.blinkCharges = g.blinkMaxCharges;
    }

    function applyFloorPowerup(pid) {
      const idx = clamp(Math.floor(pid || 0), 0, FLOOR_POWERUPS.length - 1);
      const pw = FLOOR_POWERUPS[idx];
      if (!pw) return null;
      g.floorPowerups.push(pw.id);
      g.bonusBlinkCharges += pw.blinkCharges || 0;
      g.bonusBlinkDmg += pw.blinkDmg || 0;
      g.bonusHp += pw.hp || 0;
      g.bonusArmor += pw.armor || 0;
      g.bonusGunDmg += pw.gunDmg || 0;
      g.bonusCrit += pw.crit || 0;
      g.bonusSpd += pw.spd || 0;
      g.bonusJump += pw.jump || 0;
      g.bonusGlide += pw.glide || 0;
      g.bonusSwingSpdPct = (g.bonusSwingSpdPct || 0) + (pw.swingSpdPct || 0);
      g.bonusSlashReach = (g.bonusSlashReach || 0) + (pw.slashReach || 0);
      recomputeStats(true);
      if (pw.fullHeal || pw.hp >= 40) g.hp = g.maxHp;
      syncBlinkCaps();
      if (pw.blinkCharges > 0) g.blinkCharges = g.blinkMaxCharges;
      pushRewardToast({
        kind: "powerup",
        title: pw.name,
        subtitle: "RELIC POWER-UP",
        stats: [pw.desc],
        rarity: 2,
        isUpgrade: true,
        color: pw.color || "#c084fc",
      });
      return pw;
    }

    function setUnlockedLore(loreIds, cutsceneIds) {
      if (Array.isArray(loreIds)) g.loreUnlocked = Array.from(new Set(loreIds.map(Number).filter((n) => n >= 0 && n < LORE_RELICS.length))).sort((a, b) => a - b);
      if (Array.isArray(cutsceneIds)) g.cutscenesSeen = Array.from(new Set(cutsceneIds.map(Number).filter((n) => n >= 0 && n < CUTSCENES.length))).sort((a, b) => a - b);
    }

    function unlockNextLoreRelic() {
      let pick = LORE_RELICS.find((r) => r.difficultyMin === g.danger && !g.loreUnlocked.includes(r.id));
      if (!pick) pick = LORE_RELICS.find((r) => r.difficultyMin <= g.danger && !g.loreUnlocked.includes(r.id));
      if (!pick) pick = LORE_RELICS.find((r) => r.difficultyMin === g.danger) || LORE_RELICS[0];
      const isNew = !g.loreUnlocked.includes(pick.id);
      if (isNew) {
        g.loreUnlocked.push(pick.id);
        g.loreUnlocked.sort((a, b) => a - b);
        onLoreUnlock(pick.id);
      }
      g.loreCollectedRun += 1;
      const pw = applyFloorPowerup((g.floorNum + pick.id) % FLOOR_POWERUPS.length);
      g.skillPts += 1;
      return { relic: pick, isNew, powerup: pw };
    }

    function startCutscene(id, afterPhase = "playing", returnLore = false, reel = false) {
      const cid = clamp(Math.floor(id || 0), 0, CUTSCENES.length - 1);
      g.cutsceneId = cid;
      g.cutsceneBeat = 0;
      g.cutsceneAfterPhase = afterPhase;
      g.cutsceneReturnLore = Boolean(returnLore);
      g.cutsceneReel = Boolean(reel);
      if (!g.cutscenesSeen.includes(cid)) {
        g.cutscenesSeen.push(cid);
        g.cutscenesSeen.sort((a, b) => a - b);
        onCutsceneSeen(cid);
      }
      setPhase("cutscene");
      onSfx("shrine");
    }

    function startCutsceneReel(startId = 0, returnLore = true) {
      startCutscene(startId, returnLore ? "lore" : "title", returnLore, true);
    }

    function finishCutscene() {
      const target = g.cutsceneReturnLore ? "lore" : (g.cutsceneAfterPhase || "playing");
      g.cutsceneReturnLore = false;
      g.cutsceneReel = false;
      setPhase(target);
      if (target === "playing") setBanner(BIOMES[g.floorNum - 1].fullName, 2.2);
    }

    function advanceCutscene() {
      const cs = CUTSCENES[g.cutsceneId];
      if (!cs) { finishCutscene(); return; }
      if (g.cutsceneBeat + 1 < cs.beats.length) {
        g.cutsceneBeat += 1;
        onSfx("scrap");
      } else if (g.cutsceneReel) {
        const order = Array.isArray(STORY_CUTSCENE_ORDER) && STORY_CUTSCENE_ORDER.length > 0
          ? STORY_CUTSCENE_ORDER
          : [0, 5, 6, 1, 7, 8, 2, 9, 10, 3, 4];
        const pos = order.indexOf(g.cutsceneId);
        if (pos >= 0 && pos + 1 < order.length) {
          g.cutsceneId = order[pos + 1];
          g.cutsceneBeat = 0;
          if (!g.cutscenesSeen.includes(g.cutsceneId)) {
            g.cutscenesSeen.push(g.cutsceneId);
            g.cutscenesSeen.sort((a, b) => a - b);
            onCutsceneSeen(g.cutsceneId);
          }
          onSfx("shrine");
        } else {
          finishCutscene();
        }
      } else {
        finishCutscene();
      }
    }

    function skipCutscene() {
      finishCutscene();
    }

    function interactPrompt() {
      const rm = curRoom();
      if (g.phase !== "playing") return null;
      if (rm.bossDrop && rm.bossDrop.active && !rm.bossDrop.claimed && Math.hypot(g.px - rm.bossDrop.x, g.py - rm.bossDrop.y) < 120) {
        const pw = FLOOR_POWERUPS[rm.bossDrop.powerupId] || FLOOR_POWERUPS[0];
        return { text: `[A] CLAIM ${pw.name.toUpperCase()}`, x: rm.bossDrop.x, y: rm.bossDrop.y, z: 24, kind: "bossDrop" };
      }
      if (rm.portal && rm.portal.active && Math.hypot(g.px - rm.portal.x, g.py - rm.portal.y) < 128) {
        return { text: `[A] ASCEND -> FLOOR ${rm.portal.targetFloor}`, x: rm.portal.x, y: rm.portal.y, z: 24, kind: "portal" };
      }
      if (rm.type === ROOM_TREASURE && !rm.rewardTaken && Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5) < 120) {
        return { text: "[A] CLAIM RELIC + GEAR", x: ROOM_W * 0.5, y: ROOM_H * 0.5, z: 18, kind: "treasure" };
      }
      if (rm.lorePuzzle && rm.lorePuzzle.active && !rm.lorePuzzle.collected && Math.hypot(g.px - rm.lorePuzzle.x, g.py - rm.lorePuzzle.y) < 118 && g.pz >= rm.lorePuzzle.z - 42) {
        return { text: "[A] COLLECT LORE RELIC", x: rm.lorePuzzle.x, y: rm.lorePuzzle.y, z: rm.lorePuzzle.z + 24, kind: "lore" };
      }
      if (rm.stairUp && rm.cleared && Math.hypot(g.px - rm.stairUp.x, g.py - rm.stairUp.y) < 68 && Math.abs(g.pz - rm.stairUp.z) < 48) {
        return { text: `[A] ▲ ${LAYER_NAMES[rm.stairUp.targetZ] || "UPPER"} STAIRS`, x: rm.stairUp.x, y: rm.stairUp.y, z: rm.stairUp.z + 24, kind: "stairUp" };
      }
      if (rm.stairDown && rm.cleared && Math.hypot(g.px - rm.stairDown.x, g.py - rm.stairDown.y) < 66 && g.pz < 34) {
        return { text: `[A] ▼ ${LAYER_NAMES[rm.stairDown.targetZ] || "LOWER"} STAIRS`, x: rm.stairDown.x, y: rm.stairDown.y, z: 24, kind: "stairDown" };
      }
      if (rm.type === ROOM_SHOP && Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5) < 130) {
        return { text: "[A] OPEN MERCHANT", x: ROOM_W * 0.5, y: ROOM_H * 0.5, z: 18, kind: "shop" };
      }
      if (rm.type === ROOM_FORGE && Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5) < 130) {
        return { text: "[A] OPEN FORGE ANVIL", x: ROOM_W * 0.5, y: ROOM_H * 0.5, z: 18, kind: "forge" };
      }
      if (rm.type === ROOM_HEAL && !rm.rewardTaken && Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5) < 135) {
        const healText = g.hp < g.maxHp ? "[A] RESTORE HEALTH (+55% HP)" : "[A] SANCTUARY BLESSING (+15 SHIELD)";
        return { text: healText, x: ROOM_W * 0.5, y: ROOM_H * 0.5, z: 24, kind: "heal" };
      }
      return null;
    }

    function closeJournalNote() {
      g.activeJournalNote = null;
      if (g.phase === "journalNote") setPhase("playing");
    }

    function activateHealAltar(rm) {
      if (!rm || rm.type !== ROOM_HEAL || rm.rewardTaken) return false;
      rm.rewardTaken = true;
      rm.healStandT = 0;
      g.healAltarsUsed = (g.healAltarsUsed || 0) + 1;
      g.execStumbleT = 0;
      const missing = Math.max(0, g.maxHp - g.hp);
      if (missing > 0.5) {
        const gain = Math.min(missing, Math.max(18, Math.round(g.maxHp * 0.55)));
        g.hp = Math.min(g.maxHp, g.hp + gain);
        spawnRing(ROOM_W * 0.5, ROOM_H * 0.5, 170, "#10b981", 0.48, 0);
        spawnParts(ROOM_W * 0.5, ROOM_H * 0.5, "#6ee7b7", 18, 170, 20);
        spawnText(ROOM_W * 0.5, ROOM_H * 0.5, "+" + String(Math.round(gain)) + " HP!", "#6ee7b7", 54);
        setBanner("SANCTUARY PILLAR: +" + String(Math.round(gain)) + " HP RESTORED!", 2.8);
      } else {
        g.roomShieldHp = Math.min(80, (g.roomShieldHp || 0) + 15);
        spawnRing(ROOM_W * 0.5, ROOM_H * 0.5, 170, "#38bdf8", 0.48, 0);
        spawnParts(ROOM_W * 0.5, ROOM_H * 0.5, "#7dd3fc", 16, 160, 20);
        spawnText(ROOM_W * 0.5, ROOM_H * 0.5, "+15 SHIELD!", "#7dd3fc", 54);
        setBanner("SANCTUARY PILLAR: FULL HP -> +15 SHIELD!", 2.8);
      }
      onSfx("levelUp");
      return true;
    }

    function interactRoom() {
      const rm = curRoom();
      if (g.phase !== "playing") return false;
      if (rm.bossDrop && rm.bossDrop.active && !rm.bossDrop.claimed && Math.hypot(g.px - rm.bossDrop.x, g.py - rm.bossDrop.y) < 120) {
        rm.bossDrop.claimed = true;
        g.bossDropsClaimed += 1;
        if (hasMechanic("techForge")) g.skillPts += 1;
        addGearToBag(rollGear(-1, g.floorNum, RAR_EPIC));
        const pw = applyFloorPowerup(rm.bossDrop.powerupId);
        spawnRing(rm.bossDrop.x, rm.bossDrop.y, 180, "#facc15", 0.45);
        spawnParts(rm.bossDrop.x, rm.bossDrop.y, "#facc15", 22, 240);
        if (g.pendingBossUnlockDraft && g.deckMode === "season" && g.progression.seasonDeck.length === 0) {
          g.pendingDraft = generateDraftChoices(3);
          g.draftsRemaining = 1;
          g.draftPicked = false;
          setPhase("bossDraft");
          onSfx("levelUp");
          return true;
        }
        setBanner(`CLAIMED ${pw ? pw.name.toUpperCase() : "RELIC"}!${hasMechanic("techForge") ? " +1 TECH PT [T]" : ""}`, 3.0);
        onSfx("levelUp");
        return true;
      }
      if (rm.portal && rm.portal.active && Math.hypot(g.px - rm.portal.x, g.py - rm.portal.y) < 128 && g.portalCd <= 0) {
        if (g.pendingBossUnlockDraft && g.deckMode === "season" && g.progression.seasonDeck.length === 0) {
          g.pendingDraft = generateDraftChoices(3);
          g.draftsRemaining = 1;
          g.draftPicked = false;
          setPhase("bossDraft");
          onSfx("levelUp");
          return true;
        }
        g.portalCd = 0.6;
        g.floorsDescended += 1;
        const nf = Math.min(MAX_FLOORS, g.floorNum + 1);
        generateFloor(nf, (g.runSeed + nf * 101) >>> 0);
        onSfx("shrine");
        const floorCs = FLOOR_STORY_CUTSCENES ? FLOOR_STORY_CUTSCENES[nf] : undefined;
        if (!g.demoMode && !opts.skipCutscenes && typeof floorCs === "number" && !g.cutscenesSeen.includes(floorCs)) {
          startCutscene(floorCs, "playing", false);
        } else {
          setBanner(BIOMES[nf - 1].fullName, 2.5);
        }
        return true;
      }
      if (rm.type === ROOM_TREASURE && !rm.rewardTaken && Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5) < 120) {
        rm.rewardTaken = true;
        g.treasuresClaimed += 1;
        if (hasMechanic("techForge")) g.skillPts += 1;
        addGearToBag(rollGear(-1, g.floorNum, RAR_RARE));
        const pw = applyFloorPowerup((g.floorNum + 2) % FLOOR_POWERUPS.length);
        spawnRing(ROOM_W * 0.5, ROOM_H * 0.5, 160, "#facc15", 0.42);
        setBanner(`RELIC CLAIMED: ${pw ? pw.name.toUpperCase() : "GEAR"}!${hasMechanic("techForge") ? " [T] TECH" : ""}`, 2.6);
        onSfx("levelUp");
        return true;
      }
      if (rm.lorePuzzle && rm.lorePuzzle.active && !rm.lorePuzzle.collected && Math.hypot(g.px - rm.lorePuzzle.x, g.py - rm.lorePuzzle.y) < 118 && g.pz >= rm.lorePuzzle.z - 42) {
        rm.lorePuzzle.collected = true;
        const res = unlockNextLoreRelic();
        spawnRing(rm.lorePuzzle.x, rm.lorePuzzle.y, 175, "#facc15", 0.48);
        spawnParts(rm.lorePuzzle.x, rm.lorePuzzle.y, "#fde047", 24, 240);
        g.activeJournalNote = { relic: res.relic, isNew: res.isNew, powerup: res.powerup, floorNum: g.floorNum };
        if (!g.demoMode && !opts.skipCutscenes) {
          setPhase("journalNote");
        } else {
          setBanner(`${res.isNew ? "NEW NOTE" : "JOURNAL NOTE"}: ${res.relic.title.toUpperCase()}! [L] CODEX`, 3.4);
        }
        onSfx("victory");
        return true;
      }
      if (rm.stairUp && rm.cleared && g.portalCd <= 0 && Math.hypot(g.px - rm.stairUp.x, g.py - rm.stairUp.y) < 68 && Math.abs(g.pz - rm.stairUp.z) < 48) {
        g.portalCd = 0.55; g.doorsTraversed += 1; g.stairsTraversed = (g.stairsTraversed || 0) + 1;
        enterRoom(g.roomX, g.roomY, 4, rm.stairUp.targetZ);
        onSfx("shrine");
        return true;
      }
      if (rm.stairDown && rm.cleared && g.portalCd <= 0 && Math.hypot(g.px - rm.stairDown.x, g.py - rm.stairDown.y) < 66 && g.pz < 34) {
        g.portalCd = 0.55; g.doorsTraversed += 1; g.stairsTraversed = (g.stairsTraversed || 0) + 1;
        enterRoom(g.roomX, g.roomY, 5, rm.stairDown.targetZ);
        onSfx("shrine");
        return true;
      }
      if (rm.type === ROOM_SHOP && Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5) < 130) {
        openShop();
        return true;
      }
      if (rm.type === ROOM_FORGE && Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5) < 130) {
        g.forgeSel = 0;
        setPhase("forge");
        return true;
      }
      if (rm.type === ROOM_HEAL && !rm.rewardTaken && Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5) < 135) {
        return activateHealAltar(rm);
      }
      return false;
    }

    function canUnlockTech(id) {
      if (id < 0 || id >= TECHS.length || g.techs[id]) return false;
      const t = TECHS[id];
      const total = getTotalTechs();
      const brCnt = getBranchCount(t.branch);
      if (t.tier === 1 && total < 1) return false;
      if (t.tier === 2 && brCnt < 2 && total < 3) return false;
      if (t.tier === 3 && brCnt < 3) return false;
      return g.skillPts > 0;
    }

    function getRespecCost() {
      return (g.freeRespecsLeft || 0) > 0 ? 0 : (TECH_TUNING.respecGoldCost || 25);
    }

    function respecTechs() {
      const total = getTotalTechs();
      if (total <= 0) return false;
      const cost = getRespecCost();
      if (cost > 0 && g.gold < cost) {
        setBanner("NEED " + String(cost) + "G TO RESET SKILLS", 1.6);
        onSfx("hurt");
        return false;
      }
      if (cost > 0) g.gold -= cost;
      else g.freeRespecsLeft = Math.max(0, (g.freeRespecsLeft || 0) - 1);
      g.respecCount = (g.respecCount || 0) + 1;
      g.skillPts += total;
      g.techs = new Array(TECHS.length).fill(0);
      g.evos = new Array(TECHS.length).fill(0);
      recomputeStats(false);
      syncBlinkCaps();
      setBanner("SKILLS RESET! +" + String(total) + " PTS", 2.0);
      onSfx("levelUp");
      return true;
    }

    function buildDerivedStats() {
      const drPct = getDrPct();
      const sd = SIDEARMS[currentGunId()];
      const sdDmg = getSidearmDmg();
      const bDmg = getBlinkDmg();
      const eMult = getExecMult();
      return {
        hp: Math.round(g.hp),
        maxHp: Math.round(g.maxHp),
        armor: g.armor,
        drPct,
        ehp: Math.round(g.maxHp / Math.max(0.15, 1 - drPct / 100)),
        roomShield: Math.round(g.roomShieldHp || 0),
        speed: Math.round(getMoveSpeed()),
        critPct: sumGearCrit(),
        blinkLvl: g.blinkLvl,
        blinkDmg: Math.round(bDmg),
        execDmg: Math.round(bDmg * eMult),
        execMult: Number(eMult.toFixed(2)),
        blinkRange: Math.round(getBlinkRange()),
        blinkCd: Number(getBlinkRechargeDur().toFixed(1)),
        blinkMaxCharges: g.blinkMaxCharges,
        glidePct: Math.round(getGlideMult() * 100),
        sidearmDmg: Math.round(sdDmg),
        sidearmDps: Math.round((sdDmg * sd.proj) / Math.max(0.15, sd.cd)),
        slashDmg: Math.round(getSlashDmg()),
        lifesteal: sumGearLifesteal(),
        goldPct: getGoldFindPct(),
        flowStacks: g.flowStacks,
        flowMax: getMaxFlowStacks(),
        hybridCombos: getActiveHybridCombos(),
        heroTrait: HEROES[g.heroIdx],
        respecCost: getRespecCost(),
        totalTechs: getTotalTechs(),
      };
    }

    function previewTechStats(id) {
      const before = buildDerivedStats();
      if (id < 0 || id >= TECHS.length || g.techs[id]) return { before, after: before };
      const savedHp = g.hp, savedMaxHp = g.maxHp, savedArm = g.armor, savedCh = g.blinkMaxCharges;
      const savedT = g.techs[id], savedE = g.evos[id];
      g.techs[id] = 1;
      g.evos[id] = 1;
      recomputeStats(false);
      syncBlinkCaps();
      const after = buildDerivedStats();
      g.techs[id] = savedT;
      g.evos[id] = savedE;
      g.hp = savedHp;
      g.maxHp = savedMaxHp;
      g.armor = savedArm;
      g.blinkMaxCharges = savedCh;
      return { before, after };
    }

    function unlockTech(id) {
      if (!canUnlockTech(id)) return false;
      g.skillPts -= 1;
      g.techs[id] = 1;
      g.evos[id] = 1;
      g.techUnlocks += 1;
      recomputeStats(id === 9);
      syncBlinkCaps();
      if (id === 2) g.blinkCharges = g.blinkMaxCharges;
      setBanner(`UNLOCKED: ${TECHS[id].name.toUpperCase()}!`, 2.0);
      onSfx("levelUp");
      return true;
    }

    function gainBlinkXp(amt) {
      if (g.blinkLvl >= 5) return;
      g.blinkXp += amt;
      while (g.blinkLvl < 5 && g.blinkXp >= g.blinkXpNext) {
        const prevDmg = Math.round(getBlinkDmg());
        const prevRng = Math.round(getBlinkRange());
        const prevCd = getBlinkRechargeDur();
        const prevCharges = g.blinkMaxCharges;
        g.blinkXp -= g.blinkXpNext;
        g.blinkLvl += 1;
        g.blinkXpNext = 8 + g.blinkLvl * 8;
        syncBlinkCaps();
        g.blinkCharges = g.blinkMaxCharges;
        const nextDmg = Math.round(getBlinkDmg());
        const nextRng = Math.round(getBlinkRange());
        const nextCd = getBlinkRechargeDur();
        const deltas = ["DMG " + prevDmg + "→" + nextDmg];
        if (nextRng > prevRng) deltas.push("RNG +" + (nextRng - prevRng) + "px");
        if (nextCd < prevCd - 0.01) deltas.push("CD -" + (prevCd - nextCd).toFixed(2) + "s");
        if (g.blinkMaxCharges > prevCharges) deltas.push(g.blinkMaxCharges + " CHARGES");
        if (g.blinkLvl === 3) deltas.push("CHAIN!");
        else if (g.blinkLvl === 4) deltas.push("TIME DILATION!");
        else if (g.blinkLvl === 5) deltas.push("SLICE!");
        const msg = "BLINK LV " + g.blinkLvl + "! " + deltas.join(" · ");
        pushRewardToast({
          kind: "levelup",
          title: "BLINK LEVEL " + g.blinkLvl,
          subtitle: "EXECUTION MASTERY",
          stats: deltas,
          rarity: 3,
          isUpgrade: true,
          color: "#38bdf8",
        });
        setBanner(msg, 2.8);
        spawnRing(g.px, g.py, 175, "#38bdf8", 0.48);
        onSfx("levelUp");
      }
    }

    function tryTriggerQte(e, btn) {
      if (!hasMechanic("qteFusion")) return false;
      if (g.qte.active || g.invuln > 0) return false;
      g.qte = { active: true, btn, timer: 0.5, srcUid: e ? e.uid : 0 };
      onSfx("crit");
      return true;
    }

    function generateFloor(floorNum, seed) {
      rng = makeRng(seed);
      vfxRng = makeRng((((seed || 1337) ^ 0x9e3779b9) >>> 0) || 1);
      g.rooms3d = createEmptyGrid3d();
      g.roomZ = 0;
      g.rooms = g.rooms3d[0];
      g.floorNum = floorNum;
      syncComplexityTier();
      g.floorShopRolled = false;
      g.bossDefeatedFloor = false;
      g.breathUsedFloor = false;
      g.floorSealsRequired = 0;
      g.floorSealsBroken = 0;
      g.maxFloorDepth = 0;
      initBgMotes();

      const activeLayers = !hasMechanic("skyBlink") ? 1 : (!hasMechanic("qteFusion") ? 2 : (!hasMechanic("shrineDuel") ? 3 : GRID_LAYERS));
      g.floorActiveLayers = activeLayers;

      const sx = Math.floor(GRID_SZ / 2), sy = Math.floor(GRID_SZ / 2);
      const cells = [];
      const addCell = (x, y, z, type) => {
        const rm = g.rooms3d[z][y][x];
        rm.exists = true;
        rm.layer = z;
        rm.type = type;
        cells.push({ x, y, z });
        return rm;
      };
      const startRm = addCell(sx, sy, 0, ROOM_START);
      startRm.cleared = true;
      startRm.visited = true;

      const layerCounts = [1, 0, 0, 0];
      let upDownLinks01 = 0;
      let upDownLinks12 = 0;
      let upDownLinks23 = 0;

      // Guaranteed Upper Room above Start Room once Sky-Blink (L2 Overpass) is unlocked
      if (activeLayers >= 2) {
        const upperStart = addCell(sx, sy, 1, ROOM_COMBAT);
        startRm.doors |= DOOR_UP;
        upperStart.doors |= DOOR_DOWN;
        layerCounts[1] = 1;
        upDownLinks01 = 1;
      }

      const target = Math.min(32, 15 + floorNum * 2);
      let tries = 0;

      while (cells.length < target && tries < 1400) {
        tries += 1;
        const pick = cells[randInt(cells.length)];
        const wantVert = activeLayers >= 2 && rand() < (
          (activeLayers >= 4 && upDownLinks23 < 1 && pick.z === 2) ? 0.55 :
          (activeLayers >= 3 && upDownLinks12 < 1 && pick.z === 1) ? 0.55 :
          (upDownLinks01 < 2 && pick.z === 0) ? 0.32 : 0.20
        );
        if (wantVert) {
          let dz = 1;
          if (pick.z === 0) dz = 1;
          else if (pick.z >= activeLayers - 1) dz = -1;
          else dz = (pick.z + 1 < activeLayers && layerCounts[pick.z + 1] < 2) ? 1 : (rand() < 0.5 ? 1 : -1);
          const nz = pick.z + dz;
          if (nz < 0 || nz >= activeLayers) continue;
          const dst = g.rooms3d[nz][pick.y][pick.x];
          if (dst.exists) continue;
          if (dz > 0) { g.rooms3d[pick.z][pick.y][pick.x].doors |= DOOR_UP; dst.doors |= DOOR_DOWN; }
          else { g.rooms3d[pick.z][pick.y][pick.x].doors |= DOOR_DOWN; dst.doors |= DOOR_UP; }
          addCell(pick.x, pick.y, nz, ROOM_COMBAT);
          layerCounts[nz] += 1;
          const loZ = Math.min(pick.z, nz);
          if (loZ === 0) upDownLinks01 += 1;
          else if (loZ === 1) upDownLinks12 += 1;
          else upDownLinks23 += 1;
          continue;
        }
        const d = randInt(4);
        const nx = pick.x + DX[d], ny = pick.y + DY[d];
        if (nx < 0 || nx >= GRID_SZ || ny < 0 || ny >= GRID_SZ || g.rooms3d[pick.z][ny][nx].exists) continue;
        g.rooms3d[pick.z][pick.y][pick.x].doors |= (1 << d);
        const nrm = addCell(nx, ny, pick.z, ROOM_COMBAT);
        nrm.doors |= (1 << ((d + 2) % 4));
        layerCounts[pick.z] += 1;
      }

      // Guarantee populated upper layers up to activeLayers
      for (let reqZ = 2; reqZ < activeLayers; reqZ += 1) {
        while (layerCounts[reqZ] < 2) {
          const below = cells.filter((c) => c.z === reqZ - 1);
          if (below.length === 0) break;
          let linked = false;
          for (let k = below.length - 1; k >= 0; k -= 1) {
            const c = below[k];
            if (!g.rooms3d[reqZ][c.y][c.x].exists) {
              g.rooms3d[reqZ - 1][c.y][c.x].doors |= DOOR_UP;
              const nrm = addCell(c.x, c.y, reqZ, ROOM_COMBAT);
              nrm.doors |= DOOR_DOWN;
              layerCounts[reqZ] += 1;
              linked = true;
              break;
            }
          }
          if (!linked) break;
        }
      }

      // Compute exact BFS shortest-path depth from Start & classify Depth Zones (OUTER / INNER / APEX)
      const depthVis = Array.from({ length: GRID_LAYERS }, () => Array.from({ length: GRID_SZ }, () => new Array(GRID_SZ).fill(-1)));
      const bq = [{ x: sx, y: sy, z: 0, depth: 0 }];
      depthVis[0][sy][sx] = 0;
      let maxD = 0;
      while (bq.length > 0) {
        const cur = bq.shift();
        const rmB = g.rooms3d[cur.z][cur.y][cur.x];
        rmB.depth = cur.depth;
        rmB.zone = cur.depth <= 2 ? 0 : (cur.depth <= 4 ? 1 : 2);
        if (cur.depth > maxD) maxD = cur.depth;
        for (let d = 0; d < 4; d += 1) {
          if (!(rmB.doors & (1 << d))) continue;
          const nx = cur.x + DX[d], ny = cur.y + DY[d];
          if (nx < 0 || nx >= GRID_SZ || ny < 0 || ny >= GRID_SZ || !g.rooms3d[cur.z][ny][nx].exists || depthVis[cur.z][ny][nx] >= 0) continue;
          depthVis[cur.z][ny][nx] = cur.depth + 1;
          bq.push({ x: nx, y: ny, z: cur.z, depth: cur.depth + 1 });
        }
        if ((rmB.doors & DOOR_UP) && cur.z + 1 < activeLayers && g.rooms3d[cur.z + 1][cur.y][cur.x].exists && depthVis[cur.z + 1][cur.y][cur.x] < 0) {
          depthVis[cur.z + 1][cur.y][cur.x] = cur.depth + 1;
          bq.push({ x: cur.x, y: cur.y, z: cur.z + 1, depth: cur.depth + 1 });
        }
        if ((rmB.doors & DOOR_DOWN) && cur.z - 1 >= 0 && g.rooms3d[cur.z - 1][cur.y][cur.x].exists && depthVis[cur.z - 1][cur.y][cur.x] < 0) {
          depthVis[cur.z - 1][cur.y][cur.x] = cur.depth + 1;
          bq.push({ x: cur.x, y: cur.y, z: cur.z - 1, depth: cur.depth + 1 });
        }
      }
      g.maxFloorDepth = maxD;

      // Place Boss on the farthest room on the highest populated layer
      let bossCell = cells[cells.length - 1];
      let maxScore = -1;
      for (let i = 1; i < cells.length; i += 1) {
        const c = cells[i];
        const rmC = g.rooms3d[c.z][c.y][c.x];
        const dist = Math.abs(c.x - sx) + Math.abs(c.y - sy);
        const score = c.z * 100 + rmC.depth * 10 + dist;
        if (score > maxScore) { maxScore = score; bossCell = c; }
      }
      g.rooms3d[bossCell.z][bossCell.y][bossCell.x].type = ROOM_BOSS;

      const specialRooms = [ROOM_TREASURE, ROOM_SHOP, ROOM_TREASURE];
      if (hasMechanic("techForge")) specialRooms.push(ROOM_FORGE);
      if (hasMechanic("shrineDuel")) specialRooms.push(ROOM_SHRINE);
      for (const rt of specialRooms) {
        for (let i = cells.length - 1; i >= 1; i -= 1) {
          const c = cells[i];
          const rm = g.rooms3d[c.z][c.y][c.x];
          if (rm.type === ROOM_COMBAT && !(c.x === sx && c.y === sy && c.z === 1)) {
            rm.type = rt;
            rm.cleared = true;
            break;
          }
        }
      }

      // Place Relay Seals in distinct deep combat rooms to gate the Boss chamber
      const sealsTarget = g.instantBossMode ? 0 : (floorNum <= 2 ? 2 : (activeLayers >= 3 ? 3 : 2));
      const combatCands = cells
        .filter((c) => {
          const rmC = g.rooms3d[c.z][c.y][c.x];
          return rmC.type === ROOM_COMBAT && !(c.x === sx && c.y === sy && c.z === 1);
        })
        .sort((a, b) => {
          const ra = g.rooms3d[a.z][a.y][a.x], rb = g.rooms3d[b.z][b.y][b.x];
          return rb.depth - ra.depth;
        });
      const sealPicked = [];
      for (let i = 0; i < combatCands.length && sealPicked.length < sealsTarget; i += 1) {
        const cand = combatCands[i];
        const farEnough = sealPicked.every((sp) => (sp.z !== cand.z) || (Math.abs(sp.x - cand.x) + Math.abs(sp.y - cand.y) >= 2));
        if (farEnough || i >= combatCands.length - (sealsTarget - sealPicked.length)) {
          g.rooms3d[cand.z][cand.y][cand.x].hasSeal = true;
          g.rooms3d[cand.z][cand.y][cand.x].sealBroken = false;
          sealPicked.push(cand);
        }
      }
      g.floorSealsRequired = sealPicked.length;
      g.floorSealsBroken = 0;

      // Guarantee 1 Mid-Floor Elite Guardian room in the Inner/Apex sector
      const eliteCand = combatCands.find((c) => {
        const rmC = g.rooms3d[c.z][c.y][c.x];
        return !rmC.hasSeal && rmC.depth >= 3;
      }) || combatCands.find((c) => !g.rooms3d[c.z][c.y][c.x].hasSeal) || combatCands[0];
      if (eliteCand) {
        g.rooms3d[eliteCand.z][eliteCand.y][eliteCand.x].isEliteRoom = true;
      }

      // Randomly generate a Healing Sanctuary Pillar room (~55% of floors) using a standalone hash so combat RNG never shifts
      const healHash = ((Math.imul((seed || 0) ^ (floorNum * 0x9e3779b1), 0x45d9f3b)) >>> 0) % 100;
      if (!g.instantBossMode && healHash < 55) {
        const healCands = cells.filter((c) => {
          const rmH = g.rooms3d[c.z][c.y][c.x];
          return rmH.type === ROOM_COMBAT && !rmH.hasSeal && !rmH.isEliteRoom && !(c.x === sx && c.y === sy && c.z === 1);
        });
        const preferred = healCands.filter((c) => g.rooms3d[c.z][c.y][c.x].depth >= 2);
        const pool = preferred.length > 0 ? preferred : healCands;
        if (pool.length > 0) {
          const pickIdx = ((Math.imul((seed || 0) ^ (floorNum * 0x85ebca6b), 0xc2b2ae35)) >>> 0) % pool.length;
          const hc = pool[pickIdx];
          const hrm = g.rooms3d[hc.z][hc.y][hc.x];
          hrm.type = ROOM_HEAL;
          hrm.cleared = true;
          hrm.rewardTaken = false;
          hrm.healStandT = 0;
        }
      }

      let variant = 0, objSeq = 0;
      for (let z = 0; z < GRID_LAYERS; z += 1) {
        for (let y = 0; y < GRID_SZ; y += 1) {
          for (let x = 0; x < GRID_SZ; x += 1) {
            const rm = g.rooms3d[z][y][x];
            if (!rm.exists) continue;
            rm.layer = z;
            decorateRoom3d(rm, floorNum, variant++);
            if (rm.type === ROOM_COMBAT) {
              if (!hasMechanic("techForge")) {
                rm.objType = OBJ_NONE;
              } else if (!hasMechanic("qteFusion")) {
                rm.objType = (objSeq % 2 === 0) ? OBJ_NONE : OBJ_VIP;
              } else {
                rm.objType = (objSeq % 4) + 1;
              }
              objSeq += 1;
              rm.objProg = 0; rm.objDone = false;
              if (rm.objType === OBJ_KOTH) {
                rm.objMax = 100; rm.kothX = ROOM_W * 0.5; rm.kothY = ROOM_H * 0.5; rm.kothR = 152; rm.kothShifted = false;
              } else if (rm.objType === OBJ_BEACONS) {
                rm.objMax = 3;
                rm.beacons = [
                  { x: 340, y: 560, active: false },
                  { x: ROOM_W - 340, y: 560, active: false },
                  { x: ROOM_W * 0.5, y: 260, active: false },
                ];
              } else if (rm.objType === OBJ_VIP) {
                rm.objMax = 1;
              } else if (rm.objType === OBJ_SURVIVE) {
                rm.objMax = 14.0; rm.objProg = 14.0;
              } else {
                rm.objMax = 1; rm.objProg = 0;
              }
              if (floorNum >= 5 || (floorNum >= 3 && rm.zone >= 2)) rm.wavesLeft = 2;
              else if (floorNum >= 2 || rm.zone >= 2) rm.wavesLeft = 1;
            }
          }
        }
      }

      g.roomCount = cells.length;
      g.roomX = sx; g.roomY = sy; g.roomZ = 0;
      g.rooms = g.rooms3d[0];
      g.px = ROOM_W * 0.5; g.py = ROOM_H * 0.5; g.pz = 0; g.pvz = 0;
      g.groundZ = 0; g.airHeight = 0; g.onGround = true; g.camZ = 0; g.blinkSnapAnchorIdx = -1; g.hoverSkyAnchorIdx = -1; g.blinkTz = 0; g.skyChargeT = 0; g.skyGlideGraceT = 0;
      g.lastSafeX = g.px; g.lastSafeY = g.py;
      g.camX = clamp(g.px - VIEW_W * 0.5, 0, ROOM_W - VIEW_W);
      g.camY = clamp(g.py - VIEW_H * 0.5, 0, ROOM_H - VIEW_H);
      g.enemies = []; g.projs = []; g.eprojs = []; g.shocks = []; g.pickups = []; g.cores = []; g.crates = [];
      g.bloodDrops = []; g.bloodPuddles = [];
      g.groundCampT = 0;
      g.qte = { active: false, btn: 0, timer: 0, srcUid: 0 };
    }

    function spawnEnemy(kind, x, y) {
      if (g.enemies.length >= 48) return null;
      const eb = BAL.enemyBase;
      const dm = DANGER_HP[g.danger] * Math.pow(BAL.floorHpBase, g.floorNum - 1);
      const ddmg = DANGER_DMG[g.danger] * Math.pow(BAL.floorDmgBase, g.floorNum - 1);
      const skyBase = eb.skyStriker || { hp: 70, dmg: 17, cruiseZ: 124 };
      const hawkBase = eb.diveHawk || { hp: 102, dmg: 22, cruiseZ: 148 };
      const e = {
        uid: ++g.uidSeq, kind,
        x: clamp(x, WALL_T + 72, ROOM_W - WALL_T - 72),
        y: clamp(y, WALL_T + 72, ROOM_H - WALL_T - 72),
        z: 0, vz: 0, cruiseZ: 0,
        isFlying: false, dashOnly: false,
        flyState: "hover", flyT: 0, diveTx: 0, diveTy: 0, diveTz: 0, deflectTxtCd: 0,
        orbitDir: (g.uidSeq % 2 === 0 ? 1 : -1),
        vx: 0, vy: 0, kbX: 0, kbY: 0, radius: 22, speed: 118,
        hp: eb.swarmer.hp * dm, maxHp: eb.swarmer.hp * dm, dmg: Math.floor(eb.swarmer.dmg * ddmg), gold: 1,
        spawnT: kind >= 7 ? 0 : 0.42, facingAng: PI * 0.5,
        hasShield: false, shieldBrokenT: 0, exposedT: 0, slowT: 0, isVip: false, bossPhase: 0,
        shockStacks: 0, burnStacks: 0, burnT: 0,
        attackT: 0, shockT: 0, tntDropT: 0, windupT: 0, chargeT: 0, cdx: 0, cdy: 0,
        hitFlash: 0, stunT: 0, spin: 0,
      };
      if (kind === 1) { e.radius = 30; e.speed = 92; e.hp = eb.brute.hp * dm; e.dmg = Math.floor(eb.brute.dmg * ddmg); e.gold = 3; e.shockT = 3.2; e.hasShield = true; }
      else if (kind === 2) { e.radius = 24; e.speed = 128; e.hp = eb.charger.hp * dm; e.dmg = Math.floor(eb.charger.dmg * ddmg); e.gold = 2; e.attackT = 2.2; }
      else if (kind === 3) { e.radius = 22; e.speed = 96; e.hp = eb.sniper.hp * dm; e.dmg = Math.floor(eb.sniper.dmg * ddmg); e.gold = 2; e.attackT = 2.4; }
      else if (kind === 4) { e.isFlying = true; e.dashOnly = true; e.radius = 24; e.speed = 158; e.hp = skyBase.hp * dm; e.dmg = Math.floor(skyBase.dmg * ddmg); e.gold = 3; e.cruiseZ = skyBase.cruiseZ || 124; e.z = e.cruiseZ; e.attackT = 1.25; }
      else if (kind === 5) { e.isFlying = true; e.dashOnly = true; e.radius = 28; e.speed = 134; e.hp = hawkBase.hp * dm; e.dmg = Math.floor(hawkBase.dmg * ddmg); e.gold = 4; e.cruiseZ = hawkBase.cruiseZ || 148; e.z = e.cruiseZ; e.attackT = 1.35; }
      else if (kind >= 7 && kind <= 9) {
        e.radius = 42; e.speed = 118 + (kind - 7) * 14; e.hp = (eb.bossBase + (kind - 7) * eb.bossStep) * dm;
        e.dmg = Math.floor(eb.bossDmg * ddmg); e.gold = 16; e.bossPhase = 1; e.shockT = 3.2; e.attackT = 2.3;
        e.hasShield = kind === 7 || kind === 9;
        e.x = ROOM_W * 0.5; e.y = ROOM_H * 0.3;
      } else if (kind === 10) {
        e.radius = 54; e.speed = 140; e.hp = eb.finalBossHp * DANGER_HP[g.danger];
        e.dmg = Math.floor(eb.finalBossDmg * ddmg); e.gold = 30; e.bossPhase = 1;
        e.attackT = hasEnemyCard(1) ? 1.20 : 1.60; e.shockT = 3.4; e.tntDropT = 6.5; e.hasShield = true;
        e.x = ROOM_W * 0.5; e.y = ROOM_H * 0.3;
      }
      if (!e.isFlying) {
        resolvePillarPush(curRoom(), e, 44);
        resolvePlatformWalls(curRoom(), e, 0, 44);
      }
      if (hasEnemyCard(0)) { e.hp *= 1.18; if (kind === 2) e.hasShield = true; }
      if (hasEnemyCard(2)) { e.speed *= 1.16; e.dmg = Math.floor(e.dmg * 1.15); }
      if (hasEnemyCard(1) && kind === 3) e.attackT = 1.8;
      e.maxHp = e.hp;
      g.enemies.push(e);
      if (e.spawnT > 0) spawnRing(e.x, e.y, e.radius * 2, "#f43f5e", 0.42);
      return e;
    }

    function spawnWaveEnemies(cnt) {
      const rm = curRoom();
      const spawnPos = (allowPillarSkip) => {
        let sx = randf(220, ROOM_W - 220), sy = randf(200, ROOM_H - 200);
        if (Math.hypot(sx - g.px, sy - g.py) < 280) sy = g.py > ROOM_H * 0.5 ? 220 : ROOM_H - 220;
        if (!allowPillarSkip && pointInPillar(rm, sx, sy, 48)) sx += 180;
        return [sx, sy];
      };
      for (let i = 0; i < cnt; i += 1) {
        const allowBrute = g.floorNum >= 2 || cnt >= 4;
        const k = g.floorNum === 1 ? (i % 3 === 2 ? 3 : (allowBrute && i === 1 ? 1 : 0))
          : g.floorNum <= 3 ? (i === 0 ? 1 : (i % 3 === 0 ? 3 : (i % 2 === 0 ? 2 : 0)))
          : (i % 4 === 0 ? 1 : (i % 4 === 1 ? 2 : (i % 4 === 2 ? 3 : 0)));
        const [sx, sy] = spawnPos(false);
        spawnEnemy(k, sx, sy);
      }
      // Aerial wingman escort: dash-only flying creatures unlock after Floor 2 Boss (Sky-Blink)
      if (hasMechanic("skyBlink") && cnt >= 4) {
        const [fx1, fy1] = spawnPos(true);
        spawnEnemy(4, fx1, fy1);
        if (g.floorNum >= 2 && cnt >= 5) {
          const [fx2, fy2] = spawnPos(true);
          spawnEnemy(5, fx2, fy2);
        }
      }
    }

    function enterRoom(nx, ny, fromDir, nz) {
      g.roomX = nx; g.roomY = ny;
      if (typeof nz === "number" && nz >= 0 && nz < GRID_LAYERS) {
        g.roomZ = nz;
        g.rooms = g.rooms3d[g.roomZ];
      }
      const rm = curRoom();
      rm.visited = true;
      if (rm.type === ROOM_BOSS && !rm.cleared && rm.bossDefeated !== true) {
        g.bossIntroPending = true;
      }
      g.pickups.forEach((pk) => {
        if (pk && pk.vacuum) {
          if (pk.kind === 0) { g.gold += pk.val; g.totalGoldEarned += pk.val; }
          else { g.hp = Math.min(g.maxHp, g.hp + pk.val); }
        }
      });
      g.enemies = []; g.projs = []; g.eprojs = []; g.shocks = []; g.pickups = []; g.cores = []; g.crates = [];
      g.bloodDrops = []; g.bloodPuddles = [];
      g.groundCampT = 0;
      g.qte = { active: false, btn: 0, timer: 0, srcUid: 0 };

      if (fromDir === 4 && rm.stairDown) {
        g.px = rm.stairDown.x + 88; g.py = rm.stairDown.y; g.pz = 0; g.pvz = 0; g.camZ = 0;
        setBanner("▲ " + (LAYER_NAMES[g.roomZ] || "UPPER") + " — UPPER ROOM!", 2.2);
      } else if (fromDir === 5 && rm.stairUp) {
        g.px = rm.stairUp.x - 88; g.py = rm.stairUp.y; g.pz = rm.stairUp.z; g.pvz = 0; g.camZ = Math.max(0, g.pz - 22);
        setBanner("▼ " + (LAYER_NAMES[g.roomZ] || "LOWER") + "!", 2.0);
      } else if (fromDir === 0) { g.px = ROOM_W * 0.5; g.py = ROOM_H - 120; g.pz = 0; g.pvz = 0; g.camZ = 0; }
      else if (fromDir === 1) { g.px = 120; g.py = ROOM_H * 0.5; g.pz = 0; g.pvz = 0; g.camZ = 0; }
      else if (fromDir === 2) { g.px = ROOM_W * 0.5; g.py = 120; g.pz = 0; g.pvz = 0; g.camZ = 0; }
      else if (fromDir === 3) { g.px = ROOM_W - 120; g.py = ROOM_H * 0.5; g.pz = 0; g.pvz = 0; g.camZ = 0; }
      else { g.pz = 0; g.pvz = 0; g.camZ = 0; }
      g.pvx = 0; g.pvy = 0;
      g.groundZ = groundZAt(rm, g.px, g.py, g.pz); g.airHeight = Math.max(0, g.pz - g.groundZ); g.onGround = true;
      g.blinkSnapAnchorIdx = -1; g.hoverSkyAnchorIdx = -1; g.blinkTz = 0;
      g.lastSafeX = g.px; g.lastSafeY = g.py;
      g.camX = clamp(g.px - VIEW_W * 0.5, 0, ROOM_W - VIEW_W);
      g.camY = clamp(g.py - VIEW_H * 0.5, 0, ROOM_H - VIEW_H);
      g.invuln = 0.55;

      if (rm.type === ROOM_COMBAT && !rm.cleared && !rm.spawned) {
        rm.spawned = true;
        drawRoomHand();
        if (g.heroIdx === 0 && hasHeroTrait()) { g.flowStacks = Math.max(g.flowStacks, 1); g.flowT = Math.max(g.flowT, 5.0); }
        const extra = (hasEnemyCard(4) ? 1 : 0) + (rm.zone || 0);
        spawnCrate(ROOM_W * 0.5, ROOM_H * 0.5, CRATE_TNT, false);
        spawnCrate(ROOM_W * 0.25, ROOM_H * 0.72, CRATE_GOLD, false);
        spawnCrate(ROOM_W * 0.75, ROOM_H * 0.28, CRATE_GOLD, false);
        if (rm.isEliteRoom) {
          const eg = spawnEnemy(1, ROOM_W * 0.5, ROOM_H * 0.34);
          if (eg) { eg.isElite = true; eg.maxHp *= 1.45; eg.hp = eg.maxHp; eg.gold = 8; }
          spawnWaveEnemies(Math.min(6, 3 + Math.min(2, g.floorNum - 1)) + Math.min(1, rm.zone || 0));
          setBanner("★ ELITE GUARDIAN ROOM! DEFEAT FOR RARE+ GEAR!", 2.8);
        } else if (rm.objType === OBJ_VIP) {
          const vip = spawnEnemy(1, ROOM_W * 0.5, ROOM_H * 0.36);
          if (vip) { vip.isVip = true; vip.maxHp *= 1.55; vip.hp = vip.maxHp; vip.gold = 6; }
          spawnWaveEnemies(3 + Math.min(4, g.floorNum) + extra);
          setBanner("OBJECTIVE: ELIMINATE HVT CAPTAIN!", 2.4);
        } else {
          spawnWaveEnemies(Math.min(8, 3 + g.floorNum + extra));
          if (rm.hasSeal && !rm.sealBroken) setBanner("♦ RELAY SEAL ROOM! CLEAR TO UNSEAL BOSS", 2.4);
          else if (rm.objType === OBJ_KOTH) setBanner("OBJECTIVE: HOLD THE HILL TO 100%!", 2.4);
          else if (rm.objType === OBJ_BEACONS) setBanner("OBJECTIVE: ACTIVATE ALL 3 BEACONS!", 2.4);
          else if (rm.objType === OBJ_SURVIVE) setBanner("OBJECTIVE: SURVIVE 14s (EXECUTES CUT TIME)!", 2.4);
        }
      } else if (rm.type === ROOM_BOSS && !rm.cleared && !rm.spawned) {
        rm.spawned = true;
        drawRoomHand();
        if (g.heroIdx === 0 && hasHeroTrait()) { g.flowStacks = Math.max(g.flowStacks, 1); g.flowT = Math.max(g.flowT, 5.0); }
        spawnCrate(ROOM_W * 0.28, ROOM_H * 0.58, CRATE_TNT, true);
        spawnCrate(ROOM_W * 0.72, ROOM_H * 0.58, CRATE_TNT, true);
        if (g.floorNum === MAX_FLOORS) {
          spawnEnemy(10, ROOM_W * 0.5, ROOM_H * 0.3);
          g.strategistProto = PROTO_AEGIS;
          g.strategistProtoT = 7;
          if (!g.demoMode && !opts.skipCutscenes && !g.cutscenesSeen.includes(3)) {
            startCutscene(3, "playing", false);
          } else {
            setBanner("FINAL BOSS: THE STEWARD AI", 2.8);
          }
        } else {
          spawnEnemy(7 + ((g.floorNum - 1) % 3), ROOM_W * 0.5, ROOM_H * 0.3);
          setBanner(`BOSS: ${BOSS_NAMES[g.floorNum - 1]}`, 2.4);
        }
        onSfx("bossAlert");
      } else if (rm.type === ROOM_TREASURE && !rm.rewardTaken) setBanner("TREASURE [A]  |  SKY-COURSE LORE RELIC ABOVE!", 2.6);
      else if (rm.type === ROOM_SHOP) setBanner("MERCHANT - PRESS [A] TO SHOP", 2.2);
      else if (rm.type === ROOM_FORGE) setBanner("FORGE ANVIL - PRESS [A] TO UPGRADE GEAR", 2.2);
      else if (rm.type === ROOM_SHRINE && !rm.rewardTaken) setBanner("CHALLENGE SHRINE - STEP TO START AMBUSH!", 2.2);
      else if (rm.type === ROOM_HEAL) setBanner(!rm.rewardTaken ? "SANCTUARY ALTAR - STAND BY PILLAR OR PRESS [A] TO HEAL" : "SANCTUARY ALTAR - DEPLETED", 2.4);
    }

    function rollShopSlots() {
      g.shop = [];
      for (let i = 0; i < MAX_SHOPS; i += 1) {
        if (i === 0) {
          const gear = rollGear(SLOT_SIDEARM, g.floorNum, RAR_RARE);
          g.shop.push({ kind: 0, gear, price: 44 + gear.rarity * 14, sold: false, label: gear.name, sub: `${RARITY_NAMES[gear.rarity]} ${SLOT_NAMES[gear.slot]}` });
        } else if (i === 1 || i === 2) {
          const gear = rollGear(i === 1 ? SLOT_ARMOR : (randInt(2) === 0 ? SLOT_BOOTS : SLOT_CHARM), g.floorNum, RAR_RARE);
          g.shop.push({ kind: 0, gear, price: 38 + gear.rarity * 14, sold: false, label: gear.name, sub: `${RARITY_NAMES[gear.rarity]} ${SLOT_NAMES[gear.slot]}` });
        } else {
          g.shop.push({ kind: 1, gear: null, price: 32, sold: false, label: "Elixir Vial", sub: "Heal +55 HP" });
        }
      }
      g.floorShopRolled = true;
    }

    function openShop() { if (!g.floorShopRolled) rollShopSlots(); g.menuSel = 0; setPhase("shop"); }
    function buyShopSlot(idx) {
      if (idx < 0 || idx >= g.shop.length) return false;
      const sl = g.shop[idx];
      if (sl.sold) return false;
      if (g.gold < sl.price) { onSfx("hurt"); setBanner("NOT ENOUGH GOLD", 1.2); return false; }
      g.gold -= sl.price; sl.sold = true; g.shopBuys += 1;
      if (sl.kind === 1) {
        g.hp = Math.min(g.maxHp, g.hp + 55);
        setBanner("ELIXIR DRANK! +55 HP", 1.6);
      } else {
        const it = sl.gear;
        const cur = g.equipped[it.slot];
        const delta = it.score - (cur ? cur.score : 0);
        if (it.slot === SLOT_SIDEARM || !cur || delta > 0) {
          g.gearDropped += 1; g.gearEquipped += 1;
          g.equipped[it.slot] = it;
          if (cur && cur.valid) {
            if (g.bag.length < BAG_SIZE) g.bag.push(cur);
            else { g.gold += cur.salvageVal; g.totalGoldEarned += cur.salvageVal; }
          }
          recomputeStats(false);
          setBanner(`EQUIPPED ${it.name}! (${delta >= 0 ? "+" : ""}${delta} PWR)`, 2.2);
        } else {
          addGearToBag(it);
        }
      }
      onSfx("shopBuy");
      return true;
    }

    function rollEvoChoices() {
      g.evoChoices = [0, 4, 8];
    }
    function applyEvo(eid) { return unlockTech(eid); }

    function startRun(runOpts = {}) {
      if (typeof runOpts.heroIdx === "number") g.heroIdx = clamp(runOpts.heroIdx, 0, HEROES.length - 1);
      if (typeof runOpts.danger === "number") g.danger = clamp(runOpts.danger, 0, 5);
      const instantBoss = Boolean(runOpts.instantBoss);
      const seed = Number(runOpts.seed) || opts.seed || (Date.now() >>> 0);
      g.runSeed = seed;
      rng = makeRng(seed);
      vfxRng = makeRng((((seed || 1337) ^ 0x9e3779b9) >>> 0) || 1);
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
        if (typeof runOpts.presetIdx === "number") selectPreset(runOpts.presetIdx);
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
      syncComplexityTier();
      g.roomHand = []; g.roomFusion = -1; g.enemyHand = []; g.duelBannerT = 0;
      g.trapArmed = false; g.trapCooldown = 0; g.trapFlashT = 0; g.trapFlashText = ""; g.roomShieldHp = 0;
      g.cardsDrawn = 0; g.fusionsTriggered = 0; g.trapsSprung = 0; g.summonHits = 0; g.enemyCardsFaced = 0;
      g.equipped = [
        makeStarterGear(SLOT_SIDEARM, h.startGun),
        makeStarterGear(SLOT_ARMOR, 0),
        makeStarterGear(SLOT_BOOTS, 0),
        makeStarterGear(SLOT_CHARM, 0),
      ];
      g.bag = [];
      g.invSel = 0; g.forgeSel = 0;
      g.maxHp = h.hp; recomputeStats(true); g.hp = g.maxHp;
      g.gold = instantBoss ? 120 : 12; g.totalGoldEarned = g.gold;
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
      g.blinkLvl = instantBoss ? 4 : 1; g.blinkXp = 0; g.blinkXpNext = 8 + g.blinkLvl * 8;
      syncBlinkCaps(); g.blinkCharges = g.blinkMaxCharges; g.blinkRechargeT = 0; g.blinkFlashT = 0;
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
      g.hitStopT = 0;
      g.heroSpringY = { value: 1, velocity: 0 };
      g.heroSpringX = { value: 1, velocity: 0 };
      g.swingKillCount = 0;
      g.swingKillResetT = 0;
      g.bossIntroPending = false;
      director.reset();
      g.activeJournalNote = null;
      g.healAltarsUsed = 0;
      g.loreCollectedRun = 0; g.bossDropsClaimed = 0;
      g.skyCoursesCleared = 0; g.stepDustT = 0; g.stairsTraversed = 0;
      g.groundZ = 0; g.airHeight = 0; g.onGround = true; g.camZ = 0; g.blinkSnapAnchorIdx = -1; g.hoverSkyAnchorIdx = -1; g.blinkTz = 0; g.skyChargeT = 0; g.skyGlideGraceT = 0;
      g.parts = []; g.rings = []; g.texts = []; g.ghosts = []; g.shop = [];

      if (instantBoss) {
        g.techs[0] = 1; g.techs[4] = 1; g.techs[8] = 1; g.techs[9] = 1;
        g.equipped[SLOT_ARMOR] = rollGear(SLOT_ARMOR, MAX_FLOORS, RAR_EPIC);
        g.equipped[SLOT_BOOTS] = rollGear(SLOT_BOOTS, MAX_FLOORS, RAR_EPIC);
        recomputeStats(true); g.hp = g.maxHp;
        generateFloor(MAX_FLOORS, (seed + MAX_FLOORS * 101) >>> 0);
        for (let z = GRID_LAYERS - 1; z >= 0; z -= 1) {
          for (let y = 0; y < GRID_SZ; y += 1) for (let x = 0; x < GRID_SZ; x += 1) {
            if (g.rooms3d[z][y][x].type === ROOM_BOSS) { enterRoom(x, y, 0, z); setPhase("playing"); return; }
          }
        }
      }
      generateFloor(1, (seed + 101) >>> 0);
      if (!runOpts.skipCutscene && !opts.skipCutscenes && !runOpts.demoLaunch) {
        startCutscene(0, "playing", false);
      } else {
        setPhase("playing");
        setBanner(BIOMES[0].fullName, 2.2);
      }
    }

    function hurtPlayer(dmg) {
      if (g.invuln > 0 || g.phase !== "playing") return;
      let incoming = dmg * (100 / (100 + g.armor * 9));
      if (g.execStumbleT > 0) incoming *= (BAL.failedExecVulnMult || 1.35);
      if (hasRoomCard(4) && g.golemShieldCd <= 0) {
        g.golemShieldCd = 4.5;
        spawnRing(g.px, g.py, 76, "#94a3b8", 0.3);
        spawnText(g.px, g.py - g.pz - 52, "GOLEM BLOCK!", "#cbd5e1");
        g.invuln = 0.45;
        if (hasAegisThorns()) triggerAegisThorns(g.px, g.py);
        return;
      }
      if (g.roomShieldHp > 0) {
        const absorb = Math.min(g.roomShieldHp, incoming);
        g.roomShieldHp -= absorb;
        incoming -= absorb;
        if (absorb > 0 && hasAegisThorns()) triggerAegisThorns(g.px, g.py);
      }
      g.hp = Math.max(0, g.hp - incoming);
      g.invuln = BAL.hurtInvuln || 0.42; g.pFlash = 0.22; g.shake = 9;
      onSfx("hurt");
      if (hasRoomCard(14)) triggerRoomTrap("hurt");
      else if (hasRoomCard(16) && g.hp < g.maxHp * 0.65) triggerRoomTrap("low-hp");
      if (g.hp <= 0) {
        if (g.techs[11] && !g.breathUsedFloor) {
          g.breathUsedFloor = true; g.hp = g.maxHp * 0.5; g.invuln = 1.6; g.blinkCharges = g.blinkMaxCharges;
          setBanner("SECOND BREATH ACTIVATED!", 1.8); spawnRing(g.px, g.py, 210, EVO_COLORS[2], 0.45);
          return;
        }
        g.menuSel = 0;
        recordRoundEnded(false);
        setPhase("gameover");
        onSfx("gameOver");
      }
    }

    function damageEnemy(e, raw, kb, kbAng, label, fromBlink, srcX = g.px, srcY = g.py, isPlunge = false, allowChain = true) {
      if (!e || e.hp <= 0 || e.spawnT > 0) return;
      if (e.dashOnly && !fromBlink) {
        spawnParts(e.x, e.y, "#67e8f9", 3, 120, e.z || 0);
        if ((e.deflectTxtCd || 0) <= 0) {
          e.deflectTxtCd = 0.65;
          spawnText(e.x, e.y, "DASH ONLY!", "#67e8f9", (e.z || 0) + 34);
          onSfx("scrap");
        }
        return;
      }
      const isCrit = randInt(100) < sumGearCrit();
      let d = raw * (isCrit ? 1.65 : 1);
      let tag = label;
      let ax = e.x - srcX, ay = e.y - srcY;
      const al = Math.hypot(ax, ay);
      let backstab = false, guarded = false;
      if (al > 1) {
        ax /= al; ay /= al;
        const dotFace = ax * Math.cos(e.facingAng) + ay * Math.sin(e.facingAng);
        if (dotFace > 0.35) {
          backstab = true; d *= 1.55; g.backstabs += 1;
          if (e.hasShield && e.shieldBrokenT <= 0) e.shieldBrokenT = 2.6;
          tag = "BACKSTAB!";
        } else if (e.hasShield && e.shieldBrokenT <= 0 && !isPlunge && dotFace < -0.25) {
          guarded = true; d *= 0.45; tag = "GUARDED!";
        }
      }
      if (isPlunge && !guarded) {
        d *= 1.35; e.stunT = Math.max(e.stunT, 1.1);
        if (e.hasShield) e.shieldBrokenT = 2.4;
        g.plungeCrits += 1; tag = "PLUNGE CRIT!";
      }
      // Cryo Shatter Synergy: hitting a Chilled enemy with Execute, Slash, or Crit
      const isHeavyHit = Boolean(fromBlink || isCrit || isPlunge || tag === "BACKSTAB!");
      if (allowChain && e.slowT > 0 && isHeavyHit && (hasFusion(1) || getCryoSourceCount() >= 1)) {
        const strongCryo = Boolean(hasFusion(1) || getCryoSourceCount() >= 2);
        const elemMult = (g.heroIdx === 3 && hasHeroTrait()) ? 1.20 : 1.0;
        const shMult = (strongCryo ? 1.65 : 1.30) * getBranchMasteryMult(0) * elemMult;
        d *= shMult;
        tag = "CRYO SHATTER!";
        if (strongCryo) {
          e.slowT = Math.max(0, e.slowT - 0.8);
          spawnRing(e.x, e.y, 150, "#67e8f9", 0.34);
          const novaDmg = Math.round(28 * (1 + (g.floorNum - 1) * 0.24) * getBranchMasteryMult(0));
          for (const o of g.enemies.slice()) {
            if (o && o !== e && o.hp > 0 && o.spawnT <= 0 && Math.hypot(o.x - e.x, o.y - e.y) < 150 + o.radius) {
              o.slowT = 2.6;
              o.exposedT = 4.0;
              damageEnemy(o, novaDmg, 160, Math.atan2(o.y - e.y, o.x - e.x), "SHATTER!", false, e.x, e.y, false, false);
            }
          }
        }
      }
      // Solar Flare Fuel on Rail Lance Crits
      if (allowChain && isCrit && currentGunId() === 3 && getSolarSourceCount() >= 1) {
        applyBurnStack(e, 1);
      }
      if (e.kind === 10 && g.cores.some((c) => c.hp > 0)) d *= 0.35;
      if (kb > 0 && g.techs[6]) kb *= 1.75;

      e.hp -= d; e.hitFlash = 0.1;
      if (kb > 0 && !guarded) {
        const res = e.kind >= 7 ? 0.15 : (e.kind === 1 ? 0.42 : 1);
        e.kbX += Math.cos(kbAng) * kb * res; e.kbY += Math.sin(kbAng) * kb * res;
      }
      const txt = tag || (isCrit ? `${Math.round(d)}!` : `${Math.round(d)}`);
      spawnText(e.x, e.y - e.radius - 14, txt, backstab ? "#facc15" : (guarded ? "#94a3b8" : ((tag || isCrit) ? "#38bdf8" : "#f8fafc")));

          if (e.kind === 10 && e.hp > 0 && e.bossPhase === 1 && e.hp / e.maxHp <= 0.65) {
        e.bossPhase = 2; g.shake = 12; g.hitstop = 0.05; g.hitStopT = Math.max(g.hitStopT || 0, 0.065);
        director.triggerKillCam(e.x, e.y, { label: "PHASE 2 BREAK!", accent: "#f97316", dur: 0.42 });
        g.cores = [0, 1, 2, 3].map((c) => ({ x: e.x, y: e.y, hp: 260 * DANGER_HP[g.danger], maxHp: 260 * DANGER_HP[g.danger], angOff: c * (PI * 0.5), hitFlash: 0 }));
        if (hasRoomCard(17)) triggerRoomTrap("boss-p2");
        setBanner("PHASE 2: SHATTER ALL 4 TACTICAL PYLONS!", 2.8); onSfx("bossPhase");
      } else if (e.kind === 10 && e.hp > 0 && e.bossPhase === 2 && e.hp / e.maxHp <= 0.3) {
        e.bossPhase = 3; e.speed *= 1.24; g.shake = 16; g.hitStopT = Math.max(g.hitStopT || 0, 0.075);
        director.triggerKillCam(e.x, e.y, { label: "OVERDRIVE!", accent: "#facc15", dur: 0.46 });
        setBanner("PHASE 3: GRANDMASTER OVERDRIVE!", 2.4); onSfx("bossPhase");
      }

      if (e.hp <= 0) {
        e.hp = 0; g.kills += 1; g.combo = Math.min(5, g.combo + 1);
        if (g.combo > g.maxCombo) g.maxCombo = g.combo;
        g.comboT = 3.5;
        g.score += (e.kind === 10 ? 8000 : (e.kind >= 7 ? 1800 : 120)) * g.combo;
        const gdrop = Math.round(e.gold * (1 + getGoldFindPct() / 100));
        if (fromBlink) {
          spawnBloodBurst(e.x, e.y, e.kind === 10 ? 28 : 14, 240, e.isFlying ? (e.z || 0) : 0);
        }
        spawnParts(e.x, e.y, fromBlink ? "#38bdf8" : "#f97316", e.kind == 10 ? 48 : 12, 230);
        spawnPickup(e.x, e.y, 0, gdrop);
        g.swingKillCount = (g.swingKillCount || 0) + 1;
        g.swingKillResetT = 0.55;
        if (g.swingKillCount === 2) {
          g.hitStopT = Math.max(g.hitStopT || 0, 0.048);
          director.triggerKillCam(e.x, e.y, { label: "MULTI-KILL!", accent: "#fde047", dur: 0.34 });
        } else if (e.kind >= 7) {
          g.hitStopT = Math.max(g.hitStopT || 0, 0.075);
          director.triggerKillCam(e.x, e.y, { label: "WARDEN DOWN!", accent: "#38bdf8", dur: 0.48 });
        } else if (fromBlink) {
          g.hitStopT = Math.max(g.hitStopT || 0, 0.036);
        }
        if (fromBlink) {
          g.blinkKills += 1;
          g.blinkChain += 1;
          g.blinkChainT = 3.2;
          if (g.blinkChain >= 2) {
            g.blinkChainKills += 1;
            spawnText(e.x, e.y - e.radius - 36, `CHAIN x${g.blinkChain}!`, "#facc15");
          }
          gainBlinkXp(2);
          g.hp = Math.min(g.maxHp, g.hp + BAL.execKillHeal + sumGearLifesteal());
          if (g.techs[2] || g.techs[3] || hasFusion(0)) {
            g.blinkCharges = g.blinkMaxCharges;
            g.blinkRechargeT = 0;
          } else {
            g.blinkCharges = Math.min(g.blinkMaxCharges, g.blinkCharges + 1);
          }
          // Phantom T4: Reaper's Mark auto-Exposes nearest foe within 260px on Execute kill
          if (g.techs[3]) {
            let best = null, bd = 260;
            for (const o of g.enemies) {
              if (o !== e && o.hp > 0 && o.spawnT <= 0) {
                const od = Math.hypot(o.x - e.x, o.y - e.y);
                if (od < bd) { bd = od; best = o; }
              }
            }
            if (best) best.exposedT = 4.0;
          }
          if (allowChain && g.blinkLvl >= 3) {
            spawnRing(e.x, e.y, 130, "#38bdf8", 0.32);
            const chDmg = Math.round(28 * (1 + (g.floorNum - 1) * 0.18) * getBranchMasteryMult(0));
            for (const o of g.enemies.slice()) {
              if (o && o !== e && o.hp > 0 && o.spawnT <= 0 && Math.hypot(o.x - e.x, o.y - e.y) < 130) {
                damageEnemy(o, chDmg, 180, Math.atan2(o.y - e.y, o.x - e.x), "CHAIN!", false, e.x, e.y, false, false);
              }
            }
          }
        }
        if (e.isVip && curRoom().objType === OBJ_VIP && !curRoom().cleared) {
          completeRoomObjective(curRoom(), OBJ_VIP);
        }
        if (e.kind >= 7 && e.kind <= 9) {
          const rmBoss = curRoom();
          g.bossDefeatedFloor = true; rmBoss.cleared = true; g.eprojs = []; g.shocks = [];
          g.bossesDefeatedRun = (g.bossesDefeatedRun || 0) + 1;
          if (g.progression) g.progression.seasonBossesSlain = (g.progression.seasonBossesSlain || 0) + 1;
          let unlockTxt = "";
          if (!g.demoMode && g.progression) {
            const prevCleared = g.progression.highestBossCleared || 0;
            if (g.floorNum > prevCleared) {
              g.progression.highestBossCleared = Math.min(10, g.floorNum);
              g.runBossUnlockLevel = Math.max(g.runBossUnlockLevel || 0, g.floorNum);
              syncComplexityTier();
              const ms = getMilestoneForLevel(Math.min(9, g.floorNum));
              if (ms) {
                g.recentUnlock = {
                  level: ms.level, id: ms.id, name: ms.name,
                  unlockSummary: ms.unlockSummary, grindTip: ms.grindTip, timer: 6.5,
                };
                unlockTxt = "UNLOCKED: " + ms.name.toUpperCase() + "! ";
              }
              if (g.floorNum === 4 && g.deckMode === "season" && g.progression.seasonDeck.length === 0) {
                g.pendingBossUnlockDraft = true;
              }
              if (g.floorNum === 5) {
                g.skillPts += 2;
              }
              notifyProgression();
            }
          }
          rmBoss.bossDrop = { active: true, claimed: false, x: ROOM_W * 0.38, y: ROOM_H * 0.5, powerupId: (g.floorNum - 1) % FLOOR_POWERUPS.length };
          if (g.floorNum < MAX_FLOORS) {
            rmBoss.portal = { active: true, x: ROOM_W * 0.62, y: ROOM_H * 0.5, targetFloor: g.floorNum + 1 };
          }
          spawnRing(rmBoss.bossDrop.x, rmBoss.bossDrop.y, 130, "#facc15", 0.48);
          if (unlockTxt) {
            setBanner("BOSS SLAIN! " + unlockTxt + "CLAIM PEDESTAL [A]", 4.8);
          } else {
            setBanner((g.deckMode === "season" && hasMechanic("deck")) ? "BOSS SLAIN! +1 SEASON CARD DRAFT EARNED! WALK TO PEDESTAL [A]" : "BOSS DEFEATED! WALK TO PEDESTAL [A] FOR LOOT & PORTAL!", 4.2);
          }
          onSfx("levelUp");
        } else if (e.kind === 10) {
          g.strategistDefeated = true; curRoom().cleared = true; g.cores = []; g.eprojs = []; g.shocks = [];
          g.bossesDefeatedRun = (g.bossesDefeatedRun || 0) + 1;
          if (g.progression) {
            g.progression.seasonBossesSlain = (g.progression.seasonBossesSlain || 0) + 1;
            if (!g.demoMode && (g.progression.highestBossCleared || 0) < 10) {
              g.progression.highestBossCleared = 10;
              g.runBossUnlockLevel = 9;
            }
          }
          g.menuSel = 0;
          recordRoundEnded(true);
          if (!g.demoMode && !opts.skipCutscenes) {
            startCutscene(4, "victory", false);
          } else {
            setPhase("victory");
          }
          onSfx("victory");
        }
      }
      compactInPlace(g.enemies, (x) => x.hp > 0);
    }

    function detonateTnt(c) {
      const idx = g.crates.indexOf(c);
      if (idx < 0) return;
      g.crates.splice(idx, 1); g.tntDetonations += 1; g.cratesSmashed += 1; g.shake = 14; g.hitstop = 0.04;
      spawnRing(c.x, c.y, 210, "#f97316", 0.42); spawnParts(c.x, c.y, "#fb923c", 24, 290);
      spawnText(c.x, c.y - 28, "BOOM! 260", "#facc15"); onSfx("explosion");
      for (const e of [...g.enemies]) if (e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - c.x, e.y - c.y) < 210 + e.radius) {
        damageEnemy(e, 260, 520, Math.atan2(e.y - c.y, e.x - c.x), "TNT!", false, c.x, c.y, true);
      }
    }
    function hitCrate(c) {
      if (!c) return;
      c.hitFlash = 0.12;
      if (c.kind === CRATE_GOLD) {
        const idx = g.crates.indexOf(c); if (idx >= 0) g.crates.splice(idx, 1);
        g.cratesSmashed += 1; spawnParts(c.x, c.y, "#facc15", 12, 180); spawnPickup(c.x, c.y, 0, 8 + randInt(6));
        if (randInt(100) < 16) addGearToBag(rollGear(-1, g.floorNum, RAR_COMMON));
        else if (randInt(100) < 40) spawnPickup(c.x + 12, c.y, 1, 18);
        onSfx("scrap");
      } else if (c.kind === CRATE_TNT && c.fuseT <= 0) { c.fuseT = 1.4; spawnText(c.x, c.y - 26, "3..2..1..", "#f87171"); onSfx("hit"); }
    }

    function updateBlinkTarget() {
      const rm = curRoom();
      const maxR = getBlinkRange();
      const moveMag = Math.hypot(g.moveX, g.moveY);
      let ax, ay;
      if (moveMag > 0.15) {
        ax = g.moveX;
        ay = g.moveY;
      } else if (g.aimActive && Math.hypot(g.aimX, g.aimY) > 0.15) {
        ax = g.aimX;
        ay = g.aimY;
      } else {
        ax = Math.cos(g.pAngle);
        ay = Math.sin(g.pAngle);
      }
      let len = Math.hypot(ax, ay); if (len < 0.05) { ax = Math.cos(g.pAngle); ay = Math.sin(g.pAngle); len = 1; }
      ax /= len; ay /= len;
      const pt = { x: clamp(g.px + ax * maxR, WALL_T + 34, ROOM_W - WALL_T - 34), y: clamp(g.py + ay * maxR, WALL_T + 34, ROOM_H - WALL_T - 34) };
      g.blinkSnapUid = 0;
      g.blinkSnapAnchorIdx = -1;
      let bestD = 9999;
      let nearestGroundDist = 9999;
      for (const e of g.enemies) {
        if (e.hp <= 0 || e.spawnT > 0) continue;
        const vx = e.x - g.px, vy = e.y - g.py, d = Math.hypot(vx, vy);
        if (!e.isFlying && d < nearestGroundDist) nearestGroundDist = d;
        const effMax = e.isFlying ? maxR + 78 : maxR + 56;
        const minDot = e.isFlying ? 0.54 : 0.62;
        if (d > effMax || d < 0.01) continue;
        const align = d < 8 ? 1.0 : (vx * ax + vy * ay) / d;
        if (align > minDot && d < bestD) {
          bestD = d;
          const behind = e.hasShield ? e.radius + 26 : 0;
          pt.x = clamp(e.x + Math.cos(e.facingAng + PI) * behind, WALL_T + 34, ROOM_W - WALL_T - 34);
          pt.y = clamp(e.y + Math.sin(e.facingAng + PI) * behind, WALL_T + 34, ROOM_H - WALL_T - 34);
          g.blinkSnapUid = e.uid;
        }
      }
      if (g.blinkSnapUid === 0 && rm.skyAnchors && rm.skyAnchors.length > 0) {
        const airborne = (g.airHeight || 0) > 10 || g.pz > 24;
        const allowGroundSnap = airborne || nearestGroundDist > 130;
        if (allowGroundSnap) {
          let bestAD = 9999;
          let pickAi = -1;
          if (g.hoverSkyAnchorIdx >= 0 && rm.skyAnchors[g.hoverSkyAnchorIdx] && rm.skyAnchors[g.hoverSkyAnchorIdx].cooldown <= 0) {
            pickAi = g.hoverSkyAnchorIdx;
          }
          if (pickAi < 0) {
            const reqDot = airborne ? 0.32 : 0.72;
            for (let ai = 0; ai < rm.skyAnchors.length; ai += 1) {
              const anc = rm.skyAnchors[ai];
              if (!anc || anc.cooldown > 0) continue;
              const vx = anc.x - g.px, vy = anc.y - g.py, d = Math.hypot(vx, vy);
              if (d > maxR + 120 || d < 12) continue;
              if (Math.abs(anc.z - g.pz) > 240) continue;
              if ((vx * ax + vy * ay) / d > reqDot && d < bestAD) {
                bestAD = d;
                pickAi = ai;
              }
            }
          }
          if (pickAi >= 0) {
            const anc = rm.skyAnchors[pickAi];
            pt.x = anc.x;
            pt.y = anc.y;
            g.blinkTz = anc.z;
            g.blinkSnapAnchorIdx = pickAi;
          }
        }
      }
      resolvePillarPush(rm, pt, 28);
      g.blinkTx = pt.x; g.blinkTy = pt.y;
      if (g.blinkSnapAnchorIdx < 0) {
        const snapFoe = g.blinkSnapUid ? g.enemies.find((e) => e.uid === g.blinkSnapUid && e.isFlying) : null;
        if (snapFoe) {
          g.blinkTz = Math.max(0, snapFoe.z || 0);
        } else {
          const probeZ = g.pz > 6 ? Math.max(g.pz + 42, 80) : Math.max(g.pz + 20, 72);
          const tz = groundZAt(rm, pt.x, pt.y, probeZ);
          g.blinkTz = g.pz > 6 ? Math.max(g.pz, tz) : tz;
        }
      }
    }

    function completeRoomObjective(rm, objType) {
      if (!rm || rm.cleared) return;
      rm.cleared = true; rm.objDone = true; rm.wavesLeft = 0;
      g.roomsCleared += 1; g.gold += 6; g.totalGoldEarned += 6;
      if (rm.type === ROOM_COMBAT) g.hp = Math.min(g.maxHp, g.hp + BAL.roomClearHeal);
      if (hasMechanic("techForge") && g.roomsCleared % 2 === 0) g.skillPts += 1;
      g.enemies = []; g.eprojs = []; g.shocks = [];
      for (let pi = 0; pi < g.pickups.length; pi += 1) {
        const pk = g.pickups[pi];
        if (!pk) continue;
        pk.vacuum = true;
        pk.vacuumT = 0;
        pk.life = Math.max(pk.life || 0, 1.5);
      }
      let sealBanner = "";
      if (rm.hasSeal && !rm.sealBroken) {
        rm.sealBroken = true;
        g.floorSealsBroken = (g.floorSealsBroken || 0) + 1;
        g.gold += 15; g.totalGoldEarned += 15;
        addGearToBag(rollGear(-1, g.floorNum, g.floorNum >= 2 ? RAR_RARE : RAR_COMMON));
        sealBanner = g.floorSealsBroken >= g.floorSealsRequired
          ? "★ ALL RELAY SEALS SHATTERED! BOSS CHAMBER UNSEALED!"
          : ("♦ RELAY SEAL " + String(g.floorSealsBroken) + "/" + String(g.floorSealsRequired) + " SHATTERED! +15G");
        onSfx("levelUp");
      }
      if (rm.isEliteRoom) {
        g.gold += 18; g.totalGoldEarned += 18;
        const minRar = (g.floorNum >= 4 || hasMechanic("vaultOverclock")) ? RAR_EPIC : RAR_RARE;
        addGearToBag(rollGear(-1, g.floorNum, minRar));
        if (!sealBanner) sealBanner = "★ ELITE GUARDIAN SLAIN! +18G + " + RARITY_NAMES[minRar] + " GEAR!";
      }
      if (sealBanner) setBanner(sealBanner, 3.0);
      else if (objType === OBJ_KOTH) { g.kothClears += 1; setBanner("HILL CAPTURED! +6G  DOORS OPEN", 2.2); }
      else if (objType === OBJ_BEACONS) { g.beaconClears += 1; setBanner("ALL BEACONS ONLINE! +6G  DOORS OPEN", 2.2); }
      else if (objType === OBJ_VIP) { g.vipClears += 1; setBanner("HVT ELIMINATED! +6G  DOORS OPEN", 2.2); }
      else if (objType === OBJ_SURVIVE) { g.surviveClears += 1; setBanner("VAULT BREACHED! +6G  DOORS OPEN", 2.2); }
      else if (rm.type === ROOM_SHRINE) {
        rm.rewardTaken = true; g.shrinesCleared += 1; if (hasMechanic("techForge")) g.skillPts += 1; g.gold += 8; g.totalGoldEarned += 8;
        addGearToBag(rollGear(-1, g.floorNum, RAR_EPIC));
        setBanner("SHRINE CONQUERED!" + (hasMechanic("techForge") ? " +1 TECH PT +" : " +") + " EPIC!", 2.4);
      } else setBanner("ROOM CLEARED! +6G  DOORS OPEN", 1.8);
      if (randInt(100) < 18 && rm.type !== ROOM_SHRINE && !rm.isEliteRoom) addGearToBag(rollGear(-1, g.floorNum, RAR_COMMON));
      spawnRing(g.px, g.py, 260, sealBanner ? "#22d3ee" : "#facc15", 0.45);
      onSfx("shrine");
    }

    function executeBlink(freeBlink = false) {
      if (!hasMechanic("blink")) return false;
      const qteTriggered = g.qte.active;
      const isFree = Boolean(freeBlink || qteTriggered);
      if (!isFree && g.blinkCharges <= 0) return false;
      if (qteTriggered) {
        const src = g.enemies.find((e) => e.uid === g.qte.srcUid && e.hp > 0 && e.spawnT <= 0);
        g.qte.active = false;
        g.qteCounters += 1;
        g.freeQteBlinks += 1;
        if (src) {
          g.aimActive = true;
          g.aimX = src.x - g.px;
          g.aimY = src.y - g.py;
        }
        spawnText(g.px, g.py - g.pz - 56, "FREE COUNTER BLINK!", "#facc15");
      }
      updateBlinkTarget();
      const rmNowBlink = curRoom();
      const ox = g.px, oy = g.py, oz = g.pz, tx = g.blinkTx, ty = g.blinkTy;
      const startGz = groundZAt(rmNowBlink, ox, oy, oz);
      if (g.blinkSnapAnchorIdx >= 0 && rmNowBlink.skyAnchors && rmNowBlink.skyAnchors[g.blinkSnapAnchorIdx] && rmNowBlink.skyAnchors[g.blinkSnapAnchorIdx].cooldown <= 0) {
        const anc = rmNowBlink.skyAnchors[g.blinkSnapAnchorIdx];
        g.habitBlinks += 1;
        for (let s = 0; s < 5; s += 1) {
          spawnGhost(ox + (anc.x - ox) * (s / 5), oy + (anc.y - oy) * (s / 5), oz + (anc.z - oz) * (s / 5), "#38bdf8");
        }
        // Trail Expose along the slingshot zip line
        const sdx = anc.x - ox, sdy = anc.y - oy, slen2 = sdx * sdx + sdy * sdy;
        for (let ei = 0; ei < g.enemies.length; ei += 1) {
          const foe = g.enemies[ei];
          if (!foe || foe.hp <= 0 || foe.spawnT > 0) continue;
          const u = slen2 > 1 ? clamp(((foe.x - ox) * sdx + (foe.y - oy) * sdy) / slen2, 0, 1) : 0;
          const cxT = ox + u * sdx, cyT = oy + u * sdy;
          if (Math.hypot(foe.x - cxT, foe.y - cyT) <= 155 + foe.radius) {
            foe.exposedT = Math.max(foe.exposedT, 4.5);
            foe.stunT = Math.max(foe.stunT, 0.35);
            spawnRing(foe.x, foe.y, 70, "#67e8f9", 0.28, 0);
          }
        }
        // Slingshot impulse from player stick, else anchor's forward bias, else facing angle
        const mMag = Math.hypot(g.moveX, g.moveY);
        let ldx = Math.cos(g.pAngle), ldy = Math.sin(g.pAngle);
        if (mMag > 0.15) { ldx = g.moveX / mMag; ldy = g.moveY / mMag; }
        else if (typeof anc.nextX === "number" && typeof anc.nextY === "number") {
          const ndx = anc.nextX - anc.x, ndy = anc.nextY - anc.y, ndl = Math.hypot(ndx, ndy);
          if (ndl > 1) { ldx = ndx / ndl; ldy = ndy / ndl; }
        }
        g.px = anc.x; g.py = anc.y; g.pz = anc.z;
        g.pvx = ldx * 520; g.pvy = ldy * 380; g.pvz = 520;
        g.skyGlideGraceT = 0.44;
        g.skyChargeT = 4.0;
        g.groundCampT = 0;
        g.groundZ = groundZAt(rmNowBlink, g.px, g.py, g.pz);
        g.airHeight = Math.max(0, g.pz - g.groundZ);
        g.onGround = false;
        g.invuln = Math.max(g.invuln, 0.26);
        g.blinkFlashT = 0.22;
        anc.cooldown = 1.15;
        g.blinkSnapAnchorIdx = -1;
        g.hoverSkyAnchorIdx = -1;
        spawnRing(anc.x, anc.y, 110, "#67e8f9", 0.38, anc.z);
        spawnText(anc.x, anc.y, "SKY ZIP! CHARGED", "#fde047", anc.z + 32);
        onSfx("dash");
        return true;
      }
      g.habitBlinks += 1;
      for (let s = 0; s < 4; s += 1) spawnGhost(ox + (tx - ox) * (s / 4), oy + (ty - oy) * (s / 4), oz, "#38bdf8");
      g.px = tx; g.py = ty; g.invuln = Math.max(g.invuln, BAL.blinkTransitInvuln || 0.14); g.blinkFlashT = 0.22;
      if (!isFree) g.blinkCharges = Math.max(0, g.blinkCharges - 1);
      const tz = groundZAt(rmNowBlink, g.px, g.py, Math.max(g.pz + 42, 80));
      const wasPlunge = (oz - startGz >= 34) || (oz - tz >= 38);
      if (tz > g.pz) g.pz = tz;
      if (!isFree && g.blinkCharges < g.blinkMaxCharges && g.blinkRechargeT <= 0) g.blinkRechargeT = getBlinkRechargeDur();
      onSfx("dash");

      const safeBounce = hasSafeBouncePerk();
      if (g.blinkLvl >= 4 || g.techs[1]) {
        const decDmg = Math.round(32 * (1 + (g.floorNum - 1) * 0.22) * getBranchMasteryMult(0));
        spawnRing(ox, oy, 130, "#a855f7", 0.36);
        for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - ox, e.y - oy) < 130 + e.radius) {
          e.exposedT = 4.0;
          if (g.techs[1]) e.slowT = Math.max(e.slowT, 2.2);
          damageEnemy(e, decDmg, 320, Math.atan2(e.y - oy, e.x - ox), "DECOY!", true, ox, oy, false);
        }
      }
      const bDmg = getBlinkDmg(), segDx = tx - ox, segDy = ty - oy, segLen2 = segDx * segDx + segDy * segDy;
      const killsBefore = g.kills;
      let hitAny = false;
      let hitFlyer = false;
      let hitClash = false;
      let attemptedExposedExec = false;
      for (const e of g.enemies.slice()) {
        if (!e || e.hp <= 0 || e.spawnT > 0) continue;
        const padR = e.isFlying ? 56 : 44;
        let hit = Math.hypot(e.x - tx, e.y - ty) < e.radius + (e.isFlying ? 80 : 72) || e.uid === g.blinkSnapUid;
        if (!hit && (g.blinkLvl >= 5 || e.isFlying) && segLen2 > 1) {
          const u = clamp(((e.x - ox) * segDx + (e.y - oy) * segDy) / segLen2, 0, 1);
          if (Math.hypot(e.x - (ox + u * segDx), e.y - (oy + u * segDy)) < e.radius + padR) hit = true;
        }
        if (hit) {
          hitAny = true;
          const isAerialClash = isFlyerAttacking(e);
          if (e.isFlying) {
            hitFlyer = true;
            if (isAerialClash || (e.z || 0) >= 60) {
              g.pz = Math.max(g.pz, isAerialClash ? (e.z || 0) * 0.92 : Math.max(g.pz, (e.z || 0) * 0.72));
              g.pvz = Math.max(g.pvz, isAerialClash ? 280 : 190);
              if (isAerialClash) g.skyGlideGraceT = Math.max(g.skyGlideGraceT || 0, 0.44);
            }
            g.groundCampT = 0;
          }
          if (hasHybridCombo(0) && wasPlunge) {
            e.exposedT = Math.max(e.exposedT, 4.0);
          }
          let wasExposed = e.exposedT > 0;
          if (isAerialClash) {
            hitClash = true;
            wasExposed = true;
            e.flyState = "recover";
            e.flyT = 0.65;
            e.stunT = Math.max(e.stunT, 0.65);
            g.blinkCharges = Math.min(g.blinkMaxCharges, g.blinkCharges + 1);
            g.invuln = Math.max(g.invuln, 0.34);
            g.aerialClashes = (g.aerialClashes || 0) + 1;
            spawnRing(e.x, e.y, 130, "#fde047", 0.36, e.z || 0);
            spawnText(e.x, e.y, "AERIAL CLASH!", "#fde047", (e.z || 0) + 46);
            onSfx("crit");
          }
          const wasStun = e.stunT > 0.46;
          if (safeBounce || wasPlunge) {
            e.stunT = Math.max(e.stunT, 0.48);
          }
          let mult = wasExposed ? getExecMult() : 1.0;
          if (isAerialClash) mult *= 1.25;
          if (wasStun) mult *= 1.28;
          if (wasPlunge && g.techs[7]) mult *= 1.35;
          if (wasPlunge && hasFusion(3)) mult *= 1.45;
          if (wasPlunge && hasHybridCombo(0)) mult *= (1 + TECH_TUNING.hybridAerialExecBonus);
          let skyDrop = false;
          if (g.skyChargeT > 0 && (wasExposed || wasPlunge)) {
            skyDrop = true;
            mult *= 1.40;
            g.skyChargeT = 0;
          }
          if (wasExposed && g.heroIdx === 0 && hasHeroTrait() && Math.cos(e.facingAng - Math.atan2(e.y - oy, e.x - ox)) > 0.25) mult *= 1.15;
          if (e.shockStacks >= 3) triggerTeslaChain(e);
          if (skyDrop) {
            spawnRing(e.x, e.y, 150, "#67e8f9", 0.36, 0);
            for (const o of g.enemies.slice()) {
              if (o && o !== e && o.hp > 0 && o.spawnT <= 0 && Math.hypot(o.x - e.x, o.y - e.y) < 150 + o.radius) {
                o.exposedT = Math.max(o.exposedT, 4.0);
                damageEnemy(o, Math.round(bDmg * 0.6), 240, Math.atan2(o.y - e.y, o.x - e.x), "SKY-DROP!", false, e.x, e.y, false, false);
              }
            }
          }
          if (wasExposed) {
            if (!isAerialClash) attemptedExposedExec = true;
            e.exposedT = 0;
            g.exposedExecutes += 1;
            const rmNow = curRoom();
            if (rmNow.objType === OBJ_SURVIVE && !rmNow.cleared) rmNow.objProg = Math.max(0, rmNow.objProg - 1.5);
            if (e.burnStacks > 0 && (hasFusion(5) || getSolarSourceCount() >= 2)) {
              triggerSolarFlare(e);
            } else if (hasFusion(5)) {
              const sNovaDmg = Math.round(42 * (1 + (g.floorNum - 1) * 0.22));
              spawnRing(e.x, e.y, 150, "#facc15", 0.36);
              for (const o of g.enemies.slice()) if (o && o !== e && o.hp > 0 && o.spawnT <= 0 && Math.hypot(o.x - e.x, o.y - e.y) < 150) {
                applyBurnStack(o, 1);
                damageEnemy(o, sNovaDmg, 220, Math.atan2(o.y - e.y, o.x - e.x), "SUPERNOVA!", false, e.x, e.y, false, false);
              }
            }
            if (hasRoomCard(12)) triggerRoomTrap("execute", e);
            const execLbl = isAerialClash ? "AERIAL CLASH!" : (skyDrop ? "SKY-DROP!" : (g.flowStacks >= 2 ? `EXEC x${g.flowStacks}!` : "EXECUTE!"));
            damageEnemy(e, bDmg * mult, safeBounce ? 360 : 60, Math.atan2(segDy, segDx), execLbl, true, ox, oy, wasPlunge);
          } else {
            e.exposedT = 4.0;
            damageEnemy(e, bDmg * mult, safeBounce ? 240 : 40, Math.atan2(segDy, segDx), "EXPOSED!", true, ox, oy, wasPlunge);
          }
          if (e.hp > 0 && e.kind >= 7 && Math.hypot(g.px - e.x, g.py - e.y) < e.radius + 44) {
            const sa = Math.atan2(oy - e.y, ox - e.x);
            g.px = clamp(e.x + Math.cos(sa) * (e.radius + 52), WALL_T + 34, ROOM_W - WALL_T - 34);
            g.py = clamp(e.y + Math.sin(sa) * (e.radius + 52), WALL_T + 34, ROOM_H - WALL_T - 34);
          }
        }
      }
      for (const c of g.cores) if (c.hp > 0 && Math.hypot(c.x - tx, c.y - ty) < 82) {
        c.hp -= bDmg; c.hitFlash = 0.1; if (c.hp <= 0) { c.hp = 0; gainBlinkXp(2); spawnRing(c.x, c.y, 90, EVO_COLORS[0], 0.3); }
      }
      compactInPlace(g.cores, (c) => c.hp > 0);
      const killedAny = g.kills > killsBefore;
      if (killedAny) {
        g.invuln = Math.max(g.invuln, BAL.blinkKillInvuln || 0.36);
        g.flowStacks = Math.min(getMaxFlowStacks(), g.flowStacks + 1);
        g.flowT = 5.0;
        if (hasHybridCombo(2)) {
          g.roomShieldHp = Math.min(80, (g.roomShieldHp || 0) + TECH_TUNING.hybridShieldSlayerGain);
        }
      } else if ((attemptedExposedExec || (!hitAny && g.enemies.length > 0)) && !isFree && !hitClash) {
        if (safeBounce) {
          g.invuln = Math.max(g.invuln, 0.30);
          spawnText(g.px, g.py - g.pz - 52, "PHANTOM BOUNCE!", "#67e8f9");
          spawnRing(g.px, g.py, 78, "#38bdf8", 0.30);
        } else {
          g.execStumbleT = BAL.failedExecStumbleDur || 0.45;
          g.flowStacks = Math.max(0, g.flowStacks - 2);
          spawnRing(g.px, g.py, 78, "#ef4444", 0.32);
          spawnText(g.px, g.py - g.pz - 52, attemptedExposedExec ? "FAILED EXEC! STUMBLE" : "WHIFF! STUMBLE", "#f87171");
          g.shake = Math.max(g.shake, 7);
          onSfx("hurt");
        }
      }
      if (hitAny && !hitFlyer && g.pz > tz + 8) {
        g.pz = tz;
        g.pvz = 0;
        g.squashY = 0.74;
        g.groundZ = tz;
        g.airHeight = 0;
        g.onGround = true;
      }
      if (oz > 12 && !hitAny && tz < oz) {
        g.pz = oz;
        g.pvz = Math.max(g.pvz, 340);
        // Auto-ledge-mantle onto nearby higher 2D platforms when Blink-Vaulting
        if (rmNowBlink.plats) {
          for (let mi = 0; mi < rmNowBlink.plats.length; mi += 1) {
            const mp = rmNowBlink.plats[mi];
            if (mp.z > g.pz && mp.z <= g.pz + 82 && g.px >= mp.x - 64 && g.px <= mp.x + mp.w + 64 && g.py >= mp.y - 64 && g.py <= mp.y + mp.h + 64) {
              g.px = clamp(g.px, mp.x + 20, mp.x + mp.w - 20);
              g.py = clamp(g.py, mp.y + 20, mp.y + mp.h - 20);
              g.pz = mp.z;
              g.pvz = Math.max(g.pvz, 120);
              spawnText(g.px, g.py, "MANTLE!", "#a7f3d0", mp.z + 24);
              break;
            }
          }
        }
      }
      if (hitAny) { g.hitstop = 0.05; g.shake = 9; }
      spawnRing(tx, ty, 95, "#38bdf8", 0.28, g.pz);
      return true;
    }

    function executeQteCounter() {
      if (!g.qte.active) return false;
      const uid = g.qte.srcUid;
      g.qte.active = false; g.qteCounters += 1; g.invuln = 0.65; g.hitstop = 0.055; g.shake = 10;
      if (g.blinkCharges < g.blinkMaxCharges) g.blinkCharges += 1;
      gainBlinkXp(2);
      spawnRing(g.px, g.py, 160, "#facc15", 0.36); spawnText(g.px, g.py - g.pz - 52, "COUNTER BREAK!", "#facc15"); onSfx("crit");
      const rmS = curRoom();
      if (rmS.objType === OBJ_SURVIVE && !rmS.cleared) rmS.objProg = Math.max(0, rmS.objProg - 1.5);
      if (hasRoomCard(14)) triggerRoomTrap("qte");
      const qRad = g.techs[9] ? 210 : 175;
      const qDmg = Math.round((g.techs[9] ? 64 : 42) * (1 + (g.floorNum - 1) * 0.20) * getBranchMasteryMult(2));
      for (const e of g.enemies.slice()) if (e && e.hp > 0 && (e.uid === uid || Math.hypot(e.x - g.px, e.y - g.py) < qRad)) {
        e.stunT = 1.85; e.exposedT = 4.0; if (e.hasShield) e.shieldBrokenT = 3.0;
        damageEnemy(e, qDmg, 440, Math.atan2(e.y - g.py, e.x - g.px), "SHATTER!", false, g.px, g.py, true);
      }
      if (hasAegisThorns()) triggerAegisThorns(g.px, g.py);
      return true;
    }

    function startDemo(runIdx = 0) {
      const idx = Math.max(0, Math.floor(runIdx));
      selectPreset(idx % STARTER_DECKS.length);
      g.heroIdx = idx % HEROES.length;
      g.danger = idx % 2;
      const instantBoss = (idx % 3) === 2;
      const midFloor = (idx % 3) === 1;
      startRun({ instantBoss, skipCutscene: true, demoLaunch: true, seed: ((Date.now() + idx * 997) >>> 0) || 1337 });
      if (midFloor) {
        g.skillPts = 2; g.gold = 95; g.blinkLvl = 2; syncBlinkCaps(); g.blinkCharges = g.blinkMaxCharges;
        generateFloor(5, (g.runSeed + 505) >>> 0);
        setBanner(BIOMES[4].fullName, 2.4);
      }
      g.demoMode = true;
      g.demoRunIdx = idx;
      g.demoElapsed = 0;
      g.demoEndHold = 0;
      g.demoStuckT = 0;
      g.demoReadT = 1.1;
      g.demoAimT = 0;
      g.demoStrafeDir = (idx % 2 === 0) ? 1 : -1;
      g.demoStrafeT = 2.4;
      g.demoMenuState = 0;
      g.demoMenuT = 0;
      g.demoMenuSteps = 0;
      g.demoMenuTarget = 0;
      g.demoLastRoomKey = `${g.floorNum}:${g.roomX}:${g.roomY}:${g.roomsCleared}:${g.doorsTraversed}`;
      g.demoTicks = 0;
      g.titleIdleT = 0;
      g.phaseLockMs = 600;
    }

    function stopDemo() {
      g.demoMode = false;
      g.demoMenuState = 0;
      g.demoAimT = 0;
      g.titleIdleT = 0;
      g.moveX = 0;
      g.moveY = 0;
      g.jumpHeld = false;
      g.blinkHeld = false;
      setPhase("title");
    }

    function demoAvoidObstacles(rm, tx, ty, allowJump) {
      for (const pl of rm.pillars) {
        const pcx = pl.x + pl.w * 0.5, pcy = pl.y + pl.h * 0.5;
        const dd = Math.hypot(g.px - pcx, g.py - pcy);
        if (dd < Math.max(pl.w, pl.h) * 0.62 + 34 && dd > 1) {
          g.moveX += ((g.px - pcx) / dd) * 1.4;
          g.moveY += ((g.py - pcy) / dd) * 1.4;
        }
      }
      if (allowJump && g.pz <= 2 && Math.hypot(tx - g.px, ty - g.py) > 120) {
        for (const p of rm.plats) {
          const nearX = g.px > p.x - 42 && g.px < p.x + p.w + 42;
          const nearY = g.py > p.y - 42 && g.py < p.y + p.h + 42;
          if (nearX && nearY && Math.hypot(tx - g.px, ty - g.py) > 140) { g.jumpReq = true; g.jumpHeld = true; break; }
        }
      }
      const mlen = Math.hypot(g.moveX, g.moveY);
      if (mlen > 1) { g.moveX /= mlen; g.moveY /= mlen; }
    }

    function stepDemoAi(rawDt) {
      if (!g.demoMode) return;
      g.demoTicks += 1;
      if (g.phase === "victory" || g.phase === "gameover") {
        g.demoEndHold += rawDt;
        if (g.demoEndHold >= 3.5) startDemo(g.demoRunIdx + 1);
        return;
      }

      // Human-paced readable modal browsing for Shop / Tech Tree / Forge
      if (g.phase === "shop" || g.phase === "upgrade" || g.phase === "forge") {
        g.moveX = 0; g.moveY = 0; g.blinkHeld = false; g.jumpHeld = false;
        if (g.demoMenuState === 0) {
          g.demoMenuState = 1; g.demoMenuT = 1.35; g.demoMenuSteps = 0;
          if (g.phase === "shop") {
            g.menuSel = 0;
            let best = -1;
            for (let si = 0; si < g.shop.length; si += 1) if (!g.shop[si].sold && g.gold >= g.shop[si].price) { best = si; break; }
            g.demoMenuTarget = best >= 0 ? best : 4;
          } else if (g.phase === "upgrade") {
            const br = g.demoRunIdx % 3;
            let best = -1;
            for (let t = 0; t < 4; t += 1) if (canUnlockTech(br * 4 + t)) { best = br * 4 + t; break; }
            if (best < 0) for (let id = 0; id < TECHS.length; id += 1) if (canUnlockTech(id)) { best = id; break; }
            g.demoMenuTarget = best >= 0 ? best : 0;
            g.techSel = 0;
          } else {
            g.forgeSel = 0;
            g.demoMenuTarget = g.gold >= 30 ? SLOT_SIDEARM : 0;
          }
        }
        g.demoMenuT -= rawDt;
        if (g.demoMenuT > 0) return;

        if (g.demoMenuState === 1) {
          if (g.demoMenuSteps < 2) {
            g.demoMenuSteps += 1;
            if (g.phase === "shop") g.menuSel = (g.menuSel + 1) % Math.max(1, g.shop.length);
            else if (g.phase === "upgrade") g.techSel = (g.techSel + 4) % TECHS.length;
            else g.forgeSel = (g.forgeSel + 1) % 4;
            g.demoMenuT = 1.35;
          } else {
            if (g.phase === "shop") g.menuSel = g.demoMenuTarget;
            else if (g.phase === "upgrade") g.techSel = g.demoMenuTarget;
            else g.forgeSel = g.demoMenuTarget;
            g.demoMenuState = 2; g.demoMenuT = 0.85;
          }
        } else if (g.demoMenuState === 2) {
          if (g.phase === "shop" && g.demoMenuTarget < g.shop.length) buyShopSlot(g.demoMenuTarget);
          else if (g.phase === "upgrade" && canUnlockTech(g.demoMenuTarget)) unlockTech(g.demoMenuTarget);
          else if (g.phase === "forge" && g.gold >= 30) forgeUpgradeEquipped(g.demoMenuTarget);
          g.demoMenuState = 3; g.demoMenuT = 1.1;
        } else {
          g.demoMenuState = 0; g.demoMenuT = 0;
          setPhase("playing");
        }
        return;
      }
      if (g.phase !== "playing") { setPhase("playing"); return; }

      g.demoElapsed += rawDt;
      if (g.demoElapsed >= 180.0) { startDemo(g.demoRunIdx + 1); return; }

      // Open real Tech Tree modal to let viewer read choices instead of instant silent spending
      if (g.skillPts > 0 && (g.demoTicks % 90) === 30) {
        g.demoMenuState = 0; setPhase("upgrade"); return;
      }
      if (g.bag.length > 0 && g.demoTicks % 90 === 0) {
        for (let i = g.bag.length - 1; i >= 0; i -= 1) {
          const it = g.bag[i];
          const cur = g.equipped[it.slot];
          if (!cur || it.score > cur.score) equipBagItem(i);
          else if (g.bag.length >= 2) salvageBagItem(i);
        }
      }

      const rm = curRoom();
      const rk = `${g.floorNum}:${g.roomX}:${g.roomY}:${g.roomsCleared}:${g.doorsTraversed}`;
      if (rk !== g.demoLastRoomKey) {
        g.demoLastRoomKey = rk; g.demoStuckT = 0;
        if ((rm.type === ROOM_COMBAT || rm.type === ROOM_BOSS) && !rm.cleared) g.demoReadT = 1.1;
      } else if (rm.cleared) {
        g.demoStuckT += rawDt;
        if (g.demoStuckT >= 22.0) { startDemo(g.demoRunIdx + 1); return; }
      }

      g.demoStrafeT -= rawDt;
      if (g.demoStrafeT <= 0) { g.demoStrafeDir = -g.demoStrafeDir; g.demoStrafeT = 1.8 + rand() * 1.4; }
      if (g.demoReadT > 0) g.demoReadT = Math.max(0, g.demoReadT - rawDt);

      g.jumpHeld = g.gliding && g.pz > 16;
      g.blinkHeld = false;
      if (g.qte.active) {
        if (g.qte.btn === 2 || (g.demoRunIdx % 2 === 0)) executeBlink(true);
        else executeQteCounter();
      }
      for (const sw of g.shocks) {
        if (sw.jumpedOver) continue;
        const d = Math.hypot(g.px - sw.x, g.py - sw.y);
        if (d > sw.r - 12 && d < sw.r + 95 && g.pz <= 2) { g.jumpReq = true; g.jumpHeld = true; break; }
      }

      // Readable Shop & Forge visits
      if (rm.type === ROOM_SHOP && !rm.rewardTaken && g.gold >= 32) {
        rm.rewardTaken = true; g.demoMenuState = 0; openShop(); return;
      }
      if (rm.type === ROOM_FORGE && !rm.rewardTaken && g.gold >= 30) {
        rm.rewardTaken = true; g.demoMenuState = 0; setPhase("forge"); return;
      }

      if (rm.type === ROOM_TREASURE && !rm.rewardTaken) {
        const dx = ROOM_W * 0.5 - g.px, dy = ROOM_H * 0.5 - g.py, dl = Math.hypot(dx, dy);
        g.moveX = dl > 4 ? dx / dl : 0; g.moveY = dl > 4 ? dy / dl : 0;
        demoAvoidObstacles(rm, ROOM_W * 0.5, ROOM_H * 0.5, false);
        if (dl < 95) interactRoom();
      } else if (rm.type === ROOM_BOSS && rm.cleared && rm.bossDrop && rm.bossDrop.active && !rm.bossDrop.claimed) {
        const dx = rm.bossDrop.x - g.px, dy = rm.bossDrop.y - g.py, dl = Math.hypot(dx, dy);
        g.moveX = dl > 4 ? dx / dl : 0; g.moveY = dl > 4 ? dy / dl : 0;
        demoAvoidObstacles(rm, rm.bossDrop.x, rm.bossDrop.y, false);
        if (dl < 95) interactRoom();
      } else if (rm.type === ROOM_BOSS && rm.cleared && rm.portal && rm.portal.active && g.floorNum < MAX_FLOORS) {
        const dx = rm.portal.x - g.px, dy = rm.portal.y - g.py, dl = Math.hypot(dx, dy);
        g.moveX = dl > 4 ? dx / dl : 0; g.moveY = dl > 4 ? dy / dl : 0;
        demoAvoidObstacles(rm, rm.portal.x, rm.portal.y, false);
        if (dl < 100) interactRoom();
      } else if (!rm.cleared) {
        let tgt = null, bd = 9999;
        for (const e of g.enemies) {
          if (e.spawnT > 0) continue;
          if (rm.objType === OBJ_VIP && e.isVip) { tgt = e; bd = Math.hypot(e.x - g.px, e.y - g.py); break; }
          const d = Math.hypot(e.x - g.px, e.y - g.py);
          if (d < bd) { bd = d; tgt = e; }
        }
        // Tangential human circle-strafing around target or objective
        let ax = 0, ay = 0;
        if (rm.objType === OBJ_KOTH && Math.hypot(g.px - rm.kothX, g.py - rm.kothY) > rm.kothR * 0.72) {
          const dx = rm.kothX - g.px, dy = rm.kothY - g.py, dl = Math.max(1, Math.hypot(dx, dy));
          ax = dx / dl; ay = dy / dl;
        } else if (rm.objType === OBJ_BEACONS) {
          let bidx = -1, bbd = 9999;
          for (let bi = 0; bi < rm.beacons.length; bi += 1) if (!rm.beacons[bi].active) {
            const dd = Math.hypot(rm.beacons[bi].x - g.px, rm.beacons[bi].y - g.py);
            if (dd < bbd) { bbd = dd; bidx = bi; }
          }
          if (bidx >= 0) {
            const bx = rm.beacons[bidx].x, by = rm.beacons[bidx].y;
            const dx = bx - g.px, dy = by - g.py, dl = Math.max(1, Math.hypot(dx, dy));
            ax = dx / dl; ay = dy / dl;
          }
        } else if (tgt) {
          const dx = tgt.x - g.px, dy = tgt.y - g.py, dl = Math.max(1, Math.hypot(dx, dy));
          const radX = dx / dl, radY = dy / dl;
          const tanX = -radY * g.demoStrafeDir, tanY = radX * g.demoStrafeDir;
          const pull = dl > 290 ? 0.85 : (dl < 165 ? -0.55 : 0.12);
          ax = radX * pull + tanX * 0.88;
          ay = radY * pull + tanY * 0.88;
        }
        // Smooth bullet-dodging repulsion from nearby enemy projectiles
        for (const ep of g.eprojs) {
          const pdx = g.px - ep.x, pdy = g.py - ep.y, pd = Math.hypot(pdx, pdy);
          if (pd < 160 && pd > 1) {
            const w = (160 - pd) / 160;
            ax += (pdx / pd) * 1.55 * w;
            ay += (pdy / pd) * 1.55 * w;
          }
        }
        const al = Math.hypot(ax, ay);
        g.moveX = al > 0.01 ? ax / al : 0; g.moveY = al > 0.01 ? ay / al : 0;
        if (tgt) demoAvoidObstacles(rm, tgt.x, tgt.y, g.demoReadT <= 0 && (g.demoTicks % 110) < 4);

        // Room-entry read beat: smoothly strafe while viewer reads Duel Draw & Fusion
        if (g.demoReadT <= 0 && tgt) {
          const dx = tgt.x - g.px, dy = tgt.y - g.py, dl = Math.hypot(dx, dy);
          if (g.demoAimT > 0) {
            g.blinkHeld = true;
            g.pAngle = Math.atan2(dy, dx);
            g.aimActive = true; g.aimX = dx; g.aimY = dy;
            g.demoAimT -= rawDt;
            if (g.demoAimT <= 0 && g.blinkCharges > 0) { g.blinkHeld = false; executeBlink(false); }
          } else if (g.blinkCharges > 0 && dl <= getBlinkRange() + (tgt.isFlying ? 72 : 28) && (tgt.dashOnly || tgt.exposedT > 0 || g.blinkCharges >= g.blinkMaxCharges || tgt.hp < 140)) {
            if (g.pz <= 2 && (tgt.isFlying || g.demoRunIdx % 4 === 1) && (g.demoTicks % 70) < 2) { g.jumpReq = true; g.jumpHeld = true; }
            g.pAngle = Math.atan2(dy, dx);
            g.demoAimT = tgt.isFlying ? 0.22 : 0.38;
            g.blinkHeld = true;
          } else if (!tgt.dashOnly && dl < 120 && g.slashCd <= 0) {
            g.slashReq = true;
          }
        }
      } else {
        let dir = navBfsDir(g.hp < g.maxHp * 0.35);
        if (dir < 0) dir = navBfsDir(true);
        if (dir >= 0) {
          let tx = dir === 1 ? ROOM_W - 18 : (dir === 3 ? 18 : ROOM_W * 0.5);
          let ty = dir === 2 ? ROOM_H - 18 : (dir === 0 ? 18 : ROOM_H * 0.5);
          if (dir === 4 && rm.stairUp) { tx = rm.stairUp.x; ty = rm.stairUp.y; }
          else if (dir === 5 && rm.stairDown) { tx = rm.stairDown.x; ty = rm.stairDown.y; }
          const dx = tx - g.px, dy = ty - g.py, dl = Math.hypot(dx, dy);
          g.moveX = dl > 4 ? dx / dl : 0; g.moveY = dl > 4 ? dy / dl : 0;
          demoAvoidObstacles(rm, tx, ty, false);
        }
      }
      for (const gp of rm.gaps) {
        if (g.px > gp.x - 42 && g.px < gp.x + gp.w + 42 && g.py > gp.y - 18 && g.py < gp.y + gp.h + 18) {
          if (g.pz <= 1) g.jumpReq = true;
          g.jumpHeld = true;
        }
      }
    }

    function step(rawDt) {
      if (rawDt > 0.05) rawDt = 0.05;
      if (g.phaseLockMs > 0) g.phaseLockMs = Math.max(0, g.phaseLockMs - rawDt * 1000);
      if (g.demoMode) stepDemoAi(rawDt);
      for (const m of g.motes) {
        m.x += m.vx * rawDt; m.y += m.vy * rawDt;
        if (m.x < -12) m.x = ROOM_W + 12; if (m.x > ROOM_W + 12) m.x = -12;
        if (m.y < -12) m.y = ROOM_H + 12; if (m.y > ROOM_H + 12) m.y = -12;
      }
      if (g.phase !== "playing") { g.time += rawDt; return; }
      if (g.bannerT > 0) g.bannerT = Math.max(0, g.bannerT - rawDt);
      if (g.rewardToasts && g.rewardToasts.length) {
        for (let ti = g.rewardToasts.length - 1; ti >= 0; ti -= 1) {
          g.rewardToasts[ti].life -= rawDt;
          if (g.rewardToasts[ti].life <= 0) g.rewardToasts.splice(ti, 1);
        }
      }
      if (g.swingKillResetT > 0) {
        g.swingKillResetT -= rawDt;
        if (g.swingKillResetT <= 0) g.swingKillCount = 0;
      }
      if (g.bossIntroPending) {
        const liveBoss = g.enemies.find((en) => en && en.hp > 0 && (en.kind >= 7 || en.isBoss));
        if (liveBoss) {
          g.bossIntroPending = false;
          director.triggerBossIntro(liveBoss, {
            title: liveBoss.kind === 10 ? "THE STEWARD AI" : (BOSS_NAMES[g.floorNum - 1] || "WARDEN"),
            sub: "FLOOR " + g.floorNum + " BOSS",
            accent: "#f97316",
          });
        }
      }
      if (director.state.active && (g.slashReq || g.blinkExecReq || g.jumpReq)) {
        director.skip();
      }
      const dirSnap = director.step(rawDt, { x: g.px, y: g.py });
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

      const dirTimeScale = (dirSnap && typeof dirSnap.timeScale === "number") ? dirSnap.timeScale : 1;
      const timeScale = (g.blinkAiming ? (g.blinkLvl >= 4 ? 0.15 : 0.25) : (g.qte.active ? 0.52 : 1)) * dirTimeScale;
      const dt = rawDt * timeScale; g.time += dt;
      if (paperMathMod && paperMathMod.stepOvershootSpring) {
        if (!g.heroSpringY) g.heroSpringY = { value: 1, velocity: 0 };
        if (!g.heroSpringX) g.heroSpringX = { value: 1, velocity: 0 };
        paperMathMod.stepOvershootSpring(g.heroSpringY, g.squashY || 1, rawDt, 280, 15);
        paperMathMod.stepOvershootSpring(g.heroSpringX, 1 + (1 - (g.squashY || 1)) * 0.6, rawDt, 280, 15);
      }
      g.invuln = Math.max(0, g.invuln - rawDt); g.pFlash = Math.max(0, g.pFlash - rawDt);
      g.execStumbleT = Math.max(0, g.execStumbleT - rawDt);
      g.blinkFlashT = Math.max(0, g.blinkFlashT - rawDt); g.portalCd = Math.max(0, g.portalCd - rawDt);
      g.gunRecoil = Math.max(0, g.gunRecoil - rawDt * 10); g.shake = Math.max(0, g.shake - rawDt * 36);
      if (g.comboT > 0) { g.comboT -= rawDt; if (g.comboT <= 0) g.combo = 0; }
      if (g.blinkChainT > 0) { g.blinkChainT -= rawDt; if (g.blinkChainT <= 0) g.blinkChain = 0; }
      if (g.flowT > 0) { g.flowT -= rawDt; if (g.flowT <= 0) g.flowStacks = 0; }
      if (g.duelBannerT > 0) g.duelBannerT = Math.max(0, g.duelBannerT - rawDt);
      if (g.trapFlashT > 0) g.trapFlashT = Math.max(0, g.trapFlashT - rawDt);
      if (g.golemShieldCd > 0) g.golemShieldCd = Math.max(0, g.golemShieldCd - rawDt);
      if (!g.trapArmed && g.trapCooldown > 0) {
        g.trapCooldown -= rawDt;
        if (g.trapCooldown <= 0) { g.trapArmed = true; g.trapCooldown = 0; }
      }
      for (const gh of g.ghosts) gh.life -= rawDt;
      compactInPlace(g.ghosts, (gh) => gh.life > 0);

      if (g.blinkCharges < g.blinkMaxCharges) {
        g.blinkRechargeT -= rawDt;
        if (g.blinkRechargeT <= 0) { g.blinkCharges += 1; g.blinkRechargeT = g.blinkCharges < g.blinkMaxCharges ? getBlinkRechargeDur() : 0; }
      }
      if (g.qte.active) { g.qte.timer -= rawDt; if (g.qte.timer <= 0) g.qte.active = false; }
      g.blinkAiming = hasMechanic("blink") && g.blinkHeld && (g.blinkCharges > 0 || g.qte.active);
      if (g.blinkAiming) updateBlinkTarget();
      if (g.blinkExecReq) { g.blinkExecReq = false; if (hasMechanic("blink")) executeBlink(false); }
      g.skyChargeT = Math.max(0, (g.skyChargeT || 0) - rawDt);
      g.skyGlideGraceT = Math.max(0, (g.skyGlideGraceT || 0) - rawDt);

      g.slashCd = Math.max(0, g.slashCd - rawDt);
      g.slashComboT = Math.max(0, (g.slashComboT || 0) - rawDt);
      if (g.slashComboT <= 0) g.slashCombo = 0;
      g.spinT = Math.max(0, (g.spinT || 0) - rawDt);
      g.lungeStretch = (g.lungeStretch || 0) * Math.max(0, 1 - rawDt * 11);
      g.afterimageT = Math.max(0, (g.afterimageT || 0) - rawDt);
      g.stompCd = Math.max(0, (g.stompCd || 0) - rawDt);

      if (g.slashReq && g.slashCd <= 0) {
        const hk = getHeroKit();
        const ak = (hk && hk.attackKit) || {};
        const atkStyle = ak.style || "twin-crescent";
        const stepIdx = g.slashComboT > 0 ? ((g.slashCombo + 1) % 3) : 0;
        g.slashCombo = stepIdx;
        g.slashComboT = 1.15;
        const isFinisher = stepIdx === 2;
        g.slashFinisher = isFinisher;
        g.slashReq = false;
        g.slashDur = (ak.dur || 0.18) * (isFinisher ? 1.18 : 1.0);
        g.slashT = g.slashDur;
        g.slashCd = getSlashCooldown();
        g.slashStyle = atkStyle;
        g.slashArcChain = [];
        g.slashDir = -(g.slashDir || 1);
        g.slashAng = g.aimActive ? Math.atan2(g.aimY, g.aimX) : g.pAngle;
        const sfCos = Math.cos(g.slashAng), sfSin = Math.sin(g.slashAng);
        onSfx("bonk");

        // Per-hero movement impulse & body squash/stretch on attack
        const mvDot = g.moveX * sfCos + g.moveY * sfSin;
        if (atkStyle === "volt-lance" && mvDot < -0.25) {
          const rb = ak.recoilBack || 130;
          g.pvx -= sfCos * rb;
          g.pvy -= sfSin * rb;
          g.lungeStretch = 0.28;
        } else if ((ak.lunge || 0) > 0) {
          let hasCloseFoeAhead = false;
          for (let li = 0; li < g.enemies.length; li += 1) {
            const le = g.enemies[li];
            if (!le || le.hp <= 0 || le.spawnT > 0) continue;
            const ldx = le.x - g.px, ldy = le.y - g.py, ldist = Math.hypot(ldx, ldy);
            if (ldist < 92 + le.radius && (ldist < 0.01 || (ldx * sfCos + ldy * sfSin) / ldist >= 0)) {
              hasCloseFoeAhead = true;
              break;
            }
          }
          if (!hasCloseFoeAhead) {
            g.pvx += sfCos * ak.lunge;
            g.pvy += sfSin * ak.lunge;
          }
          g.lungeStretch = atkStyle === "volt-lance" ? 0.34 : (atkStyle === "seismic-cleave" ? -0.22 : 0.14);
        }
        if (atkStyle === "seismic-cleave") {
          g.squashY = isFinisher ? 0.72 : 0.84;
          g.shake = Math.max(g.shake, isFinisher ? 7 : 3);
          if (isFinisher) {
            spawnRing(g.px + sfCos * 64, g.py + sfSin * 64, 152, "#f97316", 0.34, g.pz);
          }
        } else if (atkStyle === "twin-crescent" && isFinisher) {
          spawnRing(g.px + sfCos * 42, g.py + sfSin * 42, 84, "#38bdf8", 0.22, g.pz);
        }

        const airHSlash = g.airHeight != null ? g.airHeight : Math.max(0, g.pz - (g.groundZ || 0));
        const isPlunge = airHSlash >= 34;
        const skySlashBoost = (isPlunge && g.skyChargeT > 0) ? 1.40 : 1.0;
        if (skySlashBoost > 1) g.skyChargeT = 0;
        const finMult = isFinisher ? (ak.finisherMult || 1.25) : 1.0;
        const sdmg = getSlashDmg() * skySlashBoost * finMult;
        const slashWpnId = currentGunId();
        const closeR = ak.closeR != null ? ak.closeR : 56;
        const dynRange = getSlashReach();
        const reach = dynRange + (ak.pierceBeam ? (isFinisher ? 30 : 0) : (isFinisher ? 18 : 0));
        const coneDot = ak.coneDot != null ? ak.coneDot : -0.08;
        const beamHalfW = ak.beamHalfW || 34;
        const hitEnemies = [];

        for (const e of [...g.enemies]) {
          if (e.hp <= 0 || e.spawnT > 0) continue;
          const sdx = e.x - g.px, sdy = e.y - g.py, sdist = Math.hypot(sdx, sdy);
          let isHit = false;
          if (ak.pierceBeam) {
            const proj = sdx * sfCos + sdy * sfSin;
            const perp = Math.abs(-sdx * sfSin + sdy * sfCos);
            isHit = (sdist < closeR + e.radius) || (proj >= -10 && proj <= reach + e.radius && perp <= beamHalfW + e.radius);
          } else {
            const sdot = sdist > 0.01 ? (sdx * sfCos + sdy * sfSin) / sdist : 1;
            isHit = (sdist < closeR + e.radius) || (sdist < reach + e.radius && sdot >= coneDot);
          }
          if (isHit) {
            hitEnemies.push(e);
            if (!e.dashOnly) e.exposedT = 4.0;
            let sKb = ak.kb || 380;
            if (slashWpnId === 0 || hasRoomCard(7)) e.slowT = Math.max(e.slowT, 2.0);
            else if (slashWpnId === 1) sKb += 120;
            else if (slashWpnId === 2) {
              if (e.hasShield) e.shieldBrokenT = 2.6;
              applyStaticStack(e, 1, true);
            } else if (slashWpnId === 3 && randInt(100) < 35) {
              applyBurnStack(e, 1);
            }
            if (atkStyle === "seismic-cleave" && isFinisher) {
              e.stunT = Math.max(e.stunT, 0.45);
            } else if (atkStyle === "volt-lance") {
              g.lastShotT = g.time;
              if (isFinisher) {
                applyStaticStack(e, 1, true);
                e.exposedT = 4.0;
              }
            } else if (atkStyle === "arc-whip" && isFinisher) {
              if (g.elemCycle === 0) e.slowT = Math.max(e.slowT, 2.2);
              else if (g.elemCycle === 1) applyStaticStack(e, 1, true);
              else applyBurnStack(e, 1);
            }
            let slashLbl = skySlashBoost > 1 ? "SKY-DROP!" : (hasMechanic("blink") ? "EXPOSED!" : null);
            if (!slashLbl && isFinisher) {
              if (atkStyle === "twin-crescent") slashLbl = "X-SLASH!";
              else if (atkStyle === "seismic-cleave") slashLbl = "BREAKER!";
              else if (atkStyle === "volt-lance") slashLbl = "LOCK-ON!";
              else if (atkStyle === "arc-whip") slashLbl = "ARC SURGE!";
            }
            damageEnemy(e, sdmg, sKb, Math.atan2(sdy, sdx), slashLbl, false, g.px, g.py, isPlunge);
          }
        }
        if (atkStyle === "arc-whip" && isFinisher) {
          g.elemCycle = (g.elemCycle + 1) % 3;
        }
        if (atkStyle === "arc-whip" && hitEnemies.length > 0 && (ak.chainCount || 0) > 0) {
          const maxChains = (ak.chainCount || 1) + (isFinisher ? 1 : 0);
          const chainRange = ak.chainRange || 135;
          const primary = hitEnemies[0];
          const chained = new Set(hitEnemies);
          let curSrc = primary;
          for (let ci = 0; ci < maxChains; ci += 1) {
            let bestN = null;
            let bestD = chainRange;
            for (const o of g.enemies) {
              if (!o || o.hp <= 0 || o.spawnT > 0 || chained.has(o)) continue;
              const od = Math.hypot(o.x - curSrc.x, o.y - curSrc.y);
              if (od <= bestD) { bestD = od; bestN = o; }
            }
            if (!bestN) break;
            chained.add(bestN);
            g.slashArcChain.push({ x1: curSrc.x, y1: curSrc.y, x2: bestN.x, y2: bestN.y, z: Math.max(g.pz || 0, bestN.z || 0) });
            applyStaticStack(bestN, 1, true);
            damageEnemy(bestN, sdmg * 0.55, 160, Math.atan2(bestN.y - curSrc.y, bestN.x - curSrc.x), "CHAIN!", false, curSrc.x, curSrc.y, false, false);
            curSrc = bestN;
          }
        }

        const cReach = Math.max(104, reach - 12);
        for (const c of [...g.crates]) {
          const cdx = c.x - g.px, cdy = c.y - g.py, cdist = Math.hypot(cdx, cdy);
          if (ak.pierceBeam) {
            const cproj = cdx * sfCos + cdy * sfSin;
            const cperp = Math.abs(-cdx * sfSin + cdy * sfCos);
            if (cdist < 54 || (cproj >= -10 && cproj <= cReach && cperp <= beamHalfW + 18)) hitCrate(c);
          } else {
            const cdot = cdist > 0.01 ? (cdx * sfCos + cdy * sfSin) / cdist : 1;
            if (cdist < 54 || (cdist < cReach && cdot >= coneDot)) hitCrate(c);
          }
        }
      }
      g.slashReq = false; g.slashT = Math.max(0, g.slashT - rawDt);
      if (g.slashT <= 0 && g.slashArcChain && g.slashArcChain.length > 0) g.slashArcChain = [];

      const rm = curRoom();
      // Safety watchdog: never allow an uncleared combat room with zero spawned enemies
      if (rm.type === ROOM_COMBAT && !rm.cleared && !rm.spawned) {
        rm.spawned = true;
        spawnWaveEnemies(3 + Math.min(3, g.floorNum));
      }
      // Update moving 2D floating platforms, spring pad bounce timers & sky-anchor cooldowns
      if (rm.plats) {
        for (let pi = 0; pi < rm.plats.length; pi += 1) {
          const pl = rm.plats[pi];
          const prevPx = pl.x, prevPy = pl.y, prevPz = pl.z;
          if (pl.moveAxis && pl.moveAmp > 0) {
            const off = Math.sin(g.time * (pl.moveSpeed || 1.4) + (pl.movePhase || 0)) * pl.moveAmp;
            if (pl.moveAxis === "x") pl.x = (pl.baseX != null ? pl.baseX : pl.x) + off;
            else if (pl.moveAxis === "y") pl.y = (pl.baseY != null ? pl.baseY : pl.y) + off;
            else if (pl.moveAxis === "z") pl.z = (pl.baseZ != null ? pl.baseZ : pl.z) + off;
          }
          pl.dx = pl.x - prevPx;
          pl.dy = pl.y - prevPy;
          pl.dz = pl.z - prevPz;
        }
      }
      if (rm.pads) {
        for (let pi = 0; pi < rm.pads.length; pi += 1) {
          if (rm.pads[pi].bounceT > 0) rm.pads[pi].bounceT = Math.max(0, rm.pads[pi].bounceT - rawDt);
        }
      }
      if (rm.skyAnchors) {
        for (let ai = 0; ai < rm.skyAnchors.length; ai += 1) {
          if (rm.skyAnchors[ai].cooldown > 0) rm.skyAnchors[ai].cooldown = Math.max(0, rm.skyAnchors[ai].cooldown - rawDt);
        }
      }
      // Auto-highlight nearest/aimed ready Sky-Anchor for live zero-friction tether
      g.hoverSkyAnchorIdx = -1;
      if (rm.skyAnchors && rm.skyAnchors.length > 0 && g.blinkCharges > 0) {
        const airborneH = (g.airHeight || 0) > 10;
        let closeGroundFoe = false;
        if (!airborneH) {
          for (let ei = 0; ei < g.enemies.length; ei += 1) {
            const fe = g.enemies[ei];
            if (fe && fe.hp > 0 && fe.spawnT <= 0 && !fe.isFlying && Math.hypot(fe.x - g.px, fe.y - g.py) < 120) {
              closeGroundFoe = true;
              break;
            }
          }
        }
        if (airborneH || !closeGroundFoe) {
          const hMaxR = getBlinkRange() + 120;
          const mMagH = Math.hypot(g.moveX, g.moveY);
          const hax = mMagH > 0.15 ? g.moveX / mMagH : Math.cos(g.pAngle);
          const hay = mMagH > 0.15 ? g.moveY / mMagH : Math.sin(g.pAngle);
          const minDotH = airborneH ? 0.35 : 0.65;
          let bestScore = 9999;
          for (let ai = 0; ai < rm.skyAnchors.length; ai += 1) {
            const anc = rm.skyAnchors[ai];
            if (!anc || anc.cooldown > 0) continue;
            const vx = anc.x - g.px, vy = anc.y - g.py, d = Math.hypot(vx, vy);
            if (d < 16 || d > hMaxR || Math.abs(anc.z - g.pz) > 240) continue;
            const dot = (vx * hax + vy * hay) / d;
            const airAuto = airborneH && d <= 280;
            if (dot > minDotH || airAuto) {
              const sc = d * (1.2 - Math.max(0, dot) * 0.4);
              if (sc < bestScore) { bestScore = sc; g.hoverSkyAnchorIdx = ai; }
            }
          }
        }
      }
      // Carry grounded hero on moving platform before movement step
      const supPlat = supportPlatformAt(rm, g.px, g.py, g.pz);
      if (supPlat && g.pz <= supPlat.z + 4 && g.pvz <= 0) {
        g.px += supPlat.dx || 0;
        g.py += supPlat.dy || 0;
        g.pz += supPlat.dz || 0;
      }

      const hkMove = getHeroKit();
      const mk = (hkMove && hkMove.moveKit) || {};
      const ank = (hkMove && hkMove.animKit) || {};
      const gz = groundZAt(rm, g.px, g.py, g.pz);
      if (g.pz <= gz + 1) {
        g.coyoteT = 0.12;
        g.airJumpsLeft = mk.maxAirJumps || 0;
      } else {
        g.coyoteT = Math.max(0, g.coyoteT - rawDt);
      }
      if (g.jumpReq) { g.jumpBufT = 0.14; g.jumpReq = false; } else g.jumpBufT = Math.max(0, g.jumpBufT - rawDt);
      if (g.jumpBufT > 0 && g.coyoteT > 0) {
        const jMult = mk.jumpMult || 1.0;
        g.pvz = ((g.techs[4] ? 635 : 540) + (g.bonusJump || 0)) * jMult * (hasEnemyCard(5) ? 0.86 : 1.0);
        g.pz = gz + 1.5; g.coyoteT = 0; g.jumpBufT = 0; g.squashY = 1.22; g.jumps += 1; onSfx("dash");
      } else if (g.jumpBufT > 0 && (g.airJumpsLeft || 0) > 0 && g.pz > gz + 4) {
        g.airJumpsLeft -= 1;
        g.jumpBufT = 0;
        g.pvz = (mk.airJumpPower || 495) * (hasEnemyCard(5) ? 0.86 : 1.0);
        g.spinT = 0.34;
        g.squashY = 1.28;
        g.jumps += 1;
        spawnRing(g.px, g.py, 58, mk.trailColor || "#38bdf8", 0.26, g.pz);
        onSfx("dash");
      }
      if (rm.pads) {
        for (let pi = 0; pi < rm.pads.length; pi += 1) {
          const pd = rm.pads[pi];
          const pdZ = pd.z || 0;
          if (Math.hypot(g.px - pd.x, g.py - pd.y) < pd.r && Math.abs(g.pz - pdZ) < 26 && g.pvz <= 40) {
            g.pvz = pd.power || 690;
            g.pz = pdZ + 8;
            g.airJumpsLeft = mk.maxAirJumps || 0;
            pd.bounceT = 0.28;
            g.squashY = 1.32;
            g.jumps += 1;
            spawnRing(pd.x, pd.y, 76, "#fde047", 0.30, pdZ);
            onSfx("dash");
          }
        }
      }
      g.gliding = hasMechanic("glide") && g.pz > gz + 6 && g.pvz < 0 && g.jumpHeld;
      if (g.pz > gz || g.pvz > 0) {
        const prevZ = g.pz;
        if (g.pz > g.maxAirZ) g.maxAirZ = g.pz;
        const gravScale = g.skyGlideGraceT > 0 ? 0.48 : 1.0;
        const gravMult = mk.gravMult || 1.0;
        g.pvz -= (g.gliding ? 150 : 1140 * gravMult) * gravScale * rawDt;
        if (g.gliding && g.pvz < -62) g.pvz = -62;
        g.pz += g.pvz * rawDt;
        const ngz = groundZAt(rm, g.px, g.py, g.pvz <= 0 ? prevZ : g.pz);
        if (g.pz <= ngz && g.pvz <= 0) {
          const dropH = Math.max(0, g.maxAirZ - ngz);
          if ((mk.stompRadius || 0) > 0 && dropH >= 24 && (g.stompCd || 0) <= 0) {
            g.stompCd = 0.45;
            g.squashY = 0.66;
            g.shake = Math.max(g.shake, 6);
            spawnRing(g.px, g.py, mk.stompRadius, "#f97316", 0.32, ngz);
            spawnParts(g.px, g.py, "#fdba74", 7, 130, ngz);
            const stompDmg = Math.round(getSlashDmg() * 0.62);
            for (const e of g.enemies.slice()) {
              if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < mk.stompRadius + e.radius) {
                if (!e.dashOnly) e.exposedT = 4.0;
                damageEnemy(e, stompDmg, 460, Math.atan2(e.y - g.py, e.x - g.px), "STOMP!", false, g.px, g.py, true);
              }
            }
          }
          if (g.techs[5] && dropH >= 45) {
            const mDmg = Math.round(30 * (1 + (g.floorNum - 1) * 0.22) * getBranchMasteryMult(1));
            spawnRing(g.px, g.py, 160, "#f97316", 0.36, ngz); g.shake = 8;
            for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 160 + e.radius) {
              e.exposedT = 4.0;
              damageEnemy(e, mDmg, 360, Math.atan2(e.y - g.py, e.x - g.px), "METEOR!", false, g.px, g.py, true);
            }
          }
          if (hasRoomCard(3) && dropH >= 36) {
            const fDmg = Math.round(24 * (1 + (g.floorNum - 1) * 0.20) * (hasFusion(3) ? 1.45 : 1.0));
            spawnRing(g.px, g.py, 165, "#34d399", 0.34, ngz);
            for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 165 + e.radius) {
              e.exposedT = 4.0; g.summonHits += 1;
              damageEnemy(e, fDmg, 280, Math.atan2(e.y - g.py, e.x - g.px), "FALCON DIVE!", false, g.px, g.py, true);
            }
          }
          if (hasRoomCard(15) && dropH >= 36) triggerRoomTrap("land");
          if (hasHybridCombo(1) && dropH >= 36) {
            const sdDmg = Math.round(TECH_TUNING.hybridShockDropDmg * (1 + (g.floorNum - 1) * 0.2));
            spawnRing(g.px, g.py, 185, "#38bdf8", 0.34, ngz);
            for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 185 + e.radius) {
              applyStaticStack(e, 1, true);
              damageEnemy(e, sdDmg, 180, Math.atan2(e.y - g.py, e.x - g.px), "SHOCK DROP!", false, g.px, g.py, false, false);
            }
          }
          if (dropH >= 18) spawnParts(g.px, g.py, "#e2e8f0", 4, 70, ngz);
          g.squashY = 0.78;
          g.pz = ngz; g.pvz = 0; g.gliding = false; g.maxAirZ = 0;
        }
      }
      g.groundZ = groundZAt(rm, g.px, g.py, g.pz);
      g.airHeight = Math.max(0, g.pz - g.groundZ);
      g.onGround = g.airHeight <= 1.5 && g.pvz <= 0;
      if (g.gliding && vfxRand() < 0.45 && g.parts.length < 180) {
        g.parts.push({ x: g.px + vfxRandf(-18, 18), y: g.py, z: Math.max(0, g.pz - 6), vx: -g.pvx * 0.22 + vfxRandf(-18, 18), vy: vfxRandf(12, 34), size: vfxRandf(3, 6), life: 0.26, maxLife: 0.26, color: "#bae6fd" });
      }
      // Direct Air-Touch Jump Crystal Bounce (jump into any crystal to vault, recharge Blink & charge up!)
      if (rm.skyAnchors && rm.skyAnchors.length > 0 && g.phase === "playing") {
        for (let ai = 0; ai < rm.skyAnchors.length; ai += 1) {
          const anc = rm.skyAnchors[ai];
          if (!anc || anc.cooldown > 0) continue;
          if (Math.hypot(g.px - anc.x, g.py - anc.y) < (anc.r || 34) + 18 && Math.abs(g.pz - anc.z) < 54 && g.pz > 6) {
            g.pvz = Math.max(g.pvz, 540);
            g.skyGlideGraceT = Math.max(g.skyGlideGraceT || 0, 0.40);
            g.skyChargeT = Math.max(g.skyChargeT || 0, 3.5);
            g.blinkCharges = Math.min(g.blinkMaxCharges, g.blinkCharges + 1);
            g.airJumpsLeft = mk.maxAirJumps || 0;
            g.groundCampT = 0;
            g.crystalBounces = (g.crystalBounces || 0) + 1;
            anc.cooldown = 0.95;
            spawnRing(anc.x, anc.y, 92, "#67e8f9", 0.32, anc.z);
            spawnText(anc.x, anc.y, "CRYSTAL BOOST!", "#fde047", anc.z + 34);
            onSfx("dash");
            break;
          }
        }
      }
      // Track ground camping when flying creatures are alive (fuels dive-bomb punishment!)
      const hasAliveFlyer = g.enemies.some((fe) => fe && fe.hp > 0 && fe.spawnT <= 0 && fe.isFlying);
      if (hasAliveFlyer && g.pz < 28) g.groundCampT = (g.groundCampT || 0) + rawDt;
      else g.groundCampT = Math.max(0, (g.groundCampT || 0) - rawDt * 2.4);

      if (g.airHeight < 8) g.habitGrounded += 1;

      const spd = getMoveSpeed() * (g.gliding ? getGlideMult() : 1) * (g.blinkAiming ? 0.35 : 1) * (g.execStumbleT > 0 ? 0.55 : 1);
      const mag = Math.hypot(g.moveX, g.moveY);
      const nx = mag > 1 ? g.moveX / mag : g.moveX, ny = mag > 1 ? g.moveY / mag : g.moveY;
      const accelK = mag < 0.05 ? (mk.decelK || 32) : (mk.accelK || 30);
      g.pvx += (nx * spd - g.pvx) * Math.min(1, rawDt * accelK);
      g.pvy += (ny * spd - g.pvy) * Math.min(1, rawDt * accelK);
      const vmag = Math.hypot(g.pvx, g.pvy);
      if (mag > 0.15) { g.pAngle = Math.atan2(ny, nx); if (Math.abs(nx) > 0.12) g.pFacing = nx < 0 ? -1 : 1; }
      if (vmag > 18) g.walkPhase += rawDt * (7.5 + (vmag / Math.max(1, spd)) * 7.5);
      // Per-hero locomotion trails (dust / skate sparks / levitation motes / acrobat afterimages)
      const isLevitator = ank.style === "levitator";
      if (g.onGround && (vmag > 120 || (isLevitator && vmag > 28))) {
        g.stepDustT = (g.stepDustT || 0) - rawDt;
        if (g.stepDustT <= 0) {
          g.stepDustT = ank.stepDustInterval || 0.24;
          spawnParts(g.px - g.pFacing * 10, g.py + 8, ank.stepDustColor || "#e2e8f0", 1, isLevitator ? 22 : 32, g.groundZ);
        }
      } else {
        g.stepDustT = 0.08;
      }
      if (mk.style === "acrobat" && vmag > 275 && (g.afterimageT || 0) <= 0) {
        g.afterimageT = 0.14;
        spawnGhost(g.px, g.py, g.pz, mk.trailColor || "#38bdf8");
      }
      // Expressive fluid motion springs: smooth turn, banking lean, squash/stretch, cape lag
      g.faceBlend += (g.pFacing - g.faceBlend) * Math.min(1, rawDt * 14);
      const maxLean = ank.maxLean != null ? ank.maxLean : 16;
      const bankMult = ank.bankMult != null ? ank.bankMult : 1.0;
      const targetLean = clamp((g.pvx / Math.max(1, spd)) * 13 * bankMult * g.pFacing + (g.gliding ? 8 : 0) + (g.blinkAiming ? 6 : 0), -maxLean, maxLean);
      g.bodyLean += (targetLean - g.bodyLean) * Math.min(1, rawDt * 12);
      g.squashY += (1 - g.squashY) * Math.min(1, rawDt * 12);
      g.capeLagX += (-g.pvx * 0.045 - g.capeLagX) * Math.min(1, rawDt * 8);
      g.capeLagY += (-g.pvy * 0.03 - g.capeLagY) * Math.min(1, rawDt * 8);
      g.px += g.pvx * rawDt; g.py += g.pvy * rawDt;
      const pRef = { x: g.px, y: g.py };
      resolvePillarPush(rm, pRef, 22);
      resolvePlatformWalls(rm, pRef, g.pz, 22);
      g.px = pRef.x; g.py = pRef.y;

      // Refresh grounding after horizontal move so render/HUD always see exact platform height
      g.groundZ = groundZAt(rm, g.px, g.py, g.pz);
      g.airHeight = Math.max(0, g.pz - g.groundZ);
      g.onGround = g.airHeight <= 1.5 && g.pvz <= 0;

      // Collect Sky-Coins guiding jump arcs across 2D platforms
      if (rm.skyCoins && rm.skyCoins.length > 0) {
        let untaken = 0;
        let tookAny = false;
        for (let ci = 0; ci < rm.skyCoins.length; ci += 1) {
          const scoin = rm.skyCoins[ci];
          if (scoin.taken) continue;
          if (Math.hypot(g.px - scoin.x, g.py - scoin.y) < 40 && Math.abs(g.pz - scoin.z) < 52) {
            scoin.taken = true;
            tookAny = true;
            g.gold += scoin.val;
            g.totalGoldEarned += scoin.val;
            spawnText(scoin.x, scoin.y, "+" + scoin.val + "G", "#fde047", scoin.z + 20);
            spawnParts(scoin.x, scoin.y, "#fde047", 5, 110, scoin.z);
            onSfx("scrap");
          } else {
            untaken += 1;
          }
        }
        if (tookAny && untaken === 0 && !rm.skyCourseCleared) {
          rm.skyCourseCleared = true;
          g.skyCoursesCleared = (g.skyCoursesCleared || 0) + 1;
          g.gold += 15;
          g.totalGoldEarned += 15;
          g.hp = Math.min(g.maxHp, g.hp + 15);
          gainBlinkXp(2);
          spawnRing(g.px, g.py, 150, "#fde047", 0.42, g.pz);
          setBanner("SKY COURSE CLEAR! +15G +15 HP", 2.2);
          onSfx("levelUp");
        }
      }

      // Smooth vertical elevation camera follows hero onto high 2D sky platforms
      const targetCamZ = Math.max(0, g.pz - 22);
      g.camZ += (targetCamZ - g.camZ) * Math.min(1, rawDt * 6.5);

      const tcx = clamp(g.px - VIEW_W * 0.5, 0, ROOM_W - VIEW_W);
      const tcy = clamp(g.py - VIEW_H * 0.5, 0, ROOM_H - VIEW_H);
      g.camX += (tcx - g.camX) * Math.min(1, rawDt * 7.5);
      g.camY += (tcy - g.camY) * Math.min(1, rawDt * 7.5);

      const inGap = rm.gaps.some((gp) => g.px > gp.x && g.px < gp.x + gp.w && g.py > gp.y && g.py < gp.y + gp.h);
      if (!inGap && g.pz <= gz + 1) { g.lastSafeX = g.px; g.lastSafeY = g.py; }
      else if (inGap && g.pz <= 2) { g.px = g.lastSafeX; g.py = g.lastSafeY; g.pvx = 0; g.pvy = 0; g.pz = 0; g.pvz = 0; setBanner("FELL INTO GAP! BLINK OR GLIDE!", 1.2); hurtPlayer(14); }

      const dh = DOOR_W * 0.5;
      const inN = rm.cleared && (rm.doors & 1) && Math.abs(g.px - ROOM_W * 0.5) < dh - 8;
      const inE = rm.cleared && (rm.doors & 2) && Math.abs(g.py - ROOM_H * 0.5) < dh - 8;
      const inS = rm.cleared && (rm.doors & 4) && Math.abs(g.px - ROOM_W * 0.5) < dh - 8;
      const inW = rm.cleared && (rm.doors & 8) && Math.abs(g.py - ROOM_H * 0.5) < dh - 8;
      if (rm.cleared && g.portalCd <= 0) {
        const blockBossSeal = (dstRm, pushX, pushY) => {
          if (dstRm && dstRm.type === ROOM_BOSS && (g.floorSealsBroken || 0) < (g.floorSealsRequired || 0)) {
            const rem = g.floorSealsRequired - g.floorSealsBroken;
            g.px = clamp(pushX, WALL_T + 36, ROOM_W - WALL_T - 36);
            g.py = clamp(pushY, WALL_T + 36, ROOM_H - WALL_T - 36);
            g.pvx = 0; g.pvy = 0; g.portalCd = 0.6;
            setBanner("BOSS SEALED! CLEAR " + String(rem) + " MORE ♦ SEAL ROOM" + (rem === 1 ? "" : "S") + "!", 2.4);
            onSfx("hurt");
            return true;
          }
          return false;
        };
        if (rm.stairUp && Math.hypot(g.px - rm.stairUp.x, g.py - rm.stairUp.y) < 58 && Math.abs(g.pz - rm.stairUp.z) < 42) {
          const dstUp = g.rooms3d[rm.stairUp.targetZ] && g.rooms3d[rm.stairUp.targetZ][g.roomY] && g.rooms3d[rm.stairUp.targetZ][g.roomY][g.roomX];
          if (blockBossSeal(dstUp, rm.stairUp.x - 86, rm.stairUp.y)) return;
          g.portalCd = 0.55; g.doorsTraversed += 1; g.stairsTraversed = (g.stairsTraversed || 0) + 1;
          enterRoom(g.roomX, g.roomY, 4, rm.stairUp.targetZ);
          onSfx("shrine");
          return;
        }
        if (rm.stairDown && Math.hypot(g.px - rm.stairDown.x, g.py - rm.stairDown.y) < 54 && g.pz < 28) {
          const dstDn = g.rooms3d[rm.stairDown.targetZ] && g.rooms3d[rm.stairDown.targetZ][g.roomY] && g.rooms3d[rm.stairDown.targetZ][g.roomY][g.roomX];
          if (blockBossSeal(dstDn, rm.stairDown.x + 86, rm.stairDown.y)) return;
          g.portalCd = 0.55; g.doorsTraversed += 1; g.stairsTraversed = (g.stairsTraversed || 0) + 1;
          enterRoom(g.roomX, g.roomY, 5, rm.stairDown.targetZ);
          onSfx("shrine");
          return;
        }
        if (inN && g.py <= WALL_T + 34) {
          if (blockBossSeal(g.rooms[g.roomY - 1] && g.rooms[g.roomY - 1][g.roomX], g.px, WALL_T + 68)) return;
          g.portalCd = 0.35; g.doorsTraversed += 1; enterRoom(g.roomX, g.roomY - 1, 0); return;
        }
        if (inE && g.px >= ROOM_W - WALL_T - 34) {
          if (blockBossSeal(g.rooms[g.roomY] && g.rooms[g.roomY][g.roomX + 1], ROOM_W - WALL_T - 68, g.py)) return;
          g.portalCd = 0.35; g.doorsTraversed += 1; enterRoom(g.roomX + 1, g.roomY, 1); return;
        }
        if (inS && g.py >= ROOM_H - WALL_T - 34) {
          if (blockBossSeal(g.rooms[g.roomY + 1] && g.rooms[g.roomY + 1][g.roomX], g.px, ROOM_H - WALL_T - 68)) return;
          g.portalCd = 0.35; g.doorsTraversed += 1; enterRoom(g.roomX, g.roomY + 1, 2); return;
        }
        if (inW && g.px <= WALL_T + 34) {
          if (blockBossSeal(g.rooms[g.roomY] && g.rooms[g.roomY][g.roomX - 1], WALL_T + 68, g.py)) return;
          g.portalCd = 0.35; g.doorsTraversed += 1; enterRoom(g.roomX - 1, g.roomY, 3); return;
        }
      }
      g.px = clamp(g.px, inW ? WALL_T + 8 : WALL_T + 26, inE ? ROOM_W - WALL_T - 8 : ROOM_W - WALL_T - 26);
      g.py = clamp(g.py, inN ? WALL_T + 8 : WALL_T + 26, inS ? ROOM_H - WALL_T - 8 : ROOM_H - WALL_T - 26);

      const cdC = Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5);
      if (rm.type === ROOM_SHRINE && !rm.rewardTaken && !rm.shrineActive && cdC < 64) {
        rm.shrineActive = true; rm.cleared = false; rm.spawned = true; rm.wavesLeft = 1;
        drawRoomHand();
        spawnWaveEnemies(4); setBanner("SHRINE AMBUSH! CLEAR FOR EPIC LOOT!", 2.2); onSfx("bossAlert");
      }
      if (rm.type === ROOM_HEAL && !rm.rewardTaken) {
        if (cdC < 82) {
          rm.healStandT = (rm.healStandT || 0) + rawDt;
          if (rm.healStandT >= 0.85) activateHealAltar(rm);
        } else {
          rm.healStandT = Math.max(0, (rm.healStandT || 0) - rawDt * 2);
        }
      }

      const sd = SIDEARMS[currentGunId()];
      g.gunMuzzleT = Math.max(0, g.gunMuzzleT - rawDt);
      let bestD = sd.range * sd.range, tx = 0, ty = 0, found = false;
      let flyBestD = sd.range * sd.range, ftx = 0, fty = 0, flyFound = false;
      for (const c of g.cores) { const d2 = (c.x - g.px) ** 2 + (c.y - g.py) ** 2; if (d2 * 0.65 < bestD) { bestD = d2 * 0.65; tx = c.x; ty = c.y; found = true; } }
      for (const e of g.enemies) {
        if (e.spawnT > 0) continue;
        const d2 = (e.x - g.px) ** 2 + (e.y - g.py) ** 2;
        if (e.dashOnly) {
          if (d2 < flyBestD) { flyBestD = d2; ftx = e.x; fty = e.y; flyFound = true; }
        } else if (d2 < bestD) {
          bestD = d2; tx = e.x; ty = e.y; found = true;
        }
      }
      if (!found && flyFound) { tx = ftx; ty = fty; found = true; }
      const taim = (g.controlMode === 1 && g.aimActive) ? Math.atan2(g.aimY, g.aimX) : (found ? Math.atan2(ty - g.py, tx - g.px) : g.pAngle);
      g.gunAim = taim;
      // Passive hero-body auto-fire removed: auto-fire turrets come exclusively from Deck Monster Drones & M-09 Tether!

      // Autonomous Monster Companion (drawn from Player Deck each combat/shrine/boss room!)
      const activeMonster = g.roomHand.find((cid) => CARDS[cid] && CARDS[cid].type === CARD_MONSTER);
      if (activeMonster !== undefined && found && !g.blinkAiming && !rm.cleared) {
        g.summonCd -= dt;
        const mFloorScale = 1 + (g.floorNum - 1) * 0.16;
        if (g.summonCd <= 0) {
          g.summonCd = activeMonster === 3 ? 1.7 : (activeMonster === 2 ? 1.45 : 1.35);
          const mxp = g.px + Math.cos(g.time * 1.9 + 2.4) * 68, myp = g.py + Math.sin(g.time * 1.9 + 2.4) * 50;
          const sa = Math.atan2(ty - myp, tx - mxp);
          const sCol = activeMonster === 1 ? "#67e8f9" : (activeMonster === 2 ? "#38bdf8" : (activeMonster === 5 ? "#facc15" : "#a855f7"));
          const sBase = activeMonster === 0 ? 12 : (activeMonster === 2 ? 11 : 9);
          const sDmg = Math.round(sBase * mFloorScale * (hasFusion(activeMonster) ? 1.35 : 1.0));
          if (g.projs.length < 140) g.projs.push({ x: mxp, y: myp, vx: Math.cos(sa) * 740, vy: Math.sin(sa) * 740, r: 7, life: 0.95, dmg: sDmg, pierce: activeMonster === 2 ? 1 + (hasFusion(2) ? 1 : 0) : 0, hitUid: 0, gunId: activeMonster === 1 ? 0 : (activeMonster === 2 ? 2 : 0), isSummon: true, applyStatic: activeMonster === 2, applyBurn: activeMonster === 5, color: sCol });
        }
        if (activeMonster === 5) {
          g.phoenixNovaCd -= dt;
          if (g.phoenixNovaCd <= 0) {
            g.phoenixNovaCd = 2.4;
            const pNovaDmg = Math.round(14 * mFloorScale * (hasFusion(5) ? 1.45 : 1.0));
            spawnRing(g.px, g.py, 175, "#facc15", 0.36);
            for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 175 + e.radius) {
              e.exposedT = 4.0; g.summonHits += 1;
              applyBurnStack(e, hasFusion(5) ? 2 : 1);
              damageEnemy(e, pNovaDmg, 180, Math.atan2(e.y - g.py, e.x - g.px), "PHOENIX!", false, g.px, g.py, false);
            }
          }
        }
      }

      // Tactician T3: Sentinel Turret Drone orbits hero and feeds STATIC stacks for Tesla Chain
      if (g.techs[10] && found && !g.blinkAiming) {
        g.turretCd -= dt;
        if (g.turretCd <= 0) {
          g.turretCd = 0.95;
          const drx = g.px + Math.cos(g.time * 2.2) * 58, dry = g.py + Math.sin(g.time * 2.2) * 44;
          const ta = Math.atan2(ty - dry, tx - drx);
          const tDmg = Math.round(10 * (1 + (g.floorNum - 1) * 0.16) * getBranchMasteryMult(2));
          if (g.projs.length < 140) g.projs.push({ x: drx, y: dry, vx: Math.cos(ta) * 760, vy: Math.sin(ta) * 760, r: 6, life: 0.95, dmg: tDmg, pierce: 0, hitUid: 0, gunId: 2, applyStatic: true, color: "#34d399" });
        }
      }

      for (let ci = g.crates.length - 1; ci >= 0; ci -= 1) {
        const c = g.crates[ci];
        if (!c) continue;
        c.hitFlash = Math.max(0, c.hitFlash - rawDt);
        if (c.fuseT > 0) { c.fuseT -= dt; if (c.fuseT <= 0) { detonateTnt(c); continue; } }
        if (Math.hypot(g.px - c.x, g.py - c.y) < 44 && g.pz <= 16 && c.kind === CRATE_GOLD) hitCrate(c);
      }
      for (let pi = g.projs.length - 1; pi >= 0; pi -= 1) {
        const p = g.projs[pi];
        if (!p) continue;
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.life <= 0 || p.x < WALL_T || p.x > ROOM_W - WALL_T || p.y < WALL_T || p.y > ROOM_H - WALL_T || pointInPillar(rm, p.x, p.y, 2)) {
          g.projs.splice(pi, 1);
          continue;
        }
        let rem = false;
        for (let ci = g.crates.length - 1; ci >= 0; ci -= 1) {
          const c = g.crates[ci];
          if (c && Math.hypot(p.x - c.x, p.y - c.y) < c.r + p.r) { hitCrate(c); rem = true; break; }
        }
        if (rem) { g.projs.splice(pi, 1); continue; }
        for (let ci = 0; ci < g.cores.length; ci += 1) {
          const c = g.cores[ci];
          if (Math.hypot(p.x - c.x, p.y - c.y) < 30) { c.hp -= p.dmg; c.hitFlash = 0.08; rem = true; if (c.hp <= 0) spawnRing(c.x, c.y, 90, EVO_COLORS[0], 0.3); break; }
        }
        if (g.cores.length > 0) compactInPlace(g.cores, (c) => c.hp > 0);
        if (rem) { g.projs.splice(pi, 1); continue; }
        for (let ei = g.enemies.length - 1; ei >= 0; ei -= 1) {
          const e = g.enemies[ei];
          if (!e || e.hp <= 0 || e.spawnT > 0 || e.uid === p.hitUid) continue;
          if (Math.hypot(p.x - e.x, p.y - e.y) < e.radius + p.r) {
            p.hitUid = e.uid;
            if (e.dashOnly) {
              damageEnemy(e, 0, 0, Math.atan2(p.vy, p.vx), null, false, p.x, p.y, false);
              if (p.pierce > 0) p.pierce -= 1; else { rem = true; break; }
              continue;
            }
            // Distinct sidearm tactical roles: Frost chills, Scatter blasts back, Arc applies STATIC, Rail pierces
            e.exposedT = 4.0;
            if (p.isSummon) g.summonHits += 1;
            else if (g.heroIdx === 2 && hasHeroTrait()) {
              g.sidearmHitCount = (g.sidearmHitCount || 0) + 1;
              if (g.sidearmHitCount % 3 === 0) e.exposedT = Math.max(e.exposedT, 4.2);
            }
            let kb = 70;
            if (p.gunId === 0 || hasRoomCard(7)) e.slowT = 2.4;
            else if (p.gunId === 1) kb = 340;
            else if (p.gunId === 2 && e.hasShield) e.shieldBrokenT = 3.0;
            if (p.applyStatic || p.gunId === 2 || hasFusion(2)) {
              applyStaticStack(e, hasFusion(2) ? 2 : 1, true);
            }
            if (p.applyBurn) applyBurnStack(e, 1);
            const pDmg = p.dmg * (e.slowT > 0 && hasFusion(1) ? 1.35 : 1.0);
            damageEnemy(e, pDmg, kb, Math.atan2(p.vy, p.vx), null, false, p.x - p.vx * 0.05, p.y - p.vy * 0.05, false);
            if (g.phase !== "playing") return;
            if (p.pierce > 0) p.pierce -= 1; else { rem = true; break; }
          }
        }
        if (rem) { g.projs.splice(pi, 1); }
      }
      for (let ei = g.eprojs.length - 1; ei >= 0; ei -= 1) {
        const ep = g.eprojs[ei];
        if (!ep) continue;
        ep.life -= dt; ep.x += ep.vx * dt; ep.y += ep.vy * dt;
        if (ep.life <= 0 || ep.x < WALL_T || ep.x > ROOM_W - WALL_T || ep.y < WALL_T || ep.y > ROOM_H - WALL_T || pointInPillar(rm, ep.x, ep.y, 2)) {
          g.eprojs.splice(ei, 1);
          continue;
        }
        if (Math.hypot(ep.x - g.px, ep.y - g.py) < 22 && g.pz < 36) {
          g.eprojs.splice(ei, 1);
          hurtPlayer(ep.dmg);
          if (g.phase !== "playing") return;
        }
      }
      for (let si = g.shocks.length - 1; si >= 0; si -= 1) {
        const sw = g.shocks[si];
        if (!sw) continue;
        sw.r += sw.speed * dt;
        if (sw.r >= sw.maxR) {
          g.shocks.splice(si, 1);
          continue;
        }
        if (Math.abs(Math.hypot(g.px - sw.x, g.py - sw.y) - sw.r) < sw.thickness) {
          if (g.pz >= 18) { if (!sw.jumpedOver) { sw.jumpedOver = true; g.shockwavesJumped += 1; gainBlinkXp(1); spawnText(g.px, g.py - g.pz - 46, "JUMP DODGE!", EVO_COLORS[0]); onSfx("xp"); } }
          else if (!sw.hitPlayer) {
            sw.hitPlayer = true;
            hurtPlayer(sw.dmg);
            if (g.phase !== "playing") return;
          }
        }
      }

      for (const e of g.enemies.slice()) {
        if (!e || e.hp <= 0) continue;
        if (e.spawnT > 0) { e.spawnT = Math.max(0, e.spawnT - dt); continue; }
        e.hitFlash = Math.max(0, e.hitFlash - rawDt); e.stunT = Math.max(0, e.stunT - dt);
        e.shieldBrokenT = Math.max(0, e.shieldBrokenT - dt);
        e.exposedT = Math.max(0, e.exposedT - dt);
        e.slowT = Math.max(0, e.slowT - dt);
        if (e.burnT > 0 && e.burnStacks > 0) {
          e.burnT = Math.max(0, e.burnT - dt);
          e.hp -= 4 * e.burnStacks * dt;
          if (e.burnT <= 0) e.burnStacks = 0;
          if (e.hp <= 0) { damageEnemy(e, 1, 0, 0, "BURN", false, e.x, e.y, false, false); continue; }
        }
        const dx = g.px - e.x, dy = g.py - e.y, d = Math.max(1, Math.hypot(dx, dy));
        const enx = dx / d, eny = dy / d;
        if (e.stunT <= 0) {
          let diff = Math.atan2(dy, dx) - e.facingAng;
          while (diff > PI) diff -= 2 * PI;
          while (diff < -PI) diff += 2 * PI;
          const turn = (e.kind >= 7 ? 1.55 : 1.9) * dt;
          e.facingAng += clamp(diff, -turn, turn);
        }

        if (e.stunT > 0) { e.vx *= 0.85; e.vy *= 0.85; }
        else if (e.kind === 10) {
          g.strategistProtoT -= dt;
          if (g.strategistProtoT <= 0) {
            g.strategistProtoT = e.bossPhase === 3 ? 5.2 : 7.5;
            let nextP = g.habitBlinks >= g.habitRanged && g.habitBlinks > 2 ? PROTO_SNARES : (g.habitGrounded > 90 ? PROTO_SEISMIC : PROTO_AEGIS);
            if (nextP === g.strategistProto) nextP = (nextP % 3) + 1;
            g.strategistProto = nextP; g.habitBlinks = 0; g.habitRanged = 0; g.habitGrounded = 0;
            e.hasShield = nextP === PROTO_AEGIS;
            setBanner(nextP === PROTO_SNARES ? "PROTOCOL: ANTI-BLINK SNARES!" : (nextP === PROTO_AEGIS ? "PROTOCOL: AEGIS MATRIX!" : "PROTOCOL: SEISMIC OVERRIDE!"), 2.4);
            onSfx("bossPhase");
          }
          e.spin += dt * (e.bossPhase === 3 ? 2.8 : 1.5);
          e.vx = (enx * (d > 280 ? 1 : (d < 170 ? -0.6 : 0)) - eny * 0.55) * e.speed;
          e.vy = (eny * (d > 280 ? 1 : (d < 170 ? -0.6 : 0)) + enx * 0.55) * e.speed;
          for (const c of g.cores) { c.hitFlash = Math.max(0, c.hitFlash - rawDt); const ca = e.spin * 0.7 + c.angOff; c.x = e.x + Math.cos(ca) * 124; c.y = e.y + Math.sin(ca) * 124; }
          e.attackT -= dt; e.shockT -= dt; e.tntDropT -= dt;
          if (e.attackT <= 0) {
            const cnt = g.strategistProto === PROTO_SNARES || e.bossPhase === 3 ? 14 : 10;
            for (let k = 0; k < cnt; k += 1) { const a = e.spin + k * ((2 * PI) / cnt); if (g.eprojs.length < 140) g.eprojs.push({ x: e.x, y: e.y, vx: Math.cos(a) * 255, vy: Math.sin(a) * 255, r: 9, life: 4, dmg: Math.floor(15 * DANGER_DMG[g.danger]), color: "#ec4899" }); }
            e.attackT = e.bossPhase === 3 ? 1.45 : 2.00;
          }
          if (e.shockT <= 0) { spawnShockwave(e.x, e.y, g.strategistProto === PROTO_SEISMIC ? 620 : 500, e.bossPhase === 3 ? 250 : 200, Math.floor(16 * DANGER_DMG[g.danger]), "#facc15"); tryTriggerQte(e, 1); e.shockT = g.strategistProto === PROTO_SEISMIC ? 2.9 : 4.0; }
          if (e.tntDropT <= 0) { spawnCrate(e.x + randf(-180, 180), e.y + randf(-150, 150), CRATE_TNT, true); e.tntDropT = 6.5; }
        } else if (e.kind >= 7 && e.kind <= 9) {
          e.vx = enx * e.speed; e.vy = eny * e.speed; e.attackT -= dt; e.shockT -= dt;
          if (e.attackT <= 0) {
            if (e.kind === 8 && d > 260) { spawnGhost(e.x, e.y, 0, "#a855f7"); e.x = clamp(g.px + randf(-160, 160), 110, ROOM_W - 110); e.y = clamp(g.py + randf(-140, 140), 110, ROOM_H - 140); tryTriggerQte(e, 0); }
            else for (let k = 0; k < 8; k += 1) { const a = g.time + k * ((2 * PI) / 8); if (g.eprojs.length < 140) g.eprojs.push({ x: e.x, y: e.y, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, r: 8, life: 3.4, dmg: Math.floor(13 * DANGER_DMG[g.danger]), color: "#f97316" }); }
            e.attackT = 2.75;
          }
          if (e.shockT <= 0) { spawnShockwave(e.x, e.y, 380, 190, Math.floor(14 * DANGER_DMG[g.danger]), "#f87171"); tryTriggerQte(e, 1); e.shockT = 4.0; }
        } else if (e.kind === 1) {
          e.vx = enx * e.speed; e.vy = eny * e.speed; e.shockT -= dt;
          if (e.shockT <= 0 && d < 360) { spawnShockwave(e.x, e.y, 310, 195, Math.floor(14 * DANGER_DMG[g.danger]), "#f97316"); e.shockT = 3.4; }
        } else if (e.kind === 2) {
          if (e.chargeT > 0) { e.chargeT -= dt; e.vx = e.cdx * 410; e.vy = e.cdy * 410; }
          else if (e.windupT > 0) { e.windupT -= dt; e.vx = 0; e.vy = 0; if (e.windupT <= 0) e.chargeT = 0.45; }
          else { e.vx = enx * e.speed; e.vy = eny * e.speed; e.attackT -= dt; if (e.attackT <= 0 && d < 440) { e.cdx = enx; e.cdy = eny; e.windupT = 0.62; e.attackT = 2.9; spawnRing(e.x, e.y, e.radius * 2.4, "#f97316", 0.52); if (d < 290) tryTriggerQte(e, 0); } }
        } else if (e.kind === 3) {
          if (e.windupT > 0) {
            e.windupT -= dt; e.vx = 0; e.vy = 0;
            if (e.windupT <= 0) {
              const fan = g.floorNum >= 6 ? 5 : 3;
              const baseA = Math.atan2(e.cdy, e.cdx);
              for (let fi = 0; fi < fan; fi += 1) {
                const off = (fi - (fan - 1) * 0.5) * 0.22;
                const a = baseA + off;
                if (g.eprojs.length < 220) g.eprojs.push({ x: e.x, y: e.y, vx: Math.cos(a) * 410, vy: Math.sin(a) * 410, r: 8, life: 2.8, dmg: Math.floor(14 * DANGER_DMG[g.danger]), color: "#ec4899" });
              }
            }
          } else {
            const m = d < 260 ? -0.6 : (d > 420 ? 0.7 : 0); e.vx = enx * e.speed * m; e.vy = eny * e.speed * m; e.attackT -= dt;
            if (e.attackT <= 0 && d < 620) { e.cdx = enx; e.cdy = eny; e.windupT = 0.68; e.attackT = 2.95; spawnRing(e.x, e.y, e.radius * 2.1, "#ec4899", 0.45); if (g.blinkCharges > 0 || g.qte.active) tryTriggerQte(e, 2); }
          }
        } else if (e.isFlying) {
          e.deflectTxtCd = Math.max(0, (e.deflectTxtCd || 0) - rawDt);
          const fState = e.flyState || "hover";
          if (fState === "hover") {
            const targetZ = (e.cruiseZ || 124) + Math.sin(g.time * 4.2 + e.uid) * 12;
            e.z += (targetZ - (e.z || 0)) * Math.min(1, dt * 4.8);
            const pull = d > 420 ? 0.9 : (d < 220 ? -0.6 : 0.12);
            e.vx = (enx * pull - eny * 0.85 * (e.orbitDir || 1)) * e.speed;
            e.vy = (eny * pull + enx * 0.85 * (e.orbitDir || 1)) * e.speed;
            e.attackT -= dt;
            const campLimit = e.kind === 5 ? 1.20 : 1.65;
            if (g.pz < 28 && (g.groundCampT || 0) >= campLimit && e.attackT <= 0.35) {
              e.flyState = "dive_windup";
              e.flyT = e.kind === 5 ? 0.62 : 0.68;
              e.diveTx = g.px;
              e.diveTy = g.py;
              e.diveTz = 0;
              e.attackT = e.kind === 5 ? 2.5 : 2.9;
              g.diveBombsTriggered = (g.diveBombsTriggered || 0) + 1;
              spawnRing(e.diveTx, e.diveTy, 84, "#ef4444", 0.65, 0);
              spawnText(e.x, e.y, "DIVE LOCK!", "#fb7185", (e.z || 0) + 32);
              onSfx("bossAlert");
            } else if (e.attackT <= 0 && d < 560) {
              e.flyState = "dash_windup";
              e.flyT = 0.56;
              e.cdx = enx;
              e.cdy = eny;
              e.diveTx = g.px;
              e.diveTy = g.py;
              e.diveTz = g.pz;
              e.attackT = e.kind === 4 ? 2.3 : 2.7;
              spawnRing(e.x, e.y, e.radius * 2.6, "#38bdf8", 0.48, e.z || 0);
            }
          } else if (fState === "dash_windup") {
            e.vx = -enx * 45;
            e.vy = -eny * 45;
            e.cdx = enx; e.cdy = eny;
            e.diveTx = g.px; e.diveTy = g.py; e.diveTz = g.pz;
            e.flyT -= dt;
            if (e.flyT <= 0) {
              e.flyState = "dashing";
              e.flyT = 0.44;
              e.cdx = enx; e.cdy = eny;
              e.diveTz = Math.max(24, g.pz);
              onSfx("dash");
            }
          } else if (fState === "dashing") {
            e.vx = e.cdx * 560;
            e.vy = e.cdy * 560;
            const tzDash = Math.max(24, e.diveTz || 60);
            e.z += (tzDash - (e.z || 0)) * Math.min(1, dt * 8.0);
            if (Math.hypot(e.x - g.px, e.y - g.py) < e.radius + 22 && Math.abs(g.pz - (e.z || 0)) < 58) {
              hurtPlayer(e.dmg);
              if (g.phase !== "playing") return;
            }
            e.flyT -= dt;
            if (e.flyT <= 0) {
              e.flyState = "recover";
              e.flyT = 0.55;
            }
          } else if (fState === "dive_windup") {
            e.vx *= 0.85;
            e.vy *= 0.85;
            e.z = (e.z || 0) + 75 * dt;
            if (g.pz < 28) {
              e.diveTx += (g.px - e.diveTx) * Math.min(1, dt * 2.2);
              e.diveTy += (g.py - e.diveTy) * Math.min(1, dt * 2.2);
            }
            e.flyT -= dt;
            if (e.flyT <= 0) {
              e.flyState = "diving";
              e.flyT = 0.48;
              onSfx("dash");
            }
          } else if (fState === "diving") {
            const ddx = e.diveTx - e.x, ddy = e.diveTy - e.y, ddl = Math.hypot(ddx, ddy);
            if (ddl > 8) { e.vx = (ddx / ddl) * 680; e.vy = (ddy / ddl) * 680; }
            else { e.vx = 0; e.vy = 0; }
            e.z = Math.max(0, (e.z || 0) - 520 * dt);
            if ((e.z || 0) < 46 && Math.hypot(e.x - g.px, e.y - g.py) < e.radius + 36 && g.pz < 42) {
              hurtPlayer(Math.round(e.dmg * 1.15));
              if (g.phase !== "playing") return;
            }
            e.flyT -= dt;
            if ((e.z || 0) <= 4 || e.flyT <= 0) {
              e.z = 0;
              spawnShockwave(e.x, e.y, e.kind === 5 ? 330 : 260, 225, e.dmg, "#ef4444");
              g.shake = Math.max(g.shake, 7);
              spawnRing(e.x, e.y, 120, "#f97316", 0.36, 0);
              onSfx("wallSlam");
              e.flyState = "recover";
              e.flyT = 0.80;
              e.exposedT = Math.max(e.exposedT, 2.2);
            }
          } else {
            e.vx *= 0.88;
            e.vy *= 0.88;
            const recZ = (e.cruiseZ || 124) * 0.85;
            e.z += (recZ - (e.z || 0)) * Math.min(1, dt * 3.8);
            e.flyT -= dt;
            if (e.flyT <= 0) e.flyState = "hover";
          }
        } else if (e.kind === 8) {
          e.vx = enx * e.speed * 0.85 - eny * e.speed * 0.65; e.vy = eny * e.speed * 0.85 + enx * e.speed * 0.65;
          e.spin += dt * 1.4; e.attackT -= dt;
          if (e.attackT <= 0 && d < 580) {
            for (let k = 0; k < 4; k += 1) {
              const a = e.spin + k * (PI * 0.5);
              if (g.eprojs.length < 220) g.eprojs.push({ x: e.x, y: e.y, vx: Math.cos(a) * 265, vy: Math.sin(a) * 265, r: 8, life: 3.1, dmg: Math.floor(12 * DANGER_DMG[g.danger]), color: "#38bdf8" });
            }
            e.attackT = 2.4;
          }
        } else { e.vx = enx * e.speed; e.vy = eny * e.speed; }

        if (e.slowT > 0) { e.vx *= 0.6; e.vy *= 0.6; }
        const kbs = Math.hypot(e.kbX, e.kbY);
        e.x += (e.vx + e.kbX) * dt; e.y += (e.vy + e.kbY) * dt;
        const dec = Math.pow(0.06, dt); e.kbX *= dec; e.kbY *= dec;
        let sl = false;
        if (e.x < WALL_T + e.radius) { e.x = WALL_T + e.radius; if (kbs > 180) sl = true; e.kbX = Math.abs(e.kbX) * 0.2; }
        if (e.x > ROOM_W - WALL_T - e.radius) { e.x = ROOM_W - WALL_T - e.radius; if (kbs > 180) sl = true; e.kbX = -Math.abs(e.kbX) * 0.2; }
        if (e.y < WALL_T + e.radius) { e.y = WALL_T + e.radius; if (kbs > 180) sl = true; e.kbY = Math.abs(e.kbY) * 0.2; }
        if (e.y > ROOM_H - WALL_T - e.radius) { e.y = ROOM_H - WALL_T - e.radius; if (kbs > 180) sl = true; e.kbY = -Math.abs(e.kbY) * 0.2; }
        const bpx = e.x, bpy = e.y;
        if (!e.isFlying) {
          resolvePillarPush(rm, e, e.radius);
          resolvePlatformWalls(rm, e, 0, e.radius);
        }
        if (!e.isFlying && (e.x !== bpx || e.y !== bpy) && kbs > 210) sl = true;
        if (sl) {
          e.stunT = 0.55; e.exposedT = 4.0;
          if (g.heroIdx === 1 && hasHeroTrait()) {
            g.roomShieldHp = Math.min(80, (g.roomShieldHp || 0) + 8);
          }
          const domino = hasDominoSynergy();
          const wallDmg = domino
            ? Math.round((55 + kbs * 0.16) * (1 + (g.floorNum - 1) * 0.25) * getBranchMasteryMult(1))
            : 28;
          damageEnemy(e, wallDmg, 0, 0, domino ? "DOMINO SLAM!" : "WALL SLAM!", false, g.px, g.py, true);
          if (domino) {
            spawnRing(e.x, e.y, 145, "#f97316", 0.34);
            for (const o of g.enemies.slice()) {
              if (o && o !== e && o.hp > 0 && o.spawnT <= 0 && Math.hypot(o.x - e.x, o.y - e.y) < 145 + o.radius) {
                o.stunT = Math.max(o.stunT, 0.45);
                o.exposedT = 4.0;
                damageEnemy(o, Math.round(wallDmg * 0.65), 260, Math.atan2(o.y - e.y, o.x - e.x), "PINBALL!", false, e.x, e.y, false, false);
              }
            }
          }
          onSfx("wallSlam");
        }
        if (e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 140 && hasRoomCard(13)) triggerRoomTrap("near", e);
        if (!e.isFlying && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < e.radius + 20 && g.pz < 30) {
          hurtPlayer(e.dmg);
          if (g.phase !== "playing") return;
        }
      }

      // Objective Mini-Games progression (KOTH / BEACONS / SURVIVE)
      if (!rm.cleared && rm.spawned && rm.type === ROOM_COMBAT) {
        const objMult = 1 + g.flowStacks * 0.1 + (g.techs[7] ? 0.35 : 0) + (hasRoomCard(9) ? 0.3 : 0) + (hasFusion(3) ? 0.45 : 0);
        if (rm.objType === OBJ_KOTH) {
          const pIn = Math.hypot(g.px - rm.kothX, g.py - rm.kothY) <= rm.kothR;
          const contested = g.enemies.some((e) => e.spawnT <= 0 && Math.hypot(e.x - rm.kothX, e.y - rm.kothY) <= rm.kothR);
          if (pIn) rm.objProg += (contested ? 3.5 : 12.5) * objMult * rawDt;
          if (!rm.kothShifted && rm.objProg >= 50) {
            rm.kothShifted = true; rm.kothX = ROOM_W * 0.32; rm.kothY = ROOM_H * 0.64;
            if (hasRoomCard(17)) triggerRoomTrap("obj-50");
            setBanner("HILL SHIFTED! MOVE TO NEW ZONE!", 1.8);
          }
          if (rm.objProg >= rm.objMax) completeRoomObjective(rm, OBJ_KOTH);
        } else if (rm.objType === OBJ_BEACONS) {
          let done = 0;
          for (const b of rm.beacons) {
            if (!b.active && Math.hypot(g.px - b.x, g.py - b.y) < 76) {
              b.active = true; spawnRing(b.x, b.y, 120, "#38bdf8", 0.38); onSfx("shopBuy");
            }
            if (b.active) done += 1;
          }
          rm.objProg = done;
          if (done >= rm.objMax) completeRoomObjective(rm, OBJ_BEACONS);
        } else if (rm.objType === OBJ_SURVIVE) {
          rm.objProg = Math.max(0, rm.objProg - rawDt * (1 + (g.techs[7] ? 0.35 : 0)));
          if (rm.objProg <= 0) completeRoomObjective(rm, OBJ_SURVIVE);
        }
      }

      if (!rm.cleared && rm.spawned && g.enemies.length === 0) {
        if (rm.wavesLeft > 0) {
          rm.wavesLeft -= 1;
          spawnWaveEnemies(3 + (rm.type === ROOM_SHRINE ? 2 : (g.floorNum > 3 ? 2 : 1)));
          setBanner("REINFORCEMENTS INCOMING!", 1.8); onSfx("bossAlert");
        } else {
          completeRoomObjective(rm, rm.type === ROOM_COMBAT ? rm.objType : OBJ_NONE);
        }
      }

      const magR = g.evos[7] ? 260 : 160;
      for (let ki = g.pickups.length - 1; ki >= 0; ki -= 1) {
        const pk = g.pickups[ki];
        if (!pk) continue;
        pk.life -= pk.vacuum ? 0 : dt;
        if (pk.life <= 0) { g.pickups.splice(ki, 1); continue; }
        const d = Math.hypot(pk.x - g.px, pk.y - g.py);
        if (pk.vacuum) {
          pk.vacuumT = (pk.vacuumT || 0) + rawDt;
          const pullSpd = 520 + pk.vacuumT * 980;
          if (d > 1) { pk.x += ((g.px - pk.x) / d) * pullSpd * rawDt; pk.y += ((g.py - pk.y) / d) * pullSpd * rawDt; }
        } else if (d < magR && d > 1) {
          pk.x += ((g.px - pk.x) / d) * 440 * rawDt; pk.y += ((g.py - pk.y) / d) * 440 * rawDt;
        }
        if (d < 34 || (pk.vacuum && pk.vacuumT >= 0.65)) {
          g.pickups.splice(ki, 1);
          if (pk.kind === 0) {
            g.gold += pk.val; g.totalGoldEarned += pk.val;
            spawnText(g.px, g.py - g.pz - 38, "+" + pk.val + "G", "#facc15");
            onSfx("scrap");
          } else {
            g.hp = Math.min(g.maxHp, g.hp + pk.val);
            spawnText(g.px, g.py - g.pz - 38, "+" + pk.val + " HP", "#34d399");
            onSfx("xp");
          }
        }
      }
      for (let ei = 0; ei < g.enemies.length; ei += 1) {
        const e = g.enemies[ei];
        if (!e || e.hp <= 0 || e.spawnT > 0) { if (e) e._execReady = false; continue; }
        const ready = isEnemyExecReady(e);
        e._execReady = ready;
        if (ready) {
          e.bleedCd = (e.bleedCd || 0) - rawDt;
          if (e.bleedCd <= 0) {
            e.bleedCd = e.hp < e.maxHp * 0.35 ? 0.09 : 0.14;
            if (g.bloodDrops.length >= 70) g.bloodDrops.shift();
            g.bloodDrops.push({
              x: e.x + randf(-e.radius * 0.55, e.radius * 0.55),
              y: e.y + randf(-e.radius * 0.25, e.radius * 0.25),
              z: (e.isFlying ? (e.z || 0) : 0) + randf(18, 36),
              vx: randf(-22, 22),
              vy: randf(-10, 12),
              vz: randf(-12, 24),
              size: randf(2.6, 4.8),
              color: vfxRand() < 0.35 ? "#ef4444" : (vfxRand() < 0.65 ? "#dc2626" : "#991b1b"),
              life: 0.72,
            });
          }
        }
      }
      for (const bd of g.bloodDrops) {
        bd.life -= rawDt;
        bd.x += bd.vx * rawDt;
        bd.y += bd.vy * rawDt;
        bd.vz -= 290 * rawDt;
        bd.z += bd.vz * rawDt;
        if (bd.z <= 0) {
          bd.z = 0;
          bd.life = 0;
          if (g.bloodPuddles.length >= 40) g.bloodPuddles.shift();
          g.bloodPuddles.push({
            x: bd.x,
            y: bd.y,
            rx: randf(5, 11),
            ry: randf(2.5, 5),
            life: 4.5,
            maxLife: 4.5,
          });
        }
      }
      compactInPlace(g.bloodDrops, (bd) => bd.life > 0);
      for (let i = 0; i < g.bloodPuddles.length; i += 1) { g.bloodPuddles[i].life -= rawDt; }
      compactInPlace(g.bloodPuddles, (bp) => bp.life > 0);
      for (let i = 0; i < g.parts.length; i += 1) { const p = g.parts[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      compactInPlace(g.parts, (p) => p.life > 0);
      for (let i = 0; i < g.rings.length; i += 1) { const r = g.rings[i]; r.life -= rawDt; r.r = r.maxR * (1 - r.life / r.maxLife); }
      compactInPlace(g.rings, (r) => r.life > 0);
      for (let i = 0; i < g.texts.length; i += 1) { const t = g.texts[i]; t.life -= rawDt; t.y += t.vy * rawDt; }
      compactInPlace(g.texts, (t) => t.life > 0);
    }

    initBgMotes();

    function loadScenario(spec) {
      const s = spec && typeof spec === "object" ? spec : {};
      startRun({
        heroIdx: typeof s.heroIdx === "number" ? s.heroIdx : 0,
        danger: typeof s.danger === "number" ? s.danger : 0,
        seed: typeof s.seed === "number" ? s.seed : 4242,
        skipCutscene: true,
        instantBoss: Boolean(s.instantBoss),
      });
      if (s.unlockBlink) {
        g.progression.effectiveUnlockLevel = Math.max(g.progression.effectiveUnlockLevel || 0, 3);
        g.forceFullComplexity = true;
        syncComplexityTier();
        syncBlinkCaps();
        g.blinkCharges = g.blinkMaxCharges;
      }
      if (typeof s.px === "number") g.px = s.px;
      if (typeof s.py === "number") g.py = s.py;
      if (typeof s.gold === "number") g.gold = s.gold;
      if (Array.isArray(s.powerups)) {
        for (let i = 0; i < s.powerups.length; i += 1) applyFloorPowerup(s.powerups[i]);
      }
      if (Array.isArray(s.enemies)) {
        g.enemies = [];
        for (let i = 0; i < s.enemies.length; i += 1) {
          const es = s.enemies[i];
          const en = spawnEnemy(es.kind || 0, es.x || (g.px + 180), es.y || g.py);
          if (en) {
            en.spawnT = 0;
            if (typeof es.hp === "number") { en.hp = es.hp; en.maxHp = Math.max(en.maxHp, es.hp); }
          }
        }
      }
      if (Array.isArray(s.loot)) {
        for (let i = 0; i < s.loot.length; i += 1) {
          const ls = s.loot[i];
          addGearToBag(rollGear(typeof ls.slot === "number" ? ls.slot : -1, ls.floor || g.floorNum, typeof ls.rarity === "number" ? ls.rarity : RAR_RARE));
        }
      }
      capturedSfx = [];
      return g;
    }

    function stepScripted(dt, inp) {
      capturedSfx = [];
      if (inp && typeof inp === "object") {
        if (typeof inp.moveX === "number") g.moveX = inp.moveX;
        if (typeof inp.moveY === "number") g.moveY = inp.moveY;
        if (typeof inp.aimX === "number") g.aimX = inp.aimX;
        if (typeof inp.aimY === "number") g.aimY = inp.aimY;
        if (typeof inp.aimActive === "boolean") g.aimActive = inp.aimActive;
        if (typeof inp.jumpHeld === "boolean") g.jumpHeld = inp.jumpHeld;
        if (inp.jumpReq) g.jumpReq = true;
        if (inp.slashReq) g.slashReq = true;
        if (typeof inp.blinkHeld === "boolean") { g.prevBlinkHeld = g.blinkHeld; g.blinkHeld = inp.blinkHeld; }
        if (inp.blinkExecReq) g.blinkExecReq = true;
      }
      step(dt);
      const out = capturedSfx.slice();
      capturedSfx = [];
      return out;
    }

    function seekToTime(targetSec, scenarioSpec, scriptFn, stepHz) {
      const hz = typeof stepHz === "number" && stepHz >= 15 ? stepHz : 60;
      const dt = 1 / hz;
      const total = Math.max(0, Math.round(Math.max(0, targetSec || 0) * hz));
      loadScenario(scenarioSpec);
      const sfxLog = [];
      for (let i = 0; i < total; i += 1) {
        const t = i * dt;
        const inp = typeof scriptFn === "function" ? scriptFn(t, g) : null;
        const evs = stepScripted(dt, inp);
        for (let k = 0; k < evs.length; k += 1) {
          sfxLog.push({ t: t, sfx: evs[k].sfx });
        }
      }
      return { t: g.time, sfxLog: sfxLog, state: g };
    }

    return {
      state: g, director, curRoom, setPhase, setBanner, startRun, startDemo, stopDemo, stepDemoAi, step, generateFloor, enterRoom,
      loadScenario, stepScripted, seekToTime,
      decorateRoom3d, groundZAt, supportPlatformAt, resolvePlatformWalls, navBfsDir, spawnEnemy, damageEnemy, hurtPlayer,
      updateBlinkTarget, executeBlink, tryTriggerQte, executeQteCounter,
      rollGear, addGearToBag, equipBagItem, equipBagItemByUid, salvageBagItem, forgeCostFor, forgeUpgradeEquipped, previewForgeUpgrade,
      pushRewardToast, dismissRewardToast, formatGearDiffParts,
      openShop, buyShopSlot, canUnlockTech, unlockTech, respecTechs, getRespecCost, previewTechStats, applyEvo, gainBlinkXp, completeRoomObjective,
      drawRoomHand, triggerRoomTrap, hasRoomCard, hasEnemyCard, setDeckCard, selectPreset, saveCustomPreset,
      setProgression, getProgression, setDeckMode, selectEternalDeck, saveEternalDeck, promoteSeasonToEternal,
      generateDraftChoices, pickDraftCard, pickBossDraftCard, recordRoundEnded, syncComplexityTier,
      hasMechanic, hasHeroTrait, getEffectiveUnlockLevel, setWeeklyResetUnlocks, resetSeasonLoopNow,
      interactRoom, interactPrompt, applyFloorPowerup, setUnlockedLore, unlockNextLoreRelic,
      startCutscene, startCutsceneReel, advanceCutscene, skipCutscene, closeJournalNote, activateHealAltar,
      getBlinkRange, getBlinkDmg, getExecMult, getExpectedBlinkDmg, isEnemyExecReady, getBlinkRechargeDur, getMoveSpeed, getGlideMult, getSidearmDmg, getSlashDmg, getSlashCooldown, getSlashReach, getHeroKit, getDrPct, currentGunId,
      getBranchCount, getBranchMasteryMult, getActiveHybridCombos, hasHybridCombo, getActiveSynergies,
      getPowerSummary: () => ({
        floorNum: g.floorNum,
        danger: g.danger,
        slashDmg: Math.round(getSlashDmg()),
        slashCd: Number(getSlashCooldown().toFixed(3)),
        slashReach: getSlashReach(),
        blinkDmg: Math.round(getBlinkDmg()),
        execDmg: Math.round(getBlinkDmg() * getExecMult()),
        sidearmDmg: Math.round(getSidearmDmg()),
        armor: g.armor,
        drPct: getDrPct(),
        synergies: getActiveSynergies(),
        hybridCombos: getActiveHybridCombos(),
        branchMastery: [getBranchMasteryMult(0), getBranchMasteryMult(1), getBranchMasteryMult(2)],
      }),
      getDerivedStats: buildDerivedStats,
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
      _debug: () => g,
    };
  }

  return { createEngine };
});
