(function (root) {
  "use strict";

  const DEFAULT_BUG_SHEET_ID = "1PheyJMYOnCxNjmOZn56nnnAuHj3eAqYQNLve7HMMr3M";
  const DEFAULT_BUG_SHEET_TAB = "Sheet1";
  const WAYMARK_PUBLIC_ORIGIN = "https://swiftirons.com";
  const WAYMARK_BOARD_URL = `${WAYMARK_PUBLIC_ORIGIN}/waymark/#/sheet/${DEFAULT_BUG_SHEET_ID}`;
  const SHEETS_API_BASE = "https://sheets.googleapis.com/v4/spreadsheets";
  const QUEUE_KEY = "bb.bugQueue.v1";
  const RECENT_KEY = "bb.bugRecent.v1";
  const WEB_BLOB_KEY = "bb.waymarkBlob.v1";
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

  function resolveB2eWaymarkAuth() {
    if (root && root.B2eWaymarkAuth && typeof root.B2eWaymarkAuth.createAuthClient === "function") {
      return root.B2eWaymarkAuth;
    }
    if (typeof require === "function") {
      try {
        return require("../b2e-engine/waymark-auth.js");
      } catch {
        try {
          return require("../../../../shared/b2e-engine/runtime/waymark-auth.js");
        } catch {
          return null;
        }
      }
    }
    return null;
  }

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
      "Blink the End",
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
    const b2eAuthMod = resolveB2eWaymarkAuth();
    if (!b2eAuthMod) {
      throw new Error("B2eWaymarkAuth runtime module is required");
    }

    const core = b2eAuthMod.createAuthClient({
      origin: WAYMARK_PUBLIC_ORIGIN,
      blobStorageKey: WEB_BLOB_KEY,
      defaultReturnPath: "/blink-the-end/",
      sheetsApiBase: SHEETS_API_BASE,
    });

    let lastError = "";
    let flushing = false;
    let wasSignedIn = false;
    const listeners = [];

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
      const st = core.getStatus();
      return {
        signedIn: st.signedIn,
        user: st.user,
        queuedCount: getQueue().length,
        recentCount: getRecent().length,
        lastError: lastError || st.lastError,
        sheetId: DEFAULT_BUG_SHEET_ID,
        sheetTab: DEFAULT_BUG_SHEET_TAB,
        boardUrl: WAYMARK_BOARD_URL,
        sameOrigin: st.sameOrigin,
        hasNativeBridge: st.hasNativeBridge,
      };
    }

    function notify() {
      const snap = getStatus();
      for (let i = 0; i < listeners.length; i += 1) {
        try { listeners[i](snap); } catch { /* ignore listener errors */ }
      }
    }

    function onChange(fn) {
      if (typeof fn === "function") listeners.push(fn);
    }

    core.onChange((st) => {
      if (st.lastError && !lastError) lastError = st.lastError;
      const justSignedIn = st.signedIn && !wasSignedIn;
      wasSignedIn = st.signedIn;
      notify();
      if (justSignedIn && !flushing && getQueue().length > 0) {
        flushQueue().catch(() => {});
      }
    });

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

    async function appendBugRow(rawEntry, opts) {
      const fromQueue = Boolean(opts && opts.fromQueue);
      const st = core.getStatus();
      const id = rawEntry.id || `bug_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const reporter = (st.user && (st.user.name || st.user.email)) ||
        (A && A.browserPlayerName) || "Pilot";
      const entry = Object.assign({ id, ts: Date.now() }, rawEntry, {
        reportedBy: rawEntry.reportedBy || reporter,
      });
      const row = buildBugSheetRow(entry);
      const tok = await core.ensureToken();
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

      const range = encodeURIComponent(`${DEFAULT_BUG_SHEET_TAB}!A1`);
      const url = `${SHEETS_API_BASE}/${DEFAULT_BUG_SHEET_ID}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`;
      let res;
      try {
        res = await core.fetchAuthorized(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ values: [row] }),
        });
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
          core.invalidateToken();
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
        const tok = await core.ensureToken();
        if (!tok) return { ok: false, error: "Sign in required to undo synced row." };
        const url = `${SHEETS_API_BASE}/${DEFAULT_BUG_SHEET_ID}/values/${encodeURIComponent(updatedRange)}:clear`;
        const res = await core.fetchAuthorized(url, { method: "POST" });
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
      const tok = await core.ensureToken();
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

    function init() {
      return core.init().then((user) => {
        if (user) flushQueue().catch(() => {});
        return user;
      });
    }

    function login() {
      lastError = "";
      return core.login();
    }

    function logout() {
      lastError = "";
      return core.logout();
    }

    A.waymark = {
      init,
      login,
      startLogin: login,
      logout,
      getStatus,
      getQueue,
      getRecent,
      appendBugRow,
      undoBugRow,
      flushQueue,
      ensureToken: core.ensureToken,
      getCachedToken: core.getCachedToken,
      fetchAuthorized: core.fetchAuthorized,
      createSheetSignalAdapter: core.createSheetSignalAdapter,
      createCoopSheet: core.createCoopSheet,
      createDriveTransport: core.createDriveTransport,
      onChange,
      boardUrl: WAYMARK_BOARD_URL,
      sheetId: DEFAULT_BUG_SHEET_ID,
      helpers,
    };
    A.waymarkAuth = A.waymark;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
