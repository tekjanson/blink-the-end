(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // Row 77 + Row 129: Paper-cut gear stickers, icon-stat pills, AND dynamic layered
  // equipped-gear sprite overlay (boots, cloak/armor, weapon silhouette, visor/crest)
  // shared across 2D gameplay, Inventory paperdoll, and 3D Boston standees!
  // WebView 74 clean: no optional chaining, nullish coalescing, or rounded-rect canvas helper.
  root.BlinkClient.attachGearVisuals = function attachGearVisuals(A) {
    const SLOT_FALLBACK_KEYS = ["gear-weapon-0", "gear-armor-0", "gear-boots-0", "gear-charm-0"];

    function clampIdx(v, lo, hi) {
      const n = Number(v) || 0;
      return n < lo ? lo : (n > hi ? hi : n);
    }

    function getGearStickerKey(it) {
      if (!it || typeof it !== "object") return SLOT_FALLBACK_KEYS[0];
      const slot = Number(it.slot) || 0;
      if (slot === 0) return "gear-weapon-" + String(clampIdx(it.gunId, 0, 3));
      if (slot === 1) return "gear-armor-" + String(clampIdx(it.rarity, 0, 3));
      if (slot === 2) return "gear-boots-" + String(clampIdx(it.rarity, 0, 3));
      if (slot === 3) return "gear-charm-" + String(clampIdx(it.rarity, 0, 3));
      return SLOT_FALLBACK_KEYS[clampIdx(slot, 0, 3)];
    }

    function classifyBootStyle(boots) {
      if (!boots || typeof boots !== "object") return null;
      const name = String(boots.name || "").toLowerCase();
      const rar = clampIdx(boots.rarity, 0, 3);
      const upg = Number(boots.upgradeLvl || boots.upg || 0);
      const hasBlink = (Number(boots.blinkRange) || 0) > 0 || (Number(boots.blinkCdPct) || 0) > 0;
      const hasArmor = (Number(boots.armorBonus) || 0) > 0 || (Number(boots.hpBonus) || 0) >= 20;
      const hasSpeed = (Number(boots.spdPct) || 0) >= 8;

      if (name.indexOf("ember") >= 0 || name.indexOf("flame") >= 0 || name.indexOf("molten") >= 0 || name.indexOf("forge") >= 0 || rar >= 3) {
        return {
          kind: "ember-sabatons",
          body: "#431407",
          cuff: "#c2410c",
          trim: "#fbbf24",
          sole: "#fb923c",
          glow: "#f97316",
          accent: "ember",
          tier: rar + (upg >= 2 ? 1 : 0),
        };
      }
      if (name.indexOf("frost") >= 0 || name.indexOf("cryo") >= 0 || name.indexOf("ice") >= 0 || name.indexOf("glacier") >= 0) {
        return {
          kind: "frost-runners",
          body: "#0c4a6e",
          cuff: "#38bdf8",
          trim: "#e0f2fe",
          sole: "#7dd3fc",
          glow: "#bae6fd",
          accent: "frost",
          tier: rar + (upg >= 2 ? 1 : 0),
        };
      }
      if (name.indexOf("blink") >= 0 || name.indexOf("phase") >= 0 || name.indexOf("neon") >= 0 || name.indexOf("volt") >= 0 || name.indexOf("rift") >= 0 || hasBlink || rar === 2) {
        return {
          kind: "neon-treads",
          body: "#1e1b4b",
          cuff: rar === 2 ? "#7c3aed" : "#0284c7",
          trim: rar === 2 ? "#e879f9" : "#38bdf8",
          sole: "#22d3ee",
          glow: rar === 2 ? "#c084fc" : "#38bdf8",
          accent: "neon",
          tier: rar + (upg >= 2 ? 1 : 0),
        };
      }
      if (name.indexOf("iron") >= 0 || name.indexOf("steel") >= 0 || name.indexOf("plate") >= 0 || name.indexOf("greave") >= 0 || name.indexOf("heavy") >= 0 || hasArmor || rar === 1) {
        return {
          kind: "iron-greaves",
          body: "#334155",
          cuff: "#64748b",
          trim: "#cbd5e1",
          sole: "#1e293b",
          glow: "#93c5fd",
          accent: "steel",
          tier: rar + (upg >= 2 ? 1 : 0),
        };
      }
      if (hasSpeed || upg > 0 || name.indexOf("runner") >= 0 || name.indexOf("boot") >= 0 || name.indexOf("tread") >= 0 || name.indexOf("stride") >= 0) {
        return {
          kind: "leather-runners",
          body: "#5c341d",
          cuff: "#92400e",
          trim: "#f59e0b",
          sole: "#292524",
          glow: "#fbbf24",
          accent: "leather",
          tier: rar + (upg >= 1 ? 1 : 0),
        };
      }
      return {
        kind: "leather-runners",
        body: "#5c341d",
        cuff: "#854d0e",
        trim: "#d97706",
        sole: "#1c1917",
        glow: "#f59e0b",
        accent: "leather",
        tier: 0,
      };
    }

    function classifyArmorStyle(armor) {
      if (!armor || typeof armor !== "object") return null;
      const rar = clampIdx(armor.rarity, 0, 3);
      const upg = Number(armor.upgradeLvl || armor.upg || 0);
      const name = String(armor.name || "").toLowerCase();
      if (rar === 0 && upg === 0 && !(Number(armor.armorBonus) > 0) && name.indexOf("coat") < 0 && name.indexOf("cloak") < 0 && name.indexOf("vest") < 0 && name.indexOf("plate") < 0) {
        return null;
      }
      if (rar >= 3) return { main: "#78350f", cloak: "#92400e", trim: "#fde047", accent: "#fb923c", tier: 3 };
      if (rar === 2) return { main: "#3b0764", cloak: "#581c87", trim: "#e879f9", accent: "#c084fc", tier: 2 };
      if (rar === 1) return { main: "#0c4a6e", cloak: "#1e3a5f", trim: "#38bdf8", accent: "#7dd3fc", tier: 1 };
      return { main: "#334155", cloak: "#3f4c5e", trim: "#cbd5e1", accent: "#94a3b8", tier: upg > 0 ? 1 : 0 };
    }

    function classifyCharmStyle(charm) {
      if (!charm || typeof charm !== "object") return null;
      const rar = clampIdx(charm.rarity, 0, 3);
      const upg = Number(charm.upgradeLvl || charm.upg || 0);
      if (rar === 0 && upg === 0) return null;
      if (rar >= 3) return { col: "#fde047", glow: "#f59e0b", kind: "halo" };
      if (rar === 2) return { col: "#e879f9", glow: "#a855f7", kind: "crest" };
      return { col: "#38bdf8", glow: "#0ea5e9", kind: "visor" };
    }

    function classifyElementAura(wpn, arm, boots) {
      const txt = [wpn && wpn.name, wpn && wpn.weaponTag, wpn && wpn.weaponMod, arm && arm.name, boots && boots.name].filter(Boolean).join(" ").toLowerCase();
      const gid = wpn && typeof wpn.gunId === "number" ? (wpn.gunId % 4) : -1;
      const maxRar = Math.max((wpn && wpn.rarity) || 0, (arm && arm.rarity) || 0, (boots && boots.rarity) || 0);
      if (/frost|cryo|ice|glacier/.test(txt) || gid === 0) return { kind: "frost", col: "#38bdf8", glow: "#bae6fd", rim: "#7dd3fc", rar: maxRar };
      if (/ember|flame|molten|forge|solar|slag|pyro/.test(txt) || gid === 3) return { kind: "ember", col: "#f59e0b", glow: "#fde047", rim: "#fb923c", rar: maxRar };
      if (/arc|volt|tesla|overload|plasma|phase|rift/.test(txt) || gid === 2) return { kind: "arc", col: "#c084fc", glow: "#e879f9", rim: "#a855f7", rar: maxRar };
      const rarCols = ["#94a3b8", "#38bdf8", "#c084fc", "#facc15"];
      const c = (wpn && wpn.weaponColor) || rarCols[clampIdx(maxRar, 0, 3)];
      return { kind: "kinetic", col: c, glow: "#fef9c3", rim: c, rar: maxRar };
    }

    function drawPainterlyBootTrim(ctx, bx, by, bw, bh, rot, style, isFront) {
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(rot);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      const baseAlpha = isFront ? 0.72 : 0.46;

      // Soft painterly ankle-cuff shimmer (zero thick black cartoon outlines or blocky fills!)
      const cuffGrad = ctx.createLinearGradient(0, -bh * 0.48, 0, bh * 0.34);
      cuffGrad.addColorStop(0, style.cuff);
      cuffGrad.addColorStop(0.55, style.body);
      cuffGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = baseAlpha * 0.48;
      ctx.fillStyle = cuffGrad;
      ctx.beginPath();
      ctx.ellipse(0, -bh * 0.08, bw * 0.46, bh * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();

      // Delicate fitted luminous cuff & sole rim highlights tailored to each boot archetype
      ctx.globalAlpha = baseAlpha * 0.92;
      ctx.strokeStyle = style.trim;
      ctx.lineWidth = Math.max(0.9, bw * 0.11);
      if (style.kind === "neon-treads") {
        // Sleek cyan sole rail + faint ankle phase chevron
        ctx.beginPath();
        ctx.moveTo(-bw * 0.36, bh * 0.28);
        ctx.quadraticCurveTo(bw * 0.10, bh * 0.34, bw * 0.50, bh * 0.24);
        ctx.stroke();
        ctx.strokeStyle = style.glow;
        ctx.globalAlpha = baseAlpha * 0.72;
        ctx.beginPath();
        ctx.moveTo(-bw * 0.20, -bh * 0.18);
        ctx.lineTo(bw * 0.08, -bh * 0.26);
        ctx.lineTo(bw * 0.24, -bh * 0.14);
        ctx.stroke();
      } else if (style.kind === "ember-sabatons") {
        // Forged molten-amber heel ember + thin gilded shin accent
        ctx.beginPath();
        ctx.moveTo(bw * 0.06, -bh * 0.34);
        ctx.quadraticCurveTo(bw * 0.26, -bh * 0.04, bw * 0.44, bh * 0.22);
        ctx.stroke();
        const eg = ctx.createRadialGradient(-bw * 0.18, bh * 0.18, 0, -bw * 0.18, bh * 0.18, bw * 0.42);
        eg.addColorStop(0, style.glow);
        eg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = baseAlpha * 0.85;
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(-bw * 0.18, bh * 0.18, bw * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else if (style.kind === "frost-runners") {
        // Delicate ice-blue cuff rim & frosted sole gleam
        ctx.beginPath();
        ctx.moveTo(-bw * 0.34, -bh * 0.28);
        ctx.quadraticCurveTo(0, -bh * 0.22, bw * 0.32, -bh * 0.28);
        ctx.moveTo(-bw * 0.22, bh * 0.28);
        ctx.lineTo(bw * 0.46, bh * 0.26);
        ctx.stroke();
      } else if (style.kind === "iron-greaves") {
        // Thin brushed-steel shin ridge & knee specular gleam
        ctx.beginPath();
        ctx.moveTo(bw * 0.08, -bh * 0.34);
        ctx.lineTo(bw * 0.18, bh * 0.16);
        ctx.stroke();
        ctx.fillStyle = style.trim;
        ctx.globalAlpha = baseAlpha * 0.78;
        ctx.beginPath();
        ctx.arc(bw * 0.06, -bh * 0.30, Math.max(0.9, bw * 0.10), 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Warm subtle leather ankle-strap shimmer (blends natively with painterly boots)
        ctx.globalAlpha = baseAlpha * 0.56;
        ctx.beginPath();
        ctx.moveTo(-bw * 0.26, -bh * 0.22);
        ctx.quadraticCurveTo(0, -bh * 0.16, bw * 0.28, -bh * 0.22);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Shared Painterly Gear Overlay: sleek, thin-edged, proportionally fitted highlights
    // over the 512px cel hero (zero cartoon outlines or silhouette distortion!).
    function drawHeroGearOverlay(ctx, cx, cy, drawW, drawH, facing, heroObj, animPhase) {
      if (!ctx || drawH <= 4) return;
      const g = (heroObj && heroObj.equipped) ? heroObj : ((A.engine && A.engine.state) || null);
      const eq = (g && Array.isArray(g.equipped)) ? g.equipped : [];
      const wpn = eq[0] || null;
      const arm = eq[1] || null;
      const boots = eq[2] || null;
      const charm = eq[3] || null;
      const dir = (facing != null && facing < 0) ? -1 : 1;
      const phase = typeof animPhase === "number" ? animPhase : ((g && g.walkPhase) || 0);
      const moving = Boolean(heroObj && typeof heroObj.moving === "boolean"
        ? heroObj.moving
        : (g && Math.hypot(g.pvx || 0, g.pvy || 0) > 26));
      const airborne = Boolean(heroObj && typeof heroObj.airborne === "boolean"
        ? heroObj.airborne
        : (g && ((g.pz || 0) - (g.groundZ || 0) > 6 || g.gliding)));
      const slashing = Boolean(heroObj && typeof heroObj.slashing === "boolean"
        ? heroObj.slashing
        : (g && (g.slashT || 0) > 0));
      const t = (g && g.time) || 0;
      const sc = drawH / 98;
      const w = drawW > 0 ? drawW : drawH * 0.60;

      ctx.save();
      ctx.translate(cx, cy);
      if (dir < 0) ctx.scale(-1, 1);

      const elemAura = classifyElementAura(wpn, arm, boots);

      // 1. Soft Painterly Armor / Cloak Rim Shimmer & Cloak Trim Tint
      const armStyle = classifyArmorStyle(arm);
      if (armStyle && (armStyle.tier >= 1 || Boolean(heroObj && heroObj.isPreview))) {
        const sway = moving ? Math.sin(phase * 1.35) * 3.0 * sc : Math.sin(t * 2.2) * 1.2 * sc;
        const shY = -drawH * 0.14;
        const hemY = drawH * 0.18 + (airborne ? -4 * sc : 0);
        const trimCol = armStyle.tier >= 1 ? armStyle.trim : elemAura.rim;
        const cloakTint = armStyle.tier >= 1 ? armStyle.cloak : elemAura.col;
        ctx.save();
        ctx.lineCap = "round";
        const hemGrad = ctx.createLinearGradient(-w * 0.10, shY, -w * 0.36 - sway, hemY);
        hemGrad.addColorStop(0, "rgba(0,0,0,0)");
        hemGrad.addColorStop(0.50, cloakTint);
        hemGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = (heroObj && heroObj.isPreview ? 0.38 : 0.28) + Math.min(0.22, armStyle.tier * 0.07);
        ctx.fillStyle = hemGrad;
        ctx.beginPath();
        ctx.moveTo(-w * 0.10, shY);
        ctx.quadraticCurveTo(-w * 0.30 - sway * 0.5, shY + drawH * 0.16, -w * 0.34 - sway, hemY);
        ctx.lineTo(-w * 0.16 - sway * 0.3, hemY + 2 * sc);
        ctx.quadraticCurveTo(-w * 0.12, shY + drawH * 0.12, -w * 0.04, shY + 4 * sc);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = heroObj && heroObj.isPreview ? 0.78 : 0.62;
        ctx.strokeStyle = trimCol;
        ctx.lineWidth = Math.max(1.1, (1.35 + armStyle.tier * 0.2) * sc);
        ctx.beginPath();
        ctx.moveTo(-w * 0.19, shY + 1 * sc);
        ctx.quadraticCurveTo(0, shY + 5 * sc, w * 0.16, shY + 1 * sc);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Fitted Painterly Boot Trim & Elemental Stride Aura
      const bootStyle = classifyBootStyle(boots);
      if (bootStyle && (bootStyle.tier >= 1 || bootStyle.kind !== "leather-runners" || Number(boots && boots.spdPct) > 0 || Boolean(heroObj && heroObj.isPreview))) {
        const stride = moving ? Math.sin(phase * 1.35) : 0;
        const liftA = moving ? Math.max(0, Math.cos(phase * 1.35)) * 3.5 * sc : 0;
        const liftB = moving ? Math.max(0, -Math.cos(phase * 1.35)) * 3.5 * sc : 0;
        const footBaseY = drawH * 0.42;
        const bw = Math.max(6, 9.2 * sc);
        const bh = Math.max(8, 12.2 * sc);
        const tuckY = airborne ? -4.5 * sc : 0;
        const backX = -w * 0.11 - stride * 6.5 * sc;
        const backY = footBaseY - liftB + tuckY;
        const frontX = w * 0.10 + stride * 6.5 * sc;
        const frontY = footBaseY - liftA + tuckY;

        if (bootStyle.tier >= 1 || Boolean(heroObj && heroObj.isPreview)) {
          ctx.save();
          const ag = ctx.createRadialGradient(0, footBaseY + bh * 0.20 + tuckY * 0.4, 0, 0, footBaseY + bh * 0.20 + tuckY * 0.4, bw * 2.15);
          ag.addColorStop(0, bootStyle.glow);
          ag.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = (heroObj && heroObj.isPreview ? 0.34 : 0.24) + Math.min(0.18, bootStyle.tier * 0.05);
          ctx.fillStyle = ag;
          ctx.beginPath();
          ctx.ellipse(0, footBaseY + bh * 0.20 + tuckY * 0.4, bw * 2.15, bh * 0.48, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = bootStyle.trim;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = Math.max(1.0, 1.15 * sc);
          ctx.beginPath();
          ctx.ellipse(0, footBaseY + bh * 0.22 + tuckY * 0.4, bw * 1.45, bh * 0.28, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        drawPainterlyBootTrim(ctx, backX, backY, bw, bh, airborne ? 0.16 : (-stride * 0.20), bootStyle, false);
        drawPainterlyBootTrim(ctx, frontX, frontY, bw, bh, airborne ? 0.12 : (stride * 0.18), bootStyle, true);
      }

      // 3. Unmistakable Elemental Weapon Glow / Aura (Frost cyan shimmer, Ember amber edge, Arc violet spark)
      if (wpn && A.getHeroVisualGrowth && g) {
        const vg = A.getHeroVisualGrowth(g);
        const isPrev = Boolean(heroObj && heroObj.isPreview);
        const hasDistinctWpn = (isPrev || vg.sidearmRar >= 1 || vg.sidearmUpg >= 1 || slashing || Boolean(wpn.weaponTag));
        if (hasDistinctWpn) {
          const wCol = elemAura.col || vg.edgeColor || "#38bdf8";
          const wGlow = elemAura.glow || "#fef9c3";
          const hx = w * 0.24, hy = -drawH * 0.02;
          const bLen = (slashing ? 23 : (isPrev ? 21 : 17)) * sc;
          const bAng = slashing ? -0.18 : -0.62 + Math.sin(t * 2.8) * 0.04;
          const pulse = 0.82 + 0.18 * Math.sin(t * 5.2);
          ctx.save();
          ctx.translate(hx, hy);
          ctx.rotate(bAng);
          const sheath = ctx.createRadialGradient(bLen * 0.58, 0, 0, bLen * 0.58, 0, bLen * 0.72);
          sheath.addColorStop(0, wCol);
          sheath.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = (isPrev ? 0.42 : 0.28) * pulse;
          ctx.fillStyle = sheath;
          ctx.beginPath();
          ctx.ellipse(bLen * 0.58, 0, bLen * 0.72, (4.8 + vg.weaponTier * 0.8) * sc, 0, 0, Math.PI * 2);
          ctx.fill();
          const bg = ctx.createLinearGradient(0, 0, bLen, 0);
          bg.addColorStop(0, "rgba(255,255,255,0)");
          bg.addColorStop(0.32, wCol);
          bg.addColorStop(1, wGlow);
          ctx.globalAlpha = slashing ? 0.90 : ((isPrev ? 0.76 : 0.54) + Math.min(0.24, vg.sidearmRar * 0.08));
          ctx.strokeStyle = bg;
          ctx.lineWidth = Math.max(1.4, (2.0 + vg.weaponTier * 0.38) * sc);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(bLen, 0);
          ctx.stroke();
          ctx.globalAlpha = (slashing || isPrev ? 0.82 : 0.52) * pulse;
          if (elemAura.kind === "frost") {
            ctx.fillStyle = wGlow;
            ctx.beginPath();
            ctx.moveTo(bLen * 0.82, -3.5 * sc); ctx.lineTo(bLen * 0.98, 0);
            ctx.lineTo(bLen * 0.82, 3.5 * sc); ctx.lineTo(bLen * 0.66, 0); ctx.closePath(); ctx.fill();
          } else if (elemAura.kind === "arc") {
            ctx.strokeStyle = wGlow; ctx.lineWidth = Math.max(1.1, 1.3 * sc);
            ctx.beginPath();
            ctx.moveTo(bLen * 0.25, -2.5 * sc); ctx.lineTo(bLen * 0.50, 3.0 * sc);
            ctx.lineTo(bLen * 0.72, -3.2 * sc); ctx.lineTo(bLen * 0.96, 1.4 * sc); ctx.stroke();
          } else {
            ctx.fillStyle = wGlow;
            ctx.beginPath(); ctx.arc(bLen * 0.80, 0, (2.8 + vg.weaponTier * 0.6) * sc, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
      }

      // 4. Subtle Translucent Charm Crest / Brow Glimmer (zero blocky hat/visor!)
      const charmStyle = classifyCharmStyle(charm);
      if (charmStyle) {
        const headY = -drawH * 0.34;
        ctx.save();
        ctx.lineCap = "round";
        if (charmStyle.kind === "halo") {
          const hp = 0.75 + 0.25 * Math.sin(t * 4.5);
          ctx.strokeStyle = charmStyle.col;
          ctx.lineWidth = Math.max(0.9, 1.2 * sc);
          ctx.globalAlpha = 0.52 * hp;
          ctx.beginPath();
          ctx.ellipse(0, headY - 10 * sc, 9 * sc, 2.4 * sc, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (charmStyle.kind === "crest") {
          const ribSway = Math.sin(t * 4.4 + phase) * 2.5 * sc;
          ctx.strokeStyle = charmStyle.col;
          ctx.lineWidth = Math.max(1.0, 1.3 * sc);
          ctx.globalAlpha = 0.58;
          ctx.beginPath();
          ctx.moveTo(-w * 0.14, headY - 1 * sc);
          ctx.quadraticCurveTo(-w * 0.26, headY - 2 * sc + ribSway, -w * 0.34, headY + 4 * sc + ribSway);
          ctx.stroke();
        } else {
          const vg2 = ctx.createRadialGradient(w * 0.08, headY, 0, w * 0.08, headY, 6 * sc);
          vg2.addColorStop(0, charmStyle.col);
          vg2.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = 0.45;
          ctx.fillStyle = vg2;
          ctx.beginPath();
          ctx.arc(w * 0.08, headY, 6 * sc, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();
    }

    function makeHeroWeaponSvg(iconKind, accentCol, rar) {
      const ns = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(ns, "svg");
      svg.setAttribute("viewBox", "0 0 64 64");
      svg.setAttribute("class", "bb-gear-sticker-svg");
      svg.setAttribute("aria-hidden", "true");
      const add = (tag, attrs) => {
        const node = document.createElementNS(ns, tag);
        const ks = Object.keys(attrs);
        for (let i = 0; i < ks.length; i += 1) node.setAttribute(ks[i], String(attrs[ks[i]]));
        svg.appendChild(node);
        return node;
      };
      const col = accentCol || "#38bdf8";
      const rim = rar >= 3 ? "#fef08a" : (rar === 2 ? "#e9d5ff" : "#e2e8f0");
      if (["rail-wrench", "pipe-wrench", "lance", "cleaver"].includes(iconKind)) {
        const heavy = iconKind === "pipe-wrench" || iconKind === "cleaver";
        add("path", { d: heavy ? "M9 50 L32 23 L29 13 L52 5 L57 13 L40 20 L44 26 L57 21 L54 31 L40 34 L18 58 Z"
          : "M7 52 L34 24 Q30 8 47 6 L41 17 L48 23 L59 15 Q59 33 41 32 L14 59 Z", fill: heavy ? "#785645" : "#52647c", stroke: rim, "stroke-width": 2 });
        add("path", { d: "M13 52 L34 30 M36 27 L43 31", stroke: col, "stroke-width": heavy ? 5 : 3, fill: "none" });
        add("circle", { cx: 14, cy: 52, r: 2.5, fill: "#101825" });
      } else if (iconKind === "gauntlets" || iconKind === "staff") {
        add("path", { d: "M16 55 L12 35 L5 24 L9 19 L20 26 L20 9 L27 7 L30 18 L32 5 L39 6 L40 18 L44 10 L51 12 L50 24 L55 20 L59 25 L49 43 L46 56 Z", fill: "#37465d", stroke: rim, "stroke-width": 2 });
        add("path", { d: "M15 47 L48 46 M23 34 L32 23 L42 33 L33 41 Z", fill: "#0f172a", stroke: col, "stroke-width": 3 });
        add("circle", { cx: 33, cy: 33, r: 4, fill: col });
      } else {
        // Marcy: Combat Knife / Twin Blade
        add("line", { x1: 12, y1: 50, x2: 25, y2: 37, stroke: "#475569", "stroke-width": 5.5, "stroke-linecap": "round" });
        add("line", { x1: 21, y1: 31, x2: 31, y2: 41, stroke: col, "stroke-width": 3.5, "stroke-linecap": "round" });
        add("polygon", { points: "26,34 54,10 47,29 31,39", fill: "#e2e8f0", stroke: rim, "stroke-width": 1.8 });
        add("line", { x1: 28, y1: 33, x2: 53, y2: 11, stroke: col, "stroke-width": 2.4, "stroke-linecap": "round" });
      }
      return svg;
    }

    function makeGearStickerEl(it, sizeCls) {
      const rar = it ? clampIdx(it.rarity, 0, 3) : 0;
      const isHeroWeapon = Boolean(it && Number(it.slot) === 0 && typeof document !== "undefined" && document.createElementNS);
      let visual = null;
      if (isHeroWeapon) {
        let iconKind = it.weaponIconKind || "";
        let accentCol = it.weaponColor || "";
        if (!iconKind && A.engine && A.engine.state && A.content && A.content.HEROES) {
          const hero = A.content.HEROES[A.engine.state.heroIdx] || A.content.HEROES[0];
          const wSpec = (A.content.getHeroWeaponSpec && hero) ? A.content.getHeroWeaponSpec(hero.id, it.gunId || 0) : null;
          if (wSpec) { iconKind = wSpec.iconKind; if (!accentCol) accentCol = wSpec.color; }
        }
        visual = makeHeroWeaponSvg(iconKind || "knife", accentCol || "#38bdf8", rar);
      } else {
        const key = getGearStickerKey(it);
        const url = (A.sprites && A.sprites.getUrl) ? A.sprites.getUrl(key) : "";
        const img = document.createElement("img");
        img.className = "bb-gear-sticker-img";
        img.src = url;
        img.alt = (it && it.name) ? it.name : "Gear";
        img.decoding = "async";
        visual = img;
      }
      return A.el("div", {
        className: "bb-gear-sticker bb-gs-rar-" + String(rar) + (sizeCls ? " " + sizeCls : ""),
      }, [visual]);
    }

    const STAT_SPECS = [
      { key: "dmgPct",          ico: "⚔", unit: "%", label: "Damage" },
      { key: "hpBonus",         ico: "❤", unit: "",  label: "HP" },
      { key: "armorBonus",      ico: "🛡", unit: "",  label: "Armor" },
      { key: "blinkRange",      ico: "⚡", unit: "",  label: "Range" },
      { key: "blinkCdPct",      ico: "⏱", unit: "%", label: "Cooldown" },
      { key: "critPct",         ico: "🎯", unit: "%", label: "Crit" },
      { key: "swingSpdPct",     ico: "✦", unit: "%", label: "Swing" },
      { key: "slashReachBonus", ico: "↔", unit: "",  label: "Reach" },
      { key: "spdPct",          ico: "💨", unit: "%", label: "Speed" },
      { key: "lifesteal",       ico: "🩸", unit: "%", label: "Leech" },
      { key: "goldPct",         ico: "🪙", unit: "%", label: "Gold" },
    ];

    function makeGearStatPills(it, compareTo, maxCount) {
      const pills = [];
      if (!it) return pills;
      const limit = maxCount || 5;
      const rar = clampIdx(it.rarity, 0, 3);
      const rarCls = rar > 0 ? (" bb-pill-rar-" + String(rar)) : "";
      if (it.weaponTag) {
        pills.push(A.el("span", {
          className: "bb-stat-pill bb-pill-mod" + rarCls,
          title: it.weaponMod || it.weaponTag,
          textContent: "✦ " + it.weaponTag,
        }));
      }
      for (let i = 0; i < STAT_SPECS.length; i += 1) {
        const sp = STAT_SPECS[i];
        const v = Number(it[sp.key]) || 0;
        const cv = compareTo ? (Number(compareTo[sp.key]) || 0) : 0;
        const diff = compareTo ? (v - cv) : v;
        if (compareTo) {
          if (diff === 0 && v === 0) continue;
          if (diff === 0) continue;
        } else {
          if (v === 0) continue;
        }
        const cls = compareTo
          ? (diff > 0 ? "bb-stat-pill bb-pill-up" : "bb-stat-pill bb-pill-down")
          : ("bb-stat-pill" + rarCls);
        const valStr = (diff > 0 ? "+" : "") + String(diff) + sp.unit;
        pills.push(A.el("span", {
          className: cls,
          title: sp.label + " " + valStr,
          textContent: sp.ico + " " + valStr + " " + sp.label,
        }));
        if (pills.length >= limit) break;
      }
      if (!pills.length && it.score) {
        pills.push(A.el("span", {
          className: "bb-stat-pill" + rarCls,
          textContent: "Power " + String(it.score),
        }));
      }
      return pills;
    }

    A.classifyElementAura = classifyElementAura;
    A.classifyBootStyle = classifyBootStyle;
    A.drawHeroGearOverlay = drawHeroGearOverlay;
    root.BlinkClient.drawHeroGearOverlay = drawHeroGearOverlay;
    A.getGearStickerKey = getGearStickerKey;
    A.makeGearStickerEl = makeGearStickerEl;
    A.makeGearStatPills = makeGearStatPills;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
