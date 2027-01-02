(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachWorldRendererBg = function attachWorldRendererBg(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  function drawShockwaves(A, rc) {
    const { g, WX, WY, sxScale, syScale } = rc, c = A.ctx;
    for (const wave of g.shocks) {
      const charge = wave.windup > 0;
      const radius = charge ? 28 + 120 * wave.windup : wave.r;
      c.save(); c.translate(WX(wave.x), WY(wave.y)); c.scale(sxScale, syScale);
      c.strokeStyle = wave.color; c.globalAlpha = charge ? 0.75 : 0.92;
      c.lineWidth = charge ? 5 : 8;
      if (charge) c.setLineDash([12, 8]);
      c.beginPath(); c.arc(0, 0, radius, 0, 2 * Math.PI); c.stroke();
      if (!A.reducedEffects && !charge) {
        c.globalAlpha = 0.16 * (1 - radius / wave.maxR); c.lineWidth = 22;
        c.beginPath(); c.arc(0, 0, radius - 12, 0, 2 * Math.PI); c.stroke();
        c.globalAlpha = 0.85; c.strokeStyle = "#fff"; c.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          const angle = radius * 0.013 + i * Math.PI / 2;
          c.beginPath(); c.arc(0, 0, radius, angle, angle + 0.64); c.stroke();
        }
      }
      c.restore();
    }
  }
  function getSafeBiome(A, floorNum) {
    if (A.content && typeof A.content.getBiomeForFloor === "function") return A.content.getBiomeForFloor(floorNum);
    const list = (A.content && A.content.BIOMES) || [];
    return list[Math.max(0, Math.min(list.length - 1, (floorNum || 1) - 1))] || list[0];
  }

  function drawLivingBg(L, g, wy0, sxScale, syScale) {
    const sc = L.sc, t = g.time, biome = getSafeBiome(A, g.floorNum);
    const cx = L.w * 0.5 - (g.camX - (ROOM_W - VIEW_W) * 0.5) * 0.14;
    const cy = wy0 + (L.h - wy0) * 0.5 - (g.camY - (ROOM_H - VIEW_H) * 0.5) * 0.14;
    const accentStamp = A.sprites.getGlowStamp(biome.accent);
    const moteStamp = A.sprites.getGlowStamp(biome.moteColor);
    A.ctx.save();
    A.ctx.globalCompositeOperation = "lighter";
    if (g.floorNum === 0 || g.floorNum === 1 || g.floorNum === 3) {
      if (accentStamp) {
        const pulse = 0.88 + 0.12 * Math.sin(t * 1.4);
        const r1 = 130 * sc * pulse, r2 = 125 * sc * pulse;
        A.ctx.globalAlpha = 0.14;
        A.ctx.drawImage(accentStamp, cx - 260 * sc - r1, cy - 70 * sc - r1, r1 * 2, r1 * 2);
        A.ctx.globalAlpha = 0.12;
        A.ctx.drawImage(accentStamp, cx + 250 * sc - r2, cy + 80 * sc - r2, r2 * 2, r2 * 2);
      }
    } else if (g.floorNum === 2 || g.floorNum === 4) {
      if (accentStamp) {
        A.ctx.globalAlpha = 0.12;
        const r = 120 * sc;
        for (let b = 0; b < 3; b += 1) {
          const by = wy0 + (120 + b * 190) * sc;
          const bx = ((t * (22 + b * 7) + b * 360) % (L.w + 420)) - 210;
          A.ctx.drawImage(accentStamp, bx - r, by - r, r * 2, r * 2);
        }
      }
    } else {
      const violetStamp = A.sprites.getGlowStamp("#8b5cf6");
      if (violetStamp) {
        A.ctx.globalAlpha = 0.14;
        const r = 140 * sc;
        A.ctx.drawImage(violetStamp, cx - r, cy - r, r * 2, r * 2);
      }
      if (A._abVisionRoomMode !== "vision-hd2d" && !A._b2eModularRoomActive) {
        A.ctx.globalCompositeOperation = "source-over";
        A.drawRingOn(A.ctx, cx, cy, (220 + Math.sin(t * 1.8) * 18) * sc, "#facc15", 0.14, 6 * sc);
        A.ctx.globalCompositeOperation = "lighter";
      }
    }
    if (moteStamp) {
      for (let i = 0; i < g.motes.length; i += 1) {
        const m = g.motes[i];
        const mr = m.r * 2.1 * sc;
        A.ctx.globalAlpha = m.alpha * (0.65 + 0.35 * Math.sin(t * 2.4 + m.phase));
        A.ctx.drawImage(moteStamp, (m.x - g.camX) * sxScale - mr, wy0 + (m.y - g.camY) * syScale - mr, mr * 2, mr * 2);
      }
    }
    A.ctx.restore();
  }


  function renderWorldBg(rc) {
    if (!A.ctx) return;
    A.ctx.setTransform(A.dpr, 0, 0, A.dpr, (A._abViewportOffsetX || 0) * A.dpr, 0);
    const g = A.engine.state;
    const L = A.computeLayout(A.viewW, A.viewH);
    const dirSnap = (A.engine.director && typeof A.engine.director.getSnapshot === "function") ? A.engine.director.getSnapshot() : { active: false, zoom: 1, letterbox: 0, camX: g.px, camY: g.py, titleCard: null };
    const dirZoom = dirSnap && typeof dirSnap.zoom === "number" ? dirSnap.zoom : 1;
    const ecoZoom = (A._abSandboxCast && A._abSandboxCast.length > 0) ? 0.625 : 1.0;
    const hudSc = L.sc, CAM_ZOOM = 1.60 * dirZoom * (A._abCamZoom || 1) * ecoZoom;
    let sc = hudSc;
    const W = L.w, H = L.h, px = L.padX, py = L.padY;
    if (g.phase !== "playing" && g.phase !== "pause" && g.phase !== "victory" && g.phase !== "gameover") {
      if (A.modalClearedPhase !== g.phase) {
        A.ctx.fillStyle = "#050912";
        A.ctx.fillRect(0, 0, W, H);
        A.modalClearedPhase = g.phase;
      }
      return;
    }
    A.modalClearedPhase = "";
    window.__BB_RENDER_COUNT__ = (window.__BB_RENDER_COUNT__ || 0) + 1;
    if (L.isPortraitPhone) {
      const pBg = A.ctx.createLinearGradient(0, 0, 0, H);
      pBg.addColorStop(0, "#0b1428");
      pBg.addColorStop(0.5, "#152238");
      pBg.addColorStop(1, "#1e1a28");
      A.ctx.fillStyle = pBg;
    } else {
      A.ctx.fillStyle = "#080c16";
    }
    A.ctx.fillRect(0, 0, W, H);

    const rm = A.engine.curRoom(), biome = getSafeBiome(A, g.floorNum);
    const vRec = (A._abVisionRoomMode === "vision-hd2d" && A.abVisionRoom && A.abVisionRoom.getActiveRoom) ? A.abVisionRoom.getActiveRoom() : null;
    const isVisionActive = Boolean(vRec && vRec.ready && vRec.bgImg && vRec.map);
    const isVisionNativeRoom = Boolean(isVisionActive && rm && rm.visionMap);
    const activeRoomW = isVisionNativeRoom ? (vRec.map.roomW || 1920) : ROOM_W;
    const activeRoomH = isVisionNativeRoom ? (vRec.map.roomH || 1080) : ROOM_H;
    // Option A Tactical FOV camera: Portrait frames combat arena between top HUD and dedicated bottom touch tray
    const wy0 = L.isPortraitPhone ? L.playY0 : 0;
    const vh = L.isPortraitPhone ? L.playH : Math.max(120, H);
    const zoomMult = dirZoom * (A._abCamZoom || 1) * ecoZoom;
    let worldScale;
    if (L.isPortraitPhone) {
      worldScale = (W / 760) * zoomMult;
    } else if (H < 520) {
      worldScale = Math.max(W / 1680, vh / 980) * zoomMult;
    } else {
      const coopZoomOut = (A.abP2pCoop && A.abP2pCoop.getPeerCount && A.abP2pCoop.getPeerCount() > 0) ? 0.90 : 1.0;
      worldScale = Math.max(W / 1680, vh / 945) * zoomMult * coopZoomOut;
    }
    const sxScale = worldScale, syScale = worldScale;
    const effViewW = W / worldScale, effViewH = vh / worldScale;
    // Interpolate hero & camera between fixed 60Hz sim ticks to eliminate judder when zoomed in
    let renderPx = g.px, renderPy = g.py, renderPz = g.pz;
    const roomKeyNow = g.floorNum + ":" + g.roomZ + ":" + g.roomX + ":" + g.roomY;
    if (A.prevHeroPos && A.prevHeroPos.roomKey === roomKeyNow && typeof A.renderLerpAlpha === "number") {
      const dxH = g.px - A.prevHeroPos.x;
      const dyH = g.py - A.prevHeroPos.y;
      const dzH = g.pz - A.prevHeroPos.z;
      if (Math.hypot(dxH, dyH) < 120 && Math.abs(dzH) < 120) {
        const la = A.renderLerpAlpha;
        renderPx = A.prevHeroPos.x + dxH * la;
        renderPy = A.prevHeroPos.y + dyH * la;
        renderPz = A.prevHeroPos.z + dzH * la;
      }
    }
    const focusX = ((dirSnap && dirSnap.active && typeof dirSnap.camX === "number") ? dirSnap.camX : renderPx) + (A._abCamPanX || 0);
    const focusY = ((dirSnap && dirSnap.active && typeof dirSnap.camY === "number") ? dirSnap.camY : renderPy) + (A._abCamPanY || 0);
    const rCamX = effViewW >= activeRoomW ? (activeRoomW - effViewW) * 0.5 : Math.max(0, Math.min(activeRoomW - effViewW, focusX - effViewW * 0.5));
    const rCamY = effViewH >= activeRoomH ? (activeRoomH - effViewH) * 0.5 : Math.max(0, Math.min(activeRoomH - effViewH, focusY - effViewH * 0.5));
    // Row 19: gentle aerial lift clamped so jumping/double-jumping never detaches the North facade
    const camLiftPx = Math.min(g.camZ || 0, 140) * 0.36 * syScale;
    A.lastWorldProj = { worldScale, rCamX, rCamY, wy0, vh, effViewW, effViewH, camLiftPx, isPortraitFramed: Boolean(L.isPortraitPhone) };
    const shx = g.shake > 0.3 ? (Math.random() * 2 - 1) * g.shake * hudSc : 0;
    const shy = g.shake > 0.3 ? (Math.random() * 2 - 1) * g.shake * hudSc : 0;
    sc = worldScale * 1.50;
    const WX = (vx) => (vx - rCamX) * sxScale + shx;
    const WY = (vy) => wy0 + (vy - rCamY) * syScale + camLiftPx + shy;
    const P3 = (vx, vy, vz) => {
      const sx = WX(vx), sy = WY(vy);
      const lift = vz * 0.72 * syScale;
      return [sx + (sx - W * 0.5) * (vz * 0.00125), sy - lift];
    };

    const drawBoxShadow = (rx, ry, rw, rh) => {
      const [b0x, b0y] = [WX(rx), WY(ry)];
      const [b1x, b1y] = [WX(rx + rw), WY(ry)];
      const [b2x, b2y] = [WX(rx + rw), WY(ry + rh)];
      const [b3x, b3y] = [WX(rx), WY(ry + rh)];
      A.ctx.fillStyle = "rgba(10,12,28,0.42)";
      A.ctx.beginPath(); A.ctx.moveTo(b0x + 8, b0y + 10); A.ctx.lineTo(b1x + 8, b1y + 10); A.ctx.lineTo(b2x + 8, b2y + 10); A.ctx.lineTo(b3x + 8, b3y + 10); A.ctx.closePath(); A.ctx.fill();
    };

    const getBoxScreenBounds = (rx, ry, rw, rh, z0, z1) => {
      const [b0x, b0y] = P3(rx, ry, z0);
      const [b1x, b1y] = P3(rx + rw, ry, z0);
      const [b2x, b2y] = P3(rx + rw, ry + rh, z0);
      const [b3x, b3y] = P3(rx, ry + rh, z0);
      const [t0x, t0y] = P3(rx, ry, z1);
      const [t1x, t1y] = P3(rx + rw, ry, z1);
      const [t2x, t2y] = P3(rx + rw, ry + rh, z1);
      const [t3x, t3y] = P3(rx, ry + rh, z1);
      return {
        sxMin: Math.min(b0x, b1x, b2x, b3x, t0x, t1x, t2x, t3x),
        sxMax: Math.max(b0x, b1x, b2x, b3x, t0x, t1x, t2x, t3x),
        syMin: Math.min(b0y, b1y, b2y, b3y, t0y, t1y, t2y, t3y),
        syMax: Math.max(b0y, b1y, b2y, b3y, t0y, t1y, t2y, t3y),
      };
    };

    const drawQuadTex = (p0x, p0y, p1x, p1y, p2x, p2y, p3x, p3y, texImg) => {
      if (!texImg) return;
      const minX = Math.min(p0x, p1x, p2x, p3x);
      const maxX = Math.max(p0x, p1x, p2x, p3x);
      const minY = Math.min(p0y, p1y, p2y, p3y);
      const maxY = Math.max(p0y, p1y, p2y, p3y);
      const dw = maxX - minX, dh = maxY - minY;
      if (dw < 1 || dh < 1) return;
      A.ctx.save();
      A.ctx.beginPath(); A.ctx.moveTo(p0x, p0y); A.ctx.lineTo(p1x, p1y); A.ctx.lineTo(p2x, p2y); A.ctx.lineTo(p3x, p3y); A.ctx.closePath();
      A.ctx.clip();
      A.ctx.drawImage(texImg, minX, minY, dw, dh);
      A.ctx.restore();
    };

    const drawFacetedBox3D = (rx, ry, rw, rh, zH, topCol, frontCol, sideCol, trimCol, skipShadow = false, zBase = 0, texPack = null) => {
      const [b0x, b0y] = zBase ? P3(rx, ry, zBase) : [WX(rx), WY(ry)];
      const [b1x, b1y] = zBase ? P3(rx + rw, ry, zBase) : [WX(rx + rw), WY(ry)];
      const [b2x, b2y] = zBase ? P3(rx + rw, ry + rh, zBase) : [WX(rx + rw), WY(ry + rh)];
      const [b3x, b3y] = zBase ? P3(rx, ry + rh, zBase) : [WX(rx), WY(ry + rh)];
      const [t0x, t0y] = P3(rx, ry, zH);
      const [t1x, t1y] = P3(rx + rw, ry, zH);
      const [t2x, t2y] = P3(rx + rw, ry + rh, zH);
      const [t3x, t3y] = P3(rx, ry + rh, zH);
      // Ground drop shadow (skipped when drawn in floor shadow pass)
      if (!skipShadow && !zBase) {
        A.ctx.fillStyle = "rgba(10,12,28,0.42)";
        A.ctx.beginPath(); A.ctx.moveTo(b0x + 8, b0y + 10); A.ctx.lineTo(b1x + 8, b1y + 10); A.ctx.lineTo(b2x + 8, b2y + 10); A.ctx.lineTo(b3x + 8, b3y + 10); A.ctx.closePath(); A.ctx.fill();
      }
      // Left or right perspective side face
      if (t3x > b3x + 1) {
        if (texPack && texPack.side) drawQuadTex(b0x, b0y, t0x, t0y, t3x, t3y, b3x, b3y, texPack.side);
        else { A.ctx.fillStyle = sideCol; A.ctx.beginPath(); A.ctx.moveTo(b0x, b0y); A.ctx.lineTo(t0x, t0y); A.ctx.lineTo(t3x, t3y); A.ctx.lineTo(b3x, b3y); A.ctx.closePath(); A.ctx.fill(); }
        A.ctx.strokeStyle = trimCol; A.ctx.lineWidth = 1.5;
        A.ctx.beginPath(); A.ctx.moveTo(b0x, b0y); A.ctx.lineTo(t0x, t0y); A.ctx.lineTo(t3x, t3y); A.ctx.lineTo(b3x, b3y); A.ctx.closePath(); A.ctx.stroke();
      } else if (t2x < b2x - 1) {
        if (texPack && texPack.side) drawQuadTex(b1x, b1y, t1x, t1y, t2x, t2y, b2x, b2y, texPack.side);
        else { A.ctx.fillStyle = sideCol; A.ctx.beginPath(); A.ctx.moveTo(b1x, b1y); A.ctx.lineTo(t1x, t1y); A.ctx.lineTo(t2x, t2y); A.ctx.lineTo(b2x, b2y); A.ctx.closePath(); A.ctx.fill(); }
        A.ctx.strokeStyle = trimCol; A.ctx.lineWidth = 1.5;
        A.ctx.beginPath(); A.ctx.moveTo(b1x, b1y); A.ctx.lineTo(t1x, t1y); A.ctx.lineTo(t2x, t2y); A.ctx.lineTo(b2x, b2y); A.ctx.closePath(); A.ctx.stroke();
      }
      // Front vertical riveted girder face
      if (texPack && texPack.front) {
        drawQuadTex(b3x, b3y, b2x, b2y, t2x, t2y, t3x, t3y, texPack.front);
      } else {
        A.ctx.fillStyle = frontCol;
        A.ctx.beginPath(); A.ctx.moveTo(b3x, b3y); A.ctx.lineTo(b2x, b2y); A.ctx.lineTo(t2x, t2y); A.ctx.lineTo(t3x, t3y); A.ctx.closePath(); A.ctx.fill();
        A.ctx.fillStyle = "rgba(255,255,255,0.08)";
        A.ctx.beginPath(); A.ctx.moveTo(b3x, b3y); A.ctx.lineTo(t2x, t2y); A.ctx.lineTo(t3x, t3y); A.ctx.closePath(); A.ctx.fill();
      }
      A.ctx.strokeStyle = trimCol; A.ctx.lineWidth = 2;
      A.ctx.beginPath(); A.ctx.moveTo(b3x, b3y); A.ctx.lineTo(b2x, b2y); A.ctx.lineTo(t2x, t2y); A.ctx.lineTo(t3x, t3y); A.ctx.closePath(); A.ctx.stroke();
      // Lit textured top deck with Paper Mario crisp outer rim
      if (texPack && texPack.top) {
        drawQuadTex(t0x, t0y, t1x, t1y, t2x, t2y, t3x, t3y, texPack.top);
      } else {
        A.ctx.fillStyle = topCol;
        A.ctx.beginPath(); A.ctx.moveTo(t0x, t0y); A.ctx.lineTo(t1x, t1y); A.ctx.lineTo(t2x, t2y); A.ctx.lineTo(t3x, t3y); A.ctx.closePath(); A.ctx.fill();
        A.ctx.fillStyle = "rgba(255,255,255,0.12)";
        A.ctx.beginPath(); A.ctx.moveTo(t0x, t0y); A.ctx.lineTo(t1x, t1y); A.ctx.lineTo(t3x, t3y); A.ctx.closePath(); A.ctx.fill();
      }
      A.ctx.strokeStyle = trimCol; A.ctx.lineWidth = 2.5;
      A.ctx.beginPath(); A.ctx.moveTo(t0x, t0y); A.ctx.lineTo(t1x, t1y); A.ctx.lineTo(t2x, t2y); A.ctx.lineTo(t3x, t3y); A.ctx.closePath(); A.ctx.stroke();
      return { cx: (t0x + t2x) * 0.5, cy: (t0y + t2y) * 0.5 };
    };

    const drawFacetedGem3D = (vx, vy, vz, rad, mainRgb, hiRgb, darkRgb, spin) => {
      const bob = Math.sin(g.time * 3.8 + spin) * 8;
      const [gx, gy] = P3(vx, vy, vz + bob);
      const r = rad * sc;
      const pts = [];
      for (let i = 0; i < 4; i += 1) {
        const a = spin + i * Math.PI * 0.5;
        pts.push([gx + Math.cos(a) * r, gy + Math.sin(a) * r * 0.36]);
      }
      const top = [gx, gy - r * 1.48];
      const bot = [gx, gy + r * 1.38];
      for (let i = 0; i < 4; i += 1) {
        const p1 = pts[i], p2 = pts[(i + 1) % 4];
        const facing = Math.sin(spin + (i + 0.5) * Math.PI * 0.5);
        if (facing >= -0.08) {
          A.ctx.fillStyle = facing > 0.45 ? hiRgb : mainRgb;
          A.ctx.beginPath(); A.ctx.moveTo(top[0], top[1]); A.ctx.lineTo(p1[0], p1[1]); A.ctx.lineTo(p2[0], p2[1]); A.ctx.closePath(); A.ctx.fill();
          A.ctx.strokeStyle = "rgba(255,255,255,0.55)"; A.ctx.lineWidth = 1.2; A.ctx.stroke();
          A.ctx.fillStyle = facing > 0.3 ? mainRgb : darkRgb;
          A.ctx.beginPath(); A.ctx.moveTo(bot[0], bot[1]); A.ctx.lineTo(p2[0], p2[1]); A.ctx.lineTo(p1[0], p1[1]); A.ctx.closePath(); A.ctx.fill();
          A.ctx.strokeStyle = "rgba(255,255,255,0.32)"; A.ctx.lineWidth = 1.0; A.ctx.stroke();
        }
      }
      return [gx, gy];
    };

    const rigAtlas = A.sprites.get("hero-rig-atlas");
    const cardAtlas = A.sprites.get("card-art-atlas");
    const depthItems = [];
    let orderSeq = 0;

    rc.ready = true;
    rc.CAM_ZOOM = CAM_ZOOM;
    rc.vh = vh;
    rc.g = g; rc.L = L; rc.W = W; rc.H = H; rc.wy0 = wy0; rc.rm = rm; rc.biome = biome;
    rc.dirSnap = dirSnap; rc.sc = sc; rc.hudSc = hudSc; rc.sxScale = sxScale; rc.syScale = syScale;
    rc.rCamX = rCamX; rc.rCamY = rCamY; rc.worldScale = worldScale; rc.camLiftPx = camLiftPx;
    rc.effViewW = effViewW; rc.effViewH = effViewH;
    rc.WX = WX; rc.WY = WY; rc.P3 = P3; rc.depthItems = depthItems; rc.orderSeq = orderSeq;
    rc.getBoxScreenBounds = getBoxScreenBounds; rc.drawBoxShadow = drawBoxShadow;
    rc.drawQuadTex = drawQuadTex; rc.drawFacetedBox3D = drawFacetedBox3D; rc.drawFacetedGem3D = drawFacetedGem3D;
    rc.bossRef = null; rc.pex = renderPx; rc.pey = renderPy;
    rc.renderPx = renderPx; rc.renderPy = renderPy; rc.renderPz = renderPz;
    rc.rigAtlas = rigAtlas; rc.cardAtlas = cardAtlas;
    const isModularActive = Boolean(A._b2eModularRoomActive && root.B2eModularRoom);
    const isScene3dActive = Boolean(A._b2eScene3dActive && root.B2eScene3d && root.B2eSceneSpec);
    rc.ROOM_W = activeRoomW; rc.ROOM_H = activeRoomH;
    rc.isVisionActive = isVisionActive || isModularActive || isScene3dActive;
    rc.isScene3dActive = isScene3dActive;
    rc.A = A;

    // World-space viewport clip
    A.ctx.save();
    A.ctx.beginPath(); A.ctx.rect(0, wy0, W, vh); A.ctx.clip();

    if (isScene3dActive && A.renderScene3dFrame) {
      if (A.renderScene3dFrame(A.ctx, rc, shx, shy)) return;
      rc.isScene3dActive = false;
      A._b2eScene3dActive = null;
    }

    const drawRoomCenterpiecesAndShadow = () => {
      const drawCenterpiece = (key, wx, wy, drawW, glowCol, labelTxt, labelYOff) => {
        const cx = WX(wx), cy = WY(wy);
        const img = A.sprites.get(key);
        if (glowCol) A.drawGlowOn(A.ctx, cx, cy - 16 * sc, 96 * sc, glowCol, 0.36);
        if (img) {
          const aspect = (img.naturalHeight || 1) / Math.max(1, img.naturalWidth || 1);
          const dw = drawW * sc, dh = dw * aspect;
          A.ctx.save();
          A.ctx.fillStyle = "rgba(8,10,16,0.44)";
          A.ctx.beginPath(); A.ctx.ellipse(cx, cy + 12 * sc, dw * 0.44, 12 * sc, 0, 0, Math.PI * 2); A.ctx.fill();
          A.ctx.drawImage(img, cx - dw * 0.5, cy - dh * 0.78, dw, dh);
          A.ctx.restore();
        }
        if (labelTxt) {
          A.ctx.fillStyle = glowCol || "#fde047";
          A.ctx.fillText(labelTxt, cx, cy - (labelYOff || 98) * sc);
        }
      };
      if (rm.type === ROOM_SHOP) {
        if (!A._b2eModularRoomActive) drawCenterpiece("prop-salvage-stall", activeRoomW * 0.5, activeRoomH * 0.5, 178, "#eab308", A.formatInteractText("[A] SALVAGE CART"), 118);
        else A.drawGlowOn(A.ctx, WX(activeRoomW * 0.5), WY(565), 110 * sc, "#eab308", 0.24);
      } else if (rm.type === ROOM_FORGE) {
        drawCenterpiece("prop-arthur-bench", activeRoomW * 0.5, activeRoomH * 0.5, 172, "#d97706", A.formatInteractText("[A] ARTHUR'S BENCH"), 112);
      } else if (rm.type === ROOM_SHRINE && !rm.rewardTaken && !rm.shrineActive) {
        drawCenterpiece("prop-shrine", activeRoomW * 0.5, activeRoomH * 0.5, 152, "#c084fc", "CHALLENGE SHRINE", 112);
      } else if (rm.type === ROOM_HEAL) {
        const hx = WX(activeRoomW * 0.5), hy = WY(A._b2eModularRoomActive ? 565 : activeRoomH * 0.5);
        const active = !rm.rewardTaken;
        if (active && (rm.healStandT || 0) > 0.01) {
          const pct = Math.min(1, rm.healStandT / 0.85);
          A.ctx.save();
          A.ctx.strokeStyle = "#fef08a"; A.ctx.lineWidth = Math.max(3, 5 * sc);
          A.ctx.beginPath(); A.ctx.arc(hx, hy, 64 * sc, -Math.PI * 0.5, -Math.PI * 0.5 + pct * Math.PI * 2); A.ctx.stroke();
          A.ctx.restore();
        }
        A.ctx.save();
        if (!active) A.ctx.globalAlpha = 0.62;
        if (!A._b2eModularRoomActive) {
          drawCenterpiece("prop-clinic-kiosk", activeRoomW * 0.5, activeRoomH * 0.5, 128, active ? "#34d399" : "#475569", A.formatInteractText(active ? (g.hp < g.maxHp ? "[A] CLINIC KIOSK" : "[A] +10 SHIELD") : "KIOSK OFFLINE"), 128);
        } else {
          A.drawGlowOn(A.ctx, hx, hy, 105 * sc, active ? "#34d399" : "#475569", active ? 0.24 : 0.12);
        }
        A.ctx.restore();
      }
      if (rm.bossDrop && rm.bossDrop.active && !rm.bossDrop.claimed) {
        const bd = rm.bossDrop, pw = FLOOR_POWERUPS[bd.powerupId] || FLOOR_POWERUPS[0];
        A.drawGlowOn(A.ctx, WX(bd.x), WY(bd.y), 92 * sc, pw.color, 0.48);
        A.drawRingOn(A.ctx, WX(bd.x), WY(bd.y), 52 * sc, "#fde047", 0.92, 5 * sc);
      }
      if (rm.portal && rm.portal.active) {
        const pt = rm.portal, cxp = WX(pt.x), cyp = WY(pt.y);
        const pulse = 0.9 + 0.1 * Math.sin(g.time * 5);
        A.drawGlowOn(A.ctx, cxp, cyp - 36 * sc, 118 * sc * pulse, "#a855f7", 0.45);
      }
      const heroGz = A.engine.groundZAt(rm, g.px, g.py, g.pz);
      const heroAirH = Math.max(0, g.pz - heroGz);
      const [shxP, shyP] = P3(g.px, g.py, heroGz);
      if (heroGz <= 0.5) {
        const altScale = Math.max(0.42, 1 - heroAirH / 220);
        A.ctx.fillStyle = `rgba(2,4,10,${(0.55 * altScale).toFixed(2)})`;
        A.ctx.beginPath(); A.ctx.ellipse(shxP, shyP + 26 * sc, 32 * sc * altScale, 9 * sc * altScale, 0, 0, Math.PI * 2); A.ctx.fill();
      }
    };

    if (isModularActive) {
      A.ctx.fillStyle = "#080c16";
      A.ctx.fillRect(0, wy0, W, vh);
      root.B2eModularRoom.drawModularBg(A.ctx, rc, A._b2eModularRoomActive);
      if (A.drawBlendedVisionDoorways) A.drawBlendedVisionDoorways(rc, { ready: true, map: rm.visionMap });
      drawLivingBg(L, g, wy0, sxScale, syScale);
      if (g.blinkAiming) { A.ctx.fillStyle = "rgba(8,24,44,0.42)"; A.ctx.fillRect(0, wy0, W, vh); }
      drawRoomCenterpiecesAndShadow();
      drawShockwaves(A, rc);
      return;
    }

    if (isVisionActive) {
      // Vision HD-2D / 2.75D: paint lit room FIRST at native 1920x1080 bounds (zero old-floor overhang!)
      A.ctx.fillStyle = "#080c16";
      A.ctx.fillRect(0, wy0, W, vh);
      A.abVisionRoom.drawVisionRoomBg(rc);
      drawLivingBg(L, g, wy0, sxScale, syScale);
      if (g.bloodPuddles && g.bloodPuddles.length > 0) {
        A.ctx.save();
        A.ctx.fillStyle = "#5c1b18";
        A.ctx.strokeStyle = "#b91c1c";
        A.ctx.lineWidth = Math.max(1, 1.2 * sc);
        for (let bi = 0; bi < g.bloodPuddles.length; bi += 1) {
          const bp = g.bloodPuddles[bi];
          A.ctx.globalAlpha = Math.max(0, Math.min(0.68, (bp.life / Math.max(0.1, bp.maxLife)) * 0.72));
          A.ctx.beginPath();
          A.ctx.ellipse(WX(bp.x), WY(bp.y), bp.rx * sc, bp.ry * sc, 0, 0, Math.PI * 2);
          A.ctx.fill();
          A.ctx.stroke();
        }
        A.ctx.restore();
      }
      if (g.blinkAiming) { A.ctx.fillStyle = "rgba(8,24,44,0.42)"; A.ctx.fillRect(0, wy0, W, vh); }
      if (isVisionNativeRoom && A.abVisionRoom.drawVisionDoorways) A.abVisionRoom.drawVisionDoorways(rc);
      else if (A.drawRoomDoors) A.drawRoomDoors(A.ctx, g, rm, biome, WX, WY, sxScale, syScale, sc, L);
      if (rm.type === ROOM_COMBAT && !rm.cleared && rm.objType === OBJ_KOTH) {
        const kx = WX(rm.kothX), ky = WY(rm.kothY), kr = rm.kothR * sxScale;
        const pIn = Math.hypot(g.px - rm.kothX, g.py - rm.kothY) <= rm.kothR;
        const kCol = pIn ? "#facc15" : "#38bdf8";
        A.ctx.save(); A.ctx.globalAlpha = pIn ? 0.18 : 0.10; A.ctx.fillStyle = kCol;
        A.ctx.beginPath(); A.ctx.arc(kx, ky, kr, 0, Math.PI * 2); A.ctx.fill(); A.ctx.restore();
        A.drawRingOn(A.ctx, kx, ky, kr, kCol, 0.92, 5 * sc);
      }
      drawRoomCenterpiecesAndShadow();
      drawShockwaves(A, rc);
      return;
    }

    if (A._b2eVisionPending && !(A.abTestCell && A.abTestCell.active)) {
      const lGrad = A.ctx.createRadialGradient(W * 0.5, wy0 + vh * 0.5, 40, W * 0.5, wy0 + vh * 0.5, Math.max(W, vh) * 0.65);
      lGrad.addColorStop(0, "#121a2d");
      lGrad.addColorStop(1, "#080c16");
      A.ctx.fillStyle = lGrad;
      A.ctx.fillRect(0, wy0, W, vh);
      A.ctx.fillStyle = "#bae6fd";
      A.ctx.font = "800 20px ui-sans-serif, system-ui, sans-serif";
      A.ctx.textAlign = "center";
      A.ctx.textBaseline = "middle";
      A.ctx.fillText("LOADING FLOOR " + String((g && g.floorNum) || 1) + "...", W * 0.5, wy0 + vh * 0.5);
      A.ctx.restore();
      rc.ready = false;
      return;
    }

    // Grounded Boston Architectural Backdrop (Standard mode)
    const skyKey = g.floorNum + ":" + wy0 + ":" + H;
    if (!A.cachedSkyGrad || A.cachedSkyKey !== skyKey) {
      const sg = A.ctx.createLinearGradient(0, wy0, 0, H);
      sg.addColorStop(0, "#141820");
      sg.addColorStop(0.45, biome.skyTop || "#1e2631");
      sg.addColorStop(1, "#161920");
      A.cachedSkyGrad = sg;
      A.cachedSkyKey = skyKey;
    }
    A.ctx.fillStyle = A.cachedSkyGrad;
    A.ctx.fillRect(0, wy0, W, vh);
    // Grounded Boston architectural foundation apron below South edge (NO floating sky-island!)
    const apronH = 56 * syScale;
    A.ctx.fillStyle = "#161920";
    A.ctx.fillRect(WX(0), WY(ROOM_H), ROOM_W * sxScale, apronH);
    A.ctx.fillStyle = "rgba(8,10,14,0.65)";
    A.ctx.fillRect(WX(0), WY(ROOM_H), ROOM_W * sxScale, 8 * syScale);

    // Painted Grounded Boston Biome Floor Tile + Per-Floor Architectural Compositor (Row 60 & 72)
    const floorPack = (biome && biome.pack) || (A.worldAtmo ? A.worldAtmo.packForFloor(g.floorNum) : "courtyard");
    const rawFloorImg = (biome && biome.floorKey && A.sprites.get(biome.floorKey)) || A.sprites.get("floor-" + floorPack) || A.sprites.getBiomeFloorTile("f" + g.floorNum, biome.floorTint);
    const biomeFloorImg = (A.worldFloorCraft && A.worldFloorCraft.getFloorCompositeTile)
      ? A.worldFloorCraft.getFloorCompositeTile(g.floorNum, biome, rawFloorImg)
      : rawFloorImg;
    A.ctx.save();
    A.ctx.beginPath(); A.ctx.rect(WX(0), WY(0), ROOM_W * sxScale, ROOM_H * syScale); A.ctx.clip();
    const TILE_SZ = 512;
    if (biomeFloorImg) {
      for (let ty = 0; ty < ROOM_H; ty += TILE_SZ) {
        for (let tx = 0; tx < ROOM_W; tx += TILE_SZ) {
          const dx = WX(tx), dy = WY(ty), dw = TILE_SZ * sxScale + 1, dh = TILE_SZ * syScale + 1;
          if (dx + dw < -4 || dx > W + 4 || dy + dh < wy0 - 4 || dy > H + 4) continue;
          A.ctx.drawImage(biomeFloorImg, dx, dy, dw, dh);
        }
      }
    } else { A.ctx.fillStyle = "#222730"; A.ctx.fillRect(WX(0), WY(0), ROOM_W * sxScale, ROOM_H * syScale); }
    A.ctx.restore();
    if (A.worldFloorCraft && A.worldFloorCraft.drawFloorStencil) {
      A.worldFloorCraft.drawFloorStencil(A.ctx, g, biome, WX, WY, sc);
    }

    // Subtle grounded architectural center seam (no loud neon circles!)
    A.ctx.strokeStyle = "rgba(212,175,115,0.08)"; A.ctx.lineWidth = 1;
    for (let gx = 512; gx < ROOM_W; gx += 512) { A.ctx.beginPath(); A.ctx.moveTo(WX(gx), WY(WALL_T)); A.ctx.lineTo(WX(gx), WY(ROOM_H - WALL_T)); A.ctx.stroke(); }

    drawLivingBg(L, g, wy0, sxScale, syScale);
    if (A._abSandboxBiome && A.abSandbox && A.abSandbox.drawBiomeBackdrop) {
      A.abSandbox.drawBiomeBackdrop({ ctx: A.ctx, g, WX, WY, W, H, wy0, sxScale, syScale, sc, ROOM_W, ROOM_H });
    }
    // Floor oil/hydraulic-drip decals beneath bleeding / executed machines (Ch. 15 & 21!)
    if (g.bloodPuddles && g.bloodPuddles.length > 0) {
      A.ctx.save();
      A.ctx.fillStyle = "#5c1b18";
      A.ctx.strokeStyle = "#b91c1c";
      A.ctx.lineWidth = Math.max(1, 1.2 * sc);
      for (let bi = 0; bi < g.bloodPuddles.length; bi += 1) {
        const bp = g.bloodPuddles[bi];
        A.ctx.globalAlpha = Math.max(0, Math.min(0.68, (bp.life / Math.max(0.1, bp.maxLife)) * 0.72));
        A.ctx.beginPath();
        A.ctx.ellipse(WX(bp.x), WY(bp.y), bp.rx * sc, bp.ry * sc, 0, 0, Math.PI * 2);
        A.ctx.fill();
        A.ctx.stroke();
      }
      A.ctx.restore();
    }
    if (g.blinkAiming) { A.ctx.fillStyle = "rgba(8,24,44,0.42)"; A.ctx.fillRect(0, wy0, W, vh); }

    // Grounded Boston North Architectural Facade (open windows reveal foggy harbor skyline rising F1 -> F10!)
    if (A.worldAtmo) {
      A.worldAtmo.drawNorthFacade(A.ctx, g, biome, WX, WY, sxScale, syScale, wy0, W);
    } else {
      A.ctx.fillStyle = "#262c36"; A.ctx.fillRect(WX(0), WY(0), ROOM_W * sxScale, (WALL_T + WALL_DEPTH) * syScale);
    }
    const pWallFill = (biome && biome.wallColor) || "#1c2028";
    const pWallStroke = (biome && biome.wallTrim) || "rgba(148,163,184,0.28)";
    for (const [wx, wy, ww, wh] of [[WX(0), WY(ROOM_H - WALL_T), ROOM_W * sxScale, WALL_T * syScale + 8], [WX(0), WY(0), WALL_T * sxScale, ROOM_H * syScale], [WX(ROOM_W - WALL_T), WY(0), WALL_T * sxScale + 8, ROOM_H * syScale]]) {
      A.ctx.fillStyle = pWallFill; A.ctx.fillRect(wx, wy, ww, wh);
      A.ctx.strokeStyle = pWallStroke; A.ctx.globalAlpha = 0.48; A.ctx.lineWidth = 2; A.ctx.strokeRect(wx, wy, ww, wh); A.ctx.globalAlpha = 1;
    }
    // Row 23: draw environmental storytelling props AFTER walls so they never clip behind wall art
    if (A.worldAtmo) A.worldAtmo.drawRoomVignettes(A.ctx, g, rm, WX, WY, sc);

    // Row 74A: Biome-matched architectural animated doorways (no raw green squares!)
    if (A.worldDoorways && A.worldDoorways.drawRoomDoors) {
      A.worldDoorways.drawRoomDoors(A.ctx, g, rm, biome, WX, WY, sxScale, syScale, sc, L);
    }

    // Grounded flooded shaft / deep architectural pit (ZERO sky-void label spam!)
    for (const gp of rm.gaps) {
      A.ctx.fillStyle = "#0b1118"; A.ctx.fillRect(WX(gp.x), WY(gp.y), gp.w * sxScale, gp.h * syScale);
      A.ctx.strokeStyle = "#4c5966"; A.ctx.lineWidth = 3; A.ctx.strokeRect(WX(gp.x), WY(gp.y), gp.w * sxScale, gp.h * syScale);
      A.ctx.fillStyle = "rgba(18,32,44,0.45)"; A.ctx.fillRect(WX(gp.x) + 4, WY(gp.y) + 4, Math.max(4, gp.w * sxScale - 8), Math.max(4, gp.h * syScale - 8));
      // Faint iron shaft stairs/railing hint inside deep gap
      A.ctx.strokeStyle = "rgba(120,140,156,0.22)"; A.ctx.lineWidth = 1.5;
      for (let gy = gp.y + 20; gy < gp.y + gp.h - 10; gy += 22) {
        A.ctx.beginPath(); A.ctx.moveTo(WX(gp.x + 8), WY(gy)); A.ctx.lineTo(WX(gp.x + gp.w - 8), WY(gy)); A.ctx.stroke();
      }
    }

    // Objective Mini-Game Ground Zone (KOTH flat circle) & Room Floor Rings
    if (rm.type === ROOM_COMBAT && !rm.cleared && rm.objType === OBJ_KOTH) {
      const kx = WX(rm.kothX), ky = WY(rm.kothY), kr = rm.kothR * sxScale;
      const pIn = Math.hypot(g.px - rm.kothX, g.py - rm.kothY) <= rm.kothR;
      const contested = g.enemies.some((e) => e.spawnT <= 0 && Math.hypot(e.x - rm.kothX, e.y - rm.kothY) <= rm.kothR);
      const kCol = contested ? "#f97316" : (pIn ? "#facc15" : "#38bdf8");
      const pulse = 0.92 + 0.08 * Math.sin(g.time * 5);
      A.ctx.save(); A.ctx.globalAlpha = pIn ? 0.18 : 0.10; A.ctx.fillStyle = kCol;
      A.ctx.beginPath(); A.ctx.arc(kx, ky, kr, 0, Math.PI * 2); A.ctx.fill(); A.ctx.restore();
      A.drawRingOn(A.ctx, kx, ky, kr * pulse, kCol, 0.92, 5 * sc);
      A.drawRingOn(A.ctx, kx, ky, kr * (0.2 + 0.8 * Math.min(1, rm.objProg / Math.max(1, rm.objMax))), "#facc15", 0.55, 3 * sc);
      A.ctx.fillStyle = kCol;
      A.ctx.fillText(contested ? "CONTESTED!" : (pIn ? `CAPTURING ${Math.round(rm.objProg)}%` : "HOLD HILL"), kx, ky - kr - 18 * sc);
    }
    drawRoomCenterpiecesAndShadow();
    drawShockwaves(A, rc);

    // === z=0 FLOOR SHADOW PASS (never overwrites platforms or pillars; skip generic boxes in Vision HD-2D!) ===
    const inVisionRoom = A._abVisionRoomMode === "vision-hd2d";
    if (!inVisionRoom) {
      for (const pl of rm.plats) {
        if (pl.floating) {
          const shrink = Math.max(0.55, 1 - pl.z / 520);
          const sw = pl.w * shrink, sh = pl.h * shrink;
          const sx0 = pl.x + (pl.w - sw) * 0.5, sy0 = pl.y + (pl.h - sh) * 0.5;
          A.ctx.fillStyle = "rgba(8,10,24," + (0.28 * shrink).toFixed(2) + ")";
          A.ctx.beginPath();
          A.ctx.moveTo(WX(sx0) + 8, WY(sy0) + 12);
          A.ctx.lineTo(WX(sx0 + sw) + 8, WY(sy0) + 12);
          A.ctx.lineTo(WX(sx0 + sw) + 8, WY(sy0 + sh) + 12);
          A.ctx.lineTo(WX(sx0) + 8, WY(sy0 + sh) + 12);
          A.ctx.closePath();
          A.ctx.fill();
        } else {
          drawBoxShadow(pl.x, pl.y, pl.w, pl.h);
        }
      }
      for (const pl of rm.pillars) drawBoxShadow(pl.x, pl.y, pl.w, pl.h);
    }
    if (rm.portal && rm.portal.active) {
      drawBoxShadow(rm.portal.x - 66, rm.portal.y - 26, 28, 52);
      drawBoxShadow(rm.portal.x + 38, rm.portal.y - 26, 28, 52);
    }
    if (A.decalBuffer && A.decalBuffer.renderRoomDecals) {
      const rKey = g.floorNum + ":" + (g.roomZ || 0) + ":" + g.roomX + ":" + g.roomY;
      A.decalBuffer.renderRoomDecals(A.ctx, rKey, (wx, wy) => [WX(wx), WY(wy)], sc, Date.now());
    }
  }
    A.drawLivingBg = drawLivingBg;
    A.renderWorldBg = renderWorldBg;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
