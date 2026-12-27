"use strict";

const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const content = require("../public/game-content");

const PACK_ID_RE = /^[a-z0-9-]{2,48}$/;
const MAX_PACKS = 100;
const MAX_SCORES = 100;
const MAX_DECKS = 32;
const DEFAULT_UNLOCKED_HEROES = ["bonk-knight", "auto-striker", "tater-engineer"];

const META_UPGRADE_DEFS = {
  chassis: { id: "chassis", name: "Forge Chassis", maxRank: 5, baseCost: 20, stepCost: 15, perRank: "+12 Max HP" },
  servos: { id: "servos", name: "Overclock Servos", maxRank: 5, baseCost: 25, stepCost: 20, perRank: "+5% Atk Speed" },
  harvester: { id: "harvester", name: "Harvesting Matrix", maxRank: 5, baseCost: 20, stepCost: 18, perRank: "+6 Harvesting" },
  optics: { id: "optics", name: "Crit Optics", maxRank: 5, baseCost: 25, stepCost: 22, perRank: "+3% Crit Chance" },
  fortune: { id: "fortune", name: "Fortune Module", maxRank: 5, baseCost: 20, stepCost: 18, perRank: "+10% Luck" },
  thrusters: { id: "thrusters", name: "Bonk Thrusters", maxRank: 5, baseCost: 22, stepCost: 18, perRank: "+18% Knockback" },
  bossBreaker: { id: "bossBreaker", name: "Data Breaker Core", maxRank: 5, baseCost: 30, stepCost: 25, perRank: "+8% Boss Dmg" },
  phoenix: { id: "phoenix", name: "Phoenix Capacitor", maxRank: 1, baseCost: 120, stepCost: 0, perRank: "Revive Once at 50% HP" },
};

const CONTRACT_POOL = [
  { id: "reach-wave-5", title: "Reach Wave 5", metric: "maxWave", target: 5, reward: 30 },
  { id: "slay-100", title: "Defeat 100 Bots", metric: "kills", target: 100, reward: 35 },
  { id: "wall-slam-12", title: "Score 12 Wall Slams", metric: "wallSlams", target: 12, reward: 40 },
  { id: "domino-bonk-10", title: "Land 10 Domino Bonks", metric: "dominoBonks", target: 10, reward: 45 },
  { id: "perfect-dodge-6", title: "Nail 6 Perfect Dodges", metric: "perfectDodges", target: 6, reward: 50 },
  { id: "evolve-1", title: "Evolve a Tier-IV Weapon", metric: "evolutions", target: 1, reward: 65 },
  { id: "kill-goblin-2", title: "Catch 2 Scrap Runners", metric: "goblinKills", target: 2, reward: 45 },
  { id: "beat-mr-data", title: "Defeat Mr. Data", metric: "mrDataDefeats", target: 1, reward: 80 },
];

function safeStr(val, maxLen, fallback = "") {
  if (typeof val !== "string") return fallback;
  const trimmed = val.trim();
  return trimmed.slice(0, maxLen) || fallback;
}

function safeNum(val, fallback = 0, min = 0, max = 1e9) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function safeStrList(list, maxItems = 12, maxLen = 48) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const item of list) {
    if (out.length >= maxItems) break;
    const s = safeStr(item, maxLen, "");
    if (s) out.push(s);
  }
  return out;
}

function makeError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function createEmptyUpgrades() {
  const out = {};
  for (const k of Object.keys(META_UPGRADE_DEFS)) out[k] = 0;
  return out;
}

function pickContracts(existing = [], needed = 3) {
  const activeIds = new Set(existing.map((c) => c.id));
  const out = existing.slice();
  const candidates = CONTRACT_POOL.filter((c) => !activeIds.has(c.id));
  let idx = 0;
  while (out.length < needed && idx < candidates.length) {
    const def = candidates[idx++];
    out.push({
      id: def.id,
      title: def.title,
      metric: def.metric,
      target: def.target,
      progress: 0,
      reward: def.reward,
      completed: false,
    });
  }
  return out;
}

function createDefaultProfile() {
  return {
    forgeCores: 0,
    upgrades: createEmptyUpgrades(),
    unlockedHeroes: [...DEFAULT_UNLOCKED_HEROES],
    maxDangerUnlocked: 0,
    sandboxUnlockAll: false,
    loreUnlocked: [],
    cutscenesSeen: [],
    heroCrowns: {},
    contracts: pickContracts([], 3),
    totals: {
      runs: 0,
      kills: 0,
      wallSlams: 0,
      dominoBonks: 0,
      perfectDodges: 0,
      evolutions: 0,
      goblinKills: 0,
      mrDataDefeats: 0,
    },
  };
}

