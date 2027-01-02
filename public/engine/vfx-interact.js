(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.vfxInteract = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  return function attach_vfxInteract(ctx) {
    const { g, content, opts, director, paperMathMod, paperDirMod, PI, clamp, makeRng, compactInPlace, onSfx, onLoreUnlock, onCutsceneSeen, onProgressionChange } = ctx;
    const { ROOM_W, ROOM_H, LAYER_NAMES, MAX_FLOORS, MAX_BG_MOTES, MAX_GHOSTS, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_HEAL, FLOOR_STORY_CUTSCENES, STORY_CUTSCENE_ORDER, BLINK_TUTORIAL_CUTSCENE_ID, RAR_COMMON, RAR_RARE, RAR_EPIC, HEROES, SIDEARMS, TECHS, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS } = content;
    const BLINK_TUT_ID = typeof BLINK_TUTORIAL_CUTSCENE_ID === "number" ? BLINK_TUTORIAL_CUTSCENE_ID : 11;
    const { randf } = ctx;
    function initBgMotes() {
      g.motes = [];
      for (let i = 0; i < MAX_BG_MOTES; i += 1) {
        g.motes.push({
          x: randf(0, ROOM_W), y: randf(0, ROOM_H),
          vx: g.floorNum === 2 ? randf(28, 72) : randf(-16, 16),
          vy: g.floorNum === 2 ? randf(-12, 12) : randf(-42, -12),
          r: randf(3, 9), alpha: randf(45, 130) / 255, phase: randf(0, 6.28),
        });
      }
    }

    function spawnText(x, y, text, color, z) {
      if (g.texts.length >= 44) g.texts.shift();
      let ty = y;
      const tz = z || 0;
      const rmNow = ctx.curRoom ? ctx.curRoom() : null;
      if (rmNow && rmNow.portal && rmNow.portal.active && Math.abs(x - rmNow.portal.x) < 230 && (ty - tz) > rmNow.portal.y - 215 && (ty - tz) < rmNow.portal.y + 45) {
        ty = Math.min(ty, rmNow.portal.y - 220 + tz);
      }
      for (let pass = 0; pass < 5; pass += 1) {
        let hit = false;
        for (let i = 0; i < g.texts.length; i += 1) {
          const ot = g.texts[i];
          if (ot && ot.life > 0.15 && Math.abs(ot.x - x) < 126 && Math.abs((ot.y - ot.z) - (ty - tz)) < 26) {
            hit = true;
            break;
          }
        }
        if (!hit) break;
        ty -= 28;
      }
      g.texts.push({ x, y: ty, z: tz, vy: -48, life: 0.9, text: String(text), color: color || "#f8fafc" });
    }
    function spawnRing(x, y, maxR, color, dur, z, cross) {
      if (g.rings.length >= 24) g.rings.shift();
      g.rings.push({ x, y, z: z || 0, r: 16, maxR, life: dur, maxLife: dur, color: color || "#38bdf8", cross: Boolean(cross) });
    }
    function spawnShockwave(x, y, maxR, speed, dmg, color) {
      if (g.shocks.length >= 12) g.shocks.shift();
      g.shocks.push({ x, y, windup: 0.23, r: 28, maxR, speed, thickness: 24, dmg, jumpedOver: false, hitPlayer: false, color: color || "#facc15" });
      if (ctx.stampDecal) ctx.stampDecal("impact", x, y, { radius: Math.min(54, Math.max(26, (maxR || 120) * 0.28)) });
      onSfx("wallSlam");
    }
    function spawnParts(x, y, color, n, spd, z) {
      for (let k = 0; k < n; k += 1) {
        if (g.parts.length >= 180) g.parts.shift();
        const a = randf(0, 2 * PI), s = randf(spd * 0.35, spd);
        g.parts.push({ x, y, z: z || 0, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: randf(4, 8), life: randf(0.22, 0.44), maxLife: 0.44, color });
      }
    }
    function spawnGhost(x, y, z, color) {
      if (g.ghosts.length >= MAX_GHOSTS) g.ghosts.shift();
      g.ghosts.push({ x, y, z, life: 0.28, color });
    }
    function spawnPickup(x, y, kind, val) {
      if (g.pickups.length >= 96) g.pickups.shift();
      g.pickups.push({ x, y, life: 38, kind, val });
    }
    function spawnCrate(x, y, kind, bossDrop, crateId) {
      if (g.crates.length >= 14) return null;
      const crate = { x: clamp(x, 160, ROOM_W - 160), y: clamp(y, 160, ROOM_H - 160), r: 28, kind, fuseT: 0, hitFlash: 0, bossDrop: Boolean(bossDrop), crateId: crateId ? String(crateId) : "" };
      g.crates.push(crate); return crate;
    }

    function syncBlinkCaps() {
      const bl = g.blinkLvl || 1;
      const hasExec = ctx.hasMechanic("blinkExec") || ctx.hasMechanic("blinkExecute");
      const baseCharges = !hasExec ? 1 : (bl >= 9 ? 5 : (bl >= 6 ? 4 : (bl >= 3 ? 3 : 2)));
      g.blinkMaxCharges = baseCharges + (g.techs[2] ? 1 : 0) + (ctx.hasRoomCard(6) ? 1 : 0) + (ctx.hasMechanic("apexCharge") ? 1 : 0) + (g.bonusBlinkCharges || 0);
      if (g.blinkCharges > g.blinkMaxCharges) g.blinkCharges = g.blinkMaxCharges;
    }

    function applyFloorPowerup(pid) {
      const idx = clamp(Math.floor(pid || 0), 0, FLOOR_POWERUPS.length - 1);
      const pw = FLOOR_POWERUPS[idx];
      if (!pw) return null;
      g.floorPowerups.push(pw.id);
      g.bonusBlinkCharges += pw.blinkCharges || 0;
      g.bonusBlinkDmg += pw.blinkDmg || 0;
      g.bonusHp += pw.hp || 0;
      g.bonusArmor += pw.armor || 0;
      g.bonusGunDmg += pw.gunDmg || 0;
      g.bonusCrit += pw.crit || 0;
      g.bonusSpd += pw.spd || 0;
      g.bonusJump += pw.jump || 0;
      g.bonusGlide += pw.glide || 0;
      g.bonusSwingSpdPct = (g.bonusSwingSpdPct || 0) + (pw.swingSpdPct || 0);
      g.bonusSlashReach = (g.bonusSlashReach || 0) + (pw.slashReach || 0);
      ctx.recomputeStats(true);
      if (pw.fullHeal || pw.hp >= 40) g.hp = g.maxHp;
      syncBlinkCaps();
      if (pw.blinkCharges > 0) g.blinkCharges = g.blinkMaxCharges;
      ctx.pushRewardToast({
        kind: "powerup",
        title: pw.name,
        subtitle: "RELIC POWER-UP",
        stats: [pw.desc],
        rarity: 2,
        isUpgrade: true,
        color: pw.color || "#c084fc",
      });
      return pw;
    }

    function setUnlockedLore(loreIds, cutsceneIds) {
      if (Array.isArray(loreIds)) g.loreUnlocked = Array.from(new Set(loreIds.map(Number).filter((n) => n >= 0 && n < LORE_RELICS.length))).sort((a, b) => a - b);
      if (Array.isArray(cutsceneIds)) g.cutscenesSeen = Array.from(new Set(cutsceneIds.map(Number).filter((n) => n >= 0 && n < CUTSCENES.length))).sort((a, b) => a - b);
    }

    function unlockNextLoreRelic() {
      let pick = LORE_RELICS.find((r) => r.difficultyMin === g.danger && !g.loreUnlocked.includes(r.id));
      if (!pick) pick = LORE_RELICS.find((r) => r.difficultyMin <= g.danger && !g.loreUnlocked.includes(r.id));
      if (!pick) pick = LORE_RELICS.find((r) => r.difficultyMin === g.danger) || LORE_RELICS[0];
      const isNew = !g.loreUnlocked.includes(pick.id);
      if (isNew) {
        g.loreUnlocked.push(pick.id);
        g.loreUnlocked.sort((a, b) => a - b);
        onLoreUnlock(pick.id);
      }
      g.loreCollectedRun += 1;
      g.bonusMaxHp = (g.bonusMaxHp || 0) + 5;
      ctx.recomputeStats(true);
      const loreG = (ctx.BAL.economy && ctx.BAL.economy.loreGold != null) ? ctx.BAL.economy.loreGold : 8;
      g.gold += loreG;
      g.totalGoldEarned += loreG;
      gainBladeXp(2);
      gainBlinkXp(1);
      const insight = { name: "Field Insight", desc: "+5 Max HP, +" + loreG + "G & Mastery XP" };
      return { relic: pick, isNew, powerup: insight };
    }

    function startCutscene(id, afterPhase = "playing", returnLore = false, reel = false) {
      const cid = clamp(Math.floor(id || 0), 0, CUTSCENES.length - 1);
      g.cutsceneId = cid;
      g.cutsceneBeat = 0;
      g.cutsceneAfterPhase = afterPhase;
      g.cutsceneReturnLore = Boolean(returnLore);
      g.cutsceneReel = Boolean(reel);
      if (!g.cutscenesSeen.includes(cid)) {
        g.cutscenesSeen.push(cid);
        g.cutscenesSeen.sort((a, b) => a - b);
        onCutsceneSeen(cid);
      }
      if (ctx.checkStoryHeroUnlocks) ctx.checkStoryHeroUnlocks("cutscene", cid);
      ctx.setPhase("cutscene");
      onSfx("shrine");
    }

    function startCutsceneReel(startId = 0, returnLore = true) {
      startCutscene(startId, returnLore ? "lore" : "title", returnLore, true);
    }

    function finishCutscene() {
      const target = g.cutsceneReturnLore ? "lore" : (g.cutsceneAfterPhase || "playing");
      g.cutsceneReturnLore = false;
      g.cutsceneReel = false;
      ctx.setPhase(target);
      if (target === "playing") {
        const rmCur = ctx.curRoom ? ctx.curRoom() : null;
        const inClearedBoss = Boolean(g.bossDefeatedFloor && rmCur && rmCur.type === content.ROOM_BOSS && rmCur.cleared);
        if (inClearedBoss) {
          ctx.setBanner("PORTAL OPEN — STEP THROUGH TO NEXT FLOOR [A]", 2.2);
        } else {
          const b = content.getBiomeForFloor ? content.getBiomeForFloor(g.floorNum) : (BIOMES[Math.max(0, g.floorNum - 1)] || BIOMES[0]);
          ctx.setBanner(b.fullName, 2.2);
        }
      }
    }

    function advanceCutscene() {
      const cs = CUTSCENES[g.cutsceneId];
      if (!cs) { finishCutscene(); return; }
      if (g.cutsceneBeat + 1 < cs.beats.length) {
        g.cutsceneBeat += 1;
        onSfx("scrap");
      } else if (g.cutsceneReel) {
        const order = Array.isArray(STORY_CUTSCENE_ORDER) && STORY_CUTSCENE_ORDER.length > 0
          ? STORY_CUTSCENE_ORDER
          : [0, 5, 6, 1, 7, 8, 2, 9, 10, 3, 4];
        const pos = order.indexOf(g.cutsceneId);
        if (pos >= 0 && pos + 1 < order.length) {
          g.cutsceneId = order[pos + 1];
          g.cutsceneBeat = 0;
          if (!g.cutscenesSeen.includes(g.cutsceneId)) {
            g.cutscenesSeen.push(g.cutsceneId);
            g.cutscenesSeen.sort((a, b) => a - b);
            onCutsceneSeen(g.cutsceneId);
          }
          onSfx("shrine");
        } else {
          finishCutscene();
        }
      } else {
        finishCutscene();
      }
    }

    function skipCutscene() {
      finishCutscene();
    }

    function interactPrompt() {
      const rm = ctx.curRoom();
      if (g.phase !== "playing") return null;
      if (rm.isPrologue && typeof ctx.getPrologueInteractPrompt === "function") {
        const pp = ctx.getPrologueInteractPrompt(rm);
        if (pp) return pp;
      }
      if (rm.bossDrop && rm.bossDrop.active && !rm.bossDrop.claimed && Math.hypot(g.px - rm.bossDrop.x, g.py - rm.bossDrop.y) < 120) {
        const pw = FLOOR_POWERUPS[rm.bossDrop.powerupId] || FLOOR_POWERUPS[0];
        return { text: `[A] CLAIM ${pw.name.toUpperCase()}`, x: rm.bossDrop.x, y: rm.bossDrop.y, z: 24, kind: "bossDrop" };
      }
      if (rm.portal && rm.portal.active && Math.hypot(g.px - rm.portal.x, g.py - rm.portal.y) < 128) {
        return { text: `[A] ASCEND -> FLOOR ${rm.portal.targetFloor}`, x: rm.portal.x, y: rm.portal.y, z: 24, kind: "portal" };
      }
      if (rm.type === ROOM_TREASURE && !rm.rewardTaken && Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5) < 120) {
        return { text: "[A] CLAIM RELIC + GEAR", x: ROOM_W * 0.5, y: ROOM_H * 0.5, z: 18, kind: "treasure" };
      }
      if (ctx.getNearestGroundLoot) {
        const loot = ctx.getNearestGroundLoot(rm, 86);
        if (loot && loot.item) {
          return { text: "[A] PICK UP " + loot.item.name.toUpperCase(), x: loot.x, y: loot.y, z: 16, kind: "groundLoot", loot };
        }
      }
      if (rm.lorePuzzle && rm.lorePuzzle.active && !rm.lorePuzzle.collected && Math.hypot(g.px - rm.lorePuzzle.x, g.py - rm.lorePuzzle.y) < 118 && g.pz >= rm.lorePuzzle.z - 42) {
        return { text: "[A] COLLECT LORE RELIC", x: rm.lorePuzzle.x, y: rm.lorePuzzle.y, z: rm.lorePuzzle.z + 24, kind: "lore" };
      }
      const doorsOpen = ctx.areDoorsOpen ? ctx.areDoorsOpen(rm) : rm.cleared;
      if (rm.stairUp && doorsOpen && Math.hypot(g.px - rm.stairUp.x, g.py - rm.stairUp.y) < 68 && Math.abs(g.pz - rm.stairUp.z) < 48) {
        return { text: `[A] ▲ ${LAYER_NAMES[rm.stairUp.targetZ] || "UPPER"} STAIRS`, x: rm.stairUp.x, y: rm.stairUp.y, z: rm.stairUp.z + 24, kind: "stairUp" };
      }
      if (rm.stairDown && doorsOpen && Math.hypot(g.px - rm.stairDown.x, g.py - rm.stairDown.y) < 66 && g.pz < 34) {
        return { text: `[A] ▼ ${LAYER_NAMES[rm.stairDown.targetZ] || "LOWER"} STAIRS`, x: rm.stairDown.x, y: rm.stairDown.y, z: 24, kind: "stairDown" };
      }
      if (rm.type === ROOM_SHOP && Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5) < 130) {
        return { text: "[A] OPEN MERCHANT", x: ROOM_W * 0.5, y: ROOM_H * 0.5, z: 18, kind: "shop" };
      }
      if (rm.type === ROOM_FORGE && Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5) < 130) {
        return { text: "[A] OPEN FORGE ANVIL", x: ROOM_W * 0.5, y: ROOM_H * 0.5, z: 18, kind: "forge" };
      }
      if (rm.type === ROOM_HEAL && !rm.rewardTaken && Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5) < 135) {
        const healText = g.hp < g.maxHp ? "[A] RESTORE HEALTH (+50% HP)" : "[A] SANCTUARY BLESSING (+15 SHIELD)";
        return { text: healText, x: ROOM_W * 0.5, y: ROOM_H * 0.5, z: 24, kind: "heal" };
      }
      if (g.pz <= 24 && g.crates) {
        for (let ci = 0; ci < g.crates.length; ci += 1) {
          const c = g.crates[ci];
          if (c && c.kind === content.CRATE_TNT && c.fuseT <= 0 && Math.hypot(g.px - c.x, g.py - c.y) < 68) {
            return { text: "[A] ARM BARREL FUSE", x: c.x, y: c.y, z: 22, kind: "barrel", crate: c };
          }
        }
      }
      if (rm.cleared && ctx.getNearestRoomVignette && content.ENVIRONMENTAL_VIGNETTES) {
        const vig = ctx.getNearestRoomVignette(rm, 115);
        const meta = vig ? content.ENVIRONMENTAL_VIGNETTES[vig.key] : null;
        if (vig && meta) {
          return { text: "[A] INSPECT " + meta.title.toUpperCase(), x: vig.x, y: vig.y, z: 22, kind: "vignette", vignette: vig, meta };
        }
      }
      return null;
    }

    function closeJournalNote() {
      g.activeJournalNote = null;
      if (g.phase === "journalNote") ctx.setPhase("playing");
    }

    function activateHealAltar(rm) {
      if (!rm || rm.type !== ROOM_HEAL || rm.rewardTaken) return false;
      rm.rewardTaken = true;
      rm.healStandT = 0;
      g.healAltarsUsed = (g.healAltarsUsed || 0) + 1;
      g.execStumbleT = 0;
      const missing = Math.max(0, g.maxHp - g.hp);
      if (missing > 0.5) {
        const gain = Math.min(missing, Math.max(18, Math.round(g.maxHp * 0.50)));
        g.hp = Math.min(g.maxHp, g.hp + gain);
        spawnRing(ROOM_W * 0.5, ROOM_H * 0.5, 170, "#10b981", 0.48, 0);
        spawnParts(ROOM_W * 0.5, ROOM_H * 0.5, "#6ee7b7", 18, 170, 20);
        spawnText(ROOM_W * 0.5, ROOM_H * 0.5, "+" + String(Math.round(gain)) + " HP!", "#6ee7b7", 54);
        ctx.setBanner("SANCTUARY PILLAR: +" + String(Math.round(gain)) + " HP RESTORED!", 2.8);
      } else {
        g.roomShieldHp = Math.min(80, (g.roomShieldHp || 0) + 10);
        spawnRing(ROOM_W * 0.5, ROOM_H * 0.5, 170, "#38bdf8", 0.48, 0);
        spawnParts(ROOM_W * 0.5, ROOM_H * 0.5, "#7dd3fc", 16, 160, 20);
        spawnText(ROOM_W * 0.5, ROOM_H * 0.5, "+10 SHIELD!", "#7dd3fc", 54);
        ctx.setBanner("SANCTUARY PILLAR: FULL HP -> +10 SHIELD!", 2.8);
      }
      onSfx("levelUp");
      return true;
    }

    function interactRoom() {
      const rm = ctx.curRoom();
      if (g.phase !== "playing") return false;
      if (rm.isPrologue && typeof ctx.interactPrologue === "function" && ctx.interactPrologue(rm)) return true;
      if (rm.bossDrop && rm.bossDrop.active && !rm.bossDrop.claimed && Math.hypot(g.px - rm.bossDrop.x, g.py - rm.bossDrop.y) < 120) {
        rm.bossDrop.claimed = true;
        g.bossDropsClaimed += 1;
        if (ctx.hasMechanic("techForge")) g.skillPts += 1;
        const bossGear = ctx.rollGear(-1, g.floorNum, RAR_EPIC);
        if (ctx.spawnGroundLoot) ctx.spawnGroundLoot(bossGear, rm.bossDrop.x + 54, rm.bossDrop.y + 12);
        else ctx.addGearToBag(bossGear);
        const pw = applyFloorPowerup(rm.bossDrop.powerupId);
        spawnRing(rm.bossDrop.x, rm.bossDrop.y, 180, "#facc15", 0.45);
        spawnParts(rm.bossDrop.x, rm.bossDrop.y, "#facc15", 22, 240);
        if (g.pendingBossUnlockDraft && g.deckMode === "season" && g.progression.seasonDeck.length === 0) {
          g.pendingDraft = ctx.generateDraftChoices(3);
          g.draftsRemaining = 1;
          g.draftPicked = false;
          ctx.setPhase("bossDraft");
          onSfx("levelUp");
          return true;
        }
        if (g.floorNum === 1 && !g.demoMode && !opts.skipCutscenes && !g.cutscenesSeen.includes(BLINK_TUT_ID)) {
          startCutscene(BLINK_TUT_ID, "playing", false);
          return true;
        }
        ctx.setBanner(`CLAIMED ${pw ? pw.name.toUpperCase() : "RELIC"}!${ctx.hasMechanic("techForge") ? " +1 TECH PT [T]" : ""}`, 3.0);
        onSfx("levelUp");
        return true;
      }
      if (rm.portal && rm.portal.active && Math.hypot(g.px - rm.portal.x, g.py - rm.portal.y) < 128 && g.portalCd <= 0) {
        if (g.pendingBossUnlockDraft && g.deckMode === "season" && g.progression.seasonDeck.length === 0) {
          g.pendingDraft = ctx.generateDraftChoices(3);
          g.draftsRemaining = 1;
          g.draftPicked = false;
          ctx.setPhase("bossDraft");
          onSfx("levelUp");
          return true;
        }
        g.portalCd = 0.6;
        g.floorsDescended += 1;
        const nf = Math.min(MAX_FLOORS, g.floorNum + 1);
        ctx.generateFloor(nf, (g.runSeed + nf * 101) >>> 0);
        if (ctx.checkStoryHeroUnlocks) ctx.checkStoryHeroUnlocks("floor", nf);
        onSfx("shrine");
        const floorCs = FLOOR_STORY_CUTSCENES ? FLOOR_STORY_CUTSCENES[nf] : undefined;
        if (nf === 2 && !g.demoMode && !opts.skipCutscenes && !g.cutscenesSeen.includes(BLINK_TUT_ID)) {
          startCutscene(BLINK_TUT_ID, "playing", false);
        } else if (!g.demoMode && !opts.skipCutscenes && typeof floorCs === "number" && !g.cutscenesSeen.includes(floorCs)) {
          startCutscene(floorCs, "playing", false);
        } else {
          ctx.setBanner(BIOMES[nf - 1].fullName, 2.5);
        }
        return true;
      }
      if (rm.type === ROOM_TREASURE && !rm.rewardTaken && Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5) < 120) {
        rm.rewardTaken = true;
        g.treasuresClaimed += 1;
        const chestG = (ctx.BAL.economy && ctx.BAL.economy.treasureGold != null) ? ctx.BAL.economy.treasureGold : 12;
        g.gold += chestG;
        g.totalGoldEarned += chestG;
        const chestGear = ctx.rollGear(-1, g.floorNum, g.floorNum >= 3 ? RAR_RARE : RAR_COMMON);
        if (ctx.spawnGroundLoot) ctx.spawnGroundLoot(chestGear, ROOM_W * 0.5 + 48, ROOM_H * 0.5 + 16); else ctx.addGearToBag(chestGear);
        spawnRing(ROOM_W * 0.5, ROOM_H * 0.5, 160, "#facc15", 0.42);
        ctx.setBanner("TREASURE CHEST: +" + chestG + "G + GEAR DROP!", 2.4);
        onSfx("levelUp");
        return true;
      }
      if (ctx.getNearestGroundLoot) {
        const loot = ctx.getNearestGroundLoot(rm, 86);
        if (loot && loot.item && ctx.pickupGroundLoot) {
          return ctx.pickupGroundLoot(loot.uid, true);
        }
      }
      if (rm.lorePuzzle && rm.lorePuzzle.active && !rm.lorePuzzle.collected && Math.hypot(g.px - rm.lorePuzzle.x, g.py - rm.lorePuzzle.y) < 118 && g.pz >= rm.lorePuzzle.z - 42) {
        rm.lorePuzzle.collected = true;
        const res = unlockNextLoreRelic();
        spawnRing(rm.lorePuzzle.x, rm.lorePuzzle.y, 175, "#facc15", 0.48);
        spawnParts(rm.lorePuzzle.x, rm.lorePuzzle.y, "#fde047", 24, 240);
        g.activeJournalNote = { relic: res.relic, isNew: res.isNew, powerup: res.powerup, floorNum: g.floorNum };
        // Row 76: Never pause/block gameplay with journal modal on pickup — show non-blocking crystal pill!
        if (ctx.pushRewardToast) {
          ctx.pushRewardToast({
            kind: "lore",
            title: res.relic.title,
            subtitle: res.isNew ? "NEW LORE RELIC" : "FIELD INSIGHT",
            stats: [res.powerup.desc],
            rarity: 2,
            color: "#facc15",
            life: 2.8,
            deferDuringCombat: false,
          });
        }
        ctx.setBanner(`${res.isNew ? "NEW NOTE" : "JOURNAL NOTE"}: ${res.relic.title.toUpperCase()}! [L] CODEX`, 3.0);
        onSfx("victory");
        return true;
      }
      const doorsOpen = ctx.areDoorsOpen ? ctx.areDoorsOpen(rm) : rm.cleared;
      if (rm.stairUp && doorsOpen && g.portalCd <= 0 && Math.hypot(g.px - rm.stairUp.x, g.py - rm.stairUp.y) < 68 && Math.abs(g.pz - rm.stairUp.z) < 48) {
        g.portalCd = 0.55; g.doorsTraversed += 1; g.stairsTraversed = (g.stairsTraversed || 0) + 1;
        ctx.enterRoom(g.roomX, g.roomY, 4, rm.stairUp.targetZ);
        onSfx("shrine");
        return true;
      }
      if (rm.stairDown && doorsOpen && g.portalCd <= 0 && Math.hypot(g.px - rm.stairDown.x, g.py - rm.stairDown.y) < 66 && g.pz < 34) {
        g.portalCd = 0.55; g.doorsTraversed += 1; g.stairsTraversed = (g.stairsTraversed || 0) + 1;
        ctx.enterRoom(g.roomX, g.roomY, 5, rm.stairDown.targetZ);
        onSfx("shrine");
        return true;
      }
      if (rm.type === ROOM_SHOP && Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5) < 130) {
        ctx.openShop();
        return true;
      }
      if (rm.type === ROOM_FORGE && Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5) < 130) {
        g.forgeSel = 0;
        ctx.setPhase("forge");
        return true;
      }
      if (rm.type === ROOM_HEAL && !rm.rewardTaken && Math.hypot(g.px - ROOM_W * 0.5, g.py - ROOM_H * 0.5) < 135) {
        return activateHealAltar(rm);
      }
      if (g.pz <= 24 && g.crates) {
        for (let ci = 0; ci < g.crates.length; ci += 1) {
          const c = g.crates[ci];
          if (c && c.kind === content.CRATE_TNT && c.fuseT <= 0 && Math.hypot(g.px - c.x, g.py - c.y) < 68) {
            c.fuseT = 2.0;
            c.armGraceT = 0.45;
            c.armedByInteract = true;
            spawnText(c.x, c.y - 34, "FUSE ARMED! RUN!", "#facc15");
            spawnParts(c.x, c.y, "#facc15", 8, 120);
            onSfx("hit");
            return true;
          }
        }
      }
      if (rm.cleared && ctx.getNearestRoomVignette && ctx.inspectVignette && content.ENVIRONMENTAL_VIGNETTES) {
        const vig = ctx.getNearestRoomVignette(rm, 115);
        const meta = vig ? content.ENVIRONMENTAL_VIGNETTES[vig.key] : null;
        if (vig && meta) return ctx.inspectVignette(vig, meta);
      }
      return false;
    }

    function canUnlockTech(id) {
      if (id < 0 || id >= TECHS.length || g.techs[id]) return false;
      const t = TECHS[id];
      const total = ctx.getTotalTechs();
      const brCnt = ctx.getBranchCount(t.branch);
      if (t.tier === 1 && total < 1) return false;
      if (t.tier === 2 && brCnt < 2 && total < 3) return false;
      if (t.tier === 3 && brCnt < 3) return false;
      return g.skillPts > 0;
    }

    function getRespecCost() {
      return (g.freeRespecsLeft || 0) > 0 ? 0 : (ctx.TECH_TUNING.respecGoldCost || 25);
    }

    function respecTechs() {
      const total = ctx.getTotalTechs();
      if (total <= 0) return false;
      const cost = getRespecCost();
      if (cost > 0 && g.gold < cost) {
        ctx.setBanner("NEED " + String(cost) + "G TO RESET SKILLS", 1.6);
        onSfx("hurt");
        return false;
      }
      if (cost > 0) g.gold -= cost;
      else g.freeRespecsLeft = Math.max(0, (g.freeRespecsLeft || 0) - 1);
      g.respecCount = (g.respecCount || 0) + 1;
      g.skillPts += total;
      g.techs = new Array(TECHS.length).fill(0);
      g.evos = new Array(TECHS.length).fill(0);
      ctx.recomputeStats(false);
      syncBlinkCaps();
      ctx.setBanner("SKILLS RESET! +" + String(total) + " PTS", 2.0);
      onSfx("levelUp");
      return true;
    }

    function buildDerivedStats() {
      const drPct = ctx.getDrPct();
      const sd = SIDEARMS[ctx.currentGunId()];
      const sdDmg = ctx.getSidearmDmg();
      const bDmg = ctx.getBlinkDmg();
      const eMult = ctx.getExecMult();
      return {
        hp: Math.round(g.hp),
        maxHp: Math.round(g.maxHp),
        armor: g.armor,
        drPct,
        ehp: Math.round(g.maxHp / Math.max(0.15, 1 - drPct / 100)),
        roomShield: Math.round(g.roomShieldHp || 0),
        speed: Math.round(ctx.getMoveSpeed()),
        critPct: ctx.sumGearCrit(),
        blinkLvl: g.blinkLvl,
        bladeLvl: g.bladeLvl || 1,
        bladeXp: g.bladeXp || 0,
        bladeXpNext: g.bladeXpNext || 60,
        heroLvl: g.heroLvl || 1,
        heroXp: g.heroXp || 0,
        heroXpNext: g.heroXpNext || 100,
        bostonDistrictsFound: g.bostonDistrictsFound || 0,
        bostonCachesOpened: g.bostonCachesOpened || 0,
        blinkDmg: Math.round(bDmg),
        execDmg: Math.round(bDmg * eMult),
        execMult: Number(eMult.toFixed(2)),
        blinkRange: Math.round(ctx.getBlinkRange()),
        blinkCd: Number(ctx.getBlinkRechargeDur().toFixed(1)),
        blinkMaxCharges: g.blinkMaxCharges,
        glidePct: Math.round(ctx.getGlideMult() * 100),
        sidearmDmg: Math.round(sdDmg),
        sidearmDps: Math.round((sdDmg * sd.proj) / Math.max(0.15, sd.cd)),
        slashDmg: Math.round(ctx.getSlashDmg()),
        lifesteal: ctx.sumGearLifesteal(),
        goldPct: ctx.getGoldFindPct(),
        flowStacks: g.flowStacks,
        flowMax: ctx.getMaxFlowStacks(),
        hybridCombos: ctx.getActiveHybridCombos(),
        heroTrait: HEROES[g.heroIdx],
        respecCost: getRespecCost(),
        totalTechs: ctx.getTotalTechs(),
      };
    }

    function previewTechStats(id) {
      const before = buildDerivedStats();
      if (id < 0 || id >= TECHS.length || g.techs[id]) return { before, after: before };
      const savedHp = g.hp, savedMaxHp = g.maxHp, savedArm = g.armor, savedCh = g.blinkMaxCharges;
      const savedT = g.techs[id], savedE = g.evos[id];
      g.techs[id] = 1;
      g.evos[id] = 1;
      ctx.recomputeStats(false);
      syncBlinkCaps();
      const after = buildDerivedStats();
      g.techs[id] = savedT;
      g.evos[id] = savedE;
      g.hp = savedHp;
      g.maxHp = savedMaxHp;
      g.armor = savedArm;
      g.blinkMaxCharges = savedCh;
      return { before, after };
    }

    function unlockTech(id) {
      if (!canUnlockTech(id)) return false;
      g.skillPts -= 1;
      g.techs[id] = 1;
      g.evos[id] = 1;
      g.techUnlocks += 1;
      ctx.recomputeStats(id === 9);
      syncBlinkCaps();
      if (id === 2) g.blinkCharges = g.blinkMaxCharges;
      ctx.setBanner(`UNLOCKED: ${TECHS[id].name.toUpperCase()}!`, 2.0);
      onSfx("levelUp");
      return true;
    }

    function gainBlinkXp(amt) {
      const maxLv = content.MAX_BLINK_LVL || 10;
      const curve = content.BLINK_XP_CURVE || [45, 70, 105, 150, 205, 270, 350, 445, 560];
      if (g.blinkLvl >= maxLv) return;
      g.blinkXp += amt;
      while (g.blinkLvl < maxLv && g.blinkXp >= g.blinkXpNext) {
        const prevDmg = Math.round(ctx.getBlinkDmg());
        const prevRng = Math.round(ctx.getBlinkRange());
        const prevCd = ctx.getBlinkRechargeDur();
        const prevCharges = g.blinkMaxCharges;
        g.blinkXp -= g.blinkXpNext;
        g.blinkLvl += 1;
        g.blinkXpNext = g.blinkLvl >= maxLv ? 0 : (curve[Math.min(curve.length - 1, g.blinkLvl - 1)] || (45 + g.blinkLvl * 50));
        syncBlinkCaps();
        g.blinkCharges = g.blinkMaxCharges;
        const nextDmg = Math.round(ctx.getBlinkDmg());
        const nextRng = Math.round(ctx.getBlinkRange());
        const nextCd = ctx.getBlinkRechargeDur();
        const deltas = ["DMG " + prevDmg + "→" + nextDmg];
        if (nextRng > prevRng) deltas.push("RNG +" + (nextRng - prevRng) + "px");
        if (nextCd < prevCd - 0.01) deltas.push("CD -" + (prevCd - nextCd).toFixed(2) + "s");
        if (g.blinkMaxCharges > prevCharges) deltas.push(g.blinkMaxCharges + " CHARGES");
        if (g.blinkLvl === 3) deltas.push("CHAIN!");
        else if (g.blinkLvl === 4) deltas.push("TIME DILATION!");
        else if (g.blinkLvl === 5) deltas.push("SLICE!");
        else if (g.blinkLvl === 7) deltas.push("WIDE CHAIN +35%!");
        else if (g.blinkLvl === 10) deltas.push("APEX PHANTOM (+15% EXEC)!");
        const msg = "BLINK LV " + g.blinkLvl + "! " + deltas.join(" · ");
        ctx.pushRewardToast({
          kind: "levelup",
          title: "BLINK LEVEL " + g.blinkLvl,
          subtitle: "EXECUTION MASTERY",
          stats: deltas,
          rarity: 3,
          isUpgrade: true,
          color: "#38bdf8",
        });
        ctx.setBanner(msg, 2.8);
        spawnRing(g.px, g.py, 175, "#38bdf8", 0.48);
        onSfx("levelUp");
      }
    }

    function gainBladeXp(amt) {
      const maxLv = content.MAX_BLADE_LVL || 10;
      const curve = content.BLADE_XP_CURVE || [60, 95, 140, 195, 260, 340, 435, 550, 690];
      if ((g.bladeLvl || 1) >= maxLv) return;
      g.bladeXp = (g.bladeXp || 0) + amt;
      if (!g.bladeXpNext) g.bladeXpNext = curve[0];
      while ((g.bladeLvl || 1) < maxLv && g.bladeXp >= g.bladeXpNext) {
        const prevDmg = Math.round(ctx.getSlashDmg());
        g.bladeXp -= g.bladeXpNext;
        g.bladeLvl = (g.bladeLvl || 1) + 1;
        g.bladeXpNext = g.bladeLvl >= maxLv ? 0 : (curve[Math.min(curve.length - 1, g.bladeLvl - 1)] || (60 + g.bladeLvl * 55));
        const nextDmg = Math.round(ctx.getSlashDmg());
        const stats = ["DMG " + prevDmg + "→" + nextDmg, "+4% SWING SPD", "+6px REACH"];
        if (g.bladeLvl === 3) stats.push("CRIT EDGE (+5% CRIT)!");
        else if (g.bladeLvl === 5) stats.push("FINISHER SURGE (+15%)!");
        else if (g.bladeLvl === 7) stats.push("KEEN TEMPER (+5% CRIT)!");
        else if (g.bladeLvl === 9) stats.push("EXECUTIONER (+18% BLEED)!");
        else if (g.bladeLvl === 10) stats.push("MASTERWORK (+10% CRIT +20% FIN)!");
        ctx.pushRewardToast({
          kind: "levelup",
          title: "BLADE LV " + g.bladeLvl,
          subtitle: "SWORD MASTERY",
          stats,
          rarity: g.bladeLvl >= 7 ? 3 : 2,
          isUpgrade: true,
          color: "#f97316",
        });
        ctx.setBanner("BLADE LV " + g.bladeLvl + "! " + stats.join(" · "), 2.8);
        spawnRing(g.px, g.py, 165, "#f97316", 0.42);
        onSfx("levelUp");
      }
    }

    ctx.initBgMotes = initBgMotes; ctx.spawnText = spawnText; ctx.spawnRing = spawnRing; ctx.spawnShockwave = spawnShockwave; ctx.spawnParts = spawnParts; ctx.spawnGhost = spawnGhost; ctx.spawnPickup = spawnPickup; ctx.spawnCrate = spawnCrate; ctx.syncBlinkCaps = syncBlinkCaps; ctx.applyFloorPowerup = applyFloorPowerup; ctx.setUnlockedLore = setUnlockedLore; ctx.unlockNextLoreRelic = unlockNextLoreRelic; ctx.startCutscene = startCutscene; ctx.startCutsceneReel = startCutsceneReel; ctx.finishCutscene = finishCutscene; ctx.advanceCutscene = advanceCutscene; ctx.skipCutscene = skipCutscene; ctx.interactPrompt = interactPrompt; ctx.closeJournalNote = closeJournalNote; ctx.activateHealAltar = activateHealAltar; ctx.interactRoom = interactRoom; ctx.canUnlockTech = canUnlockTech; ctx.getRespecCost = getRespecCost; ctx.respecTechs = respecTechs; ctx.buildDerivedStats = buildDerivedStats; ctx.previewTechStats = previewTechStats; ctx.unlockTech = unlockTech; ctx.gainBlinkXp = gainBlinkXp; ctx.gainBladeXp = gainBladeXp;
  };
});
