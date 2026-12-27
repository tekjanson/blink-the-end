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
      g.demoLastRoomKey = `${g.floorNum}:${g.roomX}:${g.roomY}:${g.roomsCleared}:${g.doorsTraversed}`;
      g.demoTicks = 0;
      g.titleIdleT = 0;
      g.phaseLockMs = 600;
    }

    function stopDemo() {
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

    function demoAvoidObstacles(rm, tx, ty, allowJump) {
      for (const pl of rm.pillars) {
        const pcx = pl.x + pl.w * 0.5, pcy = pl.y + pl.h * 0.5;
        const dd = Math.hypot(g.px - pcx, g.py - pcy);
        if (dd < Math.max(pl.w, pl.h) * 0.62 + 34 && dd > 1) {
          g.moveX += ((g.px - pcx) / dd) * 1.4;
          g.moveY += ((g.py - pcy) / dd) * 1.4;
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
        g.moveX = 0; g.moveY = 0; g.blinkHeld = false; g.jumpHeld = false;
        if (g.demoMenuState === 0) {
          g.demoMenuState = 1; g.demoMenuT = 1.35; g.demoMenuSteps = 0;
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
            g.demoMenuT = 1.35;
          } else {
            if (g.phase === "shop") g.menuSel = g.demoMenuTarget;
            else if (g.phase === "upgrade") g.techSel = g.demoMenuTarget;
            else g.forgeSel = g.demoMenuTarget;
            g.demoMenuState = 2; g.demoMenuT = 0.85;
          }
        } else if (g.demoMenuState === 2) {
          if (g.phase === "shop" && g.demoMenuTarget < g.shop.length) ctx.buyShopSlot(g.demoMenuTarget);
          else if (g.phase === "upgrade" && ctx.canUnlockTech(g.demoMenuTarget)) ctx.unlockTech(g.demoMenuTarget);
          else if (g.phase === "forge" && g.gold >= 30) ctx.forgeUpgradeEquipped(g.demoMenuTarget);
          g.demoMenuState = 3; g.demoMenuT = 1.1;
        } else {
          g.demoMenuState = 0; g.demoMenuT = 0;
          ctx.setPhase("playing");
        }
        return;
      }
      if (g.phase !== "playing") { ctx.setPhase("playing"); return; }

      g.demoElapsed += rawDt;
      if (g.demoElapsed >= 180.0) { startDemo(g.demoRunIdx + 1); return; }

      // Open real Tech Tree modal to let viewer read choices instead of instant silent spending
      if (g.skillPts > 0 && (g.demoTicks % 90) === 30) {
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
      const rk = `${g.floorNum}:${g.roomX}:${g.roomY}:${g.roomsCleared}:${g.doorsTraversed}`;
      if (rk !== g.demoLastRoomKey) {
        g.demoLastRoomKey = rk; g.demoStuckT = 0;
        if ((rm.type === ROOM_COMBAT || rm.type === ROOM_BOSS) && !rm.cleared) g.demoReadT = 1.1;
      } else if (rm.cleared) {
        g.demoStuckT += rawDt;
        if (g.demoStuckT >= 22.0) { startDemo(g.demoRunIdx + 1); return; }
      }

      g.demoStrafeT -= rawDt;
      if (g.demoStrafeT <= 0) { g.demoStrafeDir = -g.demoStrafeDir; g.demoStrafeT = 1.8 + rand() * 1.4; }
      if (g.demoReadT > 0) g.demoReadT = Math.max(0, g.demoReadT - rawDt);

      g.jumpHeld = g.gliding && g.pz > 16;
      g.blinkHeld = false;
      if (g.qte.active) {
        if (g.qte.btn === 2 || (g.demoRunIdx % 2 === 0)) ctx.executeBlink(true);
        else ctx.executeQteCounter();
      }
      for (const sw of g.shocks) {
        if (sw.jumpedOver) continue;
        const d = Math.hypot(g.px - sw.x, g.py - sw.y);
        if (d > sw.r - 12 && d < sw.r + 95 && g.pz <= 2) { g.jumpReq = true; g.jumpHeld = true; break; }
      }

      // Readable Shop & Forge visits
      if (rm.type === ROOM_SHOP && !rm.rewardTaken && g.gold >= 32) {
        rm.rewardTaken = true; g.demoMenuState = 0; ctx.openShop(); return;
      }
      if (rm.type === ROOM_FORGE && !rm.rewardTaken && g.gold >= 30) {
        rm.rewardTaken = true; g.demoMenuState = 0; ctx.setPhase("forge"); return;
      }

      if (rm.type === ROOM_TREASURE && !rm.rewardTaken) {
        const dx = ROOM_W * 0.5 - g.px, dy = ROOM_H * 0.5 - g.py, dl = Math.hypot(dx, dy);
        g.moveX = dl > 4 ? dx / dl : 0; g.moveY = dl > 4 ? dy / dl : 0;
        demoAvoidObstacles(rm, ROOM_W * 0.5, ROOM_H * 0.5, false);
        if (dl < 95) ctx.interactRoom();
      } else if (rm.type === ROOM_BOSS && rm.cleared && rm.bossDrop && rm.bossDrop.active && !rm.bossDrop.claimed) {
        const dx = rm.bossDrop.x - g.px, dy = rm.bossDrop.y - g.py, dl = Math.hypot(dx, dy);
        g.moveX = dl > 4 ? dx / dl : 0; g.moveY = dl > 4 ? dy / dl : 0;
        demoAvoidObstacles(rm, rm.bossDrop.x, rm.bossDrop.y, false);
        if (dl < 95) ctx.interactRoom();
      } else if (rm.type === ROOM_BOSS && rm.cleared && rm.portal && rm.portal.active && g.floorNum < MAX_FLOORS) {
        const dx = rm.portal.x - g.px, dy = rm.portal.y - g.py, dl = Math.hypot(dx, dy);
        g.moveX = dl > 4 ? dx / dl : 0; g.moveY = dl > 4 ? dy / dl : 0;
        demoAvoidObstacles(rm, rm.portal.x, rm.portal.y, false);
        if (dl < 100) ctx.interactRoom();
      } else if (!rm.cleared) {
        let tgt = null, bd = 9999;
        for (const e of g.enemies) {
          if (e.spawnT > 0) continue;
          if (rm.objType === OBJ_VIP && e.isVip) { tgt = e; bd = Math.hypot(e.x - g.px, e.y - g.py); break; }
          const d = Math.hypot(e.x - g.px, e.y - g.py);
          if (d < bd) { bd = d; tgt = e; }
        }
        // Tangential human circle-strafing around target or objective
        let ax = 0, ay = 0;
        if (rm.objType === OBJ_KOTH && Math.hypot(g.px - rm.kothX, g.py - rm.kothY) > rm.kothR * 0.72) {
          const dx = rm.kothX - g.px, dy = rm.kothY - g.py, dl = Math.max(1, Math.hypot(dx, dy));
          ax = dx / dl; ay = dy / dl;
        } else if (rm.objType === OBJ_BEACONS) {
          let bidx = -1, bbd = 9999;
          for (let bi = 0; bi < rm.beacons.length; bi += 1) if (!rm.beacons[bi].active) {
            const dd = Math.hypot(rm.beacons[bi].x - g.px, rm.beacons[bi].y - g.py);
            if (dd < bbd) { bbd = dd; bidx = bi; }
          }
          if (bidx >= 0) {
            const bx = rm.beacons[bidx].x, by = rm.beacons[bidx].y;
            const dx = bx - g.px, dy = by - g.py, dl = Math.max(1, Math.hypot(dx, dy));
            ax = dx / dl; ay = dy / dl;
          }
        } else if (tgt) {
          const dx = tgt.x - g.px, dy = tgt.y - g.py, dl = Math.max(1, Math.hypot(dx, dy));
          const radX = dx / dl, radY = dy / dl;
          const tanX = -radY * g.demoStrafeDir, tanY = radX * g.demoStrafeDir;
          const pull = dl > 290 ? 0.85 : (dl < 165 ? -0.55 : 0.12);
          ax = radX * pull + tanX * 0.88;
          ay = radY * pull + tanY * 0.88;
        }
        // Smooth bullet-dodging repulsion from nearby enemy projectiles
        for (const ep of g.eprojs) {
          const pdx = g.px - ep.x, pdy = g.py - ep.y, pd = Math.hypot(pdx, pdy);
          if (pd < 160 && pd > 1) {
            const w = (160 - pd) / 160;
            ax += (pdx / pd) * 1.55 * w;
            ay += (pdy / pd) * 1.55 * w;
          }
        }
        const al = Math.hypot(ax, ay);
        g.moveX = al > 0.01 ? ax / al : 0; g.moveY = al > 0.01 ? ay / al : 0;
        if (tgt) demoAvoidObstacles(rm, tgt.x, tgt.y, g.demoReadT <= 0 && (g.demoTicks % 110) < 4);

        // Room-entry read beat: smoothly strafe while viewer reads Duel Draw & Fusion
        if (g.demoReadT <= 0 && tgt) {
          const dx = tgt.x - g.px, dy = tgt.y - g.py, dl = Math.hypot(dx, dy);
          if (g.demoAimT > 0) {
            g.blinkHeld = true;
            g.pAngle = Math.atan2(dy, dx);
            g.aimActive = true; g.aimX = dx; g.aimY = dy;
            g.demoAimT -= rawDt;
            if (g.demoAimT <= 0 && g.blinkCharges > 0) { g.blinkHeld = false; ctx.executeBlink(false); }
          } else if (g.blinkCharges > 0 && dl <= ctx.getBlinkRange() + (tgt.isFlying ? 72 : 28) && (tgt.dashOnly || tgt.exposedT > 0 || g.blinkCharges >= g.blinkMaxCharges || tgt.hp < 140)) {
            if (g.pz <= 2 && (tgt.isFlying || g.demoRunIdx % 4 === 1) && (g.demoTicks % 70) < 2) { g.jumpReq = true; g.jumpHeld = true; }
            g.pAngle = Math.atan2(dy, dx);
            g.demoAimT = tgt.isFlying ? 0.22 : 0.38;
            g.blinkHeld = true;
          } else if (!tgt.dashOnly && dl < 120 && g.slashCd <= 0) {
            g.slashReq = true;
          }
        }
      } else {
        let dir = ctx.navBfsDir(g.hp < g.maxHp * 0.35);
        if (dir < 0) dir = ctx.navBfsDir(true);
        if (dir >= 0) {
          let tx = dir === 1 ? ROOM_W - 18 : (dir === 3 ? 18 : ROOM_W * 0.5);
          let ty = dir === 2 ? ROOM_H - 18 : (dir === 0 ? 18 : ROOM_H * 0.5);
          if (dir === 4 && rm.stairUp) { tx = rm.stairUp.x; ty = rm.stairUp.y; }
          else if (dir === 5 && rm.stairDown) { tx = rm.stairDown.x; ty = rm.stairDown.y; }
          const dx = tx - g.px, dy = ty - g.py, dl = Math.hypot(dx, dy);
          g.moveX = dl > 4 ? dx / dl : 0; g.moveY = dl > 4 ? dy / dl : 0;
          demoAvoidObstacles(rm, tx, ty, false);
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
    ctx.startDemo = startDemo; ctx.stopDemo = stopDemo; ctx.demoAvoidObstacles = demoAvoidObstacles; ctx.stepDemoAi = stepDemoAi; ctx.loadScenario = loadScenario; ctx.stepScripted = stepScripted; ctx.seekToTime = seekToTime;
  };
});
