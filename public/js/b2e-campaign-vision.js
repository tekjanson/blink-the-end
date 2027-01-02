(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // WebView 74 safe: ES5-compatible syntax only (var/function only, <= 650 lines).
  // Unified B2E Metric 3D Engine (Floor 0 Boston + Floor 1+ RNG Dungeons) & Bespoke Vision Boss Rooms.

  var STORAGE_KEY = "bb.visionLighting.v1";
  var FLOOR_ROOM_MAP = {
    1: "vision-mbta-courtyard", 2: "vision-skybridge-overpass", 3: "vision-bay3-foundry",
    4: "vision-cryo-vault", 5: "vision-mirror-archives", 6: "vision-skybridge-overpass",
    7: "vision-mirror-archives", 8: "vision-bay3-foundry", 9: "vision-cryo-vault", 10: "vision-glass-conservatory",
  };
  var TRICKLE_ORDER = [
    "vision-f1-boss-plaza", "vision-skybridge-overpass", "vision-bay3-foundry",
    "vision-cryo-vault", "vision-mirror-archives", "vision-glass-conservatory",
  ];

  function getRoomForFloor(floorNum) {
    return FLOOR_ROOM_MAP[Math.max(1, Math.min(10, Math.round(Number(floorNum) || 1)))] || "vision-mbta-courtyard";
  }

  function hasRoomInRegistry(vr, roomId) {
    if (!vr || !roomId) return false;
    var list = typeof vr.listRoomIds === "function" ? vr.listRoomIds() : (typeof vr.getRoomList === "function" ? vr.getRoomList() : null);
    if (!Array.isArray(list)) return false;
    for (var i = 0; i < list.length; i += 1) { if (list[i] === roomId || (list[i] && list[i].id === roomId)) return true; }
    return false;
  }

  function clampVal(v, lo, hi) { return !Number.isFinite(v) ? (lo + hi) * 0.5 : (v < lo ? lo : (v > hi ? hi : v)); }

  function visionCellValue(grid, x, y) {
    if (!grid || !grid.data || !grid.cellSize) return 1;
    var gx = Math.floor(x / grid.cellSize), gy = Math.floor(y / grid.cellSize);
    return (gx < 0 || gy < 0 || gx >= grid.width || gy >= grid.height) ? 0 : grid.data[gy * grid.width + gx];
  }

  function nudgeOntoGroundFloor(rm, obj) {
    if (!rm || !rm.visionGrid || !obj) return;
    var cx = (rm.visionMap && rm.visionMap.roomW ? rm.visionMap.roomW : 1920) * 0.5;
    var cy = (rm.visionMap && rm.visionMap.roomH ? rm.visionMap.roomH : 1080) * 0.5;
    for (var step = 0; step < 16; step += 1) {
      if (visionCellValue(rm.visionGrid, obj.x, obj.y) === 1) return;
      var dx = cx - obj.x, dy = cy - obj.y, d = Math.hypot(dx, dy);
      if (d < 8) return;
      var amt = d < 28 ? d : 28;
      obj.x += (dx / d) * amt; obj.y += (dy / d) * amt;
    }
  }

  function placeEntitySafely(A, rm, obj, wb, radius, opts, occupied) {
    if (!obj || !wb) return;
    var sp = root.B2eSafePlacement, r = Math.max(18, Number(radius) || 24), pad = Math.max(56, r + 14);
    obj.x = clampVal(Number(obj.x), wb.minX + pad, wb.maxX - pad);
    obj.y = clampVal(Number(obj.y), wb.minY + pad, wb.maxY - pad);
    if (sp && rm.visionGrid && typeof sp.placeSafely === "function") {
      var o = opts || {};
      var res = sp.placeSafely(rm.visionGrid, obj.x, obj.y, r, {
        marginPx: typeof o.marginPx === "number" ? o.marginPx : 14, groundOnly: o.groundOnly !== false,
        avoidDoors: o.avoidDoors !== false, doorClearPx: typeof o.doorClearPx === "number" ? o.doorClearPx : 140,
        spacingPx: typeof o.spacingPx === "number" ? o.spacingPx : 16, walkBounds: wb, occupied: occupied || null,
      });
      if (res && isFinite(res.x) && isFinite(res.y)) { obj.x = res.x; obj.y = res.y; }
    } else {
      if (!opts || opts.groundOnly !== false) nudgeOntoGroundFloor(rm, obj);
      if (A.engine && typeof A.engine.resolveVisionGridPush === "function") A.engine.resolveVisionGridPush(rm, obj, obj.z || 0, r);
    }
    if (occupied) occupied.push({ x: obj.x, y: obj.y, r: r });
  }

  function ensureBossClearOfPillars(A, rm, gs, targetId) {
    if (!rm || !gs || !Array.isArray(gs.enemies)) return;
    var isBossRm = rm.type === 7 || (A.content && rm.type === A.content.ROOM_BOSS);
    if (!isBossRm) return;
    var pillars = (rm.visionMap && Array.isArray(rm.visionMap.pillars)) ? rm.visionMap.pillars : (Array.isArray(rm.pillars) ? rm.pillars : []);
    var occs = (rm.visionMap && Array.isArray(rm.visionMap.occluderBoxes)) ? rm.visionMap.occluderBoxes : [];
    for (var i = 0; i < gs.enemies.length; i += 1) {
      var en = gs.enemies[i];
      if (!en || en.hp <= 0) continue;
      var isBoss = (A.engine && typeof A.engine.isBossKind === "function") ? A.engine.isBossKind(en.kind) : (en.kind >= 7 && en.kind <= 10);
      if (!isBoss) continue;
      var inNorthCutout = targetId === "vision-glass-conservatory" && en.y < 430 && Math.abs(en.x - 960) < 160;
      var hitsPillar = false;
      for (var pi = 0; pi < pillars.length; pi += 1) {
        var pl = pillars[pi], pad = (Number(en.radius) || 48) + 20;
        if (en.x >= pl.x - pad && en.x <= pl.x + pl.w + pad && en.y >= pl.y - pad && en.y <= pl.y + pl.h + pad) { hitsPillar = true; break; }
      }
      if (!hitsPillar) {
        for (var oi = 0; oi < occs.length; oi += 1) {
          var ob = occs[oi];
          if (en.x >= ob.x - 40 && en.x <= ob.x + ob.w + 40 && en.y >= ob.y - 24 && en.y <= (ob.sortY || ob.y + ob.h) + 24) { hitsPillar = true; break; }
        }
      }
      if (inNorthCutout || hitsPillar) {
        en.x = 960; en.y = 480;
        if (A.engine && typeof A.engine.resolveVisionGridPush === "function") A.engine.resolveVisionGridPush(rm, en, en.z || 0, (Number(en.radius) || 48) + 8);
      }
    }
  }

  function sanitizeCampaignEntities(A, rm, gs, targetId) {
    if (!rm || !gs || !rm.visionMap || !rm.visionMap.walkBounds) return;
    var key = String(gs.floorNum || 1) + ":" + String(gs.roomZ || 0) + ":" + String(gs.roomX || 0) + ":" + String(gs.roomY || 0) + ":" + String(targetId || "") + ":" + String((gs.enemies || []).length) + ":" + String((gs.crates || []).length);
    if (rm._visionSanitizedKey === key) return;
    rm._visionSanitizedKey = key;
    var wb = rm.visionMap.walkBounds, wg = root.B2eWorldGrammar;
    if (wg && typeof wg.dressRoomWithOntology === "function" && rm.visionGrid && root.B2eSafePlacement) {
      var objs = [];
      if (rm.stairUp) objs.push({ ref: rm.stairUp, r: 36 });
      if (rm.stairDown) objs.push({ ref: rm.stairDown, r: 36 });
      if (Array.isArray(rm.beacons)) { for (var oi0 = 0; oi0 < rm.beacons.length; oi0 += 1) objs.push({ ref: rm.beacons[oi0], r: 36 }); }
      if (rm.lorePuzzle && rm.lorePuzzle.active) objs.push({ ref: rm.lorePuzzle, r: 36 });
      if (typeof rm.kothX === "number" && typeof rm.kothY === "number") objs.push({ ref: { x: rm.kothX, y: rm.kothY }, r: 42, sync: function (nx, ny) { rm.kothX = nx; rm.kothY = ny; } });
      if (rm.bossDrop && rm.bossDrop.active) objs.push({ ref: rm.bossDrop, r: 36 });
      if (rm.portal && rm.portal.active) objs.push({ ref: rm.portal, r: 48 });
      wg.dressRoomWithOntology(rm, rm.visionGrid, wb, { px: gs.px, py: gs.py, objectives: objs, crates: Array.isArray(gs.crates) ? gs.crates : [], enemies: Array.isArray(gs.enemies) ? gs.enemies : [] }, { safePlacement: root.B2eSafePlacement });
      ensureBossClearOfPillars(A, rm, gs, targetId);
      return;
    }
    var occupied = [];
    if (typeof gs.px === "number" && typeof gs.py === "number" && isFinite(gs.px) && isFinite(gs.py)) occupied.push({ x: gs.px, y: gs.py, r: 34 });
    var defOpt = { marginPx: 14, groundOnly: true, avoidDoors: true };
    if (rm.stairUp) placeEntitySafely(A, rm, rm.stairUp, wb, 36, defOpt, occupied);
    if (rm.stairDown) placeEntitySafely(A, rm, rm.stairDown, wb, 36, defOpt, occupied);
    if (Array.isArray(rm.beacons)) { for (var bi = 0; bi < rm.beacons.length; bi += 1) placeEntitySafely(A, rm, rm.beacons[bi], wb, 36, defOpt, occupied); }
    if (rm.lorePuzzle && rm.lorePuzzle.active) placeEntitySafely(A, rm, rm.lorePuzzle, wb, 36, defOpt, occupied);
    if (typeof rm.kothX === "number" && typeof rm.kothY === "number") { var kp = { x: rm.kothX, y: rm.kothY }; placeEntitySafely(A, rm, kp, wb, 42, defOpt, occupied); rm.kothX = kp.x; rm.kothY = kp.y; }
    if (rm.bossDrop && rm.bossDrop.active) placeEntitySafely(A, rm, rm.bossDrop, wb, 36, defOpt, occupied);
    if (rm.portal && rm.portal.active) placeEntitySafely(A, rm, rm.portal, wb, 48, defOpt, occupied);
    if (Array.isArray(gs.crates)) { for (var ci = 0; ci < gs.crates.length; ci += 1) { var cr = gs.crates[ci]; if (cr) placeEntitySafely(A, rm, cr, wb, Math.max(32, Number(cr.r) || 28), { marginPx: 16, groundOnly: true, avoidDoors: true, spacingPx: 22 }, occupied); } }
    if (Array.isArray(gs.enemies)) { for (var ei = 0; ei < gs.enemies.length; ei += 1) { var en = gs.enemies[ei]; if (en && !en.isFlying) placeEntitySafely(A, rm, en, wb, (Number(en.radius) || 22) + 6, { marginPx: 8, groundOnly: false, avoidDoors: false, spacingPx: 8 }, occupied); } }
    ensureBossClearOfPillars(A, rm, gs, targetId);
  }

  function applyScene3dToRoom(rm, sc) {
    var sp = root.B2eSceneSpec;
    if (!rm || !sc || !sp) return;
    if (!rm._origGeom) rm._origGeom = { plats: rm.plats, ramps: rm.ramps, pillars: rm.pillars, gaps: rm.gaps, pads: rm.pads, skyAnchors: rm.skyAnchors };
    var pW = [], pR = [], pP = [], pG = [], pJ = [], li;
    if (Array.isArray(sc.ledges)) {
      for (li = 0; li < sc.ledges.length; li += 1) {
        var lg = sc.ledges[li], q0 = sp.metersToWorld(lg.x0, 0, lg.z0), q1 = sp.metersToWorld(lg.x1, 0, lg.z1);
        pW.push({ x: q0.wx, y: q0.wy, w: q1.wx - q0.wx, h: q1.wy - q0.wy, z: lg.y * sp.PX_PER_M });
      }
    }
    if (Array.isArray(sc.ramps)) {
      for (li = 0; li < sc.ramps.length; li += 1) {
        var rDef = sc.ramps[li], rq0 = sp.metersToWorld(rDef.x0, 0, rDef.z0), rq1 = sp.metersToWorld(rDef.x1, 0, rDef.z1);
        pR.push({ x: rq0.wx, y: rq0.wy, w: rq1.wx - rq0.wx, h: rq1.wy - rq0.wy, z0: rDef.y0 * sp.PX_PER_M, z1: rDef.y1 * sp.PX_PER_M, dir: rDef.dir });
      }
    }
    if (Array.isArray(sc.bounceVents)) {
      for (li = 0; li < sc.bounceVents.length; li += 1) {
        var bv = sc.bounceVents[li], bq = sp.metersToWorld(bv.x, 0, bv.z);
        pP.push({ x: bq.wx, y: bq.wy, r: bv.radiusM * sp.PX_PER_M, power: bv.power || 685, z: 0 });
      }
    }
    if (Array.isArray(sc.blinkGrates)) {
      for (li = 0; li < sc.blinkGrates.length; li += 1) {
        var bg = sc.blinkGrates[li], gq0 = sp.metersToWorld(bg.x0, 0, bg.z0), gq1 = sp.metersToWorld(bg.x1, 0, bg.z1);
        pG.push({ x: gq0.wx, y: gq0.wy, w: gq1.wx - gq0.wx, h: gq1.wy - gq0.wy, blinkPassable: true });
      }
    }
    if (Array.isArray(sc.jumpGaps)) {
      for (li = 0; li < sc.jumpGaps.length; li += 1) {
        var jg = sc.jumpGaps[li], jq0 = sp.metersToWorld(jg.x0, 0, jg.z0), jq1 = sp.metersToWorld(jg.x1, 0, jg.z1);
        pJ.push({ x: jq0.wx, y: jq0.wy, w: jq1.wx - jq0.wx, h: jq1.wy - jq0.wy });
      }
    }
    rm.plats = pW; rm.ramps = pR; rm.gaps = pJ; rm.pads = pP; rm.skyAnchors = [];
    rm.blinkGrates = pG; rm._scene3dMetric = true;
    rm.pillars = sc.pillars; rm.visionGrid = sc.grid; rm.visionDoorBounds = true;
    var appliedKey = "scene3d:" + sc.id;
    if (!rm.visionMap || rm._visionAppliedId !== appliedKey) {
      rm.visionMap = { id: appliedKey, roomW: 1920, roomH: 1080, walkBounds: sc.walkBounds, pillars: sc.pillars, plats: pW, ramps: pR, lights: sc.worldLights };
    }
    rm._visionAppliedId = appliedKey;
  }

  function ensureEnteredInBounds(A, rm, sc, gs) {
    if (!rm || !sc || !sc.walkBounds || !gs) return;
    var ek = String(gs.floorNum || 0) + ":" + String(gs.roomZ || 0) + ":" + String(gs.roomX || 0) + ":" + String(gs.roomY || 0) + ":" + String(gs.doorsTraversed || 0);
    if (rm._scene3dEnteredKey === ek) return;
    rm._scene3dEnteredKey = ek;
    var wb = sc.walkBounds;
    var outside = gs.px < wb.minX + 44 || gs.px > wb.maxX - 44 || gs.py < wb.minY + 44 || gs.py > wb.maxY - 44;
    if (gs.portalCd > 0 || outside) {
      gs.px = clampVal(gs.px, wb.minX + 58, wb.maxX - 58);
      gs.py = clampVal(gs.py, wb.minY + 58, wb.maxY - 58);
      var pRef = { x: gs.px, y: gs.py };
      if (A.engine && A.engine.resolvePillarPush) A.engine.resolvePillarPush(rm, pRef, 22);
      if (A.engine && A.engine.resolvePlatformWalls) A.engine.resolvePlatformWalls(rm, pRef, gs.pz || 0, 22);
      if (A.engine && A.engine.resolveVisionGridPush) A.engine.resolveVisionGridPush(rm, pRef, gs.pz || 0, 22);
      gs.px = pRef.x; gs.py = pRef.y;
      gs.lastSafeX = gs.px; gs.lastSafeY = gs.py;
    }
  }

  function restoreRoomOrigGeom(rm) {
    if (!rm) return;
    if (rm._origGeom) {
      rm.plats = rm._origGeom.plats; rm.ramps = rm._origGeom.ramps; rm.pillars = rm._origGeom.pillars;
      rm.gaps = rm._origGeom.gaps; rm.pads = rm._origGeom.pads; rm.skyAnchors = rm._origGeom.skyAnchors;
      delete rm._origGeom;
    }
    delete rm._scene3dMetric; delete rm.blinkGrates; delete rm._scene3dEnteredKey;
    delete rm.visionMap; delete rm.visionGrid; delete rm.visionDoorBounds; delete rm._visionAppliedId; delete rm._visionSanitizedKey;
  }

  function rgbToHex(arr, fallback) {
    if (!Array.isArray(arr) || arr.length < 3) return fallback;
    var out = "#";
    for (var i = 0; i < 3; i += 1) out += ("0" + Math.round(Math.max(0, Math.min(1, arr[i])) * 255).toString(16)).slice(-2);
    return out;
  }

  root.BlinkClient.attachB2eCampaignVision = function attachB2eCampaignVision(A) {
    var storage = null, saved = "";
    try { storage = root.localStorage || null; if (storage) saved = String(storage.getItem(STORAGE_KEY) || ""); } catch (e) {}
    A.visionLightingPref = (saved === "off") ? "off" : "on";
    A._b2eVisionPending = false;
    var lastRequestedId = "", trickleStarted = false, trickleIdx = 0, tricklePromise = null;
    var f0SceneCache = {}, d3dSceneCache = {}, d3dCacheOrder = [];

    function savePref() { try { if (storage) storage.setItem(STORAGE_KEY, A.visionLightingPref); } catch (e) {} }

    function computeDoorState(rm, gs) {
      var doorsOpen = (A.engine && A.engine.areDoorsOpen) ? Boolean(A.engine.areDoorsOpen(rm)) : Boolean(rm && rm.cleared);
      var locked = 0;
      if (gs && gs.rooms && gs.floorSealsBroken < gs.floorSealsRequired && A.content) {
        var dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
        for (var i = 0; i < dirs.length; i += 1) {
          var row = gs.rooms[(gs.roomY || 0) + dirs[i][1]], adj = row && row[(gs.roomX || 0) + dirs[i][0]];
          if (adj && adj.type === A.content.ROOM_BOSS) locked |= 1 << i;
        }
      }
      return { doorsOpen: doorsOpen, lockedMask: locked };
    }

    function preloadRemainingSequentially() {
      if (trickleStarted || !A.abVisionRoom || A.visionLightingPref !== "on") return tricklePromise || Promise.resolve();
      trickleStarted = true;
      var vr = A.abVisionRoom;
      if (typeof vr.preloadExtras === "function") vr.preloadExtras();
      function nextRoom() {
        if (A.visionLightingPref !== "on" || trickleIdx >= TRICKLE_ORDER.length) return Promise.resolve();
        var id = TRICKLE_ORDER[trickleIdx++];
        return new Promise(function (resolve) {
          setTimeout(function () { if (typeof vr.ensureRoomLoaded === "function") vr.ensureRoomLoaded(id).then(resolve, resolve); else resolve(); }, 150);
        }).then(nextRoom);
      }
      tricklePromise = nextRoom();
      return tricklePromise;
    }

    function ensureFloor1First() {
      if (root.B2eModularRoom && typeof root.B2eModularRoom.loadKit === "function") {
        ["f0-boston", "f1-courtyard"].forEach(function (kid) {
          root.B2eModularRoom.loadKit(kid, "./assets/modular-rooms/" + kid).then(function () {
            if (A.engine && A.engine.state) sync(A.engine.state);
            if (typeof A.renderCanvas === "function") A.renderCanvas();
          }).catch(function () {});
        });
      }
      var vr = A.abVisionRoom;
      if (!vr || A.visionLightingPref !== "on") return Promise.resolve();
      if (!(A.abTestCell && A.abTestCell.active) && typeof vr.setRoom === "function" && vr.getActiveRoomId && vr.getActiveRoomId() !== "vision-f1-boss-plaza") {
        lastRequestedId = "vision-f1-boss-plaza";
        vr.setRoom("vision-f1-boss-plaza", true, { preserveFloor: true, keepCleared: false });
      }
      if (typeof vr.ensureRoomLoaded === "function") {
        return vr.ensureRoomLoaded("vision-f1-boss-plaza").then(function () {
          return vr.ensureRoomLoaded("vision-mbta-courtyard");
        }).then(function () {
          if (A.engine && A.engine.state) sync(A.engine.state);
          preloadRemainingSequentially();
        }).catch(function () {});
      }
      return Promise.resolve();
    }

    function pickBestRoomId(floorNum, rm) {
      var vr = A.abVisionRoom;
      if (floorNum === 1 && rm && rm.type === 7 && hasRoomInRegistry(vr, "vision-f1-boss-plaza")) return "vision-f1-boss-plaza";
      var preferred = getRoomForFloor(floorNum);
      if (!vr || hasRoomInRegistry(vr, preferred)) return preferred;
      if (floorNum >= 9 && hasRoomInRegistry(vr, "vision-glass-conservatory")) return "vision-glass-conservatory";
      if ((floorNum === 3 || floorNum === 8) && hasRoomInRegistry(vr, "vision-bay3-foundry")) return "vision-bay3-foundry";
      return hasRoomInRegistry(vr, "vision-mbta-courtyard") ? "vision-mbta-courtyard" : preferred;
    }

    function sync(gs) {
      if (A.abTestCell && A.abTestCell.active) { A._b2eVisionPending = false; A._b2eModularRoomActive = null; A._b2eScene3dActive = null; return false; }
      if (!A.abVisionRoom || A.visionLightingPref !== "on") {
        A._b2eVisionPending = false; A._b2eModularRoomActive = null; A._b2eScene3dActive = null;
        if (A._abVisionRoomMode === "vision-hd2d" || A._abVisionRoomMode === "scene-3d") A._abVisionRoomMode = "";
        return false;
      }
      var phase = gs && gs.phase;
      if (phase !== "playing" && phase !== "pause" && phase !== "victory" && phase !== "gameover") {
        A._b2eVisionPending = false; A._b2eModularRoomActive = null; A._b2eScene3dActive = null; return false;
      }
      var rm = (A.engine && typeof A.engine.curRoom === "function") ? A.engine.curRoom() : null;
      var floorNum = (gs && typeof gs.floorNum === "number") ? gs.floorNum : 1;

      // 1. Floor 0 Boston Overworld -> Metric 3D HD-2D
      if (floorNum === 0 && rm && root.B2eSceneSpec && root.B2eScene3d) {
        var arch0 = rm.archetype || "oak_home", sceneKey = arch0 + ":" + rm.doors, sc0 = f0SceneCache[sceneKey];
        if (!sc0) { sc0 = root.B2eSceneSpec.buildFloor0BostonSpec(arch0, rm.doors); f0SceneCache[sceneKey] = sc0; }
        if (sc0) {
          A._b2eVisionPending = false; A._b2eModularRoomActive = null; A._b2eScene3dActive = sc0; A._abVisionRoomMode = "scene-3d";
          applyScene3dToRoom(rm, sc0);
          ensureEnteredInBounds(A, rm, sc0, gs);
          return true;
        }
      }

      // 2. Floor 1+ RNG & Boss Rooms -> Unified Metric 3D Dungeon Cells (B2eDungeon3dBuilder + B2eScene3d)
      if (floorNum >= 1 && rm && !rm._forceVision2d && root.B2eDungeon3dBuilder && root.B2eSceneSpec && root.B2eScene3d) {
        rm.x = gs.roomX; rm.y = gs.roomY;
        var ds = computeDoorState(rm, gs);
        var dKey = floorNum + ":" + (gs.roomZ || 0) + ":" + (gs.roomX || 0) + ":" + (gs.roomY || 0) + ":" + (rm.type || 1) + ":" + (rm.archetype || "") + ":" + (rm.biome || "") + ":" + (rm.doors || 0) + ":" + (ds.doorsOpen ? 1 : 0) + ":" + ds.lockedMask + ":" + (rm.rewardTaken ? 1 : 0);
        var scD = d3dSceneCache[dKey];
        if (!scD) {
          scD = root.B2eDungeon3dBuilder.buildDungeonRoomSpec(rm, gs, ds);
          if (scD) {
            d3dSceneCache[dKey] = scD; d3dCacheOrder.push(dKey);
            while (d3dCacheOrder.length > 24) delete d3dSceneCache[d3dCacheOrder.shift()];
          }
        }
        if (scD) {
          A._b2eVisionPending = false; A._b2eModularRoomActive = null; A._b2eScene3dActive = scD; A._abVisionRoomMode = "scene-3d";
          applyScene3dToRoom(rm, scD);
          ensureEnteredInBounds(A, rm, scD, gs);
          sanitizeCampaignEntities(A, rm, gs, "scene3d:" + scD.id);
          return true;
        }
      }
      A._b2eScene3dActive = null;

      // 3. Fallback Modular Room (only if B2eScene3d unavailable)
      if (floorNum === 1 && rm && rm.type !== 7 && root.B2eModularRoom && root.B2eModularRoom.isReady("f1-courtyard")) {
        var dsM = computeDoorState(rm, gs);
        rm.x = gs.roomX; rm.y = gs.roomY;
        var baked = root.B2eModularRoom.getOrBakeRoom("f1-courtyard", rm, gs, dsM);
        if (baked) {
          A._b2eVisionPending = false; A._b2eModularRoomActive = baked; A._abVisionRoomMode = "vision-hd2d";
          if (!rm._origGeom) rm._origGeom = { plats: rm.plats, ramps: rm.ramps, pillars: rm.pillars, gaps: rm.gaps, pads: rm.pads, skyAnchors: rm.skyAnchors };
          rm.plats = []; rm.ramps = []; rm.gaps = []; rm.pads = []; rm.skyAnchors = [];
          delete rm._scene3dMetric; delete rm.blinkGrates;
          rm.pillars = baked.pillars; rm.visionGrid = baked.grid; rm.visionDoorBounds = true;
          if (!rm.visionMap || rm._visionAppliedId !== "modular:" + baked.key) rm.visionMap = { id: "modular:" + baked.key, roomW: 1920, roomH: 1080, walkBounds: baked.walkBounds, pillars: baked.pillars, plats: [], ramps: [], lights: baked.lights, ambient: baked.ambient || "#3b4760", ambientStrength: typeof baked.ambientStrength === "number" ? baked.ambientStrength : 0.48 };
          rm._visionAppliedId = "modular:" + baked.key;
          if (A.abHd2dLighting && typeof A.abHd2dLighting.setEnabled === "function") A.abHd2dLighting.setEnabled(true);
          sanitizeCampaignEntities(A, rm, gs, "modular:" + baked.key);
          return true;
        }
      }

      // 4. Boss Arenas (rm.type === 7) -> Bespoke Painted Vision Boss Rooms
      A._b2eModularRoomActive = null;
      var targetId = pickBestRoomId(floorNum, rm), campaignOpts = { preserveFloor: true, keepCleared: false };
      if (targetId && targetId !== lastRequestedId && typeof A.abVisionRoom.setRoom === "function") {
        lastRequestedId = targetId; A.abVisionRoom.setRoom(targetId, true, campaignOpts);
      } else if (typeof A.abVisionRoom.getActiveRoomId === "function" && A.abVisionRoom.getActiveRoomId() !== targetId) {
        A.abVisionRoom.setRoom(targetId, true, campaignOpts);
      }
      var rec = (typeof A.abVisionRoom.getActiveRoom === "function") ? A.abVisionRoom.getActiveRoom() : null;
      if (rec && rec.ready && rec.bgImg && rec.map) {
        A._b2eVisionPending = false; A._abVisionRoomMode = "vision-hd2d";
        if (A.abHd2dLighting && typeof A.abHd2dLighting.setEnabled === "function") A.abHd2dLighting.setEnabled(true);
        if (rm) {
          if (rm._visionAppliedId !== targetId && typeof A.abVisionRoom.applyActiveRoomToEngine === "function") A.abVisionRoom.applyActiveRoomToEngine(campaignOpts);
          if (floorNum === 1) { rm.pads = []; rm.skyAnchors = []; }
          sanitizeCampaignEntities(A, rm, gs, targetId);
        }
        return true;
      }
      A._b2eVisionPending = true; A._abVisionRoomMode = "";
      return false;
    }

    function setPref(val) {
      A.visionLightingPref = (val === "off") ? "off" : "on";
      savePref();
      if (A.visionLightingPref === "off") {
        A._b2eVisionPending = false; A._abVisionRoomMode = ""; A._b2eScene3dActive = null;
        restoreRoomOrigGeom((A.engine && typeof A.engine.curRoom === "function") ? A.engine.curRoom() : null);
      } else if (A.engine && A.engine.state) { ensureFloor1First(); sync(A.engine.state); }
      if (A.syncPauseVisionLabel) A.syncPauseVisionLabel();
      return A.visionLightingPref;
    }

    A.setVisionLightingPref = setPref;
    A.cycleVisionLightingPref = function () { return setPref(A.visionLightingPref === "on" ? "off" : "on"); };
    A.setGreyboxMode = function (on) { if (root.B2eScene3d && typeof root.B2eScene3d.setGreybox === "function") root.B2eScene3d.setGreybox(Boolean(on)); return Boolean(on); };

    A.renderScene3dFrame = function renderScene3dFrame(ctx2d, rc, shx, shy) {
      var compiled3d = A._b2eScene3dActive, specApi = root.B2eSceneSpec, scene3d = root.B2eScene3d;
      if (!compiled3d || !specApi || !scene3d) return false;
      var g = rc.g, L = rc.L, W = rc.W, H = rc.H, wy0 = rc.wy0, vh = rc.vh;
      var curRm3d = A.engine && A.engine.curRoom ? A.engine.curRoom() : null;

      // Immediately refresh 3D dungeon door bars/lights when room clears mid-combat
      if (curRm3d && g.floorNum >= 1 && !curRm3d._forceVision2d) {
        var dsLive = computeDoorState(curRm3d, g);
        if (compiled3d._doorsOpen !== dsLive.doorsOpen || compiled3d._lockedMask !== dsLive.lockedMask) {
          sync(g);
          compiled3d = A._b2eScene3dActive;
          if (!compiled3d) return false;
        }
      }

      var primaryKit = (g.floorNum >= 1) ? "f1-courtyard" : "f0-boston";
      var secondaryKit = (g.floorNum >= 1) ? "f0-boston" : "f1-courtyard";
      var getImg = function (key) {
        var mr = root.B2eModularRoom;
        var found = (mr && mr.getKitImage && (mr.getKitImage(primaryKit, key) || mr.getKitImage(secondaryKit, key))) || (A.sprites && A.sprites.get ? A.sprites.get(key) : null) || null;
        if (found) return found;
        if (key === "prop-salvage-crate" && typeof document !== "undefined") {
          if (!A._fallbackCrateCv) {
            var fc = document.createElement("canvas"); fc.width = 96; fc.height = 84;
            var fx = fc.getContext("2d");
            fx.fillStyle = "#451a03"; fx.fillRect(8, 12, 80, 66); fx.fillStyle = "#b45309"; fx.fillRect(12, 16, 72, 58);
            fx.fillStyle = "#f59e0b"; fx.fillRect(12, 16, 72, 16); fx.fillStyle = "#fde047";
            fx.fillRect(10, 12, 76, 6); fx.fillRect(10, 72, 76, 6); fx.fillRect(10, 12, 6, 66); fx.fillRect(80, 12, 6, 66);
            A._fallbackCrateCv = fc;
          }
          return A._fallbackCrateCv;
        }
        return null;
      };

      var now = performance.now(), elapsed = now - (A._lastSceneMs || now);
      A._lastSceneMs = now;
      var frameDt = Math.max(0.001, Math.min(0.05, (elapsed > 0 && elapsed < 1000) ? elapsed / 1000 : 0.016));

      var dynStandees = [];
      if (!A.b2eScene3dCombat && root.BlinkClient && typeof root.BlinkClient.attachB2eScene3dCombat === "function") {
        root.BlinkClient.attachB2eScene3dCombat(A);
      }
      var standeeCtx = { g: g, rc: rc, curRm: curRm3d, compiled3d: compiled3d, specApi: specApi, dynStandees: dynStandees, getImg: getImg, frameDt: frameDt, heroTag: "", heroImg: null };
      var bossRef3d = (A.b2eScene3dCombat && typeof A.b2eScene3dCombat.collectDynamicStandees === "function")
        ? A.b2eScene3dCombat.collectDynamicStandees(standeeCtx)
        : null;

      var quality = A._sceneQuality || 1;
      if (elapsed > 48 && elapsed < 1500) quality = Math.max(0.75, quality - 0.125);
      if (elapsed > 0 && elapsed < 22) A._fastSceneFrames = (A._fastSceneFrames || 0) + 1; else A._fastSceneFrames = 0;
      if (A._fastSceneFrames >= 90) { quality = Math.min(1, quality + 0.125); A._fastSceneFrames = 0; }
      A._sceneQuality = quality;
      var effDpr = (W < 600) ? Math.max(1.5, Math.min(A.dpr || 1, 2)) : Math.min(A.dpr || 1, 1.5);
      var th3d = compiled3d.theme || {};
      var gradSky = ctx2d.createLinearGradient(0, wy0, 0, wy0 + vh);
      gradSky.addColorStop(0, rgbToHex(th3d.skyTop, "#0b1120"));
      gradSky.addColorStop(0.55, rgbToHex(th3d.fogColor, "#1e2a45"));
      gradSky.addColorStop(1, rgbToHex(th3d.skyHorizon, "#5c3b2e"));
      ctx2d.save(); ctx2d.fillStyle = gradSky; ctx2d.fillRect(0, wy0, W, vh); ctx2d.restore();

      var ok = scene3d.renderFrame(ctx2d, compiled3d, { W: W, H: H, wy0: wy0, vh: vh, dpr: effDpr * Math.max(0.85, quality), focusWx: rc.renderPx, focusWy: rc.renderPy, timeSec: g.time, transparentSky: true, getImage: getImg, dynamicStandees: dynStandees });
      if (!ok) return false;
      if (standeeCtx.heroTag === ":cel" && standeeCtx.heroImg === A._s3dHeroCv) A._s3dHeroUploaded = true;

      var lv = scene3d.getLastView();
      rc.WX = function (vx) { return scene3d.projectWorld(vx, rc.renderPy, 0).sx + shx; };
      rc.WY = function (vy) { return scene3d.projectWorld(rc.renderPx, vy, 0).sy + shy; };
      rc.P3 = function (vx, vy, vz) { var p = scene3d.projectWorld(vx, vy, vz); return [p.sx + shx, p.sy + shy]; };
      var ph = scene3d.projectWorld(rc.renderPx, rc.renderPy, rc.renderPz);
      rc.pex = ph.sx; rc.pey = ph.sy; rc.sc = Math.max(0.55, Math.min(1.45, lv.pxPerM / 52));
      rc.bossRef = bossRef3d || null;
      A.lastWorldProj = { worldScale: lv.pxPerM / 52, rCamX: 0, rCamY: 0, wy0: wy0, vh: vh, effViewW: lv.effWidthM * 52, effViewH: vh, effWidthM: lv.effWidthM, camLiftPx: 0, isPortraitFramed: Boolean(L.isPortraitPhone), mode: "scene-3d" };

      if (A.b2eScene3dCombat && typeof A.b2eScene3dCombat.drawCombatOverlays === "function") {
        A.b2eScene3dCombat.drawCombatOverlays(ctx2d, rc, g, curRm3d, frameDt);
      }
      return true;
    };

    A.b2eCampaignVision = {
      FLOOR_ROOM_MAP: FLOOR_ROOM_MAP, getRoomForFloor: getRoomForFloor, sync: sync,
      ensurePreloaded: preloadRemainingSequentially, setPref: setPref, cyclePref: A.cycleVisionLightingPref,
      getStatus: function () {
        return { pref: A.visionLightingPref, active: A._abVisionRoomMode === "vision-hd2d" || A._abVisionRoomMode === "scene-3d", mode: A._abVisionRoomMode || "", pending: Boolean(A._b2eVisionPending), roomId: (A.abVisionRoom && A.abVisionRoom.getActiveRoomId) ? A.abVisionRoom.getActiveRoomId() : "", floorMap: Object.assign({}, FLOOR_ROOM_MAP) };
      },
    };
    if (A.visionLightingPref === "on" && A.abVisionRoom) ensureFloor1First();
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
