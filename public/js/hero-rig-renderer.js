(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachHeroRigRenderer = function attachHeroRigRenderer(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
    // Shared gear appearance resolver (W96): keeps inventory preview, gameplay & co-op remote rendering consistent
    function resolveHeroGearAppearance(heroIdx, equipped, fallbackColor) {
      const heroObj = HEROES[heroIdx] || HEROES[0] || {};
      const baseCol = fallbackColor || heroObj.color || "#38bdf8";
      const eq = Array.isArray(equipped) ? equipped : [];
      const wpn = eq[SLOT_SIDEARM] || null;
      const arm = eq[SLOT_ARMOR] || null;
      const boots = eq[SLOT_BOOTS] || null;
      const charm = eq[SLOT_CHARM] || null;
      const wpnRar = (wpn && wpn.rarity) || 0;
      const wpnUpg = (wpn && (wpn.upgradeLvl || wpn.upg)) || 0;
      const armRar = (arm && arm.rarity) || 0;
      const armUpg = (arm && (arm.upgradeLvl || arm.upg)) || 0;
      const bootsRar = (boots && boots.rarity) || 0;
      const bootsUpg = (boots && (boots.upgradeLvl || boots.upg)) || 0;
      const charmRar = (charm && charm.rarity) || 0;
      const charmUpg = (charm && (charm.upgradeLvl || charm.upg)) || 0;
      const armorCol = armRar > 0 ? (RARITY_COLORS[armRar] || baseCol) : baseCol;
      const weaponCol = (wpn && wpn.weaponColor) || (wpnRar > 0 ? (RARITY_COLORS[wpnRar] || baseCol) : baseCol);
      const bootStyle = (A.classifyBootStyle && boots) ? A.classifyBootStyle(boots) : null;
      return {
        armorColor: armorCol,
        armorAccent: armUpg >= 3 ? "#fef08a" : armorCol,
        armorAlpha: 0.58 + Math.min(0.32, armUpg * 0.06),
        armorWidth: 2.0 + Math.min(1.4, armUpg * 0.25),
        weaponRimColor: weaponCol,
        bootStyle: bootStyle,
        hasUpgradedArmor: armRar >= 1 || armUpg >= 1,
        hasUpgradedWeapon: wpnRar >= 1 || wpnUpg >= 1,
        hasUpgradedBoots: bootsRar >= 1 || bootsUpg >= 1 || Boolean(bootStyle && bootStyle.kind !== "leather-runners"),
        hasUpgradedCharm: charmRar >= 1 || charmUpg >= 1,
        sig: [heroIdx || 0, wpnRar, wpnUpg, (wpn && wpn.name) || "", armRar, armUpg, (arm && arm.name) || "", bootsRar, bootsUpg, (boots && boots.name) || "", charmRar, charmUpg, (charm && charm.name) || ""].join(":"),
      };
    }
    root.BlinkClient.resolveHeroGearAppearance = resolveHeroGearAppearance;

  function renderHeroRig(c, g, pex, pey, sc, facing, aimAng, gliding, moving, drawGroundShadow = true, shadowY = null, airHeight = null, faceBlendOverride = null) {
    const hero = HEROES[g.heroIdx] || HEROES[0];
    const heroColor = hero.color || "#38bdf8";
    const vg = A.getHeroVisualGrowth(g);
    const gearLook = resolveHeroGearAppearance(g.heroIdx, g.equipped, heroColor);
    const rigImg = A.sprites.get("hero-rig-atlas");
    const arm = g.equipped[SLOT_ARMOR];
    const armRar = vg.armorRar;
    const armUpg = vg.armorUpg;
    const gunId = vg.gunId;
    const sidearmColor = vg.edgeColor;
    const flip = facing < 0;
    const dir = flip ? -1 : 1;
    const ak = hero.animKit || { style: "acrobat", strideFreq: 1.35, hopAmp: 4.5, idleFreq: 3.4, idleAmp: 2.4, maxLean: 16, hoverBase: 0 };
    const akStyle = ak.style || "acrobat";
    const celKeyMap = { "hero-glass-phantom": "hero-marcy", "hero-bonk-knight": "hero-arthur", "hero-auto-striker": "hero-lexi", "hero-data-breaker": "hero-miller" };
    let celId = null;
    if (A.castRegistry && A.castRegistry.entries && typeof A.castRegistry.entries === "object") {
      for (const [cid, ent] of Object.entries(A.castRegistry.entries)) {
        const gb = ent && ent.gameBinding;
        if (gb && gb.role === "hero" && gb.spriteKey === hero.spriteKey) { celId = cid; break; }
      }
    }
    const sbHero = A._abSandboxHero && A._abSandboxHero.id ? A._abSandboxHero : null;
    if (sbHero) celId = sbHero.id;
    else if (!celId) celId = celKeyMap[hero.spriteKey] || null;
    if (!A.celPlayer && root.PocketCelPlayer && root.PocketCelPlayer.createCelPlayer) {
      A.celPlayer = root.PocketCelPlayer.createCelPlayer({ baseUrl: "./assets/cel-sheets" });
    }
    if (A.celPlayer && celId && !sbHero) {
      A.celPlayer.requestSheet(celId);
      A.celPlayer.requestSheet("fx-slash-arc");
      A.celPlayer.requestSheet("fx-blink-burst");
    }
    const useCel = Boolean(celId && A.celPlayer && A.celPlayer.isSheetReady(celId));
    const supMotion = useCel;
    // Sub-step render time: idle bob / hover sample between fixed 60Hz sim ticks (smooth on 90-120Hz screens)
    const t = g.time + (c === A.ctx && g.phase === "playing" ? (A.renderLerpT || 0) : 0);
    const slashing = g.slashT > 0;
    const aimingBlink = g.blinkAiming;
    const airH = airHeight != null ? Math.max(0, airHeight) : Math.max(0, g.pz - (g.groundZ || 0));
    const isAirborne = gliding || airH > 5;
    const stepHop = (!supMotion && !isAirborne && moving && ak.hopAmp > 0) ? Math.abs(Math.sin(g.walkPhase * ak.strideFreq)) * ak.hopAmp * sc : 0;
    const hoverY = (!supMotion && akStyle === "levitator") ? (ak.hoverBase + Math.sin(t * ak.idleFreq) * ak.idleAmp) * sc : 0;
    const idleBob = (supMotion || akStyle === "levitator" || moving || isAirborne) ? 0 : Math.sin(t * ak.idleFreq) * ak.idleAmp * sc;
    const stompSquash = (!supMotion && !isAirborne && moving && akStyle === "juggernaut") ? (1 - Math.abs(Math.cos(g.walkPhase * ak.strideFreq)) * 0.08) : 1;
    const skateTilt = (!supMotion && !isAirborne && moving && akStyle === "skater") ? Math.sin(g.walkPhase * 0.9) * 5 : 0;
    const spinRot = (g.spinT || 0) > 0 ? ((0.34 - g.spinT) / 0.34) * Math.PI * 2 * dir : 0;
    // Row 136: 2D Jump animation polish (takeoff stretch, apex tuck, landing squash recovery)
    const landSqFrac = (c === A.ctx && (A._heroLandSquashT || 0) > 0) ? Math.sin(((A._heroLandSquashT || 0) / 0.16) * Math.PI) : 0;
    const pvzVal = g.pvz || 0;
    let jumpScaleX = 1, jumpScaleY = 1, jumpLean = 0;
    if (isAirborne && !gliding) {
      if (pvzVal > 90) {
        jumpScaleY = 1.11; jumpScaleX = 0.91; jumpLean = 4;
      } else if (airH > 18 && Math.abs(pvzVal) <= 150) {
        jumpScaleY = 0.94; jumpScaleX = 1.05; jumpLean = moving ? 9 : 4;
      } else if (pvzVal < -120) {
        jumpScaleY = 1.06; jumpScaleX = 0.95; jumpLean = -3;
      }
    } else if (landSqFrac > 0.01) {
      jumpScaleY = 1 - landSqFrac * 0.14;
      jumpScaleX = 1 + landSqFrac * 0.14;
    }
    const lungeX = (useCel ? 1 : (1 + Math.max(-0.18, Math.min(0.28, g.lungeStretch || 0)))) * jumpScaleX;
    const syStretch = (supMotion ? 1 : ((g.squashY || 1) * stompSquash)) * jumpScaleY;
    const maxL = ak.maxLean != null ? ak.maxLean : 16;
    const rawLean = (g.bodyLean != null ? g.bodyLean : (gliding ? 14 : (aimingBlink ? 10 : (slashing ? 8 : (moving ? 6 : 0))))) + skateTilt;
    const leanDeg = supMotion ? jumpLean : Math.max(-maxL, Math.min(maxL, rawLean + jumpLean));
    const flash = g.pFlash > 0;
    const baseX = pex;
    const baseY = pey - 2 * sc + idleBob - stepHop - hoverY + landSqFrac * 4.5 * sc;
    const rigSc = sc * 0.78;
    const syGround = shadowY != null ? shadowY : pey + 40 * sc;
    const altScale = Math.max(0.32, 1 - airH / 200);

    const activeRoom = A.engine.curRoom();
    const vMap = activeRoom && activeRoom.visionMap;
    const vLightOn = Boolean(vMap && A.abHd2dLighting && A.abHd2dLighting.isEnabled && A.abHd2dLighting.isEnabled());
    const vDepthSc = (vMap && A.abSpriteLighting && A.abSpriteLighting.computeDepthScale) ? A.abSpriteLighting.computeDepthScale(g.py, vMap) : 1.0;
    const vLightInfo = (vLightOn && A.abHd2dLighting.getDominantLightVec) ? A.abHd2dLighting.getDominantLightVec(vMap, g.px, g.py, g.pz || 0, g.time || 0) : null;
    // 1. Ground shadow + distinct per-hero ground-ring flair (no fake floating charm orb!)
    if (vMap && A.abSpriteLighting && A.abSpriteLighting.drawProjectedShadow) {
      A.abSpriteLighting.drawProjectedShadow(c, pex, syGround, 31 * vDepthSc, airH, sc, vLightInfo);
    } else if (drawGroundShadow) {
      c.fillStyle = "rgba(2,4,10," + (0.52 * altScale).toFixed(2) + ")";
      c.beginPath();
      c.ellipse(pex, syGround, 32 * sc * altScale, 9 * sc * altScale, 0, 0, Math.PI * 2);
      c.fill();
    }
    A.drawGlowOn(c, pex, syGround - 6 * sc, 36 * sc * altScale, heroColor, akStyle === "levitator" ? 0.36 : 0.30);
    c.save();
    c.strokeStyle = heroColor;
    c.globalAlpha = 0.85 * altScale;
    c.lineWidth = Math.max(1.5, (akStyle === "juggernaut" ? 2.9 : 2.2) * sc);
    if (akStyle === "juggernaut") {
      // Heavy segmented hexagonal bulkhead ground ring
      c.beginPath();
      for (let hi = 0; hi < 6; hi += 1) {
        const ha = (hi / 6) * Math.PI * 2;
        const hx = pex + Math.cos(ha) * 29 * sc * altScale;
        const hy = syGround + Math.sin(ha) * 8.5 * sc * altScale;
        if (hi === 0) c.moveTo(hx, hy); else c.lineTo(hx, hy);
      }
      c.closePath();
      c.stroke();
    } else {
      c.beginPath();
      c.ellipse(pex, syGround, 26 * sc * altScale, 7.5 * sc * altScale, 0, 0, Math.PI * 2);
      c.stroke();
    }
    if (akStyle === "acrobat" && moving) {
      // Twin-dash chevrons behind Marcy
      c.globalAlpha = 0.72 * altScale;
      c.lineWidth = Math.max(1.4, 2 * sc);
      for (let di = 0; di < 2; di += 1) {
        const cx = pex - dir * (22 + di * 10) * sc;
        const cy = syGround - (2 - di) * sc;
        c.beginPath();
        c.moveTo(cx - dir * 5 * sc, cy - 4 * sc);
        c.lineTo(cx, cy);
        c.lineTo(cx - dir * 5 * sc, cy + 4 * sc);
        c.stroke();
      }
    } else if (akStyle === "skater" && moving) {
      // Twin neon speed-skate energy streaks trailing on the ground plane
      c.strokeStyle = "#d8b4fe";
      c.globalAlpha = 0.78 * altScale;
      c.lineWidth = Math.max(1.6, 2.2 * sc);
      for (let si = 0; si < 2; si += 1) {
        const oyLine = syGround + (si === 0 ? -3 : 3) * sc;
        c.beginPath();
        c.moveTo(pex - dir * 8 * sc, oyLine);
        c.lineTo(pex - dir * (34 + si * 8) * sc, oyLine);
        c.stroke();
      }
    } else if (akStyle === "levitator") {
      // Rotating flat golden rune ticks etched into the ground shadow ellipse
      c.strokeStyle = "#fef08a";
      c.globalAlpha = 0.85 * altScale;
      c.lineWidth = Math.max(1.4, 1.9 * sc);
      for (let ri = 0; ri < 6; ri += 1) {
        const ra = t * 1.4 + (ri / 6) * Math.PI * 2;
        const rx0 = pex + Math.cos(ra) * 20 * sc * altScale;
        const ry0 = syGround + Math.sin(ra) * 5.8 * sc * altScale;
        const rx1 = pex + Math.cos(ra) * 31 * sc * altScale;
        const ry1 = syGround + Math.sin(ra) * 9.0 * sc * altScale;
        c.beginPath();
        c.moveTo(rx0, ry0);
        c.lineTo(rx1, ry1);
        c.stroke();
      }
    }
    if (armRar > 0 || armUpg > 0) {
      c.strokeStyle = RARITY_COLORS[armRar];
      c.globalAlpha = 0.72 * altScale;
      c.lineWidth = Math.max(1, 1.5 * sc);
      c.beginPath();
      c.ellipse(pex, syGround, 31 * sc * altScale, 9.5 * sc * altScale, 0, 0, Math.PI * 2);
      c.stroke();
    }
    // Subtle outer "Boundary of Growth" contour ring as reach/upgrades accumulate
    if (vg.reachScale > 1.04 || vg.growthScore >= 2) {
      const growRX = (33 + (vg.reachScale - 1) * 40 + Math.min(8, vg.growthScore * 0.6)) * sc * altScale;
      const growRY = growRX * 0.29;
      c.save();
      c.setLineDash([6 * sc, 5 * sc]);
      c.strokeStyle = vg.edgeColor;
      c.globalAlpha = 0.42 * altScale;
      c.lineWidth = Math.max(1.0, 1.35 * sc);
      c.beginPath();
      c.ellipse(pex, syGround, growRX, growRY, 0, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
    c.restore();

    // 2. Mechanical Folding Steel-Strut Glider Harness Wings (Row 10 — replaces flat diamonds!)
    if (gliding && !sbHero) {
      const wingFlap = Math.sin(t * 7.5) * 5;
      const wx = baseX - dir * 2 * rigSc;
      const wy = baseY - 18 * rigSc;
      const wingSpan = (76 + wingFlap * 1.1) * rigSc;
      const wingH = (26 - wingFlap * 0.4) * rigSc;
      const gliderImg = A.sprites.get ? A.sprites.get("prop-glider-harness") : null;
      c.save();
      if (gliderImg) {
        const gw = 128 * rigSc, gh = 64 * rigSc;
        c.translate(wx, wy);
        c.rotate(wingFlap * 0.014 * dir);
        c.drawImage(gliderImg, -gw * 0.5, -gh * 0.55, gw, gh);
      } else {
        for (const side of [-1, 1]) {
          // Canvas membrane panels between mechanical steel ribs
          c.fillStyle = side < 0 ? "rgba(71,62,54,0.92)" : "rgba(56,64,74,0.92)";
          c.strokeStyle = "#1c1614";
          c.lineWidth = Math.max(1.5, 2.2 * sc);
          c.beginPath();
          c.moveTo(wx, wy + 2 * rigSc);
          c.lineTo(wx + side * wingSpan * 0.34, wy - wingH * 0.92);
          c.lineTo(wx + side * wingSpan * 0.78, wy - wingH * 0.62);
          c.lineTo(wx + side * wingSpan, wy + 2 * rigSc);
          c.quadraticCurveTo(wx + side * wingSpan * 0.72, wy + 12 * rigSc, wx + side * wingSpan * 0.50, wy + 8 * rigSc);
          c.quadraticCurveTo(wx + side * wingSpan * 0.28, wy + 14 * rigSc, wx, wy + 10 * rigSc);
          c.closePath();
          c.fill(); c.stroke();
          // Articulated brass/steel folding wing struts
          c.strokeStyle = "#d4b27a";
          c.lineWidth = Math.max(1.4, 2.0 * sc);
          c.beginPath();
          c.moveTo(wx, wy + 4 * rigSc);
          c.lineTo(wx + side * wingSpan * 0.34, wy - wingH * 0.90);
          c.moveTo(wx, wy + 4 * rigSc);
          c.lineTo(wx + side * wingSpan * 0.78, wy - wingH * 0.60);
          c.moveTo(wx + side * wingSpan * 0.34, wy - wingH * 0.90);
          c.lineTo(wx + side * wingSpan * 0.50, wy + 8 * rigSc);
          c.moveTo(wx + side * wingSpan * 0.78, wy - wingH * 0.60);
          c.lineTo(wx + side * wingSpan, wy + 2 * rigSc);
          c.stroke();
        }
        // Central steel backpack harness frame & brass hinge bolts
        c.fillStyle = "#334155"; c.strokeStyle = "#1c1614"; c.lineWidth = Math.max(1.2, 1.8 * sc);
        c.fillRect(wx - 7 * rigSc, wy - 4 * rigSc, 14 * rigSc, 18 * rigSc);
        c.strokeRect(wx - 7 * rigSc, wy - 4 * rigSc, 14 * rigSc, 18 * rigSc);
        c.fillStyle = "#eab308";
        c.beginPath(); c.arc(wx - 5 * rigSc, wy + 2 * rigSc, 2.5 * rigSc, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(wx + 5 * rigSc, wy + 2 * rigSc, 2.5 * rigSc, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }

    // 3. Unique 4-frame animated hero sprite sheet with Paper Mario 2D card-flip turn
    // Sheet layout is [0 idle, 1 run-A, 2 run-B, 3 action]. Idle HOLDS frame 0 (breathing comes from the
    // smooth idleBob) and runs stride 1<->2 only — never popping between idle/run/attack silhouettes,
    // which differ ~7-20% in height and read as heavy jitter once the sprite is enlarged.
    let animFrame = 0;
    if (slashing || aimingBlink) animFrame = 3;
    else if (isAirborne) animFrame = 2;
    else if (moving) animFrame = 1 + (Math.floor(g.walkPhase * 1.35) % 2);

    const fb = faceBlendOverride != null ? faceBlendOverride : (typeof g.faceBlend === "number" ? g.faceBlend : dir);
    const cardFlip = A.paperMath && A.paperMath.computeCardFlip ? A.paperMath.computeCardFlip(fb) : { scaleX: Math.abs(fb) < 0.14 ? (fb < 0 ? -0.14 : 0.14) : fb, edgeDarken: 0 };
    const flipScaleX = cardFlip.scaleX;
    const targetH = 92 * sc;
    c.save();
    // Consistent sub-pixel positioning: snap to at least a half-pixel grid so idle breathing stays
    // silky on 1x DPR displays while keeping identical bilinear sampling phase when enlarged.
    const snapRes = Math.max(2, (c === A.ctx ? A.dpr : 2) || 2);
    c.translate(Math.round(baseX * snapRes) / snapRes, Math.round((baseY + 12 * sc) * snapRes) / snapRes);
    c.rotate((dir * leanDeg * Math.PI) / 180 + spinRot);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    c.scale((flipScaleX / Math.sqrt(Math.max(0.75, syStretch))) * lungeX, syStretch);

    // 3a. Folded Glide Harness aero-fins mounted on back (unfolds into wings when gliding!)
    if (!sbHero && vg.hasGlide && !gliding) {
      c.save();
      c.fillStyle = "#0f172a";
      c.strokeStyle = heroColor;
      c.lineWidth = Math.max(1.1, 1.5 * sc);
      c.beginPath();
      c.moveTo(-7 * sc, -26 * sc);
      c.lineTo(-22 * sc, -38 * sc);
      c.lineTo(-17 * sc, -12 * sc);
      c.lineTo(-6 * sc, -16 * sc);
      c.closePath();
      c.fill();
      c.stroke();
      c.strokeStyle = "#fde047";
      c.lineWidth = Math.max(0.8, 1.0 * sc);
      c.beginPath();
      c.moveTo(-19 * sc, -34 * sc);
      c.lineTo(-15 * sc, -15 * sc);
      c.stroke();
      c.restore();
    }

    const speedMag = Math.hypot(g.pvx || 0, g.pvy || 0);
    let drewCel = false;
    if (useCel) {
      const celSheet = A.celPlayer.getSheet(celId);
      const speedRatio = speedMag / Math.max(1, hero.speed || 330);
      let clipName = "idle";
      let clipTime = t;
      let glideFloatY = 0;
      const sbManual = sbHero && A._abSandboxManualMove ? A._abSandboxManualMove : null;
      const sbPick = (wanted) => (sbHero && A.abSandbox ? A.abSandbox.resolveClipForState(celSheet.meta, wanted) : wanted);
      if (sbManual) {
        clipName = sbManual.clipName;
        clipTime = sbManual.t;
      } else if (sbHero && A._abSandboxStalk) {
        clipName = sbPick("stalk");
        clipTime = moving ? ((g.walkPhase || 0) / 7.8) * 1.15 : t;
      } else if (aimingBlink || (g.blinkFlashT || 0) > 0) {
        clipName = sbPick("blink");
        clipTime = aimingBlink ? 0 : Math.max(0, 0.24 - (g.blinkFlashT || 0));
      } else if (slashing) {
        const sDur = Math.max(0.08, g.slashDur || 0.42);
        clipName = sbHero ? sbPick("attack") : "slash";
        const swingClip = celSheet.meta.clips[clipName];
        clipTime = Math.max(0, 1 - g.slashT / sDur) * (swingClip ? swingClip.frames.length / swingClip.fps : sDur);
      } else if (gliding) {
        clipName = sbHero ? sbPick("jump") : "glide";
        clipTime = t;
        glideFloatY = Math.sin(t * 4.2) * 3.5 * sc;
      } else if (isAirborne) {
        clipName = sbPick("jump");
        const jObj = celSheet.meta.clips[clipName] || celSheet.meta.clips.jump;
        const jLen = (jObj && jObj.frames && jObj.frames.length) || 1;
        const jFps = (jObj && jObj.fps) || 10;
        const airU = Math.max(0, Math.min(1, airH / 118));
        const jIdx = jLen <= 1 ? 0 : ((g.pvz || 0) < -20 ? Math.min(jLen - 1, Math.round(2 + (1 - airU))) : Math.min(1, Math.round(airU)));
        clipTime = jIdx / Math.max(1, jFps) + 0.001;
      } else if (moving) {
        const wantMove = speedRatio > 0.65 ? "run" : "walk";
        clipName = sbPick(wantMove);
        const clipObj = celSheet.meta.clips[clipName] || celSheet.meta.clips.run || celSheet.meta.clips.idle;
        const nFrames = (clipObj && clipObj.frames && clipObj.frames.length) || 4;
        const clipFps = (clipObj && clipObj.fps) || 12;
        const phaseRate = wantMove === "run" ? 13.0 : 7.8;
        const cyclesPerSec = wantMove === "run" ? 1.85 : 1.35;
        clipTime = ((g.walkPhase || 0) / phaseRate) * cyclesPerSec * (nFrames / Math.max(1, clipFps));
      } else if (sbHero) {
        clipName = sbPick("idle");
        clipTime = t;
      }
      const sampled = A.celPlayer.sampleCelClip(celSheet.meta, clipName, clipTime, { speedScale: 1 });
      const bfActive = Boolean(g.bioFusion && g.bioFusion.active);
      const HS = root.BlinkHeightScale || null;
      const heroHeightM = sbHero ? (sbHero.heightM || (HS ? HS.getSpriteHeightM(celId, sbHero.family) : 1.65)) : (HS ? HS.getSpriteHeightM(celId, "biped") : 1.65);
      const celH = (HS ? HS.heightMetersToPaintedPx(heroHeightM, sc) : (targetH * (sbHero && sbHero.scaleMult ? sbHero.scaleMult : 1.08))) * vDepthSc;
      if (bfActive) {
        const pulse = 0.85 + Math.sin(t * 14) * 0.15;
        c.save();
        c.globalAlpha = 0.36;
        c.fillStyle = "#fde047";
        c.beginPath(); c.ellipse(0, -celH * 0.32, celH * 0.42 * pulse, celH * 0.54 * pulse, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = "#38bdf8"; c.lineWidth = Math.max(2, 3.2 * sc);
        c.beginPath(); c.ellipse(0, 18 * sc, celH * 0.48 * pulse, celH * 0.18 * pulse, 0, 0, Math.PI * 2); c.stroke();
        c.restore();
      }
      const celLighting = vLightOn ? {
        relighter: A.abSpriteLighting ? A.abSpriteLighting.relightSpriteFrame : null,
        normalImg: A.abVisionRoom.getSpriteNormal ? A.abVisionRoom.getSpriteNormal(celId) : null,
        wx: g.px, wy: g.py, wz: g.pz || 0, roomMap: vMap, timeSec: t, lightInfo: vLightInfo,
      } : null;
      drewCel = A.celPlayer.drawCelFrame(c, celSheet, sampled.frame, 0, 30 * sc + glideFloatY, celH, {
        facing: 1, flash: flash ? 0.8 : 0, normalizeHeight: true, paintedHeight: Boolean(HS), clipName,
        lighting: celLighting, depthExtrude: Boolean(vMap),
        rimColor: bfActive ? "#fde047" : (gearLook.hasUpgradedArmor ? gearLook.armorColor : (A.paperRimEnabled ? "#f8f4e8" : "")),
        rimAlpha: bfActive ? 0.90 : (gearLook.hasUpgradedArmor ? 0.55 : (A.paperRimEnabled ? 0.65 : 0)),
        rimBlur: bfActive ? 12 : 6,
      });
      if (slashing && sbHero && sbManual && sbManual.category === "attack" && A.celPlayer.isSheetReady("fx-slash-arc")) {
        const sDur = Math.max(0.08, g.slashDur || 0.42);
        const fxAge = Math.max(0, sDur - g.slashT);
        const isCyanHero = hero.spriteKey === "hero-glass-phantom";
        A.celPlayer.drawCelEffect(c, A.celPlayer.getSheet("fx-slash-arc"), fxAge, 28 * sc, -16 * sc, celH * 1.18, {
          facing: 1, rotation: (g.slashDir || 1) < 0 ? -0.35 : 0.15, speedScale: 1.15,
          tintColor: isCyanHero ? "" : heroColor, tintAlpha: 0.48,
        });
      }
      if ((g.blinkFlashT || 0) > 0.01 && A.celPlayer.isSheetReady("fx-blink-burst")) {
        const bAge = Math.max(0, 0.24 - (g.blinkFlashT || 0));
        A.celPlayer.drawCelEffect(c, A.celPlayer.getSheet("fx-blink-burst"), bAge, -8 * sc, -14 * sc, celH * 1.25, {
          facing: 1, speedScale: 1.6,
        });
      }
    }
    if (!drewCel) {
      const drewAnim = A.sprites.drawAnimFrame(c, hero.spriteKey, animFrame, targetH, flash, false, 4, null, A.paperSpriteRenderer ? { renderer: A.paperSpriteRenderer, paperRim: A.paperRimEnabled, rimPx: 3, rimColor: "#f8f4e8", edgeDarken: cardFlip.edgeDarken || 0 } : null);
      if (!drewAnim) {
        const staticImg = A.sprites.get(hero.spriteKey);
        if (staticImg) {
          const stScale = targetH / Math.max(1, staticImg.naturalHeight || 1);
          const dw = (staticImg.naturalWidth || 1) * stScale;
          c.drawImage(staticImg, -dw * 0.5, -targetH * 0.62, dw, targetH);
        }
      }
    }

    // Row 129: Sleek painterly gear rim/trim overlay proportionally fitted to cel hero height!
    const gearDrawH = (useCel && root.BlinkHeightScale && root.BlinkHeightScale.heightMetersToPaintedPx)
      ? root.BlinkHeightScale.heightMetersToPaintedPx(root.BlinkHeightScale.getSpriteHeightM(celId, "biped"), sc) * vDepthSc
      : (targetH * 1.04);
    if (!sbHero && A.drawHeroGearOverlay) {
      A.drawHeroGearOverlay(c, 0, 30 * sc - gearDrawH * 0.50, gearDrawH * 0.58, gearDrawH, 1, {
        equipped: g.equipped, heroIdx: g.heroIdx, time: t, walkPhase: g.walkPhase || 0,
        pvx: g.pvx || 0, pvy: g.pvy || 0, pz: g.pz || 0, groundZ: g.groundZ || 0,
        gliding: Boolean(gliding), moving: Boolean(moving), airborne: Boolean(isAirborne),
        slashing: Boolean(slashing), slashT: g.slashT || 0, slashDur: g.slashDur || 0.18,
        slashDir: g.slashDir || 1, blinkAiming: Boolean(aimingBlink),
      }, g.walkPhase || 0);
    }
    c.restore();
    if (Math.abs(fb) < 0.34) {
      c.save();
      c.strokeStyle = "rgba(254,249,195,0.85)";
      c.lineWidth = Math.max(1.5, 2 * sc);
      c.beginPath();
      c.moveTo(baseX, baseY - targetH * 0.44);
      c.lineTo(baseX, baseY + targetH * 0.24);
      c.stroke();
      c.restore();
    }

    // 4. Subtle hand-blade glint on swing (full directional crescent renders in world space)
    if (slashing && !sbHero) {
      A.drawGlowOn(c, baseX + dir * 20 * sc, baseY - 6 * sc, 16 * sc, sidearmColor || heroColor, 0.55);
      A.drawDiscOn(c, baseX + dir * 22 * sc, baseY - 6 * sc, 4 * sc, "#fef9c3", 0.88);
    }

    // 5. Boot-specific footstep & dash accents synced with equipped boot archetype!
    if (moving && !isAirborne && (gearLook.hasUpgradedBoots || gearLook.bootStyle)) {
      const bs = gearLook.bootStyle;
      const bCol = (bs && bs.glow) || RARITY_COLORS[vg.bootsRar] || "#38bdf8";
      const spX = baseX - dir * (14 + ((Math.floor(t * 14) % 3) * 5)) * sc;
      const spY = syGround - 2 * sc;
      if (bs && bs.accent === "ember") {
        A.drawGlowOn(c, spX, spY, 9 * sc, "#f97316", 0.45 * altScale);
        A.drawDiscOn(c, spX, spY - 2 * sc, 2.6 * sc, "#fde047", 0.86 * altScale);
      } else if (bs && bs.accent === "frost") {
        c.save();
        c.strokeStyle = "#bae6fd";
        c.globalAlpha = 0.68 * altScale;
        c.lineWidth = Math.max(1.2, 1.8 * sc);
        c.beginPath();
        c.moveTo(spX - 4 * sc, spY); c.lineTo(spX + 4 * sc, spY);
        c.moveTo(spX, spY - 3 * sc); c.lineTo(spX, spY + 3 * sc);
        c.stroke();
        c.restore();
      } else if (gearLook.hasUpgradedBoots) {
        c.save();
        c.strokeStyle = bCol;
        c.globalAlpha = 0.72 * altScale;
        c.lineWidth = Math.max(1.3, 2.0 * sc);
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(baseX - dir * 8 * sc, syGround - 1.5 * sc);
        c.lineTo(baseX - dir * 28 * sc, syGround - 4.5 * sc);
        c.moveTo(baseX - dir * 6 * sc, syGround + 1.5 * sc);
        c.lineTo(baseX - dir * 22 * sc, syGround + 0.5 * sc);
        c.stroke();
        c.restore();
        A.drawDiscOn(c, spX, spY, 2.4 * sc, bCol, 0.80 * altScale);
      }
    }
  }

  // HiDPI inventory paperdoll: enlarged 280x230 logical space for unmistakable hero & gear visibility
  const PW = 280, PH = 230;
  function fitPreviewBacking() {
    const cv = A.previewCanvas;
    const cssW = cv.clientWidth || PW, cssH = cv.clientHeight || PH;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const bw = Math.max(1, Math.round(cssW * dpr)), bh = Math.max(1, Math.round(cssH * dpr));
    if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
    A.pCtx.setTransform(1, 0, 0, 1, 0, 0);
    A.pCtx.fillStyle = "#060a16";
    A.pCtx.fillRect(0, 0, bw, bh);
    const s = Math.min(bw / PW, bh / PH);
    A.pCtx.setTransform(s, 0, 0, s, Math.round((bw - PW * s) * 0.5), Math.round((bh - PH * s) * 0.5));
    A.pCtx.imageSmoothingEnabled = true;
    A.pCtx.imageSmoothingQuality = "high";
  }

  function renderInvPreview() {
    if (!A.pCtx) return;
    fitPreviewBacking();
    const hero = HEROES[A.engine.state.heroIdx] || HEROES[0];
    const heroColor = hero.color || "#38bdf8";
    const vg = A.getHeroVisualGrowth(A.engine.state);
    A.pCtx.fillStyle = "#060a16";
    A.pCtx.fillRect(0, 0, PW, PH);
    const arm = A.engine.state.equipped[SLOT_ARMOR];
    const rarColor = RARITY_COLORS[(arm && arm.rarity) || 0];
    // Clip preview cleanly inside 280x230 box so hero, weapon arcs, and rings never overflow (Row 123)
    A.pCtx.save();
    A.pCtx.beginPath();
    A.pCtx.rect(0, 0, PW, PH);
    A.pCtx.clip();
    A.drawGlowOn(A.pCtx, PW * 0.5, PH * 0.56, 76, heroColor, 0.30);
    // Live swing reach "Boundary of Growth" arc preview on armory pedestal
    if (vg.reachScale > 1.03 || vg.sidearmRar >= 1 || vg.sidearmUpg >= 1) {
      const baseR = 44;
      const growR = Math.min(76, baseR * vg.reachScale);
      A.pCtx.save();
      A.pCtx.strokeStyle = "#cbd5e1";
      A.pCtx.setLineDash([3, 4]);
      A.pCtx.lineWidth = 1.2;
      A.pCtx.globalAlpha = 0.34;
      A.pCtx.beginPath();
      A.pCtx.arc(PW * 0.5, PH * 0.56, baseR, -0.95, 0.85);
      A.pCtx.stroke();
      A.pCtx.setLineDash([]);
      A.pCtx.strokeStyle = vg.edgeColor;
      A.pCtx.lineWidth = 2.4;
      A.pCtx.globalAlpha = 0.72;
      A.pCtx.beginPath();
      A.pCtx.arc(PW * 0.5, PH * 0.56, growR, -0.98, 0.88);
      A.pCtx.stroke();
      A.pCtx.restore();
    }
    // Lit armory pedestal ellipse tinted by active hero (+ armor rarity outer ring)
    A.pCtx.strokeStyle = heroColor;
    A.pCtx.lineWidth = 2.5;
    A.pCtx.beginPath(); A.pCtx.ellipse(PW * 0.5, PH * 0.84, 54, 12, 0, 0, Math.PI * 2); A.pCtx.stroke();
    if (arm && arm.rarity > 0) {
      A.pCtx.strokeStyle = rarColor;
      A.pCtx.lineWidth = 1.5;
      A.pCtx.beginPath(); A.pCtx.ellipse(PW * 0.5, PH * 0.84, 60, 15, 0, 0, Math.PI * 2); A.pCtx.stroke();
    }
    renderHeroRig(A.pCtx, A.engine.state, PW * 0.5, PH * 0.56, 1.52, 1, 0, false, false, true, PH * 0.84, 0, 1);
    A.pCtx.restore();
  }

    // Row 132: Draw hero afterimages STRICTLY BEFORE (behind) the hero sprite inside the hero's
    // own depth item so Y-sorting can NEVER place a ghost in front of the hero!
    const GHOST_CEL_MAP = { "hero-glass-phantom": "hero-marcy", "hero-bonk-knight": "hero-arthur", "hero-auto-striker": "hero-lexi", "hero-data-breaker": "hero-miller" };
    function drawHeroAfterimagesBehind(c, g, rpx, rpy, pex, pey, sc, P3) {
      if (!g.ghosts || g.ghosts.length === 0) return;
      const ghostCelId = HEROES[g.heroIdx] ? GHOST_CEL_MAP[HEROES[g.heroIdx].spriteKey] : null;
      const ordered = g.ghosts.slice().sort(function (a, b) { return (a.life || 0) - (b.life || 0); });
      const vx = g.pvx || 0, vy = g.pvy || 0, speed = Math.hypot(vx, vy);
      const ux = speed > 25 ? (vx / speed) : 0, uy = speed > 25 ? (vy / speed) : 0;
      const total = ordered.length, drawnPts = [];
      for (let gi = 0; gi < total; gi += 1) {
        const gh = ordered[gi];
        if (!gh || (gh.life || 0) <= 0) continue;
        let wx = gh.x, wy = gh.y;
        const dxW = wx - rpx, dyW = wy - rpy, distW = Math.hypot(dxW, dyW);
        if (distW < 6) continue;
        if (speed > 25 && (dxW * ux + dyW * uy) > -4) {
          const backDist = Math.max(10, distW);
          wx = rpx - ux * backDist; wy = rpy - uy * backDist;
        }
        const [ghx, ghy] = P3(wx, wy, gh.z || 0);
        if (Math.hypot(ghx - pex, ghy - pey) < 6) continue;
        const lifeFrac = Math.max(0, Math.min(1, (gh.life || 0) / 0.28));
        const rankFrac = total <= 1 ? 1 : (gi + 1) / total;
        const alpha = Math.min(0.36, Math.max(0.06, 0.36 * Math.pow(lifeFrac * (0.42 + 0.58 * rankFrac), 1.35)));
        const tintCol = gh.color || (gi % 2 === 0 ? "#6366f1" : "#38bdf8");
        drawnPts.push({ x: ghx, y: ghy, alpha, col: tintCol });
        c.save(); c.globalCompositeOperation = "source-over"; c.globalAlpha = alpha; c.translate(ghx, ghy + 12 * sc);
        let drew = false;
        if (ghostCelId && A.celPlayer && A.celPlayer.isSheetReady && A.celPlayer.isSheetReady(ghostCelId)) {
          const gSheet = A.celPlayer.getSheet(ghostCelId);
          const gClip = (g.blinkFlashT || 0) > 0.02 ? "blink" : (gSheet.meta && gSheet.meta.clips && gSheet.meta.clips.run ? "run" : "blink");
          const gSampled = A.celPlayer.sampleCelClip(gSheet.meta, gClip, 0.10 + gi * 0.03, { speedScale: 1 });
          drew = A.celPlayer.drawCelFrame(c, gSheet, gSampled.frame, 0, 30 * sc, 92 * sc * 1.06, { facing: g.pFacing < 0 ? -1 : 1, tintColor: tintCol, tintAlpha: 0.72 });
        }
        if (!drew) A.sprites.drawAnimFrame(c, HEROES[g.heroIdx].spriteKey, 3, 82 * sc, false, g.pFacing < 0, 4, tintCol);
        c.restore();
      }
      if (drawnPts.length > 0) {
        c.save(); c.lineCap = "round";
        for (let si = 0; si < drawnPts.length; si += 1) {
          const pA = drawnPts[si], pB = si + 1 < drawnPts.length ? drawnPts[si + 1] : { x: pex, y: pey };
          c.strokeStyle = pA.col; c.globalAlpha = pA.alpha * 0.62;
          c.lineWidth = Math.max(1.2, (1.6 + (si / Math.max(1, drawnPts.length)) * 2.8) * sc);
          c.beginPath(); c.moveTo(pA.x, pA.y - 12 * sc); c.lineTo(pB.x, pB.y - 12 * sc);
          c.moveTo(pA.x, pA.y + 8 * sc); c.lineTo(pB.x, pB.y + 8 * sc); c.stroke();
        }
        c.restore();
      }
    }

    // Row 136: Track & render soft 2D jump landing dust puff + squash recovery
    function stepHeroLandingDust(g, rpx, rpy, heroGz, heroAirH) {
      if (!Array.isArray(A._landingDust)) A._landingDust = [];
      const prevAirH = typeof A._prevHeroAirH === "number" ? A._prevHeroAirH : 0;
      const prevT = typeof A._prevJumpTickT === "number" ? A._prevJumpTickT : (g.time || 0);
      const dt = Math.max(0, Math.min(0.05, (g.time || 0) - prevT));
      A._prevJumpTickT = g.time || 0;
      if (prevAirH > 10 && heroAirH <= 1.2) {
        A._heroLandSquashT = 0.16;
        for (let di = 0; di < 6; di += 1) {
          const side = di % 2 === 0 ? -1 : 1;
          A._landingDust.push({ x: rpx + side * (6 + di * 2), y: rpy + 6, z: heroGz, vx: side * (46 + di * 14) * (0.45 + (di % 3) * 0.32), vy: di < 3 ? -12 : 10, r: 4.2 + (di % 3) * 1.8, life: 0.28, maxLife: 0.28 });
        }
      }
      A._prevHeroAirH = heroAirH;
      if ((A._heroLandSquashT || 0) > 0) A._heroLandSquashT = Math.max(0, A._heroLandSquashT - dt);
      for (let di = A._landingDust.length - 1; di >= 0; di -= 1) {
        const dp = A._landingDust[di]; dp.life -= dt; dp.x += dp.vx * dt; dp.y += dp.vy * dt; dp.vx *= Math.max(0, 1 - dt * 4.5);
        if (dp.life <= 0) A._landingDust.splice(di, 1);
      }
    }
    function drawHeroLandingDust(c, sc, P3) {
      if (!A._landingDust || A._landingDust.length === 0) return;
      c.save(); c.fillStyle = "#e2d9c5";
      for (let di = 0; di < A._landingDust.length; di += 1) {
        const dp = A._landingDust[di], [dxP, dyP] = P3(dp.x, dp.y, dp.z), frac = Math.max(0, dp.life / dp.maxLife);
        c.globalAlpha = frac * 0.42;
        c.beginPath(); c.arc(dxP, dyP + 22 * sc, dp.r * (1.45 - frac * 0.5) * sc, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }

    A.resolveHeroGearAppearance = resolveHeroGearAppearance;
    A.drawHeroAfterimagesBehind = drawHeroAfterimagesBehind;
    A.stepHeroLandingDust = stepHeroLandingDust;
    A.drawHeroLandingDust = drawHeroLandingDust;
    A.renderHeroRig = renderHeroRig;
    A.renderInvPreview = renderInvPreview;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
