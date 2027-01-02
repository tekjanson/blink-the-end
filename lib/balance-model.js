"use strict";

const baseContent = require("../public/game-content");
const { createEngine } = require("../public/game-engine");
const { evaluateEconomy } = require("./economy-model");

function round2(v) {
  return Math.round(v * 100) / 100;
}

function makeContentWithOverrides(overrideParams) {
  if (!overrideParams || typeof overrideParams !== "object") {
    return baseContent;
  }
  const enemyHpMult = Number(overrideParams.enemyHpMult || 1);
  const enemyDmgMult = Number(overrideParams.enemyDmgMult || 1);
  const execBaseMult = Number(overrideParams.execBaseMult || baseContent.BALANCE_PARAMS.execBaseMult);
  const baseEb = baseContent.BALANCE_PARAMS.enemyBase;
  const baseEc = baseContent.BALANCE_PARAMS.cardEconomy;
  const ecOverride = overrideParams.cardEconomy && typeof overrideParams.cardEconomy === "object" ? overrideParams.cardEconomy : {};
  const mergedCardEconomy = {
    ...baseEc,
    ...ecOverride,
  };
  return {
    ...baseContent,
    gritNeededForDeck(deckLen) {
      const arr = mergedCardEconomy.gritByDeckSize;
      const idx = Math.max(0, Math.min(arr.length - 1, Math.floor(Number(deckLen) || 0)));
      return arr[idx];
    },
    BALANCE_PARAMS: {
      ...baseContent.BALANCE_PARAMS,
      execBaseMult,
      enemyBase: {
        swarmer: { hp: baseEb.swarmer.hp * enemyHpMult, dmg: baseEb.swarmer.dmg * enemyDmgMult },
        brute: { hp: baseEb.brute.hp * enemyHpMult, dmg: baseEb.brute.dmg * enemyDmgMult },
        charger: { hp: baseEb.charger.hp * enemyHpMult, dmg: baseEb.charger.dmg * enemyDmgMult },
        sniper: { hp: baseEb.sniper.hp * enemyHpMult, dmg: baseEb.sniper.dmg * enemyDmgMult },
        skyStriker: { hp: (baseEb.skyStriker ? baseEb.skyStriker.hp : 58) * enemyHpMult, dmg: (baseEb.skyStriker ? baseEb.skyStriker.dmg : 17) * enemyDmgMult, cruiseZ: baseEb.skyStriker ? baseEb.skyStriker.cruiseZ : 124 },
        diveHawk: { hp: (baseEb.diveHawk ? baseEb.diveHawk.hp : 86) * enemyHpMult, dmg: (baseEb.diveHawk ? baseEb.diveHawk.dmg : 22) * enemyDmgMult, cruiseZ: baseEb.diveHawk ? baseEb.diveHawk.cruiseZ : 148 },
        bossBase: baseEb.bossBase * enemyHpMult,
        bossStep: baseEb.bossStep * enemyHpMult,
        bossDmg: baseEb.bossDmg * enemyDmgMult,
        finalBossHp: baseEb.finalBossHp * enemyHpMult,
        finalBossDmg: baseEb.finalBossDmg * enemyDmgMult,
      },
      cardEconomy: mergedCardEconomy,
    },
  };
}

function configureBuild(eng, buildId, floorNum, customSeed) {
  const g = eng.state;
  const c = baseContent;
  const s0 = customSeed || (4200 + floorNum);
  const s1 = customSeed ? (customSeed + 100) : (4300 + floorNum);
  const isPureF1Starter = buildId === "starter" && floorNum === 1;
  eng.startRun({ heroIdx: 0, danger: 0, seed: s0, skipCutscene: true, unlockAll: !isPureF1Starter });
  eng.generateFloor(floorNum, s1);
  g.enemies = [];
  g.roomHand = [];
  g.roomFusion = -1;
  g.enemyHand = [];
  g.flowStacks = 0;

  if (buildId === "starter") {
    return;
  }
  if (buildId === "unfocused") {
    g.skillPts = 3;
    eng.unlockTech(0);
    eng.unlockTech(4);
    eng.unlockTech(8);
    g.blinkLvl = Math.min(3, 1 + Math.floor(floorNum / 4));
    g.roomHand = [3, 10, 16];
    g.roomFusion = -1;
    return;
  }
  const equipRolled = (slot, minRar) => {
    const it = eng.rollGear(slot, floorNum, minRar);
    g.bag.push(it);
    eng.equipBagItem(g.bag.length - 1);
  };
  if (buildId === "midRun") {
    g.skillPts = 3;
    eng.unlockTech(0);
    eng.unlockTech(1);
    eng.unlockTech(8);
    g.blinkLvl = 3;
    const midSidearm = eng.rollGear(c.SLOT_SIDEARM, floorNum, c.RAR_RARE);
    // Keep mid-run benchmark representative (Rare, not a lucky Floor 3 Mythic roll)
    if (midSidearm.rarity > c.RAR_RARE) {
      midSidearm.rarity = c.RAR_RARE;
      midSidearm.dmgPct = Math.min(midSidearm.dmgPct, 14);
    }
    g.bag.push(midSidearm);
    eng.equipBagItem(g.bag.length - 1);
    equipRolled(c.SLOT_ARMOR, c.RAR_RARE);
    g.roomHand = [0, 6, 12];
    g.roomFusion = 0;
    g.flowStacks = 3;
    g.hp = g.maxHp;
    return;
  }
  if (buildId === "mastery4") {
    g.skillPts = 4;
    eng.unlockTech(0);
    eng.unlockTech(1);
    eng.unlockTech(2);
    eng.unlockTech(3);
    g.blinkLvl = 4;
    equipRolled(c.SLOT_SIDEARM, c.RAR_EPIC);
    equipRolled(c.SLOT_ARMOR, c.RAR_EPIC);
    equipRolled(c.SLOT_BOOTS, c.RAR_RARE);
    equipRolled(c.SLOT_CHARM, c.RAR_RARE);
    g.flowStacks = 6;
    g.hp = g.maxHp;
    return;
  }
  if (buildId === "synergyFusion" || buildId === "endgameMythic") {
    const isMythic = buildId === "endgameMythic";
    g.skillPts = 6;
    eng.unlockTech(0);
    eng.unlockTech(1);
    eng.unlockTech(2);
    eng.unlockTech(3);
    eng.unlockTech(4);
    eng.unlockTech(8);
    g.blinkLvl = isMythic ? 5 : 4;
    equipRolled(c.SLOT_SIDEARM, isMythic ? c.RAR_MYTHIC : c.RAR_EPIC);
    equipRolled(c.SLOT_ARMOR, isMythic ? c.RAR_MYTHIC : c.RAR_EPIC);
    equipRolled(c.SLOT_BOOTS, isMythic ? c.RAR_MYTHIC : c.RAR_EPIC);
    equipRolled(c.SLOT_CHARM, isMythic ? c.RAR_MYTHIC : c.RAR_EPIC);
    g.roomHand = [1, 7, 13];
    g.roomFusion = 1; // ABSOLUTE ZERO cryo fusion
    g.flowStacks = isMythic ? 8 : 6;
    g.hp = g.maxHp;
  }
}

