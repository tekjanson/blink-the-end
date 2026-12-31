(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  var MODES = ["still", "idle", "walk", "run", "attack", "jump", "death", "cycle"];

  var CLIP_SEARCH = {
    idle: ["idle", "stand", "breathe", "hover", "views", "play", "swimming-fast"],
    walk: ["walk", "stalk", "swim", "swimming-fast", "fly", "move", "run", "play", "views"],
    run: ["run", "sprint", "gallop", "swimming-fast", "swimming-impulse", "charge", "walk", "play", "views"],
    attack: ["attack", "strike", "bite", "slash", "charge", "clash", "burst", "roar", "kick", "shoot", "eat"],
    jump: ["jump", "leap", "hop", "pounce", "out-of-water", "swimming-impulse", "fly", "run"],
    death: ["death", "die", "ko", "defeat", "hit", "hurt", "collapse", "idle"],
  };

  function resolveThumbClip(meta, mode, cycleSec) {
    var clips = (meta && meta.clips) || {};
    var keys = Object.keys(clips);
    if (!keys.length) return "";
    var m = String(mode || "idle").toLowerCase();
    if (m === "still") return "";
    if (m === "cycle") {
      var idx = Math.floor(Math.max(0, Number(cycleSec) || 0) / 1.8) % keys.length;
      return keys[idx];
    }
    if (clips[m]) return m;
    var cands = CLIP_SEARCH[m] || [m];
    var i, k, kn, c;
    for (i = 0; i < cands.length; i += 1) {
      if (clips[cands[i]]) return cands[i];
    }
    for (i = 0; i < cands.length; i += 1) {
      c = cands[i];
      for (k = 0; k < keys.length; k += 1) {
        kn = keys[k].toLowerCase();
        if (kn.endsWith("-" + c) || kn.indexOf(c) >= 0) return keys[k];
      }
    }
    return keys[0];
  }

  function createAbVaultThumbs(opts) {
    var cfg = opts || {};
    var MAX_CONCURRENT = 2;
    var visibleIds = new Set();
    var canvasesByPack = new Map();
    var loadQueue = [];
    var queued = new Set();
    var inFlight = new Set();
    var observer = null;
    var lastDrawMs = 0;

    function isReady(pid) {
      var rec = cfg.getSheet ? cfg.getSheet(pid) : null;
      return Boolean(rec && rec.ready);
    }

    function pumpQueue() {
      while (inFlight.size < MAX_CONCURRENT && loadQueue.length > 0) {
        var pid = loadQueue.shift();
        queued.delete(pid);
        if (!visibleIds.has(pid) || isReady(pid) || inFlight.has(pid)) continue;
        inFlight.add(pid);
        (function (id) {
          var done = function () {
            inFlight.delete(id);
            pumpQueue();
          };
          Promise.resolve(cfg.ensureSheet ? cfg.ensureSheet(id) : null).then(done, done);
        })(pid);
      }
    }

    function enqueue(pid) {
      if (!pid || isReady(pid) || inFlight.has(pid) || queued.has(pid)) return;
      queued.add(pid);
      loadQueue.push(pid);
      pumpQueue();
    }

    function disconnect() {
      if (observer && typeof observer.disconnect === "function") {
        observer.disconnect();
      }
      observer = null;
      loadQueue.length = 0;
      queued.clear();
      visibleIds.clear();
      canvasesByPack.clear();
    }

    function observeGrid(gridEl, mode) {
      disconnect();
      if (!gridEl) return;
      var els = gridEl.querySelectorAll("canvas[data-thumb-pack]");
      if (!els || !els.length) return;
      for (var i = 0; i < els.length; i += 1) {
        var el = els[i];
        var pid = el.getAttribute("data-thumb-pack");
        if (!pid) continue;
        canvasesByPack.set(pid, el);
      }
      if (mode === "still") return;
      if (typeof IntersectionObserver === "function") {
        observer = new IntersectionObserver(function (entries) {
          for (var j = 0; j < entries.length; j += 1) {
            var ent = entries[j];
            var tid = ent.target && ent.target.getAttribute("data-thumb-pack");
            if (!tid) continue;
            if (ent.isIntersecting) {
              visibleIds.add(tid);
              enqueue(tid);
            } else {
              visibleIds.delete(tid);
            }
          }
        }, { root: cfg.getScrollRoot ? cfg.getScrollRoot() : null, rootMargin: "24px 0px" });
        canvasesByPack.forEach(function (canvasEl) {
          observer.observe(canvasEl);
        });
      } else {
        var count = 0;
        canvasesByPack.forEach(function (_, pid) {
          if (count < 12) {
            visibleIds.add(pid);
            enqueue(pid);
          }
          count += 1;
        });
      }
    }

    function drawThumb(canvasEl, rec, mode, animTime) {
      if (!canvasEl || !rec || !rec.ready || !rec.meta || !rec.img) return false;
      var ctx = canvasEl.getContext("2d");
      if (!ctx) return false;
      var W = canvasEl.width;
      var H = canvasEl.height;
      ctx.clearRect(0, 0, W, H);
      var meta = rec.meta;
      var clipName = resolveThumbClip(meta, mode, animTime);
      var clipDef = meta.clips && meta.clips[clipName];
      var frames = (clipDef && Array.isArray(clipDef.frames) && clipDef.frames.length) ? clipDef.frames : [0];
      var fps = Number(clipDef && clipDef.fps) || 9;
      var fi = Math.floor(Math.max(0, animTime) * fps) % frames.length;
      var frameIdx = Number(frames[fi]) || 0;
      var cols = Number(meta.cols) || Number(meta.frameCount) || 1;
      var fw = Number(meta.frameW) || 256;
      var fh = Number(meta.frameH) || 256;
      var sx = (frameIdx % cols) * fw;
      var sy = Math.floor(frameIdx / cols) * fh;
      var scale = Math.min((W - 14) / fw, (H - 18) / fh);
      var dw = fw * scale;
      var dh = fh * scale;
      var dx = (W - dw) * 0.5;
      var dy = (H - dh) * 0.5;
      ctx.drawImage(rec.img, sx, sy, fw, fh, dx, dy, dw, dh);

      if (clipName) {
        var lbl = clipName.replace(/^(trex|velociraptor|triceratops|stegosaurus|apatosaurus|parasaurolophus|snake|spider|frog|rat|hero|enemy)-/i, "");
        if (lbl.length > 14) lbl = lbl.slice(0, 14);
        ctx.font = "800 10px ui-monospace, monospace";
        var tw = Math.min(W - 16, ctx.measureText(lbl).width + 12);
        ctx.fillStyle = "rgba(6, 10, 20, 0.78)";
        ctx.fillRect(6, H - 20, tw, 15);
        ctx.fillStyle = mode === "cycle" ? "#fde047" : "#a7f3d0";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(lbl, 11, H - 12);
      }
      return true;
    }

    function tick(nowMs, mode, animTime) {
      if (mode === "still" || !visibleIds.size) return;
      if (nowMs - lastDrawMs < 66) return;
      lastDrawMs = nowMs;
      visibleIds.forEach(function (packId) {
        var canvasEl = canvasesByPack.get(packId);
        if (!canvasEl) return;
        var rec = cfg.getSheet ? cfg.getSheet(packId) : null;
        if (!rec || !rec.ready) return;
        if (drawThumb(canvasEl, rec, mode, animTime)) {
          if (!canvasEl.classList.contains("is-ready")) {
            canvasEl.classList.add("is-ready");
            var btn = canvasEl.parentNode;
            if (btn && btn.classList) btn.classList.add("has-live-thumb");
          }
        }
      });
    }

    return {
      MODES: MODES,
      resolveThumbClip: resolveThumbClip,
      observeGrid: observeGrid,
      disconnect: disconnect,
      tick: tick,
    };
  }

  root.BlinkClient.VaultThumbs = {
    MODES: MODES,
    resolveThumbClip: resolveThumbClip,
    createAbVaultThumbs: createAbVaultThumbs,
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
