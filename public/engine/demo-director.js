(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.demoDirector = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  return function attach_demoDirector(ctx) {
    const { g, content, opts, director, paperMathMod, paperDirMod, PI, clamp, makeRng, compactInPlace, onSfx, onLoreUnlock, onCutsceneSeen, onProgressionChange } = ctx;
    const { ROOM_W, ROOM_H, MAX_FLOORS, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_BOSS, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, SLOT_SIDEARM, STARTER_DECKS, RAR_RARE, HEROES, TECHS, BIOMES } = content;
    const { rand } = ctx;
    function startDemo(runIdx = 0) {
      const idx = Math.max(0, Math.floor(runIdx));
      if (!g.demoMode) {
        g._preDemoDanger = g.danger;
        g._preDemoHeroIdx = g.heroIdx;
      }
      ctx.selectPreset(idx % STARTER_DECKS.length);
      g.heroIdx = idx % HEROES.length;
      g.danger = idx % 2;
      const instantBoss = (idx % 3) === 2;
      const midFloor = (idx % 3) === 1;
      ctx.startRun({ instantBoss, skipCutscene: true, demoLaunch: true, seed: ((Date.now() + idx * 997) >>> 0) || 1337 });
      if (midFloor) {
        g.skillPts = 2; g.gold = 95; g.blinkLvl = 2; ctx.syncBlinkCaps(); g.blinkCharges = g.blinkMaxCharges;
        ctx.generateFloor(5, (g.runSeed + 505) >>> 0);
        ctx.setBanner(BIOMES[4].fullName, 2.4);
      }
      g.demoMode = true;
      g.demoRunIdx = idx;
      g.demoElapsed = 0;
      g.demoEndHold = 0;
      g.demoStuckT = 0;
      g.demoReadT = 1.1;
      g.demoAimT = 0;
      g.demoStrafeDir = (idx % 2 === 0) ? 1 : -1;
      g.demoStrafeT = 2.4;
      g.demoMenuState = 0;
      g.demoMenuT = 0;
      g.demoMenuSteps = 0;
      g.demoMenuTarget = 0;
      g.demoLastRoomKey = `${g.floorNum}:${g.roomZ}:${g.roomX}:${g.roomY}:${g.roomsCleared}:${g.doorsTraversed}`;
      g.demoPrevCoordKey = "";
      g.demoCurCoordKey = `${g.roomZ}:${g.roomX}:${g.roomY}`;
      g.demoBounceCount = 0;
      g.demoVisitFloor = g.floorNum;
      g.demoVisitCounts = {};
      g.demoVisitCounts[g.demoCurCoordKey] = 1;
      g.demoTicks = 0;
      g.demoClimbStuckT = 0;
      g.demoBestClimbZ = 0;
      g.demoNoteT = 0;
      g.titleIdleT = 0;
      g.phaseLockMs = 600;
      if (ctx.resetDemoBrainState) ctx.resetDemoBrainState();
      if (ctx.startProfiling) {
        if (ctx.isProfiling && ctx.isProfiling()) ctx.stopProfiling();
        ctx.startProfiling({ source: "demo", inputMode: "demo-ai", label: "Live Demo #" + (idx + 1) });
      }
    }

    function stopDemo() {
      if (ctx.isProfiling && ctx.isProfiling() && ctx.getProfilerSnapshot && ctx.getProfilerSnapshot().source === "demo") {
        ctx.stopProfiling();
      }
      g.demoMode = false;
      g.forceFullComplexity = false;
      g.runBossUnlockLevel = 0;
      g.roomCount = 0;
      g.danger = typeof g._preDemoDanger === "number" ? g._preDemoDanger : 0;
      g.heroIdx = typeof g._preDemoHeroIdx === "number" ? g._preDemoHeroIdx : 0;
      g.demoMenuState = 0;
      g.demoAimT = 0;
      g.titleIdleT = 0;
      g.moveX = 0;
      g.moveY = 0;
      g.jumpHeld = false;
      g.blinkHeld = false;
      ctx.syncComplexityTier();
      ctx.setPhase("title");
    }

    function demoSteerTo(wx, wy) {
      const dx = wx - g.px, dy = wy - g.py, dl = Math.hypot(dx, dy);
      g.moveX = dl > 6 ? dx / dl : 0;
      g.moveY = dl > 6 ? dy / dl : 0;
      return dl;
    }

    function demoAvoidObstacles(rm, tx, ty, allowJump, tz) {
      const targetZ = typeof tz === "number" ? tz : 0;
      for (const pl of rm.pillars) {
        const pcx = pl.x + pl.w * 0.5, pcy = pl.y + pl.h * 0.5;
        const dd = Math.hypot(g.px - pcx, g.py - pcy);
        if (dd < Math.max(pl.w, pl.h) * 0.62 + 34 && dd > 1) {
          g.moveX += ((g.px - pcx) / dd) * 1.4;
          g.moveY += ((g.py - pcy) / dd) * 1.4;
        }
      }
      if (g.pz <= 10 && targetZ <= 10 && rm.plats) {
        for (const p of rm.plats) {
          if (p.floating) continue;
          const pcx = p.x + p.w * 0.5, pcy = p.y + p.h * 0.5;
          const nearX = g.px > p.x - 30 && g.px < p.x + p.w + 30;
          const nearY = g.py > p.y - 30 && g.py < p.y + p.h + 30;
          if (nearX && nearY && Math.hypot(tx - g.px, ty - g.py) > 100) {
            const dx = g.px - pcx, dy = g.py - pcy, dd = Math.max(1, Math.hypot(dx, dy));
            g.moveX += (dx / dd) * 1.1; g.moveY += (dy / dd) * 1.1;
          }
        }
      }
      if (allowJump && g.pz <= 2 && Math.hypot(tx - g.px, ty - g.py) > 120) {
        for (const p of rm.plats) {
          const nearX = g.px > p.x - 42 && g.px < p.x + p.w + 42;
          const nearY = g.py > p.y - 42 && g.py < p.y + p.h + 42;
          if (nearX && nearY && Math.hypot(tx - g.px, ty - g.py) > 140) { g.jumpReq = true; g.jumpHeld = true; break; }
        }
      }
      const mlen = Math.hypot(g.moveX, g.moveY);
      if (mlen > 1) { g.moveX /= mlen; g.moveY /= mlen; }
    }

    // Row 45: Physical Z-aware 3D navigation for stairs, floating platforms, spring pads & Sky-Blink crystals
    function demoClimbToTarget(rm, tx, ty, tz, interactKind, rawDt) {
      const interactDist = interactKind === "lore" ? 106 : 68;
      const curGz = ctx.groundZAt(rm, g.px, g.py, g.pz);
      if (g.pz > (g.demoBestClimbZ || 0) + 12) { g.demoBestClimbZ = g.pz; g.demoClimbStuckT = 0; }
      else { g.demoClimbStuckT = (g.demoClimbStuckT || 0) + rawDt; }

      // 1. Already at or above target altitude: walk cleanly to target & interact!
      if (g.pz >= tz - 42) {
        const dl = demoSteerTo(tx, ty);
        if (g.pz > curGz + 8 && g.pvz < 0) g.jumpHeld = true;
        if (dl < interactDist && Math.abs(g.pz - tz) < 48 && g.portalCd <= 0) {
          ctx.interactRoom();
          return;
        }
        // Check if straight path needs a Sky-Blink hop to reach a distant high platform
        if (dl > 170 && ctx.hasMechanic("skyBlink") && g.blinkCharges > 0 && rm.skyAnchors) {
          let bestA = -1, bestScore = 9999;
          const maxR = ctx.getBlinkRange() + 100;
          for (let ai = 0; ai < rm.skyAnchors.length; ai += 1) {
            const anc = rm.skyAnchors[ai];
            if (!anc || anc.cooldown > 0) continue;
            const ad = Math.hypot(anc.x - g.px, anc.y - g.py);
            const td = Math.hypot(anc.x - tx, anc.y - ty);
            if (ad > 28 && ad <= maxR && Math.abs(anc.z - g.pz) <= 230 && td < dl - 45 && td < bestScore) {
              bestScore = td; bestA = ai;
            }
          }
          if (bestA >= 0) {
            const anc = rm.skyAnchors[bestA];
            g.hoverSkyAnchorIdx = bestA;
            g.aimActive = true; g.aimX = anc.x - g.px; g.aimY = anc.y - g.py; g.pAngle = Math.atan2(g.aimY, g.aimX);
            g.blinkHeld = true; ctx.updateBlinkTarget(); g.blinkHeld = false;
            ctx.executeBlink(false);
            return;
          }
        }
        if (dl > 85 && g.pz <= curGz + 2 && ctx.groundZAt) {
          const lx = g.px + g.moveX * 48, ly = g.py + g.moveY * 48;
          if (ctx.groundZAt(rm, lx, ly, g.pz) < curGz - 24) { g.jumpReq = true; g.jumpHeld = true; }
        }
        return;
      }

      // 2. Below target altitude: use ready Sky-Blink Crystal if it vaults us higher toward target
      if (ctx.hasMechanic("skyBlink") && g.blinkCharges > 0 && rm.skyAnchors && rm.skyAnchors.length > 0) {
        let bestAi = -1, bestGain = 0;
        const maxR = ctx.getBlinkRange() + 105;
        for (let ai = 0; ai < rm.skyAnchors.length; ai += 1) {
          const anc = rm.skyAnchors[ai];
          if (!anc || anc.cooldown > 0) continue;
          const d = Math.hypot(anc.x - g.px, anc.y - g.py);
          if (d < 24 || d > maxR || Math.abs(anc.z - g.pz) > 235) continue;
          const zGain = anc.z - g.pz;
          if (zGain > 16 && anc.z <= tz + 40 && zGain > bestGain) {
            bestGain = zGain; bestAi = ai;
          }
        }
        if (bestAi >= 0) {
          const anc = rm.skyAnchors[bestAi];
          g.hoverSkyAnchorIdx = bestAi;
          g.aimActive = true; g.aimX = anc.x - g.px; g.aimY = anc.y - g.py; g.pAngle = Math.atan2(g.aimY, g.aimX);
          g.blinkHeld = true; ctx.updateBlinkTarget(); g.blinkHeld = false;
          ctx.executeBlink(false);
          return;
        }
      }

      // 3. Pick next stepped platform above current groundZ
      const plats = (rm.plats || []).filter((p) => p.z > curGz + 10 && p.z <= tz + 28);
      plats.sort((a, b) => a.z - b.z);
      let nextP = null;
      for (let i = 0; i < plats.length; i += 1) {
        const p = plats[i];
        if (p.z <= curGz + 190) { nextP = p; break; }
      }
      if (!nextP) {
        demoSteerTo(tx, ty);
        if (g.pz <= curGz + 2) { g.jumpReq = true; g.jumpHeld = true; }
        return;
      }
      const pcx = nextP.x + nextP.w * 0.5, pcy = nextP.y + nextP.h * 0.5;
      const zNeed = nextP.z - curGz;

      // 4. If next step is higher than a normal jump (or stuck under a bastion), hit the spring pad on curGz!
      const needPad = zNeed > 102 || (g.demoClimbStuckT > 1.2 && !nextP.floating);
      if (rm.pads && rm.pads.length > 0 && needPad) {
        let bestPad = null, bpd = 9999;
        for (let i = 0; i < rm.pads.length; i += 1) {
          const pd = rm.pads[i];
          if (Math.abs((pd.z || 0) - curGz) > 36) continue;
          const d = Math.hypot(pd.x - g.px, pd.y - g.py);
          if (d < bpd) { bpd = d; bestPad = pd; }
        }
        if (bestPad) {
          demoSteerTo(bestPad.x, bestPad.y);
          if (g.pz > curGz + 20) {
            demoSteerTo(pcx, pcy);
            g.jumpHeld = true;
          }
          return;
        }
      }

      // 5. Steer onto next platform edge, jump cleanly, double-jump if needed, and glide onto deck!
      const dlP = demoSteerTo(pcx, pcy);
      const insideXY = g.px > nextP.x + 8 && g.px < nextP.x + nextP.w - 8 && g.py > nextP.y + 8 && g.py < nextP.y + nextP.h - 8;
      if (g.pz > curGz + 4) {
        g.jumpHeld = true;
        if (g.pvz < 70 && g.pz < nextP.z + 18 && (g.airJumpsLeft || 0) > 0) g.jumpReq = true;
      } else if (insideXY || dlP < Math.max(nextP.w, nextP.h) * 0.52 + 88) {
        g.jumpReq = true; g.jumpHeld = true;
      } else if (g.demoClimbStuckT > 1.4) {
        g.demoClimbStuckT = 0;
        g.jumpReq = true; g.jumpHeld = true;
      }
    }

    function stepDemoAi(rawDt) {
      if (!g.demoMode) return;
      g.demoTicks += 1;
      if (g.phase === "victory" || g.phase === "gameover") {
        g.demoEndHold += rawDt;
        if (g.demoEndHold >= 3.5) startDemo(g.demoRunIdx + 1);
        return;
      }

      // Human-paced readable modal browsing for Shop / Tech Tree / Forge
      if (g.phase === "shop" || g.phase === "upgrade" || g.phase === "forge") {
        const dp = ctx.getDemoProfile ? ctx.getDemoProfile().params : null;
        const menuBase = (dp && dp.menuStepSec) ? dp.menuStepSec : 0.95;
        g.moveX = 0; g.moveY = 0; g.blinkHeld = false; g.jumpHeld = false;
        if (g.demoMenuState === 0) {
          g.demoMenuState = 1; g.demoMenuT = menuBase * (0.72 + rand() * 0.56); g.demoMenuSteps = 0;
          if (g.phase === "shop") {
            g.menuSel = 0;
            let best = -1;
            for (let si = 0; si < g.shop.length; si += 1) if (!g.shop[si].sold && g.gold >= g.shop[si].price) { best = si; break; }
            g.demoMenuTarget = best >= 0 ? best : 4;
          } else if (g.phase === "upgrade") {
            const br = g.demoRunIdx % 3;
            let best = -1;
            for (let t = 0; t < 4; t += 1) if (ctx.canUnlockTech(br * 4 + t)) { best = br * 4 + t; break; }
            if (best < 0) for (let id = 0; id < TECHS.length; id += 1) if (ctx.canUnlockTech(id)) { best = id; break; }
            g.demoMenuTarget = best >= 0 ? best : 0;
            g.techSel = 0;
          } else {
            g.forgeSel = 0;
            g.demoMenuTarget = g.gold >= 30 ? SLOT_SIDEARM : 0;
          }
        }
        g.demoMenuT -= rawDt;
        if (g.demoMenuT > 0) return;

        if (g.demoMenuState === 1) {
          if (g.demoMenuSteps < 2) {
            g.demoMenuSteps += 1;
            if (g.phase === "shop") g.menuSel = (g.menuSel + 1) % Math.max(1, g.shop.length);
            else if (g.phase === "upgrade") g.techSel = (g.techSel + 4) % TECHS.length;
            else g.forgeSel = (g.forgeSel + 1) % 4;
            g.demoMenuT = menuBase * (0.72 + rand() * 0.56);
          } else {
            if (g.phase === "shop") g.menuSel = g.demoMenuTarget;
            else if (g.phase === "upgrade") g.techSel = g.demoMenuTarget;
            else g.forgeSel = g.demoMenuTarget;
            g.demoMenuState = 2; g.demoMenuT = menuBase * 0.72;
          }
        } else if (g.demoMenuState === 2) {
          if (g.phase === "shop" && g.demoMenuTarget < g.shop.length) ctx.buyShopSlot(g.demoMenuTarget);
          else if (g.phase === "upgrade" && ctx.canUnlockTech(g.demoMenuTarget)) ctx.unlockTech(g.demoMenuTarget);
          else if (g.phase === "forge" && g.gold >= 30) ctx.forgeUpgradeEquipped(g.demoMenuTarget);
          g.demoMenuState = 3; g.demoMenuT = menuBase * 0.9;
        } else {
          g.demoMenuState = 0; g.demoMenuT = 0;
          ctx.setPhase("playing");
        }
        return;
      }
      if (g.phase === "journalNote") {
        g.demoNoteT = (g.demoNoteT || 0) + rawDt;
        if (g.demoNoteT >= 1.4) { g.demoNoteT = 0; ctx.closeJournalNote(); }
        return;
      }
      if (g.phase !== "playing") { ctx.setPhase("playing"); return; }

      g.demoElapsed += rawDt;
      if (g.demoElapsed >= 180.0) { startDemo(g.demoRunIdx + 1); return; }

      // Open real Tech Tree modal to let viewer read choices instead of instant silent spending (never interrupt mid-climb)
      if (g.skillPts > 0 && g.pz <= 2 && (g.demoTicks % 90) === 30) {
        g.demoMenuState = 0; ctx.setPhase("upgrade"); return;
      }
      if (g.bag.length > 0 && g.demoTicks % 90 === 0) {
        for (let i = g.bag.length - 1; i >= 0; i -= 1) {
          const it = g.bag[i];
          const cur = g.equipped[it.slot];
          if (!cur || it.score > cur.score) ctx.equipBagItem(i);
          else if (g.bag.length >= 2) ctx.salvageBagItem(i);
        }
      }

      const rm = ctx.curRoom();
      const rk = `${g.floorNum}:${g.roomZ}:${g.roomX}:${g.roomY}:${g.roomsCleared}:${g.doorsTraversed}`;
      if (rk !== g.demoLastRoomKey) {
        if (g.demoVisitFloor !== g.floorNum) { g.demoVisitCounts = {}; g.demoVisitFloor = g.floorNum; }
        g.demoVisitCounts = g.demoVisitCounts || {};
        const nextCoordKey = `${g.roomZ}:${g.roomX}:${g.roomY}`;
        if (nextCoordKey === g.demoPrevCoordKey) g.demoBounceCount = (g.demoBounceCount || 0) + 1;
        else g.demoBounceCount = 0;
        if (nextCoordKey !== g.demoCurCoordKey) {
          g.demoVisitCounts[nextCoordKey] = (g.demoVisitCounts[nextCoordKey] || 0) + 1;
        }
        g.demoPrevCoordKey = g.demoCurCoordKey || "";
        g.demoCurCoordKey = nextCoordKey;
        g.demoLastRoomKey = rk; g.demoStuckT = 0; g.demoClimbStuckT = 0; g.demoBestClimbZ = 0;
        g.demoSmoothX = 0; g.demoSmoothY = 0;
        if ((rm.type === ROOM_COMBAT || rm.type === ROOM_BOSS) && !rm.cleared) g.demoReadT = 1.1;
      } else if (rm.cleared) {
        g.demoStuckT += rawDt;
        if (g.demoStuckT >= 22.0) { startDemo(g.demoRunIdx + 1); return; }
      }

      g.demoStrafeT -= rawDt;
      if (g.demoStrafeT <= 0) {
        const dpS = ctx.getDemoProfile ? ctx.getDemoProfile().params : null;
        const sMin = (dpS && dpS.strafeFlipMinSec) ? dpS.strafeFlipMinSec : 1.1;
        const sMax = (dpS && dpS.strafeFlipMaxSec) ? dpS.strafeFlipMaxSec : 2.6;
        g.demoStrafeDir = -g.demoStrafeDir;
        g.demoStrafeT = sMin + rand() * Math.max(0.2, sMax - sMin);
      }
      if (g.demoReadT > 0) g.demoReadT = Math.max(0, g.demoReadT - rawDt);

      g.jumpHeld = g.gliding && g.pz > 16;
      g.blinkHeld = false;
      if (ctx.demoHandleReactions) {
        ctx.demoHandleReactions(rm, rawDt);
      }

      // Readable Shop & Forge visits
      if (rm.type === ROOM_SHOP && !rm.rewardTaken && g.gold >= 32) {
        rm.rewardTaken = true; g.demoMenuState = 0; ctx.openShop(); return;
      }
      if (rm.type === ROOM_FORGE && !rm.rewardTaken && g.gold >= 30) {
        rm.rewardTaken = true; g.demoMenuState = 0; ctx.setPhase("forge"); return;
      }

      if (rm.type === ROOM_TREASURE && !rm.rewardTaken) {
        const dl = ctx.demoSteerHuman ? ctx.demoSteerHuman(rm, ROOM_W * 0.5, ROOM_H * 0.5, rawDt, { targetZ: 0 }) : demoSteerTo(ROOM_W * 0.5, ROOM_H * 0.5);
        if (dl < 95) ctx.interactRoom();
      } else if (rm.type === ROOM_TREASURE && rm.lorePuzzle && rm.lorePuzzle.active && !rm.lorePuzzle.collected) {
        demoClimbToTarget(rm, rm.lorePuzzle.x, rm.lorePuzzle.y, rm.lorePuzzle.z, "lore", rawDt);
      } else if (rm.type === content.ROOM_HEAL && !rm.rewardTaken && g.hp < g.maxHp * 0.85) {
        const dl = ctx.demoSteerHuman ? ctx.demoSteerHuman(rm, ROOM_W * 0.5, ROOM_H * 0.5, rawDt, { targetZ: 0 }) : demoSteerTo(ROOM_W * 0.5, ROOM_H * 0.5);
        if (dl < 110) ctx.interactRoom();
      } else if (rm.type === ROOM_BOSS && rm.cleared && rm.bossDrop && rm.bossDrop.active && !rm.bossDrop.claimed) {
        const dl = ctx.demoSteerHuman ? ctx.demoSteerHuman(rm, rm.bossDrop.x, rm.bossDrop.y, rawDt, { targetZ: 0 }) : demoSteerTo(rm.bossDrop.x, rm.bossDrop.y);
        if (dl < 95) ctx.interactRoom();
      } else if (rm.type === ROOM_BOSS && rm.cleared && rm.portal && rm.portal.active && g.floorNum < MAX_FLOORS) {
        const dl = ctx.demoSteerHuman ? ctx.demoSteerHuman(rm, rm.portal.x, rm.portal.y, rawDt, { targetZ: 0 }) : demoSteerTo(rm.portal.x, rm.portal.y);
        if (dl < 100) ctx.interactRoom();
      } else if (!rm.cleared) {
        if (ctx.demoStepCombat) ctx.demoStepCombat(rm, rawDt);
      } else {
        if (ctx.demoStepPostClear && ctx.demoStepPostClear(rm, rawDt)) return;
        let dir = ctx.navBfsDir(g.hp < g.maxHp * 0.35);
        if (dir < 0) dir = ctx.navBfsDir(true);
        if (dir >= 0 && dir < 4) {
          const vc = g.demoVisitCounts || {};
          const curVisits = vc[g.demoCurCoordKey] || 0;
          const dx = dir === 1 ? 1 : (dir === 3 ? -1 : 0);
          const dy = dir === 2 ? 1 : (dir === 0 ? -1 : 0);
          const destKey = `${g.roomZ}:${g.roomX + dx}:${g.roomY + dy}`;
          const destVisits = vc[destKey] || 0;
          if (rm.stairUp && (curVisits >= 2 || destKey === g.demoPrevCoordKey || destVisits >= 2)) {
            dir = 4;
          } else if (destKey === g.demoPrevCoordKey || destVisits >= 2) {
            let bestAlt = -1;
            let bestKeyScore = -99999;
            for (let alt = 0; alt < 4; alt += 1) {
              if (!(rm.doors & (1 << alt))) continue;
              const ax = g.roomX + (alt === 1 ? 1 : (alt === 3 ? -1 : 0));
              const ay = g.roomY + (alt === 2 ? 1 : (alt === 0 ? -1 : 0));
              const altKey = `${g.roomZ}:${ax}:${ay}`;
              const altRm = g.rooms[ay] && g.rooms[ay][ax];
              if (!altRm || !altRm.exists) continue;
              const av = vc[altKey] || 0;
              const notPrev = altKey === g.demoPrevCoordKey ? -20 : 0;
              const keyScore = (-av * 100) + notPrev + (altRm.stairUp ? 8 : 0) + (!altRm.visited ? 4 : 0);
              if (keyScore > bestKeyScore) { bestKeyScore = keyScore; bestAlt = alt; }
            }
            if (bestAlt >= 0) dir = bestAlt;
          }
        }
        if (dir >= 0) {
          if (dir === 4 && rm.stairUp) {
            demoClimbToTarget(rm, rm.stairUp.x, rm.stairUp.y, rm.stairUp.z, "stairUp", rawDt);
          } else if (dir === 5 && rm.stairDown) {
            const dl = ctx.demoSteerHuman ? ctx.demoSteerHuman(rm, rm.stairDown.x, rm.stairDown.y, rawDt, { targetZ: 0 }) : demoSteerTo(rm.stairDown.x, rm.stairDown.y);
            if (dl < 62 && g.pz < 32 && g.portalCd <= 0) ctx.interactRoom();
          } else {
            const tx = dir === 1 ? ROOM_W - 18 : (dir === 3 ? 18 : ROOM_W * 0.5);
            const ty = dir === 2 ? ROOM_H - 18 : (dir === 0 ? 18 : ROOM_H * 0.5);
            if (ctx.demoSteerHuman) ctx.demoSteerHuman(rm, tx, ty, rawDt, { targetZ: 0 });
            else { demoSteerTo(tx, ty); demoAvoidObstacles(rm, tx, ty, false, 0); }
          }
        }
      }
      for (const gp of rm.gaps) {
        if (g.px > gp.x - 42 && g.px < gp.x + gp.w + 42 && g.py > gp.y - 18 && g.py < gp.y + gp.h + 18) {
          if (g.pz <= 1) g.jumpReq = true;
          g.jumpHeld = true;
        }
      }
    }


    function loadScenario(spec) {
      const s = spec && typeof spec === "object" ? spec : {};
      ctx.startRun({
        heroIdx: typeof s.heroIdx === "number" ? s.heroIdx : 0,
        danger: typeof s.danger === "number" ? s.danger : 0,
        seed: typeof s.seed === "number" ? s.seed : 4242,
        skipCutscene: true,
        instantBoss: Boolean(s.instantBoss),
      });
      if (s.unlockBlink) {
        g.progression.effectiveUnlockLevel = Math.max(g.progression.effectiveUnlockLevel || 0, 3);
        g.forceFullComplexity = true;
        ctx.syncComplexityTier();
        ctx.syncBlinkCaps();
        g.blinkCharges = g.blinkMaxCharges;
      }
      if (typeof s.px === "number") g.px = s.px;
      if (typeof s.py === "number") g.py = s.py;
      if (typeof s.gold === "number") g.gold = s.gold;
      if (Array.isArray(s.powerups)) {
        for (let i = 0; i < s.powerups.length; i += 1) ctx.applyFloorPowerup(s.powerups[i]);
      }
      if (Array.isArray(s.enemies)) {
        g.enemies = [];
        for (let i = 0; i < s.enemies.length; i += 1) {
          const es = s.enemies[i];
          const en = ctx.spawnEnemy(es.kind || 0, es.x || (g.px + 180), es.y || g.py);
          if (en) {
            en.spawnT = 0;
            if (typeof es.hp === "number") { en.hp = es.hp; en.maxHp = Math.max(en.maxHp, es.hp); }
          }
        }
      }
      if (Array.isArray(s.loot)) {
        for (let i = 0; i < s.loot.length; i += 1) {
          const ls = s.loot[i];
          ctx.addGearToBag(ctx.rollGear(typeof ls.slot === "number" ? ls.slot : -1, ls.floor || g.floorNum, typeof ls.rarity === "number" ? ls.rarity : RAR_RARE));
        }
      }
      ctx.capturedSfx = [];
      return g;
    }

    function stepScripted(dt, inp) {
      ctx.capturedSfx = [];
      if (inp && typeof inp === "object") {
        if (typeof inp.moveX === "number") g.moveX = inp.moveX;
        if (typeof inp.moveY === "number") g.moveY = inp.moveY;
        if (typeof inp.aimX === "number") g.aimX = inp.aimX;
        if (typeof inp.aimY === "number") g.aimY = inp.aimY;
        if (typeof inp.aimActive === "boolean") g.aimActive = inp.aimActive;
        if (typeof inp.jumpHeld === "boolean") g.jumpHeld = inp.jumpHeld;
        if (inp.jumpReq) g.jumpReq = true;
        if (inp.slashReq) g.slashReq = true;
        if (typeof inp.blinkHeld === "boolean") { g.prevBlinkHeld = g.blinkHeld; g.blinkHeld = inp.blinkHeld; }
        if (inp.blinkExecReq) g.blinkExecReq = true;
      }
      ctx.step(dt);
      const out = ctx.capturedSfx.slice();
      ctx.capturedSfx = [];
      return out;
    }

    function seekToTime(targetSec, scenarioSpec, scriptFn, stepHz) {
      const hz = typeof stepHz === "number" && stepHz >= 15 ? stepHz : 60;
      const dt = 1 / hz;
      const total = Math.max(0, Math.round(Math.max(0, targetSec || 0) * hz));
      loadScenario(scenarioSpec);
      const sfxLog = [];
      for (let i = 0; i < total; i += 1) {
        const t = i * dt;
        const inp = typeof scriptFn === "function" ? scriptFn(t, g) : null;
        const evs = stepScripted(dt, inp);
        for (let k = 0; k < evs.length; k += 1) {
          sfxLog.push({ t: t, sfx: evs[k].sfx });
        }
      }
      return { t: g.time, sfxLog: sfxLog, state: g };
    }
    ctx.startDemo = startDemo; ctx.stopDemo = stopDemo; ctx.demoAvoidObstacles = demoAvoidObstacles; ctx.demoClimbToTarget = demoClimbToTarget; ctx.stepDemoAi = stepDemoAi; ctx.loadScenario = loadScenario; ctx.stepScripted = stepScripted; ctx.seekToTime = seekToTime;
  };
});
