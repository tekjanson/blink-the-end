(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.B2eMenuSystem = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // WebView 74 safe: ES5-compatible syntax only (var/function only).
  // Decoupled, game-agnostic, mobile-friendly hierarchical menu system.

  var ITEM_KINDS = { ACTION: "action", SUBMENU: "submenu", TOGGLE: "toggle", CYCLE: "cycle", RANGE: "range", INFO: "info", DIVIDER: "divider" };
  var LAYOUTS = { HUB: "hub", LIST: "list", GRID: "grid", SHEET: "sheet" };
  var EMPHASIS = { PRIMARY: "primary", SECONDARY: "secondary", SUBTLE: "subtle", DANGER: "danger" };
  var DEFAULT_STORAGE_KEY = "b2e.menu.values.v1";
  var STYLE_ID = "b2e-menu-styles";

  var DEFAULT_STYLES = [
    ".b2e-menu-backdrop{position:fixed;top:0;right:0;bottom:0;left:0;z-index:950;display:flex;align-items:center;justify-content:center;background:rgba(2,6,23,0.72);padding:max(12px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));font-family:var(--b2e-menu-font,var(--font,system-ui,-apple-system,sans-serif));color:var(--b2e-menu-text,var(--text,#f8fafc));}",
    ".b2e-menu-hidden{display:none !important;}",
    ".b2e-menu-panel{width:min(520px,100%);max-height:100%;display:flex;flex-direction:column;background:var(--b2e-menu-surface,var(--surface,#0f172a));border:1px solid var(--b2e-menu-border,var(--border,rgba(148,163,184,0.28)));border-radius:var(--b2e-menu-radius,16px);box-shadow:0 20px 56px rgba(2,6,23,0.68);overflow:hidden;}",
    ".b2e-menu-layout-sheet{align-self:flex-end;border-bottom-left-radius:0;border-bottom-right-radius:0;}",
    ".b2e-menu-head{display:flex;align-items:flex-start;gap:10px;padding:14px 16px 12px;border-bottom:1px solid var(--b2e-menu-border,var(--border,rgba(148,163,184,0.2)));}",
    ".b2e-menu-head-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;}",
    ".b2e-menu-crumbs{display:flex;flex-wrap:wrap;gap:4px;font-size:11px;font-weight:600;color:var(--b2e-menu-muted,var(--muted,#94a3b8));margin-bottom:2px;}.b2e-menu-crumb-sep{opacity:0.6;}",
    ".b2e-menu-title-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}.b2e-menu-title{margin:0;font-size:19px;font-weight:800;line-height:1.2;letter-spacing:-0.01em;}",
    ".b2e-menu-subtitle{margin:0;font-size:13px;color:var(--b2e-menu-muted,var(--muted,#94a3b8));line-height:1.35;}",
    ".b2e-menu-badge{font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(245,158,11,0.18);color:var(--b2e-menu-accent,var(--accent,#fbbf24));text-transform:uppercase;letter-spacing:0.05em;}",
    ".b2e-menu-icon-btn{min-width:44px;min-height:44px;border-radius:10px;border:1px solid var(--b2e-menu-border,var(--border,rgba(148,163,184,0.28)));background:transparent;color:inherit;font-size:18px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;}",
    ".b2e-menu-body-wrap{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden;}",
    ".b2e-menu-body{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;scrollbar-width:thin;scrollbar-color:rgba(148,163,184,0.5) transparent;padding:10px 14px 28px;display:flex;flex-direction:column;gap:10px;}",
    ".b2e-menu-scroll-hint{position:absolute;left:0;right:0;bottom:0;height:36px;display:flex;align-items:flex-end;justify-content:center;padding-bottom:5px;background:linear-gradient(to bottom,rgba(15,23,42,0),rgba(15,23,42,0.96) 72%);color:var(--b2e-menu-accent,var(--accent,#fbbf24));font-size:11px;font-weight:800;letter-spacing:0.06em;pointer-events:none;}",
    ".b2e-menu-section{display:flex;flex-direction:column;gap:6px;}.b2e-menu-sec-label{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:var(--b2e-menu-muted,var(--muted,#94a3b8));padding:0 2px;}",
    ".b2e-menu-sec-stack{display:flex;flex-direction:column;gap:6px;}.b2e-menu-sec-row{display:flex;flex-wrap:wrap;gap:8px;}.b2e-menu-sec-row>.b2e-menu-item{flex:1 1 120px;}",
    ".b2e-menu-sec-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;}@media (max-width:380px){.b2e-menu-sec-grid{grid-template-columns:1fr;}}",
    ".b2e-menu-item{width:100%;min-height:40px;padding:7px 12px;border-radius:11px;border:1px solid var(--b2e-menu-border,var(--border,rgba(148,163,184,0.26)));background:rgba(30,41,59,0.72);color:inherit;font-size:14px;font-weight:700;text-align:left;cursor:pointer;display:flex;align-items:center;gap:10px;transition:background-color 140ms ease,border-color 140ms ease,transform 100ms ease;}",
    ".b2e-menu-item:active{transform:scale(0.99);}.b2e-menu-item-focused,.b2e-menu-item:focus-visible{outline:2px solid var(--b2e-menu-accent,var(--accent,#fbbf24));outline-offset:2px;border-color:var(--b2e-menu-accent,var(--accent,#fbbf24));}",
    ".b2e-menu-emp-primary{background:var(--b2e-menu-accent,var(--accent,#f59e0b));color:#0b1120;border-color:transparent;}.b2e-menu-emp-primary .b2e-menu-item-desc{color:rgba(11,17,32,0.78);}",
    ".b2e-menu-emp-subtle{background:transparent;border-color:rgba(148,163,184,0.18);}.b2e-menu-emp-danger{background:rgba(220,38,38,0.16);border-color:rgba(248,113,113,0.45);color:#fecaca;}",
    ".b2e-menu-item-locked{opacity:0.72;border-style:dashed;}.b2e-menu-item:disabled{opacity:0.42;cursor:not-allowed;}",
    ".b2e-menu-item-copy{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;}.b2e-menu-item-title{font-size:14px;font-weight:700;line-height:1.25;}.b2e-menu-item-desc{font-size:12px;font-weight:500;color:var(--b2e-menu-muted,var(--muted,#94a3b8));line-height:1.3;}",
    ".b2e-menu-pill{font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(148,163,184,0.16);color:inherit;white-space:nowrap;}.b2e-menu-pill-on{background:rgba(34,197,94,0.22);color:#86efac;}.b2e-menu-pill-lock{background:rgba(245,158,11,0.16);color:#fcd34d;}.b2e-menu-chevron{font-size:18px;opacity:0.75;line-height:1;}",
    ".b2e-menu-range-row{display:flex;align-items:center;gap:8px;min-height:48px;padding:8px 12px;border-radius:12px;border:1px solid var(--b2e-menu-border,var(--border,rgba(148,163,184,0.26)));background:rgba(30,41,59,0.72);}",
    ".b2e-menu-step-btn{min-width:44px;min-height:44px;border-radius:10px;border:1px solid var(--b2e-menu-border,var(--border,rgba(148,163,184,0.3)));background:rgba(15,23,42,0.85);color:inherit;font-size:18px;font-weight:800;cursor:pointer;}.b2e-menu-range-val{min-width:48px;text-align:center;font-size:13px;font-weight:700;}",
    ".b2e-menu-info{padding:8px 12px;border-radius:10px;background:rgba(148,163,184,0.1);font-size:13px;color:var(--b2e-menu-muted,var(--muted,#cbd5e1));line-height:1.4;}.b2e-menu-divider{height:1px;border:0;margin:2px 0;background:var(--b2e-menu-border,var(--border,rgba(148,163,184,0.22)));}",
    ".b2e-menu-confirm{padding:16px;border-top:1px solid var(--b2e-menu-border,var(--border,rgba(148,163,184,0.25)));background:rgba(15,23,42,0.98);display:flex;flex-direction:column;gap:10px;}.b2e-menu-confirm-title{margin:0;font-size:16px;font-weight:800;}.b2e-menu-confirm-msg{margin:0;font-size:13px;color:var(--b2e-menu-muted,var(--muted,#cbd5e1));line-height:1.4;}",
    ".b2e-menu-confirm-actions{display:flex;justify-content:flex-end;gap:8px;}.b2e-menu-confirm-actions>.b2e-menu-item{width:auto;min-width:96px;justify-content:center;text-align:center;}",
    "@media (prefers-reduced-motion:reduce){.b2e-menu-item{transition:none !important;}}"
  ].join("\n");

  function isValidEnum(obj, val) {
    var keys = Object.keys(obj);
    for (var i = 0; i < keys.length; i += 1) { if (obj[keys[i]] === val) return true; }
    return false;
  }

  function normalizeScreens(screens) {
    var map = {};
    if (Array.isArray(screens)) {
      for (var i = 0; i < screens.length; i += 1) { if (screens[i] && screens[i].id) map[screens[i].id] = screens[i]; }
    } else if (screens && typeof screens === "object") {
      var keys = Object.keys(screens);
      for (var k = 0; k < keys.length; k += 1) {
        var s = screens[keys[k]];
        if (s && typeof s === "object") { if (!s.id) s.id = keys[k]; map[keys[k]] = s; }
      }
    }
    return map;
  }

  function getScreenSections(screen) {
    if (!screen) return [];
    if (Array.isArray(screen.sections)) return screen.sections;
    return Array.isArray(screen.items) ? [{ id: "main", label: "", layout: screen.layout === LAYOUTS.GRID ? "grid" : "stack", items: screen.items }] : [];
  }

  function validateSchema(screens) {
    var errors = [];
    var map = normalizeScreens(screens);
    var ids = Object.keys(map);
    if (ids.length === 0) return { ok: false, errors: ["screens must define at least one screen"] };
    for (var s = 0; s < ids.length; s += 1) {
      var sid = ids[s], scr = map[sid], sp = "screen[" + sid + "]";
      if (!scr || typeof scr !== "object") { errors.push(sp + " must be an object"); continue; }
      if (typeof scr.id !== "string" || !scr.id.trim()) errors.push(sp + ".id is required");
      if (typeof scr.title !== "string" || !scr.title.trim()) errors.push(sp + ".title is required");
      var sections = getScreenSections(scr), seenItems = {};
      for (var ci = 0; ci < sections.length; ci += 1) {
        var sec = sections[ci];
        if (!sec || !Array.isArray(sec.items)) { errors.push(sp + ".sections[" + ci + "].items must be an array"); continue; }
        for (var ii = 0; ii < sec.items.length; ii += 1) {
          var item = sec.items[ii];
          var ip = sp + ".items[" + (item && item.id ? item.id : ii) + "]";
          if (!item || typeof item !== "object") { errors.push(ip + " must be an object"); continue; }
          if (typeof item.id !== "string" || !item.id.trim()) errors.push(ip + ".id is required");
          else if (seenItems[item.id]) errors.push(ip + " duplicates id '" + item.id + "'");
          else seenItems[item.id] = true;
          var kind = item.kind || ITEM_KINDS.ACTION;
          if (!isValidEnum(ITEM_KINDS, kind)) errors.push(ip + ".kind invalid: " + kind);
          if (kind === ITEM_KINDS.SUBMENU && (!item.target || !map[item.target])) errors.push(ip + ".target missing screen '" + (item.target || "") + "'");
          if (kind === ITEM_KINDS.CYCLE && (!Array.isArray(item.options) || item.options.length === 0)) errors.push(ip + ".options must be a non-empty array");
          if (kind === ITEM_KINDS.RANGE) {
            var mn = Number(item.min), mx = Number(item.max);
            if (!isFinite(mn) || !isFinite(mx) || mn >= mx) errors.push(ip + " range requires numeric min < max");
          }
        }
      }
    }
    return { ok: errors.length === 0, errors: errors };
  }

  function resolveMaybeFn(val, ctx) { return typeof val === "function" ? val(ctx) : val; }
  function getSafeStorage(s) { return s && typeof s.getItem === "function" && typeof s.setItem === "function" ? s : null; }
  function cloneObj(src) {
    var out = {};
    if (!src || typeof src !== "object") return out;
    var keys = Object.keys(src);
    for (var i = 0; i < keys.length; i += 1) out[keys[i]] = src[keys[i]];
    return out;
  }
  function optionValue(opt) { return opt && typeof opt === "object" ? opt.value : opt; }
  function normalizePillCase(s) {
    var txt = String(s === undefined || s === null ? "" : s).trim();
    if (!txt) return "";
    if (/^[A-Z0-9]+$/.test(txt) && txt.length >= 2 && txt !== "ON" && txt !== "OFF" && txt !== "AUTO" && txt !== "SOFT" && txt !== "NORMAL" && txt !== "COMPACT") return txt;
    return txt.replace(/\b([a-zA-Z])([a-zA-Z]*)\b/g, function (_m, a, b) {
      return a.toUpperCase() + b.toLowerCase();
    });
  }
  function optionLabel(opt) { return normalizePillCase(opt && typeof opt === "object" ? (opt.label !== undefined ? opt.label : opt.value) : opt); }

  function createMenuController(opts) {
    var o = opts || {};
    var screens = normalizeScreens(o.screens || {});
    var check = validateSchema(screens);
    if (!check.ok) throw new Error("Invalid menu schema: " + check.errors.join("; "));
    var storage = getSafeStorage(o.storage);
    var storageKey = typeof o.storageKey === "string" && o.storageKey ? o.storageKey : DEFAULT_STORAGE_KEY;
    var closeOnRootBack = o.closeOnRootBack !== undefined ? Boolean(o.closeOnRootBack) : true;
    var context = o.context && typeof o.context === "object" ? o.context : {};
    var values = cloneObj(o.initialValues);
    var listeners = {}, isOpen = false, stack = [], pendingConfirm = null;

    function loadValues() {
      if (!storage) return;
      try {
        var raw = storage.getItem(storageKey);
        if (!raw) return;
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          var keys = Object.keys(parsed);
          for (var i = 0; i < keys.length; i += 1) values[keys[i]] = parsed[keys[i]];
        }
      } catch (_err) {}
    }
    function saveValues() {
      if (!storage) return;
      try { storage.setItem(storageKey, JSON.stringify(values)); } catch (_err) {}
    }
    loadValues();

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
    function getTopFrame() { return stack.length > 0 ? stack[stack.length - 1] : null; }

    function resolveItemValue(item) {
      var key = item.key || item.id;
      if (values[key] !== undefined) return values[key];
      if (item.value !== undefined) return resolveMaybeFn(item.value, context);
      if (item.kind === ITEM_KINDS.TOGGLE) return false;
      if (item.kind === ITEM_KINDS.CYCLE && item.options && item.options.length) return optionValue(item.options[0]);
      if (item.kind === ITEM_KINDS.RANGE) return Number(item.min) || 0;
      return undefined;
    }

    function resolveScreenData(frame) {
      var raw = frame ? screens[frame.screenId] : null;
      if (!raw) return { screen: null, sections: [], focusableIds: [], itemById: {} };
      var callCtx = { context: context, params: frame.params || {}, values: values };
      var rawSections = getScreenSections(raw), outSections = [], focusableIds = [], itemById = {};
      for (var s = 0; s < rawSections.length; s += 1) {
        var rs = rawSections[s];
        if (!rs || resolveMaybeFn(rs.hidden, callCtx)) continue;
        var outItems = [];
        for (var i = 0; i < rs.items.length; i += 1) {
          var it = rs.items[i];
          if (!it || resolveMaybeFn(it.hidden, callCtx)) continue;
          var kind = it.kind || ITEM_KINDS.ACTION;
          var disabled = Boolean(resolveMaybeFn(it.disabled, callCtx));
          var locked = Boolean(resolveMaybeFn(it.locked, callCtx));
          var val = resolveItemValue(it), displayVal = "";
          if (kind === ITEM_KINDS.TOGGLE) displayVal = val ? "On" : "Off";
          else if (kind === ITEM_KINDS.CYCLE && it.options) {
            displayVal = normalizePillCase(val);
            for (var oi = 0; oi < it.options.length; oi += 1) {
              if (optionValue(it.options[oi]) === val) { displayVal = optionLabel(it.options[oi]); break; }
            }
          } else if (kind === ITEM_KINDS.RANGE) displayVal = String(val) + (it.unit || "");
          var resolved = {
            id: it.id, kind: kind, label: String(resolveMaybeFn(it.label, callCtx) || ""),
            description: it.description ? String(resolveMaybeFn(it.description, callCtx) || "") : "",
            badge: it.badge ? String(resolveMaybeFn(it.badge, callCtx) || "") : "",
            emphasis: it.emphasis || EMPHASIS.SECONDARY, target: it.target || "", key: it.key || it.id,
            value: val, displayValue: displayVal, options: it.options || null,
            min: it.min, max: it.max, step: it.step, unit: it.unit || "",
            disabled: disabled, locked: locked,
            lockReason: it.lockReason ? String(resolveMaybeFn(it.lockReason, callCtx) || "") : "",
            confirm: it.confirm || null, _raw: it
          };
          outItems.push(resolved); itemById[resolved.id] = resolved;
          if (!disabled && kind !== ITEM_KINDS.INFO && kind !== ITEM_KINDS.DIVIDER) focusableIds.push(resolved.id);
        }
        if (outItems.length > 0) {
          outSections.push({
            id: rs.id || ("sec-" + s), label: rs.label ? String(resolveMaybeFn(rs.label, callCtx) || "") : "",
            layout: rs.layout || "stack", items: outItems
          });
        }
      }
      return {
        screen: {
          id: raw.id, title: String(resolveMaybeFn(raw.title, callCtx) || raw.id),
          subtitle: raw.subtitle ? String(resolveMaybeFn(raw.subtitle, callCtx) || "") : "",
          badge: raw.badge ? String(resolveMaybeFn(raw.badge, callCtx) || "") : "",
          layout: raw.layout || LAYOUTS.LIST, canBack: raw.canBack !== false
        },
        sections: outSections, focusableIds: focusableIds, itemById: itemById
      };
    }

    function ensureValidFocus(frame, focusableIds) {
      if (!frame) return "";
      if (frame.focusedId && focusableIds.indexOf(frame.focusedId) >= 0) return frame.focusedId;
      frame.focusedId = focusableIds.length > 0 ? focusableIds[0] : "";
      return frame.focusedId;
    }

    function getBreadcrumbs() {
      var out = [];
      for (var i = 0; i < stack.length; i += 1) {
        var scr = screens[stack[i].screenId];
        if (scr) out.push({ id: scr.id, title: String(resolveMaybeFn(scr.title, { context: context, params: stack[i].params || {}, values: values }) || scr.id) });
      }
      return out;
    }

    function getState() {
      var frame = getTopFrame(), data = resolveScreenData(frame);
      var focusedId = ensureValidFocus(frame, data.focusableIds);
      return {
        open: isOpen, stackDepth: stack.length, screen: data.screen, breadcrumbs: getBreadcrumbs(),
        sections: data.sections, focusableIds: data.focusableIds, focusedId: focusedId,
        focusedIndex: focusedId ? data.focusableIds.indexOf(focusedId) : -1,
        pendingConfirm: pendingConfirm ? {
          itemId: pendingConfirm.item.id, title: pendingConfirm.title, message: pendingConfirm.message,
          confirmLabel: pendingConfirm.confirmLabel, cancelLabel: pendingConfirm.cancelLabel
        } : null,
        values: cloneObj(values)
      };
    }

    function emitChange() { emit("change", getState()); }
    function notifyNav(alsoOpen) {
      var st = getState();
      if (alsoOpen) emit("open", st);
      emit("navigate", st);
      if (typeof o.onNavigate === "function") o.onNavigate(st);
      emitChange();
      return true;
    }

    function open(screenId, params) {
      if (!screens[screenId]) return false;
      isOpen = true; pendingConfirm = null; stack = [{ screenId: screenId, params: params || {}, focusedId: "" }];
      return notifyNav(true);
    }
    function push(screenId, params) {
      if (!screens[screenId]) return false;
      isOpen = true; pendingConfirm = null; stack.push({ screenId: screenId, params: params || {}, focusedId: "" });
      return notifyNav(false);
    }
    function replace(screenId, params) {
      if (!screens[screenId]) return false;
      pendingConfirm = null;
      if (stack.length === 0) return open(screenId, params);
      stack[stack.length - 1] = { screenId: screenId, params: params || {}, focusedId: "" };
      return notifyNav(false);
    }
    function close() {
      if (!isOpen && stack.length === 0) return false;
      isOpen = false; stack = []; pendingConfirm = null;
      var st = getState(); emit("close", st); emitChange(); return true;
    }
    function cancelConfirm() {
      if (!pendingConfirm) return false;
      pendingConfirm = null; emitChange(); return true;
    }
    function pop() {
      if (pendingConfirm) return cancelConfirm();
      if (!isOpen || stack.length === 0) return false;
      if (stack.length > 1) { stack.pop(); return notifyNav(false); }
      return closeOnRootBack ? close() : false;
    }

    function moveFocus(delta) {
      var frame = getTopFrame();
      if (!isOpen || !frame || pendingConfirm) return false;
      var data = resolveScreenData(frame);
      if (!data.focusableIds.length) return false;
      var idx = data.focusableIds.indexOf(ensureValidFocus(frame, data.focusableIds));
      frame.focusedId = data.focusableIds[(idx + (delta < 0 ? -1 : 1) + data.focusableIds.length) % data.focusableIds.length];
      emitChange(); return true;
    }
    function focusItem(itemId) {
      var frame = getTopFrame();
      if (!isOpen || !frame || resolveScreenData(frame).focusableIds.indexOf(itemId) < 0) return false;
      frame.focusedId = itemId; emitChange(); return true;
    }

    function setValueInternal(key, nextVal, rawItem) {
      values[key] = nextVal; saveValues();
      var payload = { key: key, value: nextVal, itemId: rawItem ? rawItem.id : key, values: cloneObj(values) };
      if (rawItem && typeof rawItem.onChange === "function") rawItem.onChange(nextVal, payload);
      if (typeof o.onValueChange === "function") o.onValueChange(key, nextVal, payload);
      emit("valueChange", payload); emitChange(); return nextVal;
    }

    function adjust(delta, itemId) {
      var frame = getTopFrame();
      if (!isOpen || !frame || pendingConfirm) return false;
      var data = resolveScreenData(frame);
      var item = data.itemById[itemId || ensureValidFocus(frame, data.focusableIds)];
      if (!item || item.disabled || item.locked) return false;
      var dir = delta < 0 ? -1 : 1, nextVal;
      if (item.kind === ITEM_KINDS.TOGGLE) nextVal = !Boolean(item.value);
      else if (item.kind === ITEM_KINDS.CYCLE && item.options && item.options.length) {
        var curIdx = 0;
        for (var i = 0; i < item.options.length; i += 1) { if (optionValue(item.options[i]) === item.value) { curIdx = i; break; } }
        nextVal = optionValue(item.options[(curIdx + dir + item.options.length) % item.options.length]);
      } else if (item.kind === ITEM_KINDS.RANGE) {
        var step = Number(item.step) > 0 ? Number(item.step) : 1, mn = Number(item.min), mx = Number(item.max);
        var raw = isFinite(Number(item.value)) ? Number(item.value) : mn;
        nextVal = Math.max(mn, Math.min(mx, Math.round((raw + dir * step) * 1000) / 1000));
      } else return false;
      setValueInternal(item.key, nextVal, item._raw);
      return true;
    }

    function executeItemAction(item) {
      if (item.kind === ITEM_KINDS.SUBMENU) { push(item.target, { fromItem: item.id }); return { ok: true, navigatedTo: item.target }; }
      if (item.kind === ITEM_KINDS.TOGGLE || item.kind === ITEM_KINDS.CYCLE || item.kind === ITEM_KINDS.RANGE) {
        var changed = adjust(1, item.id);
        return { ok: changed, adjusted: changed };
      }
      var payload = { itemId: item.id, screenId: getTopFrame().screenId, context: context, values: cloneObj(values) };
      if (item._raw && typeof item._raw.onSelect === "function") item._raw.onSelect(payload);
      if (typeof o.onSelect === "function") o.onSelect(item.id, payload);
      emit("select", payload); emitChange();
      return { ok: true, selected: item.id };
    }

    function confirm() {
      if (!pendingConfirm) return { ok: false, reason: "no-pending-confirm" };
      var target = pendingConfirm.item; pendingConfirm = null;
      return executeItemAction(target);
    }

    function activate(itemId) {
      if (pendingConfirm && !itemId) return confirm();
      var frame = getTopFrame();
      if (!isOpen || !frame) return { ok: false, reason: "closed" };
      var data = resolveScreenData(frame);
      var item = data.itemById[itemId || ensureValidFocus(frame, data.focusableIds)];
      if (!item) return { ok: false, reason: "item-not-found" };
      if (item.disabled) return { ok: false, reason: "disabled" };
      if (item.locked) {
        var lp = { item: item, lockReason: item.lockReason || "Locked" };
        emit("locked", lp); return { ok: false, reason: "locked", lockReason: lp.lockReason };
      }
      frame.focusedId = item.id;
      if (item.confirm && typeof item.confirm === "object") {
        pendingConfirm = {
          item: item, title: item.confirm.title || "Confirm",
          message: item.confirm.message || ("Proceed with " + item.label + "?"),
          confirmLabel: item.confirm.confirmLabel || "Confirm", cancelLabel: item.confirm.cancelLabel || "Cancel"
        };
        emit("confirm", getState().pendingConfirm); emitChange();
        return { ok: true, pendingConfirm: true };
      }
      return executeItemAction(item);
    }

    function handleInput(token) {
      var t = String(token || "").toLowerCase();
      if (!isOpen) return false;
      if (t === "up") return moveFocus(-1);
      if (t === "down") return moveFocus(1);
      if (t === "left") return adjust(-1) || moveFocus(-1);
      if (t === "right") return adjust(1) || moveFocus(1);
      if (t === "accept") return Boolean(activate().ok);
      if (t === "back") return pop();
      if (t === "close") return close();
      return false;
    }

    function handleKeyDown(ev) {
      if (!isOpen || !ev || !ev.key) return false;
      var k = String(ev.key), token = "";
      if (k === "ArrowUp" || k === "w" || k === "W") token = "up";
      else if (k === "ArrowDown" || k === "s" || k === "S") token = "down";
      else if (k === "ArrowLeft" || k === "a" || k === "A") token = "left";
      else if (k === "ArrowRight" || k === "d" || k === "D") token = "right";
      else if (k === "Enter" || k === " ") token = "accept";
      else if (k === "Escape" || k === "Backspace") token = "back";
      if (!token) return false;
      var handled = handleInput(token);
      if (handled && typeof ev.preventDefault === "function") ev.preventDefault();
      return handled;
    }

    return {
      open: open, push: push, pop: pop, back: pop, replace: replace, close: close,
      moveFocus: moveFocus, focusItem: focusItem, adjust: adjust, activate: activate,
      confirm: confirm, cancelConfirm: cancelConfirm, handleInput: handleInput, handleKeyDown: handleKeyDown,
      getValue: function (key) { return values[key]; },
      setValue: function (key, val) { return setValueInternal(key, val, null); },
      getValues: function () { return cloneObj(values); },
      setContext: function (c) { context = c && typeof c === "object" ? c : {}; emitChange(); },
      refresh: emitChange, getBreadcrumbs: getBreadcrumbs, getState: getState, on: on, off: off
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

  function mountMenuView(menu, container, opts) {
    var o = opts || {};
    var doc = o.document || (container && container.ownerDocument) || (typeof document !== "undefined" ? document : null);
    if (!menu || !container || !doc) return { render: function () {}, destroy: function () {} };
    if (o.injectStyles !== false) ensureStyles(doc);

    var backdrop = mkEl(doc, "div", "b2e-menu-backdrop b2e-menu-hidden");
    if (o.closeOnBackdrop) backdrop.addEventListener("click", function (ev) { if (ev.target === backdrop) menu.close(); });
    container.appendChild(backdrop);

    function clearChildren(node) { while (node.firstChild) node.removeChild(node.firstChild); }
    function onKey(ev) { menu.handleKeyDown(ev); }
    var bindKeyboard = o.bindKeyboard !== false;
    if (bindKeyboard && typeof doc.addEventListener === "function") doc.addEventListener("keydown", onKey);

    function renderItem(listEl, item, focusedId) {
      var isFocused = item.id === focusedId;
      if (item.kind === ITEM_KINDS.DIVIDER) { listEl.appendChild(mkEl(doc, "hr", "b2e-menu-divider")); return; }
      if (item.kind === ITEM_KINDS.INFO) {
        listEl.appendChild(mkEl(doc, "div", "b2e-menu-info", item.description ? item.label + " \u2014 " + item.description : item.label)); return;
      }
      if (item.kind === ITEM_KINDS.RANGE) {
        var row = mkEl(doc, "div", "b2e-menu-range-row" + (isFocused ? " b2e-menu-item-focused" : ""));
        var rc = mkEl(doc, "div", "b2e-menu-item-copy");
        rc.appendChild(mkEl(doc, "span", "b2e-menu-item-title", item.label));
        if (item.description) rc.appendChild(mkEl(doc, "span", "b2e-menu-item-desc", item.description));
        var bDec = mkEl(doc, "button", "b2e-menu-step-btn", "\u2212");
        bDec.setAttribute("type", "button"); bDec.setAttribute("aria-label", "Decrease " + item.label);
        bDec.addEventListener("click", function () { menu.adjust(-1, item.id); });
        var bInc = mkEl(doc, "button", "b2e-menu-step-btn", "+");
        bInc.setAttribute("type", "button"); bInc.setAttribute("aria-label", "Increase " + item.label);
        bInc.addEventListener("click", function () { menu.adjust(1, item.id); });
        row.appendChild(rc); row.appendChild(bDec);
        row.appendChild(mkEl(doc, "span", "b2e-menu-range-val", item.displayValue)); row.appendChild(bInc);
        listEl.appendChild(row); return;
      }
      var btnCls = "b2e-menu-item b2e-menu-emp-" + item.emphasis + (isFocused ? " b2e-menu-item-focused" : "") + (item.locked ? " b2e-menu-item-locked" : "");
      var btn = mkEl(doc, "button", btnCls);
      btn.setAttribute("type", "button");
      if (item.disabled) btn.setAttribute("disabled", "disabled");
      if (item.kind === ITEM_KINDS.TOGGLE) { btn.setAttribute("role", "switch"); btn.setAttribute("aria-checked", item.value ? "true" : "false"); }
      var ic = mkEl(doc, "span", "b2e-menu-item-copy");
      ic.appendChild(mkEl(doc, "span", "b2e-menu-item-title", item.label));
      if (item.description) ic.appendChild(mkEl(doc, "span", "b2e-menu-item-desc", item.description));
      btn.appendChild(ic);
      if (item.locked) btn.appendChild(mkEl(doc, "span", "b2e-menu-pill b2e-menu-pill-lock", item.lockReason || "Locked"));
      else if (item.badge) btn.appendChild(mkEl(doc, "span", "b2e-menu-pill", item.badge));
      if (item.kind === ITEM_KINDS.TOGGLE) btn.appendChild(mkEl(doc, "span", "b2e-menu-pill" + (item.value ? " b2e-menu-pill-on" : ""), item.displayValue));
      else if (item.kind === ITEM_KINDS.CYCLE) btn.appendChild(mkEl(doc, "span", "b2e-menu-pill", item.displayValue));
      else if (item.kind === ITEM_KINDS.SUBMENU && !item.locked) btn.appendChild(mkEl(doc, "span", "b2e-menu-chevron", "\u203a"));
      btn.addEventListener("click", function () { menu.activate(item.id); });
      listEl.appendChild(btn);
    }

    var lastScreenId = "", lastScrollTop = 0;
    function render() {
      var st = menu.getState();
      var prevBody = backdrop.querySelector ? backdrop.querySelector(".b2e-menu-body") : null;
      if (prevBody && st.screen && st.screen.id === lastScreenId) lastScrollTop = prevBody.scrollTop || 0;
      else lastScrollTop = 0;
      clearChildren(backdrop);
      if (!st.open || !st.screen) { lastScreenId = ""; backdrop.className = "b2e-menu-backdrop b2e-menu-hidden"; return; }
      lastScreenId = st.screen.id;
      backdrop.className = "b2e-menu-backdrop";
      var panel = mkEl(doc, "div", "b2e-menu-panel b2e-menu-layout-" + st.screen.layout);
      panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true");
      panel.setAttribute("aria-labelledby", "b2e-menu-title-" + st.screen.id);

      var head = mkEl(doc, "header", "b2e-menu-head");
      if (st.stackDepth > 1 && st.screen.canBack) {
        var btnBack = mkEl(doc, "button", "b2e-menu-icon-btn", "\u2039");
        btnBack.setAttribute("type", "button"); btnBack.setAttribute("aria-label", "Back");
        btnBack.addEventListener("click", function () { menu.back(); }); head.appendChild(btnBack);
      }
      var copy = mkEl(doc, "div", "b2e-menu-head-text");
      if (st.breadcrumbs.length > 1) {
        var nav = mkEl(doc, "nav", "b2e-menu-crumbs"); nav.setAttribute("aria-label", "Menu breadcrumb");
        for (var bi = 0; bi < st.breadcrumbs.length; bi += 1) {
          if (bi > 0) nav.appendChild(mkEl(doc, "span", "b2e-menu-crumb-sep", "/"));
          nav.appendChild(mkEl(doc, "span", "", st.breadcrumbs[bi].title));
        }
        copy.appendChild(nav);
      }
      var titleRow = mkEl(doc, "div", "b2e-menu-title-row");
      var h2 = mkEl(doc, "h2", "b2e-menu-title", st.screen.title);
      h2.setAttribute("id", "b2e-menu-title-" + st.screen.id); titleRow.appendChild(h2);
      if (st.screen.badge) titleRow.appendChild(mkEl(doc, "span", "b2e-menu-badge", st.screen.badge));
      copy.appendChild(titleRow);
      if (st.screen.subtitle) copy.appendChild(mkEl(doc, "p", "b2e-menu-subtitle", st.screen.subtitle));
      head.appendChild(copy);
      var btnClose = mkEl(doc, "button", "b2e-menu-icon-btn", "\u00d7");
      btnClose.setAttribute("type", "button"); btnClose.setAttribute("aria-label", "Close menu");
      btnClose.addEventListener("click", function () { menu.close(); }); head.appendChild(btnClose);
      panel.appendChild(head);

      var bodyWrap = mkEl(doc, "div", "b2e-menu-body-wrap");
      var body = mkEl(doc, "div", "b2e-menu-body");
      for (var si = 0; si < st.sections.length; si += 1) {
        var sec = st.sections[si], secEl = mkEl(doc, "section", "b2e-menu-section");
        if (sec.label) secEl.appendChild(mkEl(doc, "div", "b2e-menu-sec-label", sec.label));
        var listEl = mkEl(doc, "div", sec.layout === "row" ? "b2e-menu-sec-row" : (sec.layout === "grid" ? "b2e-menu-sec-grid" : "b2e-menu-sec-stack"));
        for (var ii = 0; ii < sec.items.length; ii += 1) renderItem(listEl, sec.items[ii], st.focusedId);
        secEl.appendChild(listEl); body.appendChild(secEl);
      }
      var scrollHint = mkEl(doc, "div", "b2e-menu-scroll-hint b2e-menu-hidden", "\u25bc More");
      scrollHint.setAttribute("aria-hidden", "true");
      function syncScrollHint() {
        var sh = Number(body.scrollHeight) || 0, ch = Number(body.clientHeight) || 0, top = Number(body.scrollTop) || 0;
        var hasMore = sh > ch + 10 && (sh - ch - top) > 10;
        scrollHint.className = "b2e-menu-scroll-hint" + (hasMore ? "" : " b2e-menu-hidden");
      }
      if (typeof body.addEventListener === "function") body.addEventListener("scroll", syncScrollHint);
      bodyWrap.appendChild(body);
      bodyWrap.appendChild(scrollHint);
      panel.appendChild(bodyWrap);

      if (st.pendingConfirm) {
        var cWrap = mkEl(doc, "div", "b2e-menu-confirm"); cWrap.setAttribute("role", "alertdialog");
        cWrap.appendChild(mkEl(doc, "h3", "b2e-menu-confirm-title", st.pendingConfirm.title));
        cWrap.appendChild(mkEl(doc, "p", "b2e-menu-confirm-msg", st.pendingConfirm.message));
        var cActs = mkEl(doc, "div", "b2e-menu-confirm-actions");
        var bCan = mkEl(doc, "button", "b2e-menu-item b2e-menu-emp-subtle", st.pendingConfirm.cancelLabel);
        bCan.setAttribute("type", "button"); bCan.addEventListener("click", function () { menu.cancelConfirm(); });
        var bOk = mkEl(doc, "button", "b2e-menu-item b2e-menu-emp-danger", st.pendingConfirm.confirmLabel);
        bOk.setAttribute("type", "button"); bOk.addEventListener("click", function () { menu.confirm(); });
        cActs.appendChild(bCan); cActs.appendChild(bOk); cWrap.appendChild(cActs); panel.appendChild(cWrap);
      }
      backdrop.appendChild(panel);
      if (lastScrollTop > 0) body.scrollTop = lastScrollTop;
      var foc = body.querySelector ? body.querySelector(".b2e-menu-item-focused") : null;
      if (foc && typeof foc.scrollIntoView === "function") { try { foc.scrollIntoView({ block: "nearest" }); } catch (_e) {} }
      syncScrollHint();
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(syncScrollHint);
    }

    var unsub = menu.on("change", render);
    render();
    return {
      render: render,
      destroy: function () {
        unsub();
        if (bindKeyboard && typeof doc.removeEventListener === "function") doc.removeEventListener("keydown", onKey);
        if (backdrop.parentNode && typeof backdrop.parentNode.removeChild === "function") backdrop.parentNode.removeChild(backdrop);
      }
    };
  }

  return {
    ITEM_KINDS: ITEM_KINDS, LAYOUTS: LAYOUTS, EMPHASIS: EMPHASIS,
    validateSchema: validateSchema, createMenuController: createMenuController,
    mountMenuView: mountMenuView, ensureStyles: ensureStyles, DEFAULT_STYLES: DEFAULT_STYLES
  };
});
