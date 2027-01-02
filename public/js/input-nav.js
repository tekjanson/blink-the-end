(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachInputNav = function attachInputNav(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  function handleNav(navDir, lrDir, acceptEdge, backEdge, invEdge, ctrlEdge, xEdge, pauseEdge, blinkPress, blinkRelease, techEdge = false, deckEdge = false, graphEdge = false, demoEdge = false, loreEdge = false, lbEdge = false, rbEdge = false, interactEdge = false) {
    const g = A.engine.state;
    if (A.bookState.open) {
      if (backEdge || pauseEdge) { A.closeBookOverlay(); return; }
      if (lbEdge) { A.stepBookChapter(-1); return; }
      if (rbEdge) { A.stepBookChapter(1); return; }
      if (lrDir !== 0) {
        if (A.bookState.zone === "chapters" && lrDir > 0) { A.bookState.zone = "reader"; A.bookState.mobileTab = "read"; A.renderBookDom(); return; }
        if (A.bookState.zone === "reader" && lrDir < 0) { A.bookState.zone = "chapters"; A.bookState.mobileTab = "chapters"; A.renderBookDom(); return; }
        A.stepBookChapter(lrDir);
        return;
      }
      if (navDir !== 0) {
        if (A.bookState.zone === "reader" && A.bookReaderScroll) {
          A.bookReaderScroll.scrollTop += navDir * 140;
          A.saveBookBookmark();
          return;
        }
        const filtered = A.getFilteredBookChapters();
        if (filtered.length > 0) {
          A.bookState.listSel = Math.max(0, Math.min(filtered.length - 1, A.bookState.listSel + navDir));
          A.renderBookDom();
        }
        return;
      }
      if (acceptEdge) {
        const filtered = A.getFilteredBookChapters();
        if (A.bookState.zone === "chapters" && filtered[A.bookState.listSel]) {
          A.bookState.chapterIdx = filtered[A.bookState.listSel].index;
          A.bookState.pendingScrollTop = 0;
          A.bookState.zone = "reader";
          A.bookState.mobileTab = "read";
          A.saveBookBookmark();
          A.renderBookDom();
        } else if (A.bookState.zone === "reader") {
          A.stepBookChapter(1);
        }
      }
      return;
    }
    if (A.feedbackState && A.feedbackState.open) {
      if (backEdge || pauseEdge) A.closeFeedbackModal();
      return;
    }
    if (A.b2eMenu && A.b2eMenu.getState && A.b2eMenu.getState().open) {
      if (navDir < 0 || lbEdge) A.b2eMenu.handleInput("up");
      else if (navDir > 0 || rbEdge) A.b2eMenu.handleInput("down");
      else if (lrDir < 0) A.b2eMenu.handleInput("left");
      else if (lrDir > 0) A.b2eMenu.handleInput("right");
      else if (acceptEdge) A.b2eMenu.handleInput("accept");
      else if (pauseEdge && g.phase === "pause") A.b2eMenu.close();
      else if (backEdge || pauseEdge) A.b2eMenu.handleInput("back");
      return;
    }
    if (g.phaseLockMs > 0) return;
    if (g.demoMode) {
      if (navDir || lrDir || acceptEdge || backEdge || invEdge || ctrlEdge || xEdge || pauseEdge || lbEdge || rbEdge || techEdge || deckEdge || graphEdge || demoEdge || loreEdge) {
        A.engine.stopDemo();
        A.syncPhaseOverlays();
      }
      return;
    }
    if (g.phase === "codex") {
      const maxC = ((A.content.ENEMY_CODEX || []).length) || 10;
      if (lrDir || lbEdge || rbEdge) { A.uiFocus.codexMobileTab = A.uiFocus.codexMobileTab === "detail" ? "list" : "detail"; if (A.syncCodexDom) A.syncCodexDom(); }
      else if (navDir) { A.uiFocus.codexSel = (A.uiFocus.codexSel + navDir + maxC) % maxC; if (A.syncCodexDom) A.syncCodexDom(); }
      else if (backEdge || pauseEdge) { A.engine.setPhase(g.overlayOrigin || (g.runActive ? "playing" : "title")); A.syncPhaseOverlays(); }
      return;
    }
    if (g.phase === "journalNote") {
      if (acceptEdge || backEdge || pauseEdge || loreEdge) {
        A.engine.closeJournalNote();
        A.syncPhaseOverlays();
      }
      return;
    }
    if (g.phase === "cutscene") {
      const csDir = lrDir || navDir;
      if (csDir) { A.uiFocus.csSel = (A.uiFocus.csSel + csDir + 3) % 3; A.syncCutsceneDom(); }
      else if (acceptEdge) {
        if (A.uiFocus.csSel === 2) { A.engine.skipCutscene(); A.syncPhaseOverlays(); }
        else if (A.uiFocus.csSel === 1) {
          if (A.cutsceneNeedTapSound) { A.cutsceneNeedTapSound = false; A.cutsceneMuted = false; }
          else A.cutsceneMuted = !A.cutsceneMuted;
          if (A.cutsceneVideo) { A.cutsceneVideo.muted = A.cutsceneMuted; A.cutsceneVideo.play().catch(() => {}); }
          A.updateCsMuteBtn();
        } else {
          A.advanceCutsceneAction();
        }
      }
      else if (backEdge || pauseEdge) { A.engine.skipCutscene(); A.syncPhaseOverlays(); }
      return;
    }
    if (g.phase === "lore") {
      const tierCount = g.loreTab === -1 ? LORE_RELICS.length : LORE_RELICS.filter((r) => r.difficultyMin === g.loreTab).length;
      const cycleLoreTab = (delta) => {
        const curIdx = A.LORE_TABS.indexOf(g.loreTab);
        const nextIdx = ((curIdx < 0 ? 0 : curIdx) + delta + A.LORE_TABS.length) % A.LORE_TABS.length;
        g.loreTab = A.LORE_TABS[nextIdx];
        g.loreSel = 0;
        A.syncLoreDom();
      };
      if (lbEdge || rbEdge) {
        cycleLoreTab(rbEdge ? 1 : -1);
      } else if (A.uiFocus.loreZone === "playall") {
        if (lrDir) cycleLoreTab(lrDir);
        else if (navDir > 0) { A.uiFocus.loreZone = "relics"; g.loreSel = 0; A.syncLoreDom(); }
        else if (navDir < 0) { A.uiFocus.loreZone = "close"; A.syncLoreDom(); }
        if (acceptEdge) { A.audio.unlock(); A.engine.startCutsceneReel(0, true); A.syncPhaseOverlays(); return; }
      } else if (A.uiFocus.loreZone === "relics") {
        if (lrDir) cycleLoreTab(lrDir);
        if (navDir) {
          const next = g.loreSel + navDir;
          if (next >= tierCount) { A.uiFocus.loreZone = "cutscenes"; }
          else if (next < 0) { A.uiFocus.loreZone = "playall"; }
          else { g.loreSel = next; }
          A.syncLoreDom();
        }
        if (acceptEdge) {
          const list = g.loreTab === -1 ? LORE_RELICS : LORE_RELICS.filter((r) => r.difficultyMin === g.loreTab);
          const picked = list[Math.min(g.loreSel, Math.max(0, list.length - 1))];
          if (picked && typeof picked.cutsceneId === "number") A.uiFocus.loreCsSel = picked.cutsceneId;
          A.uiFocus.loreZone = "cutscenes";
          A.syncLoreDom();
        }
      } else if (A.uiFocus.loreZone === "cutscenes") {
        if (lrDir) {
          const curPos = Math.max(0, A.STORY_CUTSCENE_ORDER.indexOf(A.uiFocus.loreCsSel));
          A.uiFocus.loreCsSel = A.STORY_CUTSCENE_ORDER[(curPos + lrDir + A.STORY_CUTSCENE_ORDER.length) % A.STORY_CUTSCENE_ORDER.length];
          A.syncLoreDom();
        }
        if (navDir < 0) { A.uiFocus.loreZone = "relics"; g.loreSel = Math.max(0, tierCount - 1); A.syncLoreDom(); }
        else if (navDir > 0) { A.uiFocus.loreZone = "close"; A.syncLoreDom(); }
        if (acceptEdge) { A.audio.unlock(); A.engine.startCutscene(A.uiFocus.loreCsSel, "lore", true); A.syncPhaseOverlays(); return; }
      } else {
        if (navDir < 0) { A.uiFocus.loreZone = "cutscenes"; A.syncLoreDom(); }
        else if (navDir > 0) { A.uiFocus.loreZone = "playall"; A.syncLoreDom(); }
        if (acceptEdge) A.engine.setPhase(g.overlayOrigin || (g.runActive ? "playing" : "title"));
      }
      if (loreEdge || pauseEdge) A.engine.setPhase(g.overlayOrigin || (g.runActive ? "playing" : "title"));
      else if (backEdge) {
        if (A.isCompactViewport() && A.uiFocus.loreMobileTab === "details") {
          A.uiFocus.loreZone = "relics";
          A.uiFocus.loreMobileTab = "relics";
          A.syncLoreDom();
        } else {
          A.engine.setPhase(g.overlayOrigin || (g.runActive ? "playing" : "title"));
        }
      }
      if (A.engine.state.phase !== A.lastPhase) A.syncPhaseOverlays();
      return;
    }
    if (g.phase === "playing") {
      if (pauseEdge) { g.menuSel = 0; A.engine.setPhase("pause"); }
      else if (interactEdge && A.engine.interactRoom()) {
        A.engine.state.blinkHeld = false;
        A.engine.state.blinkAiming = false;
        A.engine.setInput({ blinkHeld: false, blinkExecReq: false });
      }
      else if (deckEdge) { A.tryOpenDeck(); }
      else if (loreEdge) A.engine.setPhase("lore");
      else if (graphEdge) A.engine.setPhase("graph");
      else if (techEdge) { A.tryOpenTech(); }
      else if (ctrlEdge) A.engine.setPhase("controls");
      else if (invEdge) { g.invSel = 0; A.engine.setPhase("inventory"); }
      else if (g.qte.active && (g.qte.btn === 2 && blinkPress)) A.engine.executeBlink(true);
      else if (g.qte.active && ((g.qte.btn === 0 && acceptEdge) || (g.qte.btn === 1 && backEdge))) A.engine.executeQteCounter();
      else {
        if (blinkRelease && (g.blinkCharges > 0 || g.qte.active)) A.engine.setInput({ blinkExecReq: true });
        if (backEdge) A.engine.setInput({ jumpReq: true });
        if (acceptEdge) A.engine.setInput({ slashReq: true });
      }
    } else if (g.phase === "title") {
      g.titleIdleT = 0;
      if (A.titleSubmenu) {
        if (backEdge || pauseEdge) {
          if (A.closeTitleSubmenu) A.closeTitleSubmenu();
        } else if (A.titleSubmenu === "character" && (lrDir || lbEdge || rbEdge)) {
          const stepH = lrDir || (rbEdge ? 1 : -1);
          g.heroIdx = (g.heroIdx + stepH + 4) % 4;
          A.syncTitleDom();
          if (A.syncTitleSubmenus) A.syncTitleSubmenus();
        } else if (A.titleSubmenu === "character" && acceptEdge) {
          const bcs = document.getElementById("btnCharStart");
          if (bcs && typeof bcs.click === "function") bcs.click();
          else { if (A.closeTitleSubmenu) A.closeTitleSubmenu(); A.engine.startRun({ instantBoss: false }); A.syncPhaseOverlays(); }
        }
        return;
      }
      const titleButtons = A.getTitleButtons();
      const count = titleButtons.length;
      if (demoEdge) A.engine.startDemo(g.demoRunIdx);
      else if (ctrlEdge) A.engine.setPhase("controls");
      else if (deckEdge || xEdge) { A.tryOpenDeck(); }
      else if (loreEdge || invEdge) A.engine.setPhase("lore");
      else if (graphEdge) A.engine.setPhase("graph");
      else if (pauseEdge) A.engine.startRun({ instantBoss: false });
      else {
        if (navDir) {
          const cur = Math.max(0, Math.min(count - 1, g.menuSel));
          g.menuSel = (cur + navDir + count) % count;
          A.syncTitleDom();
        }
        if (lrDir || lbEdge || rbEdge) {
          const stepT = lrDir || (rbEdge ? 1 : -1);
          if (A.cycleTitleHero) A.cycleTitleHero(stepT);
          else { g.heroIdx = (g.heroIdx + stepT + 4) % 4; A.syncTitleDom(); }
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
        A.engine.setDeckMode(isSeason ? "eternal" : "season");
        A.uiFocus.deckZone = (g.deckMode === "season" && prog.seasonDeck.length === 0) ? "actions" : "slots";
        A.uiFocus.deckActionSel = 0;
        A.syncDeckDom();
      } else if (xEdge) {
        if (isSeason) {
          if (prog.seasonDeck.length > 0) {
            const res = A.engine.promoteSeasonToEternal();
            if (res) A.engine.setDeckMode("eternal");
          } else {
            A.engine.setBanner("DRAFT A CARD FIRST TO PROMOTE!", 1.6);
          }
        } else {
          A.engine.selectEternalDeck((prog.activeEternalIdx + 1) % prog.eternalDecks.length);
        }
        A.syncDeckDom();
      } else if (invEdge) {
        if (!isSeason) {
          const idx = prog.activeEternalIdx;
          const ed = prog.eternalDecks[idx];
          A.engine.saveEternalDeck(idx, ed ? ed.name : (`Eternal ${idx + 1}`), g.activeDeck);
          A.engine.setBanner(`SAVED ETERNAL DECK E${idx + 1}`, 1.8);
          A.syncDeckDom();
        } else {
          A.saveCurrentDeckToServer();
        }
      } else if (A.uiFocus.deckZone === "slots") {
        const s = Math.max(0, Math.min(8, g.deckSel));
        const row = Math.floor(s / 3);
        const col = s % 3;
        const poolCols = A.isCompactViewport() ? (A.viewW <= 480 ? 2 : 3) : 6;
        if (lrDir) {
          if (col + lrDir > 2) { A.uiFocus.deckZone = "pool"; A.uiFocus.deckMobileTab = "pool"; g.collectionSel = Math.min(CARDS.length - 1, row * poolCols); }
          else if (col + lrDir < 0) { A.uiFocus.deckZone = "pool"; A.uiFocus.deckMobileTab = "pool"; g.collectionSel = Math.min(CARDS.length - 1, row * poolCols + (poolCols - 1)); }
          else { g.deckSel = row * 3 + col + lrDir; }
          A.syncDeckDom();
        } else if (navDir) {
          if (row + navDir < 0) { A.uiFocus.deckZone = "actions"; A.uiFocus.deckActionSel = 0; }
          else if (row + navDir > 2) {
            const acts = A.getDeckActions();
            A.uiFocus.deckZone = "actions";
            A.uiFocus.deckActionSel = Math.max(0, acts.length - 1);
          } else { g.deckSel = (row + navDir) * 3 + col; }
          A.syncDeckDom();
        } else if (acceptEdge) {
          A.uiFocus.deckZone = "pool";
          A.uiFocus.deckMobileTab = "pool";
          A.syncDeckDom();
        }
      } else if (A.uiFocus.deckZone === "pool") {
        const poolCols = A.isCompactViewport() ? (A.viewW <= 480 ? 2 : 3) : 6;
        const poolRows = Math.ceil(CARDS.length / poolCols);
        const c = Math.max(0, Math.min(CARDS.length - 1, g.collectionSel));
        const row = Math.floor(c / poolCols);
        const col = c % poolCols;
        if (lrDir) {
          if (col + lrDir < 0) { A.uiFocus.deckZone = "slots"; A.uiFocus.deckMobileTab = "slots"; g.deckSel = Math.min(8, Math.min(2, row) * 3 + 2); }
          else if (col + lrDir >= poolCols) { A.uiFocus.deckZone = "slots"; A.uiFocus.deckMobileTab = "slots"; g.deckSel = Math.min(8, Math.min(2, row) * 3); }
          else { g.collectionSel = Math.min(CARDS.length - 1, row * poolCols + col + lrDir); }
          A.syncDeckDom();
        } else if (navDir) {
          if (row + navDir < 0) { A.uiFocus.deckZone = "actions"; A.uiFocus.deckActionSel = 0; }
          else if (row + navDir >= poolRows) {
            const acts = A.getDeckActions();
            A.uiFocus.deckZone = "actions";
            A.uiFocus.deckActionSel = Math.max(0, acts.length - 1);
          } else { g.collectionSel = Math.min(CARDS.length - 1, (row + navDir) * poolCols + col); }
          A.syncDeckDom();
        } else if (acceptEdge) {
          const unlockedList = isSeason ? prog.seasonPool : prog.eternalUnlocked;
          if (unlockedList.indexOf(g.collectionSel) < 0) {
            A.engine.setBanner("DRAFT THIS CARD BY PLAYING ROUNDS!", 1.6);
          } else if (isSeason && prog.seasonDeck.length === 0) {
            A.engine.setBanner("PLAY A ROUND TO DRAFT YOUR FIRST CARD!", 1.6);
          } else {
            const targetSlot = isSeason ? Math.min(g.deckSel, prog.seasonDeck.length - 1) : g.deckSel;
            A.engine.setDeckCard(targetSlot, g.collectionSel);
            g.deckSel = targetSlot;
            A.syncDeckDom();
          }
        }
      } else {
        const acts = A.getDeckActions();
        const closeIdx = Math.max(0, acts.length - 1);
        const onClose = acts[A.uiFocus.deckActionSel] && acts[A.uiFocus.deckActionSel].id === "close";
        if (lrDir && acts.length > 0) {
          A.uiFocus.deckActionSel = (A.uiFocus.deckActionSel + lrDir + acts.length) % acts.length;
          A.syncDeckDom();
        } else if (navDir) {
          if (onClose && navDir < 0) { A.uiFocus.deckZone = "slots"; g.deckSel = Math.max(0, Math.min(8, 6 + (g.deckSel % 3))); }
          else if (!onClose && navDir > 0) { A.uiFocus.deckZone = "slots"; g.deckSel = g.deckSel % 3; }
          else if (!onClose && navDir < 0) { A.uiFocus.deckActionSel = closeIdx; }
          else if (onClose && navDir > 0) { A.uiFocus.deckActionSel = 0; }
          A.syncDeckDom();
        } else if (acceptEdge && acts.length > 0) {
          const act = acts[A.uiFocus.deckActionSel];
          if (act.id === "season") { A.engine.setDeckMode("season"); A.uiFocus.deckActionSel = 0; A.syncDeckDom(); }
          else if (act.id === "eternal") { A.engine.setDeckMode("eternal"); A.uiFocus.deckActionSel = 1; A.syncDeckDom(); }
          else if (act.id.charAt(0) === "e") { A.engine.selectEternalDeck(act.idx); A.syncDeckDom(); }
          else if (act.id === "promote") {
            const res = A.engine.promoteSeasonToEternal();
            if (res) { A.engine.setDeckMode("eternal"); A.uiFocus.deckActionSel = 1; }
            A.syncDeckDom();
          } else if (act.id === "save") {
            if (!isSeason) {
              const idx = prog.activeEternalIdx;
              const ed = prog.eternalDecks[idx];
              A.engine.saveEternalDeck(idx, ed ? ed.name : (`Eternal ${idx + 1}`), g.activeDeck);
              A.engine.setBanner(`SAVED ETERNAL DECK E${idx + 1}`, 1.8);
              A.syncDeckDom();
            } else {
              A.saveCurrentDeckToServer();
            }
          } else if (act.id === "close") {
            A.engine.setPhase(g.overlayOrigin || (g.runActive ? "playing" : "title"));
          }
        }
      }
      if (deckEdge || backEdge || pauseEdge) A.engine.setPhase(g.overlayOrigin || (g.runActive ? "playing" : "title"));
    } else if (g.phase === "graph") {
      if (lbEdge || rbEdge) {
        const order = ["loops", "canvas", "scores"];
        const cur = order.indexOf(A.uiFocus.graphMobileTab);
        const next = ((cur < 0 ? 0 : cur) + (rbEdge ? 1 : -1) + order.length) % order.length;
        A.uiFocus.graphMobileTab = order[next];
        A.syncGraphFocus();
        if (A.uiFocus.graphMobileTab === "canvas" && A.lastGraphData) A.drawLoopGraphCanvas(A.lastGraphData);
      } else if (lrDir || navDir) {
        const ordered = A.getOrderedGraphNodes(A.lastGraphData);
        if (ordered.length > 0) {
          const step = lrDir || navDir;
          const curIdx = ordered.findIndex((n) => n.id === A.selectedGraphNodeId);
          const nextIdx = ((curIdx < 0 ? 0 : curIdx) + step + ordered.length) % ordered.length;
          A.selectGraphNode(ordered[nextIdx].id);
        }
      } else if (xEdge) {
        A.syncGraphDom();
      } else if (acceptEdge) {
        const outs = ((A.lastGraphData && A.lastGraphData.edges) || []).filter((e) => e.from === A.selectedGraphNodeId);
        if (outs.length > 0) A.selectGraphNode(outs[0].to);
      }
      if (graphEdge || backEdge || pauseEdge) A.engine.setPhase(g.overlayOrigin || (g.runActive ? "playing" : "title"));
    } else if (g.phase === "controls") {
      if (A.rebindState.active) {
        if (backEdge || ctrlEdge || pauseEdge) {
          A.rebindState = { active: false, mode: null, action: null, slot: -1 };
          A.renderControlsList();
        }
        return;
      }
      if (lbEdge || rbEdge) {
        const tabs = ["touch", "pad", "kb"];
        const cur = tabs.indexOf(A.activeGuideTab);
        A.activeGuideTab = tabs[((cur < 0 ? 0 : cur) + (rbEdge ? 1 : -1) + tabs.length) % tabs.length];
        A.uiFocus.ctrlSel = 0;
        A.uiFocus.ctrlChipSel = 0;
        A.renderControlsList();
        return;
      }
      const items = A.getControlsFocusItems();
      if (navDir && items.length > 0) {
        A.uiFocus.ctrlSel = (A.uiFocus.ctrlSel + navDir + items.length) % items.length;
        A.uiFocus.ctrlChipSel = 0;
        A.syncControlsFocus();
        return;
      }
      if (lrDir && items[A.uiFocus.ctrlSel]) {
        const row = items[A.uiFocus.ctrlSel];
        if (A.activeGuideTab === "touch") {
          const field = row.getAttribute("data-touch-field");
          const spec = A.TOUCH_OPTION_ROWS.find((r) => r[0] === field);
          if (spec) {
            const opts = spec[2];
            const ci = opts.findIndex((o) => o[0] === A.controlConfig.touch[field]);
            A.controlConfig.touch[field] = opts[((ci < 0 ? 0 : ci) + lrDir + opts.length) % opts.length][0];
            A.saveControlConfig();
            A.applyTouchControlConfig();
            A.renderControlsList();
            return;
          }
        } else {
          const subBtns = row.querySelectorAll("button.bb-ctrl-bind-btn, button.bb-ctrl-add-btn, button.bb-ctrl-del-btn");
          if (subBtns.length > 1) {
            A.uiFocus.ctrlChipSel = ((A.uiFocus.ctrlChipSel || 0) + lrDir + subBtns.length) % subBtns.length;
            A.syncControlsFocus();
            return;
          }
        }
      }
      if (acceptEdge && items[A.uiFocus.ctrlSel]) {
        const target = items[A.uiFocus.ctrlSel];
        if (target === A.btnControlsClose) {
          A.engine.setPhase(g.overlayOrigin || (g.runActive ? "playing" : "title"));
        } else if (target === A.btnControlsBlinkBriefing) {
          target.click();
        } else {
          const subBtns = target.querySelectorAll("button.bb-ctrl-bind-btn, button.bb-ctrl-add-btn, button.bb-ctrl-del-btn");
          const b = subBtns[A.uiFocus.ctrlChipSel || 0] || target.querySelector("button.bb-ctrl-opt-btn.bb-ctrl-opt-active") || target.querySelector("button");
          if (b) b.click();
        }
        return;
      }
      if (ctrlEdge || backEdge || pauseEdge) A.engine.setPhase(g.overlayOrigin || (g.runActive ? "playing" : "title"));
    } else if (g.phase === "inventory") {
      if (lbEdge || rbEdge) {
        A.uiFocus.invMobileTab = A.uiFocus.invMobileTab === "bag" ? "hero" : "bag";
        A.syncInventoryDom();
      } else if (lrDir) {
        if (g.bag.length > 0 && (!A.isCompactViewport() || A.uiFocus.invMobileTab === "bag")) {
          A.uiFocus.invMobileTab = "bag";
          g.invSel = (g.invSel + lrDir + g.bag.length) % g.bag.length;
        } else {
          A.uiFocus.invMobileTab = A.uiFocus.invMobileTab === "bag" ? "hero" : "bag";
        }
        A.syncInventoryDom();
      }
      if (navDir && g.bag.length > 0) {
        A.uiFocus.invMobileTab = "bag";
        const step = g.bag.length > 2 ? (navDir * 2) : navDir;
        g.invSel = (g.invSel + step + g.bag.length * 2) % g.bag.length;
        A.syncInventoryDom();
      }
      if (acceptEdge) {
        if (g.bag.length > 0) {
          A.engine.equipBagItem(g.invSel);
          g.invSel = Math.max(0, Math.min(g.invSel, Math.max(0, g.bag.length - 1)));
          A.syncInventoryDom();
        } else A.engine.setPhase("playing");
      }
      if (xEdge && g.bag.length > 0) {
        A.engine.salvageBagItem(g.invSel);
        g.invSel = Math.max(0, Math.min(g.invSel, Math.max(0, g.bag.length - 1)));
        A.syncInventoryDom();
      }
      if (invEdge || backEdge || pauseEdge) A.engine.setPhase("playing");
    } else if (g.phase === "forge") {
      if (A.isCompactViewport()) {
        if (lrDir && g.forgeSel < 4) {
          const row = Math.floor(g.forgeSel / 2);
          const col = g.forgeSel % 2;
          g.forgeSel = row * 2 + ((col + lrDir + 2) % 2);
          A.uiFocus.forgeLastCard = g.forgeSel;
          A.syncForgeDom();
        } else if (navDir) {
          if (g.forgeSel === 4) {
            g.forgeSel = navDir < 0 ? (2 + (A.uiFocus.forgeLastCard % 2)) : (A.uiFocus.forgeLastCard % 2);
          } else {
            const row = Math.floor(g.forgeSel / 2);
            const col = g.forgeSel % 2;
            if (navDir > 0) g.forgeSel = row === 0 ? (2 + col) : 4;
            else g.forgeSel = row === 1 ? col : 4;
            if (g.forgeSel < 4) A.uiFocus.forgeLastCard = g.forgeSel;
          }
          A.syncForgeDom();
        }
      } else {
        if (lrDir && g.forgeSel < 4) {
          g.forgeSel = (g.forgeSel + lrDir + 4) % 4;
          A.uiFocus.forgeLastCard = g.forgeSel;
          A.syncForgeDom();
        } else if (navDir) {
          if (navDir > 0) g.forgeSel = 4;
          else g.forgeSel = A.uiFocus.forgeLastCard;
          A.syncForgeDom();
        }
      }
      if (acceptEdge) {
        if (g.forgeSel === 4) A.engine.setPhase("playing");
        else { A.engine.forgeUpgradeEquipped(g.forgeSel); A.syncForgeDom(); }
      }
      if (backEdge || pauseEdge) A.engine.setPhase("playing");
    } else if (g.phase === "upgrade") {
      if (lbEdge || rbEdge) {
        const cur = g.techSel >= 12 ? A.uiFocus.techLastNode : g.techSel;
        const br = (Math.floor(cur / 4) + (rbEdge ? 1 : -1) + 3) % 3;
        const tr = cur % 4;
        g.techSel = br * 4 + tr;
        A.uiFocus.techLastNode = g.techSel;
        A.syncTechDom();
      } else if (g.techSel >= 12) {
        if (lrDir) { g.techSel = g.techSel === 12 ? 13 : 12; A.syncTechDom(); }
        else if (navDir < 0) { g.techSel = Math.floor(A.uiFocus.techLastNode / 4) * 4 + 3; A.syncTechDom(); }
        else if (navDir > 0) { g.techSel = Math.floor(A.uiFocus.techLastNode / 4) * 4; A.syncTechDom(); }
        else if (acceptEdge) {
          if (g.techSel === 13) { A.engine.respecTechs(); A.syncTechDom(); }
          else A.closeTechTree();
        }
      } else {
        let br = Math.floor(g.techSel / 4);
        let tr = g.techSel % 4;
        if (lrDir) { br = (br + lrDir + 3) % 3; g.techSel = br * 4 + tr; A.uiFocus.techLastNode = g.techSel; A.syncTechDom(); }
        else if (navDir) {
          if (tr + navDir > 3) { A.uiFocus.techLastNode = g.techSel; g.techSel = 12; }
          else if (tr + navDir < 0) { A.uiFocus.techLastNode = g.techSel; g.techSel = 12; }
          else { g.techSel = br * 4 + tr + navDir; A.uiFocus.techLastNode = g.techSel; }
          A.syncTechDom();
        }
        if (acceptEdge) { if (A.engine.canUnlockTech(g.techSel)) A.engine.unlockTech(g.techSel); A.syncTechDom(); }
      }
      if (techEdge || backEdge || pauseEdge) A.closeTechTree();
    } else if (g.phase === "shop") {
      const hasSell = Array.isArray(g.bag) && g.bag.length > 0;
      if (!hasSell && A.uiFocus.shopZone === "sell") A.uiFocus.shopZone = "buy";
      if ((lbEdge || rbEdge) && hasSell) {
        A.uiFocus.shopZone = A.uiFocus.shopZone === "sell" ? "buy" : "sell";
        A.uiFocus.shopSellSel = Math.max(0, Math.min(A.uiFocus.shopSellSel || 0, g.bag.length - 1));
        A.syncShopDom();
      } else if (A.uiFocus.shopZone === "sell" && hasSell) {
        if (lrDir) { A.uiFocus.shopSellSel = ((A.uiFocus.shopSellSel || 0) + lrDir + g.bag.length) % g.bag.length; A.syncShopDom(); }
        else if (navDir < 0) { A.uiFocus.shopZone = "buy"; g.menuSel = A.uiFocus.shopLastCard || 0; A.syncShopDom(); }
        else if (navDir > 0) { A.uiFocus.shopZone = "buy"; g.menuSel = 4; A.syncShopDom(); }
        if (acceptEdge) {
          if (A.engine.salvageBagItem) A.engine.salvageBagItem(A.uiFocus.shopSellSel || 0);
          if (!g.bag.length) { A.uiFocus.shopZone = "buy"; g.menuSel = A.uiFocus.shopLastCard || 0; }
          else A.uiFocus.shopSellSel = Math.max(0, Math.min(A.uiFocus.shopSellSel || 0, g.bag.length - 1));
          A.syncShopDom();
        }
      } else {
        if (A.isCompactViewport()) {
          if (lrDir && g.menuSel < 4) {
            const row = Math.floor(g.menuSel / 2), col = g.menuSel % 2;
            g.menuSel = row * 2 + ((col + lrDir + 2) % 2);
            A.uiFocus.shopLastCard = g.menuSel; A.syncShopDom();
          } else if (navDir) {
            if (g.menuSel === 4) {
              if (navDir < 0 && hasSell) { A.uiFocus.shopZone = "sell"; A.uiFocus.shopSellSel = 0; }
              else g.menuSel = navDir < 0 ? (2 + (A.uiFocus.shopLastCard % 2)) : (A.uiFocus.shopLastCard % 2);
            } else {
              const row = Math.floor(g.menuSel / 2), col = g.menuSel % 2;
              if (navDir > 0 && row === 1 && hasSell) { A.uiFocus.shopZone = "sell"; A.uiFocus.shopSellSel = 0; }
              else { g.menuSel = navDir > 0 ? (row === 0 ? 2 + col : 4) : (row === 1 ? col : 4); if (g.menuSel < 4) A.uiFocus.shopLastCard = g.menuSel; }
            }
            A.syncShopDom();
          }
        } else {
          if (lrDir && g.menuSel < 4) { g.menuSel = (g.menuSel + lrDir + 4) % 4; A.uiFocus.shopLastCard = g.menuSel; A.syncShopDom(); }
          else if (navDir) {
            if (navDir > 0 && g.menuSel < 4 && hasSell) { A.uiFocus.shopZone = "sell"; A.uiFocus.shopSellSel = 0; }
            else if (navDir < 0 && g.menuSel === 4 && hasSell) { A.uiFocus.shopZone = "sell"; A.uiFocus.shopSellSel = 0; }
            else g.menuSel = navDir > 0 ? 4 : A.uiFocus.shopLastCard;
            A.syncShopDom();
          }
        }
        if (acceptEdge) { if (g.menuSel === 4) A.engine.setPhase("playing"); else { A.engine.buyShopSlot(g.menuSel); A.syncShopDom(); } }
      }
      if (backEdge || pauseEdge) A.engine.setPhase("playing");
    } else if (g.phase === "pause") {
      const pBtns = A.getPauseButtons();
      if ((navDir || lrDir) && pBtns.length > 0) { g.menuSel = (g.menuSel + (navDir || lrDir) + pBtns.length) % pBtns.length; A.syncPauseDom(); }
      if (acceptEdge && pBtns[g.menuSel]) { pBtns[g.menuSel].click(); }
      if (backEdge || pauseEdge) A.engine.setPhase("playing");
    } else if (g.phase === "bossDraft") {
      const list = g.pendingDraft || [];
      if (lrDir && list.length > 0) {
        A.uiFocus.draftSel = (A.uiFocus.draftSel + lrDir + list.length) % list.length;
        A.syncBossDraftDom();
      } else if (acceptEdge && list[A.uiFocus.draftSel] !== undefined) {
        A.audio.unlock();
        A.engine.pickBossDraftCard(list[A.uiFocus.draftSel]);
        A.syncPhaseOverlays();
      }
    } else if (g.phase === "victory" || g.phase === "gameover") {
      const hasDraft = Boolean(g.pendingDraft && g.pendingDraft.length > 0 && !g.draftPicked);
      if (A.uiFocus.endZone === "draft" && hasDraft) {
        if (lrDir) {
          A.uiFocus.draftSel = (A.uiFocus.draftSel + lrDir + g.pendingDraft.length) % g.pendingDraft.length;
          A.syncEndDom();
        } else if (navDir > 0) {
          A.uiFocus.endZone = "buttons";
          g.menuSel = 0;
          A.syncEndDom();
        } else if (acceptEdge) {
          A.audio.unlock();
          A.engine.pickDraftCard(g.pendingDraft[A.uiFocus.draftSel]);
          if (g.pendingDraft && g.pendingDraft.length > 0) {
            A.uiFocus.draftSel = 0;
            A.uiFocus.endZone = "draft";
          } else {
            A.uiFocus.endZone = "buttons";
            g.menuSel = 0;
          }
          A.syncEndDom();
        } else if (backEdge) {
          A.engine.setPhase("title");
        }
      } else {
        const endBtns = [A.btnEndRestart, A.btnEndRewardAd, A.btnEndBoss, A.btnEndTitle].filter((b) => b && !b.classList.contains("hidden"));
        if (navDir < 0 && g.menuSel === 0 && hasDraft) {
          A.uiFocus.endZone = "draft";
          A.syncEndDom();
        } else if (navDir && endBtns.length > 0) {
          g.menuSel = (g.menuSel + navDir + endBtns.length) % endBtns.length;
          A.syncEndDom();
        }
        if (acceptEdge && endBtns[g.menuSel]) {
          endBtns[g.menuSel].click();
        }
        if (backEdge) A.engine.setPhase("title");
      }
    }
    if (A.engine.state.phase !== A.lastPhase) A.syncPhaseOverlays();
  }

    A.handleNav = handleNav;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
