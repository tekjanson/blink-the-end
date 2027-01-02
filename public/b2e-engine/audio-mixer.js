(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.B2eAudioMixer = api;
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function (root) {
  "use strict";

  // WebView 74 safe: strict ES5 syntax (var/function only).
  // B2E Engine — 4-Bus Audio Mixer (bgm, sfx, voice, ambient)
  // Web Audio API + HTML5 Audio fallback, master limiter/soft-clipper,
  // automatic voice-over BGM ducking, 2.5D stereo panning,
  // per-clip anti-fatigue cooldown throttling, and mobile autoplay unlock.

  var CHANNELS = ["bgm", "sfx", "voice", "ambient"];
  var DEFAULT_CHANNEL_GAINS = { bgm: 0.7, sfx: 0.85, voice: 1.0, ambient: 0.55 };
  var DEFAULT_DUCK_GAIN = 0.32;
  var DEFAULT_DUCK_ATTACK_MS = 80;
  var DEFAULT_DUCK_RELEASE_MS = 380;
  var DEFAULT_PAN_RANGE = 640;
  var DEFAULT_MIN_INTERVAL_MS = 60;

  function clamp(val, lo, hi) {
    var n = Number(val);
    if (!isFinite(n)) return lo;
    if (n < lo) return lo;
    if (n > hi) return hi;
    return n;
  }

  function softClipSample(x, drive) {
    var d = clamp(drive !== undefined ? drive : 1.35, 0.2, 6);
    var v = (Number(x) || 0) * d;
    if (v > 12) return 1;
    if (v < -12) return -1;
    var e2 = Math.exp(2 * v);
    return (e2 - 1) / (e2 + 1);
  }

  function buildSoftClipCurve(samples, drive) {
    var n = Math.max(16, Math.floor(Number(samples) || 256));
    var curve = new Float32Array(n);
    var i, x;
    for (i = 0; i < n; i += 1) {
      x = (i * 2) / (n - 1) - 1;
      curve[i] = softClipSample(x, drive);
    }
    return curve;
  }

  function computePan25d(worldX, listenerX, range) {
    var wx = Number(worldX);
    var lx = Number(listenerX);
    if (!isFinite(wx) || !isFinite(lx)) return 0;
    var r = Number(range);
    if (!isFinite(r) || r <= 0) r = DEFAULT_PAN_RANGE;
    return clamp((wx - lx) / r, -1, 1);
  }

  function isChannel(ch) {
    return ch === "bgm" || ch === "sfx" || ch === "voice" || ch === "ambient";
  }

  function createAudioMixer(opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    var nowFn = typeof o.nowFn === "function" ? o.nowFn : function () { return Date.now(); };
    var AudioContextCtor = o.AudioContextCtor || (root && (root.AudioContext || root.webkitAudioContext)) || null;
    var AudioCtor = o.AudioCtor || (root && root.Audio) || null;
    var softClipDrive = clamp(o.softClipDrive !== undefined ? o.softClipDrive : 1.35, 0.5, 4);
    var defaultPanRange = Number(o.defaultPanRange) > 0 ? Number(o.defaultPanRange) : DEFAULT_PAN_RANGE;
    var defaultMinIntervalMs = Math.max(0, Number(o.defaultMinIntervalMs !== undefined ? o.defaultMinIntervalMs : DEFAULT_MIN_INTERVAL_MS) || 0);
    var listenerX = isFinite(Number(o.listenerX)) ? Number(o.listenerX) : 0;

    var masterGain = clamp(o.masterGain !== undefined ? o.masterGain : 1.0, 0, 1.5);
    var masterMuted = Boolean(o.masterMuted);
    var channels = {};
    var i, chName;
    for (i = 0; i < CHANNELS.length; i += 1) {
      chName = CHANNELS[i];
      var initG = o.channelGains && o.channelGains[chName] !== undefined ? o.channelGains[chName] : DEFAULT_CHANNEL_GAINS[chName];
      channels[chName] = { gain: clamp(initG, 0, 1.5), muted: false };
    }

    var duckDefaultGain = clamp(o.duckGain !== undefined ? o.duckGain : DEFAULT_DUCK_GAIN, 0.05, 1);
    var duckDefaultAttackMs = Math.max(10, Number(o.duckAttackMs !== undefined ? o.duckAttackMs : DEFAULT_DUCK_ATTACK_MS) || DEFAULT_DUCK_ATTACK_MS);
    var duckDefaultReleaseMs = Math.max(20, Number(o.duckReleaseMs !== undefined ? o.duckReleaseMs : DEFAULT_DUCK_RELEASE_MS) || DEFAULT_DUCK_RELEASE_MS);

    var duckState = {
      active: false,
      targetGain: 1.0,
      currentGain: 1.0,
      attackMs: duckDefaultAttackMs,
      releaseMs: duckDefaultReleaseMs,
      activeVoices: 0,
      duckUntilMs: 0,
      timer: null,
    };

    var ctx = o.audioContext || null;
    var backend = ctx ? "webaudio" : (AudioCtor ? "html5" : "headless");
    var unlocked = Boolean(ctx && ctx.state === "running");
    var masterNode = null;
    var limiterNode = null;
    var shaperNode = null;
    var bgmDuckNode = null;
    var channelNodes = {};

    var clips = {};
    var lastPlayedAt = {};
    var activeHandles = [];
    var playedCount = 0;
    var throttledCount = 0;
    var gestureCleanup = null;
    var destroyed = false;

    function buildWebAudioGraph() {
      if (!ctx || typeof ctx.createGain !== "function") return false;
      if (masterNode) return true;
      masterNode = ctx.createGain();
      var dest = ctx.destination || null;
      var tail = masterNode;
      if (typeof ctx.createWaveShaper === "function") {
        shaperNode = ctx.createWaveShaper();
        shaperNode.curve = buildSoftClipCurve(256, softClipDrive);
        shaperNode.oversample = "2x";
        tail.connect(shaperNode);
        tail = shaperNode;
      }
      if (typeof ctx.createDynamicsCompressor === "function") {
        limiterNode = ctx.createDynamicsCompressor();
        try {
          if (limiterNode.threshold) limiterNode.threshold.value = -3;
          if (limiterNode.knee) limiterNode.knee.value = 6;
          if (limiterNode.ratio) limiterNode.ratio.value = 12;
          if (limiterNode.attack) limiterNode.attack.value = 0.003;
          if (limiterNode.release) limiterNode.release.value = 0.12;
        } catch (e) {}
        tail.connect(limiterNode);
        tail = limiterNode;
      }
      if (dest) tail.connect(dest);

      bgmDuckNode = ctx.createGain();
      bgmDuckNode.gain.value = duckState.currentGain;
      bgmDuckNode.connect(masterNode);

      var ci, name, node;
      for (ci = 0; ci < CHANNELS.length; ci += 1) {
        name = CHANNELS[ci];
        node = ctx.createGain();
        channelNodes[name] = node;
        if (name === "bgm") node.connect(bgmDuckNode);
        else node.connect(masterNode);
      }
      backend = "webaudio";
      applyAllGains();
      return true;
    }

    function getEffectiveGain(channel) {
      var ch = isChannel(channel) ? channel : "sfx";
      if (masterMuted || channels[ch].muted) return 0;
      var duckMult = ch === "bgm" ? duckState.currentGain : 1;
      var linear = masterGain * channels[ch].gain * duckMult;
      if (linear <= 0) return 0;
      return clamp(softClipSample(linear, 1.0) / softClipSample(1.0, 1.0), 0, 1);
    }

    function applyAllGains() {
      var ci, name;
      if (masterNode && masterNode.gain) {
        masterNode.gain.value = masterMuted ? 0 : masterGain;
      }
      for (ci = 0; ci < CHANNELS.length; ci += 1) {
        name = CHANNELS[ci];
        if (channelNodes[name] && channelNodes[name].gain) {
          channelNodes[name].gain.value = channels[name].muted ? 0 : channels[name].gain;
        }
      }
      for (ci = 0; ci < activeHandles.length; ci += 1) {
        var h = activeHandles[ci];
        if (h && h.htmlAudio) {
          try { h.htmlAudio.volume = clamp(getEffectiveGain(h.channel) * h.playGain, 0, 1); } catch (e) {}
        }
      }
    }

    function scheduleDuckRamp(target, durationMs) {
      if (ctx && bgmDuckNode && bgmDuckNode.gain) {
        var nowT = Number(ctx.currentTime) || 0;
        var durSec = Math.max(0.01, (Number(durationMs) || 80) / 1000);
        try {
          if (typeof bgmDuckNode.gain.cancelScheduledValues === "function") bgmDuckNode.gain.cancelScheduledValues(nowT);
          if (typeof bgmDuckNode.gain.setValueAtTime === "function") bgmDuckNode.gain.setValueAtTime(duckState.currentGain, nowT);
          if (typeof bgmDuckNode.gain.linearRampToValueAtTime === "function") {
            bgmDuckNode.gain.linearRampToValueAtTime(target, nowT + durSec);
          } else {
            bgmDuckNode.gain.value = target;
          }
        } catch (e) {
          bgmDuckNode.gain.value = target;
        }
      }
    }

    function duckBgm(duckOpts) {
      var d = duckOpts && typeof duckOpts === "object" ? duckOpts : {};
      var target = clamp(d.gain !== undefined ? d.gain : duckDefaultGain, 0.05, 1);
      var attackMs = Math.max(10, Number(d.attackMs !== undefined ? d.attackMs : duckDefaultAttackMs) || duckDefaultAttackMs);
      var releaseMs = Math.max(20, Number(d.releaseMs !== undefined ? d.releaseMs : duckDefaultReleaseMs) || duckDefaultReleaseMs);
      var durationMs = Math.max(0, Number(d.durationMs) || 0);
      var now = typeof d.nowMs === "number" ? d.nowMs : nowFn();

      if (duckState.timer) { clearTimeout(duckState.timer); duckState.timer = null; }
      duckState.active = true;
      duckState.targetGain = Math.min(duckState.targetGain, target);
      duckState.attackMs = attackMs;
      duckState.releaseMs = releaseMs;
      if (durationMs > 0) {
        duckState.duckUntilMs = Math.max(duckState.duckUntilMs, now + durationMs);
        if (d.useTimer !== false && typeof setTimeout === "function") {
          duckState.timer = setTimeout(function () {
            duckState.timer = null;
            if (duckState.activeVoices <= 0) releaseDuck({ releaseMs: releaseMs });
          }, durationMs);
          if (duckState.timer && duckState.timer.unref) duckState.timer.unref();
        }
      }
      scheduleDuckRamp(duckState.targetGain, attackMs);
      applyAllGains();
      return { active: duckState.active, targetGain: duckState.targetGain, currentGain: duckState.currentGain, attackMs: attackMs, releaseMs: releaseMs };
    }

    function releaseDuck(relOpts) {
      var r = relOpts && typeof relOpts === "object" ? relOpts : {};
      var releaseMs = Math.max(20, Number(r.releaseMs !== undefined ? r.releaseMs : duckState.releaseMs) || duckDefaultReleaseMs);
      if (duckState.timer) { clearTimeout(duckState.timer); duckState.timer = null; }
      duckState.active = false;
      duckState.targetGain = 1.0;
      duckState.releaseMs = releaseMs;
      duckState.duckUntilMs = 0;
      scheduleDuckRamp(1.0, releaseMs);
      applyAllGains();
      return { active: false, targetGain: 1.0, currentGain: duckState.currentGain, releaseMs: releaseMs };
    }

    function step(dtSec, nowMs) {
      var dtMs = Math.max(0, (Number(dtSec) || 0) * 1000);
      var now = typeof nowMs === "number" ? nowMs : nowFn();
      if (duckState.active && duckState.duckUntilMs > 0 && now >= duckState.duckUntilMs && duckState.activeVoices <= 0) {
        releaseDuck({ releaseMs: duckState.releaseMs });
      }
      var diff = duckState.targetGain - duckState.currentGain;
      if (Math.abs(diff) > 0.0005 && dtMs > 0) {
        var rampMs = diff < 0 ? duckState.attackMs : duckState.releaseMs;
        var maxDelta = dtMs / Math.max(1, rampMs);
        if (Math.abs(diff) <= maxDelta) duckState.currentGain = duckState.targetGain;
        else duckState.currentGain += (diff < 0 ? -maxDelta : maxDelta);
        if (bgmDuckNode && bgmDuckNode.gain) bgmDuckNode.gain.value = duckState.currentGain;
        applyAllGains();
      }
      return duckState.currentGain;
    }

    function unlock() {
      if (destroyed) return Promise.resolve({ ok: false, backend: backend, unlocked: false, reason: "destroyed" });
      if (!ctx && AudioContextCtor) {
        try { ctx = new AudioContextCtor(); } catch (e) { ctx = null; }
      }
      if (ctx) {
        buildWebAudioGraph();
        var done = function () {
          try {
            if (typeof ctx.createBuffer === "function" && typeof ctx.createBufferSource === "function") {
              var b = ctx.createBuffer(1, 1, 22050);
              var s = ctx.createBufferSource();
              s.buffer = b;
              if (ctx.destination) s.connect(ctx.destination);
              s.start(0);
            }
          } catch (e2) {}
          unlocked = true;
          return { ok: true, backend: backend, unlocked: true, state: ctx.state || "running" };
        };
        if (ctx.state === "suspended" && typeof ctx.resume === "function") {
          return Promise.resolve(ctx.resume()).then(done).catch(function () {
            unlocked = false;
            return { ok: false, backend: backend, unlocked: false, state: ctx.state || "suspended" };
          });
        }
        return Promise.resolve(done());
      }
      unlocked = true;
      return Promise.resolve({ ok: true, backend: backend, unlocked: true, state: "running" });
    }

    function attachGestureUnlock(target) {
      if (gestureCleanup) { gestureCleanup(); gestureCleanup = null; }
      var tgt = target || root;
      if (!tgt || typeof tgt.addEventListener !== "function") return function () {};
      var onGesture = function () {
        unlock().then(function (res) { if (res && res.unlocked && gestureCleanup) { gestureCleanup(); gestureCleanup = null; } });
      };
      tgt.addEventListener("pointerdown", onGesture);
      tgt.addEventListener("touchstart", onGesture);
      tgt.addEventListener("keydown", onGesture);
      gestureCleanup = function () {
        if (typeof tgt.removeEventListener === "function") {
          tgt.removeEventListener("pointerdown", onGesture);
          tgt.removeEventListener("touchstart", onGesture);
          tgt.removeEventListener("keydown", onGesture);
        }
      };
      return gestureCleanup;
    }

    function registerClip(id, def) {
      var cid = String(id || "");
      if (!cid) return null;
      var d = def && typeof def === "object" ? def : { url: String(def || "") };
      clips[cid] = {
        id: cid,
        url: d.url ? String(d.url) : "",
        buffer: d.buffer || null,
        channel: isChannel(d.channel) ? d.channel : "sfx",
        gain: clamp(d.gain !== undefined ? d.gain : 1.0, 0, 2),
        minIntervalMs: d.minIntervalMs !== undefined ? Math.max(0, Number(d.minIntervalMs) || 0) : defaultMinIntervalMs,
        loop: Boolean(d.loop),
        durationMs: Math.max(0, Number(d.durationMs) || 0),
      };
      return clips[cid];
    }

    function unregisterClip(id) {
      delete clips[String(id || "")];
      delete lastPlayedAt[String(id || "")];
    }

    function removeHandle(h) {
      var idx = activeHandles.indexOf(h);
      if (idx >= 0) activeHandles.splice(idx, 1);
    }

    function finishVoice(h) {
      if (h.voiceReleased) return;
      h.voiceReleased = true;
      if (h.channel === "voice") {
        duckState.activeVoices = Math.max(0, duckState.activeVoices - 1);
        if (duckState.activeVoices === 0) releaseDuck({ releaseMs: duckState.releaseMs });
      }
    }

    function play(clipIdOrDef, playOpts) {
      if (destroyed) return { played: false, throttled: false, reason: "destroyed" };
      var po = playOpts && typeof playOpts === "object" ? playOpts : {};
      var def = typeof clipIdOrDef === "string"
        ? (clips[clipIdOrDef] || { id: clipIdOrDef, url: "", buffer: null, channel: "sfx", gain: 1, minIntervalMs: defaultMinIntervalMs, loop: false, durationMs: 0 })
        : (clipIdOrDef && typeof clipIdOrDef === "object" ? clipIdOrDef : { id: "anon", channel: "sfx", gain: 1 });

      var cid = String(def.id || po.id || "clip");
      var channel = isChannel(po.channel) ? po.channel : (isChannel(def.channel) ? def.channel : "sfx");
      var minInt = po.minIntervalMs !== undefined ? Math.max(0, Number(po.minIntervalMs) || 0)
        : (def.minIntervalMs !== undefined ? Math.max(0, Number(def.minIntervalMs) || 0) : defaultMinIntervalMs);
      var now = typeof po.nowMs === "number" ? po.nowMs : nowFn();

      if (!po.force && minInt > 0 && lastPlayedAt[cid] !== undefined) {
        var elapsed = now - lastPlayedAt[cid];
        if (elapsed >= 0 && elapsed < minInt) {
          throttledCount += 1;
          return { played: false, throttled: true, reason: "cooldown", id: cid, remainingMs: minInt - elapsed };
        }
      }
      lastPlayedAt[cid] = now;
      playedCount += 1;

      var pan = po.pan !== undefined
        ? clamp(po.pan, -1, 1)
        : (po.worldX !== undefined ? computePan25d(po.worldX, po.listenerX !== undefined ? po.listenerX : listenerX, po.panRange !== undefined ? po.panRange : defaultPanRange) : 0);
      var playGain = clamp(po.gain !== undefined ? po.gain : (def.gain !== undefined ? def.gain : 1), 0, 2);
      var loop = po.loop !== undefined ? Boolean(po.loop) : Boolean(def.loop);
      var durationMs = Math.max(0, Number(po.durationMs !== undefined ? po.durationMs : def.durationMs) || 0);
      var duckedBgm = false;

      var handle = { id: cid, channel: channel, playGain: playGain, pan: pan, stopped: false, voiceReleased: false, htmlAudio: null, sourceNode: null };
      if (channel === "voice" && po.duckBgm !== false) {
        duckState.activeVoices += 1;
        duckBgm({ gain: po.duckGain, attackMs: po.duckAttackMs, releaseMs: po.duckReleaseMs, durationMs: durationMs, nowMs: now, useTimer: po.useTimer });
        duckedBgm = true;
      }

      var effGain = getEffectiveGain(channel);
      var activeBackend = "headless";

      if (ctx && buildWebAudioGraph() && (po.buffer || def.buffer) && typeof ctx.createBufferSource === "function") {
        activeBackend = "webaudio";
        var src = ctx.createBufferSource();
        src.buffer = po.buffer || def.buffer;
        src.loop = loop;
        var gNode = ctx.createGain();
        gNode.gain.value = playGain;
        var bus = channelNodes[channel] || masterNode;
        if (typeof ctx.createStereoPanner === "function") {
          var panner = ctx.createStereoPanner();
          panner.pan.value = pan;
          src.connect(panner);
          panner.connect(gNode);
        } else {
          src.connect(gNode);
        }
        gNode.connect(bus);
        src.onended = function () {
          handle.stopped = true;
          removeHandle(handle);
          finishVoice(handle);
        };
        handle.sourceNode = src;
        try { src.start(0); } catch (e) {}
      } else if (AudioCtor && (po.url || def.url)) {
        activeBackend = "html5";
        try {
          var aud = new AudioCtor(po.url || def.url);
          aud.loop = loop;
          aud.volume = clamp(effGain * playGain, 0, 1);
          aud.onended = function () {
            handle.stopped = true;
            removeHandle(handle);
            finishVoice(handle);
          };
          handle.htmlAudio = aud;
          if (typeof aud.play === "function") {
            var p = aud.play();
            if (p && typeof p.catch === "function") p.catch(function () {});
          }
        } catch (e2) {}
      }

      handle.stop = function () {
        if (handle.stopped) return;
        handle.stopped = true;
        if (handle.sourceNode) { try { handle.sourceNode.stop(); } catch (e3) {} }
        if (handle.htmlAudio) { try { handle.htmlAudio.pause(); handle.htmlAudio.currentTime = 0; } catch (e4) {} }
        removeHandle(handle);
        finishVoice(handle);
      };
      activeHandles.push(handle);

      return {
        played: true,
        throttled: false,
        id: cid,
        channel: channel,
        pan: pan,
        effectiveGain: effGain,
        backend: activeBackend,
        duckedBgm: duckedBgm,
        stop: handle.stop,
      };
    }

    function stopChannel(channel) {
      var list = activeHandles.slice();
      var ci;
      for (ci = 0; ci < list.length; ci += 1) {
        if (list[ci].channel === channel) list[ci].stop();
      }
    }

    function stopAll() {
      var list = activeHandles.slice();
      var ci;
      for (ci = 0; ci < list.length; ci += 1) list[ci].stop();
    }

    function getState() {
      var chSnap = {};
      var ci, name;
      for (ci = 0; ci < CHANNELS.length; ci += 1) {
        name = CHANNELS[ci];
        chSnap[name] = { gain: channels[name].gain, muted: channels[name].muted, effectiveGain: getEffectiveGain(name) };
      }
      return {
        backend: backend,
        unlocked: unlocked,
        masterGain: masterGain,
        masterMuted: masterMuted,
        channels: chSnap,
        ducking: {
          active: duckState.active,
          targetGain: duckState.targetGain,
          currentGain: duckState.currentGain,
          activeVoices: duckState.activeVoices,
        },
        listenerX: listenerX,
        activeCount: activeHandles.length,
        playedCount: playedCount,
        throttledCount: throttledCount,
        destroyed: destroyed,
      };
    }

    function destroy() {
      stopAll();
      if (duckState.timer) { clearTimeout(duckState.timer); duckState.timer = null; }
      if (gestureCleanup) { gestureCleanup(); gestureCleanup = null; }
      destroyed = true;
    }

    if (ctx) buildWebAudioGraph();

    return {
      unlock: unlock,
      attachGestureUnlock: attachGestureUnlock,
      registerClip: registerClip,
      unregisterClip: unregisterClip,
      setChannelGain: function (ch, g) { if (!isChannel(ch)) return 0; channels[ch].gain = clamp(g, 0, 1.5); applyAllGains(); return channels[ch].gain; },
      getChannelGain: function (ch) { return isChannel(ch) ? channels[ch].gain : 0; },
      setChannelMute: function (ch, m) { if (!isChannel(ch)) return false; channels[ch].muted = Boolean(m); applyAllGains(); return channels[ch].muted; },
      isChannelMuted: function (ch) { return isChannel(ch) ? channels[ch].muted : false; },
      setMasterGain: function (g) { masterGain = clamp(g, 0, 1.5); applyAllGains(); return masterGain; },
      getMasterGain: function () { return masterGain; },
      setMasterMute: function (m) { masterMuted = Boolean(m); applyAllGains(); return masterMuted; },
      isMasterMuted: function () { return masterMuted; },
      getEffectiveGain: getEffectiveGain,
      setListenerX: function (x) { if (isFinite(Number(x))) listenerX = Number(x); return listenerX; },
      getListenerX: function () { return listenerX; },
      duckBgm: duckBgm,
      releaseDuck: releaseDuck,
      step: step,
      play: play,
      stopChannel: stopChannel,
      stopAll: stopAll,
      getState: getState,
      destroy: destroy,
    };
  }

  return {
    CHANNELS: CHANNELS,
    DEFAULT_CHANNEL_GAINS: DEFAULT_CHANNEL_GAINS,
    DEFAULT_DUCK_GAIN: DEFAULT_DUCK_GAIN,
    DEFAULT_PAN_RANGE: DEFAULT_PAN_RANGE,
    DEFAULT_MIN_INTERVAL_MS: DEFAULT_MIN_INTERVAL_MS,
    softClipSample: softClipSample,
    buildSoftClipCurve: buildSoftClipCurve,
    computePan25d: computePan25d,
    createAudioMixer: createAudioMixer,
  };
});