function measureTarget(contentMod, buildId, floorNum, enemyKind, opts) {
  const eng = createEngine({ content: contentMod, seed: 5000 + floorNum * 17, skipCutscenes: true });
  configureBuild(eng, buildId, floorNum);
  const g = eng.state;
  const e = eng.spawnEnemy(enemyKind, 700, 500);
  e.spawnT = 0;
  if (opts && opts.exposed) e.exposedT = 4.0;
  if (opts && opts.clash && e.isFlying) e.flyState = "dash_windup";
  if (opts && opts.slow) e.slowT = 3.0;
  const blinkDmg = eng.getExpectedBlinkDmg(e);
  const effectiveHitDmg = e.dmg * (100 / (100 + g.armor * 9));
  return {
    hp: round2(e.maxHp),
    enemyDmg: round2(e.dmg),
    effectiveHitDmg: round2(effectiveHitDmg),
    heroMaxHp: g.maxHp,
    heroArmor: g.armor,
    unexposedBlinkDmg: round2(eng.getBlinkDmg()),
    execDmg: round2(blinkDmg),
    execMult: round2(blinkDmg / Math.max(1, eng.getBlinkDmg())),
    slashDmg: round2(eng.getSlashDmg()),
    execTtk: round2(e.maxHp / Math.max(1, blinkDmg)),
    unexposedTtk: round2(e.maxHp / Math.max(1, eng.getBlinkDmg())),
    hitsToDie: round2(g.maxHp / Math.max(1, effectiveHitDmg)),
  };
}

function runCombatRoomSim(contentMod, seed, buildId, floorNum, maxSec, style) {
  const botStyle = style || "skilled";
  const eng = createEngine({ content: contentMod, seed, skipCutscenes: true });
  configureBuild(eng, buildId, floorNum, seed);
  const g = eng.state;
  g.phase = "playing";
  g.hp = g.maxHp;
  g.blinkCharges = g.blinkMaxCharges;
  const combatRooms = [];
  for (let y = 0; y < contentMod.GRID_SZ; y += 1) {
    for (let x = 0; x < contentMod.GRID_SZ; x += 1) {
      if (g.rooms[y][x].type === contentMod.ROOM_COMBAT) {
        combatRooms.push({ x, y });
      }
    }
  }
  if (combatRooms.length === 0) return { cleared: true, hpPct: 100, timeSec: 0, kills: 0, nan: false };

  const roomsToClear = floorNum === 1 ? Math.min(2, combatRooms.length) : 1;
  const dt = contentMod.FIXED_DT;
  const maxSteps = Math.floor((maxSec || 18) / dt);
  let totalSteps = 0;

  for (let rIdx = 0; rIdx < roomsToClear; rIdx += 1) {
    const cr = combatRooms[rIdx];
    eng.enterRoom(cr.x, cr.y, 0);
    if (buildId === "synergyFusion") {
      g.roomHand = [1, 7, 13];
      g.roomFusion = 1;
      g.flowStacks = 6;
      g.enemyHand = [];
      for (const foe of g.enemies) foe.slowT = 4.0;
    }

    let blinkHoldT = 0;
    for (let step = 0; step < maxSteps; step += 1) {
      totalSteps += 1;
      if (eng.curRoom().cleared) break;
      if (g.phase === "gameover" || g.hp <= 0) {
        return {
          cleared: false,
          hpPct: 0,
          timeSec: round2(totalSteps * dt),
          kills: g.kills,
          nan: Number.isNaN(g.hp) || Number.isNaN(g.px),
        };
      }

      let nearest = null;
      let bestD = Infinity;
      for (const foe of g.enemies) {
        if (foe.hp <= 0 || foe.spawnT > 0) continue;
        const d = Math.hypot(foe.x - g.px, foe.y - g.py);
        if (d < bestD) { bestD = d; nearest = foe; }
      }

      if (nearest) {
        const dx = nearest.x - g.px;
        const dy = nearest.y - g.py;
        const len = Math.max(1, Math.hypot(dx, dy));
        const nx = dx / len;
        const ny = dy / len;
        const expDmg = eng.getExpectedBlinkDmg(nearest);
        const hasBlink = eng.hasMechanic("blink");
        const hasBlinkExec = eng.hasMechanic("blinkExec");
        const isKillExec = hasBlinkExec && nearest.exposedT > 0 && nearest.hp <= expDmg;
        const isFlyer = Boolean(nearest.dashOnly);
        const wantBlink = hasBlink && (botStyle === "reckless"
          ? (g.blinkCharges > 0 && bestD < eng.getBlinkRange())
          : (g.blinkCharges > 0 && bestD < eng.getBlinkRange() + (isFlyer ? 72 : 0) && (isKillExec || isFlyer || (!hasBlinkExec && bestD > 130 && bestD < 260))));
        if (!hasBlink) {
          if (botStyle === "reckless") {
            eng.setInput({ moveX: nx, moveY: ny, aimX: dx, aimY: dy, aimActive: true, slashReq: bestD < 110 && g.slashCd <= 0, blinkHeld: false });
          } else if (g.slashCd <= 0) {
            eng.setInput({ moveX: nx, moveY: ny, aimX: dx, aimY: dy, aimActive: true, slashReq: bestD < 112, blinkHeld: false });
          } else {
            const kX = bestD < 118 ? -nx : -ny;
            const kY = bestD < 118 ? -ny : nx;
            eng.setInput({ moveX: kX, moveY: kY, aimX: dx, aimY: dy, aimActive: true, blinkHeld: false });
          }
        } else if (g.qte.active) {
          if (botStyle === "reckless") {
            eng.setInput({ moveX: nx, moveY: ny, aimX: dx, aimY: dy, aimActive: true, blinkHeld: false });
          } else if (g.qte.btn === 2) {
            eng.executeBlink(true);
          } else {
            eng.executeQteCounter();
          }
        } else if (botStyle !== "reckless" && isFlyer && g.pz < 28 && (g.groundCampT || 0) > 0.65 && g.coyoteT > 0) {
          eng.setInput({ moveX: nx, moveY: ny, aimX: dx, aimY: dy, aimActive: true, jumpReq: true, jumpHeld: true, blinkHeld: false });
        } else if (botStyle !== "reckless" && !isFlyer && !wantBlink && g.slashCd <= 0) {
          eng.setInput({ moveX: nx, moveY: ny, aimX: dx, aimY: dy, aimActive: true, slashReq: bestD < 115, blinkHeld: false });
        } else if (wantBlink && blinkHoldT < 0.08) {
          blinkHoldT += dt;
          eng.setInput({ moveX: nx, moveY: ny, aimX: dx, aimY: dy, aimActive: true, blinkHeld: true });
        } else if (wantBlink) {
          blinkHoldT = 0;
          eng.setInput({ moveX: nx, moveY: ny, aimX: dx, aimY: dy, aimActive: true, blinkHeld: false, blinkExecReq: true });
        } else {
          blinkHoldT = 0;
          const kiteX = botStyle === "reckless" ? nx : (bestD > 108 ? nx : (bestD < 72 ? -nx : -ny));
          const kiteY = botStyle === "reckless" ? ny : (bestD > 108 ? ny : (bestD < 72 ? -ny : nx));
          eng.setInput({ moveX: kiteX, moveY: kiteY, aimX: dx, aimY: dy, aimActive: true, blinkHeld: false });
        }
      } else {
        eng.setInput({ moveX: 0, moveY: 0, blinkHeld: false });
      }
      eng.step(dt);
    }

    if (!eng.curRoom().cleared) {
      return {
        cleared: false,
        hpPct: round2((g.hp / Math.max(1, g.maxHp)) * 100),
        timeSec: round2(totalSteps * dt),
        kills: g.kills,
        nan: Number.isNaN(g.hp) || Number.isNaN(g.px),
      };
    }
  }

  return {
    cleared: true,
    hpPct: round2((g.hp / Math.max(1, g.maxHp)) * 100),
    timeSec: round2(totalSteps * dt),
    kills: g.kills,
    nan: Number.isNaN(g.hp) || Number.isNaN(g.px),
  };
}

