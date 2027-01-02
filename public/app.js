(function () {
  "use strict";
  const content = window.ArenaForgeContent;
  const sprites = window.ArenaForgeSprites.createSpriteAtlas();
  const audio = window.ArenaForgeAudio.createAudioEngine();
  const adMod = window.BlinkAdManager;
  const el = window.PocketUI.el;
  const {
    HEROES, SIDEARMS, FIXED_DT,
  } = content;
  const STORY_CUTSCENE_ORDER = Array.isArray(content.STORY_CUTSCENE_ORDER) && content.STORY_CUTSCENE_ORDER.length > 0
    ? content.STORY_CUTSCENE_ORDER
    : [0, 5, 6, 1, 7, 8, 2, 9, 10, 3, 4];

  const A = {
    content,
    sprites,
    audio,
    adMod,
    el,
    STORY_CUTSCENE_ORDER,
    AUTO_DEMO_IDLE_SEC: 60,
  };
  window.__BLINK_APP_CTX__ = A;

  const BC = window.BlinkClient;
  BC.attachDomRefs(A);
  if (BC.attachDevMode) BC.attachDevMode(A);
  A.ctx = A.canvas.getContext("2d");

  BC.attachProfileStorage(A);
  BC.attachBookReader(A);
  BC.attachLayoutPrimitives(A);
  BC.attachControlsConfig(A);
  BC.attachHeroWeaponVfx(A);
  BC.attachHeroRigRenderer(A);
  BC.attachUiRpgModals(A);
  BC.attachUiGraph(A);
  BC.attachUiStory(A);
  if (BC.attachUiCodex) BC.attachUiCodex(A);
  BC.attachUiMenus(A);
  BC.attachWorldAtmosphere(A);
  if (BC.attachWorldFloorCraft) BC.attachWorldFloorCraft(A);
  if (BC.attachWorldBookProps) BC.attachWorldBookProps(A);
  BC.attachRig25d(A);
  A.STANDARD_CEL_IDS = [
    "hero-marcy", "hero-arthur", "hero-lexi", "hero-miller",
    "fx-slash-arc", "fx-blink-burst",
    "enemy-swarmer", "enemy-brute", "enemy-charger", "enemy-sniper",
    "enemy-sky-striker", "enemy-dive-hawk", "enemy-elite", "enemy-orbiter",
  ];
  A.castRegistry = null;
  if (window.PocketCelPlayer && window.PocketCelPlayer.createCelPlayer) {
    A.celPlayer = window.PocketCelPlayer.createCelPlayer({ baseUrl: "./assets/cel-sheets" });
    for (let ci = 0; ci < A.STANDARD_CEL_IDS.length; ci += 1) {
      A.celPlayer.requestSheet(A.STANDARD_CEL_IDS[ci]);
    }
    if (typeof fetch === "function") {
      fetch("./assets/cel-sheets/cast-registry.json")
        .then((r) => (r && r.ok ? r.json() : null))
        .then((reg) => {
          if (!reg || !reg.entries || typeof reg.entries !== "object") return;
          A.castRegistry = reg;
          for (const [celId, entry] of Object.entries(reg.entries)) {
            if (entry && Array.isArray(entry.targets) && (entry.targets.includes("blink-the-end") || entry.targets.includes("blink-breaker")) && A.celPlayer && A.celPlayer.requestSheet) {
              A.celPlayer.requestSheet(celId);
            }
          }
        })
        .catch(() => {});
    }
  }
  if (BC.attachAbSatNoonRenderer) BC.attachAbSatNoonRenderer(A);
  if (BC.attachAbRoomBuilder) BC.attachAbRoomBuilder(A);
  if (BC.attachAbSandboxController) BC.attachAbSandboxController(A);
  if (BC.attachAbAnimVault) BC.attachAbAnimVault(A);
  if (BC.attachAbHd2dLighting) BC.attachAbHd2dLighting(A);
  if (window.BlinkSpriteLighting && window.BlinkSpriteLighting.attachAbSpriteLighting) window.BlinkSpriteLighting.attachAbSpriteLighting(A);
  if (BC.attachAbTestCell) BC.attachAbTestCell(A);
  if (BC.attachAbVisionRoom) BC.attachAbVisionRoom(A);
  if (BC.attachB2eCampaignVision) BC.attachB2eCampaignVision(A);
  if (BC.attachAbP2pCoop) BC.attachAbP2pCoop(A);
  if (BC.attachGearVisuals) BC.attachGearVisuals(A);
  if (BC.attachWorldDoorways) BC.attachWorldDoorways(A);
  BC.attachWorldRendererBg(A);
  BC.attachWorldRendererPlatforms(A);
  if (BC.attachWorldGroundLoot) BC.attachWorldGroundLoot(A);
  BC.attachWorldRendererEntities(A);
  if (BC.attachVoiceBarkPlayer) BC.attachVoiceBarkPlayer(A);
  if (A.engine && A.engine.setBarkVoiceHook && A.voiceBarkPlayer) {
    A.engine.setBarkVoiceHook((heroId, vigKey) => A.voiceBarkPlayer.playBark(heroId, vigKey));
  }
  if (BC.attachWorldTutorialCoach) BC.attachWorldTutorialCoach(A);
  BC.attachHudTop(A);
  BC.attachHudMap(A);
  BC.attachInputNav(A);
  BC.attachInputGamepad(A);
  BC.attachInputEvents(A);
  BC.attachUiBindings(A);
  BC.attachTitleSubmenus(A);
  BC.attachWaymarkAuth(A);
  if (BC.attachB2eUiBridge) BC.attachB2eUiBridge(A);
  BC.attachVoiceFeedback(A);
  if (BC.attachUiProfiler) BC.attachUiProfiler(A);
  A.simClock = (window.B2eSimClock && typeof window.B2eSimClock.createFixedClock === "function")
    ? window.B2eSimClock.createFixedClock({ fixedDt: FIXED_DT, maxFrameDt: 0.05, maxSubSteps: 2 })
    : null;
  A._postDisabled = Boolean(window.location && /[?&]post=off\b/i.test(String(window.location.search || "")));
  A.postProcess = (window.B2ePostProcess && typeof window.B2ePostProcess.createPostProcessor === "function")
    ? window.B2ePostProcess.createPostProcessor({ disableWebGL: true })
    : null;
  A.decalBuffer = (window.B2eDecalBuffer && typeof window.B2eDecalBuffer.createDecalBuffer === "function")
    ? window.B2eDecalBuffer.createDecalBuffer()
    : null;
  A.stampBattleDecal = function stampBattleDecal(kind, x, y, decalOpts) {
    if (!A.decalBuffer || !A.engine || !A.engine.state) return null;
    const s = A.engine.state;
    const rmKey = (s.floorNum || 0) + ":" + (s.roomZ || 0) + ":" + (s.roomX || 0) + ":" + (s.roomY || 0);
    return A.decalBuffer.stamp(rmKey, Object.assign({ kind: kind || "impact", x: Number(x) || 960, y: Number(y) || 540 }, decalOpts || {}));
  };
  A.seedRoomAmbientDecals = function seedRoomAmbientDecals(rm, gs) {
    if (!A.decalBuffer || !rm || !gs) return 0;
    const rmKey = (gs.floorNum || 0) + ":" + (gs.roomZ || 0) + ":" + (gs.roomX || 0) + ":" + (gs.roomY || 0);
    if (A.decalBuffer.getRoomDecals(rmKey).length > 0) return 0;
    const fl = gs.floorNum || 0, arch = String(rm.archetype || rm.biome || "").toLowerCase();
    const isCryo = fl === 4 || fl === 9 || /cryo|frost/.test(arch);
    const isFoundry = fl === 3 || fl === 8 || /foundry|boiler/.test(arch);
    if (isCryo || isFoundry) {
      const wb = (rm.visionMap && rm.visionMap.walkBounds) || { minX: 280, maxX: 1640, minY: 280, maxY: 820 };
      const cx = (wb.minX + wb.maxX) * 0.5, cy = (wb.minY + wb.maxY) * 0.5;
      A.decalBuffer.stamp(rmKey, { kind: isCryo ? "frost" : "oil", x: cx + (isCryo ? -180 : 160), y: cy + 60, radius: 30, alpha: isCryo ? 0.20 : 0.26, angle: 0 });
    }
    const crates = Array.isArray(gs.crates) ? gs.crates : [];
    for (let ci = 0; ci < crates.length && ci < 2; ci += 1) {
      if (crates[ci] && crates[ci].kind === content.CRATE_TNT) A.decalBuffer.stamp(rmKey, { kind: "oil", x: crates[ci].x, y: crates[ci].y + 10, radius: 28, alpha: 0.28, angle: 0 });
    }
    return A.decalBuffer.getRoomDecals(rmKey).length;
  };
  A.telemetryClip = (window.B2eTelemetryClip && typeof window.B2eTelemetryClip.createTelemetryClip === "function")
    ? window.B2eTelemetryClip.createTelemetryClip({ maxFrames: 60, fps: 10 })
    : null;
  A._lastTelemetryFlushMs = 0;
  A._barkRunTag = "";
  A._barkSeenKeys = {};
  A._barkChemCount = 0;
  A._barkLowHpFloor = -1;
  A._barkFloorClearNum = -1;
  if (A.engine && A.engine.setV14Hooks) {
    const getRmKey = () => {
      const s = A.engine.state || {};
      return (s.floorNum || 0) + ":" + (s.roomZ || 0) + ":" + (s.roomX || 0) + ":" + (s.roomY || 0);
    };
    A.engine.setV14Hooks({
      querySurfaceAt: (x, y) => (A.decalBuffer && A.decalBuffer.querySurfaceAt ? A.decalBuffer.querySurfaceAt(getRmKey(), x, y, 20) : null),
      onDecal: A.stampBattleDecal,
      onChemistryReaction: (rx, target) => {
        const s = A.engine.state || {};
        const rmKey = getRmKey();
        if (A.decalBuffer && target) A.decalBuffer.stamp(rmKey, { kind: rx.decalKind || "scorch", x: target.x, y: target.y, radius: 42 });
        if (A.postProcess && A.postProcess.pulseChroma) A.postProcess.pulseChroma(0.65, 0.22);
        if (A.audio && A.audio.duckForCue) A.audio.duckForCue("resonance", 320);
        else if (A.audio && A.audio.duckForPriorityCue) A.audio.duckForPriorityCue("resonance", 320);
        A._barkChemCount = (A._barkChemCount || 0) + 1;
        if (A.voiceBarkPlayer && A.voiceBarkPlayer.triggerReactiveBark && (A._barkChemCount % 3 === 1 || rx.id === "PLASMA_DETONATION" || rx.id === "DOMINO_CRUSH")) {
          A.voiceBarkPlayer.triggerReactiveBark({
            trigger: "chemistry_streak", chemistryId: rx.id,
            heroId: (HEROES[s.heroIdx] && HEROES[s.heroIdx].id) || "marcy", floorNum: s.floorNum || 1,
          });
        }
        if (A.telemetryClip && target) {
          A.telemetryClip.recordEvent({
            type: "chemistry", roomId: rmKey, floorNum: s.floorNum || 0,
            nx: Math.max(0.02, Math.min(0.98, (target.x || 960) / 1920)),
            ny: Math.max(0.02, Math.min(0.98, (target.y || 540) / 1080)),
            heroId: (HEROES[s.heroIdx] && HEROES[s.heroIdx].id) || "marcy",
            meta: { id: rx.id },
          });
        }
      },
      onEvolutionUnlock: (ev) => {
        const s = A.engine.state || {};
        const heroId = (HEROES[s.heroIdx] && HEROES[s.heroIdx].id) || "marcy";
        if (A.engine.pushRewardToast) A.engine.pushRewardToast("EVOLUTION: " + ev.name, ev.summary, ev.color || "#d4a65a");
        else if (A.engine.setBanner) A.engine.setBanner("EVOLUTION: " + ev.name.toUpperCase(), 2.6);
        if (A.audio && A.audio.duckForCue) A.audio.duckForCue("evolution", 550);
        else if (A.audio && A.audio.duckForPriorityCue) A.audio.duckForPriorityCue("evolution", 550);
        if (A.voiceBarkPlayer && A.voiceBarkPlayer.triggerReactiveBark) {
          A.voiceBarkPlayer.triggerReactiveBark({ trigger: "evolution_unlock", evolutionId: ev.id, heroId, floorNum: s.floorNum || 1 });
        }
        if (A.telemetryClip) {
          A.telemetryClip.recordEvent({
            type: "evolution", roomId: getRmKey(), floorNum: s.floorNum || 0,
            nx: Math.max(0.02, Math.min(0.98, (s.px || 960) / 1920)),
            ny: Math.max(0.02, Math.min(0.98, (s.py || 540) / 1080)),
            heroId, meta: { id: ev.id },
          });
        }
      },
    });
  }
  if (A.devMode && A.devMode.applyDom) A.devMode.applyDom();
  if (window.location && window.location.search) {
    const qsAll = String(window.location.search);
    const spAll = new URLSearchParams(qsAll);
    const coopParsed = (A.abP2pCoop && A.abP2pCoop.parseCoopQuery) ? A.abP2pCoop.parseCoopQuery(qsAll) : null;
    if (coopParsed && A.abP2pCoop) {
      if (coopParsed.visionRoomId && A.abVisionRoom && A.abVisionRoom.setRoom) A.abVisionRoom.setRoom(coopParsed.visionRoomId, true);
      if (A.abTestCell && /[?&]ab=1\b/i.test(qsAll)) {
        A.abTestCell.open({ expId: "vision-hd2d", viewMode: "full", actionA: "playable" });
      }
      A.abP2pCoop.connect({ mode: coopParsed.mode, roomId: coopParsed.roomId, displayName: coopParsed.playerName || undefined });
    } else if (A.devMode && A.devMode.isEnabled && A.devMode.isEnabled()) {
      if (/[?&]vault=1\b/i.test(qsAll) && A.abTestCell && A.abAnimVault) {
        A.abTestCell.open({ deferPreload: true });
        A.abAnimVault.open();
      } else if (/[?&]ab=1\b/i.test(qsAll) && A.abTestCell) {
        const expQ = spAll.get("exp") || "";
        const viewQ = spAll.get("view") || "";
        const roomQ = spAll.get("room") || "";
        if (roomQ && A.abVisionRoom && A.abVisionRoom.setRoom) A.abVisionRoom.setRoom(roomQ, true);
        A.abTestCell.open({ expId: expQ || undefined, viewMode: viewQ || undefined });
        if (expQ === "vision-hd2d" && A.abVisionRoom && A.abVisionRoom.preloadAll) {
          A.abVisionRoom.preloadAll().then(() => { if (A.abVisionRoom) A.abVisionRoom.applyActiveRoomToEngine(); });
        }
      }
    }
  }
  if (A.rig25d && A.rig25d.preloadMotionClips) {
    A.rig25d.preloadMotionClips();
  }

  // Main animation tick (always ticks phaseLockMs so menus & cutscenes stay responsive!)
  A.tick = function tick(now) {
    try {
    let dt = Math.min(0.05, Math.max(0.001, (now - A.lastMs) / 1000));
    A.lastMs = now;
    A.fpsSmoothed = A.fpsSmoothed * 0.92 + (1 / dt) * 0.08;
    if (dt >= 1 / 64 && dt <= 1 / 56) dt = FIXED_DT;
    if (!A.tintsWarmed && A.sprites.isReady()) {
      A.tintsWarmed = true;
      const keysToWarm = ["enemy-swarmer", "enemy-brute", "enemy-charger", "enemy-sniper", "enemy-elite", "boss-mr-data"];
      for (let hi = 0; hi < HEROES.length; hi += 1) keysToWarm.push(HEROES[hi].spriteKey);
      A.sprites.queueTintWarmup(keysToWarm, "#ef4444");
    }
    A.sprites.pumpTintWarmup();
    if (A.engine.state.phaseLockMs > 0) {
      A.engine.state.phaseLockMs = Math.max(0, A.engine.state.phaseLockMs - dt * 1000);
    }
    const gp = A.pollGamepad(now);
    if (A.rebindState.active && A.rebindState.mode === "pad" && A.engine.state.phase === "controls") {
      for (let bi = 0; bi < 12; bi += 1) {
        if (gp.rawEdges[bi]) {
          A.bindPadButton(A.rebindState.action, bi, A.rebindState.slot);
          return;
        }
      }
    }
    if (Math.hypot(gp.mx, gp.my) > 0.18 || gp.anyStickActive || gp.navDir || gp.lrDir) {
      A.mouse.active = false;
    }
    const isPlayingNow = A.engine.state.phase === "playing";
    const inMenuNow = !isPlayingNow || Boolean(A.b2eMenu && A.b2eMenu.getState && A.b2eMenu.getState().open) || Boolean(A.bookState && A.bookState.open) || Boolean(A.feedbackState && A.feedbackState.open);
    let mx = (A.isKbActionDown("right", A.keys) || (!A.kbBoundToAction("arrowright") && A.keys.has("arrowright")) ? 1 : 0) - (A.isKbActionDown("left", A.keys) || (!A.kbBoundToAction("arrowleft") && A.keys.has("arrowleft")) ? 1 : 0);
    let my = (A.isKbActionDown("down", A.keys) || (!A.kbBoundToAction("arrowdown") && A.keys.has("arrowdown")) ? 1 : 0) - (A.isKbActionDown("up", A.keys) || (!A.kbBoundToAction("arrowup") && A.keys.has("arrowup")) ? 1 : 0);
    if (Math.abs(gp.mx) > Math.abs(mx)) mx = gp.mx;
    if (Math.abs(gp.my) > Math.abs(my)) my = gp.my;
    if (A.touchStick.active && Math.hypot(A.touchStick.mx, A.touchStick.my) > Math.hypot(mx, my)) {
      mx = A.touchStick.mx;
      my = A.touchStick.my;
    }
    const padAttackEdge = !inMenuNow ? A.isPadActionEdge("attack", gp.rawEdges) : gp.acceptEdge;
    const padInteractEdge = !inMenuNow ? A.isPadActionEdge("interact", gp.rawEdges) : false;
    const padJumpEdge = !inMenuNow ? A.isPadActionEdge("jump", gp.rawEdges) : gp.backEdge;
    const padJumpHeld = !inMenuNow ? A.isPadActionDown("jump", gp.rawButtons) : gp.anyB;
    const padBlinkHeld = !inMenuNow ? A.isPadActionDown("blink", gp.rawButtons) : (gp.anyLb || gp.anyX);
    const padInvEdge = !inMenuNow ? A.isPadActionEdge("inventory", gp.rawEdges) : gp.invEdge;
    const padPauseEdge = !inMenuNow ? A.isPadActionEdge("pause", gp.rawEdges) : gp.pauseEdge;
    const padGuideEdge = !inMenuNow ? A.isPadActionEdge("guide", gp.rawEdges) : gp.ctrlEdge;
    const blinkHeldNow = A.isKbActionDown("blink", A.keys) || A.keys.has("mouse-blink") || A.touchBlinkHeld || padBlinkHeld;
    const prevBlink = A.engine.state.blinkHeld;
    if (A.engine.state.demoMode && A.engine.state.phaseLockMs <= 0 && (Math.hypot(mx, my) > 0.72 || gp.navDir || gp.lrDir)) {
      A.engine.stopDemo();
      A.syncPhaseOverlays();
    }
    const inputPatch = { moveX: mx, moveY: my, aimX: gp.aimActive ? gp.ax : A.mouse.x, aimY: gp.aimActive ? gp.ay : A.mouse.y, aimActive: gp.aimActive || (A.mouse.active && isPlayingNow), jumpHeld: A.isKbActionDown("jump", A.keys) || A.touchJumpHeld || padJumpHeld, blinkHeld: blinkHeldNow };
    const holdPrompt = A.engine.interactPrompt();
    if (A.touchHitHeld && !A.touchHitConsumedInteract && isPlayingNow && A.engine.state.slashCd <= 0 && (!holdPrompt || holdPrompt.kind === "barrel")) {
      inputPatch.slashReq = true;
    }
    A.engine.setInput(inputPatch);
    const anyPadNav = gp.navDir || gp.lrDir || padAttackEdge || padInteractEdge || padJumpEdge || padInvEdge || padGuideEdge || gp.xEdge || padPauseEdge || gp.lbEdge || gp.rbEdge || (blinkHeldNow && !prevBlink) || (!blinkHeldNow && prevBlink);
    if (anyPadNav) {
      A.audio.unlock();
      A.syncGameMusic();
      A.handleNav(gp.navDir, gp.lrDir, padAttackEdge, padJumpEdge, padInvEdge, padGuideEdge, gp.xEdge, padPauseEdge, blinkHeldNow && !prevBlink, !blinkHeldNow && prevBlink, false, false, false, false, false, gp.lbEdge, gp.rbEdge, padInteractEdge);
    }
    if (A.engine.state.phase === "title" && !A.bookState.open) {
      if (gp.anyStickActive || gp.navDir || gp.lrDir || gp.acceptEdge || gp.backEdge || gp.xEdge || gp.invEdge || gp.lbEdge || gp.rbEdge || gp.pauseEdge || gp.ctrlEdge || A.keys.size > 0) {
        A.resetTitleIdle();
      }
      const prevRem = Math.ceil(A.AUTO_DEMO_IDLE_SEC - (A.engine.state.titleIdleT || 0));
      A.engine.state.titleIdleT = (A.engine.state.titleIdleT || 0) + dt;
      const nextRem = Math.max(0, Math.ceil(A.AUTO_DEMO_IDLE_SEC - A.engine.state.titleIdleT));
      if (A.titleHint && nextRem !== prevRem) {
        const padTag = A.padDirectConnected ? "PAD OK" : "PAD";
        A.titleHint.textContent = padTag + " | D-Pad/Stick: Move | A: Select | L/R: Cycle | Demo " + nextRem + "s";
      }
      if (A.engine.state.titleIdleT >= A.AUTO_DEMO_IDLE_SEC) { A.engine.startDemo(A.engine.state.demoRunIdx); A.syncPhaseOverlays(); }
    }
    const phNow = A.engine.state.phase;
    if (A.b2eUiBridge && A.b2eUiBridge.syncPhase) A.b2eUiBridge.syncPhase(phNow);
    const abActive = Boolean(A.abTestCell && A.abTestCell.active);
    if (abActive) {
      A.abTestCell.step(dt);
      if (A.simClock) A.simClock.reset();
      A.accum = 0;
      A.prevHeroPos = null;
      A.frozenBackdropPhase = "";
    } else if ((phNow === "playing" || A.engine.state.demoMode) && !(A.feedbackState && A.feedbackState.open)) {
      const gs = A.engine.state;
      if (A.b2eCampaignVision && A.b2eCampaignVision.sync) A.b2eCampaignVision.sync(gs);
      const stepRoomKey = gs.floorNum + ":" + gs.roomZ + ":" + gs.roomX + ":" + gs.roomY + ":" + (A.engine.curRoom() ? A.engine.curRoom().type : -1);
      if (A.simClock) {
        const frame = A.simClock.advance(dt, function (stepDt) {
          A.prevHeroPos = { x: gs.px, y: gs.py, z: gs.pz, roomKey: gs.floorNum + ":" + gs.roomZ + ":" + gs.roomX + ":" + gs.roomY };
          A.engine.step(stepDt);
          if (A.abP2pCoop && A.abP2pCoop.step && phNow === "playing" && !gs.demoMode) A.abP2pCoop.step(stepDt);
          if (A.b2eUiBridge && A.b2eUiBridge.stepGameplay && phNow === "playing" && !gs.demoMode) {
            A.b2eUiBridge.stepGameplay(stepDt, gs, A.prevHeroPos, stepRoomKey);
          }
        });
        A.accum = frame.accumulator;
        A.renderLerpT = Math.max(0, Math.min(FIXED_DT, frame.accumulator));
        A.renderLerpAlpha = frame.alpha;
      } else {
        A.accum += dt; let steps = 0;
        while (A.accum >= FIXED_DT && steps < 2) {
          A.prevHeroPos = { x: gs.px, y: gs.py, z: gs.pz, roomKey: gs.floorNum + ":" + gs.roomZ + ":" + gs.roomX + ":" + gs.roomY };
          A.engine.step(FIXED_DT);
          if (A.abP2pCoop && A.abP2pCoop.step && phNow === "playing" && !gs.demoMode) A.abP2pCoop.step(FIXED_DT);
          if (A.b2eUiBridge && A.b2eUiBridge.stepGameplay && phNow === "playing" && !gs.demoMode) {
            A.b2eUiBridge.stepGameplay(FIXED_DT, gs, A.prevHeroPos, stepRoomKey);
          }
          A.accum -= FIXED_DT;
          steps += 1;
        }
        if (steps === 2 && A.accum > FIXED_DT) A.accum = 0;
        A.renderLerpT = Math.max(0, Math.min(FIXED_DT, A.accum));
        A.renderLerpAlpha = Math.max(0, Math.min(1, A.accum / FIXED_DT));
      }
      A.frozenBackdropPhase = "";
    } else {
      if (A.simClock) A.simClock.reset();
      A.accum = 0;
      A.prevHeroPos = null;
      A.renderLerpT = 0;
      A.renderLerpAlpha = 0;
    }
    if (A.engine.state.phase !== A.lastPhase) {
      const nextPh = A.engine.state.phase;
      const gsPh = A.engine.state;
      if (nextPh === "inventory") A.invPreviewAccum = 0.05;
      if (nextPh === "gameover" || nextPh === "victory") {
        const heroMeta = HEROES[gsPh.heroIdx] || {};
        const rmKey = gsPh.floorNum + ":" + (gsPh.roomZ || 0) + ":" + gsPh.roomX + ":" + gsPh.roomY;
        if (A.telemetryClip) {
          A.telemetryClip.recordEvent({
            type: nextPh === "gameover" ? "death" : "boss_kill",
            roomId: rmKey, floorNum: gsPh.floorNum || 0,
            nx: Math.max(0.02, Math.min(0.98, (gsPh.px || 960) / 1920)),
            ny: Math.max(0.02, Math.min(0.98, (gsPh.py || 540) / 1080)),
            heroId: heroMeta.id || "marcy",
          });
          if (nextPh === "victory") {
            window.__B2E_LAST_CLIP__ = A.telemetryClip.exportClutchClip({ reason: "victory", floorNum: gsPh.floorNum });
          }
        }
        if (A.voiceBarkPlayer && A.voiceBarkPlayer.triggerReactiveBark) {
          const rmEnd = A.engine.curRoom ? A.engine.curRoom() : null;
          const bossKillId = (rmEnd && rmEnd.type === A.content.ROOM_BOSS)
            ? (gsPh.floorNum >= 5 ? "steward" : ("boss_f" + String(gsPh.floorNum || 1)))
            : (gsPh.lastKillerId || "");
          A.voiceBarkPlayer.triggerReactiveBark({
            trigger: nextPh === "gameover" ? "death" : "victory",
            heroId: heroMeta.id || "marcy",
            killedBy: nextPh === "gameover" ? bossKillId : "",
            floorNum: gsPh.floorNum || 1,
            isCoop: Boolean(A.abP2pCoop && A.abP2pCoop.getPeerCount && A.abP2pCoop.getPeerCount() > 0),
          });
        }
        if (nextPh === "gameover" && A.decalBuffer) {
          A.decalBuffer.stamp(rmKey, { kind: "impact", x: gsPh.px || 960, y: gsPh.py || 540, radius: 42 });
        }
      }
      A.frozenBackdropPhase = "";
      A.syncPhaseOverlays();
    }
    const curRoomKey = A.engine.state.floorNum + ":" + A.engine.state.roomZ + ":" + A.engine.state.roomX + ":" + A.engine.state.roomY + ":" + (A.engine.curRoom() ? A.engine.curRoom().type : -1);
    if (curRoomKey !== A.lastMusicRoomKey) {
      A.lastMusicRoomKey = curRoomKey;
      if (A.engine.state.phase === "playing") {
        A.syncGameMusic();
        if (A.b2eCampaignVision && A.b2eCampaignVision.sync) A.b2eCampaignVision.sync(A.engine.state);
        if (A.seedRoomAmbientDecals) A.seedRoomAmbientDecals(A.engine.curRoom ? A.engine.curRoom() : null, A.engine.state);
        try { if (A.saveMidRun && A.engine.state.roomCount > 0) A.saveMidRun(); } catch (e) {}
        try {
          if (A.b2eWorldStore && A.b2eWorldStore.saveAutoCheckpoint && A.engine.state.roomCount > 0) {
            const pSave = A.b2eWorldStore.saveAutoCheckpoint("room-transition");
            if (pSave && typeof pSave.catch === "function") pSave.catch(() => {});
          }
        } catch (e) {}
        if (A.voiceBarkPlayer && A.voiceBarkPlayer.triggerReactiveBark && !A.engine.state.demoMode) {
          const gsB = A.engine.state;
          const rmB = A.engine.curRoom ? A.engine.curRoom() : null;
          const heroIdB = (HEROES[gsB.heroIdx] && HEROES[gsB.heroIdx].id) || "marcy";
          const isCoopB = Boolean(A.abP2pCoop && A.abP2pCoop.getPeerCount && A.abP2pCoop.getPeerCount() > 0);
          const runTag = String(gsB.runSeed || 0) + ":" + String(gsB.heroIdx || 0);
          if (runTag !== A._barkRunTag) {
            A._barkRunTag = runTag;
            A._barkSeenKeys = {};
            A._barkChemCount = 0;
            A._barkLowHpFloor = -1;
            A._barkFloorClearNum = -1;
            A.voiceBarkPlayer.triggerReactiveBark({ trigger: "run_start", heroId: heroIdB, floorNum: gsB.floorNum || 1, isCoop: isCoopB });
          } else if (rmB && rmB.type === A.content.ROOM_BOSS && !rmB.cleared && !A._barkSeenKeys["boss:" + gsB.floorNum]) {
            A._barkSeenKeys["boss:" + gsB.floorNum] = true;
            A.voiceBarkPlayer.triggerReactiveBark({ trigger: "boss_intro", heroId: heroIdB, floorNum: gsB.floorNum || 1, isCoop: isCoopB });
          } else if (rmB && rmB.isPrologue && rmB.archetype && !A._barkSeenKeys["lm:" + rmB.archetype]) {
            A._barkSeenKeys["lm:" + rmB.archetype] = true;
            A.voiceBarkPlayer.triggerReactiveBark({ trigger: "landmark", landmarkId: rmB.archetype, heroId: heroIdB, floorNum: 0, isCoop: isCoopB });
          } else if (rmB && !rmB.isPrologue) {
            const bKey = String(rmB.biomeId || rmB.archetype || "").toLowerCase();
            if (bKey && !A._barkSeenKeys["bm:" + bKey]) {
              A._barkSeenKeys["bm:" + bKey] = true;
              A.voiceBarkPlayer.triggerReactiveBark({ trigger: "biome_enter", biomeId: bKey, heroId: heroIdB, floorNum: gsB.floorNum || 1, isCoop: isCoopB });
            }
          }
        }
      }
    }
    const rmAudio = A.engine.curRoom ? A.engine.curRoom() : null;
    const nextAudioMode = (A.engine.state.phase === "playing" && rmAudio && !rmAudio.cleared && A.engine.state.enemies.length > 0)
      ? (rmAudio.type === A.content.ROOM_BOSS ? "boss" : "battle")
      : "idle";
    if (nextAudioMode !== A.lastCombatAudioMode && A.audio && A.audio.setBeatIntensity) {
      A.lastCombatAudioMode = nextAudioMode;
      A.audio.setBeatIntensity(nextAudioMode);
    }
    if (A.engine && A.engine.state) {
      const gsSt = A.engine.state;
      const hpRatioNow = (gsSt.hp || 0) / Math.max(1, gsSt.maxHp || 1);
      const bossEnt = nextAudioMode === "boss" && Array.isArray(gsSt.enemies)
        ? gsSt.enemies.find((en) => en && A.engine.isBossKind && A.engine.isBossKind(en.kind))
        : null;
      const liveBossPhase = bossEnt ? Math.max(1, Number(bossEnt.bossPhase) || 1) : (nextAudioMode === "boss" ? 1 : 0);
      const stemFn = (A.audio && A.audio.setStemMix) ? A.audio.setStemMix : (A.audio && A.audio.updateStemIntensity);
      if (stemFn) {
        stemFn({
          inCombat: nextAudioMode !== "idle",
          threatCount: (gsSt.enemies || []).length,
          combo: gsSt.combo || 0,
          hpRatio: hpRatioNow,
          bossPhase: liveBossPhase,
          biomeId: (rmAudio && (rmAudio.biomeId || rmAudio.archetype)) || "",
        });
      }
      if (gsSt.phase === "playing" && !gsSt.demoMode && A.voiceBarkPlayer && A.voiceBarkPlayer.triggerReactiveBark) {
        const heroIdL = (HEROES[gsSt.heroIdx] && HEROES[gsSt.heroIdx].id) || "marcy";
        if (nextAudioMode !== "idle" && hpRatioNow > 0 && hpRatioNow <= 0.28 && A._barkLowHpFloor !== gsSt.floorNum) {
          A._barkLowHpFloor = gsSt.floorNum;
          A.voiceBarkPlayer.triggerReactiveBark({ trigger: "low_hp", heroId: heroIdL, floorNum: gsSt.floorNum || 1 });
        }
        if (gsSt.bossDefeatedFloor && A._barkFloorClearNum !== gsSt.floorNum) {
          A._barkFloorClearNum = gsSt.floorNum;
          A.voiceBarkPlayer.triggerReactiveBark({ trigger: "floor_clear", heroId: heroIdL, floorNum: gsSt.floorNum || 1 });
        }
      }
    }
    if (A.postProcess && A.postProcess.step) A.postProcess.step(dt);
    if (A.telemetryClip && A.engine && A.engine.state && A.engine.state.phase === "playing") {
      A.telemetryClip.captureFrame(A.canvas, now);
      if (now - (A._lastTelemetryFlushMs || 0) > 15000 && typeof fetch === "function") {
        const batch = A.telemetryClip.drainFlushBatch();
        if (batch.length > 0) {
          A._lastTelemetryFlushMs = now;
          fetch("./api/telemetry", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ events: batch }) }).catch(() => {});
        }
      }
    }
    if (A.engine.state.phase === "inventory") {
      A.invPreviewAccum += dt;
      if (A.invPreviewAccum >= 1 / 61) { // ~display-rate paperdoll (was 20fps = visible stutter when enlarged)
        A.invPreviewAccum = 0;
        A.renderInvPreview();
      }
    }
    A.syncRewardToastsDom();
    if (A.profiler && A.profiler.onTick) A.profiler.onTick(dt);
    if (A.syncGroundLootUi) A.syncGroundLootUi();
    A.syncTouchHudAndCoach();
    const phDraw = A.engine.state.phase;
    const isActiveWorld = phDraw === "playing" || A.engine.state.demoMode || abActive;
    const runRender = () => {
      try {
        if (A.b2eCampaignVision && A.b2eCampaignVision.sync && A.engine && A.engine.state) {
          A.b2eCampaignVision.sync(A.engine.state);
        }
        A.renderCanvas();
      } catch (e) {
        if (!Array.isArray(window.__BB_RENDER_ERRORS__)) window.__BB_RENDER_ERRORS__ = [];
        if (window.__BB_RENDER_ERRORS__.length < 5) console.error("[BB-RENDER]", e);
        window.__BB_RENDER_ERRORS__.push(String((e && e.message) || e));
      }
    };
    if (isActiveWorld) runRender();
    else if (A.frozenBackdropPhase !== phDraw) { A.frozenBackdropPhase = phDraw; runRender(); }
    } catch (e) {
      if (!Array.isArray(window.__BB_RENDER_ERRORS__)) window.__BB_RENDER_ERRORS__ = [];
      if (window.__BB_RENDER_ERRORS__.length < 10) console.error("[BB-TICK]", e);
      window.__BB_RENDER_ERRORS__.push(String((e && e.stack) || (e && e.message) || e));
    } finally {
      window.requestAnimationFrame(A.tick);
    }
  };

  window.__BB_RENDER_ERRORS__ = [];
  window.__BB_RENDER_COUNT__ = 0;
  A.resize();
  A.bindMenuHoverSync();
  (function bindCreditsModal() {
    const openBtn = document.getElementById("btnOpenCredits");
    const closeBtn = document.getElementById("btnCreditsClose");
    const overlay = document.getElementById("creditsOverlay");
    const listEl = document.getElementById("creditsList");
    if (!openBtn || !overlay || !listEl) return;
    let loaded = false;
    const renderCredits = (data) => {
      A.clearEl(listEl);
      const items = (data && Array.isArray(data.attributions)) ? data.attributions : [];
      if (!items.length) {
        listEl.appendChild(A.el("p", { className: "bb-credits-intro", textContent: "No attribution records found." }));
        return;
      }
      for (let i = 0; i < items.length; i += 1) {
        const it = items[i];
        const card = A.el("div", { className: "bb-credit-item" });
        card.appendChild(A.el("div", { className: "bb-credit-name", textContent: (it.name || "Asset") + " — " + (it.license || "") }));
        card.appendChild(A.el("div", { className: "bb-credit-meta", textContent: (it.author || "") + (it.usage ? " • " + it.usage : "") }));
        if (it.url && /^https?:\/\//i.test(it.url)) {
          card.appendChild(A.el("a", { className: "bb-credit-url", href: it.url, target: "_blank", rel: "noopener noreferrer", textContent: it.url }));
        }
        listEl.appendChild(card);
      }
    };
    openBtn.addEventListener("click", () => {
      overlay.classList.remove("hidden");
      if (loaded) return;
      loaded = true;
      fetch("./credits.json")
        .then((r) => (r && r.ok ? r.json() : null))
        .then(renderCredits)
        .catch(() => renderCredits(null));
    });
    if (closeBtn) closeBtn.addEventListener("click", () => overlay.classList.add("hidden"));
    overlay.addEventListener("click", (ev) => {
      if (ev.target === overlay) overlay.classList.add("hidden");
    });
  })();
  A.loadControlConfig();
  A.applyTouchControlConfig();
  A.renderControlsList();
  A.loadProgression();
  A.loadSavedDecks();
  A.loadLoreFromServer();
  A.syncPhaseOverlays();
  if (A.waymark && typeof A.waymark.init === "function") A.waymark.init();
  window.__AF_DEBUG__ = {
    engine: A.engine,
    director: A.engine.director,
    audio: A.audio,
    setPaperRim: (on) => { A.paperRimEnabled = Boolean(on); A.syncPausePaperRimLabel(); },
    openShop: () => { A.engine.openShop(); A.syncPhaseOverlays(); },
    openForge: () => { A.engine.state.forgeSel = 0; A.engine.setPhase("forge"); A.syncPhaseOverlays(); },
    openInventory: () => { A.engine.state.invSel = 0; A.engine.setPhase("inventory"); A.syncPhaseOverlays(); },
    openTech: () => { A.engine.setPhase("upgrade"); A.syncPhaseOverlays(); },
    openDeck: () => { A.engine.setPhase("deck"); A.syncPhaseOverlays(); },
    openLore: () => { A.engine.setPhase("lore"); A.syncPhaseOverlays(); },
    openBook: () => { A.openBookOverlay(); },
    closeBook: () => { A.closeBookOverlay(); },
    openFeedback: () => { if (A.openFeedbackModal) A.openFeedbackModal(); },
    closeFeedback: () => { if (A.closeFeedbackModal) A.closeFeedbackModal(); },
    openCodex: () => { A.engine.setPhase("codex"); A.syncPhaseOverlays(); },
    devMode: A.devMode,
    toggleVoiceMic: () => (A.toggleVoiceBugMic ? A.toggleVoiceBugMic() : false),
    waymark: A.waymark,
    startLoreReel: () => { A.engine.startCutsceneReel(0, true); A.syncPhaseOverlays(); },
    openCutscene: (id = 0) => { A.engine.startCutscene(id, "title", false); A.syncPhaseOverlays(); },
    openGraph: () => { A.engine.setPhase("graph"); A.syncPhaseOverlays(); },
    openControls: () => { A.engine.setPhase("controls"); A.syncPhaseOverlays(); },
    startRun: (opts) => { A.engine.startRun(opts || {}); A.syncPhaseOverlays(); },
    startDemo: (idx) => { A.engine.startDemo(idx || 0); A.syncPhaseOverlays(); },
    stopDemo: () => { A.engine.stopDemo(); A.syncPhaseOverlays(); },
    openProfiler: () => { if (A.openProfilerModal) A.openProfilerModal(); },
    closeProfiler: () => { if (A.closeProfilerModal) A.closeProfilerModal(); },
    profiler: A.profiler,
    openTestCell: (opts) => (A.abTestCell ? A.abTestCell.open(opts) : false),
    closeTestCell: () => (A.abTestCell ? A.abTestCell.close() : false),
    abTestCell: A.abTestCell,
    celPlayer: A.celPlayer,
    simClock: A.simClock,
    b2eTutorial: A.b2eTutorial,
    b2eMenu: A.b2eMenu,
    b2eWorldStore: A.b2eWorldStore,
    b2eCampaignVision: A.b2eCampaignVision,
    abP2pCoop: A.abP2pCoop,
    openB2eMenu: A.openB2eMenu,
    closeB2eMenu: A.closeB2eMenu,
    startInteractiveTutorial: A.startInteractiveTutorial,
    getControlConfig: () => JSON.parse(JSON.stringify(A.controlConfig)),
  };
  window.__BLINK_APP__ = window.__AF_DEBUG__;
  if (new URLSearchParams(window.location.search).get("testCell") === "1" && A.abTestCell) {
    A.abTestCell.open();
  } else if (new URLSearchParams(window.location.search).get("demo") === "1") {
    A.engine.startDemo(0);
    A.syncPhaseOverlays();
  }
  window.requestAnimationFrame(A.tick);
})();
