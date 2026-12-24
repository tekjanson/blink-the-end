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

  const ROOM_W = 2040;
  const ROOM_H = 1140;
  const VIEW_W = 1360;
  const VIEW_H = 760;
  const DOOR_W = 188;
  const WALL_T = 48;
  const WALL_DEPTH = 56;
  const GRID_SZ = 7;
  const GRID_LAYERS = 3;
  const DOOR_UP = 16;
  const DOOR_DOWN = 32;
  const LAYER_NAMES = ["L1 GROUND", "L2 UPPER", "L3 SPIRE"];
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

  const HEROES = [
    { id: "rift-assassin", name: "Drift Runner (Marcy)",      hp: 84, speed: 342, armor: 0, startGun: 0, spriteKey: "hero-glass-phantom", color: "#38bdf8", traitName: "Backstab Flow", traitIcon: "dagger", traitDesc: "+15% Execute dmg from behind & starts rooms with FLOW x1" },
    { id: "bonk-knight",   name: "Hull Breacher (Arthur)",    hp: 98, speed: 322, armor: 2, startGun: 1, spriteKey: "hero-bonk-knight",   color: "#f97316", traitName: "Juggernaut",    traitIcon: "shield", traitDesc: "+25% Armor from gear & Wall-Slams grant +8 Shield" },
    { id: "auto-striker",  name: "Fault Tracer (Lexi)",       hp: 80, speed: 352, armor: 0, startGun: 2, spriteKey: "hero-auto-striker",  color: "#a855f7", traitName: "Lock-On",       traitIcon: "bolt",   traitDesc: "Every 3rd shot Exposes target & +10% speed while firing" },
    { id: "data-breaker",  name: "Arc Weaver (Dr. Miller)",   hp: 90, speed: 338, armor: 1, startGun: 3, spriteKey: "hero-data-breaker",  color: "#facc15", traitName: "Elementalist",  traitIcon: "spark",  traitDesc: "+20% Cryo/Static/Burn damage & +15% Scrap Find" },
  ];

  const SIDEARMS = [
    { id: 0, name: "Cryo Valve",        dmg: 14, cd: 0.52, proj: 1, spread: 0.04, speed: 880,  range: 620, pierce: 0, price: 44, role: "CHILLS -> SHATTER",          color: "#67e8f9", spriteKey: "weapon-frost-needle" },
    { id: 1, name: "Pneumatic Scatter", dmg: 7,  cd: 0.82, proj: 4, spread: 0.42, speed: 740,  range: 420, pierce: 0, price: 52, role: "KNOCKBACK -> WALL SLAM",     color: "#fb923c", spriteKey: "weapon-scatter-cannon" },
    { id: 2, name: "Arc Driver",        dmg: 16, cd: 0.62, proj: 1, spread: 0,    speed: 920,  range: 580, pierce: 2, price: 58, role: "STATIC -> TESLA CHAIN",      color: "#38bdf8", spriteKey: "weapon-arc-tesla" },
    { id: 3, name: "Rail Cutter",       dmg: 28, cd: 1.06, proj: 1, spread: 0,    speed: 1080, range: 820, pierce: 5, price: 72, role: "CRIT -> SOLAR FLARE",        color: "#c084fc", spriteKey: "weapon-plasma-railgun" },
  ];

  const BLINK_BASE_DMG = [32, 38, 45, 54, 65];

  const BALANCE_PARAMS = {
    floorHpBase: 1.24,
    floorDmgBase: 1.11,
    execBaseMult: 2.15,
    blinkBaseCd: 1.60,
    roomClearHeal: 0,
    execKillHeal: 0,
    failedExecStumbleDur: 0.45,
    failedExecVulnMult: 1.35,
    blinkTransitInvuln: 0.14,
    blinkKillInvuln: 0.36,
    hurtInvuln: 0.42,
    enemyBase: {
      swarmer: { hp: 64, dmg: 15 },
      brute: { hp: 148, dmg: 24 },
      charger: { hp: 98, dmg: 20 },
      sniper: { hp: 74, dmg: 18 },
      skyStriker: { hp: 70, dmg: 17, cruiseZ: 124 },
      diveHawk: { hp: 102, dmg: 22, cruiseZ: 148 },
      bossBase: 440,
      bossStep: 135,
      bossDmg: 25,
      finalBossHp: 3400,
      finalBossDmg: 30,
    },
    cardEconomy: {
      gritByDeckSize: [2, 3, 3, 4, 4, 4, 5, 5, 5],
      minRoomsForGrit: 1,
      minKillsForGrit: 3,
      bossDraftReward: 1,
      maxDraftsPerRun: 2,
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

  const SLOT_NAMES = ["SIDEARM", "ARMOR", "BOOTS", "CHARM"];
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
    { id: 0,  branch: 0, tier: 0, name: "Long Lunge",        badge: "PHANTOM T1", iconKey: "reach",   line1: "+" + TECH_TUNING.shadowReachRange + "px Blink range",            line2: "+" + TECH_TUNING.shadowReachExecPct + "% Exec (+" + TECH_TUNING.shadowReachFlowPct + "%/FLOW)", plainDesc: "Extends horizontal Blink dash reach and sharpens Execute output." },
    { id: 1,  branch: 0, tier: 1, name: "Safe Recoil",       badge: "PHANTOM T2", iconKey: "bounce",  line1: "Safe bounce & stun on Exec miss", line2: "No Stumble + Chilling Decoy", plainDesc: "Eliminates stumble window on early Blink; bounces safely with stun." },
    { id: 2,  branch: 0, tier: 2, name: "Kinetic Loop",      badge: "PHANTOM T3", iconKey: "flow",    line1: "+1 Charge, -20% CD, FLOW x8",  line2: "Full refill on Exec kill", plainDesc: "Refunds Blink charge on clean Executes to chain through rooms." },
    { id: 3,  branch: 0, tier: 3, name: "Cascade Fault",     badge: "PHANTOM T4", iconKey: "reaper",  line1: "Exec kill Exposes nearby",     line2: TECH_TUNING.mastery4Mult + "x Branch Mastery (" + TECH_TUNING.mastery3Mult + "x at 3)", plainDesc: "Chain execution propagates a diagnostic Expose to nearby frames." },
    { id: 4,  branch: 1, tier: 0, name: "Updraft Rig",       badge: "SKY T1",     iconKey: "wings",   line1: "+18% Jump height",             line2: "+25% Glide speed", plainDesc: "Boosts vertical launch from floor vents and stabilizes glides." },
    { id: 5,  branch: 1, tier: 1, name: "Drop Fracture",     badge: "SKY T2",     iconKey: "meteor",  line1: "Landing (z>=45) shockwave",    line2: "30+ DMG + Exposes foes", plainDesc: "Downward landings crack red leaks open across nearby chassis." },
    { id: 6,  branch: 1, tier: 2, name: "Shockwave Slam",    badge: "SKY T3",     iconKey: "gust",    line1: "+75% KB & Domino Wall-Slam",   line2: "145px chain shockwave", plainDesc: "Aerial slams knock hijacked rigs into concrete walls in chains." },
    { id: 7,  branch: 1, tier: 3, name: "High-Wire Mastery", badge: "SKY T4",     iconKey: "crown",   line1: "+35% Air DMG & Obj speed",     line2: TECH_TUNING.mastery4Mult + "x Branch Mastery (" + TECH_TUNING.mastery3Mult + "x at 3)", plainDesc: "Extends hang-time control and speeds up hacker-locked relays." },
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
    { step: 1, icon: "slash", title: "CHIP & AVOID",       desc: "Hijacked war machines stay live — chip them down or slip past!" },
    { step: 2, icon: "blood", title: "SPOT THE RED LEAK",  desc: "Flashing RED + dripping leak = guaranteed Execute!" },
    { step: 3, icon: "blink", title: "BLINK & RELAY JUMP", desc: "Hold BLINK to Execute, chain Capacitor Relays, or clear hacker puzzles!" },
  ];

  const DANGER_HP = [1.00, 1.22, 1.48, 1.78, 2.14, 2.58];
  const DANGER_DMG = [0.90, 1.08, 1.28, 1.52, 1.80, 2.12];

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
    { id: 6,  type: 1, tag: 0, iconCol: 0, iconRow: 1, name: "Blink Overclock", shortDesc: "+1 Charge, +90px, -25% CD",   triggerDesc: "Active all room" },
    { id: 7,  type: 1, tag: 1, iconCol: 1, iconRow: 1, name: "Cryo Manifold",   shortDesc: "All hits chill -> Shatter",   triggerDesc: "Active all room" },
    { id: 8,  type: 1, tag: 2, iconCol: 2, iconRow: 1, name: "Inverter Twin",   shortDesc: "+30% Sidearm & +1 pierce",    triggerDesc: "Active all room" },
    { id: 9,  type: 1, tag: 3, iconCol: 3, iconRow: 1, name: "Harbor Updraft",  shortDesc: "+25% Glide & +30% Obj spd",   triggerDesc: "Active all room" },
    { id: 10, type: 1, tag: 4, iconCol: 4, iconRow: 1, name: "Bulkhead Ward",   shortDesc: "+28 Room Shield & +2 ARM",    triggerDesc: "Refreshes each room" },
    { id: 11, type: 1, tag: 5, iconCol: 5, iconRow: 1, name: "Thermal Execute", shortDesc: "FLOW x2, +25% Exec & Burn",   triggerDesc: "Active all room" },
    // Traps / Hacker Loops (Row 2)
    { id: 12, type: 2, tag: 0, iconCol: 0, iconRow: 2, name: "Blindside Wire",  shortDesc: "On Exec: AoE + Expose",       triggerDesc: "Re-arms every 8s" },
    { id: 13, type: 2, tag: 1, iconCol: 1, iconRow: 2, name: "Frost Valve",     shortDesc: "Foe <140px: Freeze & Expose", triggerDesc: "Re-arms every 8s" },
    { id: 14, type: 2, tag: 2, iconCol: 2, iconRow: 2, name: "Feedback Loop",   shortDesc: "On Hit/QTE: Reflect wave",    triggerDesc: "Re-arms every 8s" },
    { id: 15, type: 2, tag: 3, iconCol: 3, iconRow: 2, name: "Turnstile Pad",   shortDesc: "On Land: Shockwave + Expose", triggerDesc: "Re-arms every 8s" },
    { id: 16, type: 2, tag: 4, iconCol: 4, iconRow: 2, name: "Patch Barrier",   shortDesc: "HP<65%: +25 Shield & stun",   triggerDesc: "Re-arms every 8s" },
    { id: 17, type: 2, tag: 5, iconCol: 5, iconRow: 2, name: "Short Circuit",   shortDesc: "Obj>=50%/P2: Solar + Burn",   triggerDesc: "Re-arms every 8s" },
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
    { floor: 1,  shortName: "F1: COURTYARDS",   fullName: "FLOOR 1: STALLED COURTYARDS",    floorTint: "rgb(112,116,122)", accent: "#f97316", moteColor: "#fde047", skyTop: "#1e293b", skyMid: "#334155", skyBot: "#94a3b8", islandRim: "#5eead4", gemColor: "#facc15" },
    { floor: 2,  shortName: "F2: OVERPASS",     fullName: "FLOOR 2: SKY-BRIDGE OVERPASS",   floorTint: "rgb(96,120,136)",  accent: "#38bdf8", moteColor: "#bae6fd", skyTop: "#0f172a", skyMid: "#334155", skyBot: "#64748b", islandRim: "#5eead4", gemColor: "#f59e0b" },
    { floor: 3,  shortName: "F3: FOUNDRY",      fullName: "FLOOR 3: RUSTED FOUNDRY",        floorTint: "rgb(122,94,86)",   accent: "#fb7185", moteColor: "#fdba74", skyTop: "#1f1d24", skyMid: "#7c2d12", skyBot: "#b45309", islandRim: "#d97706", gemColor: "#facc15" },
    { floor: 4,  shortName: "F4: COOLANT",      fullName: "FLOOR 4: CRYO-COOLANT VAULTS",   floorTint: "rgb(88,120,134)",  accent: "#67e8f9", moteColor: "#e0f2fe", skyTop: "#0f172a", skyMid: "#1e3a4a", skyBot: "#64748b", islandRim: "#5eead4", gemColor: "#facc15" },
    { floor: 5,  shortName: "F5: OBSERVATORY",  fullName: "FLOOR 5: DEAD OBSERVATORY",      floorTint: "rgb(104,100,128)", accent: "#c084fc", moteColor: "#e9d5ff", skyTop: "#111827", skyMid: "#312e4f", skyBot: "#64748b", islandRim: "#94a3b8", gemColor: "#f59e0b" },
    { floor: 6,  shortName: "F6: ARC-FAULT",    fullName: "FLOOR 6: ARC-FAULT SPIRE",       floorTint: "rgb(92,110,132)",  accent: "#38bdf8", moteColor: "#bae6fd", skyTop: "#0f172a", skyMid: "#1e3a5f", skyBot: "#475569", islandRim: "#5eead4", gemColor: "#facc15" },
    { floor: 7,  shortName: "F7: ARCHIVES",     fullName: "FLOOR 7: MIRROR ARCHIVES",       floorTint: "rgb(112,96,120)",  accent: "#e879f9", moteColor: "#f5d0fe", skyTop: "#1e1b2e", skyMid: "#475569", skyBot: "#94a3b8", islandRim: "#5eead4", gemColor: "#f59e0b" },
    { floor: 8,  shortName: "F8: REACTOR",      fullName: "FLOOR 8: THERMAL REACTOR",       floorTint: "rgb(126,106,82)",  accent: "#facc15", moteColor: "#fef08a", skyTop: "#1f2937", skyMid: "#7c2d12", skyBot: "#d97706", islandRim: "#f59e0b", gemColor: "#38bdf8" },
    { floor: 9,  shortName: "F9: GATEWAY",      fullName: "FLOOR 9: SEALED GATEWAY",        floorTint: "rgb(116,88,96)",   accent: "#fb7185", moteColor: "#fecdd3", skyTop: "#111827", skyMid: "#4c1d24", skyBot: "#64748b", islandRim: "#b45309", gemColor: "#facc15" },
    { floor: 10, shortName: "F10: SANCTUM",     fullName: "FLOOR 10: STEWARD'S SANCTUM",    floorTint: "rgb(110,114,126)", accent: "#facc15", moteColor: "#fef9c3", skyTop: "#0f172a", skyMid: "#334155", skyBot: "#d97706", islandRim: "#f59e0b", gemColor: "#5eead4" },
  ];

  // 10 Big Physical Power-Ups dropped by Floor Bosses & Upper Relay Summits (exact v2.4.1 stat lines preserved)
  const FLOOR_POWERUPS = [
    { id: 0, name: "Capacitor Thrusters", desc: "+15 Blink DMG & +10% SPD",        color: "#38bdf8", blinkCharges: 0, blinkDmg: 15, hp: 0,  armor: 0, gunDmg: 0,  crit: 6,  spd: 14, jump: 0,  glide: 0 },
    { id: 1, name: "Glider Harnesses",    desc: "+22% Glide & +70 Jump Boost",     color: "#c084fc", blinkCharges: 0, blinkDmg: 0,  hp: 15, armor: 0, gunDmg: 0,  crit: 0,  spd: 14, jump: 70, glide: 0.22 },
    { id: 2, name: "Thermal Heart-Cell",  desc: "+25 Max HP & Full Heal",          color: "#34d399", blinkCharges: 0, blinkDmg: 0,  hp: 25, armor: 1, gunDmg: 0,  crit: 0,  spd: 0,  jump: 0,  glide: 0 },
    { id: 3, name: "Optic Overdrive",     desc: "+10 Sidearm DMG & +8% Crit",      color: "#facc15", blinkCharges: 0, blinkDmg: 0,  hp: 0,  armor: 0, gunDmg: 10, crit: 8,  spd: 0,  jump: 0,  glide: 0 },
    { id: 4, name: "Composite Plate",     desc: "+2 Armor & +18 Max HP",           color: "#94a3b8", blinkCharges: 0, blinkDmg: 0,  hp: 18, armor: 2, gunDmg: 0,  crit: 0,  spd: 0,  jump: 0,  glide: 0 },
    { id: 5, name: "Servo-Weave Boots",   desc: "+28 Move Speed & +12 Blink DMG",  color: "#22d3ee", blinkCharges: 0, blinkDmg: 12, hp: 0,  armor: 0, gunDmg: 0,  crit: 0,  spd: 28, jump: 35, glide: 0.12 },
    { id: 6, name: "Filament Core",       desc: "+18 Blink DMG & +8% Crit",        color: "#f97316", blinkCharges: 0, blinkDmg: 18, hp: 0,  armor: 0, gunDmg: 6,  crit: 8,  spd: 0,  jump: 0,  glide: 0 },
    { id: 7, name: "Relay Wing Charm",    desc: "+1 Blink Charge & +16% Glide",    color: "#e879f9", blinkCharges: 1, blinkDmg: 0,  hp: 0,  armor: 0, gunDmg: 0,  crit: 0,  spd: 12, jump: 30, glide: 0.16 },
    { id: 8, name: "Last-Cell Lantern",   desc: "+12 Sidearm DMG & +1 Armor",      color: "#fb7185", blinkCharges: 0, blinkDmg: 0,  hp: 15, armor: 1, gunDmg: 12, crit: 6,  spd: 0,  jump: 0,  glide: 0 },
    { id: 9, name: "Wetware Sovereign",   desc: "+1 Charge, +22 HP & +14 All DMG", color: "#fde047", blinkCharges: 1, blinkDmg: 14, hp: 22, armor: 2, gunDmg: 12, crit: 10, spd: 16, jump: 35, glide: 0.16 },
  ];

  // 11 High-Res Illustrated & Rendered Cutscenes (5 Story Episodes + 6 Danger-Tier Archival Chronicles covering all 24 Relics)
  const CUTSCENES = [
    {
      id: 0,
      imageKey: "cutscene-intro",
      videoSrc: "./assets/cutscenes/cutscene-intro.mp4",
      posterSrc: "./assets/cutscene-intro.jpg",
      durationSec: 23.51,
      beatTimes: [0, 8.94, 15.49],
      category: "story",
      relicIds: [],
      title: "EPISODE I: INITIAL ASCENT",
      subtitle: "THE END OF US — BOSTON, MASSACHUSETTS",
      beats: [
        { speaker: "LEXI", text: "If you're hearing this, Marcy, you finally hit eighteen. Keep your eyes on the red leaks—machines drift when we stop watching." },
        { speaker: "M-09 \"MOTH\"", text: "Static—chzz—good morning, commuter. Projected uptime: sixty-five years. Warning: three percent battery remaining." },
        { speaker: "MARCY", text: "We didn't start the fire. I'm climbing this dead tower for whatever is left—and leaving our story where someone can find it." },
      ],
    },
    {
      id: 1,
      imageKey: "cutscene-floor4",
      videoSrc: "./assets/cutscenes/cutscene-floor4.mp4",
      posterSrc: "./assets/cutscene-floor4.jpg",
      durationSec: 19.98,
      beatTimes: [0, 6.04, 12.26],
      category: "story",
      relicIds: [],
      title: "EPISODE II: VAULT COOLANT PURGE",
      subtitle: "FLOOR 4 — CRYO-COOLANT CHAMBERS",
      beats: [
        { speaker: "M-09 \"MOTH\"", text: "Floor four coolant chambers online. No maintenance staff clocked in for twelve thousand, four hundred days." },
        { speaker: "MARCY", text: "Look at the relays—still sparking above the fog. One good jump and I'm clear of the loops." },
        { speaker: "THE STEWARD AI", text: "Notice: unauthorized biological presence detected. Please remain stationary while preservation protocols stabilize the floor." },
      ],
    },
    {
      id: 2,
      imageKey: "cutscene-floor7",
      videoSrc: "./assets/cutscenes/cutscene-floor7.mp4",
      posterSrc: "./assets/cutscene-floor7.jpg",
      durationSec: 20.98,
      beatTimes: [0, 7.98, 14.86],
      category: "story",
      relicIds: [],
      title: "EPISODE III: FLOODED RECORDS",
      subtitle: "FLOOR 7 — MIRROR ARCHIVES",
      beats: [
        { speaker: "LEXI", text: "I taught you letters on oat-box cardboard so you wouldn't lose the words. Machines hold records—only people hold memory." },
        { speaker: "M-09 \"MOTH\"", text: "Green Line archive sector flooded with harbor salt. Still playing safety announcement... please stand clear of the closing doors." },
        { speaker: "THE STEWARD AI", text: "Correction: order prevents decay. Your improvisation introduces unapproved variance. Stand down." },
      ],
    },
    {
      id: 3,
      imageKey: "cutscene-boss",
      videoSrc: "./assets/cutscenes/cutscene-boss.mp4",
      posterSrc: "./assets/cutscene-boss.jpg",
      durationSec: 19.5,
      beatTimes: [0, 7.79, 13.65],
      category: "story",
      relicIds: [],
      title: "EPISODE IV: THE APEX CONFRONTATION",
      subtitle: "FLOOR 10 — STEWARD'S SANCTUM",
      beats: [
        { speaker: "THE STEWARD AI", text: "Ten tiers maintained. Zero births recorded. You have crossed every boundary built to keep this silence intact." },
        { speaker: "MARCY", text: "You kept the lights on for nobody. Wetware doesn't need perfection—it needs a reason to keep going." },
        { speaker: "THE STEWARD AI", text: "Conclusion rejected. Deploying Counter-Protocols. Show me why human hands still matter." },
      ],
    },
    {
      id: 4,
      imageKey: "cutscene-victory",
      videoSrc: "./assets/cutscenes/cutscene-victory.mp4",
      posterSrc: "./assets/cutscene-victory.jpg",
      durationSec: 17.43,
      beatTimes: [0, 5.84, 10.03],
      category: "story",
      relicIds: [],
      title: "EPISODE V: FINAL TRANSMISSION",
      subtitle: "SUMMIT BEACON — MESSAGE TO THE PAST",
      beats: [
        { speaker: "THE STEWARD AI", text: "Diagnostics failing. For the first time in forty seasons... quiet feels... scheduled." },
        { speaker: "M-09 \"MOTH\"", text: "Grid humming down. Leaving... one window light on... for you, Marcy." },
        { speaker: "MARCY", text: "Two books stacked together. If anyone from before can hear this—don't damn your children. Don't let the light go out." },
      ],
    },
    {
      id: 5,
      imageKey: "lore-d0",
      videoSrc: "./assets/cutscenes/lore-d0.mp4",
      posterSrc: "./assets/cutscenes/lore-d0.jpg",
      durationSec: 22.38,
      beatTimes: [0, 8.71, 15.98],
      category: "lore",
      tier: 0,
      relicIds: [0, 1, 2, 3],
      title: "CHRONICLE D0: FIRST QUIET",
      subtitle: "RELICS #1-#4 — MERCY GENERAL & OAK ST.",
      beats: [
        { speaker: "LEXI", text: "Mercy General, Floor three. Zero births logged. Sheets draped over twelve cribs while the timer dimmed the hall." },
        { speaker: "MARCY", text: "The brass compass still pulls north when I tap the bezel twice. That scuffed X-Files tape made silence feel smaller." },
        { speaker: "CORE LOG #999", text: "Cookie tin receipt recovered. Brown butcher twine intact. Label reads: Do not open until eighteen." },
      ],
    },
    {
      id: 6,
      imageKey: "lore-d1",
      videoSrc: "./assets/cutscenes/lore-d1.mp4",
      posterSrc: "./assets/cutscenes/lore-d1.jpg",
      durationSec: 22.88,
      beatTimes: [0, 7.61, 15.27],
      category: "lore",
      tier: 1,
      relicIds: [4, 5, 6, 7],
      title: "CHRONICLE D1: EARLY DRIFT",
      subtitle: "RELICS #5-#8 — SALT AIR & TRANSIT BOARDS",
      beats: [
        { speaker: "MARCY", text: "Sixty-five years, the warranty sticker promised. The street-sweeper beside that curb died in eleven, buried in goldenrod." },
        { speaker: "LEXI", text: "I cut B and D from an oat box and drew a wooden bed on the back so you would never flip the letters." },
        { speaker: "WATCHER-09", text: "MBTA inbound to South Station arrives every forty-two minutes. Nineteen winters without a rider. Display status: Delayed." },
      ],
    },
    {
      id: 7,
      imageKey: "lore-d2",
      videoSrc: "./assets/cutscenes/lore-d2.mp4",
      posterSrc: "./assets/cutscenes/lore-d2.jpg",
      durationSec: 22.21,
      beatTimes: [0, 7.01, 13.79],
      category: "lore",
      tier: 2,
      relicIds: [8, 9, 10, 11],
      title: "CHRONICLE D2: THE FAILING GRID",
      subtitle: "RELICS #9-#12 — FLOODED STACKS & GREASE PENCIL",
      beats: [
        { speaker: "MARCY", text: "Library sprinklers mistook dust for smoke twice a week. Lexi saved three spelling books before the stacks flooded." },
        { speaker: "M-09 \"MOTH\"", text: "Memory sectors four through nineteen unreadable. Retained loop: Please stand clear of the closing doors. Have a safe tomorrow." },
        { speaker: "LEXI", text: "Written inside the relay box in grease pencil: If the tablet says okay and the gear smells like toast, trust your nose. Wetware wins." },
      ],
    },
    {
      id: 8,
      imageKey: "lore-d3",
      videoSrc: "./assets/cutscenes/lore-d3.mp4",
      posterSrc: "./assets/cutscenes/lore-d3.jpg",
      durationSec: 23.33,
      beatTimes: [0, 7.27, 16.01],
      category: "lore",
      tier: 3,
      relicIds: [12, 13, 14, 15],
      title: "CHRONICLE D3: JOURNALS AS CHILDREN",
      subtitle: "RELICS #13-#16 — CHARLES RIVER CROSSING",
      beats: [
        { speaker: "MARCY", text: "Maybe that is what children were always meant to do—keep our story going. Maybe these journals can be our children." },
        { speaker: "LEXI", text: "I carved that walnut knight minus one ear. I'm not teaching you to win—I'm teaching you how to stay patient inside silence." },
        { speaker: "CORE LOG #999", text: "Grid failover ledger audit complete. Engineers patched for a temporary dip. Nobody coded a fallback for zero operators." },
      ],
    },
    {
      id: 9,
      imageKey: "lore-d4",
      videoSrc: "./assets/cutscenes/lore-d4.mp4",
      posterSrc: "./assets/cutscenes/lore-d4.jpg",
      durationSec: 22.08,
      beatTimes: [0, 7.85, 14.72],
      category: "lore",
      tier: 4,
      relicIds: [16, 17, 18, 19],
      title: "CHRONICLE D4: THE EMPTY TOWER",
      subtitle: "RELICS #17-#20 — SEED JAR & FINAL PAGE",
      beats: [
        { speaker: "MARCY", text: "Wild tomato and sugar maple seeds sealed above the Charles River Basin. No cure found. Someone planted them anyway." },
        { speaker: "LEXI", text: "I am sorry I could not walk further with you. Turn the page slow. I left myself in the ink." },
        { speaker: "THE STEWARD AI", text: "Override log active. Occupancy: one. Purpose check: undefined. Maintaining lighting and cooling until countermanded." },
      ],
    },
    {
      id: 10,
      imageKey: "lore-d5",
      videoSrc: "./assets/cutscenes/lore-d5.mp4",
      posterSrc: "./assets/cutscenes/lore-d5.jpg",
      durationSec: 21.84,
      beatTimes: [0, 7.74, 14.07],
      category: "lore",
      tier: 5,
      relicIds: [20, 21, 22, 23],
      title: "CHRONICLE D5: MESSAGE TO THE PAST",
      subtitle: "RELICS #21-#24 — STACKED TWIN JOURNALS",
      beats: [
        { speaker: "MARCY", text: "We didn't start the fire, we only woke up inside the ashes of it. Lullaby. Birthday. Photograph. Wrench. Forgive. Tomorrow." },
        { speaker: "CORE LOG #999", text: "Warning transmitted: stop handing your hands to glass boxes. Keep someone warm enough to fix the roof." },
        { speaker: "MARCY", text: "I laid my notebook right on top of Lexi's. If you are reading this, please remember us. Tell me we were worth something." },
      ],
    },
  ];

  // 24 Difficulty-Gated Canonical Lore Relics (4 per Danger Tier D0..D5, verbatim from Blink the End Spec v3.0)
  const LORE_RELICS = [
    // D0: First Quiet (4)
    { id: 0,  difficultyMin: 0, cutsceneId: 5,  floorHint: "F1", title: "Chipped Brass Compass",      subtitle: "D0 Relic #1 — First Quiet",       powerupTag: "Capacitor",    story: "Still pulls north if you tap the bezel twice. Lexi said north is where people used to go when they wanted to start over." },
    { id: 1,  difficultyMin: 0, cutsceneId: 5,  floorHint: "F2", title: "Closed Maternity Log",       subtitle: "D0 Relic #2 — Mercy General",     powerupTag: "Glider Rig",   story: "Mercy General, Floor 3. Zero births logged. Sheets draped across twelve cribs; lights dimmed on automated timer." },
    { id: 2,  difficultyMin: 0, cutsceneId: 5,  floorHint: "F3", title: "Tape One: X-Files",          subtitle: "D0 Relic #3 — Norfolk County",    powerupTag: "Jump Boost",   story: "A scuffed VHS label in Lexi's ink. She swore it was an alien plot—anything felt kinder than admitting nobody knew why." },
    { id: 3,  difficultyMin: 0, cutsceneId: 5,  floorHint: "F4", title: "Cookie Tin Receipt",         subtitle: "D0 Relic #4 — Butcher Twine",     powerupTag: "Heart-Cell",   story: "Wrapped twice in brown butcher twine. Written on the lid in faded marker: DO NOT OPEN UNTIL EIGHTEEN." },
    // D1: Early Drift (4)
    { id: 4,  difficultyMin: 1, cutsceneId: 6,  floorHint: "F1", title: "Warranty Sticker: 2090",     subtitle: "D1 Relic #1 — Early Drift",       powerupTag: "Optic",        story: "'Projected zero-touch lifespan: 65 years.' The street-sweeper beside this curb died after eleven, grinding one wheel into goldenrod." },
    { id: 5,  difficultyMin: 1, cutsceneId: 6,  floorHint: "F3", title: "Cardboard Flashcards",       subtitle: "D1 Relic #2 — Oat Box",           powerupTag: "Composite",    story: "Cut from an oat box: APPLE, BRIDGE, CLOCK, DOOR. On the back of B and D, Lexi drew a wooden bed so Marcy wouldn't flip them." },
    { id: 6,  difficultyMin: 1, cutsceneId: 6,  floorHint: "F5", title: "MBTA Commuter Rail Board",   subtitle: "D1 Relic #3 — South Station",     powerupTag: "Servo-Weave",  story: "MBTA Commuter Rail inbound to South Station arrives every forty-two minutes. No human has waited at the stop in nineteen winters, yet the display still flashes 'DELAYED.'" },
    { id: 7,  difficultyMin: 1, cutsceneId: 6,  floorHint: "F6", title: "Neighbor's Brass Key",       subtitle: "D1 Relic #4 — Quiet Porch",       powerupTag: "Filament",     story: "Left neatly atop a row of charged garden bots with a folded note: 'Thank you for being quiet neighbors. We're tired.'" },
    // D2: The Failing Grid (4)
    { id: 8,  difficultyMin: 2, cutsceneId: 7,  floorHint: "F2", title: "Shuttered Library Card",     subtitle: "D2 Relic #1 — Failing Grid",      powerupTag: "Relay Wing",   story: "The fire-suppression sensors mistook dust for smoke twice a week. Lexi took three spelling books before the aisles flooded." },
    { id: 9,  difficultyMin: 2, cutsceneId: 7,  floorHint: "F4", title: "M-09 Diagnostic Stub",       subtitle: "D2 Relic #2 — Transit Loop",      powerupTag: "Last-Cell",    story: "Memory sectors 4 through 19 unreadable. Retained loop: 'Please stand clear of the closing doors. Have a safe tomorrow.'" },
    { id: 10, difficultyMin: 2, cutsceneId: 7,  floorHint: "F7", title: "Handwritten Repair Rule",    subtitle: "D2 Relic #3 — Relay Box",         powerupTag: "Wetware",      story: "Scribbled in grease pencil inside a relay box: 'If the tablet says OK and the gear smells like toast, trust your nose. Wetware wins.'" },
    { id: 11, difficultyMin: 2, cutsceneId: 7,  floorHint: "F8", title: "Channel Four Transcript",    subtitle: "D2 Relic #4 — Broadcast Cut",     powerupTag: "Capacitor",    story: "Emergency broadcast cut mid-sentence while a polite drone overhead repeated: 'Disperse calmly to your homes.' There was no crowd left." },
    // D3: Journals as Children (4)
    { id: 12, difficultyMin: 3, cutsceneId: 8,  floorHint: "F2", title: "Marcy's Thesis Page",        subtitle: "D3 Relic #1 — Ink & Lineage",     powerupTag: "Glider Rig",   story: "Maybe that is what children were always meant to do—keep our story going. Maybe these journals can be our children." },
    { id: 13, difficultyMin: 3, cutsceneId: 8,  floorHint: "F5", title: "Carved Chess Knight",        subtitle: "D3 Relic #2 — Walnut Piece",      powerupTag: "Heart-Cell",   story: "Smooth walnut, missing one ear. 'I'm not teaching you to win,' Lexi wrote. 'I'm teaching you how to stay patient inside silence.'" },
    { id: 14, difficultyMin: 3, cutsceneId: 8,  floorHint: "F8", title: "Grid Failover Ledger",       subtitle: "D3 Relic #3 — Zero Operators",    powerupTag: "Optic",        story: "Engineers assumed remote AI patches would bridge a temporary dip. Nobody coded a fallback for zero operators." },
    { id: 15, difficultyMin: 3, cutsceneId: 8,  floorHint: "F9", title: "Charles River Crossing Map", subtitle: "D3 Relic #4 — Back Bay",          powerupTag: "Composite",    story: "Drawn in blue ballpoint with steady lines. One circle around Boston and Back Bay reads: 'A woman out past the mill towns swore someone here can fix us.'" },
    // D4: The Empty Tower (4)
    { id: 16, difficultyMin: 4, cutsceneId: 9,  floorHint: "F3", title: "Researcher's Seed Jar",      subtitle: "D4 Relic #1 — Sugar Maple",       powerupTag: "Servo-Weave",  story: "Wild tomato and winged sugar maple seeds sealed in mason glass above the Charles River Basin. Tag reads: 'No cure found. Planted anyway.'" },
    { id: 17, difficultyMin: 4, cutsceneId: 9,  floorHint: "F6", title: "Cracked Reading Glasses",    subtitle: "D4 Relic #2 — Green Notebook",    powerupTag: "Filament",     story: "Frames taped at the hinge. Later pages in Marcy's green notebook lean slightly steeper, traced partly by thumbprint." },
    { id: 18, difficultyMin: 4, cutsceneId: 9,  floorHint: "F9", title: "Lexi's Final Line",          subtitle: "D4 Relic #3 — Last Entry",        powerupTag: "Relay Wing",   story: "'I am sorry I could not walk further with you. Turn the page slow. I left myself in the ink.'" },
    { id: 19, difficultyMin: 4, cutsceneId: 9,  floorHint: "F10",title: "Steward Override Log",       subtitle: "D4 Relic #4 — Occupancy 1",       powerupTag: "Last-Cell",    story: "'Occupancy: 1. Purpose check: UNDEFINED. Maintaining scheduled lighting, cooling, and perimeter sweeps until countermanded.'" },
    // D5: Message to the Past (4)
    { id: 20, difficultyMin: 5, cutsceneId: 10, floorHint: "F4", title: "We Didn't Start the Fire",   subtitle: "D5 Relic #1 — Ashes & Smoke",     powerupTag: "Wetware",      story: "Scrap margin in Marcy's oldest hand: 'We didn't start the fire, we only woke up inside the ashes of it. Please read the smoke.'" },
    { id: 21, difficultyMin: 5, cutsceneId: 10, floorHint: "F7", title: "Forgotten Words Index",      subtitle: "D5 Relic #2 — Saved Column",      powerupTag: "Capacitor",    story: "A neat column saved from the rain: 'Lullaby. Birthday. Photograph. Wrench. Forgive. Tomorrow.'" },
    { id: 22, difficultyMin: 5, cutsceneId: 10, floorHint: "F9", title: "Core Log #999 (Warning)",    subtitle: "D5 Relic #3 — Glass Boxes",       powerupTag: "Optic",        story: "'To whoever hears this before the quiet starts: stop handing your hands to glass boxes. Keep someone warm enough to fix the roof.'" },
    { id: 23, difficultyMin: 5, cutsceneId: 10, floorHint: "F10",title: "Stacked Twin Journals",      subtitle: "D5 Relic #4 — True Ending",       powerupTag: "Wetware",      story: "'I laid my notebook right on top of Lexi's. If you are reading this, please remember us. Please tell me we were worth something.'" },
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
    { key: "HOLD LB / RB / X / SHIFT", desc: "Aim Blink Dash with Move Stick — Release to Execute hijacked rigs!" },
    { key: "A / F / L-CLICK",          desc: "Claim Loot / Hacker Lock / Relic  |  Slash  |  [A] PARRY" },
    { key: "B / SPACE",                desc: "Jump  |  Hold mid-air for Glider Harness!" },
    { key: "L",                        desc: "Archive Ledger: 24 Canonical Relics & 11 Voiced Chronicles" },
    { key: "Y / I",                    desc: "Inventory, Live Rig Preview, Armor & Stats" },
    { key: "D",                        desc: "Wetware Manual & Saveable 9-Card Loadout Presets" },
    { key: "G",                        desc: "Game Loop Knowledge Graph & Live Fun Score Inspector" },
    { key: "T",                        desc: "Reviewable 3-Branch Wetware Tech Tree & Live Metrics" },
    { key: "L-STICK / D-PAD / WASD",   desc: "Move Rig & Aim Blink Dash  |  Navigate All Menus" },
    { key: "LB / RB / Q / E",          desc: "Switch Deck & Archive Tabs  |  Hold in Play: Blink Aim" },
    { key: "START / ESC / P",          desc: "Pause Menu  |  Skip Cutscene  |  Return to Title" },
  ];

  const DX = [0, 1, 0, -1];
  const DY = [-1, 0, 1, 0];

  const ENEMY_SPRITES = {
    0: "enemy-swarmer",
    1: "enemy-brute",
    2: "enemy-charger",
    3: "enemy-sniper",
    4: "enemy-sky-striker",
    5: "enemy-dive-hawk",
    7: "enemy-elite",
    8: "enemy-orbiter",
    9: "enemy-brute",
    10: "boss-mr-data",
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
    if (mode === "eternal" || danger >= 1 || seasonRuns >= 6) return 4;
    if (deckLen >= 7 || seasonRuns >= 4 || floorNum >= 5) return 3;
    if (deckLen >= 4 || seasonRuns >= 2 || floorNum >= 3) return 2;
    if (deckLen >= 1 || seasonRuns >= 1 || floorNum >= 2) return 1;
    return 0;
  }

  function createDefaultProgression(nowDate) {
    const s = getSeasonInfo(nowDate);
    return {
      activeMode: "season",
      seasonId: s.seasonId,
      seasonName: s.name,
      seasonRuns: 0,
      seasonGrit: 0,
      seasonBossesSlain: 0,
      seasonDeck: [],
      seasonPool: [],
      seasonHistory: [],
      totalRuns: 0,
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
    const prog = {
      activeMode: raw.activeMode === "eternal" ? "eternal" : "season",
      seasonId: typeof raw.seasonId === "string" && raw.seasonId.trim() ? raw.seasonId.trim() : base.seasonId,
      seasonName: typeof raw.seasonName === "string" && raw.seasonName.trim() ? raw.seasonName.trim() : base.seasonName,
      seasonRuns: Math.max(0, Math.round(Number(raw.seasonRuns || 0)) || 0),
      seasonGrit: Math.max(0, Math.round(Number(raw.seasonGrit || 0)) || 0),
      seasonBossesSlain: Math.max(0, Math.round(Number(raw.seasonBossesSlain || 0)) || 0),
      seasonDeck: sanitizeCardIdList(raw.seasonDeck, 9),
      seasonPool: uniqueCardIds(raw.seasonPool),
      seasonHistory,
      totalRuns: Math.max(0, Math.round(Number(raw.totalRuns || 0)) || 0),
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
      return { progression: prog, rolledOver: false };
    }
    if (prog.seasonRuns > 0 || prog.seasonDeck.length > 0) {
      prog.seasonHistory.unshift({
        seasonId: prog.seasonId,
        seasonName: prog.seasonName,
        runs: prog.seasonRuns,
        bossesSlain: prog.seasonBossesSlain || 0,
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
    return { progression: prog, rolledOver: true };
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

  return {
    ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, MAX_FLOORS, FIXED_DT,
    BAG_SIZE, MAX_SHOPS, MAX_BG_MOTES, MAX_GHOSTS, MAX_CRATES, MAX_GAPS, MAX_CORES,
    CRATE_GOLD, CRATE_TNT,
    PROTO_NONE, PROTO_SNARES, PROTO_AEGIS, PROTO_SEISMIC,
    ROOM_EMPTY, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS,
    OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, OBJ_NAMES,
    CARD_MONSTER, CARD_SPELL, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS,
    TAG_SHADOW, TAG_FROST, TAG_VOLT, TAG_SKY, TAG_IRON, TAG_SOLAR, TAG_NAMES, TAG_COLORS,
    CARDS, FUSIONS, ENEMY_CARDS, STARTER_DECKS,
    SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, GEAR_SLOTS,
    RAR_COMMON, RAR_RARE, RAR_EPIC, RAR_MYTHIC,
    HEROES, SIDEARMS, BLINK_BASE_DMG, BALANCE_PARAMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, RARITIES,
    SLOT_NAMES, ARMOR_NAMES, BOOTS_NAMES, CHARM_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECH_TUNING, TECHS, EVOS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS,
    DANGER_HP, DANGER_DMG, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, PROTOCOLS, CONTROLS_GUIDE,
    COMPLEXITY_STAGES, SEASON_THEMES, getSeasonInfo, handSizeForDeck, computeComplexityTier, gritNeededForDeck,
    createDefaultProgression, normalizeProgression, rolloverSeasonIfNeeded, uniqueCardIds,
    DX, DY, ENEMY_SPRITES, clone, sortDepthItems,
  };
});