function evaluateFailedExecPunish(contentMod) {
  // Baseline starter (NO Phantom Bounce): Executing healthy Exposed Brute MUST stumble, burn charge, stay vulnerable, and NOT stun.
  const eBase = createEngine({ content: contentMod, seed: 8801, skipCutscenes: true });
  const baseProg = contentMod.createDefaultProgression("2026-12-23T12:00:00Z");
  eBase.setProgression(baseProg, "2026-12-23T12:00:00Z");
  eBase.startRun({ heroIdx: 0, danger: 0, seed: 8801, skipCutscene: true });
  const gb = eBase.state;
  gb.runBossUnlockLevel = 1;
  gb.phase = "playing";
  gb.enemies = [];
  gb.px = 500; gb.py = 500; gb.invuln = 0; gb.flowStacks = 3;
  const bruteB = eBase.spawnEnemy(1, 560, 500);
  bruteB.spawnT = 0; bruteB.exposedT = 4.0; bruteB.stunT = 0; bruteB.facingAng = Math.PI;
  const chargesBefore = gb.blinkCharges;
  gb.aimActive = true; gb.aimX = 60; gb.aimY = 0;
  eBase.executeBlink(false);
  const baseStumble = gb.execStumbleT;
  const baseChargesAfter = gb.blinkCharges;
  const baseInvuln = gb.invuln;
  const baseBruteStun = bruteB.stunT;
  const baseFlowAfter = gb.flowStacks;

  // With Phantom Bounce perk (Tech ID 1): Safe bounce, NO stumble, surviving Brute IS stunned!
  const ePerk = createEngine({ content: contentMod, seed: 8801, skipCutscenes: true });
  const perkProg = contentMod.createDefaultProgression("2026-12-23T12:00:00Z");
  ePerk.setProgression(perkProg, "2026-12-23T12:00:00Z");
  ePerk.startRun({ heroIdx: 0, danger: 0, seed: 8801, skipCutscene: true });
  const gp = ePerk.state;
  gp.runBossUnlockLevel = 1;
  gp.phase = "playing";
  gp.techs[0] = 1; gp.techs[1] = 1;
  gp.enemies = [];
  gp.px = 500; gp.py = 500; gp.invuln = 0;
  const bruteP = ePerk.spawnEnemy(1, 560, 500);
  bruteP.spawnT = 0; bruteP.exposedT = 4.0; bruteP.stunT = 0; bruteP.facingAng = Math.PI;
  gp.aimActive = true; gp.aimX = 60; gp.aimY = 0;
  ePerk.executeBlink(false);

  return {
    baseStumble: round2(baseStumble),
    baseChargeSpent: baseChargesAfter < chargesBefore,
    baseInvuln: round2(baseInvuln),
    baseBruteStun: round2(baseBruteStun),
    baseFlowDropped: baseFlowAfter < 3,
    perkStumble: round2(gp.execStumbleT),
    perkBruteStun: round2(bruteP.stunT),
    ok: baseStumble > 0.25 && baseChargesAfter < chargesBefore && baseInvuln <= 0.20 && baseBruteStun === 0 && gp.execStumbleT === 0 && bruteP.stunT > 0,
  };
}

function runBalanceSimulations(contentMod) {
  const f1Runs = [];
  const f1Reckless = [];
  for (let i = 0; i < 8; i += 1) {
    f1Runs.push(runCombatRoomSim(contentMod, 7001 + i * 31, "starter", 1, 20, "skilled"));
    f1Reckless.push(runCombatRoomSim(contentMod, 7001 + i * 31, "starter", 1, 20, "reckless"));
  }
  const f1Cleared = f1Runs.filter((r) => r.cleared).length;
  const f1ClearRate = Math.round((f1Cleared / f1Runs.length) * 100);
  const f1AvgHpPct = round2(f1Runs.reduce((a, r) => a + r.hpPct, 0) / f1Runs.length);
  const f1AnyNan = f1Runs.some((r) => r.nan);

  const recCleared = f1Reckless.filter((r) => r.cleared).length;
  const recClearRate = Math.round((recCleared / f1Reckless.length) * 100);
  const recAvgHpPct = round2(f1Reckless.reduce((a, r) => a + r.hpPct, 0) / f1Reckless.length);

  const f8StarterRuns = [];
  const f8SynRuns = [];
  for (let i = 0; i < 4; i += 1) {
    f8StarterRuns.push(runCombatRoomSim(contentMod, 8101 + i * 37, "starter", 8, 18, "skilled"));
    f8SynRuns.push(runCombatRoomSim(contentMod, 8101 + i * 37, "synergyFusion", 8, 18, "skilled"));
  }
  const f8StarterClears = f8StarterRuns.filter((r) => r.cleared).length;
  const f8SynClears = f8SynRuns.filter((r) => r.cleared).length;
  const f8StarterAvgTime = round2(f8StarterRuns.reduce((a, r) => a + r.timeSec, 0) / f8StarterRuns.length);
  const f8SynAvgTime = round2(f8SynRuns.reduce((a, r) => a + r.timeSec, 0) / f8SynRuns.length);

  return {
    floor1Starter: {
      runs: f1Runs.length,
      cleared: f1Cleared,
      clearRatePct: f1ClearRate,
      avgEndHpPct: f1AvgHpPct,
      anyNan: f1AnyNan,
    },
    floor1Reckless: {
      runs: f1Reckless.length,
      cleared: recCleared,
      clearRatePct: recClearRate,
      avgEndHpPct: recAvgHpPct,
    },
    floor8Comparison: {
      runs: f8StarterRuns.length,
      starterClearRatePct: Math.round((f8StarterClears / f8StarterRuns.length) * 100),
      starterAvgTimeSec: f8StarterAvgTime,
      synergyClearRatePct: Math.round((f8SynClears / f8SynRuns.length) * 100),
      synergyAvgTimeSec: f8SynAvgTime,
      speedupRatio: round2(f8StarterAvgTime / Math.max(0.5, f8SynAvgTime)),
    },
  };
}

