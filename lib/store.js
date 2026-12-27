"use strict";

const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const content = require("../public/game-content");

const PACK_ID_RE = /^[a-z0-9-]{2,48}$/;
const PLAYER_ID_RE = /^[a-z0-9_-]{4,48}$/i;
const MAX_PACKS = 100;
const MAX_SCORES = 100;
const MAX_DECKS = 32;
const DEFAULT_PLAYER_ID = "default";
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

function normalizePlayerId(raw) {
  const s = String(raw || "").trim();
  if (!s || s === DEFAULT_PLAYER_ID) return DEFAULT_PLAYER_ID;
  if (!PLAYER_ID_RE.test(s)) return DEFAULT_PLAYER_ID;
  return s.toLowerCase();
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
    playerName: "Pilot",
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
  const playersDir = path.join(dataDir, "players");
  const playerCache = new Map();

  let shared = {
    packs: [],
    scores: [],
  };
  let legacyDefault = null;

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
      playerName: safeStr(raw.playerName, 24, "Pilot"),
      forgeCores: Math.round(safeNum(raw.forgeCores, 0, 0, 1e8)),
      upgrades,
      unlockedHeroes: Array.from(unlockedSet),
      maxDangerUnlocked: Math.round(safeNum(raw.maxDangerUnlocked, 0, 0, 5)),
      sandboxUnlockAll: Boolean(raw.sandboxUnlockAll),
      loreUnlocked: Array.isArray(raw.loreUnlocked)
        ? Array.from(new Set(raw.loreUnlocked.map((v) => Math.round(Number(v))).filter((v) => Number.isFinite(v) && v >= 0 && v < 24))).sort((a, b) => a - b)
        : [],
      cutscenesSeen: Array.isArray(raw.cutscenesSeen)
        ? Array.from(new Set(raw.cutscenesSeen.map((v) => Math.round(Number(v))).filter((v) => Number.isFinite(v) && v >= 0 && v < content.CUTSCENES.length))).sort((a, b) => a - b)
        : [],
      heroCrowns: raw.heroCrowns && typeof raw.heroCrowns === "object" ? { ...raw.heroCrowns } : {},
      contracts: pickContracts(contracts.filter((c) => c && !c.completed), 3),
      totals: {
        ...base.totals,
        ...(raw.totals && typeof raw.totals === "object" ? raw.totals : {}),
      },
    };
  }

  function applySeasonalRollover(pState, inputProg) {
    const rolled = content.rolloverSeasonIfNeeded(inputProg);
    pState.progression = rolled.progression;
    if (rolled.rolledOver && rolled.resetUnlocks && pState.profile) {
      pState.profile.upgrades = createEmptyUpgrades();
    }
    return rolled;
  }

  function loadShared() {
    try {
      if (!fs.existsSync(filePath)) return;
      const raw = fs.readFileSync(filePath, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        shared = {
          packs: Array.isArray(parsed.packs) ? parsed.packs.slice(0, MAX_PACKS) : [],
          scores: Array.isArray(parsed.scores) ? parsed.scores.slice(0, MAX_SCORES) : [],
        };
        if (parsed.profile || parsed.progression || parsed.decks) {
          legacyDefault = {
            decks: Array.isArray(parsed.decks) ? parsed.decks.slice(0, MAX_DECKS) : [],
            profile: normalizeProfile(parsed.profile),
            progression: parsed.progression || content.createDefaultProgression(),
          };
        }
      }
    } catch {
      shared = { packs: [], scores: [] };
      legacyDefault = null;
    }
  }

  function persistShared() {
    fs.mkdirSync(dataDir, { recursive: true });
    const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    const payload = {
      packs: shared.packs,
      scores: shared.scores,
      ...(playerCache.has(DEFAULT_PLAYER_ID)
        ? {
            decks: playerCache.get(DEFAULT_PLAYER_ID).decks,
            profile: playerCache.get(DEFAULT_PLAYER_ID).profile,
            progression: playerCache.get(DEFAULT_PLAYER_ID).progression,
          }
        : legacyDefault || {}),
    };
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2) + "\n", "utf8");
    fs.renameSync(tmpPath, filePath);
  }

  function playerFilePath(pid) {
    return path.join(playersDir, `${pid}.json`);
  }

  function getPlayerState(rawPid) {
    const pid = normalizePlayerId(rawPid);
    if (playerCache.has(pid)) return playerCache.get(pid);

    const pFile = playerFilePath(pid);
    let pState = null;
    try {
      if (fs.existsSync(pFile)) {
        const parsed = JSON.parse(fs.readFileSync(pFile, "utf8"));
        if (parsed && typeof parsed === "object") {
          pState = {
            playerId: pid,
            decks: Array.isArray(parsed.decks) ? parsed.decks.slice(0, MAX_DECKS) : [],
            profile: normalizeProfile(parsed.profile),
            progression: content.createDefaultProgression(),
          };
          const rolled = applySeasonalRollover(pState, parsed.progression);
          if (rolled.rolledOver) persistPlayer(pid, pState);
        }
      }
    } catch {
      pState = null;
    }

    if (!pState) {
      if (pid === DEFAULT_PLAYER_ID && legacyDefault) {
        pState = {
          playerId: pid,
          decks: legacyDefault.decks.slice(0, MAX_DECKS),
          profile: normalizeProfile(legacyDefault.profile),
          progression: content.createDefaultProgression(),
        };
        const rolled = applySeasonalRollover(pState, legacyDefault.progression);
        if (rolled.rolledOver) persistPlayer(pid, pState);
      } else {
        pState = {
          playerId: pid,
          decks: [],
          profile: createDefaultProfile(),
          progression: content.createDefaultProgression(),
        };
      }
    }

    playerCache.set(pid, pState);
    return pState;
  }

  function persistPlayer(rawPid, pStateObj) {
    const pid = normalizePlayerId(rawPid);
    const pState = pStateObj || getPlayerState(pid);
    fs.mkdirSync(playersDir, { recursive: true });
    const dst = playerFilePath(pid);
    const tmpPath = `${dst}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify({
      playerId: pid,
      decks: pState.decks,
      profile: pState.profile,
      progression: pState.progression,
      updatedAt: new Date().toISOString(),
    }, null, 2) + "\n", "utf8");
    fs.renameSync(tmpPath, dst);
    if (pid === DEFAULT_PLAYER_ID) {
      persistShared();
    }
  }

  loadShared();

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function listPacks() {
    return clone(shared.packs);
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
    const existingIdx = shared.packs.findIndex((p) => p.id === id);
    if (existingIdx < 0 && shared.packs.length >= MAX_PACKS) {
      throw makeError(`Pack limit reached (${MAX_PACKS})`, 400);
    }

    const saved = {
      id,
      name,
      description: safeStr(input.description, 240, "Custom Arena Forge cartridge"),
      author: safeStr(input.author, 48, "Local Creator"),
      accent: safeStr(input.accent, 24, "#f97316"),
      config: clone(input.config),
      createdAt: existingIdx >= 0 ? shared.packs[existingIdx].createdAt : now,
      updatedAt: now,
    };

    if (existingIdx >= 0) shared.packs[existingIdx] = saved;
    else shared.packs.unshift(saved);
    persistShared();
    return clone(saved);
  }

  function deletePack(id) {
    const cleanId = safeStr(id, 48, "").toLowerCase();
    const idx = shared.packs.findIndex((p) => p.id === cleanId);
    if (idx < 0) return false;
    shared.packs.splice(idx, 1);
    persistShared();
    return true;
  }

  function listScores(limit = 50) {
    const n = Math.max(1, Math.min(MAX_SCORES, parseInt(limit, 10) || 50));
    return clone(shared.scores.slice(0, n));
  }

  function countMrDataDefeats() {
    let total = 0;
    for (const s of shared.scores) {
      if (s && s.mrDataDefeated) total += 1;
    }
    return total;
  }

  function addScore(input, rawPid) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw makeError("Score body must be a JSON object", 400);
    }
    const pid = normalizePlayerId(rawPid || input.playerId);
    const pState = getPlayerState(pid);
    const entry = {
      id: crypto.randomBytes(6).toString("hex"),
      playerId: pid,
      player: safeStr(input.player, 32, pState.profile.playerName || "Pilot"),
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

    shared.scores.push(entry);
    shared.scores.sort((a, b) => {
      if (Boolean(b.mrDataDefeated) !== Boolean(a.mrDataDefeated)) return b.mrDataDefeated ? 1 : -1;
      if ((b.danger || 0) !== (a.danger || 0)) return (b.danger || 0) - (a.danger || 0);
      if (b.score !== a.score) return b.score - a.score;
      return b.wave - a.wave;
    });
    if (shared.scores.length > MAX_SCORES) shared.scores = shared.scores.slice(0, MAX_SCORES);
    persistShared();
    return clone(entry);
  }

  function getProfile(rawPid) {
    const pState = getPlayerState(rawPid);
    return clone(pState.profile);
  }

  function setPlayerName(name, rawPid) {
    const pid = normalizePlayerId(rawPid);
    const pState = getPlayerState(pid);
    pState.profile.playerName = safeStr(name, 24, "Pilot");
    persistPlayer(pid, pState);
    return clone(pState.profile);
  }

  function buyUpgrade(upgradeId, rawPid) {
    const pid = normalizePlayerId(rawPid);
    const pState = getPlayerState(pid);
    const def = META_UPGRADE_DEFS[upgradeId];
    if (!def) throw makeError(`Unknown upgrade '${upgradeId}'`, 400);
    const rank = pState.profile.upgrades[upgradeId] || 0;
    if (rank >= def.maxRank) throw makeError(`${def.name} is already maxed`, 400);
    const cost = upgradeCost(def, rank);
    if (pState.profile.forgeCores < cost) throw makeError(`Need ${cost} Forge Cores`, 400);
    pState.profile.forgeCores -= cost;
    pState.profile.upgrades[upgradeId] = rank + 1;
    persistPlayer(pid, pState);
    return { profile: clone(pState.profile), cost, rank: rank + 1 };
  }

  function respecUpgrades(rawPid) {
    const pid = normalizePlayerId(rawPid);
    const pState = getPlayerState(pid);
    let refunded = 0;
    for (const [id, def] of Object.entries(META_UPGRADE_DEFS)) {
      const rank = pState.profile.upgrades[id] || 0;
      for (let r = 0; r < rank; r += 1) {
        refunded += upgradeCost(def, r);
      }
      pState.profile.upgrades[id] = 0;
    }
    pState.profile.forgeCores += refunded;
    persistPlayer(pid, pState);
    return { profile: clone(pState.profile), refunded };
  }

  function setSandboxUnlockAll(val, rawPid) {
    const pid = normalizePlayerId(rawPid);
    const pState = getPlayerState(pid);
    pState.profile.sandboxUnlockAll = Boolean(val);
    persistPlayer(pid, pState);
    return clone(pState.profile);
  }

  function recordRunComplete(input = {}, rawPid) {
    const pid = normalizePlayerId(rawPid);
    const pState = getPlayerState(pid);
    const p = pState.profile;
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

    p.totals.runs += 1;
    p.totals.kills += kills;
    p.totals.wallSlams += wallSlams;
    p.totals.dominoBonks += dominoBonks;
    p.totals.perfectDodges += perfectDodges;
    p.totals.evolutions += evolutions;
    p.totals.goblinKills += goblinKills;
    if (won) p.totals.mrDataDefeats += 1;

    const dangerMult = 1 + danger * 0.28;
    const baseCores = Math.round((wave * 4 + Math.floor(kills / 12) + wallSlams + dominoBonks + perfectDodges * 2 + evolutions * 12) * dangerMult);
    const bossBonus = won ? Math.round(45 * dangerMult) : 0;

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

    persistPlayer(pid, pState);
    return {
      profile: clone(pState.profile),
      payout,
      newUnlocks,
      completedContracts,
    };
  }

  function listDecks(rawPid) {
    const pState = getPlayerState(rawPid);
    return clone(pState.decks || []);
  }

  function saveDeck(input, rawPid) {
    const pid = normalizePlayerId(rawPid);
    const pState = getPlayerState(pid);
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
    if (!Array.isArray(pState.decks)) pState.decks = [];
    const existingIdx = pState.decks.findIndex((d) => d.id === id);
    if (existingIdx < 0 && pState.decks.length >= MAX_DECKS) {
      throw makeError(`Deck limit reached (${MAX_DECKS})`, 400);
    }
    const saved = {
      id,
      name,
      heroId: safeStr(input.heroId, 48, "rift-assassin"),
      cardIds,
      createdAt: existingIdx >= 0 ? pState.decks[existingIdx].createdAt : now,
      updatedAt: now,
    };
    if (existingIdx >= 0) pState.decks[existingIdx] = saved;
    else pState.decks.push(saved);
    persistPlayer(pid, pState);
    return clone(saved);
  }

  function deleteDeck(id, rawPid) {
    const pid = normalizePlayerId(rawPid);
    const pState = getPlayerState(pid);
    const cleanId = safeStr(id, 48, "").toLowerCase();
    if (!Array.isArray(pState.decks)) pState.decks = [];
    const idx = pState.decks.findIndex((d) => d.id === cleanId);
    if (idx < 0) return false;
    pState.decks.splice(idx, 1);
    persistPlayer(pid, pState);
    return true;
  }

  function getLore(rawPid) {
    const pState = getPlayerState(rawPid);
    return {
      loreUnlocked: clone(pState.profile.loreUnlocked || []),
      cutscenesSeen: clone(pState.profile.cutscenesSeen || []),
    };
  }

  function unlockLore(relicId, rawPid) {
    const pid = normalizePlayerId(rawPid);
    const pState = getPlayerState(pid);
    const id = Math.round(Number(relicId));
    if (!Number.isFinite(id) || id < 0 || id >= 24) {
      throw makeError("relicId must be an integer between 0 and 23", 400);
    }
    if (!Array.isArray(pState.profile.loreUnlocked)) pState.profile.loreUnlocked = [];
    const added = !pState.profile.loreUnlocked.includes(id);
    if (added) {
      pState.profile.loreUnlocked.push(id);
      pState.profile.loreUnlocked.sort((a, b) => a - b);
      persistPlayer(pid, pState);
    }
    return { added, relicId: id, ...getLore(pid) };
  }

  function markCutsceneSeen(cutsceneId, rawPid) {
    const pid = normalizePlayerId(rawPid);
    const pState = getPlayerState(pid);
    const id = Math.round(Number(cutsceneId));
    const maxCs = content.CUTSCENES.length;
    if (!Number.isFinite(id) || id < 0 || id >= maxCs) {
      throw makeError(`cutsceneId must be an integer between 0 and ${maxCs - 1}`, 400);
    }
    if (!Array.isArray(pState.profile.cutscenesSeen)) pState.profile.cutscenesSeen = [];
    const added = !pState.profile.cutscenesSeen.includes(id);
    if (added) {
      pState.profile.cutscenesSeen.push(id);
      pState.profile.cutscenesSeen.sort((a, b) => a - b);
      persistPlayer(pid, pState);
    }
    return { added, cutsceneId: id, ...getLore(pid) };
  }

  function getProgression(rawPid) {
    const pid = normalizePlayerId(rawPid);
    const pState = getPlayerState(pid);
    const rolled = applySeasonalRollover(pState, pState.progression);
    if (rolled.rolledOver) persistPlayer(pid, pState);
    return clone(pState.progression);
  }

  function saveProgression(input, rawPid) {
    const pid = normalizePlayerId(rawPid);
    const pState = getPlayerState(pid);
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw makeError("Progression body must be a JSON object", 400);
    }
    applySeasonalRollover(pState, input);
    persistPlayer(pid, pState);
    return clone(pState.progression);
  }

  function getStats(rawPid) {
    const pid = normalizePlayerId(rawPid);
    const pState = getPlayerState(pid);
    let playersCount = 0;
    try {
      if (fs.existsSync(playersDir)) {
        playersCount = fs.readdirSync(playersDir).filter((f) => f.endsWith(".json")).length;
      }
    } catch {}
    return {
      packsCount: shared.packs.length,
      scoresCount: shared.scores.length,
      playersCount: Math.max(playersCount, playerCache.size),
      decksCount: Array.isArray(pState.decks) ? pState.decks.length : 0,
      mrDataDefeats: countMrDataDefeats(),
      forgeCores: pState.profile.forgeCores,
      maxDangerUnlocked: pState.profile.maxDangerUnlocked,
      loreUnlockedCount: Array.isArray(pState.profile.loreUnlocked) ? pState.profile.loreUnlocked.length : 0,
      cutscenesSeenCount: Array.isArray(pState.profile.cutscenesSeen) ? pState.profile.cutscenesSeen.length : 0,
      seasonId: pState.progression ? pState.progression.seasonId : content.getSeasonInfo().seasonId,
      seasonRuns: pState.progression ? pState.progression.seasonRuns : 0,
      seasonDeckCount: pState.progression && Array.isArray(pState.progression.seasonDeck) ? pState.progression.seasonDeck.length : 0,
      highestBossCleared: pState.progression ? (pState.progression.highestBossCleared || 0) : 0,
      weeklyResetUnlocks: pState.progression ? (pState.progression.weeklyResetUnlocks !== false) : true,
      eternalUnlockedCount: pState.progression && Array.isArray(pState.progression.eternalUnlocked) ? pState.progression.eternalUnlocked.length : 6,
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
    setPlayerName,
    buyUpgrade,
    respecUpgrades,
    setSandboxUnlockAll,
    recordRunComplete,
    getLore,
    unlockLore,
    markCutsceneSeen,
    getStats,
    normalizePlayerId,
  };
}

module.exports = { createStore, META_UPGRADE_DEFS, normalizePlayerId };
