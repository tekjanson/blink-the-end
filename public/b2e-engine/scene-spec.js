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

  function defaultGroundY(zones, x, z) {
    if (!zones || !zones.length) return 0;
    for (var i = 0; i < zones.length; i += 1) {
      var zn = zones[i];
      if (x >= zn.x0 && x <= zn.x1 && z >= zn.z0 && z <= zn.z1) return zn.y;
    }
    return 0;
  }

  function compileMetricScene(spec) {
    var s = spec || {};
    var zones = Array.isArray(s.groundZones) ? s.groundZones.slice() : [];
    var groundYAt = typeof s.groundYAt === "function"
      ? s.groundYAt
      : function (x, z) { return defaultGroundY(zones, x, z); };

    var meshes = Array.isArray(s.meshes) ? s.meshes.slice() : [];
    var lights = Array.isArray(s.lights) ? s.lights.slice() : [];
    var decals = Array.isArray(s.decals) ? s.decals.slice() : [];
    var rawStandees = Array.isArray(s.standees) ? s.standees : [];
    var standees = [];
    var pillars = [];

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
    var i;
    for (i = 0; i < data.length; i += 1) data[i] = 1;
    markGridRectWorld(data, 0, 0, WORLD_W, wb.minY, 0);
    markGridRectWorld(data, 0, wb.maxY, WORLD_W, WORLD_H, 0);
    markGridRectWorld(data, 0, 0, wb.minX, WORLD_H, 0);
    markGridRectWorld(data, wb.maxX, 0, WORLD_W, WORLD_H, 0);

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
      doors: doors,
      camera: s.camera || {
        pitchDeg: 36,
        vFovDeg: 36,
        landscapeWidthM: 19.5,
        portraitWidthM: 13.5,
      },
      bounds: { wM: SCENE_W_M, dM: SCENE_D_M },
      pxPerM: PX_PER_M,
    };
  }

  function isHumanoid(st) {
    if (!st) return false;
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

    return {
      ok: errors.length === 0,
      errors: errors,
      warnings: warnings,
      stats: {
        meshes: meshes.length,
        standees: standees.length,
        solids: solids.length,
        lights: Array.isArray(compiled.lights) ? compiled.lights.length : 0,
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

  return {
    WORLD_W: WORLD_W, WORLD_H: WORLD_H, PX_PER_M: PX_PER_M, SCENE_W_M: SCENE_W_M, SCENE_D_M: SCENE_D_M,
    MARCY_HEIGHT_M: MARCY_HEIGHT_M, ARTHUR_HEIGHT_M: ARTHUR_HEIGHT_M, SWEEPER_HEIGHT_M: SWEEPER_HEIGHT_M,
    worldToMeters: worldToMeters, metersToWorld: metersToWorld, normalizeLight: normalizeLight,
    normalizeRoomScene: normalizeRoomScene, compileMetricScene: compileMetricScene,
    auditMetricScene: auditMetricScene, buildFloor0BostonSpec: buildFloor0BostonSpec,
  };
});
