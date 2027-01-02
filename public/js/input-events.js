(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachInputEvents = function attachInputEvents(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  window.addEventListener("resize", A.resize);
  window.addEventListener("orientationchange", () => { setTimeout(A.resize, 120); setTimeout(A.resize, 450); }); // iOS updates env(safe-area-inset-*) late on rotation
  try {
    if (window.screen && window.screen.orientation && typeof window.screen.orientation.addEventListener === "function") {
      window.screen.orientation.addEventListener("change", () => { setTimeout(A.resize, 120); setTimeout(A.resize, 450); });
    }
  } catch (e) {}
  window.addEventListener("pageshow", () => { A.resize(); });
  function resetTransientInputs() {
    A.keys.clear();
    A.mouse.active = false;
    A.touchStick.active = false;
    A.touchStick.id = null;
    A.touchStick.mx = 0;
    A.touchStick.my = 0;
    A.touchBlinkHeld = false;
    A.touchJumpHeld = false;
    A.touchHitHeld = false;
    A.touchHitConsumedInteract = false;
    Object.keys(A.rightTouchMap).forEach((k) => { delete A.rightTouchMap[k]; });
    if (A.btnTouchBlink) A.btnTouchBlink.classList.remove("bb-tbtn-active");
    if (A.btnTouchJump) A.btnTouchJump.classList.remove("bb-tbtn-active");
    if (A.btnTouchHit) A.btnTouchHit.classList.remove("bb-tbtn-active");
    if (A.engine && typeof A.engine.setInput === "function") {
      A.engine.setInput({ moveX: 0, moveY: 0, jumpHeld: false, blinkHeld: false, slashReq: false });
    }
  }
  window.addEventListener("blur", resetTransientInputs);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      resetTransientInputs();
    } else {
      A.lastMs = performance.now();
      A.accum = 0;
      A.resize();
    }
  });
  if (window.visualViewport && typeof window.visualViewport.addEventListener === "function") {
    let vvTimer = 0;
    window.visualViewport.addEventListener("resize", () => {
      A.resize();
      if (vvTimer) clearTimeout(vvTimer);
      vvTimer = setTimeout(() => { vvTimer = 0; A.resize(); }, 120);
    });
  }
  window.addEventListener("pointerdown", (e) => {
    if (e && e.pointerType === "touch") {
      A.touchSeen = true;
      A.lastTouchAt = Date.now();
      if (A.engine && A.engine.state && A.engine.state.phase === "playing" && A.syncTouchHudAndCoach) A.syncTouchHudAndCoach();
    }
    A.resetTitleIdle();
    A.audio.unlock();
    A.syncGameMusic();
  }, { passive: true });
  window.addEventListener("touchstart", () => {
    A.touchSeen = true;
    A.lastTouchAt = Date.now();
    if (A.engine && A.engine.state && A.engine.state.phase === "playing" && A.syncTouchHudAndCoach) A.syncTouchHudAndCoach();
    A.resetTitleIdle();
  }, { passive: true });
  window.addEventListener("click", A.resetTitleIdle, { passive: true });
  window.addEventListener("wheel", A.resetTitleIdle, { passive: true });
  window.addEventListener("keydown", (e) => {
    A.keyboardSeen = true;
    A.resetTitleIdle();
    A.audio.unlock();
    A.syncGameMusic();
    const k = e.key.toLowerCase();
    const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
    const inTextField = tag === "input" || tag === "textarea" || tag === "select";
    if (A.feedbackState && A.feedbackState.open) {
      if (k === "escape" && !e.repeat) {
        e.preventDefault();
        A.closeFeedbackModal();
      }
      return;
    }
    if (document.getElementById("profilerOverlay") && !document.getElementById("profilerOverlay").classList.contains("hidden")) {
      if ((k === "escape" || k === "f7") && !e.repeat) {
        e.preventDefault();
        if (A.closeProfilerModal) A.closeProfilerModal();
      }
      return;
    }
    if (k === "f7" && !e.repeat && !A.rebindState.active) {
      e.preventDefault();
      if (A.openProfilerModal) A.openProfilerModal();
      return;
    }
    if (inTextField) return;
    if (A.b2eMenu && A.b2eMenu.getState && A.b2eMenu.getState().open && A.b2eMenu.handleKeyDown) {
      if (A.b2eMenu.handleKeyDown(e)) return;
      if (k === "escape" && !e.repeat) {
        e.preventDefault();
        A.b2eMenu.handleInput("back");
        return;
      }
      return;
    }
    if ((k === "f8" || (k === "b" && !e.ctrlKey && !e.metaKey && !e.altKey)) && !e.repeat && !A.rebindState.active) {
      if (A.devMode && !A.devMode.isEnabled()) return;
      e.preventDefault();
      if (A.toggleVoiceBugMic) A.toggleVoiceBugMic();
      return;
    }
    if (k === "f9" && !e.repeat && !A.rebindState.active) {
      if (A.devMode && !A.devMode.isEnabled()) return;
      e.preventDefault();
      if (A.openFeedbackModal) A.openFeedbackModal();
      return;
    }
    if (k === "c" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !A.rebindState.active) {
      const phC = A.engine.state.phase;
      if (phC === "codex") { A.engine.setPhase(A.engine.state.roomCount > 0 ? "playing" : "title"); A.syncPhaseOverlays(); return; }
      if (phC === "title" || phC === "playing" || phC === "lore" || phC === "pause") { A.engine.setPhase("codex"); A.syncPhaseOverlays(); return; }
    }
    if (k === "r" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && A.engine.state.phase === "playing") {
      if (A.engine.useFieldFlask) A.engine.useFieldFlask(false);
      return;
    }
    if (k === "g" && !e.repeat && A.devMode && !A.devMode.isEnabled()) return;
    if (A.rebindState.active && A.rebindState.mode === "kb" && A.engine.state.phase === "controls") {
      e.preventDefault();
      if (e.repeat) return;
      if (k === "escape") {
        A.rebindState = { active: false, mode: null, action: null, slot: -1 };
        A.renderControlsList();
        return;
      }
      A.bindKbKey(A.rebindState.action, k, A.rebindState.slot);
      return;
    }
    if (k === "n" && !e.repeat && tag !== "input" && tag !== "textarea" && (A.engine.state.phase === "title" || A.engine.state.phase === "lore" || A.bookState.open)) {
      if (A.bookState.open) A.closeBookOverlay(); else A.openBookOverlay();
      return;
    }
    if (k === "m" && !e.repeat && tag !== "input" && tag !== "textarea") {
      if (A.audio.cycleMusicLevel) A.audio.cycleMusicLevel();
      A.syncPauseMusicLabel();
      A.syncGameMusic();
      return;
    }
    if (A.mapExpanded && (k === "escape" || k === "p")) {
      A.mapExpanded = false;
      if (A.syncTouchHudAndCoach) A.syncTouchHudAndCoach();
      if (A.syncVoiceBugHud) A.syncVoiceBugHud();
      return;
    }
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "tab"].includes(k)) e.preventDefault();
    if (e.repeat) return;
    A.keys.add(k);
    if (A.engine.state.phase === "playing") {
      A.handleNav(
        0,
        0,
        A.isKbActionKey("attack", k),
        A.isKbActionKey("jump", k),
        A.isKbActionKey("inventory", k),
        k === "h" || k === "tab",
        false,
        k === "escape" || k === "p",
        A.isKbActionKey("blink", k),
        false,
        A.isKbActionKey("tech", k),
        A.isKbActionKey("deck", k),
        A.isKbActionKey("graph", k),
        k === "v",
        A.isKbActionKey("lore", k),
        k === "[",
        k === "]",
        A.isKbActionKey("interact", k)
      );
      return;
    }
    const lbKey = k === "[" || k === "q";
    const rbKey = k === "]" || k === "e";
    A.handleNav(k === "arrowup" ? -1 : (k === "arrowdown" ? 1 : 0), k === "arrowleft" ? -1 : (k === "arrowright" ? 1 : 0), k === "enter" || k === "f", k === " ", k === "y" || k === "i", k === "h" || k === "tab", k === "x", k === "escape" || k === "p", k === "shift" || k === "e" || k === "x", false, k === "t", k === "k", k === "g", k === "v", k === "l", lbKey, rbKey, false);
  });
  window.addEventListener("keyup", (e) => {
    if (A.feedbackState && A.feedbackState.open) return;
    const k = e.key.toLowerCase(); A.keys.delete(k);
    if (A.isKbActionKey("blink", k) && A.engine.state.phase === "playing") A.handleNav(0, 0, false, false, false, false, false, false, false, true);
  });
  A.canvas.addEventListener("mousemove", (e) => {
    if (Date.now() - A.lastTouchAt < 500) return;
    const sp = A.toStagePoint ? A.toStagePoint(e.clientX, e.clientY) : { x: e.clientX, y: e.clientY };
    if (A._b2eScene3dActive && window.B2eScene3d && typeof window.B2eScene3d.screenToGroundMeters === "function" && window.B2eSceneSpec && typeof window.B2eSceneSpec.metersToWorld === "function") {
      const groundY = (A.engine.state.pz || 0) / (window.B2eSceneSpec.PX_PER_M || 52);
      const hit = window.B2eScene3d.screenToGroundMeters(sp.x, sp.y, groundY) || window.B2eScene3d.screenToGroundMeters(sp.x, sp.y, 0);
      if (hit) {
        const wp = window.B2eSceneSpec.metersToWorld(hit.x, hit.y, hit.z);
        A.mouse.x = wp.wx - A.engine.state.px;
        A.mouse.y = wp.wy - A.engine.state.py;
        A.mouse.active = true;
        return;
      }
    }
    const pr = A.lastWorldProj;
    A.mouse.x = sp.x / Math.max(0.01, pr.worldScale) + pr.rCamX - A.engine.state.px;
    A.mouse.y = (sp.y - pr.wy0 - (pr.camLiftPx || 0)) / Math.max(0.01, pr.worldScale) + pr.rCamY - A.engine.state.py;
    A.mouse.active = true;
  });
  A.canvas.addEventListener("mousedown", (e) => {
    if (Date.now() - A.lastTouchAt < 500) return;
    A.audio.unlock();
    if (A.engine.state.demoMode && A.engine.state.phaseLockMs <= 0) { A.engine.stopDemo(); A.syncPhaseOverlays(); return; }
    if (A.engine.state.phase === "playing") {
      const sp = A.toStagePoint ? A.toStagePoint(e.clientX, e.clientY) : { x: e.clientX, y: e.clientY };
      const lx = sp.x;
      const ly = sp.y;
      if (lx >= A.lastMinimapRect.x - 6 && lx <= A.lastMinimapRect.x + A.lastMinimapRect.w + 6 && ly >= A.lastMinimapRect.y - 6 && ly <= A.lastMinimapRect.y + A.lastMinimapRect.h + 6) {
        A.mapExpanded = !A.mapExpanded;
        if (A.mapExpanded) resetTransientInputs();
        if (A.syncTouchHudAndCoach) A.syncTouchHudAndCoach();
        if (A.syncVoiceBugHud) A.syncVoiceBugHud();
        return;
      }
      if (A.mapExpanded) {
        A.mapExpanded = false;
        if (A.syncTouchHudAndCoach) A.syncTouchHudAndCoach();
        if (A.syncVoiceBugHud) A.syncVoiceBugHud();
        return;
      }
    }
    if (e.button === 0 && A.engine.state.phase === "playing") A.handleNav(0, 0, true, false, false, false, false, false, false, false);
    else if (e.button === 2 && A.engine.state.phase === "playing") A.keys.add("mouse-blink");
  });
  A.canvas.addEventListener("mouseup", (e) => { if (Date.now() - A.lastTouchAt < 500) return; if (e.button === 2) { A.keys.delete("mouse-blink"); if (A.engine.state.phase === "playing") A.handleNav(0, 0, false, false, false, false, false, false, false, true); } });
  A.canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  // Multi-touch Floating Virtual Joystick on Left 60% + Smart Forgiving Right-Side Fallback
  function triggerTouchBlinkStart() {
    if (window.PocketHaptics && typeof window.PocketHaptics.impact === "function") window.PocketHaptics.impact("light");
    A.touchBlinkHeld = true;
    if (A.btnTouchBlink) A.btnTouchBlink.classList.add("bb-tbtn-active");
    if (A.engine.state.phase === "playing" && A.engine.state.qte.active && A.engine.state.qte.btn === 2) {
      A.engine.executeBlink(true);
    }
  }
  function triggerTouchBlinkEnd() {
    const wasHeld = A.touchBlinkHeld;
    A.touchBlinkHeld = false;
    if (A.btnTouchBlink) A.btnTouchBlink.classList.remove("bb-tbtn-active");
    if (wasHeld && A.engine.state.phase === "playing" && (A.engine.state.blinkCharges > 0 || A.engine.state.qte.active)) {
      A.engine.setInput({ blinkExecReq: true });
    }
  }
  function triggerTouchHitStart() {
    if (window.PocketHaptics && typeof window.PocketHaptics.impact === "function") window.PocketHaptics.impact("light");
    A.touchHitConsumedInteract = false;
    if (A.btnTouchHit) A.btnTouchHit.classList.add("bb-tbtn-active");
    if (A.engine.state.phase === "playing") {
      if (A.engine.state.qte.active && A.engine.state.qte.btn === 0) {
        A.touchHitConsumedInteract = true;
        A.touchHitHeld = false;
        A.engine.executeQteCounter();
        return;
      }
      if (A.engine.interactRoom()) {
        // Row 29: consuming an interact (like ARM barrel fuse) MUST NOT fire a follow-up slash while thumb stays down!
        A.touchHitConsumedInteract = true;
        A.touchHitHeld = false;
        A.engine.setInput({ slashReq: false });
        return;
      }
      A.touchHitHeld = true;
      A.engine.setInput({ slashReq: true });
    }
  }
  function triggerTouchHitEnd() {
    A.touchHitHeld = false;
    A.touchHitConsumedInteract = false;
    if (A.btnTouchHit) A.btnTouchHit.classList.remove("bb-tbtn-active");
  }
  function triggerTouchJumpStart() {
    if (window.PocketHaptics && typeof window.PocketHaptics.impact === "function") window.PocketHaptics.impact("light");
    A.touchJumpHeld = true;
    if (A.btnTouchJump) A.btnTouchJump.classList.add("bb-tbtn-active");
    if (A.engine.state.phase === "playing") {
      if (A.engine.state.qte.active && A.engine.state.qte.btn === 1) A.engine.executeQteCounter();
      else A.engine.setInput({ jumpReq: true });
    }
  }
  function triggerTouchJumpEnd() {
    A.touchJumpHeld = false;
    if (A.btnTouchJump) A.btnTouchJump.classList.remove("bb-tbtn-active");
  }
  function findNearestTouchAction(clientX, clientY, relYRatio) {
    const candidates = [
      ["hit", A.btnTouchHit, 14],
      ["jump", A.btnTouchJump, 10],
    ];
    if (A.engine.hasMechanic("blink")) candidates.push(["blink", A.btnTouchBlink, 4]);
    let bestKind = null;
    let bestEdge = Infinity;
    for (let ci = 0; ci < candidates.length; ci += 1) {
      const kind = candidates[ci][0];
      const b = candidates[ci][1];
      const maxEdge = candidates[ci][2];
      if (!b || b.classList.contains("hidden")) continue;
      const br = b.getBoundingClientRect();
      if (br.width < 1) continue;
      const rad = Math.min(br.width, br.height) * 0.5;
      const d = Math.hypot(clientX - (br.left + br.width * 0.5), clientY - (br.top + br.height * 0.5));
      const edgeDist = d - rad;
      if (edgeDist <= maxEdge && edgeDist < bestEdge) { bestEdge = edgeDist; bestKind = kind; }
    }
    if (!bestKind && relYRatio >= 0.55) return "hit";
    return bestKind;
  }
  function updateTouchStickFrom(t) {
    const sp = A.toStagePoint ? A.toStagePoint(t.clientX, t.clientY) : { x: t.clientX, y: t.clientY };
    const dx = sp.x - A.touchStick.ox;
    const dy = sp.y - A.touchStick.oy;
    const dist = Math.hypot(dx, dy);
    const maxR = 62;
    if (dist < 0.14 * maxR) {
      A.touchStick.mx = 0;
      A.touchStick.my = 0;
    } else {
      const clamped = Math.min(maxR, dist) / maxR;
      A.touchStick.mx = (dx / dist) * clamped;
      A.touchStick.my = (dy / dist) * clamped;
      if (!A.coachState.moved) { A.coachState.moved = true; A.saveCoach(); }
    }
    A.touchStick.cx = sp.x;
    A.touchStick.cy = sp.y;
  }
  A.canvas.addEventListener("touchstart", (e) => {
    A.lastTouchAt = Date.now();
    A.touchSeen = true;
    A.audio.unlock();
    if (A.engine.state.demoMode && A.engine.state.phaseLockMs <= 0) { A.engine.stopDemo(); A.syncPhaseOverlays(); return; }
    if (A.engine.state.phase !== "playing") return;
    e.preventDefault();
    const stageW = A.viewW || A.canvas.clientWidth || 640;
    const stageH = A.viewH || A.canvas.clientHeight || 480;
    for (let i = 0; i < e.changedTouches.length; i += 1) {
      const t = e.changedTouches[i];
      const sp = A.toStagePoint ? A.toStagePoint(t.clientX, t.clientY) : { x: t.clientX, y: t.clientY };
      const lx = sp.x;
      const ly = sp.y;
      if (!A.mapExpanded && lx >= A.lastMinimapRect.x - 8 && lx <= A.lastMinimapRect.x + A.lastMinimapRect.w + 8 && ly >= A.lastMinimapRect.y - 8 && ly <= A.lastMinimapRect.y + A.lastMinimapRect.h + 8) {
        A.mapExpanded = true;
        resetTransientInputs();
        if (A.syncTouchHudAndCoach) A.syncTouchHudAndCoach();
        if (A.syncVoiceBugHud) A.syncVoiceBugHud();
        return;
      }
      if (A.mapExpanded) {
        A.mapExpanded = false;
        if (A.syncTouchHudAndCoach) A.syncTouchHudAndCoach();
        if (A.syncVoiceBugHud) A.syncVoiceBugHud();
        return;
      }
      const isLefty = A.controlConfig.touch.layout === "lefty";
      const inStickZone = isLefty ? lx >= stageW * 0.40 : lx <= stageW * 0.60;
      if (A.touchStick.id === null && inStickZone) {
        A.touchStick.id = t.identifier;
        A.touchStick.ox = lx;
        A.touchStick.oy = ly;
        A.touchStick.cx = lx;
        A.touchStick.cy = ly;
        A.touchStick.mx = 0;
        A.touchStick.my = 0;
        A.touchStick.active = true;
      } else if (A.isTouchUiActive() && !inStickZone) {
        const kind = findNearestTouchAction(t.clientX, t.clientY, ly / Math.max(1, stageH));
        if (kind) {
          A.rightTouchMap[t.identifier] = kind;
          if (kind === "hit") triggerTouchHitStart();
          else if (kind === "jump") triggerTouchJumpStart();
          else if (kind === "blink") triggerTouchBlinkStart();
        }
      }
    }
  }, { passive: false });
  A.canvas.addEventListener("touchmove", (e) => {
    if (A.engine.state.phase !== "playing") return;
    A.lastTouchAt = Date.now();
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i += 1) {
      const t = e.changedTouches[i];
      if (A.touchStick.id !== null && t.identifier === A.touchStick.id) {
        updateTouchStickFrom(t);
      }
    }
  }, { passive: false });
  function endTouchStick(e) {
    A.lastTouchAt = Date.now();
    for (let i = 0; i < e.changedTouches.length; i += 1) {
      const t = e.changedTouches[i];
      if (A.touchStick.id !== null && t.identifier === A.touchStick.id) {
        A.touchStick.id = null;
        A.touchStick.active = false;
        A.touchStick.mx = 0;
        A.touchStick.my = 0;
      }
      const mapped = A.rightTouchMap[t.identifier];
      if (mapped) {
        delete A.rightTouchMap[t.identifier];
        if (mapped === "hit") triggerTouchHitEnd();
        else if (mapped === "jump") triggerTouchJumpEnd();
        else if (mapped === "blink") triggerTouchBlinkEnd();
      }
    }
  }
  A.canvas.addEventListener("touchend", endTouchStick, { passive: false });
  A.canvas.addEventListener("touchcancel", endTouchStick, { passive: false });

    A.resetTransientInputs = resetTransientInputs;
    A.triggerTouchBlinkStart = triggerTouchBlinkStart;
    A.triggerTouchBlinkEnd = triggerTouchBlinkEnd;
    A.triggerTouchHitStart = triggerTouchHitStart;
    A.triggerTouchHitEnd = triggerTouchHitEnd;
    A.triggerTouchJumpStart = triggerTouchJumpStart;
    A.triggerTouchJumpEnd = triggerTouchJumpEnd;
    A.findNearestTouchAction = findNearestTouchAction;
    A.updateTouchStickFrom = updateTouchStickFrom;
    A.endTouchStick = endTouchStick;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
