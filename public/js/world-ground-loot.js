(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // Row 70 & Row 126: Diegetic world-dropped gear renderer (2D + cached 3D overworld standees & overlays) + inline compare card.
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
    const standeeCache = {};
    const pickupCache = {};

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

    function getPickupStandeeCanvas(kind) {
      if (typeof document === "undefined") return null;
      const k = String(kind || 0);
      if (pickupCache[k]) return pickupCache[k];
      const cv = document.createElement("canvas");
      cv.width = 96; cv.height = 120;
      const c = cv.getContext("2d");
      const isGold = kind === 0, isHeal = kind === 1;
      const mainCol = isGold ? "#facc15" : (isHeal ? "#34d399" : "#38bdf8");
      const hiCol = isGold ? "#fef9c3" : (isHeal ? "#d1fae5" : "#e0f2fe");
      const deepCol = isGold ? "#b45309" : (isHeal ? "#047857" : "#0369a1");
      const bg = c.createLinearGradient(48, 114, 48, 8);
      bg.addColorStop(0, mainCol); bg.addColorStop(1, "rgba(0,0,0,0)");
      c.save(); c.globalAlpha = 0.38; c.fillStyle = bg; c.fillRect(34, 10, 28, 104); c.restore();
      const rg = c.createRadialGradient(48, 72, 4, 48, 72, 38);
      rg.addColorStop(0, hiCol); rg.addColorStop(0.42, mainCol); rg.addColorStop(1, "rgba(0,0,0,0)");
      c.save(); c.globalAlpha = 0.80; c.fillStyle = rg; c.beginPath(); c.arc(48, 72, 38, 0, Math.PI * 2); c.fill(); c.restore();
      c.save();
      c.strokeStyle = "#141014"; c.lineWidth = 4.5;
      if (isGold) {
        c.fillStyle = deepCol; c.beginPath(); c.arc(48, 74, 24, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = mainCol; c.beginPath(); c.arc(48, 70, 22, 0, Math.PI * 2); c.fill(); c.stroke();
        c.strokeStyle = hiCol; c.lineWidth = 2.5; c.beginPath(); c.arc(48, 70, 15, 0, Math.PI * 2); c.stroke();
        c.fillStyle = hiCol; c.beginPath(); c.moveTo(48, 56); c.lineTo(54, 70); c.lineTo(48, 84); c.lineTo(42, 70); c.closePath(); c.fill();
      } else if (isHeal) {
        c.fillStyle = mainCol; c.beginPath(); c.arc(48, 72, 23, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = hiCol; c.fillRect(43, 58, 10, 28); c.fillRect(34, 67, 28, 10);
        c.strokeStyle = deepCol; c.lineWidth = 2; c.beginPath(); c.arc(48, 72, 19, 0, Math.PI * 2); c.stroke();
      } else {
        c.fillStyle = mainCol; c.beginPath(); c.moveTo(48, 44); c.lineTo(72, 72); c.lineTo(48, 100); c.lineTo(24, 72); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = hiCol; c.beginPath(); c.moveTo(48, 52); c.lineTo(60, 72); c.lineTo(48, 86); c.lineTo(36, 72); c.closePath(); c.fill();
      }
      c.fillStyle = mainCol; c.globalAlpha = 0.85;
      c.beginPath(); c.ellipse(48, 112, 22, 5.5, 0, 0, Math.PI * 2); c.fill();
      c.restore();
      pickupCache[k] = cv;
      return cv;
    }

    function getGroundLootStandeeCanvas(item) {
      if (typeof document === "undefined" || !item) return null;
      const rar = item.rarity || 0;
      const col = RARITY_COLORS[rar] || "#38bdf8";
      const stickerKey = A.getGearStickerKey ? A.getGearStickerKey(item) : "";
      const sImg = (stickerKey && A.sprites) ? A.sprites.get(stickerKey) : null;
      const hasImg = Boolean(sImg && (sImg.naturalWidth || sImg.width) > 4);
      const ck = String(rar) + ":" + String(item.slot || 0) + ":" + (hasImg ? stickerKey : "gem");
      if (standeeCache[ck]) return standeeCache[ck];

      const cv = document.createElement("canvas");
      cv.width = 128; cv.height = 176;
      const c = cv.getContext("2d");
      const beam = c.createLinearGradient(64, 170, 64, 8);
      beam.addColorStop(0, col); beam.addColorStop(0.55, col); beam.addColorStop(1, "rgba(0,0,0,0)");
      c.save(); c.globalAlpha = 0.42; c.fillStyle = beam; c.fillRect(46, 12, 36, 158);
      c.globalAlpha = 0.74; c.fillRect(58, 22, 12, 148); c.restore();

      const halo = c.createRadialGradient(64, 114, 6, 64, 114, 52);
      halo.addColorStop(0, "#ffffff"); halo.addColorStop(0.38, col); halo.addColorStop(1, "rgba(0,0,0,0)");
      c.save(); c.globalAlpha = 0.78; c.fillStyle = halo; c.beginPath(); c.arc(64, 114, 52, 0, Math.PI * 2); c.fill(); c.restore();

      if (hasImg) {
        c.save();
        c.strokeStyle = "#141014"; c.lineWidth = 5; c.fillStyle = "rgba(10,14,26,0.72)";
        c.beginPath(); c.arc(64, 114, 42, 0, Math.PI * 2); c.fill(); c.stroke();
        c.strokeStyle = col; c.lineWidth = 3;
        c.beginPath(); c.arc(64, 114, 39, 0, Math.PI * 2); c.stroke();
        c.drawImage(sImg, 22, 72, 84, 84);
        c.restore();
      } else {
        c.save();
        c.fillStyle = col; c.strokeStyle = "#141014"; c.lineWidth = 5;
        c.beginPath(); c.moveTo(64, 72); c.lineTo(100, 114); c.lineTo(64, 156); c.lineTo(28, 114); c.closePath(); c.fill(); c.stroke();
        c.strokeStyle = "#f8fafc"; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(64, 82); c.lineTo(90, 114); c.lineTo(64, 146); c.lineTo(38, 114); c.closePath(); c.stroke();
        c.fillStyle = "rgba(255,255,255,0.65)";
        c.beginPath(); c.moveTo(64, 84); c.lineTo(78, 112); c.lineTo(64, 108); c.lineTo(50, 112); c.closePath(); c.fill();
        c.restore();
      }
      c.save();
      c.fillStyle = col; c.globalAlpha = 0.88;
      c.beginPath(); c.ellipse(64, 166, 30, 8, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "#f8fafc"; c.lineWidth = 2;
      c.beginPath(); c.ellipse(64, 166, 22, 5, 0, 0, Math.PI * 2); c.stroke();
      c.restore();
      standeeCache[ck] = cv;
      return cv;
    }

    function collectLootList(g, rm) {
      let out = [];
      if (rm && Array.isArray(rm.groundLoot) && rm.groundLoot.length) out = out.concat(rm.groundLoot);
      if (g && Array.isArray(g.groundLoot) && g.groundLoot.length) out = out.concat(g.groundLoot);
      if (g && Array.isArray(g.drops) && g.drops.length) out = out.concat(g.drops);
      if (rm && Array.isArray(rm.drops) && rm.drops.length) out = out.concat(rm.drops);
      return out;
    }

    // Row 126: Push ALL overworld pickups, groundLoot gear drops, drops & chests as gleaming 3D standees
    function pushOverworldItemStandees(g, rm, compiled3d, specApi, dynStandees) {
      const t = (g && g.time) || 0;
      const pickups = (g && g.pickups) || [];
      for (let i = 0; i < pickups.length; i += 1) {
        const pk = pickups[i];
        if (!pk) continue;
        const pm = specApi.worldToMeters(pk.x, pk.y, 0);
        const pGy = compiled3d.groundYAt(pm.x, pm.z);
        const pkCv = getPickupStandeeCanvas(pk.kind);
        if (!pkCv) continue;
        dynStandees.push({
          id: "pickup-" + i, key: "dyn-pickup-" + (pk.kind || 0), image: pkCv, kind: "pickup",
          label: pk.kind === 0 ? "Gold" : (pk.kind === 1 ? "Health" : "Shard"),
          x: pm.x, y: pGy + 0.08 + 0.07 * Math.sin(t * 5.2 + i * 1.3), z: pm.z, groundY: pGy,
          height_m: pk.vacuum ? 0.78 : 0.68, width_m: pk.vacuum ? 0.62 : 0.54, fixedWidth: true, shadowW: 0.55,
          tint: [1.15, 1.12, 1.05], flash: pk.vacuum ? 0.25 : 0.08,
        });
      }
      const lootList = collectLootList(g, rm);
      for (let i = 0; i < lootList.length; i += 1) {
        const dr = lootList[i];
        if (!dr) continue;
        const it = dr.item || dr;
        const lm = specApi.worldToMeters(dr.x, dr.y, 0);
        const lGy = compiled3d.groundYAt(lm.x, lm.z);
        const lCv = getGroundLootStandeeCanvas(it) || getPickupStandeeCanvas(2);
        if (!lCv) continue;
        dynStandees.push({
          id: "ground-loot-" + (dr.uid || i), key: "dyn-gloot-" + (it.rarity || 0) + "-" + (it.slot || 0),
          image: lCv, kind: "loot", label: it.name || "Gear Drop",
          x: lm.x, y: lGy + 0.10 + 0.09 * Math.sin(t * 4.4 + (dr.uid || i)), z: lm.z, groundY: lGy,
          height_m: 1.32, width_m: 0.96, fixedWidth: true, shadowW: 0.72,
          tint: [1.18, 1.18, 1.18], flash: 0.10,
        });
      }
      const chests = (g && Array.isArray(g.chests) ? g.chests : []).concat(rm && Array.isArray(rm.chests) ? rm.chests : []);
      for (let i = 0; i < chests.length; i += 1) {
        const ch = chests[i];
        if (!ch || ch.opened) continue;
        const cm = specApi.worldToMeters(ch.x, ch.y, 0);
        const cGy = compiled3d.groundYAt(cm.x, cm.z);
        dynStandees.push({
          id: "chest-" + i, key: "prop-salvage-crate", kind: "prop", label: ch.label || "Chest",
          x: cm.x, y: cGy, z: cm.z, groundY: cGy,
          height_m: 0.98, width_m: 1.08, tint: [1.28, 1.08, 0.50], flash: 0.14,
        });
      }
    }

    function drawOverworldItemOverlays(ctx2d, rc, g, rm) {
      const t = (g && g.time) || 0;
      const pickups = (g && g.pickups) || [];
      for (let i = 0; i < pickups.length; i += 1) {
        const pk = pickups[i];
        if (!pk || !pk.vacuum) continue;
        const p1 = rc.P3(pk.x, pk.y, 12), p2 = rc.P3(rc.renderPx, rc.renderPy, 22);
        ctx2d.save();
        ctx2d.strokeStyle = pk.kind === 0 ? "#facc15" : "#34d399";
        ctx2d.globalAlpha = 0.65; ctx2d.lineWidth = Math.max(1.6, 2.6 * rc.sc);
        ctx2d.beginPath(); ctx2d.moveTo(p1[0], p1[1]); ctx2d.lineTo(p2[0], p2[1]); ctx2d.stroke();
        ctx2d.restore();
      }
      const lootList = collectLootList(g, rm);
      const topSafeY = Math.max((rc.wy0 || 0) + ((rc.L && rc.L.hudH) ? rc.L.hudH + 26 : 68), 68);
      for (let i = 0; i < lootList.length; i += 1) {
        const dr = lootList[i], it = dr && (dr.item || dr);
        if (!dr || !it) continue;
        const top = rc.P3(dr.x, dr.y, 76 + 6 * Math.sin(t * 4.4 + (dr.uid || i)));
        const clampedTopY = Math.max(topSafeY, top[1]);
        const col = RARITY_COLORS[it.rarity || 0] || "#38bdf8";
        ctx2d.save();
        ctx2d.font = "800 " + Math.max(9, Math.round(10.5 * rc.sc)) + "px ui-sans-serif, system-ui, sans-serif";
        ctx2d.textAlign = "center"; ctx2d.textBaseline = "middle";
        const txt = String(it.name || "LOOT").toUpperCase();
        const tw = ctx2d.measureText(txt).width + 12;
        ctx2d.fillStyle = "rgba(8,12,22,0.84)"; ctx2d.strokeStyle = col; ctx2d.lineWidth = 1.4;
        ctx2d.fillRect(top[0] - tw * 0.5, clampedTopY - 9, tw, 18); ctx2d.strokeRect(top[0] - tw * 0.5, clampedTopY - 9, tw, 18);
        ctx2d.fillStyle = col; ctx2d.fillText(txt, top[0], clampedTopY + 0.5);
        ctx2d.restore();
      }
      if (rm && rm.isPrologue && rm.bostonCache && !rm.bostonCache.claimed) {
        const bc = rm.bostonCache, bp = rc.P3(bc.x, bc.y, 0), bt = rc.P3(bc.x, bc.y, 74 + 6 * Math.sin(t * 4.2));
        const clampedStarY = Math.max(topSafeY, bt[1]);
        ctx2d.save();
        const cg = ctx2d.createLinearGradient(bp[0], bp[1], bt[0], clampedStarY);
        cg.addColorStop(0, "rgba(250,204,21,0.48)"); cg.addColorStop(1, "rgba(250,204,21,0)");
        ctx2d.strokeStyle = cg; ctx2d.lineWidth = Math.max(3, 5 * rc.sc);
        ctx2d.beginPath(); ctx2d.moveTo(bp[0], bp[1]); ctx2d.lineTo(bt[0], clampedStarY); ctx2d.stroke();
        ctx2d.fillStyle = "#fde047"; ctx2d.font = "900 " + Math.max(11, Math.round(13 * rc.sc)) + "px ui-sans-serif, system-ui, sans-serif";
        ctx2d.textAlign = "center"; ctx2d.textBaseline = "middle"; ctx2d.fillText("★", bt[0], clampedStarY);
        ctx2d.restore();
      }
    }

    function renderGroundLoot(rc) {
      const rm = rc.rm;
      if (!rm || !Array.isArray(rm.groundLoot) || !rm.groundLoot.length) return;
      const g = rc.g, P3 = rc.P3, sc = rc.sc, ctx = A.ctx, t = g.time || 0;
      for (let i = 0; i < rm.groundLoot.length; i += 1) {
        const dr = rm.groundLoot[i];
        if (!dr || !dr.item) continue;
        const it = dr.item, col = RARITY_COLORS[it.rarity] || "#38bdf8";
        const bob = Math.sin(t * 4.2 + dr.uid) * 5;
        const pos = P3(dr.x, dr.y, 12 + bob), gpos = P3(dr.x, dr.y, 0);
        const gx = gpos[0], gy = gpos[1], sx = pos[0], sy = pos[1];
        rc.depthItems.push({
          kind: "loot", y: dr.y, z: 4,
          sxMin: gx - 24 * sc, sxMax: gx + 24 * sc, syMin: sy - 58 * sc, syMax: gy + 12 * sc,
          order: rc.orderSeq++,
          draw: function () {
            ctx.save();
            const bg = ctx.createLinearGradient(gx, gy, gx, gy - 54 * sc);
            bg.addColorStop(0, col); bg.addColorStop(1, "rgba(0,0,0,0)");
            ctx.globalAlpha = 0.28 + 0.1 * Math.sin(t * 5 + dr.uid); ctx.fillStyle = bg;
            ctx.fillRect(gx - 5 * sc, gy - 54 * sc, 10 * sc, 54 * sc);
            ctx.globalAlpha = 0.92; ctx.fillStyle = "rgba(8,10,16,0.45)";
            ctx.beginPath(); ctx.ellipse(gx, gy + 3 * sc, 14 * sc, 5 * sc, 0, 0, Math.PI * 2); ctx.fill();
            const stickerKey = A.getGearStickerKey ? A.getGearStickerKey(it) : "";
            const sImg = (stickerKey && A.sprites) ? A.sprites.get(stickerKey) : null;
            if (sImg) {
              const sSz = 38 * sc;
              ctx.drawImage(sImg, sx - sSz * 0.5, sy - sSz * 0.58, sSz, sSz);
            } else {
              ctx.fillStyle = col; ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = Math.max(1.2, 1.8 * sc);
              ctx.beginPath(); ctx.moveTo(sx, sy - 11 * sc); ctx.lineTo(sx + 10 * sc, sy); ctx.lineTo(sx, sy + 11 * sc); ctx.lineTo(sx - 10 * sc, sy); ctx.closePath(); ctx.fill(); ctx.stroke();
            }
            ctx.restore();
          },
        });
      }
    }

    function computeGearPowerScore(item) {
      const g = A.engine && A.engine.state;
      if (g && typeof g._computeGearPowerScore === "function") return g._computeGearPowerScore(item);
      if (!item || item.valid === false) return 0;
      if (item.isStarter && !(item.upgradeLvl > 0) && !(item.dmgPct || item.hpBonus || item.armorBonus || item.critPct || item.blinkRange || item.spdPct || item.goldPct)) return 2;
      const lv = Number(item.upgradeLvl) || 0, rar = Number(item.rarity) || 0, u = 1 + lv * 0.22 + lv * lv * 0.04;
      const s = Math.round(
        (Number(item.hpBonus) || 0) * u + ((Number(item.armorBonus) || 0) + Math.floor(lv / 2)) * 12 +
        (Number(item.dmgPct) || 0) * u * 3 + ((Number(item.critPct) || 0) + lv) * 3 +
        (Number(item.swingSpdPct) || 0) * 2.5 + (Number(item.slashReachBonus) || 0) * 1.4 +
        (Number(item.blinkRange) || 0) * u / 3 + (Number(item.blinkCdPct) || 0) * 4 +
        (Number(item.spdPct) || 0) * 2 + (Number(item.lifesteal) || 0) * 5 +
        (Number(item.goldPct) || 0) * 1.8 + rar * 6 + lv * 6
      );
      return Math.max(1, s);
    }

    // Lap 8: Non-Blocking 3-Choice Level-Up Perk Draft bar (1/2/3 keyboard, gamepad, click/touch, 12s auto-pick fallback)
    let perkBarEl = null, perkLastKey = "", perkKeyBound = false;
    let prevPadLeft = false, prevPadRight = false, prevPadDown = false;

    function pickLevelUpChoice(idx) {
      const g = A.engine && A.engine.state;
      if (!g || !g.pendingLevelUpDraft || typeof g._applyLevelUpPerk !== "function") return;
      const picked = g._applyLevelUpPerk(idx);
      if (picked && A.voiceBarkPlayer && A.voiceBarkPlayer.triggerReactiveBark) {
        A.voiceBarkPlayer.triggerReactiveBark({ trigger: "level_up_perk", perkId: picked.id, floorNum: g.floorNum || 1 });
      }
      perkLastKey = "";
      if (perkBarEl) perkBarEl.classList.add("hidden");
    }

    function ensurePerkDraftUi() {
      if (typeof document === "undefined") return null;
      if (!perkKeyBound && typeof window !== "undefined") {
        perkKeyBound = true;
        window.addEventListener("keydown", function (ev) {
          const g = A.engine && A.engine.state;
          if (!g || g.phase !== "playing" || g.demoMode || !g.pendingLevelUpDraft) return;
          const tag = ev.target && ev.target.tagName ? String(ev.target.tagName).toLowerCase() : "";
          if (tag === "input" || tag === "textarea" || tag === "select") return;
          const k = ev.key || "";
          if (k === "1" || k === "2" || k === "3") {
            ev.preventDefault();
            pickLevelUpChoice(Number(k) - 1);
          }
        });
      }
      if (!perkBarEl) {
        const host = document.getElementById("gameStage") || document.body;
        if (!host) return null;
        perkBarEl = A.el("div", { id: "levelUpPerkBar", className: "bb-perk-draft-bar hidden", role: "region", "aria-label": "Level Up Perk Choice" });
        host.appendChild(perkBarEl);
      }
      return perkBarEl;
    }

    function syncLevelUpPerkDraftUi() {
      const g = A.engine && A.engine.state;
      const draft = g && g.pendingLevelUpDraft;
      if (!draft || !Array.isArray(draft.choices) || !draft.choices.length) {
        if (perkBarEl) perkBarEl.classList.add("hidden");
        perkLastKey = "";
        return;
      }
      const curRoomKey = (g.floorNum || 0) + ":" + (g.roomX || 0) + ":" + (g.roomY || 0);
      const elapsed = Math.max(0, (g.time || 0) - (draft.createdAt || 0));
      const rem = Math.max(0, (draft.dur || 12) - elapsed);
      // Clean non-blocking auto-pick fallback: never stall bots or players on timeout, demo, room exit, or end
      if (g.demoMode || g.phase === "gameover" || g.phase === "victory" || rem <= 0 || curRoomKey !== draft.roomKey) {
        pickLevelUpChoice(draft.sel || 0);
        return;
      }
      if (g.phase !== "playing" || A.mapExpanded) {
        if (perkBarEl) perkBarEl.classList.add("hidden");
        return;
      }
      // Gamepad non-conflicting D-pad L/R to highlight, D-pad Down to pick
      if (typeof navigator !== "undefined" && navigator.getGamepads) {
        const pads = navigator.getGamepads();
        const pad = pads && pads[0];
        if (pad && pad.buttons) {
          const lNow = Boolean(pad.buttons[14] && pad.buttons[14].pressed);
          const rNow = Boolean(pad.buttons[15] && pad.buttons[15].pressed);
          const dNow = Boolean(pad.buttons[13] && pad.buttons[13].pressed);
          if (lNow && !prevPadLeft) draft.sel = (draft.sel + 2) % draft.choices.length;
          if (rNow && !prevPadRight) draft.sel = (draft.sel + 1) % draft.choices.length;
          if (dNow && !prevPadDown) { prevPadDown = dNow; pickLevelUpChoice(draft.sel || 0); return; }
          prevPadLeft = lNow; prevPadRight = rNow; prevPadDown = dNow;
        }
      }
      const bar = ensurePerkDraftUi();
      if (!bar) return;
      const secTxt = String(Math.ceil(rem)) + "s";
      const renderKey = String(draft.level) + ":" + String(draft.sel || 0) + ":" + secTxt + ":" + draft.choices.map(function (c) { return c.id; }).join(",");
      if (renderKey !== perkLastKey) {
        perkLastKey = renderKey;
        A.clearEl(bar);
        bar.appendChild(A.el("div", { className: "bb-perk-draft-head" }, [
          A.el("span", { className: "bb-perk-draft-title", textContent: "LEVEL " + String(draft.level) + " PERK · PICK [1/2/3] OR TAP" }),
          A.el("span", { className: "bb-perk-timer", textContent: "AUTO " + secTxt }),
        ]));
        const grid = A.el("div", { className: "bb-perk-draft-grid" });
        for (let i = 0; i < draft.choices.length; i += 1) {
          const pk = draft.choices[i];
          const btn = A.el("button", {
            type: "button",
            className: "bb-perk-card" + (i === (draft.sel || 0) ? " bb-perk-sel" : ""),
            "aria-label": "Pick perk " + pk.name + ": " + pk.shortDesc,
          }, [
            A.el("div", { className: "bb-perk-card-top" }, [
              A.el("span", { className: "bb-perk-key", textContent: String(i + 1) }),
              A.el("span", { className: "bb-perk-tag", textContent: pk.tag || "PERK" }),
            ]),
            A.el("div", { className: "bb-perk-name", textContent: pk.name }),
            A.el("div", { className: "bb-perk-desc", textContent: pk.shortDesc }),
          ]);
          btn.addEventListener("click", (function (choiceIdx) {
            return function (ev) { ev.stopPropagation(); pickLevelUpChoice(choiceIdx); };
          })(i));
          grid.appendChild(btn);
        }
        bar.appendChild(grid);
      }
      bar.classList.remove("hidden");
    }

    function syncGroundLootUi() {
      syncLevelUpPerkDraftUi();
      const g = A.engine && A.engine.state;
      const inPlay = Boolean(g && g.phase === "playing" && !g.demoMode && !A.mapExpanded);
      if (codexPill) {
        const bossLb = Boolean(A._lastBossLbActive || (g && (g.bossBanter || g.bossIntroPending)));
        const cn = (inPlay && !bossLb) ? g.codexNotice : null;
        if (cn && cn.life > 0) {
          const cid = cn.id || 0;
          if (cid !== lastCodexId) {
            lastCodexId = cid;
            const tierRoman = cn.tier >= 3 ? "III" : (cn.tier === 2 ? "II" : "I");
            const shortNm = String(cn.name || "Unit").slice(0, 22);
            codexPill.textContent = "Codex · " + shortNm + (cn.tier > 1 ? " (T" + tierRoman + ")" : "");
          }
          codexPill.classList.remove("hidden");
        } else { lastCodexId = -1; codexPill.classList.add("hidden"); }
      }
      if (!lootCard) return;
      const rm = inPlay && A.engine.curRoom ? A.engine.curRoom() : null;
      const near = (rm && A.engine.getNearestGroundLoot) ? A.engine.getNearestGroundLoot(rm, 86) : null;
      if (!near || !near.item) { activeLootUid = 0; lastLootKey = ""; lootCard.classList.add("hidden"); return; }
      const it = near.item;
      activeLootUid = near.uid;
      const rawEq = (Array.isArray(g.equipped) && typeof it.slot === "number") ? g.equipped[it.slot] : null;
      const eq = (rawEq && rawEq.valid !== false && (typeof rawEq.slot !== "number" || rawEq.slot === it.slot)) ? rawEq : null;
      const cmp = (g && typeof g._compareGearPower === "function")
        ? g._compareGearPower(it, eq)
        : { itPwr: computeGearPowerScore(it), eqPwr: eq ? computeGearPowerScore(eq) : 0, delta: computeGearPowerScore(it) - (eq ? computeGearPowerScore(eq) : 0) };
      const key = String(near.uid) + ":" + String(cmp.itPwr) + ":" + String(cmp.eqPwr);
      if (key !== lastLootKey) {
        lastLootKey = key;
        const delta = cmp.delta;
        const rarName = RARITY_NAMES[it.rarity] || "Common", slotName = SLOT_NAMES[it.slot] || "Gear";
        const stats = A.engine.formatGearDiffParts ? A.engine.formatGearDiffParts(it, null) : [];
        if (lootIcon && A.makeGearStickerEl && A.clearEl) { A.clearEl(lootIcon); lootIcon.appendChild(A.makeGearStickerEl(it, "bb-gs-sm")); }
        if (lootTitle) { lootTitle.textContent = it.name; lootTitle.dataset.rar = String(it.rarity || 0); }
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

    A.computeGearPowerScore = computeGearPowerScore;

    A.getPickupStandeeCanvas = getPickupStandeeCanvas;
    A.getGroundLootStandeeCanvas = getGroundLootStandeeCanvas;
    A.pushOverworldItemStandees = pushOverworldItemStandees;
    A.drawOverworldItemOverlays = drawOverworldItemOverlays;
    A.renderGroundLoot = renderGroundLoot;
    A.syncGroundLootUi = syncGroundLootUi;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
