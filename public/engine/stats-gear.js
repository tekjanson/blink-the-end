(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.statsGear = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  return function attach_statsGear(ctx) {
    const { g, content, opts, director, paperMathMod, paperDirMod, PI, clamp, makeRng, compactInPlace, onSfx, onLoreUnlock, onCutsceneSeen, onProgressionChange } = ctx;
    const { BAG_SIZE, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, GEAR_SLOTS, RAR_COMMON, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, BLINK_BASE_DMG, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, ARMOR_NAMES, BOOTS_NAMES, CHARM_NAMES } = content;
    const { randInt, randf } = ctx;
    function recomputeStats(grantHpGain) {
      let newMax = g.baseMaxHp + (g.bonusHp || 0) + ctx.sumGear("hpBonus", true) + (g.techs[9] ? 28 : 0) + (ctx.hasRoomCard(4) ? 20 : 0);
      if (newMax < 50) newMax = 50;
      const oldMax = g.maxHp;
      g.maxHp = newMax;
      if (grantHpGain && newMax > oldMax) g.hp = Math.min(g.maxHp, g.hp + (newMax - oldMax));
      if (g.hp > g.maxHp) g.hp = g.maxHp;
      g.armor = g.baseArmor + (g.bonusArmor || 0) + ctx.sumGearArmor() + (g.techs[9] ? 3 : 0) + (ctx.hasRoomCard(4) ? 2 : 0) + (ctx.hasRoomCard(10) ? 2 : 0) + (ctx.hasFusion(4) ? 3 : 0);
    }

    const getBlinkRange = () => (315 + (g.blinkLvl - 1) * 30 + ctx.sumGear("blinkRange", true) + (g.techs[0] ? ctx.TECH_TUNING.shadowReachRange : 0) + (ctx.hasRoomCard(6) ? 90 : 0)) * (ctx.hasEnemyCard(3) ? 0.82 : 1.0) * (g.skyChargeT > 0 ? 1.45 : 1.0);
    const getBlinkDmg = () => {
      const idx = clamp(g.blinkLvl - 1, 0, BLINK_BASE_DMG.length - 1);
      return (BLINK_BASE_DMG[idx] + (g.bonusBlinkDmg || 0)) * (1 + (g.bonusHeroDmgPct || 0) / 100) * (1 + ctx.sumGear("dmgPct", true) / 100) * (ctx.hasFusion(6) ? 1.15 : 1.0) * ctx.getBranchMasteryMult(0);
    };
    const BAL = content.BALANCE_PARAMS || {
      floorHpBase: 1.24,
      floorDmgBase: 1.13,
      execBaseMult: 2.15,
      blinkBaseCd: 1.60,
      roomClearHeal: 12,
      execKillHeal: 4,
      enemyBase: {
        swarmer: { hp: 66, dmg: 10 },
        brute: { hp: 148, dmg: 15 },
        charger: { hp: 98, dmg: 13 },
        sniper: { hp: 76, dmg: 11 },
        skyStriker: { hp: 70, dmg: 17, cruiseZ: 124 },
        diveHawk: { hp: 102, dmg: 22, cruiseZ: 148 },
        bossBase: 440,
        bossStep: 135,
        bossDmg: 16,
        finalBossHp: 3400,
        finalBossDmg: 22,
      },
    };
    const getExecMult = () => {
      const flowBonus = ctx.hasPhantomFlow() ? (g.flowStacks * (ctx.TECH_TUNING.shadowReachFlowPct / 100)) : 0;
      const apexBlink = (g.blinkLvl || 1) >= 10 ? 0.15 : 0;
      const bonus = (g.techs[0] ? (ctx.TECH_TUNING.shadowReachExecPct / 100) : 0) + (ctx.hasRoomCard(11) ? 0.22 : 0) + (ctx.hasFusion(0) ? 0.35 : 0) + flowBonus + apexBlink;
      return BAL.execBaseMult * (1 + bonus);
    };
    const isEnemyExecReady = (e) => ctx.hasMechanic("blink") && Boolean(e && e.hp > 0 && e.spawnT <= 0 && e.hp <= getExpectedBlinkDmg(e));
    const isFlyerAttacking = (e) => Boolean(e && e.isFlying && (e.flyState === "dash_windup" || e.flyState === "dashing" || e.flyState === "dive_windup" || e.flyState === "diving"));
    const spawnBloodBurst = (x, y, count, speed, baseZ = 0) => {
      const colors = ["#dc2626", "#ef4444", "#991b1b", "#f43f5e"];
      for (let i = 0; i < count; i += 1) {
        if (g.bloodDrops.length >= 70) g.bloodDrops.shift();
        const a = randf(0, PI * 2), s = randf(speed * 0.25, speed);
        g.bloodDrops.push({ x: x + randf(-10, 10), y: y + randf(-8, 8), z: Math.max(0, baseZ) + randf(16, 40), vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.55, vz: randf(40, 150), size: randf(2.6, 5.2), color: colors[i % colors.length], life: randf(0.45, 0.85) });
      }
      for (let p = 0; p < Math.min(2, Math.ceil(count / 7)); p += 1) {
        if (g.bloodPuddles.length >= 40) g.bloodPuddles.shift();
        g.bloodPuddles.push({ x: x + randf(-16, 16), y: y + randf(-6, 14), rx: randf(11, 20), ry: randf(4.5, 8.5), life: 6.5, maxLife: 6.5 });
      }
    };
    const getGoldFindPct = () => {
      const ec = BAL.economy || {};
      const raw = ctx.sumGear("goldPct") + ((g.heroIdx === 3 && ctx.hasHeroTrait()) ? 15 : 0) + (ctx.hasMechanic("apexCharge") ? (ec.apexGoldPct != null ? ec.apexGoldPct : 15) : 0);
      return Math.min(ec.goldFindCap || 999, raw);
    };
    const getExpectedBlinkDmg = (e) => {
      const wasStun = e && e.stunT > 0.46;
      const wasPlunge = (g.airHeight != null ? g.airHeight : Math.max(0, g.pz - (g.groundZ || 0))) >= 34;
      const isClash = isFlyerAttacking(e);
      const isExposed = (e && e.exposedT > 0) || isClash;
      let d = getBlinkDmg() * (isExposed ? getExecMult() : 1.0) * (wasStun ? 1.28 : 1.0) * (isClash ? 1.25 : 1.0);
      if (wasPlunge && g.techs[7]) d *= 1.35;
      if (wasPlunge && ctx.hasFusion(3)) d *= 1.45;
      if (e && e.slowT > 0 && ctx.hasFusion(1)) d *= 1.45;
      else if (e && e.slowT > 0 && ctx.getCryoSourceCount() >= 1) d *= 1.22;
      if (e && e.hasShield && e.shieldBrokenT <= 0 && !wasPlunge && !isExposed) d *= 0.65;
      else if (e && isExposed) d *= 1.15;
      if (e && e.kind === 10 && g.cores.some((c) => c.hp > 0)) d *= 0.35;
      return d;
    };
    const getBlinkRechargeDur = () => Math.max(0.55, (BAL.blinkBaseCd - (g.blinkLvl - 1) * 0.08) * (1 - ctx.sumGearBlinkCdPct() / 100) * (g.techs[2] ? 0.8 : 1) * (ctx.hasRoomCard(6) ? 0.75 : 1) * (ctx.hasFusion(6) ? 0.85 : 1));
    const getMoveSpeed = () => {
      const fireBoost = (g.heroIdx === 2 && ctx.hasHeroTrait() && (g.time - (g.lastShotT || -10)) < 0.7) ? 1.10 : 1.0;
      return (HEROES[g.heroIdx].speed + (g.bonusSpd || 0)) * (1 + ctx.sumGear("spdPct") / 100) * (1 + g.flowStacks * 0.05) * fireBoost;
    };
    const getGlideMult = () => {
      const raw = 0.82 * (1 + (g.bonusGlide || 0) * 0.5) * (g.techs[4] ? 1.10 : 1.0) * (ctx.hasRoomCard(9) ? 1.08 : 1.0);
      return Math.min(1.04, raw);
    };
    const getSidearmDmg = () => {
      const sd = SIDEARMS[ctx.currentGunId()];
      const eq = g.equipped[SLOT_SIDEARM];
      return (sd.dmg + (g.bonusGunDmg || 0)) * (1 + (g.bonusHeroDmgPct || 0) / 100) * (1 + ((eq && eq.rarity) || 0) * 0.25) * ctx.upgMult(eq) * (1 + ctx.sumGear("dmgPct", true) / 100) * (g.techs[8] ? 1.35 : 1) * (ctx.hasRoomCard(8) ? 1.30 : 1) * (ctx.hasFusion(2) ? 1.25 : 1) * (ctx.hasFusion(6) ? 1.15 : 1) * ctx.getBranchMasteryMult(2);
    };
    const getHeroKit = () => HEROES[g.heroIdx] || HEROES[0];
    const getSlashDmg = () => {
      const eq = g.equipped[SLOT_SIDEARM];
      const hk = getHeroKit();
      const kitMult = (hk && hk.attackKit && typeof hk.attackKit.dmgMult === "number") ? hk.attackKit.dmgMult : 1.0;
      const flatBonus = (g.bonusGunDmg || 0) * 0.85;
      const bladeMasteryMult = 1 + ((g.bladeLvl || 1) - 1) * 0.11;
      return ((g.techs[6] ? 34 : 24) + flatBonus) * (1 + (g.bonusHeroDmgPct || 0) / 100) * kitMult * bladeMasteryMult * (1 + ((eq && eq.rarity) || 0) * 0.16) * ctx.upgMult(eq) * (1 + ctx.sumGear("dmgPct", true) / 100) * (ctx.hasFusion(6) ? 1.15 : 1) * (g.techs[6] ? ctx.getBranchMasteryMult(1) : 1.0);
    };
    const getSlashCooldown = () => {
      const eq = g.equipped[SLOT_SIDEARM];
      const hk = getHeroKit();
      const baseCd = (hk && hk.attackKit && typeof hk.attackKit.cd === "number") ? hk.attackKit.cd : 0.26;
      const wSpec = (content.getHeroWeaponSpec && hk) ? content.getHeroWeaponSpec(hk.id, (eq && eq.gunId) || 0) : null;
      const modCdMult = (wSpec && typeof wSpec.cdMult === "number") ? wSpec.cdMult : 1.0;
      const rarPct = ((eq && eq.rarity) || 0) * 4;
      const upgPct = ((eq && eq.upgradeLvl) || 0) * 3;
      const bladePct = ((g.bladeLvl || 1) - 1) * 4;
      const gearPct = ctx.sumGear("swingSpdPct", false);
      const pwPct = g.bonusSwingSpdPct || 0;
      const totalPct = Math.min(60, rarPct + upgPct + bladePct + gearPct + pwPct);
      return Math.max(0.14, (baseCd * modCdMult) / (1 + totalPct / 100));
    };
    const getSlashReach = () => {
      const eq = g.equipped[SLOT_SIDEARM];
      const hk = getHeroKit();
      const baseRange = (hk && hk.attackKit && typeof hk.attackKit.range === "number") ? hk.attackKit.range : 118;
      const wSpec = (content.getHeroWeaponSpec && hk) ? content.getHeroWeaponSpec(hk.id, (eq && eq.gunId) || 0) : null;
      const modReach = (wSpec && typeof wSpec.reachBonus === "number") ? wSpec.reachBonus : 0;
      const rarBonus = ((eq && eq.rarity) || 0) * 6;
      const upgBonus = ((eq && eq.upgradeLvl) || 0) * 5;
      const bladeBonus = ((g.bladeLvl || 1) - 1) * 6;
      const gearBonus = ctx.sumGear("slashReachBonus", false);
      const pwBonus = g.bonusSlashReach || 0;
      const totalBonus = Math.min(96, rarBonus + upgBonus + bladeBonus + gearBonus + pwBonus + modReach);
      return Math.round(baseRange + totalBonus);
    };
    const getDrPct = () => Math.round((1 - 100 / (100 + g.armor * 9)) * 100);
    const forgeCostFor = (it) => (!it || !it.valid || it.upgradeLvl >= 5 ? 0 : 42 + it.upgradeLvl * 28);

    function formatGearDiffParts(it, eq) {
      const parts = [];
      if (!it) return parts;
      const cur = eq || { dmgPct: 0, swingSpdPct: 0, slashReachBonus: 0, hpBonus: 0, armorBonus: 0, critPct: 0, spdPct: 0, blinkRange: 0, blinkCdPct: 0, lifesteal: 0, goldPct: 0 };
      const addDiff = (label, a, b, suffix) => {
        const d = Math.round((a || 0) - (b || 0));
        if (d !== 0) parts.push((d > 0 ? "+" : "") + d + (suffix || "") + " " + label);
      };
      addDiff("DMG%", it.dmgPct, cur.dmgPct, "%");
      addDiff("SWING%", it.swingSpdPct, cur.swingSpdPct, "%");
      addDiff("REACH", it.slashReachBonus, cur.slashReachBonus, "px");
      addDiff("HP", it.hpBonus, cur.hpBonus, "");
      addDiff("ARM", it.armorBonus, cur.armorBonus, "");
      addDiff("CRIT", it.critPct, cur.critPct, "%");
      addDiff("SPD", it.spdPct, cur.spdPct, "%");
      addDiff("BLK RNG", it.blinkRange, cur.blinkRange, "px");
      addDiff("BLK CD-", it.blinkCdPct, cur.blinkCdPct, "%");
      addDiff("LEECH", it.lifesteal, cur.lifesteal, "%");
      return parts;
    }

    function pushRewardToast(info) {
      if (!g.rewardToasts) g.rewardToasts = [];
      const rmNow = ctx.curRoom ? ctx.curRoom() : null;
      const inActiveCombat = Boolean(rmNow && !rmNow.cleared && g.enemies && g.enemies.some((e) => e && e.hp > 0));
      const toast = {
        id: ctx.nextToastUid++,
        kind: info.kind || "loot",
        title: String(info.title || "REWARD"),
        subtitle: String(info.subtitle || ""),
        stats: Array.isArray(info.stats) ? info.stats.slice(0, 4) : [],
        rarity: typeof info.rarity === "number" ? info.rarity : 0,
        isUpgrade: Boolean(info.isUpgrade),
        powerDelta: typeof info.powerDelta === "number" ? info.powerDelta : 0,
        bagItemUid: info.bagItemUid || 0,
        color: info.color || "#38bdf8",
        life: typeof info.life === "number" ? info.life : 2.8,
        maxLife: typeof info.life === "number" ? info.life : 2.8,
      };
      // Row 14: Never interrupt mid-combat with reward cards — queue until room clears!
      if (toast.kind === "levelup") {
        toast.life = Math.min(toast.life, 3.6);
        toast.maxLife = toast.life;
        g.rewardToasts = g.rewardToasts.filter((t) => !t || t.kind !== "levelup");
        if (g.pendingRewards) g.pendingRewards = g.pendingRewards.filter((t) => !t || t.kind !== "levelup");
      }
      if (inActiveCombat && info.deferDuringCombat !== false) {
        if (!g.pendingRewards) g.pendingRewards = [];
        g.pendingRewards.push(toast);
        return toast;
      }
      g.rewardToasts.unshift(toast);
      if (g.rewardToasts.length > 4) g.rewardToasts.length = 4;
      return toast;
    }

    function flushPendingRewards() {
      if (!g.pendingRewards || !g.pendingRewards.length) return 0;
      const n = g.pendingRewards.length;
      if (!g.rewardToasts) g.rewardToasts = [];
      while (g.pendingRewards.length > 0) {
        const t = g.pendingRewards.shift();
        if (t) g.rewardToasts.unshift(t);
      }
      if (g.rewardToasts.length > 4) g.rewardToasts.length = 4;
      return n;
    }

    function dismissRewardToast(toastId) {
      if (!g.rewardToasts) return false;
      const before = g.rewardToasts.length;
      g.rewardToasts = g.rewardToasts.filter((t) => t.id !== toastId);
      return g.rewardToasts.length !== before;
    }

    function previewForgeUpgrade(slot) {
      if (slot < 0 || slot >= GEAR_SLOTS) return null;
      const it = g.equipped[slot];
      if (!it || !it.valid) return null;
      const cost = forgeCostFor(it);
      const maxed = it.upgradeLvl >= 5;
      const prevLvl = it.upgradeLvl, prevDmg = Math.round(getSlashDmg()), prevSpd = Number((1 / getSlashCooldown()).toFixed(1)), prevReach = getSlashReach();
      const prevHp = Math.round(g.maxHp), prevArm = g.armor, prevBlkDmg = Math.round(getBlinkDmg()), prevBlkRng = Math.round(getBlinkRange());
      const prevScore = it.score, afterScore = maxed ? prevScore : computeGearPowerScore(Object.assign({}, it, { upgradeLvl: prevLvl + 1 }));
      const gains = [];
      let before = {}, after = {};
      if (!maxed) {
        it.upgradeLvl = prevLvl + 1;
        const nextDmg = Math.round(getSlashDmg()), nextSpd = Number((1 / getSlashCooldown()).toFixed(1)), nextReach = getSlashReach();
        recomputeStats(false);
        const nextHp = Math.round(g.maxHp), nextArm = g.armor, nextBlkDmg = Math.round(getBlinkDmg()), nextBlkRng = Math.round(getBlinkRange());
        it.upgradeLvl = prevLvl; recomputeStats(false);
        before = { lvl: prevLvl, score: prevScore, slashDmg: prevDmg, swingRate: prevSpd, reach: prevReach, maxHp: prevHp, armor: prevArm, blinkDmg: prevBlkDmg, blinkRange: prevBlkRng };
        after = { lvl: prevLvl + 1, score: afterScore, slashDmg: nextDmg, swingRate: nextSpd, reach: nextReach, maxHp: nextHp, armor: nextArm, blinkDmg: nextBlkDmg, blinkRange: nextBlkRng };
        if (nextDmg !== prevDmg) gains.push("DMG " + prevDmg + "→" + nextDmg);
        if (nextSpd !== prevSpd) gains.push("SPD " + prevSpd + "→" + nextSpd + "/s");
        if (nextReach !== prevReach) gains.push("REACH " + prevReach + "→" + nextReach + "px");
        if (nextHp !== prevHp) gains.push("HP " + prevHp + "→" + nextHp);
        if (nextArm !== prevArm) gains.push("ARM " + prevArm + "→" + nextArm);
        if (nextBlkDmg !== prevBlkDmg) gains.push("BLK " + prevBlkDmg + "→" + nextBlkDmg);
        if (nextBlkRng !== prevBlkRng) gains.push("RNG " + prevBlkRng + "→" + nextBlkRng + "px");
        if (!gains.length) gains.push("PWR " + prevScore + "→" + afterScore);
      } else {
        before = { lvl: prevLvl, score: prevScore, slashDmg: prevDmg, swingRate: prevSpd, reach: prevReach };
        after = before;
      }
      return { cost, maxed, before, after, gains };
    }

    function forgeUpgradeEquipped(slot) {
      if (slot < 0 || slot >= GEAR_SLOTS) return false;
      const it = g.equipped[slot];
      const cost = forgeCostFor(it);
      if (!cost) return false;
      if (g.gold < cost) {
        ctx.setBanner("NOT ENOUGH GOLD", 1.2);
        onSfx("hurt");
        return false;
      }
      const pv = previewForgeUpgrade(slot);
      g.gold -= cost;
      it.upgradeLvl += 1;
      it.score = computeGearPowerScore(it);
      g.forgeUpgrades += 1;
      recomputeStats(slot === SLOT_ARMOR);
      pushRewardToast({
        kind: "forge",
        title: "FORGED: " + it.name + " +" + it.upgradeLvl,
        subtitle: SLOT_NAMES[slot],
        stats: pv && pv.gains ? pv.gains : ["PWR +" + (it.score - (pv ? pv.before.score : 0))],
        rarity: it.rarity,
        isUpgrade: true,
        color: "#f97316",
      });
      ctx.setBanner(`FORGED: ${it.name} +${it.upgradeLvl}!`, 1.8);
      onSfx("levelUp");
      return true;
    }

    function computeGearPowerScore(it) {
      if (!it || it.valid === false) return 0;
      if (it.isStarter && !(it.upgradeLvl > 0) && !(it.dmgPct || it.hpBonus || it.armorBonus || it.critPct || it.blinkRange || it.spdPct || it.goldPct)) return 2;
      const u = ctx.upgMult(it), lv = Number(it.upgradeLvl) || 0, rar = Number(it.rarity) || 0;
      const s = Math.round(
        (Number(it.hpBonus) || 0) * u + ((Number(it.armorBonus) || 0) + Math.floor(lv / 2)) * 12 +
        (Number(it.dmgPct) || 0) * u * 3 + ((Number(it.critPct) || 0) + lv) * 3 +
        (Number(it.swingSpdPct) || 0) * 2.5 + (Number(it.slashReachBonus) || 0) * 1.4 +
        (Number(it.blinkRange) || 0) * u / 3 + (Number(it.blinkCdPct) || 0) * 4 +
        (Number(it.spdPct) || 0) * 2 + (Number(it.lifesteal) || 0) * 5 +
        (Number(it.goldPct) || 0) * 1.8 + rar * 6 + lv * 6
      );
      return Math.max(1, s);
    }

    function compareGearPower(it, eq) {
      const itPwr = computeGearPowerScore(it);
      const validEq = eq && eq.valid !== false && (typeof eq.slot !== "number" || eq.slot === it.slot) ? eq : null;
      const eqPwr = validEq ? computeGearPowerScore(validEq) : 0;
      let delta = validEq ? (itPwr - eqPwr) : itPwr;
      if (validEq && delta <= 0) {
        const keys = ["hpBonus", "armorBonus", "dmgPct", "critPct", "swingSpdPct", "slashReachBonus", "blinkRange", "blinkCdPct", "spdPct", "lifesteal", "goldPct"];
        let anyBetter = false, anyWorse = false;
        for (let i = 0; i < keys.length; i += 1) {
          const d = (Number(it[keys[i]]) || 0) - (Number(validEq[keys[i]]) || 0);
          if (d > 0) anyBetter = true; else if (d < 0) anyWorse = true;
        }
        if (anyBetter && !anyWorse) delta = Math.max(1, (Number(it.rarity) || 0) - (Number(validEq.rarity) || 0) + 2);
      }
      return { itPwr, eqPwr, delta };
    }

    function rollGear(slot, floorNum, minRarity) {
      const sl = (slot >= 0 && slot < GEAR_SLOTS) ? slot : randInt(GEAR_SLOTS);
      const rroll = randInt(100);
      const mythChance = floorNum >= 4 ? (2 + (floorNum - 3) * 3) : 0;
      const epicChance = floorNum >= 2 ? (8 + floorNum * 5) : 0;
      const rareChance = 30 + floorNum * 4;
      let rar = rroll < mythChance ? RAR_MYTHIC : (rroll < mythChance + epicChance ? RAR_EPIC : (rroll < mythChance + epicChance + rareChance ? RAR_RARE : RAR_COMMON));
      if (rar < minRarity) rar = minRarity;
      if (rar > RAR_MYTHIC) rar = RAR_MYTHIC;
      const mult = rar + 1;
      const dmgRanges = [[2, 4], [6, 10], [12, 16], [19, 25]];
      const dLo = dmgRanges[rar][0], dHi = dmgRanges[rar][1];
      const rollDmg = () => dLo + randInt(dHi - dLo + 1);
      const it = {
        uid: ctx.nextGearUid++,
        valid: true, slot: sl, rarity: rar, upgradeLvl: 0, gunId: 0,
        archetype: "SALVAGE", tradeoff: "",
        hpBonus: 0, armorBonus: 0, dmgPct: 0, critPct: 0,
        swingSpdPct: 0, slashReachBonus: 0,
        blinkRange: 0, blinkCdPct: 0, spdPct: 0, lifesteal: 0, goldPct: 0,
        score: 0, salvageVal: ((BAL.economy && BAL.economy.salvageBase) || 4) + rar * ((BAL.economy && BAL.economy.salvagePerRarity) || 3), name: "",
      };
      if (sl === SLOT_SIDEARM) {
        it.gunId = randInt(4);
        it.dmgPct = rollDmg();
        it.critPct = rar === 0 ? 1 : (rar * 3);
        it.swingSpdPct = rar * 4 + randInt(3);
        it.slashReachBonus = rar * 5 + (rar >= 2 ? 4 : 0);
        const curHero = HEROES[g.heroIdx] || HEROES[0];
        if (content.getHeroWeaponSpec && curHero) {
          const wSpec = content.getHeroWeaponSpec(curHero.id, it.gunId);
          it.heroId = curHero.id;
          it.weaponMod = wSpec.mod;
          it.weaponTag = wSpec.shortTag;
          it.weaponIconKind = wSpec.iconKind;
          it.weaponColor = wSpec.color;
          it.name = content.formatHeroWeaponName ? content.formatHeroWeaponName(curHero.id, it.gunId, rar) : wSpec.name;
        } else {
          it.name = SIDEARMS[it.gunId].name;
        }
      } else if (sl === SLOT_ARMOR) {
        it.hpBonus = (rar === 0 ? 5 : 6 * mult) + floorNum + randInt(4);
        it.armorBonus = rar === 0 ? 1 : Math.min(3, rar + (randInt(100) < 25 ? 1 : 0));
        it.spdPct = rar >= 2 ? 4 * (rar - 1) : 0;
        it.name = ARMOR_NAMES[rar];
      } else if (sl === SLOT_BOOTS) {
        it.blinkRange = 14 * mult + floorNum * 6;
        it.blinkCdPct = rar === 0 ? 3 : 5 * mult;
        it.spdPct = rar === 0 ? 3 : 4 * mult;
        it.name = BOOTS_NAMES[rar];
      } else {
        it.critPct = rar === 0 ? 2 : 5 * mult;
        it.dmgPct = rollDmg();
        it.lifesteal = rar >= 1 ? 2 * rar : 0;
        const cgp = (BAL.economy && BAL.economy.charmGoldPct) || [4, 4, 16, 24];
        it.goldPct = cgp[rar];
        it.name = CHARM_NAMES[rar];
      }
      // Row 14: Build Archetypes with genuine tradeoffs (Rare+ only so Common drops like Brass Compass never roll net-negative regressions)
      if (rar >= RAR_RARE) {
        const archList = [
          { id: "COURIER",    apply: () => { it.spdPct += 6; it.blinkRange += 22; it.hpBonus -= 3; }, note: "+SPD/+RNG · -3 HP" },
          { id: "BULKHEAD",   apply: () => { it.armorBonus += 1; it.hpBonus += 12; it.spdPct -= 3; }, note: "+ARM/+HP · -3% SPD" },
          { id: "ARC-FAULT",  apply: () => { it.critPct += 6; it.dmgPct += 6; it.hpBonus -= 3; }, note: "+CRIT/+DMG · -3 HP" },
          { id: "CRYO-VALVE", apply: () => { it.slashReachBonus += 10; it.swingSpdPct += 6; it.spdPct -= 2; }, note: "+RCH/+SWG · -2% SPD" },
          { id: "SALVAGE",    apply: () => {}, note: "Balanced" },
        ];
        const arch = archList[(it.uid + sl + rar) % archList.length];
        it.archetype = arch.id; it.tradeoff = arch.note; arch.apply();
      } else {
        it.archetype = "SALVAGE"; it.tradeoff = "Balanced";
      }
      it.score = computeGearPowerScore(it);
      return it;
    }

    function makeStarterGear(slot, gunId) {
      const curHero = HEROES[g.heroIdx] || HEROES[0];
      const wSpec = (slot === SLOT_SIDEARM && content.getHeroWeaponSpec && curHero) ? content.getHeroWeaponSpec(curHero.id, gunId) : null;
      const nm = wSpec ? wSpec.name : (slot === SLOT_SIDEARM ? SIDEARMS[gunId].name : (slot === SLOT_ARMOR ? "Worn Cloak" : (slot === SLOT_BOOTS ? "Worn Boots" : "Dull Charm")));
      const out = {
        uid: ctx.nextGearUid++, isStarter: true,
        valid: true, slot, rarity: RAR_COMMON, upgradeLvl: 0, gunId: slot === SLOT_SIDEARM ? gunId : 0,
        hpBonus: 0, armorBonus: 0, dmgPct: 0, critPct: 0, swingSpdPct: 0, slashReachBonus: 0,
        blinkRange: 0, blinkCdPct: 0, spdPct: 0, lifesteal: 0, goldPct: 0, score: 2, salvageVal: 4, name: nm,
      };
      if (wSpec && curHero) {
        out.heroId = curHero.id;
        out.weaponMod = wSpec.mod;
        out.weaponTag = wSpec.shortTag;
        out.weaponIconKind = wSpec.iconKind;
        out.weaponColor = wSpec.color;
      }
      return out;
    }

    function spawnGroundLoot(it, x, y) {
      if (!it) return null;
      const rm = ctx.curRoom ? ctx.curRoom() : null;
      if (!rm) { addGearToBag(it); return null; }
      if (!it.uid) it.uid = ctx.nextGearUid++;
      if (!Array.isArray(rm.groundLoot)) rm.groundLoot = [];
      const lx = clamp(Number(x) || g.px, 84, content.ROOM_W - 84);
      const ly = clamp(Number(y) || g.py, 124, content.ROOM_H - 84);
      const drop = { uid: it.uid, item: it, x: lx, y: ly, spawnT: g.time || 0 };
      rm.groundLoot.push(drop);
      g.gearDropped += 1;
      ctx.spawnRing(lx, ly, 62, RARITY_COLORS[it.rarity] || "#38bdf8", 0.35);
      return drop;
    }

    function getNearestGroundLoot(rm, maxDist) {
      if (!rm || !Array.isArray(rm.groundLoot) || !rm.groundLoot.length) return null;
      let best = null, bestD = maxDist || 86;
      for (let i = 0; i < rm.groundLoot.length; i += 1) {
        const dr = rm.groundLoot[i];
        if (!dr || !dr.item) continue;
        const d = Math.hypot((g.px || 0) - dr.x, (g.py || 0) - dr.y);
        if (d < bestD) { bestD = d; best = dr; }
      }
      return best;
    }

    function pickupGroundLoot(uid, equipNow) {
      const rm = ctx.curRoom ? ctx.curRoom() : null;
      if (!rm || !Array.isArray(rm.groundLoot)) return false;
      const idx = rm.groundLoot.findIndex((d) => d && d.uid === uid);
      if (idx < 0) return false;
      const drop = rm.groundLoot[idx];
      const it = drop.item;
      if (!equipNow && g.bag.length >= BAG_SIZE) {
        ctx.setBanner("BAG FULL · EQUIP OR MAKE SPACE", 1.6);
        return false;
      }
      rm.groundLoot.splice(idx, 1);
      if (equipNow) {
        const prev = g.equipped[it.slot];
        g.equipped[it.slot] = it;
        if (prev && prev.valid) {
          if (g.bag.length < BAG_SIZE) g.bag.push(prev);
          else spawnGroundLoot(prev, drop.x, drop.y);
        }
        g.gearEquipped += 1;
        recomputeStats(false);
        ctx.spawnText(g.px, g.py - 46, "EQUIPPED " + it.name.toUpperCase(), RARITY_COLORS[it.rarity] || "#38bdf8");
        onSfx("shopBuy");
      } else if (g.bag.length < BAG_SIZE) {
        g.bag.push(it);
        ctx.spawnText(g.px, g.py - 46, "BAGGED " + it.name.toUpperCase(), RARITY_COLORS[it.rarity] || "#cbd5e1");
        onSfx("scrap");

      }
      return true;
    }

    function addGearToBag(it, optsBag) {
      g.gearDropped += 1;
      if (!it.uid) it.uid = ctx.nextGearUid++;
      const eq = g.equipped[it.slot];
      const delta = compareGearPower(it, eq).delta;
      const stats = formatGearDiffParts(it, null);
      const silent = Boolean(optsBag && optsBag.silent);
      if (g.bag.length < BAG_SIZE) {
        g.bag.push(it);
        if (!silent) {
          pushRewardToast({
            kind: "loot",
            title: "BAGGED: " + it.name,
            subtitle: RARITY_NAMES[it.rarity] + " " + SLOT_NAMES[it.slot],
            stats: stats.length ? stats.slice(0, 2) : ["PWR " + it.score],
            rarity: it.rarity,
            isUpgrade: delta > 0,
            powerDelta: delta,
            bagItemUid: it.uid, // cleanup key only — UI renders zero action buttons
            color: RARITY_COLORS[it.rarity] || "#38bdf8",
            life: 2.6,
          });
        }
      } else {
        if (ctx.curRoom()) {
          g.gearDropped -= 1;
          spawnGroundLoot(it, g.px + 65, g.py);
          if (!silent) ctx.setBanner("BAG FULL · ITEM ON GROUND", 1.6);
        }
      }
    }

    function equipBagItemByUid(uid) {
      if (!uid) return false;
      const idx = g.bag ? g.bag.findIndex((x) => x && x.uid === uid) : -1;
      if (idx < 0) {
        if (g.rewardToasts) {
          g.rewardToasts = g.rewardToasts.filter((t) => t.bagItemUid !== uid);
        }
        return false;
      }
      const ok = equipBagItem(idx);
      if (ok && g.rewardToasts) {
        g.rewardToasts = g.rewardToasts.filter((t) => t.bagItemUid !== uid);
      }
      return ok;
    }

    function equipBagItem(bagIdx) {
      if (bagIdx < 0 || bagIdx >= g.bag.length) return false;
      const picked = g.bag[bagIdx];
      if (!picked || !picked.valid) return false;
      const prev = g.equipped[picked.slot];
      g.equipped[picked.slot] = picked;
      if (prev && prev.valid) g.bag[bagIdx] = prev;
      else {
        g.bag.splice(bagIdx, 1);
        if (g.invSel >= g.bag.length && g.invSel > 0) g.invSel -= 1;
      }
      g.gearEquipped += 1;
      recomputeStats(false);
      onSfx("shopBuy");
      return true;
    }

    function salvageBagItem(bagIdx) {
      if (bagIdx < 0 || bagIdx >= g.bag.length) return 0;
      const atMerchant = ctx.curRoom() && ctx.curRoom().type === content.ROOM_SHOP;
      const val = !g.merchantOnly || atMerchant ? g.bag[bagIdx].salvageVal : 0;
      if (!val && g.merchantOnly) {
        if (g.discardPending !== g.bag[bagIdx].uid || !(g.discardUntil > Date.now())) {
          g.discardPending = g.bag[bagIdx].uid; g.discardUntil = Date.now() + 3000;
          return 0;
        }
        g.discardPending = null;
      }
      g.gold += val;
      g.totalGoldEarned += val;
      g.gearSalvaged += 1;
      g.bag.splice(bagIdx, 1);
      if (g.invSel >= g.bag.length && g.invSel > 0) g.invSel -= 1;
      onSfx("scrap");
      return val;
    }

    function rollLevelUpPerkChoices() {
      const pool = Array.isArray(content.LEVEL_UP_PERKS) ? content.LEVEL_UP_PERKS : [];
      if (!pool.length) return [];
      const seen = Array.isArray(g.levelUpPerksPicked) ? g.levelUpPerksPicked : [];
      const fresh = pool.filter((p) => seen.indexOf(p.id) < 0);
      const src = fresh.length >= 3 ? fresh.slice() : pool.slice();
      const picks = [];
      while (picks.length < 3 && src.length > 0) picks.push(src.splice(randInt(src.length), 1)[0]);
      return picks;
    }

    function applyLevelUpPerk(idxOrId) {
      const draft = g.pendingLevelUpDraft;
      const pool = Array.isArray(content.LEVEL_UP_PERKS) ? content.LEVEL_UP_PERKS : [];
      let perk = null;
      if (draft && Array.isArray(draft.choices)) {
        perk = typeof idxOrId === "number" ? draft.choices[clamp(idxOrId, 0, draft.choices.length - 1)] : draft.choices.find((p) => p && p.id === idxOrId);
      }
      if (!perk && typeof idxOrId === "string") perk = pool.find((p) => p && p.id === idxOrId);
      if (!perk) { g.pendingLevelUpDraft = null; return null; }
      g.pendingLevelUpDraft = null;
      if (!Array.isArray(g.levelUpPerksPicked)) g.levelUpPerksPicked = [];
      g.levelUpPerksPicked.push(perk.id);
      const addMap = ["bonusHp", "bonusArmor", "bonusHeroDmgPct", "bonusSwingSpdPct", "bonusSlashReach", "bonusBlinkDmg", "bonusBlinkCharges", "bonusCrit", "bonusSpd"];
      for (let i = 0; i < addMap.length; i += 1) { const k = addMap[i]; if (perk[k]) g[k] = (g[k] || 0) + perk[k]; }
      if (perk.roomShield) g.roomShieldHp = (g.roomShieldHp || 0) + perk.roomShield;
      if (perk.gold) { g.gold += perk.gold; g.totalGoldEarned += perk.gold; }
      if (perk.flaskAdd) { g.flaskMaxCharges = Math.min(4, (g.flaskMaxCharges || 2) + perk.flaskAdd); g.flaskCharges = g.flaskMaxCharges; g.flaskCharge = 0; }
      recomputeStats(true);
      if (perk.heal) g.hp = Math.min(g.maxHp, g.hp + perk.heal);
      if (ctx.syncBlinkCaps) { ctx.syncBlinkCaps(); if (perk.bonusBlinkCharges) g.blinkCharges = g.blinkMaxCharges; }
      g.lastPickedPerk = { id: perk.id, name: perk.name, at: g.time || 0 };
      if (ctx.spawnText) ctx.spawnText(g.px, g.py - 124, "PERK: " + perk.name.toUpperCase() + (perk.shortDesc ? " · " + perk.shortDesc : ""), perk.color || "#facc15");
      if (ctx.spawnRing) ctx.spawnRing(g.px, g.py, 155, perk.color || "#facc15", 0.42);
      onSfx("levelUp");
      return perk;
    }

    function gainHeroXp(amt, sourceLabel) {
      const add = Math.max(0, Math.round(Number(amt) || 0));
      if (!add) return 0;
      const maxLv = content.MAX_HERO_LVL || 15;
      const curve = content.HERO_XP_CURVE || [100, 145, 200, 265, 340, 425, 520, 625, 740, 865, 1000, 1150, 1310, 1480];
      if (!g.heroLvl || g.heroLvl < 1) g.heroLvl = 1;
      if (g.heroLvl >= maxLv) return 0;
      if (!g.heroXpNext) g.heroXpNext = curve[Math.min(curve.length - 1, g.heroLvl - 1)] || 100;
      g.heroXp = (g.heroXp || 0) + add;
      let levelsGained = 0;
      while (g.heroLvl < maxLv && g.heroXp >= g.heroXpNext) {
        g.heroXp -= g.heroXpNext; g.heroLvl += 1; levelsGained += 1;
        g.heroXpNext = g.heroLvl >= maxLv ? 0 : (curve[Math.min(curve.length - 1, g.heroLvl - 1)] || (100 + g.heroLvl * 95));
        g.bonusHp = (g.bonusHp || 0) + 10; g.bonusHeroDmgPct = (g.bonusHeroDmgPct || 0) + 4; g.bonusSpd = (g.bonusSpd || 0) + 6;
        const stats = ["+10 MAX HP", "+4% POWER"];
        if (g.heroLvl % 3 === 0) { g.skillPts = (g.skillPts || 0) + 1; stats.push("+1 TECH PT"); }
        recomputeStats(true);
        if (g.pendingLevelUpDraft) applyLevelUpPerk(g.pendingLevelUpDraft.sel || 0);
        const choices = rollLevelUpPerkChoices();
        if (choices.length > 0) {
          g.pendingLevelUpDraft = { level: g.heroLvl, choices, createdAt: g.time || 0, dur: 12.0, roomKey: g.floorNum + ":" + g.roomX + ":" + g.roomY, sel: 0 };
          if (g.demoMode) applyLevelUpPerk(0);
          else stats.push("PICK PERK [1/2/3]");
        }
        pushRewardToast({ kind: "levelup", title: "RUNNER LEVEL " + g.heroLvl, subtitle: sourceLabel || "EXPERIENCE", stats, rarity: g.heroLvl >= 5 ? 3 : 2, isUpgrade: true, color: "#facc15" });
        if (ctx.spawnText) ctx.spawnText(g.px, g.py - 56, "LEVEL UP! LV " + g.heroLvl, "#facc15");
        ctx.setBanner("LEVEL UP! LV " + g.heroLvl + " · " + stats.join(" · "), 2.8);
        if (ctx.spawnRing) ctx.spawnRing(g.px, g.py, 190, "#facc15", 0.52);
        onSfx("levelUp");
      }
      return levelsGained;
    }

    g._applyLevelUpPerk = applyLevelUpPerk;
    g._computeGearPowerScore = computeGearPowerScore;
    g._compareGearPower = compareGearPower;
    ctx.computeGearPowerScore = computeGearPowerScore; ctx.compareGearPower = compareGearPower;
    ctx.rollLevelUpPerkChoices = rollLevelUpPerkChoices; ctx.applyLevelUpPerk = applyLevelUpPerk;
    ctx.gainHeroXp = gainHeroXp;
    ctx.recomputeStats = recomputeStats; ctx.getBlinkRange = getBlinkRange; ctx.getBlinkDmg = getBlinkDmg; ctx.BAL = BAL; ctx.getExecMult = getExecMult; ctx.isEnemyExecReady = isEnemyExecReady; ctx.isFlyerAttacking = isFlyerAttacking; ctx.spawnBloodBurst = spawnBloodBurst; ctx.getGoldFindPct = getGoldFindPct; ctx.getExpectedBlinkDmg = getExpectedBlinkDmg; ctx.getBlinkRechargeDur = getBlinkRechargeDur; ctx.getMoveSpeed = getMoveSpeed; ctx.getGlideMult = getGlideMult; ctx.getSidearmDmg = getSidearmDmg; ctx.getHeroKit = getHeroKit; ctx.getSlashDmg = getSlashDmg; ctx.getSlashCooldown = getSlashCooldown; ctx.getSlashReach = getSlashReach; ctx.getDrPct = getDrPct; ctx.forgeCostFor = forgeCostFor; ctx.formatGearDiffParts = formatGearDiffParts; ctx.pushRewardToast = pushRewardToast; ctx.flushPendingRewards = flushPendingRewards; ctx.dismissRewardToast = dismissRewardToast; ctx.previewForgeUpgrade = previewForgeUpgrade; ctx.forgeUpgradeEquipped = forgeUpgradeEquipped; ctx.rollGear = rollGear; ctx.makeStarterGear = makeStarterGear; ctx.spawnGroundLoot = spawnGroundLoot; ctx.getNearestGroundLoot = getNearestGroundLoot; ctx.pickupGroundLoot = pickupGroundLoot; ctx.addGearToBag = addGearToBag; ctx.equipBagItemByUid = equipBagItemByUid; ctx.equipBagItem = equipBagItem; ctx.salvageBagItem = salvageBagItem;
  };
});
