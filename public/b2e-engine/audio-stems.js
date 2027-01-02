(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.B2eAudioStems = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Vertical dynamic WebAudio stem controller + threat-priority audio ducker.
  // Strict WebView 74 ES5.

  var STEM_NAMES = ["pad", "bass", "percussion", "lead"];

  var CUE_DUCK_DB = {
    boss_telegraph: 8.5,
    parry: 7.0,
    resonance: 6.5,
    evolution: 7.5,
    bark: 9.0,
    crit: 4.5
  };

  function clampNum(v, lo, hi, fb) {
    var n = Number(v);
    if (!isFinite(n)) return fb;
    if (n < lo) return lo;
    if (n > hi) return hi;
    return n;
  }

  function dbToGain(db) {
    return Math.pow(10, (Number(db) || 0) / 20);
  }

  function computeStemMix(state) {
    var s = state && typeof state === "object" ? state : {};
    var inCombat = Boolean(s.inCombat);
    var threats = clampNum(s.threatCount, 0, 12, 0);
    var combo = clampNum(s.combo, 0, 40, 0);
    var hpRatio = clampNum(s.hpRatio, 0, 1, 1);
    var bossPhase = Math.round(clampNum(s.bossPhase, 0, 3, 0));
    var intensity = s.intensity !== undefined ? clampNum(s.intensity, 0, 1, 0) : (inCombat ? Math.min(1, 0.4 + threats * 0.1 + combo * 0.02) : 0.12);

    var pad = inCombat ? (0.48 + (1 - hpRatio) * 0.20) : 0.56;
    var bass = inCombat ? Math.min(0.85, 0.42 + intensity * 0.34 + (bossPhase > 0 ? 0.12 : 0)) : 0.20;
    var percussion = inCombat ? Math.min(0.92, 0.36 + threats * 0.09 + (bossPhase > 0 ? 0.24 : 0)) : 0.04;
    var lead = (bossPhase > 0 || combo >= 4 || hpRatio < 0.35)
      ? Math.min(0.90, 0.32 + Math.min(0.32, combo * 0.03) + (bossPhase >= 2 ? 0.25 : 0) + (hpRatio < 0.35 ? 0.16 : 0))
      : (inCombat ? 0.14 : 0.06);

    return {
      pad: Number(clampNum(pad, 0, 1, 0.5).toFixed(3)),
      bass: Number(clampNum(bass, 0, 1, 0.2).toFixed(3)),
      percussion: Number(clampNum(percussion, 0, 1, 0).toFixed(3)),
      lead: Number(clampNum(lead, 0, 1, 0).toFixed(3)),
      intensity: Number(intensity.toFixed(3))
    };
  }

  function createStemController(opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    var ctx = null;
    var busGain = null;
    var stemGains = {};
    var activeTheme = o.theme || { id: "default", bpm: 92, rootHz: 146.83 };
    var currentMix = computeStemMix({});
    var duckGain = 1.0;
    var activeCue = null;
    var duckTimer = null;
    var oscs = [];
    var stepTimer = null;
    var stepIdx = 0;

    function applyGains(rampSec) {
      var r = Math.max(0.04, Number(rampSec) || 0.35);
      var i;
      if (ctx && busGain && busGain.gain) {
        var t = ctx.currentTime;
        try {
          busGain.gain.cancelScheduledValues(t);
          busGain.gain.setTargetAtTime(duckGain, t, r * 0.35);
        } catch (e) {
          busGain.gain.value = duckGain;
        }
      }
      if (!ctx) return;
      for (i = 0; i < STEM_NAMES.length; i += 1) {
        var name = STEM_NAMES[i];
        var g = stemGains[name];
        if (!g || !g.gain) continue;
        try {
          g.gain.setTargetAtTime(currentMix[name] * 0.065, ctx.currentTime, r * 0.45);
        } catch (e2) {
          g.gain.value = currentMix[name] * 0.065;
        }
      }
    }

    function stopOscs() {
      if (stepTimer) { clearInterval(stepTimer); stepTimer = null; }
      var i;
      for (i = 0; i < oscs.length; i += 1) {
        try { oscs[i].stop(); } catch (e) {}
        try { oscs[i].disconnect(); } catch (e2) {}
      }
      oscs = [];
    }

    function startProceduralStems() {
      stopOscs();
      if (!ctx || !busGain || !ctx.createOscillator || !ctx.createGain) return;
      var rootHz = Number(activeTheme.rootHz) || 146.83;
      var freqs = { pad: rootHz, bass: rootHz * 0.5, percussion: 92, lead: rootHz * 2 };
      var waves = { pad: "sine", bass: "triangle", percussion: "square", lead: "triangle" };
      var i;
      for (i = 0; i < STEM_NAMES.length; i += 1) {
        var name = STEM_NAMES[i];
        var gn = ctx.createGain();
        gn.gain.value = 0.0001;
        var flt = ctx.createBiquadFilter ? ctx.createBiquadFilter() : null;
        if (flt) {
          flt.type = name === "percussion" ? "bandpass" : "lowpass";
          flt.frequency.value = name === "lead" ? 1600 : (name === "bass" ? 320 : 680);
          gn.connect(flt);
          flt.connect(busGain);
        } else {
          gn.connect(busGain);
        }
        stemGains[name] = gn;
        var osc = ctx.createOscillator();
        osc.type = waves[name];
        osc.frequency.value = freqs[name];
        osc.connect(gn);
        try { osc.start(); oscs.push(osc); } catch (e) {}
      }
      if (typeof setInterval === "function") {
        var beatMs = Math.max(240, Math.round(60000 / (Number(activeTheme.bpm) || 92)));
        stepTimer = setInterval(function () {
          if (!ctx || !oscs.length) return;
          stepIdx = (stepIdx + 1) % 8;
          var leadScale = [1, 1.189, 1.335, 1.498, 1.335, 1.189, 1.5, 2.0];
          var leadOsc = oscs[3];
          if (leadOsc && leadOsc.frequency && leadOsc.frequency.setTargetAtTime) {
            try { leadOsc.frequency.setTargetAtTime(rootHz * leadScale[stepIdx], ctx.currentTime, 0.04); } catch (e) {}
          }
          var percGain = stemGains.percussion;
          if (percGain && percGain.gain && currentMix.percussion > 0.15) {
            var accent = (stepIdx % 2 === 0) ? 1.0 : 0.45;
            try {
              percGain.gain.setTargetAtTime(currentMix.percussion * 0.032 * accent, ctx.currentTime, 0.02);
            } catch (e2) {}
          }
        }, beatMs);
        if (stepTimer && stepTimer.unref) stepTimer.unref();
      }
      applyGains(0.2);
    }

    function attachAudioContext(audioCtx, destination) {
      ctx = audioCtx || null;
      if (!ctx || !ctx.createGain) return false;
      stopOscs();
      busGain = ctx.createGain();
      busGain.gain.value = duckGain;
      busGain.connect(destination || ctx.destination);
      if (o.enableProceduralStems) startProceduralStems();
      return true;
    }

    function setTheme(themeDef) {
      if (!themeDef || typeof themeDef !== "object") return activeTheme;
      activeTheme = {
        id: String(themeDef.id || "default"),
        bpm: clampNum(themeDef.bpm, 60, 160, 92),
        rootHz: clampNum(themeDef.rootHz, 65, 320, 146.83)
      };
      if (ctx && o.enableProceduralStems) startProceduralStems();
      return activeTheme;
    }

    function setMix(state) {
      currentMix = computeStemMix(state);
      applyGains(0.42);
      return currentMix;
    }

    function duckForPriorityCue(cueKind, durationMs) {
      var kind = String(cueKind || "boss_telegraph");
      var db = Object.prototype.hasOwnProperty.call(CUE_DUCK_DB, kind) ? CUE_DUCK_DB[kind] : 6.0;
      var dur = clampNum(durationMs, 150, 8000, kind === "bark" ? 2600 : 650);
      duckGain = Number(clampNum(dbToGain(-db), 0.25, 0.9, 0.45).toFixed(3));
      activeCue = kind;
      if (duckTimer) { clearTimeout(duckTimer); duckTimer = null; }
      applyGains(0.08);
      if (typeof setTimeout === "function") {
        duckTimer = setTimeout(function () {
          duckTimer = null;
          duckGain = 1.0;
          activeCue = null;
          applyGains(0.32);
        }, dur);
        if (duckTimer && duckTimer.unref) duckTimer.unref();
      }
      return { cue: kind, duckDb: db, duckGain: duckGain, durationMs: dur };
    }

    function releaseDuck() {
      if (duckTimer) { clearTimeout(duckTimer); duckTimer = null; }
      duckGain = 1.0;
      activeCue = null;
      applyGains(0.28);
    }

    function getState() {
      return {
        theme: activeTheme,
        mix: {
          pad: currentMix.pad,
          bass: currentMix.bass,
          percussion: currentMix.percussion,
          lead: currentMix.lead,
          intensity: currentMix.intensity
        },
        duckGain: duckGain,
        duckActive: activeCue !== null,
        activeCue: activeCue,
        attached: Boolean(ctx && busGain)
      };
    }

    function destroy() {
      if (duckTimer) { clearTimeout(duckTimer); duckTimer = null; }
      stopOscs();
      try { if (busGain) busGain.disconnect(); } catch (e) {}
      busGain = null;
      ctx = null;
      stemGains = {};
    }

    return {
      attachAudioContext: attachAudioContext,
      setTheme: setTheme,
      setMix: setMix,
      duckForPriorityCue: duckForPriorityCue,
      releaseDuck: releaseDuck,
      getState: getState,
      destroy: destroy
    };
  }

  return {
    STEM_NAMES: STEM_NAMES,
    CUE_DUCK_DB: CUE_DUCK_DB,
    computeStemMix: computeStemMix,
    createStemController: createStemController
  };
});
