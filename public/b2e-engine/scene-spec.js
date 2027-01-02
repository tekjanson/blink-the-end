(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.B2eSceneSpec = api;
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.sceneSpec = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function () {
  "use strict";

  // WebView 74 safe: strict ES5 syntax (var/function only).
  // B2E Engine — Metric 3D Scene Specification & Deterministic Spatial Auditor
  // 1 unit = 1 real-world meter. Origin (0, 0, 0) maps to world center (960, 540, 0).
  // +X = East, +Y = Up (elevation), +Z = South (toward camera).

  var WORLD_W = 1920;
  var WORLD_H = 1080;
  var PX_PER_M = 52;
  var SCENE_W_M = 36;
  var SCENE_D_M = 18;
  var GRID_W = 160;
  var GRID_H = 90;
  var CELL_SZ = 12;

  var MARCY_HEIGHT_M = 1.65;
  var ARTHUR_HEIGHT_M = 1.80;
  var SWEEPER_HEIGHT_M = 1.15;

  function worldToMeters(wx, wy, wz) {
    return {
      x: (Number(wx) - WORLD_W * 0.5) / PX_PER_M,
      y: (Number(wz) || 0) / PX_PER_M,
      z: (Number(wy) - WORLD_H * 0.5) / PX_PER_M,
    };
  }

  function metersToWorld(x, y, z) {
    return {
      wx: WORLD_W * 0.5 + Number(x) * PX_PER_M,
      wy: WORLD_H * 0.5 + Number(z) * PX_PER_M,
      wz: (Number(y) || 0) * PX_PER_M,
    };
  }

  function markGridRectWorld(data, x0, y0, x1, y1, val) {
    var c0 = Math.max(0, Math.floor(x0 / CELL_SZ));
    var c1 = Math.min(GRID_W - 1, Math.ceil(x1 / CELL_SZ));
    var r0 = Math.max(0, Math.floor(y0 / CELL_SZ));
    var r1 = Math.min(GRID_H - 1, Math.ceil(y1 / CELL_SZ));
    var r, c;
    for (r = r0; r <= r1; r += 1) {
      for (c = c0; c <= c1; c += 1) data[r * GRID_W + c] = val;
    }
  }

  function makeBox(id, kind, x0, y0, z0, x1, y1, z1, opts) {
    var o = opts || {};
    var w = Math.abs(x1 - x0);
    var h = Math.abs(y1 - y0);
    var d = Math.abs(z1 - z0);
    return {
      id: id,
      kind: kind || "solid",
      cx: (x0 + x1) * 0.5,
      cy: (y0 + y1) * 0.5,
      cz: (z0 + z1) * 0.5,
      x0: Math.min(x0, x1),
      y0: Math.min(y0, y1),
      z0: Math.min(z0, z1),
      x1: Math.max(x0, x1),
      y1: Math.max(y0, y1),
      z1: Math.max(z0, z1),
      w: w,
      h: h,
      d: d,
      color: o.color || [0.42, 0.45, 0.50],
      textureKey: o.textureKey || "",
      repeatU: typeof o.repeatU === "number" ? o.repeatU : Math.max(1, w / 4),
      repeatV: typeof o.repeatV === "number" ? o.repeatV : Math.max(1, (d > 0.05 ? d : h) / 4),
      emissive: o.emissive || 0,
      alpha: typeof o.alpha === "number" ? o.alpha : 1,
      wave: Boolean(o.wave),
      sideWalk: Boolean(o.sideWalk),
      label: o.label || "",
      solid: Boolean(o.solid),
    };
  }

  function resolveMotionFeel() {
    if (typeof globalThis !== "undefined" && globalThis.B2eMotionFeel) return globalThis.B2eMotionFeel;
    if (typeof window !== "undefined" && window.B2eMotionFeel) return window.B2eMotionFeel;
    if (typeof require === "function") {
      try { return require("./motion-feel"); } catch (_err) { return null; }
    }
    return null;
  }

  function defaultGroundY(zones, x, z, ramps, ledges) {
    var best = 0;
    var i, zn;
    if (zones && zones.length) {
      for (i = 0; i < zones.length; i += 1) {
        zn = zones[i];
        if (x >= zn.x0 && x <= zn.x1 && z >= zn.z0 && z <= zn.z1 && zn.y >= best) best = zn.y;
      }
    }
    if (ledges && ledges.length) {
      for (i = 0; i < ledges.length; i += 1) {
        zn = ledges[i];
        if (x >= zn.x0 && x <= zn.x1 && z >= zn.z0 && z <= zn.z1 && zn.y >= best) best = zn.y;
      }
    }
    if (ramps && ramps.length) {
      var mf = resolveMotionFeel();
      for (i = 0; i < ramps.length; i += 1) {
        var r = ramps[i], ry = null;
        if (mf && typeof mf.sampleRampY === "function") {
          ry = mf.sampleRampY(r, x, z);
        } else if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) {
          var dir = String(r.dir || "e").toLowerCase();
          var u = (dir === "w" || dir === "west") ? (r.x1 - x) / Math.max(0.01, r.x1 - r.x0)
            : ((dir === "s" || dir === "south") ? (z - r.z0) / Math.max(0.01, r.z1 - r.z0)
            : ((dir === "n" || dir === "north") ? (r.z1 - z) / Math.max(0.01, r.z1 - r.z0)
            : (x - r.x0) / Math.max(0.01, r.x1 - r.x0)));
          ry = (Number(r.y0) || 0) + ((Number(r.y1) || 0.6) - (Number(r.y0) || 0)) * Math.max(0, Math.min(1, u));
        }
        if (ry !== null && ry >= best) best = ry;
      }
    }
    return best;
  }

  function compileMetricScene(spec) {
    var s = spec || {};
    var zones = Array.isArray(s.groundZones) ? s.groundZones.slice() : [];
    var rawRamps = Array.isArray(s.ramps) ? s.ramps : [];
    var rawLedges = Array.isArray(s.ledges) ? s.ledges : [];
    var rawGaps = Array.isArray(s.jumpGaps) ? s.jumpGaps : [];
    var rawGrates = Array.isArray(s.blinkGrates) ? s.blinkGrates : [];
    var rawPlats = Array.isArray(s.movingPlatforms) ? s.movingPlatforms : [];
    var rawVents = Array.isArray(s.bounceVents) ? s.bounceVents : [];
    var ramps = [], ledges = [], jumpGaps = [], blinkGrates = [], movingPlatforms = [], bounceVents = [];
    var meshes = Array.isArray(s.meshes) ? s.meshes.slice() : [];
    var lights = Array.isArray(s.lights) ? s.lights.slice() : [];
    var decals = Array.isArray(s.decals) ? s.decals.slice() : [];
    var rawStandees = Array.isArray(s.standees) ? s.standees : [];
    var standees = [];
    var pillars = [];
    var i, item;

    for (i = 0; i < rawLedges.length; i += 1) {
      item = rawLedges[i]; if (!item) continue;
      var lg = {
        id: item.id || ("ledge_" + i), x0: Math.min(Number(item.x0) || 0, Number(item.x1) || 2),
        x1: Math.max(Number(item.x0) || 0, Number(item.x1) || 2), z0: Math.min(Number(item.z0) || 0, Number(item.z1) || 2),
        z1: Math.max(Number(item.z0) || 0, Number(item.z1) || 2), y: typeof item.y === "number" ? item.y : 0.65,
        textureKey: item.textureKey || "dungeon-slate-tile", color: item.color || [0.46, 0.44, 0.42], label: item.label || "Ledge",
      };
      ledges.push(lg);
      zones.push({ x0: lg.x0, x1: lg.x1, z0: lg.z0, z1: lg.z1, y: lg.y });
      meshes.push(makeBox(lg.id, "ledge", lg.x0, -0.25, lg.z0, lg.x1, lg.y, lg.z1, { textureKey: lg.textureKey, color: lg.color, repeatU: Math.max(1, (lg.x1 - lg.x0) / 3), repeatV: Math.max(1, (lg.z1 - lg.z0) / 2), label: lg.label }));
    }
    for (i = 0; i < rawRamps.length; i += 1) {
      item = rawRamps[i]; if (!item) continue;
      var rm = {
        id: item.id || ("ramp_" + i), x0: Math.min(Number(item.x0) || 0, Number(item.x1) || 2),
        x1: Math.max(Number(item.x0) || 0, Number(item.x1) || 2), z0: Math.min(Number(item.z0) || 0, Number(item.z1) || 2),
        z1: Math.max(Number(item.z0) || 0, Number(item.z1) || 2), y0: Number(item.y0) || 0,
        y1: typeof item.y1 === "number" ? item.y1 : 0.65, dir: String(item.dir || "e").toLowerCase(),
        textureKey: item.textureKey || "dungeon-slate-tile", color: item.color || [0.40, 0.39, 0.40], label: item.label || "Ramp",
      };
      ramps.push(rm);
      var rBox = makeBox(rm.id, "ramp", rm.x0, -0.2, rm.z0, rm.x1, Math.max(rm.y0, rm.y1, 0.1), rm.z1, { textureKey: rm.textureKey, color: rm.color, repeatU: Math.max(1, (rm.x1 - rm.x0) / 2), repeatV: Math.max(1, (rm.z1 - rm.z0) / 2), label: rm.label });
      rBox.rampSlope = { dir: rm.dir, y0: rm.y0, y1: rm.y1 };
      meshes.push(rBox);
    }
    for (i = 0; i < rawGaps.length; i += 1) {
      item = rawGaps[i]; if (!item) continue;
      var gp = {
        id: item.id || ("gap_" + i), x0: Math.min(Number(item.x0) || 0, Number(item.x1) || 2),
        x1: Math.max(Number(item.x0) || 0, Number(item.x1) || 2), z0: Math.min(Number(item.z0) || 0, Number(item.z1) || 2),
        z1: Math.max(Number(item.z0) || 0, Number(item.z1) || 2), requiresBlink: Boolean(item.requiresBlink),
      };
      jumpGaps.push(gp);
      meshes.push(makeBox(gp.id + "-chasm", "gap", gp.x0, -1.6, gp.z0, gp.x1, -0.02, gp.z1, { color: [0.05, 0.07, 0.12], label: "Gap" }));
    }
    for (i = 0; i < rawGrates.length; i += 1) {
      item = rawGrates[i]; if (!item) continue;
      var bg = {
        id: item.id || ("grate_" + i), x0: Math.min(Number(item.x0) || 0, Number(item.x1) || 1),
        x1: Math.max(Number(item.x0) || 0, Number(item.x1) || 1), z0: Math.min(Number(item.z0) || 0, Number(item.z1) || 0.3),
        z1: Math.max(Number(item.z0) || 0, Number(item.z1) || 0.3), h: Number(item.h) || 2.1, blinkPassable: true,
      };
      blinkGrates.push(bg);
      var gBox = makeBox(bg.id, "blink_grate", bg.x0, 0.0, bg.z0, bg.x1, bg.h, bg.z1, { textureKey: "iron-railing", color: [0.28, 0.62, 0.78], repeatU: Math.max(1, (bg.x1 - bg.x0)), repeatV: 1.2, alpha: 0.9, label: "Blink Grate" });
      gBox.blinkPassable = true;
      meshes.push(gBox);
    }
    for (i = 0; i < rawPlats.length; i += 1) {
      item = rawPlats[i]; if (!item) continue;
      movingPlatforms.push({
        id: item.id || ("mplat_" + i), x0: Number(item.x0) || 0, y0: typeof item.y0 === "number" ? item.y0 : 0.45, z0: Number(item.z0) || 0,
        x1: typeof item.x1 === "number" ? item.x1 : (Number(item.x0) || 0) + 4, y1: typeof item.y1 === "number" ? item.y1 : (typeof item.y0 === "number" ? item.y0 : 0.45),
        z1: typeof item.z1 === "number" ? item.z1 : (Number(item.z0) || 0), w: Number(item.w) || 2.6, d: Number(item.d) || 2.2,
        h: Number(item.h) || 0.34, periodSec: Number(item.periodSec) || 4.0, phase: Number(item.phase) || 0,
        textureKey: item.textureKey || "timber-deck", color: item.color || [0.78, 0.60, 0.34],
      });
    }
    for (i = 0; i < rawVents.length; i += 1) {
      item = rawVents[i]; if (!item) continue;
      var bv = {
        id: item.id || ("vent_" + i), x: Number(item.x) || 0, z: Number(item.z) || 0,
        radiusM: Math.max(0.45, Number(item.radiusM) || 0.95), power: Math.max(250, Number(item.power) || 690),
        color: item.color || [0.96, 0.78, 0.22],
      };
      bounceVents.push(bv);
      meshes.push(makeBox(bv.id, "bounce_vent", bv.x - bv.radiusM * 0.65, 0.0, bv.z - bv.radiusM * 0.65, bv.x + bv.radiusM * 0.65, 0.07, bv.z + bv.radiusM * 0.65, { textureKey: "foundry-steel-grate", color: [0.46, 0.38, 0.24], emissive: 0.12, repeatU: 1, repeatV: 1, label: "Bounce Vent" }));
    }

    var groundYAt = typeof s.groundYAt === "function"
      ? s.groundYAt
      : function (x, z) { return defaultGroundY(zones, x, z, ramps, ledges); };

    var walk = s.walkBoundsM || { minX: -16.8, maxX: 16.8, minZ: -4.2, maxZ: 6.2 };
    var wb = {
      minX: Math.max(24, Math.round(WORLD_W * 0.5 + walk.minX * PX_PER_M)),
      maxX: Math.min(WORLD_W - 24, Math.round(WORLD_W * 0.5 + walk.maxX * PX_PER_M)),
      minY: Math.max(24, Math.round(WORLD_H * 0.5 + walk.minZ * PX_PER_M)),
      maxY: Math.min(WORLD_H - 24, Math.round(WORLD_H * 0.5 + walk.maxZ * PX_PER_M)),
      roomW: WORLD_W,
      roomH: WORLD_H,
    };

    var data = new Uint8Array(GRID_W * GRID_H);
    for (i = 0; i < data.length; i += 1) data[i] = 1;
    markGridRectWorld(data, 0, 0, WORLD_W, wb.minY, 0);
    markGridRectWorld(data, 0, wb.maxY, WORLD_W, WORLD_H, 0);
    markGridRectWorld(data, 0, 0, wb.minX, WORLD_H, 0);
    markGridRectWorld(data, wb.maxX, 0, WORLD_W, WORLD_H, 0);
    for (i = 0; i < ledges.length; i += 1) {
      var lp0 = metersToWorld(ledges[i].x0, 0, ledges[i].z0), lp1 = metersToWorld(ledges[i].x1, 0, ledges[i].z1);
      markGridRectWorld(data, lp0.wx, lp0.wy, lp1.wx, lp1.wy, 2);
    }
    for (i = 0; i < ramps.length; i += 1) {
      var rp0 = metersToWorld(ramps[i].x0, 0, ramps[i].z0), rp1 = metersToWorld(ramps[i].x1, 0, ramps[i].z1);
      markGridRectWorld(data, rp0.wx, rp0.wy, rp1.wx, rp1.wy, 3);
    }
    for (i = 0; i < jumpGaps.length; i += 1) {
      var gp0 = metersToWorld(jumpGaps[i].x0, 0, jumpGaps[i].z0), gp1 = metersToWorld(jumpGaps[i].x1, 0, jumpGaps[i].z1);
      markGridRectWorld(data, gp0.wx, gp0.wy, gp1.wx, gp1.wy, 4);
    }
    for (i = 0; i < blinkGrates.length; i += 1) {
      var bp0 = metersToWorld(blinkGrates[i].x0, 0, blinkGrates[i].z0), bp1 = metersToWorld(blinkGrates[i].x1, 0, blinkGrates[i].z1);
      markGridRectWorld(data, bp0.wx, bp0.wy, bp1.wx, bp1.wy, 5);
    }

    var doors = typeof s.doors === "number" ? s.doors : 0;
    if (doors & 1) markGridRectWorld(data, WORLD_W * 0.5 - 160, 12, WORLD_W * 0.5 + 160, wb.minY + 18, 1);
    if (doors & 2) markGridRectWorld(data, wb.maxX - 18, wb.minY + 12, WORLD_W - 12, wb.maxY - 12, 1);
    if (doors & 4) markGridRectWorld(data, WORLD_W * 0.5 - 160, wb.maxY - 18, WORLD_W * 0.5 + 160, WORLD_H - 12, 1);
    if (doors & 8) markGridRectWorld(data, 12, wb.minY + 12, wb.minX + 18, wb.maxY - 12, 1);

    for (i = 0; i < rawStandees.length; i += 1) {
      var st = rawStandees[i];
      if (!st) continue;
      var hM = Number(st.height_m) || 1.0;
      var asp = Number(st.aspect) || 0.72;
      var wM = st.width_m ? Number(st.width_m) : Number((hM * asp).toFixed(3));
      var gy = groundYAt(st.x, st.z);
      var sy = (typeof st.y === "number") ? st.y : gy;
      var compiledSt = {
        id: st.id || ("st_" + i),
        key: st.key || st.id || "",
        kind: st.kind || "prop",
        label: st.label || "",
        x: Number(st.x) || 0,
        y: Number(sy.toFixed(4)),
        z: Number(st.z) || 0,
        groundY: Number(gy.toFixed(4)),
        height_m: hM,
        width_m: wM,
        aspect: asp,
        anchorY: typeof st.anchorY === "number" ? st.anchorY : 0,
        projection: st.projection || "front_0deg",
        solidW_m: Number(st.solidW_m) || 0,
        solidD_m: Number(st.solidD_m) || 0,
        noShadow: Boolean(st.noShadow),
        flipX: Boolean(st.flipX),
        tint: st.tint || null,
        role: st.role || "",
        windSway: typeof st.windSway === "number"
          ? st.windSway
          : (/maple|tree|foliage|banner|flag|shrub/i.test(String(st.key || "")) ? 0.075 : 0),
      };
      standees.push(compiledSt);

      if (compiledSt.solidW_m > 0 && compiledSt.solidD_m > 0) {
        var wp = metersToWorld(compiledSt.x, compiledSt.y, compiledSt.z);
        var swPx = compiledSt.solidW_m * PX_PER_M;
        var sdPx = compiledSt.solidD_m * PX_PER_M;
        var px0 = wp.wx - swPx * 0.5;
        var py0 = wp.wy - sdPx * 0.5;
        markGridRectWorld(data, px0, py0, px0 + swPx, py0 + sdPx, 0);
        pillars.push({
          x: px0, y: py0, w: swPx, h: sdPx,
          height: Math.round(compiledSt.height_m * PX_PER_M),
          kind: compiledSt.key,
        });
      }
    }

    return {
      id: s.id || "scene",
      archetype: s.archetype || "generic",
      title: s.title || "",
      theme: s.theme || {
        skyTop: [0.16, 0.19, 0.28],
        skyHorizon: [0.56, 0.39, 0.27],
        fogColor: [0.34, 0.26, 0.24],
        fogNear: 20,
        fogFar: 52,
        sunDir: [-0.45, 0.72, 0.52],
        sunColor: [1.0, 0.84, 0.62],
        ambientSky: [0.44, 0.48, 0.60],
        ambientGround: [0.24, 0.19, 0.16],
      },
      walkBoundsM: walk,
      walkBounds: wb,
      grid: { width: GRID_W, height: GRID_H, cellSize: CELL_SZ, data: data },
      groundYAt: groundYAt,
      meshes: meshes,
      decals: decals,
      standees: standees,
      pillars: pillars,
      lights: lights,
      groundZones: zones,
      ramps: ramps,
      ledges: ledges,
      jumpGaps: jumpGaps,
      blinkGrates: blinkGrates,
      movingPlatforms: movingPlatforms,
      bounceVents: bounceVents,
      doors: doors,
      camera: s.camera || {
        pitchDeg: 28,
        vFovDeg: 34,
        landscapeWidthM: 19.5,
        portraitWidthM: 12.2,
      },
      bounds: { wM: SCENE_W_M, dM: SCENE_D_M },
      pxPerM: PX_PER_M,
    };
  }

  function isHumanoid(st) {
    if (!st) return false;
    if (st.kind === "landmark" || st.kind === "prop" || st.kind === "gate") return false;
    if (st.kind === "humanoid" || st.kind === "npc" || st.kind === "hero") return true;
    var tag = (String(st.id || "") + " " + String(st.key || "")).toLowerCase();
    return /marcy|arthur|lexi|miller/.test(tag);
  }

  function auditMetricScene(compiled) {
    var errors = [];
    var warnings = [];
    if (!compiled || !Array.isArray(compiled.standees)) {
      return { ok: false, errors: ["missing-compiled-scene"], warnings: warnings, stats: {} };
    }
    var meshes = Array.isArray(compiled.meshes) ? compiled.meshes : [];
    var standees = compiled.standees;
    var solids = [];
    var i, j;

    for (i = 0; i < standees.length; i += 1) {
      var st = standees[i];
      if (isHumanoid(st)) {
        if (st.height_m < 1.50 || st.height_m > 2.05) {
          errors.push("humanoid-scale:" + st.id + "=" + st.height_m + "m");
        }
      }
      var gy = typeof compiled.groundYAt === "function" ? compiled.groundYAt(st.x, st.z) : 0;
      if (Math.abs(st.y - gy) > 0.025) {
        errors.push("floating-standee:" + st.id + " y=" + st.y + " ground=" + gy);
      }
      if (st.projection !== "front_0deg") {
        errors.push("non-front-projection:" + st.id + " proj=" + st.projection);
      }
      if (st.kind === "gate") {
        var hasFlankA = false;
        var hasFlankB = false;
        for (j = 0; j < meshes.length; j += 1) {
          var m = meshes[j];
          if (m.kind === "gate_wall") {
            if (m.z0 <= -7.5 && m.z1 <= st.z - 1.5) hasFlankA = true;
            if (m.z1 >= 7.5 && m.z0 >= st.z + 1.5) hasFlankB = true;
            if (m.x0 <= -14.0 && m.x1 <= st.x - 1.5) hasFlankA = true;
            if (m.x1 >= 14.0 && m.x0 >= st.x + 1.5) hasFlankB = true;
          }
        }
        if (!hasFlankA || !hasFlankB) {
          errors.push("freestanding-gate:" + st.id + " missing-flanking-walls");
        }
      }
      if (st.solidW_m > 0 && st.solidD_m > 0) solids.push(st);
    }

    for (i = 0; i < solids.length; i += 1) {
      for (j = i + 1; j < solids.length; j += 1) {
        var a = solids[i];
        var b = solids[j];
        var ox = Math.min(a.x + a.solidW_m * 0.5, b.x + b.solidW_m * 0.5) - Math.max(a.x - a.solidW_m * 0.5, b.x - b.solidW_m * 0.5);
        var oz = Math.min(a.z + a.solidD_m * 0.5, b.z + b.solidD_m * 0.5) - Math.max(a.z - a.solidD_m * 0.5, b.z - b.solidD_m * 0.5);
        if (ox > 0.05 && oz > 0.05) {
          errors.push("overlapping-solids:" + a.id + "<->" + b.id + " ox=" + ox.toFixed(2) + " oz=" + oz.toFixed(2));
        }
      }
    }

    var mf = resolveMotionFeel();
    var mReport = (mf && typeof mf.auditMotionability === "function") ? mf.auditMotionability(compiled) : null;
    if (mReport) {
      for (i = 0; i < mReport.errors.length; i += 1) errors.push(mReport.errors[i]);
      for (i = 0; i < mReport.warnings.length; i += 1) warnings.push(mReport.warnings[i]);
    }
    return {
      ok: errors.length === 0,
      errors: errors,
      warnings: warnings,
      motionability: mReport,
      stats: {
        meshes: meshes.length,
        standees: standees.length,
        solids: solids.length,
        lights: Array.isArray(compiled.lights) ? compiled.lights.length : 0,
        motionabilityScore: mReport ? mReport.score : null,
      },
    };
  }

  function resolveBostonOverworld() {
    if (typeof globalThis !== "undefined" && globalThis.B2eBostonOverworld) return globalThis.B2eBostonOverworld;
    if (typeof window !== "undefined" && window.B2eBostonOverworld) return window.B2eBostonOverworld;
    if (typeof require === "function") {
      try { return require("./boston-overworld"); } catch (_err) { return null; }
    }
    return null;
  }

  function buildFloor0BostonSpec(archetype, doorMask) {
    var boston = resolveBostonOverworld();
    var spec;
    if (boston && typeof boston.buildDistrictSpec === "function") {
      spec = boston.buildDistrictSpec(archetype, {
        makeBox: makeBox,
        ARTHUR_HEIGHT_M: ARTHUR_HEIGHT_M,
      }, doorMask);
    } else {
      spec = {
        id: "f0-" + (archetype || "oak_home"),
        archetype: archetype || "oak_home",
        title: "OAK STREET — HOME",
        doors: typeof doorMask === "number" ? (doorMask & 15) : 10,
        walkBoundsM: { minX: -16.8, maxX: 16.8, minZ: -4.1, maxZ: 6.4 },
        groundZones: [],
        meshes: [makeBox("road-fallback", "ground", -34, -0.30, -5.2, 34, 0.0, 9.6, { color: [0.24, 0.25, 0.28] })],
        decals: [],
        standees: [],
        lights: [],
      };
    }
    var compiled = compileMetricScene(spec);
    compiled.audit = auditMetricScene(compiled);
    compiled.worldLights = (spec.lights || []).map(function (l) {
      var pt = metersToWorld(l.x, l.y, l.z);
      var hex = l.color.map(function (c) { return ("0" + Math.round(c * 255).toString(16)).slice(-2); }).join("");
      var radPx = l.radius * PX_PER_M;
      return { x: pt.wx, y: pt.wy, z: pt.wz, radius: radPx, r: radPx, intensity: l.intensity, color: "#" + hex };
    });
    return compiled;
  }

  function normalizeLight(l) {
    var src = l || {};
    var rad = Number(src.radius) || Number(src.r) || 460;
    return {
      x: Number(src.x) || 0, y: Number(src.y) || 0, z: Number(src.z) || 72,
      radius: rad, r: rad, intensity: Number(src.intensity) || 1.0,
      color: src.color || "#fbbf24", flicker: Boolean(src.flicker),
    };
  }

  function normalizeRoomScene(input) {
    var s = input || {}, map = s.map || s;
    var rawLights = Array.isArray(map.lights) ? map.lights : (Array.isArray(s.worldLights) ? s.worldLights : []);
    var lights = [];
    for (var i = 0; i < rawLights.length; i += 1) lights.push(normalizeLight(rawLights[i]));
    var doors = typeof s.doors === "number" ? (s.doors & 15) : (typeof map.doors === "number" ? (map.doors & 15) : 15);
    var mode = s.mode || (Array.isArray(s.meshes) ? "metric3d" : (s.bgImg || s.bgUrl ? "vision275d" : "modular25d"));
    return {
      id: s.id || map.id || "room", mode: mode, doors: doors,
      walkBounds: s.walkBounds || map.walkBounds || { minX: 120, maxX: 1800, minY: 160, maxY: 960, roomW: WORLD_W, roomH: WORLD_H },
      grid: s.grid || map.grid || null, lights: lights,
      standees: Array.isArray(s.standees) ? s.standees : (Array.isArray(s.props) ? s.props : []),
      source: s.source || mode,
    };
  }

  var _registeredDungeonBuilder = null;

  function registerDungeonBuilder(fn) {
    if (typeof fn === "function") _registeredDungeonBuilder = fn;
  }

  function buildDungeonCellSpec(rm, g, opts) {
    if (typeof _registeredDungeonBuilder === "function") {
      return _registeredDungeonBuilder(rm, g, opts);
    }
    var doors = (rm && typeof rm.doors === "number") ? (rm.doors & 15) : 15;
    var spec = {
      id: "dungeon-f" + ((g && g.floorNum) || 1) + "-" + ((rm && rm.archetype) || "cell"),
      archetype: (rm && rm.archetype) || "transit_plaza",
      title: "DUNGEON CELL",
      doors: doors,
      walkBoundsM: { minX: -16.2, maxX: 16.2, minZ: -7.1, maxZ: 7.4 },
      camera: { pitchDeg: 28, vFovDeg: 34, landscapeWidthM: 21.0, portraitWidthM: 12.6, minTargetZ: -3.0, maxTargetZ: 3.4 },
      groundZones: [],
      meshes: [makeBox("floor-fb", "ground", -18, -0.4, -8.5, 18, 0, 8.8, { textureKey: "dungeon-brick-moss", color: [0.46, 0.44, 0.42] })],
      decals: [], standees: [], lights: [{ x: 0, y: 3.6, z: 0, color: [1.0, 0.84, 0.54], radius: 14, intensity: 1.25 }],
    };
    var compiled = compileMetricScene(spec);
    compiled.audit = auditMetricScene(compiled);
    compiled.worldLights = spec.lights.map(function (l) {
      var pt = metersToWorld(l.x, l.y, l.z);
      var hex = l.color.map(function (c) { return ("0" + Math.round(c * 255).toString(16)).slice(-2); }).join("");
      var radPx = l.radius * PX_PER_M;
      return { x: pt.wx, y: pt.wy, z: pt.wz, radius: radPx, r: radPx, intensity: l.intensity, color: "#" + hex };
    });
    return compiled;
  }

  return {
    WORLD_W: WORLD_W, WORLD_H: WORLD_H, PX_PER_M: PX_PER_M, SCENE_W_M: SCENE_W_M, SCENE_D_M: SCENE_D_M,
    MARCY_HEIGHT_M: MARCY_HEIGHT_M, ARTHUR_HEIGHT_M: ARTHUR_HEIGHT_M, SWEEPER_HEIGHT_M: SWEEPER_HEIGHT_M,
    makeBox: makeBox,
    worldToMeters: worldToMeters, metersToWorld: metersToWorld, normalizeLight: normalizeLight,
    normalizeRoomScene: normalizeRoomScene, compileMetricScene: compileMetricScene,
    auditMetricScene: auditMetricScene, buildFloor0BostonSpec: buildFloor0BostonSpec,
    buildDungeonCellSpec: buildDungeonCellSpec, registerDungeonBuilder: registerDungeonBuilder,
  };
});
