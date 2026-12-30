"use strict";

/**
 * Blink the End v12 — Systemic Game Loop Knowledge Graph & Alignment Engine
 *
 * Models the full game as a 27-node, 52-edge directed graph across 4 tiers
 * and 6 semantic domains with canonical shape & symbol grammar:
 *   - combat      (pill,     "●")
 *   - sustain     (shield,   "⛨")
 *   - world       (triangle, "▲")
 *   - progression (octagon,  "⬣")
 *   - narrative   (diamond,  "◆") / (hex, "⬡")
 *   - meta        (star,     "★")
 *
 * Computes Tarjan SCC closure, cross-domain bridge density, 100% immersion
 * anchors, orphan/sink checks, 8 sub-scores (incl. systemAlignment), and
 * ranked bottlenecks against live swarm telemetry.
 */

const DOMAIN_META = {
  combat:      { label: "COMBAT",      color: "#38bdf8", shape: "pill",     symbol: "●" },
  sustain:     { label: "SUSTAIN",     color: "#34d399", shape: "shield",   symbol: "⛨" },
  world:       { label: "WORLD",       color: "#f97316", shape: "triangle", symbol: "▲" },
  progression: { label: "PROGRESSION", color: "#fbbf24", shape: "octagon",  symbol: "⬣" },
  narrative:   { label: "NARRATIVE",   color: "#d99b52", shape: "diamond",  symbol: "◆" },
  meta:        { label: "META",        color: "#c084fc", shape: "star",     symbol: "★" },
};

