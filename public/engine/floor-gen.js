(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.floorGen = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  return function attach_floorGen(ctx) {
    const { g, content, opts, director, paperMathMod, paperDirMod, PI, clamp, makeRng, compactInPlace, onSfx, onLoreUnlock, onCutsceneSeen, onProgressionChange } = ctx;
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, WALL_T, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, MAX_FLOORS, BAG_SIZE, MAX_SHOPS, CRATE_GOLD, CRATE_TNT, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RARITY_NAMES, SLOT_NAMES, DANGER_HP, DANGER_DMG, BOSS_NAMES, DX, DY } = content;
    const { rand, randInt, randf } = ctx;
    function tryTriggerQte(e, btn) {
      if (!ctx.hasMechanic("qteFusion")) return false;
      if (g.qte.active || g.invuln > 0) return false;
      g.qte = { active: true, btn, timer: 0.5, srcUid: e ? e.uid : 0 };
      onSfx("crit");
      return true;
    }

    // Pacing helpers (BALANCE_PARAMS.pacing): base wave size & reinforcement-zone gate per floor
    function waveCountFor(floorNum, extra) {
      const pc = ctx.BAL.pacing || {};
      const tbl = pc.waveCountByFloor || [];
      const base = typeof tbl[floorNum - 1] === "number" ? tbl[floorNum - 1] : 3 + floorNum;
      return Math.min(pc.maxWaveCount || 8, base + (extra || 0));
    }
    function reinforceMinZone(floorNum) {
      const tbl = (ctx.BAL.pacing && ctx.BAL.pacing.reinforceMinZoneByFloor) || [2, 0];
      return tbl[Math.min(tbl.length - 1, Math.max(0, floorNum - 1))];
    }

    function clearRoomTransientState() {
      g.bannerText = ""; g.bannerT = 0; g.rings = []; g.recentUnlock = null;
      g.interactPrompt = null; g.activePrompt = null; g.vignetteDwellKey = ""; g.vignetteDwellT = 0;
    }

    function generateFloor(floorNum, seed) {
      clearRoomTransientState();
      if (floorNum === 0 && typeof ctx.generatePrologueFloor === "function") { ctx.generatePrologueFloor(seed); return; }
      g.floorSeed = seed >>> 0;
      ctx.rng = makeRng(seed);
      ctx.vfxRng = makeRng((((seed || 1337) ^ 0x9e3779b9) >>> 0) || 1);
      g.rooms3d = ctx.createEmptyGrid3d();
      g.roomZ = 0;
      g.rooms = g.rooms3d[0];
      g.floorNum = floorNum;
      g.recentUnlock = null;
      g.floorInspectedSnapshot = (g.progression && Array.isArray(g.progression.vignettesInspected)) ? g.progression.vignettesInspected.slice() : [];
      ctx.syncComplexityTier();
      g.floorShopRolled = false;
      g.bossDefeatedFloor = false;
      g.breathUsedFloor = false;
      g.floorSealsRequired = 0;
      g.floorSealsBroken = 0;
      g.maxFloorDepth = 0;
      ctx.initBgMotes();

      const activeLayers = !ctx.hasMechanic("skyBlink") ? 1 : (!ctx.hasMechanic("qteFusion") ? 2 : (!ctx.hasMechanic("shrineDuel") ? 3 : GRID_LAYERS));
      g.floorActiveLayers = activeLayers;

      const sx = Math.floor(GRID_SZ / 2), sy = Math.floor(GRID_SZ / 2);
      const cells = [];
      const addCell = (x, y, z, type) => {
        const rm = g.rooms3d[z][y][x];
        rm.exists = true;
        rm.layer = z;
        rm.type = type;
        cells.push({ x, y, z });
        return rm;
      };
      const startRm = addCell(sx, sy, 0, ROOM_START);
      startRm.cleared = true;
      startRm.visited = true;

      const layerCounts = [1, 0, 0, 0];
      let upDownLinks01 = 0;
      let upDownLinks12 = 0;
      let upDownLinks23 = 0;

      // Guaranteed Upper Room above Start Room once Sky-Blink (L2 Overpass) is unlocked
      if (activeLayers >= 2) {
        const upperStart = addCell(sx, sy, 1, ROOM_COMBAT);
        startRm.doors |= DOOR_UP;
        upperStart.doors |= DOOR_DOWN;
        layerCounts[1] = 1;
        upDownLinks01 = 1;
      }

      const target = Math.min(32, 15 + floorNum * 2);
      let tries = 0;

      while (cells.length < target && tries < 1400) {
        tries += 1;
        const pick = cells[randInt(cells.length)];
        const wantVert = activeLayers >= 2 && rand() < (
          (activeLayers >= 4 && upDownLinks23 < 1 && pick.z === 2) ? 0.55 :
          (activeLayers >= 3 && upDownLinks12 < 1 && pick.z === 1) ? 0.55 :
          (upDownLinks01 < 2 && pick.z === 0) ? 0.32 : 0.20
        );
        if (wantVert) {
          let dz = 1;
          if (pick.z === 0) dz = 1;
          else if (pick.z >= activeLayers - 1) dz = -1;
          else dz = (pick.z + 1 < activeLayers && layerCounts[pick.z + 1] < 2) ? 1 : (rand() < 0.5 ? 1 : -1);
          const nz = pick.z + dz;
          if (nz < 0 || nz >= activeLayers) continue;
          const dst = g.rooms3d[nz][pick.y][pick.x];
          if (dst.exists) continue;
          if (dz > 0) { g.rooms3d[pick.z][pick.y][pick.x].doors |= DOOR_UP; dst.doors |= DOOR_DOWN; }
          else { g.rooms3d[pick.z][pick.y][pick.x].doors |= DOOR_DOWN; dst.doors |= DOOR_UP; }
          addCell(pick.x, pick.y, nz, ROOM_COMBAT);
          layerCounts[nz] += 1;
          const loZ = Math.min(pick.z, nz);
          if (loZ === 0) upDownLinks01 += 1;
          else if (loZ === 1) upDownLinks12 += 1;
          else upDownLinks23 += 1;
          continue;
        }
        const d = randInt(4);
        const nx = pick.x + DX[d], ny = pick.y + DY[d];
        if (nx < 0 || nx >= GRID_SZ || ny < 0 || ny >= GRID_SZ || g.rooms3d[pick.z][ny][nx].exists) continue;
        g.rooms3d[pick.z][pick.y][pick.x].doors |= (1 << d);
        const nrm = addCell(nx, ny, pick.z, ROOM_COMBAT);
        nrm.doors |= (1 << ((d + 2) % 4));
        layerCounts[pick.z] += 1;
      }

      // Guarantee populated upper layers up to activeLayers
      for (let reqZ = 2; reqZ < activeLayers; reqZ += 1) {
        while (layerCounts[reqZ] < 2) {
          const below = cells.filter((c) => c.z === reqZ - 1);
          if (below.length === 0) break;
          let linked = false;
          for (let k = below.length - 1; k >= 0; k -= 1) {
            const c = below[k];
            if (!g.rooms3d[reqZ][c.y][c.x].exists) {
              g.rooms3d[reqZ - 1][c.y][c.x].doors |= DOOR_UP;
              const nrm = addCell(c.x, c.y, reqZ, ROOM_COMBAT);
              nrm.doors |= DOOR_DOWN;
              layerCounts[reqZ] += 1;
              linked = true;
              break;
            }
          }
          if (!linked) break;
        }
      }

      // Compute exact BFS shortest-path depth from Start & classify Depth Zones (OUTER / INNER / APEX)
      const depthVis = Array.from({ length: GRID_LAYERS }, () => Array.from({ length: GRID_SZ }, () => new Array(GRID_SZ).fill(-1)));
      const bq = [{ x: sx, y: sy, z: 0, depth: 0 }];
      depthVis[0][sy][sx] = 0;
      let maxD = 0;
      while (bq.length > 0) {
        const cur = bq.shift();
        const rmB = g.rooms3d[cur.z][cur.y][cur.x];
        rmB.depth = cur.depth;
        rmB.zone = cur.depth <= 2 ? 0 : (cur.depth <= 4 ? 1 : 2);
        if (cur.depth > maxD) maxD = cur.depth;
        for (let d = 0; d < 4; d += 1) {
          if (!(rmB.doors & (1 << d))) continue;
          const nx = cur.x + DX[d], ny = cur.y + DY[d];
          if (nx < 0 || nx >= GRID_SZ || ny < 0 || ny >= GRID_SZ || !g.rooms3d[cur.z][ny][nx].exists || depthVis[cur.z][ny][nx] >= 0) continue;
          depthVis[cur.z][ny][nx] = cur.depth + 1;
          bq.push({ x: nx, y: ny, z: cur.z, depth: cur.depth + 1 });
        }
        if ((rmB.doors & DOOR_UP) && cur.z + 1 < activeLayers && g.rooms3d[cur.z + 1][cur.y][cur.x].exists && depthVis[cur.z + 1][cur.y][cur.x] < 0) {
          depthVis[cur.z + 1][cur.y][cur.x] = cur.depth + 1;
          bq.push({ x: cur.x, y: cur.y, z: cur.z + 1, depth: cur.depth + 1 });
        }
        if ((rmB.doors & DOOR_DOWN) && cur.z - 1 >= 0 && g.rooms3d[cur.z - 1][cur.y][cur.x].exists && depthVis[cur.z - 1][cur.y][cur.x] < 0) {
          depthVis[cur.z - 1][cur.y][cur.x] = cur.depth + 1;
          bq.push({ x: cur.x, y: cur.y, z: cur.z - 1, depth: cur.depth + 1 });
        }
      }
      // Minecraft-style multi-noise district sculpting, natural cross-link loops & WFC special-room placement
      const WG = (typeof globalThis !== "undefined" && globalThis.B2eWorldGrammar)
        || (typeof require === "function" ? (() => {
          for (const p of ["../b2e-engine/world-grammar.js", "../../../../shared/b2e-engine/runtime/world-grammar.js"]) {
            try { return require(p); } catch {}
          }
          return null;
        })() : null);
      ctx._worldGrammar = WG;
      if (WG && typeof WG.refineFloorTopology === "function") {
        const topo = WG.refineFloorTopology(g.rooms3d, cells, {
          seed: seed || 0, floorNum, gridSz: GRID_SZ, activeLayers, sx, sy,
          types: { START: ROOM_START, COMBAT: ROOM_COMBAT, TREASURE: ROOM_TREASURE, SHOP: ROOM_SHOP, FORGE: ROOM_FORGE, SHRINE: ROOM_SHRINE, BOSS: ROOM_BOSS, HEAL: ROOM_HEAL },
          doors: { UP: DOOR_UP, DOWN: DOOR_DOWN },
          hasTechForge: ctx.hasMechanic("techForge"),
          hasShrineDuel: ctx.hasMechanic("shrineDuel"),
          instantBossMode: Boolean(g.instantBossMode),
          danger: g.danger || 0, dx: DX, dy: DY,
        });
        g.maxFloorDepth = topo.maxFloorDepth;
        g.floorSealsRequired = topo.sealsRequired;
        g.floorSealsBroken = 0;
      } else {
        g.maxFloorDepth = maxD;
        let bossCell = cells[cells.length - 1], maxScore = -1;
        for (let i = 1; i < cells.length; i += 1) {
          const c = cells[i], rmC = g.rooms3d[c.z][c.y][c.x];
          const score = c.z * 100 + rmC.depth * 10 + Math.abs(c.x - sx) + Math.abs(c.y - sy);
          if (score > maxScore) { maxScore = score; bossCell = c; }
        }
        g.rooms3d[bossCell.z][bossCell.y][bossCell.x].type = ROOM_BOSS;
        const spec = [ROOM_TREASURE, ROOM_SHOP];
        if (ctx.hasMechanic("techForge")) spec.push(ROOM_FORGE);
        if (ctx.hasMechanic("shrineDuel")) spec.push(ROOM_SHRINE);
        for (const rt of spec) {
          for (let i = cells.length - 1; i >= 1; i -= 1) {
            const c = cells[i], rm = g.rooms3d[c.z][c.y][c.x];
            if (rm.type === ROOM_COMBAT && !(c.x === sx && c.y === sy && c.z === 1)) { rm.type = rt; rm.cleared = true; break; }
          }
        }
        const sealsTarget = g.instantBossMode ? 0 : (floorNum <= 2 ? 2 : (activeLayers >= 3 ? 3 : 2));
        const combatCands = cells.filter((c) => g.rooms3d[c.z][c.y][c.x].type === ROOM_COMBAT && !(c.x === sx && c.y === sy && c.z === 1));
        for (let i = 0; i < Math.min(sealsTarget, combatCands.length); i += 1) {
          const cand = combatCands[combatCands.length - 1 - i];
          g.rooms3d[cand.z][cand.y][cand.x].hasSeal = true;
          g.rooms3d[cand.z][cand.y][cand.x].sealBroken = false;
        }
        g.floorSealsRequired = Math.min(sealsTarget, combatCands.length);
        g.floorSealsBroken = 0;
        if (!g.instantBossMode && g.danger <= 1 && combatCands[0]) {
          const hrm = g.rooms3d[combatCands[0].z][combatCands[0].y][combatCands[0].x];
          hrm.type = ROOM_HEAL; hrm.cleared = true; hrm.rewardTaken = false; hrm.healStandT = 0;
        }
      }

      const biomeForFl = (content.BIOMES && content.BIOMES[Math.max(0, Math.min(content.BIOMES.length - 1, (floorNum || 1) - 1))]) || null;
      const isOutdoorFl = Boolean(biomeForFl && biomeForFl.environment === "outdoor");
      let variant = 0, objSeq = 0;
      for (let z = 0; z < GRID_LAYERS; z += 1) {
        for (let y = 0; y < GRID_SZ; y += 1) {
          for (let x = 0; x < GRID_SZ; x += 1) {
            const rm = g.rooms3d[z][y][x];
            if (!rm.exists) continue;
            rm.layer = z;
            ctx.decorateRoom3d(rm, floorNum, variant++);
            if (WG && typeof WG.applyBiomeArchitecture === "function" && rm.type === ROOM_COMBAT && !rm.isPrologue) {
              WG.applyBiomeArchitecture(rm, { roomW: ROOM_W, roomH: ROOM_H, isOutdoor: isOutdoorFl, obstacleStyle: biomeForFl ? biomeForFl.obstacleStyle : "" });
            }
            if (rm.type === ROOM_COMBAT) {
              if (!ctx.hasMechanic("techForge")) {
                rm.objType = OBJ_NONE;
              } else if (!ctx.hasMechanic("qteFusion")) {
                rm.objType = (objSeq % 2 === 0) ? OBJ_NONE : OBJ_VIP;
              } else {
                rm.objType = (objSeq % 4) + 1;
              }
              objSeq += 1;
              rm.objProg = 0; rm.objDone = false;
              if (rm.objType === OBJ_KOTH) {
                rm.objMax = 100; rm.kothX = ROOM_W * 0.5; rm.kothY = ROOM_H * 0.5; rm.kothR = 152; rm.kothShifted = false;
              } else if (rm.objType === OBJ_BEACONS) {
                rm.objMax = 3;
                rm.beacons = [
                  { x: 340, y: 560, active: false },
                  { x: ROOM_W - 340, y: 560, active: false },
                  { x: ROOM_W * 0.5, y: 260, active: false },
                ];
              } else if (rm.objType === OBJ_VIP) {
                rm.objMax = 1;
              } else if (rm.objType === OBJ_SURVIVE) {
                rm.objMax = 14.0; rm.objProg = 14.0;
              } else {
                rm.objMax = 1; rm.objProg = 0;
              }
              const rzMin = ctx.reinforceMinZone(floorNum);
              if ((g.danger === 0 && floorNum >= 7 && rm.zone >= 2) || (g.danger >= 1 && (floorNum >= 5 || (floorNum >= 3 && rm.zone >= 2)))) rm.wavesLeft = 2;
              else if ((rm.zone || 0) >= rzMin) rm.wavesLeft = 1;
            }
          }
        }
      }

      g.roomCount = cells.length;
      g.roomX = sx; g.roomY = sy; g.roomZ = 0;
      g.rooms = g.rooms3d[0];
      g.px = ROOM_W * 0.5; g.py = ROOM_H * 0.5; g.pz = 0; g.pvz = 0;
      g.groundZ = 0; g.airHeight = 0; g.onGround = true; g.camZ = 0; g.blinkSnapAnchorIdx = -1; g.hoverSkyAnchorIdx = -1; g.blinkTz = 0; g.skyChargeT = 0; g.skyGlideGraceT = 0;
      g.lastSafeX = g.px; g.lastSafeY = g.py;
      g.camX = clamp(g.px - VIEW_W * 0.5, 0, ROOM_W - VIEW_W);
      g.camY = clamp(g.py - VIEW_H * 0.5, 0, ROOM_H - VIEW_H);
      g.enemies = []; g.projs = []; g.eprojs = []; g.shocks = []; g.pickups = []; g.cores = []; g.crates = [];
      g.parts = []; g.texts = []; clearRoomTransientState();
      g.hitstopT = 0; g.shakeT = 0; g.parryWindowT = 0; g.parryCd = 0;
      g.activeVignetteBark = null;
      g.bloodDrops = []; g.bloodPuddles = [];
      g.groundCampT = 0;
      g.qte = { active: false, btn: 0, timer: 0, srcUid: 0 };
      // Row 68: Capture clean floor-entry snapshot for optional Retry-Floor mode
      if (!g.demoMode && !g.instantBossMode && ctx.captureFloorEntrySnapshot) ctx.captureFloorEntrySnapshot();
    }

    function spawnEnemy(kind, x, y) {
      if (g.enemies.length >= 48) return null;
      const eb = ctx.BAL.enemyBase;
      const egd = (ctx.BAL.economy && ctx.BAL.economy.enemyGold) || {};
      const goldOf = (key, fb) => (typeof egd[key] === "number" ? egd[key] : fb);
      const dm = DANGER_HP[g.danger] * Math.pow(ctx.BAL.floorHpBase, g.floorNum - 1);
      const ddmg = DANGER_DMG[g.danger] * Math.pow(ctx.BAL.floorDmgBase, g.floorNum - 1);
      const skyBase = eb.skyStriker || { hp: 70, dmg: 17, cruiseZ: 124 };
      const hawkBase = eb.diveHawk || { hp: 102, dmg: 22, cruiseZ: 148 };
      const rmSpawn = ctx.curRoom ? ctx.curRoom() : null;
      const wbSp = rmSpawn && rmSpawn.visionMap && rmSpawn.visionMap.walkBounds;
      const minSpY = wbSp ? (wbSp.minY + 34) : (WALL_T + 72);
      const maxSpY = wbSp ? (wbSp.maxY - 30) : (ROOM_H - WALL_T - 72);
      const e = {
        uid: ++g.uidSeq, kind,
        x: clamp(x, WALL_T + 72, ROOM_W - WALL_T - 72),
        y: clamp(y, minSpY, maxSpY),
        z: 0, vz: 0, cruiseZ: 0,
        isFlying: false, dashOnly: false,
        flyState: "hover", flyT: 0, diveTx: 0, diveTy: 0, diveTz: 0, deflectTxtCd: 0,
        orbitDir: (g.uidSeq % 2 === 0 ? 1 : -1),
        vx: 0, vy: 0, kbX: 0, kbY: 0, radius: 22, speed: 118,
        hp: eb.swarmer.hp * dm, maxHp: eb.swarmer.hp * dm, dmg: Math.floor(eb.swarmer.dmg * ddmg), gold: goldOf("swarmer", 1),
        spawnT: ctx.isBossKind(kind) ? 0 : 0.42, facingAng: PI * 0.5,
        hasShield: false, shieldBrokenT: 0, exposedT: 0, slowT: 0, isVip: false, bossPhase: 0,
        shockStacks: 0, burnStacks: 0, burnT: 0,
        attackT: 0, shockT: 0, tntDropT: 0, windupT: 0, chargeT: 0, telegraphT: 0, cdx: 0, cdy: 0,
        hitFlash: 0, stunT: 0, spin: 0,
        bossStunCount: 0, bossStunDecayT: 0, bossPoiseT: 0, poiseTxtCd: 0,
      };
      if (ctx.configureVariantEnemy && ctx.configureVariantEnemy(e, kind, dm, ddmg, goldOf)) { /* configured */ }
      else if (kind === 0) e.attackT = 0.6;
      if (kind === 1) { e.radius = 30; e.speed = 92; e.hp = eb.brute.hp * dm; e.dmg = Math.floor(eb.brute.dmg * ddmg); e.gold = goldOf("brute", 2); e.shockT = 3.2; e.hasShield = true; }
      else if (kind === 2) { e.radius = 24; e.speed = 128; e.hp = eb.charger.hp * dm; e.dmg = Math.floor(eb.charger.dmg * ddmg); e.gold = goldOf("charger", 1); e.attackT = 2.2; }
      else if (kind === 3) { e.radius = 22; e.speed = 96; e.hp = eb.sniper.hp * dm; e.dmg = Math.floor(eb.sniper.dmg * ddmg); e.gold = goldOf("sniper", 1); e.attackT = 2.4; }
      else if (kind === 4) { e.isFlying = true; e.dashOnly = true; e.radius = 24; e.speed = 158; e.hp = skyBase.hp * dm; e.dmg = Math.floor(skyBase.dmg * ddmg); e.gold = goldOf("skyStriker", 2); e.cruiseZ = skyBase.cruiseZ || 124; e.z = e.cruiseZ; e.attackT = 1.25; }
      else if (kind === 5) { e.isFlying = true; e.dashOnly = true; e.radius = 28; e.speed = 134; e.hp = hawkBase.hp * dm; e.dmg = Math.floor(hawkBase.dmg * ddmg); e.gold = goldOf("diveHawk", 2); e.cruiseZ = hawkBase.cruiseZ || 148; e.z = e.cruiseZ; e.attackT = 1.35; }
      else if (kind >= 7 && kind <= 9) {
        e.radius = 42; e.speed = 118 + (kind - 7) * 14; e.hp = (eb.bossBase + (kind - 7) * eb.bossStep) * dm;
        e.dmg = Math.floor(eb.bossDmg * ddmg); e.gold = goldOf("boss", 12); e.bossPhase = 1; e.shockT = 3.2; e.attackT = 2.3;
        e.hasShield = kind === 7 || kind === 9;
        e.x = ROOM_W * 0.5; e.y = ROOM_H * 0.3;
      } else if (kind === 10) {
        e.radius = 54; e.speed = 140; e.hp = eb.finalBossHp * DANGER_HP[g.danger];
        e.dmg = Math.floor(eb.finalBossDmg * ddmg); e.gold = goldOf("finalBoss", 24); e.bossPhase = 1;
        e.attackT = ctx.hasEnemyCard(1) ? 1.20 : 1.60; e.shockT = 3.4; e.tntDropT = 6.5; e.hasShield = true;
        // Row 147: spawn Steward AI in open central conservatory floor clear of north-center pillar (y=286..362)
        e.x = ROOM_W * 0.5; e.y = 480;
      }
      if (!e.isFlying) {
        ctx.resolvePillarPush(ctx.curRoom(), e, 44);
        ctx.resolvePlatformWalls(ctx.curRoom(), e, 0, 44);
      }
      if (ctx.hasEnemyCard(0)) { e.hp *= 1.18; if (kind === 2) e.hasShield = true; }
      if (ctx.hasEnemyCard(2)) { e.speed *= 1.16; e.dmg = Math.floor(e.dmg * 1.15); }
      if (ctx.hasEnemyCard(1) && kind === 3) e.attackT = 1.8;
      e.maxHp = e.hp; g.enemies.push(e);
      if (ctx.recordEnemySeen) ctx.recordEnemySeen(kind);
      if (e.spawnT > 0) ctx.spawnRing(e.x, e.y, e.radius * 2, "#f43f5e", 0.42);
      return e;
    }

    function spawnWaveEnemies(cnt) {
      const rm = ctx.curRoom();
      // Row 41: room-seeded encounter archetype & formation roller so rooms never feel copy-pasted
      const encSeed = ((((g.runSeed || 1337) * 2654435761) ^ (g.floorNum * 73856093) ^ (g.roomX * 19349663) ^ (g.roomY * 83492791) ^ ((g.roomZ || 0) * 15485863) ^ ((g.roomsCleared || 0) * 2246822519) ^ (cnt * 974634777)) >>> 0) || 41;
      const er = makeRng(encSeed), erf = (a, b) => a + er() * (b - a);
      const archPool = ["SWARM_PACK", "PHALANX", "CROSSFIRE", "BLITZ_SQUAD", "PINCER_AMBUSH", "SKIRMISH_MIX"].filter((a) => a !== g.lastEncounterArchetype);
      const archetype = archPool[Math.floor(er() * archPool.length)] || "SKIRMISH_MIX";
      g.lastEncounterArchetype = archetype; rm.encounterArchetype = archetype;

      const minX = 220, maxX = ROOM_W - 220, minY = 200, maxY = ROOM_H - 200;
      const spawnPos = (allowPillarSkip, slotIdx, kind) => {
        let sx, sy;
        const oppX = g.px > ROOM_W * 0.5 ? minX + 160 : maxX - 160;
        const oppY = g.py > ROOM_H * 0.5 ? minY + 110 : maxY - 110;
        if (archetype === "CROSSFIRE" && kind === 3) {
          sx = (slotIdx % 2 === 0) ? erf(ROOM_W * 0.22, ROOM_W * 0.36) : erf(ROOM_W * 0.64, ROOM_W * 0.78);
          sy = g.py > ROOM_H * 0.5 ? erf(minY + 10, minY + 170) : erf(maxY - 170, maxY - 10);
        } else if (archetype === "PINCER_AMBUSH") {
          const left = (slotIdx % 2 === 0);
          sx = left ? erf(ROOM_W * 0.24, ROOM_W * 0.39) : erf(ROOM_W * 0.61, ROOM_W * 0.76);
          sy = erf(ROOM_H * 0.28, ROOM_H * 0.66);
        } else if (archetype === "PHALANX") {
          const spread = (slotIdx - (cnt - 1) * 0.5) * 145;
          sx = clamp(oppX + spread, minX, maxX);
          sy = clamp(oppY + (kind === 3 ? (g.py > ROOM_H * 0.5 ? -90 : 90) : (kind === 1 ? 65 : 15)), minY, maxY);
        } else if (archetype === "BLITZ_SQUAD") {
          sx = (slotIdx % 2 === 0) ? erf(ROOM_W * 0.24, ROOM_W * 0.40) : erf(ROOM_W * 0.60, ROOM_W * 0.76);
          sy = clamp(ROOM_H * 0.48 + erf(-180, 180), minY, maxY);
        } else if (archetype === "SWARM_PACK") {
          const ang = (slotIdx / Math.max(1, cnt)) * PI * 1.4 - PI * 0.7;
          sx = clamp(oppX + Math.cos(ang) * erf(120, 260), minX, maxX);
          sy = clamp(oppY + Math.sin(ang) * erf(90, 200), minY, maxY);
        } else {
          sx = erf(minX + 120, maxX - 120); sy = erf(minY + 30, maxY - 120);
        }
        if (Math.hypot(sx - g.px, sy - g.py) < 340) sy = g.py > ROOM_H * 0.5 ? minY + 20 : maxY - 20;
        if (!allowPillarSkip && ctx.pointInPillar(rm, sx, sy, 48)) sx = clamp(sx + (sx > ROOM_W * 0.5 ? -180 : 180), minX, maxX);
        return [sx, sy];
      };

      const maxBrutes = g.floorNum <= 1 ? (cnt >= 4 ? 1 : 0) : 2;
      const maxSnipers = g.floorNum <= 1 ? 1 : (g.floorNum <= 2 ? 2 : Math.max(2, Math.floor(cnt * 0.4)));
      const counts = { brutes: 0, snipers: 0, chargers: 0, runners: 0, drones: 0, orbiters: 0, splitters: 0 };
      for (let i = 0; i < cnt; i += 1) {
        const k = ctx.pickFloorVariedKind
          ? ctx.pickFloorVariedKind(er, g.floorNum, archetype, i, cnt, counts, maxBrutes, maxSnipers)
          : 0;
        const [sx, sy] = spawnPos(false, i, k);
        spawnEnemy(k, sx, sy);
      }
      // Aerial wingman escort: dash-only flying creatures unlock after Floor 2 Boss (Sky-Blink)
      if (ctx.hasMechanic("skyBlink") && cnt >= 4) {
        const [fx1, fy1] = spawnPos(true, 0, 4);
        spawnEnemy(4, fx1, fy1);
        if (g.floorNum >= 2 && cnt >= 5) {
          const [fx2, fy2] = spawnPos(true, 1, 5);
          spawnEnemy(5, fx2, fy2);
        }
      }
    }

    function enterRoom(nx, ny, fromDir, nz) {
      const prevRm = ctx.curRoom();
      const targetZ = (typeof nz === "number" && nz >= 0 && nz < GRID_LAYERS) ? nz : g.roomZ;
      const nextRm = g.rooms3d && g.rooms3d[targetZ] && g.rooms3d[targetZ][ny] && g.rooms3d[targetZ][ny][nx];
      if (prevRm && prevRm.isPrologue && prevRm !== nextRm) {
        prevRm.streetState = { enemies: g.enemies, crates: g.crates };
      }
      if (prevRm && !prevRm.cleared && prevRm.spawned) { prevRm.spawned = false; prevRm.objProg = 0; if (Array.isArray(prevRm.beacons)) prevRm.beacons.forEach((b) => { b.active = false; }); }
      g.roomX = nx; g.roomY = ny;
      if (typeof nz === "number" && nz >= 0 && nz < GRID_LAYERS) {
        g.roomZ = nz;
        g.rooms = g.rooms3d[g.roomZ];
      }
      const rm = ctx.curRoom();
      rm.visited = true;
      if (rm.type === ROOM_BOSS && !rm.cleared && rm.bossDefeated !== true) { g.bossIntroPending = true; g.bossBanter = null; }
      g.pickups.forEach((pk) => {
        if (!pk || !pk.vacuum) return;
        if (pk.kind === 0) { g.gold += pk.val; g.totalGoldEarned += pk.val; } else g.hp = Math.min(g.maxHp, g.hp + pk.val);
      });
      g.enemies = []; g.projs = []; g.eprojs = []; g.shocks = []; g.pickups = []; g.cores = []; g.crates = [];
      g.parts = []; g.texts = []; clearRoomTransientState();
      g.hitstopT = 0; g.shakeT = 0; g.parryWindowT = 0; g.parryCd = 0;
      if (rm.isPrologue) g.activeVignetteBark = null;
      g.bloodDrops = []; g.bloodPuddles = [];
      g.groundCampT = 0;
      g.qte = { active: false, btn: 0, timer: 0, srcUid: 0 };

      const isReloadSameRoom = Boolean(prevRm && prevRm === rm && !rm.isPrologue);
      const isUnsafeReload = isReloadSameRoom && !rm.cleared && (rm.type === ROOM_COMBAT || rm.type === ROOM_BOSS);
      let entryDir = fromDir;
      if (isUnsafeReload) entryDir = (rm.doors & 4) ? 0 : ((rm.doors & 8) ? 1 : ((rm.doors & 2) ? 3 : ((rm.doors & 1) ? 2 : fromDir)));

      if (entryDir === 4 && rm.stairDown) {
        g.px = rm.stairDown.x + 88; g.py = rm.stairDown.y; g.pz = 0; g.pvz = 0; g.camZ = 0;
        ctx.setBanner("▲ " + (LAYER_NAMES[g.roomZ] || "UPPER") + " — UPPER ROOM!", 2.2);
      } else if (entryDir === 5 && rm.stairUp) {
        g.px = rm.stairUp.x - 88; g.py = rm.stairUp.y; g.pz = rm.stairUp.z; g.pvz = 0; g.camZ = Math.max(0, g.pz - 22);
        ctx.setBanner("▼ " + (LAYER_NAMES[g.roomZ] || "LOWER") + "!", 2.0);
      } else if (entryDir === 0) { g.px = ROOM_W * 0.5; g.py = ROOM_H - 120; g.pz = 0; g.pvz = 0; g.camZ = 0; }
      else if (entryDir === 1) { g.px = 120; g.py = ROOM_H * 0.5; g.pz = 0; g.pvz = 0; g.camZ = 0; }
      else if (entryDir === 2) { g.px = ROOM_W * 0.5; g.py = 120; g.pz = 0; g.pvz = 0; g.camZ = 0; }
      else if (entryDir === 3) { g.px = ROOM_W - 120; g.py = ROOM_H * 0.5; g.pz = 0; g.pvz = 0; g.camZ = 0; }
      else { g.pz = 0; g.pvz = 0; g.camZ = 0; }
      g.pvx = 0; g.pvy = 0;
      g.groundZ = ctx.groundZAt(rm, g.px, g.py, g.pz); g.airHeight = Math.max(0, g.pz - g.groundZ); g.onGround = true;
      g.blinkSnapAnchorIdx = -1; g.hoverSkyAnchorIdx = -1; g.blinkTz = 0;
      g.lastSafeX = g.px; g.lastSafeY = g.py;
      g.camX = clamp(g.px - VIEW_W * 0.5, 0, ROOM_W - VIEW_W);
      g.camY = clamp(g.py - VIEW_H * 0.5, 0, ROOM_H - VIEW_H);
      g.invuln = isUnsafeReload ? 1.4 : 0.55;

      // Deterministic per-room crate/barrel placement so Host & Guest in co-op always match 1:1
      const roomSeed = (((g.floorSeed || g.runSeed || 1337) ^ ((g.roomZ || 0) * 73856093) ^ ((g.roomX || 0) * 19349663) ^ ((g.roomY || 0) * 83492791)) >>> 0) || 1;
      const roomRng = makeRng(roomSeed), roomRandf = (a, b) => a + roomRng() * (b - a);
      const pickRandomCrateSpot = (targetRm, fallbackX, fallbackY) => {
        const doorSpots = [[ROOM_W * 0.5, WALL_T + 90], [ROOM_W - WALL_T - 90, ROOM_H * 0.5], [ROOM_W * 0.5, ROOM_H - WALL_T - 90], [WALL_T + 90, ROOM_H * 0.5]];
        for (let tries = 0; tries < 28; tries += 1) {
          const cx = roomRandf(WALL_T + 150, ROOM_W - WALL_T - 150), cy = roomRandf(WALL_T + 170, ROOM_H - WALL_T - 130);
          if (Math.hypot(cx - g.px, cy - g.py) < 185 || ctx.pointInPillar(targetRm, cx, cy, 42)) continue;
          if (targetRm.gaps && targetRm.gaps.some((gp) => cx > gp.x - 36 && cx < gp.x + gp.w + 36 && cy > gp.y - 36 && cy < gp.y + gp.h + 36)) continue;
          if (doorSpots.some(([dx, dy]) => Math.hypot(cx - dx, cy - dy) < 175) || g.crates.some((oc) => Math.hypot(cx - oc.x, cy - oc.y) < 140)) continue;
          return [cx, cy];
        }
        return [fallbackX, fallbackY];
      };
      if (rm.isPrologue && typeof ctx.populatePrologueRoom === "function") {
        if (rm.visionMap && rm.visionMap.walkBounds) {
          const wb = rm.visionMap.walkBounds;
          g.px = clamp(g.px, wb.minX + 58, wb.maxX - 58);
          g.py = clamp(g.py, wb.minY + 58, wb.maxY - 58);
          g.lastSafeX = g.px; g.lastSafeY = g.py;
        }
        ctx.populatePrologueRoom(rm);
        if (typeof ctx.onRoomEnter === "function") ctx.onRoomEnter(rm, fromDir, prevRm);
        return;
      }
      if (rm.type === ROOM_COMBAT && !rm.cleared && !rm.spawned) {
        rm.spawned = true; ctx.drawRoomHand();
        if (g.heroIdx === 0 && ctx.hasHeroTrait()) { g.flowStacks = Math.max(g.flowStacks, 1); g.flowT = Math.max(g.flowT, 5.0); }
        const extra = (ctx.hasEnemyCard(4) ? 1 : 0) + (rm.zone || 0);
        const WGPlan = ctx._worldGrammar || (typeof globalThis !== "undefined" && globalThis.B2eWorldGrammar);
        const plannedCrates = (WGPlan && typeof WGPlan.planRoomCrates === "function") ? WGPlan.planRoomCrates(rm, g.px, g.py, roomSeed, { roomW: ROOM_W, roomH: ROOM_H, tntCount: 1, goldCount: 2 }) : null;
        if (plannedCrates && plannedCrates.length > 0) {
          plannedCrates.forEach((pc) => ctx.spawnCrate(pc.x, pc.y, pc.isTnt ? CRATE_TNT : CRATE_GOLD, false));
        } else {
          const [bx, by] = pickRandomCrateSpot(rm, ROOM_W * 0.5, ROOM_H * 0.5);
          ctx.spawnCrate(bx, by, CRATE_TNT, false); ctx.spawnCrate(ROOM_W * 0.25, ROOM_H * 0.72, CRATE_GOLD, false); ctx.spawnCrate(ROOM_W * 0.75, ROOM_H * 0.28, CRATE_GOLD, false);
        }
        if (rm.isEliteRoom) {
          const eg = spawnEnemy(1, ROOM_W * 0.5, ROOM_H * 0.34);
          if (eg) { eg.isElite = true; eg.maxHp *= 1.45; eg.hp = eg.maxHp; eg.gold = ctx.BAL.economy ? ctx.BAL.economy.enemyGold.elite : 5; }
          spawnWaveEnemies(Math.min(6, 3 + Math.min(2, g.floorNum - 1)) + Math.min(1, rm.zone || 0));
          ctx.setBanner("★ ELITE GUARDIAN ROOM! DEFEAT FOR RARE+ GEAR!", 2.8);
        } else if (rm.objType === OBJ_VIP) {
          const vip = spawnEnemy(1, ROOM_W * 0.5, ROOM_H * 0.36);
          if (vip) { vip.isVip = true; vip.maxHp *= 1.55; vip.hp = vip.maxHp; vip.gold = ctx.BAL.economy ? ctx.BAL.economy.enemyGold.vip : 4; }
          spawnWaveEnemies(3 + Math.min(4, g.floorNum) + extra);
          ctx.setBanner("OBJECTIVE: ELIMINATE HVT CAPTAIN!", 2.4);
        } else {
          spawnWaveEnemies(ctx.waveCountFor(g.floorNum, extra));
          if (rm.hasSeal && !rm.sealBroken) ctx.setBanner("♦ RELAY SEAL ROOM! CLEAR TO UNSEAL BOSS", 2.4);
          else if (rm.objType === OBJ_KOTH) ctx.setBanner("OBJECTIVE: HOLD THE HILL TO 100%!", 2.4);
          else if (rm.objType === OBJ_BEACONS) ctx.setBanner("OBJECTIVE: ACTIVATE ALL 3 BEACONS!", 2.4);
          else if (rm.objType === OBJ_SURVIVE) ctx.setBanner("OBJECTIVE: SURVIVE 14s (EXECUTES CUT TIME)!", 2.4);
        }
      } else if (rm.type === ROOM_BOSS && !rm.cleared && !rm.spawned) {
        rm.spawned = true;
        ctx.drawRoomHand();
        if (g.heroIdx === 0 && ctx.hasHeroTrait()) { g.flowStacks = Math.max(g.flowStacks, 1); g.flowT = Math.max(g.flowT, 5.0); }
        const [bb1x, bb1y] = pickRandomCrateSpot(rm, ROOM_W * 0.28, ROOM_H * 0.58);
        ctx.spawnCrate(bb1x, bb1y, CRATE_TNT, true);
        if (g.floorNum === MAX_FLOORS) {
          const [bb2x, bb2y] = pickRandomCrateSpot(rm, ROOM_W * 0.72, ROOM_H * 0.58);
          ctx.spawnCrate(bb2x, bb2y, CRATE_TNT, true);
        }
        if (g.floorNum === MAX_FLOORS) {
          spawnEnemy(10, ROOM_W * 0.5, 480);
          g.strategistProto = PROTO_AEGIS;
          g.strategistProtoT = 7;
          if (!g.demoMode && !opts.skipCutscenes && !g.cutscenesSeen.includes(3)) {
            ctx.startCutscene(3, "playing", false);
          } else {
            ctx.setBanner("FINAL BOSS: THE STEWARD AI", 2.8);
          }
        } else {
          spawnEnemy(7 + ((g.floorNum - 1) % 3), ROOM_W * 0.5, ROOM_H * 0.3);
          ctx.setBanner(`BOSS: ${BOSS_NAMES[g.floorNum - 1]}`, 2.4);
        }
        onSfx("bossAlert");
      } else if (rm.type === ROOM_TREASURE && !rm.rewardTaken) ctx.setBanner("RELIC [E] · CLAIM LORE", 2.4);
      else if (rm.type === ROOM_SHOP) ctx.setBanner("SUPPLY STALL — PRESS [A] TO SHOP", 2.2);
      else if (rm.type === ROOM_FORGE) ctx.setBanner("FORGE ANVIL - PRESS [A] TO UPGRADE GEAR", 2.2);
      else if (rm.type === ROOM_SHRINE && !rm.rewardTaken) ctx.setBanner("CHALLENGE SHRINE - STEP TO START AMBUSH!", 2.2);
      else if (rm.type === ROOM_HEAL) ctx.setBanner(!rm.rewardTaken ? "FIRST-AID KIOSK — PRESS [A] TO HEAL" : "FIRST-AID KIOSK — USED", 2.4);
      if (rm.visionMap && rm.visionMap.walkBounds) {
        const wb = rm.visionMap.walkBounds;
        g.px = clamp(g.px, wb.minX + 58, wb.maxX - 58);
        g.py = clamp(g.py, wb.minY + 58, wb.maxY - 58);
        g.lastSafeX = g.px; g.lastSafeY = g.py;
      }
      if (typeof ctx.onRoomEnter === "function") ctx.onRoomEnter(rm, fromDir, prevRm);
    }

    const SHOP_TONICS = [
      { id: "whetstone", label: "Whetstone Oil",   sub: "+4 Blade DMG & +4% Swing SPD", gunDmg: 4, swingSpdPct: 4, basePrice: 70 },
      { id: "capacitor", label: "Blink Capacitor", sub: "+6 Blink DMG & +20px Range",   blinkDmg: 6, basePrice: 70 },
      { id: "kevlar",    label: "Kevlar Lining",   sub: "+12 Max HP & +1 Armor",        hp: 12, armor: 1, basePrice: 66 },
      { id: "insoles",   label: "Kinetic Insoles", sub: "+14 Move SPD & +5% Crit",      spd: 14, crit: 5, basePrice: 66 },
    ];

    function shopPriceFor(kind, rarity, floorNum, basePrice) {
      const sp = (ctx.BAL.economy && ctx.BAL.economy.shop) || {};
      const fl = Math.max(0, (floorNum || 1) - 1);
      if (kind === "sidearm") return (sp.sidearmBase || 72) + rarity * (sp.sidearmPerRarity || 26) + fl * (sp.sidearmPerFloor || 14);
      if (kind === "gear") return (sp.gearBase || 64) + rarity * (sp.gearPerRarity || 24) + fl * (sp.gearPerFloor || 13);
      if (kind === "tonic") return (basePrice || 66) + fl * (sp.tonicPerFloor || 12);
      return (sp.medkitBase || 32) + fl * (sp.medkitPerFloor || 4);
    }

    function rollShopSlots() {
      g.shop = [];
      for (let i = 0; i < MAX_SHOPS; i += 1) {
        if (i === 0) {
          const gear = ctx.rollGear(SLOT_SIDEARM, g.floorNum, RAR_RARE);
          g.shop.push({ kind: 0, gear, price: shopPriceFor("sidearm", gear.rarity, g.floorNum), sold: false, label: gear.name, sub: `${RARITY_NAMES[gear.rarity]} ${SLOT_NAMES[gear.slot]}` });
        } else if (i === 1) {
          const gear = ctx.rollGear(randInt(3) === 0 ? SLOT_ARMOR : (randInt(2) === 0 ? SLOT_BOOTS : SLOT_CHARM), g.floorNum, RAR_RARE);
          g.shop.push({ kind: 0, gear, price: shopPriceFor("gear", gear.rarity, g.floorNum), sold: false, label: gear.name, sub: `${RARITY_NAMES[gear.rarity]} ${SLOT_NAMES[gear.slot]}` });
        } else if (i === 2) {
          const tonic = SHOP_TONICS[(g.floorNum - 1 + randInt(SHOP_TONICS.length)) % SHOP_TONICS.length];
          g.shop.push({ kind: 2, gear: null, tonic, price: shopPriceFor("tonic", 0, g.floorNum, tonic.basePrice), sold: false, label: tonic.label, sub: tonic.sub });
        } else {
          g.shop.push({ kind: 1, gear: null, price: shopPriceFor("medkit", 0, g.floorNum), sold: false, label: "Field Medkit", sub: "Heal +35 HP" });
        }
      }
      g.floorShopRolled = true;
    }

    function openShop() { if (!g.floorShopRolled) rollShopSlots(); g.menuSel = 0; ctx.setPhase("shop"); }
    function buyShopSlot(idx) {
      if (idx < 0 || idx >= g.shop.length) return false;
      const sl = g.shop[idx];
      if (sl.sold) return false;
      if (g.gold < sl.price) { onSfx("hurt"); ctx.setBanner("NOT ENOUGH GOLD", 1.2); return false; }
      g.gold -= sl.price; sl.sold = true; g.shopBuys += 1;
      if (sl.kind === 1) {
        g.hp = Math.min(g.maxHp, g.hp + 35);
        ctx.setBanner("MEDKIT USED! +35 HP", 1.6);
      } else if (sl.kind === 2 && sl.tonic) {
        const tn = sl.tonic;
        if (tn.gunDmg) g.bonusGunDmg = (g.bonusGunDmg || 0) + tn.gunDmg;
        if (tn.swingSpdPct) g.bonusSwingSpdPct = (g.bonusSwingSpdPct || 0) + tn.swingSpdPct;
        if (tn.blinkDmg) g.bonusBlinkDmg = (g.bonusBlinkDmg || 0) + tn.blinkDmg;
        if (tn.hp) g.bonusMaxHp = (g.bonusMaxHp || 0) + tn.hp;
        if (tn.armor) g.bonusArmor = (g.bonusArmor || 0) + tn.armor;
        if (tn.spd) g.bonusSpd = (g.bonusSpd || 0) + tn.spd;
        if (tn.crit) g.bonusCrit = (g.bonusCrit || 0) + tn.crit;
        ctx.recomputeStats(Boolean(tn.hp));
        ctx.pushRewardToast({ kind: "powerup", title: tn.label.toUpperCase(), subtitle: "MERCHANT TONIC", stats: [tn.sub], rarity: 2, isUpgrade: true, color: "#38bdf8" });
        ctx.setBanner(`APPLIED ${sl.label.toUpperCase()}!`, 2.0);
      } else {
        const it = sl.gear;
        const cur = g.equipped[it.slot];
        const delta = it.score - (cur ? cur.score : 0);
        if (it.slot === SLOT_SIDEARM || !cur || delta > 0) {
          g.gearDropped += 1; g.gearEquipped += 1;
          g.equipped[it.slot] = it;
          if (cur && cur.valid) {
            if (g.bag.length < BAG_SIZE) g.bag.push(cur);
            else ctx.spawnGroundLoot(cur, g.px + 65, g.py);
          }
          ctx.recomputeStats(false);
          ctx.setBanner(`EQUIPPED ${it.name}! (${delta >= 0 ? "+" : ""}${delta} PWR)`, 2.2);
        } else {
          ctx.addGearToBag(it);
        }
      }
      onSfx("shopBuy");
      return true;
    }

    function rollEvoChoices() { g.evoChoices = [0, 4, 8]; }
    function applyEvo(eid) { return ctx.unlockTech(eid); }

    ctx.tryTriggerQte = tryTriggerQte; ctx.generateFloor = generateFloor; ctx.waveCountFor = waveCountFor; ctx.reinforceMinZone = reinforceMinZone; ctx.spawnEnemy = spawnEnemy; ctx.spawnWaveEnemies = spawnWaveEnemies; ctx.enterRoom = enterRoom; ctx.SHOP_TONICS = SHOP_TONICS; ctx.shopPriceFor = shopPriceFor; ctx.rollShopSlots = rollShopSlots; ctx.openShop = openShop; ctx.buyShopSlot = buyShopSlot; ctx.rollEvoChoices = rollEvoChoices; ctx.applyEvo = applyEvo;
  };
});
