(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.stepWorld = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  return function attach_stepWorld(ctx) {
    const { g, content, opts, director, paperMathMod, paperDirMod, PI, clamp, makeRng, compactInPlace, onSfx, onLoreUnlock, onCutsceneSeen, onProgressionChange } = ctx;
    const { ROOM_W, ROOM_H, WALL_T, CRATE_GOLD, CRATE_TNT, PROTO_SNARES, PROTO_AEGIS, PROTO_SEISMIC, ROOM_COMBAT, ROOM_SHRINE, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_SURVIVE, CARD_MONSTER, CARDS, EVO_COLORS, DANGER_DMG } = content;
    const { randf, vfxRand } = ctx;
    function stepWorld(rawDt, dt, rm, frame) {
      const gz = frame.gz;
      const found = frame.found;
      const tx = frame.tx;
      const ty = frame.ty;
      // Passive hero-body auto-fire removed: auto-fire turrets come exclusively from Deck Monster Drones & M-09 Tether!

      // Autonomous Monster Companion (drawn from Player Deck each combat/shrine/boss room!)
      const activeMonster = g.roomHand.find((cid) => CARDS[cid] && CARDS[cid].type === CARD_MONSTER);
      if (activeMonster !== undefined && found && !g.blinkAiming && !rm.cleared) {
        g.summonCd -= dt;
        const mFloorScale = 1 + (g.floorNum - 1) * 0.16;
        if (g.summonCd <= 0) {
          g.summonCd = activeMonster === 3 ? 1.7 : (activeMonster === 2 ? 1.45 : 1.35);
          const mxp = g.px + Math.cos(g.time * 1.9 + 2.4) * 68, myp = g.py + Math.sin(g.time * 1.9 + 2.4) * 50;
          const sa = Math.atan2(ty - myp, tx - mxp);
          const sCol = activeMonster === 1 ? "#67e8f9" : (activeMonster === 2 ? "#38bdf8" : (activeMonster === 5 ? "#facc15" : "#a855f7"));
          const sBase = activeMonster === 0 ? 12 : (activeMonster === 2 ? 11 : 9);
          const sDmg = Math.round(sBase * mFloorScale * (ctx.hasFusion(activeMonster) ? 1.35 : 1.0));
          if (g.projs.length < 140) g.projs.push({ x: mxp, y: myp, vx: Math.cos(sa) * 740, vy: Math.sin(sa) * 740, r: 7, life: 0.95, dmg: sDmg, pierce: activeMonster === 2 ? 1 + (ctx.hasFusion(2) ? 1 : 0) : 0, hitUid: 0, gunId: activeMonster === 1 ? 0 : (activeMonster === 2 ? 2 : 0), isSummon: true, applyStatic: activeMonster === 2, applyBurn: activeMonster === 5, color: sCol });
        }
        if (activeMonster === 5) {
          g.phoenixNovaCd -= dt;
          if (g.phoenixNovaCd <= 0) {
            g.phoenixNovaCd = 2.4;
            const pNovaDmg = Math.round(14 * mFloorScale * (ctx.hasFusion(5) ? 1.45 : 1.0));
            ctx.spawnRing(g.px, g.py, 175, "#facc15", 0.36);
            for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 175 + e.radius) {
              e.exposedT = 4.0; g.summonHits += 1;
              ctx.applyBurnStack(e, ctx.hasFusion(5) ? 2 : 1);
              ctx.damageEnemy(e, pNovaDmg, 180, Math.atan2(e.y - g.py, e.x - g.px), "PHOENIX!", false, g.px, g.py, false);
            }
          }
        }
      }

      // Tactician T3: Sentinel Turret Drone orbits hero and feeds STATIC stacks for Tesla Chain
      if (g.techs[10] && found && !g.blinkAiming) {
        g.turretCd -= dt;
        if (g.turretCd <= 0) {
          g.turretCd = 0.95;
          const drx = g.px + Math.cos(g.time * 2.2) * 58, dry = g.py + Math.sin(g.time * 2.2) * 44;
          const ta = Math.atan2(ty - dry, tx - drx);
          const tDmg = Math.round(10 * (1 + (g.floorNum - 1) * 0.16) * ctx.getBranchMasteryMult(2));
          if (g.projs.length < 140) g.projs.push({ x: drx, y: dry, vx: Math.cos(ta) * 760, vy: Math.sin(ta) * 760, r: 6, life: 0.95, dmg: tDmg, pierce: 0, hitUid: 0, gunId: 2, applyStatic: true, color: "#34d399" });
        }
      }

      for (let ci = g.crates.length - 1; ci >= 0; ci -= 1) {
        const c = g.crates[ci];
        if (!c) continue;
        c.hitFlash = Math.max(0, c.hitFlash - rawDt);
        if (c.armGraceT > 0) c.armGraceT = Math.max(0, c.armGraceT - rawDt);
        if (c.fuseT > 0) { c.fuseT -= dt; if (c.fuseT <= 0) { ctx.detonateTnt(c); continue; } }
        if (Math.hypot(g.px - c.x, g.py - c.y) < 44 && g.pz <= 16 && c.kind === CRATE_GOLD) ctx.hitCrate(c);
      }
      for (let pi = g.projs.length - 1; pi >= 0; pi -= 1) {
        const p = g.projs[pi];
        if (!p) continue;
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.life <= 0 || p.x < WALL_T || p.x > ROOM_W - WALL_T || p.y < WALL_T || p.y > ROOM_H - WALL_T || ctx.pointInPillar(rm, p.x, p.y, 2)) {
          g.projs.splice(pi, 1);
          continue;
        }
        let rem = false;
        for (let ci = g.crates.length - 1; ci >= 0; ci -= 1) {
          const c = g.crates[ci];
          if (c && Math.hypot(p.x - c.x, p.y - c.y) < c.r + p.r) { ctx.hitCrate(c); rem = true; break; }
        }
        if (rem) { g.projs.splice(pi, 1); continue; }
        for (let ci = 0; ci < g.cores.length; ci += 1) {
          const c = g.cores[ci];
          if (Math.hypot(p.x - c.x, p.y - c.y) < 30) { c.hp -= p.dmg; c.hitFlash = 0.08; rem = true; if (c.hp <= 0) ctx.spawnRing(c.x, c.y, 90, EVO_COLORS[0], 0.3); break; }
        }
        if (g.cores.length > 0) compactInPlace(g.cores, (c) => c.hp > 0);
        if (rem) { g.projs.splice(pi, 1); continue; }
        for (let ei = g.enemies.length - 1; ei >= 0; ei -= 1) {
          const e = g.enemies[ei];
          if (!e || e.hp <= 0 || e.spawnT > 0 || e.uid === p.hitUid) continue;
          if (Math.hypot(p.x - e.x, p.y - e.y) < e.radius + p.r) {
            p.hitUid = e.uid;
            if (e.dashOnly) {
              ctx.damageEnemy(e, 0, 0, Math.atan2(p.vy, p.vx), null, false, p.x, p.y, false);
              if (p.pierce > 0) p.pierce -= 1; else { rem = true; break; }
              continue;
            }
            // Distinct sidearm tactical roles: Frost chills, Scatter blasts back, Arc applies STATIC, Rail pierces
            e.exposedT = 4.0;
            if (p.isSummon) g.summonHits += 1;
            else if (g.heroIdx === 2 && ctx.hasHeroTrait()) {
              g.sidearmHitCount = (g.sidearmHitCount || 0) + 1;
              if (g.sidearmHitCount % 3 === 0) e.exposedT = Math.max(e.exposedT, 4.2);
            }
            let kb = 70;
            if (p.gunId === 0 || ctx.hasRoomCard(7)) e.slowT = 2.4;
            else if (p.gunId === 1) kb = 340;
            else if (p.gunId === 2 && e.hasShield) e.shieldBrokenT = 3.0;
            if (p.applyStatic || p.gunId === 2 || ctx.hasFusion(2)) {
              ctx.applyStaticStack(e, ctx.hasFusion(2) ? 2 : 1, true);
            }
            if (p.applyBurn) ctx.applyBurnStack(e, 1);
            const pDmg = p.dmg * (e.slowT > 0 && ctx.hasFusion(1) ? 1.35 : 1.0);
            ctx.damageEnemy(e, pDmg, kb, Math.atan2(p.vy, p.vx), null, false, p.x - p.vx * 0.05, p.y - p.vy * 0.05, false);
            if (g.phase !== "playing") return;
            if (p.pierce > 0) p.pierce -= 1; else { rem = true; break; }
          }
        }
        if (rem) { g.projs.splice(pi, 1); }
      }
      for (let ei = g.eprojs.length - 1; ei >= 0; ei -= 1) {
        const ep = g.eprojs[ei];
        if (!ep) continue;
        ep.life -= dt; ep.x += ep.vx * dt; ep.y += ep.vy * dt;
        if (ep.life <= 0 || ep.x < WALL_T || ep.x > ROOM_W - WALL_T || ep.y < WALL_T || ep.y > ROOM_H - WALL_T || ctx.pointInPillar(rm, ep.x, ep.y, 2)) {
          g.eprojs.splice(ei, 1);
          continue;
        }
        if (Math.hypot(ep.x - g.px, ep.y - g.py) < 22 && g.pz < 36) {
          g.eprojs.splice(ei, 1);
          ctx.hurtPlayer(ep.dmg);
          if (g.phase !== "playing") return;
        }
      }
      for (let si = g.shocks.length - 1; si >= 0; si -= 1) {
        const sw = g.shocks[si];
        if (!sw) continue;
        sw.r += sw.speed * dt;
        if (sw.r >= sw.maxR) {
          g.shocks.splice(si, 1);
          continue;
        }
        if (Math.abs(Math.hypot(g.px - sw.x, g.py - sw.y) - sw.r) < sw.thickness) {
          if (g.pz >= 18) { if (!sw.jumpedOver) { sw.jumpedOver = true; g.shockwavesJumped += 1; ctx.gainBlinkXp(1); ctx.spawnText(g.px, g.py - g.pz - 46, "JUMP DODGE!", EVO_COLORS[0]); onSfx("xp"); } }
          else if (!sw.hitPlayer) {
            sw.hitPlayer = true;
            ctx.hurtPlayer(sw.dmg);
            if (g.phase !== "playing") return;
          }
        }
      }

      const PC = (ctx.BAL && ctx.BAL.pacing) || {};
      for (const e of g.enemies.slice()) {
        if (!e || e.hp <= 0) continue;
        if (e.spawnT > 0) { e.spawnT = Math.max(0, e.spawnT - dt); continue; }
        e.hitFlash = Math.max(0, e.hitFlash - rawDt);
        const prevStunT = e.stunT || 0;
        e.stunT = Math.max(0, prevStunT - dt);
        if (e.kind >= 7) {
          if (e.bossPoiseT > 0) e.bossPoiseT = Math.max(0, e.bossPoiseT - dt);
          if (e.poiseTxtCd > 0) e.poiseTxtCd = Math.max(0, e.poiseTxtCd - dt);
          if (prevStunT > 0 && e.stunT <= 0) e.bossPoiseT = Math.max(e.bossPoiseT || 0, 2.2);
          if (e.bossStunDecayT > 0) {
            e.bossStunDecayT = Math.max(0, e.bossStunDecayT - dt);
            if (e.bossStunDecayT <= 0) e.bossStunCount = 0;
          }
        }
        e.shieldBrokenT = Math.max(0, e.shieldBrokenT - dt);
        e.exposedT = Math.max(0, e.exposedT - dt);
        e.slowT = Math.max(0, e.slowT - dt);
        if (e.burnT > 0 && e.burnStacks > 0) {
          e.burnT = Math.max(0, e.burnT - dt);
          const burnDmg = 4 * e.burnStacks * dt;
          if (e.burnT <= 0) e.burnStacks = 0;
          if (e.hp - burnDmg <= 0) {
            e.hp = Math.max(0.01, e.hp);
            ctx.damageEnemy(e, e.hp + 1, 0, 0, "BURN!", false, e.x, e.y, false, false);
            continue;
          }
          e.hp -= burnDmg;
        }
        const dx = g.px - e.x, dy = g.py - e.y, d = Math.max(1, Math.hypot(dx, dy));
        const enx = dx / d, eny = dy / d;
        if (e.stunT <= 0) {
          let diff = Math.atan2(dy, dx) - e.facingAng;
          while (diff > PI) diff -= 2 * PI;
          while (diff < -PI) diff += 2 * PI;
          const turn = (e.kind >= 7 ? 1.55 : 1.9) * dt;
          e.facingAng += clamp(diff, -turn, turn);
        }

        if (e.stunT > 0) { e.vx *= 0.85; e.vy *= 0.85; }
        else if (e.kind === 10) {
          g.strategistProtoT -= dt;
          if (g.strategistProtoT <= 0) {
            g.strategistProtoT = e.bossPhase === 3 ? 5.2 : 7.5;
            let nextP = g.habitBlinks >= g.habitRanged && g.habitBlinks > 2 ? PROTO_SNARES : (g.habitGrounded > 90 ? PROTO_SEISMIC : PROTO_AEGIS);
            if (nextP === g.strategistProto) nextP = (nextP % 3) + 1;
            g.strategistProto = nextP; g.habitBlinks = 0; g.habitRanged = 0; g.habitGrounded = 0;
            e.hasShield = nextP === PROTO_AEGIS;
            ctx.setBanner(nextP === PROTO_SNARES ? "PROTOCOL: ANTI-BLINK SNARES!" : (nextP === PROTO_AEGIS ? "PROTOCOL: AEGIS MATRIX!" : "PROTOCOL: SEISMIC OVERRIDE!"), 2.4);
            onSfx("bossPhase");
          }
          e.spin += dt * (e.bossPhase === 3 ? 2.8 : 1.5);
          e.vx = (enx * (d > 280 ? 1 : (d < 170 ? -0.6 : 0)) - eny * 0.55) * e.speed;
          e.vy = (eny * (d > 280 ? 1 : (d < 170 ? -0.6 : 0)) + enx * 0.55) * e.speed;
          for (const c of g.cores) { c.hitFlash = Math.max(0, c.hitFlash - rawDt); const ca = e.spin * 0.7 + c.angOff; c.x = e.x + Math.cos(ca) * 124; c.y = e.y + Math.sin(ca) * 124; }
          e.attackT -= dt; e.shockT -= dt; e.tntDropT -= dt;
          if (e.attackT <= 0) {
            const cnt = g.strategistProto === PROTO_SNARES || e.bossPhase === 3 ? 14 : 10;
            for (let k = 0; k < cnt; k += 1) { const a = e.spin + k * ((2 * PI) / cnt); if (g.eprojs.length < 140) g.eprojs.push({ x: e.x, y: e.y, vx: Math.cos(a) * 255, vy: Math.sin(a) * 255, r: 9, life: 4, dmg: Math.floor(15 * DANGER_DMG[g.danger]), color: "#ec4899" }); }
            e.attackT = e.bossPhase === 3 ? 1.45 : 2.00;
          }
          if (e.shockT <= 0) { ctx.spawnShockwave(e.x, e.y, g.strategistProto === PROTO_SEISMIC ? 620 : 500, e.bossPhase === 3 ? 250 : 200, Math.floor(16 * DANGER_DMG[g.danger]), "#facc15"); ctx.tryTriggerQte(e, 1); e.shockT = g.strategistProto === PROTO_SEISMIC ? 2.9 : 4.0; }
          if (e.tntDropT <= 0) { ctx.spawnCrate(e.x + randf(-180, 180), e.y + randf(-150, 150), CRATE_TNT, true); e.tntDropT = 6.5; }
        } else if (e.kind >= 7 && e.kind <= 9) {
          // Row 11: Floor 2 Boss (e.kind === 8, Gust Interceptor) executes active Blink duels!
          if (e.kind === 8) {
            if (e.bossBlinkCd == null) e.bossBlinkCd = 1.4;
            if (e.bossBlinkWindup > 0) {
              e.bossBlinkWindup -= dt;
              e.vx = 0; e.vy = 0;
              if (e.bossBlinkWindup <= 0) {
                const startX = e.x, startY = e.y;
                const destX = clamp(e.bossBlinkTx != null ? e.bossBlinkTx : g.px, 110, ROOM_W - 110);
                const destY = clamp(e.bossBlinkTy != null ? e.bossBlinkTy : g.py, 110, ROOM_H - 110);
                for (let gi = 0; gi < 3; gi += 1) {
                  const u = gi / 3;
                  ctx.spawnGhost(startX + (destX - startX) * u, startY + (destY - startY) * u, 0, "#a855f7");
                }
                e.x = destX; e.y = destY;
                e.exposedT = Math.max(e.exposedT || 0, 1.35);
                ctx.spawnRing(e.x, e.y, 92, "#a855f7", 0.34);
                onSfx("dash");
                ctx.tryTriggerQte(e, 0);
                e.bossBlinkCd = e.hp < e.maxHp * 0.5 ? 1.65 : 2.25;
                e.attackT = Math.min(e.attackT, 0.72);
              }
            } else {
              e.bossBlinkCd -= dt;
              e.vx = enx * e.speed; e.vy = eny * e.speed; e.attackT -= dt; e.shockT -= dt;
              if (e.bossBlinkCd <= 0 && d > 85) {
                const flankAng = Math.atan2(g.py - e.y, g.px - e.x) + (randf(-1, 1) > 0 ? 0.45 : -0.45);
                e.bossBlinkTx = clamp(g.px + Math.cos(flankAng) * 115, 110, ROOM_W - 110);
                e.bossBlinkTy = clamp(g.py + Math.sin(flankAng) * 95, 110, ROOM_H - 110);
                e.bossBlinkWindup = 0.38;
                ctx.spawnRing(e.x, e.y, e.radius * 2.2, "#c084fc", 0.40);
                onSfx("bossAlert");
              } else if (e.attackT <= 0) {
                for (let k = 0; k < 8; k += 1) { const a = g.time + k * ((2 * PI) / 8); if (g.eprojs.length < 140) g.eprojs.push({ x: e.x, y: e.y, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, r: 8, life: 3.4, dmg: Math.floor(13 * DANGER_DMG[g.danger]), color: "#f97316" }); }
                e.attackT = 2.1;
              }
              if (e.shockT <= 0) { ctx.spawnShockwave(e.x, e.y, 380, 190, Math.floor(14 * DANGER_DMG[g.danger]), "#f87171"); ctx.tryTriggerQte(e, 1); e.shockT = 3.55; }
            }
          } else {
            e.vx = enx * e.speed; e.vy = eny * e.speed; e.attackT -= dt; e.shockT -= dt;
            if (e.attackT <= 0) {
              for (let k = 0; k < 8; k += 1) { const a = g.time + k * ((2 * PI) / 8); if (g.eprojs.length < 140) g.eprojs.push({ x: e.x, y: e.y, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, r: 8, life: 3.4, dmg: Math.floor(13 * DANGER_DMG[g.danger]), color: "#f97316" }); }
              e.attackT = 2.35;
            }
            if (e.shockT <= 0) { ctx.spawnShockwave(e.x, e.y, 380, 190, Math.floor(14 * DANGER_DMG[g.danger]), "#f87171"); ctx.tryTriggerQte(e, 1); e.shockT = 3.55; }
          }
        } else if (e.kind === 1) {
          e.vx = enx * e.speed; e.vy = eny * e.speed; e.shockT -= dt;
          if (e.shockT <= 0 && d < 360) { ctx.spawnShockwave(e.x, e.y, 310, 195, Math.floor((PC.bruteShockDmg || 14) * DANGER_DMG[g.danger]), "#f97316"); e.shockT = PC.bruteShockCd || 2.95; }
        } else if (e.kind === 2) {
          if (e.chargeT > 0) { e.chargeT -= dt; e.vx = e.cdx * 410; e.vy = e.cdy * 410; }
          else if (e.windupT > 0) { e.windupT -= dt; e.vx = 0; e.vy = 0; if (e.windupT <= 0) e.chargeT = 0.45; }
          else { e.vx = enx * e.speed; e.vy = eny * e.speed; e.attackT -= dt; if (e.attackT <= 0 && d < 440) { e.cdx = enx; e.cdy = eny; e.windupT = PC.chargerWindup || 0.62; e.attackT = PC.chargerCd || 2.45; ctx.spawnRing(e.x, e.y, e.radius * 2.4, "#f97316", 0.52); if (d < 290) ctx.tryTriggerQte(e, 0); } }
        } else if (e.kind === 3) {
          if (e.windupT > 0) {
            e.windupT -= dt; e.vx = 0; e.vy = 0;
            if (e.windupT <= 0) {
              const fan = g.floorNum >= 6 ? 5 : 3;
              const baseA = Math.atan2(e.cdy, e.cdx);
              for (let fi = 0; fi < fan; fi += 1) {
                const off = (fi - (fan - 1) * 0.5) * 0.22;
                const a = baseA + off;
                if (g.eprojs.length < 220) g.eprojs.push({ x: e.x, y: e.y, vx: Math.cos(a) * 410, vy: Math.sin(a) * 410, r: 8, life: 2.8, dmg: Math.floor((PC.sniperBoltDmg || 14) * DANGER_DMG[g.danger]), color: "#ec4899" });
              }
            }
          } else {
            const m = d < 260 ? -0.6 : (d > 420 ? 0.7 : 0); e.vx = enx * e.speed * m; e.vy = eny * e.speed * m; e.attackT -= dt;
            if (e.attackT <= 0 && d < 620) { e.cdx = enx; e.cdy = eny; e.windupT = PC.sniperWindup || 0.68; e.attackT = PC.sniperCd || 2.45; ctx.spawnRing(e.x, e.y, e.radius * 2.1, "#ec4899", 0.45); if (g.blinkCharges > 0 || g.qte.active) ctx.tryTriggerQte(e, 2); }
          }
        } else if (e.isFlying) {
          e.deflectTxtCd = Math.max(0, (e.deflectTxtCd || 0) - rawDt);
          const fState = e.flyState || "hover";
          if (fState === "hover") {
            const targetZ = (e.cruiseZ || 124) + Math.sin(g.time * 4.2 + e.uid) * 12;
            e.z += (targetZ - (e.z || 0)) * Math.min(1, dt * 4.8);
            const pull = d > 420 ? 0.9 : (d < 220 ? -0.6 : 0.12);
            e.vx = (enx * pull - eny * 0.85 * (e.orbitDir || 1)) * e.speed;
            e.vy = (eny * pull + enx * 0.85 * (e.orbitDir || 1)) * e.speed;
            e.attackT -= dt;
            const campLimit = e.kind === 5 ? 1.20 : 1.65;
            if (g.pz < 28 && (g.groundCampT || 0) >= campLimit && e.attackT <= 0.35) {
              e.flyState = "dive_windup";
              e.flyT = e.kind === 5 ? 0.62 : 0.68;
              e.diveTx = g.px;
              e.diveTy = g.py;
              e.diveTz = 0;
              e.attackT = e.kind === 5 ? 2.5 : 2.9;
              g.diveBombsTriggered = (g.diveBombsTriggered || 0) + 1;
              ctx.spawnRing(e.diveTx, e.diveTy, 84, "#ef4444", 0.65, 0);
              ctx.spawnText(e.x, e.y, "DIVE LOCK!", "#fb7185", (e.z || 0) + 32);
              onSfx("bossAlert");
            } else if (e.attackT <= 0 && d < 560) {
              e.flyState = "dash_windup";
              e.flyT = 0.56;
              e.cdx = enx;
              e.cdy = eny;
              e.diveTx = g.px;
              e.diveTy = g.py;
              e.diveTz = g.pz;
              e.attackT = e.kind === 4 ? 2.3 : 2.7;
              ctx.spawnRing(e.x, e.y, e.radius * 2.6, "#38bdf8", 0.48, e.z || 0);
            }
          } else if (fState === "dash_windup") {
            e.vx = -enx * 45;
            e.vy = -eny * 45;
            e.cdx = enx; e.cdy = eny;
            e.diveTx = g.px; e.diveTy = g.py; e.diveTz = g.pz;
            e.flyT -= dt;
            if (e.flyT <= 0) {
              e.flyState = "dashing";
              e.flyT = 0.44;
              e.cdx = enx; e.cdy = eny;
              e.diveTz = Math.max(24, g.pz);
              onSfx("dash");
            }
          } else if (fState === "dashing") {
            e.vx = e.cdx * 560;
            e.vy = e.cdy * 560;
            const tzDash = Math.max(24, e.diveTz || 60);
            e.z += (tzDash - (e.z || 0)) * Math.min(1, dt * 8.0);
            if (Math.hypot(e.x - g.px, e.y - g.py) < e.radius + 22 && Math.abs(g.pz - (e.z || 0)) < 58) {
              ctx.hurtPlayer(e.dmg);
              if (g.phase !== "playing") return;
            }
            e.flyT -= dt;
            if (e.flyT <= 0) {
              e.flyState = "recover";
              e.flyT = 0.55;
            }
          } else if (fState === "dive_windup") {
            e.vx *= 0.85;
            e.vy *= 0.85;
            e.z = (e.z || 0) + 75 * dt;
            if (g.pz < 28) {
              e.diveTx += (g.px - e.diveTx) * Math.min(1, dt * 2.2);
              e.diveTy += (g.py - e.diveTy) * Math.min(1, dt * 2.2);
            }
            e.flyT -= dt;
            if (e.flyT <= 0) {
              e.flyState = "diving";
              e.flyT = 0.48;
              onSfx("dash");
            }
          } else if (fState === "diving") {
            const ddx = e.diveTx - e.x, ddy = e.diveTy - e.y, ddl = Math.hypot(ddx, ddy);
            if (ddl > 8) { e.vx = (ddx / ddl) * 680; e.vy = (ddy / ddl) * 680; }
            else { e.vx = 0; e.vy = 0; }
            e.z = Math.max(0, (e.z || 0) - 520 * dt);
            if ((e.z || 0) < 46 && Math.hypot(e.x - g.px, e.y - g.py) < e.radius + 36 && g.pz < 42) {
              ctx.hurtPlayer(Math.round(e.dmg * 1.15));
              if (g.phase !== "playing") return;
            }
            e.flyT -= dt;
            if ((e.z || 0) <= 4 || e.flyT <= 0) {
              e.z = 0;
              ctx.spawnShockwave(e.x, e.y, e.kind === 5 ? 330 : 260, 225, e.dmg, "#ef4444");
              g.shake = Math.max(g.shake, 7);
              ctx.spawnRing(e.x, e.y, 120, "#f97316", 0.36, 0);
              onSfx("wallSlam");
              e.flyState = "recover";
              e.flyT = 0.80;
              e.exposedT = Math.max(e.exposedT, 2.2);
            }
          } else {
            e.vx *= 0.88;
            e.vy *= 0.88;
            const recZ = (e.cruiseZ || 124) * 0.85;
            e.z += (recZ - (e.z || 0)) * Math.min(1, dt * 3.8);
            e.flyT -= dt;
            if (e.flyT <= 0) e.flyState = "hover";
          }
        } else if (e.kind === 8) {
          e.vx = enx * e.speed * 0.85 - eny * e.speed * 0.65; e.vy = eny * e.speed * 0.85 + enx * e.speed * 0.65;
          e.spin += dt * 1.4; e.attackT -= dt;
          if (e.attackT <= 0 && d < 580) {
            for (let k = 0; k < 4; k += 1) {
              const a = e.spin + k * (PI * 0.5);
              if (g.eprojs.length < 220) g.eprojs.push({ x: e.x, y: e.y, vx: Math.cos(a) * 265, vy: Math.sin(a) * 265, r: 8, life: 3.1, dmg: Math.floor(12 * DANGER_DMG[g.danger]), color: "#38bdf8" });
            }
            e.attackT = 2.4;
          }
        } else if (e.kind === 0 && PC.swarmerLunge) {
          // Swarmer nip: short telegraphed lunge so Floor 1 packs actually pressure the player
          const sl = PC.swarmerLunge;
          if (e.chargeT > 0) { e.chargeT -= dt; e.vx = e.cdx * sl.speed; e.vy = e.cdy * sl.speed; }
          else if (e.windupT > 0) { e.windupT -= dt; e.vx = -enx * 30; e.vy = -eny * 30; if (e.windupT <= 0) e.chargeT = sl.dur; }
          else {
            e.vx = enx * e.speed; e.vy = eny * e.speed; e.attackT -= dt;
            if (e.attackT <= 0 && d < sl.range && d > e.radius + 24) { e.cdx = enx; e.cdy = eny; e.windupT = sl.windup; e.attackT = sl.cd; ctx.spawnRing(e.x, e.y, e.radius * 2.0, "#f43f5e", sl.windup); }
          }
        } else { e.vx = enx * e.speed; e.vy = eny * e.speed; }

        if (e.slowT > 0) { e.vx *= 0.6; e.vy *= 0.6; }
        // Wall-unstick steering: ground foes blocked head-on by a platform wall sidestep around it instead of idling
        if (!e.isFlying && (e.unstickT || 0) > 0) { e.unstickT -= dt; const od = e.orbitDir || 1; const tvx = -e.vy * od, tvy = e.vx * od; e.vx = tvx; e.vy = tvy; }
        const kbs = Math.hypot(e.kbX, e.kbY);
        e.x += (e.vx + e.kbX) * dt; e.y += (e.vy + e.kbY) * dt;
        const dec = Math.pow(0.06, dt); e.kbX *= dec; e.kbY *= dec;
        let sl = false;
        if (e.x < WALL_T + e.radius) { e.x = WALL_T + e.radius; if (kbs > 180) sl = true; e.kbX = Math.abs(e.kbX) * 0.2; }
        if (e.x > ROOM_W - WALL_T - e.radius) { e.x = ROOM_W - WALL_T - e.radius; if (kbs > 180) sl = true; e.kbX = -Math.abs(e.kbX) * 0.2; }
        if (e.y < WALL_T + e.radius) { e.y = WALL_T + e.radius; if (kbs > 180) sl = true; e.kbY = Math.abs(e.kbY) * 0.2; }
        if (e.y > ROOM_H - WALL_T - e.radius) { e.y = ROOM_H - WALL_T - e.radius; if (kbs > 180) sl = true; e.kbY = -Math.abs(e.kbY) * 0.2; }
        const bpx = e.x, bpy = e.y;
        if (!e.isFlying) {
          ctx.resolvePillarPush(rm, e, e.radius);
          ctx.resolvePlatformWalls(rm, e, 0, e.radius);
        }
        if (!e.isFlying && (e.x !== bpx || e.y !== bpy) && kbs > 210) sl = true;
        if (!e.isFlying && kbs < 60) {
          const want = Math.hypot(e.vx, e.vy) * dt;
          if (want > 0.5 && Math.hypot(e.x - bpx, e.y - bpy) > want * 0.6) { e.stuckT = (e.stuckT || 0) + dt; if (e.stuckT > 0.3) { e.unstickT = 0.7; e.stuckT = 0; } }
          else e.stuckT = Math.max(0, (e.stuckT || 0) - dt);
        }
        if (sl) {
          if (ctx.applyEnemyStun) ctx.applyEnemyStun(e, 0.55); else e.stunT = 0.55;
          e.exposedT = 4.0;
          if (g.heroIdx === 1 && ctx.hasHeroTrait()) {
            g.roomShieldHp = Math.min(80, (g.roomShieldHp || 0) + 8);
          }
          const domino = ctx.hasDominoSynergy();
          const wallDmg = domino
            ? Math.round((55 + kbs * 0.16) * (1 + (g.floorNum - 1) * 0.25) * ctx.getBranchMasteryMult(1))
            : 28;
          ctx.damageEnemy(e, wallDmg, 0, 0, domino ? "DOMINO SLAM!" : "WALL SLAM!", false, g.px, g.py, true);
          if (domino) {
            ctx.spawnRing(e.x, e.y, 145, "#f97316", 0.34);
            for (const o of g.enemies.slice()) {
              if (o && o !== e && o.hp > 0 && o.spawnT <= 0 && Math.hypot(o.x - e.x, o.y - e.y) < 145 + o.radius) {
                if (ctx.applyEnemyStun) ctx.applyEnemyStun(o, 0.45); else o.stunT = Math.max(o.stunT, 0.45);
                o.exposedT = 4.0;
                ctx.damageEnemy(o, Math.round(wallDmg * 0.65), 260, Math.atan2(o.y - e.y, o.x - e.x), "PINBALL!", false, e.x, e.y, false, false);
              }
            }
          }
          onSfx("wallSlam");
        }
        if (e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 140 && ctx.hasRoomCard(13)) ctx.triggerRoomTrap("near", e);
        if (!e.isFlying && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < e.radius + 20 && g.pz < 30) {
          ctx.hurtPlayer(e.dmg);
          if (g.phase !== "playing") return;
        }
      }

      // Objective Mini-Games progression (KOTH / BEACONS / SURVIVE)
      if (!rm.cleared && rm.spawned && rm.type === ROOM_COMBAT) {
        const objMult = 1 + g.flowStacks * 0.1 + (g.techs[7] ? 0.35 : 0) + (ctx.hasRoomCard(9) ? 0.3 : 0) + (ctx.hasFusion(3) ? 0.45 : 0);
        if (rm.objType === OBJ_KOTH) {
          const pIn = Math.hypot(g.px - rm.kothX, g.py - rm.kothY) <= rm.kothR;
          const contested = g.enemies.some((e) => e.spawnT <= 0 && Math.hypot(e.x - rm.kothX, e.y - rm.kothY) <= rm.kothR);
          if (pIn) rm.objProg += (contested ? 3.5 : 12.5) * objMult * rawDt;
          if (!rm.kothShifted && rm.objProg >= 50) {
            rm.kothShifted = true; rm.kothX = ROOM_W * 0.32; rm.kothY = ROOM_H * 0.64;
            if (ctx.hasRoomCard(17)) ctx.triggerRoomTrap("obj-50");
            ctx.setBanner("HILL SHIFTED! MOVE TO NEW ZONE!", 1.8);
          }
          if (rm.objProg >= rm.objMax) ctx.completeRoomObjective(rm, OBJ_KOTH);
        } else if (rm.objType === OBJ_BEACONS) {
          let done = 0;
          for (const b of rm.beacons) {
            if (!b.active && Math.hypot(g.px - b.x, g.py - b.y) < 76) {
              b.active = true; ctx.spawnRing(b.x, b.y, 120, "#38bdf8", 0.38); onSfx("shopBuy");
            }
            if (b.active) done += 1;
          }
          rm.objProg = done;
          if (done >= rm.objMax) ctx.completeRoomObjective(rm, OBJ_BEACONS);
        } else if (rm.objType === OBJ_SURVIVE) {
          rm.objProg = Math.max(0, rm.objProg - rawDt * (1 + (g.techs[7] ? 0.35 : 0)));
          if (rm.objProg <= 0) ctx.completeRoomObjective(rm, OBJ_SURVIVE);
        }
      }

      // Anti-soft-lock invariant sweep: sanitize NaN/OOB/0-HP/unkillable enemies before room clear check
      for (let ei = 0; ei < g.enemies.length; ei += 1) {
        const en = g.enemies[ei];
        if (!en) continue;
        if (!Number.isFinite(en.spawnT)) en.spawnT = 0;
        const r = Number.isFinite(en.radius) ? en.radius : 20;
        if (!Number.isFinite(en.x) || !Number.isFinite(en.y)) {
          en.x = ROOM_W * 0.5;
          en.y = ROOM_H * 0.5;
        }
        en.x = clamp(en.x, WALL_T + r, ROOM_W - WALL_T - r);
        en.y = clamp(en.y, WALL_T + r, ROOM_H - WALL_T - r);
        if (en.dashOnly && !ctx.hasMechanic("blink")) en.dashOnly = false;
        if (!Number.isFinite(en.hp) || en.hp <= 0) en.hp = 0;
      }
      compactInPlace(g.enemies, (x) => Boolean(x && Number.isFinite(x.hp) && x.hp > 0));

      if (!rm.cleared && rm.spawned && g.enemies.length === 0) {
        if (rm.wavesLeft > 0) {
          rm.wavesLeft -= 1;
          ctx.spawnWaveEnemies(3 + (rm.type === ROOM_SHRINE ? 2 : (g.floorNum > 3 ? 2 : 1)));
          ctx.setBanner("REINFORCEMENTS INCOMING!", 1.8); onSfx("bossAlert");
        } else {
          ctx.completeRoomObjective(rm, rm.type === ROOM_COMBAT ? rm.objType : OBJ_NONE);
        }
      }

      const magR = g.evos[7] ? 260 : 160;
      for (let ki = g.pickups.length - 1; ki >= 0; ki -= 1) {
        const pk = g.pickups[ki];
        if (!pk) continue;
        pk.life -= pk.vacuum ? 0 : dt;
        if (pk.life <= 0) { g.pickups.splice(ki, 1); continue; }
        const d = Math.hypot(pk.x - g.px, pk.y - g.py);
        if (pk.vacuum) {
          pk.vacuumT = (pk.vacuumT || 0) + rawDt;
          const pullSpd = 520 + pk.vacuumT * 980;
          if (d > 1) { pk.x += ((g.px - pk.x) / d) * pullSpd * rawDt; pk.y += ((g.py - pk.y) / d) * pullSpd * rawDt; }
        } else if (d < magR && d > 1) {
          pk.x += ((g.px - pk.x) / d) * 440 * rawDt; pk.y += ((g.py - pk.y) / d) * 440 * rawDt;
        }
        if (d < 34 || (pk.vacuum && pk.vacuumT >= 0.65)) {
          g.pickups.splice(ki, 1);
          if (pk.kind === 0) {
            g.gold += pk.val; g.totalGoldEarned += pk.val;
            ctx.spawnText(g.px, g.py - g.pz - 38, "+" + pk.val + "G", "#facc15");
            onSfx("scrap");
          } else {
            g.hp = Math.min(g.maxHp, g.hp + pk.val);
            ctx.spawnText(g.px, g.py - g.pz - 38, "+" + pk.val + " HP", "#34d399");
            onSfx("xp");
          }
        }
      }
      for (let ei = 0; ei < g.enemies.length; ei += 1) {
        const e = g.enemies[ei];
        if (!e || e.hp <= 0 || e.spawnT > 0) { if (e) e._execReady = false; continue; }
        const ready = ctx.isEnemyExecReady(e);
        e._execReady = ready;
        if (ready) {
          e.bleedCd = (e.bleedCd || 0) - rawDt;
          if (e.bleedCd <= 0) {
            e.bleedCd = e.hp < e.maxHp * 0.35 ? 0.09 : 0.14;
            if (g.bloodDrops.length >= 70) g.bloodDrops.shift();
            g.bloodDrops.push({
              x: e.x + randf(-e.radius * 0.55, e.radius * 0.55),
              y: e.y + randf(-e.radius * 0.25, e.radius * 0.25),
              z: (e.isFlying ? (e.z || 0) : 0) + randf(18, 36),
              vx: randf(-22, 22),
              vy: randf(-10, 12),
              vz: randf(-12, 24),
              size: randf(2.6, 4.8),
              color: vfxRand() < 0.35 ? "#ef4444" : (vfxRand() < 0.65 ? "#dc2626" : "#991b1b"),
              life: 0.72,
            });
          }
        }
      }
      for (const bd of g.bloodDrops) {
        bd.life -= rawDt;
        bd.x += bd.vx * rawDt;
        bd.y += bd.vy * rawDt;
        bd.vz -= 290 * rawDt;
        bd.z += bd.vz * rawDt;
        if (bd.z <= 0) {
          bd.z = 0;
          bd.life = 0;
          if (g.bloodPuddles.length >= 40) g.bloodPuddles.shift();
          g.bloodPuddles.push({
            x: bd.x,
            y: bd.y,
            rx: randf(5, 11),
            ry: randf(2.5, 5),
            life: 4.5,
            maxLife: 4.5,
          });
        }
      }
      compactInPlace(g.bloodDrops, (bd) => bd.life > 0);
      for (let i = 0; i < g.bloodPuddles.length; i += 1) { g.bloodPuddles[i].life -= rawDt; }
      compactInPlace(g.bloodPuddles, (bp) => bp.life > 0);
      for (let i = 0; i < g.parts.length; i += 1) { const p = g.parts[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      compactInPlace(g.parts, (p) => p.life > 0);
      for (let i = 0; i < g.rings.length; i += 1) { const r = g.rings[i]; r.life -= rawDt; r.r = r.maxR * (1 - r.life / r.maxLife); }
      compactInPlace(g.rings, (r) => r.life > 0);
      for (let i = 0; i < g.texts.length; i += 1) { const t = g.texts[i]; t.life -= rawDt; t.y += t.vy * rawDt; }
      compactInPlace(g.texts, (t) => t.life > 0);
      // Row 14 & Row 10: flush deferred rewards and queued unlock briefings once combat clears!
      if (rm.cleared && g.phase === "playing") {
        if (g.pendingRewards && g.pendingRewards.length > 0 && ctx.flushPendingRewards) {
          ctx.flushPendingRewards();
        }
        if (g.pendingCutsceneQueue && g.pendingCutsceneQueue.length > 0 && !g.demoMode && !opts.skipCutscenes) {
          const nextCs = g.pendingCutsceneQueue.shift();
          if (typeof nextCs === "number" && ctx.startCutscene && content.CUTSCENES[nextCs]) {
            ctx.startCutscene(nextCs, "playing", false);
          }
        }
      }
    }
    ctx.stepWorld = stepWorld;
  };
});
