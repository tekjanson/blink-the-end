(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // Row 70: Diegetic world-dropped gear renderer + non-blocking inline compare card + tiny clickable Codex pill.
  // WebView 74 clean: no optional chaining, nullish coalescing, or roundRect().
  root.BlinkClient.attachWorldGroundLoot = function attachWorldGroundLoot(A) {
    const { RARITY_COLORS, RARITY_NAMES, SLOT_NAMES } = A.content;
    const lootCard = document.getElementById("groundLootCard");
    const lootIcon = document.getElementById("groundLootIcon");
    const lootTitle = document.getElementById("groundLootTitle");
    const lootSub = document.getElementById("groundLootSub");
    const btnLootEquip = document.getElementById("btnGroundLootEquip");
    const btnLootBag = document.getElementById("btnGroundLootBag");
    const codexPill = document.getElementById("codexPill");

    let activeLootUid = 0;
    let lastLootKey = "";
    let lastCodexId = -1;

    if (btnLootEquip) {
      btnLootEquip.addEventListener("click", function (ev) {
        ev.stopPropagation();
        if (!activeLootUid || !A.engine || !A.engine.pickupGroundLoot) return;
        A.audio.unlock();
        A.engine.pickupGroundLoot(activeLootUid, true);
        activeLootUid = 0;
        syncGroundLootUi();
      });
    }
    if (btnLootBag) {
      btnLootBag.addEventListener("click", function (ev) {
        ev.stopPropagation();
        if (!activeLootUid || !A.engine || !A.engine.pickupGroundLoot) return;
        A.audio.unlock();
        A.engine.pickupGroundLoot(activeLootUid, false);
        activeLootUid = 0;
        syncGroundLootUi();
      });
    }
    if (codexPill) {
      codexPill.addEventListener("click", function (ev) {
        ev.stopPropagation();
        const notice = A.engine && A.engine.state ? A.engine.state.codexNotice : null;
        if (notice && A.content && Array.isArray(A.content.ENEMY_CODEX)) {
          const idx = A.content.ENEMY_CODEX.findIndex(function (c) { return c.kind === notice.enemyKind; });
          if (idx >= 0 && A.uiFocus) A.uiFocus.codexSel = idx;
        }
        if (A.engine && A.engine.dismissCodexNotice) A.engine.dismissCodexNotice();
        if (A.engine && A.engine.setPhase) {
          A.engine.setPhase("codex");
          if (A.syncPhaseOverlays) A.syncPhaseOverlays();
        }
      });
    }

    function renderGroundLoot(rc) {
      const rm = rc.rm;
      if (!rm || !Array.isArray(rm.groundLoot) || !rm.groundLoot.length) return;
      const g = rc.g;
      const P3 = rc.P3;
      const sc = rc.sc;
      const ctx = A.ctx;
      const t = g.time || 0;
      for (let i = 0; i < rm.groundLoot.length; i += 1) {
        const dr = rm.groundLoot[i];
        if (!dr || !dr.item) continue;
        const it = dr.item;
        const col = RARITY_COLORS[it.rarity] || "#38bdf8";
        const bob = Math.sin(t * 4.2 + dr.uid) * 5;
        const pos = P3(dr.x, dr.y, 12 + bob);
        const gpos = P3(dr.x, dr.y, 0);
        const gx = gpos[0], gy = gpos[1], sx = pos[0], sy = pos[1];
        rc.depthItems.push({
          kind: "loot", y: dr.y, z: 4,
          sxMin: gx - 24 * sc, sxMax: gx + 24 * sc, syMin: sy - 58 * sc, syMax: gy + 12 * sc,
          order: rc.orderSeq++,
          draw: function () {
            ctx.save();
            // Subtle vertical rarity beacon beam
            const bg = ctx.createLinearGradient(gx, gy, gx, gy - 54 * sc);
            bg.addColorStop(0, col);
            bg.addColorStop(1, "rgba(0,0,0,0)");
            ctx.globalAlpha = 0.28 + 0.1 * Math.sin(t * 5 + dr.uid);
            ctx.fillStyle = bg;
            ctx.fillRect(gx - 5 * sc, gy - 54 * sc, 10 * sc, 54 * sc);
            ctx.globalAlpha = 0.92;
            ctx.fillStyle = "rgba(8,10,16,0.45)";
            ctx.beginPath(); ctx.ellipse(gx, gy + 3 * sc, 14 * sc, 5 * sc, 0, 0, Math.PI * 2); ctx.fill();
            // Row 77: Render real high-res paper-cut sticker gear asset in-world!
            const stickerKey = A.getGearStickerKey ? A.getGearStickerKey(it) : "";
            const sImg = (stickerKey && A.sprites) ? A.sprites.get(stickerKey) : null;
            if (sImg) {
              const sSz = 38 * sc;
              ctx.drawImage(sImg, sx - sSz * 0.5, sy - sSz * 0.58, sSz, sSz);
            } else {
              ctx.fillStyle = col;
              ctx.strokeStyle = "#f8fafc";
              ctx.lineWidth = Math.max(1.2, 1.8 * sc);
              ctx.beginPath();
              ctx.moveTo(sx, sy - 11 * sc);
              ctx.lineTo(sx + 10 * sc, sy);
              ctx.lineTo(sx, sy + 11 * sc);
              ctx.lineTo(sx - 10 * sc, sy);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }
            ctx.restore();
          },
        });
      }
    }

    function syncGroundLootUi() {
      const g = A.engine && A.engine.state;
      const inPlay = Boolean(g && g.phase === "playing" && !g.demoMode && !A.mapExpanded);

      if (codexPill) {
        const cn = inPlay ? g.codexNotice : null;
        if (cn && cn.life > 0) {
          const cid = cn.id || 0;
          if (cid !== lastCodexId) {
            lastCodexId = cid;
            const tierRoman = cn.tier >= 3 ? "III" : (cn.tier === 2 ? "II" : "I");
            codexPill.textContent = "Codex updated · " + cn.name + (cn.tier > 1 ? " (T" + tierRoman + ")" : "");
          }
          codexPill.classList.remove("hidden");
        } else {
          lastCodexId = -1;
          codexPill.classList.add("hidden");
        }
      }

      if (!lootCard) return;
      const rm = inPlay && A.engine.curRoom ? A.engine.curRoom() : null;
      const near = (rm && A.engine.getNearestGroundLoot) ? A.engine.getNearestGroundLoot(rm, 86) : null;
      if (!near || !near.item) {
        activeLootUid = 0;
        lastLootKey = "";
        lootCard.classList.add("hidden");
        return;
      }
      const it = near.item;
      activeLootUid = near.uid;
      const key = String(near.uid) + ":" + String(g.equipped[it.slot] ? g.equipped[it.slot].score : 0);
      if (key !== lastLootKey) {
        lastLootKey = key;
        const eq = g.equipped[it.slot];
        const delta = it.score - (eq ? eq.score : 0);
        const rarName = RARITY_NAMES[it.rarity] || "Common";
        const slotName = SLOT_NAMES[it.slot] || "Gear";
        const stats = A.engine.formatGearDiffParts ? A.engine.formatGearDiffParts(it, null) : [];
        if (lootIcon && A.makeGearStickerEl && A.clearEl) {
          A.clearEl(lootIcon);
          lootIcon.appendChild(A.makeGearStickerEl(it, "bb-gs-sm"));
        }
        if (lootTitle) {
          lootTitle.textContent = it.name;
          lootTitle.dataset.rar = String(it.rarity || 0);
        }
        if (lootSub) {
          if (A.clearEl && A.makeGearStatPills) {
            A.clearEl(lootSub);
            const dTxt = delta > 0 ? ("▲ +" + delta) : (delta < 0 ? ("▼ " + delta) : "=");
            lootSub.appendChild(A.el("span", { className: delta > 0 ? "bb-stat-pill bb-pill-up" : (delta < 0 ? "bb-stat-pill bb-pill-down" : "bb-stat-pill"), textContent: dTxt + " PWR" }));
            const pills = A.makeGearStatPills(it, null, 3);
            for (let pi = 0; pi < pills.length; pi += 1) lootSub.appendChild(pills[pi]);
          } else {
            const dTxt = delta > 0 ? ("+" + delta + " PWR") : (delta < 0 ? (delta + " PWR") : "EVEN");
            lootSub.textContent = rarName + " " + slotName + " · " + dTxt + (stats.length ? " · " + stats.slice(0, 2).join(" ") : "");
          }
        }
      }
      lootCard.classList.remove("hidden");
    }

    A.renderGroundLoot = renderGroundLoot;
    A.syncGroundLootUi = syncGroundLootUi;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
