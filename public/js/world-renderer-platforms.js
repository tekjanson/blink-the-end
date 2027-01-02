(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachWorldRendererPlatforms = function attachWorldRendererPlatforms(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  let brassJumpPadImg = null;
  function getBrassJumpPadImg() {
    const activeKit = (A._b2eModularRoomActive && A._b2eModularRoomActive.kitId) || "f1-courtyard";
    const fromKit = (root.B2eModularRoom && root.B2eModularRoom.getKitImage)
      ? (root.B2eModularRoom.getKitImage(activeKit, "prop-brass-jumppad") || root.B2eModularRoom.getKitImage("f1-courtyard", "prop-brass-jumppad"))
      : null;
    if (fromKit && fromKit.naturalWidth > 0) return fromKit;
    const fromSprites = (A.sprites && A.sprites.get) ? A.sprites.get("prop-brass-jumppad") : null;
    if (fromSprites && fromSprites.naturalWidth > 0) return fromSprites;
    if (!brassJumpPadImg && typeof Image !== "undefined") {
      brassJumpPadImg = new Image();
      brassJumpPadImg.src = "./assets/modular-rooms/f1-courtyard/prop-brass-jumppad.png";
    }
    return (brassJumpPadImg && brassJumpPadImg.complete && brassJumpPadImg.naturalWidth > 0) ? brassJumpPadImg : null;
  }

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

    // Painted Weathered-Brass Pneumatic Jump Pads (Row 155: replaces raw navy/orange circles)
    if (rm.pads) {
      for (const pd of rm.pads) {
        const pdZ = pd.z || 0;
        const [pdx, pdy] = P3(pd.x, pd.y, pdZ);
        depthItems.push({
          kind: "entity", y: pd.y, z: pdZ + 2,
          sxMin: pdx - pd.r * 1.45 * sc, sxMax: pdx + pd.r * 1.45 * sc,
          syMin: pdy - pd.r * 1.45 * sc, syMax: pdy + pd.r * 1.05 * sc, order: orderSeq++,
          draw: () => {
            const ctx = A.ctx;
            const pulse = 0.88 + 0.12 * Math.sin(g.time * 5.2 + pd.x * 0.02);
            const bounceFrac = pd.bounceT > 0 ? Math.sin((pd.bounceT / 0.28) * Math.PI) : 0;
            const pop = bounceFrac * 13 * sc;
            const topY = pdy - 4 * sc - pop;
            const gRx = pd.r * 1.12 * sc, gRy = pd.r * 0.50 * sc;
            const padImg = getBrassJumpPadImg();
            ctx.save();
            // Grounded contact shadow & subtle warm amber pneumatic glint
            ctx.fillStyle = "rgba(6,8,14,0.56)";
            ctx.beginPath(); ctx.ellipse(pdx, pdy + 7 * sc, gRx * 1.08, gRy * 1.08, 0, 0, Math.PI * 2); ctx.fill();
            A.drawGlowOn(ctx, pdx, topY, pd.r * 1.24 * sc * pulse, "#f59e0b", 0.30 + bounceFrac * 0.28);
            // Subtle rising pneumatic steam wisps
            for (let si = 0; si < 3; si += 1) {
              const ph = (g.time * 0.78 + si * 0.33 + pd.x * 0.01) % 1;
              ctx.fillStyle = "rgba(232,224,205," + ((1 - ph) * (0.20 + bounceFrac * 0.22)).toFixed(3) + ")";
              ctx.beginPath();
              ctx.ellipse(pdx + Math.sin(g.time * 2.1 + si * 2.1) * 9 * sc, topY - 4 * sc - ph * 30 * sc, (7 + ph * 9) * sc, (2.6 + ph * 3.5) * sc, 0, 0, Math.PI * 2);
              ctx.fill();
            }
            if (padImg) {
              const asp = (padImg.naturalHeight || 1) / Math.max(1, padImg.naturalWidth || 1);
              const dw = pd.r * 2.48 * sc * (1 + bounceFrac * 0.08);
              const dh = dw * asp * (1 - bounceFrac * 0.04);
              ctx.drawImage(padImg, pdx - dw * 0.5, topY - dh * 0.54, dw, dh);
              // Subtle pulsing amber pressure ring shimmer
              ctx.strokeStyle = "rgba(253,224,71," + (0.34 + 0.28 * pulse + bounceFrac * 0.32).toFixed(3) + ")";
              ctx.lineWidth = Math.max(1.4, 2.2 * sc);
              ctx.beginPath(); ctx.ellipse(pdx, topY - 2 * sc, dw * 0.27, dh * 0.25, 0, 0, Math.PI * 2); ctx.stroke();
            } else {
              // Cohesive weathered-brass & cast-iron painterly fallback while sprite loads
              const rx = pd.r * 0.96 * sc, ry = pd.r * 0.46 * sc;
              ctx.fillStyle = "#24201c";
              ctx.strokeStyle = "#8c6b3f";
              ctx.lineWidth = Math.max(1.8, 2.6 * sc);
              ctx.beginPath(); ctx.ellipse(pdx, pdy + 3 * sc, rx * 1.08, ry * 1.10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
              ctx.fillStyle = "#3a3228";
              ctx.strokeStyle = "#c89b54";
              ctx.lineWidth = Math.max(1.6, 2.2 * sc);
              ctx.beginPath(); ctx.ellipse(pdx, topY, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
              // Riveted brass collar bolts
              ctx.fillStyle = "#e6be78";
              for (let bi = 0; bi < 6; bi += 1) {
                const ba = bi * (Math.PI / 3) + Math.PI / 6;
                ctx.beginPath();
                ctx.arc(pdx + Math.cos(ba) * rx * 0.86, topY + Math.sin(ba) * ry * 0.84, Math.max(1.5, 2.1 * sc), 0, Math.PI * 2);
                ctx.fill();
              }
              // Recessed dark iron vent plate + warm amber pressure ring + embossed chevron
              ctx.fillStyle = "#1c1916";
              ctx.strokeStyle = "rgba(251,191,36," + (0.68 + 0.24 * pulse).toFixed(3) + ")";
              ctx.lineWidth = Math.max(1.8, 2.6 * sc);
              ctx.beginPath(); ctx.ellipse(pdx, topY, rx * 0.64, ry * 0.62, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
              ctx.strokeStyle = "#fde68a";
              ctx.lineWidth = Math.max(2, 2.8 * sc);
              ctx.beginPath();
              ctx.moveTo(pdx - 10 * sc, topY + 2.5 * sc);
              ctx.lineTo(pdx, topY - 6.5 * sc);
              ctx.lineTo(pdx + 10 * sc, topY + 2.5 * sc);
              ctx.stroke();
            }
            ctx.restore();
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
          const relicImg = (root.B2eModularRoom && root.B2eModularRoom.getKitImage)
            ? (root.B2eModularRoom.getKitImage("f1-courtyard", "prop-boss-relic") || root.B2eModularRoom.getKitImage("f0-boston", "prop-relic-coffer"))
            : null;
          const bobY = Math.sin(g.time * 3.4) * 5 * sc;
          A.drawGlowOn(A.ctx, bx, by + 16 * sc, 64 * sc, pw.color || "#facc15", 0.42);
          if (relicImg && relicImg.naturalWidth > 0) {
            const asp = (relicImg.naturalHeight || 1) / Math.max(1, relicImg.naturalWidth || 1);
            const dw = 68 * sc, dh = dw * asp;
            A.ctx.drawImage(relicImg, bx - dw * 0.5, by - dh * 0.58 + bobY, dw, dh);
          } else {
            drawFacetedGem3D(bd.x, bd.y, 44, 30, pw.color, "#fef9c3", "#6d28d9", g.time * 2.4);
          }
          A.ctx.fillStyle = "#fef08a"; A.ctx.fillText(A.formatInteractText(`[A] ${pw.name.toUpperCase()}`), WX(bd.x), WY(bd.y - 96));
        },
      });
    }

    // Prominent Floor Descent Portal Pad (kit prop-portal-pad + rotating cyan/gold rings + vertical light beam motes + NEXT FLOOR beacon)
    if (rm.portal && rm.portal.active) {
      const pt = rm.portal, cxp = WX(pt.x), cyp = WY(pt.y);
      const pulse = 0.90 + 0.10 * Math.sin(g.time * 5.2);
      depthItems.push({
        kind: "entity", y: pt.y, z: 4,
        sxMin: cxp - 96 * sc, sxMax: cxp + 96 * sc, syMin: cyp - 160 * sc, syMax: cyp + 56 * sc, order: orderSeq++,
        draw: () => {
          const ctx = A.ctx;
          const activeKit = (A._b2eModularRoomActive && A._b2eModularRoomActive.kitId) || "f1-courtyard";
          const padImg = (root.B2eModularRoom && root.B2eModularRoom.getKitImage)
            ? (root.B2eModularRoom.getKitImage(activeKit, "prop-portal-pad") || root.B2eModularRoom.getKitImage("f1-courtyard", "prop-portal-pad"))
            : null;
          ctx.save();
          // Ground contact shadow + luminous pool
          ctx.fillStyle = "rgba(4,8,18,0.62)";
          ctx.beginPath(); ctx.ellipse(cxp, cyp + 12 * sc, 82 * sc, 34 * sc, 0, 0, Math.PI * 2); ctx.fill();
          A.drawGlowOn(ctx, cxp, cyp - 4 * sc, 118 * sc * pulse, "#38bdf8", 0.56);
          A.drawGlowOn(ctx, cxp, cyp - 20 * sc, 72 * sc * pulse, "#facc15", 0.34);
          if (padImg && padImg.naturalWidth > 0) {
            const asp = (padImg.naturalHeight || 1) / Math.max(1, padImg.naturalWidth || 1);
            const dw = 152 * sc, dh = dw * asp;
            ctx.drawImage(padImg, cxp - dw * 0.5, cyp - dh * 0.62, dw, dh);
          } else {
            ctx.fillStyle = "#1e293b";
            ctx.strokeStyle = "#facc15";
            ctx.lineWidth = Math.max(2.2, 3.2 * sc);
            ctx.beginPath(); ctx.ellipse(cxp, cyp, 72 * sc, 30 * sc, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }
          // Animated rotating concentric cyan & gold portal rings
          ctx.save();
          ctx.translate(cxp, cyp);
          ctx.scale(1, 0.44);
          ctx.rotate(g.time * 1.45);
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = Math.max(2.5, 4 * sc);
          ctx.setLineDash([18 * sc, 10 * sc]);
          ctx.beginPath(); ctx.arc(0, 0, 62 * sc * pulse, 0, Math.PI * 2); ctx.stroke();
          ctx.rotate(-g.time * 2.8);
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = Math.max(2, 3.2 * sc);
          ctx.setLineDash([12 * sc, 8 * sc]);
          ctx.beginPath(); ctx.arc(0, 0, 44 * sc * (2 - pulse), 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
          // Vertical portal light beam column
          const beamH = 148 * sc;
          const bGrad = ctx.createLinearGradient(cxp, cyp, cxp, cyp - beamH);
          bGrad.addColorStop(0, "rgba(56,189,248,0.44)");
          bGrad.addColorStop(0.55, "rgba(250,204,21,0.22)");
          bGrad.addColorStop(1, "rgba(56,189,248,0)");
          ctx.fillStyle = bGrad;
          ctx.fillRect(cxp - 34 * sc, cyp - beamH, 68 * sc, beamH);
          // Rising cyan & gold light motes inside portal column
          for (let mi = 0; mi < 6; mi += 1) {
            const prog = (g.time * 0.72 + mi * 0.167) % 1;
            const mx = cxp + Math.sin(g.time * 3.4 + mi * 1.7) * 24 * sc;
            const my = cyp - prog * beamH;
            ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.92;
            ctx.fillStyle = mi % 2 === 0 ? "#67e8f9" : "#fde047";
            ctx.beginPath(); ctx.arc(mx, my, (3.2 + (1 - prog) * 2.2) * sc, 0, Math.PI * 2); ctx.fill();
          }
          ctx.globalAlpha = 1;
          // Clear high-contrast NEXT FLOOR beacon pill
          const labelTxt = A.formatInteractText("NEXT FLOOR → F" + String(pt.targetFloor) + " [A]");
          ctx.font = `900 ${Math.max(11, Math.round(13 * sc))}px ui-sans-serif, system-ui, sans-serif`;
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          const bw = Math.max(146 * sc, ctx.measureText(labelTxt).width + 22 * sc);
          const bh = 26 * sc;
          const by = cyp - beamH * 0.84;
          ctx.fillStyle = "rgba(8,14,28,0.92)";
          ctx.fillRect(cxp - bw * 0.5, by - bh * 0.5, bw, bh);
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = Math.max(1.8, 2.4 * sc);
          ctx.strokeRect(cxp - bw * 0.5, by - bh * 0.5, bw, bh);
          ctx.fillStyle = "#fef08a";
          ctx.fillText(labelTxt, cxp, by + 0.5);
          ctx.restore();
        },
      });
    }

    // Painted Crates & Pressurized Hazard Fuel Drums (Row 135: diegetic brass/amber ground glint + crisp silhouette rim pop)
    for (const c of g.crates) {
      const cx = WX(c.x), cy = WY(c.y), s = 54 * sc;
      const isGold = c.kind === CRATE_GOLD;
      const isArmed = !isGold && c.fuseT > 0;
      // Row 24: clear lethal blast-radius telegraph when fuse is armed
      if (isArmed) {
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
        sxMin: cx - s * 0.65, sxMax: cx + s * 0.65, syMin: cy - s * 0.85, syMax: cy + s * 0.55, order: orderSeq++,
        draw: () => {
          const ctx = A.ctx;
          const pack = (biome && biome.pack) || (A.worldAtmo ? A.worldAtmo.packForFloor(g.floorNum) : "courtyard");
          const glintPhase = 0.5 + 0.5 * Math.sin(g.time * (isGold ? 3.4 : 4.8) + c.x * 0.03 + c.y * 0.02);
          // Diegetic brass/amber ground glint ring so interactive crates & barrels unmistakably pop from static props
          A.drawGlowOn(ctx, cx, cy + 4 * sc, s * (0.94 + 0.12 * glintPhase), isGold ? "#f59e0b" : (isArmed ? "#ef4444" : "#f97316"), isArmed ? 0.46 : (isGold ? 0.30 : 0.28));
          ctx.save();
          ctx.strokeStyle = isGold
            ? `rgba(253,224,71,${(0.34 + 0.24 * glintPhase).toFixed(3)})`
            : `rgba(251,146,60,${(isArmed ? 0.78 : (0.36 + 0.24 * glintPhase)).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.4, 2.0 * sc);
          if (!isGold) ctx.setLineDash([6 * sc, 4 * sc]);
          ctx.beginPath();
          ctx.ellipse(cx, cy + 12 * sc, s * (isGold ? 0.54 : 0.46), 11 * sc, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
          const drawDiegeticSpark = () => {
            ctx.save();
            if (isGold) {
              const spX = cx + s * 0.28, spY = cy - s * 0.54;
              const sr = (4.5 + 3.2 * glintPhase) * sc;
              ctx.globalAlpha = 0.48 + 0.48 * glintPhase;
              ctx.strokeStyle = "#fef08a";
              ctx.lineWidth = Math.max(1.2, 1.8 * sc);
              ctx.beginPath();
              ctx.moveTo(spX - sr, spY); ctx.lineTo(spX + sr, spY);
              ctx.moveTo(spX, spY - sr); ctx.lineTo(spX, spY + sr);
              ctx.stroke();
              ctx.fillStyle = "#ffffff";
              ctx.beginPath(); ctx.arc(spX, spY, 1.8 * sc, 0, Math.PI * 2); ctx.fill();
            } else {
              const spX = cx, spY = cy - s * 0.64;
              ctx.globalAlpha = isArmed ? 0.95 : (0.55 + 0.35 * glintPhase);
              ctx.fillStyle = isArmed ? "#fecaca" : "#fbbf24";
              ctx.beginPath(); ctx.arc(spX, spY, (isArmed ? 4.2 : 2.6 + glintPhase * 1.4) * sc, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
          };
          const rimColor = isGold ? "rgba(253,224,71,0.68)" : (isArmed ? "rgba(248,113,113,0.92)" : "rgba(251,146,60,0.72)");
          const rimBlur = Math.max(5, (isArmed ? 11 : 8) * sc);
          if (isModRoom && root.B2eModularRoom.getKitImage) {
            const mkKey = isGold ? "prop-salvage-crate" : "prop-fuel-drum";
            const mkKit = (A._b2eModularRoomActive && A._b2eModularRoomActive.kitId) || "f1-courtyard";
            const mkImg = root.B2eModularRoom.getKitImage(mkKit, mkKey);
            if (mkImg) {
              ctx.save();
              ctx.fillStyle = "rgba(8,10,16,0.44)";
              ctx.beginPath(); ctx.ellipse(cx, cy + 12 * sc, s * 0.44, 9 * sc, 0, 0, Math.PI * 2); ctx.fill();
              const fastB = isArmed && Math.sin(g.time * (c.fuseT < 0.6 ? 34 : 16)) > 0.25;
              ctx.shadowColor = rimColor; ctx.shadowBlur = rimBlur; ctx.shadowOffsetY = -1 * sc;
              if (c.hitFlash > 0 || fastB) ctx.filter = "brightness(2.2)";
              const ma = (mkImg.naturalHeight || 1) / Math.max(1, mkImg.naturalWidth || 1);
              const mdw = isGold ? s * 1.15 : s * 0.78;
              const mdh = mdw * ma;
              ctx.drawImage(mkImg, cx - mdw * 0.5, cy - mdh * 0.80, mdw, mdh);
              ctx.shadowBlur = 0; ctx.shadowColor = "transparent";
              if (isArmed) {
                ctx.filter = "none"; ctx.font = `900 ${Math.max(11, Math.round(14 * sc))}px ui-sans-serif, system-ui, sans-serif`;
                ctx.textAlign = "center"; ctx.fillStyle = c.fuseT < 0.6 ? "#fecaca" : "#fde047";
                ctx.fillText(c.fuseT.toFixed(1) + "s", cx, cy - s * 0.92);
              }
              ctx.restore();
              drawDiegeticSpark();
              return;
            }
          }
          if (isGold && A.worldBookProps && A.worldBookProps.drawBookSalvageCrate) {
            ctx.save();
            ctx.shadowColor = rimColor; ctx.shadowBlur = rimBlur; ctx.shadowOffsetY = -1 * sc;
            A.worldBookProps.drawBookSalvageCrate(ctx, cx, cy, s, sc, pack, c.hitFlash, biome && biome.crateTag);
            ctx.restore();
            drawDiegeticSpark();
            return;
          }
          const sp = A.sprites.get(isGold ? "prop-crate" : "prop-oil-drum");
          ctx.save();
          ctx.fillStyle = "rgba(8,10,16,0.40)";
          ctx.beginPath(); ctx.ellipse(cx, cy + 14 * sc, s * 0.44, 8.5 * sc, 0, 0, Math.PI * 2); ctx.fill();
          const fastBlink = isArmed && Math.sin(g.time * (c.fuseT < 0.6 ? 34 : 16)) > 0.25;
          ctx.shadowColor = rimColor; ctx.shadowBlur = rimBlur; ctx.shadowOffsetY = -1 * sc;
          if (c.hitFlash > 0 || fastBlink) ctx.filter = "brightness(2.2)";
          if (sp) {
            const asp = (sp.naturalHeight || 1) / Math.max(1, sp.naturalWidth || 1);
            const dw = isGold ? s * 1.08 : s * 0.72;
            const dh = dw * asp;
            ctx.drawImage(sp, cx - dw * 0.5, cy - dh * 0.78, dw, dh);
          } else {
            ctx.fillStyle = isGold ? "#a16207" : "#991b1b";
            ctx.fillRect(cx - s * 0.4, cy - s * 0.4, s * 0.8, s * 0.8);
          }
          ctx.shadowBlur = 0; ctx.shadowColor = "transparent";
          if (isArmed) {
            ctx.filter = "none";
            ctx.font = `900 ${Math.max(11, Math.round(14 * sc))}px ui-sans-serif, system-ui, sans-serif`;
            ctx.textAlign = "center";
            ctx.fillStyle = c.fuseT < 0.6 ? "#fecaca" : "#fde047";
            ctx.fillText(c.fuseT.toFixed(1) + "s", cx, cy - s * 0.92);
          }
          ctx.restore();
          drawDiegeticSpark();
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
