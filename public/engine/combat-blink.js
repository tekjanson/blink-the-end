(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.combatBlink = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  return function attach_combatBlink(ctx) {
    const { g, content, opts, director, paperMathMod, paperDirMod, PI, clamp, makeRng, compactInPlace, onSfx, onLoreUnlock, onCutsceneSeen, onProgressionChange } = ctx;
    const { ROOM_W, ROOM_H, WALL_T, ROOM_COMBAT, ROOM_SHRINE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, RAR_COMMON, RAR_RARE, RAR_EPIC, EVO_COLORS, RARITY_NAMES } = content;
    const { randInt } = ctx;
    function completeRoomObjective(rm, objType) {
      if (!rm || rm.cleared) return;
      const EC = ctx.BAL.economy || {};
      const clearG = EC.roomClearGold != null ? EC.roomClearGold : 6;
      rm.cleared = true; rm.objDone = true; rm.wavesLeft = 0;
      g.roomsCleared += 1; g.gold += clearG; g.totalGoldEarned += clearG;
      if (rm.type === ROOM_COMBAT) g.hp = Math.min(g.maxHp, g.hp + ctx.BAL.roomClearHeal);
      if (ctx.gainHeroXp) ctx.gainHeroXp(18, "ROOM CLEARED");
      if (ctx.hasMechanic("techForge") && g.roomsCleared % 2 === 0) g.skillPts += 1;
      g.enemies = []; g.eprojs = []; g.shocks = [];
      for (let pi = 0; pi < g.pickups.length; pi += 1) {
        const pk = g.pickups[pi];
        if (!pk) continue;
        pk.vacuum = true;
        pk.vacuumT = 0;
        pk.life = Math.max(pk.life || 0, 1.5);
      }
      let sealBanner = "";
      if (rm.hasSeal && !rm.sealBroken) {
        rm.sealBroken = true;
        g.floorSealsBroken = (g.floorSealsBroken || 0) + 1;
        if (ctx.gainHeroXp) ctx.gainHeroXp(35, "RELAY SEAL BROKEN");
        const sealG = EC.sealGold != null ? EC.sealGold : 10;
        g.gold += sealG; g.totalGoldEarned += sealG;
        const sealGear = ctx.rollGear(-1, g.floorNum, g.floorNum >= 4 ? RAR_RARE : RAR_COMMON);
        if (ctx.spawnGroundLoot) ctx.spawnGroundLoot(sealGear, g.px + 44, g.py - 12);
        else ctx.addGearToBag(sealGear);
        sealBanner = g.floorSealsBroken >= g.floorSealsRequired
          ? "★ ALL RELAY SEALS SHATTERED! BOSS CHAMBER UNSEALED!"
          : ("♦ RELAY SEAL " + String(g.floorSealsBroken) + "/" + String(g.floorSealsRequired) + " SHATTERED! +" + sealG + "G");
        onSfx("levelUp");
      }
      if (rm.isEliteRoom) {
        const eliteG = EC.eliteGold != null ? EC.eliteGold : 12;
        g.gold += eliteG; g.totalGoldEarned += eliteG;
        const minRar = g.floorNum >= 5 ? RAR_EPIC : (g.floorNum >= 2 ? RAR_RARE : RAR_COMMON);
        const eliteGear = ctx.rollGear(-1, g.floorNum, minRar);
        if (ctx.spawnGroundLoot) ctx.spawnGroundLoot(eliteGear, g.px + 42, g.py); else ctx.addGearToBag(eliteGear);
        if (!sealBanner) sealBanner = "★ ELITE GUARDIAN SLAIN! +" + eliteG + "G + " + RARITY_NAMES[minRar] + " DROP!";
      }
      if (sealBanner) ctx.setBanner(sealBanner, 3.0);
      else if (objType === OBJ_KOTH) { g.kothClears += 1; ctx.setBanner("HILL CAPTURED! +" + clearG + "G  DOORS OPEN", 2.2); }
      else if (objType === OBJ_BEACONS) { g.beaconClears += 1; ctx.setBanner("ALL BEACONS ONLINE! +" + clearG + "G  DOORS OPEN", 2.2); }
      else if (objType === OBJ_VIP) { g.vipClears += 1; ctx.setBanner("HVT ELIMINATED! +" + clearG + "G  DOORS OPEN", 2.2); }
      else if (objType === OBJ_SURVIVE) { g.surviveClears += 1; ctx.setBanner("VAULT BREACHED! +" + clearG + "G  DOORS OPEN", 2.2); }
      else if (rm.type === ROOM_SHRINE) {
        rm.rewardTaken = true; g.shrinesCleared += 1; if (ctx.hasMechanic("techForge")) g.skillPts += 1; const shrineG = EC.shrineGold != null ? EC.shrineGold : 8; g.gold += shrineG; g.totalGoldEarned += shrineG;
        const shrineMinRar = g.floorNum >= 4 ? RAR_EPIC : RAR_RARE;
        const shrineGear = ctx.rollGear(-1, g.floorNum, shrineMinRar);
        if (ctx.spawnGroundLoot) ctx.spawnGroundLoot(shrineGear, g.px + 48, g.py); else ctx.addGearToBag(shrineGear);
        ctx.setBanner("SHRINE CONQUERED!" + (ctx.hasMechanic("techForge") ? " +1 TECH PT +" : " +") + " " + RARITY_NAMES[shrineMinRar] + " DROP!", 2.4);
      } else ctx.setBanner("ROOM CLEARED! +" + clearG + "G  DOORS OPEN", 1.8);
      if (randInt(100) < 18 && rm.type !== ROOM_SHRINE && !rm.isEliteRoom) {
        const dropIt = ctx.rollGear(-1, g.floorNum, RAR_COMMON);
        if (ctx.spawnGroundLoot) ctx.spawnGroundLoot(dropIt, g.px - 38, g.py + 22); else ctx.addGearToBag(dropIt);
      }
      ctx.spawnRing(g.px, g.py, 260, sealBanner ? "#22d3ee" : "#facc15", 0.45);
      onSfx("shrine");
    }

    function isBioFusionTarget(e) {
      return Boolean(e && e.hp > 0 && !e._ecoDead && e.spawnT <= 0 && e._sbPack && e._sbPack.id && e._sbPack.family !== "mech" && e._sbPack.family !== "vfx");
    }

    function unfuseBioForm(reasonLabel, ejectX, ejectY) {
      if (!g.bioFusion || !g.bioFusion.active) return false;
      const bf = g.bioFusion;
      g.bioFusion = null;
      const sx = clamp(ejectX != null ? ejectX : g.px, WALL_T + 38, ROOM_W - WALL_T - 38);
      const sy = clamp(ejectY != null ? ejectY : g.py, WALL_T + 38, ROOM_H - WALL_T - 38);
      if (Array.isArray(g.enemies)) {
        g.enemies.push({
          uid: bf.npcUid || (9800 + Math.floor(Math.random() * 1000)),
          kind: 1, x: sx, y: sy, z: 0, vx: 0, vy: 0, vz: 0, kbX: 0, kbY: 0,
          radius: bf.hitRadius || 28, speed: bf.speed || 150, dmg: bf.dmg || 24,
          hp: Math.max(15, bf.hp || 80), maxHp: bf.maxHp || 120,
          spawnT: 0, facingAng: g.pAngle || 0, hitFlash: 0.25, stunT: 0.9,
          _homeX: sx, _homeY: sy, _sbPack: bf.sbPack || { id: bf.packId, label: bf.label, family: bf.family, scaleMult: bf.scaleMult, speedMult: bf.speedMult, jumpVz: bf.jumpVz },
          _ecoMood: "STUN", _ecoAnimState: "hurt",
        });
      }
      ctx.spawnRing(g.px, g.py, 130, "#38bdf8", 0.38, g.pz);
      ctx.spawnRing(g.px, g.py, 95, "#fde047", 0.32, g.pz);
      ctx.spawnParts(g.px, g.py, "#fde047", 18, 220);
      ctx.setBanner(reasonLabel || "⚡ WORMHOLE SEPARATED!", 2.2);
      onSfx("dash");
      if (typeof ctx.onBioFusionChange === "function") ctx.onBioFusionChange(null, bf);
      return true;
    }

    function enterBioFusion(e) {
      if (!isBioFusionTarget(e)) return false;
      const pk = e._sbPack;
      g.enemies = g.enemies.filter((x) => x !== e);
      g.bioFusion = {
        active: true, packId: pk.id, label: pk.label || pk.id, family: pk.family || "quadruped",
        scaleMult: pk.scaleMult || 1.0, heightM: pk.heightM || 1.65, speedMult: pk.speedMult || 1.0, jumpVz: pk.jumpVz || 480,
        hitRadius: e.radius || 28, hp: e.hp, maxHp: e.maxHp || 120, dmg: e.dmg || 26, speed: e.speed || 150,
        npcUid: e.uid, sbPack: pk, timeLeft: 1800, maxDur: 1800,
      };
      g.px = clamp(e.x, WALL_T + 38, ROOM_W - WALL_T - 38);
      g.py = clamp(e.y, WALL_T + 38, ROOM_H - WALL_T - 38);
      g.invuln = Math.max(g.invuln, 0.85);
      g.shake = 12; g.hitstop = 0.06; g.blinkFlashT = 0.32;
      ctx.spawnRing(g.px, g.py, 165, "#fde047", 0.45, g.pz);
      ctx.spawnRing(g.px, g.py, 120, "#38bdf8", 0.38, g.pz);
      ctx.spawnParts(g.px, g.py, "#fde047", 28, 280);
      ctx.setBanner("⚡ WORMHOLE FUSION: " + String(g.bioFusion.label).toUpperCase() + "! [30:00] — BLINK TO SEPARATE", 3.6);
      onSfx("levelUp");
      if (typeof ctx.onBioFusionChange === "function") ctx.onBioFusionChange(g.bioFusion, null);
      return true;
    }

    function executeBlink(freeBlink = false) {
      if (!ctx.hasMechanic("blink")) return false;
      const canExecute = ctx.hasMechanic("blinkExec") || ctx.hasMechanic("blinkExecute");
      if (!canExecute && !g._starterBlinkDashed) {
        g._starterBlinkDashed = true;
        ctx.spawnText(g.px, g.py - g.pz - 52, "STARTER BLINK DASH!", "#38bdf8");
      }
      if (g.bioFusion && g.bioFusion.active) {
        ctx.updateBlinkTarget();
        const oxF = g.px, oyF = g.py, ozF = g.pz;
        const txF = g.blinkTx, tyF = g.blinkTy;
        for (let s = 0; s < 4; s += 1) ctx.spawnGhost(oxF + (txF - oxF) * (s / 4), oyF + (tyF - oyF) * (s / 4), ozF, "#fde047");
        g.px = txF; g.py = tyF;
        g.invuln = Math.max(g.invuln, 0.55);
        g.blinkFlashT = 0.26;
        unfuseBioForm("⚡ WORMHOLE SEPARATED!", oxF, oyF);
        return true;
      }
      const qteTriggered = g.qte.active;
      const isFree = Boolean(freeBlink || qteTriggered);
      if (!isFree && g.blinkCharges <= 0) return false;
      if (qteTriggered) {
        const src = g.enemies.find((e) => e.uid === g.qte.srcUid && e.hp > 0 && e.spawnT <= 0);
        g.qte.active = false;
        g.qteCounters += 1;
        g.freeQteBlinks += 1;
        if (src) {
          g.aimActive = true;
          g.aimX = src.x - g.px;
          g.aimY = src.y - g.py;
        }
        ctx.spawnText(g.px, g.py - g.pz - 56, "FREE COUNTER BLINK!", "#facc15");
      }
      ctx.updateBlinkTarget();
      const rmNowBlink = ctx.curRoom();
      const ox = g.px, oy = g.py, oz = g.pz, tx = g.blinkTx, ty = g.blinkTy;
      if ((g.parryCd || 0) <= 0) {
        g.parryWindowT = Math.max(g.parryWindowT || 0, 0.22);
        let parriedOnBlink = false;
        for (let pi = g.eprojs.length - 1; pi >= 0; pi -= 1) {
          const ep = g.eprojs[pi];
          if (ep && Math.hypot(ep.x - ox, ep.y - oy) < 58 && oz < 48 && ctx.tryParry && ctx.tryParry(null, ep)) {
            g.eprojs.splice(pi, 1);
            parriedOnBlink = true;
            break;
          }
        }
        if (!parriedOnBlink) {
          for (let ei = 0; ei < g.enemies.length; ei += 1) {
            const ae = g.enemies[ei];
            if (!ae || ae.hp <= 0 || ae.spawnT > 0) continue;
            const threatening = (ae.windupT || 0) > 0 || (ae.chargeT || 0) > 0 || (ae.telegraphT || 0) > 0 || ae.flyState === "dashing" || ae.flyState === "diving" || ae.flyState === "dash_windup" || ae.flyState === "dive_windup";
            if (threatening && Math.hypot(ae.x - ox, ae.y - oy) < ae.radius + 64 && ctx.tryParry && ctx.tryParry(ae, null)) {
              break;
            }
          }
        }
      }
      const startGz = ctx.groundZAt(rmNowBlink, ox, oy, oz);
      if (g.blinkSnapAnchorIdx >= 0 && rmNowBlink.skyAnchors && rmNowBlink.skyAnchors[g.blinkSnapAnchorIdx] && rmNowBlink.skyAnchors[g.blinkSnapAnchorIdx].cooldown <= 0) {
        const anc = rmNowBlink.skyAnchors[g.blinkSnapAnchorIdx];
        g.habitBlinks += 1;
        for (let s = 0; s < 5; s += 1) {
          ctx.spawnGhost(ox + (anc.x - ox) * (s / 5), oy + (anc.y - oy) * (s / 5), oz + (anc.z - oz) * (s / 5), "#38bdf8");
        }
        // Trail Expose along the slingshot zip line
        const sdx = anc.x - ox, sdy = anc.y - oy, slen2 = sdx * sdx + sdy * sdy;
        for (let ei = 0; ei < g.enemies.length; ei += 1) {
          const foe = g.enemies[ei];
          if (!foe || foe.hp <= 0 || foe.spawnT > 0) continue;
          const u = slen2 > 1 ? clamp(((foe.x - ox) * sdx + (foe.y - oy) * sdy) / slen2, 0, 1) : 0;
          const cxT = ox + u * sdx, cyT = oy + u * sdy;
          if (Math.hypot(foe.x - cxT, foe.y - cyT) <= 155 + foe.radius) {
            foe.exposedT = Math.max(foe.exposedT, 4.5);
            if (ctx.applyEnemyStun) ctx.applyEnemyStun(foe, 0.35); else foe.stunT = Math.max(foe.stunT, 0.35);
            ctx.spawnRing(foe.x, foe.y, 70, "#67e8f9", 0.28, 0);
          }
        }
        // Slingshot impulse from player stick, else anchor's forward bias, else facing angle
        const mMag = Math.hypot(g.moveX, g.moveY);
        let ldx = Math.cos(g.pAngle), ldy = Math.sin(g.pAngle);
        if (mMag > 0.15) { ldx = g.moveX / mMag; ldy = g.moveY / mMag; }
        else if (typeof anc.nextX === "number" && typeof anc.nextY === "number") {
          const ndx = anc.nextX - anc.x, ndy = anc.nextY - anc.y, ndl = Math.hypot(ndx, ndy);
          if (ndl > 1) { ldx = ndx / ndl; ldy = ndy / ndl; }
        }
        g.px = anc.x; g.py = anc.y; g.pz = anc.z;
        g.pvx = ldx * 520; g.pvy = ldy * 380; g.pvz = 520;
        g.skyGlideGraceT = 0.44;
        g.skyChargeT = 4.0;
        g.groundCampT = 0;
        g.groundZ = ctx.groundZAt(rmNowBlink, g.px, g.py, g.pz);
        g.airHeight = Math.max(0, g.pz - g.groundZ);
        g.onGround = false;
        g.invuln = Math.max(g.invuln, 0.26);
        g.blinkFlashT = 0.22;
        anc.cooldown = 1.15;
        g.blinkSnapAnchorIdx = -1;
        g.hoverSkyAnchorIdx = -1;
        ctx.spawnRing(anc.x, anc.y, 110, "#67e8f9", 0.38, anc.z);
        ctx.spawnText(anc.x, anc.y, "SKY ZIP! CHARGED", "#fde047", anc.z + 32);
        onSfx("dash");
        return true;
      }
      g.habitBlinks += 1;
      for (let s = 0; s < 4; s += 1) ctx.spawnGhost(ox + (tx - ox) * (s / 4), oy + (ty - oy) * (s / 4), oz, "#38bdf8");
      if (ctx.stampDecal) { ctx.stampDecal("scorch", ox, oy, { radius: 24, alpha: 0.44 }); ctx.stampDecal("scorch", tx, ty, { radius: 32, alpha: 0.52 }); }
      g.px = tx; g.py = ty; g.invuln = Math.max(g.invuln, ctx.BAL.blinkTransitInvuln || 0.14); g.blinkFlashT = 0.22;
      if (!isFree) g.blinkCharges = Math.max(0, g.blinkCharges - 1);
      const tz = ctx.groundZAt(rmNowBlink, g.px, g.py, Math.max(g.pz + 42, 80));
      if (ctx.resolveVisionGridPush) {
        const bRef = { x: g.px, y: g.py };
        ctx.resolveVisionGridPush(rmNowBlink, bRef, Math.max(g.pz, tz), 22);
        g.px = bRef.x; g.py = bRef.y;
      }
      const wasPlunge = (oz - startGz >= 34) || (oz - tz >= 38);
      if (tz > g.pz) g.pz = tz;
      if (!isFree && g.blinkCharges < g.blinkMaxCharges && g.blinkRechargeT <= 0) g.blinkRechargeT = ctx.getBlinkRechargeDur();
      onSfx("dash");

      const safeBounce = ctx.hasSafeBouncePerk();
      if (g.blinkLvl >= 4 || g.techs[1]) {
        const decDmg = Math.round(32 * (1 + (g.floorNum - 1) * 0.22) * ctx.getBranchMasteryMult(0));
        ctx.spawnRing(ox, oy, 130, "#a855f7", 0.36);
        for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - ox, e.y - oy) < 130 + e.radius) {
          e.exposedT = 4.0;
          if (g.techs[1]) e.slowT = Math.max(e.slowT, 2.2);
          ctx.damageEnemy(e, decDmg, 320, Math.atan2(e.y - oy, e.x - ox), "DECOY!", true, ox, oy, false);
        }
      }
      const bDmg = ctx.getBlinkDmg(), segDx = tx - ox, segDy = ty - oy, segLen2 = segDx * segDx + segDy * segDy;
      for (let bi = 0; bi < g.enemies.length; bi += 1) {
        const be = g.enemies[bi];
        if (!isBioFusionTarget(be)) continue;
        let hitBio = Math.hypot(be.x - tx, be.y - ty) < be.radius + 72;
        if (!hitBio && segLen2 > 1) {
          const uB = clamp(((be.x - ox) * segDx + (be.y - oy) * segDy) / segLen2, 0, 1);
          if (Math.hypot(be.x - (ox + uB * segDx), be.y - (oy + uB * segDy)) < be.radius + 54) hitBio = true;
        }
        if (hitBio) {
          return enterBioFusion(be);
        }
      }
      const killsBefore = g.kills;
      let hitAny = false;
      let hitFlyer = false;
      let hitClash = false;
      let attemptedExposedExec = false;
      for (const e of g.enemies.slice()) {
        if (!e || e.hp <= 0 || e.spawnT > 0) continue;
        const padR = e.isFlying ? 56 : 44;
        let hit = Math.hypot(e.x - tx, e.y - ty) < e.radius + (e.isFlying ? 80 : 72) || e.uid === g.blinkSnapUid;
        if (!hit && (g.blinkLvl >= 5 || e.isFlying) && segLen2 > 1) {
          const u = clamp(((e.x - ox) * segDx + (e.y - oy) * segDy) / segLen2, 0, 1);
          if (Math.hypot(e.x - (ox + u * segDx), e.y - (oy + u * segDy)) < e.radius + padR) hit = true;
        }
        if (hit) {
          hitAny = true;
          const isAerialClash = ctx.isFlyerAttacking(e);
          if (e.isFlying) {
            hitFlyer = true;
            if (isAerialClash || (e.z || 0) >= 60) {
              g.pz = Math.max(g.pz, isAerialClash ? (e.z || 0) * 0.92 : Math.max(g.pz, (e.z || 0) * 0.72));
              g.pvz = Math.max(g.pvz, isAerialClash ? 280 : 190);
              if (isAerialClash) g.skyGlideGraceT = Math.max(g.skyGlideGraceT || 0, 0.44);
            }
            g.groundCampT = 0;
          }
          if (ctx.hasHybridCombo(0) && wasPlunge) {
            e.exposedT = Math.max(e.exposedT, 4.0);
          }
          const isLowHpExec = canExecute && e.hp > 0 && (e.hp / Math.max(1, e.maxHp)) <= 0.30;
          let wasExposed = (e.exposedT > 0) || isLowHpExec;
          if (isAerialClash) {
            hitClash = true;
            wasExposed = true;
            e.flyState = "recover";
            e.flyT = 0.65;
            if (ctx.applyEnemyStun) ctx.applyEnemyStun(e, 0.65); else e.stunT = Math.max(e.stunT, 0.65);
            g.blinkCharges = Math.min(g.blinkMaxCharges, g.blinkCharges + 1);
            g.invuln = Math.max(g.invuln, 0.34);
            g.aerialClashes = (g.aerialClashes || 0) + 1;
            ctx.spawnRing(e.x, e.y, 130, "#fde047", 0.36, e.z || 0);
            ctx.spawnText(e.x, e.y, "AERIAL CLASH!", "#fde047", (e.z || 0) + 46);
            onSfx("crit");
          }
          const wasStun = e.stunT > 0.46;
          if (safeBounce || wasPlunge) {
            if (ctx.applyEnemyStun) ctx.applyEnemyStun(e, 0.48, { silent: true }); else e.stunT = Math.max(e.stunT, 0.48);
          }
          let mult = wasExposed ? ctx.getExecMult() : 1.0;
          if (isAerialClash) mult *= 1.25;
          if (wasStun) mult *= 1.28;
          if (wasPlunge && g.techs[7]) mult *= 1.35;
          if (wasPlunge && ctx.hasFusion(3)) mult *= 1.45;
          if (wasPlunge && ctx.hasHybridCombo(0)) mult *= (1 + ctx.TECH_TUNING.hybridAerialExecBonus);
          let skyDrop = false;
          if (g.skyChargeT > 0 && (wasExposed || wasPlunge)) {
            skyDrop = true;
            mult *= 1.40;
            g.skyChargeT = 0;
          }
          if (wasExposed && g.heroIdx === 0 && ctx.hasHeroTrait() && Math.cos(e.facingAng - Math.atan2(e.y - oy, e.x - ox)) > 0.25) mult *= 1.15;
          if (e.shockStacks >= 3) ctx.triggerTeslaChain(e);
          if (skyDrop) {
            ctx.spawnRing(e.x, e.y, 150, "#67e8f9", 0.36, 0);
            for (const o of g.enemies.slice()) {
              if (o && o !== e && o.hp > 0 && o.spawnT <= 0 && Math.hypot(o.x - e.x, o.y - e.y) < 150 + o.radius) {
                o.exposedT = Math.max(o.exposedT, 4.0);
                ctx.damageEnemy(o, Math.round(bDmg * 0.6), 240, Math.atan2(o.y - e.y, o.x - e.x), "SKY-DROP!", false, e.x, e.y, false, false);
              }
            }
          }
          if (wasExposed) {
            if (!isAerialClash) attemptedExposedExec = true;
            e.exposedT = 0;
            g.exposedExecutes += 1;
            const rmNow = ctx.curRoom();
            if (rmNow.objType === OBJ_SURVIVE && !rmNow.cleared) rmNow.objProg = Math.max(0, rmNow.objProg - 1.5);
            if (e.burnStacks > 0 && (ctx.hasFusion(5) || ctx.getSolarSourceCount() >= 2)) {
              ctx.triggerSolarFlare(e);
            } else if (ctx.hasFusion(5)) {
              const sNovaDmg = Math.round(42 * (1 + (g.floorNum - 1) * 0.22));
              ctx.spawnRing(e.x, e.y, 150, "#facc15", 0.36);
              for (const o of g.enemies.slice()) if (o && o !== e && o.hp > 0 && o.spawnT <= 0 && Math.hypot(o.x - e.x, o.y - e.y) < 150) {
                ctx.applyBurnStack(o, 1);
                ctx.damageEnemy(o, sNovaDmg, 220, Math.atan2(o.y - e.y, o.x - e.x), "SUPERNOVA!", false, e.x, e.y, false, false);
              }
            }
            if (ctx.hasRoomCard(12)) ctx.triggerRoomTrap("execute", e);
            if (isLowHpExec) {
              const ezFx = e.isFlying ? (e.z || 0) : 0;
              ctx.spawnRing(e.x, e.y, 152, "#ef4444", 0.38, ezFx, true);
              ctx.spawnRing(e.x, e.y, 96, "#facc15", 0.30, ezFx);
              ctx.spawnParts(e.x, e.y, "#facc15", 16, 280, ezFx);
              ctx.spawnParts(e.x, e.y, "#ef4444", 10, 240, ezFx);
              if (ctx.triggerHitstop) ctx.triggerHitstop(0.056);
              g.shake = Math.max(g.shake || 0, 11);
              g.shakeT = Math.max(g.shakeT || 0, 0.22);
            }
            const execLbl = isAerialClash ? "AERIAL CLASH!" : (skyDrop ? "SKY-DROP!" : (isLowHpExec ? "EXECUTE!" : (g.flowStacks >= 2 ? `EXEC x${g.flowStacks}!` : "EXECUTE!")));
            ctx.damageEnemy(e, bDmg * mult, safeBounce ? 360 : 60, Math.atan2(segDy, segDx), execLbl, true, ox, oy, wasPlunge);
          } else {
            e.exposedT = 4.0;
            ctx.damageEnemy(e, bDmg * mult, safeBounce ? 240 : 40, Math.atan2(segDy, segDx), canExecute ? "EXPOSED!" : "BLINK DASH!", true, ox, oy, wasPlunge);
          }
          if (e.hp > 0 && ctx.isBossKind(e.kind) && Math.hypot(g.px - e.x, g.py - e.y) < e.radius + 44) {
            const sa = Math.atan2(oy - e.y, ox - e.x);
            g.px = clamp(e.x + Math.cos(sa) * (e.radius + 52), WALL_T + 34, ROOM_W - WALL_T - 34);
            g.py = clamp(e.y + Math.sin(sa) * (e.radius + 52), WALL_T + 34, ROOM_H - WALL_T - 34);
          }
        }
      }
      for (const c of g.cores) if (c.hp > 0 && Math.hypot(c.x - tx, c.y - ty) < 82) {
        c.hp -= bDmg; c.hitFlash = 0.1; if (c.hp <= 0) { c.hp = 0; ctx.gainBlinkXp(2); ctx.spawnRing(c.x, c.y, 90, EVO_COLORS[0], 0.3); }
      }
      compactInPlace(g.cores, (c) => c.hp > 0);
      const killedAny = g.kills > killsBefore;
      if (killedAny) {
        g.invuln = Math.max(g.invuln, ctx.BAL.blinkKillInvuln || 0.36);
        g.flowStacks = Math.min(ctx.getMaxFlowStacks(), g.flowStacks + 1);
        g.flowT = 5.0;
        if (ctx.hasHybridCombo(2)) {
          g.roomShieldHp = Math.min(80, (g.roomShieldHp || 0) + ctx.TECH_TUNING.hybridShieldSlayerGain);
        }
      } else if (canExecute && (attemptedExposedExec || (!hitAny && g.enemies.length > 0)) && !isFree && !hitClash) {
        if (safeBounce) {
          g.invuln = Math.max(g.invuln, 0.30);
          ctx.spawnText(g.px, g.py - g.pz - 52, "PHANTOM BOUNCE!", "#67e8f9");
          ctx.spawnRing(g.px, g.py, 78, "#38bdf8", 0.30);
        } else {
          g.execStumbleT = ctx.BAL.failedExecStumbleDur || 0.45;
          g.flowStacks = Math.max(0, g.flowStacks - 2);
          ctx.spawnRing(g.px, g.py, 78, "#ef4444", 0.32);
          ctx.spawnText(g.px, g.py - g.pz - 52, attemptedExposedExec ? "FAILED EXEC! STUMBLE" : "WHIFF! STUMBLE", "#f87171");
          g.shake = Math.max(g.shake, 7);
          onSfx("hurt");
        }
      }
      if (hitAny && !hitFlyer && g.pz > tz + 8) {
        g.pz = tz;
        g.pvz = 0;
        g.squashY = 0.74;
        g.groundZ = tz;
        g.airHeight = 0;
        g.onGround = true;
      }
      if (oz > 12 && !hitAny && tz < oz) {
        g.pz = oz;
        g.pvz = Math.max(g.pvz, 340);
        // Auto-ledge-mantle onto nearby higher 2D platforms when Blink-Vaulting
        if (rmNowBlink.plats) {
          for (let mi = 0; mi < rmNowBlink.plats.length; mi += 1) {
            const mp = rmNowBlink.plats[mi];
            if (mp.z > g.pz && mp.z <= g.pz + 82 && g.px >= mp.x - 64 && g.px <= mp.x + mp.w + 64 && g.py >= mp.y - 64 && g.py <= mp.y + mp.h + 64) {
              g.px = clamp(g.px, mp.x + 20, mp.x + mp.w - 20);
              g.py = clamp(g.py, mp.y + 20, mp.y + mp.h - 20);
              g.pz = mp.z;
              g.pvz = Math.max(g.pvz, 120);
              ctx.spawnText(g.px, g.py, "MANTLE!", "#a7f3d0", mp.z + 24);
              break;
            }
          }
        }
      }
      if (hitAny) { if (ctx.triggerHitstop) ctx.triggerHitstop(0.040); g.shake = Math.max(g.shake || 0, 9); g.shakeT = Math.max(g.shakeT || 0, 0.16); }
      ctx.spawnRing(tx, ty, 95, "#38bdf8", 0.28, g.pz);
      return true;
    }

    function executeQteCounter() {
      if (!g.qte.active) return false;
      const uid = g.qte.srcUid;
      g.qte.active = false; g.qteCounters += 1; g.invuln = 0.65; g.hitstop = 0.055; g.shake = 10;
      if (g.blinkCharges < g.blinkMaxCharges) g.blinkCharges += 1;
      ctx.gainBlinkXp(2);
      ctx.spawnRing(g.px, g.py, 160, "#facc15", 0.36); ctx.spawnText(g.px, g.py - g.pz - 52, "COUNTER BREAK!", "#facc15"); onSfx("crit");
      const rmS = ctx.curRoom();
      if (rmS.objType === OBJ_SURVIVE && !rmS.cleared) rmS.objProg = Math.max(0, rmS.objProg - 1.5);
      if (ctx.hasRoomCard(14)) ctx.triggerRoomTrap("qte");
      const qRad = g.techs[9] ? 210 : 175;
      const qDmg = Math.round((g.techs[9] ? 64 : 42) * (1 + (g.floorNum - 1) * 0.20) * ctx.getBranchMasteryMult(2));
      for (const e of g.enemies.slice()) if (e && e.hp > 0 && (e.uid === uid || Math.hypot(e.x - g.px, e.y - g.py) < qRad)) {
        if (ctx.applyEnemyStun) ctx.applyEnemyStun(e, 1.85); else e.stunT = 1.85;
        e.exposedT = 4.0; if (e.hasShield) e.shieldBrokenT = 3.0;
        ctx.damageEnemy(e, qDmg, 440, Math.atan2(e.y - g.py, e.x - g.px), "SHATTER!", false, g.px, g.py, true);
      }
      if (ctx.hasAegisThorns()) ctx.triggerAegisThorns(g.px, g.py);
      return true;
    }

    ctx.completeRoomObjective = completeRoomObjective; ctx.executeBlink = executeBlink; ctx.executeQteCounter = executeQteCounter;
    ctx.isBioFusionTarget = isBioFusionTarget; ctx.enterBioFusion = enterBioFusion; ctx.unfuseBioForm = unfuseBioForm;
  };
});
