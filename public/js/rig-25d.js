(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachRig25d = function attachRig25d(A) {
    const rigCache = {};
    const AVAILABLE_RIGS = {
      "hero-marcy": 1,
      "hero-arthur": 1,
      "hero-lexi": 1,
      "hero-miller": 1,
      "companion-moth": 1,
      "boss-steward": 1,
    };

    function requestRig(rigId) {
      if (!rigId || !AVAILABLE_RIGS[rigId]) return null;
      if (rigCache[rigId]) return rigCache[rigId];
      const entry = { id: rigId, meta: null, atlas: null, loading: true, failed: false };
      rigCache[rigId] = entry;
      if (typeof fetch !== "function" || typeof Image !== "function") {
        entry.failed = true;
        entry.loading = false;
        return entry;
      }
      fetch("./assets/rigs/" + rigId + "-rig.json")
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (meta) {
          if (!meta || !meta.atlas || !meta.parts) { entry.failed = true; entry.loading = false; return; }
          entry.meta = meta;
          const img = new Image();
          img.decoding = "async";
          img.onload = function () { entry.atlas = img; entry.loading = false; };
          img.onerror = function () { entry.failed = true; entry.loading = false; };
          img.src = "./assets/rigs/" + meta.atlas;
        })
        .catch(function () { entry.failed = true; entry.loading = false; });
      return entry;
    }

    function drawPart(ctx, atlas, pmeta, x, y, drawW, drawH, rotRad, depthTint) {
      if (!atlas || !pmeta || !pmeta.aw || !pmeta.ah) return;
      const pivX = (pmeta.pivotUv ? pmeta.pivotUv[0] : 0.5) * drawW;
      const pivY = (pmeta.pivotUv ? pmeta.pivotUv[1] : 0.5) * drawH;
      ctx.save();
      ctx.translate(x, y);
      if (rotRad) ctx.rotate(rotRad);
      if (typeof depthTint === "number" && depthTint < 0.99) {
        ctx.globalAlpha = ctx.globalAlpha * Math.max(0.55, depthTint);
      }
      ctx.drawImage(atlas, pmeta.ax, pmeta.ay, pmeta.aw, pmeta.ah, -pivX, -pivY, drawW, drawH);
      ctx.restore();
    }

    function solveLegAngle(phase, amp, airborne) {
      if (airborne) return 0.35 * Math.sin(phase * 0.5);
      return Math.sin(phase) * amp;
    }

    // Draws a 2.5D articulated humanoid hero with spring scarf, IK-feel stride legs & real hand-socket weapon!
    function drawHeroRig25d(ctx, rigId, opts) {
      const entry = requestRig(rigId);
      if (!entry || !entry.meta || !entry.atlas) return false;
      const m = entry.meta;
      const atlas = entry.atlas;
      const parts = m.parts;
      const torso = parts.torso;
      if (!torso) return false;

      const t = opts.time || 0;
      const h = opts.targetH || 92;
      const moving = Boolean(opts.moving);
      const airborne = Boolean(opts.airborne);
      const slashing = Boolean(opts.slashing);
      const slashProg = opts.slashProg || 0;
      const walkPhase = opts.walkPhase || 0;
      const swingDir = opts.swingDir >= 0 ? 1 : -1;
      const sc = h / 118;

      const torsoH = h * 0.60;
      const torsoW = torsoH * (torso.aw / Math.max(1, torso.ah));
      const breathe = Math.sin(t * 2.6) * 0.025;
      const stride = moving ? walkPhase * 1.45 : 0;

      const legMeta = parts.leg;
      const legH = legMeta ? h * 0.44 : 0;
      const legW = legMeta ? legH * (legMeta.aw / Math.max(1, legMeta.ah)) : 0;
      const armMeta = parts.arm;
      const armH = armMeta ? h * 0.36 : 0;
      const armW = armMeta ? armH * (armMeta.aw / Math.max(1, armMeta.ah)) : 0;
      const scarfMeta = parts.scarf;
      const scarfW = scarfMeta ? h * 0.50 : 0;
      const scarfH = scarfMeta ? scarfW * (scarfMeta.ah / Math.max(1, scarfMeta.aw)) : 0;

      const farLegAng = solveLegAngle(stride + Math.PI, moving ? 0.54 : 0.03, airborne);
      const nearLegAng = solveLegAngle(stride, moving ? 0.58 : -0.02, airborne);
      const farArmAng = slashing ? -0.45 : -farLegAng * 0.72 + Math.sin(t * 2.0) * 0.04;
      let nearArmAng = slashing
        ? (-1.15 + slashProg * 2.35) * swingDir * 0.92
        : -nearLegAng * 0.65 - 0.16 + Math.sin(t * 2.4) * 0.05;
      const scarfAng = -0.18 + Math.sin(t * 6.5 + (moving ? walkPhase * 2 : 0)) * (moving ? 0.24 : 0.10) + (moving ? -0.22 : 0);

      const torsoY = -h * 0.22 + (moving ? Math.abs(Math.sin(stride)) * -3 * sc : Math.sin(t * 2.6) * 1.4 * sc);
      const hipY = torsoY + torsoH * 0.34;
      const shoulderY = torsoY - torsoH * 0.10;

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      if (opts.flash) {
        ctx.filter = "brightness(2.4)";
      }

      // 1. Far arm & far leg (depth tinted behind torso)
      if (armMeta) drawPart(ctx, atlas, armMeta, torsoW * 0.14, shoulderY, armW * 0.95, armH * 0.95, farArmAng, 0.78);
      if (legMeta) drawPart(ctx, atlas, legMeta, torsoW * 0.12, hipY, legW * 0.96, legH * 0.96, farLegAng, 0.76);

      // 2. Flowing spring scarf/coat tail behind neck (flipped so tails stream behind hero's back!)
      if (scarfMeta) {
        ctx.save();
        ctx.translate(-torsoW * 0.06, torsoY - torsoH * 0.18);
        ctx.scale(-1, 1);
        drawPart(ctx, atlas, scarfMeta, 0, 0, scarfW, scarfH, -scarfAng * 0.65, 0.95);
        ctx.restore();
      }

      // 3. Torso + Head
      ctx.save();
      ctx.translate(0, torsoY);
      ctx.scale(1 - breathe * 0.4, 1 + breathe);
      drawPart(ctx, atlas, torso, 0, 0, torsoW, torsoH, moving ? 0.08 : 0, 1.0);
      ctx.restore();

      // 4. Near leg
      if (legMeta) drawPart(ctx, atlas, legMeta, -torsoW * 0.10, hipY, legW, legH, nearLegAng, 1.0);

      // 5. Near arm + real hand-socketed weapon (ZERO double-weapon vector overlay!)
      if (armMeta) {
        ctx.save();
        ctx.translate(-torsoW * 0.08, shoulderY);
        ctx.rotate(nearArmAng);
        const pivX = (armMeta.pivotUv ? armMeta.pivotUv[0] : 0.5) * armW;
        const pivY = (armMeta.pivotUv ? armMeta.pivotUv[1] : 0.15) * armH;
        ctx.drawImage(atlas, armMeta.ax, armMeta.ay, armMeta.aw, armMeta.ah, -pivX, -pivY, armW, armH);

        // Attach hero weapon directly at the hand tip!
        if (typeof opts.drawSocketWeapon === "function") {
          const tipX = (armMeta.tipUv ? armMeta.tipUv[0] : 0.65) * armW - pivX;
          const tipY = (armMeta.tipUv ? armMeta.tipUv[1] : 0.88) * armH - pivY;
          ctx.translate(tipX, tipY);
          opts.drawSocketWeapon(ctx, sc);
        }
        ctx.restore();
      }

      ctx.restore();
      return true;
    }

    // Draws the Floor 10 Steward AI weathered brass/white gimbal monolith (replaces Iron Man boss-mr-data!)
    function drawStewardGimbal25d(ctx, rigId, opts) {
      const entry = requestRig(rigId || "boss-steward");
      const t = opts.time || 0;
      const sz = opts.size || 156;
      const phase = opts.bossPhase || 1;
      const defeated = Boolean(opts.defeated);
      const pulse = 0.72 + 0.28 * Math.sin(t * (phase === 3 ? 5.2 : 2.1));
      const aimX = opts.aimX || 0, aimY = opts.aimY || 0;
      const aimMag = Math.max(1, Math.hypot(aimX, aimY));
      const lookX = (aimX / aimMag) * sz * 0.06;
      const lookY = (aimY / aimMag) * sz * 0.06;

      ctx.save();
      if (opts.flash) ctx.filter = "brightness(2.2)";
      if (entry && entry.meta && entry.atlas && entry.meta.parts && entry.meta.parts.torso) {
        const p = entry.meta.parts;
        const a = entry.atlas;
        // Back counter-rotating brass rings
        if (p["outer-ring"]) {
          ctx.save(); ctx.rotate(t * (phase === 3 ? 1.1 : 0.45));
          ctx.scale(1, 0.82);
          drawPart(ctx, a, p["outer-ring"], 0, 0, sz * 1.18, sz * 1.18, 0, 0.85);
          ctx.restore();
        }
        if (p["inner-ring"]) {
          ctx.save(); ctx.rotate(-t * (phase === 3 ? 1.5 : 0.65));
          ctx.scale(0.84, 1);
          drawPart(ctx, a, p["inner-ring"], 0, 0, sz * 0.96, sz * 0.96, 0, 0.92);
          ctx.restore();
        }
        // Central weathered matte-white & brass core sphere
        drawPart(ctx, a, p.torso, 0, Math.sin(t * 1.8) * 3, sz * 0.72, sz * 0.72, 0, 1.0);
        // Tracking warm amber iris
        if (p.iris) {
          ctx.globalAlpha = defeated ? 0.45 : pulse;
          drawPart(ctx, a, p.iris, lookX, lookY + Math.sin(t * 1.8) * 3, sz * 0.28, sz * 0.28, 0, 1.0);
        }
      } else {
        // Painted procedural fallback matching Ch. 25 monolith before atlas finishes loading
        ctx.strokeStyle = "#b89b6a";
        ctx.lineWidth = Math.max(3, sz * 0.05);
        ctx.save(); ctx.rotate(t * 0.42);
        ctx.beginPath(); ctx.ellipse(0, 0, sz * 0.54, sz * 0.40, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        ctx.save(); ctx.rotate(-t * 0.62);
        ctx.strokeStyle = "#d9b372";
        ctx.beginPath(); ctx.ellipse(0, 0, sz * 0.34, sz * 0.46, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        ctx.fillStyle = "#e2ded5"; ctx.strokeStyle = "#2b2623"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, sz * 0.28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = defeated ? "#8c6936" : "#f5b841";
        ctx.globalAlpha = defeated ? 0.6 : pulse;
        ctx.beginPath(); ctx.arc(lookX, lookY, sz * 0.11, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      return true;
    }

    // Draws M-09 "Moth" (Ch. 13: chipped grey shell, slightly bent left rotor tilt, warm amber belly ring!)
    function drawMothCompanion(ctx, x, y, sc, t, hurtPulse) {
      const entry = requestRig("companion-moth");
      const bob = Math.sin(t * 3.1) * 4.5 * sc;
      const tilt = 0.08 + Math.sin(t * 5.8) * 0.05; // slightly crooked bent left rotor!
      ctx.save();
      ctx.translate(x, y + bob);
      // Warm amber headlamp pool on nearby dark stone
      const lamp = ctx.createRadialGradient(8 * sc, 6 * sc, 2 * sc, 8 * sc, 6 * sc, 48 * sc);
      lamp.addColorStop(0, hurtPulse ? "rgba(251,146,60,0.42)" : "rgba(245,190,92,0.34)");
      lamp.addColorStop(1, "rgba(245,190,92,0)");
      ctx.fillStyle = lamp;
      ctx.beginPath(); ctx.arc(8 * sc, 6 * sc, 48 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.rotate(tilt);
      if (entry && entry.meta && entry.atlas && entry.meta.parts && entry.meta.parts.torso) {
        const p = entry.meta.parts;
        drawPart(ctx, entry.atlas, p.torso, 0, 0, 44 * sc, 44 * sc, 0, 1.0);
        if (p.iris) drawPart(ctx, entry.atlas, p.iris, 5 * sc, 2 * sc, 16 * sc, 16 * sc, 0, 1.0);
      } else {
        ctx.fillStyle = "#9aa0a6"; ctx.strokeStyle = "#1c1e24"; ctx.lineWidth = Math.max(1.5, 2 * sc);
        ctx.beginPath(); ctx.arc(0, 0, 13 * sc, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Teal stripe & bent carbon rotor fin
        ctx.strokeStyle = "#5f9ea0"; ctx.lineWidth = 3 * sc;
        ctx.beginPath(); ctx.arc(0, 0, 10 * sc, -0.7, 0.7); ctx.stroke();
        ctx.strokeStyle = "#2b2f38"; ctx.lineWidth = 2.2 * sc;
        ctx.beginPath(); ctx.moveTo(-14 * sc, -10 * sc); ctx.lineTo(-2 * sc, -13 * sc); ctx.stroke();
        ctx.fillStyle = "#f5b841";
        ctx.beginPath(); ctx.arc(5 * sc, 1 * sc, 4.5 * sc, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Draws articulated Bostonized enemy rigs driven strictly by AI state (windup/strike/stagger/oil-leak)
    function drawEnemyRig25d(ctx, rigId, opts) {
      const entry = requestRig(rigId);
      if (!entry || !entry.meta || !entry.atlas) return false;
      const p = entry.meta.parts;
      const atlas = entry.atlas;
      if (!p || !p.torso) return false;

      const t = opts.time || 0;
      const h = opts.targetH || 74;
      const speed = opts.speed || 0;
      const windup = Boolean(opts.windup);
      const execReady = Boolean(opts.execReady);
      const stun = Boolean(opts.stun);
      const phase = t * (speed > 20 ? 8.5 : 2.6) + (opts.uid || 0);
      const torsoH = h * 0.58;
      const torsoW = torsoH * (p.torso.aw / Math.max(1, p.torso.ah));
      const tilt = windup ? -0.26 : (stun ? 0.22 : (execReady ? 0.14 : Math.sin(phase * 0.5) * 0.05));

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      if (opts.flash) ctx.filter = "brightness(2.3)";
      ctx.rotate(tilt);

      const legKey = p.leg ? "leg" : (p["leg-hind"] ? "leg-hind" : (p["hind-leg"] ? "hind-leg" : null));
      if (legKey && p[legKey]) {
        const lm = p[legKey];
        const lh = h * 0.40, lw = lh * (lm.aw / Math.max(1, lm.ah));
        drawPart(ctx, atlas, lm, torsoW * 0.16, torsoH * 0.28, lw * 0.94, lh * 0.94, Math.sin(phase + Math.PI) * 0.42, 0.78);
        drawPart(ctx, atlas, lm, -torsoW * 0.16, torsoH * 0.28, lw, lh, Math.sin(phase) * 0.45, 1.0);
      }
      if (p.wing) {
        const ww = h * 0.56, wh = ww * (p.wing.ah / Math.max(1, p.wing.aw));
        const flap = Math.sin(t * 14 + (opts.uid || 0)) * (windup ? 0.18 : 0.48);
        drawPart(ctx, atlas, p.wing, -torsoW * 0.08, -torsoH * 0.20, ww * 0.9, wh * 0.9, -flap, 0.80);
      }
      drawPart(ctx, atlas, p.torso, 0, -torsoH * 0.10, torsoW, torsoH, 0, 1.0);
      if (p.wing) {
        const ww = h * 0.56, wh = ww * (p.wing.ah / Math.max(1, p.wing.aw));
        const flap = Math.sin(t * 14 + (opts.uid || 0)) * (windup ? 0.18 : 0.48);
        drawPart(ctx, atlas, p.wing, 0, -torsoH * 0.18, ww, wh, flap, 1.0);
      }
      if (p.arm || p.barrel) {
        const am = p.arm || p.barrel;
        const aw = h * 0.40, ah = aw * (am.ah / Math.max(1, am.aw));
        drawPart(ctx, atlas, am, torsoW * 0.16, -torsoH * 0.04, aw, ah, windup ? -0.95 : Math.sin(phase) * 0.28, 1.0);
      }
      // Ch. 15 & 21 canon Execute telegraph: sparking copper seam on staggered/oil-leaking machines
      if (execReady && Math.sin(t * 24 + (opts.uid || 0)) > 0.2) {
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-4, -torsoH * 0.14); ctx.lineTo(3, -torsoH * 0.04); ctx.lineTo(-2, 4);
        ctx.stroke();
      }
      ctx.restore();
      return true;
    }

    A.rig25d = {
      requestRig: requestRig,
      drawHeroRig25d: drawHeroRig25d,
      drawStewardGimbal25d: drawStewardGimbal25d,
      drawMothCompanion: drawMothCompanion,
      drawEnemyRig25d: drawEnemyRig25d,
    };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
