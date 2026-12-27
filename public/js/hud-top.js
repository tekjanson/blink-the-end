(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachHudTop = function attachHudTop(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  function renderHudTop(rc) {
    const { g, L, W, H, wy0, rm, biome, dirSnap, bossRef, pex, pey, hudSc, vh, CAM_ZOOM, sxScale, syScale, WX, WY, P3 } = rc;
    const px = L.padX != null ? L.padX : Math.round(12 * hudSc);
    const py = L.padY != null ? L.padY : Math.round(10 * hudSc);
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
        const ax = Math.max(90 * sc, Math.min(W - 90 * sc, WX(wx)));
        const ay = Math.max(wy0 + 54 * sc, Math.min(H - 54 * sc, WY(wy)));
        A.ctx.save(); A.ctx.translate(ax, ay); A.ctx.rotate(ang);
        A.ctx.fillStyle = "#facc15";
        A.ctx.beginPath(); A.ctx.moveTo(16 * sc, 0); A.ctx.lineTo(-10 * sc, -10 * sc); A.ctx.lineTo(-6 * sc, 0); A.ctx.lineTo(-10 * sc, 10 * sc); A.ctx.closePath(); A.ctx.fill();
        A.ctx.restore();
        A.ctx.textAlign = "center"; A.ctx.fillStyle = "#facc15"; A.ctx.font = `700 ${L.fXs}px ui-sans-serif, system-ui, sans-serif`;
        A.ctx.fillText(wLabel, ax, ay - 22 * sc);
      }
    }

    // Polished 4-Pill Top HUD Header (clipped & responsive — zero overflow at 582x436 or 1920x1080!)
    A.ctx.fillStyle = "rgba(6,10,22,0.94)"; A.ctx.fillRect(px, py, W - px * 2, L.hudH);
    A.ctx.strokeStyle = "rgba(148,163,184,0.35)"; A.ctx.lineWidth = 1.5; A.ctx.strokeRect(px, py, W - px * 2, L.hudH);
    A.ctx.fillStyle = biome.accent; A.ctx.fillRect(px, py + L.hudH - 3, W - px * 2, 3);
    const pillY = py + Math.max(3, Math.round(5 * sc)), pillH = Math.max(22, L.hudH - Math.max(6, Math.round(10 * sc)));
    const drawPill = (x, w, border) => { A.ctx.fillStyle = "rgba(15,23,42,0.92)"; A.ctx.fillRect(x, pillY, w, pillH); A.ctx.strokeStyle = border; A.ctx.lineWidth = 1.5; A.ctx.strokeRect(x, pillY, w, pillH); };
    const clipTextInPill = (x, w, fn) => { A.ctx.save(); A.ctx.beginPath(); A.ctx.rect(x + 2, pillY + 1, Math.max(10, w - 4), pillH - 2); A.ctx.clip(); fn(); A.ctx.restore(); };
    const pGap = Math.max(4, Math.round(8 * sc)), pPad = Math.max(4, Math.round(6 * sc));
    const pInner = W - px * 2 - pPad * 2 - pGap * 3;
    const p1w = Math.round(pInner * 0.25), p2w = Math.round(pInner * 0.27), p3w = Math.round(pInner * 0.24), p4w = pInner - p1w - p2w - p3w;
    const p1x = px + pPad, p2x = p1x + p1w + pGap, p3x = p2x + p2w + pGap, p4x = p3x + p3w + pGap;
    const hFont = L.fontHud;

    // Pill 1: Vitals (HP Bar + Shield/Armor)
    drawPill(p1x, p1w, "rgba(239,68,68,0.65)");
    clipTextInPill(p1x, p1w, () => {
      const hbw = Math.max(28, Math.round(p1w * (L.compact ? 0.34 : 0.42)));
      const hbh = Math.max(8, Math.round(pillH * 0.44));
      const hbx = p1x + 6, hby = pillY + (pillH - hbh) * 0.5;
      A.ctx.fillStyle = "#1e293b"; A.ctx.fillRect(hbx, hby, hbw, hbh);
      const hpFrac = Number.isFinite(g.hp) ? Math.max(0, Math.min(1, g.hp / Math.max(1, g.maxHp))) : 0;
      const dispHp = (!Number.isFinite(g.hp) || g.hp <= 0) ? 0 : Math.max(1, Math.round(g.hp));
      A.ctx.fillStyle = "#ef4444"; A.ctx.fillRect(hbx, hby, hbw * hpFrac, hbh);
      A.ctx.strokeStyle = "#f1f5f9"; A.ctx.lineWidth = 1; A.ctx.strokeRect(hbx, hby, hbw, hbh);
      A.ctx.textAlign = "left"; A.ctx.font = hFont; A.ctx.fillStyle = "#f8fafc";
      A.ctx.fillText(L.compact ? `${dispHp} A${g.armor}` : `${dispHp}/${Math.round(g.maxHp)}`, hbx + hbw + 5, pillY + pillH * 0.52);
      if (!L.compact) {
        A.ctx.textAlign = "right"; A.ctx.fillStyle = "#38bdf8"; A.ctx.fillText(`ARM ${g.armor}`, p1x + p1w - 8, pillY + pillH * 0.52);
      }
    });

    // Pill 2: ALWAYS shows BOTH 3-tier Blade combo pips + Blink Mastery (never hides basic attack when Blink unlocks!)
    const blinkUnlocked = A.engine.hasMechanic("blink");
    drawPill(p2x, p2w, blinkUnlocked ? "rgba(56,189,248,0.72)" : "rgba(250,204,21,0.72)");
    clipTextInPill(p2x, p2w, () => {
      const hkHud = HEROES[g.heroIdx] || HEROES[0];
      const bladeCol = hkHud.color || "#fde047";
      const cdDur = Math.max(0.12, A.engine.getSlashCooldown ? A.engine.getSlashCooldown() : ((hkHud.attackKit && hkHud.attackKit.cd) || 0.26));
      const sFrac = g.slashCd <= 0 ? 1 : Math.max(0, 1 - g.slashCd / cdDur);
      const cLit = (g.slashComboT || 0) > 0 ? ((g.slashCombo || 0) + 1) : 0;
      const bladeDmgNow = Math.round(A.engine.getSlashDmg());
      const smFont = `700 ${Math.max(8, Math.round(pillH * 0.25))}px ui-sans-serif, system-ui, sans-serif`;

      if (!blinkUnlocked) {
        const bladeLbl = hkHud.hudBladeLabel || "BLADE";
        A.ctx.textAlign = "left"; A.ctx.font = smFont; A.ctx.fillStyle = bladeCol;
        A.ctx.fillText(L.compact ? bladeLbl.split(" ")[0] : bladeLbl, p2x + 7, pillY + pillH * 0.30);
        const sbx = p2x + (L.compact ? 48 : Math.round(88 * sc));
        const sbw = Math.max(26, Math.round(p2w * 0.26));
        A.ctx.fillStyle = "#1e293b"; A.ctx.fillRect(sbx, pillY + pillH * 0.22, sbw, 5);
        A.ctx.fillStyle = bladeCol; A.ctx.fillRect(sbx, pillY + pillH * 0.22, sbw * sFrac, 5);
        A.ctx.textAlign = "right"; A.ctx.fillStyle = "#94a3b8";
        A.ctx.fillText(L.compact ? "F1->BLK" : "BOSS 1→BLINK", p2x + p2w - 6, pillY + pillH * 0.30);

        // Bottom row: 3-tier combo pips + Blade DMG
        A.ctx.textAlign = "left"; A.ctx.fillStyle = "#cbd5e1";
        A.ctx.fillText("COMBO", p2x + 7, pillY + pillH * 0.72);
        const pxStart = p2x + (L.compact ? 44 : Math.round(62 * sc));
        for (let cp = 0; cp < 3; cp += 1) {
          A.ctx.fillStyle = cp < cLit ? (cp === 2 ? "#f97316" : bladeCol) : "#334155";
          A.ctx.fillRect(pxStart + cp * 12, pillY + pillH * 0.61, 9, 6);
        }
        A.ctx.textAlign = "right"; A.ctx.fillStyle = "#fef08a";
        A.ctx.fillText(bladeDmgNow + " DMG", p2x + p2w - 6, pillY + pillH * 0.72);
        return;
      }

      // Top row: BLINK charges + thin XP bar + true Blink Lvl/DMG (never overwritten by FLOW!)
      A.ctx.textAlign = "left"; A.ctx.font = smFont; A.ctx.fillStyle = EVO_COLORS[0];
      A.ctx.fillText(L.compact ? "BLK" : "BLINK", p2x + 6, pillY + pillH * 0.30);
      const dotStart = p2x + (L.compact ? 30 : Math.round(52 * sc));
      const dotStep = L.compact ? 10 : Math.round(14 * sc);
      const dotR = L.compact ? 3.5 : Math.max(4, 5 * sc);
      for (let p = 0; p < Math.min(g.blinkMaxCharges, 5); p += 1) {
        A.drawDiscOn(A.ctx, dotStart + p * dotStep, pillY + pillH * 0.28, dotR, p < g.blinkCharges ? EVO_COLORS[0] : "#334155", 1);
      }
      A.ctx.textAlign = "right"; A.ctx.fillStyle = "#facc15";
      A.ctx.fillText(`L${g.blinkLvl} ${Math.round(A.engine.getBlinkDmg())}`, p2x + p2w - 6, pillY + pillH * 0.30);

      // Thin Blink XP / Recharge dual strip right under row 1
      const barX = p2x + 6;
      const barW = Math.max(36, Math.round(p2w - 12));
      const rMax = A.engine.getBlinkRechargeDur();
      const rFrac = g.blinkCharges >= g.blinkMaxCharges ? 1 : Math.max(0, 1 - g.blinkRechargeT / Math.max(0.01, rMax));
      A.ctx.fillStyle = "#1e293b"; A.ctx.fillRect(barX, pillY + pillH * 0.48, barW * 0.56, 3);
      A.ctx.fillStyle = EVO_COLORS[0]; A.ctx.fillRect(barX, pillY + pillH * 0.48, barW * 0.56 * rFrac, 3);
      const xpFrac = g.blinkLvl >= 5 ? 1 : Math.max(0, Math.min(1, (g.blinkXp || 0) / Math.max(1, g.blinkXpNext || 16)));
      A.ctx.fillStyle = "#1e293b"; A.ctx.fillRect(barX + barW * 0.60, pillY + pillH * 0.48, barW * 0.40, 3);
      A.ctx.fillStyle = "#facc15"; A.ctx.fillRect(barX + barW * 0.60, pillY + pillH * 0.48, barW * 0.40 * xpFrac, 3);

      // Bottom row: ALWAYS-VISIBLE 3-tier Blade combo pips + ready bar + compact FLOW xN badge
      A.ctx.textAlign = "left"; A.ctx.fillStyle = bladeCol;
      A.ctx.fillText("BLD", p2x + 6, pillY + pillH * 0.76);
      const cpStart = p2x + (L.compact ? 30 : Math.round(36 * sc));
      for (let cp = 0; cp < 3; cp += 1) {
        A.ctx.fillStyle = cp < cLit ? (cp === 2 ? "#f97316" : bladeCol) : "#334155";
        A.ctx.fillRect(cpStart + cp * 10, pillY + pillH * 0.66, 8, 5);
      }
      const bdx = cpStart + 33;
      const bdw = Math.max(16, Math.round(p2w * 0.14));
      if (!L.compact) {
        A.ctx.fillStyle = "#1e293b"; A.ctx.fillRect(bdx, pillY + pillH * 0.69, bdw, 4);
        A.ctx.fillStyle = bladeCol; A.ctx.fillRect(bdx, pillY + pillH * 0.69, bdw * sFrac, 4);
      }
      A.ctx.textAlign = "right";
      if (g.flowStacks >= 2) {
        A.ctx.fillStyle = "#34d399";
        A.ctx.fillText(`FLOW x${g.flowStacks}`, p2x + p2w - 6, pillY + pillH * 0.76);
      } else {
        A.ctx.fillStyle = "#fef08a";
        A.ctx.fillText(bladeDmgNow + "d", p2x + p2w - 6, pillY + pillH * 0.76);
      }
    });

    // Pill 3: Biome, Depth Zone & Relay Seals
    drawPill(p3x, p3w, biome.accent);
    clipTextInPill(p3x, p3w, () => {
      const rmTag = rm.type === ROOM_BOSS ? (rm.cleared ? "PORTAL" : "BOSS") : (rm.isEliteRoom && !rm.cleared ? "ELITE" : (rm.hasSeal && !rm.sealBroken ? "SEAL" : (rm.type === ROOM_HEAL ? "HEAL" : (rm.type === ROOM_SHRINE ? "SHRINE" : (rm.type === ROOM_FORGE ? "FORGE" : (rm.type === ROOM_SHOP ? "SHOP" : (rm.type === ROOM_TREASURE ? "RELIC" : (rm.type === ROOM_START ? "START" : "FIGHT"))))))));
      const zoneTag = ZONE_NAMES ? (ZONE_NAMES[rm.zone || 0] || "OUTER") : "OUTER";
      const sealTxt = ((g.floorSealsRequired || 0) > 0 && (g.floorSealsBroken || 0) < g.floorSealsRequired) ? ` ♦${g.floorSealsBroken}/${g.floorSealsRequired}` : "";
      A.ctx.textAlign = "center"; A.ctx.font = hFont; A.ctx.fillStyle = biome.accent;
      const biomeLabel = biome.shortName.replace(/^F(\d+):\s*/, "F$1 ");
      A.ctx.fillText(L.compact ? `F${g.floorNum} ${zoneTag}${sealTxt}` : `${biomeLabel} | ${rmTag}${sealTxt}`, p3x + p3w * 0.5, pillY + pillH * 0.52);
    });

    // Pill 4: Economy, Tech Points & Controls
    const techUnlocked = A.engine.hasMechanic("techForge");
    drawPill(p4x, p4w, (techUnlocked && g.skillPts > 0) ? "#34d399" : "rgba(250,204,21,0.68)");
    clipTextInPill(p4x, p4w, () => {
      A.ctx.textAlign = "center"; A.ctx.font = hFont; A.ctx.fillStyle = (techUnlocked && g.skillPts > 0) ? "#34d399" : "#facc15";
      const txt = L.compact
        ? ((techUnlocked && g.skillPts > 0) ? `${g.gold}G +${g.skillPts}PT` : `${g.gold}G ${Math.round(A.fpsSmoothed)}f`)
        : ((techUnlocked && g.skillPts > 0) ? `${g.gold}G | [T] +${g.skillPts} PT | ${Math.round(A.fpsSmoothed)}` : (techUnlocked ? `${g.gold}G | [Y] | [T] | ${Math.round(A.fpsSmoothed)}` : `${g.gold}G | [Y] | ${Math.round(A.fpsSmoothed)}f`));
      A.ctx.fillText(txt, p4x + p4w * 0.5, pillY + pillH * 0.52);
    });

    // Centered Objective Mini-Game HUD Bar (active combat rooms only)
    if (g.phase === "playing" && rm.type === ROOM_COMBAT && !rm.cleared && rm.objType !== OBJ_NONE && !bossRef) {
      const obW = Math.min(W - px * 2 - 120, Math.max(180, W * 0.36)), obH = Math.max(22, Math.round(32 * sc)), obX = (W - obW) * 0.5, obY = py + L.hudH + 6;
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
  }
    A.renderHudTop = renderHudTop;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
