(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.B2eTutorialSystem = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // WebView 74 safe: ES5-compatible syntax only (var/function only).
  // Decoupled, game-agnostic interactive step-by-step tutorial/onboarding system.

  var DISPLAY_MODES = { CARD: "card", COMPACT: "compact", OFF: "off" };
  var INPUT_MODES = { TOUCH: "touch", GAMEPAD: "gamepad", KEYBOARD: "keyboard" };
  var STATUS = { IDLE: "idle", ACTIVE: "active", PAUSED: "paused", COMPLETED: "completed", SKIPPED: "skipped" };
  var DEFAULT_STORAGE_KEY = "b2e.tutorial.v1";
  var STYLE_ID = "b2e-tutorial-styles";

  var DEFAULT_STYLES = [
    ".b2e-tut-root{position:fixed;left:0;right:0;z-index:900;display:flex;justify-content:center;pointer-events:none;padding:max(12px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));font-family:var(--b2e-font,var(--font,system-ui,-apple-system,sans-serif));color:var(--b2e-text,var(--text,#f8fafc));}",
    ".b2e-tut-pos-top{top:0;bottom:auto;}.b2e-tut-pos-bottom{top:auto;bottom:0;}.b2e-tut-pos-center{top:50%;bottom:auto;transform:translateY(-50%);}",
    ".b2e-tut-hidden{display:none !important;}",
    ".b2e-tut-card{pointer-events:auto;width:min(440px,100%);background:var(--b2e-surface,var(--surface,rgba(15,23,42,0.96)));border:1px solid var(--b2e-border,var(--border,rgba(148,163,184,0.3)));border-radius:var(--b2e-radius,14px);box-shadow:0 12px 32px rgba(2,6,23,0.55);padding:14px 16px;display:flex;flex-direction:column;gap:10px;transition:opacity 180ms ease,transform 180ms ease;}",
    ".b2e-tut-head{display:flex;align-items:center;gap:8px;}",
    ".b2e-tut-badge{font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;padding:3px 8px;border-radius:999px;background:var(--b2e-accent-soft,rgba(245,158,11,0.18));color:var(--b2e-accent,var(--accent,#fbbf24));}",
    ".b2e-tut-counter{font-size:12px;font-weight:600;color:var(--b2e-muted,var(--muted,#94a3b8));margin-right:auto;}",
    ".b2e-tut-icon-btn{min-width:44px;min-height:44px;border:1px solid var(--b2e-border,var(--border,rgba(148,163,184,0.28)));background:transparent;color:inherit;border-radius:10px;font-size:16px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;}",
    ".b2e-tut-title{margin:0;font-size:16px;font-weight:700;line-height:1.25;}.b2e-tut-body{margin:0;font-size:14px;line-height:1.45;color:var(--b2e-text-soft,#e2e8f0);}",
    ".b2e-tut-hint{align-self:flex-start;font-size:12px;font-weight:600;padding:4px 10px;border-radius:8px;background:rgba(148,163,184,0.14);border:1px solid rgba(148,163,184,0.24);}",
    ".b2e-tut-prog-wrap{display:flex;flex-direction:column;gap:4px;}.b2e-tut-prog-label{font-size:12px;color:var(--b2e-muted,var(--muted,#94a3b8));display:flex;justify-content:space-between;}",
    ".b2e-tut-prog{width:100%;height:8px;border:0;border-radius:999px;background:rgba(148,163,184,0.2);overflow:hidden;appearance:none;-webkit-appearance:none;accent-color:var(--b2e-accent,var(--accent,#fbbf24));}",
    ".b2e-tut-prog::-webkit-progress-bar{background:rgba(148,163,184,0.2);border-radius:999px;}.b2e-tut-prog::-webkit-progress-value{background:var(--b2e-accent,var(--accent,#fbbf24));border-radius:999px;transition:width 180ms ease;}.b2e-tut-prog::-moz-progress-bar{background:var(--b2e-accent,var(--accent,#fbbf24));border-radius:999px;}",
    ".b2e-tut-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;}",
    ".b2e-tut-btn{min-height:44px;min-width:68px;padding:0 14px;border-radius:10px;border:1px solid var(--b2e-border,var(--border,rgba(148,163,184,0.3)));background:rgba(30,41,59,0.85);color:inherit;font-size:13px;font-weight:700;cursor:pointer;}",
    ".b2e-tut-btn-primary{background:var(--b2e-accent,var(--accent,#f59e0b));color:#0b1120;border-color:transparent;}",
    ".b2e-tut-btn-subtle{background:transparent;border-color:transparent;color:var(--b2e-muted,var(--muted,#94a3b8));margin-right:auto;}",
    ".b2e-tut-btn:disabled{opacity:0.45;cursor:not-allowed;}",
    ".b2e-tut-btn:focus-visible,.b2e-tut-icon-btn:focus-visible,.b2e-tut-compact-btn:focus-visible{outline:2px solid var(--b2e-accent,var(--accent,#fbbf24));outline-offset:2px;}",
    ".b2e-tut-compact{pointer-events:auto;}",
    ".b2e-tut-compact-btn{min-height:44px;padding:0 14px;border-radius:999px;border:1px solid var(--b2e-accent,var(--accent,#fbbf24));background:var(--b2e-surface,var(--surface,rgba(15,23,42,0.96)));color:inherit;font-size:13px;font-weight:700;display:inline-flex;align-items:center;gap:8px;cursor:pointer;box-shadow:0 8px 20px rgba(2,6,23,0.45);}",
    ".b2e-tut-highlight{position:relative;z-index:890;box-shadow:0 0 0 3px var(--b2e-accent,var(--accent,#fbbf24)),0 0 0 8px rgba(245,158,11,0.22) !important;border-radius:10px;}",
    "@media (prefers-reduced-motion:reduce){.b2e-tut-card,.b2e-tut-prog::-webkit-progress-value{transition:none !important;}}"
  ].join("\n");

  function isValidEnum(obj, val) {
    var keys = Object.keys(obj);
    for (var i = 0; i < keys.length; i += 1) { if (obj[keys[i]] === val) return true; }
    return false;
  }

  function cloneMapObj(src) {
    var out = {};
    if (!src || typeof src !== "object") return out;
    var keys = Object.keys(src);
    for (var i = 0; i < keys.length; i += 1) out[keys[i]] = src[keys[i]];
    return out;
  }

  function validateSequence(sequence) {
    var errors = [];
    if (!sequence || typeof sequence !== "object") return { ok: false, errors: ["sequence must be an object"] };
    if (typeof sequence.id !== "string" || !sequence.id.trim()) errors.push("sequence.id must be a non-empty string");
    if (!Array.isArray(sequence.steps) || sequence.steps.length === 0) {
      errors.push("sequence.steps must be a non-empty array");
      return { ok: false, errors: errors };
    }
    var seen = {};
    for (var i = 0; i < sequence.steps.length; i += 1) {
      var step = sequence.steps[i];
      var p = "steps[" + i + "]";
      if (!step || typeof step !== "object") { errors.push(p + " must be an object"); continue; }
      if (typeof step.id !== "string" || !step.id.trim()) errors.push(p + ".id must be a non-empty string");
      else if (seen[step.id]) errors.push(p + ".id duplicates '" + step.id + "'");
      else seen[step.id] = true;
      var hasTitle = typeof step.title === "string" && step.title.trim().length > 0;
      var hasBody = typeof step.body === "string" && step.body.trim().length > 0;
      if (!hasTitle && !hasBody) errors.push(p + " requires non-empty title or body");
      if (step.objective !== undefined && step.objective !== null) {
        if (typeof step.objective !== "object") errors.push(p + ".objective must be an object");
        else if (step.objective.count !== undefined) {
          var cnt = Number(step.objective.count);
          if (!isFinite(cnt) || cnt < 1) errors.push(p + ".objective.count must be >= 1");
        }
      }
    }
    return { ok: errors.length === 0, errors: errors };
  }

  function resolveHint(step, inputMode) {
    if (!step || !step.hints || typeof step.hints !== "object") return "";
    if (inputMode && typeof step.hints[inputMode] === "string" && step.hints[inputMode]) return step.hints[inputMode];
    return step.hints.keyboard || step.hints.touch || step.hints.gamepad || "";
  }

  function getTargetCount(step) {
    if (!step || !step.objective || typeof step.objective !== "object") return 0;
    var c = Math.floor(Number(step.objective.count));
    return isFinite(c) && c >= 1 ? c : 1;
  }

  function getSafeStorage(s) {
    return s && typeof s.getItem === "function" && typeof s.setItem === "function" ? s : null;
  }

  function createTutorial(opts) {
    var o = opts || {};
    var storage = getSafeStorage(o.storage);
    var storageKey = typeof o.storageKey === "string" && o.storageKey ? o.storageKey : DEFAULT_STORAGE_KEY;
    var autoSave = o.autoSave !== undefined ? Boolean(o.autoSave) : Boolean(storage);
    var inputMode = isValidEnum(INPUT_MODES, o.inputMode) ? o.inputMode : INPUT_MODES.KEYBOARD;
    var displayMode = isValidEnum(DISPLAY_MODES, o.displayMode) ? o.displayMode : DISPLAY_MODES.CARD;
    var context = o.context && typeof o.context === "object" ? o.context : {};
    var sequences = {}, completedSequences = {}, completedStepIds = {}, listeners = {};
    var status = STATUS.IDLE, activeSeqId = null, activeStepIdx = -1;
    var progress = 0, stepElapsedMs = 0, autoAdvanceTimerMs = -1;

    function emit(event, payload) {
      var list = listeners[event];
      if (!list || !list.length) return;
      var snap = list.slice();
      for (var i = 0; i < snap.length; i += 1) snap[i](payload);
    }
    function off(event, fn) {
      var list = listeners[event];
      if (!list) return;
      for (var i = list.length - 1; i >= 0; i -= 1) { if (list[i] === fn) list.splice(i, 1); }
    }
    function on(event, fn) {
      if (typeof fn !== "function") return function () {};
      if (!listeners[event]) listeners[event] = [];
      listeners[event].push(fn);
      return function () { off(event, fn); };
    }

    function exportProgress() {
      return {
        version: 1,
        displayMode: displayMode,
        completedSequences: cloneMapObj(completedSequences),
        completedStepIds: cloneMapObj(completedStepIds)
      };
    }
    function saveProgress() {
      if (!storage || !autoSave) return;
      try { storage.setItem(storageKey, JSON.stringify(exportProgress())); } catch (_err) {}
    }
    function importProgress(data) {
      if (!data || typeof data !== "object") return false;
      if (isValidEnum(DISPLAY_MODES, data.displayMode)) displayMode = data.displayMode;
      if (data.completedSequences && typeof data.completedSequences === "object") completedSequences = cloneMapObj(data.completedSequences);
      if (data.completedStepIds && typeof data.completedStepIds === "object") completedStepIds = cloneMapObj(data.completedStepIds);
      return true;
    }
    function loadProgress() {
      if (!storage) return;
      try {
        var raw = storage.getItem(storageKey);
        if (raw) importProgress(JSON.parse(raw));
      } catch (_err) {}
    }

    function registerSequence(seq) {
      var check = validateSequence(seq);
      if (!check.ok) throw new Error("Invalid tutorial sequence: " + check.errors.join("; "));
      sequences[seq.id] = seq;
      return seq.id;
    }
    function isStepEligible(step) {
      return Boolean(step) && (typeof step.condition !== "function" || Boolean(step.condition(context)));
    }
    function getActiveSequence() { return activeSeqId ? sequences[activeSeqId] || null : null; }
    function findEligibleIndex(seq, fromIdx, dir) {
      if (!seq || !seq.steps) return -1;
      for (var i = fromIdx; i >= 0 && i < seq.steps.length; i += dir) {
        if (isStepEligible(seq.steps[i])) return i;
      }
      return -1;
    }
    function getCurrentStep() {
      var seq = getActiveSequence();
      return !seq || activeStepIdx < 0 || activeStepIdx >= seq.steps.length ? null : seq.steps[activeStepIdx];
    }

    function getState() {
      var seq = getActiveSequence();
      var step = getCurrentStep();
      var targetCount = getTargetCount(step);
      var ratio = targetCount > 0 ? Math.min(1, progress / targetCount) : (status === STATUS.COMPLETED ? 1 : 0);
      var prevIdx = seq && activeStepIdx > 0 ? findEligibleIndex(seq, activeStepIdx - 1, -1) : -1;
      return {
        status: status,
        sequenceId: activeSeqId,
        sequenceTitle: seq && seq.title ? seq.title : "",
        stepIndex: activeStepIdx,
        totalSteps: seq ? seq.steps.length : 0,
        step: step,
        resolvedHint: resolveHint(step, inputMode),
        progress: progress,
        targetCount: targetCount,
        progressRatio: ratio,
        completedStepIds: Object.keys(completedStepIds).filter(function (k) { return completedStepIds[k]; }),
        completedSequences: Object.keys(completedSequences).filter(function (k) { return completedSequences[k]; }),
        displayMode: displayMode,
        inputMode: inputMode,
        shouldPauseGame: status === STATUS.ACTIVE && Boolean(step && step.pauseGame),
        canGoBack: status === STATUS.ACTIVE && prevIdx >= 0,
        canGoNext: status === STATUS.ACTIVE && step !== null && (!step.requireAction || targetCount === 0 || progress >= targetCount),
        canSkip: status === STATUS.ACTIVE && step !== null && step.skippable !== false,
        stepElapsedMs: stepElapsedMs
      };
    }

    function emitChange() { emit("change", getState()); }

    function enterStep(idx) {
      var seq = getActiveSequence();
      if (!seq || idx < 0 || idx >= seq.steps.length) return false;
      activeStepIdx = idx;
      progress = 0;
      stepElapsedMs = 0;
      autoAdvanceTimerMs = -1;
      var step = seq.steps[idx];
      if (typeof step.onEnter === "function") step.onEnter(getState());
      emit("step", getState());
      emitChange();
      return true;
    }

    function finishSequence(finalStatus) {
      status = finalStatus;
      autoAdvanceTimerMs = -1;
      if (activeSeqId) completedSequences[activeSeqId] = true;
      saveProgress();
      var snap = getState();
      if (finalStatus === STATUS.COMPLETED) emit("complete", snap);
      if (finalStatus === STATUS.SKIPPED) emit("skip", snap);
      emitChange();
      return snap;
    }

    function advanceFromCurrent() {
      var seq = getActiveSequence();
      if (!seq) return false;
      var nextIdx = findEligibleIndex(seq, activeStepIdx + 1, 1);
      if (nextIdx >= 0) return enterStep(nextIdx);
      finishSequence(STATUS.COMPLETED);
      return true;
    }

    function start(sequenceId, startOpts) {
      var so = startOpts || {};
      var seq = sequences[sequenceId];
      if (!seq) return { ok: false, reason: "sequence-not-found" };
      if (completedSequences[sequenceId] && !so.force) return { ok: false, reason: "already-completed" };
      activeSeqId = sequenceId;
      status = STATUS.ACTIVE;
      var firstIdx = findEligibleIndex(seq, 0, 1);
      if (firstIdx < 0) {
        finishSequence(STATUS.COMPLETED);
        return { ok: true, status: STATUS.COMPLETED };
      }
      emit("start", { sequenceId: sequenceId });
      enterStep(firstIdx);
      return { ok: true, status: status, stepIndex: activeStepIdx };
    }

    function pause() { if (status !== STATUS.ACTIVE) return false; status = STATUS.PAUSED; emitChange(); return true; }
    function resume() { if (status !== STATUS.PAUSED) return false; status = STATUS.ACTIVE; emitChange(); return true; }
    function stop() {
      status = STATUS.IDLE; activeSeqId = null; activeStepIdx = -1;
      progress = 0; stepElapsedMs = 0; autoAdvanceTimerMs = -1;
      emitChange();
    }

    function next(navOpts) {
      if (status !== STATUS.ACTIVE) return false;
      var step = getCurrentStep();
      if (!step) return false;
      if (step.requireAction && progress < getTargetCount(step) && !(navOpts && navOpts.force)) return false;
      completedStepIds[step.id] = true;
      saveProgress();
      return advanceFromCurrent();
    }

    function back() {
      if (status !== STATUS.ACTIVE) return false;
      var seq = getActiveSequence();
      var prevIdx = seq ? findEligibleIndex(seq, activeStepIdx - 1, -1) : -1;
      return prevIdx >= 0 ? enterStep(prevIdx) : false;
    }

    function goTo(stepIdOrIndex) {
      var seq = getActiveSequence();
      if (!seq) return false;
      var idx = -1;
      if (typeof stepIdOrIndex === "number") idx = Math.floor(stepIdOrIndex);
      else {
        for (var i = 0; i < seq.steps.length; i += 1) { if (seq.steps[i].id === stepIdOrIndex) { idx = i; break; } }
      }
      if (idx < 0 || idx >= seq.steps.length) return false;
      status = STATUS.ACTIVE;
      return enterStep(idx);
    }

    function skipStep() {
      var step = getCurrentStep();
      if (status !== STATUS.ACTIVE || !step || step.skippable === false) return false;
      emit("skip", { sequenceId: activeSeqId, stepId: step.id, scope: "step" });
      return advanceFromCurrent();
    }

    function skipAll() {
      if (status !== STATUS.ACTIVE && status !== STATUS.PAUSED) return false;
      finishSequence(STATUS.SKIPPED);
      return true;
    }

    function reset(sequenceId) {
      if (sequenceId) {
        delete completedSequences[sequenceId];
        var seq = sequences[sequenceId];
        if (seq && seq.steps) {
          for (var i = 0; i < seq.steps.length; i += 1) delete completedStepIds[seq.steps[i].id];
        }
        if (activeSeqId === sequenceId) stop(); else emitChange();
      } else {
        completedSequences = {}; completedStepIds = {}; stop();
      }
      saveProgress();
      return true;
    }

    function applyProgressDelta(delta) {
      var step = getCurrentStep();
      var targetCount = getTargetCount(step);
      if (status !== STATUS.ACTIVE || !step || targetCount <= 0) {
        return { matched: false, completed: false, progress: 0, targetCount: 0 };
      }
      var inc = Number(delta);
      if (!isFinite(inc) || inc <= 0) inc = 1;
      progress = Math.min(targetCount, progress + inc);
      var met = progress >= targetCount;
      emit("progress", getState());
      if (met && !completedStepIds[step.id]) {
        completedStepIds[step.id] = true;
        saveProgress();
        if (typeof step.onComplete === "function") step.onComplete(getState());
        emit("stepComplete", getState());
        var delayMs = step.objective && Number(step.objective.autoAdvanceMs);
        if (isFinite(delayMs) && delayMs > 0) { autoAdvanceTimerMs = delayMs; emitChange(); }
        else advanceFromCurrent();
      } else {
        emitChange();
      }
      return { matched: true, completed: met, progress: progress, targetCount: targetCount };
    }

    function recordEvent(eventName, payload) {
      var step = getCurrentStep();
      if (status !== STATUS.ACTIVE || !step || !step.objective || step.objective.event !== eventName) {
        return { matched: false, completed: false, progress: progress, targetCount: getTargetCount(step) };
      }
      if (typeof step.objective.predicate === "function" && !step.objective.predicate(payload, getState())) {
        return { matched: false, completed: false, progress: progress, targetCount: getTargetCount(step) };
      }
      return applyProgressDelta(1);
    }

    function tick(dtMs) {
      if (status !== STATUS.ACTIVE) return false;
      var d = Number(dtMs);
      stepElapsedMs += isFinite(d) && d >= 0 ? d : 0;
      if (autoAdvanceTimerMs >= 0) {
        autoAdvanceTimerMs -= isFinite(d) && d >= 0 ? d : 0;
        if (autoAdvanceTimerMs <= 0) { autoAdvanceTimerMs = -1; advanceFromCurrent(); return true; }
      }
      return false;
    }

    if (Array.isArray(o.sequences)) {
      for (var si = 0; si < o.sequences.length; si += 1) registerSequence(o.sequences[si]);
    } else if (o.sequences && typeof o.sequences === "object") {
      var seqKeys = Object.keys(o.sequences);
      for (var sk = 0; sk < seqKeys.length; sk += 1) {
        var sq = o.sequences[seqKeys[sk]];
        if (sq && !sq.id) sq.id = seqKeys[sk];
        registerSequence(sq);
      }
    } else if (Array.isArray(o.steps) && o.steps.length > 0) {
      registerSequence({ id: o.sequenceId || "default", title: o.title || "", steps: o.steps });
    }
    loadProgress();

    return {
      registerSequence: registerSequence,
      start: start,
      pause: pause,
      resume: resume,
      stop: stop,
      next: next,
      back: back,
      goTo: goTo,
      skipStep: skipStep,
      skipAll: skipAll,
      reset: reset,
      recordEvent: recordEvent,
      recordProgress: applyProgressDelta,
      tick: tick,
      setInputMode: function (m) { if (!isValidEnum(INPUT_MODES, m) || m === inputMode) return false; inputMode = m; emitChange(); return true; },
      setDisplayMode: function (m) { if (!isValidEnum(DISPLAY_MODES, m) || m === displayMode) return false; displayMode = m; saveProgress(); emitChange(); return true; },
      setContext: function (c) { context = c && typeof c === "object" ? c : {}; },
      isActive: function () { return status === STATUS.ACTIVE; },
      isCompleted: function (id) { return Boolean(completedSequences[id]); },
      getState: getState,
      exportProgress: exportProgress,
      importProgress: importProgress,
      on: on,
      off: off
    };
  }

  function ensureStyles(doc) {
    var d = doc || (typeof document !== "undefined" ? document : null);
    if (!d || typeof d.createElement !== "function") return null;
    if (typeof d.getElementById === "function" && d.getElementById(STYLE_ID)) return d.getElementById(STYLE_ID);
    var styleEl = d.createElement("style");
    styleEl.setAttribute("id", STYLE_ID);
    styleEl.textContent = DEFAULT_STYLES;
    var parent = d.head || d.documentElement || d.body;
    if (parent && typeof parent.appendChild === "function") parent.appendChild(styleEl);
    return styleEl;
  }

  function mkEl(doc, tag, className, text) {
    var node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function mountTutorialView(tutorial, container, opts) {
    var o = opts || {};
    var doc = o.document || (container && container.ownerDocument) || (typeof document !== "undefined" ? document : null);
    if (!tutorial || !container || !doc) return { update: function () {}, destroy: function () {} };
    if (o.injectStyles !== false) ensureStyles(doc);

    var rootEl = mkEl(doc, "section", "b2e-tut-root b2e-tut-pos-top b2e-tut-hidden");
    rootEl.setAttribute("role", "region");
    rootEl.setAttribute("aria-live", "polite");
    rootEl.setAttribute("aria-label", o.ariaLabel || "Interactive Tutorial");
    container.appendChild(rootEl);

    var highlightedEl = null;
    function clearHighlight() {
      if (highlightedEl && highlightedEl.classList && typeof highlightedEl.classList.remove === "function") {
        highlightedEl.classList.remove("b2e-tut-highlight");
      }
      highlightedEl = null;
    }
    function applyHighlight(step) {
      clearHighlight();
      if (!step || !step.target || !step.target.selector || typeof doc.querySelector !== "function") return;
      var target = doc.querySelector(step.target.selector);
      if (target && target.classList && typeof target.classList.add === "function") {
        target.classList.add("b2e-tut-highlight");
        highlightedEl = target;
      }
    }
    function clearChildren(node) { while (node.firstChild) node.removeChild(node.firstChild); }

    function update() {
      var st = tutorial.getState();
      if (st.status !== STATUS.ACTIVE || !st.step || st.displayMode === DISPLAY_MODES.OFF) {
        rootEl.className = "b2e-tut-root b2e-tut-pos-top b2e-tut-hidden";
        clearHighlight(); clearChildren(rootEl); return;
      }
      var anchor = st.step.target && st.step.target.anchor ? st.step.target.anchor : "top";
      rootEl.className = "b2e-tut-root " + (anchor === "bottom" ? "b2e-tut-pos-bottom" : (anchor === "center" ? "b2e-tut-pos-center" : "b2e-tut-pos-top"));
      clearChildren(rootEl); applyHighlight(st.step);

      if (st.displayMode === DISPLAY_MODES.COMPACT) {
        var wrap = mkEl(doc, "div", "b2e-tut-compact");
        var pill = mkEl(doc, "button", "b2e-tut-compact-btn", (st.stepIndex + 1) + "/" + st.totalSteps + "  " + (st.step.title || "Tip"));
        pill.setAttribute("type", "button"); pill.setAttribute("aria-label", "Expand tutorial step"); pill.setAttribute("aria-expanded", "false");
        pill.addEventListener("click", function () { tutorial.setDisplayMode(DISPLAY_MODES.CARD); });
        wrap.appendChild(pill); rootEl.appendChild(wrap); return;
      }

      var card = mkEl(doc, "div", "b2e-tut-card");
      var head = mkEl(doc, "div", "b2e-tut-head");
      if (st.step.badge) head.appendChild(mkEl(doc, "span", "b2e-tut-badge", st.step.badge));
      head.appendChild(mkEl(doc, "span", "b2e-tut-counter", "Step " + (st.stepIndex + 1) + " of " + st.totalSteps));

      var btnMin = mkEl(doc, "button", "b2e-tut-icon-btn", "\u2013");
      btnMin.setAttribute("type", "button"); btnMin.setAttribute("aria-label", "Collapse tutorial tip"); btnMin.setAttribute("aria-expanded", "true");
      btnMin.addEventListener("click", function () { tutorial.setDisplayMode(DISPLAY_MODES.COMPACT); });
      var btnClose = mkEl(doc, "button", "b2e-tut-icon-btn", "\u00d7");
      btnClose.setAttribute("type", "button"); btnClose.setAttribute("aria-label", "Dismiss tutorial");
      btnClose.addEventListener("click", function () { tutorial.skipAll(); });
      head.appendChild(btnMin); head.appendChild(btnClose); card.appendChild(head);

      if (st.step.title) card.appendChild(mkEl(doc, "h2", "b2e-tut-title", st.step.title));
      if (st.step.body) card.appendChild(mkEl(doc, "p", "b2e-tut-body", st.step.body));
      if (st.resolvedHint) card.appendChild(mkEl(doc, "div", "b2e-tut-hint", st.resolvedHint));

      if (st.targetCount > 0) {
        var pw = mkEl(doc, "div", "b2e-tut-prog-wrap");
        var pl = mkEl(doc, "div", "b2e-tut-prog-label");
        pl.appendChild(mkEl(doc, "span", "", "Objective"));
        pl.appendChild(mkEl(doc, "span", "", st.progress + " / " + st.targetCount));
        var bar = mkEl(doc, "progress", "b2e-tut-prog");
        bar.setAttribute("max", String(st.targetCount)); bar.setAttribute("value", String(st.progress));
        bar.setAttribute("aria-label", "Tutorial step progress");
        pw.appendChild(pl); pw.appendChild(bar); card.appendChild(pw);
      }

      var actions = mkEl(doc, "div", "b2e-tut-actions");
      if (st.canSkip) {
        var btnSkip = mkEl(doc, "button", "b2e-tut-btn b2e-tut-btn-subtle", "Skip");
        btnSkip.setAttribute("type", "button"); btnSkip.addEventListener("click", function () { tutorial.skipStep(); });
        actions.appendChild(btnSkip);
      }
      if (st.canGoBack) {
        var btnBack = mkEl(doc, "button", "b2e-tut-btn", "Back");
        btnBack.setAttribute("type", "button"); btnBack.addEventListener("click", function () { tutorial.back(); });
        actions.appendChild(btnBack);
      }
      var btnNext = mkEl(doc, "button", "b2e-tut-btn b2e-tut-btn-primary", st.stepIndex >= st.totalSteps - 1 ? "Done" : "Next");
      btnNext.setAttribute("type", "button");
      if (!st.canGoNext) btnNext.setAttribute("disabled", "disabled");
      btnNext.addEventListener("click", function () { tutorial.next(); });
      actions.appendChild(btnNext); card.appendChild(actions);
      rootEl.appendChild(card);
    }

    var unsub = tutorial.on("change", update);
    update();
    return {
      update: update,
      destroy: function () {
        unsub(); clearHighlight();
        if (rootEl.parentNode && typeof rootEl.parentNode.removeChild === "function") rootEl.parentNode.removeChild(rootEl);
      }
    };
  }

  return {
    DISPLAY_MODES: DISPLAY_MODES,
    INPUT_MODES: INPUT_MODES,
    STATUS: STATUS,
    validateSequence: validateSequence,
    createTutorial: createTutorial,
    mountTutorialView: mountTutorialView,
    ensureStyles: ensureStyles,
    DEFAULT_STYLES: DEFAULT_STYLES
  };
});
