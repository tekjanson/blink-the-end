(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.gameplayProfiler = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var MAX_EVENTS = 400;
  var MAX_ANOMALIES = 120;
  var MAX_SAMPLES = 240;

  var pm = null;
  if (typeof require === "function") {
    try { pm = require("./profiler-math"); } catch (e) { pm = null; }
  } else if (typeof globalThis !== "undefined" && globalThis.BlinkEngineModules && globalThis.BlinkEngineModules.profilerMath) {
    pm = globalThis.BlinkEngineModules.profilerMath;
  }

  function attach_gameplayProfiler(ctx) {
    var g = ctx.g;
    var content = ctx.content || {};
    var HEROES = content.HEROES || [];
    var rec = null;

    function addEvent(kind, detail) {
      if (!rec) return;
      pm.pushCapped(rec.events, { t: pm.roundTo(rec.durationSec, 2), kind: kind, detail: detail || "" }, MAX_EVENTS);
    }

    function addAnomaly(kind, detail, cooldownSec) {
      if (!rec) return;
      var now = rec.durationSec;
      var cd = typeof cooldownSec === "number" ? cooldownSec : 1.1;
      if (rec._lastAnomT[kind] !== undefined && now - rec._lastAnomT[kind] < cd) return;
      rec._lastAnomT[kind] = now;
      pm.pushCapped(rec.anomalies, { t: pm.roundTo(now, 2), kind: kind, detail: String(detail || "") }, MAX_ANOMALIES);
    }

    function nearestEnemy() {
      var best = null;
      var bd = 99999;
      var enemies = g.enemies || [];
      for (var i = 0; i < enemies.length; i += 1) {
        var e = enemies[i];
        if (!e || e.hp <= 0 || e.spawnT > 0) continue;
        var d = Math.hypot(e.x - g.px, e.y - g.py);
        if (d < bd) { bd = d; best = e; }
      }
      return best ? { enemy: best, dist: bd } : null;
    }

    function startProfiling(opts) {
      var o = opts && typeof opts === "object" ? opts : {};
      var hero = HEROES[g.heroIdx] || HEROES[0];
      rec = {
        id: "prof-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 9999).toString(36),
        createdAt: new Date().toISOString(),
        source: o.source === "demo" ? "demo" : "human",
        inputMode: String(o.inputMode || (o.source === "demo" ? "demo-ai" : "keyboard")),
        label: String(o.label || (o.source === "demo" ? "Live Demo Run" : "Human Play Session")),
        heroId: hero ? hero.id : "marcy",
        floorMax: g.floorNum || 1,
        durationSec: 0,
        kills: 0,
        roomsCleared: 0,
        damageTaken: 0,
        cratesSmashed: 0,
        groundLootPicked: 0,
        slashCount: 0,
        blinkCount: 0,
        jumpCount: 0,
        includeInTraining: o.source !== "demo",
        events: [],
        anomalies: [],
        _lastAnomT: {},
        _samples: {
          movingSec: 0, pausedSec: 0, airSec: 0, moveTicks: 0, cardinalTicks: 0,
          burstDurs: [], pauseDurs: [], aimSlews: [], combatDists: [], aimErrors: [],
          slashIntervals: [], slashBurstLengths: [], blinkHoldMs: [], qteReactionMs: [],
          dodgeOnsetPx: [], strafeFlipDurs: [], flaskHpRatios: [], menuStepMs: []
        },
        _prevKills: g.kills || 0, _prevRooms: g.roomsCleared || 0, _prevHp: g.hp || 0,
        _prevCrates: g.cratesSmashed || 0, _prevGearEq: g.gearEquipped || 0,
        _prevSlashT: g.slashT || 0, _prevSlashCd: g.slashCd || 0,
        _prevBlinkFlashT: g.blinkFlashT || 0, _prevBlinkCharges: g.blinkCharges || 0,
        _prevBlinkHeld: Boolean(g.blinkHeld || g.blinkAiming),
        _prevJumps: g.jumps || 0, _prevQteActive: Boolean(g.qte && g.qte.active),
        _prevFreeQte: g.freeQteBlinks || 0, _prevQteCounters: g.qteCounters || 0,
        _prevFlaskCharges: g.flaskCharges || 0, _prevAngle: g.pAngle || 0,
        _prevHeading: 0, _hasHeading: false, _prevMenuKey: "", _menuLastT: 0,
        _moveState: false, _moveStateDur: 0, _slashBurstLen: 0, _lastSlashT: -10,
        _blinkHoldStartT: -1, _qteStartT: -1, _strafeSign: 0, _strafeDur: 0,
        _sampleT: 0, _snagT: 0, _snagX: g.px || 0, _snagY: g.py || 0,
        _headingFlips: [], _jumpTimes: [], _jumpStartZ: g.pz || 0,
        _dodgeLastEprojId: -1, _prevMoveX: g.moveX || 0, _prevMoveY: g.moveY || 0
      };
      return { id: rec.id, source: rec.source, inputMode: rec.inputMode };
    }

    function stopProfiling() {
      if (!rec) return null;
      if (rec._slashBurstLen > 0) {
        pm.pushCapped(rec._samples.slashBurstLengths, rec._slashBurstLen, MAX_SAMPLES);
        rec._slashBurstLen = 0;
      }
      var summary = pm.summarizeRecording(rec);
      var out = {
        id: rec.id, createdAt: rec.createdAt, source: rec.source,
        inputMode: rec.inputMode, label: rec.label, heroId: rec.heroId,
        floorMax: rec.floorMax, includeInTraining: rec.source === "human",
        summary: summary, anomalies: rec.anomalies.slice(0, MAX_ANOMALIES),
        events: rec.events.slice(-MAX_EVENTS)
      };
      ctx.lastCompletedProfileSession = out;
      if (out.source === "demo") ctx.lastDemoProfileSession = out;
      rec = null;
      return out;
    }

    function isProfiling() {
      return Boolean(rec);
    }

    function getProfilerSnapshot() {
      if (!rec) return { active: false, durationSec: 0, source: "", anomalyCount: 0 };
      var ne = nearestEnemy();
      return {
        active: true, id: rec.id, source: rec.source,
        durationSec: pm.roundTo(rec.durationSec, 1),
        slashCount: rec.slashCount, blinkCount: rec.blinkCount, jumpCount: rec.jumpCount,
        kills: rec.kills, roomsCleared: rec.roomsCleared,
        combatDist: ne ? pm.roundTo(ne.dist, 0) : null,
        anomalyCount: rec.anomalies.length,
        lastAnomaly: rec.anomalies.length ? rec.anomalies[rec.anomalies.length - 1] : null
      };
    }

    function stepProfiler(rawDt) {
      if (!rec || !rawDt || rawDt <= 0) return;
      var ph = g.phase;
      var inModal = ph === "shop" || ph === "upgrade" || ph === "forge" || ph === "inventory";
      if (ph !== "playing" && !inModal) return;

      var s = rec._samples;
      var now = rec.durationSec + rawDt;
      rec.durationSec = now;
      if ((g.floorNum || 1) > rec.floorMax) rec.floorMax = g.floorNum || 1;
      if ((g.kills || 0) > rec._prevKills) rec.kills += (g.kills - rec._prevKills);
      rec._prevKills = g.kills || 0;
      if ((g.roomsCleared || 0) > rec._prevRooms) rec.roomsCleared += (g.roomsCleared - rec._prevRooms);
      rec._prevRooms = g.roomsCleared || 0;
      if ((g.cratesSmashed || 0) > rec._prevCrates) rec.cratesSmashed += (g.cratesSmashed - rec._prevCrates);
      rec._prevCrates = g.cratesSmashed || 0;
      if ((g.gearEquipped || 0) > rec._prevGearEq) rec.groundLootPicked += (g.gearEquipped - rec._prevGearEq);
      rec._prevGearEq = g.gearEquipped || 0;
      if ((g.hp || 0) < rec._prevHp) rec.damageTaken += (rec._prevHp - g.hp);
      rec._prevHp = g.hp || 0;

      if (inModal) {
        var menuKey = ph + ":" + (g.menuSel || 0) + ":" + (g.techSel || 0) + ":" + (g.forgeSel || 0) + ":" + (g.invSel || 0);
        if (rec._prevMenuKey && menuKey !== rec._prevMenuKey) {
          var mdt = (now - rec._menuLastT) * 1000;
          if (mdt >= 80 && mdt <= 4500) pm.pushCapped(s.menuStepMs, mdt, MAX_SAMPLES);
          rec._menuLastT = now;
          addEvent("menu_step", ph);
        } else if (!rec._prevMenuKey) {
          rec._menuLastT = now;
        }
        rec._prevMenuKey = menuKey;
        return;
      }
      rec._prevMenuKey = "";

      var moveMag = Math.hypot(g.moveX || 0, g.moveY || 0);
      var isMoving = moveMag > 0.14;
      if (isMoving) {
        s.movingSec += rawDt;
        s.moveTicks += 1;
        var mvAng = Math.atan2(g.moveY || 0, g.moveX || 0);
        var mod45 = (Math.abs((mvAng * 180) / Math.PI)) % 45;
        if (mod45 < 5.5 || mod45 > 39.5) s.cardinalTicks += 1;
        if (rec._hasHeading) {
          var hDelta = Math.abs(pm.wrapAngle(mvAng - rec._prevHeading)) * 180 / Math.PI;
          if (hDelta > 115) {
            rec._headingFlips.push(now);
            while (rec._headingFlips.length && now - rec._headingFlips[0] > 0.5) rec._headingFlips.shift();
            if (rec._headingFlips.length >= 3) {
              addAnomaly("dir_jitter", "Heading reversed " + rec._headingFlips.length + "x in 0.5s", 1.2);
              rec._headingFlips.length = 0;
            }
          }
        }
        rec._prevHeading = mvAng;
        rec._hasHeading = true;
      } else {
        s.pausedSec += rawDt;
        rec._hasHeading = false;
      }
      if (isMoving !== rec._moveState) {
        if (rec._moveStateDur >= 0.08) pm.pushCapped(rec._moveState ? s.burstDurs : s.pauseDurs, rec._moveStateDur, MAX_SAMPLES);
        rec._moveState = isMoving;
        rec._moveStateDur = 0;
      } else {
        rec._moveStateDur += rawDt;
      }
      if ((g.pz || 0) > (g.groundZ || 0) + 6) s.airSec += rawDt;

      // Wall snag detector
      if (moveMag > 0.4 && !g.blinkAiming && (g.hitstop || 0) <= 0) {
        rec._snagT += rawDt;
        if (rec._snagT >= 0.45) {
          var disp = Math.hypot((g.px || 0) - rec._snagX, (g.py || 0) - rec._snagY);
          if (disp < 14) addAnomaly("wall_snag", "Moved <" + Math.round(disp) + "px in 0.45s while steering", 1.5);
          rec._snagT = 0;
          rec._snagX = g.px || 0;
          rec._snagY = g.py || 0;
        }
      } else {
        rec._snagT = 0;
        rec._snagX = g.px || 0;
        rec._snagY = g.py || 0;
      }

      // Aim slew rate & aim-snap detector
      var justBlinked = (g.blinkFlashT || 0) > rec._prevBlinkFlashT + 0.02 || (g.blinkCharges || 0) < rec._prevBlinkCharges;
      var angDeltaDeg = Math.abs(pm.wrapAngle((g.pAngle || 0) - rec._prevAngle)) * 180 / Math.PI;
      var slew = angDeltaDeg / Math.max(0.008, rawDt);
      if (angDeltaDeg > 2 && slew < 2600) pm.pushCapped(s.aimSlews, slew, MAX_SAMPLES);
      var ne = nearestEnemy();
      if (!justBlinked && angDeltaDeg > 45 && slew > 1400 && ne && (g.slashT > rec._prevSlashT || g.blinkAiming || g.blinkFlashT > rec._prevBlinkFlashT)) {
        var toEnemy = Math.atan2(ne.enemy.y - g.py, ne.enemy.x - g.px);
        var aimErr = Math.abs(pm.wrapAngle((g.pAngle || 0) - toEnemy)) * 180 / Math.PI;
        if (aimErr < 2.0) addAnomaly("aim_snap", "Snapped " + Math.round(angDeltaDeg) + "° (" + Math.round(slew) + "°/s) onto target", 0.9);
      }
      rec._prevAngle = g.pAngle || 0;

      // Combat spacing & tangent strafe cadence (~5Hz)
      rec._sampleT += rawDt;
      if (ne && rec._sampleT >= 0.2) {
        rec._sampleT = 0;
        pm.pushCapped(s.combatDists, ne.dist, MAX_SAMPLES);
        var rx = (ne.enemy.x - g.px) / Math.max(1, ne.dist);
        var ry = (ne.enemy.y - g.py) / Math.max(1, ne.dist);
        var tanDot = (-ry) * (g.moveX || 0) + rx * (g.moveY || 0);
        var sign = tanDot > 0.2 ? 1 : (tanDot < -0.2 ? -1 : 0);
        if (sign !== 0) {
          if (rec._strafeSign !== 0 && sign !== rec._strafeSign && rec._strafeDur >= 0.25) {
            pm.pushCapped(s.strafeFlipDurs, rec._strafeDur, MAX_SAMPLES);
            rec._strafeDur = 0;
          }
          rec._strafeSign = sign;
          rec._strafeDur += 0.2;
        }
      }

      // Slash rising edge & combo bursts
      if ((g.slashT || 0) > rec._prevSlashT + 0.01 || (g.slashCd || 0) > rec._prevSlashCd + 0.04) {
        rec.slashCount += 1;
        if (rec._lastSlashT >= 0) {
          var sInt = (now - rec._lastSlashT) * 1000;
          if (sInt >= 80 && sInt <= 1500) pm.pushCapped(s.slashIntervals, sInt, MAX_SAMPLES);
          if (now - rec._lastSlashT <= 0.85) rec._slashBurstLen += 1;
          else {
            if (rec._slashBurstLen > 0) pm.pushCapped(s.slashBurstLengths, rec._slashBurstLen, MAX_SAMPLES);
            rec._slashBurstLen = 1;
          }
        } else {
          rec._slashBurstLen = 1;
        }
        rec._lastSlashT = now;
        if (ne) {
          var se = Math.abs(pm.wrapAngle((g.pAngle || 0) - Math.atan2(ne.enemy.y - g.py, ne.enemy.x - g.px))) * 180 / Math.PI;
          pm.pushCapped(s.aimErrors, se, MAX_SAMPLES);
        }
        addEvent("slash", ne ? Math.round(ne.dist) + "px" : "");
      } else if (rec._slashBurstLen > 0 && now - rec._lastSlashT > 0.85) {
        pm.pushCapped(s.slashBurstLengths, rec._slashBurstLen, MAX_SAMPLES);
        rec._slashBurstLen = 0;
      }
      rec._prevSlashT = g.slashT || 0;
      rec._prevSlashCd = g.slashCd || 0;

      // Blink hold & execution
      var blinkHeldNow = Boolean(g.blinkHeld || g.blinkAiming);
      if (blinkHeldNow && !rec._prevBlinkHeld) rec._blinkHoldStartT = now;
      if (justBlinked) {
        rec.blinkCount += 1;
        if (rec._blinkHoldStartT >= 0) {
          var holdMs = (now - rec._blinkHoldStartT) * 1000;
          if (holdMs >= 0 && holdMs <= 2500) pm.pushCapped(s.blinkHoldMs, holdMs, MAX_SAMPLES);
          rec._blinkHoldStartT = -1;
        }
        if (ne) {
          var be = Math.abs(pm.wrapAngle((g.pAngle || 0) - Math.atan2(ne.enemy.y - g.py, ne.enemy.x - g.px))) * 180 / Math.PI;
          pm.pushCapped(s.aimErrors, be, MAX_SAMPLES);
        }
        addEvent("blink_exec", ne ? Math.round(ne.dist) + "px" : "");
      } else if (!blinkHeldNow && rec._prevBlinkHeld) {
        rec._blinkHoldStartT = -1;
      }
      rec._prevBlinkHeld = blinkHeldNow;
      rec._prevBlinkFlashT = g.blinkFlashT || 0;
      rec._prevBlinkCharges = g.blinkCharges || 0;

      // Jump rising edge & sky-bounce detector
      if ((g.jumps || 0) > rec._prevJumps) {
        rec.jumpCount += 1;
        if (!rec._jumpTimes.length) rec._jumpStartZ = g.pz || 0;
        rec._jumpTimes.push(now);
        while (rec._jumpTimes.length && now - rec._jumpTimes[0] > 2.2) rec._jumpTimes.shift();
        if (rec._jumpTimes.length >= 4 && ((g.pz || 0) - rec._jumpStartZ) < 20) {
          addAnomaly("sky_bounce", rec._jumpTimes.length + " jumps in 2.2s without gaining height", 2.0);
        }
        addEvent("jump", "z=" + Math.round(g.pz || 0));
      }
      rec._prevJumps = g.jumps || 0;

      // QTE reaction latency & zero-ms QTE anomaly
      var qteOn = Boolean(g.qte && g.qte.active);
      var qteDone = (g.freeQteBlinks || 0) > rec._prevFreeQte || (g.qteCounters || 0) > rec._prevQteCounters;
      if (qteOn && !rec._prevQteActive) rec._qteStartT = now;
      if (qteDone && rec._qteStartT >= 0) {
        var rMs = (now - rec._qteStartT) * 1000;
        pm.pushCapped(s.qteReactionMs, rMs, MAX_SAMPLES);
        if (rMs < 70) addAnomaly("zero_ms_qte", "QTE resolved in " + Math.round(rMs) + "ms (<70ms)", 0.6);
        addEvent("qte_resolve", Math.round(rMs) + "ms");
        rec._qteStartT = -1;
      } else if (qteDone && rec._prevQteActive === false && rec._qteStartT < 0) {
        pm.pushCapped(s.qteReactionMs, 0, MAX_SAMPLES);
        addAnomaly("zero_ms_qte", "QTE resolved on tick 0 (0ms)", 0.6);
      } else if (!qteOn && rec._prevQteActive) {
        rec._qteStartT = -1;
      }
      rec._prevQteActive = qteOn;
      rec._prevFreeQte = g.freeQteBlinks || 0;
      rec._prevQteCounters = g.qteCounters || 0;

      // Projectile dodge onset
      var eprojs = g.eprojs || [];
      if (eprojs.length > 0 && isMoving) {
        var bestEp = null;
        var bpd = 190;
        for (var ei = 0; ei < eprojs.length; ei += 1) {
          var ep = eprojs[ei];
          if (!ep) continue;
          var pd = Math.hypot((g.px || 0) - ep.x, (g.py || 0) - ep.y);
          if (pd < bpd) { bpd = pd; bestEp = ep; }
        }
        if (bestEp && bestEp.uid !== rec._dodgeLastEprojId) {
          if (Math.hypot((g.moveX || 0) - rec._prevMoveX, (g.moveY || 0) - rec._prevMoveY) > 0.35) {
            pm.pushCapped(s.dodgeOnsetPx, bpd, MAX_SAMPLES);
            rec._dodgeLastEprojId = bestEp.uid || 1;
          }
        }
      }
      rec._prevMoveX = g.moveX || 0;
      rec._prevMoveY = g.moveY || 0;

      // Flask usage HP ratio
      if ((g.flaskCharges || 0) < rec._prevFlaskCharges) {
        var ratio = (rec._prevHp || g.hp || 0) / Math.max(1, g.maxHp || 1);
        pm.pushCapped(s.flaskHpRatios, pm.clampNum(ratio, 0.05, 1, 0.5), MAX_SAMPLES);
        addEvent("flask", Math.round(ratio * 100) + "% HP");
      }
      rec._prevFlaskCharges = g.flaskCharges || 0;
    }

    ctx.startProfiling = startProfiling;
    ctx.stopProfiling = stopProfiling;
    ctx.isProfiling = isProfiling;
    ctx.getProfilerSnapshot = getProfilerSnapshot;
    ctx.stepProfiler = stepProfiler;
    ctx.lastCompletedProfileSession = null;
    ctx.lastDemoProfileSession = null;
  }

  if (pm) {
    attach_gameplayProfiler.DEFAULT_HUMAN_PROFILE = pm.DEFAULT_HUMAN_PROFILE;
    attach_gameplayProfiler.PARAM_BOUNDS = pm.PARAM_BOUNDS;
    attach_gameplayProfiler.clampProfileParams = pm.clampProfileParams;
    attach_gameplayProfiler.cloneProfile = pm.cloneProfile;
    attach_gameplayProfiler.summarizeRecording = pm.summarizeRecording;
    attach_gameplayProfiler.aggregateHumanBaseline = pm.aggregateHumanBaseline;
    attach_gameplayProfiler.compareProfiles = pm.compareProfiles;
    attach_gameplayProfiler.trainDemoProfile = pm.trainDemoProfile;
  }

  return attach_gameplayProfiler;
});
