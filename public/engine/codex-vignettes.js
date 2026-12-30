(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.codexVignettes = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  return function attach_codexVignettes(ctx) {
    const { g, content, onSfx } = ctx;
    const { HEROES, ENEMY_CODEX, ENVIRONMENTAL_VIGNETTES, getCodexEntryTier, computeRoomVignettes } = content;

    // ── Story-Driven Hero Unlocks (Row 50) ─────────────────────────
    function ensureUnlockedList() {
      if (!g.progression) return ["rift-assassin"];
      if (!Array.isArray(g.progression.unlockedHeroes)) g.progression.unlockedHeroes = ["rift-assassin"];
      if (g.progression.unlockedHeroes.indexOf("rift-assassin") < 0) g.progression.unlockedHeroes.unshift("rift-assassin");
      return g.progression.unlockedHeroes;
    }

    function isHeroUnlocked(heroIdxOrId) {
      let id = "";
      if (typeof heroIdxOrId === "number") {
        const h = HEROES[heroIdxOrId];
        id = h ? h.id : "";
      } else {
        id = String(heroIdxOrId || "");
      }
      if (!id || id === "rift-assassin") return true;
      return ensureUnlockedList().indexOf(id) >= 0;
    }

    function getUnlockedHeroes() {
      return ensureUnlockedList().slice();
    }

    function unlockHero(heroId, reasonText) {
      if (!heroId || g.demoMode) return false;
      const hero = HEROES.find((h) => h.id === heroId);
      if (!hero) return false;
      const list = ensureUnlockedList();
      if (list.indexOf(heroId) >= 0) return false;
      list.push(heroId);
      if (ctx.pushRewardToast) {
        ctx.pushRewardToast({
          kind: "unlock",
          title: "RUNNER UNLOCKED: " + hero.name.toUpperCase(),
          subtitle: reasonText || "STORY MILESTONE",
          stats: [hero.traitName + ": " + hero.traitDesc],
          rarity: 3,
          isUpgrade: true,
          color: hero.color || "#facc15",
        });
      }
      ctx.setBanner("UNLOCKED " + hero.name.toUpperCase() + "! " + (reasonText || ""), 3.8);
      onSfx("victory");
      ctx.notifyProgression();
      return true;
    }

    function unlockAllHeroes(reasonText) {
      if (g.demoMode) return false;
      let anyNew = false;
      for (let i = 0; i < HEROES.length; i += 1) {
        const h = HEROES[i];
        const list = ensureUnlockedList();
        if (list.indexOf(h.id) < 0) {
          list.push(h.id);
          anyNew = true;
        }
      }
      if (anyNew) {
        if (ctx.pushRewardToast) {
          ctx.pushRewardToast({
            kind: "unlock",
            title: "ALL RUNNERS UNLOCKED!",
            subtitle: reasonText || "SUMMIT VICTORY",
            stats: ["Marcy, Lexi, Arthur & Dr. Miller ready on Title"],
            rarity: 3,
            isUpgrade: true,
            color: "#fde047",
          });
        }
        ctx.setBanner(reasonText || "ALL RUNNERS UNLOCKED!", 4.2);
        onSfx("victory");
        ctx.notifyProgression();
      }
      return anyNew;
    }

    function checkStoryHeroUnlocks(kind, value) {
      if (g.demoMode) return;
      if (kind === "boss" && value === 1) unlockHero("auto-striker", "Met Lexi in Chapter 2!");
      else if (kind === "boss" && value === 4) unlockHero("bonk-knight", "Met Arthur on the way to Floor 5!");
      else if (kind === "floor" && value >= 5) unlockHero("bonk-knight", "Met Arthur in Chapter 5!");
      else if (kind === "cutscene" && value === 5) unlockHero("auto-striker", "Met Lexi in Chapter 2!");
      else if (kind === "cutscene" && value === 7) unlockHero("bonk-knight", "Met Arthur in Chapter 5!");
      else if (kind === "cutscene" && value === 4) unlockAllHeroes("All Runners Unlocked!");
      else if (kind === "victory") unlockAllHeroes("Beat The Steward AI — All Runners Unlocked!");
    }

    // ── Salvage Thermos / Field Flask Sustain (Row 51) ──────────────
    function addFlaskCharge(amount) {
      const add = Number(amount) || 0;
      if (add <= 0 || g.phase !== "playing") return false;
      const maxCh = g.flaskMaxCharges || 2;
      if ((g.flaskCharges || 0) >= maxCh) {
        g.flaskCharge = Math.min(100, (g.flaskCharge || 0) + add);
        return false;
      }
      g.flaskCharge = (g.flaskCharge || 0) + add;
      if (g.flaskCharge >= 100) {
        g.flaskCharge -= 100;
        g.flaskCharges = Math.min(maxCh, (g.flaskCharges || 0) + 1);
        if (g.flaskCharges >= maxCh) g.flaskCharge = 0;
        ctx.spawnRing(g.px, g.py, 78, "#10b981", 0.34, g.pz);
        ctx.spawnText(g.px, g.py - g.pz - 58, "THERMOS READY! [R]", "#6ee7b7");
        onSfx("xp");
        return true;
      }
      return false;
    }

    function useFieldFlask(isEmergency) {
      if (g.phase !== "playing" || (g.flaskCharges || 0) <= 0) return false;
      const healAmt = Math.max(12, Math.round(g.maxHp * 0.30));
      if (!isEmergency && g.hp >= g.maxHp - 0.5) {
        ctx.setBanner("HP ALREADY FULL", 1.2);
        return false;
      }
      g.flaskCharges = Math.max(0, (g.flaskCharges || 0) - 1);
      g.hp = Math.min(g.maxHp, Math.max(1, g.hp) + healAmt);
      g.flaskAdrenalineT = 1.0;
      ctx.spawnRing(g.px, g.py, 118, "#34d399", 0.38, g.pz);
      ctx.spawnParts(g.px, g.py, "#6ee7b7", 14, 150, g.pz + 16);
      ctx.spawnText(g.px, g.py - g.pz - 60, (isEmergency ? "EMERGENCY FLASK! +" : "FIELD FLASK! +") + healAmt + " HP", "#6ee7b7");
      onSfx("levelUp");
      return true;
    }

    // ── Enemy Codex Tracking (Row 55) ───────────────────────────────
    function ensureCodexMap() {
      if (!g.progression) return {};
      if (!g.progression.enemyCodex || typeof g.progression.enemyCodex !== "object") {
        g.progression.enemyCodex = {};
      }
      return g.progression.enemyCodex;
    }

    function findCodexEntry(kind) {
      if (!Array.isArray(ENEMY_CODEX)) return null;
      return ENEMY_CODEX.find((c) => c.kind === kind) || null;
    }

    function recordEnemySeen(kind) {
      if (g.demoMode) return 0;
      const entry = findCodexEntry(kind);
      if (!entry) return 0;
      const map = ensureCodexMap();
      const k = String(kind);
      const cur = map[k] || { seen: 0, kills: 0 };
      const prevTier = typeof getCodexEntryTier === "function" ? getCodexEntryTier(entry, cur) : 0;
      cur.seen = (cur.seen || 0) + 1;
      map[k] = cur;
      const nextTier = typeof getCodexEntryTier === "function" ? getCodexEntryTier(entry, cur) : 0;
      if (nextTier > prevTier) {
        g.codexNoticeUid = (g.codexNoticeUid || 0) + 1;
        g.codexNotice = {
          id: g.codexNoticeUid,
          enemyKind: kind,
          name: entry.name,
          tier: 1,
          life: 3.4,
          maxLife: 3.4,
        };
        ctx.notifyProgression();
      }
      return nextTier;
    }

    function recordEnemyKill(kind) {
      if (g.demoMode) return 0;
      const entry = findCodexEntry(kind);
      if (!entry) return 0;
      const map = ensureCodexMap();
      const k = String(kind);
      const cur = map[k] || { seen: 1, kills: 0 };
      const prevTier = typeof getCodexEntryTier === "function" ? getCodexEntryTier(entry, cur) : 0;
      cur.seen = Math.max(1, cur.seen || 0);
      cur.kills = (cur.kills || 0) + 1;
      map[k] = cur;
      const nextTier = typeof getCodexEntryTier === "function" ? getCodexEntryTier(entry, cur) : 0;
      if (nextTier > prevTier) {
        g.codexNoticeUid = (g.codexNoticeUid || 0) + 1;
        g.codexNotice = {
          id: g.codexNoticeUid,
          enemyKind: kind,
          name: entry.name,
          tier: nextTier,
          life: 3.8,
          maxLife: 3.8,
        };
        ctx.notifyProgression();
      }
      return nextTier;
    }

    function getCodexProgress() {
      const map = ensureCodexMap();
      const list = (ENEMY_CODEX || []).map((entry) => {
        const st = map[String(entry.kind)] || { seen: 0, kills: 0 };
        const tier = typeof getCodexEntryTier === "function" ? getCodexEntryTier(entry, st) : 0;
        return {
          entry,
          seen: st.seen || 0,
          kills: st.kills || 0,
          tier,
        };
      });
      return {
        entries: list,
        discovered: list.filter((x) => x.tier >= 1).length,
        mastered: list.filter((x) => x.tier >= 3).length,
        total: list.length,
      };
    }

    function getCodexDamageMult(enemyKind) {
      const entry = findCodexEntry(enemyKind);
      if (!entry) return 1.0;
      const map = ensureCodexMap();
      const st = map[String(enemyKind)];
      if (!st) return 1.0;
      const tier = typeof getCodexEntryTier === "function" ? getCodexEntryTier(entry, st) : 0;
      if (tier >= 3) return 1.08;
      if (tier >= 2) return 1.04;
      return 1.0;
    }

    // ── Environmental Vignette Dwell Barks & Inspection (Rows 54 & 58) ──
    function getRoomVignettesCached(rm) {
      if (!rm || typeof computeRoomVignettes !== "function") return [];
      if (Array.isArray(rm._vignettes)) return rm._vignettes;
      const snap = Array.isArray(g.floorInspectedSnapshot)
        ? g.floorInspectedSnapshot
        : (g.progression && Array.isArray(g.progression.vignettesInspected) ? g.progression.vignettesInspected : []);
      const exclude = Array.isArray(g.runSeenVignettes) ? g.runSeenVignettes : [];
      const list = computeRoomVignettes(g.runSeed, g.floorNum, g.roomX, g.roomY, rm.type, { inspectedKeys: snap, excludeKeys: exclude });
      const safeSpots = [
        [Math.round(content.ROOM_W * 0.30), Math.round(content.ROOM_H * 0.36)],
        [Math.round(content.ROOM_W * 0.70), Math.round(content.ROOM_H * 0.36)],
        [Math.round(content.ROOM_W * 0.28), Math.round(content.ROOM_H * 0.56)],
        [Math.round(content.ROOM_W * 0.72), Math.round(content.ROOM_H * 0.56)],
        [Math.round(content.ROOM_W * 0.42), Math.round(content.ROOM_H * 0.34)],
        [Math.round(content.ROOM_W * 0.58), Math.round(content.ROOM_H * 0.62)],
      ];
      const blocked = (px, py) => {
        if (rm.pillars && rm.pillars.some((pl) => px > pl.x - 44 && px < pl.x + pl.w + 44 && py > pl.y - 44 && py < pl.y + pl.h + 44)) return true;
        if (rm.gaps && rm.gaps.some((gp) => px > gp.x - 36 && px < gp.x + gp.w + 36 && py > gp.y - 36 && py < gp.y + gp.h + 36)) return true;
        return false;
      };
      rm._vignettes = (list || []).map((v) => {
        if (v && blocked(v.x, v.y)) {
          for (let si = 0; si < safeSpots.length; si += 1) {
            if (!blocked(safeSpots[si][0], safeSpots[si][1])) {
              return Object.assign({}, v, { x: safeSpots[si][0], y: safeSpots[si][1] });
            }
          }
        }
        return v;
      });
      if (!Array.isArray(g.runSeenVignettes)) g.runSeenVignettes = [];
      for (let i = 0; i < rm._vignettes.length; i += 1) {
        const vk = rm._vignettes[i] && rm._vignettes[i].key;
        if (vk && g.runSeenVignettes.indexOf(vk) < 0) g.runSeenVignettes.push(vk);
      }
      return rm._vignettes;
    }

    function getNearestRoomVignette(rm, maxDist, optsVig) {
      const list = getRoomVignettesCached(rm);
      if (!list || !list.length) return null;
      const includeInspected = Boolean(optsVig && optsVig.includeInspected);
      let best = null;
      let bestD = maxDist || 135;
      for (let i = 0; i < list.length; i += 1) {
        const v = list[i];
        if (!includeInspected && (v.inspected || (rm._inspectedVignettes && rm._inspectedVignettes[v.key]))) continue;
        const d = Math.hypot(g.px - v.x, g.py - v.y);
        if (d < bestD) {
          bestD = d;
          best = v;
        }
      }
      return best;
    }

    function stepVignetteDwell(rawDt, rm) {
      if (g.activeVignetteBark && g.activeVignetteBark.timer > 0) {
        g.activeVignetteBark.timer -= rawDt;
        if (g.activeVignetteBark.timer <= 0) g.activeVignetteBark = null;
      }
      if (!rm || g.phase !== "playing" || g.demoMode) return;
      const calm = rm.cleared || !g.enemies.some((e) => e && e.hp > 0 && Math.hypot(e.x - g.px, e.y - g.py) < 260);
      if (!calm) {
        g.vignetteDwellT = 0;
        g.vignetteDwellKey = "";
        return;
      }
      const near = getNearestRoomVignette(rm, 135);
      if (!near) {
        g.vignetteDwellT = 0;
        g.vignetteDwellKey = "";
        return;
      }
      if (!rm._barkedVignettes) rm._barkedVignettes = {};
      if (rm._barkedVignettes[near.key]) return;
      if (g.vignetteDwellKey !== near.key) {
        g.vignetteDwellKey = near.key;
        g.vignetteDwellT = 0;
      }
      g.vignetteDwellT = (g.vignetteDwellT || 0) + rawDt;
      if (g.vignetteDwellT >= 1.0) {
        rm._barkedVignettes[near.key] = true;
        const meta = ENVIRONMENTAL_VIGNETTES && ENVIRONMENTAL_VIGNETTES[near.key];
        const hero = HEROES[g.heroIdx] || HEROES[0];
        if (meta) {
          const barkText = (meta.barks && meta.barks[hero.id]) || (meta.barks && meta.barks["rift-assassin"]) || meta.story;
          g.activeVignetteBark = {
            key: near.key,
            heroId: hero.id,
            title: meta.title,
            speaker: hero.name.split(" (")[1] ? hero.name.split(" (")[1].replace(")", "") : hero.name,
            color: hero.color || "#fde047",
            text: barkText,
            x: near.x,
            y: near.y,
            timer: 5.5,
            maxTimer: 5.5,
            voiceTriggered: false,
          };
          if (typeof ctx.onBarkVoice === "function") {
            const clipDur = ctx.onBarkVoice(hero.id, near.key);
            if (clipDur > 0) {
              g.activeVignetteBark.timer = Math.max(4.5, clipDur + 0.75);
              g.activeVignetteBark.maxTimer = g.activeVignetteBark.timer;
            }
            g.activeVignetteBark.voiceTriggered = true;
          }
          onSfx("scrap");
        }
      }
    }

    function inspectVignette(v, meta) {
      if (!v || !meta) return false;
      if (!g.progression) return false;
      const rm = ctx.curRoom ? ctx.curRoom() : null;
      if (v.inspected || (rm && rm._inspectedVignettes && rm._inspectedVignettes[v.key])) return false;
      v.inspected = true;
      if (rm) {
        if (!rm._inspectedVignettes) rm._inspectedVignettes = {};
        rm._inspectedVignettes[v.key] = true;
      }
      if (!Array.isArray(g.progression.vignettesInspected)) g.progression.vignettesInspected = [];
      const isNew = g.progression.vignettesInspected.indexOf(meta.key) < 0;
      if (isNew) {
        g.progression.vignettesInspected.push(meta.key);
        g.gold += 4;
        g.totalGoldEarned += 4;
        if (ctx.addFlaskCharge) ctx.addFlaskCharge(35);
        if (ctx.gainBladeXp) ctx.gainBladeXp(4);
        if (ctx.gainBlinkXp) ctx.gainBlinkXp(4);
        ctx.notifyProgression();
      }
      const hero = HEROES[g.heroIdx] || HEROES[0];
      g.activeVignetteBark = null;
      g.activeJournalNote = {
        kind: "vignette",
        isNew,
        floorNum: g.floorNum,
        relic: {
          title: meta.title,
          difficultyMin: g.danger,
          author: hero.name,
          location: meta.chapterRef,
          dateTag: "Environmental Memory",
          bookChapterIdx: typeof meta.bookChapterIdx === "number" ? meta.bookChapterIdx : -1,
          story: meta.story,
        },
        powerup: isNew ? { name: "Field Insight", desc: "+35% Thermos · +4G · +4 Mastery XP" } : null,
      };
      ctx.spawnRing(v.x, v.y, 110, "#d99b52", 0.38, 0);
      // Row 76: Never block active gameplay with a modal! Emit a crisp non-blocking crystal pill toast.
      if (ctx.pushRewardToast) {
        ctx.pushRewardToast({
          kind: "lore",
          title: meta.title,
          subtitle: isNew ? "MEMORY LOGGED" : "FIELD MEMORY",
          stats: isNew ? ["+35% Thermos", "+4G", "+4 XP"] : [],
          rarity: 2,
          color: "#d99b52",
          life: 2.8,
          deferDuringCombat: false,
        });
      }
      ctx.setBanner(meta.title.toUpperCase() + (isNew ? " (+35% THERMOS · +4G)" : ""), 2.6);
      onSfx("shrine");
      return true;
    }

    ctx.isHeroUnlocked = isHeroUnlocked;
    ctx.getUnlockedHeroes = getUnlockedHeroes;
    ctx.unlockHero = unlockHero;
    ctx.unlockAllHeroes = unlockAllHeroes;
    ctx.checkStoryHeroUnlocks = checkStoryHeroUnlocks;
    ctx.addFlaskCharge = addFlaskCharge;
    ctx.useFieldFlask = useFieldFlask;
    ctx.recordEnemySeen = recordEnemySeen;
    ctx.recordEnemyKill = recordEnemyKill;
    ctx.getCodexProgress = getCodexProgress;
    ctx.getCodexDamageMult = getCodexDamageMult;
    ctx.getRoomVignettesCached = getRoomVignettesCached;
    ctx.getNearestRoomVignette = getNearestRoomVignette;
    ctx.stepVignetteDwell = stepVignetteDwell;
    ctx.inspectVignette = inspectVignette;
  };
});
