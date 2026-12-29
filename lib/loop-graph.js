"use strict";

/**
 * Arena Forge v11 — Game Loop Knowledge Graph & "Fun Score" Engine
 *
 * Models the game as a 22-node, 34-edge directed graph across 4 interlocking tiers:
 *   - micro (combat/input loops: Blink, Expose, Execute, Flow, Slash, Sidearm, Summon, Trap, Jump, QTE)
 *   - room  (per-room Deck Duel draw, Fusion, Enemy Duel Card, Objective Mini-Game, Doorway Escape)
 *   - run   (Tech Tree, Shop/Forge, Gear/Inventory, Treasure/Shrine, Floor Portal, The Steward AI)
 *   - meta  (Deck Builder & Saveable Presets -> next Run)
 *
 * Computes Tarjan SCC loop closure, weights every edge against live swarm telemetry,
 * produces 7 Fun-Prediction Sub-Scores, an overall Fun Score (0..100), and ranked bottlenecks.
 */

const NODES = [
  // MICRO tier (y ~ 0.22)
  { id: "move-jump",     label: "Move & Jump",     tier: "micro", x: 0.08, y: 0.14 },
  { id: "slash-gun",     label: "Slash / Emitter", tier: "micro", x: 0.24, y: 0.10 },
  { id: "summon",        label: "Monster Summon",  tier: "micro", x: 0.40, y: 0.09 },
  { id: "expose",        label: "EXPOSED State",   tier: "micro", x: 0.54, y: 0.16 },
  { id: "blink-exec",    label: "Blink EXECUTE",   tier: "micro", x: 0.70, y: 0.12 },
  { id: "flow",          label: "FLOW Momentum",   tier: "micro", x: 0.86, y: 0.14 },
  { id: "qte-parry",     label: "QTE / Parry",     tier: "micro", x: 0.16, y: 0.30 },
  { id: "trap-auto",     label: "Auto-Trap",       tier: "micro", x: 0.38, y: 0.28 },
  { id: "backstab",      label: "Shield Backstab", tier: "micro", x: 0.62, y: 0.30 },
  { id: "plunge",        label: "Plunge / Slam",   tier: "micro", x: 0.84, y: 0.30 },

  // ROOM tier (y ~ 0.50)
  { id: "room-enter",    label: "Enter Room",      tier: "room",  x: 0.09, y: 0.50 },
  { id: "deck-draw",     label: "Deck Draw (3)",   tier: "room",  x: 0.25, y: 0.45 },
  { id: "fusion",        label: "Card Fusion",     tier: "room",  x: 0.41, y: 0.48 },
  { id: "enemy-card",    label: "Enemy Card(s)",   tier: "room",  x: 0.25, y: 0.60 },
  { id: "objective",     label: "Room Objective",  tier: "room",  x: 0.61, y: 0.50 },
  { id: "room-clear",    label: "Clear + Reward",  tier: "room",  x: 0.79, y: 0.48 },
  { id: "door-exit",     label: "Doorway Exit",    tier: "room",  x: 0.92, y: 0.56 },

  // RUN tier (y ~ 0.76)
  { id: "tech-tree",     label: "Tech Tree (12)",  tier: "run",   x: 0.18, y: 0.76 },
  { id: "shop-forge",    label: "Shop / Forge",    tier: "run",   x: 0.38, y: 0.76 },
  { id: "gear-inv",      label: "Gear & Rig",      tier: "run",   x: 0.58, y: 0.76 },
  { id: "boss-portal",   label: "Boss / Portal",   tier: "run",   x: 0.78, y: 0.76 },

  // META tier (y ~ 0.91)
  { id: "deck-presets",  label: "Deck Presets",    tier: "meta",  x: 0.48, y: 0.91 },
];

