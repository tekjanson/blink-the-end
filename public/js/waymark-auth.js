(function (root) {
  "use strict";

  const DEFAULT_BUG_SHEET_ID = "1PheyJMYOnCxNjmOZn56nnnAuHj3eAqYQNLve7HMMr3M";
  const DEFAULT_BUG_SHEET_TAB = "Sheet1";
  const WAYMARK_PUBLIC_ORIGIN = "https://swiftirons.com";
  const MOBILE_REFRESH_URL = `${WAYMARK_PUBLIC_ORIGIN}/waymark/auth/mobile-refresh`;
  const WAYMARK_BOARD_URL = `${WAYMARK_PUBLIC_ORIGIN}/waymark/#/sheet/${DEFAULT_BUG_SHEET_ID}`;
  const SHEETS_API_BASE = "https://sheets.googleapis.com/v4/spreadsheets";
  const USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo";
  const QUEUE_KEY = "bb.bugQueue.v1";
  const RECENT_KEY = "bb.bugRecent.v1";
  const MAX_RECENT = 25;

  const P0_RE = /\b(crash\w*|freeze\w*|froze|frozen|soft-?lock\w*|black screen|unplayable|deadlock\w*)\b/i;
  const P1_RE = /\b(bug\w*|broken|break\w*|glitch\w*|overlap\w*|can't|cannot|doesn't|does not|won't|missing|wrong|fail\w*|stuck|flicker\w*|jitter\w*)\b/i;
  const FILLER_RE = /^(uh+|um+|oh+|ah+|hmm+|nice|whoa|wow|yes|yeah|no|nope|ok|okay|cool|ouch|hey|wait|oh man|oh no)$/i;
  const UNDO_RE = /^(undo|undo last|undo bug|delete last bug|cancel last)\b/i;
  const CANCEL_RE = /^(cancel|never\s*mind|scratch that|ignore that|disregard)\b/i;
  const WAKE_RE = /^(?:hey\s+polly[\s,:-]+|polly[\s,:-]+)?(?:log\s+a?\s*bug|bug\s*report|report\s+a?\s*bug|bug|feedback|note|issue|fix|idea|polish|todo)[\s,:-]+/i;

  const LABEL_RULES = [
    ["ui", /\b(ui|hud|menu|button|text|label|modal|gauge|bar|pip|icon|screen|overlap|layout|tooltip|cursor|font)\b/i],
    ["mobile", /\b(mobile|phone|touch|joystick|thumb|portrait|landscape|rotation|rotate|tablet|android|safe area)\b/i],
    ["ios", /\b(ios|iphone|ipad|safari|dynamic island|notch|webkit)\b/i],
    ["balance", /\b(balance|gold|damage|dmg|hp|health|scaling|too easy|too hard|op|weak|price|merchant|expensive|cheap|slow|fast|cooldown)\b/i],
    ["audio", /\b(audio|sound|music|sfx|volume|mute|quiet|loud|voice|mic|microphone)\b/i],
    ["controls", /\b(control|controls|button|input|gamepad|controller|keyboard|key|hotkey|jump|blink|slash|stick|d-pad|rebind)\b/i],
    ["animation", /\b(animation|animate|sprite|jitter|jittery|flicker|frame|fps|lag|stutter|smooth|render|blurry)\b/i],
    ["combat", /\b(combat|enemy|enemies|boss|hit|hitbox|attack|swing|parry|qte|execute|expose|backstab|bleed|damage|die|death)\b/i],
    ["shop", /\b(shop|merchant|buy|sell|gold|forge|item|price|crate)\b/i],
    ["deck", /\b(deck|card|cards|fusion|draft|season|eternal|preset)\b/i],
    ["gameplay", /\b(gameplay|floor|room|door|stairs|portal|objective|run|level|map|minimap)\b/i],
    ["idea", /\b(idea|what if|maybe|could we|would be cool|feature|suggestion|explore)\b/i],
  ];

  function inferBugPriority(text, explicitPriority) {
    const exp = String(explicitPriority || "").trim().toUpperCase();
    if (exp === "P0" || exp === "P1" || exp === "P2" || exp === "P3") return exp;
    const s = String(text || "");
    if (P0_RE.test(s)) return "P0";
    if (P1_RE.test(s)) return "P1";
    return "P2";
  }

  function inferBugLabels(text, source, explicitCategory) {
    const tags = [];
    const add = (t) => {
      const norm = String(t || "").trim().toLowerCase();
      if (norm && norm !== "auto" && !tags.includes(norm)) tags.push(norm);
    };
    if (source === "voice") add("voice-bug");
    if (explicitCategory && String(explicitCategory).toLowerCase() !== "auto") {
      String(explicitCategory).split(",").forEach(add);
    }
    const s = String(text || "");
    for (let i = 0; i < LABEL_RULES.length; i += 1) {
      if (LABEL_RULES[i][1].test(s)) add(LABEL_RULES[i][0]);
    }
    if (!tags.length) add("bug");
    return tags.join(",");
  }

  function summarizeBugTitle(text) {
    const clean = String(text || "").replace(/\s+/g, " ").trim();
    if (!clean) return "Untitled bug report";
    const first = clean.split(/(?<=[.!?])\s+|\s*[\n\r]+\s*/)[0].trim();
    if (first.length <= 84) return first;
    const cut = first.slice(0, 83);
    const sp = cut.lastIndexOf(" ");
    return (sp > 36 ? cut.slice(0, sp) : cut).trim() + "…";
  }

  function buildBugSheetRow(entry) {
    const e = entry || {};
    const description = String(e.description || e.text || "").replace(/\s+/g, " ").trim();
    const title = String(e.title || summarizeBugTitle(description)).trim();
    const priority = inferBugPriority(description, e.priority);
    const label = inferBugLabels(description, e.source, e.category || e.label);
    const note = String(e.note || "").trim();
    const reportedBy = String(e.reportedBy || "").trim();
    return [
      title,
      description,
      "Backlog",
      "Blink the End (apps/blink-breaker)",
      "",
      priority,
      "",
      label,
      note,
      reportedBy,
    ];
  }

  function parseVoiceUtterance(rawText, opts) {
    const options = opts || {};
    const normalized = String(rawText || "").replace(/\s+/g, " ").trim();
    if (!normalized) return { action: "ignore", reason: "empty" };
    if (UNDO_RE.test(normalized)) return { action: "undo" };
    if (CANCEL_RE.test(normalized)) return { action: "cancel" };
    let cleaned = normalized;
    let hadWakeWord = false;
    const m = WAKE_RE.exec(normalized);
    if (m) {
      hadWakeWord = true;
      cleaned = normalized.slice(m[0].length).trim();
    }
    if (options.wakeWordOnly && !hadWakeWord) {
      return { action: "ignore", reason: "no-wake-word" };
    }
    cleaned = cleaned.replace(/^[,.:;\-–—\s]+/, "").trim();
    if (!cleaned || FILLER_RE.test(cleaned)) {
      return { action: "ignore", reason: "filler" };
    }
    const words = cleaned.split(/\s+/).filter(Boolean);
    if (cleaned.length < 8 || words.length < 2) {
      return { action: "ignore", reason: "too-short" };
    }
    return { action: "log", text: cleaned, hadWakeWord };
  }

  const helpers = {
    DEFAULT_BUG_SHEET_ID,
    DEFAULT_BUG_SHEET_TAB,
    WAYMARK_PUBLIC_ORIGIN,
    WAYMARK_BOARD_URL,
    inferBugPriority,
    inferBugLabels,
    summarizeBugTitle,
    buildBugSheetRow,
    parseVoiceUtterance,
  };
  root.BlinkWaymarkHelpers = helpers;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = helpers;
  }

  function readJsonList(key) {
    try {
      const raw = root.localStorage && root.localStorage.getItem(key);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function writeJsonList(key, arr) {
    try {
      if (root.localStorage) root.localStorage.setItem(key, JSON.stringify(arr));
    } catch { /* ignore quota errors */ }
  }

  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachWaymarkAuth = function attachWaymarkAuth(A) {
    let accessToken = null;
    let tokenExpiry = 0;
    let currentUser = null;
    let lastError = "";
    let flushing = false;
    const listeners = [];

    function notify() {
      const snap = getStatus();
      for (let i = 0; i < listeners.length; i += 1) {
        try { listeners[i](snap); } catch { /* ignore listener errors */ }
      }
    }

    function onChange(fn) {
      if (typeof fn === "function") listeners.push(fn);
    }

    function isSameOriginWaymark() {
      return Boolean(root.location && root.location.origin === WAYMARK_PUBLIC_ORIGIN);
    }

    function getNativeWaymark() {
      const b = root.PocketWaymark;
      return b && typeof b.startLogin === "function" && typeof b.getBlob === "function" ? b : null;
    }

    async function refreshMobileBlob(blobOverride) {
      const native = getNativeWaymark();
      if (!native) return false;
      const blob = typeof blobOverride === "string" ? blobOverride : (native.getBlob() || "");
      if (!blob) return false;
      try {
        let data = null;
        let status = 0;
        if (typeof native.refreshBlob === "function") {
          const out = await native.refreshBlob(blob);
          status = (out && out.status) || 0;
          data = out && out.ok ? out : null;
        } else {
          const res = await fetch(MOBILE_REFRESH_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ blob }),
          });
          status = res.status;
          data = res.ok ? await res.json() : null;
        }
        if (!data || !data.access_token) {
          if (status === 401 && typeof native.clearBlob === "function") native.clearBlob();
          accessToken = null;
          tokenExpiry = 0;
          return false;
        }
        accessToken = data.access_token;
        tokenExpiry = Date.now() + (Number(data.expires_in) || 3600) * 1000 - 60000;
        if (data.blob && typeof native.setBlob === "function") native.setBlob(data.blob);
        lastError = "";
        return true;
      } catch {
        return false;
      }
    }

    function getQueue() {
      return readJsonList(QUEUE_KEY);
    }

    function getRecent() {
      return readJsonList(RECENT_KEY);
    }

    function saveRecent(list) {
      writeJsonList(RECENT_KEY, list.slice(0, MAX_RECENT));
    }

    function getStatus() {
      return {
        signedIn: Boolean(accessToken && Date.now() < tokenExpiry),
        user: currentUser,
        queuedCount: getQueue().length,
        recentCount: getRecent().length,
        lastError,
        sheetId: DEFAULT_BUG_SHEET_ID,
        sheetTab: DEFAULT_BUG_SHEET_TAB,
        boardUrl: WAYMARK_BOARD_URL,
        sameOrigin: isSameOriginWaymark(),
      };
    }

    async function fetchUserInfo(token) {
      try {
        const res = await fetch(USERINFO_URL, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return null;
        return await res.json();
      } catch {
        return null;
      }
    }

    async function refreshSameOrigin() {
      if (!isSameOriginWaymark()) return false;
      try {
        const res = await fetch("/waymark/auth/refresh", {
          method: "POST",
          credentials: "include",
        });
        if (!res.ok) {
          accessToken = null;
          tokenExpiry = 0;
          return false;
        }
        const data = await res.json();
        if (!data || !data.access_token) return false;
        accessToken = data.access_token;
        tokenExpiry = Date.now() + (Number(data.expires_in) || 3600) * 1000 - 60000;
        lastError = "";
        return true;
      } catch {
        return false;
      }
    }

    async function ensureToken() {
      if (accessToken && Date.now() < tokenExpiry) return accessToken;
      const ok = await refreshSameOrigin();
      if (ok && accessToken) {
        if (!currentUser) currentUser = await fetchUserInfo(accessToken);
        notify();
        return accessToken;
      }
      const mok = await refreshMobileBlob();
      if (mok && accessToken) {
        if (!currentUser) currentUser = await fetchUserInfo(accessToken);
        notify();
        return accessToken;
      }
      return null;
    }

    function cleanAuthHash() {
      try {
        const h = root.location && root.location.hash;
        if (h === "#waymark_auth_success" || h === "#waymark_auth_error") {
          const clean = root.location.pathname + (root.location.search || "");
          root.history.replaceState(null, "", clean);
        }
      } catch { /* ignore */ }
    }

    async function handleNativeBlob(blob) {
      const ok = await refreshMobileBlob(blob);
      if (ok && accessToken) {
        currentUser = await fetchUserInfo(accessToken);
        lastError = "";
        flushQueue().catch(() => {});
        notify();
        return { ok: true, user: currentUser };
      }
      lastError = "Google Waymark sign-in failed to exchange session.";
      notify();
      return { ok: false, error: lastError };
    }

    async function init() {
      root.__POCKET_WAYMARK_BLOB__ = (blob) => {
        handleNativeBlob(blob).catch(() => {});
      };
      root.__POCKET_WAYMARK_ERROR__ = (msg) => {
        lastError = msg || "Google Waymark sign-in failed or was cancelled.";
        notify();
      };
      const h = root.location && root.location.hash;
      if (h === "#waymark_auth_error") {
        lastError = "Google Waymark sign-in was cancelled or failed.";
      }
      cleanAuthHash();
      const tok = await ensureToken();
      if (tok) {
        if (!currentUser) currentUser = await fetchUserInfo(tok);
        notify();
        flushQueue().catch(() => {});
      } else {
        notify();
      }
      return currentUser;
    }

    function login() {
      lastError = "";
      const native = getNativeWaymark();
      if (native) {
        return new Promise((resolve) => {
          let settled = false;
          const finish = (r) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(r);
          };
          const timer = setTimeout(() => {
            lastError = "Sign-in timed out.";
            notify();
            finish({ ok: false, error: lastError });
          }, 180000);
          root.__POCKET_WAYMARK_BLOB__ = (blob) => {
            handleNativeBlob(blob).then(finish);
          };
          root.__POCKET_WAYMARK_ERROR__ = (msg) => {
            lastError = msg || "Google Waymark sign-in failed or was cancelled.";
            notify();
            finish({ ok: false, error: lastError });
          };
          try {
            native.startLogin();
          } catch {
            lastError = "Could not launch browser sign-in.";
            notify();
            finish({ ok: false, error: lastError });
          }
        });
      }
      if (isSameOriginWaymark()) {
        const ret = (root.location && root.location.pathname) || "/blink-the-end/";
        root.location.href = `/waymark/auth/login?returnTo=${encodeURIComponent(ret)}`;
        return Promise.resolve({ ok: true, redirecting: true });
      }
      return new Promise((resolve) => {
        const origin = root.location ? root.location.origin : "";
        const bridgeUrl = `${WAYMARK_PUBLIC_ORIGIN}/waymark/auth/bridge?origin=${encodeURIComponent(origin)}`;
        const w = 520;
        const h = 640;
        const left = Math.max(0, Math.round((root.screenX || 0) + ((root.outerWidth || 1000) - w) / 2));
        const top = Math.max(0, Math.round((root.screenY || 0) + ((root.outerHeight || 700) - h) / 2));
        const popup = root.open(bridgeUrl, "waymark_auth_bridge", `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`);
        if (!popup) {
          lastError = "Popup blocked — allow popups for Google Waymark sign-in.";
          notify();
          resolve({ ok: false, error: lastError });
          return;
        }
        let settled = false;
        const finish = (result) => {
          if (settled) return;
          settled = true;
          clearInterval(pollTimer);
          clearTimeout(timeoutTimer);
          root.removeEventListener("message", onMessage);
          notify();
          resolve(result);
        };
        const onMessage = async (ev) => {
          if (ev.origin !== WAYMARK_PUBLIC_ORIGIN) return;
          const d = ev.data;
          if (!d || (d.type !== "waymark_auth_token" && d.type !== "waymark_auth_error")) return;
          if (d.type === "waymark_auth_error") {
            lastError = d.error || "Sign-in failed.";
            finish({ ok: false, error: lastError });
            return;
          }
          accessToken = d.access_token;
          tokenExpiry = Date.now() + (Number(d.expires_in) || 3600) * 1000 - 60000;
          currentUser = await fetchUserInfo(accessToken);
          lastError = "";
          flushQueue().catch(() => {});
          finish({ ok: true, user: currentUser });
        };
        root.addEventListener("message", onMessage);
        const pollTimer = setInterval(() => {
          try {
            if (popup.closed) {
              if (!lastError) lastError = "Sign-in window closed.";
              finish({ ok: false, error: lastError });
            }
          } catch { /* ignore COOP */ }
        }, 500);
        const timeoutTimer = setTimeout(() => {
          lastError = "Sign-in timed out.";
          finish({ ok: false, error: lastError });
        }, 120000);
      });
    }

    async function logout() {
      accessToken = null;
      tokenExpiry = 0;
      currentUser = null;
      lastError = "";
      const native = getNativeWaymark();
      if (native && typeof native.clearBlob === "function") {
        try { native.clearBlob(); } catch { /* ignore */ }
      }
      if (isSameOriginWaymark()) {
        try {
          await fetch("/waymark/auth/logout", { method: "POST", credentials: "include" });
        } catch { /* ignore */ }
      }
      notify();
    }

    function enqueue(entry) {
      const q = getQueue();
      q.push(entry);
      writeJsonList(QUEUE_KEY, q);
      notify();
    }

    function recordRecent(item) {
      const list = getRecent().filter((r) => r.id !== item.id);
      list.unshift(item);
      saveRecent(list);
      notify();
    }

    function updateRecentStatus(id, patch) {
      const list = getRecent();
      for (let i = 0; i < list.length; i += 1) {
        if (list[i].id === id) {
          list[i] = Object.assign({}, list[i], patch);
          break;
        }
      }
      saveRecent(list);
      notify();
    }

    async function postRow(token, row) {
      const range = encodeURIComponent(`${DEFAULT_BUG_SHEET_TAB}!A1`);
      const url = `${SHEETS_API_BASE}/${DEFAULT_BUG_SHEET_ID}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`;
      return fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ values: [row] }),
      });
    }

    async function appendBugRow(rawEntry, opts) {
      const fromQueue = Boolean(opts && opts.fromQueue);
      const id = rawEntry.id || `bug_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const reporter = (currentUser && (currentUser.name || currentUser.email)) ||
        (A && A.browserPlayerName) || "Pilot";
      const entry = Object.assign({ id, ts: Date.now() }, rawEntry, {
        reportedBy: rawEntry.reportedBy || reporter,
      });
      const row = buildBugSheetRow(entry);
      const tok = await ensureToken();
      if (!tok) {
        if (!fromQueue) {
          enqueue(entry);
          recordRecent({
            id, ts: entry.ts, title: row[0], description: row[1],
            priority: row[5], label: row[7], note: row[8], reportedBy: row[9],
            status: "queued", updatedRange: "",
          });
        }
        return { ok: false, queued: true, id, row };
      }

      let res;
      try {
        res = await postRow(tok, row);
        if (res.status === 401) {
          accessToken = null;
          tokenExpiry = 0;
          const refreshed = await ensureToken();
          if (refreshed) res = await postRow(refreshed, row);
        }
      } catch (err) {
        lastError = String((err && err.message) || "Network error");
        if (!fromQueue) {
          enqueue(entry);
          recordRecent({
            id, ts: entry.ts, title: row[0], description: row[1],
            priority: row[5], label: row[7], note: row[8], reportedBy: row[9],
            status: "queued", updatedRange: "",
          });
        }
        return { ok: false, queued: true, id, row, error: lastError };
      }

      if (!res.ok) {
        let msg = `Sheets append failed (${res.status})`;
        if (res.status === 401) {
          accessToken = null;
          tokenExpiry = 0;
          msg = "Session expired — please sign in to Waymark again.";
        } else if (res.status === 403) {
          msg = "Permission denied — ensure this Google account can edit the bug board.";
        }
        lastError = msg;
        if (!fromQueue) {
          enqueue(entry);
          recordRecent({
            id, ts: entry.ts, title: row[0], description: row[1],
            priority: row[5], label: row[7], note: row[8], reportedBy: row[9],
            status: "queued", updatedRange: "",
          });
        }
        notify();
        return { ok: false, queued: true, id, row, status: res.status, error: msg };
      }

      const data = await res.json().catch(() => ({}));
      const updatedRange = (data && data.updates && data.updates.updatedRange) || "";
      lastError = "";
      recordRecent({
        id, ts: entry.ts, title: row[0], description: row[1],
        priority: row[5], label: row[7], note: row[8], reportedBy: row[9],
        status: "synced", updatedRange,
      });
      return { ok: true, id, updatedRange, row };
    }

    async function undoBugRow(id, updatedRange) {
      if (updatedRange) {
        const tok = await ensureToken();
        if (!tok) return { ok: false, error: "Sign in required to undo synced row." };
        const url = `${SHEETS_API_BASE}/${DEFAULT_BUG_SHEET_ID}/values/${encodeURIComponent(updatedRange)}:clear`;
        const res = await fetch(url, {
          method: "POST",
          headers: { Authorization: `Bearer ${tok}` },
        });
        if (!res.ok) return { ok: false, error: `Undo failed (${res.status})` };
      } else if (id) {
        const nextQ = getQueue().filter((item) => item.id !== id);
        writeJsonList(QUEUE_KEY, nextQ);
      }
      if (id) updateRecentStatus(id, { status: "undone" });
      return { ok: true };
    }

    async function flushQueue() {
      if (flushing) return { ok: true, synced: 0, remaining: getQueue().length };
      const q = getQueue();
      if (!q.length) return { ok: true, synced: 0, remaining: 0 };
      const tok = await ensureToken();
      if (!tok) return { ok: false, synced: 0, remaining: q.length };
      flushing = true;
      let synced = 0;
      const remaining = [];
      try {
        for (let i = 0; i < q.length; i += 1) {
          const res = await appendBugRow(q[i], { fromQueue: true });
          if (res.ok) {
            synced += 1;
          } else {
            remaining.push(q[i]);
            for (let j = i + 1; j < q.length; j += 1) remaining.push(q[j]);
            break;
          }
        }
        writeJsonList(QUEUE_KEY, remaining);
      } finally {
        flushing = false;
        notify();
      }
      return { ok: remaining.length === 0, synced, remaining: remaining.length };
    }

    A.waymark = {
      init,
      login,
      logout,
      getStatus,
      getQueue,
      getRecent,
      appendBugRow,
      undoBugRow,
      flushQueue,
      onChange,
      boardUrl: WAYMARK_BOARD_URL,
      sheetId: DEFAULT_BUG_SHEET_ID,
      helpers,
    };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
