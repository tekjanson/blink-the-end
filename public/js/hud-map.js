(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachHudMap = function attachHudMap(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  function renderHudMap(rc) {
    const { g, L, W, H, wy0, rm, biome, dirSnap, bossRef, hudSc, sc, vh, CAM_ZOOM, sxScale, syScale, WX, WY, P3, cardAtlas } = rc;
    const hFont = rc.hFont || L.fontHud;
    const px = L.padX != null ? L.padX : Math.round(12 * hudSc);
    const padL = L.padLeft != null ? L.padLeft : px;
    const padR = L.padRight != null ? L.padRight : px;
    const innerW = W - padL - padR;
    const py = L.padY != null ? L.padY : Math.round(10 * hudSc);
    const pb = L.padB != null ? L.padB : py; // bottom safe-area (home indicator), never the top inset
    // High-Contrast Auto-Fit Multi-Layer Minimap (bounding-box scaled + tap-to-expand Tactical Map)
    function drawRoundTile(c, x, y, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      c.beginPath(); c.moveTo(x + rr, y);
      c.lineTo(x + w - rr, y); c.quadraticCurveTo(x + w, y, x + w, y + rr);
      c.lineTo(x + w, y + h - rr); c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      c.lineTo(x + rr, y + h); c.quadraticCurveTo(x, y + h, x, y + h - rr);
      c.lineTo(x, y + rr); c.quadraticCurveTo(x, y, x + rr, y); c.closePath();
    }
    function drawFloorMapGrid(c, st, rectX, rectY, rectW, rectH, hdrH, isExpanded) {
      const grid3d = st.rooms3d && st.rooms3d.length === GRID_LAYERS ? st.rooms3d : [st.rooms];
      const fog = (root.B2eWorldGrammar && root.B2eWorldGrammar.computeFogOfWar)
        ? root.B2eWorldGrammar.computeFogOfWar(grid3d, st.roomZ, GRID_SZ, A.content.DX, A.content.DY)
        : null;
      const cellVis = (rx, ry) => {
        if (fog && fog.vis[ry]) return fog.vis[ry][rx] || 0;
        const r0 = st.rooms[ry] && st.rooms[ry][rx];
        return (r0 && r0.exists) ? (r0.visited ? 2 : 0) : 0;
      };
      let startX = 0, startY = 0, spanX = 3, spanY = 3;
      if (isExpanded) {
        let minX = GRID_SZ, maxX = -1, minY = GRID_SZ, maxY = -1;
        for (let ry = 0; ry < GRID_SZ; ry += 1) {
          for (let rx = 0; rx < GRID_SZ; rx += 1) {
            if (cellVis(rx, ry) >= 1) {
              if (rx < minX) minX = rx; if (rx > maxX) maxX = rx;
              if (ry < minY) minY = ry; if (ry > maxY) maxY = ry;
            }
          }
        }
        if (maxX < minX || maxY < minY) { minX = st.roomX; maxX = st.roomX; minY = st.roomY; maxY = st.roomY; }
        spanX = Math.max(3, maxX - minX + 1); spanY = Math.max(3, maxY - minY + 1);
        startX = Math.max(0, Math.min(GRID_SZ - spanX, minX - Math.floor((spanX - (maxX - minX + 1)) * 0.5)));
        startY = Math.max(0, Math.min(GRID_SZ - spanY, minY - Math.floor((spanY - (maxY - minY + 1)) * 0.5)));
      } else { startX = st.roomX - 1; startY = st.roomY - 1; spanX = 3; spanY = 3; }
      const legendH = isExpanded ? 42 : 0;
      const towerPanelW = isExpanded && rectW >= 360 ? 112 : 0;
      const gridRectW = rectW - towerPanelW;
      c.save();
      if (!isExpanded) c.globalAlpha = 0.84;
      drawRoundTile(c, rectX, rectY, rectW, rectH, isExpanded ? 10 : 6);
      c.fillStyle = isExpanded ? "rgba(11,15,24,0.95)" : "rgba(13,18,30,0.68)";
      c.fill();
      c.strokeStyle = isExpanded ? "rgba(212,169,90,0.92)" : "rgba(208,168,92,0.66)";
      c.lineWidth = isExpanded ? 2.2 : 1.2;
      c.stroke();
      // Hard clip inside rounded frame so local minimap cells can NEVER overrun borders
      drawRoundTile(c, rectX + 1, rectY + 1, rectW - 2, rectH - 2, isExpanded ? 9 : 5);
      c.clip();
      // Header bar
      const activeL = st.floorActiveLayers || 1;
      c.fillStyle = isExpanded ? "rgba(15,23,42,0.94)" : "rgba(15,23,42,0.66)";
      c.fillRect(rectX + 1, rectY + 1, rectW - 2, hdrH - 1);
      c.textAlign = "left";
      c.font = `800 ${Math.max(isExpanded ? 12 : 8, Math.round(hdrH * (isExpanded ? 0.54 : 0.62)))}px ui-sans-serif, system-ui, sans-serif`;
      c.fillStyle = st.roomZ >= 2 ? "#fde047" : (st.roomZ === 1 ? "#67e8f9" : "#a7f3d0");
      const hdrLabel = isExpanded
        ? (`FLOOR ${st.floorNum}  •  ${activeL > 1 ? (LAYER_NAMES[st.roomZ] || ("L" + (st.roomZ + 1))) : ((fog ? fog.visitedCount + "/" + fog.totalCount : st.roomCount) + " EXPLORED")}`)
        : (rectW < 96 ? (`F${st.floorNum}`) : (`F${st.floorNum} · ${fog ? fog.visitedCount + "/" + fog.totalCount : (st.roomCount + "R")}`));
      c.fillText(hdrLabel, rectX + (isExpanded ? 12 : 5), rectY + hdrH * 0.56);
      c.textAlign = "right";
      c.font = `800 ${Math.max(isExpanded ? 9 : 8, Math.round(hdrH * 0.56))}px ui-sans-serif, system-ui, sans-serif`;
      c.fillStyle = isExpanded ? "#fca5a5" : "#bae6fd";
      c.fillText(isExpanded ? "[×] TAP TO CLOSE" : "[+]", rectX + rectW - (isExpanded ? 12 : 5), rectY + hdrH * 0.56);
      if (activeL > 1) {
        const dotBaseX = rectX + gridRectW - (isExpanded ? 92 : 24);
        for (let lz = 0; lz < activeL; lz += 1) {
          const dotX = dotBaseX - (activeL - 1 - lz) * (isExpanded ? 12 : 7);
          const dotY = rectY + hdrH * 0.52;
          c.fillStyle = lz === st.roomZ ? "#facc15" : "#475569";
          c.beginPath(); c.arc(dotX, dotY, lz === st.roomZ ? (isExpanded ? 4 : 2.6) : (isExpanded ? 2.5 : 1.7), 0, Math.PI * 2); c.fill();
        }
      }

      const pad = isExpanded ? 14 : (rectW < 96 ? 4 : 6);
      const gap = isExpanded ? 7 : (rectW < 96 ? 3 : 4);
      const availW = Math.max(24, gridRectW - pad * 2);
      const availH = Math.max(24, rectH - hdrH - legendH - pad * 2);
      const cell = Math.max(
        isExpanded ? 20 : 12,
        Math.min(
          isExpanded ? 48 : 26,
          Math.floor(Math.min((availW - gap * (spanX - 1)) / spanX, (availH - gap * (spanY - 1)) / spanY))
        )
      );
      const gridW = spanX * cell + (spanX - 1) * gap;
      const gridH = spanY * cell + (spanY - 1) * gap;
      const mox = rectX + (gridRectW - gridW) * 0.5;
      const moy = rectY + hdrH + (rectH - hdrH - legendH - gridH) * 0.5;

      // Subtle adjacent-layer footprints when multi-layer
      if (activeL > 1) {
        for (let gz = 0; gz < grid3d.length; gz += 1) {
          if (gz === st.roomZ) continue;
          const off = gz > st.roomZ ? 3 : -3;
          c.fillStyle = gz > st.roomZ ? "rgba(56,189,248,0.22)" : "rgba(148,163,184,0.16)";
          for (let ry = Math.max(0, startY); ry < Math.min(GRID_SZ, startY + spanY); ry += 1) {
            for (let rx = Math.max(0, startX); rx < Math.min(GRID_SZ, startX + spanX); rx += 1) {
              if (grid3d[gz][ry] && grid3d[gz][ry][rx] && grid3d[gz][ry][rx].exists && grid3d[gz][ry][rx].visited) {
                c.fillRect(mox + (rx - startX) * (cell + gap) + off, moy + (ry - startY) * (cell + gap) - off, cell, cell);
              }
            }
          }
        }
      }

      // Pass 1: Thick bright corridor connectors between existing rooms
      const connW = Math.max(3, Math.round(cell * 0.28));
      for (let ry = Math.max(0, startY); ry < Math.min(GRID_SZ, startY + spanY); ry += 1) {
        for (let rx = Math.max(0, startX); rx < Math.min(GRID_SZ, startX + spanX); rx += 1) {
          const mr = st.rooms[ry] && st.rooms[ry][rx], vA = cellVis(rx, ry);
          if (!mr || !mr.exists || vA === 0) continue;
          const cx = mox + (rx - startX) * (cell + gap), cy = moy + (ry - startY) * (cell + gap);
          if ((mr.doors & 2) && rx + 1 < Math.min(GRID_SZ, startX + spanX)) {
            const vB = cellVis(rx + 1, ry);
            if (vA === 2 || vB === 2) { c.fillStyle = (vA === 2 && vB === 2) ? "#cbd5e1" : "rgba(148,163,184,0.48)"; c.fillRect(cx + cell - 1, cy + (cell - connW) * 0.5, gap + 2, connW); }
          }
          if ((mr.doors & 4) && ry + 1 < Math.min(GRID_SZ, startY + spanY)) {
            const vB = cellVis(rx, ry + 1);
            if (vA === 2 || vB === 2) { c.fillStyle = (vA === 2 && vB === 2) ? "#cbd5e1" : "rgba(148,163,184,0.48)"; c.fillRect(cx + (cell - connW) * 0.5, cy + cell - 1, connW, gap + 2); }
          }
        }
      }

      // Pass 2: Rounded high-contrast room tiles & crisp icons
      const iconFont = `900 ${Math.max(10, Math.round(cell * 0.60))}px ui-sans-serif, system-ui, sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      const curPulse = 0.5 + 0.5 * Math.sin(st.time * 10);
      for (let ry = Math.max(0, startY); ry < Math.min(GRID_SZ, startY + spanY); ry += 1) {
        for (let rx = Math.max(0, startX); rx < Math.min(GRID_SZ, startX + spanX); rx += 1) {
          const mr = st.rooms[ry] && st.rooms[ry][rx], rv = cellVis(rx, ry);
          if (!mr || !mr.exists || rv === 0) continue;
          const cx = mox + (rx - startX) * (cell + gap), cy = moy + (ry - startY) * (cell + gap);
          const isCur = rx === st.roomX && ry === st.roomY;
          if (rv === 1 && !isCur) {
            drawRoundTile(c, cx, cy, cell, cell, Math.max(3, Math.round(cell * 0.22)));
            c.fillStyle = "rgba(30,41,59,0.68)"; c.fill();
            c.strokeStyle = "rgba(100,116,139,0.58)"; c.lineWidth = 1.2; c.stroke();
            c.font = iconFont; c.fillStyle = "rgba(148,163,184,0.72)";
            c.fillText("?", cx + cell * 0.5, cy + cell * 0.53);
            continue;
          }
          const isPortal = mr.type === ROOM_BOSS && mr.cleared && st.floorNum < MAX_FLOORS;
          const isBossSealed = mr.type === ROOM_BOSS && !mr.cleared && (st.floorSealsBroken || 0) < (st.floorSealsRequired || 0);
          const isUnbrokenSeal = mr.hasSeal && !mr.sealBroken;
          const isActiveElite = mr.isEliteRoom && !mr.cleared;

          let fillCol = mr.visited ? "#64748b" : "#334155";
          let strokeCol = mr.visited ? "#e2e8f0" : "#94a3b8";
          let strokeW = 1.5;
          let tag = "";
          let tagCol = "#080c16";

          if (isPortal) { fillCol = isExpanded ? (curPulse > 0.5 ? "#c084fc" : "#facc15") : "#c084fc"; strokeCol = "#ffffff"; tag = "P"; }
          else if (mr.type === ROOM_BOSS) { fillCol = isBossSealed ? "#d97706" : "#ef4444"; strokeCol = isBossSealed ? "#fde68a" : "#fecaca"; tag = "B"; tagCol = "#ffffff"; }
          else if (isUnbrokenSeal) { fillCol = isExpanded ? (curPulse > 0.5 ? "#22d3ee" : "#06b6d4") : "#06b6d4"; strokeCol = "#e0f2fe"; tag = "♦"; }
          else if (isActiveElite) { fillCol = "#eab308"; strokeCol = "#fef08a"; tag = "★"; }
          else if (mr.type === ROOM_HEAL) { fillCol = mr.rewardTaken ? "#065f46" : "#10b981"; strokeCol = mr.rewardTaken ? "#34d399" : "#d1fae5"; tag = "+"; tagCol = "#ffffff"; }
          else if (mr.type === ROOM_TREASURE) { fillCol = "#f59e0b"; strokeCol = "#fef3c7"; tag = "R"; }
          else if (mr.type === ROOM_SHOP) { fillCol = "#38bdf8"; strokeCol = "#e0f2fe"; tag = "$"; }
          else if (mr.type === ROOM_FORGE) { fillCol = "#f97316"; strokeCol = "#ffedd5"; tag = "F"; }
          else if (mr.type === ROOM_SHRINE) { fillCol = "#c084fc"; strokeCol = "#f3e8ff"; tag = "?"; }
          else if (mr.type === ROOM_START) { tag = "S"; tagCol = "#e2e8f0"; }

          if (isCur) {
            if (isExpanded) {
              fillCol = curPulse > 0.5 ? "#0284c7" : "#0369a1";
              strokeCol = "#ffffff";
              strokeW = 3.2;
            } else {
              // Crisp sky-cyan + white rim so current safe room is never mistaken for Boss/danger red
              fillCol = "#0369a1";
              strokeCol = "#f8fafc";
              strokeW = 2.4;
            }
            tagCol = "#e0f2fe";
          }

          if (isUnbrokenSeal || (isCur && isExpanded)) {
            c.save();
            c.strokeStyle = isCur ? `rgba(125,211,252,${(0.55 + curPulse * 0.4).toFixed(2)})` : "rgba(34,211,238,0.65)";
            c.lineWidth = isCur ? 3.5 : 2;
            const ringPad = isCur ? (2 + curPulse * 4) : 2;
            drawRoundTile(c, cx - ringPad, cy - ringPad, cell + ringPad * 2, cell + ringPad * 2, 7);
            c.stroke();
            c.restore();
          }

          drawRoundTile(c, cx, cy, cell, cell, Math.max(3, Math.round(cell * 0.22)));
          c.fillStyle = fillCol;
          c.fill();
          c.strokeStyle = strokeCol;
          c.lineWidth = strokeW;
          c.stroke();

          if (tag && !isCur) {
            c.font = iconFont;
            c.fillStyle = tagCol;
            c.fillText(tag, cx + cell * 0.5, cy + cell * 0.53);
          } else if (isCur) {
            const mx = cx + cell * 0.5, my = cy + cell * (isExpanded ? 0.44 : 0.5);
            const mr = Math.max(5.5, cell * (isExpanded ? 0.34 : 0.36));
            c.fillStyle = isExpanded ? "#38bdf8" : "#7dd3fc";
            c.strokeStyle = "#ffffff";
            c.lineWidth = isExpanded ? 2.4 : 1.8;
            c.beginPath();
            c.moveTo(mx, my - mr); c.lineTo(mx + mr * 0.85, my);
            c.lineTo(mx, my + mr); c.lineTo(mx - mr * 0.85, my);
            c.closePath(); c.fill(); c.stroke();
            c.fillStyle = "#ffffff";
            c.beginPath(); c.arc(mx, my, Math.max(1.8, mr * 0.28), 0, Math.PI * 2); c.fill();
            if (isExpanded && cell >= 24) {
              c.font = `900 ${Math.max(8, Math.round(cell * 0.26))}px ui-sans-serif, system-ui, sans-serif`;
              c.fillStyle = "#ffffff";
              c.fillText("YOU", mx, cy + cell - Math.max(5, cell * 0.16));
            }
          }

          if (mr.doors & DOOR_UP) {
            c.fillStyle = "#67e8f9";
            c.beginPath(); c.moveTo(cx + cell - 1, cy + 1); c.lineTo(cx + cell - 7, cy + 1); c.lineTo(cx + cell - 4, cy - 4); c.closePath(); c.fill();
          }
          if (mr.doors & DOOR_DOWN) {
            c.fillStyle = "#fdba74";
            c.beginPath(); c.moveTo(cx + 1, cy + cell - 1); c.lineTo(cx + 7, cy + cell - 1); c.lineTo(cx + 4, cy + cell + 4); c.closePath(); c.fill();
          }
        }
      }

      // Subtle directional edge chevrons on local 3x3 minimap pointing toward off-screen Seal / Boss rooms
      if (!isExpanded) {
        let dirTargets = [];
        for (let ry = 0; ry < GRID_SZ; ry += 1) {
          for (let rx = 0; rx < GRID_SZ; rx += 1) {
            const mr = st.rooms[ry] && st.rooms[ry][rx];
            if (!mr || !mr.exists) continue;
            if (rx >= startX && rx < startX + 3 && ry >= startY && ry < startY + 3) continue;
            if (cellVis(rx, ry) < 2) continue;
            if (mr.hasSeal && !mr.sealBroken) dirTargets.push({ rx, ry, col: "#22d3ee", glyph: "♦" });
            else if (mr.type === ROOM_BOSS && !mr.cleared) dirTargets.push({ rx, ry, col: "#ef4444", glyph: "B" });
          }
        }
        c.font = "900 10px ui-sans-serif, system-ui, sans-serif";
        c.textAlign = "center";
        c.textBaseline = "middle";
        for (let ti = 0; ti < Math.min(3, dirTargets.length); ti += 1) {
          const dt = dirTargets[ti];
          const ang = Math.atan2(dt.ry - st.roomY, dt.rx - st.roomX);
          const ecx = rectX + rectW * 0.5;
          const ecy = rectY + hdrH + (rectH - hdrH) * 0.5;
          const ex = Math.max(rectX + 9, Math.min(rectX + rectW - 9, ecx + Math.cos(ang) * (rectW * 0.44)));
          const ey = Math.max(rectY + hdrH + 9, Math.min(rectY + rectH - 9, ecy + Math.sin(ang) * ((rectH - hdrH) * 0.43)));
          c.fillStyle = "rgba(8,12,22,0.85)";
          c.beginPath(); c.arc(ex, ey, 7, 0, Math.PI * 2); c.fill();
          c.fillStyle = dt.col;
          c.fillText(dt.glyph, ex, ey + 0.5);
        }
      }

      if (isExpanded) {
        // 10-Tier Back Bay Steward Tower cross-section on the right side
        if (towerPanelW > 0) {
          const tx = rectX + gridRectW;
          const ty = rectY + hdrH + 6;
          const th = rectH - hdrH - legendH - 12;
          c.fillStyle = "rgba(18,22,32,0.92)";
          c.fillRect(tx, ty, towerPanelW - 8, th);
          c.strokeStyle = "rgba(212,175,115,0.45)";
          c.lineWidth = 1;
          c.strokeRect(tx, ty, towerPanelW - 8, th);
          c.textAlign = "center";
          c.font = "800 8px ui-sans-serif, system-ui, sans-serif";
          c.fillStyle = "#e2c799";
          c.fillText("STEWARD TOWER", tx + (towerPanelW - 8) * 0.5, ty + 10);
          const rowH = Math.max(12, Math.floor((th - 24) / MAX_FLOORS));
          const tierLabels = ["COURTYARD", "OVERPASS", "FOUNDRY", "COOLANT", "OBSERV.", "ARC-FAULT", "ARCHIVES", "REACTOR", "GATEWAY", "GLASS DOME"];
          for (let fl = 1; fl <= MAX_FLOORS; fl += 1) {
            const fy = ty + th - 6 - fl * rowH;
            const isHere = fl === st.floorNum;
            const done = fl < st.floorNum;
            c.fillStyle = isHere ? "rgba(250,204,21,0.28)" : (done ? "rgba(52,211,153,0.16)" : "rgba(51,65,85,0.35)");
            c.fillRect(tx + 4, fy + 1, towerPanelW - 16, rowH - 2);
            c.strokeStyle = isHere ? "#facc15" : (done ? "#34d399" : "rgba(148,163,184,0.25)");
            c.strokeRect(tx + 4, fy + 1, towerPanelW - 16, rowH - 2);
            c.textAlign = "left";
            c.fillStyle = isHere ? "#fef08a" : (done ? "#a7f3d0" : "#94a3b8");
            c.font = (isHere ? "800 " : "600 ") + "7.5px ui-sans-serif, system-ui, sans-serif";
            c.fillText("F" + fl + " " + tierLabels[fl - 1], tx + 8, fy + rowH * 0.54);
          }
        }
        const ly = rectY + rectH - legendH + 6;
        c.fillStyle = "rgba(15,23,42,0.92)";
        c.fillRect(rectX + 4, ly - 4, rectW - 8, legendH - 6);
        const items = [["#38bdf8", "◆ YOU"], ["#22d3ee", "♦ SEAL"], ["#eab308", "★ ELITE"], ["#10b981", "+ HEAL"], ["#f59e0b", "R RELIC"], ["#38bdf8", "$ SHOP"], ["#ef4444", "B BOSS"], ["#67e8f9", "▲/▼ STAIR"]];
        c.font = "800 10px ui-sans-serif, system-ui, sans-serif";
        c.textAlign = "left";
        const cols = 4;
        const cw = (rectW - 24) / cols;
        for (let i = 0; i < items.length; i += 1) {
          const ix = rectX + 12 + (i % cols) * cw;
          const iy = ly + Math.floor(i / cols) * 16 + 7;
          c.fillStyle = items[i][0];
          c.fillText(items[i][1], ix, iy);
        }
      }
      c.restore();
    }

    if (g.phase === "playing" && A.mapExpanded) {
      A.ctx.save(); A.ctx.fillStyle = "rgba(2,6,14,0.92)"; A.ctx.fillRect(0, 0, W, H); A.ctx.restore();
      const ew = Math.max(280, innerW - 12), eh = Math.max(220, H - py - pb - 12);
      const ex = Math.round(padL + (innerW - ew) * 0.5), ey = Math.round(py + (H - py - pb - eh) * 0.5);
      A.lastExpandedMapRect.x = ex; A.lastExpandedMapRect.y = ey; A.lastExpandedMapRect.w = ew; A.lastExpandedMapRect.h = eh;
      drawFloorMapGrid(A.ctx, g, ex, ey, ew, eh, 34, true);
      return;
    }

    // Sync boss intro cinematic letterbox / banter state BEFORE minimap & Boss HP bar layout
    const lbFrac = (dirSnap && typeof dirSnap.letterbox === "number") ? dirSnap.letterbox : 0;
    const isKillCam = Boolean(dirSnap && (dirSnap.mode === "killCam" || lbFrac <= 0.36));
    const inBossScene = Boolean(bossRef || (rm && rm.type === ROOM_BOSS) || g.bossIntroPending || g.bossBanter);
    const bossLbActive = Boolean(g.phase === "playing" && inBossScene && ((dirSnap && (dirSnap.active || lbFrac > 0.02)) || g.bossIntroPending || g.bossBanter));
    const topLetterboxH = (g.phase === "playing" && inBossScene && lbFrac > 0.02 && !isKillCam) ? Math.round(H * 0.11 * lbFrac) : 0;
    if (typeof document !== "undefined" && document.body && A._lastBossLbActive !== bossLbActive) {
      A._lastBossLbActive = bossLbActive;
      document.body.classList.toggle("bb-boss-letterbox-active", bossLbActive);
    }

    if (g.phase === "playing" && !bossLbActive) {
      if (A.ctx && A.ctx.setTransform) A.ctx.setTransform(A.dpr || 1, 0, 0, A.dpr || 1, (A._abViewportOffsetX || 0) * (A.dpr || 1), 0);
      const touchActive = A.isTouchUiActive && A.isTouchUiActive() && !g.demoMode;
      const portraitNarrow = W <= 440 && H > W, shortLandscape = H <= 460 || (W <= 920 && W > H);
      const mmW = portraitNarrow ? Math.round(Math.max(76, Math.min(86, W * 0.22))) : (shortLandscape ? Math.round(Math.max(76, Math.min(88, W * 0.11))) : Math.round(Math.max(102, Math.min(114, W * 0.090))));
      const mmHdr = shortLandscape || portraitNarrow ? 13 : 15;
      let mmH = Math.round(Math.max(64, Math.min(shortLandscape ? 70 : (portraitNarrow ? 70 : 88), mmW * 0.70 + mmHdr)));
      let mmX = W - Math.max(6, padR) - mmW;
      const mmY = Math.max(6, py);
      // Row 119: Live Blink button & touch pad collision avoidance at every viewport size
      if (touchActive && typeof document !== "undefined") {
        const cvRect = (A.canvas && A.canvas.getBoundingClientRect) ? A.canvas.getBoundingClientRect() : { left: 0, top: 0 };
        const padEl = document.getElementById("mobileTouchPad"), blinkEl = document.getElementById("btnTouchBlink");
        const padVis = Boolean(padEl && !padEl.classList.contains("hidden")), blinkVis = Boolean(blinkEl && !blinkEl.classList.contains("hidden") && padVis);
        let padTopEdge = Infinity, padLeftEdge = Infinity;
        if (padVis) { const pr = padEl.getBoundingClientRect(); if (pr.width > 0 && pr.height > 0) { padTopEdge = Math.min(padTopEdge, pr.top - cvRect.top); padLeftEdge = Math.min(padLeftEdge, pr.left - cvRect.left); } }
        if (blinkVis) {
          const br = blinkEl.getBoundingClientRect();
          if (br.width > 0 && br.height > 0) {
            const bx = br.left - cvRect.left, by = br.top - cvRect.top;
            padTopEdge = Math.min(padTopEdge, by); padLeftEdge = Math.min(padLeftEdge, bx);
            if (A.recordHudRect) A.recordHudRect("touchBlink", bx, by, br.width, br.height);
          }
        }
        if (Number.isFinite(padTopEdge)) {
          const availH = Math.floor(padTopEdge - 10 - mmY);
          const overlapsX = mmX < padLeftEdge + 10 ? (mmX + mmW > padLeftEdge - 10) : true;
          if (overlapsX && mmY + mmH > padTopEdge - 10) {
            if (availH >= 58) mmH = Math.min(mmH, availH);
            else if (Number.isFinite(padLeftEdge)) { mmH = Math.min(mmH, 74); mmX = Math.max(padL, Math.floor(padLeftEdge - mmW - 10)); }
          }
        }
      }
      const mmBottom = Math.round(mmY + mmH);
      if (A.lastMmCssW !== mmW || A.lastMmCssBottom !== mmBottom) { A.lastMmCssW = mmW; A.lastMmCssBottom = mmBottom; try { const rs = document.documentElement.style; rs.setProperty("--bb-mm-w", mmW + "px"); rs.setProperty("--bb-mm-bottom", mmBottom + "px"); } catch (e) {} }
      A.lastMinimapRect.x = mmX; A.lastMinimapRect.y = mmY; A.lastMinimapRect.w = mmW; A.lastMinimapRect.h = mmH;
      if (A.recordHudRect) A.recordHudRect("minimap", mmX, mmY, mmW, mmH);
      drawFloorMapGrid(A.ctx, g, mmX, mmY, mmW, mmH, mmHdr, false);
    } else if (g.phase === "playing" && bossLbActive) { A.lastMinimapRect.x = 0; A.lastMinimapRect.y = 0; A.lastMinimapRect.w = 0; A.lastMinimapRect.h = 0; }

    const coachEl = typeof document !== "undefined" ? document.getElementById("coachBanner") : null;
    const coachVisible = Boolean(coachEl && !coachEl.classList.contains("hidden"));
    const coachBottom = coachVisible ? Math.max(0, Math.round(coachEl.getBoundingClientRect().bottom || 0)) : 0;
    let topStackY = Math.max(py + L.hudH + 8, coachBottom > 0 ? (coachBottom + 6) : 0);
    if (topLetterboxH > 0) topStackY = Math.max(topStackY, topLetterboxH + 10);

    if (bossRef && g.phase === "playing") {
      const bw = Math.min(innerW - 88, Math.max(200, W * 0.46)), bx = Math.round(W * 0.5 - bw * 0.5);
      const padX = Math.max(8, Math.round(10 * sc)), padY = Math.max(5, Math.round(6 * sc));
      const lblH = Math.max(15, Math.round(18 * sc)), bh = Math.max(11, Math.round(15 * sc));
      const plateH = padY * 2 + lblH + 4 + bh, by = topStackY;
      const hpFrac = Math.max(0, Math.min(1, bossRef.hp / Math.max(1, bossRef.maxHp)));
      const bt = bossRef.kind === 10
        ? (g.strategistProto === PROTO_SNARES ? "STEWARD AI [ANTI-BLINK]" : (g.strategistProto === PROTO_AEGIS ? "STEWARD AI [AEGIS]" : "STEWARD AI [SEISMIC]"))
        : (BOSS_NAMES[g.floorNum - 1] || "FLOOR WARDEN");
      A.ctx.save();
      // Boston Brass & Deep Slate bevel plate
      drawRoundTile(A.ctx, bx, by, bw, plateH, 8);
      A.ctx.fillStyle = "rgba(11, 15, 24, 0.92)"; A.ctx.fill();
      A.ctx.strokeStyle = "#d4a95a"; A.ctx.lineWidth = 2; A.ctx.stroke();
      drawRoundTile(A.ctx, bx + 2, by + 2, bw - 4, plateH - 4, 6);
      A.ctx.strokeStyle = "rgba(254, 243, 199, 0.16)"; A.ctx.lineWidth = 1; A.ctx.stroke();
      // Warm-ivory Boss Title with dark shadow for dark or bright arenas
      const titleY = by + padY + lblH * 0.52, titleFs = Math.max(11, Math.min(16, Math.round(13.5 * sc)));
      A.ctx.font = `800 ${titleFs}px Georgia, "Palatino Linotype", "Book Antiqua", serif`;
      A.ctx.textAlign = "center"; A.ctx.textBaseline = "middle"; A.ctx.lineWidth = 3; A.ctx.lineJoin = "round";
      A.ctx.strokeStyle = "rgba(4, 6, 12, 0.96)"; A.ctx.strokeText(bt, bx + bw * 0.5, titleY, bw - padX * 2);
      A.ctx.fillStyle = "#fef3c7"; A.ctx.fillText(bt, bx + bw * 0.5, titleY, bw - padX * 2);
      // Crimson-to-Scarlet HP fill inside brass-trimmed track
      const barX = bx + padX, barY = by + padY + lblH + 4, barW = bw - padX * 2, fillW = Math.max(0, Math.round(barW * hpFrac));
      drawRoundTile(A.ctx, barX, barY, barW, bh, 4);
      A.ctx.fillStyle = "rgba(20, 14, 18, 0.96)"; A.ctx.fill();
      if (fillW > 1) {
        const hpGrad = A.ctx.createLinearGradient(barX, barY, barX + barW, barY);
        hpGrad.addColorStop(0, "#991b1b");
        hpGrad.addColorStop(0.55, bossRef.kind === 10 && bossRef.bossPhase === 3 ? "#d97706" : "#dc2626");
        hpGrad.addColorStop(1, bossRef.kind === 10 && bossRef.bossPhase === 3 ? "#fde047" : "#f87171");
        drawRoundTile(A.ctx, barX + 1, barY + 1, Math.max(2, fillW - 2), bh - 2, 3);
        A.ctx.fillStyle = hpGrad; A.ctx.fill();
        A.ctx.fillStyle = "rgba(254, 243, 199, 0.20)";
        A.ctx.fillRect(barX + 2, barY + 1.5, Math.max(0, fillW - 4), Math.max(2, (bh - 3) * 0.36));
      }
      drawRoundTile(A.ctx, barX, barY, barW, bh, 4);
      A.ctx.strokeStyle = "rgba(212, 169, 90, 0.72)"; A.ctx.lineWidth = 1.2; A.ctx.stroke();
      A.ctx.restore();
      if (A.recordHudRect) A.recordHudRect("bossHpCluster", bx, by, bw, plateH);
      topStackY = by + plateH + 10;
    }
    if (A._lastBanterBottom && g.bossBanter && g.phase === "playing") topStackY = Math.max(topStackY, A._lastBanterBottom + 8);
    const cleanUnlockCopy = (s) => String(s || "").replace(/GLIDER HARNESSES/gi, "GLIDE HARNESS");
    if (g.recentUnlock && g.phase === "playing") {
      const uw = Math.min(W - px * 2 - 16, Math.max(260, 560 * sc)), uh = Math.max(46, Math.round(62 * sc));
      const ux = (W - uw) * 0.5, uy = topStackY;
      A.ctx.fillStyle = "rgba(15,21,34,0.94)"; A.ctx.fillRect(ux, uy, uw, uh);
      A.ctx.strokeStyle = "#d4a65a"; A.ctx.lineWidth = 2; A.ctx.strokeRect(ux, uy, uw, uh);
      A.ctx.textAlign = "center"; A.ctx.fillStyle = "#f0c46c";
      A.ctx.font = `800 ${Math.max(11, Math.round(15 * sc))}px "Palatino Linotype", "Book Antiqua", Georgia, serif`;
      A.ctx.fillText(`★ UNLOCKED: ${cleanUnlockCopy(g.recentUnlock.name).toUpperCase()}!`, W * 0.5, uy + uh * 0.36, uw - 18);
      A.ctx.fillStyle = "#f6eedb"; A.ctx.font = `600 ${Math.max(9, Math.round(11 * sc))}px ui-sans-serif, system-ui, sans-serif`;
      A.ctx.fillText(cleanUnlockCopy(g.recentUnlock.unlockSummary), W * 0.5, uy + uh * 0.72, uw - 18);
      if (A.recordHudRect) A.recordHudRect("recentUnlock", ux, uy, uw, uh);
      topStackY = uy + uh + 10;
    }
    if (g.bannerT > 0 && g.phase === "playing" && !(g.bossBanter && bossRef) && !g.recentUnlock && !g.unlockBanner) {
      const bFontPx = Math.min(L.fMd, Math.max(12, Math.round(W * 0.020)));
      const dispBanner = cleanUnlockCopy(A.formatInteractText(g.bannerText)), bY = topStackY + (L.isPortraitPhone ? 46 : 4) + Math.round(bFontPx * 0.85);
      A.ctx.font = `700 ${bFontPx}px ui-sans-serif, system-ui, sans-serif`;
      const rightLimit = A.lastMinimapRect ? A.lastMinimapRect.x - 10 : W - padR;
      const maxBanW = Math.max(90, Math.min(W - padL - padR, rightLimit - padL));
      const bm = Math.min(maxBanW, A.ctx.measureText(dispBanner).width + 24), bH = Math.round(bFontPx * 1.65);
      const center = Math.max(padL + bm * 0.5, Math.min(W * 0.5, rightLimit - bm * 0.5));
      A.ctx.fillStyle = "rgba(15,21,34,0.90)"; A.ctx.fillRect(center - bm * 0.5, bY - bH * 0.52, bm, bH);
      A.ctx.strokeStyle = "rgba(212,166,90,0.62)"; A.ctx.lineWidth = 1.4; A.ctx.strokeRect(center - bm * 0.5, bY - bH * 0.52, bm, bH);
      A.ctx.textAlign = "center"; A.ctx.fillStyle = "#f0c46c"; A.ctx.fillText(dispBanner, center, bY, maxBanW - 16);
      if (A.recordHudRect) A.recordHudRect("centerBanner", center - bm * 0.5, bY - bH * 0.52, bm, bH);
      if (dispBanner !== A.lastBanner) { A.lastBanner = dispBanner; A.srBanner.textContent = dispBanner; }
      topStackY = bY + Math.round(bH * 0.7);
    }

    // Trap Sprung Flash Banner
    if (g.trapFlashT > 0 && g.phase === "playing") {
      const tw = Math.min(innerW - 16, Math.max(220, 460 * sc)), th = Math.max(24, Math.round(38 * sc));
      const tx = padL + (innerW - tw) * 0.5, ty = py + L.hudH + Math.max(66, Math.round(122 * sc));
      A.ctx.fillStyle = "rgba(44,12,58,0.92)"; A.ctx.fillRect(tx, ty, tw, th);
      A.ctx.strokeStyle = "#e879f9"; A.ctx.lineWidth = 2; A.ctx.strokeRect(tx, ty, tw, th);
      A.ctx.textAlign = "center"; A.ctx.fillStyle = "#f5d0fe"; A.ctx.font = hFont;
      A.ctx.fillText(g.trapFlashText, padL + innerW * 0.5, ty + th * 0.52);
    }

    // Compact Bottom-Left Active Hand HUD (only when roomHand has cards; strictly bounded inside W!)
    if (g.phase === "playing" && g.roomHand.length > 0 && !rm.cleared) {
      const gap = Math.max(4, Math.round(6 * sc));
      const maxTotalCards = Math.max(1, g.roomHand.length + g.enemyHand.length);
      const cw = Math.max(76, Math.min(136 * sc, Math.floor((innerW - 24 - gap * (maxTotalCards + 1)) / Math.max(3, maxTotalCards))));
      const ch = Math.max(42, Math.round(cw * 0.56));
      const artSz = Math.max(28, ch - 12);
      const hx = padL + 4, hy = H - pb - ch - 4;
      g.roomHand.forEach((cid, i) => {
        const cd = CARDS[cid]; if (!cd) return;
        const cx = hx + i * (cw + gap);
        const isTrap = cd.type === CARD_TRAP;
        A.ctx.fillStyle = "rgba(8,13,28,0.9)"; A.ctx.fillRect(cx, hy, cw, ch);
        A.ctx.strokeStyle = isTrap && g.trapArmed ? "#e879f9" : CARD_TYPE_COLORS[cd.type];
        A.ctx.lineWidth = isTrap && g.trapArmed ? 2.5 : 1.5;
        A.ctx.strokeRect(cx, hy, cw, ch);
        if (cardAtlas) A.ctx.drawImage(cardAtlas, cd.iconCol * 128, cd.iconRow * 128, 128, 128, cx + 4, hy + (ch - artSz) * 0.5, artSz, artSz);
        A.ctx.save(); A.ctx.beginPath(); A.ctx.rect(cx + artSz + 6, hy + 2, Math.max(10, cw - artSz - 10), ch - 4); A.ctx.clip();
        A.ctx.textAlign = "left"; A.ctx.fillStyle = "#f8fafc"; A.ctx.font = `700 ${Math.max(8, Math.round(ch * 0.19))}px ui-sans-serif, system-ui, sans-serif`;
        A.ctx.fillText(cd.name.split(" ")[0], cx + artSz + 6, hy + ch * 0.36);
        A.ctx.fillStyle = CARD_TYPE_COLORS[cd.type];
        A.ctx.fillText(isTrap ? (g.trapArmed ? "SET" : `${Math.ceil(g.trapCooldown)}s`) : TAG_NAMES[cd.tag], cx + artSz + 6, hy + ch * 0.66);
        A.ctx.restore();
      });
      if (g.roomFusion >= 0 && FUSIONS[g.roomFusion]) {
        const fn = FUSIONS[g.roomFusion];
        const fw = g.roomHand.length * (cw + gap) - gap;
        A.ctx.fillStyle = "rgba(44,34,10,0.92)"; A.ctx.fillRect(hx, hy - 20, fw, 17);
        A.ctx.strokeStyle = fn.color; A.ctx.lineWidth = 1.5; A.ctx.strokeRect(hx, hy - 20, fw, 17);
        A.ctx.textAlign = "center"; A.ctx.fillStyle = fn.color; A.ctx.font = `800 ${Math.max(8, Math.round(10 * sc + 1))}px ui-sans-serif, system-ui, sans-serif`;
        A.ctx.fillText(`FUSION: ${fn.name}`, hx + fw * 0.5, hy - 11);
      }
      // Enemy Duel Card pills bottom-right
      if (g.enemyHand.length > 0) {
        const ew = Math.min(cw + 12, Math.floor((innerW - 20) * 0.42 / g.enemyHand.length));
        const ex0 = W - padR - 4 - g.enemyHand.length * (ew + gap) + gap;
        g.enemyHand.forEach((eid, i) => {
          const ec = ENEMY_CARDS[eid]; if (!ec) return;
          const ex = ex0 + i * (ew + gap);
          A.ctx.fillStyle = "rgba(38,10,18,0.9)"; A.ctx.fillRect(ex, hy, ew, ch);
          A.ctx.strokeStyle = "#f43f5e"; A.ctx.lineWidth = 1.5; A.ctx.strokeRect(ex, hy, ew, ch);
          if (cardAtlas) A.ctx.drawImage(cardAtlas, ec.iconCol * 128, ec.iconRow * 128, 128, 128, ex + 4, hy + (ch - artSz) * 0.5, artSz, artSz);
          A.ctx.save(); A.ctx.beginPath(); A.ctx.rect(ex + artSz + 6, hy + 2, Math.max(10, ew - artSz - 10), ch - 4); A.ctx.clip();
          A.ctx.textAlign = "left"; A.ctx.fillStyle = "#fda4af"; A.ctx.font = `700 ${Math.max(8, Math.round(ch * 0.18))}px ui-sans-serif, system-ui, sans-serif`;
          A.ctx.fillText("FOE", ex + artSz + 6, hy + ch * 0.36);
          A.ctx.fillStyle = "#f8fafc";
          A.ctx.fillText(ec.name.split(" ")[0], ex + artSz + 6, hy + ch * 0.66);
          A.ctx.restore();
        });
      }
    }

    // Non-blocking 2.2s Room-Entry Duel Draw Reveal Strip (strictly bounded inside W!)
    if (g.phase === "playing" && g.duelBannerT > 0 && g.roomHand.length > 0) {
      const sw = Math.min(innerW - 16, Math.max(280, 740 * sc));
      const sh = Math.max(76, Math.round(118 * sc));
      const sx = padL + (innerW - sw) * 0.5, sy = Math.max(py + L.hudH + 10, H - pb - sh - Math.max(58, Math.round(112 * sc)));
      const slotCount = g.roomHand.length + g.enemyHand.length + (g.enemyHand.length > 0 ? 1 : 0);
      const artSz = Math.max(36, Math.min(Math.round(sh * 0.56), Math.floor((sw - 28) / Math.max(2, slotCount) - 8)));
      const stepX = (sw - 24) / Math.max(1, slotCount);
      A.ctx.fillStyle = "rgba(15,21,34,0.94)"; A.ctx.fillRect(sx, sy, sw, sh);
      A.ctx.strokeStyle = "#d4a65a"; A.ctx.lineWidth = 1.8; A.ctx.strokeRect(sx, sy, sw, sh);
      A.ctx.textAlign = "center"; A.ctx.fillStyle = "#f0c46c"; A.ctx.font = `800 ${Math.max(9, Math.round(14 * sc))}px "Palatino Linotype", "Book Antiqua", Georgia, serif`;
      A.ctx.fillText(g.roomFusion >= 0 ? `DUEL DRAW | ${FUSIONS[g.roomFusion].name}` : "ROOM DRAW", W * 0.5, sy + Math.max(12, 16 * sc));
      let col = 0;
      g.roomHand.forEach((cid) => {
        const cd = CARDS[cid]; if (!cd) return;
        const cx = sx + 12 + col * stepX + (stepX - artSz) * 0.5;
        if (cardAtlas) A.ctx.drawImage(cardAtlas, cd.iconCol * 128, cd.iconRow * 128, 128, 128, cx, sy + Math.round(sh * 0.22), artSz, artSz);
        A.ctx.fillStyle = CARD_TYPE_COLORS[cd.type]; A.ctx.font = `700 ${Math.max(8, Math.round(10 * sc))}px ui-sans-serif, system-ui, sans-serif`;
        A.ctx.fillText(cd.name.split(" ")[0], cx + artSz * 0.5, sy + sh - 8);
        col += 1;
      });
      if (g.enemyHand.length > 0) {
        const vx = sx + 12 + col * stepX + stepX * 0.5;
        A.ctx.fillStyle = "#f43f5e"; A.ctx.font = `900 ${Math.max(13, Math.round(22 * sc))}px ui-sans-serif, system-ui, sans-serif`;
        A.ctx.fillText("VS", vx, sy + sh * 0.55);
        col += 1;
        g.enemyHand.forEach((eid) => {
          const ec = ENEMY_CARDS[eid]; if (!ec) return;
          const cx = sx + 12 + col * stepX + (stepX - artSz) * 0.5;
          if (cardAtlas) A.ctx.drawImage(cardAtlas, ec.iconCol * 128, ec.iconRow * 128, 128, 128, cx, sy + Math.round(sh * 0.22), artSz, artSz);
          A.ctx.fillStyle = "#fda4af"; A.ctx.font = `700 ${Math.max(8, Math.round(10 * sc))}px ui-sans-serif, system-ui, sans-serif`;
          A.ctx.fillText(ec.name.split(" ")[0], cx + artSz * 0.5, sy + sh - 8);
          col += 1;
        });
      }
    }

    // Bottom-Center Live Demo Pill (strictly bounded inside W!)
    if (g.demoMode && g.phase === "playing") {
      const dw = Math.min(innerW - 16, Math.max(220, 490 * sc)), dh = Math.max(22, Math.round(32 * sc));
      const dx = padL + (innerW - dw) * 0.5, dy = H - pb - dh - 4;
      A.ctx.fillStyle = "rgba(6,18,22,0.92)"; A.ctx.fillRect(dx, dy, dw, dh);
      A.ctx.strokeStyle = "#34d399"; A.ctx.lineWidth = 1.5; A.ctx.strokeRect(dx, dy, dw, dh);
      A.ctx.textAlign = "center"; A.ctx.fillStyle = "#34d399"; A.ctx.font = `800 ${Math.max(9, Math.round(13 * sc))}px ui-sans-serif, system-ui, sans-serif`;
      A.ctx.fillText(L.compact ? `DEMO | ${HEROES[g.heroIdx].name} | Any btn -> Menu` : `LIVE DEMO  |  ${HEROES[g.heroIdx].name}  |  Press any button or move stick for Menu`, W * 0.5, dy + dh * 0.54);
    }

    if (g.phase === "playing" && !g.demoMode && A.isTouchUiActive()) {
      if (A.touchStick.active) {
        const jx = A.touchStick.ox, jy = A.touchStick.oy, kx = jx + A.touchStick.mx * 62, ky = jy + A.touchStick.my * 62;
        A.ctx.save();
        A.ctx.fillStyle = "rgba(15,21,34,0.48)"; A.ctx.strokeStyle = g.blinkAiming ? "#f0c46c" : "rgba(212,166,90,0.86)"; A.ctx.lineWidth = 2.8;
        A.ctx.beginPath(); A.ctx.arc(jx, jy, 62, 0, Math.PI * 2); A.ctx.fill(); A.ctx.stroke();
        A.ctx.fillStyle = g.blinkAiming ? "rgba(240,196,108,0.90)" : "rgba(212,166,90,0.84)"; A.ctx.strokeStyle = "#f6eedb"; A.ctx.lineWidth = 2;
        A.ctx.beginPath(); A.ctx.arc(kx, ky, 26, 0, Math.PI * 2); A.ctx.fill(); A.ctx.stroke();
        A.ctx.restore();
      } else {
        const showHint = !A.coachState.moved, stickR = L.isPortraitPhone && H < 700 ? 36 : 42;
        const minDeckY = L.isPortraitPhone ? (L.playY0 + L.playH + stickR + 10) : 120;
        const gx = Math.max(stickR + 22, Math.min(W * 0.22, 108)), gy = Math.max(minDeckY, H - Math.max(stickR + 26, Math.min(H * 0.16, 112)));
        const gp = 0.5 + 0.5 * Math.sin(g.time * 5);
        A.ctx.save();
        A.ctx.globalAlpha = showHint ? (0.55 + gp * 0.30) : 0.45; A.ctx.strokeStyle = "#d4a65a"; A.ctx.lineWidth = showHint ? 2.5 : 2.2;
        A.ctx.setLineDash([7, 6]); A.ctx.beginPath(); A.ctx.arc(gx, gy, showHint ? (stickR + gp * 4) : stickR, 0, Math.PI * 2); A.ctx.stroke(); A.ctx.setLineDash([]);
        A.ctx.fillStyle = "rgba(212,166,90,0.52)"; A.ctx.beginPath(); A.ctx.arc(gx, gy, showHint ? 15 : 13, 0, Math.PI * 2); A.ctx.fill();
        if (showHint) {
          A.ctx.textAlign = "center"; A.ctx.fillStyle = "#f6eedb"; A.ctx.font = "800 10.5px ui-sans-serif, system-ui, sans-serif";
          A.ctx.fillText("DRAG TO MOVE", gx, Math.min(H - 12, gy + stickR + 16));
        }
        A.ctx.restore();
      }
    }
    // Opaque boss cinematic letterbox bars (#05070d, alpha 1.0) painted strictly OVER top/bottom chrome
    if (dirSnap && lbFrac > 0.02 && (isKillCam || inBossScene)) {
      const lbH = Math.round(H * 0.11 * lbFrac);
      A.ctx.save(); A.ctx.globalAlpha = 1; A.ctx.fillStyle = "#05070d";
      if (!isKillCam) A.ctx.fillRect(0, 0, W, lbH);
      A.ctx.fillRect(0, H - lbH, W, lbH);
      if (dirSnap.titleCard && dirSnap.titleCard.alpha > 0.04 && (isKillCam || (bossRef && rm.type === ROOM_BOSS))) {
        A.ctx.globalAlpha = Math.max(0, Math.min(1, dirSnap.titleCard.alpha));
        A.ctx.textAlign = "center"; A.ctx.textBaseline = "middle";
        let titleY = isKillCam ? Math.min(H - 98, H - Math.max(84, lbH + 48)) : (H - lbH * 0.62);
        const hasBotDlg = Boolean(g.bostonDialog || g.prologueDialog || g.dialog || g.bossBanter || (g.activeVignetteBark && g.activeVignetteBark.timer > 0));
        if (isKillCam && hasBotDlg) {
          let dlgTop = H - lbH - 86;
          const rects = A._hudRects || [];
          for (let ri = 0; ri < rects.length; ri += 1) {
            if ((rects[ri].id === "vignetteBark" || rects[ri].id === "bossBanter") && rects[ri].y > H * 0.45) dlgTop = Math.min(dlgTop, rects[ri].y);
          }
          titleY = Math.max(py + L.hudH + 46, Math.min(titleY, dlgTop - Math.max(48, Math.round(56 * hudSc))));
        }
        A.ctx.font = `900 ${Math.max(18, Math.round(30 * hudSc))}px ui-sans-serif, system-ui, sans-serif`;
        A.ctx.lineWidth = Math.max(3, 4.5 * hudSc); A.ctx.strokeStyle = "#05070d";
        A.ctx.strokeText(dirSnap.titleCard.title, W * 0.5, titleY);
        A.ctx.fillStyle = dirSnap.titleCard.accent || "#f97316"; A.ctx.fillText(dirSnap.titleCard.title, W * 0.5, titleY);
        if (dirSnap.titleCard.sub) {
          A.ctx.fillStyle = "#f8fafc"; A.ctx.font = `700 ${Math.max(10, Math.round(13 * hudSc))}px ui-sans-serif, system-ui, sans-serif`;
          const subY = isKillCam ? Math.min(H - lbH - 12, titleY + Math.max(20, 24 * hudSc)) : (H - lbH * 0.22);
          A.ctx.fillText(dirSnap.titleCard.sub, W * 0.5, subY);
        }
      }
      A.ctx.restore();
    }
  }
  function renderCanvas() {
    if (A.abTestCell && A.abTestCell.active) {
      A.abTestCell.renderSplitCanvas();
      return;
    }
    const rc = { ready: false };
    A.renderWorldBg(rc);
    if (!rc.ready) return;
    A.renderWorldPlatforms(rc);
    A.renderWorldEntities(rc);
    A.renderHudTop(rc);
    A.renderHudMap(rc);
  }
    A.renderHudMap = renderHudMap;
    A.renderCanvas = renderCanvas;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
