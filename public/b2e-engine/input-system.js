(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.B2eInputSystem = api;
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function (root) {
  "use strict";

  // WebView 74 safe: strict ES5 syntax (var/function only).
  // B2E Engine — Unified Keyboard / Touch / Gamepad Input System
  // Configurable radial & axial deadzones, live action rebinding,
  // frame-accurate input buffering, and active device detection.

  var DEVICES = { KEYBOARD: "keyboard", TOUCH: "touch", GAMEPAD: "gamepad" };
  var DEFAULT_DEADZONE = 0.18;
  var DEFAULT_OUTER_DEADZONE = 0.98;
  var DEFAULT_BUFFER_MS = 140;

  var DEFAULT_BINDINGS = {
    moveUp: { keys: ["KeyW", "ArrowUp"], gamepadButtons: [12], touchButtons: ["up"] },
    moveDown: { keys: ["KeyS", "ArrowDown"], gamepadButtons: [13], touchButtons: ["down"] },
    moveLeft: { keys: ["KeyA", "ArrowLeft"], gamepadButtons: [14], touchButtons: ["left"] },
    moveRight: { keys: ["KeyD", "ArrowRight"], gamepadButtons: [15], touchButtons: ["right"] },
    jump: { keys: ["Space", "KeyK"], gamepadButtons: [0], touchButtons: ["jump"] },
    attack: { keys: ["KeyJ", "Enter"], gamepadButtons: [2], touchButtons: ["attack"] },
    blink: { keys: ["ShiftLeft", "ShiftRight", "KeyL"], gamepadButtons: [1, 5], touchButtons: ["blink"] },
    interact: { keys: ["KeyE", "KeyF"], gamepadButtons: [3], touchButtons: ["interact"] },
    pause: { keys: ["Escape", "KeyP"], gamepadButtons: [9], touchButtons: ["pause"] },
  };

  function clamp(val, lo, hi) {
    var n = Number(val);
    if (!isFinite(n)) return lo;
    if (n < lo) return lo;
    if (n > hi) return hi;
    return n;
  }

  function cloneArray(arr) {
    return Array.isArray(arr) ? arr.slice() : [];
  }

  function normalizeBindingEntry(entry) {
    if (Array.isArray(entry)) {
      return { keys: entry.map(String), gamepadButtons: [], touchButtons: [] };
    }
    var e = entry && typeof entry === "object" ? entry : {};
    var keys = Array.isArray(e.keys) ? e.keys.map(String) : [];
    var gp = Array.isArray(e.gamepadButtons) ? e.gamepadButtons.map(Number).filter(isFinite) : [];
    var tb = Array.isArray(e.touchButtons) ? e.touchButtons.map(String) : [];
    return { keys: keys, gamepadButtons: gp, touchButtons: tb };
  }

  function cloneBindings(src) {
    var base = src && typeof src === "object" ? src : DEFAULT_BINDINGS;
    var out = {};
    var keys = Object.keys(base);
    var i;
    for (i = 0; i < keys.length; i += 1) {
      out[keys[i]] = normalizeBindingEntry(base[keys[i]]);
    }
    return out;
  }

  function applyDeadzone1d(val, inner, outer, curve) {
    var a = Math.abs(val);
    if (a <= inner) return 0;
    var span = Math.max(0.001, outer - inner);
    var norm = clamp((a - inner) / span, 0, 1);
    var shaped = curve !== 1 ? Math.pow(norm, curve) : norm;
    return val < 0 ? -shaped : shaped;
  }

  function applyDeadzone(x, y, opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    var mode = o.mode === "axial" ? "axial" : "radial";
    var inner = clamp(o.deadzone !== undefined ? o.deadzone : (o.inner !== undefined ? o.inner : DEFAULT_DEADZONE), 0, 0.95);
    var outer = clamp(o.outerDeadzone !== undefined ? o.outerDeadzone : (o.outer !== undefined ? o.outer : DEFAULT_OUTER_DEADZONE), inner + 0.01, 1);
    var curve = clamp(o.curve !== undefined ? o.curve : 1, 0.25, 4);
    var rx = clamp(Number(x) || 0, -1, 1);
    var ry = clamp(Number(y) || 0, -1, 1);

    if (mode === "axial") {
      var ax = applyDeadzone1d(rx, inner, outer, curve);
      var ay = applyDeadzone1d(ry, inner, outer, curve);
      var aMag = Math.sqrt(ax * ax + ay * ay);
      if (o.clampUnit !== false && aMag > 1) {
        ax /= aMag;
        ay /= aMag;
        aMag = 1;
      }
      return { x: ax, y: ay, magnitude: aMag, active: aMag > 0 };
    }

    var mag = Math.sqrt(rx * rx + ry * ry);
    if (mag <= inner || mag <= 0) {
      return { x: 0, y: 0, magnitude: 0, active: false };
    }
    var span = Math.max(0.001, outer - inner);
    var norm = clamp((mag - inner) / span, 0, 1);
    var scaled = curve !== 1 ? Math.pow(norm, curve) : norm;
    return {
      x: (rx / mag) * scaled,
      y: (ry / mag) * scaled,
      magnitude: scaled,
      active: scaled > 0,
    };
  }

  function createInputSystem(opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    var bindings = cloneBindings(o.bindings || DEFAULT_BINDINGS);
    var deadzoneCfg = {
      mode: o.deadzoneMode === "axial" ? "axial" : "radial",
      deadzone: clamp(o.deadzone !== undefined ? o.deadzone : DEFAULT_DEADZONE, 0, 0.95),
      outerDeadzone: clamp(o.outerDeadzone !== undefined ? o.outerDeadzone : DEFAULT_OUTER_DEADZONE, 0.2, 1),
      curve: clamp(o.curve !== undefined ? o.curve : 1, 0.25, 4),
    };
    var defaultBufferMs = Math.max(0, Number(o.bufferWindowMs !== undefined ? o.bufferWindowMs : DEFAULT_BUFFER_MS) || 0);
    var nowFn = typeof o.nowFn === "function" ? o.nowFn : function () {
      if (root && root.performance && typeof root.performance.now === "function") return root.performance.now();
      return Date.now();
    };
    var onDeviceChange = typeof o.onDeviceChange === "function" ? o.onDeviceChange : function () {};
    var onAction = typeof o.onAction === "function" ? o.onAction : function () {};
    var navObj = o.navigator || (root && root.navigator) || null;
    var axisIndices = Array.isArray(o.axisIndices) && o.axisIndices.length >= 2 ? [Number(o.axisIndices[0]) || 0, Number(o.axisIndices[1]) || 1] : [0, 1];
    var preventDefaultKeys = Array.isArray(o.preventDefaultKeys) ? o.preventDefaultKeys.slice() : ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"];

    var activeDevice = o.initialDevice === DEVICES.TOUCH || o.initialDevice === DEVICES.GAMEPAD ? o.initialDevice : DEVICES.KEYBOARD;
    var destroyed = false;

    var keysDown = {};
    var touchButtonsDown = {};
    var gamepadButtonsDown = {};
    var touchAxis = { x: 0, y: 0 };
    var gamepadAxis = { x: 0, y: 0 };

    var actionDown = {};
    var actionPressed = {};
    var actionReleased = {};
    var bufferedAt = {};

    var keyToActions = {};
    var gpBtnToActions = {};
    var touchBtnToActions = {};

    var attachedTarget = null;
    var boundListeners = null;

    function rebuildIndexes() {
      keyToActions = {};
      gpBtnToActions = {};
      touchBtnToActions = {};
      var actions = Object.keys(bindings);
      var i, j, act, entry;
      for (i = 0; i < actions.length; i += 1) {
        act = actions[i];
        entry = bindings[act];
        for (j = 0; j < entry.keys.length; j += 1) {
          if (!keyToActions[entry.keys[j]]) keyToActions[entry.keys[j]] = [];
          keyToActions[entry.keys[j]].push(act);
        }
        for (j = 0; j < entry.gamepadButtons.length; j += 1) {
          var gKey = String(entry.gamepadButtons[j]);
          if (!gpBtnToActions[gKey]) gpBtnToActions[gKey] = [];
          gpBtnToActions[gKey].push(act);
        }
        for (j = 0; j < entry.touchButtons.length; j += 1) {
          if (!touchBtnToActions[entry.touchButtons[j]]) touchBtnToActions[entry.touchButtons[j]] = [];
          touchBtnToActions[entry.touchButtons[j]].push(act);
        }
      }
    }

    function setActiveDevice(dev) {
      if (dev !== DEVICES.KEYBOARD && dev !== DEVICES.TOUCH && dev !== DEVICES.GAMEPAD) return;
      if (activeDevice !== dev) {
        var prev = activeDevice;
        activeDevice = dev;
        onDeviceChange(dev, prev);
      }
    }

    function computeActionDown(action) {
      var entry = bindings[action];
      if (!entry) return Boolean(touchButtonsDown[action]);
      var i;
      for (i = 0; i < entry.keys.length; i += 1) {
        if (keysDown[entry.keys[i]]) return true;
      }
      for (i = 0; i < entry.gamepadButtons.length; i += 1) {
        if (gamepadButtonsDown[String(entry.gamepadButtons[i])]) return true;
      }
      for (i = 0; i < entry.touchButtons.length; i += 1) {
        if (touchButtonsDown[entry.touchButtons[i]]) return true;
      }
      return Boolean(touchButtonsDown[action]);
    }

    function syncActions(nowMs) {
      var ts = typeof nowMs === "number" && isFinite(nowMs) ? nowMs : nowFn();
      var actions = Object.keys(bindings);
      var i, act, nextDown, prevDown;
      for (i = 0; i < actions.length; i += 1) {
        act = actions[i];
        prevDown = Boolean(actionDown[act]);
        nextDown = computeActionDown(act);
        actionDown[act] = nextDown;
        if (nextDown && !prevDown) {
          actionPressed[act] = true;
          bufferedAt[act] = ts;
          onAction({ action: act, type: "press", device: activeDevice, timestamp: ts });
        } else if (!nextDown && prevDown) {
          actionReleased[act] = true;
          onAction({ action: act, type: "release", device: activeDevice, timestamp: ts });
        }
      }
    }

    function extractKeyCode(evOrCode) {
      if (typeof evOrCode === "string") return evOrCode;
      if (evOrCode && typeof evOrCode === "object") return String(evOrCode.code || evOrCode.key || "");
      return "";
    }

    function handleKeyDown(evOrCode, nowMs) {
      if (destroyed) return;
      var code = extractKeyCode(evOrCode);
      if (!code) return;
      if (evOrCode && typeof evOrCode.preventDefault === "function" && preventDefaultKeys.indexOf(code) >= 0) {
        evOrCode.preventDefault();
      }
      setActiveDevice(DEVICES.KEYBOARD);
      if (keysDown[code]) return;
      keysDown[code] = true;
      syncActions(nowMs);
    }

    function handleKeyUp(evOrCode, nowMs) {
      if (destroyed) return;
      var code = extractKeyCode(evOrCode);
      if (!code) return;
      delete keysDown[code];
      syncActions(nowMs);
    }

    function setTouchAxis(x, y) {
      if (destroyed) return;
      var nx = clamp(x, -1, 1);
      var ny = clamp(y, -1, 1);
      touchAxis.x = nx;
      touchAxis.y = ny;
      if (Math.abs(nx) > 0.01 || Math.abs(ny) > 0.01) setActiveDevice(DEVICES.TOUCH);
    }

    function setTouchAction(actionOrBtn, down, nowMs) {
      if (destroyed) return;
      var key = String(actionOrBtn || "");
      if (!key) return;
      if (down) {
        setActiveDevice(DEVICES.TOUCH);
        touchButtonsDown[key] = true;
      } else {
        delete touchButtonsDown[key];
      }
      syncActions(nowMs);
    }

    function clearTouch(nowMs) {
      touchAxis.x = 0;
      touchAxis.y = 0;
      touchButtonsDown = {};
      syncActions(nowMs);
    }

    function pollGamepad(padsOverride, nowMs) {
      if (destroyed) return false;
      var pads = padsOverride;
      if (!pads && navObj && typeof navObj.getGamepads === "function") {
        try { pads = navObj.getGamepads(); } catch (e) { pads = null; }
      }
      if (!pads || !pads.length) {
        gamepadAxis.x = 0;
        gamepadAxis.y = 0;
        gamepadButtonsDown = {};
        return false;
      }
      var pad = null;
      var i;
      for (i = 0; i < pads.length; i += 1) {
        if (pads[i] && pads[i].connected !== false) { pad = pads[i]; break; }
      }
      if (!pad) {
        gamepadAxis.x = 0;
        gamepadAxis.y = 0;
        gamepadButtonsDown = {};
        return false;
      }
      var rawX = pad.axes && pad.axes.length > axisIndices[0] ? Number(pad.axes[axisIndices[0]]) || 0 : 0;
      var rawY = pad.axes && pad.axes.length > axisIndices[1] ? Number(pad.axes[axisIndices[1]]) || 0 : 0;
      var filtered = applyDeadzone(rawX, rawY, deadzoneCfg);
      gamepadAxis.x = filtered.x;
      gamepadAxis.y = filtered.y;
      var anyActive = filtered.active;
      var nextBtns = {};
      if (pad.buttons && pad.buttons.length) {
        for (i = 0; i < pad.buttons.length; i += 1) {
          var b = pad.buttons[i];
          var pressed = Boolean(b && (b.pressed || (typeof b.value === "number" && b.value > 0.5)));
          if (pressed) {
            nextBtns[String(i)] = true;
            anyActive = true;
          }
        }
      }
      gamepadButtonsDown = nextBtns;
      if (anyActive) setActiveDevice(DEVICES.GAMEPAD);
      syncActions(nowMs);
      return true;
    }

    function getAxis(axisOpts) {
      var cfg = axisOpts && typeof axisOpts === "object" ? axisOpts : deadzoneCfg;
      var kbX = (computeActionDown("moveRight") ? 1 : 0) - (computeActionDown("moveLeft") ? 1 : 0);
      var kbY = (computeActionDown("moveDown") ? 1 : 0) - (computeActionDown("moveUp") ? 1 : 0);
      if (kbX !== 0 || kbY !== 0) {
        var kbMag = Math.sqrt(kbX * kbX + kbY * kbY);
        if (kbMag > 1) { kbX /= kbMag; kbY /= kbMag; kbMag = 1; }
        return { x: kbX, y: kbY, magnitude: kbMag, active: true, source: activeDevice };
      }
      var tOut = applyDeadzone(touchAxis.x, touchAxis.y, cfg);
      if (tOut.active) {
        return { x: tOut.x, y: tOut.y, magnitude: tOut.magnitude, active: true, source: DEVICES.TOUCH };
      }
      var gOut = applyDeadzone(gamepadAxis.x, gamepadAxis.y, {
        mode: cfg.mode,
        deadzone: 0,
        outerDeadzone: 1,
        curve: 1,
      });
      if (gOut.active) {
        return { x: gOut.x, y: gOut.y, magnitude: gOut.magnitude, active: true, source: DEVICES.GAMEPAD };
      }
      return { x: 0, y: 0, magnitude: 0, active: false, source: activeDevice };
    }

    function bufferAction(action, nowMs) {
      var ts = typeof nowMs === "number" && isFinite(nowMs) ? nowMs : nowFn();
      bufferedAt[String(action)] = ts;
      return ts;
    }

    function isBuffered(action, windowMs, nowMs) {
      var act = String(action);
      if (bufferedAt[act] === undefined) return false;
      var win = typeof windowMs === "number" && windowMs >= 0 ? windowMs : defaultBufferMs;
      var ts = typeof nowMs === "number" && isFinite(nowMs) ? nowMs : nowFn();
      return (ts - bufferedAt[act]) >= 0 && (ts - bufferedAt[act]) <= win;
    }

    function consumeBuffered(action, windowMs, nowMs) {
      var act = String(action);
      if (!isBuffered(act, windowMs, nowMs)) return false;
      delete bufferedAt[act];
      return true;
    }

    function clearBuffer(action) {
      if (action !== undefined && action !== null) delete bufferedAt[String(action)];
      else bufferedAt = {};
    }

    function rebindAction(action, patch) {
      var act = String(action || "");
      if (!act) return null;
      var cur = bindings[act] ? normalizeBindingEntry(bindings[act]) : { keys: [], gamepadButtons: [], touchButtons: [] };
      if (Array.isArray(patch)) {
        cur.keys = patch.map(String);
      } else if (patch && typeof patch === "object") {
        if (Array.isArray(patch.keys)) cur.keys = patch.keys.map(String);
        if (Array.isArray(patch.gamepadButtons)) cur.gamepadButtons = patch.gamepadButtons.map(Number).filter(isFinite);
        if (Array.isArray(patch.touchButtons)) cur.touchButtons = patch.touchButtons.map(String);
      }
      bindings[act] = cur;
      rebuildIndexes();
      syncActions();
      return normalizeBindingEntry(cur);
    }

    function exportBindings() {
      return {
        version: 1,
        deadzone: {
          mode: deadzoneCfg.mode,
          deadzone: deadzoneCfg.deadzone,
          outerDeadzone: deadzoneCfg.outerDeadzone,
          curve: deadzoneCfg.curve,
        },
        bindings: cloneBindings(bindings),
      };
    }

    function importBindings(input) {
      var parsed = input;
      if (typeof input === "string") {
        try { parsed = JSON.parse(input); } catch (e) { return { ok: false, error: "invalid-json" }; }
      }
      if (!parsed || typeof parsed !== "object") return { ok: false, error: "invalid-payload" };
      var map = parsed.bindings && typeof parsed.bindings === "object" ? parsed.bindings : parsed;
      var keys = Object.keys(map);
      var i;
      for (i = 0; i < keys.length; i += 1) {
        if (keys[i] === "version" || keys[i] === "deadzone") continue;
        bindings[keys[i]] = normalizeBindingEntry(map[keys[i]]);
      }
      if (parsed.deadzone && typeof parsed.deadzone === "object") {
        setDeadzone(parsed.deadzone);
      }
      rebuildIndexes();
      syncActions();
      return { ok: true, bindings: cloneBindings(bindings) };
    }

    function setDeadzone(patch) {
      var p = patch && typeof patch === "object" ? patch : {};
      if (p.mode === "axial" || p.mode === "radial") deadzoneCfg.mode = p.mode;
      if (p.deadzone !== undefined) deadzoneCfg.deadzone = clamp(p.deadzone, 0, 0.95);
      if (p.outerDeadzone !== undefined) deadzoneCfg.outerDeadzone = clamp(p.outerDeadzone, deadzoneCfg.deadzone + 0.01, 1);
      if (p.curve !== undefined) deadzoneCfg.curve = clamp(p.curve, 0.25, 4);
      return {
        mode: deadzoneCfg.mode,
        deadzone: deadzoneCfg.deadzone,
        outerDeadzone: deadzoneCfg.outerDeadzone,
        curve: deadzoneCfg.curve,
      };
    }

    function endFrame() {
      actionPressed = {};
      actionReleased = {};
    }

    function update(nowMs, padsOverride) {
      if (destroyed) return getState();
      pollGamepad(padsOverride, nowMs);
      return getState();
    }

    function clearAllHeld() {
      keysDown = {};
      touchButtonsDown = {};
      gamepadButtonsDown = {};
      touchAxis.x = 0;
      touchAxis.y = 0;
      gamepadAxis.x = 0;
      gamepadAxis.y = 0;
      syncActions();
    }

    function detach() {
      if (attachedTarget && boundListeners && typeof attachedTarget.removeEventListener === "function") {
        attachedTarget.removeEventListener("keydown", boundListeners.keydown);
        attachedTarget.removeEventListener("keyup", boundListeners.keyup);
        attachedTarget.removeEventListener("blur", boundListeners.blur);
        attachedTarget.removeEventListener("touchstart", boundListeners.touchstart);
        attachedTarget.removeEventListener("pointerdown", boundListeners.pointerdown);
      }
      attachedTarget = null;
      boundListeners = null;
    }

    function attach(target) {
      detach();
      if (!target || typeof target.addEventListener !== "function") return false;
      attachedTarget = target;
      boundListeners = {
        keydown: function (ev) { handleKeyDown(ev); },
        keyup: function (ev) { handleKeyUp(ev); },
        blur: function () { clearAllHeld(); },
        touchstart: function () { setActiveDevice(DEVICES.TOUCH); },
        pointerdown: function (ev) { if (ev && ev.pointerType === "touch") setActiveDevice(DEVICES.TOUCH); },
      };
      target.addEventListener("keydown", boundListeners.keydown);
      target.addEventListener("keyup", boundListeners.keyup);
      target.addEventListener("blur", boundListeners.blur);
      target.addEventListener("touchstart", boundListeners.touchstart);
      target.addEventListener("pointerdown", boundListeners.pointerdown);
      return true;
    }

    function getState() {
      var held = {};
      var actions = Object.keys(bindings);
      var i;
      for (i = 0; i < actions.length; i += 1) {
        if (actionDown[actions[i]]) held[actions[i]] = true;
      }
      return {
        activeDevice: activeDevice,
        move: getAxis(),
        held: held,
        deadzone: {
          mode: deadzoneCfg.mode,
          deadzone: deadzoneCfg.deadzone,
          outerDeadzone: deadzoneCfg.outerDeadzone,
          curve: deadzoneCfg.curve,
        },
        destroyed: destroyed,
      };
    }

    function destroy() {
      detach();
      clearAllHeld();
      bufferedAt = {};
      actionPressed = {};
      actionReleased = {};
      destroyed = true;
    }

    rebuildIndexes();
    if (o.target) attach(o.target);
    else if (o.autoAttach && root && typeof root.addEventListener === "function") attach(root);

    return {
      attach: attach,
      detach: detach,
      destroy: destroy,
      update: update,
      endFrame: endFrame,
      handleKeyDown: handleKeyDown,
      handleKeyUp: handleKeyUp,
      setTouchAxis: setTouchAxis,
      setTouchAction: setTouchAction,
      clearTouch: clearTouch,
      pollGamepad: pollGamepad,
      getAxis: getAxis,
      isDown: function (action) { return Boolean(actionDown[String(action)]); },
      wasPressed: function (action) { return Boolean(actionPressed[String(action)]); },
      wasReleased: function (action) { return Boolean(actionReleased[String(action)]); },
      bufferAction: bufferAction,
      isBuffered: isBuffered,
      consumeBuffered: consumeBuffered,
      clearBuffer: clearBuffer,
      rebindAction: rebindAction,
      getBindings: function () { return cloneBindings(bindings); },
      exportBindings: exportBindings,
      importBindings: importBindings,
      setDeadzone: setDeadzone,
      getActiveDevice: function () { return activeDevice; },
      getState: getState,
    };
  }

  return {
    DEVICES: DEVICES,
    DEFAULT_DEADZONE: DEFAULT_DEADZONE,
    DEFAULT_OUTER_DEADZONE: DEFAULT_OUTER_DEADZONE,
    DEFAULT_BUFFER_MS: DEFAULT_BUFFER_MS,
    DEFAULT_BINDINGS: DEFAULT_BINDINGS,
    applyDeadzone: applyDeadzone,
    cloneBindings: cloneBindings,
    createInputSystem: createInputSystem,
  };
});
