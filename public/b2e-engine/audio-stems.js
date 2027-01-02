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
    parry: 7.5,
    resonance: 6.5,
    evolution: 8.0,
    bark: 10.5,
    crit: 4.5
  };

  var CUE_PRIORITY = {
    bark: 100,
    boss_telegraph: 90,
    evolution: 80,
    parry: 75,
    resonance: 70,
    crit: 40
  };

  var THEME_PRESETS = {
    boston_twilight: { id: "boston_twilight", bpm: 86, rootHz: 146.83 },
    sunken_atrium: { id: "sunken_atrium", bpm: 82, rootHz: 130.81 },
    foundry_heat: { id: "foundry_heat", bpm: 108, rootHz: 110.0 },
    steward_boss: { id: "steward_boss", bpm: 124, rootHz: 98.0 }
  };

  var VOICE_SNR_SPEC = {
    targetVoiceDbfs: -16.5,
    targetDuckedBgmDbfs: -34.5,
    minSnrDb: 17.0,
    maxSnrDb: 18.5
  };

  var BIOME_STEM_TINT = {
    boston_twilight: { pad: 1.04, bass: 0.96, percussion: 0.92, lead: 1.00 },
    sunken_atrium: { pad: 1.06, bass: 0.96, percussion: 0.94, lead: 1.02 },
    brick_arcade: { pad: 1.00, bass: 1.02, percussion: 1.00, lead: 1.04 },
    transit_vault: { pad: 0.98, bass: 1.08, percussion: 1.04, lead: 1.00 },
    flooded_boiler: { pad: 0.94, bass: 1.10, percussion: 1.08, lead: 0.98 },
    foundry_heat: { pad: 0.92, bass: 1.12, percussion: 1.10, lead: 1.02 },
    overgrown_courtyard: { pad: 1.08, bass: 0.94, percussion: 0.92, lead: 1.06 },
    security_concourse: { pad: 0.96, bass: 1.08, percussion: 1.10, lead: 1.04 },
    cryo_vault: { pad: 1.10, bass: 0.92, percussion: 0.90, lead: 1.06 },
    mirror_archives: { pad: 1.08, bass: 0.95, percussion: 0.92, lead: 1.08 },
    glass_conservatory: { pad: 1.04, bass: 1.02, percussion: 1.06, lead: 1.12 },
    steward_boss: { pad: 0.98, bass: 1.14, percussion: 1.14, lead: 1.16 }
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

  function gainToDb(g) {
    var safe = Math.max(0.0001, Number(g) || 0.0001);
    return 20 * (Math.log(safe) / Math.LN10);
  }

  function computeStemMix(state) {
    var s = state && typeof state === "object" ? state : {};
    var inCombat = Boolean(s.inCombat);
    var threats = clampNum(s.threatCount, 0, 12, 0);
    var combo = clampNum(s.combo, 0, 40, 0);
    var hpRatio = clampNum(s.hpRatio, 0, 1, 1);
    var bossPhase = Math.round(clampNum(s.bossPhase, 0, 3, 0));
    var intensity = s.intensity !== undefined ? clampNum(s.intensity, 0, 1, 0) : (inCombat ? Math.min(1, 0.36 + threats * 0.1 + combo * 0.02 + bossPhase * 0.16) : 0.12);
    var stage = 0;
    if (bossPhase > 0 || intensity >= 0.78 || combo >= 6 || hpRatio < 0.35) stage = 3;
    else if (inCombat && (threats >= 2 || intensity >= 0.48)) stage = 2;
    else if (inCombat || intensity >= 0.24) stage = 1;

    var pad = inCombat ? (0.48 + (1 - hpRatio) * 0.20) : 0.56;
    var bass = stage >= 1 ? Math.min(0.88, 0.40 + intensity * 0.36 + (bossPhase > 0 ? 0.12 : 0)) : 0.18;
    var percussion = stage >= 2 ? Math.min(0.94, 0.36 + threats * 0.09 + (bossPhase > 0 ? 0.24 : 0)) : (stage === 1 ? 0.20 : 0.04);
    var lead = stage >= 3
      ? Math.min(0.92, 0.34 + Math.min(0.32, combo * 0.03) + (bossPhase >= 2 ? 0.25 : 0) + (hpRatio < 0.35 ? 0.16 : 0))
      : (stage === 2 ? 0.16 : 0.06);

    var biomeKey = s.biomeId ? String(s.biomeId).toLowerCase() : "";
    var tint = BIOME_STEM_TINT[biomeKey];
    if (tint) {
      pad *= tint.pad;
      bass *= tint.bass;
      percussion *= tint.percussion;
      lead *= tint.lead;
    }

    return {
      pad: Number(clampNum(pad, 0, 1, 0.5).toFixed(3)),
      bass: Number(clampNum(bass, 0, 1, 0.2).toFixed(3)),
      percussion: Number(clampNum(percussion, 0, 1, 0).toFixed(3)),
      lead: Number(clampNum(lead, 0, 1, 0).toFixed(3)),
      intensity: Number(intensity.toFixed(3)),
      stage: stage
    };
  }

  function createStemController(opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    var ctx = null;
    var busGain = null;
    var stemGains = {};
    function resolveThemePreset(themeDef) {
      if (typeof themeDef === "string") {
        var key = themeDef.toLowerCase();
        if (Object.prototype.hasOwnProperty.call(THEME_PRESETS, key)) {
          return Object.assign({}, THEME_PRESETS[key]);
        }
        return null;
      }
      if (!themeDef || typeof themeDef !== "object") return null;
      var idStr = String(themeDef.id || "boston_twilight");
      var base = Object.prototype.hasOwnProperty.call(THEME_PRESETS, idStr.toLowerCase())
        ? THEME_PRESETS[idStr.toLowerCase()]
        : THEME_PRESETS.boston_twilight;
      return {
        id: idStr,
        bpm: clampNum(themeDef.bpm !== undefined ? themeDef.bpm : base.bpm, 60, 160, base.bpm),
        rootHz: clampNum(themeDef.rootHz !== undefined ? themeDef.rootHz : base.rootHz, 65, 320, base.rootHz)
      };
    }

    var activeTheme = resolveThemePreset(o.theme) || Object.assign({}, THEME_PRESETS.boston_twilight);
    var currentMix = computeStemMix({});
    var targetMix = computeStemMix({});
    var duckGain = 1.0;
    var activeCue = null;
    var activeCuePriority = 0;
    var duckTimer = null;
    var oscs = [];
    var stepTimer = null;
    var stepIdx = 0;
    var lastMixTs = 0;

    function applyGains(rampSec) {
      var r = Math.max(0.04, Number(rampSec) || 0.35);
      var i;
      if (ctx && busGain && busGain.gain) {
        var t = ctx.currentTime;
        try {
          busGain.gain.cancelScheduledValues(t);
          busGain.gain.setTargetAtTime(duckGain, t, r * 0.32);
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
      var next = resolveThemePreset(themeDef);
      if (!next) return activeTheme;
      var changed = next.id !== activeTheme.id || next.bpm !== activeTheme.bpm || next.rootHz !== activeTheme.rootHz;
      activeTheme = next;
      if (changed && ctx && o.enableProceduralStems) startProceduralStems();
      return activeTheme;
    }

    function setMix(state, dtSec) {
      targetMix = computeStemMix(state);
      var nowMs = Date.now();
      var dt = typeof dtSec === "number" && isFinite(dtSec) && dtSec > 0
        ? clampNum(dtSec, 0.008, 1.0, 0.05)
        : (lastMixTs > 0 ? clampNum((nowMs - lastMixTs) / 1000, 0.016, 0.5, 0.12) : 0.5);
      lastMixTs = nowMs;
      var i;
      for (i = 0; i < STEM_NAMES.length; i += 1) {
        var k = STEM_NAMES[i];
        var cur = Number(currentMix[k]) || 0;
        var tgt = Number(targetMix[k]) || 0;
        var rate = tgt > cur ? 5.5 : 2.2;
        var alpha = 1 - Math.exp(-rate * dt);
        currentMix[k] = Number((cur + (tgt - cur) * alpha).toFixed(3));
      }
      currentMix.intensity = Number((currentMix.intensity + (targetMix.intensity - currentMix.intensity) * (1 - Math.exp(-4.0 * dt))).toFixed(3));
      currentMix.stage = targetMix.stage;
      var rampSec = targetMix.stage > (currentMix.stage || 0) ? 0.28 : 0.48;
      applyGains(rampSec);
      return currentMix;
    }

    function getSnrMarginDb() {
      var duckAttenDb = Math.abs(gainToDb(duckGain));
      var baseBgmDbfs = -24.2;
      var effectiveBgmDbfs = baseBgmDbfs - duckAttenDb;
      var margin = VOICE_SNR_SPEC.targetVoiceDbfs - effectiveBgmDbfs;
      return Number(clampNum(margin, 6.0, 24.0, 17.8).toFixed(2));
    }

    function duckForPriorityCue(cueKind, durationMs) {
      var kind = String(cueKind || "boss_telegraph");
      var prio = Object.prototype.hasOwnProperty.call(CUE_PRIORITY, kind) ? CUE_PRIORITY[kind] : 70;
      var db = Object.prototype.hasOwnProperty.call(CUE_DUCK_DB, kind) ? CUE_DUCK_DB[kind] : 6.0;
      var dur = clampNum(durationMs, 150, 8000, kind === "bark" ? 2600 : 650);
      if (activeCue !== null && prio < activeCuePriority) {
        return {
          cue: activeCue,
          skipped: true,
          skippedCue: kind,
          priority: activeCuePriority,
          duckDb: Object.prototype.hasOwnProperty.call(CUE_DUCK_DB, activeCue) ? CUE_DUCK_DB[activeCue] : db,
          duckGain: duckGain,
          durationMs: dur,
          snrMarginDb: getSnrMarginDb()
        };
      }
      duckGain = Number(clampNum(dbToGain(-db), 0.25, 0.9, 0.45).toFixed(3));
      activeCue = kind;
      activeCuePriority = prio;
      if (duckTimer) { clearTimeout(duckTimer); duckTimer = null; }
      applyGains(0.08);
      if (typeof setTimeout === "function") {
        duckTimer = setTimeout(function () {
          duckTimer = null;
          duckGain = 1.0;
          activeCue = null;
          activeCuePriority = 0;
          applyGains(0.34);
        }, dur);
        if (duckTimer && duckTimer.unref) duckTimer.unref();
      }
      return { cue: kind, skipped: false, priority: prio, duckDb: db, duckGain: duckGain, durationMs: dur, snrMarginDb: getSnrMarginDb() };
    }

    function releaseDuck() {
      if (duckTimer) { clearTimeout(duckTimer); duckTimer = null; }
      duckGain = 1.0;
      activeCue = null;
      activeCuePriority = 0;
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
          intensity: currentMix.intensity,
          stage: currentMix.stage
        },
        targetMix: {
          pad: targetMix.pad,
          bass: targetMix.bass,
          percussion: targetMix.percussion,
          lead: targetMix.lead,
          intensity: targetMix.intensity,
          stage: targetMix.stage
        },
        duckGain: duckGain,
        duckActive: activeCue !== null,
        activeCue: activeCue,
        activeCuePriority: activeCuePriority,
        snrMarginDb: getSnrMarginDb(),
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
      getSnrMarginDb: getSnrMarginDb,
      getState: getState,
      destroy: destroy
    };
  }

  return {
    STEM_NAMES: STEM_NAMES,
    CUE_DUCK_DB: CUE_DUCK_DB,
    CUE_PRIORITY: CUE_PRIORITY,
    THEME_PRESETS: THEME_PRESETS,
    VOICE_SNR_SPEC: VOICE_SNR_SPEC,
    BIOME_STEM_TINT: BIOME_STEM_TINT,
    computeStemMix: computeStemMix,
    createStemController: createStemController
  };
});
