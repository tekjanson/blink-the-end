(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachInputGamepad = function attachInputGamepad(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  function pollGamepad(now) {
    let navDir = 0, lrDir = 0, mx = 0, my = 0, ax = 0, ay = 0, aimActive = false, anyStickActive = false;
    let anyA = false, anyB = false, anyX = false, anyY = false, anyLbBtn = false, anyRbBtn = false, anyLtBtn = false, anyRtBtn = false, anyStart = false, anySelect = false;
    const allPads = [];
    let gotDirectPocketPad = false;
    if (window.PocketPad && typeof window.PocketPad.getStateJson === "function") {
      try {
        const rawStr = window.PocketPad.getStateJson() || "";
        if (rawStr) {
          gotDirectPocketPad = true;
          if (rawStr !== A.lastPadJson) {
            A.lastPadJson = rawStr;
            const raw = JSON.parse(rawStr);
            if (raw && raw.connected) {
              if (typeof raw.events === "number" && raw.events > A.lastPadEventCount) {
                A.lastPadEventCount = raw.events;
                if (raw.events > 0) A.padInputSeen = true;
              }
              const rawBtns = Array.isArray(raw.buttons) ? raw.buttons : [];
              for (let bi = 0; bi < 16; bi += 1) {
                const v = Boolean(rawBtns[bi]);
                const nb = A.cachedDirectNormBtns[bi];
                nb.pressed = v;
                nb.touched = v;
                nb.value = v ? 1 : 0;
              }
              const rawAxes = Array.isArray(raw.axes) ? raw.axes : [];
              A.cachedDirectNormAxes[0] = rawAxes[0] || 0;
              A.cachedDirectNormAxes[1] = rawAxes[1] || 0;
              A.cachedDirectNormAxes[2] = rawAxes[2] || 0;
              A.cachedDirectNormAxes[3] = rawAxes[3] || 0;
              A.cachedDirectPad.connected = true;
            } else {
              A.cachedDirectPad.connected = false;
            }
          }
          if (A.cachedDirectPad.connected) allPads.push(A.cachedDirectPad);
        }
      } catch (e) {}
    }
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let anyWebPadConnected = false;
    for (let pi = 0; pi < pads.length; pi += 1) {
      const gp = pads[pi];
      if (!gp || !gp.connected) continue;
      if (gotDirectPocketPad && gp.id && String(gp.id).indexOf("PocketPad") >= 0) continue;
      anyWebPadConnected = true;
      allPads.push(gp);
    }
    A.padDirectConnected = Boolean(A.cachedDirectPad.connected) || anyWebPadConnected;
    const rawButtons = new Array(12).fill(false);
    const rawEdges = new Array(12).fill(false);
    for (let pi = 0; pi < allPads.length; pi += 1) {
      const gp = allPads[pi];
      const lx = gp.axes[0] || 0, ly = gp.axes[1] || 0, rx = gp.axes[2] || 0, ry = gp.axes[3] || 0;
      if (Math.hypot(lx, ly) > 0.25) anyStickActive = true;
      if (Math.abs(lx) > 0.18 && Math.abs(lx) > Math.abs(mx)) mx = lx;
      if (Math.abs(ly) > 0.18 && Math.abs(ly) > Math.abs(my)) my = ly;
      if (Math.hypot(rx, ry) > 0.28) { ax = rx; ay = ry; aimActive = true; }
      const b = gp.buttons;
      let dpadHit = false;
      if (b[14] && b[14].pressed) { mx = -1; lrDir = -1; dpadHit = true; }
      if (b[15] && b[15].pressed) { mx = 1; lrDir = 1; dpadHit = true; }
      if (b[12] && b[12].pressed) { my = -1; navDir = -1; dpadHit = true; }
      if (b[13] && b[13].pressed) { my = 1; navDir = 1; dpadHit = true; }
      if (!dpadHit && gp.axes.length >= 8) {
        const hx = gp.axes[6] || 0, hy = gp.axes[7] || 0;
        if (hx < -0.45) { mx = -1; lrDir = -1; } else if (hx > 0.45) { mx = 1; lrDir = 1; }
        if (hy < -0.45) { my = -1; navDir = -1; } else if (hy > 0.45) { my = 1; navDir = 1; }
      }
      if (Math.abs(lx) > 0.45 && lrDir === 0) lrDir = lx > 0 ? 1 : -1;
      if (Math.abs(ly) > 0.45 && navDir === 0) navDir = ly > 0 ? 1 : -1;
      for (let bi = 0; bi < 12; bi += 1) {
        if (b[bi] && b[bi].pressed) rawButtons[bi] = true;
      }
      if (b[0] && b[0].pressed) anyA = true; if (b[1] && b[1].pressed) anyB = true;
      if (b[2] && b[2].pressed) anyX = true; if (b[3] && b[3].pressed) anyY = true;
      if (b[4] && b[4].pressed) anyLbBtn = true; if (b[5] && b[5].pressed) anyRbBtn = true;
      if (b[6] && b[6].pressed) anyLtBtn = true; if (b[7] && b[7].pressed) anyRtBtn = true;
      if (b[8] && b[8].pressed) anySelect = true; if (b[9] && b[9].pressed) anyStart = true;
    }
    for (let bi = 0; bi < 12; bi += 1) {
      rawEdges[bi] = rawButtons[bi] && !A.gpState.prevRaw[bi];
      A.gpState.prevRaw[bi] = rawButtons[bi];
    }
    if (anyStickActive || navDir !== 0 || lrDir !== 0 || rawButtons.some(Boolean)) {
      A.padInputSeen = true;
    }
    const rny = navDir, rnx = lrDir; navDir = 0; lrDir = 0;
    if (rny !== 0) {
      if (A.gpState.navY !== rny) { navDir = rny; A.gpState.navY = rny; A.gpState.repY = 0; A.gpState.nextY = now + 240; }
      else if (now >= A.gpState.nextY) { navDir = rny; A.gpState.repY += 1; A.gpState.nextY = now + 145; }
    } else { A.gpState.navY = 0; A.gpState.repY = 0; }
    if (rnx !== 0) {
      if (A.gpState.navX !== rnx) { lrDir = rnx; A.gpState.navX = rnx; A.gpState.repX = 0; A.gpState.nextX = now + 240; }
      else if (now >= A.gpState.nextX) { lrDir = rnx; A.gpState.repX += 1; A.gpState.nextX = now + 145; }
    } else { A.gpState.navX = 0; A.gpState.repX = 0; }
    const edge = (down, key) => { const e = down && !A.gpState[key]; A.gpState[key] = down; return e; };
    const anyLb = anyLbBtn || anyRbBtn || anyLtBtn || anyRtBtn;
    return {
      mx, my, ax, ay, aimActive, anyStickActive,
      anyB, anyLb, anyX,
      rawButtons, rawEdges,
      acceptEdge: edge(anyA, "prevA"),
      backEdge: edge(anyB, "prevB"),
      xEdge: edge(anyX, "prevX"),
      invEdge: edge(anyY, "prevY"),
      lbEdge: edge(anyLbBtn, "prevLb"),
      rbEdge: edge(anyRbBtn, "prevRb"),
      pauseEdge: edge(anyStart, "prevStart"),
      ctrlEdge: edge(anySelect, "prevSelect"),
      navDir, lrDir,
    };
  }

    A.pollGamepad = pollGamepad;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
