(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.combatStatus = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  return function attach_combatStatus(ctx) {
    const { g, content, opts, director, paperMathMod, paperDirMod, PI, clamp, makeRng, compactInPlace, onSfx, onLoreUnlock, onCutsceneSeen, onProgressionChange } = ctx;
    const { CARD_TRAP, CARDS } = content;
    function applyStaticStack(e, stacksToAdd, allowDischarge) {
      if (!e || e.hp <= 0 || e.spawnT > 0) return;
      e.shockStacks = Math.min(6, (e.shockStacks || 0) + stacksToAdd);
      if (allowDischarge) {
        const surf = typeof ctx.querySurfaceAt === "function" ? ctx.querySurfaceAt(e.x, e.y) : null;
        if ((e.burnStacks || 0) > 0 || surf === "wet") {
          evaluateAndApplyChemistry(e, "shock", surf, false);
        }
      }
      if (allowDischarge && e.shockStacks >= 3) {
        triggerTeslaChain(e);
      }
    }

    function applyBurnStack(e, stacksToAdd) {
      if (!e || e.hp <= 0 || e.spawnT > 0) return;
      e.burnStacks = Math.min(6, (e.burnStacks || 0) + stacksToAdd);
      e.burnT = 4.5;
      const surf = typeof ctx.querySurfaceAt === "function" ? ctx.querySurfaceAt(e.x, e.y) : null;
      if (surf === "oil") {
        evaluateAndApplyChemistry(e, "burn", "oil", false);
      }
    }

    function triggerTeslaChain(origin) {
      if (!origin) return 0;
      const stacks = origin.shockStacks || 0;
      if (stacks < 3) return 0;
      origin.shockStacks = 0;
      const floorScale = 1 + (g.floorNum - 1) * 0.24;
      const elemMult = (g.heroIdx === 3 && ctx.hasHeroTrait()) ? 1.20 : 1.0;
      const chainDmg = Math.round(34 * stacks * floorScale * ctx.getBranchMasteryMult(2) * elemMult);
      ctx.spawnRing(origin.x, origin.y, 175, "#38bdf8", 0.34);
      ctx.spawnText(origin.x, origin.y - origin.radius - 32, `TESLA CHAIN! ${chainDmg}`, "#67e8f9");
      onSfx("railgun");
      let chained = 0;
      for (const o of g.enemies.slice()) {
        if (!o || o.hp <= 0 || o.spawnT > 0) continue;
        if (o === origin || (chained < 4 && Math.hypot(o.x - origin.x, o.y - origin.y) < 260)) {
          o.exposedT = 4.0;
          if (o !== origin) chained += 1;
          ctx.damageEnemy(o, chainDmg, 110, Math.atan2(o.y - origin.y, o.x - origin.x), o === origin ? "TESLA!" : "ARC!", false, origin.x, origin.y, false, false);
        }
      }
      return chainDmg;
    }

    function triggerAegisThorns(srcX, srcY) {
      if (!ctx.hasAegisThorns()) return 0;
      const floorScale = 1 + (g.floorNum - 1) * 0.20;
      const thornDmg = Math.round((g.armor * 10 + g.roomShieldHp * 1.4) * floorScale * ctx.getBranchMasteryMult(2));
      if (thornDmg <= 0) return 0;
      ctx.spawnRing(srcX, srcY, 210, "#cbd5e1", 0.36);
      ctx.spawnText(srcX, srcY - g.pz - 56, `AEGIS THORNS! ${thornDmg}`, "#e2e8f0");
      if (g.blinkCharges < g.blinkMaxCharges) g.blinkCharges += 1;
      for (const e of g.enemies.slice()) {
        if (!e || e.hp <= 0 || e.spawnT > 0) continue;
        if (Math.hypot(e.x - srcX, e.y - srcY) < 210 + e.radius) {
          e.exposedT = 4.0;
          ctx.damageEnemy(e, thornDmg, 280, Math.atan2(e.y - srcY, e.x - srcX), "THORNS!", false, srcX, srcY, false, false);
        }
      }
      return thornDmg;
    }

    function triggerSolarFlare(origin) {
      if (!origin) return 0;
      const stacks = origin.burnStacks || 0;
      if (stacks <= 0) return 0;
      origin.burnStacks = 0;
      origin.burnT = 0;
      const floorScale = 1 + (g.floorNum - 1) * 0.25;
      const elemMult = (g.heroIdx === 3 && ctx.hasHeroTrait()) ? 1.20 : 1.0;
      const flareDmg = Math.round(36 * stacks * floorScale * elemMult);
      ctx.spawnRing(origin.x, origin.y, 170, "#facc15", 0.38);
      ctx.spawnText(origin.x, origin.y - origin.radius - 36, `SOLAR FLARE! ${flareDmg}`, "#facc15");
      onSfx("explosion");
      for (const o of g.enemies.slice()) {
        if (!o || o.hp <= 0 || o.spawnT > 0) continue;
        if (Math.hypot(o.x - origin.x, o.y - origin.y) < 170 + o.radius) {
          o.exposedT = 4.0;
          if (o !== origin) applyBurnStack(o, 1);
          ctx.damageEnemy(o, flareDmg, 240, Math.atan2(o.y - origin.y, o.x - origin.x), "FLARE!", false, origin.x, origin.y, false, false);
        }
      }
      return flareDmg;
    }

    function triggerRoomTrap(reason, targetEnemy = null) {
      if (!g.trapArmed) return false;
      const trapId = g.roomHand.find((cid) => CARDS[cid] && CARDS[cid].type === CARD_TRAP);
      if (trapId === undefined) return false;
      g.trapArmed = false;
      g.trapCooldown = 8.0;
      g.trapsSprung += 1;
      const tdef = CARDS[trapId];
      const tagFusionBonus = ctx.hasFusion(tdef.tag) ? 1.65 : 1.0;
      const floorScale = 1 + (g.floorNum - 1) * 0.20;
      const trapMult = tagFusionBonus * floorScale;
      g.trapFlashT = 1.8;
      g.trapFlashText = `TRAP SPRUNG: ${tdef.name.toUpperCase()}!`;
      ctx.spawnRing(g.px, g.py, 210, "#e879f9", 0.45);
      onSfx("crit");

      if (trapId === 12) {
        for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 220) {
          e.exposedT = 4.0;
          ctx.damageEnemy(e, Math.round(48 * trapMult), 260, Math.atan2(e.y - g.py, e.x - g.px), "AMBUSH!", false, g.px, g.py, false, false);
        }
      } else if (trapId === 13) {
        for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 220) {
          e.slowT = 3.5; if (ctx.applyEnemyStun) ctx.applyEnemyStun(e, 1.2); else e.stunT = Math.max(e.stunT, 1.2); e.exposedT = 4.0;
          ctx.damageEnemy(e, Math.round(35 * trapMult), 160, Math.atan2(e.y - g.py, e.x - g.px), "SNARED!", false, g.px, g.py, false, false);
        }
      } else if (trapId === 14) {
        g.eprojs = [];
        for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 260) {
          e.exposedT = 4.0;
          ctx.damageEnemy(e, Math.round(44 * trapMult), 420, Math.atan2(e.y - g.py, e.x - g.px), "MIRROR!", false, g.px, g.py, false, false);
        }
      } else if (trapId === 15) {
        for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 220) {
          e.exposedT = 4.0;
          ctx.damageEnemy(e, Math.round(42 * trapMult), 380, Math.atan2(e.y - g.py, e.x - g.px), "UPDRAFT!", false, g.px, g.py, true, false);
        }
      } else if (trapId === 16) {
        g.roomShieldHp += 25;
        for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 210) {
          if (ctx.applyEnemyStun) ctx.applyEnemyStun(e, 1.5); else e.stunT = Math.max(e.stunT, 1.5); e.exposedT = 4.0;
        }
        if (ctx.hasAegisThorns()) triggerAegisThorns(g.px, g.py);
      } else if (trapId === 17) {
        for (const e of g.enemies.slice()) if (e && e.hp > 0 && e.spawnT <= 0 && Math.hypot(e.x - g.px, e.y - g.py) < 320) {
          e.exposedT = 4.0;
          applyBurnStack(e, 2);
          ctx.damageEnemy(e, Math.round(65 * trapMult), 380, Math.atan2(e.y - g.py, e.x - g.px), "SOLAR NOVA!", false, g.px, g.py, true, false);
        }
      }
      if (targetEnemy && targetEnemy.hp > 0) targetEnemy.exposedT = 4.0;
      void reason;
      return true;
    }

    function evaluateAndApplyChemistry(target, incomingTag, surfaceTag, wallSlam) {
      const chem = (typeof globalThis !== "undefined" && globalThis.B2eCombatChemistry) ? globalThis.B2eCombatChemistry : null;
      if (!chem || typeof chem.evaluateChemistry !== "function" || !target || target.hp <= 0) return null;
      if ((target._chemAt || 0) > (g.time || 0) - 0.65) return null;
      const tags = [];
      if ((target.shockStacks || 0) > 0) tags.push("shock");
      if ((target.burnStacks || 0) > 0) tags.push("burn");
      if ((target.slowT || 0) > 0) tags.push("frost");
      if ((target.exposedT || 0) > 0) tags.push("exposed");
      const rx = chem.evaluateChemistry({ targetTags: tags, incomingTag, surfaceTag, wallSlam });
      if (!rx || !rx.triggered) return rx;
      target._chemAt = g.time || 0;
      const baseDmg = Math.max(18, Math.round(28 * (1 + (g.floorNum - 1) * 0.22) * (rx.dmgMult || 1.4)));
      ctx.spawnRing(target.x, target.y, rx.aoeRadius || 160, rx.color || "#38bdf8", 0.38);
      ctx.spawnText(target.x, target.y - (target.radius || 28) - 42, rx.label + " " + baseDmg, rx.color || "#facc15");
      if (typeof ctx.onChemistryReaction === "function") ctx.onChemistryReaction(rx, target);
      for (const o of g.enemies.slice()) {
        if (!o || o.hp <= 0 || o.spawnT > 0) continue;
        if (Math.hypot(o.x - target.x, o.y - target.y) <= (rx.aoeRadius || 160) + (o.radius || 24)) {
          if (rx.stunSec > 0 && ctx.applyEnemyStun) ctx.applyEnemyStun(o, rx.stunSec);
          if (rx.extraStatus === "exposed") o.exposedT = Math.max(o.exposedT || 0, 3.5);
          if (rx.extraStatus === "burn") applyBurnStack(o, 1);
          ctx.damageEnemy(o, o === target ? baseDmg : Math.round(baseDmg * 0.55), rx.knockback || 180, Math.atan2(o.y - target.y, o.x - target.x), rx.id, false, target.x, target.y, false, false);
        }
      }
      return rx;
    }

    ctx.applyStaticStack = applyStaticStack; ctx.applyBurnStack = applyBurnStack; ctx.triggerTeslaChain = triggerTeslaChain; ctx.triggerAegisThorns = triggerAegisThorns; ctx.triggerSolarFlare = triggerSolarFlare; ctx.triggerRoomTrap = triggerRoomTrap; ctx.evaluateAndApplyChemistry = evaluateAndApplyChemistry;
  };
});
