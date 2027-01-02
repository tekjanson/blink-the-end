(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.B2eCombatChemistry = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Emergent Elemental Chemistry Matrix + 8 Named Cross-System Build Evolutions.
  // Strict WebView 74 ES5.

  var CHEMISTRY_RULES = [
    {
      id: "CONDUCTIVE_OVERLOAD",
      label: "CONDUCTIVE OVERLOAD!",
      requireSurfaceOrTarget: "wet",
      incomingTags: ["shock"],
      dmgMult: 1.50,
      aoeRadius: 210,
      stunSec: 0.90,
      knockback: 180,
      decalKind: "puddle",
      color: "#38bdf8",
      extraStatus: "exposed"
    },
    {
      id: "NAPALM_IGNITION",
      label: "NAPALM IGNITION!",
      requireSurfaceOrTarget: "oil",
      incomingTags: ["burn", "fire", "solar"],
      dmgMult: 1.60,
      aoeRadius: 190,
      stunSec: 0.35,
      knockback: 220,
      decalKind: "scorch",
      color: "#f97316",
      extraStatus: "burn"
    },
    {
      id: "CRYO_SHATTER",
      label: "CRYO SHATTER!",
      requireSurfaceOrTarget: "frost",
      incomingTags: ["impact", "crit", "blink", "heavy"],
      dmgMult: 1.75,
      aoeRadius: 165,
      stunSec: 0.65,
      knockback: 240,
      decalKind: "frost",
      color: "#67e8f9",
      extraStatus: "exposed"
    },
    {
      id: "PLASMA_DETONATION",
      label: "PLASMA DETONATION!",
      requireSurfaceOrTarget: "burn",
      incomingTags: ["shock"],
      dmgMult: 1.55,
      aoeRadius: 180,
      stunSec: 0.45,
      knockback: 260,
      decalKind: "scorch",
      color: "#e879f9",
      extraStatus: "armor_shred"
    },
    {
      id: "DOMINO_CRUSH",
      label: "DOMINO CRUSH!",
      requireSurfaceOrTarget: "exposed",
      incomingTags: ["wall_slam"],
      dmgMult: 1.45,
      aoeRadius: 120,
      stunSec: 0.75,
      knockback: 210,
      decalKind: "impact",
      color: "#facc15",
      extraStatus: "stun"
    }
  ];

  var BUILD_EVOLUTIONS = [
    {
      id: "stormbreaker_protocol",
      name: "Stormbreaker Protocol",
      summary: "Blinks leave conductive puddles & Tesla chains jump +1 target",
      color: "#38bdf8",
      modifiers: { chainExtraTargets: 1, blinkPuddle: true, shockMult: 1.18 },
      check: function (s) { return Boolean(s.hasShockSource && (s.hasBlinkTech || s.phantomTechCount >= 1)); }
    },
    {
      id: "glacier_guillotine",
      name: "Glacier Guillotine",
      summary: "Shattered frost targets burst in an AoE execute nova",
      color: "#67e8f9",
      modifiers: { shatterBurstMult: 1.35, executeBonusPct: 12 },
      check: function (s) { return Boolean(s.hasCryoSource && (s.hasExecuteSynergy || s.bladeLvl >= 3)); }
    },
    {
      id: "wildfire_catalyst",
      name: "Wildfire Catalyst",
      summary: "Room traps coat ground in oil before igniting solar burns",
      color: "#f97316",
      modifiers: { trapOilCoat: true, burnMult: 1.22 },
      check: function (s) { return Boolean(s.hasSolarSource && s.hasTrapCard); }
    },
    {
      id: "phantom_overclock",
      name: "Phantom Overclock",
      summary: "Critical hits refund 25% of a Blink charge",
      color: "#c084fc",
      modifiers: { critBlinkRefund: 0.25, critBonusPct: 6 },
      check: function (s) { return Boolean(s.maxFlowStacks >= 5 && s.blinkCdPct >= 10); }
    },
    {
      id: "iron_juggernaut",
      name: "Iron Juggernaut",
      summary: "Wall-slams restore room shield HP and stagger nearby foes",
      color: "#cbd5e1",
      modifiers: { wallSlamShieldGain: 14, armorBonus: 2 },
      check: function (s) { return Boolean(s.armor >= 6 && s.hasAegis); }
    },
    {
      id: "sunburst_aegis",
      name: "Sunburst Aegis",
      summary: "Shield depletion erupts in a mini Solar Flare",
      color: "#facc15",
      modifiers: { shieldBreakFlare: true, shieldMaxBonus: 18 },
      check: function (s) { return Boolean(s.shieldHp > 0 && s.hasSolarSource); }
    },
    {
      id: "blink_singularity",
      name: "Blink Singularity",
      summary: "Blink arrival pulls nearby enemies inward for cleave setups",
      color: "#a78bfa",
      modifiers: { blinkPullRadius: 185, blinkPullStrength: 160 },
      check: function (s) { return Boolean((s.skyTechCount + s.phantomTechCount) >= 2 && s.hasDomino); }
    },
    {
      id: "boston_reclaimer",
      name: "Boston Reclaimer",
      summary: "+18% salvage gold & faster field flask recharge",
      color: "#34d399",
      modifiers: { salvageMult: 1.18, flaskGainMult: 1.18 },
      check: function (s) { return Boolean(s.bostonDiscoveries >= 3 && s.runnerLevel >= 3); }
    }
  ];

  function toTagMap(targetTags, surfaceTag, wallSlam) {
    var map = {};
    var i;
    if (Array.isArray(targetTags)) {
      for (i = 0; i < targetTags.length; i += 1) {
        if (targetTags[i]) map[String(targetTags[i]).toLowerCase()] = true;
      }
    } else if (targetTags && typeof targetTags === "object") {
      var k;
      for (k in targetTags) {
        if (Object.prototype.hasOwnProperty.call(targetTags, k) && targetTags[k]) {
          map[String(k).toLowerCase()] = true;
        }
      }
    }
    if (surfaceTag) map[String(surfaceTag).toLowerCase()] = true;
    if (wallSlam) map.exposed_ready = true;
    return map;
  }

  function evaluateChemistry(opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    var incoming = String(o.incomingTag || "").toLowerCase();
    if (o.wallSlam && !incoming) incoming = "wall_slam";
    var tags = toTagMap(o.targetTags, o.surfaceTag, o.wallSlam);
    var i, j;

    for (i = 0; i < CHEMISTRY_RULES.length; i += 1) {
      var rule = CHEMISTRY_RULES[i];
      if (!tags[rule.requireSurfaceOrTarget]) continue;
      var matched = false;
      for (j = 0; j < rule.incomingTags.length; j += 1) {
        if (rule.incomingTags[j] === incoming || (o.wallSlam && rule.incomingTags[j] === "wall_slam")) {
          matched = true;
          break;
        }
      }
      if (matched) {
        return {
          triggered: true,
          id: rule.id,
          label: rule.label,
          dmgMult: rule.dmgMult,
          aoeRadius: rule.aoeRadius,
          stunSec: rule.stunSec,
          knockback: rule.knockback,
          decalKind: rule.decalKind,
          color: rule.color,
          extraStatus: rule.extraStatus
        };
      }
    }

    return {
      triggered: false,
      id: null,
      label: "",
      dmgMult: 1.0,
      aoeRadius: 0,
      stunSec: 0,
      knockback: 0,
      decalKind: null,
      color: "",
      extraStatus: null
    };
  }

  function evaluateBuildEvolutions(snapshot, previouslyUnlockedIds) {
    var s = snapshot && typeof snapshot === "object" ? snapshot : {};
    var prevMap = {};
    var i;
    if (Array.isArray(previouslyUnlockedIds)) {
      for (i = 0; i < previouslyUnlockedIds.length; i += 1) {
        prevMap[String(previouslyUnlockedIds[i])] = true;
      }
    }
    var active = [];
    var newlyUnlocked = [];
    var modifiers = {
      chainExtraTargets: 0,
      blinkPuddle: false,
      shockMult: 1.0,
      shatterBurstMult: 1.0,
      executeBonusPct: 0,
      trapOilCoat: false,
      burnMult: 1.0,
      critBlinkRefund: 0,
      critBonusPct: 0,
      wallSlamShieldGain: 0,
      armorBonus: 0,
      shieldBreakFlare: false,
      shieldMaxBonus: 0,
      blinkPullRadius: 0,
      blinkPullStrength: 0,
      salvageMult: 1.0,
      flaskGainMult: 1.0
    };

    for (i = 0; i < BUILD_EVOLUTIONS.length; i += 1) {
      var ev = BUILD_EVOLUTIONS[i];
      if (!ev.check(s)) continue;
      active.push({ id: ev.id, name: ev.name, summary: ev.summary, color: ev.color });
      if (!prevMap[ev.id]) {
        newlyUnlocked.push({ id: ev.id, name: ev.name, summary: ev.summary, color: ev.color });
      }
      var mk;
      for (mk in ev.modifiers) {
        if (!Object.prototype.hasOwnProperty.call(ev.modifiers, mk)) continue;
        var val = ev.modifiers[mk];
        if (typeof val === "boolean") modifiers[mk] = modifiers[mk] || val;
        else if (mk.indexOf("Mult") >= 0) modifiers[mk] = Number((modifiers[mk] * val).toFixed(3));
        else modifiers[mk] = Number((modifiers[mk] + val).toFixed(3));
      }
    }

    return { active: active, newlyUnlocked: newlyUnlocked, modifiers: modifiers };
  }

  return {
    CHEMISTRY_RULES: CHEMISTRY_RULES,
    BUILD_EVOLUTIONS: BUILD_EVOLUTIONS,
    evaluateChemistry: evaluateChemistry,
    evaluateBuildEvolutions: evaluateBuildEvolutions
  };
});
