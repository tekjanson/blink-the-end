(function (root) {
  "use strict";

  var MUSIC_TRACKS = {
    adventure: "./assets/music/bgm-adventure.mp3",
    mystery: "./assets/music/bgm-mystery.mp3",
    boss: "./assets/music/bgm-boss.mp3",
    victory: "./assets/music/bgm-victory.mp3",
  };

  // Row 131: Boston / New England musical palettes layered smoothly with WebAudio
  // equal-power crossfades & beat-aligned transitions.
  var BOSTON_THEMES = {
    "beacon-hill-rain": {
      id: "beacon-hill-rain",
      name: "Beacon Hill Rainy Folk",
      bpm: 86,
      baseTrack: "adventure",
      wave: "triangle",
      padWave: "sine",
      filterHz: 1180,
      chords: [
        [146.83, 220.0, 293.66, 349.23],
        [130.81, 196.0, 261.63, 329.63],
        [116.54, 174.61, 220.0, 293.66],
        [146.83, 220.0, 261.63, 329.63],
      ],
      arpPattern: [0, 2, 1, 3, 2, 1, 3, 0],
    },
    "charles-river-mist": {
      id: "charles-river-mist",
      name: "Charles River Mist Strings",
      bpm: 76,
      baseTrack: "mystery",
      wave: "sine",
      padWave: "triangle",
      filterHz: 940,
      chords: [
        [164.81, 246.94, 329.63, 392.0],
        [146.83, 220.0, 293.66, 369.99],
        [130.81, 196.0, 293.66, 329.63],
        [123.47, 185.0, 246.94, 329.63],
      ],
      arpPattern: [0, 1, 2, 3, 2, 1, 0, 2],
    },
    "copley-noir-piano": {
      id: "copley-noir-piano",
      name: "Copley Twilight Noir Piano",
      bpm: 82,
      baseTrack: "mystery",
      wave: "triangle",
      padWave: "sine",
      filterHz: 1320,
      chords: [
        [130.81, 196.0, 246.94, 293.66],
        [110.0, 164.81, 220.0, 261.63],
        [146.83, 220.0, 261.63, 329.63],
        [123.47, 196.0, 246.94, 293.66],
      ],
      arpPattern: [0, 3, 1, 2, 3, 1, 2, 0],
    },
    "north-end-cobble": {
      id: "north-end-cobble",
      name: "North End Warm Cobblestone",
      bpm: 94,
      baseTrack: "adventure",
      wave: "triangle",
      padWave: "sine",
      filterHz: 1480,
      chords: [
        [196.0, 246.94, 293.66, 392.0],
        [164.81, 246.94, 293.66, 329.63],
        [130.81, 196.0, 261.63, 329.63],
        [146.83, 220.0, 293.66, 369.99],
      ],
      arpPattern: [0, 1, 2, 1, 3, 2, 1, 2],
    },
    "foundry-tension": {
      id: "foundry-tension",
      name: "Foundry Industrial Tension",
      bpm: 108,
      baseTrack: "mystery",
      wave: "sawtooth",
      padWave: "triangle",
      filterHz: 680,
      chords: [
        [110.0, 164.81, 220.0, 246.94],
        [116.54, 174.61, 220.0, 261.63],
        [98.0, 146.83, 196.0, 220.0],
        [110.0, 164.81, 196.0, 246.94],
      ],
      arpPattern: [0, 0, 2, 1, 0, 3, 2, 1],
    },
    "steward-boss-brass": {
      id: "steward-boss-brass",
      name: "Steward Boss Brass",
      bpm: 124,
      baseTrack: "boss",
      wave: "sawtooth",
      padWave: "sawtooth",
      filterHz: 820,
      chords: [
        [98.0, 146.83, 196.0, 233.08],
        [103.83, 155.56, 207.65, 246.94],
        [87.31, 130.81, 174.61, 207.65],
        [92.5, 146.83, 185.0, 233.08],
      ],
      arpPattern: [0, 2, 3, 2, 0, 1, 3, 2],
    },
  };

  var MUSIC_LEVEL_GAIN = {
    normal: 0.24,
    soft: 0.12,
    off: 0.0,
  };

  var AUDIO_SNR_SPEC = {
    speechTargetDbfs: -16.5,
    bgmDuckedDbfs: -35.0,
    minSnrMarginDb: 17.0,
    maxSnrMarginDb: 18.5,
  };

  var MUSIC_LEVEL_ORDER = ["normal", "soft", "off"];
  var MUSIC_PREF_KEY = "bb.musicLevel.v1";
  var SFX_PREF_KEY = "bb.sfxLevel.v1";
  var SFX_LEVEL_GAIN = { normal: 1.0, soft: 0.48, off: 0.0 };
  var SFX_LEVEL_ORDER = ["normal", "soft", "off"];

  function readSavedMusicLevel() {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        var v = window.localStorage.getItem(MUSIC_PREF_KEY);
        if (v === "normal" || v === "soft" || v === "off") return v;
      }
    } catch (e) {}
    return "normal";
  }

  function saveMusicLevel(level) {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(MUSIC_PREF_KEY, level);
      }
    } catch (e) {}
  }

  function createAudioEngine() {
    var ctx = null;
    var limiterNode = null;
    var masterGain = null;
    var sfxCombatGain = null;
    var sfxPriorityGain = null;
    var bgmGain = null;
    var bgmExploreGain = null;
    var bgmBattleGain = null;
    var districtGain = null;
    var muted = false;
    var musicEnabled = true;
    var volume = 0.45;
    var beatIntensity = "idle";
    var sharedNoiseBuf = null;
    var lastPlayed = new Map();
    var combatDuckFactor = 1.0;
    var combatDuckTimer = null;
    var COMBAT_DUCK_GAIN = 0.631; // -4 dB combat SFX ducking for critical warning cues

    // Seamless Web Audio BGM state
    var musicLevel = readSavedMusicLevel();
    var sfxLevel = (function () { try { var v = window.localStorage && window.localStorage.getItem(SFX_PREF_KEY); return (v === "normal" || v === "soft" || v === "off") ? v : "normal"; } catch (e) { return "normal"; } })();
    function applySfxLevel() {
      var gVal = typeof SFX_LEVEL_GAIN[sfxLevel] === "number" ? SFX_LEVEL_GAIN[sfxLevel] : 1.0;
      if (sfxCombatGain) sfxCombatGain.gain.value = gVal * combatDuckFactor;
      if (sfxPriorityGain) sfxPriorityGain.gain.value = gVal;
    }
    function setSfxLevel(lv) {
      if (lv !== "normal" && lv !== "soft" && lv !== "off") return sfxLevel;
      sfxLevel = lv;
      try { if (window.localStorage) window.localStorage.setItem(SFX_PREF_KEY, sfxLevel); } catch (e) {}
      applySfxLevel();
      return sfxLevel;
    }
    function cycleSfxLevel() {
      var idx = SFX_LEVEL_ORDER.indexOf(sfxLevel);
      return setSfxLevel(SFX_LEVEL_ORDER[(idx + 1) % SFX_LEVEL_ORDER.length]);
    }
    var musicDucked = false;
    var cueDuckFactor = 1.0;
    var cueDuckTimer = null;
    var desiredTrack = null;
    var activeTrack = null;
    var activeSource = null;
    var activeFadeGain = null;
    var fadeOutTimer = null;
    var trackGen = 0;
    var bufferCache = {};
    var bufferLoading = {};
    var preloadScheduled = false;
    var idleHysteresisTimer = null;
    var enterCombatHysteresisTimer = null;
    var activeThemeId = "beacon-hill-rain";
    var customThemePinned = false;
    var motifTimer = null;
    var motifStep = 0;
    var beatStartTime = 0;

    // Row 40 + Row 131: smooth combat layer crossfade + warm tension pad & subtle pulse
    var tensionOscA = null;
    var tensionOscB = null;
    var tensionFilter = null;
    var tensionGain = null;
    var heartbeatTimer = null;

    function makeEqCurve(isIn) {
      var n = 32, a = new Float32Array(n);
      for (var i = 0; i < n; i += 1) {
        var ang = (i / (n - 1)) * Math.PI * 0.5;
        a[i] = isIn ? Math.max(0.0001, Math.sin(ang)) : Math.max(0.0, Math.cos(ang));
      }
      return a;
    }
    var EQ_FADE_IN_CURVE = makeEqCurve(true);
    var EQ_FADE_OUT_CURVE = makeEqCurve(false);

    function getThemeObj() {
      return BOSTON_THEMES[activeThemeId] || BOSTON_THEMES["beacon-hill-rain"];
    }

    function nextBeatDelaySec() {
      if (!ctx) return 0;
      var theme = getThemeObj();
      var beatSec = 60 / Math.max(60, theme.bpm || 86);
      var elapsed = Math.max(0, ctx.currentTime - beatStartTime);
      var rem = beatSec - (elapsed % beatSec);
      return rem > 0.34 ? 0.04 : Math.max(0.02, rem);
    }

    function targetPlaybackRate() {
      if (beatIntensity === "battle") return 1.07;
      if (beatIntensity === "boss") return 1.05;
      return 1.0;
    }

    function applyPlaybackRate(rampSec) {
      if (!activeSource || !activeSource.playbackRate || !ctx) return;
      var rate = targetPlaybackRate();
      var now = ctx.currentTime;
      var dur = typeof rampSec === "number" ? rampSec : 1.6;
      try {
        activeSource.playbackRate.cancelScheduledValues(now);
        activeSource.playbackRate.setValueAtTime(activeSource.playbackRate.value, now);
        activeSource.playbackRate.linearRampToValueAtTime(rate, now + dur);
      } catch (e) {
        activeSource.playbackRate.value = rate;
      }
    }

    function stopHeartbeat() {
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
    }

    function stopMotifScheduler() {
      if (motifTimer) {
        clearInterval(motifTimer);
        motifTimer = null;
      }
    }

    function playHeartbeatThump() {
      if (muted || !musicEnabled || musicLevel === "off" || beatIntensity === "idle") return;
      if (!ctx || ctx.state !== "running" || !bgmBattleGain) return;
      var peak = beatIntensity === "boss" ? 0.24 : 0.16;
      var beat = function (delay, f0, f1, dur, amp) {
        var t0 = ctx.currentTime + delay;
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f0, t0);
        osc.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(amp, t0 + 0.022);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(bgmBattleGain);
        osc.start(t0);
        osc.stop(t0 + dur + 0.03);
      };
      beat(0, 60, 38, 0.16, peak);
      beat(0.20, 52, 35, 0.14, peak * 0.62);
    }

    function playBostonMotifStep() {
      if (muted || !musicEnabled || musicLevel === "off") return;
      if (!ctx || ctx.state !== "running" || !districtGain || !desiredTrack) return;
      var theme = getThemeObj();
      var chordIdx = Math.floor(motifStep / 8) % theme.chords.length;
      var chord = theme.chords[chordIdx];
      var patIdx = theme.arpPattern[motifStep % theme.arpPattern.length] || 0;
      var freq = chord[patIdx % chord.length];
      var isBattle = beatIntensity === "battle" || beatIntensity === "boss";
      var t0 = ctx.currentTime + 0.02;

      // Soft warm melodic pluck/chord note blended subtly into the district bus
      var osc = ctx.createOscillator();
      var flt = ctx.createBiquadFilter();
      var g = ctx.createGain();
      osc.type = theme.wave || "triangle";
      osc.frequency.setValueAtTime(freq * (isBattle ? 1.0 : 1.0), t0);
      flt.type = "lowpass";
      flt.frequency.setValueAtTime((theme.filterHz || 1100) * (isBattle ? 1.18 : 0.85), t0);
      var peak = isBattle ? 0.075 : 0.055;
      var dur = (60 / Math.max(60, theme.bpm || 86)) * 0.85;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(flt);
      flt.connect(g);
      g.connect(districtGain);
      osc.start(t0);
      osc.stop(t0 + dur + 0.04);

      // Gentle bar-downbeat New England harmonic pad swell (root + fifth)
      if (motifStep % 8 === 0) {
        var pad = ctx.createOscillator();
        var padFlt = ctx.createBiquadFilter();
        var padG = ctx.createGain();
        pad.type = theme.padWave || "sine";
        pad.frequency.setValueAtTime(chord[0] * 0.5, t0);
        padFlt.type = "lowpass";
        padFlt.frequency.setValueAtTime(420, t0);
        var padDur = (60 / Math.max(60, theme.bpm || 86)) * 3.6;
        padG.gain.setValueAtTime(0.0001, t0);
        padG.gain.linearRampToValueAtTime(0.048, t0 + 0.45);
        padG.gain.linearRampToValueAtTime(0.0001, t0 + padDur);
        pad.connect(padFlt);
        padFlt.connect(padG);
        padG.connect(districtGain);
        pad.start(t0);
        pad.stop(t0 + padDur + 0.06);
      }

      // Subtle rhythmic pulse accent inside battle layer (crossfaded cleanly via bgmBattleGain!)
      if (isBattle && bgmBattleGain && (motifStep % 2 === 0)) {
        var pOsc = ctx.createOscillator();
        var pG = ctx.createGain();
        pOsc.type = "triangle";
        pOsc.frequency.setValueAtTime(chord[0] * (motifStep % 4 === 0 ? 1.0 : 1.5), t0);
        pG.gain.setValueAtTime(0.0001, t0);
        pG.gain.linearRampToValueAtTime(beatIntensity === "boss" ? 0.085 : 0.06, t0 + 0.016);
        pG.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.19);
        pOsc.connect(pG);
        pG.connect(bgmBattleGain);
        pOsc.start(t0);
        pOsc.stop(t0 + 0.22);
      }
      motifStep = (motifStep + 1) % 64;
    }

    function syncMotifScheduler() {
      stopMotifScheduler();
      if (!ctx || muted || !musicEnabled || musicLevel === "off" || !desiredTrack) return;
      var theme = getThemeObj();
      var stepMs = Math.max(180, Math.round((60000 / Math.max(60, theme.bpm || 86)) * 0.5));
      motifTimer = setInterval(playBostonMotifStep, stepMs);
    }

    function syncTensionLayer() {
      // Silky 1.5s equal-power crossfade between Exploration and Battle layers!
      var fadeSec = 1.5;
      applyPlaybackRate(1.6);
      var wantCombat = !muted && musicEnabled && musicLevel !== "off" && (beatIntensity === "battle" || beatIntensity === "boss");
      if (ctx && bgmExploreGain && bgmBattleGain) {
        var now = ctx.currentTime + nextBeatDelaySec();
        var exploreTarget = wantCombat ? 0.84 : 1.0;
        var battleTarget = wantCombat ? (beatIntensity === "boss" ? 0.86 : 0.68) : 0.0001;
        try {
          bgmExploreGain.gain.cancelScheduledValues(ctx.currentTime);
          bgmExploreGain.gain.setValueAtTime(bgmExploreGain.gain.value, ctx.currentTime);
          bgmExploreGain.gain.linearRampToValueAtTime(exploreTarget, now + fadeSec);
          bgmBattleGain.gain.cancelScheduledValues(ctx.currentTime);
          bgmBattleGain.gain.setValueAtTime(bgmBattleGain.gain.value, ctx.currentTime);
          bgmBattleGain.gain.linearRampToValueAtTime(battleTarget, now + fadeSec);
        } catch (e) {
          bgmExploreGain.gain.value = exploreTarget;
          bgmBattleGain.gain.value = battleTarget;
        }
      }
      if (!ctx || !wantCombat) {
        stopHeartbeat();
        if (tensionGain && ctx) {
          try {
            tensionGain.gain.cancelScheduledValues(ctx.currentTime);
            tensionGain.gain.setValueAtTime(tensionGain.gain.value, ctx.currentTime);
            tensionGain.gain.linearRampToValueAtTime(0.0, ctx.currentTime + 1.45);
          } catch (e) { tensionGain.gain.value = 0; }
        }
        return;
      }
      if (!tensionGain && bgmBattleGain) {
        tensionFilter = ctx.createBiquadFilter(); tensionFilter.type = "lowpass"; tensionFilter.frequency.value = 145;
        tensionGain = ctx.createGain(); tensionGain.gain.value = 0.0001;
        tensionFilter.connect(tensionGain); tensionGain.connect(bgmBattleGain);
        tensionOscA = ctx.createOscillator(); tensionOscA.type = "sine"; tensionOscA.frequency.value = 55;
        tensionOscB = ctx.createOscillator(); tensionOscB.type = "triangle"; tensionOscB.frequency.value = 82.41; // Warm fifth instead of harsh buzz
        tensionOscA.connect(tensionFilter); tensionOscB.connect(tensionFilter);
        tensionOscA.start(); tensionOscB.start();
      }
      if (tensionOscB && ctx) {
        var harmHz = beatIntensity === "boss" ? 77.78 : 82.41;
        try { tensionOscB.frequency.linearRampToValueAtTime(harmHz, ctx.currentTime + 1.2); } catch (e) { tensionOscB.frequency.value = harmHz; }
      }
      var target = beatIntensity === "boss" ? 0.22 : 0.14;
      if (tensionGain) {
        try {
          tensionGain.gain.cancelScheduledValues(ctx.currentTime);
          tensionGain.gain.setValueAtTime(tensionGain.gain.value, ctx.currentTime);
          tensionGain.gain.linearRampToValueAtTime(target, ctx.currentTime + 1.4);
        } catch (e) { tensionGain.gain.value = target; }
      }
      stopHeartbeat();
      heartbeatTimer = setInterval(playHeartbeatThump, beatIntensity === "boss" ? 968 : 1120);
    }

    function targetBgmGain() {
      if (muted || !musicEnabled || musicLevel === "off") return 0.0;
      var base = typeof MUSIC_LEVEL_GAIN[musicLevel] === "number" ? MUSIC_LEVEL_GAIN[musicLevel] : 0.24;
      var voiceDuck = musicDucked ? 0.30 : 1.0;
      return base * Math.min(voiceDuck, cueDuckFactor);
    }

    function applyBgmGain(rampSec) {
      if (!bgmGain || !ctx) return;
      var target = targetBgmGain();
      var now = ctx.currentTime;
      try {
        bgmGain.gain.cancelScheduledValues(now);
        bgmGain.gain.setValueAtTime(bgmGain.gain.value, now);
        bgmGain.gain.linearRampToValueAtTime(target, now + (typeof rampSec === "number" ? rampSec : 0.42));
      } catch (e) {
        bgmGain.gain.value = target;
      }
    }

    function ensureContext() {
      if (muted) return null;
      if (typeof window === "undefined") return null;
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) {
        ctx = new AudioCtx();
        beatStartTime = ctx.currentTime;
        var finalOut = ctx.destination;
        if (typeof ctx.createDynamicsCompressor === "function") {
          limiterNode = ctx.createDynamicsCompressor();
          limiterNode.threshold.value = -10;
          limiterNode.knee.value = 14;
          limiterNode.ratio.value = 6;
          limiterNode.attack.value = 0.004;
          limiterNode.release.value = 0.14;
          limiterNode.connect(ctx.destination);
          finalOut = limiterNode;
        }
        masterGain = ctx.createGain();
        masterGain.gain.value = volume;
        masterGain.connect(finalOut);
        sfxCombatGain = ctx.createGain();
        sfxCombatGain.gain.value = combatDuckFactor;
        sfxCombatGain.connect(masterGain);
        sfxPriorityGain = ctx.createGain();
        sfxPriorityGain.gain.value = 1.0;
        sfxPriorityGain.connect(masterGain);
        bgmGain = ctx.createGain();
        bgmGain.gain.value = targetBgmGain();
        bgmGain.connect(finalOut);
        bgmExploreGain = ctx.createGain();
        bgmExploreGain.gain.value = 1.0;
        bgmExploreGain.connect(bgmGain);
        bgmBattleGain = ctx.createGain();
        bgmBattleGain.gain.value = 0.0001;
        bgmBattleGain.connect(bgmGain);
        districtGain = ctx.createGain();
        districtGain.gain.value = 0.72;
        districtGain.connect(bgmGain);
        var len = Math.max(4096, Math.floor(ctx.sampleRate * 0.5));
        sharedNoiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        var ch = sharedNoiseBuf.getChannelData(0);
        for (var i = 0; i < len; i += 1) ch[i] = Math.random() * 2 - 1;
        if (stemCtrl && stemCtrl.getState && !stemCtrl.getState().attached) {
          stemCtrl.attachAudioContext(ctx, bgmGain || masterGain || ctx.destination);
        }
      }
      if (ctx.state === "suspended") {
        try {
          var pr = ctx.resume();
          if (pr && typeof pr.then === "function") {
            pr.then(function () {
              applyBgmGain(0.45);
              if (desiredTrack && activeTrack !== desiredTrack && musicEnabled && musicLevel !== "off" && !muted) {
                startTrackPlayback(desiredTrack);
              }
              syncMotifScheduler();
            }).catch(function () {});
          }
        } catch (e) {}
      }
      return ctx;
    }

    function stopActiveSourceSoon(fadeSec) {
      if (!activeSource || !activeFadeGain || !ctx) {
        activeSource = null;
        activeFadeGain = null;
        activeTrack = null;
        return;
      }
      var oldSrc = activeSource;
      var oldGain = activeFadeGain;
      var dur = typeof fadeSec === "number" ? fadeSec : 1.2;
      var now = ctx.currentTime;
      activeSource = null;
      activeFadeGain = null;
      activeTrack = null;
      try {
        oldGain.gain.cancelScheduledValues(now);
        oldGain.gain.setValueAtTime(oldGain.gain.value, now);
        oldGain.gain.linearRampToValueAtTime(0.0, now + dur);
        oldSrc.stop(now + dur + 0.05);
      } catch (e) {
        try { oldSrc.stop(); } catch (e2) {}
      }
      if (fadeOutTimer) {
        clearTimeout(fadeOutTimer);
        fadeOutTimer = null;
      }
      fadeOutTimer = setTimeout(function () {
        fadeOutTimer = null;
        try { oldSrc.disconnect(); } catch (e) {}
        try { oldGain.disconnect(); } catch (e) {}
      }, Math.ceil((dur + 0.14) * 1000));
    }

    function beginSourceFromBuffer(trackKey, audioBuffer, myGen) {
      if (myGen !== trackGen || desiredTrack !== trackKey) return;
      if (muted || !musicEnabled || musicLevel === "off") return;
      var c = ensureContext();
      if (!c || !bgmExploreGain) return;
      var fadeSec = 1.6;
      var now = c.currentTime + nextBeatDelaySec();

      // Row 63 + Row 131: Beat-aligned 1.6s equal-power crossfade so transitions never jar or dip
      if (activeSource && activeFadeGain) {
        var prevSrc = activeSource;
        var prevGain = activeFadeGain;
        try {
          prevGain.gain.cancelScheduledValues(c.currentTime);
          var startVal = Math.max(0.0001, prevGain.gain.value || 1.0);
          var outCurve = new Float32Array(EQ_FADE_OUT_CURVE.length);
          for (var oi = 0; oi < outCurve.length; oi += 1) outCurve[oi] = EQ_FADE_OUT_CURVE[oi] * startVal;
          prevGain.gain.setValueAtTime(startVal, c.currentTime);
          prevGain.gain.setValueCurveAtTime(outCurve, now, fadeSec);
          prevSrc.stop(now + fadeSec + 0.10);
        } catch (e) {
          try {
            prevGain.gain.setValueAtTime(prevGain.gain.value, c.currentTime);
            prevGain.gain.linearRampToValueAtTime(0.0, now + fadeSec);
            prevSrc.stop(now + fadeSec + 0.08);
          } catch (e2) { try { prevSrc.stop(); } catch (e3) {} }
        }
        setTimeout(function () {
          try { prevSrc.disconnect(); } catch (e) {}
          try { prevGain.disconnect(); } catch (e) {}
        }, Math.ceil((fadeSec + 0.45) * 1000));
      }

      var src = c.createBufferSource();
      src.buffer = audioBuffer;
      src.loop = true;
      if (src.playbackRate) src.playbackRate.value = targetPlaybackRate();
      var fg = c.createGain();
      try {
        fg.gain.setValueAtTime(0.0001, c.currentTime);
        fg.gain.setValueCurveAtTime(EQ_FADE_IN_CURVE, now, fadeSec);
      } catch (e) {
        fg.gain.setValueAtTime(0.0001, c.currentTime);
        fg.gain.linearRampToValueAtTime(1.0, now + fadeSec);
      }
      src.connect(fg);
      fg.connect(bgmExploreGain);
      try {
        src.start(now);
      } catch (e) {
        return;
      }
      activeSource = src;
      activeFadeGain = fg;
      activeTrack = trackKey;
      applyBgmGain(0.5);
      syncTensionLayer();
      syncMotifScheduler();
    }

    function preloadTrackBuffer(trackKey) {
      if (!trackKey || !MUSIC_TRACKS[trackKey] || bufferCache[trackKey] || bufferLoading[trackKey]) return;
      if (typeof fetch !== "function" || !ctx) return;
      bufferLoading[trackKey] = true;
      fetch(MUSIC_TRACKS[trackKey])
        .then(function (resp) { if (!resp || !resp.ok) throw new Error("BGM"); return resp.arrayBuffer(); })
        .then(function (arrBuf) {
          var cc = ensureContext();
          if (!cc) { bufferLoading[trackKey] = false; return; }
          cc.decodeAudioData(arrBuf, function (decoded) {
            bufferLoading[trackKey] = false;
            bufferCache[trackKey] = decoded;
          }, function () { bufferLoading[trackKey] = false; });
        })
        .catch(function () { bufferLoading[trackKey] = false; });
    }

    function scheduleLazyPreload() {
      if (preloadScheduled || typeof setTimeout !== "function") return;
      preloadScheduled = true;
      setTimeout(function () {
        if (muted || !musicEnabled || musicLevel === "off") return;
        var keys = Object.keys(MUSIC_TRACKS);
        for (var i = 0; i < keys.length; i += 1) preloadTrackBuffer(keys[i]);
      }, 1500);
    }

    function startTrackPlayback(trackKey) {
      if (!trackKey || !MUSIC_TRACKS[trackKey]) return;
      if (muted || !musicEnabled || musicLevel === "off") return;
      if (activeTrack === trackKey && activeSource) {
        applyBgmGain(0.4);
        syncMotifScheduler();
        return;
      }
      var c = ensureContext();
      if (!c) return;
      var myGen = ++trackGen;
      if (bufferCache[trackKey]) {
        beginSourceFromBuffer(trackKey, bufferCache[trackKey], myGen);
        return;
      }
      if (bufferLoading[trackKey]) return;
      if (typeof fetch !== "function") return;
      bufferLoading[trackKey] = true;
      fetch(MUSIC_TRACKS[trackKey])
        .then(function (resp) {
          if (!resp || !resp.ok) throw new Error("BGM fetch failed");
          return resp.arrayBuffer();
        })
        .then(function (arrBuf) {
          var cc = ensureContext();
          if (!cc) {
            bufferLoading[trackKey] = false;
            return;
          }
          // WebView 74 callback-style decodeAudioData
          cc.decodeAudioData(
            arrBuf,
            function (decoded) {
              bufferLoading[trackKey] = false;
              bufferCache[trackKey] = decoded;
              if (desiredTrack === trackKey && !muted && musicEnabled && musicLevel !== "off") {
                beginSourceFromBuffer(trackKey, decoded, trackGen);
              }
            },
            function () {
              bufferLoading[trackKey] = false;
            }
          );
        })
        .catch(function () {
          bufferLoading[trackKey] = false;
        });
    }

    function setMusicTheme(themeId, pinTheme) {
      if (!themeId || !BOSTON_THEMES[themeId]) return activeThemeId;
      var changed = activeThemeId !== themeId;
      activeThemeId = themeId;
      if (pinTheme) customThemePinned = true;
      var tObj = BOSTON_THEMES[themeId];
      if (stemCtrl && stemCtrl.setTheme && tObj) {
        var presetId = "boston_twilight";
        if (themeId === "steward-boss-brass") presetId = "steward_boss";
        else if (themeId === "foundry-tension") presetId = "foundry_heat";
        else if (themeId === "charles-river-mist" || themeId === "copley-noir-piano") presetId = "sunken_atrium";
        stemCtrl.setTheme({ id: presetId, bpm: tObj.bpm, rootHz: tObj.chords && tObj.chords[0] ? tObj.chords[0][0] : 146.83 });
      }
      if (changed && ctx && districtGain) {
        var now = ctx.currentTime;
        try {
          districtGain.gain.cancelScheduledValues(now);
          districtGain.gain.setValueAtTime(districtGain.gain.value, now);
          districtGain.gain.linearRampToValueAtTime(0.08, now + 0.55);
          districtGain.gain.linearRampToValueAtTime(0.72, now + 1.45);
        } catch (e) {}
        syncMotifScheduler();
      }
      return activeThemeId;
    }

    function setDistrictForFloor(floorNum, archetype) {
      if (customThemePinned) return activeThemeId;
      var arch = String(archetype || "").toLowerCase();
      var pick = "beacon-hill-rain";
      if (arch === "sunken_atrium") pick = "beacon-hill-rain";
      else if (arch === "flooded_boiler") pick = "foundry-tension";
      else if (arch === "cryo_vault") pick = "charles-river-mist";
      else if (arch === "mirror_archives") pick = "copley-noir-piano";
      else if (arch === "glass_conservatory") pick = "steward-boss-brass";
      else if (arch === "charles_bridge" || floorNum === 4 || floorNum === 5) pick = "charles-river-mist";
      else if (arch === "back_bay" || arch === "south_station" || floorNum === 2 || floorNum === 7) pick = "copley-noir-piano";
      else if (arch === "boston_common" || arch === "harborwalk" || arch === "seaport_market") pick = "north-end-cobble";
      else if (floorNum === 3 || floorNum === 6 || floorNum === 8) pick = "foundry-tension";
      else if (floorNum >= 9) pick = "steward-boss-brass";
      return setMusicTheme(pick, false);
    }

    function setMusicTrack(trackKey) {
      if (trackKey && BOSTON_THEMES[trackKey]) {
        setMusicTheme(trackKey, false);
        trackKey = BOSTON_THEMES[trackKey].baseTrack;
      }
      var nextKey = trackKey && MUSIC_TRACKS[trackKey] ? trackKey : null;
      desiredTrack = nextKey;
      if (!nextKey) {
        trackGen += 1;
        stopMotifScheduler();
        stopActiveSourceSoon(0.65);
        return null;
      }
      if (!customThemePinned) {
        if (nextKey === "boss") setMusicTheme("steward-boss-brass", false);
        else if (nextKey === "mystery" && activeThemeId === "beacon-hill-rain") setMusicTheme("charles-river-mist", false);
        else if (nextKey === "adventure" && activeThemeId === "steward-boss-brass") setMusicTheme("beacon-hill-rain", false);
      }
      if (ctx && !muted && musicEnabled && musicLevel !== "off") {
        startTrackPlayback(nextKey);
      }
      return desiredTrack;
    }

    function setMusicDuck(ducked) {
      var next = Boolean(ducked);
      if (next === musicDucked) return musicDucked;
      musicDucked = next;
      applyBgmGain(0.45);
      return musicDucked;
    }

    function setMusicLevel(level) {
      if (level !== "normal" && level !== "soft" && level !== "off") return musicLevel;
      musicLevel = level;
      saveMusicLevel(musicLevel);
      musicEnabled = musicLevel !== "off";
      if (musicLevel === "off") {
        applyBgmGain(0.35);
        stopMotifScheduler();
        stopActiveSourceSoon(0.45);
        syncTensionLayer();
      } else {
        applyBgmGain(0.35);
        if (desiredTrack && ctx && !muted) {
          startTrackPlayback(desiredTrack);
        }
        syncTensionLayer();
        syncMotifScheduler();
      }
      return musicLevel;
    }

    function cycleMusicLevel() {
      var idx = MUSIC_LEVEL_ORDER.indexOf(musicLevel);
      var next = MUSIC_LEVEL_ORDER[(idx + 1) % MUSIC_LEVEL_ORDER.length];
      return setMusicLevel(next);
    }

    var stemApi = (typeof globalThis !== "undefined" && globalThis.B2eAudioStems)
      ? globalThis.B2eAudioStems
      : (typeof window !== "undefined" && window.B2eAudioStems ? window.B2eAudioStems : null);
    var stemCtrl = (stemApi && typeof stemApi.createStemController === "function")
      ? stemApi.createStemController({ enableProceduralStems: true })
      : null;

    function unlock() {
      var c = ensureContext();
      if (c && stemCtrl && !stemCtrl.getState().attached) {
        stemCtrl.attachAudioContext(c, bgmGain || masterGain || c.destination);
      }
      if (c && desiredTrack && activeTrack !== desiredTrack && !muted && musicEnabled && musicLevel !== "off") {
        startTrackPlayback(desiredTrack);
      }
      if (c) {
        scheduleLazyPreload();
        syncMotifScheduler();
      }
      applyBgmGain(0.45);
    }

    function setStemMix(state) {
      if (!stemCtrl) return null;
      return stemCtrl.setMix(state || {});
    }

    function updateStemIntensity(state) {
      return setStemMix(state);
    }

    function duckCombatSfx(durationMs) {
      var dur = Math.max(120, Math.min(2400, Number(durationMs) || 480));
      combatDuckFactor = COMBAT_DUCK_GAIN;
      if (sfxCombatGain && ctx) {
        var now = ctx.currentTime;
        try {
          sfxCombatGain.gain.cancelScheduledValues(now);
          sfxCombatGain.gain.setValueAtTime(sfxCombatGain.gain.value, now);
          sfxCombatGain.gain.linearRampToValueAtTime(COMBAT_DUCK_GAIN, now + 0.03);
        } catch (e) { sfxCombatGain.gain.value = COMBAT_DUCK_GAIN; }
      }
      if (combatDuckTimer) { clearTimeout(combatDuckTimer); combatDuckTimer = null; }
      if (typeof setTimeout === "function") {
        combatDuckTimer = setTimeout(function () {
          combatDuckTimer = null;
          combatDuckFactor = 1.0;
          if (sfxCombatGain && ctx) {
            var t1 = ctx.currentTime;
            try {
              sfxCombatGain.gain.cancelScheduledValues(t1);
              sfxCombatGain.gain.setValueAtTime(sfxCombatGain.gain.value, t1);
              sfxCombatGain.gain.linearRampToValueAtTime(1.0, t1 + 0.22);
            } catch (e) { sfxCombatGain.gain.value = 1.0; }
          }
        }, dur);
        if (combatDuckTimer && combatDuckTimer.unref) combatDuckTimer.unref();
      }
      return { gain: combatDuckFactor, db: -4, durationMs: dur };
    }

    function duckForCue(cueKind, durationMs) {
      var res = stemCtrl ? stemCtrl.duckForPriorityCue(cueKind, durationMs) : null;
      if (res && res.skipped) return res;
      var factor = res && typeof res.duckGain === "number" ? Math.max(0.25, Math.min(0.92, res.duckGain)) : (cueKind === "bark" ? 0.30 : 0.44);
      var dur = (res && res.durationMs) || durationMs || (cueKind === "bark" ? 2600 : 650);
      cueDuckFactor = factor;
      applyBgmGain(0.08);
      if (cueKind === "boss_telegraph" || cueKind === "low_hp" || cueKind === "warning" || cueKind === "unlock" || cueKind === "bark" || cueKind === "evolution") {
        duckCombatSfx(Math.min(dur, 720));
      }
      if (cueDuckTimer) { clearTimeout(cueDuckTimer); cueDuckTimer = null; }
      if (typeof setTimeout === "function") {
        cueDuckTimer = setTimeout(function () {
          cueDuckTimer = null;
          cueDuckFactor = 1.0;
          applyBgmGain(0.36);
        }, dur);
        if (cueDuckTimer && cueDuckTimer.unref) cueDuckTimer.unref();
      }
      return res;
    }

    function duckForPriorityCue(cueKind, durationMs) {
      return duckForCue(cueKind, durationMs);
    }

    function throttle(name, minMs) {
      var now = performance.now ? performance.now() : Date.now();
      var prev = lastPlayed.get(name) || 0;
      if (now - prev < minMs) return false;
      lastPlayed.set(name, now);
      return true;
    }

    function jitterPitch(base) {
      var b = Number(base) || 1;
      return b * (0.95 + Math.random() * 0.10);
    }

    function tone(freqStart, freqEnd, duration, type, gainPeak, delay, isPriority) {
      var c = ensureContext();
      var dest = isPriority ? (sfxPriorityGain || masterGain) : (sfxCombatGain || masterGain);
      if (!c || !dest) return;
      var t0 = c.currentTime + (delay || 0);
      var osc = c.createOscillator();
      var g = c.createGain();
      osc.type = type || "triangle";
      osc.frequency.setValueAtTime(Math.max(25, freqStart), t0);
      if (freqEnd && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), t0 + duration);
      }
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(g);
      g.connect(dest);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    }

    function noise(duration, gainPeak, filterFreq, delay, isPriority) {
      var c = ensureContext();
      var dest = isPriority ? (sfxPriorityGain || masterGain) : (sfxCombatGain || masterGain);
      if (!c || !dest || !sharedNoiseBuf) return;
      var t0 = c.currentTime + (delay || 0);
      var src = c.createBufferSource();
      src.buffer = sharedNoiseBuf;
      var filt = c.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(filterFreq || 1200, t0);
      var g = c.createGain();
      g.gain.setValueAtTime(gainPeak, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      src.connect(filt);
      filt.connect(g);
      g.connect(dest);
      var maxOffset = Math.max(0, sharedNoiseBuf.duration - duration - 0.02);
      src.start(t0, Math.random() * maxOffset, duration + 0.02);
    }

    function play(name, opts) {
      if (muted) return;
      var pitch = (opts && opts.pitch) || 1;
      var jp = jitterPitch(pitch);
      switch (name) {
        case "shoot": if (!throttle("shoot", 55)) return; tone(520 * jp, 190 * jp, 0.06, "square", 0.065); break;
        case "shotgun": if (!throttle("shotgun", 90)) return; noise(0.12, 0.16, 1600); tone(180 * jp, 65 * jp, 0.11, "sawtooth", 0.11); break;
        case "railgun": if (!throttle("railgun", 85)) return; tone(1100 * jp, 140 * jp, 0.22, "sawtooth", 0.12); tone(660 * jp, 110 * jp, 0.18, "triangle", 0.08); break;
        case "bonk": if (!throttle("bonk", 65)) return; tone(210 * jp, 58 * jp, 0.16, "triangle", 0.21); noise(0.07, 0.11, 900); break;
        case "wallSlam": if (!throttle("wallSlam", 75)) return; tone(135 * jp, 38 * jp, 0.2, "sawtooth", 0.22); noise(0.11, 0.15, 700); break;
        case "zap": if (!throttle("zap", 65)) return; tone(980 * jp, 320 * jp, 0.09, "sawtooth", 0.07); tone(1420 * jp, 560 * jp, 0.06, "square", 0.04, 0.02); break;
        case "explosion": if (!throttle("explosion", 85)) return; noise(0.28, 0.21, 620); tone(120 * jp, 34 * jp, 0.26, "sine", 0.21); break;
        case "ricochet": if (!throttle("ricochet", 55)) return; tone(760 * jp, 1480 * jp, 0.055, "triangle", 0.055); break;
        case "dash": if (!throttle("dash", 90)) return; noise(0.14, 0.1, 2400); tone(260 * jp, 620 * jp, 0.11, "triangle", 0.09); break;
        case "hit": if (!throttle("hit", 55)) return; tone(290 * jp, 120 * jp, 0.045, "triangle", 0.045); break;
        case "crit": if (!throttle("crit", 65)) return; tone(880 * jp, 1320 * jp, 0.075, "triangle", 0.09); break;
        case "xp": if (!throttle("xp", 55)) return; tone(520 * Math.min(2.1, jp), 760 * Math.min(2.2, jp), 0.065, "sine", 0.06); break;
        case "scrap": if (!throttle("scrap", 60)) return; tone(740 * jp, 1080 * jp, 0.07, "square", 0.045); break;
        case "step": case "footstep": if (!throttle("step", 85)) return; noise(0.035, 0.045, 780 * jp); tone(110 * jp, 62 * jp, 0.032, "sine", 0.035); break;
        case "lowHp": case "heartbeat": if (!throttle("lowHp", 420)) return; duckCombatSfx(420); tone(68, 42, 0.14, "sine", 0.22, 0, true); tone(58, 38, 0.12, "sine", 0.16, 0.18, true); break;
        case "telegraph": if (!throttle("telegraph", 260)) return; duckCombatSfx(440); tone(540, 820, 0.14, "triangle", 0.14, 0, true); break;
        case "unlock": case "doorUnlock": case "sealUnlock": duckCombatSfx(520); tone(440, 659, 0.14, "triangle", 0.14, 0, true); tone(659, 880, 0.22, "sine", 0.14, 0.1, true); break;
        case "levelUp": duckCombatSfx(520); tone(440, 440, 0.12, "triangle", 0.12, 0, true); tone(554, 554, 0.12, "triangle", 0.12, 0.07, true); tone(659, 659, 0.14, "triangle", 0.13, 0.14, true); tone(880, 990, 0.26, "triangle", 0.15, 0.22, true); break;
        case "shopBuy": tone(587, 880, 0.09, "triangle", 0.11, 0, true); tone(880, 1175, 0.14, "sine", 0.1, 0.06, true); break;
        case "merge": tone(330, 660, 0.14, "sawtooth", 0.1); tone(660, 1320, 0.22, "triangle", 0.12, 0.08); break;
        case "shrine": duckCombatSfx(480); tone(392, 587, 0.2, "sine", 0.12, 0, true); tone(587, 784, 0.28, "triangle", 0.12, 0.1, true); break;
        case "hurt": if (!throttle("hurt", 120)) return; tone(160 * jp, 52 * jp, 0.16, "sawtooth", 0.2); noise(0.08, 0.12, 520); break;
        case "bossAlert": duckCombatSfx(680); tone(110, 98, 0.3, "sawtooth", 0.16, 0, true); tone(146, 110, 0.35, "sawtooth", 0.18, 0.26, true); tone(220, 82, 0.52, "sawtooth", 0.2, 0.55, true); break;
        case "bossPhase": duckCombatSfx(620); noise(0.32, 0.22, 1100, 0, true); tone(220, 55, 0.35, "sawtooth", 0.18, 0, true); tone(440, 880, 0.26, "triangle", 0.12, 0.15, true); break;
        case "victory": { var notes = [523, 659, 784, 1046]; for (var ni = 0; ni < notes.length; ni += 1) tone(notes[ni], notes[ni] * 1.02, 0.28, "triangle", 0.14, ni * 0.11, true); break; }
        case "gameOver": tone(330, 260, 0.24, "sawtooth", 0.12, 0, true); tone(246, 185, 0.26, "sawtooth", 0.12, 0.18, true); tone(164, 73, 0.48, "sawtooth", 0.14, 0.36, true); break;
        default: break;
      }
    }

    function setBeatIntensity(mode, immediate) {
      var norm = mode === "boss" ? "boss" : (mode === "battle" || mode === "wave" ? "battle" : "idle");
      // Hysteresis debounce when exiting combat in live audio so rooms don't ping-pong
      if (norm === "idle" && beatIntensity !== "idle" && ctx && !immediate) {
        if (enterCombatHysteresisTimer) { clearTimeout(enterCombatHysteresisTimer); enterCombatHysteresisTimer = null; }
        if (!idleHysteresisTimer && typeof setTimeout === "function") {
          idleHysteresisTimer = setTimeout(function () {
            idleHysteresisTimer = null;
            if (beatIntensity !== "idle") { beatIntensity = "idle"; syncTensionLayer(); }
          }, 2200);
        }
        return beatIntensity;
      }
      if (idleHysteresisTimer) { clearTimeout(idleHysteresisTimer); idleHysteresisTimer = null; }
      if (enterCombatHysteresisTimer) { clearTimeout(enterCombatHysteresisTimer); enterCombatHysteresisTimer = null; }
      if (cueDuckTimer) { clearTimeout(cueDuckTimer); cueDuckTimer = null; }
      if (combatDuckTimer) { clearTimeout(combatDuckTimer); combatDuckTimer = null; }
      cueDuckFactor = 1.0;
      combatDuckFactor = 1.0;
      if (norm === beatIntensity) return beatIntensity;
      beatIntensity = norm;
      syncTensionLayer();
      return beatIntensity;
    }

    function setMuted(val) {
      muted = Boolean(val);
      if (muted) {
        applyBgmGain(0.24);
        stopMotifScheduler();
        stopActiveSourceSoon(0.32);
      } else {
        applyBgmGain(0.40);
        if (desiredTrack && musicEnabled && musicLevel !== "off") {
          startTrackPlayback(desiredTrack);
        }
        syncMotifScheduler();
      }
      syncTensionLayer();
      return muted;
    }

    function setMusicEnabled(val) {
      musicEnabled = Boolean(val);
      if (!musicEnabled) {
        applyBgmGain(0.32);
        stopMotifScheduler();
        stopActiveSourceSoon(0.42);
      } else {
        if (musicLevel === "off") musicLevel = "normal";
        applyBgmGain(0.40);
        if (desiredTrack && ctx && !muted) {
          startTrackPlayback(desiredTrack);
        }
        syncMotifScheduler();
      }
      return musicEnabled;
    }

    function setVolume(v) {
      volume = Math.max(0, Math.min(1, Number(v) || 0));
      if (masterGain && ctx) {
        masterGain.gain.setValueAtTime(volume, ctx.currentTime);
      }
      return volume;
    }

    function destroy() {
      trackGen += 1;
      stopActiveSourceSoon(0.05);
      stopHeartbeat();
      stopMotifScheduler();
      if (idleHysteresisTimer) { clearTimeout(idleHysteresisTimer); idleHysteresisTimer = null; }
      if (enterCombatHysteresisTimer) { clearTimeout(enterCombatHysteresisTimer); enterCombatHysteresisTimer = null; }
      if (cueDuckTimer) { clearTimeout(cueDuckTimer); cueDuckTimer = null; }
      if (combatDuckTimer) { clearTimeout(combatDuckTimer); combatDuckTimer = null; }
      cueDuckFactor = 1.0;
      combatDuckFactor = 1.0;
      try { if (tensionOscA) tensionOscA.stop(); } catch (e) {}
      try { if (tensionOscB) tensionOscB.stop(); } catch (e) {}
      tensionOscA = null; tensionOscB = null; tensionFilter = null; tensionGain = null;
      if (fadeOutTimer) {
        clearTimeout(fadeOutTimer);
        fadeOutTimer = null;
      }
      if (stemCtrl) { stemCtrl.destroy(); }
    }

    return {
      unlock: unlock,
      play: play,
      setMuted: setMuted,
      setMusicEnabled: setMusicEnabled,
      setVolume: setVolume,
      setBeatIntensity: setBeatIntensity,
      setStemMix: setStemMix,
      updateStemIntensity: updateStemIntensity,
      duckForCue: duckForCue,
      duckForPriorityCue: duckForPriorityCue,
      duckCombatSfx: duckCombatSfx,
      getMixState: function () { return { hasLimiter: Boolean(limiterNode), combatDuckGain: combatDuckFactor, cueDuckFactor: cueDuckFactor }; },
      getStemState: function () { return stemCtrl ? stemCtrl.getState() : null; },
      getBeatIntensity: function () { return beatIntensity; },
      getPlaybackRate: targetPlaybackRate,
      setMusicTrack: setMusicTrack,
      getMusicTrack: function () { return desiredTrack; },
      getActiveTrack: function () { return activeTrack; },
      setMusicTheme: setMusicTheme,
      getMusicTheme: function () { return activeThemeId; },
      setDistrictForFloor: setDistrictForFloor,
      listMusicThemes: function () { return Object.keys(BOSTON_THEMES); },
      getAudioContext: function () { return ctx; },
      setMusicDuck: setMusicDuck,
      isMusicDucked: function () { return musicDucked; },
      setMusicLevel: setMusicLevel,
      getMusicLevel: function () { return musicLevel; },
      cycleMusicLevel: cycleMusicLevel,
      setSfxLevel: setSfxLevel,
      getSfxLevel: function () { return sfxLevel; },
      cycleSfxLevel: cycleSfxLevel,
      isMuted: function () { return muted; },
      isMusicEnabled: function () { return musicEnabled && musicLevel !== "off"; },
      destroy: destroy,
    };
  }

  root.ArenaForgeAudio = {
    createAudioEngine: createAudioEngine,
    MUSIC_TRACKS: MUSIC_TRACKS,
    BOSTON_THEMES: BOSTON_THEMES,
    MUSIC_LEVEL_GAIN: MUSIC_LEVEL_GAIN,
    MUSIC_LEVEL_ORDER: MUSIC_LEVEL_ORDER,
    AUDIO_SNR_SPEC: AUDIO_SNR_SPEC,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