const EDGES = [
  // Micro loop
  { from: "move-jump",    to: "plunge",       metric: "plungeCrits",      minPerRun: 2.0,  label: "Air Plunge" },
  { from: "move-jump",    to: "qte-parry",    metric: "shockwavesJumped", minPerRun: 1.0,  label: "Jump Dodge" },
  { from: "slash-gun",    to: "expose",       metric: "exposedExecutes",  minPerRun: 5.0,  label: "Setup Expose" },
  { from: "summon",       to: "expose",       metric: "summonHits",       minPerRun: 2.0,  label: "Summon Expose" },
  { from: "expose",       to: "blink-exec",   metric: "exposedExecutes",  minPerRun: 6.0,  label: "2.6x Execute" },
  { from: "blink-exec",   to: "flow",         metric: "blinkChainKills",  minPerRun: 5.0,  label: "Blink Reset" },
  { from: "blink-exec",   to: "backstab",     metric: "backstabs",        minPerRun: 6.0,  label: "Flank Behind" },
  { from: "blink-exec",   to: "trap-auto",    metric: "trapsSprung",      minPerRun: 1.0,  label: "Exec Ambush" },
  { from: "qte-parry",    to: "blink-exec",   metric: "freeQteBlinks",    minPerRun: 1.0,  label: "Free QTE Blink" },
  { from: "qte-parry",    to: "expose",       metric: "qteCounters",      minPerRun: 1.0,  label: "Counter Shatter" },
  { from: "trap-auto",    to: "expose",       metric: "trapsSprung",      minPerRun: 1.0,  label: "Trap Expose" },
  { from: "backstab",     to: "flow",         metric: "backstabs",        minPerRun: 5.0,  label: "Shield Break" },
  { from: "plunge",       to: "expose",       metric: "plungeCrits",      minPerRun: 2.0,  label: "Slam Expose" },
  { from: "flow",         to: "objective",    metric: "roomsCleared",     minPerRun: 4.0,  label: "+10% Obj Spd" },
  { from: "flow",         to: "slash-gun",    metric: "blinkKills",       minPerRun: 8.0,  label: "Speed/Crit" },
  { from: "flow",         to: "move-jump",    metric: "jumps",            minPerRun: 4.0,  label: "+6% Move Spd" },

  // Room loop
  { from: "room-enter",   to: "move-jump",    metric: "jumps",            minPerRun: 4.0,  label: "Start Play" },
  { from: "room-enter",   to: "deck-draw",    metric: "cardsDrawn",       minPerRun: 12.0, label: "Auto Draw 3" },
  { from: "room-enter",   to: "enemy-card",   metric: "enemyCardsFaced",  minPerRun: 4.0,  label: "Foe Draw" },
  { from: "deck-draw",    to: "fusion",       metric: "fusionsTriggered", minPerRun: 2.0,  label: "Tag/Trinity" },
  { from: "deck-draw",    to: "summon",       metric: "summonHits",       minPerRun: 2.0,  label: "Spawn Monster" },
  { from: "deck-draw",    to: "trap-auto",    metric: "trapsSprung",      minPerRun: 1.0,  label: "Set Trap" },
  { from: "fusion",       to: "blink-exec",   metric: "fusionsTriggered", minPerRun: 2.0,  label: "Synergy Buff" },
  { from: "enemy-card",   to: "objective",    metric: "enemyCardsFaced",  minPerRun: 4.0,  label: "Counter Twist" },
  { from: "objective",    to: "room-clear",   metric: "roomsCleared",     minPerRun: 4.0,  label: "Obj Clear" },
  { from: "room-clear",   to: "door-exit",    metric: "doorsTraversed",   minPerRun: 6.0,  label: "Doors Open" },
  { from: "door-exit",    to: "room-enter",   metric: "doorsTraversed",   minPerRun: 6.0,  label: "Next Chamber" },

  // Run loop
  { from: "room-clear",   to: "tech-tree",    metric: "techUnlocks",      minPerRun: 2.0,  label: "Skill Pt" },
  { from: "room-clear",   to: "shop-forge",   metric: "shopBuys",         minPerRun: 1.0,  label: "+Gold Spend" },
  { from: "room-clear",   to: "gear-inv",     metric: "gearDropped",      minPerRun: 2.0,  label: "Loot Drop" },
  { from: "tech-tree",    to: "blink-exec",   metric: "techUnlocks",      minPerRun: 2.0,  label: "Branch Power" },
  { from: "shop-forge",   to: "gear-inv",     metric: "forgeUpgrades",    minPerRun: 0.5,  label: "Auto-Eq/+1..5" },
  { from: "gear-inv",     to: "boss-portal",  metric: "gearEquipped",     minPerRun: 1.5,  label: "Power Scale" },
  { from: "door-exit",    to: "boss-portal",  metric: "floorsDescended",  minPerRun: 1.0,  label: "F1..F5 Portal" },
  { from: "boss-portal",  to: "deck-presets", metric: "strategistDefeats",minPerRun: 0.15, label: "Victory/Learn" },
  { from: "deck-presets", to: "room-enter",   metric: "cardsDrawn",       minPerRun: 12.0, label: "Next Run Deck" },
];