function evaluateCardEconomy(contentMod) {
  const ec = contentMod.BALANCE_PARAMS.cardEconomy;
  const totalGritForFullDeck = ec.gritByDeckSize.reduce((a, b) => a + b, 0);

  const mkDeckUnlockedProg = () => {
    const p = contentMod.createDefaultProgression("2026-12-23T12:00:00Z");
    p.highestBossCleared = 4;
    return p;
  };

  // 0. Locked deck (highestBossCleared === 0) -> MUST yield 0 drafts and 0 Grit
  const eLocked = createEngine({ content: contentMod, seed: 9100, skipCutscenes: true });
  eLocked.setProgression(contentMod.createDefaultProgression("2026-12-23T12:00:00Z"), "2026-12-23T12:00:00Z");
  eLocked.startRun({ heroIdx: 0, danger: 0, seed: 9100, skipCutscene: true });
  eLocked.state.roomsCleared = 2;
  eLocked.recordRoundEnded(false);
  const lockedDrafts = eLocked.state.draftsRemaining;
  const lockedGrit = eLocked.state.progression.seasonGrit;

  // 1. Suicide run (0 rooms, 0 kills, 0 bosses) -> MUST yield 0 drafts and 0 Grit
  const eSuicide = createEngine({ content: contentMod, seed: 9101, skipCutscenes: true });
  eSuicide.setProgression(mkDeckUnlockedProg(), "2026-12-23T12:00:00Z");
  eSuicide.startRun({ heroIdx: 0, danger: 0, seed: 9101, skipCutscene: true });
  eSuicide.recordRoundEnded(false);
  const suicideGrit = eSuicide.state.progression.seasonGrit;
  const suicideDrafts = eSuicide.state.draftsRemaining;

  // 2. Single meaningful Floor 1 loss (1 room cleared, 0 bosses) -> MUST yield 0 drafts, 1 Grit
  const eOneLoss = createEngine({ content: contentMod, seed: 9102, skipCutscenes: true });
  eOneLoss.setProgression(mkDeckUnlockedProg(), "2026-12-23T12:00:00Z");
  eOneLoss.startRun({ heroIdx: 0, danger: 0, seed: 9102, skipCutscene: true });
  eOneLoss.state.roomsCleared = 1;
  eOneLoss.recordRoundEnded(false);
  const oneLossGrit = eOneLoss.state.progression.seasonGrit;
  const oneLossDrafts = eOneLoss.state.draftsRemaining;

  // 3. Boss slay (1 boss) -> 1 draft; 3 bosses -> capped at maxDraftsPerRun (2)
  const eBoss1 = createEngine({ content: contentMod, seed: 9103, skipCutscenes: true });
  eBoss1.setProgression(mkDeckUnlockedProg(), "2026-12-23T12:00:00Z");
  eBoss1.startRun({ heroIdx: 0, danger: 0, seed: 9103, skipCutscene: true });
  eBoss1.state.bossesDefeatedRun = 1;
  eBoss1.recordRoundEnded(false);
  const boss1Drafts = eBoss1.state.draftsRemaining;

  const eBoss3 = createEngine({ content: contentMod, seed: 9104, skipCutscenes: true });
  eBoss3.setProgression(mkDeckUnlockedProg(), "2026-12-23T12:00:00Z");
  eBoss3.startRun({ heroIdx: 0, danger: 0, seed: 9104, skipCutscene: true });
  eBoss3.state.bossesDefeatedRun = 3;
  eBoss3.recordRoundEnded(true);
  const boss3Drafts = eBoss3.state.draftsRemaining;

  const minBossRunsForFullDeck = Math.ceil(9 / Math.max(1, ec.maxDraftsPerRun));

  return {
    totalGritForFullDeck,
    gritByDeckSize: ec.gritByDeckSize.slice(),
    lockedDrafts,
    lockedGrit,
    suicideGrit,
    suicideDrafts,
    oneLossGrit,
    oneLossDrafts,
    boss1Drafts,
    boss3Drafts,
    maxDraftsPerRun: ec.maxDraftsPerRun,
    minBossRunsForFullDeck,
  };
}

function evaluateAerialSystem(contentMod) {
  // 1. Dash-only immunity check (slash + sidearm deal 0 DMG, Blink collision damages & kills)
  const eImm = createEngine({ content: contentMod, seed: 9401, skipCutscenes: true });
  eImm.startRun({ heroIdx: 0, danger: 0, seed: 9401, skipCutscene: true, unlockAll: true });
  eImm.state.enemies = [];
  const f1 = eImm.spawnEnemy(4, 620, 520);
  const f2 = eImm.spawnEnemy(5, 720, 520);
  f1.spawnT = 0; f2.spawnT = 0;
  const hp1Start = f1.hp, hp2Start = f2.hp;
  eImm.damageEnemy(f1, 999, 100, 0, "SLASH", false);
  eImm.damageEnemy(f2, 999, 100, 0, "SHOT", false);
  const immunityOk = f1.hp === hp1Start && f2.hp === hp2Start && f1.z >= 100 && f2.z >= 100;
  eImm.damageEnemy(f1, 999, 100, 0, "DASH", true);
  eImm.damageEnemy(f2, 999, 100, 0, "DASH", true);
  const dashKillsOk = f1.hp === 0 && f2.hp === 0;

  // 2. TTK curve across F1 & F10
  const f1SkyClash = measureTarget(contentMod, "starter", 1, 4, { clash: true });
  const f1HawkClash = measureTarget(contentMod, "starter", 1, 5, { clash: true });
  const f10StarterSky = measureTarget(contentMod, "starter", 10, 4, { clash: true });
  const f10SynergySky = measureTarget(contentMod, "synergyFusion", 10, 4, { clash: true, slow: true });

  // 3. Dive-bomb ground-camping punishment vs airborne crystal-chaining sim
  function runAerialDuel(airborne) {
    const eng = createEngine({ content: contentMod, seed: 9410, skipCutscenes: true });
    configureBuild(eng, "starter", 2);
    const g = eng.state;
    g.phase = "playing";
    g.enemies = [];
    g.px = 1020; g.py = 580; g.pz = airborne ? 95 : 0; g.hp = g.maxHp;
    const s = eng.spawnEnemy(4, 1280, 560); s.spawnT = 0; s.attackT = 0.25;
    const h = eng.spawnEnemy(5, 760, 540); h.spawnT = 0; h.attackT = 0.25;
    const dt = contentMod.FIXED_DT;
    for (let step = 0; step < Math.floor(12 / dt); step += 1) {
      if (g.phase !== "playing" || g.enemies.length === 0) break;
      const tgt = g.enemies[0];
      const dx = tgt.x - g.px, dy = tgt.y - g.py, dl = Math.max(1, Math.hypot(dx, dy));
      if (!airborne) {
        // Ground camper: stands on the floor and only shuffles slightly
        eng.setInput({ moveX: 0, moveY: 0, blinkHeld: false, jumpHeld: false });
      } else {
        // Airborne crystal-chainer: jumps & blinks at flyers whenever charged
        const wantDash = g.blinkCharges > 0 && dl <= eng.getBlinkRange() + 72;
        if (g.pz < 30 && g.coyoteT > 0) {
          eng.setInput({ moveX: dx / dl, moveY: dy / dl, jumpReq: true, jumpHeld: true, blinkHeld: false });
        } else if (wantDash) {
          eng.setInput({ moveX: dx / dl, moveY: dy / dl, aimX: dx, aimY: dy, aimActive: true, jumpHeld: true, blinkExecReq: true });
        } else {
          eng.setInput({ moveX: dx / dl, moveY: dy / dl, jumpHeld: true, blinkHeld: false });
        }
      }
      eng.step(dt);
    }
    return {
      hpPct: round2((g.hp / Math.max(1, g.maxHp)) * 100),
      diveBombs: g.diveBombsTriggered || 0,
      clashes: g.aerialClashes || 0,
      cleared: g.enemies.length === 0,
    };
  }
  const camper = runAerialDuel(false);
  const aerialPlayer = runAerialDuel(true);

  // 4. Jump Crystal coverage check across all 3 combat room variants + boss room
  const eCov = createEngine({ content: contentMod, seed: 9420, skipCutscenes: true });
  eCov.startRun({ heroIdx: 0, danger: 0, seed: 9420, skipCutscene: true, unlockAll: true });
  const quadrants = [[480, 320], [1560, 320], [480, 820], [1560, 820], [1020, 570]];
  let minCrystalCount = 999;
  let worstQuadDist = 0;
  for (let v = 0; v < 4; v += 1) {
    const rm = { type: v === 3 ? contentMod.ROOM_BOSS : contentMod.ROOM_COMBAT, doors: 15, layer: 0 };
    eCov.decorateRoom3d(rm, 2, v);
    const anchors = rm.skyAnchors || [];
    if (anchors.length < minCrystalCount) minCrystalCount = anchors.length;
    for (const [qx, qy] of quadrants) {
      let best = 9999;
      for (const a of anchors) {
        const d = Math.hypot(a.x - qx, a.y - qy);
        if (d < best) best = d;
      }
      if (best > worstQuadDist) worstQuadDist = best;
    }
  }

  return {
    immunityOk: immunityOk && dashKillsOk,
    f1SkyClashTtk: f1SkyClash.execTtk,
    f1HawkClashTtk: f1HawkClash.execTtk,
    f10StarterSkyTtk: f10StarterSky.execTtk,
    f10SynergySkyTtk: f10SynergySky.execTtk,
    camper,
    aerialPlayer,
    minCrystalCount,
    worstQuadDist: Math.round(worstQuadDist),
  };
}

