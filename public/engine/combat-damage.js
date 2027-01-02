(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.combatDamage = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  return function attach_combatDamage(ctx) {
    const { g, content, opts, director, paperMathMod, paperDirMod, PI, clamp, makeRng, compactInPlace, onSfx, onLoreUnlock, onCutsceneSeen, onProgressionChange } = ctx;
    const { ROOM_W, ROOM_H, WALL_T, MAX_FLOORS, CRATE_GOLD, CRATE_TNT, OBJ_VIP, RAR_COMMON, EVO_COLORS, DANGER_HP, FLOOR_POWERUPS, getMilestoneForLevel } = content;
    const { randInt } = ctx;
    function triggerPlayerDeath() {
      if (g.phase !== "playing") return false;
      if (g.techs[11] && !g.breathUsedFloor) {
        g.breathUsedFloor = true;
        g.hp = Math.max(1, Math.round(g.maxHp * 0.5));
        g.invuln = 1.6;
        g.blinkCharges = g.blinkMaxCharges;
        ctx.setBanner("SECOND BREATH ACTIVATED!", 1.8);
        ctx.spawnRing(g.px, g.py, 210, EVO_COLORS[2], 0.45);
        return false;
      }
      g.hp = 0;
      g.invuln = 0;
      g.blinkAiming = false;
      g.blinkHeld = false;
      g.menuSel = 0;
      ctx.recordRoundEnded(false);
      ctx.setPhase("gameover");
      onSfx("gameOver");
      return true;
    }

    function triggerHitstop(dur) {
      const d = Number(dur) || 0;
      if (d <= 0) return;
      g.hitstopT = Math.min(0.11, Math.max(g.hitstopT || 0, d));
    }

    function isParryWindowActive() {
      if (g.phase !== "playing" || (g.parryCd || 0) > 0) return false;
      if ((g.parryWindowT || 0) > 0) return true;
      const sDur = g.slashDur || 0.18;
      return (g.slashT || 0) > 0 && (sDur - g.slashT) <= 0.18;
    }

    function tryParry(attacker, proj) {
      if (!isParryWindowActive()) return false;
      g.parryWindowT = 0;
      g.parryCd = 0.9;
      g.parries = (g.parries || 0) + 1;
      g.invuln = Math.max(g.invuln || 0, 0.45);
      g.shake = Math.max(g.shake || 0, 10);
      g.shakeT = Math.max(g.shakeT || 0, 0.22);
      triggerHitstop(0.062);
      ctx.spawnRing(g.px, g.py, 150, "#38bdf8", 0.36, g.pz);
      ctx.spawnRing(g.px, g.py, 92, "#facc15", 0.26, g.pz);
      ctx.spawnParts(g.px, g.py, "#fde047", 14, 280, g.pz);
      ctx.spawnParts(g.px, g.py, "#38bdf8", 10, 240, g.pz);
      ctx.spawnText(g.px, g.py - g.pz - 54, "PARRY!", "#fde047");
      if (ctx.addFlaskCharge) ctx.addFlaskCharge(20);
      if (attacker && attacker.hp > 0) {
        attacker.stunT = Math.max(attacker.stunT || 0, 1.1);
        attacker.windupT = 0;
        attacker.chargeT = 0;
        attacker.telegraphT = 0;
        attacker.exposedT = Math.max(attacker.exposedT || 0, 4.0);
        const pushA = Math.atan2(attacker.y - g.py, attacker.x - g.px);
        const res = ctx.isBossKind(attacker.kind) ? 0.28 : 1.0;
        attacker.kbX = (attacker.kbX || 0) + Math.cos(pushA) * 280 * res;
        attacker.kbY = (attacker.kbY || 0) + Math.sin(pushA) * 280 * res;
      }
      if (proj && g.projs && g.projs.length < 140) {
        const sp = Math.max(460, Math.hypot(proj.vx || 0, proj.vy || 0) * 1.45);
        const revA = Math.atan2(-(proj.vy || 0), -(proj.vx || 1));
        g.projs.push({
          x: proj.x, y: proj.y,
          vx: Math.cos(revA) * sp, vy: Math.sin(revA) * sp,
          r: 10, life: 1.4,
          dmg: Math.max(26, Math.round((proj.dmg || 14) * 2.4)),
          pierce: 1, hitUid: 0, gunId: 2, color: "#fde047",
        });
      }
      onSfx("crit");
      return true;
    }

    function hurtPlayer(dmg) {
      if (g.invuln > 0 || g.phase !== "playing") return;
      const safeDmg = Number.isFinite(dmg) ? Math.max(0, dmg) : 0;
      if (!Number.isFinite(g.hp)) g.hp = 0;
      let incoming = safeDmg * (100 / (100 + g.armor * 9));
      if (g.execStumbleT > 0) incoming *= (ctx.BAL.failedExecVulnMult || 1.35);
      if (ctx.hasRoomCard(4) && g.golemShieldCd <= 0) {
        g.golemShieldCd = 4.5;
        ctx.spawnRing(g.px, g.py, 76, "#94a3b8", 0.3);
        ctx.spawnText(g.px, g.py - g.pz - 52, "GOLEM BLOCK!", "#cbd5e1");
        g.invuln = 0.45;
        if (ctx.hasAegisThorns()) ctx.triggerAegisThorns(g.px, g.py);
        return;
      }
      if (g.roomShieldHp > 0) {
        const absorb = Math.min(g.roomShieldHp, incoming);
        g.roomShieldHp -= absorb;
        incoming -= absorb;
        if (absorb > 0 && ctx.hasAegisThorns()) ctx.triggerAegisThorns(g.px, g.py);
      }
      g.hp = Math.max(0, g.hp - incoming);
      if (g.hp < 0.5) g.hp = 0;
      // Row 51: Emergency auto-sip from Salvage Thermos when critically wounded or hit would be lethal
      if (g.flaskCharges > 0 && g.hp <= g.maxHp * 0.25 && ctx.useFieldFlask) {
        ctx.useFieldFlask(true);
      }
      g.invuln = ctx.BAL.hurtInvuln || 0.42; g.pFlash = 0.22; g.shake = 9;
      onSfx("hurt");
      if (g.hp <= 0) {
        if (triggerPlayerDeath()) return;
      }
      if (ctx.hasRoomCard(14)) ctx.triggerRoomTrap("hurt");
      else if (ctx.hasRoomCard(16) && g.hp < g.maxHp * 0.65) ctx.triggerRoomTrap("low-hp");
    }

    function applyEnemyStun(e, rawDur, optsStun) {
      if (!e || e.hp <= 0) return 0;
      const d = Number(rawDur) || 0;
      if (d <= 0) return 0;
      const o = optsStun || {};
      if (ctx.isBossKind(e.kind)) {
        if ((e.bossPoiseT || 0) > 0) {
          if ((e.poiseTxtCd || 0) <= 0 && !o.silent) {
            e.poiseTxtCd = 0.7;
            ctx.spawnText(e.x, e.y - e.radius - 26, "POISE!", "#fbbf24");
          }
          return 0;
        }
        const count = e.bossStunCount || 0;
        if (count >= 3) {
          e.bossPoiseT = 3.0;
          e.bossStunCount = 0;
          e.bossStunDecayT = 0;
          if (!o.silent) ctx.spawnText(e.x, e.y - e.radius - 30, "UNSTOPPABLE!", "#f97316");
          return 0;
        }
        const scaled = Math.min(0.55, d * 0.35 * Math.pow(0.5, count));
        if (scaled < 0.08) return 0;
        e.stunT = Math.max(e.stunT || 0, scaled);
        e.bossStunCount = count + 1;
        e.bossStunDecayT = 4.5;
        return scaled;
      }
      e.stunT = Math.max(e.stunT || 0, d);
      return d;
    }

    function damageEnemy(e, raw, kb, kbAng, label, fromBlink, srcX = g.px, srcY = g.py, isPlunge = false, allowChain = true) {
      if (!e || e.hp <= 0 || e.spawnT > 0) return;
      if (e.dashOnly && !fromBlink && ctx.hasMechanic("blink")) {
        ctx.spawnParts(e.x, e.y, "#67e8f9", 3, 120, e.z || 0);
        if ((e.deflectTxtCd || 0) <= 0) {
          e.deflectTxtCd = 0.65;
          ctx.spawnText(e.x, e.y, "DASH ONLY!", "#67e8f9", (e.z || 0) + 34);
          onSfx("scrap");
        }
        return;
      }
      const isCrit = randInt(100) < ctx.sumGearCrit();
      let d = (Number.isFinite(raw) ? Math.max(0, raw) : 0) * (isCrit ? 1.65 : 1);
      let tag = label;
      let ax = e.x - srcX, ay = e.y - srcY;
      const al = Math.hypot(ax, ay);
      let backstab = false, guarded = false;
      if (al > 1) {
        ax /= al; ay /= al;
        const dotFace = ax * Math.cos(e.facingAng) + ay * Math.sin(e.facingAng);
        if (dotFace > 0.35) {
          backstab = true; d *= ((g.bladeLvl || 1) >= 9 ? 1.73 : 1.55); g.backstabs += 1;
          if (e.hasShield && e.shieldBrokenT <= 0) e.shieldBrokenT = 2.6;
          tag = "BACKSTAB!";
        } else if (e.hasShield && e.shieldBrokenT <= 0 && !isPlunge && dotFace < -0.25) {
          guarded = true; d *= 0.45; tag = "GUARDED!";
        }
      }
      if (isPlunge && !guarded) {
        d *= 1.35; applyEnemyStun(e, 1.1);
        if (e.hasShield) e.shieldBrokenT = 2.4;
        g.plungeCrits += 1; tag = "PLUNGE CRIT!";
      }
      // Cryo Shatter Synergy: hitting a Chilled enemy with Execute, Slash, or Crit
      const isHeavyHit = Boolean(fromBlink || isCrit || isPlunge || tag === "BACKSTAB!");
      if (allowChain && e.slowT > 0 && isHeavyHit && (ctx.hasFusion(1) || ctx.getCryoSourceCount() >= 1)) {
        const strongCryo = Boolean(ctx.hasFusion(1) || ctx.getCryoSourceCount() >= 2);
        const elemMult = (g.heroIdx === 3 && ctx.hasHeroTrait()) ? 1.20 : 1.0;
        const shMult = (strongCryo ? 1.65 : 1.30) * ctx.getBranchMasteryMult(0) * elemMult;
        d *= shMult;
        tag = "CRYO SHATTER!";
        if (strongCryo) {
          e.slowT = Math.max(0, e.slowT - 0.8);
          ctx.spawnRing(e.x, e.y, 150, "#67e8f9", 0.34);
          const novaDmg = Math.round(28 * (1 + (g.floorNum - 1) * 0.24) * ctx.getBranchMasteryMult(0));
          for (const o of g.enemies.slice()) {
            if (o && o !== e && o.hp > 0 && o.spawnT <= 0 && Math.hypot(o.x - e.x, o.y - e.y) < 150 + o.radius) {
              o.slowT = 2.6;
              o.exposedT = 4.0;
              damageEnemy(o, novaDmg, 160, Math.atan2(o.y - e.y, o.x - e.x), "SHATTER!", false, e.x, e.y, false, false);
            }
          }
        }
      }
      // Solar Flare Fuel on Rail Lance Crits
      if (allowChain && isCrit && ctx.currentGunId() === 3 && ctx.getSolarSourceCount() >= 1) {
        ctx.applyBurnStack(e, 1);
      }
      if (e.kind === 10 && g.cores.some((c) => c.hp > 0)) d *= 0.35;
      if (ctx.getCodexDamageMult) d *= ctx.getCodexDamageMult(e.kind);
      if (kb > 0 && g.techs[6]) kb *= 1.75;

      if (!Number.isFinite(d)) d = 0;
      e.hp -= d; e.hitFlash = 0.1;
      if (d > 0 && (isCrit || isPlunge || backstab || (g.slashFinisher && g.slashT > 0))) {
        triggerHitstop(0.042);
        g.shake = Math.max(g.shake || 0, isPlunge ? 8 : 5);
        g.shakeT = Math.max(g.shakeT || 0, 0.14);
        ctx.spawnParts(e.x, e.y, backstab ? "#facc15" : "#38bdf8", 8, 225, e.isFlying ? (e.z || 0) : 0);
      }
      if (opts && typeof opts.onEnemyHit === "function" && d > 0) {
        opts.onEnemyHit({ enemyUid: e.uid, enemyIdx: g.enemies.indexOf(e), dmg: d, fromBlink: Boolean(fromBlink), px: g.px, py: g.py });
      }
      if (kb > 0 && !guarded) {
        const res = ctx.isBossKind(e.kind) ? 0.15 : (e.kind === 1 ? 0.42 : 1);
        e.kbX += Math.cos(kbAng) * kb * res; e.kbY += Math.sin(kbAng) * kb * res;
      }
      const txt = tag ? ((tag === "TNT!" || tag === "ARMOR RESIST!" || tag === "SHIELD CRACKED!") ? `${tag} ${Math.round(d)}` : tag) : (isCrit ? `${Math.round(d)}!` : `${Math.round(d)}`);
      ctx.spawnText(e.x, e.y - e.radius - 14, txt, backstab ? "#facc15" : (guarded ? "#94a3b8" : ((tag || isCrit) ? "#38bdf8" : "#f8fafc")));

      if (e.kind === 10 && e.hp > 0 && e.bossPhase === 1 && e.hp / e.maxHp <= 0.65) {
        e.bossPhase = 2; g.shake = 12; g.shakeT = Math.max(g.shakeT || 0, 0.28); triggerHitstop(0.065);
        director.triggerKillCam(e.x, e.y, { label: "PHASE 2 BREAK!", accent: "#f97316", dur: 0.42 });
        g.cores = [0, 1, 2, 3].map((c) => ({ x: e.x, y: e.y, hp: 260 * DANGER_HP[g.danger], maxHp: 260 * DANGER_HP[g.danger], angOff: c * (PI * 0.5), hitFlash: 0 }));
        if (ctx.hasRoomCard(17)) ctx.triggerRoomTrap("boss-p2");
        ctx.setBanner("PHASE 2: SHATTER ALL 4 TACTICAL PYLONS!", 2.8); onSfx("bossPhase");
      } else if (e.kind === 10 && e.hp > 0 && e.bossPhase === 2 && e.hp / e.maxHp <= 0.3) {
        e.bossPhase = 3; e.speed *= 1.24; g.shake = 16; g.shakeT = Math.max(g.shakeT || 0, 0.32); triggerHitstop(0.075);
        director.triggerKillCam(e.x, e.y, { label: "OVERDRIVE!", accent: "#facc15", dur: 0.46 });
        ctx.setBanner("PHASE 3: GRANDMASTER OVERDRIVE!", 2.4); onSfx("bossPhase");
      }

      if (e.hp <= 0) {
        e.hp = 0; g.kills += 1; g.combo = Math.min(5, g.combo + 1);
        if (ctx.stampDecal) ctx.stampDecal(e._sbPack && e._sbPack.family !== "mech" ? "impact" : "oil", e.x, e.y, { radius: ctx.isBossKind(e.kind) ? 58 : 34 });
        if (ctx.recordEnemyKill) ctx.recordEnemyKill(e.kind);
        if (g.earnedBlink && ctx.hasMechanic("blink") && g.blinkCharges < g.blinkMaxCharges) {
          g.blinkCharges += 1; g.blinkRechargeT = ctx.getBlinkRechargeDur();
          ctx.spawnText(g.px, g.py - 68, "+1 BLINK", "#67e8f9");
        }
        if (g.combo > g.maxCombo) g.maxCombo = g.combo;
        g.comboT = 3.5;
        g.score += (e.kind === 10 ? 8000 : (ctx.isBossKind(e.kind) ? 1800 : 120)) * g.combo;
        if (ctx.gainHeroXp) {
          const xpKill = ctx.isBossKind(e.kind) ? 120 : (e.isElite ? 28 : 14);
          ctx.gainHeroXp(xpKill, ctx.isBossKind(e.kind) ? "WARDEN SLAIN" : "COMBAT");
        }
        // Row 51: Active sustain — stylish kills drop Momentum Med-Cells (cap 2/room) & charge Salvage Thermos
        const isStylishKill = Boolean(backstab || isPlunge || (g.slashFinisher && g.slashT > 0) || label === "WALL SLAM!" || label === "DOMINO SLAM!" || label === "AERIAL CLASH!" || (g.swingKillCount || 0) >= 1);
        const rmKill = ctx.curRoom();
        if (isStylishKill && rmKill && (rmKill.medCellsDropped || 0) < 2 && g.hp < g.maxHp * 0.92) {
          rmKill.medCellsDropped = (rmKill.medCellsDropped || 0) + 1;
          ctx.spawnPickup(e.x, e.y, 1, Math.round(9 + Math.min(6, g.floorNum * 0.6)));
          ctx.spawnText(e.x, e.y - e.radius - 26, "MED-CELL!", "#6ee7b7");
        }
        if (ctx.addFlaskCharge) {
          if (backstab || isPlunge || label === "WALL SLAM!" || label === "DOMINO SLAM!" || label === "AERIAL CLASH!") ctx.addFlaskCharge(22);
          else if (fromBlink) ctx.addFlaskCharge(18);
          else if (g.slashFinisher && g.slashT > 0) ctx.addFlaskCharge(14);
        }
        // Fractional scrap accumulator: trash mobs drip partial gold so dense rooms never flood the purse
        const ECd = ctx.BAL.economy || {};
        const goldFloorMult = ctx.isBossKind(e.kind) ? 1 : Math.pow(ECd.enemyGoldFloorMult || 1, Math.max(0, g.floorNum - 1));
        g.goldFrac = (g.goldFrac || 0) + (e.gold || 0) * goldFloorMult * (1 + ctx.getGoldFindPct() / 100);
        const gdrop = Math.floor(g.goldFrac + 1e-6);
        g.goldFrac = Math.max(0, g.goldFrac - gdrop);
        if (fromBlink) {
          ctx.spawnBloodBurst(e.x, e.y, e.kind === 10 ? 28 : 14, 240, e.isFlying ? (e.z || 0) : 0);
        }
        ctx.spawnParts(e.x, e.y, fromBlink ? "#38bdf8" : "#f97316", e.kind == 10 ? 48 : 12, 230);
        if (gdrop > 0) ctx.spawnPickup(e.x, e.y, 0, gdrop);
        g.swingKillCount = (g.swingKillCount || 0) + 1;
        g.swingKillResetT = 0.55;
        if (g.swingKillCount === 2) {
          triggerHitstop(0.048);
          director.triggerKillCam(e.x, e.y, { label: "MULTI-KILL!", accent: "#fde047", dur: 0.34 });
        } else if (ctx.isBossKind(e.kind)) {
          triggerHitstop(0.098);
          g.shake = Math.max(g.shake || 0, 18);
          g.shakeT = Math.max(g.shakeT || 0, 0.38);
          ctx.spawnRing(e.x, e.y, 265, "#facc15", 0.62, 0);
          ctx.spawnRing(e.x, e.y, 195, "#f97316", 0.50, 0);
          ctx.spawnRing(e.x, e.y, 132, "#38bdf8", 0.40, 0);
          ctx.spawnParts(e.x, e.y, "#fde047", 36, 360, 12);
          ctx.spawnParts(e.x, e.y, "#f97316", 24, 290, 8);
          ctx.spawnParts(e.x, e.y, "#38bdf8", 16, 240, 14);
          const bossShort = e.name ? String(e.name).replace(/\s+0?\d+$/, "").toUpperCase() : "BOSS";
          director.triggerKillCam(e.x, e.y, { label: bossShort + " DOWN!", accent: "#38bdf8", dur: 0.48 });
        } else if (fromBlink) {
          triggerHitstop(0.048);
          ctx.spawnRing(e.x, e.y, 138, "#ef4444", 0.36, e.isFlying ? (e.z || 0) : 0, true);
          ctx.spawnRing(e.x, e.y, 88, "#facc15", 0.28, e.isFlying ? (e.z || 0) : 0);
          ctx.spawnParts(e.x, e.y, "#fde047", 12, 260, e.isFlying ? (e.z || 0) : 0);
        }
        if (fromBlink) {
          g.blinkKills += 1;
          g.blinkChain += 1;
          g.blinkChainT = 3.2;
          if (g.blinkChain >= 2) {
            g.blinkChainKills += 1;
            ctx.spawnText(e.x, e.y - e.radius - 36, `CHAIN x${g.blinkChain}!`, "#facc15");
          }
          ctx.gainBlinkXp(2);
          g.hp = Math.min(g.maxHp, g.hp + ctx.BAL.execKillHeal + ctx.sumGearLifesteal());
          if (g.techs[2] || g.techs[3] || ctx.hasFusion(0)) {
            g.blinkCharges = g.blinkMaxCharges;
            g.blinkRechargeT = 0;
          } else {
            g.blinkCharges = Math.min(g.blinkMaxCharges, g.blinkCharges + 1);
          }
          // Phantom T4: Reaper's Mark auto-Exposes nearest foe within 260px on Execute kill
          if (g.techs[3]) {
            let best = null, bd = 260;
            for (const o of g.enemies) {
              if (o !== e && o.hp > 0 && o.spawnT <= 0) {
                const od = Math.hypot(o.x - e.x, o.y - e.y);
                if (od < bd) { bd = od; best = o; }
              }
            }
            if (best) best.exposedT = 4.0;
          }
          if (allowChain && g.blinkLvl >= 3) {
            const chainR = g.blinkLvl >= 7 ? 176 : 130;
            ctx.spawnRing(e.x, e.y, chainR, "#38bdf8", 0.32);
            const chDmg = Math.round(28 * (1 + (g.floorNum - 1) * 0.18) * ctx.getBranchMasteryMult(0));
            for (const o of g.enemies.slice()) {
              if (o && o !== e && o.hp > 0 && o.spawnT <= 0 && Math.hypot(o.x - e.x, o.y - e.y) < chainR) {
                damageEnemy(o, chDmg, 180, Math.atan2(o.y - e.y, o.x - e.x), "CHAIN!", false, e.x, e.y, false, false);
              }
            }
          }
        }
        if (ctx.onVariantEnemyDeath) ctx.onVariantEnemyDeath(e, fromBlink);
        if (e.isVip && ctx.curRoom().objType === OBJ_VIP && !ctx.curRoom().cleared) {
          ctx.completeRoomObjective(ctx.curRoom(), OBJ_VIP);
        }
        if (e.kind >= 7 && e.kind <= 9) {
          const rmBoss = ctx.curRoom();
          g.bossDefeatedFloor = true; rmBoss.cleared = true; g.eprojs = []; g.shocks = [];
          g.bossesDefeatedRun = (g.bossesDefeatedRun || 0) + 1;
          if (g.progression) g.progression.seasonBossesSlain = (g.progression.seasonBossesSlain || 0) + 1;
          let unlockTxt = "";
          if (!g.demoMode && g.progression) {
            const prevRunUl = g.runBossUnlockLevel || 0;
            g.runBossUnlockLevel = Math.max(prevRunUl, Math.min(9, g.floorNum));
            const prevCleared = g.progression.highestBossCleared || 0;
            if (g.floorNum > prevCleared) {
              g.progression.highestBossCleared = Math.min(10, g.floorNum);
            }
            if (g.deckMode === "season" && g.runBossUnlockLevel > prevRunUl) {
              ctx.syncComplexityTier();
              const ms = getMilestoneForLevel(Math.min(9, g.floorNum));
              if (ms) {
                g.recentUnlock = {
                  level: ms.level, id: ms.id, name: ms.name,
                  unlockSummary: ms.unlockSummary, grindTip: ms.grindTip, timer: 6.5,
                };
                unlockTxt = "UNLOCKED: " + ms.name.toUpperCase() + "! ";
              }
              if (g.floorNum === 4 && g.progression.seasonDeck.length === 0) {
                g.pendingBossUnlockDraft = true;
              }
              if (g.floorNum === 5) {
                g.skillPts += 2;
              }
              // Row 10: queue mechanic unlock story briefing for post-boss playback
              if (g.floorNum >= 2 && g.floorNum <= 6) {
                const briefId = 10 + g.floorNum;
                if (!g.pendingCutsceneQueue) g.pendingCutsceneQueue = [];
                if (g.pendingCutsceneQueue.indexOf(briefId) < 0) g.pendingCutsceneQueue.push(briefId);
              }
            } else {
              ctx.syncComplexityTier();
            }
            if (ctx.checkStoryHeroUnlocks) ctx.checkStoryHeroUnlocks("boss", g.floorNum);
            ctx.notifyProgression();
          }
          rmBoss.bossDefeated = true;
          rmBoss.bossDrop = { active: true, claimed: false, x: ROOM_W * 0.38, y: ROOM_H * 0.5, powerupId: (g.floorNum - 1) % FLOOR_POWERUPS.length };
          if (g.floorNum < MAX_FLOORS) {
            rmBoss.portal = { active: true, x: ROOM_W * 0.62, y: ROOM_H * 0.5, targetFloor: g.floorNum + 1 };
            ctx.spawnRing(rmBoss.portal.x, rmBoss.portal.y, 175, "#38bdf8", 0.60, 0);
            ctx.spawnRing(rmBoss.portal.x, rmBoss.portal.y, 118, "#facc15", 0.48, 0);
            ctx.spawnParts(rmBoss.portal.x, rmBoss.portal.y, "#67e8f9", 24, 230, 14);
          }
          ctx.spawnRing(rmBoss.bossDrop.x, rmBoss.bossDrop.y, 130, "#facc15", 0.48);
          if (unlockTxt) {
            ctx.setBanner("BOSS SLAIN! " + unlockTxt + "CLAIM PEDESTAL [A]", 4.8);
          } else {
            ctx.setBanner((g.deckMode === "season" && ctx.hasMechanic("deck")) ? "BOSS SLAIN! +1 SEASON CARD DRAFT EARNED! WALK TO PEDESTAL [A]" : "BOSS DEFEATED! WALK TO PEDESTAL [A] FOR LOOT & PORTAL!", 4.2);
          }
          onSfx("levelUp");
        } else if (e.kind === 10) {
          g.strategistDefeated = true; ctx.curRoom().cleared = true; g.cores = []; g.eprojs = []; g.shocks = [];
          g.bossesDefeatedRun = (g.bossesDefeatedRun || 0) + 1;
          if (g.progression) {
            g.progression.seasonBossesSlain = (g.progression.seasonBossesSlain || 0) + 1;
            if (!g.demoMode) {
              g.runBossUnlockLevel = 9;
              if ((g.progression.highestBossCleared || 0) < 10) {
                g.progression.highestBossCleared = 10;
              }
            }
          }
          g.menuSel = 0;
          if (ctx.checkStoryHeroUnlocks) ctx.checkStoryHeroUnlocks("victory", g.floorNum);
          ctx.recordRoundEnded(true);
          if (!g.demoMode && !opts.skipCutscenes) {
            ctx.startCutscene(4, "victory", false);
          } else {
            ctx.setPhase("victory");
          }
          onSfx("victory");
        }
      }
      if (e.hp <= 0 && e._sbPack && !e._ecoDead) {
        e._ecoDead = true; e._ecoDeadT = 0; e._ecoMood = "KO"; e._ecoMoodCol = "#f43f5e"; e._ecoAnimState = "death";
        e.vx = 0; e.vy = 0;
      }
      compactInPlace(g.enemies, (x) => x.hp > 0 || Boolean(x._sbPack && x._ecoDead && (x._ecoDeadT || 0) < 1.5));
    }

    function detonateTnt(c) {
      const idx = g.crates.indexOf(c);
      if (idx < 0) return;
      const R = 210;
      g.crates.splice(idx, 1); g.tntDetonations += 1; g.cratesSmashed += 1; g.shake = 18; g.hitstop = 0.055;
      if (ctx.stampDecal) ctx.stampDecal("scorch", c.x, c.y, { radius: 76, alpha: 0.66 });
      ctx.spawnRing(c.x, c.y, R, "#f97316", 0.45); ctx.spawnParts(c.x, c.y, "#fb923c", 28, 320);
      ctx.spawnText(c.x, c.y - 28, "BOOM!", "#facc15"); onSfx("explosion");
      for (const e of [...g.enemies]) if (e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - c.x, e.y - c.y) < R + e.radius) {
        const isBoss = ctx.isBossKind(e.kind);
        const tntDmg = isBoss ? Math.min(125, Math.round(e.maxHp * 0.22)) : 260;
        let tntTag = "TNT!";
        if (isBoss) {
          if (e.hasShield && e.shieldBrokenT <= 0) {
            e.shieldBrokenT = 3.2;
            tntTag = "SHIELD CRACKED!";
          } else {
            tntTag = "ARMOR RESIST!";
          }
          e.exposedT = Math.max(e.exposedT || 0, 3.0);
        }
        damageEnemy(e, tntDmg, isBoss ? 220 : 520, Math.atan2(e.y - c.y, e.x - c.x), tntTag, false, c.x, c.y, false);
      }
      // Rows 21 & 24: explosive barrels are high-risk/high-reward — face-tanking deals lethal self-damage!
      if (g.phase === "playing" && (g.blinkFlashT || 0) <= 0.05) {
        const pDist = Math.hypot(g.px - c.x, g.py - c.y);
        if (pDist < R + 18 && g.pz < 95) {
          const pointBlank = pDist < 95;
          const falloff = clamp(1 - (pDist / (R + 18)) * 0.55, 0.45, 1.0);
          const selfRaw = pointBlank
            ? Math.round(Math.max(g.maxHp * 1.15, 110))
            : Math.round(g.maxHp * 0.65 * falloff);
          const prevInv = g.invuln;
          g.invuln = 0;
          hurtPlayer(selfRaw);
          if (g.phase === "playing") {
            const pAng = Math.atan2(g.py - c.y, g.px - c.x);
            g.pvx += Math.cos(pAng) * (pointBlank ? 480 : 320);
            g.pvy += Math.sin(pAng) * (pointBlank ? 480 : 320);
            g.invuln = Math.max(g.invuln, prevInv > 0 ? prevInv : 0.42);
            ctx.spawnText(g.px, g.py - g.pz - 56, pointBlank ? "POINT-BLANK!" : "SELF-BLAST!", "#ef4444");
          }
        }
      }
    }
    function hitCrate(c) {
      if (!c) return;
      c.hitFlash = 0.12;
      if (c.kind === CRATE_GOLD) {
        const curRmCrate = ctx.curRoom ? ctx.curRoom() : null;
        if (ctx.markPrologueCrateOpened && (c.crateId || (curRmCrate && curRmCrate.isPrologue))) {
          ctx.markPrologueCrateOpened(c, curRmCrate);
        }
        const idx = g.crates.indexOf(c); if (idx >= 0) g.crates.splice(idx, 1);
        if (ctx.stampDecal) ctx.stampDecal("splinter", c.x, c.y, { angle: randInt(628) / 100, radius: 28 });
        g.cratesSmashed += 1; ctx.spawnParts(c.x, c.y, "#d99b52", 12, 180); const ECc = ctx.BAL.economy || {}; ctx.spawnPickup(c.x, c.y, 0, (ECc.goldCrateMin != null ? ECc.goldCrateMin : 5) + randInt(ECc.goldCrateSpread || 5));
        if (ctx.gainHeroXp) ctx.gainHeroXp(5, "SALVAGE");
        if (ctx.addFlaskCharge) ctx.addFlaskCharge(8);
        if (randInt(100) < 10) {
          const dropIt = ctx.rollGear(-1, g.floorNum, RAR_COMMON);
          if (ctx.spawnGroundLoot) ctx.spawnGroundLoot(dropIt, c.x, c.y); else ctx.addGearToBag(dropIt);
        }
        else if (randInt(100) < (g.hp < g.maxHp * 0.85 ? 38 : 25)) ctx.spawnPickup(c.x + 12, c.y, 1, 14);
        onSfx("scrap");
      } else if (c.kind === CRATE_TNT) {
        // Row 29: freshly armed barrels have a brief grace window so arming never self-detonates
        if ((c.armGraceT || 0) > 0) return;
        // Row 24: swinging/hitting an unarmed barrel directly detonates it IMMEDIATELY
        detonateTnt(c);
      }
    }

    function updateBlinkTarget() {
      const rm = ctx.curRoom();
      const maxR = ctx.getBlinkRange();
      const moveMag = Math.hypot(g.moveX, g.moveY);
      let ax, ay;
      if (moveMag > 0.15) {
        ax = g.moveX;
        ay = g.moveY;
      } else if (g.aimActive && Math.hypot(g.aimX, g.aimY) > 0.15) {
        ax = g.aimX;
        ay = g.aimY;
      } else {
        ax = Math.cos(g.pAngle);
        ay = Math.sin(g.pAngle);
      }
      let len = Math.hypot(ax, ay); if (len < 0.05) { ax = Math.cos(g.pAngle); ay = Math.sin(g.pAngle); len = 1; }
      ax /= len; ay /= len;
      // Row 62: Precision Fold (Phantom Tech T2, g.techs[1]) enables variable-distance Blink via stick deflection
      const varActive = Boolean(g.techs && g.techs[1]);
      let desiredR = maxR;
      if (varActive && moveMag > 0.15) {
        const stickFrac = clamp((moveMag - 0.15) / 0.85, 0, 1);
        desiredR = maxR * (0.28 + 0.72 * stickFrac);
      }
      g.blinkVariableActive = varActive;
      g.blinkDesiredR = desiredR;
      const pt = { x: clamp(g.px + ax * desiredR, WALL_T + 34, ROOM_W - WALL_T - 34), y: clamp(g.py + ay * desiredR, WALL_T + 34, ROOM_H - WALL_T - 34) };
      g.blinkSnapUid = 0;
      g.blinkSnapAnchorIdx = -1;
      let bestD = 9999;
      let nearestGroundDist = 9999;
      for (const e of g.enemies) {
        if (e.hp <= 0 || e.spawnT > 0) continue;
        const vx = e.x - g.px, vy = e.y - g.py, d = Math.hypot(vx, vy);
        if (!e.isFlying && d < nearestGroundDist) nearestGroundDist = d;
        const effMax = e.isFlying ? maxR + 78 : maxR + 56;
        const minDot = e.isFlying ? 0.54 : 0.62;
        if (d > effMax || d < 0.01) continue;
        if (varActive && moveMag > 0.15 && Math.abs(d - desiredR) > 95) continue;
        const align = d < 8 ? 1.0 : (vx * ax + vy * ay) / d;
        if (align > minDot && d < bestD) {
          bestD = d;
          const behind = e.hasShield ? e.radius + 26 : 0;
          pt.x = clamp(e.x + Math.cos(e.facingAng + PI) * behind, WALL_T + 34, ROOM_W - WALL_T - 34);
          pt.y = clamp(e.y + Math.sin(e.facingAng + PI) * behind, WALL_T + 34, ROOM_H - WALL_T - 34);
          g.blinkSnapUid = e.uid;
        }
      }
      if (g.blinkSnapUid === 0 && rm.skyAnchors && rm.skyAnchors.length > 0) {
        const airborne = (g.airHeight || 0) > 10 || g.pz > 24;
        const allowGroundSnap = airborne || nearestGroundDist > 130;
        if (allowGroundSnap) {
          let bestAD = 9999;
          let pickAi = -1;
          if (g.hoverSkyAnchorIdx >= 0 && rm.skyAnchors[g.hoverSkyAnchorIdx] && rm.skyAnchors[g.hoverSkyAnchorIdx].cooldown <= 0) {
            pickAi = g.hoverSkyAnchorIdx;
          }
          if (pickAi < 0) {
            const reqDot = airborne ? 0.32 : 0.72;
            for (let ai = 0; ai < rm.skyAnchors.length; ai += 1) {
              const anc = rm.skyAnchors[ai];
              if (!anc || anc.cooldown > 0) continue;
              const vx = anc.x - g.px, vy = anc.y - g.py, d = Math.hypot(vx, vy);
              if (d > maxR + 120 || d < 12) continue;
              if (Math.abs(anc.z - g.pz) > 240) continue;
              if ((vx * ax + vy * ay) / d > reqDot && d < bestAD) {
                bestAD = d;
                pickAi = ai;
              }
            }
          }
          if (pickAi >= 0) {
            const anc = rm.skyAnchors[pickAi];
            pt.x = anc.x;
            pt.y = anc.y;
            g.blinkTz = anc.z;
            g.blinkSnapAnchorIdx = pickAi;
          }
        }
      }
      ctx.resolvePillarPush(rm, pt, 28);
      if (ctx.clampBlinkToVision) ctx.clampBlinkToVision(rm, g.px, g.py, pt, g.pz, 24);
      g.blinkTx = pt.x; g.blinkTy = pt.y;
      if (g.blinkSnapAnchorIdx < 0) {
        const snapFoe = g.blinkSnapUid ? g.enemies.find((e) => e.uid === g.blinkSnapUid && e.isFlying) : null;
        if (snapFoe) {
          g.blinkTz = Math.max(0, snapFoe.z || 0);
        } else {
          const probeZ = g.pz > 6 ? Math.max(g.pz + 42, 80) : Math.max(g.pz + 20, 72);
          const tz = ctx.groundZAt(rm, pt.x, pt.y, probeZ);
          g.blinkTz = g.pz > 6 ? Math.max(g.pz, tz) : tz;
        }
      }
    }

    ctx.triggerHitstop = triggerHitstop; ctx.isParryWindowActive = isParryWindowActive; ctx.tryParry = tryParry; ctx.triggerPlayerDeath = triggerPlayerDeath; ctx.hurtPlayer = hurtPlayer; ctx.applyEnemyStun = applyEnemyStun; ctx.damageEnemy = damageEnemy; ctx.detonateTnt = detonateTnt; ctx.hitCrate = hitCrate; ctx.updateBlinkTarget = updateBlinkTarget;
  };
});
