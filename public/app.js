(function () {
  "use strict";

  const content = window.ArenaForgeContent;
  const sprites = window.ArenaForgeSprites.createSpriteAtlas();
  const audio = window.ArenaForgeAudio.createAudioEngine();
  const el = window.PocketUI.el;

  const {
    ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE,
    CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS,
    ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL,
    OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE,
    CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS,
    SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC,
    HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES,
    BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES,
    COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck,
  } = content;
  const STORY_CUTSCENE_ORDER = Array.isArray(content.STORY_CUTSCENE_ORDER) && content.STORY_CUTSCENE_ORDER.length > 0
    ? content.STORY_CUTSCENE_ORDER
    : [0, 5, 6, 1, 7, 8, 2, 9, 10, 3, 4];

  const canvas = document.getElementById("gameCanvas");
  const isAppleWebKit = /iPad|iPhone|iPod/.test(navigator.userAgent || "") ||
    (/Safari/.test(navigator.userAgent || "") && !/Chrome|Chromium|Android/.test(navigator.userAgent || "")) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let ctx = null;
  if (isAppleWebKit) {
    ctx = canvas.getContext("2d");
  } else {
    try { ctx = canvas.getContext("2d", { alpha: false, desynchronized: true }); } catch (e) {}
    if (!ctx) ctx = canvas.getContext("2d");
  }
  const AUTO_DEMO_IDLE_SEC = 60;
  const adManager = (window.BlinkAdManager && typeof window.BlinkAdManager.createAdManager === "function")
    ? window.BlinkAdManager.createAdManager({ enabled: false, mode: "test" })
    : { isEnabled: () => false, setEnabled: () => false, setDevDisable: () => false, getStatusLabel: () => "ADS: OFF (DEV)", syncBanner: () => false, showRewardedAd: () => false, maybeShowInterstitial: () => false };
  let pendingAdGoldBonus = 0;
  const previewCanvas = document.getElementById("invPreviewCanvas");
  const pCtx = previewCanvas ? previewCanvas.getContext("2d") : null;

  const titleOverlay = document.getElementById("titleOverlay");
  const inventoryOverlay = document.getElementById("inventoryOverlay");
  const forgeOverlay = document.getElementById("forgeOverlay");
  const controlsOverlay = document.getElementById("controlsOverlay");
  const shopOverlay = document.getElementById("shopOverlay");
  const upgradeOverlay = document.getElementById("upgradeOverlay");
  const deckOverlay = document.getElementById("deckOverlay");
  const graphOverlay = document.getElementById("graphOverlay");
  const cutsceneOverlay = document.getElementById("cutsceneOverlay");
  const loreOverlay = document.getElementById("loreOverlay");
  const journalNoteOverlay = document.getElementById("journalNoteOverlay");
  const journalNoteMeta = document.getElementById("journalNoteMeta");
  const journalNoteTitle = document.getElementById("journalNoteTitle");
  const journalNoteByline = document.getElementById("journalNoteByline");
  const journalNoteBody = document.getElementById("journalNoteBody");
  const journalNoteReward = document.getElementById("journalNoteReward");
  const btnJournalClose = document.getElementById("btnJournalClose");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const bossDraftOverlay = document.getElementById("bossDraftOverlay");
  const bossDraftHeader = document.getElementById("bossDraftHeader");
  const bossDraftCards = document.getElementById("bossDraftCards");
  const endOverlay = document.getElementById("endOverlay");
  const srBanner = document.getElementById("srBanner");

  const titleHeroImg = document.getElementById("titleHeroImg");
  const titleHeroGlow = document.getElementById("titleHeroGlow");
  const titleHeroName = document.getElementById("titleHeroName");
  const titleHeroStats = document.getElementById("titleHeroStats");
  const titleHeroKit = document.getElementById("titleHeroKit");
  const titleHeroTrait = document.getElementById("titleHeroTrait");
  const titleSeasonBadge = document.getElementById("titleSeasonBadge");
  const titleProgStrip = document.getElementById("titleProgStrip");

  const mobileTopBar = document.getElementById("mobileTopBar");
  const btnMobPause = document.getElementById("btnMobPause");
  const btnMobTech = document.getElementById("btnMobTech");
  const mobTechBadge = document.getElementById("mobTechBadge");
  const btnMobInv = document.getElementById("btnMobInv");
  const btnMobDeck = document.getElementById("btnMobDeck");
  const btnMobGuide = document.getElementById("btnMobGuide");
  const coachBanner = document.getElementById("coachBanner");
  const mobileTouchPad = document.getElementById("mobileTouchPad");
  const btnTouchBlink = document.getElementById("btnTouchBlink");
  const touchBlinkLabel = document.getElementById("touchBlinkLabel");
  const touchBlinkPips = document.getElementById("touchBlinkPips");
  const btnTouchHit = document.getElementById("btnTouchHit");
  const touchHitIcon = document.getElementById("touchHitIcon");
  const touchHitLabel = document.getElementById("touchHitLabel");
  const touchHitPips = document.getElementById("touchHitPips");
  const rewardToastStack = document.getElementById("rewardToastStack");
  const paperMath = typeof window.PaperMotionMath !== "undefined" ? window.PaperMotionMath : null;
  const paperSpriteRenderer = (typeof window.PaperSprite !== "undefined" && window.PaperSprite.createPaperSpriteRenderer)
    ? window.PaperSprite.createPaperSpriteRenderer({ maxCache: 96, rimPx: 3, rimColor: "#f8f4e8" })
    : null;
  let paperRimEnabled = true;
  try {
    const savedRim = window.localStorage.getItem("bb.paperRim.v1");
    if (savedRim === "0") paperRimEnabled = false;
  } catch (e) {}
  let lastRewardToastKey = "";
  let lastTouchHitPipsKey = "";
  const btnTouchJump = document.getElementById("btnTouchJump");
  const touchJumpIcon = document.getElementById("touchJumpIcon");
  const touchJumpLabel = document.getElementById("touchJumpLabel");

  const invTraitBar = document.getElementById("invTraitBar");
  const invGlossaryBar = document.getElementById("invGlossaryBar");
  const invExplainer = document.getElementById("invExplainer");
  const techHybridBar = document.getElementById("techHybridBar");
  const btnTechRespec = document.getElementById("btnTechRespec");
  const howToPlayCards = document.getElementById("howToPlayCards");
  const btnGuideTabTouch = document.getElementById("btnGuideTabTouch");
  const btnGuideTabPad = document.getElementById("btnGuideTabPad");
  const btnGuideTabKb = document.getElementById("btnGuideTabKb");
  const btnPauseMusic = document.getElementById("btnPauseMusic");
  const btnPauseTouch = document.getElementById("btnPauseTouch");
  const btnPausePaperRim = document.getElementById("btnPausePaperRim");
  const btnPauseAds = document.getElementById("btnPauseAds");
  const adBannerSlot = document.getElementById("adBannerSlot");
  const btnEndRewardAd = document.getElementById("btnEndRewardAd");
  const btnStartRun = document.getElementById("btnStartRun");
  const btnCycleMode = document.getElementById("btnCycleMode");
  const btnToggleWeeklyReset = document.getElementById("btnToggleWeeklyReset");
  const btnPlayerProfile = document.getElementById("btnPlayerProfile");
  const btnStartBoss = document.getElementById("btnStartBoss");
  const btnStartDemo = document.getElementById("btnStartDemo");
  const btnTitleDeck = document.getElementById("btnTitleDeck");
  const btnTitleLore = document.getElementById("btnTitleLore");
  const btnTitleBook = document.getElementById("btnTitleBook");
  const btnTitleGraph = document.getElementById("btnTitleGraph");
  const btnCycleHero = document.getElementById("btnCycleHero");
  const btnCycleDanger = document.getElementById("btnCycleDanger");
  const btnGameStudio = document.getElementById("btnGameStudio");
  const btnExitPortal = document.getElementById("btnExitPortal");
  const titleHint = document.getElementById("titleHint");
  const isStandaloneApp = Boolean(window.PocketPad);
  let lastPadEventCount = 0;
  let padDirectConnected = false;
  try { console.info("[BB-PAD] PocketPad=" + Boolean(window.PocketPad) + " standalone=" + isStandaloneApp); } catch (e) {}

  const invTitle = document.getElementById("invTitle");
  const invStatsGrid = document.getElementById("invStatsGrid");
  const invEquippedList = document.getElementById("invEquippedList");
  const invBagHeader = document.getElementById("invBagHeader");
  const invBagList = document.getElementById("invBagList");
  const btnInvEquip = document.getElementById("btnInvEquip");
  const btnInvSalvage = document.getElementById("btnInvSalvage");
  const btnInvClose = document.getElementById("btnInvClose");
  const btnInvTabHero = document.getElementById("btnInvTabHero");
  const btnInvTabBag = document.getElementById("btnInvTabBag");

  const forgeHeader = document.getElementById("forgeHeader");
  const forgeCards = document.getElementById("forgeCards");
  const btnForgeClose = document.getElementById("btnForgeClose");

  const controlsList = document.getElementById("controlsList");
  const ctrlPresetBar = document.getElementById("ctrlPresetBar");
  const ctrlListenHint = document.getElementById("ctrlListenHint");
  const btnControlsClose = document.getElementById("btnControlsClose");

  const shopHeader = document.getElementById("shopHeader");
  const shopCards = document.getElementById("shopCards");
  const btnShopClose = document.getElementById("btnShopClose");

  const techHeader = document.getElementById("techHeader");
  const techGrid = document.getElementById("techGrid");
  const techMetrics = document.getElementById("techMetrics");
  const btnTechClose = document.getElementById("btnTechClose");
  const btnTechTab0 = document.getElementById("btnTechTab0");
  const btnTechTab1 = document.getElementById("btnTechTab1");
  const btnTechTab2 = document.getElementById("btnTechTab2");

  const deckHeader = document.getElementById("deckHeader");
  const btnDeckModeSeason = document.getElementById("btnDeckModeSeason");
  const btnDeckModeEternal = document.getElementById("btnDeckModeEternal");
  const deckPresetTabs = document.getElementById("deckPresetTabs");
  const btnDeckToggleWeeklyReset = document.getElementById("btnDeckToggleWeeklyReset");
  const btnResetSeasonLoop = document.getElementById("btnResetSeasonLoop");
  const btnDeckPromote = document.getElementById("btnDeckPromote");
  const btnDeckSave = document.getElementById("btnDeckSave");
  const deckSynergyBar = document.getElementById("deckSynergyBar");
  const deckSlots = document.getElementById("deckSlots");
  const deckCollectionHeader = document.getElementById("deckCollectionHeader");
  const deckCollection = document.getElementById("deckCollection");
  const btnDeckClose = document.getElementById("btnDeckClose");
  const btnDeckTabSlots = document.getElementById("btnDeckTabSlots");
  const btnDeckTabPool = document.getElementById("btnDeckTabPool");

  const graphFunBadge = document.getElementById("graphFunBadge");
  const graphCanvas = document.getElementById("graphCanvas");
  const graphSubScores = document.getElementById("graphSubScores");
  const graphBottlenecks = document.getElementById("graphBottlenecks");
  const btnGraphRefresh = document.getElementById("btnGraphRefresh");
  const btnGraphClose = document.getElementById("btnGraphClose");
  const btnGraphTabLoops = document.getElementById("btnGraphTabLoops");
  const btnGraphTabCanvas = document.getElementById("btnGraphTabCanvas");
  const btnGraphTabScores = document.getElementById("btnGraphTabScores");
  const graphNodeList = document.getElementById("graphNodeList");
  const graphNodeDetail = document.getElementById("graphNodeDetail");
  const graphDetailTier = document.getElementById("graphDetailTier");
  const graphDetailTitle = document.getElementById("graphDetailTitle");
  const graphDetailStatus = document.getElementById("graphDetailStatus");
  const graphDetailDesc = document.getElementById("graphDetailDesc");
  const graphDetailIn = document.getElementById("graphDetailIn");
  const graphDetailOut = document.getElementById("graphDetailOut");

  const btnPauseResume = document.getElementById("btnPauseResume");
  const btnPauseDeck = document.getElementById("btnPauseDeck");
  const btnPauseLore = document.getElementById("btnPauseLore");
  const btnPauseGraph = document.getElementById("btnPauseGraph");
  const btnPauseTech = document.getElementById("btnPauseTech");
  const btnPauseInv = document.getElementById("btnPauseInv");
  const btnPauseCtrl = document.getElementById("btnPauseCtrl");
  const btnPauseRestart = document.getElementById("btnPauseRestart");
  const btnPauseTitle = document.getElementById("btnPauseTitle");

  const cutsceneImg = document.getElementById("cutsceneImg");
  const cutsceneVideo = document.getElementById("cutsceneVideo");
  const cutsceneTitle = document.getElementById("cutsceneTitle");
  const cutsceneSub = document.getElementById("cutsceneSub");
  const cutsceneSpeaker = document.getElementById("cutsceneSpeaker");
  const cutsceneDots = document.getElementById("cutsceneDots");
  const cutsceneText = document.getElementById("cutsceneText");
  const btnCsNext = document.getElementById("btnCsNext");
  const btnCsMute = document.getElementById("btnCsMute");
  const btnCsSkip = document.getElementById("btnCsSkip");

  const loreHeader = document.getElementById("loreHeader");
  const loreListHeader = document.getElementById("loreListHeader");
  const btnLorePlayAll = document.getElementById("btnLorePlayAll");
  const loreDiffTabs = document.getElementById("loreDiffTabs");
  const loreRelicList = document.getElementById("loreRelicList");
  const loreDetailMeta = document.getElementById("loreDetailMeta");
  const loreDetailTitle = document.getElementById("loreDetailTitle");
  const loreDetailStory = document.getElementById("loreDetailStory");
  const loreDetailBonus = document.getElementById("loreDetailBonus");
  const btnLoreWatchCs = document.getElementById("btnLoreWatchCs");
  const loreCutsceneBar = document.getElementById("loreCutsceneBar");
  const btnLoreClose = document.getElementById("btnLoreClose");
  const btnLoreReadBook = document.getElementById("btnLoreReadBook");
  const btnLoreTabRelics = document.getElementById("btnLoreTabRelics");
  const btnLoreTabDetails = document.getElementById("btnLoreTabDetails");

  const bookOverlay = document.getElementById("bookOverlay");
  const bookHeader = document.getElementById("bookHeader");
  const bookPartTabs = document.getElementById("bookPartTabs");
  const btnBookFontDown = document.getElementById("btnBookFontDown");
  const btnBookFontUp = document.getElementById("btnBookFontUp");
  const btnBookClose = document.getElementById("btnBookClose");
  const btnBookTabChapters = document.getElementById("btnBookTabChapters");
  const btnBookTabRead = document.getElementById("btnBookTabRead");
  const bookGrid = document.getElementById("bookGrid");
  const bookListHeader = document.getElementById("bookListHeader");
  const bookChapterList = document.getElementById("bookChapterList");
  const btnBookPrev = document.getElementById("btnBookPrev");
  const btnBookNext = document.getElementById("btnBookNext");
  const btnBookPrevBottom = document.getElementById("btnBookPrevBottom");
  const btnBookNextBottom = document.getElementById("btnBookNextBottom");
  const bookChapterMeta = document.getElementById("bookChapterMeta");
  const bookReaderScroll = document.getElementById("bookReaderScroll");
  const bookChapterKicker = document.getElementById("bookChapterKicker");
  const bookChapterTitle = document.getElementById("bookChapterTitle");
  const bookChapterByline = document.getElementById("bookChapterByline");
  const bookChapterBody = document.getElementById("bookChapterBody");

  const endTitle = document.getElementById("endTitle");
  const endStats = document.getElementById("endStats");
  const endProgStrip = document.getElementById("endProgStrip");
  const endDraftWrap = document.getElementById("endDraftWrap");
  const endDraftHeader = document.getElementById("endDraftHeader");
  const endDraftCards = document.getElementById("endDraftCards");
  const btnEndRestart = document.getElementById("btnEndRestart");
  const btnEndBoss = document.getElementById("btnEndBoss");
  const btnEndTitle = document.getElementById("btnEndTitle");

  // ── Per-Browser Player Identity (Cookie + localStorage isolation for multi-player online hosting) ──
  const PLAYER_COOKIE_NAME = "bb_player_id";
  const PLAYER_ID_STORAGE_KEY = "bb_player_id_v1";
  const PLAYER_NAME_STORAGE_KEY = "bb_player_name_v1";
  const PLAYER_ID_RE = /^[a-z0-9_-]{4,48}$/i;

  function readBrowserCookie(name) {
    try {
      const raw = document.cookie || "";
      const parts = raw.split(";");
      for (let i = 0; i < parts.length; i += 1) {
        const idx = parts[i].indexOf("=");
        if (idx <= 0) continue;
        const k = parts[i].slice(0, idx).trim();
        if (k === name) return decodeURIComponent(parts[i].slice(idx + 1).trim());
      }
    } catch (e) {}
    return "";
  }

  function writeBrowserCookie(name, value) {
    try {
      document.cookie = name + "=" + encodeURIComponent(value) + "; Path=/; Max-Age=31536000; SameSite=Lax";
    } catch (e) {}
  }

  function makeBrowserPlayerId() {
    const hex = [];
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      const arr = new Uint8Array(8);
      window.crypto.getRandomValues(arr);
      for (let i = 0; i < arr.length; i += 1) hex.push(("0" + arr[i].toString(16)).slice(-2));
      return "p_" + hex.join("");
    }
    return "p_" + Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-8);
  }

  function initBrowserPlayerId() {
    let id = readBrowserCookie(PLAYER_COOKIE_NAME);
    if (!id || !PLAYER_ID_RE.test(id)) {
      try { id = window.localStorage.getItem(PLAYER_ID_STORAGE_KEY) || ""; } catch (e) { id = ""; }
    }
    if (!id || !PLAYER_ID_RE.test(id)) {
      id = makeBrowserPlayerId();
    }
    id = id.toLowerCase();
    writeBrowserCookie(PLAYER_COOKIE_NAME, id);
    try { window.localStorage.setItem(PLAYER_ID_STORAGE_KEY, id); } catch (e) {}
    return id;
  }

  let browserPlayerId = initBrowserPlayerId();
  let browserPlayerName = "Pilot";
  try {
    const savedName = window.localStorage.getItem(PLAYER_NAME_STORAGE_KEY);
    if (savedName && savedName.trim()) browserPlayerName = savedName.trim().slice(0, 24);
  } catch (e) {}

  function progStorageKey() {
    return "bb_prog_v2_" + browserPlayerId;
  }

  function apiFetch(url, opts) {
    const options = opts ? Object.assign({}, opts) : {};
    const headers = Object.assign({}, options.headers || {}, { "X-BB-Player-Id": browserPlayerId });
    options.headers = headers;
    if (!options.credentials) options.credentials = "same-origin";
    return fetch(url, options);
  }

  function syncPlayerProfileButton() {
    if (!btnPlayerProfile) return;
    const shortId = browserPlayerId.length > 8 ? browserPlayerId.slice(-6) : browserPlayerId;
    btnPlayerProfile.textContent = `PLAYER: ${browserPlayerName} · ${shortId}`;
  }

  function syncWeeklyResetLabels() {
    const prog = engine.getProgression();
    const isFull = prog.weeklyResetUnlocks !== false;
    if (btnToggleWeeklyReset) {
      btnToggleWeeklyReset.textContent = isFull
        ? "Weekly Loop: FULL RESET (Traits+Deck)"
        : "Weekly Loop: DECK ONLY (Keep Unlocks)";
    }
    if (btnDeckToggleWeeklyReset) {
      btnDeckToggleWeeklyReset.textContent = isFull ? "RESET: FULL LOOP" : "RESET: DECK ONLY";
    }
  }

  function persistProgression(prog) {
    if (!prog) return;
    try { window.localStorage.setItem(progStorageKey(), JSON.stringify(prog)); } catch (e) {}
    apiFetch("./api/progression", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(prog),
    }).catch(() => {});
  }

  function loadProgression() {
    let localProg = null;
    try {
      const raw = window.localStorage.getItem(progStorageKey());
      if (raw) localProg = JSON.parse(raw);
    } catch (e) {}
    if (localProg && typeof localProg === "object") {
      engine.setProgression(localProg);
    } else {
      engine.setProgression(content.createDefaultProgression());
    }
    apiFetch("./api/session").then((r) => (r.ok ? r.json() : null)).then((s) => {
      if (s && s.playerName) {
        browserPlayerName = String(s.playerName).slice(0, 24);
        try { window.localStorage.setItem(PLAYER_NAME_STORAGE_KEY, browserPlayerName); } catch (e) {}
        syncPlayerProfileButton();
      }
    }).catch(() => {});
    apiFetch("./api/progression").then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!d || d.offline || !d.progression || typeof d.progression !== "object") return;
      const srv = d.progression;
      const cur = engine.getProgression();
      // Keep whichever progression has more total progress so offline Retroid runs aren't wiped
      const mergedBoss = Math.max(srv.highestBossCleared || 0, cur.highestBossCleared || 0);
      const srvScore = (srv.totalRuns || 0) * 10 + ((srv.eternalUnlocked && srv.eternalUnlocked.length) || 0) + (srv.highestBossCleared || 0) * 5;
      const locScore = (cur.totalRuns || 0) * 10 + ((cur.eternalUnlocked && cur.eternalUnlocked.length) || 0) + (cur.highestBossCleared || 0) * 5;
      if (srvScore >= locScore) {
        const merged = Object.assign({}, srv, { highestBossCleared: mergedBoss });
        engine.setProgression(merged);
        try { window.localStorage.setItem(progStorageKey(), JSON.stringify(engine.getProgression())); } catch (e) {}
      } else {
        const merged = Object.assign({}, cur, { highestBossCleared: mergedBoss });
        engine.setProgression(merged);
        persistProgression(merged);
      }
      if (engine.state.phase === "title") syncTitleDom();
      else if (engine.state.phase === "deck") syncDeckDom();
    }).catch(() => {});
  }

  const engine = window.ArenaForgeEngine.createEngine({
    content,
    onSfx: (name) => audio.play(name),
    onProgressionChange: (prog) => persistProgression(prog),
    onLoreUnlock: (relicId) => {
      apiFetch("./api/lore/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ relicId }),
      }).catch(() => {});
    },
    onCutsceneSeen: (cutsceneId) => {
      apiFetch("./api/lore/cutscene", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cutsceneId }),
      }).catch(() => {});
    },
  });

  let viewW = 1280, viewH = 720, dpr = 1, lastPhase = "", lastBanner = "", fpsSmoothed = 60, accum = 0, lastMs = performance.now();
  let lastWorldProj = { worldScale: 1, rCamX: 0, rCamY: 0, wy0: 0, camLiftPx: 0 };
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false };
  let lastTouchAt = 0;
  let touchModePref = "auto";
  try {
    const tp = window.localStorage.getItem("bb.touchPref.v1");
    if (tp === "on" || tp === "off" || tp === "auto") touchModePref = tp;
  } catch (e) {}
  let touchSeen = false;
  let keyboardSeen = false;
  try {
    touchSeen = Boolean((window.matchMedia && window.matchMedia("(pointer: coarse)").matches) || navigator.maxTouchPoints > 0);
  } catch (e) {}
  const touchStick = { id: null, ox: 0, oy: 0, cx: 0, cy: 0, mx: 0, my: 0, active: false };
  let touchBlinkHeld = false;
  let touchJumpHeld = false;
  let touchHitHeld = false;
  const rightTouchMap = {};
  let mapExpanded = false;
  const lastMinimapRect = { x: 0, y: 0, w: 0, h: 0 };
  const lastExpandedMapRect = { x: 0, y: 0, w: 0, h: 0 };
  let lastTouchBlinkPipsKey = "";
  let selectedGlossaryKey = "BLEED";
  let activeGuideTab = (touchSeen && !isStandaloneApp) ? "touch" : (isStandaloneApp ? "pad" : "kb");
  const coachState = { moved: false, sawBleed: false, execKill: false, stumbled: false, spentSkill: false };
  try {
    const cr = window.localStorage.getItem("bb.coach.v1");
    if (cr) {
      const parsed = JSON.parse(cr);
      if (parsed && typeof parsed === "object") Object.assign(coachState, parsed);
    }
  } catch (e) {}
  function saveCoach() {
    try { window.localStorage.setItem("bb.coach.v1", JSON.stringify(coachState)); } catch (e) {}
  }
  function hasExternalControls() {
    return Boolean(padDirectConnected || keyboardSeen || (!touchSeen && !window.PocketPad));
  }
  function isTouchUiActive() {
    if (touchModePref === "on") return true;
    if (touchModePref === "off") {
      // Anti-strand guard: never leave a touch-only player with zero controls when no controller/keyboard is available
      if (!hasExternalControls()) return true;
      return false;
    }
    return touchSeen && !padDirectConnected;
  }
  function cycleTouchModePref() {
    if (touchModePref === "auto") {
      touchModePref = "on";
    } else if (touchModePref === "on") {
      if (hasExternalControls()) {
        touchModePref = "off";
      } else {
        touchModePref = "auto";
        if (engine && engine.setBanner) engine.setBanner("CONNECT CONTROLLER TO TURN TOUCH OFF", 2.4);
      }
    } else {
      touchModePref = "auto";
    }
    try { window.localStorage.setItem("bb.touchPref.v1", touchModePref); } catch (e) {}
    syncPauseTouchLabel();
    syncTouchHudAndCoach();
  }
  function syncPauseMusicLabel() {
    if (!btnPauseMusic || !audio.getMusicLevel) return;
    const lv = audio.getMusicLevel();
    btnPauseMusic.textContent = lv === "soft" ? "MUSIC: SOFT" : (lv === "off" ? "MUSIC: OFF" : "MUSIC: ON");
  }
  function syncPauseTouchLabel() {
    if (!btnPauseTouch) return;
    if (touchModePref === "off" && !hasExternalControls()) {
      btnPauseTouch.textContent = "TOUCH CONTROLS: ON (NO CONTROLLER)";
    } else {
      btnPauseTouch.textContent = "TOUCH CONTROLS: " + touchModePref.toUpperCase();
    }
  }
  function syncPausePaperRimLabel() {
    if (btnPausePaperRim) btnPausePaperRim.textContent = "PAPER RIM: " + (paperRimEnabled ? "ON" : "OFF");
  }
  function syncPauseAdsLabel() {
    if (btnPauseAds) btnPauseAds.textContent = adManager.getStatusLabel();
  }
  function resetTitleIdle() {
    if (engine && engine.state) engine.state.titleIdleT = 0;
  }
  function syncRewardToastsDom() {
    if (!rewardToastStack) return;
    const g = engine.state;
    const list = (g.phase === "playing") && Array.isArray(g.rewardToasts)
      ? g.rewardToasts.slice(0, 2)
      : [];
    const key = list.map((t) => String(t.id) + ":" + (t.bagItemUid || 0)).join("|");
    if (key === lastRewardToastKey) return;
    lastRewardToastKey = key;
    clearEl(rewardToastStack);
    for (let i = 0; i < list.length; i += 1) {
      const t = list[i];
      const hasBagEquip = t.bagItemUid > 0 && g.bag.some((x) => x && x.uid === t.bagItemUid);
      const statChips = (t.stats || []).map((st) => el("span", { className: "bb-toast-stat", textContent: st }));
      const actionChildren = [];
      if (hasBagEquip) {
        const eqBtn = el("button", { type: "button", className: "bb-toast-btn", textContent: "EQUIP" });
        eqBtn.addEventListener("click", () => {
          audio.unlock();
          engine.equipBagItemByUid(t.bagItemUid);
          lastRewardToastKey = "";
          syncRewardToastsDom();
          if (engine.state.phase === "inventory") syncInventoryDom();
        });
        actionChildren.push(eqBtn);
      }
      const dismissBtn = el("button", { type: "button", className: "bb-toast-btn bb-toast-btn-dim", textContent: "OK" });
      dismissBtn.addEventListener("click", () => {
        engine.dismissRewardToast(t.id);
        lastRewardToastKey = "";
        syncRewardToastsDom();
      });
      actionChildren.push(dismissBtn);

      const headChildren = [
        el("div", {}, [
          el("div", { className: "bb-toast-title", textContent: t.title }),
          el("div", { className: "bb-toast-sub", textContent: t.subtitle }),
        ]),
      ];
      if (t.isUpgrade) {
        const badgeTxt = t.powerDelta > 0 ? ("▲ +" + t.powerDelta + " PWR") : "▲ UPGRADE";
        headChildren.push(el("span", { className: "bb-toast-badge", textContent: badgeTxt }));
      }
      rewardToastStack.appendChild(el("div", { className: "bb-toast bb-toast-rar-" + String(t.rarity || 0) }, [
        el("div", { className: "bb-toast-head" }, headChildren),
        el("div", { className: "bb-toast-stats" }, statChips),
        el("div", { className: "bb-toast-actions" }, actionChildren),
      ]));
    }
  }
  let lastMusicRoomKey = "";
  function syncGameMusic() {
    if (!audio || typeof audio.setMusicTrack !== "function") return;
    const g = engine.state;
    const ph = g.phase;
    if (ph === "cutscene") {
      audio.setMusicTrack(null);
      audio.setMusicDuck(false);
      return;
    }
    if (ph === "victory") {
      audio.setMusicTrack("victory");
      audio.setMusicDuck(false);
      return;
    }
    if (ph === "title" || ph === "controls") {
      audio.setMusicTrack("adventure");
      audio.setMusicDuck(true);
      return;
    }
    if (ph === "lore" || ph === "gameover") {
      audio.setMusicTrack("mystery");
      audio.setMusicDuck(true);
      return;
    }
    const rm = engine.curRoom();
    const isBoss = (rm && rm.type === ROOM_BOSS) || g.floorNum >= MAX_FLOORS;
    const track = isBoss ? "boss" : (g.floorNum >= 6 ? "mystery" : "adventure");
    audio.setMusicTrack(track);
    audio.setMusicDuck(ph !== "playing");
  }
  const gpState = { prevA: false, prevB: false, prevX: false, prevY: false, prevLb: false, prevRb: false, prevStart: false, prevSelect: false, prevRaw: new Array(12).fill(false), navY: 0, navX: 0, nextY: 0, nextX: 0, repY: 0, repX: 0 };
  const uiFocus = {
    deckZone: "slots",
    deckActionSel: 0,
    deckMobileTab: "slots",
    invMobileTab: "hero",
    loreMobileTab: "relics",
    graphMobileTab: "loops",
    endZone: "buttons",
    draftSel: 0,
    loreZone: "relics",
    loreCsSel: 0,
    shopLastCard: 0,
    forgeLastCard: 0,
    techLastNode: 0,
    graphSel: 1,
    csSel: 0,
    ctrlSel: 0,
  };

  function isCompactViewport() {
    return viewW <= 860 || viewH <= 540;
  }

  function setMobileTab(activeBtn, allBtns) {
    for (let i = 0; i < allBtns.length; i += 1) {
      const btn = allBtns[i];
      if (!btn) continue;
      const isActive = btn === activeBtn;
      btn.classList.toggle("bb-mtab-active", isActive);
      btn.setAttribute("aria-selected", isActive ? "true" : "false");
    }
  }

  let suppressScrollIntoView = false;
  function ensureVisible(node) {
    if (suppressScrollIntoView) return;
    if (node && typeof node.scrollIntoView === "function") {
      try { node.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) {}
    }
  }

  function getTitleButtons() {
    if (isStandaloneApp) {
      if (btnGameStudio) btnGameStudio.classList.add("hidden");
      if (btnExitPortal) btnExitPortal.classList.add("hidden");
      return [btnStartRun, btnCycleMode, btnToggleWeeklyReset, btnCycleHero, btnCycleDanger, btnTitleDeck, btnPlayerProfile, btnTitleLore, btnTitleBook, btnStartBoss, btnStartDemo, btnTitleGraph].filter(Boolean);
    }
    if (btnGameStudio) btnGameStudio.classList.remove("hidden");
    if (btnExitPortal) btnExitPortal.classList.remove("hidden");
    return [btnStartRun, btnCycleMode, btnToggleWeeklyReset, btnCycleHero, btnCycleDanger, btnTitleDeck, btnPlayerProfile, btnTitleLore, btnTitleBook, btnStartBoss, btnStartDemo, btnTitleGraph, btnGameStudio, btnExitPortal].filter(Boolean);
  }

  // ── The End of Us — Lazy-Loaded Full Novel Reader ──────────────────
  const BOOK_STORAGE_KEY = "bb.book.bookmark.v1";
  const BOOK_FONT_SIZES = ["sm", "md", "lg"];
  const bookState = {
    open: false,
    loaded: false,
    loading: false,
    error: "",
    data: null,
    partFilter: 0,
    chapterIdx: 0,
    listSel: 0,
    fontIdx: 1,
    mobileTab: "chapters",
    zone: "chapters",
    pendingScrollTop: null,
  };
  let bookScrollSaveTimer = null;

  function loadBookBookmark() {
    try {
      const raw = window.localStorage.getItem(BOOK_STORAGE_KEY);
      if (!raw) return;
      const bm = JSON.parse(raw);
      if (bm && Number.isFinite(Number(bm.chapterIdx))) bookState.chapterIdx = Math.max(0, Number(bm.chapterIdx));
      if (bm && Number.isFinite(Number(bm.fontIdx))) bookState.fontIdx = Math.max(0, Math.min(2, Number(bm.fontIdx)));
      if (bm && Number.isFinite(Number(bm.scrollTop))) bookState.pendingScrollTop = Math.max(0, Number(bm.scrollTop));
    } catch (e) {}
  }
  loadBookBookmark();

  function saveBookBookmark() {
    try {
      window.localStorage.setItem(BOOK_STORAGE_KEY, JSON.stringify({
        chapterIdx: bookState.chapterIdx,
        fontIdx: bookState.fontIdx,
        scrollTop: bookReaderScroll ? Math.round(bookReaderScroll.scrollTop) : 0,
      }));
    } catch (e) {}
  }

  function getFilteredBookChapters() {
    if (!bookState.data || !Array.isArray(bookState.data.chapters)) return [];
    if (bookState.partFilter === 0) return bookState.data.chapters;
    return bookState.data.chapters.filter((ch) => ch.part === bookState.partFilter);
  }

  function applyBookFontSize() {
    if (!bookReaderScroll) return;
    BOOK_FONT_SIZES.forEach((sz, idx) => {
      bookReaderScroll.classList.toggle(`bb-book-fs-${sz}`, idx === bookState.fontIdx);
    });
  }

  function renderBookDom() {
    if (!bookOverlay) return;
    applyBookFontSize();
    if (bookGrid) {
      bookGrid.classList.toggle("bb-book-tab-chapters", bookState.mobileTab !== "read");
      bookGrid.classList.toggle("bb-book-tab-read", bookState.mobileTab === "read");
    }
    setMobileTab(bookState.mobileTab === "read" ? btnBookTabRead : btnBookTabChapters, [btnBookTabChapters, btnBookTabRead]);

    if (bookPartTabs) {
      clearEl(bookPartTabs);
      const defs = [
        { val: 0, label: "ALL" },
        { val: 1, label: "I" },
        { val: 2, label: "II" },
        { val: 3, label: "III" },
        { val: 4, label: "IV" },
      ];
      defs.forEach((d) => {
        const b = el("button", {
          type: "button",
          className: `bb-preset-tab${bookState.partFilter === d.val ? " bb-sel" : ""}`,
          textContent: d.label,
          ariaLabel: d.val === 0 ? "Show all novel parts" : `Filter Part ${d.label}`,
        });
        b.addEventListener("click", () => {
          bookState.partFilter = d.val;
          const list = getFilteredBookChapters();
          const foundIdx = list.findIndex((c) => c.index === bookState.chapterIdx);
          bookState.listSel = foundIdx >= 0 ? foundIdx : 0;
          renderBookDom();
        });
        bookPartTabs.appendChild(b);
      });
    }

    if (!bookState.loaded) {
      if (bookChapterMeta) bookChapterMeta.textContent = bookState.error ? bookState.error : "Loading The End of Us…";
      if (bookChapterList) {
        clearEl(bookChapterList);
        bookChapterList.appendChild(el("p", { className: "bb-book-meta", textContent: bookState.error || "Loading 38 chapters…" }));
      }
      return;
    }

    const total = bookState.data.chapters.length;
    if (bookHeader) {
      bookHeader.textContent = `THE END OF US  |  ${total} SECTIONS  |  ${bookState.data.totalWords.toLocaleString()} WORDS`;
    }
    if (btnBookTabChapters) {
      btnBookTabChapters.textContent = `CHAPTERS (${total})`;
    }
    const filtered = getFilteredBookChapters();
    if (bookListHeader) {
      bookListHeader.textContent = bookState.partFilter === 0 ? `ALL CHAPTERS (${filtered.length})` : `PART ${["", "I", "II", "III", "IV"][bookState.partFilter]} (${filtered.length})`;
    }
    if (bookState.chapterIdx < 0 || bookState.chapterIdx >= total) bookState.chapterIdx = 0;
    if (bookState.listSel < 0 || bookState.listSel >= filtered.length) {
      const fIdx = filtered.findIndex((c) => c.index === bookState.chapterIdx);
      bookState.listSel = fIdx >= 0 ? fIdx : 0;
    }

    if (bookChapterList) {
      clearEl(bookChapterList);
      filtered.forEach((ch, idx) => {
        const isActive = ch.index === bookState.chapterIdx;
        const isSel = bookState.zone === "chapters" && idx === bookState.listSel;
        const btn = el("button", {
          type: "button",
          className: `bb-book-ch-btn${isActive ? " bb-book-active" : ""}${isSel ? " bb-sel" : ""}`,
        }, [
          el("span", { className: "bb-book-ch-title", textContent: ch.title }),
          el("span", { className: "bb-book-ch-meta", textContent: `Part ${ch.partRoman} · ${ch.words.toLocaleString()}w · ~${ch.readMin} min${isActive ? " · BOOKMARK" : ""}` }),
        ]);
        btn.addEventListener("click", () => {
          bookState.chapterIdx = ch.index;
          bookState.listSel = idx;
          bookState.zone = "reader";
          bookState.mobileTab = "read";
          bookState.pendingScrollTop = 0;
          saveBookBookmark();
          renderBookDom();
        });
        bookChapterList.appendChild(btn);
        if (isSel) ensureVisible(btn);
      });
    }

    const ch = bookState.data.chapters[bookState.chapterIdx];
    if (ch) {
      if (bookChapterKicker) bookChapterKicker.textContent = `${ch.partTitle.toUpperCase()}  ·  SECTION ${ch.index + 1} OF ${total}`;
      if (bookChapterTitle) bookChapterTitle.textContent = ch.title;
      if (bookChapterByline) bookChapterByline.textContent = ch.byline || "";
      if (bookChapterMeta) bookChapterMeta.textContent = `${ch.index + 1}/${total}  ·  ${ch.words.toLocaleString()} words  ·  ~${ch.readMin} min read`;
      if (bookChapterBody) {
        clearEl(bookChapterBody);
        for (let i = 0; i < ch.paragraphs.length; i += 1) {
          bookChapterBody.appendChild(el("p", { textContent: ch.paragraphs[i] }));
        }
      }
      if (bookReaderScroll && bookState.pendingScrollTop !== null) {
        bookReaderScroll.scrollTop = bookState.pendingScrollTop;
        bookState.pendingScrollTop = null;
      }
    }
    const atStart = bookState.chapterIdx <= 0;
    const atEnd = bookState.chapterIdx >= total - 1;
    if (btnBookPrev) btnBookPrev.disabled = atStart;
    if (btnBookPrevBottom) btnBookPrevBottom.disabled = atStart;
    if (btnBookNext) btnBookNext.disabled = atEnd;
    if (btnBookNextBottom) btnBookNextBottom.disabled = atEnd;
  }

  function stepBookChapter(delta) {
    if (!bookState.loaded || !bookState.data) return;
    const next = Math.max(0, Math.min(bookState.data.chapters.length - 1, bookState.chapterIdx + delta));
    if (next === bookState.chapterIdx) return;
    bookState.chapterIdx = next;
    bookState.pendingScrollTop = 0;
    const filtered = getFilteredBookChapters();
    const fIdx = filtered.findIndex((c) => c.index === next);
    if (fIdx >= 0) bookState.listSel = fIdx;
    else { bookState.partFilter = 0; bookState.listSel = next; }
    saveBookBookmark();
    renderBookDom();
  }

  function openBookOverlay() {
    if (!bookOverlay) return;
    audio.unlock();
    bookState.open = true;
    engine.state.titleIdleT = 0;
    bookOverlay.classList.remove("hidden");
    renderBookDom();
    if (!bookState.loaded && !bookState.loading) {
      bookState.loading = true;
      bookState.error = "";
      fetch("./assets/book/the-end-of-us.json")
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        })
        .then((data) => {
          bookState.data = data;
          bookState.loaded = true;
          bookState.loading = false;
          renderBookDom();
        })
        .catch((err) => {
          bookState.loading = false;
          bookState.error = `Could not load novel: ${err && err.message ? err.message : err}`;
          renderBookDom();
        });
    }
  }

  function closeBookOverlay() {
    if (!bookOverlay || !bookState.open) return;
    saveBookBookmark();
    bookState.open = false;
    bookOverlay.classList.add("hidden");
    engine.state.titleIdleT = 0;
  }

  function getDeckActions() {
    const g = engine.state;
    const isSeason = g.deckMode === "season";
    const list = [];
    if (btnDeckModeSeason) list.push({ id: "season", el: btnDeckModeSeason });
    if (btnDeckModeEternal) list.push({ id: "eternal", el: btnDeckModeEternal });
    if (!isSeason && deckPresetTabs) {
      const tabs = deckPresetTabs.querySelectorAll("button.bb-preset-tab");
      for (let i = 0; i < tabs.length; i += 1) {
        list.push({ id: "e" + String(i), idx: i, el: tabs[i] });
      }
    }
    if (isSeason && btnDeckPromote && g.progression.seasonDeck.length > 0) {
      list.push({ id: "promote", el: btnDeckPromote });
    }
    if (btnDeckSave) list.push({ id: "save", el: btnDeckSave });
    if (btnDeckClose) list.push({ id: "close", el: btnDeckClose });
    return list;
  }

  function syncGraphFocus() {
    if (btnGraphRefresh) btnGraphRefresh.classList.toggle("bb-sel", uiFocus.graphSel === 0);
    if (btnGraphClose) btnGraphClose.classList.toggle("bb-sel", uiFocus.graphSel === 1);
    const tab = uiFocus.graphMobileTab === "canvas" || uiFocus.graphMobileTab === "scores" ? uiFocus.graphMobileTab : "loops";
    const graphGridEl = graphOverlay ? graphOverlay.querySelector(".bb-graph-grid") : null;
    if (graphGridEl) {
      graphGridEl.classList.toggle("bb-graph-tab-loops", tab === "loops");
      graphGridEl.classList.toggle("bb-graph-tab-canvas", tab === "canvas");
      graphGridEl.classList.toggle("bb-graph-tab-scores", tab === "scores");
    }
    const activeTabBtn = tab === "scores" ? btnGraphTabScores : (tab === "canvas" ? btnGraphTabCanvas : btnGraphTabLoops);
    setMobileTab(activeTabBtn, [btnGraphTabLoops, btnGraphTabCanvas, btnGraphTabScores]);
  }

  let cachedLayout = null;
  let cachedSkyGrad = null;
  let cachedSkyKey = "";
  let modalClearedPhase = "";
  let frozenBackdropPhase = "";
  let invPreviewAccum = 0.05;
  let lastPadJson = "";
  const cachedDirectNormBtns = [];
  for (let _bi = 0; _bi < 16; _bi += 1) cachedDirectNormBtns.push({ pressed: false, touched: false, value: 0 });
  const cachedDirectNormAxes = [0, 0, 0, 0];
  const cachedDirectPad = { id: "PocketPad-Direct", connected: false, buttons: cachedDirectNormBtns, axes: cachedDirectNormAxes };
  let lastShowTouch = null;
  let lastCoachKey = "";
  let lastAnyBleedReady = null;
  let lastSkillPtsBadge = -1;
  let lastHitBtnKey = "";
  let lastJumpBtnKey = "";
  let tintsWarmed = false;

  function resize() {
    const vv = window.visualViewport;
    const rawW = (vv && vv.width) ? vv.width : (window.innerWidth || document.documentElement.clientWidth || 640);
    const rawH = (vv && vv.height) ? vv.height : (window.innerHeight || document.documentElement.clientHeight || 480);
    viewW = Math.max(320, Math.floor(rawW));
    viewH = Math.max(240, Math.floor(rawH));
    // Smart DPR cap: 1x on Retroid handheld, <=1.5x on mobile, <=2x on desktop
    dpr = isStandaloneApp ? 1 : (viewW <= 860 ? Math.min(1.5, window.devicePixelRatio || 1) : Math.min(2, window.devicePixelRatio || 1));
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    canvas.style.width = `${viewW}px`;
    canvas.style.height = `${viewH}px`;
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cachedLayout = null;
    cachedSkyGrad = null;
    cachedSkyKey = "";
    modalClearedPhase = "";
    frozenBackdropPhase = "";
  }

  function computeLayout(w, h) {
    if (cachedLayout && cachedLayout.w === w && cachedLayout.h === h) return cachedLayout;
    const sc = Math.min(w / 1280, h / 720);
    const compact = w < 760 || h < 520;
    const padX = Math.max(4, Math.round(w * 0.01));
    const padY = Math.max(4, Math.round(h * 0.01));
    const hudH = Math.max(32, Math.round(50 * sc));
    const fXs = Math.max(10, Math.round(16 * sc));
    const fSm = Math.max(12, Math.round(20 * sc));
    const fMd = Math.max(15, Math.round(25 * sc));
    cachedLayout = {
      w, h, sc, compact, padX, padY, hudH, fXs, fSm, fMd,
      fontXs: `700 ${fXs}px ui-sans-serif, system-ui, sans-serif`,
      fontSm: `700 ${fSm}px ui-sans-serif, system-ui, sans-serif`,
      fontMd: `700 ${Math.min(fMd, Math.max(12, Math.round(w * 0.032)))}px ui-sans-serif, system-ui, sans-serif`,
      fontHud: `700 ${compact ? Math.max(9, fXs) : fXs}px ui-sans-serif, system-ui, sans-serif`,
      fontKill: `900 ${Math.max(9, Math.round(12 * sc))}px ui-sans-serif, system-ui, sans-serif`,
    };
    return cachedLayout;
  }

  function clearEl(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  function makeRigIconCanvas(col, row) {
    const cv = document.createElement("canvas");
    cv.width = 112;
    cv.height = 112;
    cv.className = "bb-shop-icon-canvas";
    const ic = cv.getContext("2d");
    const rigImg = sprites.get("hero-rig-atlas");
    if (rigImg) {
      ic.drawImage(rigImg, col * 128, row * 128, 128, 128, 0, 0, 112, 112);
    }
    return cv;
  }

  function makeCardArtCanvas(col, row, sz = 88) {
    const cv = document.createElement("canvas");
    cv.width = sz;
    cv.height = sz;
    cv.className = "bb-card-art-canvas";
    const ic = cv.getContext("2d");
    const atlas = sprites.get("card-art-atlas");
    if (atlas) {
      ic.drawImage(atlas, col * 128, row * 128, 128, 128, 0, 0, sz, sz);
    }
    return cv;
  }

  function makeMeterCanvas(val) {
    const cv = document.createElement("canvas");
    cv.width = 180;
    cv.height = 12;
    const mc = cv.getContext("2d");
    mc.fillStyle = "#1e293b";
    mc.fillRect(0, 0, 180, 12);
    mc.fillStyle = val >= 80 ? "#34d399" : (val >= 60 ? "#facc15" : "#ef4444");
    mc.fillRect(0, 0, Math.round((Math.max(0, Math.min(100, val)) / 100) * 180), 12);
    return cv;
  }

  function rigIconCoordsForSlot(slot, gear) {
    if (slot === SLOT_SIDEARM) return [(gear ? gear.gunId : 0) % 4, 4];
    if (slot === SLOT_ARMOR) return [(gear ? gear.rarity : 0) % 4, 1];
    if (slot === SLOT_BOOTS) return [4 + ((gear ? gear.rarity : 0) % 4), 3];
    return [4 + ((gear ? gear.rarity : 0) % 4), 4];
  }

  function formatGearSummary(it) {
    if (!it) return "";
    const parts = [];
    if (it.slot === SLOT_SIDEARM) {
      const sd = SIDEARMS[it.gunId % 4];
      if (sd && sd.bladeEffect) parts.push(sd.bladeEffect);
      if (it.dmgPct) parts.push("+" + it.dmgPct + "% DMG");
      if (it.swingSpdPct) parts.push("+" + it.swingSpdPct + "% SPD");
      if (it.slashReachBonus) parts.push("+" + it.slashReachBonus + "px RNG");
      if (it.critPct && parts.length < 3) parts.push("+" + it.critPct + "% CRIT");
      return parts.slice(0, 3).join(" · ") || (sd ? sd.role : "BLADE CORE");
    }
    if (it.hpBonus) parts.push("+" + it.hpBonus + " HP");
    if (it.armorBonus) parts.push("+" + it.armorBonus + " ARM");
    if (it.dmgPct) parts.push("+" + it.dmgPct + "% DMG");
    if (it.critPct) parts.push("+" + it.critPct + "% CRIT");
    if (it.blinkRange) parts.push("+" + it.blinkRange + "px RNG");
    if (it.blinkCdPct) parts.push("-" + it.blinkCdPct + "% CD");
    if (it.spdPct) parts.push("+" + it.spdPct + "% SPD");
    if (it.lifesteal) parts.push("+" + it.lifesteal + "% LEECH");
    return parts.slice(0, 3).join(" · ") || (RARITY_NAMES[it.rarity] + " " + SLOT_NAMES[it.slot]);
  }

  const SKILL_ICON_META = {
    reach:  { glyph: "⟫", cls: "bb-skill-ico" },
    bounce: { glyph: "↺", cls: "bb-skill-ico bb-skill-ico-pulse" },
    flow:   { glyph: "⚡", cls: "bb-skill-ico bb-skill-ico-zap" },
    reaper: { glyph: "☠", cls: "bb-skill-ico bb-skill-ico-drip" },
    wings:  { glyph: "⌃", cls: "bb-skill-ico" },
    meteor: { glyph: "☄", cls: "bb-skill-ico bb-skill-ico-drip" },
    gust:   { glyph: "≋", cls: "bb-skill-ico bb-skill-ico-zap" },
    crown:  { glyph: "♛", cls: "bb-skill-ico bb-skill-ico-pulse" },
    ammo:   { glyph: "◈", cls: "bb-skill-ico" },
    shield: { glyph: "🛡", cls: "bb-skill-ico bb-skill-ico-pulse" },
    turret: { glyph: "◎", cls: "bb-skill-ico bb-skill-ico-zap" },
    heart:  { glyph: "❤", cls: "bb-skill-ico bb-skill-ico-pulse" },
  };
  const CONTROL_CONFIG_STORAGE_KEY = "bb.controls.v1";
  const DEFAULT_CONTROL_CONFIG = {
    pad: { attack: 0, jump: 1, blink: 4, blinkAlt: 2, inventory: 3, pause: 9, guide: 8 },
    kb: { up: "w", down: "s", left: "a", right: "d", attack: "f", jump: " ", blink: "shift", inventory: "y", tech: "t", deck: "d", lore: "l", graph: "g" },
    touch: { layout: "arc", size: "md", gap: "normal", opacity: "normal" },
  };
  const PAD_BUTTON_NAMES = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "SELECT", "START", "L3", "R3"];
  const PAD_PRESETS = [
    { id: "default", label: "DEFAULT", pad: { attack: 0, jump: 1, blink: 4, blinkAlt: 2, inventory: 3, pause: 9, guide: 8 } },
    { id: "platformer", label: "PLATFORMER", pad: { attack: 2, jump: 0, blink: 5, blinkAlt: 4, inventory: 3, pause: 9, guide: 8 } },
    { id: "shoulder", label: "SHOULDER", pad: { attack: 5, jump: 0, blink: 4, blinkAlt: 6, inventory: 2, pause: 9, guide: 8 } },
  ];
  const KB_PRESETS = [
    { id: "wasd", label: "WASD", kb: { up: "w", down: "s", left: "a", right: "d", attack: "f", jump: " ", blink: "shift", inventory: "y", tech: "t", deck: "d", lore: "l", graph: "g" } },
    { id: "arrows", label: "ARROWS + ZXC", kb: { up: "arrowup", down: "arrowdown", left: "arrowleft", right: "arrowright", attack: "z", jump: "x", blink: "c", inventory: "i", tech: "t", deck: "d", lore: "l", graph: "g" } },
  ];
  const PAD_REBIND_ROWS = [
    ["attack", "Attack / Interact"],
    ["jump", "Jump / Hold to Glide"],
    ["blink", "Blink Dash (Hold)"],
    ["inventory", "Gear & Inventory"],
    ["pause", "Pause Menu"],
    ["guide", "Controls & Guide"],
  ];
  const KB_REBIND_ROWS = [
    ["up", "Move Up"],
    ["down", "Move Down"],
    ["left", "Move Left"],
    ["right", "Move Right"],
    ["attack", "Attack / Interact"],
    ["jump", "Jump / Glide"],
    ["blink", "Blink Dash"],
    ["inventory", "Gear & Inventory"],
    ["tech", "Tech Tree"],
    ["deck", "Deck Builder"],
  ];
  const TOUCH_OPTION_ROWS = [
    ["layout", "LAYOUT", [["arc", "Classic Arc"], ["swap", "Swap Hit/Jump"], ["blinkLow", "Blink Low"], ["lefty", "Left-Handed"]]],
    ["size", "BUTTON SIZE", [["sm", "Compact"], ["md", "Normal"], ["lg", "Large"]]],
    ["gap", "SPACING", [["tight", "Compact"], ["normal", "Normal"], ["wide", "Wide"]]],
    ["opacity", "OPACITY", [["subtle", "Light"], ["normal", "Normal"], ["solid", "Solid"]]],
  ];

  let rebindState = { active: false, mode: null, action: null };

  function cloneControlConfig(src) {
    return {
      pad: Object.assign({}, DEFAULT_CONTROL_CONFIG.pad, (src && src.pad) || {}),
      kb: Object.assign({}, DEFAULT_CONTROL_CONFIG.kb, (src && src.kb) || {}),
      touch: Object.assign({}, DEFAULT_CONTROL_CONFIG.touch, (src && src.touch) || {}),
    };
  }

  let controlConfig = cloneControlConfig(DEFAULT_CONTROL_CONFIG);

  function loadControlConfig() {
    try {
      const raw = window.localStorage.getItem(CONTROL_CONFIG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          controlConfig = cloneControlConfig(parsed);
        }
      }
    } catch (e) {}
  }

  function saveControlConfig() {
    try {
      window.localStorage.setItem(CONTROL_CONFIG_STORAGE_KEY, JSON.stringify(controlConfig));
    } catch (e) {}
  }

  function applyTouchControlConfig() {
    if (!mobileTouchPad) return;
    const t = controlConfig.touch || DEFAULT_CONTROL_CONFIG.touch;
    const layouts = ["arc", "swap", "blinkLow", "lefty"];
    const sizes = ["sm", "md", "lg"];
    const gaps = ["tight", "normal", "wide"];
    const ops = ["subtle", "normal", "solid"];
    layouts.forEach((v) => mobileTouchPad.classList.toggle(`bb-tpad-layout-${v}`, t.layout === v));
    sizes.forEach((v) => mobileTouchPad.classList.toggle(`bb-tpad-size-${v}`, t.size === v));
    gaps.forEach((v) => mobileTouchPad.classList.toggle(`bb-tpad-gap-${v}`, t.gap === v));
    ops.forEach((v) => mobileTouchPad.classList.toggle(`bb-tpad-op-${v}`, t.opacity === v));
  }

  function resetControlConfig(tabOnly) {
    if (tabOnly === "pad") controlConfig.pad = Object.assign({}, DEFAULT_CONTROL_CONFIG.pad);
    else if (tabOnly === "kb") controlConfig.kb = Object.assign({}, DEFAULT_CONTROL_CONFIG.kb);
    else if (tabOnly === "touch") controlConfig.touch = Object.assign({}, DEFAULT_CONTROL_CONFIG.touch);
    else controlConfig = cloneControlConfig(DEFAULT_CONTROL_CONFIG);
    rebindState = { active: false, mode: null, action: null };
    saveControlConfig();
    applyTouchControlConfig();
    renderControlsList();
  }

  function formatKeyName(k) {
    if (k === " ") return "SPACE";
    if (!k) return "---";
    const map = {
      arrowup: "UP",
      arrowdown: "DOWN",
      arrowleft: "LEFT",
      arrowright: "RIGHT",
      shift: "SHIFT",
      control: "CTRL",
      alt: "ALT",
      escape: "ESC",
      enter: "ENTER",
      tab: "TAB",
    };
    return map[k] || String(k).toUpperCase();
  }

  function formatPadBtn(idx) {
    return (idx >= 0 && idx < PAD_BUTTON_NAMES.length) ? PAD_BUTTON_NAMES[idx] : `BTN ${idx}`;
  }

  function kbBoundToAction(key) {
    const kb = controlConfig.kb;
    return kb.attack === key || kb.jump === key || kb.blink === key || kb.inventory === key || kb.tech === key || kb.deck === key || kb.lore === key || kb.graph === key;
  }

  function matchesPadPreset(preset) {
    const p = controlConfig.pad;
    return Object.keys(preset.pad).every((k) => p[k] === preset.pad[k]);
  }

  function matchesKbPreset(preset) {
    const kb = controlConfig.kb;
    return Object.keys(preset.kb).every((k) => kb[k] === preset.kb[k]);
  }

  function bindPadButton(action, idx) {
    if (!action || idx < 0 || idx >= PAD_BUTTON_NAMES.length) return;
    const oldIdx = controlConfig.pad[action];
    const swapKeys = ["attack", "jump", "blink", "inventory", "pause", "guide"];
    for (let i = 0; i < swapKeys.length; i += 1) {
      const k = swapKeys[i];
      if (k !== action && controlConfig.pad[k] === idx) {
        controlConfig.pad[k] = oldIdx;
      }
    }
    controlConfig.pad[action] = idx;
    if (action === "blink") controlConfig.pad.blinkAlt = -1;
    else if (controlConfig.pad.blinkAlt === idx) controlConfig.pad.blinkAlt = -1;
    rebindState = { active: false, mode: null, action: null };
    saveControlConfig();
    renderControlsList();
  }

  function bindKbKey(action, key) {
    if (!action || !key) return;
    const oldKey = controlConfig.kb[action];
    const keysList = ["up", "down", "left", "right", "attack", "jump", "blink", "inventory", "tech", "deck", "lore", "graph"];
    for (let i = 0; i < keysList.length; i += 1) {
      const k = keysList[i];
      if (k !== action && controlConfig.kb[k] === key) {
        controlConfig.kb[k] = oldKey;
      }
    }
    controlConfig.kb[action] = key;
    rebindState = { active: false, mode: null, action: null };
    saveControlConfig();
    renderControlsList();
  }

  function getControlsFocusItems() {
    const items = [];
    if (controlsList) {
      const rows = controlsList.querySelectorAll(".bb-ctrl-row-cfg, .bb-ctrl-row-touch");
      for (let i = 0; i < rows.length; i += 1) items.push(rows[i]);
    }
    if (btnControlsClose) items.push(btnControlsClose);
    return items;
  }

  function syncControlsFocus() {
    const items = getControlsFocusItems();
    if (items.length === 0) return;
    uiFocus.ctrlSel = Math.max(0, Math.min(items.length - 1, uiFocus.ctrlSel || 0));
    for (let i = 0; i < items.length; i += 1) {
      const act = i === uiFocus.ctrlSel;
      items[i].classList.toggle("bb-sel", act);
      if (act) ensureVisible(items[i]);
    }
  }

  function renderControlsList() {
    if (howToPlayCards && HOW_TO_PLAY_STEPS) {
      clearEl(howToPlayCards);
      HOW_TO_PLAY_STEPS.forEach((st) => {
        const icoGlyph = st.icon === "slash" ? "⚔" : (st.icon === "blood" ? "🩸" : "⚡");
        const icoAnim = st.icon === "blood" ? "bb-skill-ico-drip" : (st.icon === "blink" ? "bb-skill-ico-zap" : "");
        howToPlayCards.appendChild(el("div", { className: "bb-htp-card bb-htp-card-" + String(st.step) }, [
          el("div", { className: "bb-htp-ico " + icoAnim, textContent: icoGlyph }),
          el("div", { className: "bb-htp-step", textContent: "STEP " + String(st.step) }),
          el("div", { className: "bb-htp-title", textContent: st.title }),
          el("div", { className: "bb-htp-desc", textContent: st.desc }),
        ]));
      });
    }
    const gTabs = [
      [btnGuideTabTouch, "touch"],
      [btnGuideTabPad, "pad"],
      [btnGuideTabKb, "kb"],
    ];
    for (let i = 0; i < gTabs.length; i += 1) {
      const b = gTabs[i][0], id = gTabs[i][1];
      if (!b) continue;
      const act = activeGuideTab === id;
      b.classList.toggle("bb-preset-active", act);
      b.setAttribute("aria-selected", act ? "true" : "false");
    }
    if (ctrlPresetBar) {
      clearEl(ctrlPresetBar);
      if (activeGuideTab === "pad") {
        PAD_PRESETS.forEach((preset) => {
          const btn = el("button", {
            type: "button",
            className: `bb-ctrl-preset-btn${matchesPadPreset(preset) ? " bb-ctrl-preset-active" : ""}`,
            "data-preset-id": preset.id,
            textContent: preset.label,
          });
          btn.addEventListener("click", () => {
            controlConfig.pad = Object.assign({}, preset.pad);
            rebindState = { active: false, mode: null, action: null };
            saveControlConfig();
            renderControlsList();
          });
          ctrlPresetBar.appendChild(btn);
        });
      } else if (activeGuideTab === "kb") {
        KB_PRESETS.forEach((preset) => {
          const btn = el("button", {
            type: "button",
            className: `bb-ctrl-preset-btn${matchesKbPreset(preset) ? " bb-ctrl-preset-active" : ""}`,
            "data-preset-id": preset.id,
            textContent: preset.label,
          });
          btn.addEventListener("click", () => {
            controlConfig.kb = Object.assign({}, preset.kb);
            rebindState = { active: false, mode: null, action: null };
            saveControlConfig();
            renderControlsList();
          });
          ctrlPresetBar.appendChild(btn);
        });
      }
      const resetBtn = el("button", {
        type: "button",
        className: "bb-ctrl-preset-btn bb-ctrl-reset-btn",
        id: "btnCtrlReset",
        textContent: "RESET DEFAULTS",
      });
      resetBtn.addEventListener("click", () => {
        resetControlConfig(activeGuideTab);
      });
      ctrlPresetBar.appendChild(resetBtn);
    }
    if (ctrlListenHint) {
      if (rebindState.active) {
        const list = rebindState.mode === "pad" ? PAD_REBIND_ROWS : KB_REBIND_ROWS;
        const found = list.find((r) => r[0] === rebindState.action);
        const label = found ? found[1].toUpperCase() : String(rebindState.action || "").toUpperCase();
        ctrlListenHint.textContent = rebindState.mode === "pad"
          ? `PRESS ANY GAMEPAD BUTTON FOR "${label}"... (ESC TO CANCEL)`
          : `PRESS ANY KEY FOR "${label}"... (ESC TO CANCEL)`;
        ctrlListenHint.classList.remove("hidden");
      } else {
        ctrlListenHint.classList.add("hidden");
      }
    }
    clearEl(controlsList);
    if (activeGuideTab === "pad") {
      PAD_REBIND_ROWS.forEach(([action, label], idx) => {
        const isListening = rebindState.active && rebindState.mode === "pad" && rebindState.action === action;
        const btnVal = controlConfig.pad[action];
        const blinkExtra = action === "blink" && controlConfig.pad.blinkAlt >= 0 ? ` / ${formatPadBtn(controlConfig.pad.blinkAlt)}` : "";
        const bindBtn = el("button", {
          type: "button",
          className: `bb-ctrl-bind-btn${isListening ? " bb-ctrl-listening" : ""}`,
          "data-action": action,
          textContent: isListening ? "PRESS BUTTON..." : `${formatPadBtn(btnVal)}${blinkExtra}`,
        });
        bindBtn.addEventListener("click", () => {
          uiFocus.ctrlSel = idx;
          if (isListening) rebindState = { active: false, mode: null, action: null };
          else rebindState = { active: true, mode: "pad", action };
          renderControlsList();
        });
        controlsList.appendChild(el("div", { className: "bb-ctrl-row bb-ctrl-row-cfg", "data-action": action }, [
          el("span", { className: "bb-ctrl-desc", textContent: label }),
          bindBtn,
        ]));
      });
      controlsList.appendChild(el("p", { className: "bb-ctrl-note", textContent: "Menus always keep D-Pad/Stick + A Confirm + B Back so navigation stays safe." }));
    } else if (activeGuideTab === "kb") {
      KB_REBIND_ROWS.forEach(([action, label], idx) => {
        const isListening = rebindState.active && rebindState.mode === "kb" && rebindState.action === action;
        const bindBtn = el("button", {
          type: "button",
          className: `bb-ctrl-bind-btn${isListening ? " bb-ctrl-listening" : ""}`,
          "data-action": action,
          textContent: isListening ? "PRESS KEY..." : formatKeyName(controlConfig.kb[action]),
        });
        bindBtn.addEventListener("click", () => {
          uiFocus.ctrlSel = idx;
          if (isListening) rebindState = { active: false, mode: null, action: null };
          else rebindState = { active: true, mode: "kb", action };
          renderControlsList();
        });
        controlsList.appendChild(el("div", { className: "bb-ctrl-row bb-ctrl-row-cfg", "data-action": action }, [
          el("span", { className: "bb-ctrl-desc", textContent: label }),
          bindBtn,
        ]));
      });
      controlsList.appendChild(el("p", { className: "bb-ctrl-note", textContent: "Menus always keep Arrows + Enter + Space + Esc. Saved per browser automatically." }));
    } else {
      TOUCH_OPTION_ROWS.forEach(([field, label, options], idx) => {
        const group = el("div", { className: "bb-ctrl-opt-group" });
        options.forEach(([val, optLbl]) => {
          const active = controlConfig.touch[field] === val;
          const btn = el("button", {
            type: "button",
            className: `bb-ctrl-opt-btn${active ? " bb-ctrl-opt-active" : ""}`,
            "data-touch-field": field,
            "data-touch-val": val,
            textContent: optLbl,
          });
          btn.addEventListener("click", () => {
            uiFocus.ctrlSel = idx;
            controlConfig.touch[field] = val;
            saveControlConfig();
            applyTouchControlConfig();
            renderControlsList();
          });
          group.appendChild(btn);
        });
        controlsList.appendChild(el("div", { className: "bb-ctrl-row bb-ctrl-row-touch", "data-touch-field": field }, [
          el("span", { className: "bb-ctrl-key", textContent: label }),
          group,
        ]));
      });
      controlsList.appendChild(el("p", { className: "bb-ctrl-note", textContent: "Left-Handed moves the action pad to the left and the floating joystick to the right." }));
    }
    syncControlsFocus();
  }

  function renderProgStrip(container, unlockLevel) {
    if (!container || !MECHANIC_MILESTONES) return;
    clearEl(container);
    const ul = Math.max(0, Math.min(9, Math.floor(Number(unlockLevel) || 0)));
    const showMax = Math.min(MECHANIC_MILESTONES.length - 1, Math.max(6, ul + 2));
    for (let i = 0; i <= showMax; i += 1) {
      const ms = MECHANIC_MILESTONES[i];
      const done = i <= ul;
      const isNext = i === ul + 1;
      const cls = "bb-prog-chip " + (done ? "bb-prog-chip-done" : (isNext ? "bb-prog-chip-next" : "bb-prog-chip-lock"));
      const txt = done ? ("✓ " + ms.shortName) : (isNext ? ("→ F" + String(ms.bossFloor) + ": " + ms.shortName) : ("F" + String(ms.bossFloor) + " " + ms.shortName));
      container.appendChild(el("span", { className: cls, textContent: txt }));
    }
  }

  function tryOpenDeck(fallbackPhase) {
    if (!engine.hasMechanic("deck")) {
      engine.setBanner("LOCKED — BEAT FLOOR 4 BOSS TO UNLOCK YOUR DECK!", 2.4);
      audio.play("hurt");
      if (fallbackPhase) engine.setPhase(fallbackPhase);
      return false;
    }
    engine.setPhase("deck");
    syncPhaseOverlays();
    return true;
  }

  function tryOpenTech(fallbackPhase) {
    if (!engine.hasMechanic("techForge")) {
      engine.setBanner("LOCKED — BEAT FLOOR 5 BOSS TO UNLOCK TECH TREE!", 2.4);
      audio.play("hurt");
      if (fallbackPhase) engine.setPhase(fallbackPhase);
      return false;
    }
    engine.setPhase("upgrade");
    syncPhaseOverlays();
    return true;
  }

  function gearRoleChips(it) {
    const out = [];
    if (!it) return out;
    if ((it.dmgPct || 0) >= 8 || (it.blinkRange || 0) >= 24) out.push(["EXEC", "bb-role-exec"]);
    if ((it.hpBonus || 0) >= 12 || (it.armorBonus || 0) >= 2 || (it.lifesteal || 0) >= 2) out.push(["TANK", "bb-role-tank"]);
    if ((it.blinkCdPct || 0) >= 8 || (it.spdPct || 0) >= 6) out.push(["FAST", "bb-role-fast"]);
    if ((it.critPct || 0) >= 6) out.push(["CRIT", "bb-role-crit"]);
    if (out.length === 0) out.push(["GEAR", ""]);
    return out.slice(0, 2);
  }

  function drawGlowOn(c, x, y, r, color, alpha) {
    const stamp = sprites.getGlowStamp(color);
    if (!stamp) return;
    c.globalAlpha = alpha;
    c.globalCompositeOperation = "lighter";
    c.drawImage(stamp, x - r, y - r, r * 2, r * 2);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
  }
  function drawRingOn(c, x, y, r, color, alpha, width) {
    if (alpha !== 1) c.globalAlpha = alpha;
    c.strokeStyle = color;
    c.lineWidth = width || 5;
    c.beginPath();
    c.arc(x, y, Math.max(1, r), 0, Math.PI * 2);
    c.stroke();
    if (alpha !== 1) c.globalAlpha = 1;
  }
  function drawDiscOn(c, x, y, r, color, alpha = 1) {
    if (alpha !== 1) c.globalAlpha = alpha;
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, Math.max(1, r), 0, Math.PI * 2);
    c.fill();
    if (alpha !== 1) c.globalAlpha = 1;
  }

  function drawRigPart(c, rigImg, col, row, x, y, sc, angDeg, flipX, piv, flash = false, alpha = 1) {
    if (!rigImg) return;
    const s = 128 * sc;
    c.save();
    c.globalAlpha = alpha;
    c.translate(x, y);
    if (flipX) c.scale(-1, 1);
    c.rotate((angDeg * Math.PI) / 180);
    c.drawImage(rigImg, col * 128, row * 128, 128, 128, -piv[0] * s, -piv[1] * s, s, s);
    if (flash) {
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = 0.55;
      c.fillStyle = "#ff785f";
      c.fillRect(-piv[0] * s * 0.6, -piv[1] * s * 0.6, s * 0.6, s * 0.6);
    }
    c.restore();
  }

  /* Visible Artistic Equipment & "Boundary of Growth" Visual Progression Helpers */
  function getHeroVisualGrowth(g) {
    const hero = HEROES[g.heroIdx] || HEROES[0];
    const heroColor = hero.color || "#38bdf8";
    const sidearm = g.equipped[SLOT_SIDEARM];
    const armor = g.equipped[SLOT_ARMOR];
    const boots = g.equipped[SLOT_BOOTS];
    const charm = g.equipped[SLOT_CHARM];
    const sidearmRar = (sidearm && sidearm.rarity) || 0;
    const sidearmUpg = (sidearm && sidearm.upgradeLvl) || 0;
    const armorRar = (armor && armor.rarity) || 0;
    const armorUpg = (armor && armor.upgradeLvl) || 0;
    const bootsRar = (boots && boots.rarity) || 0;
    const bootsUpg = (boots && boots.upgradeLvl) || 0;
    const charmRar = (charm && charm.rarity) || 0;
    const charmUpg = (charm && charm.upgradeLvl) || 0;
    const gunId = engine.currentGunId();
    const edgeColor = (SIDEARMS[gunId] && SIDEARMS[gunId].color) || heroColor;
    const baseRange = (hero.attackKit && hero.attackKit.range) || 118;
    const reachScale = Math.max(0.98, Math.min(1.55, engine.getSlashReach() / Math.max(1, baseRange)));
    const baseCd = (hero.attackKit && hero.attackKit.cd) || 0.26;
    const speedScale = Math.max(1.0, Math.min(1.65, baseCd / Math.max(0.11, engine.getSlashCooldown())));
    const weaponTier = Math.min(3, sidearmRar + (sidearmUpg >= 3 ? 1 : 0));
    const hasGlide = engine.hasMechanic("glide");
    const hasBlink = engine.hasMechanic("blink");
    const techCount = Array.isArray(g.techs) ? g.techs.filter(Boolean).length : 0;
    const growthScore = sidearmRar + sidearmUpg + armorRar + armorUpg + bootsRar + bootsUpg + charmRar + charmUpg +
      Math.floor(techCount / 2) + ((g.bonusSlashReach || 0) > 0 ? 1 : 0) + ((g.bonusSwingSpdPct || 0) > 0 ? 1 : 0);
    return {
      heroColor, sidearmRar, sidearmUpg, armorRar, armorUpg, bootsRar, bootsUpg, charmRar, charmUpg,
      gunId, edgeColor, reachScale, speedScale, weaponTier, hasGlide, hasBlink, techCount, growthScore,
    };
  }

  function drawRoundedRectPath(c, x, y, w, h, r) {
    c.beginPath();
    const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
    c.moveTo(x + rad, y);
    c.lineTo(x + w - rad, y);
    c.quadraticCurveTo(x + w, y, x + w, y + rad);
    c.lineTo(x + w, y + h - rad);
    c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    c.lineTo(x + rad, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - rad);
    c.lineTo(x, y + rad);
    c.quadraticCurveTo(x, y, x + rad, y);
    c.closePath();
  }

  function drawHeroHeldWeapon(c, g, vg, hero, sc, slashing, aimingBlink, t) {
    const style = (hero.attackKit && hero.attackKit.style) || "twin-crescent";
    const lenScale = 1 + Math.max(0, vg.reachScale - 1) * 0.72 + Math.min(0.24, vg.sidearmUpg * 0.045);
    const tier = vg.weaponTier;
    const edgeCol = vg.edgeColor;
    const rarCol = RARITY_COLORS[vg.sidearmRar] || edgeCol;
    const swingDir = (g.slashDir || 1) >= 0 ? 1 : -1;
    const dur = Math.max(0.08, g.slashDur || 0.18);
    const sProg = slashing ? Math.max(0, Math.min(1, (dur - g.slashT) / dur)) : 0;
    const bobAng = Math.sin(t * 2.8) * 0.05;
    let ang = -0.52 + bobAng;
    if (aimingBlink) ang = -1.15;
    else if (slashing) ang = (-1.1 + sProg * 2.35) * swingDir * 0.85 + 0.15;

    c.save();
    c.translate(10 * sc, -6 * sc);
    c.rotate(ang);
    c.lineJoin = "round";
    c.lineCap = "round";
    const ink = "#0b111c";
    const lw = Math.max(1.0, 1.35 * sc);
    const baseShrink = tier === 0 && vg.sidearmUpg === 0 ? 0.78 : 1.0;

    if (style === "seismic-cleave") {
      // Heavy Iron Breaker Maul -> Molten-Core War Hammer
      const shaftL = 28 * sc * lenScale * baseShrink;
      c.strokeStyle = ink;
      c.lineWidth = Math.max(2.2, 4.4 * sc);
      c.beginPath(); c.moveTo(-3 * sc, 0); c.lineTo(shaftL, 0); c.stroke();
      c.strokeStyle = tier >= 2 ? "#78350f" : "#475569";
      c.lineWidth = Math.max(1.2, 2.4 * sc);
      c.beginPath(); c.moveTo(-3 * sc, 0); c.lineTo(shaftL, 0); c.stroke();

      const hw = (8.5 + tier * 2.5) * sc;
      const hh = (7.5 + tier * 2.2) * sc;
      c.fillStyle = tier >= 1 ? "#334155" : "#64748b";
      c.strokeStyle = ink;
      c.lineWidth = lw;
      c.beginPath();
      drawRoundedRectPath(c, shaftL - 3 * sc, -hh, hw, hh * 2, 2.2 * sc);
      c.fill(); c.stroke();
      // Heated/elemental striking face rim
      c.fillStyle = edgeCol;
      c.globalAlpha = 0.72 + Math.min(0.28, vg.sidearmUpg * 0.06);
      c.fillRect(shaftL + hw - 6.8 * sc, -hh + 1.5 * sc, 2.9 * sc, (hh - 1.5 * sc) * 2);
      if (tier >= 2) {
        c.strokeStyle = rarCol;
        c.lineWidth = Math.max(1, 1.25 * sc);
        c.beginPath();
        c.moveTo(shaftL - 1 * sc, -hh * 0.48);
        c.lineTo(shaftL + hw * 0.55, 0);
        c.lineTo(shaftL - 1 * sc, hh * 0.48);
        c.stroke();
      }
    } else if (style === "volt-lance") {
      // Compact Shock Baton -> Capacitor Rail-Lance
      const shaftL = 32 * sc * lenScale * baseShrink;
      c.strokeStyle = ink;
      c.lineWidth = Math.max(2.0, 3.8 * sc);
      c.beginPath(); c.moveTo(-6 * sc, 0); c.lineTo(shaftL - 8 * sc, 0); c.stroke();
      c.strokeStyle = "#cbd5e1";
      c.lineWidth = Math.max(1.1, 2.0 * sc);
      c.beginPath(); c.moveTo(-6 * sc, 0); c.lineTo(shaftL - 8 * sc, 0); c.stroke();
      // Guard capacitor ring
      c.fillStyle = tier >= 1 ? rarCol : "#64748b";
      c.strokeStyle = ink;
      c.lineWidth = lw;
      c.beginPath();
      c.ellipse(5 * sc, 0, 3.0 * sc, (5.2 + tier * 1.1) * sc, 0, 0, Math.PI * 2);
      c.fill(); c.stroke();
      // Sharp lance head (split rail-prongs at tier >= 2)
      c.fillStyle = edgeCol;
      c.strokeStyle = ink;
      c.lineWidth = lw;
      c.beginPath();
      c.moveTo(shaftL + 9 * sc, 0);
      c.lineTo(shaftL - 10 * sc, -(3.8 + tier * 0.9) * sc);
      c.lineTo(shaftL - 6 * sc, 0);
      c.lineTo(shaftL - 10 * sc, (3.8 + tier * 0.9) * sc);
      c.closePath();
      c.fill(); c.stroke();
      if (tier >= 2) {
        c.strokeStyle = "#fef9c3";
        c.lineWidth = Math.max(0.9, 1.2 * sc);
        c.beginPath(); c.moveTo(7 * sc, 0); c.lineTo(shaftL + 7 * sc, 0); c.stroke();
      }
    } else if (style === "arc-whip") {
      // Brass Conduit Rod -> Crowned Dual-Coil Arc Staff
      const shaftL = 29 * sc * lenScale * baseShrink;
      c.strokeStyle = ink;
      c.lineWidth = Math.max(2.0, 3.8 * sc);
      c.beginPath(); c.moveTo(-5 * sc, 0); c.lineTo(shaftL, 0); c.stroke();
      c.strokeStyle = "#d97706";
      c.lineWidth = Math.max(1.1, 2.0 * sc);
      c.beginPath(); c.moveTo(-5 * sc, 0); c.lineTo(shaftL, 0); c.stroke();
      const coilR = (4.5 + tier * 1.2) * sc;
      c.strokeStyle = edgeCol;
      c.lineWidth = Math.max(1.3, 1.9 * sc);
      c.beginPath();
      c.arc(shaftL + coilR * 0.65, 0, coilR, 0, Math.PI * 2);
      c.stroke();
      if (tier >= 1) {
        c.strokeStyle = "#fef08a";
        c.lineWidth = Math.max(1, 1.2 * sc);
        c.beginPath();
        c.arc(shaftL + coilR * 0.65, 0, coilR * 0.52, -1.2, 1.2);
        c.stroke();
      }
      c.fillStyle = "#fef9c3";
      c.beginPath();
      c.arc(shaftL + coilR * 0.65, 0, (1.6 + tier * 0.45) * sc, 0, Math.PI * 2);
      c.fill();
    } else {
      // Marcy: Sleek Combat Knife -> Etched Katana -> Twin-Edge Phase Saber
      const bladeL = 30 * sc * lenScale * baseShrink;
      const bladeW = (3.2 + tier * 0.72) * sc;
      // Hilt & guard
      c.strokeStyle = ink;
      c.lineWidth = Math.max(2.0, 3.4 * sc);
      c.beginPath(); c.moveTo(-6 * sc, 0); c.lineTo(2.5 * sc, 0); c.stroke();
      c.fillStyle = tier >= 1 ? rarCol : "#64748b";
      c.strokeStyle = ink;
      c.lineWidth = lw;
      c.beginPath();
      drawRoundedRectPath(c, 1 * sc, -(4.8 + tier * 1.1) * sc, 3.2 * sc, (9.6 + tier * 2.2) * sc, 1.4 * sc);
      c.fill(); c.stroke();
      // Tapered steel blade body
      c.fillStyle = "#e2e8f0";
      c.strokeStyle = ink;
      c.lineWidth = lw;
      c.beginPath();
      c.moveTo(4 * sc, -bladeW * 0.72);
      c.lineTo(bladeL * 0.82, -bladeW * 0.45);
      c.lineTo(bladeL + 4.5 * sc, 0);
      c.lineTo(bladeL * 0.82, bladeW * 0.68);
      c.lineTo(4 * sc, bladeW * 0.68);
      c.closePath();
      c.fill(); c.stroke();
      // Elemental cutting edge highlight
      c.strokeStyle = edgeCol;
      c.lineWidth = Math.max(1.1, (1.5 + tier * 0.4) * sc);
      c.beginPath();
      c.moveTo(5.5 * sc, -bladeW * 0.42);
      c.lineTo(bladeL * 0.84, -bladeW * 0.22);
      c.lineTo(bladeL + 4 * sc, 0);
      c.stroke();
      if (tier >= 2) {
        // Inner etched fuller seam for upgraded/mythic blades
        c.strokeStyle = "#fef9c3";
        c.lineWidth = Math.max(0.8, 1.05 * sc);
        c.beginPath();
        c.moveTo(7 * sc, 0.7 * sc);
        c.lineTo(bladeL * 0.74, 0.7 * sc);
        c.stroke();
      }
    }

    // Subtle Forge level rivets along weapon base (+1..+5)
    const pips = Math.min(5, vg.sidearmUpg || 0);
    for (let pi = 0; pi < pips; pi += 1) {
      c.fillStyle = "#fef08a";
      c.beginPath();
      c.arc((7 + pi * 3.8) * sc, 1.2 * sc, 1.15 * sc, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  /* Distinct Animated Hero Renderer (4-frame per-hero sprite sheets + color aura & gear overlays) */
  function drawSwordSlashArc(c, pex, pey, sc, g, heroColor, projFn) {
    const dur = Math.max(0.08, g.slashDur || 0.18);
    const progress = Math.max(0, Math.min(1, (dur - g.slashT) / dur));
    const ease = 1 - Math.pow(1 - progress, 3);
    const dir = (g.slashDir || 1) >= 0 ? 1 : -1;
    const baseAng = typeof g.slashAng === "number" ? g.slashAng : (g.pAngle || 0);
    const hk = HEROES[g.heroIdx] || HEROES[0];
    const vg = getHeroVisualGrowth(g);
    const style = g.slashStyle || (hk.attackKit && hk.attackKit.style) || "twin-crescent";
    const reachScale = vg.reachScale;
    const speedScale = vg.speedScale;
    const edgeCol = (vg.sidearmRar >= 1 || vg.sidearmUpg >= 1) ? vg.edgeColor : "#fde047";
    const isUpgraded = reachScale > 1.03 || vg.sidearmRar >= 1 || vg.sidearmUpg >= 1;
    const isFin = Boolean(g.slashFinisher);
    const alpha = Math.max(0, 1 - progress * 0.72);
    const vsc = sc * reachScale;
    const ox = pex + Math.cos(baseAng) * 6 * vsc;
    const oy = pey - 8 * sc + Math.sin(baseAng) * 6 * vsc;

    c.save();
    if (style === "volt-lance") {
      // Piercing Volt-Lance: razor-sharp forward plasma spear + concentric sonic rings (no circle!)
      const cosA = Math.cos(baseAng), sinA = Math.sin(baseAng);
      const perpX = -sinA, perpY = cosA;
      const maxLen = (isFin ? 186 : 158) * vsc;
      const len = maxLen * (0.35 + 0.65 * ease);
      const baseLen = len / reachScale;
      const baseX = pex + cosA * 14 * sc;
      const baseY = pey - 8 * sc + sinA * 14 * sc;
      const tipX = baseX + cosA * len;
      const tipY = baseY + sinA * len;
      const halfW = (isFin ? 14 : 10) * sc * (1 - progress * 0.45);

      // Outer violet plasma shaft
      c.beginPath();
      c.moveTo(baseX + perpX * halfW * 0.45, baseY + perpY * halfW * 0.45);
      c.lineTo(tipX - cosA * 24 * sc + perpX * halfW * 0.9, tipY - sinA * 24 * sc + perpY * halfW * 0.9);
      c.lineTo(tipX, tipY);
      c.lineTo(tipX - cosA * 24 * sc - perpX * halfW * 0.9, tipY - sinA * 24 * sc - perpY * halfW * 0.9);
      c.lineTo(baseX - perpX * halfW * 0.45, baseY - perpY * halfW * 0.45);
      c.closePath();
      c.fillStyle = heroColor;
      c.globalAlpha = alpha * 0.68;
      c.fill();

      // White-hot inner spear core
      c.beginPath();
      c.moveTo(baseX, baseY);
      c.lineTo(tipX, tipY);
      c.strokeStyle = "#f5d0fe";
      c.lineWidth = Math.max(2, (isFin ? 5.2 : 3.8) * sc * (1 - progress * 0.35));
      c.lineCap = "round";
      c.globalAlpha = alpha;
      c.stroke();

      // Visible Boundary of Growth collar marking base reach -> upgraded reach extension
      if (reachScale > 1.03) {
        const bx = baseX + cosA * baseLen;
        const by = baseY + sinA * baseLen;
        c.strokeStyle = edgeCol;
        c.lineWidth = Math.max(1.4, 2.0 * sc);
        c.globalAlpha = alpha * 0.80;
        c.beginPath();
        c.moveTo(bx + perpX * halfW * 1.35, by + perpY * halfW * 1.35);
        c.lineTo(bx + cosA * 8 * sc, by + sinA * 8 * sc);
        c.lineTo(bx - perpX * halfW * 1.35, by - perpY * halfW * 1.35);
        c.stroke();
        if (speedScale > 1.06) {
          c.strokeStyle = edgeCol;
          c.lineWidth = Math.max(1.1, 1.8 * sc);
          c.globalAlpha = alpha * 0.42;
          c.beginPath();
          c.moveTo(baseX + perpX * halfW * 1.45, baseY + perpY * halfW * 1.45);
          c.lineTo(tipX - cosA * 18 * sc + perpX * halfW * 1.45, tipY - sinA * 18 * sc + perpY * halfW * 1.45);
          c.moveTo(baseX - perpX * halfW * 1.45, baseY - perpY * halfW * 1.45);
          c.lineTo(tipX - cosA * 18 * sc - perpX * halfW * 1.45, tipY - sinA * 18 * sc - perpY * halfW * 1.45);
          c.stroke();
        }
      }

      // Diamond spearhead glint
      c.beginPath();
      c.moveTo(tipX + cosA * 8 * sc, tipY + sinA * 8 * sc);
      c.lineTo(tipX - cosA * 18 * sc + perpX * halfW * 1.1, tipY - sinA * 18 * sc + perpY * halfW * 1.1);
      c.lineTo(tipX - cosA * 8 * sc, tipY - sinA * 8 * sc);
      c.lineTo(tipX - cosA * 18 * sc - perpX * halfW * 1.1, tipY - sinA * 18 * sc - perpY * halfW * 1.1);
      c.closePath();
      c.fillStyle = vg.sidearmUpg >= 3 || vg.sidearmRar >= 3 ? "#fef08a" : "#fef9c3";
      c.globalAlpha = alpha * 0.95;
      c.fill();

      // Two expanding perpendicular sonic shock rings along the lance shaft
      for (let ri = 0; ri < 2; ri += 1) {
        const dFrac = ri === 0 ? 0.32 : 0.64;
        const rx = baseX + cosA * len * dFrac;
        const ry = baseY + sinA * len * dFrac;
        const ringR = (10 + progress * 22 + ri * 4) * sc;
        c.beginPath();
        c.ellipse(rx, ry, ringR * 0.34, ringR, baseAng, 0, Math.PI * 2);
        c.strokeStyle = ri === 0 ? "#e879f9" : "#fef9c3";
        c.lineWidth = Math.max(1.5, (2.6 - progress * 1.2) * sc);
        c.globalAlpha = alpha * (0.85 - ri * 0.15);
        c.stroke();
      }
      c.restore();
      return;
    }

    if (style === "seismic-cleave") {
      // Heavy Cleave & Earthbreaker: thick molten-amber smash arc + radial ground fissures
      const halfSpan = isFin ? 1.56 : 1.48;
      const startA = baseAng - dir * halfSpan + dir * (ease - 0.5) * 0.18;
      const endA = baseAng + dir * (halfSpan * (0.28 + 0.80 * ease));
      const outerR = (isFin ? 136 : 128) * vsc;
      const baseOuterR = outerR / reachScale;
      const innerR = (isFin ? 72 : 76) * vsc;
      const ccw = dir < 0;

      c.beginPath();
      c.arc(ox, oy, outerR, startA, endA, ccw);
      c.arc(ox - Math.cos(baseAng) * 14 * sc, oy - Math.sin(baseAng) * 14 * sc, innerR, endA, startA, !ccw);
      c.closePath();
      c.fillStyle = "#ea580c";
      c.globalAlpha = alpha * 0.66;
      c.fill();

      c.beginPath();
      c.arc(ox, oy, outerR - 2 * sc, startA, endA, ccw);
      c.strokeStyle = isUpgraded ? edgeCol : "#fde047";
      c.lineWidth = Math.max(3.5, (8.5 - progress * 3.5) * sc);
      c.lineCap = "round";
      c.globalAlpha = alpha * 0.96;
      c.stroke();

      // Visible Boundary of Growth outer rim & radial growth ticks showing added reach
      if (reachScale > 1.03) {
        c.save();
        c.setLineDash([5 * sc, 5 * sc]);
        c.beginPath();
        c.arc(ox, oy, baseOuterR, startA, endA, ccw);
        c.strokeStyle = "#fde68a";
        c.lineWidth = Math.max(1.1, 1.5 * sc);
        c.globalAlpha = alpha * 0.42;
        c.stroke();
        c.restore();

        c.beginPath();
        c.arc(ox, oy, outerR + 3.5 * sc, startA, endA, ccw);
        c.strokeStyle = edgeCol;
        c.lineWidth = Math.max(1.4, 2.2 * sc);
        c.globalAlpha = alpha * 0.85;
        c.stroke();

        const tickCount = 4;
        c.strokeStyle = "#fef9c3";
        c.lineWidth = Math.max(1.0, 1.4 * sc);
        c.globalAlpha = alpha * 0.65;
        for (let ti = 1; ti <= tickCount; ti += 1) {
          const frac = ti / (tickCount + 1);
          const ta = startA + (endA - startA) * frac;
          c.beginPath();
          c.moveTo(ox + Math.cos(ta) * baseOuterR, oy + Math.sin(ta) * baseOuterR);
          c.lineTo(ox + Math.cos(ta) * outerR, oy + Math.sin(ta) * outerR);
          c.stroke();
        }
      }

      if (speedScale > 1.06) {
        const lagA = startA - dir * 0.16;
        c.beginPath();
        c.arc(ox, oy, outerR - 7 * sc, lagA, endA - dir * 0.25, ccw);
        c.strokeStyle = edgeCol;
        c.lineWidth = Math.max(1.4, 2.2 * sc);
        c.globalAlpha = alpha * 0.42;
        c.stroke();
      }

      if (isFin) {
        c.beginPath();
        c.arc(ox, oy, outerR + 12 * sc * ease, baseAng - halfSpan * 0.92, baseAng + halfSpan * 0.92);
        c.strokeStyle = "#fb923c";
        c.lineWidth = Math.max(2, (5 - progress * 2.5) * sc);
        c.globalAlpha = alpha * 0.78;
        c.stroke();
      }

      // Radial molten ground-impact fissure rays forward
      const rayCount = isFin ? 5 : 3;
      c.strokeStyle = "#fef08a";
      c.lineWidth = Math.max(1.8, 2.8 * sc);
      for (let fi = 0; fi < rayCount; fi += 1) {
        const ra = baseAng + (fi - (rayCount - 1) * 0.5) * 0.42;
        const r0 = 34 * sc;
        const r1 = (outerR + 8 * sc) * (0.65 + 0.35 * ease);
        c.globalAlpha = alpha * 0.85;
        c.beginPath();
        c.moveTo(ox + Math.cos(ra) * r0, oy + Math.sin(ra) * r0);
        c.lineTo(ox + Math.cos(ra + 0.08) * (r0 + (r1 - r0) * 0.52), oy + Math.sin(ra + 0.08) * (r0 + (r1 - r0) * 0.52));
        c.lineTo(ox + Math.cos(ra) * r1, oy + Math.sin(ra) * r1);
        c.stroke();
      }
      c.restore();
      return;
    }

    if (style === "arc-whip") {
      // Chain-Arc Conduit Lash: 3 deterministic crackling lightning whips + harmonic growth boundary
      const reach = (isFin ? 156 : 142) * vsc * (0.4 + 0.6 * ease);
      const whipCount = (vg.sidearmRar >= 1 || vg.sidearmUpg >= 2) ? 4 : 3;
      const segs = 6;
      for (let wi = 0; wi < whipCount; wi += 1) {
        const spread = (wi - (whipCount - 1) * 0.5) * (isFin ? 0.46 : 0.34);
        const wAng = baseAng + spread + dir * (ease - 0.5) * 0.32;
        const cosW = Math.cos(wAng), sinW = Math.sin(wAng);
        const pX = -sinW, pY = cosW;
        c.beginPath();
        c.moveTo(ox, oy);
        for (let si = 1; si <= segs; si += 1) {
          const frac = si / segs;
          const jitter = si === segs ? 0 : Math.sin(progress * 18 + wi * 2.7 + si * 3.9) * (9 + wi * 1.5) * sc;
          c.lineTo(ox + cosW * reach * frac + pX * jitter, oy + sinW * reach * frac + pY * jitter);
        }
        c.strokeStyle = wi === Math.floor(whipCount / 2) ? "#fef08a" : (isUpgraded ? edgeCol : heroColor);
        c.lineWidth = Math.max(2, (wi === Math.floor(whipCount / 2) ? 4.4 : 2.8) * sc * (1 - progress * 0.35));
        c.lineJoin = "round";
        c.lineCap = "round";
        c.globalAlpha = alpha * (wi === Math.floor(whipCount / 2) ? 0.98 : 0.80);
        c.stroke();
      }
      // Harmonic outer boundary arc showing grown conduit reach
      if (reachScale > 1.03) {
        c.beginPath();
        c.arc(ox, oy, reach, baseAng - 0.68, baseAng + 0.68);
        c.strokeStyle = edgeCol;
        c.lineWidth = Math.max(1.4, 2.0 * sc);
        c.globalAlpha = alpha * 0.62;
        c.stroke();
      }

      // Render real chained lightning arcs returned by engine
      const chains = g.slashArcChain;
      if (chains && chains.length > 0) {
        for (let ci = 0; ci < chains.length; ci += 1) {
          const ch = chains[ci];
          let x1, y1, x2, y2;
          if (typeof projFn === "function") {
            const p1 = projFn(ch.x1, ch.y1, ch.z || 0);
            const p2 = projFn(ch.x2, ch.y2, ch.z || 0);
            x1 = p1[0]; y1 = p1[1]; x2 = p2[0]; y2 = p2[1];
          } else {
            x1 = pex + (ch.x1 - g.px) * sc; y1 = pey + (ch.y1 - g.py) * sc;
            x2 = pex + (ch.x2 - g.px) * sc; y2 = pey + (ch.y2 - g.py) * sc;
          }
          const dx = x2 - x1, dy = y2 - y1, dl = Math.max(1, Math.hypot(dx, dy));
          const nx = -dy / dl, ny = dx / dl;
          c.beginPath();
          c.moveTo(x1, y1);
          for (let si = 1; si <= 4; si += 1) {
            const f = si / 5;
            const j = Math.sin(progress * 22 + ci * 3.1 + si * 4.3) * 10 * sc;
            c.lineTo(x1 + dx * f + nx * j, y1 + dy * f + ny * j);
          }
          c.lineTo(x2, y2);
          c.strokeStyle = "#fde047";
          c.lineWidth = Math.max(2.2, 3.8 * sc);
          c.globalAlpha = alpha * 0.96;
          c.stroke();
          c.strokeStyle = "#fef9c3";
          c.lineWidth = Math.max(1.2, 1.8 * sc);
          c.globalAlpha = alpha;
          c.stroke();
        }
      }
      c.restore();
      return;
    }

    // Default: "twin-crescent" (Marcy) — crisp tapered crescent, double X-cross on 3rd finisher + growth boundary!
    const drawSingleCrescent = (cDir, radBoost, col, lineCol) => {
      const halfSpan = 1.14;
      const startA = baseAng - cDir * halfSpan + cDir * (ease - 0.5) * 0.24;
      const endA = baseAng + cDir * (halfSpan * (0.25 + 0.82 * ease));
      const outerR = (104 + radBoost) * vsc;
      const baseOuterR = outerR / reachScale;
      const innerR = (74 + radBoost * 0.6) * vsc;
      const inOffX = ox + Math.cos(baseAng) * (-16 * sc);
      const inOffY = oy + Math.sin(baseAng) * (-16 * sc);
      const ccw = cDir < 0;

      c.beginPath();
      c.arc(ox, oy, outerR, startA, endA, ccw);
      c.arc(inOffX, inOffY, innerR, endA, startA, !ccw);
      c.closePath();
      c.fillStyle = col;
      c.globalAlpha = alpha * 0.54;
      c.fill();

      c.beginPath();
      c.arc(ox, oy, outerR - 1.5 * sc, startA, endA, ccw);
      c.strokeStyle = lineCol;
      c.lineWidth = Math.max(2.5, (5.5 - progress * 2.5) * sc);
      c.lineCap = "round";
      c.globalAlpha = alpha * 0.95;
      c.stroke();

      // Visible Boundary of Growth rim & radial delta ticks when reach exceeds base
      if (reachScale > 1.03) {
        c.save();
        c.setLineDash([4 * sc, 5 * sc]);
        c.beginPath();
        c.arc(ox, oy, baseOuterR, startA, endA, ccw);
        c.strokeStyle = "#e2e8f0";
        c.lineWidth = Math.max(1.0, 1.3 * sc);
        c.globalAlpha = alpha * 0.36;
        c.stroke();
        c.restore();

        c.beginPath();
        c.arc(ox, oy, outerR + 3 * sc, startA, endA, ccw);
        c.strokeStyle = edgeCol;
        c.lineWidth = Math.max(1.3, 2.0 * sc);
        c.globalAlpha = alpha * 0.85;
        c.stroke();

        const tickCount = 3;
        c.strokeStyle = "#fef9c3";
        c.lineWidth = Math.max(1.0, 1.3 * sc);
        c.globalAlpha = alpha * 0.65;
        for (let ti = 1; ti <= tickCount; ti += 1) {
          const frac = ti / (tickCount + 1);
          const ta = startA + (endA - startA) * frac;
          c.beginPath();
          c.moveTo(ox + Math.cos(ta) * baseOuterR, oy + Math.sin(ta) * baseOuterR);
          c.lineTo(ox + Math.cos(ta) * outerR, oy + Math.sin(ta) * outerR);
          c.stroke();
        }
      }

      if (speedScale > 1.06) {
        const lagStart = startA - cDir * 0.14;
        const lagEnd = endA - cDir * 0.22;
        c.beginPath();
        c.arc(ox, oy, outerR - 6 * sc, lagStart, lagEnd, ccw);
        c.strokeStyle = edgeCol;
        c.lineWidth = Math.max(1.2, 2.0 * sc);
        c.globalAlpha = alpha * 0.42;
        c.stroke();
      }

      const tipA = endA;
      const trailA = endA - cDir * 0.52;
      c.beginPath();
      c.arc(ox, oy, outerR - 0.5 * sc, trailA, tipA, ccw);
      c.strokeStyle = (vg.sidearmUpg >= 3 || vg.sidearmRar >= 3) ? "#fef08a" : "#fef9c3";
      c.lineWidth = Math.max(1.8, (3.2 - progress * 1.4) * sc);
      c.globalAlpha = alpha;
      c.stroke();

      const tipX = ox + Math.cos(tipA) * outerR;
      const tipY = oy + Math.sin(tipA) * outerR;
      const tanX = -Math.sin(tipA) * cDir;
      const tanY = Math.cos(tipA) * cDir;
      c.strokeStyle = isUpgraded ? edgeCol : "#fef9c3";
      c.lineWidth = Math.max(1.2, 1.8 * sc);
      for (let si = 0; si < 3; si += 1) {
        const spread = (si - 1) * 0.38;
        const sxDir = tanX * Math.cos(spread) - tanY * Math.sin(spread);
        const syDir = tanX * Math.sin(spread) + tanY * Math.cos(spread);
        const len = (10 + si * 4) * sc * (1 - progress * 0.45);
        const off = (si * 4) * sc;
        c.globalAlpha = alpha * (0.9 - si * 0.16);
        c.beginPath();
        c.moveTo(tipX + sxDir * off, tipY + syDir * off);
        c.lineTo(tipX + sxDir * (off + len), tipY + syDir * (off + len));
        c.stroke();
      }
    };

    drawSingleCrescent(dir, 0, heroColor, isUpgraded ? edgeCol : "#fde047");
    if (isFin) {
      drawSingleCrescent(-dir, 14, "#67e8f9", "#fef9c3");
    }
    c.restore();
  }

  function renderHeroRig(c, g, pex, pey, sc, facing, aimAng, gliding, moving, drawGroundShadow = true, shadowY = null, airHeight = null, faceBlendOverride = null) {
    const hero = HEROES[g.heroIdx] || HEROES[0];
    const heroColor = hero.color || "#38bdf8";
    const vg = getHeroVisualGrowth(g);
    const rigImg = sprites.get("hero-rig-atlas");
    const arm = g.equipped[SLOT_ARMOR];
    const armRar = vg.armorRar;
    const armUpg = vg.armorUpg;
    const gunId = vg.gunId;
    const sidearmColor = vg.edgeColor;
    const flip = facing < 0;
    const dir = flip ? -1 : 1;
    const ak = hero.animKit || { style: "acrobat", strideFreq: 1.35, hopAmp: 4.5, idleFreq: 3.4, idleAmp: 2.4, maxLean: 16, hoverBase: 0 };
    const akStyle = ak.style || "acrobat";
    const t = g.time;
    const slashing = g.slashT > 0;
    const aimingBlink = g.blinkAiming;
    const airH = airHeight != null ? Math.max(0, airHeight) : Math.max(0, g.pz - (g.groundZ || 0));
    const isAirborne = gliding || airH > 5;
    const stepHop = (!isAirborne && moving && ak.hopAmp > 0) ? Math.abs(Math.sin(g.walkPhase * ak.strideFreq)) * ak.hopAmp * sc : 0;
    const hoverY = akStyle === "levitator" ? (ak.hoverBase + Math.sin(t * ak.idleFreq) * ak.idleAmp) * sc : 0;
    const idleBob = (akStyle === "levitator" || moving || isAirborne) ? 0 : Math.sin(t * ak.idleFreq) * ak.idleAmp * sc;
    const stompSquash = (!isAirborne && moving && akStyle === "juggernaut") ? (1 - Math.abs(Math.cos(g.walkPhase * ak.strideFreq)) * 0.08) : 1;
    const skateTilt = (!isAirborne && moving && akStyle === "skater") ? Math.sin(g.walkPhase * 0.9) * 5 : 0;
    const spinRot = (g.spinT || 0) > 0 ? ((0.34 - g.spinT) / 0.34) * Math.PI * 2 * dir : 0;
    const lungeX = 1 + Math.max(-0.18, Math.min(0.28, g.lungeStretch || 0));
    const syStretch = (g.squashY || 1) * stompSquash;
    const maxL = ak.maxLean != null ? ak.maxLean : 16;
    const rawLean = (g.bodyLean != null ? g.bodyLean : (gliding ? 14 : (aimingBlink ? 10 : (slashing ? 8 : (moving ? 6 : 0))))) + skateTilt;
    const leanDeg = Math.max(-maxL, Math.min(maxL, rawLean));
    const flash = g.pFlash > 0;
    const baseX = pex;
    const baseY = pey - 2 * sc + idleBob - stepHop - hoverY;
    const rigSc = sc * 0.78;
    const syGround = shadowY != null ? shadowY : pey + 40 * sc;
    const altScale = Math.max(0.42, 1 - airH / 220);

    // 1. Ground shadow + distinct per-hero ground-ring flair (no fake floating charm orb!)
    if (drawGroundShadow) {
      c.fillStyle = "rgba(2,4,10," + (0.52 * altScale).toFixed(2) + ")";
      c.beginPath();
      c.ellipse(pex, syGround, 32 * sc * altScale, 9 * sc * altScale, 0, 0, Math.PI * 2);
      c.fill();
    }
    drawGlowOn(c, pex, syGround - 6 * sc, 36 * sc * altScale, heroColor, akStyle === "levitator" ? 0.36 : 0.30);
    c.save();
    c.strokeStyle = heroColor;
    c.globalAlpha = 0.85 * altScale;
    c.lineWidth = Math.max(1.5, (akStyle === "juggernaut" ? 2.9 : 2.2) * sc);
    if (akStyle === "juggernaut") {
      // Heavy segmented hexagonal bulkhead ground ring
      c.beginPath();
      for (let hi = 0; hi < 6; hi += 1) {
        const ha = (hi / 6) * Math.PI * 2;
        const hx = pex + Math.cos(ha) * 29 * sc * altScale;
        const hy = syGround + Math.sin(ha) * 8.5 * sc * altScale;
        if (hi === 0) c.moveTo(hx, hy); else c.lineTo(hx, hy);
      }
      c.closePath();
      c.stroke();
    } else {
      c.beginPath();
      c.ellipse(pex, syGround, 26 * sc * altScale, 7.5 * sc * altScale, 0, 0, Math.PI * 2);
      c.stroke();
    }
    if (akStyle === "acrobat" && moving) {
      // Twin-dash chevrons behind Marcy
      c.globalAlpha = 0.72 * altScale;
      c.lineWidth = Math.max(1.4, 2 * sc);
      for (let di = 0; di < 2; di += 1) {
        const cx = pex - dir * (22 + di * 10) * sc;
        const cy = syGround - (2 - di) * sc;
        c.beginPath();
        c.moveTo(cx - dir * 5 * sc, cy - 4 * sc);
        c.lineTo(cx, cy);
        c.lineTo(cx - dir * 5 * sc, cy + 4 * sc);
        c.stroke();
      }
    } else if (akStyle === "skater" && moving) {
      // Twin neon speed-skate energy streaks trailing on the ground plane
      c.strokeStyle = "#d8b4fe";
      c.globalAlpha = 0.78 * altScale;
      c.lineWidth = Math.max(1.6, 2.2 * sc);
      for (let si = 0; si < 2; si += 1) {
        const oyLine = syGround + (si === 0 ? -3 : 3) * sc;
        c.beginPath();
        c.moveTo(pex - dir * 8 * sc, oyLine);
        c.lineTo(pex - dir * (34 + si * 8) * sc, oyLine);
        c.stroke();
      }
    } else if (akStyle === "levitator") {
      // Rotating flat golden rune ticks etched into the ground shadow ellipse
      c.strokeStyle = "#fef08a";
      c.globalAlpha = 0.85 * altScale;
      c.lineWidth = Math.max(1.4, 1.9 * sc);
      for (let ri = 0; ri < 6; ri += 1) {
        const ra = t * 1.4 + (ri / 6) * Math.PI * 2;
        const rx0 = pex + Math.cos(ra) * 20 * sc * altScale;
        const ry0 = syGround + Math.sin(ra) * 5.8 * sc * altScale;
        const rx1 = pex + Math.cos(ra) * 31 * sc * altScale;
        const ry1 = syGround + Math.sin(ra) * 9.0 * sc * altScale;
        c.beginPath();
        c.moveTo(rx0, ry0);
        c.lineTo(rx1, ry1);
        c.stroke();
      }
    }
    if (armRar > 0 || armUpg > 0) {
      c.strokeStyle = RARITY_COLORS[armRar];
      c.globalAlpha = 0.72 * altScale;
      c.lineWidth = Math.max(1, 1.5 * sc);
      c.beginPath();
      c.ellipse(pex, syGround, 31 * sc * altScale, 9.5 * sc * altScale, 0, 0, Math.PI * 2);
      c.stroke();
    }
    // Subtle outer "Boundary of Growth" contour ring as reach/upgrades accumulate
    if (vg.reachScale > 1.04 || vg.growthScore >= 2) {
      const growRX = (33 + (vg.reachScale - 1) * 40 + Math.min(8, vg.growthScore * 0.6)) * sc * altScale;
      const growRY = growRX * 0.29;
      c.save();
      c.setLineDash([6 * sc, 5 * sc]);
      c.strokeStyle = vg.edgeColor;
      c.globalAlpha = 0.42 * altScale;
      c.lineWidth = Math.max(1.0, 1.35 * sc);
      c.beginPath();
      c.ellipse(pex, syGround, growRX, growRY, 0, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
    c.restore();

    // 2. Faceted Glider Harness Wings behind hero when gliding
    if (gliding) {
      const wingFlap = Math.sin(t * 9.5) * 9;
      const wx = baseX - dir * 4 * rigSc;
      const wy = baseY - 14 * rigSc;
      const wingSpan = (66 + wingFlap * 1.4) * rigSc;
      const wingH = (32 - wingFlap * 0.5) * rigSc;
      c.save();
      for (const side of [-1, 1]) {
        c.fillStyle = side < 0 ? heroColor : "#a855f7";
        c.strokeStyle = "#fde047";
        c.lineWidth = Math.max(1.5, 2.2 * sc);
        c.beginPath();
        c.moveTo(wx, wy + 4 * rigSc);
        c.lineTo(wx + side * wingSpan * 0.58, wy - wingH);
        c.lineTo(wx + side * wingSpan, wy - wingH * 0.28);
        c.lineTo(wx + side * wingSpan * 0.62, wy + 18 * rigSc);
        c.closePath();
        c.fill();
        c.stroke();
        c.fillStyle = "rgba(253,224,71,0.34)";
        c.beginPath();
        c.moveTo(wx, wy + 4 * rigSc);
        c.lineTo(wx + side * wingSpan * 0.58, wy - wingH);
        c.lineTo(wx + side * wingSpan * 0.42, wy + 12 * rigSc);
        c.closePath();
        c.fill();
      }
      c.restore();
    }

    // 3. Unique 4-frame animated hero sprite sheet with Paper Mario 2D card-flip turn
    let animFrame = 0;
    if (slashing || aimingBlink) animFrame = 3;
    else if (isAirborne) animFrame = 2;
    else if (moving) animFrame = Math.floor(g.walkPhase * 1.35) % 4;
    else animFrame = Math.floor(t * 2.2) % 2;

    const fb = faceBlendOverride != null ? faceBlendOverride : (typeof g.faceBlend === "number" ? g.faceBlend : dir);
    const flipScaleX = Math.abs(fb) < 0.14 ? (fb < 0 ? -0.14 : 0.14) : fb;
    const targetH = 92 * sc;
    c.save();
    c.translate(baseX, baseY + 12 * sc);
    c.rotate((dir * leanDeg * Math.PI) / 180 + spinRot);
    c.scale((flipScaleX / Math.sqrt(Math.max(0.75, syStretch))) * lungeX, syStretch);

    // 3a. Folded Glide Harness aero-fins mounted on back (unfolds into wings when gliding!)
    if (vg.hasGlide && !gliding) {
      c.save();
      c.fillStyle = "#0f172a";
      c.strokeStyle = heroColor;
      c.lineWidth = Math.max(1.1, 1.5 * sc);
      c.beginPath();
      c.moveTo(-7 * sc, -26 * sc);
      c.lineTo(-22 * sc, -38 * sc);
      c.lineTo(-17 * sc, -12 * sc);
      c.lineTo(-6 * sc, -16 * sc);
      c.closePath();
      c.fill();
      c.stroke();
      c.strokeStyle = "#fde047";
      c.lineWidth = Math.max(0.8, 1.0 * sc);
      c.beginPath();
      c.moveTo(-19 * sc, -34 * sc);
      c.lineTo(-15 * sc, -15 * sc);
      c.stroke();
      c.restore();
    }

    const drewAnim = sprites.drawAnimFrame(c, hero.spriteKey, animFrame, targetH, flash, false, 4, null, paperSpriteRenderer ? { renderer: paperSpriteRenderer, paperRim: paperRimEnabled, rimPx: 3, rimColor: "#f8f4e8" } : null);
    if (!drewAnim) {
      const staticImg = sprites.get(hero.spriteKey);
      if (staticImg) {
        const stScale = targetH / Math.max(1, staticImg.naturalHeight || 1);
        const dw = (staticImg.naturalWidth || 1) * stScale;
        c.drawImage(staticImg, -dw * 0.5, -targetH * 0.62, dw, targetH);
      }
    }

    // 3b. Subtle Armor shoulder-mantle & contour rim (hugs the painted sprite — never covers the chest!)
    if (vg.armorRar >= 1 || vg.armorUpg >= 1) {
      const aCol = RARITY_COLORS[vg.armorRar] || heroColor;
      c.save();
      // Crisp trailing back-shoulder mantle arc (subtle rarity silhouette accent)
      c.strokeStyle = aCol;
      c.globalAlpha = 0.62 + Math.min(0.32, vg.armorUpg * 0.06);
      c.lineWidth = Math.max(1.6, (2.2 + Math.min(1.4, vg.armorUpg * 0.28)) * sc);
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(-16 * sc, -8 * sc);
      c.quadraticCurveTo(-20 * sc, -21 * sc, -11 * sc, -28 * sc);
      c.stroke();
      // Subtle front shoulder cap glint
      c.strokeStyle = vg.armorUpg >= 3 ? "#fef08a" : aCol;
      c.globalAlpha = 0.58 + Math.min(0.3, vg.armorUpg * 0.05);
      c.lineWidth = Math.max(1.2, (1.7 + Math.min(1.0, vg.armorUpg * 0.2)) * sc);
      c.beginPath();
      c.moveTo(8 * sc, -24 * sc);
      c.quadraticCurveTo(15 * sc, -19 * sc, 14 * sc, -12 * sc);
      c.stroke();
      c.restore();
    }

    // 3c. Attached Boot ankle stabilizer fins & Blink phase glint near feet
    if (vg.bootsRar >= 1 || vg.bootsUpg >= 1 || vg.hasBlink) {
      const bCol = vg.bootsRar >= 1 ? RARITY_COLORS[vg.bootsRar] : "#38bdf8";
      c.save();
      c.fillStyle = bCol;
      c.strokeStyle = "#0b111c";
      c.lineWidth = Math.max(0.9, 1.2 * sc);
      for (const bxOff of [-10, 5]) {
        c.beginPath();
        c.moveTo(bxOff * sc, 22 * sc);
        c.lineTo((bxOff - 5.5) * sc, 18 * sc);
        c.lineTo((bxOff - 1) * sc, 27 * sc);
        c.closePath();
        c.fill();
        c.stroke();
      }
      c.restore();
    }

    // 3d. Subtle belt-tucked talisman keepsake (attached to waist, zero floating orb!)
    if (vg.charmRar >= 1 || vg.charmUpg >= 1) {
      const cCol = RARITY_COLORS[vg.charmRar] || "#facc15";
      const sway = moving ? Math.sin(g.walkPhase * 2.2) * 1.8 * sc : Math.sin(t * 2.6) * 0.7 * sc;
      const cxT = -11 * sc + sway;
      const cyT = 2 * sc;
      c.save();
      c.strokeStyle = "#0b111c";
      c.lineWidth = Math.max(1.0, 1.3 * sc);
      c.fillStyle = cCol;
      c.beginPath();
      c.moveTo(cxT, cyT - 4 * sc);
      c.lineTo(cxT + 3.6 * sc, cyT);
      c.lineTo(cxT, cyT + 4 * sc);
      c.lineTo(cxT - 3.6 * sc, cyT);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = "#fef9c3";
      c.beginPath();
      c.arc(cxT, cyT, 1.1 * sc, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // 3e. Held per-hero upgraded weapon silhouette (scales with reach & Forge level!)
    drawHeroHeldWeapon(c, g, vg, hero, sc, slashing, aimingBlink, t);
    c.restore();
    if (Math.abs(fb) < 0.34) {
      c.save();
      c.strokeStyle = "rgba(254,249,195,0.85)";
      c.lineWidth = Math.max(1.5, 2 * sc);
      c.beginPath();
      c.moveTo(baseX, baseY - targetH * 0.44);
      c.lineTo(baseX, baseY + targetH * 0.24);
      c.stroke();
      c.restore();
    }

    // 4. Subtle hand-blade glint on swing (full directional crescent renders in world space)
    if (slashing) {
      drawGlowOn(c, baseX + dir * 20 * sc, baseY - 6 * sc, 16 * sc, heroColor, 0.55);
      drawDiscOn(c, baseX + dir * 22 * sc, baseY - 6 * sc, 4 * sc, "#fef9c3", 0.88);
    }

    // 5. Crisp boot stride sparks when moving with upgraded boots or Blink unlocked
    if (moving && !isAirborne && (vg.bootsRar >= 1 || vg.bootsUpg >= 1)) {
      const bCol = RARITY_COLORS[vg.bootsRar] || "#38bdf8";
      const spX = baseX - dir * (14 + ((Math.floor(t * 14) % 3) * 5)) * sc;
      const spY = syGround - 2 * sc;
      drawDiscOn(c, spX, spY, 2.2 * sc, bCol, 0.72 * altScale);
    }
  }

  function renderInvPreview() {
    if (!pCtx) return;
    const hero = HEROES[engine.state.heroIdx] || HEROES[0];
    const heroColor = hero.color || "#38bdf8";
    const vg = getHeroVisualGrowth(engine.state);
    pCtx.fillStyle = "#060a16";
    pCtx.fillRect(0, 0, previewCanvas.width, previewCanvas.height);
    const arm = engine.state.equipped[SLOT_ARMOR];
    const rarColor = RARITY_COLORS[(arm && arm.rarity) || 0];
    drawGlowOn(pCtx, previewCanvas.width * 0.5, previewCanvas.height * 0.56, 82, heroColor, 0.32);
    // Live swing reach "Boundary of Growth" arc preview on armory pedestal
    if (vg.reachScale > 1.03 || vg.sidearmRar >= 1 || vg.sidearmUpg >= 1) {
      const baseR = 46;
      const growR = Math.min(82, baseR * vg.reachScale);
      pCtx.save();
      pCtx.strokeStyle = "#cbd5e1";
      pCtx.setLineDash([3, 4]);
      pCtx.lineWidth = 1.2;
      pCtx.globalAlpha = 0.34;
      pCtx.beginPath();
      pCtx.arc(previewCanvas.width * 0.5, previewCanvas.height * 0.54, baseR, -0.95, 0.85);
      pCtx.stroke();
      pCtx.setLineDash([]);
      pCtx.strokeStyle = vg.edgeColor;
      pCtx.lineWidth = 2.4;
      pCtx.globalAlpha = 0.72;
      pCtx.beginPath();
      pCtx.arc(previewCanvas.width * 0.5, previewCanvas.height * 0.54, growR, -0.98, 0.88);
      pCtx.stroke();
      pCtx.restore();
    }
    // Lit armory pedestal ellipse tinted by active hero (+ armor rarity outer ring)
    pCtx.strokeStyle = heroColor;
    pCtx.lineWidth = 2.5;
    pCtx.beginPath(); pCtx.ellipse(previewCanvas.width * 0.5, previewCanvas.height * 0.84, 56, 13, 0, 0, Math.PI * 2); pCtx.stroke();
    if (arm && arm.rarity > 0) {
      pCtx.strokeStyle = rarColor;
      pCtx.lineWidth = 1.5;
      pCtx.beginPath(); pCtx.ellipse(previewCanvas.width * 0.5, previewCanvas.height * 0.84, 62, 16, 0, 0, Math.PI * 2); pCtx.stroke();
    }
    renderHeroRig(pCtx, engine.state, previewCanvas.width * 0.5, previewCanvas.height * 0.54, 1.32, 1, 0, false, false, true, previewCanvas.height * 0.84, 0, 1);
  }

  function syncTitleDom() {
    const g = engine.state;
    const hd = HEROES[g.heroIdx];
    const season = getSeasonInfo();
    const prog = g.progression;
    const stageInfo = COMPLEXITY_STAGES[Math.min(COMPLEXITY_STAGES.length - 1, Math.max(0, g.complexityTier || 0))];
    titleHeroImg.src = sprites.getUrl(hd.spriteKey);
    if (titleHeroGlow) titleHeroGlow.className = "bb-hero-glow bb-hero-glow-" + String(g.heroIdx % 4);
    titleHeroName.textContent = hd.name;
    titleHeroName.className = `bb-hero-name bb-txt-rar-${g.heroIdx === 0 ? 1 : (g.heroIdx === 3 ? 3 : (g.heroIdx === 2 ? 2 : 0))}`;
    titleHeroStats.textContent = `HP ${hd.hp}  |  SPD ${hd.speed}  |  ARMOR ${hd.armor}`;
    if (titleHeroKit) titleHeroKit.textContent = hd.kitSummary || "";
    if (titleHeroTrait) {
      const tGlyph = hd.traitIcon === "dagger" ? "🗡" : (hd.traitIcon === "shield" ? "🛡" : (hd.traitIcon === "bolt" ? "⚡" : "✨"));
      titleHeroTrait.textContent = tGlyph + " " + (hd.traitName || "") + ": " + (hd.traitDesc || "");
    }
    if (titleSeasonBadge) {
      const ul = engine.getEffectiveUnlockLevel();
      const curMs = getMilestoneForLevel(ul);
      const nextMs = getNextMilestone(ul);
      if (g.deckMode === "eternal") {
        const ed = prog.eternalDecks[prog.activeEternalIdx] || prog.eternalDecks[0];
        titleSeasonBadge.textContent = `ETERNAL VAULT  |  ${ed ? ed.name.toUpperCase() : "DECK"}  |  ${prog.eternalUnlocked.length}/18 UNLOCKED`;
      } else if (nextMs && ul < 9) {
        titleSeasonBadge.textContent = `RANK ${ul}/9 ${curMs.shortName}  |  BEAT F${nextMs.bossFloor} BOSS → ${nextMs.name.toUpperCase()}`;
      } else {
        const need = gritNeededForDeck(prog.seasonDeck.length);
        titleSeasonBadge.textContent = `${season.seasonId} ${season.name} (${season.daysRemaining}d)  |  ${prog.seasonDeck.length}/9  |  GRIT ${prog.seasonGrit || 0}/${need}`;
      }
    }
    if (titleProgStrip) renderProgStrip(titleProgStrip, engine.getEffectiveUnlockLevel());
    if (btnTitleDeck) {
      const deckLocked = g.deckMode === "season" && !engine.hasMechanic("deck");
      btnTitleDeck.textContent = deckLocked ? "DECK [LOCKED: BEAT F4 BOSS]" : "DECKS & SEASONS [D]";
      btnTitleDeck.classList.toggle("bb-menu-locked", deckLocked);
    }
    if (btnCycleMode) {
      btnCycleMode.textContent = g.deckMode === "eternal" ? "< Mode: ETERNAL VAULT >" : `< Mode: SEASON ${season.seasonId} >`;
    }
    if (titleHeroTrait) {
      const tOk = engine.hasHeroTrait();
      titleHeroTrait.textContent = tOk
        ? `${hd.traitName}: ${hd.traitDesc}`
        : `${hd.traitName} [BASE STATS — BEAT F1 BOSS TO UNLOCK]`;
    }
    syncWeeklyResetLabels();
    syncPlayerProfileButton();
    btnCycleHero.textContent = `< Hero: ${hd.name} >`;
    btnCycleDanger.textContent = `< Danger D${g.danger} (HP ${Math.round(DANGER_HP[g.danger] * 100)}%) >`;
    const titleButtons = getTitleButtons();
    if (g.menuSel < 0 || g.menuSel >= titleButtons.length) g.menuSel = 0;
    titleButtons.forEach((b, i) => b.classList.toggle("bb-sel", i === g.menuSel));
    ensureVisible(titleButtons[g.menuSel]);
    if (titleHint) {
      const rem = Math.max(0, Math.ceil(AUTO_DEMO_IDLE_SEC - (g.titleIdleT || 0)));
      const padTag = padDirectConnected ? "PAD OK" : "PAD";
      titleHint.textContent = `${padTag} | D-Pad/Stick: Move | A: Select | L/R: Cycle | Demo ${rem}s`;
    }
  }

  function syncInventoryDom() {
    const g = engine.state;
    const st = engine.getDerivedStats();
    const hero = HEROES[g.heroIdx] || HEROES[0];
    invTitle.textContent = `GEAR & STATS  |  ${g.gold}G  |  ${hero.name}`;
    clearEl(invStatsGrid);
    const slashDmgVal = Math.round(engine.getSlashDmg());
    const swingRateVal = (1 / Math.max(0.08, engine.getSlashCooldown())).toFixed(1);
    const slashReachVal = engine.getSlashReach();
    const pillars = [
      { cls: "bb-pillar-0", ico: "⚡", lbl: "EXECUTE", val: `${st.execDmg} HP KILL`, sub: `${st.execMult}x Blink · L${st.blinkLvl}`, pct: Math.min(100, Math.round(st.execDmg / 3)) },
      { cls: "bb-pillar-1", ico: "❤", lbl: "TOUGHNESS", val: `${st.ehp} EHP`, sub: `${st.hp}/${st.maxHp} HP · ${st.drPct}% DR`, pct: Math.min(100, Math.round(st.ehp / 3)) },
      { cls: "bb-pillar-2", ico: "💨", lbl: "AGILITY", val: `${st.blinkCd}s · ${st.blinkMaxCharges} CHG`, sub: `RNG ${st.blinkRange}px · SPD ${st.speed}`, pct: Math.min(100, Math.round(100 - st.blinkCd * 32)) },
      { cls: "bb-pillar-3", ico: "⚔", lbl: "BLADE", val: `${slashDmgVal} DMG · ${swingRateVal}/s`, sub: `REACH ${slashReachVal}px · CRIT ${st.critPct}%`, pct: Math.min(100, Math.round(slashDmgVal * 1.4)) },
    ];
    for (const pl of pillars) {
      invStatsGrid.appendChild(el("div", { className: "bb-pillar-card " + pl.cls }, [
        el("div", { className: "bb-pillar-head" }, [
          el("span", { textContent: pl.ico + " " + pl.lbl }),
          el("span", { textContent: st.roomShield > 0 && pl.lbl === "TOUGHNESS" ? `+${st.roomShield} SHD` : "" }),
        ]),
        el("div", { className: "bb-pillar-val", textContent: pl.val }),
        makeMeterCanvas(pl.pct),
        el("div", { className: "bb-pillar-sub", textContent: pl.sub }),
      ]));
    }
    if (invTraitBar) {
      const tGlyph = hero.traitIcon === "dagger" ? "🗡" : (hero.traitIcon === "shield" ? "🛡" : (hero.traitIcon === "bolt" ? "⚡" : "✨"));
      invTraitBar.textContent = tGlyph + " " + hero.name.toUpperCase() + " TRAIT — " + (hero.traitName || "") + ": " + (hero.traitDesc || "");
    }
    if (invGlossaryBar && STAT_GLOSSARY) {
      clearEl(invGlossaryBar);
      Object.keys(STAT_GLOSSARY).forEach((kw) => {
        const chip = el("button", {
          type: "button",
          className: "bb-kw-chip" + (selectedGlossaryKey === kw ? " bb-kw-active" : ""),
          textContent: kw,
        });
        chip.addEventListener("click", () => {
          selectedGlossaryKey = kw;
          syncInventoryDom();
        });
        invGlossaryBar.appendChild(chip);
      });
    }
    if (invExplainer && STAT_GLOSSARY) {
      invExplainer.textContent = selectedGlossaryKey + ": " + (STAT_GLOSSARY[selectedGlossaryKey] || "");
    }

    clearEl(invEquippedList);
    for (let s = 0; s < 4; s += 1) {
      const it = g.equipped[s];
      const rar = it ? it.rarity : 0;
      const nm = it ? `${SLOT_NAMES[s]}: ${it.name}${it.upgradeLvl > 0 ? ` +${it.upgradeLvl}` : ""}` : `${SLOT_NAMES[s]}: - empty -`;
      const chips = gearRoleChips(it).map(([lbl, cls]) => el("span", { className: "bb-role-chip " + cls, textContent: lbl }));
      invEquippedList.appendChild(el("div", { className: `bb-eq-card bb-rar-${rar}` }, [
        el("div", { className: `bb-eq-name bb-txt-rar-${rar}`, textContent: nm }),
        el("div", { className: "bb-eq-sub" }, [
          el("span", { textContent: it ? `${RARITY_NAMES[rar]} · ${formatGearSummary(it)}` : "" }),
          el("span", { className: "bb-role-chips" }, chips),
        ]),
      ]));
    }

    invBagHeader.textContent = `BACKPACK (${g.bag.length}/${BAG_SIZE})`;
    if (btnInvTabBag) btnInvTabBag.textContent = `BACKPACK (${g.bag.length}/${BAG_SIZE})`;
    const invGridEl = inventoryOverlay ? inventoryOverlay.querySelector(".bb-inv-grid") : null;
    if (invGridEl) {
      invGridEl.classList.toggle("bb-inv-tab-hero", uiFocus.invMobileTab !== "bag");
      invGridEl.classList.toggle("bb-inv-tab-bag", uiFocus.invMobileTab === "bag");
    }
    setMobileTab(uiFocus.invMobileTab === "bag" ? btnInvTabBag : btnInvTabHero, [btnInvTabHero, btnInvTabBag]);
    clearEl(invBagList);
    for (let i = 0; i < BAG_SIZE; i += 1) {
      if (i < g.bag.length) {
        const it = g.bag[i], eq = g.equipped[it.slot];
        const delta = it.score - (eq ? eq.score : 0);
        const sel = i === g.invSel;
        const diffParts = engine.formatGearDiffParts ? engine.formatGearDiffParts(it, eq) : [];
        const diffTxt = diffParts.length ? diffParts.slice(0, 3).join(" · ") : formatGearSummary(it);
        const eqBtn = el("button", { type: "button", className: "bb-bag-equip-btn", textContent: "EQUIP", "aria-label": `Equip ${it.name}` });
        eqBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          audio.unlock();
          g.invSel = i;
          engine.equipBagItem(i);
          syncInventoryDom();
        });
        const row = el("div", {
          className: `bb-bag-row bb-rar-${it.rarity}${sel ? " bb-bag-sel" : ""}`,
          role: "button",
          tabIndex: 0,
          "aria-label": `Select ${it.name} in backpack slot ${i + 1}`,
        }, [
          el("div", {}, [
            el("span", { className: `bb-txt-rar-${it.rarity}`, textContent: `[${SLOT_NAMES[it.slot]}] ${it.name}` }),
            el("span", { className: "bb-bag-diff", textContent: diffTxt }),
          ]),
          el("div", { className: "bb-bag-right" }, [
            el("span", { className: delta > 0 ? "bb-c-green" : (delta < 0 ? "bb-c-red" : "bb-c-muted"), textContent: `${delta >= 0 ? "+" : ""}${delta}` }),
            eqBtn,
          ]),
        ]);
        row.addEventListener("click", () => { if (g.invSel === i) engine.equipBagItem(i); else g.invSel = i; syncInventoryDom(); });
        invBagList.appendChild(row);
        if (sel) ensureVisible(row);
      } else invBagList.appendChild(el("div", { className: "bb-bag-row bb-bag-empty", textContent: "- empty -" }));
    }
    if (btnInvClose) btnInvClose.classList.toggle("bb-sel", g.bag.length === 0);
    renderInvPreview();
  }

  function syncForgeDom() {
    const g = engine.state;
    forgeHeader.textContent = `FORGE ANVIL  |  ${g.gold} GOLD  |  UPGRADE GEAR (+1..+5)`;
    clearEl(forgeCards);
    for (let i = 0; i < 4; i += 1) {
      const it = g.equipped[i];
      const rar = it ? it.rarity : 0;
      const sel = i === g.forgeSel;
      const cost = engine.forgeCostFor(it);
      const pv = engine.previewForgeUpgrade ? engine.previewForgeUpgrade(i) : null;
      const gainText = pv && !pv.maxed && pv.gains.length ? ("NEXT: " + pv.gains.slice(0, 3).join(" · ")) : (pv && pv.maxed ? "MAXED OUT" : "");
      const [icCol, icRow] = rigIconCoordsForSlot(i, it);
      const card = el("button", {
        type: "button",
        className: `bb-shop-card bb-rar-${rar}${sel ? " bb-shop-sel" : ""}`,
        "aria-label": `Upgrade ${SLOT_NAMES[i]}`,
      }, [
        el("div", { className: "bb-shop-icon" }, [makeRigIconCanvas(icCol, icRow)]),
        el("div", { className: "bb-shop-name", textContent: it ? `${it.name} +${it.upgradeLvl}` : SLOT_NAMES[i] }),
        el("div", { className: `bb-shop-sub bb-txt-rar-${rar}`, textContent: `${SLOT_NAMES[i]}  |  PWR ${it ? it.score : 0}` }),
        el("div", { className: "bb-shop-delta bb-c-cyan", textContent: formatGearSummary(it) }),
        el("div", { className: "bb-forge-gains", textContent: gainText }),
        el("div", { className: "bb-shop-price", textContent: cost > 0 ? `FORGE  ${cost}G` : "MAXED (+5)" }),
      ]);
      card.addEventListener("click", () => { g.forgeSel = i; engine.forgeUpgradeEquipped(i); syncForgeDom(); });
      forgeCards.appendChild(card);
      if (sel) ensureVisible(card);
    }
    if (btnForgeClose) {
      btnForgeClose.classList.toggle("bb-shop-sel", g.forgeSel === 4);
      if (g.forgeSel === 4) ensureVisible(btnForgeClose);
    }
  }

  function syncShopDom() {
    const g = engine.state;
    shopHeader.textContent = `MERCHANT  |  FLOOR ${g.floorNum} STOCK  |  ${g.gold} GOLD`;
    clearEl(shopCards);
    g.shop.forEach((sl, i) => {
      const sel = i === g.menuSel, rar = sl.kind === 1 ? 1 : sl.gear.rarity;
      const iconWrap = el("div", { className: "bb-shop-icon" });
      if (sl.kind === 1) {
        iconWrap.appendChild(makeRigIconCanvas(0, 6));
      } else {
        const [icCol, icRow] = rigIconCoordsForSlot(sl.gear.slot, sl.gear);
        iconWrap.appendChild(makeRigIconCanvas(icCol, icRow));
      }
      let roleLine = "HEAL +55 HP";
      let deltaLine = "INSTANT RESTORE";
      let deltaCls = "bb-c-green";
      if (sl.kind === 0) {
        const it = sl.gear;
        const eq = g.equipped[it.slot];
        const delta = it.score - (eq ? eq.score : 0);
        const diffParts = engine.formatGearDiffParts ? engine.formatGearDiffParts(it, eq) : [];
        roleLine = formatGearSummary(it);
        deltaLine = diffParts.length
          ? (`VS EQ: ${diffParts.slice(0, 3).join(" · ")}`)
          : (`PWR ${it.score} (${delta >= 0 ? "+" : ""}${delta} VS EQ)`);
        deltaCls = delta > 0 ? "bb-c-green" : (delta < 0 ? "bb-c-red" : "bb-c-cyan");
      }
      const card = el("button", {
        type: "button",
        className: `bb-shop-card bb-rar-${rar}${sel ? " bb-shop-sel" : ""}${sl.sold ? " bb-shop-sold" : ""}`,
        "aria-label": sl.sold ? `${sl.label} Sold` : `Buy ${sl.label} for ${sl.price} Gold`,
      }, [
        iconWrap,
        el("div", { className: "bb-shop-name", textContent: sl.label }),
        el("div", { className: `bb-shop-sub ${sl.kind === 1 ? "bb-c-green" : `bb-txt-rar-${rar}`}`, textContent: roleLine }),
        el("div", { className: `bb-shop-delta ${deltaCls}`, textContent: deltaLine }),
        el("div", { className: `bb-shop-price${sl.sold ? " bb-c-muted" : ""}`, textContent: sl.sold ? "SOLD" : `BUY  ${sl.price}G` }),
      ]);
      card.addEventListener("click", () => { if (!sl.sold) { g.menuSel = i; engine.buyShopSlot(i); syncShopDom(); } });
      shopCards.appendChild(card);
      if (sel) ensureVisible(card);
    });
    btnShopClose.classList.toggle("bb-shop-sel", g.menuSel === 4);
    if (g.menuSel === 4) ensureVisible(btnShopClose);
  }

  function closeTechTree() {
    const g = engine.state;
    engine.setPhase("playing");
    if (g.bossDefeatedFloor && g.floorNum < MAX_FLOORS) {
      engine.setBanner(`BOSS SLAIN! ENTER CENTER PORTAL -> FLOOR ${g.floorNum + 1}`, 4.5);
    }
    syncPhaseOverlays();
  }

  function syncTechDom() {
    const g = engine.state;
    const ownedCount = g.techs.reduce((a, b) => a + (b ? 1 : 0), 0);
    const activeBr = Math.max(0, Math.min(2, Math.floor((g.techSel < 12 ? g.techSel : uiFocus.techLastNode) / 4)));
    techHeader.textContent = `SKILLS  |  ${g.skillPts} PT${g.skillPts === 1 ? "" : "S"}  |  ${ownedCount}/12 UNLOCKED`;
    if (techHybridBar && HYBRID_COMBOS) {
      clearEl(techHybridBar);
      HYBRID_COMBOS.forEach((hc, idx) => {
        const bA = engine.getBranchCount(hc.branches[0]);
        const bB = engine.getBranchCount(hc.branches[1]);
        const active = engine.hasHybridCombo(idx);
        const ico = hc.icon === "wings" ? "⌃" : (hc.icon === "meteor" ? "☄" : "🛡");
        techHybridBar.appendChild(el("div", {
          className: "bb-hybrid-chip" + (active ? " bb-hybrid-on" : ""),
          title: hc.desc,
        }, [
          el("span", { className: "bb-hybrid-name", textContent: ico + " " + hc.name }),
          el("span", { className: "bb-hybrid-state", textContent: active ? "ACTIVE!" : `${Math.min(2, bA)}/2 + ${Math.min(2, bB)}/2` }),
        ]));
      });
    }
    techGrid.className = `bb-tech-grid bb-tech-branch-${activeBr}`;
    const techTabs = [btnTechTab0, btnTechTab1, btnTechTab2];
    for (let br = 0; br < 3; br += 1) {
      if (techTabs[br]) {
        const brOwned = engine.getBranchCount(br);
        techTabs[br].textContent = `${BRANCH_NAMES[br]} (${brOwned}/4)`;
      }
    }
    setMobileTab(techTabs[activeBr], techTabs);
    clearEl(techGrid);
    for (let br = 0; br < 3; br += 1) {
      const brOwned = engine.getBranchCount(br);
      const col = el("div", { className: `bb-tech-col bb-tech-col-${br}` }, [
        el("h3", { className: `bb-tech-col-title ${br === 0 ? "bb-c-cyan" : (br === 1 ? "bb-txt-rar-3" : "bb-c-green")}`, textContent: BRANCH_NAMES[br] }),
      ]);
      for (let tier = 0; tier < 4; tier += 1) {
        if (tier > 0) {
          const linkOn = Boolean(g.techs[br * 4 + tier - 1] || (tier === 1 && ownedCount >= 1) || (tier === 2 && (brOwned >= 2 || ownedCount >= 3)));
          col.appendChild(el("div", { className: `bb-tech-link${linkOn ? " bb-tech-link-on" : ""}` }));
        }
        const id = br * 4 + tier;
        const tk = TECHS[id];
        const owned = Boolean(g.techs[id]);
        const avail = engine.canUnlockTech(id);
        const sel = g.techSel === id;
        let statusTxt = "NEED PT";
        if (owned) statusTxt = "OWNED";
        else if (avail) statusTxt = "UNLOCK";
        else if (tier === 1 && ownedCount < 1) statusTxt = "ANY 1 SKILL";
        else if (tier === 2 && brOwned < 2 && ownedCount < 3) statusTxt = "2 IN BR / 3 ALL";
        else if (tier === 3 && brOwned < 3) statusTxt = "3 IN BRANCH";
        const ic = SKILL_ICON_META[tk.iconKey] || { glyph: "✦", cls: "bb-skill-ico" };
        const node = el("button", {
          type: "button",
          className: `bb-tech-node${owned ? ` bb-tech-owned bb-tech-owned-${br}` : (avail ? " bb-tech-avail" : "")}${sel ? " bb-tech-sel" : ""}`,
          "aria-label": `${tk.name}: ${statusTxt}`,
        }, [
          el("div", { className: "bb-tech-node-row" }, [
            el("span", { className: ic.cls, textContent: ic.glyph }),
            el("div", {}, [
              el("div", { className: "bb-tech-node-top" }, [
                el("span", { textContent: `T${tier + 1} ${tk.name}` }),
                el("span", { className: owned ? "bb-c-green" : (avail ? "bb-txt-rar-3" : "bb-c-muted"), textContent: statusTxt }),
              ]),
              el("div", { className: "bb-tech-node-line", textContent: tk.plainDesc || tk.line1 }),
              el("div", { className: "bb-tech-node-line", textContent: tk.line1 + " · " + tk.line2 }),
            ]),
          ]),
        ]);
        node.addEventListener("click", () => {
          g.techSel = id;
          if (avail) {
            engine.unlockTech(id);
            coachState.spentSkill = true;
            saveCoach();
          }
          syncTechDom();
        });
        col.appendChild(node);
        if (sel) ensureVisible(node);
      }
      techGrid.appendChild(col);
    }
    if (btnTechRespec) {
      const rCost = engine.getRespecCost();
      btnTechRespec.textContent = rCost === 0 ? "RESET SKILLS (FREE)" : `RESET SKILLS (${rCost}G)`;
      btnTechRespec.classList.toggle("bb-shop-sel", g.techSel === 13);
      btnTechRespec.disabled = ownedCount === 0;
    }
    if (btnTechClose) {
      btnTechClose.classList.toggle("bb-shop-sel", g.techSel === 12);
      if (g.techSel === 12) ensureVisible(btnTechClose);
    }
    const st = engine.getDerivedStats();
    const previewId = g.techSel < 12 && !g.techs[g.techSel] ? g.techSel : -1;
    clearEl(techMetrics);
    if (previewId >= 0) {
      const pv = engine.previewTechStats(previewId);
      const deltas = [];
      if (pv.after.execDmg > pv.before.execDmg) deltas.push(`EXEC ${pv.before.execDmg} → ${pv.after.execDmg}`);
      if (pv.after.blinkRange > pv.before.blinkRange) deltas.push(`RNG ${pv.before.blinkRange} → ${pv.after.blinkRange}px`);
      if (pv.after.ehp > pv.before.ehp) deltas.push(`EHP ${pv.before.ehp} → ${pv.after.ehp}`);
      if (pv.after.blinkMaxCharges > pv.before.blinkMaxCharges) deltas.push(`CHG ${pv.before.blinkMaxCharges} → ${pv.after.blinkMaxCharges}`);
      if (pv.after.blinkCd < pv.before.blinkCd) deltas.push(`CD ${pv.before.blinkCd} → ${pv.after.blinkCd}s`);
      if (pv.after.sidearmDps > pv.before.sidearmDps) deltas.push(`DPS ${pv.before.sidearmDps} → ${pv.after.sidearmDps}`);
      if (pv.after.glidePct > pv.before.glidePct) deltas.push(`GLIDE ${pv.before.glidePct} → ${pv.after.glidePct}%`);
      if (pv.after.hybridCombos.length > pv.before.hybridCombos.length) deltas.push(`COMBO: ${pv.after.hybridCombos[pv.after.hybridCombos.length - 1]}`);
      techMetrics.appendChild(el("span", { textContent: "PREVIEW " + TECHS[previewId].name + ": " }));
      techMetrics.appendChild(el("span", {
        className: "bb-preview-delta",
        textContent: deltas.length > 0 ? deltas.join("  |  ") : TECHS[previewId].plainDesc,
      }));
    } else {
      techMetrics.textContent =
        `EXEC ${st.execDmg}  |  EHP ${st.ehp}  |  DPS ${st.sidearmDps}  |  RNG ${st.blinkRange}px  |  CD ${st.blinkCd}s  |  FLOW ${st.flowStacks}/${st.flowMax}`;
    }
  }

  function loadSavedDecks() {
    apiFetch("./api/decks").then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!d || !Array.isArray(d.decks)) return;
      for (const sd of d.decks) {
        const m = /^custom-([1-4])$/.exec(sd.id || "");
        if (m && Array.isArray(sd.cardIds) && sd.cardIds.length === 9) {
          const idx = 3 + parseInt(m[1], 10);
          engine.state.savedPresets[idx] = { id: sd.id, name: sd.name, heroId: sd.heroId, cardIds: sd.cardIds.slice(0, 9), isCustom: true };
        }
      }
      if (engine.state.phase === "deck") syncDeckDom();
    }).catch(() => {});
  }

  function saveCurrentDeckToServer() {
    const g = engine.state;
    const customSlot = g.activePresetIdx >= 4 ? g.activePresetIdx - 4 : 0;
    const pr = engine.saveCustomPreset(customSlot, `Custom ${customSlot + 1} (${HEROES[g.heroIdx].name})`);
    apiFetch("./api/decks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: pr.id, name: pr.name, heroId: pr.heroId, cardIds: pr.cardIds }),
    }).catch(() => {});
    engine.setBanner(`SAVED PRESET: ${pr.name}`, 1.8);
    syncDeckDom();
  }

  function syncDeckDom() {
    const g = engine.state;
    const prog = g.progression;
    const season = getSeasonInfo();
    const isSeason = g.deckMode === "season";
    if (btnDeckModeSeason) btnDeckModeSeason.classList.toggle("bb-preset-active", isSeason);
    if (btnDeckModeEternal) btnDeckModeEternal.classList.toggle("bb-preset-active", !isSeason);
    if (btnDeckPromote) btnDeckPromote.classList.toggle("hidden", !isSeason || prog.seasonDeck.length === 0);
    syncWeeklyResetLabels();

    clearEl(deckPresetTabs);
    if (isSeason) {
      deckHeader.textContent = `SEASON ${season.seasonId}: ${season.name} (${season.daysRemaining}d LEFT)`;
      const hSize = handSizeForDeck(prog.seasonDeck);
      const need = gritNeededForDeck(prog.seasonDeck.length);
      const nextAt = prog.seasonDeck.length < 1 ? 1 : (prog.seasonDeck.length < 4 ? 4 : (prog.seasonDeck.length < 7 ? 7 : 9));
      deckSynergyBar.textContent = prog.seasonDeck.length === 0
        ? `SEASON 0/9  |  GRIT ${prog.seasonGrit || 0}/${need} (OR BEAT BOSS)`
        : `SEASON ${prog.seasonDeck.length}/9  |  HAND ${hSize}  |  NEXT AT ${nextAt}  |  GRIT ${prog.seasonGrit || 0}/${need} (OR BEAT BOSS)`;
      if (deckCollectionHeader) {
        deckCollectionHeader.textContent = `SEASON POOL (${prog.seasonPool.length}/18) — PLAY ROUNDS TO DRAFT MORE`;
      }
      const histChip = el("button", {
        type: "button",
        className: "bb-preset-tab",
        textContent: `RUNS: ${prog.seasonRuns}`,
      });
      deckPresetTabs.appendChild(histChip);
    } else {
      const ed = prog.eternalDecks[prog.activeEternalIdx] || prog.eternalDecks[0];
      deckHeader.textContent = `ETERNAL VAULT  |  ${ed ? ed.name.toUpperCase() : "DECK"}`;
      prog.eternalDecks.forEach((pd, idx) => {
        const tab = el("button", {
          type: "button",
          className: `bb-preset-tab${idx === prog.activeEternalIdx ? " bb-preset-active" : ""}`,
          "aria-label": `Select eternal deck ${pd.name}`,
          textContent: `E${idx + 1}`,
        });
        tab.addEventListener("click", () => { engine.selectEternalDeck(idx); syncDeckDom(); });
        deckPresetTabs.appendChild(tab);
      });
      const tagCounts = [0, 0, 0, 0, 0, 0];
      for (const cid of g.activeDeck) if (CARDS[cid]) tagCounts[CARDS[cid].tag] += 1;
      const synList = [];
      for (let tg = 0; tg < 6; tg += 1) if (tagCounts[tg] >= 2) synList.push(`${FUSIONS[tg].name} (${tagCounts[tg]}x)`);
      if (synList.length === 0) synList.push("TRINITY SYNTHESIS");
      deckSynergyBar.textContent = `ETERNAL FUSIONS: ${synList.slice(0, 3).join("  |  ")}`;
      if (deckCollectionHeader) {
        deckCollectionHeader.textContent = `ETERNAL UNLOCKED (${prog.eternalUnlocked.length}/18) — SAVED ACROSS SEASONS`;
      }
    }

    clearEl(deckSlots);
    const displayDeck = isSeason ? prog.seasonDeck : g.activeDeck;
    const unlockedList = isSeason ? prog.seasonPool : prog.eternalUnlocked;
    if (uiFocus.deckZone === "slots") uiFocus.deckMobileTab = "slots";
    else if (uiFocus.deckZone === "pool") uiFocus.deckMobileTab = "pool";
    if (btnDeckTabSlots) btnDeckTabSlots.textContent = `MY DECK (${displayDeck.length}/9)`;
    if (btnDeckTabPool) btnDeckTabPool.textContent = `CARD POOL (${unlockedList.length}/18)`;
    setMobileTab(uiFocus.deckMobileTab === "pool" ? btnDeckTabPool : btnDeckTabSlots, [btnDeckTabSlots, btnDeckTabPool]);
    const deckGridEl = deckOverlay ? deckOverlay.querySelector(".bb-deck-grid") : null;
    if (deckGridEl) {
      deckGridEl.classList.toggle("bb-mtab-slots", uiFocus.deckMobileTab !== "pool");
      deckGridEl.classList.toggle("bb-mtab-pool", uiFocus.deckMobileTab === "pool");
    }
    const deckLeftPanel = deckOverlay ? deckOverlay.querySelector(".bb-deck-left") : null;
    const deckRightPanel = deckOverlay ? deckOverlay.querySelector(".bb-deck-right") : null;
    if (deckLeftPanel) deckLeftPanel.classList.toggle("bb-panel-focused", uiFocus.deckZone === "slots");
    if (deckRightPanel) deckRightPanel.classList.toggle("bb-panel-focused", uiFocus.deckZone === "pool");
    let focusTargetEl = null;
    for (let slotIdx = 0; slotIdx < 9; slotIdx += 1) {
      const isSlotFocused = uiFocus.deckZone === "slots" && slotIdx === g.deckSel;
      const isSlotTarget = uiFocus.deckZone === "pool" && slotIdx === g.deckSel;
      if (slotIdx < displayDeck.length) {
        const cid = displayDeck[slotIdx];
        const cd = CARDS[cid] || CARDS[0];
        const tile = el("button", {
          type: "button",
          className: `bb-card-tile bb-card-type-${cd.type}${isSlotFocused ? " bb-card-sel" : (isSlotTarget ? " bb-card-target" : "")}`,
          "aria-label": `Deck slot ${slotIdx + 1}: ${cd.name}`,
        }, [
          el("div", { className: "bb-card-tag", textContent: `${CARD_TYPE_NAMES[cd.type]} | ${TAG_NAMES[cd.tag]}` }),
          makeCardArtCanvas(cd.iconCol, cd.iconRow, 64),
          el("div", { className: "bb-card-name", textContent: cd.name }),
          el("div", { className: "bb-card-desc", textContent: cd.shortDesc }),
        ]);
        tile.addEventListener("click", () => { uiFocus.deckZone = "slots"; g.deckSel = slotIdx; syncDeckDom(); });
        deckSlots.appendChild(tile);
        if (isSlotFocused) focusTargetEl = tile;
      } else {
        const emptySlot = el("div", { className: `bb-card-tile bb-card-empty-slot${isSlotFocused ? " bb-card-sel" : (isSlotTarget ? " bb-card-target" : "")}` }, [
          el("div", { className: "bb-card-tag", textContent: `SLOT ${slotIdx + 1}` }),
          el("div", { className: "bb-card-name", textContent: isSeason ? "DRAFT NEXT" : "EMPTY" }),
        ]);
        deckSlots.appendChild(emptySlot);
        if (isSlotFocused) focusTargetEl = emptySlot;
      }
    }

    clearEl(deckCollection);
    CARDS.forEach((cd, cid) => {
      const unlocked = unlockedList.indexOf(cid) >= 0;
      const isPoolFocused = uiFocus.deckZone === "pool" && cid === g.collectionSel;
      const tile = el("button", {
        type: "button",
        className: `bb-card-tile bb-card-type-${cd.type}${isPoolFocused ? " bb-card-sel" : ""}${unlocked ? "" : " bb-card-locked"}`,
        "aria-label": unlocked ? `Equip ${cd.name} into slot ${g.deckSel + 1}` : `${cd.name} locked`,
      }, [
        el("div", { className: "bb-card-tag", textContent: unlocked ? TAG_NAMES[cd.tag] : "LOCKED" }),
        makeCardArtCanvas(cd.iconCol, cd.iconRow, 56),
        el("div", { className: "bb-card-name", textContent: cd.name }),
        el("div", { className: "bb-card-desc", textContent: cd.shortDesc }),
      ]);
      tile.addEventListener("click", () => {
        if (!unlocked) {
          engine.setBanner("DRAFT THIS CARD BY PLAYING ROUNDS!", 1.6);
          return;
        }
        uiFocus.deckZone = "pool";
        g.collectionSel = cid;
        const targetSlot = isSeason ? Math.min(g.deckSel, Math.max(0, prog.seasonDeck.length - 1)) : g.deckSel;
        if (isSeason && prog.seasonDeck.length === 0) {
          engine.setBanner("PLAY A ROUND TO DRAFT YOUR FIRST CARD!", 1.6);
          return;
        }
        engine.setDeckCard(targetSlot, cid);
        g.deckSel = targetSlot;
        syncDeckDom();
      });
      deckCollection.appendChild(tile);
      if (isPoolFocused) focusTargetEl = tile;
    });

    const actions = getDeckActions();
    if (uiFocus.deckActionSel >= actions.length) uiFocus.deckActionSel = Math.max(0, actions.length - 1);
    const allActionBtns = [btnDeckModeSeason, btnDeckModeEternal, btnDeckPromote, btnDeckSave].filter(Boolean);
    for (let i = 0; i < allActionBtns.length; i += 1) allActionBtns[i].classList.remove("bb-sel");
    if (deckPresetTabs) {
      const tabs = deckPresetTabs.querySelectorAll("button.bb-preset-tab");
      for (let i = 0; i < tabs.length; i += 1) tabs[i].classList.remove("bb-sel");
    }
    if (btnDeckClose) {
      btnDeckClose.classList.remove("bb-shop-sel");
      btnDeckClose.textContent = "CLOSE [B] | LB/RB: MODE | X: E1-E4/PROMOTE | Y: SAVE";
    }
    if (uiFocus.deckZone === "actions" && actions.length > 0) {
      const act = actions[uiFocus.deckActionSel];
      if (act.id === "close") act.el.classList.add("bb-shop-sel");
      else act.el.classList.add("bb-sel");
      focusTargetEl = act.el;
    }
    if (focusTargetEl) ensureVisible(focusTargetEl);
  }

  const GRAPH_NODE_DOCS = {
    "move-jump": "Move, jump, and stay airborne. Air attacks and dodging enemy shockwaves both feed your combat loop.",
    "slash-gun": "Your 3-tier charged slash and auto-emitter soften targets and mark enemies EXPOSED.",
    "summon": "Drafted summon cards fight alongside you and apply EXPOSED marks automatically.",
    "expose": "Weakened enemies glow EXPOSED — follow up with Blink for a massive 2.6x execute burst.",
    "blink-exec": "Blink strikes through EXPOSED foes for 2.6x damage, resets cooldown on kills, and sparks FLOW.",
    "flow": "Chaining Blink kills builds FLOW momentum, boosting move speed, attack speed, crit, and objective speed.",
    "qte-parry": "Jump or counter enemy telegraph attacks to earn a free QTE Blink and shatter armor.",
    "trap-auto": "Auto-trap cards drop ambush hazards during combat that stun and EXPOSED-mark enemies.",
    "backstab": "Blinking behind shielded enemies breaks their guard and triggers bonus FLOW momentum.",
    "plunge": "Attacking while falling slams the arena floor, exposing nearby foes for an instant Blink.",
    "room-enter": "Each chamber starts combat, deals 3 cards from your deck, and draws the enemy's counter-card.",
    "deck-draw": "At room start, 3 cards draw automatically to activate weapons, summons, traps, and buffs.",
    "fusion": "Matching card tags or trinities fuse into stronger synergies that supercharge Blink executes.",
    "enemy-card": "Enemies play their own duel card each room, adding hazards or twists to the objective.",
    "objective": "Clear the room goal — survive, eliminate, or hold ground — faster when FLOW is active.",
    "room-clear": "Clearing a room awards gold, skill points, loot drops, and unlocks the chamber exits.",
    "door-exit": "Pick a chamber door after clearing to route toward shrines, shops, forges, or the boss portal.",
    "tech-tree": "Spend skill points across 3 branches (12 upgrades) to reshape Blink and combat power.",
    "shop-forge": "Spend gold to buy gear upgrades, auto-equip better slots, or forge items from +1 to +5.",
    "gear-inv": "Equip weapons, cores, and charms to scale HP, damage, speed, and visible hero gear growth.",
    "boss-portal": "Descend floors F1–F5 to face the Boss and unlock new progression tiers and deck presets.",
    "deck-presets": "Save custom Season and Eternal decks between runs to shape your next climb from Room 1.",
  };
  const GRAPH_TIER_META = [
    ["micro", "MICRO LOOP — Seconds"],
    ["room", "ROOM DUEL LOOP — 30–60s"],
    ["run", "RUN LOOP — 10–15 min"],
    ["meta", "META LOOP — Between Runs"],
  ];
  let selectedGraphNodeId = "blink-exec";

  function getNodeWorstStatus(nodeId, edges) {
    let status = "healthy";
    for (let i = 0; i < (edges || []).length; i += 1) {
      const e = edges[i];
      if (e.from !== nodeId && e.to !== nodeId) continue;
      if (e.status === "dead") return "dead";
      if (e.status === "underused") status = "underused";
    }
    return status;
  }

  function getOrderedGraphNodes(data) {
    const nodes = (data && data.nodes) || [];
    const out = [];
    for (let t = 0; t < GRAPH_TIER_META.length; t += 1) {
      const tier = GRAPH_TIER_META[t][0];
      for (let i = 0; i < nodes.length; i += 1) {
        if (nodes[i].tier === tier) out.push(nodes[i]);
      }
    }
    return out;
  }

  function renderGraphNodeList(data) {
    if (!graphNodeList || !data) return;
    clearEl(graphNodeList);
    const nodes = data.nodes || [];
    const edges = data.edges || [];
    for (let t = 0; t < GRAPH_TIER_META.length; t += 1) {
      const [tier, title] = GRAPH_TIER_META[t];
      const tierNodes = nodes.filter((n) => n.tier === tier);
      if (tierNodes.length === 0) continue;
      const chipWrap = el("div", { className: "bb-graph-node-chips" });
      for (let i = 0; i < tierNodes.length; i += 1) {
        const n = tierNodes[i];
        const st = getNodeWorstStatus(n.id, edges);
        const chip = el("button", {
          type: "button",
          className: `bb-graph-node-chip bb-tier-${tier}${n.id === selectedGraphNodeId ? " bb-graph-node-active" : ""}`,
          "data-node-id": n.id,
        }, [
          el("span", { className: `bb-graph-dot bb-dot-${st}` }),
          el("span", { textContent: n.label }),
        ]);
        chip.addEventListener("click", () => {
          selectGraphNode(n.id);
        });
        chipWrap.appendChild(chip);
      }
      graphNodeList.appendChild(el("div", { className: "bb-graph-tier-group" }, [
        el("div", { className: `bb-graph-tier-hdr bb-tier-${tier}`, textContent: title }),
        chipWrap,
      ]));
    }
  }

  function renderGraphNodeDetail(data) {
    if (!graphNodeDetail || !data) return;
    const nodes = data.nodes || [];
    const edges = data.edges || [];
    const byId = new Map();
    for (let i = 0; i < nodes.length; i += 1) byId.set(nodes[i].id, nodes[i]);
    const node = byId.get(selectedGraphNodeId) || nodes[0];
    if (!node) return;
    selectedGraphNodeId = node.id;
    const st = getNodeWorstStatus(node.id, edges);
    if (graphDetailTier) {
      graphDetailTier.textContent = node.tier.toUpperCase();
      graphDetailTier.className = `bb-graph-tier-pill bb-tier-${node.tier}`;
    }
    if (graphDetailTitle) graphDetailTitle.textContent = node.label;
    if (graphDetailStatus) {
      graphDetailStatus.textContent = st.toUpperCase();
      graphDetailStatus.className = `bb-graph-status-pill bb-status-${st}`;
    }
    if (graphDetailDesc) {
      graphDetailDesc.textContent = GRAPH_NODE_DOCS[node.id] || "Part of the interlocking Blink the End gameplay loop.";
    }
    const buildEdgeChips = (container, list, isIncoming) => {
      if (!container) return;
      clearEl(container);
      if (list.length === 0) {
        container.appendChild(el("span", { className: "bb-graph-links-lbl", textContent: "NONE" }));
        return;
      }
      for (let i = 0; i < list.length; i += 1) {
        const edge = list[i];
        const targetId = isIncoming ? edge.from : edge.to;
        const targetNode = byId.get(targetId);
        const label = `${isIncoming ? "\u2190 " : ""}${targetNode ? targetNode.label : targetId}${edge.label ? ` (${edge.label})` : ""}${isIncoming ? "" : " \u2192"}`;
        const btn = el("button", {
          type: "button",
          className: `bb-graph-edge-chip bb-edge-${edge.status || "healthy"}`,
          "data-node-id": targetId,
          textContent: label,
        });
        btn.addEventListener("click", () => {
          selectGraphNode(targetId);
        });
        container.appendChild(btn);
      }
    };
    buildEdgeChips(graphDetailIn, edges.filter((e) => e.to === node.id), true);
    buildEdgeChips(graphDetailOut, edges.filter((e) => e.from === node.id), false);
  }

  function selectGraphNode(nodeId) {
    if (!lastGraphData) {
      selectedGraphNodeId = nodeId;
      return;
    }
    const found = (lastGraphData.nodes || []).some((n) => n.id === nodeId);
    if (!found) return;
    selectedGraphNodeId = nodeId;
    if (graphNodeList) {
      const chips = graphNodeList.querySelectorAll(".bb-graph-node-chip");
      for (let i = 0; i < chips.length; i += 1) {
        const isAct = chips[i].getAttribute("data-node-id") === nodeId;
        chips[i].classList.toggle("bb-graph-node-active", isAct);
        if (isAct) ensureVisible(chips[i]);
      }
    }
    renderGraphNodeDetail(lastGraphData);
    drawLoopGraphCanvas(lastGraphData);
  }

  function drawLoopGraphCanvas(data) {
    if (!graphCanvas || !data) return;
    const gc = graphCanvas.getContext("2d");
    const gw = graphCanvas.width, gh = graphCanvas.height;
    gc.fillStyle = "#060a16";
    gc.fillRect(0, 0, gw, gh);

    // Tier horizontal bands
    const bands = [
      ["MICRO LOOP (Seconds)", 0.02, 0.36, "rgba(56,189,248,0.06)"],
      ["ROOM DUEL LOOP (30-60s)", 0.38, 0.27, "rgba(249,115,22,0.06)"],
      ["RUN LOOP (10-15m)", 0.67, 0.17, "rgba(52,211,153,0.06)"],
      ["META LOOP (Deck Presets)", 0.85, 0.13, "rgba(250,204,21,0.06)"],
    ];
    gc.font = "800 14px ui-sans-serif, system-ui, sans-serif";
    gc.textAlign = "left";
    gc.textBaseline = "top";
    for (const [lbl, fy, fh, bg] of bands) {
      gc.fillStyle = bg;
      gc.fillRect(14, fy * gh, gw - 28, fh * gh);
      gc.fillStyle = "rgba(148,163,184,0.75)";
      gc.fillText(lbl, 24, fy * gh + 8);
    }

    const byId = new Map();
    for (const n of data.nodes || []) byId.set(n.id, n);
    const activeId = selectedGraphNodeId;
    const connected = new Set();
    if (activeId) connected.add(activeId);
    for (const e of data.edges || []) {
      if (e.from === activeId || e.to === activeId) {
        connected.add(e.from);
        connected.add(e.to);
      }
    }

    // Directed weighted edges (dim unrelated edges so the focused loop pops clearly)
    const activeEdgeLabels = [];
    for (const e of data.edges || []) {
      const a = byId.get(e.from), b = byId.get(e.to);
      if (!a || !b) continue;
      const isRel = !activeId || e.from === activeId || e.to === activeId;
      const x1 = a.x * gw, y1 = a.y * gh, x2 = b.x * gw, y2 = b.y * gh;
      const col = e.status === "dead" ? "#ef4444" : (e.status === "underused" ? "#facc15" : "#34d399");
      gc.strokeStyle = col;
      gc.globalAlpha = isRel ? 0.96 : 0.16;
      gc.lineWidth = isRel ? 3.5 : Math.max(1.2, Math.min(2.6, (e.ratio || 0.75) * 1.8));
      gc.beginPath();
      const mx = (x1 + x2) * 0.5, my = (y1 + y2) * 0.5 + (y1 === y2 ? -24 : 0);
      gc.moveTo(x1, y1);
      gc.quadraticCurveTo(mx, my, x2, y2);
      gc.stroke();
      // Arrowhead near target
      const ang = Math.atan2(y2 - my, x2 - mx);
      const ax = x2 - Math.cos(ang) * 32, ay = y2 - Math.sin(ang) * 22;
      gc.fillStyle = col;
      gc.beginPath();
      gc.moveTo(ax, ay);
      gc.lineTo(ax - Math.cos(ang - 0.5) * 11, ay - Math.sin(ang - 0.5) * 11);
      gc.lineTo(ax - Math.cos(ang + 0.5) * 11, ay - Math.sin(ang + 0.5) * 11);
      gc.closePath();
      gc.fill();
      if (isRel && activeId && e.label) {
        const lx = 0.25 * x1 + 0.5 * mx + 0.25 * x2;
        const ly = 0.25 * y1 + 0.5 * my + 0.25 * y2;
        activeEdgeLabels.push({ x: lx, y: ly, label: e.label, col });
      }
    }
    gc.globalAlpha = 1;

    // Nodes (rounded rectangles via drawRoundedRectPath — WebView 74 safe!)
    gc.textAlign = "center";
    gc.textBaseline = "middle";
    for (const n of data.nodes || []) {
      const nx = n.x * gw, ny = n.y * gh;
      const isSel = n.id === activeId;
      const isConn = !activeId || connected.has(n.id);
      const bw = isSel ? 150 : 138;
      const bh = isSel ? 46 : 40;
      const bc = n.tier === "micro" ? "#38bdf8" : (n.tier === "room" ? "#f97316" : (n.tier === "run" ? "#34d399" : "#facc15"));
      gc.globalAlpha = isConn ? 1 : 0.62;
      gc.fillStyle = isSel ? "#2c220a" : "#0f172a";
      drawRoundedRectPath(gc, nx - bw * 0.5, ny - bh * 0.5, bw, bh, 8);
      gc.fill();
      gc.strokeStyle = isSel ? "#facc15" : bc;
      gc.lineWidth = isSel ? 4 : 2;
      gc.stroke();
      gc.fillStyle = isSel ? "#fef08a" : "#f8fafc";
      gc.font = isSel ? "900 14px ui-sans-serif, system-ui, sans-serif" : "700 14px ui-sans-serif, system-ui, sans-serif";
      gc.fillText(n.label, nx, ny);
    }
    gc.globalAlpha = 1;

    // Edge pill labels for the active selected node
    gc.font = "800 12px ui-sans-serif, system-ui, sans-serif";
    for (let i = 0; i < activeEdgeLabels.length; i += 1) {
      const elbl = activeEdgeLabels[i];
      const tw = gc.measureText(elbl.label).width + 12;
      gc.fillStyle = "rgba(6, 10, 22, 0.92)";
      drawRoundedRectPath(gc, elbl.x - tw * 0.5, elbl.y - 10, tw, 20, 5);
      gc.fill();
      gc.strokeStyle = elbl.col;
      gc.lineWidth = 1.5;
      gc.stroke();
      gc.fillStyle = "#f8fafc";
      gc.fillText(elbl.label, elbl.x, elbl.y);
    }
  }

  let lastGraphData = null;
  function syncGraphDom() {
    syncGraphFocus();
    if (lastGraphData) {
      renderGraphNodeList(lastGraphData);
      renderGraphNodeDetail(lastGraphData);
      drawLoopGraphCanvas(lastGraphData);
    }
    apiFetch("./api/loop-graph").then((r) => (r.ok ? r.json() : null)).then((data) => {
      if (!data) return;
      lastGraphData = data;
      graphFunBadge.textContent = `FUN SCORE: ${data.funScore} / 100  (${data.verdict})`;
      graphFunBadge.classList.toggle("bb-fun-warn", data.funScore < 85 || data.deadEdgeCount > 0);
      renderGraphNodeList(data);
      renderGraphNodeDetail(data);
      drawLoopGraphCanvas(data);

      clearEl(graphSubScores);
      const labels = [
        ["loopClosure", "Loop Closure"],
        ["mechanicActivation", "Mechanics"],
        ["feedbackBalance", "Duel Balance"],
        ["buildDiversity", "Build Diversity"],
        ["tensionAndCurve", "Tension Curve"],
        ["economyTightness", "Economy"],
        ["zeroFriction", "Zero Friction"],
      ];
      for (const [k, lbl] of labels) {
        const val = (data.subScores && data.subScores[k]) || 0;
        graphSubScores.appendChild(el("div", { className: "bb-subscore-row" }, [
          el("span", { textContent: lbl }),
          makeMeterCanvas(val),
          el("span", { className: val >= 80 ? "bb-c-green" : (val >= 60 ? "bb-txt-rar-3" : "bb-c-red"), textContent: `${val}%` }),
        ]));
      }

      clearEl(graphBottlenecks);
      for (const bn of data.bottlenecks || []) {
        graphBottlenecks.appendChild(el("div", { className: `bb-bn-item bb-bn-${bn.severity}` }, [
          el("div", { className: "bb-bn-title", textContent: bn.title }),
          el("div", { className: "bb-bn-hint", textContent: bn.hint }),
        ]));
      }
    }).catch(() => {});
  }

  let lastActiveVideoSrc = "";
  let cutsceneMuted = false;
  let cutsceneNeedTapSound = false;
  let lastCsId = -1;
  let cutsceneBeatFloor = 0;

  function updateCsMuteBtn() {
    if (!btnCsMute) return;
    if (cutsceneNeedTapSound) {
      btnCsMute.textContent = "TAP FOR SOUND";
      btnCsMute.classList.add("bb-cs-muted");
    } else if (cutsceneMuted) {
      btnCsMute.textContent = "MUTED";
      btnCsMute.classList.add("bb-cs-muted");
    } else {
      btnCsMute.textContent = "SOUND ON";
      btnCsMute.classList.remove("bb-cs-muted");
    }
    btnCsMute.classList.toggle("bb-sel", uiFocus.csSel === 1);
  }

  function speakerClassFor(name) {
    const u = String(name || "").toUpperCase();
    if (u.indexOf("M-09") >= 0 || u.indexOf("MOTH") >= 0 || u.indexOf("PIPPIN") >= 0) return "bb-spk-pippin";
    if (u.indexOf("STEWARD") >= 0 || u.indexOf("STRATEGIST") >= 0) return "bb-spk-boss";
    if (u.indexOf("ARTHUR") >= 0 || u.indexOf("WATCHER") >= 0 || u.indexOf("KNIGHT") >= 0) return "bb-spk-knight";
    if (u.indexOf("LEXI") >= 0 || u.indexOf("DR. MILLER") >= 0 || u.indexOf("ARCHIVE") >= 0 || u.indexOf("CORE LOG") >= 0 || u.indexOf("CADET") >= 0 || u.indexOf("LOG") >= 0) return "bb-spk-cadet";
    return "bb-spk-spark";
  }

  function tryPlayCutsceneVideo(cs) {
    if (!cutsceneVideo || !cs || !cs.videoSrc) return;
    cutsceneVideo.muted = cutsceneMuted;
    cutsceneVideo.volume = 0.92;
    try {
      const pr = cutsceneVideo.play();
      if (pr && typeof pr.catch === "function") {
        pr.catch(() => {
          // Browser autoplay gate: fall back to muted play & prompt user to tap for sound
          if (!cutsceneMuted && engine.state.phase === "cutscene") {
            cutsceneVideo.muted = true;
            cutsceneNeedTapSound = true;
            updateCsMuteBtn();
            try {
              const pr2 = cutsceneVideo.play();
              if (pr2 && typeof pr2.catch === "function") pr2.catch(() => {});
            } catch (e2) {}
          }
        });
      }
    } catch (e) {}
  }

  function seekCutsceneBeat() {
    const g = engine.state;
    const cs = CUTSCENES[g.cutsceneId];
    if (!cutsceneVideo || !cs || !Array.isArray(cs.beatTimes)) return;
    const targetT = cs.beatTimes[g.cutsceneBeat];
    if (typeof targetT === "number" && Number.isFinite(targetT)) {
      try {
        if (Math.abs((cutsceneVideo.currentTime || 0) - targetT) > 0.6) {
          cutsceneVideo.currentTime = targetT;
        }
      } catch (e) {}
    }
  }

  function advanceCutsceneAction() {
    const g = engine.state;
    const prevId = g.cutsceneId;
    if (cutsceneNeedTapSound && cutsceneVideo) {
      cutsceneNeedTapSound = false;
      cutsceneMuted = false;
      cutsceneVideo.muted = false;
      updateCsMuteBtn();
    }
    engine.advanceCutscene();
    if (engine.state.phase === "cutscene") {
      if (engine.state.cutsceneId === prevId) {
        cutsceneBeatFloor = engine.state.cutsceneBeat;
        seekCutsceneBeat();
      } else {
        cutsceneBeatFloor = 0;
      }
    }
    syncPhaseOverlays();
  }

  function stopCutsceneVideo() {
    if (!cutsceneVideo) return;
    try { cutsceneVideo.pause(); } catch (e) {}
    cutsceneVideo.ontimeupdate = null;
    cutsceneVideo.onseeked = null;
    cutsceneVideo.onended = null;
    if (lastActiveVideoSrc) {
      cutsceneVideo.removeAttribute("src");
      try { cutsceneVideo.load(); } catch (e) {}
      lastActiveVideoSrc = "";
    }
    lastCsId = -1;
    cutsceneBeatFloor = 0;
    cutsceneNeedTapSound = false;
    cutsceneVideo.classList.add("hidden");
  }

  function syncCutsceneDom() {
    const g = engine.state;
    const cs = CUTSCENES[g.cutsceneId] || CUTSCENES[0];
    const beat = cs.beats[Math.min(g.cutsceneBeat, cs.beats.length - 1)] || cs.beats[0];
    const poster = cs.posterSrc || (`./assets/${cs.imageKey}.jpg`);
    if (cutsceneImg) {
      cutsceneImg.src = poster;
      cutsceneImg.classList.remove("hidden");
    }
    if (cutsceneVideo && cs.videoSrc) {
      cutsceneVideo.loop = !g.cutsceneReel;
      cutsceneVideo.muted = cutsceneMuted || cutsceneNeedTapSound;
      cutsceneVideo.volume = 0.92;
      const syncBeatFromVideo = () => {
        if (engine.state.phase !== "cutscene") return;
        if (!cutsceneVideo || cutsceneVideo.readyState < 1) return;
        const curCs = CUTSCENES[engine.state.cutsceneId];
        if (!curCs || !Array.isArray(curCs.beatTimes) || curCs.beatTimes.length < 2) return;
        const ct = cutsceneVideo.currentTime || 0;
        let syncedBeat = 0;
        for (let bi = 0; bi < curCs.beatTimes.length; bi += 1) {
          if (ct >= curCs.beatTimes[bi] - 0.12) syncedBeat = bi;
        }
        if (syncedBeat > engine.state.cutsceneBeat && syncedBeat >= cutsceneBeatFloor && syncedBeat < curCs.beats.length) {
          engine.state.cutsceneBeat = syncedBeat;
          syncCutsceneDom();
        }
      };
      cutsceneVideo.ontimeupdate = syncBeatFromVideo;
      cutsceneVideo.onseeked = syncBeatFromVideo;
      cutsceneVideo.onended = () => {
        if (engine.state.phase === "cutscene" && engine.state.cutsceneReel) {
          const curCs = CUTSCENES[engine.state.cutsceneId];
          if (curCs && Array.isArray(curCs.beats)) {
            engine.state.cutsceneBeat = curCs.beats.length - 1;
          }
          engine.advanceCutscene();
          syncPhaseOverlays();
        }
      };
      if (lastActiveVideoSrc !== cs.videoSrc || lastCsId !== g.cutsceneId) {
        lastActiveVideoSrc = cs.videoSrc;
        lastCsId = g.cutsceneId;
        cutsceneBeatFloor = g.cutsceneBeat || 0;
        cutsceneVideo.poster = poster;
        cutsceneVideo.src = cs.videoSrc;
        cutsceneVideo.classList.remove("hidden");
        cutsceneVideo.onerror = () => {
          cutsceneVideo.classList.add("hidden");
          if (cutsceneImg) cutsceneImg.classList.remove("hidden");
        };
        cutsceneVideo.oncanplay = () => {
          if (engine.state.phase === "cutscene" && lastActiveVideoSrc === cs.videoSrc) {
            cutsceneVideo.classList.remove("hidden");
          }
        };
        tryPlayCutsceneVideo(cs);
      }
    } else {
      stopCutsceneVideo();
    }
    if (cutsceneTitle) cutsceneTitle.textContent = cs.title;
    const reelPos = Math.max(0, STORY_CUTSCENE_ORDER.indexOf(g.cutsceneId));
    if (cutsceneSub) cutsceneSub.textContent = g.cutsceneReel ? `REEL ${reelPos + 1}/${STORY_CUTSCENE_ORDER.length}  |  ${cs.subtitle}` : cs.subtitle;
    if (cutsceneSpeaker) {
      cutsceneSpeaker.textContent = beat.speaker;
      cutsceneSpeaker.className = "bb-cs-speaker " + speakerClassFor(beat.speaker);
    }
    if (cutsceneDots) cutsceneDots.textContent = `${g.cutsceneBeat + 1} / ${cs.beats.length}`;
    if (cutsceneText) cutsceneText.textContent = beat.text;
    const isLastBeat = g.cutsceneBeat + 1 >= cs.beats.length;
    if (btnCsNext) {
      if (isLastBeat && g.cutsceneReel && reelPos + 1 < STORY_CUTSCENE_ORDER.length) {
        btnCsNext.textContent = `NEXT EP (${reelPos + 2}/${STORY_CUTSCENE_ORDER.length}) [A]`;
      } else if (isLastBeat) {
        btnCsNext.textContent = "FINISH [A]";
      } else {
        btnCsNext.textContent = "NEXT [A]";
      }
      btnCsNext.classList.toggle("bb-sel", uiFocus.csSel === 0);
    }
    updateCsMuteBtn();
    if (btnCsSkip) btnCsSkip.classList.toggle("bb-sel", uiFocus.csSel === 2);
  }

  const LORE_TABS = [-1, 0, 1, 2, 3, 4, 5];

  function syncJournalNoteDom() {
    const note = engine.state.activeJournalNote;
    if (!note || !note.relic) return;
    const r = note.relic;
    if (journalNoteMeta) {
      journalNoteMeta.textContent = (note.isNew ? "NEW FIELD JOURNAL NOTE" : "FIELD JOURNAL NOTE RE-READ") + "  |  FLOOR " + String(note.floorNum || 1) + "  |  D" + String(r.difficultyMin);
    }
    if (journalNoteTitle) journalNoteTitle.textContent = r.title;
    if (journalNoteByline) {
      const bits = [];
      if (r.author) bits.push("Written by " + r.author);
      if (r.location) bits.push(r.location);
      if (r.dateTag) bits.push(r.dateTag);
      journalNoteByline.textContent = bits.join("  •  ");
    }
    if (journalNoteBody) journalNoteBody.textContent = r.story;
    if (journalNoteReward) {
      journalNoteReward.textContent = note.powerup
        ? ("Boost Applied: " + note.powerup.name + " (" + note.powerup.desc + ")")
        : "Saved to Field Journal [L]";
    }
    if (btnJournalClose) {
      btnJournalClose.classList.add("bb-sel");
      ensureVisible(btnJournalClose);
    }
  }

  function syncLoreDom() {
    const g = engine.state;
    if (loreHeader) loreHeader.textContent = `FIELD JOURNAL  |  ${LORE_RELICS.length} NOTES (${g.loreUnlocked.length} FOUND)  |  ${CUTSCENES.length} CHAPTERS`;
    if (uiFocus.loreZone === "cutscenes") uiFocus.loreMobileTab = "details";
    else if (uiFocus.loreZone === "relics") uiFocus.loreMobileTab = "relics";
    const loreGridEl = loreOverlay ? loreOverlay.querySelector(".bb-lore-grid") : null;
    if (loreGridEl) {
      loreGridEl.classList.toggle("bb-lore-tab-relics", uiFocus.loreMobileTab !== "details");
      loreGridEl.classList.toggle("bb-lore-tab-details", uiFocus.loreMobileTab === "details");
    }
    setMobileTab(uiFocus.loreMobileTab === "details" ? btnLoreTabDetails : btnLoreTabRelics, [btnLoreTabRelics, btnLoreTabDetails]);
    let focusTargetEl = null;
    if (btnLorePlayAll) {
      const isPlayAllSel = uiFocus.loreZone === "playall";
      btnLorePlayAll.classList.toggle("bb-sel", isPlayAllSel);
      if (isPlayAllSel) focusTargetEl = btnLorePlayAll;
    }
    if (loreDiffTabs) {
      clearEl(loreDiffTabs);
      LORE_TABS.forEach((tabVal) => {
        const label = tabVal === -1 ? `ALL (${LORE_RELICS.length})` : `D${tabVal}`;
        const btn = el("button", {
          type: "button",
          className: `bb-preset-tab${g.loreTab === tabVal ? " bb-sel" : ""}`,
          textContent: label,
        });
        btn.addEventListener("click", () => { g.loreTab = tabVal; g.loreSel = 0; uiFocus.loreZone = "relics"; syncLoreDom(); });
        loreDiffTabs.appendChild(btn);
      });
    }
    const tierRelics = g.loreTab === -1 ? LORE_RELICS : LORE_RELICS.filter((r) => r.difficultyMin === g.loreTab);
    if (g.loreSel >= tierRelics.length) g.loreSel = Math.max(0, tierRelics.length - 1);
    if (loreListHeader) {
      loreListHeader.textContent = g.loreTab === -1
        ? `ALL ${LORE_RELICS.length} LORE CHRONICLES (D0 - D5)`
        : `D${g.loreTab} LORE CHRONICLES (${tierRelics.length} ENTRIES)`;
    }
    if (loreRelicList) {
      clearEl(loreRelicList);
      tierRelics.forEach((r, idx) => {
        const un = g.loreUnlocked.includes(r.id);
        const isSel = uiFocus.loreZone === "relics" && g.loreSel === idx;
        const byline = [r.author, r.location, r.dateTag].filter(Boolean).join(" · ");
        const card = el("button", {
          type: "button",
          className: `bb-lore-card${un ? " bb-unlocked" : ""}${isSel ? " bb-sel" : ""}`,
        }, [
          el("div", { className: "bb-lore-card-title", textContent: `D${r.difficultyMin} · ${r.floorHint}: ${r.title}` }),
          el("div", { className: "bb-lore-card-sub", textContent: `${byline ? byline : r.subtitle}  |  ${un ? "★ FOUND IN RUN" : "ARCHIVE"}` }),
          el("div", { className: "bb-lore-card-story", textContent: r.story }),
        ]);
        card.addEventListener("click", () => {
          g.loreSel = idx;
          if (isCompactViewport()) {
            uiFocus.loreZone = "cutscenes";
            if (typeof r.cutsceneId === "number") uiFocus.loreCsSel = r.cutsceneId;
            uiFocus.loreMobileTab = "details";
          } else {
            uiFocus.loreZone = "relics";
          }
          syncLoreDom();
        });
        loreRelicList.appendChild(card);
        if (isSel) focusTargetEl = card;
      });
    }
    const sel = tierRelics[Math.min(g.loreSel, Math.max(0, tierRelics.length - 1))] || LORE_RELICS[0];
    const selUn = g.loreUnlocked.includes(sel.id);
    const selByline = [sel.author, sel.location, sel.dateTag].filter(Boolean).join("  •  ");
    if (loreDetailMeta) loreDetailMeta.textContent = `${selByline ? selByline : sel.subtitle.toUpperCase()}  |  D${sel.difficultyMin} · ${sel.floorHint}`;
    if (loreDetailTitle) loreDetailTitle.textContent = sel.title;
    if (loreDetailStory) loreDetailStory.textContent = sel.story;
    if (loreDetailBonus) {
      loreDetailBonus.textContent = selUn
        ? `Floor Power-Up Boost: ${sel.powerupTag} (Discovered in run!)`
        : `Floor Boost: ${sel.powerupTag} (Collect in Sky-Vault on D${sel.difficultyMin}+ for +1 Tech Point)`;
    }
    if (btnLoreWatchCs) {
      const targetCsId = typeof sel.cutsceneId === "number" ? sel.cutsceneId : 5 + (sel.difficultyMin || 0);
      const targetCs = CUTSCENES[targetCsId];
      const watchLbl = targetCs ? targetCs.title.split(":")[0].trim() : `CHAPTER ${sel.difficultyMin + 1}`;
      btnLoreWatchCs.textContent = `WATCH ${watchLbl}`;
      btnLoreWatchCs.onclick = () => {
        audio.unlock();
        uiFocus.loreZone = "cutscenes";
        uiFocus.loreCsSel = targetCsId;
        engine.startCutscene(targetCsId, "lore", true);
        syncPhaseOverlays();
      };
    }
    if (loreCutsceneBar) {
      clearEl(loreCutsceneBar);
      STORY_CUTSCENE_ORDER.forEach((cid, orderIdx) => {
        const cs = CUTSCENES[cid];
        if (!cs) return;
        const isCsSel = uiFocus.loreZone === "cutscenes" && uiFocus.loreCsSel === cid;
        const shortTag = orderIdx === STORY_CUTSCENE_ORDER.length - 1 ? "EPILOGUE" : `CH ${orderIdx + 1}`;
        const rawTitle = cs.title.split(": ")[1] || cs.title;
        const cleanTitle = rawTitle.replace(/\s+/g, " ").trim();
        const b = el("button", {
          type: "button",
          className: `bb-lore-cs-btn${isCsSel ? " bb-sel" : ""}`,
          textContent: `${shortTag}: ${cleanTitle}`,
          "data-cid": String(cid),
        });
        b.addEventListener("click", () => { audio.unlock(); uiFocus.loreZone = "cutscenes"; uiFocus.loreCsSel = cid; engine.startCutscene(cid, "lore", true); syncPhaseOverlays(); });
        loreCutsceneBar.appendChild(b);
        if (isCsSel) focusTargetEl = b;
      });
    }
    if (btnLoreClose) {
      btnLoreClose.classList.toggle("bb-shop-sel", uiFocus.loreZone === "close");
      if (uiFocus.loreZone === "close") focusTargetEl = btnLoreClose;
    }
    if (focusTargetEl) ensureVisible(focusTargetEl);
  }

  function loadLoreFromServer() {
    apiFetch("./api/lore")
      .then((r) => r.json())
      .then((d) => { if (d && d.ok) engine.setUnlockedLore(d.loreUnlocked, d.cutscenesSeen); })
      .catch(() => {});
  }

  function getPauseButtons() {
    return [btnPauseResume, btnPauseDeck, btnPauseLore, btnPauseGraph, btnPauseTech, btnPauseInv, btnPauseCtrl, btnPauseMusic, btnPauseTouch, btnPausePaperRim, btnPauseAds, btnPauseRestart, btnPauseTitle].filter(Boolean);
  }

  function syncPauseDom() {
    syncPauseMusicLabel();
    syncPauseTouchLabel();
    if (btnPauseDeck) {
      const dkL = !engine.hasMechanic("deck");
      btnPauseDeck.textContent = dkL ? "DECK [BEAT F4 BOSS]" : "DECK & PRESETS [D]";
      btnPauseDeck.classList.toggle("bb-menu-locked", dkL);
    }
    if (btnPauseTech) {
      const tkL = !engine.hasMechanic("techForge");
      btnPauseTech.textContent = tkL ? "TECH TREE [BEAT F5 BOSS]" : "TECH TREE [T]";
      btnPauseTech.classList.toggle("bb-menu-locked", tkL);
    }
    syncPauseMusicLabel();
    syncPauseTouchLabel();
    syncPausePaperRimLabel();
    syncPauseAdsLabel();
    const btns = getPauseButtons();
    if (engine.state.menuSel >= btns.length) engine.state.menuSel = 0;
    btns.forEach((b, i) => b.classList.toggle("bb-sel", i === engine.state.menuSel));
    ensureVisible(btns[engine.state.menuSel]);
  }

  function submitScoreIfNeeded() {
    const g = engine.state;
    if (g.scoreSubmitted) return;
    g.scoreSubmitted = true;
    apiFetch("./api/scores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        player: HEROES[g.heroIdx].name, hero: HEROES[g.heroIdx].id, mode: "blink-v8",
        wave: g.floorNum, score: g.score, kills: g.kills, bonks: g.backstabs,
        strategistDefeated: g.strategistDefeated, mrDataDefeated: g.strategistDefeated,
        durationSec: Math.round(g.time), weapons: [SIDEARMS[engine.currentGunId()].name],
        perks: TECHS.filter((_, idx) => g.techs[idx]).map((e) => e.name),
      }),
    }).catch(() => {});
  }

  function syncBossDraftDom() {
    const g = engine.state;
    if (!bossDraftCards || !bossDraftHeader) return;
    bossDraftHeader.textContent = `PICK YOUR FIRST CARD FOR FLOOR ${Math.min(MAX_FLOORS, g.floorNum + 1)} [L/R + A]`;
    clearEl(bossDraftCards);
    const list = g.pendingDraft || [];
    if (uiFocus.draftSel >= list.length) uiFocus.draftSel = 0;
    list.forEach((cid, i) => {
      const cd = CARDS[cid] || CARDS[0];
      const isSel = i === uiFocus.draftSel;
      const btn = el("button", {
        type: "button",
        className: `bb-draft-card bb-card-type-${cd.type}${isSel ? " bb-draft-sel" : ""}`,
        "aria-label": `Draft starter card ${cd.name}`,
      }, [
        el("div", { className: "bb-card-tag", textContent: `${CARD_TYPE_NAMES[cd.type]} | ${TAG_NAMES[cd.tag]}` }),
        makeCardArtCanvas(cd.iconCol, cd.iconRow, 56),
        el("div", { className: "bb-card-name", textContent: cd.name }),
        el("div", { className: "bb-card-desc", textContent: cd.shortDesc }),
      ]);
      btn.addEventListener("click", () => {
        audio.unlock();
        engine.pickBossDraftCard(cid);
        syncPhaseOverlays();
      });
      bossDraftCards.appendChild(btn);
      if (isSel) ensureVisible(btn);
    });
  }

  function syncEndDom() {
    const g = engine.state;
    const season = getSeasonInfo();
    endTitle.textContent = g.phase === "victory" ? "THE STEWARD AI SILENCED!" : "RUN ENDED";
    endTitle.className = `bb-ctrl-title ${g.phase === "victory" ? "bb-gold-text" : "bb-c-red"}`;
    const ul = engine.getEffectiveUnlockLevel();
    const deckTxt = g.deckMode === "season"
      ? (engine.hasMechanic("deck") ? `${season.seasonId} ${g.progression.seasonDeck.length}/9` : `RANK ${ul}/9`)
      : "ETERNAL";
    endStats.textContent = `F${g.floorNum}  |  Score ${g.score}  |  ${deckTxt}`;
    if (endProgStrip) renderProgStrip(endProgStrip, ul);
    let focusTargetEl = null;
    if (endDraftWrap && endDraftCards && endDraftHeader) {
      if (g.pendingDraft && g.pendingDraft.length > 0 && !g.draftPicked) {
        endDraftWrap.classList.remove("hidden");
        const leftTag = (g.draftsRemaining || 1) > 1 ? ` (${g.draftsRemaining} LEFT)` : "";
        endDraftHeader.textContent = `PICK 1 CARD FOR ${season.seasonId} DECK (${g.progression.seasonDeck.length}/9)${leftTag} [L/R + A]`;
        clearEl(endDraftCards);
        if (uiFocus.draftSel >= g.pendingDraft.length) uiFocus.draftSel = 0;
        g.pendingDraft.forEach((cid, i) => {
          const cd = CARDS[cid] || CARDS[0];
          const isSel = uiFocus.endZone === "draft" && i === uiFocus.draftSel;
          const btn = el("button", {
            type: "button",
            className: `bb-draft-card bb-card-type-${cd.type}${isSel ? " bb-draft-sel" : ""}`,
            "aria-label": `Draft ${cd.name}`,
          }, [
            el("div", { className: "bb-card-tag", textContent: `${CARD_TYPE_NAMES[cd.type]} | ${TAG_NAMES[cd.tag]}` }),
            makeCardArtCanvas(cd.iconCol, cd.iconRow, 56),
            el("div", { className: "bb-card-name", textContent: cd.name }),
            el("div", { className: "bb-card-desc", textContent: cd.shortDesc }),
          ]);
          btn.addEventListener("click", () => {
            audio.unlock();
            engine.pickDraftCard(cid);
            if (g.pendingDraft && g.pendingDraft.length > 0) {
              uiFocus.draftSel = 0;
              uiFocus.endZone = "draft";
            } else {
              uiFocus.endZone = "buttons";
              g.menuSel = 0;
            }
            syncEndDom();
          });
          endDraftCards.appendChild(btn);
          if (isSel) focusTargetEl = btn;
        });
      } else if (g.lastRunRewardText) {
        endDraftWrap.classList.remove("hidden");
        endDraftHeader.textContent = g.lastRunRewardText;
        clearEl(endDraftCards);
        uiFocus.endZone = "buttons";
      } else {
        endDraftWrap.classList.add("hidden");
        uiFocus.endZone = "buttons";
      }
    }
    if (btnEndRewardAd) {
      btnEndRewardAd.classList.toggle("hidden", !adManager.isEnabled());
      btnEndRewardAd.textContent = pendingAdGoldBonus > 0 ? "BONUS READY (+60G)!" : "WATCH AD -> +60G NEXT RUN";
      btnEndRewardAd.disabled = pendingAdGoldBonus > 0;
    }
    const endBtns = [btnEndRestart, btnEndRewardAd, btnEndBoss, btnEndTitle].filter((b) => b && !b.classList.contains("hidden"));
    if (endBtns.length > 0 && g.menuSel >= endBtns.length) g.menuSel = 0;
    endBtns.forEach((b, i) => {
      const active = uiFocus.endZone === "buttons" && i === g.menuSel;
      b.classList.toggle("bb-sel", active);
      if (active) focusTargetEl = b;
    });
    if (focusTargetEl) ensureVisible(focusTargetEl);
    submitScoreIfNeeded();
  }

  function syncPhaseOverlays() {
    const g = engine.state;
    const ph = g.phase;
    const enteredNewPhase = ph !== lastPhase;
    if (enteredNewPhase) {
      if (ph === "title") {
        const tb = getTitleButtons();
        g.menuSel = Math.max(0, Math.min(tb.length - 1, g.menuSel));
        g.titleIdleT = 0;
      } else if (ph === "pause") {
        g.menuSel = 0;
      } else if (ph === "bossDraft") {
        uiFocus.draftSel = 0;
      } else if (ph === "victory" || ph === "gameover") {
        uiFocus.draftSel = 0;
        g.menuSel = 0;
        uiFocus.endZone = (g.pendingDraft && g.pendingDraft.length > 0 && !g.draftPicked) ? "draft" : "buttons";
      } else if (ph === "deck") {
        uiFocus.deckZone = (g.deckMode === "season" && g.progression.seasonDeck.length === 0) ? "actions" : "slots";
        uiFocus.deckActionSel = 0;
      } else if (ph === "lore") {
        if (lastPhase !== "cutscene") {
          g.loreTab = -1;
          g.loreSel = 0;
          uiFocus.loreZone = "relics";
          uiFocus.loreMobileTab = "relics";
        }
      } else if (ph === "graph") {
        uiFocus.graphSel = 1;
        uiFocus.graphMobileTab = isCompactViewport() ? "loops" : "canvas";
      } else if (ph === "cutscene") {
        uiFocus.csSel = 0;
      } else if (ph === "shop") {
        uiFocus.shopLastCard = Math.min(3, Math.max(0, g.menuSel < 4 ? g.menuSel : 0));
      } else if (ph === "forge") {
        uiFocus.forgeLastCard = Math.min(3, Math.max(0, g.forgeSel < 4 ? g.forgeSel : 0));
      } else if (ph === "upgrade") {
        uiFocus.techLastNode = Math.min(11, Math.max(0, g.techSel < 12 ? g.techSel : 0));
      }
    }
    titleOverlay.classList.toggle("hidden", ph !== "title");
    inventoryOverlay.classList.toggle("hidden", ph !== "inventory");
    forgeOverlay.classList.toggle("hidden", ph !== "forge");
    controlsOverlay.classList.toggle("hidden", ph !== "controls");
    shopOverlay.classList.toggle("hidden", ph !== "shop");
    upgradeOverlay.classList.toggle("hidden", ph !== "upgrade");
    deckOverlay.classList.toggle("hidden", ph !== "deck");
    graphOverlay.classList.toggle("hidden", ph !== "graph");
    cutsceneOverlay.classList.toggle("hidden", ph !== "cutscene");
    if (ph !== "cutscene") stopCutsceneVideo();
    loreOverlay.classList.toggle("hidden", ph !== "lore");
    if (journalNoteOverlay) journalNoteOverlay.classList.toggle("hidden", ph !== "journalNote");
    pauseOverlay.classList.toggle("hidden", ph !== "pause");
    if (bossDraftOverlay) bossDraftOverlay.classList.toggle("hidden", ph !== "bossDraft");
    endOverlay.classList.toggle("hidden", ph !== "victory" && ph !== "gameover");
    if (ph === "title") syncTitleDom();
    else if (ph === "inventory") syncInventoryDom();
    else if (ph === "forge") syncForgeDom();
    else if (ph === "shop") syncShopDom();
    else if (ph === "upgrade") syncTechDom();
    else if (ph === "deck") syncDeckDom();
    else if (ph === "graph") syncGraphDom();
    else if (ph === "cutscene") syncCutsceneDom();
    else if (ph === "lore") syncLoreDom();
    else if (ph === "journalNote") syncJournalNoteDom();
    else if (ph === "bossDraft") syncBossDraftDom();
    else if (ph === "controls") {
      rebindState = { active: false, mode: null, action: null };
      uiFocus.ctrlSel = 0;
      renderControlsList();
    }
    else if (ph === "pause") syncPauseDom();
    else if (ph === "victory" || ph === "gameover") syncEndDom();
    if (adManager) {
      adManager.syncBanner(adBannerSlot, ph === "title" || ph === "gameover" || ph === "victory");
    }
    if (ph !== "playing") {
      mapExpanded = false;
      touchHitHeld = false;
      touchJumpHeld = false;
      touchBlinkHeld = false;
    }
    syncGameMusic();
    audio.setBeatIntensity(ph === "playing" ? (engine.curRoom().type === ROOM_BOSS ? "boss" : "wave") : "idle");
    lastPhase = ph;
  }

  function drawLivingBg(L, g, wy0, sxScale, syScale) {
    const sc = L.sc, t = g.time, biome = BIOMES[g.floorNum - 1];
    const cx = L.w * 0.5 - (g.camX - (ROOM_W - VIEW_W) * 0.5) * 0.14;
    const cy = wy0 + (L.h - wy0) * 0.5 - (g.camY - (ROOM_H - VIEW_H) * 0.5) * 0.14;
    const accentStamp = sprites.getGlowStamp(biome.accent);
    const moteStamp = sprites.getGlowStamp(biome.moteColor);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    if (g.floorNum === 1 || g.floorNum === 3) {
      if (accentStamp) {
        const pulse = 0.88 + 0.12 * Math.sin(t * 1.4);
        const r1 = 130 * sc * pulse, r2 = 125 * sc * pulse;
        ctx.globalAlpha = 0.14;
        ctx.drawImage(accentStamp, cx - 260 * sc - r1, cy - 70 * sc - r1, r1 * 2, r1 * 2);
        ctx.globalAlpha = 0.12;
        ctx.drawImage(accentStamp, cx + 250 * sc - r2, cy + 80 * sc - r2, r2 * 2, r2 * 2);
      }
    } else if (g.floorNum === 2 || g.floorNum === 4) {
      if (accentStamp) {
        ctx.globalAlpha = 0.12;
        const r = 120 * sc;
        for (let b = 0; b < 3; b += 1) {
          const by = wy0 + (120 + b * 190) * sc;
          const bx = ((t * (22 + b * 7) + b * 360) % (L.w + 420)) - 210;
          ctx.drawImage(accentStamp, bx - r, by - r, r * 2, r * 2);
        }
      }
    } else {
      const violetStamp = sprites.getGlowStamp("#8b5cf6");
      if (violetStamp) {
        ctx.globalAlpha = 0.14;
        const r = 140 * sc;
        ctx.drawImage(violetStamp, cx - r, cy - r, r * 2, r * 2);
      }
      ctx.globalCompositeOperation = "source-over";
      drawRingOn(ctx, cx, cy, (220 + Math.sin(t * 1.8) * 18) * sc, "#facc15", 0.14, 6 * sc);
      ctx.globalCompositeOperation = "lighter";
    }
    if (moteStamp) {
      for (let i = 0; i < g.motes.length; i += 1) {
        const m = g.motes[i];
        const mr = m.r * 2.1 * sc;
        ctx.globalAlpha = m.alpha * (0.65 + 0.35 * Math.sin(t * 2.4 + m.phase));
        ctx.drawImage(moteStamp, (m.x - g.camX) * sxScale - mr, wy0 + (m.y - g.camY) * syScale - mr, mr * 2, mr * 2);
      }
    }
    ctx.restore();
  }

  function renderCanvas() {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = engine.state;
    const L = computeLayout(viewW, viewH);
    const dirSnap = (engine.director && typeof engine.director.getSnapshot === "function") ? engine.director.getSnapshot() : { active: false, zoom: 1, letterbox: 0, camX: g.px, camY: g.py, titleCard: null };
    const dirZoom = dirSnap && typeof dirSnap.zoom === "number" ? dirSnap.zoom : 1;
    const hudSc = L.sc, CAM_ZOOM = 1.60 * dirZoom;
    let sc = hudSc;
    const W = L.w, H = L.h, px = L.padX, py = L.padY;
    if (g.phase !== "playing" && g.phase !== "pause" && g.phase !== "victory" && g.phase !== "gameover") {
      if (modalClearedPhase !== g.phase) {
        ctx.fillStyle = "#050912";
        ctx.fillRect(0, 0, W, H);
        modalClearedPhase = g.phase;
      }
      return;
    }
    modalClearedPhase = "";
    window.__BB_RENDER_COUNT__ = (window.__BB_RENDER_COUNT__ || 0) + 1;
    ctx.fillStyle = "#080c16"; ctx.fillRect(0, 0, W, H);

    const rm = engine.curRoom(), biome = BIOMES[g.floorNum - 1];
    const wy0 = py + L.hudH + Math.max(2, Math.round(4 * hudSc)), vh = Math.max(120, H - wy0);
    // Uniform 1:1 world scale — fills portrait iPhone, 4:3 Retroid, and 16:9 desktop with zero empty slab
    const worldScale = Math.max(W / ROOM_W, vh / ROOM_H, Math.min(W / VIEW_W, vh / VIEW_H)) * CAM_ZOOM;
    const sxScale = worldScale, syScale = worldScale;
    const effViewW = W / worldScale, effViewH = vh / worldScale;
    const focusX = (dirSnap && dirSnap.active && typeof dirSnap.camX === "number") ? dirSnap.camX : g.px;
    const focusY = (dirSnap && dirSnap.active && typeof dirSnap.camY === "number") ? dirSnap.camY : g.py;
    const rCamX = Math.max(0, Math.min(Math.max(0, ROOM_W - effViewW), focusX - effViewW * 0.5));
    const rCamY = Math.max(0, Math.min(Math.max(0, ROOM_H - effViewH), focusY - effViewH * 0.5));
    const camLiftPx = (g.camZ || 0) * 0.72 * syScale;
    lastWorldProj = { worldScale, rCamX, rCamY, wy0, camLiftPx };
    const shx = g.shake > 0.3 ? (Math.random() * 2 - 1) * g.shake * hudSc : 0;
    const shy = g.shake > 0.3 ? (Math.random() * 2 - 1) * g.shake * hudSc : 0;
    sc = hudSc * CAM_ZOOM;
    const WX = (vx) => (vx - rCamX) * sxScale + shx;
    const WY = (vy) => wy0 + (vy - rCamY) * syScale + camLiftPx + shy;
    const P3 = (vx, vy, vz) => {
      const sx = WX(vx), sy = WY(vy);
      const lift = vz * 0.72 * syScale;
      return [sx + (sx - W * 0.5) * (vz * 0.00125), sy - lift];
    };

    const drawBoxShadow = (rx, ry, rw, rh) => {
      const [b0x, b0y] = [WX(rx), WY(ry)];
      const [b1x, b1y] = [WX(rx + rw), WY(ry)];
      const [b2x, b2y] = [WX(rx + rw), WY(ry + rh)];
      const [b3x, b3y] = [WX(rx), WY(ry + rh)];
      ctx.fillStyle = "rgba(10,12,28,0.42)";
      ctx.beginPath(); ctx.moveTo(b0x + 8, b0y + 10); ctx.lineTo(b1x + 8, b1y + 10); ctx.lineTo(b2x + 8, b2y + 10); ctx.lineTo(b3x + 8, b3y + 10); ctx.closePath(); ctx.fill();
    };

    const getBoxScreenBounds = (rx, ry, rw, rh, z0, z1) => {
      const [b0x, b0y] = P3(rx, ry, z0);
      const [b1x, b1y] = P3(rx + rw, ry, z0);
      const [b2x, b2y] = P3(rx + rw, ry + rh, z0);
      const [b3x, b3y] = P3(rx, ry + rh, z0);
      const [t0x, t0y] = P3(rx, ry, z1);
      const [t1x, t1y] = P3(rx + rw, ry, z1);
      const [t2x, t2y] = P3(rx + rw, ry + rh, z1);
      const [t3x, t3y] = P3(rx, ry + rh, z1);
      return {
        sxMin: Math.min(b0x, b1x, b2x, b3x, t0x, t1x, t2x, t3x),
        sxMax: Math.max(b0x, b1x, b2x, b3x, t0x, t1x, t2x, t3x),
        syMin: Math.min(b0y, b1y, b2y, b3y, t0y, t1y, t2y, t3y),
        syMax: Math.max(b0y, b1y, b2y, b3y, t0y, t1y, t2y, t3y),
      };
    };

    const drawQuadTex = (p0x, p0y, p1x, p1y, p2x, p2y, p3x, p3y, texImg) => {
      if (!texImg) return;
      const minX = Math.min(p0x, p1x, p2x, p3x);
      const maxX = Math.max(p0x, p1x, p2x, p3x);
      const minY = Math.min(p0y, p1y, p2y, p3y);
      const maxY = Math.max(p0y, p1y, p2y, p3y);
      const dw = maxX - minX, dh = maxY - minY;
      if (dw < 1 || dh < 1) return;
      ctx.save();
      ctx.beginPath(); ctx.moveTo(p0x, p0y); ctx.lineTo(p1x, p1y); ctx.lineTo(p2x, p2y); ctx.lineTo(p3x, p3y); ctx.closePath();
      ctx.clip();
      ctx.drawImage(texImg, minX, minY, dw, dh);
      ctx.restore();
    };

    const drawFacetedBox3D = (rx, ry, rw, rh, zH, topCol, frontCol, sideCol, trimCol, skipShadow = false, zBase = 0, texPack = null) => {
      const [b0x, b0y] = zBase ? P3(rx, ry, zBase) : [WX(rx), WY(ry)];
      const [b1x, b1y] = zBase ? P3(rx + rw, ry, zBase) : [WX(rx + rw), WY(ry)];
      const [b2x, b2y] = zBase ? P3(rx + rw, ry + rh, zBase) : [WX(rx + rw), WY(ry + rh)];
      const [b3x, b3y] = zBase ? P3(rx, ry + rh, zBase) : [WX(rx), WY(ry + rh)];
      const [t0x, t0y] = P3(rx, ry, zH);
      const [t1x, t1y] = P3(rx + rw, ry, zH);
      const [t2x, t2y] = P3(rx + rw, ry + rh, zH);
      const [t3x, t3y] = P3(rx, ry + rh, zH);
      // Ground drop shadow (skipped when drawn in floor shadow pass)
      if (!skipShadow && !zBase) {
        ctx.fillStyle = "rgba(10,12,28,0.42)";
        ctx.beginPath(); ctx.moveTo(b0x + 8, b0y + 10); ctx.lineTo(b1x + 8, b1y + 10); ctx.lineTo(b2x + 8, b2y + 10); ctx.lineTo(b3x + 8, b3y + 10); ctx.closePath(); ctx.fill();
      }
      // Left or right perspective side face
      if (t3x > b3x + 1) {
        if (texPack && texPack.side) drawQuadTex(b0x, b0y, t0x, t0y, t3x, t3y, b3x, b3y, texPack.side);
        else { ctx.fillStyle = sideCol; ctx.beginPath(); ctx.moveTo(b0x, b0y); ctx.lineTo(t0x, t0y); ctx.lineTo(t3x, t3y); ctx.lineTo(b3x, b3y); ctx.closePath(); ctx.fill(); }
        ctx.strokeStyle = trimCol; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(b0x, b0y); ctx.lineTo(t0x, t0y); ctx.lineTo(t3x, t3y); ctx.lineTo(b3x, b3y); ctx.closePath(); ctx.stroke();
      } else if (t2x < b2x - 1) {
        if (texPack && texPack.side) drawQuadTex(b1x, b1y, t1x, t1y, t2x, t2y, b2x, b2y, texPack.side);
        else { ctx.fillStyle = sideCol; ctx.beginPath(); ctx.moveTo(b1x, b1y); ctx.lineTo(t1x, t1y); ctx.lineTo(t2x, t2y); ctx.lineTo(b2x, b2y); ctx.closePath(); ctx.fill(); }
        ctx.strokeStyle = trimCol; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(b1x, b1y); ctx.lineTo(t1x, t1y); ctx.lineTo(t2x, t2y); ctx.lineTo(b2x, b2y); ctx.closePath(); ctx.stroke();
      }
      // Front vertical riveted girder face
      if (texPack && texPack.front) {
        drawQuadTex(b3x, b3y, b2x, b2y, t2x, t2y, t3x, t3y, texPack.front);
      } else {
        ctx.fillStyle = frontCol;
        ctx.beginPath(); ctx.moveTo(b3x, b3y); ctx.lineTo(b2x, b2y); ctx.lineTo(t2x, t2y); ctx.lineTo(t3x, t3y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.beginPath(); ctx.moveTo(b3x, b3y); ctx.lineTo(t2x, t2y); ctx.lineTo(t3x, t3y); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = trimCol; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(b3x, b3y); ctx.lineTo(b2x, b2y); ctx.lineTo(t2x, t2y); ctx.lineTo(t3x, t3y); ctx.closePath(); ctx.stroke();
      // Lit textured top deck with Paper Mario crisp outer rim
      if (texPack && texPack.top) {
        drawQuadTex(t0x, t0y, t1x, t1y, t2x, t2y, t3x, t3y, texPack.top);
      } else {
        ctx.fillStyle = topCol;
        ctx.beginPath(); ctx.moveTo(t0x, t0y); ctx.lineTo(t1x, t1y); ctx.lineTo(t2x, t2y); ctx.lineTo(t3x, t3y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.12)";
        ctx.beginPath(); ctx.moveTo(t0x, t0y); ctx.lineTo(t1x, t1y); ctx.lineTo(t3x, t3y); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = trimCol; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(t0x, t0y); ctx.lineTo(t1x, t1y); ctx.lineTo(t2x, t2y); ctx.lineTo(t3x, t3y); ctx.closePath(); ctx.stroke();
      return { cx: (t0x + t2x) * 0.5, cy: (t0y + t2y) * 0.5 };
    };

    const drawFacetedGem3D = (vx, vy, vz, rad, mainRgb, hiRgb, darkRgb, spin) => {
      const bob = Math.sin(g.time * 3.8 + spin) * 8;
      const [gx, gy] = P3(vx, vy, vz + bob);
      const r = rad * sc;
      const pts = [];
      for (let i = 0; i < 4; i += 1) {
        const a = spin + i * Math.PI * 0.5;
        pts.push([gx + Math.cos(a) * r, gy + Math.sin(a) * r * 0.36]);
      }
      const top = [gx, gy - r * 1.48];
      const bot = [gx, gy + r * 1.38];
      for (let i = 0; i < 4; i += 1) {
        const p1 = pts[i], p2 = pts[(i + 1) % 4];
        const facing = Math.sin(spin + (i + 0.5) * Math.PI * 0.5);
        if (facing >= -0.08) {
          ctx.fillStyle = facing > 0.45 ? hiRgb : mainRgb;
          ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 1.2; ctx.stroke();
          ctx.fillStyle = facing > 0.3 ? mainRgb : darkRgb;
          ctx.beginPath(); ctx.moveTo(bot[0], bot[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p1[0], p1[1]); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,0.32)"; ctx.lineWidth = 1.0; ctx.stroke();
        }
      }
      return [gx, gy];
    };

    // World-space viewport clip + Atmospheric Boston Fog Skybox & Distant Silhouette!
    ctx.save();
    ctx.beginPath(); ctx.rect(0, wy0, W, vh); ctx.clip();
    const skyKey = g.floorNum + ":" + wy0 + ":" + H;
    if (!cachedSkyGrad || cachedSkyKey !== skyKey) {
      const sg = ctx.createLinearGradient(0, wy0, 0, H);
      sg.addColorStop(0, biome.skyTop || "#312e81");
      sg.addColorStop(0.55, biome.skyMid || "#6d28d9");
      sg.addColorStop(1, biome.skyBot || "#f59e0b");
      cachedSkyGrad = sg;
      cachedSkyKey = skyKey;
    }
    ctx.fillStyle = cachedSkyGrad;
    ctx.fillRect(0, wy0, W, vh);
    // Distant drifting low-poly sunlit sky peaks (0.22x parallax)
    const paraX = (g.camX - (ROOM_W - VIEW_W) * 0.5) * 0.22;
    for (let i = 0; i < 6; i += 1) {
      const mx = ((i * 340 + 120 - paraX + W * 2) % (W + 320)) - 160;
      const my = wy0 + vh * 0.30 + (i % 2) * 34 * sc + camLiftPx * 0.18;
      const mw = (110 + (i % 3) * 36) * sc, mh = (95 + (i % 2) * 52) * sc;
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.beginPath(); ctx.moveTo(mx, my - mh); ctx.lineTo(mx - mw, my + mh * 0.4); ctx.lineTo(mx, my + mh * 0.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(18,12,48,0.22)";
      ctx.beginPath(); ctx.moveTo(mx, my - mh); ctx.lineTo(mx + mw, my + mh * 0.4); ctx.lineTo(mx, my + mh * 0.4); ctx.closePath(); ctx.fill();
    }
    // Paper Mario layered drifting sky clouds (0.16x horizontal, 0.30x vertical parallax — seamless fill, no inner strokes)
    const cloudParaX = (g.camX - (ROOM_W - VIEW_W) * 0.5) * 0.16 + g.time * 8;
    ctx.save();
    for (let ci = 0; ci < 5; ci += 1) {
      const cxC = ((ci * 390 + 90 - cloudParaX + W * 4) % (W + 360)) - 180;
      const cyC = wy0 + (36 + (ci % 3) * 42) * sc + camLiftPx * 0.30;
      const cw = (78 + (ci % 2) * 26) * sc;
      const ch = (22 + (ci % 2) * 6) * sc;
      // Outer soft rim shadow
      ctx.fillStyle = "rgba(253,224,71,0.22)";
      ctx.beginPath();
      ctx.ellipse(cxC, cyC + 2 * sc, cw * 0.64, ch * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cxC - cw * 0.36, cyC + ch * 0.22, cw * 0.40, ch * 0.64, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cxC + cw * 0.38, cyC + ch * 0.20, cw * 0.38, ch * 0.60, 0, 0, Math.PI * 2);
      ctx.fill();
      // Main seamless sunlit cloud puffs
      ctx.fillStyle = "rgba(255,251,235,0.34)";
      ctx.beginPath();
      ctx.ellipse(cxC, cyC, cw * 0.60, ch * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cxC - cw * 0.35, cyC + ch * 0.14, cw * 0.36, ch * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cxC + cw * 0.37, cyC + ch * 0.12, cw * 0.34, ch * 0.54, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Floating Sky-Island Beveled Cliff Drop below arena floor
    const cliffH = 74 * syScale;
    ctx.fillStyle = "#334155";
    ctx.fillRect(WX(0), WY(ROOM_H), ROOM_W * sxScale, cliffH);
    ctx.fillStyle = "rgba(15,23,42,0.55)";
    ctx.beginPath(); ctx.moveTo(WX(0), WY(ROOM_H) + cliffH); ctx.lineTo(WX(ROOM_W), WY(ROOM_H)); ctx.lineTo(WX(ROOM_W), WY(ROOM_H) + cliffH); ctx.closePath(); ctx.fill();

    // Sunlit Pre-Baked Biome Floor Tile (zero per-frame soft-light readback!)
    ctx.save();
    ctx.beginPath(); ctx.rect(WX(0), WY(0), ROOM_W * sxScale, ROOM_H * syScale); ctx.clip();
    const bakedFloor = sprites.getBiomeFloorTile("f" + g.floorNum, biome.floorTint);
    const TILE_SZ = 512;
    if (bakedFloor) {
      for (let ty = 0; ty < ROOM_H; ty += TILE_SZ) {
        for (let tx = 0; tx < ROOM_W; tx += TILE_SZ) {
          const dx = WX(tx), dy = WY(ty), dw = TILE_SZ * sxScale + 1, dh = TILE_SZ * syScale + 1;
          if (dx + dw < -4 || dx > W + 4 || dy + dh < wy0 - 4 || dy > H + 4) continue;
          ctx.drawImage(bakedFloor, dx, dy, dw, dh);
        }
      }
    } else { ctx.fillStyle = "#1e293b"; ctx.fillRect(WX(0), WY(0), ROOM_W * sxScale, ROOM_H * syScale); }
    ctx.restore();

    // World-anchored floor architectural grid & center medallion for unmistakable scrolling depth
    ctx.strokeStyle = "rgba(148,163,184,0.16)"; ctx.lineWidth = 1;
    for (let gx = 256; gx < ROOM_W; gx += 256) { ctx.beginPath(); ctx.moveTo(WX(gx), WY(WALL_T)); ctx.lineTo(WX(gx), WY(ROOM_H - WALL_T)); ctx.stroke(); }
    for (let gy = 256; gy < ROOM_H; gy += 256) { ctx.beginPath(); ctx.moveTo(WX(WALL_T), WY(gy)); ctx.lineTo(WX(ROOM_W - WALL_T), WY(gy)); ctx.stroke(); }
    drawRingOn(ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 118 * sxScale, biome.accent, 0.24, 3 * sc);
    drawRingOn(ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 160 * sxScale, biome.accent, 0.14, 2 * sc);

    drawLivingBg(L, g, wy0, sxScale, syScale);
    // Floor blood-drip decals beneath bleeding / executed enemies (single save/restore pass)
    if (g.bloodPuddles && g.bloodPuddles.length > 0) {
      ctx.save();
      ctx.fillStyle = "#7f1d1d";
      ctx.strokeStyle = "#dc2626";
      ctx.lineWidth = Math.max(1, 1.4 * sc);
      for (let bi = 0; bi < g.bloodPuddles.length; bi += 1) {
        const bp = g.bloodPuddles[bi];
        ctx.globalAlpha = Math.max(0, Math.min(0.68, (bp.life / Math.max(0.1, bp.maxLife)) * 0.72));
        ctx.beginPath();
        ctx.ellipse(WX(bp.x), WY(bp.y), bp.rx * sc, bp.ry * sc, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    if (g.blinkAiming) { ctx.fillStyle = "rgba(8,24,44,0.45)"; ctx.fillRect(0, wy0, W, vh); }

    // 3D Extruded North Wall
    ctx.fillStyle = "#1c2434"; ctx.fillRect(WX(0), WY(0), ROOM_W * sxScale, WALL_T * syScale);
    ctx.fillStyle = "#101622"; ctx.fillRect(WX(0), WY(WALL_T), ROOM_W * sxScale, WALL_DEPTH * syScale);
    ctx.strokeStyle = biome.accent; ctx.lineWidth = 2; ctx.strokeRect(WX(0), WY(WALL_T), ROOM_W * sxScale, WALL_DEPTH * syScale);
    for (const [wx, wy, ww, wh] of [[WX(0), WY(ROOM_H - WALL_T), ROOM_W * sxScale, WALL_T * syScale + 8], [WX(0), WY(0), WALL_T * sxScale, ROOM_H * syScale], [WX(ROOM_W - WALL_T), WY(0), WALL_T * sxScale + 8, ROOM_H * syScale]]) {
      ctx.fillStyle = "#141a26"; ctx.fillRect(wx, wy, ww, wh);
      ctx.strokeStyle = biome.accent; ctx.lineWidth = 2; ctx.strokeRect(wx, wy, ww, wh);
    }

    // Doors
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `700 ${L.fXs}px ui-sans-serif, system-ui, sans-serif`;
    for (let d = 0; d < 4; d += 1) {
      if (!(rm.doors & (1 << d))) continue;
      let dx = 0, dy = 0, dw = 0, dh = 0, lx = 0, ly = 0;
      if (d === 0) { dx = WX(ROOM_W * 0.5 - DOOR_W * 0.5); dy = WY(0); dw = DOOR_W * sxScale; dh = (WALL_T + WALL_DEPTH * 0.5) * syScale; lx = WX(ROOM_W * 0.5); ly = WY(WALL_T + WALL_DEPTH + 14); }
      else if (d === 2) { dx = WX(ROOM_W * 0.5 - DOOR_W * 0.5); dy = WY(ROOM_H - WALL_T); dw = DOOR_W * sxScale; dh = WALL_T * syScale; lx = WX(ROOM_W * 0.5); ly = WY(ROOM_H - WALL_T - 26); }
      else if (d === 1) { dx = WX(ROOM_W - WALL_T); dy = WY(ROOM_H * 0.5 - DOOR_W * 0.5); dw = WALL_T * sxScale; dh = DOOR_W * syScale; lx = WX(ROOM_W - WALL_T - 44); ly = WY(ROOM_H * 0.5); }
      else { dx = WX(0); dy = WY(ROOM_H * 0.5 - DOOR_W * 0.5); dw = WALL_T * sxScale; dh = DOOR_W * syScale; lx = WX(WALL_T + 44); ly = WY(ROOM_H * 0.5); }
      const nrm = g.rooms[g.roomY + content.DY[d]] && g.rooms[g.roomY + content.DY[d]][g.roomX + content.DX[d]];
      const bossSealed = Boolean(nrm && nrm.type === ROOM_BOSS && (g.floorSealsBroken || 0) < (g.floorSealsRequired || 0));
      const isSealDoor = Boolean(nrm && nrm.hasSeal && !nrm.sealBroken);
      const isEliteDoor = Boolean(nrm && nrm.isEliteRoom && !nrm.cleared);
      const dc = !rm.cleared ? "#dc2626" : (bossSealed ? "#f59e0b" : (isSealDoor ? "#22d3ee" : (isEliteDoor ? "#facc15" : (nrm && nrm.type === ROOM_BOSS ? "#ef4444" : (nrm && nrm.type === ROOM_TREASURE ? "#facc15" : (nrm && nrm.type === ROOM_SHOP ? "#38bdf8" : (nrm && nrm.type === ROOM_FORGE ? "#f97316" : (nrm && nrm.type === ROOM_SHRINE ? "#c084fc" : (nrm && nrm.type === ROOM_HEAL ? "#34d399" : "#10b981")))))))));
      ctx.fillStyle = dc; ctx.globalAlpha = rm.cleared ? 0.52 : 0.38; ctx.fillRect(dx, dy, dw, dh);
      ctx.globalAlpha = 1; ctx.strokeStyle = dc; ctx.lineWidth = 2.5; ctx.strokeRect(dx, dy, dw, dh);
      if (rm.cleared && nrm) {
        ctx.fillStyle = dc;
        const dLbl = bossSealed ? (`SEALED ${g.floorSealsBroken}/${g.floorSealsRequired}`) : (isSealDoor ? "♦ SEAL" : (isEliteDoor ? "★ ELITE" : (nrm.type === ROOM_BOSS ? "BOSS" : (nrm.type === ROOM_TREASURE ? "RELIC" : (nrm.type === ROOM_SHOP ? "SHOP" : (nrm.type === ROOM_FORGE ? "FORGE" : (nrm.type === ROOM_SHRINE ? "SHRINE" : (nrm.type === ROOM_HEAL ? "✚ HEAL" : "NEXT"))))))));
        ctx.fillText(dLbl, lx, ly);
      }
    }

    // Gaps (always flat on z=0 floor; pads moved into depth-sorted pass for multi-height support)
    for (const gp of rm.gaps) {
      ctx.fillStyle = "#04060e"; ctx.fillRect(WX(gp.x), WY(gp.y), gp.w * sxScale, gp.h * syScale);
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2; ctx.strokeRect(WX(gp.x), WY(gp.y), gp.w * sxScale, gp.h * syScale);
      ctx.fillStyle = "#38bdf8"; ctx.fillText(engine.hasMechanic("glide") ? "GLIDE" : "JUMP", WX(gp.x + gp.w * 0.5), WY(gp.y + gp.h * 0.5));
    }

    // Objective Mini-Game Ground Zone (KOTH flat circle) & Room Floor Rings
    const rigAtlas = sprites.get("hero-rig-atlas");
    const cardAtlas = sprites.get("card-art-atlas");
    if (rm.type === ROOM_COMBAT && !rm.cleared && rm.objType === OBJ_KOTH) {
      const kx = WX(rm.kothX), ky = WY(rm.kothY), kr = rm.kothR * sxScale;
      const pIn = Math.hypot(g.px - rm.kothX, g.py - rm.kothY) <= rm.kothR;
      const contested = g.enemies.some((e) => e.spawnT <= 0 && Math.hypot(e.x - rm.kothX, e.y - rm.kothY) <= rm.kothR);
      const kCol = contested ? "#f97316" : (pIn ? "#facc15" : "#38bdf8");
      const pulse = 0.92 + 0.08 * Math.sin(g.time * 5);
      ctx.save(); ctx.globalAlpha = pIn ? 0.18 : 0.10; ctx.fillStyle = kCol;
      ctx.beginPath(); ctx.arc(kx, ky, kr, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      drawRingOn(ctx, kx, ky, kr * pulse, kCol, 0.92, 5 * sc);
      drawRingOn(ctx, kx, ky, kr * (0.2 + 0.8 * Math.min(1, rm.objProg / Math.max(1, rm.objMax))), "#facc15", 0.55, 3 * sc);
      ctx.fillStyle = kCol;
      ctx.fillText(contested ? "CONTESTED!" : (pIn ? `CAPTURING ${Math.round(rm.objProg)}%` : "HOLD HILL"), kx, ky - kr - 18 * sc);
    }
    if (rm.type === ROOM_TREASURE && !rm.rewardTaken) {
      drawGlowOn(ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 86 * sc, "#facc15", 0.42);
      drawRingOn(ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 50 * sc, "#fde047", 0.88, 5 * sc);
    }
    if (rm.type === ROOM_SHOP) { drawGlowOn(ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 82 * sc, "#38bdf8", 0.52); drawRingOn(ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 48 * sc, "#38bdf8", 0.85, 5 * sc); ctx.fillStyle = "#38bdf8"; ctx.fillText("[A] MERCHANT", WX(ROOM_W * 0.5), WY(ROOM_H * 0.5 - 68)); }
    else if (rm.type === ROOM_FORGE) { drawGlowOn(ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 84 * sc, "#f97316", 0.58); drawRingOn(ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 50 * sc, "#f97316", 0.86, 5 * sc); ctx.fillStyle = "#f97316"; ctx.fillText("[A] FORGE ANVIL", WX(ROOM_W * 0.5), WY(ROOM_H * 0.5 - 68)); }
    else if (rm.type === ROOM_SHRINE && !rm.rewardTaken && !rm.shrineActive) { drawGlowOn(ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 86 * sc, "#c084fc", 0.58); drawRingOn(ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 52 * sc, "#c084fc", 0.86, 5 * sc); ctx.fillStyle = "#c084fc"; ctx.fillText("CHALLENGE SHRINE", WX(ROOM_W * 0.5), WY(ROOM_H * 0.5 - 68)); }
    else if (rm.type === ROOM_HEAL) {
      const hx = WX(ROOM_W * 0.5), hy = WY(ROOM_H * 0.5);
      const active = !rm.rewardTaken;
      const pulse = active ? (0.94 + 0.08 * Math.sin(g.time * 4.2)) : 1;
      // Floor sanctuary dais & emerald aura halo
      if (active) {
        drawGlowOn(ctx, hx, hy, 118 * sc * pulse, "#10b981", 0.44);
        drawRingOn(ctx, hx, hy, 82 * sc * pulse, "#34d399", 0.72, 4 * sc);
        if ((rm.healStandT || 0) > 0.01) {
          const pct = Math.min(1, rm.healStandT / 0.85);
          ctx.save();
          ctx.strokeStyle = "#fef08a";
          ctx.lineWidth = Math.max(3, 5 * sc);
          ctx.beginPath();
          ctx.arc(hx, hy, 64 * sc, -Math.PI * 0.5, -Math.PI * 0.5 + pct * Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.save();
      ctx.fillStyle = active ? "#064e3b" : "#1e293b";
      ctx.strokeStyle = active ? "#34d399" : "#475569";
      ctx.lineWidth = Math.max(1.5, 2.5 * sc);
      ctx.beginPath(); ctx.ellipse(hx, hy + 8 * sc, 48 * sc, 20 * sc, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // 2.5D Restoration Pillar column
      const pw = 28 * sc, ph = 68 * sc;
      ctx.fillStyle = active ? "#0f766e" : "#334155";
      ctx.fillRect(hx - pw * 0.5, hy - ph, pw, ph + 8 * sc);
      ctx.strokeRect(hx - pw * 0.5, hy - ph, pw, ph + 8 * sc);
      // Glowing inner crystal strip
      ctx.fillStyle = active ? "#6ee7b7" : "#475569";
      ctx.fillRect(hx - pw * 0.2, hy - ph + 8 * sc, pw * 0.4, ph - 10 * sc);
      // Pillar cap
      ctx.fillStyle = active ? "#d1fae5" : "#64748b";
      ctx.beginPath(); ctx.ellipse(hx, hy - ph, 20 * sc, 8 * sc, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Floating emerald cross emblem when active
      if (active) {
        const fy = hy - ph - 26 * sc + Math.sin(g.time * 3.6) * 5 * sc;
        ctx.fillStyle = "#6ee7b7";
        ctx.fillRect(hx - 4 * sc, fy - 12 * sc, 8 * sc, 24 * sc);
        ctx.fillRect(hx - 12 * sc, fy - 4 * sc, 24 * sc, 8 * sc);
        ctx.fillStyle = "#a7f3d0";
        ctx.fillText(g.hp < g.maxHp ? "[A] HEAL ALTAR" : "[A] +15 SHIELD", hx, hy - ph - 52 * sc);
      } else {
        ctx.fillStyle = "#64748b";
        ctx.fillText("ALTAR DEPLETED", hx, hy - ph - 24 * sc);
      }
      ctx.restore();
    }
    if (rm.bossDrop && rm.bossDrop.active && !rm.bossDrop.claimed) {
      const bd = rm.bossDrop, pw = FLOOR_POWERUPS[bd.powerupId] || FLOOR_POWERUPS[0];
      drawGlowOn(ctx, WX(bd.x), WY(bd.y), 92 * sc, pw.color, 0.48);
      drawRingOn(ctx, WX(bd.x), WY(bd.y), 52 * sc, "#fde047", 0.92, 5 * sc);
    }
    if (rm.portal && rm.portal.active) {
      const pt = rm.portal, cxp = WX(pt.x), cyp = WY(pt.y);
      const pulse = 0.9 + 0.1 * Math.sin(g.time * 5);
      drawGlowOn(ctx, cxp, cyp - 36 * sc, 118 * sc * pulse, "#a855f7", 0.45);
    }
    for (const sw of g.shocks) { drawRingOn(ctx, WX(sw.x), WY(sw.y), sw.r * sxScale, sw.color, 0.9, 14 * sc); drawRingOn(ctx, WX(sw.x), WY(sw.y), (sw.r - 4) * sxScale, "#fff", 0.72, 4 * sc); }

    // === z=0 FLOOR SHADOW PASS (never overwrites platforms or pillars!) ===
    for (const pl of rm.plats) {
      if (pl.floating) {
        const shrink = Math.max(0.55, 1 - pl.z / 520);
        const sw = pl.w * shrink, sh = pl.h * shrink;
        const sx0 = pl.x + (pl.w - sw) * 0.5, sy0 = pl.y + (pl.h - sh) * 0.5;
        ctx.fillStyle = "rgba(8,10,24," + (0.28 * shrink).toFixed(2) + ")";
        ctx.beginPath();
        ctx.moveTo(WX(sx0) + 8, WY(sy0) + 12);
        ctx.lineTo(WX(sx0 + sw) + 8, WY(sy0) + 12);
        ctx.lineTo(WX(sx0 + sw) + 8, WY(sy0 + sh) + 12);
        ctx.lineTo(WX(sx0) + 8, WY(sy0 + sh) + 12);
        ctx.closePath();
        ctx.fill();
      } else {
        drawBoxShadow(pl.x, pl.y, pl.w, pl.h);
      }
    }
    for (const pl of rm.pillars) drawBoxShadow(pl.x, pl.y, pl.w, pl.h);
    if (rm.portal && rm.portal.active) {
      drawBoxShadow(rm.portal.x - 66, rm.portal.y - 26, 28, 52);
      drawBoxShadow(rm.portal.x + 38, rm.portal.y - 26, 28, 52);
    }
    const heroGz = engine.groundZAt(rm, g.px, g.py, g.pz);
    const heroAirH = Math.max(0, g.pz - heroGz);
    const [pex, pey] = P3(g.px, g.py, g.pz);
    const [shxP, shyP] = P3(g.px, g.py, heroGz);
    if (heroGz <= 0.5) {
      const altScale = Math.max(0.42, 1 - heroAirH / 220);
      ctx.fillStyle = `rgba(2,4,10,${(0.55 * altScale).toFixed(2)})`;
      ctx.beginPath(); ctx.ellipse(shxP, shyP + 26 * sc, 32 * sc * altScale, 9 * sc * altScale, 0, 0, Math.PI * 2); ctx.fill();
    }

    // === 2.5D TOPOLOGICAL DEPTH-SORTED WORLD PASS ===
    const depthItems = [];
    let orderSeq = 0;

    // Elevated Solid & Floating 2D Architectural Platforms (pre-baked biome textures + hover thrusters)
    for (const pl of rm.plats) {
      const zBase = pl.floating ? Math.max(0, pl.z - (pl.thick || 26)) : 0;
      const sb = getBoxScreenBounds(pl.x, pl.y, pl.w, pl.h, zBase, pl.z);
      depthItems.push({
        kind: "box", x0: pl.x, y0: pl.y, x1: pl.x + pl.w, y1: pl.y + pl.h, z0: zBase, z1: pl.z,
        sxMin: sb.sxMin, sxMax: sb.sxMax, syMin: sb.syMin, syMax: sb.syMax, order: orderSeq++,
        draw: () => {
          const tier = pl.z >= 180 ? 2 : (pl.z >= 100 ? 1 : 0);
          const topC = tier === 2 ? "#9333ea" : (tier === 1 ? "#0284c7" : "#059669");
          const frontC = tier === 2 ? "#581c87" : (tier === 1 ? "#1e3a8a" : "#065f46");
          const sideC = tier === 2 ? "#3b0764" : (tier === 1 ? "#172554" : "#064e3b");
          const trimC = tier === 2 ? "#fde047" : (tier === 1 ? "#67e8f9" : "#a7f3d0");
          const texPack = sprites.getPlatformTextures ? sprites.getPlatformTextures("f" + g.floorNum, tier, biome.accent, trimC) : null;
          // Hover-crystal anti-gravity thruster pods underneath floating 2D platforms
          if (pl.floating) {
            const thrPulse = 0.72 + 0.28 * Math.sin(g.time * 8 + pl.x * 0.03);
            const thrCol = tier === 2 ? "#fde047" : "#67e8f9";
            for (const fx of [0.20, 0.80]) {
              const [thx, thy] = P3(pl.x + pl.w * fx, pl.y + pl.h * 0.92, zBase);
              ctx.save();
              ctx.fillStyle = thrCol;
              ctx.globalAlpha = 0.34 * thrPulse;
              ctx.beginPath();
              ctx.moveTo(thx - 10 * sc, thy);
              ctx.lineTo(thx + 10 * sc, thy);
              ctx.lineTo(thx, thy + 24 * sc * thrPulse);
              ctx.closePath();
              ctx.fill();
              ctx.globalAlpha = 0.95;
              ctx.fillStyle = "#334155";
              ctx.strokeStyle = trimC;
              ctx.lineWidth = Math.max(1, 1.5 * sc);
              ctx.fillRect(thx - 9 * sc, thy - 4 * sc, 18 * sc, 6 * sc);
              ctx.strokeRect(thx - 9 * sc, thy - 4 * sc, 18 * sc, 6 * sc);
              ctx.restore();
            }
          }
          drawFacetedBox3D(pl.x, pl.y, pl.w, pl.h, pl.z, topC, frontC, sideC, trimC, true, zBase, texPack);
          if (pl.floating) {
            const [t0x, t0y] = P3(pl.x + 4, pl.y + 4, pl.z);
            const [t1x, t1y] = P3(pl.x + pl.w - 4, pl.y + 4, pl.z);
            ctx.strokeStyle = "rgba(255,255,255,0.72)";
            ctx.lineWidth = Math.max(1.5, 2 * sc);
            ctx.beginPath(); ctx.moveTo(t0x, t0y); ctx.lineTo(t1x, t1y); ctx.stroke();
          }
          if (pl.label && !pl.moveAxis) {
            const [fLx, fLy] = P3(pl.x + pl.w * 0.5, pl.y + pl.h, (zBase + pl.z) * 0.5);
            ctx.save();
            ctx.fillStyle = "rgba(8,12,24,0.78)";
            ctx.fillRect(fLx - 42 * sc, fLy - 7 * sc, 84 * sc, 14 * sc);
            ctx.fillStyle = trimC;
            ctx.fillText(pl.label, fLx, fLy);
            ctx.restore();
          } else if (pl.moveAxis) {
            const [fLx, fLy] = P3(pl.x + pl.w * 0.5, pl.y + pl.h, (zBase + pl.z) * 0.5);
            ctx.save();
            ctx.fillStyle = "rgba(8,12,24,0.82)";
            ctx.fillRect(fLx - 50 * sc, fLy - 7 * sc, 100 * sc, 14 * sc);
            ctx.fillStyle = "#fef9c3";
            ctx.fillText(pl.label ? ("◄ " + pl.label + " ►") : (pl.moveAxis === "x" ? "◄ ►" : "▲ ▼"), fLx, fLy);
            ctx.restore();
          }
        },
      });
    }

    // 3D Stepped Staircases & Upper/Lower Room Archways (multi-layer 3D dungeons!)
    if (rm.stairUp) {
      const st = rm.stairUp;
      const [sxS, syS] = P3(st.x, st.y, st.z);
      depthItems.push({
        kind: "entity", y: st.y, z: st.z + 20,
        sxMin: sxS - 56 * sc, sxMax: sxS + 56 * sc, syMin: syS - 96 * sc, syMax: syS + 28 * sc, order: orderSeq++,
        draw: () => {
          const open = rm.cleared;
          const col = open ? "#38bdf8" : "#ef4444";
          const hi = open ? "#fde047" : "#fca5a5";
          const pulse = 0.88 + 0.12 * Math.sin(g.time * 6);
          drawGlowOn(ctx, sxS, syS - 22 * sc, 54 * sc * pulse, col, open ? 0.56 : 0.30);
          // 4 ascending stone/brass steps
          for (let stepI = 0; stepI < 4; stepI += 1) {
            const sw = (54 - stepI * 6) * sc;
            const sh = 7 * sc;
            const syStep = syS + (8 - stepI * 9) * sc;
            ctx.fillStyle = stepI % 2 === 0 ? "#475569" : "#334155";
            ctx.strokeStyle = hi;
            ctx.lineWidth = Math.max(1, 1.5 * sc);
            ctx.fillRect(sxS - sw * 0.5, syStep, sw, sh);
            ctx.strokeRect(sxS - sw * 0.5, syStep, sw, sh);
          }
          // Glowing stairwell doorway arch
          ctx.strokeStyle = col;
          ctx.lineWidth = Math.max(2.5, 4 * sc);
          ctx.strokeRect(sxS - 22 * sc, syS - 64 * sc, 44 * sc, 42 * sc);
          ctx.fillStyle = open ? "rgba(56,189,248,0.34)" : "rgba(239,68,68,0.28)";
          ctx.fillRect(sxS - 20 * sc, syS - 62 * sc, 40 * sc, 38 * sc);
          ctx.fillStyle = hi;
          ctx.fillText(open ? `▲ L${st.targetZ + 1} STAIRS` : "▲ LOCKED", sxS, syS - 76 * sc);
        },
      });
    }
    if (rm.stairDown) {
      const sd = rm.stairDown;
      const [dxS, dyS] = P3(sd.x, sd.y, 0);
      depthItems.push({
        kind: "entity", y: sd.y, z: 2,
        sxMin: dxS - 48 * sc, sxMax: dxS + 48 * sc, syMin: dyS - 48 * sc, syMax: dyS + 32 * sc, order: orderSeq++,
        draw: () => {
          const open = rm.cleared;
          const col = open ? "#facc15" : "#64748b";
          ctx.fillStyle = "#090d16";
          ctx.strokeStyle = col;
          ctx.lineWidth = Math.max(2, 3 * sc);
          ctx.fillRect(dxS - 32 * sc, dyS - 22 * sc, 64 * sc, 44 * sc);
          ctx.strokeRect(dxS - 32 * sc, dyS - 22 * sc, 64 * sc, 44 * sc);
          for (let stepI = 0; stepI < 4; stepI += 1) {
            ctx.fillStyle = stepI === 3 ? "#020617" : "#334155";
            ctx.fillRect(dxS - 28 * sc, dyS - 18 * sc + stepI * 9 * sc, 56 * sc, 7 * sc);
          }
          ctx.fillStyle = col;
          ctx.fillText(open ? `▼ L${sd.targetZ + 1} STAIRS` : "▼ LOCKED", dxS, dyS - 34 * sc);
        },
      });
    }

    // Multi-Height Paper Mario Accordion Spring Pads
    if (rm.pads) {
      for (const pd of rm.pads) {
        const pdZ = pd.z || 0;
        const [pdx, pdy] = P3(pd.x, pd.y, pdZ);
        depthItems.push({
          kind: "entity", y: pd.y, z: pdZ + 2,
          sxMin: pdx - pd.r * 1.4 * sc, sxMax: pdx + pd.r * 1.4 * sc,
          syMin: pdy - pd.r * 1.4 * sc, syMax: pdy + pd.r * sc, order: orderSeq++,
          draw: () => {
            const pulse = 0.88 + 0.12 * Math.sin(g.time * 6);
            const pop = pd.bounceT > 0 ? Math.sin((pd.bounceT / 0.28) * Math.PI) * 14 * sc : 0;
            const topY = pdy - 6 * sc - pop;
            drawGlowOn(ctx, pdx, topY, pd.r * 1.42 * sc * pulse, "#facc15", 0.52);
            // Brass accordion spring coils
            ctx.strokeStyle = "#fde047";
            ctx.lineWidth = Math.max(1.5, 2.2 * sc);
            ctx.beginPath();
            ctx.ellipse(pdx, pdy + 3 * sc, pd.r * 0.62 * sc, pd.r * 0.24 * sc, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(pdx, (pdy + topY) * 0.5, pd.r * 0.72 * sc, pd.r * 0.28 * sc, 0, 0, Math.PI * 2);
            ctx.stroke();
            drawDiscOn(ctx, pdx, topY, pd.r * 0.82 * sc * pulse, "#f59e0b", 0.92);
            drawRingOn(ctx, pdx, topY, pd.r * 0.92 * sc * pulse, "#fef08a", 0.98, Math.max(2, 4 * sc));
            ctx.fillStyle = "#fef9c3";
            ctx.fillText("▲ UP", pdx, topY);
          },
        });
      }
    }

    // Sky-Anchor Jump Crystals (floating grapple points to higher 2D platforms & aerial combat)
    if (rm.skyAnchors) {
      for (let ai = 0; ai < rm.skyAnchors.length; ai += 1) {
        const anc = rm.skyAnchors[ai];
        const [ax, ay] = P3(anc.x, anc.y, anc.z);
        const [agx, agy] = P3(anc.x, anc.y, 0);
        const ready = !(anc.cooldown > 0);
        const isHover = g.hoverSkyAnchorIdx === ai;
        depthItems.push({
          kind: "entity", y: anc.y, z: anc.z,
          sxMin: ax - 50 * sc, sxMax: ax + 50 * sc, syMin: ay - 62 * sc, syMax: Math.max(ay, agy) + 42 * sc, order: orderSeq++,
          draw: () => {
            const pulse = 0.88 + 0.12 * Math.sin(g.time * 7 + ai);
            // Ground footprint ring + altitude tether so height & landing position read instantly
            ctx.save();
            ctx.strokeStyle = ready ? "rgba(103,232,249,0.34)" : "rgba(100,116,139,0.22)";
            ctx.lineWidth = Math.max(1.2, 1.8 * sc);
            ctx.setLineDash([4 * sc, 5 * sc]);
            ctx.beginPath(); ctx.moveTo(agx, agy); ctx.lineTo(ax, ay + 14 * sc); ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = ready ? "rgba(56,189,248,0.16)" : "rgba(15,23,42,0.18)";
            ctx.beginPath(); ctx.ellipse(agx, agy, 20 * sc, 8 * sc, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = ready ? "rgba(103,232,249,0.52)" : "rgba(71,85,105,0.35)";
            ctx.lineWidth = Math.max(1, 1.5 * sc);
            ctx.beginPath(); ctx.ellipse(agx, agy, 20 * sc, 8 * sc, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
            if (ready) {
              drawGlowOn(ctx, ax, ay, (isHover ? 58 : 44) * sc * pulse, isHover ? "#fde047" : "#38bdf8", isHover ? 0.72 : 0.54);
              drawRingOn(ctx, ax, ay, anc.r * 0.92 * sc * pulse, isHover ? "#fde047" : "#67e8f9", 0.90, Math.max(2, 3.0 * sc));
              drawFacetedGem3D(anc.x, anc.y, anc.z, isHover ? 21 : 18, "#38bdf8", "#e0f2fe", "#0369a1", g.time * 2.8 + ai * 0.7);
              if (!isHover) {
                ctx.fillStyle = "#bae6fd";
                ctx.fillText("JUMP", ax, ay - 34 * sc);
              }
            } else {
              drawRingOn(ctx, ax, ay, anc.r * 0.68 * sc, "#475569", 0.50, Math.max(1.5, 2 * sc));
              drawFacetedGem3D(anc.x, anc.y, anc.z, 13, "#475569", "#94a3b8", "#1e293b", g.time * 1.1 + ai);
            }
          },
        });
      }
    }

    // Golden Spinning Paper Mario Sky-Coins along jump arcs
    if (rm.skyCoins) {
      for (const scoin of rm.skyCoins) {
        if (scoin.taken) continue;
        const bob = Math.sin(g.time * 4.5 + scoin.x * 0.02) * 5;
        const [cxC, cyC] = P3(scoin.x, scoin.y, scoin.z + bob);
        depthItems.push({
          kind: "entity", y: scoin.y, z: scoin.z,
          sxMin: cxC - 20 * sc, sxMax: cxC + 20 * sc, syMin: cyC - 20 * sc, syMax: cyC + 20 * sc, order: orderSeq++,
          draw: () => {
            const wScale = Math.max(0.28, Math.abs(Math.cos(g.time * 4 + scoin.x * 0.02)));
            const rad = 11 * sc;
            drawGlowOn(ctx, cxC, cyC, 22 * sc, "#fde047", 0.34);
            ctx.fillStyle = "#facc15";
            ctx.strokeStyle = "#fef9c3";
            ctx.lineWidth = Math.max(1.2, 2 * sc);
            ctx.beginPath();
            ctx.ellipse(cxC, cyC, rad * wScale, rad, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          },
        });
      }
    }

    // Tall Impassable Cover Pillars (pre-baked riveted steel texture)
    for (const pl of rm.pillars) {
      const sb = getBoxScreenBounds(pl.x, pl.y, pl.w, pl.h, 0, pl.height);
      depthItems.push({
        kind: "box", x0: pl.x, y0: pl.y, x1: pl.x + pl.w, y1: pl.y + pl.h, z0: 0, z1: pl.height,
        sxMin: sb.sxMin, sxMax: sb.sxMax, syMin: sb.syMin, syMax: sb.syMax, order: orderSeq++,
        draw: () => {
          const pTex = sprites.getPillarTextures ? sprites.getPillarTextures("f" + g.floorNum, biome.accent) : null;
          const info = drawFacetedBox3D(pl.x, pl.y, pl.w, pl.h, pl.height, "#475569", "#1e293b", "#0f172a", "#cbd5e1", true, 0, pTex);
          ctx.strokeStyle = "rgba(251,113,133,0.62)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(info.cx - 14 * sc, info.cy - 10 * sc); ctx.lineTo(info.cx + 14 * sc, info.cy + 10 * sc);
          ctx.moveTo(info.cx + 14 * sc, info.cy - 10 * sc); ctx.lineTo(info.cx - 14 * sc, info.cy + 10 * sc); ctx.stroke();
        },
      });
    }

    // Relay Beacons
    if (rm.type === ROOM_COMBAT && !rm.cleared && rm.objType === OBJ_BEACONS) {
      for (const b of rm.beacons) {
        const bx = WX(b.x), by = WY(b.y);
        depthItems.push({
          kind: "entity", y: b.y, z: 0,
          sxMin: bx - 44 * sc, sxMax: bx + 44 * sc, syMin: by - 66 * sc, syMax: by + 44 * sc, order: orderSeq++,
          draw: () => {
            const bc = b.active ? "#34d399" : "#38bdf8";
            drawGlowOn(ctx, bx, by, (b.active ? 54 : 44 + 8 * Math.sin(g.time * 6)) * sc, bc, b.active ? 0.5 : 0.36);
            drawRingOn(ctx, bx, by, (b.active ? 42 : 48) * sc, bc, 0.9, 4 * sc);
            if (rigAtlas) ctx.drawImage(rigAtlas, 2 * 128, 6 * 128, 128, 128, bx - 38 * sc, by - 48 * sc, 76 * sc, 76 * sc);
            ctx.fillStyle = bc;
            ctx.fillText(b.active ? "ONLINE" : "ACTIVATE", bx, by - 58 * sc);
          },
        });
      }
    }

    // Treasure Gem, Lore Relic Crystal, Boss Drop Crystal
    if (rm.type === ROOM_TREASURE && !rm.rewardTaken) {
      const [gx, gy] = P3(ROOM_W * 0.5, ROOM_H * 0.5, 42);
      depthItems.push({
        kind: "entity", y: ROOM_H * 0.5, z: 42,
        sxMin: gx - 40 * sc, sxMax: gx + 40 * sc, syMin: gy - 60 * sc, syMax: gy + 40 * sc, order: orderSeq++,
        draw: () => {
          drawFacetedGem3D(ROOM_W * 0.5, ROOM_H * 0.5, 42, 26, "#38bdf8", "#bae6fd", "#0369a1", g.time * 2.1);
          ctx.fillStyle = "#fde047"; ctx.fillText("[A] RELIC + GEAR", WX(ROOM_W * 0.5), WY(ROOM_H * 0.5 - 82));
        },
      });
    }
    if (rm.lorePuzzle && rm.lorePuzzle.active && !rm.lorePuzzle.collected) {
      const lp = rm.lorePuzzle;
      const [lx, ly] = P3(lp.x, lp.y, lp.z);
      depthItems.push({
        kind: "entity", y: lp.y, z: lp.z + 44,
        sxMin: lx - 56 * sc, sxMax: lx + 56 * sc, syMin: ly - 104 * sc, syMax: ly + 28 * sc, order: orderSeq++,
        draw: () => {
          drawGlowOn(ctx, lx, ly - 24 * sc, 72 * sc, "#fde047", 0.62);
          drawFacetedGem3D(lp.x, lp.y, lp.z + 44, 28, "#facc15", "#fef9c3", "#b45309", g.time * 2.5);
          ctx.fillStyle = "#fef08a"; ctx.fillText("LORE RELIC [A]", lx, ly - 92 * sc);
        },
      });
    }
    if (rm.bossDrop && rm.bossDrop.active && !rm.bossDrop.claimed) {
      const bd = rm.bossDrop, pw = FLOOR_POWERUPS[bd.powerupId] || FLOOR_POWERUPS[0];
      const [bx, by] = P3(bd.x, bd.y, 44);
      depthItems.push({
        kind: "entity", y: bd.y, z: 44,
        sxMin: bx - 48 * sc, sxMax: bx + 48 * sc, syMin: by - 68 * sc, syMax: by + 44 * sc, order: orderSeq++,
        draw: () => {
          drawFacetedGem3D(bd.x, bd.y, 44, 30, pw.color, "#fef9c3", "#6d28d9", g.time * 2.4);
          ctx.fillStyle = "#fef08a"; ctx.fillText(`[A] ${pw.name.toUpperCase()}`, WX(bd.x), WY(bd.y - 96));
        },
      });
    }

    // Portal Archway: Left Pillar, Right Pillar, Center Vortex, Overhead Lintel
    if (rm.portal && rm.portal.active) {
      const pt = rm.portal, cxp = WX(pt.x), cyp = WY(pt.y);
      const pulse = 0.9 + 0.1 * Math.sin(g.time * 5);
      const lpSb = getBoxScreenBounds(pt.x - 66, pt.y - 26, 28, 52, 0, 118);
      depthItems.push({
        kind: "box", x0: pt.x - 66, y0: pt.y - 26, x1: pt.x - 38, y1: pt.y + 26, z0: 0, z1: 118,
        sxMin: lpSb.sxMin, sxMax: lpSb.sxMax, syMin: lpSb.syMin, syMax: lpSb.syMax, order: orderSeq++,
        draw: () => { drawFacetedBox3D(pt.x - 66, pt.y - 26, 28, 52, 118, "#64748b", "#334155", "#1e293b", "#fde047", true, 0); },
      });
      const rpSb = getBoxScreenBounds(pt.x + 38, pt.y - 26, 28, 52, 0, 118);
      depthItems.push({
        kind: "box", x0: pt.x + 38, y0: pt.y - 26, x1: pt.x + 66, y1: pt.y + 26, z0: 0, z1: 118,
        sxMin: rpSb.sxMin, sxMax: rpSb.sxMax, syMin: rpSb.syMin, syMax: rpSb.syMax, order: orderSeq++,
        draw: () => { drawFacetedBox3D(pt.x + 38, pt.y - 26, 28, 52, 118, "#64748b", "#334155", "#1e293b", "#fde047", true, 0); },
      });
      depthItems.push({
        kind: "entity", y: pt.y, z: 42,
        sxMin: cxp - 46 * sc, sxMax: cxp + 46 * sc, syMin: cyp - 88 * sc, syMax: cyp + 4 * sc, order: orderSeq++,
        draw: () => {
          drawDiscOn(ctx, cxp, cyp - 42 * sc, 42 * sc * pulse, "rgba(126,34,206,0.72)", 0.9);
          drawRingOn(ctx, cxp, cyp - 42 * sc, 44 * sc * pulse, "#facc15", 0.96, 6 * sc);
          drawRingOn(ctx, cxp, cyp - 42 * sc, 28 * sc * (2 - pulse), "#38bdf8", 0.94, 4 * sc);
        },
      });
      const lnSb = getBoxScreenBounds(pt.x - 74, pt.y - 28, 148, 56, 112, 134);
      depthItems.push({
        kind: "box", x0: pt.x - 74, y0: pt.y - 28, x1: pt.x + 74, y1: pt.y + 28, z0: 112, z1: 134,
        sxMin: lnSb.sxMin, sxMax: lnSb.sxMax, syMin: lnSb.syMin, syMax: lnSb.syMax, order: orderSeq++,
        draw: () => {
          const info = drawFacetedBox3D(pt.x - 74, pt.y - 28, 148, 56, 134, "#94a3b8", "#475569", "#334155", "#fde047", true, 112);
          ctx.fillStyle = "#fef08a"; ctx.fillText(`[A] ASCEND -> FLOOR ${pt.targetFloor}`, info.cx, info.cy - 20 * sc);
        },
      });
    }

    // Crates
    for (const c of g.crates) {
      const cx = WX(c.x), cy = WY(c.y), s = 48 * sc;
      depthItems.push({
        kind: "entity", y: c.y, z: 0,
        sxMin: cx - s * 0.5, sxMax: cx + s * 0.5, syMin: cy - s * 0.5, syMax: cy + s * 0.5, order: orderSeq++,
        draw: () => {
          ctx.fillStyle = c.hitFlash > 0 ? "#fff" : (c.kind === CRATE_GOLD ? "#ca8a04" : "#b91c1c");
          ctx.fillRect(cx - s * 0.5, cy - s * 0.5, s, s);
          ctx.strokeStyle = c.kind === CRATE_GOLD ? "#facc15" : "#fb923c"; ctx.lineWidth = 2.5;
          ctx.strokeRect(cx - s * 0.5, cy - s * 0.5, s, s);
          ctx.fillStyle = "#fff"; ctx.fillText(c.kind === CRATE_GOLD ? "G" : "TNT", cx, cy);
        },
      });
    }

    // Flat floor pickups drawn in ground pass (+ magnetic vacuum glow trails on room clear)
    for (let ki = 0; ki < g.pickups.length; ki += 1) {
      const pk = g.pickups[ki];
      const pxS = WX(pk.x), pyS = WY(pk.y);
      const pCol = pk.kind === 0 ? "#facc15" : "#34d399";
      if (pk.vacuum) {
        drawGlowOn(ctx, pxS, pyS, 20 * sc, pCol, 0.55);
        ctx.save();
        ctx.strokeStyle = pCol;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = Math.max(1.5, 2.5 * sc);
        ctx.beginPath(); ctx.moveTo(pxS, pyS); ctx.lineTo(WX(g.px), WY(g.py)); ctx.stroke();
        ctx.restore();
      }
      drawDiscOn(ctx, pxS, pyS, (pk.vacuum ? 10.5 : 9) * sc, pCol, 1);
    }

    // Enemies + Flying Creatures (3D altitude, shadows, dive-bomb/dash telegraphs) + Status badges
    let bossRef = null;
    for (const e of g.enemies) {
      if (e.kind >= 7) bossRef = e;
      const ez = e.isFlying ? (e.z || 0) : 0;
      const [ex, ey] = P3(e.x, e.y, ez);
      const [egx, egy] = P3(e.x, e.y, 0);
      const th = (e.kind === 10 ? 185 : (e.kind >= 7 ? 132 : (e.kind === 1 ? 96 : (e.kind === 5 ? 86 : (e.kind === 4 ? 76 : 64))))) * sc;
      depthItems.push({
        kind: "entity", y: e.y, z: ez,
        sxMin: ex - th * 0.65, sxMax: ex + th * 0.65, syMin: ey - th * 0.80, syMax: Math.max(ey, egy) + th * 0.38, order: orderSeq++,
        draw: () => {
          if (e.spawnT > 0) { drawGlowOn(ctx, ex, ey, e.radius * 2 * sc, "#f43f5e", 0.65); return; }
          if (e.isFlying) {
            // Altitude shadow & faint drop line
            const shScale = Math.max(0.45, 1.0 - ez / 320);
            ctx.save();
            ctx.fillStyle = "rgba(2,6,23,0.42)";
            ctx.beginPath(); ctx.ellipse(egx, egy, e.radius * 1.05 * sc * shScale, e.radius * 0.42 * sc * shScale, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = e.flyState === "dive_windup" || e.flyState === "diving" ? "rgba(239,68,68,0.52)" : "rgba(103,232,249,0.28)";
            ctx.lineWidth = Math.max(1.2, 1.8 * sc);
            ctx.setLineDash([4 * sc, 5 * sc]);
            ctx.beginPath(); ctx.moveTo(egx, egy); ctx.lineTo(ex, ey + th * 0.14); ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
            // Dive-Bomb crimson impact reticle & beam
            if (e.flyState === "dive_windup" || e.flyState === "diving") {
              const [dtx, dty] = P3(e.diveTx, e.diveTy, 0);
              const dPulse = 0.5 + 0.5 * Math.sin(g.time * 18);
              const shrink = e.flyState === "dive_windup" ? Math.max(0.35, (e.flyT || 0) / 0.68) : 0.35;
              ctx.save();
              ctx.strokeStyle = "rgba(239,68,68,0.75)";
              ctx.lineWidth = Math.max(2, 3 * sc);
              ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(dtx, dty); ctx.stroke();
              ctx.fillStyle = `rgba(239,68,68,${0.18 + dPulse * 0.18})`;
              ctx.beginPath(); ctx.ellipse(dtx, dty, 74 * sc, 34 * sc, 0, 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = "#ef4444";
              ctx.lineWidth = Math.max(2, 3 * sc);
              ctx.beginPath(); ctx.ellipse(dtx, dty, 74 * sc, 34 * sc, 0, 0, Math.PI * 2); ctx.stroke();
              ctx.strokeStyle = "#fde047";
              ctx.lineWidth = Math.max(1.5, 2.2 * sc);
              ctx.beginPath(); ctx.ellipse(dtx, dty, 74 * sc * shrink, 34 * sc * shrink, 0, 0, Math.PI * 2); ctx.stroke();
              ctx.restore();
            } else if (e.flyState === "dash_windup" || e.flyState === "dashing") {
              const [ltx, lty] = P3(e.x + (e.cdx || 0) * 320, e.y + (e.cdy || 0) * 320, Math.max(24, e.diveTz || ez));
              ctx.save();
              ctx.strokeStyle = e.flyState === "dashing" ? "#fde047" : "#38bdf8";
              ctx.lineWidth = Math.max(2.5, 3.8 * sc);
              ctx.setLineDash(e.flyState === "dashing" ? [] : [8 * sc, 5 * sc]);
              ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ltx, lty); ctx.stroke();
              ctx.setLineDash([]);
              ctx.restore();
              drawGlowOn(ctx, ex, ey, (e.radius + 22) * sc, e.flyState === "dashing" ? "#fde047" : "#38bdf8", 0.55);
            }
          }
          if (e.kind === 3 && e.windupT > 0) { ctx.strokeStyle = "#f43f5e"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(WX(e.x + e.cdx * 560), WY(e.y + e.cdy * 560)); ctx.stroke(); }
          else if (e.kind === 2 && e.windupT > 0) { ctx.strokeStyle = "#f97316"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(WX(e.x + e.cdx * 290), WY(e.y + e.cdy * 290)); ctx.stroke(); }
          const spKey = e.kind === 10 && e.bossPhase === 3 ? "boss-mr-data-overclock" : (ENEMY_SPRITES[e.kind] || "enemy-swarmer");
          const animFi = e.isFlying
            ? ((e.flyState === "dashing" || e.flyState === "diving") ? 3 : ((e.flyState === "dash_windup" || e.flyState === "dive_windup") ? 2 : Math.floor(g.time * 7.5 + e.uid) % 3))
            : (Math.floor(g.time * 6) % 4);
          const flipFoe = e.isFlying ? (Math.cos(e.facingAng) < 0) : false;
          const execReady = typeof e._execReady === "boolean" ? e._execReady : engine.isEnemyExecReady(e);
          if (execReady) {
            const pFreq = e.hp < e.maxHp * 0.35 ? 16 : 11;
            const pulse = 0.5 + 0.5 * Math.sin(g.time * pFreq);
            drawGlowOn(ctx, ex, ey, (e.radius + 20 + pulse * 10) * sc, "#ef4444", 0.36 + pulse * 0.28);
            drawRingOn(ctx, ex, ey + th * 0.14, (e.radius + 10 + pulse * 6) * sc, "#ef4444", 0.72 + pulse * 0.25, Math.max(2.2, 3.6 * sc));
          }
          const foeIdle = paperMath ? paperMath.computeLivingIdle(g.time, e.uid || 0, { rate: e.isFlying ? 3.2 : 2.6, breatheAmp: e.kind >= 7 ? 0.032 : 0.048, bobAmp: e.isFlying ? 4.5 : 1.6, tiltAmp: e.isFlying ? 0.04 : 0.025 }) : { scaleX: 1, scaleY: 1, bobY: 0, tiltRad: 0 };
          const foeWantFlip = (typeof e.facingAng === "number" ? Math.cos(e.facingAng) : (e.vx || 0)) < 0 ? -1 : 1;
          e._faceBlend = typeof e._faceBlend === "number" ? e._faceBlend + (foeWantFlip - e._faceBlend) * 0.22 : foeWantFlip;
          const foeCard = paperMath ? paperMath.computeCardFlip(e._faceBlend) : { scaleX: foeWantFlip, edgeDarken: 0 };
          ctx.save(); ctx.translate(ex, ey + th * 0.12 + foeIdle.bobY * sc);
          if (e.isFlying) {
            const bank = e.flyState === "diving" ? (flipFoe ? -0.45 : 0.45) : (e.flyState === "dashing" ? (flipFoe ? -0.18 : 0.18) : foeIdle.tiltRad);
            ctx.rotate(bank);
          } else {
            ctx.rotate(foeIdle.tiltRad);
          }
          ctx.scale(foeIdle.scaleX * (Math.abs(foeCard.scaleX) < 0.99 ? Math.abs(foeCard.scaleX) : 1), foeIdle.scaleY);
          const enemyPaperOpts = paperSpriteRenderer ? { renderer: paperSpriteRenderer, paperRim: paperRimEnabled, rimPx: e.kind >= 7 ? 4 : 3, rimColor: "#f8f4e8", edgeDarken: foeCard.edgeDarken } : null;
          if (!sprites.drawAnimFrame(ctx, spKey, animFi, th, e.hitFlash > 0, foeCard.scaleX < 0, 4, null, enemyPaperOpts)) {
            const img = sprites.get(spKey); if (img) { const s = th / Math.max(1, img.naturalHeight || 1); ctx.drawImage(img, -(img.naturalWidth * s) * 0.5, -th * 0.62, img.naturalWidth * s, th); }
          }
          if (execReady) {
            const pFreq = e.hp < e.maxHp * 0.35 ? 16 : 11;
            const pulse = 0.5 + 0.5 * Math.sin(g.time * pFreq);
            ctx.save();
            ctx.globalAlpha = 0.30 + pulse * 0.52;
            sprites.drawAnimFrame(ctx, spKey, animFi, th, false, flipFoe, 4, "#ef4444");
            ctx.restore();
          }
          if (e.slowT > 0) {
            ctx.globalCompositeOperation = "lighter";
            ctx.fillStyle = "rgba(103,232,249,0.22)";
            ctx.beginPath(); ctx.arc(0, -th * 0.12, e.radius * sc * 0.95, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
          if (e.isVip && rigAtlas) {
            const crBob = Math.sin(g.time * 5.2) * 4 * sc;
            ctx.drawImage(rigAtlas, 3 * 128, 6 * 128, 128, 128, ex - 26 * sc, ey - th * 0.78 - 22 * sc + crBob, 52 * sc, 52 * sc);
          }
          if (execReady) {
            const bob = Math.sin(g.time * 13) * 3.5 * sc;
            const icY = ey - th * 0.64 - (e.isVip ? 34 * sc : 12 * sc) + bob;
            ctx.save();
            ctx.fillStyle = "#ef4444";
            ctx.strokeStyle = "#fef2f2";
            ctx.lineWidth = Math.max(1.5, 2 * sc);
            ctx.beginPath();
            ctx.moveTo(ex, icY + 12 * sc);
            ctx.lineTo(ex - 11 * sc, icY - 4 * sc);
            ctx.lineTo(ex - 4 * sc, icY - 4 * sc);
            ctx.lineTo(ex, icY - 12 * sc);
            ctx.lineTo(ex + 4 * sc, icY - 4 * sc);
            ctx.lineTo(ex + 11 * sc, icY - 4 * sc);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.font = `900 ${Math.max(9, Math.round(12 * sc))}px ui-sans-serif, system-ui, sans-serif`;
            ctx.strokeStyle = "#450a0a";
            ctx.lineWidth = Math.max(2.5, 3.5 * sc);
            ctx.strokeText("KILL!", ex, icY - 20 * sc);
            ctx.fillStyle = "#fef2f2";
            ctx.fillText("KILL!", ex, icY - 20 * sc);
            ctx.restore();
          } else if (e.dashOnly) {
            const badgeY = ey - th * 0.62 - 8 * sc;
            ctx.save();
            ctx.fillStyle = "rgba(8,47,73,0.90)";
            ctx.strokeStyle = "#67e8f9";
            ctx.lineWidth = Math.max(1.2, 1.8 * sc);
            const bwB = 56 * sc, bhB = 16 * sc;
            ctx.fillRect(ex - bwB * 0.5, badgeY - bhB * 0.5, bwB, bhB);
            ctx.strokeRect(ex - bwB * 0.5, badgeY - bhB * 0.5, bwB, bhB);
            ctx.font = `900 ${Math.max(8, Math.round(10 * sc))}px ui-sans-serif, system-ui, sans-serif`;
            ctx.fillStyle = "#e0f2fe";
            ctx.fillText(e.flyState === "dash_windup" || e.flyState === "dashing" || e.flyState === "dive_windup" || e.flyState === "diving" ? "CLASH!" : "⚡ DASH", ex, badgeY + 0.5 * sc);
            ctx.restore();
          } else if (e.exposedT > 0) {
            const dmY = ey - th * 0.56 - (e.isVip ? 34 * sc : 10 * sc) + Math.sin(g.time * 9) * 3 * sc;
            ctx.fillStyle = "#facc15";
            ctx.strokeStyle = "#080c16"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(ex, dmY - 12 * sc); ctx.lineTo(ex + 10 * sc, dmY); ctx.lineTo(ex, dmY + 12 * sc); ctx.lineTo(ex - 10 * sc, dmY); ctx.closePath();
            ctx.fill(); ctx.stroke();
          }
          if (e.shockStacks > 0) {
            drawRingOn(ctx, ex, ey, (e.radius + 8) * sc, "#38bdf8", 0.55 + e.shockStacks * 0.1, 2.5 * sc);
          }
          if (e.burnStacks > 0) {
            drawGlowOn(ctx, ex, ey, (e.radius + 14) * sc, "#facc15", 0.22 + e.burnStacks * 0.06);
          }
          if (e.hasShield && e.shieldBrokenT <= 0) {
            const sxp = ex + Math.cos(e.facingAng) * (e.radius + 14) * sc, syp = ey + Math.sin(e.facingAng) * (e.radius + 14) * sc;
            drawGlowOn(ctx, sxp, syp, 24 * sc, "#38bdf8", 0.58);
            drawDiscOn(ctx, sxp, syp, 9 * sc, "#67e8f9", 0.94);
          }
          if (e.kind < 7 && e.hp < e.maxHp) { const bw = 44 * sc; ctx.fillStyle = "#0f172a"; ctx.fillRect(ex - bw * 0.5, ey - th * 0.56, bw, 6 * sc); ctx.fillStyle = "#f43f5e"; ctx.fillRect(ex - bw * 0.5, ey - th * 0.56, bw * (e.hp / e.maxHp), 6 * sc); }
        },
      });
    }

    // Boss Logic Cores
    for (const c of g.cores) {
      const cx = WX(c.x), cy = WY(c.y);
      depthItems.push({
        kind: "entity", y: c.y, z: 12,
        sxMin: cx - 32 * sc, sxMax: cx + 32 * sc, syMin: cy - 32 * sc, syMax: cy + 32 * sc, order: orderSeq++,
        draw: () => {
          drawGlowOn(ctx, cx, cy, 42 * sc, "#38bdf8", 0.58);
          const img = sprites.get("prop-logic-core"); if (img) ctx.drawImage(img, cx - 26 * sc, cy - 26 * sc, 52 * sc, 52 * sc);
        },
      });
    }

    // Blink Ghosts
    for (const gh of g.ghosts) {
      const [ghx, ghy] = P3(gh.x, gh.y, gh.z);
      depthItems.push({
        kind: "entity", y: gh.y, z: gh.z,
        sxMin: ghx - 42 * sc, sxMax: ghx + 42 * sc, syMin: ghy - 64 * sc, syMax: ghy + 32 * sc, order: orderSeq++,
        draw: () => {
          ctx.save(); ctx.globalAlpha = Math.max(0, gh.life / 0.28) * 0.7; ctx.translate(ghx, ghy + 12 * sc);
          sprites.drawAnimFrame(ctx, HEROES[g.heroIdx].spriteKey, 3, 82 * sc, false, g.pFacing < 0, 4);
          ctx.restore();
        },
      });
    }

    // Articulated 3D PBR Hero Rig (live in combat, occluded properly behind platforms/pillars!)
    depthItems.push({
      kind: "entity", y: g.py, z: g.pz,
      sxMin: pex - 42 * sc, sxMax: pex + 42 * sc, syMin: pey - 68 * sc, syMax: pey + 44 * sc, order: orderSeq++,
      draw: () => {
        if (heroGz > 0.5) {
          const altScale = Math.max(0.42, 1 - heroAirH / 220);
          ctx.fillStyle = `rgba(2,4,10,${(0.50 * altScale).toFixed(2)})`;
          ctx.beginPath(); ctx.ellipse(shxP, shyP + 26 * sc, 30 * sc * altScale, 8 * sc * altScale, 0, 0, Math.PI * 2); ctx.fill();
        }
        if (heroAirH > 12) {
          drawRingOn(ctx, shxP, shyP + 26 * sc, 24 * sc, "#fde047", 0.85, Math.max(1.5, 2.2 * sc));
        }
        if (g.skyChargeT > 0) {
          drawGlowOn(ctx, pex, pey - 10 * sc, 46 * sc, "#67e8f9", 0.36);
          drawRingOn(ctx, pex, pey - 6 * sc, (34 + Math.sin(g.time * 12) * 3) * sc, "#fde047", 0.90, Math.max(2, 3 * sc));
        }
        renderHeroRig(ctx, g, pex, pey, sc, g.pFacing, g.gunAim, g.gliding, Math.hypot(g.pvx, g.pvy) > 30, false, shyP + 26 * sc, heroAirH);
      },
    });

    // Orbiting 3D Sentinel Turret Drone (Tactician T3)
    if (g.techs[10] && rigAtlas) {
      const drWx = g.px + Math.cos(g.time * 2.2) * 78;
      const drWy = g.py + Math.sin(g.time * 2.2) * 56 - 46;
      const [tx, ty] = P3(drWx, drWy, g.pz);
      depthItems.push({
        kind: "entity", y: drWy, z: g.pz + 18,
        sxMin: tx - 32 * sc, sxMax: tx + 32 * sc, syMin: ty - 32 * sc, syMax: ty + 32 * sc, order: orderSeq++,
        draw: () => {
          drawGlowOn(ctx, tx, ty, 30 * sc, "#34d399", 0.42);
          ctx.drawImage(rigAtlas, 1 * 128, 6 * 128, 128, 128, tx - 32 * sc, ty - 32 * sc, 64 * sc, 64 * sc);
        },
      });
    }

    // Orbiting Autonomous Monster Companion from Room Duel Hand
    const activeMonId = g.roomHand.find((cid) => CARDS[cid] && CARDS[cid].type === CARD_MONSTER);
    if (activeMonId !== undefined && cardAtlas && !rm.cleared) {
      const monDef = CARDS[activeMonId];
      const mWx = g.px + Math.cos(g.time * 1.9 + 2.4) * 72;
      const mWy = g.py + Math.sin(g.time * 1.9 + 2.4) * 52 - 26;
      const [mx, my] = P3(mWx, mWy, g.pz);
      depthItems.push({
        kind: "entity", y: mWy, z: g.pz + 10,
        sxMin: mx - 30 * sc, sxMax: mx + 30 * sc, syMin: my - 30 * sc, syMax: my + 30 * sc, order: orderSeq++,
        draw: () => {
          drawGlowOn(ctx, mx, my, 32 * sc, CARD_TYPE_COLORS[0], 0.45);
          ctx.drawImage(cardAtlas, monDef.iconCol * 128, monDef.iconRow * 128, 128, 128, mx - 30 * sc, my - 30 * sc, 60 * sc, 60 * sc);
        },
      });
    }

    const sortedDepth = content.sortDepthItems ? content.sortDepthItems(depthItems) : depthItems;
    for (let di = 0; di < sortedDepth.length; di += 1) {
      sortedDepth[di].draw();
    }

    // Batched projectile pass (zero per-projectile closures or depth-graph overhead)
    const pr = 7 * sc;
    for (let pi = 0; pi < g.projs.length; pi += 1) {
      const p = g.projs[pi];
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(WX(p.x), WY(p.y), pr, 0, Math.PI * 2);
      ctx.fill();
    }
    const epr = 9 * sc;
    for (let ei = 0; ei < g.eprojs.length; ei += 1) {
      const ep = g.eprojs[ei];
      ctx.fillStyle = ep.color;
      ctx.beginPath();
      ctx.arc(WX(ep.x), WY(ep.y), epr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Live auto-highlighted Sky-Blink energy tether (shows when you can zip to a Sky-Anchor!)
    if (!g.blinkAiming && g.hoverSkyAnchorIdx >= 0 && rm.skyAnchors && rm.skyAnchors[g.hoverSkyAnchorIdx]) {
      const hAnc = rm.skyAnchors[g.hoverSkyAnchorIdx];
      if (hAnc.cooldown <= 0) {
        const [htx, hty] = P3(hAnc.x, hAnc.y, hAnc.z);
        ctx.save();
        ctx.strokeStyle = "#67e8f9";
        ctx.globalAlpha = 0.62 + 0.25 * Math.sin(g.time * 10);
        ctx.lineWidth = Math.max(2, 3 * sc);
        ctx.setLineDash([8 * sc, 6 * sc]);
        ctx.beginPath(); ctx.moveTo(pex, pey - 10 * sc); ctx.lineTo(htx, hty); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        drawRingOn(ctx, htx, hty, (hAnc.r + 8) * sc, "#fde047", 0.92, Math.max(2, 3 * sc));
        ctx.fillStyle = "#fde047";
        ctx.fillText("⚡ BLINK ZIP", htx, hty - 46 * sc);
      }
    }
    if (g.skyChargeT > 0) {
      ctx.fillStyle = "#67e8f9";
      ctx.font = `900 ${Math.max(9, Math.round(11 * sc))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillText(`SKY-CHARGED ${g.skyChargeT.toFixed(1)}s`, pex, pey - 68 * sc);
    }

    // === POST-WORLD GAMEPLAY CLARITY OVERLAYS ===
    if (g.blinkAiming) {
      const [bsx, bsy] = P3(g.px, g.py, g.pz);
      const [btx, bty] = P3(g.blinkTx, g.blinkTy, g.blinkTz || 0);
      const isSkyAnc = g.blinkSnapAnchorIdx >= 0;
      const aimCol = g.blinkSnapUid ? "#f43f5e" : (isSkyAnc ? "#fde047" : "#38bdf8");
      ctx.strokeStyle = aimCol; ctx.lineWidth = 4 * sc;
      ctx.beginPath(); ctx.moveTo(bsx, bsy); ctx.lineTo(btx, bty); ctx.stroke();
      drawRingOn(ctx, btx, bty, 34 * sc, aimCol, 0.94, 4 * sc);
      if (isSkyAnc) {
        ctx.fillStyle = "#fde047";
        ctx.fillText("SKY BLINK!", btx, bty - 42 * sc);
      }
      for (const e of g.enemies) {
        if (e.uid !== g.blinkSnapUid) continue;
        const ex = WX(e.x), ey = WY(e.y);
        const th = (e.kind === 10 ? 185 : (e.kind >= 7 ? 132 : (e.kind === 1 ? 96 : 64))) * sc;
        const expD = engine.getExpectedBlinkDmg(e);
        const isKill = e.hp <= expD;
        const isExp = e.exposedT > 0;
        const hasBounce = Boolean(g.techs[1]);
        const rCol = isKill ? "#facc15" : (isExp ? (hasBounce ? "#67e8f9" : "#fb7185") : "#38bdf8");
        drawRingOn(ctx, ex, ey, (e.radius + 22) * sc, rCol, 0.96, 5 * sc);
        ctx.fillStyle = rCol;
        const lbl = isKill
          ? "EXECUTE! (KILL)"
          : (isExp ? (hasBounce ? `BOUNCE EXEC (${Math.round(expD)})` : `RISKY EXEC (${Math.round(expD)})`) : `EXPOSE (${Math.round(expD)})`);
        ctx.fillText(lbl, ex, ey - th * 0.72);
      }
    }
    if (g.execStumbleT > 0) {
      drawRingOn(ctx, pex, pey, 56 * sc * (0.94 + 0.08 * Math.sin(g.time * 28)), "#ef4444", 0.92, 6 * sc);
    }
    if (g.slashT > 0) drawSwordSlashArc(ctx, pex, pey, sc, g, HEROES[g.heroIdx].color || "#38bdf8", P3);
    // Diegetic 3-pip combo arc under hero ground ring when chaining basic attacks
    if ((g.slashComboT || 0) > 0 && g.phase === "playing") {
      const cLitD = ((g.slashCombo || 0) + 1);
      const hkD = HEROES[g.heroIdx] || HEROES[0];
      for (let cp = 0; cp < 3; cp += 1) {
        const pxC = pex + (cp - 1) * 14 * sc;
        const pyC = pey + 36 * sc + (cp === 1 ? 3 * sc : 0);
        const lit = cp < cLitD;
        ctx.fillStyle = lit ? (cp === 2 ? "#f97316" : (hkD.color || "#fde047")) : "rgba(30,41,59,0.85)";
        ctx.strokeStyle = lit ? "#fef9c3" : "rgba(148,163,184,0.5)";
        ctx.lineWidth = Math.max(1, 1.4 * sc);
        ctx.beginPath(); ctx.arc(pxC, pyC, (cp === 2 && lit ? 4.8 : 3.8) * sc, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
    if (g.qte.active) {
      drawRingOn(ctx, pex, pey, 68 * sc, "#facc15", 0.95, 7 * sc);
      const qtxt = g.qte.btn === 0 ? "[A] PARRY!" : (g.qte.btn === 1 ? "[B] JUMP!" : "[LB] BLINK!");
      ctx.fillStyle = "rgba(8,12,24,0.95)"; ctx.fillRect(pex - 115 * sc, pey - 122 * sc, 230 * sc, 46 * sc);
      ctx.strokeStyle = "#facc15"; ctx.lineWidth = 3; ctx.strokeRect(pex - 115 * sc, pey - 122 * sc, 230 * sc, 46 * sc);
      ctx.fillStyle = "#facc15"; ctx.font = `700 ${L.fSm}px ui-sans-serif, system-ui, sans-serif`; ctx.fillText(qtxt, pex, pey - 99 * sc);
    }
    for (const r of g.rings) {
      const [rxP, ryP] = r.z > 0 ? P3(r.x, r.y, r.z) : [WX(r.x), WY(r.y)];
      drawRingOn(ctx, rxP, ryP, r.r * sxScale, r.color, Math.max(0, r.life / r.maxLife), 6 * sc);
    }
    // Falling crimson blood droplets off execute-ready enemies & execute kill bursts (single save/restore)
    if (g.bloodDrops && g.bloodDrops.length > 0) {
      ctx.save();
      for (let bi = 0; bi < g.bloodDrops.length; bi += 1) {
        const bd = g.bloodDrops[bi];
        const [bx, by] = P3(bd.x, bd.y, bd.z);
        const rad = Math.max(2, bd.size * sc);
        ctx.fillStyle = bd.color;
        ctx.beginPath();
        ctx.moveTo(bx, by - rad * 1.9);
        ctx.quadraticCurveTo(bx + rad * 1.15, by + rad * 0.4, bx, by + rad * 1.15);
        ctx.quadraticCurveTo(bx - rad * 1.15, by + rad * 0.4, bx, by - rad * 1.9);
        ctx.fill();
      }
      ctx.restore();
    }
    for (const pt of g.parts) {
      const [ptx, pty] = pt.z > 0 ? P3(pt.x, pt.y, pt.z) : [WX(pt.x), WY(pt.y)];
      const ps = pt.size * CAM_ZOOM;
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife); ctx.fillStyle = pt.color; ctx.fillRect(ptx - ps * 0.5, pty - ps * 0.5, ps, ps);
    }
    ctx.globalAlpha = 1; ctx.font = `700 ${Math.round(L.fXs * 1.25)}px ui-sans-serif, system-ui, sans-serif`;
    for (const ft of g.texts) {
      const [ftx, fty] = ft.z > 0 ? P3(ft.x, ft.y, ft.z) : [WX(ft.x), WY(ft.y)];
      ctx.fillStyle = ft.color; ctx.fillText(ft.text, ftx, fty);
    }
    const prompt = engine.interactPrompt();
    if (prompt) {
      const [pxp, pyp] = P3(prompt.x, prompt.y, prompt.z + 52);
      const pw = Math.max(210 * sc, (prompt.text.length * 10 + 28) * sc), ph = 34 * sc;
      ctx.fillStyle = "rgba(15,12,36,0.94)"; ctx.fillRect(pxp - pw * 0.5, pyp - ph * 0.5, pw, ph);
      ctx.strokeStyle = "#fde047"; ctx.lineWidth = 2.5; ctx.strokeRect(pxp - pw * 0.5, pyp - ph * 0.5, pw, ph);
      ctx.fillStyle = "#fef08a"; ctx.fillText(prompt.text, pxp, pyp + 1);
    }
    ctx.restore(); // End world viewport clip before HUD & Compass
    sc = hudSc;

    // Edge Waypoint Compass when room is cleared
    if (rm.cleared && g.phase === "playing") {
      let wx = 0, wy = 0, wLabel = "";
      if (rm.type === ROOM_BOSS && g.floorNum < MAX_FLOORS) {
        const pxT = (rm.portal && rm.portal.active) ? rm.portal.x : ROOM_W * 0.5;
        const pyT = (rm.portal && rm.portal.active) ? rm.portal.y : ROOM_H * 0.5;
        if (Math.hypot(pxT - g.px, pyT - g.py) > 420) {
          wx = pxT; wy = pyT; wLabel = `PORTAL -> F${g.floorNum + 1}`;
        }
      } else {
        const nd = engine.navBfsDir(g.bossDefeatedFloor);
        if (nd === 4 && rm.stairUp) {
          wx = rm.stairUp.x; wy = rm.stairUp.y; wLabel = `▲ STAIRS L${rm.stairUp.targetZ + 1}`;
        } else if (nd === 5 && rm.stairDown) {
          wx = rm.stairDown.x; wy = rm.stairDown.y; wLabel = `▼ STAIRS L${rm.stairDown.targetZ + 1}`;
        } else if (nd >= 0) {
          wx = nd === 1 ? ROOM_W - 24 : (nd === 3 ? 24 : ROOM_W * 0.5);
          wy = nd === 2 ? ROOM_H - 24 : (nd === 0 ? 24 : ROOM_H * 0.5);
          wLabel = g.bossDefeatedFloor ? "-> PORTAL" : "-> NEXT";
        }
      }
      if (wLabel) {
        const ang = Math.atan2(wy - g.py, wx - g.px);
        const ax = Math.max(90 * sc, Math.min(W - 90 * sc, WX(wx)));
        const ay = Math.max(wy0 + 54 * sc, Math.min(H - 54 * sc, WY(wy)));
        ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
        ctx.fillStyle = "#facc15";
        ctx.beginPath(); ctx.moveTo(16 * sc, 0); ctx.lineTo(-10 * sc, -10 * sc); ctx.lineTo(-6 * sc, 0); ctx.lineTo(-10 * sc, 10 * sc); ctx.closePath(); ctx.fill();
        ctx.restore();
        ctx.textAlign = "center"; ctx.fillStyle = "#facc15"; ctx.font = `700 ${L.fXs}px ui-sans-serif, system-ui, sans-serif`;
        ctx.fillText(wLabel, ax, ay - 22 * sc);
      }
    }

    // Polished 4-Pill Top HUD Header (clipped & responsive — zero overflow at 582x436 or 1920x1080!)
    ctx.fillStyle = "rgba(6,10,22,0.94)"; ctx.fillRect(px, py, W - px * 2, L.hudH);
    ctx.strokeStyle = "rgba(148,163,184,0.35)"; ctx.lineWidth = 1.5; ctx.strokeRect(px, py, W - px * 2, L.hudH);
    ctx.fillStyle = biome.accent; ctx.fillRect(px, py + L.hudH - 3, W - px * 2, 3);
    const pillY = py + Math.max(3, Math.round(5 * sc)), pillH = Math.max(22, L.hudH - Math.max(6, Math.round(10 * sc)));
    const drawPill = (x, w, border) => { ctx.fillStyle = "rgba(15,23,42,0.92)"; ctx.fillRect(x, pillY, w, pillH); ctx.strokeStyle = border; ctx.lineWidth = 1.5; ctx.strokeRect(x, pillY, w, pillH); };
    const clipTextInPill = (x, w, fn) => { ctx.save(); ctx.beginPath(); ctx.rect(x + 2, pillY + 1, Math.max(10, w - 4), pillH - 2); ctx.clip(); fn(); ctx.restore(); };
    const pGap = Math.max(4, Math.round(8 * sc)), pPad = Math.max(4, Math.round(6 * sc));
    const pInner = W - px * 2 - pPad * 2 - pGap * 3;
    const p1w = Math.round(pInner * 0.25), p2w = Math.round(pInner * 0.27), p3w = Math.round(pInner * 0.24), p4w = pInner - p1w - p2w - p3w;
    const p1x = px + pPad, p2x = p1x + p1w + pGap, p3x = p2x + p2w + pGap, p4x = p3x + p3w + pGap;
    const hFont = L.fontHud;

    // Pill 1: Vitals (HP Bar + Shield/Armor)
    drawPill(p1x, p1w, "rgba(239,68,68,0.65)");
    clipTextInPill(p1x, p1w, () => {
      const hbw = Math.max(28, Math.round(p1w * (L.compact ? 0.34 : 0.42)));
      const hbh = Math.max(8, Math.round(pillH * 0.44));
      const hbx = p1x + 6, hby = pillY + (pillH - hbh) * 0.5;
      ctx.fillStyle = "#1e293b"; ctx.fillRect(hbx, hby, hbw, hbh);
      ctx.fillStyle = "#ef4444"; ctx.fillRect(hbx, hby, hbw * (g.hp / Math.max(1, g.maxHp)), hbh);
      ctx.strokeStyle = "#f1f5f9"; ctx.lineWidth = 1; ctx.strokeRect(hbx, hby, hbw, hbh);
      ctx.textAlign = "left"; ctx.font = hFont; ctx.fillStyle = "#f8fafc";
      ctx.fillText(L.compact ? `${Math.round(g.hp)} A${g.armor}` : `${Math.round(g.hp)}/${Math.round(g.maxHp)}`, hbx + hbw + 5, pillY + pillH * 0.52);
      if (!L.compact) {
        ctx.textAlign = "right"; ctx.fillStyle = "#38bdf8"; ctx.fillText(`ARM ${g.armor}`, p1x + p1w - 8, pillY + pillH * 0.52);
      }
    });

    // Pill 2: ALWAYS shows BOTH 3-tier Blade combo pips + Blink Mastery (never hides basic attack when Blink unlocks!)
    const blinkUnlocked = engine.hasMechanic("blink");
    drawPill(p2x, p2w, blinkUnlocked ? "rgba(56,189,248,0.72)" : "rgba(250,204,21,0.72)");
    clipTextInPill(p2x, p2w, () => {
      const hkHud = HEROES[g.heroIdx] || HEROES[0];
      const bladeCol = hkHud.color || "#fde047";
      const cdDur = Math.max(0.12, engine.getSlashCooldown ? engine.getSlashCooldown() : ((hkHud.attackKit && hkHud.attackKit.cd) || 0.26));
      const sFrac = g.slashCd <= 0 ? 1 : Math.max(0, 1 - g.slashCd / cdDur);
      const cLit = (g.slashComboT || 0) > 0 ? ((g.slashCombo || 0) + 1) : 0;
      const bladeDmgNow = Math.round(engine.getSlashDmg());
      const smFont = `700 ${Math.max(8, Math.round(pillH * 0.25))}px ui-sans-serif, system-ui, sans-serif`;

      if (!blinkUnlocked) {
        const bladeLbl = hkHud.hudBladeLabel || "BLADE";
        ctx.textAlign = "left"; ctx.font = smFont; ctx.fillStyle = bladeCol;
        ctx.fillText(L.compact ? bladeLbl.split(" ")[0] : bladeLbl, p2x + 7, pillY + pillH * 0.30);
        const sbx = p2x + (L.compact ? 48 : Math.round(88 * sc));
        const sbw = Math.max(26, Math.round(p2w * 0.26));
        ctx.fillStyle = "#1e293b"; ctx.fillRect(sbx, pillY + pillH * 0.22, sbw, 5);
        ctx.fillStyle = bladeCol; ctx.fillRect(sbx, pillY + pillH * 0.22, sbw * sFrac, 5);
        ctx.textAlign = "right"; ctx.fillStyle = "#94a3b8";
        ctx.fillText(L.compact ? "F1->BLK" : "BOSS 1→BLINK", p2x + p2w - 6, pillY + pillH * 0.30);

        // Bottom row: 3-tier combo pips + Blade DMG
        ctx.textAlign = "left"; ctx.fillStyle = "#cbd5e1";
        ctx.fillText("COMBO", p2x + 7, pillY + pillH * 0.72);
        const pxStart = p2x + (L.compact ? 44 : Math.round(62 * sc));
        for (let cp = 0; cp < 3; cp += 1) {
          ctx.fillStyle = cp < cLit ? (cp === 2 ? "#f97316" : bladeCol) : "#334155";
          ctx.fillRect(pxStart + cp * 12, pillY + pillH * 0.61, 9, 6);
        }
        ctx.textAlign = "right"; ctx.fillStyle = "#fef08a";
        ctx.fillText(bladeDmgNow + " DMG", p2x + p2w - 6, pillY + pillH * 0.72);
        return;
      }

      // Top row: BLINK charges + thin XP bar + true Blink Lvl/DMG (never overwritten by FLOW!)
      ctx.textAlign = "left"; ctx.font = smFont; ctx.fillStyle = EVO_COLORS[0];
      ctx.fillText(L.compact ? "BLK" : "BLINK", p2x + 6, pillY + pillH * 0.30);
      const dotStart = p2x + (L.compact ? 30 : Math.round(52 * sc));
      const dotStep = L.compact ? 10 : Math.round(14 * sc);
      const dotR = L.compact ? 3.5 : Math.max(4, 5 * sc);
      for (let p = 0; p < Math.min(g.blinkMaxCharges, 5); p += 1) {
        drawDiscOn(ctx, dotStart + p * dotStep, pillY + pillH * 0.28, dotR, p < g.blinkCharges ? EVO_COLORS[0] : "#334155", 1);
      }
      ctx.textAlign = "right"; ctx.fillStyle = "#facc15";
      ctx.fillText(`L${g.blinkLvl} ${Math.round(engine.getBlinkDmg())}`, p2x + p2w - 6, pillY + pillH * 0.30);

      // Thin Blink XP / Recharge dual strip right under row 1
      const barX = p2x + 6;
      const barW = Math.max(36, Math.round(p2w - 12));
      const rMax = engine.getBlinkRechargeDur();
      const rFrac = g.blinkCharges >= g.blinkMaxCharges ? 1 : Math.max(0, 1 - g.blinkRechargeT / Math.max(0.01, rMax));
      ctx.fillStyle = "#1e293b"; ctx.fillRect(barX, pillY + pillH * 0.48, barW * 0.56, 3);
      ctx.fillStyle = EVO_COLORS[0]; ctx.fillRect(barX, pillY + pillH * 0.48, barW * 0.56 * rFrac, 3);
      const xpFrac = g.blinkLvl >= 5 ? 1 : Math.max(0, Math.min(1, (g.blinkXp || 0) / Math.max(1, g.blinkXpNext || 16)));
      ctx.fillStyle = "#1e293b"; ctx.fillRect(barX + barW * 0.60, pillY + pillH * 0.48, barW * 0.40, 3);
      ctx.fillStyle = "#facc15"; ctx.fillRect(barX + barW * 0.60, pillY + pillH * 0.48, barW * 0.40 * xpFrac, 3);

      // Bottom row: ALWAYS-VISIBLE 3-tier Blade combo pips + ready bar + compact FLOW xN badge
      ctx.textAlign = "left"; ctx.fillStyle = bladeCol;
      ctx.fillText("BLD", p2x + 6, pillY + pillH * 0.76);
      const cpStart = p2x + (L.compact ? 30 : Math.round(36 * sc));
      for (let cp = 0; cp < 3; cp += 1) {
        ctx.fillStyle = cp < cLit ? (cp === 2 ? "#f97316" : bladeCol) : "#334155";
        ctx.fillRect(cpStart + cp * 10, pillY + pillH * 0.66, 8, 5);
      }
      const bdx = cpStart + 33;
      const bdw = Math.max(16, Math.round(p2w * 0.14));
      if (!L.compact) {
        ctx.fillStyle = "#1e293b"; ctx.fillRect(bdx, pillY + pillH * 0.69, bdw, 4);
        ctx.fillStyle = bladeCol; ctx.fillRect(bdx, pillY + pillH * 0.69, bdw * sFrac, 4);
      }
      ctx.textAlign = "right";
      if (g.flowStacks >= 2) {
        ctx.fillStyle = "#34d399";
        ctx.fillText(`FLOW x${g.flowStacks}`, p2x + p2w - 6, pillY + pillH * 0.76);
      } else {
        ctx.fillStyle = "#fef08a";
        ctx.fillText(bladeDmgNow + "d", p2x + p2w - 6, pillY + pillH * 0.76);
      }
    });

    // Pill 3: Biome, Depth Zone & Relay Seals
    drawPill(p3x, p3w, biome.accent);
    clipTextInPill(p3x, p3w, () => {
      const rmTag = rm.type === ROOM_BOSS ? (rm.cleared ? "PORTAL" : "BOSS") : (rm.isEliteRoom && !rm.cleared ? "ELITE" : (rm.hasSeal && !rm.sealBroken ? "SEAL" : (rm.type === ROOM_HEAL ? "HEAL" : (rm.type === ROOM_SHRINE ? "SHRINE" : (rm.type === ROOM_FORGE ? "FORGE" : (rm.type === ROOM_SHOP ? "SHOP" : (rm.type === ROOM_TREASURE ? "RELIC" : (rm.type === ROOM_START ? "START" : "FIGHT"))))))));
      const zoneTag = ZONE_NAMES ? (ZONE_NAMES[rm.zone || 0] || "OUTER") : "OUTER";
      const sealTxt = ((g.floorSealsRequired || 0) > 0 && (g.floorSealsBroken || 0) < g.floorSealsRequired) ? ` ♦${g.floorSealsBroken}/${g.floorSealsRequired}` : "";
      ctx.textAlign = "center"; ctx.font = hFont; ctx.fillStyle = biome.accent;
      const biomeLabel = biome.shortName.replace(/^F(\d+):\s*/, "F$1 ");
      ctx.fillText(L.compact ? `F${g.floorNum} ${zoneTag}${sealTxt}` : `${biomeLabel} | ${rmTag}${sealTxt}`, p3x + p3w * 0.5, pillY + pillH * 0.52);
    });

    // Pill 4: Economy, Tech Points & Controls
    const techUnlocked = engine.hasMechanic("techForge");
    drawPill(p4x, p4w, (techUnlocked && g.skillPts > 0) ? "#34d399" : "rgba(250,204,21,0.68)");
    clipTextInPill(p4x, p4w, () => {
      ctx.textAlign = "center"; ctx.font = hFont; ctx.fillStyle = (techUnlocked && g.skillPts > 0) ? "#34d399" : "#facc15";
      const txt = L.compact
        ? ((techUnlocked && g.skillPts > 0) ? `${g.gold}G +${g.skillPts}PT` : `${g.gold}G ${Math.round(fpsSmoothed)}f`)
        : ((techUnlocked && g.skillPts > 0) ? `${g.gold}G | [T] +${g.skillPts} PT | ${Math.round(fpsSmoothed)}` : (techUnlocked ? `${g.gold}G | [Y] | [T] | ${Math.round(fpsSmoothed)}` : `${g.gold}G | [Y] | ${Math.round(fpsSmoothed)}f`));
      ctx.fillText(txt, p4x + p4w * 0.5, pillY + pillH * 0.52);
    });

    // Centered Objective Mini-Game HUD Bar (active combat rooms only)
    if (g.phase === "playing" && rm.type === ROOM_COMBAT && !rm.cleared && rm.objType !== OBJ_NONE && !bossRef) {
      const obW = Math.min(W - px * 2 - 120, Math.max(180, W * 0.36)), obH = Math.max(22, Math.round(32 * sc)), obX = (W - obW) * 0.5, obY = py + L.hudH + 6;
      let obFrac = 0, obLabel = "", obCol = "#38bdf8";
      if (rm.objType === OBJ_KOTH) {
        obFrac = Math.min(1, rm.objProg / Math.max(1, rm.objMax));
        obLabel = `HILL: ${Math.round(rm.objProg)}%`;
        obCol = "#facc15";
      } else if (rm.objType === OBJ_BEACONS) {
        obFrac = Math.min(1, rm.objProg / Math.max(1, rm.objMax));
        obLabel = `BEACONS: ${Math.round(rm.objProg)}/${rm.objMax}`;
        obCol = "#38bdf8";
      } else if (rm.objType === OBJ_VIP) {
        const vip = g.enemies.find((e) => e.isVip && e.hp > 0);
        obFrac = vip ? Math.max(0, vip.hp / Math.max(1, vip.maxHp)) : 0;
        obLabel = vip ? `HVT: ${Math.round(vip.hp)}/${Math.round(vip.maxHp)}` : "HVT CAPTAIN";
        obCol = "#f43f5e";
      } else if (rm.objType === OBJ_SURVIVE) {
        obFrac = Math.max(0, 1 - rm.objProg / Math.max(1, rm.objMax));
        obLabel = `VAULT: ${rm.objProg.toFixed(1)}s`;
        obCol = "#c084fc";
      }
      ctx.fillStyle = "rgba(6,10,22,0.9)"; ctx.fillRect(obX, obY, obW, obH);
      ctx.fillStyle = obCol; ctx.globalAlpha = 0.28; ctx.fillRect(obX + 2, obY + 2, (obW - 4) * obFrac, obH - 4); ctx.globalAlpha = 1;
      ctx.strokeStyle = obCol; ctx.lineWidth = 2; ctx.strokeRect(obX, obY, obW, obH);
      ctx.textAlign = "center"; ctx.fillStyle = "#f8fafc"; ctx.font = hFont;
      ctx.fillText(obLabel, W * 0.5, obY + obH * 0.52);
    }

    // High-Contrast Auto-Fit Multi-Layer Minimap (bounding-box scaled + tap-to-expand Tactical Map)
    function drawRoundTile(c, x, y, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      c.beginPath();
      c.moveTo(x + rr, y);
      c.lineTo(x + w - rr, y);
      c.quadraticCurveTo(x + w, y, x + w, y + rr);
      c.lineTo(x + w, y + h - rr);
      c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      c.lineTo(x + rr, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - rr);
      c.lineTo(x, y + rr);
      c.quadraticCurveTo(x, y, x + rr, y);
      c.closePath();
    }

    function drawFloorMapGrid(c, st, rectX, rectY, rectW, rectH, hdrH, isExpanded) {
      const grid3d = st.rooms3d && st.rooms3d.length === GRID_LAYERS ? st.rooms3d : [st.rooms];
      let minX = GRID_SZ, maxX = -1, minY = GRID_SZ, maxY = -1;
      for (let ry = 0; ry < GRID_SZ; ry += 1) {
        for (let rx = 0; rx < GRID_SZ; rx += 1) {
          if (st.rooms[ry] && st.rooms[ry][rx] && st.rooms[ry][rx].exists) {
            if (rx < minX) minX = rx;
            if (rx > maxX) maxX = rx;
            if (ry < minY) minY = ry;
            if (ry > maxY) maxY = ry;
          }
        }
      }
      if (maxX < minX || maxY < minY) { minX = 0; maxX = GRID_SZ - 1; minY = 0; maxY = GRID_SZ - 1; }
      const spanX = Math.max(3, maxX - minX + 1);
      const spanY = Math.max(3, maxY - minY + 1);
      // Center slightly smaller bounding boxes cleanly inside their allocated span
      const bboxW = maxX - minX + 1;
      const bboxH = maxY - minY + 1;
      const startX = Math.max(0, Math.min(GRID_SZ - spanX, minX - Math.floor((spanX - bboxW) * 0.5)));
      const startY = Math.max(0, Math.min(GRID_SZ - spanY, minY - Math.floor((spanY - bboxH) * 0.5)));

      const legendH = isExpanded ? 42 : 0;
      c.save();
      drawRoundTile(c, rectX, rectY, rectW, rectH, isExpanded ? 10 : 7);
      c.fillStyle = isExpanded ? "rgba(5,9,20,0.92)" : "rgba(5,9,20,0.78)";
      c.fill();
      c.strokeStyle = isExpanded ? "rgba(125,211,252,0.95)" : "rgba(125,211,252,0.85)";
      c.lineWidth = isExpanded ? 2.5 : 2;
      c.stroke();

      // Header bar
      const activeL = st.floorActiveLayers || 1;
      c.fillStyle = "rgba(15,23,42,0.94)";
      c.fillRect(rectX + 2, rectY + 2, rectW - 4, hdrH - 2);
      c.textAlign = "left";
      c.font = `800 ${Math.max(isExpanded ? 12 : 9, Math.round(hdrH * 0.54))}px ui-sans-serif, system-ui, sans-serif`;
      c.fillStyle = st.roomZ >= 2 ? "#fde047" : (st.roomZ === 1 ? "#67e8f9" : "#a7f3d0");
      const hdrLabel = isExpanded
        ? (`FLOOR ${st.floorNum} MAP  •  ${activeL > 1 ? (LAYER_NAMES[st.roomZ] || ("L" + (st.roomZ + 1))) : (st.roomCount + " ROOMS")}`)
        : (activeL > 1 ? (LAYER_NAMES[st.roomZ] || ("L" + (st.roomZ + 1))) : (`F${st.floorNum} · ${st.roomCount}R`));
      c.fillText(hdrLabel, rectX + (isExpanded ? 12 : 7), rectY + hdrH * 0.58);

      c.textAlign = "right";
      c.font = `800 ${Math.max(9, Math.round(hdrH * 0.48))}px ui-sans-serif, system-ui, sans-serif`;
      c.fillStyle = isExpanded ? "#fca5a5" : "#bae6fd";
      c.fillText(isExpanded ? "[×] CLOSE" : "[+]", rectX + rectW - (isExpanded ? 12 : 7), rectY + hdrH * 0.58);

      if (activeL > 1) {
        const dotBaseX = rectX + rectW - (isExpanded ? 92 : 28);
        for (let lz = 0; lz < activeL; lz += 1) {
          const dotX = dotBaseX - (activeL - 1 - lz) * (isExpanded ? 12 : 9);
          const dotY = rectY + hdrH * 0.52;
          c.fillStyle = lz === st.roomZ ? "#facc15" : "#475569";
          c.beginPath(); c.arc(dotX, dotY, lz === st.roomZ ? (isExpanded ? 4 : 3.2) : (isExpanded ? 2.5 : 2), 0, Math.PI * 2); c.fill();
        }
      }

      const pad = isExpanded ? 16 : Math.max(6, Math.round(rectW * 0.05));
      const gap = isExpanded ? 8 : Math.max(4, Math.round(rectW * 0.032));
      const availW = Math.max(24, rectW - pad * 2);
      const availH = Math.max(24, rectH - hdrH - legendH - pad * 2);
      const cell = Math.max(
        isExpanded ? 24 : 13,
        Math.min(
          isExpanded ? 52 : 34,
          Math.floor(Math.min((availW - gap * (spanX - 1)) / spanX, (availH - gap * (spanY - 1)) / spanY))
        )
      );
      const gridW = spanX * cell + (spanX - 1) * gap;
      const gridH = spanY * cell + (spanY - 1) * gap;
      const mox = rectX + (rectW - gridW) * 0.5;
      const moy = rectY + hdrH + (rectH - hdrH - legendH - gridH) * 0.5;

      // Subtle adjacent-layer footprints when multi-layer
      if (activeL > 1) {
        for (let gz = 0; gz < grid3d.length; gz += 1) {
          if (gz === st.roomZ) continue;
          const off = gz > st.roomZ ? 3 : -3;
          c.fillStyle = gz > st.roomZ ? "rgba(56,189,248,0.22)" : "rgba(148,163,184,0.16)";
          for (let ry = startY; ry < startY + spanY; ry += 1) {
            for (let rx = startX; rx < startX + spanX; rx += 1) {
              if (grid3d[gz][ry] && grid3d[gz][ry][rx] && grid3d[gz][ry][rx].exists) {
                c.fillRect(mox + (rx - startX) * (cell + gap) + off, moy + (ry - startY) * (cell + gap) - off, cell, cell);
              }
            }
          }
        }
      }

      // Pass 1: Thick bright corridor connectors between existing rooms
      const connW = Math.max(3, Math.round(cell * 0.28));
      for (let ry = startY; ry < startY + spanY; ry += 1) {
        for (let rx = startX; rx < startX + spanX; rx += 1) {
          const mr = st.rooms[ry] && st.rooms[ry][rx];
          if (!mr || !mr.exists) continue;
          const cx = mox + (rx - startX) * (cell + gap);
          const cy = moy + (ry - startY) * (cell + gap);
          if ((mr.doors & 2) && rx + 1 < startX + spanX) {
            const nr = st.rooms[ry][rx + 1];
            c.fillStyle = (mr.visited || (nr && nr.visited)) ? "#cbd5e1" : "#64748b";
            c.fillRect(cx + cell - 1, cy + (cell - connW) * 0.5, gap + 2, connW);
          }
          if ((mr.doors & 4) && ry + 1 < startY + spanY) {
            const nr = st.rooms[ry + 1] && st.rooms[ry + 1][rx];
            c.fillStyle = (mr.visited || (nr && nr.visited)) ? "#cbd5e1" : "#64748b";
            c.fillRect(cx + (cell - connW) * 0.5, cy + cell - 1, connW, gap + 2);
          }
        }
      }

      // Pass 2: Rounded high-contrast room tiles & crisp icons
      const iconFont = `900 ${Math.max(10, Math.round(cell * 0.60))}px ui-sans-serif, system-ui, sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      const curPulse = 0.5 + 0.5 * Math.sin(st.time * 7);
      for (let ry = startY; ry < startY + spanY; ry += 1) {
        for (let rx = startX; rx < startX + spanX; rx += 1) {
          const mr = st.rooms[ry] && st.rooms[ry][rx];
          if (!mr || !mr.exists) continue;
          const cx = mox + (rx - startX) * (cell + gap);
          const cy = moy + (ry - startY) * (cell + gap);
          const isCur = rx === st.roomX && ry === st.roomY;
          const isPortal = mr.type === ROOM_BOSS && mr.cleared && st.floorNum < MAX_FLOORS;
          const isBossSealed = mr.type === ROOM_BOSS && !mr.cleared && (st.floorSealsBroken || 0) < (st.floorSealsRequired || 0);
          const isUnbrokenSeal = mr.hasSeal && !mr.sealBroken;
          const isActiveElite = mr.isEliteRoom && !mr.cleared;

          let fillCol = mr.visited ? "#64748b" : "#334155";
          let strokeCol = mr.visited ? "#e2e8f0" : "#94a3b8";
          let strokeW = 1.5;
          let tag = "";
          let tagCol = "#080c16";

          if (isPortal) {
            fillCol = curPulse > 0.5 ? "#c084fc" : "#facc15";
            strokeCol = "#ffffff";
            tag = "P";
          } else if (mr.type === ROOM_BOSS) {
            fillCol = isBossSealed ? "#d97706" : "#ef4444";
            strokeCol = isBossSealed ? "#fde68a" : "#fecaca";
            tag = "B";
            tagCol = "#ffffff";
          } else if (isUnbrokenSeal) {
            fillCol = curPulse > 0.5 ? "#22d3ee" : "#06b6d4";
            strokeCol = "#e0f2fe";
            tag = "♦";
          } else if (isActiveElite) {
            fillCol = "#eab308";
            strokeCol = "#fef08a";
            tag = "★";
          } else if (mr.type === ROOM_HEAL) {
            fillCol = mr.rewardTaken ? "#065f46" : "#10b981";
            strokeCol = mr.rewardTaken ? "#34d399" : "#d1fae5";
            tag = "+";
            tagCol = "#ffffff";
          } else if (mr.type === ROOM_TREASURE) {
            fillCol = "#f59e0b";
            strokeCol = "#fef3c7";
            tag = "R";
          } else if (mr.type === ROOM_SHOP) {
            fillCol = "#38bdf8";
            strokeCol = "#e0f2fe";
            tag = "$";
          } else if (mr.type === ROOM_FORGE) {
            fillCol = "#f97316";
            strokeCol = "#ffedd5";
            tag = "F";
          } else if (mr.type === ROOM_SHRINE) {
            fillCol = "#c084fc";
            strokeCol = "#f3e8ff";
            tag = "?";
          } else if (mr.type === ROOM_START) {
            tag = "S";
            tagCol = "#e2e8f0";
          }

          if (isCur) {
            fillCol = curPulse > 0.5 ? "#fde047" : "#facc15";
            strokeCol = "#ffffff";
            strokeW = 2.5;
            tagCol = "#0f172a";
          }

          if (isUnbrokenSeal) {
            c.save();
            c.strokeStyle = "rgba(34,211,238,0.65)";
            c.lineWidth = 2;
            drawRoundTile(c, cx - 2, cy - 2, cell + 4, cell + 4, 6);
            c.stroke();
            c.restore();
          }

          drawRoundTile(c, cx, cy, cell, cell, Math.max(3, Math.round(cell * 0.22)));
          c.fillStyle = fillCol;
          c.fill();
          c.strokeStyle = strokeCol;
          c.lineWidth = strokeW;
          c.stroke();

          if (tag) {
            c.font = iconFont;
            c.fillStyle = tagCol;
            c.fillText(tag, cx + cell * 0.5, cy + cell * 0.53);
          } else if (isCur) {
            c.fillStyle = "#0f172a";
            c.beginPath(); c.arc(cx + cell * 0.5, cy + cell * 0.5, Math.max(3.5, cell * 0.22), 0, Math.PI * 2); c.fill();
            c.strokeStyle = "#fde047"; c.lineWidth = 1.5; c.stroke();
          }
          if (isCur && tag) {
            c.fillStyle = "#0f172a";
            c.beginPath(); c.arc(cx + cell - 4, cy + 4, 3, 0, Math.PI * 2); c.fill();
          }

          if (mr.doors & DOOR_UP) {
            c.fillStyle = "#67e8f9";
            c.beginPath(); c.moveTo(cx + cell - 1, cy + 1); c.lineTo(cx + cell - 7, cy + 1); c.lineTo(cx + cell - 4, cy - 4); c.closePath(); c.fill();
          }
          if (mr.doors & DOOR_DOWN) {
            c.fillStyle = "#fdba74";
            c.beginPath(); c.moveTo(cx + 1, cy + cell - 1); c.lineTo(cx + 7, cy + cell - 1); c.lineTo(cx + 4, cy + cell + 4); c.closePath(); c.fill();
          }
        }
      }

      if (isExpanded) {
        const ly = rectY + rectH - legendH + 6;
        c.fillStyle = "rgba(15,23,42,0.92)";
        c.fillRect(rectX + 4, ly - 4, rectW - 8, legendH - 6);
        const items = [
          ["#facc15", "● YOU"],
          ["#22d3ee", "♦ SEAL"],
          ["#eab308", "★ ELITE"],
          ["#10b981", "+ HEAL"],
          ["#f59e0b", "R RELIC"],
          ["#38bdf8", "$ SHOP"],
          ["#ef4444", "B BOSS"],
          ["#67e8f9", "▲/▼ STAIR"],
        ];
        c.font = "800 10px ui-sans-serif, system-ui, sans-serif";
        c.textAlign = "left";
        const cols = 4;
        const cw = (rectW - 24) / cols;
        for (let i = 0; i < items.length; i += 1) {
          const ix = rectX + 12 + (i % cols) * cw;
          const iy = ly + Math.floor(i / cols) * 16 + 7;
          c.fillStyle = items[i][0];
          c.fillText(items[i][1], ix, iy);
        }
      }
      c.restore();
    }

    if (g.phase === "playing") {
      const mmW = Math.round(Math.max(126, Math.min(228 * sc, W * 0.26, vh * 0.44)));
      const mmHdr = Math.max(18, Math.round(22 * sc));
      const mmH = Math.round(Math.max(114, Math.min(vh * 0.44, mmW * 0.92 + mmHdr)));
      const mmX = W - px - mmW, mmY = py + L.hudH + 6;
      lastMinimapRect.x = mmX; lastMinimapRect.y = mmY; lastMinimapRect.w = mmW; lastMinimapRect.h = mmH;
      drawFloorMapGrid(ctx, g, mmX, mmY, mmW, mmH, mmHdr, false);
    }

    if (bossRef && g.phase === "playing") {
      const bw = Math.min(W - px * 2 - 110, Math.max(180, W * 0.44)), bx = (W - bw) * 0.5, by = py + L.hudH + 8;
      const bh = Math.max(12, Math.round(20 * sc));
      ctx.fillStyle = "#0f172a"; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = bossRef.kind === 10 && bossRef.bossPhase === 3 ? "#facc15" : "#ec4899";
      ctx.fillRect(bx, by, bw * (bossRef.hp / Math.max(1, bossRef.maxHp)), bh);
      ctx.strokeStyle = "#f1f5f9"; ctx.lineWidth = 1.5; ctx.strokeRect(bx, by, bw, bh);
      const bt = bossRef.kind === 10 ? (g.strategistProto === PROTO_SNARES ? "STEWARD AI [ANTI-BLINK]" : (g.strategistProto === PROTO_AEGIS ? "STEWARD AI [AEGIS]" : "STEWARD AI [SEISMIC]")) : BOSS_NAMES[g.floorNum - 1];
      const lblW = Math.min(bw, 360 * sc);
      ctx.fillStyle = "rgba(6,10,22,0.88)"; ctx.fillRect(W * 0.5 - lblW * 0.5, by + bh + 2, lblW, Math.max(16, 22 * sc));
      ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.font = hFont;
      ctx.fillText(bt, W * 0.5, by + bh + Math.max(10, 13 * sc));
    }
    if (g.bannerT > 0 && g.phase === "playing") {
      ctx.textAlign = "center"; ctx.fillStyle = "#facc15";
      ctx.font = `700 ${Math.min(L.fMd, Math.max(12, Math.round(W * 0.032)))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillText(g.bannerText, W * 0.5, py + L.hudH + Math.max(46, Math.round(92 * sc)));
      if (g.bannerText !== lastBanner) { lastBanner = g.bannerText; srBanner.textContent = g.bannerText; }
    }
    // Boss Unlock Celebration Banner
    if (g.recentUnlock && g.phase === "playing") {
      const uw = Math.min(W - px * 2 - 16, Math.max(260, 560 * sc)), uh = Math.max(46, Math.round(62 * sc));
      const ux = (W - uw) * 0.5, uy = py + L.hudH + Math.max(14, Math.round(28 * sc));
      ctx.fillStyle = "rgba(15,23,42,0.94)"; ctx.fillRect(ux, uy, uw, uh);
      ctx.strokeStyle = "#facc15"; ctx.lineWidth = 2.5; ctx.strokeRect(ux, uy, uw, uh);
      ctx.textAlign = "center";
      ctx.fillStyle = "#fde047"; ctx.font = `800 ${Math.max(11, Math.round(15 * sc))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillText(`★ UNLOCKED: ${g.recentUnlock.name.toUpperCase()}!`, W * 0.5, uy + uh * 0.36);
      ctx.fillStyle = "#e2e8f0"; ctx.font = `600 ${Math.max(9, Math.round(11 * sc))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillText(g.recentUnlock.unlockSummary, W * 0.5, uy + uh * 0.72);
    }
    // PaperDirector cinematic letterbox bars & boss/multi-kill title card
    if (dirSnap && (dirSnap.letterbox || 0) > 0.02) {
      const lbH = Math.round(H * 0.11 * dirSnap.letterbox);
      ctx.save();
      ctx.fillStyle = "rgba(4,7,15,0.94)";
      ctx.fillRect(0, 0, W, lbH);
      ctx.fillRect(0, H - lbH, W, lbH);
      if (dirSnap.titleCard && dirSnap.titleCard.alpha > 0.04) {
        ctx.globalAlpha = Math.max(0, Math.min(1, dirSnap.titleCard.alpha));
        ctx.textAlign = "center";
        ctx.fillStyle = dirSnap.titleCard.accent || "#f97316";
        ctx.font = `900 ${Math.max(18, Math.round(36 * hudSc))}px ui-sans-serif, system-ui, sans-serif`;
        ctx.fillText(dirSnap.titleCard.title, W * 0.5, H - lbH * 0.56);
        if (dirSnap.titleCard.sub) {
          ctx.fillStyle = "#f8fafc";
          ctx.font = `700 ${Math.max(10, Math.round(14 * hudSc))}px ui-sans-serif, system-ui, sans-serif`;
          ctx.fillText(dirSnap.titleCard.sub, W * 0.5, H - lbH * 0.24);
        }
      }
      ctx.restore();
    }

    // Trap Sprung Flash Banner
    if (g.trapFlashT > 0 && g.phase === "playing") {
      const tw = Math.min(W - px * 2 - 16, Math.max(220, 460 * sc)), th = Math.max(24, Math.round(38 * sc));
      const tx = (W - tw) * 0.5, ty = py + L.hudH + Math.max(66, Math.round(122 * sc));
      ctx.fillStyle = "rgba(44,12,58,0.92)"; ctx.fillRect(tx, ty, tw, th);
      ctx.strokeStyle = "#e879f9"; ctx.lineWidth = 2; ctx.strokeRect(tx, ty, tw, th);
      ctx.textAlign = "center"; ctx.fillStyle = "#f5d0fe"; ctx.font = hFont;
      ctx.fillText(g.trapFlashText, W * 0.5, ty + th * 0.52);
    }

    // Compact Bottom-Left Active Hand HUD (only when roomHand has cards; strictly bounded inside W!)
    if (g.phase === "playing" && g.roomHand.length > 0 && !rm.cleared) {
      const gap = Math.max(4, Math.round(6 * sc));
      const maxTotalCards = Math.max(1, g.roomHand.length + g.enemyHand.length);
      const cw = Math.max(76, Math.min(136 * sc, Math.floor((W - px * 2 - 24 - gap * (maxTotalCards + 1)) / Math.max(3, maxTotalCards))));
      const ch = Math.max(42, Math.round(cw * 0.56));
      const artSz = Math.max(28, ch - 12);
      const hx = px + 4, hy = H - py - ch - 4;
      g.roomHand.forEach((cid, i) => {
        const cd = CARDS[cid]; if (!cd) return;
        const cx = hx + i * (cw + gap);
        const isTrap = cd.type === CARD_TRAP;
        ctx.fillStyle = "rgba(8,13,28,0.9)"; ctx.fillRect(cx, hy, cw, ch);
        ctx.strokeStyle = isTrap && g.trapArmed ? "#e879f9" : CARD_TYPE_COLORS[cd.type];
        ctx.lineWidth = isTrap && g.trapArmed ? 2.5 : 1.5;
        ctx.strokeRect(cx, hy, cw, ch);
        if (cardAtlas) ctx.drawImage(cardAtlas, cd.iconCol * 128, cd.iconRow * 128, 128, 128, cx + 4, hy + (ch - artSz) * 0.5, artSz, artSz);
        ctx.save(); ctx.beginPath(); ctx.rect(cx + artSz + 6, hy + 2, Math.max(10, cw - artSz - 10), ch - 4); ctx.clip();
        ctx.textAlign = "left"; ctx.fillStyle = "#f8fafc"; ctx.font = `700 ${Math.max(8, Math.round(ch * 0.19))}px ui-sans-serif, system-ui, sans-serif`;
        ctx.fillText(cd.name.split(" ")[0], cx + artSz + 6, hy + ch * 0.36);
        ctx.fillStyle = CARD_TYPE_COLORS[cd.type];
        ctx.fillText(isTrap ? (g.trapArmed ? "SET" : `${Math.ceil(g.trapCooldown)}s`) : TAG_NAMES[cd.tag], cx + artSz + 6, hy + ch * 0.66);
        ctx.restore();
      });
      if (g.roomFusion >= 0 && FUSIONS[g.roomFusion]) {
        const fn = FUSIONS[g.roomFusion];
        const fw = g.roomHand.length * (cw + gap) - gap;
        ctx.fillStyle = "rgba(44,34,10,0.92)"; ctx.fillRect(hx, hy - 20, fw, 17);
        ctx.strokeStyle = fn.color; ctx.lineWidth = 1.5; ctx.strokeRect(hx, hy - 20, fw, 17);
        ctx.textAlign = "center"; ctx.fillStyle = fn.color; ctx.font = `800 ${Math.max(8, Math.round(10 * sc + 1))}px ui-sans-serif, system-ui, sans-serif`;
        ctx.fillText(`FUSION: ${fn.name}`, hx + fw * 0.5, hy - 11);
      }
      // Enemy Duel Card pills bottom-right
      if (g.enemyHand.length > 0) {
        const ew = Math.min(cw + 12, Math.floor((W - px * 2 - 20) * 0.42 / g.enemyHand.length));
        const ex0 = W - px - 4 - g.enemyHand.length * (ew + gap) + gap;
        g.enemyHand.forEach((eid, i) => {
          const ec = ENEMY_CARDS[eid]; if (!ec) return;
          const ex = ex0 + i * (ew + gap);
          ctx.fillStyle = "rgba(38,10,18,0.9)"; ctx.fillRect(ex, hy, ew, ch);
          ctx.strokeStyle = "#f43f5e"; ctx.lineWidth = 1.5; ctx.strokeRect(ex, hy, ew, ch);
          if (cardAtlas) ctx.drawImage(cardAtlas, ec.iconCol * 128, ec.iconRow * 128, 128, 128, ex + 4, hy + (ch - artSz) * 0.5, artSz, artSz);
          ctx.save(); ctx.beginPath(); ctx.rect(ex + artSz + 6, hy + 2, Math.max(10, ew - artSz - 10), ch - 4); ctx.clip();
          ctx.textAlign = "left"; ctx.fillStyle = "#fda4af"; ctx.font = `700 ${Math.max(8, Math.round(ch * 0.18))}px ui-sans-serif, system-ui, sans-serif`;
          ctx.fillText("FOE", ex + artSz + 6, hy + ch * 0.36);
          ctx.fillStyle = "#f8fafc";
          ctx.fillText(ec.name.split(" ")[0], ex + artSz + 6, hy + ch * 0.66);
          ctx.restore();
        });
      }
    }

    // Non-blocking 2.2s Room-Entry Duel Draw Reveal Strip (strictly bounded inside W!)
    if (g.phase === "playing" && g.duelBannerT > 0 && g.roomHand.length > 0) {
      const sw = Math.min(W - px * 2 - 16, Math.max(280, 740 * sc));
      const sh = Math.max(76, Math.round(118 * sc));
      const sx = (W - sw) * 0.5, sy = Math.max(py + L.hudH + 10, H - py - sh - Math.max(58, Math.round(112 * sc)));
      const slotCount = g.roomHand.length + g.enemyHand.length + (g.enemyHand.length > 0 ? 1 : 0);
      const artSz = Math.max(36, Math.min(Math.round(sh * 0.56), Math.floor((sw - 28) / Math.max(2, slotCount) - 8)));
      const stepX = (sw - 24) / Math.max(1, slotCount);
      ctx.fillStyle = "rgba(6,10,22,0.92)"; ctx.fillRect(sx, sy, sw, sh);
      ctx.strokeStyle = "#facc15"; ctx.lineWidth = 2; ctx.strokeRect(sx, sy, sw, sh);
      ctx.textAlign = "center"; ctx.fillStyle = "#facc15"; ctx.font = `800 ${Math.max(9, Math.round(14 * sc))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillText(g.roomFusion >= 0 ? `DUEL DRAW | ${FUSIONS[g.roomFusion].name}` : "ROOM DRAW", W * 0.5, sy + Math.max(12, 16 * sc));
      let col = 0;
      g.roomHand.forEach((cid) => {
        const cd = CARDS[cid]; if (!cd) return;
        const cx = sx + 12 + col * stepX + (stepX - artSz) * 0.5;
        if (cardAtlas) ctx.drawImage(cardAtlas, cd.iconCol * 128, cd.iconRow * 128, 128, 128, cx, sy + Math.round(sh * 0.22), artSz, artSz);
        ctx.fillStyle = CARD_TYPE_COLORS[cd.type]; ctx.font = `700 ${Math.max(8, Math.round(10 * sc))}px ui-sans-serif, system-ui, sans-serif`;
        ctx.fillText(cd.name.split(" ")[0], cx + artSz * 0.5, sy + sh - 8);
        col += 1;
      });
      if (g.enemyHand.length > 0) {
        const vx = sx + 12 + col * stepX + stepX * 0.5;
        ctx.fillStyle = "#f43f5e"; ctx.font = `900 ${Math.max(13, Math.round(22 * sc))}px ui-sans-serif, system-ui, sans-serif`;
        ctx.fillText("VS", vx, sy + sh * 0.55);
        col += 1;
        g.enemyHand.forEach((eid) => {
          const ec = ENEMY_CARDS[eid]; if (!ec) return;
          const cx = sx + 12 + col * stepX + (stepX - artSz) * 0.5;
          if (cardAtlas) ctx.drawImage(cardAtlas, ec.iconCol * 128, ec.iconRow * 128, 128, 128, cx, sy + Math.round(sh * 0.22), artSz, artSz);
          ctx.fillStyle = "#fda4af"; ctx.font = `700 ${Math.max(8, Math.round(10 * sc))}px ui-sans-serif, system-ui, sans-serif`;
          ctx.fillText(ec.name.split(" ")[0], cx + artSz * 0.5, sy + sh - 8);
          col += 1;
        });
      }
    }

    // Bottom-Center Live Demo Pill (strictly bounded inside W!)
    if (g.demoMode && g.phase === "playing") {
      const dw = Math.min(W - px * 2 - 16, Math.max(220, 490 * sc)), dh = Math.max(22, Math.round(32 * sc));
      const dx = (W - dw) * 0.5, dy = H - py - dh - 4;
      ctx.fillStyle = "rgba(6,18,22,0.92)"; ctx.fillRect(dx, dy, dw, dh);
      ctx.strokeStyle = "#34d399"; ctx.lineWidth = 1.5; ctx.strokeRect(dx, dy, dw, dh);
      ctx.textAlign = "center"; ctx.fillStyle = "#34d399"; ctx.font = `800 ${Math.max(9, Math.round(13 * sc))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillText(L.compact ? `DEMO | ${HEROES[g.heroIdx].name} | Any btn -> Menu` : `LIVE DEMO  |  ${HEROES[g.heroIdx].name}  |  Press any button or move stick for Menu`, W * 0.5, dy + dh * 0.54);
    }

    // Expanded Tactical Floor Map Overlay (tap/click minimap to toggle)
    if (g.phase === "playing" && mapExpanded) {
      ctx.save();
      ctx.fillStyle = "rgba(2,6,14,0.58)";
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      const ew = Math.min(W - 28, 480);
      const eh = Math.min(H - 64, 430);
      const ex = Math.round((W - ew) * 0.5);
      const ey = Math.round((H - eh) * 0.5);
      lastExpandedMapRect.x = ex; lastExpandedMapRect.y = ey; lastExpandedMapRect.w = ew; lastExpandedMapRect.h = eh;
      drawFloorMapGrid(ctx, g, ex, ey, ew, eh, 32, true);
    }

    // Floating Virtual Touch Joystick (canvas-drawn, zero inline styles, iPhone-ready!)
    if (g.phase === "playing" && !g.demoMode && isTouchUiActive()) {
      if (touchStick.active) {
        const jx = touchStick.ox, jy = touchStick.oy;
        const kx = touchStick.ox + touchStick.mx * 62;
        const ky = touchStick.oy + touchStick.my * 62;
        ctx.save();
        ctx.fillStyle = "rgba(8,13,28,0.34)";
        ctx.strokeStyle = g.blinkAiming ? "#facc15" : "rgba(56,189,248,0.82)";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(jx, jy, 62, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = g.blinkAiming ? "rgba(250,204,21,0.88)" : "rgba(56,189,248,0.82)";
        ctx.strokeStyle = "#f8fafc";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(kx, ky, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (!coachState.moved) {
        const gx = Math.max(76, Math.min(W * 0.24, 118));
        const gy = H - Math.max(88, Math.min(H * 0.20, 128));
        const gp = 0.5 + 0.5 * Math.sin(g.time * 5);
        ctx.save();
        ctx.globalAlpha = 0.45 + gp * 0.35;
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 6]);
        ctx.beginPath(); ctx.arc(gx, gy, 44 + gp * 5, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(56,189,248,0.45)";
        ctx.beginPath(); ctx.arc(gx + Math.sin(g.time * 3) * 14, gy, 16, 0, Math.PI * 2); ctx.fill();
        ctx.textAlign = "center";
        ctx.fillStyle = "#bae6fd";
        ctx.font = "800 11px ui-sans-serif, system-ui, sans-serif";
        ctx.fillText("DRAG TO MOVE", gx, gy + 62);
        ctx.restore();
      }
    }
  }

  function handleNav(navDir, lrDir, acceptEdge, backEdge, invEdge, ctrlEdge, xEdge, pauseEdge, blinkPress, blinkRelease, techEdge = false, deckEdge = false, graphEdge = false, demoEdge = false, loreEdge = false, lbEdge = false, rbEdge = false) {
    const g = engine.state;
    if (bookState.open) {
      if (backEdge || pauseEdge) { closeBookOverlay(); return; }
      if (lbEdge) { stepBookChapter(-1); return; }
      if (rbEdge) { stepBookChapter(1); return; }
      if (lrDir !== 0) {
        if (bookState.zone === "chapters" && lrDir > 0) { bookState.zone = "reader"; bookState.mobileTab = "read"; renderBookDom(); return; }
        if (bookState.zone === "reader" && lrDir < 0) { bookState.zone = "chapters"; bookState.mobileTab = "chapters"; renderBookDom(); return; }
        stepBookChapter(lrDir);
        return;
      }
      if (navDir !== 0) {
        if (bookState.zone === "reader" && bookReaderScroll) {
          bookReaderScroll.scrollTop += navDir * 140;
          saveBookBookmark();
          return;
        }
        const filtered = getFilteredBookChapters();
        if (filtered.length > 0) {
          bookState.listSel = Math.max(0, Math.min(filtered.length - 1, bookState.listSel + navDir));
          renderBookDom();
        }
        return;
      }
      if (acceptEdge) {
        const filtered = getFilteredBookChapters();
        if (bookState.zone === "chapters" && filtered[bookState.listSel]) {
          bookState.chapterIdx = filtered[bookState.listSel].index;
          bookState.pendingScrollTop = 0;
          bookState.zone = "reader";
          bookState.mobileTab = "read";
          saveBookBookmark();
          renderBookDom();
        } else if (bookState.zone === "reader") {
          stepBookChapter(1);
        }
      }
      return;
    }
    if (g.phaseLockMs > 0) return;
    if (g.demoMode) {
      if (navDir || lrDir || acceptEdge || backEdge || invEdge || ctrlEdge || xEdge || pauseEdge || lbEdge || rbEdge || techEdge || deckEdge || graphEdge || demoEdge || loreEdge) {
        engine.stopDemo();
        syncPhaseOverlays();
      }
      return;
    }
    if (g.phase === "journalNote") {
      if (acceptEdge || backEdge || pauseEdge || loreEdge) {
        engine.closeJournalNote();
        syncPhaseOverlays();
      }
      return;
    }
    if (g.phase === "cutscene") {
      const csDir = lrDir || navDir;
      if (csDir) { uiFocus.csSel = (uiFocus.csSel + csDir + 3) % 3; syncCutsceneDom(); }
      else if (acceptEdge) {
        if (uiFocus.csSel === 2) { engine.skipCutscene(); syncPhaseOverlays(); }
        else if (uiFocus.csSel === 1) {
          if (cutsceneNeedTapSound) { cutsceneNeedTapSound = false; cutsceneMuted = false; }
          else cutsceneMuted = !cutsceneMuted;
          if (cutsceneVideo) { cutsceneVideo.muted = cutsceneMuted; cutsceneVideo.play().catch(() => {}); }
          updateCsMuteBtn();
        } else {
          advanceCutsceneAction();
        }
      }
      else if (backEdge || pauseEdge) { engine.skipCutscene(); syncPhaseOverlays(); }
      return;
    }
    if (g.phase === "lore") {
      const tierCount = g.loreTab === -1 ? LORE_RELICS.length : LORE_RELICS.filter((r) => r.difficultyMin === g.loreTab).length;
      const cycleLoreTab = (delta) => {
        const curIdx = LORE_TABS.indexOf(g.loreTab);
        const nextIdx = ((curIdx < 0 ? 0 : curIdx) + delta + LORE_TABS.length) % LORE_TABS.length;
        g.loreTab = LORE_TABS[nextIdx];
        g.loreSel = 0;
        syncLoreDom();
      };
      if (lbEdge || rbEdge) {
        cycleLoreTab(rbEdge ? 1 : -1);
      } else if (uiFocus.loreZone === "playall") {
        if (lrDir) cycleLoreTab(lrDir);
        else if (navDir > 0) { uiFocus.loreZone = "relics"; g.loreSel = 0; syncLoreDom(); }
        else if (navDir < 0) { uiFocus.loreZone = "close"; syncLoreDom(); }
        if (acceptEdge) { audio.unlock(); engine.startCutsceneReel(0, true); syncPhaseOverlays(); return; }
      } else if (uiFocus.loreZone === "relics") {
        if (lrDir) cycleLoreTab(lrDir);
        if (navDir) {
          const next = g.loreSel + navDir;
          if (next >= tierCount) { uiFocus.loreZone = "cutscenes"; }
          else if (next < 0) { uiFocus.loreZone = "playall"; }
          else { g.loreSel = next; }
          syncLoreDom();
        }
        if (acceptEdge) {
          const list = g.loreTab === -1 ? LORE_RELICS : LORE_RELICS.filter((r) => r.difficultyMin === g.loreTab);
          const picked = list[Math.min(g.loreSel, Math.max(0, list.length - 1))];
          if (picked && typeof picked.cutsceneId === "number") uiFocus.loreCsSel = picked.cutsceneId;
          uiFocus.loreZone = "cutscenes";
          syncLoreDom();
        }
      } else if (uiFocus.loreZone === "cutscenes") {
        if (lrDir) {
          const curPos = Math.max(0, STORY_CUTSCENE_ORDER.indexOf(uiFocus.loreCsSel));
          uiFocus.loreCsSel = STORY_CUTSCENE_ORDER[(curPos + lrDir + STORY_CUTSCENE_ORDER.length) % STORY_CUTSCENE_ORDER.length];
          syncLoreDom();
        }
        if (navDir < 0) { uiFocus.loreZone = "relics"; g.loreSel = Math.max(0, tierCount - 1); syncLoreDom(); }
        else if (navDir > 0) { uiFocus.loreZone = "close"; syncLoreDom(); }
        if (acceptEdge) { audio.unlock(); engine.startCutscene(uiFocus.loreCsSel, "lore", true); syncPhaseOverlays(); return; }
      } else {
        if (navDir < 0) { uiFocus.loreZone = "cutscenes"; syncLoreDom(); }
        else if (navDir > 0) { uiFocus.loreZone = "playall"; syncLoreDom(); }
        if (acceptEdge) engine.setPhase(g.roomCount > 0 ? "playing" : "title");
      }
      if (loreEdge || pauseEdge) engine.setPhase(g.roomCount > 0 ? "playing" : "title");
      else if (backEdge) {
        if (isCompactViewport() && uiFocus.loreMobileTab === "details") {
          uiFocus.loreZone = "relics";
          uiFocus.loreMobileTab = "relics";
          syncLoreDom();
        } else {
          engine.setPhase(g.roomCount > 0 ? "playing" : "title");
        }
      }
      if (engine.state.phase !== lastPhase) syncPhaseOverlays();
      return;
    }
    if (g.phase === "playing") {
      if (pauseEdge) { g.menuSel = 0; engine.setPhase("pause"); }
      else if (deckEdge) { tryOpenDeck(); }
      else if (loreEdge) engine.setPhase("lore");
      else if (graphEdge) engine.setPhase("graph");
      else if (techEdge) { tryOpenTech(); }
      else if (ctrlEdge) engine.setPhase("controls");
      else if (invEdge) { g.invSel = 0; engine.setPhase("inventory"); }
      else if (g.qte.active && (g.qte.btn === 2 && blinkPress)) engine.executeBlink(true);
      else if (g.qte.active && ((g.qte.btn === 0 && acceptEdge) || (g.qte.btn === 1 && backEdge))) engine.executeQteCounter();
      else {
        if (blinkRelease && (g.blinkCharges > 0 || g.qte.active)) engine.setInput({ blinkExecReq: true });
        if (backEdge) engine.setInput({ jumpReq: true });
        if (acceptEdge) {
          if (!engine.interactRoom()) engine.setInput({ slashReq: true });
        }
      }
    } else if (g.phase === "title") {
      g.titleIdleT = 0;
      const titleButtons = getTitleButtons();
      const count = titleButtons.length;
      if (demoEdge) engine.startDemo(g.demoRunIdx);
      else if (ctrlEdge) engine.setPhase("controls");
      else if (deckEdge || xEdge) { tryOpenDeck(); }
      else if (loreEdge || invEdge) engine.setPhase("lore");
      else if (graphEdge) engine.setPhase("graph");
      else if (pauseEdge) engine.startRun({ instantBoss: false });
      else {
        if (navDir) {
          let sel = Math.max(0, Math.min(count - 1, g.menuSel));
          const subIdx = titleButtons.indexOf(btnTitleLore);
          if (subIdx < 0 || sel < subIdx) {
            if (navDir < 0) sel = sel === 0 ? Math.max(0, count - 1) : sel - 1;
            else sel = sel + 1 >= count ? 0 : sel + 1;
          } else {
            if (navDir < 0) sel = sel - 2 < subIdx ? subIdx - 1 : sel - 2;
            else sel = sel + 2 >= count ? 0 : sel + 2;
          }
          g.menuSel = sel;
          syncTitleDom();
        }
        if (lrDir) {
          const sel = Math.max(0, Math.min(count - 1, g.menuSel));
          const activeBtn = titleButtons[sel];
          const subIdx = titleButtons.indexOf(btnTitleLore);
          if (activeBtn === btnCycleMode) { engine.setDeckMode(g.deckMode === "season" ? "eternal" : "season"); syncTitleDom(); }
          else if (activeBtn === btnToggleWeeklyReset) {
            const cur = engine.getProgression();
            engine.setWeeklyResetUnlocks(cur.weeklyResetUnlocks === false);
            syncTitleDom();
          }
          else if (activeBtn === btnCycleHero) { g.heroIdx = (g.heroIdx + lrDir + 4) % 4; syncTitleDom(); }
          else if (activeBtn === btnCycleDanger) { g.danger = (g.danger + lrDir + 6) % 6; syncTitleDom(); }
          else if (subIdx >= 0 && sel >= subIdx) {
            const rel = sel - subIdx;
            const pairRel = rel % 2 === 0 ? rel + 1 : rel - 1;
            const target = subIdx + pairRel;
            g.menuSel = target < count ? target : sel;
            syncTitleDom();
          }
        }
        if (acceptEdge) {
          const sel = Math.max(0, Math.min(count - 1, g.menuSel));
          const activeBtn = titleButtons[sel];
          if (activeBtn && typeof activeBtn.click === "function") activeBtn.click();
        }
      }
    } else if (g.phase === "deck") {
      const prog = g.progression;
      const isSeason = g.deckMode === "season";
      if (lbEdge || rbEdge) {
        engine.setDeckMode(isSeason ? "eternal" : "season");
        uiFocus.deckZone = (g.deckMode === "season" && prog.seasonDeck.length === 0) ? "actions" : "slots";
        uiFocus.deckActionSel = 0;
        syncDeckDom();
      } else if (xEdge) {
        if (isSeason) {
          if (prog.seasonDeck.length > 0) {
            const res = engine.promoteSeasonToEternal();
            if (res) engine.setDeckMode("eternal");
          } else {
            engine.setBanner("DRAFT A CARD FIRST TO PROMOTE!", 1.6);
          }
        } else {
          engine.selectEternalDeck((prog.activeEternalIdx + 1) % prog.eternalDecks.length);
        }
        syncDeckDom();
      } else if (invEdge) {
        if (!isSeason) {
          const idx = prog.activeEternalIdx;
          const ed = prog.eternalDecks[idx];
          engine.saveEternalDeck(idx, ed ? ed.name : (`Eternal ${idx + 1}`), g.activeDeck);
          engine.setBanner(`SAVED ETERNAL DECK E${idx + 1}`, 1.8);
          syncDeckDom();
        } else {
          saveCurrentDeckToServer();
        }
      } else if (uiFocus.deckZone === "slots") {
        const s = Math.max(0, Math.min(8, g.deckSel));
        const row = Math.floor(s / 3);
        const col = s % 3;
        const poolCols = isCompactViewport() ? (viewW <= 480 ? 2 : 3) : 6;
        if (lrDir) {
          if (col + lrDir > 2) { uiFocus.deckZone = "pool"; uiFocus.deckMobileTab = "pool"; g.collectionSel = Math.min(CARDS.length - 1, row * poolCols); }
          else if (col + lrDir < 0) { uiFocus.deckZone = "pool"; uiFocus.deckMobileTab = "pool"; g.collectionSel = Math.min(CARDS.length - 1, row * poolCols + (poolCols - 1)); }
          else { g.deckSel = row * 3 + col + lrDir; }
          syncDeckDom();
        } else if (navDir) {
          if (row + navDir < 0) { uiFocus.deckZone = "actions"; uiFocus.deckActionSel = 0; }
          else if (row + navDir > 2) {
            const acts = getDeckActions();
            uiFocus.deckZone = "actions";
            uiFocus.deckActionSel = Math.max(0, acts.length - 1);
          } else { g.deckSel = (row + navDir) * 3 + col; }
          syncDeckDom();
        } else if (acceptEdge) {
          uiFocus.deckZone = "pool";
          uiFocus.deckMobileTab = "pool";
          syncDeckDom();
        }
      } else if (uiFocus.deckZone === "pool") {
        const poolCols = isCompactViewport() ? (viewW <= 480 ? 2 : 3) : 6;
        const poolRows = Math.ceil(CARDS.length / poolCols);
        const c = Math.max(0, Math.min(CARDS.length - 1, g.collectionSel));
        const row = Math.floor(c / poolCols);
        const col = c % poolCols;
        if (lrDir) {
          if (col + lrDir < 0) { uiFocus.deckZone = "slots"; uiFocus.deckMobileTab = "slots"; g.deckSel = Math.min(8, Math.min(2, row) * 3 + 2); }
          else if (col + lrDir >= poolCols) { uiFocus.deckZone = "slots"; uiFocus.deckMobileTab = "slots"; g.deckSel = Math.min(8, Math.min(2, row) * 3); }
          else { g.collectionSel = Math.min(CARDS.length - 1, row * poolCols + col + lrDir); }
          syncDeckDom();
        } else if (navDir) {
          if (row + navDir < 0) { uiFocus.deckZone = "actions"; uiFocus.deckActionSel = 0; }
          else if (row + navDir >= poolRows) {
            const acts = getDeckActions();
            uiFocus.deckZone = "actions";
            uiFocus.deckActionSel = Math.max(0, acts.length - 1);
          } else { g.collectionSel = Math.min(CARDS.length - 1, (row + navDir) * poolCols + col); }
          syncDeckDom();
        } else if (acceptEdge) {
          const unlockedList = isSeason ? prog.seasonPool : prog.eternalUnlocked;
          if (unlockedList.indexOf(g.collectionSel) < 0) {
            engine.setBanner("DRAFT THIS CARD BY PLAYING ROUNDS!", 1.6);
          } else if (isSeason && prog.seasonDeck.length === 0) {
            engine.setBanner("PLAY A ROUND TO DRAFT YOUR FIRST CARD!", 1.6);
          } else {
            const targetSlot = isSeason ? Math.min(g.deckSel, prog.seasonDeck.length - 1) : g.deckSel;
            engine.setDeckCard(targetSlot, g.collectionSel);
            g.deckSel = targetSlot;
            syncDeckDom();
          }
        }
      } else {
        const acts = getDeckActions();
        const closeIdx = Math.max(0, acts.length - 1);
        const onClose = acts[uiFocus.deckActionSel] && acts[uiFocus.deckActionSel].id === "close";
        if (lrDir && acts.length > 0) {
          uiFocus.deckActionSel = (uiFocus.deckActionSel + lrDir + acts.length) % acts.length;
          syncDeckDom();
        } else if (navDir) {
          if (onClose && navDir < 0) { uiFocus.deckZone = "slots"; g.deckSel = Math.max(0, Math.min(8, 6 + (g.deckSel % 3))); }
          else if (!onClose && navDir > 0) { uiFocus.deckZone = "slots"; g.deckSel = g.deckSel % 3; }
          else if (!onClose && navDir < 0) { uiFocus.deckActionSel = closeIdx; }
          else if (onClose && navDir > 0) { uiFocus.deckActionSel = 0; }
          syncDeckDom();
        } else if (acceptEdge && acts.length > 0) {
          const act = acts[uiFocus.deckActionSel];
          if (act.id === "season") { engine.setDeckMode("season"); uiFocus.deckActionSel = 0; syncDeckDom(); }
          else if (act.id === "eternal") { engine.setDeckMode("eternal"); uiFocus.deckActionSel = 1; syncDeckDom(); }
          else if (act.id.charAt(0) === "e") { engine.selectEternalDeck(act.idx); syncDeckDom(); }
          else if (act.id === "promote") {
            const res = engine.promoteSeasonToEternal();
            if (res) { engine.setDeckMode("eternal"); uiFocus.deckActionSel = 1; }
            syncDeckDom();
          } else if (act.id === "save") {
            if (!isSeason) {
              const idx = prog.activeEternalIdx;
              const ed = prog.eternalDecks[idx];
              engine.saveEternalDeck(idx, ed ? ed.name : (`Eternal ${idx + 1}`), g.activeDeck);
              engine.setBanner(`SAVED ETERNAL DECK E${idx + 1}`, 1.8);
              syncDeckDom();
            } else {
              saveCurrentDeckToServer();
            }
          } else if (act.id === "close") {
            engine.setPhase(g.roomCount > 0 ? "playing" : "title");
          }
        }
      }
      if (deckEdge || backEdge || pauseEdge) engine.setPhase(g.roomCount > 0 ? "playing" : "title");
    } else if (g.phase === "graph") {
      if (lbEdge || rbEdge) {
        const order = ["loops", "canvas", "scores"];
        const cur = order.indexOf(uiFocus.graphMobileTab);
        const next = ((cur < 0 ? 0 : cur) + (rbEdge ? 1 : -1) + order.length) % order.length;
        uiFocus.graphMobileTab = order[next];
        syncGraphFocus();
        if (uiFocus.graphMobileTab === "canvas" && lastGraphData) drawLoopGraphCanvas(lastGraphData);
      } else if (lrDir || navDir) {
        const ordered = getOrderedGraphNodes(lastGraphData);
        if (ordered.length > 0) {
          const step = lrDir || navDir;
          const curIdx = ordered.findIndex((n) => n.id === selectedGraphNodeId);
          const nextIdx = ((curIdx < 0 ? 0 : curIdx) + step + ordered.length) % ordered.length;
          selectGraphNode(ordered[nextIdx].id);
        }
      } else if (xEdge) {
        syncGraphDom();
      } else if (acceptEdge) {
        const outs = ((lastGraphData && lastGraphData.edges) || []).filter((e) => e.from === selectedGraphNodeId);
        if (outs.length > 0) selectGraphNode(outs[0].to);
      }
      if (graphEdge || backEdge || pauseEdge) engine.setPhase(g.roomCount > 0 ? "playing" : "title");
    } else if (g.phase === "controls") {
      if (rebindState.active) {
        if (backEdge || ctrlEdge || pauseEdge) {
          rebindState = { active: false, mode: null, action: null };
          renderControlsList();
        }
        return;
      }
      if (lbEdge || rbEdge) {
        const tabs = ["touch", "pad", "kb"];
        const cur = tabs.indexOf(activeGuideTab);
        activeGuideTab = tabs[((cur < 0 ? 0 : cur) + (rbEdge ? 1 : -1) + tabs.length) % tabs.length];
        uiFocus.ctrlSel = 0;
        renderControlsList();
        return;
      }
      const items = getControlsFocusItems();
      if (navDir && items.length > 0) {
        uiFocus.ctrlSel = (uiFocus.ctrlSel + navDir + items.length) % items.length;
        syncControlsFocus();
        return;
      }
      if (lrDir && items[uiFocus.ctrlSel]) {
        const row = items[uiFocus.ctrlSel];
        if (activeGuideTab === "touch") {
          const field = row.getAttribute("data-touch-field");
          const spec = TOUCH_OPTION_ROWS.find((r) => r[0] === field);
          if (spec) {
            const opts = spec[2];
            const ci = opts.findIndex((o) => o[0] === controlConfig.touch[field]);
            controlConfig.touch[field] = opts[((ci < 0 ? 0 : ci) + lrDir + opts.length) % opts.length][0];
            saveControlConfig();
            applyTouchControlConfig();
            renderControlsList();
            return;
          }
        } else if (uiFocus.ctrlSel === 0) {
          const list = activeGuideTab === "pad" ? PAD_PRESETS : KB_PRESETS;
          const ci = list.findIndex((pr) => (activeGuideTab === "pad" ? matchesPadPreset(pr) : matchesKbPreset(pr)));
          const next = list[((ci < 0 ? 0 : ci) + lrDir + list.length) % list.length];
          if (activeGuideTab === "pad") controlConfig.pad = Object.assign({}, next.pad);
          else controlConfig.kb = Object.assign({}, next.kb);
          saveControlConfig();
          renderControlsList();
          return;
        }
      }
      if (acceptEdge && items[uiFocus.ctrlSel]) {
        const target = items[uiFocus.ctrlSel];
        if (target === btnControlsClose) {
          engine.setPhase(g.roomCount > 0 ? "playing" : "title");
        } else {
          const b = target.querySelector("button.bb-ctrl-bind-btn") || target.querySelector("button.bb-ctrl-opt-btn.bb-ctrl-opt-active") || target.querySelector("button");
          if (b) b.click();
        }
        return;
      }
      if (ctrlEdge || backEdge || pauseEdge) engine.setPhase(g.roomCount > 0 ? "playing" : "title");
    } else if (g.phase === "inventory") {
      if (lrDir || lbEdge || rbEdge) {
        uiFocus.invMobileTab = uiFocus.invMobileTab === "bag" ? "hero" : "bag";
        syncInventoryDom();
      }
      if (navDir && g.bag.length > 0) {
        uiFocus.invMobileTab = "bag";
        g.invSel = (g.invSel + navDir + g.bag.length) % g.bag.length;
        syncInventoryDom();
      }
      if (acceptEdge) {
        if (g.bag.length > 0) { engine.equipBagItem(g.invSel); syncInventoryDom(); }
        else engine.setPhase("playing");
      }
      if (xEdge && g.bag.length > 0) { engine.salvageBagItem(g.invSel); syncInventoryDom(); }
      if (invEdge || backEdge || pauseEdge) engine.setPhase("playing");
    } else if (g.phase === "forge") {
      if (isCompactViewport()) {
        if (lrDir && g.forgeSel < 4) {
          const row = Math.floor(g.forgeSel / 2);
          const col = g.forgeSel % 2;
          g.forgeSel = row * 2 + ((col + lrDir + 2) % 2);
          uiFocus.forgeLastCard = g.forgeSel;
          syncForgeDom();
        } else if (navDir) {
          if (g.forgeSel === 4) {
            g.forgeSel = navDir < 0 ? (2 + (uiFocus.forgeLastCard % 2)) : (uiFocus.forgeLastCard % 2);
          } else {
            const row = Math.floor(g.forgeSel / 2);
            const col = g.forgeSel % 2;
            if (navDir > 0) g.forgeSel = row === 0 ? (2 + col) : 4;
            else g.forgeSel = row === 1 ? col : 4;
            if (g.forgeSel < 4) uiFocus.forgeLastCard = g.forgeSel;
          }
          syncForgeDom();
        }
      } else {
        if (lrDir && g.forgeSel < 4) {
          g.forgeSel = (g.forgeSel + lrDir + 4) % 4;
          uiFocus.forgeLastCard = g.forgeSel;
          syncForgeDom();
        } else if (navDir) {
          if (navDir > 0) g.forgeSel = 4;
          else g.forgeSel = uiFocus.forgeLastCard;
          syncForgeDom();
        }
      }
      if (acceptEdge) {
        if (g.forgeSel === 4) engine.setPhase("playing");
        else { engine.forgeUpgradeEquipped(g.forgeSel); syncForgeDom(); }
      }
      if (backEdge || pauseEdge) engine.setPhase("playing");
    } else if (g.phase === "upgrade") {
      if (lbEdge || rbEdge) {
        const cur = g.techSel >= 12 ? uiFocus.techLastNode : g.techSel;
        const br = (Math.floor(cur / 4) + (rbEdge ? 1 : -1) + 3) % 3;
        const tr = cur % 4;
        g.techSel = br * 4 + tr;
        uiFocus.techLastNode = g.techSel;
        syncTechDom();
      } else if (g.techSel >= 12) {
        if (lrDir) { g.techSel = g.techSel === 12 ? 13 : 12; syncTechDom(); }
        else if (navDir < 0) { g.techSel = Math.floor(uiFocus.techLastNode / 4) * 4 + 3; syncTechDom(); }
        else if (navDir > 0) { g.techSel = Math.floor(uiFocus.techLastNode / 4) * 4; syncTechDom(); }
        else if (acceptEdge) {
          if (g.techSel === 13) { engine.respecTechs(); syncTechDom(); }
          else closeTechTree();
        }
      } else {
        let br = Math.floor(g.techSel / 4);
        let tr = g.techSel % 4;
        if (lrDir) { br = (br + lrDir + 3) % 3; g.techSel = br * 4 + tr; uiFocus.techLastNode = g.techSel; syncTechDom(); }
        else if (navDir) {
          if (tr + navDir > 3) { uiFocus.techLastNode = g.techSel; g.techSel = 12; }
          else if (tr + navDir < 0) { uiFocus.techLastNode = g.techSel; g.techSel = 12; }
          else { g.techSel = br * 4 + tr + navDir; uiFocus.techLastNode = g.techSel; }
          syncTechDom();
        }
        if (acceptEdge) { if (engine.canUnlockTech(g.techSel)) engine.unlockTech(g.techSel); syncTechDom(); }
      }
      if (techEdge || backEdge || pauseEdge) closeTechTree();
    } else if (g.phase === "shop") {
      if (isCompactViewport()) {
        if (lrDir && g.menuSel < 4) {
          const row = Math.floor(g.menuSel / 2);
          const col = g.menuSel % 2;
          g.menuSel = row * 2 + ((col + lrDir + 2) % 2);
          uiFocus.shopLastCard = g.menuSel;
          syncShopDom();
        } else if (navDir) {
          if (g.menuSel === 4) {
            g.menuSel = navDir < 0 ? (2 + (uiFocus.shopLastCard % 2)) : (uiFocus.shopLastCard % 2);
          } else {
            const row = Math.floor(g.menuSel / 2);
            const col = g.menuSel % 2;
            if (navDir > 0) g.menuSel = row === 0 ? (2 + col) : 4;
            else g.menuSel = row === 1 ? col : 4;
            if (g.menuSel < 4) uiFocus.shopLastCard = g.menuSel;
          }
          syncShopDom();
        }
      } else {
        if (lrDir && g.menuSel < 4) {
          g.menuSel = (g.menuSel + lrDir + 4) % 4;
          uiFocus.shopLastCard = g.menuSel;
          syncShopDom();
        } else if (navDir) {
          g.menuSel = navDir > 0 ? 4 : uiFocus.shopLastCard;
          syncShopDom();
        }
      }
      if (acceptEdge) { if (g.menuSel === 4) engine.setPhase("playing"); else { engine.buyShopSlot(g.menuSel); syncShopDom(); } }
      if (backEdge || pauseEdge) engine.setPhase("playing");
    } else if (g.phase === "pause") {
      const pBtns = getPauseButtons();
      if (navDir && pBtns.length > 0) { g.menuSel = (g.menuSel + navDir + pBtns.length) % pBtns.length; syncPauseDom(); }
      if (acceptEdge && pBtns[g.menuSel]) { pBtns[g.menuSel].click(); }
      if (backEdge || pauseEdge) engine.setPhase("playing");
    } else if (g.phase === "bossDraft") {
      const list = g.pendingDraft || [];
      if (lrDir && list.length > 0) {
        uiFocus.draftSel = (uiFocus.draftSel + lrDir + list.length) % list.length;
        syncBossDraftDom();
      } else if (acceptEdge && list[uiFocus.draftSel] !== undefined) {
        audio.unlock();
        engine.pickBossDraftCard(list[uiFocus.draftSel]);
        syncPhaseOverlays();
      }
    } else if (g.phase === "victory" || g.phase === "gameover") {
      const hasDraft = Boolean(g.pendingDraft && g.pendingDraft.length > 0 && !g.draftPicked);
      if (uiFocus.endZone === "draft" && hasDraft) {
        if (lrDir) {
          uiFocus.draftSel = (uiFocus.draftSel + lrDir + g.pendingDraft.length) % g.pendingDraft.length;
          syncEndDom();
        } else if (navDir > 0) {
          uiFocus.endZone = "buttons";
          g.menuSel = 0;
          syncEndDom();
        } else if (acceptEdge) {
          audio.unlock();
          engine.pickDraftCard(g.pendingDraft[uiFocus.draftSel]);
          if (g.pendingDraft && g.pendingDraft.length > 0) {
            uiFocus.draftSel = 0;
            uiFocus.endZone = "draft";
          } else {
            uiFocus.endZone = "buttons";
            g.menuSel = 0;
          }
          syncEndDom();
        } else if (backEdge) {
          engine.setPhase("title");
        }
      } else {
        const endBtns = [btnEndRestart, btnEndRewardAd, btnEndBoss, btnEndTitle].filter((b) => b && !b.classList.contains("hidden"));
        if (navDir < 0 && g.menuSel === 0 && hasDraft) {
          uiFocus.endZone = "draft";
          syncEndDom();
        } else if (navDir && endBtns.length > 0) {
          g.menuSel = (g.menuSel + navDir + endBtns.length) % endBtns.length;
          syncEndDom();
        }
        if (acceptEdge && endBtns[g.menuSel]) {
          endBtns[g.menuSel].click();
        }
        if (backEdge) engine.setPhase("title");
      }
    }
    if (engine.state.phase !== lastPhase) syncPhaseOverlays();
  }

  function pollGamepad(now) {
    let navDir = 0, lrDir = 0, mx = 0, my = 0, ax = 0, ay = 0, aimActive = false, anyStickActive = false;
    let anyA = false, anyB = false, anyX = false, anyY = false, anyLbBtn = false, anyRbBtn = false, anyLtBtn = false, anyRtBtn = false, anyStart = false, anySelect = false;
    const allPads = [];
    let gotDirectPocketPad = false;
    if (window.PocketPad && typeof window.PocketPad.getStateJson === "function") {
      try {
        const rawStr = window.PocketPad.getStateJson() || "";
        if (rawStr) {
          gotDirectPocketPad = true;
          if (rawStr !== lastPadJson) {
            lastPadJson = rawStr;
            const raw = JSON.parse(rawStr);
            if (raw && raw.connected) {
              if (typeof raw.events === "number" && raw.events > lastPadEventCount) {
                lastPadEventCount = raw.events;
              }
              const rawBtns = Array.isArray(raw.buttons) ? raw.buttons : [];
              for (let bi = 0; bi < 16; bi += 1) {
                const v = Boolean(rawBtns[bi]);
                const nb = cachedDirectNormBtns[bi];
                nb.pressed = v;
                nb.touched = v;
                nb.value = v ? 1 : 0;
              }
              const rawAxes = Array.isArray(raw.axes) ? raw.axes : [];
              cachedDirectNormAxes[0] = rawAxes[0] || 0;
              cachedDirectNormAxes[1] = rawAxes[1] || 0;
              cachedDirectNormAxes[2] = rawAxes[2] || 0;
              cachedDirectNormAxes[3] = rawAxes[3] || 0;
              cachedDirectPad.connected = true;
            } else {
              cachedDirectPad.connected = false;
            }
          }
          if (cachedDirectPad.connected) allPads.push(cachedDirectPad);
        }
      } catch (e) {}
    }
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let anyWebPadConnected = false;
    for (let pi = 0; pi < pads.length; pi += 1) {
      const gp = pads[pi];
      if (!gp || !gp.connected) continue;
      if (gotDirectPocketPad && gp.id && String(gp.id).indexOf("PocketPad") >= 0) continue;
      anyWebPadConnected = true;
      allPads.push(gp);
    }
    padDirectConnected = Boolean(cachedDirectPad.connected) || anyWebPadConnected;
    const rawButtons = new Array(12).fill(false);
    const rawEdges = new Array(12).fill(false);
    for (let pi = 0; pi < allPads.length; pi += 1) {
      const gp = allPads[pi];
      const lx = gp.axes[0] || 0, ly = gp.axes[1] || 0, rx = gp.axes[2] || 0, ry = gp.axes[3] || 0;
      if (Math.hypot(lx, ly) > 0.25) anyStickActive = true;
      if (Math.abs(lx) > 0.18 && Math.abs(lx) > Math.abs(mx)) mx = lx;
      if (Math.abs(ly) > 0.18 && Math.abs(ly) > Math.abs(my)) my = ly;
      if (Math.hypot(rx, ry) > 0.28) { ax = rx; ay = ry; aimActive = true; }
      const b = gp.buttons;
      let dpadHit = false;
      if (b[14] && b[14].pressed) { mx = -1; lrDir = -1; dpadHit = true; }
      if (b[15] && b[15].pressed) { mx = 1; lrDir = 1; dpadHit = true; }
      if (b[12] && b[12].pressed) { my = -1; navDir = -1; dpadHit = true; }
      if (b[13] && b[13].pressed) { my = 1; navDir = 1; dpadHit = true; }
      if (!dpadHit && gp.axes.length >= 8) {
        const hx = gp.axes[6] || 0, hy = gp.axes[7] || 0;
        if (hx < -0.45) { mx = -1; lrDir = -1; } else if (hx > 0.45) { mx = 1; lrDir = 1; }
        if (hy < -0.45) { my = -1; navDir = -1; } else if (hy > 0.45) { my = 1; navDir = 1; }
      }
      if (Math.abs(lx) > 0.45 && lrDir === 0) lrDir = lx > 0 ? 1 : -1;
      if (Math.abs(ly) > 0.45 && navDir === 0) navDir = ly > 0 ? 1 : -1;
      for (let bi = 0; bi < 12; bi += 1) {
        if (b[bi] && b[bi].pressed) rawButtons[bi] = true;
      }
      if (b[0] && b[0].pressed) anyA = true; if (b[1] && b[1].pressed) anyB = true;
      if (b[2] && b[2].pressed) anyX = true; if (b[3] && b[3].pressed) anyY = true;
      if (b[4] && b[4].pressed) anyLbBtn = true; if (b[5] && b[5].pressed) anyRbBtn = true;
      if (b[6] && b[6].pressed) anyLtBtn = true; if (b[7] && b[7].pressed) anyRtBtn = true;
      if (b[8] && b[8].pressed) anySelect = true; if (b[9] && b[9].pressed) anyStart = true;
    }
    for (let bi = 0; bi < 12; bi += 1) {
      rawEdges[bi] = rawButtons[bi] && !gpState.prevRaw[bi];
      gpState.prevRaw[bi] = rawButtons[bi];
    }
    const rny = navDir, rnx = lrDir; navDir = 0; lrDir = 0;
    if (rny !== 0) {
      if (gpState.navY !== rny) { navDir = rny; gpState.navY = rny; gpState.repY = 0; gpState.nextY = now + 240; }
      else if (now >= gpState.nextY) { navDir = rny; gpState.repY += 1; gpState.nextY = now + 145; }
    } else { gpState.navY = 0; gpState.repY = 0; }
    if (rnx !== 0) {
      if (gpState.navX !== rnx) { lrDir = rnx; gpState.navX = rnx; gpState.repX = 0; gpState.nextX = now + 240; }
      else if (now >= gpState.nextX) { lrDir = rnx; gpState.repX += 1; gpState.nextX = now + 145; }
    } else { gpState.navX = 0; gpState.repX = 0; }
    const edge = (down, key) => { const e = down && !gpState[key]; gpState[key] = down; return e; };
    const anyLb = anyLbBtn || anyRbBtn || anyLtBtn || anyRtBtn;
    return {
      mx, my, ax, ay, aimActive, anyStickActive,
      anyB, anyLb, anyX,
      rawButtons, rawEdges,
      acceptEdge: edge(anyA, "prevA"),
      backEdge: edge(anyB, "prevB"),
      xEdge: edge(anyX, "prevX"),
      invEdge: edge(anyY, "prevY"),
      lbEdge: edge(anyLbBtn, "prevLb"),
      rbEdge: edge(anyRbBtn, "prevRb"),
      pauseEdge: edge(anyStart, "prevStart"),
      ctrlEdge: edge(anySelect, "prevSelect"),
      navDir, lrDir,
    };
  }

  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", () => { setTimeout(resize, 120); });
  window.addEventListener("pageshow", () => { resize(); });
  function resetTransientInputs() {
    keys.clear();
    mouse.active = false;
    touchStick.active = false;
    touchStick.id = null;
    touchStick.mx = 0;
    touchStick.my = 0;
    touchBlinkHeld = false;
    touchJumpHeld = false;
    touchHitHeld = false;
    Object.keys(rightTouchMap).forEach((k) => { delete rightTouchMap[k]; });
    if (btnTouchBlink) btnTouchBlink.classList.remove("bb-tbtn-active");
    if (btnTouchJump) btnTouchJump.classList.remove("bb-tbtn-active");
    if (btnTouchHit) btnTouchHit.classList.remove("bb-tbtn-active");
    if (engine && typeof engine.setInput === "function") {
      engine.setInput({ moveX: 0, moveY: 0, jumpHeld: false, blinkHeld: false, slashReq: false });
    }
  }
  window.addEventListener("blur", resetTransientInputs);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      resetTransientInputs();
    } else {
      lastMs = performance.now();
      accum = 0;
      resize();
    }
  });
  if (window.visualViewport && typeof window.visualViewport.addEventListener === "function") {
    window.visualViewport.addEventListener("resize", resize);
  }
  window.addEventListener("pointerdown", () => {
    resetTitleIdle();
    audio.unlock();
    syncGameMusic();
  }, { passive: true });
  window.addEventListener("touchstart", resetTitleIdle, { passive: true });
  window.addEventListener("click", resetTitleIdle, { passive: true });
  window.addEventListener("wheel", resetTitleIdle, { passive: true });
  window.addEventListener("keydown", (e) => {
    keyboardSeen = true;
    resetTitleIdle();
    audio.unlock();
    syncGameMusic();
    const k = e.key.toLowerCase();
    const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
    if (rebindState.active && rebindState.mode === "kb" && engine.state.phase === "controls") {
      e.preventDefault();
      if (e.repeat) return;
      if (k === "escape") {
        rebindState = { active: false, mode: null, action: null };
        renderControlsList();
        return;
      }
      bindKbKey(rebindState.action, k);
      return;
    }
    if (k === "n" && !e.repeat && tag !== "input" && tag !== "textarea" && (engine.state.phase === "title" || engine.state.phase === "lore" || bookState.open)) {
      if (bookState.open) closeBookOverlay(); else openBookOverlay();
      return;
    }
    if (k === "m" && !e.repeat && tag !== "input" && tag !== "textarea") {
      if (audio.cycleMusicLevel) audio.cycleMusicLevel();
      syncPauseMusicLabel();
      syncGameMusic();
      return;
    }
    if (mapExpanded && (k === "escape" || k === "p")) {
      mapExpanded = false;
      return;
    }
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "tab"].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    const kb = controlConfig.kb;
    if (engine.state.phase === "playing") {
      if (k === kb.up || k === kb.down || k === kb.left || k === kb.right || k === "arrowup" || k === "arrowdown" || k === "arrowleft" || k === "arrowright") {
        mouse.active = false;
      }
      handleNav(
        0,
        0,
        k === kb.attack || k === "enter",
        k === kb.jump,
        k === kb.inventory || k === "i",
        k === "h" || k === "tab",
        false,
        k === "escape" || k === "p",
        k === kb.blink,
        false,
        k === kb.tech,
        k === kb.deck,
        k === kb.graph,
        k === "v",
        k === kb.lore,
        k === "[",
        k === "]"
      );
      return;
    }
    const lbKey = k === "[" || k === "q";
    const rbKey = k === "]" || k === "e";
    handleNav(k === "arrowup" ? -1 : (k === "arrowdown" ? 1 : 0), k === "arrowleft" ? -1 : (k === "arrowright" ? 1 : 0), k === "enter" || k === "f", k === " ", k === "y" || k === "i", k === "h" || k === "tab", k === "x", k === "escape" || k === "p", k === "shift" || k === "e" || k === "x", false, k === "t", k === "d", k === "g", k === "v", k === "l", lbKey, rbKey);
  });
  window.addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase(); keys.delete(k);
    if (k === controlConfig.kb.blink && engine.state.phase === "playing") handleNav(0, 0, false, false, false, false, false, false, false, true);
  });
  canvas.addEventListener("mousemove", (e) => {
    if (Date.now() - lastTouchAt < 500) return;
    const rect = canvas.getBoundingClientRect();
    const pr = lastWorldProj;
    mouse.x = (e.clientX - rect.left) / Math.max(0.01, pr.worldScale) + pr.rCamX - engine.state.px;
    mouse.y = (e.clientY - rect.top - pr.wy0 - (pr.camLiftPx || 0)) / Math.max(0.01, pr.worldScale) + pr.rCamY - engine.state.py;
    mouse.active = true;
  });
  canvas.addEventListener("mousedown", (e) => {
    if (Date.now() - lastTouchAt < 500) return;
    audio.unlock();
    if (engine.state.demoMode && engine.state.phaseLockMs <= 0) { engine.stopDemo(); syncPhaseOverlays(); return; }
    if (engine.state.phase === "playing") {
      const mRect = canvas.getBoundingClientRect();
      const lx = e.clientX - mRect.left;
      const ly = e.clientY - mRect.top;
      if (lx >= lastMinimapRect.x - 6 && lx <= lastMinimapRect.x + lastMinimapRect.w + 6 && ly >= lastMinimapRect.y - 6 && ly <= lastMinimapRect.y + lastMinimapRect.h + 6) {
        mapExpanded = !mapExpanded;
        return;
      }
      if (mapExpanded) {
        mapExpanded = false;
        return;
      }
    }
    if (e.button === 0 && engine.state.phase === "playing") handleNav(0, 0, true, false, false, false, false, false, false, false);
    else if (e.button === 2 && engine.state.phase === "playing") keys.add("mouse-blink");
  });
  canvas.addEventListener("mouseup", (e) => { if (Date.now() - lastTouchAt < 500) return; if (e.button === 2) { keys.delete("mouse-blink"); if (engine.state.phase === "playing") handleNav(0, 0, false, false, false, false, false, false, false, true); } });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  // Multi-touch Floating Virtual Joystick on Left 60% + Smart Forgiving Right-Side Fallback
  function triggerTouchBlinkStart() {
    touchBlinkHeld = true;
    if (btnTouchBlink) btnTouchBlink.classList.add("bb-tbtn-active");
    if (engine.state.phase === "playing" && engine.state.qte.active && engine.state.qte.btn === 2) {
      engine.executeBlink(true);
    }
  }
  function triggerTouchBlinkEnd() {
    const wasHeld = touchBlinkHeld;
    touchBlinkHeld = false;
    if (btnTouchBlink) btnTouchBlink.classList.remove("bb-tbtn-active");
    if (wasHeld && engine.state.phase === "playing" && (engine.state.blinkCharges > 0 || engine.state.qte.active)) {
      engine.setInput({ blinkExecReq: true });
    }
  }
  function triggerTouchHitStart() {
    touchHitHeld = true;
    if (btnTouchHit) btnTouchHit.classList.add("bb-tbtn-active");
    if (engine.state.phase === "playing") {
      if (engine.state.qte.active && engine.state.qte.btn === 0) engine.executeQteCounter();
      else if (!engine.interactRoom()) engine.setInput({ slashReq: true });
    }
  }
  function triggerTouchHitEnd() {
    touchHitHeld = false;
    if (btnTouchHit) btnTouchHit.classList.remove("bb-tbtn-active");
  }
  function triggerTouchJumpStart() {
    touchJumpHeld = true;
    if (btnTouchJump) btnTouchJump.classList.add("bb-tbtn-active");
    if (engine.state.phase === "playing") {
      if (engine.state.qte.active && engine.state.qte.btn === 1) engine.executeQteCounter();
      else engine.setInput({ jumpReq: true });
    }
  }
  function triggerTouchJumpEnd() {
    touchJumpHeld = false;
    if (btnTouchJump) btnTouchJump.classList.remove("bb-tbtn-active");
  }
  function findNearestTouchAction(clientX, clientY, relYRatio) {
    const candidates = [
      ["hit", btnTouchHit, 14],
      ["jump", btnTouchJump, 10],
    ];
    if (engine.hasMechanic("blink")) candidates.push(["blink", btnTouchBlink, 4]);
    let bestKind = null;
    let bestEdge = Infinity;
    for (let ci = 0; ci < candidates.length; ci += 1) {
      const kind = candidates[ci][0];
      const b = candidates[ci][1];
      const maxEdge = candidates[ci][2];
      if (!b || b.classList.contains("hidden")) continue;
      const br = b.getBoundingClientRect();
      if (br.width < 1) continue;
      const d = Math.hypot(clientX - (br.left + br.width * 0.5), clientY - (br.top + br.height * 0.5));
      const edgeDist = d - br.width * 0.5;
      if (edgeDist <= maxEdge && edgeDist < bestEdge) { bestEdge = edgeDist; bestKind = kind; }
    }
    if (!bestKind && relYRatio >= 0.55) return "hit";
    return bestKind;
  }
  function updateTouchStickFrom(t) {
    const dx = t.clientX - touchStick.ox;
    const dy = t.clientY - touchStick.oy;
    const dist = Math.hypot(dx, dy);
    const maxR = 62;
    if (dist < 0.14 * maxR) {
      touchStick.mx = 0;
      touchStick.my = 0;
    } else {
      const clamped = Math.min(maxR, dist) / maxR;
      touchStick.mx = (dx / dist) * clamped;
      touchStick.my = (dy / dist) * clamped;
      if (!coachState.moved) { coachState.moved = true; saveCoach(); }
    }
    touchStick.cx = t.clientX;
    touchStick.cy = t.clientY;
  }
  canvas.addEventListener("touchstart", (e) => {
    lastTouchAt = Date.now();
    touchSeen = true;
    audio.unlock();
    if (engine.state.demoMode && engine.state.phaseLockMs <= 0) { engine.stopDemo(); syncPhaseOverlays(); return; }
    if (engine.state.phase !== "playing") return;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    for (let i = 0; i < e.changedTouches.length; i += 1) {
      const t = e.changedTouches[i];
      const lx = t.clientX - rect.left;
      const ly = t.clientY - rect.top;
      if (lx >= lastMinimapRect.x - 8 && lx <= lastMinimapRect.x + lastMinimapRect.w + 8 && ly >= lastMinimapRect.y - 8 && ly <= lastMinimapRect.y + lastMinimapRect.h + 8) {
        mapExpanded = !mapExpanded;
        return;
      }
      if (mapExpanded) {
        mapExpanded = false;
        return;
      }
      const isLefty = controlConfig.touch.layout === "lefty";
      const inStickZone = isLefty ? lx >= rect.width * 0.40 : lx <= rect.width * 0.60;
      if (touchStick.id === null && inStickZone) {
        touchStick.id = t.identifier;
        touchStick.ox = t.clientX;
        touchStick.oy = t.clientY;
        touchStick.cx = t.clientX;
        touchStick.cy = t.clientY;
        touchStick.mx = 0;
        touchStick.my = 0;
        touchStick.active = true;
      } else if (isTouchUiActive() && !inStickZone) {
        const kind = findNearestTouchAction(t.clientX, t.clientY, ly / Math.max(1, rect.height));
        if (kind) {
          rightTouchMap[t.identifier] = kind;
          if (kind === "hit") triggerTouchHitStart();
          else if (kind === "jump") triggerTouchJumpStart();
          else if (kind === "blink") triggerTouchBlinkStart();
        }
      }
    }
  }, { passive: false });
  canvas.addEventListener("touchmove", (e) => {
    if (engine.state.phase !== "playing") return;
    lastTouchAt = Date.now();
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i += 1) {
      const t = e.changedTouches[i];
      if (touchStick.id !== null && t.identifier === touchStick.id) {
        updateTouchStickFrom(t);
      }
    }
  }, { passive: false });
  function endTouchStick(e) {
    lastTouchAt = Date.now();
    for (let i = 0; i < e.changedTouches.length; i += 1) {
      const t = e.changedTouches[i];
      if (touchStick.id !== null && t.identifier === touchStick.id) {
        touchStick.id = null;
        touchStick.active = false;
        touchStick.mx = 0;
        touchStick.my = 0;
      }
      const mapped = rightTouchMap[t.identifier];
      if (mapped) {
        delete rightTouchMap[t.identifier];
        if (mapped === "hit") triggerTouchHitEnd();
        else if (mapped === "jump") triggerTouchJumpEnd();
        else if (mapped === "blink") triggerTouchBlinkEnd();
      }
    }
  }
  canvas.addEventListener("touchend", endTouchStick, { passive: false });
  canvas.addEventListener("touchcancel", endTouchStick, { passive: false });

  // Mobile Touch Right-Thumb Action Buttons
  if (btnTouchBlink) {
    const startBlink = (e) => { e.preventDefault(); lastTouchAt = Date.now(); touchSeen = true; audio.unlock(); triggerTouchBlinkStart(); };
    const endBlink = (e) => { e.preventDefault(); lastTouchAt = Date.now(); triggerTouchBlinkEnd(); };
    btnTouchBlink.addEventListener("touchstart", startBlink, { passive: false });
    btnTouchBlink.addEventListener("touchend", endBlink, { passive: false });
    btnTouchBlink.addEventListener("touchcancel", endBlink, { passive: false });
  }
  if (btnTouchHit) {
    const startHit = (e) => { e.preventDefault(); lastTouchAt = Date.now(); touchSeen = true; audio.unlock(); triggerTouchHitStart(); };
    const clrHit = (e) => { e.preventDefault(); lastTouchAt = Date.now(); triggerTouchHitEnd(); };
    btnTouchHit.addEventListener("touchstart", startHit, { passive: false });
    btnTouchHit.addEventListener("touchend", clrHit, { passive: false });
    btnTouchHit.addEventListener("touchcancel", clrHit, { passive: false });
  }
  if (btnTouchJump) {
    const startJump = (e) => { e.preventDefault(); lastTouchAt = Date.now(); touchSeen = true; audio.unlock(); triggerTouchJumpStart(); };
    const clrJump = (e) => { e.preventDefault(); lastTouchAt = Date.now(); triggerTouchJumpEnd(); };
    btnTouchJump.addEventListener("touchstart", startJump, { passive: false });
    btnTouchJump.addEventListener("touchend", clrJump, { passive: false });
    btnTouchJump.addEventListener("touchcancel", clrJump, { passive: false });
  }

  // Mobile Top Quick-Bar Actions
  if (btnMobPause) btnMobPause.addEventListener("click", () => { audio.unlock(); engine.state.menuSel = 0; engine.setPhase("pause"); syncPhaseOverlays(); });
  if (btnMobTech) btnMobTech.addEventListener("click", () => { audio.unlock(); tryOpenTech(); });
  if (btnMobInv) btnMobInv.addEventListener("click", () => { audio.unlock(); engine.state.invSel = 0; engine.setPhase("inventory"); syncPhaseOverlays(); });
  if (btnMobDeck) btnMobDeck.addEventListener("click", () => { audio.unlock(); tryOpenDeck(); });
  if (btnMobGuide) btnMobGuide.addEventListener("click", () => { audio.unlock(); activeGuideTab = isTouchUiActive() ? "touch" : activeGuideTab; engine.setPhase("controls"); syncPhaseOverlays(); });

  // Guide Input Tabs & Tech Respec & Pause Touch Toggle
  if (btnGuideTabTouch) btnGuideTabTouch.addEventListener("click", () => { rebindState = { active: false, mode: null, action: null }; uiFocus.ctrlSel = 0; activeGuideTab = "touch"; renderControlsList(); });
  if (btnGuideTabPad) btnGuideTabPad.addEventListener("click", () => { rebindState = { active: false, mode: null, action: null }; uiFocus.ctrlSel = 0; activeGuideTab = "pad"; renderControlsList(); });
  if (btnGuideTabKb) btnGuideTabKb.addEventListener("click", () => { rebindState = { active: false, mode: null, action: null }; uiFocus.ctrlSel = 0; activeGuideTab = "kb"; renderControlsList(); });
  if (btnTechRespec) btnTechRespec.addEventListener("click", () => { audio.unlock(); engine.respecTechs(); syncTechDom(); });
  if (btnPauseMusic) btnPauseMusic.addEventListener("click", () => {
    audio.unlock();
    if (audio.cycleMusicLevel) audio.cycleMusicLevel();
    syncPauseMusicLabel();
    syncGameMusic();
  });
  if (btnPauseTouch) btnPauseTouch.addEventListener("click", () => {
    audio.unlock();
    cycleTouchModePref();
  });
  if (btnPausePaperRim) btnPausePaperRim.addEventListener("click", () => {
    audio.unlock();
    paperRimEnabled = !paperRimEnabled;
    try { window.localStorage.setItem("bb.paperRim.v1", paperRimEnabled ? "1" : "0"); } catch (e) {}
    syncPausePaperRimLabel();
  });
  if (btnPauseAds) btnPauseAds.addEventListener("click", () => {
    audio.unlock();
    adManager.setEnabled(!adManager.isEnabled());
    syncPauseAdsLabel();
    const ph = engine.state.phase;
    adManager.syncBanner(adBannerSlot, ph === "title" || ph === "gameover" || ph === "victory");
  });
  if (btnEndRewardAd) btnEndRewardAd.addEventListener("click", () => {
    audio.unlock();
    if (pendingAdGoldBonus > 0 || !adManager.isEnabled()) return;
    btnEndRewardAd.disabled = true;
    btnEndRewardAd.textContent = "LOADING AD...";
    adManager.showRewardedAd((res) => {
      if (res && res.ok) {
        pendingAdGoldBonus = res.bonusGold || 60;
        btnEndRewardAd.textContent = "BONUS READY (+" + pendingAdGoldBonus + "G)!";
      } else {
        btnEndRewardAd.disabled = false;
        btnEndRewardAd.textContent = "WATCH AD -> +60G NEXT RUN";
      }
    });
  });

  btnStartRun.addEventListener("click", () => { audio.unlock(); engine.startRun({ instantBoss: false }); syncPhaseOverlays(); });
  if (btnCycleMode) btnCycleMode.addEventListener("click", () => { audio.unlock(); engine.setDeckMode(engine.state.deckMode === "season" ? "eternal" : "season"); syncTitleDom(); });
  if (btnToggleWeeklyReset) btnToggleWeeklyReset.addEventListener("click", () => {
    audio.unlock();
    const cur = engine.getProgression();
    engine.setWeeklyResetUnlocks(cur.weeklyResetUnlocks === false);
    syncTitleDom();
  });
  if (btnPlayerProfile) btnPlayerProfile.addEventListener("click", () => {
    audio.unlock();
    const raw = window.prompt(
      "Set player display name, or paste a friend's/saved player code (e.g. p_...) to switch profiles:\nCurrent Save ID: " + browserPlayerId,
      browserPlayerName
    );
    if (raw === null) return;
    const val = raw.trim();
    if (!val) return;
    if (/^p_[a-z0-9_-]{4,40}$/i.test(val)) {
      browserPlayerId = val.toLowerCase();
      writeBrowserCookie(PLAYER_COOKIE_NAME, browserPlayerId);
      try { window.localStorage.setItem(PLAYER_ID_STORAGE_KEY, browserPlayerId); } catch (e) {}
      loadProgression();
      loadSavedDecks();
      syncTitleDom();
      return;
    }
    browserPlayerName = val.slice(0, 24);
    try { window.localStorage.setItem(PLAYER_NAME_STORAGE_KEY, browserPlayerName); } catch (e) {}
    syncPlayerProfileButton();
    apiFetch("./api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerName: browserPlayerName }),
    }).catch(() => {});
  });
  btnStartBoss.addEventListener("click", () => { audio.unlock(); engine.startRun({ instantBoss: true }); syncPhaseOverlays(); });
  btnStartDemo.addEventListener("click", () => { audio.unlock(); engine.startDemo(engine.state.demoRunIdx); syncPhaseOverlays(); });
  btnTitleDeck.addEventListener("click", () => { audio.unlock(); tryOpenDeck(); });
  btnTitleLore.addEventListener("click", () => { audio.unlock(); engine.setPhase("lore"); syncPhaseOverlays(); });
  if (btnTitleBook) btnTitleBook.addEventListener("click", () => openBookOverlay());
  if (btnLoreReadBook) btnLoreReadBook.addEventListener("click", () => openBookOverlay());
  if (btnBookClose) btnBookClose.addEventListener("click", () => closeBookOverlay());
  if (btnBookFontDown) btnBookFontDown.addEventListener("click", () => { bookState.fontIdx = Math.max(0, bookState.fontIdx - 1); saveBookBookmark(); applyBookFontSize(); });
  if (btnBookFontUp) btnBookFontUp.addEventListener("click", () => { bookState.fontIdx = Math.min(2, bookState.fontIdx + 1); saveBookBookmark(); applyBookFontSize(); });
  if (btnBookTabChapters) btnBookTabChapters.addEventListener("click", () => { bookState.mobileTab = "chapters"; bookState.zone = "chapters"; renderBookDom(); });
  if (btnBookTabRead) btnBookTabRead.addEventListener("click", () => { bookState.mobileTab = "read"; bookState.zone = "reader"; renderBookDom(); });
  if (btnBookPrev) btnBookPrev.addEventListener("click", () => stepBookChapter(-1));
  if (btnBookNext) btnBookNext.addEventListener("click", () => stepBookChapter(1));
  if (btnBookPrevBottom) btnBookPrevBottom.addEventListener("click", () => stepBookChapter(-1));
  if (btnBookNextBottom) btnBookNextBottom.addEventListener("click", () => stepBookChapter(1));
  if (bookReaderScroll) bookReaderScroll.addEventListener("scroll", () => {
    if (bookScrollSaveTimer) clearTimeout(bookScrollSaveTimer);
    bookScrollSaveTimer = setTimeout(saveBookBookmark, 250);
  }, { passive: true });
  btnTitleGraph.addEventListener("click", () => { audio.unlock(); engine.setPhase("graph"); syncPhaseOverlays(); });
  btnCycleHero.addEventListener("click", () => { audio.unlock(); engine.state.heroIdx = (engine.state.heroIdx + 1) % 4; syncTitleDom(); });
  btnCycleDanger.addEventListener("click", () => { audio.unlock(); engine.state.danger = (engine.state.danger + 1) % 6; syncTitleDom(); });
  btnInvEquip.addEventListener("click", () => { engine.equipBagItem(engine.state.invSel); syncInventoryDom(); });
  btnInvSalvage.addEventListener("click", () => { engine.salvageBagItem(engine.state.invSel); syncInventoryDom(); });
  btnInvClose.addEventListener("click", () => { engine.setPhase("playing"); syncPhaseOverlays(); });
  if (btnInvTabHero) btnInvTabHero.addEventListener("click", () => { uiFocus.invMobileTab = "hero"; syncInventoryDom(); });
  if (btnInvTabBag) btnInvTabBag.addEventListener("click", () => { uiFocus.invMobileTab = "bag"; syncInventoryDom(); });
  btnForgeClose.addEventListener("click", () => { engine.setPhase("playing"); syncPhaseOverlays(); });
  btnControlsClose.addEventListener("click", () => { rebindState = { active: false, mode: null, action: null }; engine.setPhase(engine.state.roomCount > 0 ? "playing" : "title"); syncPhaseOverlays(); });
  btnShopClose.addEventListener("click", () => { engine.setPhase("playing"); syncPhaseOverlays(); });
  btnTechClose.addEventListener("click", () => { closeTechTree(); });
  [btnTechTab0, btnTechTab1, btnTechTab2].forEach((tabBtn, br) => {
    if (!tabBtn) return;
    tabBtn.addEventListener("click", () => {
      const tier = engine.state.techSel < 12 ? (engine.state.techSel % 4) : (uiFocus.techLastNode % 4);
      engine.state.techSel = br * 4 + tier;
      uiFocus.techLastNode = engine.state.techSel;
      syncTechDom();
    });
  });
  if (btnDeckTabSlots) btnDeckTabSlots.addEventListener("click", () => { uiFocus.deckMobileTab = "slots"; uiFocus.deckZone = "slots"; syncDeckDom(); });
  if (btnDeckTabPool) btnDeckTabPool.addEventListener("click", () => { uiFocus.deckMobileTab = "pool"; uiFocus.deckZone = "pool"; syncDeckDom(); });
  if (btnDeckModeSeason) btnDeckModeSeason.addEventListener("click", () => { audio.unlock(); engine.setDeckMode("season"); syncDeckDom(); });
  if (btnDeckModeEternal) btnDeckModeEternal.addEventListener("click", () => { audio.unlock(); engine.setDeckMode("eternal"); syncDeckDom(); });
  if (btnDeckToggleWeeklyReset) btnDeckToggleWeeklyReset.addEventListener("click", () => {
    audio.unlock();
    const cur = engine.getProgression();
    engine.setWeeklyResetUnlocks(cur.weeklyResetUnlocks === false);
    syncDeckDom();
    syncTitleDom();
  });
  if (btnResetSeasonLoop) btnResetSeasonLoop.addEventListener("click", () => {
    audio.unlock();
    engine.resetSeasonLoopNow();
    syncDeckDom();
    syncTitleDom();
  });
  if (btnDeckPromote) btnDeckPromote.addEventListener("click", () => {
    audio.unlock();
    const res = engine.promoteSeasonToEternal();
    if (res) { engine.setDeckMode("eternal"); syncDeckDom(); }
  });
  btnDeckSave.addEventListener("click", () => {
    if (engine.state.deckMode === "eternal") {
      const idx = engine.state.progression.activeEternalIdx;
      const ed = engine.state.progression.eternalDecks[idx];
      engine.saveEternalDeck(idx, ed ? ed.name : (`Eternal ${idx + 1}`), engine.state.activeDeck);
      engine.setBanner(`SAVED ETERNAL DECK E${idx + 1}`, 1.8);
      syncDeckDom();
    } else {
      saveCurrentDeckToServer();
    }
  });
  btnDeckClose.addEventListener("click", () => { engine.setPhase(engine.state.roomCount > 0 ? "playing" : "title"); syncPhaseOverlays(); });
  btnGraphRefresh.addEventListener("click", () => { syncGraphDom(); });
  btnGraphClose.addEventListener("click", () => { engine.setPhase(engine.state.roomCount > 0 ? "playing" : "title"); syncPhaseOverlays(); });
  if (btnGraphTabLoops) btnGraphTabLoops.addEventListener("click", () => { uiFocus.graphMobileTab = "loops"; syncGraphFocus(); });
  if (btnGraphTabCanvas) btnGraphTabCanvas.addEventListener("click", () => { uiFocus.graphMobileTab = "canvas"; syncGraphFocus(); if (lastGraphData) drawLoopGraphCanvas(lastGraphData); });
  if (btnGraphTabScores) btnGraphTabScores.addEventListener("click", () => { uiFocus.graphMobileTab = "scores"; syncGraphFocus(); });
  if (graphCanvas) {
    graphCanvas.addEventListener("pointerdown", (ev) => {
      if (!lastGraphData || !lastGraphData.nodes) return;
      const rect = graphCanvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = ev.clientX - rect.left;
      const py = ev.clientY - rect.top;
      let bestId = null;
      let bestDist = Infinity;
      const hitRadiusCss = 44;
      for (let i = 0; i < lastGraphData.nodes.length; i += 1) {
        const n = lastGraphData.nodes[i];
        const nx = n.x * rect.width;
        const ny = n.y * rect.height;
        const d = Math.hypot(px - nx, py - ny);
        if (d < bestDist) {
          bestDist = d;
          bestId = n.id;
        }
      }
      if (bestId && bestDist <= hitRadiusCss) {
        selectGraphNode(bestId);
      }
    });
  }
  btnPauseResume.addEventListener("click", () => { engine.setPhase("playing"); syncPhaseOverlays(); });
  btnPauseDeck.addEventListener("click", () => { tryOpenDeck(); });
  btnPauseLore.addEventListener("click", () => { engine.setPhase("lore"); syncPhaseOverlays(); });
  btnPauseGraph.addEventListener("click", () => { engine.setPhase("graph"); syncPhaseOverlays(); });
  btnCsNext.addEventListener("click", () => { audio.unlock(); advanceCutsceneAction(); });
  if (btnCsMute) btnCsMute.addEventListener("click", () => {
    audio.unlock();
    if (cutsceneNeedTapSound) { cutsceneNeedTapSound = false; cutsceneMuted = false; }
    else cutsceneMuted = !cutsceneMuted;
    if (cutsceneVideo) {
      cutsceneVideo.muted = cutsceneMuted;
      if (!cutsceneMuted) {
        const pr = cutsceneVideo.play();
        if (pr && typeof pr.catch === "function") pr.catch(() => {});
      }
    }
    updateCsMuteBtn();
  });
  btnCsSkip.addEventListener("click", () => { audio.unlock(); engine.skipCutscene(); syncPhaseOverlays(); });
  if (btnLorePlayAll) btnLorePlayAll.addEventListener("click", () => { audio.unlock(); engine.startCutsceneReel(0, true); syncPhaseOverlays(); });
  if (btnJournalClose) btnJournalClose.addEventListener("click", () => { audio.unlock(); engine.closeJournalNote(); syncPhaseOverlays(); });
  btnLoreClose.addEventListener("click", () => { engine.setPhase(engine.state.roomCount > 0 ? "playing" : "title"); syncPhaseOverlays(); });
  if (btnLoreTabRelics) btnLoreTabRelics.addEventListener("click", () => { uiFocus.loreMobileTab = "relics"; uiFocus.loreZone = "relics"; syncLoreDom(); });
  if (btnLoreTabDetails) btnLoreTabDetails.addEventListener("click", () => { uiFocus.loreMobileTab = "details"; uiFocus.loreZone = "cutscenes"; syncLoreDom(); });
  btnPauseTech.addEventListener("click", () => { tryOpenTech(); });
  btnPauseInv.addEventListener("click", () => { engine.state.invSel = 0; engine.setPhase("inventory"); syncPhaseOverlays(); });
  btnPauseCtrl.addEventListener("click", () => { engine.setPhase("controls"); syncPhaseOverlays(); });
  btnPauseRestart.addEventListener("click", () => { engine.startRun({ instantBoss: false }); syncPhaseOverlays(); });
  btnPauseTitle.addEventListener("click", () => { engine.setPhase("title"); syncPhaseOverlays(); });
  btnEndRestart.addEventListener("click", () => {
    const bonus = pendingAdGoldBonus;
    pendingAdGoldBonus = 0;
    engine.startRun({ instantBoss: false });
    if (bonus > 0) { engine.state.gold += bonus; engine.state.totalGoldEarned += bonus; engine.setBanner("AD BONUS: +" + bonus + "G!", 2.2); }
    syncPhaseOverlays();
  });
  btnEndBoss.addEventListener("click", () => { engine.startRun({ instantBoss: true }); syncPhaseOverlays(); });
  btnEndTitle.addEventListener("click", () => { engine.setPhase("title"); syncPhaseOverlays(); });

  function syncTouchHudAndCoach() {
    const g = engine.state;
    const playing = g.phase === "playing" && !g.demoMode;
    const showTouch = playing && isTouchUiActive();
    const showPauseRecovery = playing && !showTouch && (touchSeen || Boolean(window.PocketPad));
    const touchUiState = showTouch ? "full" : (showPauseRecovery ? "pause" : "off");
    if (touchUiState !== lastShowTouch) {
      lastShowTouch = touchUiState;
      if (mobileTopBar) {
        mobileTopBar.classList.toggle("hidden", touchUiState === "off");
        mobileTopBar.classList.toggle("bb-topbar-pause-only", touchUiState === "pause");
      }
      if (mobileTouchPad) mobileTouchPad.classList.toggle("hidden", touchUiState !== "full");
    }
    if (!playing) {
      if (lastCoachKey !== "") {
        lastCoachKey = "";
        if (coachBanner) coachBanner.classList.add("hidden");
      }
      return;
    }
    let anyBleed = false;
    for (let i = 0; i < g.enemies.length; i += 1) {
      const e = g.enemies[i];
      if (typeof e._execReady === "boolean" ? e._execReady : engine.isEnemyExecReady(e)) { anyBleed = true; break; }
    }
    if (anyBleed && !coachState.sawBleed) { coachState.sawBleed = true; saveCoach(); }
    if (g.blinkKills > 0 && !coachState.execKill) { coachState.execKill = true; saveCoach(); }
    if (g.execStumbleT > 0 && !coachState.stumbled) { coachState.stumbled = true; saveCoach(); }
    if (showTouch) {
      if (btnMobDeck) btnMobDeck.classList.toggle("hidden", !engine.hasMechanic("deck"));
      if (btnMobTech) btnMobTech.classList.toggle("hidden", !engine.hasMechanic("techForge"));
      if (mobTechBadge && g.skillPts !== lastSkillPtsBadge) {
        lastSkillPtsBadge = g.skillPts;
        mobTechBadge.classList.toggle("hidden", g.skillPts <= 0);
        mobTechBadge.textContent = "+" + String(g.skillPts);
      }
      if (mobileTouchPad) mobileTouchPad.classList.toggle("bb-touch-no-blink", !engine.hasMechanic("blink"));
      if (btnTouchBlink) {
        btnTouchBlink.classList.toggle("hidden", !engine.hasMechanic("blink"));
        const readyGlow = anyBleed && g.blinkCharges > 0;
        if (readyGlow !== lastAnyBleedReady) {
          lastAnyBleedReady = readyGlow;
          btnTouchBlink.classList.toggle("bb-tbtn-exec-ready", readyGlow);
          if (touchBlinkLabel) touchBlinkLabel.textContent = readyGlow ? "KILL!" : "BLINK";
        }
        const pk = String(g.blinkCharges) + "/" + String(g.blinkMaxCharges);
        if (touchBlinkPips && pk !== lastTouchBlinkPipsKey) {
          lastTouchBlinkPipsKey = pk;
          clearEl(touchBlinkPips);
          for (let ci = 0; ci < Math.min(4, g.blinkMaxCharges); ci += 1) {
            touchBlinkPips.appendChild(el("span", { className: "bb-tpip" + (ci < g.blinkCharges ? " bb-tpip-on" : "") }));
          }
        }
      }
      if (btnTouchHit && touchHitIcon && touchHitLabel) {
        const prompt = engine.interactPrompt();
        const isParry = g.qte.active && g.qte.btn === 0;
        const hitKey = isParry ? "PARRY!" : (prompt ? (prompt.kind === "heal" ? "HEAL" : (prompt.kind === "lore" ? "NOTE" : (prompt.text.indexOf("SHOP") >= 0 ? "SHOP" : (prompt.text.indexOf("FORGE") >= 0 ? "FORGE" : (prompt.text.indexOf("FLOOR") >= 0 ? "ENTER" : "LOOT"))))) : "HIT");
        if (hitKey !== lastHitBtnKey) {
          lastHitBtnKey = hitKey;
          btnTouchHit.classList.toggle("bb-tbtn-interact", hitKey !== "HIT");
          touchHitIcon.textContent = isParry ? "🛡" : (hitKey === "HEAL" ? "✚" : (hitKey === "NOTE" ? "📜" : (hitKey !== "HIT" ? "★" : "⚔")));
          touchHitLabel.textContent = hitKey;
        }
        const hLit = (g.slashComboT || 0) > 0 ? ((g.slashCombo || 0) + 1) : 0;
        const hPipsKey = String(hLit) + ":" + (hitKey === "HIT" ? "1" : "0");
        if (touchHitPips && hPipsKey !== lastTouchHitPipsKey) {
          lastTouchHitPipsKey = hPipsKey;
          clearEl(touchHitPips);
          if (hitKey === "HIT") {
            for (let hp = 0; hp < 3; hp += 1) {
              const cls = "bb-tpip" + (hp < hLit ? (hp === 2 ? " bb-tpip-fin" : " bb-tpip-combo") : "");
              touchHitPips.appendChild(el("span", { className: cls }));
            }
          }
        }
      }
      if (btnTouchJump && touchJumpIcon && touchJumpLabel) {
        const canGlide = engine.hasMechanic("glide");
        const airborne = canGlide && ((g.pz - (g.groundZ || 0)) > 6 || g.gliding);
        const isDodge = g.qte.active && g.qte.btn === 1;
        const jumpKey = isDodge ? "DODGE!" : (airborne ? "GLIDE" : "JUMP");
        if (jumpKey !== lastJumpBtnKey) {
          lastJumpBtnKey = jumpKey;
          btnTouchJump.classList.toggle("bb-tbtn-glide", airborne);
          btnTouchJump.classList.toggle("bb-tbtn-interact", isDodge);
          touchJumpIcon.textContent = airborne ? "🦅" : "⇧";
          touchJumpLabel.textContent = jumpKey;
        }
      }
    }
    if (coachBanner) {
      let msg = "";
      let isBlood = false;
      const ul = engine.getEffectiveUnlockLevel();
      const anyFlyer = g.enemies.some((e) => e && e.hp > 0 && e.spawnT <= 0 && e.dashOnly);
      if (g.execStumbleT > 0) {
        msg = "TIP: Wait for RED + BLOOD before Blinking!";
        isBlood = true;
      } else if (ul === 0 && (g.floorSealsRequired || 0) > 0 && (g.floorSealsBroken || 0) < g.floorSealsRequired && g.enemies.length === 0) {
        msg = `Clear ${g.floorSealsRequired - g.floorSealsBroken} ♦ Seal Room(s) to unseal Boss 1 → Unlock BLINK!`;
      } else if (ul === 0 && g.enemies.length > 0) {
        msg = "SLASH enemies [F / A / CLICK] & jump shockwaves — Beat Boss 1 to unlock BLINK!";
      } else if (anyBleed && !coachState.execKill) {
        msg = "BLEEDING = INSTANT KILL! Hold BLINK + Aim → Release!";
        isBlood = true;
      } else if (ul === 1 && g.enemies.length > 0 && !coachState.execKill) {
        msg = "BLINK UNLOCKED! Hit foes until RED + BLOOD, then Hold & Release BLINK!";
      } else if (ul === 2 && !g.gliding && g.floorNum === 3 && g.roomsCleared < 2) {
        msg = "GLIDE UNLOCKED! Hold JUMP mid-air to cross gaps & Plunge Crit!";
      } else if (anyFlyer && !(g.aerialClashes > 0) && !coachState.execKill) {
        msg = "FLYER! Chain Jump Crystals & BLINK-DASH!";
      } else if (engine.hasMechanic("techForge") && g.skillPts > 0 && !coachState.spentSkill) {
        msg = "NEW SKILL POINT! Tap ✦ Skills or press [T] to power up!";
      } else if (g.enemies.length > 0 && !coachState.sawBleed && !anyBleed && !coachState.execKill && engine.hasMechanic("blink")) {
        msg = "Hit enemies until they flash RED & drip BLOOD!";
      }
      const nextKey = isBlood ? ("B:" + msg) : msg;
      if (nextKey !== lastCoachKey) {
        lastCoachKey = nextKey;
        if (msg) {
          coachBanner.textContent = msg;
          coachBanner.classList.toggle("bb-coach-blood", isBlood);
          coachBanner.classList.remove("hidden");
        } else {
          coachBanner.classList.add("hidden");
        }
      }
    }
  }

  function tick(now) {
    let dt = Math.min(0.05, Math.max(0.001, (now - lastMs) / 1000));
    lastMs = now;
    fpsSmoothed = fpsSmoothed * 0.92 + (1 / dt) * 0.08;
    // Snap near-60Hz display cadence cleanly to FIXED_DT to eliminate 0/2-step micro-judder
    if (dt >= 1 / 64 && dt <= 1 / 56) dt = FIXED_DT;
    if (!tintsWarmed && sprites.isReady()) {
      tintsWarmed = true;
      const keysToWarm = ["enemy-swarmer", "enemy-brute", "enemy-charger", "enemy-sniper", "enemy-elite", "boss-mr-data"];
      for (let hi = 0; hi < HEROES.length; hi += 1) keysToWarm.push(HEROES[hi].spriteKey);
      sprites.queueTintWarmup(keysToWarm, "#ef4444");
    }
    sprites.pumpTintWarmup();
    // Always tick down phaseLockMs even when engine.step() is skipped in menus/cutscenes
    if (engine.state.phaseLockMs > 0) {
      engine.state.phaseLockMs = Math.max(0, engine.state.phaseLockMs - dt * 1000);
    }
    const gp = pollGamepad(now);
    if (rebindState.active && rebindState.mode === "pad" && engine.state.phase === "controls") {
      for (let bi = 0; bi < 12; bi += 1) {
        if (gp.rawEdges[bi]) {
          bindPadButton(rebindState.action, bi);
          window.requestAnimationFrame(tick);
          return;
        }
      }
    }
    if (Math.hypot(gp.mx, gp.my) > 0.18 || gp.anyStickActive || gp.navDir || gp.lrDir) {
      mouse.active = false;
    }
    const kb = controlConfig.kb;
    const isPlayingNow = engine.state.phase === "playing";
    let mx = (keys.has(kb.right) || (!kbBoundToAction("arrowright") && keys.has("arrowright")) ? 1 : 0) - (keys.has(kb.left) || (!kbBoundToAction("arrowleft") && keys.has("arrowleft")) ? 1 : 0);
    let my = (keys.has(kb.down) || (!kbBoundToAction("arrowdown") && keys.has("arrowdown")) ? 1 : 0) - (keys.has(kb.up) || (!kbBoundToAction("arrowup") && keys.has("arrowup")) ? 1 : 0);
    if (Math.abs(gp.mx) > Math.abs(mx)) mx = gp.mx;
    if (Math.abs(gp.my) > Math.abs(my)) my = gp.my;
    if (touchStick.active && Math.hypot(touchStick.mx, touchStick.my) > Math.hypot(mx, my)) {
      mx = touchStick.mx;
      my = touchStick.my;
    }
    const padCfg = controlConfig.pad;
    const padAttackEdge = isPlayingNow ? Boolean(gp.rawEdges[padCfg.attack]) : gp.acceptEdge;
    const padJumpEdge = isPlayingNow ? Boolean(gp.rawEdges[padCfg.jump]) : gp.backEdge;
    const padJumpHeld = isPlayingNow ? Boolean(gp.rawButtons[padCfg.jump]) : gp.anyB;
    const padBlinkHeld = isPlayingNow
      ? (Boolean(gp.rawButtons[padCfg.blink]) || (padCfg.blinkAlt >= 0 && Boolean(gp.rawButtons[padCfg.blinkAlt])))
      : (gp.anyLb || gp.anyX);
    const padInvEdge = isPlayingNow ? Boolean(gp.rawEdges[padCfg.inventory]) : gp.invEdge;
    const padPauseEdge = isPlayingNow ? Boolean(gp.rawEdges[padCfg.pause]) : gp.pauseEdge;
    const padGuideEdge = isPlayingNow ? Boolean(gp.rawEdges[padCfg.guide]) : gp.ctrlEdge;
    const blinkHeldNow = keys.has(kb.blink) || keys.has("mouse-blink") || touchBlinkHeld || padBlinkHeld;
    const prevBlink = engine.state.blinkHeld;
    if (engine.state.demoMode && engine.state.phaseLockMs <= 0 && (Math.hypot(mx, my) > 0.72 || gp.navDir || gp.lrDir)) {
      engine.stopDemo();
      syncPhaseOverlays();
    }
    const inputPatch = { moveX: mx, moveY: my, aimX: gp.aimActive ? gp.ax : mouse.x, aimY: gp.aimActive ? gp.ay : mouse.y, aimActive: gp.aimActive || (mouse.active && isPlayingNow), jumpHeld: keys.has(kb.jump) || touchJumpHeld || padJumpHeld, blinkHeld: blinkHeldNow };
    if (touchHitHeld && isPlayingNow && engine.state.slashCd <= 0 && !engine.interactPrompt()) {
      inputPatch.slashReq = true;
    }
    engine.setInput(inputPatch);
    const anyPadNav = gp.navDir || gp.lrDir || padAttackEdge || padJumpEdge || padInvEdge || padGuideEdge || gp.xEdge || padPauseEdge || gp.lbEdge || gp.rbEdge || (blinkHeldNow && !prevBlink) || (!blinkHeldNow && prevBlink);
    if (anyPadNav) {
      audio.unlock();
      syncGameMusic();
      handleNav(gp.navDir, gp.lrDir, padAttackEdge, padJumpEdge, padInvEdge, padGuideEdge, gp.xEdge, padPauseEdge, blinkHeldNow && !prevBlink, !blinkHeldNow && prevBlink, false, false, false, false, false, gp.lbEdge, gp.rbEdge);
    }
    if (engine.state.phase === "title" && !bookState.open) {
      if (gp.anyStickActive || gp.navDir || gp.lrDir || gp.acceptEdge || gp.backEdge || gp.xEdge || gp.invEdge || gp.lbEdge || gp.rbEdge || gp.pauseEdge || gp.ctrlEdge || keys.size > 0) {
        resetTitleIdle();
      }
      const prevRem = Math.ceil(AUTO_DEMO_IDLE_SEC - (engine.state.titleIdleT || 0));
      engine.state.titleIdleT = (engine.state.titleIdleT || 0) + dt;
      const nextRem = Math.max(0, Math.ceil(AUTO_DEMO_IDLE_SEC - engine.state.titleIdleT));
      if (titleHint && nextRem !== prevRem) {
        const padTag = padDirectConnected ? "PAD OK" : "PAD";
        titleHint.textContent = `${padTag} | D-Pad/Stick: Move | A: Select | L/R: Cycle | Demo ${nextRem}s`;
      }
      if (engine.state.titleIdleT >= AUTO_DEMO_IDLE_SEC) { engine.startDemo(engine.state.demoRunIdx); syncPhaseOverlays(); }
    }
    const phNow = engine.state.phase;
    if (phNow === "playing" || engine.state.demoMode) {
      accum += dt; let steps = 0;
      while (accum >= FIXED_DT && steps < 2) { engine.step(FIXED_DT); accum -= FIXED_DT; steps += 1; }
      if (steps === 2 && accum > FIXED_DT) accum = 0;
      frozenBackdropPhase = "";
    } else {
      accum = 0;
    }
    if (engine.state.phase !== lastPhase) {
      if (engine.state.phase === "inventory") invPreviewAccum = 0.05;
      frozenBackdropPhase = "";
      syncPhaseOverlays();
    }
    const curRoomKey = `${engine.state.floorNum}:${engine.state.roomZ}:${engine.state.roomX}:${engine.state.roomY}:${engine.curRoom() ? engine.curRoom().type : -1}`;
    if (curRoomKey !== lastMusicRoomKey) {
      lastMusicRoomKey = curRoomKey;
      if (engine.state.phase === "playing") syncGameMusic();
    }
    if (engine.state.phase === "inventory") {
      invPreviewAccum += dt;
      if (invPreviewAccum >= 0.05) {
        invPreviewAccum = 0;
        renderInvPreview();
      }
    }
    syncRewardToastsDom();
    syncTouchHudAndCoach();
    const phDraw = engine.state.phase;
    const isActiveWorld = phDraw === "playing" || engine.state.demoMode;
    const runRender = () => {
      try {
        renderCanvas();
      } catch (e) {
        if (!Array.isArray(window.__BB_RENDER_ERRORS__)) window.__BB_RENDER_ERRORS__ = [];
        if (window.__BB_RENDER_ERRORS__.length < 5) {
          console.error("[BB-RENDER]", e);
        }
        window.__BB_RENDER_ERRORS__.push(String((e && e.message) || e));
      }
    };
    if (isActiveWorld) {
      runRender();
    } else if (frozenBackdropPhase !== phDraw) {
      frozenBackdropPhase = phDraw;
      runRender();
    }
    window.requestAnimationFrame(tick);
  }

  function bindMenuHoverSync() {
    let lastMouseMoveAt = 0;
    let lastMouseX = -1;
    let lastMouseY = -1;
    window.addEventListener("pointermove", (e) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      if (e.clientX !== lastMouseX || e.clientY !== lastMouseY) {
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        lastMouseMoveAt = Date.now();
      }
    }, { passive: true });
    // Ignore synthetic pointerover fired when a modal spawns beneath a stationary cursor
    const isMouseEv = (e) => (!e.pointerType || e.pointerType === "mouse") && (Date.now() - lastMouseMoveAt < 250);
    const toggleActive = (list, activeIdx, cls = "bb-sel") => {
      for (let i = 0; i < list.length; i += 1) {
        if (list[i]) list[i].classList.toggle(cls, i === activeIdx);
      }
    };
    if (titleOverlay) {
      titleOverlay.addEventListener("pointerover", (e) => {
        if (!isMouseEv(e) || engine.state.phase !== "title") return;
        const btn = e.target.closest(".bb-menu-btn");
        if (!btn) return;
        const list = getTitleButtons();
        const idx = list.indexOf(btn);
        if (idx >= 0 && engine.state.menuSel !== idx) {
          engine.state.menuSel = idx;
          toggleActive(list, idx);
        }
      });
    }
    if (pauseOverlay) {
      pauseOverlay.addEventListener("pointerover", (e) => {
        if (!isMouseEv(e) || engine.state.phase !== "pause") return;
        const btn = e.target.closest(".bb-menu-btn");
        if (!btn) return;
        const list = getPauseButtons();
        const idx = list.indexOf(btn);
        if (idx >= 0 && engine.state.menuSel !== idx) {
          engine.state.menuSel = idx;
          toggleActive(list, idx);
        }
      });
    }
    if (endOverlay) {
      endOverlay.addEventListener("pointerover", (e) => {
        if (!isMouseEv(e) || (engine.state.phase !== "victory" && engine.state.phase !== "gameover")) return;
        const dc = e.target.closest(".bb-draft-card");
        if (dc && endDraftCards) {
          const cards = Array.from(endDraftCards.querySelectorAll(".bb-draft-card"));
          const ci = cards.indexOf(dc);
          if (ci >= 0) {
            uiFocus.endZone = "draft";
            uiFocus.draftSel = ci;
            toggleActive(cards, ci, "bb-draft-sel");
            toggleActive([btnEndRestart, btnEndRewardAd, btnEndBoss, btnEndTitle].filter(Boolean), -1);
          }
          return;
        }
        const btn = e.target.closest(".bb-menu-btn");
        if (!btn) return;
        const list = [btnEndRestart, btnEndRewardAd, btnEndBoss, btnEndTitle].filter(Boolean);
        const idx = list.indexOf(btn);
        if (idx >= 0) {
          uiFocus.endZone = "buttons";
          engine.state.menuSel = idx;
          toggleActive(list, idx);
        }
      });
    }
    if (shopOverlay) {
      shopOverlay.addEventListener("pointerover", (e) => {
        if (!isMouseEv(e) || engine.state.phase !== "shop") return;
        const card = e.target.closest(".bb-shop-card");
        if (card) {
          const cards = Array.from(shopOverlay.querySelectorAll(".bb-shop-card"));
          const idx = cards.indexOf(card);
          if (idx >= 0) {
            engine.state.menuSel = idx;
            uiFocus.shopLastCard = idx;
            toggleActive(cards, idx, "bb-shop-sel");
            if (btnShopClose) btnShopClose.classList.remove("bb-shop-sel");
          }
        } else if (e.target.closest("#btnShopClose")) {
          engine.state.menuSel = 4;
          toggleActive(Array.from(shopOverlay.querySelectorAll(".bb-shop-card")), -1, "bb-shop-sel");
          if (btnShopClose) btnShopClose.classList.add("bb-shop-sel");
        }
      });
    }
    if (forgeOverlay) {
      forgeOverlay.addEventListener("pointerover", (e) => {
        if (!isMouseEv(e) || engine.state.phase !== "forge") return;
        const card = e.target.closest(".bb-shop-card");
        if (card) {
          const cards = Array.from(forgeOverlay.querySelectorAll(".bb-shop-card"));
          const idx = cards.indexOf(card);
          if (idx >= 0) {
            engine.state.forgeSel = idx;
            uiFocus.forgeLastCard = idx;
            toggleActive(cards, idx, "bb-shop-sel");
            if (btnForgeClose) btnForgeClose.classList.remove("bb-shop-sel");
          }
        } else if (e.target.closest("#btnForgeClose")) {
          engine.state.forgeSel = 4;
          toggleActive(Array.from(forgeOverlay.querySelectorAll(".bb-shop-card")), -1, "bb-shop-sel");
          if (btnForgeClose) btnForgeClose.classList.add("bb-shop-sel");
        }
      });
    }
    if (cutsceneOverlay) {
      cutsceneOverlay.addEventListener("pointerover", (e) => {
        if (!isMouseEv(e) || engine.state.phase !== "cutscene") return;
        const btns = [btnCsNext, btnCsMute, btnCsSkip];
        const b = e.target.closest("button");
        const idx = btns.indexOf(b);
        if (idx >= 0 && uiFocus.csSel !== idx) {
          uiFocus.csSel = idx;
          toggleActive(btns, idx);
        }
      });
    }
    if (loreOverlay) {
      loreOverlay.addEventListener("pointerover", (e) => {
        if (!isMouseEv(e) || engine.state.phase !== "lore") return;
        const csBtn = e.target.closest(".bb-lore-cs-btn");
        if (csBtn && loreCutsceneBar) {
          const cid = Number(csBtn.getAttribute("data-cid"));
          if (Number.isFinite(cid) && (uiFocus.loreZone !== "cutscenes" || uiFocus.loreCsSel !== cid)) {
            uiFocus.loreZone = "cutscenes";
            uiFocus.loreCsSel = cid;
            Array.from(loreCutsceneBar.querySelectorAll(".bb-lore-cs-btn")).forEach((x) => {
              x.classList.toggle("bb-sel", x === csBtn);
            });
            if (btnLorePlayAll) btnLorePlayAll.classList.remove("bb-sel");
          }
          return;
        }
        const card = e.target.closest(".bb-lore-card");
        if (card && loreRelicList) {
          const cards = Array.from(loreRelicList.querySelectorAll(".bb-lore-card"));
          const idx = cards.indexOf(card);
          if (idx >= 0 && (uiFocus.loreZone !== "relics" || engine.state.loreSel !== idx)) {
            suppressScrollIntoView = true;
            try {
              uiFocus.loreZone = "relics";
              engine.state.loreSel = idx;
              toggleActive(cards, idx);
              if (loreCutsceneBar) toggleActive(Array.from(loreCutsceneBar.querySelectorAll(".bb-lore-cs-btn")), -1);
              if (btnLorePlayAll) btnLorePlayAll.classList.remove("bb-sel");
            } finally { suppressScrollIntoView = false; }
          }
          return;
        }
        if (e.target.closest("#btnLorePlayAll") && btnLorePlayAll) {
          uiFocus.loreZone = "playall";
          btnLorePlayAll.classList.add("bb-sel");
          if (loreCutsceneBar) toggleActive(Array.from(loreCutsceneBar.querySelectorAll(".bb-lore-cs-btn")), -1);
        }
      });
    }
  }

  window.__BB_RENDER_ERRORS__ = [];
  window.__BB_RENDER_COUNT__ = 0;
  resize();
  bindMenuHoverSync();
  loadControlConfig();
  applyTouchControlConfig();
  renderControlsList();
  loadProgression();
  loadSavedDecks();
  loadLoreFromServer();
  syncPhaseOverlays();
  window.__AF_DEBUG__ = {
    engine,
    director: engine.director,
    audio,
    setPaperRim: (on) => { paperRimEnabled = Boolean(on); syncPausePaperRimLabel(); },
    openShop: () => { engine.openShop(); syncPhaseOverlays(); },
    openForge: () => { engine.state.forgeSel = 0; engine.setPhase("forge"); syncPhaseOverlays(); },
    openInventory: () => { engine.state.invSel = 0; engine.setPhase("inventory"); syncPhaseOverlays(); },
    openTech: () => { engine.setPhase("upgrade"); syncPhaseOverlays(); },
    openDeck: () => { engine.setPhase("deck"); syncPhaseOverlays(); },
    openLore: () => { engine.setPhase("lore"); syncPhaseOverlays(); },
    openBook: () => { openBookOverlay(); },
    closeBook: () => { closeBookOverlay(); },
    startLoreReel: () => { engine.startCutsceneReel(0, true); syncPhaseOverlays(); },
    openCutscene: (id = 0) => { engine.startCutscene(id, "title", false); syncPhaseOverlays(); },
    openGraph: () => { engine.setPhase("graph"); syncPhaseOverlays(); },
    openControls: () => { engine.setPhase("controls"); syncPhaseOverlays(); },
    startRun: (opts) => { engine.startRun(opts || {}); syncPhaseOverlays(); },
    startDemo: (idx) => { engine.startDemo(idx || 0); syncPhaseOverlays(); },
    stopDemo: () => { engine.stopDemo(); syncPhaseOverlays(); },
    getControlConfig: () => JSON.parse(JSON.stringify(controlConfig)),
  };
  window.__BLINK_APP__ = window.__AF_DEBUG__;
  if (new URLSearchParams(window.location.search).get("demo") === "1") {
    engine.startDemo(0);
    syncPhaseOverlays();
  }
  window.requestAnimationFrame(tick);
})();