const NODES = [
  // MICRO tier (y ~ 0.08..0.33)
  { id: "move-jump",     label: "Move & Jump",     tier: "micro", domain: "combat",    shape: "pill",     symbol: "●", x: 0.08, y: 0.12 },
  { id: "slash-gun",     label: "Slash / Emitter", tier: "micro", domain: "combat",    shape: "pill",     symbol: "●", x: 0.22, y: 0.09 },
  { id: "summon",        label: "Monster Summon",  tier: "micro", domain: "combat",    shape: "pill",     symbol: "●", x: 0.37, y: 0.08 },
  { id: "expose",        label: "EXPOSED State",   tier: "micro", domain: "combat",    shape: "diamond",  symbol: "◆", x: 0.52, y: 0.14 },
  { id: "blink-exec",    label: "Blink EXECUTE",   tier: "micro", domain: "combat",    shape: "octagon",  symbol: "⬣", x: 0.67, y: 0.10 },
  { id: "flow",          label: "FLOW Momentum",   tier: "micro", domain: "combat",    shape: "pill",     symbol: "●", x: 0.82, y: 0.12 },
  { id: "flask-sustain", label: "Thermos Sustain", tier: "micro", domain: "sustain",   shape: "shield",   symbol: "⚗", x: 0.92, y: 0.27 },
  { id: "qte-parry",     label: "QTE / Parry",     tier: "micro", domain: "sustain",   shape: "shield",   symbol: "⛨", x: 0.12, y: 0.28 },
  { id: "barrel-hazard", label: "World Hazards",   tier: "micro", domain: "world",     shape: "triangle", symbol: "▲", x: 0.27, y: 0.29 },
  { id: "trap-auto",     label: "Auto-Trap",       tier: "micro", domain: "world",     shape: "triangle", symbol: "▲", x: 0.42, y: 0.28 },
  { id: "backstab",      label: "Shield Backstab", tier: "micro", domain: "combat",    shape: "pill",     symbol: "●", x: 0.58, y: 0.29 },
  { id: "plunge",        label: "Plunge / Slam",   tier: "micro", domain: "combat",    shape: "pill",     symbol: "●", x: 0.74, y: 0.28 },

  // ROOM tier (y ~ 0.44..0.60)
  { id: "room-enter",    label: "Enter Room",      tier: "room",  domain: "world",       shape: "octagon",  symbol: "⬣", x: 0.08, y: 0.50 },
  { id: "deck-draw",     label: "Deck Draw (3)",   tier: "room",  domain: "progression", shape: "hex",      symbol: "⬡", x: 0.22, y: 0.44 },
  { id: "enemy-card",    label: "Enemy Card(s)",   tier: "room",  domain: "world",       shape: "triangle", symbol: "▲", x: 0.22, y: 0.59 },
  { id: "fusion",        label: "Card Fusion",     tier: "room",  domain: "progression", shape: "hex",      symbol: "⬡", x: 0.38, y: 0.46 },
  { id: "env-story",     label: "Story Vignettes", tier: "room",  domain: "narrative",   shape: "diamond",  symbol: "✦", x: 0.44, y: 0.60 },
  { id: "objective",     label: "Room Objective",  tier: "room",  domain: "world",       shape: "triangle", symbol: "▲", x: 0.60, y: 0.48 },
  { id: "room-clear",    label: "Clear + Reward",  tier: "room",  domain: "progression", shape: "octagon",  symbol: "⬣", x: 0.77, y: 0.47 },
  { id: "door-exit",     label: "Doorway Exit",    tier: "room",  domain: "world",       shape: "pill",     symbol: "●", x: 0.91, y: 0.54 },

  // RUN tier (y ~ 0.74..0.77)
  { id: "tech-tree",     label: "Tech Tree (12)",  tier: "run",   domain: "progression", shape: "hex",      symbol: "⬡", x: 0.14, y: 0.75 },
  { id: "shop-forge",    label: "Shop / Forge",    tier: "run",   domain: "progression", shape: "hex",      symbol: "⬡", x: 0.33, y: 0.75 },
  { id: "gear-inv",      label: "Gear & Rig",      tier: "run",   domain: "progression", shape: "shield",   symbol: "⛨", x: 0.52, y: 0.75 },
  { id: "enemy-codex",   label: "Machine Codex",   tier: "run",   domain: "narrative",   shape: "hex",      symbol: "▤", x: 0.70, y: 0.75 },
  { id: "boss-portal",   label: "Boss / Portal",   tier: "run",   domain: "world",       shape: "octagon",  symbol: "⬣", x: 0.87, y: 0.75 },

  // META tier (y ~ 0.91)
  { id: "deck-presets",  label: "Deck Presets",    tier: "meta",  domain: "meta",        shape: "star",     symbol: "★", x: 0.35, y: 0.91 },
  { id: "hero-unlocks",  label: "Runner Unlocks",  tier: "meta",  domain: "meta",        shape: "star",     symbol: "★", x: 0.66, y: 0.91 },
];

