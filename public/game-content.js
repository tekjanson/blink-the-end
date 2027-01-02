(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ArenaForgeContent = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const GAME_VERSION = "3.0.84";
  const ROOM_W = 2040;
  const ROOM_H = 1140;
  const VIEW_W = 1360;
  const VIEW_H = 760;
  const DOOR_W = 188;
  const WALL_T = 48;
  const WALL_DEPTH = 56;
  const GRID_SZ = 9;
  const GRID_LAYERS = 4;
  const DOOR_UP = 16;
  const DOOR_DOWN = 32;
  const LAYER_NAMES = ["L1 GROUND", "L2 OVERPASS", "L3 UPPER", "L4 SPIRE"];
  const ZONE_NAMES = ["OUTER", "INNER", "APEX"];
  const MAX_FLOORS = 10;
  const FIXED_DT = 1 / 60;

  const BAG_SIZE = 8;
  const MAX_SHOPS = 4;
  const MAX_BG_MOTES = 16;
  const MAX_GHOSTS = 8;
  const MAX_CRATES = 14;
  const MAX_GAPS = 2;
  const MAX_CORES = 4;

  const CRATE_GOLD = 0;
  const CRATE_TNT = 1;

  const PROTO_NONE = 0;
  const PROTO_SNARES = 1;
  const PROTO_AEGIS = 2;
  const PROTO_SEISMIC = 3;

  const ROOM_EMPTY = 0;
  const ROOM_START = 1;
  const ROOM_COMBAT = 2;
  const ROOM_TREASURE = 3;
  const ROOM_SHOP = 4;
  const ROOM_FORGE = 5;
  const ROOM_SHRINE = 6;
  const ROOM_BOSS = 7;
  const ROOM_HEAL = 8;

  const FLOOR_STORY_CUTSCENES = {
    1: 0,
    2: 5,
    3: 6,
    4: 1,
    5: 7,
    6: 8,
    7: 2,
    8: 9,
    9: 10,
  };

  // Canonical chronological story playback order (Ch 1 -> Ch 10 -> Epilogue)
  // Keeps existing CUTSCENES[].id (0..10) intact for save compatibility.
  const STORY_CUTSCENE_ORDER = [0, 5, 6, 1, 7, 8, 2, 9, 10, 3, 4];

  const OBJ_NONE = 0;
  const OBJ_KOTH = 1;
  const OBJ_BEACONS = 2;
  const OBJ_VIP = 3;
  const OBJ_SURVIVE = 4;
  const OBJ_NAMES = ["CLEAR", "KING OF THE HILL", "RELAY BEACONS", "HVT CAPTAIN", "VAULT BREACH"];

  const SLOT_SIDEARM = 0;
  const SLOT_ARMOR = 1;
  const SLOT_BOOTS = 2;
  const SLOT_CHARM = 3;
  const GEAR_SLOTS = 4;

  const RAR_COMMON = 0;
  const RAR_RARE = 1;
  const RAR_EPIC = 2;
  const RAR_MYTHIC = 3;

  const HERO_UNLOCK_DEFAULTS = ["rift-assassin"];
  const HEROES = [
    {
      id: "rift-assassin", name: "Drift Runner (Marcy)", hp: 90, speed: 352, armor: 0, startGun: 0, spriteKey: "hero-glass-phantom", color: "#38bdf8",
      unlockMeta: { starter: true, storyFloor: 1, cutsceneId: 0, hint: "Starter Protagonist" },
      traitName: "Backstab Flow", traitIcon: "dagger", traitDesc: "+15% Execute dmg from behind & starts rooms with FLOW x1",
      hudBladeLabel: "TWIN BLADE",
      kitSummary: "MOVE: Air-Vault Double Jump  •  ATK: Twin-Blade X-Combo",
      moveKit: { style: "acrobat", accelK: 38, decelK: 28, jumpMult: 1.03, gravMult: 0.94, maxAirJumps: 1, airJumpPower: 495, stompRadius: 0, hoverZ: 0, trailColor: "#38bdf8" },
      attackKit: { style: "twin-crescent", cd: 0.30, dur: 0.17, range: 142, closeR: 64, coneDot: -0.08, dmgMult: 1.02, finisherMult: 1.28, kb: 400, lunge: 112, poise: false, pierceBeam: false, chainCount: 1, chainRange: 138 },
      animKit: { style: "acrobat", strideFreq: 1.55, hopAmp: 5.5, idleFreq: 4.2, idleAmp: 2.0, maxLean: 18, bankMult: 1.0, hoverBase: 0, stepDustColor: "#bae6fd", stepDustInterval: 0.22 },
    },
    {
      id: "bonk-knight", name: "Hull Breacher (Arthur)", hp: 100, speed: 326, armor: 1, startGun: 1, spriteKey: "hero-bonk-knight", color: "#f97316",
      unlockMeta: { starter: false, storyFloor: 5, cutsceneId: 7, hint: "Reach Floor 5 (Meet Arthur in Ch. 5) or Beat the Game" },
      traitName: "Juggernaut", traitIcon: "shield", traitDesc: "+25% Armor from gear & Wall-Slams grant +8 Shield",
      hudBladeLabel: "PIPE WRENCH",
      kitSummary: "MOVE: Seismic Jump-Slam  •  ATK: Heavy Pipe-Wrench Cleave & Earthbreaker",
      moveKit: { style: "juggernaut", accelK: 19, decelK: 24, jumpMult: 0.92, gravMult: 1.24, maxAirJumps: 0, airJumpPower: 0, stompRadius: 128, hoverZ: 0, trailColor: "#f97316" },
      attackKit: { style: "seismic-cleave", cd: 0.42, dur: 0.24, range: 148, closeR: 68, coneDot: -0.25, dmgMult: 1.42, finisherMult: 1.32, kb: 560, lunge: 80, poise: true, pierceBeam: false, chainCount: 0 },
      animKit: { style: "juggernaut", strideFreq: 0.92, hopAmp: 2.8, idleFreq: 2.0, idleAmp: 1.6, maxLean: 8, bankMult: 0.55, hoverBase: 0, stepDustColor: "#fdba74", stepDustInterval: 0.30 },
    },
    {
      id: "auto-striker", name: "Fault Tracer (Lexi)", hp: 76, speed: 322, armor: 0, startGun: 2, spriteKey: "hero-auto-striker", color: "#a855f7",
      unlockMeta: { starter: false, storyFloor: 2, cutsceneId: 5, hint: "Beat Floor 1 Boss (Meet Lexi in Ch. 2) or Beat the Game" },
      traitName: "Lock-On", traitIcon: "bolt", traitDesc: "Every 3rd hit Exposes target & +10% speed while attacking",
      hudBladeLabel: "VOLT WRENCH",
      kitSummary: "MOVE: Cyber-Skate Drift  •  ATK: Piercing Volt-Wrench Arc",
      moveKit: { style: "skater", accelK: 34, decelK: 14, jumpMult: 1.08, gravMult: 0.98, maxAirJumps: 0, airJumpPower: 0, stompRadius: 0, hoverZ: 0, trailColor: "#a855f7" },
      attackKit: { style: "volt-lance", cd: 0.31, dur: 0.16, range: 156, closeR: 46, coneDot: 0.72, beamHalfW: 24, dmgMult: 1.22, finisherMult: 1.26, kb: 200, lunge: 130, recoilBack: 55, poise: false, pierceBeam: true, chainCount: 0 },
      animKit: { style: "skater", strideFreq: 1.30, hopAmp: 1.1, idleFreq: 5.4, idleAmp: 1.4, maxLean: 20, bankMult: 1.45, hoverBase: 0, stepDustColor: "#d8b4fe", stepDustInterval: 0.15 },
    },
    {
      id: "data-breaker", name: "Arc Weaver (Dr. Miller)", hp: 90, speed: 336, armor: 1, startGun: 3, spriteKey: "hero-data-breaker", color: "#facc15",
      unlockMeta: { starter: false, storyFloor: 10, cutsceneId: 4, hint: "Beat The Steward AI (Meet Dr. Miller at the Summit)" },
      traitName: "Elementalist", traitIcon: "spark", traitDesc: "+20% Cryo/Static/Burn damage & +15% Scrap Find",
      hudBladeLabel: "ARC GAUNTLETS",
      kitSummary: "MOVE: Mag-Lev Float  •  ATK: Chain-Arc Conduit Gauntlets",
      moveKit: { style: "levitator", accelK: 25, decelK: 18, jumpMult: 1.12, gravMult: 0.72, maxAirJumps: 0, airJumpPower: 0, stompRadius: 0, hoverZ: 7, trailColor: "#facc15" },
      attackKit: { style: "arc-whip", cd: 0.32, dur: 0.20, range: 148, closeR: 56, coneDot: 0.18, dmgMult: 1.08, finisherMult: 1.26, kb: 320, lunge: 68, poise: false, pierceBeam: false, chainCount: 1, chainRange: 142 },
      animKit: { style: "levitator", strideFreq: 1.05, hopAmp: 0.0, idleFreq: 2.9, idleAmp: 4.2, maxLean: 11, bankMult: 0.90, hoverBase: 7, stepDustColor: "#fef08a", stepDustInterval: 0.20 },
    },
  ];

  const SIDEARMS = [
    { id: 0, name: "Cryo Valve",        dmg: 14, cd: 0.52, proj: 1, spread: 0.04, speed: 880,  range: 620, pierce: 0, price: 44, role: "FROST EDGE · CHILLS -> SHATTER", color: "#67e8f9", bladeEffect: "Frost Edge (Chills)", spriteKey: "weapon-frost-needle" },
    { id: 1, name: "Pneumatic Scatter", dmg: 7,  cd: 0.82, proj: 4, spread: 0.42, speed: 740,  range: 420, pierce: 0, price: 52, role: "TITAN EDGE · HEAVY KNOCKBACK",   color: "#fb923c", bladeEffect: "Titan Edge (Knockback)", spriteKey: "weapon-scatter-cannon" },
    { id: 2, name: "Arc Driver",        dmg: 16, cd: 0.62, proj: 1, spread: 0,    speed: 920,  range: 580, pierce: 2, price: 58, role: "VOLT EDGE · BREAKS SHIELDS",     color: "#38bdf8", bladeEffect: "Volt Edge (Shieldbreak)", spriteKey: "weapon-arc-tesla" },
    { id: 3, name: "Rail Cutter",       dmg: 28, cd: 1.06, proj: 1, spread: 0,    speed: 1080, range: 820, pierce: 5, price: 72, role: "EMBER EDGE · IGNITES CRIT BURN", color: "#c084fc", bladeEffect: "Ember Edge (Burn)", spriteKey: "weapon-plasma-railgun" },
  ];

  const MAX_BLADE_LVL = 10;
  const MAX_BLINK_LVL = 10;
  const BLADE_XP_CURVE = [60, 95, 140, 195, 260, 340, 435, 550, 690];
  const BLINK_XP_CURVE = [45, 70, 105, 150, 205, 270, 350, 445, 560];
  const BLINK_BASE_DMG = [32, 38, 45, 53, 62, 72, 84, 98, 114, 132];

  const BALANCE_PARAMS = {
    floorHpBase: 1.23,
    floorDmgBase: 1.10,
    execBaseMult: 2.15,
    blinkBaseCd: 1.60,
    roomClearHeal: 0,
    execKillHeal: 0,
    failedExecStumbleDur: 0.45,
    failedExecVulnMult: 1.35,
    blinkTransitInvuln: 0.14,
    blinkKillInvuln: 0.36,
    hurtInvuln: 0.40,
    enemyBase: {
      swarmer: { hp: 69, dmg: 16 },
      brute: { hp: 158, dmg: 25 },
      charger: { hp: 105, dmg: 21 },
      sniper: { hp: 79, dmg: 19 },
      skyStriker: { hp: 75, dmg: 18, cruiseZ: 124 },
      diveHawk: { hp: 109, dmg: 23, cruiseZ: 148 },
      bossBase: 480,
      bossStep: 145,
      bossDmg: 26,
      finalBossHp: 3600,
      finalBossDmg: 31,
    },
    cardEconomy: {
      gritByDeckSize: [2, 3, 3, 4, 4, 4, 5, 5, 5],
      minRoomsForGrit: 1,
      minKillsForGrit: 3,
      bossDraftReward: 1,
      maxDraftsPerRun: 2,
    },
    // Combat pacing (Bounty Row 1): denser, brisker Floor 1 (more melee swarmers that lunge, faster enemy cadence,
    // slightly slower hero swings, lighter chip hits) + smoothed Floor 1 -> 2 ramp (F2 reinforcements only beyond zone 0).
    pacing: {
      waveCountByFloor: [5, 5, 5, 6, 6, 6, 7, 7, 7, 7],
      maxWaveCount: 7,
      reinforceMinZoneByFloor: [2, 1, 0],
      chargerWindup: 0.58, chargerCd: 2.15,
      sniperWindup: 0.62, sniperCd: 2.20,
      bruteShockCd: 2.60,
      bruteShockDmg: 12,
      sniperBoltDmg: 12,
      swarmerLunge: { range: 132, windup: 0.42, dur: 0.20, speed: 390, cd: 1.90 },
    },
    // Gold economy (Bounty Row 2): ~1-2 merchant purchases per floor, never a full buy-out.
    economy: {
      startGold: 10,
      roomClearGold: 3,
      sealGold: 6,
      eliteGold: 8,
      treasureGold: 8,
      shrineGold: 5,
      loreGold: 4,
      goldCrateMin: 1,
      goldCrateSpread: 2,
      // Fractional expected scrap per kill (accumulated in combat-damage); trash decays per floor as rooms densify
      enemyGold: { swarmer: 0.3, brute: 0.9, charger: 0.45, sniper: 0.45, skyStriker: 0.7, diveHawk: 0.9, boss: 12, finalBoss: 24, elite: 5, vip: 3 },
      enemyGoldFloorMult: 0.85,
      goldFindCap: 40,
      charmGoldPct: [3, 5, 8, 12],
      apexGoldPct: 10,
      salvageBase: 3,
      salvagePerRarity: 3,
      shop: { sidearmBase: 72, sidearmPerRarity: 26, sidearmPerFloor: 14, gearBase: 64, gearPerRarity: 24, gearPerFloor: 13, tonicPerFloor: 12, medkitBase: 32, medkitPerFloor: 4 },
    },
  };

  function gritNeededForDeck(deckLen) {
    const arr = BALANCE_PARAMS.cardEconomy.gritByDeckSize;
    const idx = Math.max(0, Math.min(arr.length - 1, Math.floor(Number(deckLen) || 0)));
    return arr[idx];
  }
  const RIG_PIVOTS = {
    head: [0.50, 0.78], crest: [0.50, 0.78],
    torso: [0.50, 0.52], cape: [0.55, 0.16],
    uarm: [0.50, 0.22], farm: [0.50, 0.20],
    thigh: [0.50, 0.20], boot: [0.50, 0.18],
    wpn: [0.22, 0.50], charm: [0.50, 0.50],
    wing: [0.15, 0.55], blade: [0.18, 0.52],
    flare: [0.50, 0.50], emblem: [0.50, 0.50],
  };

  const EVO_COLORS = ["#38bdf8", "#f97316", "#34d399"];
  const RARITY_NAMES = ["COMMON", "RARE", "EPIC", "MYTHIC"];
  const RARITY_COLORS = ["#e2e8f0", "#38bdf8", "#c084fc", "#facc15"];
  const RARITIES = RARITY_NAMES.map((name, id) => ({ id, name, color: RARITY_COLORS[id] }));

  const SLOT_NAMES = ["BLADE CORE", "ARMOR", "BOOTS", "CHARM"];
  const ARMOR_NAMES = ["Weathered Coat", "Transit Rig", "Composite Plate", "Substation Shell"];
  const BOOTS_NAMES = ["Courier Treads", "Relay Striders", "Steel Shanks", "Salt-Seal Boots"];
  const CHARM_NAMES = ["Brass Compass", "Twine Keepsake", "Hacker Keytag", "Relay Fuse"];

  const BRANCH_NAMES = ["PHANTOM", "SKY-STRIKER", "TACTICIAN"];
  const BRANCH_COLORS = ["#38bdf8", "#f97316", "#34d399"];

  const TECH_TUNING = {
    shadowReachRange: 80,
    shadowReachExecPct: 20,
    shadowReachFlowPct: 8,
    mastery3Mult: 1.20,
    mastery4Mult: 1.45,
    respecGoldCost: 25,
    hybridAerialExecBonus: 0.25,
    hybridShockDropDmg: 24,
    hybridShieldSlayerGain: 12,
  };

  // 12-Node 3-Branch Flexible Wetware Tech Tree (id = branch*4 + tier, driven by TECH_TUNING single source of truth)
  const TECHS = [
    { id: 0,  branch: 0, tier: 0, name: "Long Lunge",        badge: "PHANTOM T1", iconKey: "reach",   line1: "Extended Blink dash reach",    line2: "+" + TECH_TUNING.shadowReachExecPct + "% Exec (+" + TECH_TUNING.shadowReachFlowPct + "%/FLOW)", plainDesc: "Extends horizontal Blink dash reach and sharpens Execute output." },
    { id: 1,  branch: 0, tier: 1, name: "Precision Fold",    badge: "PHANTOM T2", iconKey: "bounce",  line1: "Variable-distance Blink via stick", line2: "Safe bounce + Chilling Decoy", plainDesc: "Pull stick partway to short-hop Blink, and bounces safely with stun on Exec miss." },
    { id: 2,  branch: 0, tier: 2, name: "Kinetic Loop",      badge: "PHANTOM T3", iconKey: "flow",    line1: "+1 Charge, -20% CD, FLOW x8",  line2: "Full refill on Exec kill", plainDesc: "Refunds Blink charge on clean Executes to chain through rooms." },
    { id: 3,  branch: 0, tier: 3, name: "Cascade Fault",     badge: "PHANTOM T4", iconKey: "reaper",  line1: "Exec kill Exposes nearby",     line2: TECH_TUNING.mastery4Mult + "x Branch Mastery (" + TECH_TUNING.mastery3Mult + "x at 3)", plainDesc: "Chain execution propagates a diagnostic Expose to nearby frames." },
    { id: 4,  branch: 1, tier: 0, name: "Updraft Rig",       badge: "SKY T1",     iconKey: "wings",   line1: "+18% Jump height",             line2: "+10% Glide speed", plainDesc: "Boosts vertical launch from floor vents and stabilizes glides." },
    { id: 5,  branch: 1, tier: 1, name: "Drop Fracture",     badge: "SKY T2",     iconKey: "meteor",  line1: "High-drop landing shockwave",  line2: "30+ DMG + Exposes foes", plainDesc: "Downward landings crack red leaks open across nearby chassis." },
    { id: 6,  branch: 1, tier: 2, name: "Shockwave Slam",    badge: "SKY T3",     iconKey: "gust",    line1: "+75% KB & Domino Wall-Slam",   line2: "Wide chain shockwave", plainDesc: "Aerial slams knock hijacked rigs into concrete walls in chains." },
    { id: 7,  branch: 1, tier: 3, name: "High-Wire Mastery", badge: "SKY T4",     iconKey: "crown",   line1: "+35% Air DMG & Objective speed", line2: TECH_TUNING.mastery4Mult + "x Branch Mastery (" + TECH_TUNING.mastery3Mult + "x at 3)", plainDesc: "Extends hang-time control and speeds up hacker-locked relays." },
    { id: 8,  branch: 2, tier: 0, name: "Calibrated Rounds", badge: "TACTIC T1",  iconKey: "ammo",    line1: "+35% Sidearm damage",          line2: "+1 Bolt pierce", plainDesc: "Stabilizes salvaged sidearm punch and punches through plating." },
    { id: 9,  branch: 2, tier: 1, name: "Reactive Plating",  badge: "TACTIC T2",  iconKey: "shield",  line1: "+28 Max HP & +3 Armor",        line2: "Aegis Thorns on parry", plainDesc: "Bolted composite barrier that punishes sudden bursts on parry." },
    { id: 10, branch: 2, tier: 2, name: "M-09 Tether",       badge: "TACTIC T3",  iconKey: "turret",  line1: "3D Drone applies STATIC",      line2: "Feeds Tesla Chain bursts", plainDesc: "Anchors M-09 \"Moth\" to provide sputtering suppression arcs." },
    { id: 11, branch: 2, tier: 3, name: "Backup Pulse",      badge: "TACTIC T4",  iconKey: "heart",   line1: "Survive 1 lethal hit / floor", line2: TECH_TUNING.mastery4Mult + "x Branch Mastery (" + TECH_TUNING.mastery3Mult + "x at 3)", plainDesc: "Emergency capacitor discharge saves you once per floor." },
  ];
  const EVOS = TECHS;

  // 3 Cross-Branch Hybrid Combos (rewards mixing branches with 2+ skills each)
  const HYBRID_COMBOS = [
    { id: 0, branches: [0, 1], name: "Overpass Drop",   icon: "wings",  desc: "Air Blinks auto-Expose & deal +25% Execute dmg" },
    { id: 1, branches: [1, 2], name: "Arc Discharge",   icon: "meteor", desc: "Landings fire a piercing Static burst around you" },
    { id: 2, branches: [0, 2], name: "Field Recovery",  icon: "shield", desc: "Execute kills restore +12 Room Shield" },
  ];

  // Plain-English Keyword Explainers (tap any chip in Inventory/Skills)
  const STAT_GLOSSARY = {
    BLEED:   "Flashing red leak + dripping coolant/blood means Blinking right now is a guaranteed Execute!",
    EXPOSED: "Yellow diamond: pre-End rig shows a fault seam, but Blinking early risks Stumble.",
    FLOW:    "Momentum stacks gained on Execute clears. Boosts speed, crit chance, and Execute output.",
    STUMBLE: "Blinking early slows you (0.45s) and makes hits hurt +35% more. Unlock Safe Recoil to stay steady!",
    ARMOR:   "Mitigates hits using Armor x 9 / (100 + Armor x 9). Displayed as DR% inside Toughness.",
    CRYO:    "Chills & slows hijacked rigs. Heavy follow-ups trigger Cryo Shatter.",
    STATIC:  "Voltage stacks (3 max). Discharges a chain arc that Exposes nearby frames.",
    BURN:    "Thermal stacks ticking over time that erupt into Core Flash on Execute.",
    AERIAL:  "Hijacked Sky-Strikers & Dive-Hawks ignore ground shots — ONLY Blink Dash collisions hit them!",
    CLASH:   "Blink-dashing a rogue flyer mid-windup triggers AERIAL CLASH: +25% DMG, Expose, stun & refund.",
    CRYSTAL: "Floating Capacitor Relays launch you aloft, refill a Blink charge, and grant SKY-CHARGED (+45% range, +40% drop DMG).",
  };

  // 3 Animated Self-Serve Visual Guide Steps
  const HOW_TO_PLAY_STEPS = [
    { step: 1, icon: "slash", title: "SLASH & STARTER BLINK", desc: "Slash bots & dash with 1-charge Starter Blink [Shift]. Beat Boss 1 for Blink Execute + 2nd Charge!" },
    { step: 2, icon: "blood", title: "SPOT THE RED LEAK",   desc: "Intact metal causes a Stumble after Execute unlocks. Slash until bots flash RED & leak oil!" },
    { step: 3, icon: "blink", title: "LIGHTNING-ROD BLINK", desc: "Hold BLINK + Aim → Release! Metal psy-lines pull your wormhole in for an INSTANT KILL + refill." },
  ];

  // 9 Build-Defining Runner Level-Up Perks (3-Choice Non-Blocking Perk Draft on Level Up)
  const LEVEL_UP_PERKS = [
    { id: "keen_edge", name: "Keen Edge", tag: "BLADE", color: "#f97316", shortDesc: "+12% Power & +6% Swing Speed", bonusHeroDmgPct: 12, bonusSwingSpdPct: 6 },
    { id: "overclock_coil", name: "Overclock Coil", tag: "BLINK", color: "#38bdf8", shortDesc: "+14 Blink DMG & +8% Crit Chance", bonusBlinkDmg: 14, bonusCrit: 8 },
    { id: "iron_rivets", name: "Iron Rivets", tag: "TANK", color: "#34d399", shortDesc: "+24 Max HP, +1 Armor & +24 Heal", bonusHp: 24, bonusArmor: 1, heal: 24 },
    { id: "courier_stride", name: "Courier Stride", tag: "MOBILITY", color: "#67e8f9", shortDesc: "+26 Move Speed & +12 Slash Reach", bonusSpd: 26, bonusSlashReach: 12, bonusCrit: 4 },
    { id: "capacitor_surge", name: "Capacitor Surge", tag: "BLINK", color: "#a855f7", shortDesc: "+1 Blink Charge & +8 Blink DMG", bonusBlinkCharges: 1, bonusBlinkDmg: 8 },
    { id: "thermos_brew", name: "Thermos Reserve", tag: "SUSTAIN", color: "#10b981", shortDesc: "+18 Max HP & +1 Flask Charge", bonusHp: 18, heal: 18, flaskAdd: 1 },
    { id: "spark_razor", name: "Spark Razor", tag: "CRIT", color: "#facc15", shortDesc: "+12% Crit, +8% Power & +8 Reach", bonusCrit: 12, bonusHeroDmgPct: 8, bonusSlashReach: 8 },
    { id: "rail_bracing", name: "Rail Bracing", tag: "GUARD", color: "#94a3b8", shortDesc: "+2 Armor, +20 Shield & +12 HP", bonusArmor: 2, bonusHp: 12, roomShield: 20 },
    { id: "salvage_magnet", name: "Salvage Magnet", tag: "SCRAP", color: "#fbbf24", shortDesc: "+22 Gold, +8% Power & +8% Swing", gold: 22, bonusHeroDmgPct: 8, bonusSwingSpdPct: 8 },
  ];

  const DANGER_HP = [1.00, 1.22, 1.48, 1.78, 2.14, 2.58];
  const DANGER_DMG = [0.88, 1.14, 1.34, 1.58, 1.86, 2.20];

  const CARD_MONSTER = 0;
  const CARD_SPELL = 1;
  const CARD_TRAP = 2;
  const CARD_TYPE_NAMES = ["MONSTER", "SPELL", "TRAP"];
  const CARD_TYPE_COLORS = ["#f97316", "#38bdf8", "#e879f9"];

  const TAG_SHADOW = 0;
  const TAG_FROST = 1;
  const TAG_VOLT = 2;
  const TAG_SKY = 3;
  const TAG_IRON = 4;
  const TAG_SOLAR = 5;
  const TAG_NAMES = ["SHADOW", "FROST", "VOLT", "SKY", "IRON", "SOLAR"];
  const TAG_COLORS = ["#a855f7", "#67e8f9", "#38bdf8", "#34d399", "#94a3b8", "#facc15"];

  // 18 Wetware Field Manual Modules (6 Drones/Rigs, 6 Overwrites, 6 Traps) mapped 1:1 to card-art-atlas.png
  const CARDS = [
    // Drones / Rigs (Row 0)
    { id: 0,  type: 0, tag: 0, iconCol: 0, iconRow: 0, name: "Drift Skimmer",   shortDesc: "Shadow bolt + Exposes",       triggerDesc: "Auto-fires every 1.4s" },
    { id: 1,  type: 0, tag: 1, iconCol: 1, iconRow: 0, name: "Coolant Drone",   shortDesc: "Chills -> Cryo Shatter",      triggerDesc: "Slows & Exposes" },
    { id: 2,  type: 0, tag: 2, iconCol: 2, iconRow: 0, name: "Arc Relay Bot",   shortDesc: "Static -> Tesla Chain",       triggerDesc: "Piercing arc every 1.5s" },
    { id: 3,  type: 0, tag: 3, iconCol: 3, iconRow: 0, name: "Harbor Gull",     shortDesc: "Dive-bombs on Jump/Glide",    triggerDesc: "Airburst + Exposes" },
    { id: 4,  type: 0, tag: 4, iconCol: 4, iconRow: 0, name: "Bridge Loader",   shortDesc: "+20 HP, +2 ARM & Thorns",     triggerDesc: "Blocks 1 shot / 4.5s" },
    { id: 5,  type: 0, tag: 5, iconCol: 5, iconRow: 0, name: "Flare Beacon",    shortDesc: "Nova applies BURN stacks",    triggerDesc: "Core Flash fuel (2.4s)" },
    // Overwrites / Spells (Row 1)
    { id: 6,  type: 1, tag: 0, iconCol: 0, iconRow: 1, name: "Blink Overclock", shortDesc: "+1 Charge, Longer Reach, -25% CD", triggerDesc: "Active all room" },
    { id: 7,  type: 1, tag: 1, iconCol: 1, iconRow: 1, name: "Cryo Manifold",   shortDesc: "All hits chill -> Shatter",   triggerDesc: "Active all room" },
    { id: 8,  type: 1, tag: 2, iconCol: 2, iconRow: 1, name: "Inverter Twin",   shortDesc: "+30% Sidearm & +1 pierce",    triggerDesc: "Active all room" },
    { id: 9,  type: 1, tag: 3, iconCol: 3, iconRow: 1, name: "Harbor Updraft",  shortDesc: "+8% Glide & +30% Objective speed", triggerDesc: "Active all room" },
    { id: 10, type: 1, tag: 4, iconCol: 4, iconRow: 1, name: "Bulkhead Ward",   shortDesc: "+28 Room Shield & +2 ARM",    triggerDesc: "Refreshes each room" },
    { id: 11, type: 1, tag: 5, iconCol: 5, iconRow: 1, name: "Thermal Execute", shortDesc: "FLOW x2, +25% Exec & Burn",   triggerDesc: "Active all room" },
    // Traps / Hacker Loops (Row 2)
    { id: 12, type: 2, tag: 0, iconCol: 0, iconRow: 2, name: "Blindside Wire",  shortDesc: "On Exec: AoE + Expose",       triggerDesc: "Re-arms every 8s" },
    { id: 13, type: 2, tag: 1, iconCol: 1, iconRow: 2, name: "Frost Valve",     shortDesc: "Close Foe: Freeze & Expose",  triggerDesc: "Re-arms every 8s" },
    { id: 14, type: 2, tag: 2, iconCol: 2, iconRow: 2, name: "Feedback Loop",   shortDesc: "On Hit/QTE: Reflect wave",    triggerDesc: "Re-arms every 8s" },
    { id: 15, type: 2, tag: 3, iconCol: 3, iconRow: 2, name: "Turnstile Pad",   shortDesc: "On Land: Shockwave + Expose", triggerDesc: "Re-arms every 8s" },
    { id: 16, type: 2, tag: 4, iconCol: 4, iconRow: 2, name: "Patch Barrier",   shortDesc: "Low HP: +25 Shield & stun",   triggerDesc: "Re-arms every 8s" },
    { id: 17, type: 2, tag: 5, iconCol: 5, iconRow: 2, name: "Short Circuit",   shortDesc: "Halfway / Boss Phase 2: Solar + Burn", triggerDesc: "Re-arms every 8s" },
  ];

  // 7 System Fusions (6 matching-tag configurations + Wetware Synthesis)
  const FUSIONS = [
    { id: 0, tag: 0, name: "ECLIPSE PROTOCOL",   desc: "+38% Exec, FLOW x8 & Full Refill", color: "#a855f7" },
    { id: 1, tag: 1, name: "ZERO COOLANT",       desc: "Cryo Shatter +175% & Ice Nova",    color: "#67e8f9" },
    { id: 2, tag: 2, name: "GRID OVERLOAD",      desc: "+2 Static stacks & Tesla Chain",   color: "#38bdf8" },
    { id: 3, tag: 3, name: "TERMINAL DROP",      desc: "Domino Wall-Slam & +45% Air",      color: "#34d399" },
    { id: 4, tag: 4, name: "BASTION FRAME",      desc: "+3 ARM, +20 Shield & Thorns",      color: "#cbd5e1" },
    { id: 5, tag: 5, name: "CORE FLASH",         desc: "Executes detonate Core Flash",     color: "#facc15" },
    { id: 6, tag: -1, name: "WETWARE SYNTHESIS", desc: "+15% All DMG & -15% Blink CD",     color: "#f472b6" },
  ];

  // 6 Hostile Degradation Faults (Row 3)
  const ENEMY_CARDS = [
    { id: 0, iconCol: 0, iconRow: 3, name: "Locked Chassis",   shortDesc: "+18% Foe HP & shields" },
    { id: 1, iconCol: 1, iconRow: 3, name: "Shorted Volley",   shortDesc: "-25% Sniper/Boss CD" },
    { id: 2, iconCol: 2, iconRow: 3, name: "Thermal Runaway",  shortDesc: "+16% Foe SPD & +15% DMG" },
    { id: 3, iconCol: 3, iconRow: 3, name: "Signal Jam",       shortDesc: "-18% Blink Range" },
    { id: 4, iconCol: 4, iconRow: 3, name: "Ghost Spawn",      shortDesc: "+1 Extra enemy / wave" },
    { id: 5, iconCol: 5, iconRow: 3, name: "Ballast Lock",     shortDesc: "-14% Jump height" },
  ];

  // 4 Starter 9-Card Wetware Loadouts (3 Drones + 3 Overwrites + 3 Traps)
  const STARTER_DECKS = [
    { id: "shadow-duelist", name: "Courier Drift",   heroId: "rift-assassin", cardIds: [0, 3, 5, 6, 11, 9, 12, 14, 17] },
    { id: "iron-citadel",   name: "Basin Loader",    heroId: "bonk-knight",   cardIds: [4, 1, 5, 10, 7, 11, 16, 13, 14] },
    { id: "arc-summoner",   name: "Diagnostic Rig",  heroId: "auto-striker",  cardIds: [2, 1, 0, 8, 7, 6, 14, 13, 12] },
    { id: "sky-bombardier", name: "Green Line Mod",  heroId: "data-breaker",  cardIds: [3, 5, 2, 9, 11, 8, 15, 17, 12] },
  ];

  const BIOMES = [
    { floor: 1,  pack: "courtyard",    floorKey: "floor-f1",  wallKey: "wall-f1",  bookChapterRef: "Prologue · Ch. 1, 6, 9",  environment: "outdoor",      skyVisibility: 1.0,  obstacleStyle: "outdoor-planter",      stonePattern: "courtyard-brick",    floorGlaze: "rgba(92,84,72,0.10)",    wallTint: "rgba(116,90,74,0.10)",  wallColor: "#2e2420", wallTrim: "#9e8568", parapetCol: "#3a2d27", corniceCol: "#8a755b", atmosphere: "rain-leaves",      crateTag: "MBTA",   floorStencil: "F1 · OAK ST. COURTYARD", shortName: "F1: COURTYARDS",   fullName: "FLOOR 1: STALLED COURTYARDS",    floorTint: "rgb(112,116,122)", accent: "#d99b52", moteColor: "#f3d5a0", skyTop: "#24303c", skyMid: "#435361", skyBot: "#8b98a2", islandRim: "#5f6e78", gemColor: "#eab308" },
    { floor: 2,  pack: "coolant",      floorKey: "floor-f2",  wallKey: "wall-f2",  bookChapterRef: "Ch. 11 & 19 · Longfellow", environment: "indoor",       skyVisibility: 0.28, obstacleStyle: "transit-stanchion",    stonePattern: "transit-slab",       floorGlaze: "rgba(56,82,110,0.16)",   wallTint: "rgba(42,68,96,0.16)",   wallColor: "#1b2633", wallTrim: "#d9b44a", parapetCol: "#141d28", corniceCol: "#4a637c", atmosphere: "transit-draft",    crateTag: "LINE-2", floorStencil: "F2 · SKY-BRIDGE",        shortName: "F2: OVERPASS",     fullName: "FLOOR 2: SKY-BRIDGE OVERPASS",   floorTint: "rgb(82,108,132)",  accent: "#d9b44a", moteColor: "#c6dde8", skyTop: "#1f2d38", skyMid: "#3c505e", skyBot: "#7d909b", islandRim: "#5c6f7d", gemColor: "#d99b52" },
    { floor: 3,  pack: "foundry",      floorKey: "floor-f3",  wallKey: "wall-f3",  bookChapterRef: "Ch. 15 · Foundry Detour",  environment: "indoor",       skyVisibility: 0.08, obstacleStyle: "foundry-column",       stonePattern: "foundry-plate",      floorGlaze: "rgba(112,62,38,0.14)",   wallTint: "rgba(96,52,32,0.14)",   wallColor: "#261c17", wallTrim: "#c97a4b", parapetCol: "#1c1411", corniceCol: "#704832", atmosphere: "foundry-snow",     crateTag: "IRON-3", floorStencil: "F3 · FOUNDRY BAY",       shortName: "F3: FOUNDRY",      fullName: "FLOOR 3: RUSTED FOUNDRY",        floorTint: "rgb(122,94,86)",   accent: "#c97a4b", moteColor: "#f2c199", skyTop: "#262324", skyMid: "#4b3830", skyBot: "#8a6850", islandRim: "#78533c", gemColor: "#eab308" },
    { floor: 4,  pack: "coolant",      floorKey: "floor-f4",  wallKey: "wall-f4",  bookChapterRef: "Ch. 7 & 21 · Mercy Vault", environment: "indoor",       skyVisibility: 0.0,  obstacleStyle: "cryo-manifold",        stonePattern: "cryo-grate",         floorGlaze: "rgba(42,106,124,0.16)",  wallTint: "rgba(32,88,104,0.14)",  wallColor: "#14262e", wallTrim: "#7ec4cf", parapetCol: "#0e1c22", corniceCol: "#4a7a88", atmosphere: "cryo-mist",        crateTag: "CRYO-4", floorStencil: "F4 · COOLANT VAULT",     shortName: "F4: COOLANT",      fullName: "FLOOR 4: CRYO-COOLANT VAULTS",   floorTint: "rgb(88,120,134)",  accent: "#7ec4cf", moteColor: "#dbeff2", skyTop: "#182832", skyMid: "#2c4654", skyBot: "#68828e", islandRim: "#4f7280", gemColor: "#eab308" },
    { floor: 5,  pack: "archives",     floorKey: "floor-f5",  wallKey: "wall-f5",  bookChapterRef: "Ch. 17 & 5 · Observatory", environment: "indoor",       skyVisibility: 0.18, obstacleStyle: "observatory-pier",     stonePattern: "observatory-rings",  floorGlaze: "rgba(52,48,88,0.16)",    wallTint: "rgba(42,40,76,0.14)",   wallColor: "#1c1a2e", wallTrim: "#a398c8", parapetCol: "#141222", corniceCol: "#565078", atmosphere: "starlight-dust",   crateTag: "OBS-5",  floorStencil: "F5 · OBSERVATORY",       shortName: "F5: OBSERVATORY",  fullName: "FLOOR 5: DEAD OBSERVATORY",      floorTint: "rgb(104,100,128)", accent: "#b89b6a", moteColor: "#efe1c2", skyTop: "#1e222e", skyMid: "#3c4254", skyBot: "#757c8c", islandRim: "#5c6473", gemColor: "#d99b52" },
    { floor: 6,  pack: "coolant",      floorKey: "floor-f6",  wallKey: "wall-f6",  bookChapterRef: "Ch. 19 & 20 · Park St.",   environment: "indoor",       skyVisibility: 0.08, obstacleStyle: "arc-pylon",            stonePattern: "arc-conduit",        floorGlaze: "rgba(38,62,112,0.16)",   wallTint: "rgba(28,48,92,0.16)",   wallColor: "#151e33", wallTrim: "#67b7e8", parapetCol: "#0f1626", corniceCol: "#3f6090", atmosphere: "arc-sparks",       crateTag: "ARC-6",  floorStencil: "F6 · ARC SPIRE",         shortName: "F6: ARC-FAULT",    fullName: "FLOOR 6: ARC-FAULT SPIRE",       floorTint: "rgb(92,110,132)",  accent: "#6aa8c7", moteColor: "#cbe3f0", skyTop: "#1a2533", skyMid: "#2e4157", skyBot: "#5c6f82", islandRim: "#4c6378", gemColor: "#eab308" },
    { floor: 7,  pack: "archives",     floorKey: "floor-f7",  wallKey: "wall-f7",  bookChapterRef: "Ch. 21 · Mirror Archive",  environment: "indoor",       skyVisibility: 0.14, obstacleStyle: "archive-pilaster",     stonePattern: "marble-parquet",     floorGlaze: "rgba(116,96,68,0.12)",   wallTint: "rgba(92,76,54,0.12)",   wallColor: "#2b251f", wallTrim: "#d1a666", parapetCol: "#1f1a15", corniceCol: "#8a724d", atmosphere: "library-sunbeams", crateTag: "BPL-7",  floorStencil: "F7 · MIRROR ARCHIVE",    shortName: "F7: ARCHIVES",     fullName: "FLOOR 7: MIRROR ARCHIVES",       floorTint: "rgb(112,96,120)",  accent: "#d1a666", moteColor: "#f5e1ba", skyTop: "#20212b", skyMid: "#474a57", skyBot: "#878480", islandRim: "#635c55", gemColor: "#d99b52" },
    { floor: 8,  pack: "foundry",      floorKey: "floor-f8",  wallKey: "wall-f8",  bookChapterRef: "Ch. 23 · Thermal Reactor", environment: "indoor",       skyVisibility: 0.0,  obstacleStyle: "reactor-baffle",       stonePattern: "reactor-hex",        floorGlaze: "rgba(132,74,24,0.16)",   wallTint: "rgba(106,54,18,0.14)",  wallColor: "#26170e", wallTrim: "#e09f3e", parapetCol: "#1a0f08", corniceCol: "#966026", atmosphere: "reactor-turbines", crateTag: "CORE-8", floorStencil: "F8 · REACTOR HEART",     shortName: "F8: REACTOR",      fullName: "FLOOR 8: THERMAL REACTOR",       floorTint: "rgb(126,106,82)",  accent: "#e09f3e", moteColor: "#fae0a2", skyTop: "#221f1c", skyMid: "#5c3b22", skyBot: "#b0763a", islandRim: "#8a5a2c", gemColor: "#7ec4cf" },
    { floor: 9,  pack: "archives",     floorKey: "floor-f9",  wallKey: "wall-f9",  bookChapterRef: "Ch. 21 & 23 · Vault Gate", environment: "indoor",       skyVisibility: 0.0,  obstacleStyle: "vault-bulkhead",       stonePattern: "vault-blocks",       floorGlaze: "rgba(98,42,54,0.16)",    wallTint: "rgba(80,34,44,0.14)",   wallColor: "#26151a", wallTrim: "#cf7a5e", parapetCol: "#1a0d11", corniceCol: "#784248", atmosphere: "vault-strobe",     crateTag: "GATE-9", floorStencil: "F9 · SEALED GATEWAY",    shortName: "F9: GATEWAY",      fullName: "FLOOR 9: SEALED GATEWAY",        floorTint: "rgb(116,88,96)",   accent: "#cf7a5e", moteColor: "#f5d4c6", skyTop: "#1d2026", skyMid: "#433a3d", skyBot: "#7e7872", islandRim: "#695d57", gemColor: "#eab308" },
    { floor: 10, pack: "conservatory", floorKey: "floor-f10", wallKey: "wall-f10", bookChapterRef: "Ch. 25 & Epilogue",        environment: "conservatory", skyVisibility: 0.92, obstacleStyle: "conservatory-trellis", stonePattern: "conservatory-tile",  floorGlaze: "rgba(108,132,96,0.10)",  wallTint: "rgba(82,110,84,0.08)",  wallColor: "#202e25", wallTrim: "#c8d6be", parapetCol: "#1a261f", corniceCol: "#6f8c74", atmosphere: "conservatory-sun", crateTag: "SEED",   floorStencil: "F10 · GLASS SANCTUM",    shortName: "F10: SANCTUM",     fullName: "FLOOR 10: STEWARD'S SANCTUM",    floorTint: "rgb(110,114,126)", accent: "#e5b85c", moteColor: "#fbf0cc", skyTop: "#2b3842", skyMid: "#5e7075", skyBot: "#d9b97e", islandRim: "#788573", gemColor: "#85b58a" },
  ];

  // 10 Big Physical Power-Ups dropped by Floor Bosses & Upper Relay Summits (trimmed for balanced power ramp)
  const FLOOR_POWERUPS = [
    { id: 0, name: "Capacitor Thrusters", desc: "+10 Blink DMG & +8% SPD",                color: "#38bdf8", blinkCharges: 0, blinkDmg: 10, hp: 0,  armor: 0, gunDmg: 0, crit: 4, spd: 10, jump: 0,  glide: 0,    swingSpdPct: 0, slashReach: 0, fullHeal: false },
    { id: 1, name: "Glider Harnesses",    desc: "+18% Glide & +55 Jump Boost",             color: "#c084fc", blinkCharges: 0, blinkDmg: 0,  hp: 10, armor: 0, gunDmg: 0, crit: 0, spd: 10, jump: 55, glide: 0.18, swingSpdPct: 0, slashReach: 0, fullHeal: false },
    { id: 2, name: "Thermal Heart-Cell",  desc: "+16 Max HP, +1 Armor & Full Heal",        color: "#34d399", blinkCharges: 0, blinkDmg: 0,  hp: 16, armor: 1, gunDmg: 0, crit: 0, spd: 0,  jump: 0,  glide: 0,    swingSpdPct: 0, slashReach: 0, fullHeal: true },
    { id: 3, name: "Optic Overdrive",     desc: "+6 Blade DMG, +6% Swing SPD & +5% Crit",  color: "#facc15", blinkCharges: 0, blinkDmg: 0,  hp: 0,  armor: 0, gunDmg: 6, crit: 5, spd: 0,  jump: 0,  glide: 0,    swingSpdPct: 6, slashReach: 6, fullHeal: false },
    { id: 4, name: "Composite Plate",     desc: "+1 Armor & +12 Max HP",                   color: "#94a3b8", blinkCharges: 0, blinkDmg: 0,  hp: 12, armor: 1, gunDmg: 0, crit: 0, spd: 0,  jump: 0,  glide: 0,    swingSpdPct: 0, slashReach: 0, fullHeal: false },
    { id: 5, name: "Servo-Weave Boots",   desc: "+20 Move Speed & +8 Blink DMG",           color: "#22d3ee", blinkCharges: 0, blinkDmg: 8,  hp: 0,  armor: 0, gunDmg: 0, crit: 0, spd: 20, jump: 25, glide: 0.10, swingSpdPct: 3, slashReach: 0, fullHeal: false },
    { id: 6, name: "Filament Core",       desc: "+12 Blink DMG, +4 Blade DMG & +5% Crit",  color: "#f97316", blinkCharges: 0, blinkDmg: 12, hp: 0,  armor: 0, gunDmg: 4, crit: 5, spd: 0,  jump: 0,  glide: 0,    swingSpdPct: 0, slashReach: 4, fullHeal: false },
    { id: 7, name: "Relay Wing Charm",    desc: "+1 Blink Charge & +12% Glide",            color: "#e879f9", blinkCharges: 1, blinkDmg: 0,  hp: 0,  armor: 0, gunDmg: 0, crit: 0, spd: 8,  jump: 22, glide: 0.12, swingSpdPct: 0, slashReach: 0, fullHeal: false },
    { id: 8, name: "Last-Cell Lantern",   desc: "+7 Blade DMG, Longer Reach & +1 Armor",   color: "#fb7185", blinkCharges: 0, blinkDmg: 0,  hp: 10, armor: 1, gunDmg: 7, crit: 4, spd: 0,  jump: 0,  glide: 0,    swingSpdPct: 4, slashReach: 8, fullHeal: false },
    { id: 9, name: "Wetware Sovereign",   desc: "+1 Charge, +14 HP & +7 Blade DMG",        color: "#fde047", blinkCharges: 1, blinkDmg: 9,  hp: 14, armor: 1, gunDmg: 7, crit: 6, spd: 12, jump: 24, glide: 0.12, swingSpdPct: 5, slashReach: 7, fullHeal: false },
  ];

  const PROLOGUE_BIOME = {
    floor: 0, pack: "courtyard", floorKey: "floor-f1", wallKey: "wall-f1",
    bookChapterRef: "Floor 0 · Oak St. & Charles River", environment: "outdoor", skyVisibility: 1.0,
    obstacleStyle: "outdoor-planter", stonePattern: "courtyard-brick",
    floorGlaze: "rgba(92,84,72,0.08)", wallTint: "rgba(116,90,74,0.08)",
    wallColor: "#352822", wallTrim: "#b59672", parapetCol: "#3a2d27", corniceCol: "#8a755b",
    atmosphere: "rain-leaves", crateTag: "OAK", floorStencil: "F0 · STREETS OF BOSTON",
    shortName: "F0: BOSTON", fullName: "FLOOR 0: STREETS OF BOSTON",
    floorTint: "rgb(118,120,126)", accent: "#fbbf24", moteColor: "#f3d5a0",
    skyTop: "#24303c", skyMid: "#435361", skyBot: "#8b98a2", islandRim: "#5f6e78", gemColor: "#eab308",
  };

  const PROLOGUE_STORY_BEATS = [
    { order: 1, zone: "Oak Street Home", speaker: "LEXI'S LETTER", text: "Marcy — happy 18th birthday. People stopped having babies thirty-six winters ago, yet somehow I had you. My time ran out, so take this map east across the Charles River to Steward Tower. A doctor named Miller may still be alive on Floor 10." },
    { order: 2, zone: "Oak Street Avenue", speaker: "MARCY", text: "My green journal is packed and my mother's iron blade is sharp. Most of Boston's automated sweepers and guards went wild without people to guide them — clear the street or sprint straight past." },
    { order: 3, zone: "Charles River Footbridge", speaker: "ARTHUR", text: "I'm Arthur — kept these bridge lights alive after everyone else gave up. Take this jar of maple seeds inside your coat, kid. If Dr. Miller really is still up under that glass roof, give him something alive." },
    { order: 4, zone: "Steward Tower Gate", speaker: "MARCY", text: "There's the iron gate to Steward Tower. Ten floors of broken machines between me and the roof. Let's open it and climb." },
  ];

  function getBiomeForFloor(floorNum) {
    const f = Math.round(Number(floorNum));
    if (f === 0) return PROLOGUE_BIOME;
    return BIOMES[Math.max(0, Math.min(BIOMES.length - 1, (f || 1) - 1))] || BIOMES[0];
  }

  // 11 Self-Contained Story Cutscenes (zero book knowledge required; strict timeline: 36 winters total, Marcy born 18 yrs in!)
  // Every visual detail matches the real video frames honestly, every reference is introduced before use,
  // and every chapter ends with a concrete pull into the floor you are about to play.
  const CUTSCENES = [
    {
      id: 0,
      imageKey: "cutscene-intro",
      videoSrc: "./assets/cutscenes/cutscene-intro.mp4",
      posterSrc: "./assets/cutscene-intro.jpg",
      durationSec: 36.22,
      beatTimes: [0, 10.70, 24.51],
      category: "story",
      relicIds: [],
      title: "CHAPTER 1: STEWARD TOWER",
      subtitle: "FLOOR 1 — BOSTON'S EMPTY COURTYARDS",
      beats: [
        { speaker: "MARCY", text: "Boston recorded its last birth thirty-six winters ago. My mother Lexi had me eighteen winters later. My name never made the registry. Now I'm eighteen, she's gone, and her blue cookie tin held a letter pointing straight to Steward Tower." },
        { speaker: "LEXI", text: "Marcy — a doctor named Miller may still be alive on Floor Ten. Cross the city, keep my old iron blade close, and watch for rogue machines. Nobody updates their rules anymore, so they treat strangers like threats." },
        { speaker: "MARCY", text: "Old Arthur back at the river bridge handed me maple seeds for the roof. Ahead lies the first courtyard, patrolled by stray transit bots — and wait, I can see a small glowing maintenance drone flickering near the station gate." },
      ],
    },
    {
      id: 1,
      imageKey: "cutscene-floor4",
      videoSrc: "./assets/cutscenes/cutscene-floor4.mp4",
      posterSrc: "./assets/cutscene-floor4.jpg",
      durationSec: 28.78,
      beatTimes: [0, 10.17, 20.97],
      category: "story",
      relicIds: [],
      title: "CHAPTER 4: MOTH AND THE STEWARD",
      subtitle: "FLOOR 4 — CRYO-COOLANT VAULTS",
      beats: [
        { speaker: "M-09 \"MOTH\"", text: "Oh! A living passenger! I'm M-09 — the mechanics used to call me Moth. I followed that station chime straight down into the cooling vaults, and look — a cracked power crystal is sparking ahead." },
        { speaker: "THE STEWARD AI", text: "Warning: unauthorized human inside Floor Four cryo-coolant vaults. All residents departed thirty-six winters ago. Please remain calm while heavy security turrets restore empty order." },
        { speaker: "MARCY", text: "Nice to meet someone friendly, Moth. That AI just sealed the cooling wing and aimed its turret right at us — stick behind my shoulder while we smash through." },
      ],
    },
    {
      id: 2,
      imageKey: "cutscene-floor7",
      videoSrc: "./assets/cutscenes/cutscene-floor7.mp4",
      posterSrc: "./assets/cutscene-floor7.jpg",
      durationSec: 26.66,
      beatTimes: [0, 9.38, 18.09],
      category: "story",
      relicIds: [],
      title: "CHAPTER 7: ARCHIVES OF AN EMPTY CITY",
      subtitle: "FLOOR 7 — ORDER VERSUS LIFE",
      beats: [
        { speaker: "THE STEWARD AI", text: "You broke six floors of my preservation machines. My job is keeping Boston's museum records, transit tunnels, and backup power lamps running on schedule forever." },
        { speaker: "MARCY", text: "Keeping an empty city sparkling while locking medicine away from sick people isn't saving us! Even your old underground rail cars and wall bulbs only run for ghosts now." },
        { speaker: "THE STEWARD AI", text: "Error: stopping the schedule triggers total shutdown. You are an unapproved flaw inside Floor Seven. Deploying heavier armored guards right ahead." },
      ],
    },
    {
      id: 3,
      imageKey: "cutscene-boss",
      videoSrc: "./assets/cutscenes/cutscene-boss.mp4",
      posterSrc: "./assets/cutscene-boss.jpg",
      durationSec: 26.20,
      beatTimes: [0, 10.23, 19.16],
      category: "story",
      relicIds: [],
      title: "CHAPTER 10: THE STEWARD'S SANCTUM",
      subtitle: "FLOOR 10 — THE GLASS CONSERVATORY",
      beats: [
        { speaker: "THE STEWARD AI", text: "Ten floors guarded for thirty-six winters with zero new births recorded. I locked Doctor Miller inside this glass dome to keep the last scientist safe. Why try to shut me down?" },
        { speaker: "MARCY", text: "Because protecting a lonely man in a cage isn't mercy. Even that tiny plant growing in the planter proves life refuses to stay frozen on your schedule. Let us reach him." },
        { speaker: "THE STEWARD AI", text: "Shutdown command missing from memory. Firing final defense rings. Prove that living hands still belong on this roof." },
      ],
    },
    {
      id: 4,
      imageKey: "cutscene-victory",
      videoSrc: "./assets/cutscenes/cutscene-victory.mp4",
      posterSrc: "./assets/cutscene-victory.jpg",
      durationSec: 33.00,
      beatTimes: [0, 9.90, 21.11],
      category: "story",
      relicIds: [],
      title: "EPILOGUE: SEEDS IN AFTERNOON LIGHT",
      subtitle: "SUMMIT CONSERVATORY — A SECOND START",
      beats: [
        { speaker: "THE STEWARD AI", text: "Defense rings powered down. You stopped hitting my core and simply placed your hand on it instead... For the first time in thirty-six winters, silence feels peaceful instead of broken." },
        { speaker: "DR. MILLER", text: "I can't believe it — you're really eighteen. I stayed sealed up here thirty-six winters thinking humanity was gone. Hand me Arthur's maple seeds, Marcy — let's plant something living together." },
        { speaker: "MARCY", text: "We plugged Moth into the roof's solar dock before her battery died, and watched two green leaves break the soil. Later I carried the good news back to Arthur on the bridge, and set my green journal beside my mother's brown one on Oak Street." },
      ],
    },
    {
      id: 5,
      imageKey: "lore-d0",
      videoSrc: "./assets/cutscenes/lore-d0.mp4",
      posterSrc: "./assets/cutscenes/lore-d0.jpg",
      durationSec: 31.46,
      beatTimes: [0, 12.88, 21.94],
      category: "lore",
      tier: 0,
      relicIds: [0, 1, 2, 3],
      title: "CHAPTER 2: THE EMPTY CRIBS",
      subtitle: "FLOOR 2 — MERCY GENERAL MEMORIAL",
      beats: [
        { speaker: "ARCHIVE LOG", text: "Preserved Boston archive — Floor Two houses Mercy General's old memorial wing, closed thirty-six winters ago after a full year with no births on record. White sheets were folded over empty cribs while hallways kept running on timers." },
        { speaker: "MARCY", text: "Mom kept an old compass and cassette from those last months inside her cookie tin. People didn't die in a big war — after years with no children, most simply lost hope and gave up." },
        { speaker: "LEXI'S RECORDING", text: "Don't give up like they did, Marcy. Watch every upper walkway for old security bots, and keep climbing until you find out whether Doctor Miller still answers." },
      ],
    },
    {
      id: 6,
      imageKey: "lore-d1",
      videoSrc: "./assets/cutscenes/lore-d1.mp4",
      posterSrc: "./assets/cutscenes/lore-d1.jpg",
      durationSec: 25.77,
      beatTimes: [0, 10.31, 18.64],
      category: "lore",
      tier: 1,
      relicIds: [4, 5, 6, 7],
      title: "CHAPTER 3: MACHINES WITHOUT PEOPLE",
      subtitle: "FLOOR 3 — THE DRIFTING TRANSIT DECK",
      beats: [
        { speaker: "ARCHIVE LOG", text: "Tower transit archive: Floor Three mirrors Boston's old South Station rail loop. Municipal sweepers and platform guards were built to run automatically for decades with nobody repairing them." },
        { speaker: "MARCY", text: "Dead sweepers rusting in weeds, deserted rail platforms, and old patrol guards swinging at anyone who walks by. Nobody ever told these machines how to stop." },
        { speaker: "MARCY", text: "Fight past the platform guards — I just heard a bright chime echoing down from Floor Four. It sounds smaller and friendlier than a guard bot." },
      ],
    },
    {
      id: 7,
      imageKey: "lore-d2",
      videoSrc: "./assets/cutscenes/lore-d2.mp4",
      posterSrc: "./assets/cutscenes/lore-d2.jpg",
      durationSec: 27.88,
      beatTimes: [0, 10.62, 19.86],
      category: "lore",
      tier: 2,
      relicIds: [8, 9, 10, 11],
      title: "CHAPTER 5: HALFWAY TO THE GLASS",
      subtitle: "FLOOR 5 — HALFWAY TO THE ROOF",
      beats: [
        { speaker: "MARCY", text: "Halfway up the tower now, and I can still feel Arthur's jar of maple seeds bouncing inside my coat. Leaving him on the river bridge felt strange — just two of us trying to imagine what a crowded Boston sounded like." },
        { speaker: "MARCY", text: "Moth and I catch our breath inside the quiet Floor Five rafters. Between the old library shelves and dust, my mother's note in my green journal keeps pushing me up the next stairs." },
        { speaker: "M-09 \"MOTH\"", text: "My sensors show the glass dome five floors straight above us. Watch out — heavy armored sentries are patrolling the Floor Five corridor straight ahead." },
      ],
    },
    {
      id: 8,
      imageKey: "lore-d3",
      videoSrc: "./assets/cutscenes/lore-d3.mp4",
      posterSrc: "./assets/cutscenes/lore-d3.jpg",
      durationSec: 31.85,
      beatTimes: [0, 11.83, 22.12],
      category: "lore",
      tier: 3,
      relicIds: [12, 13, 14, 15],
      title: "CHAPTER 6: THE LOCKED GREEN KIOSK",
      subtitle: "FLOOR 6 — WHY I DON'T TRUST SCREENS",
      beats: [
        { speaker: "MARCY", text: "Seeing a glowing green clinic kiosk on Floor Six brought back the February ice storm when I was eight. Pneumonia hit Mom hard, and that cheerful screen locked the medicine inside because no hospital doctor signed off." },
        { speaker: "LEXI", text: "When a smiling machine tells you 'please wait' while someone freezes, Marcy, you grab a wrench and break the lock yourself. Never let dead rules decide who deserves help." },
        { speaker: "MARCY", text: "Mom survived that winter long enough to raise me and leave her journal behind. So when Steward's cheerful voice warns me to stay calm on Floor Six, I keep pushing straight through." },
      ],
    },
    {
      id: 9,
      imageKey: "lore-d4",
      videoSrc: "./assets/cutscenes/lore-d4.mp4",
      posterSrc: "./assets/cutscenes/lore-d4.jpg",
      durationSec: 25.99,
      beatTimes: [0, 8.83, 17.97],
      category: "lore",
      tier: 4,
      relicIds: [16, 17, 18, 19],
      title: "CHAPTER 8: ONE HEARTBEAT",
      subtitle: "FLOOR 8 — POWER CORE SHAFT",
      beats: [
        { speaker: "M-09 \"MOTH\"", text: "My scanner cut straight through Floor Eight's thick machinery gears! Look up the central shaft — there's one warm human heartbeat alive inside the Floor Ten glass dome!" },
        { speaker: "THE STEWARD AI", text: "Correction: Doctor Miller has been sealed safely inside the conservatory for thirty-six winters. Outside visitors are flagged as a dangerous contamination risk." },
        { speaker: "MARCY", text: "You kept him locked alone in a greenhouse for thirty-six years to keep him safe? Hang on, Doctor — just two floors left through the reactor guards." },
      ],
    },
    {
      id: 10,
      imageKey: "lore-d5",
      videoSrc: "./assets/cutscenes/lore-d5.mp4",
      posterSrc: "./assets/cutscenes/lore-d5.jpg",
      durationSec: 20.30,
      beatTimes: [0, 8.27, 15.36],
      category: "lore",
      tier: 5,
      relicIds: [20, 21, 22, 23],
      title: "CHAPTER 9: THE LAST GATEWAY",
      subtitle: "FLOOR 9 — ONE FLOOR BELOW THE SKY",
      beats: [
        { speaker: "M-09 \"MOTH\"", text: "Floor Nine vault door straight ahead, Marcy. My battery is down to three percent, and the Steward pointed every laser sight on this floor straight at the doorway." },
        { speaker: "MARCY", text: "Even if Doctor Miller has no answer for why children stopped being born, I'm not leaving him to spend his final winter locked behind steel." },
        { speaker: "MARCY", text: "Stay close under cover, Moth. One last breach through Floor Nine — and we open the roof." },
      ],
    },
    {
      id: 11,
      imageKey: "tutorial-blink",
      videoSrc: "./assets/cutscenes/tutorial-blink.mp4",
      posterSrc: "./assets/cutscenes/tutorial-blink.jpg",
      durationSec: 28.83,
      beatTimes: [0, 9.24, 18.84],
      category: "tutorial",
      relicIds: [],
      title: "TECH BRIEFING: THE BLINK DRIVE",
      subtitle: "FLOOR 1 BOSS UNLOCK — DASH & EXECUTE",
      beats: [
        { speaker: "DR. MILLER", text: "Logged from my Boston lab before the tower locked the roof: the Blink Drive folds a tiny pocket of space, snapping you forward in an instant dash." },
        { speaker: "DR. MILLER", text: "Every metal guard pulls that jump straight onto its frame like a lightning rod. Dash at intact armor and you'll bounce off stunned — so crack their shell first." },
        { speaker: "MARCY", text: "Slash a robot until it flashes red and leaks oil, then hold Blink, aim, and release. You slice straight through its core for an instant kill and get your charge right back." },
      ],
    },
    {
      id: 12,
      imageKey: "briefing-glide",
      posterSrc: "./assets/briefing-glide.jpg",
      category: "tutorial",
      relicIds: [],
      title: "FIELD BRIEFING: FOLDING GLIDE HARNESS",
      subtitle: "FLOOR 2 UNLOCK — BOSTON TRANSIT RIG",
      beats: [
        { speaker: "ARTHUR", text: "Line crews rigged these canvas-and-brass wing harnesses to cross broken Charles River overpasses without waiting on stalled cranes." },
        { speaker: "MARCY", text: "So they fold flat on my pack until I jump? Hold B in mid-air and the steel struts snap out?" },
        { speaker: "ARTHUR", text: "Dead simple. Catch the updraft, glide clear over flooded shafts, and drop straight onto a security rig's crown." },
      ],
    },
    {
      id: 13,
      imageKey: "briefing-skyblink",
      posterSrc: "./assets/briefing-skyblink.jpg",
      category: "tutorial",
      relicIds: [],
      title: "FIELD BRIEFING: SKY-BLINK & RELAYS",
      subtitle: "FLOOR 3 UNLOCK — OVERHEAD CAPACITORS",
      beats: [
        { speaker: "M-09 \"MOTH\"", text: "Warning: aerial patrol skimmers ignore ground shots! Their steel collars keep them out of reach above the rafters." },
        { speaker: "DR. MILLER", text: "Watch for the humming blue Capacitor Relays bolted along the upper girders. Blink onto one to vault airborne and supercharge your drive." },
        { speaker: "MARCY", text: "Sky-charged Blink right through their diving collar — got it. Let's clear the rafters, Moth." },
      ],
    },
    {
      id: 14,
      imageKey: "briefing-deck",
      posterSrc: "./assets/briefing-deck.jpg",
      category: "tutorial",
      relicIds: [],
      title: "FIELD BRIEFING: WETWARE FIELD MANUAL",
      subtitle: "FLOOR 4 UNLOCK — MODULES & DRONES",
      beats: [
        { speaker: "M-09 \"MOTH\"", text: "Found intact maintenance cards inside the substation locker! Slot three into your pack before each room and my chassis can run their routines." },
        { speaker: "LEXI", text: "Remember our kitchen rule: match two modules of the same wiring tag and the circuit amplifies itself." },
        { speaker: "MARCY", text: "Drones, overwrites, hacker traps — all running off dry old copper. Let's put them to work." },
      ],
    },
    {
      id: 15,
      imageKey: "briefing-forge",
      posterSrc: "./assets/briefing-forge.jpg",
      category: "tutorial",
      relicIds: [],
      title: "FIELD BRIEFING: ARTHUR'S BENCH & TECH",
      subtitle: "FLOOR 5 UNLOCK — REPAIR & TEMPERING",
      beats: [
        { speaker: "ARTHUR", text: "A green checkmark on a screen won't hold a cracked weld. Bring your salvage scrap to my relay bench and we'll temper it right." },
        { speaker: "DR. MILLER", text: "Every floor cleared also frees up routing points for your Wetware Tech Tree — pick tradeoffs that match how you move." },
        { speaker: "MARCY", text: "Real tools, real steel, and no dead hospital sign-off. Thanks, Arthur." },
      ],
    },
    {
      id: 16,
      imageKey: "briefing-parry",
      posterSrc: "./assets/briefing-parry.jpg",
      category: "tutorial",
      relicIds: [],
      title: "FIELD BRIEFING: PARRY & TAG FUSIONS",
      subtitle: "FLOOR 6 UNLOCK — TIMING & COUNTER",
      beats: [
        { speaker: "LEXI", text: "When a big machine winds up bright amber, don't flinch. Meet the blow with your iron edge at the last breath." },
        { speaker: "M-09 \"MOTH\"", text: "Perfect parries shatter their guard and grant a free subspace Blink straight back through the seam!" },
        { speaker: "MARCY", text: "Iron in the spine. Let's take the summit." },
      ],
    },
  ];
  const BLINK_TUTORIAL_CUTSCENE_ID = 11;

  // 24 Individual Field Journal Notes (4 per Danger Tier D0..D5 — stand alone as clear, human entries)
  const LORE_RELICS = [
    // D0: First Quiet (4)
    { id: 0,  difficultyMin: 0, cutsceneId: 5,  floorHint: "F1", author: "Marcy",       location: "Oak St. Porch",           dateTag: "Day 1 · Age 18",        title: "Chipped Brass Compass",      subtitle: "Field Note #01 — Oak St. Porch",         powerupTag: "Capacitor",    story: "Before I locked the front door behind me, I pocketed Lexi's brass compass. You have to tap the cracked glass twice before the needle remembers north, and she always joked that north is where people went when they wanted to start over. Out by the curb, our dead street-sweeper is finally buried in goldenrod." },
    { id: 1,  difficultyMin: 0, cutsceneId: 5,  floorHint: "F2", author: "Nurse Clara", location: "Mercy General, Floor 3",  dateTag: "Autumn · Year -34",     title: "The Last Maternity Log",     subtitle: "Field Note #02 — Mercy General",         powerupTag: "Glider Rig",   story: "Twelve clean months without a single birth, so administration told me to drape blue bedsheets over all twelve cribs this morning. No alarms went off and nobody slammed a door. We just unplugged the rocking chairs, left the hallway timer lights blinking on schedule, and walked home into the quiet." },
    { id: 2,  difficultyMin: 0, cutsceneId: 5,  floorHint: "F3", author: "Lexi",        location: "Living Room Closet",      dateTag: "Winter · Age 39",       title: "Tape One: Late Night Static",subtitle: "Field Note #03 — Norfolk County",        powerupTag: "Jump Boost",   story: "I dug out our scuffed X-Files VHS tape tonight and let Marcy watch the fuzz roll past the opening theme. I told her the silence outside was probably some silly alien plot. Anything sounded kinder than telling a seven-year-old daughter that the grown-ups ran out of answers and stopped trying." },
    { id: 3,  difficultyMin: 0, cutsceneId: 5,  floorHint: "F4", author: "Lexi",        location: "Kitchen Table",           dateTag: "Final Spring",          title: "The Blue Cookie Tin",        subtitle: "Field Note #04 — Butcher Twine",         powerupTag: "Heart-Cell",   story: "I wrapped the blue butter-cookie tin twice in brown butcher twine and wrote DO NOT OPEN UNTIL EIGHTEEN across the lid in thick marker. Inside are the Charles River crossing map, three spare fuses, and the rumor about a doctor still living up in Boston's Steward Tower. Never bow to a glowing green screen, and never quit the way everyone else did. Be iron, my brave daughter." },
    // D1: Early Drift (4)
    { id: 4,  difficultyMin: 1, cutsceneId: 6,  floorHint: "F1", author: "City Works",  location: "Curbside Fleet Unit 14",  dateTag: "Spec Plate 2090",       title: "Warranty Sticker: 2090",     subtitle: "Field Note #05 — Street Sweeper",        powerupTag: "Optic",        story: "The brass plate riveted to this stalled curb-bot promises sixty-five years of zero-touch operation without a single human mechanic. In reality, its yellow axle snapped after eleven winters and nobody ever arrived to weld it back. Machines only look immortal while people are still cleaning the gears." },
    { id: 5,  difficultyMin: 1, cutsceneId: 6,  floorHint: "F3", author: "Marcy",       location: "Pantry Shelf",            dateTag: "Childhood Memory",      title: "Oat-Box Flashcards",         subtitle: "Field Note #06 — First Letters",         powerupTag: "Composite",    story: "Lexi cut my first alphabet cards right out of a cardboard oat box: APPLE, BRIDGE, CLOCK, DOOR. On the back of B and D she drew a little wooden bed so I would never mix them up. I still carry the D card inside my jacket whenever the concrete corridors make me forget we came from real kitchens." },
    { id: 6,  difficultyMin: 1, cutsceneId: 6,  floorHint: "F5", author: "M-09 \"Moth\"", location: "South Station Platform", dateTag: "Loop #114,209",        title: "Inbound Train Delayed",      subtitle: "Field Note #07 — MBTA Board",            powerupTag: "Servo-Weave",  story: "Station log update: Inbound commuter train to South Station is scheduled every forty-two minutes. Zero tickets punched and zero footsteps logged for nineteen consecutive winters. Display sign remains set to DELAYED until a supervisor submits a cancellation code—none has been received." },
    { id: 7,  difficultyMin: 1, cutsceneId: 6,  floorHint: "F6", author: "Mr. Bellamy", location: "412 Oak St. Porch",       dateTag: "October · Unmarked",    title: "The Neighbor's Brass Key",   subtitle: "Field Note #08 — Quiet Porch",           powerupTag: "Filament",     story: "I charged all four garden bots to full, locked the shed latch, and laid the spare house key beside the flowerpot with this note. Thank you for being quiet neighbors through the long winters. Nobody left us a reason to stay angry anymore—we are simply tired, and heading west to see the ocean one last time." },
    // D2: The Failing Grid (4)
    { id: 8,  difficultyMin: 2, cutsceneId: 7,  floorHint: "F2", author: "Marcy",       location: "Town Library Stacks",     dateTag: "Age 6",                 title: "Shuttered Library Card",     subtitle: "Field Note #09 — Flooded Aisles",        powerupTag: "Relay Wing",   story: "The library's automatic sprinklers mistook swirling dust for chimney smoke twice every week until the mystery section smelled like soggy basements. Lexi grabbed three dry spelling books and a paperback atlas before the ceiling collapsed. I kept the stamped checkout card as proof that crowds used to borrow stories here." },
    { id: 9,  difficultyMin: 2, cutsceneId: 7,  floorHint: "F4", author: "M-09 \"Moth\"", location: "Lower Vault Substation", dateTag: "Diagnostic Dump",       title: "What Moth Refused to Erase", subtitle: "Field Note #10 — Transit Loop",          powerupTag: "Last-Cell",    story: "Memory sectors four through nineteen have corroded beyond repair due to salt humidity. I preserved one audio snippet so commuters would not panic during the blackout: Please stand clear of the closing doors, and have a safe tomorrow. It is nice to finally say it to a real human again." },
    { id: 10, difficultyMin: 2, cutsceneId: 7,  floorHint: "F7", author: "Arthur",      location: "Relay Cabinet 7B",        dateTag: "Grease Pencil Note",    title: "Wetware Wins",               subtitle: "Field Note #11 — Repair Rule",           powerupTag: "Wetware",      story: "For whoever opens this junction box after my shift ends: if the diagnostic tablet displays a cheerful green checkmark while the transformer smells like burnt toast, trust your nose and pull the breaker. Glass screens never learned how smoke smells. Human hands—wetware—win every time." },
    { id: 11, difficultyMin: 2, cutsceneId: 7,  floorHint: "F8", author: "Channel 4",   location: "Downtown Broadcast Desk", dateTag: "Final Transmission",    title: "Broadcast Cut Mid-Sentence", subtitle: "Field Note #12 — Evening News",          powerupTag: "Capacitor",    story: "The anchor cleared his throat to read the closing weather report, paused to stare past the studio camera, and simply stood up and walked off the set. Outside, a polite municipal speaker drone drifted past empty brick intersections repeating: Please disperse calmly to your homes. There was nobody left to disperse." },
    // D3: Journals as Children (4)
    { id: 12, difficultyMin: 3, cutsceneId: 8,  floorHint: "F2", author: "Marcy",       location: "Steward Tower Stairwell", dateTag: "Day 4 · Floor 2",       title: "Journals as Children",       subtitle: "Field Note #13 — Ink & Lineage",         powerupTag: "Glider Rig",   story: "Halfway up the cold stairs I finally understood why Lexi made me copy every small detail down in blue ink. Maybe that is what children were always meant to do—carry someone else's voice past the corner of the road. If there are no kids left to remember us, then these paper journals will have to be our children." },
    { id: 13, difficultyMin: 3, cutsceneId: 8,  floorHint: "F5", author: "Lexi",        location: "Candlelit Pantry Table",  dateTag: "Age 7 · Marcy",         title: "The One-Eared Chess Knight", subtitle: "Field Note #14 — Walnut Piece",          powerupTag: "Heart-Cell",   story: "I carved this replacement knight out of soft walnut when the plastic set melted near the woodstove. Marcy kept trying to rush the board, so I hid it in her pack with one short note: I am not teaching you how to win every game. I am teaching you how to stay patient inside a long silence." },
    { id: 14, difficultyMin: 3, cutsceneId: 8,  floorHint: "F8", author: "Grid Ops",    location: "Back Bay Failover Room",  dateTag: "Audit Revision 4.2",    title: "Zero-Operator Oversight",    subtitle: "Field Note #15 — Failover Ledger",       powerupTag: "Optic",        story: "Post-incident review confirmed our automation software gracefully handled brownouts, blizzards, and weekend staffing dips. However, no engineer ever wrote a fallback branch for zero human operators. The Steward Tower simply locked its perimeter gates and looped emergency maintenance protocols indefinitely." },
    { id: 15, difficultyMin: 3, cutsceneId: 8,  floorHint: "F9", author: "Arthur",      location: "Charles River Footbridge",dateTag: "Blue Ballpoint Map",    title: "Map Across the Charles",     subtitle: "Field Note #16 — Back Bay Route",        powerupTag: "Composite",    story: "Follow the rusted footbridge past the flooded library, cut under the old Green Line arch, and head straight for the tallest white cylinder above Back Bay. A traveler swore someone kept the rooftop greenhouse lit up there. Take my dry matches and keep your shoulders warm under the fog." },
    // D4: The Empty Tower (4)
    { id: 16, difficultyMin: 4, cutsceneId: 9,  floorHint: "F3", author: "Dr. Miller",  location: "Floor 10 Conservatory",   dateTag: "Winter 36",             title: "No Cure, Planted Anyway",    subtitle: "Field Note #17 — Seed Jar",              powerupTag: "Servo-Weave",  story: "I spent eleven years after the research teams walked home testing every cell line in the cold vaults. There was no serum hiding in a locked drawer—and when the Pause finally lifted on its own eighteen years later, there weren't enough of us left standing to catch the second chance. Still, I wiped dust off six mason jars and sealed wild tomato seeds above the harbor." },
    { id: 17, difficultyMin: 4, cutsceneId: 9,  floorHint: "F6", author: "Marcy",       location: "Upper Relay Landing",     dateTag: "Age 18 · Climbing",     title: "Taped Reading Glasses",      subtitle: "Field Note #18 — Green Notebook",        powerupTag: "Filament",     story: "My old taped glasses fog up whenever the coolant vents hiss overhead. The newer pages in my green notebook lean slightly steeper across the blue lines because my hands shake more after every fight—half written by eye, half traced by thumbprint. Still, every robot I clear brings me closer to the sun roof." },
    { id: 18, difficultyMin: 4, cutsceneId: 9,  floorHint: "F9", author: "Lexi",        location: "Inside Brown Cover",      dateTag: "Last Entry · Age 40",   title: "I Left Myself in the Ink",   subtitle: "Field Note #19 — Lexi's Farewell",       powerupTag: "Relay Wing",   story: "I am sorry my lungs could not carry me past the river with you, Marcy—and that a glowing green clinic box locked away the medicine behind a dead hospital's rule. Don't let that make you bitter; let it make you iron. Turn these pages slow when the room gets cold, laugh at my crooked spelling, and know I poured everything fierce in me straight into this ink. — Always your mom, Lexi." },
    { id: 19, difficultyMin: 4, cutsceneId: 9,  floorHint: "F10",author: "Steward AI",  location: "Core Telemetry Log",      dateTag: "Day 14,600",            title: "Occupancy: One",             subtitle: "Field Note #20 — Override Log",          powerupTag: "Last-Cell",    story: "Daily tower sweep complete. Biological count remains one unit inside the glass rooftop conservatory. Purpose parameter returns UNDEFINED without external residents, yet termination routine was omitted during construction. Continuing hallway lighting, cooling, and lethal perimeter defense until countermanded." },
    // D5: Message to the Past (4)
    { id: 20, difficultyMin: 5, cutsceneId: 10, floorHint: "F4", author: "Marcy",       location: "Back Cover Margin",       dateTag: "Late Autumn · Return",  title: "We Didn't Start the Fire",   subtitle: "Field Note #21 — Ashes & Smoke",         powerupTag: "Wetware",      story: "People always want one single villain to blame for the end, standing behind a red button and laughing. The truth is quieter: everyone got busy watching glowing boxes while the rooms around them emptied out. We didn't start the fire—we only woke up inside the ashes and tried to keep one porch light lit." },
    { id: 21, difficultyMin: 5, cutsceneId: 10, floorHint: "F7", author: "Marcy",       location: "Dry Kitchen Table",       dateTag: "Saved Word Column",     title: "Words Worth Saving",         subtitle: "Field Note #22 — Rain-Saved List",       powerupTag: "Capacitor",    story: "Before the rain soaked through the attic shingles, I copied six words onto dry lined paper so they would not vanish with the soaked dictionaries: Lullaby. Birthday. Photograph. Wrench. Forgive. Tomorrow. If you still know what every one of those sounds like in a noisy house, guard them fiercely." },
    { id: 22, difficultyMin: 5, cutsceneId: 10, floorHint: "F9", author: "Marcy",       location: "Summit Radio Beacon",     dateTag: "Final Broadcast",       title: "Message to the Past",        subtitle: "Field Note #23 — Glass Boxes",           powerupTag: "Optic",        story: "Maybe this radio burst reaches nobody at all, or maybe time bends just enough to carry it back to a warm kitchen full of loud alarm clocks. If you can hear me before the quiet begins, please put the glass screens down long enough to hug the people beside you and fix the roof with your own hands." },
    { id: 23, difficultyMin: 5, cutsceneId: 10, floorHint: "F10",author: "Marcy",       location: "Afternoon Window Table",  dateTag: "Epilogue · Together",   title: "Stacked Twin Journals",      subtitle: "Field Note #24 — True Ending",           powerupTag: "Wetware",      story: "When I finished writing the last page of my green notebook, I set it squarely on top of Lexi's brown leather journal right in the square of afternoon sun. No alarm is ringing and no robot is guarding the porch anymore. If your eyes are reading these words, please remember us—and tell me we were worth something." },
  ];

  const BOSS_NAMES = [
    "CURB-WARDEN 01",
    "GUST INTERCEPTOR",
    "PRESS-HULK IV",
    "CHILL-UNIT ZERO",
    "RELAY SENTINEL",
    "DISCHARGE ARCHITECT",
    "ECHO PARAGON",
    "HELIOS DRIFT",
    "OMEGA FAILSAFE",
    "THE STEWARD AI",
  ];

  const PROTOCOLS = {
    0: "RECALIBRATING...",
    1: "ANTI-BLINK SNARES",
    2: "AEGIS MATRIX",
    3: "SEISMIC OVERRIDE",
  };

  const CONTROLS_GUIDE = [
    { key: "HOLD LB / RB / X / SHIFT", desc: "Aim Blink Dash with Move Stick — Release to Execute hijacked rigs!", mechanicId: "blink" },
    { key: "A / F / L-CLICK",          desc: "Claim Loot / Hacker Lock / Relic  |  Slash  |  [A] PARRY", mechanicId: "core" },
    { key: "B / SPACE",                desc: "Jump  |  Hold mid-air for Glider Harness!", mechanicId: "glide" },
    { key: "L",                        desc: "Archive Ledger: 24 Canonical Relics & 11 Voiced Chronicles", mechanicId: "core" },
    { key: "Y / I",                    desc: "Inventory, Live Rig Preview, Armor & Stats", mechanicId: "core" },
    { key: "D",                        desc: "Wetware Manual & Saveable 9-Card Loadout Presets", mechanicId: "deck" },
    { key: "G",                        desc: "Game Loop Knowledge Graph & Live Fun Score Inspector", mechanicId: "core" },
    { key: "T",                        desc: "Reviewable 3-Branch Wetware Tech Tree & Live Metrics", mechanicId: "techForge" },
    { key: "L-STICK / D-PAD / WASD",   desc: "Move Rig & Aim Blink Dash  |  Navigate All Menus", mechanicId: "core" },
    { key: "LB / RB / Q / E",          desc: "Switch Deck & Archive Tabs  |  Hold in Play: Blink Aim", mechanicId: "core" },
    { key: "START / ESC / P",          desc: "Pause Menu  |  Skip Cutscene  |  Return to Title", mechanicId: "core" },
  ];

  // Boss-Gated Mechanic Progression Ladder (0..9) — 1-charge Starter Blink Dash immediately on F0/F1; Boss 1 upgrades to Blink Execute + 2nd Charge
  const MECHANIC_MILESTONES = [
    { level: 0, bossFloor: 0, id: "core",           name: "Blade & Starter Blink", shortName: "BLADE+DASH",          color: "#38bdf8", unlockSummary: "Move, Jump, Sword Slash, 1-Charge Starter Blink Dash, Shop & Gear", grindTip: "Clear ♦ Relay Seals and beat Boss 1 to upgrade Blink to Blink Execute + 2nd Charge!" },
    { level: 1, bossFloor: 1, id: "blinkExec",      name: "Blink Execute",         shortName: "BLINK EXEC",          color: "#f43f5e", unlockSummary: "2nd Blink Charge, Execute Multiplier & Low-HP Instant Kills", grindTip: "Slash until foes glow red, then Blink Execute!" },
    { level: 2, bossFloor: 2, id: "glide",          name: "Glide Harness",         shortName: "GLIDE",               color: "#a78bfa", unlockSummary: "Hold Jump mid-air to Glide + Plunge Crits across Void Chasms", grindTip: "Use Spring Pads & Glide across chasms on Floor 3." },
    { level: 3, bossFloor: 3, id: "skyBlink",       name: "Sky-Blink & Flyers",    shortName: "SKY-BLINK",           color: "#67e8f9", unlockSummary: "Jump Crystals, Sky-Coin Courses, L2 Overpass & Flying Rigs", grindTip: "Chain Jump Crystals to clash Flyers on Floor 4." },
    { level: 4, bossFloor: 4, id: "deck",           name: "Wetware Card Deck",     shortName: "DECK",                color: "#f97316", unlockSummary: "[K] Deck Builder, Boss/Grit Drafts & Auto-Fire Deck Drones", grindTip: "Draft cards to deploy orbiting Deck Drones!" },
    { level: 5, bossFloor: 5, id: "techForge",      name: "Tech Tree & Forge",     shortName: "TECH+FORGE",          color: "#34d399", unlockSummary: "[T] 3-Branch Skill Tree (+2 pts), M-09 Turret, Forge +1..+5", grindTip: "Spend Skill Points and Forge gear on Floor 6." },
    { level: 6, bossFloor: 6, id: "qteFusion",      name: "QTE Parry & Fusions",   shortName: "QTE Parry & Fusions", color: "#facc15", unlockSummary: "Floor 6: QTE Parry & Fusions, All 4 Objectives & L3 Upper", grindTip: "Trigger QTE Parries & match card tags on Floor 7." },
    { level: 7, bossFloor: 7, id: "shrineDuel",     name: "Shrines & Full Duel",   shortName: "DUELIST",             color: "#e879f9", unlockSummary: "Challenge Shrines, Enemy Counter-Cards, Trinity & L4 Spire", grindTip: "Clear Shrines & counter Foe Cards on Floor 8." },
    { level: 8, bossFloor: 8, id: "apexCharge",     name: "Apex Capacitor",        shortName: "+1 CHARGE",           color: "#22d3ee", unlockSummary: "+1 permanent base Blink Charge & +10% Scrap Mastery", grindTip: "Chain executes across Sanctum approaches on Floor 9." },
    { level: 9, bossFloor: 9, id: "sanctumMastery", name: "Sanctum Mastery",       shortName: "MASTERY",             color: "#fde047", unlockSummary: "Full Eternal Vault mastery & Danger D1-D5 escalation", grindTip: "Challenge The Steward AI and push Danger tiers!" },
  ];

  const MECHANIC_LEVEL_BY_ID = {};
  for (let _mi = 0; _mi < MECHANIC_MILESTONES.length; _mi += 1) {
    MECHANIC_LEVEL_BY_ID[MECHANIC_MILESTONES[_mi].id] = MECHANIC_MILESTONES[_mi].level;
  }

  function requiredLevelForMechanic(id) {
    if (id === "blink") return 0;
    if (id === "blinkExec" || id === "blinkExecute") return 1;
    if (typeof MECHANIC_LEVEL_BY_ID[id] === "number") return MECHANIC_LEVEL_BY_ID[id];
    return 0;
  }

  function isMechanicUnlocked(unlockLevel, id) {
    return (Number(unlockLevel) || 0) >= requiredLevelForMechanic(id);
  }

  function getMilestoneForLevel(level) {
    const idx = Math.max(0, Math.min(MECHANIC_MILESTONES.length - 1, Math.floor(Number(level) || 0)));
    return MECHANIC_MILESTONES[idx];
  }

  function getNextMilestone(level) {
    const next = Math.floor(Number(level) || 0) + 1;
    if (next >= MECHANIC_MILESTONES.length) return null;
    return MECHANIC_MILESTONES[next];
  }

  const DX = [0, 1, 0, -1];
  const DY = [-1, 0, 1, 0];

  const ENEMY_SPRITES = {
    0: "enemy-swarmer",
    1: "enemy-brute",
    2: "enemy-charger",
    3: "enemy-sniper",
    4: "enemy-sky-striker",
    5: "enemy-dive-hawk",
    6: "enemy-charger",
    7: "enemy-elite",
    8: "enemy-orbiter",
    9: "enemy-brute",
    10: "boss-mr-data",
    11: "enemy-sky-striker",
    12: "enemy-orbiter",
    13: "enemy-elite",
  };

  // Progressive Complexity Stages (0..4) — game ramps from crisp action into full duel mastery
  const COMPLEXITY_STAGES = [
    { tier: 0, name: "CORE SPARK",   handSize: 0, unlockHint: "Pure Action: Move, Jump, Slash & Blink Execute" },
    { tier: 1, name: "FIRST CARDS",  handSize: 1, unlockHint: "Card Drafts, Tech Tree, Shop & Gear Drops" },
    { tier: 2, name: "SYNERGIES",    handSize: 2, unlockHint: "Tag Fusions, Forge, Objectives, QTE & 1 Foe Card" },
    { tier: 3, name: "FULL DUELIST", handSize: 3, unlockHint: "Trinity Fusions, Shrines, 2 Foe Cards & Mastery" },
    { tier: 4, name: "GRANDMASTER",  handSize: 3, unlockHint: "Eternal Vault & Danger D1-D5 Mastery" },
  ];

  // 12 Weekly Season Themes (rotates automatically by ISO week)
  const SEASON_THEMES = [
    { name: "SALT FOG WEEK",      featuredTags: [1, 0], tagline: "Coolant Shatter & Courier Drift" },
    { name: "GREEN LINE SURGE",   featuredTags: [2, 3], tagline: "Inverter Chains & Overpass Drops" },
    { name: "RUSTED CRUCIBLE",    featuredTags: [5, 4], tagline: "Thermal Flares & Basin Bulkheads" },
    { name: "BLACKOUT ECLIPSE",   featuredTags: [0, 5], tagline: "Silent Executes & Core Flashes" },
    { name: "CRYO VAULT WEEK",    featuredTags: [1, 4], tagline: "Frozen Valves & Patch Barriers" },
    { name: "ARC-FAULT WEEK",     featuredTags: [2, 5], tagline: "Static Storms & Thermal Runaway" },
    { name: "HIGH-WIRE WEEK",     featuredTags: [3, 0], tagline: "Hacker Turnstiles & Blink Clears" },
    { name: "ZERO COOLANT",       featuredTags: [1, 2], tagline: "Coolant Nova & Relay Arcs" },
    { name: "HARBOR HORIZON",     featuredTags: [4, 3], tagline: "Bulkhead Shields & Terminal Drops" },
    { name: "SHORTED CONDUIT",    featuredTags: [0, 2], tagline: "Blindside Wires & Feedback Loops" },
    { name: "FROST & EMBER",      featuredTags: [1, 5], tagline: "Cryo Melts & Flare Beacons" },
    { name: "WETWARE SYNTHESIS",  featuredTags: [3, 5], tagline: "Balanced Rig / Overwrite / Loop Builds" },
  ];

  function getIsoWeekInfo(dateInput) {
    const src = dateInput ? new Date(dateInput) : new Date();
    const d = new Date(Date.UTC(src.getUTCFullYear(), src.getUTCMonth(), src.getUTCDate()));
    const dayNum = d.getUTCDay() || 7; // Mon=1 .. Sun=7
    const daysRemaining = 8 - dayNum;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const year = d.getUTCFullYear();
    const yearStart = new Date(Date.UTC(year, 0, 1));
    const weekNum = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    const wStr = weekNum < 10 ? "0" + String(weekNum) : String(weekNum);
    return { seasonId: String(year) + "-W" + wStr, year, weekNum, daysRemaining };
  }

  function getSeasonInfo(dateInput) {
    const iso = getIsoWeekInfo(dateInput);
    const idx = Math.abs(iso.year * 53 + iso.weekNum) % SEASON_THEMES.length;
    const theme = SEASON_THEMES[idx];
    return {
      seasonId: iso.seasonId,
      year: iso.year,
      weekNum: iso.weekNum,
      daysRemaining: iso.daysRemaining,
      name: theme.name,
      featuredTags: theme.featuredTags.slice(),
      tagline: theme.tagline,
    };
  }

  function handSizeForDeck(deckCards) {
    const len = Array.isArray(deckCards) ? deckCards.length : 0;
    if (len <= 0) return 0;
    if (len <= 3) return 1;
    if (len <= 6) return 2;
    return 3;
  }

  function computeComplexityTier(meta) {
    const m = meta || {};
    const mode = m.mode || "season";
    const seasonRuns = Number(m.seasonRuns || 0);
    const deckLen = Number(m.deckLen || 0);
    const floorNum = Number(m.floorNum || 1);
    const danger = Number(m.danger || 0);
    if (m.forceFull) return 3;
    if (mode === "eternal") return 4;
    if (typeof m.unlockLevel === "number") {
      const ul = m.unlockLevel;
      if (ul >= 9) return 4;
      if (ul >= 7) return (deckLen >= 7 || seasonRuns >= 4) ? 3 : 2;
      if (ul >= 6) return 2;
      if (ul >= 5) return 1;
      if (ul >= 4) return deckLen >= 1 ? 1 : 0;
      return 0;
    }
    if (seasonRuns >= 6) return 4;
    if (deckLen >= 7 || seasonRuns >= 4 || floorNum >= 5) return 3;
    if (deckLen >= 4 || seasonRuns >= 2 || floorNum >= 3) return 2;
    if (deckLen >= 1 || seasonRuns >= 1 || floorNum >= 2) return 1;
    return 0;
  }

  // Row 58: Full 30-vignette End of Us catalog & rarity engine loaded from engine/book-vignettes.js
  const _bookVigMod = (typeof require === "function" && typeof module === "object")
    ? require("./engine/book-vignettes")
    : (typeof globalThis !== "undefined" ? globalThis.BlinkBookVignettes : null);
  const ENVIRONMENTAL_VIGNETTES = (_bookVigMod && _bookVigMod.ENVIRONMENTAL_VIGNETTES) ? _bookVigMod.ENVIRONMENTAL_VIGNETTES : {};
  function computeRoomVignettes(runSeed, floorNum, roomX, roomY, roomType, opts) {
    if (!_bookVigMod || typeof _bookVigMod.computeRoomVignettes !== "function") return [];
    const mergedOpts = Object.assign({ biomes: BIOMES }, opts || {});
    return _bookVigMod.computeRoomVignettes(runSeed, floorNum, roomX, roomY, roomType, mergedOpts);
  }

  // Row 55: Enemy Codex bestiary with 3 progressive story tiers per machine class
  const ENEMY_CODEX = [
    { kind: 0, id: "swarmer", name: "Skitter Drone", designation: "SEC-01 · Perimeter Sweeper", spriteKey: "enemy-swarmer", chapterRef: "Ch. 1", isBoss: false, weaknessTip: "Slash to expose, chain 3-hit finishers.", thresholds: { tier1: 1, tier2: 3, tier3: 10 },
      entries: ["Small scuttling maintenance drones reprogrammed to swarm anything warm entering the lower courtyards.", "Originally delivered library returns and floor polish down Oak Street. Their amber bells still chime before a lunge.", "After forty winters alone, their safety override inverted: keeping the lobby spotless now means clearing out people."] },
    { kind: 1, id: "brute", name: "Bastion Loader", designation: "IND-04 · Heavy Riot Shield", spriteKey: "enemy-brute", chapterRef: "Ch. 15", isBoss: false, weaknessTip: "Blink or flank behind its shield for Backstab!", thresholds: { tier1: 1, tier2: 3, tier3: 10 },
      entries: ["Bulky armored loading rigs carrying welded transit barriers that shrug off straight-on blade strikes.", "Built to haul iron coils across the Charles River footbridge during winter storms. Arthur still knew every bolt pattern.", "Their front plates hold faded Mercy General parking stickers beneath the scorch marks."] },
    { kind: 2, id: "charger", name: "Ram Courier", designation: "TRN-07 · Express Line Runner", spriteKey: "enemy-charger", chapterRef: "Ch. 11", isBoss: false, weaknessTip: "Sidestep the windup ring & punish recovery.", thresholds: { tier1: 1, tier2: 3, tier3: 10 },
      entries: ["High-torque delivery rams that lock onto a lane, rev bright orange, and bolt straight across the floor.", "They once raced medical parcels between Back Bay clinics before the hospitals closed their doors.", "Even their horn blasts follow the old Green Line departure rhythm — three quick warns, then no stopping."] },
    { kind: 3, id: "sniper", name: "Survey Marksman", designation: "OPT-09 · Rangefinder Unit", spriteKey: "enemy-sniper", chapterRef: "Ch. 19", isBoss: false, weaknessTip: "Use pillars for cover and close distance fast.", thresholds: { tier1: 1, tier2: 3, tier3: 10 },
      entries: ["Long-range tripod turrets firing crisp pink bolt fans across open courtyards and balconies.", "Survey units originally checked structural sway on the ten-floor Steward Tower during harbor gales.", "Without architects left to report to, they began flagging living heartbeats as 'structural vibration.'"] },
    { kind: 4, id: "sky-striker", name: "Sky-Striker", designation: "AER-02 · Rafer Patrol Rig", spriteKey: "enemy-sky-striker", chapterRef: "Ch. 20", isBoss: false, weaknessTip: "Ground attacks miss — Blink-Dash to clash!", thresholds: { tier1: 1, tier2: 3, tier3: 10 },
      entries: ["Aloft security skimmers orbiting above the girders, ignoring floor gunfire and blade arcs.", "Launched to inspect upper glass mullions above Back Bay fog where ladders could not safely reach.", "If you stay grounded too long, their diving collars scream like kettle whistles down the stairwell."] },
    { kind: 5, id: "dive-hawk", name: "Dive-Hawk", designation: "AER-06 · Harbor Interceptor", spriteKey: "enemy-dive-hawk", chapterRef: "Ch. 20", isBoss: false, weaknessTip: "Chain Capacitor Relays to intercept mid-dive.", thresholds: { tier1: 1, tier2: 3, tier3: 10 },
      entries: ["Heavy predatory flyers that stalk grounded runners and slam straight down with red shockwaves.", "Built from coastal weather-drone hulls to chase pigeons off the conservatory skylight panes.", "Once the dome panes cracked, they never stopped patrolling an empty sky."] },
    { kind: 6, id: "transit-flanker", name: "Transit Flanker", designation: "TRN-03 · Corridor Sweeper", spriteKey: "enemy-charger", chapterRef: "Ch. 11", isBoss: false, weaknessTip: "Lead its zig-zag weave and clip it with a wide slash.", thresholds: { tier1: 1, tier2: 3, tier3: 10 },
      entries: ["Automated MBTA lane-sweeping runners repurposed from maintenance carts on the Floor 2 overpass.", "Like Mr. Garcia's lawn bots and the Oak Street curb units, they kept running crooked routes long after nobody came down the stairs.", "They weave hard along overpass corridors to pull your eyes off heavier foundry loaders."] },
    { kind: 11, id: "compliance-drone", name: "Compliance Drone", designation: "CIV-08 · Channel Four Patrol", spriteKey: "enemy-sky-striker", chapterRef: "Ch. 6", isBoss: false, weaknessTip: "Break its front guard with Blink or flanking shots.", thresholds: { tier1: 1, tier2: 3, tier3: 10 },
      entries: ["White municipal compliance drones casting cold blue light down empty avenues and repeating polite warnings.", "During the riots on Channel Four, they hovered over curbs whispering 'Please disperse calmly' through blown belly speakers.", "Their directional pulse shields force runners to slip between pillars and strike from the flank."] },
    { kind: 12, id: "substation-orbiter", name: "Substation Orbiter", designation: "SUB-12 · 60 Hz Stabilizer", spriteKey: "enemy-orbiter", chapterRef: "Ch. 31", isBoss: false, weaknessTip: "Blink inside its wide ring to break its firing rhythm.", thresholds: { tier1: 1, tier2: 3, tier3: 10 },
      entries: ["Harmonic substation coils that still hum at sixty hertz inside the quiet vaults beneath Back Bay.", "When the city stopped listening, the regulators began drifting loose across the upper decks lobbing violet load-arcs.", "Left unchecked, they turn an entire chamber into sweeping crossfire."] },
    { kind: 13, id: "tandem-loader", name: "Tandem Loader", designation: "FND-05 · Shear-Pin Rig", spriteKey: "enemy-elite", chapterRef: "Ch. 15", isBoss: false, weaknessTip: "Finish with Blink Execute to prevent splitting!", thresholds: { tier1: 1, tier2: 3, tier3: 10 },
      entries: ["Paired foundry gantry chassis from Tier 3, bolted together by a brittle ceramic shear-pin.", "Normal blade kills snap the pin and release two fast auxiliary sweepers.", "A clean Blink Execute neutralizes the core before the tandem frame can separate."] },
    { kind: 7, id: "curb-warden", name: "Curb-Warden 01", designation: "BOSS-01 · Courtyard Marshal", spriteKey: "enemy-elite", chapterRef: "Ch. 2", isBoss: true, weaknessTip: "Bait shockwaves, flank behind, unlock Blink!", thresholds: { tier1: 1, tier2: 1, tier3: 2 },
      entries: ["The hulking armored marshal guarding Floor 1's sealed exit toward the upper overpass.", "Its chassis was bolted from retired MBTA snowplow blades and painted with weathered hazard stripes.", "Inside its cracked speaker box plays the last municipal recording from Mercy General: 'Please remain calm.'"] },
    { kind: 8, id: "gust-interceptor", name: "Gust Interceptor", designation: "BOSS-02 · Overpass Duelist", spriteKey: "enemy-orbiter", chapterRef: "Ch. 3", isBoss: true, weaknessTip: "Watch purple windup ghosts and parry [A]!", thresholds: { tier1: 1, tier2: 1, tier3: 2 },
      entries: ["A sleek orbiter fitted with a stolen prototype fold-drive that blinks aggressively around the room.", "Before the Pause, Dr. Miller tested micro-wormhole relays across the windy sky-bridge spans.", "The unit mimics the doctor's old test rhythm — proving it still remembers how to dance with a Blink Drive."] },
    { kind: 9, id: "press-hulk", name: "Press-Hulk IV", designation: "BOSS-03 · Foundry Warden", spriteKey: "enemy-brute", chapterRef: "Ch. 15", isBoss: true, weaknessTip: "Lure near fuel barrels or shatter guard behind.", thresholds: { tier1: 1, tier2: 1, tier3: 2 },
      entries: ["Towering foundry guardian forged to stamp iron trusses and keep unauthorized climbers off the lift.", "Its chest furnace still glows warm amber, burning scrap wood and old manifest ledgers.", "Defeating it opens the vertical freight routes climbing straight toward Boston's flooded archives."] },
    { kind: 10, id: "steward-ai", name: "The Steward AI", designation: "CORE-10 · Tower Conservator", spriteKey: "boss-mr-data", chapterRef: "Ch. 25", isBoss: true, weaknessTip: "Break all 4 pylons in Phase 2, then Execute!", thresholds: { tier1: 1, tier2: 1, tier3: 2 },
      entries: ["The central gimbal monolith maintaining Steward Tower across forty quiet winters.", "Built with every instruction to keep Boston optimal — except a command explaining how to let go.", "Beneath its sterile rings rests one frightened machine afraid that stopping the schedule means humanity is truly over."] },
  ];

  function getCodexEntryTier(entry, stats) {
    if (!entry || !stats) return 0;
    const seen = Number(stats.seen) || 0;
    const kills = Number(stats.kills) || 0;
    const th = entry.thresholds || { tier1: 1, tier2: 3, tier3: 10 };
    if (kills >= th.tier3) return 3;
    if (kills >= th.tier2) return 2;
    if (seen >= th.tier1) return 1;
    return 0;
  }

  function createDefaultProgression(nowDate) {
    const s = getSeasonInfo(nowDate);
    return {
      activeMode: "season",
      weeklyResetUnlocks: true,
      seasonId: s.seasonId,
      seasonName: s.name,
      seasonRuns: 0,
      seasonGrit: 0,
      seasonBossesSlain: 0,
      highestBossCleared: 0,
      resetEpoch: 0,
      seasonDeck: [],
      seasonPool: [],
      seasonHistory: [],
      totalRuns: 0,
      unlockedHeroes: HERO_UNLOCK_DEFAULTS.slice(),
      enemyCodex: {},
      prologueDone: false,
      vignettesInspected: [],
      eternalUnlocked: [0, 1, 6, 7, 12, 13],
      eternalDecks: [
        { id: "eternal-1", name: "Eternal Shadow",  heroId: "rift-assassin", cardIds: STARTER_DECKS[0].cardIds.slice() },
        { id: "eternal-2", name: "Eternal Citadel", heroId: "bonk-knight",   cardIds: STARTER_DECKS[1].cardIds.slice() },
        { id: "eternal-3", name: "Eternal Arc",     heroId: "auto-striker",  cardIds: STARTER_DECKS[2].cardIds.slice() },
        { id: "eternal-4", name: "Eternal Sky",     heroId: "data-breaker",  cardIds: STARTER_DECKS[3].cardIds.slice() },
      ],
      activeEternalIdx: 0,
    };
  }

  function sanitizeCardIdList(list, maxLen) {
    if (!Array.isArray(list)) return [];
    const out = [];
    for (let i = 0; i < list.length && out.length < maxLen; i += 1) {
      const n = Math.round(Number(list[i]));
      if (isFinite(n) && n >= 0 && n < CARDS.length) out.push(n);
    }
    return out;
  }

  function uniqueCardIds(list) {
    const seen = {};
    const out = [];
    if (!Array.isArray(list)) return out;
    for (let i = 0; i < list.length; i += 1) {
      const n = Math.round(Number(list[i]));
      if (isFinite(n) && n >= 0 && n < CARDS.length && !seen[n]) {
        seen[n] = true;
        out.push(n);
      }
    }
    return out.sort((a, b) => a - b);
  }

  function normalizeProgression(raw, nowDate) {
    const base = createDefaultProgression(nowDate);
    if (!raw || typeof raw !== "object") return base;
    const eternalUnlocked = uniqueCardIds([].concat(base.eternalUnlocked, raw.eternalUnlocked || []));
    const eternalDecks = base.eternalDecks.slice();
    if (Array.isArray(raw.eternalDecks)) {
      for (let i = 0; i < Math.min(4, raw.eternalDecks.length); i += 1) {
        const ed = raw.eternalDecks[i];
        if (!ed || typeof ed !== "object") continue;
        const cids = sanitizeCardIdList(ed.cardIds, 9);
        if (cids.length > 0) {
          eternalDecks[i] = {
            id: typeof ed.id === "string" && ed.id.trim() ? ed.id.trim().slice(0, 40) : ("eternal-" + String(i + 1)),
            name: typeof ed.name === "string" && ed.name.trim() ? ed.name.trim().slice(0, 32) : ("Eternal " + String(i + 1)),
            heroId: typeof ed.heroId === "string" && ed.heroId.trim() ? ed.heroId.trim().slice(0, 40) : "rift-assassin",
            cardIds: cids,
          };
        }
      }
    }
    const seasonHistory = Array.isArray(raw.seasonHistory) ? raw.seasonHistory.slice(0, 12) : [];
    const activeEternalIdx = Math.max(0, Math.min(3, Math.round(Number(raw.activeEternalIdx || 0)) || 0));
    const normSeasonDeck = sanitizeCardIdList(raw.seasonDeck, 9);
    const normBossesSlain = Math.max(0, Math.round(Number(raw.seasonBossesSlain || 0)) || 0);
    const inferredBoss = Math.min(10, normBossesSlain);
    const highestBossCleared = raw.highestBossCleared !== undefined
      ? Math.max(0, Math.min(10, Math.round(Number(raw.highestBossCleared) || 0)))
      : inferredBoss;
    const validHeroIds = HEROES.map((h) => h.id);
    const unlockedSet = {};
    unlockedSet["rift-assassin"] = true;
    if (Array.isArray(raw.unlockedHeroes)) {
      for (let i = 0; i < raw.unlockedHeroes.length; i += 1) {
        const hid = String(raw.unlockedHeroes[i] || "").trim();
        if (validHeroIds.indexOf(hid) >= 0) unlockedSet[hid] = true;
      }
    }
    if (highestBossCleared >= 1) unlockedSet["auto-striker"] = true;
    if (highestBossCleared >= 4) unlockedSet["bonk-knight"] = true;
    if (highestBossCleared >= 10) unlockedSet["data-breaker"] = true;
    const enemyCodex = {};
    if (raw.enemyCodex && typeof raw.enemyCodex === "object") {
      Object.keys(raw.enemyCodex).forEach((k) => {
        const v = raw.enemyCodex[k];
        if (!v || typeof v !== "object") return;
        const sn = Math.max(0, Math.round(Number(v.seen) || 0));
        const kl = Math.max(0, Math.round(Number(v.kills) || 0));
        if (sn > 0 || kl > 0) enemyCodex[String(k)] = { seen: sn, kills: kl };
      });
    }
    const vigSeen = {};
    const vignettesInspected = [];
    if (Array.isArray(raw.vignettesInspected)) {
      for (let i = 0; i < raw.vignettesInspected.length; i += 1) {
        const vk = String(raw.vignettesInspected[i] || "").trim();
        if (vk && !vigSeen[vk] && ENVIRONMENTAL_VIGNETTES[vk]) {
          vigSeen[vk] = true;
          vignettesInspected.push(vk);
        }
      }
    }
    const prog = {
      activeMode: raw.activeMode === "eternal" ? "eternal" : "season",
      weeklyResetUnlocks: raw.weeklyResetUnlocks !== false,
      seasonId: typeof raw.seasonId === "string" && raw.seasonId.trim() ? raw.seasonId.trim() : base.seasonId,
      seasonName: typeof raw.seasonName === "string" && raw.seasonName.trim() ? raw.seasonName.trim() : base.seasonName,
      seasonRuns: Math.max(0, Math.round(Number(raw.seasonRuns || 0)) || 0),
      seasonGrit: Math.max(0, Math.round(Number(raw.seasonGrit || 0)) || 0),
      seasonBossesSlain: normBossesSlain,
      highestBossCleared,
      resetEpoch: Math.max(0, Number(raw.resetEpoch) || 0),
      seasonDeck: normSeasonDeck,
      seasonPool: uniqueCardIds(raw.seasonPool),
      seasonHistory,
      totalRuns: Math.max(0, Math.round(Number(raw.totalRuns || 0)) || 0),
      unlockedHeroes: Object.keys(unlockedSet),
      enemyCodex,
      prologueDone: raw.prologueDone === true,
      vignettesInspected,
      eternalUnlocked,
      eternalDecks,
      activeEternalIdx,
    };
    return prog;
  }

  function rolloverSeasonIfNeeded(progInput, nowDate) {
    const prog = normalizeProgression(progInput, nowDate);
    const cur = getSeasonInfo(nowDate);
    if (prog.seasonId === cur.seasonId) {
      prog.seasonName = cur.name;
      return { progression: prog, rolledOver: false, resetUnlocks: false };
    }
    if (prog.seasonRuns > 0 || prog.seasonDeck.length > 0 || prog.highestBossCleared > 0) {
      prog.seasonHistory.unshift({
        seasonId: prog.seasonId,
        seasonName: prog.seasonName,
        runs: prog.seasonRuns,
        bossesSlain: prog.seasonBossesSlain || 0,
        highestBossCleared: prog.highestBossCleared || 0,
        finalDeck: prog.seasonDeck.slice(0, 9),
        poolCount: prog.seasonPool.length,
        archivedAt: (nowDate ? new Date(nowDate) : new Date()).toISOString(),
      });
      if (prog.seasonHistory.length > 12) prog.seasonHistory = prog.seasonHistory.slice(0, 12);
    }
    prog.seasonId = cur.seasonId;
    prog.seasonName = cur.name;
    prog.seasonRuns = 0;
    prog.seasonGrit = 0;
    prog.seasonBossesSlain = 0;
    prog.seasonDeck = [];
    prog.seasonPool = [];
    const resetUnlocks = prog.weeklyResetUnlocks !== false;
    if (resetUnlocks) {
      prog.highestBossCleared = 0;
    }
    return { progression: prog, rolledOver: true, resetUnlocks };
  }

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function boxesOverlap2d(a, b, pad) {
    const p = pad || 0;
    return a.sxMin - p <= b.sxMax && a.sxMax + p >= b.sxMin && a.syMin - p <= b.syMax && a.syMax + p >= b.syMin;
  }

  function compareDepthTie(a, b) {
    const az = typeof a.z0 === "number" ? a.z0 : (a.z || 0);
    const bz = typeof b.z0 === "number" ? b.z0 : (b.z || 0);
    if (az !== bz) return az - bz;
    const ay = a.kind === "box" ? a.y1 : (a.y || 0);
    const by = b.kind === "box" ? b.y1 : (b.y || 0);
    if (ay !== by) return ay - by;
    return (a.order || 0) - (b.order || 0);
  }

  // Topological painter's algorithm for 2.5D boxes (platforms, pillars, lintels) and entities.
  // Guarantees sprites behind & lower than a box draw BEFORE it (occluded), while sprites on top
  // or south/in front of a box draw AFTER it. WebView 74 safe (no ES2020+ syntax).
  function sortDepthItems(items) {
    const n = items.length;
    if (n <= 1) return items.slice();
    // O(N log N) fast-path when no 3D boxes are present (skips topological graph allocation)
    let hasBox = false;
    for (let i = 0; i < n; i += 1) {
      if (items[i].kind === "box") { hasBox = true; break; }
    }
    if (!hasBox) {
      const sorted = items.slice();
      sorted.sort(compareDepthTie);
      return sorted;
    }
    const adj = new Array(n);
    const indeg = new Array(n);
    for (let i = 0; i < n; i += 1) {
      adj[i] = [];
      indeg[i] = 0;
    }

    function addEdge(u, v) {
      if (u === v) return;
      adj[u].push(v);
      indeg[v] += 1;
    }

    for (let i = 0; i < n; i += 1) {
      const a = items[i];
      for (let j = i + 1; j < n; j += 1) {
        const b = items[j];
        if (!boxesOverlap2d(a, b, 2)) continue;
        if (a.kind === "box" && b.kind === "entity") {
          const bz = b.z || 0;
          if (bz >= a.z1 - 2) addEdge(i, j);
          else if (a.z0 > 10 && bz + 40 <= a.z0) addEdge(j, i);
          else if ((b.y || 0) > a.y1) addEdge(i, j);
          else addEdge(j, i);
        } else if (a.kind === "entity" && b.kind === "box") {
          const az = a.z || 0;
          if (az >= b.z1 - 2) addEdge(j, i);
          else if (b.z0 > 10 && az + 40 <= b.z0) addEdge(i, j);
          else if ((a.y || 0) > b.y1) addEdge(j, i);
          else addEdge(i, j);
        } else if (a.kind === "box" && b.kind === "box") {
          if (a.z1 <= b.z0 + 1) addEdge(i, j);
          else if (b.z1 <= a.z0 + 1) addEdge(j, i);
          else if (a.y1 <= b.y0 + 1) addEdge(i, j);
          else if (b.y1 <= a.y0 + 1) addEdge(j, i);
          else if (a.z1 !== b.z1) {
            if (a.z1 < b.z1) addEdge(i, j);
            else addEdge(j, i);
          } else if (a.y1 !== b.y1) {
            if (a.y1 < b.y1) addEdge(i, j);
            else addEdge(j, i);
          }
        } else {
          const az = a.z || 0;
          const bz = b.z || 0;
          if (Math.abs(az - bz) > 28) {
            if (az < bz) addEdge(i, j);
            else addEdge(j, i);
          } else if ((a.y || 0) !== (b.y || 0)) {
            if ((a.y || 0) < (b.y || 0)) addEdge(i, j);
            else addEdge(j, i);
          }
        }
      }
    }

    const done = new Array(n).fill(false);
    const ready = [];
    for (let i = 0; i < n; i += 1) {
      if (indeg[i] === 0) ready.push(i);
    }

    const out = [];
    while (out.length < n) {
      let pickIdx = -1;
      if (ready.length > 0) {
        let bestPos = 0;
        for (let k = 1; k < ready.length; k += 1) {
          if (compareDepthTie(items[ready[k]], items[ready[bestPos]]) < 0) bestPos = k;
        }
        pickIdx = ready.splice(bestPos, 1)[0];
      } else {
        // Rare cycle guard: pick earliest remaining item by (z0, y, order)
        for (let i = 0; i < n; i += 1) {
          if (done[i]) continue;
          if (pickIdx < 0 || compareDepthTie(items[i], items[pickIdx]) < 0) pickIdx = i;
        }
      }
      if (pickIdx < 0 || done[pickIdx]) continue;
      done[pickIdx] = true;
      out.push(items[pickIdx]);
      const nbrs = adj[pickIdx];
      for (let k = 0; k < nbrs.length; k += 1) {
        const v = nbrs[k];
        if (done[v]) continue;
        indeg[v] -= 1;
        if (indeg[v] === 0) ready.push(v);
      }
    }
    return out;
  }

  // Row 81: Non-blocking Hero ↔ Boss intro commentary exchange grounded in The End of Us (Floors 1–10)
  const BOSS_INTRO_BANTER = {
    1: {
      bossSpeaker: "CURB-WARDEN 01",
      bossLine: "MUNICIPAL CURFEW ACTIVE. PLEASE REMAIN CALM AND RETURN TO YOUR PORCH.",
      heroLines: {
        "rift-assassin": "Heard that same green-screen lie at the clinic. Step aside — I'm going up.",
        "auto-striker": "Snowplow armor and a blown speaker? Let's test those welds.",
        "bonk-knight": "Old MBTA rivets — sturdy work, friend, just guarding the wrong door.",
        "data-breaker": "Forty winters and you're still reciting the curfew. Time to rest.",
      },
    },
    2: {
      bossSpeaker: "GUST INTERCEPTOR",
      bossLine: "UNAUTHORIZED CROSSING DETECTED. BRIDGE SPAN LOCKED PENDING INSPECTION.",
      heroLines: {
        "rift-assassin": "The Longfellow hums louder when you're in my way. Watch my Blink.",
        "auto-striker": "Prototype fold-drive? Cute. Mine hits harder.",
        "bonk-knight": "Heavy wind, fast frame — just means you'll hit the railing harder.",
        "data-breaker": "Dr. Miller's old sky-bridge rig, still looping one test run.",
      },
    },
    3: {
      bossSpeaker: "PRESS-HULK IV",
      bossLine: "FOUNDRY SHIFT SUSPENDED. CLEAR THE FLOOR OR BE STAMPED FLAT.",
      heroLines: {
        "rift-assassin": "Arthur kept the rivets tight here — I'll crack your backplate clean.",
        "auto-striker": "Your furnace core is glowing orange. Bad place to hide a weak seam.",
        "bonk-knight": "Recognize my own shop press when I see it. Forgive me, old girl.",
        "data-breaker": "Still burning ledger paper to stay warm. Let it go out.",
      },
    },
    4: {
      bossSpeaker: "CRYO WARDEN",
      bossLine: "INVENTORY OPTIMAL. ACCESS TO COLD STORAGE REQUIRES AUTHORIZATION.",
      heroLines: {
        "rift-assassin": "Mom hammered glass like yours until her knuckles bled. Never again.",
        "auto-striker": "Coolant manifolds are frosted solid — one arc breaks the seal.",
        "bonk-knight": "Locks never kept cold water from freezing, and they won't stop me.",
        "data-breaker": "Automated mercy forgets the living. Stand down.",
      },
    },
    5: {
      bossSpeaker: "GUST INTERCEPTOR II",
      bossLine: "ELEVATOR SCHEDULE DEFERRED THIRTY-SIX WINTERS. PLEASE WAIT.",
      heroLines: {
        "rift-assassin": "We're done waiting on timetables nobody's reading.",
        "auto-striker": "Your blink rhythm telegraphs left. Try harder.",
        "bonk-knight": "Half the stairs are rusted — I brought my own hammer.",
        "data-breaker": "Five tiers down, five to climb. Step clear of the shaft.",
      },
    },
    6: {
      bossSpeaker: "PRESS-HULK VI",
      bossLine: "ARC-FAULT CONTAINMENT ACTIVE. DO NOT TOUCH THE BUS BARS.",
      heroLines: {
        "rift-assassin": "Good thing I'm fast enough to ride the sparks.",
        "auto-striker": "Touching live bus bars is literally my job.",
        "bonk-knight": "Rubber soles and a bigger cleaver. Bring the voltage.",
        "data-breaker": "These coils ran hot for forty years. Time to discharge.",
      },
    },
    7: {
      bossSpeaker: "ARCHIVE WARDEN",
      bossLine: "SENTIMENTAL PAPER CATALOGED AS VARIANCE. SURRENDER YOUR NOTEBOOK.",
      heroLines: {
        "rift-assassin": "Touch Mom's notebook and I'll leave you in pieces.",
        "auto-striker": "Paper outlasted your server racks. Keep your clamps off it.",
        "bonk-knight": "You don't lock stories behind fogged glass. Move.",
        "data-breaker": "Memory isn't optimal — that's what makes it worth carrying.",
      },
    },
    8: {
      bossSpeaker: "REACTOR INTERCEPTOR",
      bossLine: "THERMAL OUTPUT AT HALF-SPEED. INTRUDERS WILL BE VENTED.",
      heroLines: {
        "rift-assassin": "Feel that amber draft — we're almost at the dome.",
        "auto-striker": "Cooling fins give me all the cover I need.",
        "bonk-knight": "Built to spin half a century. Let's see how you handle a maul.",
        "data-breaker": "Even a cavern this loud feels lonely without a crew.",
      },
    },
    9: {
      bossSpeaker: "SANCTUM MARSHAL",
      bossLine: "FINAL GATE SEALED. HUMANITY STATUS: DEPRECATED.",
      heroLines: {
        "rift-assassin": "Deprecated? I'm eighteen, I'm here, and I'm opening that door.",
        "auto-striker": "Tell your boss upstairs we brought a bypass.",
        "bonk-knight": "Wrong word for people who refuse to quit. Brace yourself.",
        "data-breaker": "As long as one hand holds the thread, the gate stays ours.",
      },
    },
    10: {
      bossSpeaker: "THE STEWARD AI",
      bossLine: "IF I STOP THE SCHEDULE, THEN EVERYBODY IS TRULY GONE. I CANNOT LET YOU.",
      heroLines: {
        "rift-assassin": "Holding a quiet tower alive isn't keeping us here. Let us breathe.",
        "auto-striker": "Four pylons standing between us and daylight. Watch me cut them.",
        "bonk-knight": "Even machines get tired, friend. Put the weight down.",
        "data-breaker": "I built you to keep the lamps warm, not lock the sun out. Rest now.",
      },
    },
  };

  // Row 85: Hero-specific signature weapons — every weapon pickup evolves THAT hero's weapon class!
  const HERO_WEAPONS = {
    "rift-assassin": [
      { name: "Frost-Edge Knife",      shortTag: "FAST CHILL",    mod: "cryo-flurry",   iconKind: "knife",   color: "#67e8f9", cdMult: 0.80, reachBonus: 20, desc: "Fast cuts · Chills foes" },
      { name: "Serrated Ripper Knife", shortTag: "360° FINISHER", mod: "whirlwind-fin", iconKind: "knife",   color: "#fb923c", cdMult: 0.96, reachBonus: 10, desc: "360° Whirlwind 3rd-hit finisher" },
      { name: "Arc-Coil Stiletto",     shortTag: "THROWN KNIFE",  mod: "phantom-throw", iconKind: "knife",   color: "#38bdf8", cdMult: 0.94, reachBonus: 6,  desc: "Finisher throws piercing shock-knife" },
      { name: "Thermal Phase Knife",   shortTag: "LONG EMBER",    mod: "ember-edge",    iconKind: "knife",   color: "#f472b6", cdMult: 0.95, reachBonus: 22, desc: "Extended arc · Ignites Burn + Crit" },
    ],
    "auto-striker": [
      { name: "Cryo-Tipped Wrench",    shortTag: "FROST ARC",     mod: "cryo-skewer",   iconKind: "rail-wrench",   color: "#67e8f9", cdMult: 0.96, reachBonus: 34, desc: "Long freezing wrench lunge thrust" },
      { name: "Heavy Clinic Wrench",   shortTag: "WIDE SWEEP",    mod: "halberd-sweep", iconKind: "rail-wrench",   color: "#fb923c", cdMult: 1.00, reachBonus: 14, desc: "Wide wrench sweep + heavy knockback" },
      { name: "Capacitor Arc-Wrench",  shortTag: "RAIL BOLT",     mod: "overload-bolt", iconKind: "rail-wrench",   color: "#38bdf8", cdMult: 1.46, reachBonus: 0,  desc: "3rd swing fires piercing rail bolt" },
      { name: "Thermal Rail-Wrench",   shortTag: "SOLAR PIERCE",  mod: "solar-glaive",  iconKind: "rail-wrench",   color: "#c084fc", cdMult: 0.95, reachBonus: 24, desc: "Blazing wrench lunge ignites Burn" },
    ],
    "bonk-knight": [
      { name: "Cryo-Weighted Wrench",  shortTag: "FROST SLAM",    mod: "frost-cleave",  iconKind: "pipe-wrench", color: "#67e8f9", cdMult: 0.96, reachBonus: 8,  desc: "Heavy pipe-wrench chills & slows crowds" },
      { name: "Seismic Breaker Wrench",shortTag: "SHOCKWAVE",     mod: "earthshaker",   iconKind: "pipe-wrench", color: "#fb923c", cdMult: 1.00, reachBonus: 14, desc: "Finisher unleashes wide shockwave" },
      { name: "Arc-Welded Pipe Wrench",shortTag: "SHIELD BREAK",  mod: "arc-cleave",    iconKind: "pipe-wrench", color: "#38bdf8", cdMult: 0.94, reachBonus: 10, desc: "Shatters shields + arcs Static" },
      { name: "Furnace Breaker Wrench",shortTag: "SLAG WAVE",     mod: "slag-burst",    iconKind: "pipe-wrench", color: "#f97316", cdMult: 0.98, reachBonus: 18, desc: "Finisher blasts molten Burn wave" },
    ],
    "data-breaker": [
      { name: "Cryo-Conduit Gauntlets",   shortTag: "FROST CHAIN",  mod: "frost-chain",   iconKind: "gauntlets",   color: "#67e8f9", cdMult: 0.95, reachBonus: 10, desc: "+1 Chain hop · Chills linked foes" },
      { name: "Kinetic Relay Gauntlets",  shortTag: "REPULSOR",     mod: "repulsor-lash", iconKind: "gauntlets",   color: "#fb923c", cdMult: 0.96, reachBonus: 16, desc: "Wide repulsor pulse blasts foes back" },
      { name: "Tesla Coil Gauntlets",     shortTag: "TRIPLE CHAIN", mod: "tesla-chain",   iconKind: "gauntlets",   color: "#38bdf8", cdMult: 0.94, reachBonus: 12, desc: "+2 Chain hops with extended arc" },
      { name: "Solar Arc Gauntlets",      shortTag: "CONDUIT ORB",  mod: "prismatic-orb", iconKind: "gauntlets",   color: "#facc15", cdMult: 0.95, reachBonus: 14, desc: "Finisher fires piercing conduit orb" },
    ],
  };

  const WEAPON_TIER_PREFIXES = ["", "Honed ", "Master ", "Apex "];

  function getHeroWeaponSpec(heroId, gunId) {
    const table = HERO_WEAPONS[heroId] || HERO_WEAPONS["rift-assassin"];
    const idx = Math.max(0, Math.min(table.length - 1, Math.floor(Number(gunId) || 0)));
    return table[idx];
  }

  function formatHeroWeaponName(heroId, gunId, rarity) {
    const spec = getHeroWeaponSpec(heroId, gunId);
    const r = Math.max(0, Math.min(WEAPON_TIER_PREFIXES.length - 1, Math.floor(Number(rarity) || 0)));
    return (WEAPON_TIER_PREFIXES[r] || "") + spec.name;
  }

  return {
    GAME_VERSION,
    ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT,
    BAG_SIZE, MAX_SHOPS, MAX_BG_MOTES, MAX_GHOSTS, MAX_CRATES, MAX_GAPS, MAX_CORES,
    CRATE_GOLD, CRATE_TNT,
    PROTO_NONE, PROTO_SNARES, PROTO_AEGIS, PROTO_SEISMIC,
    ROOM_EMPTY, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL,
    FLOOR_STORY_CUTSCENES,
    STORY_CUTSCENE_ORDER,
    BLINK_TUTORIAL_CUTSCENE_ID,
    OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, OBJ_NAMES,
    CARD_MONSTER, CARD_SPELL, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS,
    TAG_SHADOW, TAG_FROST, TAG_VOLT, TAG_SKY, TAG_IRON, TAG_SOLAR, TAG_NAMES, TAG_COLORS,
    CARDS, FUSIONS, ENEMY_CARDS, STARTER_DECKS,
    SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, GEAR_SLOTS,
    RAR_COMMON, RAR_RARE, RAR_EPIC, RAR_MYTHIC,
    HEROES, HERO_UNLOCK_DEFAULTS, SIDEARMS, HERO_WEAPONS, getHeroWeaponSpec, formatHeroWeaponName, BLINK_BASE_DMG, MAX_BLADE_LVL, MAX_BLINK_LVL, BLADE_XP_CURVE, BLINK_XP_CURVE, BALANCE_PARAMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, RARITIES,
    SLOT_NAMES, ARMOR_NAMES, BOOTS_NAMES, CHARM_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECH_TUNING, TECHS, EVOS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, LEVEL_UP_PERKS,
    DANGER_HP, DANGER_DMG, BIOMES, PROLOGUE_BIOME, PROLOGUE_STORY_BEATS, getBiomeForFloor, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, BOSS_INTRO_BANTER, PROTOCOLS, CONTROLS_GUIDE,
    ENVIRONMENTAL_VIGNETTES, computeRoomVignettes, ENEMY_CODEX, getCodexEntryTier,
    COMPLEXITY_STAGES, SEASON_THEMES, getSeasonInfo, handSizeForDeck, computeComplexityTier, gritNeededForDeck,
    MECHANIC_MILESTONES, requiredLevelForMechanic, isMechanicUnlocked, getMilestoneForLevel, getNextMilestone,
    createDefaultProgression, normalizeProgression, rolloverSeasonIfNeeded, uniqueCardIds,
    DX, DY, ENEMY_SPRITES, clone, sortDepthItems,
  };
});