function computeTarjanSCC(nodes, edges) {
  const adj = new Map();
  for (const n of nodes) adj.set(n.id, []);
  for (const e of edges) {
    if (adj.has(e.from)) adj.get(e.from).push(e.to);
  }
  let idx = 0;
  const indices = new Map();
  const low = new Map();
  const onStack = new Set();
  const stack = [];
  const sccs = [];

  function strong(v) {
    indices.set(v, idx);
    low.set(v, idx);
    idx += 1;
    stack.push(v);
    onStack.add(v);
    for (const w of adj.get(v) || []) {
      if (!indices.has(w)) {
        strong(w);
        low.set(v, Math.min(low.get(v), low.get(w)));
      } else if (onStack.has(w)) {
        low.set(v, Math.min(low.get(v), indices.get(w)));
      }
    }
    if (low.get(v) === indices.get(v)) {
      const comp = [];
      let w;
      do {
        w = stack.pop();
        onStack.delete(w);
        comp.push(w);
      } while (w !== v);
      sccs.push(comp);
    }
  }

  for (const n of nodes) {
    if (!indices.has(n.id)) strong(n.id);
  }
  const largest = sccs.reduce((m, c) => (c.length > m.length ? c : m), []);
  return { sccCount: sccs.length, largestSize: largest.length, totalNodes: nodes.length, coverage: nodes.length ? largest.length / nodes.length : 0 };
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

function analyzeLoopGraph(snapshot) {
  const scc = computeTarjanSCC(NODES, EDGES);
  const runs = snapshot && Number(snapshot.totalRuns) > 0 ? Number(snapshot.totalRuns) : 0;
  const totals = (snapshot && snapshot.totals) || {};

  const weightedEdges = EDGES.map((e) => {
    const raw = Number(totals[e.metric] || 0);
    const perRun = runs > 0 ? Number((raw / runs).toFixed(2)) : 0;
    const ratio = runs > 0 ? clamp(perRun / Math.max(0.01, e.minPerRun), 0, 1.5) : 0.75;
    let status = "healthy";
    if (runs > 0) {
      if (raw === 0) status = "dead";
      else if (ratio < 0.72) status = "underused";
    }
    return { ...e, total: raw, perRun, ratio: Number(ratio.toFixed(2)), status };
  });

  const deadEdges = weightedEdges.filter((e) => e.status === "dead");
  const underusedEdges = weightedEdges.filter((e) => e.status === "underused");

  // 7 Fun-Prediction Sub-Scores (0..100)
  const loopClosure = Math.round(scc.coverage * 100);

  const mechanicActivation = runs > 0
    ? Math.round((weightedEdges.reduce((a, e) => a + clamp(e.perRun / e.minPerRun, 0, 1), 0) / weightedEdges.length) * 100)
    : 75;

  // Feedback Balance: cards/fusions/traps/summons vs enemy cards
  const feedbackBalance = runs > 0
    ? Math.round(clamp(
        (clamp((totals.fusionsTriggered || 0) / Math.max(1, runs * 2), 0, 1) * 0.30 +
         clamp((totals.trapsSprung || 0) / Math.max(1, runs * 1.2), 0, 1) * 0.25 +
         clamp((totals.summonHits || 0) / Math.max(1, runs * 3), 0, 1) * 0.25 +
         clamp((totals.enemyCardsFaced || 0) / Math.max(1, runs * 4), 0, 1) * 0.20) * 100, 0, 100))
    : 75;

  // Build Diversity: spread across Heroes & Deck Presets
  let buildDiversity = 75;
  if (runs > 0) {
    const heroCounts = Object.values(snapshot.byHero || {}).map((h) => h.runs || 0).filter((n) => n > 0);
    const presetCounts = Object.values(snapshot.byPreset || {}).map((p) => p.runs || 0).filter((n) => n > 0);
    const heroBalance = heroCounts.length >= 4 ? Math.min(...heroCounts) / Math.max(...heroCounts) : 0.4;
    const presetBalance = presetCounts.length >= 4 ? Math.min(...presetCounts) / Math.max(...presetCounts) : 0.4;
    buildDiversity = Math.round(clamp((heroBalance * 0.5 + presetBalance * 0.5) * 100, 0, 100));
  }

  // Tension & Curve: smooth monotonic drop D0 -> D5
  let tensionAndCurve = 75;
  if (runs > 0 && snapshot.byDanger) {
    const rates = [0, 1, 2, 3, 4, 5].map((d) => (snapshot.byDanger[`D${d}`] ? snapshot.byDanger[`D${d}`].winRatePct : 0));
    const d0 = rates[0], d5 = rates[5];
    let inversions = 0;
    for (let i = 0; i < 5; i += 1) {
      if (rates[i + 1] > rates[i] + 6) inversions += 1; // allow tiny Monte-Carlo noise <= 6%
    }
    const spanOk = d0 >= 55 && d5 <= 45 && d0 > d5 + 15;
    tensionAndCurve = Math.round(clamp((spanOk ? 100 : 72) - inversions * 18, 0, 100));
  }

  // Economy Tightness: avg gold earned 350..850G = optimal
  let economyTightness = 80;
  if (runs > 0) {
    const ag = Number(snapshot.avgGoldEarned || 0);
    if (ag >= 450 && ag <= 2200) economyTightness = 100;
    else if (ag > 2200 && ag <= 2600) economyTightness = 78;
    else if (ag > 2600) economyTightness = 50;
    else economyTightness = Math.round(clamp((ag / 450) * 90, 0, 90));
  }

  // Zero Friction: 0 softlocks, 100% room-1 escape, 0 shop persistence fails
  let zeroFriction = 100;
  if (runs > 0) {
    const slPen = Math.min(60, (snapshot.softlocks || 0) * 20);
    const escPen = snapshot.room1EscapeRatePct < 100 ? (100 - snapshot.room1EscapeRatePct) * 2 : 0;
    const spPen = (snapshot.shopPersistentFailures || 0) * 15;
    const toPen = Math.min(20, Math.max(0, ((snapshot.timeouts || 0) / Math.max(1, runs)) - 0.35) * 40);
    zeroFriction = Math.round(clamp(100 - slPen - escPen - spPen - toPen, 0, 100));
  }

  const subScores = {
    loopClosure,
    mechanicActivation,
    feedbackBalance,
    buildDiversity,
    tensionAndCurve,
    economyTightness,
    zeroFriction,
  };

  const funScore = Math.round(
    loopClosure * 0.14 +
    mechanicActivation * 0.16 +
    feedbackBalance * 0.16 +
    buildDiversity * 0.14 +
    tensionAndCurve * 0.15 +
    economyTightness * 0.10 +
    zeroFriction * 0.15
  );

  const bottlenecks = [];
  for (const e of deadEdges) {
    bottlenecks.push({ severity: "critical", title: `Dead Edge: ${e.from} -> ${e.to}`, hint: `Metric '${e.metric}' fired 0 times. Wire trigger or lower gate threshold.` });
  }
  for (const e of underusedEdges.slice(0, 5)) {
    bottlenecks.push({ severity: "warn", title: `Underused: ${e.from} -> ${e.to} (${e.perRun}/run)`, hint: `Target >= ${e.minPerRun}/run for '${e.label}'.` });
  }
  if (tensionAndCurve < 85 && runs > 0) {
    bottlenecks.push({ severity: "warn", title: `Danger Curve (${tensionAndCurve}/100)`, hint: "Check D0..D5 win rates for inversions or flat scaling." });
  }
  if (runs === 0) {
    bottlenecks.push({ severity: "info", title: "No Swarm Snapshot Yet", hint: "Run: node scripts/playtest-swarm.js --runs 240 && node scripts/game-loop-audit.js" });
  }
  if (bottlenecks.length === 0) {
    bottlenecks.push({ severity: "ok", title: `All ${EDGES.length} Loops Firing Cleanly`, hint: "Try tweaking Deck presets or adding new Card Fusions to raise ceiling." });
  }

  const immersionAnchors = {
    "move-jump": { loreChapter: "Ch. 19/21", signifier: "Supported steel catwalks & painted Boston mezzanines" },
    "slash-gun": { loreChapter: "Ch. 1/17", signifier: "Hand-socketed pack-iron, lineman wrench & conduit staff" },
    "summon": { loreChapter: "Ch. 13", signifier: "M-09 Moth hovering with bent rotor & warm amber belly ring" },
    "expose": { loreChapter: "Ch. 15/21", signifier: "Weeping rust-red hydraulic oil & sparking copper seams" },
    "blink-exec": { loreChapter: "Ch. 21", signifier: "Lightning-rod subspace snap into cracked machine chassis" },
    "qte-parry": { loreChapter: "Ch. 21", signifier: "Counterable dive/dash telegraph & Floor 2 Boss Blink duel" },
    "room-enter": { loreChapter: "Ch. 19/23", signifier: "Grounded Boston room facades & skyline through open arches" },
    "door-exit": { loreChapter: "Ch. 19/23", signifier: "Green Line turnstiles, relay gates & crimson->emerald blast doors" },
    "shop-forge": { loreChapter: "Ch. 17", signifier: "Salvage cart & Arthur's relay workbench with maple-seed jar" },
    "gear-inv": { loreChapter: "Ch. 3/18", signifier: "Archetype tradeoffs & Lexi's cookie-tin relics" },
    "boss-portal": { loreChapter: "Ch. 25", signifier: "Matte-white Steward gimbal core inside glass conservatory dome" },
  };
  const anchoredNodes = Object.keys(immersionAnchors).filter((id) => NODES.some((n) => n.id === id));
  const immersionCoverage = {
    anchoredCount: anchoredNodes.length,
    totalNodes: NODES.length,
    coveragePct: NODES.length ? Math.round((anchoredNodes.length / NODES.length) * 100) : 0,
    anchors: immersionAnchors,
  };

  return {
    version: "v11",
    hasTelemetry: runs > 0,
    totalRuns: runs,
    funScore,
    verdict: funScore >= 85 && deadEdges.length === 0 ? "FUN-READY" : "NEEDS TUNING",
    scc,
    nodeCount: NODES.length,
    edgeCount: EDGES.length,
    deadEdgeCount: deadEdges.length,
    underusedEdgeCount: underusedEdges.length,
    subScores,
    immersionCoverage,
    bottlenecks,
    nodes: NODES,
    edges: weightedEdges,
    byDanger: (snapshot && snapshot.byDanger) || {},
    byPreset: (snapshot && snapshot.byPreset) || {},
  };
}

module.exports = { NODES, EDGES, analyzeLoopGraph, computeTarjanSCC };
