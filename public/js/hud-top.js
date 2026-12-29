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
        const th = (e.kind === 10 ? 185 : (e.kind >= 7 ? 132 : (e.kind === 1 ? 96 : 64))) * sc;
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
      A.drawRingOn(A.ctx, pex, pey, 68 * sc, "#facc15", 0.95, 7 * sc);
      const qtxt = g.qte.btn === 0 ? "[A] PARRY!" : (g.qte.btn === 1 ? "[B] JUMP!" : "[LB] BLINK!");
      A.ctx.fillStyle = "rgba(8,12,24,0.95)"; A.ctx.fillRect(pex - 115 * sc, pey - 122 * sc, 230 * sc, 46 * sc);
      A.ctx.strokeStyle = "#facc15"; A.ctx.lineWidth = 3; A.ctx.strokeRect(pex - 115 * sc, pey - 122 * sc, 230 * sc, 46 * sc);
      A.ctx.fillStyle = "#facc15"; A.ctx.font = `700 ${L.fSm}px ui-sans-serif, system-ui, sans-serif`; A.ctx.fillText(qtxt, pex, pey - 99 * sc);
    }
    for (const r of g.rings) {
      const [rxP, ryP] = r.z > 0 ? P3(r.x, r.y, r.z) : [WX(r.x), WY(r.y)];
      A.drawRingOn(A.ctx, rxP, ryP, r.r * sxScale, r.color, Math.max(0, r.life / r.maxLife), 6 * sc);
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
      const ps = pt.size * CAM_ZOOM;
      A.ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife); A.ctx.fillStyle = pt.color; A.ctx.fillRect(ptx - ps * 0.5, pty - ps * 0.5, ps, ps);
    }
    A.ctx.globalAlpha = 1; A.ctx.font = `700 ${Math.round(L.fXs * 1.25)}px ui-sans-serif, system-ui, sans-serif`;
    for (const ft of g.texts) {
      const [ftx, fty] = ft.z > 0 ? P3(ft.x, ft.y, ft.z) : [WX(ft.x), WY(ft.y)];
      A.ctx.fillStyle = ft.color; A.ctx.fillText(ft.text, ftx, fty);
    }
    const prompt = A.engine.interactPrompt();
    if (prompt) {
      const dispPrompt = A.formatInteractText(prompt.text);
      const [pxp, pyp] = P3(prompt.x, prompt.y, prompt.z + 52);
      const pw = Math.max(210 * sc, (dispPrompt.length * 10 + 28) * sc), ph = 34 * sc;
      A.ctx.fillStyle = "rgba(15,12,36,0.94)"; A.ctx.fillRect(pxp - pw * 0.5, pyp - ph * 0.5, pw, ph);
      A.ctx.strokeStyle = "#fde047"; A.ctx.lineWidth = 2.5; A.ctx.strokeRect(pxp - pw * 0.5, pyp - ph * 0.5, pw, ph);
      A.ctx.fillStyle = "#fef08a"; A.ctx.fillText(dispPrompt, pxp, pyp + 1);
    }
    A.ctx.restore(); // End world viewport clip before HUD & Compass
    sc = hudSc;

    // Edge Waypoint Compass when room is cleared
    if (rm.cleared && g.phase === "playing") {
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
          wx = nd === 1 ? ROOM_W - 24 : (nd === 3 ? 24 : ROOM_W * 0.5);
          wy = nd === 2 ? ROOM_H - 24 : (nd === 0 ? 24 : ROOM_H * 0.5);
          wLabel = g.bossDefeatedFloor ? "-> PORTAL" : "-> NEXT";
        }
      }
      if (wLabel) {
        const ang = Math.atan2(wy - g.py, wx - g.px);
        const ax = Math.max(padL + 60 * sc, Math.min(W - padR - 60 * sc, WX(wx)));
        const ay = Math.max(wy0 + 54 * sc, Math.min(H - pb - 54 * sc, WY(wy)));
        A.ctx.save(); A.ctx.translate(ax, ay); A.ctx.rotate(ang);
        A.ctx.fillStyle = "#facc15";
        A.ctx.beginPath(); A.ctx.moveTo(16 * sc, 0); A.ctx.lineTo(-10 * sc, -10 * sc); A.ctx.lineTo(-6 * sc, 0); A.ctx.lineTo(-10 * sc, 10 * sc); A.ctx.closePath(); A.ctx.fill();
        A.ctx.restore();
        A.ctx.textAlign = "center"; A.ctx.fillStyle = "#facc15"; A.ctx.font = `700 ${L.fXs}px ui-sans-serif, system-ui, sans-serif`;
        A.ctx.fillText(wLabel, ax, ay - 22 * sc);
      }
    }

    // Row 18: Keep full-screen tactical map free of top HUD pill clutter
    if (g.phase === "playing" && A.mapExpanded) return;

    // Labelled 4-Pill Top HUD Header — every gauge carries a clear self-explanatory caption
    // (1 row landscape/desktop, 2x2 rows on portrait phones).
    const hudW = W - padL - padR;
    A.ctx.fillStyle = "rgba(6,10,22,0.94)"; A.ctx.fillRect(padL, py, hudW, L.hudH);
    A.ctx.strokeStyle = "rgba(148,163,184,0.35)"; A.ctx.lineWidth = 1.5; A.ctx.strokeRect(padL, py, hudW, L.hudH);
    A.ctx.fillStyle = biome.accent; A.ctx.fillRect(padL, py + L.hudH - 3, hudW, 3);
    const PL = layoutHudPills(L, padL, py, hudW, sc);
    const hFont = L.fontHud;
    const drawPill = (p, border) => { A.ctx.fillStyle = "rgba(15,23,42,0.92)"; A.ctx.fillRect(p.x, p.y, p.w, p.h); A.ctx.strokeStyle = border; A.ctx.lineWidth = 1.5; A.ctx.strokeRect(p.x, p.y, p.w, p.h); };
    const clipIn = (p, fn) => { A.ctx.save(); A.ctx.beginPath(); A.ctx.rect(p.x + 2, p.y + 1, Math.max(10, p.w - 4), p.h - 2); A.ctx.clip(); fn(); A.ctx.restore(); };
    // Pick the longest caption that fits (desktop gets words, handheld/phone gets crisp abbreviations)
    const fit = (cands, maxW) => { for (const c of cands) { if (A.ctx.measureText(c).width <= maxW) return c; } return cands[cands.length - 1]; };
    const tw = (txt) => A.ctx.measureText(txt).width;
    const bar = (x, y, w, h, frac, col) => {
      A.ctx.fillStyle = "#1e293b"; A.ctx.fillRect(x, y, w, h);
      A.ctx.fillStyle = col; A.ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
      A.ctx.strokeStyle = "rgba(226,232,240,0.55)"; A.ctx.lineWidth = 1; A.ctx.strokeRect(x, y, w, h);
    };

    // Pill 1: Vitals — "HP" caption + health bar + value, ARM (armor) when there is room
    const P1 = PL.p1;
    drawPill(P1, "rgba(239,68,68,0.65)");
    clipIn(P1, () => {
      const cy = P1.y + P1.h * 0.52;
      A.ctx.textAlign = "left"; A.ctx.font = hFont;
      A.ctx.fillStyle = "#fca5a5"; A.ctx.fillText("HP", P1.x + 6, cy);
      const hpFrac = Number.isFinite(g.hp) ? Math.max(0, Math.min(1, g.hp / Math.max(1, g.maxHp))) : 0;
      const dispHp = (!Number.isFinite(g.hp) || g.hp <= 0) ? 0 : Math.max(1, Math.round(g.hp));
      const hbx = P1.x + 10 + tw("HP");
      const armTxt = fit([`ARM ${g.armor}`, `A${g.armor}`], P1.w * 0.3);
      const hpTxt = fit([`${dispHp}/${Math.round(g.maxHp)}`, `${dispHp}`], P1.w * 0.32);
      const room = P1.x + P1.w - 6 - tw(armTxt) - 6 - tw(hpTxt) - 5 - hbx;
      const hbw = Math.max(24, Math.min(Math.round(P1.w * 0.46), room));
      const hbh = Math.max(8, Math.round(P1.h * 0.4));
      bar(hbx, P1.y + (P1.h - hbh) * 0.5, hbw, hbh, hpFrac, "#ef4444");
      A.ctx.fillStyle = "#f8fafc"; A.ctx.fillText(hpTxt, hbx + hbw + 5, cy);
      A.ctx.textAlign = "right"; A.ctx.fillStyle = "#38bdf8"; A.ctx.fillText(armTxt, P1.x + P1.w - 6, cy);
    });

    // Pill 2: Combat — ALWAYS shows the 3-tier Blade combo pips; adds Blink charges + split
    // RECHARGE | XP strip once Blink unlocks. Every meter has its own caption.
    const P2 = PL.p2;
    const blinkUnlocked = A.engine.hasMechanic("blink");
    drawPill(P2, blinkUnlocked ? "rgba(56,189,248,0.72)" : "rgba(250,204,21,0.72)");
    clipIn(P2, () => {
      const hkHud = HEROES[g.heroIdx] || HEROES[0];
      const bladeCol = hkHud.color || "#fde047";
      const cdDur = Math.max(0.12, A.engine.getSlashCooldown ? A.engine.getSlashCooldown() : ((hkHud.attackKit && hkHud.attackKit.cd) || 0.26));
      const sFrac = g.slashCd <= 0 ? 1 : Math.max(0, 1 - g.slashCd / cdDur);
      const cLit = (g.slashComboT || 0) > 0 ? ((g.slashCombo || 0) + 1) : 0;
      const bladeDmgNow = Math.round(A.engine.getSlashDmg());
      const fs = Math.max(8, Math.round(P2.h * 0.22));
      const smFont = `800 ${fs}px ui-sans-serif, system-ui, sans-serif`;
      const tagFont = `800 ${Math.max(7, fs - 1)}px ui-sans-serif, system-ui, sans-serif`;
      const x0 = P2.x + 6, xR = P2.x + P2.w - 6;
      const yTop = P2.y + P2.h * 0.22, yMid = P2.y + P2.h * 0.51, yBot = P2.y + P2.h * 0.80;
      // Blade row: caption, 3 combo pips (3rd = orange finisher), READY cooldown bar, right value
      const drawBladeRow = (y, rightTxt, rightCol) => {
        A.ctx.textAlign = "left"; A.ctx.font = smFont; A.ctx.fillStyle = bladeCol;
        const bLbl = fit(["BLADE", "BLD"], P2.w * 0.2);
        A.ctx.fillText(bLbl, x0, y);
        const pipW = Math.max(7, Math.round(fs * 0.85)), pipH = Math.max(5, Math.round(fs * 0.62)), pipGap = 3;
        const pipX = x0 + tw(bLbl) + 5;
        for (let cp = 0; cp < 3; cp += 1) {
          const lit = cp < cLit;
          A.ctx.fillStyle = lit ? (cp === 2 ? "#f97316" : bladeCol) : "#334155";
          A.ctx.fillRect(pipX + cp * (pipW + pipGap), y - pipH * 0.5, pipW, pipH);
          A.ctx.strokeStyle = lit ? "#fef9c3" : "rgba(148,163,184,0.55)"; A.ctx.lineWidth = 1;
          A.ctx.strokeRect(pipX + cp * (pipW + pipGap), y - pipH * 0.5, pipW, pipH);
        }
        A.ctx.textAlign = "right"; A.ctx.font = smFont; A.ctx.fillStyle = rightCol;
        A.ctx.fillText(rightTxt, xR, y);
        const rdyX = pipX + 3 * (pipW + pipGap) + 4;
        const rdyRoom = xR - tw(rightTxt) - 6 - rdyX;
        A.ctx.font = tagFont;
        const rdyLbl = rdyRoom > 70 ? "READY" : "RDY";
        if (rdyRoom > tw(rdyLbl) + 18) {
          A.ctx.textAlign = "left"; A.ctx.fillStyle = sFrac >= 1 ? "#fef08a" : "#94a3b8";
          A.ctx.fillText(rdyLbl, rdyX, y);
          const bx = rdyX + tw(rdyLbl) + 3;
          bar(bx, y - 2, Math.min(60, rdyRoom - tw(rdyLbl) - 3), 4, sFrac, bladeCol);
        }
      };

      if (!blinkUnlocked) {
        // Pre-Blink: Blade header + Blade LV/XP strip + unlock hint, then combo row
        const bLv = g.bladeLvl || 1;
        const maxBLv = A.content.MAX_BLADE_LVL || 10;
        const bXpFrac = bLv >= maxBLv ? 1 : Math.max(0, Math.min(1, (g.bladeXp || 0) / Math.max(1, g.bladeXpNext || 60)));
        A.ctx.textAlign = "left"; A.ctx.font = smFont; A.ctx.fillStyle = bladeCol;
        const bladeLbl = hkHud.hudBladeLabel || "BLADE";
        const hdr = fit([`${bladeLbl} LV${bLv}`, `BLADE LV${bLv}`, `LV${bLv}`], P2.w * 0.56);
        A.ctx.fillText(hdr, x0, P2.y + P2.h * 0.28);
        A.ctx.textAlign = "right"; A.ctx.font = tagFont; A.ctx.fillStyle = "#94a3b8";
        A.ctx.fillText(fit(["BEAT BOSS 1 → BLINK", "BOSS 1→BLINK", "F1→BLINK"], P2.w - tw(hdr) - 18), xR, P2.y + P2.h * 0.28);
        bar(x0, P2.y + P2.h * 0.48, P2.w - 12, Math.max(3, Math.round(P2.h * 0.09)), bXpFrac, "#f97316");
        A.ctx.font = smFont;
        drawBladeRow(P2.y + P2.h * 0.77, fit([`${bladeDmgNow} DMG`, `${bladeDmgNow}`], P2.w * 0.3), "#fef08a");
        return;
      }

      // Row 1: BLINK caption + charge dots (1 dot = 1 dash ready) + Blink level & damage
      A.ctx.textAlign = "left"; A.ctx.font = smFont; A.ctx.fillStyle = EVO_COLORS[0];
      const kLbl = fit(["BLINK", "BLK"], P2.w * 0.24);
      A.ctx.fillText(kLbl, x0, yTop);
      const dotR = Math.max(2.8, Math.round(fs * 0.34)), dotStep = dotR * 2 + 3;
      const dotStart = x0 + tw(kLbl) + 4 + dotR;
      for (let p = 0; p < Math.min(g.blinkMaxCharges, 5); p += 1) {
        A.drawDiscOn(A.ctx, dotStart + p * dotStep, yTop, dotR, p < g.blinkCharges ? EVO_COLORS[0] : "#334155", 1);
      }
      A.ctx.textAlign = "right"; A.ctx.fillStyle = "#facc15";
      const blinkDmg = Math.round(A.engine.getBlinkDmg());
      A.ctx.fillText(fit([`LV${g.blinkLvl} · ${blinkDmg} DMG`, `LV${g.blinkLvl} ${blinkDmg}`, `L${g.blinkLvl}`], xR - (dotStart + Math.min(g.blinkMaxCharges, 5) * dotStep) - 4), xR, yTop);

      // Row 2: split strip — left = RECHARGE (next charge refill), right = Blink XP to next level
      const rMax = A.engine.getBlinkRechargeDur();
      const rFrac = g.blinkCharges >= g.blinkMaxCharges ? 1 : Math.max(0, 1 - g.blinkRechargeT / Math.max(0.01, rMax));
      const maxBlkLv = A.content.MAX_BLINK_LVL || 10;
      const xpFrac = g.blinkLvl >= maxBlkLv ? 1 : Math.max(0, Math.min(1, (g.blinkXp || 0) / Math.max(1, g.blinkXpNext || 45)));
      A.ctx.font = tagFont; A.ctx.textAlign = "left";
      const wide = P2.w >= 190;
      const rLbl = wide ? "RECHARGE" : "⟳", xLbl = g.blinkLvl >= maxBlkLv ? "MAX" : "XP";
      const stripH = Math.max(3, Math.round(P2.h * 0.11));
      const half = (P2.w - 12 - 8) * 0.5;
      A.ctx.fillStyle = "#7dd3fc"; A.ctx.fillText(rLbl, x0, yMid);
      bar(x0 + tw(rLbl) + 3, yMid - stripH * 0.5, Math.max(10, half - tw(rLbl) - 3), stripH, rFrac, EVO_COLORS[0]);
      const xX = x0 + half + 8;
      A.ctx.fillStyle = "#fde68a"; A.ctx.fillText(xLbl, xX, yMid);
      bar(xX + tw(xLbl) + 3, yMid - stripH * 0.5, Math.max(10, half - tw(xLbl) - 3), stripH, xpFrac, "#facc15");

      // Row 3: Blade combo pips + READY bar + FLOW streak (or Blade damage)
      A.ctx.font = smFont;
      const flowOn = g.flowStacks >= 2;
      drawBladeRow(yBot, flowOn ? `FLOW x${g.flowStacks}` : fit([`${bladeDmgNow} DMG`, `${bladeDmgNow}`], P2.w * 0.3), flowOn ? "#34d399" : "#fef08a");
    });

    // Pill 3: Biome, Depth Zone & Relay Seals
    const P3p = PL.p3;
    drawPill(P3p, biome.accent);
    clipIn(P3p, () => {
      const rmTag = rm.type === ROOM_BOSS ? (rm.cleared ? "PORTAL" : "BOSS") : (rm.isEliteRoom && !rm.cleared ? "ELITE" : (rm.hasSeal && !rm.sealBroken ? "SEAL" : (rm.type === ROOM_HEAL ? "HEAL" : (rm.type === ROOM_SHRINE ? "SHRINE" : (rm.type === ROOM_FORGE ? "FORGE" : (rm.type === ROOM_SHOP ? "SHOP" : (rm.type === ROOM_TREASURE ? "RELIC" : (rm.type === ROOM_START ? "START" : "FIGHT"))))))));
      const zoneTag = ZONE_NAMES ? (ZONE_NAMES[rm.zone || 0] || "OUTER") : "OUTER";
      const sealTxt = ((g.floorSealsRequired || 0) > 0 && (g.floorSealsBroken || 0) < g.floorSealsRequired) ? ` ♦${g.floorSealsBroken}/${g.floorSealsRequired}` : "";
      A.ctx.textAlign = "center"; A.ctx.font = hFont; A.ctx.fillStyle = biome.accent;
      const biomeLabel = biome.shortName.replace(/^F(\d+):\s*/, "F$1 ");
      A.ctx.fillText(fit([`${biomeLabel} | ${rmTag}${sealTxt}`, `F${g.floorNum} ${zoneTag} ${rmTag}${sealTxt}`, `F${g.floorNum} ${rmTag}${sealTxt}`, `F${g.floorNum}${sealTxt}`], P3p.w - 10), P3p.x + P3p.w * 0.5, P3p.y + P3p.h * 0.52);
    });

    // Pill 4: Economy, Tech Points & menu hotkeys (spelled out when there is room)
    const P4 = PL.p4;
    const techUnlocked = A.engine.hasMechanic("techForge");
    const hasPts = techUnlocked && g.skillPts > 0;
    drawPill(P4, hasPts ? "#34d399" : "rgba(250,204,21,0.68)");
    clipIn(P4, () => {
      A.ctx.textAlign = "center"; A.ctx.font = hFont; A.ctx.fillStyle = hasPts ? "#34d399" : "#facc15";
      const fps = Math.round(A.fpsSmoothed);
      const cands = hasPts
        ? [`GOLD ${g.gold} | [T] +${g.skillPts} TECH PT | ${fps}fps`, `GOLD ${g.gold} | [T] +${g.skillPts} PT`, `${g.gold}G +${g.skillPts}PT`, `${g.gold}G`]
        : (techUnlocked
          ? [`GOLD ${g.gold} | [Y] GEAR | [T] TECH | ${fps}fps`, `GOLD ${g.gold} | [Y] GEAR | [T] TECH`, `GOLD ${g.gold} | [Y] [T]`, `${g.gold}G`]
          : [`GOLD ${g.gold} | [Y] GEAR | ${fps}fps`, `GOLD ${g.gold} | [Y] GEAR`, `GOLD ${g.gold}`, `${g.gold}G`]);
      A.ctx.fillText(fit(cands, P4.w - 10), P4.x + P4.w * 0.5, P4.y + P4.h * 0.52);
    });
    // Centered Objective Mini-Game HUD Bar (active combat rooms only)
    if (g.phase === "playing" && rm.type === ROOM_COMBAT && !rm.cleared && rm.objType !== OBJ_NONE && !bossRef) {
      const obW = Math.min(hudW - 120, Math.max(180, W * 0.36)), obH = Math.max(22, Math.round(32 * sc)), obX = padL + (hudW - obW) * 0.5, obY = py + L.hudH + 6;
      let obFrac = 0, obLabel = "", obCol = "#38bdf8";
      if (rm.objType === OBJ_KOTH) {
        obFrac = Math.min(1, rm.objProg / Math.max(1, rm.objMax));
        obLabel = `HILL: ${Math.round(rm.objProg)}%`;
        obCol = "#facc15";
      } else if (rm.objType === OBJ_BEACONS) {
        obFrac = Math.min(1, rm.objProg / Math.max(1, rm.objMax));
        obLabel = `BEACONS: ${Math.round(rm.objProg)}/${rm.objMax}`;
        obCol = "#38bdf8";
      } else if (rm.objType === OBJ_VIP) {
        const vip = g.enemies.find((e) => e.isVip && e.hp > 0);
        obFrac = vip ? Math.max(0, vip.hp / Math.max(1, vip.maxHp)) : 0;
        obLabel = vip ? `HVT: ${Math.round(vip.hp)}/${Math.round(vip.maxHp)}` : "HVT CAPTAIN";
        obCol = "#f43f5e";
      } else if (rm.objType === OBJ_SURVIVE) {
        obFrac = Math.max(0, 1 - rm.objProg / Math.max(1, rm.objMax));
        obLabel = `VAULT: ${rm.objProg.toFixed(1)}s`;
        obCol = "#c084fc";
      }
      A.ctx.fillStyle = "rgba(6,10,22,0.9)"; A.ctx.fillRect(obX, obY, obW, obH);
      A.ctx.fillStyle = obCol; A.ctx.globalAlpha = 0.28; A.ctx.fillRect(obX + 2, obY + 2, (obW - 4) * obFrac, obH - 4); A.ctx.globalAlpha = 1;
      A.ctx.strokeStyle = obCol; A.ctx.lineWidth = 2; A.ctx.strokeRect(obX, obY, obW, obH);
      A.ctx.textAlign = "center"; A.ctx.fillStyle = "#f8fafc"; A.ctx.font = hFont;
      A.ctx.fillText(obLabel, W * 0.5, obY + obH * 0.52);
    }

    rc.sc = sc;
    rc.hFont = hFont;
  }
    A.renderHudTop = renderHudTop;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
