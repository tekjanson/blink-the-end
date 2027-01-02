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

  function addStreetBase(meshes, decals, lights, opts) {
    var o = opts || {};
    meshes.push(makeBox("road-main", "ground", -34, -0.30, 0.2, 34, 0.0, 5.4, { textureKey: "road-asphalt-dashes", color: [0.24, 0.25, 0.28], repeatU: 9, repeatV: 1, label: "Road 0.0m" }));
    meshes.push(makeBox("sidewalk-north", "sidewalk", -34, -0.30, -5.2, 34, 0.18, 0.2, { textureKey: "sidewalk-brick", color: [0.56, 0.44, 0.37], repeatU: 17, repeatV: 1.5, sideWalk: true, label: "Sidewalk +0.18m" }));
    meshes.push(makeBox("curb-north", "curb", -34, 0.0, 0.02, 34, 0.19, 0.24, { textureKey: "granite-curb", color: [0.64, 0.62, 0.59], repeatU: 28, repeatV: 1 }));
    meshes.push(makeBox("sidewalk-south", "sidewalk", -34, -0.30, 5.4, 34, 0.18, 9.6, { textureKey: "sidewalk-brick", color: [0.52, 0.41, 0.34], repeatU: 17, repeatV: 1.2, sideWalk: true }));
    meshes.push(makeBox("curb-south", "curb", -34, 0.0, 5.36, 34, 0.19, 5.58, { textureKey: "granite-curb", color: [0.62, 0.60, 0.57], repeatU: 28, repeatV: 1 }));
    meshes.push(makeBox("wall-south-low", "wall", -34, 0.18, 8.6, 34, 0.72, 9.2, { textureKey: "granite-curb", color: [0.32, 0.27, 0.25], repeatU: 22, repeatV: 0.5 }));
    // Tall North Boston brownstone facade wall (split open when doors & 1 crossing exists)
    if (!o.skipNorthWall) {
      var nb = { textureKey: "brownstone-facade", color: [0.58, 0.30, 0.24], repeatU: 8.5, repeatV: 1.0, label: "Brownstone 6.0m" };
      var nc = { textureKey: "granite-curb", color: [0.46, 0.43, 0.40], repeatU: 22, repeatV: 0.5 };
      if (o.openNorth) {
        var nbW = Object.assign({}, nb, { repeatU: 3.8 }), ncW = Object.assign({}, nc, { repeatU: 10 });
        meshes.push(makeBox("wall-north-w", "wall", -34, 0.18, -6.2, -3.4, 6.2, -5.0, nbW), makeBox("wall-north-e", "wall", 3.4, 0.18, -6.2, 34, 6.2, -5.0, nbW));
        meshes.push(makeBox("cornice-w", "trim", -34, 6.05, -6.3, -3.4, 6.45, -4.78, ncW), makeBox("cornice-e", "trim", 3.4, 6.05, -6.3, 34, 6.45, -4.78, ncW));
      } else {
        meshes.push(makeBox("wall-north-brownstone", "wall", -34, 0.18, -6.2, 34, 6.2, -5.0, nb));
        meshes.push(makeBox("wall-north-cornice", "trim", -34, 6.05, -6.3, 34, 6.45, -4.78, nc));
      }
    }
    // Fallen autumn leaf patches along curbs
    decals.push({ key: "decal-leaves", x: -13.0, y: 0.19, z: -0.35, w: 2.3, d: 1.5, alpha: 0.90 });
    decals.push({ key: "decal-leaves", x: -2.2, y: 0.015, z: 0.85, w: 2.1, d: 1.4, alpha: 0.85 });
    decals.push({ key: "decal-leaves", x: 10.6, y: 0.19, z: -0.38, w: 2.4, d: 1.5, alpha: 0.92 });
    decals.push({ key: "decal-puddle", x: 4.5, y: 0.014, z: 3.1, w: 3.0, d: 1.9, alpha: 0.66 });
    void lights;
  }

  function buildFloor0BostonSpec(archetype, doorMask) {
    var arch = archetype || "oak_home";
    var meshes = [];
    var decals = [];
    var standees = [];
    var lights = [];
    var groundZones = [];
    var doors = 10;
    var walk = { minX: -16.8, maxX: 16.8, minZ: -4.1, maxZ: 6.4 };
    var title = "OAK STREET HOME";

    if (arch === "oak_home") {
      doors = 2; title = "OAK STREET — HOME";
      groundZones = [{ x0: -25, x1: 25, z0: -10, z1: 0.2, y: 0.18 }, { x0: -25, x1: 25, z0: 5.4, z1: 12, y: 0.18 }];
      addStreetBase(meshes, decals, lights);
      standees.push(
        { id: "oak-door", key: "front-oak-door", kind: "landmark", label: "Oak St #14", x: -9.2, z: -4.78, height_m: 3.55, aspect: 0.715, projection: "front_0deg", solidW_m: 2.4, solidD_m: 0.6, noShadow: true },
        { id: "cookie-tin", key: "front-cookie-tin", kind: "prop", label: "Cookie Tin 0.4m", x: -8.9, z: -3.45, height_m: 0.42, aspect: 1.662, projection: "front_0deg", solidW_m: 0, solidD_m: 0 },
        { id: "home-bench", key: "front-park-bench", kind: "prop", label: "Bench 0.95m", x: 1.2, z: -3.75, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "lamp-nw", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: -3.0, z: -0.55, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "lamp-ne", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: 8.6, z: -0.55, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "lamp-se", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: 8.6, z: 6.10, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -9.0, y: 2.3, z: -4.2, color: [1.0, 0.78, 0.42], radius: 9.0, intensity: 1.25 }, { x: -3.0, y: 3.1, z: -0.55, color: [1.0, 0.76, 0.38], radius: 10.0, intensity: 1.1 }, { x: 8.6, y: 3.1, z: -0.55, color: [1.0, 0.76, 0.38], radius: 10.0, intensity: 1.1 });
      decals.push({ key: "decal-grate", x: -5.2, y: 0.015, z: 0.9, w: 1.8, d: 1.2, alpha: 0.9 });
    } else if (arch === "oak_avenue") {
      doors = 10; title = "OAK STREET AVENUE";
      groundZones = [{ x0: -25, x1: 25, z0: -10, z1: 0.2, y: 0.18 }, { x0: -25, x1: 25, z0: 5.4, z1: 12, y: 0.18 }];
      addStreetBase(meshes, decals, lights);
      standees.push(
        { id: "ave-bench", key: "front-park-bench", kind: "prop", label: "Bench 0.95m", x: -7.8, z: -3.75, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "ave-barrier", key: "prop-jersey-barrier", kind: "prop", label: "Barrier 1.0m", x: 6.8, z: 2.2, height_m: 1.00, aspect: 1.95, projection: "front_0deg", solidW_m: 2.0, solidD_m: 0.68 },
        { id: "ave-crate-deco", key: "prop-salvage-crate", kind: "prop", label: "Crate 0.85m", x: -2.0, z: -2.75, height_m: 0.85, aspect: 1.12, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.85 },
        { id: "ave-drum-deco", key: "prop-fuel-drum", kind: "prop", label: "Drum 0.95m", x: 8.6, z: -2.85, height_m: 0.95, aspect: 0.72, projection: "front_0deg", solidW_m: 0.72, solidD_m: 0.72 },
        { id: "lamp-1", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: -11.8, z: -0.55, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "lamp-2", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: 1.2, z: -0.55, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "lamp-3", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: 11.4, z: 6.10, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -11.8, y: 3.1, z: -0.55, color: [1.0, 0.76, 0.38], radius: 10.0, intensity: 1.1 }, { x: 1.2, y: 3.1, z: -0.55, color: [1.0, 0.76, 0.38], radius: 10.0, intensity: 1.1 }, { x: 11.4, y: 3.1, z: 6.10, color: [1.0, 0.74, 0.36], radius: 9.5, intensity: 1.0 });
      decals.push({ key: "decal-grate", x: -0.6, y: 0.015, z: 2.8, w: 2.0, d: 1.35, alpha: 0.9 });
    } else if (arch === "charles_bridge") {
      doors = 10;
      title = "CHARLES RIVER FOOTBRIDGE";
      walk = { minX: -16.8, maxX: 16.8, minZ: -3.2, maxZ: 4.5 };
      groundZones = [];
      // Depressed shimmering Charles River water below bridge deck
      meshes.push(makeBox("river-water", "water", -26, -1.8, -14, 26, -1.35, 14, {
        textureKey: "river-water",
        color: [0.16, 0.30, 0.42],
        repeatU: 10, repeatV: 5, wave: true, label: "River -1.4m",
      }));
      // Far Boston autumn skyline embankment beyond river
      meshes.push(makeBox("far-embankment", "wall", -26, -1.35, -11.8, 26, 0.35, -9.8, {
        textureKey: "granite-curb",
        color: [0.42, 0.40, 0.38],
        repeatU: 14, repeatV: 1,
      }));
      meshes.push(makeBox("far-skyline", "wall", -26, 0.35, -13.0, 26, 5.2, -11.4, {
        textureKey: "brownstone-facade",
        color: [0.36, 0.28, 0.28],
        repeatU: 7.0, repeatV: 1.0,
      }));
      // Raised granite bridge deck spanning river
      meshes.push(makeBox("bridge-deck", "ground", -22, -0.45, -4.0, 22, 0.0, 5.2, {
        textureKey: "sidewalk-brick",
        color: [0.56, 0.49, 0.43],
        repeatU: 10, repeatV: 2.2, label: "Bridge 0.0m",
      }));
      // Stone bridge piers dropping into river
      meshes.push(makeBox("pier-w", "pillar", -10.5, -1.7, -4.2, -8.8, -0.45, 5.4, { textureKey: "granite-curb", color: [0.44, 0.42, 0.40], repeatU: 1, repeatV: 1 }));
      meshes.push(makeBox("pier-c", "pillar", -0.8, -1.7, -4.2, 0.8, -0.45, 5.4, { textureKey: "granite-curb", color: [0.44, 0.42, 0.40], repeatU: 1, repeatV: 1 }));
      meshes.push(makeBox("pier-e", "pillar", 8.8, -1.7, -4.2, 10.5, -0.45, 5.4, { textureKey: "granite-curb", color: [0.44, 0.42, 0.40], repeatU: 1, repeatV: 1 }));
      // North & South 0.95m granite + wrought-iron parapets spanning full bridge
      meshes.push(makeBox("parapet-north-base", "wall", -22, 0.0, -4.15, 22, 0.45, -3.65, { textureKey: "granite-curb", color: [0.56, 0.54, 0.51], repeatU: 16, repeatV: 0.4 }));
      meshes.push(makeBox("parapet-north-rail", "railing", -22, 0.45, -4.00, 22, 0.98, -3.80, { textureKey: "iron-railing", color: [0.22, 0.25, 0.26], repeatU: 20, repeatV: 0.6 }));
      meshes.push(makeBox("parapet-south-base", "wall", -22, 0.0, 4.85, 22, 0.45, 5.30, { textureKey: "granite-curb", color: [0.52, 0.50, 0.48], repeatU: 16, repeatV: 0.4 }));
      // Old Arthur NPC — STRICT 1.80m human scale (standing upright on bridge!)
      standees.push({
        id: "arthur-npc", key: "prop-arthur-npc", kind: "humanoid", role: "npc", label: "Arthur 1.80m",
        x: -5.2, z: -0.6, height_m: ARTHUR_HEIGHT_M, aspect: 0.449, projection: "front_0deg",
        solidW_m: 0.85, solidD_m: 0.65,
      });
      standees.push({
        id: "bridge-bench", key: "front-park-bench", kind: "prop", label: "Bench 0.95m",
        x: -1.6, z: -2.95, height_m: 0.95, aspect: 1.719, projection: "front_0deg",
        solidW_m: 1.75, solidD_m: 0.65,
      });
      standees.push({ id: "blamp-1", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: -11.0, z: -3.25, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 });
      standees.push({ id: "blamp-2", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: 1.5, z: -3.25, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 });
      standees.push({ id: "blamp-3", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: 11.2, z: -3.25, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 });
      lights.push({ x: -11.0, y: 3.1, z: -3.25, color: [1.0, 0.78, 0.44], radius: 10.0, intensity: 1.2 });
      lights.push({ x: -5.2, y: 2.8, z: -0.6, color: [1.0, 0.85, 0.52], radius: 8.5, intensity: 0.95 });
      lights.push({ x: 1.5, y: 3.1, z: -3.25, color: [1.0, 0.78, 0.44], radius: 10.0, intensity: 1.2 });
      lights.push({ x: 11.2, y: 3.1, z: -3.25, color: [1.0, 0.78, 0.44], radius: 10.0, intensity: 1.2 });
      decals.push({ key: "decal-leaves", x: -8.0, y: 0.015, z: -2.6, w: 2.1, d: 1.4, alpha: 0.85 });
      decals.push({ key: "decal-leaves", x: 5.8, y: 0.015, z: 3.5, w: 2.2, d: 1.4, alpha: 0.88 });
    } else if (arch === "tower_gate") {
      doors = 8;
      title = "STEWARD TOWER GATE";
      walk = { minX: -16.8, maxX: 16.8, minZ: -1.6, maxZ: 6.2 };
      groundZones = [
        { x0: -25, x1: 25, z0: -10, z1: 0.2, y: 0.18 },
        { x0: -25, x1: 25, z0: 5.4, z1: 12, y: 0.18 },
      ];
      addStreetBase(meshes, decals, lights, { skipNorthWall: true });
      // Granite entrance courtyard apron leading up to the arched gate
      meshes.push(makeBox("tower-plaza", "ground", -22, -0.26, -3.0, 22, 0.185, 0.2, {
        textureKey: "sidewalk-brick",
        color: [0.49, 0.46, 0.43],
        repeatU: 11, repeatV: 1.5, sideWalk: true, label: "Tower Plaza +0.18m",
      }));
      // FULL-SPAN North-Facing Steward Tower Brick Wall (West edge -22 -> East edge +22, opening [2.8, 7.6])
      meshes.push(makeBox("wall-gate-west", "gate_wall", -22.0, 0.18, -3.45, 2.8, 3.85, -2.55, {
        textureKey: "plain-brick",
        color: [0.58, 0.30, 0.24],
        repeatU: 6.5, repeatV: 1.0, label: "Gate Wall W",
      }));
      meshes.push(makeBox("wall-gate-east", "gate_wall", 7.6, 0.18, -3.45, 22.0, 3.85, -2.55, {
        textureKey: "plain-brick",
        color: [0.58, 0.30, 0.24],
        repeatU: 3.8, repeatV: 1.0, label: "Gate Wall E",
      }));
      // Crisp granite coping cap along top of both wall wings (zero roof windows!)
      meshes.push(makeBox("wall-cap-west", "trim", -22.0, 3.85, -3.55, 2.9, 4.10, -2.42, {
        textureKey: "granite-curb", color: [0.62, 0.59, 0.55], repeatU: 10, repeatV: 0.4,
      }));
      meshes.push(makeBox("wall-cap-east", "trim", 7.5, 3.85, -3.55, 22.0, 4.10, -2.42, {
        textureKey: "granite-curb", color: [0.62, 0.59, 0.55], repeatU: 6, repeatV: 0.4,
      }));
      // Overhead tower facade looming behind the open wrought-iron gate
      meshes.push(makeBox("tower-courtyard-floor", "ground", 2.0, -0.10, -10.5, 8.6, 0.18, -2.8, {
        textureKey: "granite-curb", color: [0.34, 0.33, 0.32], repeatU: 3, repeatV: 3,
      }));
      meshes.push(makeBox("tower-rear-facade", "wall", -22.0, 0.18, -9.8, 22.0, 8.8, -8.4, {
        textureKey: "brownstone-facade", color: [0.34, 0.29, 0.30], repeatU: 6.5, repeatV: 1.4, label: "Steward Tower",
      }));
      // Monumental straight-on 0° front gate centered flush across the 4.8m wall opening facing camera!
      standees.push({
        id: "steward-gate", key: "front-tower-gate", kind: "gate", label: "Gate 3.85m",
        x: 5.2, z: -2.40, height_m: 4.15, aspect: 1.084, projection: "front_0deg",
        solidW_m: 0, solidD_m: 0, noShadow: true,
      });
      standees.push({
        id: "gate-bench", key: "front-park-bench", kind: "prop", label: "Bench 0.95m",
        x: -3.8, z: -1.85, height_m: 0.95, aspect: 1.719, projection: "front_0deg",
        solidW_m: 1.75, solidD_m: 0.65,
      });
      standees.push({ id: "glamp-1", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: -8.6, z: -0.55, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 });
      standees.push({ id: "glamp-2", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: 0.6, z: -0.55, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 });
      standees.push({ id: "glamp-3", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: 9.8, z: -0.55, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 });
      lights.push({ x: 5.2, y: 3.2, z: -2.1, color: [1.0, 0.80, 0.44], radius: 12.0, intensity: 1.5 });
      lights.push({ x: 0.6, y: 3.1, z: -0.55, color: [1.0, 0.76, 0.38], radius: 10.0, intensity: 1.1 });
      lights.push({ x: 9.8, y: 3.1, z: -0.55, color: [1.0, 0.76, 0.38], radius: 10.0, intensity: 1.1 });
    }

    if (arch === "beacon_hill" || arch === "state_house") {
      var dome = arch === "state_house";
      title = dome ? "MASSACHUSETTS STATE HOUSE" : "BEACON HILL";
      doors = dome ? 12 : 6;
      addStreetBase(meshes, decals, lights);
      groundZones = [{ x0: -25, x1: 25, z0: -10, z1: 0.2, y: 0.18 }];
      if (dome) {
        var stone = { color: [0.85, 0.79, 0.65] };
        for (var n = -5; n <= 5; n += 2) meshes.push(makeBox("column" + n, "column", n - 0.23, 0, -4.9, n + 0.23, 4.6, -4.3, stone));
        meshes.push(makeBox("entablature", "facade", -6, 4.5, -5.5, 6, 5.2, -4.1, stone));
        for (var tier = 0; tier < 8; tier++) {
          var rad = 3.1 * Math.sqrt(1 - tier * tier / 64);
          meshes.push(makeBox("dome" + tier, "roof", -rad, 5.2 + tier * 0.33, -6 - rad * 0.56, rad, 5.53 + tier * 0.33, -6 + rad * 0.56, { color: [0.94, 0.67, 0.21] }));
        }
      }
      standees.push({ id: "hill-bench", key: "front-park-bench", kind: "prop", x: -5, z: -2, height_m: 0.95, aspect: 1.719, solidW_m: 1.75, solidD_m: 0.65 });
      lights.push({ x: 0, y: 4, z: -3, color: [1, 0.82, 0.52], radius: 12, intensity: 1.25 });
    }
    var hasN = typeof doorMask === "number" && (doorMask & 1);
    if (arch === "back_bay") {
      doors = 14; title = "BACK BAY BOULEVARD";
      groundZones = [{ x0: -25, x1: 25, z0: -10, z1: 0.2, y: 0.18 }, { x0: -25, x1: 25, z0: 5.4, z1: 12, y: 0.18 }];
      addStreetBase(meshes, decals, lights, { openNorth: hasN });
      standees.push(
        { id: "bb-bench", key: "front-park-bench", kind: "prop", label: "Bench", x: -7.5, z: -3.6, height_m: 0.95, aspect: 1.719, solidW_m: 1.75, solidD_m: 0.65 },
        { id: "bb-crate", key: "prop-salvage-crate", kind: "prop", label: "Crate", x: 7.4, z: -2.8, height_m: 0.85, aspect: 1.12, solidW_m: 0.95, solidD_m: 0.85 },
        { id: "bb-l1", key: "prop-lamp-post", kind: "prop", x: -10.5, z: -0.55, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 },
        { id: "bb-l2", key: "prop-lamp-post", kind: "prop", x: 2.2, z: -0.55, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 },
        { id: "bb-l3", key: "prop-lamp-post", kind: "prop", x: 10.5, z: 6.1, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -10.5, y: 3.1, z: -0.55, color: [1, 0.78, 0.42], radius: 11, intensity: 1.25 }, { x: 2.2, y: 3.1, z: -0.55, color: [1, 0.78, 0.42], radius: 11, intensity: 1.25 }, { x: 10.5, y: 3.1, z: 6.1, color: [1, 0.74, 0.38], radius: 10, intensity: 1.1 });
    } else if (arch === "boston_common") {
      doors = 14; title = "BOSTON COMMON";
      groundZones = [{ x0: -25, x1: 25, z0: -10, z1: -0.4, y: 0.14 }, { x0: -25, x1: 25, z0: 5.2, z1: 12, y: 0.14 }];
      meshes.push(
        makeBox("common-lawn-n", "ground", -22, -0.3, -10, 22, 0.14, -0.4, { textureKey: "granite-curb", color: [0.22, 0.34, 0.22], repeatU: 8, repeatV: 3 }),
        makeBox("common-path", "ground", -22, -0.3, -0.4, 22, 0.0, 5.2, { textureKey: "sidewalk-brick", color: [0.58, 0.46, 0.38], repeatU: 12, repeatV: 2 }),
        makeBox("common-lawn-s", "ground", -22, -0.3, 5.2, 22, 0.14, 10, { textureKey: "granite-curb", color: [0.20, 0.31, 0.20], repeatU: 8, repeatV: 2 }),
        makeBox("common-fence", "railing", -22, 0.14, -7.4, 22, 1.05, -7.1, { textureKey: "iron-railing", color: [0.20, 0.24, 0.24], repeatU: 18, repeatV: 0.6 })
      );
      standees.push(
        { id: "cm-b1", key: "front-park-bench", kind: "prop", x: -6.5, z: -1.6, height_m: 0.95, aspect: 1.719, solidW_m: 1.75, solidD_m: 0.65 },
        { id: "cm-b2", key: "front-park-bench", kind: "prop", x: 6.0, z: -1.6, height_m: 0.95, aspect: 1.719, solidW_m: 1.75, solidD_m: 0.65 },
        { id: "cm-l1", key: "prop-lamp-post", kind: "prop", x: -10, z: -0.9, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 },
        { id: "cm-l2", key: "prop-lamp-post", kind: "prop", x: 0, z: -0.9, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 },
        { id: "cm-l3", key: "prop-lamp-post", kind: "prop", x: 10, z: -0.9, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -10, y: 3.1, z: -0.9, color: [1, 0.84, 0.50], radius: 11, intensity: 1.25 }, { x: 0, y: 3.1, z: -0.9, color: [1, 0.84, 0.50], radius: 12, intensity: 1.35 }, { x: 10, y: 3.1, z: -0.9, color: [1, 0.84, 0.50], radius: 11, intensity: 1.25 });
      decals.push({ key: "decal-leaves", x: -4.2, y: 0.015, z: 1.2, w: 2.5, d: 1.6, alpha: 0.9 }, { key: "decal-leaves", x: 4.5, y: 0.015, z: 3.6, w: 2.4, d: 1.5, alpha: 0.88 });
    } else if (arch === "harborwalk") {
      doors = 12; title = "BOSTON HARBORWALK"; walk = { minX: -16.8, maxX: 16.4, minZ: -3.4, maxZ: 5.8 };
      meshes.push(
        makeBox("harbor-water", "water", -24, -1.8, -14, 28, -1.25, 12, { textureKey: "river-water", color: [0.13, 0.28, 0.42], repeatU: 11, repeatV: 5, wave: true }),
        makeBox("harbor-pier", "ground", -22, -0.45, -4.2, 20, 0.0, 6.6, { textureKey: "sidewalk-brick", color: [0.54, 0.48, 0.43], repeatU: 10, repeatV: 2.6 }),
        makeBox("harbor-rail-n", "railing", -22, 0.0, -4.2, 20, 1.0, -3.85, { textureKey: "iron-railing", color: [0.22, 0.25, 0.27], repeatU: 20, repeatV: 0.6 }),
        makeBox("harbor-rail-e", "railing", 19.6, 0.0, -4.2, 20, 1.0, 6.6, { textureKey: "iron-railing", color: [0.22, 0.25, 0.27], repeatU: 5, repeatV: 0.6 })
      );
      standees.push(
        { id: "hb-bench", key: "front-park-bench", kind: "prop", x: -3.5, z: -2.8, height_m: 0.95, aspect: 1.719, solidW_m: 1.75, solidD_m: 0.65 },
        { id: "hb-drum", key: "prop-fuel-drum", kind: "prop", x: 11.2, z: -2.6, height_m: 0.95, aspect: 0.72, solidW_m: 0.72, solidD_m: 0.72 },
        { id: "hb-l1", key: "prop-lamp-post", kind: "prop", x: -10.5, z: -3.3, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 },
        { id: "hb-l2", key: "prop-lamp-post", kind: "prop", x: 4.5, z: -3.3, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -10.5, y: 3.1, z: -3.3, color: [0.68, 0.88, 1.0], radius: 11, intensity: 1.2 }, { x: 4.5, y: 3.1, z: -3.3, color: [1.0, 0.80, 0.44], radius: 12, intensity: 1.35 });
    } else if (arch === "south_station") {
      doors = 3; title = "SOUTH STATION CONCOURSE";
      groundZones = [{ x0: -25, x1: 25, z0: -10, z1: 0.2, y: 0.18 }];
      addStreetBase(meshes, decals, lights, { openNorth: hasN });
      for (var cp = -8; cp <= 8; cp += 8) meshes.push(makeBox("ss-col" + cp, "column", cp - 0.5, 0.18, -4.6, cp + 0.5, 4.9, -3.6, { textureKey: "granite-curb", color: [0.68, 0.65, 0.58], repeatU: 1, repeatV: 2 }));
      standees.push(
        { id: "ss-bench", key: "front-park-bench", kind: "prop", x: -3.8, z: -2.0, height_m: 0.95, aspect: 1.719, solidW_m: 1.75, solidD_m: 0.65 },
        { id: "ss-crate", key: "prop-salvage-crate", kind: "prop", x: 5.5, z: -2.5, height_m: 0.85, aspect: 1.12, solidW_m: 0.95, solidD_m: 0.85 },
        { id: "ss-l1", key: "prop-lamp-post", kind: "prop", x: -9.5, z: -0.55, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 },
        { id: "ss-l2", key: "prop-lamp-post", kind: "prop", x: 9.5, z: -0.55, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -9.5, y: 3.1, z: -0.55, color: [1, 0.78, 0.42], radius: 12, intensity: 1.3 }, { x: 0, y: 3.6, z: -2.2, color: [1, 0.86, 0.60], radius: 11, intensity: 1.1 }, { x: 9.5, y: 3.1, z: -0.55, color: [1, 0.78, 0.42], radius: 12, intensity: 1.3 });
    } else if (arch === "seaport_market") {
      doors = 9; title = "SEAPORT SALVAGE ROW";
      groundZones = [{ x0: -25, x1: 25, z0: -10, z1: 0.2, y: 0.18 }];
      addStreetBase(meshes, decals, lights, { openNorth: hasN });
      standees.push(
        { id: "sp-c1", key: "prop-salvage-crate", kind: "prop", x: -6.8, z: -2.7, height_m: 0.85, aspect: 1.12, solidW_m: 0.95, solidD_m: 0.85 },
        { id: "sp-d1", key: "prop-fuel-drum", kind: "prop", x: -4.8, z: -2.7, height_m: 0.95, aspect: 0.72, solidW_m: 0.72, solidD_m: 0.72 },
        { id: "sp-bar", key: "prop-jersey-barrier", kind: "prop", x: 6.4, z: 2.3, height_m: 1.0, aspect: 1.95, solidW_m: 2.0, solidD_m: 0.68 },
        { id: "sp-l1", key: "prop-lamp-post", kind: "prop", x: -10, z: -0.55, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 },
        { id: "sp-l2", key: "prop-lamp-post", kind: "prop", x: 4, z: -0.55, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -10, y: 3.1, z: -0.55, color: [1, 0.72, 0.36], radius: 11, intensity: 1.25 }, { x: 4, y: 3.1, z: -0.55, color: [1, 0.72, 0.36], radius: 12, intensity: 1.35 });
    }
    if (typeof doorMask === "number") doors = doorMask & 15;
    var compiled = compileMetricScene({
      id: "f0-" + arch,
      archetype: arch,
      title: title,
      doors: doors,
      walkBoundsM: walk,
      groundZones: groundZones,
      meshes: meshes,
      decals: decals,
      standees: standees,
      lights: lights,
      theme: {
        skyTop: arch === "charles_bridge" ? [0.14, 0.22, 0.34] : [0.18, 0.20, 0.30],
        skyHorizon: arch === "charles_bridge" ? [0.64, 0.45, 0.32] : [0.60, 0.40, 0.28],
        fogColor: arch === "charles_bridge" ? [0.34, 0.30, 0.32] : [0.34, 0.26, 0.24],
        fogNear: 20,
        fogFar: 54,
        sunDir: [-0.46, 0.70, 0.54],
        sunColor: [1.0, 0.86, 0.66],
        ambientSky: [0.46, 0.50, 0.62],
        ambientGround: [0.24, 0.19, 0.17],
      },
    });
    compiled.audit = auditMetricScene(compiled);
    compiled.worldLights = lights.map(function (l) {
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
