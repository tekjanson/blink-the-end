"use strict";

// Gold economy & Floor pacing model (Bounty Rows 1 & 2).
// Drives the REAL engine (generateFloor / enterRoom / spawnWaveEnemies / openShop) so the
// estimate always tracks the live payout constants in BALANCE_PARAMS.economy & .pacing.

const { createEngine } = require("../public/game-engine");

function round2(v) {
  return Math.round(v * 100) / 100;
}

// Expected enemy scrap (mirrors combat-damage fractional accumulator incl. per-floor trash decay)
function sumGold(list, contentMod, floorNum) {
  const decay = (contentMod && contentMod.BALANCE_PARAMS.economy.enemyGoldFloorMult) || 1;
  const trashMult = Math.pow(decay, Math.max(0, (floorNum || 1) - 1));
  return list.reduce((a, e) => a + (e && e.gold ? e.gold * (e.kind >= 7 ? 1 : trashMult) : 0), 0);
}

// Full-clear gold for one generated floor (greedy player: every room, crate, chest, relic, boss).
function estimateFloorGold(contentMod, floorNum, seed) {
  const c = contentMod;
  const ec = c.BALANCE_PARAMS.economy;
  const eng = createEngine({ content: c, seed, skipCutscenes: true });
  eng.startRun({ heroIdx: 0, danger: 0, seed, skipCutscene: true, unlockAll: floorNum > 1 });
  eng.generateFloor(floorNum, seed + 77);
  const g = eng.state;
  const crateAvg = ec.goldCrateMin + (ec.goldCrateSpread - 1) / 2;
  const tally = { enemies: 0, crates: 0, clears: 0, seals: 0, elite: 0, treasure: 0, shrine: 0, lore: 0, boss: 0, start: floorNum === 1 ? ec.startGold : 0 };
  let combatRooms = 0;
  let enemyCount = 0;
  const cells = [];
  for (let z = 0; z < g.rooms3d.length; z += 1) {
    for (let y = 0; y < c.GRID_SZ; y += 1) {
      for (let x = 0; x < c.GRID_SZ; x += 1) {
        const rm = g.rooms3d[z][y][x];
        if (rm.exists) cells.push({ x, y, z, rm });
      }
    }
  }
  for (const cell of cells) {
    const rm = cell.rm;
    if (rm.lorePuzzle && rm.lorePuzzle.active) tally.lore += ec.loreGold;
    if (rm.type === c.ROOM_COMBAT) {
      const waves = rm.wavesLeft || 0;
      eng.enterRoom(cell.x, cell.y, 0, cell.z);
      combatRooms += 1;
      tally.enemies += sumGold(g.enemies, c, floorNum);
      enemyCount += g.enemies.length;
      tally.crates += g.crates.filter((cr) => cr.kind === c.CRATE_GOLD).length * crateAvg;
      for (let w = 0; w < waves; w += 1) {
        g.enemies = [];
        eng.spawnWaveEnemies(3 + (floorNum > 3 ? 2 : 1));
        tally.enemies += sumGold(g.enemies, c, floorNum);
        enemyCount += g.enemies.length;
      }
      g.enemies = [];
      tally.clears += ec.roomClearGold;
      if (rm.hasSeal) tally.seals += ec.sealGold;
      if (rm.isEliteRoom) tally.elite += ec.eliteGold;
    } else if (rm.type === c.ROOM_TREASURE) {
      tally.treasure += ec.treasureGold;
    } else if (rm.type === c.ROOM_SHRINE) {
      g.enemies = [];
      eng.spawnWaveEnemies(5);
      tally.shrine += ec.shrineGold + sumGold(g.enemies, c, floorNum);
      g.enemies = [];
    } else if (rm.type === c.ROOM_BOSS) {
      tally.boss += floorNum === c.MAX_FLOORS ? ec.enemyGold.finalBoss : ec.enemyGold.boss;
    }
  }
  const total = Object.values(tally).reduce((a, v) => a + v, 0);
  // Shop prices for this floor (real rollShopSlots)
  g.phase = "playing";
  eng.openShop();
  const prices = g.shop.map((s) => s.price);
  const gearPrices = g.shop.filter((s) => s.kind === 0).map((s) => s.price);
  return {
    total: round2(total),
    tally,
    combatRooms,
    enemyCount,
    avgEnemiesPerCombatRoom: round2(enemyCount / Math.max(1, combatRooms)),
    shopTotal: prices.reduce((a, v) => a + v, 0),
    cheapestGear: Math.min(...gearPrices),
    avgGearPrice: round2(gearPrices.reduce((a, v) => a + v, 0) / Math.max(1, gearPrices.length)),
    cheapestItem: Math.min(...prices),
  };
}

function evaluateEconomy(contentMod, opts) {
  const floors = (opts && opts.floors) || [1, 2, 3, 4, 5];
  const seeds = (opts && opts.seeds) || [9101, 9203, 9307, 9419, 9521, 9631];
  const ec = contentMod.BALANCE_PARAMS.economy;
  const perFloor = floors.map((fl) => {
    const runs = seeds.map((s) => estimateFloorGold(contentMod, fl, s + fl * 13));
    const avg = (k) => round2(runs.reduce((a, r) => a + r[k], 0) / runs.length);
    const maxGold = Math.max(...runs.map((r) => r.total));
    const shopTotal = avg("shopTotal");
    const avgGearPrice = avg("avgGearPrice");
    return {
      floor: fl,
      avgGold: avg("total"),
      maxGold: round2(maxGold),
      avgEnemiesPerCombatRoom: avg("avgEnemiesPerCombatRoom"),
      combatRooms: avg("combatRooms"),
      shopTotal,
      avgGearPrice,
      gearBuys: round2(avg("total") / Math.max(1, avgGearPrice)),
      buyoutPct: round2((maxGold / Math.max(1, shopTotal)) * 100),
    };
  });
  // Worst-case Gold Find (capped) only multiplies enemy drops
  const maxFindPct = Math.min(ec.goldFindCap, ec.charmGoldPct[3] + 15 + ec.apexGoldPct);
  const f1 = perFloor[0];
  const maxBuyoutPct = Math.max(...perFloor.map((p) => p.buyoutPct));
  const minGearBuys = Math.min(...perFloor.map((p) => p.gearBuys));
  const maxGearBuys = Math.max(...perFloor.map((p) => p.gearBuys));
  return {
    perFloor,
    maxFindPct,
    f1Gold: f1.avgGold,
    f1GearBuys: f1.gearBuys,
    f1EnemiesPerRoom: f1.avgEnemiesPerCombatRoom,
    maxBuyoutPct,
    minGearBuys,
    maxGearBuys,
    ok: maxBuyoutPct < 100 && minGearBuys >= 1.0 && maxGearBuys <= 2.4,
  };
}

module.exports = { estimateFloorGold, evaluateEconomy };
