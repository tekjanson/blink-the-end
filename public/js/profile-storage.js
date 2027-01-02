(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachProfileStorage = function attachProfileStorage(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  A.PLAYER_COOKIE_NAME = "bb_player_id";
  A.PLAYER_ID_STORAGE_KEY = "bb_player_id_v1";
  A.PLAYER_NAME_STORAGE_KEY = "bb_player_name_v1";
  A.PLAYER_ID_RE = /^[a-z0-9_-]{4,48}$/i;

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
    let id = readBrowserCookie(A.PLAYER_COOKIE_NAME);
    if (!id || !A.PLAYER_ID_RE.test(id)) {
      try { id = window.localStorage.getItem(A.PLAYER_ID_STORAGE_KEY) || ""; } catch (e) { id = ""; }
    }
    if (!id || !A.PLAYER_ID_RE.test(id)) {
      id = makeBrowserPlayerId();
    }
    id = id.toLowerCase();
    writeBrowserCookie(A.PLAYER_COOKIE_NAME, id);
    try { window.localStorage.setItem(A.PLAYER_ID_STORAGE_KEY, id); } catch (e) {}
    return id;
  }

  A.browserPlayerId = initBrowserPlayerId();
  A.browserPlayerName = "Pilot";
  try {
    const savedName = window.localStorage.getItem(A.PLAYER_NAME_STORAGE_KEY);
    if (savedName && savedName.trim()) A.browserPlayerName = savedName.trim().slice(0, 24);
  } catch (e) {}

  function progStorageKey() {
    return "bb_prog_v2_" + A.browserPlayerId;
  }

  function apiFetch(url, opts) {
    const options = opts ? Object.assign({}, opts) : {};
    const headers = Object.assign({}, options.headers || {}, { "X-BB-Player-Id": A.browserPlayerId });
    options.headers = headers;
    if (!options.credentials) options.credentials = "same-origin";
    return fetch(url, options);
  }

  function syncPlayerProfileButton() {
    if (!A.btnPlayerProfile) return;
    const shortId = A.browserPlayerId.length > 8 ? A.browserPlayerId.slice(-6) : A.browserPlayerId;
    A.btnPlayerProfile.textContent = `PLAYER: ${A.browserPlayerName} · ${shortId}`;
  }

  function syncWeeklyResetLabels() {
    const prog = A.engine.getProgression();
    const isFull = prog.weeklyResetUnlocks !== false;
    if (A.btnToggleWeeklyReset) {
      const lw = document.getElementById("lblWeeklyReset");
      if (lw) lw.textContent = isFull ? "FULL RESET" : "DECK ONLY";
      else A.btnToggleWeeklyReset.textContent = isFull ? "Weekly: FULL RESET" : "Weekly: DECK ONLY";
    }
    if (A.btnDeckToggleWeeklyReset) {
      A.btnDeckToggleWeeklyReset.textContent = isFull ? "RESET: FULL LOOP" : "RESET: DECK ONLY";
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
      A.engine.setProgression(localProg);
    } else {
      A.engine.setProgression(A.content.createDefaultProgression());
    }
    apiFetch("./api/health").then((r) => (r.ok ? r.json() : null)).then((h) => {
      if (h && h.version) {
        A.liveVersion = String(h.version);
        if (A.syncVersionBadges) A.syncVersionBadges();
      }
    }).catch(() => {});
    apiFetch("./api/session").then((r) => (r.ok ? r.json() : null)).then((s) => {
      if (s && s.playerName) {
        A.browserPlayerName = String(s.playerName).slice(0, 24);
        try { window.localStorage.setItem(A.PLAYER_NAME_STORAGE_KEY, A.browserPlayerName); } catch (e) {}
        syncPlayerProfileButton();
      }
    }).catch(() => {});
    apiFetch("./api/progression").then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!d || d.offline || !d.progression || typeof d.progression !== "object") return;
      const srv = d.progression;
      const cur = A.engine.getProgression();
      // Respect explicit resets first so a newer Reset Week never gets clobbered by old server progress
      const srvEpoch = Number(srv.resetEpoch) || 0;
      const locEpoch = Number(cur.resetEpoch) || 0;
      if (locEpoch > srvEpoch) {
        persistProgression(cur);
      } else if (srvEpoch > locEpoch) {
        A.engine.setProgression(srv);
        try { window.localStorage.setItem(progStorageKey(), JSON.stringify(A.engine.getProgression())); } catch (e) {}
      } else {
        const srvScore = (srv.totalRuns || 0) * 10 + ((srv.eternalUnlocked && srv.eternalUnlocked.length) || 0) + (srv.highestBossCleared || 0) * 5;
        const locScore = (cur.totalRuns || 0) * 10 + ((cur.eternalUnlocked && cur.eternalUnlocked.length) || 0) + (cur.highestBossCleared || 0) * 5;
        if (srvScore >= locScore) {
          A.engine.setProgression(srv);
          try { window.localStorage.setItem(progStorageKey(), JSON.stringify(A.engine.getProgression())); } catch (e) {}
        } else {
          persistProgression(cur);
        }
      }
      if (A.engine.state.phase === "title") A.syncTitleDom();
      else if (A.engine.state.phase === "deck") A.syncDeckDom();
    }).catch(() => {});
  }

  A.engine = window.ArenaForgeEngine.createEngine({
    content: A.content,
    onSfx: (name) => A.audio.play(name),
    onEnemyHit: (hit) => {
      if (A.abP2pCoop && A.abP2pCoop.reportLocalHit) A.abP2pCoop.reportLocalHit(hit);
    },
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

  A.viewW = 1280;
  A.viewH = 720;
  A.dpr = 1;
  A.lastPhase = "";
  A.lastBanner = "";
  A.fpsSmoothed = 60;
  A.accum = 0;
  A.lastMs = performance.now();
  A.lastWorldProj = { worldScale: 1, rCamX: 0, rCamY: 0, wy0: 0, camLiftPx: 0 };
  A.keys = new Set();
  A.mouse = { x: 0, y: 0, active: false };
  A.lastTouchAt = 0;
  A.touchModePref = "auto";
  try {
    const tp = window.localStorage.getItem("bb.touchPref.v1");
    if (tp === "on" || tp === "off" || tp === "auto") A.touchModePref = tp;
  } catch (e) {}
  A.touchSeen = false;
  A.padInputSeen = false;
  A.keyboardSeen = false;
  try {
    A.touchSeen = Boolean(
      (window.matchMedia && (window.matchMedia("(pointer: coarse)").matches || window.matchMedia("(any-pointer: coarse)").matches)) ||
      (navigator.maxTouchPoints && navigator.maxTouchPoints > 0) ||
      ("ontouchstart" in window)
    );
  } catch (e) {}
  A.touchStick = { id: null, ox: 0, oy: 0, cx: 0, cy: 0, mx: 0, my: 0, active: false };
  A.touchBlinkHeld = false;
  A.touchJumpHeld = false;
  A.touchHitHeld = false;
  A.rightTouchMap = {};
  A.mapExpanded = false;
  A.lastMinimapRect = { x: 0, y: 0, w: 0, h: 0 };
  A.lastExpandedMapRect = { x: 0, y: 0, w: 0, h: 0 };
  A.lastTouchBlinkPipsKey = "";
  A.selectedGlossaryKey = "BLEED";
  A.activeGuideTab = (A.touchSeen) ? "touch" : (A.isStandaloneApp ? "pad" : "kb");
  A.coachState = { moved: false, sawBleed: false, execKill: false, stumbled: false, spentSkill: false };
  try {
    const cr = window.localStorage.getItem("bb.coach.v1");
    if (cr) {
      const parsed = JSON.parse(cr);
      if (parsed && typeof parsed === "object") Object.assign(A.coachState, parsed);
    }
  } catch (e) {}
  A.coachTipsMode = "on";
  try {
    const tm = window.localStorage.getItem("bb.coachTips.v1");
    if (tm === "on" || tm === "bubble" || tm === "off") A.coachTipsMode = tm;
  } catch (e) {}
  A.runRulePref = "roguelite";
  try {
    const rr = window.localStorage.getItem("bb.runRule.v1");
    if (rr === "roguelite" || rr === "retry-floor") A.runRulePref = rr;
  } catch (e) {}
  if (A.engine && A.engine.setRunRule) A.engine.setRunRule(A.runRulePref);
  function cycleRunRulePref() {
    A.runRulePref = A.runRulePref === "retry-floor" ? "roguelite" : "retry-floor";
    try { window.localStorage.setItem("bb.runRule.v1", A.runRulePref); } catch (e) {}
    if (A.engine && A.engine.setRunRule) A.engine.setRunRule(A.runRulePref);
    if (A.syncTitleSettingsLabels) A.syncTitleSettingsLabels();
    return A.runRulePref;
  }
  // Story cutscenes default ON for first-time players (explicit saved "off" is respected; demo/test-cell/co-op skip)
  A.storyCutscenesPref = "on";
  try {
    const csPref = window.localStorage.getItem("bb.storyCutscenes.v1");
    if (csPref === "on" || csPref === "off") A.storyCutscenesPref = csPref;
  } catch (e) {}
  if (A.engine && A.engine.setSkipCutscenes) A.engine.setSkipCutscenes(A.storyCutscenesPref !== "on");
  function cycleStoryCutscenesPref() {
    A.storyCutscenesPref = A.storyCutscenesPref === "on" ? "off" : "on";
    try { window.localStorage.setItem("bb.storyCutscenes.v1", A.storyCutscenesPref); } catch (e) {}
    if (A.engine && A.engine.setSkipCutscenes) A.engine.setSkipCutscenes(A.storyCutscenesPref !== "on");
    if (A.syncTitleSettingsLabels) A.syncTitleSettingsLabels();
    return A.storyCutscenesPref;
  }
  // Row 88: Character voices default OFF so gameplay never blasts jarring AI voice audio
  A.voicePref = "off";
  try {
    const vPref = window.localStorage.getItem("bb.voicePref.v1");
    if (vPref === "on" || vPref === "off") A.voicePref = vPref;
  } catch (e) {}
  function cycleVoicePref() {
    A.voicePref = A.voicePref === "on" ? "off" : "on";
    try { window.localStorage.setItem("bb.voicePref.v1", A.voicePref); } catch (e) {}
    A.cutsceneMuted = (A.voicePref !== "on");
    if (A.voicePref !== "on" && A.voiceBarkPlayer && A.voiceBarkPlayer.stop) A.voiceBarkPlayer.stop();
    if (A.syncTitleSettingsLabels) A.syncTitleSettingsLabels();
    return A.voicePref;
  }
  function saveCoach() {
    try { window.localStorage.setItem("bb.coach.v1", JSON.stringify(A.coachState)); } catch (e) {}
  }
  function setCoachTipsMode(mode) {
    const next = (mode === "bubble" || mode === "off") ? mode : "on";
    A.coachTipsMode = next;
    try { window.localStorage.setItem("bb.coachTips.v1", next); } catch (e) {}
    if (A.b2eUiBridge && A.b2eUiBridge.syncCoachMode) A.b2eUiBridge.syncCoachMode(next);
    A.lastCoachKey = "__REFRESH__";
    syncPauseTipsLabel();
    if (A.syncTouchHudAndCoach) A.syncTouchHudAndCoach();
  }
  function cycleCoachTipsMode() {
    setCoachTipsMode(A.coachTipsMode === "on" ? "bubble" : (A.coachTipsMode === "bubble" ? "off" : "on"));
  }
  function syncPauseTipsLabel() {
    if (!A.btnPauseTips) return;
    A.btnPauseTips.textContent = A.coachTipsMode === "off" ? "TIPS: OFF" : (A.coachTipsMode === "bubble" ? "TIPS: BUBBLE" : "TIPS: ON");
  }
  function hasExternalControls() {
    return Boolean(A.padInputSeen || A.keyboardSeen || (!A.touchSeen && !window.PocketPad));
  }
  function isTouchUiActive() {
    if (A.touchModePref === "on") return true;
    if (A.touchModePref === "off") {
      // Anti-strand guard: never leave a touch-only player with zero controls when no controller/keyboard is available
      if (!hasExternalControls()) return true;
      return false;
    }
    // In "auto", touch buttons stay UP BY DEFAULT on touch screens until real gamepad input is used!
    if (A.touchSeen) return !A.padInputSeen;
    return false;
  }
  function cycleTouchModePref() {
    if (A.touchModePref === "auto") {
      A.touchModePref = "on";
    } else if (A.touchModePref === "on") {
      if (hasExternalControls()) {
        A.touchModePref = "off";
      } else {
        A.touchModePref = "auto";
        if (A.engine && A.engine.setBanner) A.engine.setBanner("CONNECT CONTROLLER TO TURN TOUCH OFF", 2.4);
      }
    } else {
      A.touchModePref = "auto";
    }
    try { window.localStorage.setItem("bb.touchPref.v1", A.touchModePref); } catch (e) {}
    syncPauseTouchLabel();
    A.syncTouchHudAndCoach();
  }
  function syncPauseMusicLabel() {
    if (!A.btnPauseMusic || !A.audio.getMusicLevel) return;
    const lv = A.audio.getMusicLevel();
    A.btnPauseMusic.textContent = lv === "soft" ? "MUSIC: SOFT" : (lv === "off" ? "MUSIC: OFF" : "MUSIC: ON");
  }
  function syncPauseTouchLabel() {
    if (!A.btnPauseTouch) return;
    if (A.touchModePref === "off" && !hasExternalControls()) {
      A.btnPauseTouch.textContent = "TOUCH CONTROLS: ON (NO CONTROLLER)";
    } else {
      A.btnPauseTouch.textContent = "TOUCH CONTROLS: " + A.touchModePref.toUpperCase();
    }
  }
  function syncPausePaperRimLabel() {
    if (A.btnPausePaperRim) A.btnPausePaperRim.textContent = "RIM: " + (A.paperRimEnabled ? "ON" : "OFF");
  }
  function syncPauseAdsLabel() {
    if (A.btnPauseAds) A.btnPauseAds.textContent = A.adManager.getStatusLabel();
  }
  A.setCoachTipsMode = setCoachTipsMode;
  A.cycleCoachTipsMode = cycleCoachTipsMode;
  A.syncPauseTipsLabel = syncPauseTipsLabel;
  function resetTitleIdle() {
    if (A.engine && A.engine.state) A.engine.state.titleIdleT = 0;
  }
  function syncRewardToastsDom() {
    if (!A.rewardToastStack) return;
    const g = A.engine.state;
    const list = (g.phase === "playing") && Array.isArray(g.rewardToasts)
      ? g.rewardToasts.slice(0, 2)
      : [];
    const key = list.map((t) => String(t.id) + ":" + String(t.title || "")).join("|");
    if (key === A.lastRewardToastKey && (list.length > 0 || A.rewardToastStack.childElementCount === 0)) return;
    A.lastRewardToastKey = key;
    A.clearEl(A.rewardToastStack);
    // Row 76 & 78: Non-blocking, auto-fading top-center crystal pill toasts (ZERO buttons, ZERO click blocking!)
    for (let i = 0; i < list.length; i += 1) {
      const t = list[i];
      const dot = A.el("span", { className: "bb-crystal-dot" });
      dot.dataset.rar = String(t.rarity || 0);
      const compactStat = (t.stats && t.stats.length) ? String(t.stats[0]) : "";
      const pill = A.el("div", { className: "bb-toast bb-toast-crystal bb-toast-rar-" + String(t.rarity || 0) }, [
        dot,
        A.el("span", { className: "bb-toast-title", textContent: t.title }),
        compactStat ? A.el("span", { className: "bb-toast-stat", textContent: compactStat }) : null,
      ].filter(Boolean));
      A.rewardToastStack.appendChild(pill);
    }
  }
  A.lastMusicRoomKey = "";
  function syncGameMusic() {
    if (!A.audio || typeof A.audio.setMusicTrack !== "function") return;
    const g = A.engine.state;
    const ph = g.phase;
    if (ph === "cutscene") {
      A.audio.setMusicTrack(null);
      A.audio.setMusicDuck(false);
      return;
    }
    if (ph === "victory") {
      A.audio.setMusicTrack("victory");
      A.audio.setMusicDuck(false);
      return;
    }
    if (ph === "title" || ph === "controls") {
      A.audio.setMusicTrack("adventure");
      A.audio.setMusicDuck(true);
      return;
    }
    if (ph === "lore" || ph === "gameover") {
      A.audio.setMusicTrack("mystery");
      A.audio.setMusicDuck(true);
      return;
    }
    const rm = A.engine.curRoom();
    const isBoss = (rm && rm.type === ROOM_BOSS) || g.floorNum >= MAX_FLOORS;
    const track = isBoss ? "boss" : (g.floorNum >= 6 ? "mystery" : "adventure");
    A.audio.setMusicTrack(track);
    A.audio.setMusicDuck(ph !== "playing");
  }
  A.gpState = { prevA: false, prevB: false, prevX: false, prevY: false, prevLb: false, prevRb: false, prevStart: false, prevSelect: false, prevRaw: new Array(12).fill(false), navY: 0, navX: 0, nextY: 0, nextX: 0, repY: 0, repX: 0 };
  A.uiFocus = {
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
    return A.viewW <= 860 || A.viewH <= 540;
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

  A.suppressScrollIntoView = false;
  function ensureVisible(node) {
    if (A.suppressScrollIntoView) return;
    if (node && typeof node.scrollIntoView === "function") {
      try { node.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) {}
    }
  }

  function savedRunStorageKey() {
    return "bb_saved_run_v1_" + A.browserPlayerId;
  }

  function saveMidRun() {
    if (!A.engine || typeof A.engine.serializeRunState !== "function") return false;
    const snap = A.engine.serializeRunState();
    if (!snap) return false;
    const gs = A.engine.state;
    if (gs) {
      snap.bostonOpenedCrates = Array.isArray(gs.bostonOpenedCrates) ? gs.bostonOpenedCrates.slice() : [];
      snap.bostonEventsDone = Array.isArray(gs.bostonEventsDone) ? gs.bostonEventsDone.slice() : [];
      snap.bostonLootClaimed = Array.isArray(gs.bostonLootClaimed) ? gs.bostonLootClaimed.slice() : (snap.bostonLootClaimed || []);
      // Sync overworld claimed caches, broken crates, and completed events directly onto Floor 0 rooms3d
      const f0 = Array.isArray(snap.rooms3d) && snap.rooms3d[0];
      if (Array.isArray(f0)) {
        for (let ry = 0; ry < f0.length; ry += 1) {
          const row = f0[ry];
          if (!Array.isArray(row)) continue;
          for (let rx = 0; rx < row.length; rx += 1) {
            const rm = row[rx];
            if (!rm || !rm.exists || !rm.isPrologue || !rm.archetype) continue;
            if (rm.bostonCache && snap.bostonLootClaimed.indexOf(rm.archetype) >= 0) rm.bostonCache.claimed = true;
            if (rm.bostonEvent && snap.bostonEventsDone.indexOf(rm.archetype) >= 0) rm.bostonEvent.done = true;
            const prefix = "boston:" + rm.archetype + ":";
            const roomCrates = Array.isArray(rm.openedCrates) ? rm.openedCrates.slice() : [];
            for (let oi = 0; oi < snap.bostonOpenedCrates.length; oi += 1) {
              const cid = snap.bostonOpenedCrates[oi];
              if (cid && cid.indexOf(prefix) === 0 && roomCrates.indexOf(cid) < 0) roomCrates.push(cid);
            }
            rm.openedCrates = roomCrates;
            if (rm.streetState && Array.isArray(rm.streetState.crates)) {
              rm.streetState.crates = rm.streetState.crates.filter((c) => c && roomCrates.indexOf(c.crateId) < 0);
            }
          }
        }
      }
      if (snap.streetState && Array.isArray(snap.streetState.crates) && snap.bostonOpenedCrates.length > 0) {
        snap.streetState.crates = snap.streetState.crates.filter((c) => c && snap.bostonOpenedCrates.indexOf(c.crateId) < 0);
      }
    }
    try {
      window.localStorage.setItem(savedRunStorageKey(), JSON.stringify(snap));
      return true;
    } catch (e) { return false; }
  }

  function loadSavedRun() {
    try {
      const raw = window.localStorage.getItem(savedRunStorageKey());
      if (!raw) return null;
      const snap = JSON.parse(raw);
      return (snap && (snap.v === 1 || snap.v === 2) && Array.isArray(snap.rooms3d)) ? snap : null;
    } catch (e) { return null; }
  }

  function clearSavedRun() {
    try { window.localStorage.removeItem(savedRunStorageKey()); } catch (e) {}
  }

  function getTitleButtons() {
    const base = [];
    if (A.btnResumeRun && !A.btnResumeRun.classList.contains("hidden")) base.push(A.btnResumeRun);
    if (A.isStandaloneApp) {
      if (A.btnGameStudio) A.btnGameStudio.classList.add("hidden");
      if (A.btnExitPortal) A.btnExitPortal.classList.add("hidden");
    } else {
      if (A.btnGameStudio) A.btnGameStudio.classList.remove("hidden");
      if (A.btnExitPortal) A.btnExitPortal.classList.remove("hidden");
    }
    return base.concat([A.btnStartRun, A.btnTitleCharacter, A.btnTitleSettings, A.btnTitleMore]).filter(Boolean);
  }

  // ── The End of Us — Lazy-Loaded Full Novel Reader ──────────────────
    A.readBrowserCookie = readBrowserCookie;
    A.writeBrowserCookie = writeBrowserCookie;
    A.makeBrowserPlayerId = makeBrowserPlayerId;
    A.initBrowserPlayerId = initBrowserPlayerId;
    A.progStorageKey = progStorageKey;
    A.apiFetch = apiFetch;
    A.syncPlayerProfileButton = syncPlayerProfileButton;
    A.syncWeeklyResetLabels = syncWeeklyResetLabels;
    A.persistProgression = persistProgression;
    A.loadProgression = loadProgression;
    A.saveCoach = saveCoach;
    A.cycleRunRulePref = cycleRunRulePref;
    A.cycleStoryCutscenesPref = cycleStoryCutscenesPref;
    A.cycleVoicePref = cycleVoicePref;
    A.hasExternalControls = hasExternalControls;
    A.isTouchUiActive = isTouchUiActive;
    A.cycleTouchModePref = cycleTouchModePref;
    A.syncPauseMusicLabel = syncPauseMusicLabel;
    A.syncPauseTouchLabel = syncPauseTouchLabel;
    A.syncPausePaperRimLabel = syncPausePaperRimLabel;
    A.syncPauseAdsLabel = syncPauseAdsLabel;
    A.resetTitleIdle = resetTitleIdle;
    A.syncRewardToastsDom = syncRewardToastsDom;
    A.syncGameMusic = syncGameMusic;
    A.isCompactViewport = isCompactViewport;
    A.setMobileTab = setMobileTab;
    A.ensureVisible = ensureVisible;
    A.saveMidRun = saveMidRun;
    A.loadSavedRun = loadSavedRun;
    A.clearSavedRun = clearSavedRun;
    A.getTitleButtons = getTitleButtons;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
