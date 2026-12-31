(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // WebView 74 safe: ES5-compatible syntax only (var/function only).
  // Graduates B2E 2.75D Vision Rooms + HD-2D Dynamic Lighting + Normal-Mapped
  // Sprite Relighting into the main 10-floor Blink the End campaign with
  // immediate Title-screen preloading so classic brick tiles NEVER flash first.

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

  root.BlinkClient.attachB2eCampaignVision = function attachB2eCampaignVision(A) {
    var storage = null;
    try { storage = root.localStorage || null; } catch (e) { storage = null; }

    var saved = "";
    try { if (storage) saved = String(storage.getItem(STORAGE_KEY) || ""); } catch (e) { saved = ""; }
    A.visionLightingPref = (saved === "off") ? "off" : "on";
    A._b2eVisionPending = false;

    var lastRequestedId = "";
    var preloaded = false;
    var preloadPromise = null;

    function savePref() {
      try { if (storage) storage.setItem(STORAGE_KEY, A.visionLightingPref); } catch (e) {}
    }

    function ensureFloor1First() {
      var vr = A.abVisionRoom;
      if (!vr || A.visionLightingPref !== "on") return Promise.resolve();
      if (!(A.abTestCell && A.abTestCell.active) && typeof vr.setRoom === "function" && vr.getActiveRoomId && vr.getActiveRoomId() !== "vision-mbta-courtyard") {
        lastRequestedId = "vision-mbta-courtyard";
        vr.setRoom("vision-mbta-courtyard", true);
      }
      if (typeof vr.ensureRoomLoaded === "function") {
        return vr.ensureRoomLoaded("vision-mbta-courtyard").then(function () {
          if (A.engine && A.engine.state) sync(A.engine.state);
        }).catch(function () {});
      }
      return Promise.resolve();
    }

    function ensurePreloaded() {
      if (preloaded || preloadPromise || !A.abVisionRoom || typeof A.abVisionRoom.preloadAll !== "function") {
        return preloadPromise || Promise.resolve();
      }
      preloadPromise = A.abVisionRoom.preloadAll().then(function () {
        preloaded = true;
        if (A.engine && A.engine.state) sync(A.engine.state);
      }).catch(function () {
        preloaded = true;
      });
      return preloadPromise;
    }

    function pickBestRoomId(floorNum) {
      var preferred = getRoomForFloor(floorNum);
      var vr = A.abVisionRoom;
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
        return false;
      }
      if (!A.abVisionRoom || A.visionLightingPref !== "on") {
        A._b2eVisionPending = false;
        if (A._abVisionRoomMode === "vision-hd2d") A._abVisionRoomMode = "";
        return false;
      }
      var phase = gs && gs.phase;
      if (phase !== "playing" && phase !== "pause" && phase !== "victory" && phase !== "gameover") {
        A._b2eVisionPending = false;
        return false;
      }
      ensurePreloaded();
      var targetId = pickBestRoomId(gs && gs.floorNum);
      if (targetId && targetId !== lastRequestedId && typeof A.abVisionRoom.setRoom === "function") {
        lastRequestedId = targetId;
        A.abVisionRoom.setRoom(targetId, true);
      } else if (typeof A.abVisionRoom.getActiveRoomId === "function" && A.abVisionRoom.getActiveRoomId() !== targetId) {
        A.abVisionRoom.setRoom(targetId, true);
      }
      var rec = (typeof A.abVisionRoom.getActiveRoom === "function") ? A.abVisionRoom.getActiveRoom() : null;
      if (rec && rec.ready && rec.bgImg && rec.map) {
        A._b2eVisionPending = false;
        A._abVisionRoomMode = "vision-hd2d";
        if (A.abHd2dLighting && typeof A.abHd2dLighting.setEnabled === "function") {
          A.abHd2dLighting.setEnabled(true);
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
      ensurePreloaded: ensurePreloaded,
      setPref: setPref,
      cyclePref: cyclePref,
      getStatus: getStatus,
    };

    // Preload Floor 1 immediately at boot (Title screen) so START GAME never flashes old brick!
    if (A.visionLightingPref === "on" && A.abVisionRoom) {
      ensureFloor1First();
      ensurePreloaded();
    }
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
