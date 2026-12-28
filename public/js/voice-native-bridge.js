(function (root) {
  "use strict";

  // Android app (window.PocketVoice) mic bridge helpers.
  // The native bridge ALWAYS owns the mic flow in the Android app: it prompts for RECORD_AUDIO,
  // uses continuous SpeechRecognizer when available, and falls back to the system
  // RecognizerIntent dialog on AOSP handhelds without Google Speech Services.

  const SETTINGS_LABEL = "OPEN APP SETTINGS";
  const BLOCKED_MSG = "Microphone is blocked for Blink the End. Tap OPEN APP SETTINGS → Permissions → Microphone → Allow.";
  const DENIED_MSG = "Microphone permission denied — tap MIC to ask again.";

  function getBridge(host) {
    const h = host || root;
    const v = h && h.PocketVoice;
    if (!v || typeof v.start !== "function") return null;
    return v;
  }

  function permissionState(bridge) {
    if (!bridge) return "unknown";
    if (typeof bridge.getPermissionState === "function") {
      try {
        const s = String(bridge.getPermissionState() || "");
        if (s) return s;
      } catch { /* fall through */ }
    }
    if (typeof bridge.hasPermission === "function") {
      try { return bridge.hasPermission() ? "granted" : "prompt"; } catch { /* ignore */ }
    }
    return "unknown";
  }

  function canOpenSettings(bridge) {
    return Boolean(bridge && typeof bridge.openAppSettings === "function");
  }

  function openSettings(bridge) {
    if (!canOpenSettings(bridge)) return false;
    try {
      bridge.openAppSettings();
      return true;
    } catch {
      return false;
    }
  }

  function requestPermission(bridge) {
    if (!bridge || typeof bridge.requestPermission !== "function") return false;
    try {
      bridge.requestPermission();
      return true;
    } catch {
      return false;
    }
  }

  // Pure mapping of native PocketVoice events → UI actions (unit-tested).
  function describeEvent(kind, text) {
    const t = String(text || "");
    if (kind === "ready") return { type: "ready", clearError: true };
    if (kind === "fallback") {
      return { type: "fallback", caption: "Android voice dialog — speak your bug…", message: "Using Android voice dialog (no continuous speech service on this device).", toastKind: "ok" };
    }
    if (kind === "idle") {
      return { type: "idle", listening: false, message: "Tap MIC again to log another bug.", toastKind: "ok" };
    }
    if (kind === "permission-state") {
      return { type: "permission-state", silent: true, granted: t === "granted", blocked: t === "blocked" };
    }
    if (kind === "permission") {
      if (t === "granted") return { type: "permission", granted: true, clearError: true, message: "Microphone allowed — talk to log bugs!", toastKind: "ok" };
      if (t === "blocked") return { type: "permission", silent: true, blocked: true, listening: false, permError: BLOCKED_MSG };
      return { type: "permission", silent: true, listening: false, permError: DENIED_MSG };
    }
    if (kind === "error") {
      if (t === "blocked") {
        return { type: "error", blocked: true, listening: false, permError: BLOCKED_MSG, message: BLOCKED_MSG, toastKind: "warn", offerSettings: true };
      }
      if (t === "not-allowed") {
        return { type: "error", listening: false, permError: DENIED_MSG, message: DENIED_MSG, toastKind: "warn", offerSettings: true };
      }
      if (t === "not-supported") {
        return { type: "error", unsupported: true, listening: false, message: "No speech recognizer on this device — type your bug in the box instead.", toastKind: "warn" };
      }
      if (t === "settings-unavailable") {
        return { type: "error", message: "Could not open Android settings — open Settings → Apps → Blink the End → Permissions.", toastKind: "warn" };
      }
      return { type: "error", listening: false, message: `Voice mic error (${t || "unknown"}) — tap MIC to retry.`, toastKind: "warn" };
    }
    return null;
  }

  function buildSettingsButton(el, bridge, onOpened) {
    const btn = el("button", {
      type: "button",
      className: "bb-mini-btn bb-mini-gold bb-mic-settings-btn",
      "aria-label": "Open Android app settings to allow the microphone",
      textContent: SETTINGS_LABEL,
    });
    btn.addEventListener("click", () => {
      const ok = openSettings(bridge);
      if (typeof onOpened === "function") onOpened(ok);
    });
    return btn;
  }

  const api = {
    SETTINGS_LABEL,
    BLOCKED_MSG,
    DENIED_MSG,
    getBridge,
    permissionState,
    canOpenSettings,
    openSettings,
    requestPermission,
    describeEvent,
    buildSettingsButton,
  };
  root.BlinkVoiceNative = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
