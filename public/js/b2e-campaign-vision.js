(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // WebView 74 safe: ES5-compatible syntax only (var/function only).
  // Graduates B2E 2.75D Vision Rooms + HD-2D Dynamic Lighting + Normal-Mapped
  // Sprite Relighting into the main 10-floor Blink the End campaign with:
  //   1. Priority Floor-1 preload (zero HTTP/1.1 socket stampede)
  //   2. True 1:1 campaign room geometry + visionGrid binding
  //   3. Clean entity/objective clamping & solid-cell push-out
  //   4. Clean original-geometry restoration when toggled OFF

  var STORAGE_KEY = "bb.visionLighting.v1";

  var FLOOR_ROOM_MAP = {
    1: "vision-mbta-courtyard",
    2: "vision-skybridge-overpass",
    3: "vision-bay3-foundry",
    4: "vision-cryo-vault",
    5: "vision-mirror-archives",
    6: "vision-skybridge-overpass",
    7: "vision-mirror-archives",
    8: "vision-bay3-foundry",
    9: "vision-cryo-vault",
    10: "vision-glass-conservatory",
  };

  var TRICKLE_ORDER = [
    "vision-f1-boss-plaza",
    "vision-skybridge-overpass",
    "vision-bay3-foundry",
    "vision-cryo-vault",
    "vision-mirror-archives",
    "vision-glass-conservatory",
  ];

  function getRoomForFloor(floorNum) {
    var f = Math.max(1, Math.min(10, Math.round(Number(floorNum) || 1)));
    return FLOOR_ROOM_MAP[f] || "vision-mbta-courtyard";
  }

  function hasRoomInRegistry(vr, roomId) {
    if (!vr || !roomId) return false;
    var list = null;
    if (typeof vr.listRoomIds === "function") list = vr.listRoomIds();
    else if (typeof vr.getRoomList === "function") list = vr.getRoomList();
    if (!Array.isArray(list)) return false;
    for (var i = 0; i < list.length; i += 1) {
      var entry = list[i];
      if (entry === roomId || (entry && entry.id === roomId)) return true;
    }
    return false;
  }

  function clampVal(v, lo, hi) {
    if (!Number.isFinite(v)) return (lo + hi) * 0.5;
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function visionCellValue(grid, x, y) {
    if (!grid || !grid.data || !grid.cellSize) return 1;
    var gx = Math.floor(x / grid.cellSize);
    var gy = Math.floor(y / grid.cellSize);
    if (gx < 0 || gy < 0 || gx >= grid.width || gy >= grid.height) return 0;
    return grid.data[gy * grid.width + gx];
  }

  function nudgeOntoGroundFloor(rm, obj) {
    if (!rm || !rm.visionGrid || !obj) return;
    var cx = (rm.visionMap && rm.visionMap.roomW ? rm.visionMap.roomW : 1920) * 0.5;
    var cy = (rm.visionMap && rm.visionMap.roomH ? rm.visionMap.roomH : 1080) * 0.5;
    for (var step = 0; step < 16; step += 1) {
      if (visionCellValue(rm.visionGrid, obj.x, obj.y) === 1) return;
      var dx = cx - obj.x;
      var dy = cy - obj.y;
      var d = Math.hypot(dx, dy);
      if (d < 8) return;
      var amt = d < 28 ? d : 28;
      obj.x += (dx / d) * amt;
      obj.y += (dy / d) * amt;
    }
  }

  function clampAndPushPt(A, rm, obj, wb, radius, zVal) {
    if (!obj || !wb) return;
    var pad = 56;
    obj.x = clampVal(Number(obj.x), wb.minX + pad, wb.maxX - pad);
    obj.y = clampVal(Number(obj.y), wb.minY + pad, wb.maxY - pad);
    if (A.engine && typeof A.engine.resolveVisionGridPush === "function") {
      A.engine.resolveVisionGridPush(rm, obj, zVal || obj.z || 0, radius || 24);
    }
  }

  function placeEntitySafely(A, rm, obj, wb, radius, opts, occupied) {
    if (!obj || !wb) return;
    var sp = root.B2eSafePlacement;
    var r = Math.max(18, Number(radius) || 24);
    var pad = Math.max(56, r + 14);
    obj.x = clampVal(Number(obj.x), wb.minX + pad, wb.maxX - pad);
    obj.y = clampVal(Number(obj.y), wb.minY + pad, wb.maxY - pad);
    if (sp && rm.visionGrid && typeof sp.placeSafely === "function") {
      var o = opts || {};
      var res = sp.placeSafely(rm.visionGrid, obj.x, obj.y, r, {
        marginPx: typeof o.marginPx === "number" ? o.marginPx : 14,
        groundOnly: o.groundOnly !== false,
        avoidDoors: o.avoidDoors !== false,
        doorClearPx: typeof o.doorClearPx === "number" ? o.doorClearPx : 140,
        spacingPx: typeof o.spacingPx === "number" ? o.spacingPx : 16,
        walkBounds: wb,
        occupied: occupied || null,
      });
      if (res && isFinite(res.x) && isFinite(res.y)) {
        obj.x = res.x;
        obj.y = res.y;
      }
    } else {
      if (!opts || opts.groundOnly !== false) nudgeOntoGroundFloor(rm, obj);
      if (A.engine && typeof A.engine.resolveVisionGridPush === "function") {
        A.engine.resolveVisionGridPush(rm, obj, obj.z || 0, r);
      }
    }
    if (occupied) occupied.push({ x: obj.x, y: obj.y, r: r });
  }

  function sanitizeCampaignEntities(A, rm, gs, targetId) {
    if (!rm || !gs || !rm.visionMap || !rm.visionMap.walkBounds) return;
    var enemiesLen = Array.isArray(gs.enemies) ? gs.enemies.length : 0;
    var cratesLen = Array.isArray(gs.crates) ? gs.crates.length : 0;
    var key = String(gs.floorNum || 1) + ":" + String(gs.roomZ || 0) + ":" + String(gs.roomX || 0) + ":" + String(gs.roomY || 0) + ":" + String(targetId || "") + ":" + String(enemiesLen) + ":" + String(cratesLen);
    if (rm._visionSanitizedKey === key) return;
    rm._visionSanitizedKey = key;

    var wb = rm.visionMap.walkBounds;
    var wg = root.B2eWorldGrammar;
    if (wg && typeof wg.dressRoomWithOntology === "function" && rm.visionGrid && root.B2eSafePlacement) {
      var objs = [];
      if (rm.stairUp) objs.push({ ref: rm.stairUp, r: 36 });
      if (rm.stairDown) objs.push({ ref: rm.stairDown, r: 36 });
      if (Array.isArray(rm.beacons)) {
        for (var oi0 = 0; oi0 < rm.beacons.length; oi0 += 1) objs.push({ ref: rm.beacons[oi0], r: 36 });
      }
      if (rm.lorePuzzle && rm.lorePuzzle.active) objs.push({ ref: rm.lorePuzzle, r: 36 });
      if (typeof rm.kothX === "number" && typeof rm.kothY === "number") {
        objs.push({ ref: { x: rm.kothX, y: rm.kothY }, r: 42, sync: function (nx, ny) { rm.kothX = nx; rm.kothY = ny; } });
      }
      if (rm.bossDrop && rm.bossDrop.active) objs.push({ ref: rm.bossDrop, r: 36 });
      if (rm.portal && rm.portal.active) objs.push({ ref: rm.portal, r: 48 });
      wg.dressRoomWithOntology(rm, rm.visionGrid, wb, {
        px: gs.px, py: gs.py,
        objectives: objs,
        crates: Array.isArray(gs.crates) ? gs.crates : [],
        enemies: Array.isArray(gs.enemies) ? gs.enemies : [],
      }, { safePlacement: root.B2eSafePlacement });
      return;
    }

    var occupied = [];
    if (typeof gs.px === "number" && typeof gs.py === "number" && isFinite(gs.px) && isFinite(gs.py)) {
      occupied.push({ x: gs.px, y: gs.py, r: 34 });
    }
    if (rm.stairUp) placeEntitySafely(A, rm, rm.stairUp, wb, 36, { marginPx: 14, groundOnly: true, avoidDoors: true }, occupied);
    if (rm.stairDown) placeEntitySafely(A, rm, rm.stairDown, wb, 36, { marginPx: 14, groundOnly: true, avoidDoors: true }, occupied);
    if (Array.isArray(rm.beacons)) {
      for (var bi = 0; bi < rm.beacons.length; bi += 1) {
        placeEntitySafely(A, rm, rm.beacons[bi], wb, 36, { marginPx: 14, groundOnly: true, avoidDoors: true }, occupied);
      }
    }
    if (rm.lorePuzzle && rm.lorePuzzle.active) placeEntitySafely(A, rm, rm.lorePuzzle, wb, 36, { marginPx: 14, groundOnly: true, avoidDoors: true }, occupied);
    if (typeof rm.kothX === "number" && typeof rm.kothY === "number") {
      var kp = { x: rm.kothX, y: rm.kothY };
      placeEntitySafely(A, rm, kp, wb, 42, { marginPx: 14, groundOnly: true, avoidDoors: true }, occupied);
      rm.kothX = kp.x;
      rm.kothY = kp.y;
    }
    if (rm.bossDrop && rm.bossDrop.active) placeEntitySafely(A, rm, rm.bossDrop, wb, 36, { marginPx: 14, groundOnly: true, avoidDoors: true }, occupied);
    if (rm.portal && rm.portal.active) placeEntitySafely(A, rm, rm.portal, wb, 48, { marginPx: 14, groundOnly: true, avoidDoors: true }, occupied);
    if (Array.isArray(gs.crates)) {
      for (var ci = 0; ci < gs.crates.length; ci += 1) {
        var cr = gs.crates[ci];
        if (!cr) continue;
        var crRad = Math.max(32, Number(cr.r) || 28);
        placeEntitySafely(A, rm, cr, wb, crRad, { marginPx: 16, groundOnly: true, avoidDoors: true, spacingPx: 22 }, occupied);
      }
    }
    if (Array.isArray(gs.enemies)) {
      for (var ei = 0; ei < gs.enemies.length; ei += 1) {
        var en = gs.enemies[ei];
        if (!en || en.isFlying) continue;
        var enRad = (Number(en.radius) || 22) + 6;
        placeEntitySafely(A, rm, en, wb, enRad, { marginPx: 8, groundOnly: false, avoidDoors: false, spacingPx: 8 }, occupied);
      }
    }
  }

  function restoreRoomOrigGeom(rm) {
    if (!rm) return;
    if (rm._origGeom) {
      rm.plats = rm._origGeom.plats;
      rm.ramps = rm._origGeom.ramps;
      rm.pillars = rm._origGeom.pillars;
      rm.gaps = rm._origGeom.gaps;
      rm.pads = rm._origGeom.pads;
      rm.skyAnchors = rm._origGeom.skyAnchors;
      delete rm._origGeom;
    }
    delete rm.visionMap;
    delete rm.visionGrid;
    delete rm.visionDoorBounds;
    delete rm._visionAppliedId;
    delete rm._visionSanitizedKey;
  }

  root.BlinkClient.attachB2eCampaignVision = function attachB2eCampaignVision(A) {
    var storage = null;
    try { storage = root.localStorage || null; } catch (e) { storage = null; }

    var saved = "";
    try { if (storage) saved = String(storage.getItem(STORAGE_KEY) || ""); } catch (e) { saved = ""; }
    A.visionLightingPref = (saved === "off") ? "off" : "on";
    A._b2eVisionPending = false;

    var lastRequestedId = "";
    var trickleStarted = false;
    var trickleIdx = 0;
    var tricklePromise = null;

    function savePref() {
      try { if (storage) storage.setItem(STORAGE_KEY, A.visionLightingPref); } catch (e) {}
    }

    function preloadRemainingSequentially() {
      if (trickleStarted || !A.abVisionRoom || A.visionLightingPref !== "on") {
        return tricklePromise || Promise.resolve();
      }
      trickleStarted = true;
      var vr = A.abVisionRoom;
      if (typeof vr.preloadExtras === "function") vr.preloadExtras();

      function nextRoom() {
        if (A.visionLightingPref !== "on") return Promise.resolve();
        if (trickleIdx >= TRICKLE_ORDER.length) return Promise.resolve();
        var id = TRICKLE_ORDER[trickleIdx++];
        return new Promise(function (resolve) {
          setTimeout(function () {
            if (typeof vr.ensureRoomLoaded === "function") {
              vr.ensureRoomLoaded(id).then(resolve, resolve);
            } else {
              resolve();
            }
          }, 150);
        }).then(nextRoom);
      }
      tricklePromise = nextRoom();
      return tricklePromise;
    }

    function ensureFloor1First() {
      if (root.B2eModularRoom && typeof root.B2eModularRoom.loadKit === "function") {
        root.B2eModularRoom.loadKit("f0-boston", "./assets/modular-rooms/f0-boston").then(function () {
          if (A.engine && A.engine.state) sync(A.engine.state);
        }).catch(function () {});
        root.B2eModularRoom.loadKit("f1-courtyard", "./assets/modular-rooms/f1-courtyard").then(function () {
          if (A.engine && A.engine.state) sync(A.engine.state);
        }).catch(function () {});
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
      if (floorNum === 1 && rm && rm.type === 7 && hasRoomInRegistry(vr, "vision-f1-boss-plaza")) {
        return "vision-f1-boss-plaza";
      }
      var preferred = getRoomForFloor(floorNum);
      if (!vr) return preferred;
      if (hasRoomInRegistry(vr, preferred)) return preferred;
      if (floorNum >= 9 && hasRoomInRegistry(vr, "vision-glass-conservatory")) return "vision-glass-conservatory";
      if ((floorNum === 3 || floorNum === 8) && hasRoomInRegistry(vr, "vision-bay3-foundry")) return "vision-bay3-foundry";
      if (hasRoomInRegistry(vr, "vision-mbta-courtyard")) return "vision-mbta-courtyard";
      return preferred;
    }

    function sync(gs) {
      if (A.abTestCell && A.abTestCell.active) {
        A._b2eVisionPending = false;
        A._b2eModularRoomActive = null;
        return false;
      }
      if (!A.abVisionRoom || A.visionLightingPref !== "on") {
        A._b2eVisionPending = false;
        A._b2eModularRoomActive = null;
        if (A._abVisionRoomMode === "vision-hd2d") A._abVisionRoomMode = "";
        return false;
      }
      var phase = gs && gs.phase;
      if (phase !== "playing" && phase !== "pause" && phase !== "victory" && phase !== "gameover") {
        A._b2eVisionPending = false;
        A._b2eModularRoomActive = null;
        return false;
      }
      var rm = (A.engine && typeof A.engine.curRoom === "function") ? A.engine.curRoom() : null;
      var floorNum = (gs && typeof gs.floorNum === "number") ? gs.floorNum : 1;

      // FLOOR 0 OPEN-WORLD BOSTON PROLOGUE -> f0-boston modular open-street kit
      if (floorNum === 0 && rm && root.B2eModularRoom && root.B2eModularRoom.isReady("f0-boston")) {
        rm.x = gs.roomX; rm.y = gs.roomY;
        var baked0 = root.B2eModularRoom.getOrBakeRoom("f0-boston", rm, gs, { doorsOpen: true });
        if (baked0) {
          A._b2eVisionPending = false;
          A._b2eModularRoomActive = baked0;
          A._abVisionRoomMode = "vision-hd2d";
          rm.plats = []; rm.ramps = []; rm.gaps = []; rm.pads = []; rm.skyAnchors = [];
          rm.pillars = baked0.pillars;
          rm.visionGrid = baked0.grid;
          rm.visionDoorBounds = true;
          rm.visionMap = { roomW: 1920, roomH: 1080, walkBounds: baked0.walkBounds, pillars: baked0.pillars, plats: [], ramps: [], lights: baked0.lights };
          rm._visionAppliedId = "modular:" + baked0.key;
          if (A.abHd2dLighting && typeof A.abHd2dLighting.setEnabled === "function") A.abHd2dLighting.setEnabled(true);
          return true;
        }
      }

      // OPTION C HYBRID — Floor 1 Exploration Rooms use B2eModularRoom (real brick archways & multi-noise floors!)
      if (floorNum === 1 && rm && rm.type !== 7 && root.B2eModularRoom && root.B2eModularRoom.isReady("f1-courtyard")) {
        var doorsOpen = (A.engine && A.engine.areDoorsOpen) ? Boolean(A.engine.areDoorsOpen(rm)) : Boolean(rm.cleared);
        rm.x = gs.roomX; rm.y = gs.roomY;
        var baked = root.B2eModularRoom.getOrBakeRoom("f1-courtyard", rm, gs, { doorsOpen: doorsOpen });
        if (baked) {
          A._b2eVisionPending = false;
          A._b2eModularRoomActive = baked;
          A._abVisionRoomMode = "vision-hd2d";
          if (!rm._origGeom) {
            rm._origGeom = { plats: rm.plats, ramps: rm.ramps, pillars: rm.pillars, gaps: rm.gaps, pads: rm.pads, skyAnchors: rm.skyAnchors };
          }
          rm.plats = []; rm.ramps = []; rm.gaps = []; rm.pads = []; rm.skyAnchors = [];
          rm.pillars = baked.pillars;
          rm.visionGrid = baked.grid;
          rm.visionDoorBounds = true;
          rm.visionMap = { roomW: 1920, roomH: 1080, walkBounds: baked.walkBounds, pillars: baked.pillars, plats: [], ramps: [], lights: baked.lights };
          rm._visionAppliedId = "modular:" + baked.key;
          if (A.abHd2dLighting && typeof A.abHd2dLighting.setEnabled === "function") A.abHd2dLighting.setEnabled(true);
          sanitizeCampaignEntities(A, rm, gs, "modular:" + baked.key);
          return true;
        }
      }

      // Bespoke Boss Arena (Floor 1 -> vision-f1-boss-plaza) & Floors 2-10 Vision Rooms
      A._b2eModularRoomActive = null;
      var targetId = pickBestRoomId(floorNum, rm);
      var campaignOpts = { preserveFloor: true, keepCleared: false };
      if (targetId && targetId !== lastRequestedId && typeof A.abVisionRoom.setRoom === "function") {
        lastRequestedId = targetId;
        A.abVisionRoom.setRoom(targetId, true, campaignOpts);
      } else if (typeof A.abVisionRoom.getActiveRoomId === "function" && A.abVisionRoom.getActiveRoomId() !== targetId) {
        A.abVisionRoom.setRoom(targetId, true, campaignOpts);
      }
      var rec = (typeof A.abVisionRoom.getActiveRoom === "function") ? A.abVisionRoom.getActiveRoom() : null;
      if (rec && rec.ready && rec.bgImg && rec.map) {
        A._b2eVisionPending = false;
        A._abVisionRoomMode = "vision-hd2d";
        if (A.abHd2dLighting && typeof A.abHd2dLighting.setEnabled === "function") {
          A.abHd2dLighting.setEnabled(true);
        }
        if (rm) {
          if (rm._visionAppliedId !== targetId && typeof A.abVisionRoom.applyActiveRoomToEngine === "function") {
            A.abVisionRoom.applyActiveRoomToEngine({ preserveFloor: true, keepCleared: false });
          }
          if (floorNum === 1) { rm.pads = []; rm.skyAnchors = []; }
          sanitizeCampaignEntities(A, rm, gs, targetId);
        }
        return true;
      }
      // Hold clean dark canvas while uncached Vision Room decodes (no old brick flash!)
      A._b2eVisionPending = true;
      A._abVisionRoomMode = "";
      return false;
    }

    function setPref(val) {
      A.visionLightingPref = (val === "off") ? "off" : "on";
      savePref();
      if (A.visionLightingPref === "off") {
        A._b2eVisionPending = false;
        A._abVisionRoomMode = "";
        var curRm = (A.engine && typeof A.engine.curRoom === "function") ? A.engine.curRoom() : null;
        restoreRoomOrigGeom(curRm);
      } else if (A.engine && A.engine.state) {
        ensureFloor1First();
        sync(A.engine.state);
      }
      if (A.syncPauseVisionLabel) A.syncPauseVisionLabel();
      return A.visionLightingPref;
    }

    function cyclePref() {
      return setPref(A.visionLightingPref === "on" ? "off" : "on");
    }

    function getStatus() {
      return {
        pref: A.visionLightingPref,
        active: A._abVisionRoomMode === "vision-hd2d",
        pending: Boolean(A._b2eVisionPending),
        roomId: (A.abVisionRoom && A.abVisionRoom.getActiveRoomId) ? A.abVisionRoom.getActiveRoomId() : "",
        floorMap: Object.assign({}, FLOOR_ROOM_MAP),
      };
    }

    A.setVisionLightingPref = setPref;
    A.cycleVisionLightingPref = cyclePref;
    A.b2eCampaignVision = {
      FLOOR_ROOM_MAP: FLOOR_ROOM_MAP,
      getRoomForFloor: getRoomForFloor,
      sync: sync,
      ensurePreloaded: preloadRemainingSequentially,
      setPref: setPref,
      cyclePref: cyclePref,
      getStatus: getStatus,
    };

    // Preload ONLY Floor 1 immediately at boot (Title screen); trickle rest after it is ready!
    if (A.visionLightingPref === "on" && A.abVisionRoom) {
      ensureFloor1First();
    }
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
