(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.B2eDungeon3dBuilder = api;
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.dungeon3dBuilder = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function (root) {
  "use strict";

  // WebView 74 safe: strict ES5 syntax (var/function only, <= 550 LOC).
  // B2E Engine — Unified Metric 3D RNG Dungeon Cell Builder (Floors 1-10, 6 F1 Biomes).

  var BIOME_KEYS = [
    "sunken_atrium",
    "brick_arcade",
    "transit_vault",
    "flooded_boiler",
    "overgrown_courtyard",
    "security_concourse",
  ];

  var BIOME_THEMES = {
    sunken_atrium: {
      name: "SUNKEN ATRIUM",
      floorTex: "dungeon-slate-tile",
      wallTex: "limestone-ashlar",
      trimTex: "granite-curb",
      floorCol: [0.42, 0.50, 0.56],
      wallCol: [0.44, 0.48, 0.54],
      tint: [0.88, 0.98, 1.06],
      accent: [0.36, 0.90, 0.84],
      skyTop: [0.08, 0.14, 0.22],
      skyHorizon: [0.24, 0.34, 0.42],
      fogColor: [0.16, 0.24, 0.30],
      ambSky: [0.44, 0.54, 0.64],
      ambGnd: [0.18, 0.22, 0.26],
      keyLight: [0.86, 0.92, 0.72],
      lampKey: "prop-cobble-gaslamp",
      puddleAlpha: 0.56,
    },
    brick_arcade: {
      name: "BRICK ARCADE",
      floorTex: "dungeon-brick-moss",
      wallTex: "brownstone-facade",
      trimTex: "sidewalk-brick",
      floorCol: [0.58, 0.42, 0.34],
      wallCol: [0.60, 0.33, 0.26],
      tint: [1.04, 0.94, 0.86],
      accent: [0.98, 0.76, 0.22],
      skyTop: [0.12, 0.13, 0.22],
      skyHorizon: [0.42, 0.28, 0.22],
      fogColor: [0.24, 0.18, 0.17],
      ambSky: [0.48, 0.46, 0.56],
      ambGnd: [0.26, 0.19, 0.16],
      keyLight: [1.0, 0.78, 0.42],
      lampKey: "prop-cobble-gaslamp",
      puddleAlpha: 0.36,
    },
    transit_vault: {
      name: "TRANSIT VAULT",
      floorTex: "security-concrete",
      wallTex: "dungeon-slate-tile",
      trimTex: "granite-curb",
      floorCol: [0.42, 0.46, 0.52],
      wallCol: [0.36, 0.41, 0.48],
      tint: [0.88, 0.94, 1.04],
      accent: [0.96, 0.80, 0.16],
      skyTop: [0.08, 0.12, 0.22],
      skyHorizon: [0.22, 0.28, 0.40],
      fogColor: [0.16, 0.20, 0.28],
      ambSky: [0.42, 0.48, 0.62],
      ambGnd: [0.19, 0.20, 0.24],
      keyLight: [1.0, 0.82, 0.46],
      lampKey: "prop-lamp-post",
      puddleAlpha: 0.40,
    },
    flooded_boiler: {
      name: "FLOODED BOILER",
      floorTex: "foundry-steel-grate",
      wallTex: "plain-brick",
      trimTex: "foundry-steel-grate",
      floorCol: [0.54, 0.38, 0.30],
      wallCol: [0.54, 0.29, 0.22],
      tint: [1.04, 0.90, 0.84],
      accent: [0.98, 0.56, 0.22],
      skyTop: [0.15, 0.10, 0.10],
      skyHorizon: [0.44, 0.24, 0.16],
      fogColor: [0.26, 0.17, 0.14],
      ambSky: [0.50, 0.38, 0.34],
      ambGnd: [0.26, 0.17, 0.13],
      keyLight: [1.0, 0.62, 0.28],
      lampKey: "prop-lamp-post",
      puddleAlpha: 0.68,
    },
    overgrown_courtyard: {
      name: "OVERGROWN COURTYARD",
      floorTex: "dungeon-brick-moss",
      wallTex: "abandoned-facade",
      trimTex: "park-grass",
      floorCol: [0.48, 0.52, 0.42],
      wallCol: [0.50, 0.42, 0.36],
      tint: [0.90, 1.04, 0.90],
      accent: [0.56, 0.92, 0.64],
      skyTop: [0.10, 0.16, 0.22],
      skyHorizon: [0.34, 0.38, 0.30],
      fogColor: [0.20, 0.25, 0.21],
      ambSky: [0.46, 0.54, 0.52],
      ambGnd: [0.22, 0.24, 0.18],
      keyLight: [0.96, 0.86, 0.54],
      lampKey: "prop-cobble-gaslamp",
      puddleAlpha: 0.38,
    },
    security_concourse: {
      name: "SECURITY CONCOURSE",
      floorTex: "security-concrete",
      wallTex: "dungeon-slate-tile",
      trimTex: "dungeon-slate-tile",
      floorCol: [0.40, 0.44, 0.52],
      wallCol: [0.36, 0.40, 0.48],
      tint: [0.86, 0.92, 1.06],
      accent: [0.26, 0.78, 0.98],
      skyTop: [0.07, 0.10, 0.19],
      skyHorizon: [0.18, 0.26, 0.40],
      fogColor: [0.14, 0.18, 0.28],
      ambSky: [0.40, 0.48, 0.64],
      ambGnd: [0.18, 0.19, 0.25],
      keyLight: [0.76, 0.88, 1.0],
      lampKey: "prop-lamp-post",
      puddleAlpha: 0.34,
    },
  };

  var FLOOR_THEMES = {
    1: {
      name: "STALLED COURTYARDS",
      useBiomeMaterials: true,
      floorTex: "dungeon-brick-moss", wallTex: "brownstone-facade", trimTex: "dungeon-slate-tile",
      floorCol: [0.54, 0.44, 0.38], wallCol: [0.56, 0.34, 0.28],
      skyTop: [0.11, 0.14, 0.22], skyHorizon: [0.38, 0.27, 0.22], fogColor: [0.22, 0.18, 0.18],
      ambSky: [0.46, 0.48, 0.58], ambGnd: [0.24, 0.19, 0.16], keyLight: [1.0, 0.78, 0.42],
      signatureProp: "prop-transit-kiosk",
    },
    2: {
      name: "SKYBRIDGE STEEL",
      openNorthSky: true,
      northBackdrop: { key: "front-skybridge-horizon", z: -10.6, height_m: 10.6, aspect: 2.1, spanX: 21.8, label: "Skybridge Horizon" },
      floorTex: "foundry-steel-grate", wallTex: "dungeon-slate-tile", trimTex: "foundry-steel-grate",
      floorCol: [0.42, 0.48, 0.56], wallCol: [0.36, 0.42, 0.52],
      skyTop: [0.07, 0.12, 0.24], skyHorizon: [0.28, 0.36, 0.50], fogColor: [0.16, 0.22, 0.34],
      ambSky: [0.46, 0.54, 0.68], ambGnd: [0.18, 0.22, 0.28], keyLight: [0.96, 0.82, 0.48],
      signatureProp: "prop-steward-pylon",
    },
    3: {
      name: "BAY 3 FOUNDRY",
      openNorthSky: true,
      northBackdrop: { key: "front-foundry-smelter", z: -10.2, height_m: 10.4, aspect: 2.117, spanX: 21.8, label: "Foundry Smelter Wall" },
      floorTex: "foundry-steel-grate", wallTex: "dungeon-brick-moss", trimTex: "foundry-steel-grate",
      floorCol: [0.50, 0.35, 0.28], wallCol: [0.48, 0.26, 0.19],
      skyTop: [0.16, 0.08, 0.07], skyHorizon: [0.48, 0.20, 0.10], fogColor: [0.26, 0.14, 0.10],
      ambSky: [0.52, 0.34, 0.28], ambGnd: [0.28, 0.15, 0.11], keyLight: [1.0, 0.52, 0.18],
      signatureProp: "prop-foundry-furnace",
    },
    4: {
      name: "CRYO VAULT",
      floorTex: "cryo-panel-frost", wallTex: "cryo-panel-frost", trimTex: "dungeon-slate-tile",
      floorCol: [0.44, 0.60, 0.70], wallCol: [0.36, 0.52, 0.64],
      skyTop: [0.07, 0.16, 0.26], skyHorizon: [0.18, 0.38, 0.54], fogColor: [0.14, 0.26, 0.36],
      ambSky: [0.42, 0.62, 0.74], ambGnd: [0.16, 0.24, 0.32], keyLight: [0.46, 0.88, 1.0],
      signatureProp: "prop-cryo-pod",
    },
    5: {
      name: "MIRROR ARCHIVES",
      floorTex: "archive-parquet-stone", wallTex: "brownstone-carved", trimTex: "limestone-ashlar",
      floorCol: [0.62, 0.52, 0.38], wallCol: [0.56, 0.42, 0.34],
      skyTop: [0.13, 0.11, 0.19], skyHorizon: [0.42, 0.31, 0.22], fogColor: [0.24, 0.19, 0.17],
      ambSky: [0.52, 0.46, 0.42], ambGnd: [0.26, 0.20, 0.16], keyLight: [1.0, 0.82, 0.48],
      signatureProp: "prop-archive-shelf",
    },
    10: {
      name: "GLASS CONSERVATORY",
      floorTex: "conservatory-terrazzo", wallTex: "limestone-ashlar", trimTex: "park-grass",
      floorCol: [0.64, 0.68, 0.58], wallCol: [0.58, 0.60, 0.54],
      skyTop: [0.10, 0.22, 0.28], skyHorizon: [0.38, 0.54, 0.44], fogColor: [0.20, 0.30, 0.28],
      ambSky: [0.54, 0.68, 0.58], ambGnd: [0.24, 0.28, 0.24], keyLight: [0.82, 1.0, 0.74],
      signatureProp: "prop-conservatory-planter",
    },
  };

  function hash3(seed, x, y) {
    var h = (seed | 0) ^ Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }

  function mulCol(a, b) {
    return [
      Math.min(1, Math.max(0.05, a[0] * b[0])),
      Math.min(1, Math.max(0.05, a[1] * b[1])),
      Math.min(1, Math.max(0.05, a[2] * b[2])),
    ];
  }

  function resolveFloorTheme(floorNum) {
    var f = Math.max(1, Math.min(10, Math.round(Number(floorNum) || 1)));
    if (f === 6) return FLOOR_THEMES[2];
    if (f === 7) return FLOOR_THEMES[5];
    if (f === 8) return FLOOR_THEMES[3];
    if (f === 9) return FLOOR_THEMES[4];
    return FLOOR_THEMES[f] || FLOOR_THEMES[1];
  }

  function resolveBiomeKey(rm, seed) {
    if (rm && rm.biome && BIOME_THEMES[rm.biome]) return rm.biome;
    var arch = (rm && rm.archetype) || "";
    if (arch === "security_checkpoint" || arch === "relay_substation") return "security_concourse";
    if (arch === "fuel_depot" || arch === "forge_bay") return "flooded_boiler";
    if (arch === "triage_bay" || arch === "salvage_market") return "overgrown_courtyard";
    if (arch === "archive_study" || arch === "relic_alcove") return "sunken_atrium";
    if (arch === "transit_plaza") {
      return (((seed | 0) + ((rm && rm.x) || 0) + ((rm && rm.y) || 0)) & 1) ? "brick_arcade" : "transit_vault";
    }
    var idx = Math.abs(((rm && rm.x) || 0) * 5 + ((rm && rm.y) || 0) * 3 + ((seed | 0) & 7)) % BIOME_KEYS.length;
    return BIOME_KEYS[idx];
  }

  function resolveSceneSpec() {
    if (root && root.B2eSceneSpec) return root.B2eSceneSpec;
    if (typeof require === "function") {
      try { return require("./scene-spec"); } catch (_err) { return null; }
    }
    return null;
  }

  function addPerimeterWalls(makeBox, meshes, standees, lights, doors, doorsOpen, lockedMask, wlTex, trTex, wlCol, flCol, plCol, keyL, accCol, fNum, openNorthSky) {
    function addBars(id, x0, z0, x1, z1, h, alongX) {
      for (var k = 0; k < 5; k += 1) {
        var u = (k + 0.5) / 5;
        if (alongX) {
          meshes.push(makeBox(id + "-b" + k, "gate", x0 + (x1 - x0) * u - 0.08, 0, z0, x0 + (x1 - x0) * u + 0.08, h, z1, { textureKey: "iron-railing", color: [0.16, 0.19, 0.24] }));
        } else {
          meshes.push(makeBox(id + "-b" + k, "gate", x0, 0, z0 + (z1 - z0) * u - 0.08, x1, h, z0 + (z1 - z0) * u + 0.08, { textureKey: "iron-railing", color: [0.16, 0.19, 0.24] }));
        }
      }
      meshes.push(makeBox(id + "-seal", "trim", x0, h * 0.52, z0, x1, h * 0.52 + 0.16, z1, { color: [0.94, 0.26, 0.24], emissive: 0.78 }));
    }
    var nWallH = openNorthSky ? 1.18 : 4.7;

    // North perimeter wall (bit 1)
    if (doors & 1) {
      var nOpen = doorsOpen && !(lockedMask & 1);
      meshes.push(
        makeBox("wn-w", "wall", -18, 0, -8.6, -2.3, nWallH, -7.5, { textureKey: wlTex, color: wlCol, repeatU: 4.2, repeatV: openNorthSky ? 0.5 : 1.4 }),
        makeBox("wn-e", "wall", 2.3, 0, -8.6, 18, nWallH, -7.5, { textureKey: wlTex, color: wlCol, repeatU: 4.2, repeatV: openNorthSky ? 0.5 : 1.4 }),
        makeBox("wn-jw", "trim", -2.65, 0, -8.65, -2.2, openNorthSky ? 1.65 : 3.45, -7.35, { textureKey: "granite-curb", color: plCol }),
        makeBox("wn-je", "trim", 2.2, 0, -8.65, 2.65, openNorthSky ? 1.65 : 3.45, -7.35, { textureKey: "granite-curb", color: plCol }),
        makeBox("wn-cfl", "ground", -2.5, -0.35, -12.4, 2.5, 0, -7.4, { textureKey: trTex, color: mulCol(flCol, [0.72, 0.72, 0.74]), repeatU: 2.0, repeatV: 2.0 })
      );
      if (!openNorthSky) {
        meshes.push(
          makeBox("wn-hdr", "wall", -2.6, 3.35, -8.6, 2.6, 4.75, -7.45, { textureKey: "granite-curb", color: plCol, repeatU: 2.0, repeatV: 0.5 }),
          makeBox("wn-cbk", "wall", -2.9, 0, -12.6, 2.9, 4.3, -12.0, { textureKey: wlTex, color: mulCol(wlCol, [0.45, 0.45, 0.48]) })
        );
      }
      if (fNum === 1) {
        standees.push({
          id: "dn-arch", key: "front-north-gate-arch", kind: "landmark", label: "North Arch",
          x: 0, z: -7.42, height_m: 4.45, aspect: 1.149, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true,
        });
      }
      if (nOpen) {
        meshes.push(makeBox("wn-thr", "trim", -2.2, 0.005, -7.95, 2.2, 0.028, -7.1, { textureKey: trTex, color: mulCol(flCol, [1.14, 1.08, 0.94]), emissive: 0.06, repeatU: 2, repeatV: 0.6 }));
        lights.push({ x: 0, y: 2.9, z: -7.0, color: keyL, radius: 11.4, intensity: 1.42 });
      } else {
        addBars("wn-lock", -2.15, -7.95, 2.15, -7.75, openNorthSky ? 1.55 : 3.3, true);
      }
    } else {
      meshes.push(makeBox("wn-full", "wall", -18, 0, -8.6, 18, nWallH, -7.5, { textureKey: wlTex, color: wlCol, repeatU: 9.5, repeatV: openNorthSky ? 0.5 : 1.4 }));
    }
    meshes.push(makeBox("wn-corn", "trim", -18.1, nWallH - 0.05, -8.7, 18.1, nWallH + 0.30, -7.35, { textureKey: "granite-curb", color: plCol, repeatU: 14, repeatV: 0.3 }));

    // West (bit 8) & East (bit 2) walls
    for (var swi = 0; swi < 2; swi += 1) {
      var isE = swi === 1, bit = isE ? 2 : 8;
      var x0 = isE ? 16.8 : -18.0, x1 = isE ? 18.0 : -16.8, id = isE ? "we" : "ww";
      if (doors & bit) {
        var sOpen = doorsOpen && !(lockedMask & bit), bx = isE ? 17.25 : -17.45;
        meshes.push(
          makeBox(id + "-n", "wall", x0, 0, -8.4, x1, 4.3, -1.95, { textureKey: wlTex, color: wlCol, repeatU: 2.2, repeatV: 1.3 }),
          makeBox(id + "-s", "wall", x0, 0, 1.95, x1, 4.3, 8.4, { textureKey: wlTex, color: wlCol, repeatU: 2.2, repeatV: 1.3 }),
          makeBox(id + "-hdr", "wall", x0 - 0.05, 3.15, -2.25, x1 + 0.05, 4.35, 2.25, { textureKey: "granite-curb", color: plCol }),
          makeBox(id + "-jn", "trim", x0 - 0.1, 0, -2.3, x1 + 0.1, 3.25, -1.9, { textureKey: "granite-curb", color: plCol }),
          makeBox(id + "-js", "trim", x0 - 0.1, 0, 1.9, x1 + 0.1, 3.25, 2.3, { textureKey: "granite-curb", color: plCol }),
          makeBox(id + "-cfl", "ground", isE ? 16.7 : -21.4, -0.35, -2.15, isE ? 21.4 : -16.7, 0, 2.15, { textureKey: trTex, color: mulCol(flCol, [0.72, 0.72, 0.74]) })
        );
        if (sOpen) {
          meshes.push(makeBox(id + "-thr", "trim", isE ? 16.2 : -17.0, 0.005, -1.85, isE ? 17.0 : -16.2, 0.028, 1.85, { textureKey: trTex, color: mulCol(flCol, [1.14, 1.08, 0.94]), emissive: 0.06, repeatU: 0.6, repeatV: 2 }));
          lights.push({ x: isE ? 15.8 : -15.8, y: 2.6, z: 0, color: keyL, radius: 10.6, intensity: 1.36 });
        } else {
          addBars(id + "-lock", bx, -1.85, bx + 0.2, 1.85, 3.1, false);
        }
      } else {
        meshes.push(makeBox(id + "-full", "wall", x0, 0, -8.4, x1, 4.3, 8.4, { textureKey: wlTex, color: wlCol, repeatU: 4.8, repeatV: 1.3 }));
      }
    }

    // South low parapet wall (bit 4) — clear cobblestone throat + flanking bollards + amber threshold light
    if (doors & 4) {
      var sDoorOpen = doorsOpen && !(lockedMask & 4);
      meshes.push(
        makeBox("ws-w", "wall", -18, 0, 7.8, -2.3, 0.80, 8.5, { textureKey: "granite-curb", color: plCol, repeatU: 6, repeatV: 0.4 }),
        makeBox("ws-e", "wall", 2.3, 0, 7.8, 18, 0.80, 8.5, { textureKey: "granite-curb", color: plCol, repeatU: 6, repeatV: 0.4 }),
        makeBox("ws-jw", "trim", -2.65, 0, 7.65, -2.15, 1.18, 8.6, { textureKey: "granite-curb", color: [0.68, 0.65, 0.60] }),
        makeBox("ws-je", "trim", 2.15, 0, 7.65, 2.65, 1.18, 8.6, { textureKey: "granite-curb", color: [0.68, 0.65, 0.60] }),
        makeBox("ws-throat", "ground", -2.4, -0.35, 7.4, 2.4, 0.008, 12.2, { textureKey: "cobble-street", color: [0.50, 0.44, 0.40], repeatU: 2.4, repeatV: 3.0 })
      );
      if (sDoorOpen) {
        meshes.push(makeBox("ws-thr", "trim", -2.15, 0.005, 7.25, 2.15, 0.028, 8.05, { textureKey: trTex, color: mulCol(flCol, [1.14, 1.08, 0.94]), emissive: 0.06, repeatU: 2, repeatV: 0.6 }));
        lights.push({ x: 0, y: 2.3, z: 7.2, color: keyL, radius: 10.4, intensity: 1.34 });
      } else {
        addBars("ws-lock", -2.1, 7.85, 2.1, 8.05, 1.12, true);
      }
    } else {
      meshes.push(makeBox("ws-full", "wall", -18, 0, 7.8, 18, 0.80, 8.5, { textureKey: "granite-curb", color: plCol, repeatU: 12, repeatV: 0.4 }));
    }
  }

  function addVerticality(layoutIdx, isSpecial, flTex, flCol, ledges, ramps, bounceVents, blinkGrates) {
    var lgCol = mulCol(flCol, [0.80, 0.81, 0.85]), rmCol = mulCol(flCol, [0.74, 0.76, 0.80]);
    if (isSpecial) {
      ledges.push(
        { id: "sp-lg-nw", x0: -13.6, x1: -9.6, z0: -5.4, z1: -2.8, y: 0.50, textureKey: flTex, color: lgCol, label: "West Overlook" },
        { id: "sp-lg-se", x0: 9.6, x1: 13.6, z0: 2.8, z1: 5.4, y: 0.50, textureKey: flTex, color: lgCol, label: "East Overlook" }
      );
      ramps.push(
        { id: "sp-rm-nw", x0: -9.6, x1: -7.0, z0: -5.4, z1: -2.8, y0: 0, y1: 0.50, dir: "w", textureKey: flTex, color: rmCol, label: "West Ramp" },
        { id: "sp-rm-se", x0: 7.0, x1: 9.6, z0: 2.8, z1: 5.4, y0: 0, y1: 0.50, dir: "e", textureKey: flTex, color: rmCol, label: "East Ramp" }
      );
      bounceVents.push({ id: "sp-v1", x: -10.8, z: 4.4, radiusM: 0.90, power: 685 });
      blinkGrates.push({ id: "sp-bg1", x0: 13.6, x1: 14.2, z0: -5.2, z1: -2.8, h: 1.8, blinkPassable: true });
      return;
    }
    if (layoutIdx === 0) {
      ledges.push(
        { id: "v0-lg-nw", x0: -12.8, x1: -8.6, z0: -5.4, z1: -2.8, y: 0.52, textureKey: flTex, color: lgCol, label: "NW Terrace" },
        { id: "v0-lg-se", x0: 8.6, x1: 12.8, z0: 2.8, z1: 5.4, y: 0.52, textureKey: flTex, color: lgCol, label: "SE Terrace" }
      );
      ramps.push(
        { id: "v0-rm-nw", x0: -8.6, x1: -6.0, z0: -5.4, z1: -2.8, y0: 0, y1: 0.52, dir: "w", textureKey: flTex, color: rmCol, label: "NW Ramp" },
        { id: "v0-rm-se", x0: 6.0, x1: 8.6, z0: 2.8, z1: 5.4, y0: 0, y1: 0.52, dir: "e", textureKey: flTex, color: rmCol, label: "SE Ramp" }
      );
      bounceVents.push(
        { id: "v0-v1", x: 10.6, z: -4.2, radiusM: 0.90, power: 690 },
        { id: "v0-v2", x: -10.6, z: 4.2, radiusM: 0.90, power: 690 }
      );
      blinkGrates.push({ id: "v0-bg", x0: -14.2, x1: -13.6, z0: 2.6, z1: 5.0, h: 1.85, blinkPassable: true });
    } else if (layoutIdx === 1) {
      ledges.push(
        { id: "v1-lg-ne", x0: 8.6, x1: 12.8, z0: -5.4, z1: -2.8, y: 0.54, textureKey: flTex, color: lgCol, label: "NE Terrace" },
        { id: "v1-lg-sw", x0: -12.8, x1: -8.6, z0: 2.8, z1: 5.4, y: 0.54, textureKey: flTex, color: lgCol, label: "SW Terrace" }
      );
      ramps.push(
        { id: "v1-rm-ne", x0: 6.0, x1: 8.6, z0: -5.4, z1: -2.8, y0: 0, y1: 0.54, dir: "e", textureKey: flTex, color: rmCol, label: "NE Ramp" },
        { id: "v1-rm-sw", x0: -8.6, x1: -6.0, z0: 2.8, z1: 5.4, y0: 0, y1: 0.54, dir: "w", textureKey: flTex, color: rmCol, label: "SW Ramp" }
      );
      bounceVents.push(
        { id: "v1-v1", x: -10.6, z: -4.2, radiusM: 0.90, power: 690 },
        { id: "v1-v2", x: 10.6, z: 4.2, radiusM: 0.90, power: 690 }
      );
      blinkGrates.push({ id: "v1-bg", x0: 13.6, x1: 14.2, z0: 2.6, z1: 5.0, h: 1.85, blinkPassable: true });
    } else if (layoutIdx === 2) {
      ledges.push(
        { id: "v2-lg-w", x0: -12.6, x1: -8.4, z0: -5.3, z1: -2.7, y: 0.50, textureKey: flTex, color: lgCol, label: "North Gallery W" },
        { id: "v2-lg-e", x0: 8.4, x1: 12.6, z0: -5.3, z1: -2.7, y: 0.50, textureKey: flTex, color: lgCol, label: "North Gallery E" }
      );
      ramps.push(
        { id: "v2-rm-w", x0: -8.4, x1: -5.8, z0: -5.3, z1: -2.7, y0: 0, y1: 0.50, dir: "w", textureKey: flTex, color: rmCol, label: "Gallery Ramp W" },
        { id: "v2-rm-e", x0: 5.8, x1: 8.4, z0: -5.3, z1: -2.7, y0: 0, y1: 0.50, dir: "e", textureKey: flTex, color: rmCol, label: "Gallery Ramp E" }
      );
      bounceVents.push(
        { id: "v2-v1", x: -9.8, z: 4.3, radiusM: 0.90, power: 690 },
        { id: "v2-v2", x: 9.8, z: 4.3, radiusM: 0.90, power: 690 }
      );
      blinkGrates.push({ id: "v2-bg", x0: -14.2, x1: -13.6, z0: 2.4, z1: 4.8, h: 1.85, blinkPassable: true });
    } else {
      ledges.push(
        { id: "v3-lg-w", x0: -13.2, x1: -8.6, z0: -4.8, z1: -2.0, y: 0.52, textureKey: flTex, color: lgCol, label: "West Deck" },
        { id: "v3-lg-e", x0: 8.8, x1: 12.8, z0: 2.2, z1: 5.0, y: 0.48, textureKey: flTex, color: lgCol, label: "East Deck" }
      );
      ramps.push(
        { id: "v3-rm-w", x0: -8.6, x1: -6.0, z0: -4.8, z1: -2.0, y0: 0, y1: 0.52, dir: "w", textureKey: flTex, color: rmCol, label: "West Deck Ramp" },
        { id: "v3-rm-e", x0: 6.2, x1: 8.8, z0: 2.2, z1: 5.0, y0: 0, y1: 0.48, dir: "e", textureKey: flTex, color: rmCol, label: "East Deck Ramp" }
      );
      bounceVents.push(
        { id: "v3-v1", x: 10.6, z: -4.4, radiusM: 0.92, power: 700 },
        { id: "v3-v2", x: -9.8, z: 4.6, radiusM: 0.90, power: 685 }
      );
      blinkGrates.push({ id: "v3-bg", x0: 13.6, x1: 14.2, z0: -4.6, z1: -2.2, h: 1.85, blinkPassable: true });
    }
  }

  function buildDungeonRoomSpec(rm, gs, opts) {
    var sp = resolveSceneSpec();
    if (!sp || typeof sp.compileMetricScene !== "function") return null;
    var makeBox = sp.makeBox;
    var o = opts || {};
    var fNum = Math.max(1, Math.min(10, Math.round(Number(gs && gs.floorNum) || 1)));
    var ft = resolveFloorTheme(fNum);
    var seed = (gs && (gs.floorSeed || gs.runSeed || gs.seed)) || (typeof gs === "number" ? gs : 1337);
    var rx = (rm && typeof rm.x === "number") ? rm.x : 4;
    var ry = (rm && typeof rm.y === "number") ? rm.y : 4;
    var rz = (rm && typeof rm.layer === "number") ? rm.layer : ((gs && gs.roomZ) || 0);
    var rSeed = ((seed | 0) ^ Math.imul(rx + 3, 7919) ^ Math.imul(ry + 5, 104729) ^ Math.imul(fNum + rz * 13, 31337)) | 0;
    var arch = (rm && rm.archetype) || "transit_plaza";
    var biomeKey = resolveBiomeKey(rm, rSeed);
    var bm = BIOME_THEMES[biomeKey] || BIOME_THEMES.brick_arcade;
    var doors = (rm && typeof rm.doors === "number") ? (rm.doors & 15) : 15;
    var doorsOpen = o.doorsOpen !== undefined ? Boolean(o.doorsOpen) : Boolean(rm && rm.cleared);
    var lockedMask = o.lockedMask || 0;
    var rmType = (rm && typeof rm.type === "number") ? rm.type : 1;
    var isBoss = rmType === 7 || arch === "boss_arena";
    var isSpecial = isBoss || rmType === 2 || rmType === 3 || rmType === 4 || rmType === 5 || rmType === 8 ||
      arch === "salvage_market" || arch === "triage_bay" || arch === "relay_substation" || arch === "relic_alcove";

    var useBiome = Boolean(ft.useBiomeMaterials);
    var flTex = useBiome ? bm.floorTex : ft.floorTex;
    var wlTex = useBiome ? bm.wallTex : ft.wallTex;
    var trTex = useBiome ? bm.trimTex : ft.trimTex;
    var flCol = useBiome ? bm.floorCol : mulCol(ft.floorCol, bm.tint);
    var wlCol = useBiome ? bm.wallCol : mulCol(ft.wallCol, bm.tint);
    var plCol = [0.46, 0.45, 0.44];
    var skyTop = useBiome ? bm.skyTop : ft.skyTop;
    var skyHorizon = useBiome ? bm.skyHorizon : ft.skyHorizon;
    var fogColor = useBiome ? bm.fogColor : ft.fogColor;
    var ambSky = useBiome ? bm.ambSky : ft.ambSky;
    var ambGnd = useBiome ? bm.ambGnd : ft.ambGnd;
    var keyLight = useBiome ? bm.keyLight : ft.keyLight;
    var lampKey = bm.lampKey || "prop-lamp-post";

    var meshes = [], decals = [], standees = [], lights = [];
    var ramps = [], ledges = [], bounceVents = [], blinkGrates = [];

    // Ground foundation apron + main floor + central stone inlay
    meshes.push(
      makeBox("d-apron", "ground", -28, -0.78, -15, 28, -0.38, 15, { color: [0.06, 0.08, 0.11] }),
      makeBox("d-floor", "ground", -17.8, -0.40, -8.2, 17.8, 0.0, 8.6, { textureKey: flTex, color: flCol, repeatU: 10, repeatV: 5, label: "Dungeon Floor" }),
      makeBox("d-inlay", "trim", -10.4, -0.02, -4.2, 10.4, 0.014, 4.2, { textureKey: trTex, color: mulCol(flCol, [0.86, 0.86, 0.90]), repeatU: 6, repeatV: 3 })
    );

    addPerimeterWalls(makeBox, meshes, standees, lights, doors, doorsOpen, lockedMask, wlTex, trTex, wlCol, flCol, plCol, keyLight, bm.accent, fNum, Boolean(ft.openNorthSky));
    if (ft.northBackdrop) {
      var nb = ft.northBackdrop;
      standees.push(
        { id: "nb-c", key: nb.key, kind: "landmark", label: nb.label, x: 0, z: nb.z, height_m: nb.height_m, aspect: nb.aspect, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "nb-w", key: nb.key, kind: "landmark", label: nb.label + " W", x: -nb.spanX, z: nb.z - 0.25, height_m: nb.height_m - 0.3, aspect: nb.aspect, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true, flipX: true },
        { id: "nb-e", key: nb.key, kind: "landmark", label: nb.label + " E", x: nb.spanX, z: nb.z - 0.25, height_m: nb.height_m - 0.3, aspect: nb.aspect, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true, flipX: true }
      );
    }

    var layoutIdx = Math.floor(hash3(rSeed, 11, 17) * 4) % 4;
    addVerticality(layoutIdx, isSpecial, flTex, flCol, ledges, ramps, bounceVents, blinkGrates);

    // Safe non-overlapping standee placement helper (avoids doorways, spawn center, ramps, ledges, vents, other solids)
    var solidsPlaced = [];
    function isZoneBlocked(x, z, sw, sd) {
      var hw = sw * 0.5 + 0.35, hd = sd * 0.5 + 0.35;
      // Clear of N/S doorway lanes & E/W doorway lanes & center spawn
      if (Math.abs(x) < 3.5 + hw && (z < -5.2 || z > 5.0)) return true;
      if (Math.abs(z) < 2.6 + hd && (x < -14.2 || x > 14.2)) return true;
      if (Math.abs(x) < 3.4 + hw && Math.abs(z) < 2.2 + hd) return true;
      var i, r;
      for (i = 0; i < ledges.length; i += 1) {
        r = ledges[i];
        if (x + hw > r.x0 && x - hw < r.x1 && z + hd > r.z0 && z - hd < r.z1) return true;
      }
      for (i = 0; i < ramps.length; i += 1) {
        r = ramps[i];
        if (x + hw > r.x0 && x - hw < r.x1 && z + hd > r.z0 && z - hd < r.z1) return true;
      }
      for (i = 0; i < bounceVents.length; i += 1) {
        r = bounceVents[i];
        if (Math.abs(x - r.x) < hw + r.radiusM + 0.4 && Math.abs(z - r.z) < hd + r.radiusM + 0.4) return true;
      }
      for (i = 0; i < blinkGrates.length; i += 1) {
        r = blinkGrates[i];
        if (x + hw > r.x0 && x - hw < r.x1 && z + hd > r.z0 && z - hd < r.z1) return true;
      }
      for (i = 0; i < solidsPlaced.length; i += 1) {
        var s = solidsPlaced[i];
        if (Math.abs(x - s.x) < (sw + s.sw) * 0.5 + 0.25 && Math.abs(z - s.z) < (sd + s.sd) * 0.5 + 0.25) return true;
      }
      return false;
    }

    function tryAddStandee(id, key, x, z, hM, asp, sw, sd, extra) {
      var w = sw || 0, d = sd || 0;
      if (w > 0 && d > 0 && isZoneBlocked(x, z, w, d)) return false;
      var ex = extra || {};
      standees.push({
        id: id, key: key, kind: ex.kind || "prop", label: ex.label || "",
        x: x, z: z, height_m: hM, aspect: asp, projection: "front_0deg",
        solidW_m: w, solidD_m: d, noShadow: Boolean(ex.noShadow),
        windSway: typeof ex.windSway === "number" ? ex.windSway : 0,
      });
      if (w > 0 && d > 0) solidsPlaced.push({ x: x, z: z, sw: w, sd: d });
      return true;
    }

    // Perimeter focal setpieces inside visible camera window (Boston gaslamps on F1; biome signature props on F2+)
    var sigProp = ft.signatureProp || "prop-transit-kiosk";
    var flip = hash3(rSeed, 7, 9) > 0.5 ? 1 : -1;
    if (fNum === 1) {
      tryAddStandee("dl-nw", lampKey, -5.8, -6.5, 3.35, lampKey === "prop-cobble-gaslamp" ? 0.244 : 0.40, 0.45, 0.45, { label: "Lamp NW" });
      tryAddStandee("dl-ne", lampKey, 5.8, -6.5, 3.35, lampKey === "prop-cobble-gaslamp" ? 0.244 : 0.40, 0.45, 0.45, { label: "Lamp NE" });
    } else {
      var sigAsp = sigProp === "prop-foundry-furnace" ? 0.88 : (sigProp === "prop-steward-pylon" ? 0.54 : 0.72);
      var sigH = sigProp === "prop-foundry-furnace" ? 3.25 : (sigProp === "prop-steward-pylon" ? 3.35 : 2.95);
      tryAddStandee("sig-nw", sigProp, -6.2, -6.2, sigH, sigAsp, 0.95, 0.72, { label: ft.name });
      tryAddStandee("sig-ne", sigProp, 6.2, -6.2, sigH, sigAsp, 0.95, 0.72, { label: ft.name });
    }
    tryAddStandee("c-nw", sigProp, -14.8, -6.1, 2.75, 0.72, 0.95, 0.72);
    tryAddStandee("c-ne", fNum === 3 ? "prop-pipe-manifold" : (arch === "archive_study" ? "prop-archive-shelf" : "prop-pillar-brick"), 14.8, -6.1, 2.75, 0.58, 0.95, 0.72);
    tryAddStandee("c-sw", fNum === 1 || fNum >= 10 ? "prop-planter-ivy" : "prop-fuel-drum", -14.8, 6.2, fNum === 1 || fNum >= 10 ? 1.55 : 1.0, fNum === 1 || fNum >= 10 ? 1.15 : 0.72, 1.0, 0.72, { windSway: fNum === 1 || fNum >= 10 ? 0.055 : 0 });
    tryAddStandee("c-se", fNum >= 10 ? "prop-conservatory-planter" : "prop-pillar-brick", 14.8, 6.2, 2.45, 0.68, 0.95, 0.72, { windSway: fNum >= 10 ? 0.05 : 0 });

    // Curfew barricades, jersey barriers, salvage crates, fuel drums & relic coffers
    if (arch === "relic_alcove" || rmType === 2) {
      tryAddStandee("rel-c1", "prop-archive-shelf", -6.2, -5.9, 2.65, 0.56, 1.0, 0.68);
      tryAddStandee("rel-c2", "prop-archive-shelf", 6.2, -5.9, 2.65, 0.56, 1.0, 0.68);
      if (!(rm && rm.rewardTaken)) {
        tryAddStandee("rel-coffer-w", "prop-relic-coffer", -4.8, 5.4, 0.95, 1.058, 0.95, 0.72, { label: "Relic Coffer" });
      }
    } else if (isBoss) {
      // Wide-open Metric 3D Boss Arena: clear center sightlines, flanking Steward pylons & dramatic focal lighting
      tryAddStandee("boss-pyl-w", fNum === 1 ? "prop-steward-pylon" : sigProp, -9.4, -6.1, 3.35, 0.56, 0.85, 0.72, { label: "Boss Pylon W" });
      tryAddStandee("boss-pyl-e", fNum === 1 ? "prop-steward-pylon" : sigProp, 9.4, -6.1, 3.35, 0.56, 0.85, 0.72, { label: "Boss Pylon E" });
      lights.push({ x: 0, y: 4.4, z: -2.0, color: [1.0, 0.54, 0.34], radius: 15.0, intensity: 1.38 });
    } else if (arch === "salvage_market" || rmType === 3) {
      tryAddStandee("mkt-crate", "prop-salvage-crate", -5.2, 5.8, 0.85, 1.12, 0.92, 0.82);
      tryAddStandee("mkt-drum", "prop-fuel-drum", 5.2, 5.8, 0.95, 0.72, 0.70, 0.70);
    } else {
      // Tactical cover matched to floor era (curfew barricades on F1 Boston courtyards; industrial barriers/pylons on F2+)
      var coverA = (fNum === 1) ? "prop-curfew-barricade" : "prop-jersey-barrier";
      var coverB = (fNum >= 2 || biomeKey === "security_concourse" || biomeKey === "transit_vault") ? "prop-jersey-barrier" : "prop-curfew-barricade";
      tryAddStandee("cov-curf-1", coverA, flip * 5.2, -1.75, coverA === "prop-jersey-barrier" ? 0.98 : 1.15, coverA === "prop-jersey-barrier" ? 1.95 : 1.631, 1.72, 0.62, { label: "Tactical Cover" });
      tryAddStandee("cov-curf-2", coverB, -flip * 5.2, 1.6, coverB === "prop-jersey-barrier" ? 0.98 : 1.15, coverB === "prop-jersey-barrier" ? 1.95 : 1.631, 1.75, 0.62);
      if (fNum >= 2) tryAddStandee("cov-pylon", "prop-steward-pylon", flip * 11.4, -5.8, 2.55, 0.54, 0.80, 0.70);
      tryAddStandee("dec-crate", "prop-salvage-crate", -flip * 14.8, -4.2, 0.85, 1.12, 0.92, 0.82);
      tryAddStandee("dec-drum", "prop-fuel-drum", flip * 14.8, 4.4, 0.95, 0.72, 0.70, 0.70);
      if (hash3(rSeed, 29, 31) > 0.58) {
        tryAddStandee("dec-coffer", "prop-relic-coffer", flip * 12.2, -6.3, 0.95, 1.058, 0.95, 0.72, { label: "Heirloom Coffer" });
      }
    }

    // Dynamic point lights (warm key lamps + biome accent core + flank fills)
    lights.push(
      { x: -5.8, y: 3.0, z: -6.2, color: keyLight, radius: 11.8, intensity: 1.32 },
      { x: 5.8, y: 3.0, z: -6.2, color: keyLight, radius: 11.8, intensity: 1.32 },
      { x: 0, y: 4.0, z: 0.2, color: bm.accent, radius: 13.5, intensity: 0.92 },
      { x: -11.5, y: 2.8, z: 4.4, color: keyLight, radius: 10.5, intensity: 1.08 },
      { x: 11.5, y: 2.8, z: 4.4, color: keyLight, radius: 10.5, intensity: 1.08 }
    );

    // Grounded environmental decals (omit water puddles on open metal steel grating)
    decals.push(
      { key: "decal-grate", x: -4.2 * flip, y: 0.018, z: 2.1, w: 2.2, d: 1.5, alpha: 0.86 },
      { key: "decal-crack-rubble", x: 0.6 * flip, y: 0.017, z: 3.5, w: 2.4, d: 1.5, alpha: 0.78 }
    );
    if (flTex !== "foundry-steel-grate") {
      decals.push({ key: "decal-puddle", x: 4.8 * flip, y: 0.016, z: -1.9, w: 2.8, d: 1.7, alpha: bm.puddleAlpha || 0.36 });
    }
    if (fNum === 1 && (biomeKey === "overgrown_courtyard" || biomeKey === "brick_arcade")) {
      decals.push({ key: "decal-leaves", x: -8.2, y: 0.018, z: 0.6, w: 2.5, d: 1.6, alpha: 0.88 });
    }

    var sceneId = "d3d-f" + fNum + "-" + arch + "-" + biomeKey + "-d" + doors + (doorsOpen ? "o" : "c") + "l" + lockedMask + "-v" + layoutIdx;
    var compiled = sp.compileMetricScene({
      id: sceneId,
      archetype: arch,
      title: "F" + fNum + " · " + (useBiome ? bm.name : ft.name),
      doors: doors,
      walkBoundsM: { minX: -16.2, maxX: 16.2, minZ: -7.1, maxZ: 7.4 },
      camera: {
        pitchDeg: 28,
        vFovDeg: 34,
        landscapeWidthM: 21.0,
        portraitWidthM: 13.6,
        minTargetZ: -3.0,
        maxTargetZ: 3.4,
      },
      groundZones: [{ x0: -10.4, x1: 10.4, z0: -4.2, z1: 4.2, y: 0.014 }],
      meshes: meshes,
      decals: decals,
      standees: standees,
      lights: lights,
      ramps: ramps,
      ledges: ledges,
      bounceVents: bounceVents,
      blinkGrates: blinkGrates,
      theme: {
        skyTop: skyTop,
        skyHorizon: skyHorizon,
        fogColor: fogColor,
        fogNear: 20,
        fogFar: 54,
        sunDir: [-0.42, 0.74, 0.52],
        sunColor: keyLight,
        ambientSky: ambSky,
        ambientGround: ambGnd,
      },
    });
    compiled.audit = sp.auditMetricScene(compiled);
    compiled.biome = biomeKey;
    compiled.floorNum = fNum;
    compiled._doorsOpen = doorsOpen;
    compiled._lockedMask = lockedMask;
    compiled.worldLights = lights.map(function (l) {
      var pt = sp.metersToWorld(l.x, l.y, l.z);
      var radPx = l.radius * sp.PX_PER_M;
      var hex = l.color.map(function (c) {
        return ("0" + Math.round(Math.max(0, Math.min(1, c)) * 255).toString(16)).slice(-2);
      }).join("");
      return { x: pt.wx, y: pt.wy, z: pt.wz, radius: radPx, r: radPx, intensity: l.intensity, color: "#" + hex };
    });
    return compiled;
  }

  return {
    BIOME_KEYS: BIOME_KEYS,
    BIOME_THEMES: BIOME_THEMES,
    FLOOR_THEMES: FLOOR_THEMES,
    resolveBiomeKey: resolveBiomeKey,
    resolveFloorTheme: resolveFloorTheme,
    buildDungeonRoomSpec: buildDungeonRoomSpec,
  };
});
