(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.demoHumanBrain = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var WHISKER_ANGLES = [0, 0.61, -0.61, 1.26, -1.26];

  function wrapAngle(a) {
    var PI = Math.PI;
    while (a > PI) a -= PI * 2;
    while (a < -PI) a += PI * 2;
    return a;
  }

  function cloneProfileFallback(prof) {
    return JSON.parse(JSON.stringify(prof));
  }

  return function attach_demoHumanBrain(ctx) {
    var g = ctx.g;
    var content = ctx.content || {};
    var PI = ctx.PI || Math.PI;
    var clamp = ctx.clamp || function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
    var rand = ctx.rand || Math.random;
    var ROOM_W = content.ROOM_W || 1920;
    var ROOM_H = content.ROOM_H || 1080;
    var OBJ_KOTH = content.OBJ_KOTH;
    var OBJ_BEACONS = content.OBJ_BEACONS;
    var OBJ_VIP = content.OBJ_VIP;

    var profilerMod = null;
    if (typeof require === "function") {
      try { profilerMod = require("./gameplay-profiler"); } catch (e) { profilerMod = null; }
    } else if (typeof globalThis !== "undefined" && globalThis.BlinkEngineModules && globalThis.BlinkEngineModules.gameplayProfiler) {
      profilerMod = globalThis.BlinkEngineModules.gameplayProfiler;
    }

    var activeProfile = profilerMod && profilerMod.DEFAULT_HUMAN_PROFILE
      ? profilerMod.cloneProfile(profilerMod.DEFAULT_HUMAN_PROFILE)
      : {
          version: 1,
          source: "default-human-baseline",
          trainedFromCount: 0,
          trainedDurationSec: 0,
          updatedAt: null,
          params: {
            reactionDelaySec: 0.27, aimSlewDegS: 480, aimJitterDeg: 4.5,
            preferredDistMin: 88, preferredDistMax: 215, moveSmoothK: 10.5,
            commitMinSec: 0.28, commitMaxSec: 0.72, microPauseChance: 0.14,
            microPauseDurSec: 0.24, strafeFlipMinSec: 1.1, strafeFlipMaxSec: 2.6,
            slashComboTarget: 2.4, slashCadenceSec: 0.24, blinkHoldMinSec: 0.14,
            blinkHoldMaxSec: 0.42, blinkAggression: 0.48, dodgeOnsetPx: 145,
            dodgeCommitSec: 0.34, jumpFrequency: 0.18, shockwaveMarginPx: 64,
            flaskHpThreshold: 0.48, lootCollectChance: 0.85, crateSmashChance: 0.65,
            postClearPauseSec: 0.32, menuStepSec: 0.95
          }
        };

    function randRange(lo, hi) {
      return lo + rand() * Math.max(0, hi - lo);
    }

    function getDemoProfile() {
      return profilerMod && profilerMod.cloneProfile
        ? profilerMod.cloneProfile(activeProfile)
        : cloneProfileFallback(activeProfile);
    }

    function setDemoProfile(nextProf) {
      if (!nextProf || typeof nextProf !== "object") return getDemoProfile();
      if (profilerMod && profilerMod.cloneProfile) {
        activeProfile = profilerMod.cloneProfile(nextProf);
      } else {
        activeProfile = cloneProfileFallback(nextProf);
      }
      return getDemoProfile();
    }

    function resetDemoBrainState() {
      g.demoSmoothX = 0;
      g.demoSmoothY = 0;
      g.demoAimAng = g.pAngle || 0;
      g.demoNoisePhase = rand() * PI * 2;
      g.demoQteDelayT = -1;
      g.demoFlaskDelayT = -1;
      g.demoShockDelayT = -1;
      g.demoDodgeT = 0;
      g.demoDodgeX = 0;
      g.demoDodgeY = 0;
      g.demoDetourT = 0;
      g.demoDetourAng = 0;
      g.demoSnagT = 0;
      g.demoSnagX = g.px || 0;
      g.demoSnagY = g.py || 0;
      g.demoCombatState = "reposition";
      g.demoSlashBurstLeft = 0;
      g.demoSlashGapT = 0;
      g.demoBlinkHoldTotal = 0.25;
      g.demoPauseT = 0;
      g.demoCommitT = 0;
      g.demoPostClearPauseT = 0;
      g.demoLastClearedKey = "";
      g.demoPostClearDone = false;
      g.demoLootSkipUid = -1;
      g.demoCrateSkipKey = "";
      g.demoMenuStepDur = activeProfile.params.menuStepSec || 0.95;
    }

    function pointBlockedPenalty(rm, px, py, targetZ) {
      var pen = 0;
      if (!rm) return pen;
      var wb = (rm.visionMap && rm.visionMap.walkBounds) || (rm.visionGrid && rm.visionGrid.walkBounds);
      if (wb) {
        if (px < wb.minX + 26 || px > wb.maxX - 26 || py < wb.minY + 26 || py > wb.maxY - 26) pen += 4.5;
      } else if (px < 56 || px > ROOM_W - 56 || py < 56 || py > ROOM_H - 56) {
        pen += 4.5;
      }
      if (rm.visionGrid && rm.visionGrid.data) {
        var grid = rm.visionGrid;
        var cs = grid.cellSize || 12;
        var gx = Math.floor(px / cs);
        var gy = Math.floor(py / cs);
        if (gx < 0 || gy < 0 || gx >= grid.width || gy >= grid.height) {
          pen += 5.0;
        } else {
          var cell = grid.data[gy * grid.width + gx];
          if (cell === 0) pen += 5.0;
          else if (cell === 2 && (g.pz + 24) < 64) pen += 3.0;
          else if (cell === 3 && (g.pz + 24) < 128) pen += 3.5;
        }
      }
      var pillars = rm.pillars || [];
      for (var i = 0; i < pillars.length; i += 1) {
        var pl = pillars[i];
        if (px > pl.x - 24 && px < pl.x + pl.w + 24 && py > pl.y - 24 && py < pl.y + pl.h + 24) {
          pen += 3.8;
        }
      }
      var gaps = rm.gaps || [];
      for (var gi = 0; gi < gaps.length; gi += 1) {
        var gp = gaps[gi];
        if (px > gp.x - 12 && px < gp.x + gp.w + 12 && py > gp.y - 12 && py < gp.y + gp.h + 12) {
          pen += 2.6;
        }
      }
      if (g.pz <= 10 && targetZ <= 10 && rm.plats) {
        for (var pi = 0; pi < rm.plats.length; pi += 1) {
          var plat = rm.plats[pi];
          if (plat.floating) continue;
          if (px > plat.x - 20 && px < plat.x + plat.w + 20 && py > plat.y - 20 && py < plat.y + plat.h + 20) {
            pen += 2.4;
          }
        }
      }
      return pen;
    }

    function applySmoothMove(wantX, wantY, rawDt) {
      var p = activeProfile.params;
      var mag = Math.hypot(wantX, wantY);
      var nx = mag > 1 ? wantX / mag : wantX;
      var ny = mag > 1 ? wantY / mag : wantY;
      var k = Math.min(1, rawDt * (p.moveSmoothK || 10.5));
      g.demoSmoothX = (g.demoSmoothX || 0) + (nx - (g.demoSmoothX || 0)) * k;
      g.demoSmoothY = (g.demoSmoothY || 0) + (ny - (g.demoSmoothY || 0)) * k;
      var sm = Math.hypot(g.demoSmoothX, g.demoSmoothY);
      g.moveX = sm > 1 ? g.demoSmoothX / sm : g.demoSmoothX;
      g.moveY = sm > 1 ? g.demoSmoothY / sm : g.demoSmoothY;
    }

    function demoSteerHuman(rm, tx, ty, rawDt, opts) {
      var o = opts && typeof opts === "object" ? opts : {};
      var targetZ = typeof o.targetZ === "number" ? o.targetZ : 0;
      var dx = tx - g.px;
      var dy = ty - g.py;
      var dl = Math.hypot(dx, dy);
      if (dl <= (o.stopDist || 8)) {
        applySmoothMove(0, 0, rawDt);
        g.demoSnagT = 0;
        return dl;
      }

      var baseAng = Math.atan2(dy, dx);
      if ((g.demoDetourT || 0) > 0) {
        g.demoDetourT = Math.max(0, g.demoDetourT - rawDt);
        applySmoothMove(Math.cos(g.demoDetourAng), Math.sin(g.demoDetourAng), rawDt);
        return dl;
      }

      var bestAng = baseAng;
      var bestCost = 9999;
      for (var wi = 0; wi < WHISKER_ANGLES.length; wi += 1) {
        var off = WHISKER_ANGLES[wi];
        var ang = baseAng + off;
        var ca = Math.cos(ang);
        var sa = Math.sin(ang);
        var p1 = pointBlockedPenalty(rm, g.px + ca * 34, g.py + sa * 34, targetZ);
        var p2 = pointBlockedPenalty(rm, g.px + ca * 68, g.py + sa * 68, targetZ) * 0.65;
        var turnCost = Math.abs(off) * 0.55;
        var bias = wi === 0 ? 0 : (Math.sign(off) === (g.demoStrafeDir || 1) ? -0.06 : 0.06);
        var cost = p1 + p2 + turnCost + bias;
        if (cost < bestCost) {
          bestCost = cost;
          bestAng = ang;
        }
      }

      g.demoSnagT = (g.demoSnagT || 0) + rawDt;
      if (g.demoSnagT >= 0.45) {
        var disp = Math.hypot(g.px - (g.demoSnagX || 0), g.py - (g.demoSnagY || 0));
        if (disp < 14 && (g.hitstop || 0) <= 0 && !g.blinkAiming) {
          var sign = (g.demoStrafeDir || 1);
          g.demoDetourAng = baseAng + sign * 1.45;
          g.demoDetourT = 0.58;
          g.demoStrafeDir = -sign;
        }
        g.demoSnagT = 0;
        g.demoSnagX = g.px;
        g.demoSnagY = g.py;
      }

      applySmoothMove(Math.cos(bestAng), Math.sin(bestAng), rawDt);
      return dl;
    }

    function demoSlewAim(tx, ty, rawDt) {
      var p = activeProfile.params;
      g.demoNoisePhase = (g.demoNoisePhase || 0) + rawDt * 2.9;
      var jitterRad = ((p.aimJitterDeg || 4.5) * PI) / 180;
      var noise = (Math.sin(g.demoNoisePhase) * 0.6 + Math.sin(g.demoNoisePhase * 2.3) * 0.4) * jitterRad;
      var targetAng = Math.atan2(ty - g.py, tx - g.px) + noise;
      var cur = typeof g.pAngle === "number" ? g.pAngle : 0;
      var diff = wrapAngle(targetAng - cur);
      var maxStep = (((p.aimSlewDegS || 480) * PI) / 180) * Math.max(0.008, rawDt);
      var next = cur + clamp(diff, -maxStep, maxStep);
      g.demoAimAng = next;
      g.pAngle = next;
      g.aimActive = true;
      g.aimX = Math.cos(next) * 180;
      g.aimY = Math.sin(next) * 180;
      return Math.abs(wrapAngle(Math.atan2(ty - g.py, tx - g.px) - next));
    }

    function demoHandleReactions(rm, rawDt) {
      var p = activeProfile.params;
      // 1. Human-latency QTE reaction (never 0ms tick-0 resolution!)
      if (g.qte && g.qte.active) {
        if ((g.demoQteDelayT || -1) < 0) {
          g.demoQteDelayT = clamp(p.reactionDelaySec * (0.78 + rand() * 0.44), 0.14, 0.55);
        } else {
          g.demoQteDelayT -= rawDt;
          if (g.demoQteDelayT <= 0) {
            g.demoQteDelayT = -1;
            if (g.qte.btn === 2 || (g.demoRunIdx % 2 === 0)) ctx.executeBlink(true);
            else ctx.executeQteCounter();
          }
        }
      } else {
        g.demoQteDelayT = -1;
      }

      // 2. Shockwave jump with human reaction margin
      var shocks = g.shocks || [];
      var wantsShockJump = false;
      for (var si = 0; si < shocks.length; si += 1) {
        var sw = shocks[si];
        if (!sw || sw.jumpedOver) continue;
        var sd = Math.hypot(g.px - sw.x, g.py - sw.y);
        if (sd > sw.r - 10 && sd < sw.r + (p.shockwaveMarginPx || 64) && g.pz <= 2) {
          wantsShockJump = true;
          break;
        }
      }
      if (wantsShockJump) {
        if ((g.demoShockDelayT || -1) < 0) {
          g.demoShockDelayT = clamp(p.reactionDelaySec * 0.42, 0.08, 0.22);
        } else {
          g.demoShockDelayT -= rawDt;
          if (g.demoShockDelayT <= 0) {
            g.jumpReq = true;
            g.jumpHeld = true;
            g.demoShockDelayT = -1;
          }
        }
      } else {
        g.demoShockDelayT = -1;
      }

      // 3. Field Flask healing habit
      var hpRatio = (g.hp || 0) / Math.max(1, g.maxHp || 1);
      if (hpRatio <= (p.flaskHpThreshold || 0.48) && (g.flaskCharges || 0) > 0 && typeof ctx.useFieldFlask === "function") {
        if ((g.demoFlaskDelayT || -1) < 0) {
          g.demoFlaskDelayT = 0.25;
        } else {
          g.demoFlaskDelayT -= rawDt;
          if (g.demoFlaskDelayT <= 0) {
            g.demoFlaskDelayT = -1;
            ctx.useFieldFlask(false);
          }
        }
      } else {
        g.demoFlaskDelayT = -1;
      }
    }

    function pickCombatTarget(rm) {
      var enemies = g.enemies || [];
      var tgt = null;
      var bd = 99999;
      for (var i = 0; i < enemies.length; i += 1) {
        var e = enemies[i];
        if (!e || e.hp <= 0 || e.spawnT > 0) continue;
        if (rm.objType === OBJ_VIP && e.isVip) {
          return { enemy: e, dist: Math.hypot(e.x - g.px, e.y - g.py) };
        }
        var d = Math.hypot(e.x - g.px, e.y - g.py);
        if (d < bd) { bd = d; tgt = e; }
      }
      return tgt ? { enemy: tgt, dist: bd } : null;
    }

    function updateProjectileDodge(rawDt) {
      var p = activeProfile.params;
      if ((g.demoDodgeT || 0) > 0) {
        g.demoDodgeT = Math.max(0, g.demoDodgeT - rawDt);
        return true;
      }
      var eprojs = g.eprojs || [];
      var onset = p.dodgeOnsetPx || 145;
      var best = null;
      var bd = onset;
      for (var i = 0; i < eprojs.length; i += 1) {
        var ep = eprojs[i];
        if (!ep) continue;
        var d = Math.hypot(g.px - ep.x, g.py - ep.y);
        if (d < bd && d > 1) { bd = d; best = ep; }
      }
      if (!best) return false;
      var pvLen = Math.hypot(best.vx || 0, best.vy || 0);
      var px = pvLen > 1 ? (-best.vy / pvLen) : (-(g.py - best.y) / bd);
      var py = pvLen > 1 ? (best.vx / pvLen) : ((g.px - best.x) / bd);
      var side = ((g.px - best.x) * px + (g.py - best.y) * py) >= 0 ? 1 : -1;
      g.demoDodgeX = px * side;
      g.demoDodgeY = py * side;
      g.demoDodgeT = p.dodgeCommitSec || 0.34;
      return true;
    }

    function demoStepCombat(rm, rawDt) {
      var p = activeProfile.params;
      var found = pickCombatTarget(rm);
      var tgt = found ? found.enemy : null;
      var dl = found ? found.dist : 9999;

      if ((g.demoPauseT || 0) > 0) {
        g.demoPauseT = Math.max(0, g.demoPauseT - rawDt);
        applySmoothMove(0, 0, rawDt);
        if (tgt) demoSlewAim(tgt.x, tgt.y, rawDt);
        return;
      }

      var hasDodge = updateProjectileDodge(rawDt);
      if (hasDodge) {
        demoSteerHuman(rm, g.px + g.demoDodgeX * 140, g.py + g.demoDodgeY * 140, rawDt, { targetZ: 0 });
        if (tgt) demoSlewAim(tgt.x, tgt.y, rawDt);
        return;
      }

      // Objective override: KOTH or Beacons
      if (rm.objType === OBJ_KOTH && Math.hypot(g.px - rm.kothX, g.py - rm.kothY) > rm.kothR * 0.72) {
        demoSteerHuman(rm, rm.kothX, rm.kothY, rawDt, { targetZ: 0 });
      } else if (rm.objType === OBJ_BEACONS && rm.beacons) {
        var bidx = -1;
        var bbd = 9999;
        for (var bi = 0; bi < rm.beacons.length; bi += 1) {
          if (!rm.beacons[bi].active) {
            var dd = Math.hypot(rm.beacons[bi].x - g.px, rm.beacons[bi].y - g.py);
            if (dd < bbd) { bbd = dd; bidx = bi; }
          }
        }
        if (bidx >= 0) {
          demoSteerHuman(rm, rm.beacons[bidx].x, rm.beacons[bidx].y, rawDt, { targetZ: 0 });
        }
      } else if (tgt) {
        var rx = (tgt.x - g.px) / Math.max(1, dl);
        var ry = (tgt.y - g.py) / Math.max(1, dl);
        var tx = -ry * (g.demoStrafeDir || 1);
        var ty = rx * (g.demoStrafeDir || 1);
        var minD = g.demoCombatState === "combo_engage" ? Math.max(48, (ctx.getSlashReach ? ctx.getSlashReach() : 96) * 0.72) : p.preferredDistMin;
        var maxD = p.preferredDistMax;
        var pull = dl > maxD ? 0.92 : (dl < minD ? -0.58 : 0.14);
        var wx = g.px + (rx * pull + tx * 0.85) * 160;
        var wy = g.py + (ry * pull + ty * 0.85) * 160;
        demoSteerHuman(rm, wx, wy, rawDt, { targetZ: 0 });
      } else {
        applySmoothMove(0, 0, rawDt);
        return;
      }

      if (!tgt) return;
      var aimErr = demoSlewAim(tgt.x, tgt.y, rawDt);
      if (g.demoReadT > 0) return;

      var slashReach = ctx.getSlashReach ? ctx.getSlashReach() : 96;
      var blinkRange = (ctx.getBlinkRange ? ctx.getBlinkRange() : 280) + (tgt.isFlying ? 64 : 26);

      // Active aimed Blink hold state
      if (g.demoCombatState === "blink_aim" || g.demoAimT > 0) {
        g.blinkHeld = true;
        g.demoAimT -= rawDt;
        if (g.demoAimT <= 0 && g.blinkCharges > 0) {
          g.blinkHeld = false;
          g.demoCombatState = "reposition";
          if (aimErr < 0.75) ctx.executeBlink(false);
        }
        return;
      }

      // Active melee combo burst
      if (g.demoCombatState === "combo_engage") {
        g.demoSlashGapT = Math.max(0, (g.demoSlashGapT || 0) - rawDt);
        if (tgt.dashOnly || dl > slashReach + 55) {
          g.demoCombatState = "reposition";
        } else if (g.demoSlashGapT <= 0 && g.slashCd <= 0 && dl <= slashReach + 26) {
          g.slashReq = true;
          g.demoSlashBurstLeft -= 1;
          g.demoSlashGapT = (p.slashCadenceSec || 0.24) * (0.85 + rand() * 0.35);
          if (g.demoSlashBurstLeft <= 0) {
            g.demoCombatState = "reposition";
            if (rand() < (p.microPauseChance || 0.14)) {
              g.demoPauseT = (p.microPauseDurSec || 0.24) * (0.7 + rand() * 0.6);
            }
          }
        }
        return;
      }

      // State transitions from reposition
      var canBlink = g.blinkCharges > 0 && dl <= blinkRange && (tgt.dashOnly || tgt.exposedT > 0 || tgt.hp < 140 || (g.blinkCharges >= g.blinkMaxCharges && rand() < p.blinkAggression));
      if (canBlink && (tgt.dashOnly || tgt.exposedT > 0 || rand() < p.blinkAggression * 0.22)) {
        if (g.pz <= 2 && tgt.isFlying && rand() < p.jumpFrequency) { g.jumpReq = true; g.jumpHeld = true; }
        g.demoCombatState = "blink_aim";
        g.demoAimT = randRange(p.blinkHoldMinSec, p.blinkHoldMaxSec);
        g.blinkHeld = true;
        return;
      }
      if (!tgt.dashOnly && dl <= slashReach + 22 && g.slashCd <= 0) {
        g.demoCombatState = "combo_engage";
        var baseHits = p.slashComboTarget || 2.4;
        g.demoSlashBurstLeft = clamp(Math.round(baseHits + (rand() - 0.5) * 1.1), 1, 3);
        g.demoSlashGapT = 0;
        return;
      }
      if (g.pz <= 2 && rand() < (p.jumpFrequency || 0.18) * rawDt * 0.6) {
        g.jumpReq = true;
        g.jumpHeld = true;
      }
    }

    function demoStepPostClear(rm, rawDt) {
      var p = activeProfile.params;
      if (rm.stairUp) return false;
      var ck = g.floorNum + ":" + g.roomZ + ":" + g.roomX + ":" + g.roomY;
      if (g.demoLastClearedKey !== ck) {
        g.demoLastClearedKey = ck;
        g.demoPostClearPauseT = (p.postClearPauseSec || 0.32) * (0.75 + rand() * 0.5);
        g.demoPostClearDone = false;
      }
      if (g.demoPostClearPauseT > 0) {
        g.demoPostClearPauseT = Math.max(0, g.demoPostClearPauseT - rawDt);
        applySmoothMove(0, 0, rawDt);
        return true;
      }
      // Pick up nearby ground loot
      if (typeof ctx.getNearestGroundLoot === "function" && typeof ctx.pickupGroundLoot === "function" && rand() < (p.lootCollectChance || 0.85)) {
        var gl = ctx.getNearestGroundLoot(280);
        if (gl && gl.uid !== g.demoLootSkipUid) {
          var gdl = demoSteerHuman(rm, gl.x, gl.y, rawDt, { targetZ: 0 });
          if (gdl < 72) {
            ctx.pickupGroundLoot(gl.uid, "equip");
            g.demoLootSkipUid = gl.uid;
          }
          return true;
        }
      }
      // Smash nearby safe breakable crates
      var crates = g.crates || [];
      if (crates.length > 0 && (p.crateSmashChance || 0.65) > 0.2) {
        var bestC = null;
        var bcd = 260;
        for (var ci = 0; ci < crates.length; ci += 1) {
          var cr = crates[ci];
          if (!cr || cr.kind !== 0) continue;
          var d = Math.hypot(cr.x - g.px, cr.y - g.py);
          if (d < bcd) { bcd = d; bestC = cr; }
        }
        if (bestC) {
          var cdl = demoSteerHuman(rm, bestC.x, bestC.y, rawDt, { targetZ: 0 });
          demoSlewAim(bestC.x, bestC.y, rawDt);
          if (cdl < 92 && g.slashCd <= 0) g.slashReq = true;
          return true;
        }
      }
      return false;
    }

    ctx.getDemoProfile = getDemoProfile;
    ctx.setDemoProfile = setDemoProfile;
    ctx.resetDemoBrainState = resetDemoBrainState;
    ctx.demoSteerHuman = demoSteerHuman;
    ctx.demoSlewAim = demoSlewAim;
    ctx.demoHandleReactions = demoHandleReactions;
    ctx.demoStepCombat = demoStepCombat;
    ctx.demoStepPostClear = demoStepPostClear;
  };
});
