(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.B2eModularRoom = api;
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function (root) {
  "use strict";

  // WebView 74 safe: strict ES5 syntax (var/function only).
  // B2E Engine — Reusable Modular Multi-Noise Autotile Room Renderer (<= 650 lines).

  var ROOM_W = 1920, ROOM_H = 1080, GRID_W = 160, GRID_H = 90, CELL_SZ = 12, MAX_CACHE = 12;
  var WALK_BOUNDS = { minX: 108, maxX: 1812, minY: 152, maxY: 984, roomW: ROOM_W, roomH: ROOM_H };
  var kits = {}, roomCache = {}, cacheOrder = [];

  var BIOME_PALETTES = {
    sunken_atrium: { floorWash: "rgba(32,58,82,0.28)", wallWash: "rgba(28,48,68,0.24)", plinth: "#68737d", plinthHi: "#9aa8b4", cornice: "#3c5468", trim: "#5eead4", slabBias: 0.42, ambient: "#2c3f58" },
    brick_arcade: { floorWash: "rgba(74,30,22,0.20)", wallWash: "rgba(88,28,20,0.22)", plinth: "#72635a", plinthHi: "#a8988b", cornice: "#5b2a22", trim: "#fbbf24", slabBias: 0.62, ambient: "#46353a" },
    transit_vault: { floorWash: "rgba(26,38,56,0.34)", wallWash: "rgba(22,34,52,0.32)", plinth: "#596470", plinthHi: "#8b98a8", cornice: "#2b394a", trim: "#facc15", slabBias: 0.34, ambient: "#2a384e" },
    flooded_boiler: { floorWash: "rgba(22,46,52,0.34)", wallWash: "rgba(78,38,22,0.26)", plinth: "#5b4f48", plinthHi: "#8e7b6e", cornice: "#6b3822", trim: "#fb923c", slabBias: 0.46, ambient: "#2d3b42" },
    overgrown_courtyard: { floorWash: "rgba(34,62,36,0.24)", wallWash: "rgba(38,56,34,0.22)", plinth: "#666e5e", plinthHi: "#9aa48e", cornice: "#384d34", trim: "#86efac", slabBias: 0.58, ambient: "#304438" },
    security_concourse: { floorWash: "rgba(20,24,38,0.36)", wallWash: "rgba(24,28,44,0.34)", plinth: "#525763", plinthHi: "#848c9c", cornice: "#252b3a", trim: "#38bdf8", slabBias: 0.32, ambient: "#273046" },
  };
  var BIOME_KEYS = ["sunken_atrium", "brick_arcade", "transit_vault", "flooded_boiler", "overgrown_courtyard", "security_concourse"];

  function resolveBiomeKey(rm, seed) {
    if (rm && rm.biome && BIOME_PALETTES[rm.biome]) return rm.biome;
    var arch = (rm && rm.archetype) || "";
    if (arch === "security_checkpoint" || arch === "relay_substation") return "security_concourse";
    if (arch === "fuel_depot" || arch === "forge_bay") return "flooded_boiler";
    if (arch === "triage_bay" || arch === "salvage_market") return "overgrown_courtyard";
    if (arch === "archive_study" || arch === "relic_alcove") return "sunken_atrium";
    if (arch === "transit_plaza") return ((seed + ((rm && rm.x) || 0) + ((rm && rm.y) || 0)) & 1) ? "brick_arcade" : "transit_vault";
    var idx = Math.abs(((rm && rm.x) || 0) * 5 + ((rm && rm.y) || 0) * 3 + (seed & 7)) % BIOME_KEYS.length;
    return BIOME_KEYS[idx];
  }

  function hash3(seed, x, y) {
    var h = (seed | 0) ^ Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }

  function loadImage(url) {
    return new Promise(function (resolve) {
      if (typeof Image === "undefined") { resolve(null); return; }
      var im = new Image(); im.crossOrigin = "anonymous";
      im.onload = function () { resolve(im); };
      im.onerror = function () { resolve(null); };
      im.src = url;
    });
  }

  function loadKit(kitId, baseUrl) {
    var id = kitId || "f1-courtyard";
    if (kits[id] && kits[id].promise) return kits[id].promise;
    var cleanBase = String(baseUrl || ("./assets/modular-rooms/" + id)).replace(/\/+$/, "");
    var rec = { id: id, baseUrl: cleanBase, manifest: null, images: {}, ready: false, promise: null };
    kits[id] = rec;
    if (typeof fetch !== "function") { rec.promise = Promise.resolve(rec); return rec.promise; }
    rec.promise = fetch(cleanBase + "/kit.json").then(function (r) {
      return (r && r.ok) ? r.json() : null;
    }).then(function (man) {
      if (!man || !man.files) return rec;
      rec.manifest = man;
      var keys = Object.keys(man.files), jobs = [];
      for (var i = 0; i < keys.length; i += 1) {
        (function (k) { jobs.push(loadImage(cleanBase + "/" + man.files[k]).then(function (img) { if (img) rec.images[k] = img; })); })(keys[i]);
      }
      return Promise.all(jobs).then(function () { rec.ready = Boolean(rec.images["floor-brick"] && rec.images["wall-north-seg"]); return rec; });
    }).catch(function () { return rec; });
    return rec.promise;
  }

  function isReady(kitId) { var rec = kits[kitId || "f1-courtyard"]; return Boolean(rec && rec.ready); }
  function getKitImage(kitId, key) { var rec = kits[kitId || "f1-courtyard"]; return (rec && rec.images && rec.images[key]) ? rec.images[key] : null; }

  function markRect(data, x0, y0, x1, y1, val) {
    var c0 = Math.max(0, Math.floor(x0 / CELL_SZ)), c1 = Math.min(GRID_W - 1, Math.ceil(x1 / CELL_SZ));
    var r0 = Math.max(0, Math.floor(y0 / CELL_SZ)), r1 = Math.min(GRID_H - 1, Math.ceil(y1 / CELL_SZ));
    for (var r = r0; r <= r1; r += 1) for (var c = c0; c <= c1; c += 1) data[r * GRID_W + c] = val;
  }

  function isStreetArch(arch) {
    return arch === "oak_home" || arch === "oak_avenue" || arch === "charles_bridge" || arch === "tower_gate" || arch === "beacon_hill" || arch === "state_house" || arch === "back_bay" || arch === "boston_common" || arch === "harborwalk" || arch === "south_station" || arch === "seaport_market";
  }

  function buildRoomLayout(rm, seed) {
    var doors = (rm && typeof rm.doors === "number") ? rm.doors : 15;
    var arch = (rm && rm.archetype) || "transit_plaza";
    var openStreet = isStreetArch(arch);
    var rx = (rm && typeof rm.x === "number") ? rm.x : 4, ry = (rm && typeof rm.y === "number") ? rm.y : 4;
    var rSeed = ((seed | 0) ^ Math.imul(rx + 3, 7919) ^ Math.imul(ry + 5, 104729)) | 0;
    var biomeKey = resolveBiomeKey(rm, rSeed);
    var data = new Uint8Array(GRID_W * GRID_H), i;
    for (i = 0; i < data.length; i += 1) data[i] = 1;

    var wb = openStreet ? { minX: 48, maxX: 1872, minY: 224, maxY: 856, roomW: ROOM_W, roomH: ROOM_H } : WALK_BOUNDS;
    markRect(data, 0, 0, ROOM_W, wb.minY, 0); markRect(data, 0, wb.maxY, ROOM_W, ROOM_H, 0);
    markRect(data, 0, 0, wb.minX, ROOM_H, 0); markRect(data, wb.maxX, 0, ROOM_W, ROOM_H, 0);

    if (openStreet) {
      if (doors & 2) markRect(data, wb.maxX - 12, 240, ROOM_W - 12, 840, 1);
      if (doors & 8) markRect(data, 12, 240, wb.minX + 12, 840, 1);
    } else {
      if (doors & 1) markRect(data, 850, 96, 1070, wb.minY + 12, 1);
      if (doors & 4) markRect(data, 850, wb.maxY - 12, 1070, ROOM_H - 12, 1);
      if (doors & 2) markRect(data, wb.maxX - 12, 460, ROOM_W - 12, 620, 1);
      if (doors & 8) markRect(data, 12, 460, wb.minX + 12, 620, 1);
    }

    var props = [], pillars = [], lights = [], decals = [];
    function addProp(key, x, y, drawW, drawH, solidW, solidH, lightCol, lightR) {
      props.push({ key: key, x: x, y: y, w: drawW, h: drawH, solidW: solidW || 0, solidH: solidH || 0 });
      if (solidW > 0 && solidH > 0) {
        var px0 = x - solidW * 0.5, py0 = y - solidH * 0.5;
        markRect(data, px0, py0, px0 + solidW, py0 + solidH, 0);
        pillars.push({ x: px0, y: py0, w: solidW, h: solidH, height: 120, kind: key });
      }
      if (lightCol && lightR > 0) lights.push({ x: x, y: y - drawH * 0.55, z: 72, r: Math.max(lightR, 420), radius: Math.max(lightR, 420), intensity: 1.35, flicker: true, color: lightCol });
    }

    if (arch === "fuel_depot" || arch === "security_checkpoint" || arch === "transit_plaza" || arch === "relay_substation") {
      decals.push({ key: "decal-grate", x: 960 + (hash3(rSeed, 1, 2) - 0.5) * 140, y: 540 + (hash3(rSeed, 3, 4) - 0.5) * 110, w: 148, h: 112, alpha: 0.92 });
    }
    if (!openStreet) {
      var cornerGrates = [[360, 240], [1560, 240], [360, 860], [1560, 860]];
      for (i = 0; i < cornerGrates.length; i += 1) if (hash3(rSeed, i, 71) > 0.35) decals.push({ key: "decal-grate", x: cornerGrates[i][0], y: cornerGrates[i][1], w: 122, h: 92, alpha: 0.84 });
    }
    var pudCount = (biomeKey === "flooded_boiler" ? 4 : 2) + (hash3(rSeed, 5, 6) > 0.45 ? 1 : 0);
    for (i = 0; i < pudCount; i += 1) {
      decals.push({ key: "decal-puddle", x: (i % 2 === 0 ? 260 : 1340) + hash3(rSeed, i, 11) * 320, y: (i < 2 ? 740 : 260) + hash3(rSeed, i, 17) * 140, w: 185 + hash3(rSeed, i, 23) * 65, h: 112, alpha: biomeKey === "flooded_boiler" ? 0.88 : 0.74 });
    }
    if (!openStreet) {
      var crackSpots = [[410, 310], [1510, 330], [440, 770], [1480, 760], [720, 420], [1210, 680]];
      for (i = 0; i < crackSpots.length; i += 1) {
        if (hash3(rSeed, i, 53) > 0.30) decals.push({ key: "decal-crack-rubble", x: crackSpots[i][0] + (hash3(rSeed, i, 59) - 0.5) * 70, y: crackSpots[i][1] + (hash3(rSeed, i, 61) - 0.5) * 44, w: 165 + hash3(rSeed, i, 67) * 45, h: 108, alpha: 0.88 });
      }
    }
    var leafSpots = [[210, 210], [1705, 220], [220, 915], [1690, 905], [620, 200], [1295, 205], [580, 935], [1335, 925]];
    var leafThreshold = biomeKey === "overgrown_courtyard" ? 0.05 : 0.24;
    for (i = 0; i < leafSpots.length; i += 1) {
      if (hash3(rSeed, i, 31) > leafThreshold) decals.push({ key: "decal-leaves", x: leafSpots[i][0] + (hash3(rSeed, i, 37) - 0.5) * 55, y: leafSpots[i][1] + (hash3(rSeed, i, 41) - 0.5) * 28, w: 155, h: 110, alpha: 0.92 });
    }

    function applyList(list) { for (var k = 0; k < list.length; k += 1) { var p = list[k]; addProp(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[8]); } }
    var flip = hash3(rSeed, 7, 9) > 0.5 ? 1 : -1;
    var PL = "prop-planter-ivy", AR = "prop-archive-shelf", PM = "prop-pipe-manifold", TK = "prop-transit-kiosk";
    var PB = "prop-pillar-brick", JB = "prop-jersey-barrier", SC = "prop-salvage-crate", FD = "prop-fuel-drum", LP = "prop-lamp-post";
    var SV = "prop-steam-vent", SL = "prop-supply-locker";
    var ARCH_SET = {
      oak_home: [["prop-oak-porch", 470, 315, 290, 380, 180, 68, "#fbbf24", 290], ["prop-street-bench", 1040, 300, 198, 164, 130, 36], [LP, 820, 255, 84, 174, 24, 24, "#fbbf24", 250], [LP, 1420, 255, 84, 174, 24, 24, "#fbbf24", 250], [LP, 1420, 825, 84, 174, 24, 24, "#fbbf24", 230]],
      oak_avenue: [["prop-street-bench", 520, 300, 198, 164, 130, 36], [JB, 1360, 410, 148, 74, 126, 32], [LP, 340, 255, 84, 174, 24, 24, "#fbbf24", 250], [LP, 960, 255, 84, 174, 24, 24, "#fbbf24", 250], [LP, 1580, 255, 84, 174, 24, 24, "#fbbf24", 250], [LP, 960, 825, 84, 174, 24, 24, "#fbbf24", 230]],
      charles_bridge: [["prop-arthur-npc", 690, 495, 112, 248, 42, 34, "#fbbf24", 290], [LP, 320, 240, 84, 174, 24, 24, "#fbbf24", 250], [LP, 960, 240, 84, 174, 24, 24, "#fbbf24", 250], [LP, 1600, 240, 84, 174, 24, 24, "#fbbf24", 250], [LP, 320, 840, 84, 174, 24, 24, "#fbbf24", 230], [LP, 1600, 840, 84, 174, 24, 24, "#fbbf24", 230]],
      tower_gate: [["prop-tower-gate", 1320, 540, 340, 398, 120, 74, "#fbbf24", 360], ["prop-street-bench", 620, 310, 198, 164, 130, 36], [LP, 400, 260, 84, 174, 24, 24, "#fbbf24", 250], [LP, 980, 260, 84, 174, 24, 24, "#fbbf24", 250], [LP, 980, 825, 84, 174, 24, 24, "#fbbf24", 230]],
      salvage_market: [["prop-market-stall", 960, 565, 340, 290, 210, 74, "#f59e0b", 280], [LP, 680, 505, 86, 175, 28, 26, "#fbbf24", 240], [LP, 1240, 505, 86, 175, 28, 26, "#fbbf24", 240], [PL, 245, 265, 132, 115, 96, 48], [SL, 425, 255, 96, 186, 66, 42], [SV, 1505, 260, 96, 132, 64, 42], [PL, 1675, 265, 132, 115, 96, 48], [SC, 245, 860, 96, 86, 68, 42], [FD, 340, 880, 62, 86, 44, 34], [SV, 1485, 875, 96, 132, 64, 42], [TK, 1665, 825, 118, 196, 62, 42, "#fbbf24", 220]],
      triage_bay: [["prop-triage-bay", 960, 565, 280, 268, 170, 72, "#34d399", 270], [JB, 680, 620, 150, 76, 128, 34], [JB, 1240, 620, 150, 76, 128, 34], [PL, 245, 275, 132, 115, 96, 48], [LP, 320, 300, 84, 172, 28, 26, "#fbbf24", 240], [SL, 430, 260, 96, 186, 66, 42], [SL, 1490, 260, 96, 186, 66, 42], [LP, 1600, 300, 84, 172, 28, 26, "#fbbf24", 240], [PL, 1675, 275, 132, 115, 96, 48], [AR, 235, 835, 94, 206, 68, 44], [SV, 430, 880, 96, 132, 64, 42], [SC, 1515, 880, 96, 86, 68, 42], [PM, 1665, 835, 136, 140, 92, 54, "#38bdf8", 220]],
      relay_substation: [["prop-relay-conduit", 960, 595, 172, 248, 88, 54, "#38bdf8", 300], [PB, 560, 560, 104, 184, 78, 56], [PB, 1360, 560, 104, 184, 78, 56], [JB, 680, 610, 148, 74, 126, 32], [JB, 1240, 610, 148, 74, 126, 32], [LP, 290, 290, 84, 172, 28, 26, "#fbbf24", 220], [SV, 460, 260, 96, 132, 64, 42], [SL, 1460, 260, 96, 186, 66, 42], [LP, 1630, 290, 84, 172, 28, 26, "#fbbf24", 220], [PM, 255, 835, 140, 144, 94, 56, "#38bdf8", 240], [PM, 1665, 835, 140, 144, 94, 56, "#fbbf24", 220], [SC, 1640, 695, 92, 82, 66, 40]],
      relic_alcove: [[PB, 620, 460, 104, 184, 78, 56], [PB, 1300, 460, 104, 184, 78, 56], [LP, 620, 740, 84, 172, 28, 26, "#fbbf24", 230], [LP, 1300, 740, 84, 172, 28, 26, "#fbbf24", 230], [AR, 250, 295, 96, 212, 70, 46], [AR, 410, 285, 96, 212, 70, 46], [AR, 1510, 285, 96, 212, 70, 46], [AR, 1670, 295, 96, 212, 70, 46], [SC, 245, 745, 96, 86, 68, 42], [PL, 255, 855, 136, 118, 98, 48], [SL, 445, 880, 96, 186, 66, 42], [SV, 1475, 880, 96, 132, 64, 42], [FD, 1675, 745, 62, 86, 44, 34], [PL, 1665, 855, 136, 118, 98, 48]],
      fuel_depot: [[PB, 520, flip > 0 ? 540 : 620, 104, 184, 78, 56], [JB, 730, flip > 0 ? 600 : 535, 146, 74, 124, 32], [PB, 1400, flip > 0 ? 620 : 540, 104, 184, 78, 56], [JB, 1185, flip > 0 ? 545 : 590, 146, 74, 124, 32], [LP, 310, 300, 84, 172, 28, 26, "#fbbf24", 230], [LP, 1610, 790, 84, 172, 28, 26, "#fbbf24", 230], [PM, 250, 825, 148, 152, 98, 58, "#f59e0b", 240], [SV, 445, 880, 96, 132, 64, 42], [SL, 1465, 260, 96, 186, 66, 42], [PM, 1665, 290, 148, 152, 98, 58, "#fbbf24", 240], [FD, 420, 265, 64, 88, 46, 36], [FD, 495, 285, 64, 88, 46, 36], [SV, 620, 255, 96, 132, 64, 42], [SC, 1485, 865, 96, 86, 68, 42], [PL, 1675, 690, 126, 110, 90, 44]],
      security_checkpoint: [[PB, 520, flip > 0 ? 540 : 620, 104, 184, 78, 56], [JB, 730, flip > 0 ? 600 : 535, 146, 74, 124, 32], [PB, 1400, flip > 0 ? 620 : 540, 104, 184, 78, 56], [SL, 225, 270, 96, 186, 66, 42], [LP, 310, 300, 84, 172, 28, 26, "#fbbf24", 230], [LP, 1610, 790, 84, 172, 28, 26, "#fbbf24", 230], [TK, 260, 820, 126, 208, 66, 44, "#fbbf24", 240], [SV, 445, 880, 96, 132, 64, 42], [SL, 1480, 260, 96, 186, 66, 42], [PM, 1665, 285, 140, 144, 92, 54], [PL, 520, 260, 134, 117, 96, 46], [PL, 1400, 875, 134, 117, 96, 46], [SC, 1660, 685, 96, 86, 68, 42]],
      archive_study: [[PB, 520, flip > 0 ? 540 : 620, 104, 184, 78, 56], [JB, 730, flip > 0 ? 600 : 535, 146, 74, 124, 32], [PB, 1400, flip > 0 ? 620 : 540, 104, 184, 78, 56], [AR, 225, 280, 96, 212, 70, 46], [LP, 310, 300, 84, 172, 28, 26, "#fbbf24", 230], [LP, 1610, 790, 84, 172, 28, 26, "#fbbf24", 230], [AR, 240, 830, 96, 212, 70, 46], [SL, 430, 880, 96, 186, 66, 42], [SV, 1350, 260, 96, 132, 64, 42], [AR, 1510, 285, 96, 212, 70, 46], [AR, 1665, 295, 96, 212, 70, 46], [PL, 520, 265, 134, 117, 96, 46], [SC, 1445, 865, 96, 86, 68, 42], [PL, 1675, 875, 134, 117, 96, 46]],
      transit_plaza: [[PB, 460, 410, 104, 184, 76, 54], [PB, 1460, 720, 104, 184, 76, 54], [LP, 1590, 290, 84, 172, 28, 26, "#fbbf24", 240], [SV, 1705, 265, 96, 132, 64, 42], [SC, 230, 875, 96, 86, 68, 42], [LP, 330, 820, 84, 172, 28, 26, "#fbbf24", 240], [TK, 265, 315, 128, 212, 68, 44, "#fbbf24", 250], [PL, 560, 260, 136, 118, 98, 48], [PL, 1380, 260, 136, 118, 98, 48], [PL, 560, 875, 136, 118, 98, 48], [SL, 1390, 880, 96, 186, 66, 42], [SC, 1670, 855, 96, 86, 68, 42], [FD, 1575, 875, 62, 86, 44, 34]],
    };
    applyList(ARCH_SET[arch] || ARCH_SET.transit_plaza);

    var dCol = (BIOME_PALETTES[biomeKey] && BIOME_PALETTES[biomeKey].trim) || "#fbbf24";
    if (doors & 1) lights.push({ x: 960, y: 175, z: 72, r: 440, radius: 440, intensity: 1.25, flicker: true, color: dCol });
    if (doors & 2) lights.push({ x: 1785, y: 540, z: 72, r: 420, radius: 420, intensity: 1.25, flicker: true, color: dCol });
    if (doors & 8) lights.push({ x: 135, y: 540, z: 72, r: 420, radius: 420, intensity: 1.25, flicker: true, color: dCol });
    if (doors & 4) lights.push({ x: 960, y: 955, z: 72, r: 410, radius: 410, intensity: 1.20, flicker: true, color: dCol });

    return {
      archetype: arch, biome: biomeKey, openStreet: openStreet, doors: doors,
      grid: { width: GRID_W, height: GRID_H, cellSize: CELL_SZ, data: data },
      walkBounds: wb, props: props, pillars: pillars, decals: decals, lights: lights,
      southDoors: Boolean(!openStreet && (doors & 4)),
    };
  }

  function bakeFloorAndWalls(rec, layout, seed, isOpen) {
    if (typeof document === "undefined") return null;
    var cv = document.createElement("canvas"); cv.width = ROOM_W; cv.height = ROOM_H;
    var ctx = cv.getContext("2d"), imgs = rec.images;
    var brick = imgs["floor-brick"], asphalt = imgs["floor-asphalt"];
    var pal = BIOME_PALETTES[layout.biome] || BIOME_PALETTES.brick_arcade;

    if (layout.openStreet) {
      if (asphalt) { var patRd = ctx.createPattern(asphalt, "repeat"); if (patRd) { ctx.fillStyle = patRd; ctx.fillRect(0, 0, ROOM_W, ROOM_H); } }
      else { ctx.fillStyle = "#3a404a"; ctx.fillRect(0, 0, ROOM_W, ROOM_H); }
      // Crisp inked road expansion joints & grit so asphalt matches inked architecture
      ctx.strokeStyle = "rgba(12,14,18,0.48)"; ctx.lineWidth = 2;
      for (var rxJ = 160; rxJ < ROOM_W; rxJ += 220) { ctx.beginPath(); ctx.moveTo(rxJ, 266); ctx.lineTo(rxJ, 814); ctx.stroke(); }
      if (layout.archetype === "charles_bridge") {
        var wG = ctx.createLinearGradient(0, 0, 0, 260); wG.addColorStop(0, "#102337"); wG.addColorStop(1, "#2a5478");
        ctx.fillStyle = wG; ctx.fillRect(0, 0, ROOM_W, 260);
        var wS = ctx.createLinearGradient(0, 820, 0, ROOM_H); wS.addColorStop(0, "#2a5478"); wS.addColorStop(1, "#102337");
        ctx.fillStyle = wS; ctx.fillRect(0, 820, ROOM_W, ROOM_H - 820);
        ctx.strokeStyle = "rgba(186,230,253,0.22)"; ctx.lineWidth = 2;
        for (var ryW = 24; ryW < 248; ryW += 36) { ctx.beginPath(); ctx.moveTo(0, ryW); ctx.lineTo(ROOM_W, ryW); ctx.stroke(); }
        for (var ryW2 = 844; ryW2 < ROOM_H; ryW2 += 36) { ctx.beginPath(); ctx.moveTo(0, ryW2); ctx.lineTo(ROOM_W, ryW2); ctx.stroke(); }
        ctx.fillStyle = "#7b8087"; ctx.fillRect(0, 250, ROOM_W, 24); ctx.fillRect(0, 808, ROOM_W, 24);
        ctx.strokeStyle = "#1f2937"; ctx.lineWidth = 3; ctx.strokeRect(0, 250, ROOM_W, 24); ctx.strokeRect(0, 808, ROOM_W, 24);
      } else {
        if (brick) { var patBk = ctx.createPattern(brick, "repeat"); if (patBk) { ctx.fillStyle = patBk; ctx.fillRect(0, 0, ROOM_W, 260); ctx.fillRect(0, 820, ROOM_W, ROOM_H - 820); } }
        else { ctx.fillStyle = "#6e4234"; ctx.fillRect(0, 0, ROOM_W, 260); ctx.fillRect(0, 820, ROOM_W, ROOM_H - 820); }
        ctx.fillStyle = "#8a8e94"; ctx.fillRect(0, 250, ROOM_W, 18); ctx.fillRect(0, 812, ROOM_W, 18);
        ctx.fillStyle = "rgba(8,10,16,0.38)"; ctx.fillRect(0, 268, ROOM_W, 14); ctx.fillRect(0, 798, ROOM_W, 14);
        ctx.strokeStyle = "rgba(217,155,82,0.40)"; ctx.lineWidth = 6; ctx.setLineDash([48, 36]);
        ctx.beginPath(); ctx.moveTo(0, 540); ctx.lineTo(ROOM_W, 540); ctx.stroke(); ctx.setLineDash([]);
      }
      for (var sd = 0; sd < layout.decals.length; sd += 1) {
        var sDec = layout.decals[sd], sImg = imgs[sDec.key];
        if (!sImg) continue;
        ctx.save(); ctx.globalAlpha = sDec.alpha || 0.85; ctx.drawImage(sImg, sDec.x - sDec.w * 0.5, sDec.y - sDec.h * 0.5, sDec.w, sDec.h); ctx.restore();
      }
      ctx.save();
      for (var sl = 0; sl < layout.lights.length; sl += 1) {
        var sLt = layout.lights[sl], ly0 = Math.min(860, sLt.y + 40);
        var sRg = ctx.createRadialGradient(sLt.x, ly0, 4, sLt.x, ly0, sLt.r);
        sRg.addColorStop(0, "rgba(251,191,36,0.24)"); sRg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = sRg; ctx.beginPath(); ctx.arc(sLt.x, ly0, sLt.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      return cv;
    }

    // 1. Base brick floor + horizontal perspective foreshortening & biome palette wash
    if (brick) { var pat = ctx.createPattern(brick, "repeat"); if (pat) { ctx.fillStyle = pat; ctx.fillRect(0, 0, ROOM_W, ROOM_H); } }
    else { ctx.fillStyle = "#5b3b30"; ctx.fillRect(0, 0, ROOM_W, ROOM_H); }
    ctx.fillStyle = pal.floorWash; ctx.fillRect(0, 148, ROOM_W, ROOM_H - 148);

    // 2. Multi-noise crisp-inked masonry/concrete slab patches keyed off biome slabBias
    if (asphalt) {
      var wg = root.B2eWorldGrammar, bias = typeof pal.slabBias === "number" ? pal.slabBias : 0.52;
      var patchCv = document.createElement("canvas"); patchCv.width = 160; patchCv.height = 90;
      var pCtx = patchCv.getContext("2d"), patA = ctx.createPattern(asphalt, "repeat");
      for (var ry = 0; ry < 90; ry += 3) {
        for (var rx = 0; rx < 160; rx += 3) {
          var nv = wg && wg.sampleNoise2d ? wg.sampleNoise2d((seed | 0) + 91, rx * 0.14, ry * 0.14, 2.2) : hash3(seed, rx, ry);
          var a = Math.max(0, Math.min(1, (nv - bias) * 4.2));
          if (a > 0.04) { pCtx.fillStyle = "rgba(255,255,255," + a.toFixed(2) + ")"; pCtx.fillRect(rx, ry, 4, 4); }
        }
      }
      var maskCv = document.createElement("canvas"); maskCv.width = ROOM_W; maskCv.height = ROOM_H;
      var mCtx = maskCv.getContext("2d");
      if (patA) { mCtx.fillStyle = patA; mCtx.fillRect(0, 0, ROOM_W, ROOM_H); }
      mCtx.fillStyle = pal.floorWash; mCtx.fillRect(0, 0, ROOM_W, ROOM_H);
      // Razor-crisp inked stone slab grid + aggregate grit + top-left catchlight bevels (fixes blurry concrete mismatch!)
      for (var gi = 0; gi < 1400; gi += 1) {
        mCtx.fillStyle = (gi & 1) ? "rgba(255,248,236,0.12)" : "rgba(12,10,14,0.22)";
        mCtx.fillRect(108 + ((gi * 193) % (ROOM_W - 216)), 156 + ((gi * 107) % (ROOM_H - 242)), 2 + (gi & 1), 2);
      }
      mCtx.lineWidth = 2.2;
      for (var jy = 164; jy < ROOM_H - 80; jy += 64) {
        mCtx.strokeStyle = "rgba(14,12,16,0.62)"; mCtx.beginPath(); mCtx.moveTo(108, jy); mCtx.lineTo(ROOM_W - 108, jy); mCtx.stroke();
        mCtx.strokeStyle = "rgba(255,246,232,0.18)"; mCtx.beginPath(); mCtx.moveTo(108, jy + 2.5); mCtx.lineTo(ROOM_W - 108, jy + 2.5); mCtx.stroke();
        var jOff = ((jy / 64) & 1) * 56;
        for (var jx = 120 + jOff; jx < ROOM_W - 108; jx += 112) {
          mCtx.strokeStyle = "rgba(14,12,16,0.58)"; mCtx.beginPath(); mCtx.moveTo(jx, jy); mCtx.lineTo(jx, jy + 64); mCtx.stroke();
          mCtx.strokeStyle = "rgba(255,246,232,0.14)"; mCtx.beginPath(); mCtx.moveTo(jx + 2.5, jy + 2); mCtx.lineTo(jx + 2.5, jy + 62); mCtx.stroke();
        }
      }
      mCtx.globalCompositeOperation = "destination-in"; mCtx.drawImage(patchCv, 0, 0, ROOM_W, ROOM_H);
      ctx.drawImage(maskCv, 0, 0);
    }

    // 2b. Subtle horizontal floor tile perspective guide & biome center trim inlay (distinct from vertical walls!)
    ctx.save();
    ctx.strokeStyle = "rgba(14,12,16,0.22)"; ctx.lineWidth = 2;
    for (var fy = 220; fy < ROOM_H - 96; fy += 96) { ctx.beginPath(); ctx.moveTo(116, fy); ctx.lineTo(ROOM_W - 116, fy); ctx.stroke(); }
    if (layout.biome === "transit_vault" || layout.biome === "security_concourse") {
      ctx.strokeStyle = pal.trim; ctx.globalAlpha = 0.24; ctx.lineWidth = 4;
      ctx.strokeRect(184, 214, ROOM_W - 368, ROOM_H - 352);
    } else if (layout.biome === "sunken_atrium") {
      ctx.strokeStyle = pal.trim; ctx.globalAlpha = 0.18; ctx.lineWidth = 3;
      ctx.strokeRect(320, 260, ROOM_W - 640, ROOM_H - 440);
    }
    ctx.restore();

    // 3. Floor decals
    for (var di = 0; di < layout.decals.length; di += 1) {
      var dec = layout.decals[di], dImg = imgs[dec.key];
      if (!dImg) continue;
      ctx.save(); ctx.globalAlpha = dec.alpha || 0.9; ctx.drawImage(dImg, dec.x - dec.w * 0.5, dec.y - dec.h * 0.5, dec.w, dec.h); ctx.restore();
    }

    // 4. Heavy floor-to-wall AO drop gradient so horizontal floor sits cleanly below upright walls
    var gN = ctx.createLinearGradient(0, 146, 0, 224); gN.addColorStop(0, "rgba(6,8,14,0.72)"); gN.addColorStop(0.55, "rgba(6,8,14,0.24)"); gN.addColorStop(1, "rgba(6,8,14,0)");
    ctx.fillStyle = gN; ctx.fillRect(0, 146, ROOM_W, 78);
    var gW = ctx.createLinearGradient(98, 0, 166, 0); gW.addColorStop(0, "rgba(6,8,14,0.62)"); gW.addColorStop(1, "rgba(6,8,14,0)");
    ctx.fillStyle = gW; ctx.fillRect(98, 146, 68, ROOM_H - 146);
    var gE = ctx.createLinearGradient(ROOM_W - 98, 0, ROOM_W - 166, 0); gE.addColorStop(0, "rgba(6,8,14,0.62)"); gE.addColorStop(1, "rgba(6,8,14,0)");
    ctx.fillStyle = gE; ctx.fillRect(ROOM_W - 166, 146, 68, ROOM_H - 146);

    // 5. North, West & East perimeter walls + biome tint wash + crown cornice + open/sealed archways
    var wN = imgs["wall-north-seg"], wS = imgs["wall-side-seg"], wSA = imgs["wall-side-arch-open"];
    if (wN) { for (var nx = 0; nx < ROOM_W; nx += 280) ctx.drawImage(wN, nx, 0, Math.min(284, ROOM_W - nx), 156); }
    else { ctx.fillStyle = "#5c342b"; ctx.fillRect(0, 0, ROOM_W, 152); }
    ctx.fillStyle = pal.wallWash; ctx.fillRect(0, 0, ROOM_W, 154);
    ctx.fillStyle = pal.cornice; ctx.fillRect(0, 0, ROOM_W, 18);
    ctx.fillStyle = "#121014"; ctx.fillRect(0, 18, ROOM_W, 3);
    if (layout.doors & 1) {
      var nArch = imgs[isOpen ? "wall-north-arch-open" : "wall-north-arch-sealed"] || imgs["wall-north-arch-open"];
      if (nArch) ctx.drawImage(nArch, 822, 0, 276, 162);
    }
    if (wS) {
      for (var wy = 0; wy < ROOM_H; wy += 240) {
        ctx.drawImage(wS, 0, wy, 108, 246);
        ctx.save(); ctx.translate(ROOM_W, wy); ctx.scale(-1, 1); ctx.drawImage(wS, 0, 0, 108, 246); ctx.restore();
      }
      ctx.fillStyle = pal.wallWash; ctx.fillRect(0, 0, 108, ROOM_H); ctx.fillRect(ROOM_W - 108, 0, 108, ROOM_H);
    }
    if ((layout.doors & 8) && wSA) { ctx.save(); ctx.translate(128, 420); ctx.scale(-1, 1); ctx.drawImage(wSA, 0, 0, 128, 240); ctx.restore(); }
    if ((layout.doors & 2) && wSA) ctx.drawImage(wSA, ROOM_W - 128, 420, 128, 240);

    // 6a. Biome-matched inked granite baseboard plinths + crisp vertical-to-horizontal perspective seam
    ctx.save();
    var drawNorthPlinth = function (x0, x1) {
      if (x1 <= x0) return;
      ctx.fillStyle = pal.plinth; ctx.fillRect(x0, 146, x1 - x0, 16);
      ctx.fillStyle = pal.plinthHi; ctx.fillRect(x0, 146, x1 - x0, 4);
      ctx.fillStyle = "#141114"; ctx.fillRect(x0, 144, x1 - x0, 2); ctx.fillRect(x0, 161, x1 - x0, 3);
      var bSh = ctx.createLinearGradient(0, 164, 0, 192); bSh.addColorStop(0, "rgba(6,8,14,0.56)"); bSh.addColorStop(1, "rgba(6,8,14,0)");
      ctx.fillStyle = bSh; ctx.fillRect(x0, 164, x1 - x0, 28);
      ctx.fillStyle = "#141114"; for (var bx = x0 + 96; bx < x1 - 12; bx += 96) ctx.fillRect(bx, 146, 2, 16);
    };
    if (layout.doors & 1) { drawNorthPlinth(104, 846); drawNorthPlinth(1074, ROOM_W - 104); } else drawNorthPlinth(104, ROOM_W - 104);
    var drawSidePlinth = function (x0, y0, y1, isEast) {
      if (y1 <= y0) return;
      ctx.fillStyle = pal.plinth; ctx.fillRect(x0, y0, 12, y1 - y0);
      ctx.fillStyle = pal.plinthHi; ctx.fillRect(isEast ? x0 + 9 : x0, y0, 3, y1 - y0);
      ctx.fillStyle = "#141114"; ctx.fillRect(x0 - 1, y0, 2, y1 - y0); ctx.fillRect(x0 + 11, y0, 2, y1 - y0);
      var sSh = ctx.createLinearGradient(isEast ? x0 : x0 + 12, 0, isEast ? x0 - 20 : x0 + 32, 0);
      sSh.addColorStop(0, "rgba(6,8,14,0.48)"); sSh.addColorStop(1, "rgba(6,8,14,0)");
      ctx.fillStyle = sSh; ctx.fillRect(isEast ? x0 - 20 : x0 + 12, y0, 20, y1 - y0);
      ctx.fillStyle = "#141114"; for (var by = y0 + 84; by < y1 - 10; by += 84) ctx.fillRect(x0, by, 12, 2);
    };
    if (layout.doors & 8) { drawSidePlinth(104, 160, 456, false); drawSidePlinth(104, 624, ROOM_H - 86, false); } else drawSidePlinth(104, 160, ROOM_H - 86, false);
    if (layout.doors & 2) { drawSidePlinth(ROOM_W - 116, 160, 456, true); drawSidePlinth(ROOM_W - 116, 624, ROOM_H - 86, true); } else drawSidePlinth(ROOM_W - 116, 160, ROOM_H - 86, true);

    // 6b. Diegetic stone threshold runners & biome-accented exit light spill
    var openSpill = function (gx, gy, gx1, gy1, rad) {
      var sg = ctx.createRadialGradient(gx, gy, 10, gx1, gy1, rad);
      sg.addColorStop(0, "rgba(251,191,36,0.22)"); sg.addColorStop(0.55, "rgba(180,140,88,0.09)"); sg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(gx1, gy1, rad, 0, Math.PI * 2); ctx.fill();
    };
    if (layout.doors & 1) { ctx.fillStyle = "rgba(18,14,12,0.30)"; ctx.fillRect(884, 148, 152, 130); ctx.strokeStyle = pal.trim; ctx.globalAlpha = 0.28; ctx.lineWidth = 2; ctx.strokeRect(886, 150, 148, 126); ctx.globalAlpha = 1; openSpill(960, 158, 960, 215, 220); }
    if (layout.doors & 4) { ctx.fillStyle = "rgba(18,14,12,0.30)"; ctx.fillRect(884, ROOM_H - 196, 152, 140); ctx.strokeStyle = pal.trim; ctx.globalAlpha = 0.28; ctx.lineWidth = 2; ctx.strokeRect(886, ROOM_H - 194, 148, 136); ctx.globalAlpha = 1; openSpill(960, ROOM_H - 96, 960, ROOM_H - 165, 220); }
    if (layout.doors & 8) { ctx.fillStyle = "rgba(18,14,12,0.30)"; ctx.fillRect(102, 468, 126, 144); ctx.strokeStyle = pal.trim; ctx.globalAlpha = 0.28; ctx.lineWidth = 2; ctx.strokeRect(104, 470, 122, 140); ctx.globalAlpha = 1; openSpill(118, 540, 178, 540, 210); }
    if (layout.doors & 2) { ctx.fillStyle = "rgba(18,14,12,0.30)"; ctx.fillRect(ROOM_W - 228, 468, 126, 144); ctx.strokeStyle = pal.trim; ctx.globalAlpha = 0.28; ctx.lineWidth = 2; ctx.strokeRect(ROOM_W - 226, 470, 122, 140); ctx.globalAlpha = 1; openSpill(ROOM_W - 118, 540, ROOM_W - 178, 540, 210); }
    ctx.restore();
    return cv;
  }

  function bakeLightingMaps(layout) {
    if (typeof document === "undefined") return { normalCanvas: null, depthCanvas: null };
    var lw = 480, lh = 270, sx = lw / ROOM_W, sy = lh / ROOM_H, wb = layout.walkBounds || WALK_BOUNDS;
    var nCv = document.createElement("canvas"); nCv.width = lw; nCv.height = lh;
    var nCtx = nCv.getContext("2d"); nCtx.fillStyle = "rgb(128,128,255)"; nCtx.fillRect(0, 0, lw, lh);
    var dCv = document.createElement("canvas"); dCv.width = lw; dCv.height = lh;
    var dCtx = dCv.getContext("2d"); dCtx.fillStyle = "rgb(42,42,42)"; dCtx.fillRect(0, 0, lw, lh);
    if (!layout.openStreet) {
      nCtx.fillStyle = "rgb(128,196,200)"; nCtx.fillRect(0, 0, lw, wb.minY * sy);
      nCtx.fillStyle = "rgb(192,128,200)"; nCtx.fillRect(0, 0, wb.minX * sx, lh);
      nCtx.fillStyle = "rgb(64,128,200)"; nCtx.fillRect(wb.maxX * sx, 0, lw - wb.maxX * sx, lh);
      nCtx.fillStyle = "rgb(128,88,200)"; nCtx.fillRect(0, wb.maxY * sy, lw, lh - wb.maxY * sy);
      dCtx.fillStyle = "rgb(215,215,215)";
      dCtx.fillRect(0, 0, lw, wb.minY * sy); dCtx.fillRect(0, 0, wb.minX * sx, lh);
      dCtx.fillRect(wb.maxX * sx, 0, lw - wb.maxX * sx, lh); dCtx.fillRect(0, wb.maxY * sy, lw, lh - wb.maxY * sy);
      if (layout.doors & 1) { nCtx.fillStyle = "rgb(128,128,255)"; nCtx.fillRect(850 * sx, 0, 220 * sx, wb.minY * sy); dCtx.fillStyle = "rgb(18,18,18)"; dCtx.fillRect(850 * sx, 0, 220 * sx, wb.minY * sy); }
      if (layout.doors & 4) { nCtx.fillStyle = "rgb(128,128,255)"; nCtx.fillRect(850 * sx, wb.maxY * sy, 220 * sx, lh - wb.maxY * sy); dCtx.fillStyle = "rgb(18,18,18)"; dCtx.fillRect(850 * sx, wb.maxY * sy, 220 * sx, lh - wb.maxY * sy); }
      if (layout.doors & 8) { nCtx.fillStyle = "rgb(128,128,255)"; nCtx.fillRect(0, 460 * sy, wb.minX * sx, 160 * sy); dCtx.fillStyle = "rgb(18,18,18)"; dCtx.fillRect(0, 460 * sy, wb.minX * sx, 160 * sy); }
      if (layout.doors & 2) { nCtx.fillStyle = "rgb(128,128,255)"; nCtx.fillRect(wb.maxX * sx, 460 * sy, lw - wb.maxX * sx, 160 * sy); dCtx.fillStyle = "rgb(18,18,18)"; dCtx.fillRect(wb.maxX * sx, 460 * sy, lw - wb.maxX * sx, 160 * sy); }
    }
    var pList = layout.pillars || [];
    for (var pi = 0; pi < pList.length; pi += 1) {
      var p = pList[pi], px = p.x * sx, py = p.y * sy, pw = Math.max(2, p.w * sx), ph = Math.max(2, p.h * sy);
      dCtx.fillStyle = "rgb(165,165,165)"; dCtx.fillRect(px, py, pw, ph);
      nCtx.fillStyle = "rgb(128,180,210)"; nCtx.fillRect(px, py + ph * 0.65, pw, ph * 0.35);
      nCtx.fillStyle = "rgb(176,128,210)"; nCtx.fillRect(px, py, pw * 0.25, ph);
      nCtx.fillStyle = "rgb(80,128,210)"; nCtx.fillRect(px + pw * 0.75, py, pw * 0.25, ph);
    }
    return { normalCanvas: nCv, depthCanvas: dCv };
  }

  function getOrBakeRoom(kitId, rm, g, opts) {
    var id = kitId || "f1-courtyard", rec = kits[id];
    if (!rec || !rec.ready) return null;
    var isOpen = opts && opts.doorsOpen !== undefined ? Boolean(opts.doorsOpen) : Boolean(rm.cleared);
    var seed = (g && (g.floorSeed || g.runSeed || g.seed)) || 1337;
    var locked = (opts && opts.lockedMask) || 0;
    var biomeTag = (rm && rm.biome) || "";
    var key = id + ":" + seed + ":" + locked + ":" + ((g && typeof g.floorNum === "number") ? g.floorNum : 1) + ":" + ((g && g.roomZ) || 0) + ":" + (rm.x || 0) + ":" + (rm.y || 0) + ":" + (rm.type || 0) + ":" + (rm.archetype || "") + ":" + biomeTag + ":" + (rm.doors || 0) + ":" + (isOpen ? 1 : 0);
    if (roomCache[key]) return roomCache[key];

    var layout = buildRoomLayout(rm, seed);
    layout.lights = layout.lights.filter(function (l) {
      l.radius = l.r;
      var edge = l.x === 960 && l.y === 175 ? 1 : l.x === 1785 ? 2 : l.x === 960 && l.y === 955 ? 4 : l.x === 135 ? 8 : 0;
      return !edge || (isOpen && !(locked & edge));
    });
    var bgCanvas = bakeFloorAndWalls(rec, layout, seed, isOpen && !(locked & 1));
    var lm = bakeLightingMaps(layout);
    var pal = BIOME_PALETTES[layout.biome] || BIOME_PALETTES.brick_arcade;
    var baked = {
      kitId: id, key: key, bgCanvas: bgCanvas, normalCanvas: lm.normalCanvas, depthCanvas: lm.depthCanvas,
      ambient: pal.ambient || "#3b4760", ambientStrength: 0.48,
      grid: layout.grid, walkBounds: layout.walkBounds, props: layout.props, pillars: layout.pillars,
      lights: layout.lights, southDoors: layout.southDoors, isOpen: isOpen && !(locked & 4),
      archetype: layout.archetype, biome: layout.biome, openStreet: layout.openStreet,
    };
    roomCache[key] = baked; cacheOrder.push(key);
    while (cacheOrder.length > MAX_CACHE) delete roomCache[cacheOrder.shift()];
    return baked;
  }

  function drawModularBg(ctx, rc, baked) {
    if (!ctx || !baked || !baked.bgCanvas) return;
    var src = baked.bgCanvas, hd = rc.A && rc.A.abHd2dLighting;
    var m = (rc.rm && rc.rm.visionMap) || { roomW: ROOM_W, roomH: ROOM_H, lights: baked.lights || [], ambient: baked.ambient || "#3b4760", ambientStrength: baked.ambientStrength || 0.48 };
    if (hd && hd.isEnabled && hd.isEnabled() && hd.renderLitRoomToCanvas) {
      var camInfo = { cx: (rc.rCamX || 0) + (rc.effViewW || ROOM_W) * 0.5, cy: (rc.rCamY || 0) + (rc.effViewH || ROOM_H) * 0.5 };
      var lit = hd.renderLitRoomToCanvas({ id: baked.key, bgImg: baked.bgCanvas, normalImg: baked.normalCanvas || null, depthImg: baked.depthCanvas || null, map: m }, rc.g, (rc.g && rc.g.time) || 0, camInfo);
      if (lit) src = lit;
    }
    ctx.drawImage(src, rc.WX(0), rc.WY(0), ROOM_W * rc.sxScale, ROOM_H * rc.syScale);
    if (hd && hd.isEnabled && hd.isEnabled() && hd.drawAtmosphericLightBlooms) {
      hd.drawAtmosphericLightBlooms(ctx, m, rc.WX, rc.WY, rc.sc, (rc.g && rc.g.time) || 0);
    }
  }

  function pushModularProps(rc, baked, depthItems, orderSeq) {
    if (!baked || !depthItems) return orderSeq;
    var seq = orderSeq || 0, rec = kits[baked.kitId];
    if (!rec) return seq;
    var imgs = rec.images;
    for (var i = 0; i < baked.props.length; i += 1) {
      (function (pr) {
        var img = imgs[pr.key] || (pr.key === "prop-steam-vent" ? imgs["prop-pipe-manifold"] : (pr.key === "prop-supply-locker" ? imgs["prop-archive-shelf"] : null));
        if (!img) return;
        var sx = rc.WX(pr.x), sy = rc.WY(pr.y), dw = pr.w * rc.sxScale, dh = pr.h * rc.syScale;
        depthItems.push({
          kind: "entity", y: pr.y, z: 0, sxMin: sx - dw * 0.5, sxMax: sx + dw * 0.5, syMin: sy - dh, syMax: sy + 18 * rc.sc, order: seq++,
          draw: function () {
            var c = rc.A ? rc.A.ctx : null;
            if (!c) return;
            c.save();
            c.fillStyle = "rgba(8,10,16,0.42)";
            c.beginPath(); c.ellipse(sx, sy + 4 * rc.sc, dw * 0.40, 10 * rc.sc, 0, 0, Math.PI * 2); c.fill();
            c.drawImage(img, sx - dw * 0.5, sy - dh * 0.90, dw, dh);
            c.restore();
          },
        });
      })(baked.props[i]);
    }
    var southWall = baked.openStreet ? null : imgs["wall-south-cap"];
    if (southWall) {
      depthItems.push({
        kind: "entity", y: ROOM_H + 10, z: 60, order: seq++,
        draw: function () {
          var c = rc.A ? rc.A.ctx : null;
          if (!c) return;
          var segW = 280, dy = rc.WY(ROOM_H - 86), dh = 86 * rc.syScale;
          for (var x = 0; x < ROOM_W; x += segW) {
            if (baked.southDoors && x + segW > 840 && x < 1080) {
              if (x < 840) c.drawImage(southWall, rc.WX(x), dy, (840 - x) * rc.sxScale, dh);
              if (x + segW > 1080) c.drawImage(southWall, rc.WX(1080), dy, (x + segW - 1080) * rc.sxScale, dh);
              continue;
            }
            c.drawImage(southWall, rc.WX(x), dy, Math.min(segW + 4, ROOM_W - x) * rc.sxScale, dh);
          }
          if (baked.southDoors && !baked.isOpen) {
            c.fillStyle = "rgba(22,26,32,0.88)";
            for (var b = -3; b <= 3; b += 1) c.fillRect(rc.WX(960 + b * 32 - 3), dy, 6 * rc.sxScale, dh * 0.85);
          }
        },
      });
    }
    return seq;
  }

  function toSceneSpec(rm, g) {
    var layout = buildRoomLayout(rm, g);
    var specApi = (typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : null));
    var bss = specApi && specApi.B2eSceneSpec;
    if (bss && typeof bss.normalizeRoomScene === "function") {
      return bss.normalizeRoomScene({ id: layout.id || (rm && rm.archetype) || "modular", mode: "modular25d", doors: layout.doors, walkBounds: layout.walkBounds || WALK_BOUNDS, grid: layout.grid, lights: layout.lights, props: layout.props });
    }
    return { id: layout.id || "modular", mode: "modular25d", doors: layout.doors, walkBounds: layout.walkBounds || WALK_BOUNDS, grid: layout.grid, lights: layout.lights || [], standees: layout.props || [], source: "modular25d" };
  }

  var FLOOR_3D = {
    1: { name: "MBTA COURTYARD", fl: "dungeon-brick-moss", wl: "dungeon-brick-moss", tr: "dungeon-slate-tile", flC: [0.54, 0.44, 0.38], wlC: [0.56, 0.34, 0.28], skyT: [0.11, 0.14, 0.22], skyH: [0.36, 0.26, 0.22], fog: [0.22, 0.18, 0.18], ambS: [0.46, 0.48, 0.58], ambG: [0.24, 0.19, 0.16], keyL: [1.0, 0.78, 0.42], set: "prop-transit-kiosk" },
    2: { name: "SKYBRIDGE OVERPASS", fl: "security-concrete", wl: "abandoned-facade", tr: "foundry-steel-grate", flC: [0.44, 0.48, 0.54], wlC: [0.48, 0.40, 0.38], skyT: [0.09, 0.14, 0.26], skyH: [0.26, 0.34, 0.48], fog: [0.18, 0.23, 0.32], ambS: [0.44, 0.50, 0.64], ambG: [0.20, 0.21, 0.26], keyL: [0.96, 0.80, 0.46], set: "prop-steward-pylon" },
    3: { name: "BAY 3 FOUNDRY", fl: "foundry-steel-grate", wl: "plain-brick", tr: "granite-curb", flC: [0.52, 0.38, 0.32], wlC: [0.52, 0.28, 0.22], skyT: [0.16, 0.09, 0.08], skyH: [0.48, 0.22, 0.12], fog: [0.28, 0.15, 0.11], ambS: [0.52, 0.36, 0.30], ambG: [0.28, 0.16, 0.12], keyL: [1.0, 0.54, 0.20], set: "prop-foundry-furnace" },
    4: { name: "CRYO VAULT", fl: "cryo-panel-frost", wl: "cryo-panel-frost", tr: "dungeon-slate-tile", flC: [0.42, 0.58, 0.68], wlC: [0.36, 0.50, 0.62], skyT: [0.07, 0.16, 0.26], skyH: [0.18, 0.38, 0.52], fog: [0.14, 0.26, 0.34], ambS: [0.40, 0.60, 0.72], ambG: [0.16, 0.24, 0.30], keyL: [0.42, 0.88, 1.0], set: "prop-cryo-pod" },
    5: { name: "MIRROR ARCHIVES", fl: "archive-parquet-stone", wl: "brownstone-carved", tr: "limestone-ashlar", flC: [0.60, 0.50, 0.38], wlC: [0.54, 0.42, 0.34], skyT: [0.13, 0.11, 0.19], skyH: [0.42, 0.31, 0.22], fog: [0.24, 0.19, 0.17], ambS: [0.50, 0.45, 0.42], ambG: [0.26, 0.20, 0.16], keyL: [1.0, 0.82, 0.48], set: "prop-archive-shelf" },
    10: { name: "GLASS CONSERVATORY", fl: "conservatory-terrazzo", wl: "limestone-ashlar", tr: "granite-curb", flC: [0.64, 0.68, 0.58], wlC: [0.58, 0.60, 0.54], skyT: [0.10, 0.22, 0.28], skyH: [0.38, 0.52, 0.44], fog: [0.20, 0.30, 0.28], ambS: [0.54, 0.66, 0.58], ambG: [0.24, 0.28, 0.24], keyL: [0.80, 1.0, 0.74], set: "prop-conservatory-planter" },
  };
  var BIOME_3D = {
    sunken_atrium: { fl: "dungeon-slate-tile", tint: [0.84, 0.96, 1.06], acc: [0.36, 0.92, 0.84] },
    brick_arcade: { fl: "dungeon-brick-moss", tint: [1.04, 0.92, 0.86], acc: [0.98, 0.75, 0.16] },
    transit_vault: { fl: "security-concrete", tint: [0.86, 0.92, 1.04], acc: [0.96, 0.80, 0.12] },
    flooded_boiler: { fl: "foundry-steel-grate", tint: [1.04, 0.88, 0.82], acc: [0.98, 0.56, 0.24] },
    overgrown_courtyard: { fl: "dungeon-brick-moss", tint: [0.88, 1.04, 0.88], acc: [0.52, 0.94, 0.66] },
    security_concourse: { fl: "security-concrete", tint: [0.84, 0.90, 1.06], acc: [0.24, 0.76, 0.98] },
  };

  function resolveSceneSpec() {
    if (root && root.B2eSceneSpec) return root.B2eSceneSpec;
    if (typeof require === "function") { try { return require("./scene-spec"); } catch (_e) { return null; } }
    return null;
  }

  function buildMetricDungeonSpec(rm, g, opts) {
    var sp = resolveSceneSpec();
    if (!sp || typeof sp.compileMetricScene !== "function") return null;
    var makeBox = sp.makeBox, o = opts || {};
    var fNum = Math.max(1, Math.min(10, Math.round(Number(g && g.floorNum) || 1)));
    var ft = FLOOR_3D[fNum === 6 ? 2 : (fNum === 7 ? 5 : (fNum === 8 ? 3 : (fNum === 9 ? 4 : (FLOOR_3D[fNum] ? fNum : 1))))];
    var isBoss = Boolean(rm && rm.type === 7), seed = (g && (g.floorSeed || g.runSeed || g.seed)) || (typeof g === "number" ? g : 1337);
    var rx = (rm && typeof rm.x === "number") ? rm.x : 4, ry = (rm && typeof rm.y === "number") ? rm.y : 4;
    var rSeed = ((seed | 0) ^ Math.imul(rx + 3, 7919) ^ Math.imul(ry + 5, 104729) ^ Math.imul(fNum, 31337)) | 0;
    var arch = (rm && rm.archetype) || (isBoss ? "boss_arena" : "transit_plaza");
    var biomeKey = resolveBiomeKey(rm, rSeed), bm = BIOME_3D[biomeKey] || BIOME_3D.brick_arcade;
    var doors = (rm && typeof rm.doors === "number") ? (rm.doors & 15) : 15;
    var doorsOpen = o.doorsOpen !== undefined ? Boolean(o.doorsOpen) : Boolean(rm && rm.cleared), lockedMask = o.lockedMask || 0;
    var flTex = fNum === 1 ? bm.fl : ft.fl, wlTex = ft.wl, trTex = ft.tr;
    var mulC = function (a, b) { return [Math.min(1, a[0] * b[0]), Math.min(1, a[1] * b[1]), Math.min(1, a[2] * b[2])]; };
    var flCol = mulC(ft.flC, bm.tint), wlCol = mulC(ft.wlC, bm.tint), plCol = [0.46, 0.45, 0.44];
    var meshes = [], decals = [], standees = [], lights = [], ramps = [], ledges = [], bounceVents = [], blinkGrates = [];

    meshes.push(
      makeBox("d-apron", "ground", -26, -0.75, -14, 26, -0.38, 14, { color: [0.06, 0.08, 0.11] }),
      makeBox("d-floor", "ground", -17.8, -0.40, -8.2, 17.8, 0.0, 8.6, { textureKey: flTex, color: flCol, repeatU: 10, repeatV: 5, label: "Floor" }),
      makeBox("d-inlay", "trim", -10.5, -0.02, -4.4, 10.5, 0.014, 4.4, { textureKey: trTex, color: mulC(flCol, [0.85, 0.85, 0.90]), repeatU: 6, repeatV: 3 })
    );
    var addDoorBars = function (id, x0, z0, x1, z1, h, alongX) {
      for (var k = 0; k < 4; k += 1) {
        var u = (k + 0.5) / 4;
        if (alongX) meshes.push(makeBox(id + "-b" + k, "gate", x0 + (x1 - x0) * u - 0.09, 0, z0, x0 + (x1 - x0) * u + 0.09, h, z1, { textureKey: "iron-railing", color: [0.16, 0.18, 0.22] }));
        else meshes.push(makeBox(id + "-b" + k, "gate", x0, 0, z0 + (z1 - z0) * u - 0.09, x1, h, z0 + (z1 - z0) * u + 0.09, { textureKey: "iron-railing", color: [0.16, 0.18, 0.22] }));
      }
      meshes.push(makeBox(id + "-seal", "trim", x0, h * 0.52, z0, x1, h * 0.52 + 0.16, z1, { color: [0.92, 0.24, 0.24], emissive: 0.75 }));
    };

    if (doors & 1) {
      var nOpen = doorsOpen && !(lockedMask & 1);
      meshes.push(
        makeBox("wn-w", "wall", -18, 0, -8.6, -2.2, 4.6, -7.5, { textureKey: wlTex, color: wlCol, repeatU: 4.2, repeatV: 1.4 }),
        makeBox("wn-e", "wall", 2.2, 0, -8.6, 18, 4.6, -7.5, { textureKey: wlTex, color: wlCol, repeatU: 4.2, repeatV: 1.4 }),
        makeBox("wn-hdr", "wall", -2.5, 3.25, -8.6, 2.5, 4.65, -7.45, { textureKey: "granite-curb", color: plCol, repeatU: 2, repeatV: 0.5 }),
        makeBox("wn-jw", "trim", -2.55, 0, -8.65, -2.1, 3.35, -7.35, { textureKey: "granite-curb", color: plCol }),
        makeBox("wn-je", "trim", 2.1, 0, -8.65, 2.55, 3.35, -7.35, { textureKey: "granite-curb", color: plCol }),
        makeBox("wn-cfl", "ground", -2.4, -0.35, -12.4, 2.4, 0, -7.4, { textureKey: trTex, color: mulC(flCol, [0.7, 0.7, 0.7]), repeatU: 1.8, repeatV: 2 }),
        makeBox("wn-cbk", "wall", -2.8, 0, -12.6, 2.8, 4.2, -12, { textureKey: wlTex, color: mulC(wlCol, [0.45, 0.45, 0.45]) })
      );
      if (nOpen) { meshes.push(makeBox("wn-thr", "trim", -2.1, 0.01, -7.9, 2.1, 0.06, -7.1, { color: bm.acc, emissive: 0.35 })); lights.push({ x: 0, y: 2.8, z: -7.1, color: ft.keyL, radius: 10.5, intensity: 1.35 }); }
      else addDoorBars("wn-lock", -2.05, -7.95, 2.05, -7.75, 3.2, true);
    } else meshes.push(makeBox("wn-full", "wall", -18, 0, -8.6, 18, 4.6, -7.5, { textureKey: wlTex, color: wlCol, repeatU: 9.5, repeatV: 1.4 }));
    meshes.push(makeBox("wn-corn", "trim", -18.1, 4.55, -8.7, 18.1, 4.92, -7.35, { textureKey: "granite-curb", color: plCol, repeatU: 14, repeatV: 0.3 }));

    for (var swi = 0; swi < 2; swi += 1) {
      var isE = swi === 1, bit = isE ? 2 : 8, x0 = isE ? 16.8 : -18, x1 = isE ? 18 : -16.8, id = isE ? "we" : "ww";
      if (doors & bit) {
        var sOpen = doorsOpen && !(lockedMask & bit), bx = isE ? 17.25 : -17.45;
        meshes.push(
          makeBox(id + "-n", "wall", x0, 0, -8.4, x1, 4.2, -1.9, { textureKey: wlTex, color: wlCol, repeatU: 2.2, repeatV: 1.3 }),
          makeBox(id + "-s", "wall", x0, 0, 1.9, x1, 4.2, 8.4, { textureKey: wlTex, color: wlCol, repeatU: 2.2, repeatV: 1.3 }),
          makeBox(id + "-hdr", "wall", x0 - 0.05, 3.1, -2.2, x1 + 0.05, 4.25, 2.2, { textureKey: "granite-curb", color: plCol }),
          makeBox(id + "-jn", "trim", x0 - 0.1, 0, -2.25, x1 + 0.1, 3.2, -1.85, { textureKey: "granite-curb", color: plCol }),
          makeBox(id + "-js", "trim", x0 - 0.1, 0, 1.85, x1 + 0.1, 3.2, 2.25, { textureKey: "granite-curb", color: plCol }),
          makeBox(id + "-cfl", "ground", isE ? 16.7 : -21.2, -0.35, -2.1, isE ? 21.2 : -16.7, 0, 2.1, { textureKey: trTex, color: mulC(flCol, [0.7, 0.7, 0.7]) })
        );
        if (sOpen) { meshes.push(makeBox(id + "-thr", "trim", isE ? 16.2 : -17, 0.01, -1.8, isE ? 17 : -16.2, 0.06, 1.8, { color: bm.acc, emissive: 0.35 })); lights.push({ x: isE ? 15.8 : -15.8, y: 2.6, z: 0, color: ft.keyL, radius: 10, intensity: 1.3 }); }
        else addDoorBars(id + "-lock", bx, -1.8, bx + 0.2, 1.8, 3.05, false);
      } else meshes.push(makeBox(id + "-full", "wall", x0, 0, -8.4, x1, 4.2, 8.4, { textureKey: wlTex, color: wlCol, repeatU: 4.8, repeatV: 1.3 }));
    }

    if (doors & 4) {
      var sDoorOpen = doorsOpen && !(lockedMask & 4);
      meshes.push(
        makeBox("ws-w", "wall", -18, 0, 7.8, -2.2, 0.78, 8.5, { textureKey: "granite-curb", color: plCol, repeatU: 6, repeatV: 0.4 }),
        makeBox("ws-e", "wall", 2.2, 0, 7.8, 18, 0.78, 8.5, { textureKey: "granite-curb", color: plCol, repeatU: 6, repeatV: 0.4 }),
        makeBox("ws-jw", "trim", -2.55, 0, 7.7, -2.1, 1.15, 8.6, { textureKey: "granite-curb", color: plCol }),
        makeBox("ws-je", "trim", 2.1, 0, 7.7, 2.55, 1.15, 8.6, { textureKey: "granite-curb", color: plCol })
      );
      if (sDoorOpen) { meshes.push(makeBox("ws-thr", "trim", -2.1, 0.01, 7.2, 2.1, 0.06, 8, { color: bm.acc, emissive: 0.35 })); lights.push({ x: 0, y: 2.2, z: 7.1, color: ft.keyL, radius: 9.5, intensity: 1.2 }); }
      else addDoorBars("ws-lock", -2.05, 7.85, 2.05, 8.05, 1.1, true);
    } else meshes.push(makeBox("ws-full", "wall", -18, 0, 7.8, 18, 0.78, 8.5, { textureKey: "granite-curb", color: plCol, repeatU: 12, repeatV: 0.4 }));

    var flip = hash3(rSeed, 7, 9) > 0.5 ? 1 : -1;
    var addSt = function (id, key, x, z, hM, asp, sw, sd) { standees.push({ id: id, key: key, kind: "prop", x: x, z: z, height_m: hM, aspect: asp, projection: "front_0deg", solidW_m: sw || 0, solidD_m: sd || 0 }); };
    if (isBoss) {
      ledges.push({ id: "b-lg-nw", x0: -14.8, x1: -10.8, z0: -6.2, z1: -3.8, y: 0.65, textureKey: trTex }, { id: "b-lg-se", x0: 10.8, x1: 14.8, z0: 3.8, z1: 6.2, y: 0.65, textureKey: trTex });
      ramps.push({ id: "b-rm-nw", x0: -10.8, x1: -8.4, z0: -6.2, z1: -3.8, y0: 0, y1: 0.65, dir: "w", textureKey: "granite-curb" }, { id: "b-rm-se", x0: 8.4, x1: 10.8, z0: 3.8, z1: 6.2, y0: 0, y1: 0.65, dir: "e", textureKey: "granite-curb" });
      bounceVents.push({ id: "b-v1", x: -11.4, z: 4.8, radiusM: 0.92, power: 700 }, { id: "b-v2", x: 11.4, z: -4.8, radiusM: 0.92, power: 700 });
      addSt("bc-nw", ft.set, -14.6, -5.6, 2.8, 0.72, 0.9, 0.7); addSt("bc-ne", ft.set, 14.6, -5.6, 2.8, 0.72, 0.9, 0.7);
      addSt("bc-sw", "prop-pillar-brick", -14.6, 5.6, 2.9, 0.56, 1.0, 0.8); addSt("bc-se", "prop-pillar-brick", 14.6, 5.6, 2.9, 0.56, 1.0, 0.8);
    } else if (arch === "salvage_market" || arch === "triage_bay" || arch === "relay_substation" || arch === "relic_alcove") {
      ledges.push({ id: "sp-lg-w", x0: -13.6, x1: -9.6, z0: -5.4, z1: -2.8, y: 0.60, textureKey: trTex }, { id: "sp-lg-e", x0: 9.6, x1: 13.6, z0: 2.8, z1: 5.4, y: 0.60, textureKey: trTex });
      ramps.push({ id: "sp-rm-w", x0: -9.6, x1: -7.2, z0: -5.4, z1: -2.8, y0: 0, y1: 0.60, dir: "w", textureKey: "granite-curb" }, { id: "sp-rm-e", x0: 7.2, x1: 9.6, z0: 2.8, z1: 5.4, y0: 0, y1: 0.60, dir: "e", textureKey: "granite-curb" });
      bounceVents.push({ id: "sp-v1", x: -10.8, z: 4.4, radiusM: 0.88, power: 685 });
      if (arch === "salvage_market") addSt("sp-main", "prop-market-stall", 0, -0.4, 3.2, 1.15, 3.1, 1.2);
      else if (arch === "triage_bay") addSt("sp-main", "prop-triage-bay", 0, -0.4, 3.1, 1.04, 2.6, 1.1);
      else if (arch === "relay_substation") addSt("sp-main", "prop-relay-conduit", 0, -0.4, 3.1, 0.68, 1.4, 0.9);
      else { addSt("sp-ar1", "prop-archive-shelf", -6.2, -5.6, 2.8, 0.56, 1.1, 0.7); addSt("sp-ar2", "prop-archive-shelf", 6.2, -5.6, 2.8, 0.56, 1.1, 0.7); }
      addSt("sp-s1", ft.set, -14.2, 5.4, 2.6, 0.74, 1.0, 0.7); addSt("sp-s2", "prop-planter-ivy", 14.2, -5.4, 1.65, 1.12, 1.3, 0.75);
    } else {
      var lx0 = flip > 0 ? -12.8 : 8.4, lx1 = flip > 0 ? -8.4 : 12.8, rx0 = flip > 0 ? -8.4 : 6.0, rx1 = flip > 0 ? -6.0 : 8.4;
      ledges.push({ id: "c-lg-1", x0: lx0, x1: lx1, z0: -5.4, z1: -2.8, y: 0.62, textureKey: trTex }, { id: "c-lg-2", x0: -lx1, x1: -lx0, z0: 2.8, z1: 5.4, y: 0.62, textureKey: trTex });
      ramps.push({ id: "c-rm-1", x0: rx0, x1: rx1, z0: -5.4, z1: -2.8, y0: 0, y1: 0.62, dir: flip > 0 ? "w" : "e", textureKey: "granite-curb" }, { id: "c-rm-2", x0: -rx1, x1: -rx0, z0: 2.8, z1: 5.4, y0: 0, y1: 0.62, dir: flip > 0 ? "e" : "w", textureKey: "granite-curb" });
      bounceVents.push({ id: "c-v1", x: flip > 0 ? 10.6 : -10.6, z: -4.2, radiusM: 0.90, power: 690 }, { id: "c-v2", x: flip > 0 ? -10.6 : 10.6, z: 4.2, radiusM: 0.90, power: 690 });
      blinkGrates.push({ id: "c-bg-1", x0: flip > 0 ? -14.2 : 13.6, x1: flip > 0 ? -13.6 : 14.2, z0: 2.6, z1: 5.2, h: 1.85, blinkPassable: true });
      var archProp = arch === "fuel_depot" ? "prop-pipe-manifold" : (arch === "archive_study" ? "prop-archive-shelf" : (arch === "security_checkpoint" ? "prop-jersey-barrier" : "prop-transit-kiosk"));
      addSt("c-p1", ft.set, -14.4, -5.8, 2.7, 0.72, 1.0, 0.75); addSt("c-p2", archProp, 14.4, -5.8, 2.3, 0.85, 1.1, 0.75);
      addSt("c-p3", "prop-planter-ivy", -14.4, 5.8, 1.6, 1.15, 1.2, 0.75); addSt("c-p4", "prop-pillar-brick", 14.4, 5.8, 2.7, 0.56, 0.95, 0.75);
      if (arch === "fuel_depot" || arch === "security_checkpoint") addSt("c-cov", "prop-jersey-barrier", flip * 4.8, 0.0, 1.0, 1.9, 1.85, 0.65);
    }
    addSt("dl-nw", "prop-lamp-post", -6.4, -6.4, 3.2, 0.42, 0.45, 0.45); addSt("dl-ne", "prop-lamp-post", 6.4, -6.4, 3.2, 0.42, 0.45, 0.45);
    lights.push({ x: -6.4, y: 2.9, z: -6.2, color: ft.keyL, radius: 11.5, intensity: 1.25 }, { x: 6.4, y: 2.9, z: -6.2, color: ft.keyL, radius: 11.5, intensity: 1.25 }, { x: 0, y: 3.8, z: 0.2, color: bm.acc, radius: 13.0, intensity: isBoss ? 1.35 : 0.95 }, { x: -12, y: 2.8, z: 4.4, color: ft.keyL, radius: 10.5, intensity: 1.05 }, { x: 12, y: 2.8, z: 4.4, color: ft.keyL, radius: 10.5, intensity: 1.05 });
    decals.push({ key: "decal-grate", x: -4.2 * flip, y: 0.018, z: 2, w: 2.2, d: 1.5, alpha: 0.86 }, { key: "decal-puddle", x: 5 * flip, y: 0.016, z: -1.8, w: 2.8, d: 1.7, alpha: biomeKey === "flooded_boiler" ? 0.65 : 0.38 }, { key: "decal-crack-rubble", x: 0.5, y: 0.017, z: 3.4, w: 2.4, d: 1.5, alpha: 0.78 });

    var compiled = sp.compileMetricScene({
      id: "dungeon-f" + fNum + "-" + arch + "-" + biomeKey + "-d" + doors + (doorsOpen ? "o" : "c") + "l" + lockedMask,
      archetype: arch, title: "F" + fNum + " · " + ft.name, doors: doors,
      walkBoundsM: { minX: -16.2, maxX: 16.2, minZ: -7.1, maxZ: 7.4 },
      camera: { pitchDeg: 28, vFovDeg: 34, landscapeWidthM: 21.0, portraitWidthM: 12.6, minTargetZ: -3.0, maxTargetZ: 3.4 },
      groundZones: [], meshes: meshes, decals: decals, standees: standees, lights: lights, ramps: ramps, ledges: ledges, bounceVents: bounceVents, blinkGrates: blinkGrates,
      theme: { skyTop: ft.skyT, skyHorizon: ft.skyH, fogColor: ft.fog, fogNear: 20, fogFar: 54, sunDir: [-0.42, 0.74, 0.52], sunColor: ft.keyL, ambientSky: ft.ambS, ambientGround: ft.ambG },
    });
    compiled.audit = sp.auditMetricScene(compiled); compiled.biome = biomeKey; compiled.floorNum = fNum;
    compiled.worldLights = lights.map(function (l) {
      var pt = sp.metersToWorld(l.x, l.y, l.z), radPx = l.radius * sp.PX_PER_M;
      var hex = l.color.map(function (c) { return ("0" + Math.round(Math.max(0, Math.min(1, c)) * 255).toString(16)).slice(-2); }).join("");
      return { x: pt.wx, y: pt.wy, z: pt.wz, radius: radPx, r: radPx, intensity: l.intensity, color: "#" + hex };
    });
    return compiled;
  }

  return { ROOM_W: ROOM_W, ROOM_H: ROOM_H, WALK_BOUNDS: WALK_BOUNDS, BIOME_PALETTES: BIOME_PALETTES, loadKit: loadKit, isReady: isReady, getKitImage: getKitImage, buildRoomLayout: buildRoomLayout, buildMetricDungeonSpec: buildMetricDungeonSpec, toSceneSpec: toSceneSpec, getOrBakeRoom: getOrBakeRoom, drawModularBg: drawModularBg, pushModularProps: pushModularProps };
});
