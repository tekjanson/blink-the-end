(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachWorldRendererPlatforms = function attachWorldRendererPlatforms(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  function renderWorldPlatforms(rc) {
    const { g, L, W, H, wy0, rm, biome, sc, sxScale, syScale, WX, WY, P3, depthItems, getBoxScreenBounds, drawBoxShadow, drawQuadTex, drawFacetedBox3D, drawFacetedGem3D, rigAtlas } = rc;
    if (rc.isScene3dActive) return;
    let orderSeq = rc.orderSeq;
    const isModRoom = Boolean(A._b2eModularRoomActive && root.B2eModularRoom);
    if (isModRoom) {
      orderSeq = root.B2eModularRoom.pushModularProps(rc, A._b2eModularRoomActive, depthItems, orderSeq);
    }
    // Experimental Vision HD-2D painted elevated platform cutouts (Vision-native sandbox rooms only)
    const visionPlatsDrawn = isModRoom || ((A._abVisionRoomMode === "vision-hd2d" && rm && rm.visionMap && A.abVisionRoom && A.abVisionRoom.drawVisionPlatforms)
      ? A.abVisionRoom.drawVisionPlatforms(rc)
      : false);
    // Elevated Solid & Floating 2D Architectural Platforms (pre-baked biome textures + hover thrusters)
    for (const pl of (visionPlatsDrawn ? [] : rm.plats)) {
      const zBase = pl.floating ? Math.max(0, pl.z - (pl.thick || 26)) : 0;
      const sb = getBoxScreenBounds(pl.x, pl.y, pl.w, pl.h, zBase, pl.z);
      depthItems.push({
        kind: "box", x0: pl.x, y0: pl.y, x1: pl.x + pl.w, y1: pl.y + pl.h, z0: zBase, z1: pl.z,
        sxMin: sb.sxMin, sxMax: sb.sxMax, syMin: sb.syMin, syMax: sb.syMax, order: orderSeq++,
        draw: () => {
          const pack = (biome && biome.pack) || (A.worldAtmo ? A.worldAtmo.packForFloor(g.floorNum) : "courtyard");
          const tier = pl.z >= 180 ? 2 : (pl.z >= 100 ? 1 : 0);
          const topC = pack === "conservatory" ? "#455246" : (pack === "archives" ? "#4b423c" : (tier === 2 ? "#473b4f" : (tier === 1 ? "#334452" : "#3a4042")));
          const frontC = pack === "foundry" ? "#422f24" : (pack === "coolant" ? "#263945" : "#2b2f36");
          const sideC = "#1f2329";
          const trimC = pack === "conservatory" ? "#8ba388" : (pack === "foundry" ? "#b87a4e" : (tier === 2 ? "#c9a86a" : "#7b8a96"));
          const floorPackImg = A.sprites.get("floor-" + pack);
          const compFloorImg = (A.worldFloorCraft && A.worldFloorCraft.getFloorCompositeTile)
            ? A.worldFloorCraft.getFloorCompositeTile(g.floorNum, biome, floorPackImg)
            : floorPackImg;
          const texPack = (A.worldBookProps && A.worldBookProps.buildBookPlatformTextures)
            ? A.worldBookProps.buildBookPlatformTextures("f" + g.floorNum, pack, compFloorImg, tier, biome.accent, (biome && biome.wallTrim) || trimC)
            : (A.sprites.getPlatformTextures ? A.sprites.getPlatformTextures("f" + g.floorNum, tier, biome.accent, trimC) : null);
          // Grounded structural steel I-beams / masonry piers (NO floating hover-thrusters!)
          if (pl.floating && A.worldAtmo) {
            A.worldAtmo.drawPlatformSupports(A.ctx, pl, zBase, P3, sc, pack);
          }
          drawFacetedBox3D(pl.x, pl.y, pl.w, pl.h, pl.z, topC, frontC, sideC, trimC, true, zBase, texPack);
          if (pl.floating) {
            const [t0x, t0y] = P3(pl.x + 4, pl.y + 4, pl.z);
            const [t1x, t1y] = P3(pl.x + pl.w - 4, pl.y + 4, pl.z);
            A.ctx.strokeStyle = "rgba(242,226,194,0.42)";
            A.ctx.lineWidth = Math.max(1.2, 1.8 * sc);
            A.ctx.beginPath(); A.ctx.moveTo(t0x, t0y); A.ctx.lineTo(t1x, t1y); A.ctx.stroke();
          }
        },
      });
    }

    // 3D Stepped Staircases & Upper/Lower Room Archways (multi-layer 3D dungeons!)
    if (rm.stairUp) {
      const st = rm.stairUp;
      const [sxS, syS] = P3(st.x, st.y, st.z);
      depthItems.push({
        kind: "entity", y: st.y, z: st.z + 20,
        sxMin: sxS - 56 * sc, sxMax: sxS + 56 * sc, syMin: syS - 96 * sc, syMax: syS + 28 * sc, order: orderSeq++,
        draw: () => {
          const open = (A.engine && A.engine.areDoorsOpen) ? A.engine.areDoorsOpen(rm) : rm.cleared;
          if (A.worldBookProps && A.worldBookProps.drawBookStairUp) {
            A.worldBookProps.drawBookStairUp(A.ctx, sxS, syS, st, open, g, sc);
            return;
          }
          const col = open ? "#38bdf8" : "#ef4444";
          const hi = open ? "#fde047" : "#fca5a5";
          const pulse = 0.88 + 0.12 * Math.sin(g.time * 6);
          A.drawGlowOn(A.ctx, sxS, syS - 22 * sc, 54 * sc * pulse, col, open ? 0.56 : 0.30);
          // 4 ascending stone/brass steps
          for (let stepI = 0; stepI < 4; stepI += 1) {
            const sw = (54 - stepI * 6) * sc;
            const sh = 7 * sc;
            const syStep = syS + (8 - stepI * 9) * sc;
            A.ctx.fillStyle = stepI % 2 === 0 ? "#475569" : "#334155";
            A.ctx.strokeStyle = hi;
            A.ctx.lineWidth = Math.max(1, 1.5 * sc);
            A.ctx.fillRect(sxS - sw * 0.5, syStep, sw, sh);
            A.ctx.strokeRect(sxS - sw * 0.5, syStep, sw, sh);
          }
          // Glowing stairwell doorway arch
          A.ctx.strokeStyle = col;
          A.ctx.lineWidth = Math.max(2.5, 4 * sc);
          A.ctx.strokeRect(sxS - 22 * sc, syS - 64 * sc, 44 * sc, 42 * sc);
          A.ctx.fillStyle = open ? "rgba(56,189,248,0.34)" : "rgba(239,68,68,0.28)";
          A.ctx.fillRect(sxS - 20 * sc, syS - 62 * sc, 40 * sc, 38 * sc);
          A.ctx.fillStyle = hi;
          A.ctx.fillText(open ? `▲ L${st.targetZ + 1} STAIRS` : "▲ LOCKED", sxS, syS - 76 * sc);
        },
      });
    }
    if (rm.stairDown) {
      const sd = rm.stairDown;
      const [dxS, dyS] = P3(sd.x, sd.y, 0);
      depthItems.push({
        kind: "entity", y: sd.y, z: 2,
        sxMin: dxS - 48 * sc, sxMax: dxS + 48 * sc, syMin: dyS - 48 * sc, syMax: dyS + 32 * sc, order: orderSeq++,
        draw: () => {
          const open = (A.engine && A.engine.areDoorsOpen) ? A.engine.areDoorsOpen(rm) : rm.cleared;
          if (A.worldBookProps && A.worldBookProps.drawBookStairDown) {
            A.worldBookProps.drawBookStairDown(A.ctx, dxS, dyS, sd, open, sc);
            return;
          }
          const col = open ? "#facc15" : "#64748b";
          A.ctx.fillStyle = "#090d16";
          A.ctx.strokeStyle = col;
          A.ctx.lineWidth = Math.max(2, 3 * sc);
          A.ctx.fillRect(dxS - 32 * sc, dyS - 22 * sc, 64 * sc, 44 * sc);
          A.ctx.strokeRect(dxS - 32 * sc, dyS - 22 * sc, 64 * sc, 44 * sc);
          for (let stepI = 0; stepI < 4; stepI += 1) {
            A.ctx.fillStyle = stepI === 3 ? "#020617" : "#334155";
            A.ctx.fillRect(dxS - 28 * sc, dyS - 18 * sc + stepI * 9 * sc, 56 * sc, 7 * sc);
          }
          A.ctx.fillStyle = col;
          A.ctx.fillText(open ? `▼ L${sd.targetZ + 1} STAIRS` : "▼ LOCKED", dxS, dyS - 34 * sc);
        },
      });
    }

    // Multi-Height Paper Mario Accordion Spring Pads
    if (rm.pads) {
      for (const pd of rm.pads) {
        const pdZ = pd.z || 0;
        const [pdx, pdy] = P3(pd.x, pd.y, pdZ);
        depthItems.push({
          kind: "entity", y: pd.y, z: pdZ + 2,
          sxMin: pdx - pd.r * 1.4 * sc, sxMax: pdx + pd.r * 1.4 * sc,
          syMin: pdy - pd.r * 1.4 * sc, syMax: pdy + pd.r * sc, order: orderSeq++,
          draw: () => {
            if (A.worldBookProps && A.worldBookProps.drawBookSpringPad) {
              A.worldBookProps.drawBookSpringPad(A.ctx, pdx, pdy, pd, g, sc);
              return;
            }
            const pulse = 0.88 + 0.12 * Math.sin(g.time * 6);
            const pop = pd.bounceT > 0 ? Math.sin((pd.bounceT / 0.28) * Math.PI) * 14 * sc : 0;
            const topY = pdy - 6 * sc - pop;
            A.drawGlowOn(A.ctx, pdx, topY, pd.r * 1.42 * sc * pulse, "#facc15", 0.52);
            // Brass accordion spring coils
            A.ctx.strokeStyle = "#fde047";
            A.ctx.lineWidth = Math.max(1.5, 2.2 * sc);
            A.ctx.beginPath();
            A.ctx.ellipse(pdx, pdy + 3 * sc, pd.r * 0.62 * sc, pd.r * 0.24 * sc, 0, 0, Math.PI * 2);
            A.ctx.stroke();
            A.ctx.beginPath();
            A.ctx.ellipse(pdx, (pdy + topY) * 0.5, pd.r * 0.72 * sc, pd.r * 0.28 * sc, 0, 0, Math.PI * 2);
            A.ctx.stroke();
            A.drawDiscOn(A.ctx, pdx, topY, pd.r * 0.82 * sc * pulse, "#f59e0b", 0.92);
            A.drawRingOn(A.ctx, pdx, topY, pd.r * 0.92 * sc * pulse, "#fef08a", 0.98, Math.max(2, 4 * sc));
            A.ctx.fillStyle = "#fef9c3";
            A.ctx.fillText("▲ UP", pdx, topY);
          },
        });
      }
    }

    // Sky-Anchor Jump Crystals (floating grapple points to higher 2D platforms & aerial combat)
    if (rm.skyAnchors) {
      for (let ai = 0; ai < rm.skyAnchors.length; ai += 1) {
        const anc = rm.skyAnchors[ai];
        const [ax, ay] = P3(anc.x, anc.y, anc.z);
        const [agx, agy] = P3(anc.x, anc.y, 0);
        const ready = !(anc.cooldown > 0);
        const isHover = g.hoverSkyAnchorIdx === ai;
        depthItems.push({
          kind: "entity", y: anc.y, z: anc.z,
          sxMin: ax - 50 * sc, sxMax: ax + 50 * sc, syMin: ay - 62 * sc, syMax: Math.max(ay, agy) + 42 * sc, order: orderSeq++,
          draw: () => {
            if (A.worldBookProps && A.worldBookProps.drawBookCapacitorRelay) {
              A.worldBookProps.drawBookCapacitorRelay(A.ctx, ax, ay, agx, agy, anc, ai, ready, isHover, g, sc);
              return;
            }
            const pulse = 0.88 + 0.12 * Math.sin(g.time * 7 + ai);
            // Ground footprint ring + altitude tether so height & landing position read instantly
            A.ctx.save();
            A.ctx.strokeStyle = ready ? "rgba(103,232,249,0.34)" : "rgba(100,116,139,0.22)";
            A.ctx.lineWidth = Math.max(1.2, 1.8 * sc);
            A.ctx.setLineDash([4 * sc, 5 * sc]);
            A.ctx.beginPath(); A.ctx.moveTo(agx, agy); A.ctx.lineTo(ax, ay + 14 * sc); A.ctx.stroke();
            A.ctx.setLineDash([]);
            A.ctx.fillStyle = ready ? "rgba(56,189,248,0.16)" : "rgba(15,23,42,0.18)";
            A.ctx.beginPath(); A.ctx.ellipse(agx, agy, 20 * sc, 8 * sc, 0, 0, Math.PI * 2); A.ctx.fill();
            A.ctx.strokeStyle = ready ? "rgba(103,232,249,0.52)" : "rgba(71,85,105,0.35)";
            A.ctx.lineWidth = Math.max(1, 1.5 * sc);
            A.ctx.beginPath(); A.ctx.ellipse(agx, agy, 20 * sc, 8 * sc, 0, 0, Math.PI * 2); A.ctx.stroke();
            A.ctx.restore();
            if (ready) {
              A.drawGlowOn(A.ctx, ax, ay, (isHover ? 58 : 44) * sc * pulse, isHover ? "#fde047" : "#38bdf8", isHover ? 0.72 : 0.54);
              A.drawRingOn(A.ctx, ax, ay, anc.r * 0.92 * sc * pulse, isHover ? "#fde047" : "#67e8f9", 0.90, Math.max(2, 3.0 * sc));
              drawFacetedGem3D(anc.x, anc.y, anc.z, isHover ? 21 : 18, "#38bdf8", "#e0f2fe", "#0369a1", g.time * 2.8 + ai * 0.7);
              if (!isHover) {
                A.ctx.fillStyle = "#bae6fd";
                A.ctx.fillText("JUMP", ax, ay - 34 * sc);
              }
            } else {
              A.drawRingOn(A.ctx, ax, ay, anc.r * 0.68 * sc, "#475569", 0.50, Math.max(1.5, 2 * sc));
              drawFacetedGem3D(anc.x, anc.y, anc.z, 13, "#475569", "#94a3b8", "#1e293b", g.time * 1.1 + ai);
            }
          },
        });
      }
    }

    // Golden Spinning Paper Mario Sky-Coins along jump arcs
    if (rm.skyCoins) {
      for (const scoin of rm.skyCoins) {
        if (scoin.taken) continue;
        const bob = Math.sin(g.time * 4.5 + scoin.x * 0.02) * 5;
        const [cxC, cyC] = P3(scoin.x, scoin.y, scoin.z + bob);
        depthItems.push({
          kind: "entity", y: scoin.y, z: scoin.z,
          sxMin: cxC - 20 * sc, sxMax: cxC + 20 * sc, syMin: cyC - 20 * sc, syMax: cyC + 20 * sc, order: orderSeq++,
          draw: () => {
            if (A.worldBookProps && A.worldBookProps.drawBookTransitToken) {
              A.worldBookProps.drawBookTransitToken(A.ctx, cxC, cyC, scoin, g, sc);
              return;
            }
            const wScale = Math.max(0.28, Math.abs(Math.cos(g.time * 4 + scoin.x * 0.02)));
            const rad = 11 * sc;
            A.drawGlowOn(A.ctx, cxC, cyC, 22 * sc, "#fde047", 0.34);
            A.ctx.fillStyle = "#facc15";
            A.ctx.strokeStyle = "#fef9c3";
            A.ctx.lineWidth = Math.max(1.2, 2 * sc);
            A.ctx.beginPath();
            A.ctx.ellipse(cxC, cyC, rad * wScale, rad, 0, 0, Math.PI * 2);
            A.ctx.fill();
            A.ctx.stroke();
          },
        });
      }
    }

    // Cover Obstacles: low brick planters/bollards outdoors (F1), full structural columns indoors (F2-F10)
    // Skip generic 3D box pillars in Vision HD-2D mode (painted columns + occluders are already rendered!)
    for (const pl of (visionPlatsDrawn ? [] : rm.pillars)) {
      const obsH = pl.height || pl.h || 112;
      const sb = getBoxScreenBounds(pl.x, pl.y, pl.w, pl.h, 0, obsH);
      depthItems.push({
        kind: "box", x0: pl.x, y0: pl.y, x1: pl.x + pl.w, y1: pl.y + pl.h, z0: 0, z1: obsH,
        sxMin: sb.sxMin, sxMax: sb.sxMax, syMin: sb.syMin, syMax: sb.syMax, order: orderSeq++,
        draw: () => {
          const pack = (biome && biome.pack) || (A.worldAtmo ? A.worldAtmo.packForFloor(g.floorNum) : "courtyard");
          const pTex = (A.worldFloorCraft && A.worldFloorCraft.buildFloorObstacleTextures)
            ? A.worldFloorCraft.buildFloorObstacleTextures(g.floorNum, biome)
            : ((A.worldBookProps && A.worldBookProps.buildBookPillarTextures)
              ? A.worldBookProps.buildBookPillarTextures("f" + g.floorNum, pack, biome.accent)
              : (A.sprites.getPillarTextures ? A.sprites.getPillarTextures("f" + g.floorNum, biome.accent) : null));
          const bs = (A.worldBookProps && A.worldBookProps.getPackStyle) ? A.worldBookProps.getPackStyle(pack) : null;
          drawFacetedBox3D(pl.x, pl.y, pl.w, pl.h, obsH, (biome && biome.wallColor) || (bs ? bs.colA : "#475569"), bs ? bs.colB : "#1e293b", "#141210", (biome && biome.wallTrim) || (bs ? bs.colTrim : "#b89b6e"), true, 0, pTex);
        },
      });
    }

    // Relay Beacons
    if (rm.type === ROOM_COMBAT && !rm.cleared && rm.objType === OBJ_BEACONS) {
      for (const b of rm.beacons) {
        const bx = WX(b.x), by = WY(b.y);
        depthItems.push({
          kind: "entity", y: b.y, z: 0,
          sxMin: bx - 44 * sc, sxMax: bx + 44 * sc, syMin: by - 66 * sc, syMax: by + 44 * sc, order: orderSeq++,
          draw: () => {
            const bc = b.active ? "#34d399" : "#38bdf8";
            A.drawGlowOn(A.ctx, bx, by, (b.active ? 54 : 44 + 8 * Math.sin(g.time * 6)) * sc, bc, b.active ? 0.5 : 0.36);
            A.drawRingOn(A.ctx, bx, by, (b.active ? 42 : 48) * sc, bc, 0.9, 4 * sc);
            if (rigAtlas) A.ctx.drawImage(rigAtlas, 2 * 128, 6 * 128, 128, 128, bx - 38 * sc, by - 48 * sc, 76 * sc, 76 * sc);
            A.ctx.fillStyle = bc;
            A.ctx.fillText(b.active ? "ONLINE" : "ACTIVATE", bx, by - 58 * sc);
          },
        });
      }
    }

    // Boston Overworld interactive salvage cache beacon (3D standee drawn by scene-3d when active)
    if (rm.isPrologue && rm.bostonCache && !rm.bostonCache.claimed && !A._b2eScene3dActive) {
      const bc = rm.bostonCache;
      const [bcx, bcy] = P3(bc.x, bc.y, 18);
      depthItems.push({
        kind: "entity", y: bc.y, z: 24,
        sxMin: bcx - 56 * sc, sxMax: bcx + 56 * sc, syMin: bcy - 92 * sc, syMax: bcy + 30 * sc, order: orderSeq++,
        draw: () => {
          A.drawGlowOn(A.ctx, bcx, bcy - 12 * sc, 76 * sc, "#facc15", 0.45 + 0.14 * Math.sin(g.time * 3.8));
          A.drawRingOn(A.ctx, bcx, bcy + 10 * sc, (28 + 4 * Math.sin(g.time * 3.2)) * sc, "#fde047", 0.72, 2.5 * sc);
          drawFacetedGem3D(bc.x, bc.y, 34 + Math.sin(g.time * 3.0) * 5, 22, "#f59e0b", "#fef9c3", "#92400e", g.time * 2.2);
          if (Math.hypot(g.px - bc.x, g.py - bc.y) < 190) {
            A.ctx.fillStyle = "#fef08a";
            A.ctx.fillText(A.formatInteractText("[A] " + bc.label), bcx, bcy - 74 * sc);
          }
        },
      });
    }
    // Treasure Relic (single grounded cookie tin centerpiece on floor z=0 — zero double-overlay parallax)
    if (rm.type === ROOM_TREASURE && !rm.rewardTaken) {
      const cx = WX(ROOM_W * 0.5), cy = WY(ROOM_H * 0.5);
      depthItems.push({
        kind: "entity", y: ROOM_H * 0.5, z: 0,
        sxMin: cx - 64 * sc, sxMax: cx + 64 * sc, syMin: cy - 110 * sc, syMax: cy + 36 * sc, order: orderSeq++,
        draw: () => {
          A.drawGlowOn(A.ctx, cx, cy - 16 * sc, 96 * sc, "#d99b52", 0.36);
          const tinImg = A.sprites.get("prop-cookie-tin-plinth");
          if (tinImg) {
            const aspect = (tinImg.naturalHeight || 1) / Math.max(1, tinImg.naturalWidth || 1);
            const dw = 118 * sc, dh = dw * aspect;
            A.ctx.save();
            A.ctx.fillStyle = "rgba(8,10,16,0.44)";
            A.ctx.beginPath(); A.ctx.ellipse(cx, cy + 12 * sc, dw * 0.44, 12 * sc, 0, 0, Math.PI * 2); A.ctx.fill();
            A.ctx.drawImage(tinImg, cx - dw * 0.5, cy - dh * 0.78, dw, dh);
            A.ctx.restore();
          } else {
            drawFacetedGem3D(ROOM_W * 0.5, ROOM_H * 0.5, 42, 26, "#d99b52", "#fde68a", "#78350f", g.time * 2.1);
          }
          if (Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5) < 180) {
            A.ctx.fillStyle = "#fde047"; A.ctx.fillText(A.formatInteractText("[A] RELIC + GEAR"), cx, cy - 102 * sc);
          }
        },
      });
    }
    if (rm.lorePuzzle && rm.lorePuzzle.active && !rm.lorePuzzle.collected) {
      const lp = rm.lorePuzzle;
      const [lx, ly] = P3(lp.x, lp.y, lp.z);
      depthItems.push({
        kind: "entity", y: lp.y, z: lp.z + 44,
        sxMin: lx - 56 * sc, sxMax: lx + 56 * sc, syMin: ly - 104 * sc, syMax: ly + 28 * sc, order: orderSeq++,
        draw: () => {
          A.drawGlowOn(A.ctx, lx, ly - 24 * sc, 72 * sc, "#fde047", 0.62);
          drawFacetedGem3D(lp.x, lp.y, lp.z + 44, 28, "#facc15", "#fef9c3", "#b45309", g.time * 2.5);
          A.ctx.fillStyle = "#fef08a"; A.ctx.fillText(A.formatInteractText("LORE RELIC [A]"), lx, ly - 92 * sc);
        },
      });
    }
    if (rm.bossDrop && rm.bossDrop.active && !rm.bossDrop.claimed) {
      const bd = rm.bossDrop, pw = FLOOR_POWERUPS[bd.powerupId] || FLOOR_POWERUPS[0];
      const [bx, by] = P3(bd.x, bd.y, 44);
      depthItems.push({
        kind: "entity", y: bd.y, z: 44,
        sxMin: bx - 48 * sc, sxMax: bx + 48 * sc, syMin: by - 68 * sc, syMax: by + 44 * sc, order: orderSeq++,
        draw: () => {
          drawFacetedGem3D(bd.x, bd.y, 44, 30, pw.color, "#fef9c3", "#6d28d9", g.time * 2.4);
          A.ctx.fillStyle = "#fef08a"; A.ctx.fillText(A.formatInteractText(`[A] ${pw.name.toUpperCase()}`), WX(bd.x), WY(bd.y - 96));
        },
      });
    }

    // Portal Archway: Left Pillar, Right Pillar, Center Vortex, Overhead Lintel
    if (rm.portal && rm.portal.active) {
      const pt = rm.portal, cxp = WX(pt.x), cyp = WY(pt.y);
      const pulse = 0.9 + 0.1 * Math.sin(g.time * 5);
      const lpSb = getBoxScreenBounds(pt.x - 66, pt.y - 26, 28, 52, 0, 118);
      depthItems.push({
        kind: "box", x0: pt.x - 66, y0: pt.y - 26, x1: pt.x - 38, y1: pt.y + 26, z0: 0, z1: 118,
        sxMin: lpSb.sxMin, sxMax: lpSb.sxMax, syMin: lpSb.syMin, syMax: lpSb.syMax, order: orderSeq++,
        draw: () => { drawFacetedBox3D(pt.x - 66, pt.y - 26, 28, 52, 118, "#64748b", "#334155", "#1e293b", "#fde047", true, 0); },
      });
      const rpSb = getBoxScreenBounds(pt.x + 38, pt.y - 26, 28, 52, 0, 118);
      depthItems.push({
        kind: "box", x0: pt.x + 38, y0: pt.y - 26, x1: pt.x + 66, y1: pt.y + 26, z0: 0, z1: 118,
        sxMin: rpSb.sxMin, sxMax: rpSb.sxMax, syMin: rpSb.syMin, syMax: rpSb.syMax, order: orderSeq++,
        draw: () => { drawFacetedBox3D(pt.x + 38, pt.y - 26, 28, 52, 118, "#64748b", "#334155", "#1e293b", "#fde047", true, 0); },
      });
      depthItems.push({
        kind: "entity", y: pt.y, z: 42,
        sxMin: cxp - 46 * sc, sxMax: cxp + 46 * sc, syMin: cyp - 88 * sc, syMax: cyp + 4 * sc, order: orderSeq++,
        draw: () => {
          A.drawDiscOn(A.ctx, cxp, cyp - 42 * sc, 42 * sc * pulse, "rgba(126,34,206,0.72)", 0.9);
          A.drawRingOn(A.ctx, cxp, cyp - 42 * sc, 44 * sc * pulse, "#facc15", 0.96, 6 * sc);
          A.drawRingOn(A.ctx, cxp, cyp - 42 * sc, 28 * sc * (2 - pulse), "#38bdf8", 0.94, 4 * sc);
        },
      });
      const lnSb = getBoxScreenBounds(pt.x - 74, pt.y - 28, 148, 56, 112, 134);
      depthItems.push({
        kind: "box", x0: pt.x - 74, y0: pt.y - 28, x1: pt.x + 74, y1: pt.y + 28, z0: 112, z1: 134,
        sxMin: lnSb.sxMin, sxMax: lnSb.sxMax, syMin: lnSb.syMin, syMax: lnSb.syMax, order: orderSeq++,
        draw: () => {
          const info = drawFacetedBox3D(pt.x - 74, pt.y - 28, 148, 56, 134, "#94a3b8", "#475569", "#334155", "#fde047", true, 112);
          A.ctx.fillStyle = "#fef08a"; A.ctx.fillText(A.formatInteractText(`[A] ASCEND -> FLOOR ${pt.targetFloor}`), info.cx, info.cy - 20 * sc);
        },
      });
    }

    // Painted Crates & Pressurized Hazard Fuel Drums (replaces flat red "TNT" squares!)
    for (const c of g.crates) {
      const cx = WX(c.x), cy = WY(c.y), s = 54 * sc;
      // Row 24: clear lethal blast-radius telegraph when fuse is armed
      if (c.kind !== CRATE_GOLD && c.fuseT > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(g.time * (c.fuseT < 0.6 ? 26 : 12));
        const br = 210 * sxScale;
        A.ctx.save();
        A.ctx.fillStyle = `rgba(239,68,68,${(0.08 + pulse * 0.14).toFixed(2)})`;
        A.ctx.beginPath(); A.ctx.arc(cx, cy, br, 0, Math.PI * 2); A.ctx.fill();
        A.ctx.strokeStyle = `rgba(248,113,113,${(0.45 + pulse * 0.45).toFixed(2)})`;
        A.ctx.lineWidth = Math.max(2, 3 * sc);
        A.ctx.setLineDash([10 * sc, 7 * sc]);
        A.ctx.beginPath(); A.ctx.arc(cx, cy, br, 0, Math.PI * 2); A.ctx.stroke();
        A.ctx.restore();
      }
      depthItems.push({
        kind: "entity", y: c.y, z: 0,
        sxMin: cx - s * 0.5, sxMax: cx + s * 0.5, syMin: cy - s * 0.5, syMax: cy + s * 0.5, order: orderSeq++,
        draw: () => {
          const pack = (biome && biome.pack) || (A.worldAtmo ? A.worldAtmo.packForFloor(g.floorNum) : "courtyard");
          if (isModRoom && root.B2eModularRoom.getKitImage) {
            const mkKey = c.kind === CRATE_GOLD ? "prop-salvage-crate" : "prop-fuel-drum";
            const mkKit = (A._b2eModularRoomActive && A._b2eModularRoomActive.kitId) || "f1-courtyard";
            const mkImg = root.B2eModularRoom.getKitImage(mkKit, mkKey);
            if (mkImg) {
              A.ctx.save();
              A.ctx.fillStyle = "rgba(8,10,16,0.42)";
              A.ctx.beginPath(); A.ctx.ellipse(cx, cy + 12 * sc, s * 0.42, 9 * sc, 0, 0, Math.PI * 2); A.ctx.fill();
              const fastB = c.kind !== CRATE_GOLD && c.fuseT > 0 && Math.sin(g.time * (c.fuseT < 0.6 ? 34 : 16)) > 0.25;
              if (c.hitFlash > 0 || fastB) A.ctx.filter = "brightness(2.2)";
              const ma = (mkImg.naturalHeight || 1) / Math.max(1, mkImg.naturalWidth || 1);
              const mdw = c.kind === CRATE_GOLD ? s * 1.15 : s * 0.78;
              const mdh = mdw * ma;
              A.ctx.drawImage(mkImg, cx - mdw * 0.5, cy - mdh * 0.80, mdw, mdh);
              if (c.kind !== CRATE_GOLD && c.fuseT > 0) {
                A.ctx.filter = "none"; A.ctx.font = `900 ${Math.max(11, Math.round(14 * sc))}px ui-sans-serif, system-ui, sans-serif`;
                A.ctx.textAlign = "center"; A.ctx.fillStyle = c.fuseT < 0.6 ? "#fecaca" : "#fde047";
                A.ctx.fillText(c.fuseT.toFixed(1) + "s", cx, cy - s * 0.92);
              }
              A.ctx.restore();
              return;
            }
          }
          if (c.kind === CRATE_GOLD && A.worldBookProps && A.worldBookProps.drawBookSalvageCrate) {
            A.worldBookProps.drawBookSalvageCrate(A.ctx, cx, cy, s, sc, pack, c.hitFlash, biome && biome.crateTag);
            return;
          }
          const sp = A.sprites.get(c.kind === CRATE_GOLD ? "prop-crate" : "prop-oil-drum");
          A.ctx.save();
          A.ctx.fillStyle = "rgba(8,10,16,0.38)";
          A.ctx.beginPath(); A.ctx.ellipse(cx, cy + 14 * sc, s * 0.42, 8 * sc, 0, 0, Math.PI * 2); A.ctx.fill();
          const fastBlink = c.kind !== CRATE_GOLD && c.fuseT > 0 && Math.sin(g.time * (c.fuseT < 0.6 ? 34 : 16)) > 0.25;
          if (c.hitFlash > 0 || fastBlink) A.ctx.filter = "brightness(2.2)";
          if (sp) {
            const asp = (sp.naturalHeight || 1) / Math.max(1, sp.naturalWidth || 1);
            const dw = c.kind === CRATE_GOLD ? s * 1.08 : s * 0.72;
            const dh = dw * asp;
            A.ctx.drawImage(sp, cx - dw * 0.5, cy - dh * 0.78, dw, dh);
          } else {
            A.ctx.fillStyle = c.kind === CRATE_GOLD ? "#a16207" : "#991b1b";
            A.ctx.fillRect(cx - s * 0.4, cy - s * 0.4, s * 0.8, s * 0.8);
          }
          if (c.kind !== CRATE_GOLD && c.fuseT > 0) {
            A.ctx.filter = "none";
            A.ctx.font = `900 ${Math.max(11, Math.round(14 * sc))}px ui-sans-serif, system-ui, sans-serif`;
            A.ctx.textAlign = "center";
            A.ctx.fillStyle = c.fuseT < 0.6 ? "#fecaca" : "#fde047";
            A.ctx.fillText(c.fuseT.toFixed(1) + "s", cx, cy - s * 0.92);
          }
          A.ctx.restore();
        },
      });
    }

    // Flat floor pickups drawn in ground pass (+ magnetic vacuum glow trails on room clear)
    for (let ki = 0; ki < g.pickups.length; ki += 1) {
      const pk = g.pickups[ki];
      const pxS = WX(pk.x), pyS = WY(pk.y);
      const pCol = pk.kind === 0 ? "#facc15" : "#34d399";
      if (pk.vacuum) {
        A.drawGlowOn(A.ctx, pxS, pyS, 20 * sc, pCol, 0.55);
        A.ctx.save();
        A.ctx.strokeStyle = pCol;
        A.ctx.globalAlpha = 0.55;
        A.ctx.lineWidth = Math.max(1.5, 2.5 * sc);
        A.ctx.beginPath(); A.ctx.moveTo(pxS, pyS); A.ctx.lineTo(WX(g.px), WY(g.py)); A.ctx.stroke();
        A.ctx.restore();
      }
      A.drawDiscOn(A.ctx, pxS, pyS, (pk.vacuum ? 10.5 : 9) * sc, pCol, 1);
    }

    rc.orderSeq = orderSeq;
  }
    A.renderWorldPlatforms = renderWorldPlatforms;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