function evaluateProceduralLayouts(contentMod) {
  const eA = createEngine({ content: contentMod, seed: 31001, skipCutscenes: true });
  eA.startRun({ heroIdx: 0, danger: 0, seed: 31001, skipCutscene: true, unlockAll: true });
  const eB = createEngine({ content: contentMod, seed: 42007, skipCutscenes: true });
  eB.startRun({ heroIdx: 0, danger: 0, seed: 42007, skipCutscene: true, unlockAll: true });

  const fingerprint = (rm) => {
    const pStr = (rm.plats || []).map((p) => `${p.x},${p.y},${p.w},${p.z},${p.moveAxis || "s"}`).join("|");
    const pilStr = (rm.pillars || []).map((p) => `${p.x},${p.y}`).join("|");
    return `${rm.layoutArchetype || "x"}::${pStr}::${pilStr}`;
  };

  const startA = eA.curRoom();
  const startB = eB.curRoom();
  const startDiffers = fingerprint(startA) !== fingerprint(startB);

  const sampleRooms = [startA, startB];
  const collectCombat = (eng) => {
    const all = eng.state.rooms3d.flat(2).filter((r) => r.exists && r.type === contentMod.ROOM_COMBAT);
    return all.slice(0, 5);
  };
  sampleRooms.push(...collectCombat(eA), ...collectCombat(eB));

  const fpSet = new Set();
  const archSet = new Set();
  let overlaps = 0;
  let doorBlocks = 0;
  let badSummits = 0;

  for (const rm of sampleRooms) {
    fpSet.add(fingerprint(rm));
    if (rm.layoutArchetype) archSet.add(rm.layoutArchetype);
    const solids = (rm.plats || []).filter((p) => !p.floating).concat(rm.pillars || []);
    for (let i = 0; i < solids.length; i += 1) {
      const a = solids[i];
      const ax1 = a.x + a.w, ay1 = a.y + a.h;
      if (a.x < contentMod.ROOM_W * 0.5 + 170 && ax1 > contentMod.ROOM_W * 0.5 - 170 && (a.y < contentMod.WALL_T + 130 || ay1 > contentMod.ROOM_H - contentMod.WALL_T - 130)) doorBlocks += 1;
      if (a.y < contentMod.ROOM_H * 0.5 + 145 && ay1 > contentMod.ROOM_H * 0.5 - 145 && (a.x < contentMod.WALL_T + 140 || ax1 > contentMod.ROOM_W - contentMod.WALL_T - 140)) doorBlocks += 1;
      for (let j = i + 1; j < solids.length; j += 1) {
        const b = solids[j];
        if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) overlaps += 1;
      }
    }
    if ((rm.doors & contentMod.DOOR_UP) || rm.type === contentMod.ROOM_TREASURE) {
      const maxZ = Math.max(0, ...(rm.plats || []).map((p) => p.z || 0));
      if (maxZ < 180) badSummits += 1;
    }
  }

  return {
    totalSampled: sampleRooms.length,
    uniqueCount: fpSet.size,
    archetypeCount: archSet.size,
    archetypes: Array.from(archSet),
    startDiffers,
    overlaps,
    doorBlocks,
    badSummits,
    ok: startDiffers && fpSet.size >= Math.max(10, sampleRooms.length - 1) && archSet.size >= 3 && overlaps === 0 && doorBlocks === 0 && badSummits === 0,
  };
}

