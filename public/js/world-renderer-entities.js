(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachWorldRendererEntities = function attachWorldRendererEntities(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  function renderWorldEntities(rc) {
    const { g, L, W, H, wy0, rm, biome, sc, sxScale, syScale, WX, WY, P3, depthItems, getBoxScreenBounds, drawBoxShadow, drawQuadTex, drawFacetedBox3D, drawFacetedGem3D, rigAtlas, cardAtlas } = rc;
    const vh = typeof rc.vh === "number" ? rc.vh : Math.max(120, H - wy0);
    const rpx = typeof rc.renderPx === "number" ? rc.renderPx : g.px;
    const rpy = typeof rc.renderPy === "number" ? rc.renderPy : g.py;
    const rpz = typeof rc.renderPz === "number" ? rc.renderPz : g.pz;
    const [pex, pey] = P3(rpx, rpy, rpz);
    const heroGz = A.engine.groundZAt(rm, rpx, rpy, rpz);
    const heroAirH = Math.max(0, rpz - heroGz);
    const [shxP, shyP] = P3(rpx, rpy, heroGz);
    let orderSeq = rc.orderSeq;
    if (rc.isScene3dActive) {
      rc.bossRef = rc.bossRef || null;
      rc.pex = typeof rc.pex === "number" ? rc.pex : pex;
      rc.pey = typeof rc.pey === "number" ? rc.pey : pey;
      return;
    }
    const topHudSafeY = Math.max(wy0 + (L && L.hudH ? L.hudH + 18 : 54), 54);
    if (rm.skyCoins && rm.skyCoins.length) {
      for (let sci = 0; sci < rm.skyCoins.length; sci += 1) {
        const scoin = rm.skyCoins[sci];
        if (!scoin || scoin.taken) continue;
        const scPos = P3(scoin.x, scoin.y, scoin.z || 0);
        if (scPos[1] < topHudSafeY + 12) scoin.z = Math.max(0, (scoin.z || 0) - Math.ceil((topHudSafeY + 12 - scPos[1]) / Math.max(0.25, sc)));
      }
    }
    // Enemies + Flying Creatures (3D altitude, shadows, dive-bomb/dash telegraphs) + Status badges
    let bossRef = null;
    for (const e of g.enemies) {
      if (A.engine.isBossKind(e.kind)) bossRef = e;
      const ez = e.isFlying ? (e.z || 0) : 0;
      const [ex, ey] = P3(e.x, e.y, ez);
      const [egx, egy] = P3(e.x, e.y, 0);
      const th = (e.kind === 10 ? 185 : (e.kind >= 7 && e.kind <= 9 ? 132 : (e.kind === 1 || e.kind === 13 ? 96 : (e.kind === 5 || e.kind === 12 ? 86 : (e.kind === 4 || e.kind === 11 ? 76 : (e.isSplitChild ? 46 : (e.kind === 6 ? 56 : 64))))))) * sc;
      depthItems.push({
        kind: "entity", y: e.y, z: ez,
        sxMin: ex - th * 0.65, sxMax: ex + th * 0.65, syMin: ey - th * 0.80, syMax: Math.max(ey, egy) + th * 0.38, order: orderSeq++,
        draw: () => {
          if (e.spawnT > 0) {
            const sr = Math.max(14, e.radius * (1.2 + Math.min(1, e.spawnT) * 1.4) * sc);
            const spulse = 0.5 + 0.5 * Math.sin(g.time * 20 + (e.uid || 0));
            A.ctx.save();
            A.ctx.strokeStyle = "#fb7185"; A.ctx.lineWidth = Math.max(2, 2.6 * sc);
            A.ctx.beginPath(); A.ctx.ellipse(ex, ey + 6 * sc, sr, sr * 0.44, 0, 0, Math.PI * 2); A.ctx.stroke();
            A.ctx.strokeStyle = "#fde047"; A.ctx.setLineDash([5 * sc, 4 * sc]); A.ctx.lineWidth = Math.max(1.5, 2 * sc);
            A.ctx.beginPath(); A.ctx.ellipse(ex, ey + 6 * sc, sr * 0.62, sr * 0.28, 0, 0, Math.PI * 2); A.ctx.stroke();
            A.ctx.setLineDash([]);
            A.ctx.fillStyle = `rgba(244,63,94,${0.25 + spulse * 0.25})`;
            A.ctx.beginPath(); A.ctx.ellipse(ex, ey + 6 * sc, sr * 0.52, sr * 0.22, 0, 0, Math.PI * 2); A.ctx.fill();
            A.ctx.font = `900 ${Math.max(11, Math.round(14 * sc))}px ui-sans-serif, system-ui, sans-serif`;
            A.ctx.textAlign = "center"; A.ctx.textBaseline = "middle";
            A.ctx.strokeStyle = "#080c16"; A.ctx.lineWidth = 3; A.ctx.strokeText("!", ex, ey - 10 * sc);
            A.ctx.fillStyle = "#fde047"; A.ctx.fillText("!", ex, ey - 10 * sc);
            A.ctx.restore();
            return;
          }
          if (e.isFlying) {
            // Altitude shadow & faint drop line
            const shScale = Math.max(0.45, 1.0 - ez / 320);
            A.ctx.save();
            A.ctx.fillStyle = "rgba(2,6,23,0.42)";
            A.ctx.beginPath(); A.ctx.ellipse(egx, egy, e.radius * 1.05 * sc * shScale, e.radius * 0.42 * sc * shScale, 0, 0, Math.PI * 2); A.ctx.fill();
            A.ctx.strokeStyle = e.flyState === "dive_windup" || e.flyState === "diving" ? "rgba(239,68,68,0.52)" : "rgba(103,232,249,0.28)";
            A.ctx.lineWidth = Math.max(1.2, 1.8 * sc);
            A.ctx.setLineDash([4 * sc, 5 * sc]);
            A.ctx.beginPath(); A.ctx.moveTo(egx, egy); A.ctx.lineTo(ex, ey + th * 0.14); A.ctx.stroke();
            A.ctx.setLineDash([]);
            A.ctx.restore();
            // Dive-Bomb crimson impact reticle & beam
            if (e.flyState === "dive_windup" || e.flyState === "diving") {
              const [dtx, dty] = P3(e.diveTx, e.diveTy, 0);
              const dPulse = 0.5 + 0.5 * Math.sin(g.time * 18);
              const shrink = e.flyState === "dive_windup" ? Math.max(0.35, (e.flyT || 0) / 0.68) : 0.35;
              A.ctx.save();
              A.ctx.strokeStyle = "rgba(239,68,68,0.75)";
              A.ctx.lineWidth = Math.max(2, 3 * sc);
              A.ctx.beginPath(); A.ctx.moveTo(ex, ey); A.ctx.lineTo(dtx, dty); A.ctx.stroke();
              A.ctx.fillStyle = `rgba(239,68,68,${0.18 + dPulse * 0.18})`;
              A.ctx.beginPath(); A.ctx.ellipse(dtx, dty, 74 * sc, 34 * sc, 0, 0, Math.PI * 2); A.ctx.fill();
              A.ctx.strokeStyle = "#ef4444";
              A.ctx.lineWidth = Math.max(2, 3 * sc);
              A.ctx.beginPath(); A.ctx.ellipse(dtx, dty, 74 * sc, 34 * sc, 0, 0, Math.PI * 2); A.ctx.stroke();
              A.ctx.strokeStyle = "#fde047";
              A.ctx.lineWidth = Math.max(1.5, 2.2 * sc);
              A.ctx.beginPath(); A.ctx.ellipse(dtx, dty, 74 * sc * shrink, 34 * sc * shrink, 0, 0, Math.PI * 2); A.ctx.stroke();
              A.ctx.restore();
            } else if (e.flyState === "dash_windup" || e.flyState === "dashing") {
              const [ltx, lty] = P3(e.x + (e.cdx || 0) * 320, e.y + (e.cdy || 0) * 320, Math.max(24, e.diveTz || ez));
              A.ctx.save();
              A.ctx.strokeStyle = e.flyState === "dashing" ? "#fde047" : "#38bdf8";
              A.ctx.lineWidth = Math.max(2.5, 3.8 * sc);
              A.ctx.setLineDash(e.flyState === "dashing" ? [] : [8 * sc, 5 * sc]);
              A.ctx.beginPath(); A.ctx.moveTo(ex, ey); A.ctx.lineTo(ltx, lty); A.ctx.stroke();
              A.ctx.setLineDash([]);
              A.ctx.restore();
              A.drawGlowOn(A.ctx, ex, ey, (e.radius + 22) * sc, e.flyState === "dashing" ? "#fde047" : "#38bdf8", 0.55);
            }
          }
          const isBossBanterIntro = Boolean(A.engine.isBossKind(e.kind) && (g.bossIntroPending || (g.bossBanter && g.bossBanter.idx === 0 && e.hp >= e.maxHp * 0.98)));
          const teleActive = !isBossBanterIntro && ((e.telegraphT || 0) > 0 || (e.windupT || 0) > 0 || (e.bossBlinkWindup || 0) > 0);
          if (teleActive) {
            const telePulse = 0.5 + 0.5 * Math.sin(g.time * 26 + (e.uid || 0));
            const isHeavyTele = A.engine.isBossKind(e.kind) || e.kind === 1 || e.kind === 2;
            const tCol = isHeavyTele ? "#ef4444" : "#f59e0b", tCore = isHeavyTele ? "#fde047" : "#fef08a";
            const tRad = (e.radius + 14 + (1 - telePulse) * 14) * sc, tAng = e.facingAng || 0;
            A.ctx.save();
            A.ctx.strokeStyle = tCol; A.ctx.globalAlpha = 0.75 + telePulse * 0.25;
            A.ctx.lineWidth = Math.max(2, (isHeavyTele ? 3.8 : 2.8) * sc);
            A.ctx.beginPath(); A.ctx.ellipse(ex, ey + th * 0.22, tRad, tRad * 0.42, 0, 0, Math.PI * 2); A.ctx.stroke();
            A.ctx.save(); A.ctx.translate(ex, ey + th * 0.22); A.ctx.scale(1, 0.42);
            A.ctx.fillStyle = isHeavyTele ? "rgba(239,68,68,0.22)" : "rgba(245,158,11,0.18)";
            A.ctx.beginPath(); A.ctx.moveTo(0, 0); A.ctx.arc(0, 0, tRad * 1.15, tAng - 0.62, tAng + 0.62); A.ctx.closePath(); A.ctx.fill();
            A.ctx.strokeStyle = tCore; A.ctx.setLineDash([6 * sc, 5 * sc]); A.ctx.lineWidth = Math.max(1.4, 2.2 * sc);
            A.ctx.beginPath(); A.ctx.arc(0, 0, tRad * 0.68, 0, Math.PI * 2); A.ctx.stroke(); A.ctx.setLineDash([]);
            A.ctx.restore();
            // Overhead 4-point glint + crisp '!' alert for instant Parry / Dodge read
            const gx = ex, gy = ey - th * 0.68 - 6 * sc, gr = (10 + telePulse * 6) * sc;
            A.ctx.save(); A.ctx.translate(gx, gy); A.ctx.fillStyle = tCore; A.ctx.strokeStyle = tCol; A.ctx.lineWidth = Math.max(1.2, 1.8 * sc);
            A.ctx.beginPath();
            for (let gi = 0; gi < 8; gi += 1) {
              const ga = (gi * Math.PI) / 4, rad = gi % 2 === 0 ? gr : gr * 0.24;
              if (gi === 0) A.ctx.moveTo(Math.cos(ga) * rad, Math.sin(ga) * rad); else A.ctx.lineTo(Math.cos(ga) * rad, Math.sin(ga) * rad);
            }
            A.ctx.closePath(); A.ctx.fill(); A.ctx.stroke();
            A.ctx.font = `900 ${Math.max(11, Math.round(14 * sc))}px ui-sans-serif, system-ui, sans-serif`;
            A.ctx.textAlign = "center"; A.ctx.textBaseline = "middle";
            A.ctx.strokeStyle = "#450a0a"; A.ctx.lineWidth = Math.max(2.6, 3.6 * sc); A.ctx.strokeText("!", 0, 1);
            A.ctx.fillStyle = tCore; A.ctx.fillText("!", 0, 1);
            A.ctx.restore();
            A.ctx.restore();
          }
          if (e.kind === 3 && e.windupT > 0) { A.ctx.strokeStyle = "#f43f5e"; A.ctx.lineWidth = 2.5; A.ctx.beginPath(); A.ctx.moveTo(ex, ey); A.ctx.lineTo(WX(e.x + e.cdx * 560), WY(e.y + e.cdy * 560)); A.ctx.stroke(); }
          else if ((e.kind === 2 || (e.kind >= 7 && e.kind <= 9)) && e.windupT > 0) {
            A.ctx.save();
            A.ctx.strokeStyle = A.engine.isBossKind(e.kind) ? "#ef4444" : "#f97316";
            A.ctx.lineWidth = A.engine.isBossKind(e.kind) ? 4.5 : 3;
            A.ctx.setLineDash(A.engine.isBossKind(e.kind) ? [10 * sc, 6 * sc] : []);
            A.ctx.beginPath(); A.ctx.moveTo(ex, ey); A.ctx.lineTo(WX(e.x + (e.cdx || 0) * (A.engine.isBossKind(e.kind) ? 380 : 290)), WY(e.y + (e.cdy || 0) * (A.engine.isBossKind(e.kind) ? 380 : 290))); A.ctx.stroke();
            A.ctx.restore();
          }
          const spKey = e.kind === 10 && e.bossPhase === 3 ? "boss-mr-data-overclock" : (ENEMY_SPRITES[e.kind] || "enemy-swarmer");
          const animFi = e.isFlying
            ? ((e.flyState === "dashing" || e.flyState === "diving") ? 3 : ((e.flyState === "dash_windup" || e.flyState === "dive_windup") ? 2 : Math.floor(g.time * 7.5 + e.uid) % 3))
            : (Math.floor(g.time * 6) % 4);
          const flipFoe = e.isFlying ? (Math.cos(e.facingAng) < 0) : false;
          const execReady = typeof e._execReady === "boolean" ? e._execReady : A.engine.isEnemyExecReady(e);
          if (execReady) {
            const pFreq = e.hp < e.maxHp * 0.35 ? 16 : 11;
            const pulse = 0.5 + 0.5 * Math.sin(g.time * pFreq);
            A.drawGlowOn(A.ctx, ex, ey, (e.radius + 20 + pulse * 10) * sc, "#ef4444", 0.36 + pulse * 0.28);
            A.drawRingOn(A.ctx, ex, ey + th * 0.14, (e.radius + 10 + pulse * 6) * sc, "#ef4444", 0.72 + pulse * 0.25, Math.max(2.2, 3.6 * sc));
          }
          const foeSpeed = Math.hypot(e.vx || 0, e.vy || 0);
          const foeWindup = e.windupT > 0 || e.bossBlinkWindup > 0 || e.flyState === "dash_windup" || e.flyState === "dive_windup";
          const foeCharging = e.chargeT > 0 || e.flyState === "dashing" || e.flyState === "diving";
          const foeStun = e.shieldBrokenT > 0 || e.slowT > 0 || e.stunT > 0;
          const foeIdle = (A.rig25d && A.rig25d.sampleEnemyMotionPose)
            ? A.rig25d.sampleEnemyMotionPose(e.kind, {
                time: g.time, uid: e.uid || 0, speed: foeSpeed, targetH: th,
                isFlying: Boolean(e.isFlying), flyState: e.flyState || "",
                windup: foeWindup, charging: foeCharging, stun: foeStun,
                hitFlash: e.hitFlash > 0, execReady: execReady, bossPhase: e.bossPhase || 1,
              })
            : (A.paperMath ? A.paperMath.computeLivingIdle(g.time, e.uid || 0, { rate: e.isFlying ? 3.2 : 2.6, breatheAmp: A.engine.isBossKind(e.kind) ? 0.032 : 0.048, bobAmp: e.isFlying ? 4.5 : 1.6, tiltAmp: e.isFlying ? 0.04 : 0.025 }) : { scaleX: 1, scaleY: 1, bobY: 0, tiltRad: 0 });
          const foeWantFlip = (typeof e.facingAng === "number" ? Math.cos(e.facingAng) : (e.vx || 0)) < 0 ? -1 : 1;
          e._faceBlend = typeof e._faceBlend === "number" ? e._faceBlend + (foeWantFlip - e._faceBlend) * 0.22 : foeWantFlip;
          const foeCard = A.paperMath ? A.paperMath.computeCardFlip(e._faceBlend) : { scaleX: foeWantFlip, edgeDarken: 0 };
          A.ctx.save(); A.ctx.translate(ex, ey + th * 0.12 + foeIdle.bobY * sc);
          if (e.isFlying) {
            const bank = e.flyState === "diving" ? (flipFoe ? -0.45 : 0.45) : (e.flyState === "dashing" ? (flipFoe ? -0.18 : 0.18) : foeIdle.tiltRad);
            A.ctx.rotate(bank);
          } else {
            A.ctx.rotate(foeIdle.tiltRad);
          }
          A.ctx.scale(foeIdle.scaleX * (Math.abs(foeCard.scaleX) < 0.99 ? Math.abs(foeCard.scaleX) : 1), foeIdle.scaleY);
          // Ch. 25 Canon Steward AI Gimbal Monolith (replaces Iron Man boss-mr-data!)
          if (e.kind === 10 && A.rig25d && A.rig25d.drawStewardGimbal25d) {
            A.ctx.save();
            A.ctx.translate(0, -th * 0.24);
            A.rig25d.drawStewardGimbal25d(A.ctx, "boss-steward", {
              time: g.time, size: th * 0.92, bossPhase: e.bossPhase || 1,
              flash: e.hitFlash > 0, defeated: e.hp <= 0,
              aimX: g.px - e.x, aimY: g.py - e.y,
            });
            A.ctx.restore();
          } else {
          // State-driven enemy frame selection (AI windup/attack/stagger/oil-leak — never blind % 4!)
          const stateFi = e.isFlying
            ? animFi
            : ((e.windupT > 0 || e.bossBlinkWindup > 0) ? 2 : ((e.chargeT > 0 || e.hitFlash > 0 || execReady) ? 3 : ((foeSpeed > 16) ? (1 + (Math.floor(g.time * 5.2 + (e.uid || 0)) % 2)) : 0)));
          if (g.floorNum >= 2 && !e.isFlying && !A.engine.isBossKind(e.kind) && biome && biome.wallTrim) {
            A.ctx.save();
            A.ctx.fillStyle = "rgba(18, 12, 8, 0.22)";
            A.ctx.strokeStyle = "rgba(217, 154, 78, 0.30)";
            A.ctx.globalAlpha = 0.72;
            A.ctx.lineWidth = Math.max(1.1, 1.6 * sc);
            A.ctx.beginPath(); A.ctx.ellipse(0, th * 0.24, e.radius * 0.92 * sc, e.radius * 0.34 * sc, 0, 0, Math.PI * 2); A.ctx.fill(); A.ctx.stroke();
            A.ctx.restore();
          }
          const enemyCelMap = { 0: "enemy-swarmer", 1: "enemy-brute", 2: "enemy-charger", 3: "enemy-sniper", 4: "enemy-sky-striker", 5: "enemy-dive-hawk", 6: "enemy-transit-flanker", 7: "enemy-elite", 8: "enemy-orbiter", 9: "enemy-brute", 11: "enemy-sky-striker", 12: "enemy-orbiter", 13: "enemy-elite" };
          if (e.kind === 6) {
            A.ctx.save();
            A.ctx.strokeStyle = "rgba(217,154,78,0.34)";
            A.ctx.lineWidth = Math.max(1.2, 1.8 * sc);
            A.ctx.beginPath(); A.ctx.ellipse(0, th * 0.24, e.radius * 0.96 * sc, e.radius * 0.36 * sc, 0, 0, Math.PI * 2); A.ctx.stroke();
            A.ctx.restore();
          } else if (e.kind === 11) {
            A.ctx.save();
            A.ctx.fillStyle = "rgba(24,20,16,0.20)";
            A.ctx.strokeStyle = "rgba(217,168,96,0.34)";
            A.ctx.lineWidth = Math.max(1.2, 1.8 * sc);
            A.ctx.beginPath(); A.ctx.ellipse(0, th * 0.28, e.radius * 1.08 * sc, e.radius * 0.40 * sc, 0, 0, Math.PI * 2); A.ctx.fill(); A.ctx.stroke();
            A.ctx.restore();
          } else if (e.kind === 13) {
            A.ctx.save();
            A.ctx.strokeStyle = "rgba(234,136,64,0.44)";
            A.ctx.lineWidth = Math.max(1.3, 1.9 * sc);
            A.ctx.setLineDash([5 * sc, 4 * sc]);
            A.ctx.beginPath(); A.ctx.ellipse(0, th * 0.24, e.radius * 1.02 * sc, e.radius * 0.36 * sc, 0, 0, Math.PI * 2); A.ctx.stroke();
            A.ctx.restore();
          }
          const sbFoe = (e._sbPack && e._sbPack.id) ? e._sbPack : (A._abSandboxFoe && A._abSandboxFoe.id ? A._abSandboxFoe : null);
          let enemyCelId = sbFoe ? sbFoe.id : null;
          if (!enemyCelId && A.castRegistry && A.castRegistry.entries && typeof A.castRegistry.entries === "object") {
            for (const [cid, ent] of Object.entries(A.castRegistry.entries)) {
              const gb = ent && ent.gameBinding;
              if (!gb || gb.role !== "enemy") continue;
              if (gb.enemyKind !== undefined && Number(gb.enemyKind) === Number(e.kind)) { enemyCelId = cid; break; }
              if (Array.isArray(gb.enemyKinds) && gb.enemyKinds.some((x) => Number(x) === Number(e.kind))) { enemyCelId = cid; break; }
            }
          }
          if (!enemyCelId) enemyCelId = enemyCelMap[e.kind] || null;
          let drewEnemyCel = false;
          if (enemyCelId) {
            if (!A.celPlayer && root.PocketCelPlayer && root.PocketCelPlayer.createCelPlayer) {
              A.celPlayer = root.PocketCelPlayer.createCelPlayer({ baseUrl: "./assets/cel-sheets" });
            }
            if (!sbFoe && A.celPlayer && A.celPlayer.requestSheet) A.celPlayer.requestSheet(enemyCelId);
            if (A.celPlayer && A.celPlayer.isSheetReady(enemyCelId)) {
              const eSheet = A.celPlayer.getSheet(enemyCelId);
              const wantE = (e._sbPack && e._ecoAnimState) ? e._ecoAnimState
                : ((foeStun || e.hitFlash > 0) ? "hurt" : ((foeWindup || foeCharging) ? "attack" : (foeSpeed > 16 ? "walk" : "idle")));
              const eClip = (sbFoe && A.abSandbox)
                ? A.abSandbox.resolveClipForState(eSheet.meta, wantE)
                : ((foeStun || e.hitFlash > 0) ? "hit"
                  : ((foeWindup || foeCharging) ? (eSheet.meta.clips.attack ? "attack" : "charge")
                  : (foeSpeed > 16 ? (eSheet.meta.clips.run ? "run" : "walk") : "idle")));
              const isDeadSb = Boolean(e._sbPack && e._ecoDead);
              const eSampled = A.celPlayer.sampleCelClip(eSheet.meta, eClip, isDeadSb ? (e._ecoDeadT || 0) : (g.time + (e.uid || 0) * 0.17), isDeadSb ? { speedScale: 1, loop: false } : { speedScale: 1 });
              const HS = root.BlinkHeightScale || null;
              const activeRoom = A.engine.curRoom();
              const vEMap = activeRoom && activeRoom.visionMap;
              const vELightOn = Boolean(vEMap && A.abHd2dLighting && A.abHd2dLighting.isEnabled && A.abHd2dLighting.isEnabled());
              const vEDepthSc = (vEMap && A.abSpriteLighting && A.abSpriteLighting.computeDepthScale) ? A.abSpriteLighting.computeDepthScale(e.y, vEMap) : 1.0;
              const vELightInfo = (vELightOn && A.abHd2dLighting.getDominantLightVec) ? A.abHd2dLighting.getDominantLightVec(vEMap, e.x, e.y, ez, g.time) : null;
              if (vEMap && !e.isFlying && A.abSpriteLighting && A.abSpriteLighting.drawProjectedShadow) {
                A.abSpriteLighting.drawProjectedShadow(A.ctx, 0, th * 0.24, (e.radius || 24) * vEDepthSc, 0, sc, vELightInfo);
              }
              const eHeightM = (sbFoe && sbFoe.heightM) || (HS ? HS.getSpriteHeightM(enemyCelId, (sbFoe && sbFoe.family) || "biped") : 1.65);
              const eDrawH = (HS ? HS.heightMetersToPaintedPx(eHeightM, sc) : (sbFoe ? (92 * sc * (sbFoe.scaleMult || 1.0)) : (th * 1.15))) * vEDepthSc;
              const eAlpha = isDeadSb ? Math.max(0.12, 1 - Math.max(0, ((e._ecoDeadT || 0) - 0.85) / 0.65)) : 1;
              const eLighting = vELightOn ? {
                relighter: A.abSpriteLighting ? A.abSpriteLighting.relightSpriteFrame : null,
                normalImg: A.abVisionRoom.getSpriteNormal ? A.abVisionRoom.getSpriteNormal(enemyCelId) : null,
                wx: e.x, wy: e.y, wz: ez, roomMap: vEMap, timeSec: g.time, lightInfo: vELightInfo,
              } : null;
              drewEnemyCel = A.celPlayer.drawCelFrame(A.ctx, eSheet, eSampled.frame, 0, ((e.isFlying || e.kind === 11) ? -th * 0.14 : th * 0.24) - (e.z || 0) * sc, eDrawH, {
                facing: foeCard.scaleX < 0 ? -1 : 1,
                alpha: eAlpha,
                paintedHeight: Boolean(HS),
                normalizeHeight: true,
                clipName: eClip,
                flash: e.hitFlash > 0 ? 0.8 : 0,
                lighting: eLighting,
                depthExtrude: Boolean(vEMap),
                rimColor: A.paperRimEnabled ? "#f8f4e8" : "",
                rimAlpha: A.paperRimEnabled ? 0.9 : 0,
                rimBlur: 6,
              });
            }
          }
          if (!drewEnemyCel && sbFoe) {
            const seedImg = A.abSandbox && A.abSandbox.getSeedImage ? A.abSandbox.getSeedImage(enemyCelId) : null;
            const HS = root.BlinkHeightScale || null;
            const eHeightM = sbFoe.heightM || (HS ? HS.getSpriteHeightM(enemyCelId, sbFoe.family || "quadruped") : 1.65);
            const eDrawH = HS ? HS.heightMetersToPaintedPx(eHeightM, sc) : (92 * sc * (sbFoe.scaleMult || 1.0));
            const footY = ((e.isFlying || e.kind === 11) ? -th * 0.14 : th * 0.24) - (e.z || 0) * sc;
            if (seedImg && seedImg.naturalHeight > 0) {
              const ar = seedImg.naturalWidth / Math.max(1, seedImg.naturalHeight);
              const dw = eDrawH * Math.max(0.45, Math.min(1.85, ar));
              A.ctx.save();
              A.ctx.translate(0, footY);
              if (foeCard.scaleX < 0) A.ctx.scale(-1, 1);
              A.ctx.drawImage(seedImg, -dw * 0.5, -eDrawH * 0.92, dw, eDrawH);
              A.ctx.restore();
            } else {
              A.drawRingOn(A.ctx, 0, footY - eDrawH * 0.12, e.radius * 0.95 * sc, "#38bdf8", 0.55, 2 * sc);
            }
            drewEnemyCel = true;
          }
          if (!drewEnemyCel) {
            const enemyPaperOpts = A.paperSpriteRenderer ? { renderer: A.paperSpriteRenderer, paperRim: A.paperRimEnabled, rimPx: A.engine.isBossKind(e.kind) ? 4 : 3, rimColor: "#f8f4e8", edgeDarken: foeCard.edgeDarken } : null;
            if (!A.sprites.drawAnimFrame(A.ctx, spKey, stateFi, th, e.hitFlash > 0, foeCard.scaleX < 0, 4, null, enemyPaperOpts)) {
              const img = A.sprites.get(spKey); if (img) { const s = th / Math.max(1, img.naturalHeight || 1); A.ctx.drawImage(img, -(img.naturalWidth * s) * 0.5, -th * 0.62, img.naturalWidth * s, th); }
            }
          }
          }
          if (execReady) {
            const pFreq = e.hp < e.maxHp * 0.35 ? 16 : 11;
            const pulse = 0.5 + 0.5 * Math.sin(g.time * pFreq);
            A.ctx.save();
            A.ctx.globalAlpha = 0.30 + pulse * 0.52;
            A.sprites.drawAnimFrame(A.ctx, spKey, animFi, th, false, flipFoe, 4, "#ef4444");
            A.ctx.restore();
          }
          if (e.slowT > 0) {
            A.ctx.globalCompositeOperation = "lighter";
            A.ctx.fillStyle = "rgba(103,232,249,0.22)";
            A.ctx.beginPath(); A.ctx.arc(0, -th * 0.12, e.radius * sc * 0.95, 0, Math.PI * 2); A.ctx.fill();
          }
          A.ctx.restore();
          if (e.isVip && rigAtlas) {
            const crBob = Math.sin(g.time * 5.2) * 4 * sc;
            A.ctx.drawImage(rigAtlas, 3 * 128, 6 * 128, 128, 128, ex - 26 * sc, ey - th * 0.78 - 22 * sc + crBob, 52 * sc, 52 * sc);
          }
          if (execReady) {
            const bob = Math.sin(g.time * 13) * 3.5 * sc;
            const icY = ey - th * 0.64 - (e.isVip ? 34 * sc : 12 * sc) + bob;
            A.ctx.save();
            A.ctx.fillStyle = "#ef4444";
            A.ctx.strokeStyle = "#fef2f2";
            A.ctx.lineWidth = Math.max(1.5, 2 * sc);
            A.ctx.beginPath();
            A.ctx.moveTo(ex, icY + 12 * sc);
            A.ctx.lineTo(ex - 11 * sc, icY - 4 * sc);
            A.ctx.lineTo(ex - 4 * sc, icY - 4 * sc);
            A.ctx.lineTo(ex, icY - 12 * sc);
            A.ctx.lineTo(ex + 4 * sc, icY - 4 * sc);
            A.ctx.lineTo(ex + 11 * sc, icY - 4 * sc);
            A.ctx.closePath();
            A.ctx.fill();
            A.ctx.stroke();
            A.ctx.font = `900 ${Math.max(9, Math.round(12 * sc))}px ui-sans-serif, system-ui, sans-serif`;
            A.ctx.strokeStyle = "#450a0a";
            A.ctx.lineWidth = Math.max(2.5, 3.5 * sc);
            A.ctx.strokeText("KILL!", ex, icY - 20 * sc);
            A.ctx.fillStyle = "#fef2f2";
            A.ctx.fillText("KILL!", ex, icY - 20 * sc);
            A.ctx.restore();
          } else if (e.dashOnly) {
            const badgeY = ey - th * 0.62 - 8 * sc;
            A.ctx.save();
            A.ctx.fillStyle = "rgba(8,47,73,0.90)";
            A.ctx.strokeStyle = "#67e8f9";
            A.ctx.lineWidth = Math.max(1.2, 1.8 * sc);
            const bwB = 56 * sc, bhB = 16 * sc;
            A.ctx.fillRect(ex - bwB * 0.5, badgeY - bhB * 0.5, bwB, bhB);
            A.ctx.strokeRect(ex - bwB * 0.5, badgeY - bhB * 0.5, bwB, bhB);
            A.ctx.font = `900 ${Math.max(8, Math.round(10 * sc))}px ui-sans-serif, system-ui, sans-serif`;
            A.ctx.fillStyle = "#e0f2fe";
            A.ctx.fillText(e.flyState === "dash_windup" || e.flyState === "dashing" || e.flyState === "dive_windup" || e.flyState === "diving" ? "CLASH!" : "⚡ DASH", ex, badgeY + 0.5 * sc);
            A.ctx.restore();
          } else if (e.exposedT > 0) {
            const dmY = ey - th * 0.56 - (e.isVip ? 34 * sc : 10 * sc) + Math.sin(g.time * 9) * 3 * sc;
            A.ctx.fillStyle = "#facc15";
            A.ctx.strokeStyle = "#080c16"; A.ctx.lineWidth = 2;
            A.ctx.beginPath(); A.ctx.moveTo(ex, dmY - 12 * sc); A.ctx.lineTo(ex + 10 * sc, dmY); A.ctx.lineTo(ex, dmY + 12 * sc); A.ctx.lineTo(ex - 10 * sc, dmY); A.ctx.closePath();
            A.ctx.fill(); A.ctx.stroke();
          }
          if (e.shockStacks > 0) {
            A.drawRingOn(A.ctx, ex, ey, (e.radius + 8) * sc, "#38bdf8", 0.55 + e.shockStacks * 0.1, 2.5 * sc);
          }
          if (e.burnStacks > 0) {
            A.drawGlowOn(A.ctx, ex, ey, (e.radius + 14) * sc, "#facc15", 0.22 + e.burnStacks * 0.06);
          }
          if (e.hasShield && e.shieldBrokenT <= 0 && !(A.engine.isBossKind(e.kind) && (g.bossIntroPending || g.bossBanter))) {
            const ang = e.facingAng || 0;
            A.ctx.save();
            A.ctx.strokeStyle = "rgba(217,168,92,0.32)";
            A.ctx.lineWidth = Math.max(1.3, 1.8 * sc);
            A.ctx.beginPath(); A.ctx.ellipse(ex, ey + th * 0.22, (e.radius + 14) * sc, (e.radius + 14) * 0.36 * sc, 0, 0, Math.PI * 2); A.ctx.stroke();
            // Sleek directional shield front-arc (no stray flat cyan dot at boss feet!)
            A.ctx.strokeStyle = "rgba(251,191,36,0.78)";
            A.ctx.lineWidth = Math.max(2.6, 3.6 * sc);
            A.ctx.beginPath();
            A.ctx.arc(ex, ey - th * 0.06, (e.radius + 12) * sc, ang - 0.65, ang + 0.65);
            A.ctx.stroke();
            A.ctx.restore();
          }
          if (!A.engine.isBossKind(e.kind) && e.hp > 0) {
            const isHeavy = (e.radius || 0) >= 28 || e.kind === 1 || e.kind === 4;
            const frac = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
            const lowHpExec = frac <= 0.30, showExec = execReady || lowHpExec;
            const bw = (e.hp < e.maxHp || showExec ? 52 : 40) * sc, bh = Math.max(5, (e.hp < e.maxHp || showExec ? 7 : 6) * sc);
            const barY = Math.max(topHudSafeY, ey - th * (isHeavy ? 0.96 : 0.72)), bx = ex - bw * 0.5;
            if (showExec) {
              const ep = 0.5 + 0.5 * Math.sin(g.time * 15);
              A.ctx.fillStyle = execReady ? `rgba(56,189,248,${(0.28 + ep * 0.34).toFixed(2)})` : `rgba(239,68,68,${(0.32 + ep * 0.36).toFixed(2)})`;
              A.ctx.fillRect(bx - 4, barY - 4, bw + 8, bh + 8);
            }
            A.ctx.fillStyle = "rgba(4,7,15,0.92)"; A.ctx.fillRect(bx - 1.5, barY - 1.5, bw + 3, bh + 3);
            A.ctx.fillStyle = execReady ? "#38bdf8" : (lowHpExec ? "#ef4444" : (frac < 0.999 ? "#f43f5e" : "#fb7185"));
            A.ctx.fillRect(bx, barY, bw * frac, bh);
            A.ctx.fillStyle = showExec ? "#fde047" : "rgba(255,255,255,0.90)";
            A.ctx.fillRect(bx + bw * 0.30 - 1, barY - 2, 2.5, bh + 4);
            A.ctx.strokeStyle = execReady ? "#38bdf8" : (lowHpExec ? "#fde047" : "rgba(255,255,255,0.52)");
            A.ctx.lineWidth = showExec ? 2 : 1; A.ctx.strokeRect(bx - 1.5, barY - 1.5, bw + 3, bh + 3);
          }
        },
      });
    }

    // Boss Logic Cores
    for (const c of g.cores) {
      const cx = WX(c.x), cy = WY(c.y);
      depthItems.push({
        kind: "entity", y: c.y, z: 12,
        sxMin: cx - 32 * sc, sxMax: cx + 32 * sc, syMin: cy - 32 * sc, syMax: cy + 32 * sc, order: orderSeq++,
        draw: () => {
          A.drawGlowOn(A.ctx, cx, cy, 42 * sc, "#38bdf8", 0.58);
          const img = A.sprites.get("prop-logic-core"); if (img) A.ctx.drawImage(img, cx - 26 * sc, cy - 26 * sc, 52 * sc, 52 * sc);
        },
      });
    }

    // Row 136: Update 2D jump landing dust puff & squash-recovery state
    if (A.stepHeroLandingDust) A.stepHeroLandingDust(g, rpx, rpy, heroGz, heroAirH);

    // Articulated 3D PBR Hero Rig (live in combat, occluded properly behind platforms/pillars!)
    // Row 132: Hero afterimages draw STRICTLY BEFORE A.renderHeroRig inside this depth item!
    depthItems.push({
      kind: "entity", y: g.py, z: g.pz,
      sxMin: pex - 42 * sc, sxMax: pex + 42 * sc, syMin: pey - 68 * sc, syMax: pey + 44 * sc, order: orderSeq++,
      draw: () => {
        if (heroGz > 0.5) {
          const altScale = Math.max(0.32, 1 - heroAirH / 200);
          A.ctx.fillStyle = `rgba(2,4,10,${(0.50 * altScale).toFixed(2)})`;
          A.ctx.beginPath(); A.ctx.ellipse(shxP, shyP + 26 * sc, 30 * sc * altScale, 8 * sc * altScale, 0, 0, Math.PI * 2); A.ctx.fill();
        }
        if (heroAirH > 12) {
          const airRingScale = Math.max(0.45, 1 - heroAirH / 240);
          A.drawRingOn(A.ctx, shxP, shyP + 26 * sc, 24 * sc * airRingScale, "#fde047", 0.72 * airRingScale, Math.max(1.4, 2.0 * sc));
        }
        if (A.drawHeroLandingDust) A.drawHeroLandingDust(A.ctx, sc, P3);
        if (g.skyChargeT > 0) {
          A.drawGlowOn(A.ctx, pex, pey - 10 * sc, 46 * sc, "#67e8f9", 0.36);
          A.drawRingOn(A.ctx, pex, pey - 6 * sc, (34 + Math.sin(g.time * 12) * 3) * sc, "#fde047", 0.90, Math.max(2, 3 * sc));
        }
        if (A.drawHeroAfterimagesBehind) A.drawHeroAfterimagesBehind(A.ctx, g, rpx, rpy, pex, pey, sc, P3);
        A.renderHeroRig(A.ctx, g, pex, pey, sc, g.pFacing, g.gunAim, g.gliding, Math.hypot(g.pvx, g.pvy) > 30, false, shyP + 26 * sc, heroAirH);
        if (A.abP2pCoop && A.abP2pCoop.getPeerCount && A.abP2pCoop.getPeerCount() > 0 && A.abP2pCoop.getStatus) {
          const cst = A.abP2pCoop.getStatus();
          const cCol = cst && cst.isHost ? "#facc15" : "#f472b6";
          A.ctx.save();
          A.ctx.strokeStyle = cCol;
          A.ctx.lineWidth = Math.max(2.5, 3.2 * sc);
          A.ctx.beginPath(); A.ctx.ellipse(shxP, shyP + 26 * sc, 33 * sc, 11.5 * sc, 0, 0, Math.PI * 2); A.ctx.stroke();
          A.ctx.restore();
        }
        // Row 165: Enable M-09 "Moth" companion from Room 1 (Floor 0 / Floor 1+)!
        if (g.floorNum >= 0 && !A._abSandboxHero && A.rig25d && A.rig25d.drawMothCompanion) {
          A.rig25d.drawMothCompanion(A.ctx, pex - (g.pFacing < 0 ? -38 : 38) * sc, pey - 36 * sc, sc, g.time, g.pFlash > 0, { vx: g.pvx || 0 });
        }
      },
    });

    // Orbiting 3D Sentinel Turret Drone (Tactician T3)
    if (g.techs[10] && rigAtlas) {
      const drWx = g.px + Math.cos(g.time * 2.2) * 78;
      const drWy = g.py + Math.sin(g.time * 2.2) * 56 - 46;
      const [tx, ty] = P3(drWx, drWy, g.pz);
      depthItems.push({
        kind: "entity", y: drWy, z: g.pz + 18,
        sxMin: tx - 32 * sc, sxMax: tx + 32 * sc, syMin: ty - 32 * sc, syMax: ty + 32 * sc, order: orderSeq++,
        draw: () => {
          A.drawGlowOn(A.ctx, tx, ty, 30 * sc, "#34d399", 0.42);
          A.ctx.drawImage(rigAtlas, 1 * 128, 6 * 128, 128, 128, tx - 32 * sc, ty - 32 * sc, 64 * sc, 64 * sc);
        },
      });
    }

    // Orbiting Autonomous Monster Companion from Room Duel Hand
    const activeMonId = g.roomHand.find((cid) => CARDS[cid] && CARDS[cid].type === CARD_MONSTER);
    if (activeMonId !== undefined && cardAtlas && !rm.cleared) {
      const monDef = CARDS[activeMonId];
      const mWx = g.px + Math.cos(g.time * 1.9 + 2.4) * 72;
      const mWy = g.py + Math.sin(g.time * 1.9 + 2.4) * 52 - 26;
      const [mx, my] = P3(mWx, mWy, g.pz);
      depthItems.push({
        kind: "entity", y: mWy, z: g.pz + 10,
        sxMin: mx - 30 * sc, sxMax: mx + 30 * sc, syMin: my - 30 * sc, syMax: my + 30 * sc, order: orderSeq++,
        draw: () => {
          A.drawGlowOn(A.ctx, mx, my, 32 * sc, CARD_TYPE_COLORS[0], 0.45);
          A.ctx.drawImage(cardAtlas, monDef.iconCol * 128, monDef.iconRow * 128, 128, 128, mx - 30 * sc, my - 30 * sc, 60 * sc, 60 * sc);
        },
      });
    }

    // Row 70: Physical world-dropped gear items
    if (A.renderGroundLoot) {
      A.renderGroundLoot(rc);
    }

    if (A.abSandbox && A.abSandbox.pushBiomeProps) {
      orderSeq = A.abSandbox.pushBiomeProps(rc, depthItems, orderSeq);
    }
    if (A.abRoomBuilder && A.abRoomBuilder.pushBookProps) {
      orderSeq = A.abRoomBuilder.pushBookProps(rc, depthItems, orderSeq);
    }
    if (!A._b2eModularRoomActive && A._abVisionRoomMode === "vision-hd2d" && A.abVisionRoom && A.abVisionRoom.pushVisionWorldItems) {
      orderSeq = A.abVisionRoom.pushVisionWorldItems(rc, depthItems, orderSeq);
    }
    if (A.abP2pCoop && A.abP2pCoop.pushRemotePeers) {
      orderSeq = A.abP2pCoop.pushRemotePeers(rc, depthItems, orderSeq);
    }

    const sortedDepth = A.content.sortDepthItems ? A.content.sortDepthItems(depthItems) : depthItems;
    for (let di = 0; di < sortedDepth.length; di += 1) {
      sortedDepth[di].draw();
    }
    if (A.abP2pCoop && A.abP2pCoop.drawRemoteOverlays) {
      A.abP2pCoop.drawRemoteOverlays(rc);
    }

    // Row 62: Precision Fold (Phantom Tech T2) min->max range ticks on Blink aim line
    if (g.blinkAiming && g.blinkVariableActive && A.engine && A.engine.getBlinkRange) {
      const maxR = A.engine.getBlinkRange();
      const dxB = (g.blinkTx || g.px) - g.px;
      const dyB = (g.blinkTy || g.py) - g.py;
      const lenB = Math.hypot(dxB, dyB);
      if (lenB > 1) {
        const ux = dxB / lenB, uy = dyB / lenB;
        const [minX, minY] = P3(g.px + ux * maxR * 0.28, g.py + uy * maxR * 0.28, g.pz);
        const [endX, endY] = P3(g.px + ux * maxR, g.py + uy * maxR, g.pz);
        A.ctx.save();
        A.ctx.strokeStyle = "rgba(103,232,249,0.52)";
        A.ctx.lineWidth = Math.max(1.5, 2.2 * sc);
        A.ctx.setLineDash([5 * sc, 5 * sc]);
        A.ctx.beginPath(); A.ctx.moveTo(minX, minY); A.ctx.lineTo(endX, endY); A.ctx.stroke();
        A.ctx.setLineDash([]);
        A.ctx.fillStyle = "#67e8f9";
        A.ctx.beginPath(); A.ctx.arc(minX, minY, 3.5 * sc, 0, Math.PI * 2); A.ctx.arc(endX, endY, 3.5 * sc, 0, Math.PI * 2); A.ctx.fill();
        A.ctx.restore();
      }
    }

    // Batched multi-layer glowing energy projectile pass (outer halo + colored shell + white-hot core + wake)
    const pr = 7.5 * sc;
    for (let pi = 0; pi < g.projs.length; pi += 1) {
      const p = g.projs[pi];
      const px0 = WX(p.x), py0 = WY(p.y);
      const pv = Math.hypot(p.vx || 0, p.vy || 0) || 1;
      const dx = (p.vx || 0) / pv, dy = (p.vy || 0) / pv;
      A.ctx.save();
      A.ctx.globalAlpha = 0.28;
      A.ctx.fillStyle = p.color || "#38bdf8";
      A.ctx.beginPath(); A.ctx.arc(px0, py0, pr * 1.95, 0, Math.PI * 2); A.ctx.fill();
      A.ctx.strokeStyle = p.color || "#38bdf8";
      A.ctx.lineWidth = pr * 1.1; A.ctx.lineCap = "round";
      A.ctx.beginPath(); A.ctx.moveTo(px0 - dx * pr * 2.6, py0 - dy * pr * 2.6); A.ctx.lineTo(px0, py0); A.ctx.stroke();
      A.ctx.globalAlpha = 0.95;
      A.ctx.beginPath(); A.ctx.arc(px0, py0, pr, 0, Math.PI * 2); A.ctx.fill();
      A.ctx.fillStyle = "#ffffff";
      A.ctx.beginPath(); A.ctx.arc(px0 + dx * pr * 0.15, py0 + dy * pr * 0.15, pr * 0.48, 0, Math.PI * 2); A.ctx.fill();
      A.ctx.restore();
    }
    const suppressIntroEprojs = Boolean(g.bossIntroPending || (g.bossBanter && g.bossBanter.idx === 0));
    const epr = 9 * sc;
    for (let ei = 0; !suppressIntroEprojs && ei < g.eprojs.length; ei += 1) {
      const ep = g.eprojs[ei];
      const ex0 = WX(ep.x), ey0 = WY(ep.y);
      const ev = Math.hypot(ep.vx || 0, ep.vy || 0) || 1;
      const edx = (ep.vx || 0) / ev, edy = (ep.vy || 0) / ev;
      const ecol = ep.color || "#f43f5e";
      A.ctx.save();
      A.ctx.globalAlpha = 0.30;
      A.ctx.fillStyle = ecol;
      A.ctx.beginPath(); A.ctx.arc(ex0, ey0, epr * 2.05, 0, Math.PI * 2); A.ctx.fill();
      A.ctx.strokeStyle = ecol;
      A.ctx.lineWidth = epr * 1.05; A.ctx.lineCap = "round";
      A.ctx.beginPath(); A.ctx.moveTo(ex0 - edx * epr * 2.8, ey0 - edy * epr * 2.8); A.ctx.lineTo(ex0, ey0); A.ctx.stroke();
      A.ctx.globalAlpha = 0.96;
      A.ctx.beginPath(); A.ctx.arc(ex0, ey0, epr, 0, Math.PI * 2); A.ctx.fill();
      A.ctx.strokeStyle = "rgba(255,255,255,0.68)";
      A.ctx.lineWidth = Math.max(1.2, 1.8 * sc);
      A.ctx.stroke();
      A.ctx.fillStyle = "#fff7ed";
      A.ctx.beginPath(); A.ctx.arc(ex0 + edx * epr * 0.14, ey0 + edy * epr * 0.14, epr * 0.45, 0, Math.PI * 2); A.ctx.fill();
      A.ctx.restore();
    }

    // Live auto-highlighted Sky-Blink energy tether (shows when you can zip to a Sky-Anchor!)
    if (!g.blinkAiming && g.hoverSkyAnchorIdx >= 0 && rm.skyAnchors && rm.skyAnchors[g.hoverSkyAnchorIdx]) {
      const hAnc = rm.skyAnchors[g.hoverSkyAnchorIdx];
      if (hAnc.cooldown <= 0) {
        const [htx, hty] = P3(hAnc.x, hAnc.y, hAnc.z);
        A.ctx.save();
        A.ctx.strokeStyle = "#67e8f9";
        A.ctx.globalAlpha = 0.62 + 0.25 * Math.sin(g.time * 10);
        A.ctx.lineWidth = Math.max(2, 3 * sc);
        A.ctx.setLineDash([8 * sc, 6 * sc]);
        A.ctx.beginPath(); A.ctx.moveTo(pex, pey - 10 * sc); A.ctx.lineTo(htx, hty); A.ctx.stroke();
        A.ctx.setLineDash([]);
        A.ctx.restore();
        A.drawRingOn(A.ctx, htx, hty, (hAnc.r + 8) * sc, "#fde047", 0.92, Math.max(2, 3 * sc));
        A.ctx.fillStyle = "#fde047";
        const bzX = Math.max(72, Math.min(W - 180, htx));
        const bzY = Math.max(topHudSafeY + 12, hty - 46 * sc);
        A.ctx.fillText("⚡ BLINK ZIP", bzX, bzY);
      }
    }
    if (g.skyChargeT > 0) {
      A.ctx.fillStyle = "#67e8f9";
      A.ctx.font = `900 ${Math.max(9, Math.round(11 * sc))}px ui-sans-serif, system-ui, sans-serif`;
      A.ctx.fillText(`SKY-CHARGED ${g.skyChargeT.toFixed(1)}s`, pex, Math.max(topHudSafeY + 12, pey - 68 * sc));
    }

    if (A.worldAtmo) {
      A.worldAtmo.drawAtmosphereOverlay(A.ctx, g, biome, wy0, W, H, sc);
    }
    if (A.postProcess && A.postProcess.applyFrame && !A._postDisabled) {
      const bName = (rm && rm.biomePalette && rm.biomePalette.id) ? rm.biomePalette.id : (g.floorNum === 0 ? "boston-twilight" : (rm && rm.type === ROOM_BOSS ? "steward-boss" : "neutral"));
      A.postProcess.setBiome(bName);
      const giLights = [{ nx: Math.max(0.05, Math.min(0.95, pex / Math.max(1, W))), ny: Math.max(0.05, Math.min(0.95, (pey - wy0) / Math.max(1, vh))), radius: 0.34, intensity: 0.9, color: "#67e8f9" }];
      if (rm.portal && rm.portal.active) {
        const pp = P3(rm.portal.x, rm.portal.y, 12);
        giLights.push({ nx: Math.max(0.05, Math.min(0.95, pp[0] / Math.max(1, W))), ny: Math.max(0.05, Math.min(0.95, (pp[1] - wy0) / Math.max(1, vh))), radius: 0.38, intensity: 1.1, color: "#c084fc" });
      }
      A.postProcess.applyFrame(A.ctx, W, vh, { wy0, vh, lights: giLights, useWebGL: false });
    }
    rc.orderSeq = orderSeq;
    rc.bossRef = bossRef;
    rc.pex = typeof pex !== "undefined" ? pex : g.px;
    rc.pey = typeof pey !== "undefined" ? pey : g.py;
  }
    A.renderWorldEntities = renderWorldEntities;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
