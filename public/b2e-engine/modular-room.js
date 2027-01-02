(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.B2eModularRoom = api;
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function (root) {
  "use strict";

  // WebView 74 safe: strict ES5 syntax (var/function only).
  // B2E Engine — Reusable Modular Multi-Noise Autotile Room Renderer (Option C Hybrid)
  // Pre-bakes multi-noise floor blending, decals, AO seams, and physically accurate
  // perimeter walls + open/closed archways matching rm.doors onto a cached offscreen
  // canvas (LRU bounded), paired with exact 160x90 collisionGrid + Y-sorted painted props.

  var ROOM_W = 1920;
  var ROOM_H = 1080;
  var GRID_W = 160;
  var GRID_H = 90;
  var CELL_SZ = 12;
  var WALK_BOUNDS = { minX: 108, maxX: 1812, minY: 152, maxY: 984, roomW: ROOM_W, roomH: ROOM_H };
  var MAX_CACHE = 12;

  var kits = {};
  var roomCache = {};
  var cacheOrder = [];

  function hash3(seed, x, y) {
    var h = (seed | 0) ^ Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }

  function loadImage(url) {
    return new Promise(function (resolve) {
      if (typeof Image === "undefined") { resolve(null); return; }
      var im = new Image();
      im.crossOrigin = "anonymous";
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

    if (typeof fetch !== "function") {
      rec.promise = Promise.resolve(rec);
      return rec.promise;
    }

    rec.promise = fetch(cleanBase + "/kit.json").then(function (r) {
      if (!r || !r.ok) return null;
      return r.json();
    }).then(function (man) {
      if (!man || !man.files) return rec;
      rec.manifest = man;
      var keys = Object.keys(man.files);
      var jobs = [];
      for (var i = 0; i < keys.length; i += 1) {
        (function (k) {
          jobs.push(loadImage(cleanBase + "/" + man.files[k]).then(function (img) {
            if (img) rec.images[k] = img;
          }));
        })(keys[i]);
      }
      return Promise.all(jobs).then(function () {
        rec.ready = Boolean(rec.images["floor-brick"] && rec.images["wall-north-seg"]);
        return rec;
      });
    }).catch(function () { return rec; });

    return rec.promise;
  }

  function isReady(kitId) {
    var rec = kits[kitId || "f1-courtyard"];
    return Boolean(rec && rec.ready);
  }

  function getKitImage(kitId, key) {
    var rec = kits[kitId || "f1-courtyard"];
    return (rec && rec.images && rec.images[key]) ? rec.images[key] : null;
  }

  function markRect(data, x0, y0, x1, y1, val) {
    var c0 = Math.max(0, Math.floor(x0 / CELL_SZ));
    var c1 = Math.min(GRID_W - 1, Math.ceil(x1 / CELL_SZ));
    var r0 = Math.max(0, Math.floor(y0 / CELL_SZ));
    var r1 = Math.min(GRID_H - 1, Math.ceil(y1 / CELL_SZ));
    var r, c;
    for (r = r0; r <= r1; r += 1) {
      for (c = c0; c <= c1; c += 1) data[r * GRID_W + c] = val;
    }
  }

  function isStreetArch(arch) {
    return arch === "oak_home" || arch === "oak_avenue" || arch === "charles_bridge" || arch === "tower_gate" || arch === "beacon_hill" || arch === "state_house" || arch === "back_bay" || arch === "boston_common" || arch === "harborwalk" || arch === "south_station" || arch === "seaport_market";
  }

  function buildRoomLayout(rm, seed) {
    var doors = (rm && typeof rm.doors === "number") ? rm.doors : 15;
    var arch = (rm && rm.archetype) || "transit_plaza";
    var openStreet = isStreetArch(arch);
    var rx = (rm && typeof rm.x === "number") ? rm.x : 4;
    var ry = (rm && typeof rm.y === "number") ? rm.y : 4;
    var rSeed = ((seed | 0) ^ Math.imul(rx + 3, 7919) ^ Math.imul(ry + 5, 104729)) | 0;
    var data = new Uint8Array(GRID_W * GRID_H);
    var i;
    for (i = 0; i < data.length; i += 1) data[i] = 1;

    var wb = openStreet ? { minX: 48, maxX: 1872, minY: 224, maxY: 856, roomW: ROOM_W, roomH: ROOM_H } : WALK_BOUNDS;
    // Solid outer perimeter walls / curbs
    markRect(data, 0, 0, ROOM_W, wb.minY, 0);
    markRect(data, 0, wb.maxY, ROOM_W, ROOM_H, 0);
    markRect(data, 0, 0, wb.minX, ROOM_H, 0);
    markRect(data, wb.maxX, 0, ROOM_W, ROOM_H, 0);

    // Carve real open doorway/street apertures matching rm.doors
    if (openStreet) {
      if (doors & 2) markRect(data, wb.maxX - 12, 240, ROOM_W - 12, 840, 1);
      if (doors & 8) markRect(data, 12, 240, wb.minX + 12, 840, 1);
    } else {
      if (doors & 1) markRect(data, 850, 96, 1070, wb.minY + 12, 1);
      if (doors & 4) markRect(data, 850, wb.maxY - 12, 1070, ROOM_H - 12, 1);
      if (doors & 2) markRect(data, wb.maxX - 12, 460, ROOM_W - 12, 620, 1);
      if (doors & 8) markRect(data, 12, 460, wb.minX + 12, 620, 1);
    }

    var props = [];
    var pillars = [];
    var lights = [];
    var decals = [];

    function addProp(key, x, y, drawW, drawH, solidW, solidH, lightCol, lightR) {
      props.push({ key: key, x: x, y: y, w: drawW, h: drawH, solidW: solidW || 0, solidH: solidH || 0 });
      if (solidW > 0 && solidH > 0) {
        var px0 = x - solidW * 0.5, py0 = y - solidH * 0.5;
        markRect(data, px0, py0, px0 + solidW, py0 + solidH, 0);
        pillars.push({ x: px0, y: py0, w: solidW, h: solidH, height: 120, kind: key });
      }
      if (lightCol && lightR > 0) lights.push({ x: x, y: y - drawH * 0.55, z: 72, r: Math.max(lightR, 420), radius: Math.max(lightR, 420), intensity: 1.35, flicker: true, color: lightCol });
    }

    // Rich layered floor storytelling decals (grates, puddles, rubble/cable cracks, autumn leaf drifts)
    if (arch === "fuel_depot" || arch === "security_checkpoint" || arch === "transit_plaza" || arch === "relay_substation") {
      decals.push({ key: "decal-grate", x: 960 + (hash3(rSeed, 1, 2) - 0.5) * 140, y: 540 + (hash3(rSeed, 3, 4) - 0.5) * 110, w: 148, h: 112, alpha: 0.92 });
    }
    var pudCount = 2 + (hash3(rSeed, 5, 6) > 0.45 ? 1 : 0);
    for (i = 0; i < pudCount; i += 1) {
      decals.push({ key: "decal-puddle", x: (i % 2 === 0 ? 260 : 1340) + hash3(rSeed, i, 11) * 320, y: (i < 2 ? 740 : 260) + hash3(rSeed, i, 17) * 140, w: 185 + hash3(rSeed, i, 23) * 65, h: 112, alpha: 0.76 });
    }
    if (!openStreet) {
      var crackSpots = [[410, 310], [1510, 330], [440, 770], [1480, 760], [720, 420], [1210, 680]];
      for (i = 0; i < crackSpots.length; i += 1) {
        if (hash3(rSeed, i, 53) > 0.30) {
          decals.push({ key: "decal-crack-rubble", x: crackSpots[i][0] + (hash3(rSeed, i, 59) - 0.5) * 70, y: crackSpots[i][1] + (hash3(rSeed, i, 61) - 0.5) * 44, w: 165 + hash3(rSeed, i, 67) * 45, h: 108, alpha: 0.88 });
        }
      }
    }
    var leafSpots = [[210, 210], [1705, 220], [220, 915], [1690, 905], [620, 200], [1295, 205], [580, 935], [1335, 925]];
    for (i = 0; i < leafSpots.length; i += 1) {
      if (hash3(rSeed, i, 31) > 0.18) {
        decals.push({ key: "decal-leaves", x: leafSpots[i][0] + (hash3(rSeed, i, 37) - 0.5) * 55, y: leafSpots[i][1] + (hash3(rSeed, i, 41) - 0.5) * 28, w: 155, h: 110, alpha: 0.92 });
      }
    }

    function applyList(list) {
      for (var k = 0; k < list.length; k += 1) { var p = list[k]; addProp(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[8]); }
    }
    var flip = hash3(rSeed, 7, 9) > 0.5 ? 1 : -1;
    var PL = "prop-planter-ivy", AR = "prop-archive-shelf", PM = "prop-pipe-manifold", TK = "prop-transit-kiosk";
    var PB = "prop-pillar-brick", JB = "prop-jersey-barrier", SC = "prop-salvage-crate", FD = "prop-fuel-drum", LP = "prop-lamp-post";
    var ARCH_SET = {
      oak_home: [["prop-oak-porch", 470, 315, 290, 380, 180, 68, "#fbbf24", 290], ["prop-street-bench", 1040, 300, 198, 164, 130, 36], [LP, 820, 255, 84, 174, 24, 24, "#fbbf24", 250], [LP, 1420, 255, 84, 174, 24, 24, "#fbbf24", 250], [LP, 1420, 825, 84, 174, 24, 24, "#fbbf24", 230]],
      oak_avenue: [["prop-street-bench", 520, 300, 198, 164, 130, 36], [JB, 1360, 410, 148, 74, 126, 32], [LP, 340, 255, 84, 174, 24, 24, "#fbbf24", 250], [LP, 960, 255, 84, 174, 24, 24, "#fbbf24", 250], [LP, 1580, 255, 84, 174, 24, 24, "#fbbf24", 250], [LP, 960, 825, 84, 174, 24, 24, "#fbbf24", 230]],
      charles_bridge: [["prop-arthur-npc", 690, 495, 112, 248, 42, 34, "#fbbf24", 290], [LP, 320, 240, 84, 174, 24, 24, "#fbbf24", 250], [LP, 960, 240, 84, 174, 24, 24, "#fbbf24", 250], [LP, 1600, 240, 84, 174, 24, 24, "#fbbf24", 250], [LP, 320, 840, 84, 174, 24, 24, "#fbbf24", 230], [LP, 1600, 840, 84, 174, 24, 24, "#fbbf24", 230]],
      tower_gate: [["prop-tower-gate", 1320, 540, 340, 398, 120, 74, "#fbbf24", 360], ["prop-street-bench", 620, 310, 198, 164, 130, 36], [LP, 400, 260, 84, 174, 24, 24, "#fbbf24", 250], [LP, 980, 260, 84, 174, 24, 24, "#fbbf24", 250], [LP, 980, 825, 84, 174, 24, 24, "#fbbf24", 230]],
      salvage_market: [["prop-market-stall", 960, 565, 340, 290, 210, 74, "#f59e0b", 280], [LP, 680, 505, 86, 175, 28, 26, "#fbbf24", 240], [LP, 1240, 505, 86, 175, 28, 26, "#fbbf24", 240], [PL, 245, 265, 132, 115, 96, 48], [PL, 1675, 265, 132, 115, 96, 48], [SC, 245, 860, 96, 86, 68, 42], [FD, 340, 880, 62, 86, 44, 34], [TK, 1665, 825, 118, 196, 62, 42, "#fbbf24", 220]],
      triage_bay: [["prop-triage-bay", 960, 565, 280, 268, 170, 72, "#34d399", 270], [JB, 680, 620, 150, 76, 128, 34], [JB, 1240, 620, 150, 76, 128, 34], [PL, 245, 275, 132, 115, 96, 48], [PL, 1675, 275, 132, 115, 96, 48], [AR, 235, 835, 94, 206, 68, 44], [PM, 1665, 835, 136, 140, 92, 54, "#38bdf8", 220]],
      relay_substation: [["prop-relay-conduit", 960, 595, 172, 248, 88, 54, "#38bdf8", 300], [PB, 560, 560, 104, 184, 78, 56], [PB, 1360, 560, 104, 184, 78, 56], [JB, 680, 610, 148, 74, 126, 32], [JB, 1240, 610, 148, 74, 126, 32], [LP, 290, 290, 84, 172, 28, 26, "#fbbf24", 220], [LP, 1630, 290, 84, 172, 28, 26, "#fbbf24", 220], [PM, 255, 835, 140, 144, 94, 56, "#38bdf8", 240], [PM, 1665, 835, 140, 144, 94, 56, "#fbbf24", 220], [SC, 1640, 695, 92, 82, 66, 40]],
      relic_alcove: [[PB, 620, 460, 104, 184, 78, 56], [PB, 1300, 460, 104, 184, 78, 56], [LP, 620, 740, 84, 172, 28, 26, "#fbbf24", 230], [LP, 1300, 740, 84, 172, 28, 26, "#fbbf24", 230], [AR, 250, 295, 96, 212, 70, 46], [AR, 410, 285, 96, 212, 70, 46], [AR, 1510, 285, 96, 212, 70, 46], [AR, 1670, 295, 96, 212, 70, 46], [PL, 255, 855, 136, 118, 98, 48], [PL, 1665, 855, 136, 118, 98, 48]],
      fuel_depot: [[PB, 520, flip > 0 ? 540 : 620, 104, 184, 78, 56], [JB, 730, flip > 0 ? 600 : 535, 146, 74, 124, 32], [PB, 1400, flip > 0 ? 620 : 540, 104, 184, 78, 56], [JB, 1185, flip > 0 ? 545 : 590, 146, 74, 124, 32], [LP, 310, 300, 84, 172, 28, 26, "#fbbf24", 230], [LP, 1610, 790, 84, 172, 28, 26, "#fbbf24", 230], [PM, 250, 825, 148, 152, 98, 58, "#f59e0b", 240], [PM, 1665, 290, 148, 152, 98, 58, "#fbbf24", 240], [FD, 420, 265, 64, 88, 46, 36], [FD, 495, 285, 64, 88, 46, 36], [SC, 1485, 865, 96, 86, 68, 42], [PL, 1675, 690, 126, 110, 90, 44]],
      security_checkpoint: [[PB, 520, flip > 0 ? 540 : 620, 104, 184, 78, 56], [JB, 730, flip > 0 ? 600 : 535, 146, 74, 124, 32], [PB, 1400, flip > 0 ? 620 : 540, 104, 184, 78, 56], [LP, 310, 300, 84, 172, 28, 26, "#fbbf24", 230], [LP, 1610, 790, 84, 172, 28, 26, "#fbbf24", 230], [TK, 260, 820, 126, 208, 66, 44, "#fbbf24", 240], [PM, 1665, 285, 140, 144, 92, 54], [PL, 520, 260, 134, 117, 96, 46], [PL, 1400, 875, 134, 117, 96, 46], [SC, 1660, 685, 96, 86, 68, 42]],
      archive_study: [[PB, 520, flip > 0 ? 540 : 620, 104, 184, 78, 56], [JB, 730, flip > 0 ? 600 : 535, 146, 74, 124, 32], [PB, 1400, flip > 0 ? 620 : 540, 104, 184, 78, 56], [LP, 310, 300, 84, 172, 28, 26, "#fbbf24", 230], [LP, 1610, 790, 84, 172, 28, 26, "#fbbf24", 230], [AR, 240, 830, 96, 212, 70, 46], [AR, 1510, 285, 96, 212, 70, 46], [AR, 1665, 295, 96, 212, 70, 46], [PL, 520, 265, 134, 117, 96, 46], [SC, 1445, 865, 96, 86, 68, 42]],
      transit_plaza: [[PB, 460, 410, 104, 184, 76, 54], [PB, 1460, 720, 104, 184, 76, 54], [LP, 1590, 290, 84, 172, 28, 26, "#fbbf24", 240], [LP, 330, 820, 84, 172, 28, 26, "#fbbf24", 240], [TK, 265, 315, 128, 212, 68, 44, "#fbbf24", 250], [PL, 560, 260, 136, 118, 98, 48], [PL, 1380, 260, 136, 118, 98, 48], [PL, 560, 875, 136, 118, 98, 48], [SC, 1670, 855, 96, 86, 68, 42], [FD, 1575, 875, 62, 86, 44, 34]],
    };
    applyList(ARCH_SET[arch] || ARCH_SET.transit_plaza);

    // Active door lantern light pools
    if (doors & 1) lights.push({ x: 960, y: 175, z: 72, r: 440, radius: 440, intensity: 1.25, flicker: true, color: "#fbbf24" });
    if (doors & 2) lights.push({ x: 1785, y: 540, z: 72, r: 420, radius: 420, intensity: 1.25, flicker: true, color: "#fbbf24" });
    if (doors & 8) lights.push({ x: 135, y: 540, z: 72, r: 420, radius: 420, intensity: 1.25, flicker: true, color: "#fbbf24" });
    if (doors & 4) lights.push({ x: 960, y: 955, z: 72, r: 410, radius: 410, intensity: 1.20, flicker: true, color: "#fbbf24" });

    return {
      archetype: arch,
      openStreet: openStreet,
      doors: doors,
      grid: { width: GRID_W, height: GRID_H, cellSize: CELL_SZ, data: data },
      walkBounds: wb,
      props: props,
      pillars: pillars,
      decals: decals,
      lights: lights,
      southDoors: Boolean(!openStreet && (doors & 4)),
    };
  }

  function bakeFloorAndWalls(rec, layout, seed, isOpen) {
    if (typeof document === "undefined") return null;
    var cv = document.createElement("canvas");
    cv.width = ROOM_W;
    cv.height = ROOM_H;
    var ctx = cv.getContext("2d");
    var imgs = rec.images;
    var brick = imgs["floor-brick"];
    var asphalt = imgs["floor-asphalt"];

    if (layout.openStreet) {
      // Open-world Boston Street Avenue: wide asphalt roadway, brick sidewalks, or Charles River bridge!
      if (asphalt) {
        var patRd = ctx.createPattern(asphalt, "repeat");
        if (patRd) { ctx.fillStyle = patRd; ctx.fillRect(0, 0, ROOM_W, ROOM_H); }
      } else {
        ctx.fillStyle = "#3a404a"; ctx.fillRect(0, 0, ROOM_W, ROOM_H);
      }
      if (layout.archetype === "charles_bridge") {
        // Charles River water flanks North & South with granite bridge parapet curbs
        var wG = ctx.createLinearGradient(0, 0, 0, 260);
        wG.addColorStop(0, "#102337"); wG.addColorStop(1, "#2a5478");
        ctx.fillStyle = wG; ctx.fillRect(0, 0, ROOM_W, 260);
        var wS = ctx.createLinearGradient(0, 820, 0, ROOM_H);
        wS.addColorStop(0, "#2a5478"); wS.addColorStop(1, "#102337");
        ctx.fillStyle = wS; ctx.fillRect(0, 820, ROOM_W, ROOM_H - 820);
        ctx.strokeStyle = "rgba(186,230,253,0.22)"; ctx.lineWidth = 2;
        for (var ryW = 24; ryW < 248; ryW += 36) {
          ctx.beginPath(); ctx.moveTo(0, ryW); ctx.lineTo(ROOM_W, ryW); ctx.stroke();
        }
        for (var ryW2 = 844; ryW2 < ROOM_H; ryW2 += 36) {
          ctx.beginPath(); ctx.moveTo(0, ryW2); ctx.lineTo(ROOM_W, ryW2); ctx.stroke();
        }
        ctx.fillStyle = "#7b8087"; ctx.fillRect(0, 250, ROOM_W, 24); ctx.fillRect(0, 808, ROOM_W, 24);
        ctx.strokeStyle = "#1f2937"; ctx.lineWidth = 3;
        ctx.strokeRect(0, 250, ROOM_W, 24); ctx.strokeRect(0, 808, ROOM_W, 24);
      } else {
        // Warm Boston red-brick sidewalks flanking North & South of the wide open avenue
        if (brick) {
          var patBk = ctx.createPattern(brick, "repeat");
          if (patBk) { ctx.fillStyle = patBk; ctx.fillRect(0, 0, ROOM_W, 260); ctx.fillRect(0, 820, ROOM_W, ROOM_H - 820); }
        } else {
          ctx.fillStyle = "#6e4234"; ctx.fillRect(0, 0, ROOM_W, 260); ctx.fillRect(0, 820, ROOM_W, ROOM_H - 820);
        }
        // Granite curb lip edges separating sidewalk from asphalt roadway
        ctx.fillStyle = "#8a8e94"; ctx.fillRect(0, 250, ROOM_W, 18); ctx.fillRect(0, 812, ROOM_W, 18);
        ctx.fillStyle = "rgba(8,10,16,0.34)"; ctx.fillRect(0, 268, ROOM_W, 14); ctx.fillRect(0, 798, ROOM_W, 14);
        // Subtle dashed amber road centerline
        ctx.strokeStyle = "rgba(217,155,82,0.34)"; ctx.lineWidth = 6;
        ctx.setLineDash([48, 36]);
        ctx.beginPath(); ctx.moveTo(0, 540); ctx.lineTo(ROOM_W, 540); ctx.stroke();
        ctx.setLineDash([]);
      }
      // Subtle wall-free autumn decals & light pools along street
      for (var sd = 0; sd < layout.decals.length; sd += 1) {
        var sDec = layout.decals[sd];
        var sImg = imgs[sDec.key];
        if (!sImg) continue;
        ctx.save(); ctx.globalAlpha = sDec.alpha || 0.85;
        ctx.drawImage(sImg, sDec.x - sDec.w * 0.5, sDec.y - sDec.h * 0.5, sDec.w, sDec.h);
        ctx.restore();
      }
      ctx.save();
      for (var sl = 0; sl < layout.lights.length; sl += 1) {
        var sLt = layout.lights[sl];
        var sRg = ctx.createRadialGradient(sLt.x, Math.min(860, sLt.y + 40), 4, sLt.x, Math.min(860, sLt.y + 40), sLt.r);
        sRg.addColorStop(0, "rgba(251,191,36,0.24)"); sRg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = sRg; ctx.beginPath(); ctx.arc(sLt.x, Math.min(860, sLt.y + 40), sLt.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      return cv;
    }

    // 1. Base herringbone brick tile fill
    if (brick) {
      var pat = ctx.createPattern(brick, "repeat");
      if (pat) { ctx.fillStyle = pat; ctx.fillRect(0, 0, ROOM_W, ROOM_H); }
    } else {
      ctx.fillStyle = "#5b3b30"; ctx.fillRect(0, 0, ROOM_W, ROOM_H);
    }

    // 2. Minecraft-style multi-noise asphalt patches blended organically
    if (asphalt) {
      var wg = root.B2eWorldGrammar;
      var bias = layout.archetype === "fuel_depot" ? 0.44 : (layout.archetype === "security_checkpoint" ? 0.48 : 0.56);
      var patchCv = document.createElement("canvas");
      patchCv.width = 160; patchCv.height = 90;
      var pCtx = patchCv.getContext("2d");
      var patA = ctx.createPattern(asphalt, "repeat");
      var rx, ry, n;
      for (ry = 0; ry < 90; ry += 3) {
        for (rx = 0; rx < 160; rx += 3) {
          n = wg && wg.sampleNoise2d ? wg.sampleNoise2d((seed | 0) + 91, rx * 0.14, ry * 0.14, 2.2) : hash3(seed, rx, ry);
          var a = Math.max(0, Math.min(1, (n - bias) * 3.8));
          if (a > 0.04) {
            pCtx.fillStyle = "rgba(255,255,255," + a.toFixed(2) + ")";
            pCtx.fillRect(rx, ry, 4, 4);
          }
        }
      }
      var maskCv = document.createElement("canvas");
      maskCv.width = ROOM_W; maskCv.height = ROOM_H;
      var mCtx = maskCv.getContext("2d");
      if (patA) { mCtx.fillStyle = patA; mCtx.fillRect(0, 0, ROOM_W, ROOM_H); }
      mCtx.globalCompositeOperation = "destination-in";
      mCtx.drawImage(patchCv, 0, 0, ROOM_W, ROOM_H);
      ctx.drawImage(maskCv, 0, 0);
    }

    // 3. Stamp flat floor decals (grates, puddles, drifted autumn leaves)
    for (var di = 0; di < layout.decals.length; di += 1) {
      var dec = layout.decals[di];
      var dImg = imgs[dec.key];
      if (!dImg) continue;
      ctx.save();
      ctx.globalAlpha = dec.alpha || 0.9;
      ctx.drawImage(dImg, dec.x - dec.w * 0.5, dec.y - dec.h * 0.5, dec.w, dec.h);
      ctx.restore();
    }

    // 4. Heavy wall-to-floor ambient occlusion gradient so walls sit solidly into the brick
    var gN = ctx.createLinearGradient(0, 146, 0, 206); gN.addColorStop(0, "rgba(8,10,16,0.58)"); gN.addColorStop(1, "rgba(8,10,16,0)");
    ctx.fillStyle = gN; ctx.fillRect(0, 146, ROOM_W, 60);
    var gW = ctx.createLinearGradient(98, 0, 152, 0); gW.addColorStop(0, "rgba(8,10,16,0.50)"); gW.addColorStop(1, "rgba(8,10,16,0)");
    ctx.fillStyle = gW; ctx.fillRect(98, 146, 54, ROOM_H - 146);
    var gE = ctx.createLinearGradient(ROOM_W - 98, 0, ROOM_W - 152, 0); gE.addColorStop(0, "rgba(8,10,16,0.50)"); gE.addColorStop(1, "rgba(8,10,16,0)");
    ctx.fillStyle = gE; ctx.fillRect(ROOM_W - 152, 146, 54, ROOM_H - 146);

    // 5. North perimeter wall + real open/sealed archway matching rm.doors & 1
    var wN = imgs["wall-north-seg"];
    if (wN) {
      var segW = 280;
      for (var nx = 0; nx < ROOM_W; nx += segW) {
        ctx.drawImage(wN, nx, 0, Math.min(segW + 4, ROOM_W - nx), 156);
      }
    } else {
      ctx.fillStyle = "#5c342b"; ctx.fillRect(0, 0, ROOM_W, 152);
    }
    if (layout.doors & 1) {
      var nArch = imgs[isOpen ? "wall-north-arch-open" : "wall-north-arch-sealed"] || imgs["wall-north-arch-open"];
      if (nArch) ctx.drawImage(nArch, 822, 0, 276, 162);
    }

    // 6. West & East perimeter walls + real side archway openings matching rm.doors & 8 / 2
    var wS = imgs["wall-side-seg"];
    var wSA = imgs["wall-side-arch-open"];
    if (wS) {
      for (var wy = 0; wy < ROOM_H; wy += 240) {
        ctx.drawImage(wS, 0, wy, 108, 246);
        ctx.save(); ctx.translate(ROOM_W, wy); ctx.scale(-1, 1); ctx.drawImage(wS, 0, 0, 108, 246); ctx.restore();
      }
    }
    if ((layout.doors & 8) && wSA) {
      ctx.save(); ctx.translate(128, 420); ctx.scale(-1, 1); ctx.drawImage(wSA, 0, 0, 128, 240); ctx.restore();
    }
    if ((layout.doors & 2) && wSA) {
      ctx.drawImage(wSA, ROOM_W - 128, 420, 128, 240);
    }

    // 6b. Subtle diegetic stone threshold runners & warm lantern spill pointing to open exits
    ctx.save();
    var openSpill = function (gx, gy, gx1, gy1, rad) {
      var sg = ctx.createRadialGradient(gx, gy, 10, gx1, gy1, rad);
      sg.addColorStop(0, "rgba(251,191,36,0.22)");
      sg.addColorStop(0.55, "rgba(180,140,88,0.09)");
      sg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(gx1, gy1, rad, 0, Math.PI * 2); ctx.fill();
    };
    if (layout.doors & 1) {
      ctx.fillStyle = "rgba(18,14,12,0.28)"; ctx.fillRect(884, 148, 152, 130);
      ctx.strokeStyle = "rgba(251,191,36,0.22)"; ctx.lineWidth = 2; ctx.strokeRect(886, 150, 148, 126);
      openSpill(960, 158, 960, 215, 220);
    }
    if (layout.doors & 4) {
      ctx.fillStyle = "rgba(18,14,12,0.28)"; ctx.fillRect(884, ROOM_H - 196, 152, 140);
      ctx.strokeStyle = "rgba(251,191,36,0.22)"; ctx.lineWidth = 2; ctx.strokeRect(886, ROOM_H - 194, 148, 136);
      openSpill(960, ROOM_H - 96, 960, ROOM_H - 165, 220);
    }
    if (layout.doors & 8) {
      ctx.fillStyle = "rgba(18,14,12,0.28)"; ctx.fillRect(102, 468, 126, 144);
      ctx.strokeStyle = "rgba(251,191,36,0.22)"; ctx.lineWidth = 2; ctx.strokeRect(104, 470, 122, 140);
      openSpill(118, 540, 178, 540, 210);
    }
    if (layout.doors & 2) {
      ctx.fillStyle = "rgba(18,14,12,0.28)"; ctx.fillRect(ROOM_W - 228, 468, 126, 144);
      ctx.strokeStyle = "rgba(251,191,36,0.22)"; ctx.lineWidth = 2; ctx.strokeRect(ROOM_W - 226, 470, 122, 140);
      openSpill(ROOM_W - 118, 540, ROOM_W - 178, 540, 210);
    }
    ctx.restore();

    // 7. Lighting pools are rendered dynamically via WebGL2 hd2d-lighting.js (no flat baked blobs)
    return cv;
  }

  function bakeLightingMaps(layout) {
    if (typeof document === "undefined") return { normalCanvas: null, depthCanvas: null };
    var lw = 480, lh = 270, sx = lw / ROOM_W, sy = lh / ROOM_H, wb = layout.walkBounds || WALK_BOUNDS;
    var nCv = document.createElement("canvas"); nCv.width = lw; nCv.height = lh;
    var nCtx = nCv.getContext("2d");
    nCtx.fillStyle = "rgb(128,128,255)"; nCtx.fillRect(0, 0, lw, lh);
    var dCv = document.createElement("canvas"); dCv.width = lw; dCv.height = lh;
    var dCtx = dCv.getContext("2d");
    dCtx.fillStyle = "rgb(42,42,42)"; dCtx.fillRect(0, 0, lw, lh);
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
    var id = kitId || "f1-courtyard";
    var rec = kits[id];
    if (!rec || !rec.ready) return null;
    var isOpen = opts && opts.doorsOpen !== undefined ? Boolean(opts.doorsOpen) : Boolean(rm.cleared);
    var seed = (g && (g.floorSeed || g.runSeed || g.seed)) || 1337;
    var locked = opts && opts.lockedMask || 0;
    var key = id + ":" + seed + ":" + locked + ":" + ((g && typeof g.floorNum === "number") ? g.floorNum : 1) + ":" + ((g && g.roomZ) || 0) + ":" + (rm.x || 0) + ":" + (rm.y || 0) + ":" + (rm.type || 0) + ":" + (rm.archetype || "") + ":" + (rm.doors || 0) + ":" + (isOpen ? 1 : 0);
    if (roomCache[key]) return roomCache[key];

    var layout = buildRoomLayout(rm, seed);
    layout.lights = layout.lights.filter(function (l) {
      l.radius = l.r;
      var edge = l.x === 960 && l.y === 175 ? 1 : l.x === 1785 ? 2 : l.x === 960 && l.y === 955 ? 4 : l.x === 135 ? 8 : 0;
      return !edge || (isOpen && !(locked & edge));
    });
    var bgCanvas = bakeFloorAndWalls(rec, layout, seed, isOpen && !(locked & 1));
    var lm = bakeLightingMaps(layout);
    var baked = {
      kitId: id,
      key: key,
      bgCanvas: bgCanvas,
      normalCanvas: lm.normalCanvas,
      depthCanvas: lm.depthCanvas,
      ambient: "#3b4760",
      ambientStrength: 0.48,
      grid: layout.grid,
      walkBounds: layout.walkBounds,
      props: layout.props,
      pillars: layout.pillars,
      lights: layout.lights,
      southDoors: layout.southDoors,
      isOpen: isOpen && !(locked & 4),
      archetype: layout.archetype,
    };
    roomCache[key] = baked;
    cacheOrder.push(key);
    while (cacheOrder.length > MAX_CACHE) {
      var oldest = cacheOrder.shift();
      delete roomCache[oldest];
    }
    return baked;
  }

  function drawModularBg(ctx, rc, baked) {
    if (!ctx || !baked || !baked.bgCanvas) return;
    var src = baked.bgCanvas;
    var hd = rc.A && rc.A.abHd2dLighting;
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
    var seq = orderSeq || 0;
    var rec = kits[baked.kitId];
    if (!rec) return seq;
    var imgs = rec.images;

    for (var i = 0; i < baked.props.length; i += 1) {
      (function (pr) {
        var img = imgs[pr.key];
        if (!img) return;
        var sx = rc.WX(pr.x), sy = rc.WY(pr.y);
        var dw = pr.w * rc.sxScale, dh = pr.h * rc.syScale;
        depthItems.push({
          kind: "entity", y: pr.y, z: 0,
          sxMin: sx - dw * 0.5, sxMax: sx + dw * 0.5, syMin: sy - dh, syMax: sy + 18 * rc.sc, order: seq++,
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

    // Foreground low cutaway South parapet wall (with real open gap if doors & 4!)
    var southWall = baked.openStreet ? null : imgs["wall-south-cap"];
    if (southWall) {
      depthItems.push({
        kind: "entity", y: ROOM_H + 10, z: 60, order: seq++,
        draw: function () {
          var c = rc.A ? rc.A.ctx : null;
          if (!c) return;
          var segW = 280;
          var dy = rc.WY(ROOM_H - 86), dh = 86 * rc.syScale;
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
            for (var b = -3; b <= 3; b += 1) {
              c.fillRect(rc.WX(960 + b * 32 - 3), dy, 6 * rc.sxScale, dh * 0.85);
            }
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

  return {
    ROOM_W: ROOM_W, ROOM_H: ROOM_H, WALK_BOUNDS: WALK_BOUNDS,
    loadKit: loadKit, isReady: isReady, getKitImage: getKitImage,
    buildRoomLayout: buildRoomLayout, toSceneSpec: toSceneSpec,
    getOrBakeRoom: getOrBakeRoom, drawModularBg: drawModularBg, pushModularProps: pushModularProps,
  };
});
