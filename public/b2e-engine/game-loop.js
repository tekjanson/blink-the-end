(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.B2eGameLoop = api;
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function (root) {
  "use strict";

  // WebView 74 safe: strict ES5 syntax (var/function only).
  // B2E Engine — High-Level Game Loop Lifecycle Wrapper over B2eSimClock
  // start/stop/pause/resume/stepSingleFrame, document.visibilitychange auto-pause,
  // interpolated render(alpha, state), and rolling frame-budget telemetry.

  var DEFAULT_FIXED_DT = 1 / 60;
  var DEFAULT_TELEMETRY_WINDOW = 120;

  function resolveSimClock(injected) {
    if (injected && typeof injected.createFixedClock === "function") return injected;
    if (root && root.B2eSimClock && typeof root.B2eSimClock.createFixedClock === "function") return root.B2eSimClock;
    if (typeof require === "function") {
      try {
        var mod = require("./sim-clock");
        if (mod && typeof mod.createFixedClock === "function") return mod;
      } catch (e) {}
    }
    return null;
  }

  function round2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  function computePercentile(samples, pct) {
    if (!samples.length) return 0;
    var sorted = samples.slice().sort(function (a, b) { return a - b; });
    var idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * pct) - 1));
    return sorted[idx];
  }

  function createGameLoop(opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    var simClockMod = resolveSimClock(o.simClock);
    if (!simClockMod) {
      throw new Error("B2eGameLoop requires B2eSimClock to be loaded first.");
    }

    var fixedDt = typeof o.fixedDt === "number" && o.fixedDt > 0 ? o.fixedDt : DEFAULT_FIXED_DT;
    var clock = simClockMod.createFixedClock({
      fixedDt: fixedDt,
      maxFrameDt: o.maxFrameDt,
      maxSubSteps: o.maxSubSteps,
      snapLow: o.snapLow,
      snapHigh: o.snapHigh,
    });

    var updateFn = typeof o.update === "function" ? o.update : function () {};
    var renderFn = typeof o.render === "function" ? o.render : function () {};
    var getStateFn = typeof o.getState === "function" ? o.getState : null;
    var onPause = typeof o.onPause === "function" ? o.onPause : function () {};
    var onResume = typeof o.onResume === "function" ? o.onResume : function () {};
    var onStart = typeof o.onStart === "function" ? o.onStart : function () {};
    var onStop = typeof o.onStop === "function" ? o.onStop : function () {};

    var autoPauseOnHidden = o.autoPauseOnHidden !== false;
    var autoResumeOnVisible = Boolean(o.autoResumeOnVisible);
    var renderWhenPaused = Boolean(o.renderWhenPaused);
    var doc = o.document !== undefined ? o.document : (root && root.document ? root.document : null);
    var rafFn = typeof o.raf === "function" ? o.raf
      : (root && typeof root.requestAnimationFrame === "function" ? root.requestAnimationFrame.bind(root) : null);
    var cancelRafFn = typeof o.cancelRaf === "function" ? o.cancelRaf
      : (root && typeof root.cancelAnimationFrame === "function" ? root.cancelAnimationFrame.bind(root) : null);
    var nowFn = typeof o.nowFn === "function" ? o.nowFn : function () {
      if (root && root.performance && typeof root.performance.now === "function") return root.performance.now();
      return Date.now();
    };

    var telemetryWindow = Math.max(5, Math.floor(Number(o.telemetryWindow) || DEFAULT_TELEMETRY_WINDOW));
    var droppedFrameThresholdMs = typeof o.droppedFrameThresholdMs === "number" && o.droppedFrameThresholdMs > 0
      ? o.droppedFrameThresholdMs
      : (fixedDt * 1000 * 1.5);

    var running = false;
    var paused = false;
    var pausedByVisibility = false;
    var rafId = null;
    var lastFrameMs = null;
    var lastAlpha = 0;
    var visBound = false;

    var frameSamples = [];
    var droppedFrames = 0;
    var lastSubSteps = 0;
    var totalSubSteps = 0;
    var frameCount = 0;

    function recordFrameBudget(frameMs, steps, droppedSubSteps) {
      var ms = Math.max(0, Number(frameMs) || 0);
      frameCount += 1;
      lastSubSteps = steps;
      totalSubSteps += steps;
      if (ms > droppedFrameThresholdMs || droppedSubSteps > 0) {
        droppedFrames += 1;
      }
      frameSamples.push(ms);
      if (frameSamples.length > telemetryWindow) {
        frameSamples.shift();
      }
    }

    function getTelemetry() {
      var sum = 0;
      var i;
      for (i = 0; i < frameSamples.length; i += 1) sum += frameSamples[i];
      var avg = frameSamples.length ? (sum / frameSamples.length) : 0;
      var p95 = computePercentile(frameSamples, 0.95);
      var fps = avg > 0.0001 ? Math.min(1000, 1000 / avg) : 0;
      return {
        fps: Math.round(fps * 10) / 10,
        avgFrameMs: round2(avg),
        p95FrameMs: round2(p95),
        droppedFrames: droppedFrames,
        subSteps: lastSubSteps,
        totalSubSteps: totalSubSteps,
        frameCount: frameCount,
        tick: clock.getTick(),
        simTime: clock.getSimTime(),
        running: running,
        paused: paused,
      };
    }

    function buildRenderState(alpha) {
      var custom = getStateFn ? getStateFn() : null;
      return {
        tick: clock.getTick(),
        simTime: clock.getSimTime(),
        alpha: alpha,
        running: running,
        paused: paused,
        telemetry: getTelemetry(),
        state: custom,
      };
    }

    function stepSingleFrame(dtSec) {
      var dt = typeof dtSec === "number" && isFinite(dtSec) && dtSec >= 0 ? dtSec : fixedDt;
      var adv = clock.advance(dt, updateFn);
      lastAlpha = adv.alpha;
      recordFrameBudget(dt * 1000, adv.steps, adv.dropped);
      var renderState = buildRenderState(adv.alpha);
      renderFn(adv.alpha, renderState);
      return {
        steps: adv.steps,
        tick: adv.tick,
        simTime: adv.simTime,
        alpha: adv.alpha,
        dropped: adv.dropped,
        telemetry: renderState.telemetry,
      };
    }

    function tickAt(nowMs) {
      if (!running) return null;
      var now = typeof nowMs === "number" && isFinite(nowMs) ? nowMs : nowFn();
      if (paused) {
        lastFrameMs = now;
        if (renderWhenPaused) renderFn(lastAlpha, buildRenderState(lastAlpha));
        return null;
      }
      var dtSec = lastFrameMs === null ? fixedDt : Math.max(0, (now - lastFrameMs) / 1000);
      lastFrameMs = now;
      return stepSingleFrame(dtSec);
    }

    function scheduleNextFrame() {
      if (!running || !rafFn) return;
      rafId = rafFn(function (ts) {
        rafId = null;
        if (!running) return;
        tickAt(typeof ts === "number" ? ts : nowFn());
        scheduleNextFrame();
      });
    }

    function onVisibilityChange() {
      if (!doc || !autoPauseOnHidden) return;
      if (doc.visibilityState === "hidden") {
        if (running && !paused) {
          pausedByVisibility = true;
          pause("visibilitychange");
        }
      } else if (doc.visibilityState === "visible") {
        if (running && paused && pausedByVisibility && autoResumeOnVisible) {
          pausedByVisibility = false;
          resume("visibilitychange");
        }
      }
    }

    function attachVisibility() {
      if (!doc || !autoPauseOnHidden || visBound || typeof doc.addEventListener !== "function") return;
      doc.addEventListener("visibilitychange", onVisibilityChange);
      visBound = true;
    }

    function detachVisibility() {
      if (!doc || !visBound || typeof doc.removeEventListener !== "function") return;
      doc.removeEventListener("visibilitychange", onVisibilityChange);
      visBound = false;
    }

    function start() {
      if (running) return false;
      running = true;
      paused = false;
      pausedByVisibility = false;
      lastFrameMs = null;
      attachVisibility();
      onStart();
      if (doc && autoPauseOnHidden && doc.visibilityState === "hidden") {
        pausedByVisibility = true;
        pause("visibilitychange");
      }
      scheduleNextFrame();
      return true;
    }

    function stop() {
      if (!running && !visBound) return false;
      running = false;
      paused = false;
      pausedByVisibility = false;
      lastFrameMs = null;
      if (rafId !== null && cancelRafFn) {
        try { cancelRafFn(rafId); } catch (e) {}
      }
      rafId = null;
      detachVisibility();
      onStop();
      return true;
    }

    function pause(reason) {
      if (paused) return false;
      paused = true;
      lastFrameMs = null;
      onPause(String(reason || "manual"));
      return true;
    }

    function resume(reason) {
      if (!paused) return false;
      paused = false;
      pausedByVisibility = false;
      lastFrameMs = null;
      onResume(String(reason || "manual"));
      return true;
    }

    function resetTelemetry() {
      frameSamples = [];
      droppedFrames = 0;
      lastSubSteps = 0;
      totalSubSteps = 0;
      frameCount = 0;
    }

    return {
      start: start,
      stop: stop,
      pause: pause,
      resume: resume,
      stepSingleFrame: stepSingleFrame,
      tickAt: tickAt,
      getTelemetry: getTelemetry,
      resetTelemetry: resetTelemetry,
      getClock: function () { return clock; },
      isRunning: function () { return running; },
      isPaused: function () { return paused; },
      destroy: stop,
    };
  }

  return {
    DEFAULT_FIXED_DT: DEFAULT_FIXED_DT,
    DEFAULT_TELEMETRY_WINDOW: DEFAULT_TELEMETRY_WINDOW,
    createGameLoop: createGameLoop,
  };
});
