(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // Rows 58, 59, 60: Systemic 10-floor visual differentiation, indoor/outdoor architectural coherence,
  // and cached Bastion-craft procedural miniatures for all 30 The End of Us environmental vignettes.
  // WebView 74 clean: no roundRect(), optional chaining, or nullish coalescing syntax.
  root.BlinkClient.attachWorldFloorCraft = function attachWorldFloorCraft(A) {
    const floorTileCache = new Map();
    const obstacleTexCache = new Map();
    const vignettePropCache = new Map();

    function makeCanvas(w, h) {
      if (typeof document === "undefined") return null;
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      return c;
    }

    function getFloorCompositeTile(floorNum, biome, baseFloorImg) {
      const f = Number(floorNum) || 1;
      const pat = (biome && biome.stonePattern) || "courtyard-brick";
      const ck = "f" + String(f) + "::" + pat + "::" + (baseFloorImg ? "img" : "no");
      if (floorTileCache.has(ck)) return floorTileCache.get(ck);
      const c = makeCanvas(512, 512);
      if (!c) return baseFloorImg || null;
      const cx = c.getContext("2d");
      if (!cx) return baseFloorImg || null;

      if (baseFloorImg) {
        cx.drawImage(baseFloorImg, 0, 0, 512, 512);
      } else {
        cx.fillStyle = (biome && biome.wallColor) || "#262c34";
        cx.fillRect(0, 0, 512, 512);
      }
      if (biome && biome.floorGlaze) {
        cx.fillStyle = biome.floorGlaze;
        cx.fillRect(0, 0, 512, 512);
      }

      if (pat === "courtyard-brick") {
        cx.strokeStyle = "rgba(38,28,22,0.28)";
        cx.lineWidth = 1.6;
        for (let y = 0; y < 512; y += 32) {
          cx.beginPath(); cx.moveTo(0, y); cx.lineTo(512, y); cx.stroke();
          const off = ((y / 32) % 2) * 32;
          for (let x = off; x < 512; x += 64) {
            cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x, y + 32); cx.stroke();
          }
        }
        // Subtle moss specks in outdoor courtyard seams
        cx.fillStyle = "rgba(96,126,78,0.20)";
        for (let i = 0; i < 24; i += 1) {
          cx.beginPath();
          cx.ellipse((i * 97 + 23) % 512, (Math.floor((i * 53) % 16) * 32), 7, 2.5, 0, 0, Math.PI * 2);
          cx.fill();
        }
      } else if (pat === "transit-slab") {
        // Large indoor concrete concourse slabs + muted yellow transit tactile strip
        cx.strokeStyle = "rgba(18,28,40,0.44)";
        cx.lineWidth = 3;
        for (let y = 0; y < 512; y += 128) {
          cx.beginPath(); cx.moveTo(0, y); cx.lineTo(512, y); cx.stroke();
        }
        for (let x = 0; x < 512; x += 128) {
          cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x, 512); cx.stroke();
        }
        cx.fillStyle = "rgba(217,180,74,0.16)";
        cx.fillRect(0, 248, 512, 16);
        cx.fillStyle = "rgba(217,180,74,0.24)";
        for (let x = 10; x < 512; x += 28) {
          cx.fillRect(x, 251, 16, 10);
        }
      } else if (pat === "foundry-plate") {
        // Welded diamond-plate iron deck with corner rivets
        cx.strokeStyle = "rgba(24,14,10,0.48)";
        cx.lineWidth = 2.5;
        for (let y = 0; y < 512; y += 128) {
          for (let x = 0; x < 512; x += 128) {
            cx.strokeRect(x + 2, y + 2, 124, 124);
            cx.fillStyle = "rgba(209,154,114,0.28)";
            cx.fillRect(x + 8, y + 8, 4, 4);
            cx.fillRect(x + 116, y + 8, 4, 4);
            cx.fillRect(x + 8, y + 116, 4, 4);
            cx.fillRect(x + 116, y + 116, 4, 4);
          }
        }
        cx.strokeStyle = "rgba(255,214,178,0.08)";
        cx.lineWidth = 1.5;
        for (let i = -512; i < 1024; i += 48) {
          cx.beginPath(); cx.moveTo(i, 0); cx.lineTo(i + 512, 512); cx.stroke();
        }
      } else if (pat === "cryo-grate") {
        // Frosted industrial catwalk grates
        cx.strokeStyle = "rgba(18,48,60,0.42)";
        cx.lineWidth = 2;
        for (let y = 0; y < 512; y += 24) {
          cx.beginPath(); cx.moveTo(0, y); cx.lineTo(512, y); cx.stroke();
        }
        for (let x = 0; x < 512; x += 64) {
          cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x, 512); cx.stroke();
        }
        cx.fillStyle = "rgba(198,242,250,0.12)";
        cx.fillRect(0, 124, 512, 8);
        cx.fillRect(0, 380, 512, 8);
      } else if (pat === "observatory-rings") {
        // Concentric brass astrolabe floor inlays
        cx.strokeStyle = "rgba(184,155,106,0.26)";
        cx.lineWidth = 2.5;
        cx.beginPath(); cx.arc(256, 256, 210, 0, Math.PI * 2); cx.stroke();
        cx.beginPath(); cx.arc(256, 256, 132, 0, Math.PI * 2); cx.stroke();
        cx.strokeStyle = "rgba(163,152,200,0.16)";
        cx.lineWidth = 1.4;
        for (let a = 0; a < 8; a += 1) {
          const ang = a * Math.PI * 0.25;
          cx.beginPath();
          cx.moveTo(256 + Math.cos(ang) * 56, 256 + Math.sin(ang) * 56);
          cx.lineTo(256 + Math.cos(ang) * 240, 256 + Math.sin(ang) * 240);
          cx.stroke();
        }
      } else if (pat === "arc-conduit") {
        // High-voltage copper/blue insulated conduit grid
        cx.strokeStyle = "rgba(103,183,232,0.22)";
        cx.lineWidth = 3;
        for (let i = 64; i < 512; i += 128) {
          cx.beginPath(); cx.moveTo(i, 0); cx.lineTo(i, 512); cx.stroke();
          cx.beginPath(); cx.moveTo(0, i); cx.lineTo(512, i); cx.stroke();
        }
        cx.fillStyle = "rgba(10,18,34,0.28)";
        for (let y = 0; y < 512; y += 128) {
          for (let x = 0; x < 512; x += 128) {
            cx.strokeStyle = "rgba(217,155,82,0.26)";
            cx.lineWidth = 2;
            cx.strokeRect(x + 14, y + 14, 100, 100);
          }
        }
      } else if (pat === "marble-parquet") {
        // Warm cream & dark walnut checkerboard library tiles
        for (let gy = 0; gy < 8; gy += 1) {
          for (let gx = 0; gx < 8; gx += 1) {
            cx.fillStyle = (gx + gy) % 2 === 0 ? "rgba(232,210,174,0.14)" : "rgba(44,32,22,0.18)";
            cx.fillRect(gx * 64, gy * 64, 64, 64);
          }
        }
        cx.strokeStyle = "rgba(209,166,102,0.20)";
        cx.lineWidth = 1.2;
        for (let i = 0; i <= 512; i += 64) {
          cx.beginPath(); cx.moveTo(i, 0); cx.lineTo(i, 512); cx.stroke();
          cx.beginPath(); cx.moveTo(0, i); cx.lineTo(512, i); cx.stroke();
        }
      } else if (pat === "reactor-hex") {
        // Warm amber thermal-vent hex/diamond deck
        cx.strokeStyle = "rgba(224,159,62,0.26)";
        cx.lineWidth = 2;
        const r = 44, dx = r * 1.5, dy = r * 1.732;
        for (let row = -1; row < 10; row += 1) {
          for (let col = -1; col < 10; col += 1) {
            const hx = col * dx;
            const hy = row * dy + (col % 2 ? dy * 0.5 : 0);
            cx.beginPath();
            for (let s = 0; s < 6; s += 1) {
              const ang = s * Math.PI / 3;
              const px = hx + Math.cos(ang) * r * 0.88;
              const py = hy + Math.sin(ang) * r * 0.88;
              if (s === 0) cx.moveTo(px, py);
              else cx.lineTo(px, py);
            }
            cx.closePath(); cx.stroke();
          }
        }
      } else if (pat === "vault-blocks") {
        // Heavy ashlar granite blocks with crimson-bronze mortar lines
        cx.strokeStyle = "rgba(20,8,12,0.52)";
        cx.lineWidth = 3;
        for (let y = 0; y < 512; y += 64) {
          cx.beginPath(); cx.moveTo(0, y); cx.lineTo(512, y); cx.stroke();
          const off = ((y / 64) % 2) * 64;
          for (let x = off; x < 512; x += 128) {
            cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x, y + 64); cx.stroke();
          }
        }
        cx.strokeStyle = "rgba(207,122,94,0.18)";
        cx.lineWidth = 2;
        cx.strokeRect(18, 18, 476, 476);
      } else if (pat === "conservatory-tile") {
        // Sunlit terracotta & sage diamond flagstones
        cx.strokeStyle = "rgba(200,214,190,0.24)";
        cx.lineWidth = 2;
        for (let y = 0; y < 512; y += 96) {
          for (let x = 0; x < 512; x += 96) {
            cx.strokeRect(x + 6, y + 6, 84, 84);
            cx.fillStyle = ((x + y) / 96) % 2 === 0 ? "rgba(178,196,158,0.12)" : "rgba(186,144,108,0.10)";
            cx.fillRect(x + 8, y + 8, 80, 80);
          }
        }
      }

      floorTileCache.set(ck, c);
      return c;
    }

    function buildFloorObstacleTextures(floorNum, biome) {
      const f = Number(floorNum) || 1;
      const stName = (biome && biome.obstacleStyle) || "foundry-column";
      const ck = "f" + String(f) + "::" + stName;
      if (obstacleTexCache.has(ck)) return obstacleTexCache.get(ck);

      const top = makeCanvas(96, 96);
      const front = makeCanvas(96, 128);
      if (!top || !front) return null;
      const tx = top.getContext("2d");
      const fx = front.getContext("2d");
      if (!tx || !fx) return null;

      const drawBorder = (ctx, w, h, outer, inner) => {
        ctx.strokeStyle = outer; ctx.lineWidth = 4; ctx.strokeRect(2, 2, w - 4, h - 4);
        ctx.strokeStyle = inner; ctx.lineWidth = 2; ctx.strokeRect(10, 10, w - 20, h - 20);
      };

      if (stName === "outdoor-planter") {
        // Row 59: Low weathered Boston red-brick planter box with granite coping & clover/ivy (NO ceiling column!)
        tx.fillStyle = "#a3998b"; tx.fillRect(0, 0, 96, 96);
        tx.fillStyle = "#3f2e22"; tx.fillRect(14, 14, 68, 68);
        tx.fillStyle = "#527848";
        for (let i = 0; i < 12; i += 1) {
          tx.beginPath();
          tx.ellipse(24 + ((i * 23) % 48), 24 + ((i * 19) % 48), 11, 7, (i % 3) * 0.5, 0, Math.PI * 2);
          tx.fill();
        }
        tx.fillStyle = "#7ea368";
        for (let i = 0; i < 7; i += 1) {
          tx.beginPath();
          tx.arc(26 + ((i * 17) % 44), 26 + ((i * 13) % 44), 4.5, 0, Math.PI * 2);
          tx.fill();
        }
        drawBorder(tx, 96, 96, "#382c24", "#cfc5b4");

        fx.fillStyle = "#743c30"; fx.fillRect(0, 0, 96, 128);
        fx.fillStyle = "#b0a697"; fx.fillRect(0, 0, 96, 20);
        fx.fillStyle = "#564f47"; fx.fillRect(0, 108, 96, 20);
        fx.strokeStyle = "rgba(32,18,14,0.55)"; fx.lineWidth = 2;
        for (let y = 32; y < 108; y += 18) {
          fx.beginPath(); fx.moveTo(0, y); fx.lineTo(96, y); fx.stroke();
          const off = ((y / 18) % 2) * 18;
          for (let x = off; x < 96; x += 36) {
            fx.beginPath(); fx.moveTo(x, y); fx.lineTo(x, y + 18); fx.stroke();
          }
        }
        // Subtle overhanging greenery along planter lip
        fx.fillStyle = "#587d4b";
        for (let x = 14; x < 86; x += 18) {
          fx.beginPath(); fx.ellipse(x, 22, 10, 6, 0.2, 0, Math.PI * 2); fx.fill();
        }
      } else if (stName === "transit-stanchion") {
        // Row 60: Indoor Floor 2 steel transit concourse H-beam column with yellow safety collar & B-02 plate
        tx.fillStyle = "#3a4f66"; tx.fillRect(0, 0, 96, 96);
        tx.fillStyle = "#263647"; tx.fillRect(14, 14, 68, 68);
        drawBorder(tx, 96, 96, "#141d26", "#d9b44a");

        fx.fillStyle = "#34495e"; fx.fillRect(0, 0, 96, 128);
        fx.fillStyle = "#1c2836"; fx.fillRect(10, 0, 12, 128); fx.fillRect(74, 0, 12, 128);
        fx.fillStyle = "#566e85"; fx.fillRect(0, 0, 96, 12); fx.fillRect(0, 114, 96, 14);
        // Yellow/black indoor transit hazard collar near base
        fx.fillStyle = "#d9b44a"; fx.fillRect(0, 82, 96, 22);
        fx.fillStyle = "#1a1f24";
        for (let x = -16; x < 112; x += 24) {
          fx.beginPath();
          fx.moveTo(x, 104); fx.lineTo(x + 12, 104); fx.lineTo(x + 22, 82); fx.lineTo(x + 10, 82);
          fx.closePath(); fx.fill();
        }
        fx.fillStyle = "#1f2e3d"; fx.fillRect(28, 36, 40, 24);
        fx.strokeStyle = "#d9b44a"; fx.lineWidth = 2; fx.strokeRect(28, 36, 40, 24);
        fx.fillStyle = "#f4e6b2"; fx.font = "900 12px ui-sans-serif, system-ui, sans-serif";
        fx.textAlign = "center"; fx.textBaseline = "middle";
        fx.fillText("L2-0" + String((f % 9) + 1), 48, 48);
      } else {
        // Tailored architectural textures for F3..F10
        const colA = (biome && biome.wallColor) || "#3a3530";
        const trim = (biome && biome.wallTrim) || "#b89b6e";
        const acc = (biome && biome.accent) || "#d99b52";
        tx.fillStyle = trim; tx.fillRect(0, 0, 96, 96);
        tx.fillStyle = colA; tx.fillRect(10, 10, 76, 76);
        drawBorder(tx, 96, 96, "#14110f", "rgba(255,244,218,0.28)");

        const pg = fx.createLinearGradient(0, 0, 96, 0);
        pg.addColorStop(0, "#121010");
        pg.addColorStop(0.5, colA);
        pg.addColorStop(1, "#121010");
        fx.fillStyle = pg; fx.fillRect(0, 0, 96, 128);
        fx.fillStyle = trim; fx.fillRect(0, 0, 96, 14); fx.fillRect(0, 112, 96, 16);

        if (stName === "foundry-column") {
          fx.fillStyle = "#1a1411"; fx.fillRect(10, 16, 10, 94); fx.fillRect(76, 16, 10, 94);
          fx.fillStyle = acc;
          for (let y = 28; y < 104; y += 22) {
            fx.beginPath(); fx.arc(30, y, 2.6, 0, Math.PI * 2); fx.fill();
            fx.beginPath(); fx.arc(66, y, 2.6, 0, Math.PI * 2); fx.fill();
          }
        } else if (stName === "cryo-manifold") {
          fx.fillStyle = "#2b5260"; fx.fillRect(16, 18, 18, 92); fx.fillRect(62, 18, 18, 92);
          fx.fillStyle = "#d9f4fa"; fx.fillRect(16, 46, 18, 6); fx.fillRect(62, 74, 18, 6);
          fx.fillStyle = "#d99b52"; fx.beginPath(); fx.arc(48, 56, 12, 0, Math.PI * 2); fx.fill();
          fx.fillStyle = "#f2efe4"; fx.beginPath(); fx.arc(48, 56, 8.5, 0, Math.PI * 2); fx.fill();
        } else if (stName === "observatory-pier") {
          fx.strokeStyle = trim; fx.lineWidth = 2;
          fx.beginPath(); fx.arc(48, 62, 22, 0, Math.PI * 2); fx.stroke();
          fx.fillStyle = "#a398c8"; fx.beginPath(); fx.arc(48, 62, 7, 0, Math.PI * 2); fx.fill();
        } else if (stName === "arc-pylon") {
          fx.fillStyle = "#223452"; fx.fillRect(22, 20, 52, 86);
          for (let y = 28; y < 98; y += 16) {
            fx.fillStyle = acc; fx.fillRect(16, y, 64, 5);
          }
        } else if (stName === "archive-pilaster") {
          fx.strokeStyle = "rgba(255,244,218,0.22)"; fx.lineWidth = 3;
          for (let x = 20; x <= 76; x += 18) { fx.beginPath(); fx.moveTo(x, 18); fx.lineTo(x, 108); fx.stroke(); }
          fx.fillStyle = "#9e7c48"; fx.fillRect(28, 48, 40, 22);
        } else if (stName === "reactor-baffle") {
          fx.fillStyle = "#3b1d0a"; fx.fillRect(14, 18, 68, 90);
          fx.fillStyle = "#f59e0b";
          for (let y = 26; y < 100; y += 18) fx.fillRect(20, y, 56, 6);
        } else if (stName === "vault-bulkhead") {
          fx.strokeStyle = "#cf7a5e"; fx.lineWidth = 3; fx.strokeRect(14, 22, 68, 82);
          fx.fillStyle = "#cf7a5e"; fx.beginPath(); fx.arc(48, 62, 10, 0, Math.PI * 2); fx.fill();
        } else if (stName === "conservatory-trellis") {
          // Ch. 25: raised cedar planter boxes bursting with wild red heirloom tomatoes tied with twine
          tx.fillStyle = "#8a5c3c"; tx.fillRect(0, 0, 96, 96);
          tx.fillStyle = "#2d2119"; tx.fillRect(10, 10, 76, 76);
          tx.fillStyle = "#3f703b";
          for (let i = 0; i < 9; i += 1) {
            tx.beginPath(); tx.ellipse(24 + ((i * 23) % 48), 24 + ((i * 19) % 48), 11, 7, (i % 3) * 0.4, 0, Math.PI * 2); tx.fill();
          }
          tx.fillStyle = "#dc2626";
          tx.beginPath(); tx.arc(32, 34, 4.5, 0, Math.PI * 2); tx.arc(62, 52, 5, 0, Math.PI * 2); tx.arc(44, 66, 4.2, 0, Math.PI * 2); tx.fill();
          fx.fillStyle = "#7a4e32"; fx.fillRect(0, 26, 96, 102);
          fx.strokeStyle = "#4d2f1c"; fx.lineWidth = 2;
          for (let y = 44; y < 128; y += 22) { fx.beginPath(); fx.moveTo(0, y); fx.lineTo(96, y); fx.stroke(); }
          fx.strokeStyle = "#e6d8b5"; fx.lineWidth = 1.6;
          fx.beginPath(); fx.moveTo(26, 0); fx.lineTo(26, 46); fx.moveTo(70, 0); fx.lineTo(70, 46); fx.stroke();
          fx.fillStyle = "#4d7f46";
          for (let i = 0; i < 6; i += 1) { fx.beginPath(); fx.ellipse(18 + i * 12, 22 + (i % 2) * 8, 9, 5, -0.3, 0, Math.PI * 2); fx.fill(); }
          fx.fillStyle = "#dc2626";
          fx.beginPath(); fx.arc(28, 28, 4.5, 0, Math.PI * 2); fx.arc(52, 24, 4.2, 0, Math.PI * 2); fx.arc(72, 30, 4.8, 0, Math.PI * 2); fx.fill();
        }
      }

      const res = { top: top, front: front, side: front };
      obstacleTexCache.set(ck, res);
      return res;
    }

    function drawFloorStencil(ctx, g, biome, WX, WY, sc) {
      if (!biome || !biome.floorStencil) return;
      const sx = WX(1020), sy = WY(300);
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "900 " + String(Math.max(12, Math.round(22 * sc))) + "px ui-sans-serif, system-ui, sans-serif";
      ctx.fillStyle = biome.wallTrim || "#d99b52";
      ctx.globalAlpha = 0.16;
      ctx.fillText(biome.floorStencil, sx, sy);
      ctx.fillRect(sx - 84 * sc, sy + 16 * sc, 168 * sc, Math.max(1, 2 * sc));
      ctx.restore();
    }

    function buildProceduralVignetteCanvas(propKind) {
      if (vignettePropCache.has(propKind)) return vignettePropCache.get(propKind);
      const c = makeCanvas(96, 96);
      if (!c) return null;
      const cx = c.getContext("2d");
      if (!cx) return null;

      cx.lineJoin = "round";
      cx.lineCap = "round";
      if (propKind === "crt-tv") {
        cx.fillStyle = "#6e685c"; cx.strokeStyle = "#1f1b18"; cx.lineWidth = 3;
        cx.fillRect(16, 26, 64, 50); cx.strokeRect(16, 26, 64, 50);
        cx.fillStyle = "#1e3a42"; cx.fillRect(22, 32, 42, 38);
        cx.strokeStyle = "#7ec4cf"; cx.lineWidth = 2;
        cx.beginPath(); cx.moveTo(26, 60); cx.lineTo(36, 48); cx.lineTo(46, 54); cx.lineTo(60, 38); cx.stroke();
        cx.fillStyle = "#d99b52"; cx.beginPath(); cx.arc(72, 42, 3.5, 0, Math.PI * 2); cx.fill();
        cx.fillRect(68, 52, 8, 12);
      } else if (propKind === "cookie-tin") {
        cx.fillStyle = "#2b4f7a"; cx.strokeStyle = "#142233"; cx.lineWidth = 3;
        cx.beginPath(); cx.ellipse(48, 62, 28, 16, 0, 0, Math.PI * 2); cx.fill(); cx.stroke();
        cx.fillRect(20, 44, 56, 18);
        cx.fillStyle = "#3f6ea6";
        cx.beginPath(); cx.ellipse(48, 44, 28, 14, 0, 0, Math.PI * 2); cx.fill(); cx.stroke();
        cx.strokeStyle = "#e6d2a2"; cx.lineWidth = 2.5;
        cx.beginPath(); cx.moveTo(48, 30); cx.lineTo(48, 78); cx.stroke();
      } else if (propKind === "chess-table") {
        cx.fillStyle = "#5c3d27"; cx.strokeStyle = "#21160d"; cx.lineWidth = 3;
        cx.fillRect(20, 46, 56, 32); cx.strokeRect(20, 46, 56, 32);
        cx.fillStyle = "#8a6242"; cx.fillRect(14, 34, 68, 16); cx.strokeRect(14, 34, 68, 16);
        for (let i = 0; i < 4; i += 1) {
          cx.fillStyle = i % 2 === 0 ? "#f0e2c4" : "#2e2014";
          cx.fillRect(24 + i * 12, 38, 12, 8);
        }
        cx.fillStyle = "#f5efe0"; cx.fillRect(66, 22, 6, 12);
        cx.fillStyle = "#fbbf24"; cx.beginPath(); cx.arc(69, 18, 4, 0, Math.PI * 2); cx.fill();
      } else if (propKind === "seed-jar") {
        cx.fillStyle = "#6e4e34"; cx.strokeStyle = "#241911"; cx.lineWidth = 2.5;
        cx.fillRect(18, 56, 60, 26); cx.strokeRect(18, 56, 60, 26);
        const xs = [28, 48, 68];
        for (let i = 0; i < 3; i += 1) {
          cx.fillStyle = "rgba(220,168,94,0.85)"; cx.strokeStyle = "#4d351c";
          cx.fillRect(xs[i] - 7, 34, 14, 24); cx.strokeRect(xs[i] - 7, 34, 14, 24);
          cx.fillStyle = "#b89b6e"; cx.fillRect(xs[i] - 6, 30, 12, 5);
        }
      } else if (propKind === "planter") {
        cx.fillStyle = "#7a4a34"; cx.strokeStyle = "#26160e"; cx.lineWidth = 3;
        cx.fillRect(18, 54, 60, 28); cx.strokeRect(18, 54, 60, 28);
        cx.fillStyle = "#4d7c46";
        cx.beginPath(); cx.ellipse(40, 44, 14, 10, -0.3, 0, Math.PI * 2); cx.fill();
        cx.beginPath(); cx.ellipse(58, 40, 14, 11, 0.3, 0, Math.PI * 2); cx.fill();
        cx.fillStyle = "#dc2626";
        cx.beginPath(); cx.arc(38, 42, 4.5, 0, Math.PI * 2); cx.fill();
        cx.beginPath(); cx.arc(58, 44, 5, 0, Math.PI * 2); cx.fill();
      } else if (propKind === "books-compass") {
        cx.fillStyle = "#7a4b32"; cx.strokeStyle = "#24160e"; cx.lineWidth = 2.5;
        cx.fillRect(18, 56, 48, 18); cx.strokeRect(18, 56, 48, 18);
        cx.fillStyle = "#36506e"; cx.fillRect(24, 40, 44, 16); cx.strokeRect(24, 40, 44, 16);
        cx.fillStyle = "#d99b52"; cx.beginPath(); cx.arc(72, 62, 10, 0, Math.PI * 2); cx.fill(); cx.stroke();
        cx.fillStyle = "#f2efe4"; cx.beginPath(); cx.arc(72, 62, 6.5, 0, Math.PI * 2); cx.fill();
      } else if (propKind === "gate-arm") {
        cx.fillStyle = "#4a4e54"; cx.strokeStyle = "#181a1c"; cx.lineWidth = 2.5;
        cx.fillRect(16, 42, 18, 40); cx.strokeRect(16, 42, 18, 40);
        cx.save(); cx.translate(28, 48); cx.rotate(-0.35);
        for (let i = 0; i < 6; i += 1) {
          cx.fillStyle = i % 2 === 0 ? "#b91c1c" : "#f1ede4";
          cx.fillRect(i * 11, -5, 11, 10);
        }
        cx.strokeRect(0, -5, 66, 10);
        cx.restore();
      } else if (propKind === "rain-barrel") {
        cx.fillStyle = "#704d30"; cx.strokeStyle = "#261a10"; cx.lineWidth = 3;
        cx.fillRect(24, 30, 48, 52); cx.strokeRect(24, 30, 48, 52);
        cx.fillStyle = "#3a4048"; cx.fillRect(22, 42, 52, 5); cx.fillRect(22, 66, 52, 5);
        cx.fillStyle = "#4a89a8"; cx.beginPath(); cx.ellipse(48, 30, 24, 8, 0, 0, Math.PI * 2); cx.fill(); cx.stroke();
      } else if (propKind === "sealed-letter") {
        cx.fillStyle = "#b89b6e"; cx.strokeStyle = "#2a2016"; cx.lineWidth = 2.5;
        cx.fillRect(18, 50, 60, 24); cx.strokeRect(18, 50, 60, 24);
        cx.fillStyle = "#f2ead8"; cx.fillRect(24, 32, 48, 30); cx.strokeRect(24, 32, 48, 30);
        cx.beginPath(); cx.moveTo(24, 32); cx.lineTo(48, 48); cx.lineTo(72, 32); cx.stroke();
        cx.fillStyle = "#b91c1c"; cx.beginPath(); cx.arc(48, 48, 6, 0, Math.PI * 2); cx.fill();
      } else if (propKind === "reactor-fin") {
        cx.fillStyle = "#b87a24"; cx.strokeStyle = "#261909"; cx.lineWidth = 3;
        cx.beginPath(); cx.moveTo(20, 78); cx.lineTo(36, 20); cx.lineTo(76, 28); cx.lineTo(62, 82); cx.closePath();
        cx.fill(); cx.stroke();
        cx.strokeStyle = "#fae0a2"; cx.lineWidth = 2;
        cx.beginPath(); cx.moveTo(34, 72); cx.lineTo(46, 28); cx.moveTo(50, 76); cx.lineTo(62, 30); cx.stroke();
      } else {
        // Default grounded Boston archive crate/ledger/plaque/board miniature
        cx.fillStyle = "#6e5036"; cx.strokeStyle = "#241911"; cx.lineWidth = 3;
        cx.fillRect(18, 44, 60, 36); cx.strokeRect(18, 44, 60, 36);
        cx.fillStyle = "#efe5cf"; cx.fillRect(26, 28, 44, 24); cx.strokeRect(26, 28, 44, 24);
        cx.strokeStyle = "#8c5830"; cx.lineWidth = 2;
        cx.beginPath(); cx.moveTo(32, 36); cx.lineTo(62, 36); cx.moveTo(32, 44); cx.lineTo(56, 44); cx.stroke();
      }

      vignettePropCache.set(propKind, c);
      return c;
    }

    function drawBookVignetteProp(ctx, v, sx, sy, sc, sprites) {
      const spKey = v.spriteKey || v.key;
      const img = (spKey && sprites) ? sprites.get(spKey) : null;
      const drawObj = img || buildProceduralVignetteCanvas(v.propKind || "ledger-desk");
      if (!drawObj) return false;
      const iw = img ? (img.naturalWidth || 1) : (drawObj.width || 96);
      const ih = img ? (img.naturalHeight || 1) : (drawObj.height || 96);
      const dw = (v.w || 112) * sc;
      const dh = dw * (ih / Math.max(1, iw));
      ctx.save();
      ctx.fillStyle = "rgba(8,10,16,0.34)";
      ctx.beginPath();
      ctx.ellipse(sx, sy + 6 * sc, dw * 0.44, 10 * sc, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(sx, sy);
      if (v.flip) ctx.scale(-1, 1);
      ctx.globalAlpha = 0.94;
      ctx.drawImage(drawObj, -dw * 0.5, -dh * 0.86, dw, dh);
      ctx.restore();
      return true;
    }

    A.worldFloorCraft = {
      getFloorCompositeTile: getFloorCompositeTile,
      buildFloorObstacleTextures: buildFloorObstacleTextures,
      drawFloorStencil: drawFloorStencil,
      drawBookVignetteProp: drawBookVignetteProp,
    };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
