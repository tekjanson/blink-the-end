(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.enemyRoster = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Row 74B & 83: Floor-varied enemy roster introducing 4 book-canonical machine archetypes across F2–F5+
  // Uses high-res 12-frame hand-painted cel sheets in assets/cel-sheets/:
  //   6  = Transit Flanker    (enemy-transit-flanker cel) — Floor 2+ (Ch. 7 & Ch. 11)
  //   11 = Compliance Drone   (enemy-sky-striker cel) — Floor 3+ (Ch. 6 Riots on Channel Four)
  //   12 = Substation Orbiter (enemy-orbiter cel)     — Floor 4+ (Ch. 31 The Last Hum Goes Out)
  //   13 = Tandem Loader      (enemy-elite cel)       — Floor 5+ (Ch. 15 The Foundry Detour; splits unless Blink-Executed!)
  // WebView 74 clean: no optional chaining or nullish coalescing.
  return function attach_enemyRoster(ctx) {
    const { g, content, clamp, onSfx } = ctx;
    const { DANGER_DMG } = content;
    ctx.isBossKind = kind => kind >= 7 && kind <= 10;

    function configureVariantEnemy(e, kind, dm, ddmg, goldOf) {
      const eb = ctx.BAL.enemyBase;
      const swHp = (eb.swarmer && eb.swarmer.hp) || 44;
      const swDmg = (eb.swarmer && eb.swarmer.dmg) || 10;
      if (kind === 6) {
        // Transit Flanker (F2+): agile zig-zag automated corridor runner
        e.radius = 21;
        e.speed = 148;
        e.hp = Math.round(swHp * 0.85 * dm);
        e.dmg = Math.floor(swDmg * 0.95 * ddmg);
        e.gold = goldOf("charger", 1);
        e.attackT = 0.9;
        e.weavePhase = (e.uid || 1) * 1.37;
        return true;
      }
      if (kind === 11) {
        // Compliance Drone (F3+): hovering blue-light patrol unit with pulse shield
        e.radius = 26;
        e.speed = 92;
        e.hp = Math.round(swHp * 1.05 * dm);
        e.dmg = Math.floor(swDmg * 1.0 * ddmg);
        e.gold = goldOf("sniper", 2);
        e.hasShield = true;
        e.attackT = 2.1;
        e.orbitDir = (e.uid % 2 === 0 ? 1 : -1);
        return true;
      }
      if (kind === 12) {
        // Substation Orbiter (F4+): wide-arc harmonic 60 Hz stabilizer coil
        e.radius = 27;
        e.speed = 108;
        e.hp = Math.round(swHp * 1.15 * dm);
        e.dmg = Math.floor(swDmg * 1.05 * ddmg);
        e.gold = goldOf("brute", 2);
        e.attackT = 1.95;
        e.orbitDir = (e.uid % 2 === 0 ? 1 : -1);
        return true;
      }
      if (kind === 13) {
        // Tandem Loader (F5+): paired shear-pin gantry rig; splits into 2 mini-sweepers unless finished with Blink Execute
        e.radius = 30;
        e.speed = 86;
        e.hp = Math.round(swHp * 1.35 * dm);
        e.dmg = Math.floor(swDmg * 1.1 * ddmg);
        e.gold = goldOf("brute", 2);
        e.attackT = 1.2;
        e.canSplit = true;
        return true;
      }
      return false;
    }

    function pickFloorVariedKind(er, floorNum, archetype, i, cnt, counts, maxBrutes, maxSnipers) {
      const f = Number(floorNum) || 1;
      const allowC = f >= 2;
      const allowRunner = f >= 2;
      const allowDrone = f >= 3;
      const allowOrbiter = f >= 4;
      const allowSplitter = f >= 5;

      // Guarantee each floor's signature newcomer actually appears in the encounter
      if (i === cnt - 1 && allowSplitter && counts.splitters < 1 && er() < 0.72) {
        counts.splitters += 1; return 13;
      }
      if (i === 0 && allowRunner && f === 2 && counts.runners < 2) {
        counts.runners += 1; return 6;
      }
      if (i === cnt - 1 && allowDrone && f === 3 && counts.drones < 1) {
        counts.drones += 1; return 11;
      }
      if (i === cnt - 1 && allowOrbiter && f === 4 && counts.orbiters < 1) {
        counts.orbiters += 1; return 12;
      }

      let k = 0;
      const r = er();
      if (archetype === "SWARM_PACK") {
        if (allowRunner && i % 2 === 1 && counts.runners < 2) k = 6;
        else k = i === cnt - 1 ? (r < 0.5 && allowC ? 2 : 3) : 0;
      } else if (archetype === "PHALANX") {
        if (i === 0 && maxBrutes > 0) k = 1;
        else if (i === 1 && allowDrone && counts.drones < 1) k = 11;
        else if (i === 1 && counts.snipers < maxSnipers) k = 3;
        else if (allowSplitter && r < 0.28 && counts.splitters < 1) k = 13;
        else if (f >= 2 && r < 0.45 && counts.brutes < maxBrutes) k = 1;
        else k = 0;
      } else if (archetype === "CROSSFIRE") {
        if (i < 2 && allowOrbiter && counts.orbiters < 1 && r < 0.55) k = 12;
        else if (i < 2 && counts.snipers < maxSnipers) k = 3;
        else if (allowDrone && counts.drones < 1 && r < 0.45) k = 11;
        else if (allowC && r < 0.55) k = 2;
        else k = 0;
      } else if (archetype === "BLITZ_SQUAD") {
        if (allowRunner && i % 2 === 1 && counts.runners < 2) k = 6;
        else if (allowC && i % 2 === 0 && counts.chargers < 3) k = 2;
        else if (i === cnt - 1 && counts.brutes < maxBrutes && f >= 2) k = 1;
        else k = 0;
      } else if (archetype === "PINCER_AMBUSH") {
        if (i === 0 && counts.brutes < maxBrutes) k = 1;
        else if (i === 1 && counts.snipers < maxSnipers) k = 3;
        else if (allowRunner && i >= 2 && counts.runners < 2 && r < 0.65) k = 6;
        else if (allowC && i === 2) k = 2;
        else k = 0;
      } else {
        if (allowSplitter && r > 0.84 && counts.splitters < 1) k = 13;
        else if (allowOrbiter && r > 0.72 && counts.orbiters < 1) k = 12;
        else if (allowDrone && r > 0.60 && counts.drones < 1) k = 11;
        else if (allowRunner && r > 0.46 && counts.runners < 2) k = 6;
        else if (r < 0.22 && counts.brutes < maxBrutes) k = 1;
        else if (r < 0.42 && counts.snipers < maxSnipers) k = 3;
        else if (allowC && r < 0.65) k = 2;
        else k = 0;
      }

      if (k === 1 && counts.brutes >= maxBrutes) k = allowSplitter && counts.splitters < 1 ? 13 : 0;
      if (k === 3 && counts.snipers >= maxSnipers) k = allowOrbiter && counts.orbiters < 1 ? 12 : 0;
      if (k === 2 && !allowC) k = 0;
      if (k === 6 && (!allowRunner || counts.runners >= 2)) k = 0;
      if (k === 11 && (!allowDrone || counts.drones >= 1)) k = 0;
      if (k === 12 && (!allowOrbiter || counts.orbiters >= 1)) k = 0;
      if (k === 13 && (!allowSplitter || counts.splitters >= 1)) k = 0;

      if (k === 1) counts.brutes += 1;
      else if (k === 3) counts.snipers += 1;
      else if (k === 2) counts.chargers += 1;
      else if (k === 6) counts.runners += 1;
      else if (k === 11) counts.drones += 1;
      else if (k === 12) counts.orbiters += 1;
      else if (k === 13) counts.splitters += 1;
      return k;
    }

    function stepVariantEnemy(e, dt, d, enx, eny) {
      const k = e.kind;
      if (k === 6) {
        // Transit Flanker: darting zig-zag flanker with quick side-weave
        const weave = Math.sin((g.time || 0) * 6.5 + (e.weavePhase || 0));
        const perpX = -eny, perpY = enx;
        e.vx = (enx * 0.92 + perpX * weave * 0.72) * e.speed;
        e.vy = (eny * 0.92 + perpY * weave * 0.72) * e.speed;
        return true;
      }
      if (k === 11) {
        // Logic Drone: maintains mid-range and fires twin cyan pulse bolts
        const pull = d > 360 ? 0.75 : (d < 200 ? -0.55 : 0.05);
        const dir = e.orbitDir || 1;
        e.vx = (enx * pull - eny * 0.65 * dir) * e.speed;
        e.vy = (eny * pull + enx * 0.65 * dir) * e.speed;
        e.attackT -= dt;
        if (e.attackT <= 0 && d < 580) {
          const baseA = Math.atan2(eny, enx);
          const dmg = Math.floor(11 * DANGER_DMG[g.danger]);
          for (let fi = -1; fi <= 1; fi += 2) {
            const a = baseA + fi * 0.14;
            if (g.eprojs.length < 220) {
              g.eprojs.push({
                x: e.x, y: e.y,
                vx: Math.cos(a) * 320, vy: Math.sin(a) * 320,
                r: 7, life: 2.9, dmg, color: "#38bdf8",
              });
            }
          }
          e.attackT = 2.3;
          ctx.spawnRing(e.x, e.y, e.radius * 1.9, "#38bdf8", 0.30);
          onSfx("hit");
        }
        return true;
      }
      if (k === 12) {
        // Arc Orbiter: wide circular strafe firing paired amber-violet bolts
        const pull = d > 390 ? 0.7 : (d < 220 ? -0.5 : 0.0);
        const dir = e.orbitDir || 1;
        e.vx = (enx * pull - eny * 0.95 * dir) * e.speed;
        e.vy = (eny * pull + enx * 0.95 * dir) * e.speed;
        e.attackT -= dt;
        if (e.attackT <= 0 && d < 620) {
          const baseA = Math.atan2(eny, enx);
          const dmg = Math.floor(12 * DANGER_DMG[g.danger]);
          for (let fi = -1; fi <= 1; fi += 2) {
            const a = baseA + fi * 0.28;
            if (g.eprojs.length < 220) {
              g.eprojs.push({
                x: e.x, y: e.y,
                vx: Math.cos(a) * 285, vy: Math.sin(a) * 285,
                r: 8, life: 3.1, dmg, color: "#c084fc",
              });
            }
          }
          e.attackT = 2.1;
          ctx.spawnRing(e.x, e.y, e.radius * 2.0, "#c084fc", 0.32);
        }
        return true;
      }
      if (k === 13) {
        // Fracture Unit: deliberate heavy advance toward player
        const sway = Math.sin((g.time || 0) * 2.2 + (e.uid || 0)) * 0.18;
        e.vx = (enx - eny * sway) * e.speed;
        e.vy = (eny + enx * sway) * e.speed;
        return true;
      }
      return false;
    }

    function onVariantEnemyDeath(e, fromBlink) {
      if (!e || e.kind !== 13 || e.isSplitChild) return;
      if (fromBlink) {
        ctx.spawnText(e.x, e.y - e.radius - 26, "CLEAN SPLIT DENIAL!", "#38bdf8");
        return;
      }
      ctx.spawnText(e.x, e.y - e.radius - 24, "FRACTURED!", "#f97316");
      ctx.spawnRing(e.x, e.y, 82, "#f97316", 0.34);
      for (let i = -1; i <= 1; i += 2) {
        const sub = ctx.spawnEnemy(0, e.x + i * 32, e.y + (i * 12));
        if (sub) {
          sub.isSplitChild = true;
          sub.radius = 17;
          sub.hp = Math.max(12, Math.round(sub.maxHp * 0.45));
          sub.maxHp = sub.hp;
          sub.spawnT = 0.22;
          sub.gold = 0;
        }
      }
    }

    function stepBossAi(e, dt, d, enx, eny) {
      const { ROOM_W, ROOM_H, PI, CRATE_TNT, PROTO_SNARES, PROTO_AEGIS, PROTO_SEISMIC } = content;
      const randf = ctx.randf || ((a, b) => a + Math.random() * (b - a));
      const rawDt = dt;
      // Reactive TNT barrel evasion for all bosses (kind 7..10)
      let evX = 0, evY = 0;
      if (e.bossBarrelReactCd > 0) e.bossBarrelReactCd -= dt;
      if (g.crates && g.crates.length) {
        for (let bci = 0; bci < g.crates.length; bci += 1) {
          const bc = g.crates[bci];
          if (bc && bc.kind === CRATE_TNT && bc.fuseT > 0) {
            const bdx = e.x - bc.x, bdy = e.y - bc.y, bd = Math.hypot(bdx, bdy);
            if (bd > 1 && bd < 240) {
              evX += (bdx / bd) * 280;
              evY += (bdy / bd) * 280;
              if (e.kind < 10 && (e.bossBarrelReactCd || 0) <= 0) {
                e.bossBarrelReactCd = 2.6;
                ctx.spawnText(e.x, e.y - e.radius - 28, "EVADING!", "#fde047");
                ctx.spawnRing(e.x, e.y, e.radius * 1.9, "#fde047", 0.28);
              }
            }
          }
        }
      }
      if (e.kind === 10) {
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
        e.vx = (enx * (d > 280 ? 1 : (d < 170 ? -0.6 : 0)) - eny * 0.55) * e.speed + evX;
        e.vy = (eny * (d > 280 ? 1 : (d < 170 ? -0.6 : 0)) + enx * 0.55) * e.speed + evY;
        for (const c of g.cores) { c.hitFlash = Math.max(0, c.hitFlash - rawDt); const ca = e.spin * 0.7 + c.angOff; c.x = e.x + Math.cos(ca) * 124; c.y = e.y + Math.sin(ca) * 124; }
        e.attackT -= dt; e.shockT -= dt; e.tntDropT -= dt;
        if (e.attackT <= 0) {
          const cnt = g.strategistProto === PROTO_SNARES || e.bossPhase === 3 ? 14 : 10;
          for (let k = 0; k < cnt; k += 1) { const a = e.spin + k * ((2 * PI) / cnt); if (g.eprojs.length < 140) g.eprojs.push({ x: e.x, y: e.y, vx: Math.cos(a) * 255, vy: Math.sin(a) * 255, r: 9, life: 4, dmg: Math.floor(15 * DANGER_DMG[g.danger]), color: "#ec4899" }); }
          e.attackT = e.bossPhase === 3 ? 1.45 : 2.00;
        }
        if (e.shockT <= 0) { ctx.spawnShockwave(e.x, e.y, g.strategistProto === PROTO_SEISMIC ? 620 : 500, e.bossPhase === 3 ? 250 : 200, Math.floor(16 * DANGER_DMG[g.danger]), "#facc15"); ctx.tryTriggerQte(e, 1); e.shockT = g.strategistProto === PROTO_SEISMIC ? 2.9 : 4.0; }
        if (e.tntDropT <= 0) { ctx.spawnCrate(e.x + randf(-180, 180), e.y + randf(-150, 150), CRATE_TNT, true); e.tntDropT = 6.5; }
        return true;
      }
      if (e.kind < 7 || e.kind > 9) return false;
      // Floor bosses (kind 7..9): Phase 2 escalation + adaptable strafe/charge/blink/aimed-spread AI
      if (e.bossPhase < 2 && e.hp > 0 && e.hp <= e.maxHp * 0.55) {
        e.bossPhase = 2;
        e.speed *= 1.14;
        e.bossPoiseT = Math.max(e.bossPoiseT || 0, 1.6);
        ctx.spawnRing(e.x, e.y, 170, "#f97316", 0.42);
        ctx.spawnText(e.x, e.y - e.radius - 32, "PHASE 2: ADAPT!", "#f97316");
        onSfx("bossPhase");
      }
      if (e.bossDashCd == null) e.bossDashCd = 2.4;
      if (e.bossDashCd > 0) e.bossDashCd -= dt;
      if (!e.bossStrafeDir) e.bossStrafeDir = (e.uid % 2 === 0 ? 1 : -1);
      if (e.bossStrafeT == null) e.bossStrafeT = 2.2;
      e.bossStrafeT -= dt;
      if (e.bossStrafeT <= 0) { e.bossStrafeDir = -e.bossStrafeDir; e.bossStrafeT = e.bossPhase >= 2 ? 1.5 : 2.3; }
      const fireVolley = (useAimed) => {
        const bDmg = Math.floor((e.bossPhase >= 2 ? 14 : 13) * DANGER_DMG[g.danger]);
        if (useAimed) {
          const aimA = Math.atan2((g.py + (g.pvy || 0) * 0.25) - e.y, (g.px + (g.pvx || 0) * 0.25) - e.x);
          const nBolts = e.bossPhase >= 2 ? 5 : 3;
          for (let fi = 0; fi < nBolts; fi += 1) {
            const a = aimA + (fi - (nBolts - 1) * 0.5) * 0.20;
            if (g.eprojs.length < 140) g.eprojs.push({ x: e.x, y: e.y, vx: Math.cos(a) * 320, vy: Math.sin(a) * 320, r: 8, life: 3.1, dmg: bDmg, color: "#fb923c" });
          }
        } else {
          const ringN = e.bossPhase >= 2 ? 10 : 8;
          for (let k = 0; k < ringN; k += 1) {
            const a = g.time + k * ((2 * PI) / ringN);
            if (g.eprojs.length < 140) g.eprojs.push({ x: e.x, y: e.y, vx: Math.cos(a) * 245, vy: Math.sin(a) * 245, r: 8, life: 3.4, dmg: bDmg, color: "#f97316" });
          }
        }
        e.bossVolleyFlip = !e.bossVolleyFlip;
      };
      if (e.kind === 8) {
        if (e.bossBlinkCd == null) e.bossBlinkCd = 1.4;
        if (e.bossBlinkWindup > 0) {
          e.bossBlinkWindup -= dt; e.vx = evX * 0.5; e.vy = evY * 0.5;
          if (e.bossBlinkWindup <= 0) {
            const sX = e.x, sY = e.y;
            const dX = clamp(e.bossBlinkTx != null ? e.bossBlinkTx : g.px, 110, ROOM_W - 110);
            const dY = clamp(e.bossBlinkTy != null ? e.bossBlinkTy : g.py, 110, ROOM_H - 110);
            for (let gi = 0; gi < 3; gi += 1) ctx.spawnGhost(sX + (dX - sX) * (gi / 3), sY + (dY - sY) * (gi / 3), 0, "#a855f7");
            e.x = dX; e.y = dY; e.exposedT = Math.max(e.exposedT || 0, 1.35);
            ctx.spawnRing(e.x, e.y, 92, "#a855f7", 0.34); onSfx("dash"); ctx.tryTriggerQte(e, 0);
            if (e.bossPhase >= 2) fireVolley(true);
            e.bossBlinkCd = e.bossPhase >= 2 ? 1.55 : 2.15; e.attackT = Math.min(e.attackT, 0.72);
          }
        } else {
          e.bossBlinkCd -= dt;
          e.vx = (enx * 0.78 - eny * 0.58 * e.bossStrafeDir) * e.speed + evX;
          e.vy = (eny * 0.78 + enx * 0.58 * e.bossStrafeDir) * e.speed + evY;
          e.attackT -= dt; e.shockT -= dt;
          if (e.bossBlinkCd <= 0 && d > 85) {
            const fAng = e.bossPhase >= 2 ? ((g.pAngle || 0) + PI) : (Math.atan2(g.py - e.y, g.px - e.x) + (randf(-1, 1) > 0 ? 0.45 : -0.45));
            e.bossBlinkTx = clamp(g.px + Math.cos(fAng) * 115, 110, ROOM_W - 110);
            e.bossBlinkTy = clamp(g.py + Math.sin(fAng) * 95, 110, ROOM_H - 110);
            e.bossBlinkWindup = 0.38; ctx.spawnRing(e.x, e.y, e.radius * 2.2, "#c084fc", 0.40); onSfx("bossAlert");
          } else if (e.attackT <= 0) { fireVolley(Boolean(e.bossVolleyFlip)); e.attackT = e.bossPhase >= 2 ? 1.75 : 2.1; }
          if (e.shockT <= 0) { ctx.spawnShockwave(e.x, e.y, 380, e.bossPhase >= 2 ? 225 : 190, Math.floor(14 * DANGER_DMG[g.danger]), "#f87171"); ctx.tryTriggerQte(e, 1); e.shockT = e.bossPhase >= 2 ? 2.75 : 3.5; }
        }
      } else if (e.chargeT > 0) {
        e.chargeT -= dt;
        const chSpd = e.bossPhase >= 2 ? 500 : 460;
        e.vx = e.cdx * chSpd; e.vy = e.cdy * chSpd;
        if (e.chargeT <= 0) { e.exposedT = Math.max(e.exposedT || 0, 1.4); ctx.spawnRing(e.x, e.y, e.radius * 2.0, "#f97316", 0.30); }
      } else if (e.windupT > 0) {
        e.windupT -= dt; e.vx = evX * 0.25; e.vy = evY * 0.25;
        if (e.windupT <= 0) { e.chargeT = 0.42; onSfx("dash"); }
      } else {
        e.vx = (enx * (d > 260 ? 0.85 : 0.35) - eny * 0.62 * e.bossStrafeDir) * e.speed + evX;
        e.vy = (eny * (d > 260 ? 0.85 : 0.35) + enx * 0.62 * e.bossStrafeDir) * e.speed + evY;
        e.attackT -= dt; e.shockT -= dt;
        if (e.bossDashCd <= 0 && d >= 170 && d <= 520) {
          e.cdx = enx; e.cdy = eny; e.windupT = 0.52; e.bossDashCd = e.bossPhase >= 2 ? 3.2 : 4.2;
          ctx.spawnRing(e.x, e.y, e.radius * 2.4, "#ef4444", 0.48); onSfx("bossAlert");
        } else if (e.attackT <= 0) { fireVolley(Boolean(e.bossVolleyFlip)); e.attackT = e.bossPhase >= 2 ? 1.85 : 2.3; }
        if (e.shockT <= 0 || (d < 190 && e.shockT < 1.2)) {
          ctx.spawnShockwave(e.x, e.y, 380, e.bossPhase >= 2 ? 225 : 190, Math.floor(14 * DANGER_DMG[g.danger]), "#f87171");
          ctx.tryTriggerQte(e, 1); e.shockT = e.bossPhase >= 2 ? 2.7 : 3.5;
        }
      }
      return true;
    }

    ctx.configureVariantEnemy = configureVariantEnemy;
    ctx.pickFloorVariedKind = pickFloorVariedKind;
    ctx.stepVariantEnemy = stepVariantEnemy;
    ctx.onVariantEnemyDeath = onVariantEnemyDeath;
    ctx.stepBossAi = stepBossAi;
  };
});
