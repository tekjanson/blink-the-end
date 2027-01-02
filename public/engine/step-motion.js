(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.stepMotion = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  return function attach_stepMotion(ctx) {
    const { g, content, opts, director, paperMathMod, paperDirMod, PI, clamp, makeRng, compactInPlace, onSfx, onLoreUnlock, onCutsceneSeen, onProgressionChange } = ctx;
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, SIDEARMS } = content;
    function stepMotion(rawDt, dt, rm, frame) {
      const gz = frame.gz;
      const mk = frame.mk || {};
      const ank = frame.ank || {};
      // Direct Air-Touch Jump Crystal Bounce (jump into any crystal to vault, recharge Blink & charge up!)
      if (rm.skyAnchors && rm.skyAnchors.length > 0 && g.phase === "playing") {
        for (let ai = 0; ai < rm.skyAnchors.length; ai += 1) {
          const anc = rm.skyAnchors[ai];
          if (!anc || anc.cooldown > 0) continue;
          if (Math.hypot(g.px - anc.x, g.py - anc.y) < (anc.r || 34) + 18 && Math.abs(g.pz - anc.z) < 54 && g.pz > 6) {
            g.pvz = Math.max(g.pvz, 540);
            g.skyGlideGraceT = Math.max(g.skyGlideGraceT || 0, 0.40);
            g.skyChargeT = Math.max(g.skyChargeT || 0, 3.5);
            g.blinkCharges = Math.min(g.blinkMaxCharges, g.blinkCharges + 1);
            g.airJumpsLeft = mk.maxAirJumps || 0;
            g.groundCampT = 0;
            g.crystalBounces = (g.crystalBounces || 0) + 1;
            anc.cooldown = 0.95;
            ctx.spawnRing(anc.x, anc.y, 92, "#67e8f9", 0.32, anc.z);
            ctx.spawnText(anc.x, anc.y, "CRYSTAL BOOST!", "#fde047", anc.z + 34);
            onSfx("dash");
            break;
          }
        }
      }
      // Track ground camping when flying creatures are alive (fuels dive-bomb punishment!)
      const hasAliveFlyer = g.enemies.some((fe) => fe && fe.hp > 0 && fe.spawnT <= 0 && fe.isFlying);
      if (hasAliveFlyer && g.pz < 28) g.groundCampT = (g.groundCampT || 0) + rawDt;
      else g.groundCampT = Math.max(0, (g.groundCampT || 0) - rawDt * 2.4);

      if (g.airHeight < 8) g.habitGrounded += 1;

      const spd = ctx.getMoveSpeed() * (g.gliding ? ctx.getGlideMult() : 1) * (g.blinkAiming ? 0.35 : 1) * (g.execStumbleT > 0 ? 0.55 : 1) * ((g.flaskAdrenalineT || 0) > 0 ? 1.18 : 1);
      const mag = Math.hypot(g.moveX, g.moveY);
      const nx = mag > 1 ? g.moveX / mag : g.moveX, ny = mag > 1 ? g.moveY / mag : g.moveY;
      const accelK = mag < 0.05 ? (mk.decelK || 32) : (mk.accelK || 30);
      g.pvx += (nx * spd - g.pvx) * Math.min(1, rawDt * accelK);
      g.pvy += (ny * spd - g.pvy) * Math.min(1, rawDt * accelK);
      const vmag = Math.hypot(g.pvx, g.pvy);
      if (mag > 0.15) { g.pAngle = Math.atan2(ny, nx); if (Math.abs(nx) > 0.12) g.pFacing = nx < 0 ? -1 : 1; }
      if (vmag > 18) g.walkPhase += rawDt * (7.5 + (vmag / Math.max(1, spd)) * 7.5);
      // Per-hero locomotion trails (dust / skate sparks / levitation motes / acrobat afterimages)
      const isLevitator = ank.style === "levitator";
      if (g.onGround && (vmag > 120 || (isLevitator && vmag > 28))) {
        g.stepDustT = (g.stepDustT || 0) - rawDt;
        if (g.stepDustT <= 0) {
          g.stepDustT = ank.stepDustInterval || 0.24;
          ctx.spawnParts(g.px - g.pFacing * 10, g.py + 8, ank.stepDustColor || "#e2e8f0", 1, isLevitator ? 22 : 32, g.groundZ);
        }
      } else {
        g.stepDustT = 0.08;
      }
      if (mk.style === "acrobat" && vmag > 275 && (g.afterimageT || 0) <= 0) {
        g.afterimageT = 0.14;
        ctx.spawnGhost(g.px, g.py, g.pz, mk.trailColor || "#38bdf8");
      }
      // Expressive fluid motion springs: smooth turn, banking lean, squash/stretch, cape lag
      g.faceBlend += (g.pFacing - g.faceBlend) * Math.min(1, rawDt * 14);
      const maxLean = ank.maxLean != null ? ank.maxLean : 16;
      const bankMult = ank.bankMult != null ? ank.bankMult : 1.0;
      const targetLean = clamp((g.pvx / Math.max(1, spd)) * 13 * bankMult * g.pFacing + (g.gliding ? 8 : 0) + (g.blinkAiming ? 6 : 0), -maxLean, maxLean);
      g.bodyLean += (targetLean - g.bodyLean) * Math.min(1, rawDt * 12);
      g.squashY += (1 - g.squashY) * Math.min(1, rawDt * 12);
      g.capeLagX += (-g.pvx * 0.045 - g.capeLagX) * Math.min(1, rawDt * 8);
      g.capeLagY += (-g.pvy * 0.03 - g.capeLagY) * Math.min(1, rawDt * 8);
      const prevX = g.px, prevY = g.py;
      g.px += g.pvx * rawDt; g.py += g.pvy * rawDt;
      const pRef = { x: g.px, y: g.py };
      ctx.resolvePillarPush(rm, pRef, 22);
      ctx.resolvePlatformWalls(rm, pRef, g.pz, 22);
      if (ctx.resolveVisionGridPush) ctx.resolveVisionGridPush(rm, pRef, g.pz, 22);
      g.px = pRef.x; g.py = pRef.y;

      // Refresh grounding after horizontal move so render/HUD always see exact platform/ramp height
      const prevGz = g.groundZ || 0;
      const prevOnRamp = ctx.rampZAt ? ctx.rampZAt(rm, prevX, prevY) >= 0 : false;
      g.groundZ = ctx.groundZAt(rm, g.px, g.py, g.pz);
      if (g.pvz <= 0 && g.pz <= prevGz + 10) {
        const onRamp = ctx.rampZAt ? ctx.rampZAt(rm, g.px, g.py) >= 0 : false;
        if (g.groundZ > g.pz && g.groundZ - g.pz <= 28) {
          const stepDiff = g.groundZ - g.pz;
          g.pz = stepDiff <= 10 ? g.groundZ : Math.min(g.groundZ, g.pz + Math.max(10, 620 * rawDt));
        } else if ((onRamp || prevOnRamp) && g.pz > g.groundZ && g.pz - g.groundZ <= 28) {
          const dropDiff = g.pz - g.groundZ;
          g.pz = dropDiff <= 10 ? g.groundZ : Math.max(g.groundZ, g.pz - Math.max(10, 620 * rawDt));
        }
      }
      g.airHeight = Math.max(0, g.pz - g.groundZ);
      g.onGround = g.airHeight <= 1.5 && g.pvz <= 0;

      // Collect Sky-Coins in ONE continuous run (no per-coin gold exploit; touching ground resets progress!)
      if (rm.skyCoins && rm.skyCoins.length > 0) {
        let untaken = 0;
        let takenCount = 0;
        let tookAny = false;
        for (let ci = 0; ci < rm.skyCoins.length; ci += 1) {
          const scoin = rm.skyCoins[ci];
          if (scoin.taken) {
            takenCount += 1;
            continue;
          }
          if (Math.hypot(g.px - scoin.x, g.py - scoin.y) < 40 && Math.abs(g.pz - scoin.z) < 52) {
            scoin.taken = true;
            tookAny = true;
            takenCount += 1;
            ctx.spawnText(scoin.x, scoin.y, takenCount + "/" + rm.skyCoins.length, "#fde047", scoin.z + 20);
            ctx.spawnParts(scoin.x, scoin.y, "#fde047", 5, 110, scoin.z);
            onSfx("scrap");
          } else {
            untaken += 1;
          }
        }
        if (!rm.skyCourseCleared && takenCount > 0 && untaken > 0 && g.onGround && g.groundZ <= 1 && g.pz <= 2) {
          for (let ci = 0; ci < rm.skyCoins.length; ci += 1) rm.skyCoins[ci].taken = false;
          ctx.spawnText(g.px, g.py, "COURSE RESET!", "#f87171", 40);
          ctx.setBanner("TOUCHED FLOOR! COLLECT ALL COINS IN ONE RUN", 2.0);
          onSfx("hurt");
        } else if (tookAny && untaken === 0 && !rm.skyCourseCleared) {
          rm.skyCourseCleared = true;
          g.skyCoursesCleared = (g.skyCoursesCleared || 0) + 1;
          g.gold += 10;
          g.totalGoldEarned += 10;
          g.hp = Math.min(g.maxHp, g.hp + 5);
          ctx.gainBlinkXp(1);
          ctx.spawnRing(g.px, g.py, 150, "#fde047", 0.42, g.pz);
          ctx.setBanner("SKY COURSE CLEAR! +10G +5 HP", 2.2);
          onSfx("levelUp");
        }
      }

      // Smooth vertical elevation camera follows hero onto high 2D sky platforms
      const targetCamZ = Math.max(0, g.pz - 22);
      g.camZ += (targetCamZ - g.camZ) * Math.min(1, rawDt * 6.5);

      const tcx = clamp(g.px - VIEW_W * 0.5, 0, ROOM_W - VIEW_W);
      const tcy = clamp(g.py - VIEW_H * 0.5, 0, ROOM_H - VIEW_H);
      g.camX += (tcx - g.camX) * Math.min(1, rawDt * 7.5);
      g.camY += (tcy - g.camY) * Math.min(1, rawDt * 7.5);

      const inGap = rm.gaps.some((gp) => g.px > gp.x && g.px < gp.x + gp.w && g.py > gp.y && g.py < gp.y + gp.h);
      if (!inGap && g.pz <= gz + 1) { g.lastSafeX = g.px; g.lastSafeY = g.py; }
      else if (inGap && g.pz <= 2) { g.px = g.lastSafeX; g.py = g.lastSafeY; g.pvx = 0; g.pvy = 0; g.pz = 0; g.pvz = 0; ctx.setBanner("FELL INTO GAP! BLINK OR GLIDE!", 1.2); ctx.hurtPlayer(14); if (g.phase !== "playing") return; }

      const dh = DOOR_W * 0.5;
      const useVisDoors = Boolean(rm && rm.visionMap && rm.visionMap.walkBounds && rm.visionDoorBounds);
      const vWb = useVisDoors ? rm.visionMap.walkBounds : null;
      const vCx = useVisDoors ? ((rm.visionMap.roomW || 1920) * 0.5) : (ROOM_W * 0.5);
      const vCy = useVisDoors ? ((rm.visionMap.roomH || 1080) * 0.5) : (ROOM_H * 0.5);
      const doorsOpen = ctx.areDoorsOpen ? ctx.areDoorsOpen(rm) : rm.cleared;
      const streetHalf = (rm && rm.isPrologue) ? 310 : (dh - 8);
      const inN = doorsOpen && (rm.doors & 1) && Math.abs(g.px - vCx) < dh - 8;
      const inE = doorsOpen && (rm.doors & 2) && Math.abs(g.py - vCy) < streetHalf;
      const inS = doorsOpen && (rm.doors & 4) && Math.abs(g.px - vCx) < dh - 8;
      const inW = doorsOpen && (rm.doors & 8) && Math.abs(g.py - vCy) < streetHalf;
      if (doorsOpen && g.portalCd <= 0) {
        const blockBossSeal = (dstRm, pushX, pushY) => {
          if (dstRm && dstRm.type === ROOM_BOSS && (g.floorSealsBroken || 0) < (g.floorSealsRequired || 0)) {
            const rem = g.floorSealsRequired - g.floorSealsBroken;
            g.px = clamp(pushX, WALL_T + 36, ROOM_W - WALL_T - 36);
            g.py = clamp(pushY, WALL_T + 36, ROOM_H - WALL_T - 36);
            g.pvx = 0; g.pvy = 0; g.portalCd = 0.6;
            ctx.setBanner("BOSS SEALED! CLEAR " + String(rem) + " MORE ♦ SEAL ROOM" + (rem === 1 ? "" : "S") + "!", 2.4);
            onSfx("hurt");
            return true;
          }
          return false;
        };
        if (rm.stairUp && Math.hypot(g.px - rm.stairUp.x, g.py - rm.stairUp.y) < 58 && Math.abs(g.pz - rm.stairUp.z) < 42) {
          const dstUp = g.rooms3d[rm.stairUp.targetZ] && g.rooms3d[rm.stairUp.targetZ][g.roomY] && g.rooms3d[rm.stairUp.targetZ][g.roomY][g.roomX];
          if (blockBossSeal(dstUp, rm.stairUp.x - 86, rm.stairUp.y)) return;
          g.portalCd = 0.55; g.doorsTraversed += 1; g.stairsTraversed = (g.stairsTraversed || 0) + 1;
          ctx.enterRoom(g.roomX, g.roomY, 4, rm.stairUp.targetZ);
          onSfx("shrine");
          return;
        }
        if (rm.stairDown && Math.hypot(g.px - rm.stairDown.x, g.py - rm.stairDown.y) < 54 && g.pz < 28) {
          const dstDn = g.rooms3d[rm.stairDown.targetZ] && g.rooms3d[rm.stairDown.targetZ][g.roomY] && g.rooms3d[rm.stairDown.targetZ][g.roomY][g.roomX];
          if (blockBossSeal(dstDn, rm.stairDown.x + 86, rm.stairDown.y)) return;
          g.portalCd = 0.55; g.doorsTraversed += 1; g.stairsTraversed = (g.stairsTraversed || 0) + 1;
          ctx.enterRoom(g.roomX, g.roomY, 5, rm.stairDown.targetZ);
          onSfx("shrine");
          return;
        }
        const nTrig = vWb ? vWb.minY + 34 : WALL_T + 34;
        const eTrig = vWb ? vWb.maxX - 34 : ROOM_W - WALL_T - 34;
        const sTrig = vWb ? vWb.maxY - 34 : ROOM_H - WALL_T - 34;
        const wTrig = vWb ? vWb.minX + 34 : WALL_T + 34;
        const nRm = g.rooms[g.roomY - 1] && g.rooms[g.roomY - 1][g.roomX];
        const eRm = g.rooms[g.roomY] && g.rooms[g.roomY][g.roomX + 1];
        const sRm = g.rooms[g.roomY + 1] && g.rooms[g.roomY + 1][g.roomX];
        const wRm = g.rooms[g.roomY] && g.rooms[g.roomY][g.roomX - 1];
        if (inN && nRm && nRm.exists && g.py <= nTrig) {
          if (blockBossSeal(nRm, g.px, nTrig + 34)) return;
          g.portalCd = 0.35; g.doorsTraversed += 1; ctx.enterRoom(g.roomX, g.roomY - 1, 0); return;
        }
        if (inE && eRm && eRm.exists && g.px >= eTrig) {
          if (blockBossSeal(eRm, eTrig - 34, g.py)) return;
          g.portalCd = 0.35; g.doorsTraversed += 1; ctx.enterRoom(g.roomX + 1, g.roomY, 1); return;
        }
        if (inS && sRm && sRm.exists && g.py >= sTrig) {
          if (blockBossSeal(sRm, g.px, sTrig - 34)) return;
          g.portalCd = 0.35; g.doorsTraversed += 1; ctx.enterRoom(g.roomX, g.roomY + 1, 2); return;
        }
        if (inW && wRm && wRm.exists && g.px <= wTrig) {
          if (blockBossSeal(wRm, wTrig + 34, g.py)) return;
          g.portalCd = 0.35; g.doorsTraversed += 1; ctx.enterRoom(g.roomX - 1, g.roomY, 3); return;
        }
      }
      if (rm && rm.visionMap && rm.visionMap.walkBounds) {
        const wb = rm.visionMap.walkBounds;
        g.px = clamp(g.px, (useVisDoors && inW) ? wb.minX + 10 : wb.minX + 22, (useVisDoors && inE) ? wb.maxX - 10 : wb.maxX - 22);
        g.py = clamp(g.py, (useVisDoors && inN) ? wb.minY + 10 : wb.minY + 22, (useVisDoors && inS) ? wb.maxY - 10 : wb.maxY - 22);
      } else {
        g.px = clamp(g.px, inW ? WALL_T + 8 : WALL_T + 26, inE ? ROOM_W - WALL_T - 8 : ROOM_W - WALL_T - 26);
        g.py = clamp(g.py, inN ? WALL_T + 8 : WALL_T + 26, inS ? ROOM_H - WALL_T - 8 : ROOM_H - WALL_T - 26);
      }

      const cdC = Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5);
      if (rm.type === ROOM_SHRINE && !rm.rewardTaken && !rm.shrineActive && cdC < 64) {
        rm.shrineActive = true; rm.cleared = false; rm.spawned = true; rm.wavesLeft = 1;
        ctx.drawRoomHand();
        ctx.spawnWaveEnemies(4); ctx.setBanner("SHRINE AMBUSH! CLEAR FOR EPIC LOOT!", 2.2); onSfx("bossAlert");
      }
      if (rm.type === ROOM_HEAL && !rm.rewardTaken) {
        if (cdC < 82) {
          rm.healStandT = (rm.healStandT || 0) + rawDt;
          if (rm.healStandT >= 0.85) ctx.activateHealAltar(rm);
        } else {
          rm.healStandT = Math.max(0, (rm.healStandT || 0) - rawDt * 2);
        }
      }
      if (ctx.stepVignetteDwell) ctx.stepVignetteDwell(rawDt, rm);

      const sd = SIDEARMS[ctx.currentGunId()];
      g.gunMuzzleT = Math.max(0, g.gunMuzzleT - rawDt);
      let bestD = sd.range * sd.range, tx = 0, ty = 0, found = false;
      let flyBestD = sd.range * sd.range, ftx = 0, fty = 0, flyFound = false;
      for (const c of g.cores) { const d2 = (c.x - g.px) ** 2 + (c.y - g.py) ** 2; if (d2 * 0.65 < bestD) { bestD = d2 * 0.65; tx = c.x; ty = c.y; found = true; } }
      for (const e of g.enemies) {
        if (e.spawnT > 0) continue;
        const d2 = (e.x - g.px) ** 2 + (e.y - g.py) ** 2;
        if (e.dashOnly) {
          if (d2 < flyBestD) { flyBestD = d2; ftx = e.x; fty = e.y; flyFound = true; }
        } else if (d2 < bestD) {
          bestD = d2; tx = e.x; ty = e.y; found = true;
        }
      }
      if (!found && flyFound) { tx = ftx; ty = fty; found = true; }
      const taim = (g.controlMode === 1 && g.aimActive) ? Math.atan2(g.aimY, g.aimX) : (found ? Math.atan2(ty - g.py, tx - g.px) : g.pAngle);
      g.gunAim = taim;
      frame.found = found;
      frame.tx = tx;
      frame.ty = ty;
    }
    ctx.stepMotion = stepMotion;
  };
});
