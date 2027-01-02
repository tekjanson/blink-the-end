(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.B2eSafePlacement = api;
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function () {
  "use strict";

  // WebView 74 safe: strict ES5 syntax (var/function only).
  // B2E Engine — Distance-Transform Safe Placement & Footprint Auditing
  // Computes cached 2D Euclidean-approx (3-4 chamfer) distance fields in world px
  // over a Vision Room collisionGrid (0=solid, 1=ground, 2=elevated, 3=ramp/stair)
  // so crates, barrels, objectives, and enemies never clip walls, pillars, stairs,
  // terrace rims, doorways, or each other.

  var SQRT2_CH = 1.41421356;

  function computeChamferField(w, h, cs, data, passFn) {
    var n = w * h;
    var dist = new Float32Array(n);
    var inf = 1e6;
    var x, y, idx, d, nb;

    for (y = 0; y < h; y += 1) {
      for (x = 0; x < w; x += 1) {
        idx = y * w + x;
        if (!passFn(data[idx])) {
          dist[idx] = 0;
        } else if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
          dist[idx] = cs * 0.5;
        } else {
          dist[idx] = inf;
        }
      }
    }

    // Forward pass (top-left -> bottom-right)
    for (y = 0; y < h; y += 1) {
      for (x = 0; x < w; x += 1) {
        idx = y * w + x;
        d = dist[idx];
        if (d === 0) continue;
        if (x > 0) {
          nb = dist[idx - 1] + cs;
          if (nb < d) d = nb;
        }
        if (y > 0) {
          nb = dist[idx - w] + cs;
          if (nb < d) d = nb;
          if (x > 0) {
            nb = dist[idx - w - 1] + cs * SQRT2_CH;
            if (nb < d) d = nb;
          }
          if (x < w - 1) {
            nb = dist[idx - w + 1] + cs * SQRT2_CH;
            if (nb < d) d = nb;
          }
        }
        dist[idx] = d;
      }
    }

    // Backward pass (bottom-right -> top-left)
    for (y = h - 1; y >= 0; y -= 1) {
      for (x = w - 1; x >= 0; x -= 1) {
        idx = y * w + x;
        d = dist[idx];
        if (d === 0) continue;
        if (x < w - 1) {
          nb = dist[idx + 1] + cs;
          if (nb < d) d = nb;
        }
        if (y < h - 1) {
          nb = dist[idx + w] + cs;
          if (nb < d) d = nb;
          if (x < w - 1) {
            nb = dist[idx + w + 1] + cs * SQRT2_CH;
            if (nb < d) d = nb;
          }
          if (x > 0) {
            nb = dist[idx + w - 1] + cs * SQRT2_CH;
            if (nb < d) d = nb;
          }
        }
        dist[idx] = d;
      }
    }

    return dist;
  }

  function buildDistanceField(grid, opts) {
    if (!grid || !grid.data || !grid.width || !grid.height || !grid.cellSize) return null;
    var w = grid.width | 0;
    var h = grid.height | 0;
    var cs = Number(grid.cellSize) || 12;
    var force = opts && opts.force;
    var cached = grid._b2eDistField;
    if (!force && cached && cached.width === w && cached.height === h && cached.cellSize === cs) {
      return cached;
    }
    var groundDist = computeChamferField(w, h, cs, grid.data, function (v) { return v === 1; });
    var walkDist = computeChamferField(w, h, cs, grid.data, function (v) { return v !== 0 && v !== 4 && v !== 5; });
    var field = {
      width: w,
      height: h,
      cellSize: cs,
      groundDist: groundDist,
      walkDist: walkDist,
    };
    try { grid._b2eDistField = field; } catch (e) {}
    return field;
  }

  function getDoorCenters(grid, opts) {
    var wb = (opts && opts.walkBounds) || null;
    var rw = grid.width * grid.cellSize;
    var rh = grid.height * grid.cellSize;
    var minX = wb && typeof wb.minX === "number" ? wb.minX : 96;
    var maxX = wb && typeof wb.maxX === "number" ? wb.maxX : rw - 96;
    var minY = wb && typeof wb.minY === "number" ? wb.minY : 96;
    var maxY = wb && typeof wb.maxY === "number" ? wb.maxY : rh - 96;
    var cx = (wb && typeof wb.roomW === "number" ? wb.roomW : rw) * 0.5;
    var cy = (wb && typeof wb.roomH === "number" ? wb.roomH : rh) * 0.5;
    return [
      { x: cx, y: minY },
      { x: maxX, y: cy },
      { x: cx, y: maxY },
      { x: minX, y: cy },
    ];
  }

  function distToDoorCenters(x, y, doors) {
    var best = 1e9;
    var i, dx, dy, d;
    for (i = 0; i < doors.length; i += 1) {
      dx = x - doors[i].x;
      dy = y - doors[i].y;
      d = Math.sqrt(dx * dx + dy * dy);
      if (d < best) best = d;
    }
    return best;
  }

  function sampleCell(grid, gx, gy) {
    if (gx < 0 || gy < 0 || gx >= grid.width || gy >= grid.height) return 0;
    return grid.data[gy * grid.width + gx];
  }

  function isFootprintSafe(grid, x, y, radiusPx, opts) {
    if (!grid || !grid.data || !grid.width || !grid.height || !grid.cellSize) {
      return { ok: true, reason: "no_grid", distPx: 999 };
    }
    if (!isFinite(x) || !isFinite(y)) {
      return { ok: false, reason: "non_finite", distPx: 0 };
    }
    var o = opts || {};
    var r = Math.max(0, Number(radiusPx) || 0);
    var margin = typeof o.marginPx === "number" ? o.marginPx : 12;
    var groundOnly = o.groundOnly !== false;
    var avoidDoors = o.avoidDoors !== false;
    var doorClear = typeof o.doorClearPx === "number" ? o.doorClearPx : 140;
    var spacing = typeof o.spacingPx === "number" ? o.spacingPx : 12;
    var field = buildDistanceField(grid);
    var cs = field.cellSize;
    var gx = Math.floor(x / cs);
    var gy = Math.floor(y / cs);

    if (gx < 0 || gy < 0 || gx >= field.width || gy >= field.height) {
      return { ok: false, reason: "out_of_bounds", distPx: 0 };
    }

    var wb = o.walkBounds || null;
    if (wb) {
      if (x - r < wb.minX + margin * 0.5 || x + r > wb.maxX - margin * 0.5 ||
          y - r < wb.minY + margin * 0.5 || y + r > wb.maxY - margin * 0.5) {
        return { ok: false, reason: "walk_bounds", distPx: 0 };
      }
    }

    var idx = gy * field.width + gx;
    var cellDist = groundOnly ? field.groundDist[idx] : field.walkDist[idx];
    var reqDist = r + margin;
    if (cellDist < reqDist) {
      return { ok: false, reason: groundOnly ? "near_non_ground" : "near_solid", distPx: cellDist };
    }

    // Verify full circular/square footprint cells
    var x0 = Math.floor((x - r) / cs);
    var x1 = Math.floor((x + r) / cs);
    var y0 = Math.floor((y - r) / cs);
    var y1 = Math.floor((y + r) / cs);
    var cx, cy, cv;
    for (cy = y0; cy <= y1; cy += 1) {
      for (cx = x0; cx <= x1; cx += 1) {
        cv = sampleCell(grid, cx, cy);
        if (groundOnly ? (cv !== 1) : (cv === 0)) {
          return { ok: false, reason: groundOnly ? "footprint_non_ground" : "footprint_solid", distPx: cellDist };
        }
      }
    }

    if (avoidDoors) {
      var doors = getDoorCenters(grid, o);
      if (distToDoorCenters(x, y, doors) < doorClear + r) {
        return { ok: false, reason: "door_corridor", distPx: cellDist };
      }
    }

    var occ = o.occupied;
    if (Array.isArray(occ)) {
      var oi, ob, orad, odx, ody, minSep;
      for (oi = 0; oi < occ.length; oi += 1) {
        ob = occ[oi];
        if (!ob || (o.ignoreId && ob.id === o.ignoreId)) continue;
        orad = typeof ob.r === "number" ? ob.r : 24;
        odx = x - ob.x;
        ody = y - ob.y;
        minSep = r + orad + spacing;
        if (odx * odx + ody * ody < minSep * minSep) {
          return { ok: false, reason: "overlaps_object", distPx: cellDist };
        }
      }
    }

    return { ok: true, reason: "safe", distPx: cellDist };
  }

  function searchRing(grid, x, y, r, opts, maxRings) {
    var cs = grid.cellSize;
    var g0x = Math.max(0, Math.min(grid.width - 1, Math.floor(x / cs)));
    var g0y = Math.max(0, Math.min(grid.height - 1, Math.floor(y / cs)));
    var ring, dx, dy, nx, ny, wx, wy, res;
    var bestX = x, bestY = y, bestD2 = 1e18, found = false;

    for (ring = 1; ring <= maxRings; ring += 1) {
      for (dy = -ring; dy <= ring; dy += 1) {
        for (dx = -ring; dx <= ring; dx += 1) {
          if (Math.abs(dx) !== ring && Math.abs(dy) !== ring) continue;
          nx = g0x + dx;
          ny = g0y + dy;
          if (nx < 0 || ny < 0 || nx >= grid.width || ny >= grid.height) continue;
          wx = (nx + 0.5) * cs;
          wy = (ny + 0.5) * cs;
          res = isFootprintSafe(grid, wx, wy, r, opts);
          if (res.ok) {
            var d2 = (wx - x) * (wx - x) + (wy - y) * (wy - y);
            if (d2 < bestD2) {
              bestD2 = d2;
              bestX = wx;
              bestY = wy;
              found = true;
            }
          }
        }
      }
      if (found) return { x: bestX, y: bestY, found: true };
    }
    return { x: x, y: y, found: false };
  }

  function cloneOpts(opts, overrides) {
    var out = {};
    var k;
    if (opts) {
      for (k in opts) {
        if (Object.prototype.hasOwnProperty.call(opts, k)) out[k] = opts[k];
      }
    }
    if (overrides) {
      for (k in overrides) {
        if (Object.prototype.hasOwnProperty.call(overrides, k)) out[k] = overrides[k];
      }
    }
    return out;
  }

  function placeSafely(grid, x, y, radiusPx, opts) {
    if (!grid || !grid.data || !grid.width || !grid.height || !grid.cellSize) {
      return { x: x, y: y, moved: false, safe: true };
    }
    var r = Math.max(0, Number(radiusPx) || 0);
    var o = opts || {};
    var sx = isFinite(x) ? x : grid.width * grid.cellSize * 0.5;
    var sy = isFinite(y) ? y : grid.height * grid.cellSize * 0.5;
    var maxRings = typeof o.maxSearchCells === "number" ? o.maxSearchCells : 48;

    if (isFootprintSafe(grid, sx, sy, r, o).ok) {
      return { x: sx, y: sy, moved: false, safe: true };
    }

    var hit = searchRing(grid, sx, sy, r, o, maxRings);
    if (hit.found) {
      return { x: hit.x, y: hit.y, moved: true, safe: true };
    }

    // Fallback pass 1: relax margin to 4px
    var o1 = cloneOpts(o, { marginPx: Math.min(4, typeof o.marginPx === "number" ? o.marginPx : 4) });
    hit = searchRing(grid, sx, sy, r, o1, maxRings);
    if (hit.found) {
      return { x: hit.x, y: hit.y, moved: true, safe: true, relaxed: "margin" };
    }

    // Fallback pass 2: relax door clearance & spacing
    var o2 = cloneOpts(o1, { avoidDoors: false, spacingPx: 4 });
    hit = searchRing(grid, sx, sy, r, o2, maxRings);
    if (hit.found) {
      return { x: hit.x, y: hit.y, moved: true, safe: true, relaxed: "doors_spacing" };
    }

    // Fallback pass 3: search from room center
    var cx = grid.width * grid.cellSize * 0.5;
    var cy = grid.height * grid.cellSize * 0.5;
    if (isFootprintSafe(grid, cx, cy, r, o2).ok) {
      return { x: cx, y: cy, moved: true, safe: false, relaxed: "center" };
    }
    return { x: cx, y: cy, moved: true, safe: false, relaxed: "center_unsafe" };
  }

  function auditRoomPlacements(grid, objects, opts) {
    var list = Array.isArray(objects) ? objects : [];
    var baseOpts = opts || {};
    var violations = [];
    var i, j, a, b, res, minSep, dx, dy;

    for (i = 0; i < list.length; i += 1) {
      a = list[i];
      if (!a) continue;
      var checkOpts = cloneOpts(baseOpts, {
        groundOnly: a.groundOnly !== undefined ? a.groundOnly : (baseOpts.groundOnly !== false),
        avoidDoors: a.avoidDoors !== undefined ? a.avoidDoors : (baseOpts.avoidDoors !== false),
        marginPx: typeof a.marginPx === "number" ? a.marginPx : baseOpts.marginPx,
        occupied: null,
      });
      res = isFootprintSafe(grid, a.x, a.y, a.r || 24, checkOpts);
      if (!res.ok) {
        violations.push({
          id: a.id || ("obj_" + i),
          kind: a.kind || "unknown",
          reason: res.reason,
          x: Math.round(a.x),
          y: Math.round(a.y),
          r: Math.round(a.r || 24),
          distPx: Math.round(res.distPx * 10) / 10,
        });
      }
      for (j = i + 1; j < list.length; j += 1) {
        b = list[j];
        if (!b || a.skipPair || b.skipPair) continue;
        var sp = typeof baseOpts.spacingPx === "number" ? baseOpts.spacingPx : 0;
        minSep = (a.r || 20) + (b.r || 20) + sp;
        dx = a.x - b.x;
        dy = a.y - b.y;
        if (dx * dx + dy * dy < minSep * minSep) {
          violations.push({
            id: (a.id || ("obj_" + i)) + "×" + (b.id || ("obj_" + j)),
            kind: "pair_overlap",
            reason: "overlaps_object",
            distPx: Math.round(Math.sqrt(dx * dx + dy * dy) * 10) / 10,
            minSep: minSep,
          });
        }
      }
    }

    return { ok: violations.length === 0, checked: list.length, violations: violations };
  }

  return {
    buildDistanceField: buildDistanceField,
    isFootprintSafe: isFootprintSafe,
    placeSafely: placeSafely,
    auditRoomPlacements: auditRoomPlacements,
    getDoorCenters: getDoorCenters,
  };
});
