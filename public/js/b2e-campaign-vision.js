(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // WebView 74 safe: ES5-compatible syntax only (var/function only, <= 650 lines).
  // B2E 2.75D Vision Rooms + Floor 1 Modular Rooms + Floor 0 Metric 3D Boston Overworld.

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
        en.x = 960;
        en.y = 480;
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

  function restoreRoomOrigGeom(rm) {
    if (!rm) return;
    if (rm._origGeom) {
      rm.plats = rm._origGeom.plats; rm.ramps = rm._origGeom.ramps; rm.pillars = rm._origGeom.pillars;
      rm.gaps = rm._origGeom.gaps; rm.pads = rm._origGeom.pads; rm.skyAnchors = rm._origGeom.skyAnchors;
      delete rm._origGeom;
    }
    delete rm.visionMap; delete rm.visionGrid; delete rm.visionDoorBounds; delete rm._visionAppliedId; delete rm._visionSanitizedKey;
  }

  root.BlinkClient.attachB2eCampaignVision = function attachB2eCampaignVision(A) {
    var storage = null, saved = "";
    try { storage = root.localStorage || null; if (storage) saved = String(storage.getItem(STORAGE_KEY) || ""); } catch (e) {}
    A.visionLightingPref = (saved === "off") ? "off" : "on";
    A._b2eVisionPending = false;
    var lastRequestedId = "", trickleStarted = false, trickleIdx = 0, tricklePromise = null, f0SceneCache = {};

    function savePref() { try { if (storage) storage.setItem(STORAGE_KEY, A.visionLightingPref); } catch (e) {} }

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

      if (floorNum === 0 && rm && root.B2eSceneSpec && root.B2eScene3d) {
        var arch0 = rm.archetype || "oak_home", sceneKey = arch0 + ":" + rm.doors, sc0 = f0SceneCache[sceneKey];
        if (!sc0) { sc0 = root.B2eSceneSpec.buildFloor0BostonSpec(arch0, rm.doors); f0SceneCache[sceneKey] = sc0; }
        if (sc0) {
          A._b2eVisionPending = false; A._b2eModularRoomActive = null; A._b2eScene3dActive = sc0; A._abVisionRoomMode = "scene-3d";
          var sp = root.B2eSceneSpec, pW = [];
          var pR = [], pP = [];
          var li0;
          if (Array.isArray(sc0.ledges)) {
            for (li0 = 0; li0 < sc0.ledges.length; li0 += 1) {
              var lg0 = sc0.ledges[li0], q0 = sp.metersToWorld(lg0.x0, 0, lg0.z0), q1 = sp.metersToWorld(lg0.x1, 0, lg0.z1);
              pW.push({ x: q0.wx, y: q0.wy, w: q1.wx - q0.wx, h: q1.wy - q0.wy, z: lg0.y * sp.PX_PER_M });
            }
          }
          if (Array.isArray(sc0.ramps)) {
            for (li0 = 0; li0 < sc0.ramps.length; li0 += 1) {
              var rm0 = sc0.ramps[li0], rq0 = sp.metersToWorld(rm0.x0, 0, rm0.z0), rq1 = sp.metersToWorld(rm0.x1, 0, rm0.z1);
              pR.push({ x: rq0.wx, y: rq0.wy, w: rq1.wx - rq0.wx, h: rq1.wy - rq0.wy, z0: rm0.y0 * sp.PX_PER_M, z1: rm0.y1 * sp.PX_PER_M, dir: rm0.dir });
            }
          }
          if (Array.isArray(sc0.bounceVents)) {
            for (li0 = 0; li0 < sc0.bounceVents.length; li0 += 1) {
              var bv0 = sc0.bounceVents[li0], bq = sp.metersToWorld(bv0.x, 0, bv0.z);
              pP.push({ x: bq.wx, y: bq.wy, r: bv0.radiusM * sp.PX_PER_M, power: bv0.power || 680, z: 0 });
            }
          }
          rm.plats = pW; rm.ramps = pR; rm.gaps = []; rm.pads = pP; rm.skyAnchors = [];
          rm.pillars = sc0.pillars; rm.visionGrid = sc0.grid; rm.visionDoorBounds = true;
          if (!rm.visionMap || rm._visionAppliedId !== "scene3d:" + sc0.id) rm.visionMap = { id: "scene3d:" + sc0.id, roomW: 1920, roomH: 1080, walkBounds: sc0.walkBounds, pillars: sc0.pillars, plats: pW, ramps: pR, lights: sc0.worldLights };
          rm._visionAppliedId = "scene3d:" + sc0.id;
          return true;
        }
      }
      A._b2eScene3dActive = null;

      if (floorNum === 0 && rm && root.B2eModularRoom && root.B2eModularRoom.isReady("f0-boston")) {
        rm.x = gs.roomX; rm.y = gs.roomY;
        var baked0 = root.B2eModularRoom.getOrBakeRoom("f0-boston", rm, gs, { doorsOpen: true });
        if (baked0) {
          A._b2eVisionPending = false; A._b2eModularRoomActive = baked0; A._abVisionRoomMode = "vision-hd2d";
          rm.plats = []; rm.ramps = []; rm.gaps = []; rm.pads = []; rm.skyAnchors = [];
          rm.pillars = baked0.pillars; rm.visionGrid = baked0.grid; rm.visionDoorBounds = true;
          if (!rm.visionMap || rm._visionAppliedId !== "modular:" + baked0.key) rm.visionMap = { id: "modular:" + baked0.key, roomW: 1920, roomH: 1080, walkBounds: baked0.walkBounds, pillars: baked0.pillars, plats: [], ramps: [], lights: baked0.lights };
          rm._visionAppliedId = "modular:" + baked0.key;
          if (A.abHd2dLighting && typeof A.abHd2dLighting.setEnabled === "function") A.abHd2dLighting.setEnabled(true);
          return true;
        }
      }

      if (floorNum === 1 && rm && rm.type !== 7 && root.B2eModularRoom && root.B2eModularRoom.isReady("f1-courtyard")) {
        var doorsOpen = (A.engine && A.engine.areDoorsOpen) ? Boolean(A.engine.areDoorsOpen(rm)) : Boolean(rm.cleared);
        rm.x = gs.roomX; rm.y = gs.roomY;
        var locked = 0;
        if (gs.floorSealsBroken < gs.floorSealsRequired) {
          [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(function (delta, i) {
            var row = gs.rooms[gs.roomY + delta[1]], adjacent = row && row[gs.roomX + delta[0]];
            if (adjacent && adjacent.type === A.content.ROOM_BOSS) locked |= 1 << i;
          });
        }
        var baked = root.B2eModularRoom.getOrBakeRoom("f1-courtyard", rm, gs, { doorsOpen: doorsOpen, lockedMask: locked });
        if (baked) {
          A._b2eVisionPending = false; A._b2eModularRoomActive = baked; A._abVisionRoomMode = "vision-hd2d";
          if (!rm._origGeom) rm._origGeom = { plats: rm.plats, ramps: rm.ramps, pillars: rm.pillars, gaps: rm.gaps, pads: rm.pads, skyAnchors: rm.skyAnchors };
          rm.plats = []; rm.ramps = []; rm.gaps = []; rm.pads = []; rm.skyAnchors = [];
          rm.pillars = baked.pillars; rm.visionGrid = baked.grid; rm.visionDoorBounds = true;
          if (!rm.visionMap || rm._visionAppliedId !== "modular:" + baked.key) rm.visionMap = { id: "modular:" + baked.key, roomW: 1920, roomH: 1080, walkBounds: baked.walkBounds, pillars: baked.pillars, plats: [], ramps: [], lights: baked.lights, ambient: baked.ambient || "#3b4760", ambientStrength: typeof baked.ambientStrength === "number" ? baked.ambientStrength : 0.48 };
          rm._visionAppliedId = "modular:" + baked.key;
          if (A.abHd2dLighting && typeof A.abHd2dLighting.setEnabled === "function") A.abHd2dLighting.setEnabled(true);
          sanitizeCampaignEntities(A, rm, gs, "modular:" + baked.key);
          return true;
        }
      }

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
        A._b2eVisionPending = false; A._abVisionRoomMode = "";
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
      var HEROES = (A.content && A.content.HEROES) || [], CRATE_GOLD = (A.content && A.content.CRATE_GOLD) || 0;
      var curRm3d = A.engine && A.engine.curRoom ? A.engine.curRoom() : null;

      var getF0Img = function (key) {
        var found = (root.B2eModularRoom && root.B2eModularRoom.getKitImage && root.B2eModularRoom.getKitImage("f0-boston", key)) || A.sprites.get(key) || null;
        if (found) return found;
        if (key === "prop-salvage-crate" && typeof document !== "undefined") {
          if (!A._fallbackCrateCv) {
            var fc = document.createElement("canvas"); fc.width = 96; fc.height = 84;
            var fx = fc.getContext("2d");
            fx.fillStyle = "#451a03"; fx.fillRect(8, 12, 80, 66); fx.fillStyle = "#b45309"; fx.fillRect(12, 16, 72, 58);
            fx.fillStyle = "#f59e0b"; fx.fillRect(12, 16, 72, 16); fx.fillStyle = "#fde047";
            fx.fillRect(10, 12, 76, 6); fx.fillRect(10, 72, 76, 6); fx.fillRect(10, 12, 6, 66); fx.fillRect(80, 12, 6, 66);
            fx.fillRect(42, 32, 12, 18); fx.fillStyle = "#fef9c3"; fx.fillRect(45, 36, 6, 8);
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
      var hm = specApi.worldToMeters(rc.renderPx, rc.renderPy, rc.renderPz);
      var hGy = compiled3d.groundYAt(hm.x, hm.z);
      var airH = Math.max(0, (rc.renderPz || 0) - (g.groundZ || 0)), pvz = g.pvz || 0;
      var isAirborne = Boolean(g.gliding || airH > 4);
      if (!A._s3dLandRings) A._s3dLandRings = [];
      if (!A._s3dWasAirborne && isAirborne) A._s3dLandRings.push({ x: rc.renderPx, y: rc.renderPy, r: 10, maxR: 42, life: 0.22, maxLife: 0.22, color: "#e2e8f0" });
      else if (A._s3dWasAirborne && !isAirborne) { A._s3dLandSquashT = 0.17; A._s3dLandRings.push({ x: rc.renderPx, y: rc.renderPy, r: 12, maxR: 58, life: 0.28, maxLife: 0.28, color: "#fde68a" }); }
      A._s3dWasAirborne = isAirborne;
      if ((A._s3dLandSquashT || 0) > 0) A._s3dLandSquashT = Math.max(0, A._s3dLandSquashT - frameDt);

      // Row 136: Parabolic jump lift (<= 1.02m) + dynamic squash-and-stretch + lean + dedicated jump/glide cel clip
      var uAir = Math.max(0, Math.min(1, airH / 128));
      var heroJumpY = isAirborne ? Math.min(1.02, (1 - (1 - uAir) * (1 - uAir)) * 1.02) : 0;
      var jScaleX = 1.0, jScaleY = 1.0, jLean = 0;
      if (isAirborne) {
        if (pvz > 80) { jScaleY = 1.15; jScaleX = 0.88; jLean = 0.08; }
        else if (pvz < -80) { jScaleY = 1.10; jScaleX = 0.91; jLean = -0.05; }
        else { jScaleY = 0.96; jScaleX = 1.05; jLean = 0.03; }
      } else if ((A._s3dLandSquashT || 0) > 0) {
        var lp = Math.sin((A._s3dLandSquashT / 0.17) * Math.PI);
        jScaleY = 1.0 - 0.22 * lp; jScaleX = 1.0 + 0.18 * lp;
      }

      var hImg = null, hTag = ":spr", hDirty = false;
      var hMap = { "hero-glass-phantom": "hero-marcy", "hero-bonk-knight": "hero-arthur", "hero-auto-striker": "hero-lexi", "hero-data-breaker": "hero-miller" };
      var hCelId = (HEROES[g.heroIdx] && hMap[HEROES[g.heroIdx].spriteKey]) || "hero-marcy";
      if (!A.celPlayer && root.PocketCelPlayer && root.PocketCelPlayer.createCelPlayer) A.celPlayer = root.PocketCelPlayer.createCelPlayer({ baseUrl: "./assets/cel-sheets" });
      if (A.celPlayer) {
        if (A.celPlayer.requestSheet) A.celPlayer.requestSheet(hCelId);
        if (A.celPlayer.isSheetReady && A.celPlayer.isSheetReady(hCelId)) {
          var hs = A.celPlayer.getSheet(hCelId), hSpd = Math.hypot(g.pvx || 0, g.pvy || 0), hClip = "idle", hTime = g.time;
          if (g.slashT > 0) hClip = hs.meta.clips.slash ? "slash" : "attack";
          else if (g.blinkFlashT > 0 || g.blinkAiming) hClip = "blink";
          else if (g.gliding && hs.meta.clips.glide) hClip = "glide";
          else if (isAirborne && hs.meta.clips.jump) {
            hClip = "jump";
            var jObj = hs.meta.clips.jump, jLen = (jObj.frames && jObj.frames.length) || 1, jFps = jObj.fps || 10;
            var jIdx = jLen <= 1 ? 0 : (pvz > 180 ? 0 : (pvz > 0 ? Math.min(jLen - 1, 1) : (pvz > -160 ? Math.min(jLen - 1, 2) : jLen - 1)));
            hTime = jIdx / Math.max(1, jFps) + 0.001;
          } else if (hSpd > 22) hClip = (hSpd > 210 || !hs.meta.clips.walk) ? "run" : "walk";
          var hSamp = A.celPlayer.sampleCelClip(hs.meta, hs.meta.clips[hClip] ? hClip : "idle", hTime, { speedScale: 1 });
          var gearSig = (A.resolveHeroGearAppearance && g.equipped) ? A.resolveHeroGearAppearance(g.heroIdx, g.equipped).sig : "";
          var hKey = hCelId + ":" + hClip + ":" + hSamp.frame + ":" + Math.round(jLean * 20) + ":" + gearSig;
          if (!A._s3dHeroCv) { A._s3dHeroCv = document.createElement("canvas"); A._s3dHeroCv.width = 240; A._s3dHeroCv.height = 256; A._s3dHeroUploaded = false; }
          var hcv = A._s3dHeroCv;
          hDirty = A._s3dHeroKey !== hKey || !A._s3dHeroUploaded;
          if (hDirty) {
            var hcx = hcv.getContext("2d");
            hcx.save();
            hcx.globalAlpha = 1;
            hcx.globalCompositeOperation = "source-over";
            hcx.clearRect(0, 0, hcv.width, hcv.height);
            hcx.translate(120, 248);
            if (jLean) hcx.rotate(jLean);
            var drew = A.celPlayer.drawCelFrame(hcx, hs, hSamp.frame, 0, 0, 232, { facing: 1, alpha: 1, normalizeHeight: true, clipName: hClip });
            if (drew && typeof A.drawHeroGearOverlay === "function") {
              try {
                hcx.globalAlpha = 1;
                hcx.globalCompositeOperation = "source-over";
                A.drawHeroGearOverlay(hcx, 0, -116, 190, 232, 1, g, g.walkPhase || g.time);
              } catch (_ge) {}
            }
            hcx.restore();
            if (drew) { A._s3dHeroKey = hKey; A._s3dHeroUploaded = false; }
            else { A._s3dHeroKey = ""; A._s3dHeroUploaded = false; }
          }
          if (A._s3dHeroKey === hKey) { hImg = hcv; hTag = ":cel"; }
        }
      }
      if (!hImg) hImg = A.sprites.get((HEROES[g.heroIdx] && HEROES[g.heroIdx].spriteKey) || "hero-glass-phantom") || A.sprites.get("hero-glass-phantom");
      var baseHeroH = specApi.MARCY_HEIGHT_M * 1.12;
      var baseHeroW = baseHeroH * (hImg && (hImg.naturalWidth || hImg.width) && (hImg.naturalHeight || hImg.height) ? ((hImg.naturalWidth || hImg.width) / Math.max(1, hImg.naturalHeight || hImg.height)) : 0.90);
      var heroNeedsUpload = hTag === ":cel" && (hDirty || !A._s3dHeroUploaded);
      dynStandees.push({
        id: "hero-player", key: "dyn-hero", cacheTag: hTag, dynamic: heroNeedsUpload,
        image: hImg, kind: "hero", label: "Marcy 1.65m",
        x: hm.x, y: hGy + heroJumpY, z: hm.z, groundY: hGy,
        height_m: baseHeroH * jScaleY, width_m: baseHeroW * jScaleX, shadowW: Math.min(1.42, baseHeroW * 0.85),
        fixedWidth: true, aspect: 0.90, flipX: g.pFacing < 0, flash: g.pFlash > 0 ? 0.65 : 0,
      });

      var crates = g.crates || [];
      for (var ci = 0; ci < crates.length; ci += 1) {
        var cr = crates[ci]; if (!cr) continue;
        var cm = specApi.worldToMeters(cr.x, cr.y, 0), cGy = compiled3d.groundYAt(cm.x, cm.z), isGold = cr.kind === CRATE_GOLD;
        dynStandees.push({ id: "crate-" + ci, key: isGold ? "prop-salvage-crate" : "prop-fuel-drum", kind: "prop", label: isGold ? "Crate 0.85m" : "Drum 0.95m", x: cm.x, y: cGy, z: cm.z, groundY: cGy, height_m: isGold ? 0.85 : 0.95, width_m: isGold ? 0.95 : 0.68, flash: cr.hitFlash > 0 ? 0.75 : 0 });
      }
      if (curRm3d && curRm3d.isPrologue && curRm3d.bostonCache && !curRm3d.bostonCache.claimed) {
        var bcm = specApi.worldToMeters(curRm3d.bostonCache.x, curRm3d.bostonCache.y, 0), bcGy = compiled3d.groundYAt(bcm.x, bcm.z);
        var pulse = 1.05 + 0.25 * Math.sin((g.time || 0) * 4.2);
        dynStandees.push({ id: "boston-cache", key: "prop-salvage-crate", kind: "prop", label: curRm3d.bostonCache.label || "Salvage Cache", x: bcm.x, y: bcGy, z: bcm.z, groundY: bcGy, height_m: 1.02, width_m: 1.12, tint: [1.25 * pulse, 1.05 * pulse, 0.45], flash: 0.18 });
      }
      if (typeof A.pushOverworldItemStandees === "function") A.pushOverworldItemStandees(g, curRm3d, compiled3d, specApi, dynStandees);

      var enemies = g.enemies || [];
      for (var ei = 0; ei < enemies.length; ei += 1) {
        var en = enemies[ei]; if (!en || en.hp <= 0) continue;
        var em = specApi.worldToMeters(en.x, en.y, en.z || 0), eGy = compiled3d.groundYAt(em.x, em.z), eImg = null, eDirty = false;
        if (A.celPlayer && A.celPlayer.isSheetReady && A.celPlayer.isSheetReady("enemy-swarmer")) {
          var es = A.celPlayer.getSheet("enemy-swarmer"), eSamp = A.celPlayer.sampleCelClip(es.meta, "idle", g.time + ei * 0.2, { speedScale: 1 });
          var eKey = "enemy-swarmer:" + eSamp.frame;
          if (!A._s3dFoeCv) { A._s3dFoeCv = document.createElement("canvas"); A._s3dFoeCv.width = 200; A._s3dFoeCv.height = 200; }
          var ecv = A._s3dFoeCv; eDirty = A._s3dFoeKey !== eKey;
          if (eDirty) {
            var ecx = ecv.getContext("2d"); ecx.clearRect(0, 0, ecv.width, ecv.height);
            if (A.celPlayer.drawCelFrame(ecx, es, eSamp.frame, 100, 194, 174, { facing: 1, normalizeHeight: true })) A._s3dFoeKey = eKey;
          }
          if (A._s3dFoeKey === eKey) eImg = ecv;
        }
        if (!eImg) eImg = A.sprites.get("enemy-swarmer");
        dynStandees.push({ id: "foe-" + ei, key: "dyn-swarmer-" + ei, dynamic: Boolean(eDirty), image: eImg, kind: "enemy", label: "Sweeper 1.15m", x: em.x, y: eGy + Math.min(1.02, Math.max(0, em.y) * 0.42), z: em.z, groundY: eGy, height_m: specApi.SWEEPER_HEIGHT_M, width_m: 1.15, flipX: (en.vx || 0) < -5, flash: en.hitFlash > 0 ? 0.8 : 0 });
      }

      var quality = A._sceneQuality || 1;
      if (elapsed > 48 && elapsed < 1500) quality = Math.max(0.75, quality - 0.125);
      if (elapsed > 0 && elapsed < 22) A._fastSceneFrames = (A._fastSceneFrames || 0) + 1; else A._fastSceneFrames = 0;
      if (A._fastSceneFrames >= 90) { quality = Math.min(1, quality + 0.125); A._fastSceneFrames = 0; }
      A._sceneQuality = quality;
      var effDpr = (W < 600) ? Math.max(1.5, Math.min(A.dpr || 1, 2)) : Math.min(A.dpr || 1, 1.5);
      var gradSky = ctx2d.createLinearGradient(0, wy0, 0, wy0 + vh);
      gradSky.addColorStop(0, "#0b1120"); gradSky.addColorStop(0.55, "#1e2a45"); gradSky.addColorStop(1, "#5c3b2e");
      ctx2d.save(); ctx2d.fillStyle = gradSky; ctx2d.fillRect(0, wy0, W, vh); ctx2d.restore();
      var ok = scene3d.renderFrame(ctx2d, compiled3d, { W: W, H: H, wy0: wy0, vh: vh, dpr: effDpr * Math.max(0.85, quality), focusWx: rc.renderPx, focusWy: rc.renderPy, timeSec: g.time, transparentSky: true, getImage: getF0Img, dynamicStandees: dynStandees });
      if (!ok) return false;
      if (hTag === ":cel" && hImg === A._s3dHeroCv) A._s3dHeroUploaded = true;

      var lv = scene3d.getLastView();
      rc.WX = function (vx) { return scene3d.projectWorld(vx, rc.renderPy, 0).sx + shx; };
      rc.WY = function (vy) { return scene3d.projectWorld(rc.renderPx, vy, 0).sy + shy; };
      rc.P3 = function (vx, vy, vz) { var p = scene3d.projectWorld(vx, vy, vz); return [p.sx + shx, p.sy + shy]; };
      var ph = scene3d.projectWorld(rc.renderPx, rc.renderPy, rc.renderPz);
      rc.pex = ph.sx; rc.pey = ph.sy; rc.sc = Math.max(0.55, Math.min(1.45, lv.pxPerM / 52));
      A.lastWorldProj = { worldScale: lv.pxPerM / 52, rCamX: 0, rCamY: 0, wy0: wy0, vh: vh, effViewW: lv.effWidthM * 52, effViewH: vh, effWidthM: lv.effWidthM, camLiftPx: 0, isPortraitFramed: Boolean(L.isPortraitPhone), mode: "scene-3d" };

      for (var lri = A._s3dLandRings.length - 1; lri >= 0; lri -= 1) {
        var lr = A._s3dLandRings[lri]; lr.life -= frameDt;
        if (lr.life <= 0) { A._s3dLandRings.splice(lri, 1); continue; }
        var lFrac = 1 - lr.life / lr.maxLife, lPos = rc.P3(lr.x, lr.y, 2), lRad = (lr.r + (lr.maxR - lr.r) * lFrac) * rc.sc;
        ctx2d.save(); ctx2d.strokeStyle = lr.color; ctx2d.globalAlpha = (1 - lFrac) * 0.72; ctx2d.lineWidth = Math.max(1.5, 2.8 * (1 - lFrac * 0.5) * rc.sc);
        ctx2d.beginPath(); ctx2d.ellipse(lPos[0], lPos[1], lRad, lRad * 0.36, 0, 0, Math.PI * 2); ctx2d.stroke(); ctx2d.restore();
      }
      var rings3d = g.rings || [], parts3d = g.parts || [];
      for (var r3i = 0; r3i < rings3d.length; r3i += 1) {
        var rg3 = rings3d[r3i]; if (!rg3) continue;
        var rp3 = rc.P3(rg3.x, rg3.y, rg3.z || 2);
        ctx2d.save(); ctx2d.strokeStyle = rg3.color || "#fde047"; ctx2d.globalAlpha = Math.max(0, Math.min(0.85, (rg3.life || 0) / Math.max(0.05, rg3.maxLife || 0.3))); ctx2d.lineWidth = Math.max(1.5, 3 * rc.sc);
        ctx2d.beginPath(); ctx2d.ellipse(rp3[0], rp3[1], (rg3.r || 24) * rc.sc, (rg3.r || 24) * 0.38 * rc.sc, 0, 0, Math.PI * 2); ctx2d.stroke(); ctx2d.restore();
      }
      if (parts3d.length > 0) {
        ctx2d.save();
        for (var pt3 = 0; pt3 < parts3d.length; pt3 += 1) {
          var pt = parts3d[pt3]; if (!pt || pt.life <= 0) continue;
          var pp3 = rc.P3(pt.x, pt.y, pt.z || 8);
          ctx2d.globalAlpha = Math.max(0, Math.min(0.95, pt.life / Math.max(0.08, pt.maxLife || 0.3)));
          ctx2d.fillStyle = pt.color || "#fde68a"; ctx2d.beginPath(); ctx2d.arc(pp3[0], pp3[1], Math.max(1.8, (pt.size || 3.5) * rc.sc), 0, Math.PI * 2); ctx2d.fill();
        }
        ctx2d.restore();
      }
      if (typeof A.drawOverworldItemOverlays === "function") A.drawOverworldItemOverlays(ctx2d, rc, g, curRm3d);
      if (A.decalBuffer && A.decalBuffer.renderRoomDecals) {
        var rKey3d = g.floorNum + ":" + (g.roomZ || 0) + ":" + g.roomX + ":" + g.roomY;
        A.decalBuffer.renderRoomDecals(ctx2d, rKey3d, function (wx, wy) { return rc.P3(wx, wy, 1); }, rc.sc, Date.now());
      }
      if (A.postProcess && A.postProcess.applyFrame && !A._postDisabled) {
        A.postProcess.setBiome("boston-twilight");
        A.postProcess.applyFrame(ctx2d, W, vh, {
          wy0: wy0, vh: vh, useWebGL: false,
          lights: [{ nx: Math.max(0.05, Math.min(0.95, ph.sx / Math.max(1, W))), ny: Math.max(0.05, Math.min(0.95, (ph.sy - wy0) / Math.max(1, vh))), radius: 0.38, intensity: 0.85, color: "#fde68a" }]
        });
      }
      for (var si = 0; si < (g.shocks || []).length; si += 1) { var sw = g.shocks[si], ps = rc.P3(sw.x, sw.y, 0); A.drawRingOn(ctx2d, ps[0], ps[1], sw.r * rc.sc, sw.color, 0.9, 10 * rc.sc); }
      if (curRm3d && curRm3d.isPrologue && curRm3d.bostonEvent && !curRm3d.bostonEvent.done) {
        var bev = curRm3d.bostonEvent, bp = rc.P3(bev.x, bev.y, 0), bm = rc.P3(bev.x, bev.y, 72 + 7 * Math.sin((g.time || 0) * 3.4));
        var evCol = bev.color || "#38bdf8", evPulse = 0.65 + 0.35 * Math.sin((g.time || 0) * 4.0), er = (24 + 5 * evPulse) * rc.sc, dm = 13 * rc.sc;
        ctx2d.save();
        ctx2d.strokeStyle = evCol; ctx2d.lineWidth = Math.max(1.8, 2.6 * rc.sc); ctx2d.globalAlpha = 0.55 + 0.35 * evPulse;
        ctx2d.beginPath(); ctx2d.ellipse(bp[0], bp[1], er, er * 0.42, 0, 0, Math.PI * 2); ctx2d.stroke();
        ctx2d.globalAlpha = 0.22 + 0.16 * evPulse; ctx2d.fillStyle = evCol;
        ctx2d.beginPath(); ctx2d.ellipse(bp[0], bp[1], er * 0.62, er * 0.26, 0, 0, Math.PI * 2); ctx2d.fill();
        var spireG = ctx2d.createLinearGradient(bp[0], bp[1], bm[0], bm[1]); spireG.addColorStop(0, evCol); spireG.addColorStop(1, "rgba(255,255,255,0)");
        ctx2d.globalAlpha = 0.32; ctx2d.strokeStyle = spireG; ctx2d.lineWidth = Math.max(2, 4 * rc.sc);
        ctx2d.beginPath(); ctx2d.moveTo(bp[0], bp[1]); ctx2d.lineTo(bm[0], bm[1]); ctx2d.stroke();
        ctx2d.globalAlpha = 0.94; ctx2d.fillStyle = "rgba(10,16,28,0.88)"; ctx2d.strokeStyle = evCol; ctx2d.lineWidth = Math.max(1.5, 2.1 * rc.sc);
        ctx2d.beginPath(); ctx2d.moveTo(bm[0], bm[1] - dm); ctx2d.lineTo(bm[0] + dm, bm[1]); ctx2d.lineTo(bm[0], bm[1] + dm); ctx2d.lineTo(bm[0] - dm, bm[1]); ctx2d.closePath(); ctx2d.fill(); ctx2d.stroke();
        ctx2d.fillStyle = "#f8fafc"; ctx2d.font = "800 " + Math.max(10, Math.round(12 * rc.sc)) + "px ui-sans-serif, system-ui, sans-serif";
        ctx2d.textAlign = "center"; ctx2d.textBaseline = "middle"; ctx2d.fillText(bev.icon || "!", bm[0], bm[1] + 0.5);
        ctx2d.restore();
      }
      return true;
    };

    A.b2eCampaignVision = {
      FLOOR_ROOM_MAP: FLOOR_ROOM_MAP, getRoomForFloor: getRoomForFloor, sync: sync,
      ensurePreloaded: preloadRemainingSequentially, setPref: setPref, cyclePref: A.cycleVisionLightingPref,
      getStatus: function () {
        return { pref: A.visionLightingPref, active: A._abVisionRoomMode === "vision-hd2d", pending: Boolean(A._b2eVisionPending), roomId: (A.abVisionRoom && A.abVisionRoom.getActiveRoomId) ? A.abVisionRoom.getActiveRoomId() : "", floorMap: Object.assign({}, FLOOR_ROOM_MAP) };
      },
    };
    if (A.visionLightingPref === "on" && A.abVisionRoom) ensureFloor1First();
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
