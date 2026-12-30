(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  const STORAGE_KEY = "bb.devMode.v1";

  function readQueryOverride() {
    try {
      const search = (root.location && root.location.search) || "";
      if (!search) return null;
      const m = search.match(/[?&](?:dev|devMode)=([01]|true|false)\b/i);
      if (!m) return null;
      const val = String(m[1]).toLowerCase();
      return val === "1" || val === "true";
    } catch (e) {
      return null;
    }
  }

  function readStored() {
    try {
      const v = root.localStorage && root.localStorage.getItem(STORAGE_KEY);
      return v === "1";
    } catch (e) {
      return false;
    }
  }

  function writeStored(enabled) {
    try {
      if (root.localStorage) root.localStorage.setItem(STORAGE_KEY, enabled ? "1" : "0");
    } catch (e) { /* ignore */ }
  }

  root.BlinkClient.attachDevMode = function attachDevMode(A) {
    const qOverride = readQueryOverride();
    let enabled = qOverride !== null ? qOverride : readStored();
    if (qOverride !== null) writeStored(enabled);

    let tapTimes = [];

    function syncLabels() {
      const btn = document.getElementById("btnSettingsDevMode");
      if (btn) {
        btn.textContent = enabled ? "DEV / TESTER: ON" : "DEV / TESTER: OFF";
        btn.setAttribute("aria-pressed", enabled ? "true" : "false");
        btn.classList.toggle("bb-dev-toggle-on", enabled);
      }
      const note = document.getElementById("settingsDevNote");
      if (note) {
        note.textContent = enabled
          ? "Dev tools active: Mic, Bugs, A/B Lab, Loop Graph & Studio visible."
          : "Production view: Dev/tester tools hidden (tap version 5× or toggle here).";
      }
    }

    function applyDom() {
      if (typeof document !== "undefined" && document.documentElement) {
        document.documentElement.classList.toggle("bb-dev-mode", enabled);
      }
      syncLabels();
      if (!enabled) {
        if (A.feedbackState && A.feedbackState.listening && typeof A.toggleVoiceBugMic === "function") {
          A.toggleVoiceBugMic();
        }
        if (A.feedbackState && A.feedbackState.open && typeof A.closeFeedbackModal === "function") {
          A.closeFeedbackModal();
        }
        if (A.abTestCell && A.abTestCell.active && typeof A.abTestCell.close === "function") {
          A.abTestCell.close();
        }
      }
      if (typeof A.syncVoiceBugHud === "function") A.syncVoiceBugHud();
      if (A.engine && A.engine.state && A.engine.state.phase === "pause" && typeof A.syncPauseDom === "function") {
        A.syncPauseDom();
      }
    }

    function setEnabled(next, opts) {
      enabled = Boolean(next);
      writeStored(enabled);
      applyDom();
      if (opts && opts.announce && A.engine && typeof A.engine.setBanner === "function") {
        A.engine.setBanner(enabled ? "DEV / TESTER MODE: ON" : "DEV / TESTER MODE: OFF", 2.0);
      }
      return enabled;
    }

    function toggle(opts) {
      return setEnabled(!enabled, opts);
    }

    function isEnabled() {
      return enabled;
    }

    function bindShortcuts() {
      const btnSettings = document.getElementById("btnSettingsDevMode");
      if (btnSettings) {
        btnSettings.addEventListener("click", () => {
          if (A.audio && typeof A.audio.unlock === "function") A.audio.unlock();
          if (A.audio && typeof A.audio.play === "function") A.audio.play("scrap");
          toggle({ announce: true });
        });
      }
      const verBadge = document.getElementById("titleVersionBadge");
      if (verBadge) {
        verBadge.addEventListener("click", (ev) => {
          ev.stopPropagation();
          const now = Date.now();
          tapTimes = tapTimes.filter((t) => now - t < 2500);
          tapTimes.push(now);
          if (tapTimes.length >= 5) {
            tapTimes = [];
            if (A.audio && typeof A.audio.unlock === "function") A.audio.unlock();
            if (A.audio && typeof A.audio.play === "function") A.audio.play("levelUp");
            toggle({ announce: true });
          }
        });
      }
    }

    A.devMode = { isEnabled, setEnabled, toggle, applyDom, syncLabels };
    applyDom();
    bindShortcuts();
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