function evaluateBalance(opts) {
  const options = opts || {};
  const contentMod = makeContentWithOverrides(options.overrideParams);
  const skipSim = Boolean(options.skipSim);
  const bal = contentMod.BALANCE_PARAMS;

  const f1SwarmUnexp = measureTarget(contentMod, "starter", 1, 0, { exposed: false });
  const f1SwarmExp = measureTarget(contentMod, "starter", 1, 0, { exposed: true });
  const f1BruteExp = measureTarget(contentMod, "starter", 1, 1, { exposed: true });
  const f1BossExp = measureTarget(contentMod, "starter", 1, 7, { exposed: true });

  const f3MidBrute = measureTarget(contentMod, "midRun", 3, 1, { exposed: true });
  const f10StarterSwarm = measureTarget(contentMod, "starter", 10, 0, { exposed: true });
  const f10StarterBoss = measureTarget(contentMod, "starter", 10, 10, { exposed: true });
  const f10UnfocusedBoss = measureTarget(contentMod, "unfocused", 10, 10, { exposed: true });
  const f10SynergyBoss = measureTarget(contentMod, "synergyFusion", 10, 10, { exposed: true, slow: true });
  const f10MythicBoss = measureTarget(contentMod, "endgameMythic", 10, 10, { exposed: true, slow: true });
  const f5UnfocusedBrute = measureTarget(contentMod, "unfocused", 5, 1, { exposed: true });
  const f5SynergyBrute = measureTarget(contentMod, "synergyFusion", 5, 1, { exposed: true, slow: true });

  const synergyMultVsUnfocused = round2(f5SynergyBrute.execDmg / Math.max(1, f5UnfocusedBrute.execDmg));
  const cardEconomy = evaluateCardEconomy(contentMod);
  const failedExecPunish = evaluateFailedExecPunish(contentMod);
  const aerial = evaluateAerialSystem(contentMod);
  const procLayouts = evaluateProceduralLayouts(contentMod);

  // Floor 1..5 gold economy vs merchant prices (drives the real engine: rooms, waves, crates, shop rolls)
  const economy = evaluateEconomy(contentMod);
  const expectedF1Gold = Math.round(economy.f1Gold);
  const f1GoldToShopRatio = round2(economy.f1GearBuys);
  const f2Density = economy.perFloor[1] ? economy.perFloor[1].avgEnemiesPerCombatRoom : 0;
  const densityRamp = round2(f2Density / Math.max(0.1, economy.f1EnemiesPerRoom));

  // Floor 1..10 table
  const floorTable = [];
  for (let fl = 1; fl <= 10; fl += 1) {
    const buildId = fl <= 2 ? "starter" : (fl <= 5 ? "midRun" : (fl <= 8 ? "mastery4" : "synergyFusion"));
    const sw = measureTarget(contentMod, buildId, fl, 0, { exposed: true, slow: fl >= 9 });
    const br = measureTarget(contentMod, buildId, fl, 1, { exposed: true, slow: fl >= 9 });
    floorTable.push({
      floor: fl,
      build: buildId,
      swarmerHp: sw.hp,
      swarmerDmg: sw.enemyDmg,
      swarmerExecTtk: sw.execTtk,
      bruteExecTtk: br.execTtk,
      execDmg: sw.execDmg,
      hitsToDieSwarmer: sw.hitsToDie,
    });
  }

  // Hero parity on Floor 1
  const heroParity = contentMod.HEROES.map((h, idx) => {
    const eng = createEngine({ content: contentMod, seed: 6100 + idx, skipCutscenes: true });
    eng.startRun({ heroIdx: idx, danger: 0, seed: 6100 + idx, skipCutscene: true });
    const sd = contentMod.SIDEARMS[h.startGun];
    const gunDps = (sd.dmg * sd.proj) / sd.cd;
    const ehp = h.hp * (1 + h.armor * 0.09);
    const composite = Math.sqrt(ehp * (gunDps + 20));
    return { id: h.id, name: h.name, hp: h.hp, armor: h.armor, gunDps: round2(gunDps), ehp: round2(ehp), composite: round2(composite) };
  });
  const meanComp = heroParity.reduce((a, h) => a + h.composite, 0) / heroParity.length;
  let maxHeroDevPct = 0;
  for (const h of heroParity) {
    const dev = Math.abs(h.composite - meanComp) / Math.max(0.01, meanComp) * 100;
    h.devPct = round2(dev);
    if (dev > maxHeroDevPct) maxHeroDevPct = dev;
  }

  // Monotonic curves check
  let monoOk = true;
  for (let i = 1; i < floorTable.length; i += 1) {
    if (floorTable[i].swarmerHp <= floorTable[i - 1].swarmerHp || floorTable[i].swarmerDmg < floorTable[i - 1].swarmerDmg) {
      monoOk = false;
    }
  }
  const dHpRatios = [];
  for (let i = 1; i < contentMod.DANGER_HP.length; i += 1) {
    const r = contentMod.DANGER_HP[i] / contentMod.DANGER_HP[i - 1];
    dHpRatios.push(round2(r));
    if (r <= 1.0) monoOk = false;
  }
  const floorHpRatio = round2(bal.floorHpBase);
  const minDangerHpRatio = Math.min(...dHpRatios);
  const maxDangerHpRatio = Math.max(...dHpRatios);

  const sims = skipSim ? null : runBalanceSimulations(contentMod);

  const checks = [];
  const recommendations = [];
  const pushCheck = (id, label, value, target, ok, weight, rec) => {
    checks.push({ id, label, value, target, ok, weight });
    if (!ok && rec) recommendations.push({ id, message: rec });
  };

  // 1. Opening TTK
  pushCheck(
    "f1-unexposed-ttk",
    "F1 Swarmer unexposed Blink hits",
    f1SwarmUnexp.unexposedTtk,
    ">= 2.0",
    f1SwarmUnexp.unexposedTtk >= 2.0,
    10,
    `Raise enemyBase.swarmer.hp (currently ${bal.enemyBase.swarmer.hp}) or lower BLINK_BASE_DMG[0] so unexposed Blinks take >= 2 hits.`
  );
  pushCheck(
    "f1-exposed-ttk",
    "F1 Swarmer Exposed Execute hits",
    f1SwarmExp.execTtk,
    "<= 1.0",
    f1SwarmExp.execTtk <= 1.0,
    14,
    `Raise execBaseMult (currently ${bal.execBaseMult}) or lower enemyBase.swarmer.hp so Expose -> Execute 1-shots Swarmers.`
  );
  pushCheck(
    "f1-brute-ttk",
    "F1 Brute Exposed Execute hits",
    f1BruteExp.execTtk,
    "1.8 - 3.5",
    f1BruteExp.execTtk >= 1.8 && f1BruteExp.execTtk <= 3.5,
    8,
    `Tune enemyBase.brute.hp (currently ${bal.enemyBase.brute.hp}) so Brutes take 2-3 Executes.`
  );
  pushCheck(
    "f1-boss-ttk",
    "F1 Boss Exposed Execute hits",
    f1BossExp.execTtk,
    "5.0 - 10.0",
    f1BossExp.execTtk >= 5.0 && f1BossExp.execTtk <= 10.0,
    8,
    `Tune enemyBase.bossBase (currently ${bal.enemyBase.bossBase}) so Floor 1 Boss takes 5-10 Executes.`
  );

  // 2. Early Lethality / Survivability (die faster earlier so builds feel thrilling!)
  pushCheck(
    "f1-swarmer-htd",
    "F1 D0 Hits-to-Die (Swarmer)",
    f1SwarmExp.hitsToDie,
    "4.5 - 7.5",
    f1SwarmExp.hitsToDie >= 4.5 && f1SwarmExp.hitsToDie <= 7.5,
    10,
    `Tune enemyBase.swarmer.dmg (currently ${bal.enemyBase.swarmer.dmg}) or starter hero HP so early danger feels real.`
  );
  pushCheck(
    "f1-brute-htd",
    "F1 D0 Hits-to-Die (Brute)",
    f1BruteExp.hitsToDie,
    "3.0 - 5.5",
    f1BruteExp.hitsToDie >= 3.0 && f1BruteExp.hitsToDie <= 5.5,
    8,
    `Tune enemyBase.brute.dmg (currently ${bal.enemyBase.brute.dmg}) or starter hero HP so Brutes are scary early.`
  );
  pushCheck(
    "no-free-heal-baseline",
    "Baseline free heals (room / exec kill)",
    `${bal.roomClearHeal || 0} / ${bal.execKillHeal || 0}`,
    "0 / 0",
    (bal.roomClearHeal || 0) === 0 && (bal.execKillHeal || 0) === 0,
    8,
    "Keep roomClearHeal and execKillHeal at 0 so healing must come from pickups, elixirs, or builds."
  );
  pushCheck(
    "failed-exec-punish",
    "Failed Exec stumble & Phantom Bounce perk",
    `stumble=${failedExecPunish.baseStumble}s stun=${failedExecPunish.baseBruteStun} perkStumble=${failedExecPunish.perkStumble}s perkStun=${failedExecPunish.perkBruteStun}`,
    "base stumble+no-stun / perk safe",
    failedExecPunish.ok,
    12,
    "Ensure failed baseline Executes trigger Stumble with no stun/free-charge-refund, while Phantom Bounce perk makes bounces safe."
  );

  // 3. Execute Reward
  pushCheck(
    "exec-reward-ratio",
    "Execute vs Unexposed Blink ratio",
    f1SwarmExp.execMult,
    "2.0x - 2.8x",
    f1SwarmExp.execMult >= 2.0 && f1SwarmExp.execMult <= 2.8,
    8,
    `Set execBaseMult within 2.0 - 2.8 (currently ${bal.execBaseMult}).`
  );

  // 4. Power Divergence
  pushCheck(
    "f10-starter-punished",
    "F10 Starter Swarmer / Boss Executes",
    `${f10StarterSwarm.execTtk} / ${f10StarterBoss.execTtk}`,
    ">= 5.0 / >= 30",
    f10StarterSwarm.execTtk >= 5.0 && f10StarterBoss.execTtk >= 30,
    8,
    `Raise floorHpBase (currently ${bal.floorHpBase}) or finalBossHp so unfocused builds fall behind by Floor 10.`
  );
  pushCheck(
    "synergy-divergence",
    "F5 Synergy+M4 vs Unfocused burst ratio",
    synergyMultVsUnfocused,
    ">= 3.0x",
    synergyMultVsUnfocused >= 3.0,
    10,
    "Boost branch mastery or fusion multipliers so synergistic builds clearly outscale unfocused builds."
  );

  // 5. Hero Parity
  pushCheck(
    "hero-parity",
    "Max Hero composite deviation",
    `${round2(maxHeroDevPct)}%`,
    "<= 22%",
    maxHeroDevPct <= 22,
    6,
    "Adjust HEROES hp/armor or SIDEARMS dmg/cd to bring all 4 heroes within ±22% composite power."
  );

  // 6. Monotonic Curves
  pushCheck(
    "monotonic-curves",
    "Floor/Danger curve ratios",
    `F:${floorHpRatio}x D:${minDangerHpRatio}-${maxDangerHpRatio}x`,
    "F:1.18-1.30 D:1.16-1.28",
    monoOk && floorHpRatio >= 1.18 && floorHpRatio <= 1.30 && minDangerHpRatio >= 1.16 && maxDangerHpRatio <= 1.28,
    6,
    "Keep floorHpBase in 1.18-1.30 and DANGER_HP step ratios in 1.16-1.28."
  );

  // 7. Mid-Game Anti-Trivialization & Final Boss Engagement
  pushCheck(
    "midgame-not-trivial",
    "F3 Mid-Run Brute Exposed Executes",
    f3MidBrute.execTtk,
    "0.9 - 2.6",
    f3MidBrute.execTtk >= 0.9 && f3MidBrute.execTtk <= 2.6,
    8,
    "Tighten mid-game Execute/Cryo/Mastery multipliers so F3 Brutes aren't trivialized."
  );
  pushCheck(
    "f10-boss-engaging",
    "F10 Synergy Final Boss Executes",
    f10SynergyBoss.execTtk,
    "2.5 - 9.0",
    f10SynergyBoss.execTtk >= 2.5 && f10SynergyBoss.execTtk <= 9.0,
    8,
    "Tune finalBossHp or additive Execute bonuses so F10 Final Boss stays engaging (2.5-9 Executes)."
  );

  // 8. Card-Economy Pacing (no 1:1 free handouts, anti-suicide gate, boss rewards)
  pushCheck(
    "card-no-free-handout",
    "1 meaningful loss (0 bosses) drafts/Grit",
    `${cardEconomy.oneLossDrafts} / ${cardEconomy.oneLossGrit}`,
    "0 / 1",
    cardEconomy.oneLossDrafts === 0 && cardEconomy.oneLossGrit === 1,
    10,
    "Require >= 2 meaningful losses (Grit) or a boss kill for card drafts — never 1-for-1."
  );
  pushCheck(
    "card-anti-suicide",
    "Suicide loss (0 rooms/kills) drafts/Grit",
    `${cardEconomy.suicideDrafts} / ${cardEconomy.suicideGrit}`,
    "0 / 0",
    cardEconomy.suicideDrafts === 0 && cardEconomy.suicideGrit === 0,
    8,
    "Enforce minRoomsForGrit >= 1 so quitting/dying instantly cannot farm cards."
  );
  pushCheck(
    "card-boss-reward",
    "Boss draft (1 boss / 3 bosses cap)",
    `${cardEconomy.boss1Drafts} / ${cardEconomy.boss3Drafts} (min ${cardEconomy.minBossRunsForFullDeck} runs)`,
    "1 / <=2 (min >=5)",
    cardEconomy.boss1Drafts >= 1 && cardEconomy.boss3Drafts <= cardEconomy.maxDraftsPerRun && cardEconomy.minBossRunsForFullDeck >= 5,
    8,
    "Grant 1 draft per boss kill capped at maxDraftsPerRun (2) so decks earn across multiple runs."
  );
  pushCheck(
    "card-grit-pacing",
    "Total Grit losses for full 9-card deck",
    cardEconomy.totalGritForFullDeck,
    "24 - 45",
    cardEconomy.totalGritForFullDeck >= 24 && cardEconomy.totalGritForFullDeck <= 45,
    8,
    "Keep sum(cardEconomy.gritByDeckSize) between 24 and 45 meaningful losses for a full weekly season."
  );

  // 9. Floor 1 Gold / Shop Affordability
  pushCheck(
    "f1-economy-pacing",
    "F1 full-clear gold / avg Rare+ shop gear price",
    `${expectedF1Gold}G (${f1GoldToShopRatio}x)`,
    "1.3x - 2.2x",
    f1GoldToShopRatio >= 1.3 && f1GoldToShopRatio <= 2.2,
    6,
    "Tune BALANCE_PARAMS.economy payouts or shop prices so a Floor 1 full clear affords 1-2 meaningful purchases."
  );
  pushCheck(
    "shop-no-buyout",
    "F1-F5 full-clear gold vs whole-shop cost & gear buys",
    `max ${economy.maxBuyoutPct}% of shop | ${economy.minGearBuys}-${economy.maxGearBuys} gear buys`,
    "< 75% | 1.0 - 2.4",
    economy.maxBuyoutPct < 75 && economy.minGearBuys >= 1.0 && economy.maxGearBuys <= 2.4,
    8,
    "Lower economy.enemyGold / enemyGoldFloorMult / crate payouts or raise shop per-floor pricing so no floor can buy out the merchant."
  );
  pushCheck(
    "f1-density-ramp",
    "F1 enemies per combat room & F2/F1 density ramp",
    `${economy.f1EnemiesPerRoom} | ${densityRamp}x`,
    ">= 5.5 | <= 2.0x",
    economy.f1EnemiesPerRoom >= 5.5 && densityRamp <= 2.0,
    8,
    "Tune BALANCE_PARAMS.pacing.waveCountByFloor / reinforceMinZoneByFloor so Floor 1 rooms feel populated and Floor 2 is not a density cliff."
  );

  // 10. Simulations
  if (sims) {
    pushCheck(
      "sim-f1-clear",
      "Sim F1 Skilled clear rate / avg HP%",
      `${sims.floor1Starter.clearRatePct}% / ${sims.floor1Starter.avgEndHpPct}%`,
      ">= 60% / <= 92%",
      !sims.floor1Starter.anyNan && sims.floor1Starter.clearRatePct >= 60 && sims.floor1Starter.avgEndHpPct <= 92,
      10,
      "Keep skilled F1 starter clears achievable (>=60%) with real tension (avg end HP <= 92%)."
    );
    pushCheck(
      "sim-f1-reckless-punished",
      "Sim F1 Reckless blind-blink clear / HP%",
      `${sims.floor1Reckless.clearRatePct}% / ${sims.floor1Reckless.avgEndHpPct}%`,
      "<= 75% or <= 50% HP",
      sims.floor1Reckless.clearRatePct <= 75 || sims.floor1Reckless.avgEndHpPct <= 50,
      10,
      "Increase failed-execute punishment or early enemy damage so blind blinking dies/bleeds early."
    );
    pushCheck(
      "sim-f8-divergence",
      "Sim F8 Synergy vs Starter speedup",
      `${sims.floor8Comparison.speedupRatio}x (${sims.floor8Comparison.synergyClearRatePct}% vs ${sims.floor8Comparison.starterClearRatePct}%)`,
      ">= 2.0x or higher clear%",
      sims.floor8Comparison.synergyClearRatePct > sims.floor8Comparison.starterClearRatePct || sims.floor8Comparison.speedupRatio >= 2.0,
      8,
      "Strengthen late-floor synergy advantage or increase floorHpBase so unfocused Floor 8 feels tougher."
    );
  }

  // 11. Aerial Flying Creatures & Jump Crystal Parity
  pushCheck(
    "aerial-dash-only-immunity",
    "Flyers immune to ground, killable by Dash",
    aerial.immunityOk ? "IMMUNE/DASH-KILL" : "BROKEN",
    "IMMUNE/DASH-KILL",
    aerial.immunityOk,
    10,
    "Ensure kind=4 and kind=5 ignore non-blink damageEnemy calls while Blink Dash damages and kills them aloft."
  );
  pushCheck(
    "aerial-ttk-curve",
    "Aerial Clash TTK (F1 Sky/Hawk | F10 St/Syn)",
    `${aerial.f1SkyClashTtk}/${aerial.f1HawkClashTtk} | ${aerial.f10StarterSkyTtk}/${aerial.f10SynergySkyTtk}`,
    "0.5-1.3 / 0.7-1.7 | >=4.5 / <=1.6",
    aerial.f1SkyClashTtk >= 0.5 && aerial.f1SkyClashTtk <= 1.3
      && aerial.f1HawkClashTtk >= 0.7 && aerial.f1HawkClashTtk <= 1.7
      && aerial.f10StarterSkyTtk >= 4.5 && aerial.f10SynergySkyTtk <= 1.6,
    8,
    "Tune BALANCE_PARAMS.enemyBase.skyStriker/diveHawk hp so F1 aerial clashes feel crisp and F10 scales cleanly."
  );
  pushCheck(
    "aerial-divebomb-punish",
    "Dive-bomb punishes camp vs Air Crystal",
    `camp=${aerial.camper.hpPct}% (${aerial.camper.diveBombs}d) vs air=${aerial.aerialPlayer.hpPct}% (${aerial.aerialPlayer.clashes}c)`,
    "dive>=1 & air HP >= camp",
    aerial.camper.diveBombs >= 1 && aerial.aerialPlayer.hpPct >= aerial.camper.hpPct && (aerial.aerialPlayer.clashes >= 1 || aerial.aerialPlayer.cleared),
    8,
    "Keep groundCampT dive-bomb threshold brisk so staying grounded triggers dive-bombs while aerial dashing excels."
  );
  pushCheck(
    "aerial-crystal-coverage",
    "Jump Crystal count & worst quadrant dist",
    `min=${aerial.minCrystalCount} crystals | ${aerial.worstQuadDist}px`,
    ">= 5 | <= 520px",
    aerial.minCrystalCount >= 5 && aerial.worstQuadDist <= 520,
    6,
    "Add Jump Crystals across room quadrants so a crystal is always reachable within Blink range."
  );

  // 12. Procedural 3D Platforming Uniqueness & Solvability
  pushCheck(
    "procedural-layout-uniqueness",
    "Procedural room variety & clearance",
    `${procLayouts.uniqueCount}/${procLayouts.totalSampled} uniq | ${procLayouts.archetypeCount} arch | ov=${procLayouts.overlaps} dr=${procLayouts.doorBlocks}`,
    "uniq>=N-1 arch>=3 ov=0 dr=0",
    procLayouts.ok,
    8,
    "Ensure decorateRoom3d generates unique, non-overlapping, doorway-safe layouts per run seed and room."
  );

  // 13. Boss-Gated Progression & Extended Floor Depth
  const eProg = createEngine({ content: contentMod, seed: 9955, skipCutscenes: true });
  eProg.setProgression(contentMod.createDefaultProgression("2026-12-23T12:00:00Z"), "2026-12-23T12:00:00Z");
  eProg.startRun({ heroIdx: 0, danger: 0, seed: 9955, skipCutscene: true });
  const l0Blocked = eProg.hasMechanic("blink") && !eProg.hasMechanic("blinkExec") && eProg.state.blinkMaxCharges === 1 && !eProg.hasMechanic("glide") && !eProg.hasMechanic("skyBlink") && !eProg.hasMechanic("deck") && !eProg.hasMechanic("techForge");
  const l0DepthOk = eProg.state.floorSealsRequired >= 2 && eProg.state.maxFloorDepth >= 4 && eProg.state.rooms3d.flat(2).some((r) => r.exists && r.isEliteRoom);
  eProg.state.runBossUnlockLevel = 1;
  const l1BlinkOk = eProg.hasMechanic("blink") && eProg.hasMechanic("blinkExec") && !eProg.hasMechanic("glide");
  eProg.state.runBossUnlockLevel = 2;
  const l2GlideOk = eProg.hasMechanic("glide") && !eProg.hasMechanic("skyBlink");
  eProg.state.runBossUnlockLevel = 3;
  const l3SkyOk = eProg.hasMechanic("skyBlink") && !eProg.hasMechanic("deck");
  eProg.state.runBossUnlockLevel = 4;
  const l4DeckOk = eProg.hasMechanic("deck") && !eProg.hasMechanic("techForge");
  eProg.state.progression.highestBossCleared = 5;
  eProg.startRun({ heroIdx: 0, danger: 0, seed: 9956, skipCutscene: true });
  const resetPerRunOk = eProg.getEffectiveUnlockLevel() === 0 && eProg.hasMechanic("blink") && !eProg.hasMechanic("blinkExec");
  eProg.setDeckMode("eternal");
  const eternalFullOk = eProg.getEffectiveUnlockLevel() === 9 && eProg.hasMechanic("techForge");
  const progOk = l0Blocked && l0DepthOk && l1BlinkOk && l2GlideOk && l3SkyOk && l4DeckOk && resetPerRunOk && eternalFullOk && cardEconomy.lockedDrafts === 0 && cardEconomy.lockedGrit === 0;
  pushCheck(
    "progression-boss-gating",
    "Boss-gated unlocks & extended floor depth",
    `L0=${l0Blocked} depth=${eProg.state.maxFloorDepth} seals=${eProg.state.floorSealsRequired} L1=${l1BlinkOk} L2=${l2GlideOk} L3=${l3SkyOk} L4=${l4DeckOk}`,
    "gated + depth>=4 + seals>=2",
    progOk,
    10,
    "Ensure Level 0 blocks Blink/advanced mechanics, Boss 1/2/3/4 unlock Blink/Glide/Sky/Deck in order, and floors have seals + elite rooms."
  );

  const totalWeight = checks.reduce((a, c) => a + c.weight, 0);
  const earnedWeight = checks.reduce((a, c) => a + (c.ok ? c.weight : 0), 0);
  const balanceScore = Math.round((earnedWeight / Math.max(1, totalWeight)) * 100);
  const failedChecks = checks.filter((c) => !c.ok);
  const pass = failedChecks.length === 0 && balanceScore >= 85;

  return {
    ok: true,
    pass,
    balanceScore,
    verdict: pass ? "BALANCED" : "OUT_OF_BALANCE",
    failedCount: failedChecks.length,
    params: bal,
    summary: {
      f1SwarmUnexp,
      f1SwarmExp,
      f1BruteExp,
      f1BossExp,
      f3MidBrute,
      f10StarterSwarm,
      f10StarterBoss,
      f10UnfocusedBoss,
      f10SynergyBoss,
      f10MythicBoss,
      synergyMultVsUnfocused,
      maxHeroDevPct: round2(maxHeroDevPct),
      f1GoldToShopRatio,
      densityRamp,
    },
    economy,
    cardEconomy,
    failedExecPunish,
    aerial,
    procLayouts,
    floorTable,
    heroParity,
    simulations: sims,
    checks,
    recommendations,
  };
}

module.exports = { evaluateBalance, evaluateCardEconomy, evaluateFailedExecPunish, runBalanceSimulations, runCombatRoomSim, measureTarget };

if (require.main === module) {
  const res = evaluateBalance({ skipSim: process.argv.includes("--skip-sim") });
  if (process.argv.includes("--json")) {
    process.stdout.write(JSON.stringify(res, null, 2) + "\n");
  } else {
    for (const c of res.checks) {
      process.stdout.write(`${c.ok ? "PASS" : "FAIL"}  ${c.id.padEnd(30)} ${String(c.value).padEnd(44)} target ${c.target}\n`);
    }
    if (res.economy) {
      for (const p of res.economy.perFloor) {
        process.stdout.write(`ECON  F${p.floor} gold=${p.avgGold}G shop=${p.shopTotal}G gear=${p.avgGearPrice}G buys=${p.gearBuys} buyout=${p.buyoutPct}% enemies/room=${p.avgEnemiesPerCombatRoom}\n`);
      }
    }
    process.stdout.write(`balanceScore=${res.balanceScore}/100 failed=${res.failedCount} verdict=${res.verdict}\n`);
  }
  process.exitCode = res.pass ? 0 : 1;
}