function upgradeCost(def, currentRank) {
  return def.baseCost + currentRank * def.stepCost;
}

function createStore(opts = {}) {
  const dataDir = opts.dataDir || process.env.DATA_DIR || path.join(os.homedir(), ".cluster", "arena-forge");
  const filePath = path.join(dataDir, "store.json");

  let state = {
    packs: [],
    scores: [],
    decks: [],
    profile: createDefaultProfile(),
    progression: content.createDefaultProgression(),
  };

  function normalizeProfile(raw) {
    const base = createDefaultProfile();
    if (!raw || typeof raw !== "object") return base;
    const upgrades = createEmptyUpgrades();
    if (raw.upgrades && typeof raw.upgrades === "object") {
      for (const k of Object.keys(META_UPGRADE_DEFS)) {
        upgrades[k] = Math.round(safeNum(raw.upgrades[k], 0, 0, META_UPGRADE_DEFS[k].maxRank));
      }
    }
    const unlockedSet = new Set(DEFAULT_UNLOCKED_HEROES);
    if (Array.isArray(raw.unlockedHeroes)) {
      for (const h of raw.unlockedHeroes) {
        if (typeof h === "string" && h.trim()) unlockedSet.add(h.trim());
      }
    }
    const contracts = Array.isArray(raw.contracts) && raw.contracts.length
      ? raw.contracts.slice(0, 3)
      : pickContracts([], 3);

    return {
      forgeCores: Math.round(safeNum(raw.forgeCores, 0, 0, 1e8)),
      upgrades,
      unlockedHeroes: Array.from(unlockedSet),
      maxDangerUnlocked: Math.round(safeNum(raw.maxDangerUnlocked, 0, 0, 5)),
      sandboxUnlockAll: Boolean(raw.sandboxUnlockAll),
      loreUnlocked: Array.isArray(raw.loreUnlocked)
        ? Array.from(new Set(raw.loreUnlocked.map((v) => Math.round(Number(v))).filter((v) => Number.isFinite(v) && v >= 0 && v < 24))).sort((a, b) => a - b)
        : [],
      cutscenesSeen: Array.isArray(raw.cutscenesSeen)
        ? Array.from(new Set(raw.cutscenesSeen.map((v) => Math.round(Number(v))).filter((v) => Number.isFinite(v) && v >= 0 && v < 11))).sort((a, b) => a - b)
        : [],
      heroCrowns: raw.heroCrowns && typeof raw.heroCrowns === "object" ? { ...raw.heroCrowns } : {},
      contracts: pickContracts(contracts.filter((c) => c && !c.completed), 3),
      totals: {
        ...base.totals,
        ...(raw.totals && typeof raw.totals === "object" ? raw.totals : {}),
      },
    };
  }

  function load() {
    try {
      if (!fs.existsSync(filePath)) return;
      const raw = fs.readFileSync(filePath, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        state = {
          packs: Array.isArray(parsed.packs) ? parsed.packs.slice(0, MAX_PACKS) : [],
          scores: Array.isArray(parsed.scores) ? parsed.scores.slice(0, MAX_SCORES) : [],
          decks: Array.isArray(parsed.decks) ? parsed.decks.slice(0, MAX_DECKS) : [],
          profile: normalizeProfile(parsed.profile),
          progression: content.rolloverSeasonIfNeeded(parsed.progression).progression,
        };
      }
    } catch {
      state = {
        packs: [],
        scores: [],
        decks: [],
        profile: createDefaultProfile(),
        progression: content.createDefaultProgression(),
      };
    }
  }

  function persist() {
    fs.mkdirSync(dataDir, { recursive: true });
    const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2) + "\n", "utf8");
    fs.renameSync(tmpPath, filePath);
  }

  load();

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function listPacks() {
    return clone(state.packs);
  }

  function savePack(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw makeError("Pack body must be a JSON object", 400);
    }
    const id = safeStr(input.id, 48, "").toLowerCase();
    if (!PACK_ID_RE.test(id)) {
      throw makeError("Pack id must match /^[a-z0-9-]{2,48}$/", 400);
    }
    const name = safeStr(input.name, 80, "");
    if (!name) {
      throw makeError("Pack name is required", 400);
    }
    if (!input.config || typeof input.config !== "object" || Array.isArray(input.config)) {
      throw makeError("Pack config must be an object", 400);
    }

    const now = new Date().toISOString();
    const existingIdx = state.packs.findIndex((p) => p.id === id);
    if (existingIdx < 0 && state.packs.length >= MAX_PACKS) {
      throw makeError(`Pack limit reached (${MAX_PACKS})`, 400);
    }

    const saved = {
      id,
      name,
      description: safeStr(input.description, 240, "Custom Arena Forge cartridge"),
      author: safeStr(input.author, 48, "Local Creator"),
      accent: safeStr(input.accent, 24, "#f97316"),
      config: clone(input.config),
      createdAt: existingIdx >= 0 ? state.packs[existingIdx].createdAt : now,
      updatedAt: now,
    };

    if (existingIdx >= 0) state.packs[existingIdx] = saved;
    else state.packs.unshift(saved);
    persist();
    return clone(saved);
  }

  function deletePack(id) {
    const cleanId = safeStr(id, 48, "").toLowerCase();
    const idx = state.packs.findIndex((p) => p.id === cleanId);
    if (idx < 0) return false;
    state.packs.splice(idx, 1);
    persist();
    return true;
  }

  function listScores(limit = 50) {
    const n = Math.max(1, Math.min(MAX_SCORES, parseInt(limit, 10) || 50));
    return clone(state.scores.slice(0, n));
  }

  function countMrDataDefeats() {
    let total = 0;
    for (const s of state.scores) {
      if (s && s.mrDataDefeated) total += 1;
    }
    return total;
  }

  function addScore(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw makeError("Score body must be a JSON object", 400);
    }
    const entry = {
      id: crypto.randomBytes(6).toString("hex"),
      player: safeStr(input.player, 32, "Pilot"),
      hero: safeStr(input.hero, 48, "bonk-knight"),
      packId: safeStr(input.packId, 48, "arena-forge-core"),
      mode: input.mode === "twin" ? "twin" : "single",
      danger: Math.round(safeNum(input.danger, 0, 0, 5)),
      wave: Math.round(safeNum(input.wave, 1, 1, 999)),
      score: Math.round(safeNum(input.score, 0, 0, 1e9)),
      kills: Math.round(safeNum(input.kills, 0, 0, 1e7)),
      bonks: Math.round(safeNum(input.bonks, 0, 0, 1e7)),
      mrDataDefeated: Boolean(input.mrDataDefeated),
      durationSec: Math.round(safeNum(input.durationSec, 0, 0, 86400)),
      weapons: safeStrList(input.weapons, 6, 48),
      perks: safeStrList(input.perks, 24, 48),
      createdAt: new Date().toISOString(),
    };

    state.scores.push(entry);
    state.scores.sort((a, b) => {
      if (Boolean(b.mrDataDefeated) !== Boolean(a.mrDataDefeated)) return b.mrDataDefeated ? 1 : -1;
      if ((b.danger || 0) !== (a.danger || 0)) return (b.danger || 0) - (a.danger || 0);
      if (b.score !== a.score) return b.score - a.score;
      return b.wave - a.wave;
    });
    if (state.scores.length > MAX_SCORES) state.scores = state.scores.slice(0, MAX_SCORES);
    persist();
    return clone(entry);
  }

  function getProfile() {
    return clone(state.profile);
  }

  function buyUpgrade(upgradeId) {
    const def = META_UPGRADE_DEFS[upgradeId];
    if (!def) throw makeError(`Unknown upgrade '${upgradeId}'`, 400);
    const rank = state.profile.upgrades[upgradeId] || 0;
    if (rank >= def.maxRank) throw makeError(`${def.name} is already maxed`, 400);
    const cost = upgradeCost(def, rank);
    if (state.profile.forgeCores < cost) throw makeError(`Need ${cost} Forge Cores`, 400);
    state.profile.forgeCores -= cost;
    state.profile.upgrades[upgradeId] = rank + 1;
    persist();
    return { profile: getProfile(), cost, rank: rank + 1 };
  }

  function respecUpgrades() {
    let refunded = 0;
    for (const [id, def] of Object.entries(META_UPGRADE_DEFS)) {
      const rank = state.profile.upgrades[id] || 0;
      for (let r = 0; r < rank; r += 1) {
        refunded += upgradeCost(def, r);
      }
      state.profile.upgrades[id] = 0;
    }
    state.profile.forgeCores += refunded;
    persist();
    return { profile: getProfile(), refunded };
  }

  function setSandboxUnlockAll(val) {
    state.profile.sandboxUnlockAll = Boolean(val);
    persist();
    return getProfile();
  }

  function recordRunComplete(input = {}) {
    const p = state.profile;
    const wave = Math.round(safeNum(input.wave, 1, 1, 999));
    const danger = Math.round(safeNum(input.danger, 0, 0, 5));
    const kills = Math.round(safeNum(input.kills, 0, 0, 1e6));
    const wallSlams = Math.round(safeNum(input.wallSlams, 0, 0, 1e5));
    const dominoBonks = Math.round(safeNum(input.dominoBonks, 0, 0, 1e5));
    const perfectDodges = Math.round(safeNum(input.perfectDodges, 0, 0, 1e5));
    const evolutions = Math.round(safeNum(input.evolutions, 0, 0, 100));
    const goblinKills = Math.round(safeNum(input.goblinKills, 0, 0, 1e4));
    const hero = safeStr(input.hero, 48, "bonk-knight");
    const won = Boolean(input.mrDataDefeated || input.won);

    // Update totals
    p.totals.runs += 1;
    p.totals.kills += kills;
    p.totals.wallSlams += wallSlams;
    p.totals.dominoBonks += dominoBonks;
    p.totals.perfectDodges += perfectDodges;
    p.totals.evolutions += evolutions;
    p.totals.goblinKills += goblinKills;
    if (won) p.totals.mrDataDefeats += 1;

    // Payout formula (reward progress even on tough defeats!)
    const dangerMult = 1 + danger * 0.28;
    const baseCores = Math.round((wave * 4 + Math.floor(kills / 12) + wallSlams + dominoBonks + perfectDodges * 2 + evolutions * 12) * dangerMult);
    const bossBonus = won ? Math.round(45 * dangerMult) : 0;

    // Advance & auto-rotate contracts
    let contractBonus = 0;
    const completedContracts = [];
    const remaining = [];
    for (const c of p.contracts) {
      let delta = 0;
      if (c.metric === "maxWave") {
        c.progress = Math.max(c.progress, wave);
      } else if (c.metric === "mrDataDefeats") {
        delta = won ? 1 : 0;
        c.progress += delta;
      } else {
        delta = Math.round(safeNum(input[c.metric], 0, 0, 1e6));
        c.progress += delta;
      }
      if (c.progress >= c.target) {
        c.completed = true;
        contractBonus += c.reward;
        completedContracts.push(clone(c));
      } else {
        remaining.push(c);
      }
    }
    p.contracts = pickContracts(remaining, 3);

    const payout = {
      baseCores,
      bossBonus,
      contractBonus,
      total: baseCores + bossBonus + contractBonus,
    };
    p.forgeCores += payout.total;

    // Check unlocks & hero crowns
    const newUnlocks = [];
    const unlockHero = (hid, label) => {
      if (!p.unlockedHeroes.includes(hid)) {
        p.unlockedHeroes.push(hid);
        newUnlocks.push(`Hero Unlocked: ${label}`);
      }
    };
    if (wave >= 5 || p.totals.wallSlams >= 15) unlockHero("chaos-demo", "Chaos Demo");
    if (p.totals.perfectDodges >= 3 || wave >= 8 || won) unlockHero("glass-phantom", "Glass Phantom");
    if (won || p.totals.mrDataDefeats >= 1) unlockHero("data-breaker", "Data Breaker");

    if (won) {
      const prevCrown = p.heroCrowns[hero] !== undefined ? p.heroCrowns[hero] : -1;
      if (danger > prevCrown) p.heroCrowns[hero] = danger;
      if (danger >= p.maxDangerUnlocked && p.maxDangerUnlocked < 5) {
        p.maxDangerUnlocked += 1;
        newUnlocks.push(`Danger ${p.maxDangerUnlocked} Unlocked!`);
      }
    }

    persist();
    return {
      profile: getProfile(),
      payout,
      newUnlocks,
      completedContracts,
    };
  }

  function listDecks() {
    return clone(state.decks || []);
  }

  function saveDeck(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw makeError("Deck body must be a JSON object", 400);
    }
    const id = safeStr(input.id, 48, "").toLowerCase();
    if (!PACK_ID_RE.test(id)) {
      throw makeError("Deck id must match /^[a-z0-9-]{2,48}$/", 400);
    }
    const name = safeStr(input.name, 48, "");
    if (!name) throw makeError("Deck name is required", 400);
    if (!Array.isArray(input.cardIds) || input.cardIds.length !== 9) {
      throw makeError("Deck cardIds must be an array of 9 integers (0..17)", 400);
    }
    const cardIds = input.cardIds.map((v) => {
      const n = Math.round(Number(v));
      if (!Number.isFinite(n) || n < 0 || n > 17) {
        throw makeError("Each cardId must be an integer between 0 and 17", 400);
      }
      return n;
    });
    const now = new Date().toISOString();
    if (!Array.isArray(state.decks)) state.decks = [];
    const existingIdx = state.decks.findIndex((d) => d.id === id);
    if (existingIdx < 0 && state.decks.length >= MAX_DECKS) {
      throw makeError(`Deck limit reached (${MAX_DECKS})`, 400);
    }
    const saved = {
      id,
      name,
      heroId: safeStr(input.heroId, 48, "rift-assassin"),
      cardIds,
      createdAt: existingIdx >= 0 ? state.decks[existingIdx].createdAt : now,
      updatedAt: now,
    };
    if (existingIdx >= 0) state.decks[existingIdx] = saved;
    else state.decks.push(saved);
    persist();
    return clone(saved);
  }

  function deleteDeck(id) {
    const cleanId = safeStr(id, 48, "").toLowerCase();
    if (!Array.isArray(state.decks)) state.decks = [];
    const idx = state.decks.findIndex((d) => d.id === cleanId);
    if (idx < 0) return false;
    state.decks.splice(idx, 1);
    persist();
    return true;
  }

  function getLore() {
    return {
      loreUnlocked: clone(state.profile.loreUnlocked || []),
      cutscenesSeen: clone(state.profile.cutscenesSeen || []),
    };
  }

  function unlockLore(relicId) {
    const id = Math.round(Number(relicId));
    if (!Number.isFinite(id) || id < 0 || id >= 24) {
      throw makeError("relicId must be an integer between 0 and 23", 400);
    }
    if (!Array.isArray(state.profile.loreUnlocked)) state.profile.loreUnlocked = [];
    const added = !state.profile.loreUnlocked.includes(id);
    if (added) {
      state.profile.loreUnlocked.push(id);
      state.profile.loreUnlocked.sort((a, b) => a - b);
      persist();
    }
    return { added, relicId: id, ...getLore() };
  }

  function markCutsceneSeen(cutsceneId) {
    const id = Math.round(Number(cutsceneId));
    if (!Number.isFinite(id) || id < 0 || id >= 11) {
      throw makeError("cutsceneId must be an integer between 0 and 10", 400);
    }
    if (!Array.isArray(state.profile.cutscenesSeen)) state.profile.cutscenesSeen = [];
    const added = !state.profile.cutscenesSeen.includes(id);
    if (added) {
      state.profile.cutscenesSeen.push(id);
      state.profile.cutscenesSeen.sort((a, b) => a - b);
      persist();
    }
    return { added, cutsceneId: id, ...getLore() };
  }

  function getProgression() {
    const rolled = content.rolloverSeasonIfNeeded(state.progression);
    state.progression = rolled.progression;
    if (rolled.rolledOver) persist();
    return clone(state.progression);
  }

  function saveProgression(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw makeError("Progression body must be a JSON object", 400);
    }
    const rolled = content.rolloverSeasonIfNeeded(input);
    state.progression = rolled.progression;
    persist();
    return clone(state.progression);
  }

  function getStats() {
    return {
      packsCount: state.packs.length,
      scoresCount: state.scores.length,
      decksCount: Array.isArray(state.decks) ? state.decks.length : 0,
      mrDataDefeats: countMrDataDefeats(),
      forgeCores: state.profile.forgeCores,
      maxDangerUnlocked: state.profile.maxDangerUnlocked,
      loreUnlockedCount: Array.isArray(state.profile.loreUnlocked) ? state.profile.loreUnlocked.length : 0,
      cutscenesSeenCount: Array.isArray(state.profile.cutscenesSeen) ? state.profile.cutscenesSeen.length : 0,
      seasonId: state.progression ? state.progression.seasonId : content.getSeasonInfo().seasonId,
      seasonRuns: state.progression ? state.progression.seasonRuns : 0,
      seasonDeckCount: state.progression && Array.isArray(state.progression.seasonDeck) ? state.progression.seasonDeck.length : 0,
      highestBossCleared: state.progression ? (state.progression.highestBossCleared || 0) : 0,
      eternalUnlockedCount: state.progression && Array.isArray(state.progression.eternalUnlocked) ? state.progression.eternalUnlocked.length : 6,
    };
  }

  return {
    listPacks,
    savePack,
    deletePack,
    listDecks,
    saveDeck,
    deleteDeck,
    getProgression,
    saveProgression,
    listScores,
    addScore,
    getProfile,
    buyUpgrade,
    respecUpgrades,
    setSandboxUnlockAll,
    recordRunComplete,
    getLore,
    unlockLore,
    markCutsceneSeen,
    getStats,
  };
}

module.exports = { createStore, META_UPGRADE_DEFS };
