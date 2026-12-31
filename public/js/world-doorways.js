(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // Row 74A: Biome-matched architectural animated room doorways (no raw green squares!)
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
      let accent = "#eab308"; // Warm amber-gold lantern glow for NEXT (never raw neon green box)
      let label = "NEXT";
      if (locked) {
        accent = "#dc2626";
        label = "LOCKED";
      } else if (bossSealed) {
        accent = "#f59e0b";
        label = "SEALED " + String(g.floorSealsBroken || 0) + "/" + String(g.floorSealsRequired || 0);
      } else if (isSealDoor) {
        accent = "#22d3ee";
        label = "♦ SEAL";
      } else if (isEliteDoor) {
        accent = "#facc15";
        label = "★ ELITE";
      } else if (nrm && nrm.type === ROOM_BOSS) {
        accent = "#ef4444";
        label = "BOSS";
      } else if (nrm && nrm.type === ROOM_TREASURE) {
        accent = "#facc15";
        label = "RELIC";
      } else if (nrm && nrm.type === ROOM_SHOP) {
        accent = "#38bdf8";
        label = "SHOP";
      } else if (nrm && nrm.type === ROOM_FORGE) {
        accent = "#f97316";
        label = "FORGE";
      } else if (nrm && nrm.type === ROOM_SHRINE) {
        accent = "#c084fc";
        label = "SHRINE";
      } else if (nrm && nrm.type === ROOM_HEAL) {
        accent = "#34d399";
        label = "✚ HEAL";
      }
      return { locked, bossSealed, accent, label, frameMain, frameDark };
    }

    function drawLanternSconce(ctx, lx, ly, col, r, pulse) {
      ctx.save();
      const grad = ctx.createRadialGradient(lx, ly, 0, lx, ly, r * (2.2 + pulse * 0.4));
      grad.addColorStop(0, col);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 0.42 + pulse * 0.22;
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(lx, ly, r * 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#1c1917";
      ctx.fillRect(lx - r * 0.9, ly - r * 0.9, r * 1.8, r * 1.8);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(lx, ly, r * 0.65, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath(); ctx.arc(lx, ly, r * 0.28, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function drawThresholdPill(ctx, text, lx, ly, col, sc, fontPx) {
      ctx.save();
      ctx.font = "800 " + String(Math.max(9, fontPx)) + "px ui-sans-serif, system-ui, sans-serif";
      const tw = ctx.measureText(text).width;
      const pw = tw + 16 * sc;
      const ph = Math.max(15, 19 * sc);
      ctx.fillStyle = "rgba(10,13,20,0.84)";
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1.2, 1.8 * sc);
      ctx.fillRect(lx - pw * 0.5, ly - ph * 0.5, pw, ph);
      ctx.strokeRect(lx - pw * 0.5, ly - ph * 0.5, pw, ph);
      ctx.fillStyle = col;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, lx, ly + 0.5);
      ctx.restore();
    }

    function drawRoomDoors(ctx, g, rm, biome, WX, WY, sxScale, syScale, sc, L) {
      const t = g.time || 0;
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.8);
      const bob = Math.sin(t * 4.4);
      const jambT = Math.max(6, 12 * sc);

      for (let d = 0; d < 4; d += 1) {
        if (!(rm.doors & (1 << d))) continue;
        const nrm = g.rooms[g.roomY + DY[d]] && g.rooms[g.roomY + DY[d]][g.roomX + DX[d]];
        const pal = getDoorPalette(biome, rm, nrm, g);
        let dx = 0, dy = 0, dw = 0, dh = 0, lx = 0, ly = 0;
        const horiz = (d === 0 || d === 2);

        if (d === 0) {
          dx = WX(ROOM_W * 0.5 - DOOR_W * 0.5); dy = WY(0);
          dw = DOOR_W * sxScale; dh = (WALL_T + WALL_DEPTH * 0.5) * syScale;
          lx = WX(ROOM_W * 0.5); ly = WY(WALL_T + WALL_DEPTH + 18);
        } else if (d === 2) {
          dx = WX(ROOM_W * 0.5 - DOOR_W * 0.5); dy = WY(ROOM_H - WALL_T);
          dw = DOOR_W * sxScale; dh = WALL_T * syScale;
          lx = WX(ROOM_W * 0.5); ly = WY(ROOM_H - WALL_T - 26);
        } else if (d === 1) {
          dx = WX(ROOM_W - WALL_T); dy = WY(ROOM_H * 0.5 - DOOR_W * 0.5);
          dw = WALL_T * sxScale; dh = DOOR_W * syScale;
          lx = WX(ROOM_W - WALL_T - 54); ly = WY(ROOM_H * 0.5);
        } else {
          dx = WX(0); dy = WY(ROOM_H * 0.5 - DOOR_W * 0.5);
          dw = WALL_T * sxScale; dh = DOOR_W * syScale;
          lx = WX(WALL_T + 54); ly = WY(ROOM_H * 0.5);
        }

        ctx.save();
        // 1. Recessed dark stone/steel corridor aperture
        ctx.fillStyle = "#0b0f16";
        ctx.fillRect(dx, dy, dw, dh);

        // 2. Floor light spill into room when open
        if (!pal.locked && !pal.bossSealed) {
          const spillLen = (horiz ? 68 : 74) * sc;
          let sg = null;
          if (d === 0) sg = ctx.createLinearGradient(dx, dy + dh, dx, dy + dh + spillLen);
          else if (d === 2) sg = ctx.createLinearGradient(dx, dy, dx, dy - spillLen);
          else if (d === 1) sg = ctx.createLinearGradient(dx, dy, dx - spillLen, dy);
          else sg = ctx.createLinearGradient(dx + dw, dy, dx + dw + spillLen, dy);
          sg.addColorStop(0, pal.accent);
          sg.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = 0.22 + pulse * 0.14;
          ctx.fillStyle = sg;
          if (d === 0) ctx.fillRect(dx + 4, dy + dh, dw - 8, spillLen);
          else if (d === 2) ctx.fillRect(dx + 4, dy - spillLen, dw - 8, spillLen);
          else if (d === 1) ctx.fillRect(dx - spillLen, dy + 4, spillLen, dh - 8);
          else ctx.fillRect(dx + dw, dy + 4, spillLen, dh - 8);

          // Animated energy threshold curtain & beckoning drift lines
          const curGrad = horiz
            ? ctx.createLinearGradient(dx, dy, dx, dy + dh)
            : ctx.createLinearGradient(dx, dy, dx + dw, dy);
          curGrad.addColorStop(0, "rgba(8,12,20,0.45)");
          curGrad.addColorStop(0.5, pal.accent);
          curGrad.addColorStop(1, "rgba(8,12,20,0.28)");
          ctx.globalAlpha = 0.34 + pulse * 0.20;
          ctx.fillStyle = curGrad;
          ctx.fillRect(dx + 3, dy + 3, dw - 6, dh - 6);

          // Subtle animated chevron beckoning outward
          ctx.globalAlpha = 0.55 + pulse * 0.38;
          ctx.strokeStyle = "#fef9c3";
          ctx.lineWidth = Math.max(1.8, 2.6 * sc);
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          const cx = dx + dw * 0.5, cy = dy + dh * 0.5;
          const cw = 12 * sc, ch = 7 * sc;
          const off = bob * 4.5 * sc;
          ctx.beginPath();
          if (d === 0) { ctx.moveTo(cx - cw, cy + ch + off); ctx.lineTo(cx, cy - ch + off); ctx.lineTo(cx + cw, cy + ch + off); }
          else if (d === 2) { ctx.moveTo(cx - cw, cy - ch - off); ctx.lineTo(cx, cy + ch - off); ctx.lineTo(cx + cw, cy - ch - off); }
          else if (d === 1) { ctx.moveTo(cx - ch - off, cy - cw); ctx.lineTo(cx + ch - off, cy); ctx.lineTo(cx - ch - off, cy + cw); }
          else { ctx.moveTo(cx + ch + off, cy - cw); ctx.lineTo(cx - ch + off, cy); ctx.lineTo(cx + ch + off, cy + cw); }
          ctx.stroke();
        } else {
          // 3. Locked / Sealed riveted iron security bars with pulsing lock sigil
          ctx.globalAlpha = 0.28 + pulse * 0.14;
          ctx.fillStyle = pal.accent;
          ctx.fillRect(dx + 2, dy + 2, dw - 4, dh - 4);
          ctx.globalAlpha = 0.92;
          ctx.fillStyle = "#1f242c";
          const bars = horiz ? 5 : 4;
          for (let b = 1; b <= bars; b += 1) {
            if (horiz) {
              const bx = dx + (dw / (bars + 1)) * b;
              ctx.fillRect(bx - 2.5 * sc, dy, 5 * sc, dh);
            } else {
              const by = dy + (dh / (bars + 1)) * b;
              ctx.fillRect(dx, by - 2.5 * sc, dw, 5 * sc);
            }
          }
          // Glowing lock sigil center
          const cx = dx + dw * 0.5, cy = dy + dh * 0.5;
          ctx.strokeStyle = pal.accent;
          ctx.lineWidth = Math.max(2, 2.6 * sc);
          ctx.beginPath(); ctx.arc(cx, cy, 10 * sc, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = pal.accent;
          ctx.beginPath(); ctx.arc(cx, cy, 4.2 * sc, 0, Math.PI * 2); ctx.fill();
        }

        // 4. Heavy biome-matched jamb piers & beveled arch lintel frame
        ctx.globalAlpha = 1;
        ctx.fillStyle = pal.frameDark;
        ctx.strokeStyle = pal.frameMain;
        ctx.lineWidth = Math.max(1.5, 2.2 * sc);
        if (horiz) {
          ctx.fillRect(dx - jambT, dy - 2, jambT, dh + 4);
          ctx.strokeRect(dx - jambT, dy - 2, jambT, dh + 4);
          ctx.fillRect(dx + dw, dy - 2, jambT, dh + 4);
          ctx.strokeRect(dx + dw, dy - 2, jambT, dh + 4);
          // Beveled stone/steel lintel cap along inner/outer threshold
          ctx.fillStyle = pal.frameMain;
          ctx.fillRect(dx - jambT - 2, d === 0 ? dy : dy + dh - 5 * sc, dw + jambT * 2 + 4, 5 * sc);
          // Twin glowing lantern sconces mounted on jamb piers
          const lY = d === 0 ? (dy + dh - 8 * sc) : (dy + 8 * sc);
          drawLanternSconce(ctx, dx - jambT * 0.5, lY, pal.accent, Math.max(3.5, 5.5 * sc), pulse);
          drawLanternSconce(ctx, dx + dw + jambT * 0.5, lY, pal.accent, Math.max(3.5, 5.5 * sc), pulse);
        } else {
          ctx.fillRect(dx - 2, dy - jambT, dw + 4, jambT);
          ctx.strokeRect(dx - 2, dy - jambT, dw + 4, jambT);
          ctx.fillRect(dx - 2, dy + dh, dw + 4, jambT);
          ctx.strokeRect(dx - 2, dy + dh, dw + 4, jambT);
          ctx.fillStyle = pal.frameMain;
          ctx.fillRect(d === 3 ? dx : dx + dw - 5 * sc, dy - jambT - 2, 5 * sc, dh + jambT * 2 + 4);
          const lX = d === 3 ? (dx + dw - 8 * sc) : (dx + 8 * sc);
          drawLanternSconce(ctx, lX, dy - jambT * 0.5, pal.accent, Math.max(3.5, 5.5 * sc), pulse);
          drawLanternSconce(ctx, lX, dy + dh + jambT * 0.5, pal.accent, Math.max(3.5, 5.5 * sc), pulse);
        }
        ctx.restore();

        if (!pal.locked && nrm) {
          drawThresholdPill(ctx, pal.label, lx, ly, pal.accent, sc, L ? L.fXs : 11);
        }
      }
    }

    A.worldDoorways = { drawRoomDoors: drawRoomDoors };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
