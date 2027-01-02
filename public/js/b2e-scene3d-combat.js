(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // WebView 74 safe: strict ES5 syntax (var/function only, <= 650 LOC).
  // B2E Engine — Unified Metric 3D Combat Standees & Projected 2D Readability Overlays (Floors 0-10).

  var HERO_CEL_IDS = ["hero-marcy", "hero-arthur", "hero-lexi", "hero-miller"];
  var HERO_SPRITE_TO_CEL = {
    "hero-glass-phantom": "hero-marcy",
    "hero-bonk-knight": "hero-arthur",
    "hero-auto-striker": "hero-lexi",
    "hero-data-breaker": "hero-miller",
  };
  var ENEMY_CEL_MAP = {
    0: "enemy-swarmer", 1: "enemy-brute", 2: "enemy-charger", 3: "enemy-sniper",
    4: "enemy-sky-striker", 5: "enemy-dive-hawk", 6: "enemy-transit-flanker",
    7: "enemy-elite", 8: "enemy-orbiter", 9: "enemy-brute",
    11: "enemy-sky-striker", 12: "enemy-orbiter", 13: "enemy-elite",
  };
  var ENEMY_HEIGHT_M = {
    0: 1.15, 1: 2.02, 2: 1.66, 3: 1.62, 4: 1.48, 5: 1.56, 6: 1.38,
    7: 2.55, 8: 2.45, 9: 2.65, 10: 3.15, 11: 1.38, 12: 1.52, 13: 1.96,
  };

  function hasStaticStandee(compiled3d, key) {
    var sts = compiled3d && compiled3d.standees;
    if (!Array.isArray(sts)) return false;
    for (var i = 0; i < sts.length; i += 1) { if (sts[i] && sts[i].key === key) return true; }
    return false;
  }

  function rgbArrToHex(arr, fb) {
    if (!Array.isArray(arr) || arr.length < 3) return fb || "#fbbf24";
    var out = "#";
    for (var i = 0; i < 3; i += 1) out += ("0" + Math.round(Math.max(0, Math.min(1, arr[i])) * 255).toString(16)).slice(-2);
    return out;
  }
  function getSceneLightMap(compiled3d, specApi) {
    if (!compiled3d) return null;
    if (compiled3d._s3dLightMap) return compiled3d._s3dLightMap;
    var wl = Array.isArray(compiled3d.worldLights) && compiled3d.worldLights.length ? compiled3d.worldLights : [];
    if (!wl.length && Array.isArray(compiled3d.lights) && specApi && specApi.metersToWorld) {
      var ppm = specApi.PX_PER_M || 52;
      for (var i = 0; i < compiled3d.lights.length; i += 1) {
        var ml = compiled3d.lights[i]; if (!ml) continue;
        var pt = specApi.metersToWorld(ml.x, ml.y, ml.z), rad = (Number(ml.radius) || 9) * ppm;
        wl.push({ x: pt.wx, y: pt.wy, z: pt.wz, radius: rad, r: rad, intensity: Number(ml.intensity) || 1.0, color: rgbArrToHex(ml.color, "#fbbf24") });
      }
    }
    var lm = { lights: wl, ambient: rgbArrToHex((compiled3d.theme || {}).ambientSky, "#7c8ba1") };
    return (compiled3d._s3dLightMap = lm);
  }
  function sampleDominantLight(lMap, wx, wy) {
    var lights = (lMap && lMap.lights) || [], best = null, bestW = 0;
    for (var i = 0; i < lights.length; i += 1) {
      var l = lights[i]; if (!l) continue;
      var dx = (Number(l.x) || 0) - wx, dy = (Number(l.y) || 0) - wy, rad = Math.max(120, Number(l.radius) || Number(l.r) || 460), dist = Math.hypot(dx, dy);
      if (dist >= rad) continue;
      var att = 1 - dist / rad, w = att * att * (Number(l.intensity) || 1);
      if (w > bestW) { bestW = w; best = { dx: dx, dy: dy, dist: Math.max(1, dist), color: l.color || "#fbbf24", w: w }; }
    }
    if (!best) return { sig: "0", info: null };
    return { sig: (Math.round(((Math.atan2(best.dy, best.dx) + Math.PI) / (Math.PI * 2)) * 8) & 7) + ":" + Math.min(4, Math.max(1, Math.round(best.w * 3))), info: { dirX: best.dx / best.dist, dirY: best.dy / best.dist, color: best.color, strength: Math.min(1, best.w * 0.9) } };
  }

  root.BlinkClient.attachB2eScene3dCombat = function attachB2eScene3dCombat(A) {
    var foePool = {}, foeOrder = [], peerPool = {}, stewardCv = null, stewardKey = "", stairCvs = {};

    function getPoolCanvas(pool, order, key, w, h, cap) {
      var rec = pool[key];
      if (!rec && typeof document !== "undefined") {
        var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
        rec = { cv: cv, tag: "" }; pool[key] = rec;
        if (order) { order.push(key); while (order.length > (cap || 24)) delete pool[order.shift()]; }
      }
      return rec;
    }
    function getStairCanvas(isUp, isOpen) {
      var k = (isUp ? "u" : "d") + (isOpen ? "1" : "0");
      if (stairCvs[k] || typeof document === "undefined") return stairCvs[k] || null;
      var cv = document.createElement("canvas"); cv.width = 128; cv.height = 144;
      var c = cv.getContext("2d"), col = isOpen ? (isUp ? "#38bdf8" : "#facc15") : "#ef4444";
      c.fillStyle = "rgba(8,12,22,0.88)"; c.strokeStyle = col; c.lineWidth = 4; c.fillRect(18, 14, 92, 114); c.strokeRect(18, 14, 92, 114);
      for (var i = 0; i < 4; i += 1) { c.fillStyle = i % 2 === 0 ? "#475569" : "#334155"; c.fillRect(26 + i * 5, 96 - i * 18, 76 - i * 10, 14); }
      c.fillStyle = col; c.font = "900 26px ui-sans-serif, system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(isUp ? "▲" : "▼", 64, 34);
      return (stairCvs[k] = cv);
    }

    function renderCelToPool(slotKey, celId, clip, timeSec, drawSz, opts) {
      if (!A.celPlayer) return null;
      if (A.celPlayer.requestSheet) A.celPlayer.requestSheet(celId);
      if (!A.celPlayer.isSheetReady || !A.celPlayer.isSheetReady(celId)) return null;
      var sh = A.celPlayer.getSheet(celId);
      if (!sh || !sh.meta || !sh.meta.clips) return null;
      var useClip = sh.meta.clips[clip] ? clip : (sh.meta.clips.idle ? "idle" : Object.keys(sh.meta.clips)[0]);
      var samp = A.celPlayer.sampleCelClip(sh.meta, useClip, timeSec, { speedScale: 1 }), o = opts || {};
      var normalImg = (A.abVisionRoom && A.abVisionRoom.getSpriteNormal) ? A.abVisionRoom.getSpriteNormal(celId) : null;
      var dom = o.lightMap ? sampleDominantLight(o.lightMap, o.wx || 960, o.wy || 540) : { sig: "0", info: null }, lFacing = (o.facing || 1) < 0 ? -1 : 1;
      var tag = celId + ":" + useClip + ":" + samp.frame + ":" + dom.sig + ":" + (normalImg ? 1 : 0) + ":" + lFacing;
      var rec = getPoolCanvas(foePool, foeOrder, slotKey, 208, 224, 24);
      if (!rec) return null;
      var dirty = rec.tag !== tag;
      if (dirty) {
        var cx = rec.cv.getContext("2d"), relight = (A.abSpriteLighting && typeof A.abSpriteLighting.relightSpriteFrame === "function") ? A.abSpriteLighting.relightSpriteFrame : null;
        cx.save(); cx.globalAlpha = 1; cx.globalCompositeOperation = "source-over"; cx.clearRect(0, 0, rec.cv.width, rec.cv.height);
        var celLight = (o.lightMap && (relight || dom.info)) ? { relighter: relight, normalImg: normalImg, wx: o.wx || 960, wy: o.wy || 540, wz: o.wz || 0, roomMap: o.lightMap, timeSec: timeSec, facing: lFacing, lightInfo: dom.info } : null;
        var drew = A.celPlayer.drawCelFrame(cx, sh, samp.frame, 104, 214, drawSz || 184, { facing: 1, alpha: 1, normalizeHeight: true, clipName: useClip, lighting: celLight });
        cx.restore();
        if (drew) rec.tag = tag; else return null;
      }
      return { img: rec.cv, dirty: dirty, tag: ":" + tag };
    }

    function renderStewardGimbalCanvas(en, g) {
      if (typeof document === "undefined" || !A.rig25d || typeof A.rig25d.drawStewardGimbal25d !== "function") return null;
      if (!stewardCv) { stewardCv = document.createElement("canvas"); stewardCv.width = 256; stewardCv.height = 256; }
      var qT = Math.floor((g.time || 0) * 20), k = qT + ":" + (en.bossPhase || 1) + ":" + (en.hitFlash > 0 ? 1 : 0);
      var dirty = stewardKey !== k;
      if (dirty) {
        var cx = stewardCv.getContext("2d");
        cx.save(); cx.globalAlpha = 1; cx.globalCompositeOperation = "source-over";
        cx.clearRect(0, 0, 256, 256);
        cx.translate(128, 136);
        A.rig25d.drawStewardGimbal25d(cx, "boss-steward", {
          time: g.time || 0, size: 196, bossPhase: en.bossPhase || 1,
          flash: en.hitFlash > 0, defeated: en.hp <= 0, aimX: (g.px || 960) - en.x, aimY: (g.py || 540) - en.y,
        });
        cx.restore();
        stewardKey = k;
      }
      return { img: stewardCv, dirty: dirty };
    }

    function collectDynamicStandees(ctx) {
      var g = ctx.g, rc = ctx.rc, curRm = ctx.curRm, compiled3d = ctx.compiled3d, specApi = ctx.specApi;
      var dynStandees = ctx.dynStandees, getImg = ctx.getImg, frameDt = ctx.frameDt || 0.016;
      var C = A.content || {}, HEROES = C.HEROES || [], CRATE_GOLD = C.CRATE_GOLD || 0;
      var ppm = specApi.PX_PER_M || 52;
      var lightMap = getSceneLightMap(compiled3d, specApi);
      var relightFn = (A.abSpriteLighting && typeof A.abSpriteLighting.relightSpriteFrame === "function") ? A.abSpriteLighting.relightSpriteFrame : null;

      // 1. Local Hero (Row 152 polished 3D jump/apex/fall/land pose + squash-stretch + gear overlay)
      var hm = specApi.worldToMeters(rc.renderPx, rc.renderPy, rc.renderPz);
      var hGy = compiled3d.groundYAt(hm.x, hm.z);
      var airH = Math.max(0, (rc.renderPz || 0) - (g.groundZ || 0)), pvz = g.pvz || 0;
      var isAirborne = Boolean(g.gliding || airH > 4);
      if (!A._s3dLandRings) A._s3dLandRings = [];
      if (!A._s3dWasAirborne && isAirborne) A._s3dLandRings.push({ x: rc.renderPx, y: rc.renderPy, r: 10, maxR: 44, life: 0.22, maxLife: 0.22, color: "#e2e8f0" });
      else if (A._s3dWasAirborne && !isAirborne) { A._s3dLandSquashT = 0.17; A._s3dLandRings.push({ x: rc.renderPx, y: rc.renderPy, r: 12, maxR: 60, life: 0.28, maxLife: 0.28, color: "#fde68a" }); }
      A._s3dWasAirborne = isAirborne;
      if ((A._s3dLandSquashT || 0) > 0) A._s3dLandSquashT = Math.max(0, A._s3dLandSquashT - frameDt);

      var uAir = Math.max(0, Math.min(1, airH / 128));
      var heroJumpY = isAirborne ? Math.min(2.6, Math.max(airH / ppm, (1 - (1 - uAir) * (1 - uAir)) * 1.02)) : 0;
      var jScaleX = 1.0, jScaleY = 1.0, jLean = 0;
      if (isAirborne) {
        if (pvz > 80) { jScaleY = 1.16; jScaleX = 0.87; jLean = 0.085; }
        else if (pvz < -80) { jScaleY = 1.11; jScaleX = 0.90; jLean = -0.055; }
        else { jScaleY = 0.95; jScaleX = 1.06; jLean = 0.03; }
      } else if ((A._s3dLandSquashT || 0) > 0) {
        var lp = Math.sin((A._s3dLandSquashT / 0.17) * Math.PI);
        jScaleY = 1.0 - 0.22 * lp; jScaleX = 1.0 + 0.18 * lp;
      }

      var hImg = null, hTag = ":spr", hDirty = false;
      var hCelId = (HEROES[g.heroIdx] && HERO_SPRITE_TO_CEL[HEROES[g.heroIdx].spriteKey]) || "hero-marcy";
      if (!A.celPlayer && root.PocketCelPlayer && root.PocketCelPlayer.createCelPlayer) A.celPlayer = root.PocketCelPlayer.createCelPlayer({ baseUrl: "./assets/cel-sheets" });
      if (A.celPlayer) {
        if (A.celPlayer.requestSheet) A.celPlayer.requestSheet(hCelId);
        if (A.celPlayer.isSheetReady && A.celPlayer.isSheetReady(hCelId)) {
          var hs = A.celPlayer.getSheet(hCelId), hSpd = Math.hypot(g.pvx || 0, g.pvy || 0), hClip = "idle", hTime = g.time;
          if (g.slashT > 0) hClip = hs.meta.clips.slash ? "slash" : "attack";
          else if (g.blinkFlashT > 0 || g.blinkAiming) hClip = "blink";
          else if (g.gliding && hs.meta.clips.glide) hClip = "glide";
          else if (isAirborne && hs.meta.clips.jump) {
            hClip = "jump";
            var jObj = hs.meta.clips.jump, jLen = (jObj.frames && jObj.frames.length) || 1, jFps = jObj.fps || 10;
            var jIdx = jLen <= 1 ? 0 : (pvz > 180 ? 0 : (pvz > 0 ? Math.min(jLen - 1, 1) : (pvz > -160 ? Math.min(jLen - 1, 2) : jLen - 1)));
            hTime = jIdx / Math.max(1, jFps) + 0.001;
          } else if (hSpd > 22) hClip = (hSpd > 210 || !hs.meta.clips.walk) ? "run" : "walk";
          var hSamp = A.celPlayer.sampleCelClip(hs.meta, hs.meta.clips[hClip] ? hClip : "idle", hTime, { speedScale: 1 });
          var gearSig = (A.resolveHeroGearAppearance && g.equipped) ? A.resolveHeroGearAppearance(g.heroIdx, g.equipped).sig : "";
          var hNorm = (A.abVisionRoom && A.abVisionRoom.getSpriteNormal) ? A.abVisionRoom.getSpriteNormal(hCelId) : null;
          var hDom = lightMap ? sampleDominantLight(lightMap, rc.renderPx, rc.renderPy) : { sig: "0", info: null }, hFace = g.pFacing < 0 ? -1 : 1;
          var hKey = hCelId + ":" + hClip + ":" + hSamp.frame + ":" + Math.round(jLean * 20) + ":" + gearSig + ":" + hDom.sig + ":" + (hNorm ? 1 : 0) + ":" + hFace;
          if (!A._s3dHeroCv) { A._s3dHeroCv = document.createElement("canvas"); A._s3dHeroCv.width = 240; A._s3dHeroCv.height = 256; A._s3dHeroUploaded = false; }
          var hcv = A._s3dHeroCv; hDirty = A._s3dHeroKey !== hKey || !A._s3dHeroUploaded;
          if (hDirty) {
            var hcx = hcv.getContext("2d");
            hcx.save(); hcx.globalAlpha = 1; hcx.globalCompositeOperation = "source-over"; hcx.clearRect(0, 0, hcv.width, hcv.height); hcx.translate(120, 248);
            if (jLean) hcx.rotate(jLean);
            var hCelLight = (lightMap && (relightFn || hDom.info)) ? { relighter: relightFn, normalImg: hNorm, wx: rc.renderPx, wy: rc.renderPy, wz: rc.renderPz || 0, roomMap: lightMap, timeSec: g.time || 0, facing: hFace, lightInfo: hDom.info } : null;
            var drew = A.celPlayer.drawCelFrame(hcx, hs, hSamp.frame, 0, 0, 232, { facing: 1, alpha: 1, normalizeHeight: true, clipName: hClip, lighting: hCelLight });
            if (drew && typeof A.drawHeroGearOverlay === "function") {
              try { hcx.globalAlpha = 1; hcx.globalCompositeOperation = "source-over"; A.drawHeroGearOverlay(hcx, 0, -116, 190, 232, 1, g, g.walkPhase || g.time); } catch (_ge) {}
            }
            hcx.restore();
            if (drew) { A._s3dHeroKey = hKey; A._s3dHeroUploaded = false; }
            else { A._s3dHeroKey = ""; A._s3dHeroUploaded = false; }
          }
          if (A._s3dHeroKey === hKey) { hImg = hcv; hTag = ":cel"; }
        }
      }
      if (!hImg) hImg = A.sprites.get((HEROES[g.heroIdx] && HEROES[g.heroIdx].spriteKey) || "hero-glass-phantom") || A.sprites.get("hero-glass-phantom");
      var baseHeroH = specApi.MARCY_HEIGHT_M * 1.12;
      var baseHeroW = baseHeroH * (hImg && (hImg.naturalWidth || hImg.width) && (hImg.naturalHeight || hImg.height) ? ((hImg.naturalWidth || hImg.width) / Math.max(1, hImg.naturalHeight || hImg.height)) : 0.90);
      var heroNeedsUpload = hTag === ":cel" && (hDirty || !A._s3dHeroUploaded);
      ctx.heroTag = hTag; ctx.heroImg = hImg;
      dynStandees.push({
        id: "hero-player", key: "dyn-hero", cacheTag: hTag, dynamic: heroNeedsUpload,
        image: hImg, kind: "hero", label: (HEROES[g.heroIdx] && HEROES[g.heroIdx].name) || "Marcy 1.65m",
        x: hm.x, y: hGy + heroJumpY, z: hm.z, groundY: hGy,
        height_m: baseHeroH * jScaleY, width_m: baseHeroW * jScaleX, shadowW: Math.min(1.42, baseHeroW * 0.85),
        fixedWidth: true, aspect: 0.90, flipX: g.pFacing < 0, flash: g.pFlash > 0 ? 0.65 : 0,
      });

      // 2. Co-op Remote Peers (with real heroIdx cel sheets, facing, elevation, flash)
      var remotes = (A.abP2pCoop && typeof A.abP2pCoop.getRemoteStates === "function") ? A.abP2pCoop.getRemoteStates() : [];
      for (var rpi = 0; rpi < remotes.length; rpi += 1) {
        var rp = remotes[rpi]; if (!rp) continue;
        var rpm = specApi.worldToMeters(rp.x, rp.y, rp.z || 0), rpGy = compiled3d.groundYAt(rpm.x, rpm.z);
        var rpCelId = rp.sandboxHeroId || HERO_CEL_IDS[(Number(rp.heroIdx) || 0) % HERO_CEL_IDS.length] || "hero-marcy";
        var rpClip = rp.slashT > 0 ? "slash" : (Math.hypot(rp.vx || 0, rp.vy || 0) > 25 ? "run" : "idle");
        var rpRes = renderCelToPool("peer-" + rp.peerId, rpCelId, rpClip, g.time || 0, 192, { wx: rp.x, wy: rp.y, wz: rp.z || 0, facing: rp.facing || 1, lightMap: lightMap });
        var rpImg = (rpRes && rpRes.img) || A.sprites.get((HEROES[(Number(rp.heroIdx) || 0) % Math.max(1, HEROES.length)] || {}).spriteKey || "hero-glass-phantom");
        if (!rpImg) continue;
        dynStandees.push({
          id: "coop-peer-" + rp.peerId, key: "dyn-peer-" + rp.peerId, dynamic: Boolean(rpRes && rpRes.dirty),
          image: rpImg, kind: "hero", label: rp.name || "Co-op",
          x: rpm.x, y: rpGy + Math.max(0, (rp.z || 0) / ppm), z: rpm.z, groundY: rpGy,
          height_m: specApi.MARCY_HEIGHT_M * 1.10, width_m: 1.50, shadowW: 1.1,
          flipX: (rp.facing || 1) < 0, flash: rp.blinkFlashT > 0 ? 0.55 : 0,
        });
      }

      // 3. ALL 14 Enemy Archetypes (real cel sheets + Boss 1 Curb Warden + Boss 10 Steward Gimbal + flying altitude)
      var enemies = g.enemies || [], bossRef = null;
      for (var ei = 0; ei < enemies.length; ei += 1) {
        var en = enemies[ei]; if (!en || en.hp <= 0) continue;
        if (A.engine && A.engine.isBossKind && A.engine.isBossKind(en.kind)) bossRef = en;
        if (en.spawnT > 0) continue;
        var em = specApi.worldToMeters(en.x, en.y, en.z || 0), eGy = compiled3d.groundYAt(em.x, em.z);
        var eH = (ENEMY_HEIGHT_M[en.kind] || 1.35) * (en.isSplitChild ? 0.72 : 1.0);
        var eImg = null, eDirty = false, eKey = "dyn-foe-" + (en.uid || ei);
        if (en.kind === 10) {
          var stw = renderStewardGimbalCanvas(en, g);
          if (stw) { eImg = stw.img; eDirty = stw.dirty; eKey = "dyn-steward"; }
        } else {
          if (en.kind === 7) eImg = getImg("boss-curb-warden-01") || A.sprites.get("boss-curb-warden-01");
          if (!eImg) {
            var eCel = ENEMY_CEL_MAP[en.kind] || "enemy-swarmer";
            var eSpd = Math.hypot(en.vx || 0, en.vy || 0);
            var eClip = (en.stunT > 0 || en.shieldBrokenT > 0 || en.hitFlash > 0) ? "hit"
              : ((en.windupT > 0 || en.chargeT > 0 || en.flyState === "diving" || en.flyState === "dashing") ? "attack"
              : (eSpd > 16 ? "walk" : "idle"));
            var fFace = (typeof en.facingAng === "number" ? Math.cos(en.facingAng) : (en.vx || 0)) < -0.05 ? -1 : 1;
            var res = renderCelToPool("foe-" + eCel + "-" + (en.uid != null ? (en.uid % 6) : (ei % 6)), eCel, eClip, (g.time || 0) + (en.uid || ei) * 0.17, 188, { wx: en.x, wy: en.y, wz: en.z || 0, facing: fFace, lightMap: lightMap });
            if (res) { eImg = res.img; eDirty = res.dirty; eKey = "dyn-cel-" + eCel + "-" + (en.uid != null ? (en.uid % 6) : (ei % 6)); }
          }
          if (!eImg) eImg = A.sprites.get((C.ENEMY_SPRITES && C.ENEMY_SPRITES[en.kind]) || "enemy-swarmer") || A.sprites.get("enemy-swarmer");
        }
        var flyLift = en.isFlying ? Math.max(0.45, Math.min(3.2, (en.z || 42) / ppm)) : Math.max(0, Math.min(1.02, em.y - eGy));
        var flipFoe = (typeof en.facingAng === "number" ? Math.cos(en.facingAng) : (en.vx || 0)) < -0.05;
        var tintE = en.slowT > 0 ? [0.72, 0.96, 1.18] : (en.burnStacks > 0 ? [1.18, 0.84, 0.65] : null);
        dynStandees.push({
          id: "foe-" + (en.uid || ei), key: eKey, dynamic: Boolean(eDirty), image: eImg,
          kind: "enemy", label: "Foe #" + en.kind, x: em.x, y: eGy + flyLift, z: em.z, groundY: eGy,
          height_m: eH, width_m: eH * 0.92, shadowW: Math.max(0.65, eH * 0.62),
          flipX: flipFoe, tint: tintE, flash: en.hitFlash > 0 ? 0.8 : 0,
        });
      }
      ctx.bossRef = bossRef;

      // 4. Crates & TNT Drums (brass glint / pulsing armed fuse)
      var crates = g.crates || [];
      for (var ci = 0; ci < crates.length; ci += 1) {
        var cr = crates[ci]; if (!cr) continue;
        var cm = specApi.worldToMeters(cr.x, cr.y, 0), cGy = compiled3d.groundYAt(cm.x, cm.z), isGold = cr.kind === CRATE_GOLD;
        var armed = Boolean(!isGold && (cr.armed || (cr.fuseT || 0) > 0));
        var fusePulse = armed ? (0.45 + 0.55 * Math.abs(Math.sin((g.time || 0) * 18))) : 0;
        dynStandees.push({
          id: "crate-" + ci, key: isGold ? "prop-salvage-crate" : "prop-fuel-drum", kind: "prop",
          label: isGold ? "Crate" : (armed ? "TNT ARMED" : "TNT Drum"),
          x: cm.x, y: cGy, z: cm.z, groundY: cGy, height_m: isGold ? 0.86 : 0.96, width_m: isGold ? 0.96 : 0.68,
          tint: isGold ? [1.14, 1.06, 0.88] : (armed ? [1.45, 0.58, 0.42] : [1.05, 0.86, 0.82]),
          flash: cr.hitFlash > 0 ? 0.8 : fusePulse * 0.55,
        });
      }

      // 5. Room Interactive Setpieces, Pedestals, Portals, Stairs, Jump Pads & Boston Cache
      var pushPropAt = function (id, key, wx, wy, hM, wM, tint, flash, imgOverride) {
        var pm = specApi.worldToMeters(wx, wy, 0), pGy = compiled3d.groundYAt(pm.x, pm.z);
        var im = imgOverride || getImg(key);
        dynStandees.push({ id: id, key: key, image: im || undefined, kind: "prop", x: pm.x, y: pGy, z: pm.z, groundY: pGy, height_m: hM, width_m: wM, tint: tint || null, flash: flash || 0 });
      };
      if (curRm) {
        var pulse = 1.0 + 0.16 * Math.sin((g.time || 0) * 4.2);
        if (curRm.isPrologue && curRm.bostonCache && !curRm.bostonCache.claimed) {
          pushPropAt("boston-cache", "prop-salvage-crate", curRm.bostonCache.x, curRm.bostonCache.y, 1.02, 1.12, [1.25 * pulse, 1.05 * pulse, 0.45], 0.18);
        }
        if (curRm.type === C.ROOM_TREASURE && !curRm.rewardTaken) pushPropAt("rm-relic", getImg("prop-relic-pedestal") ? "prop-relic-pedestal" : "prop-salvage-crate", 960, 540, 1.45, 1.15, [1.22 * pulse, 1.12 * pulse, 0.65], 0.16);
        if (curRm.bossDrop && curRm.bossDrop.active && !curRm.bossDrop.claimed) pushPropAt("rm-bdrop", getImg("prop-boss-relic") ? "prop-boss-relic" : "prop-salvage-crate", curRm.bossDrop.x, curRm.bossDrop.y, 1.55, 1.2, [1.3 * pulse, 1.1 * pulse, 0.45], 0.24);
        if (curRm.type === C.ROOM_SHOP && !hasStaticStandee(compiled3d, "prop-market-stall")) pushPropAt("rm-shop", "prop-market-stall", 960, 540, 3.0, 3.2);
        if (curRm.type === C.ROOM_FORGE) pushPropAt("rm-forge", getImg("prop-arthur-bench") ? "prop-arthur-bench" : "prop-salvage-crate", 960, 540, 1.75, 2.2, [1.18, 0.96, 0.72]);
        if (curRm.type === C.ROOM_SHRINE && !curRm.rewardTaken && !curRm.shrineActive) pushPropAt("rm-shrine", getImg("prop-shrine") ? "prop-shrine" : "prop-relay-conduit", 960, 540, 2.4, 1.4, [1.08, 0.76, 1.32], 0.14);
        if (curRm.type === C.ROOM_HEAL && !hasStaticStandee(compiled3d, "prop-triage-bay")) pushPropAt("rm-heal", "prop-triage-bay", 960, 540, 2.9, 2.8, curRm.rewardTaken ? [0.65, 0.68, 0.72] : [0.88, 1.18, 0.98]);
        if (Array.isArray(curRm.beacons)) {
          for (var bi = 0; bi < curRm.beacons.length; bi += 1) {
            var bc = curRm.beacons[bi]; if (!bc) continue;
            pushPropAt("rm-beacon-" + bi, "prop-relay-conduit", bc.x, bc.y, 2.2, 1.1, bc.active ? [0.55, 1.3, 0.85] : [0.55, 1.05, 1.35], bc.active ? 0.2 : 0.08);
          }
        }
        if (curRm.portal && curRm.portal.active) pushPropAt("rm-portal", "prop-portal-pad", curRm.portal.x, curRm.portal.y, 1.9, 2.1, [1.12 * pulse, 0.68, 1.38 * pulse], 0.22);
        var doorsOpen = (A.engine && A.engine.areDoorsOpen) ? A.engine.areDoorsOpen(curRm) : Boolean(curRm.cleared);
        if (curRm.stairUp) pushPropAt("rm-stair-up", "dyn-stair-u" + (doorsOpen ? 1 : 0), curRm.stairUp.x, curRm.stairUp.y, 2.1, 1.6, null, 0, getStairCanvas(true, doorsOpen));
        if (curRm.stairDown) pushPropAt("rm-stair-dn", "dyn-stair-d" + (doorsOpen ? 1 : 0), curRm.stairDown.x, curRm.stairDown.y, 1.6, 1.5, null, 0, getStairCanvas(false, doorsOpen));
        if (Array.isArray(curRm.pads)) {
          for (var pi = 0; pi < curRm.pads.length; pi += 1) {
            var pd = curRm.pads[pi]; if (!pd) continue;
            var pop = pd.bounceT > 0 ? Math.sin((pd.bounceT / 0.28) * Math.PI) * 0.22 : 0;
            var pdm = specApi.worldToMeters(pd.x, pd.y, 0), pdGy = compiled3d.groundYAt(pdm.x, pdm.z);
            dynStandees.push({ id: "rm-pad-" + pi, key: "prop-brass-jumppad", kind: "prop", x: pdm.x, y: pdGy + pop, z: pdm.z, groundY: pdGy, height_m: 0.72, width_m: 1.45, tint: [1.18, 1.05, 0.75], flash: pop > 0 ? 0.45 : 0.08 });
          }
        }
      }
      if (typeof A.pushOverworldItemStandees === "function") A.pushOverworldItemStandees(g, curRm, compiled3d, specApi, dynStandees);
      void peerPool;
      return bossRef;
    }

    function drawCombatOverlays(ctx2d, rc, g, curRm, frameDt) {
      var C = A.content || {}, sc = rc.sc || 1, W = rc.W || 1280, wy0 = rc.wy0 || 0, vh = rc.vh || rc.H || 720;
      var HEROES = C.HEROES || [], CARDS = C.CARDS || [], CARD_MONSTER = C.CARD_MONSTER || 0, CARD_TYPE_COLORS = C.CARD_TYPE_COLORS || ["#38bdf8"];

      // 0. Grounded Persistent Battle-Scar & Environmental Decals on floor surfaces
      var comp3d = A._b2eScene3dActive || null, spApi = root.B2eSceneSpec || null, s3d = root.B2eScene3d || null;
      if (A.decalBuffer && A.decalBuffer.renderRoomDecals) {
        var rKey3d = g.floorNum + ":" + (g.roomZ || 0) + ":" + g.roomX + ":" + g.roomY;
        var ppmD = (spApi && spApi.PX_PER_M) || 52;
        A.decalBuffer.renderRoomDecals(ctx2d, rKey3d, function (wx, wy) {
          var wz = 1.5;
          if (comp3d && typeof comp3d.groundYAt === "function") wz = comp3d.groundYAt((wx - 960) / ppmD, (wy - 540) / ppmD) * ppmD + 1.5;
          return rc.P3(wx, wy, wz);
        }, sc, Date.now());
      }

      // 1. Landing dust rings, g.rings, g.parts, g.shocks
      var lRings = A._s3dLandRings || [];
      for (var lri = lRings.length - 1; lri >= 0; lri -= 1) {
        var lr = lRings[lri]; lr.life -= frameDt;
        if (lr.life <= 0) { lRings.splice(lri, 1); continue; }
        var lFrac = 1 - lr.life / lr.maxLife, lPos = rc.P3(lr.x, lr.y, 2), lRad = (lr.r + (lr.maxR - lr.r) * lFrac) * sc;
        ctx2d.save(); ctx2d.strokeStyle = lr.color; ctx2d.globalAlpha = (1 - lFrac) * 0.72; ctx2d.lineWidth = Math.max(1.5, 2.8 * (1 - lFrac * 0.5) * sc);
        ctx2d.beginPath(); ctx2d.ellipse(lPos[0], lPos[1], lRad, lRad * 0.36, 0, 0, Math.PI * 2); ctx2d.stroke(); ctx2d.restore();
      }
      var rings3d = g.rings || [], parts3d = g.parts || [];
      for (var r3i = 0; r3i < rings3d.length; r3i += 1) {
        var rg3 = rings3d[r3i]; if (!rg3) continue;
        var rp3 = rc.P3(rg3.x, rg3.y, rg3.z || 2);
        var ringR = Math.min(rg3.r || 24, 58) * sc;
        ctx2d.save(); ctx2d.strokeStyle = rg3.color || "#fde047"; ctx2d.globalAlpha = Math.max(0, Math.min(0.42, ((rg3.life || 0) / Math.max(0.05, rg3.maxLife || 0.3)) * 0.48)); ctx2d.lineWidth = Math.max(1.2, 1.9 * sc);
        ctx2d.beginPath(); ctx2d.ellipse(rp3[0], rp3[1], ringR, ringR * 0.36, 0, 0, Math.PI * 2); ctx2d.stroke(); ctx2d.restore();
      }
      for (var si = 0; si < (g.shocks || []).length; si += 1) {
        var sw = g.shocks[si], ps = rc.P3(sw.x, sw.y, 2);
        var sRad = sw.windup > 0 ? (28 + 120 * sw.windup) * sc : sw.r * sc;
        ctx2d.save(); ctx2d.strokeStyle = sw.color || "#facc15"; ctx2d.globalAlpha = sw.windup > 0 ? 0.72 : 0.92;
        ctx2d.lineWidth = Math.max(2, (sw.windup > 0 ? 4 : 7) * sc);
        if (sw.windup > 0) ctx2d.setLineDash([10 * sc, 7 * sc]);
        ctx2d.beginPath(); ctx2d.ellipse(ps[0], ps[1], sRad, sRad * 0.42, 0, 0, Math.PI * 2); ctx2d.stroke(); ctx2d.restore();
      }
      if (parts3d.length > 0) {
        ctx2d.save();
        for (var pt3 = 0; pt3 < parts3d.length; pt3 += 1) {
          var pt = parts3d[pt3]; if (!pt || pt.life <= 0) continue;
          var pp3 = rc.P3(pt.x, pt.y, pt.z || 8);
          ctx2d.globalAlpha = Math.max(0, Math.min(0.95, pt.life / Math.max(0.08, pt.maxLife || 0.3)));
          ctx2d.fillStyle = pt.color || "#fde68a"; ctx2d.beginPath(); ctx2d.arc(pp3[0], pp3[1], Math.max(1.8, (pt.size || 3.5) * sc), 0, Math.PI * 2); ctx2d.fill();
        }
        ctx2d.restore();
      }

      // 2. Hero afterimages (g.ghosts), fx-slash-arc cel melee smear, Blink aim + Precision Fold ticks
      var ghosts = g.ghosts || [];
      for (var gi = 0; gi < ghosts.length; gi += 1) {
        var gh = ghosts[gi]; if (!gh || (gh.life || 0) <= 0) continue;
        var gp = rc.P3(gh.x, gh.y, (gh.z || 0) + 28);
        ctx2d.save(); ctx2d.globalAlpha = Math.max(0, Math.min(0.55, gh.life * 2.2));
        ctx2d.fillStyle = gh.color || "#38bdf8";
        ctx2d.beginPath(); ctx2d.ellipse(gp[0], gp[1], 14 * sc, 28 * sc, 0, 0, Math.PI * 2); ctx2d.fill(); ctx2d.restore();
      }
      if ((g.slashT || 0) > 0 && typeof A.drawSwordSlashArc === "function") {
        var heroCol = (HEROES[g.heroIdx] && HEROES[g.heroIdx].color) || "#38bdf8";
        A.drawSwordSlashArc(ctx2d, rc.pex, rc.pey - 18 * sc, sc, g, heroCol, rc.P3);
      }
      if (g.blinkAiming) {
        var bp0 = rc.P3(g.px, g.py, (g.pz || 0) + 24), bp1 = rc.P3(g.blinkTx || g.px, g.blinkTy || g.py, (g.pz || 0) + 6);
        ctx2d.save();
        ctx2d.strokeStyle = "#38bdf8"; ctx2d.lineWidth = Math.max(2, 3 * sc); ctx2d.setLineDash([7 * sc, 5 * sc]);
        ctx2d.beginPath(); ctx2d.moveTo(bp0[0], bp0[1]); ctx2d.lineTo(bp1[0], bp1[1]); ctx2d.stroke(); ctx2d.setLineDash([]);
        ctx2d.strokeStyle = "#fde047"; ctx2d.lineWidth = Math.max(2, 2.8 * sc);
        ctx2d.beginPath(); ctx2d.ellipse(bp1[0], bp1[1], 24 * sc, 10 * sc, 0, 0, Math.PI * 2); ctx2d.stroke();
        if (g.blinkVariableActive && A.engine && A.engine.getBlinkRange) {
          var maxR = A.engine.getBlinkRange(), dxB = (g.blinkTx || g.px) - g.px, dyB = (g.blinkTy || g.py) - g.py, lenB = Math.hypot(dxB, dyB);
          if (lenB > 1) {
            var ux = dxB / lenB, uy = dyB / lenB;
            var tMin = rc.P3(g.px + ux * maxR * 0.28, g.py + uy * maxR * 0.28, g.pz || 0);
            var tMax = rc.P3(g.px + ux * maxR, g.py + uy * maxR, g.pz || 0);
            ctx2d.fillStyle = "#67e8f9";
            ctx2d.beginPath(); ctx2d.arc(tMin[0], tMin[1], 4 * sc, 0, Math.PI * 2); ctx2d.arc(tMax[0], tMax[1], 4 * sc, 0, Math.PI * 2); ctx2d.fill();
          }
        }
        ctx2d.restore();
      }

      // 3. M-09 Moth companion + Sentinel Drone + Deck Monster Companion
      if (g.floorNum >= 0 && !A._abSandboxHero && A.rig25d && A.rig25d.drawMothCompanion) {
        A.rig25d.drawMothCompanion(ctx2d, rc.pex - (g.pFacing < 0 ? -44 : 44) * sc, rc.pey - 52 * sc, sc * 0.72, g.time || 0, g.pFlash > 0, { vx: g.pvx || 0 });
      }
      if (g.techs && g.techs[10] && rc.rigAtlas) {
        var dp = rc.P3(g.px + Math.cos((g.time || 0) * 2.2) * 78, g.py + Math.sin((g.time || 0) * 2.2) * 56 - 46, (g.pz || 0) + 24);
        if (A.drawGlowOn) A.drawGlowOn(ctx2d, dp[0], dp[1], 28 * sc, "#34d399", 0.42);
        ctx2d.drawImage(rc.rigAtlas, 128, 768, 128, 128, dp[0] - 26 * sc, dp[1] - 26 * sc, 52 * sc, 52 * sc);
      }
      if (Array.isArray(g.roomHand) && rc.cardAtlas && curRm && !curRm.cleared) {
        for (var hi = 0; hi < g.roomHand.length; hi += 1) {
          var mDef = CARDS[g.roomHand[hi]];
          if (mDef && mDef.type === CARD_MONSTER) {
            var mp = rc.P3(g.px + Math.cos((g.time || 0) * 1.9 + 2.4) * 72, g.py + Math.sin((g.time || 0) * 1.9 + 2.4) * 52 - 26, (g.pz || 0) + 18);
            if (A.drawGlowOn) A.drawGlowOn(ctx2d, mp[0], mp[1], 28 * sc, CARD_TYPE_COLORS[0] || "#38bdf8", 0.42);
            ctx2d.drawImage(rc.cardAtlas, mDef.iconCol * 128, mDef.iconRow * 128, 128, 128, mp[0] - 24 * sc, mp[1] - 24 * sc, 48 * sc, 48 * sc);
            break;
          }
        }
      }

      // 4. TNT armed blast-radius rings, KOTH zone, Sky-Anchors & Sky-Coins
      var crates = g.crates || [];
      for (var tci = 0; tci < crates.length; tci += 1) {
        var tcr = crates[tci];
        if (!tcr || (!tcr.armed && !((tcr.fuseT || 0) > 0))) continue;
        var tp = rc.P3(tcr.x, tcr.y, 4), br = (tcr.blastR || 175) * sc, tpulse = 0.55 + 0.45 * Math.sin((g.time || 0) * 20);
        ctx2d.save(); ctx2d.fillStyle = "rgba(239,68,68," + (0.12 + tpulse * 0.14).toFixed(2) + ")";
        ctx2d.strokeStyle = "#ef4444"; ctx2d.lineWidth = Math.max(2, 3 * sc);
        ctx2d.beginPath(); ctx2d.ellipse(tp[0], tp[1], br, br * 0.42, 0, 0, Math.PI * 2); ctx2d.fill(); ctx2d.stroke(); ctx2d.restore();
      }
      if (curRm && curRm.type === C.ROOM_COMBAT && !curRm.cleared && curRm.objType === C.OBJ_KOTH) {
        var kp = rc.P3(curRm.kothX, curRm.kothY, 2), kr = (curRm.kothR || 140) * sc;
        var pIn = Math.hypot(g.px - curRm.kothX, g.py - curRm.kothY) <= (curRm.kothR || 140);
        var kCol = pIn ? "#facc15" : "#38bdf8";
        ctx2d.save(); ctx2d.fillStyle = pIn ? "rgba(250,204,21,0.16)" : "rgba(56,189,248,0.12)";
        ctx2d.strokeStyle = kCol; ctx2d.lineWidth = Math.max(2, 3.6 * sc);
        ctx2d.beginPath(); ctx2d.ellipse(kp[0], kp[1], kr, kr * 0.42, 0, 0, Math.PI * 2); ctx2d.fill(); ctx2d.stroke();
        ctx2d.fillStyle = kCol; ctx2d.font = "800 " + Math.max(10, Math.round(12 * sc)) + "px ui-sans-serif, system-ui, sans-serif";
        ctx2d.textAlign = "center"; ctx2d.fillText(pIn ? ("CAPTURING " + Math.round(curRm.objProg || 0) + "%") : "HOLD HILL", kp[0], kp[1] - kr * 0.48);
        ctx2d.restore();
      }
      if (curRm && Array.isArray(curRm.skyAnchors)) {
        for (var ai = 0; ai < curRm.skyAnchors.length; ai += 1) {
          var anc = curRm.skyAnchors[ai], ap = rc.P3(anc.x, anc.y, anc.z || 84), ag = rc.P3(anc.x, anc.y, 2);
          var ready = !(anc.cooldown > 0), isHov = g.hoverSkyAnchorIdx === ai;
          ctx2d.save(); ctx2d.strokeStyle = isHov ? "#fde047" : (ready ? "#67e8f9" : "#64748b");
          ctx2d.lineWidth = Math.max(1.5, 2.2 * sc); ctx2d.setLineDash([4 * sc, 4 * sc]);
          ctx2d.beginPath(); ctx2d.moveTo(ag[0], ag[1]); ctx2d.lineTo(ap[0], ap[1]); ctx2d.stroke(); ctx2d.setLineDash([]);
          ctx2d.fillStyle = isHov ? "#fde047" : (ready ? "#38bdf8" : "#475569");
          ctx2d.beginPath(); ctx2d.arc(ap[0], ap[1], (isHov ? 11 : 8) * sc, 0, Math.PI * 2); ctx2d.fill();
          if (isHov && !g.blinkAiming && ready) {
            ctx2d.strokeStyle = "#67e8f9"; ctx2d.setLineDash([7 * sc, 5 * sc]);
            ctx2d.beginPath(); ctx2d.moveTo(rc.pex, rc.pey - 14 * sc); ctx2d.lineTo(ap[0], ap[1]); ctx2d.stroke();
          }
          ctx2d.restore();
        }
      }
      if (curRm && Array.isArray(curRm.skyCoins)) {
        for (var sci = 0; sci < curRm.skyCoins.length; sci += 1) {
          var cn = curRm.skyCoins[sci]; if (!cn || cn.taken) continue;
          var cp = rc.P3(cn.x, cn.y, (cn.z || 40) + Math.sin((g.time || 0) * 4.5 + sci) * 5);
          ctx2d.save(); ctx2d.fillStyle = "#facc15"; ctx2d.strokeStyle = "#fef9c3"; ctx2d.lineWidth = Math.max(1.2, 1.8 * sc);
          ctx2d.beginPath(); ctx2d.arc(cp[0], cp[1], 8 * sc, 0, Math.PI * 2); ctx2d.fill(); ctx2d.stroke(); ctx2d.restore();
        }
      }

      // 5. Multi-layer Player & Enemy Projectiles (projected via rc.P3)
      var projs = g.projs || [], pr = 7 * sc;
      for (var pi = 0; pi < projs.length; pi += 1) {
        var p = projs[pi], pp = rc.P3(p.x, p.y, (p.z || 26)), pv = Math.hypot(p.vx || 0, p.vy || 0) || 1;
        var ppTail = rc.P3(p.x - ((p.vx || 0) / pv) * 26, p.y - ((p.vy || 0) / pv) * 26, p.z || 26);
        ctx2d.save(); ctx2d.globalAlpha = 0.30; ctx2d.fillStyle = p.color || "#38bdf8";
        ctx2d.beginPath(); ctx2d.arc(pp[0], pp[1], pr * 1.9, 0, Math.PI * 2); ctx2d.fill();
        ctx2d.strokeStyle = p.color || "#38bdf8"; ctx2d.lineWidth = pr * 1.05; ctx2d.lineCap = "round";
        ctx2d.beginPath(); ctx2d.moveTo(ppTail[0], ppTail[1]); ctx2d.lineTo(pp[0], pp[1]); ctx2d.stroke();
        ctx2d.globalAlpha = 0.96; ctx2d.beginPath(); ctx2d.arc(pp[0], pp[1], pr, 0, Math.PI * 2); ctx2d.fill();
        ctx2d.fillStyle = "#ffffff"; ctx2d.beginPath(); ctx2d.arc(pp[0], pp[1], pr * 0.45, 0, Math.PI * 2); ctx2d.fill(); ctx2d.restore();
      }
      var suppressEprojs = Boolean(g.bossIntroPending || (g.bossBanter && g.bossBanter.idx === 0));
      var eprojs = g.eprojs || [], epr = 8.5 * sc;
      for (var epi = 0; !suppressEprojs && epi < eprojs.length; epi += 1) {
        var ep = eprojs[epi], epp = rc.P3(ep.x, ep.y, ep.z || 26), ev = Math.hypot(ep.vx || 0, ep.vy || 0) || 1;
        var epTail = rc.P3(ep.x - ((ep.vx || 0) / ev) * 30, ep.y - ((ep.vy || 0) / ev) * 30, ep.z || 26);
        var ecol = ep.color || "#f43f5e";
        ctx2d.save(); ctx2d.globalAlpha = 0.32; ctx2d.fillStyle = ecol;
        ctx2d.beginPath(); ctx2d.arc(epp[0], epp[1], epr * 2.0, 0, Math.PI * 2); ctx2d.fill();
        ctx2d.strokeStyle = ecol; ctx2d.lineWidth = epr; ctx2d.lineCap = "round";
        ctx2d.beginPath(); ctx2d.moveTo(epTail[0], epTail[1]); ctx2d.lineTo(epp[0], epp[1]); ctx2d.stroke();
        ctx2d.globalAlpha = 0.96; ctx2d.beginPath(); ctx2d.arc(epp[0], epp[1], epr, 0, Math.PI * 2); ctx2d.fill();
        ctx2d.strokeStyle = "rgba(255,255,255,0.72)"; ctx2d.lineWidth = Math.max(1.2, 1.8 * sc); ctx2d.stroke();
        ctx2d.fillStyle = "#fff7ed"; ctx2d.beginPath(); ctx2d.arc(epp[0], epp[1], epr * 0.42, 0, Math.PI * 2); ctx2d.fill(); ctx2d.restore();
      }

      // 6. Enemy Spawn Sigils, Telegraphs, Shields, Execute KILL! & Clamped HP Bars
      var enemies = g.enemies || [];
      for (var ei = 0; ei < enemies.length; ei += 1) {
        var e = enemies[ei]; if (!e || e.hp <= 0) continue;
        var isBoss = Boolean(A.engine && A.engine.isBossKind && A.engine.isBossKind(e.kind));
        var ez = e.isFlying ? (e.z || 42) : 0;
        var ep2 = rc.P3(e.x, e.y, ez), eg2 = rc.P3(e.x, e.y, 2);
        var top2 = rc.P3(e.x, e.y, ez + (ENEMY_HEIGHT_M[e.kind] || 1.35) * 52);
        if (e.spawnT > 0) {
          var sr = Math.max(14, (e.radius || 22) * (1.2 + Math.min(1, e.spawnT) * 1.4) * sc);
          ctx2d.save(); ctx2d.strokeStyle = "#fb7185"; ctx2d.lineWidth = Math.max(2, 2.6 * sc);
          ctx2d.beginPath(); ctx2d.ellipse(eg2[0], eg2[1], sr, sr * 0.42, 0, 0, Math.PI * 2); ctx2d.stroke();
          ctx2d.fillStyle = "#fde047"; ctx2d.font = "900 " + Math.max(12, Math.round(14 * sc)) + "px ui-sans-serif, system-ui, sans-serif";
          ctx2d.textAlign = "center"; ctx2d.textBaseline = "middle"; ctx2d.fillText("!", eg2[0], eg2[1] - 12 * sc); ctx2d.restore();
          continue;
        }
        if (e.isFlying && (e.flyState === "dive_windup" || e.flyState === "diving")) {
          var dt2 = rc.P3(e.diveTx || e.x, e.diveTy || e.y, 2);
          ctx2d.save(); ctx2d.strokeStyle = "#ef4444"; ctx2d.lineWidth = Math.max(2, 3 * sc);
          ctx2d.beginPath(); ctx2d.moveTo(ep2[0], ep2[1]); ctx2d.lineTo(dt2[0], dt2[1]); ctx2d.stroke();
          ctx2d.fillStyle = "rgba(239,68,68,0.22)";
          ctx2d.beginPath(); ctx2d.ellipse(dt2[0], dt2[1], 70 * sc, 30 * sc, 0, 0, Math.PI * 2); ctx2d.fill(); ctx2d.stroke(); ctx2d.restore();
        } else if (e.isFlying && (e.flyState === "dash_windup" || e.flyState === "dashing")) {
          var dl2 = rc.P3(e.x + (e.cdx || 0) * 300, e.y + (e.cdy || 0) * 300, ez);
          ctx2d.save(); ctx2d.strokeStyle = e.flyState === "dashing" ? "#fde047" : "#38bdf8"; ctx2d.lineWidth = Math.max(2.5, 3.6 * sc);
          ctx2d.beginPath(); ctx2d.moveTo(ep2[0], ep2[1]); ctx2d.lineTo(dl2[0], dl2[1]); ctx2d.stroke(); ctx2d.restore();
        }
        var introSkip = Boolean(isBoss && (g.bossIntroPending || (g.bossBanter && g.bossBanter.idx === 0 && e.hp >= e.maxHp * 0.98)));
        if (!introSkip && ((e.telegraphT || 0) > 0 || (e.windupT || 0) > 0 || (e.bossBlinkWindup || 0) > 0)) {
          var tCol = (isBoss || e.kind === 1 || e.kind === 2) ? "#ef4444" : "#f59e0b", tRad = ((e.radius || 22) + 18) * sc;
          ctx2d.save(); ctx2d.strokeStyle = tCol; ctx2d.lineWidth = Math.max(2, 3 * sc);
          ctx2d.beginPath(); ctx2d.ellipse(eg2[0], eg2[1], tRad, tRad * 0.42, 0, 0, Math.PI * 2); ctx2d.stroke();
          ctx2d.fillStyle = "#fde047"; ctx2d.strokeStyle = "#450a0a"; ctx2d.lineWidth = 3;
          ctx2d.font = "900 " + Math.max(12, Math.round(15 * sc)) + "px ui-sans-serif, system-ui, sans-serif";
          ctx2d.textAlign = "center"; ctx2d.strokeText("!", top2[0], top2[1] - 12 * sc); ctx2d.fillText("!", top2[0], top2[1] - 12 * sc); ctx2d.restore();
        }
        if (e.kind === 3 && (e.windupT || 0) > 0) {
          var sn2 = rc.P3(e.x + (e.cdx || 0) * 560, e.y + (e.cdy || 0) * 560, 22);
          ctx2d.save(); ctx2d.strokeStyle = "#f43f5e"; ctx2d.lineWidth = 2.5;
          ctx2d.beginPath(); ctx2d.moveTo(ep2[0], ep2[1] - 14 * sc); ctx2d.lineTo(sn2[0], sn2[1]); ctx2d.stroke(); ctx2d.restore();
        } else if ((e.kind === 2 || (e.kind >= 7 && e.kind <= 9)) && (e.windupT || 0) > 0) {
          var ch2 = rc.P3(e.x + (e.cdx || 0) * (isBoss ? 380 : 280), e.y + (e.cdy || 0) * (isBoss ? 380 : 280), 8);
          ctx2d.save(); ctx2d.strokeStyle = isBoss ? "#ef4444" : "#f97316"; ctx2d.lineWidth = isBoss ? 4 : 3; ctx2d.setLineDash([8 * sc, 5 * sc]);
          ctx2d.beginPath(); ctx2d.moveTo(eg2[0], eg2[1]); ctx2d.lineTo(ch2[0], ch2[1]); ctx2d.stroke(); ctx2d.restore();
        }
        if (e.hasShield && (e.shieldBrokenT || 0) <= 0 && !introSkip) {
          var sAng = e.facingAng || 0;
          ctx2d.save(); ctx2d.strokeStyle = "rgba(251,191,36,0.82)"; ctx2d.lineWidth = Math.max(2.4, 3.4 * sc);
          ctx2d.beginPath(); ctx2d.arc(ep2[0], ep2[1] - 18 * sc, ((e.radius || 22) + 12) * sc, sAng - 0.65, sAng + 0.65); ctx2d.stroke(); ctx2d.restore();
        }
        var execReady = typeof e._execReady === "boolean" ? e._execReady : (A.engine && A.engine.isEnemyExecReady ? A.engine.isEnemyExecReady(e) : false);
        if (execReady) {
          ctx2d.save(); ctx2d.strokeStyle = "#ef4444"; ctx2d.lineWidth = Math.max(2, 3 * sc);
          ctx2d.beginPath(); ctx2d.ellipse(eg2[0], eg2[1], ((e.radius || 22) + 12) * sc, ((e.radius || 22) + 12) * 0.42 * sc, 0, 0, Math.PI * 2); ctx2d.stroke();
          ctx2d.font = "900 " + Math.max(10, Math.round(12 * sc)) + "px ui-sans-serif, system-ui, sans-serif";
          ctx2d.textAlign = "center"; ctx2d.strokeStyle = "#450a0a"; ctx2d.lineWidth = 3;
          ctx2d.strokeText("KILL!", top2[0], top2[1] - 18 * sc); ctx2d.fillStyle = "#fef2f2"; ctx2d.fillText("KILL!", top2[0], top2[1] - 18 * sc); ctx2d.restore();
        } else if (e.exposedT > 0) {
          ctx2d.save(); ctx2d.fillStyle = "#facc15"; ctx2d.strokeStyle = "#080c16"; ctx2d.lineWidth = 1.8;
          ctx2d.beginPath(); ctx2d.moveTo(top2[0], top2[1] - 24 * sc); ctx2d.lineTo(top2[0] + 8 * sc, top2[1] - 16 * sc); ctx2d.lineTo(top2[0], top2[1] - 8 * sc); ctx2d.lineTo(top2[0] - 8 * sc, top2[1] - 16 * sc); ctx2d.closePath(); ctx2d.fill(); ctx2d.stroke(); ctx2d.restore();
        }
        if (!isBoss) {
          var frac = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp || 1)));
          var lowExec = frac <= 0.30, showEx = execReady || lowExec;
          var bw = (e.hp < e.maxHp || showEx ? 48 : 38) * sc, bh = Math.max(5, 6.5 * sc);
          var bx = Math.max(8, Math.min(W - bw - 8, top2[0] - bw * 0.5)), by = Math.max(wy0 + 14, top2[1] - 6 * sc);
          ctx2d.save(); ctx2d.fillStyle = "rgba(4,7,15,0.92)"; ctx2d.fillRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);
          ctx2d.fillStyle = execReady ? "#ef4444" : (lowExec ? "#ef4444" : "#f43f5e"); ctx2d.fillRect(bx, by, bw * frac, bh);
          ctx2d.fillStyle = showEx ? "#fde047" : "rgba(255,255,255,0.90)"; ctx2d.fillRect(bx + bw * 0.30 - 1, by - 2, 2.2, bh + 4);
          ctx2d.strokeStyle = showEx ? "#fde047" : "rgba(255,255,255,0.52)"; ctx2d.lineWidth = showEx ? 1.8 : 1;
          ctx2d.strokeRect(bx - 1.5, by - 1.5, bw + 3, bh + 3); ctx2d.restore();
        }
      }

      // 7. Ground Loot, Boston Event, Co-op Overlays & Multi-Light 2D GI Post-Process Grade
      if (typeof A.drawOverworldItemOverlays === "function") A.drawOverworldItemOverlays(ctx2d, rc, g, curRm);
      if (curRm && curRm.isPrologue && curRm.bostonEvent && !curRm.bostonEvent.done) {
        var bev = curRm.bostonEvent, bp = rc.P3(bev.x, bev.y, 0), bm = rc.P3(bev.x, bev.y, 72 + 7 * Math.sin((g.time || 0) * 3.4));
        var evCol = bev.color || "#38bdf8", evPulse = 0.65 + 0.35 * Math.sin((g.time || 0) * 4.0), er = (24 + 5 * evPulse) * sc, dm = 13 * sc;
        ctx2d.save(); ctx2d.strokeStyle = evCol; ctx2d.lineWidth = Math.max(1.8, 2.6 * sc); ctx2d.globalAlpha = 0.55 + 0.35 * evPulse;
        ctx2d.beginPath(); ctx2d.ellipse(bp[0], bp[1], er, er * 0.42, 0, 0, Math.PI * 2); ctx2d.stroke();
        ctx2d.globalAlpha = 0.94; ctx2d.fillStyle = "rgba(10,16,28,0.88)"; ctx2d.beginPath();
        ctx2d.moveTo(bm[0], bm[1] - dm); ctx2d.lineTo(bm[0] + dm, bm[1]); ctx2d.lineTo(bm[0], bm[1] + dm); ctx2d.lineTo(bm[0] - dm, bm[1]); ctx2d.closePath(); ctx2d.fill(); ctx2d.stroke();
        ctx2d.fillStyle = "#f8fafc"; ctx2d.font = "800 " + Math.max(10, Math.round(12 * sc)) + "px ui-sans-serif, system-ui, sans-serif";
        ctx2d.textAlign = "center"; ctx2d.textBaseline = "middle"; ctx2d.fillText(bev.icon || "!", bm[0], bm[1] + 0.5); ctx2d.restore();
      }
      if (A.abP2pCoop && typeof A.abP2pCoop.drawRemoteOverlays === "function") A.abP2pCoop.drawRemoteOverlays(rc);
      if (!A.reducedEffects && (!curRm || curRm.archetype !== "marcy_house") && (g.floorNum === 0 || g.floorNum === 1 || g.floorNum === 2)) {
        var rT = g.time || 0;
        ctx2d.save();
        ctx2d.strokeStyle = g.floorNum === 0 ? "rgba(186,214,244,0.16)" : "rgba(148,196,232,0.19)";
        ctx2d.lineWidth = Math.max(1, 1.2 * sc);
        ctx2d.beginPath();
        for (var rni = 0; rni < 28; rni += 1) {
          var rx0 = ((rni * 197 + rT * (140 + (rni % 3) * 35)) % (W + 120)) - 60;
          var ry0 = wy0 + ((rni * 131 + rT * (480 + (rni % 4) * 55)) % Math.max(120, vh));
          ctx2d.moveTo(rx0, ry0); ctx2d.lineTo(rx0 - 6 * sc, ry0 + (16 + (rni % 3) * 5) * sc);
        }
        ctx2d.stroke();
        ctx2d.restore();
      }
      if (A.postProcess && A.postProcess.applyFrame && !A._postDisabled) {
        var bName = g.floorNum === 0 ? "boston-twilight" : ((curRm && curRm.type === C.ROOM_BOSS) ? "steward-boss" : ((curRm && curRm.biome) || "neutral"));
        A.postProcess.setBiome(bName);
        var giLights = [{ nx: Math.max(0.05, Math.min(0.95, rc.pex / Math.max(1, W))), ny: Math.max(0.05, Math.min(0.95, (rc.pey - wy0) / Math.max(1, vh))), radius: 0.24, intensity: 0.42, color: g.floorNum === 0 ? "#fde68a" : "#67e8f9" }];
        var wLights = comp3d ? (getSceneLightMap(comp3d, spApi) || {}).lights : null;
        if (Array.isArray(wLights) && wLights.length && s3d && typeof s3d.projectWorld === "function") {
          var scored = [];
          for (var li = 0; li < wLights.length; li += 1) {
            var wl = wLights[li]; if (!wl) continue;
            scored.push({ l: wl, d2: ((wl.x || 0) - rc.renderPx) * ((wl.x || 0) - rc.renderPx) + ((wl.y || 0) - rc.renderPy) * ((wl.y || 0) - rc.renderPy) });
          }
          scored.sort(function (a, b) { return a.d2 - b.d2; });
          for (var sj = 0; sj < scored.length && giLights.length < 3; sj += 1) {
            var sl = scored[sj].l, prj = s3d.projectWorld(sl.x, sl.y, sl.z || 64), nx = prj.sx / Math.max(1, W), ny = (prj.sy - wy0) / Math.max(1, vh);
            if (nx < -0.15 || nx > 1.15 || ny < -0.15 || ny > 1.15) continue;
            giLights.push({ nx: Math.max(0, Math.min(1, nx)), ny: Math.max(0, Math.min(1, ny)), radius: Math.max(0.12, Math.min(0.24, (sl.radius || sl.r || 320) / Math.max(W * 1.4, 1400))), intensity: Math.max(0.16, Math.min(0.42, (sl.intensity || 1) * 0.28)), color: sl.color || "#fbbf24" });
          }
        }
        A.postProcess.applyFrame(ctx2d, W, vh, { wy0: wy0, vh: vh, useWebGL: false, lights: giLights });
      }
    }

    var api = { collectDynamicStandees: collectDynamicStandees, drawCombatOverlays: drawCombatOverlays };
    A.b2eScene3dCombat = api;
    return api;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
