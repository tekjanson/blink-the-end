(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachUiGraph = function attachUiGraph(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  A.GRAPH_NODE_DOCS = {
    "move-jump": "Move, jump, and stay airborne. Air attacks and dodging enemy shockwaves both feed your combat loop.",
    "slash-gun": "Your 3-tier charged slash and auto-emitter soften targets and mark enemies EXPOSED.",
    "summon": "Drafted summon cards fight alongside you and apply EXPOSED marks automatically.",
    "expose": "Weakened enemies glow EXPOSED — follow up with Blink for a massive 2.6x execute burst.",
    "blink-exec": "Blink strikes through EXPOSED foes for 2.6x damage, resets cooldown on kills, and sparks FLOW.",
    "flow": "Chaining Blink kills builds FLOW momentum, boosting move speed, attack speed, crit, and objective speed.",
    "qte-parry": "Jump or counter enemy telegraph attacks to earn a free QTE Blink and shatter armor.",
    "trap-auto": "Auto-trap cards drop ambush hazards during combat that stun and EXPOSED-mark enemies.",
    "backstab": "Blinking behind shielded enemies breaks their guard and triggers bonus FLOW momentum.",
    "plunge": "Attacking while falling slams the arena floor, exposing nearby foes for an instant Blink.",
    "room-enter": "Each chamber starts combat, deals 3 cards from your deck, and draws the enemy's counter-card.",
    "deck-draw": "At room start, 3 cards draw automatically to activate weapons, summons, traps, and buffs.",
    "fusion": "Matching card tags or trinities fuse into stronger synergies that supercharge Blink executes.",
    "enemy-card": "Enemies play their own duel card each room, adding hazards or twists to the objective.",
    "objective": "Clear the room goal — survive, eliminate, or hold ground — faster when FLOW is active.",
    "room-clear": "Clearing a room awards gold, skill points, loot drops, and unlocks the chamber exits.",
    "door-exit": "Pick a chamber door after clearing to route toward shrines, shops, forges, or the boss portal.",
    "tech-tree": "Spend skill points across 3 branches (12 upgrades) to reshape Blink and combat power.",
    "shop-forge": "Spend gold to buy gear upgrades, auto-equip better slots, or forge items from +1 to +5.",
    "gear-inv": "Equip weapons, cores, and charms to scale HP, damage, speed, and visible hero gear growth.",
    "boss-portal": "Descend floors F1–F10 to face each warden & The Steward AI, unlocking runners and deck presets.",
    "deck-presets": "Save custom Season and Eternal decks between runs to shape your next climb from Room 1.",
    "flask-sustain": "Salvage Thermos charges from stylish kills, backstabs, crates, and vignettes — tap [R]/Flask or auto-sip at <=25% HP.",
    "barrel-hazard": "Fuel drums spawn randomly: interact [A]/ARM for a safe 2s fuse, or slash them directly for a lethal blast.",
    "env-story": "30 rare End of Us artifacts across Prologue–Epilogue trigger dwell barks, +35% Thermos, +4G, and +4 Mastery XP.",
    "enemy-codex": "Machine Field Codex tracks Seen/Slain tiers across 10 foes, unlocking 3 lore cards and +4%/+8% tactical damage.",
    "hero-unlocks": "Story-driven unlocks: start as Marcy, then meet Lexi (Ch. 2), Arthur (Ch. 5), and Dr. Miller (Summit).",
  };
  A.DOMAIN_COLORS = {
    combat: "#38bdf8",
    sustain: "#34d399",
    world: "#f97316",
    progression: "#fbbf24",
    narrative: "#d99b52",
    meta: "#c084fc",
  };

  // WebView 74 safe shape grammar renderer for distinct system roles
  function drawNodeShapePath(gc, shape, cx, cy, w, h) {
    const hw = w * 0.5, hh = h * 0.5;
    if (shape === "diamond") {
      gc.beginPath();
      gc.moveTo(cx, cy - hh - 4);
      gc.lineTo(cx + hw + 6, cy);
      gc.lineTo(cx, cy + hh + 4);
      gc.lineTo(cx - hw - 6, cy);
      gc.closePath();
    } else if (shape === "hex") {
      const cut = Math.min(18, hw * 0.34);
      gc.beginPath();
      gc.moveTo(cx - hw + cut, cy - hh);
      gc.lineTo(cx + hw - cut, cy - hh);
      gc.lineTo(cx + hw, cy);
      gc.lineTo(cx + hw - cut, cy + hh);
      gc.lineTo(cx - hw + cut, cy + hh);
      gc.lineTo(cx - hw, cy);
      gc.closePath();
    } else if (shape === "octagon") {
      const c = 10;
      gc.beginPath();
      gc.moveTo(cx - hw + c, cy - hh);
      gc.lineTo(cx + hw - c, cy - hh);
      gc.lineTo(cx + hw, cy - hh + c);
      gc.lineTo(cx + hw, cy + hh - c);
      gc.lineTo(cx + hw - c, cy + hh);
      gc.lineTo(cx - hw + c, cy + hh);
      gc.lineTo(cx - hw, cy + hh - c);
      gc.lineTo(cx - hw, cy - hh + c);
      gc.closePath();
    } else if (shape === "shield") {
      gc.beginPath();
      gc.moveTo(cx - hw, cy - hh);
      gc.lineTo(cx + hw, cy - hh);
      gc.lineTo(cx + hw, cy + hh * 0.15);
      gc.lineTo(cx, cy + hh + 5);
      gc.lineTo(cx - hw, cy + hh * 0.15);
      gc.closePath();
    } else if (shape === "triangle") {
      gc.beginPath();
      gc.moveTo(cx, cy - hh - 5);
      gc.lineTo(cx + hw + 4, cy + hh + 2);
      gc.lineTo(cx - hw - 4, cy + hh + 2);
      gc.closePath();
    } else if (shape === "star") {
      const nPts = 6;
      gc.beginPath();
      for (let i = 0; i < nPts * 2; i += 1) {
        const ang = (i * Math.PI) / nPts - Math.PI * 0.5;
        const rx = i % 2 === 0 ? hw + 6 : hw - 6;
        const ry = i % 2 === 0 ? hh + 6 : hh - 4;
        const px = cx + Math.cos(ang) * rx;
        const py = cy + Math.sin(ang) * ry;
        if (i === 0) gc.moveTo(px, py);
        else gc.lineTo(px, py);
      }
      gc.closePath();
    } else {
      A.drawRoundedRectPath(gc, cx - hw, cy - hh, w, h, Math.min(18, hh));
    }
  }
  A.GRAPH_TIER_META = [
    ["micro", "MICRO LOOP — Seconds"],
    ["room", "ROOM DUEL LOOP — 30–60s"],
    ["run", "RUN LOOP — 10–15 min"],
    ["meta", "META LOOP — Between Runs"],
  ];
  A.selectedGraphNodeId = "blink-exec";

  function getNodeWorstStatus(nodeId, edges) {
    let status = "healthy";
    for (let i = 0; i < (edges || []).length; i += 1) {
      const e = edges[i];
      if (e.from !== nodeId && e.to !== nodeId) continue;
      if (e.status === "dead") return "dead";
      if (e.status === "underused") status = "underused";
    }
    return status;
  }

  function getOrderedGraphNodes(data) {
    const nodes = (data && data.nodes) || [];
    const out = [];
    for (let t = 0; t < A.GRAPH_TIER_META.length; t += 1) {
      const tier = A.GRAPH_TIER_META[t][0];
      for (let i = 0; i < nodes.length; i += 1) {
        if (nodes[i].tier === tier) out.push(nodes[i]);
      }
    }
    return out;
  }

  function renderGraphNodeList(data) {
    if (!A.graphNodeList || !data) return;
    A.clearEl(A.graphNodeList);
    const nodes = data.nodes || [];
    const edges = data.edges || [];
    for (let t = 0; t < A.GRAPH_TIER_META.length; t += 1) {
      const [tier, title] = A.GRAPH_TIER_META[t];
      const tierNodes = nodes.filter((n) => n.tier === tier);
      if (tierNodes.length === 0) continue;
      const chipWrap = A.el("div", { className: "bb-graph-node-chips" });
      for (let i = 0; i < tierNodes.length; i += 1) {
        const n = tierNodes[i];
        const st = getNodeWorstStatus(n.id, edges);
        const chip = A.el("button", {
          type: "button",
          className: `bb-graph-node-chip bb-tier-${tier}${n.id === A.selectedGraphNodeId ? " bb-graph-node-active" : ""}`,
          "data-node-id": n.id,
        }, [
          A.el("span", { className: `bb-graph-dot bb-dot-${st}` }),
          A.el("span", { textContent: (n.symbol ? (n.symbol + " ") : "") + n.label }),
        ]);
        chip.addEventListener("click", () => {
          selectGraphNode(n.id);
        });
        chipWrap.appendChild(chip);
      }
      A.graphNodeList.appendChild(A.el("div", { className: "bb-graph-tier-group" }, [
        A.el("div", { className: `bb-graph-tier-hdr bb-tier-${tier}`, textContent: title }),
        chipWrap,
      ]));
    }
  }

  function renderGraphNodeDetail(data) {
    if (!A.graphNodeDetail || !data) return;
    const nodes = data.nodes || [];
    const edges = data.edges || [];
    const byId = new Map();
    for (let i = 0; i < nodes.length; i += 1) byId.set(nodes[i].id, nodes[i]);
    const node = byId.get(A.selectedGraphNodeId) || nodes[0];
    if (!node) return;
    A.selectedGraphNodeId = node.id;
    const st = getNodeWorstStatus(node.id, edges);
    if (A.graphDetailTier) {
      A.graphDetailTier.textContent = node.tier.toUpperCase();
      A.graphDetailTier.className = `bb-graph-tier-pill bb-tier-${node.tier}`;
    }
    const incomingEdges = edges.filter((e) => e.to === node.id);
    const outgoingEdges = edges.filter((e) => e.from === node.id);
    if (A.graphDetailTitle) {
      A.graphDetailTitle.textContent = (node.symbol ? (node.symbol + " ") : "") + node.label;
    }
    if (A.graphDetailStatus) {
      A.graphDetailStatus.textContent = `${(node.domain || node.tier).toUpperCase()} · ${incomingEdges.length} IN · ${outgoingEdges.length} OUT · ${st.toUpperCase()}`;
      A.graphDetailStatus.className = `bb-graph-status-pill bb-status-${st}`;
    }
    if (A.graphDetailDesc) {
      const baseDesc = A.GRAPH_NODE_DOCS[node.id] || "Part of the interlocking Blink the End gameplay loop.";
      const anchor = data.immersionCoverage && data.immersionCoverage.anchors && data.immersionCoverage.anchors[node.id];
      A.graphDetailDesc.textContent = anchor
        ? `${baseDesc} [${anchor.loreChapter}: ${anchor.signifier}]`
        : baseDesc;
    }
    const buildEdgeChips = (container, list, isIncoming) => {
      if (!container) return;
      A.clearEl(container);
      if (list.length === 0) {
        container.appendChild(A.el("span", { className: "bb-graph-links-lbl", textContent: "NONE" }));
        return;
      }
      for (let i = 0; i < list.length; i += 1) {
        const edge = list[i];
        const targetId = isIncoming ? edge.from : edge.to;
        const targetNode = byId.get(targetId);
        const label = `${isIncoming ? "\u2190 " : ""}${targetNode ? targetNode.label : targetId}${edge.label ? ` (${edge.label})` : ""}${isIncoming ? "" : " \u2192"}`;
        const btn = A.el("button", {
          type: "button",
          className: `bb-graph-edge-chip bb-edge-${edge.status || "healthy"}`,
          "data-node-id": targetId,
          textContent: label,
        });
        btn.addEventListener("click", () => {
          selectGraphNode(targetId);
        });
        container.appendChild(btn);
      }
    };
    buildEdgeChips(A.graphDetailIn, edges.filter((e) => e.to === node.id), true);
    buildEdgeChips(A.graphDetailOut, edges.filter((e) => e.from === node.id), false);
  }

  function selectGraphNode(nodeId) {
    if (!A.lastGraphData) {
      A.selectedGraphNodeId = nodeId;
      return;
    }
    const found = (A.lastGraphData.nodes || []).some((n) => n.id === nodeId);
    if (!found) return;
    A.selectedGraphNodeId = nodeId;
    if (A.graphNodeList) {
      const chips = A.graphNodeList.querySelectorAll(".bb-graph-node-chip");
      for (let i = 0; i < chips.length; i += 1) {
        const isAct = chips[i].getAttribute("data-node-id") === nodeId;
        chips[i].classList.toggle("bb-graph-node-active", isAct);
        if (isAct) A.ensureVisible(chips[i]);
      }
    }
    renderGraphNodeDetail(A.lastGraphData);
    drawLoopGraphCanvas(A.lastGraphData);
  }

  function drawLoopGraphCanvas(data) {
    if (!A.graphCanvas || !data) return;
    const gc = A.graphCanvas.getContext("2d");
    const gw = A.graphCanvas.width, gh = A.graphCanvas.height;
    gc.fillStyle = "#060a16";
    gc.fillRect(0, 0, gw, gh);

    // Tier horizontal bands
    const bands = [
      ["MICRO LOOP (Seconds)", 0.02, 0.36, "rgba(56,189,248,0.06)"],
      ["ROOM DUEL LOOP (30-60s)", 0.38, 0.27, "rgba(249,115,22,0.06)"],
      ["RUN LOOP (10-15m)", 0.67, 0.17, "rgba(52,211,153,0.06)"],
      ["META LOOP (Deck Presets)", 0.85, 0.13, "rgba(250,204,21,0.06)"],
    ];
    gc.font = "800 14px ui-sans-serif, system-ui, sans-serif";
    gc.textAlign = "left";
    gc.textBaseline = "top";
    for (const [lbl, fy, fh, bg] of bands) {
      gc.fillStyle = bg;
      gc.fillRect(14, fy * gh, gw - 28, fh * gh);
      gc.fillStyle = "rgba(148,163,184,0.75)";
      gc.fillText(lbl, 24, fy * gh + 8);
    }

    const byId = new Map();
    for (const n of data.nodes || []) byId.set(n.id, n);
    const activeId = A.selectedGraphNodeId;
    const connected = new Set();
    if (activeId) connected.add(activeId);
    for (const e of data.edges || []) {
      if (e.from === activeId || e.to === activeId) {
        connected.add(e.from);
        connected.add(e.to);
      }
    }

    // Directed weighted edges (dim unrelated edges so the focused loop pops clearly)
    const activeEdgeLabels = [];
    for (const e of data.edges || []) {
      const a = byId.get(e.from), b = byId.get(e.to);
      if (!a || !b) continue;
      const isRel = !activeId || e.from === activeId || e.to === activeId;
      const x1 = a.x * gw, y1 = a.y * gh, x2 = b.x * gw, y2 = b.y * gh;
      const col = e.status === "dead" ? "#ef4444" : (e.status === "underused" ? "#facc15" : "#34d399");
      gc.strokeStyle = col;
      gc.globalAlpha = isRel ? 0.96 : 0.16;
      gc.lineWidth = isRel ? 3.5 : Math.max(1.2, Math.min(2.6, (e.ratio || 0.75) * 1.8));
      gc.beginPath();
      const mx = (x1 + x2) * 0.5, my = (y1 + y2) * 0.5 + (y1 === y2 ? -24 : 0);
      gc.moveTo(x1, y1);
      gc.quadraticCurveTo(mx, my, x2, y2);
      gc.stroke();
      // Arrowhead near target
      const ang = Math.atan2(y2 - my, x2 - mx);
      const ax = x2 - Math.cos(ang) * 32, ay = y2 - Math.sin(ang) * 22;
      gc.fillStyle = col;
      gc.beginPath();
      gc.moveTo(ax, ay);
      gc.lineTo(ax - Math.cos(ang - 0.5) * 11, ay - Math.sin(ang - 0.5) * 11);
      gc.lineTo(ax - Math.cos(ang + 0.5) * 11, ay - Math.sin(ang + 0.5) * 11);
      gc.closePath();
      gc.fill();
      if (isRel && activeId && e.label) {
        const lx = 0.25 * x1 + 0.5 * mx + 0.25 * x2;
        const ly = 0.25 * y1 + 0.5 * my + 0.25 * y2;
        activeEdgeLabels.push({ x: lx, y: ly, label: e.label, col });
      }
    }
    gc.globalAlpha = 1;

    // Nodes with domain-specific shape & symbol grammar (WebView 74 safe!)
    gc.textAlign = "center";
    gc.textBaseline = "middle";
    for (const n of data.nodes || []) {
      const nx = n.x * gw, ny = n.y * gh;
      const isSel = n.id === activeId;
      const isConn = !activeId || connected.has(n.id);
      const bw = isSel ? 132 : 118;
      const bh = isSel ? 40 : 34;
      const bc = (A.DOMAIN_COLORS && A.DOMAIN_COLORS[n.domain]) || (n.tier === "micro" ? "#38bdf8" : (n.tier === "room" ? "#f97316" : (n.tier === "run" ? "#34d399" : "#facc15")));
      gc.globalAlpha = isConn ? 1 : 0.62;
      gc.fillStyle = isSel ? "#2c220a" : "#0f172a";
      drawNodeShapePath(gc, n.shape || "pill", nx, ny, bw, bh);
      gc.fill();
      gc.strokeStyle = isSel ? "#facc15" : bc;
      gc.lineWidth = isSel ? 3.5 : 2;
      gc.stroke();
      gc.fillStyle = isSel ? "#fef08a" : "#f8fafc";
      gc.font = isSel ? "900 11.5px ui-sans-serif, system-ui, sans-serif" : "700 11px ui-sans-serif, system-ui, sans-serif";
      const lbl = (n.symbol ? (n.symbol + " ") : "") + n.label;
      gc.fillText(lbl, nx, n.shape === "triangle" ? ny + 4 : ny);
    }
    gc.globalAlpha = 1;

    // Edge pill labels for the active selected node
    gc.font = "800 12px ui-sans-serif, system-ui, sans-serif";
    for (let i = 0; i < activeEdgeLabels.length; i += 1) {
      const elbl = activeEdgeLabels[i];
      const tw = gc.measureText(elbl.label).width + 12;
      gc.fillStyle = "rgba(6, 10, 22, 0.92)";
      A.drawRoundedRectPath(gc, elbl.x - tw * 0.5, elbl.y - 10, tw, 20, 5);
      gc.fill();
      gc.strokeStyle = elbl.col;
      gc.lineWidth = 1.5;
      gc.stroke();
      gc.fillStyle = "#f8fafc";
      gc.fillText(elbl.label, elbl.x, elbl.y);
    }
  }

  A.lastGraphData = null;
  function syncGraphDom() {
    A.syncGraphFocus();
    if (A.lastGraphData) {
      renderGraphNodeList(A.lastGraphData);
      renderGraphNodeDetail(A.lastGraphData);
      drawLoopGraphCanvas(A.lastGraphData);
    }
    A.apiFetch("./api/loop-graph").then((r) => (r.ok ? r.json() : null)).then((data) => {
      if (!data) return;
      A.lastGraphData = data;
      A.graphFunBadge.textContent = `FUN SCORE: ${data.funScore} / 100  (${data.verdict})`;
      A.graphFunBadge.classList.toggle("bb-fun-warn", data.funScore < 85 || data.deadEdgeCount > 0);
      renderGraphNodeList(data);
      renderGraphNodeDetail(data);
      drawLoopGraphCanvas(data);

      A.clearEl(A.graphSubScores);
      const labels = [
        ["loopClosure", "Loop Closure"],
        ["systemAlignment", "System Alignment"],
        ["mechanicActivation", "Mechanics"],
        ["feedbackBalance", "Duel Balance"],
        ["buildDiversity", "Build Diversity"],
        ["tensionAndCurve", "Tension Curve"],
        ["economyTightness", "Economy"],
        ["zeroFriction", "Zero Friction"],
      ];
      for (const [k, lbl] of labels) {
        const val = (data.subScores && data.subScores[k]) || 0;
        A.graphSubScores.appendChild(A.el("div", { className: "bb-subscore-row" }, [
          A.el("span", { textContent: lbl }),
          A.makeMeterCanvas(val),
          A.el("span", { className: val >= 80 ? "bb-c-green" : (val >= 60 ? "bb-txt-rar-3" : "bb-c-red"), textContent: `${val}%` }),
        ]));
      }

      A.clearEl(A.graphBottlenecks);
      for (const bn of data.bottlenecks || []) {
        A.graphBottlenecks.appendChild(A.el("div", { className: `bb-bn-item bb-bn-${bn.severity}` }, [
          A.el("div", { className: "bb-bn-title", textContent: bn.title }),
          A.el("div", { className: "bb-bn-hint", textContent: bn.hint }),
        ]));
      }
    }).catch(() => {});
  }

    A.getNodeWorstStatus = getNodeWorstStatus;
    A.getOrderedGraphNodes = getOrderedGraphNodes;
    A.renderGraphNodeList = renderGraphNodeList;
    A.renderGraphNodeDetail = renderGraphNodeDetail;
    A.selectGraphNode = selectGraphNode;
    A.drawLoopGraphCanvas = drawLoopGraphCanvas;
    A.syncGraphDom = syncGraphDom;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
