(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachUiBindings = function attachUiBindings(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  // Mobile Touch Right-Thumb Action Buttons
  if (A.btnTouchBlink) {
    const startBlink = (e) => { e.preventDefault(); e.stopPropagation(); A.lastTouchAt = Date.now(); A.touchSeen = true; A.audio.unlock(); A.triggerTouchBlinkStart(); };
    const endBlink = (e) => { e.preventDefault(); e.stopPropagation(); A.lastTouchAt = Date.now(); A.triggerTouchBlinkEnd(); };
    A.btnTouchBlink.addEventListener("touchstart", startBlink, { passive: false });
    A.btnTouchBlink.addEventListener("touchend", endBlink, { passive: false });
    A.btnTouchBlink.addEventListener("touchcancel", endBlink, { passive: false });
  }
  if (A.btnTouchHit) {
    const startHit = (e) => { e.preventDefault(); e.stopPropagation(); A.lastTouchAt = Date.now(); A.touchSeen = true; A.audio.unlock(); A.triggerTouchHitStart(); };
    const clrHit = (e) => { e.preventDefault(); e.stopPropagation(); A.lastTouchAt = Date.now(); A.triggerTouchHitEnd(); };
    A.btnTouchHit.addEventListener("touchstart", startHit, { passive: false });
    A.btnTouchHit.addEventListener("touchend", clrHit, { passive: false });
    A.btnTouchHit.addEventListener("touchcancel", clrHit, { passive: false });
  }
  if (A.btnTouchJump) {
    const startJump = (e) => { e.preventDefault(); e.stopPropagation(); A.lastTouchAt = Date.now(); A.touchSeen = true; A.audio.unlock(); A.triggerTouchJumpStart(); };
    const clrJump = (e) => { e.preventDefault(); e.stopPropagation(); A.lastTouchAt = Date.now(); A.triggerTouchJumpEnd(); };
    A.btnTouchJump.addEventListener("touchstart", startJump, { passive: false });
    A.btnTouchJump.addEventListener("touchend", clrJump, { passive: false });
    A.btnTouchJump.addEventListener("touchcancel", clrJump, { passive: false });
  }

  // Mobile Top Quick-Bar Actions
  if (A.btnMobPause) A.btnMobPause.addEventListener("click", () => { A.audio.unlock(); A.engine.state.menuSel = 0; A.engine.setPhase("pause"); A.syncPhaseOverlays(); });
  if (A.btnMobTech) A.btnMobTech.addEventListener("click", () => { A.audio.unlock(); A.tryOpenTech(); });
  if (A.btnMobInv) A.btnMobInv.addEventListener("click", () => { A.audio.unlock(); A.engine.state.invSel = 0; A.engine.setPhase("inventory"); A.syncPhaseOverlays(); });
  if (A.btnMobDeck) A.btnMobDeck.addEventListener("click", () => { A.audio.unlock(); A.tryOpenDeck(); });
  if (A.btnMobGuide) A.btnMobGuide.addEventListener("click", () => { A.audio.unlock(); A.activeGuideTab = A.isTouchUiActive() ? "touch" : A.activeGuideTab; A.engine.setPhase("controls"); A.syncPhaseOverlays(); });
  const btnMobFlask = document.getElementById("btnMobFlask");
  if (btnMobFlask) btnMobFlask.addEventListener("click", () => { A.audio.unlock(); if (A.engine.useFieldFlask) A.engine.useFieldFlask(false); });

  // Guide Input Tabs & Tech Respec & Pause Touch Toggle
  if (A.btnGuideTabTouch) A.btnGuideTabTouch.addEventListener("click", () => { A.rebindState = { active: false, mode: null, action: null }; A.uiFocus.ctrlSel = 0; A.activeGuideTab = "touch"; A.renderControlsList(); });
  if (A.btnGuideTabPad) A.btnGuideTabPad.addEventListener("click", () => { A.rebindState = { active: false, mode: null, action: null }; A.uiFocus.ctrlSel = 0; A.activeGuideTab = "pad"; A.renderControlsList(); });
  if (A.btnGuideTabKb) A.btnGuideTabKb.addEventListener("click", () => { A.rebindState = { active: false, mode: null, action: null }; A.uiFocus.ctrlSel = 0; A.activeGuideTab = "kb"; A.renderControlsList(); });
  if (A.btnTechRespec) A.btnTechRespec.addEventListener("click", () => { A.audio.unlock(); A.engine.respecTechs(); A.syncTechDom(); });
  if (A.btnPauseMusic) A.btnPauseMusic.addEventListener("click", () => {
    A.audio.unlock();
    if (A.audio.cycleMusicLevel) A.audio.cycleMusicLevel();
    A.syncPauseMusicLabel();
    A.syncGameMusic();
  });
  if (A.btnPauseTouch) A.btnPauseTouch.addEventListener("click", () => {
    A.audio.unlock();
    A.cycleTouchModePref();
  });
  if (A.btnPauseTips) A.btnPauseTips.addEventListener("click", () => {
    A.audio.unlock();
    if (A.cycleCoachTipsMode) A.cycleCoachTipsMode();
  });
  if (A.btnCoachToggle) {
    const stopCoachEv = (e) => { if (e && e.stopPropagation) e.stopPropagation(); };
    A.btnCoachToggle.addEventListener("touchstart", stopCoachEv, { passive: true });
    A.btnCoachToggle.addEventListener("pointerdown", stopCoachEv);
    A.btnCoachToggle.addEventListener("click", (e) => {
      stopCoachEv(e);
      A.audio.unlock();
      if (A.setCoachTipsMode) A.setCoachTipsMode(A.coachTipsMode === "bubble" ? "on" : "bubble");
    });
  }
  if (A.btnCoachOff) {
    const stopOffEv = (e) => { if (e && e.stopPropagation) e.stopPropagation(); };
    A.btnCoachOff.addEventListener("touchstart", stopOffEv, { passive: true });
    A.btnCoachOff.addEventListener("pointerdown", stopOffEv);
    A.btnCoachOff.addEventListener("click", (e) => {
      stopOffEv(e);
      A.audio.unlock();
      if (A.setCoachTipsMode) A.setCoachTipsMode("off");
    });
  }
  if (A.btnPauseOrient) A.btnPauseOrient.addEventListener("click", () => {
    A.audio.unlock();
    if (A.cycleOrientationPref) A.cycleOrientationPref();
  });
  if (A.btnPauseAds) A.btnPauseAds.addEventListener("click", () => {
    A.audio.unlock();
    A.adManager.setEnabled(!A.adManager.isEnabled());
    A.syncPauseAdsLabel();
    const ph = A.engine.state.phase;
    A.adManager.syncBanner(A.adBannerSlot, ph === "title" || ph === "gameover" || ph === "victory");
    if (A.syncTitleSettingsLabels) A.syncTitleSettingsLabels();
  });

  A.btnStartRun.addEventListener("click", () => {
    A.audio.unlock();
    if (A.engine.isHeroUnlocked && !A.engine.isHeroUnlocked(A.engine.state.heroIdx)) {
      if (A.audio && A.audio.play) A.audio.play("hurt");
      const lb = document.getElementById("titleHeroLockBadge");
      if (lb) { lb.classList.remove("bb-lock-pulse"); void lb.offsetWidth; lb.classList.add("bb-lock-pulse"); }
      A.engine.state.heroIdx = 0; A.syncTitleDom();
      A.engine.setBanner("UNLOCK IN STORY — SWITCHED TO MARCY", 2.4);
      return;
    }
    A.engine.startRun({ instantBoss: false }); A.syncPhaseOverlays();
  });
  if (A.btnCycleMode) A.btnCycleMode.addEventListener("click", () => { A.audio.unlock(); A.engine.setDeckMode(A.engine.state.deckMode === "season" ? "eternal" : "season"); A.syncTitleDom(); });
  if (A.btnToggleWeeklyReset) A.btnToggleWeeklyReset.addEventListener("click", () => {
    A.audio.unlock();
    const cur = A.engine.getProgression();
    A.engine.setWeeklyResetUnlocks(cur.weeklyResetUnlocks === false);
    A.syncTitleDom();
  });
  if (A.btnPlayerProfile) A.btnPlayerProfile.addEventListener("click", () => {
    A.audio.unlock();
    const raw = window.prompt(
      "Set player display name, or paste a friend's/saved player code (e.g. p_...) to switch profiles:\nCurrent Save ID: " + A.browserPlayerId,
      A.browserPlayerName
    );
    if (raw === null) return;
    const val = raw.trim();
    if (!val) return;
    if (/^p_[a-z0-9_-]{4,40}$/i.test(val)) {
      A.browserPlayerId = val.toLowerCase();
      A.writeBrowserCookie(A.PLAYER_COOKIE_NAME, A.browserPlayerId);
      try { window.localStorage.setItem(A.PLAYER_ID_STORAGE_KEY, A.browserPlayerId); } catch (e) {}
      A.loadProgression();
      A.loadSavedDecks();
      A.syncTitleDom();
      return;
    }
    A.browserPlayerName = val.slice(0, 24);
    try { window.localStorage.setItem(A.PLAYER_NAME_STORAGE_KEY, A.browserPlayerName); } catch (e) {}
    A.syncPlayerProfileButton();
    A.apiFetch("./api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerName: A.browserPlayerName }),
    }).catch(() => {});
  });
  A.btnStartBoss.addEventListener("click", () => { A.audio.unlock(); A.engine.startRun({ instantBoss: true }); A.syncPhaseOverlays(); });
  A.btnStartDemo.addEventListener("click", () => { A.audio.unlock(); A.engine.startDemo(A.engine.state.demoRunIdx); A.syncPhaseOverlays(); });
  A.btnTitleDeck.addEventListener("click", () => { A.audio.unlock(); A.tryOpenDeck(); });
  if (A.btnTitleCtrl) A.btnTitleCtrl.addEventListener("click", () => {
    A.audio.unlock();
    A.activeGuideTab = A.isTouchUiActive() ? "touch" : (A.padDirectConnected ? "pad" : "kb");
    A.engine.setPhase("controls");
    A.syncPhaseOverlays();
  });
  if (A.btnTitleResetWeek) A.btnTitleResetWeek.addEventListener("click", () => {
    A.audio.unlock();
    A.engine.resetSeasonLoopNow();
    A.engine.setDeckMode("season");
    A.syncTitleDom();
    A.btnTitleResetWeek.textContent = "WEEK RESET! ✓";
    setTimeout(() => {
      if (A.btnTitleResetWeek) A.btnTitleResetWeek.textContent = "RESET WEEK";
    }, 1600);
  });
  A.btnTitleLore.addEventListener("click", () => { A.audio.unlock(); A.engine.setPhase("lore"); A.syncPhaseOverlays(); });
  if (A.btnTitleBook) A.btnTitleBook.addEventListener("click", () => A.openBookOverlay());
  if (A.btnLoreReadBook) A.btnLoreReadBook.addEventListener("click", () => A.openBookOverlay());
  if (A.btnBookClose) A.btnBookClose.addEventListener("click", () => A.closeBookOverlay());
  if (A.btnBookFontDown) A.btnBookFontDown.addEventListener("click", () => { A.bookState.fontIdx = Math.max(0, A.bookState.fontIdx - 1); A.saveBookBookmark(); A.applyBookFontSize(); });
  if (A.btnBookFontUp) A.btnBookFontUp.addEventListener("click", () => { A.bookState.fontIdx = Math.min(2, A.bookState.fontIdx + 1); A.saveBookBookmark(); A.applyBookFontSize(); });
  if (A.btnBookTabChapters) A.btnBookTabChapters.addEventListener("click", () => { A.bookState.mobileTab = "chapters"; A.bookState.zone = "chapters"; A.renderBookDom(); });
  if (A.btnBookTabRead) A.btnBookTabRead.addEventListener("click", () => { A.bookState.mobileTab = "read"; A.bookState.zone = "reader"; A.renderBookDom(); });
  if (A.btnBookPrev) A.btnBookPrev.addEventListener("click", () => A.stepBookChapter(-1));
  if (A.btnBookNext) A.btnBookNext.addEventListener("click", () => A.stepBookChapter(1));
  if (A.btnBookPrevBottom) A.btnBookPrevBottom.addEventListener("click", () => A.stepBookChapter(-1));
  if (A.btnBookNextBottom) A.btnBookNextBottom.addEventListener("click", () => A.stepBookChapter(1));
  if (A.bookReaderScroll) A.bookReaderScroll.addEventListener("scroll", () => {
    if (A.bookScrollSaveTimer) clearTimeout(A.bookScrollSaveTimer);
    A.bookScrollSaveTimer = setTimeout(A.saveBookBookmark, 250);
  }, { passive: true });
  A.btnTitleGraph.addEventListener("click", () => { A.audio.unlock(); A.engine.setPhase("graph"); A.syncPhaseOverlays(); });
  A.btnCycleHero.addEventListener("click", () => { A.audio.unlock(); A.engine.state.heroIdx = (A.engine.state.heroIdx + 1) % 4; A.syncTitleDom(); });
  A.btnCycleDanger.addEventListener("click", () => { A.audio.unlock(); A.engine.state.danger = (A.engine.state.danger + 1) % 6; A.syncTitleDom(); });
  A.btnInvEquip.addEventListener("click", () => { A.engine.equipBagItem(A.engine.state.invSel); A.syncInventoryDom(); });
  A.btnInvSalvage.addEventListener("click", () => { A.engine.salvageBagItem(A.engine.state.invSel); A.syncInventoryDom(); });
  A.btnInvClose.addEventListener("click", () => { A.engine.setPhase("playing"); A.syncPhaseOverlays(); });
  if (A.btnInvTabHero) A.btnInvTabHero.addEventListener("click", () => { A.uiFocus.invMobileTab = "hero"; A.syncInventoryDom(); });
  if (A.btnInvTabBag) A.btnInvTabBag.addEventListener("click", () => { A.uiFocus.invMobileTab = "bag"; A.syncInventoryDom(); });
  A.btnForgeClose.addEventListener("click", () => { A.engine.setPhase("playing"); A.syncPhaseOverlays(); });
  A.btnControlsClose.addEventListener("click", () => { A.rebindState = { active: false, mode: null, action: null }; A.engine.setPhase(A.engine.state.overlayOrigin || (A.engine.state.runActive ? "playing" : "title")); A.syncPhaseOverlays(); });
  if (A.btnControlsBlinkBriefing) A.btnControlsBlinkBriefing.addEventListener("click", () => {
    A.audio.unlock();
    A.rebindState = { active: false, mode: null, action: null };
    A.engine.startCutscene(typeof A.content.BLINK_TUTORIAL_CUTSCENE_ID === "number" ? A.content.BLINK_TUTORIAL_CUTSCENE_ID : 11, "controls", false);
    A.syncPhaseOverlays();
  });
  if (A.btnLoreBlinkBriefing) A.btnLoreBlinkBriefing.addEventListener("click", () => {
    A.audio.unlock();
    A.engine.startCutscene(typeof A.content.BLINK_TUTORIAL_CUTSCENE_ID === "number" ? A.content.BLINK_TUTORIAL_CUTSCENE_ID : 11, "lore", true);
    A.syncPhaseOverlays();
  });
  A.btnShopClose.addEventListener("click", () => { A.engine.setPhase("playing"); A.syncPhaseOverlays(); });
  A.btnTechClose.addEventListener("click", () => { A.closeTechTree(); });
  [A.btnTechTab0, A.btnTechTab1, A.btnTechTab2].forEach((tabBtn, br) => {
    if (!tabBtn) return;
    tabBtn.addEventListener("click", () => {
      const tier = A.engine.state.techSel < 12 ? (A.engine.state.techSel % 4) : (A.uiFocus.techLastNode % 4);
      A.engine.state.techSel = br * 4 + tier;
      A.uiFocus.techLastNode = A.engine.state.techSel;
      A.syncTechDom();
    });
  });
  if (A.btnDeckTabSlots) A.btnDeckTabSlots.addEventListener("click", () => { A.uiFocus.deckMobileTab = "slots"; A.uiFocus.deckZone = "slots"; A.syncDeckDom(); });
  if (A.btnDeckTabPool) A.btnDeckTabPool.addEventListener("click", () => { A.uiFocus.deckMobileTab = "pool"; A.uiFocus.deckZone = "pool"; A.syncDeckDom(); });
  if (A.btnDeckModeSeason) A.btnDeckModeSeason.addEventListener("click", () => { A.audio.unlock(); A.engine.setDeckMode("season"); A.syncDeckDom(); });
  if (A.btnDeckModeEternal) A.btnDeckModeEternal.addEventListener("click", () => { A.audio.unlock(); A.engine.setDeckMode("eternal"); A.syncDeckDom(); });
  if (A.btnDeckToggleWeeklyReset) A.btnDeckToggleWeeklyReset.addEventListener("click", () => {
    A.audio.unlock();
    const cur = A.engine.getProgression();
    A.engine.setWeeklyResetUnlocks(cur.weeklyResetUnlocks === false);
    A.syncDeckDom();
    A.syncTitleDom();
  });
  if (A.btnResetSeasonLoop) A.btnResetSeasonLoop.addEventListener("click", () => {
    A.audio.unlock();
    A.engine.resetSeasonLoopNow();
    A.syncDeckDom();
    A.syncTitleDom();
  });
  if (A.btnDeckPromote) A.btnDeckPromote.addEventListener("click", () => {
    A.audio.unlock();
    const res = A.engine.promoteSeasonToEternal();
    if (res) { A.engine.setDeckMode("eternal"); A.syncDeckDom(); }
  });
  A.btnDeckSave.addEventListener("click", () => {
    if (A.engine.state.deckMode === "eternal") {
      const idx = A.engine.state.progression.activeEternalIdx;
      const ed = A.engine.state.progression.eternalDecks[idx];
      A.engine.saveEternalDeck(idx, ed ? ed.name : (`Eternal ${idx + 1}`), A.engine.state.activeDeck);
      A.engine.setBanner(`SAVED ETERNAL DECK E${idx + 1}`, 1.8);
      A.syncDeckDom();
    } else {
      A.saveCurrentDeckToServer();
    }
  });
  A.btnDeckClose.addEventListener("click", () => { A.engine.setPhase(A.engine.state.overlayOrigin || (A.engine.state.runActive ? "playing" : "title")); A.syncPhaseOverlays(); });
  A.btnGraphRefresh.addEventListener("click", () => { A.syncGraphDom(); });
  A.btnGraphClose.addEventListener("click", () => { A.engine.setPhase(A.engine.state.overlayOrigin || (A.engine.state.runActive ? "playing" : "title")); A.syncPhaseOverlays(); });
  if (A.btnGraphTabLoops) A.btnGraphTabLoops.addEventListener("click", () => { A.uiFocus.graphMobileTab = "loops"; A.syncGraphFocus(); });
  if (A.btnGraphTabCanvas) A.btnGraphTabCanvas.addEventListener("click", () => { A.uiFocus.graphMobileTab = "canvas"; A.syncGraphFocus(); if (A.lastGraphData) A.drawLoopGraphCanvas(A.lastGraphData); });
  if (A.btnGraphTabScores) A.btnGraphTabScores.addEventListener("click", () => { A.uiFocus.graphMobileTab = "scores"; A.syncGraphFocus(); });
  if (A.graphCanvas) {
    A.graphCanvas.addEventListener("pointerdown", (ev) => {
      if (!A.lastGraphData || !A.lastGraphData.nodes) return;
      const rect = A.graphCanvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = ev.clientX - rect.left;
      const py = ev.clientY - rect.top;
      let bestId = null;
      let bestDist = Infinity;
      const hitRadiusCss = 44;
      for (let i = 0; i < A.lastGraphData.nodes.length; i += 1) {
        const n = A.lastGraphData.nodes[i];
        const nx = n.x * rect.width;
        const ny = n.y * rect.height;
        const d = Math.hypot(px - nx, py - ny);
        if (d < bestDist) {
          bestDist = d;
          bestId = n.id;
        }
      }
      if (bestId && bestDist <= hitRadiusCss) {
        A.selectGraphNode(bestId);
      }
    });
  }
  if (A.btnResumeRun) A.btnResumeRun.addEventListener("click", () => {
    A.audio.unlock();
    const snap = A.loadSavedRun ? A.loadSavedRun() : null;
    if (snap && A.engine.restoreRunState && A.engine.restoreRunState(snap)) {
      A.syncPhaseOverlays();
    } else if (A.btnResumeRun) {
      A.btnResumeRun.classList.add("hidden");
    }
  });
  A.btnPauseResume.addEventListener("click", () => { A.engine.setPhase("playing"); A.syncPhaseOverlays(); });
  A.btnPauseDeck.addEventListener("click", () => { A.tryOpenDeck(); });
  A.btnPauseLore.addEventListener("click", () => { A.engine.setPhase("lore"); A.syncPhaseOverlays(); });
  A.btnPauseGraph.addEventListener("click", () => { A.engine.setPhase("graph"); A.syncPhaseOverlays(); });
  A.btnCsNext.addEventListener("click", () => { A.audio.unlock(); A.advanceCutsceneAction(); });
  if (A.btnCsMute) A.btnCsMute.addEventListener("click", () => {
    A.audio.unlock();
    if (A.cutsceneNeedTapSound) { A.cutsceneNeedTapSound = false; A.cutsceneMuted = false; }
    else A.cutsceneMuted = !A.cutsceneMuted;
    if (A.cutsceneVideo) {
      A.cutsceneVideo.muted = A.cutsceneMuted;
      if (!A.cutsceneMuted) {
        const pr = A.cutsceneVideo.play();
        if (pr && typeof pr.catch === "function") pr.catch(() => {});
      }
    }
    A.updateCsMuteBtn();
  });
  A.btnCsSkip.addEventListener("click", () => { A.audio.unlock(); A.engine.skipCutscene(); A.syncPhaseOverlays(); });
  if (A.btnLorePlayAll) A.btnLorePlayAll.addEventListener("click", () => { A.audio.unlock(); A.engine.startCutsceneReel(0, true); A.syncPhaseOverlays(); });
  if (A.btnJournalClose) A.btnJournalClose.addEventListener("click", () => { A.audio.unlock(); A.engine.closeJournalNote(); A.syncPhaseOverlays(); });
  A.btnLoreClose.addEventListener("click", () => { A.engine.setPhase(A.engine.state.overlayOrigin || (A.engine.state.runActive ? "playing" : "title")); A.syncPhaseOverlays(); });
  if (A.btnLoreTabRelics) A.btnLoreTabRelics.addEventListener("click", () => { A.uiFocus.loreMobileTab = "relics"; A.uiFocus.loreZone = "relics"; A.syncLoreDom(); });
  if (A.btnLoreTabDetails) A.btnLoreTabDetails.addEventListener("click", () => { A.uiFocus.loreMobileTab = "details"; A.uiFocus.loreZone = "cutscenes"; A.syncLoreDom(); });
  A.btnPauseTech.addEventListener("click", () => { A.tryOpenTech(); });
  A.btnPauseInv.addEventListener("click", () => { A.engine.state.invSel = 0; A.engine.setPhase("inventory"); A.syncPhaseOverlays(); });
  A.btnPauseCtrl.addEventListener("click", () => { A.activeGuideTab = A.isTouchUiActive() ? "touch" : (A.padInputSeen ? "pad" : "kb"); A.engine.setPhase("controls"); A.syncPhaseOverlays(); });
  A.btnPauseRestart.addEventListener("click", () => { A.engine.startRun({ instantBoss: false }); A.syncPhaseOverlays(); });
  A.btnPauseTitle.addEventListener("click", () => { if (A.saveMidRun) A.saveMidRun(); A.engine.setPhase("title"); A.syncPhaseOverlays(); });
  A.btnEndRestart.addEventListener("click", () => {
    const startNext = () => { A.engine.startRun({ instantBoss: false }); A.syncPhaseOverlays(); };
    if (A.adManager && A.adManager.showIntermissionBreak && A.adManager.isEnabled()) { A.adManager.showIntermissionBreak({ onDone: startNext }); return; }
    startNext();
  });
  A.btnEndBoss.addEventListener("click", () => { A.engine.startRun({ instantBoss: true }); A.syncPhaseOverlays(); });
  A.btnEndTitle.addEventListener("click", () => {
    const gn = A.engine.state;
    if ((gn.runRule === "retry-floor" || A.runRulePref === "retry-floor") && gn.floorEntrySnapshot && A.saveMidRun) A.saveMidRun();
    A.engine.setPhase("title"); A.syncPhaseOverlays();
  });

  function syncTouchHudAndCoach() {
    const g = A.engine.state;
    const playing = g.phase === "playing" && !g.demoMode && !A.mapExpanded;
    const showTouch = playing && A.isTouchUiActive();
    const showPauseRecovery = playing && !showTouch && (A.touchSeen || Boolean(window.PocketPad));
    const touchUiState = showTouch ? "full" : (showPauseRecovery ? "pause" : "off");
    if (touchUiState !== A.lastShowTouch) {
      A.lastShowTouch = touchUiState;
      if (A.mobileTopBar) {
        A.mobileTopBar.classList.toggle("hidden", touchUiState === "off");
        A.mobileTopBar.classList.toggle("bb-topbar-pause-only", touchUiState === "pause");
      }
      if (A.mobileTouchPad) A.mobileTouchPad.classList.toggle("hidden", touchUiState !== "full");
      if (touchUiState === "full" && A.applyTouchControlConfig) A.applyTouchControlConfig();
    }
    if (!playing) {
      if (A.lastCoachKey !== "") {
        A.lastCoachKey = "";
        if (A.coachBanner) A.coachBanner.classList.add("hidden");
      }
      return;
    }
    let anyBleed = false;
    for (let i = 0; i < g.enemies.length; i += 1) {
      const e = g.enemies[i];
      if (typeof e._execReady === "boolean" ? e._execReady : A.engine.isEnemyExecReady(e)) { anyBleed = true; break; }
    }
    if (anyBleed && !A.coachState.sawBleed) { A.coachState.sawBleed = true; A.saveCoach(); }
    if (g.blinkKills > 0 && !A.coachState.execKill) { A.coachState.execKill = true; A.saveCoach(); }
    if (g.execStumbleT > 0 && !A.coachState.stumbled) { A.coachState.stumbled = true; A.saveCoach(); }
    if (showTouch) {
      const bFl = document.getElementById("btnMobFlask"), flBg = document.getElementById("mobFlaskBadge");
      if (bFl) {
        const fc = g.flaskCharges || 0, pct = Math.max(0, Math.min(99, Math.round(g.flaskCharge || 0))), showFl = fc > 0 || pct > 0;
        bFl.classList.toggle("hidden", !showFl); bFl.classList.toggle("bb-mob-flask-ready", fc > 0 && g.hp < g.maxHp - 0.5);
        bFl.setAttribute("aria-label", fc > 0 ? ("Use Salvage Thermos Flask (" + fc + " ready)") : ("Salvage Thermos charging " + pct + "%"));
        if (flBg) { flBg.classList.toggle("hidden", !showFl); flBg.classList.toggle("bb-mob-badge-charging", fc <= 0); flBg.textContent = fc > 0 ? String(fc) : (pct + "%"); }
      }
      if (A.btnMobDeck) A.btnMobDeck.classList.toggle("hidden", !A.engine.hasMechanic("deck"));
      if (A.btnMobTech) A.btnMobTech.classList.toggle("hidden", !A.engine.hasMechanic("techForge"));
      if (A.mobTechBadge && g.skillPts !== A.lastSkillPtsBadge) {
        A.lastSkillPtsBadge = g.skillPts;
        A.mobTechBadge.classList.toggle("hidden", g.skillPts <= 0);
        A.mobTechBadge.textContent = "+" + String(g.skillPts);
      }
      if (A.mobileTouchPad) A.mobileTouchPad.classList.toggle("bb-touch-no-blink", !A.engine.hasMechanic("blink"));
      if (A.btnTouchBlink) {
        A.btnTouchBlink.classList.toggle("hidden", !A.engine.hasMechanic("blink"));
        const readyGlow = anyBleed && g.blinkCharges > 0;
        if (readyGlow !== A.lastAnyBleedReady) {
          A.lastAnyBleedReady = readyGlow;
          A.btnTouchBlink.classList.toggle("bb-tbtn-exec-ready", readyGlow);
          if (A.touchBlinkLabel) A.touchBlinkLabel.textContent = readyGlow ? "KILL!" : "BLINK";
        }
        const pk = String(g.blinkCharges) + "/" + String(g.blinkMaxCharges);
        if (A.touchBlinkPips && pk !== A.lastTouchBlinkPipsKey) {
          A.lastTouchBlinkPipsKey = pk;
          A.clearEl(A.touchBlinkPips);
          for (let ci = 0; ci < Math.min(4, g.blinkMaxCharges); ci += 1) {
            A.touchBlinkPips.appendChild(A.el("span", { className: "bb-tpip" + (ci < g.blinkCharges ? " bb-tpip-on" : "") }));
          }
        }
      }
      if (A.btnTouchHit && A.touchHitIcon && A.touchHitLabel) {
        const prompt = A.engine.interactPrompt();
        const effectivePrompt = (prompt && prompt.kind === "barrel" && A.touchHitHeld) ? null : prompt;
        const isParry = g.qte.active && g.qte.btn === 0;
        const storyAction = effectivePrompt && ({ prologueTin: "READ", prologueArthur: "TALK", prologueGate: "ENTER" })[effectivePrompt.kind];
        const hitKey = isParry ? "PARRY!" : storyAction || (effectivePrompt ? (effectivePrompt.kind === "barrel" ? "ARM" : (effectivePrompt.kind === "heal" ? "HEAL" : (effectivePrompt.kind === "lore" ? "NOTE" : (effectivePrompt.text.indexOf("SHOP") >= 0 ? "SHOP" : (effectivePrompt.text.indexOf("FORGE") >= 0 ? "FORGE" : (effectivePrompt.text.indexOf("FLOOR") >= 0 ? "ENTER" : "LOOT")))))) : "HIT");
        if (hitKey !== A.lastHitBtnKey) {
          A.lastHitBtnKey = hitKey;
          A.btnTouchHit.classList.toggle("bb-tbtn-interact", hitKey !== "HIT");
          A.touchHitIcon.textContent = isParry ? "🛡" : (hitKey === "ARM" ? "🔥" : (hitKey === "HEAL" ? "✚" : (hitKey === "NOTE" ? "📜" : (hitKey !== "HIT" ? "★" : "⚔"))));
          A.touchHitLabel.textContent = hitKey;
        }
        const hLit = (g.slashComboT || 0) > 0 ? ((g.slashCombo || 0) + 1) : 0;
        const hPipsKey = String(hLit) + ":" + (hitKey === "HIT" ? "1" : "0");
        if (A.touchHitPips && hPipsKey !== A.lastTouchHitPipsKey) {
          A.lastTouchHitPipsKey = hPipsKey;
          A.clearEl(A.touchHitPips);
          if (hitKey === "HIT") {
            for (let hp = 0; hp < 3; hp += 1) {
              const cls = "bb-tpip" + (hp < hLit ? (hp === 2 ? " bb-tpip-fin" : " bb-tpip-combo") : "");
              A.touchHitPips.appendChild(A.el("span", { className: cls }));
            }
          }
        }
      }
      if (A.btnTouchJump && A.touchJumpIcon && A.touchJumpLabel) {
        const canGlide = A.engine.hasMechanic("glide");
        const airborne = canGlide && ((g.pz - (g.groundZ || 0)) > 6 || g.gliding);
        const isDodge = g.qte.active && g.qte.btn === 1;
        const jumpKey = isDodge ? "DODGE!" : (airborne ? "GLIDE" : "JUMP");
        if (jumpKey !== A.lastJumpBtnKey) {
          A.lastJumpBtnKey = jumpKey;
          A.btnTouchJump.classList.toggle("bb-tbtn-glide", airborne);
          A.btnTouchJump.classList.toggle("bb-tbtn-interact", isDodge);
          A.touchJumpIcon.textContent = airborne ? "🦅" : "⇧";
          A.touchJumpLabel.textContent = jumpKey;
        }
      }
    }
    if (A.coachBanner) {
      const tipsMode = A.coachTipsMode || "on";
      if (tipsMode === "off" || (A.b2eTutorial && A.b2eTutorial.isActive && A.b2eTutorial.isActive())) {
        const hideKey = tipsMode === "off" ? "OFF" : "B2E_TUT";
        if (A.lastCoachKey !== hideKey) {
          A.lastCoachKey = hideKey;
          A.coachBanner.classList.add("hidden");
        }
        return;
      }
      let msg = "";
      let isBlood = false;
      const ul = A.engine.getEffectiveUnlockLevel();
      const anyFlyer = g.enemies.some((e) => e && e.hp > 0 && e.spawnT <= 0 && e.dashOnly);
      if (g.execStumbleT > 0) {
        msg = "Armor blocked Blink! Slash until RED leak first.";
        isBlood = true;
      } else if (ul === 0 && (g.roomsCleared || 0) === 0 && g.enemies.length === 0) {
        msg = "Clear ♦ Seal Rooms → Beat Boss 1 for BLINK!";
      } else if (ul === 0 && (g.floorSealsRequired || 0) > 0 && (g.floorSealsBroken || 0) < g.floorSealsRequired && g.enemies.length === 0) {
        msg = `Clear ${g.floorSealsRequired - g.floorSealsBroken} ♦ Seal Room(s) → Boss 1 unlocks BLINK!`;
      } else if (ul === 0 && g.enemies.length > 0) {
        msg = "Slash bots & jump shockwaves → Beat Boss 1!";
      } else if (anyBleed && !A.coachState.execKill) {
        msg = "RED LEAK! Hold BLINK + Aim → Release to KILL!";
        isBlood = true;
      } else if (ul === 1 && g.enemies.length > 0 && !A.coachState.execKill) {
        msg = "Slash to RED LEAK, then Hold & Release BLINK!";
      } else if (ul === 2 && !g.gliding && g.floorNum === 3 && g.roomsCleared < 2) {
        msg = "Hold JUMP mid-air to Glide across gaps!";
      } else if (anyFlyer && !(g.aerialClashes > 0) && !A.coachState.execKill) {
        msg = "Chain Jump Crystals & BLINK-DASH into flyers!";
      } else if (A.engine.hasMechanic("techForge") && g.skillPts > 0 && !A.coachState.spentSkill) {
        msg = "Skill Point ready! Tap ✦ or press [T].";
      } else if (g.enemies.length > 0 && !A.coachState.sawBleed && !anyBleed && !A.coachState.execKill && A.engine.hasMechanic("blink")) {
        msg = "Hit bots until they flash RED & leak oil!";
      }
      const nextKey = tipsMode + "|" + (isBlood ? "B:" : "") + msg;
      if (nextKey !== A.lastCoachKey) {
        A.lastCoachKey = nextKey;
        if (msg) {
          if (A.coachText) A.coachText.textContent = msg;
          else A.coachBanner.textContent = msg;
          A.coachBanner.classList.toggle("bb-coach-blood", isBlood);
          A.coachBanner.classList.toggle("bb-coach-minimized", tipsMode === "bubble");
          if (A.btnCoachToggle) A.btnCoachToggle.setAttribute("aria-expanded", tipsMode === "bubble" ? "false" : "true");
          A.coachBanner.classList.remove("hidden");
        } else {
          A.coachBanner.classList.add("hidden");
        }
      }
    }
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
    if (A.titleOverlay) {
      A.titleOverlay.addEventListener("pointerover", (e) => {
        if (!isMouseEv(e) || A.engine.state.phase !== "title") return;
        const btn = e.target.closest(".bb-menu-btn");
        if (!btn) return;
        const list = A.getTitleButtons();
        const idx = list.indexOf(btn);
        if (idx >= 0 && A.engine.state.menuSel !== idx) {
          A.engine.state.menuSel = idx;
          toggleActive(list, idx);
        }
      });
    }
    if (A.pauseOverlay) {
      A.pauseOverlay.addEventListener("pointerover", (e) => {
        if (!isMouseEv(e) || A.engine.state.phase !== "pause") return;
        const btn = e.target.closest(".bb-menu-btn");
        if (!btn) return;
        const list = A.getPauseButtons();
        const idx = list.indexOf(btn);
        if (idx >= 0 && A.engine.state.menuSel !== idx) {
          A.engine.state.menuSel = idx;
          toggleActive(list, idx);
        }
      });
    }
    if (A.endOverlay) {
      A.endOverlay.addEventListener("pointerover", (e) => {
        if (!isMouseEv(e) || (A.engine.state.phase !== "victory" && A.engine.state.phase !== "gameover")) return;
        const dc = e.target.closest(".bb-draft-card");
        if (dc && A.endDraftCards) {
          const cards = Array.from(A.endDraftCards.querySelectorAll(".bb-draft-card"));
          const ci = cards.indexOf(dc);
          if (ci >= 0) {
            A.uiFocus.endZone = "draft";
            A.uiFocus.draftSel = ci;
            toggleActive(cards, ci, "bb-draft-sel");
            toggleActive([A.btnEndRestart, A.btnEndBoss, A.btnEndTitle].filter(Boolean), -1);
          }
          return;
        }
        const btn = e.target.closest(".bb-menu-btn");
        if (!btn) return;
        const list = [A.btnEndRestart, A.btnEndBoss, A.btnEndTitle].filter(Boolean);
        const idx = list.indexOf(btn);
        if (idx >= 0) {
          A.uiFocus.endZone = "buttons";
          A.engine.state.menuSel = idx;
          toggleActive(list, idx);
        }
      });
    }
    if (A.shopOverlay) {
      A.shopOverlay.addEventListener("pointerover", (e) => {
        if (!isMouseEv(e) || A.engine.state.phase !== "shop") return;
        const card = e.target.closest(".bb-shop-card");
        if (card) {
          const cards = Array.from(A.shopOverlay.querySelectorAll(".bb-shop-card"));
          const idx = cards.indexOf(card);
          if (idx >= 0) {
            A.engine.state.menuSel = idx;
            A.uiFocus.shopLastCard = idx;
            toggleActive(cards, idx, "bb-shop-sel");
            if (A.btnShopClose) A.btnShopClose.classList.remove("bb-shop-sel");
          }
        } else if (e.target.closest("#btnShopClose")) {
          A.engine.state.menuSel = 4;
          toggleActive(Array.from(A.shopOverlay.querySelectorAll(".bb-shop-card")), -1, "bb-shop-sel");
          if (A.btnShopClose) A.btnShopClose.classList.add("bb-shop-sel");
        }
      });
    }
    if (A.forgeOverlay) {
      A.forgeOverlay.addEventListener("pointerover", (e) => {
        if (!isMouseEv(e) || A.engine.state.phase !== "forge") return;
        const card = e.target.closest(".bb-shop-card");
        if (card) {
          const cards = Array.from(A.forgeOverlay.querySelectorAll(".bb-shop-card"));
          const idx = cards.indexOf(card);
          if (idx >= 0) {
            A.engine.state.forgeSel = idx;
            A.uiFocus.forgeLastCard = idx;
            toggleActive(cards, idx, "bb-shop-sel");
            if (A.btnForgeClose) A.btnForgeClose.classList.remove("bb-shop-sel");
          }
        } else if (e.target.closest("#btnForgeClose")) {
          A.engine.state.forgeSel = 4;
          toggleActive(Array.from(A.forgeOverlay.querySelectorAll(".bb-shop-card")), -1, "bb-shop-sel");
          if (A.btnForgeClose) A.btnForgeClose.classList.add("bb-shop-sel");
        }
      });
    }
    if (A.cutsceneOverlay) {
      A.cutsceneOverlay.addEventListener("pointerover", (e) => {
        if (!isMouseEv(e) || A.engine.state.phase !== "cutscene") return;
        const btns = [A.btnCsNext, A.btnCsMute, A.btnCsSkip];
        const b = e.target.closest("button");
        const idx = btns.indexOf(b);
        if (idx >= 0 && A.uiFocus.csSel !== idx) {
          A.uiFocus.csSel = idx;
          toggleActive(btns, idx);
        }
      });
    }
    if (A.loreOverlay) {
      A.loreOverlay.addEventListener("pointerover", (e) => {
        if (!isMouseEv(e) || A.engine.state.phase !== "lore") return;
        const csBtn = e.target.closest(".bb-lore-cs-btn");
        if (csBtn && A.loreCutsceneBar) {
          const cid = Number(csBtn.getAttribute("data-cid"));
          if (Number.isFinite(cid) && (A.uiFocus.loreZone !== "cutscenes" || A.uiFocus.loreCsSel !== cid)) {
            A.uiFocus.loreZone = "cutscenes";
            A.uiFocus.loreCsSel = cid;
            Array.from(A.loreCutsceneBar.querySelectorAll(".bb-lore-cs-btn")).forEach((x) => {
              x.classList.toggle("bb-sel", x === csBtn);
            });
            if (A.btnLorePlayAll) A.btnLorePlayAll.classList.remove("bb-sel");
          }
          return;
        }
        const card = e.target.closest(".bb-lore-card");
        if (card && A.loreRelicList) {
          const cards = Array.from(A.loreRelicList.querySelectorAll(".bb-lore-card"));
          const idx = cards.indexOf(card);
          if (idx >= 0 && (A.uiFocus.loreZone !== "relics" || A.engine.state.loreSel !== idx)) {
            A.suppressScrollIntoView = true;
            try {
              A.uiFocus.loreZone = "relics";
              A.engine.state.loreSel = idx;
              toggleActive(cards, idx);
              if (A.loreCutsceneBar) toggleActive(Array.from(A.loreCutsceneBar.querySelectorAll(".bb-lore-cs-btn")), -1);
              if (A.btnLorePlayAll) A.btnLorePlayAll.classList.remove("bb-sel");
            } finally { A.suppressScrollIntoView = false; }
          }
          return;
        }
        if (e.target.closest("#btnLorePlayAll") && A.btnLorePlayAll) {
          A.uiFocus.loreZone = "playall";
          A.btnLorePlayAll.classList.add("bb-sel");
          if (A.loreCutsceneBar) toggleActive(Array.from(A.loreCutsceneBar.querySelectorAll(".bb-lore-cs-btn")), -1);
        }
      });
    }
  }

    A.syncTouchHudAndCoach = syncTouchHudAndCoach;
    A.bindMenuHoverSync = bindMenuHoverSync;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
