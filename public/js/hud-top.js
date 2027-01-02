(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachHudTop = function attachHudTop(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  // Pill geometry: 1 row (desktop / handheld / landscape) or 2x2 rows (portrait phones, L.hudRows === 2)
  function layoutHudPills(L, px, py, hudW, sc) {
    const rows = L.hudRows === 2 ? 2 : 1;
    const inset = Math.max(3, Math.round(5 * sc));
    const gap = Math.max(4, Math.round(8 * sc));
    const pad = Math.max(4, Math.round(6 * sc));
    const rowH = Math.max(22, Math.floor((L.hudH - 3 - inset * 2 - (rows - 1) * inset) / rows));
    const mk = (x, y, w) => ({ x, y, w, h: rowH });
    if (rows === 1) {
      const inner = hudW - pad * 2 - gap * 3;
      const w1 = Math.round(inner * 0.23), w2 = Math.round(inner * 0.31), w3 = Math.round(inner * 0.22), w4 = inner - w1 - w2 - w3;
      const y = py + inset, x1 = px + pad, x2 = x1 + w1 + gap, x3 = x2 + w2 + gap, x4 = x3 + w3 + gap;
      return { p1: mk(x1, y, w1), p2: mk(x2, y, w2), p3: mk(x3, y, w3), p4: mk(x4, y, w4) };
    }
    const inner = hudW - pad * 2 - gap;
    const yA = py + inset, yB = yA + rowH + inset, x0 = px + pad;
    const a1 = Math.round(inner * 0.46), b2 = Math.round(inner * 0.66);
    return { p1: mk(x0, yA, a1), p3: mk(x0 + a1 + gap, yA, inner - a1), p2: mk(x0, yB, b2), p4: mk(x0 + b2 + gap, yB, inner - b2) };
  }
  function renderHudTop(rc) {
    const { g, L, W, H, wy0, rm, biome, dirSnap, bossRef, pex, pey, hudSc, vh, CAM_ZOOM, sxScale, syScale, WX, WY, P3 } = rc;
    A._hudRects = [];
    A._lastBanterBottom = 0;
    A.recordHudRect = function recordHudRect(id, x, y, w, h) {
      if (w > 1 && h > 1) A._hudRects.push({ id, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
    };
    const px = L.padX != null ? L.padX : Math.round(12 * hudSc);
    const padL = L.padLeft != null ? L.padLeft : px;
    const padR = L.padRight != null ? L.padRight : px;
    const py = L.padY != null ? L.padY : Math.round(10 * hudSc);
    const pb = L.padB != null ? L.padB : py;
    let sc = rc.sc;
    // === POST-WORLD GAMEPLAY CLARITY OVERLAYS ===
    if (g.blinkAiming) {
      const [bsx, bsy] = P3(g.px, g.py, g.pz);
      const [btx, bty] = P3(g.blinkTx, g.blinkTy, g.blinkTz || 0);
      const isSkyAnc = g.blinkSnapAnchorIdx >= 0;
      const aimCol = g.blinkSnapUid ? "#f43f5e" : (isSkyAnc ? "#fde047" : "#38bdf8");
      A.ctx.strokeStyle = aimCol; A.ctx.lineWidth = 4 * sc;
      A.ctx.beginPath(); A.ctx.moveTo(bsx, bsy); A.ctx.lineTo(btx, bty); A.ctx.stroke();
      A.drawRingOn(A.ctx, btx, bty, 34 * sc, aimCol, 0.94, 4 * sc);
      if (isSkyAnc) {
        A.ctx.fillStyle = "#fde047";
        A.ctx.fillText("SKY BLINK!", btx, bty - 42 * sc);
      }
      for (const e of g.enemies) {
        if (e.uid !== g.blinkSnapUid) continue;
        const ex = WX(e.x), ey = WY(e.y);
        const th = (e.kind === 10 ? 185 : (A.engine.isBossKind(e.kind) ? 132 : (e.kind === 1 ? 96 : 64))) * sc;
        const expD = A.engine.getExpectedBlinkDmg(e);
        const isKill = e.hp <= expD;
        const isExp = e.exposedT > 0;
        const hasBounce = Boolean(g.techs[1]);
        const rCol = isKill ? "#facc15" : (isExp ? (hasBounce ? "#67e8f9" : "#fb7185") : "#38bdf8");
        A.drawRingOn(A.ctx, ex, ey, (e.radius + 22) * sc, rCol, 0.96, 5 * sc);
        A.ctx.fillStyle = rCol;
        const lbl = isKill
          ? "EXECUTE! (KILL)"
          : (isExp ? (hasBounce ? `BOUNCE EXEC (${Math.round(expD)})` : `RISKY EXEC (${Math.round(expD)})`) : `EXPOSE (${Math.round(expD)})`);
        A.ctx.fillText(lbl, ex, ey - th * 0.72);
      }
    }
    if (g.execStumbleT > 0) {
      A.drawRingOn(A.ctx, pex, pey, 56 * sc * (0.94 + 0.08 * Math.sin(g.time * 28)), "#ef4444", 0.92, 6 * sc);
    }
    if (g.slashT > 0) A.drawSwordSlashArc(A.ctx, pex, pey, sc, g, HEROES[g.heroIdx].color || "#38bdf8", P3);
    // Diegetic 3-pip combo arc under hero ground ring when chaining basic attacks
    if ((g.slashComboT || 0) > 0 && g.phase === "playing") {
      const cLitD = ((g.slashCombo || 0) + 1);
      const hkD = HEROES[g.heroIdx] || HEROES[0];
      for (let cp = 0; cp < 3; cp += 1) {
        const pxC = pex + (cp - 1) * 14 * sc;
        const pyC = pey + 36 * sc + (cp === 1 ? 3 * sc : 0);
        const lit = cp < cLitD;
        A.ctx.fillStyle = lit ? (cp === 2 ? "#f97316" : (hkD.color || "#fde047")) : "rgba(30,41,59,0.85)";
        A.ctx.strokeStyle = lit ? "#fef9c3" : "rgba(148,163,184,0.5)";
        A.ctx.lineWidth = Math.max(1, 1.4 * sc);
        A.ctx.beginPath(); A.ctx.arc(pxC, pyC, (cp === 2 && lit ? 4.8 : 3.8) * sc, 0, Math.PI * 2); A.ctx.fill(); A.ctx.stroke();
      }
    }
    if (g.qte.active) {
      A.drawRingOn(A.ctx, pex, pey, 68 * sc, "#e2be74", 0.95, 7 * sc);
      const qPad = Boolean(A.padDirectConnected);
      const qTouch = Boolean(A.isTouchUiActive && A.isTouchUiActive());
      const qtxt = g.qte.btn === 0
        ? (qTouch ? "TAP HIT: PARRY!" : (qPad ? "[A] PARRY!" : "[F / E] PARRY!"))
        : (g.qte.btn === 1
          ? (qTouch ? "TAP JUMP!" : (qPad ? "[B] JUMP!" : "[SPACE] JUMP!"))
          : (qTouch ? "TAP BLINK!" : (qPad ? "[LB] BLINK!" : "[SHIFT] BLINK!")));
      A.ctx.font = `700 ${L.fSm}px ui-sans-serif, system-ui, sans-serif`;
      const qW = Math.max(190 * sc, A.ctx.measureText(qtxt).width + 34 * sc);
      const qH = 44 * sc;
      A.ctx.fillStyle = "rgba(11,15,24,0.94)"; A.ctx.fillRect(pex - qW * 0.5, pey - 122 * sc, qW, qH);
      A.ctx.strokeStyle = "#d4a95a"; A.ctx.lineWidth = 2.5; A.ctx.strokeRect(pex - qW * 0.5, pey - 122 * sc, qW, qH);
      A.ctx.fillStyle = "#fef3c7"; A.ctx.fillText(qtxt, pex, pey - 100 * sc);
    }
    for (const r of g.rings) {
      const [rxP, ryP] = r.z > 0 ? P3(r.x, r.y, r.z) : [WX(r.x), WY(r.y)];
      const rAlpha = Math.max(0, r.life / Math.max(0.001, r.maxLife));
      A.drawRingOn(A.ctx, rxP, ryP, r.r * sxScale, r.color, rAlpha, 6 * sc);
      if (r.cross) {
        const cr = Math.max(24 * sc, r.r * sxScale * 0.78);
        A.ctx.save();
        A.ctx.globalAlpha = rAlpha;
        A.ctx.strokeStyle = "#ef4444";
        A.ctx.lineWidth = Math.max(4, 7 * sc);
        A.ctx.lineCap = "round";
        A.ctx.beginPath();
        A.ctx.moveTo(rxP - cr, ryP - cr * 0.72); A.ctx.lineTo(rxP + cr, ryP + cr * 0.72);
        A.ctx.moveTo(rxP + cr, ryP - cr * 0.72); A.ctx.lineTo(rxP - cr, ryP + cr * 0.72);
        A.ctx.stroke();
        A.ctx.strokeStyle = "#fef08a";
        A.ctx.lineWidth = Math.max(2, 3 * sc);
        A.ctx.stroke();
        A.ctx.restore();
      }
    }
    // Falling crimson blood droplets off execute-ready enemies & execute kill bursts (single save/restore)
    if (g.bloodDrops && g.bloodDrops.length > 0) {
      A.ctx.save();
      for (let bi = 0; bi < g.bloodDrops.length; bi += 1) {
        const bd = g.bloodDrops[bi];
        const [bx, by] = P3(bd.x, bd.y, bd.z);
        const rad = Math.max(2, bd.size * sc);
        A.ctx.fillStyle = bd.color;
        A.ctx.beginPath();
        A.ctx.moveTo(bx, by - rad * 1.9);
        A.ctx.quadraticCurveTo(bx + rad * 1.15, by + rad * 0.4, bx, by + rad * 1.15);
        A.ctx.quadraticCurveTo(bx - rad * 1.15, by + rad * 0.4, bx, by - rad * 1.9);
        A.ctx.fill();
      }
      A.ctx.restore();
    }
    for (const pt of g.parts) {
      const [ptx, pty] = pt.z > 0 ? P3(pt.x, pt.y, pt.z) : [WX(pt.x), WY(pt.y)];
      const ps = Math.max(1.8, pt.size * CAM_ZOOM * 0.52);
      A.ctx.globalAlpha = Math.max(0, (pt.life / pt.maxLife) * 0.85); A.ctx.fillStyle = pt.color;
      A.ctx.beginPath(); A.ctx.arc(ptx, pty, ps, 0, Math.PI * 2); A.ctx.fill();
    }
    A.ctx.globalAlpha = 1; A.ctx.font = `800 ${Math.round(L.fXs * 1.28)}px ui-sans-serif, system-ui, sans-serif`;
    A.ctx.textAlign = "center"; A.ctx.textBaseline = "middle";
    const hasBottomDialogue = Boolean(g.bostonDialog || g.prologueDialog || g.dialog || g.bossBanter || (g.activeVignetteBark && g.activeVignetteBark.timer > 0));
    const lbBottomH = (dirSnap && (dirSnap.letterbox || 0) > 0.02) ? Math.round(H * 0.11 * dirSnap.letterbox) : 0;
    const textMinY = Math.max(wy0 + 44, py + L.hudH + (bossRef ? 74 : 24));
    const textBottomLimit = hasBottomDialogue ? Math.min(wy0 + vh - 166, H - 174 - lbBottomH) : Math.min(wy0 + vh - 88, H - 90 - lbBottomH);
    const prompt = A.engine.interactPrompt();
    let promptBox = null;
    if (prompt) {
      const dispPrompt = A.formatInteractText(prompt.text);
      const [pxpRaw, pypRaw] = P3(prompt.x, prompt.y, prompt.z + 92);
      const pFontPx = Math.max(10.5, Math.round(L.fXs * 1.12));
      A.ctx.font = `800 ${pFontPx}px ui-sans-serif, system-ui, sans-serif`;
      const pw = Math.max(140 * sc, Math.ceil(A.ctx.measureText(dispPrompt).width) + Math.max(28, Math.round(32 * sc)));
      const ph = Math.max(26, Math.round(28 * sc));
      const pxp = Math.max(padL + pw * 0.5 + 8, Math.min(W - padR - pw * 0.5 - 8, pxpRaw));
      const pyp = Math.max(textMinY + ph * 0.5, Math.min(textBottomLimit - ph * 0.5, pypRaw));
      promptBox = { x: pxp, y: pyp, w: pw, h: ph, text: dispPrompt, fontPx: pFontPx };
    }
    A.ctx.font = `800 ${Math.round(L.fXs * 1.28)}px ui-sans-serif, system-ui, sans-serif`;
    const placedTexts = [];
    const mmAvoid = A.lastMinimapRect;
    for (const ft of g.texts) {
      const [ftxRaw, ftyRaw] = ft.z > 0 ? P3(ft.x, ft.y, ft.z) : [WX(ft.x), WY(ft.y)];
      const txtStr = String(ft.text || "");
      const isCallout = /DISCOVERED|LEVEL UP|EMERGENCY FLASK|FIELD FLASK|PERK:|BOSS|UNLOCKED|\+\d+\s*XP/i.test(txtStr);
      const halfEst = Math.max(72, Math.min(144, Math.round(txtStr.length * 4.5)));
      let ftx = Math.max(padL + halfEst, Math.min(W - padR - halfEst, ftxRaw));
      const maxTextY = isCallout ? Math.min(textBottomLimit - 16, H - 156) : textBottomLimit;
      let fty = Math.max(textMinY, Math.min(maxTextY, isCallout ? (ftyRaw - 28 * sc) : ftyRaw));
      if (mmAvoid && mmAvoid.w > 20 && ftx + halfEst > mmAvoid.x - 10 && fty < mmAvoid.y + mmAvoid.h + 22) {
        if (mmAvoid.x - halfEst - 12 >= padL + halfEst) ftx = mmAvoid.x - halfEst - 12;
        else fty = Math.min(maxTextY, mmAvoid.y + mmAvoid.h + 24);
      }
      if (promptBox && Math.abs(ftx - promptBox.x) < (promptBox.w * 0.5 + 96) && Math.abs(fty - promptBox.y) < (promptBox.h * 0.5 + 24)) {
        fty = Math.max(textMinY, promptBox.y - promptBox.h * 0.5 - 26);
      }
      for (let pi = 0; pi < placedTexts.length; pi += 1) {
        const pt = placedTexts[pi];
        if (Math.abs(ftx - pt.x) < 180 && Math.abs(fty - pt.y) < 26) fty = Math.max(textMinY, pt.y - 26);
      }
      placedTexts.push({ x: ftx, y: fty });
      A.ctx.lineWidth = Math.max(2.5, 3.2 * sc); A.ctx.strokeStyle = "rgba(8,10,18,0.92)"; A.ctx.lineJoin = "round";
      A.ctx.strokeText(ft.text, ftx, fty);
      A.ctx.fillStyle = ft.color; A.ctx.fillText(ft.text, ftx, fty);
    }
    if (promptBox) {
      A.ctx.font = `800 ${promptBox.fontPx}px ui-sans-serif, system-ui, sans-serif`;
      A.ctx.fillStyle = "rgba(14,19,31,0.94)"; A.ctx.fillRect(promptBox.x - promptBox.w * 0.5, promptBox.y - promptBox.h * 0.5, promptBox.w, promptBox.h);
      A.ctx.strokeStyle = "#d4a95a"; A.ctx.lineWidth = 1.8; A.ctx.strokeRect(promptBox.x - promptBox.w * 0.5, promptBox.y - promptBox.h * 0.5, promptBox.w, promptBox.h);
      A.ctx.fillStyle = "#fef3c7"; A.ctx.textAlign = "center"; A.ctx.textBaseline = "middle";
      A.ctx.fillText(promptBox.text, promptBox.x, promptBox.y + 0.5);
    }
    A.ctx.restore(); // End world viewport clip before HUD & Compass
    // Always draw screen-space HUD in clean un-shaken identity DPR transform (never sheared during kill-cam!)
    if (A.ctx && A.ctx.setTransform) {
      A.ctx.setTransform(A.dpr || 1, 0, 0, A.dpr || 1, (A._abViewportOffsetX || 0) * (A.dpr || 1), 0);
    }
    // Option A Portrait framed dividers separating top HUD bar, live combat arena, and bottom touch tray
    if (L.isPortraitPhone) {
      A.ctx.fillStyle = "rgba(125,211,252,0.22)";
      A.ctx.fillRect(0, wy0, W, 1);
      A.ctx.fillRect(0, wy0 + vh, W, 1);
    }
    if (A.worldTutorialCoach && typeof A.worldTutorialCoach.render === "function") {
      A.worldTutorialCoach.render(A.ctx, rc);
    }
    sc = hudSc;

    // Edge Waypoint Compass when room is cleared
    if (!rm.isPrologue && rm.cleared && g.phase === "playing") {
      let wx = 0, wy = 0, wLabel = "";
      if (rm.type === ROOM_BOSS && g.floorNum < MAX_FLOORS) {
        const pxT = (rm.portal && rm.portal.active) ? rm.portal.x : ROOM_W * 0.5;
        const pyT = (rm.portal && rm.portal.active) ? rm.portal.y : ROOM_H * 0.5;
        if (Math.hypot(pxT - g.px, pyT - g.py) > 420) {
          wx = pxT; wy = pyT; wLabel = `PORTAL -> F${g.floorNum + 1}`;
        }
      } else {
        const nd = A.engine.navBfsDir(g.bossDefeatedFloor);
        if (nd === 4 && rm.stairUp) {
          wx = rm.stairUp.x; wy = rm.stairUp.y; wLabel = `▲ STAIRS L${rm.stairUp.targetZ + 1}`;
        } else if (nd === 5 && rm.stairDown) {
          wx = rm.stairDown.x; wy = rm.stairDown.y; wLabel = `▼ STAIRS L${rm.stairDown.targetZ + 1}`;
        } else if (nd >= 0) {
          const wb = (A._abVisionRoomMode === "vision-hd2d" && rm.visionMap && rm.visionMap.walkBounds) || null;
          wx = nd === 1 ? (wb ? wb.maxX : ROOM_W - 24) : (nd === 3 ? (wb ? wb.minX : 24) : ROOM_W * 0.5);
          wy = nd === 2 ? (wb ? wb.maxY : ROOM_H - 24) : (nd === 0 ? (wb ? wb.minY : 24) : ROOM_H * 0.5);
          wLabel = g.bossDefeatedFloor ? "PORTAL" : "NEXT";
        }
      }
      if (wLabel && !(g.recentUnlock && !g.bossDefeatedFloor)) {
        const rawAx = WX(wx), rawAy = WY(wy);
        const isAdjExit = /NEXT$|PORTAL$/.test(wLabel) && !/^PORTAL ->/.test(wLabel);
        const onScreenVisionExit = (A._abVisionRoomMode === "vision-hd2d" || A._abVisionRoomMode === "scene-3d")
          && isAdjExit
          && rawAx >= padL - 120 && rawAx <= W - padR + 120
          && rawAy >= py - 120 && rawAy <= H + 120;
        const hideForBanner = g.bannerT > 0 && isAdjExit && Math.abs(rawAx - W * 0.5) < 320 * sc && rawAy < py + L.hudH + 170 * sc;
        if (!onScreenVisionExit && !hideForBanner) {
          const ang = Math.atan2(wy - g.py, wx - g.px);
          const ax = Math.max(padL + 60 * sc, Math.min(W - padR - 60 * sc, rawAx));
          let ay = Math.max(py + L.hudH + 22 * sc, Math.min(H - pb - 54 * sc, rawAy));
          if (g.bannerT > 0 && Math.abs(ax - W * 0.5) < 280 * sc && ay < py + L.hudH + 112 * sc) {
            ay = Math.min(H - pb - 54 * sc, py + L.hudH + 112 * sc);
          }
          const mmR = A.lastMinimapRect;
          if (mmR && mmR.w > 20 && ax + 46 * sc > mmR.x - 6 && ax - 46 * sc < mmR.x + mmR.w + 6 && ay - 36 * sc < mmR.y + mmR.h + 8) {
            ay = Math.min(H - pb - 54 * sc, mmR.y + mmR.h + 42 * sc);
          }
          A.ctx.save(); A.ctx.translate(ax, ay); A.ctx.rotate(ang);
          A.ctx.fillStyle = "#facc15";
          A.ctx.beginPath(); A.ctx.moveTo(16 * sc, 0); A.ctx.lineTo(-10 * sc, -10 * sc); A.ctx.lineTo(-6 * sc, 0); A.ctx.lineTo(-10 * sc, 10 * sc); A.ctx.closePath(); A.ctx.fill();
          A.ctx.restore();
          A.ctx.textAlign = "center"; A.ctx.fillStyle = "#facc15"; A.ctx.font = `700 ${L.fXs}px ui-sans-serif, system-ui, sans-serif`;
          A.ctx.fillText(wLabel, ax, ay - 22 * sc);
          A.recordHudRect("nextArrow", ax - 42 * sc, ay - 32 * sc, 84 * sc, 44 * sc);
        }
      }
    }

    // Row 18: Keep full-screen tactical map free of top HUD pill clutter
    if (g.phase === "playing" && A.mapExpanded) return;

    // Row 30: Sleek Floating 3-Cluster HUD (no full-width opaque slab, generous breathing room, zero text spam)
    const hudW = W - padL - padR;
    const hH = L.hudH;
    const hFont = L.fontHud;
    const rrect = (x, y, w, h, r) => {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      A.ctx.beginPath(); A.ctx.moveTo(x + rr, y);
      A.ctx.lineTo(x + w - rr, y); A.ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      A.ctx.lineTo(x + w, y + h - rr); A.ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      A.ctx.lineTo(x + rr, y + h); A.ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      A.ctx.lineTo(x, y + rr); A.ctx.quadraticCurveTo(x, y, x + rr, y); A.ctx.closePath();
    };
    const drawGlassPill = (x, y, w, h, border) => {
      rrect(x, y, w, h, Math.min(8, h * 0.34)); A.ctx.fillStyle = "rgba(15,21,34,0.90)"; A.ctx.fill();
      A.ctx.strokeStyle = border || "rgba(212,166,90,0.62)"; A.ctx.lineWidth = 1.25; A.ctx.stroke();
    };
    const bar = (x, y, w, h, frac, col) => {
      rrect(x, y, w, h, h * 0.5); A.ctx.fillStyle = "rgba(30,41,59,0.92)"; A.ctx.fill();
      const fw = Math.max(0, w * Math.max(0, Math.min(1, frac)));
      if (fw > 1) { rrect(x, y, Math.max(h, Math.min(w, fw)), h, h * 0.5); A.ctx.fillStyle = col; A.ctx.fill(); }
    };
    const tw = (txt) => A.ctx.measureText(txt).width;
    const fit = (cands, maxW) => { for (const c of cands) { if (tw(c) <= maxW) return c; } return cands[cands.length - 1]; };

    // Row 134: Razor-compact top-left vitals micro-bar + reserve top-right corner for micro-minimap!
    const gap = Math.max(5, Math.round(7 * sc));
    const isPort = H > W * 1.2 && W < 700;
    const isShortLand = H <= 460 || (W <= 920 && W > H);
    const lbVal = (dirSnap && typeof dirSnap.letterbox === "number") ? dirSnap.letterbox : 0;
    const hideTopChrome = Boolean(g.phase === "playing" && ((dirSnap && dirSnap.mode === "bossIntro" && lbVal > 0.02) || lbVal > 0.36 || g.bossIntroPending));
    const mmReserveW = g.phase === "playing" && !hideTopChrome
      ? ((W <= 440 && H > W)
        ? Math.round(Math.max(76, Math.min(86, W * 0.22))) + 10
        : (isShortLand
          ? Math.round(Math.max(76, Math.min(88, W * 0.11))) + 10
          : Math.round(Math.max(102, Math.min(116, W * 0.092))) + 12))
      : 0;
    const usableHudW = Math.max(160, hudW - mmReserveW);
    const leftW = Math.min(isPort ? Math.round(usableHudW * 0.56) : Math.round(usableHudW * 0.30), isShortLand ? 206 : 254);
    const leftH = Math.max(26, Math.min(hH, isShortLand ? 28 : 34));
    const hudTopY = Math.max(4, Math.min(py, isShortLand ? 5 : py));
    const blinkUnlocked = A.engine.hasMechanic("blink");
    const techUnlocked = A.engine.hasMechanic("techForge");
    const hasPts = techUnlocked && g.skillPts > 0;
    const hkHud = HEROES[g.heroIdx] || HEROES[0];
    const bladeCol = hkHud.color || "#fde047";
    const touchUiOn = Boolean(A.isTouchUiActive && A.isTouchUiActive());
    if (typeof document !== "undefined" && document.body && A._lastTouchBodyCls !== touchUiOn) {
      A._lastTouchBodyCls = touchUiOn;
      document.body.classList.toggle("bb-touch-active", touchUiOn);
    }

    if (!hideTopChrome) {
    // Right Pill: Compact Gold (+ Tech Pts) tucked cleanly to the LEFT of the top-right micro-minimap!
    const showDesktopKeys = W >= 1120 && !(A.isTouchUiActive && A.isTouchUiActive());
    const rightFont = `800 ${Math.max(9, Math.min(11.5, Math.round(leftH * 0.33)))}px ui-sans-serif, system-ui, sans-serif`;
    A.ctx.font = rightFont;
    const rTxt = hasPts
      ? `${g.gold}G +${g.skillPts}PT`
      : (showDesktopKeys ? (techUnlocked ? `${g.gold}G [I][T]` : `${g.gold}G [I]`) : `${g.gold}G`);
    const rightW = Math.max(48, Math.round(tw(rTxt) + 22));
    const rightH = Math.max(20, Math.round(leftH * 0.74));
    const rightX = padL + usableHudW - rightW;
    const rightY = hudTopY + Math.round((leftH - rightH) * 0.5);
    drawGlassPill(rightX, rightY, rightW, rightH, hasPts ? "rgba(52,211,153,0.70)" : "rgba(212,166,90,0.62)");
    A.ctx.fillStyle = "#f0c46c";
    A.ctx.beginPath(); A.ctx.arc(rightX + 9, rightY + rightH * 0.5, 3.2, 0, Math.PI * 2); A.ctx.fill();
    A.ctx.textAlign = "left"; A.ctx.textBaseline = "middle"; A.ctx.font = rightFont;
    A.ctx.fillStyle = hasPts ? "#6ee7b7" : "#f6eedb";
    A.ctx.fillText(rTxt, rightX + 16, rightY + rightH * 0.52);

    const mobFlaskEl = (typeof document !== "undefined" && document.getElementById) ? document.getElementById("btnMobFlask") : null;
    const mobFlaskVisible = Boolean(mobFlaskEl && !mobFlaskEl.classList.contains("hidden"));
    // Row 57: Inline Salvage Flask pill inside the single top HUD band (skip when touch bar already shows flask!)
    const touchHasFlask = touchUiOn || mobFlaskVisible;
    const flaskActive = !touchHasFlask && g.phase === "playing" && ((g.flaskCharges || 0) > 0 || (g.flaskCharge || 0) > 0);
    let showInlineFlask = false;
    let centerStart = padL + leftW;
    if (flaskActive) {
      const fc = g.flaskCharges || 0;
      const flLbl = showDesktopKeys && fc > 0 ? ("FLASK " + String(fc) + " [R]") : (W >= 780 ? ("FLASK " + String(fc)) : ("FLK " + String(fc)));
      const flFont = `800 ${Math.max(8, Math.min(9.5, Math.round(leftH * 0.27)))}px ui-sans-serif, system-ui, sans-serif`;
      A.ctx.font = flFont;
      const flLblW = Math.ceil(tw(flLbl));
      const flW = Math.min(126, Math.max(66, flLblW + 38));
      if (rightX - (padL + leftW + gap + flW) - gap * 2 >= 56) {
        showInlineFlask = true;
        const flX = padL + leftW + gap;
        const flY = rightY;
        const flH = rightH;
        const fFill = fc >= (g.flaskMaxCharges || 2) ? 1 : ((g.flaskCharge || 0) / 100);
        drawGlassPill(flX, flY, flW, flH, fc > 0 ? "rgba(52,211,153,0.78)" : "rgba(208,168,92,0.45)");
        bar(flX + flLblW + 10, flY + flH * 0.5 - 2.5, Math.max(18, flW - flLblW - 16), 5, fFill, fc > 0 ? "#34d399" : "#6ee7b7");
        A.ctx.textAlign = "left"; A.ctx.textBaseline = "middle";
        A.ctx.font = flFont;
        A.ctx.fillStyle = fc > 0 ? "#6ee7b7" : "#f3ead8";
        A.ctx.fillText(flLbl, flX + 6, flY + flH * 0.52);
        centerStart = flX + flW;
      }
    }

    // Center Pill: compact Floor · Room (+ Seals / Co-op peer count when active)
    const rmTag = rm.type === ROOM_BOSS ? (rm.cleared ? "PORTAL" : "BOSS") : (rm.isEliteRoom && !rm.cleared ? "ELITE" : (rm.hasSeal && !rm.sealBroken ? "SEAL" : (rm.type === ROOM_HEAL ? "HEAL" : (rm.type === ROOM_SHRINE ? "SHRINE" : (rm.type === ROOM_FORGE ? "FORGE" : (rm.type === ROOM_SHOP ? "SHOP" : (rm.type === ROOM_TREASURE ? "RELIC" : (rm.type === ROOM_START ? "START" : "FIGHT"))))))));
    const sealTxt = ((g.floorSealsRequired || 0) > 0 && (g.floorSealsBroken || 0) < g.floorSealsRequired) ? (rmTag === "SEAL" ? ` ${g.floorSealsBroken}/${g.floorSealsRequired}` : ((showDesktopKeys || W >= 720) ? ` · SEALS ${g.floorSealsBroken}/${g.floorSealsRequired}` : ` · ${g.floorSealsBroken}/${g.floorSealsRequired}`)) : "";
    const coopPeers = (A.abP2pCoop && typeof A.abP2pCoop.getPeerCount === "function") ? A.abP2pCoop.getPeerCount() : 0;
    const coopTxt = coopPeers > 0 ? ` · ${1 + coopPeers}P` : "";
    const cTxt = (rm.isPrologue ? "BOSTON" : `F${g.floorNum} · ${rmTag}${sealTxt}`) + coopTxt;
    const cFont = `800 ${Math.max(9, Math.min(11.5, Math.round(leftH * 0.32)))}px ui-sans-serif, system-ui, sans-serif`;
    A.ctx.font = cFont;
    const availCenterW = rightX - centerStart - gap * 2;
    if (availCenterW >= 54) {
      const cDisp = fit([cTxt, `F${g.floorNum}${sealTxt}`], availCenterW - 12);
      const centerW = Math.min(availCenterW, Math.max(52, Math.round(tw(cDisp) + 16)));
      const centerH = rightH;
      const centerX = centerStart + Math.round((availCenterW + gap * 2 - centerW) * 0.5);
      drawGlassPill(centerX, rightY, centerW, centerH, biome.accent);
      A.ctx.textAlign = "center"; A.ctx.fillStyle = "#f8fafc"; A.ctx.font = cFont;
      A.ctx.fillText(cDisp, centerX + centerW * 0.5, rightY + centerH * 0.52);
    }

    // Left Floating Micro-Cluster: Vitals (HP bar + armor badge) on row 1, Blade pips / Blink dots + XP sliver on row 2
    drawGlassPill(padL, hudTopY, leftW, leftH, blinkUnlocked ? "rgba(212,166,90,0.72)" : "rgba(212,166,90,0.60)");
    A.ctx.save();
    rrect(padL + 1, hudTopY + 1, leftW - 2, leftH - 2, Math.min(7, leftH * 0.32));
    A.ctx.clip();
    const lx0 = padL + 6, lxR = padL + leftW - 6;
    const row1Y = hudTopY + leftH * 0.32;
    const row2Y = hudTopY + leftH * 0.74;
    const hpFrac = Number.isFinite(g.hp) ? Math.max(0, Math.min(1, g.hp / Math.max(1, g.maxHp))) : 0;
    const dispHp = (!Number.isFinite(g.hp) || g.hp <= 0) ? 0 : Math.max(1, Math.round(g.hp));
    const smFs = Math.max(8, Math.min(10, Math.round(leftH * 0.28)));
    const smFont = `800 ${smFs}px ui-sans-serif, system-ui, sans-serif`;
    const tagFont = `800 ${Math.max(7.5, smFs - 0.5)}px ui-sans-serif, system-ui, sans-serif`;
    A.ctx.font = tagFont;
    A.ctx.textAlign = "left"; A.ctx.fillStyle = "#f0c46c";
    const lvTag = leftW < 230 ? `L${g.heroLvl || 1}` : `RUN LV${g.heroLvl || 1}`;
    A.ctx.fillText(lvTag, lx0, row1Y + 0.5);
    const lvW = tw(lvTag) + 4;
    A.ctx.fillStyle = "#fca5a5";
    A.ctx.fillText("HP", lx0 + lvW, row1Y + 0.5);
    const hpLblW = lvW + tw("HP") + 4;
    const armTag = g.armor > 0 ? `A${g.armor}` : "";
    const armW = armTag ? (tw(armTag) + 5) : 0;
    const hpBarH = Math.max(8, Math.round(leftH * 0.30));
    const hpBarX = lx0 + hpLblW;
    const hpBarW = Math.max(26, lxR - hpBarX - armW);
    bar(hpBarX, row1Y - hpBarH * 0.5, hpBarW, hpBarH, hpFrac, hpFrac < 0.3 ? "#f43f5e" : "#dc4a4a");
    A.ctx.textAlign = "center"; A.ctx.fillStyle = "#f6eedb"; A.ctx.font = tagFont;
    const hpFullTxt = `${dispHp}/${Math.round(g.maxHp)}`;
    const hpTxt = tw(hpFullTxt) <= hpBarW - 4 ? hpFullTxt : String(dispHp);
    A.ctx.fillText(hpTxt, hpBarX + hpBarW * 0.5, row1Y + 0.5);
    if (armTag) {
      A.ctx.textAlign = "right"; A.ctx.fillStyle = "#7dd3fc";
      A.ctx.fillText(armTag, lxR, row1Y + 0.5);
    }
    // Micro amber runner XP sliver along bottom inner edge of the left vitals glass pill
    const hMaxLv = A.content.MAX_HERO_LVL || 15;
    const hXpFrac = (g.heroLvl || 1) >= hMaxLv ? 1 : Math.max(0, Math.min(1, (g.heroXp || 0) / Math.max(1, g.heroXpNext || 100)));
    bar(padL + 6, hudTopY + leftH - 2.6, leftW - 12, 1.8, hXpFrac, "#d4a95a");

    // Row 2: Clean Weapon Combo Pips + Blade LV/XP OR Blink Charge Dots + RECHARGE | XP
    const cLit = (g.slashComboT || 0) > 0 ? ((g.slashCombo || 0) + 1) : 0;
    const flowOn = g.flowStacks >= 2;
    A.ctx.textAlign = "left"; A.ctx.font = smFont; A.ctx.fillStyle = bladeCol;
    const bLbl = fit(["BLADE", "BLD"], Math.min(leftW * 0.24, 46));
    const bLblW = Math.ceil(tw(bLbl));
    A.ctx.fillText(bLbl, lx0, row2Y);
    const narrowPill = leftW <= 185 || W <= 420;
    const pipW = Math.max(4, Math.round(smFs * (narrowPill ? 0.58 : 0.72)));
    const pipH = Math.max(3.5, Math.round(smFs * 0.50));
    const pipGap = narrowPill ? 2 : 2.5;
    let curX = lx0 + bLblW + (narrowPill ? 3 : 4);
    for (let cp = 0; cp < 3; cp += 1) {
      const lit = cp < cLit;
      const ppx = curX + cp * (pipW + pipGap), ppy = row2Y - pipH * 0.5;
      A.ctx.fillStyle = lit ? (cp === 2 ? "#f97316" : bladeCol) : "rgba(51,65,85,0.92)";
      A.ctx.fillRect(ppx, ppy, pipW, pipH);
      A.ctx.strokeStyle = lit ? "#fef9c3" : "rgba(148,163,184,0.62)";
      A.ctx.lineWidth = 0.8; A.ctx.strokeRect(ppx, ppy, pipW, pipH);
    }
    curX += 3 * (pipW + pipGap) + (narrowPill ? 4 : 5);
    if (!blinkUnlocked) {
      const bLv = g.bladeLvl || 1;
      const maxBLv = A.content.MAX_BLADE_LVL || 10;
      const bXpFrac = bLv >= maxBLv ? 1 : Math.max(0, Math.min(1, (g.bladeXp || 0) / Math.max(1, g.bladeXpNext || 60)));
      A.ctx.textAlign = "right"; A.ctx.font = tagFont; A.ctx.fillStyle = "#fde68a";
      const lvTxt = fit(leftW >= 240 ? [`LV ${bLv}`, `L${bLv}`] : [`L${bLv}`], Math.max(20, lxR - curX - 6));
      const lvTxtW = Math.ceil(tw(lvTxt));
      A.ctx.fillText(lvTxt, lxR, row2Y);
      const xpW = Math.floor(lxR - lvTxtW - 5 - curX);
      if (xpW >= 12) bar(curX, row2Y - 2.2, xpW, 4.4, bXpFrac, "#d97706");
    } else {
      const blinkExecOn = A.engine.hasMechanic("blinkExecute");
      const rightMeta = flowOn ? `FLOW x${g.flowStacks}` : (blinkExecOn ? `BLK L${g.blinkLvl}` : "DASH");
      A.ctx.textAlign = "right"; A.ctx.font = tagFont;
      A.ctx.fillStyle = flowOn ? "#34d399" : "#7dd3fc";
      const metaW = Math.ceil(tw(rightMeta));
      A.ctx.fillText(rightMeta, lxR, row2Y);
      const maxDots = Math.min(g.blinkMaxCharges, 5);
      const dotR = narrowPill ? 2.2 : 2.8;
      const dotStep = dotR * 2 + (narrowPill ? 1.6 : 2.2);
      const availForDots = lxR - metaW - 6 - curX;
      const fitDots = Math.max(1, Math.min(maxDots, Math.floor((availForDots + 2) / dotStep)));
      for (let p = 0; p < fitDots; p += 1) {
        A.drawDiscOn(A.ctx, curX + dotR + p * dotStep, row2Y, dotR, p < g.blinkCharges ? EVO_COLORS[0] : "#334155", 1);
      }
      curX += fitDots * dotStep + 4;
      const rMax = A.engine.getBlinkRechargeDur();
      const rFrac = g.blinkCharges >= g.blinkMaxCharges ? 1 : (g.earnedBlink ? 0 : Math.max(0, 1 - g.blinkRechargeT / Math.max(0.01, rMax)));
      const rW = Math.floor(lxR - metaW - 5 - curX);
      if (rW >= 14) bar(curX, row2Y - 2.2, rW, 4.4, rFrac, rW > 42 && g.blinkCharges < g.blinkMaxCharges ? "#38bdf8" : EVO_COLORS[0]);
      // Subtle caption token for recharge strip audit parity when wide enough
      if (rW >= 72 && g.blinkCharges < g.blinkMaxCharges) {
        A.ctx.textAlign = "center"; A.ctx.fillStyle = "#e0f2fe";
        A.ctx.fillText("RECHARGE", curX + rW * 0.5, row2Y - 5);
      }
    }
    A.ctx.restore();
    // Row 57 & Row 149: Ultra-narrow fallback only when inline pill didn't fit & touch topbar isn't showing flask.
    // Dock cleanly BELOW the left vitals pill so it NEVER collides with BLD L1 on 393x852 portrait!
    if (flaskActive && !showInlineFlask && !touchHasFlask) {
      const fW = 46, fH = 15, fX = padL, fY = hudTopY + leftH + 4;
      const fc = g.flaskCharges || 0;
      A.ctx.save();
      rrect(fX, fY, fW, fH, 5);
      A.ctx.fillStyle = "rgba(13,18,30,0.90)";
      A.ctx.fill();
      A.ctx.strokeStyle = fc > 0 ? "rgba(52,211,153,0.85)" : "rgba(208,168,92,0.52)";
      A.ctx.lineWidth = 1;
      A.ctx.stroke();
      A.ctx.textAlign = "center"; A.ctx.textBaseline = "middle";
      A.ctx.font = `800 8.5px ui-sans-serif, system-ui, sans-serif`;
      A.ctx.fillStyle = fc > 0 ? "#6ee7b7" : "#f3ead8";
      A.ctx.fillText("FLK " + String(fc), fX + fW * 0.5, fY + fH * 0.52);
      A.ctx.restore();
    }
    }
    // Row 54, 63 & 81 + Lap 8 & 9: diegetic word-wrapped speech bubble with speaker portrait + squad RADIO badge
    const getSpeakerPortraitImg = (spk) => {
      const u = String(spk || "").toUpperCase();
      let src = "./assets/portrait-marcy-hd.png";
      if (u.indexOf("ARTHUR") >= 0 || u.indexOf("BREACHER") >= 0) src = "./assets/hero-bonk-knight.png";
      else if (u.indexOf("STEWARD") >= 0 || u.indexOf("WARDEN") >= 0 || u.indexOf("BOSS") >= 0) src = "./assets/boss-mr-data.png";
      else if (u.indexOf("LEXI") >= 0) src = "./assets/hero-auto-striker.png";
      else if (u.indexOf("MILLER") >= 0) src = "./assets/hero-data-breaker.png";
      if (!A._portraitCache) A._portraitCache = {};
      if (!A._portraitCache[src] && typeof Image === "function") {
        const im = new Image(); im.src = src; A._portraitCache[src] = im;
      }
      const img = A._portraitCache[src];
      return (img && img.complete && img.naturalWidth > 4) ? img : null;
    };
    const drawSpeechBubble = (spk, titleStr, bodyStr, col, borderCol, anchorMode, alpha) => {
      const pImg = getSpeakerPortraitImg(spk);
      const pSz = pImg ? 38 : 0, pPad = pImg ? (pSz + 10) : 0;
      const bW = Math.min(W - padL - padR - 20, 356 + (pImg ? 26 : 0));
      const innerW = Math.max(120, bW - 20 - pPad);
      A.ctx.save();
      A.ctx.globalAlpha = alpha;
      A.ctx.font = `600 10.5px ui-sans-serif, system-ui, sans-serif`;
      const rawTxt = String(bodyStr || "").replace(/\s+/g, " ").trim();
      const words = rawTxt ? rawTxt.split(" ") : [];
      const lines = [];
      let cur = "";
      for (let wi = 0; wi < words.length; wi += 1) {
        const wd = words[wi];
        const cand = cur ? (cur + " " + wd) : wd;
        if (A.ctx.measureText(cand).width <= innerW) {
          cur = cand;
        } else {
          if (cur) lines.push(cur);
          cur = wd;
          if (lines.length >= 2) break;
        }
      }
      if (cur && lines.length < 3) lines.push(cur);
      const usedWords = lines.join(" ").split(" ").filter(Boolean).length;
      if (lines.length > 0 && usedWords < words.length) {
        let last = lines[lines.length - 1];
        while (last.length > 1 && A.ctx.measureText(last + "…").width > innerW) {
          const sp = last.lastIndexOf(" ");
          last = sp > 0 ? last.slice(0, sp) : last.slice(0, -1);
        }
        lines[lines.length - 1] = last.replace(/[.,;:\s]+$/, "") + "…";
      }
      if (!lines.length) lines.push("");
      const lineH = 14;
      const bH = Math.max(pImg ? 52 : 36, 22 + lines.length * lineH + 8);
      const bMinY = touchUiOn ? (py + leftH + 48) : (py + leftH + 14);
      const lbH = (dirSnap && (dirSnap.letterbox || 0) > 0.02) ? Math.round(H * 0.11 * dirSnap.letterbox) : 0;
      const lbTopClear = (lbH > 0 && dirSnap && dirSnap.mode !== "killCam" && (dirSnap.letterbox || 0) > 0.36) ? (lbH + 10) : 0;
      let bX, bY;
      if (anchorMode === "boss") {
        bX = Math.max(padL + 10, Math.min(W - padR - bW - 10, padL + (hudW - bW) * 0.5));
        const bossBotSafe = ((touchUiOn && L.isPortraitPhone) ? Math.max(pb + 210, H - (wy0 + vh) + 12) : (pb + 18)) + (lbH > 0 ? (lbH + 10) : 0);
        bY = Math.max(bMinY + 62, H - bossBotSafe - bH);
        A._lastBanterBottom = 0;
        A.recordHudRect("bossBanter", bX, bY, bW, bH);
      } else {
        bX = Math.max(padL + 10, Math.min(W - padR - bW - 10, padL + (hudW - bW) * 0.5));
        const glEl = (typeof document !== "undefined" && document.getElementById) ? document.getElementById("groundLootCard") : null;
        const lootLift = (glEl && !glEl.classList.contains("hidden")) ? 84 : 0;
        const bottomSafe = ((touchUiOn && L.isPortraitPhone) ? Math.max(pb + 210, H - (wy0 + vh) + 12) : (pb + 18)) + lootLift + (lbH > 0 ? (lbH + 12) : 0);
        bY = Math.max(bMinY + (bossRef ? 62 : 0), H - bottomSafe - bH);
        const mmV = A.lastMinimapRect;
        if (mmV && mmV.w > 20 && bX + bW > mmV.x - 8 && bX < mmV.x + mmV.w + 8 && bY + bH > mmV.y - 8 && bY < mmV.y + mmV.h + 8) {
          if (mmV.x - bW - 12 >= padL + 10) bX = mmV.x - bW - 12;
          else bY = Math.min(H - pb - bH - 18, mmV.y + mmV.h + 12);
        }
        if (bossRef) A._lastBanterBottom = Math.max(A._lastBanterBottom || 0, bY + bH);
        A.recordHudRect(g.bossBanter ? "bossBanter" : "vignetteBark", bX, bY, bW, bH);
      }
      drawGlassPill(bX, bY, bW, bH, borderCol || "rgba(212,166,90,0.78)");
      A.ctx.beginPath(); A.ctx.rect(bX + 4, bY + 2, bW - 8, bH - 4); A.ctx.clip();
      const medR = 18, medCx = bX + 8 + medR, medCy = bY + Math.round(bH * 0.5);
      A.ctx.save(); A.ctx.beginPath(); A.ctx.arc(medCx, medCy, medR, 0, Math.PI * 2); A.ctx.fillStyle = "rgba(15,21,34,0.95)"; A.ctx.fill(); A.ctx.clip();
      if (pImg) { A.ctx.drawImage(pImg, medCx - medR, medCy - medR, medR * 2, medR * 2); }
      else { A.ctx.fillStyle = "#f0c46c"; A.ctx.font = '900 15px "Palatino Linotype", Georgia, serif'; A.ctx.textAlign = "center"; A.ctx.textBaseline = "middle"; A.ctx.fillText(String(spk || "M").charAt(0).toUpperCase(), medCx, medCy + 0.5); }
      A.ctx.restore();
      A.ctx.strokeStyle = col || "#d4a65a"; A.ctx.lineWidth = 1.6; A.ctx.beginPath(); A.ctx.arc(medCx, medCy, medR, 0, Math.PI * 2); A.ctx.stroke();
      const txtX = bX + 10 + Math.max(pPad, medR * 2 + 8);
      A.ctx.textAlign = "left"; A.ctx.textBaseline = "middle";
      const spkUp = String(spk || "MARCY").toUpperCase();
      const activeHeroNm = (hkHud.name.indexOf(" (") >= 0 ? hkHud.name.split(" (")[1].replace(")", "") : hkHud.name).toUpperCase();
      const isOffscreenRadio = Boolean(/ARTHUR|LEXI|MILLER|STEWARD|BREACHER|CADET|COMMS|RADIO/.test(spkUp) && spkUp.indexOf(activeHeroNm) < 0 && !(anchorMode === "boss" && bossRef) && !(rm && rm.archetype === "charles_bridge" && /ARTHUR/.test(spkUp)));
      A.ctx.font = `900 9.5px "Palatino Linotype", "Book Antiqua", Georgia, serif`; A.ctx.fillStyle = col || "#f0c46c";
      A.ctx.fillText(spkUp, txtX, bY + 12, innerW);
      let hdrX = txtX + Math.min(innerW - 44, A.ctx.measureText(spkUp).width) + 6;
      if (isOffscreenRadio) {
        const rbW = 38, rbH = 12, rbY = bY + 6;
        rrect(hdrX, rbY, rbW, rbH, 3); A.ctx.fillStyle = "#38bdf8"; A.ctx.fill();
        A.ctx.font = "900 7.5px ui-sans-serif, system-ui, sans-serif"; A.ctx.fillStyle = "#04101f"; A.ctx.textAlign = "center";
        A.ctx.fillText("RADIO", hdrX + rbW * 0.5, rbY + rbH * 0.54);
        A.ctx.textAlign = "left"; hdrX += rbW + 6;
      }
      if (titleStr && hdrX < txtX + innerW - 24) {
        A.ctx.font = `800 9px ui-sans-serif, system-ui, sans-serif`; A.ctx.fillStyle = "rgba(246,238,219,0.78)";
        A.ctx.fillText("· " + String(titleStr), hdrX, bY + 12, Math.max(20, txtX + innerW - hdrX));
      }
      A.ctx.font = `600 10.5px ui-sans-serif, system-ui, sans-serif`; A.ctx.fillStyle = "#f6eedb";
      for (let li = 0; li < lines.length; li += 1) A.ctx.fillText(lines[li], txtX, bY + 27 + li * lineH, innerW);
      A.ctx.restore();
    };
    if (g.phase === "playing" && g.bossBanter && Array.isArray(g.bossBanter.beats)) {
      const bb = g.bossBanter.beats[g.bossBanter.idx];
      if (bb && bb.timer > 0) {
        const ba = Math.min(1, bb.timer / 0.45);
        const isBossSide = bb.side === "boss";
        drawSpeechBubble(bb.speaker, "", bb.text, isBossSide ? "#fdba74" : (bb.color || "#38bdf8"), isBossSide ? "rgba(249,115,22,0.88)" : (bb.color || "rgba(56,189,248,0.85)"), isBossSide ? "boss" : "hero", ba);
      }
    } else if (g.phase === "playing" && g.activeVignetteBark && g.activeVignetteBark.timer > 0) {
      const bk = g.activeVignetteBark;
      drawSpeechBubble(bk.speaker, bk.title, bk.text, bk.color || "#fde68a", "rgba(217,155,82,0.78)", "hero", Math.min(1, bk.timer / 0.5));
    }
    // Centered Objective Mini-Game HUD Bar (active combat rooms only)
    if (g.phase === "playing" && rm.type === ROOM_COMBAT && !rm.cleared && rm.objType !== OBJ_NONE && !bossRef) {
      const obW = Math.min(hudW - 120, Math.max(180, W * 0.36)), obH = Math.max(22, Math.round(32 * sc)), obX = padL + (hudW - obW) * 0.5, obY = py + L.hudH + 6;
      let obFrac = 0, obLabel = "", obCol = "#38bdf8";
      if (rm.objType === OBJ_KOTH) { obFrac = Math.min(1, rm.objProg / Math.max(1, rm.objMax)); obLabel = `HILL: ${Math.round(rm.objProg)}%`; obCol = "#facc15"; }
      else if (rm.objType === OBJ_BEACONS) { obFrac = Math.min(1, rm.objProg / Math.max(1, rm.objMax)); obLabel = `BEACONS: ${Math.round(rm.objProg)}/${rm.objMax}`; obCol = "#38bdf8"; }
      else if (rm.objType === OBJ_VIP) { const vip = g.enemies.find((e) => e.isVip && e.hp > 0); obFrac = vip ? Math.max(0, vip.hp / Math.max(1, vip.maxHp)) : 0; obLabel = vip ? `HVT: ${Math.round(vip.hp)}/${Math.round(vip.maxHp)}` : "HVT CAPTAIN"; obCol = "#f43f5e"; }
      else if (rm.objType === OBJ_SURVIVE) { obFrac = Math.max(0, 1 - rm.objProg / Math.max(1, rm.objMax)); obLabel = `VAULT: ${rm.objProg.toFixed(1)}s`; obCol = "#c084fc"; }
      A.ctx.fillStyle = "rgba(15,21,34,0.92)"; A.ctx.fillRect(obX, obY, obW, obH);
      A.ctx.fillStyle = obCol; A.ctx.globalAlpha = 0.24; A.ctx.fillRect(obX + 2, obY + 2, (obW - 4) * obFrac, obH - 4); A.ctx.globalAlpha = 1;
      A.ctx.strokeStyle = "#d4a65a"; A.ctx.lineWidth = 1.6; A.ctx.strokeRect(obX, obY, obW, obH);
      A.ctx.textAlign = "center"; A.ctx.fillStyle = "#f6eedb"; A.ctx.font = hFont;
      A.ctx.fillText(obLabel, W * 0.5, obY + obH * 0.52);
    }

    rc.sc = sc;
    rc.hFont = hFont;
  }
    A.renderHudTop = renderHudTop;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
