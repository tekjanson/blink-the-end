(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.prologueFloor = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Floor 0 — Streets of Boston Open-World Prologue (15 connected districts!)
  // Direct main spine east to Steward Tower:
  //   (1,2) oak_home -> (2,2) oak_avenue -> (3,2) charles_bridge -> (4,2) tower_gate
  // Optional quiet exploration branches (north, south, east) with discovery XP & salvage caches.

  var BOSTON_CACHES = {
    marcy_house: { x: 1200, y: 495, label: "ARTHUR'S PACKED DUFFEL", gold: 26, xp: 45, rarity: 0, speaker: "MARCY", title: "Packed Duffel", color: "#fde68a", text: "Arthur left his spare canvas duffel by the coat rack — spare coins, dry socks, and wrapped field gear." },
    beacon_hill: { x: 960, y: 495, label: "COURIER SATCHEL", gold: 24, xp: 45, rarity: 0, speaker: "MARCY", title: "Beacon Hill", color: "#fde68a", text: "A leather courier bag left on the brick stoop. Spare bandages, coins, and a working flashlight clip." },
    state_house: { x: 1020, y: 495, label: "CAPITOL FOOTLOCKER", gold: 32, xp: 55, rarity: 1, speaker: "MARCY", title: "Gold Dome", color: "#facc15", text: "Emergency civic supply case under the steps. Somebody oiled the hinges just weeks ago." },
    esplanade_dock: { x: 1240, y: 505, label: "BOATHOUSE CRATE", gold: 30, xp: 55, rarity: 1, speaker: "MARCY", title: "Charles River", color: "#7dd3fc", text: "Tucked beneath the river railing beside coiled mooring rope. Still dry inside." },
    north_end_alley: { x: 1320, y: 505, label: "NORTH END STASH", gold: 38, xp: 65, rarity: 1, speaker: "MARCY", title: "Brick Alley", color: "#fdba74", text: "A bricklayer's steel tin wedged behind rusted drums. Heavy with salvaged tools and old quarters." },
    copley_library: { x: 980, y: 500, label: "ARCHIVE LOCKBOX", gold: 34, xp: 60, rarity: 1, speaker: "MARCY", title: "Public Library", color: "#bae6fd", text: "Stamped 'BPL SPECIAL COLLECTIONS.' Inside: transit maps, batteries, and salvaged runner gear." },
    commonwealth_mall: { x: 1180, y: 525, label: "MEMORIAL SUPPLY BOX", gold: 28, xp: 50, rarity: 0, speaker: "MARCY", title: "Quiet Mall", color: "#86efac", text: "Left beside the stone plinth beneath maple leaves. A folded note reads: 'Keep going east.'" },
    back_bay: { x: 1120, y: 505, label: "AVENUE TOOLKIT", gold: 26, xp: 45, rarity: 0, speaker: "MARCY", title: "Back Bay", color: "#fde68a", text: "An abandoned bike mechanic's roll sitting on the brownstone steps. Useful hardware." },
    boston_common: { x: 960, y: 530, label: "PARK RANGER CACHE", gold: 32, xp: 55, rarity: 1, speaker: "MARCY", title: "Boston Common", color: "#86efac", text: "Locked beneath a bench in the quiet oak grove. Whoever left it made sure runners could eat." },
    harborwalk: { x: 1220, y: 515, label: "FERRYMAN CHEST", gold: 40, xp: 65, rarity: 1, speaker: "MARCY", title: "Harborwalk", color: "#38bdf8", text: "Salt-crusted harbor locker overlooking the dead ferries. Better gear than anything back on Oak St." },
    south_station: { x: 1080, y: 505, label: "CONDUCTOR LOCKER", gold: 34, xp: 55, rarity: 1, speaker: "MARCY", title: "South Station", color: "#fde68a", text: "Track 7 emergency kit beside the frozen departure board. Still sealed tight." },
    seaport_market: { x: 1200, y: 515, label: "DOCKWORKER CRATE", gold: 38, xp: 60, rarity: 1, speaker: "MARCY", title: "Seaport Row", color: "#fb923c", text: "Market stall crate strapped down against the harbor wind. Good salvage for the tower climb." },
  };

  var BOSTON_EVENTS = {
    marcy_house: { x: 720, y: 470, label: "MOM'S KITCHEN NOTE", icon: "✉", kind: "note", speaker: "LEXI'S NOTE", title: "Kitchen Table", color: "#7dd3fc", text: "\"Left the kettle full and the porch latch oiled. If you ever need a breath, come back inside #14 — home's still yours.\"", reward: { xp: 35, hp: 30, flask: 50 } },
    oak_home: { x: 1210, y: 475, label: "OAK ST BULLETIN", icon: "!", kind: "notice", speaker: "NEIGHBOR'S NOTE", title: "Oak St Bulletin", color: "#38bdf8", text: "Pinned to the stoop rail in neat blue ink: 'East bridge lights still run on battery. Keep moving before dusk.'", reward: { xp: 30, speedBoost: 8 } },
    oak_avenue: { x: 740, y: 475, label: "TRANSIT DISPATCH", icon: "⚡", kind: "relay", speaker: "MBTA DISPATCH", title: "Oak Ave Relay", color: "#fbbf24", text: "The avenue relay box hums warm against your palm. Rerouting spare current sharpens your edge for the crossing.", reward: { xp: 35, dmgBoost: 4 } },
    charles_bridge: { x: 1180, y: 475, label: "BRIDGE TRANSIT KIOSK", icon: "◈", kind: "kiosk", speaker: "MARCY", title: "Charles Footbridge", color: "#7dd3fc", text: "An old commuter timetable under cracked glass: 'Steward Tower — Express Walk, 4 mins.' A clean runner flask sits on the ledge.", reward: { xp: 35, flask: 40, speedBoost: 6 } },
    tower_gate: { x: 640, y: 505, label: "GATE SECURITY TERMINAL", icon: "▣", kind: "terminal", speaker: "STEWARD LOG", title: "Front Gate Console", color: "#38bdf8", text: "Biometric turnstiles dead, emergency override blinking green: 'Floor 10 Conservatory power nominal — Dr. Miller signed in.'", reward: { xp: 45, dmgBoost: 5, flask: 50 } },
    beacon_hill: { x: 625, y: 495, label: "LANTERN RELAY", icon: "✦", kind: "lantern", speaker: "MARCY", title: "Beacon Hill Gaslamp", color: "#fde68a", text: "You strike the brass igniter on the hill's corner relay. Warm amber light spills across the cobbles — someone stashed coin in the base.", reward: { gold: 18, xp: 35, flask: 35 } },
    state_house: { x: 540, y: 505, label: "CIVIC BELL", icon: "♪", kind: "bell", speaker: "MARCY", title: "State House Bell", color: "#facc15", text: "One clear pull sends bronze resonance rolling down Beacon Street. For a second, the whole quiet city answers back.", reward: { xp: 40, hp: 25, dmgBoost: 4 } },
    esplanade_dock: { x: 575, y: 505, label: "RIVER TELESCOPE", icon: "◎", kind: "telescope", speaker: "MARCY", title: "Esplanade Overlook", color: "#7dd3fc", text: "Through the salt-flecked brass lens, Steward Tower's glass roof catches the last sunset glint. Clear path straight east.", reward: { gold: 20, xp: 40, speedBoost: 8 } },
    north_end_alley: { x: 785, y: 505, label: "BRICK OVEN BRAZIER", icon: "♨", kind: "brazier", speaker: "MARCY", title: "North End Hearth", color: "#fb923c", text: "Embers still glow inside the bakery's iron brazier behind the arch. Warmth settles into your hands and steadies your grip.", reward: { xp: 40, hp: 30, dmgBoost: 4 } },
    copley_library: { x: 690, y: 515, label: "ARCHIVE CARD CATALOG", icon: "▤", kind: "archive", speaker: "BPL ARCHIVE", title: "Copley Card Drawer", color: "#bae6fd", text: "Drawer M-O holds a handwritten Steward Tower floor schematic tucked between old library cards and transit tokens.", reward: { gold: 22, xp: 45 } },
    commonwealth_mall: { x: 685, y: 695, label: "BRONZE PLAQUE", icon: "❖", kind: "plaque", speaker: "MARCY", title: "Commonwealth Memorial", color: "#86efac", text: "Beneath autumn leaves, the bronze inscription reads: 'Through every winter, Boston endures.' Fresh chalk arrows point toward the tower.", reward: { xp: 40, hp: 20, speedBoost: 8 } },
    back_bay: { x: 690, y: 505, label: "RUNNER RADIO", icon: "◉", kind: "radio", speaker: "STATIC VOICE", title: "Back Bay Band 7", color: "#38bdf8", text: "A shortwave handset crackles on the brownstone rail: '...anyone still on foot, check the tower courtyard...' Battery still good.", reward: { gold: 20, xp: 40, flask: 40 } },
    boston_common: { x: 1320, y: 620, label: "OLD OAK SHRINE", icon: "❀", kind: "shrine", speaker: "MARCY", title: "Boston Common Oak", color: "#86efac", text: "Ribbons and clean glass vials hang from the great oak's lowest bough. Resting beneath the canopy restores your breath.", reward: { xp: 45, hp: 35, flask: 50 } },
    harborwalk: { x: 645, y: 515, label: "FOGHORN BELL", icon: "⚓", kind: "foghorn", speaker: "MARCY", title: "Harborwalk Pier", color: "#38bdf8", text: "The brass foghorn lever clicks free with a low harbor boom. A waterproof pouch drops out of the signal housing.", reward: { gold: 24, xp: 45, dmgBoost: 4 } },
    south_station: { x: 635, y: 505, label: "DEPARTURE CLAPPERBOARD", icon: "▤", kind: "board", speaker: "MARCY", title: "Track 1 Split-Flap", color: "#fde68a", text: "Flipping the manual reset sends the split-flap tiles rattling to life — revealing an emergency runner shortcut map taped inside.", reward: { gold: 22, xp: 40, speedBoost: 8 } },
    seaport_market: { x: 660, y: 515, label: "SALVAGE CRANE SWITCH", icon: "⚙", kind: "crane", speaker: "MARCY", title: "Seaport Gantry", color: "#fb923c", text: "The winch brake releases with a heavy clank, lowering a sealed dockworker sling packed with coins and whetstones.", reward: { gold: 28, xp: 45, dmgBoost: 4 } },
  };

  var BOSTON_T_KIOSKS = {
    oak_avenue: { x: 450, y: 345, station: "Oak St T-Station" },
    back_bay: { x: 1345, y: 345, station: "Back Bay T-Station" },
    boston_common: { x: 398, y: 355, station: "Park St T-Kiosk" },
    south_station: { x: 534, y: 345, station: "Red Line Kiosk" },
    copley_library: { x: 1688, y: 345, station: "Copley T-Kiosk" },
  };

  return function attach_prologueFloor(ctx) {
    var g = ctx.g;
    var content = ctx.content;
    var clamp = ctx.clamp;
    var onSfx = ctx.onSfx;
    var ROOM_W = 1920;
    var ROOM_H = 1080;
    var CRATE_GOLD = content.CRATE_GOLD;
    var ROOM_START = content.ROOM_START;
    var ROOM_COMBAT = content.ROOM_COMBAT;
    var GRID_LAYERS = content.GRID_LAYERS;

    function generatePrologueFloor(seed) {
      g.rooms3d = ctx.createEmptyGrid3d();
      g.roomZ = 0;
      g.rooms = g.rooms3d[0];
      g.floorNum = 0;
      g.floorSeed = seed >>> 0;
      g.floorEntrySnapshot = null;
      g.prologueDiscovery = false;
      g.floorActiveLayers = 1;
      g.floorShopRolled = false;
      g.bossDefeatedFloor = false;
      g.floorSealsRequired = 0;
      g.floorSealsBroken = 0;
      g.recentUnlock = null;
      g.maxFloorDepth = 0;
      g.prologueTinTaken = false;
      g.prologueArthurMet = false;
      g.prologueSlowMoDone = false;
      g.prologueCommonSeen = false;
      g.prologueHarborSeen = false;
      g.prologueStationSeen = false;
      g.bostonVisitedArchs = ["oak_home"];
      g.bostonLootClaimed = [];
      g.bostonOpenedCrates = [];
      g.bostonCachesOpened = 0;
      g.bostonEventsDone = [];
      g.bostonEventsTriggered = 0;
      g.bostonDistrictsFound = 0;
      g.coachSlowMo = null;
      if (ctx.initBgMotes) ctx.initBgMotes();

      var defs = [
        { x: 1, y: 2, arch: "oak_home", type: ROOM_START, label: "OAK STREET HOME" },
        { x: 2, y: 2, arch: "oak_avenue", type: ROOM_COMBAT, label: "OAK STREET PLAZA" },
        { x: 3, y: 2, arch: "charles_bridge", type: ROOM_COMBAT, label: "CHARLES RIVER FOOTBRIDGE" },
        { x: 4, y: 2, arch: "tower_gate", type: ROOM_START, label: "STEWARD TOWER GATE" },
      ];
      if (g.exploreBoston) {
        defs.push(
          { x: 1, y: 1, arch: "beacon_hill", type: ROOM_START, label: "BEACON HILL" },
          { x: 2, y: 1, arch: "state_house", type: ROOM_START, label: "MASSACHUSETTS STATE HOUSE" },
          { x: 3, y: 1, arch: "esplanade_dock", type: ROOM_START, label: "ESPLANADE TIMBER DOCK" },
          { x: 4, y: 1, arch: "north_end_alley", type: ROOM_COMBAT, label: "NORTH END BRICK ALLEY" },
          { x: 5, y: 2, arch: "back_bay", type: ROOM_COMBAT, label: "BACK BAY BOULEVARD" },
          { x: 6, y: 2, arch: "boston_common", type: ROOM_START, label: "BOSTON COMMON" },
          { x: 7, y: 2, arch: "harborwalk", type: ROOM_START, label: "BOSTON HARBORWALK" },
          { x: 2, y: 3, arch: "copley_library", type: ROOM_START, label: "COPLEY LIBRARY PLAZA" },
          { x: 3, y: 3, arch: "commonwealth_mall", type: ROOM_COMBAT, label: "COMMONWEALTH MALL" },
          { x: 5, y: 3, arch: "south_station", type: ROOM_COMBAT, label: "SOUTH STATION CONCOURSE" },
          { x: 6, y: 3, arch: "seaport_market", type: ROOM_START, label: "SEAPORT SALVAGE ROW" }
        );
      }
      g.roomCount = defs.length;
      for (var i = 0; i < defs.length; i += 1) {
        var d = defs[i];
        var rm = g.rooms3d[0][d.y][d.x];
        rm.exists = true;
        rm.layer = 0;
        rm.type = d.type;
        rm.doors = 0;
        rm.archetype = d.arch;
        rm.isPrologue = true;
        rm.prologueLabel = d.label;
        rm.cleared = true; // Never lock players inside prologue streets
        rm.spawned = true;
        rm.visited = (i === 0);
        rm.plats = []; rm.ramps = []; rm.gaps = []; rm.pads = []; rm.skyAnchors = [];
        rm.pillars = [];
        rm._vignettes = []; // Row 154: never inherit Floor 1 dungeon vignettes (e.g. Empty Butter-Cookie Tin) in Boston districts
        rm.bostonCache = BOSTON_CACHES[d.arch] ? {
          x: BOSTON_CACHES[d.arch].x,
          y: BOSTON_CACHES[d.arch].y,
          label: BOSTON_CACHES[d.arch].label,
          claimed: false,
        } : null;
        rm.openedCrates = [];
        rm.bostonEvent = BOSTON_EVENTS[d.arch] ? {
          x: BOSTON_EVENTS[d.arch].x,
          y: BOSTON_EVENTS[d.arch].y,
          label: BOSTON_EVENTS[d.arch].label,
          icon: BOSTON_EVENTS[d.arch].icon,
          kind: BOSTON_EVENTS[d.arch].kind,
          color: BOSTON_EVENTS[d.arch].color,
          done: false,
        } : null;
      }
      for (var j = 0; j < defs.length; j += 1) {
        var dr = defs[j];
        var cur = g.rooms3d[0][dr.y][dr.x];
        var mask = 0;
        if (dr.y > 0 && g.rooms3d[0][dr.y - 1][dr.x].exists) mask |= 1;
        if (dr.x < 8 && g.rooms3d[0][dr.y][dr.x + 1].exists) mask |= 2;
        if (dr.y < 8 && g.rooms3d[0][dr.y + 1][dr.x].exists) mask |= 4;
        if (dr.x > 0 && g.rooms3d[0][dr.y][dr.x - 1].exists) mask |= 8;
        cur.doors = mask;
      }
      // Row 146: Marcy's House (#14 Oak St) interior lives on layer 1 above oak_home (keeps exterior roomCount === 15!)
      var mh = g.rooms3d[1][2][1];
      mh.exists = true; mh.layer = 1; mh.type = ROOM_START; mh.doors = 0;
      mh.archetype = "marcy_house"; mh.isPrologue = true; mh.isInterior = true;
      mh.prologueLabel = "MARCY'S HOUSE — #14 OAK ST"; mh.cleared = true; mh.spawned = true; mh.visited = false;
      mh.plats = []; mh.ramps = []; mh.gaps = []; mh.pads = []; mh.skyAnchors = []; mh.pillars = []; mh._vignettes = []; mh.openedCrates = [];
      mh.bostonCache = { x: BOSTON_CACHES.marcy_house.x, y: BOSTON_CACHES.marcy_house.y, label: BOSTON_CACHES.marcy_house.label, claimed: false };
      mh.bostonEvent = { x: BOSTON_EVENTS.marcy_house.x, y: BOSTON_EVENTS.marcy_house.y, label: BOSTON_EVENTS.marcy_house.label, icon: BOSTON_EVENTS.marcy_house.icon, kind: BOSTON_EVENTS.marcy_house.kind, color: BOSTON_EVENTS.marcy_house.color, done: false };

      g.roomX = 1;
      g.roomY = 2;
      g.px = 640;
      g.py = 465;
      g.pz = 0; g.pvz = 0; g.pvx = 0; g.pvy = 0; g.camZ = 0;
      g.lastSafeX = g.px; g.lastSafeY = g.py;
      g.enemies = []; g.projs = []; g.eprojs = []; g.shocks = []; g.pickups = []; g.cores = []; g.crates = [];
      g.invuln = 0.6;
      g.seed = seed || g.runSeed || 1337;
      ctx.setBanner("OAK STREET — BOSTON", 2.6);
    }

    function maybeAwardDiscovery(rm) {
      if (!rm || !rm.isPrologue || !rm.archetype || rm.archetype === "oak_home") return;
      if (!Array.isArray(g.bostonVisitedArchs)) g.bostonVisitedArchs = [];
      if (g.bostonVisitedArchs.indexOf(rm.archetype) >= 0) return;
      g.bostonVisitedArchs.push(rm.archetype);
      g.bostonDistrictsFound = (g.bostonDistrictsFound || 0) + 1;
      if (ctx.spawnText) ctx.spawnText(g.px, g.py - 72, "+45 XP · DISCOVERED", "#fde68a");
      if (ctx.gainHeroXp) ctx.gainHeroXp(45, rm.prologueLabel || "DISCOVERY");
    }

    function syncCacheFlag(rm) {
      if (!rm || !rm.archetype || !BOSTON_CACHES[rm.archetype]) return;
      if (!Array.isArray(g.bostonLootClaimed)) g.bostonLootClaimed = [];
      var claimed = Boolean((rm.bostonCache && rm.bostonCache.claimed) || g.bostonLootClaimed.indexOf(rm.archetype) >= 0);
      if (claimed && g.bostonLootClaimed.indexOf(rm.archetype) < 0) g.bostonLootClaimed.push(rm.archetype);
      rm.bostonCache = { x: BOSTON_CACHES[rm.archetype].x, y: BOSTON_CACHES[rm.archetype].y, label: BOSTON_CACHES[rm.archetype].label, claimed: claimed };
    }

    function syncEventFlag(rm) {
      if (!rm || !rm.archetype || !BOSTON_EVENTS[rm.archetype]) return;
      var ev = BOSTON_EVENTS[rm.archetype];
      if (!Array.isArray(g.bostonEventsDone)) g.bostonEventsDone = [];
      var done = Boolean((rm.bostonEvent && rm.bostonEvent.done) || g.bostonEventsDone.indexOf(rm.archetype) >= 0);
      if (done && g.bostonEventsDone.indexOf(rm.archetype) < 0) g.bostonEventsDone.push(rm.archetype);
      rm.bostonEvent = { x: ev.x, y: ev.y, label: ev.label, icon: ev.icon, kind: ev.kind, color: ev.color, done: done };
    }

    function syncOpenedCratesFlag(rm) {
      if (!Array.isArray(g.bostonOpenedCrates)) g.bostonOpenedCrates = [];
      if (!rm) return;
      if (!Array.isArray(rm.openedCrates)) rm.openedCrates = [];
      for (var i = 0; i < rm.openedCrates.length; i += 1) {
        var cid = rm.openedCrates[i];
        if (cid && g.bostonOpenedCrates.indexOf(cid) < 0) g.bostonOpenedCrates.push(cid);
      }
      if (rm.archetype) {
        var prefix = "boston:" + rm.archetype + ":";
        for (var j = 0; j < g.bostonOpenedCrates.length; j += 1) {
          var gcid = g.bostonOpenedCrates[j];
          if (gcid && gcid.indexOf(prefix) === 0 && rm.openedCrates.indexOf(gcid) < 0) {
            rm.openedCrates.push(gcid);
          }
        }
      }
    }

    function isPrologueCrateOpened(rm, crateId) {
      if (!crateId) return false;
      if (Array.isArray(g.bostonOpenedCrates) && g.bostonOpenedCrates.indexOf(crateId) >= 0) return true;
      if (rm && Array.isArray(rm.openedCrates) && rm.openedCrates.indexOf(crateId) >= 0) return true;
      return false;
    }

    function markPrologueCrateOpened(crate, rm) {
      var targetRm = rm || (ctx.curRoom ? ctx.curRoom() : null);
      if (!crate) return false;
      var cid = crate.crateId || (targetRm && targetRm.isPrologue && targetRm.archetype
        ? ("boston:" + targetRm.archetype + ":" + Math.round(crate.x) + "_" + Math.round(crate.y))
        : "");
      if (!cid) return false;
      if (!Array.isArray(g.bostonOpenedCrates)) g.bostonOpenedCrates = [];
      if (g.bostonOpenedCrates.indexOf(cid) < 0) g.bostonOpenedCrates.push(cid);
      if (targetRm && targetRm.isPrologue) {
        if (!Array.isArray(targetRm.openedCrates)) targetRm.openedCrates = [];
        if (targetRm.openedCrates.indexOf(cid) < 0) targetRm.openedCrates.push(cid);
        if (targetRm.streetState && Array.isArray(targetRm.streetState.crates)) {
          targetRm.streetState.crates = targetRm.streetState.crates.filter(function (sc) {
            return sc && sc.crateId !== cid;
          });
        }
      }
      return true;
    }

    function spawnPrologueCrate(rm, slotIdx, x, y) {
      if (!rm || !rm.archetype) return null;
      var cid = "boston:" + rm.archetype + ":" + slotIdx;
      if (isPrologueCrateOpened(rm, cid)) return null;
      var cr = ctx.spawnCrate(x, y, CRATE_GOLD, false, cid);
      if (cr) cr.overworldArch = rm.archetype;
      return cr;
    }

    function populatePrologueRoom(rm) {
      if (!rm || !rm.isPrologue) return;
      rm._vignettes = []; // Row 154: prevent Floor 1 dungeon vignettes from spawning in state_house or any Boston district
      g.enemies = [];
      g.crates = [];
      g.coachSlowMo = null;
      syncCacheFlag(rm);
      syncEventFlag(rm);
      syncOpenedCratesFlag(rm);
      maybeAwardDiscovery(rm);
      if (rm.streetState) {
        g.enemies = Array.isArray(rm.streetState.enemies) ? rm.streetState.enemies.filter(function (e) { return e && e.hp > 0; }) : [];
        g.crates = Array.isArray(rm.streetState.crates) ? rm.streetState.crates.filter(function (c) {
          return c && !isPrologueCrateOpened(rm, c.crateId);
        }) : [];
        delete rm.streetState;
        ctx.setBanner(rm.prologueLabel, 1.6);
        return;
      }
      var arch = rm.archetype;
      if (arch === "state_house" || arch === "beacon_hill") {
        ctx.setBanner(rm.prologueLabel, 2.2);
        if (!g.prologueDiscovery && arch === "state_house") {
          g.prologueDiscovery = true;
          triggerPrologueBark("MARCY", "Under the gold dome", "Someone planted a maple in the State House steps. Fresh soil. I’m not the only one looking for survivors.", "#fde68a", 6);
        }
      } else if (arch === "marcy_house") {
        g.px = 960; g.py = 730; g.lastSafeX = 960; g.lastSafeY = 730;
        ctx.setBanner("MARCY'S HOUSE — #14 OAK ST", 2.4);
        triggerPrologueBark("MARCY", "#14 Oak Street", "Still smells like cedar and cold coffee. Mom's kettle is on the counter, and Arthur left his duffel by the wall.", "#fde68a", 6.0);
      } else if (arch === "oak_home") {
        g.px = clamp(g.px || 520, 220, 1700);
        g.py = clamp(g.py || 560, 280, 790);
        ctx.setBanner("OAK STREET — HOME", 2.2);
      } else if (arch === "oak_avenue") {
        spawnPrologueCrate(rm, 0, 820, 500);
        spawnPrologueCrate(rm, 1, 860, 620);
        var e1 = ctx.spawnEnemy(0, 1280, 540);
        if (e1) { e1.maxHp = 28; e1.hp = 28; e1.dmg = 4; e1.speed = 92; e1.prologueBot = "combo"; }
        ctx.setBanner("OAK STREET PLAZA", 2.2);
      } else if (arch === "charles_bridge") {
        var e2 = ctx.spawnEnemy(0, 1340, 540);
        if (e2) { e2.maxHp = 34; e2.hp = 34; e2.dmg = 4; e2.speed = 82; e2.exposedT = 99; e2.prologueBot = "bridge"; }
        ctx.setBanner("CHARLES RIVER FOOTBRIDGE", 2.4);
      } else if (arch === "tower_gate") {
        ctx.setBanner("STEWARD TOWER — FRONT GATE", 2.4);
      } else if (arch === "esplanade_dock") {
        spawnPrologueCrate(rm, 0, 780, 520);
        spawnPrologueCrate(rm, 1, 1040, 600);
        ctx.setBanner("ESPLANADE TIMBER DOCK", 2.3);
        triggerPrologueBark("MARCY", "Empty dock", "Wind ripples across the Charles. Not a single boat running — just wooden pilings creaking in the fog.", "#7dd3fc", 5.6);
      } else if (arch === "copley_library") {
        spawnPrologueCrate(rm, 0, 760, 540);
        spawnPrologueCrate(rm, 1, 1240, 580);
        ctx.setBanner("COPLEY LIBRARY PLAZA", 2.3);
        triggerPrologueBark("MARCY", "Stone quiet", "Six granite pillars standing guard over empty steps. Whatever survived inside might still be waiting.", "#bae6fd", 5.8);
      } else if (arch === "north_end_alley") {
        spawnPrologueCrate(rm, 0, 820, 530);
        var eNe = ctx.spawnEnemy(0, 1180, 550);
        if (eNe) { eNe.maxHp = 34; eNe.hp = 34; eNe.dmg = 4; eNe.speed = 90; }
        ctx.setBanner("NORTH END BRICK ALLEY", 2.3);
      } else if (arch === "commonwealth_mall") {
        spawnPrologueCrate(rm, 0, 740, 540);
        spawnPrologueCrate(rm, 1, 1020, 610);
        var eMw = ctx.spawnEnemy(0, 1340, 530);
        if (eMw) { eMw.maxHp = 32; eMw.hp = 32; eMw.dmg = 4; eMw.speed = 86; }
        ctx.setBanner("COMMONWEALTH MALL", 2.3);
      } else if (arch === "back_bay") {
        spawnPrologueCrate(rm, 0, 740, 510);
        spawnPrologueCrate(rm, 1, 1180, 610);
        var e3 = ctx.spawnEnemy(0, 1340, 540);
        if (e3) { e3.maxHp = 30; e3.hp = 30; e3.dmg = 4; e3.speed = 90; }
        ctx.setBanner("BACK BAY BOULEVARD", 2.2);
      } else if (arch === "boston_common") {
        spawnPrologueCrate(rm, 0, 820, 480);
        spawnPrologueCrate(rm, 1, 1140, 590);
        ctx.setBanner("BOSTON COMMON", 2.2);
        if (!g.prologueCommonSeen) {
          g.prologueCommonSeen = true;
          triggerPrologueBark("MARCY", "The quiet park", "Wild grass over the brick paths. Not a single siren—just wind through the oaks.", "#86efac", 5.8);
        }
      } else if (arch === "harborwalk") {
        spawnPrologueCrate(rm, 0, 760, 520);
        spawnPrologueCrate(rm, 1, 1060, 580);
        ctx.setBanner("BOSTON HARBORWALK", 2.2);
        if (!g.prologueHarborSeen) {
          g.prologueHarborSeen = true;
          triggerPrologueBark("MARCY", "East to the sea", "Dark ferries rocking on dead moorings. If we're going to find anyone, it's up that tower.", "#7dd3fc", 6.0);
        }
      } else if (arch === "south_station") {
        spawnPrologueCrate(rm, 0, 820, 520);
        var e4 = ctx.spawnEnemy(0, 1260, 540);
        if (e4) { e4.maxHp = 32; e4.hp = 32; e4.dmg = 4; e4.speed = 88; }
        ctx.setBanner("SOUTH STATION CONCOURSE", 2.2);
        if (!g.prologueStationSeen) {
          g.prologueStationSeen = true;
          triggerPrologueBark("MARCY", "Frozen departures", "Every track board stopped on the same autumn evening. Somebody left the emergency lamps running.", "#fde68a", 6.0);
        }
      } else if (arch === "seaport_market") {
        spawnPrologueCrate(rm, 0, 780, 520);
        spawnPrologueCrate(rm, 1, 1180, 560);
        ctx.setBanner("SEAPORT SALVAGE ROW", 2.2);
      }
      rm.cleared = true;
      rm.spawned = true;
    }

    function enterMarcyHouse() {
      ctx.enterRoom(1, 2, -1, 1);
      g.px = 960; g.py = 730; g.lastSafeX = 960; g.lastSafeY = 730; g.portalCd = 0.45;
      if (onSfx) onSfx("shrine");
      return true;
    }

    function exitMarcyHouse() {
      ctx.enterRoom(1, 2, -1, 0);
      g.px = 485; g.py = 365; g.lastSafeX = 485; g.lastSafeY = 365; g.portalCd = 0.45;
      if (onSfx) onSfx("scrap");
      return true;
    }

    function getPrologueInteractPrompt(rm) {
      if (!rm || !rm.isPrologue) return null;
      if (!Array.isArray(rm._vignettes) || rm._vignettes.length > 0) rm._vignettes = [];
      if (rm.archetype === "oak_home" && !g.prologueTinTaken && Math.hypot(g.px - 497, g.py - 361) < 175) {
        return { text: "[A] READ MOM'S COOKIE TIN", x: 497, y: 361, z: 24, kind: "prologueTin" };
      }
      if (rm.archetype === "oak_home" && Math.hypot(g.px - 480, g.py - 320) < 165) {
        return { text: "[A] ENTER #14 OAK ST (HOME)", x: 480, y: 320, z: 32, kind: "marcyHouseEnter" };
      }
      if (rm.archetype === "marcy_house" && Math.hypot(g.px - 960, g.py - 820) < 175) {
        return { text: "[A] STEP OUTSIDE TO OAK ST", x: 960, y: 820, z: 26, kind: "marcyHouseExit" };
      }
      if (rm.archetype === "charles_bridge" && !g.prologueArthurMet && Math.hypot(g.px - 690, g.py - 510) < 185) {
        return { text: "[A] TALK TO ARTHUR", x: 690, y: 430, z: 30, kind: "prologueArthur" };
      }
      if (rm.archetype === "tower_gate" && Math.hypot(g.px - 1230, g.py - 460) < 250) {
        return { text: "[A] ENTER STEWARD TOWER", x: 1230, y: 425, z: 48, kind: "prologueGate" };
      }
      if (rm.bostonCache && !rm.bostonCache.claimed && Math.hypot(g.px - rm.bostonCache.x, g.py - rm.bostonCache.y) < 175) {
        return { text: "[A] OPEN " + rm.bostonCache.label, x: rm.bostonCache.x, y: rm.bostonCache.y, z: 28, kind: "bostonCache" };
      }
      if (rm.bostonEvent && !rm.bostonEvent.done && Math.hypot(g.px - rm.bostonEvent.x, g.py - rm.bostonEvent.y) < 175) {
        return { text: "[A] " + rm.bostonEvent.label, x: rm.bostonEvent.x, y: rm.bostonEvent.y, z: 32, kind: "bostonEvent" };
      }
      var tkP = BOSTON_T_KIOSKS[rm.archetype];
      if (tkP && Math.hypot(g.px - tkP.x, g.py - tkP.y) < 165) {
        return { text: "[A] CHECK MBTA SUBWAY GATE", x: tkP.x, y: tkP.y, z: 32, kind: "bostonSubway" };
      }
      return null;
    }

    function triggerPrologueBark(speaker, title, text, color, dur) {
      g.activeVignetteBark = { key: "prologue-" + title, heroId: "rift-assassin", title: title, speaker: speaker, color: color || "#fde68a", text: text, x: g.px, y: g.py, timer: dur || 6.0, maxTimer: dur || 6.0 };
    }

    function claimBostonCache(rm) {
      var spec = rm && BOSTON_CACHES[rm.archetype];
      if (!spec || !rm.bostonCache || rm.bostonCache.claimed) return false;
      if (!Array.isArray(g.bostonLootClaimed)) g.bostonLootClaimed = [];
      if (g.bostonLootClaimed.indexOf(rm.archetype) >= 0) {
        rm.bostonCache.claimed = true;
        return false;
      }
      g.bostonLootClaimed.push(rm.archetype);
      rm.bostonCache.claimed = true;
      g.bostonCachesOpened = (g.bostonCachesOpened || 0) + 1;
      g.gold = (g.gold || 0) + spec.gold;
      g.totalGoldEarned = (g.totalGoldEarned || 0) + spec.gold;
      if (ctx.addFlaskCharge) ctx.addFlaskCharge(50);
      if (ctx.rollGear) {
        var dropIt = ctx.rollGear(-1, 1, spec.rarity || 0);
        if (dropIt) {
          if (ctx.spawnGroundLoot) ctx.spawnGroundLoot(dropIt, spec.x + 28, spec.y + 18);
          else if (ctx.addGearToBag) ctx.addGearToBag(dropIt);
        }
      }
      if (ctx.spawnRing) ctx.spawnRing(spec.x, spec.y, 130, "#facc15", 0.44);
      if (ctx.spawnParts) ctx.spawnParts(spec.x, spec.y, "#facc15", 16, 180);
      if (ctx.spawnText) ctx.spawnText(spec.x, spec.y - 44, "+" + spec.gold + "G  +" + spec.xp + " XP", "#fde047");
      if (ctx.gainHeroXp) ctx.gainHeroXp(spec.xp, spec.label);
      triggerPrologueBark(spec.speaker, spec.title, spec.text, spec.color, 6.2);
      if (onSfx) onSfx("levelUp");
      return true;
    }

    function triggerBostonEvent(rm) {
      var spec = rm && BOSTON_EVENTS[rm.archetype];
      if (!spec || !rm.bostonEvent || rm.bostonEvent.done) return false;
      if (!Array.isArray(g.bostonEventsDone)) g.bostonEventsDone = [];
      if (g.bostonEventsDone.indexOf(rm.archetype) >= 0) {
        rm.bostonEvent.done = true;
        return false;
      }
      g.bostonEventsDone.push(rm.archetype);
      rm.bostonEvent.done = true;
      g.bostonEventsTriggered = (g.bostonEventsTriggered || 0) + 1;
      var rw = spec.reward || {};
      var tags = [];
      if (rw.gold) {
        g.gold = (g.gold || 0) + rw.gold;
        g.totalGoldEarned = (g.totalGoldEarned || 0) + rw.gold;
        tags.push("+" + rw.gold + "G");
      }
      if (rw.hp) {
        if ((g.hp || 0) >= (g.maxHp || 100)) {
          g.bonusHp = (g.bonusHp || 0) + 6;
          if (ctx.recomputeStats) ctx.recomputeStats(true);
          tags.push("+6 MAX HP");
        } else {
          g.hp = Math.min(g.maxHp || 100, (g.hp || 0) + rw.hp);
          tags.push("+" + rw.hp + " HP");
        }
      }
      if (rw.flask && ctx.addFlaskCharge) {
        ctx.addFlaskCharge(rw.flask);
        tags.push("+FLASK");
      }
      if (rw.dmgBoost) {
        g.bonusHeroDmgPct = (g.bonusHeroDmgPct || 0) + rw.dmgBoost;
        tags.push("+" + rw.dmgBoost + "% DMG");
      }
      if (rw.speedBoost) {
        g.bonusSpd = (g.bonusSpd || 0) + rw.speedBoost;
        tags.push("+" + rw.speedBoost + " SPD");
      }
      if (rw.xp) {
        tags.push("+" + rw.xp + " XP");
        if (ctx.gainHeroXp) ctx.gainHeroXp(rw.xp, spec.label);
      }
      var col = spec.color || "#38bdf8";
      if (ctx.spawnRing) ctx.spawnRing(spec.x, spec.y, 145, col, 0.48);
      if (ctx.spawnParts) ctx.spawnParts(spec.x, spec.y, col, 18, 190);
      if (ctx.spawnText) ctx.spawnText(spec.x, spec.y - 46, tags.join("  ") || spec.label, col);
      triggerPrologueBark(spec.speaker, spec.title, spec.text, col, 6.4);
      if (onSfx) onSfx("shrine");
      return true;
    }

    function enterStewardTower() {
      if (g.progression && !g.progression.prologueDone) {
        g.progression.prologueDone = true;
        ctx.notifyProgression();
      }
      g.coachSlowMo = null;
      g.activeVignetteBark = null;
      if ((g.flaskCharges || 0) < 1) g.flaskCharges = 1;
      ctx.generateFloor(1, (g.runSeed + 101) >>> 0);
      if (!g.demoMode && (!ctx.opts || !ctx.opts.skipCutscenes) && !g.cutscenesSeen.includes(0)) {
        ctx.startCutscene(0, "playing", false);
      } else {
        ctx.setPhase("playing");
        var b0 = content.BIOMES && content.BIOMES[0];
        ctx.setBanner(b0 ? b0.fullName : "FLOOR 1: STALLED COURTYARDS", 2.4);
      }
      onSfx("shrine");
      return true;
    }

    function interactPrologue(rm) {
      if (!rm || !rm.isPrologue) return false;
      if (rm.archetype === "oak_home" && !g.prologueTinTaken && Math.hypot(g.px - 497, g.py - 361) < 175) {
        g.prologueTinTaken = true;
        if (ctx.gainHeroXp) ctx.gainHeroXp(25, "LEXI'S LETTER");
        triggerPrologueBark("LEXI'S LETTER", "18th Birthday", "\"Marcy — cross the Charles River to Steward Tower. A doctor named Miller may still be alive on Floor 10.\"", "#7dd3fc", 6.8);
        if (onSfx) onSfx("levelUp");
        return true;
      }
      if (rm.archetype === "oak_home" && Math.hypot(g.px - 480, g.py - 320) < 165) return enterMarcyHouse();
      if (rm.archetype === "marcy_house" && Math.hypot(g.px - 960, g.py - 820) < 175) return exitMarcyHouse();
      if (rm.archetype === "charles_bridge" && !g.prologueArthurMet && Math.hypot(g.px - 690, g.py - 510) < 185) {
        g.prologueArthurMet = true;
        if (ctx.gainHeroXp) ctx.gainHeroXp(35, "ARTHUR'S SEEDS");
        triggerPrologueBark("ARTHUR", "Maple Seeds", "\"Take these maple seeds to the glass roof, kid. If someone's still breathing up there, give them something alive.\"", "#fde68a", 6.8);
        if (onSfx) onSfx("levelUp");
        return true;
      }
      if (rm.archetype === "tower_gate" && Math.hypot(g.px - 1230, g.py - 460) < 250) return enterStewardTower();
      if (rm.bostonCache && !rm.bostonCache.claimed && Math.hypot(g.px - rm.bostonCache.x, g.py - rm.bostonCache.y) < 175) return claimBostonCache(rm);
      if (rm.bostonEvent && !rm.bostonEvent.done && Math.hypot(g.px - rm.bostonEvent.x, g.py - rm.bostonEvent.y) < 175) return triggerBostonEvent(rm);
      var tkI = BOSTON_T_KIOSKS[rm.archetype];
      if (tkI && Math.hypot(g.px - tkI.x, g.py - tkI.y) < 165) {
        triggerPrologueBark("MBTA NOTICE", tkI.station, "MBTA Subway Gate — Shuttered since Day 4 Curfew. Rusted scissor-gates bolt the painted stairs shut.", "#94a3b8", 5.6);
        if (onSfx) onSfx("scrap");
        return true;
      }
      return false;
    }

    function stepPrologue(rawDt, rm) {
      if (!rm || !rm.isPrologue || g.phase !== "playing") return;
      if (rm.archetype === "marcy_house" && (g.portalCd || 0) <= 0 && g.py > 855 && Math.abs(g.px - 960) < 180) {
        exitMarcyHouse();
        return;
      }
      if (rm.archetype === "oak_home" && !g.prologueTinTaken && g.px > 760) {
        g.prologueTinTaken = true;
        triggerPrologueBark(
          "MARCY",
          "Heading East",
          "Mom left this map to Steward Tower on my 18th birthday. Time to cross Oak Street and find out if anyone else survived.",
          "#bae6fd",
          5.6
        );
      }
      if (rm.archetype === "charles_bridge" && !g.prologueArthurMet && g.px > 620 && g.px < 860) {
        g.prologueArthurMet = true;
        if (ctx.gainHeroXp) ctx.gainHeroXp(35, "ARTHUR'S SEEDS");
        triggerPrologueBark(
          "ARTHUR",
          "River Bridge",
          "\"Tuck these maple seeds inside your coat, Marcy. I kept the bridge lights running — now go climb that tower.\"",
          "#fde68a",
          6.2
        );
      }
      if (rm.archetype === "charles_bridge" && !g.prologueSlowMoDone && g.enemies.length > 0) {
        var bot = g.enemies[0];
        if (bot && bot.hp > 0 && Math.hypot(g.px - bot.x, g.py - bot.y) < 330) {
          g.prologueSlowMoDone = true;
          g.coachSlowMo = {
            id: "bridge-strike",
            text: "STRIKE!",
            sub: "Strike or keep moving east",
            targetX: bot.x,
            targetY: bot.y,
            active: true,
          };
        }
      }
      if (g.coachSlowMo && g.coachSlowMo.active) {
        if (g.coachSlowMo.id === "bridge-strike" && (g.slashT > 0 || !g.enemies.length || g.px > g.coachSlowMo.targetX + 80 || (g.coachSlowMo.elapsed = (g.coachSlowMo.elapsed || 0) + rawDt) > 2.5)) {
          g.coachSlowMo = null;
        }
        if (g.coachSlowMo && g.coachSlowMo.id === "blink-first" && (g.blinkFlashT > 0 || g.blinkKills > 0)) {
          g.coachSlowMo = null;
        }
      }
      void rawDt;
      void ROOM_W;
      void ROOM_H;
      void GRID_LAYERS;
    }

    ctx.BOSTON_CACHES = BOSTON_CACHES;
    ctx.BOSTON_EVENTS = BOSTON_EVENTS;
    ctx.generatePrologueFloor = generatePrologueFloor;
    ctx.populatePrologueRoom = populatePrologueRoom;
    ctx.getPrologueInteractPrompt = getPrologueInteractPrompt;
    ctx.interactPrologue = interactPrologue;
    ctx.claimBostonCache = claimBostonCache;
    ctx.syncEventFlag = syncEventFlag;
    ctx.syncOpenedCratesFlag = syncOpenedCratesFlag;
    ctx.isPrologueCrateOpened = isPrologueCrateOpened;
    ctx.markPrologueCrateOpened = markPrologueCrateOpened;
    ctx.triggerBostonEvent = triggerBostonEvent;
    ctx.stepPrologue = stepPrologue;
    ctx.enterStewardTower = enterStewardTower;
  };
});