const EDGES = [
  // Micro combat & sustain loop
  { from: "move-jump",     to: "plunge",        metric: "plungeCrits",      minPerRun: 2.0,  label: "Air Plunge" },
  { from: "move-jump",     to: "qte-parry",     metric: "shockwavesJumped", minPerRun: 1.0,  label: "Jump Dodge" },
  { from: "slash-gun",     to: "expose",        metric: "exposedExecutes",  minPerRun: 5.0,  label: "Setup Expose" },
  { from: "slash-gun",     to: "barrel-hazard", metric: "cratesSmashed",    minPerRun: 2.0,  label: "Break/Trigger" },
  { from: "barrel-hazard", to: "expose",        metric: "tntDetonations",   minPerRun: 1.0,  label: "Blast Expose" },
  { from: "barrel-hazard", to: "flask-sustain", metric: "cratesSmashed",    minPerRun: 2.0,  label: "Salvage Drop" },
  { from: "summon",        to: "expose",        metric: "summonHits",       minPerRun: 2.0,  label: "Summon Expose" },
  { from: "expose",        to: "blink-exec",    metric: "exposedExecutes",  minPerRun: 6.0,  label: "2.6x Execute" },
  { from: "blink-exec",    to: "flow",          metric: "blinkChainKills",  minPerRun: 5.0,  label: "Blink Reset" },
  { from: "blink-exec",    to: "backstab",      metric: "backstabs",        minPerRun: 6.0,  label: "Flank Behind" },
  { from: "blink-exec",    to: "trap-auto",     metric: "trapsSprung",      minPerRun: 1.0,  label: "Exec Ambush" },
  { from: "blink-exec",    to: "flask-sustain", metric: "blinkKills",       minPerRun: 8.0,  label: "+18% Thermos" },
  { from: "flask-sustain", to: "flow",          metric: "blinkKills",       minPerRun: 8.0,  label: "Adrenaline Sip" },
  { from: "qte-parry",     to: "blink-exec",    metric: "freeQteBlinks",    minPerRun: 1.0,  label: "Free QTE Blink" },
  { from: "qte-parry",     to: "expose",        metric: "qteCounters",      minPerRun: 1.0,  label: "Counter Shatter" },
  { from: "trap-auto",     to: "expose",        metric: "trapsSprung",      minPerRun: 1.0,  label: "Trap Expose" },
  { from: "backstab",      to: "flow",          metric: "backstabs",        minPerRun: 5.0,  label: "Shield Break" },
  { from: "backstab",      to: "flask-sustain", metric: "backstabs",        minPerRun: 5.0,  label: "+22% Thermos" },
  { from: "plunge",        to: "expose",        metric: "plungeCrits",      minPerRun: 2.0,  label: "Slam Expose" },
  { from: "flow",          to: "objective",     metric: "roomsCleared",     minPerRun: 4.0,  label: "+10% Obj Spd" },
  { from: "flow",          to: "slash-gun",     metric: "blinkKills",       minPerRun: 8.0,  label: "Speed/Crit" },
  { from: "flow",          to: "move-jump",     metric: "jumps",            minPerRun: 4.0,  label: "+6% Move Spd" },

  // Room loop + environmental storytelling
  { from: "room-enter",    to: "move-jump",     metric: "jumps",            minPerRun: 4.0,  label: "Start Play" },
  { from: "room-enter",    to: "deck-draw",     metric: "cardsDrawn",       minPerRun: 12.0, label: "Auto Draw 3" },
  { from: "room-enter",    to: "enemy-card",    metric: "enemyCardsFaced",  minPerRun: 4.0,  label: "Foe Draw" },
  { from: "room-enter",    to: "env-story",     metric: "roomsCleared",     minPerRun: 4.0,  label: "Rare Discovery" },
  { from: "deck-draw",     to: "fusion",        metric: "fusionsTriggered", minPerRun: 2.0,  label: "Tag/Trinity" },
  { from: "deck-draw",     to: "summon",        metric: "summonHits",       minPerRun: 2.0,  label: "Spawn Monster" },
  { from: "deck-draw",     to: "trap-auto",     metric: "trapsSprung",      minPerRun: 1.0,  label: "Set Trap" },
  { from: "fusion",        to: "blink-exec",    metric: "fusionsTriggered", minPerRun: 2.0,  label: "Synergy Buff" },
  { from: "enemy-card",    to: "objective",     metric: "enemyCardsFaced",  minPerRun: 4.0,  label: "Counter Twist" },
  { from: "objective",     to: "room-clear",    metric: "roomsCleared",     minPerRun: 4.0,  label: "Obj Clear" },
  { from: "room-clear",    to: "env-story",     metric: "roomsCleared",     minPerRun: 4.0,  label: "Calm Inspect" },
  { from: "env-story",     to: "flask-sustain", metric: "roomsCleared",     minPerRun: 4.0,  label: "+35% Thermos" },
  { from: "env-story",     to: "enemy-codex",   metric: "roomsCleared",     minPerRun: 4.0,  label: "Book Context" },
  { from: "room-clear",    to: "door-exit",     metric: "doorsTraversed",   minPerRun: 6.0,  label: "Doors Open" },
  { from: "door-exit",     to: "room-enter",    metric: "doorsTraversed",   minPerRun: 6.0,  label: "Next Chamber" },

  // Run loop + Codex mastery
  { from: "room-clear",    to: "tech-tree",     metric: "techUnlocks",      minPerRun: 2.0,  label: "Skill Pt" },
  { from: "room-clear",    to: "shop-forge",    metric: "shopBuys",         minPerRun: 1.0,  label: "+Gold Spend" },
  { from: "room-clear",    to: "gear-inv",      metric: "gearDropped",      minPerRun: 2.0,  label: "Loot Drop" },
  { from: "room-clear",    to: "enemy-codex",   metric: "blinkKills",       minPerRun: 8.0,  label: "Seen/Slain Log" },
  { from: "enemy-codex",   to: "slash-gun",     metric: "blinkKills",       minPerRun: 8.0,  label: "+4%/+8% Edge" },
  { from: "enemy-codex",   to: "hero-unlocks",  metric: "floorsDescended",  minPerRun: 1.0,  label: "Story Lore" },
  { from: "tech-tree",     to: "blink-exec",    metric: "techUnlocks",      minPerRun: 2.0,  label: "Branch Power" },
  { from: "shop-forge",    to: "gear-inv",      metric: "forgeUpgrades",    minPerRun: 0.5,  label: "Auto-Eq/+1..5" },
  { from: "gear-inv",      to: "boss-portal",   metric: "gearEquipped",     minPerRun: 1.5,  label: "Power Scale" },
  { from: "door-exit",     to: "boss-portal",   metric: "floorsDescended",  minPerRun: 1.0,  label: "F1..F10 Portal" },

  // Meta loop
  { from: "boss-portal",   to: "deck-presets",  metric: "strategistDefeats",minPerRun: 0.15, label: "Victory/Learn" },
  { from: "boss-portal",   to: "hero-unlocks",  metric: "floorsDescended",  minPerRun: 1.0,  label: "Story Unlock" },
  { from: "deck-presets",  to: "room-enter",    metric: "cardsDrawn",       minPerRun: 12.0, label: "Next Run Deck" },
  { from: "hero-unlocks",  to: "room-enter",    metric: "doorsTraversed",   minPerRun: 6.0,  label: "New Runner Kit" },
  { from: "env-story",     to: "gear-inv",      metric: "treasuresClaimed", minPerRun: 1.0,  label: "Relic +4G" },
];

