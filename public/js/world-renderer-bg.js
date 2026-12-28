(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachWorldRendererBg = function attachWorldRendererBg(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  function drawLivingBg(L, g, wy0, sxScale, syScale) {
    const sc = L.sc, t = g.time, biome = BIOMES[g.floorNum - 1];
    const cx = L.w * 0.5 - (g.camX - (ROOM_W - VIEW_W) * 0.5) * 0.14;
    const cy = wy0 + (L.h - wy0) * 0.5 - (g.camY - (ROOM_H - VIEW_H) * 0.5) * 0.14;
    const accentStamp = A.sprites.getGlowStamp(biome.accent);
    const moteStamp = A.sprites.getGlowStamp(biome.moteColor);
    A.ctx.save();
    A.ctx.globalCompositeOperation = "lighter";
    if (g.floorNum === 1 || g.floorNum === 3) {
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
      A.ctx.globalCompositeOperation = "source-over";
      A.drawRingOn(A.ctx, cx, cy, (220 + Math.sin(t * 1.8) * 18) * sc, "#facc15", 0.14, 6 * sc);
      A.ctx.globalCompositeOperation = "lighter";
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
    A.ctx.setTransform(A.dpr, 0, 0, A.dpr, 0, 0);
    const g = A.engine.state;
    const L = A.computeLayout(A.viewW, A.viewH);
    const dirSnap = (A.engine.director && typeof A.engine.director.getSnapshot === "function") ? A.engine.director.getSnapshot() : { active: false, zoom: 1, letterbox: 0, camX: g.px, camY: g.py, titleCard: null };
    const dirZoom = dirSnap && typeof dirSnap.zoom === "number" ? dirSnap.zoom : 1;
    const hudSc = L.sc, CAM_ZOOM = 1.60 * dirZoom;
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
    A.ctx.fillStyle = "#080c16"; A.ctx.fillRect(0, 0, W, H);

    const rm = A.engine.curRoom(), biome = BIOMES[g.floorNum - 1];
    const wy0 = py + L.hudH + Math.max(2, Math.round(4 * hudSc)), vh = Math.max(120, H - wy0);
    // Uniform 1:1 world scale — fills portrait iPhone, 4:3 Retroid, and 16:9 desktop with zero empty slab
    const worldScale = Math.max(W / ROOM_W, vh / ROOM_H, Math.min(W / VIEW_W, vh / VIEW_H)) * CAM_ZOOM;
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
    const focusX = (dirSnap && dirSnap.active && typeof dirSnap.camX === "number") ? dirSnap.camX : renderPx;
    const focusY = (dirSnap && dirSnap.active && typeof dirSnap.camY === "number") ? dirSnap.camY : renderPy;
    const rCamX = Math.max(0, Math.min(Math.max(0, ROOM_W - effViewW), focusX - effViewW * 0.5));
    const rCamY = Math.max(0, Math.min(Math.max(0, ROOM_H - effViewH), focusY - effViewH * 0.5));
    const camLiftPx = (g.camZ || 0) * 0.72 * syScale;
    A.lastWorldProj = { worldScale, rCamX, rCamY, wy0, camLiftPx };
    const shx = g.shake > 0.3 ? (Math.random() * 2 - 1) * g.shake * hudSc : 0;
    const shy = g.shake > 0.3 ? (Math.random() * 2 - 1) * g.shake * hudSc : 0;
    sc = hudSc * CAM_ZOOM;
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

    // World-space viewport clip + Atmospheric Boston Fog Skybox & Distant Silhouette!
    A.ctx.save();
    A.ctx.beginPath(); A.ctx.rect(0, wy0, W, vh); A.ctx.clip();
    const skyKey = g.floorNum + ":" + wy0 + ":" + H;
    if (!A.cachedSkyGrad || A.cachedSkyKey !== skyKey) {
      const sg = A.ctx.createLinearGradient(0, wy0, 0, H);
      sg.addColorStop(0, biome.skyTop || "#312e81");
      sg.addColorStop(0.55, biome.skyMid || "#6d28d9");
      sg.addColorStop(1, biome.skyBot || "#f59e0b");
      A.cachedSkyGrad = sg;
      A.cachedSkyKey = skyKey;
    }
    A.ctx.fillStyle = A.cachedSkyGrad;
    A.ctx.fillRect(0, wy0, W, vh);
    // Distant drifting low-poly sunlit sky peaks (0.22x parallax)
    const paraX = (g.camX - (ROOM_W - VIEW_W) * 0.5) * 0.22;
    for (let i = 0; i < 6; i += 1) {
      const mx = ((i * 340 + 120 - paraX + W * 2) % (W + 320)) - 160;
      const my = wy0 + vh * 0.30 + (i % 2) * 34 * sc + camLiftPx * 0.18;
      const mw = (110 + (i % 3) * 36) * sc, mh = (95 + (i % 2) * 52) * sc;
      A.ctx.fillStyle = "rgba(255,255,255,0.16)";
      A.ctx.beginPath(); A.ctx.moveTo(mx, my - mh); A.ctx.lineTo(mx - mw, my + mh * 0.4); A.ctx.lineTo(mx, my + mh * 0.4); A.ctx.closePath(); A.ctx.fill();
      A.ctx.fillStyle = "rgba(18,12,48,0.22)";
      A.ctx.beginPath(); A.ctx.moveTo(mx, my - mh); A.ctx.lineTo(mx + mw, my + mh * 0.4); A.ctx.lineTo(mx, my + mh * 0.4); A.ctx.closePath(); A.ctx.fill();
    }
    // Paper Mario layered drifting sky clouds (0.16x horizontal, 0.30x vertical parallax — seamless fill, no inner strokes)
    const cloudParaX = (g.camX - (ROOM_W - VIEW_W) * 0.5) * 0.16 + g.time * 8;
    A.ctx.save();
    for (let ci = 0; ci < 5; ci += 1) {
      const cxC = ((ci * 390 + 90 - cloudParaX + W * 4) % (W + 360)) - 180;
      const cyC = wy0 + (36 + (ci % 3) * 42) * sc + camLiftPx * 0.30;
      const cw = (78 + (ci % 2) * 26) * sc;
      const ch = (22 + (ci % 2) * 6) * sc;
      // Outer soft rim shadow
      A.ctx.fillStyle = "rgba(253,224,71,0.22)";
      A.ctx.beginPath();
      A.ctx.ellipse(cxC, cyC + 2 * sc, cw * 0.64, ch * 0.88, 0, 0, Math.PI * 2);
      A.ctx.fill();
      A.ctx.beginPath();
      A.ctx.ellipse(cxC - cw * 0.36, cyC + ch * 0.22, cw * 0.40, ch * 0.64, 0, 0, Math.PI * 2);
      A.ctx.fill();
      A.ctx.beginPath();
      A.ctx.ellipse(cxC + cw * 0.38, cyC + ch * 0.20, cw * 0.38, ch * 0.60, 0, 0, Math.PI * 2);
      A.ctx.fill();
      // Main seamless sunlit cloud puffs
      A.ctx.fillStyle = "rgba(255,251,235,0.34)";
      A.ctx.beginPath();
      A.ctx.ellipse(cxC, cyC, cw * 0.60, ch * 0.82, 0, 0, Math.PI * 2);
      A.ctx.fill();
      A.ctx.beginPath();
      A.ctx.ellipse(cxC - cw * 0.35, cyC + ch * 0.14, cw * 0.36, ch * 0.58, 0, 0, Math.PI * 2);
      A.ctx.fill();
      A.ctx.beginPath();
      A.ctx.ellipse(cxC + cw * 0.37, cyC + ch * 0.12, cw * 0.34, ch * 0.54, 0, 0, Math.PI * 2);
      A.ctx.fill();
    }
    A.ctx.restore();
    // Floating Sky-Island Beveled Cliff Drop below arena floor
    const cliffH = 74 * syScale;
    A.ctx.fillStyle = "#334155";
    A.ctx.fillRect(WX(0), WY(ROOM_H), ROOM_W * sxScale, cliffH);
    A.ctx.fillStyle = "rgba(15,23,42,0.55)";
    A.ctx.beginPath(); A.ctx.moveTo(WX(0), WY(ROOM_H) + cliffH); A.ctx.lineTo(WX(ROOM_W), WY(ROOM_H)); A.ctx.lineTo(WX(ROOM_W), WY(ROOM_H) + cliffH); A.ctx.closePath(); A.ctx.fill();

    // Sunlit Pre-Baked Biome Floor Tile (zero per-frame soft-light readback!)
    A.ctx.save();
    A.ctx.beginPath(); A.ctx.rect(WX(0), WY(0), ROOM_W * sxScale, ROOM_H * syScale); A.ctx.clip();
    const bakedFloor = A.sprites.getBiomeFloorTile("f" + g.floorNum, biome.floorTint);
    const TILE_SZ = 512;
    if (bakedFloor) {
      for (let ty = 0; ty < ROOM_H; ty += TILE_SZ) {
        for (let tx = 0; tx < ROOM_W; tx += TILE_SZ) {
          const dx = WX(tx), dy = WY(ty), dw = TILE_SZ * sxScale + 1, dh = TILE_SZ * syScale + 1;
          if (dx + dw < -4 || dx > W + 4 || dy + dh < wy0 - 4 || dy > H + 4) continue;
          A.ctx.drawImage(bakedFloor, dx, dy, dw, dh);
        }
      }
    } else { A.ctx.fillStyle = "#1e293b"; A.ctx.fillRect(WX(0), WY(0), ROOM_W * sxScale, ROOM_H * syScale); }
    A.ctx.restore();

    // World-anchored floor architectural grid & center medallion for unmistakable scrolling depth
    A.ctx.strokeStyle = "rgba(148,163,184,0.16)"; A.ctx.lineWidth = 1;
    for (let gx = 256; gx < ROOM_W; gx += 256) { A.ctx.beginPath(); A.ctx.moveTo(WX(gx), WY(WALL_T)); A.ctx.lineTo(WX(gx), WY(ROOM_H - WALL_T)); A.ctx.stroke(); }
    for (let gy = 256; gy < ROOM_H; gy += 256) { A.ctx.beginPath(); A.ctx.moveTo(WX(WALL_T), WY(gy)); A.ctx.lineTo(WX(ROOM_W - WALL_T), WY(gy)); A.ctx.stroke(); }
    A.drawRingOn(A.ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 118 * sxScale, biome.accent, 0.24, 3 * sc);
    A.drawRingOn(A.ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 160 * sxScale, biome.accent, 0.14, 2 * sc);

    drawLivingBg(L, g, wy0, sxScale, syScale);
    // Floor blood-drip decals beneath bleeding / executed enemies (single save/restore pass)
    if (g.bloodPuddles && g.bloodPuddles.length > 0) {
      A.ctx.save();
      A.ctx.fillStyle = "#7f1d1d";
      A.ctx.strokeStyle = "#dc2626";
      A.ctx.lineWidth = Math.max(1, 1.4 * sc);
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
    if (g.blinkAiming) { A.ctx.fillStyle = "rgba(8,24,44,0.45)"; A.ctx.fillRect(0, wy0, W, vh); }

    // 3D Extruded North Wall
    A.ctx.fillStyle = "#1c2434"; A.ctx.fillRect(WX(0), WY(0), ROOM_W * sxScale, WALL_T * syScale);
    A.ctx.fillStyle = "#101622"; A.ctx.fillRect(WX(0), WY(WALL_T), ROOM_W * sxScale, WALL_DEPTH * syScale);
    A.ctx.strokeStyle = biome.accent; A.ctx.lineWidth = 2; A.ctx.strokeRect(WX(0), WY(WALL_T), ROOM_W * sxScale, WALL_DEPTH * syScale);
    for (const [wx, wy, ww, wh] of [[WX(0), WY(ROOM_H - WALL_T), ROOM_W * sxScale, WALL_T * syScale + 8], [WX(0), WY(0), WALL_T * sxScale, ROOM_H * syScale], [WX(ROOM_W - WALL_T), WY(0), WALL_T * sxScale + 8, ROOM_H * syScale]]) {
      A.ctx.fillStyle = "#141a26"; A.ctx.fillRect(wx, wy, ww, wh);
      A.ctx.strokeStyle = biome.accent; A.ctx.lineWidth = 2; A.ctx.strokeRect(wx, wy, ww, wh);
    }

    // Doors
    A.ctx.textAlign = "center"; A.ctx.textBaseline = "middle";
    A.ctx.font = `700 ${L.fXs}px ui-sans-serif, system-ui, sans-serif`;
    for (let d = 0; d < 4; d += 1) {
      if (!(rm.doors & (1 << d))) continue;
      let dx = 0, dy = 0, dw = 0, dh = 0, lx = 0, ly = 0;
      if (d === 0) { dx = WX(ROOM_W * 0.5 - DOOR_W * 0.5); dy = WY(0); dw = DOOR_W * sxScale; dh = (WALL_T + WALL_DEPTH * 0.5) * syScale; lx = WX(ROOM_W * 0.5); ly = WY(WALL_T + WALL_DEPTH + 14); }
      else if (d === 2) { dx = WX(ROOM_W * 0.5 - DOOR_W * 0.5); dy = WY(ROOM_H - WALL_T); dw = DOOR_W * sxScale; dh = WALL_T * syScale; lx = WX(ROOM_W * 0.5); ly = WY(ROOM_H - WALL_T - 26); }
      else if (d === 1) { dx = WX(ROOM_W - WALL_T); dy = WY(ROOM_H * 0.5 - DOOR_W * 0.5); dw = WALL_T * sxScale; dh = DOOR_W * syScale; lx = WX(ROOM_W - WALL_T - 44); ly = WY(ROOM_H * 0.5); }
      else { dx = WX(0); dy = WY(ROOM_H * 0.5 - DOOR_W * 0.5); dw = WALL_T * sxScale; dh = DOOR_W * syScale; lx = WX(WALL_T + 44); ly = WY(ROOM_H * 0.5); }
      const nrm = g.rooms[g.roomY + A.content.DY[d]] && g.rooms[g.roomY + A.content.DY[d]][g.roomX + A.content.DX[d]];
      const bossSealed = Boolean(nrm && nrm.type === ROOM_BOSS && (g.floorSealsBroken || 0) < (g.floorSealsRequired || 0));
      const isSealDoor = Boolean(nrm && nrm.hasSeal && !nrm.sealBroken);
      const isEliteDoor = Boolean(nrm && nrm.isEliteRoom && !nrm.cleared);
      const dc = !rm.cleared ? "#dc2626" : (bossSealed ? "#f59e0b" : (isSealDoor ? "#22d3ee" : (isEliteDoor ? "#facc15" : (nrm && nrm.type === ROOM_BOSS ? "#ef4444" : (nrm && nrm.type === ROOM_TREASURE ? "#facc15" : (nrm && nrm.type === ROOM_SHOP ? "#38bdf8" : (nrm && nrm.type === ROOM_FORGE ? "#f97316" : (nrm && nrm.type === ROOM_SHRINE ? "#c084fc" : (nrm && nrm.type === ROOM_HEAL ? "#34d399" : "#10b981")))))))));
      A.ctx.fillStyle = dc; A.ctx.globalAlpha = rm.cleared ? 0.52 : 0.38; A.ctx.fillRect(dx, dy, dw, dh);
      A.ctx.globalAlpha = 1; A.ctx.strokeStyle = dc; A.ctx.lineWidth = 2.5; A.ctx.strokeRect(dx, dy, dw, dh);
      if (rm.cleared && nrm) {
        A.ctx.fillStyle = dc;
        const dLbl = bossSealed ? (`SEALED ${g.floorSealsBroken}/${g.floorSealsRequired}`) : (isSealDoor ? "♦ SEAL" : (isEliteDoor ? "★ ELITE" : (nrm.type === ROOM_BOSS ? "BOSS" : (nrm.type === ROOM_TREASURE ? "RELIC" : (nrm.type === ROOM_SHOP ? "SHOP" : (nrm.type === ROOM_FORGE ? "FORGE" : (nrm.type === ROOM_SHRINE ? "SHRINE" : (nrm.type === ROOM_HEAL ? "✚ HEAL" : "NEXT"))))))));
        A.ctx.fillText(dLbl, lx, ly);
      }
    }

    // Gaps (always flat on z=0 floor; pads moved into depth-sorted pass for multi-height support)
    for (const gp of rm.gaps) {
      A.ctx.fillStyle = "#04060e"; A.ctx.fillRect(WX(gp.x), WY(gp.y), gp.w * sxScale, gp.h * syScale);
      A.ctx.strokeStyle = "#38bdf8"; A.ctx.lineWidth = 2; A.ctx.strokeRect(WX(gp.x), WY(gp.y), gp.w * sxScale, gp.h * syScale);
      A.ctx.fillStyle = "#38bdf8"; A.ctx.fillText(A.engine.hasMechanic("glide") ? "GLIDE" : "JUMP", WX(gp.x + gp.w * 0.5), WY(gp.y + gp.h * 0.5));
    }

    // Objective Mini-Game Ground Zone (KOTH flat circle) & Room Floor Rings
    const rigAtlas = A.sprites.get("hero-rig-atlas");
    const cardAtlas = A.sprites.get("card-art-atlas");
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
    if (rm.type === ROOM_TREASURE && !rm.rewardTaken) {
      A.drawGlowOn(A.ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 86 * sc, "#facc15", 0.42);
      A.drawRingOn(A.ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 50 * sc, "#fde047", 0.88, 5 * sc);
    }
    if (rm.type === ROOM_SHOP) { A.drawGlowOn(A.ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 82 * sc, "#38bdf8", 0.52); A.drawRingOn(A.ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 48 * sc, "#38bdf8", 0.85, 5 * sc); A.ctx.fillStyle = "#38bdf8"; A.ctx.fillText(A.formatInteractText("[A] MERCHANT"), WX(ROOM_W * 0.5), WY(ROOM_H * 0.5 - 68)); }
    else if (rm.type === ROOM_FORGE) { A.drawGlowOn(A.ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 84 * sc, "#f97316", 0.58); A.drawRingOn(A.ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 50 * sc, "#f97316", 0.86, 5 * sc); A.ctx.fillStyle = "#f97316"; A.ctx.fillText(A.formatInteractText("[A] FORGE ANVIL"), WX(ROOM_W * 0.5), WY(ROOM_H * 0.5 - 68)); }
    else if (rm.type === ROOM_SHRINE && !rm.rewardTaken && !rm.shrineActive) { A.drawGlowOn(A.ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 86 * sc, "#c084fc", 0.58); A.drawRingOn(A.ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 52 * sc, "#c084fc", 0.86, 5 * sc); A.ctx.fillStyle = "#c084fc"; A.ctx.fillText("CHALLENGE SHRINE", WX(ROOM_W * 0.5), WY(ROOM_H * 0.5 - 68)); }
    else if (rm.type === ROOM_HEAL) {
      const hx = WX(ROOM_W * 0.5), hy = WY(ROOM_H * 0.5);
      const active = !rm.rewardTaken;
      const pulse = active ? (0.94 + 0.08 * Math.sin(g.time * 4.2)) : 1;
      // Floor sanctuary dais & emerald aura halo
      if (active) {
        A.drawGlowOn(A.ctx, hx, hy, 118 * sc * pulse, "#10b981", 0.44);
        A.drawRingOn(A.ctx, hx, hy, 82 * sc * pulse, "#34d399", 0.72, 4 * sc);
        if ((rm.healStandT || 0) > 0.01) {
          const pct = Math.min(1, rm.healStandT / 0.85);
          A.ctx.save();
          A.ctx.strokeStyle = "#fef08a";
          A.ctx.lineWidth = Math.max(3, 5 * sc);
          A.ctx.beginPath();
          A.ctx.arc(hx, hy, 64 * sc, -Math.PI * 0.5, -Math.PI * 0.5 + pct * Math.PI * 2);
          A.ctx.stroke();
          A.ctx.restore();
        }
      }
      A.ctx.save();
      A.ctx.fillStyle = active ? "#064e3b" : "#1e293b";
      A.ctx.strokeStyle = active ? "#34d399" : "#475569";
      A.ctx.lineWidth = Math.max(1.5, 2.5 * sc);
      A.ctx.beginPath(); A.ctx.ellipse(hx, hy + 8 * sc, 48 * sc, 20 * sc, 0, 0, Math.PI * 2); A.ctx.fill(); A.ctx.stroke();
      // 2.5D Restoration Pillar column
      const pw = 28 * sc, ph = 68 * sc;
      A.ctx.fillStyle = active ? "#0f766e" : "#334155";
      A.ctx.fillRect(hx - pw * 0.5, hy - ph, pw, ph + 8 * sc);
      A.ctx.strokeRect(hx - pw * 0.5, hy - ph, pw, ph + 8 * sc);
      // Glowing inner crystal strip
      A.ctx.fillStyle = active ? "#6ee7b7" : "#475569";
      A.ctx.fillRect(hx - pw * 0.2, hy - ph + 8 * sc, pw * 0.4, ph - 10 * sc);
      // Pillar cap
      A.ctx.fillStyle = active ? "#d1fae5" : "#64748b";
      A.ctx.beginPath(); A.ctx.ellipse(hx, hy - ph, 20 * sc, 8 * sc, 0, 0, Math.PI * 2); A.ctx.fill(); A.ctx.stroke();
      // Floating emerald cross emblem when active
      if (active) {
        const fy = hy - ph - 26 * sc + Math.sin(g.time * 3.6) * 5 * sc;
        A.ctx.fillStyle = "#6ee7b7";
        A.ctx.fillRect(hx - 4 * sc, fy - 12 * sc, 8 * sc, 24 * sc);
        A.ctx.fillRect(hx - 12 * sc, fy - 4 * sc, 24 * sc, 8 * sc);
        A.ctx.fillStyle = "#a7f3d0";
        A.ctx.fillText(A.formatInteractText(g.hp < g.maxHp ? "[A] HEAL ALTAR" : "[A] +10 SHIELD"), hx, hy - ph - 52 * sc);
      } else {
        A.ctx.fillStyle = "#64748b";
        A.ctx.fillText("ALTAR DEPLETED", hx, hy - ph - 24 * sc);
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
    for (const sw of g.shocks) { A.drawRingOn(A.ctx, WX(sw.x), WY(sw.y), sw.r * sxScale, sw.color, 0.9, 14 * sc); A.drawRingOn(A.ctx, WX(sw.x), WY(sw.y), (sw.r - 4) * sxScale, "#fff", 0.72, 4 * sc); }

    // === z=0 FLOOR SHADOW PASS (never overwrites platforms or pillars!) ===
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
    if (rm.portal && rm.portal.active) {
      drawBoxShadow(rm.portal.x - 66, rm.portal.y - 26, 28, 52);
      drawBoxShadow(rm.portal.x + 38, rm.portal.y - 26, 28, 52);
    }
    const heroGz = A.engine.groundZAt(rm, g.px, g.py, g.pz);
    const heroAirH = Math.max(0, g.pz - heroGz);
    const [pex, pey] = P3(g.px, g.py, g.pz);
    const [shxP, shyP] = P3(g.px, g.py, heroGz);
    if (heroGz <= 0.5) {
      const altScale = Math.max(0.42, 1 - heroAirH / 220);
      A.ctx.fillStyle = `rgba(2,4,10,${(0.55 * altScale).toFixed(2)})`;
      A.ctx.beginPath(); A.ctx.ellipse(shxP, shyP + 26 * sc, 32 * sc * altScale, 9 * sc * altScale, 0, 0, Math.PI * 2); A.ctx.fill();
    }

    // === 2.5D TOPOLOGICAL DEPTH-SORTED WORLD PASS ===
    const depthItems = [];
    let orderSeq = 0;

    rc.ready = true;
    rc.CAM_ZOOM = CAM_ZOOM;
    rc.vh = vh;
    rc.g = g; rc.L = L; rc.W = W; rc.H = H; rc.wy0 = wy0; rc.rm = rm; rc.biome = biome;
    rc.dirSnap = dirSnap; rc.sc = sc; rc.hudSc = hudSc; rc.sxScale = sxScale; rc.syScale = syScale;
    rc.rCamX = rCamX; rc.rCamY = rCamY; rc.worldScale = worldScale; rc.camLiftPx = camLiftPx;
    rc.WX = WX; rc.WY = WY; rc.P3 = P3; rc.depthItems = depthItems; rc.orderSeq = orderSeq;
    rc.getBoxScreenBounds = getBoxScreenBounds; rc.drawBoxShadow = drawBoxShadow;
    rc.drawQuadTex = drawQuadTex; rc.drawFacetedBox3D = drawFacetedBox3D; rc.drawFacetedGem3D = drawFacetedGem3D;
    rc.bossRef = null; rc.pex = renderPx; rc.pey = renderPy;
    rc.renderPx = renderPx; rc.renderPy = renderPy; rc.renderPz = renderPz;
  }
    A.drawLivingBg = drawLivingBg;
    A.renderWorldBg = renderWorldBg;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
