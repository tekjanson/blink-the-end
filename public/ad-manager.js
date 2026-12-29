(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.BlinkAdManager = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const STORAGE_ENABLED = "bb.ads.enabled";
  const STORAGE_DEV_DISABLE = "bb.ads.devDisable";

  const DEFAULT_CONFIG = {
    enabled: false,
    mode: "test",
    webAdSenseClient: "",
    webBannerSlot: "",
    androidTestAppId: "ca-app-pub-3940256099942544~3347511713",
    interstitialCooldownSec: 300,
    minRunsBeforeBreak: 1,
    intermissionSec: 4,
  };

  function createAdManager(opts) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, opts && typeof opts === "object" ? opts : {});
    const storage = opts && opts.storage ? opts.storage : (typeof window !== "undefined" && window.localStorage ? window.localStorage : null);
    let enabled = Boolean(cfg.enabled);
    let devDisable = false;
    let lastInterstitialAt = 0;
    let runsCompleted = 0;
    let adsenseLoaded = false;
    let activeBreakTimer = null;

    function readKey(k) {
      if (!storage || typeof storage.getItem !== "function") return null;
      try { return storage.getItem(k); } catch (e) { return null; }
    }

    function writeKey(k, v) {
      if (!storage || typeof storage.setItem !== "function") return;
      try { storage.setItem(k, v); } catch (e) {}
    }

    // Hydrate persisted toggle & permanent developer kill switch
    const savedDev = readKey(STORAGE_DEV_DISABLE);
    if (savedDev === "1") devDisable = true;
    const savedEn = readKey(STORAGE_ENABLED);
    if (savedEn === "1") enabled = true;
    else if (savedEn === "0") enabled = false;

    // URL query overrides: ?noads=1 (permanent dev kill switch), ?ads=0, ?ads=1
    if (typeof window !== "undefined" && window.location && window.location.search) {
      try {
        const sp = new URLSearchParams(window.location.search);
        if (sp.get("noads") === "1") {
          devDisable = true;
          enabled = false;
          writeKey(STORAGE_DEV_DISABLE, "1");
          writeKey(STORAGE_ENABLED, "0");
        } else if (sp.get("ads") === "0") {
          enabled = false;
          writeKey(STORAGE_ENABLED, "0");
        } else if (sp.get("ads") === "1") {
          devDisable = false;
          enabled = true;
          writeKey(STORAGE_DEV_DISABLE, "0");
          writeKey(STORAGE_ENABLED, "1");
        }
      } catch (e) {}
    }

    function hasNativeAds() {
      return typeof window !== "undefined" && Boolean(window.PocketAds);
    }

    function isEnabled() {
      if (devDisable) return false;
      return Boolean(enabled);
    }

    function isDevDisabled() {
      return Boolean(devDisable);
    }

    function syncNativeEnabled() {
      if (hasNativeAds() && typeof window.PocketAds.setEnabled === "function") {
        try { window.PocketAds.setEnabled(isEnabled()); } catch (e) {}
      }
    }

    function setEnabled(next) {
      enabled = Boolean(next);
      if (enabled) devDisable = false;
      writeKey(STORAGE_ENABLED, enabled ? "1" : "0");
      writeKey(STORAGE_DEV_DISABLE, devDisable ? "1" : "0");
      syncNativeEnabled();
      return isEnabled();
    }

    function setDevDisable(next) {
      devDisable = Boolean(next);
      writeKey(STORAGE_DEV_DISABLE, devDisable ? "1" : "0");
      if (devDisable) {
        enabled = false;
        writeKey(STORAGE_ENABLED, "0");
      }
      syncNativeEnabled();
      return devDisable;
    }

    function getStatusLabel() {
      if (!isEnabled()) return devDisable ? "ADS: OFF (DEV LOCK)" : "ADS: OFF (DEV)";
      return cfg.mode === "live" ? "ADS: ON (FAIR BREAKS)" : "ADS: ON (TEST)";
    }

    function getConfig() {
      return Object.assign({}, cfg, {
        enabled: isEnabled(),
        devDisable: devDisable,
        mode: cfg.mode,
      });
    }

    function loadAdSenseOnce() {
      if (adsenseLoaded || typeof document === "undefined") return;
      if (!cfg.webAdSenseClient || cfg.mode !== "live") return;
      adsenseLoaded = true;
      try {
        const s = document.createElement("script");
        s.async = true;
        s.crossOrigin = "anonymous";
        s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(cfg.webAdSenseClient);
        document.head.appendChild(s);
      } catch (e) {}
    }

    function syncBanner(containerEl, visible) {
      const shouldShow = isEnabled() && Boolean(visible);
      if (!shouldShow) {
        if (containerEl && containerEl.classList) {
          containerEl.classList.add("hidden");
        }
        if (hasNativeAds() && typeof window.PocketAds.hideBanner === "function") {
          try { window.PocketAds.hideBanner(); } catch (e) {}
        }
        return false;
      }

      if (hasNativeAds() && typeof window.PocketAds.showBanner === "function") {
        if (containerEl && containerEl.classList) containerEl.classList.add("hidden");
        try { window.PocketAds.showBanner(); } catch (e) {}
        return true;
      }

      if (!containerEl || typeof document === "undefined") return false;
      containerEl.classList.remove("hidden");
      while (containerEl.firstChild) containerEl.removeChild(containerEl.firstChild);

      if (cfg.mode === "live" && cfg.webAdSenseClient && cfg.webBannerSlot) {
        loadAdSenseOnce();
        const ins = document.createElement("ins");
        ins.className = "adsbygoogle";
        ins.style.display = "block";
        ins.setAttribute("data-ad-client", cfg.webAdSenseClient);
        ins.setAttribute("data-ad-slot", cfg.webBannerSlot);
        ins.setAttribute("data-ad-format", "auto");
        ins.setAttribute("data-full-width-responsive", "true");
        containerEl.appendChild(ins);
        try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
        return true;
      }

      // Safe local/test preview banner with one-tap OFF switch for developers
      const card = document.createElement("div");
      card.className = "bb-ad-test-card";
      const txt = document.createElement("span");
      txt.className = "bb-ad-test-label";
      txt.textContent = "TEST AD SLOT (Development Preview — zero live ads)";
      const offBtn = document.createElement("button");
      offBtn.type = "button";
      offBtn.className = "bb-ad-off-btn";
      offBtn.textContent = "TURN OFF";
      offBtn.setAttribute("aria-label", "Turn off ads");
      offBtn.addEventListener("click", function () {
        setDevDisable(true);
        syncBanner(containerEl, false);
      });
      card.appendChild(txt);
      card.appendChild(offBtn);
      containerEl.appendChild(card);
      return true;
    }

    function recordRunCompleted() {
      runsCompleted += 1;
      return runsCompleted;
    }

    function maybeShowInterstitial(nowMs) {
      if (!isEnabled()) return false;
      const now = typeof nowMs === "number" ? nowMs : Date.now();
      const cdMs = Math.max(30, Number(cfg.interstitialCooldownSec) || 300) * 1000;
      if (lastInterstitialAt > 0 && now - lastInterstitialAt < cdMs) return false;
      lastInterstitialAt = now;
      if (hasNativeAds() && typeof window.PocketAds.showInterstitial === "function") {
        try {
          const shown = window.PocketAds.showInterstitial();
          return shown !== false;
        } catch (e) { return false; }
      }
      return false;
    }

    function hideIntermissionOverlay() {
      if (activeBreakTimer) {
        clearInterval(activeBreakTimer);
        activeBreakTimer = null;
      }
      if (typeof document === "undefined") return;
      const ov = document.getElementById("adIntermissionOverlay");
      if (ov && ov.classList) ov.classList.add("hidden");
    }

    // Fair, non-addictive between-run intermission break (zero pay-to-win rewards!)
    function showIntermissionBreak(options) {
      const o = options && typeof options === "object" ? options : {};
      const force = Boolean(o.force);
      const now = typeof o.nowMs === "number" ? o.nowMs : Date.now();
      const done = typeof o.onDone === "function" ? o.onDone : function () {};

      if (!force) {
        if (!isEnabled()) {
          done({ shown: false, reason: "ads-disabled" });
          return false;
        }
        const minRuns = Math.max(0, Number(cfg.minRunsBeforeBreak != null ? cfg.minRunsBeforeBreak : 1));
        if (runsCompleted < minRuns) {
          done({ shown: false, reason: "first-run-grace" });
          return false;
        }
        const cdMs = Math.max(30, Number(cfg.interstitialCooldownSec) || 300) * 1000;
        if (lastInterstitialAt > 0 && now - lastInterstitialAt < cdMs) {
          done({ shown: false, reason: "cooldown" });
          return false;
        }
      }

      lastInterstitialAt = now;
      if (hasNativeAds() && typeof window.PocketAds.showInterstitial === "function") {
        try {
          const shown = window.PocketAds.showInterstitial();
          if (shown === true) {
            done({ shown: true, mode: "native" });
            return true;
          }
        } catch (e) {}
      }

      // Clean in-game Fair Intermission card fallback (works in Web, iOS, Test mode & before native preload finishes)
      if (typeof document === "undefined") {
        done({ shown: true, mode: "card-headless" });
        return true;
      }
      const ov = document.getElementById("adIntermissionOverlay");
      const btn = document.getElementById("btnAdIntermissionContinue");
      const prog = document.getElementById("adIntermissionTimer");
      if (!ov || !btn) {
        done({ shown: true, mode: "card-noop" });
        return true;
      }
      hideIntermissionOverlay();
      let rem = Math.max(1, Number(cfg.intermissionSec) || 4);
      btn.disabled = true;
      btn.textContent = "CONTINUE IN " + rem + "s";
      if (prog) prog.textContent = "Next break eligible in " + Math.round((cfg.interstitialCooldownSec || 300) / 60) + " min · Zero pay-to-win";
      ov.classList.remove("hidden");

      const onContinue = function () {
        btn.removeEventListener("click", onContinue);
        hideIntermissionOverlay();
        done({ shown: true, mode: "card" });
      };
      btn.addEventListener("click", onContinue);
      activeBreakTimer = setInterval(function () {
        rem -= 1;
        if (rem <= 0) {
          clearInterval(activeBreakTimer);
          activeBreakTimer = null;
          btn.disabled = false;
          btn.textContent = "CONTINUE";
        } else {
          btn.textContent = "CONTINUE IN " + rem + "s";
        }
      }, 1000);
      return true;
    }

    // Inform native bridge immediately on boot
    syncNativeEnabled();

    return {
      isEnabled: isEnabled,
      isDevDisabled: isDevDisabled,
      setEnabled: setEnabled,
      setDevDisable: setDevDisable,
      getStatusLabel: getStatusLabel,
      getConfig: getConfig,
      syncBanner: syncBanner,
      recordRunCompleted: recordRunCompleted,
      getRunsCompleted: function () { return runsCompleted; },
      maybeShowInterstitial: maybeShowInterstitial,
      showIntermissionBreak: showIntermissionBreak,
      hideIntermissionOverlay: hideIntermissionOverlay,
      STORAGE_ENABLED: STORAGE_ENABLED,
      STORAGE_DEV_DISABLE: STORAGE_DEV_DISABLE,
      DEFAULT_CONFIG: DEFAULT_CONFIG,
    };
  }

  return {
    createAdManager: createAdManager,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    STORAGE_ENABLED: STORAGE_ENABLED,
    STORAGE_DEV_DISABLE: STORAGE_DEV_DISABLE,
  };
});
