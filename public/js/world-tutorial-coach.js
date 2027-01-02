(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // Diegetic In-World Tutorial Coach (replaces legacy bottom-left HTML card/pill).
  // Layer 1: Subtle floating world-space keycap/thumb glyphs attached directly to Marcy,
  //          crates, Arthur, and street exits — zero persistent SaaS chrome!
  // Layer 2: Brief radial-spotlight slow-mo beats ONLY on first-ever mechanic moments
  //          (e.g. Charles River guard strike, post-F1-Boss first Blink Execute).

  function drawKeyPill(ctx, x, y, text, sub, accent, alpha) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha == null ? 1 : alpha));
    ctx.font = "800 12px ui-sans-serif, system-ui, sans-serif";
    var w1 = ctx.measureText(text).width;
    var w2 = 0;
    if (sub) {
      ctx.font = "600 10px ui-sans-serif, system-ui, sans-serif";
      w2 = ctx.measureText(sub).width;
    }
    var pw = Math.max(w1, w2) + 26;
    var ph = sub ? 38 : 26;
    var rx = x - pw * 0.5;
    var ry = y - ph * 0.5;
    var r = 6;
    ctx.fillStyle = "rgba(14, 19, 31, 0.92)";
    ctx.strokeStyle = accent || "#d4a95a";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(rx + r, ry);
    ctx.lineTo(rx + pw - r, ry); ctx.quadraticCurveTo(rx + pw, ry, rx + pw, ry + r);
    ctx.lineTo(rx + pw, ry + ph - r); ctx.quadraticCurveTo(rx + pw, ry + ph, rx + pw - r, ry + ph);
    ctx.lineTo(rx + r, ry + ph); ctx.quadraticCurveTo(rx, ry + ph, rx, ry + ph - r);
    ctx.lineTo(rx, ry + r); ctx.quadraticCurveTo(rx, ry, rx + r, ry);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = accent || "#fef3c7";
    ctx.font = "800 12px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(text, x, sub ? (ry + 13) : (ry + ph * 0.5));
    if (sub) {
      ctx.fillStyle = "#f3ead8";
      ctx.font = "600 10px ui-sans-serif, system-ui, sans-serif";
      ctx.fillText(sub, x, ry + 27);
    }
    ctx.restore();
  }

  root.BlinkClient.attachWorldTutorialCoach = function attachWorldTutorialCoach(A) {
    var movedDone = false;
    var startX = null;
    var startY = null;
    var slashDone = false;

    function isTouch() {
      return Boolean(A.isTouchUiActive && A.isTouchUiActive());
    }

    function render(ctx, rc) {
      if (!ctx || !rc || !rc.g || !rc.rm) return;
      var g = rc.g;
      var rm = rc.rm;
      if (g.phase !== "playing" || g.demoMode) return;
      if (A.coachTipsMode === "off") return;

      var WX = rc.WX;
      var WY = rc.WY;
      var P3 = rc.P3 || function (vx, vy) { return [WX(vx), WY(vy)]; };
      var sc = rc.sc || 1;
      var t = g.time || 0;
      var bob = Math.sin(t * 4.2) * 5;
      var pt = function (wx, wy, wz) { return P3(wx, wy, wz || 0); };

      // Track first real movement / slash organically (zero persistent boxes once learned)
      if (startX === null) { startX = g.px; startY = g.py; }
      if (!movedDone && Math.hypot(g.px - startX, g.py - startY) > 75) movedDone = true;
      if (!slashDone && (g.slashT > 0 || g.cratesSmashed > 0 || g.kills > 0)) slashDone = true;

      // Layer 2: Intentional Radial Spotlight Slow-Mo Beat
      if (g.coachSlowMo && g.coachSlowMo.active) {
        var tx = WX(g.coachSlowMo.targetX != null ? g.coachSlowMo.targetX : g.px);
        var ty = WY(g.coachSlowMo.targetY != null ? g.coachSlowMo.targetY : g.py);
        var rSpot = Math.max(92, Math.min(180, 128 * sc));
        ctx.save();
        var grad = ctx.createRadialGradient(tx, ty, rSpot * 0.45, tx, ty, Math.max(rc.W, rc.H) * 0.85);
        grad.addColorStop(0, "rgba(4, 8, 18, 0)");
        grad.addColorStop(0.28, "rgba(4, 8, 18, 0.25)");
        grad.addColorStop(1, "rgba(4, 8, 18, 0.72)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, rc.wy0 || 0, rc.W, rc.vh || rc.H);
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(tx, ty, rSpot * (0.94 + 0.06 * Math.sin(t * 7)), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        var msg = g.coachSlowMo.text || "STRIKE!";
        var subMsg = g.coachSlowMo.sub || (isTouch() ? "Tap HIT" : "Press [F] / Click");
        drawKeyPill(ctx, tx, Math.max((rc.wy0 || 0) + 64, ty - rSpot * 0.82), msg, subMsg, "#fde047", 0.98);
        return;
      }

      function isGamepad() {
        return Boolean(A.padDirectConnected);
      }
      function moveHint() {
        return isTouch() ? "DRAG TO MOVE" : (isGamepad() ? "STICK / D-PAD" : "WASD / ARROWS");
      }
      var coopPeerCount = (A.abP2pCoop && typeof A.abP2pCoop.getPeerCount === "function") ? A.abP2pCoop.getPeerCount() : 0;

      // Row 134: Concise plain-English 1-line bottom safe-edge onboarding guide for the first 5 minutes
      // Explains HP/Flask/Minimap, Blink/Parry/Execute, Caches/Gear Bag, and Boston -> Steward Tower goal.
      function drawBottomGuideStrip(lineText, accentCol) {
        if (!lineText) return;
        var W = rc.W || 1280;
        var H = rc.H || 720;
        var L = rc.L || {};
        var pb = L.padB != null ? L.padB : 8;
        var touchOn = isTouch();
        // Keep strictly clear of touch joystick (left) & touch buttons (right) and portrait bottom tray
        var leftClear = touchOn ? (L.isPortraitPhone ? 10 : 122) : 16;
        var rightClear = touchOn ? (L.isPortraitPhone ? 10 : 154) : 16;
        var maxW = Math.max(180, W - leftClear - rightClear);
        var yBase = L.isPortraitPhone ? ((rc.wy0 || 0) + (rc.vh || H) - 18) : (H - pb - 16);
        // Hide immediately whenever ANY story dialogue, boss banter, boss kill-cam, unlock banner, or card hand is active!
        var dir = rc.dirSnap || null;
        var hasDialogue = Boolean(
          g.bostonDialog || g.prologueDialog || g.dialog || g.bossBanter ||
          (g.activeVignetteBark && g.activeVignetteBark.timer > 0)
        );
        var hasKillOrUnlock = Boolean(
          g.killCam || (g.killCamT || 0) > 0 || g.unlockBanner || g.recentUnlock ||
          (dir && (dir.active || (dir.letterbox || 0) > 0.02))
        );
        var hasDiscoveryFloat = Array.isArray(g.texts) && g.texts.some(function (ft) {
          return ft && String(ft.text || "").indexOf("DISCOVERED") >= 0;
        });
        if (hasDialogue || hasKillOrUnlock || hasDiscoveryFloat || (g.roomHand && g.roomHand.length > 0 && !rm.cleared)) return;
        ctx.save();
        var fontPx = W < 820 ? 10 : 11.5;
        ctx.font = "700 " + String(fontPx) + "px ui-sans-serif, system-ui, sans-serif";
        var tw = ctx.measureText(lineText).width;
        var pw = Math.min(maxW, Math.round(tw + 24));
        var ph = W < 820 ? 22 : 25;
        var cx = leftClear + (maxW * 0.5);
        var rx = cx - pw * 0.5;
        var ry = yBase - ph * 0.5;
        ctx.fillStyle = "rgba(14, 19, 31, 0.86)";
        ctx.strokeStyle = accentCol || "rgba(208, 168, 92, 0.62)";
        ctx.lineWidth = 1.2;
        ctx.fillRect(rx, ry, pw, ph);
        ctx.strokeRect(rx, ry, pw, ph);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#f3ead8";
        ctx.fillText(lineText, cx, yBase + 0.5, pw - 14);
        ctx.restore();
      }

      function resolveFirst5MinTip() {
        var touchOn = isTouch();
        var gpOn = isGamepad();
        var hitKey = touchOn ? "HIT" : (gpOn ? "[X]" : "[F]");
        var jumpKey = touchOn ? "JUMP" : (gpOn ? "[B]" : "[Space]");
        var blinkKey = touchOn ? "Hold BLINK" : (gpOn ? "Hold [LB]" : "Hold [Shift/RMB]");
        var bagKey = touchOn ? "Tap Gear Bag" : (gpOn ? "[Select]" : "Press [I]");
        var flaskKey = touchOn ? "Tap Flask" : (gpOn ? "[Y]" : "Press [R]");
        var hasBlink = Boolean(A.engine && A.engine.hasMechanic && A.engine.hasMechanic("blink"));
        var hasBagLoot = Array.isArray(g.bag) && g.bag.length > 0;
        var hasGroundLoot = Array.isArray(rm.groundLoot) && rm.groundLoot.length > 0;
        var hasEnemies = Array.isArray(g.enemies) && g.enemies.length > 0;

        if (rm.isPrologue) {
          if (rm.bostonCache && !rm.bostonCache.claimed) {
            return { text: "Goal: Head East through Boston to Steward Tower · Open glowing Salvage Caches & " + bagKey + " to equip Gear", col: "#facc15" };
          }
          if (hasEnemies) {
            return { text: "Combat: " + hitKey + " 3-hit combo · " + jumpKey + " jump · Strike red flashes to Parry · Red bar = HP, Top-right = Map", col: "#fb923c" };
          }
          if (rm.archetype === "oak_home") {
            return { text: "Red bar = HP · Top-right = Mini-Map (tap to expand) · Walk East across Boston to Steward Tower", col: "#38bdf8" };
          }
          if (rm.archetype === "tower_gate") {
            return { text: "Steward Tower Gate ahead — approach to enter Floor 1, or keep exploring Boston East for bonus loot", col: "#fde047" };
          }
          return { text: "Follow Oak St East toward Steward Tower · " + bagKey + " opens Gear (Boots, Armor & Blade)", col: "#7dd3fc" };
        }
        // Inside Steward Tower (Floors 1-2 onboarding, auto-retires once player clears 4+ rooms & has no unequipped loot)
        if ((g.floorNum || 1) > 2 && (g.roomsCleared || 0) >= 4) return null;
        if (hasGroundLoot) {
          return { text: "Gear dropped! Walk over loot to equip Boots/Weapons directly, or " + bagKey + " to swap anytime", col: "#34d399" };
        }
        if (hasBagLoot && (g.roomsCleared || 0) <= 3) {
          return { text: "New Gear in Bag! " + bagKey + " to equip Boots, Armor or Blade upgrades — your hero sprite updates live", col: "#34d399" };
        }
        if (hasEnemies) {
          if (hasBlink) {
            return { text: blinkKey + " to aim Blink · Release on bleeding red foes to Execute · " + hitKey + " Parries attacks · " + flaskKey + " heals", col: "#38bdf8" };
          }
          return { text: "Strike " + hitKey + " (3-hit combo) · " + jumpKey + " to dodge/plunge · Time " + hitKey + " on red '!' to Parry · " + flaskKey + " heals", col: "#fb923c" };
        }
        if (rm.cleared && (g.roomsCleared || 0) <= 3) {
          return { text: "Room clear! Walk through any open doorway · Top-right Mini-Map tracks Boss (B), Relics (R) & Shop ($)", col: "#fde047" };
        }
        return null;
      }

      var onboardingTip = resolveFirst5MinTip();
      if (onboardingTip) drawBottomGuideStrip(onboardingTip.text, onboardingTip.col);

      // Layer 1: Diegetic World-Space Micro-Prompts (Floor 0 Streets of Boston + F1 Start Courtyard)
      if (rm.isPrologue) {
        if (rm.doors & 1 && Math.abs(g.px - 960) < 180 && g.py < 420 && !A.engine.interactPrompt()) {
          var northRm = (g.rooms3d && g.rooms3d[0] && g.rooms3d[0][g.roomY - 1]) ? g.rooms3d[0][g.roomY - 1][g.roomX] : null;
          var nTitle = rm.archetype === "oak_home" ? "↑ BEACON HILL" : (northRm && northRm.prologueLabel ? ("↑ " + northRm.prologueLabel) : "↑ NORTH");
          var nSub = rm.archetype === "oak_home" ? "Optional · Tower east →" : "";
          drawKeyPill(ctx, WX(960), WY(320), nTitle, nSub, "#fde68a", 0.94);
        } else if (rm.doors & 4 && g.py > 680 && !A.engine.interactPrompt()) {
          drawKeyPill(ctx, WX(960), WY(790), "↓ RETURN TO OAK STREET", rm.prologueLabel, "#fde68a", 0.94);
        } else if (rm.archetype === "oak_home") {
          if (A.engine.interactPrompt()) return;
          if (!movedDone) {
            var mp = pt(g.px, g.py, coopPeerCount > 0 ? 235 : 160);
            var minCoopY = (rc.wy0 || 0) + ((rc.L && rc.L.hudH) ? rc.L.hudH + 46 : 96);
            var mpY = coopPeerCount > 0 ? Math.max(minCoopY, mp[1] - 42 * sc) : mp[1];
            drawKeyPill(ctx, mp[0], mpY + bob, moveHint(), "Walk east to Steward Tower", "#e2be74", 0.94);
          } else {
            var ea = pt(Math.min(1760, g.px + 185), 540, 40);
            drawKeyPill(ctx, ea[0], ea[1] + bob * 0.4, "OAK ST →", "", "#fbbf24", 0.76);
          }
        } else if (rm.archetype === "oak_avenue") {
          if (!slashDone && g.crates && g.crates.length > 0) {
            var c0 = g.crates[0];
            var cp = pt(c0.x, c0.y, 72);
            drawKeyPill(ctx, cp[0], cp[1] + bob, isTouch() ? "TAP HIT" : "[F] SMASH", "3-Hit Combo", "#fbbf24", 0.92);
          } else if (g.enemies && g.enemies.length > 0) {
            var en = g.enemies[0];
            var ep = pt(en.x, en.y, 88);
            drawKeyPill(ctx, ep[0], ep[1] + bob, isTouch() ? "TAP HIT ×3" : "[F] ×3", "Clear Sweeper", "#f97316", 0.88);
          } else {
            var bp = pt(1720, 540, 40);
            drawKeyPill(ctx, bp[0], bp[1] + bob * 0.4, "BRIDGE →", "", "#fbbf24", 0.82);
          }
        } else if (rm.archetype === "charles_bridge") {
          if (!g.prologueArthurMet) {
            var ap = pt(690, 509, 128);
            drawKeyPill(ctx, ap[0], ap[1] + bob, "ARTHUR", "Bridge Keeper", "#fde68a", 0.92);
          } else {
            var gp = pt(1720, 540, 40);
            drawKeyPill(ctx, gp[0], gp[1] + bob * 0.4, "TOWER GATE →", "", "#fbbf24", 0.82);
          }
        } else if (rm.archetype === "tower_gate") {
          var hasGatePrompt = Boolean(A.engine && A.engine.interactPrompt && A.engine.interactPrompt());
          if (!hasGatePrompt) {
            var gtp = pt(1230, 420, 175);
            var gxClamp = Math.max(120, Math.min(gtp[0], (rc.W || 1280) - 220));
            drawKeyPill(ctx, gxClamp, Math.max((rc.wy0 || 0) + 96, gtp[1] + bob), "FRONT GATE", "Approach to enter", "#fde047", 0.94);
          }
          if (rm.doors & 2) {
            var exP = pt(1680, 560, 40);
            var exClamp = Math.min((rc.W || 1280) - 140, exP[0]);
            var eyClamp = Math.max((rc.wy0 || 0) + 320, exP[1]);
            drawKeyPill(ctx, exClamp, eyClamp + bob * 0.4, "EXPLORE BOSTON →", "Walk east past tower", "#7dd3fc", 0.92);
          }
        } else if (rm.archetype === "back_bay" || rm.archetype === "boston_common" || rm.archetype === "harborwalk" || rm.archetype === "south_station" || rm.archetype === "seaport_market") {
          var labelMap = {
            back_bay: (rm.doors & 4) ? "↓ SOUTH STATION · → COMMON" : "BOSTON COMMON →",
            boston_common: (rm.doors & 4) ? "↓ SOUTH STATION · → HARBOR" : "HARBORWALK →",
            harborwalk: "← BOSTON COMMON",
            south_station: "↑ TOWER EAST · → SEAPORT",
            seaport_market: "← SOUTH STATION",
          };
          var dirTxt = labelMap[rm.archetype] || "";
          if (dirTxt && g.px > 420 && g.px < 1500) {
            var dp = pt(rm.archetype === "harborwalk" || rm.archetype === "seaport_market" ? 360 : 1580, 580, 40);
            var dyC = Math.max((rc.wy0 || 0) + 300, dp[1]);
            var dxC = Math.max(130, Math.min((rc.W || 1280) - 150, dp[0]));
            drawKeyPill(ctx, dxC, dyC + bob * 0.35, dirTxt, rm.prologueLabel, "#7dd3fc", 0.84);
          }
        }
        return;
      }

      // First-time Floor 1 Courtyard subtle prompt (fades out once player moves & attacks)
      if (g.floorNum === 1 && !movedDone && rm.type === 1) {
        var baseF1Y = WY(g.py - (coopPeerCount > 0 ? 225 : 142));
        var f1Y = Math.min((rc.wy0 || 0) + (rc.vh || rc.H || 720) - 56, Math.max((rc.wy0 || 0) + 92, baseF1Y));
        drawKeyPill(ctx, WX(g.px), f1Y + bob * 0.5, moveHint(), "Explore open doorway", "#e2be74", 0.90);
      }
    }

    A.worldTutorialCoach = { render: render };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
