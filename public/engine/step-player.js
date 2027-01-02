(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.stepPlayer = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  return function attach_stepPlayer(ctx) {
    const { g, content, opts, director, paperMathMod, paperDirMod, PI, clamp, makeRng, compactInPlace, onSfx, onLoreUnlock, onCutsceneSeen, onProgressionChange } = ctx;
    const { ROOM_COMBAT } = content;
    const { randInt, vfxRand, vfxRandf } = ctx;
    function stepPlayer(rawDt, frame) {
      if ((g.hitstopT || 0) > 0) {
        g.hitstopT = Math.max(0, Math.min(0.11, g.hitstopT) - rawDt);
        if (g.hitstopT > 0) {
          g.shake = Math.max(0, (g.shake || 0) - rawDt * 36);
          g.shakeT = Math.max(0, (g.shakeT || 0) - rawDt);
          g.pFlash = Math.max(0, (g.pFlash || 0) - rawDt);
          for (let i = 0; i < g.enemies.length; i += 1) {
            if (g.enemies[i] && g.enemies[i].hitFlash > 0) g.enemies[i].hitFlash = Math.max(0, g.enemies[i].hitFlash - rawDt);
          }
          for (let i = 0; i < g.parts.length; i += 1) { const p = g.parts[i]; p.life -= rawDt; p.x += p.vx * rawDt; p.y += p.vy * rawDt; }
          compactInPlace(g.parts, (p) => p.life > 0);
          for (let i = 0; i < g.rings.length; i += 1) { const r = g.rings[i]; r.life -= rawDt; r.r = r.maxR * (1 - r.life / Math.max(0.001, r.maxLife)); }
          compactInPlace(g.rings, (r) => r.life > 0);
          for (let i = 0; i < g.texts.length; i += 1) { const t = g.texts[i]; t.life -= rawDt; t.y += t.vy * rawDt; }
          compactInPlace(g.texts, (t) => t.life > 0);
          if (g.bloodDrops) {
            for (let i = 0; i < g.bloodDrops.length; i += 1) { const bd = g.bloodDrops[i]; bd.life -= rawDt; bd.x += bd.vx * rawDt; bd.y += bd.vy * rawDt; bd.vz -= 290 * rawDt; bd.z = Math.max(0, bd.z + bd.vz * rawDt); }
            compactInPlace(g.bloodDrops, (bd) => bd.life > 0);
          }
          const rmHs = ctx.curRoom();
          g.gliding = ctx.hasMechanic("glide") && g.pz > ctx.groundZAt(rmHs, g.px, g.py, g.pz) + 6 && g.pvz < 0 && g.jumpHeld;
          return false;
        }
      }
      const dirSnap = frame.dirSnap;
      const dirTimeScale = (dirSnap && typeof dirSnap.timeScale === "number") ? dirSnap.timeScale : 1;
      const timeScale = (g.blinkAiming ? (g.blinkLvl >= 4 ? 0.15 : 0.25) : (g.qte.active ? 0.52 : 1)) * dirTimeScale;
      const dt = rawDt * timeScale; g.time += dt;
      frame.dt = dt;
      if (paperMathMod && paperMathMod.stepOvershootSpring) {
        if (!g.heroSpringY) g.heroSpringY = { value: 1, velocity: 0 };
        if (!g.heroSpringX) g.heroSpringX = { value: 1, velocity: 0 };
        paperMathMod.stepOvershootSpring(g.heroSpringY, g.squashY || 1, rawDt, 280, 15);
        paperMathMod.stepOvershootSpring(g.heroSpringX, 1 + (1 - (g.squashY || 1)) * 0.6, rawDt, 280, 15);
      }
      g.invuln = Math.max(0, g.invuln - rawDt); g.pFlash = Math.max(0, g.pFlash - rawDt);
      if (g.bioFusion && g.bioFusion.active) {
        g.bioFusion.timeLeft = Math.max(0, g.bioFusion.timeLeft - rawDt);
        if (g.bioFusion.timeLeft <= 0 && ctx.unfuseBioForm) ctx.unfuseBioForm("⚡ FUSION EXPIRED [30:00]", g.px, g.py);
      }
      g.execStumbleT = Math.max(0, g.execStumbleT - rawDt);
      g.flaskAdrenalineT = Math.max(0, (g.flaskAdrenalineT || 0) - rawDt);
      g.blinkFlashT = Math.max(0, g.blinkFlashT - rawDt); g.portalCd = Math.max(0, g.portalCd - rawDt);
      g.gunRecoil = Math.max(0, g.gunRecoil - rawDt * 10); g.shake = Math.max(0, g.shake - rawDt * 36); g.shakeT = Math.max(0, (g.shakeT || 0) - rawDt);
      g.parryWindowT = Math.max(0, (g.parryWindowT || 0) - rawDt);
      g.parryCd = Math.max(0, (g.parryCd || 0) - rawDt);
      if (g.comboT > 0) { g.comboT -= rawDt; if (g.comboT <= 0) g.combo = 0; }
      if (g.blinkChainT > 0) { g.blinkChainT -= rawDt; if (g.blinkChainT <= 0) g.blinkChain = 0; }
      if (g.flowT > 0) { g.flowT -= rawDt; if (g.flowT <= 0) g.flowStacks = 0; }
      if (g.duelBannerT > 0) g.duelBannerT = Math.max(0, g.duelBannerT - rawDt);
      if (g.trapFlashT > 0) g.trapFlashT = Math.max(0, g.trapFlashT - rawDt);
      if (g.golemShieldCd > 0) g.golemShieldCd = Math.max(0, g.golemShieldCd - rawDt);
      if (!g.trapArmed && g.trapCooldown > 0) {
        g.trapCooldown -= rawDt;
        if (g.trapCooldown <= 0) { g.trapArmed = true; g.trapCooldown = 0; }
      }
      for (const gh of g.ghosts) gh.life -= rawDt;
      compactInPlace(g.ghosts, (gh) => gh.life > 0);

      if (g.blinkCharges < g.blinkMaxCharges) {
        if (!g.earnedBlink) {
          g.blinkRechargeT -= rawDt;
          if (g.blinkRechargeT <= 0) { g.blinkCharges += 1; g.blinkRechargeT = g.blinkCharges < g.blinkMaxCharges ? ctx.getBlinkRechargeDur() : 0; }
        } else {
          g.blinkRechargeT = 0;
        }
      }
      if (g.qte.active) { g.qte.timer -= rawDt; if (g.qte.timer <= 0) g.qte.active = false; }
      g.blinkAiming = ctx.hasMechanic("blink") && g.blinkHeld && (g.blinkCharges > 0 || g.qte.active);
      if (g.blinkAiming) ctx.updateBlinkTarget();
      if (g.blinkExecReq) { g.blinkExecReq = false; if (ctx.hasMechanic("blink")) ctx.executeBlink(false); }
      g.skyChargeT = Math.max(0, (g.skyChargeT || 0) - rawDt);
      g.skyGlideGraceT = Math.max(0, (g.skyGlideGraceT || 0) - rawDt);

      g.slashCd = Math.max(0, g.slashCd - rawDt);
      g.slashComboT = Math.max(0, (g.slashComboT || 0) - rawDt);
      if (g.slashComboT <= 0) g.slashCombo = 0;
      g.spinT = Math.max(0, (g.spinT || 0) - rawDt);
      g.lungeStretch = (g.lungeStretch || 0) * Math.max(0, 1 - rawDt * 11);
      g.afterimageT = Math.max(0, (g.afterimageT || 0) - rawDt);
      g.stompCd = Math.max(0, (g.stompCd || 0) - rawDt);

      if (g.slashReq && g.slashCd <= 0) {
        const hk = ctx.getHeroKit();
        const ak = (hk && hk.attackKit) || {};
        const atkStyle = ak.style || "twin-crescent";
        // Row 16: Hit-confirmed combo ONLY — swing stays on current tier until it actually connects!
        const curStep = g.slashComboT > 0 ? Math.min(2, g.slashCombo || 0) : 0;
        const isFinisher = curStep === 2;
        let slashConnected = false;
        g.slashFinisher = isFinisher;
        g.slashReq = false;
        g.slashDur = (ak.dur || 0.18) * (isFinisher ? 1.18 : 1.0);
        g.slashT = g.slashDur;
        g.slashCd = ctx.getSlashCooldown();
        g.slashStyle = atkStyle;
        g.slashArcChain = [];
        g.slashDir = -(g.slashDir || 1);
        g.slashAng = g.aimActive ? Math.atan2(g.aimY, g.aimX) : g.pAngle;
        if ((g.parryCd || 0) <= 0) {
          g.parryWindowT = 0.22;
          let slashParried = false;
          for (let epi = g.eprojs.length - 1; epi >= 0; epi -= 1) {
            const ep = g.eprojs[epi];
            if (ep && Math.hypot(ep.x - g.px, ep.y - g.py) < 68 && g.pz < 46 && ctx.tryParry && ctx.tryParry(null, ep)) {
              g.eprojs.splice(epi, 1);
              slashParried = true;
              break;
            }
          }
          if (!slashParried) {
            for (let ei = 0; ei < g.enemies.length; ei += 1) {
              const ae = g.enemies[ei];
              if (!ae || ae.hp <= 0 || ae.spawnT > 0) continue;
              const threatening = (ae.windupT || 0) > 0 || (ae.chargeT || 0) > 0 || (ae.telegraphT || 0) > 0 || ae.flyState === "dashing" || ae.flyState === "diving";
              if (threatening && Math.hypot(ae.x - g.px, ae.y - g.py) < ae.radius + 64 && ctx.tryParry && ctx.tryParry(ae, null)) break;
            }
          }
        }
        const sfCos = Math.cos(g.slashAng), sfSin = Math.sin(g.slashAng);
        onSfx("bonk");

        // Per-hero movement impulse & body squash/stretch on attack
        const mvDot = g.moveX * sfCos + g.moveY * sfSin;
        if (atkStyle === "volt-lance" && mvDot < -0.25) {
          const rb = ak.recoilBack || 130;
          g.pvx -= sfCos * rb;
          g.pvy -= sfSin * rb;
          g.lungeStretch = 0.28;
        } else if ((ak.lunge || 0) > 0) {
          let hasCloseFoeAhead = false;
          for (let li = 0; li < g.enemies.length; li += 1) {
            const le = g.enemies[li];
            if (!le || le.hp <= 0 || le.spawnT > 0) continue;
            const ldx = le.x - g.px, ldy = le.y - g.py, ldist = Math.hypot(ldx, ldy);
            if (ldist < 92 + le.radius && (ldist < 0.01 || (ldx * sfCos + ldy * sfSin) / ldist >= 0)) {
              hasCloseFoeAhead = true;
              break;
            }
          }
          if (!hasCloseFoeAhead) {
            g.pvx += sfCos * ak.lunge;
            g.pvy += sfSin * ak.lunge;
          }
          g.lungeStretch = atkStyle === "volt-lance" ? 0.34 : (atkStyle === "seismic-cleave" ? -0.22 : 0.14);
        }
        if (atkStyle === "seismic-cleave") {
          g.squashY = isFinisher ? 0.72 : 0.84;
          g.shake = Math.max(g.shake, isFinisher ? 7 : 3);
          if (isFinisher) {
            ctx.spawnRing(g.px + sfCos * 64, g.py + sfSin * 64, 152, "#f97316", 0.34, g.pz);
          }
        } else if (atkStyle === "twin-crescent" && isFinisher) {
          ctx.spawnRing(g.px + sfCos * 42, g.py + sfSin * 42, 84, "#38bdf8", 0.22, g.pz);
        }

        const airHSlash = g.airHeight != null ? g.airHeight : Math.max(0, g.pz - (g.groundZ || 0));
        const isPlunge = airHSlash >= 34;
        const skySlashBoost = (isPlunge && g.skyChargeT > 0) ? 1.40 : 1.0;
        if (skySlashBoost > 1) g.skyChargeT = 0;
        const eqWpn = g.equipped && g.equipped[content.SLOT_SIDEARM];
        const wMod = (eqWpn && eqWpn.weaponMod) || "";
        const blv = g.bladeLvl || 1;
        const finBonus = (blv >= 5 ? 0.15 : 0) + (blv >= 10 ? 0.20 : 0) + ((isFinisher && (wMod === "ember-edge" || wMod === "solar-glaive")) ? 0.18 : 0);
        const finMult = isFinisher ? ((ak.finisherMult || 1.25) + finBonus) : 1.0;
        const sdmg = ctx.getSlashDmg() * skySlashBoost * finMult;
        const slashWpnId = ctx.currentGunId();
        const closeR = ak.closeR != null ? ak.closeR : 56;
        const dynRange = ctx.getSlashReach();
        const reach = dynRange + (ak.pierceBeam ? (isFinisher ? 30 : 0) : (isFinisher ? 18 : 0));
        let coneDot = ak.coneDot != null ? ak.coneDot : -0.08;
        let beamHalfW = ak.beamHalfW || 34;
        if (wMod === "whirlwind-fin" && isFinisher) {
          coneDot = -1.0;
          g.spinT = 0.28;
          ctx.spawnRing(g.px, g.py, reach * 0.92, "#fb923c", 0.28, g.pz);
        } else if (wMod === "repulsor-lash") {
          coneDot = Math.min(coneDot, -0.35);
        }
        if (wMod === "halberd-sweep") beamHalfW += 22;
        g.swing = { angle: g.slashAng, reach, closeR, halfAngle: Math.acos(coneDot), beamHalfW, beam: Boolean(ak.pierceBeam), duration: g.slashDur };
        const hitEnemies = [];
        let slashHits = 0;
        let slashKills = 0;

        for (const e of [...g.enemies]) {
          if (e.hp <= 0 || e.spawnT > 0) continue;
          const sdx = e.x - g.px, sdy = e.y - g.py, sdist = Math.hypot(sdx, sdy);
          let isHit = false;
          if (ak.pierceBeam) {
            const proj = sdx * sfCos + sdy * sfSin;
            const perp = Math.abs(-sdx * sfSin + sdy * sfCos);
            isHit = (sdist < closeR + e.radius) || (proj >= -10 && proj <= reach + e.radius && perp <= beamHalfW + e.radius);
          } else {
            const sdot = sdist > 0.01 ? (sdx * sfCos + sdy * sfSin) / sdist : 1;
            isHit = (sdist < closeR + e.radius) || (sdist < reach + e.radius && sdot >= coneDot);
          }
          if (isHit) {
            hitEnemies.push(e);
            if (!e.dashOnly) e.exposedT = 4.0;
            let sKb = ak.kb || 380;
            if (wMod === "halberd-sweep") sKb += 140;
            else if (wMod === "repulsor-lash") sKb += 180;
            if (slashWpnId === 0 || ctx.hasRoomCard(7) || wMod === "cryo-flurry" || wMod === "cryo-skewer" || wMod === "frost-cleave" || wMod === "frost-chain") e.slowT = Math.max(e.slowT, 2.0);
            else if (slashWpnId === 1) sKb += 120;
            else if (slashWpnId === 2 || wMod === "arc-cleave") {
              if (e.hasShield) e.shieldBrokenT = 2.6;
              ctx.applyStaticStack(e, 1, true);
            } else if (slashWpnId === 3 && (randInt(100) < 35 || (isFinisher && (wMod === "ember-edge" || wMod === "solar-glaive")))) {
              ctx.applyBurnStack(e, 1);
            }
            if (atkStyle === "seismic-cleave" && isFinisher) {
              if (ctx.applyEnemyStun) ctx.applyEnemyStun(e, 0.45); else e.stunT = Math.max(e.stunT, 0.45);
            } else if (atkStyle === "volt-lance") {
              g.lastShotT = g.time;
              if (isFinisher) {
                ctx.applyStaticStack(e, 1, true);
                e.exposedT = 4.0;
              }
            } else if (atkStyle === "arc-whip" && isFinisher) {
              if (g.elemCycle === 0) e.slowT = Math.max(e.slowT, 2.2);
              else if (g.elemCycle === 1) ctx.applyStaticStack(e, 1, true);
              else ctx.applyBurnStack(e, 1);
            }
            let slashLbl = skySlashBoost > 1 ? "SKY-DROP!" : (ctx.hasMechanic("blink") ? "EXPOSED!" : null);
            if (!slashLbl && isFinisher) {
              if (atkStyle === "twin-crescent") slashLbl = "X-SLASH!";
              else if (atkStyle === "seismic-cleave") slashLbl = "BREAKER!";
              else if (atkStyle === "volt-lance") slashLbl = "LOCK-ON!";
              else if (atkStyle === "arc-whip") slashLbl = "ARC SURGE!";
            }
            const wasAlive = e.hp > 0;
            ctx.damageEnemy(e, sdmg, sKb, Math.atan2(sdy, sdx), slashLbl, false, g.px, g.py, isPlunge);
            if (ctx.stampDecal) ctx.stampDecal("slash", e.x, e.y, { angle: g.slashAng, radius: isFinisher ? 34 : 26 });
            slashHits += 1;
            if (wasAlive && e.hp <= 0) slashKills += 1;
          }
        }
        if (slashHits > 0) {
          slashConnected = true;
          ctx.gainBladeXp(Math.min(1, slashHits) + Math.min(3, slashKills * 2));
          if (isFinisher && ctx.addFlaskCharge) ctx.addFlaskCharge(14);
        }
        if (atkStyle === "arc-whip" && isFinisher) {
          g.elemCycle = (g.elemCycle + 1) % 3;
        }
        // Row 85: Evolved hero-weapon finisher behaviors (player-triggered 3rd combo hit ONLY — zero passive auto-fire!)
        if (isFinisher && wMod === "earthshaker") {
          ctx.spawnRing(g.px, g.py, 190, "#fb923c", 0.36, g.pz);
          g.shake = Math.max(g.shake, 8);
          for (const eo of [...g.enemies]) {
            if (!eo || eo.hp <= 0 || eo.spawnT > 0 || hitEnemies.indexOf(eo) >= 0) continue;
            if (Math.hypot(eo.x - g.px, eo.y - g.py) <= 190 + eo.radius) {
              ctx.damageEnemy(eo, sdmg * 0.65, 480, Math.atan2(eo.y - g.py, eo.x - g.px), "QUAKE!", false, g.px, g.py, false, false);
            }
          }
        } else if (isFinisher && (wMod === "phantom-throw" || wMod === "overload-bolt" || wMod === "slag-burst" || wMod === "prismatic-orb")) {
          if (g.projs.length < 140) {
            const pSpd = wMod === "overload-bolt" ? 900 : (wMod === "phantom-throw" ? 840 : 780);
            const pCol = (eqWpn && eqWpn.weaponColor) || (wMod === "slag-burst" ? "#f97316" : (wMod === "prismatic-orb" ? "#facc15" : "#38bdf8"));
            g.projs.push({
              x: g.px + sfCos * 26, y: g.py + sfSin * 26,
              vx: sfCos * pSpd, vy: sfSin * pSpd,
              r: wMod === "prismatic-orb" ? 13 : 10,
              life: 0.72,
              dmg: Math.round(sdmg * 0.72),
              pierce: wMod === "overload-bolt" ? 3 : 2,
              hitUid: 0,
              gunId: slashWpnId,
              isWeaponFinisher: true,
              applyStatic: wMod === "phantom-throw" || wMod === "overload-bolt",
              applyBurn: wMod === "slag-burst" || wMod === "prismatic-orb",
              color: pCol,
            });
          }
        }
        if (atkStyle === "arc-whip" && hitEnemies.length > 0 && ((ak.chainCount || 0) > 0 || wMod === "frost-chain" || wMod === "tesla-chain")) {
          const extraChains = wMod === "tesla-chain" ? 2 : (wMod === "frost-chain" ? 1 : 0);
          const maxChains = (ak.chainCount || 1) + (isFinisher ? 1 : 0) + extraChains;
          const chainRange = (ak.chainRange || 135) + ((wMod === "tesla-chain" || wMod === "frost-chain") ? 45 : 0);
          const primary = hitEnemies[0];
          const chained = new Set(hitEnemies);
          let curSrc = primary;
          for (let ci = 0; ci < maxChains; ci += 1) {
            let bestN = null;
            let bestD = chainRange;
            for (const o of g.enemies) {
              if (!o || o.hp <= 0 || o.spawnT > 0 || chained.has(o)) continue;
              const od = Math.hypot(o.x - curSrc.x, o.y - curSrc.y);
              if (od <= bestD) { bestD = od; bestN = o; }
            }
            if (!bestN) break;
            chained.add(bestN);
            g.slashArcChain.push({ x1: curSrc.x, y1: curSrc.y, x2: bestN.x, y2: bestN.y, z: Math.max(g.pz || 0, bestN.z || 0) });
            if (wMod === "frost-chain") bestN.slowT = Math.max(bestN.slowT || 0, 2.4);
            else ctx.applyStaticStack(bestN, 1, true);
            ctx.damageEnemy(bestN, sdmg * 0.55, 160, Math.atan2(bestN.y - curSrc.y, bestN.x - curSrc.x), "CHAIN!", false, curSrc.x, curSrc.y, false, false);
            curSrc = bestN;
          }
        }

        const cReach = Math.max(104, reach - 12);
        for (const c of [...g.crates]) {
          const cdx = c.x - g.px, cdy = c.y - g.py, cdist = Math.hypot(cdx, cdy);
          if (ak.pierceBeam) {
            const cproj = cdx * sfCos + cdy * sfSin;
            const cperp = Math.abs(-cdx * sfSin + cdy * sfCos);
            if (cdist < 54 || (cproj >= -10 && cproj <= cReach && cperp <= beamHalfW + 18)) { ctx.hitCrate(c); slashConnected = true; }
          } else {
            const cdot = cdist > 0.01 ? (cdx * sfCos + cdy * sfSin) / cdist : 1;
            if (cdist < 54 || (cdist < cReach && cdot >= coneDot)) { ctx.hitCrate(c); slashConnected = true; }
          }
        }
        // Row 16: advance combo tier ONLY on a connected hit; whiff decays combo cleanly!
        if (slashConnected) {
          g.slashCombo = isFinisher ? 0 : (curStep + 1);
          g.slashComboT = 1.35;
        } else if (g.slashComboT > 0) {
          g.slashComboT = Math.max(0, g.slashComboT - 0.55);
          if (g.slashComboT <= 0) g.slashCombo = 0;
        }
      }
      g.slashReq = false; g.slashT = Math.max(0, g.slashT - rawDt);
      if (g.slashT <= 0 && g.slashArcChain && g.slashArcChain.length > 0) g.slashArcChain = [];

      const rm = ctx.curRoom();
      // Safety watchdog: never allow an uncleared combat room with zero spawned enemies
      if (rm.type === ROOM_COMBAT && !rm.cleared && !rm.spawned) {
        rm.spawned = true;
        ctx.spawnWaveEnemies(3 + Math.min(3, g.floorNum));
      }
      // Update moving 2D floating platforms, spring pad bounce timers & sky-anchor cooldowns
      if (rm.plats) {
        for (let pi = 0; pi < rm.plats.length; pi += 1) {
          const pl = rm.plats[pi];
          const prevPx = pl.x, prevPy = pl.y, prevPz = pl.z;
          if (pl.moveAxis && pl.moveAmp > 0) {
            const off = Math.sin(g.time * (pl.moveSpeed || 1.4) + (pl.movePhase || 0)) * pl.moveAmp;
            if (pl.moveAxis === "x") pl.x = (pl.baseX != null ? pl.baseX : pl.x) + off;
            else if (pl.moveAxis === "y") pl.y = (pl.baseY != null ? pl.baseY : pl.y) + off;
            else if (pl.moveAxis === "z") pl.z = (pl.baseZ != null ? pl.baseZ : pl.z) + off;
          }
          pl.dx = pl.x - prevPx;
          pl.dy = pl.y - prevPy;
          pl.dz = pl.z - prevPz;
        }
      }
      if (rm.pads) {
        for (let pi = 0; pi < rm.pads.length; pi += 1) {
          if (rm.pads[pi].bounceT > 0) rm.pads[pi].bounceT = Math.max(0, rm.pads[pi].bounceT - rawDt);
        }
      }
      if (rm.skyAnchors) {
        for (let ai = 0; ai < rm.skyAnchors.length; ai += 1) {
          if (rm.skyAnchors[ai].cooldown > 0) rm.skyAnchors[ai].cooldown = Math.max(0, rm.skyAnchors[ai].cooldown - rawDt);
        }
      }
      // Auto-highlight nearest/aimed ready Sky-Anchor for live zero-friction tether
      g.hoverSkyAnchorIdx = -1;
      if (rm.skyAnchors && rm.skyAnchors.length > 0 && g.blinkCharges > 0) {
        const airborneH = (g.airHeight || 0) > 10;
        let closeGroundFoe = false;
        if (!airborneH) {
          for (let ei = 0; ei < g.enemies.length; ei += 1) {
            const fe = g.enemies[ei];
            if (fe && fe.hp > 0 && fe.spawnT <= 0 && !fe.isFlying && Math.hypot(fe.x - g.px, fe.y - g.py) < 120) {
              closeGroundFoe = true;
              break;
            }
          }
        }
        if (airborneH || !closeGroundFoe) {
          const hMaxR = ctx.getBlinkRange() + 120;
          const mMagH = Math.hypot(g.moveX, g.moveY);
          const hax = mMagH > 0.15 ? g.moveX / mMagH : Math.cos(g.pAngle);
          const hay = mMagH > 0.15 ? g.moveY / mMagH : Math.sin(g.pAngle);
          const minDotH = airborneH ? 0.35 : 0.65;
          let bestScore = 9999;
          for (let ai = 0; ai < rm.skyAnchors.length; ai += 1) {
            const anc = rm.skyAnchors[ai];
            if (!anc || anc.cooldown > 0) continue;
            const vx = anc.x - g.px, vy = anc.y - g.py, d = Math.hypot(vx, vy);
            if (d < 16 || d > hMaxR || Math.abs(anc.z - g.pz) > 240) continue;
            const dot = (vx * hax + vy * hay) / d;
            const airAuto = airborneH && d <= 280;
            if (dot > minDotH || airAuto) {
              const sc = d * (1.2 - Math.max(0, dot) * 0.4);
              if (sc < bestScore) { bestScore = sc; g.hoverSkyAnchorIdx = ai; }
            }
          }
        }
      }
      // Carry grounded hero on moving platform before movement step
      const supPlat = ctx.supportPlatformAt(rm, g.px, g.py, g.pz);
      if (supPlat && g.pz <= supPlat.z + 4 && g.pvz <= 0) {
        g.px += supPlat.dx || 0;
        g.py += supPlat.dy || 0;
        g.pz += supPlat.dz || 0;
      }

      const hkMove = ctx.getHeroKit();
      const mk = (hkMove && hkMove.moveKit) || {};
      frame.mk = mk;
      const ank = (hkMove && hkMove.animKit) || {};
      frame.ank = ank;
      const mfApi = (typeof globalThis !== "undefined" && globalThis.B2eMotionFeel) || null;
      const mf = (g._motionFeel) || (mfApi && mfApi.DEFAULT_FEEL) || null;
      const gz = ctx.groundZAt(rm, g.px, g.py, g.pz);
      frame.rm = rm;
      frame.gz = gz;
      if (g.pz <= gz + 1) {
        g.coyoteT = mf ? mf.coyoteSec : 0.12;
        g.airJumpsLeft = mk.maxAirJumps || 0;
      } else {
        g.coyoteT = Math.max(0, g.coyoteT - rawDt);
      }
      if (g.jumpReq) { g.jumpBufT = mf ? mf.jumpBufferSec : 0.14; g.jumpReq = false; } else g.jumpBufT = Math.max(0, g.jumpBufT - rawDt);
      if (g.jumpBufT > 0 && g.coyoteT > 0) {
        const jMult = mk.jumpMult || 1.0;
        const baseJump = g.techs[4] ? 635 : (mf ? mf.jumpPower : 540);
        g.pvz = (baseJump + (g.bonusJump || 0)) * jMult * (ctx.hasEnemyCard(5) ? 0.86 : 1.0);
        g.pz = gz + 1.5; g.coyoteT = 0; g.jumpBufT = 0; g.squashY = mf ? mf.squashJumpY : 1.22; g.jumps += 1; onSfx("dash");
      } else if (g.jumpBufT > 0 && (g.airJumpsLeft || 0) > 0 && g.pz > gz + 4) {
        g.airJumpsLeft -= 1;
        g.jumpBufT = 0;
        g.pvz = (mk.airJumpPower || 495) * (ctx.hasEnemyCard(5) ? 0.86 : 1.0);
        g.spinT = 0.34;
        g.squashY = 1.28;
        g.jumps += 1;
        ctx.spawnRing(g.px, g.py, 58, mk.trailColor || "#38bdf8", 0.26, g.pz);
        onSfx("dash");
      }
      if (rm.pads) {
        for (let pi = 0; pi < rm.pads.length; pi += 1) {
          const pd = rm.pads[pi];
          const pdZ = pd.z || 0;
          if (Math.hypot(g.px - pd.x, g.py - pd.y) < pd.r && Math.abs(g.pz - pdZ) < 26 && g.pvz <= 40) {
            g.pvz = pd.power || 690;
            g.pz = pdZ + 8;
            g.airJumpsLeft = mk.maxAirJumps || 0;
            pd.bounceT = 0.28;
            g.squashY = 1.32;
            g.jumps += 1;
            ctx.spawnRing(pd.x, pd.y, 76, "#fde047", 0.30, pdZ);
            onSfx("dash");
          }
        }
      }
      g.gliding = ctx.hasMechanic("glide") && g.pz > gz + 6 && g.pvz < 0 && g.jumpHeld;
      if (g.pz > gz || g.pvz > 0) {
        const prevZ = g.pz;
        if (g.pz > g.maxAirZ) g.maxAirZ = g.pz;
        const gravScale = g.skyGlideGraceT > 0 ? 0.48 : 1.0;
        const gravMult = mk.gravMult || 1.0;
        const airGrav = g.gliding ? (mf ? mf.glideGravity : 150) : (g.pvz > 0 ? (mf ? mf.riseGravity : 1140) : (mf ? mf.fallGravity : 1140)) * gravMult;
        if (!g.jumpHeld && g.pvz > 130 && mf) {
          g.pvz *= Math.pow(mf.jumpCutMult || 0.52, rawDt * 10);
        }
        g.pvz -= airGrav * gravScale * rawDt;
        if (g.gliding && g.pvz < -62) g.pvz = -62;
        g.pz += g.pvz * rawDt;
        const ngz = ctx.groundZAt(rm, g.px, g.py, g.pvz <= 0 ? prevZ : g.pz);
        if (mf && g.pvz > -120 && ngz > g.pz && ngz - g.pz <= (mf.ledgeMantleMaxM || 0.95) * 32) {
          g.pz = ngz; g.pvz = Math.max(0, g.pvz * 0.25); g.squashY = mf.squashLandY || 0.78;
        } else if (g.pz <= ngz && g.pvz <= 0) {
          const dropH = Math.max(0, g.maxAirZ - ngz);
          if ((mk.stompRadius || 0) > 0 && dropH >= 24 && (g.stompCd || 0) <= 0) {
            g.stompCd = 0.45;
            g.squashY = 0.66;
            g.shake = Math.max(g.shake, 6);
            if (ctx.stampDecal) ctx.stampDecal("impact", g.px, g.py, { radius: 38 });
            ctx.spawnRing(g.px, g.py, mk.stompRadius, "#f97316", 0.32, ngz);
            ctx.spawnParts(g.px, g.py, "#fdba74", 7, 130, ngz);
            const stompDmg = Math.round(ctx.getSlashDmg() * 0.62);
            for (const e of g.enemies.slice()) {
              if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < mk.stompRadius + e.radius) {
                if (!e.dashOnly) e.exposedT = 4.0;
                ctx.damageEnemy(e, stompDmg, 460, Math.atan2(e.y - g.py, e.x - g.px), "STOMP!", false, g.px, g.py, true);
              }
            }
          }
          if (g.techs[5] && dropH >= 45) {
            const mDmg = Math.round(30 * (1 + (g.floorNum - 1) * 0.22) * ctx.getBranchMasteryMult(1));
            ctx.spawnRing(g.px, g.py, 160, "#f97316", 0.36, ngz); g.shake = 8;
            if (ctx.stampDecal) ctx.stampDecal("impact", g.px, g.py, { radius: 42 });
            for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 160 + e.radius) {
              e.exposedT = 4.0;
              ctx.damageEnemy(e, mDmg, 360, Math.atan2(e.y - g.py, e.x - g.px), "METEOR!", false, g.px, g.py, true);
            }
          }
          if (ctx.hasRoomCard(3) && dropH >= 36) {
            const fDmg = Math.round(24 * (1 + (g.floorNum - 1) * 0.20) * (ctx.hasFusion(3) ? 1.45 : 1.0));
            ctx.spawnRing(g.px, g.py, 165, "#34d399", 0.34, ngz);
            for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 165 + e.radius) {
              e.exposedT = 4.0; g.summonHits += 1;
              ctx.damageEnemy(e, fDmg, 280, Math.atan2(e.y - g.py, e.x - g.px), "FALCON DIVE!", false, g.px, g.py, true);
            }
          }
          if (ctx.hasRoomCard(15) && dropH >= 36) ctx.triggerRoomTrap("land");
          if (ctx.hasHybridCombo(1) && dropH >= 36) {
            const sdDmg = Math.round(ctx.TECH_TUNING.hybridShockDropDmg * (1 + (g.floorNum - 1) * 0.2));
            ctx.spawnRing(g.px, g.py, 185, "#38bdf8", 0.34, ngz);
            for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 185 + e.radius) {
              ctx.applyStaticStack(e, 1, true);
              ctx.damageEnemy(e, sdDmg, 180, Math.atan2(e.y - g.py, e.x - g.px), "SHOCK DROP!", false, g.px, g.py, false, false);
            }
          }
          if (dropH >= 18) ctx.spawnParts(g.px, g.py, "#e2e8f0", 4, 70, ngz);
          g.squashY = 0.78;
          g.pz = ngz; g.pvz = 0; g.gliding = false; g.maxAirZ = 0;
        }
      }
      g.groundZ = ctx.groundZAt(rm, g.px, g.py, g.pz);
      g.airHeight = Math.max(0, g.pz - g.groundZ);
      g.onGround = g.airHeight <= 1.5 && g.pvz <= 0;
      if (g.gliding && vfxRand() < 0.45 && g.parts.length < 180) {
        g.parts.push({ x: g.px + vfxRandf(-18, 18), y: g.py, z: Math.max(0, g.pz - 6), vx: -g.pvx * 0.22 + vfxRandf(-18, 18), vy: vfxRandf(12, 34), size: vfxRandf(3, 6), life: 0.26, maxLife: 0.26, color: "#bae6fd" });
      }
      return true;
    }
    ctx.stepPlayer = stepPlayer;
  };
});
