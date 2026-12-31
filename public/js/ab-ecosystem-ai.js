(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  var BOUNDS = { xMin: 200, xMax: 1720, yMin: 240, yMax: 840 };

  var MOOD_COLORS = {
    STALK: "#a78bfa",
    HUNT: "#fb923c",
    STRIKE: "#f87171",
    FLEE: "#38bdf8",
    CHARGE: "#facc15",
    GRAZE: "#4ade80",
    HERD: "#34d399",
    CURIOUS: "#67e8f9",
    PATROL: "#94a3b8",
    FEARLESS: "#f472b6",
    SWARM: "#f97316",
    FLARE: "#fde047",
  };

  var SPECIES_ECOLOGY = {
    "grasshopper-mouse": { role: "fearless_hunter", hunts: ["bark-scorpion", "glb-cobra", "glb-snake", "glb-spider", "insect", "arachnid"], fears: ["glb-trex", "glb-wolf", "cat-milo"], speed: 175, sight: 460, attack: 95, flee: 240 },
    "cat-milo": { role: "ambush", hunts: ["glb-rat", "grasshopper-mouse", "sparrow-pip", "glb-frog", "glb-clownfish"], fears: ["glb-wolf", "glb-husky", "glb-trex", "glb-velociraptor"], speed: 165, sight: 420, attack: 95, flee: 260 },
    "bark-scorpion": { role: "ambush", hunts: ["glb-rat", "glb-frog", "sparrow-pip", "insect"], fears: ["grasshopper-mouse", "glb-trex", "glb-triceratops", "glb-bull"], speed: 120, sight: 360, attack: 88, flee: 250 },
    "glb-wolf": { role: "pack_hunter", hunts: ["glb-deer", "glb-alpaca", "glb-rat", "glb-frog", "cat-milo", "glb-cow", "glb-donkey", "glb-fox"], fears: ["glb-trex", "glb-triceratops"], herdsWith: ["glb-wolf", "glb-husky"], speed: 185, sight: 500, attack: 105, flee: 240 },
    "glb-fox": { role: "ambush", hunts: ["glb-rat", "glb-frog", "sparrow-pip", "grasshopper-mouse"], fears: ["glb-wolf", "glb-trex", "glb-velociraptor"], speed: 175, sight: 430, attack: 92, flee: 290 },
    "glb-husky": { role: "companion", hunts: ["glb-rat", "glb-cobra"], fears: ["glb-trex"], herdsWith: ["glb-husky", "glb-shiba", "glb-wolf"], curiousOf: ["player"], speed: 172, sight: 420, attack: 98, flee: 200 },
    "glb-shiba": { role: "companion", hunts: ["glb-rat"], fears: ["glb-trex", "glb-wolf"], herdsWith: ["glb-shiba", "glb-husky"], curiousOf: ["player"], speed: 168, sight: 410, attack: 92, flee: 250 },
    "glb-trex": { role: "apex", hunts: ["glb-triceratops", "glb-stegosaurus", "glb-apatosaurus", "glb-parasaurolophus", "glb-deer", "glb-cow", "glb-bull", "glb-horse", "glb-wolf", "glb-velociraptor", "glb-cobra", "cat-milo", "player"], fears: [], speed: 155, sight: 560, attack: 130, flee: 0 },
    "glb-velociraptor": { role: "pack_hunter", hunts: ["glb-parasaurolophus", "glb-deer", "glb-rat", "glb-frog", "glb-alpaca", "cat-milo", "grasshopper-mouse"], fears: ["glb-trex", "glb-triceratops"], herdsWith: ["glb-velociraptor"], speed: 198, sight: 520, attack: 105, flee: 240 },
    "glb-triceratops": { role: "territorial", hunts: [], fears: ["glb-trex", "glb-velociraptor"], herdsWith: ["glb-triceratops", "glb-stegosaurus", "glb-apatosaurus", "glb-parasaurolophus"], territorial: true, speed: 138, sight: 420, attack: 120, flee: 240 },
    "glb-stegosaurus": { role: "territorial", hunts: [], fears: ["glb-trex", "glb-velociraptor"], herdsWith: ["glb-stegosaurus", "glb-triceratops", "glb-apatosaurus"], territorial: true, speed: 128, sight: 400, attack: 118, flee: 230 },
    "glb-bull": { role: "territorial", hunts: [], fears: ["glb-trex"], herdsWith: ["glb-cow", "glb-bull"], territorial: true, speed: 148, sight: 380, attack: 110, flee: 220 },
    "glb-stag": { role: "territorial", hunts: [], fears: ["glb-wolf", "glb-trex", "glb-velociraptor"], herdsWith: ["glb-deer", "glb-stag"], territorial: true, speed: 170, sight: 420, attack: 104, flee: 220 },
    "glb-deer": { role: "grazer", hunts: [], fears: ["glb-wolf", "glb-fox", "glb-trex", "glb-velociraptor", "glb-cobra", "cat-milo"], herdsWith: ["glb-deer", "glb-stag", "glb-alpaca", "glb-horse"], speed: 195, sight: 440, attack: 75, flee: 340 },
    "glb-alpaca": { role: "grazer", hunts: [], fears: ["glb-wolf", "glb-trex", "glb-velociraptor"], herdsWith: ["glb-alpaca", "glb-deer", "glb-cow"], speed: 162, sight: 390, attack: 75, flee: 300 },
    "glb-cow": { role: "grazer", hunts: [], fears: ["glb-wolf", "glb-trex", "glb-velociraptor"], herdsWith: ["glb-cow", "glb-bull", "glb-donkey"], speed: 122, sight: 360, attack: 80, flee: 270 },
    "glb-horse": { role: "grazer", hunts: [], fears: ["glb-wolf", "glb-trex", "glb-velociraptor"], herdsWith: ["glb-horse", "glb-donkey", "glb-deer"], speed: 205, sight: 450, attack: 88, flee: 330 },
    "glb-donkey": { role: "grazer", hunts: [], fears: ["glb-wolf", "glb-trex"], herdsWith: ["glb-donkey", "glb-horse", "glb-cow"], speed: 145, sight: 380, attack: 88, flee: 280 },
    "glb-apatosaurus": { role: "grazer", hunts: [], fears: ["glb-trex"], herdsWith: ["glb-apatosaurus", "glb-triceratops", "glb-stegosaurus", "glb-parasaurolophus"], speed: 96, sight: 420, attack: 135, flee: 190 },
    "glb-parasaurolophus": { role: "grazer", hunts: [], fears: ["glb-trex", "glb-velociraptor"], herdsWith: ["glb-parasaurolophus", "glb-triceratops", "glb-apatosaurus"], speed: 168, sight: 440, attack: 82, flee: 330 },
    "glb-cobra": { role: "ambush", hunts: ["glb-rat", "glb-frog", "sparrow-pip", "grasshopper-mouse"], fears: ["glb-trex", "glb-triceratops", "glb-wolf", "glb-bull"], speed: 142, sight: 400, attack: 100, flee: 260 },
    "glb-snake": { role: "ambush", hunts: ["glb-rat", "glb-frog", "sparrow-pip"], fears: ["grasshopper-mouse", "glb-trex", "glb-wolf", "cat-milo"], speed: 136, sight: 380, attack: 94, flee: 270 },
    "glb-spider": { role: "ambush", hunts: ["glb-rat", "glb-frog", "sparrow-pip", "insect"], fears: ["grasshopper-mouse", "glb-trex", "glb-bull", "cat-milo"], speed: 146, sight: 390, attack: 92, flee: 250 },
    "glb-rat": { role: "small_prey", hunts: [], fears: ["cat-milo", "glb-cobra", "glb-snake", "glb-fox", "glb-wolf", "glb-spider", "glb-trex", "bark-scorpion"], herdsWith: ["glb-rat"], speed: 192, sight: 390, attack: 60, flee: 320 },
    "glb-frog": { role: "small_prey", hunts: ["insect"], fears: ["glb-cobra", "glb-snake", "cat-milo", "glb-fox", "glb-spider", "glb-wolf"], herdsWith: ["glb-frog"], speed: 170, sight: 370, attack: 60, flee: 300 },
    "sparrow-pip": { role: "small_prey", hunts: ["insect"], fears: ["cat-milo", "glb-cobra", "glb-snake", "glb-fox", "bark-scorpion", "glb-trex"], herdsWith: ["sparrow-pip"], speed: 210, sight: 440, attack: 60, flee: 340 },
    "glb-great-shark": { role: "marine_apex", hunts: ["glb-clownfish", "glb-pufferfish", "glb-blobfish", "glb-lionfish", "glb-anglerfish", "glb-manta-ray", "glb-swordfish", "glb-dolphin"], fears: ["glb-whale"], speed: 185, sight: 540, attack: 122, flee: 190 },
    "glb-shark": { role: "marine_apex", hunts: ["glb-clownfish", "glb-pufferfish", "glb-blobfish", "glb-lionfish", "glb-manta-ray"], fears: ["glb-great-shark", "glb-whale"], speed: 178, sight: 500, attack: 112, flee: 220 },
    "glb-goblin-shark": { role: "marine_apex", hunts: ["glb-clownfish", "glb-blobfish", "glb-anglerfish", "glb-piranha"], fears: ["glb-great-shark", "glb-whale"], speed: 152, sight: 460, attack: 110, flee: 220 },
    "glb-piranha": { role: "marine_pack", hunts: ["glb-clownfish", "glb-blobfish", "glb-manta-ray", "glb-dolphin", "glb-great-shark"], fears: ["glb-whale"], herdsWith: ["glb-piranha"], speed: 194, sight: 440, attack: 88, flee: 180 },
    "glb-dolphin": { role: "marine_pack", hunts: ["glb-clownfish", "glb-piranha", "glb-great-shark"], fears: [], herdsWith: ["glb-dolphin", "glb-whale"], curiousOf: ["player"], speed: 196, sight: 490, attack: 100, flee: 0 },
    "glb-whale": { role: "marine_gentle", hunts: [], fears: [], herdsWith: ["glb-whale", "glb-dolphin", "glb-manta-ray"], speed: 94, sight: 460, attack: 130, flee: 0 },
    "glb-manta-ray": { role: "marine_gentle", hunts: [], fears: ["glb-great-shark", "glb-shark"], herdsWith: ["glb-manta-ray", "glb-whale"], speed: 148, sight: 410, attack: 75, flee: 280 },
    "glb-clownfish": { role: "marine_prey", hunts: [], fears: ["glb-great-shark", "glb-shark", "glb-piranha", "glb-anglerfish", "glb-goblin-shark", "glb-swordfish", "cat-milo"], herdsWith: ["glb-clownfish"], speed: 162, sight: 360, attack: 55, flee: 280 },
    "glb-pufferfish": { role: "marine_prey", hunts: [], fears: ["glb-great-shark", "glb-shark", "glb-piranha"], territorial: true, speed: 118, sight: 320, attack: 84, flee: 200 },
    "glb-blobfish": { role: "marine_prey", hunts: [], fears: ["glb-great-shark", "glb-shark", "glb-goblin-shark", "glb-piranha"], speed: 88, sight: 300, attack: 55, flee: 220 },
    "glb-anglerfish": { role: "ambush", hunts: ["glb-clownfish", "glb-blobfish", "glb-pufferfish"], fears: ["glb-great-shark", "glb-whale"], speed: 116, sight: 360, attack: 96, flee: 230 },
    "glb-lionfish": { role: "marine_prey", hunts: ["glb-clownfish"], fears: ["glb-great-shark", "glb-shark"], territorial: true, speed: 124, sight: 340, attack: 86, flee: 210 },
    "glb-swordfish": { role: "marine_apex", hunts: ["glb-clownfish", "glb-piranha", "glb-blobfish"], fears: ["glb-great-shark", "glb-whale"], speed: 206, sight: 500, attack: 108, flee: 220 },
    "glb-knight": { role: "companion", hunts: ["glb-cobra", "glb-snake", "glb-spider", "glb-trex", "enemy-"], fears: [], curiousOf: ["player"], speed: 158, sight: 440, attack: 108, flee: 0 },
  };

  var FAMILY_DEFAULTS = {
    quadruped: { role: "grazer", hunts: [], fears: ["glb-trex", "glb-wolf"], speed: 156, sight: 400, attack: 85, flee: 280 },
    serpentine: { role: "ambush", hunts: ["glb-rat", "glb-frog", "sparrow-pip"], fears: ["grasshopper-mouse", "glb-trex"], speed: 138, sight: 390, attack: 95, flee: 260 },
    arachnid: { role: "ambush", hunts: ["insect", "glb-rat", "glb-frog"], fears: ["grasshopper-mouse", "glb-trex"], speed: 136, sight: 370, attack: 90, flee: 250 },
    insect: { role: "small_prey", hunts: [], fears: ["grasshopper-mouse", "glb-frog", "sparrow-pip", "cat-milo"], speed: 162, sight: 350, attack: 60, flee: 270 },
    aquatic: { role: "marine_prey", hunts: [], fears: ["glb-great-shark", "glb-shark"], speed: 140, sight: 370, attack: 70, flee: 260 },
    avian: { role: "companion", hunts: ["insect"], fears: ["glb-trex"], speed: 185, sight: 440, attack: 88, flee: 240 },
    hopper: { role: "small_prey", hunts: ["insect"], fears: ["glb-cobra", "glb-snake", "cat-milo", "glb-fox"], speed: 168, sight: 380, attack: 62, flee: 290 },
    mech: { role: "mech_guard", hunts: ["glb-trex", "glb-great-shark", "glb-cobra"], fears: [], curiousOf: ["player"], speed: 148, sight: 460, attack: 112, flee: 0 },
    biped: { role: "companion", hunts: ["enemy-"], fears: ["glb-trex"], curiousOf: ["player"], speed: 158, sight: 420, attack: 96, flee: 220 },
  };

  var ECOSYSTEM_PRESETS = [
    { id: "woodland", label: "WOODLAND", biomeId: "new-england-autumn", packs: ["glb-wolf", "glb-deer", "glb-fox", "glb-rat", "glb-cobra", "glb-frog"] },
    { id: "dino", label: "DINO", biomeId: "desert-ruins", packs: ["glb-trex", "glb-triceratops", "glb-velociraptor", "glb-apatosaurus", "glb-stegosaurus"] },
    { id: "desert", label: "DESERT", biomeId: "desert-ruins", packs: ["grasshopper-mouse", "bark-scorpion", "glb-cobra", "sparrow-pip", "cat-milo"] },
    { id: "ocean", label: "OCEAN", biomeId: "coastal-reef", packs: ["glb-great-shark", "glb-dolphin", "glb-whale", "glb-clownfish", "glb-piranha", "glb-manta-ray"] },
  ];

  function getEcology(packId, family) {
    var id = String(packId || "");
    var sp = SPECIES_ECOLOGY[id];
    if (sp) return Object.assign({ id: id, family: family || "biped", hunts: [], fears: [], herdsWith: [], curiousOf: [] }, sp);
    if (/^hero-/.test(id)) return { id: id, family: "biped", role: "companion", hunts: ["enemy-"], fears: [], herdsWith: ["player"], curiousOf: ["player"], speed: 165, sight: 450, attack: 105, flee: 0 };
    if (/^enemy-/.test(id) || /^glb-.*(mech|drone|walker)/.test(id)) return { id: id, family: family || "mech", role: "mech_guard", hunts: ["glb-trex", "glb-wolf", "glb-velociraptor"], fears: [], herdsWith: [], curiousOf: ["player"], speed: 152, sight: 460, attack: 112, flee: 0 };
    var def = FAMILY_DEFAULTS[String(family || "biped").toLowerCase()] || FAMILY_DEFAULTS.biped;
    return Object.assign({ id: id, family: family || "biped", hunts: [], fears: [], herdsWith: [], curiousOf: [] }, def);
  }

  function listMatches(list, targetId, targetFam) {
    if (!Array.isArray(list) || !list.length) return false;
    for (var i = 0; i < list.length; i += 1) {
      var rule = list[i];
      if (rule === targetId || rule === targetFam) return true;
      if (rule && rule.charAt(rule.length - 1) === "-" && String(targetId || "").indexOf(rule) === 0) return true;
    }
    return false;
  }

  function shortName(label, id) {
    var s = String(label || id || "").replace(/\s*\(GLB[^)]*\)/i, "").replace(/^CC0\s+/i, "");
    var parts = s.trim().split(/\s+/);
    var out = parts.length > 2 ? parts[parts.length - 1] : s;
    return out.toUpperCase().slice(0, 12);
  }

  function createAbEcosystemAi() {
    var clashSparks = [];

    function emitSpark(x, y, col) {
      if (clashSparks.length > 20) clashSparks.shift();
      clashSparks.push({ x: x, y: y, t: 0, dur: 0.34, color: col || "#fef08a" });
    }

    function stepEcosystem(dt, g, playerHeroInfo) {
      if (!g || !Array.isArray(g.enemies)) return;
      var i, j, e, o;
      for (i = clashSparks.length - 1; i >= 0; i -= 1) {
        clashSparks[i].t += dt;
        if (clashSparks[i].t >= clashSparks[i].dur) clashSparks.splice(i, 1);
      }

      var actors = [];
      for (i = 0; i < g.enemies.length; i += 1) {
        e = g.enemies[i];
        if (!e || !e._sbPack || !e._sbPack.id) continue;
        actors.push({ ent: e, id: e._sbPack.id, fam: e._sbPack.family, eco: getEcology(e._sbPack.id, e._sbPack.family) });
      }
      if (!actors.length) return;

      var playerId = (playerHeroInfo && playerHeroInfo.id) || "player";
      var playerFam = (playerHeroInfo && playerHeroInfo.family) || "biped";

      for (i = 0; i < actors.length; i += 1) {
        var A = actors[i];
        e = A.ent;
        var eco = A.eco;
        if (typeof e._ecoCd !== "number") e._ecoCd = 0;
        if (typeof e._ecoWanderT !== "number") e._ecoWanderT = 0;
        if (typeof e._ecoMood !== "string") e._ecoMood = "PATROL";
        if (typeof e.z !== "number") e.z = 0;
        if (typeof e.vz !== "number") e.vz = 0;
        e._ecoCd = Math.max(0, e._ecoCd - dt);
        e._ecoWanderT = Math.max(0, e._ecoWanderT - dt);
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

        if (e.z > 0 || e.vz > 0) {
          e.vz -= 1250 * dt;
          e.z += e.vz * dt;
          if (e.z <= 0) { e.z = 0; e.vz = 0; }
        }
        if (e.kbX || e.kbY) {
          e.x += (e.kbX || 0) * dt;
          e.y += (e.kbY || 0) * dt;
          e.kbX = (e.kbX || 0) * 0.84;
          e.kbY = (e.kbY || 0) * 0.84;
        }
        if (e.stunT > 0) {
          e.stunT = Math.max(0, e.stunT - dt);
          e._ecoAnimState = "hurt";
          e.x = Math.max(BOUNDS.xMin, Math.min(BOUNDS.xMax, e.x));
          e.y = Math.max(BOUNDS.yMin, Math.min(BOUNDS.yMax, e.y));
          continue;
        }

        var threat = null, threatD = Infinity;
        var prey = null, preyD = Infinity;
        var herdX = 0, herdY = 0, herdCnt = 0;
        var sepX = 0, sepY = 0;

        for (j = 0; j < actors.length; j += 1) {
          if (i === j) continue;
          var B = actors[j];
          o = B.ent;
          var dx = o.x - e.x;
          var dy = o.y - e.y;
          var d = Math.hypot(dx, dy) || 0.01;
          var sepR = listMatches(eco.hunts, B.id, B.fam) ? 105 : 175;
          if (d < sepR) {
            var push = (sepR - d) / sepR;
            sepX -= (dx / d) * push * 235;
            sepY -= (dy / d) * push * 235;
          }
          if (d <= eco.sight) {
            if (listMatches(eco.fears, B.id, B.fam) && d < threatD) { threatD = d; threat = { x: o.x, y: o.y, ent: o, id: B.id, d: d }; }
            if (listMatches(eco.hunts, B.id, B.fam) && d < preyD) { preyD = d; prey = { x: o.x, y: o.y, ent: o, id: B.id, d: d }; }
            if (listMatches(eco.herdsWith, B.id, B.fam)) { herdX += o.x; herdY += o.y; herdCnt += 1; }
          }
        }

        // Also interact with the player using player's species ecology
        var pdx = g.px - e.x;
        var pdy = g.py - e.y;
        var pd = Math.hypot(pdx, pdy) || 0.01;
        if (pd < 125) {
          sepX -= (pdx / pd) * ((125 - pd) / 125) * 160;
          sepY -= (pdy / pd) * ((125 - pd) / 125) * 160;
        }
        if (pd <= eco.sight) {
          if (listMatches(eco.fears, playerId, playerFam) && pd < threatD) { threatD = pd; threat = { x: g.px, y: g.py, ent: null, id: playerId, d: pd }; }
          if (listMatches(eco.hunts, playerId, playerFam) && pd < preyD) { preyD = pd; prey = { x: g.px, y: g.py, ent: null, id: playerId, d: pd }; }
        }

        var tvx = 0, tvy = 0;
        var mood = "PATROL";
        var anim = "walk";

        if (threat && eco.flee > 0 && threatD < eco.flee) {
          if (eco.territorial && threatD < eco.attack * 1.45) {
            mood = eco.id === "glb-pufferfish" ? "FLARE" : "CHARGE";
            anim = "attack";
            var cdx = threat.x - e.x, cdy = threat.y - e.y;
            var cd = Math.hypot(cdx, cdy) || 1;
            tvx = (cdx / cd) * eco.speed * 1.25;
            tvy = (cdy / cd) * eco.speed * 1.25;
            if (threat.ent && cd < eco.attack && e._ecoCd <= 0) {
              e._ecoCd = 1.25;
              threat.ent.hitFlash = 0.24;
              threat.ent.stunT = 0.26;
              threat.ent.kbX = (cdx / cd) * 260;
              threat.ent.kbY = (cdy / cd) * 120;
              emitSpark((e.x + threat.x) * 0.5, (e.y + threat.y) * 0.5, MOOD_COLORS[mood]);
            }
          } else {
            mood = "FLEE";
            anim = "run";
            var fdx = e.x - threat.x, fdy = e.y - threat.y;
            var fd = Math.hypot(fdx, fdy) || 1;
            tvx = (fdx / fd) * eco.speed * 1.38;
            tvy = (fdy / fd) * eco.speed * 1.38;
            if (e.z <= 0 && e._ecoCd <= 0 && eco.family === "hopper" && threatD < 180) {
              e.vz = 380; e._ecoCd = 1.4; anim = "jump";
            }
          }
        } else if (prey) {
          var adx = prey.x - e.x, ady = prey.y - e.y;
          var ad = Math.hypot(adx, ady) || 1;
          var ux = adx / ad, uy = ady / ad;
          if (ad <= eco.attack) {
            mood = "STRIKE";
            anim = "attack";
            tvx = ux * eco.speed * 0.55;
            tvy = uy * eco.speed * 0.55;
            if (e._ecoCd <= 0) {
              e._ecoCd = eco.role === "fearless_hunter" ? 0.95 : 1.35;
              if (prey.ent) {
                prey.ent.hitFlash = 0.26;
                prey.ent.stunT = 0.24;
                prey.ent.kbX = ux * 230;
                prey.ent.kbY = uy * 110;
              }
              emitSpark((e.x + prey.x) * 0.5, (e.y + prey.y) * 0.5, eco.role === "fearless_hunter" ? MOOD_COLORS.FEARLESS : MOOD_COLORS.STRIKE);
            }
          } else {
            mood = eco.role === "fearless_hunter" ? "FEARLESS" : (eco.role === "marine_pack" ? "SWARM" : (eco.role === "ambush" && ad > 190 ? "STALK" : "HUNT"));
            var mult = mood === "STALK" ? 0.62 : (eco.role === "pack_hunter" ? 1.18 : 1.08);
            anim = mood === "STALK" ? "walk" : "run";
            var flank = (eco.role === "pack_hunter" || eco.role === "marine_pack") ? ((i % 2 === 0 ? 1 : -1) * 0.32) : 0;
            tvx = (ux - uy * flank) * eco.speed * mult;
            tvy = (uy + ux * flank) * eco.speed * mult;
          }
        } else if (herdCnt > 0 && (Math.hypot((herdX / herdCnt) - e.x, (herdY / herdCnt) - e.y) > 125)) {
          mood = "HERD";
          anim = "walk";
          var hx = (herdX / herdCnt) - e.x, hy = (herdY / herdCnt) - e.y;
          var hd = Math.hypot(hx, hy) || 1;
          tvx = (hx / hd) * eco.speed * 0.72;
          tvy = (hy / hd) * eco.speed * 0.72;
        } else if (listMatches(eco.curiousOf, "player", "biped") && pd > 165 && pd < 480) {
          mood = "CURIOUS";
          anim = "walk";
          tvx = (pdx / pd) * eco.speed * 0.78;
          tvy = (pdy / pd) * eco.speed * 0.78;
        } else {
          if (e._ecoWanderT <= 0) {
            e._ecoWanderT = 1.6 + Math.random() * 2.6;
            if ((eco.role === "grazer" || eco.role === "territorial") && Math.random() < 0.48) {
              e._ecoWx = 0; e._ecoWy = 0; e._ecoRest = true;
            } else {
              var ang = Math.random() * Math.PI * 2;
              e._ecoWx = Math.cos(ang) * eco.speed * 0.52;
              e._ecoWy = Math.sin(ang) * eco.speed * 0.42;
              e._ecoRest = false;
            }
          }
          tvx = e._ecoWx || 0;
          tvy = e._ecoWy || 0;
          if (e._ecoRest) {
            mood = (eco.role === "grazer" || eco.role === "territorial") ? "GRAZE" : "PATROL";
            anim = mood === "GRAZE" ? "eat" : "idle";
          } else {
            mood = "PATROL";
            anim = "walk";
          }
        }

        // Smooth velocity + separation + arena wall bounce
        e.vx = (e.vx || 0) * 0.76 + (tvx + sepX) * 0.24;
        e.vy = (e.vy || 0) * 0.76 + (tvy + sepY) * 0.24;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.x < BOUNDS.xMin) { e.x = BOUNDS.xMin; e.vx = Math.abs(e.vx) * 0.7; }
        if (e.x > BOUNDS.xMax) { e.x = BOUNDS.xMax; e.vx = -Math.abs(e.vx) * 0.7; }
        if (e.y < BOUNDS.yMin) { e.y = BOUNDS.yMin; e.vy = Math.abs(e.vy) * 0.7; }
        if (e.y > BOUNDS.yMax) { e.y = BOUNDS.yMax; e.vy = -Math.abs(e.vy) * 0.7; }
        if (Math.hypot(e.vx, e.vy) > 10) e.facingAng = Math.atan2(e.vy, e.vx);

        e._ecoMood = mood;
        e._ecoMoodCol = MOOD_COLORS[mood] || "#94a3b8";
        e._ecoAnimState = e.z > 6 ? "jump" : anim;
      }
    }

    function drawNpcBadges(ctx, rc, enemies) {
      if (!ctx || !rc) return;
      var i, sp, e;
      for (i = 0; i < clashSparks.length; i += 1) {
        sp = clashSparks[i];
        var u = sp.t / Math.max(0.01, sp.dur);
        var sx = rc.WX(sp.x), sy = rc.WY(sp.y) - 18 * rc.sc;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - u);
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = Math.max(2, 3.5 * rc.sc);
        ctx.beginPath();
        ctx.arc(sx, sy, (8 + u * 38) * rc.sc, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (!Array.isArray(enemies)) return;
      ctx.save();
      ctx.font = "800 " + Math.max(9, Math.round(10 * rc.sc)) + "px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      var placed = [];
      for (i = 0; i < enemies.length; i += 1) {
        e = enemies[i];
        if (!e || !e._sbPack || !e._ecoMood) continue;
        var label = shortName(e._sbPack.label, e._sbPack.id) + " · " + e._ecoMood;
        var bx = rc.WX(e.x);
        var by = rc.WY(e.y) - (92 + (e.z || 0)) * rc.sc;
        var tw = ctx.measureText(label).width + 10;
        var th = Math.max(15, Math.round(16 * rc.sc));
        for (var bump = 0; bump < 4; bump += 1) {
          var hit = false;
          for (var pk = 0; pk < placed.length; pk += 1) {
            var p = placed[pk];
            if (Math.abs(bx - p.x) < (tw + p.w) * 0.52 && Math.abs(by - p.y) < th + 4) {
              hit = true;
              break;
            }
          }
          if (!hit) break;
          by -= (th + 5);
        }
        placed.push({ x: bx, y: by, w: tw, h: th });
        ctx.fillStyle = "rgba(6, 10, 20, 0.80)";
        ctx.fillRect(bx - tw * 0.5, by - th * 0.5, tw, th);
        ctx.strokeStyle = e._ecoMoodCol || "#94a3b8";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(bx - tw * 0.5, by - th * 0.5, tw, th);
        ctx.fillStyle = e._ecoMoodCol || "#e2e8f0";
        ctx.fillText(label, bx, by + 0.5);
      }
      ctx.restore();
    }

    return {
      stepEcosystem: stepEcosystem,
      drawNpcBadges: drawNpcBadges,
      getEcology: getEcology,
      ECOSYSTEM_PRESETS: ECOSYSTEM_PRESETS,
    };
  }

  root.BlinkClient.EcosystemAi = {
    BOUNDS: BOUNDS,
    MOOD_COLORS: MOOD_COLORS,
    ECOSYSTEM_PRESETS: ECOSYSTEM_PRESETS,
    getEcology: getEcology,
    createAbEcosystemAi: createAbEcosystemAi,
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
