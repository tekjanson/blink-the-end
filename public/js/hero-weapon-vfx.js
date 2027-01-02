(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachHeroWeaponVfx = function attachHeroWeaponVfx(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  function getHeroVisualGrowth(g) {
    const hero = HEROES[g.heroIdx] || HEROES[0];
    const heroColor = hero.color || "#38bdf8";
    const sidearm = g.equipped[SLOT_SIDEARM];
    const armor = g.equipped[SLOT_ARMOR];
    const boots = g.equipped[SLOT_BOOTS];
    const charm = g.equipped[SLOT_CHARM];
    const sidearmRar = (sidearm && sidearm.rarity) || 0;
    const sidearmUpg = (sidearm && sidearm.upgradeLvl) || 0;
    const armorRar = (armor && armor.rarity) || 0;
    const armorUpg = (armor && armor.upgradeLvl) || 0;
    const bootsRar = (boots && boots.rarity) || 0;
    const bootsUpg = (boots && boots.upgradeLvl) || 0;
    const charmRar = (charm && charm.rarity) || 0;
    const charmUpg = (charm && charm.upgradeLvl) || 0;
    const gunId = A.engine.currentGunId();
    const rarEdge = sidearmRar > 0 ? RARITY_COLORS[sidearmRar] : "";
    const edgeColor = (sidearm && sidearm.weaponColor) || rarEdge || (SIDEARMS[gunId] && SIDEARMS[gunId].color) || heroColor;
    const weaponMod = (sidearm && sidearm.weaponMod) || "";
    const baseRange = (hero.attackKit && hero.attackKit.range) || 118;
    const reachScale = Math.max(0.98, Math.min(1.55, A.engine.getSlashReach() / Math.max(1, baseRange)));
    const baseCd = (hero.attackKit && hero.attackKit.cd) || 0.26;
    const speedScale = Math.max(1.0, Math.min(1.65, baseCd / Math.max(0.11, A.engine.getSlashCooldown())));
    const weaponTier = Math.min(3, sidearmRar + (sidearmUpg >= 3 ? 1 : 0));
    const hasGlide = A.engine.hasMechanic("glide");
    const hasBlink = A.engine.hasMechanic("blink");
    const techCount = Array.isArray(g.techs) ? g.techs.filter(Boolean).length : 0;
    const growthScore = sidearmRar + sidearmUpg + armorRar + armorUpg + bootsRar + bootsUpg + charmRar + charmUpg +
      Math.floor(techCount / 2) + ((g.bonusSlashReach || 0) > 0 ? 1 : 0) + ((g.bonusSwingSpdPct || 0) > 0 ? 1 : 0);
    return {
      heroColor, sidearmRar, sidearmUpg, armorRar, armorUpg, bootsRar, bootsUpg, charmRar, charmUpg,
      gunId, edgeColor, weaponMod, reachScale, speedScale, weaponTier, hasGlide, hasBlink, techCount, growthScore,
    };
  }

  function drawRoundedRectPath(c, x, y, w, h, r) {
    c.beginPath();
    const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
    c.moveTo(x + rad, y);
    c.lineTo(x + w - rad, y);
    c.quadraticCurveTo(x + w, y, x + w, y + rad);
    c.lineTo(x + w, y + h - rad);
    c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    c.lineTo(x + rad, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - rad);
    c.lineTo(x, y + rad);
    c.quadraticCurveTo(x, y, x + rad, y);
    c.closePath();
  }

  function drawHeroHeldWeapon(c, g, vg, hero, sc, slashing, aimingBlink, t) {
    const style = (hero.attackKit && hero.attackKit.style) || "twin-crescent";
    const lenScale = 1 + Math.max(0, vg.reachScale - 1) * 0.72 + Math.min(0.24, vg.sidearmUpg * 0.045);
    const tier = vg.weaponTier;
    const edgeCol = vg.edgeColor;
    const rarCol = RARITY_COLORS[vg.sidearmRar] || edgeCol;
    const swingDir = (g.slashDir || 1) >= 0 ? 1 : -1;
    const dur = Math.max(0.08, g.slashDur || 0.18);
    const sProg = slashing ? Math.max(0, Math.min(1, (dur - g.slashT) / dur)) : 0;
    const bobAng = Math.sin(t * 2.8) * 0.05;
    let ang = -0.52 + bobAng;
    if (aimingBlink) ang = -1.15;
    else if (slashing) ang = (-1.1 + sProg * 2.35) * swingDir * 0.85 + 0.15;

    c.save();
    c.translate(10 * sc, -6 * sc);
    c.rotate(ang);
    c.lineJoin = "round";
    c.lineCap = "round";
    const ink = "#0b111c";
    const lw = Math.max(1.0, 1.35 * sc);
    const baseShrink = tier === 0 && vg.sidearmUpg === 0 ? 0.78 : 1.0;

    if (style === "seismic-cleave") {
      // Heavy Iron Breaker Maul -> Molten-Core War Hammer
      const shaftL = 28 * sc * lenScale * baseShrink;
      c.strokeStyle = ink;
      c.lineWidth = Math.max(2.2, 4.4 * sc);
      c.beginPath(); c.moveTo(-3 * sc, 0); c.lineTo(shaftL, 0); c.stroke();
      c.strokeStyle = tier >= 2 ? "#78350f" : "#475569";
      c.lineWidth = Math.max(1.2, 2.4 * sc);
      c.beginPath(); c.moveTo(-3 * sc, 0); c.lineTo(shaftL, 0); c.stroke();

      const hw = (8.5 + tier * 2.5) * sc;
      const hh = (7.5 + tier * 2.2) * sc;
      c.fillStyle = tier >= 1 ? "#334155" : "#64748b";
      c.strokeStyle = ink;
      c.lineWidth = lw;
      c.beginPath();
      drawRoundedRectPath(c, shaftL - 3 * sc, -hh, hw, hh * 2, 2.2 * sc);
      c.fill(); c.stroke();
      // Heated/elemental striking face rim
      c.fillStyle = edgeCol;
      c.globalAlpha = 0.72 + Math.min(0.28, vg.sidearmUpg * 0.06);
      c.fillRect(shaftL + hw - 6.8 * sc, -hh + 1.5 * sc, 2.9 * sc, (hh - 1.5 * sc) * 2);
      if (tier >= 2) {
        c.strokeStyle = rarCol;
        c.lineWidth = Math.max(1, 1.25 * sc);
        c.beginPath();
        c.moveTo(shaftL - 1 * sc, -hh * 0.48);
        c.lineTo(shaftL + hw * 0.55, 0);
        c.lineTo(shaftL - 1 * sc, hh * 0.48);
        c.stroke();
      }
    } else if (style === "volt-lance") {
      // Compact Shock Baton -> Capacitor Rail-Lance
      const shaftL = 32 * sc * lenScale * baseShrink;
      c.strokeStyle = ink;
      c.lineWidth = Math.max(2.0, 3.8 * sc);
      c.beginPath(); c.moveTo(-6 * sc, 0); c.lineTo(shaftL - 8 * sc, 0); c.stroke();
      c.strokeStyle = "#cbd5e1";
      c.lineWidth = Math.max(1.1, 2.0 * sc);
      c.beginPath(); c.moveTo(-6 * sc, 0); c.lineTo(shaftL - 8 * sc, 0); c.stroke();
      // Guard capacitor ring
      c.fillStyle = tier >= 1 ? rarCol : "#64748b";
      c.strokeStyle = ink;
      c.lineWidth = lw;
      c.beginPath();
      c.ellipse(5 * sc, 0, 3.0 * sc, (5.2 + tier * 1.1) * sc, 0, 0, Math.PI * 2);
      c.fill(); c.stroke();
      // Sharp lance head (split rail-prongs at tier >= 2)
      c.fillStyle = edgeCol;
      c.strokeStyle = ink;
      c.lineWidth = lw;
      c.beginPath();
      c.moveTo(shaftL + 9 * sc, 0);
      c.lineTo(shaftL - 10 * sc, -(3.8 + tier * 0.9) * sc);
      c.lineTo(shaftL - 6 * sc, 0);
      c.lineTo(shaftL - 10 * sc, (3.8 + tier * 0.9) * sc);
      c.closePath();
      c.fill(); c.stroke();
      if (tier >= 2) {
        c.strokeStyle = "#fef9c3";
        c.lineWidth = Math.max(0.9, 1.2 * sc);
        c.beginPath(); c.moveTo(7 * sc, 0); c.lineTo(shaftL + 7 * sc, 0); c.stroke();
      }
    } else if (style === "arc-whip") {
      // Brass Conduit Rod -> Crowned Dual-Coil Arc Staff
      const shaftL = 29 * sc * lenScale * baseShrink;
      c.strokeStyle = ink;
      c.lineWidth = Math.max(2.0, 3.8 * sc);
      c.beginPath(); c.moveTo(-5 * sc, 0); c.lineTo(shaftL, 0); c.stroke();
      c.strokeStyle = "#d97706";
      c.lineWidth = Math.max(1.1, 2.0 * sc);
      c.beginPath(); c.moveTo(-5 * sc, 0); c.lineTo(shaftL, 0); c.stroke();
      const coilR = (4.5 + tier * 1.2) * sc;
      c.strokeStyle = edgeCol;
      c.lineWidth = Math.max(1.3, 1.9 * sc);
      c.beginPath();
      c.arc(shaftL + coilR * 0.65, 0, coilR, 0, Math.PI * 2);
      c.stroke();
      if (tier >= 1) {
        c.strokeStyle = "#fef08a";
        c.lineWidth = Math.max(1, 1.2 * sc);
        c.beginPath();
        c.arc(shaftL + coilR * 0.65, 0, coilR * 0.52, -1.2, 1.2);
        c.stroke();
      }
      c.fillStyle = "#fef9c3";
      c.beginPath();
      c.arc(shaftL + coilR * 0.65, 0, (1.6 + tier * 0.45) * sc, 0, Math.PI * 2);
      c.fill();
    } else {
      // Marcy: Sleek Combat Knife -> Etched Katana -> Twin-Edge Phase Saber
      const bladeL = 30 * sc * lenScale * baseShrink;
      const bladeW = (3.2 + tier * 0.72) * sc;
      // Hilt & guard
      c.strokeStyle = ink;
      c.lineWidth = Math.max(2.0, 3.4 * sc);
      c.beginPath(); c.moveTo(-6 * sc, 0); c.lineTo(2.5 * sc, 0); c.stroke();
      c.fillStyle = tier >= 1 ? rarCol : "#64748b";
      c.strokeStyle = ink;
      c.lineWidth = lw;
      c.beginPath();
      drawRoundedRectPath(c, 1 * sc, -(4.8 + tier * 1.1) * sc, 3.2 * sc, (9.6 + tier * 2.2) * sc, 1.4 * sc);
      c.fill(); c.stroke();
      // Tapered steel blade body
      c.fillStyle = "#e2e8f0";
      c.strokeStyle = ink;
      c.lineWidth = lw;
      c.beginPath();
      c.moveTo(4 * sc, -bladeW * 0.72);
      c.lineTo(bladeL * 0.82, -bladeW * 0.45);
      c.lineTo(bladeL + 4.5 * sc, 0);
      c.lineTo(bladeL * 0.82, bladeW * 0.68);
      c.lineTo(4 * sc, bladeW * 0.68);
      c.closePath();
      c.fill(); c.stroke();
      // Elemental cutting edge highlight
      c.strokeStyle = edgeCol;
      c.lineWidth = Math.max(1.1, (1.5 + tier * 0.4) * sc);
      c.beginPath();
      c.moveTo(5.5 * sc, -bladeW * 0.42);
      c.lineTo(bladeL * 0.84, -bladeW * 0.22);
      c.lineTo(bladeL + 4 * sc, 0);
      c.stroke();
      if (tier >= 2) {
        // Inner etched fuller seam for upgraded/mythic blades
        c.strokeStyle = "#fef9c3";
        c.lineWidth = Math.max(0.8, 1.05 * sc);
        c.beginPath();
        c.moveTo(7 * sc, 0.7 * sc);
        c.lineTo(bladeL * 0.74, 0.7 * sc);
        c.stroke();
      }
    }

    // Subtle Forge level rivets along weapon base (+1..+5)
    const pips = Math.min(5, vg.sidearmUpg || 0);
    for (let pi = 0; pi < pips; pi += 1) {
      c.fillStyle = "#fef08a";
      c.beginPath();
      c.arc((7 + pi * 3.8) * sc, 1.2 * sc, 1.15 * sc, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  /* Distinct Animated Hero Renderer (4-frame per-hero sprite sheets + color aura & gear overlays) */
  function drawSwordSlashArc(c, pex, pey, sc, g, heroColor, projFn) {
    const dur = Math.max(0.08, g.slashDur || 0.18);
    const progress = Math.max(0, Math.min(1, (dur - g.slashT) / dur));
    const ease = 1 - Math.pow(1 - progress, 3);
    const dir = (g.slashDir || 1) >= 0 ? 1 : -1;
    const swing = g.swing || {};
    const baseAng = typeof swing.angle === "number" ? swing.angle : typeof g.slashAng === "number" ? g.slashAng : (g.pAngle || 0);
    const hk = HEROES[g.heroIdx] || HEROES[0];
    const vg = getHeroVisualGrowth(g);
    const style = g.slashStyle || (hk.attackKit && hk.attackKit.style) || "twin-crescent";
    const reachScale = vg.reachScale;
    const speedScale = vg.speedScale;
    const edgeCol = (vg.sidearmRar >= 1 || vg.sidearmUpg >= 1) ? vg.edgeColor : "#fde047";
    const isUpgraded = reachScale > 1.03 || vg.sidearmRar >= 1 || vg.sidearmUpg >= 1;
    const isFin = Boolean(g.slashFinisher);
    const alpha = Math.max(0, 1 - progress * 0.72);
    const vsc = sc * reachScale;
    const ox = pex + Math.cos(baseAng) * 6 * vsc;
    const oy = pey - 8 * sc + Math.sin(baseAng) * 6 * vsc;

    c.save();
    const reachPx = (swing.reach || A.engine.getSlashReach()) * sc;
    // Row 157: Painterly fx-slash-arc cel smear (replaces geometric protractor arc wireframe!)
    if (A.celPlayer && typeof A.celPlayer.isSheetReady === "function" && A.celPlayer.isSheetReady("fx-slash-arc") && style !== "volt-lance" && style !== "arc-whip") {
      const fxSheet = A.celPlayer.getSheet("fx-slash-arc");
      const fxAge = Math.max(0, dur - g.slashT);
      const fxSize = Math.max(88 * sc, reachPx * (isFin ? 1.72 : 1.48));
      const fxDist = reachPx * 0.28;
      const fxX = ox + Math.cos(baseAng) * fxDist;
      const fxY = oy + Math.sin(baseAng) * fxDist;
      const tintCol = style === "seismic-cleave" ? "#fb923c" : (isUpgraded ? edgeCol : "#f59e0b");
      c.save();
      c.translate(fxX, fxY);
      c.rotate(baseAng);
      if (dir < 0) c.scale(1, -1);
      A.celPlayer.drawCelEffect(c, fxSheet, fxAge, 0, 0, fxSize, {
        facing: 1, alpha: Math.min(1, alpha * 1.05), speedScale: 1.35,
        tintColor: tintCol, tintAlpha: style === "seismic-cleave" ? 0.52 : 0.34,
      });
      if (isFin) {
        c.scale(1, -1);
        A.celPlayer.drawCelEffect(c, fxSheet, fxAge * 0.85, 4 * sc, 0, fxSize * 1.08, {
          facing: 1, alpha: alpha * 0.78, speedScale: 1.25,
          tintColor: "#fde047", tintAlpha: 0.45,
        });
      }
      c.restore();
      if (A.reducedEffects) { c.restore(); return; }
      // Subtle warm leading-edge spark glint for crisp hit confirmation without geometric rings
      const tipAng = baseAng + dir * (swing.halfAngle || 1.05) * (0.25 + 0.70 * ease);
      const tipX = ox + Math.cos(tipAng) * (reachPx * 0.92);
      const tipY = oy + Math.sin(tipAng) * (reachPx * 0.92);
      c.fillStyle = "#fef3c7";
      c.globalAlpha = alpha * 0.82;
      c.beginPath(); c.arc(tipX, tipY, Math.max(1.8, 3.2 * sc * (1 - progress * 0.4)), 0, Math.PI * 2); c.fill();
      c.restore();
      return;
    }
    if (A.reducedEffects) {
      // Minimal calligraphic ink-and-amber arc fade when reducedEffects is enabled
      c.save(); c.translate(ox, oy); c.rotate(baseAng);
      const rSpan = swing.halfAngle || 1.05;
      c.strokeStyle = isUpgraded ? edgeCol : "#f59e0b";
      c.lineWidth = Math.max(1.6, 3.2 * sc * (1 - progress * 0.5));
      c.lineCap = "round";
      c.globalAlpha = (1 - progress) * 0.62;
      c.beginPath(); c.arc(0, 0, reachPx * 0.92, -rSpan * 0.78, rSpan * 0.78); c.stroke();
      c.restore(); c.restore(); return;
    }
    if (style === "volt-lance") {
      // Piercing Volt-Lance: razor-sharp forward plasma spear + concentric sonic rings (no circle!)
      const cosA = Math.cos(baseAng), sinA = Math.sin(baseAng);
      const perpX = -sinA, perpY = cosA;
      const maxLen = Math.max(1, (swing.reach || A.engine.getSlashReach()) - 14) * sc;
      const len = maxLen;
      const baseLen = len / reachScale;
      const baseX = pex + cosA * 14 * sc;
      const baseY = pey - 8 * sc + sinA * 14 * sc;
      const tipX = baseX + cosA * len;
      const tipY = baseY + sinA * len;
      const halfW = (isFin ? 14 : 10) * sc * (vg.weaponMod === "halberd-sweep" ? 1.48 : 1.0) * (1 - progress * 0.45);

      // Outer violet plasma shaft
      c.beginPath();
      c.moveTo(baseX + perpX * halfW * 0.45, baseY + perpY * halfW * 0.45);
      c.lineTo(tipX - cosA * 24 * sc + perpX * halfW * 0.9, tipY - sinA * 24 * sc + perpY * halfW * 0.9);
      c.lineTo(tipX, tipY);
      c.lineTo(tipX - cosA * 24 * sc - perpX * halfW * 0.9, tipY - sinA * 24 * sc - perpY * halfW * 0.9);
      c.lineTo(baseX - perpX * halfW * 0.45, baseY - perpY * halfW * 0.45);
      c.closePath();
      c.fillStyle = heroColor;
      c.globalAlpha = alpha * 0.68;
      c.fill();

      // White-hot inner spear core
      c.beginPath();
      c.moveTo(baseX, baseY);
      c.lineTo(tipX, tipY);
      c.strokeStyle = "#f5d0fe";
      c.lineWidth = Math.max(2, (isFin ? 5.2 : 3.8) * sc * (1 - progress * 0.35));
      c.lineCap = "round";
      c.globalAlpha = alpha;
      c.stroke();

      // Visible Boundary of Growth collar marking base reach -> upgraded reach extension
      if (reachScale > 1.03) {
        const bx = baseX + cosA * baseLen;
        const by = baseY + sinA * baseLen;
        c.strokeStyle = edgeCol;
        c.lineWidth = Math.max(1.4, 2.0 * sc);
        c.globalAlpha = alpha * 0.80;
        c.beginPath();
        c.moveTo(bx + perpX * halfW * 1.35, by + perpY * halfW * 1.35);
        c.lineTo(bx + cosA * 8 * sc, by + sinA * 8 * sc);
        c.lineTo(bx - perpX * halfW * 1.35, by - perpY * halfW * 1.35);
        c.stroke();
        if (speedScale > 1.06) {
          c.strokeStyle = edgeCol;
          c.lineWidth = Math.max(1.1, 1.8 * sc);
          c.globalAlpha = alpha * 0.42;
          c.beginPath();
          c.moveTo(baseX + perpX * halfW * 1.45, baseY + perpY * halfW * 1.45);
          c.lineTo(tipX - cosA * 18 * sc + perpX * halfW * 1.45, tipY - sinA * 18 * sc + perpY * halfW * 1.45);
          c.moveTo(baseX - perpX * halfW * 1.45, baseY - perpY * halfW * 1.45);
          c.lineTo(tipX - cosA * 18 * sc - perpX * halfW * 1.45, tipY - sinA * 18 * sc - perpY * halfW * 1.45);
          c.stroke();
        }
      }

      // Diamond spearhead glint
      c.beginPath();
      c.moveTo(tipX + cosA * 8 * sc, tipY + sinA * 8 * sc);
      c.lineTo(tipX - cosA * 18 * sc + perpX * halfW * 1.1, tipY - sinA * 18 * sc + perpY * halfW * 1.1);
      c.lineTo(tipX - cosA * 8 * sc, tipY - sinA * 8 * sc);
      c.lineTo(tipX - cosA * 18 * sc - perpX * halfW * 1.1, tipY - sinA * 18 * sc - perpY * halfW * 1.1);
      c.closePath();
      c.fillStyle = vg.sidearmUpg >= 3 || vg.sidearmRar >= 3 ? "#fef08a" : "#fef9c3";
      c.globalAlpha = alpha * 0.95;
      c.fill();

      // Two expanding perpendicular sonic shock rings along the lance shaft
      for (let ri = 0; ri < 2; ri += 1) {
        const dFrac = ri === 0 ? 0.32 : 0.64;
        const rx = baseX + cosA * len * dFrac;
        const ry = baseY + sinA * len * dFrac;
        const ringR = (10 + progress * 22 + ri * 4) * sc;
        c.beginPath();
        c.ellipse(rx, ry, ringR * 0.34, ringR, baseAng, 0, Math.PI * 2);
        c.strokeStyle = ri === 0 ? "#e879f9" : "#fef9c3";
        c.lineWidth = Math.max(1.5, (2.6 - progress * 1.2) * sc);
        c.globalAlpha = alpha * (0.85 - ri * 0.15);
        c.stroke();
      }
      c.restore();
      return;
    }

    if (style === "seismic-cleave") {
      // Heavy Cleave & Earthbreaker: thick molten-amber smash arc + radial ground fissures
      const halfSpan = swing.halfAngle || 1.48;
      const startA = baseAng - dir * halfSpan + dir * (ease - 0.5) * 0.18;
      const endA = baseAng + dir * (halfSpan * (0.28 + 0.80 * ease));
      const outerR = (swing.reach || A.engine.getSlashReach()) * sc;
      const baseOuterR = outerR / reachScale;
      const innerR = (isFin ? 72 : 76) * vsc;
      const ccw = dir < 0;

      c.beginPath();
      c.arc(ox, oy, outerR, startA, endA, ccw);
      c.arc(ox - Math.cos(baseAng) * 14 * sc, oy - Math.sin(baseAng) * 14 * sc, innerR, endA, startA, !ccw);
      c.closePath();
      c.fillStyle = "#ea580c";
      c.globalAlpha = alpha * 0.66;
      c.fill();

      c.beginPath();
      c.arc(ox, oy, outerR - 2 * sc, startA, endA, ccw);
      c.strokeStyle = isUpgraded ? edgeCol : "#fde047";
      c.lineWidth = Math.max(3.5, (8.5 - progress * 3.5) * sc);
      c.lineCap = "round";
      c.globalAlpha = alpha * 0.96;
      c.stroke();

      // Visible Boundary of Growth outer rim & radial growth ticks showing added reach
      if (reachScale > 1.03) {
        c.save();
        c.setLineDash([5 * sc, 5 * sc]);
        c.beginPath();
        c.arc(ox, oy, baseOuterR, startA, endA, ccw);
        c.strokeStyle = "#fde68a";
        c.lineWidth = Math.max(1.1, 1.5 * sc);
        c.globalAlpha = alpha * 0.42;
        c.stroke();
        c.restore();

        c.beginPath();
        c.arc(ox, oy, outerR + 3.5 * sc, startA, endA, ccw);
        c.strokeStyle = edgeCol;
        c.lineWidth = Math.max(1.4, 2.2 * sc);
        c.globalAlpha = alpha * 0.85;
        c.stroke();

        const tickCount = 4;
        c.strokeStyle = "#fef9c3";
        c.lineWidth = Math.max(1.0, 1.4 * sc);
        c.globalAlpha = alpha * 0.65;
        for (let ti = 1; ti <= tickCount; ti += 1) {
          const frac = ti / (tickCount + 1);
          const ta = startA + (endA - startA) * frac;
          c.beginPath();
          c.moveTo(ox + Math.cos(ta) * baseOuterR, oy + Math.sin(ta) * baseOuterR);
          c.lineTo(ox + Math.cos(ta) * outerR, oy + Math.sin(ta) * outerR);
          c.stroke();
        }
      }

      if (speedScale > 1.06) {
        const lagA = startA - dir * 0.16;
        c.beginPath();
        c.arc(ox, oy, outerR - 7 * sc, lagA, endA - dir * 0.25, ccw);
        c.strokeStyle = edgeCol;
        c.lineWidth = Math.max(1.4, 2.2 * sc);
        c.globalAlpha = alpha * 0.42;
        c.stroke();
      }

      if (isFin) {
        c.beginPath();
        c.arc(ox, oy, outerR + 12 * sc * ease, baseAng - halfSpan * 0.92, baseAng + halfSpan * 0.92);
        c.strokeStyle = "#fb923c";
        c.lineWidth = Math.max(2, (5 - progress * 2.5) * sc);
        c.globalAlpha = alpha * 0.78;
        c.stroke();
      }

      // Radial molten ground-impact fissure rays forward
      const rayCount = isFin ? 5 : 3;
      c.strokeStyle = "#fef08a";
      c.lineWidth = Math.max(1.8, 2.8 * sc);
      for (let fi = 0; fi < rayCount; fi += 1) {
        const ra = baseAng + (fi - (rayCount - 1) * 0.5) * 0.42;
        const r0 = 34 * sc;
        const r1 = (outerR + 8 * sc) * (0.65 + 0.35 * ease);
        c.globalAlpha = alpha * 0.85;
        c.beginPath();
        c.moveTo(ox + Math.cos(ra) * r0, oy + Math.sin(ra) * r0);
        c.lineTo(ox + Math.cos(ra + 0.08) * (r0 + (r1 - r0) * 0.52), oy + Math.sin(ra + 0.08) * (r0 + (r1 - r0) * 0.52));
        c.lineTo(ox + Math.cos(ra) * r1, oy + Math.sin(ra) * r1);
        c.stroke();
      }
      c.restore();
      return;
    }

    if (style === "arc-whip") {
      // Chain-Arc Conduit Lash: 3 deterministic crackling lightning whips + harmonic growth boundary
      const reach = (isFin ? 156 : 142) * vsc * (0.4 + 0.6 * ease);
      const whipCount = (vg.sidearmRar >= 1 || vg.sidearmUpg >= 2) ? 4 : 3;
      const segs = 6;
      for (let wi = 0; wi < whipCount; wi += 1) {
        const spread = (wi - (whipCount - 1) * 0.5) * (isFin ? 0.46 : 0.34);
        const wAng = baseAng + spread + dir * (ease - 0.5) * 0.32;
        const cosW = Math.cos(wAng), sinW = Math.sin(wAng);
        const pX = -sinW, pY = cosW;
        c.beginPath();
        c.moveTo(ox, oy);
        for (let si = 1; si <= segs; si += 1) {
          const frac = si / segs;
          const jitter = si === segs ? 0 : Math.sin(progress * 18 + wi * 2.7 + si * 3.9) * (9 + wi * 1.5) * sc;
          c.lineTo(ox + cosW * reach * frac + pX * jitter, oy + sinW * reach * frac + pY * jitter);
        }
        c.strokeStyle = wi === Math.floor(whipCount / 2) ? "#fef08a" : (isUpgraded ? edgeCol : heroColor);
        c.lineWidth = Math.max(2, (wi === Math.floor(whipCount / 2) ? 4.4 : 2.8) * sc * (1 - progress * 0.35));
        c.lineJoin = "round";
        c.lineCap = "round";
        c.globalAlpha = alpha * (wi === Math.floor(whipCount / 2) ? 0.98 : 0.80);
        c.stroke();
      }
      // Harmonic outer boundary arc showing grown conduit reach
      if (reachScale > 1.03) {
        c.beginPath();
        c.arc(ox, oy, reach, baseAng - 0.68, baseAng + 0.68);
        c.strokeStyle = edgeCol;
        c.lineWidth = Math.max(1.4, 2.0 * sc);
        c.globalAlpha = alpha * 0.62;
        c.stroke();
      }

      // Render real chained lightning arcs returned by engine
      const chains = g.slashArcChain;
      if (chains && chains.length > 0) {
        for (let ci = 0; ci < chains.length; ci += 1) {
          const ch = chains[ci];
          let x1, y1, x2, y2;
          if (typeof projFn === "function") {
            const p1 = projFn(ch.x1, ch.y1, ch.z || 0);
            const p2 = projFn(ch.x2, ch.y2, ch.z || 0);
            x1 = p1[0]; y1 = p1[1]; x2 = p2[0]; y2 = p2[1];
          } else {
            x1 = pex + (ch.x1 - g.px) * sc; y1 = pey + (ch.y1 - g.py) * sc;
            x2 = pex + (ch.x2 - g.px) * sc; y2 = pey + (ch.y2 - g.py) * sc;
          }
          const dx = x2 - x1, dy = y2 - y1, dl = Math.max(1, Math.hypot(dx, dy));
          const nx = -dy / dl, ny = dx / dl;
          c.beginPath();
          c.moveTo(x1, y1);
          for (let si = 1; si <= 4; si += 1) {
            const f = si / 5;
            const j = Math.sin(progress * 22 + ci * 3.1 + si * 4.3) * 10 * sc;
            c.lineTo(x1 + dx * f + nx * j, y1 + dy * f + ny * j);
          }
          c.lineTo(x2, y2);
          c.strokeStyle = "#fde047";
          c.lineWidth = Math.max(2.2, 3.8 * sc);
          c.globalAlpha = alpha * 0.96;
          c.stroke();
          c.strokeStyle = "#fef9c3";
          c.lineWidth = Math.max(1.2, 1.8 * sc);
          c.globalAlpha = alpha;
          c.stroke();
        }
      }
      c.restore();
      return;
    }

    // Default fallback: Calligraphic tapered sumi-ink & warm amber brushstroke smear (no geometric protractor wedge!)
    const drawCalligraphicSmear = (cDir, radBoost, bodyCol, glowCol) => {
      const halfSpan = (swing.halfAngle || 1.12) * 0.96;
      const tailA = baseAng - cDir * halfSpan * (0.95 - progress * 0.42);
      const leadA = baseAng + cDir * halfSpan * (0.18 + 0.86 * ease);
      const outerR = Math.max(58 * sc, (swing.reach || A.engine.getSlashReach()) * sc + radBoost * sc * 0.35);
      const steps = 14;
      const thickMax = (isFin ? 22 : 16) * sc * (1 - progress * 0.35);
      const outerPts = [], innerPts = [];
      for (let i = 0; i <= steps; i += 1) {
        const u = i / steps;
        const a = tailA + (leadA - tailA) * u;
        // Organic brushstroke taper: razor-thin at tail (u=0), swells near front (u=0.72), whips to point at tip (u=1)
        const env = Math.pow(Math.sin(Math.pow(u, 0.78) * Math.PI), 1.15);
        const wobble = Math.sin(u * 11.3 + progress * 5.0) * 1.6 * sc * env;
        const rOut = outerR * (0.92 + 0.10 * Math.sin(u * Math.PI)) + wobble;
        const rIn = Math.max(18 * sc, rOut - thickMax * env);
        outerPts.push([ox + Math.cos(a) * rOut, oy + Math.sin(a) * rOut]);
        innerPts.push([ox + Math.cos(a) * rIn, oy + Math.sin(a) * rIn]);
      }

      // 1. Deep sumi-ink under-stroke for painted Boston comic weight
      c.beginPath();
      c.moveTo(outerPts[0][0], outerPts[0][1]);
      for (let i = 1; i < outerPts.length; i += 1) c.lineTo(outerPts[i][0], outerPts[i][1]);
      for (let i = innerPts.length - 1; i >= 0; i -= 1) c.lineTo(innerPts[i][0], innerPts[i][1]);
      c.closePath();
      c.fillStyle = "#1c1410";
      c.globalAlpha = alpha * 0.56;
      c.fill();

      // 2. Warm amber/blade body brushstroke nestled inside the ink edge
      const bodyGrad = c.createLinearGradient(outerPts[0][0], outerPts[0][1], outerPts[steps][0], outerPts[steps][1]);
      bodyGrad.addColorStop(0, "rgba(245, 158, 11, 0.0)");
      bodyGrad.addColorStop(0.35, bodyCol);
      bodyGrad.addColorStop(0.82, glowCol);
      bodyGrad.addColorStop(1, "#fef3c7");
      c.fillStyle = bodyGrad;
      c.globalAlpha = alpha * 0.88;
      c.fill();

      // 3. Hot ivory calligraphic spine & dry-brush trailing bristle whisks
      c.beginPath();
      for (let i = 3; i <= steps; i += 1) {
        const mx = outerPts[i][0] * 0.72 + innerPts[i][0] * 0.28;
        const my = outerPts[i][1] * 0.72 + innerPts[i][1] * 0.28;
        if (i === 3) c.moveTo(mx, my); else c.lineTo(mx, my);
      }
      c.strokeStyle = "#fef9c3";
      c.lineWidth = Math.max(1.4, (3.0 - progress * 1.4) * sc);
      c.lineCap = "round";
      c.globalAlpha = alpha * 0.94;
      c.stroke();

      // Dry-brush trailing ink/amber wisps at the sweep tail
      for (let bi = 0; bi < 2; bi += 1) {
        const rOff = (bi === 0 ? -4 : 5) * sc;
        c.beginPath();
        for (let i = 1; i <= 7; i += 1) {
          const u = i / steps;
          const a = tailA + (leadA - tailA) * u;
          const rb = outerR * (0.90 + 0.06 * u) + rOff;
          const px = ox + Math.cos(a) * rb, py = oy + Math.sin(a) * rb;
          if (i === 1) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.strokeStyle = bi === 0 ? "#292018" : glowCol;
        c.lineWidth = Math.max(0.9, 1.5 * sc * (1 - progress * 0.4));
        c.globalAlpha = alpha * 0.52;
        c.stroke();
      }
    };

    const smearBody = isUpgraded ? edgeCol : "#d97706";
    const smearGlow = isUpgraded ? "#fde68a" : "#fbbf24";
    drawCalligraphicSmear(dir, 0, smearBody, smearGlow);
    if (isFin) {
      drawCalligraphicSmear(-dir, 10, vg.weaponMod === "whirlwind-fin" ? "#fb923c" : "#f59e0b", "#fef3c7");
    }
    c.restore();
  }

    A.getHeroVisualGrowth = getHeroVisualGrowth;
    A.drawRoundedRectPath = drawRoundedRectPath;
    A.drawHeroHeldWeapon = drawHeroHeldWeapon;
    A.drawSwordSlashArc = drawSwordSlashArc;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
