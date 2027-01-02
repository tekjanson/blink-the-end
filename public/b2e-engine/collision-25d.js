(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.B2eCollision25d = api;
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function () {
  "use strict";

  // WebView 74 safe: strict ES5 syntax (var/function only).
  // B2E Engine — Deterministic 2.5D Cylinder/AABB Collision & Trigger Engine
  // Sweep-and-slide against 160x90 walkGrid + height slabs (plats), ramps,
  // pillars, Z-clearance checks, circle-vs-AABB resolution, and trigger volumes.

  var DEFAULT_GRID_W = 160;
  var DEFAULT_GRID_H = 90;
  var DEFAULT_CELL_SIZE = 12;
  var DEFAULT_STEP_UP = 18;
  var DEFAULT_ENTITY_HEIGHT = 48;

  function clamp(v, lo, hi) {
    if (v < lo) return lo;
    if (v > hi) return hi;
    return v;
  }

  function pointInRect(x, y, r) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  function resolveCircleAabb(cx, cy, radius, rect) {
    var r = Math.max(0, Number(radius) || 0);
    var rx0 = Number(rect.x) || 0;
    var ry0 = Number(rect.y) || 0;
    var rx1 = rx0 + (Number(rect.w) || 0);
    var ry1 = ry0 + (Number(rect.h) || 0);

    var qx = clamp(cx, rx0, rx1);
    var qy = clamp(cy, ry0, ry1);
    var dx = cx - qx;
    var dy = cy - qy;
    var d2 = dx * dx + dy * dy;

    if (d2 >= r * r) {
      return { collided: false, x: cx, y: cy, nx: 0, ny: 0, penetration: 0 };
    }

    if (d2 > 1e-9) {
      var dist = Math.sqrt(d2);
      var nx = dx / dist;
      var ny = dy / dist;
      var pen = r - dist;
      return { collided: true, x: cx + nx * pen, y: cy + ny * pen, nx: nx, ny: ny, penetration: pen };
    }

    // Center is inside rect — push out along shallowest axis deterministically
    var dLeft = cx - rx0;
    var dRight = rx1 - cx;
    var dTop = cy - ry0;
    var dBottom = ry1 - cy;
    var minD = dLeft;
    var outNx = -1;
    var outNy = 0;
    if (dRight < minD) { minD = dRight; outNx = 1; outNy = 0; }
    if (dTop < minD) { minD = dTop; outNx = 0; outNy = -1; }
    if (dBottom < minD) { minD = dBottom; outNx = 0; outNy = 1; }
    var push = minD + r;
    return {
      collided: true,
      x: cx + outNx * push,
      y: cy + outNy * push,
      nx: outNx,
      ny: outNy,
      penetration: push,
    };
  }

  function getSlabBounds(slab) {
    if (!slab || typeof slab !== "object") return { bottomZ: 0, topZ: 0 };
    var topZ = slab.topZ !== undefined ? Number(slab.topZ)
      : (slab.z !== undefined ? Number(slab.z) : (slab.height !== undefined ? Number(slab.height) : 0));
    if (!isFinite(topZ)) topZ = 0;
    var bottomZ = 0;
    if (slab.bottomZ !== undefined && isFinite(Number(slab.bottomZ))) {
      bottomZ = Number(slab.bottomZ);
    } else if (slab.zBase !== undefined && isFinite(Number(slab.zBase))) {
      bottomZ = Number(slab.zBase);
    } else if (slab.thickness !== undefined && isFinite(Number(slab.thickness))) {
      bottomZ = Math.max(0, topZ - Number(slab.thickness));
    }
    return { bottomZ: bottomZ, topZ: topZ };
  }

  function canPassUnder(slab, entityZ, entityHeight) {
    var b = getSlabBounds(slab);
    var ez = Number(entityZ) || 0;
    var eh = entityHeight !== undefined ? Number(entityHeight) : DEFAULT_ENTITY_HEIGHT;
    if (b.bottomZ <= 0) return false;
    return (ez + eh) <= b.bottomZ + 1e-6;
  }

  function getRampHeightAt(ramp, x, y) {
    if (!ramp || !pointInRect(x, y, ramp)) return null;
    var z0 = Number(ramp.zStart !== undefined ? ramp.zStart : (ramp.z0 !== undefined ? ramp.z0 : 0)) || 0;
    var z1 = Number(ramp.zEnd !== undefined ? ramp.zEnd : (ramp.z1 !== undefined ? ramp.z1 : (ramp.height || 0))) || 0;
    var dir = String(ramp.dir || ramp.direction || "east").toLowerCase();
    var t = 0;
    if (dir === "east" || dir === "x+" || dir === "right") {
      t = ramp.w > 0 ? (x - ramp.x) / ramp.w : 0;
    } else if (dir === "west" || dir === "x-" || dir === "left") {
      t = ramp.w > 0 ? 1 - (x - ramp.x) / ramp.w : 0;
    } else if (dir === "south" || dir === "y+" || dir === "down") {
      t = ramp.h > 0 ? (y - ramp.y) / ramp.h : 0;
    } else if (dir === "north" || dir === "y-" || dir === "up") {
      t = ramp.h > 0 ? 1 - (y - ramp.y) / ramp.h : 0;
    } else {
      t = ramp.w > 0 ? (x - ramp.x) / ramp.w : 0;
    }
    t = clamp(t, 0, 1);
    return z0 + (z1 - z0) * t;
  }

  function getFloorHeightAt(world, x, y, entityZ, opts) {
    var w = world && typeof world === "object" ? world : {};
    var o = opts && typeof opts === "object" ? opts : {};
    var stepUp = typeof o.stepUp === "number" ? o.stepUp : DEFAULT_STEP_UP;
    var ez = entityZ !== undefined && isFinite(Number(entityZ)) ? Number(entityZ) : 0;
    var ignoreCeiling = Boolean(o.ignoreCeiling);
    var bestZ = 0;
    var i, h;

    if (Array.isArray(w.ramps)) {
      for (i = 0; i < w.ramps.length; i += 1) {
        h = getRampHeightAt(w.ramps[i], x, y);
        if (h !== null && (ignoreCeiling || h <= ez + stepUp) && h > bestZ) {
          bestZ = h;
        }
      }
    }

    if (Array.isArray(w.plats)) {
      for (i = 0; i < w.plats.length; i += 1) {
        var pl = w.plats[i];
        if (!pl || !pointInRect(x, y, pl)) continue;
        var sb = getSlabBounds(pl);
        if ((ignoreCeiling || sb.topZ <= ez + stepUp) && sb.topZ > bestZ) {
          bestZ = sb.topZ;
        }
      }
    }

    return bestZ;
  }

  function sampleWalkGrid(walkGrid, worldX, worldY) {
    if (!walkGrid || !walkGrid.data) return 1;
    var gw = walkGrid.width || DEFAULT_GRID_W;
    var gh = walkGrid.height || DEFAULT_GRID_H;
    var cs = walkGrid.cellSize || DEFAULT_CELL_SIZE;
    var gx = Math.floor(worldX / cs);
    var gy = Math.floor(worldY / cs);
    if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) return 0;
    return walkGrid.data[gy * gw + gx];
  }

  function collectBlockingRects(world, cx, cy, cz, radius, entityHeight, stepUp) {
    var rects = [];
    var i, sb;

    if (world.walkGrid && world.walkGrid.data) {
      var g = world.walkGrid;
      var gw = g.width || DEFAULT_GRID_W;
      var gh = g.height || DEFAULT_GRID_H;
      var cs = g.cellSize || DEFAULT_CELL_SIZE;
      var c0 = Math.floor((cx - radius) / cs);
      var c1 = Math.floor((cx + radius) / cs);
      var r0 = Math.floor((cy - radius) / cs);
      var r1 = Math.floor((cy + radius) / cs);
      var gx, gy, val;
      for (gy = r0; gy <= r1; gy += 1) {
        for (gx = c0; gx <= c1; gx += 1) {
          val = (gx < 0 || gy < 0 || gx >= gw || gy >= gh) ? 0 : g.data[gy * gw + gx];
          if (val === 0) {
            rects.push({ x: gx * cs, y: gy * cs, w: cs, h: cs, kind: "walkGrid" });
          }
        }
      }
    }

    if (Array.isArray(world.pillars)) {
      for (i = 0; i < world.pillars.length; i += 1) {
        var pil = world.pillars[i];
        if (!pil) continue;
        sb = getSlabBounds(pil);
        if (cz >= sb.topZ - 1e-6) continue;
        if (canPassUnder(pil, cz, entityHeight)) continue;
        rects.push({ x: pil.x, y: pil.y, w: pil.w, h: pil.h, kind: "pillar", ref: pil });
      }
    }

    if (Array.isArray(world.plats)) {
      for (i = 0; i < world.plats.length; i += 1) {
        var pl = world.plats[i];
        if (!pl) continue;
        sb = getSlabBounds(pl);
        if (cz + stepUp >= sb.topZ - 1e-6) continue;
        if (canPassUnder(pl, cz, entityHeight)) continue;
        rects.push({ x: pl.x, y: pl.y, w: pl.w, h: pl.h, kind: "plat", ref: pl });
      }
    }

    return rects;
  }

  function resolvePositionAgainstWorld(world, x, y, z, radius, entityHeight, stepUp) {
    var cx = x;
    var cy = y;
    var collided = false;
    var nxSum = 0;
    var nySum = 0;
    var hits = [];
    var iter, ri, res;

    for (iter = 0; iter < 4; iter += 1) {
      var moved = false;
      var rects = collectBlockingRects(world, cx, cy, z, radius, entityHeight, stepUp);
      for (ri = 0; ri < rects.length; ri += 1) {
        res = resolveCircleAabb(cx, cy, radius, rects[ri]);
        if (res.collided) {
          cx = res.x;
          cy = res.y;
          nxSum += res.nx;
          nySum += res.ny;
          collided = true;
          moved = true;
          if (hits.indexOf(rects[ri].kind) < 0) hits.push(rects[ri].kind);
        }
      }
      if (world.walkBounds) {
        var wb = world.walkBounds;
        if (typeof wb.minX === "number" && cx - radius < wb.minX) { cx = wb.minX + radius; nxSum += 1; collided = true; moved = true; }
        if (typeof wb.maxX === "number" && cx + radius > wb.maxX) { cx = wb.maxX - radius; nxSum -= 1; collided = true; moved = true; }
        if (typeof wb.minY === "number" && cy - radius < wb.minY) { cy = wb.minY + radius; nySum += 1; collided = true; moved = true; }
        if (typeof wb.maxY === "number" && cy + radius > wb.maxY) { cy = wb.maxY - radius; nySum -= 1; collided = true; moved = true; }
      }
      if (!moved) break;
    }

    var nLen = Math.sqrt(nxSum * nxSum + nySum * nySum);
    return {
      x: cx,
      y: cy,
      collided: collided,
      nx: nLen > 1e-6 ? nxSum / nLen : 0,
      ny: nLen > 1e-6 ? nySum / nLen : 0,
      hits: hits,
    };
  }

  function sweepAndSlide(world, body, dx, dy, opts) {
    var w = world && typeof world === "object" ? world : {};
    var b = body && typeof body === "object" ? body : {};
    var o = opts && typeof opts === "object" ? opts : {};
    var radius = Math.max(1, Number(b.radius !== undefined ? b.radius : (b.r !== undefined ? b.r : 16)) || 16);
    var entityHeight = Math.max(1, Number(b.height !== undefined ? b.height : DEFAULT_ENTITY_HEIGHT) || DEFAULT_ENTITY_HEIGHT);
    var stepUp = typeof o.stepUp === "number" ? o.stepUp : DEFAULT_STEP_UP;
    var curX = Number(b.x) || 0;
    var curY = Number(b.y) || 0;
    var curZ = Number(b.z) || 0;
    var mdx = Number(dx) || 0;
    var mdy = Number(dy) || 0;

    var dist = Math.sqrt(mdx * mdx + mdy * mdy);
    var maxSubStep = Math.max(4, radius * 0.5);
    var steps = dist > 0 ? Math.max(1, Math.ceil(dist / maxSubStep)) : 1;
    var sx = mdx / steps;
    var sy = mdy / steps;

    var collided = false;
    var collidedX = false;
    var collidedY = false;
    var lastNx = 0;
    var lastNy = 0;
    var hitKinds = [];
    var s, hi, stepRes, tryX, tryY;

    for (s = 0; s < steps; s += 1) {
      var prevX = curX;
      var prevY = curY;

      // Axis-separated slide ensures clean wall sliding at corners
      tryX = resolvePositionAgainstWorld(w, curX + sx, curY, curZ, radius, entityHeight, stepUp);
      if (tryX.collided) {
        collided = true;
        collidedX = true;
        lastNx = tryX.nx;
        lastNy = tryX.ny;
        for (hi = 0; hi < tryX.hits.length; hi += 1) if (hitKinds.indexOf(tryX.hits[hi]) < 0) hitKinds.push(tryX.hits[hi]);
      }
      curX = tryX.x;

      tryY = resolvePositionAgainstWorld(w, curX, curY + sy, curZ, radius, entityHeight, stepUp);
      if (tryY.collided) {
        collided = true;
        collidedY = true;
        lastNx = tryY.nx;
        lastNy = tryY.ny;
        for (hi = 0; hi < tryY.hits.length; hi += 1) if (hitKinds.indexOf(tryY.hits[hi]) < 0) hitKinds.push(tryY.hits[hi]);
      }
      curY = tryY.y;

      var floorAt = getFloorHeightAt(w, curX, curY, curZ, { stepUp: stepUp });
      if (curZ <= floorAt + 1e-6 && floorAt <= curZ + stepUp) {
        curZ = floorAt;
      } else if (o.snapDownToFloor && b.grounded && floorAt < curZ && (curZ - floorAt) <= stepUp) {
        curZ = floorAt;
      }

      if (Math.abs(curX - prevX) < 1e-6 && Math.abs(curY - prevY) < 1e-6 && dist > 0) {
        break;
      }
    }

    var finalFloorZ = getFloorHeightAt(w, curX, curY, curZ, { stepUp: stepUp });
    return {
      x: Math.round(curX * 1000) / 1000,
      y: Math.round(curY * 1000) / 1000,
      z: Math.round(curZ * 1000) / 1000,
      floorZ: Math.round(finalFloorZ * 1000) / 1000,
      collided: collided,
      collidedX: collidedX,
      collidedY: collidedY,
      slideNormal: { x: Math.round(lastNx * 1000) / 1000, y: Math.round(lastNy * 1000) / 1000 },
      hits: hitKinds,
    };
  }

  function isBodyInsideTrigger(body, trig) {
    if (!body || !trig || trig.disabled) return false;
    var bx = Number(body.x) || 0;
    var by = Number(body.y) || 0;
    var bz = Number(body.z) || 0;
    var br = Math.max(0, Number(body.radius !== undefined ? body.radius : (body.r !== undefined ? body.r : 0)) || 0);
    var bh = Math.max(0, Number(body.height !== undefined ? body.height : DEFAULT_ENTITY_HEIGHT) || DEFAULT_ENTITY_HEIGHT);

    if (typeof trig.zMin === "number" && (bz + bh) < trig.zMin) return false;
    if (typeof trig.zMax === "number" && bz > trig.zMax) return false;

    if (typeof trig.radius === "number" && trig.w === undefined) {
      var ddx = bx - (Number(trig.x) || 0);
      var ddy = by - (Number(trig.y) || 0);
      var sumR = br + trig.radius;
      return (ddx * ddx + ddy * ddy) <= sumR * sumR;
    }
    var res = resolveCircleAabb(bx, by, br, trig);
    return res.collided || pointInRect(bx, by, trig);
  }

  function checkTriggers(triggersOrWorld, body, prevActiveMap) {
    var list = Array.isArray(triggersOrWorld)
      ? triggersOrWorld
      : (triggersOrWorld && Array.isArray(triggersOrWorld.triggers) ? triggersOrWorld.triggers : []);
    var prev = prevActiveMap && typeof prevActiveMap === "object" ? prevActiveMap : {};
    var nextActive = {};
    var byId = {};
    var active = [];
    var entered = [];
    var stayed = [];
    var exited = [];
    var events = [];
    var i, trig, id, inside;

    for (i = 0; i < list.length; i += 1) {
      trig = list[i];
      if (!trig) continue;
      id = String(trig.id || trig.name || ("trigger_" + String(i)));
      byId[id] = trig;
      inside = isBodyInsideTrigger(body, trig);
      if (inside) {
        nextActive[id] = true;
        active.push(id);
        if (prev[id]) {
          stayed.push(id);
          events.push({ type: "stay", id: id, trigger: trig });
        } else {
          entered.push(id);
          events.push({ type: "enter", id: id, trigger: trig });
        }
      }
    }

    var prevIds = Object.keys(prev);
    for (i = 0; i < prevIds.length; i += 1) {
      id = prevIds[i];
      if (prev[id] && !nextActive[id]) {
        exited.push(id);
        events.push({ type: "exit", id: id, trigger: byId[id] || null });
      }
    }

    return {
      active: active,
      entered: entered,
      stayed: stayed,
      exited: exited,
      events: events,
      nextState: nextActive,
    };
  }

  function createTriggerTracker(triggers) {
    var list = Array.isArray(triggers) ? triggers.slice() : [];
    var activeState = {};
    return {
      setTriggers: function (nextList) { list = Array.isArray(nextList) ? nextList.slice() : []; },
      update: function (body) {
        var res = checkTriggers(list, body, activeState);
        activeState = res.nextState;
        return res;
      },
      getActive: function () { return Object.keys(activeState); },
      reset: function () { activeState = {}; },
    };
  }

  return {
    DEFAULT_GRID_W: DEFAULT_GRID_W,
    DEFAULT_GRID_H: DEFAULT_GRID_H,
    DEFAULT_CELL_SIZE: DEFAULT_CELL_SIZE,
    DEFAULT_STEP_UP: DEFAULT_STEP_UP,
    DEFAULT_ENTITY_HEIGHT: DEFAULT_ENTITY_HEIGHT,
    resolveCircleAabb: resolveCircleAabb,
    canPassUnder: canPassUnder,
    getRampHeightAt: getRampHeightAt,
    getFloorHeightAt: getFloorHeightAt,
    sampleWalkGrid: sampleWalkGrid,
    sweepAndSlide: sweepAndSlide,
    checkTriggers: checkTriggers,
    createTriggerTracker: createTriggerTracker,
  };
});