const IMMERSION_ANCHORS = {
  "move-jump":     { loreChapter: "Ch. 19/21", signifier: "Supported steel catwalks, outdoor planters & 10-floor architecture", pattern: "movement" },
  "slash-gun":     { loreChapter: "Ch. 1/17",  signifier: "Hand-socketed pack-iron, lineman wrench & conduit staff", pattern: "combat-input" },
  "summon":        { loreChapter: "Ch. 13",    signifier: "M-09 Moth hovering with bent rotor & warm amber belly ring", pattern: "companion" },
  "expose":        { loreChapter: "Ch. 15/21", signifier: "Weeping rust-red hydraulic oil & sparking copper seams", pattern: "telegraph" },
  "blink-exec":    { loreChapter: "Ch. 21",    signifier: "Lightning-rod subspace snap into cracked machine chassis", pattern: "signature" },
  "flow":          { loreChapter: "Ch. 18",    signifier: "Blade combo pips, speed boost & heartbeat battle music", pattern: "momentum" },
  "flask-sustain": { loreChapter: "Ch. 15",    signifier: "Blue-taped Salvage Thermos inline HUD gauge & emergency auto-sip", pattern: "sustain" },
  "qte-parry":     { loreChapter: "Ch. 21",    signifier: "Counterable dive/dash telegraph & Floor 2 Boss Blink duel", pattern: "parry" },
  "barrel-hazard": { loreChapter: "Ch. 15",    signifier: "Pressurized fuel drums: safe ARM fuse vs instant lethal blast", pattern: "risk-reward" },
  "trap-auto":     { loreChapter: "Ch. 17",    signifier: "Relay ambush coils triggering automatic expose marks", pattern: "tactical" },
  "backstab":      { loreChapter: "Ch. 15",    signifier: "Flanking Bastion Loader riot shields for 1.55x shatter", pattern: "positioning" },
  "plunge":        { loreChapter: "Ch. 19",    signifier: "Aerial dive slam off elevated Boston trusses & catwalks", pattern: "verticality" },
  "room-enter":    { loreChapter: "Ch. 19/23", signifier: "Indoor/outdoor North facade, floor stencil & unique tile glaze", pattern: "space" },
  "deck-draw":     { loreChapter: "Ch. 4",     signifier: "Wetware Deck cards activating summons, traps & passive buffs", pattern: "loadout" },
  "enemy-card":    { loreChapter: "Ch. 21",    signifier: "Steward counter-directives twisting each chamber rule", pattern: "duel" },
  "fusion":        { loreChapter: "Ch. 4",     signifier: "Tag & trinity synergies supercharging Blink executes", pattern: "synergy" },
  "env-story":     { loreChapter: "Pro–Epi",   signifier: "30 rare chapter artifacts with dwell barks & Field Insight", pattern: "narrative" },
  "objective":     { loreChapter: "Ch. 11/19", signifier: "KOTH, relay beacons, HVT & vault holds matching Boston lore", pattern: "pacing" },
  "room-clear":    { loreChapter: "Ch. 17",    signifier: "Emerald door unlock, loot deferral & momentum med-cells", pattern: "reward" },
  "door-exit":     { loreChapter: "Ch. 19/23", signifier: "Green Line turnstiles, relay gates & crimson->emerald doors", pattern: "routing" },
  "tech-tree":     { loreChapter: "Ch. 4/17",  signifier: "3-branch wetware skill tree with hybrid synergy badges", pattern: "progression" },
  "shop-forge":    { loreChapter: "Ch. 17",    signifier: "Salvage cart & Arthur's relay workbench with maple-seed jar", pattern: "economy" },
  "gear-inv":      { loreChapter: "Ch. 3/18",  signifier: "Archetype tradeoffs & Lexi's cookie-tin relics", pattern: "build" },
  "enemy-codex":   { loreChapter: "Ch. 1–25",  signifier: "3-tier Machine Field Codex granting +4%/+8% tactical damage", pattern: "mastery" },
  "boss-portal":   { loreChapter: "Ch. 25",    signifier: "F1..F10 wardens climbing to Steward gimbal dome conservatory", pattern: "climax" },
  "deck-presets":  { loreChapter: "Ch. 4",     signifier: "Weekly Season & Eternal Vault saved deck builds", pattern: "meta-build" },
  "hero-unlocks":  { loreChapter: "Ch. 2/5/25",signifier: "Story unlocks: Marcy -> Lexi -> Arthur -> Dr. Miller", pattern: "meta-arc" },
};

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

  const byId = new Map();
  for (const n of NODES) byId.set(n.id, n);

  const inDeg = new Map();
  const outDeg = new Map();
  const domainSummary = {};
  for (const d of Object.keys(DOMAIN_META)) domainSummary[d] = { nodes: 0, inbound: 0, outbound: 0, crossDomain: 0 };
  for (const n of NODES) {
    inDeg.set(n.id, 0);
    outDeg.set(n.id, 0);
    if (domainSummary[n.domain]) domainSummary[n.domain].nodes += 1;
  }

  const weightedEdges = EDGES.map((e) => {
    const raw = Number(totals[e.metric] || 0);
    const perRun = runs > 0 ? Number((raw / runs).toFixed(2)) : 0;
    const ratio = runs > 0 ? clamp(perRun / Math.max(0.01, e.minPerRun), 0, 1.5) : 0.75;
    let status = "healthy";
    if (runs > 0) {
      if (raw === 0) status = "dead";
      else if (ratio < 0.72) status = "underused";
    }
    const fn = byId.get(e.from);
    const tn = byId.get(e.to);
    inDeg.set(e.to, (inDeg.get(e.to) || 0) + 1);
    outDeg.set(e.from, (outDeg.get(e.from) || 0) + 1);
    const cross = Boolean(fn && tn && fn.domain !== tn.domain);
    if (fn && domainSummary[fn.domain]) {
      domainSummary[fn.domain].outbound += 1;
      if (cross) domainSummary[fn.domain].crossDomain += 1;
    }
    if (tn && domainSummary[tn.domain]) {
      domainSummary[tn.domain].inbound += 1;
      if (cross) domainSummary[tn.domain].crossDomain += 1;
    }
    return { ...e, crossDomain: cross, total: raw, perRun, ratio: Number(ratio.toFixed(2)), status };
  });

  const orphanNodes = NODES.filter((n) => (inDeg.get(n.id) || 0) === 0 || (outDeg.get(n.id) || 0) === 0).map((n) => n.id);
  const crossDomainEdgeCount = weightedEdges.filter((e) => e.crossDomain).length;
  const crossDomainPct = weightedEdges.length ? Math.round((crossDomainEdgeCount / weightedEdges.length) * 100) : 0;

  const deadEdges = weightedEdges.filter((e) => e.status === "dead");
  const underusedEdges = weightedEdges.filter((e) => e.status === "underused");

  const anchoredNodes = Object.keys(IMMERSION_ANCHORS).filter((id) => byId.has(id));
  const immersionCoverage = {
    anchoredCount: anchoredNodes.length,
    totalNodes: NODES.length,
    coveragePct: NODES.length ? Math.round((anchoredNodes.length / NODES.length) * 100) : 0,
    anchors: IMMERSION_ANCHORS,
  };

  // 8 Fun & System Alignment Sub-Scores (0..100)
  const loopClosure = Math.round(scc.coverage * 100);
  const mechanicActivation = runs > 0
    ? Math.round((weightedEdges.reduce((a, e) => a + clamp(e.perRun / e.minPerRun, 0, 1), 0) / weightedEdges.length) * 100)
    : 75;
  const feedbackBalance = runs > 0
    ? Math.round(clamp(
        (clamp((totals.fusionsTriggered || 0) / Math.max(1, runs * 2), 0, 1) * 0.30 +
         clamp((totals.trapsSprung || 0) / Math.max(1, runs * 1.2), 0, 1) * 0.25 +
         clamp((totals.summonHits || 0) / Math.max(1, runs * 3), 0, 1) * 0.25 +
         clamp((totals.enemyCardsFaced || 0) / Math.max(1, runs * 4), 0, 1) * 0.20) * 100, 0, 100))
    : 75;

  let buildDiversity = 75;
  if (runs > 0) {
    const heroCounts = Object.values(snapshot.byHero || {}).map((h) => h.runs || 0).filter((n) => n > 0);
    const presetCounts = Object.values(snapshot.byPreset || {}).map((p) => p.runs || 0).filter((n) => n > 0);
    const heroBalance = heroCounts.length >= 4 ? Math.min(...heroCounts) / Math.max(...heroCounts) : 0.4;
    const presetBalance = presetCounts.length >= 4 ? Math.min(...presetCounts) / Math.max(...presetCounts) : 0.4;
    buildDiversity = Math.round(clamp((heroBalance * 0.5 + presetBalance * 0.5) * 100, 0, 100));
  }

  let tensionAndCurve = 75;
  if (runs > 0 && snapshot.byDanger) {
    const rates = [0, 1, 2, 3, 4, 5].map((d) => (snapshot.byDanger[`D${d}`] ? snapshot.byDanger[`D${d}`].winRatePct : 0));
    const d0 = rates[0], d5 = rates[5];
    let inversions = 0;
    for (let i = 0; i < 5; i += 1) {
      if (rates[i + 1] > rates[i] + 6) inversions += 1;
    }
    const spanOk = d0 >= 55 && d5 <= 45 && d0 > d5 + 15;
    tensionAndCurve = Math.round(clamp((spanOk ? 100 : 72) - inversions * 18, 0, 100));
  }

  let economyTightness = 80;
  if (runs > 0) {
    const ag = Number(snapshot.avgGoldEarned || 0);
    if (ag >= 450 && ag <= 2200) economyTightness = 100;
    else if (ag > 2200 && ag <= 2600) economyTightness = 78;
    else if (ag > 2600) economyTightness = 50;
    else economyTightness = Math.round(clamp((ag / 450) * 90, 0, 90));
  }

  let zeroFriction = 100;
  if (runs > 0) {
    const slPen = Math.min(60, (snapshot.softlocks || 0) * 20);
    const escPen = snapshot.room1EscapeRatePct < 100 ? (100 - snapshot.room1EscapeRatePct) * 2 : 0;
    const spPen = (snapshot.shopPersistentFailures || 0) * 15;
    const toPen = Math.min(20, Math.max(0, ((snapshot.timeouts || 0) / Math.max(1, runs)) - 0.35) * 40);
    zeroFriction = Math.round(clamp(100 - slPen - escPen - spPen - toPen, 0, 100));
  }

  const orphanScore = orphanNodes.length === 0 ? 100 : Math.max(0, 100 - orphanNodes.length * 15);
  const bridgeScore = clamp(Math.round((crossDomainPct / 50) * 100), 0, 100);
  const systemAlignment = Math.round(
    loopClosure * 0.30 +
    immersionCoverage.coveragePct * 0.30 +
    orphanScore * 0.25 +
    bridgeScore * 0.15
  );

  const subScores = {
    loopClosure,
    mechanicActivation,
    feedbackBalance,
    buildDiversity,
    tensionAndCurve,
    economyTightness,
    zeroFriction,
    systemAlignment,
  };

  const funScore = Math.round(
    loopClosure * 0.12 +
    mechanicActivation * 0.14 +
    feedbackBalance * 0.14 +
    buildDiversity * 0.13 +
    tensionAndCurve * 0.14 +
    economyTightness * 0.09 +
    zeroFriction * 0.13 +
    systemAlignment * 0.11
  );

  const bottlenecks = [];
  for (const e of deadEdges) {
    bottlenecks.push({ severity: "critical", title: `Dead Edge: ${e.from} -> ${e.to}`, hint: `Metric '${e.metric}' fired 0 times. Wire trigger or lower gate threshold.` });
  }
  for (const id of orphanNodes) {
    bottlenecks.push({ severity: "critical", title: `Unlinked Node: ${id}`, hint: "Connect inbound and outbound edges into the main closed loop." });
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
    bottlenecks.push({ severity: "ok", title: `All ${EDGES.length} Loops Firing & ${crossDomainEdgeCount} Cross-Domain Links Aligned`, hint: `${NODES.length}/${NODES.length} nodes anchored to The End of Us lore.` });
  }

  return {
    version: "v12",
    hasTelemetry: runs > 0,
    totalRuns: runs,
    funScore,
    verdict: funScore >= 85 && deadEdges.length === 0 && orphanNodes.length === 0 ? "FUN-READY" : "NEEDS TUNING",
    scc,
    nodeCount: NODES.length,
    edgeCount: EDGES.length,
    deadEdgeCount: deadEdges.length,
    underusedEdgeCount: underusedEdges.length,
    subScores,
    immersionCoverage,
    domainMeta: DOMAIN_META,
    domainSummary,
    linkAudit: {
      orphanNodes,
      crossDomainEdgeCount,
      crossDomainPct,
    },
    bottlenecks,
    nodes: NODES,
    edges: weightedEdges,
    byDanger: (snapshot && snapshot.byDanger) || {},
    byPreset: (snapshot && snapshot.byPreset) || {},
  };
}

module.exports = { DOMAIN_META, NODES, EDGES, analyzeLoopGraph, computeTarjanSCC };
