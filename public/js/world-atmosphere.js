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

    // Draws the grounded Boston architectural North Facade with foggy harbor skyline strictly behind open window arches
    function drawNorthFacade(ctx, g, biome, WX, WY, sxScale, syScale, wy0, W) {
      const pack = (biome && biome.pack) || packForFloor(g.floorNum);
      const wallTop = WY(0);
      const wallBot = WY(WALL_T + WALL_DEPTH);
      const wallH = Math.max(24, wallBot - wallTop);
      const roomLeft = WX(0);
      const roomW = ROOM_W * sxScale;
      const skyImg = A.sprites.get("sky-boston-harbor");
      const wallImg = A.sprites.get("wall-" + pack);

      ctx.save();
      ctx.beginPath();
      ctx.rect(roomLeft, Math.min(wallTop, wy0), roomW, Math.max(wallH, wallBot - wy0) + 4);
      ctx.clip();

      // 1. Real distant Boston horizon shifted upward in altitude as floorNum climbs F1 -> F10
      const spanTop = Math.min(wallTop, wy0);
      const spanH = Math.max(wallH, wallBot - spanTop);
      const altFrac = Math.max(0, Math.min(1, ((g.floorNum || 1) - 1) / 9));
      const sg = ctx.createLinearGradient(0, spanTop, 0, wallBot);
      sg.addColorStop(0, biome.skyTop || "#24303c");
      sg.addColorStop(0.55, biome.skyMid || "#435361");
      sg.addColorStop(1, biome.skyBot || "#8b98a2");
      ctx.fillStyle = sg;
      ctx.fillRect(roomLeft, spanTop, roomW, spanH + 2);

      if (skyImg) {
        // Row 28: keep skyline scale & horizontal phase strictly locked to constant wallH (never spanH)
        // so jumping/double-jumping never zooms or zips the city skyline sideways!
        const iw = skyImg.naturalWidth || 1536;
        const ih = skyImg.naturalHeight || 320;
        const drawH = Math.max(wallH * 2.0, 180 * syScale);
        const drawW = drawH * (iw / Math.max(1, ih));
        const pxShift = (((g.camX || 0) * 0.12) % drawW + drawW) % drawW;
        const pyShift = altFrac * Math.max(0, drawH - wallH) * 0.35;
        const skyY = Math.min(wy0, wallBot - drawH + pyShift);
        for (let ox = roomLeft - pxShift - drawW; ox < roomLeft + roomW + drawW; ox += drawW - 2) {
          ctx.globalAlpha = 0.88;
          ctx.drawImage(skyImg, ox, skyY, drawW, drawH);
        }
        ctx.globalAlpha = 1;
      }

      // 2. Row 19: Continuous upper parapet masonry band fills wy0..wallTop when jumping/double-jumping
      if (wallTop > wy0) {
        const parapetCol = pack === "archives" ? "#26211e" : (pack === "conservatory" ? "#1e2a24" : (pack === "coolant" ? "#1c2832" : (pack === "foundry" ? "#241d1a" : "#1d222a")));
        const corniceCol = pack === "conservatory" ? "#4e6b59" : (pack === "foundry" ? "#6b4731" : "#3b434e");
        const overH = wallTop - wy0 + 2;
        ctx.fillStyle = parapetCol;
        ctx.fillRect(roomLeft, wy0, roomW, overH);
        if (wallImg) {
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

      // 3. Hand-painted North architectural facade strip (windows/arches cut transparent so skyline shows through!)
      if (wallImg) {
        const segW = Math.max(260, 560 * sxScale);
        for (let ox = roomLeft; ox < roomLeft + roomW; ox += segW) {
          ctx.drawImage(wallImg, ox, wallTop, Math.min(segW + 2, roomLeft + roomW - ox), wallH);
        }
      } else {
        ctx.fillStyle = "#262c36";
        ctx.fillRect(roomLeft, wallTop, roomW, wallH);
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

    // Human Restraint Budget: MAX 1-2 quiet perimeter environmental storytelling vignettes per combat room
    function getRoomVignettes(g, rm) {
      if (!rm || rm.type === ROOM_BOSS) {
        if (g.floorNum === 10) {
          return [
            { key: "vignette-tomato-planter", x: 340, y: 215, w: 128 },
            { key: "vignette-tomato-planter", x: ROOM_W - 340, y: 215, w: 128, flip: true },
          ];
        }
        return [];
      }
      if (rm.type !== ROOM_COMBAT && rm.type !== 1) return [];
      const h = roomHash(g);
      const pack = packForFloor(g.floorNum);
      const pool = {
        courtyard: ["vignette-curbbot", "vignette-mbta-sign"],
        foundry: ["vignette-welding-arm", "vignette-mbta-sign"],
        coolant: ["vignette-curbbot", "vignette-welding-arm"],
        archives: ["vignette-train-vitrine", "vignette-mbta-sign"],
        conservatory: ["vignette-tomato-planter"],
      };
      const candidates = pool[pack] || ["vignette-curbbot"];
      const count = 1 + (h % 2); // strictly 1 or 2
      // Row 23: inset cleanly from walls/doors so props never clip behind wall art
      const spots = [
        { x: WALL_T + 168, y: WALL_T + WALL_DEPTH + 72 },
        { x: ROOM_W - WALL_T - 168, y: WALL_T + WALL_DEPTH + 72 },
        { x: WALL_T + 168, y: ROOM_H - WALL_T - 72 },
        { x: ROOM_W - WALL_T - 168, y: ROOM_H - WALL_T - 72 },
      ];
      // Row 23: never horizontally mirror signs or text-bearing storytelling art
      const NO_FLIP_VIGNETTES = new Set(["vignette-mbta-sign", "vignette-train-vitrine", "vignette-curbbot"]);
      const out = [];
      for (let i = 0; i < count; i += 1) {
        const key = candidates[(h + i) % candidates.length];
        const sp = spots[(h + i * 2) % spots.length];
        const allowFlip = !NO_FLIP_VIGNETTES.has(key);
        out.push({ key: key, x: sp.x, y: sp.y, w: key === "vignette-mbta-sign" ? 112 : 124, flip: allowFlip && (((h >> i) & 1) === 1) });
      }
      return out;
    }

    function drawRoomVignettes(ctx, g, rm, WX, WY, sc) {
      const list = getRoomVignettes(g, rm);
      for (let i = 0; i < list.length; i += 1) {
        const v = list[i];
        const img = A.sprites.get(v.key);
        if (!img) continue;
        const sx = WX(v.x), sy = WY(v.y);
        const aspect = (img.naturalHeight || 1) / Math.max(1, img.naturalWidth || 1);
        const dw = v.w * sc;
        const dh = dw * aspect;
        ctx.save();
        // Ground contact shadow
        ctx.fillStyle = "rgba(8,10,16,0.34)";
        ctx.beginPath();
        ctx.ellipse(sx, sy + 6 * sc, dw * 0.44, 10 * sc, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(sx, sy);
        if (v.flip) ctx.scale(-1, 1);
        ctx.globalAlpha = 0.92;
        ctx.drawImage(img, -dw * 0.5, -dh * 0.86, dw, dh);
        ctx.restore();
      }
    }

    // Grounded Boston weather, skylight shafts, warm practical pools & vignette
    function drawAtmosphereOverlay(ctx, g, biome, wy0, W, H, sc) {
      const pack = (biome && biome.pack) || packForFloor(g.floorNum);
      const t = g.time || 0;
      const vh = Math.max(120, H - wy0);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, wy0, W, vh);
      ctx.clip();

      if (pack === "courtyard" || pack === "conservatory") {
        // Soft Atlantic rain drizzle
        ctx.strokeStyle = pack === "conservatory" ? "rgba(235,244,230,0.13)" : "rgba(186,210,224,0.16)";
        ctx.lineWidth = Math.max(1, 1.1 * sc);
        for (let i = 0; i < 24; i += 1) {
          const rx = ((i * 197 + t * 210) % (W + 120)) - 60;
          const ry = wy0 + (((i * 113 + t * 540) % (vh + 60)) - 30);
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 8 * sc, ry + 26 * sc);
          ctx.stroke();
        }
        // Subtle puddle ripples
        ctx.strokeStyle = "rgba(210,228,238,0.14)";
        for (let p = 0; p < 4; p += 1) {
          const ph = (t * 0.9 + p * 0.37) % 1;
          const px = ((p * 371 + 140) % W);
          const py = wy0 + 120 + ((p * 179) % Math.max(60, vh - 180));
          ctx.beginPath();
          ctx.ellipse(px, py, (6 + ph * 20) * sc, (2 + ph * 7) * sc, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      if (pack === "archives" || pack === "conservatory") {
        // Diagonal warm afternoon skylight sun shafts cutting across dust
        ctx.globalCompositeOperation = "lighter";
        for (let b = 0; b < 3; b += 1) {
          const bx = W * (0.20 + b * 0.30) + Math.sin(t * 0.3 + b) * 14 * sc;
          const grad = ctx.createLinearGradient(bx, wy0, bx + 110 * sc, wy0 + vh * 0.78);
          grad.addColorStop(0, pack === "conservatory" ? "rgba(251,226,158,0.14)" : "rgba(232,199,138,0.10)");
          grad.addColorStop(1, "rgba(232,199,138,0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(bx - 36 * sc, wy0);
          ctx.lineTo(bx + 42 * sc, wy0);
          ctx.lineTo(bx + 190 * sc, wy0 + vh * 0.85);
          ctx.lineTo(bx + 70 * sc, wy0 + vh * 0.85);
          ctx.closePath();
          ctx.fill();
        }
        ctx.globalCompositeOperation = "source-over";
      }

      if (pack === "coolant") {
        // Cold vapor mist puffs near the North wall pipes
        for (let m = 0; m < 4; m += 1) {
          const phase = (t * 0.42 + m * 0.25) % 1;
          const mx = W * (0.15 + m * 0.24) + Math.sin(t + m) * 16;
          const my = wy0 + 30 + phase * 110 * sc;
          const mr = (30 + phase * 55) * sc;
          ctx.fillStyle = "rgba(210,235,244," + ((1 - phase) * 0.08).toFixed(3) + ")";
          ctx.beginPath();
          ctx.ellipse(mx, my, mr * 1.4, mr * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (pack === "foundry") {
        // Rising embers on Floor 8 Reactor, soft snow flurries on Floor 3 Foundry
        const isReactor = g.floorNum === 8;
        ctx.fillStyle = isReactor ? "rgba(244,162,78,0.45)" : "rgba(228,236,242,0.34)";
        for (let i = 0; i < 16; i += 1) {
          const fx = ((i * 173 + Math.sin(t + i) * 28 + W) % W);
          const fy = isReactor
            ? wy0 + vh - ((i * 97 + t * 55) % vh)
            : wy0 + ((i * 97 + t * 44) % vh);
          ctx.beginPath();
          ctx.arc(fx, fy, (isReactor ? 2.1 : 1.8) * sc, 0, Math.PI * 2);
          ctx.fill();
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
