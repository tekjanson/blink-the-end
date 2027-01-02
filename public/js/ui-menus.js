(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachUiMenus = function attachUiMenus(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  function getPauseButtons() {
    const devOn = !A.devMode || A.devMode.isEnabled();
    return [A.btnPauseResume, A.btnPauseDeck, A.btnPauseLore, A.btnPauseCodex, A.btnPauseGraph, A.btnPauseTech, A.btnPauseInv, A.btnPauseCtrl, A.btnPauseMusic, A.btnPauseTouch, A.btnPauseTips, A.btnPauseOrient, A.btnPauseAds, A.btnPauseFeedback, A.btnPauseRestart, A.btnPauseTitle]
      .filter((b) => b && (devOn || !b.hasAttribute("data-dev-only")));
  }

  function syncVersionBadges() {
    const ver = A.liveVersion || (A.content && A.content.GAME_VERSION) || window.__BLINK_STATIC_VERSION__ || "3.0.85";
    const label = "v" + String(ver).replace(/^v/i, "");
    if (A.titleVersionBadge) A.titleVersionBadge.textContent = label;
    if (A.pauseVersionBadge) A.pauseVersionBadge.textContent = label;
  }

  function syncPauseDom() {
    syncVersionBadges();
    A.syncPauseMusicLabel();
    A.syncPauseTouchLabel();
    if (A.syncPauseTipsLabel) A.syncPauseTipsLabel();
    if (A.btnPauseDeck) {
      const dkL = !A.engine.hasMechanic("deck");
      A.btnPauseDeck.textContent = dkL ? "DECK [F4 BOSS]" : "DECK [K]";
      A.btnPauseDeck.classList.toggle("bb-menu-locked", dkL);
      if (!A.btnPauseDeck.dataset.boundLockBanner) {
        A.btnPauseDeck.dataset.boundLockBanner = "1";
        A.btnPauseDeck.addEventListener("click", () => {
          if (!A.engine.hasMechanic("deck") && A.showMenuBanner) {
            A.showMenuBanner("LOCKED — BEAT FLOOR 4 BOSS TO UNLOCK YOUR DECK!", 2500);
          }
        });
      }
    }
    if (A.btnPauseTech) {
      const tkL = !A.engine.hasMechanic("techForge");
      A.btnPauseTech.textContent = tkL ? "TECH [F5 BOSS]" : "TECH [T]";
      A.btnPauseTech.classList.toggle("bb-menu-locked", tkL);
      if (!A.btnPauseTech.dataset.boundLockBanner) {
        A.btnPauseTech.dataset.boundLockBanner = "1";
        A.btnPauseTech.addEventListener("click", () => {
          if (!A.engine.hasMechanic("techForge") && A.showMenuBanner) {
            A.showMenuBanner("LOCKED — BEAT FLOOR 5 BOSS TO UNLOCK TECH TREE!", 2500);
          }
        });
      }
    }
    if (A.syncOrientationLabels) A.syncOrientationLabels();
    A.syncPauseAdsLabel();
    const btns = getPauseButtons();
    if (A.engine.state.menuSel >= btns.length) A.engine.state.menuSel = 0;
    btns.forEach((b, i) => b.classList.toggle("bb-sel", i === A.engine.state.menuSel));
    A.ensureVisible(btns[A.engine.state.menuSel]);
  }

  function submitScoreIfNeeded() {
    const g = A.engine.state;
    if (g.scoreSubmitted) return;
    g.scoreSubmitted = true;
    A.apiFetch("./api/scores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        player: HEROES[g.heroIdx].name, hero: HEROES[g.heroIdx].id, mode: "blink-v8",
        wave: g.floorNum, score: g.score, kills: g.kills, bonks: g.backstabs,
        strategistDefeated: g.strategistDefeated, mrDataDefeated: g.strategistDefeated,
        retryAssisted: (g.floorRetries || 0) > 0,
        durationSec: Math.round(g.time), weapons: [SIDEARMS[A.engine.currentGunId()].name],
        perks: TECHS.filter((_, idx) => g.techs[idx]).map((e) => e.name),
      }),
    }).catch(() => {});
  }

  function syncBossDraftDom() {
    const g = A.engine.state;
    if (!A.bossDraftCards || !A.bossDraftHeader) return;
    A.bossDraftHeader.textContent = `PICK YOUR FIRST CARD FOR FLOOR ${Math.min(MAX_FLOORS, g.floorNum + 1)} [L/R + A]`;
    A.clearEl(A.bossDraftCards);
    const list = g.pendingDraft || [];
    if (A.uiFocus.draftSel >= list.length) A.uiFocus.draftSel = 0;
    list.forEach((cid, i) => {
      const cd = CARDS[cid] || CARDS[0];
      const isSel = i === A.uiFocus.draftSel;
      const btn = A.el("button", {
        type: "button",
        className: `bb-draft-card bb-card-type-${cd.type}${isSel ? " bb-draft-sel" : ""}`,
        "aria-label": `Draft starter card ${cd.name}`,
      }, [
        A.el("div", { className: "bb-card-tag", textContent: `${CARD_TYPE_NAMES[cd.type]} | ${TAG_NAMES[cd.tag]}` }),
        A.makeCardArtCanvas(cd.iconCol, cd.iconRow, 56),
        A.el("div", { className: "bb-card-name", textContent: cd.name }),
        A.el("div", { className: "bb-card-desc", textContent: cd.shortDesc }),
      ]);
      btn.addEventListener("click", () => {
        A.audio.unlock();
        A.engine.pickBossDraftCard(cid);
        syncPhaseOverlays();
      });
      A.bossDraftCards.appendChild(btn);
      if (isSel) A.ensureVisible(btn);
    });
  }

  function syncEndDom() {
    const g = A.engine.state;
    const season = getSeasonInfo();
    A.endTitle.textContent = g.phase === "victory" ? "THE STEWARD AI SILENCED!" : "RUN ENDED";
    A.endTitle.className = `bb-ctrl-title ${g.phase === "victory" ? "bb-gold-text" : "bb-c-red"}`;
    const ul = A.engine.getEffectiveUnlockLevel();
    const deckTxt = g.deckMode === "season"
      ? (A.engine.hasMechanic("deck") ? `${season.seasonId} ${g.progression.seasonDeck.length}/9` : `RANK ${ul}/9`)
      : "ETERNAL";
    A.endStats.textContent = `F${g.floorNum}  |  Score ${g.score}  |  ${deckTxt}`;
    if (A.endProgStrip) A.renderProgStrip(A.endProgStrip, ul);
    let focusTargetEl = null;
    if (A.endDraftWrap && A.endDraftCards && A.endDraftHeader) {
      if (g.pendingDraft && g.pendingDraft.length > 0 && !g.draftPicked) {
        A.endDraftWrap.classList.remove("hidden");
        const leftTag = (g.draftsRemaining || 1) > 1 ? ` (${g.draftsRemaining} LEFT)` : "";
        A.endDraftHeader.textContent = `PICK 1 CARD FOR ${season.seasonId} DECK (${g.progression.seasonDeck.length}/9)${leftTag} [L/R + A]`;
        A.clearEl(A.endDraftCards);
        if (A.uiFocus.draftSel >= g.pendingDraft.length) A.uiFocus.draftSel = 0;
        g.pendingDraft.forEach((cid, i) => {
          const cd = CARDS[cid] || CARDS[0];
          const isSel = A.uiFocus.endZone === "draft" && i === A.uiFocus.draftSel;
          const btn = A.el("button", {
            type: "button",
            className: `bb-draft-card bb-card-type-${cd.type}${isSel ? " bb-draft-sel" : ""}`,
            "aria-label": `Draft ${cd.name}`,
          }, [
            A.el("div", { className: "bb-card-tag", textContent: `${CARD_TYPE_NAMES[cd.type]} | ${TAG_NAMES[cd.tag]}` }),
            A.makeCardArtCanvas(cd.iconCol, cd.iconRow, 56),
            A.el("div", { className: "bb-card-name", textContent: cd.name }),
            A.el("div", { className: "bb-card-desc", textContent: cd.shortDesc }),
          ]);
          btn.addEventListener("click", () => {
            A.audio.unlock();
            A.engine.pickDraftCard(cid);
            if (g.pendingDraft && g.pendingDraft.length > 0) {
              A.uiFocus.draftSel = 0;
              A.uiFocus.endZone = "draft";
            } else {
              A.uiFocus.endZone = "buttons";
              g.menuSel = 0;
            }
            syncEndDom();
          });
          A.endDraftCards.appendChild(btn);
          if (isSel) focusTargetEl = btn;
        });
      } else if (g.lastRunRewardText) {
        A.endDraftWrap.classList.remove("hidden");
        A.endDraftHeader.textContent = g.lastRunRewardText;
        A.clearEl(A.endDraftCards);
        A.uiFocus.endZone = "buttons";
      } else {
        A.endDraftWrap.classList.add("hidden");
        A.uiFocus.endZone = "buttons";
      }
    }
    const btnEndRetry = document.getElementById("btnEndRetryFloor");
    if (btnEndRetry) {
      const canRetry = g.phase === "gameover" && (g.runRule === "retry-floor" || A.runRulePref === "retry-floor") && Boolean(g.floorEntrySnapshot);
      btnEndRetry.classList.toggle("hidden", !canRetry);
      if (canRetry) btnEndRetry.textContent = "RETRY FLOOR " + String(g.floorEntrySnapshot.floorNum || g.floorNum);
      if (A.btnEndTitle) A.btnEndTitle.textContent = canRetry ? "SAVE & TITLE" : "TITLE";
      if (!btnEndRetry.dataset.boundRetry) {
        btnEndRetry.dataset.boundRetry = "1";
        btnEndRetry.addEventListener("click", () => {
          A.audio.unlock();
          if (A.engine.retryCurrentFloor && A.engine.retryCurrentFloor()) syncPhaseOverlays();
        });
      }
    }
    const endBtns = [btnEndRetry, A.btnEndRestart, A.btnEndBoss, A.btnEndTitle].filter((b) => b && !b.classList.contains("hidden"));
    if (endBtns.length > 0 && g.menuSel >= endBtns.length) g.menuSel = 0;
    endBtns.forEach((b, i) => {
      const active = A.uiFocus.endZone === "buttons" && i === g.menuSel;
      b.classList.toggle("bb-sel", active);
      if (active) focusTargetEl = b;
    });
    if (focusTargetEl) A.ensureVisible(focusTargetEl);
    submitScoreIfNeeded();
  }

  function syncPhaseOverlays() {
    const g = A.engine.state;
    const ph = g.phase;
    const enteredNewPhase = ph !== A.lastPhase;
    if (enteredNewPhase) {
      if (ph === "title") {
        const tb = A.getTitleButtons();
        g.menuSel = Math.max(0, Math.min(tb.length - 1, g.menuSel));
        g.titleIdleT = 0;
      } else if (ph === "pause") {
        g.menuSel = 0;
      } else if (ph === "bossDraft") {
        A.uiFocus.draftSel = 0;
      } else if (ph === "victory" || ph === "gameover") {
        A.uiFocus.draftSel = 0;
        g.menuSel = 0;
        A.uiFocus.endZone = (g.pendingDraft && g.pendingDraft.length > 0 && !g.draftPicked) ? "draft" : "buttons";
      } else if (ph === "deck") {
        A.uiFocus.deckZone = (g.deckMode === "season" && g.progression.seasonDeck.length === 0) ? "actions" : "slots";
        A.uiFocus.deckActionSel = 0;
      } else if (ph === "lore") {
        if (A.lastPhase !== "cutscene") {
          g.loreTab = -1;
          g.loreSel = 0;
          A.uiFocus.loreZone = "relics";
          A.uiFocus.loreMobileTab = "relics";
        }
      } else if (ph === "graph") {
        A.uiFocus.graphSel = 1;
        A.uiFocus.graphMobileTab = A.isCompactViewport() ? "loops" : "canvas";
      } else if (ph === "cutscene") {
        A.uiFocus.csSel = 0;
      } else if (ph === "shop") {
        A.uiFocus.shopLastCard = Math.min(3, Math.max(0, g.menuSel < 4 ? g.menuSel : 0));
        A.uiFocus.shopZone = "buy";
        A.uiFocus.shopSellSel = 0;
      } else if (ph === "inventory") {
        g.invSel = Math.max(0, Math.min(g.invSel || 0, Math.max(0, (g.bag && g.bag.length ? g.bag.length - 1 : 0))));
      } else if (ph === "playing") {
        if (typeof document !== "undefined" && document.activeElement && typeof document.activeElement.blur === "function" && document.activeElement !== document.body) {
          try { document.activeElement.blur(); } catch (_b) {}
        }
      } else if (ph === "forge") {
        A.uiFocus.forgeLastCard = Math.min(3, Math.max(0, g.forgeSel < 4 ? g.forgeSel : 0));
      } else if (ph === "upgrade") {
        A.uiFocus.techLastNode = Math.min(11, Math.max(0, g.techSel < 12 ? g.techSel : 0));
      }
    }
    A.titleOverlay.classList.toggle("hidden", ph !== "title");
    A.inventoryOverlay.classList.toggle("hidden", ph !== "inventory");
    A.forgeOverlay.classList.toggle("hidden", ph !== "forge");
    A.controlsOverlay.classList.toggle("hidden", ph !== "controls");
    A.shopOverlay.classList.toggle("hidden", ph !== "shop");
    A.upgradeOverlay.classList.toggle("hidden", ph !== "upgrade");
    A.deckOverlay.classList.toggle("hidden", ph !== "deck");
    A.graphOverlay.classList.toggle("hidden", ph !== "graph");
    A.cutsceneOverlay.classList.toggle("hidden", ph !== "cutscene");
    if (ph !== "cutscene") A.stopCutsceneVideo();
    A.loreOverlay.classList.toggle("hidden", ph !== "lore");
    if (A.codexOverlay) A.codexOverlay.classList.toggle("hidden", ph !== "codex");
    if (A.journalNoteOverlay) A.journalNoteOverlay.classList.toggle("hidden", ph !== "journalNote");
    const useB2ePause = Boolean(ph === "pause" && A.b2eMenu && A.openB2eMenu);
    A.pauseOverlay.classList.toggle("hidden", ph !== "pause" || useB2ePause);
    if (ph !== "pause" && ph !== "title" && A.b2eMenu && A.b2eMenu.getState && A.b2eMenu.getState().open && A.closeB2eMenu) {
      A.closeB2eMenu();
    }
    if (A.bossDraftOverlay) A.bossDraftOverlay.classList.toggle("hidden", ph !== "bossDraft");
    A.endOverlay.classList.toggle("hidden", ph !== "victory" && ph !== "gameover");
    if (ph === "title") A.syncTitleDom();
    else if (ph === "inventory") A.syncInventoryDom();
    else if (ph === "forge") A.syncForgeDom();
    else if (ph === "shop") A.syncShopDom();
    else if (ph === "upgrade") A.syncTechDom();
    else if (ph === "deck") A.syncDeckDom();
    else if (ph === "graph") A.syncGraphDom();
    else if (ph === "cutscene") A.syncCutsceneDom();
    else if (ph === "lore") A.syncLoreDom();
    else if (ph === "codex" && A.syncCodexDom) A.syncCodexDom();
    else if (ph === "journalNote") A.syncJournalNoteDom();
    else if (ph === "bossDraft") syncBossDraftDom();
    else if (ph === "controls") {
      if (enteredNewPhase && A.isTouchUiActive() && A.activeGuideTab === "pad" && !A.padInputSeen) {
        A.activeGuideTab = "touch";
      }
      A.rebindState = { active: false, mode: null, action: null };
      A.uiFocus.ctrlSel = 0;
      A.renderControlsList();
    }
    else if (ph === "pause") {
      if (A.saveMidRun) A.saveMidRun();
      syncPauseDom();
      if (useB2ePause) A.openB2eMenu("root");
    }
    else if (ph === "victory" || ph === "gameover") {
      if (enteredNewPhase && A.adManager && A.adManager.recordRunCompleted) A.adManager.recordRunCompleted();
      const preserveRetry = ph === "gameover" && (g.runRule === "retry-floor" || A.runRulePref === "retry-floor") && Boolean(g.floorEntrySnapshot);
      if (preserveRetry) {
        if (A.saveMidRun) A.saveMidRun();
      } else {
        if (A.clearSavedRun) A.clearSavedRun();
      }
      syncEndDom();
    }
    if (A.syncTitleSubmenus) A.syncTitleSubmenus();
    if (A.adManager) {
      A.adManager.syncBanner(A.adBannerSlot, ph === "title" || ph === "gameover" || ph === "victory");
    }
    if (ph !== "playing") {
      A.mapExpanded = false;
      A.touchHitHeld = false;
      A.touchJumpHeld = false;
      A.touchBlinkHeld = false;
    }
    A.syncGameMusic();
    const rmB = A.engine.curRoom ? A.engine.curRoom() : null;
    const biMode = (ph === "playing" && rmB && !rmB.cleared && g.enemies.length > 0)
      ? (rmB.type === ROOM_BOSS ? "boss" : "battle")
      : "idle";
    A.lastCombatAudioMode = biMode;
    A.audio.setBeatIntensity(biMode);
    A.lastPhase = ph;
    syncVersionBadges();
    if (A.syncVoiceBugHud) A.syncVoiceBugHud();
  }

    A.syncVersionBadges = syncVersionBadges;
    A.getPauseButtons = getPauseButtons;
    A.syncPauseDom = syncPauseDom;
    A.submitScoreIfNeeded = submitScoreIfNeeded;
    A.syncBossDraftDom = syncBossDraftDom;
    A.syncEndDom = syncEndDom;
    A.syncPhaseOverlays = syncPhaseOverlays;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
