(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // WebView 74 safe: ES5-compatible syntax only (var/function only).
  // Wires B2E Engine v1.3.0 milestone-gated Tutorial System, Hierarchical Menu System,
  // and full run-state host-only Drive cold-storage JSON world/chunk snapshots.

  function mapCoachToDisplay(mode) {
    if (mode === "bubble") return "compact";
    if (mode === "off") return "off";
    if (mode === "card") return "card";
    return "compact";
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

  root.BlinkClient.attachB2eUiBridge = function attachB2eUiBridge(A) {
    var tutMod = root.B2eTutorialSystem || null;
    var menuMod = root.B2eMenuSystem || null;
    var storeMod = root.B2eDriveWorldStore || null;
    var defs = root.BlinkClient.B2eUiDefs || null;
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
    var lastGliding = false;
    var lastRoomKey = "";
    var wasAutoPaused = false;
    var autoStartChecked = false;
    var syncingMenuPrefs = false;
    var suppressAutoResume = false;
    var lastSnapshotNote = "Local cold-storage ready";
    var lastAutoSaveMs = 0;
    var menuNoticeTimer = null;

    function showMenuBanner(msg, durMs) {
      var text = String(msg || "").trim();
      if (!text || !root.document || !root.document.body) return;
      var el = root.document.getElementById("bbMenuNotice");
      if (!el) {
        el = root.document.createElement("div");
        el.id = "bbMenuNotice";
        el.className = "bb-menu-notice";
        el.setAttribute("role", "status");
        el.setAttribute("aria-live", "polite");
        root.document.body.appendChild(el);
      }
      el.textContent = text;
      el.classList.remove("hidden");
      if (menuNoticeTimer) clearTimeout(menuNoticeTimer);
      menuNoticeTimer = setTimeout(function () {
        if (el) el.classList.add("hidden");
      }, Math.max(900, Number(durMs) || 2400));
    }
    A.showMenuBanner = showMenuBanner;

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

    function isCoopActive() {
      var st = (A.abP2pCoop && A.abP2pCoop.getStatus) ? A.abP2pCoop.getStatus() : null;
      return Boolean(st && st.active);
    }

    function buildRoomSnapshot() {
      var gs = (A.engine && A.engine.state) ? A.engine.state : null;
      if (!gs) return null;
      var visionRoomId = (A.abVisionRoom && A.abVisionRoom.getActiveRoomId) ? String(A.abVisionRoom.getActiveRoomId() || "") : "";
      var coopSt = (A.abP2pCoop && A.abP2pCoop.getStatus) ? A.abP2pCoop.getStatus() : null;
      if (!(gs.roomCount > 0) && !visionRoomId && !(coopSt && coopSt.active)) return null;
      var fullRun = null;
      if (A.engine && typeof A.engine.serializeRunState === "function") {
        try { fullRun = A.engine.serializeRunState(); } catch (e) { fullRun = null; }
      }
      return {
        floorNum: Number.isInteger(gs.floorNum) ? gs.floorNum : 1,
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
        runState: fullRun,
        savedAt: new Date().toISOString(),
      };
    }

    function collectDirtyChunks() {
      var snap = buildRoomSnapshot();
      if (!snap || !snap.runState || !isCoopHost()) return {};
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
        engineVersion: "1.4.0",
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
      if (!snap || !snap.runState) return Promise.resolve({ ok: false, skipped: true, reason: "no-host-run" });
      return store.saveChunk("room-state", snap, { reason: String(reason || "checkpoint") }).then(function (res) {
        if (res && res.skipped) lastSnapshotNote = "Guest skipped write (" + String(res.reason || "not-host") + ")";
        else if (res && res.ok) lastSnapshotNote = "Saved r" + String(res.revision || 1) + " (" + String(res.source || "local") + ")";
        else lastSnapshotNote = "Save failed";
        if (b2eMenu && b2eMenu.refresh) b2eMenu.refresh();
        return res;
      });
    }

    function saveAutoCheckpoint(reason) {
      var now = Date.now();
      if (now - lastAutoSaveMs < 1500) return Promise.resolve({ ok: false, skipped: true, reason: "debounced" });
      lastAutoSaveMs = now;
      return saveWorldSnapshot(reason || "room-transition");
    }

    function loadWorldSnapshot(opts) {
      var store = bindWorld(currentWorldId);
      if (!store) return Promise.resolve({ ok: false, reason: "store-unavailable" });
      return store.loadChunk("room-state", opts || {}).then(function (res) {
        if (res && res.ok && res.state) {
          if (res.state.runState && A.engine && typeof A.engine.restoreRunState === "function") {
            if (A.engine.restoreRunState(res.state.runState) && A.syncPhaseOverlays) {
              A.syncPhaseOverlays();
            }
          }
          if ((!res.state.runState || !res.state.runState.rooms3d.length) && res.state.visionRoomId && A.abVisionRoom && A.abVisionRoom.setRoom) {
            A.abVisionRoom.setRoom(res.state.visionRoomId, true);
          }
          if (A.b2eCampaignVision && A.b2eCampaignVision.sync && A.engine && A.engine.state) {
            A.b2eCampaignVision.sync(A.engine.state);
          }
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
      saveAutoCheckpoint: saveAutoCheckpoint,
      loadSnapshot: loadWorldSnapshot,
      listRevisions: listWorldRevisions,
      rollback: rollbackWorld,
      getStatus: getWorldStoreStatus,
      getStore: function () { return worldStore; },
    };

    if (tutMod && typeof tutMod.createTutorial === "function" && defs) {
      b2eTutorial = tutMod.createTutorial({
        storage: storage,
        storageKey: "blink.tutorial.v1",
        inputMode: detectInputMode(A),
        displayMode: mapCoachToDisplay(A.coachTipsMode || "on"),
        sequences: defs.buildTutorialSequences(function () { return detectInputMode(A) === "touch"; }),
      });
      if (root.document && root.document.body && typeof tutMod.mountTutorialView === "function") {
        // Legacy DOM card/pill intentionally suppressed during gameplay; diegetic coaching runs in world-tutorial-coach.js
        b2eTutorialView = null;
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

    function maybeStartMilestoneTutorials(gs) {
      if (!b2eTutorial || !gs || gs.demoMode || gs.phase !== "playing") return;
      if (A.abTestCell && A.abTestCell.active) return;
      if (A.coachTipsMode === "off") return;
      if (b2eTutorial.isActive && b2eTutorial.isActive()) return;
      if (!autoStartChecked) {
        autoStartChecked = true;
        if (!b2eTutorial.isCompleted("first-run")) {
          b2eTutorial.start("first-run");
          return;
        }
      }
      if (A.engine && A.engine.hasMechanic) {
        if (A.engine.hasMechanic("blink") && !b2eTutorial.isCompleted("blink-unlock")) {
          b2eTutorial.start("blink-unlock");
        } else if (A.engine.hasMechanic("glide") && !b2eTutorial.isCompleted("glide-unlock")) {
          b2eTutorial.start("glide-unlock");
        } else if (A.engine.hasMechanic("deck") && !b2eTutorial.isCompleted("deck-unlock")) {
          b2eTutorial.start("deck-unlock");
        }
      }
    }

    function syncPhase(phase) {
      if (!b2eTutorial || !b2eTutorial.getState) return;
      if (phase === "deck" && b2eTutorial.recordEvent) {
        b2eTutorial.recordEvent("ui.deckOpen", {});
      }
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
      lastGliding = Boolean(gs && gs.gliding);
      lastRoomKey = String(roomKey || "");
    }

    function stepGameplay(dt, gs, prevPos, curRoomKey) {
      if (!b2eTutorial || !gs) return;
      var mode = detectInputMode(A);
      if (b2eTutorial.getState().inputMode !== mode) {
        b2eTutorial.setInputMode(mode);
      }
      maybeStartMilestoneTutorials(gs);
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

      var glidingNow = Boolean(gs.gliding);
      if (glidingNow && !lastGliding) {
        b2eTutorial.recordEvent("player.glide", {});
      }
      lastGliding = glidingNow;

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
      if (b2eMenu && b2eMenu.getState().open) closeMenuForAction();
      if (A.engine && A.engine.state && A.engine.state.phase !== "playing") {
        if (A.engine.state.runActive) A.engine.setPhase("playing");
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
      var v = A.liveVersion || (A.content && A.content.GAME_VERSION) || (root.__BLINK_STATIC_VERSION__) || "3.0.73";
      return "v" + String(v).replace(/^v/i, "");
    }

    try { A.reducedEffects = storage && storage.getItem("bb.reduceFx") === "1"; } catch (err) {}
    var trials = ["exploreBoston", "merchantOnly", "earnedBlink"];
    var nextRun = A.engine.state.nextRun = {};
    trials.forEach(function (key) {
      try { nextRun[key] = !storage || storage.getItem("bb.trial." + key) !== "0"; } catch (err) { nextRun[key] = true; }
    });
    function snapshotCurrentPrefs() {
      var rawMusic = (A.audio && A.audio.getMusicLevel) ? A.audio.getMusicLevel() : "on";
      var musicLv = rawMusic === "normal" ? "on" : rawMusic;
      return {
        reducedEffects: !!A.reducedEffects,
        exploreBoston: nextRun.exploreBoston, merchantOnly: nextRun.merchantOnly, earnedBlink: nextRun.earnedBlink,
        visionLighting: A.visionLightingPref !== "off",
        musicLevel: musicLv,
        sfxLevel: (A.audio && A.audio.getSfxLevel) ? A.audio.getSfxLevel() : "normal",
        tipsMode: mapCoachToDisplay(A.coachTipsMode || "on"),
        touchMode: String(A.touchModePref || "auto"),
        orientation: String(A.orientPref || "landscape"),
        runRule: String(A.runRulePref || "roguelite"),
        voices: A.voicePref === "on",
        cutscenes: A.storyCutscenesPref === "on",
        adsEnabled: Boolean(A.adManager && A.adManager.isEnabled && A.adManager.isEnabled()),
        devMode: Boolean(A.devMode && A.devMode.isEnabled && A.devMode.isEnabled()),
      };
    }

    function applyMenuPrefChange(key, val) {
      if (syncingMenuPrefs) return;
      if (key === "reducedEffects") {
        A.reducedEffects = Boolean(val);
        try { if (storage) storage.setItem("bb.reduceFx", val ? "1" : "0"); } catch (err) {}
        return;
      }
      if (trials.indexOf(key) >= 0) {
        nextRun[key] = Boolean(val);
        try { if (storage) storage.setItem("bb.trial." + key, val ? "1" : "0"); } catch (err) {}
        return;
      }
      if (key === "visionLighting" && A.setVisionLightingPref) {
        A.setVisionLightingPref(val ? "on" : "off");
      } else if (key === "musicLevel" && A.audio && A.audio.cycleMusicLevel) {
        var guardM = 0;
        while (A.audio.getMusicLevel && A.audio.getMusicLevel() !== val && !(val === "on" && A.audio.getMusicLevel() === "normal") && guardM < 4) {
          A.audio.cycleMusicLevel();
          guardM += 1;
        }
        if (A.syncPauseMusicLabel) A.syncPauseMusicLabel();
        if (A.syncGameMusic) A.syncGameMusic();
      } else if (key === "sfxLevel" && A.audio && A.audio.setSfxLevel) {
        A.audio.setSfxLevel(val);
      } else if (key === "tipsMode" && A.setCoachTipsMode) {
        A.setCoachTipsMode(mapDisplayToCoach(val));
        syncCoachMode(mapDisplayToCoach(val));
      } else if (key === "touchMode" && A.cycleTouchModePref) {
        if (val === "auto" || val === "on" || val === "off") {
          var nextTouch = val;
          var hasExt = A.hasExternalControls ? A.hasExternalControls() : Boolean(A.padInputSeen || A.keyboardSeen || (!A.touchSeen && !root.PocketPad));
          if (val === "off" && !hasExt) {
            nextTouch = "auto";
            if (A.engine && A.engine.setBanner) A.engine.setBanner("CONNECT CONTROLLER TO TURN TOUCH OFF", 2.4);
            showMenuBanner("CONNECT CONTROLLER TO TURN TOUCH OFF", 2400);
          }
          A.touchModePref = nextTouch;
          try { if (storage) storage.setItem("bb.touchPref.v1", nextTouch); } catch (e) {}
          if (b2eMenu && nextTouch !== val) {
            syncingMenuPrefs = true;
            try { b2eMenu.setValue("touchMode", nextTouch); } finally { syncingMenuPrefs = false; }
          }
          if (A.syncPauseTouchLabel) A.syncPauseTouchLabel();
          if (A.syncTouchHudAndCoach) A.syncTouchHudAndCoach();
        }
      } else if (key === "orientation" && A.cycleOrientationPref) {
        var guardO = 0;
        while (String(A.orientPref || "landscape") !== val && guardO < 4) {
          A.cycleOrientationPref();
          guardO += 1;
        }
      } else if (key === "runRule" && A.cycleRunRulePref && A.runRulePref !== val) {
        A.cycleRunRulePref();
      } else if (key === "voices" && A.cycleVoicePref && (A.voicePref === "on") !== Boolean(val)) {
        A.cycleVoicePref();
      } else if (key === "cutscenes" && A.cycleStoryCutscenesPref && (A.storyCutscenesPref === "on") !== Boolean(val)) {
        A.cycleStoryCutscenesPref();
      } else if (key === "adsEnabled" && A.adManager && A.adManager.setEnabled) {
        A.adManager.setEnabled(Boolean(val));
        if (A.syncPauseAdsLabel) A.syncPauseAdsLabel();
      } else if (key === "devMode" && A.devMode && A.devMode.setEnabled) {
        A.devMode.setEnabled(Boolean(val));
      }
      if (A.syncTitleSettingsLabels) A.syncTitleSettingsLabels();
    }

    if (menuMod && typeof menuMod.createMenuController === "function" && defs) {
      b2eMenu = menuMod.createMenuController({
        storage: storage,
        storageKey: "blink.menu.prefs.v1",
        initialValues: snapshotCurrentPrefs(),
        context: {
          hasSavedRun: function () { return Boolean(A.loadSavedRun && A.loadSavedRun()); },
          hasDeck: function () { return Boolean(A.engine && A.engine.hasMechanic && A.engine.hasMechanic("deck")); },
          hasTech: function () { return Boolean(A.engine && A.engine.hasMechanic && A.engine.hasMechanic("techForge")); },
          isPlaying: function () { return Boolean(A.engine && A.engine.state && A.engine.state.runActive); },
          isDevMode: function () { return Boolean(A.devMode && A.devMode.isEnabled && A.devMode.isEnabled()); },
          isCoopActive: isCoopActive,
          isCoopHost: isCoopHost,
        },
        onValueChange: applyMenuPrefChange,
        screens: defs.buildMenuScreens({
          menuMod: menuMod,
          versionLabel: getVersionLabel(),
          onResumeSaved: function () {
            b2eMenu.close();
            var snap = A.loadSavedRun ? A.loadSavedRun() : null;
            if (snap && A.engine && A.engine.restoreRunState && A.engine.restoreRunState(snap) && A.syncPhaseOverlays) A.syncPhaseOverlays();
          },
          onResumePlay: function () {
            b2eMenu.close();
            if (A.engine) A.engine.setPhase("playing");
            if (A.syncPhaseOverlays) A.syncPhaseOverlays();
          },
          onStartNew: function () {
            closeMenuForAction();
            if (A.engine && A.engine.startRun) A.engine.startRun({ instantBoss: false });
            if (A.syncPhaseOverlays) A.syncPhaseOverlays();
          },
          onReplayTutorial: function () { startInteractiveTutorial(); },
          onOpenDeck: function () {
            if (A.engine && A.engine.state && A.engine.state.phase !== "title" && A.engine.hasMechanic && !A.engine.hasMechanic("deck")) {
              if (A.engine.setBanner) A.engine.setBanner("LOCKED — BEAT FLOOR 4 BOSS TO UNLOCK YOUR DECK!", 2.4);
              if (A.audio && A.audio.play) A.audio.play("hurt");
              showMenuBanner("LOCKED — BEAT FLOOR 4 BOSS TO UNLOCK YOUR DECK!", 2500);
              return;
            }
            closeMenuForAction();
            if (A.tryOpenDeck) A.tryOpenDeck();
          },
          onOpenTech: function () {
            if (A.engine && A.engine.hasMechanic && !A.engine.hasMechanic("techForge")) {
              if (A.engine.setBanner) A.engine.setBanner("LOCKED — BEAT FLOOR 5 BOSS TO UNLOCK TECH TREE!", 2.4);
              if (A.audio && A.audio.play) A.audio.play("hurt");
              showMenuBanner("LOCKED — BEAT FLOOR 5 BOSS TO UNLOCK TECH TREE!", 2500);
              return;
            }
            closeMenuForAction();
            if (A.tryOpenTech) A.tryOpenTech();
          },
          onOpenInv: function () { closeMenuForAction(); if (A.engine) { A.engine.state.invSel = 0; A.engine.setPhase("inventory"); } if (A.syncPhaseOverlays) A.syncPhaseOverlays(); },
          onOpenCodex: function () { closeMenuForAction(); if (A.engine) A.engine.setPhase("codex"); if (A.syncPhaseOverlays) A.syncPhaseOverlays(); },
          onOpenLore: function () { closeMenuForAction(); if (A.engine) A.engine.setPhase("lore"); if (A.syncPhaseOverlays) A.syncPhaseOverlays(); },
          onOpenGraph: function () { closeMenuForAction(); if (A.engine) A.engine.setPhase("graph"); if (A.syncPhaseOverlays) A.syncPhaseOverlays(); },
          onOpenBook: function () { closeMenuForAction(); if (A.openBookOverlay) A.openBookOverlay(); },
          onOpenControls: function () { closeMenuForAction(); if (A.engine) A.engine.setPhase("controls"); if (A.syncPhaseOverlays) A.syncPhaseOverlays(); },
          onBossDuel: function () { closeMenuForAction(); if (A.engine && A.engine.startRun) A.engine.startRun({ instantBoss: true }); if (A.syncPhaseOverlays) A.syncPhaseOverlays(); },
          onStartDemo: function () { closeMenuForAction(); if (A.engine && A.engine.startDemo) A.engine.startDemo(A.engine.state.demoRunIdx); if (A.syncPhaseOverlays) A.syncPhaseOverlays(); },
          onOpenProfiler: function () { closeMenuForAction(); if (A.openProfilerModal) A.openProfilerModal(); },
          onOpenCredits: function () {
            closeMenuForAction();
            var cr = root.document && root.document.getElementById ? root.document.getElementById("btnOpenCredits") : null;
            if (cr && cr.click) cr.click();
          },
          onResetWeek: function () {
            if (A.engine && A.engine.resetSeasonLoopNow) A.engine.resetSeasonLoopNow();
            if (A.clearSavedRun) A.clearSavedRun();
            closeMenuForAction();
            if (A.syncTitleDom) A.syncTitleDom();
          },
          onReturnTitle: function () {
            closeMenuForAction();
            if (A.saveMidRun) A.saveMidRun();
            if (A.engine) A.engine.setPhase("title");
            if (A.syncPhaseOverlays) A.syncPhaseOverlays();
          },
          onOpenCoop: function () { closeMenuForAction(); if (A.abP2pCoop && A.abP2pCoop.openPartyDrawer) A.abP2pCoop.openPartyDrawer(); },
          onSaveWorld: function () { saveWorldSnapshot("menu-save"); },
          onLoadWorld: function () { loadWorldSnapshot(); },
          getStoreInfoLabel: function () {
            var ws = getWorldStoreStatus();
            return "Store: " + ws.mode + " | Revisions: " + String(ws.revisionCount) + " | " + ws.note;
          },
        }),
      });
      if (root.document && root.document.body && typeof menuMod.mountMenuView === "function") {
        b2eMenuView = menuMod.mountMenuView(b2eMenu, root.document.body, {
          bindKeyboard: false,
          closeOnBackdrop: true,
        });
      }
      b2eMenu.on("close", function () {
        if (suppressAutoResume) return;
        if (A.engine && A.engine.state && A.engine.state.phase === "pause") {
          A.engine.setPhase("playing");
          if (A.syncPhaseOverlays) A.syncPhaseOverlays();
        }
      });
    }

    function closeMenuForAction() {
      if (!b2eMenu) return;
      suppressAutoResume = true;
      try { b2eMenu.close(); } finally { suppressAutoResume = false; }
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
      closeMenuForAction();
      return true;
    }

    if (root.document && typeof root.document.getElementById === "function") {
      var btnQuick = root.document.getElementById("btnTitleQuickMenu");
      if (btnQuick) btnQuick.addEventListener("click", function () { if (A.audio && A.audio.unlock) A.audio.unlock(); openB2eMenu("root"); });
      var btnPauseQuick = root.document.getElementById("btnPauseQuickMenu");
      if (btnPauseQuick) btnPauseQuick.addEventListener("click", function () { if (A.audio && A.audio.unlock) A.audio.unlock(); openB2eMenu("root"); });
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
