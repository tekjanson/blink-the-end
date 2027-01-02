(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.B2eTelemetryClip = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Behavioral Telemetry Collector + Rolling 6-Second Instant Clip Ring-Buffer.
  // Strict WebView 74 ES5. Zero PII stored.

  var VALID_EVENTS = {
    death: true, damage: true, kill: true, chemistry: true,
    evolution: true, coop_revive: true, stuck: true, boss_kill: true
  };

  function clampNum(v, lo, hi, fb) {
    var n = Number(v);
    if (!isFinite(n)) return fb;
    if (n < lo) return lo;
    if (n > hi) return hi;
    return n;
  }

  function buildHeatmap(events, opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    var cols = Math.max(4, Math.min(32, Math.round(o.cols || 16)));
    var rows = Math.max(3, Math.min(24, Math.round(o.rows || 9)));
    var filterType = o.type ? String(o.type).toLowerCase() : "";
    var filterRoom = o.roomId ? String(o.roomId) : "";
    var grid = [];
    var r, c;
    for (r = 0; r < rows; r += 1) {
      var row = [];
      for (c = 0; c < cols; c += 1) row.push(0);
      grid.push(row);
    }

    var countsByType = {};
    var countsByRoom = {};
    var maxCell = 0;
    var used = 0;
    var list = Array.isArray(events) ? events : [];
    var i;
    for (i = 0; i < list.length; i += 1) {
      var e = list[i];
      if (!e || typeof e !== "object") continue;
      var t = String(e.type || "damage").toLowerCase();
      countsByType[t] = (countsByType[t] || 0) + 1;
      var rm = e.roomId ? String(e.roomId) : "unknown";
      countsByRoom[rm] = (countsByRoom[rm] || 0) + 1;
      if (filterType && t !== filterType) continue;
      if (filterRoom && rm !== filterRoom) continue;
      var nx = clampNum(e.nx, 0, 0.9999, -1);
      var ny = clampNum(e.ny, 0, 0.9999, -1);
      if (nx < 0 || ny < 0) continue;
      var gx = Math.min(cols - 1, Math.floor(nx * cols));
      var gy = Math.min(rows - 1, Math.floor(ny * rows));
      var w = t === "death" ? 3 : (t === "stuck" ? 2 : 1);
      grid[gy][gx] += w;
      if (grid[gy][gx] > maxCell) maxCell = grid[gy][gx];
      used += 1;
    }

    var normalized = [];
    var hotspots = [];
    for (r = 0; r < rows; r += 1) {
      var nRow = [];
      for (c = 0; c < cols; c += 1) {
        var val = maxCell > 0 ? Number((grid[r][c] / maxCell).toFixed(3)) : 0;
        nRow.push(val);
        if (grid[r][c] > 0) {
          hotspots.push({ gx: c, gy: r, weight: grid[r][c], norm: val });
        }
      }
      normalized.push(nRow);
    }
    hotspots.sort(function (a, b) { return b.weight - a.weight; });

    return {
      cols: cols,
      rows: rows,
      totalEvents: list.length,
      mappedEvents: used,
      maxCell: maxCell,
      grid: grid,
      normalized: normalized,
      hotspots: hotspots.slice(0, 8),
      countsByType: countsByType,
      countsByRoom: countsByRoom
    };
  }

  function createTelemetryClip(opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    var maxEvents = Math.max(50, Math.min(2000, Math.round(o.maxEvents || 500)));
    var maxFrames = Math.max(2, Math.min(120, Math.round(o.maxFrames || 60)));
    var targetFps = Math.max(2, Math.min(20, Math.round(o.fps || 10)));
    var sampleIntervalMs = Math.round(1000 / targetFps);
    var thumbW = Math.max(96, Math.min(480, Math.round(o.thumbW || 320)));
    var thumbH = Math.max(54, Math.min(270, Math.round(o.thumbH || 180)));

    var events = [];
    var pendingFlush = [];
    var frames = [];
    var lastCaptureMs = 0;
    var scratchCv = null;
    var scratchCtx = null;
    var clipSeq = 0;

    function recordEvent(evt) {
      var e = evt && typeof evt === "object" ? evt : {};
      var t = String(e.type || "damage").toLowerCase();
      if (!VALID_EVENTS[t]) t = "damage";
      var clean = {
        type: t,
        roomId: String(e.roomId || "unknown").slice(0, 64),
        floorNum: Math.max(0, Math.min(20, Math.round(Number(e.floorNum) || 0))),
        nx: clampNum(e.nx, 0, 1, 0.5),
        ny: clampNum(e.ny, 0, 1, 0.5),
        heroId: String(e.heroId || "marcy").slice(0, 24),
        at: Number(e.at) || Date.now(),
        meta: e.meta && typeof e.meta === "object" ? e.meta : {}
      };
      events.push(clean);
      pendingFlush.push(clean);
      if (events.length > maxEvents) events.shift();
      if (pendingFlush.length > maxEvents) pendingFlush.shift();
      return clean;
    }

    function captureFrame(sourceCanvas, nowMs) {
      var t = Number(nowMs) || Date.now();
      if (!sourceCanvas || (lastCaptureMs && (t - lastCaptureMs) < sampleIntervalMs)) {
        return false;
      }
      lastCaptureMs = t;
      var dataUrl = null;
      if (typeof sourceCanvas.dataUrl === "string") {
        dataUrl = sourceCanvas.dataUrl;
      } else if (typeof document !== "undefined" && document.createElement && sourceCanvas.width && sourceCanvas.height) {
        try {
          if (!scratchCv) {
            scratchCv = document.createElement("canvas");
            scratchCv.width = thumbW;
            scratchCv.height = thumbH;
            scratchCtx = scratchCv.getContext("2d");
          }
          if (scratchCtx) {
            scratchCtx.drawImage(sourceCanvas, 0, 0, thumbW, thumbH);
            dataUrl = scratchCv.toDataURL("image/jpeg", 0.62);
          }
        } catch (err) {
          return false;
        }
      }
      if (!dataUrl) return false;
      frames.push({ at: t, dataUrl: dataUrl });
      if (frames.length > maxFrames) frames.shift();
      return true;
    }

    function exportClutchClip(meta) {
      clipSeq += 1;
      var snap = frames.slice();
      return {
        ok: snap.length > 0,
        clipId: "clip-" + clipSeq + "-" + Date.now(),
        createdAt: new Date().toISOString(),
        fps: targetFps,
        frameCount: snap.length,
        durationSec: Number((snap.length / targetFps).toFixed(2)),
        meta: meta && typeof meta === "object" ? meta : {},
        frames: snap
      };
    }

    function drainFlushBatch() {
      var batch = pendingFlush.slice();
      pendingFlush = [];
      return batch;
    }

    return {
      recordEvent: recordEvent,
      captureFrame: captureFrame,
      exportClutchClip: exportClutchClip,
      getEvents: function () { return events.slice(); },
      getHeatmap: function (hOpts) { return buildHeatmap(events, hOpts); },
      drainFlushBatch: drainFlushBatch,
      clear: function () { events = []; pendingFlush = []; frames = []; lastCaptureMs = 0; },
      getStats: function () {
        return {
          eventCount: events.length,
          pendingCount: pendingFlush.length,
          frameCount: frames.length,
          maxFrames: maxFrames,
          fps: targetFps,
          durationSec: Number((frames.length / targetFps).toFixed(2))
        };
      }
    };
  }

  return {
    VALID_EVENTS: VALID_EVENTS,
    buildHeatmap: buildHeatmap,
    createTelemetryClip: createTelemetryClip
  };
});
