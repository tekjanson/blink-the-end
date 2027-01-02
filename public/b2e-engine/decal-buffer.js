(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.B2eDecalBuffer = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Persistent per-room Battle-Scar & Environmental Decal Ring-Buffer (LRU).
  // Strict WebView 74 ES5.

  var DECAL_KINDS = {
    scorch: { color: "#1c1917", alpha: 0.52, defaultRadius: 34, surfaceTag: null },
    slash: { color: "#e2e8f0", alpha: 0.30, defaultRadius: 28, surfaceTag: null },
    oil: { color: "#292524", alpha: 0.62, defaultRadius: 56, surfaceTag: "oil" },
    puddle: { color: "#0284c7", alpha: 0.42, defaultRadius: 62, surfaceTag: "wet" },
    frost: { color: "#67e8f9", alpha: 0.46, defaultRadius: 48, surfaceTag: "frost" },
    splinter: { color: "#78350f", alpha: 0.58, defaultRadius: 24, surfaceTag: null },
    impact: { color: "#0f172a", alpha: 0.44, defaultRadius: 30, surfaceTag: null },
    footprint: { color: "#334155", alpha: 0.22, defaultRadius: 10, surfaceTag: null }
  };

  var SURFACE_PRIORITY = { oil: 3, frost: 2, wet: 1 };

  function clampNum(v, lo, hi, fb) {
    var n = Number(v);
    if (!isFinite(n)) return fb;
    if (n < lo) return lo;
    if (n > hi) return hi;
    return n;
  }

  function createDecalBuffer(opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    var maxRooms = Math.max(2, Math.min(64, Math.round(o.maxRooms || 24)));
    var maxDecalsPerRoom = Math.max(2, Math.min(256, Math.round(o.maxDecalsPerRoom || 96)));
    var rooms = {};
    var lru = [];
    var seq = 0;

    function touchRoom(key) {
      var k = String(key || "default");
      var idx = lru.indexOf(k);
      if (idx >= 0) lru.splice(idx, 1);
      lru.push(k);
      if (!rooms[k]) {
        rooms[k] = { key: k, version: 0, decals: [] };
      }
      while (lru.length > maxRooms) {
        var evict = lru.shift();
        if (evict !== k) delete rooms[evict];
      }
      return rooms[k];
    }

    function pruneExpired(room, nowMs) {
      var i;
      var changed = false;
      for (i = room.decals.length - 1; i >= 0; i -= 1) {
        var d = room.decals[i];
        if (d.expiresAt > 0 && nowMs > d.expiresAt) {
          room.decals.splice(i, 1);
          changed = true;
        }
      }
      if (changed) room.version += 1;
    }

    function stamp(roomKey, decal) {
      var d = decal && typeof decal === "object" ? decal : {};
      var kind = Object.prototype.hasOwnProperty.call(DECAL_KINDS, d.kind) ? d.kind : "impact";
      var def = DECAL_KINDS[kind];
      var nowMs = Number(d.nowMs) || Date.now();
      var room = touchRoom(roomKey);
      pruneExpired(room, nowMs);
      var ttlSec = clampNum(d.ttlSec, 0, 600, 0);
      seq += 1;
      var entry = {
        id: seq,
        kind: kind,
        x: Number(d.x) || 0,
        y: Number(d.y) || 0,
        radius: clampNum(d.radius, 4, 240, def.defaultRadius),
        angle: Number(d.angle) || 0,
        color: d.color ? String(d.color) : def.color,
        alpha: clampNum(d.alpha, 0.05, 1.0, def.alpha),
        surfaceTag: d.surfaceTag !== undefined ? (d.surfaceTag || null) : def.surfaceTag,
        createdAt: nowMs,
        expiresAt: ttlSec > 0 ? (nowMs + ttlSec * 1000) : 0
      };
      if (room.decals.length >= maxDecalsPerRoom) {
        room.decals.shift();
      }
      room.decals.push(entry);
      room.version += 1;
      return entry;
    }

    function getRoomDecals(roomKey, nowMs) {
      var k = String(roomKey || "default");
      var room = rooms[k];
      if (!room) return [];
      pruneExpired(room, Number(nowMs) || Date.now());
      return room.decals.slice();
    }

    function querySurfaceAt(roomKey, x, y, radius, nowMs) {
      var k = String(roomKey || "default");
      var room = rooms[k];
      if (!room) return null;
      pruneExpired(room, Number(nowMs) || Date.now());
      var qx = Number(x) || 0;
      var qy = Number(y) || 0;
      var qr = clampNum(radius, 0, 180, 18);
      var bestTag = null;
      var bestPrio = -1;
      var i;
      for (i = room.decals.length - 1; i >= 0; i -= 1) {
        var d = room.decals[i];
        if (!d.surfaceTag) continue;
        var dx = d.x - qx;
        var dy = d.y - qy;
        var limit = d.radius + qr;
        if (dx * dx + dy * dy <= limit * limit) {
          var prio = SURFACE_PRIORITY[d.surfaceTag] || 0;
          if (prio > bestPrio) {
            bestPrio = prio;
            bestTag = d.surfaceTag;
          }
        }
      }
      return bestTag;
    }

    function drawOneDecal(ctx2d, d, px, py, sc) {
      var r = Math.max(2, d.radius * sc);
      ctx2d.save();
      ctx2d.translate(px, py);
      ctx2d.globalAlpha = d.alpha;
      if (d.kind === "slash") {
        ctx2d.rotate(d.angle);
        ctx2d.strokeStyle = d.color;
        ctx2d.lineWidth = Math.max(1.5, 3.2 * sc);
        ctx2d.beginPath();
        ctx2d.moveTo(-r, 0);
        ctx2d.lineTo(r, 0);
        ctx2d.stroke();
      } else if (d.kind === "splinter") {
        ctx2d.rotate(d.angle);
        ctx2d.fillStyle = d.color;
        ctx2d.fillRect(-r * 0.6, -r * 0.14, r * 1.2, r * 0.28);
        ctx2d.rotate(0.7);
        ctx2d.fillRect(-r * 0.45, -r * 0.11, r * 0.9, r * 0.22);
      } else if (d.kind === "scorch" || d.kind === "impact") {
        ctx2d.fillStyle = d.color;
        ctx2d.beginPath();
        ctx2d.ellipse(0, 0, r, r * 0.56, d.angle * 0.15, 0, Math.PI * 2);
        ctx2d.fill();
        ctx2d.globalAlpha = d.alpha * 0.45;
        ctx2d.strokeStyle = d.kind === "scorch" ? "#f97316" : "#475569";
        ctx2d.lineWidth = Math.max(1, 1.5 * sc);
        ctx2d.beginPath();
        ctx2d.ellipse(0, 0, r * 0.72, r * 0.40, 0, 0, Math.PI * 2);
        ctx2d.stroke();
      } else {
        ctx2d.fillStyle = d.color;
        ctx2d.beginPath();
        ctx2d.ellipse(0, 0, r, r * 0.52, d.angle * 0.2, 0, Math.PI * 2);
        ctx2d.fill();
        if (d.kind === "puddle" || d.kind === "frost" || d.kind === "oil") {
          ctx2d.strokeStyle = d.kind === "frost" ? "#cffafe" : (d.kind === "puddle" ? "#7dd3fc" : "#57534e");
          ctx2d.globalAlpha = Math.min(0.65, d.alpha + 0.15);
          ctx2d.lineWidth = Math.max(1, 1.4 * sc);
          ctx2d.beginPath();
          ctx2d.ellipse(-r * 0.18, -r * 0.08, r * 0.48, r * 0.22, -0.1, 0, Math.PI * 2);
          ctx2d.stroke();
        }
      }
      ctx2d.restore();
    }

    function renderRoomDecals(ctx2d, roomKey, projFn, scale, nowMs) {
      if (!ctx2d) return 0;
      var k = String(roomKey || "default");
      var room = rooms[k];
      if (!room || !room.decals.length) return 0;
      pruneExpired(room, Number(nowMs) || Date.now());
      var sc = clampNum(scale, 0.25, 3.0, 1.0);
      var i;
      for (i = 0; i < room.decals.length; i += 1) {
        var d = room.decals[i];
        var pt = typeof projFn === "function" ? projFn(d.x, d.y) : [d.x, d.y];
        if (!pt || !isFinite(pt[0]) || !isFinite(pt[1])) continue;
        drawOneDecal(ctx2d, d, pt[0], pt[1], sc);
      }
      return room.decals.length;
    }

    function clearRoom(roomKey) {
      var k = String(roomKey || "default");
      if (rooms[k]) {
        delete rooms[k];
        var idx = lru.indexOf(k);
        if (idx >= 0) lru.splice(idx, 1);
        return true;
      }
      return false;
    }

    function clearAll() {
      rooms = {};
      lru = [];
    }

    function getStats() {
      var total = 0;
      var surfaceCount = 0;
      var i, j;
      for (i = 0; i < lru.length; i += 1) {
        var rm = rooms[lru[i]];
        if (!rm) continue;
        total += rm.decals.length;
        for (j = 0; j < rm.decals.length; j += 1) {
          if (rm.decals[j].surfaceTag) surfaceCount += 1;
        }
      }
      return {
        roomsCached: lru.length,
        maxRooms: maxRooms,
        maxDecalsPerRoom: maxDecalsPerRoom,
        totalDecals: total,
        surfaceDecals: surfaceCount
      };
    }

    return {
      stamp: stamp,
      getRoomDecals: getRoomDecals,
      querySurfaceAt: querySurfaceAt,
      renderRoomDecals: renderRoomDecals,
      clearRoom: clearRoom,
      clearAll: clearAll,
      getStats: getStats
    };
  }

  return {
    DECAL_KINDS: DECAL_KINDS,
    createDecalBuffer: createDecalBuffer
  };
});
