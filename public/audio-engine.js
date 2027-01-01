(function (root) {
  "use strict";

  var MUSIC_TRACKS = {
    adventure: "./assets/music/bgm-adventure.mp3",
    mystery: "./assets/music/bgm-mystery.mp3",
    boss: "./assets/music/bgm-boss.mp3",
    victory: "./assets/music/bgm-victory.mp3",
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
    var masterGain = null;
    var bgmGain = null;
    var muted = false;
    var musicEnabled = true;
    var volume = 0.45;
    var beatIntensity = "idle";
    var sharedNoiseBuf = null;
    var lastPlayed = new Map();

    // Seamless Web Audio BGM state
    var musicLevel = readSavedMusicLevel();
    var musicDucked = false;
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
    // Row 40: dynamic combat playbackRate + subtle eerie tension drone & heartbeat pulse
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

    function targetPlaybackRate() {
      if (beatIntensity === "battle") return 1.07;
      if (beatIntensity === "boss") return 1.05;
      return 1.0;
    }

    function applyPlaybackRate(rampSec) {
      if (!activeSource || !activeSource.playbackRate || !ctx) return;
      var rate = targetPlaybackRate();
      var now = ctx.currentTime;
      try {
        activeSource.playbackRate.cancelScheduledValues(now);
        activeSource.playbackRate.setValueAtTime(activeSource.playbackRate.value, now);
        activeSource.playbackRate.linearRampToValueAtTime(rate, now + (typeof rampSec === "number" ? rampSec : 1.8));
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

    function playHeartbeatThump() {
      if (muted || !musicEnabled || musicLevel === "off" || beatIntensity === "idle") return;
      if (!ctx || ctx.state !== "running") return;
      var lvl = typeof MUSIC_LEVEL_GAIN[musicLevel] === "number" ? MUSIC_LEVEL_GAIN[musicLevel] : 0.30;
      var peak = lvl * (beatIntensity === "boss" ? 0.30 : 0.22) * (musicDucked ? 0.45 : 1.0);
      if (peak <= 0.002) return;
      var beat = function (delay, f0, f1, dur, amp) {
        var t0 = ctx.currentTime + delay;
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f0, t0);
        osc.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(amp, t0 + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.03);
      };
      beat(0, 62, 36, 0.14, peak);
      beat(0.18, 54, 34, 0.12, peak * 0.65);
    }

    function syncTensionLayer() {
      applyPlaybackRate(0.85);
      var wantCombat = !muted && musicEnabled && musicLevel !== "off" && (beatIntensity === "battle" || beatIntensity === "boss");
      if (!ctx || !wantCombat) {
        stopHeartbeat();
        if (tensionGain && ctx) {
          try { tensionGain.gain.cancelScheduledValues(ctx.currentTime); tensionGain.gain.setValueAtTime(tensionGain.gain.value, ctx.currentTime); tensionGain.gain.linearRampToValueAtTime(0.0, ctx.currentTime + 0.9); } catch (e) { tensionGain.gain.value = 0; }
        }
        return;
      }
      if (!tensionGain) {
        tensionFilter = ctx.createBiquadFilter(); tensionFilter.type = "lowpass"; tensionFilter.frequency.value = 175;
        tensionGain = ctx.createGain(); tensionGain.gain.value = 0.0001;
        tensionFilter.connect(tensionGain); tensionGain.connect(ctx.destination);
        tensionOscA = ctx.createOscillator(); tensionOscA.type = "sine"; tensionOscA.frequency.value = 55;
        tensionOscB = ctx.createOscillator(); tensionOscB.type = "triangle"; tensionOscB.frequency.value = 58.27;
        tensionOscA.connect(tensionFilter); tensionOscB.connect(tensionFilter);
        tensionOscA.start(); tensionOscB.start();
      }
      var target = targetBgmGain() * (beatIntensity === "boss" ? 0.30 : 0.24);
      try { tensionGain.gain.cancelScheduledValues(ctx.currentTime); tensionGain.gain.setValueAtTime(tensionGain.gain.value, ctx.currentTime); tensionGain.gain.linearRampToValueAtTime(target, ctx.currentTime + 0.6); } catch (e) { tensionGain.gain.value = target; }
      stopHeartbeat();
      heartbeatTimer = setInterval(playHeartbeatThump, beatIntensity === "boss" ? 938 : 1034);
    }

    function targetBgmGain() {
      if (muted || !musicEnabled || musicLevel === "off") return 0.0;
      var base = typeof MUSIC_LEVEL_GAIN[musicLevel] === "number" ? MUSIC_LEVEL_GAIN[musicLevel] : 0.24;
      return base * (musicDucked ? 0.38 : 1.0);
    }

    function applyBgmGain(rampSec) {
      if (!bgmGain || !ctx) return;
      var target = targetBgmGain();
      var now = ctx.currentTime;
      try {
        bgmGain.gain.cancelScheduledValues(now);
        bgmGain.gain.setValueAtTime(bgmGain.gain.value, now);
        bgmGain.gain.linearRampToValueAtTime(target, now + (typeof rampSec === "number" ? rampSec : 0.28));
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
        masterGain = ctx.createGain();
        masterGain.gain.value = volume;
        masterGain.connect(ctx.destination);
        bgmGain = ctx.createGain();
        bgmGain.gain.value = targetBgmGain();
        bgmGain.connect(ctx.destination);
        var len = Math.max(4096, Math.floor(ctx.sampleRate * 0.5));
        sharedNoiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        var ch = sharedNoiseBuf.getChannelData(0);
        for (var i = 0; i < len; i += 1) ch[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === "suspended") {
        try {
          var pr = ctx.resume();
          if (pr && typeof pr.then === "function") {
            pr.then(function () {
              applyBgmGain(0.35);
              if (desiredTrack && activeTrack !== desiredTrack && musicEnabled && musicLevel !== "off" && !muted) {
                startTrackPlayback(desiredTrack);
              }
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
      var dur = typeof fadeSec === "number" ? fadeSec : 0.65;
      var now = ctx.currentTime;
      activeSource = null;
      activeFadeGain = null;
      activeTrack = null;
      try {
        oldGain.gain.cancelScheduledValues(now);
        oldGain.gain.setValueAtTime(oldGain.gain.value, now);
        oldGain.gain.linearRampToValueAtTime(0.0, now + dur);
        oldSrc.stop(now + dur + 0.04);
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
      }, Math.ceil((dur + 0.12) * 1000));
    }

    function beginSourceFromBuffer(trackKey, audioBuffer, myGen) {
      if (myGen !== trackGen || desiredTrack !== trackKey) return;
      if (muted || !musicEnabled || musicLevel === "off") return;
      var c = ensureContext();
      if (!c || !bgmGain) return;
      var fadeSec = 2.0;
      var now = c.currentTime;

      // Row 63: 2.0s equal-power (cos/sin) crossfade so volume never dips or jumps
      if (activeSource && activeFadeGain) {
        var prevSrc = activeSource;
        var prevGain = activeFadeGain;
        try {
          prevGain.gain.cancelScheduledValues(now);
          var startVal = Math.max(0.0001, prevGain.gain.value || 1.0);
          var outCurve = new Float32Array(EQ_FADE_OUT_CURVE.length);
          for (var oi = 0; oi < outCurve.length; oi += 1) outCurve[oi] = EQ_FADE_OUT_CURVE[oi] * startVal;
          prevGain.gain.setValueCurveAtTime(outCurve, now, fadeSec);
          prevSrc.stop(now + fadeSec + 0.08);
        } catch (e) {
          try {
            prevGain.gain.setValueAtTime(prevGain.gain.value, now);
            prevGain.gain.linearRampToValueAtTime(0.0, now + fadeSec);
            prevSrc.stop(now + fadeSec + 0.06);
          } catch (e2) { try { prevSrc.stop(); } catch (e3) {} }
        }
        setTimeout(function () {
          try { prevSrc.disconnect(); } catch (e) {}
          try { prevGain.disconnect(); } catch (e) {}
        }, Math.ceil((fadeSec + 0.16) * 1000));
      }

      var src = c.createBufferSource();
      src.buffer = audioBuffer;
      src.loop = true;
      if (src.playbackRate) src.playbackRate.value = targetPlaybackRate();
      var fg = c.createGain();
      try {
        fg.gain.setValueAtTime(0.0001, now);
        fg.gain.setValueCurveAtTime(EQ_FADE_IN_CURVE, now, fadeSec);
      } catch (e) {
        fg.gain.setValueAtTime(0.0001, now);
        fg.gain.linearRampToValueAtTime(1.0, now + fadeSec);
      }
      src.connect(fg);
      fg.connect(bgmGain);
      try {
        src.start(now);
      } catch (e) {
        return;
      }
      activeSource = src;
      activeFadeGain = fg;
      activeTrack = trackKey;
      applyBgmGain(0.45);
      syncTensionLayer();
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
        applyBgmGain(0.3);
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

    function setMusicTrack(trackKey) {
      var nextKey = trackKey && MUSIC_TRACKS[trackKey] ? trackKey : null;
      desiredTrack = nextKey;
      if (!nextKey) {
        trackGen += 1;
        stopActiveSourceSoon(0.38);
        return null;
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
      applyBgmGain(0.35);
      return musicDucked;
    }

    function setMusicLevel(level) {
      if (level !== "normal" && level !== "soft" && level !== "off") return musicLevel;
      musicLevel = level;
      saveMusicLevel(musicLevel);
      musicEnabled = musicLevel !== "off";
      if (musicLevel === "off") {
        applyBgmGain(0.28);
        stopActiveSourceSoon(0.32);
        syncTensionLayer();
      } else {
        applyBgmGain(0.28);
        if (desiredTrack && ctx && !muted) {
          startTrackPlayback(desiredTrack);
        }
        syncTensionLayer();
      }
      return musicLevel;
    }

    function cycleMusicLevel() {
      var idx = MUSIC_LEVEL_ORDER.indexOf(musicLevel);
      var next = MUSIC_LEVEL_ORDER[(idx + 1) % MUSIC_LEVEL_ORDER.length];
      return setMusicLevel(next);
    }

    function unlock() {
      var c = ensureContext();
      if (c && desiredTrack && activeTrack !== desiredTrack && !muted && musicEnabled && musicLevel !== "off") {
        startTrackPlayback(desiredTrack);
      }
      if (c) scheduleLazyPreload();
      applyBgmGain(0.35);
    }

    function throttle(name, minMs) {
      var now = performance.now ? performance.now() : Date.now();
      var prev = lastPlayed.get(name) || 0;
      if (now - prev < minMs) return false;
      lastPlayed.set(name, now);
      return true;
    }

    function tone(freqStart, freqEnd, duration, type, gainPeak, delay) {
      var c = ensureContext();
      if (!c || !masterGain) return;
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
      g.connect(masterGain);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    }

    function noise(duration, gainPeak, filterFreq, delay) {
      var c = ensureContext();
      if (!c || !masterGain || !sharedNoiseBuf) return;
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
      g.connect(masterGain);
      var maxOffset = Math.max(0, sharedNoiseBuf.duration - duration - 0.02);
      src.start(t0, Math.random() * maxOffset, duration + 0.02);
    }

    function play(name, opts) {
      if (muted) return;
      var pitch = (opts && opts.pitch) || 1;
      switch (name) {
        case "shoot": if (!throttle("shoot", 42)) return; tone(520 * pitch, 190 * pitch, 0.06, "square", 0.065); break;
        case "shotgun": if (!throttle("shotgun", 85)) return; noise(0.12, 0.16, 1600); tone(180, 65, 0.11, "sawtooth", 0.11); break;
        case "railgun": if (!throttle("railgun", 80)) return; tone(1100, 140, 0.22, "sawtooth", 0.12); tone(660, 110, 0.18, "triangle", 0.08); break;
        case "bonk": if (!throttle("bonk", 55)) return; tone(210 * pitch, 58, 0.16, "triangle", 0.22); noise(0.07, 0.11, 900); break;
        case "wallSlam": if (!throttle("wallSlam", 55)) return; tone(135, 38, 0.2, "sawtooth", 0.24); noise(0.11, 0.16, 700); break;
        case "zap": if (!throttle("zap", 60)) return; tone(980, 320, 0.09, "sawtooth", 0.07); tone(1420, 560, 0.06, "square", 0.04, 0.02); break;
        case "explosion": if (!throttle("explosion", 70)) return; noise(0.28, 0.22, 620); tone(120, 34, 0.26, "sine", 0.22); break;
        case "ricochet": if (!throttle("ricochet", 45)) return; tone(760 * pitch, 1480 * pitch, 0.055, "triangle", 0.055); break;
        case "dash": if (!throttle("dash", 90)) return; noise(0.14, 0.1, 2400); tone(260, 620, 0.11, "triangle", 0.09); break;
        case "hit": if (!throttle("hit", 32)) return; tone(290 * pitch, 120, 0.045, "triangle", 0.045); break;
        case "crit": if (!throttle("crit", 45)) return; tone(880 * pitch, 1320 * pitch, 0.075, "triangle", 0.09); break;
        case "xp": if (!throttle("xp", 35)) return; tone(520 * Math.min(2.1, pitch), 760 * Math.min(2.2, pitch), 0.065, "sine", 0.06); break;
        case "scrap": if (!throttle("scrap", 45)) return; tone(740, 1080, 0.07, "square", 0.045); break;
        case "levelUp": tone(440, 440, 0.12, "triangle", 0.12, 0); tone(554, 554, 0.12, "triangle", 0.12, 0.07); tone(659, 659, 0.14, "triangle", 0.13, 0.14); tone(880, 990, 0.26, "triangle", 0.15, 0.22); break;
        case "shopBuy": tone(587, 880, 0.09, "triangle", 0.11); tone(880, 1175, 0.14, "sine", 0.1, 0.06); break;
        case "merge": tone(330, 660, 0.14, "sawtooth", 0.1); tone(660, 1320, 0.22, "triangle", 0.12, 0.08); break;
        case "shrine": tone(392, 587, 0.2, "sine", 0.12); tone(587, 784, 0.28, "triangle", 0.12, 0.1); break;
        case "hurt": if (!throttle("hurt", 120)) return; tone(160, 52, 0.16, "sawtooth", 0.2); noise(0.08, 0.12, 520); break;
        case "bossAlert": tone(110, 98, 0.3, "sawtooth", 0.16, 0); tone(146, 110, 0.35, "sawtooth", 0.18, 0.26); tone(220, 82, 0.52, "sawtooth", 0.2, 0.55); break;
        case "bossPhase": noise(0.32, 0.22, 1100); tone(220, 55, 0.35, "sawtooth", 0.18); tone(440, 880, 0.26, "triangle", 0.12, 0.15); break;
        case "victory": { var notes = [523, 659, 784, 1046]; for (var ni = 0; ni < notes.length; ni += 1) tone(notes[ni], notes[ni] * 1.02, 0.28, "triangle", 0.14, ni * 0.11); break; }
        case "gameOver": tone(330, 260, 0.24, "sawtooth", 0.12, 0); tone(246, 185, 0.26, "sawtooth", 0.12, 0.18); tone(164, 73, 0.48, "sawtooth", 0.14, 0.36); break;
        default: break;
      }
    }

    function setBeatIntensity(mode, immediate) {
      var norm = mode === "boss" ? "boss" : (mode === "battle" || mode === "wave" ? "battle" : "idle");
      if (norm === "idle" && beatIntensity !== "idle" && ctx && !immediate) {
        if (!idleHysteresisTimer && typeof setTimeout === "function") {
          idleHysteresisTimer = setTimeout(function () {
            idleHysteresisTimer = null;
            if (beatIntensity !== "idle") { beatIntensity = "idle"; syncTensionLayer(); }
          }, 1500);
        }
        return beatIntensity;
      }
      if (idleHysteresisTimer) { clearTimeout(idleHysteresisTimer); idleHysteresisTimer = null; }
      if (norm === beatIntensity) return beatIntensity;
      beatIntensity = norm;
      syncTensionLayer();
      return beatIntensity;
    }

    function setMuted(val) {
      muted = Boolean(val);
      if (muted) {
        applyBgmGain(0.18);
        stopActiveSourceSoon(0.2);
      } else {
        applyBgmGain(0.3);
        if (desiredTrack && musicEnabled && musicLevel !== "off") {
          startTrackPlayback(desiredTrack);
        }
      }
      syncTensionLayer();
      return muted;
    }

    function setMusicEnabled(val) {
      musicEnabled = Boolean(val);
      if (!musicEnabled) {
        applyBgmGain(0.25);
        stopActiveSourceSoon(0.3);
      } else {
        if (musicLevel === "off") musicLevel = "normal";
        applyBgmGain(0.3);
        if (desiredTrack && ctx && !muted) {
          startTrackPlayback(desiredTrack);
        }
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
      try { if (tensionOscA) tensionOscA.stop(); } catch (e) {}
      try { if (tensionOscB) tensionOscB.stop(); } catch (e) {}
      tensionOscA = null; tensionOscB = null; tensionFilter = null; tensionGain = null;
      if (fadeOutTimer) {
        clearTimeout(fadeOutTimer);
        fadeOutTimer = null;
      }
    }

    return {
      unlock: unlock,
      play: play,
      setMuted: setMuted,
      setMusicEnabled: setMusicEnabled,
      setVolume: setVolume,
      setBeatIntensity: setBeatIntensity,
      getBeatIntensity: function () { return beatIntensity; },
      getPlaybackRate: targetPlaybackRate,
      setMusicTrack: setMusicTrack,
      getMusicTrack: function () { return desiredTrack; },
      getActiveTrack: function () { return activeTrack; },
      getAudioContext: function () { return ctx; },
      setMusicDuck: setMusicDuck,
      isMusicDucked: function () { return musicDucked; },
      setMusicLevel: setMusicLevel,
      getMusicLevel: function () { return musicLevel; },
      cycleMusicLevel: cycleMusicLevel,
      isMuted: function () { return muted; },
      isMusicEnabled: function () { return musicEnabled && musicLevel !== "off"; },
      destroy: destroy,
    };
  }

  root.ArenaForgeAudio = {
    createAudioEngine: createAudioEngine,
    MUSIC_TRACKS: MUSIC_TRACKS,
    MUSIC_LEVEL_GAIN: MUSIC_LEVEL_GAIN,
    MUSIC_LEVEL_ORDER: MUSIC_LEVEL_ORDER,
    AUDIO_SNR_SPEC: AUDIO_SNR_SPEC,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
