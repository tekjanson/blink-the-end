(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachTitleSubmenus = function attachTitleSubmenus(A) {
    const { HEROES } = A.content;

    A.titleSubmenu = ""; // "", "character", "settings", "more"

    const characterOverlay = document.getElementById("characterOverlay");
    const settingsOverlay = document.getElementById("settingsOverlay");
    const moreOverlay = document.getElementById("moreOverlay");
    const titleHeroStage = document.getElementById("titleHeroStage");
    const titleHeroImg = document.getElementById("titleHeroImg");
    const btnHeroPrev = document.getElementById("btnHeroPrev");
    const btnHeroNext = document.getElementById("btnHeroNext");
    const titleHeroDots = document.getElementById("titleHeroDots");
    const titleQuickTag = document.getElementById("titleQuickTag");

    const btnTitleCharacter = document.getElementById("btnTitleCharacter");
    const btnTitleSettings = document.getElementById("btnTitleSettings");
    const btnTitleMore = document.getElementById("btnTitleMore");

    const btnCharStart = document.getElementById("btnCharStart");
    const btnCharClose = document.getElementById("btnCharClose");
    const btnSettingsClose = document.getElementById("btnSettingsClose");
    const btnMoreClose = document.getElementById("btnMoreClose");

    const btnSettingsMusic = document.getElementById("btnSettingsMusic");
    const btnSettingsTouch = document.getElementById("btnSettingsTouch");
    const btnSettingsTips = document.getElementById("btnSettingsTips");
    const btnSettingsOrient = document.getElementById("btnSettingsOrient");
    const btnSettingsRunRule = document.getElementById("btnSettingsRunRule");
    const btnSettingsVoice = document.getElementById("btnSettingsVoice");
    const btnSettingsCutscenes = document.getElementById("btnSettingsCutscenes");
    const btnSettingsAds = document.getElementById("btnSettingsAds");
    const btnSettingsTestAd = document.getElementById("btnSettingsTestAd");

    A.btnTitleCharacter = btnTitleCharacter;
    A.btnTitleSettings = btnTitleSettings;
    A.btnTitleMore = btnTitleMore;
    A.characterOverlay = characterOverlay;
    A.settingsOverlay = settingsOverlay;
    A.moreOverlay = moreOverlay;
    A.titleQuickTag = titleQuickTag;

    function syncSubmenuOverlays() {
      const onTitle = A.engine && A.engine.state && A.engine.state.phase === "title";
      if (!onTitle) A.titleSubmenu = "";
      if (characterOverlay) characterOverlay.classList.toggle("hidden", !onTitle || A.titleSubmenu !== "character");
      if (settingsOverlay) settingsOverlay.classList.toggle("hidden", !onTitle || A.titleSubmenu !== "settings");
      if (moreOverlay) moreOverlay.classList.toggle("hidden", !onTitle || A.titleSubmenu !== "more");
      if (onTitle && A.titleSubmenu === "settings") syncSettingsLabels();
    }

    function openTitleSubmenu(name) {
      A.titleSubmenu = name || "";
      if (A.syncTitleDom) A.syncTitleDom();
      syncSubmenuOverlays();
    }

    function closeTitleSubmenu() {
      if (!A.titleSubmenu) return false;
      A.titleSubmenu = "";
      syncSubmenuOverlays();
      return true;
    }

    // Row 42: Swipe / arrow / dot character carousel directly on the Title Screen
    function cycleTitleHero(delta) {
      if (!A.engine || !A.engine.state) return;
      A.audio.unlock();
      const step = delta < 0 ? -1 : 1;
      A.engine.state.heroIdx = (A.engine.state.heroIdx + step + HEROES.length) % HEROES.length;
      if (A.resetTitleIdle) A.resetTitleIdle();
      if (A.audio && A.audio.play) A.audio.play("scrap");
      if (titleHeroImg) {
        const cls = step > 0 ? "bb-hero-swap-next" : "bb-hero-swap-prev";
        titleHeroImg.classList.remove("bb-hero-swap-next", "bb-hero-swap-prev");
        void titleHeroImg.offsetWidth;
        titleHeroImg.classList.add(cls);
      }
      if (A.syncTitleDom) A.syncTitleDom();
    }

    if (titleHeroDots) {
      A.clearEl(titleHeroDots);
      for (let i = 0; i < HEROES.length; i += 1) {
        const hd = HEROES[i];
        const dot = A.el("button", {
          type: "button",
          className: "bb-hero-dot" + (i === 0 ? " bb-hero-dot-active" : ""),
          "aria-label": "Select " + hd.name,
        });
        dot.addEventListener("click", (ev) => {
          ev.stopPropagation();
          A.audio.unlock();
          const prev = A.engine.state.heroIdx || 0;
          A.engine.state.heroIdx = i;
          if (A.resetTitleIdle) A.resetTitleIdle();
          if (A.audio && A.audio.play && i !== prev) A.audio.play("scrap");
          if (A.syncTitleDom) A.syncTitleDom();
        });
        titleHeroDots.appendChild(dot);
      }
    }

    if (btnHeroPrev) btnHeroPrev.addEventListener("click", (ev) => { ev.stopPropagation(); cycleTitleHero(-1); });
    if (btnHeroNext) btnHeroNext.addEventListener("click", (ev) => { ev.stopPropagation(); cycleTitleHero(1); });

    if (titleHeroStage) {
      let sx = 0, sy = 0, activeSwipe = false;
      const startSwipe = (x, y) => { sx = x; sy = y; activeSwipe = true; };
      const endSwipe = (x, y) => {
        if (!activeSwipe) return;
        activeSwipe = false;
        const dx = x - sx, dy = y - sy;
        if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          cycleTitleHero(dx < 0 ? 1 : -1);
        }
      };
      titleHeroStage.addEventListener("touchstart", (e) => {
        if (e.changedTouches && e.changedTouches[0]) startSwipe(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
      }, { passive: true });
      titleHeroStage.addEventListener("touchend", (e) => {
        if (e.changedTouches && e.changedTouches[0]) endSwipe(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
      }, { passive: true });
      titleHeroStage.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "mouse" && e.button === 0) startSwipe(e.clientX, e.clientY);
      });
      titleHeroStage.addEventListener("pointerup", (e) => {
        if (e.pointerType === "mouse") endSwipe(e.clientX, e.clientY);
      });
    }
    A.cycleTitleHero = cycleTitleHero;

    function syncSettingsLabels() {
      if (btnSettingsMusic && A.audio && A.audio.getMusicLevel) {
        const lv = A.audio.getMusicLevel();
        btnSettingsMusic.textContent = lv === "soft" ? "MUSIC: SOFT" : (lv === "off" ? "MUSIC: OFF" : "MUSIC: ON");
      }
      if (btnSettingsTouch) {
        btnSettingsTouch.textContent = "TOUCH: " + String(A.touchModePref || "auto").toUpperCase();
      }
      if (btnSettingsTips) {
        btnSettingsTips.textContent = "TIPS: " + String(A.coachTipsMode || "on").toUpperCase();
      }
      if (A.syncOrientationLabels) A.syncOrientationLabels();
      if (btnSettingsRunRule) {
        const rr = A.runRulePref || "roguelite";
        btnSettingsRunRule.textContent = rr === "retry-floor" ? "RULES: RETRY FLOOR" : "RULES: ROGUELITE";
      }
      if (btnSettingsVoice) {
        btnSettingsVoice.textContent = "VOICES: " + (A.voicePref === "on" ? "ON" : "OFF");
      }
      if (btnSettingsCutscenes) {
        btnSettingsCutscenes.textContent = "CUTSCENES: " + (A.storyCutscenesPref === "on" ? "ON" : "OFF");
      }
      if (btnSettingsAds && A.adManager) {
        btnSettingsAds.textContent = A.adManager.getStatusLabel();
      }
      if (btnSettingsTestAd && A.adManager) {
        btnSettingsTestAd.classList.toggle("hidden", !A.adManager.isEnabled());
      }
      if (A.devMode && A.devMode.syncLabels) A.devMode.syncLabels();
    }

    if (btnTitleCharacter) btnTitleCharacter.addEventListener("click", () => { A.audio.unlock(); openTitleSubmenu("character"); });
    if (btnTitleSettings) btnTitleSettings.addEventListener("click", () => {
      A.audio.unlock();
      if (A.openB2eMenu) { A.titleSubmenu = ""; syncSubmenuOverlays(); A.openB2eMenu("settings"); }
      else openTitleSubmenu("settings");
    });
    if (btnTitleMore) btnTitleMore.addEventListener("click", () => {
      A.audio.unlock();
      if (A.openB2eMenu) { A.titleSubmenu = ""; syncSubmenuOverlays(); A.openB2eMenu("more"); }
      else openTitleSubmenu("more");
    });

    if (btnCharClose) btnCharClose.addEventListener("click", () => closeTitleSubmenu());
    if (btnCharStart) btnCharStart.addEventListener("click", () => {
      A.audio.unlock();
      if (A.engine.isHeroUnlocked && !A.engine.isHeroUnlocked(A.engine.state.heroIdx)) {
        if (A.audio && A.audio.play) A.audio.play("hurt");
        A.engine.setBanner("RUNNER LOCKED — UNLOCK IN STORY TO PLAY!", 2.4);
        const lb = document.getElementById("titleHeroLockBadge");
        if (lb) { lb.classList.remove("bb-lock-pulse"); void lb.offsetWidth; lb.classList.add("bb-lock-pulse"); }
        return;
      }
      A.titleSubmenu = "";
      syncSubmenuOverlays();
      A.engine.startRun({ instantBoss: false });
      A.syncPhaseOverlays();
    });
    if (btnSettingsClose) btnSettingsClose.addEventListener("click", () => closeTitleSubmenu());
    if (btnMoreClose) btnMoreClose.addEventListener("click", () => closeTitleSubmenu());

    // Close modal when clicking dimmed backdrop directly
    [characterOverlay, settingsOverlay, moreOverlay].forEach((ov) => {
      if (!ov) return;
      ov.addEventListener("click", (ev) => {
        if (ev.target === ov) closeTitleSubmenu();
      });
    });

    if (btnSettingsMusic) btnSettingsMusic.addEventListener("click", () => {
      A.audio.unlock();
      if (A.audio.cycleMusicLevel) A.audio.cycleMusicLevel();
      if (A.syncPauseMusicLabel) A.syncPauseMusicLabel();
      if (A.syncGameMusic) A.syncGameMusic();
      syncSettingsLabels();
    });
    if (btnSettingsTouch) btnSettingsTouch.addEventListener("click", () => {
      A.audio.unlock();
      if (A.cycleTouchModePref) A.cycleTouchModePref();
      syncSettingsLabels();
    });
    if (btnSettingsTips) btnSettingsTips.addEventListener("click", () => {
      A.audio.unlock();
      if (A.cycleCoachTipsMode) A.cycleCoachTipsMode();
      syncSettingsLabels();
    });
    if (btnSettingsOrient) btnSettingsOrient.addEventListener("click", () => {
      A.audio.unlock();
      if (A.cycleOrientationPref) A.cycleOrientationPref();
      syncSettingsLabels();
    });
    if (btnSettingsRunRule) btnSettingsRunRule.addEventListener("click", () => {
      A.audio.unlock();
      if (A.cycleRunRulePref) A.cycleRunRulePref();
      syncSettingsLabels();
    });
    if (btnSettingsVoice) btnSettingsVoice.addEventListener("click", () => {
      A.audio.unlock();
      if (A.cycleVoicePref) A.cycleVoicePref();
      syncSettingsLabels();
    });
    if (btnSettingsCutscenes) btnSettingsCutscenes.addEventListener("click", () => {
      A.audio.unlock();
      if (A.cycleStoryCutscenesPref) A.cycleStoryCutscenesPref();
      syncSettingsLabels();
    });
    if (btnSettingsAds) btnSettingsAds.addEventListener("click", () => {
      A.audio.unlock();
      A.adManager.setEnabled(!A.adManager.isEnabled());
      if (A.syncPauseAdsLabel) A.syncPauseAdsLabel();
      syncSettingsLabels();
      const ph = A.engine.state.phase;
      A.adManager.syncBanner(A.adBannerSlot, ph === "title" || ph === "gameover" || ph === "victory");
    });
    if (btnSettingsTestAd) btnSettingsTestAd.addEventListener("click", () => {
      A.audio.unlock();
      if (A.adManager && A.adManager.showIntermissionBreak) {
        A.adManager.showIntermissionBreak({ force: true });
      }
    });

    // Close submenu before navigating into a secondary screen from inside Settings/More
    [A.btnTitleCtrl, A.btnTitleDeck, A.btnTitleLore, A.btnTitleBook, A.btnTitleGraph, A.btnStartBoss, A.btnStartDemo, A.btnTitleFeedback].forEach((b) => {
      if (!b) return;
      b.addEventListener("click", () => {
        A.titleSubmenu = "";
        syncSubmenuOverlays();
      });
    });

    A.openTitleSubmenu = openTitleSubmenu;
    A.closeTitleSubmenu = closeTitleSubmenu;
    A.syncTitleSubmenus = syncSubmenuOverlays;
    A.syncTitleSettingsLabels = syncSettingsLabels;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
