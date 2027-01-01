(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.prologueFloor = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Floor 0 — Streets of Boston Open-World Prologue
  // Connects 4 wide curb-to-curb outdoor Boston zones before Steward Tower (Floor 1):
  //   (1,2) Oak Street Home       -> Lexi's Blue Butter-Cookie Tin & letter
  //   (2,2) Oak Street Avenue     -> 2 Salvage Crates + 1 slow Sweeper Drone (combo practice)
  //   (3,2) Charles River Bridge  -> Old Arthur NPC (maple seeds!) + 1 Staggered Patrol Drone (slow-mo beat)
  //   (4,2) Steward Tower Gate    -> Iron Front Gate -> enters Floor 1 (Stalled Courtyards)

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
      g.coachSlowMo = null;
      if (ctx.initBgMotes) ctx.initBgMotes();

      var defs = [
        { x: 1, y: 2, arch: "oak_home", type: ROOM_START, label: "OAK STREET HOME" },
        { x: 2, y: 2, arch: "oak_avenue", type: ROOM_COMBAT, label: "OAK STREET AVENUE" },
        { x: 3, y: 2, arch: "charles_bridge", type: ROOM_COMBAT, label: "CHARLES RIVER FOOTBRIDGE" },
        { x: 4, y: 2, arch: "tower_gate", type: ROOM_START, label: "STEWARD TOWER GATE" },
      ];
      if (g.exploreBoston) {
        var west = 1 + ((seed >>> 0) % 2);
        var east = 5 + (((seed >>> 1) >>> 0) % 2);
        defs.push(
          { x: west, y: 1, arch: "beacon_hill", type: ROOM_START, label: "BEACON HILL" },
          { x: west + 1, y: 1, arch: "state_house", type: ROOM_START, label: "MASSACHUSETTS STATE HOUSE" },
          { x: 5, y: 2, arch: "back_bay", type: ROOM_COMBAT, label: "BACK BAY BOULEVARD" },
          { x: 6, y: 2, arch: "boston_common", type: ROOM_START, label: "BOSTON COMMON" },
          { x: 7, y: 2, arch: "harborwalk", type: ROOM_START, label: "BOSTON HARBORWALK" },
          { x: east, y: 3, arch: "south_station", type: ROOM_COMBAT, label: "SOUTH STATION CONCOURSE" },
          { x: east + 1, y: 3, arch: "seaport_market", type: ROOM_START, label: "SEAPORT SALVAGE ROW" }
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
        rm.cleared = true; // Never lock players inside prologue streets — run straight east!
        rm.spawned = true;
        rm.visited = (i === 0);
        rm.plats = []; rm.ramps = []; rm.gaps = []; rm.pads = []; rm.skyAnchors = [];
        rm.pillars = [];
      }
      for (var j = 0; j < defs.length; j += 1) {
        var dr = defs[j], cur = g.rooms3d[0][dr.y][dr.x];
        var mask = 0;
        if (dr.y > 0 && g.rooms3d[0][dr.y - 1][dr.x].exists) mask |= 1;
        if (dr.x < 8 && g.rooms3d[0][dr.y][dr.x + 1].exists) mask |= 2;
        if (dr.y < 8 && g.rooms3d[0][dr.y + 1][dr.x].exists) mask |= 4;
        if (dr.x > 0 && g.rooms3d[0][dr.y][dr.x - 1].exists) mask |= 8;
        cur.doors = mask;
      }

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

    function populatePrologueRoom(rm) {
      if (!rm || !rm.isPrologue) return;
      g.enemies = [];
      g.crates = [];
      g.coachSlowMo = null;
      if (rm.streetState) {
        g.enemies = rm.streetState.enemies;
        g.crates = rm.streetState.crates;
        delete rm.streetState;
        ctx.setBanner(rm.prologueLabel, 1.6);
        return;
      }
      if (rm.archetype === "state_house" || rm.archetype === "beacon_hill") {
        ctx.setBanner(rm.prologueLabel, 2.2);
        if (!g.prologueDiscovery && rm.archetype === "state_house") {
          g.prologueDiscovery = true;
          triggerPrologueBark("MARCY", "Under the gold dome", "Someone planted a maple in the State House steps. Fresh soil. I’m not the only one looking for survivors.", "#fde68a", 6);
        }
      } else if (rm.archetype === "oak_home") {
        g.px = clamp(g.px || 520, 220, 1700);
        g.py = clamp(g.py || 560, 280, 790);
        ctx.setBanner("OAK STREET — HOME", 2.2);
      } else if (rm.archetype === "oak_avenue") {
        ctx.spawnCrate(820, 500, CRATE_GOLD, false);
        ctx.spawnCrate(860, 620, CRATE_GOLD, false);
        var e1 = ctx.spawnEnemy(0, 1280, 540);
        if (e1) { e1.maxHp = 28; e1.hp = 28; e1.dmg = 4; e1.speed = 92; e1.prologueBot = "combo"; }
        ctx.setBanner("OAK STREET AVENUE", 2.2);
      } else if (rm.archetype === "charles_bridge") {
        var e2 = ctx.spawnEnemy(0, 1340, 540);
        if (e2) { e2.maxHp = 34; e2.hp = 34; e2.dmg = 4; e2.speed = 82; e2.exposedT = 99; e2.prologueBot = "bridge"; }
        ctx.setBanner("CHARLES RIVER FOOTBRIDGE", 2.4);
      } else if (rm.archetype === "tower_gate") {
        ctx.setBanner("STEWARD TOWER — FRONT GATE", 2.4);
      } else if (rm.archetype === "back_bay") {
        ctx.spawnCrate(740, 510, CRATE_GOLD, false);
        ctx.spawnCrate(1180, 610, CRATE_GOLD, false);
        var e3 = ctx.spawnEnemy(0, 1340, 540);
        if (e3) { e3.maxHp = 30; e3.hp = 30; e3.dmg = 4; e3.speed = 90; }
        ctx.setBanner("BACK BAY BOULEVARD", 2.2);
      } else if (rm.archetype === "boston_common") {
        ctx.spawnCrate(820, 480, CRATE_GOLD, false);
        ctx.spawnCrate(1140, 590, CRATE_GOLD, false);
        ctx.setBanner("BOSTON COMMON", 2.2);
        if (!g.prologueCommonSeen) {
          g.prologueCommonSeen = true;
          triggerPrologueBark("MARCY", "The quiet park", "Wild grass over the brick paths. Not a single siren—just wind through the oaks.", "#86efac", 5.8);
        }
      } else if (rm.archetype === "harborwalk") {
        ctx.spawnCrate(760, 520, CRATE_GOLD, false);
        ctx.spawnCrate(1060, 580, CRATE_GOLD, false);
        ctx.setBanner("BOSTON HARBORWALK", 2.2);
        if (!g.prologueHarborSeen) {
          g.prologueHarborSeen = true;
          triggerPrologueBark("MARCY", "East to the sea", "Dark ferries rocking on dead moorings. If we're going to find anyone, it's up that tower.", "#7dd3fc", 6.0);
        }
      } else if (rm.archetype === "south_station") {
        ctx.spawnCrate(820, 520, CRATE_GOLD, false);
        var e4 = ctx.spawnEnemy(0, 1260, 540);
        if (e4) { e4.maxHp = 32; e4.hp = 32; e4.dmg = 4; e4.speed = 88; }
        ctx.setBanner("SOUTH STATION CONCOURSE", 2.2);
        if (!g.prologueStationSeen) {
          g.prologueStationSeen = true;
          triggerPrologueBark("MARCY", "Frozen departures", "Every track board stopped on the same autumn evening. Somebody left the emergency lamps running.", "#fde68a", 6.0);
        }
      } else if (rm.archetype === "seaport_market") {
        ctx.spawnCrate(780, 520, CRATE_GOLD, false);
        ctx.spawnCrate(1180, 560, CRATE_GOLD, false);
        ctx.setBanner("SEAPORT SALVAGE ROW", 2.2);
      }
      rm.cleared = true;
      rm.spawned = true;
    }

    function getPrologueInteractPrompt(rm) {
      if (!rm || !rm.isPrologue) return null;
      if (rm.archetype === "oak_home" && !g.prologueTinTaken && Math.hypot(g.px - 497, g.py - 361) < 175) {
        return { text: "[A] READ MOM'S COOKIE TIN", x: 497, y: 361, z: 24, kind: "prologueTin" };
      }
      if (rm.archetype === "charles_bridge" && !g.prologueArthurMet && Math.hypot(g.px - 690, g.py - 510) < 185) {
        return { text: "[A] TALK TO ARTHUR", x: 690, y: 430, z: 30, kind: "prologueArthur" };
      }
      if (rm.archetype === "tower_gate" && Math.hypot(g.px - 1230, g.py - 460) < 250) {
        return { text: "[A] ENTER STEWARD TOWER", x: 1230, y: 425, z: 48, kind: "prologueGate" };
      }
      return null;
    }

    function triggerPrologueBark(speaker, title, text, color, dur) {
      g.activeVignetteBark = {
        key: "prologue-" + title,
        heroId: "rift-assassin",
        title: title,
        speaker: speaker,
        color: color || "#fde68a",
        text: text,
        x: g.px,
        y: g.py,
        timer: dur || 6.0,
        maxTimer: dur || 6.0,
      };
    }

    function enterStewardTower() {
      if (g.progression && !g.progression.prologueDone) {
        g.progression.prologueDone = true;
        ctx.notifyProgression();
      }
      g.coachSlowMo = null;
      g.activeVignetteBark = null;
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
        triggerPrologueBark(
          "LEXI'S LETTER",
          "18th Birthday",
          "\"Marcy — cross the Charles River to Steward Tower. A doctor named Miller may still be alive on Floor 10.\"",
          "#7dd3fc",
          6.8
        );
        if (onSfx) onSfx("levelUp");
        return true;
      }
      if (rm.archetype === "charles_bridge" && !g.prologueArthurMet && Math.hypot(g.px - 690, g.py - 510) < 185) {
        g.prologueArthurMet = true;
        triggerPrologueBark(
          "ARTHUR",
          "Maple Seeds",
          "\"Take these maple seeds to the glass roof, kid. If someone's still breathing up there, give them something alive.\"",
          "#fde68a",
          6.8
        );
        if (onSfx) onSfx("levelUp");
        return true;
      }
      if (rm.archetype === "tower_gate" && Math.hypot(g.px - 1230, g.py - 460) < 250) {
        return enterStewardTower();
      }
      return false;
    }

    function stepPrologue(rawDt, rm) {
      if (!rm || !rm.isPrologue || g.phase !== "playing") return;
      // Gentle automatic triggers so players walking naturally never miss key story beats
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
        triggerPrologueBark(
          "ARTHUR",
          "River Bridge",
          "\"Tuck these maple seeds inside your coat, Marcy. I kept the bridge lights running — now go climb that tower.\"",
          "#fde68a",
          6.2
        );
      }
      // Intentional Slow-Mo Spotlight Beat on Charles River patrol drone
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

    ctx.generatePrologueFloor = generatePrologueFloor;
    ctx.populatePrologueRoom = populatePrologueRoom;
    ctx.getPrologueInteractPrompt = getPrologueInteractPrompt;
    ctx.interactPrologue = interactPrologue;
    ctx.stepPrologue = stepPrologue;
    ctx.enterStewardTower = enterStewardTower;
  };
});
