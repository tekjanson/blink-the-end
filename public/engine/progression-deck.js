(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.progressionDeck = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  return function attach_progressionDeck(ctx) {
    const { g, content, opts, director, paperMathMod, paperDirMod, PI, clamp, makeRng, compactInPlace, onSfx, onLoreUnlock, onCutsceneSeen, onProgressionChange } = ctx;
    const { MAX_FLOORS, SLOT_SIDEARM, CARDS, HEROES, getSeasonInfo, handSizeForDeck, computeComplexityTier, gritNeededForDeck, isMechanicUnlocked, getNextMilestone, rolloverSeasonIfNeeded, uniqueCardIds, clone } = content;
    const { rand, randInt } = ctx;
    const upgMult = (it) => {
      const lvl = (it && it.upgradeLvl) || 0;
      return 1 + lvl * 0.22 + lvl * lvl * 0.04;
    };
    const sumGear = (key, scaleUpg = false) =>
      g.equipped.reduce((acc, it) => acc + (it ? Math.round((it[key] || 0) * (scaleUpg ? upgMult(it) : 1)) : 0), 0);
    const sumGearArmor = () => {
      const raw = g.equipped.reduce((acc, it) => acc + (it ? (it.armorBonus || 0) + Math.floor((it.upgradeLvl || 0) / 2) : 0), 0);
      return (g.heroIdx === 1 && hasHeroTrait()) ? Math.round(raw * 1.25) : raw;
    };
    const TECH_TUNING = content.TECH_TUNING || {
      shadowReachRange: 80,
      shadowReachExecPct: 20,
      shadowReachFlowPct: 8,
      mastery3Mult: 1.20,
      mastery4Mult: 1.45,
      respecGoldCost: 25,
      hybridAerialExecBonus: 0.25,
      hybridShockDropDmg: 24,
      hybridShieldSlayerGain: 12,
    };
    const getBranchCount = (br) => {
      const base = br * 4;
      return (g.techs[base] ? 1 : 0) + (g.techs[base + 1] ? 1 : 0) + (g.techs[base + 2] ? 1 : 0) + (g.techs[base + 3] ? 1 : 0);
    };
    const getTotalTechs = () => g.techs.reduce((a, b) => a + (b ? 1 : 0), 0);
    const getBranchMasteryMult = (br) => {
      const cnt = getBranchCount(br);
      if (cnt >= 4) return TECH_TUNING.mastery4Mult;
      if (cnt >= 3) return TECH_TUNING.mastery3Mult;
      return 1.0;
    };
    const HYBRID_COMBOS = content.HYBRID_COMBOS || [];
    const hasHybridCombo = (idx) => {
      const hc = HYBRID_COMBOS[idx];
      if (!hc || !Array.isArray(hc.branches)) return false;
      return getBranchCount(hc.branches[0]) >= 2 && getBranchCount(hc.branches[1]) >= 2;
    };
    const getActiveHybridCombos = () => HYBRID_COMBOS.filter((_, idx) => hasHybridCombo(idx)).map((hc) => hc.name);
    const getMaxFlowStacks = () => ((g.techs[2] || hasFusion(0)) ? 8 : 5);
    const getCryoSourceCount = () =>
      (currentGunId() === 0 ? 1 : 0) + (hasRoomCard(1) ? 1 : 0) + (hasRoomCard(7) ? 1 : 0) + (hasRoomCard(13) ? 1 : 0) + (hasFusion(1) ? 1 : 0);
    const getSolarSourceCount = () =>
      (currentGunId() === 3 ? 1 : 0) + (hasRoomCard(5) ? 1 : 0) + (hasRoomCard(11) ? 1 : 0) + (hasRoomCard(17) ? 1 : 0) + (hasFusion(5) ? 1 : 0);
    const sumGearCrit = () => {
      const flowCritPerStack = (g.techs[2] || hasFusion(0)) ? 7 : 4;
      const bl = g.bladeLvl || 1;
      const bladeCrit = (bl >= 3 ? 5 : 0) + (bl >= 7 ? 5 : 0) + (bl >= 10 ? 10 : 0);
      return Math.min(85, 5 + bladeCrit + g.flowStacks * flowCritPerStack + (g.bonusCrit || 0) + g.equipped.reduce((acc, it) => acc + (it ? (it.critPct || 0) + (it.upgradeLvl || 0) : 0), 0));
    };
    const sumGearBlinkCdPct = () => Math.min(48, sumGear("blinkCdPct"));
    const sumGearLifesteal = () => sumGear("lifesteal");
    const currentGunId = () => (g.equipped[SLOT_SIDEARM] ? g.equipped[SLOT_SIDEARM].gunId % 4 : 0);
    const hasPhantomFlow = () => Boolean(g.techs[0] || g.techs[2] || hasFusion(0));
    const hasSafeBouncePerk = () => Boolean(g.techs[1] || hasFusion(0));
    const hasAegisThorns = () => Boolean(g.armor >= 6 || hasFusion(4) || g.techs[9]);
    const hasDominoSynergy = () => Boolean(g.techs[6] || currentGunId() === 1 || hasFusion(3));
    const getActiveSynergies = () => {
      const list = [];
      if (hasFusion(1) || getCryoSourceCount() >= 2) list.push("CRYO SHATTER");
      if (hasDominoSynergy()) list.push("DOMINO SLAM");
      if (hasFusion(2) || (currentGunId() === 2 && (hasRoomCard(2) || g.techs[10]))) list.push("TESLA CHAIN");
      if (g.techs[2] || g.techs[3] || hasFusion(0)) list.push("REAPER FLOW");
      if (hasAegisThorns()) list.push("AEGIS THORNS");
      if (hasFusion(5) || getSolarSourceCount() >= 2) list.push("SOLAR FLARE");
      for (let br = 0; br < 3; br += 1) {
        const cnt = getBranchCount(br);
        if (cnt >= 4) list.push(br === 0 ? "PHANTOM M4" : (br === 1 ? "SKY M4" : "TACTIC M4"));
      }
      return list;
    };

    function hasRoomCard(cardId) { return g.roomHand.includes(cardId); }
    function hasEnemyCard(cardId) { return g.enemyHand.includes(cardId); }
    function hasFusion(fid) { return g.roomFusion === fid; }

    function selectPreset(idx) {
      if (idx < 0 || idx >= g.savedPresets.length) return false;
      g.activePresetIdx = idx;
      const pr = g.savedPresets[idx];
      g.activeDeck = pr.cardIds.slice(0, 9);
      g.presetIdUsed = pr.id;
      const hIdx = HEROES.findIndex((h) => h.id === pr.heroId);
      if (hIdx >= 0) g.heroIdx = hIdx;
      return true;
    }

    function getEffectiveUnlockLevel() {
      if (g.forceFullComplexity || g.deckMode === "eternal" || g.demoMode) return 9;
      return clamp(g.runBossUnlockLevel || 0, 0, 9);
    }

    function hasMechanic(id) {
      if (typeof isMechanicUnlocked !== "function") return true;
      return isMechanicUnlocked(getEffectiveUnlockLevel(), id);
    }

    function hasHeroTrait() {
      if (g.forceFullComplexity || g.deckMode === "eternal" || g.demoMode) return true;
      if (g.progression && g.progression.weeklyResetUnlocks === false) return true;
      return getEffectiveUnlockLevel() >= 1;
    }

    function setWeeklyResetUnlocks(enabled) {
      g.progression.weeklyResetUnlocks = Boolean(enabled);
      syncComplexityTier();
      notifyProgression();
      return g.progression.weeklyResetUnlocks;
    }

    function resetSeasonLoopNow() {
      g.progression.seasonRuns = 0;
      g.progression.seasonGrit = 0;
      g.progression.seasonBossesSlain = 0;
      g.progression.seasonDeck = [];
      g.progression.seasonPool = [];
      g.progression.highestBossCleared = 0;
      g.progression.resetEpoch = Date.now();
      g.forceFullComplexity = false;
      g.runBossUnlockLevel = 0;
      if (g.deckMode === "season") g.activeDeck = [];
      syncComplexityTier();
      ctx.setBanner("WEEKLY LOOP RESET — FRESH START!", 2.2);
      notifyProgression();
      return clone(g.progression);
    }

    function syncComplexityTier() {
      const prevUl = g.unlockLevel || 0;
      g.unlockLevel = getEffectiveUnlockLevel();
      g.complexityTier = computeComplexityTier({
        mode: g.deckMode,
        seasonRuns: g.progression.seasonRuns,
        deckLen: g.activeDeck.length,
        floorNum: g.floorNum,
        danger: g.danger,
        unlockLevel: g.unlockLevel,
        forceFull: g.forceFullComplexity,
      });
      if (ctx.syncBlinkCaps) {
        ctx.syncBlinkCaps();
        if (prevUl < 1 && g.unlockLevel >= 1) {
          g.blinkCharges = g.blinkMaxCharges;
          g.blinkRechargeT = 0;
        }
      }
      return g.complexityTier;
    }

    function notifyProgression() {
      onProgressionChange(clone(g.progression));
    }

    function setProgression(rawProg, nowDate) {
      const rolled = rolloverSeasonIfNeeded(rawProg, nowDate);
      g.progression = rolled.progression;
      g.deckMode = g.progression.activeMode === "eternal" ? "eternal" : "season";
      if (g.deckMode === "season") {
        g.activeDeck = g.progression.seasonDeck.slice(0, 9);
      } else {
        const ed = g.progression.eternalDecks[g.progression.activeEternalIdx] || g.progression.eternalDecks[0];
        g.activeDeck = ed ? ed.cardIds.slice(0, 9) : [];
      }
      g.forceFullComplexity = false;
      syncComplexityTier();
      return { progression: clone(g.progression), rolledOver: rolled.rolledOver };
    }

    function getProgression() {
      return clone(g.progression);
    }

    function setDeckMode(mode) {
      const next = mode === "eternal" ? "eternal" : "season";
      g.deckMode = next;
      g.progression.activeMode = next;
      if (next === "season") {
        g.activeDeck = g.progression.seasonDeck.slice(0, 9);
        g.presetIdUsed = "season-" + g.progression.seasonId;
      } else {
        const ed = g.progression.eternalDecks[g.progression.activeEternalIdx] || g.progression.eternalDecks[0];
        g.activeDeck = ed ? ed.cardIds.slice(0, 9) : [];
        g.presetIdUsed = ed ? ed.id : "eternal-1";
      }
      g.forceFullComplexity = false;
      syncComplexityTier();
      notifyProgression();
      return next;
    }

    function selectEternalDeck(idx) {
      const clampedIdx = clamp(Math.floor(idx || 0), 0, 3);
      g.progression.activeEternalIdx = clampedIdx;
      const ed = g.progression.eternalDecks[clampedIdx] || g.progression.eternalDecks[0];
      if (g.deckMode === "eternal" && ed) {
        g.activeDeck = ed.cardIds.slice(0, 9);
        g.presetIdUsed = ed.id;
        const hIdx = HEROES.findIndex((h) => h.id === ed.heroId);
        if (hIdx >= 0) g.heroIdx = hIdx;
      }
      syncComplexityTier();
      notifyProgression();
      return ed ? clone(ed) : null;
    }

    function saveEternalDeck(slotIdx, name, cardIds) {
      const targetIdx = clamp(Math.floor(slotIdx || 0), 0, 3);
      const srcCards = Array.isArray(cardIds) ? cardIds : g.activeDeck;
      const clean = srcCards
        .map((v) => Math.round(Number(v)))
        .filter((v) => isFinite(v) && v >= 0 && v < CARDS.length)
        .slice(0, 9);
      const saved = {
        id: "eternal-" + String(targetIdx + 1),
        name: String(name || ("Eternal " + String(targetIdx + 1))).slice(0, 32),
        heroId: HEROES[g.heroIdx].id,
        cardIds: clean,
      };
      g.progression.eternalDecks[targetIdx] = saved;
      g.progression.eternalUnlocked = uniqueCardIds([].concat(g.progression.eternalUnlocked, clean));
      g.progression.activeEternalIdx = targetIdx;
      notifyProgression();
      return clone(saved);
    }

    function promoteSeasonToEternal(slotIdx, customName) {
      const targetIdx = clamp(Math.floor(slotIdx !== undefined ? slotIdx : g.progression.activeEternalIdx), 0, 3);
      const src = g.progression.seasonDeck.slice(0, 9);
      if (src.length === 0) return null;
      const nm = customName || (g.progression.seasonId + " " + HEROES[g.heroIdx].name.split(" ")[0]);
      const saved = saveEternalDeck(targetIdx, nm, src);
      ctx.setBanner("PROMOTED TO ETERNAL: " + saved.name.toUpperCase(), 2.2);
      return saved;
    }

    function generateDraftChoices(count) {
      const need = count || 3;
      const season = getSeasonInfo();
      const feat = season.featuredTags || [0, 1];
      const deckCounts = [0, 0, 0];
      for (let i = 0; i < g.progression.seasonDeck.length; i += 1) {
        const d = CARDS[g.progression.seasonDeck[i]];
        if (d) deckCounts[d.type] += 1;
      }
      // Prefer underrepresented card type (Monster/Spell/Trap) first for smooth synergy curve
      const pool = [];
      for (let cid = 0; cid < CARDS.length; cid += 1) {
        const c = CARDS[cid];
        const isFeatured = feat.indexOf(c.tag) >= 0;
        const alreadyInPool = g.progression.seasonPool.indexOf(cid) >= 0;
        const typeNeed = Math.max(0, 3 - deckCounts[c.type]);
        const weight = (isFeatured ? 3.2 : 1.0) + (alreadyInPool ? 0.2 : 1.8) + typeNeed * 0.9;
        pool.push({ cid, score: weight * (0.65 + rand() * 0.7) });
      }
      pool.sort((a, b) => b.score - a.score);
      const picked = [];
      const seenType = {};
      // Try to offer 3 distinct card types when possible
      for (let i = 0; i < pool.length && picked.length < need; i += 1) {
        const c = CARDS[pool[i].cid];
        if (!seenType[c.type]) {
          seenType[c.type] = true;
          picked.push(pool[i].cid);
        }
      }
      for (let i = 0; i < pool.length && picked.length < need; i += 1) {
        if (picked.indexOf(pool[i].cid) < 0) picked.push(pool[i].cid);
      }
      return picked;
    }

    function pickDraftCard(cardId) {
      const cid = Math.round(Number(cardId));
      if (!isFinite(cid) || cid < 0 || cid >= CARDS.length) return false;
      g.progression.seasonPool = uniqueCardIds([].concat(g.progression.seasonPool, [cid]));
      g.progression.eternalUnlocked = uniqueCardIds([].concat(g.progression.eternalUnlocked, [cid]));
      if (g.progression.seasonDeck.length < 9) {
        g.progression.seasonDeck.push(cid);
      } else {
        const slot = clamp(g.deckSel, 0, 8);
        g.progression.seasonDeck[slot] = cid;
      }
      if (g.deckMode === "season") {
        g.activeDeck = g.progression.seasonDeck.slice(0, 9);
      }
      g.draftsRemaining = Math.max(0, (g.draftsRemaining || 1) - 1);
      const prevTier = g.complexityTier;
      const newTier = syncComplexityTier();
      const cName = CARDS[cid] ? CARDS[cid].name : "Card";
      const stageMsg = newTier > prevTier ? (" · STAGE " + String(newTier) + " UNLOCKED!") : "";
      if (g.draftsRemaining > 0) {
        g.pendingDraft = generateDraftChoices(3);
        g.draftPicked = false;
        g.lastRunRewardText = "DRAFTED " + cName.toUpperCase() + "! PICK NEXT CARD (" + String(g.draftsRemaining) + " LEFT)" + stageMsg;
      } else {
        g.pendingDraft = [];
        g.draftPicked = true;
        g.lastRunRewardText = "DRAFTED " + cName.toUpperCase() + " (" + String(g.progression.seasonDeck.length) + "/9)" + stageMsg;
      }
      ctx.setBanner(g.lastRunRewardText, 2.4);
      onSfx("levelUp");
      notifyProgression();
      return true;
    }

    function pickBossDraftCard(cardId) {
      const ok = pickDraftCard(cardId);
      if (!ok) return false;
      g.pendingBossUnlockDraft = false;
      g.pendingDraft = [];
      g.draftsRemaining = 0;
      g.draftPicked = false;
      ctx.setPhase("playing");
      ctx.setBanner("DECK READY! CARD ADDED FOR FLOOR " + String(Math.min(MAX_FLOORS, g.floorNum + 1)) + "!", 2.8);
      return true;
    }

    function recordRoundEnded(won) {
      if (g.demoMode || g.roundRecorded) return false;
      g.roundRecorded = true;
      g.progression.totalRuns += 1;
      const ec = ctx.BAL.cardEconomy || {
        gritByDeckSize: [2, 3, 3, 4, 4, 4, 5, 5, 5],
        minRoomsForGrit: 1,
        minKillsForGrit: 3,
        bossDraftReward: 1,
        maxDraftsPerRun: 2,
      };
      if (g.deckMode === "season") {
        g.progression.seasonRuns += 1;
        const weekDeckUnlocked = hasMechanic("deck") || (g.progression.highestBossCleared || 0) >= 4;
        if (!weekDeckUnlocked) {
          g.draftsRemaining = 0;
          g.pendingDraft = [];
          g.draftPicked = false;
          const nextMs = typeof getNextMilestone === "function" ? getNextMilestone(getEffectiveUnlockLevel()) : null;
          if (nextMs) {
            g.lastRunRewardText = "NEXT UNLOCK — Floor " + String(nextMs.bossFloor) + ": " + nextMs.name + " (Beat Boss " + String(nextMs.bossFloor) + ")";
          } else {
            g.lastRunRewardText = won ? "ASCENT COMPLETE!" : "PUSH DEEPER TO UNLOCK NEW MECHANICS!";
          }
          syncComplexityTier();
          notifyProgression();
          return true;
        }
        const bossDrafts = Math.min(ec.maxDraftsPerRun, (g.bossesDefeatedRun || 0) * ec.bossDraftReward);
        const meaningfulRun = g.roomsCleared >= ec.minRoomsForGrit || g.kills >= ec.minKillsForGrit;
        const need = typeof gritNeededForDeck === "function"
          ? gritNeededForDeck(g.progression.seasonDeck.length)
          : ec.gritByDeckSize[clamp(g.progression.seasonDeck.length, 0, ec.gritByDeckSize.length - 1)];
        let gritDrafts = 0;
        if (bossDrafts === 0 && !won && meaningfulRun) {
          g.progression.seasonGrit = (g.progression.seasonGrit || 0) + 1;
          if (g.progression.seasonGrit >= need) {
            g.progression.seasonGrit -= need;
            gritDrafts = 1;
          }
        }
        const totalDrafts = Math.min(ec.maxDraftsPerRun, bossDrafts + gritDrafts);
        g.draftsRemaining = totalDrafts;
        if (totalDrafts > 0) {
          g.pendingDraft = generateDraftChoices(3);
          g.draftPicked = false;
          if (bossDrafts > 0) {
            g.lastRunRewardText = "BOSS SLAIN! DRAFT " + String(totalDrafts) + " SEASON CARD" + (totalDrafts > 1 ? "S" : "");
          } else {
            g.lastRunRewardText = "GRIT FULL! DRAFT 1 SEASON CARD";
          }
        } else {
          g.pendingDraft = [];
          g.draftPicked = false;
          if (!meaningfulRun) {
            g.lastRunRewardText = "NO GRIT EARNED — CLEAR 1 ROOM OR BEAT A BOSS TO EARN CARDS";
          } else {
            g.lastRunRewardText = "GRIT " + String(g.progression.seasonGrit || 0) + "/" + String(need) + " LOSSES TO NEXT CARD DRAFT (OR BEAT ANY BOSS!)";
          }
        }
      } else {
        g.draftsRemaining = 0;
        g.pendingDraft = [];
        g.draftPicked = false;
        g.lastRunRewardText = won ? "ETERNAL VICTORY!" : "ETERNAL RUN COMPLETE";
      }
      syncComplexityTier();
      notifyProgression();
      return true;
    }

    function setDeckCard(slotIdx, cardId) {
      if (slotIdx < 0 || slotIdx >= 9 || cardId < 0 || cardId >= CARDS.length) return false;
      if (g.deckMode === "season" && !g.forceFullComplexity) {
        if (slotIdx < g.progression.seasonDeck.length) {
          g.progression.seasonDeck[slotIdx] = cardId;
        } else {
          return false;
        }
        g.activeDeck = g.progression.seasonDeck.slice(0, 9);
        notifyProgression();
        return true;
      }
      g.activeDeck[slotIdx] = cardId;
      if (g.deckMode === "eternal") {
        const ed = g.progression.eternalDecks[g.progression.activeEternalIdx];
        if (ed) {
          ed.cardIds = g.activeDeck.slice(0, 9);
          notifyProgression();
        }
      }
      return true;
    }

    function saveCustomPreset(slotIdx, name) {
      const targetIdx = 4 + clamp(slotIdx, 0, 3);
      const id = `custom-${targetIdx - 3}`;
      g.savedPresets[targetIdx] = {
        id,
        name: String(name || `Custom ${targetIdx - 3}`).slice(0, 32),
        heroId: HEROES[g.heroIdx].id,
        cardIds: g.activeDeck.slice(0, 9),
        isCustom: true,
      };
      g.activePresetIdx = targetIdx;
      g.presetIdUsed = id;
      return g.savedPresets[targetIdx];
    }

    function drawRoomHand() {
      const deck = g.activeDeck.slice(0, 9);
      const handLimit = hasMechanic("deck") ? handSizeForDeck(deck) : 0;
      if (handLimit <= 0) {
        g.roomHand = [];
        g.roomFusion = -1;
        g.enemyHand = [];
        g.duelBannerT = 0;
        g.trapArmed = false;
        g.trapCooldown = 0;
        g.roomShieldHp = 0;
        ctx.recomputeStats(false);
        return;
      }
      const byType = [[], [], []];
      for (const cid of deck) {
        const def = CARDS[cid];
        if (def) byType[def.type].push(cid);
      }
      const hand = [];
      const usedIdx = new Set();
      for (let t = 0; t < 3 && hand.length < handLimit; t += 1) {
        if (byType[t].length > 0) {
          const pick = byType[t][randInt(byType[t].length)];
          hand.push(pick);
          const di = deck.indexOf(pick);
          if (di >= 0) usedIdx.add(di);
        }
      }
      const rest = deck.filter((_, i) => !usedIdx.has(i));
      while (hand.length < handLimit && rest.length > 0) {
        const ri = randInt(rest.length);
        hand.push(rest.splice(ri, 1)[0]);
      }
      g.roomHand = hand;

      // Detect Fusion: active when hand has >= 2 cards (2+ matching tags, or 3 distinct types -> Trinity)
      const tagCnt = [0, 0, 0, 0, 0, 0];
      const typesSeen = new Set();
      for (const cid of hand) {
        const def = CARDS[cid];
        if (!def) continue;
        tagCnt[def.tag] += 1;
        typesSeen.add(def.type);
      }
      g.roomFusion = -1;
      if (hand.length >= 2 && hasMechanic("qteFusion")) {
        for (let tg = 0; tg < 6; tg += 1) {
          if (tagCnt[tg] >= 2) { g.roomFusion = tg; break; }
        }
        if (g.roomFusion < 0 && typesSeen.size >= 3 && hasMechanic("shrineDuel")) g.roomFusion = 6;
      }

      // Opponent Duel Cards unlock at Full Duelist (Floor 6 Boss)!
      const ePool = [0, 1, 2, 3, 4, 5];
      const eNeed = !hasMechanic("shrineDuel") ? 0 : (g.floorNum >= 4 ? 2 : 1);
      const eHand = [];
      for (let k = 0; k < eNeed; k += 1) {
        const pi = randInt(ePool.length);
        eHand.push(ePool.splice(pi, 1)[0]);
      }
      g.enemyHand = eHand;

      // Immediate room-entry buffs from drawn Cards & Fusions
      g.trapArmed = true;
      g.trapCooldown = 0;
      g.trapMidTriggered = false;
      g.duelBannerT = 2.2;
      g.summonCd = 0.8;
      g.golemShieldCd = 0;
      g.phoenixNovaCd = 1.8;
      g.roomShieldHp = (hasRoomCard(10) ? 28 : 0) + (hasFusion(4) ? 20 : 0);
      if (hasRoomCard(11)) { g.flowStacks = Math.max(g.flowStacks, 2); g.flowT = 6.0; }
      ctx.syncBlinkCaps();
      if (hasRoomCard(6)) g.blinkCharges = g.blinkMaxCharges;
      ctx.recomputeStats(hasRoomCard(4));

      g.cardsDrawn += hand.length;
      g.enemyCardsFaced += eHand.length;
      if (g.roomFusion >= 0) g.fusionsTriggered += 1;
      getActiveEvolutions();
    }

    function getActiveEvolutions() {
      const chem = (typeof globalThis !== "undefined" && globalThis.B2eCombatChemistry) ? globalThis.B2eCombatChemistry : null;
      if (!chem || typeof chem.evaluateBuildEvolutions !== "function") return { active: [], newlyUnlocked: [], modifiers: {} };
      const snap = {
        hasShockSource: currentGunId() === 2 || hasRoomCard(2) || Boolean(g.techs && g.techs[10]),
        hasCryoSource: getCryoSourceCount() > 0,
        hasSolarSource: getSolarSourceCount() > 0,
        hasBlinkTech: Boolean(g.techs && (g.techs[0] || g.techs[2])),
        phantomTechCount: getBranchCount(0),
        skyTechCount: getBranchCount(1),
        hasExecuteSynergy: Boolean(g.bladeLvl >= 3 || (g.techs && g.techs[3])),
        bladeLvl: g.bladeLvl || 1,
        hasTrapCard: Array.isArray(g.roomHand) && g.roomHand.some((id) => CARDS[id] && CARDS[id].type === content.CARD_TRAP),
        maxFlowStacks: getMaxFlowStacks(),
        blinkCdPct: sumGearBlinkCdPct(),
        armor: g.armor || 0,
        hasAegis: hasAegisThorns(),
        shieldHp: g.roomShieldHp || 0,
        hasDomino: hasDominoSynergy(),
        bostonDiscoveries: g.bostonEventsDone ? Object.keys(g.bostonEventsDone).length : 0,
        runnerLevel: g.runnerLevel || 1,
      };
      const prev = Array.isArray(g.unlockedEvolutions) ? g.unlockedEvolutions : [];
      const res = chem.evaluateBuildEvolutions(snap, prev);
      if (res.newlyUnlocked && res.newlyUnlocked.length > 0) {
        g.unlockedEvolutions = res.active.map((ev) => ev.id);
        if (typeof ctx.onEvolutionUnlock === "function") {
          for (const ev of res.newlyUnlocked) ctx.onEvolutionUnlock(ev);
        }
      }
      return res;
    }

    ctx.upgMult = upgMult; ctx.sumGear = sumGear; ctx.sumGearArmor = sumGearArmor; ctx.TECH_TUNING = TECH_TUNING; ctx.getBranchCount = getBranchCount; ctx.getTotalTechs = getTotalTechs; ctx.getBranchMasteryMult = getBranchMasteryMult; ctx.HYBRID_COMBOS = HYBRID_COMBOS; ctx.hasHybridCombo = hasHybridCombo; ctx.getActiveHybridCombos = getActiveHybridCombos; ctx.getMaxFlowStacks = getMaxFlowStacks; ctx.getCryoSourceCount = getCryoSourceCount; ctx.getSolarSourceCount = getSolarSourceCount; ctx.sumGearCrit = sumGearCrit; ctx.sumGearBlinkCdPct = sumGearBlinkCdPct; ctx.sumGearLifesteal = sumGearLifesteal; ctx.currentGunId = currentGunId; ctx.hasPhantomFlow = hasPhantomFlow; ctx.hasSafeBouncePerk = hasSafeBouncePerk; ctx.hasAegisThorns = hasAegisThorns; ctx.hasDominoSynergy = hasDominoSynergy; ctx.getActiveSynergies = getActiveSynergies; ctx.getActiveEvolutions = getActiveEvolutions; ctx.hasRoomCard = hasRoomCard; ctx.hasEnemyCard = hasEnemyCard; ctx.hasFusion = hasFusion; ctx.selectPreset = selectPreset; ctx.getEffectiveUnlockLevel = getEffectiveUnlockLevel; ctx.hasMechanic = hasMechanic; ctx.hasHeroTrait = hasHeroTrait; ctx.setWeeklyResetUnlocks = setWeeklyResetUnlocks; ctx.resetSeasonLoopNow = resetSeasonLoopNow; ctx.syncComplexityTier = syncComplexityTier; ctx.notifyProgression = notifyProgression; ctx.setProgression = setProgression; ctx.getProgression = getProgression; ctx.setDeckMode = setDeckMode; ctx.selectEternalDeck = selectEternalDeck; ctx.saveEternalDeck = saveEternalDeck; ctx.promoteSeasonToEternal = promoteSeasonToEternal; ctx.generateDraftChoices = generateDraftChoices; ctx.pickDraftCard = pickDraftCard; ctx.pickBossDraftCard = pickBossDraftCard; ctx.recordRoundEnded = recordRoundEnded; ctx.setDeckCard = setDeckCard; ctx.saveCustomPreset = saveCustomPreset; ctx.drawRoomHand = drawRoomHand;
  };
});
