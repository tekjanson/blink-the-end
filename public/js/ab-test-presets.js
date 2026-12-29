(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.createAbTestPresets = function createAbTestPresets(content) {
    const c = content || {};
    const ROOM_W = c.ROOM_W || 1920;
    const ROOM_H = c.ROOM_H || 1080;
    const SPEED_STEPS = [1.0, 0.5, 0.25];
    const FOE_PRESETS = [
      { id: "ground", label: "GROUND PACK" },
      { id: "aerial", label: "AERIAL PACK" },
      { id: "boss", label: "STEWARD BOSS" },
      { id: "solo", label: "HERO SOLO" },
    ];
    const ACTION_MODES = [
      { id: "auto", label: "AUTO REEL" },
      { id: "walk", label: "WALK" },
      { id: "sprint", label: "SPRINT" },
      { id: "slash", label: "SLASH" },
      { id: "jump-glide", label: "JUMP/GLIDE" },
      { id: "blink", label: "BLINK DASH" },
      { id: "idle", label: "IDLE" },
      { id: "playable", label: "PLAYABLE" },
    ];
    const ACTION_B_MODES = [{ id: "sync", label: "SYNC" }].concat(
      ACTION_MODES.filter((m) => m.id !== "playable")
    );

    const setStandard = (ctxA, rim) => {
      if (typeof rim === "boolean") ctxA.paperRimEnabled = rim;
    };

    const variants = [
      {
        id: "sat-noon",
        label: "SAT NOON (v3.0.2)",
        apply: (ctxA) => { ctxA._abRenderEra = "sat-noon"; ctxA.paperRimEnabled = false; },
        restore: (ctxA) => { ctxA._abRenderEra = ""; },
      },
      {
        id: "standard",
        label: "STANDARD",
        apply: (ctxA) => { ctxA._abRenderEra = ""; setStandard(ctxA, false); },
        restore: (ctxA) => { ctxA._abRenderEra = ""; },
      },
      {
        id: "standard-rim",
        label: "STANDARD + RIM",
        apply: (ctxA) => { ctxA._abRenderEra = ""; setStandard(ctxA, true); },
        restore: (ctxA) => { ctxA._abRenderEra = ""; },
      },
    ];

    function registerVariant(def) {
      if (!def || !def.id || typeof def.apply !== "function") return false;
      const entry = {
        id: String(def.id),
        label: String(def.label || def.id).toUpperCase(),
        apply: def.apply,
        restore: typeof def.restore === "function" ? def.restore : null,
      };
      const existing = variants.findIndex((v) => v.id === entry.id);
      if (existing >= 0) variants[existing] = entry;
      else variants.push(entry);
      return true;
    }

    function listVariants() {
      return variants.map((v) => ({ id: v.id, label: v.label }));
    }

    function makeEnemy(g, kind, x, y, extra) {
      const uid = ++g.uidSeq;
      const isFly = kind === 4 || kind === 5 || kind === 8;
      const cruiseZ = kind === 5 ? 148 : (kind === 4 ? 124 : (kind === 8 ? 110 : 0));
      return Object.assign({
        uid, kind, x, y, z: cruiseZ, vz: 0, cruiseZ,
        isFlying: isFly, dashOnly: kind === 4 || kind === 5,
        flyState: "hover", flyT: 0, diveTx: x, diveTy: y, diveTz: 0, deflectTxtCd: 0,
        orbitDir: uid % 2 === 0 ? 1 : -1,
        vx: 0, vy: 0, kbX: 0, kbY: 0,
        radius: kind === 10 ? 54 : (kind === 1 ? 30 : 24),
        speed: kind === 4 ? 158 : (kind === 2 ? 128 : (kind === 1 ? 92 : 118)),
        hp: 5000, maxHp: 5000, dmg: 0, gold: 0,
        spawnT: 0, facingAng: Math.PI * 0.5,
        hasShield: false, shieldBrokenT: 0, exposedT: 0, slowT: 0, isVip: false,
        bossPhase: kind === 10 ? 1 : 0,
        shockStacks: 0, burnStacks: 0, burnT: 0,
        attackT: 99, shockT: 99, tntDropT: 99, windupT: 0, chargeT: 0,
        cdx: 0, cdy: 0, hitFlash: 0, stunT: 0, spin: 0, _execReady: false,
        _homeX: x, _homeY: y,
      }, extra || {});
    }

    function spawnFoePreset(A, presetId) {
      if (!A.engine || !A.engine.state) return;
      const g = A.engine.state;
      const cx = ROOM_W * 0.5;
      const cy = ROOM_H * 0.52;
      g.enemies = []; g.ghosts = []; g.projs = []; g.eprojs = [];
      if (presetId === "ground") {
        g.floorNum = 1;
        g.enemies.push(
          makeEnemy(g, 0, cx - 220, cy + 55),
          makeEnemy(g, 1, cx - 105, cy - 85),
          makeEnemy(g, 2, cx + 125, cy - 75),
          makeEnemy(g, 3, cx + 230, cy + 55)
        );
      } else if (presetId === "aerial") {
        g.floorNum = 1;
        g.enemies.push(
          makeEnemy(g, 4, cx - 185, cy - 65),
          makeEnemy(g, 5, cx, cy - 125),
          makeEnemy(g, 8, cx + 185, cy - 65)
        );
      } else if (presetId === "boss") {
        g.floorNum = 4;
        g.enemies.push(makeEnemy(g, 10, cx, cy - 135, { bossPhase: 1 }));
      } else {
        g.floorNum = 4;
      }
    }

    function getActionLoopDur(modeId) {
      if (modeId === "auto") return 12.0;
      if (modeId === "jump-glide" || modeId === "blink") return 2.0;
      if (modeId === "slash") return 1.26;
      return 6.0;
    }

    function walkPhaseForBeat(beat, bt) {
      if (beat === "sprint") return bt * 13.0;
      if (beat === "walk") return bt * 7.8;
      return 0;
    }

    function resolveActionBeat(modeId, t) {
      if (modeId !== "auto") return { beat: modeId, bt: t };
      const cyc = ((t % 12) + 12) % 12;
      if (cyc < 1.6) return { beat: "idle", bt: cyc };
      if (cyc < 3.6) return { beat: "walk", bt: cyc - 1.6 };
      if (cyc < 5.8) return { beat: "sprint", bt: cyc - 3.6 };
      if (cyc < 7.8) return { beat: "jump-glide", bt: cyc - 5.8 };
      if (cyc < 9.8) return { beat: "slash", bt: cyc - 7.8 };
      return { beat: "blink", bt: cyc - 9.8 };
    }

    function snapshotHeroPose(g) {
      return {
        px: g.px, py: g.py, pz: g.pz, pvx: g.pvx, pvy: g.pvy,
        pFacing: g.pFacing, faceBlend: g.faceBlend, walkPhase: g.walkPhase,
        gliding: g.gliding, blinkAiming: g.blinkAiming, blinkFlashT: g.blinkFlashT,
        afterimageT: g.afterimageT, slashT: g.slashT, slashDur: g.slashDur, slashDir: g.slashDir,
        squashY: g.squashY, groundZ: g.groundZ, airHeight: g.airHeight, onGround: g.onGround,
        ghosts: Array.isArray(g.ghosts) ? g.ghosts.slice() : [],
      };
    }

    function restoreHeroPose(g, snap) {
      if (!snap) return;
      g.px = snap.px; g.py = snap.py; g.pz = snap.pz; g.pvx = snap.pvx; g.pvy = snap.pvy;
      g.pFacing = snap.pFacing; g.faceBlend = snap.faceBlend; g.walkPhase = snap.walkPhase;
      g.gliding = snap.gliding; g.blinkAiming = snap.blinkAiming; g.blinkFlashT = snap.blinkFlashT;
      g.afterimageT = snap.afterimageT; g.slashT = snap.slashT; g.slashDur = snap.slashDur; g.slashDir = snap.slashDir;
      g.squashY = snap.squashY; g.groundZ = snap.groundZ; g.airHeight = snap.airHeight; g.onGround = snap.onGround;
      g.ghosts = snap.ghosts;
    }

    function stepHeroChoreography(g, hero, beat, bt, walkPhase) {
      const cx = ROOM_W * 0.5;
      const cy = ROOM_H * 0.58;
      g.gliding = false; g.blinkAiming = false; g.blinkFlashT = 0; g.afterimageT = 0;
      g.slashT = 0; g.squashY = 1; g.pz = 0; g.pvx = 0; g.pvy = 0; g.ghosts = [];
      g.walkPhase = walkPhase;
      const hSpd = (hero && hero.speed) || 344;

      if (beat === "idle") {
        g.px = cx; g.py = cy; g.pFacing = 1;
      } else if (beat === "walk" || beat === "sprint") {
        const isSprint = beat === "sprint";
        const span = isSprint ? 190 : 120;
        const rate = isSprint ? 2.4 : 1.4;
        const ph = bt * rate;
        g.px = cx + Math.sin(ph) * span;
        g.py = cy;
        g.pFacing = Math.cos(ph) >= 0 ? 1 : -1;
        g.pvx = Math.cos(ph) * hSpd * (isSprint ? 0.96 : 0.45);
      } else if (beat === "jump-glide") {
        const u = ((bt % 2.0) + 2.0) % 2.0;
        g.px = cx + Math.sin(bt * 1.6) * 95;
        g.py = cy;
        g.pFacing = Math.cos(bt * 1.6) >= 0 ? 1 : -1;
        g.pvx = Math.cos(bt * 1.6) * 180;
        if (u < 0.35) g.pz = Math.sin((u / 0.35) * Math.PI * 0.5) * 118;
        else if (u < 1.55) { g.pz = Math.max(0, (1 - ((u - 0.35) / 1.2) * 0.92) * 118); g.gliding = true; }
        else if (u < 1.78) g.squashY = 0.78 + ((u - 1.55) / 0.23) * 0.22;
      } else if (beat === "slash") {
        const swDur = 0.42;
        const swU = (bt % swDur) / swDur;
        g.px = cx + Math.sin(swU * Math.PI) * 28;
        g.py = cy; g.pFacing = 1;
        g.slashDur = swDur;
        g.slashT = Math.max(0.001, (1 - swU) * swDur);
        g.slashDir = (Math.floor(bt / swDur) % 3) % 2 === 1 ? -1 : 1;
      } else if (beat === "blink") {
        const bu = ((bt % 2.0) + 2.0) % 2.0;
        if (bu < 0.45) {
          g.px = cx - 140; g.pFacing = 1; g.blinkAiming = true;
        } else if (bu < 0.92) {
          const k = (bu - 0.45) / 0.47;
          g.px = cx - 140 + (1 - Math.pow(1 - k, 3)) * 280;
          g.pFacing = 1; g.pvx = 460; g.blinkFlashT = 0.22; g.afterimageT = 0.2;
          for (let gi = 1; gi <= 3; gi += 1) g.ghosts.push({ x: g.px - gi * 44, y: cy, z: 0, life: 0.28 - gi * 0.065 });
        } else if (bu < 1.35) {
          g.px = cx + 140; g.pFacing = -1; g.blinkAiming = true;
        } else {
          const k = (bu - 1.35) / 0.65;
          g.px = cx + 140 - (1 - Math.pow(1 - k, 3)) * 280;
          g.pFacing = -1; g.pvx = -460; g.blinkFlashT = 0.22; g.afterimageT = 0.2;
          for (let gi = 1; gi <= 3; gi += 1) g.ghosts.push({ x: g.px + gi * 44, y: cy, z: 0, life: 0.28 - gi * 0.065 });
        }
        g.py = cy;
      }
      g.faceBlend = g.pFacing; g.groundZ = 0; g.airHeight = g.pz; g.onGround = g.pz <= 0.5;
    }

    function stepEnemiesChoreography(g, t) {
      const cyc = ((t % 6.0) + 6.0) % 6.0;
      for (let i = 0; i < g.enemies.length; i += 1) {
        const e = g.enemies[i];
        e.hp = e.maxHp; e.spawnT = 0; e.windupT = 0; e.chargeT = 0; e.stunT = 0; e.hitFlash = 0; e._execReady = false;
        const hx = typeof e._homeX === "number" ? e._homeX : e.x;
        const hy = typeof e._homeY === "number" ? e._homeY : e.y;
        if (e.kind === 10) {
          e.x = hx + Math.sin(t * 0.9) * 34;
          e.y = hy + Math.sin(t * 1.4) * 14;
          e.bossPhase = cyc >= 3.2 ? 3 : 1;
          e.facingAng = Math.atan2(g.py - e.y, g.px - e.x);
          continue;
        }
        const ph = t * 1.8 + i * 1.1;
        e.x = hx + Math.sin(ph) * (e.isFlying ? 46 : 38);
        e.y = hy + Math.cos(ph * 0.8) * (e.isFlying ? 18 : 10);
        e.vx = Math.cos(ph) * (e.isFlying ? 110 : 88);
        e.vy = -Math.sin(ph * 0.8) * 18;
        e.facingAng = e.vx >= 0 ? 0 : Math.PI;
        if (e.isFlying) {
          e.z = e.cruiseZ + Math.sin(t * 2.6 + i) * 22;
          if (cyc < 2.2) e.flyState = "hover";
          else if (cyc < 3.4) { e.flyState = "dive_windup"; e.windupT = 0.3; e.diveTx = g.px; e.diveTy = g.py; }
          else if (cyc < 4.4) { e.flyState = "diving"; e.chargeT = 0.3; e.z = Math.max(40, e.cruiseZ - 65); }
          else e.flyState = "hover";
        } else {
          if (cyc < 2.4) { /* patrol */ }
          else if (cyc < 3.5) { e.windupT = 0.35; e.vx = 0; }
          else if (cyc < 4.5) { e.chargeT = 0.35; e.x += (e.vx >= 0 ? 18 : -18); }
          else { e.stunT = 0.35; e._execReady = cyc >= 5.2; e.vx = 0; }
        }
      }
    }

    return {
      ROOM_W, ROOM_H, SPEED_STEPS, FOE_PRESETS, ACTION_MODES, ACTION_B_MODES,
      variants, registerVariant, listVariants, makeEnemy, spawnFoePreset,
      resolveActionBeat, getActionLoopDur, walkPhaseForBeat, snapshotHeroPose, restoreHeroPose,
      stepHeroChoreography, stepEnemiesChoreography,
    };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
