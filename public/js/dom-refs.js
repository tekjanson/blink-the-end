(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachDomRefs = function attachDomRefs(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  A.canvas = document.getElementById("gameCanvas");
  A.isAppleWebKit = /iPad|iPhone|iPod/.test(navigator.userAgent || "") ||
    (/Safari/.test(navigator.userAgent || "") && !/Chrome|Chromium|Android/.test(navigator.userAgent || "")) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  A.ctx = null;
  if (A.isAppleWebKit) {
    A.ctx = A.canvas.getContext("2d");
  } else {
    try { A.ctx = A.canvas.getContext("2d", { alpha: false, desynchronized: true }); } catch (e) {}
    if (!A.ctx) A.ctx = A.canvas.getContext("2d");
  }
  A.AUTO_DEMO_IDLE_SEC = 60;
  A.adManager = (window.BlinkAdManager && typeof window.BlinkAdManager.createAdManager === "function")
    ? window.BlinkAdManager.createAdManager({ enabled: false, mode: "test" })
    : { isEnabled: () => false, setEnabled: () => false, setDevDisable: () => false, getStatusLabel: () => "ADS: OFF (DEV)", syncBanner: () => false, recordRunCompleted: () => 0, showIntermissionBreak: (o) => { if (o && o.onDone) o.onDone({ shown: false }); return false; }, maybeShowInterstitial: () => false };
  A.previewCanvas = document.getElementById("invPreviewCanvas");
  A.pCtx = A.previewCanvas ? A.previewCanvas.getContext("2d") : null;

  A.titleOverlay = document.getElementById("titleOverlay");
  A.inventoryOverlay = document.getElementById("inventoryOverlay");
  A.forgeOverlay = document.getElementById("forgeOverlay");
  A.controlsOverlay = document.getElementById("controlsOverlay");
  A.shopOverlay = document.getElementById("shopOverlay");
  A.upgradeOverlay = document.getElementById("upgradeOverlay");
  A.deckOverlay = document.getElementById("deckOverlay");
  A.graphOverlay = document.getElementById("graphOverlay");
  A.cutsceneOverlay = document.getElementById("cutsceneOverlay");
  A.loreOverlay = document.getElementById("loreOverlay");
  A.journalNoteOverlay = document.getElementById("journalNoteOverlay");
  A.journalNoteMeta = document.getElementById("journalNoteMeta");
  A.journalNoteTitle = document.getElementById("journalNoteTitle");
  A.journalNoteByline = document.getElementById("journalNoteByline");
  A.journalNoteBody = document.getElementById("journalNoteBody");
  A.journalNoteReward = document.getElementById("journalNoteReward");
  A.btnJournalClose = document.getElementById("btnJournalClose");
  A.pauseOverlay = document.getElementById("pauseOverlay");
  A.bossDraftOverlay = document.getElementById("bossDraftOverlay");
  A.bossDraftHeader = document.getElementById("bossDraftHeader");
  A.bossDraftCards = document.getElementById("bossDraftCards");
  A.endOverlay = document.getElementById("endOverlay");
  A.srBanner = document.getElementById("srBanner");

  A.titleHeroImg = document.getElementById("titleHeroImg");
  A.titleHeroGlow = document.getElementById("titleHeroGlow");
  A.titleHeroName = document.getElementById("titleHeroName");
  A.titleHeroStats = document.getElementById("titleHeroStats");
  A.titleHeroKit = document.getElementById("titleHeroKit");
  A.titleHeroTrait = document.getElementById("titleHeroTrait");
  A.titleSeasonBadge = document.getElementById("titleSeasonBadge");
  A.titleProgStrip = document.getElementById("titleProgStrip");
  A.titleVersionBadge = document.getElementById("titleVersionBadge");
  A.pauseVersionBadge = document.getElementById("pauseVersionBadge");

  A.mobileTopBar = document.getElementById("mobileTopBar");
  A.btnMobPause = document.getElementById("btnMobPause");
  A.btnMobTech = document.getElementById("btnMobTech");
  A.mobTechBadge = document.getElementById("mobTechBadge");
  A.btnMobInv = document.getElementById("btnMobInv");
  A.btnMobDeck = document.getElementById("btnMobDeck");
  A.btnMobGuide = document.getElementById("btnMobGuide");
  A.coachBanner = document.getElementById("coachBanner");
  A.btnCoachToggle = document.getElementById("btnCoachToggle");
  A.coachText = document.getElementById("coachText");
  A.btnCoachOff = document.getElementById("btnCoachOff");
  A.mobileTouchPad = document.getElementById("mobileTouchPad");
  A.btnTouchBlink = document.getElementById("btnTouchBlink");
  A.touchBlinkLabel = document.getElementById("touchBlinkLabel");
  A.touchBlinkPips = document.getElementById("touchBlinkPips");
  A.btnTouchHit = document.getElementById("btnTouchHit");
  A.touchHitIcon = document.getElementById("touchHitIcon");
  A.touchHitLabel = document.getElementById("touchHitLabel");
  A.touchHitPips = document.getElementById("touchHitPips");
  A.rewardToastStack = document.getElementById("rewardToastStack");
  A.paperMath = typeof window.PaperMotionMath !== "undefined" ? window.PaperMotionMath : null;
  A.paperSpriteRenderer = (typeof window.PaperSprite !== "undefined" && window.PaperSprite.createPaperSpriteRenderer)
    ? window.PaperSprite.createPaperSpriteRenderer({ maxCache: 96, rimPx: 3, rimColor: "#f8f4e8" })
    : null;
  A.paperRimEnabled = false;
  try {
    const savedRim = window.localStorage.getItem("bb.paperRim.v1");
    if (savedRim === "1") A.paperRimEnabled = true;
  } catch (e) {}
  A.lastRewardToastKey = "__INIT__";
  A.lastTouchHitPipsKey = "";
  A.btnTouchJump = document.getElementById("btnTouchJump");
  A.touchJumpIcon = document.getElementById("touchJumpIcon");
  A.touchJumpLabel = document.getElementById("touchJumpLabel");

  A.invTraitBar = document.getElementById("invTraitBar");
  A.invCompareBar = document.getElementById("invCompareBar");
  A.techHybridBar = document.getElementById("techHybridBar");
  A.btnTechRespec = document.getElementById("btnTechRespec");
  A.howToPlayCards = document.getElementById("howToPlayCards");
  A.btnControlsBlinkBriefing = document.getElementById("btnControlsBlinkBriefing");
  A.btnLoreBlinkBriefing = document.getElementById("btnLoreBlinkBriefing");
  A.btnGuideTabTouch = document.getElementById("btnGuideTabTouch");
  A.btnGuideTabPad = document.getElementById("btnGuideTabPad");
  A.btnGuideTabKb = document.getElementById("btnGuideTabKb");
  A.btnPauseMusic = document.getElementById("btnPauseMusic");
  A.btnPauseTouch = document.getElementById("btnPauseTouch");
  A.btnPauseTips = document.getElementById("btnPauseTips");
  A.btnPausePaperRim = document.getElementById("btnPausePaperRim");
  A.btnPauseOrient = document.getElementById("btnPauseOrient");
  A.btnPauseAds = document.getElementById("btnPauseAds");
  A.adBannerSlot = document.getElementById("adBannerSlot");
  A.btnResumeRun = document.getElementById("btnResumeRun");
  A.btnStartRun = document.getElementById("btnStartRun");
  A.btnCycleMode = document.getElementById("btnCycleMode");
  A.btnToggleWeeklyReset = document.getElementById("btnToggleWeeklyReset");
  A.btnPlayerProfile = document.getElementById("btnPlayerProfile");
  A.btnStartBoss = document.getElementById("btnStartBoss");
  A.btnStartDemo = document.getElementById("btnStartDemo");
  A.btnTitleDeck = document.getElementById("btnTitleDeck");
  A.btnTitleCtrl = document.getElementById("btnTitleCtrl");
  A.btnTitleResetWeek = document.getElementById("btnTitleResetWeek");
  A.btnTitleLore = document.getElementById("btnTitleLore");
  A.btnTitleBook = document.getElementById("btnTitleBook");
  A.btnTitleGraph = document.getElementById("btnTitleGraph");
  A.btnTitleFeedback = document.getElementById("btnTitleFeedback");
  A.btnCycleHero = document.getElementById("btnCycleHero");
  A.btnCycleDanger = document.getElementById("btnCycleDanger");
  A.btnGameStudio = document.getElementById("btnGameStudio");
  A.btnExitPortal = document.getElementById("btnExitPortal");
  A.titleHint = document.getElementById("titleHint");
  A.isStandaloneApp = Boolean(window.PocketPad);
  A.lastPadEventCount = 0;
  A.padDirectConnected = false;
  try { console.info("[BB-PAD] PocketPad=" + Boolean(window.PocketPad) + " standalone=" + A.isStandaloneApp); } catch (e) {}

  A.invTitle = document.getElementById("invTitle");
  A.invStatsGrid = document.getElementById("invStatsGrid");
  A.invEquippedList = document.getElementById("invEquippedList");
  A.invBagHeader = document.getElementById("invBagHeader");
  A.invBagList = document.getElementById("invBagList");
  A.btnInvEquip = document.getElementById("btnInvEquip");
  A.btnInvSalvage = document.getElementById("btnInvSalvage");
  A.btnInvClose = document.getElementById("btnInvClose");
  A.btnInvTabHero = document.getElementById("btnInvTabHero");
  A.btnInvTabBag = document.getElementById("btnInvTabBag");

  A.forgeHeader = document.getElementById("forgeHeader");
  A.forgeCards = document.getElementById("forgeCards");
  A.btnForgeClose = document.getElementById("btnForgeClose");

  A.controlsList = document.getElementById("controlsList");
  A.ctrlPresetBar = document.getElementById("ctrlPresetBar");
  A.ctrlListenHint = document.getElementById("ctrlListenHint");
  A.btnControlsClose = document.getElementById("btnControlsClose");

  A.shopHeader = document.getElementById("shopHeader");
  A.shopCards = document.getElementById("shopCards");
  A.shopSellSection = document.getElementById("shopSellSection");
  A.shopSellHeader = document.getElementById("shopSellHeader");
  A.shopSellList = document.getElementById("shopSellList");
  A.btnShopClose = document.getElementById("btnShopClose");

  A.techHeader = document.getElementById("techHeader");
  A.techGrid = document.getElementById("techGrid");
  A.techMetrics = document.getElementById("techMetrics");
  A.btnTechClose = document.getElementById("btnTechClose");
  A.btnTechTab0 = document.getElementById("btnTechTab0");
  A.btnTechTab1 = document.getElementById("btnTechTab1");
  A.btnTechTab2 = document.getElementById("btnTechTab2");

  A.deckHeader = document.getElementById("deckHeader");
  A.btnDeckModeSeason = document.getElementById("btnDeckModeSeason");
  A.btnDeckModeEternal = document.getElementById("btnDeckModeEternal");
  A.deckPresetTabs = document.getElementById("deckPresetTabs");
  A.btnDeckToggleWeeklyReset = document.getElementById("btnDeckToggleWeeklyReset");
  A.btnResetSeasonLoop = document.getElementById("btnResetSeasonLoop");
  A.btnDeckPromote = document.getElementById("btnDeckPromote");
  A.btnDeckSave = document.getElementById("btnDeckSave");
  A.deckSynergyBar = document.getElementById("deckSynergyBar");
  A.deckSlots = document.getElementById("deckSlots");
  A.deckCollectionHeader = document.getElementById("deckCollectionHeader");
  A.deckCollection = document.getElementById("deckCollection");
  A.btnDeckClose = document.getElementById("btnDeckClose");
  A.btnDeckTabSlots = document.getElementById("btnDeckTabSlots");
  A.btnDeckTabPool = document.getElementById("btnDeckTabPool");

  A.graphFunBadge = document.getElementById("graphFunBadge");
  A.graphCanvas = document.getElementById("graphCanvas");
  A.graphSubScores = document.getElementById("graphSubScores");
  A.graphBottlenecks = document.getElementById("graphBottlenecks");
  A.btnGraphRefresh = document.getElementById("btnGraphRefresh");
  A.btnGraphClose = document.getElementById("btnGraphClose");
  A.btnGraphTabLoops = document.getElementById("btnGraphTabLoops");
  A.btnGraphTabCanvas = document.getElementById("btnGraphTabCanvas");
  A.btnGraphTabScores = document.getElementById("btnGraphTabScores");
  A.graphNodeList = document.getElementById("graphNodeList");
  A.graphNodeDetail = document.getElementById("graphNodeDetail");
  A.graphDetailTier = document.getElementById("graphDetailTier");
  A.graphDetailTitle = document.getElementById("graphDetailTitle");
  A.graphDetailStatus = document.getElementById("graphDetailStatus");
  A.graphDetailDesc = document.getElementById("graphDetailDesc");
  A.graphDetailIn = document.getElementById("graphDetailIn");
  A.graphDetailOut = document.getElementById("graphDetailOut");

  A.btnPauseResume = document.getElementById("btnPauseResume");
  A.btnPauseDeck = document.getElementById("btnPauseDeck");
  A.btnPauseLore = document.getElementById("btnPauseLore");
  A.btnPauseGraph = document.getElementById("btnPauseGraph");
  A.btnPauseTech = document.getElementById("btnPauseTech");
  A.btnPauseInv = document.getElementById("btnPauseInv");
  A.btnPauseCtrl = document.getElementById("btnPauseCtrl");
  A.btnPauseFeedback = document.getElementById("btnPauseFeedback");
  A.btnPauseRestart = document.getElementById("btnPauseRestart");
  A.btnPauseTitle = document.getElementById("btnPauseTitle");

  A.cutsceneImg = document.getElementById("cutsceneImg");
  A.cutsceneVideo = document.getElementById("cutsceneVideo");
  A.cutsceneTitle = document.getElementById("cutsceneTitle");
  A.cutsceneSub = document.getElementById("cutsceneSub");
  A.cutsceneSpeaker = document.getElementById("cutsceneSpeaker");
  A.cutsceneDots = document.getElementById("cutsceneDots");
  A.cutsceneText = document.getElementById("cutsceneText");
  A.btnCsNext = document.getElementById("btnCsNext");
  A.btnCsMute = document.getElementById("btnCsMute");
  A.btnCsSkip = document.getElementById("btnCsSkip");

  A.loreHeader = document.getElementById("loreHeader");
  A.loreListHeader = document.getElementById("loreListHeader");
  A.btnLorePlayAll = document.getElementById("btnLorePlayAll");
  A.loreDiffTabs = document.getElementById("loreDiffTabs");
  A.loreRelicList = document.getElementById("loreRelicList");
  A.loreDetailMeta = document.getElementById("loreDetailMeta");
  A.loreDetailTitle = document.getElementById("loreDetailTitle");
  A.loreDetailStory = document.getElementById("loreDetailStory");
  A.loreDetailBonus = document.getElementById("loreDetailBonus");
  A.btnLoreWatchCs = document.getElementById("btnLoreWatchCs");
  A.loreCutsceneBar = document.getElementById("loreCutsceneBar");
  A.btnLoreClose = document.getElementById("btnLoreClose");
  A.btnLoreReadBook = document.getElementById("btnLoreReadBook");
  A.btnLoreTabRelics = document.getElementById("btnLoreTabRelics");
  A.btnLoreTabDetails = document.getElementById("btnLoreTabDetails");

  A.bookOverlay = document.getElementById("bookOverlay");
  A.bookHeader = document.getElementById("bookHeader");
  A.bookPartTabs = document.getElementById("bookPartTabs");
  A.btnBookFontDown = document.getElementById("btnBookFontDown");
  A.btnBookFontUp = document.getElementById("btnBookFontUp");
  A.btnBookClose = document.getElementById("btnBookClose");
  A.btnBookTabChapters = document.getElementById("btnBookTabChapters");
  A.btnBookTabRead = document.getElementById("btnBookTabRead");
  A.bookGrid = document.getElementById("bookGrid");
  A.bookListHeader = document.getElementById("bookListHeader");
  A.bookChapterList = document.getElementById("bookChapterList");
  A.btnBookPrev = document.getElementById("btnBookPrev");
  A.btnBookNext = document.getElementById("btnBookNext");
  A.btnBookPrevBottom = document.getElementById("btnBookPrevBottom");
  A.btnBookNextBottom = document.getElementById("btnBookNextBottom");
  A.bookChapterMeta = document.getElementById("bookChapterMeta");
  A.bookReaderScroll = document.getElementById("bookReaderScroll");
  A.bookChapterKicker = document.getElementById("bookChapterKicker");
  A.bookChapterTitle = document.getElementById("bookChapterTitle");
  A.bookChapterByline = document.getElementById("bookChapterByline");
  A.bookChapterBody = document.getElementById("bookChapterBody");

  A.endTitle = document.getElementById("endTitle");
  A.endStats = document.getElementById("endStats");
  A.endProgStrip = document.getElementById("endProgStrip");
  A.endDraftWrap = document.getElementById("endDraftWrap");
  A.endDraftHeader = document.getElementById("endDraftHeader");
  A.endDraftCards = document.getElementById("endDraftCards");
  A.btnEndRestart = document.getElementById("btnEndRestart");
  A.btnEndBoss = document.getElementById("btnEndBoss");
  A.btnEndTitle = document.getElementById("btnEndTitle");

  // ── Per-Browser Player Identity (Cookie + localStorage isolation for multi-player online hosting) ──

  };
})(typeof globalThis !== "undefined" ? globalThis : window);
