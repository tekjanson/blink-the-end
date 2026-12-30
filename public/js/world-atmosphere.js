(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachWorldAtmosphere = function attachWorldAtmosphere(A) {
    const { ROOM_W, ROOM_H, WALL_T, WALL_DEPTH, ROOM_COMBAT, ROOM_BOSS } = A.content;

    function packForFloor(floorNum) {
      const f = Number(floorNum) || 1;
      if (f <= 2) return "courtyard";
      if (f === 3 || f === 8) return "foundry";
      if (f === 4 || f === 6) return "coolant";
      if (f === 10) return "conservatory";
      return "archives";
    }

    function roomHash(g) {
      const rm = A.engine.curRoom();
      const s = ((g.runSeed || 1337) * 2654435761) ^ ((g.floorNum || 1) * 73856093) ^ ((g.roomX || 0) * 19349663) ^ ((g.roomY || 0) * 83492791) ^ (((rm && rm.type) || 0) * 2971215073);
      return s >>> 0;
    }

    // Draws the grounded Boston architectural North Facade with strict indoor/outdoor coherence (Rows 59 & 60)
    function drawNorthFacade(ctx, g, biome, WX, WY, sxScale, syScale, wy0, W) {
      const pack = (biome && biome.pack) || packForFloor(g.floorNum);
      const envKind = (biome && biome.environment) || (g.floorNum === 1 ? "outdoor" : (g.floorNum === 10 ? "conservatory" : "indoor"));
      const skyVis = (biome && typeof biome.skyVisibility === "number") ? biome.skyVisibility : (envKind === "outdoor" ? 1.0 : (envKind === "conservatory" ? 0.88 : 0.0));
      const wallTop = WY(0);
      const wallBot = WY(WALL_T + WALL_DEPTH);
      const wallH = Math.max(24, wallBot - wallTop);
      const roomLeft = WX(0);
      const roomW = ROOM_W * sxScale;
      const skyImg = A.sprites.get("sky-boston-harbor");
      const wallImg = (biome && biome.wallKey && A.sprites.get(biome.wallKey)) || A.sprites.get("wall-" + pack);

      ctx.save();
      ctx.beginPath();
      ctx.rect(roomLeft, Math.min(wallTop, wy0), roomW, Math.max(wallH, wallBot - wy0) + 4);
      ctx.clip();

      const spanTop = Math.min(wallTop, wy0);
      const spanH = Math.max(wallH, wallBot - spanTop);
      const altFrac = Math.max(0, Math.min(1, ((g.floorNum || 1) - 1) / 9));

      // 1. Sky / exterior backdrop only when visible (outdoor F1, conservatory F10, or recessed indoor slits)
      if (skyVis > 0.01) {
        const sg = ctx.createLinearGradient(0, spanTop, 0, wallBot);
        sg.addColorStop(0, biome.skyTop || "#24303c");
        sg.addColorStop(0.55, biome.skyMid || "#435361");
        sg.addColorStop(1, biome.skyBot || "#8b98a2");
        ctx.fillStyle = sg;
        ctx.fillRect(roomLeft, spanTop, roomW, spanH + 2);

        if (skyImg) {
          // Row 28: keep skyline scale & horizontal phase strictly locked to constant wallH (never spanH)
          const iw = skyImg.naturalWidth || 1536;
          const ih = skyImg.naturalHeight || 320;
          const drawH = Math.max(wallH * 2.0, 180 * syScale);
          const drawW = drawH * (iw / Math.max(1, ih));
          const pxShift = (((g.camX || 0) * 0.12) % drawW + drawW) % drawW;
          const pyShift = altFrac * Math.max(0, drawH - wallH) * 0.35;
          const skyY = Math.min(wy0, wallBot - drawH + pyShift);
          ctx.globalAlpha = envKind === "indoor" ? 0.52 : 0.88;
          for (let ox = roomLeft - pxShift - drawW; ox < roomLeft + roomW + drawW; ox += drawW - 2) {
            ctx.drawImage(skyImg, ox, skyY, drawW, drawH);
          }
          ctx.globalAlpha = 1;
        }
      } else {
        // Fully enclosed interior bulkhead behind wall
        ctx.fillStyle = (biome && biome.parapetCol) || "#181d24";
        ctx.fillRect(roomLeft, spanTop, roomW, spanH + 2);
      }

      // 2. Row 19 & 59/60: Upper parapet (outdoor) vs enclosed interior ceiling beam soffit (indoor)
      if (wallTop > wy0) {
        const parapetCol = (biome && biome.parapetCol) || "#1d222a";
        const corniceCol = (biome && biome.corniceCol) || "#3b434e";
        const overH = wallTop - wy0 + 2;
        ctx.fillStyle = parapetCol;
        ctx.fillRect(roomLeft, wy0, roomW, overH);
        if (envKind === "indoor") {
          // Subtle structural ceiling rafters/truss ribs for unmistakable interior enclosure
          ctx.fillStyle = "rgba(0,0,0,0.32)";
          for (let rx = roomLeft; rx < roomLeft + roomW; rx += 140 * sxScale) {
            ctx.fillRect(rx, wy0, 18 * sxScale, overH);
          }
        } else if (wallImg) {
          const segW = Math.max(260, 560 * sxScale);
          ctx.save();
          ctx.globalAlpha = 0.55;
          for (let ox = roomLeft; ox < roomLeft + roomW; ox += segW) {
            ctx.drawImage(wallImg, ox, wy0 - Math.max(0, wallH - overH), Math.min(segW + 2, roomLeft + roomW - ox), Math.max(wallH, overH));
          }
          ctx.restore();
        }
        ctx.fillStyle = corniceCol;
        ctx.fillRect(roomLeft, wallTop - 4 * syScale, roomW, 6 * syScale);
      }

      // 3. Hand-painted North facade strip tinted per floor (with iron mullions on indoor/conservatory)
      if (wallImg) {
        const segW = Math.max(260, 560 * sxScale);
        for (let ox = roomLeft; ox < roomLeft + roomW; ox += segW) {
          ctx.drawImage(wallImg, ox, wallTop, Math.min(segW + 2, roomLeft + roomW - ox), wallH);
        }
      } else {
        ctx.fillStyle = (biome && biome.wallColor) || "#262c36";
        ctx.fillRect(roomLeft, wallTop, roomW, wallH);
      }
      if (biome && biome.wallTint) {
        ctx.fillStyle = biome.wallTint;
        ctx.fillRect(roomLeft, wallTop, roomW, wallH);
      }
      if (envKind === "indoor" && skyVis < 0.25) {
        // Interior mullion bars / bulkhead lintel so windows feel recessed inside the tower
        ctx.fillStyle = (biome && biome.wallColor) || "#1a222b";
        ctx.globalAlpha = 0.72;
        ctx.fillRect(roomLeft, wallTop, roomW, wallH * 0.22);
        ctx.globalAlpha = 1;
        ctx.fillStyle = (biome && biome.corniceCol) || "#4a5d6e";
        ctx.fillRect(roomLeft, wallTop + wallH * 0.22, roomW, Math.max(2, 3 * syScale));
      } else if (envKind === "conservatory") {
        ctx.strokeStyle = "rgba(220,232,216,0.45)";
        ctx.lineWidth = Math.max(1.5, 2.2 * sxScale);
        for (let ox = roomLeft; ox < roomLeft + roomW; ox += 120 * sxScale) {
          ctx.beginPath(); ctx.moveTo(ox, wallTop); ctx.lineTo(ox, wallBot); ctx.stroke();
        }
      }

      // Subtle grounded cornice shadow where wall meets walkable floor
      const cg = ctx.createLinearGradient(0, wallBot - 6 * syScale, 0, wallBot + 16 * syScale);
      cg.addColorStop(0, "rgba(8,10,16,0.58)");
      cg.addColorStop(1, "rgba(8,10,16,0)");
      ctx.fillStyle = cg;
      ctx.fillRect(roomLeft, wallBot - 6 * syScale, roomW, 22 * syScale);
      ctx.restore();
    }

    // Draws grounded structural steel I-beam / stone pier supports under elevated catwalks & mezzanines (NO floating sky-islands!)
    function drawPlatformSupports(ctx, pl, zBase, P3, sc, pack) {
      if (!pl || zBase <= 4) return;
      const colMain = pack === "archives" ? "#3b3530" : (pack === "conservatory" ? "#2f3d36" : (pack === "coolant" ? "#324552" : "#2e2c2b"));
      const colEdge = pack === "conservatory" ? "#6c8776" : (pack === "foundry" ? "#8b5c3e" : "#5a636e");
      const anchors = [[0.14, 0.90], [0.86, 0.90], [0.14, 0.16], [0.86, 0.16]];
      ctx.save();
      for (let i = 0; i < anchors.length; i += 1) {
        const ax = pl.x + pl.w * anchors[i][0];
        const ay = pl.y + pl.h * anchors[i][1];
        const topP = P3(ax, ay, zBase);
        const botP = P3(ax, ay, 0);
        const pw = (i < 2 ? 12 : 9) * sc;
        ctx.fillStyle = colMain;
        ctx.strokeStyle = colEdge;
        ctx.lineWidth = Math.max(1, 1.4 * sc);
        ctx.fillRect(topP[0] - pw * 0.5, topP[1], pw, Math.max(4, botP[1] - topP[1]));
        ctx.strokeRect(topP[0] - pw * 0.5, topP[1], pw, Math.max(4, botP[1] - topP[1]));
        // Footing base plate resting solidly on the floor
        ctx.fillStyle = "#181d26";
        ctx.fillRect(botP[0] - pw * 0.85, botP[1] - 3 * sc, pw * 1.7, 6 * sc);
      }
      // Diagonal structural truss cross-brace between front piers
      const fLTop = P3(pl.x + pl.w * 0.14, pl.y + pl.h * 0.90, zBase);
      const fRBot = P3(pl.x + pl.w * 0.86, pl.y + pl.h * 0.90, 0);
      const fRTop = P3(pl.x + pl.w * 0.86, pl.y + pl.h * 0.90, zBase);
      const fLBot = P3(pl.x + pl.w * 0.14, pl.y + pl.h * 0.90, 0);
      ctx.strokeStyle = "rgba(90,99,110,0.45)";
      ctx.lineWidth = Math.max(1.2, 2.0 * sc);
      ctx.beginPath();
      ctx.moveTo(fLTop[0], fLTop[1]); ctx.lineTo(fRBot[0], fRBot[1]);
      ctx.moveTo(fRTop[0], fRTop[1]); ctx.lineTo(fLBot[0], fLBot[1]);
      ctx.stroke();
      ctx.restore();
    }

    // Row 58: Rare environmental storytelling vignettes (cached on rm so inspecting never swaps props mid-room)
    function getRoomVignettes(g, rm) {
      if (!rm) return [];
      if (A.engine && typeof A.engine.getRoomVignettesCached === "function") {
        return A.engine.getRoomVignettesCached(rm);
      }
      if (Array.isArray(rm._vignettes)) return rm._vignettes;
      if (A.content && typeof A.content.computeRoomVignettes === "function") {
        const snap = Array.isArray(g.floorInspectedSnapshot) ? g.floorInspectedSnapshot : [];
        rm._vignettes = A.content.computeRoomVignettes(g.runSeed, g.floorNum, g.roomX, g.roomY, rm.type, { inspectedKeys: snap });
        return rm._vignettes;
      }
      return [];
    }

    function drawRoomVignettes(ctx, g, rm, WX, WY, sc) {
      const list = getRoomVignettes(g, rm);
      const inspected = (g.progression && Array.isArray(g.progression.vignettesInspected)) ? g.progression.vignettesInspected : [];
      for (let i = 0; i < list.length; i += 1) {
        const v = list[i];
        const sx = WX(v.x), sy = WY(v.y);
        const dw = (v.w || 112) * sc;
        const dPlayer = Math.hypot((g.px || 0) - v.x, (g.py || 0) - v.y);
        // Row 54 & 84: subtle warm amber inspection ring under nearby uninspected props in cleared rooms
        if (rm && rm.cleared && dPlayer < 190) {
          const isInspectedHere = Boolean(v.inspected || (rm._inspectedVignettes && rm._inspectedVignettes[v.key]));
          const isSeen = inspected.indexOf(v.key) >= 0;
          const pulse = 0.5 + 0.5 * Math.sin((g.time || 0) * 4.5);
          ctx.save();
          ctx.strokeStyle = isInspectedHere
            ? "rgba(148,163,184,0.20)"
            : (isSeen ? "rgba(148,163,184,0.34)" : ("rgba(217,155,82," + (0.38 + pulse * 0.42).toFixed(2) + ")"));
          ctx.lineWidth = Math.max(1.5, 2.2 * sc);
          ctx.beginPath();
          ctx.ellipse(sx, sy + 6 * sc, dw * 0.52, 13 * sc, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        if (A.worldFloorCraft && A.worldFloorCraft.drawBookVignetteProp) {
          A.worldFloorCraft.drawBookVignetteProp(ctx, v, sx, sy, sc, A.sprites);
        } else {
          const img = A.sprites.get(v.spriteKey || v.key);
          if (!img) continue;
          const dh = dw * ((img.naturalHeight || 1) / Math.max(1, img.naturalWidth || 1));
          ctx.save();
          ctx.translate(sx, sy);
          if (v.flip) ctx.scale(-1, 1);
          ctx.globalAlpha = 0.92;
          ctx.drawImage(img, -dw * 0.5, -dh * 0.86, dw, dh);
          ctx.restore();
        }
      }
    }

    // Grounded per-floor weather & interior atmosphere (Row 60: rain ONLY on outdoor F1!)
    function drawAtmosphereOverlay(ctx, g, biome, wy0, W, H, sc) {
      const mode = (biome && biome.atmosphere) || (g.floorNum === 1 ? "rain" : "transit-draft");
      const t = g.time || 0;
      const vh = Math.max(120, H - wy0);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, wy0, W, vh);
      ctx.clip();

      if (mode === "rain" || mode === "rain-leaves") {
        ctx.strokeStyle = "rgba(186,210,224,0.16)";
        ctx.lineWidth = Math.max(1, 1.1 * sc);
        for (let i = 0; i < 24; i += 1) {
          const rx = ((i * 197 + t * 210) % (W + 120)) - 60;
          const ry = wy0 + (((i * 113 + t * 540) % (vh + 60)) - 30);
          ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 8 * sc, ry + 26 * sc); ctx.stroke();
        }
        if (mode === "rain-leaves") {
          for (let li = 0; li < 9; li += 1) {
            const lx = ((li * 183 + t * 38 + Math.sin(t * 1.4 + li) * 24) % (W + 60)) - 30;
            const ly = wy0 + ((li * 97 + t * 28) % Math.max(60, vh));
            ctx.fillStyle = li % 2 === 0 ? "rgba(217,119,48,0.48)" : "rgba(202,158,62,0.42)";
            ctx.beginPath(); ctx.ellipse(lx, ly, 4.5 * sc, 2.2 * sc, t * 0.9 + li, 0, Math.PI * 2); ctx.fill();
          }
        }
      } else if (mode === "transit-draft") {
        // Horizontal indoor overpass breeze streaks
        ctx.strokeStyle = "rgba(184,210,232,0.12)";
        ctx.lineWidth = Math.max(1, 1.2 * sc);
        for (let i = 0; i < 12; i += 1) {
          const tx = ((i * 211 + t * 185) % (W + 160)) - 80;
          const ty = wy0 + ((i * 89 + 40) % Math.max(80, vh - 40));
          ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + 44 * sc, ty); ctx.stroke();
        }
      } else if (mode === "cryo-mist") {
        for (let m = 0; m < 4; m += 1) {
          const phase = (t * 0.42 + m * 0.25) % 1;
          const mx = W * (0.15 + m * 0.24) + Math.sin(t + m) * 16;
          const my = wy0 + 30 + phase * 110 * sc;
          const mr = (30 + phase * 55) * sc;
          ctx.fillStyle = "rgba(210,235,244," + ((1 - phase) * 0.09).toFixed(3) + ")";
          ctx.beginPath(); ctx.ellipse(mx, my, mr * 1.4, mr * 0.55, 0, 0, Math.PI * 2); ctx.fill();
        }
      } else if (mode === "arc-sparks") {
        ctx.fillStyle = "rgba(125,211,252,0.52)";
        for (let i = 0; i < 10; i += 1) {
          if (Math.sin(t * 9 + i * 2.1) < 0.72) continue;
          const sx = ((i * 193 + 90) % W);
          const sy = wy0 + ((i * 131 + 60) % Math.max(80, vh - 80));
          ctx.fillRect(sx, sy, 4 * sc, 2 * sc);
        }
      } else if (mode === "library-sunbeams" || mode === "conservatory-sun") {
        ctx.globalCompositeOperation = "lighter";
        for (let b = 0; b < 3; b += 1) {
          const bx = W * (0.20 + b * 0.30) + Math.sin(t * 0.3 + b) * 14 * sc;
          const grad = ctx.createLinearGradient(bx, wy0, bx + 110 * sc, wy0 + vh * 0.78);
          grad.addColorStop(0, mode === "conservatory-sun" ? "rgba(251,226,158,0.14)" : "rgba(232,199,138,0.10)");
          grad.addColorStop(1, "rgba(232,199,138,0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(bx - 36 * sc, wy0); ctx.lineTo(bx + 42 * sc, wy0);
          ctx.lineTo(bx + 190 * sc, wy0 + vh * 0.85); ctx.lineTo(bx + 70 * sc, wy0 + vh * 0.85);
          ctx.closePath(); ctx.fill();
        }
        ctx.globalCompositeOperation = "source-over";
      } else if (mode === "foundry-ash" || mode === "foundry-snow" || mode === "reactor-embers" || mode === "reactor-turbines") {
        const isReactor = mode === "reactor-embers" || mode === "reactor-turbines";
        if (mode === "reactor-turbines") {
          // Ch. 23: colossal slow sweeping gold cooling-fin shadow bands
          ctx.fillStyle = "rgba(24,10,4,0.14)";
          for (let tb = 0; tb < 3; tb += 1) {
            const tx = ((t * 42 + tb * W * 0.42) % (W * 1.4)) - W * 0.2;
            ctx.beginPath(); ctx.moveTo(tx, wy0); ctx.lineTo(tx + 95 * sc, wy0);
            ctx.lineTo(tx - 65 * sc, wy0 + vh); ctx.lineTo(tx - 160 * sc, wy0 + vh); ctx.closePath(); ctx.fill();
          }
        }
        ctx.fillStyle = isReactor ? "rgba(244,162,78,0.48)" : (mode === "foundry-snow" ? "rgba(236,244,252,0.46)" : "rgba(228,220,210,0.32)");
        for (let i = 0; i < 16; i += 1) {
          const fx = ((i * 173 + Math.sin(t + i) * 28 + W) % W);
          const fy = isReactor
            ? wy0 + vh - ((i * 97 + t * 55) % vh)
            : wy0 + ((i * 97 + t * (mode === "foundry-snow" ? 32 : 44)) % vh);
          ctx.beginPath(); ctx.arc(fx, fy, (isReactor ? 2.2 : (mode === "foundry-snow" ? 2.1 : 1.7)) * sc, 0, Math.PI * 2); ctx.fill();
        }
      } else if (mode === "starlight-dust" || mode === "vault-haze" || mode === "vault-strobe") {
        if (mode === "vault-strobe") {
          const pulse = 0.04 + 0.07 * Math.max(0, Math.sin(t * 2.2));
          ctx.fillStyle = "rgba(190,42,56," + pulse.toFixed(3) + ")";
          ctx.fillRect(0, wy0, W, 18 * sc);
          ctx.fillRect(0, wy0 + vh - 12 * sc, W, 12 * sc);
        }
        ctx.fillStyle = mode === "starlight-dust" ? "rgba(226,220,255,0.28)" : "rgba(220,160,148,0.18)";
        for (let i = 0; i < 14; i += 1) {
          const fx = ((i * 157 + t * 14) % W);
          const fy = wy0 + ((i * 83 + Math.sin(t * 0.6 + i) * 18 + vh) % vh);
          ctx.beginPath(); ctx.arc(fx, fy, 1.8 * sc, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Subtle atmospheric room-edge framing vignette (keeps center bright and legible)
      const vg = ctx.createRadialGradient(W * 0.5, wy0 + vh * 0.52, Math.min(W, vh) * 0.34, W * 0.5, wy0 + vh * 0.52, Math.max(W, vh) * 0.72);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(6,8,14,0.34)");
      ctx.fillStyle = vg;
      ctx.fillRect(0, wy0, W, vh);
      ctx.restore();
    }

    A.worldAtmo = {
      packForFloor: packForFloor,
      drawNorthFacade: drawNorthFacade,
      drawPlatformSupports: drawPlatformSupports,
      getRoomVignettes: getRoomVignettes,
      drawRoomVignettes: drawRoomVignettes,
      drawAtmosphereOverlay: drawAtmosphereOverlay,
    };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
