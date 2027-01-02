(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachUiStory = function attachUiStory(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  A.lastActiveVideoSrc = "";
  A.cutsceneMuted = false;
  A.cutsceneNeedTapSound = false;
  A.lastCsId = -1;
  A.cutsceneBeatFloor = 0;

  function updateCsMuteBtn() {
    if (!A.btnCsMute) return;
    if (A.cutsceneNeedTapSound) {
      A.btnCsMute.textContent = "TAP FOR SOUND";
      A.btnCsMute.classList.add("bb-cs-muted");
    } else if (A.cutsceneMuted) {
      A.btnCsMute.textContent = "MUTED";
      A.btnCsMute.classList.add("bb-cs-muted");
    } else {
      A.btnCsMute.textContent = "SOUND ON";
      A.btnCsMute.classList.remove("bb-cs-muted");
    }
    A.btnCsMute.classList.toggle("bb-sel", A.uiFocus.csSel === 1);
  }

  function speakerClassFor(name) {
    const u = String(name || "").toUpperCase();
    if (u.indexOf("M-09") >= 0 || u.indexOf("MOTH") >= 0 || u.indexOf("PIPPIN") >= 0) return "bb-spk-pippin";
    if (u.indexOf("STEWARD") >= 0 || u.indexOf("STRATEGIST") >= 0) return "bb-spk-boss";
    if (u.indexOf("ARTHUR") >= 0 || u.indexOf("WATCHER") >= 0 || u.indexOf("KNIGHT") >= 0) return "bb-spk-knight";
    if (u.indexOf("LEXI") >= 0 || u.indexOf("DR. MILLER") >= 0 || u.indexOf("ARCHIVE") >= 0 || u.indexOf("CORE LOG") >= 0 || u.indexOf("CADET") >= 0 || u.indexOf("LOG") >= 0) return "bb-spk-cadet";
    return "bb-spk-spark";
  }

  function portraitForSpeaker(name) {
    const u = String(name || "").toUpperCase();
    if (u.indexOf("MARCY") >= 0 || u.indexOf("DRIFT") >= 0) return { src: "./assets/portrait-marcy-hd.png", fb: "./assets/hero-glass-phantom.png", alt: "Marcy" };
    if (u.indexOf("ARTHUR") >= 0 || u.indexOf("BREACHER") >= 0) return { src: "./assets/hero-bonk-knight.png", fb: "./assets/hero-bonk-knight.png", alt: "Arthur" };
    if (u.indexOf("STEWARD") >= 0 || u.indexOf("WARDEN") >= 0 || u.indexOf("STRATEGIST") >= 0) return { src: "./assets/boss-mr-data.png", fb: "./assets/boss-mr-data.png", alt: "The Steward AI" };
    if (u.indexOf("LEXI") >= 0) return { src: "./assets/hero-auto-striker.png", fb: "./assets/hero-auto-striker.png", alt: "Lexi" };
    if (u.indexOf("MILLER") >= 0) return { src: "./assets/hero-data-breaker.png", fb: "./assets/hero-data-breaker.png", alt: "Dr. Miller" };
    if (u.indexOf("M-09") >= 0 || u.indexOf("MOTH") >= 0) return { src: "./assets/hero-tater-engineer.png", fb: "./assets/hero-glass-phantom.png", alt: "M-09 Moth" };
    return { src: "./assets/portrait-marcy-hd.png", fb: "./assets/hero-glass-phantom.png", alt: String(name || "Speaker") };
  }

  function syncCutsceneSpeakerPortrait(speakerName) {
    if (typeof document === "undefined" || !A.cutsceneOverlay) return;
    const dlg = A.cutsceneOverlay.querySelector(".bb-cs-dialogue");
    if (!dlg) return;
    let wrap = dlg.querySelector(".bb-cs-portrait-wrap");
    let img = document.getElementById("cutscenePortrait");
    if (!wrap) {
      wrap = A.el("div", { className: "bb-cs-portrait-wrap" }, [
        img = A.el("img", { id: "cutscenePortrait", className: "bb-cs-portrait", alt: "" }),
      ]);
      dlg.insertBefore(wrap, dlg.firstChild);
      dlg.classList.add("bb-cs-has-portrait");
    }
    if (!img) return;
    const spec = portraitForSpeaker(speakerName);
    wrap.className = "bb-cs-portrait-wrap " + speakerClassFor(speakerName);
    if (img.dataset.bbPortSrc !== spec.src) {
      img.dataset.bbPortSrc = spec.src;
      img.dataset.bbPortFb = "0";
      img.onerror = function () {
        if (img.dataset.bbPortFb === "1") return;
        img.dataset.bbPortFb = "1";
        img.src = spec.fb;
      };
      img.src = spec.src;
    }
    img.alt = spec.alt;
  }

  function tryPlayCutsceneVideo(cs) {
    if (!A.cutsceneVideo || !cs || !cs.videoSrc) return;
    A.cutsceneVideo.muted = A.cutsceneMuted;
    A.cutsceneVideo.volume = 0.92;
    try {
      const pr = A.cutsceneVideo.play();
      if (pr && typeof pr.catch === "function") {
        pr.catch(() => {
          // Browser autoplay gate: fall back to muted play & prompt user to tap for sound
          if (!A.cutsceneMuted && A.engine.state.phase === "cutscene") {
            A.cutsceneVideo.muted = true;
            A.cutsceneNeedTapSound = true;
            updateCsMuteBtn();
            try {
              const pr2 = A.cutsceneVideo.play();
              if (pr2 && typeof pr2.catch === "function") pr2.catch(() => {});
            } catch (e2) {}
          }
        });
      }
    } catch (e) {}
  }

  function seekCutsceneBeat() {
    const g = A.engine.state;
    const cs = CUTSCENES[g.cutsceneId];
    if (!A.cutsceneVideo || !cs || !Array.isArray(cs.beatTimes)) return;
    const targetT = cs.beatTimes[g.cutsceneBeat];
    if (typeof targetT === "number" && Number.isFinite(targetT)) {
      try {
        if (Math.abs((A.cutsceneVideo.currentTime || 0) - targetT) > 0.6) {
          A.cutsceneVideo.currentTime = targetT;
        }
      } catch (e) {}
    }
  }

  function advanceCutsceneAction() {
    const g = A.engine.state;
    const prevId = g.cutsceneId;
    if (A.cutsceneNeedTapSound && A.cutsceneVideo) {
      A.cutsceneNeedTapSound = false;
      A.cutsceneMuted = false;
      A.cutsceneVideo.muted = false;
      updateCsMuteBtn();
    }
    A.engine.advanceCutscene();
    if (A.engine.state.phase === "cutscene") {
      if (A.engine.state.cutsceneId === prevId) {
        A.cutsceneBeatFloor = A.engine.state.cutsceneBeat;
        seekCutsceneBeat();
      } else {
        A.cutsceneBeatFloor = 0;
      }
    }
    A.syncPhaseOverlays();
  }

  function stopCutsceneVideo() {
    if (!A.cutsceneVideo) return;
    try { A.cutsceneVideo.pause(); } catch (e) {}
    A.cutsceneVideo.ontimeupdate = null;
    A.cutsceneVideo.onseeked = null;
    A.cutsceneVideo.onended = null;
    if (A.lastActiveVideoSrc) {
      A.cutsceneVideo.removeAttribute("src");
      try { A.cutsceneVideo.load(); } catch (e) {}
      A.lastActiveVideoSrc = "";
    }
    A.lastCsId = -1;
    A.cutsceneBeatFloor = 0;
    A.cutsceneNeedTapSound = false;
    A.cutsceneVideo.classList.add("hidden");
  }

  function syncCutsceneDom() {
    const g = A.engine.state;
    const cs = CUTSCENES[g.cutsceneId] || CUTSCENES[0];
    const beat = cs.beats[Math.min(g.cutsceneBeat, cs.beats.length - 1)] || cs.beats[0];
    const poster = cs.posterSrc || (`./assets/${cs.imageKey}.jpg`);
    if (A.cutsceneImg) {
      A.cutsceneImg.src = poster;
      A.cutsceneImg.classList.remove("hidden");
    }
    if (A.cutsceneVideo && cs.videoSrc) {
      A.cutsceneVideo.loop = !g.cutsceneReel;
      A.cutsceneVideo.muted = A.cutsceneMuted || A.cutsceneNeedTapSound;
      A.cutsceneVideo.volume = 0.92;
      const syncBeatFromVideo = () => {
        if (A.engine.state.phase !== "cutscene") return;
        if (!A.cutsceneVideo || A.cutsceneVideo.readyState < 1) return;
        const curCs = CUTSCENES[A.engine.state.cutsceneId];
        if (!curCs || !Array.isArray(curCs.beatTimes) || curCs.beatTimes.length < 2) return;
        const ct = A.cutsceneVideo.currentTime || 0;
        // Row 122: Reset floor cleanly when looping video wraps back to 0, and sync tightly to speech starts
        if (ct < 0.45 && A.engine.state.cutsceneBeat > 0 && !A.engine.state.cutsceneReel) {
          A.cutsceneBeatFloor = 0;
          A.engine.state.cutsceneBeat = 0;
          syncCutsceneDom();
          return;
        }
        let syncedBeat = 0;
        for (let bi = 0; bi < curCs.beatTimes.length; bi += 1) {
          if (ct >= curCs.beatTimes[bi] - 0.05) syncedBeat = bi;
        }
        if (syncedBeat !== A.engine.state.cutsceneBeat && syncedBeat >= A.cutsceneBeatFloor && syncedBeat < curCs.beats.length) {
          A.engine.state.cutsceneBeat = syncedBeat;
          syncCutsceneDom();
        }
      };
      A.cutsceneVideo.ontimeupdate = syncBeatFromVideo;
      A.cutsceneVideo.onseeked = syncBeatFromVideo;
      A.cutsceneVideo.onended = () => {
        if (A.engine.state.phase === "cutscene" && A.engine.state.cutsceneReel) {
          const curCs = CUTSCENES[A.engine.state.cutsceneId];
          if (curCs && Array.isArray(curCs.beats)) {
            A.engine.state.cutsceneBeat = curCs.beats.length - 1;
          }
          A.engine.advanceCutscene();
          A.syncPhaseOverlays();
        }
      };
      if (A.lastActiveVideoSrc !== cs.videoSrc || A.lastCsId !== g.cutsceneId) {
        A.lastActiveVideoSrc = cs.videoSrc;
        A.lastCsId = g.cutsceneId;
        A.cutsceneBeatFloor = g.cutsceneBeat || 0;
        A.cutsceneMuted = false;
        A.cutsceneNeedTapSound = false;
        A.cutsceneVideo.muted = false;
        A.cutsceneVideo.poster = poster;
        A.cutsceneVideo.src = cs.videoSrc;
        A.cutsceneVideo.classList.remove("hidden");
        A.cutsceneVideo.onerror = () => {
          A.cutsceneVideo.classList.add("hidden");
          if (A.cutsceneImg) A.cutsceneImg.classList.remove("hidden");
        };
        A.cutsceneVideo.oncanplay = () => {
          if (A.engine.state.phase === "cutscene" && A.lastActiveVideoSrc === cs.videoSrc) {
            A.cutsceneVideo.classList.remove("hidden");
          }
        };
        tryPlayCutsceneVideo(cs);
      }
    } else {
      stopCutsceneVideo();
    }
    if (A.cutsceneTitle) A.cutsceneTitle.textContent = cs.title;
    const reelPos = Math.max(0, A.STORY_CUTSCENE_ORDER.indexOf(g.cutsceneId));
    if (A.cutsceneSub) A.cutsceneSub.textContent = g.cutsceneReel ? `REEL ${reelPos + 1}/${A.STORY_CUTSCENE_ORDER.length}  |  ${cs.subtitle}` : cs.subtitle;
    if (A.cutsceneSpeaker) {
      A.cutsceneSpeaker.textContent = beat.speaker;
      A.cutsceneSpeaker.className = "bb-cs-speaker " + speakerClassFor(beat.speaker);
    }
    syncCutsceneSpeakerPortrait(beat.speaker);
    if (A.cutsceneDots) A.cutsceneDots.textContent = `${g.cutsceneBeat + 1} / ${cs.beats.length}`;
    if (A.cutsceneText) A.cutsceneText.textContent = beat.text;
    const isLastBeat = g.cutsceneBeat + 1 >= cs.beats.length;
    if (A.btnCsNext) {
      if (isLastBeat && g.cutsceneReel && reelPos + 1 < A.STORY_CUTSCENE_ORDER.length) {
        A.btnCsNext.textContent = `NEXT EP (${reelPos + 2}/${A.STORY_CUTSCENE_ORDER.length}) [A]`;
      } else if (isLastBeat) {
        A.btnCsNext.textContent = "FINISH [A]";
      } else {
        A.btnCsNext.textContent = "NEXT [A]";
      }
      A.btnCsNext.classList.toggle("bb-sel", A.uiFocus.csSel === 0);
    }
    updateCsMuteBtn();
    if (A.btnCsSkip) A.btnCsSkip.classList.toggle("bb-sel", A.uiFocus.csSel === 2);
  }

  A.LORE_TABS = [-1, 0, 1, 2, 3, 4, 5];

  function syncJournalNoteDom() {
    const note = A.engine.state.activeJournalNote;
    if (!note || !note.relic) return;
    const r = note.relic;
    if (A.journalNoteMeta) {
      A.journalNoteMeta.textContent = (note.isNew ? "NEW FIELD JOURNAL NOTE" : "FIELD JOURNAL NOTE RE-READ") + "  |  FLOOR " + String(note.floorNum || 1) + "  |  D" + String(r.difficultyMin);
    }
    if (A.journalNoteTitle) A.journalNoteTitle.textContent = r.title;
    if (A.journalNoteByline) {
      const bits = [];
      if (r.author) bits.push("Written by " + r.author);
      if (r.location) bits.push(r.location);
      if (r.dateTag) bits.push(r.dateTag);
      A.journalNoteByline.textContent = bits.join("  •  ");
    }
    if (A.journalNoteBody) A.journalNoteBody.textContent = r.story;
    if (A.journalNoteReward) {
      A.journalNoteReward.textContent = note.powerup
        ? ("Boost Applied: " + note.powerup.name + " (" + note.powerup.desc + ")")
        : "Saved to Field Journal [L]";
    }
    if (A.btnJournalClose) {
      A.btnJournalClose.classList.add("bb-sel");
      A.ensureVisible(A.btnJournalClose);
    }
  }

  function syncLoreDom() {
    const g = A.engine.state;
    if (A.loreHeader) A.loreHeader.textContent = `FIELD JOURNAL  |  ${LORE_RELICS.length} NOTES (${g.loreUnlocked.length} FOUND)  |  ${CUTSCENES.length} CHAPTERS`;
    if (A.uiFocus.loreZone === "cutscenes") A.uiFocus.loreMobileTab = "details";
    else if (A.uiFocus.loreZone === "relics") A.uiFocus.loreMobileTab = "relics";
    const loreGridEl = A.loreOverlay ? A.loreOverlay.querySelector(".bb-lore-grid") : null;
    if (loreGridEl) {
      loreGridEl.classList.toggle("bb-lore-tab-relics", A.uiFocus.loreMobileTab !== "details");
      loreGridEl.classList.toggle("bb-lore-tab-details", A.uiFocus.loreMobileTab === "details");
    }
    A.setMobileTab(A.uiFocus.loreMobileTab === "details" ? A.btnLoreTabDetails : A.btnLoreTabRelics, [A.btnLoreTabRelics, A.btnLoreTabDetails]);
    let focusTargetEl = null;
    if (A.btnLorePlayAll) {
      const isPlayAllSel = A.uiFocus.loreZone === "playall";
      A.btnLorePlayAll.classList.toggle("bb-sel", isPlayAllSel);
      if (isPlayAllSel) focusTargetEl = A.btnLorePlayAll;
    }
    if (A.loreDiffTabs) {
      A.clearEl(A.loreDiffTabs);
      A.LORE_TABS.forEach((tabVal) => {
        const label = tabVal === -1 ? `ALL (${LORE_RELICS.length})` : `D${tabVal}`;
        const btn = A.el("button", {
          type: "button",
          className: `bb-preset-tab${g.loreTab === tabVal ? " bb-sel" : ""}`,
          textContent: label,
        });
        btn.addEventListener("click", () => { g.loreTab = tabVal; g.loreSel = 0; A.uiFocus.loreZone = "relics"; syncLoreDom(); });
        A.loreDiffTabs.appendChild(btn);
      });
    }
    const tierRelics = g.loreTab === -1 ? LORE_RELICS : LORE_RELICS.filter((r) => r.difficultyMin === g.loreTab);
    if (g.loreSel >= tierRelics.length) g.loreSel = Math.max(0, tierRelics.length - 1);
    if (A.loreListHeader) {
      A.loreListHeader.textContent = g.loreTab === -1
        ? `ALL ${LORE_RELICS.length} LORE CHRONICLES (D0 - D5)`
        : `D${g.loreTab} LORE CHRONICLES (${tierRelics.length} ENTRIES)`;
    }
    if (A.loreRelicList) {
      A.clearEl(A.loreRelicList);
      tierRelics.forEach((r, idx) => {
        const un = g.loreUnlocked.includes(r.id);
        const isSel = A.uiFocus.loreZone === "relics" && g.loreSel === idx;
        const byline = [r.author, r.location, r.dateTag].filter(Boolean).join(" · ");
        const card = A.el("button", {
          type: "button",
          className: `bb-lore-card${un ? " bb-unlocked" : ""}${isSel ? " bb-sel" : ""}`,
        }, [
          A.el("div", { className: "bb-lore-card-title", textContent: `D${r.difficultyMin} · ${r.floorHint}: ${r.title}` }),
          A.el("div", { className: "bb-lore-card-sub", textContent: `${byline ? byline : r.subtitle}  |  ${un ? "★ FOUND IN RUN" : "ARCHIVE"}` }),
          A.el("div", { className: "bb-lore-card-story", textContent: r.story }),
        ]);
        card.addEventListener("click", () => {
          g.loreSel = idx;
          if (A.isCompactViewport()) {
            A.uiFocus.loreZone = "cutscenes";
            if (typeof r.cutsceneId === "number") A.uiFocus.loreCsSel = r.cutsceneId;
            A.uiFocus.loreMobileTab = "details";
          } else {
            A.uiFocus.loreZone = "relics";
          }
          syncLoreDom();
        });
        A.loreRelicList.appendChild(card);
        if (isSel) focusTargetEl = card;
      });
    }
    const sel = tierRelics[Math.min(g.loreSel, Math.max(0, tierRelics.length - 1))] || LORE_RELICS[0];
    const selUn = g.loreUnlocked.includes(sel.id);
    const selByline = [sel.author, sel.location, sel.dateTag].filter(Boolean).join("  •  ");
    if (A.loreDetailMeta) A.loreDetailMeta.textContent = `${selByline ? selByline : sel.subtitle.toUpperCase()}  |  D${sel.difficultyMin} · ${sel.floorHint}`;
    if (A.loreDetailTitle) A.loreDetailTitle.textContent = sel.title;
    if (A.loreDetailStory) A.loreDetailStory.textContent = sel.story;
    if (A.loreDetailBonus) {
      A.loreDetailBonus.textContent = selUn
        ? `Floor Power-Up Boost: ${sel.powerupTag} (Discovered in run!)`
        : `Floor Boost: ${sel.powerupTag} (Collect in Sky-Vault on D${sel.difficultyMin}+ for +1 Tech Point)`;
    }
    if (A.btnLoreWatchCs) {
      const targetCsId = typeof sel.cutsceneId === "number" ? sel.cutsceneId : 5 + (sel.difficultyMin || 0);
      const targetCs = CUTSCENES[targetCsId];
      const watchLbl = targetCs ? targetCs.title.split(":")[0].trim() : `CHAPTER ${sel.difficultyMin + 1}`;
      A.btnLoreWatchCs.textContent = `WATCH ${watchLbl}`;
      A.btnLoreWatchCs.onclick = () => {
        A.audio.unlock();
        A.uiFocus.loreZone = "cutscenes";
        A.uiFocus.loreCsSel = targetCsId;
        A.engine.startCutscene(targetCsId, "lore", true);
        A.syncPhaseOverlays();
      };
    }
    if (A.loreCutsceneBar) {
      A.clearEl(A.loreCutsceneBar);
      A.STORY_CUTSCENE_ORDER.forEach((cid, orderIdx) => {
        const cs = CUTSCENES[cid];
        if (!cs) return;
        const isCsSel = A.uiFocus.loreZone === "cutscenes" && A.uiFocus.loreCsSel === cid;
        const shortTag = orderIdx === A.STORY_CUTSCENE_ORDER.length - 1 ? "EPILOGUE" : `CH ${orderIdx + 1}`;
        const rawTitle = cs.title.split(": ")[1] || cs.title;
        const cleanTitle = rawTitle.replace(/\s+/g, " ").trim();
        const b = A.el("button", {
          type: "button",
          className: `bb-lore-cs-btn${isCsSel ? " bb-sel" : ""}`,
          textContent: `${shortTag}: ${cleanTitle}`,
          "data-cid": String(cid),
        });
        b.addEventListener("click", () => { A.audio.unlock(); A.uiFocus.loreZone = "cutscenes"; A.uiFocus.loreCsSel = cid; A.engine.startCutscene(cid, "lore", true); A.syncPhaseOverlays(); });
        A.loreCutsceneBar.appendChild(b);
        if (isCsSel) focusTargetEl = b;
      });
    }
    if (A.btnLoreClose) {
      A.btnLoreClose.classList.toggle("bb-shop-sel", A.uiFocus.loreZone === "close");
      if (A.uiFocus.loreZone === "close") focusTargetEl = A.btnLoreClose;
    }
    if (focusTargetEl) A.ensureVisible(focusTargetEl);
  }

  function loadLoreFromServer() {
    A.apiFetch("./api/lore")
      .then((r) => r.json())
      .then((d) => { if (d && d.ok) A.engine.setUnlockedLore(d.loreUnlocked, d.cutscenesSeen); })
      .catch(() => {});
  }

    A.updateCsMuteBtn = updateCsMuteBtn;
    A.speakerClassFor = speakerClassFor;
    A.tryPlayCutsceneVideo = tryPlayCutsceneVideo;
    A.seekCutsceneBeat = seekCutsceneBeat;
    A.advanceCutsceneAction = advanceCutsceneAction;
    A.stopCutsceneVideo = stopCutsceneVideo;
    A.syncCutsceneDom = syncCutsceneDom;
    A.syncJournalNoteDom = syncJournalNoteDom;
    A.syncLoreDom = syncLoreDom;
    A.loadLoreFromServer = loadLoreFromServer;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
