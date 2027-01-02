(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // Row 74A + Row 130: Architectural doorways relying on clean recessed geometry &
  // atmospheric floor light-spill (ZERO weird drawn-on arrows, chevrons, or UI badge boxes!).
  // WebView 74 clean: no optional chaining, nullish coalescing, or rounded-rect canvas helper.
  root.BlinkClient.attachWorldDoorways = function attachWorldDoorways(A) {
    const {
      ROOM_W, ROOM_H, DOOR_W, WALL_T, WALL_DEPTH,
      ROOM_BOSS, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_HEAL,
      DX, DY,
    } = A.content;

    function getDoorPalette(biome, rm, nrm, g) {
      const bossSealed = Boolean(nrm && nrm.type === ROOM_BOSS && (g.floorSealsBroken || 0) < (g.floorSealsRequired || 0));
      const isSealDoor = Boolean(nrm && nrm.hasSeal && !nrm.sealBroken);
      const isEliteDoor = Boolean(nrm && nrm.isEliteRoom && !nrm.cleared);
      const locked = !(A.engine && A.engine.areDoorsOpen ? A.engine.areDoorsOpen(rm) : rm.cleared);
      const frameMain = (biome && biome.wallTrim) || "#8f7a56";
      const frameDark = (biome && biome.wallColor) || "#2b3036";
      let accent = "#d9b478"; // Warm architectural lantern tone for open passage
      let spillRgb = "224,186,126";
      if (locked) {
        accent = "#dc2626";
        spillRgb = "220,38,38";
      } else if (bossSealed) {
        accent = "#f59e0b";
        spillRgb = "245,158,11";
      } else if (isSealDoor) {
        accent = "#38bdf8";
        spillRgb = "56,189,248";
      } else if (nrm && nrm.type === ROOM_BOSS) {
        accent = "#ef4444";
        spillRgb = "239,68,68";
      } else if (isEliteDoor) {
        accent = "#facc15";
        spillRgb = "250,204,21";
      } else if (nrm && nrm.visited) {
        if (nrm.type === ROOM_TREASURE) { accent = "#facc15"; spillRgb = "250,204,21"; }
        else if (nrm.type === ROOM_SHOP) { accent = "#38bdf8"; spillRgb = "56,189,248"; }
        else if (nrm.type === ROOM_FORGE) { accent = "#f97316"; spillRgb = "249,115,22"; }
        else if (nrm.type === ROOM_SHRINE) { accent = "#c084fc"; spillRgb = "192,132,252"; }
        else if (nrm.type === ROOM_HEAL) { accent = "#34d399"; spillRgb = "52,211,153"; }
      }
      return { locked, bossSealed, accent, spillRgb, frameMain, frameDark };
    }

    function drawWallSconce(ctx, lx, ly, col, r, pulse) {
      ctx.save();
      const grad = ctx.createRadialGradient(lx, ly, 0, lx, ly, r * (2.1 + pulse * 0.25));
      grad.addColorStop(0, col);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 0.26 + pulse * 0.10;
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(lx, ly, r * 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = "#1c1917";
      ctx.beginPath(); ctx.arc(lx, ly, r * 0.72, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(lx, ly, r * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath(); ctx.arc(lx, ly, r * 0.18, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function drawTrapezoidFloorSpill(ctx, d, dx, dy, dw, dh, spillLen, spread, spillRgb, alpha) {
      ctx.save();
      let sg = null;
      ctx.beginPath();
      if (d === 0) {
        sg = ctx.createLinearGradient(dx, dy + dh, dx, dy + dh + spillLen);
        ctx.moveTo(dx + 4, dy + dh);
        ctx.lineTo(dx + dw - 4, dy + dh);
        ctx.lineTo(dx + dw + spread, dy + dh + spillLen);
        ctx.lineTo(dx - spread, dy + dh + spillLen);
      } else if (d === 2) {
        sg = ctx.createLinearGradient(dx, dy, dx, dy - spillLen);
        ctx.moveTo(dx + 4, dy);
        ctx.lineTo(dx + dw - 4, dy);
        ctx.lineTo(dx + dw + spread, dy - spillLen);
        ctx.lineTo(dx - spread, dy - spillLen);
      } else if (d === 1) {
        sg = ctx.createLinearGradient(dx, dy, dx - spillLen, dy);
        ctx.moveTo(dx, dy + 4);
        ctx.lineTo(dx, dy + dh - 4);
        ctx.lineTo(dx - spillLen, dy + dh + spread);
        ctx.lineTo(dx - spillLen, dy - spread);
      } else {
        sg = ctx.createLinearGradient(dx + dw, dy, dx + dw + spillLen, dy);
        ctx.moveTo(dx + dw, dy + 4);
        ctx.lineTo(dx + dw, dy + dh - 4);
        ctx.lineTo(dx + dw + spillLen, dy + dh + spread);
        ctx.lineTo(dx + dw + spillLen, dy - spread);
      }
      ctx.closePath();
      sg.addColorStop(0, "rgba(" + spillRgb + "," + alpha.toFixed(3) + ")");
      sg.addColorStop(0.48, "rgba(" + spillRgb + "," + (alpha * 0.36).toFixed(3) + ")");
      sg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.restore();
    }

    function drawRoomDoors(ctx, g, rm, biome, WX, WY, sxScale, syScale, sc) {
      const t = g.time || 0;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
      const jambT = Math.max(6, 11 * sc);

      for (let d = 0; d < 4; d += 1) {
        if (!(rm.doors & (1 << d))) continue;
        const nrm = g.rooms[g.roomY + DY[d]] && g.rooms[g.roomY + DY[d]][g.roomX + DX[d]];
        const pal = getDoorPalette(biome, rm, nrm, g);
        let dx = 0, dy = 0, dw = 0, dh = 0;
        const horiz = (d === 0 || d === 2);

        if (d === 0) {
          dx = WX(ROOM_W * 0.5 - DOOR_W * 0.5); dy = WY(0);
          dw = DOOR_W * sxScale; dh = (WALL_T + WALL_DEPTH * 0.5) * syScale;
        } else if (d === 2) {
          dx = WX(ROOM_W * 0.5 - DOOR_W * 0.5); dy = WY(ROOM_H - WALL_T);
          dw = DOOR_W * sxScale; dh = WALL_T * syScale;
        } else if (d === 1) {
          dx = WX(ROOM_W - WALL_T); dy = WY(ROOM_H * 0.5 - DOOR_W * 0.5);
          dw = WALL_T * sxScale; dh = DOOR_W * syScale;
        } else {
          dx = WX(0); dy = WY(ROOM_H * 0.5 - DOOR_W * 0.5);
          dw = WALL_T * sxScale; dh = DOOR_W * syScale;
        }

        ctx.save();
        // 1. Recessed dark stone/brick corridor opening blended seamlessly into the wall
        const depthGrad = horiz
          ? ctx.createLinearGradient(dx, d === 0 ? dy : dy + dh, dx, d === 0 ? dy + dh : dy)
          : ctx.createLinearGradient(d === 3 ? dx : dx + dw, dy, d === 3 ? dx + dw : dx, dy);
        depthGrad.addColorStop(0, "#05070c");
        depthGrad.addColorStop(0.62, "#0c1018");
        depthGrad.addColorStop(1, "rgba(18,22,30,0.88)");
        ctx.fillStyle = depthGrad;
        ctx.fillRect(dx, dy, dw, dh);

        // Inner corridor side shadow bevels for true architectural depth
        ctx.fillStyle = "rgba(0,0,0,0.42)";
        if (horiz) {
          ctx.fillRect(dx, dy, Math.max(3, 5 * sc), dh);
          ctx.fillRect(dx + dw - Math.max(3, 5 * sc), dy, Math.max(3, 5 * sc), dh);
        } else {
          ctx.fillRect(dx, dy, dw, Math.max(3, 5 * sc));
          ctx.fillRect(dx, dy + dh - Math.max(3, 5 * sc), dw, Math.max(3, 5 * sc));
        }

        if (!pal.locked && !pal.bossSealed) {
          // 2. Unmistakable warm atmospheric floor light-spill hugging the threshold (zero arrows/boxes!)
          const isSouth = d === 2;
          const spillLen = (isSouth ? 96 : (horiz ? 68 : 74)) * sc;
          const spread = (isSouth ? 34 : 22) * sc;
          const spillRgbUse = isSouth ? "234,188,108" : pal.spillRgb;
          drawTrapezoidFloorSpill(ctx, d, dx, dy, dw, dh, spillLen, spread, spillRgbUse, (isSouth ? 0.34 : 0.24) + pulse * (isSouth ? 0.08 : 0.06));

          if (isSouth) {
            // Row 148: Warm golden-brass threshold floor glow & carved stone sill on South open doorways (zero arrows!)
            const cxS = dx + dw * 0.5;
            const sgS = ctx.createRadialGradient(cxS, dy - 2 * sc, 4 * sc, cxS, dy - 8 * sc, dw * 0.68);
            sgS.addColorStop(0, "rgba(240,196,108," + (0.38 + pulse * 0.10).toFixed(3) + ")");
            sgS.addColorStop(0.55, "rgba(212,166,90," + (0.16 + pulse * 0.05).toFixed(3) + ")");
            sgS.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = sgS;
            ctx.beginPath();
            ctx.ellipse(cxS, dy - 6 * sc, dw * 0.66, 36 * sc, 0, 0, Math.PI * 2);
            ctx.fill();
            // Burnished brass threshold bar + recessed stone step bevel
            ctx.fillStyle = "#b88940";
            ctx.fillRect(dx - 2, dy - 3.5 * sc, dw + 4, 4.5 * sc);
            ctx.fillStyle = "rgba(246,238,219,0.52)";
            ctx.fillRect(dx + 4, dy - 3 * sc, dw - 8, 1.5 * sc);
          } else {
            // Worn stone threshold sill flush with the wall seam
            ctx.fillStyle = "rgba(226,210,180,0.26)";
            if (d === 0) ctx.fillRect(dx + 2, dy + dh - 3.5 * sc, dw - 4, 3.5 * sc);
            else if (d === 1) ctx.fillRect(dx, dy + 2, 3.5 * sc, dh - 4);
            else ctx.fillRect(dx + dw - 3.5 * sc, dy + 2, 3.5 * sc, dh - 4);
          }
        } else {
          // 3. Solid riveted iron grate bars ONLY when doorway is locked in combat or boss-sealed
          ctx.globalAlpha = 0.22 + pulse * 0.08;
          ctx.fillStyle = pal.accent;
          ctx.fillRect(dx + 2, dy + 2, dw - 4, dh - 4);
          ctx.globalAlpha = 0.94;
          ctx.fillStyle = "#181d24";
          const bars = horiz ? 5 : 4;
          for (let b = 1; b <= bars; b += 1) {
            if (horiz) {
              const bx = dx + (dw / (bars + 1)) * b;
              ctx.fillRect(bx - 2.4 * sc, dy, 4.8 * sc, dh);
            } else {
              const by = dy + (dh / (bars + 1)) * b;
              ctx.fillRect(dx, by - 2.4 * sc, dw, 4.8 * sc);
            }
          }
          // Iron cross-bar locking the grate
          ctx.fillStyle = "#2b323d";
          if (horiz) ctx.fillRect(dx + 2, dy + dh * 0.5 - 2.5 * sc, dw - 4, 5 * sc);
          else ctx.fillRect(dx + dw * 0.5 - 2.5 * sc, dy + 2, 5 * sc, dh - 4);
          ctx.strokeStyle = pal.accent;
          ctx.lineWidth = Math.max(1.6, 2.2 * sc);
          ctx.beginPath();
          if (horiz) { ctx.moveTo(dx + 6, dy + dh * 0.5); ctx.lineTo(dx + dw - 6, dy + dh * 0.5); }
          else { ctx.moveTo(dx + dw * 0.5, dy + 6); ctx.lineTo(dx + dw * 0.5, dy + dh - 6); }
          ctx.stroke();
        }

        // 4. Clean architectural stone/brick jamb piers & lintel cap blended into wall palette
        ctx.globalAlpha = 1;
        ctx.fillStyle = pal.frameDark;
        ctx.strokeStyle = pal.frameMain;
        ctx.lineWidth = Math.max(1.2, 1.8 * sc);
        if (horiz) {
          const isSouthJamb = d === 2 && !pal.locked && !pal.bossSealed;
          const pierW = isSouthJamb ? jambT * 1.25 : jambT;
          ctx.fillRect(dx - pierW, dy - 1, pierW, dh + 2);
          ctx.strokeRect(dx - pierW, dy - 1, pierW, dh + 2);
          ctx.fillRect(dx + dw, dy - 1, pierW, dh + 2);
          ctx.strokeRect(dx + dw, dy - 1, pierW, dh + 2);
          if (isSouthJamb) {
            ctx.fillStyle = "rgba(212,166,90,0.52)";
            ctx.fillRect(dx - pierW + 1, dy - 3 * sc, pierW - 2, 3 * sc);
            ctx.fillRect(dx + dw + 1, dy - 3 * sc, pierW - 2, 3 * sc);
          }
          ctx.fillStyle = pal.frameMain;
          ctx.fillRect(dx - pierW - 1, d === 0 ? dy : dy + dh - 4 * sc, dw + pierW * 2 + 2, 4 * sc);
          const lY = d === 0 ? (dy + dh - 7 * sc) : (dy + 5 * sc);
          drawWallSconce(ctx, dx - pierW * 0.5, lY, isSouthJamb ? "#f0c46c" : pal.accent, Math.max(2.6, (isSouthJamb ? 4.8 : 4.0) * sc), pulse);
          drawWallSconce(ctx, dx + dw + pierW * 0.5, lY, isSouthJamb ? "#f0c46c" : pal.accent, Math.max(2.6, (isSouthJamb ? 4.8 : 4.0) * sc), pulse);
        } else {
          ctx.fillRect(dx - 1, dy - jambT, dw + 2, jambT);
          ctx.strokeRect(dx - 1, dy - jambT, dw + 2, jambT);
          ctx.fillRect(dx - 1, dy + dh, dw + 2, jambT);
          ctx.strokeRect(dx - 1, dy + dh, dw + 2, jambT);
          ctx.fillStyle = pal.frameMain;
          ctx.fillRect(d === 3 ? dx : dx + dw - 4 * sc, dy - jambT - 1, 4 * sc, dh + jambT * 2 + 2);
          const lX = d === 3 ? (dx + dw - 7 * sc) : (dx + 7 * sc);
          drawWallSconce(ctx, lX, dy - jambT * 0.5, pal.accent, Math.max(2.6, 4.0 * sc), pulse);
          drawWallSconce(ctx, lX, dy + dh + jambT * 0.5, pal.accent, Math.max(2.6, 4.0 * sc), pulse);
        }
        ctx.restore();
      }
    }

    function getBlendedNeighborTint(biome, rm, nrm, g) {
      var open = (A.engine && A.engine.areDoorsOpen) ? Boolean(A.engine.areDoorsOpen(rm)) : Boolean(rm.cleared);
      var bossSealed = Boolean(nrm && nrm.type === ROOM_BOSS && (g.floorSealsBroken || 0) < (g.floorSealsRequired || 0));
      if (!open) return { open: false, col: "#dc2626", glow: "rgba(220,38,38,0.28)" };
      if (bossSealed) return { open: false, col: "#f59e0b", glow: "rgba(245,158,11,0.30)" };
      // Respect Fog of War: unvisited non-boss neighbors cast warm architectural light-spill
      if (nrm && !nrm.visited && nrm.type !== ROOM_BOSS && !(nrm.hasSeal && !nrm.sealBroken)) {
        return { open: true, col: (biome && biome.wallTrim) || "#d9b98b", glow: "rgba(232,199,138,0.26)" };
      }
      if (nrm && nrm.hasSeal && !nrm.sealBroken) return { open: true, col: "#67e8f9", glow: "rgba(103,232,249,0.26)" };
      if (nrm && nrm.type === ROOM_BOSS) return { open: true, col: "#f87171", glow: "rgba(248,113,113,0.28)" };
      if (nrm && nrm.type === ROOM_HEAL) return { open: true, col: "#6ee7b7", glow: "rgba(110,231,183,0.25)" };
      if (nrm && nrm.type === ROOM_SHOP) return { open: true, col: "#7dd3fc", glow: "rgba(125,211,252,0.25)" };
      if (nrm && nrm.type === ROOM_TREASURE) return { open: true, col: "#fcd34d", glow: "rgba(252,211,77,0.27)" };
      if (nrm && nrm.type === ROOM_FORGE) return { open: true, col: "#fdba74", glow: "rgba(253,186,116,0.27)" };
      if (nrm && nrm.type === ROOM_SHRINE) return { open: true, col: "#d8b4fe", glow: "rgba(216,180,254,0.25)" };
      return { open: true, col: (biome && biome.wallTrim) || "#d9b98b", glow: "rgba(232,199,138,0.25)" };
    }

    function drawBlendedVisionDoorways(rc, rec) {
      if (!rec || !rec.ready || !rec.map || !rc.rm) return;
      var m = rec.map, rm = rc.rm, g = rc.g || {}, biome = rc.biome || null;
      var wb = m.walkBounds || { minX: 92, maxX: 1828, minY: 112, maxY: 988 };
      var vCx = (m.roomW || 1920) * 0.5, vCy = (m.roomH || 1080) * 0.5;
      var ctx = A.ctx, sc = rc.sc || 1, t = g.time || 0;
      var pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
      var dirs = [
        { bit: 1, x: vCx, y: wb.minY, horiz: true, nx: 0, ny: -1 },
        { bit: 2, x: wb.maxX, y: vCy, horiz: false, nx: 1, ny: 0 },
        { bit: 4, x: vCx, y: wb.maxY, horiz: true, nx: 0, ny: 1 },
        { bit: 8, x: wb.minX, y: vCy, horiz: false, nx: -1, ny: 0 },
      ];
      ctx.save();
      for (var i = 0; i < dirs.length; i += 1) {
        var d = dirs[i];
        if (!(rm.doors & d.bit)) continue;
        var nrm = g.rooms && g.rooms[g.roomY + d.ny] && g.rooms[g.roomY + d.ny][g.roomX + d.nx];
        var tint = getBlendedNeighborTint(biome, rm, nrm, g);
        var sx = rc.WX(d.x), sy = rc.WY(d.y);
        var span = (d.horiz ? 148 : 144) * (d.horiz ? rc.sxScale : rc.syScale);
        var spill = (d.horiz ? 62 : 68) * sc;

        // 1. Subtle recessed passage shadow integrated right into the painted doorway art
        if (tint.open) {
          var isSouthVis = d.bit === 4;
          var rx = d.horiz ? span * (isSouthVis ? 0.58 : 0.50) : spill;
          var ry = d.horiz ? (isSouthVis ? spill * 1.32 : spill) : span * 0.50;
          var ox = d.bit === 2 ? -spill * 0.44 : (d.bit === 8 ? spill * 0.44 : 0);
          var oy = d.bit === 1 ? spill * 0.44 : (isSouthVis ? -spill * 0.56 : 0);
          ctx.save();
          ctx.translate(sx + ox, sy + oy);
          ctx.scale(Math.max(1, rx), Math.max(1, ry));
          var rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
          rg.addColorStop(0, isSouthVis ? ("rgba(240,196,108," + (0.36 + pulse * 0.10).toFixed(3) + ")") : tint.glow);
          rg.addColorStop(0.55, isSouthVis ? "rgba(212,166,90,0.12)" : tint.glow.replace(/0\.\d+\)/, "0.06)"));
          rg.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = rg;
          ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill();
          ctx.restore();

          // Recessed shadowed corridor opening + jamb depth blended cleanly into wall seam (zero arrows/boxes!)
          var seamRx = d.horiz ? span * 0.46 : Math.max(6, 9 * sc);
          var seamRy = d.horiz ? Math.max(6, 9 * sc) : span * 0.46;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.scale(Math.max(1, seamRx), Math.max(1, seamRy));
          var sg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
          sg.addColorStop(0, "rgba(4,6,12,0.68)");
          sg.addColorStop(0.65, "rgba(8,11,18,0.34)");
          sg.addColorStop(1, "rgba(6,9,14,0)");
          ctx.fillStyle = sg;
          ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill();
          ctx.restore();

          // Row 148: Carved stone jamb piers & warm golden-brass threshold strip on South open doorways
          var sOff = span * 0.46;
          if (isSouthVis) {
            var pierSz = Math.max(8, 12 * sc);
            ctx.fillStyle = "#262b36";
            ctx.strokeStyle = "#d4a65a";
            ctx.lineWidth = Math.max(1.2, 1.6 * sc);
            ctx.fillRect(sx - sOff - pierSz * 0.7, sy - pierSz * 0.7, pierSz, pierSz * 1.15);
            ctx.strokeRect(sx - sOff - pierSz * 0.7, sy - pierSz * 0.7, pierSz, pierSz * 1.15);
            ctx.fillRect(sx + sOff - pierSz * 0.3, sy - pierSz * 0.7, pierSz, pierSz * 1.15);
            ctx.strokeRect(sx + sOff - pierSz * 0.3, sy - pierSz * 0.7, pierSz, pierSz * 1.15);
            ctx.fillStyle = "rgba(212,166,90,0.46)";
            ctx.fillRect(sx - sOff + pierSz * 0.3, sy - 2.5 * sc, (sOff * 2) - pierSz * 0.6, 3.5 * sc);
          }

          // Subtle architectural jamb warm embers tucked into the stone edges
          var sx1 = d.horiz ? sx - sOff : sx, sy1 = d.horiz ? sy : sy - sOff;
          var sx2 = d.horiz ? sx + sOff : sx, sy2 = d.horiz ? sy : sy + sOff;
          drawWallSconce(ctx, sx1, sy1, isSouthVis ? "#f0c46c" : tint.col, Math.max(2.0, (isSouthVis ? 3.8 : 3.0) * sc), pulse);
          drawWallSconce(ctx, sx2, sy2, isSouthVis ? "#f0c46c" : tint.col, Math.max(2.0, (isSouthVis ? 3.8 : 3.0) * sc), pulse);
        } else {
          // 2. Solid dark-iron grate bars ONLY when doorway is locked during combat or boss-sealed
          ctx.fillStyle = "rgba(12,16,22,0.92)";
          for (var b = -2; b <= 2; b += 1) {
            var bo = b * (span * 0.16);
            if (d.horiz) ctx.fillRect(sx + bo - 2.4 * sc, sy - 10 * sc, 4.8 * sc, 20 * sc);
            else ctx.fillRect(sx - 10 * sc, sy + bo - 2.4 * sc, 20 * sc, 4.8 * sc);
          }
          ctx.strokeStyle = tint.col;
          ctx.lineWidth = Math.max(2.0, 2.8 * sc);
          ctx.beginPath();
          if (d.horiz) { ctx.moveTo(sx - span * 0.36, sy); ctx.lineTo(sx + span * 0.36, sy); }
          else { ctx.moveTo(sx, sy - span * 0.36); ctx.lineTo(sx, sy + span * 0.36); }
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    A.drawBlendedVisionDoorways = drawBlendedVisionDoorways;
    A.worldDoorways = { drawRoomDoors: drawRoomDoors, drawBlendedVisionDoorways: drawBlendedVisionDoorways };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
