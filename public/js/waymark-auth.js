(function (root) {
  "use strict";

  // WebView 74 safe: strict ES5 syntax (var/function only).

  var DEFAULT_BUG_SHEET_ID = "1PheyJMYOnCxNjmOZn56nnnAuHj3eAqYQNLve7HMMr3M";
  var DEFAULT_BUG_SHEET_TAB = "Sheet1";
  var WAYMARK_PUBLIC_ORIGIN = "https://swiftirons.com";
  var WAYMARK_BOARD_URL = WAYMARK_PUBLIC_ORIGIN + "/waymark/#/sheet/" + DEFAULT_BUG_SHEET_ID;
  var SHEETS_API_BASE = "https://sheets.googleapis.com/v4/spreadsheets";
  var QUEUE_KEY = "bb.bugQueue.v1";
  var RECENT_KEY = "bb.bugRecent.v1";
  var WEB_BLOB_KEY = "bb.waymarkBlob.v1";
  var MAX_RECENT = 25;

  var P0_RE = /\b(crash\w*|freeze\w*|froze|frozen|soft-?lock\w*|black screen|unplayable|deadlock\w*)\b/i;
  var P1_RE = /\b(bug\w*|broken|break\w*|glitch\w*|overlap\w*|can't|cannot|doesn't|does not|won't|missing|wrong|fail\w*|stuck|flicker\w*|jitter\w*)\b/i;
  var FILLER_RE = /^(uh+|um+|oh+|ah+|hmm+|nice|whoa|wow|yes|yeah|no|nope|ok|okay|cool|ouch|hey|wait|oh man|oh no)$/i;
  var UNDO_RE = /^(undo|undo last|undo bug|delete last bug|cancel last)\b/i;
  var CANCEL_RE = /^(cancel|never\s*mind|scratch that|ignore that|disregard)\b/i;
  var WAKE_RE = /^(?:hey\s+polly[\s,:-]+|polly[\s,:-]+)?(?:log\s+a?\s*bug|bug\s*report|report\s+a?\s*bug|bug|feedback|note|issue|fix|idea|polish|todo)[\s,:-]+/i;

  var LABEL_RULES = [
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
      } catch (e1) {
        try {
          return require("../../../../shared/b2e-engine/runtime/waymark-auth.js");
        } catch (e2) {
          return null;
        }
      }
    }
    return null;
  }

  function inferBugPriority(text, explicitPriority) {
    var exp = String(explicitPriority || "").trim().toUpperCase();
    if (exp === "P0" || exp === "P1" || exp === "P2" || exp === "P3") return exp;
    var s = String(text || "");
    if (P0_RE.test(s)) return "P0";
    if (P1_RE.test(s)) return "P1";
    return "P2";
  }

  function inferBugLabels(text, source, explicitCategory) {
    var tags = [];
    function add(t) {
      var norm = String(t || "").trim().toLowerCase();
      if (norm && norm !== "auto" && tags.indexOf(norm) < 0) tags.push(norm);
    }
    if (source === "voice") add("voice-bug");
    if (explicitCategory && String(explicitCategory).toLowerCase() !== "auto") {
      var parts = String(explicitCategory).split(",");
      for (var p = 0; p < parts.length; p += 1) add(parts[p]);
    }
    var s = String(text || "");
    for (var i = 0; i < LABEL_RULES.length; i += 1) {
      if (LABEL_RULES[i][1].test(s)) add(LABEL_RULES[i][0]);
    }
    if (!tags.length) add("bug");
    return tags.join(",");
  }

  function summarizeBugTitle(text) {
    var clean = String(text || "").replace(/\s+/g, " ").trim();
    if (!clean) return "Untitled bug report";
    var lineMatch = clean.split(/\s*[\n\r]+\s*/)[0].trim();
    var sentMatch = /^([\s\S]*?[.!?])(?:\s+|$)/.exec(lineMatch);
    var first = (sentMatch ? sentMatch[1] : lineMatch).trim();
    if (first.length <= 84) return first;
    var cut = first.slice(0, 83);
    var sp = cut.lastIndexOf(" ");
    return (sp > 36 ? cut.slice(0, sp) : cut).trim() + "\u2026";
  }

  function buildBugSheetRow(entry) {
    var e = entry || {};
    var description = String(e.description || e.text || "").replace(/\s+/g, " ").trim();
    var title = String(e.title || summarizeBugTitle(description)).trim();
    var priority = inferBugPriority(description, e.priority);
    var label = inferBugLabels(description, e.source, e.category || e.label);
    var note = String(e.note || "").trim();
    var reportedBy = String(e.reportedBy || "").trim();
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
    var options = opts || {};
    var normalized = String(rawText || "").replace(/\s+/g, " ").trim();
    if (!normalized) return { action: "ignore", reason: "empty" };
    if (UNDO_RE.test(normalized)) return { action: "undo" };
    if (CANCEL_RE.test(normalized)) return { action: "cancel" };
    var cleaned = normalized;
    var hadWakeWord = false;
    var m = WAKE_RE.exec(normalized);
    if (m) {
      hadWakeWord = true;
      cleaned = normalized.slice(m[0].length).trim();
    }
    if (options.wakeWordOnly && !hadWakeWord) {
      return { action: "ignore", reason: "no-wake-word" };
    }
    cleaned = cleaned.replace(/^[,.:;\-\u2013\u2014\s]+/, "").trim();
    if (!cleaned || FILLER_RE.test(cleaned)) {
      return { action: "ignore", reason: "filler" };
    }
    var rawWords = cleaned.split(/\s+/);
    var words = [];
    for (var wi = 0; wi < rawWords.length; wi += 1) {
      if (rawWords[wi]) words.push(rawWords[wi]);
    }
    if (cleaned.length < 8 || words.length < 2) {
      return { action: "ignore", reason: "too-short" };
    }
    return { action: "log", text: cleaned, hadWakeWord: hadWakeWord };
  }

  var helpers = {
    DEFAULT_BUG_SHEET_ID: DEFAULT_BUG_SHEET_ID,
    DEFAULT_BUG_SHEET_TAB: DEFAULT_BUG_SHEET_TAB,
    WAYMARK_PUBLIC_ORIGIN: WAYMARK_PUBLIC_ORIGIN,
    WAYMARK_BOARD_URL: WAYMARK_BOARD_URL,
    inferBugPriority: inferBugPriority,
    inferBugLabels: inferBugLabels,
    summarizeBugTitle: summarizeBugTitle,
    buildBugSheetRow: buildBugSheetRow,
    parseVoiceUtterance: parseVoiceUtterance,
  };
  root.BlinkWaymarkHelpers = helpers;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = helpers;
  }

  function readJsonList(key) {
    try {
      var raw = root.localStorage && root.localStorage.getItem(key);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function writeJsonList(key, arr) {
    try {
      if (root.localStorage) root.localStorage.setItem(key, JSON.stringify(arr));
    } catch (e) { /* ignore quota errors */ }
  }

  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachWaymarkAuth = function attachWaymarkAuth(A) {
    var b2eAuthMod = resolveB2eWaymarkAuth();
    if (!b2eAuthMod) {
      throw new Error("B2eWaymarkAuth runtime module is required");
    }

    var core = b2eAuthMod.createAuthClient({
      origin: WAYMARK_PUBLIC_ORIGIN,
      blobStorageKey: WEB_BLOB_KEY,
      defaultReturnPath: "/blink-the-end/",
      sheetsApiBase: SHEETS_API_BASE,
    });

    var lastError = "";
    var flushing = false;
    var wasSignedIn = false;
    var listeners = [];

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
      var st = core.getStatus();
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
      var snap = getStatus();
      for (var i = 0; i < listeners.length; i += 1) {
        try { listeners[i](snap); } catch (e) { /* ignore listener errors */ }
      }
    }

    function onChange(fn) {
      if (typeof fn === "function") listeners.push(fn);
    }

    core.onChange(function (st) {
      if (st.lastError && !lastError) lastError = st.lastError;
      var justSignedIn = st.signedIn && !wasSignedIn;
      wasSignedIn = st.signedIn;
      notify();
      if (justSignedIn && !flushing && getQueue().length > 0) {
        flushQueue().catch(function () {});
      }
    });

    function enqueue(entry) {
      var q = getQueue();
      q.push(entry);
      writeJsonList(QUEUE_KEY, q);
      notify();
    }

    function recordRecent(item) {
      var prev = getRecent();
      var list = [];
      for (var i = 0; i < prev.length; i += 1) {
        if (prev[i] && prev[i].id !== item.id) list.push(prev[i]);
      }
      list.unshift(item);
      saveRecent(list);
      notify();
    }

    function updateRecentStatus(id, patch) {
      var list = getRecent();
      for (var i = 0; i < list.length; i += 1) {
        if (list[i].id === id) {
          list[i] = Object.assign({}, list[i], patch);
          break;
        }
      }
      saveRecent(list);
      notify();
    }

    function queueFallback(fromQueue, entry, id, row) {
      if (!fromQueue) {
        enqueue(entry);
        recordRecent({
          id: id, ts: entry.ts, title: row[0], description: row[1],
          priority: row[5], label: row[7], note: row[8], reportedBy: row[9],
          status: "queued", updatedRange: "",
        });
      }
    }

    function appendBugRow(rawEntry, opts) {
      var fromQueue = Boolean(opts && opts.fromQueue);
      var st = core.getStatus();
      var id = (rawEntry && rawEntry.id) || ("bug_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6));
      var reporter = (st.user && (st.user.name || st.user.email)) ||
        (A && A.browserPlayerName) || "Pilot";
      var entry = Object.assign({ id: id, ts: Date.now() }, rawEntry, {
        reportedBy: (rawEntry && rawEntry.reportedBy) || reporter,
      });
      var row = buildBugSheetRow(entry);
      return Promise.resolve(core.ensureToken()).then(function (tok) {
        if (!tok) {
          queueFallback(fromQueue, entry, id, row);
          return { ok: false, queued: true, id: id, row: row };
        }
        var range = encodeURIComponent(DEFAULT_BUG_SHEET_TAB + "!A1");
        var url = SHEETS_API_BASE + "/" + DEFAULT_BUG_SHEET_ID + "/values/" + range + ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS";
        return core.fetchAuthorized(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ values: [row] }),
        }).then(function (res) {
          if (!res.ok) {
            var msg = "Sheets append failed (" + res.status + ")";
            if (res.status === 401) {
              core.invalidateToken();
              msg = "Session expired \u2014 please sign in to Waymark again.";
            } else if (res.status === 403) {
              msg = "Permission denied \u2014 ensure this Google account can edit the bug board.";
            }
            lastError = msg;
            queueFallback(fromQueue, entry, id, row);
            notify();
            return { ok: false, queued: true, id: id, row: row, status: res.status, error: msg };
          }
          return res.json().catch(function () { return {}; }).then(function (data) {
            var updatedRange = (data && data.updates && data.updates.updatedRange) || "";
            lastError = "";
            recordRecent({
              id: id, ts: entry.ts, title: row[0], description: row[1],
              priority: row[5], label: row[7], note: row[8], reportedBy: row[9],
              status: "synced", updatedRange: updatedRange,
            });
            return { ok: true, id: id, updatedRange: updatedRange, row: row };
          });
        }, function (err) {
          lastError = String((err && err.message) || "Network error");
          queueFallback(fromQueue, entry, id, row);
          return { ok: false, queued: true, id: id, row: row, error: lastError };
        });
      });
    }

    function undoBugRow(id, updatedRange) {
      if (updatedRange) {
        return Promise.resolve(core.ensureToken()).then(function (tok) {
          if (!tok) return { ok: false, error: "Sign in required to undo synced row." };
          var url = SHEETS_API_BASE + "/" + DEFAULT_BUG_SHEET_ID + "/values/" + encodeURIComponent(updatedRange) + ":clear";
          return core.fetchAuthorized(url, { method: "POST" }).then(function (res) {
            if (!res.ok) return { ok: false, error: "Undo failed (" + res.status + ")" };
            if (id) updateRecentStatus(id, { status: "undone" });
            return { ok: true };
          });
        });
      }
      if (id) {
        var curQ = getQueue();
        var nextQ = [];
        for (var i = 0; i < curQ.length; i += 1) {
          if (curQ[i] && curQ[i].id !== id) nextQ.push(curQ[i]);
        }
        writeJsonList(QUEUE_KEY, nextQ);
        updateRecentStatus(id, { status: "undone" });
      }
      return Promise.resolve({ ok: true });
    }

    function flushQueue() {
      if (flushing) return Promise.resolve({ ok: true, synced: 0, remaining: getQueue().length });
      var q = getQueue();
      if (!q.length) return Promise.resolve({ ok: true, synced: 0, remaining: 0 });
      return Promise.resolve(core.ensureToken()).then(function (tok) {
        if (!tok) return { ok: false, synced: 0, remaining: q.length };
        flushing = true;
        var synced = 0;
        var remaining = [];
        var idx = 0;
        function stepNext() {
          if (idx >= q.length) return Promise.resolve();
          var curItem = q[idx];
          idx += 1;
          return appendBugRow(curItem, { fromQueue: true }).then(function (res) {
            if (res && res.ok) {
              synced += 1;
              return stepNext();
            }
            remaining.push(curItem);
            for (var j = idx; j < q.length; j += 1) remaining.push(q[j]);
            return Promise.resolve();
          });
        }
        return stepNext().then(function () {
          writeJsonList(QUEUE_KEY, remaining);
          flushing = false;
          notify();
          return { ok: remaining.length === 0, synced: synced, remaining: remaining.length };
        }, function (err) {
          flushing = false;
          notify();
          throw err;
        });
      });
    }

    function init() {
      return core.init().then(function (user) {
        if (user) flushQueue().catch(function () {});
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
      init: init,
      login: login,
      startLogin: login,
      logout: logout,
      getStatus: getStatus,
      getQueue: getQueue,
      getRecent: getRecent,
      appendBugRow: appendBugRow,
      undoBugRow: undoBugRow,
      flushQueue: flushQueue,
      ensureToken: core.ensureToken,
      getCachedToken: core.getCachedToken,
      fetchAuthorized: core.fetchAuthorized,
      createSheetSignalAdapter: core.createSheetSignalAdapter,
      createCoopSheet: core.createCoopSheet,
      createDriveTransport: core.createDriveTransport,
      onChange: onChange,
      boardUrl: WAYMARK_BOARD_URL,
      sheetId: DEFAULT_BUG_SHEET_ID,
      helpers: helpers,
    };
    A.waymarkAuth = A.waymark;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
