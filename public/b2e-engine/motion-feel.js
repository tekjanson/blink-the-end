(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.B2eMotionFeel = api;
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.motionFeel = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function () {
  "use strict";

  // WebView 74 safe: strict ES5 syntax (var/function only, <= 380 LOC).
  // B2E Engine — Unified Motion Feel, Jump Envelope, Traversal Surface & Motionability Auditor.

  var PX_PER_M_DEFAULT = 52;

  var DEFAULT_FEEL = {
    activePreset: "crisp-bastion",
    coyoteSec: 0.135,
    jumpBufferSec: 0.15,
    jumpPower: 555,
    jumpCutMult: 0.52,
    riseGravity: 1100,
    fallGravity: 1340,
    glideGravity: 145,
    ledgeMantleMaxM: 0.95,
    maxRampSlopeDeg: 36,
    blinkRangeM: 6.8,
    blinkCooldownSec: 1.05,
    hitstopMs: 55,
    squashJumpY: 1.24,
    squashLandY: 0.76,
    cameraLookAheadM: 1.35,
    windSwayAmp: 0.085,
    windSwayHz: 1.65,
    rippleIntensity: 0.85,
    moveSpeedMps: 6.4,
  };

  var PRESETS = {
    "crisp-bastion": {
      label: "Crisp Bastion",
      coyoteSec: 0.135, jumpBufferSec: 0.15, jumpPower: 555, jumpCutMult: 0.52,
      riseGravity: 1100, fallGravity: 1340, glideGravity: 145, ledgeMantleMaxM: 0.95,
      maxRampSlopeDeg: 36, blinkRangeM: 6.8, blinkCooldownSec: 1.05, hitstopMs: 55,
      squashJumpY: 1.24, squashLandY: 0.76, cameraLookAheadM: 1.35,
      windSwayAmp: 0.085, windSwayHz: 1.65, rippleIntensity: 0.85, moveSpeedMps: 6.4,
    },
    "snappy-celeste": {
      label: "Snappy Celeste",
      coyoteSec: 0.16, jumpBufferSec: 0.16, jumpPower: 615, jumpCutMult: 0.44,
      riseGravity: 1220, fallGravity: 1620, glideGravity: 125, ledgeMantleMaxM: 1.15,
      maxRampSlopeDeg: 40, blinkRangeM: 7.8, blinkCooldownSec: 0.85, hitstopMs: 48,
      squashJumpY: 1.32, squashLandY: 0.70, cameraLookAheadM: 1.75,
      windSwayAmp: 0.11, windSwayHz: 2.0, rippleIntensity: 1.0, moveSpeedMps: 7.6,
    },
    "weighty-souls": {
      label: "Weighty Souls",
      coyoteSec: 0.10, jumpBufferSec: 0.12, jumpPower: 505, jumpCutMult: 0.62,
      riseGravity: 1060, fallGravity: 1440, glideGravity: 180, ledgeMantleMaxM: 0.75,
      maxRampSlopeDeg: 32, blinkRangeM: 5.6, blinkCooldownSec: 1.35, hitstopMs: 72,
      squashJumpY: 1.16, squashLandY: 0.82, cameraLookAheadM: 0.95,
      windSwayAmp: 0.06, windSwayHz: 1.25, rippleIntensity: 0.68, moveSpeedMps: 5.5,
    },
  };

  function clampNum(val, lo, hi, fallback) {
    var n = Number(val);
    if (!isFinite(n)) return fallback;
    return n < lo ? lo : (n > hi ? hi : n);
  }

  function normalizeMotionFeel(raw) {
    var r = raw && typeof raw === "object" ? raw : {};
    var out = {
      activePreset: typeof r.activePreset === "string" && r.activePreset ? r.activePreset : DEFAULT_FEEL.activePreset,
      coyoteSec: clampNum(r.coyoteSec, 0.02, 0.35, DEFAULT_FEEL.coyoteSec),
      jumpBufferSec: clampNum(r.jumpBufferSec, 0.02, 0.35, DEFAULT_FEEL.jumpBufferSec),
      jumpPower: clampNum(r.jumpPower, 280, 900, DEFAULT_FEEL.jumpPower),
      jumpCutMult: clampNum(r.jumpCutMult, 0.2, 1.0, DEFAULT_FEEL.jumpCutMult),
      riseGravity: clampNum(r.riseGravity, 400, 2400, DEFAULT_FEEL.riseGravity),
      fallGravity: clampNum(r.fallGravity, 500, 2800, DEFAULT_FEEL.fallGravity),
      glideGravity: clampNum(r.glideGravity, 40, 600, DEFAULT_FEEL.glideGravity),
      ledgeMantleMaxM: clampNum(r.ledgeMantleMaxM, 0.2, 2.0, DEFAULT_FEEL.ledgeMantleMaxM),
      maxRampSlopeDeg: clampNum(r.maxRampSlopeDeg, 15, 55, DEFAULT_FEEL.maxRampSlopeDeg),
      blinkRangeM: clampNum(r.blinkRangeM, 2.0, 14.0, DEFAULT_FEEL.blinkRangeM),
      blinkCooldownSec: clampNum(r.blinkCooldownSec, 0.25, 4.0, DEFAULT_FEEL.blinkCooldownSec),
      hitstopMs: clampNum(r.hitstopMs, 0, 180, DEFAULT_FEEL.hitstopMs),
      squashJumpY: clampNum(r.squashJumpY, 1.0, 1.6, DEFAULT_FEEL.squashJumpY),
      squashLandY: clampNum(r.squashLandY, 0.5, 1.0, DEFAULT_FEEL.squashLandY),
      cameraLookAheadM: clampNum(r.cameraLookAheadM, 0, 4.0, DEFAULT_FEEL.cameraLookAheadM),
      windSwayAmp: clampNum(r.windSwayAmp, 0, 0.35, DEFAULT_FEEL.windSwayAmp),
      windSwayHz: clampNum(r.windSwayHz, 0.2, 5.0, DEFAULT_FEEL.windSwayHz),
      rippleIntensity: clampNum(r.rippleIntensity, 0, 2.0, DEFAULT_FEEL.rippleIntensity),
      moveSpeedMps: clampNum(r.moveSpeedMps, 2.5, 14.0, DEFAULT_FEEL.moveSpeedMps),
    };
    return out;
  }

  function mergeMotionFeel(base, patch) {
    var b = normalizeMotionFeel(base || DEFAULT_FEEL);
    var p = patch && typeof patch === "object" ? patch : {};
    if (p.preset && PRESETS[p.preset]) {
      var pr = PRESETS[p.preset];
      var mergedPr = {};
      var pk;
      for (pk in pr) { if (Object.prototype.hasOwnProperty.call(pr, pk) && pk !== "label") mergedPr[pk] = pr[pk]; }
      mergedPr.activePreset = p.preset;
      return normalizeMotionFeel(mergedPr);
    }
    var out = {};
    var k;
    for (k in b) { if (Object.prototype.hasOwnProperty.call(b, k)) out[k] = b[k]; }
    for (k in p) { if (Object.prototype.hasOwnProperty.call(p, k) && k !== "presets") out[k] = p[k]; }
    return normalizeMotionFeel(out);
  }

  function computeJumpEnvelope(feel, pxPerM) {
    var f = normalizeMotionFeel(feel || DEFAULT_FEEL);
    var ppm = clampNum(pxPerM, 16, 200, PX_PER_M_DEFAULT);
    var v0 = f.jumpPower / ppm;
    var gUp = f.riseGravity / ppm;
    var gDn = f.fallGravity / ppm;
    var tUp = v0 / gUp;
    var hMax = (v0 * v0) / (2 * gUp);
    var tDn = Math.sqrt((2 * hMax) / gDn);
    var tAir = tUp + tDn;
    var maxHoriz = f.moveSpeedMps * tAir;
    return {
      maxHeightM: Number(hMax.toFixed(3)),
      riseTimeSec: Number(tUp.toFixed(3)),
      fallTimeSec: Number(tDn.toFixed(3)),
      maxAirTimeSec: Number(tAir.toFixed(3)),
      maxHorizDistM: Number(maxHoriz.toFixed(3)),
      safeGapM: Number((maxHoriz * 0.82).toFixed(3)),
      mantleHeightM: Number((hMax + f.ledgeMantleMaxM).toFixed(3)),
      blinkDistM: Number(f.blinkRangeM.toFixed(3)),
      moveSpeedMps: f.moveSpeedMps,
    };
  }

  function sampleJumpArc(startM, dirX, dirZ, feel, steps) {
    var f = normalizeMotionFeel(feel || DEFAULT_FEEL);
    var st = startM || { x: 0, y: 0, z: 0 };
    var ppm = PX_PER_M_DEFAULT;
    var env = computeJumpEnvelope(f, ppm);
    var n = Math.max(4, Math.min(64, Math.round(Number(steps) || 18)));
    var dx = Number(dirX);
    var dz = Number(dirZ);
    var dLen = Math.sqrt((dx || 0) * (dx || 0) + (dz || 0) * (dz || 0));
    if (dLen < 0.001) { dx = 1; dz = 0; } else { dx /= dLen; dz /= dLen; }
    var v0 = f.jumpPower / ppm;
    var gUp = f.riseGravity / ppm;
    var gDn = f.fallGravity / ppm;
    var pts = [];
    for (var i = 0; i <= n; i += 1) {
      var t = (i / n) * env.maxAirTimeSec;
      var yOff;
      if (t <= env.riseTimeSec) {
        yOff = v0 * t - 0.5 * gUp * t * t;
      } else {
        var td = t - env.riseTimeSec;
        yOff = Math.max(0, env.maxHeightM - 0.5 * gDn * td * td);
      }
      pts.push({
        x: Number(((Number(st.x) || 0) + dx * f.moveSpeedMps * t).toFixed(3)),
        y: Number(((Number(st.y) || 0) + yOff).toFixed(3)),
        z: Number(((Number(st.z) || 0) + dz * f.moveSpeedMps * t).toFixed(3)),
        t: Number(t.toFixed(3)),
      });
    }
    return pts;
  }

  function sampleMovingPlatform(plat, timeSec) {
    var p = plat || {};
    var period = Math.max(0.5, Number(p.periodSec) || 4.0);
    var phase = Number(p.phase) || 0;
    var t = Number(timeSec) || 0;
    var omega = (Math.PI * 2) / period;
    var ang = omega * t + phase;
    var u = 0.5 - 0.5 * Math.cos(ang);
    var du = 0.5 * omega * Math.sin(ang);
    var x0 = Number(p.x0) || 0, y0 = Number(p.y0) || 0, z0 = Number(p.z0) || 0;
    var x1 = typeof p.x1 === "number" ? p.x1 : x0;
    var y1 = typeof p.y1 === "number" ? p.y1 : y0;
    var z1 = typeof p.z1 === "number" ? p.z1 : z0;
    var w = Math.max(0.8, Number(p.w) || 2.8);
    var d = Math.max(0.8, Number(p.d) || 2.4);
    var h = Math.max(0.18, Number(p.h) || 0.36);
    var cx = x0 + (x1 - x0) * u;
    var cy = y0 + (y1 - y0) * u;
    var cz = z0 + (z1 - z0) * u;
    return {
      id: p.id || "mplat",
      x: cx, y: cy, z: cz,
      vx: (x1 - x0) * du, vy: (y1 - y0) * du, vz: (z1 - z0) * du,
      w: w, d: d, h: h,
      x0: cx - w * 0.5, x1: cx + w * 0.5,
      z0: cz - d * 0.5, z1: cz + d * 0.5,
      topY: cy,
    };
  }

  function sampleRampY(ramp, x, z) {
    if (!ramp) return null;
    var x0 = Math.min(Number(ramp.x0) || 0, Number(ramp.x1) || 0);
    var x1 = Math.max(Number(ramp.x0) || 0, Number(ramp.x1) || 0);
    var z0 = Math.min(Number(ramp.z0) || 0, Number(ramp.z1) || 0);
    var z1 = Math.max(Number(ramp.z0) || 0, Number(ramp.z1) || 0);
    if (x < x0 || x > x1 || z < z0 || z > z1) return null;
    var dir = String(ramp.dir || "e").toLowerCase();
    var y0 = Number(ramp.y0) || 0;
    var y1 = typeof ramp.y1 === "number" ? ramp.y1 : 0.6;
    var u = 0;
    if (dir === "e" || dir === "east" || dir === "+x") u = (x - x0) / Math.max(0.01, x1 - x0);
    else if (dir === "w" || dir === "west" || dir === "-x") u = (x1 - x) / Math.max(0.01, x1 - x0);
    else if (dir === "s" || dir === "south" || dir === "+z") u = (z - z0) / Math.max(0.01, z1 - z0);
    else u = (z1 - z) / Math.max(0.01, z1 - z0);
    if (u < 0) u = 0; else if (u > 1) u = 1;
    return y0 + (y1 - y0) * u;
  }

  function evaluateTraversalSurface(compiled, x, z, curY, timeSec) {
    var c = compiled || {};
    var cy = typeof curY === "number" ? curY : 0;
    var bestY = typeof c.groundYAt === "function" ? c.groundYAt(x, z) : 0;
    var surfaceKind = "ground";
    var hitPlatform = null;
    var hitRamp = null;
    var hitVent = null;
    var hitGrate = null;
    var inGap = false;
    var i, item;

    if (Array.isArray(c.jumpGaps)) {
      for (i = 0; i < c.jumpGaps.length; i += 1) {
        item = c.jumpGaps[i];
        if (x >= item.x0 && x <= item.x1 && z >= item.z0 && z <= item.z1) {
          inGap = true; bestY = -1.6; surfaceKind = "gap"; break;
        }
      }
    }
    if (Array.isArray(c.ledges)) {
      for (i = 0; i < c.ledges.length; i += 1) {
        item = c.ledges[i];
        if (x >= item.x0 && x <= item.x1 && z >= item.z0 && z <= item.z1 && cy + 0.45 >= item.y) {
          if (!inGap && item.y >= bestY || inGap) { bestY = item.y; inGap = false; surfaceKind = "ledge"; }
        }
      }
    }
    if (Array.isArray(c.ramps)) {
      for (i = 0; i < c.ramps.length; i += 1) {
        var ry = sampleRampY(c.ramps[i], x, z);
        if (ry !== null && (inGap || ry >= bestY - 0.05) && cy + 0.55 >= ry) {
          bestY = ry; inGap = false; hitRamp = c.ramps[i]; surfaceKind = "ramp";
        }
      }
    }
    if (Array.isArray(c.movingPlatforms)) {
      for (i = 0; i < c.movingPlatforms.length; i += 1) {
        var mp = sampleMovingPlatform(c.movingPlatforms[i], timeSec);
        if (x >= mp.x0 && x <= mp.x1 && z >= mp.z0 && z <= mp.z1 && cy + 0.5 >= mp.topY) {
          if (inGap || mp.topY >= bestY - 0.05) {
            bestY = mp.topY; inGap = false; hitPlatform = mp; surfaceKind = "movingPlatform";
          }
        }
      }
    }
    if (Array.isArray(c.bounceVents)) {
      for (i = 0; i < c.bounceVents.length; i += 1) {
        item = c.bounceVents[i];
        var dx = x - (Number(item.x) || 0), dz = z - (Number(item.z) || 0);
        var rad = Math.max(0.4, Number(item.radiusM) || 0.9);
        if (dx * dx + dz * dz <= rad * rad) hitVent = item;
      }
    }
    if (Array.isArray(c.blinkGrates)) {
      for (i = 0; i < c.blinkGrates.length; i += 1) {
        item = c.blinkGrates[i];
        if (x >= item.x0 && x <= item.x1 && z >= item.z0 && z <= item.z1) hitGrate = item;
      }
    }
    return {
      groundY: bestY,
      surfaceKind: surfaceKind,
      platform: hitPlatform,
      ramp: hitRamp,
      bounceVent: hitVent,
      blinkGrate: hitGrate,
      inGap: inGap,
      walkable: !inGap && !hitGrate,
    };
  }

  function stepForgeHero3d(hero, input, compiled, dt, timeSec, feel) {
    var f = normalizeMotionFeel(feel || DEFAULT_FEEL);
    var h = hero || { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, grounded: true, facing: 1, coyoteT: 0, jumpBufT: 0, blinkCd: 0, squashY: 1, prevJumpHeld: false };
    var inp = input || {};
    var stepDt = clampNum(dt, 0.001, 0.05, 1 / 60);
    var ppm = (compiled && compiled.pxPerM) || PX_PER_M_DEFAULT;
    var wb = (compiled && compiled.walkBoundsM) || { minX: -16.5, maxX: 16.5, minZ: -4.2, maxZ: 6.2 };

    h.blinkCd = Math.max(0, (h.blinkCd || 0) - stepDt);
    var surf0 = evaluateTraversalSurface(compiled, h.x, h.z, h.y, timeSec);
    if (surf0.platform && h.grounded) {
      h.x += surf0.platform.vx * stepDt;
      h.z += surf0.platform.vz * stepDt;
      h.y = surf0.platform.topY;
    }

    var mx = clampNum(inp.moveX, -1, 1, 0);
    var mz = clampNum(inp.moveZ, -1, 1, 0);
    var mLen = Math.sqrt(mx * mx + mz * mz);
    if (mLen > 1) { mx /= mLen; mz /= mLen; }
    var targetVx = mx * f.moveSpeedMps;
    var targetVz = mz * f.moveSpeedMps;
    var accel = h.grounded ? 14.0 : 9.0;
    h.vx = (h.vx || 0) + (targetVx - (h.vx || 0)) * Math.min(1, accel * stepDt);
    h.vz = (h.vz || 0) + (targetVz - (h.vz || 0)) * Math.min(1, accel * stepDt);
    if (Math.abs(mx) > 0.08) h.facing = mx >= 0 ? 1 : -1;

    if (inp.blinkReq && h.blinkCd <= 0) {
      var bx = Math.abs(mx) > 0.05 || Math.abs(mz) > 0.05 ? mx : (h.facing || 1);
      var bz = Math.abs(mx) > 0.05 || Math.abs(mz) > 0.05 ? mz : 0;
      var bl = Math.sqrt(bx * bx + bz * bz) || 1;
      h.x = clampNum(h.x + (bx / bl) * f.blinkRangeM, wb.minX, wb.maxX, h.x);
      h.z = clampNum(h.z + (bz / bl) * f.blinkRangeM, wb.minZ, wb.maxZ, h.z);
      var bSurf = evaluateTraversalSurface(compiled, h.x, h.z, h.y + 0.6, timeSec);
      if (bSurf.groundY > h.y) h.y = bSurf.groundY;
      h.blinkCd = f.blinkCooldownSec;
      h.blinkFlash = 0.25;
      h.squashY = 0.82;
    }

    var nx = clampNum(h.x + h.vx * stepDt, wb.minX, wb.maxX, h.x);
    var nz = clampNum(h.z + h.vz * stepDt, wb.minZ, wb.maxZ, h.z);
    var nextSurf = evaluateTraversalSurface(compiled, nx, nz, h.y, timeSec);
    if (!nextSurf.blinkGrate) {
      if (nextSurf.groundY <= h.y + f.ledgeMantleMaxM) {
        if (nextSurf.groundY > h.y + 0.22 && h.vy >= -0.5) h.y = nextSurf.groundY;
        h.x = nx; h.z = nz;
      }
    }

    var surf = evaluateTraversalSurface(compiled, h.x, h.z, h.y, timeSec);
    if (h.grounded && h.y <= surf.groundY + 0.06 && !surf.inGap) {
      h.coyoteT = f.coyoteSec;
    } else {
      h.coyoteT = Math.max(0, (h.coyoteT || 0) - stepDt);
    }
    var jumpPressed = Boolean(inp.jumpReq || (inp.jumpHeld && !h.prevJumpHeld));
    if (jumpPressed) h.jumpBufT = f.jumpBufferSec;
    else h.jumpBufT = Math.max(0, (h.jumpBufT || 0) - stepDt);
    h.prevJumpHeld = Boolean(inp.jumpHeld);

    if (h.jumpBufT > 0 && h.coyoteT > 0) {
      h.vy = f.jumpPower / ppm;
      h.grounded = false; h.coyoteT = 0; h.jumpBufT = 0; h.squashY = f.squashJumpY;
    } else if (!inp.jumpHeld && (h.vy || 0) > 1.8) {
      h.vy *= Math.pow(f.jumpCutMult, stepDt * 18);
    }

    if (surf.bounceVent && h.y <= surf.groundY + 0.35 && (h.vy || 0) <= 0.8) {
      h.vy = (Number(surf.bounceVent.power) || 690) / ppm;
      h.grounded = false; h.squashY = Math.max(f.squashJumpY, 1.3);
      h.bounced = true;
    } else {
      h.bounced = false;
    }

    var g = (h.vy || 0) > 0 ? (f.riseGravity / ppm) : (f.fallGravity / ppm);
    h.vy = (h.vy || 0) - g * stepDt;
    h.y = (h.y || 0) + h.vy * stepDt;
    if (h.y <= surf.groundY) {
      if (surf.inGap && h.y < -1.4) {
        h.x = clampNum(0, wb.minX, wb.maxX, 0); h.z = clampNum(1.0, wb.minZ, wb.maxZ, 0);
        h.y = evaluateTraversalSurface(compiled, h.x, h.z, 2, timeSec).groundY;
        h.vy = 0; h.grounded = true;
      } else if (!surf.inGap) {
        if (!h.grounded && h.vy < -2.2) h.squashY = f.squashLandY;
        h.y = surf.groundY; h.vy = 0; h.grounded = true;
      }
    } else {
      h.grounded = false;
    }

    h.squashY = (h.squashY || 1) + (1 - (h.squashY || 1)) * Math.min(1, stepDt * 14);
    h.blinkFlash = Math.max(0, (h.blinkFlash || 0) - stepDt);
    h.surfaceKind = surf.surfaceKind;
    return h;
  }

  function auditMotionability(compiled, feel) {
    var f = normalizeMotionFeel(feel || DEFAULT_FEEL);
    var c = compiled || {};
    var env = computeJumpEnvelope(f, c.pxPerM || PX_PER_M_DEFAULT);
    var errors = [], warnings = [];
    var ramps = Array.isArray(c.ramps) ? c.ramps : [];
    var ledges = Array.isArray(c.ledges) ? c.ledges : [];
    var gaps = Array.isArray(c.jumpGaps) ? c.jumpGaps : [];
    var plats = Array.isArray(c.movingPlatforms) ? c.movingPlatforms : [];
    var grates = Array.isArray(c.blinkGrates) ? c.blinkGrates : [];
    var vents = Array.isArray(c.bounceVents) ? c.bounceVents : [];
    var i;

    for (i = 0; i < ramps.length; i += 1) {
      var r = ramps[i];
      var run = (r.dir === "n" || r.dir === "s" || r.dir === "north" || r.dir === "south")
        ? Math.abs((r.z1 || 0) - (r.z0 || 0))
        : Math.abs((r.x1 || 0) - (r.x0 || 0));
      var rise = Math.abs((r.y1 || 0) - (r.y0 || 0));
      var deg = Math.atan2(rise, Math.max(0.05, run)) * (180 / Math.PI);
      if (deg > f.maxRampSlopeDeg + 0.5) {
        errors.push("steep-ramp:" + (r.id || i) + "=" + deg.toFixed(1) + "deg>" + f.maxRampSlopeDeg);
      }
    }
    for (i = 0; i < gaps.length; i += 1) {
      var gp = gaps[i];
      var span = Math.min(Math.abs((gp.x1 || 0) - (gp.x0 || 0)), Math.abs((gp.z1 || 0) - (gp.z0 || 0)));
      var maxAllowed = gp.requiresBlink ? env.blinkDistM : env.safeGapM;
      var hasBridge = false;
      for (var pi = 0; pi < plats.length; pi += 1) {
        var mp = plats[pi];
        var minX = Math.min(mp.x0, mp.x1) - (mp.w || 2) * 0.5;
        var maxX = Math.max(mp.x0, mp.x1) + (mp.w || 2) * 0.5;
        if (maxX >= gp.x0 && minX <= gp.x1) hasBridge = true;
      }
      if (!hasBridge && span > maxAllowed) {
        errors.push("unreachable-gap:" + (gp.id || i) + "=" + span.toFixed(2) + "m>" + maxAllowed.toFixed(2) + "m");
      }
    }
    for (i = 0; i < ledges.length; i += 1) {
      var lg = ledges[i];
      var h = Number(lg.y) || 0;
      if (h > env.mantleHeightM) {
        var supported = false;
        for (var ri = 0; ri < ramps.length; ri += 1) {
          if (Math.abs((ramps[ri].y1 || 0) - h) < 0.25) supported = true;
        }
        for (var vi = 0; vi < vents.length; vi += 1) {
          if (Number(vents[vi].power || 690) / (c.pxPerM || PX_PER_M_DEFAULT) > 0) supported = true;
        }
        if (!supported) warnings.push("high-ledge:" + (lg.id || i) + "=" + h.toFixed(2) + "m");
      }
    }
    for (i = 0; i < plats.length; i += 1) {
      if ((Number(plats[i].periodSec) || 0) <= 0.2) errors.push("invalid-platform-period:" + (plats[i].id || i));
      if ((Number(plats[i].w) || 0) < 0.6 || (Number(plats[i].d) || 0) < 0.6) errors.push("tiny-platform:" + (plats[i].id || i));
    }
    for (i = 0; i < vents.length; i += 1) {
      if ((Number(vents[i].radiusM) || 0) <= 0.2 || (Number(vents[i].power) || 0) < 200) {
        errors.push("invalid-bounce-vent:" + (vents[i].id || i));
      }
    }

    var swaying = 0;
    var sts = Array.isArray(c.standees) ? c.standees : [];
    for (i = 0; i < sts.length; i += 1) { if ((Number(sts[i].windSway) || 0) > 0.001) swaying += 1; }
    var score = 50;
    if (ramps.length > 0) score += 12;
    if (ledges.length > 0) score += 10;
    if (vents.length > 0) score += 8;
    if (plats.length > 0) score += 8;
    if (grates.length > 0) score += 6;
    if (swaying > 0) score += 6;
    if (Array.isArray(c.groundZones) && c.groundZones.length > 0) score += 4;
    score -= errors.length * 18;
    score -= warnings.length * 6;
    score = Math.max(0, Math.min(100, Math.round(score)));

    return {
      ok: errors.length === 0,
      score: score,
      errors: errors,
      warnings: warnings,
      envelope: env,
      metrics: {
        ramps: ramps.length, ledges: ledges.length, jumpGaps: gaps.length,
        movingPlatforms: plats.length, blinkGrates: grates.length,
        bounceVents: vents.length, swayingProps: swaying,
      },
    };
  }

  return {
    DEFAULT_FEEL: DEFAULT_FEEL,
    PRESETS: PRESETS,
    normalizeMotionFeel: normalizeMotionFeel,
    mergeMotionFeel: mergeMotionFeel,
    computeJumpEnvelope: computeJumpEnvelope,
    sampleJumpArc: sampleJumpArc,
    sampleMovingPlatform: sampleMovingPlatform,
    sampleRampY: sampleRampY,
    evaluateTraversalSurface: evaluateTraversalSurface,
    stepForgeHero3d: stepForgeHero3d,
    auditMotionability: auditMotionability,
  };
});
