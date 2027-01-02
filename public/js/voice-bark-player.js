(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // Lazy-loading expressive AI voice-bark player for The End of Us world objects.
  // Ducks BGM via A.audio.setMusicDuck() while speaking to preserve 17-18.5 dB speech SNR.
  // WebView 74 clean: no optional chaining or nullish coalescing syntax.
  root.BlinkClient.attachVoiceBarkPlayer = function attachVoiceBarkPlayer(A) {
    const BASE_URL = "./assets/voice/barks";
    let manifest = null;
    let manifestRequested = false;
    const bufferCache = {};
    const htmlAudioCache = {};
    let activeSrc = null;
    let activeHtmlAudio = null;
    let activeDuckTimer = null;
    let playGen = 0;
    const voiceHistory = [];
    let lastVoiceLog = null;

    function recordVoiceEvent(entry) {
      const musicLv = (A.audio && A.audio.getMusicLevel) ? A.audio.getMusicLevel() : "unknown";
      const rec = {
        at: Date.now(),
        clipId: entry.clipId || "",
        speaker: entry.speaker || "",
        trigger: entry.trigger || "bark",
        muted: Boolean(A.audio && A.audio.isMuted && A.audio.isMuted()),
        voicePref: String(A.voicePref || "off"),
        musicLevel: musicLv,
        played: Boolean(entry.played),
      };
      lastVoiceLog = rec;
      voiceHistory.push(rec);
      if (voiceHistory.length > 32) voiceHistory.shift();
      return rec;
    }

    function loadManifest() {
      if (manifestRequested || typeof fetch !== "function") return;
      manifestRequested = true;
      fetch(BASE_URL + "/manifest.json")
        .then(function (res) { return res && res.ok ? res.json() : null; })
        .then(function (data) { if (data && data.clips) manifest = data; })
        .catch(function () {});
    }

    function stopCurrent() {
      playGen += 1;
      if (activeDuckTimer) { clearTimeout(activeDuckTimer); activeDuckTimer = null; }
      if (activeSrc) {
        try { activeSrc.stop(); } catch (e) {}
        try { activeSrc.disconnect(); } catch (e) {}
        activeSrc = null;
      }
      if (activeHtmlAudio) {
        try { activeHtmlAudio.pause(); activeHtmlAudio.currentTime = 0; } catch (e) {}
        activeHtmlAudio = null;
      }
      if (A.audio && A.audio.setMusicDuck && !A.voiceMicActive) {
        A.audio.setMusicDuck(false);
      }
    }

    function releaseDuckSoon(delayMs, gen) {
      if (activeDuckTimer) clearTimeout(activeDuckTimer);
      activeDuckTimer = setTimeout(function () {
        if (gen !== playGen) return;
        activeDuckTimer = null;
        if (A.audio && A.audio.setMusicDuck && !A.voiceMicActive) {
          A.audio.setMusicDuck(false);
        }
      }, Math.max(200, delayMs || 4000));
    }

    function playClipUrl(clipKey, url, durSec) {
      stopCurrent();
      const myGen = playGen;
      if (A.audio && A.audio.isMuted && A.audio.isMuted()) return 0;
      if (A.audio && A.audio.setMusicDuck) A.audio.setMusicDuck(true);

      const ctx = A.audio && A.audio.getAudioContext ? A.audio.getAudioContext() : null;
      if (ctx && typeof fetch === "function") {
        const playBuf = function (buf) {
          if (myGen !== playGen) return;
          try {
            const src = ctx.createBufferSource();
            src.buffer = buf;
            // Row 88: Gentle warm lowpass + softer fade-in so opt-in voices never sound harsh or jarring
            const filter = ctx.createBiquadFilter ? ctx.createBiquadFilter() : null;
            const g = ctx.createGain();
            if (g.gain && g.gain.setValueAtTime && g.gain.linearRampToValueAtTime) {
              const bd = Math.max(0.2, buf.duration || durSec || 4);
              g.gain.setValueAtTime(0.001, ctx.currentTime);
              g.gain.linearRampToValueAtTime(0.50, ctx.currentTime + 0.04);
              g.gain.setValueAtTime(0.50, ctx.currentTime + Math.max(0.05, bd - 0.08));
              g.gain.linearRampToValueAtTime(0.001, ctx.currentTime + bd);
            } else {
              g.gain.value = 0.50;
            }
            if (filter) {
              filter.type = "lowpass";
              filter.frequency.value = 4600;
              filter.Q.value = 0.7;
              src.connect(filter);
              filter.connect(g);
            } else {
              src.connect(g);
            }
            g.connect(ctx.destination);
            src.onended = function () {
              if (myGen === playGen) {
                activeSrc = null;
                releaseDuckSoon(180, myGen);
              }
            };
            activeSrc = src;
            src.start(0);
            releaseDuckSoon(Math.ceil(((buf.duration || durSec || 4) + 0.35) * 1000), myGen);
          } catch (e) {
            releaseDuckSoon(250, myGen);
          }
        };
        if (bufferCache[clipKey]) {
          playBuf(bufferCache[clipKey]);
          return durSec || bufferCache[clipKey].duration || 4;
        }
        fetch(url)
          .then(function (r) { if (!r || !r.ok) throw new Error("bark"); return r.arrayBuffer(); })
          .then(function (arr) {
            if (myGen !== playGen) return;
            ctx.decodeAudioData(arr, function (decoded) {
              bufferCache[clipKey] = decoded;
              playBuf(decoded);
            }, function () { releaseDuckSoon(200, myGen); });
          })
          .catch(function () { releaseDuckSoon(200, myGen); });
        return durSec || 4;
      }

      if (typeof Audio === "function") {
        let el = htmlAudioCache[clipKey];
        if (!el) {
          el = new Audio(url);
          el.preload = "auto";
          htmlAudioCache[clipKey] = el;
        }
        el.volume = 0.52;
        el.onended = function () { if (myGen === playGen) { activeHtmlAudio = null; releaseDuckSoon(180, myGen); } };
        activeHtmlAudio = el;
        try {
          const p = el.play();
          if (p && typeof p.catch === "function") p.catch(function () { releaseDuckSoon(200, myGen); });
        } catch (e) { releaseDuckSoon(200, myGen); }
        releaseDuckSoon(Math.ceil(((durSec || 4) + 0.6) * 1000), myGen);
        return durSec || 4;
      }

      releaseDuckSoon(200, myGen);
      return 0;
    }

    function playBark(heroId, vignetteKey, trigger) {
      const clipKey = String(heroId || "") + "/" + String(vignetteKey || "");
      if (A.voicePref !== "on") {
        recordVoiceEvent({ clipId: clipKey, speaker: heroId, trigger: trigger || "bark", played: false });
        return 0;
      }
      if (!heroId || !vignetteKey) return 0;
      loadManifest();
      const entry = manifest && manifest.clips ? manifest.clips[clipKey] : null;
      if (!entry || !entry.file) {
        recordVoiceEvent({ clipId: clipKey, speaker: heroId, trigger: trigger || "bark", played: false });
        return 0;
      }
      const dur = playClipUrl(clipKey, BASE_URL + "/" + entry.file, Number(entry.dur) || 4.0);
      recordVoiceEvent({ clipId: clipKey, speaker: heroId, trigger: trigger || "bark", played: dur > 0 });
      return dur;
    }

    var BARK_MEM_KEY = "blink.barkMemory.v1";
    var reactiveEngine = null;
    if (typeof globalThis !== "undefined" && globalThis.B2eReactiveBarkEngine && typeof globalThis.B2eReactiveBarkEngine.createBarkEngine === "function") {
      var savedMem = null;
      try {
        if (typeof localStorage !== "undefined" && localStorage.getItem) {
          var rawMem = localStorage.getItem(BARK_MEM_KEY);
          if (rawMem) savedMem = JSON.parse(rawMem);
        }
      } catch (e) {}
      reactiveEngine = globalThis.B2eReactiveBarkEngine.createBarkEngine({ memory: savedMem });
    }

    function persistBarkMem() {
      if (!reactiveEngine) return;
      try {
        if (typeof localStorage !== "undefined" && localStorage.setItem) {
          localStorage.setItem(BARK_MEM_KEY, JSON.stringify(reactiveEngine.serializeMemory()));
        }
      } catch (e) {}
    }

    function triggerReactiveBark(triggerEvt) {
      if (!reactiveEngine) return null;
      var evt = triggerEvt && typeof triggerEvt === "object" ? triggerEvt : {};
      if (evt.recordType || evt.trigger === "death" || evt.trigger === "run_start" || evt.trigger === "victory") {
        reactiveEngine.recordEvent({ type: evt.recordType || evt.trigger, killedBy: evt.killedBy, floorNum: evt.floorNum, evolutionId: evt.evolutionId, landmarkId: evt.landmarkId });
      }
      var chosen = reactiveEngine.selectBark(evt);
      persistBarkMem();
      if (!chosen) return null;
      if (A.audio && A.audio.duckForPriorityCue) A.audio.duckForPriorityCue("bark", 2600);
      if (chosen.voiceClipKey && chosen.voiceClipKey.indexOf("/") > 0) {
        var parts = chosen.voiceClipKey.split("/");
        playBark(parts[0], parts[1], chosen.trigger);
      }
      return chosen;
    }

    loadManifest();
    A.voiceBarkPlayer = {
      playBark: playBark,
      triggerReactiveBark: triggerReactiveBark,
      getReactiveEngine: function () { return reactiveEngine; },
      stop: stopCurrent,
      isReady: function () { return Boolean(manifest && manifest.clips); },
      getLastLog: function () { return lastVoiceLog; },
      getHistory: function () { return voiceHistory.slice(); },
    };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
