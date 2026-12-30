(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // Row 56: Boston x Bastion-craft biome-canonical props, platforms, columns, crates & jump puzzles.
  // WebView 74 safe: zero roundRect(), zero optional chaining/nullish coalescing.
  const PACK_STYLES = {
    courtyard: {
      topGlaze: "rgba(58,66,74,0.44)", metalA: "#4c545c", metalB: "#2b3036",
      trim: "#b89b6e", rail: "#8f7a56", rivet: "#c9beaa", vent: "#d99b52",
      colA: "#6e3d33", colB: "#47251e", colTrim: "#9e9284", accent: "#6d8c66",
      woodA: "#8b6342", woodB: "#5a3d27", crateTag: "MBTA",
    },
    foundry: {
      topGlaze: "rgba(68,48,38,0.46)", metalA: "#4c433e", metalB: "#28221e",
      trim: "#c97a4b", rail: "#8a5a3a", rivet: "#d1b39a", vent: "#e09f3e",
      colA: "#4a433e", colB: "#292421", colTrim: "#b87a4e", accent: "#d97706",
      woodA: "#7b5336", woodB: "#4d311f", crateTag: "UTIL",
    },
    coolant: {
      topGlaze: "rgba(42,72,88,0.44)", metalA: "#3c5464", metalB: "#1e2e3a",
      trim: "#9ec4cf", rail: "#648a96", rivet: "#dbeff2", vent: "#7ec4cf",
      colA: "#4a6c7a", colB: "#273d47", colTrim: "#c0dbe0", accent: "#67e8f9",
      woodA: "#706658", woodB: "#453e35", crateTag: "MGH",
    },
    archives: {
      topGlaze: "rgba(74,60,48,0.44)", metalA: "#625344", metalB: "#362d25",
      trim: "#d1a666", rail: "#9e7c48", rivet: "#efe1c2", vent: "#d99b52",
      colA: "#8c8273", colB: "#5e564b", colTrim: "#d1b98e", accent: "#b89b6a",
      woodA: "#825b38", woodB: "#523720", crateTag: "BPL",
    },
    conservatory: {
      topGlaze: "rgba(56,78,60,0.42)", metalA: "#4f6354", metalB: "#2c3830",
      trim: "#b8c7b0", rail: "#7c947d", rivet: "#e6ebe0", vent: "#9ec494",
      colA: "#b2baaf", colB: "#768074", colTrim: "#d4d9cf", accent: "#6d996e",
      woodA: "#8e6b46", woodB: "#5c4329", crateTag: "SEED",
    },
  };

  function getPackStyle(pack) {
    return PACK_STYLES[pack] || PACK_STYLES.courtyard;
  }

  root.BlinkClient.attachWorldBookProps = function attachWorldBookProps(A) {
    const platCache = new Map();
    const pillarCache = new Map();
    const crateCache = new Map();

    function makeCanvas(w, h) {
      if (typeof document === "undefined") return null;
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      return c;
    }

    function buildBookPlatformTextures(biomeKey, pack, floorImg, tier, accentColor, trimColor) {
      const pName = pack || "courtyard";
      const t = Math.max(0, Math.min(2, tier || 0));
      const ck = String(biomeKey || "f1") + "::" + pName + "::t" + String(t) + "::" + (floorImg ? "img" : "no");
      if (platCache.has(ck)) return platCache.get(ck);
      const st = getPackStyle(pName);

      // 1. Top Deck composited over painted floor-<pack>
      const top = makeCanvas(256, 256);
      if (top) {
        const cx = top.getContext("2d");
        if (cx) {
          if (floorImg) {
            cx.drawImage(floorImg, 0, 0, 256, 256);
          } else {
            cx.fillStyle = st.metalA;
            cx.fillRect(0, 0, 256, 256);
          }
          cx.fillStyle = st.topGlaze;
          cx.fillRect(0, 0, 256, 256);
          // Timber/iron planking seam lines matching Bastion-craft Boston walkways
          cx.strokeStyle = "rgba(18,14,12,0.34)";
          cx.lineWidth = 2;
          for (let y = 32; y < 256; y += 32) {
            cx.beginPath(); cx.moveTo(0, y); cx.lineTo(256, y); cx.stroke();
          }
          // Inner weathered brass edge frame
          cx.strokeStyle = "rgba(20,16,12,0.52)";
          cx.lineWidth = 10;
          cx.strokeRect(8, 8, 240, 240);
          cx.strokeStyle = trimColor || st.trim;
          cx.globalAlpha = 0.72;
          cx.lineWidth = 3;
          cx.strokeRect(12, 12, 232, 232);
          cx.globalAlpha = 1;
          // Subtle warm daylight sheen
          const sg = cx.createLinearGradient(0, 0, 256, 256);
          sg.addColorStop(0, "rgba(255,244,218,0.16)");
          sg.addColorStop(0.5, "rgba(255,244,218,0.02)");
          sg.addColorStop(1, "rgba(10,12,18,0.22)");
          cx.fillStyle = sg;
          cx.fillRect(0, 0, 256, 256);
          // Corner bolt plates
          const bolts = [[22, 22], [234, 22], [22, 234], [234, 234]];
          for (let i = 0; i < bolts.length; i += 1) {
            const bx = bolts[i][0], by = bolts[i][1];
            cx.fillStyle = "#1a1612";
            cx.fillRect(bx - 6, by - 6, 12, 12);
            cx.fillStyle = st.rivet;
            cx.beginPath(); cx.arc(bx, by, 3.2, 0, Math.PI * 2); cx.fill();
          }
        }
      }

      // 2. Front riveted masonry/iron girder fascia with weathered brass cornice
      const front = makeCanvas(256, 64);
      if (front) {
        const cx = front.getContext("2d");
        if (cx) {
          const fg = cx.createLinearGradient(0, 0, 0, 64);
          fg.addColorStop(0, st.metalA);
          fg.addColorStop(0.6, st.metalB);
          fg.addColorStop(1, "#110f0d");
          cx.fillStyle = fg;
          cx.fillRect(0, 0, 256, 64);
          cx.fillStyle = st.trim;
          cx.globalAlpha = 0.84;
          cx.fillRect(0, 0, 256, 5);
          cx.globalAlpha = 1;
          // Recessed arched/truss girder bays
          for (let x = 16; x < 248; x += 64) {
            cx.fillStyle = "rgba(0,0,0,0.34)";
            cx.fillRect(x, 14, 48, 36);
            cx.strokeStyle = st.rail;
            cx.lineWidth = 2;
            cx.beginPath();
            cx.moveTo(x, 14); cx.lineTo(x + 48, 50);
            cx.moveTo(x + 48, 14); cx.lineTo(x, 50);
            cx.stroke();
          }
          // Vertical seam ribs + rivets
          for (let x = 0; x <= 256; x += 64) {
            cx.fillStyle = "rgba(255,244,218,0.12)";
            cx.fillRect(x + 2, 6, 4, 52);
            cx.fillStyle = st.rivet;
            cx.beginPath(); cx.arc(x + 8, 14, 2, 0, Math.PI * 2); cx.fill();
            cx.beginPath(); cx.arc(x + 8, 50, 2, 0, Math.PI * 2); cx.fill();
          }
          cx.fillStyle = "#1f1b17";
          cx.fillRect(0, 56, 256, 8);
        }
      }

      // 3. Side bulkhead
      const side = makeCanvas(128, 64);
      if (side) {
        const cx = side.getContext("2d");
        if (cx) {
          const sg = cx.createLinearGradient(0, 0, 0, 64);
          sg.addColorStop(0, st.metalB);
          sg.addColorStop(1, "#0d0b0a");
          cx.fillStyle = sg;
          cx.fillRect(0, 0, 128, 64);
          cx.fillStyle = st.trim;
          cx.globalAlpha = 0.65;
          cx.fillRect(0, 0, 128, 4);
          cx.globalAlpha = 1;
          cx.strokeStyle = "rgba(209,185,142,0.28)";
          cx.lineWidth = 2;
          cx.strokeRect(8, 10, 112, 44);
        }
      }

      const res = { top: top, front: front, side: side };
      void accentColor;
      if (res.top && res.front && res.side) platCache.set(ck, res);
      return res;
    }

    function buildBookPillarTextures(biomeKey, pack, accentColor) {
      const pName = pack || "courtyard";
      const ck = String(biomeKey || "f1") + "::" + pName;
      if (pillarCache.has(ck)) return pillarCache.get(ck);
      const st = getPackStyle(pName);

      const top = makeCanvas(96, 96);
      if (top) {
        const cx = top.getContext("2d");
        if (cx) {
          cx.fillStyle = st.colTrim;
          cx.fillRect(0, 0, 96, 96);
          cx.fillStyle = st.colA;
          cx.fillRect(10, 10, 76, 76);
          cx.strokeStyle = "#211914";
          cx.lineWidth = 4;
          cx.strokeRect(4, 4, 88, 88);
          cx.strokeStyle = "rgba(255,244,218,0.28)";
          cx.lineWidth = 2;
          cx.strokeRect(14, 14, 68, 68);
        }
      }

      const front = makeCanvas(96, 128);
      if (front) {
        const cx = front.getContext("2d");
        if (cx) {
          const pg = cx.createLinearGradient(0, 0, 96, 0);
          pg.addColorStop(0, st.colB);
          pg.addColorStop(0.45, st.colA);
          pg.addColorStop(1, st.colB);
          cx.fillStyle = pg;
          cx.fillRect(0, 0, 96, 128);
          // Architectural capital & plinth base
          cx.fillStyle = st.colTrim;
          cx.fillRect(0, 0, 96, 14);
          cx.fillRect(0, 112, 96, 16);
          cx.fillStyle = "#1f1915";
          cx.fillRect(0, 14, 96, 3);
          cx.fillRect(0, 110, 96, 3);

          if (pName === "courtyard") {
            // Red-brick courses + creeping ivy strand
            cx.strokeStyle = "rgba(32,20,16,0.45)";
            cx.lineWidth = 1.6;
            for (let y = 26; y < 108; y += 14) {
              cx.beginPath(); cx.moveTo(0, y); cx.lineTo(96, y); cx.stroke();
              const off = ((y / 14) % 2) * 18;
              for (let x = off; x < 96; x += 36) {
                cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x, y + 14); cx.stroke();
              }
            }
            cx.fillStyle = st.accent;
            for (let i = 0; i < 6; i += 1) {
              cx.beginPath(); cx.ellipse(18 + i * 11, 24 + i * 13, 8, 4.5, 0.4, 0, Math.PI * 2); cx.fill();
            }
          } else if (pName === "foundry") {
            // Cast-iron I-beam ribs + bolts
            cx.fillStyle = "#1a1715";
            cx.fillRect(10, 18, 8, 92);
            cx.fillRect(78, 18, 8, 92);
            cx.fillStyle = st.colTrim;
            for (let y = 26; y < 106; y += 20) {
              cx.beginPath(); cx.arc(28, y, 2.6, 0, Math.PI * 2); cx.fill();
              cx.beginPath(); cx.arc(68, y, 2.6, 0, Math.PI * 2); cx.fill();
            }
          } else if (pName === "coolant") {
            // Frosted cryo-pipe manifold + brass pressure dial
            cx.fillStyle = "#2b4957";
            cx.fillRect(18, 18, 16, 92);
            cx.fillRect(62, 18, 16, 92);
            cx.fillStyle = "#c9e2e8";
            cx.fillRect(18, 42, 16, 6);
            cx.fillRect(62, 74, 16, 6);
            cx.fillStyle = "#d99b52";
            cx.beginPath(); cx.arc(48, 56, 13, 0, Math.PI * 2); cx.fill();
            cx.fillStyle = "#f2efe4";
            cx.beginPath(); cx.arc(48, 56, 9.5, 0, Math.PI * 2); cx.fill();
            cx.strokeStyle = "#991b1b"; cx.lineWidth = 2;
            cx.beginPath(); cx.moveTo(48, 56); cx.lineTo(54, 50); cx.stroke();
          } else if (pName === "archives") {
            // Fluted limestone pilaster + small bronze plaque
            cx.strokeStyle = "rgba(38,32,26,0.34)"; cx.lineWidth = 3;
            for (let x = 20; x <= 76; x += 18) {
              cx.beginPath(); cx.moveTo(x, 20); cx.lineTo(x, 106); cx.stroke();
            }
            cx.fillStyle = "#9e7c48";
            cx.fillRect(28, 48, 40, 22);
            cx.strokeStyle = "#3a2a14"; cx.lineWidth = 1.5;
            cx.strokeRect(28, 48, 40, 22);
          } else {
            // Conservatory ironwork column + warm vines
            cx.strokeStyle = "#4d594e"; cx.lineWidth = 2.5;
            cx.strokeRect(18, 22, 60, 84);
            cx.fillStyle = "#5c8c5e";
            for (let i = 0; i < 7; i += 1) {
              cx.beginPath(); cx.ellipse(72 - i * 8, 26 + i * 12, 9, 4.5, -0.5, 0, Math.PI * 2); cx.fill();
            }
          }
        }
      }

      const res = { top: top, front: front, side: front };
      void accentColor;
      if (res.top && res.front) pillarCache.set(ck, res);
      return res;
    }

    function getBookCrateCanvas(pack, customTag) {
      const pName = pack || "courtyard";
      const tagText = customTag || getPackStyle(pName).crateTag;
      const ck = pName + "::" + tagText;
      if (crateCache.has(ck)) return crateCache.get(ck);
      const st = getPackStyle(pName);
      const c = makeCanvas(96, 96);
      if (!c) return null;
      const cx = c.getContext("2d");
      if (!cx) return null;
      // 3/4 isometric wooden & brass Boston municipal salvage crate
      // Front face
      cx.fillStyle = st.woodB;
      cx.fillRect(14, 38, 68, 46);
      // Planks on front face
      cx.strokeStyle = "#2b1c12"; cx.lineWidth = 2;
      cx.beginPath();
      cx.moveTo(14, 53); cx.lineTo(82, 53);
      cx.moveTo(14, 68); cx.lineTo(82, 68);
      cx.stroke();
      // Top lid perspective quad
      cx.fillStyle = st.woodA;
      cx.beginPath();
      cx.moveTo(22, 18); cx.lineTo(74, 18); cx.lineTo(82, 38); cx.lineTo(14, 38);
      cx.closePath(); cx.fill();
      cx.strokeStyle = "#2b1c12"; cx.lineWidth = 2.5; cx.stroke();
      cx.strokeRect(14, 38, 68, 46);
      // Weathered brass corner brackets
      cx.fillStyle = "#c99b52";
      const brks = [[14, 38, 12, 10], [70, 38, 12, 10], [14, 74, 12, 10], [70, 74, 12, 10]];
      for (let i = 0; i < brks.length; i += 1) {
        cx.fillRect(brks[i][0], brks[i][1], brks[i][2], brks[i][3]);
        cx.strokeStyle = "#3a2812"; cx.lineWidth = 1.2;
        cx.strokeRect(brks[i][0], brks[i][1], brks[i][2], brks[i][3]);
      }
      // Hemp twine cross-wrap
      cx.strokeStyle = "#d9c29c"; cx.lineWidth = 3;
      cx.beginPath();
      cx.moveTo(34, 18); cx.lineTo(30, 38); cx.lineTo(30, 84);
      cx.moveTo(62, 18); cx.lineTo(66, 38); cx.lineTo(66, 84);
      cx.stroke();
      // Subtle faded stencil label
      cx.fillStyle = "rgba(245,222,175,0.72)";
      cx.font = "900 10px ui-sans-serif, system-ui, sans-serif";
      cx.textAlign = "center"; cx.textBaseline = "middle";
      cx.fillText(tagText, 48, 61);
      crateCache.set(ck, c);
      return c;
    }

    function drawBookSalvageCrate(ctx, cx, cy, s, sc, pack, hitFlash, customTag) {
      const sprite = getBookCrateCanvas(pack, customTag);
      if (!sprite) return false;
      ctx.save();
      ctx.fillStyle = "rgba(8,10,16,0.40)";
      ctx.beginPath(); ctx.ellipse(cx, cy + 14 * sc, s * 0.44, 8 * sc, 0, 0, Math.PI * 2); ctx.fill();
      if (hitFlash > 0) ctx.filter = "brightness(2.0)";
      const dw = s * 1.12;
      ctx.drawImage(sprite, cx - dw * 0.5, cy - dw * 0.72, dw, dw);
      ctx.restore();
      return true;
    }

    function drawBookSpringPad(ctx, pdx, pdy, pd, g, sc) {
      const pop = pd.bounceT > 0 ? Math.sin((pd.bounceT / 0.28) * Math.PI) * 12 * sc : 0;
      const topY = pdy - 4 * sc - pop;
      const rx = pd.r * 0.90 * sc, ry = pd.r * 0.48 * sc;
      // Subtle steam puffs drifting up from grate
      ctx.save();
      for (let i = 0; i < 3; i += 1) {
        const ph = (g.time * 0.85 + i * 0.33) % 1;
        ctx.fillStyle = "rgba(220,232,238," + ((1 - ph) * 0.26).toFixed(3) + ")";
        ctx.beginPath();
        ctx.ellipse(pdx + Math.sin(g.time * 2 + i * 2) * 8 * sc, topY - ph * 34 * sc, (8 + ph * 10) * sc, (3 + ph * 4) * sc, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Heavy cast-iron grate housing
      ctx.fillStyle = "#1d2229";
      ctx.strokeStyle = "#b89b6e";
      ctx.lineWidth = Math.max(1.8, 2.6 * sc);
      ctx.beginPath(); ctx.ellipse(pdx, pdy + 3 * sc, rx * 1.06, ry * 1.08, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#2f3740";
      ctx.strokeStyle = "#d99b52";
      ctx.lineWidth = Math.max(1.6, 2.2 * sc);
      ctx.beginPath(); ctx.ellipse(pdx, topY, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Iron louver bars
      ctx.strokeStyle = "#12151a"; ctx.lineWidth = Math.max(1.4, 2 * sc);
      for (let b = -2; b <= 2; b += 1) {
        const by = topY + b * (ry * 0.26);
        const bw = Math.sqrt(Math.max(0.1, 1 - (b * 0.28) * (b * 0.28))) * rx * 0.82;
        ctx.beginPath(); ctx.moveTo(pdx - bw, by); ctx.lineTo(pdx + bw, by); ctx.stroke();
      }
      // Embossed brass upward chevron
      ctx.strokeStyle = "#fde68a"; ctx.lineWidth = Math.max(2, 2.8 * sc);
      ctx.beginPath();
      ctx.moveTo(pdx - 10 * sc, topY + 2 * sc);
      ctx.lineTo(pdx, topY - 7 * sc);
      ctx.lineTo(pdx + 10 * sc, topY + 2 * sc);
      ctx.stroke();
      ctx.restore();
    }

    function drawBookCapacitorRelay(ctx, ax, ay, agx, agy, anc, ai, ready, isHover, g, sc) {
      const pulse = 0.88 + 0.12 * Math.sin(g.time * 6 + ai);
      ctx.save();
      // Bolted brass floor junction tether
      ctx.strokeStyle = ready ? "rgba(217,155,82,0.48)" : "rgba(100,116,139,0.25)";
      ctx.lineWidth = Math.max(1.2, 2 * sc);
      ctx.setLineDash([4 * sc, 5 * sc]);
      ctx.beginPath(); ctx.moveTo(agx, agy); ctx.lineTo(ax, ay + 16 * sc); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = ready ? "rgba(217,155,82,0.18)" : "rgba(15,23,42,0.20)";
      ctx.strokeStyle = ready ? "rgba(217,155,82,0.62)" : "rgba(71,85,105,0.35)";
      ctx.beginPath(); ctx.ellipse(agx, agy, 20 * sc, 8 * sc, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Glow halo when charged
      if (ready) {
        A.drawGlowOn(ctx, ax, ay, (isHover ? 54 : 38) * sc * pulse, isHover ? "#fde68a" : "#7ec4cf", isHover ? 0.65 : 0.45);
        A.drawRingOn(ctx, ax, ay, anc.r * 0.88 * sc * pulse, isHover ? "#fde047" : "#d99b52", 0.86, Math.max(1.6, 2.5 * sc));
      }
      // Copper coil base & top cap
      const bob = Math.sin(g.time * 3.4 + ai) * 4 * sc;
      const cy = ay + bob;
      ctx.fillStyle = "#8c5830";
      ctx.strokeStyle = "#2b1c12";
      ctx.lineWidth = Math.max(1.2, 1.8 * sc);
      ctx.fillRect(ax - 12 * sc, cy + 8 * sc, 24 * sc, 10 * sc);
      ctx.strokeRect(ax - 12 * sc, cy + 8 * sc, 24 * sc, 10 * sc);
      // Glass insulator bulb
      ctx.fillStyle = ready ? (isHover ? "#fef08a" : "#9ad6e2") : "#475569";
      ctx.strokeStyle = "#d99b52";
      ctx.beginPath(); ctx.ellipse(ax, cy - 4 * sc, 11 * sc, 15 * sc, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Glowing filament inside bulb
      if (ready) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = Math.max(1.2, 1.8 * sc);
        ctx.beginPath(); ctx.moveTo(ax - 3 * sc, cy + 4 * sc); ctx.lineTo(ax, cy - 9 * sc); ctx.lineTo(ax + 3 * sc, cy + 4 * sc); ctx.stroke();
      }
      ctx.fillStyle = "#b89b6e";
      ctx.fillRect(ax - 9 * sc, cy - 22 * sc, 18 * sc, 6 * sc);
      ctx.strokeStyle = "#2b1c12"; ctx.strokeRect(ax - 9 * sc, cy - 22 * sc, 18 * sc, 6 * sc);
      ctx.restore();
    }

    function drawBookTransitToken(ctx, cxC, cyC, scoin, g, sc) {
      const wScale = Math.max(0.28, Math.abs(Math.cos(g.time * 3.8 + scoin.x * 0.02)));
      const rad = 11.5 * sc;
      A.drawGlowOn(ctx, cxC, cyC, 20 * sc, "#d99b52", 0.30);
      ctx.save();
      ctx.fillStyle = "#d49c46";
      ctx.strokeStyle = "#fef3c7";
      ctx.lineWidth = Math.max(1.2, 1.8 * sc);
      ctx.beginPath(); ctx.ellipse(cxC, cyC, rad * wScale, rad, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Stamped inner MBTA cutout hint
      ctx.strokeStyle = "#6e471a";
      ctx.lineWidth = Math.max(1, 1.4 * sc);
      ctx.beginPath(); ctx.ellipse(cxC, cyC, rad * 0.45 * wScale, rad * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    function drawBookStairUp(ctx, sxS, syS, st, open, g, sc) {
      const col = open ? "#d99b52" : "#b91c1c";
      const lantern = open ? "#fde68a" : "#fca5a5";
      A.drawGlowOn(ctx, sxS, syS - 28 * sc, 54 * sc, col, open ? 0.44 : 0.24);
      // Weathered stone steps + iron handrails
      for (let i = 0; i < 4; i += 1) {
        const sw = (54 - i * 6) * sc;
        ctx.fillStyle = i % 2 === 0 ? "#5a534a" : "#443e37";
        ctx.strokeStyle = "#211c17";
        ctx.lineWidth = Math.max(1, 1.5 * sc);
        ctx.fillRect(sxS - sw * 0.5, syS + (8 - i * 9) * sc, sw, 8 * sc);
        ctx.strokeRect(sxS - sw * 0.5, syS + (8 - i * 9) * sc, sw, 8 * sc);
      }
      ctx.strokeStyle = "#b89b6e"; ctx.lineWidth = Math.max(2, 3 * sc);
      ctx.strokeRect(sxS - 22 * sc, syS - 64 * sc, 44 * sc, 42 * sc);
      ctx.fillStyle = open ? "rgba(217,155,82,0.28)" : "rgba(185,28,28,0.28)";
      ctx.fillRect(sxS - 20 * sc, syS - 62 * sc, 40 * sc, 38 * sc);
      ctx.fillStyle = lantern;
      ctx.beginPath(); ctx.arc(sxS, syS - 66 * sc, 4 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.fillText(open ? ("▲ L" + (st.targetZ + 1) + " STAIRS") : "▲ SEALED", sxS, syS - 78 * sc);
    }

    function drawBookStairDown(ctx, dxS, dyS, sd, open, sc) {
      const col = open ? "#b89b6e" : "#64748b";
      ctx.fillStyle = "#12100e";
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(2, 3 * sc);
      ctx.fillRect(dxS - 32 * sc, dyS - 22 * sc, 64 * sc, 44 * sc);
      ctx.strokeRect(dxS - 32 * sc, dyS - 22 * sc, 64 * sc, 44 * sc);
      for (let i = 0; i < 4; i += 1) {
        ctx.fillStyle = i === 3 ? "#080706" : "#443e37";
        ctx.fillRect(dxS - 28 * sc, dyS - 18 * sc + i * 9 * sc, 56 * sc, 7 * sc);
      }
      ctx.fillStyle = col;
      ctx.fillText(open ? ("▼ L" + (sd.targetZ + 1) + " STAIRS") : "▼ SEALED", dxS, dyS - 34 * sc);
    }

    A.worldBookProps = {
      getPackStyle: getPackStyle,
      buildBookPlatformTextures: buildBookPlatformTextures,
      buildBookPillarTextures: buildBookPillarTextures,
      drawBookSalvageCrate: drawBookSalvageCrate,
      drawBookSpringPad: drawBookSpringPad,
      drawBookCapacitorRelay: drawBookCapacitorRelay,
      drawBookTransitToken: drawBookTransitToken,
      drawBookStairUp: drawBookStairUp,
      drawBookStairDown: drawBookStairDown,
    };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
