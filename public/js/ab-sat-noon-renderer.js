(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachAbSatNoonRenderer = function attachAbSatNoonRenderer(A) {
    const content = A.content || {};
    const ROOM_W = content.ROOM_W || 1920;
    const ROOM_H = content.ROOM_H || 1080;
    const VIEW_W = content.VIEW_W || 1280;
    const VIEW_H = content.VIEW_H || 720;
    const WALL_T = content.WALL_T || 64;
    const WALL_DEPTH = content.WALL_DEPTH || 48;
    const DOOR_W = content.DOOR_W || 180;
    const HEROES = content.HEROES || [{ name: "Marcy", spriteKey: "hero-glass-phantom", color: "#38bdf8" }];
    const SIDEARMS = content.SIDEARMS || {};
    const RIG_PIVOTS = content.RIG_PIVOTS || { charm: [0.5, 0.5] };
    const RARITY_COLORS = content.RARITY_COLORS || ["#cbd5e1", "#38bdf8", "#a855f7", "#facc15"];
    const SLOT_ARMOR = content.SLOT_ARMOR != null ? content.SLOT_ARMOR : 1;
    const SLOT_CHARM = content.SLOT_CHARM != null ? content.SLOT_CHARM : 3;
    const ENEMY_SPRITES = content.ENEMY_SPRITES || {};
    const ROOM_BOSS = content.ROOM_BOSS;
    const ROOM_TREASURE = content.ROOM_TREASURE;
    const ROOM_SHOP = content.ROOM_SHOP;
    const ROOM_FORGE = content.ROOM_FORGE;
    const ROOM_SHRINE = content.ROOM_SHRINE;
    const ROOM_HEAL = content.ROOM_HEAL;

    // Exact paths kept literal so scripts/sync-blink-manifest.js tracks usedBy[]
    const HERO_STRIP_URLS = {
      "hero-glass-phantom": "./assets/legacy-sat-noon/hero-glass-phantom-anim.png",
      "hero-bonk-knight": "./assets/legacy-sat-noon/hero-bonk-knight-anim.png",
      "hero-auto-striker": "./assets/legacy-sat-noon/hero-auto-striker-anim.png",
      "hero-data-breaker": "./assets/legacy-sat-noon/hero-data-breaker-anim.png",
    };

    const SAT_NOON_BIOMES = [
      { floor: 1, floorTint: "rgb(112,116,122)", accent: "#f97316", skyTop: "#1e293b", skyMid: "#334155", skyBot: "#94a3b8" },
      { floor: 2, floorTint: "rgb(96,120,136)",  accent: "#38bdf8", skyTop: "#0f172a", skyMid: "#334155", skyBot: "#64748b" },
      { floor: 3, floorTint: "rgb(122,94,86)",   accent: "#fb7185", skyTop: "#1f1d24", skyMid: "#7c2d12", skyBot: "#b45309" },
      { floor: 4, floorTint: "rgb(88,120,134)",  accent: "#67e8f9", skyTop: "#0f172a", skyMid: "#1e3a4a", skyBot: "#64748b" },
      { floor: 5, floorTint: "rgb(104,100,128)", accent: "#c084fc", skyTop: "#111827", skyMid: "#312e4f", skyBot: "#64748b" },
      { floor: 6, floorTint: "rgb(92,110,132)",  accent: "#38bdf8", skyTop: "#0f172a", skyMid: "#1e3a5f", skyBot: "#475569" },
      { floor: 7, floorTint: "rgb(112,96,120)",  accent: "#e879f9", skyTop: "#1e1b2e", skyMid: "#475569", skyBot: "#94a3b8" },
      { floor: 8, floorTint: "rgb(126,106,82)",  accent: "#facc15", skyTop: "#1f2937", skyMid: "#7c2d12", skyBot: "#d97706" },
      { floor: 9, floorTint: "rgb(116,88,96)",   accent: "#fb7185", skyTop: "#111827", skyMid: "#4c1d24", skyBot: "#64748b" },
      { floor: 10, floorTint: "rgb(110,114,126)", accent: "#facc15", skyTop: "#0f172a", skyMid: "#334155", skyBot: "#d97706" },
    ];

    const heroStripCache = new Map();
    let preloaded = false;
    let cachedSkyGrad = null;
    let cachedSkyKey = "";

    function preload() {
      if (preloaded || typeof Image !== "function") return;
      preloaded = true;
      for (const [key, url] of Object.entries(HERO_STRIP_URLS)) {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => { heroStripCache.set(key, img); };
        img.src = url;
      }
    }

    function getLegacyHeroStrip(spriteKey) {
      const img = heroStripCache.get(spriteKey);
      if (img && img.complete && img.naturalWidth > 0) return img;
      return null;
    }

    function drawLegacyHeroStrip(c, spriteKey, frameIdx, targetH, flash) {
      const img = getLegacyHeroStrip(spriteKey);
      if (img) {
        const frames = 4;
        const iw = img.naturalWidth || img.width || 1;
        const ih = img.naturalHeight || img.height || 1;
        const cellW = Math.floor(iw / frames);
        if (cellW > 0) {
          const fi = Math.max(0, Math.min(frames - 1, Math.floor(frameIdx) || 0));
          const scale = targetH / Math.max(1, ih);
          const dw = cellW * scale;
          const dh = ih * scale;
          c.save();
          c.imageSmoothingEnabled = true;
          c.drawImage(img, fi * cellW, 0, cellW, ih, -dw * 0.5, -dh * 0.62, dw, dh);
          c.restore();
          return true;
        }
      }
      if (A.sprites && A.sprites.drawAnimFrame) {
        return A.sprites.drawAnimFrame(c, spriteKey, frameIdx, targetH, Boolean(flash), false, 4);
      }
      return false;
    }

    function renderSatNoonHeroRig(c, g, pex, pey, sc, facing, gliding, moving, shadowY, airHeight) {
      const hero = HEROES[g.heroIdx] || HEROES[0];
      const heroColor = hero.color || "#38bdf8";
      const rigImg = A.sprites && A.sprites.get ? A.sprites.get("hero-rig-atlas") : null;
      const arm = g.equipped ? g.equipped[SLOT_ARMOR] : null;
      const chm = g.equipped ? g.equipped[SLOT_CHARM] : null;
      const armRar = arm ? arm.rarity : 0;
      const armUpg = (arm && arm.upgradeLvl) || 0;
      const charmRar = chm ? chm.rarity : 0;
      const gunId = A.engine && A.engine.currentGunId ? A.engine.currentGunId() : 0;
      const sidearmColor = (SIDEARMS[gunId] && SIDEARMS[gunId].color) || heroColor;
      const flip = facing < 0;
      const dir = flip ? -1 : 1;
      const t = g.time || 0;
      const slashing = (g.slashT || 0) > 0;
      const aimingBlink = Boolean(g.blinkAiming);
      const airH = airHeight != null ? Math.max(0, airHeight) : Math.max(0, (g.pz || 0) - (g.groundZ || 0));
      const isAirborne = gliding || airH > 5;
      const stepHop = (!isAirborne && moving) ? Math.abs(Math.sin((g.walkPhase || 0) * 1.35)) * 4.5 * sc : 0;
      const idleBob = moving || isAirborne ? 0 : Math.sin(t * 3.4) * 2.4 * sc;
      const syStretch = g.squashY || 1;
      const rawLean = g.bodyLean != null ? g.bodyLean : (gliding ? 14 : (aimingBlink ? 10 : (slashing ? 8 : (moving ? 6 : 0))));
      const leanDeg = Math.max(-16, Math.min(16, rawLean));
      const flash = (g.pFlash || 0) > 0;
      const baseX = pex;
      const baseY = pey - 2 * sc + idleBob - stepHop;
      const rigSc = sc * 0.78;
      const syGround = shadowY != null ? shadowY : pey + 40 * sc;
      const altScale = Math.max(0.42, 1 - airH / 220);

      // 1. Simple v3.0.2 ground shadow + hero-colored ellipse ring
      if (A.drawGlowOn) A.drawGlowOn(c, pex, syGround - 6 * sc, 36 * sc * altScale, heroColor, 0.30);
      c.save();
      c.strokeStyle = heroColor;
      c.globalAlpha = 0.85 * altScale;
      c.lineWidth = Math.max(1.5, 2.2 * sc);
      c.beginPath();
      c.ellipse(pex, syGround, 26 * sc * altScale, 7.5 * sc * altScale, 0, 0, Math.PI * 2);
      c.stroke();
      if (armRar > 0 || armUpg > 0) {
        c.strokeStyle = RARITY_COLORS[armRar] || heroColor;
        c.globalAlpha = 0.72 * altScale;
        c.lineWidth = Math.max(1, 1.5 * sc);
        c.beginPath();
        c.ellipse(pex, syGround, 31 * sc * altScale, 9.5 * sc * altScale, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();

      // 2. Legacy v3.0.2 faceted diamond neon Glider wings
      if (gliding) {
        const wingFlap = Math.sin(t * 9.5) * 9;
        const wx = baseX - dir * 4 * rigSc;
        const wy = baseY - 14 * rigSc;
        const wingSpan = (66 + wingFlap * 1.4) * rigSc;
        const wingH = (32 - wingFlap * 0.5) * rigSc;
        c.save();
        for (const side of [-1, 1]) {
          c.fillStyle = side < 0 ? heroColor : "#a855f7";
          c.strokeStyle = "#fde047";
          c.lineWidth = Math.max(1.5, 2.2 * sc);
          c.beginPath();
          c.moveTo(wx, wy + 4 * rigSc);
          c.lineTo(wx + side * wingSpan * 0.58, wy - wingH);
          c.lineTo(wx + side * wingSpan, wy - wingH * 0.28);
          c.lineTo(wx + side * wingSpan * 0.62, wy + 18 * rigSc);
          c.closePath();
          c.fill();
          c.stroke();
          c.fillStyle = "rgba(253,224,71,0.34)";
          c.beginPath();
          c.moveTo(wx, wy + 4 * rigSc);
          c.lineTo(wx + side * wingSpan * 0.58, wy - wingH);
          c.lineTo(wx + side * wingSpan * 0.42, wy + 12 * rigSc);
          c.closePath();
          c.fill();
        }
        c.restore();
      }

      // 3. Exact v3.0.2 4-frame hero strip math + Paper Mario card-flip
      let animFrame = 0;
      if (slashing || aimingBlink) animFrame = 3;
      else if (isAirborne) animFrame = 2;
      else if (moving) animFrame = Math.floor((g.walkPhase || 0) * 1.35) % 4;
      else animFrame = Math.floor(t * 2.2) % 2;

      const fb = typeof g.faceBlend === "number" ? g.faceBlend : dir;
      const flipScaleX = Math.abs(fb) < 0.14 ? (fb < 0 ? -0.14 : 0.14) : fb;
      const targetH = 92 * sc;
      c.save();
      c.translate(baseX, baseY + 12 * sc);
      c.rotate((dir * leanDeg * Math.PI) / 180);
      c.scale(flipScaleX / Math.sqrt(Math.max(0.75, syStretch)), syStretch);
      drawLegacyHeroStrip(c, hero.spriteKey, animFrame, targetH, flash);
      c.restore();
      if (Math.abs(fb) < 0.34) {
        c.save();
        c.strokeStyle = "rgba(254,249,195,0.85)";
        c.lineWidth = Math.max(1.5, 2 * sc);
        c.beginPath();
        c.moveTo(baseX, baseY - targetH * 0.44);
        c.lineTo(baseX, baseY + targetH * 0.24);
        c.stroke();
        c.restore();
      }

      // 4. Legacy v3.0.2 foreground arc() slash crescent (no fx-slash-arc cel sheet)
      if (slashing) {
        const progress = Math.max(0, Math.min(1, (0.18 - g.slashT) / 0.18));
        const arcR = 46 * sc;
        const startA = flip ? (Math.PI * 0.55 + progress * 0.5) : (-Math.PI * 0.65 + progress * 0.5);
        const endA = startA + (flip ? -1 : 1) * 1.45;
        c.save();
        c.strokeStyle = heroColor;
        c.lineWidth = Math.max(4, 9 * sc * (1 - progress * 0.45));
        c.lineCap = "round";
        c.globalAlpha = 0.85 * (1 - progress * 0.35);
        c.beginPath();
        c.arc(baseX + dir * 12 * sc, baseY - 2 * sc, arcR, flip ? endA : startA, flip ? startA : endA);
        c.stroke();
        c.strokeStyle = "#fde047";
        c.lineWidth = Math.max(2, 4 * sc * (1 - progress * 0.45));
        c.beginPath();
        c.arc(baseX + dir * 12 * sc, baseY - 2 * sc, arcR - 2 * sc, flip ? endA : startA, flip ? startA : endA);
        c.stroke();
        c.restore();
      } else if ((g.gunMuzzleT || 0) > 0 && A.drawGlowOn && A.drawDiscOn) {
        A.drawGlowOn(c, baseX + dir * 34 * sc, baseY - 6 * sc, 20 * sc, sidearmColor, 0.85);
        A.drawDiscOn(c, baseX + dir * 34 * sc, baseY - 6 * sc, 6 * sc, "#fef9c3", 0.95);
      }

      // 5. Legacy v3.0.2 orbiting floating charm relic
      const ca = t * 2.4;
      const ox = baseX - dir * 32 * rigSc + Math.cos(ca) * 5 * rigSc;
      const oy = baseY - 32 * rigSc + Math.sin(ca * 1.4) * 5 * rigSc;
      if (A.drawGlowOn) A.drawGlowOn(c, ox, oy, 14 * rigSc, RARITY_COLORS[charmRar] || "#cbd5e1", 0.38);
      if (rigImg && A.drawRigPart) {
        A.drawRigPart(c, rigImg, 4 + charmRar, 4, ox, oy, rigSc * 0.28, -8 + Math.sin(ca) * 10, false, RIG_PIVOTS.charm, false);
      } else if (A.drawDiscOn) {
        A.drawDiscOn(c, ox, oy, 5 * sc, RARITY_COLORS[charmRar] || "#cbd5e1", 0.92);
      }
    }

    function renderWorld(rc) {
      if (!A.ctx || !A.engine || !A.engine.state) return;
      preload();
      const ctx = A.ctx;
      const dpr = A.dpr || 1;
      const g = A.engine.state;
      const L = A.computeLayout(A.viewW, A.viewH);
      const W = L.w, H = L.h;
      const isCurtain = A._abViewMode === "curtain";
      const zoomExtra = A._abCamZoom || 1;
      const wy0 = 0;
      const vh = Math.max(120, H);
      // SPLIT shows authentic v3.0.2 1.0x framing (sky peaks, clouds & cliff drop visible);
      // CURTAIN matches Side B's 1.60x zoom so floor & characters align pixel-for-pixel across the wipe.
      const camZoom = isCurtain ? 1.60 * zoomExtra : zoomExtra;
      const worldScale = isCurtain
        ? Math.max(W / ROOM_W, vh / ROOM_H, Math.min(W / VIEW_W, vh / VIEW_H)) * camZoom
        : Math.max(W / ROOM_W, Math.min(W / VIEW_W, vh / VIEW_H)) * camZoom;
      const sxScale = worldScale, syScale = worldScale;
      const sc = L.sc * camZoom;
      const effViewW = W / worldScale, effViewH = vh / worldScale;
      const focusX = g.px + (A._abCamPanX || 0);
      const focusY = g.py + (A._abCamPanY || 0);
      const rCamX = Math.max(0, Math.min(Math.max(0, ROOM_W - effViewW), focusX - effViewW * 0.5));
      const rCamY = Math.max(0, Math.min(Math.max(0, ROOM_H - effViewH), focusY - effViewH * 0.5));
      const camLiftPx = isCurtain ? Math.min(g.camZ || 0, 140) * 0.36 * syScale : (g.camZ || 0) * 0.72 * syScale;
      const WX = (vx) => (vx - rCamX) * sxScale;
      const WY = (vy) => wy0 + (vy - rCamY) * syScale + camLiftPx;
      const P3 = (vx, vy, vz) => {
        const sx = WX(vx), sy = WY(vy);
        return [sx + (sx - W * 0.5) * (vz * 0.00125), sy - vz * 0.72 * syScale];
      };
      const rm = A.engine.curRoom ? A.engine.curRoom() : { doors: 0, gaps: [], plats: [], pillars: [], cleared: true };
      const biome = SAT_NOON_BIOMES[Math.max(0, Math.min(SAT_NOON_BIOMES.length - 1, (g.floorNum || 1) - 1))];

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, (A._abViewportOffsetX || 0) * dpr, 0);
      ctx.fillStyle = "#080c16";
      ctx.fillRect(0, 0, W, H);
      ctx.beginPath(); ctx.rect(0, wy0, W, vh); ctx.clip();

      // Sky gradient (b2f6e2f)
      const skyKey = (g.floorNum || 1) + ":" + wy0 + ":" + H;
      if (!cachedSkyGrad || cachedSkyKey !== skyKey) {
        const sg = ctx.createLinearGradient(0, wy0, 0, H);
        sg.addColorStop(0, biome.skyTop || "#312e81");
        sg.addColorStop(0.55, biome.skyMid || "#6d28d9");
        sg.addColorStop(1, biome.skyBot || "#f59e0b");
        cachedSkyGrad = sg;
        cachedSkyKey = skyKey;
      }
      ctx.fillStyle = cachedSkyGrad;
      ctx.fillRect(0, wy0, W, vh);

      // 6 parallax low-poly sunlit sky peaks (0.22x)
      const paraX = ((g.camX || rCamX) - (ROOM_W - VIEW_W) * 0.5) * 0.22;
      for (let i = 0; i < 6; i += 1) {
        const mx = ((i * 340 + 120 - paraX + W * 2) % (W + 320)) - 160;
        const my = wy0 + vh * 0.30 + (i % 2) * 34 * sc + camLiftPx * 0.18;
        const mw = (110 + (i % 3) * 36) * sc, mh = (95 + (i % 2) * 52) * sc;
        ctx.fillStyle = "rgba(255,255,255,0.16)";
        ctx.beginPath(); ctx.moveTo(mx, my - mh); ctx.lineTo(mx - mw, my + mh * 0.4); ctx.lineTo(mx, my + mh * 0.4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(18,12,48,0.22)";
        ctx.beginPath(); ctx.moveTo(mx, my - mh); ctx.lineTo(mx + mw, my + mh * 0.4); ctx.lineTo(mx, my + mh * 0.4); ctx.closePath(); ctx.fill();
      }

      // 5 Paper Mario layered sunlit clouds (0.16x + time drift)
      const cloudParaX = ((g.camX || rCamX) - (ROOM_W - VIEW_W) * 0.5) * 0.16 + (g.time || 0) * 8;
      for (let ci = 0; ci < 5; ci += 1) {
        const cxC = ((ci * 390 + 90 - cloudParaX + W * 4) % (W + 360)) - 180;
        const cyC = wy0 + (36 + (ci % 3) * 42) * sc + camLiftPx * 0.30;
        const cw = (78 + (ci % 2) * 26) * sc;
        const ch = (22 + (ci % 2) * 6) * sc;
        ctx.fillStyle = "rgba(253,224,71,0.22)";
        ctx.beginPath(); ctx.ellipse(cxC, cyC + 2 * sc, cw * 0.64, ch * 0.88, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cxC - cw * 0.36, cyC + ch * 0.22, cw * 0.40, ch * 0.64, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cxC + cw * 0.38, cyC + ch * 0.20, cw * 0.38, ch * 0.60, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,251,235,0.34)";
        ctx.beginPath(); ctx.ellipse(cxC, cyC, cw * 0.60, ch * 0.82, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cxC - cw * 0.35, cyC + ch * 0.14, cw * 0.36, ch * 0.58, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cxC + cw * 0.37, cyC + ch * 0.12, cw * 0.34, ch * 0.54, 0, 0, Math.PI * 2); ctx.fill();
      }

      // Floating Sky-Island Beveled Cliff Drop below arena floor
      const cliffH = 74 * syScale;
      ctx.fillStyle = "#334155";
      ctx.fillRect(WX(0), WY(ROOM_H), ROOM_W * sxScale, cliffH);
      ctx.fillStyle = "rgba(15,23,42,0.55)";
      ctx.beginPath(); ctx.moveTo(WX(0), WY(ROOM_H) + cliffH); ctx.lineTo(WX(ROOM_W), WY(ROOM_H)); ctx.lineTo(WX(ROOM_W), WY(ROOM_H) + cliffH); ctx.closePath(); ctx.fill();

      // Sunlit pre-baked arena-floor.jpg tinted tile
      ctx.save();
      ctx.beginPath(); ctx.rect(WX(0), WY(0), ROOM_W * sxScale, ROOM_H * syScale); ctx.clip();
      const bakedFloor = A.sprites && A.sprites.getBiomeFloorTile ? A.sprites.getBiomeFloorTile("f" + (g.floorNum || 1), biome.floorTint) : null;
      const TILE_SZ = 512;
      if (bakedFloor) {
        for (let ty = 0; ty < ROOM_H; ty += TILE_SZ) {
          for (let tx = 0; tx < ROOM_W; tx += TILE_SZ) {
            const dx = WX(tx), dy = WY(ty), dw = TILE_SZ * sxScale + 1, dh = TILE_SZ * syScale + 1;
            if (dx + dw < -4 || dx > W + 4 || dy + dh < wy0 - 4 || dy > H + 4) continue;
            ctx.drawImage(bakedFloor, dx, dy, dw, dh);
          }
        }
      } else {
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(WX(0), WY(0), ROOM_W * sxScale, ROOM_H * syScale);
      }
      ctx.restore();

      // 256px grid & double neon center medallion rings
      ctx.strokeStyle = "rgba(148,163,184,0.16)";
      ctx.lineWidth = 1;
      for (let gx = 256; gx < ROOM_W; gx += 256) { ctx.beginPath(); ctx.moveTo(WX(gx), WY(WALL_T)); ctx.lineTo(WX(gx), WY(ROOM_H - WALL_T)); ctx.stroke(); }
      for (let gy = 256; gy < ROOM_H; gy += 256) { ctx.beginPath(); ctx.moveTo(WX(WALL_T), WY(gy)); ctx.lineTo(WX(ROOM_W - WALL_T), WY(gy)); ctx.stroke(); }
      if (A.drawRingOn) {
        A.drawRingOn(ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 118 * sxScale, biome.accent, 0.24, 3 * sc);
        A.drawRingOn(ctx, WX(ROOM_W * 0.5), WY(ROOM_H * 0.5), 160 * sxScale, biome.accent, 0.14, 2 * sc);
      }
      if (A.drawLivingBg) A.drawLivingBg(L, g, wy0, sxScale, syScale);
      if (g.blinkAiming) { ctx.fillStyle = "rgba(8,24,44,0.45)"; ctx.fillRect(0, wy0, W, vh); }

      // Dark-slate 3D extruded North Wall + neon bordered perimeter walls (no Boston facade)
      ctx.fillStyle = "#1c2434"; ctx.fillRect(WX(0), WY(0), ROOM_W * sxScale, WALL_T * syScale);
      ctx.fillStyle = "#101622"; ctx.fillRect(WX(0), WY(WALL_T), ROOM_W * sxScale, WALL_DEPTH * syScale);
      ctx.strokeStyle = biome.accent; ctx.lineWidth = 2; ctx.strokeRect(WX(0), WY(WALL_T), ROOM_W * sxScale, WALL_DEPTH * syScale);
      for (const [wx, wy, ww, wh] of [[WX(0), WY(ROOM_H - WALL_T), ROOM_W * sxScale, WALL_T * syScale + 8], [WX(0), WY(0), WALL_T * sxScale, ROOM_H * syScale], [WX(ROOM_W - WALL_T), WY(0), WALL_T * sxScale + 8, ROOM_H * syScale]]) {
        ctx.fillStyle = "#141a26"; ctx.fillRect(wx, wy, ww, wh);
        ctx.strokeStyle = biome.accent; ctx.lineWidth = 2; ctx.strokeRect(wx, wy, ww, wh);
      }

      // Colored door rectangles
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "700 " + (L.fXs || 11) + "px ui-sans-serif, system-ui, sans-serif";
      for (let d = 0; d < 4; d += 1) {
        if (!((rm.doors || 0) & (1 << d))) continue;
        let dx = 0, dy = 0, dw = 0, dh = 0;
        if (d === 0) { dx = WX(ROOM_W * 0.5 - DOOR_W * 0.5); dy = WY(0); dw = DOOR_W * sxScale; dh = (WALL_T + WALL_DEPTH * 0.5) * syScale; }
        else if (d === 2) { dx = WX(ROOM_W * 0.5 - DOOR_W * 0.5); dy = WY(ROOM_H - WALL_T); dw = DOOR_W * sxScale; dh = WALL_T * syScale; }
        else if (d === 1) { dx = WX(ROOM_W - WALL_T); dy = WY(ROOM_H * 0.5 - DOOR_W * 0.5); dw = WALL_T * sxScale; dh = DOOR_W * syScale; }
        else { dx = WX(0); dy = WY(ROOM_H * 0.5 - DOOR_W * 0.5); dw = WALL_T * sxScale; dh = DOOR_W * syScale; }
        const nrm = g.rooms && g.rooms[g.roomY + (content.DY ? content.DY[d] : 0)] && g.rooms[g.roomY + (content.DY ? content.DY[d] : 0)][g.roomX + (content.DX ? content.DX[d] : 0)];
        const dc = !rm.cleared ? "#dc2626" : (nrm && nrm.type === ROOM_BOSS ? "#ef4444" : (nrm && nrm.type === ROOM_TREASURE ? "#facc15" : (nrm && nrm.type === ROOM_SHOP ? "#38bdf8" : (nrm && nrm.type === ROOM_FORGE ? "#f97316" : (nrm && nrm.type === ROOM_SHRINE ? "#c084fc" : (nrm && nrm.type === ROOM_HEAL ? "#34d399" : "#10b981"))))));
        ctx.fillStyle = dc; ctx.globalAlpha = rm.cleared ? 0.52 : 0.38; ctx.fillRect(dx, dy, dw, dh);
        ctx.globalAlpha = 1; ctx.strokeStyle = dc; ctx.lineWidth = 2.5; ctx.strokeRect(dx, dy, dw, dh);
      }

      // Shockwaves
      if (A.drawRingOn) {
        for (const sw of (g.shocks || [])) {
          A.drawRingOn(ctx, WX(sw.x), WY(sw.y), sw.r * sxScale, sw.color, 0.9, 14 * sc);
          A.drawRingOn(ctx, WX(sw.x), WY(sw.y), (sw.r - 4) * sxScale, "#fff", 0.72, 4 * sc);
        }
      }

      // Hero shadow
      const heroGz = A.engine.groundZAt ? A.engine.groundZAt(rm, g.px, g.py, g.pz) : 0;
      const heroAirH = Math.max(0, (g.pz || 0) - heroGz);
      const [pex, pey] = P3(g.px, g.py, g.pz || 0);
      const [shxP, shyP] = P3(g.px, g.py, heroGz);
      if (heroGz <= 0.5) {
        const altScale = Math.max(0.42, 1 - heroAirH / 220);
        ctx.fillStyle = "rgba(2,4,10," + (0.55 * altScale).toFixed(2) + ")";
        ctx.beginPath(); ctx.ellipse(shxP, shyP + 26 * sc, 32 * sc * altScale, 9 * sc * altScale, 0, 0, Math.PI * 2); ctx.fill();
      }

      // Depth-sorted entities (no cel sheets, no rig25d, no Steward gimbal)
      const depthItems = [];
      let orderSeq = 0;

      for (const e of (g.enemies || [])) {
        const ez = e.isFlying ? (e.z || 0) : 0;
        const [ex, ey] = P3(e.x, e.y, ez);
        const [egx, egy] = P3(e.x, e.y, 0);
        const th = (e.kind === 10 ? 185 : (e.kind >= 7 ? 132 : (e.kind === 1 ? 96 : (e.kind === 5 ? 86 : (e.kind === 4 ? 76 : 64))))) * sc;
        depthItems.push({
          kind: "entity", y: e.y, z: ez,
          sxMin: ex - th * 0.65, sxMax: ex + th * 0.65, syMin: ey - th * 0.80, syMax: Math.max(ey, egy) + th * 0.38, order: orderSeq++,
          draw: () => {
            if (e.spawnT > 0) { if (A.drawGlowOn) A.drawGlowOn(ctx, ex, ey, e.radius * 2 * sc, "#f43f5e", 0.65); return; }
            if (e.isFlying) {
              const shScale = Math.max(0.45, 1.0 - ez / 320);
              ctx.save();
              ctx.fillStyle = "rgba(2,6,23,0.42)";
              ctx.beginPath(); ctx.ellipse(egx, egy, e.radius * 1.05 * sc * shScale, e.radius * 0.42 * sc * shScale, 0, 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = (e.flyState === "dive_windup" || e.flyState === "diving") ? "rgba(239,68,68,0.52)" : "rgba(103,232,249,0.28)";
              ctx.lineWidth = Math.max(1.2, 1.8 * sc);
              ctx.setLineDash([4 * sc, 5 * sc]);
              ctx.beginPath(); ctx.moveTo(egx, egy); ctx.lineTo(ex, ey + th * 0.14); ctx.stroke();
              ctx.setLineDash([]);
              ctx.restore();
              if (e.flyState === "dive_windup" || e.flyState === "diving") {
                const [dtx, dty] = P3(e.diveTx, e.diveTy, 0);
                const dPulse = 0.5 + 0.5 * Math.sin((g.time || 0) * 18);
                ctx.save();
                ctx.strokeStyle = "rgba(239,68,68,0.75)"; ctx.lineWidth = Math.max(2, 3 * sc);
                ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(dtx, dty); ctx.stroke();
                ctx.fillStyle = "rgba(239,68,68," + (0.18 + dPulse * 0.18).toFixed(2) + ")";
                ctx.beginPath(); ctx.ellipse(dtx, dty, 74 * sc, 34 * sc, 0, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = "#ef4444"; ctx.lineWidth = Math.max(2, 3 * sc);
                ctx.beginPath(); ctx.ellipse(dtx, dty, 74 * sc, 34 * sc, 0, 0, Math.PI * 2); ctx.stroke();
                ctx.restore();
              }
            }
            const spKey = e.kind === 10 && e.bossPhase === 3 ? "boss-mr-data-overclock" : (ENEMY_SPRITES[e.kind] || "enemy-swarmer");
            const animFi = e.isFlying
              ? ((e.flyState === "dashing" || e.flyState === "diving") ? 3 : ((e.flyState === "dash_windup" || e.flyState === "dive_windup") ? 2 : Math.floor((g.time || 0) * 7.5 + (e.uid || 0)) % 3))
              : (Math.floor((g.time || 0) * 6) % 4);
            const flipFoe = e.isFlying ? (Math.cos(e.facingAng || 0) < 0) : false;
            const execReady = typeof e._execReady === "boolean" ? e._execReady : Boolean(A.engine.isEnemyExecReady && A.engine.isEnemyExecReady(e));
            if (execReady && A.drawGlowOn && A.drawRingOn) {
              const pulse = 0.5 + 0.5 * Math.sin((g.time || 0) * 11);
              A.drawGlowOn(ctx, ex, ey, (e.radius + 20 + pulse * 10) * sc, "#ef4444", 0.36 + pulse * 0.28);
              A.drawRingOn(ctx, ex, ey + th * 0.14, (e.radius + 10 + pulse * 6) * sc, "#ef4444", 0.72 + pulse * 0.25, Math.max(2.2, 3.6 * sc));
            }
            ctx.save(); ctx.translate(ex, ey + th * 0.12);
            if (e.isFlying) {
              const bank = e.flyState === "diving" ? (flipFoe ? -0.45 : 0.45) : Math.sin((g.time || 0) * 4.5 + (e.uid || 0)) * 0.08;
              ctx.rotate(bank);
            }
            // Sniper did not have an anim strip at Sat noon; draw static enemy-sniper.png
            const drewAnim = (e.kind !== 3 && A.sprites && A.sprites.drawAnimFrame)
              ? A.sprites.drawAnimFrame(ctx, spKey, animFi, th, e.hitFlash > 0, flipFoe, 4)
              : false;
            if (!drewAnim && A.sprites && A.sprites.get) {
              const img = A.sprites.get(spKey);
              if (img) { const s = th / Math.max(1, img.naturalHeight || 1); ctx.drawImage(img, -(img.naturalWidth * s) * 0.5, -th * 0.62, img.naturalWidth * s, th); }
            }
            ctx.restore();
            if (execReady) {
              const icY = ey - th * 0.64 - 12 * sc + Math.sin((g.time || 0) * 13) * 3.5 * sc;
              ctx.save();
              ctx.font = "900 " + Math.max(9, Math.round(12 * sc)) + "px ui-sans-serif, system-ui, sans-serif";
              ctx.strokeStyle = "#450a0a"; ctx.lineWidth = Math.max(2.5, 3.5 * sc);
              ctx.strokeText("KILL!", ex, icY - 20 * sc);
              ctx.fillStyle = "#fef2f2"; ctx.fillText("KILL!", ex, icY - 20 * sc);
              ctx.restore();
            }
          },
        });
      }

      // Legacy blink ghosts drawn with old hero strip frame 3
      const heroSpKey = (HEROES[g.heroIdx] || HEROES[0]).spriteKey;
      for (const gh of (g.ghosts || [])) {
        const [ghx, ghy] = P3(gh.x, gh.y, gh.z || 0);
        depthItems.push({
          kind: "entity", y: gh.y, z: gh.z || 0,
          sxMin: ghx - 42 * sc, sxMax: ghx + 42 * sc, syMin: ghy - 64 * sc, syMax: ghy + 32 * sc, order: orderSeq++,
          draw: () => {
            ctx.save();
            ctx.globalAlpha = Math.max(0, gh.life / 0.28) * 0.7;
            ctx.translate(ghx, ghy + 12 * sc);
            if (g.pFacing < 0) ctx.scale(-1, 1);
            drawLegacyHeroStrip(ctx, heroSpKey, 3, 82 * sc, false);
            ctx.restore();
          },
        });
      }

      depthItems.push({
        kind: "entity", y: g.py, z: g.pz || 0,
        sxMin: pex - 42 * sc, sxMax: pex + 42 * sc, syMin: pey - 68 * sc, syMax: pey + 44 * sc, order: orderSeq++,
        draw: () => {
          renderSatNoonHeroRig(ctx, g, pex, pey, sc, g.pFacing, Boolean(g.gliding), Math.hypot(g.pvx || 0, g.pvy || 0) > 30, shyP + 26 * sc, heroAirH);
        },
      });

      const sorted = content.sortDepthItems ? content.sortDepthItems(depthItems) : depthItems;
      for (let i = 0; i < sorted.length; i += 1) sorted[i].draw();

      // Simple circle projectiles for PLAYABLE mode
      const pr = 7 * sc;
      for (const p of (g.projs || [])) { ctx.fillStyle = p.color || "#38bdf8"; ctx.beginPath(); ctx.arc(WX(p.x), WY(p.y), pr, 0, Math.PI * 2); ctx.fill(); }
      const epr = 9 * sc;
      for (const ep of (g.eprojs || [])) { ctx.fillStyle = ep.color || "#f43f5e"; ctx.beginPath(); ctx.arc(WX(ep.x), WY(ep.y), epr, 0, Math.PI * 2); ctx.fill(); }

      ctx.restore();
      if (rc) rc.ready = false;
    }

    A.abSatNoon = { preload, renderWorld, HERO_STRIP_URLS };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
