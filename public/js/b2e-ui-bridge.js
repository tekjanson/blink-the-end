(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // WebView 74 safe: ES5-compatible syntax only (var/function only).
  // Wires B2E Engine v1.2.0 Tutorial System, Hierarchical Menu System,
  // and elected-host-only Drive cold-storage JSON world/chunk snapshots.

  function mapCoachToDisplay(mode) {
    if (mode === "bubble") return "compact";
    if (mode === "off") return "off";
    return "card";
  }

  function mapDisplayToCoach(mode) {
    if (mode === "compact") return "bubble";
    if (mode === "off") return "off";
    return "on";
  }

  function detectInputMode(A) {
    if (A && A.isTouchUiActive && A.isTouchUiActive()) return "touch";
    if (A && (A.padDirectConnected || A.padInputSeen)) return "gamepad";
    return "keyboard";
  }

  function buildFirstRunSequence() {
    return {
      id: "first-run",
      title: "Field Briefing",
      steps: [
        {
          id: "move",
          title: "Move & Jump",
          body: "Cross the first platform to wake the exit beacon.",
          badge: "Basics",
          hints: {
            keyboard: "WASD / Arrows + Space",
            touch: "Left thumb to move, JUMP button",
            gamepad: "Left Stick + A",
          },
          target: { selector: "#btnTouchJump", anchor: "top" },
          objective: {
            event: "player.move",
            count: 1,
            predicate: function (p) { return Boolean(p && Number(p.dist) >= 80); },
            autoAdvanceMs: 450,
          },
          requireAction: true,
        },
        {
          id: "combo",
          title: "3-Hit Blade Combo",
          body: "Chain slashes - the 3rd hit triggers a bleed finisher.",
          badge: "Combat",
          hints: {
            keyboard: "J / Z / Click",
            touch: "Tap HIT",
            gamepad: "X / Square",
          },
          target: { selector: "#btnTouchHit", anchor: "top" },
          objective: { event: "combat.slash", count: 3, autoAdvanceMs: 450 },
          requireAction: true,
        },
        {
          id: "blink",
          title: "Hold-to-Aim Blink",
          body: "Hold BLINK to slow time, aim at a bleeding foe, and release to execute.",
          badge: "Signature",
          hints: {
            keyboard: "Hold K / Shift, release",
            touch: "Hold & release BLINK",
            gamepad: "Hold RT / B, release",
          },
          target: { selector: "#btnTouchBlink", anchor: "top" },
          objective: { event: "combat.blink", count: 1, autoAdvanceMs: 500 },
          requireAction: true,
        },
        {
          id: "doorway",
          title: "Advance to Next Room",
          body: "Clear the room and step through the open doorway.",
          badge: "Goal",
          hints: {
            keyboard: "Walk into lit doorway",
            touch: "Move into lit doorway",
            gamepad: "Move into lit doorway",
          },
          objective: { event: "room.transition", count: 1 },
        },
      ],
    };
  }

  root.BlinkClient.attachB2eUiBridge = function attachB2eUiBridge(A) {
    var tutMod = root.B2eTutorialSystem || null;
    var menuMod = root.B2eMenuSystem || null;
    var storeMod = root.B2eDriveWorldStore || null;
    var storage = null;
    try { storage = root.localStorage || null; } catch (e) { storage = null; }

    var b2eTutorial = null;
    var b2eTutorialView = null;
    var b2eMenu = null;
    var b2eMenuView = null;
    var worldStore = null;
    var detachWorldHooks = null;
    var currentWorldId = "solo-default";

    var moveDistAccum = 0;
    var lastSlashActive = false;
    var lastSlashCombo = 0;
    var lastBlinkActive = false;
    var lastBlinkKills = 0;
    var lastRoomKey = "";
    var wasAutoPaused = false;
    var syncingMenuPrefs = false;
    var lastSnapshotNote = "Local cold-storage ready";

    function isCoopActive() {
      var st = (A.abP2pCoop && A.abP2pCoop.getStatus) ? A.abP2pCoop.getStatus() : null;
      return Boolean(st && st.active);
    }

    function isCoopHost() {
      var st = (A.abP2pCoop && A.abP2pCoop.getStatus) ? A.abP2pCoop.getStatus() : null;
      if (!st || !st.active) return true;
      return Boolean(st.isHost);
    }

    function getPeerId() {
      var st = (A.abP2pCoop && A.abP2pCoop.getStatus) ? A.abP2pCoop.getStatus() : null;
      if (st && st.peerId) return String(st.peerId);
      return String(A.browserPlayerId || "local");
    }

    function buildRoomSnapshot() {
      var gs = (A.engine && A.engine.state) ? A.engine.state : null;
      if (!gs) return null;
      var visionRoomId = (A.abVisionRoom && A.abVisionRoom.getActiveRoomId) ? String(A.abVisionRoom.getActiveRoomId() || "") : "";
      var coopSt = (A.abP2pCoop && A.abP2pCoop.getStatus) ? A.abP2pCoop.getStatus() : null;
      if (!(gs.roomCount > 0) && !visionRoomId && !(coopSt && coopSt.active)) return null;
      return {
        floorNum: Number(gs.floorNum) || 1,
        roomX: Number(gs.roomX) || 0,
        roomY: Number(gs.roomY) || 0,
        roomZ: Number(gs.roomZ) || 0,
        visionRoomId: visionRoomId,
        heroIdx: Number(gs.heroIdx) || 0,
        score: Number(gs.score) || 0,
        hp: Math.round(Number(gs.hp) || 0),
        maxHp: Math.round(Number(gs.maxHp) || 0),
        gold: Number(gs.gold) || 0,
        coopRoomId: (coopSt && coopSt.roomId) ? String(coopSt.roomId) : "",
        savedAt: new Date().toISOString(),
      };
    }

    function collectDirtyChunks() {
      var snap = buildRoomSnapshot();
      if (!snap) return {};
      return { "room-state": snap };
    }

    function bindWorld(worldId) {
      if (!storeMod || typeof storeMod.createWorldStore !== "function") return null;
      var nextId = storeMod.sanitizeId ? storeMod.sanitizeId(worldId, "solo-default") : String(worldId || "solo-default");
      if (worldStore && currentWorldId === nextId) return worldStore;
      if (typeof detachWorldHooks === "function") {
        try { detachWorldHooks(); } catch (e) {}
        detachWorldHooks = null;
      }
      currentWorldId = nextId;
      var authTransport = (A.waymark && typeof A.waymark.createDriveTransport === "function") ? A.waymark.createDriveTransport() : null;
      worldStore = storeMod.createWorldStore({
        worldId: nextId,
        engineVersion: "1.2.0",
        auth: authTransport,
        isHost: isCoopHost,
        getPeerId: getPeerId,
        storage: storage,
      });
      if (typeof worldStore.attachLifecycleHooks === "function") {
        detachWorldHooks = worldStore.attachLifecycleHooks({ getDirtyChunks: collectDirtyChunks });
      }
      return worldStore;
    }

    function saveWorldSnapshot(reason) {
      var store = bindWorld(currentWorldId);
      if (!store) return Promise.resolve({ ok: false, reason: "store-unavailable" });
      var snap = buildRoomSnapshot();
      if (!snap) {
        snap = { floorNum: 1, roomX: 0, roomY: 0, roomZ: 0, visionRoomId: "", heroIdx: 0, score: 0, hp: 0, maxHp: 0, gold: 0, coopRoomId: "", savedAt: new Date().toISOString() };
      }
      return store.saveChunk("room-state", snap, { reason: String(reason || "checkpoint") }).then(function (res) {
        if (res && res.skipped) lastSnapshotNote = "Guest skipped write (" + String(res.reason || "not-host") + ")";
        else if (res && res.ok) lastSnapshotNote = "Saved r" + String(res.revision || 1) + " (" + String(res.source || "local") + ")";
        else lastSnapshotNote = "Save failed";
        if (b2eMenu && b2eMenu.refresh) b2eMenu.refresh();
        return res;
      });
    }

    function loadWorldSnapshot(opts) {
      var store = bindWorld(currentWorldId);
      if (!store) return Promise.resolve({ ok: false, reason: "store-unavailable" });
      return store.loadChunk("room-state", opts || {}).then(function (res) {
        if (res && res.ok && res.state && res.state.visionRoomId && A.abVisionRoom && A.abVisionRoom.setRoom) {
          A.abVisionRoom.setRoom(res.state.visionRoomId, true);
        }
        if (res && res.ok) lastSnapshotNote = "Loaded r" + String(res.revision || 1) + " (" + String(res.source || "local") + ")";
        else lastSnapshotNote = "Load: " + String((res && res.reason) || "not-found");
        if (b2eMenu && b2eMenu.refresh) b2eMenu.refresh();
        return res;
      });
    }

    function listWorldRevisions() {
      var store = bindWorld(currentWorldId);
      return (store && store.listRevisions) ? store.listRevisions("room-state") : [];
    }

    function rollbackWorld(targetRev) {
      var store = bindWorld(currentWorldId);
      if (!store || !store.rollbackChunk) return Promise.resolve({ ok: false, reason: "store-unavailable" });
      return store.rollbackChunk("room-state", targetRev);
    }

    function getWorldStoreStatus() {
      var store = bindWorld(currentWorldId);
      var st = (store && store.getStatus) ? store.getStatus() : { worldId: currentWorldId, mode: "unavailable", isHost: true, signedIn: false, dirtyChunks: [] };
      var revs = listWorldRevisions();
      return Object.assign({}, st, { revisionCount: revs.length, note: lastSnapshotNote });
    }

    bindWorld(currentWorldId);

    A.b2eWorldStore = {
      bindWorld: bindWorld,
      saveSnapshot: saveWorldSnapshot,
      loadSnapshot: loadWorldSnapshot,
      listRevisions: listWorldRevisions,
      rollback: rollbackWorld,
      getStatus: getWorldStoreStatus,
      getStore: function () { return worldStore; },
    };

    if (tutMod && typeof tutMod.createTutorial === "function") {
      b2eTutorial = tutMod.createTutorial({
        storage: storage,
        storageKey: "blink.tutorial.v1",
        inputMode: detectInputMode(A),
        displayMode: mapCoachToDisplay(A.coachTipsMode || "on"),
        sequences: [buildFirstRunSequence()],
      });
      if (root.document && root.document.body && typeof tutMod.mountTutorialView === "function") {
        b2eTutorialView = tutMod.mountTutorialView(b2eTutorial, root.document.body, {
          ariaLabel: "Blink the End Field Briefing",
        });
      }
      b2eTutorial.on("change", function (ev) {
        if (!ev || !ev.displayMode) return;
        var nextCoach = mapDisplayToCoach(ev.displayMode);
        if (A.coachTipsMode !== nextCoach && A.setCoachTipsMode) {
          A.setCoachTipsMode(nextCoach);
        }
      });
    }

    function syncCoachMode(coachMode) {
      if (!b2eTutorial || !b2eTutorial.setDisplayMode) return;
      var target = mapCoachToDisplay(coachMode);
      if (b2eTutorial.getState().displayMode !== target) {
        b2eTutorial.setDisplayMode(target);
      }
    }

    function syncPhase(phase) {
      if (!b2eTutorial || !b2eTutorial.getState) return;
      var st = b2eTutorial.getState();
      if (phase !== "playing" && st.status === "active") {
        wasAutoPaused = true;
        b2eTutorial.pause();
      } else if (phase === "playing" && wasAutoPaused && st.status === "paused") {
        wasAutoPaused = false;
        b2eTutorial.resume();
      }
    }

    function resetTrackerFromState(gs, roomKey) {
      moveDistAccum = 0;
      lastSlashActive = Boolean(gs && (gs.slashT || 0) > 0);
      lastSlashCombo = Number(gs && gs.slashCombo) || 0;
      lastBlinkActive = Boolean(gs && (gs.blinkFlashT || 0) > 0);
      lastBlinkKills = Number(gs && gs.blinkKills) || 0;
      lastRoomKey = String(roomKey || "");
    }

    function stepGameplay(dt, gs, prevPos, curRoomKey) {
      if (!b2eTutorial || !gs) return;
      var mode = detectInputMode(A);
      if (b2eTutorial.getState().inputMode !== mode) {
        b2eTutorial.setInputMode(mode);
      }
      if (prevPos && prevPos.roomKey === (gs.floorNum + ":" + gs.roomZ + ":" + gs.roomX + ":" + gs.roomY)) {
        var stepDist = Math.hypot((gs.px || 0) - (prevPos.x || 0), (gs.py || 0) - (prevPos.y || 0));
        if (stepDist > 0.5 && stepDist < 240) {
          moveDistAccum += stepDist;
          if (moveDistAccum >= 10) {
            b2eTutorial.recordEvent("player.move", { dist: moveDistAccum });
          }
        }
      }
      var slashActive = (gs.slashT || 0) > 0;
      var slashCombo = Number(gs.slashCombo) || 0;
      if ((slashActive && !lastSlashActive) || slashCombo > lastSlashCombo) {
        b2eTutorial.recordEvent("combat.slash", { combo: slashCombo });
      }
      lastSlashActive = slashActive;
      lastSlashCombo = slashCombo;

      var blinkActive = (gs.blinkFlashT || 0) > 0;
      var blinkKills = Number(gs.blinkKills) || 0;
      if ((blinkActive && !lastBlinkActive) || blinkKills > lastBlinkKills) {
        b2eTutorial.recordEvent("combat.blink", { kills: blinkKills });
      }
      lastBlinkActive = blinkActive;
      lastBlinkKills = blinkKills;

      var rk = String(curRoomKey || "");
      if (lastRoomKey && rk && rk !== lastRoomKey) {
        b2eTutorial.recordEvent("room.transition", { roomKey: rk });
      }
      lastRoomKey = rk;

      if (typeof dt === "number" && dt > 0 && b2eTutorial.tick) {
        b2eTutorial.tick(dt * 1000);
      }
    }

    function startInteractiveTutorial() {
      if (!b2eTutorial) return false;
      if (A.audio && A.audio.unlock) A.audio.unlock();
      if (A.closeTitleSubmenu) A.closeTitleSubmenu();
      if (b2eMenu && b2eMenu.getState().open) b2eMenu.close();
      if (A.engine && A.engine.state && A.engine.state.phase !== "playing") {
        if (A.engine.state.roomCount > 0) A.engine.setPhase("playing");
        else if (A.engine.startRun) A.engine.startRun({ instantBoss: false });
        if (A.syncPhaseOverlays) A.syncPhaseOverlays();
      }
      if (A.coachTipsMode === "off" && A.setCoachTipsMode) A.setCoachTipsMode("on");
      var gs = A.engine && A.engine.state;
      var rk = gs ? (gs.floorNum + ":" + gs.roomZ + ":" + gs.roomX + ":" + gs.roomY + ":" + (A.engine.curRoom && A.engine.curRoom() ? A.engine.curRoom().type : -1)) : "";
      resetTrackerFromState(gs, rk);
      wasAutoPaused = false;
      b2eTutorial.reset("first-run");
      return Boolean(b2eTutorial.start("first-run", { force: true }));
    }

    function getVersionLabel() {
      var v = A.liveVersion || (A.content && A.content.GAME_VERSION) || (root.__BLINK_STATIC_VERSION__) || "3.0.59";
      return "v" + String(v).replace(/^v/i, "");
    }

    function snapshotCurrentPrefs() {
      var musicLv = (A.audio && A.audio.getMusicLevel) ? A.audio.getMusicLevel() : "on";
      return {
        musicLevel: musicLv,
        tipsMode: mapCoachToDisplay(A.coachTipsMode || "on"),
        touchMode: String(A.touchModePref || "auto"),
        runRule: String(A.runRulePref || "roguelite"),
        voices: A.voicePref === "on",
        cutscenes: A.storyCutscenesPref === "on",
      };
    }

    function applyMenuPrefChange(key, val) {
      if (syncingMenuPrefs) return;
      if (key === "musicLevel" && A.audio && A.audio.cycleMusicLevel) {
        var guardM = 0;
        while (A.audio.getMusicLevel && A.audio.getMusicLevel() !== val && guardM < 4) {
          A.audio.cycleMusicLevel();
          guardM += 1;
        }
        if (A.syncPauseMusicLabel) A.syncPauseMusicLabel();
        if (A.syncGameMusic) A.syncGameMusic();
      } else if (key === "tipsMode" && A.setCoachTipsMode) {
        A.setCoachTipsMode(mapDisplayToCoach(val));
        syncCoachMode(mapDisplayToCoach(val));
      } else if (key === "touchMode" && A.cycleTouchModePref) {
        if (val === "auto" || val === "on" || val === "off") {
          A.touchModePref = val;
          try { if (storage) storage.setItem("bb.touchPref.v1", val); } catch (e) {}
          if (A.syncPauseTouchLabel) A.syncPauseTouchLabel();
          if (A.syncTouchHudAndCoach) A.syncTouchHudAndCoach();
        }
      } else if (key === "runRule" && A.cycleRunRulePref && A.runRulePref !== val) {
        A.cycleRunRulePref();
      } else if (key === "voices" && A.cycleVoicePref && (A.voicePref === "on") !== Boolean(val)) {
        A.cycleVoicePref();
      } else if (key === "cutscenes" && A.cycleStoryCutscenesPref && (A.storyCutscenesPref === "on") !== Boolean(val)) {
        A.cycleStoryCutscenesPref();
      }
      if (A.syncTitleSettingsLabels) A.syncTitleSettingsLabels();
    }

    if (menuMod && typeof menuMod.createMenuController === "function") {
      b2eMenu = menuMod.createMenuController({
        storage: storage,
        storageKey: "blink.menu.prefs.v1",
        initialValues: snapshotCurrentPrefs(),
        context: {
          hasSavedRun: function () { return Boolean(A.loadSavedRun && A.loadSavedRun()); },
          hasDeck: function () { return Boolean(A.engine && A.engine.hasMechanic && A.engine.hasMechanic("deck")); },
          hasTech: function () { return Boolean(A.engine && A.engine.hasMechanic && A.engine.hasMechanic("techForge")); },
          isPlaying: function () { return Boolean(A.engine && A.engine.state && A.engine.state.roomCount > 0); },
          isCoopActive: isCoopActive,
          isCoopHost: isCoopHost,
        },
        onValueChange: applyMenuPrefChange,
        screens: {
          root: {
            id: "root",
            title: "Blink the End",
            subtitle: "Quick Command Hub",
            badge: getVersionLabel(),
            layout: menuMod.LAYOUTS.HUB,
            sections: [
              {
                id: "play",
                items: [
                  {
                    id: "resume-saved",
                    label: "Resume Saved Run",
                    emphasis: "primary",
                    hidden: function (c) { return c.context.isPlaying() || !c.context.hasSavedRun(); },
                    onSelect: function () {
                      b2eMenu.close();
                      var snap = A.loadSavedRun ? A.loadSavedRun() : null;
                      if (snap && A.engine && A.engine.restoreRunState && A.engine.restoreRunState(snap) && A.syncPhaseOverlays) A.syncPhaseOverlays();
                    },
                  },
                  {
                    id: "resume-play",
                    label: "Resume Game",
                    emphasis: "primary",
                    hidden: function (c) { return !c.context.isPlaying(); },
                    onSelect: function () {
                      b2eMenu.close();
                      if (A.engine) A.engine.setPhase("playing");
                      if (A.syncPhaseOverlays) A.syncPhaseOverlays();
                    },
                  },
                  {
                    id: "start-new",
                    label: "Start New Run",
                    emphasis: "secondary",
                    onSelect: function () {
                      b2eMenu.close();
                      if (A.engine && A.engine.startRun) A.engine.startRun({ instantBoss: false });
                      if (A.syncPhaseOverlays) A.syncPhaseOverlays();
                    },
                  },
                ],
              },
              {
                id: "hub",
                layout: "grid",
                items: [
                  { id: "nav-settings", kind: "submenu", label: "Settings", description: "Audio & tips", target: "settings" },
                  { id: "nav-loadouts", kind: "submenu", label: "Loadouts & Archives", description: "Deck, Tech & Lore", target: "loadouts" },
                  { id: "nav-world", kind: "submenu", label: "Co-op & Snapshots", description: "Party & cloud saves", target: "world" },
                  { id: "replay-tut", label: "How to Play", description: "Interactive Field Briefing", onSelect: function () { startInteractiveTutorial(); } },
                ],
              },
            ],
          },
          settings: {
            id: "settings",
            title: "Settings",
            layout: menuMod.LAYOUTS.LIST,
            items: [
              { id: "s-music", kind: "cycle", label: "Music", key: "musicLevel", options: [{ value: "on", label: "ON" }, { value: "soft", label: "Soft" }, { value: "off", label: "OFF" }], value: "on" },
              { id: "s-tips", kind: "cycle", label: "Tutorial Tips", key: "tipsMode", options: [{ value: "card", label: "Card" }, { value: "compact", label: "Bubble" }, { value: "off", label: "OFF" }], value: "card" },
              { id: "s-touch", kind: "cycle", label: "Touch Controls", key: "touchMode", options: ["auto", "on", "off"], value: "auto" },
              { id: "s-rule", kind: "cycle", label: "Run Rules", key: "runRule", options: [{ value: "roguelite", label: "Roguelite" }, { value: "retry-floor", label: "Retry Floor" }], value: "roguelite" },
              { id: "s-voices", kind: "toggle", label: "Character Voices", key: "voices", value: false },
              { id: "s-cutscenes", kind: "toggle", label: "Story Cutscenes", key: "cutscenes", value: false },
            ],
          },
          loadouts: {
            id: "loadouts",
            title: "Loadouts & Archives",
            layout: menuMod.LAYOUTS.GRID,
            sections: [
              {
                id: "tools",
                layout: "grid",
                items: [
                  { id: "l-deck", label: "Deck", locked: function (c) { return !c.context.hasDeck(); }, lockReason: "F4 Boss", onSelect: function () { b2eMenu.close(); if (A.tryOpenDeck) A.tryOpenDeck(); } },
                  { id: "l-tech", label: "Tech", locked: function (c) { return !c.context.hasTech(); }, lockReason: "F5 Boss", onSelect: function () { b2eMenu.close(); if (A.tryOpenTech) A.tryOpenTech(); } },
                  { id: "l-inv", label: "Gear / Inventory", onSelect: function () { b2eMenu.close(); if (A.engine) { A.engine.state.invSel = 0; A.engine.setPhase("inventory"); } if (A.syncPhaseOverlays) A.syncPhaseOverlays(); } },
                  { id: "l-codex", label: "Machine Codex", onSelect: function () { b2eMenu.close(); if (A.engine) A.engine.setPhase("codex"); if (A.syncPhaseOverlays) A.syncPhaseOverlays(); } },
                  { id: "l-lore", label: "Story & Lore", onSelect: function () { b2eMenu.close(); if (A.engine) A.engine.setPhase("lore"); if (A.syncPhaseOverlays) A.syncPhaseOverlays(); } },
                ],
              },
              {
                id: "session",
                label: "Session",
                items: [
                  {
                    id: "l-restart",
                    label: "Restart Run",
                    emphasis: "danger",
                    hidden: function (c) { return !c.context.isPlaying(); },
                    confirm: { title: "Restart Run?", message: "Current floor progress will be lost.", confirmLabel: "Restart" },
                    onSelect: function () {
                      b2eMenu.close();
                      if (A.engine && A.engine.startRun) A.engine.startRun({ instantBoss: false });
                      if (A.syncPhaseOverlays) A.syncPhaseOverlays();
                    },
                  },
                  {
                    id: "l-title",
                    label: "Return to Title",
                    emphasis: "subtle",
                    hidden: function (c) { return !c.context.isPlaying(); },
                    confirm: { title: "Leave Run?", message: "Return to the title screen.", confirmLabel: "Leave" },
                    onSelect: function () {
                      b2eMenu.close();
                      if (A.saveMidRun) A.saveMidRun();
                      if (A.engine) A.engine.setPhase("title");
                      if (A.syncPhaseOverlays) A.syncPhaseOverlays();
                    },
                  },
                ],
              },
            ],
          },
          world: {
            id: "world",
            title: "Co-op & Snapshots",
            layout: menuMod.LAYOUTS.LIST,
            items: [
              { id: "w-coop", label: "Open Co-op Party Drawer", emphasis: "primary", onSelect: function () { b2eMenu.close(); if (A.abP2pCoop && A.abP2pCoop.openPartyDrawer) A.abP2pCoop.openPartyDrawer(); } },
              { id: "w-save", label: "Save World Snapshot", description: "Host-only cold-storage JSON snapshot", onSelect: function () { saveWorldSnapshot("menu-save"); } },
              { id: "w-load", label: "Load Latest World Snapshot", description: "Restore latest verified room snapshot", onSelect: function () { loadWorldSnapshot(); } },
              {
                id: "w-info",
                kind: "info",
                label: function () {
                  var ws = getWorldStoreStatus();
                  return "Store: " + ws.mode + " | Revisions: " + String(ws.revisionCount) + " | " + ws.note;
                },
              },
            ],
          },
        },
      });
      if (root.document && root.document.body && typeof menuMod.mountMenuView === "function") {
        b2eMenuView = menuMod.mountMenuView(b2eMenu, root.document.body, {
          bindKeyboard: false,
          closeOnBackdrop: true,
        });
      }
    }

    function openB2eMenu(screenId) {
      if (!b2eMenu) return false;
      if (A.closeTitleSubmenu) A.closeTitleSubmenu();
      var prefs = snapshotCurrentPrefs();
      var keys = Object.keys(prefs);
      syncingMenuPrefs = true;
      try {
        for (var i = 0; i < keys.length; i += 1) {
          if (b2eMenu.getValue(keys[i]) !== prefs[keys[i]]) {
            b2eMenu.setValue(keys[i], prefs[keys[i]]);
          }
        }
      } finally {
        syncingMenuPrefs = false;
      }
      return Boolean(b2eMenu.open(screenId || "root"));
    }

    function closeB2eMenu() {
      if (!b2eMenu) return false;
      b2eMenu.close();
      return true;
    }

    if (root.document && typeof root.document.getElementById === "function") {
      var btnQuick = root.document.getElementById("btnTitleQuickMenu");
      if (btnQuick) btnQuick.addEventListener("click", function () { if (A.audio && A.audio.unlock) A.audio.unlock(); openB2eMenu("root"); });
      var btnTut = root.document.getElementById("btnControlsInteractiveTut");
      if (btnTut) btnTut.addEventListener("click", function () { startInteractiveTutorial(); });
    }

    A.b2eTutorial = b2eTutorial;
    A.b2eTutorialView = b2eTutorialView;
    A.b2eMenu = b2eMenu;
    A.b2eMenuView = b2eMenuView;
    A.openB2eMenu = openB2eMenu;
    A.closeB2eMenu = closeB2eMenu;
    A.startInteractiveTutorial = startInteractiveTutorial;
    A.b2eUiBridge = {
      stepGameplay: stepGameplay,
      syncPhase: syncPhase,
      syncCoachMode: syncCoachMode,
      resetTrackerFromState: resetTrackerFromState,
      startInteractiveTutorial: startInteractiveTutorial,
      openMenu: openB2eMenu,
      closeMenu: closeB2eMenu,
      worldStore: A.b2eWorldStore,
    };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
