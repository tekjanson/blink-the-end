(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachLayoutPrimitives = function attachLayoutPrimitives(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  function getDeckActions() {
    const g = A.engine.state;
    const isSeason = g.deckMode === "season";
    const list = [];
    if (A.btnDeckModeSeason) list.push({ id: "season", el: A.btnDeckModeSeason });
    if (A.btnDeckModeEternal) list.push({ id: "eternal", el: A.btnDeckModeEternal });
    if (!isSeason && A.deckPresetTabs) {
      const tabs = A.deckPresetTabs.querySelectorAll("button.bb-preset-tab");
      for (let i = 0; i < tabs.length; i += 1) {
        list.push({ id: "e" + String(i), idx: i, el: tabs[i] });
      }
    }
    if (isSeason && A.btnDeckPromote && g.progression.seasonDeck.length > 0) {
      list.push({ id: "promote", el: A.btnDeckPromote });
    }
    if (A.btnDeckSave) list.push({ id: "save", el: A.btnDeckSave });
    if (A.btnDeckClose) list.push({ id: "close", el: A.btnDeckClose });
    return list;
  }

  function syncGraphFocus() {
    if (A.btnGraphRefresh) A.btnGraphRefresh.classList.toggle("bb-sel", A.uiFocus.graphSel === 0);
    if (A.btnGraphClose) A.btnGraphClose.classList.toggle("bb-sel", A.uiFocus.graphSel === 1);
    const tab = A.uiFocus.graphMobileTab === "canvas" || A.uiFocus.graphMobileTab === "scores" ? A.uiFocus.graphMobileTab : "loops";
    const graphGridEl = A.graphOverlay ? A.graphOverlay.querySelector(".bb-graph-grid") : null;
    if (graphGridEl) {
      graphGridEl.classList.toggle("bb-graph-tab-loops", tab === "loops");
      graphGridEl.classList.toggle("bb-graph-tab-canvas", tab === "canvas");
      graphGridEl.classList.toggle("bb-graph-tab-scores", tab === "scores");
    }
    const activeTabBtn = tab === "scores" ? A.btnGraphTabScores : (tab === "canvas" ? A.btnGraphTabCanvas : A.btnGraphTabLoops);
    A.setMobileTab(activeTabBtn, [A.btnGraphTabLoops, A.btnGraphTabCanvas, A.btnGraphTabScores]);
  }

  A.cachedLayout = null;
  A.cachedSkyGrad = null;
  A.cachedSkyKey = "";
  A.modalClearedPhase = "";
  A.frozenBackdropPhase = "";
  A.invPreviewAccum = 0.05;
  A.lastPadJson = "";
  A.cachedDirectNormBtns = [];
  for (let _bi = 0; _bi < 16; _bi += 1) A.cachedDirectNormBtns.push({ pressed: false, touched: false, value: 0 });
  A.cachedDirectNormAxes = [0, 0, 0, 0];
  A.cachedDirectPad = { id: "PocketPad-Direct", connected: false, buttons: A.cachedDirectNormBtns, axes: A.cachedDirectNormAxes };
  A.lastShowTouch = null;
  A.lastCoachKey = "";
  A.lastAnyBleedReady = null;
  A.lastSkillPtsBadge = -1;
  A.lastHitBtnKey = "";
  A.lastJumpBtnKey = "";
  A.tintsWarmed = false;

  A.safeInsets = { top: 0, right: 0, bottom: 0, left: 0 };

  function readSafeInsetPx(prop) {
    try {
      const val = window.getComputedStyle(document.documentElement).getPropertyValue(prop);
      const n = parseFloat(val);
      if (Number.isFinite(n) && n > 0) return Math.min(90, Math.round(n));
    } catch (e) {}
    return 0;
  }

  // iOS Dynamic Island / notch: resolve env(safe-area-inset-*) through a real padding probe
  // (WebKit may return custom properties holding env() unresolved), then fall back to --bb-sa* vars.
  function readSafeInsets() {
    const probe = document.getElementById("bbSafeProbe");
    let pt = 0, pr = 0, pb = 0, pl = 0;
    if (probe) {
      try {
        const cs = window.getComputedStyle(probe);
        const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) && n > 0 ? Math.min(90, Math.round(n)) : 0; };
        pt = num(cs.paddingTop); pr = num(cs.paddingRight); pb = num(cs.paddingBottom); pl = num(cs.paddingLeft);
      } catch (e) {}
    }
    return {
      top: Math.max(pt, readSafeInsetPx("--bb-sat")),
      right: Math.max(pr, readSafeInsetPx("--bb-sar")),
      bottom: Math.max(pb, readSafeInsetPx("--bb-sab")),
      left: Math.max(pl, readSafeInsetPx("--bb-sal")),
    };
  }

  // Row 33: Screen orientation lock ("landscape" default, "portrait", or "auto")
  A.orientationPref = "landscape";
  A.stageRotated = "";
  A.rawViewW = 0;
  A.rawViewH = 0;
  try {
    const savedOrient = window.localStorage.getItem("bb.orientationPref.v1");
    if (savedOrient === "landscape" || savedOrient === "portrait" || savedOrient === "auto") {
      A.orientationPref = savedOrient;
    } else if (window.PocketDisplay && typeof window.PocketDisplay.getOrientation === "function") {
      const natO = String(window.PocketDisplay.getOrientation() || "").toLowerCase();
      if (natO === "landscape" || natO === "portrait" || natO === "auto") A.orientationPref = natO;
    }
  } catch (e) {}

  function syncOrientationLabels() {
    const lbl = "SCREEN: " + String(A.orientationPref || "landscape").toUpperCase();
    const b1 = document.getElementById("btnSettingsOrient");
    const b2 = document.getElementById("btnPauseOrient");
    if (b1) b1.textContent = lbl;
    if (b2) b2.textContent = lbl;
  }

  function applyOrientationPref() {
    const mode = (A.orientationPref === "portrait" || A.orientationPref === "auto") ? A.orientationPref : "landscape";
    if (window.PocketDisplay && typeof window.PocketDisplay.setOrientation === "function") {
      try { window.PocketDisplay.setOrientation(mode); } catch (e) {}
    } else if (window.screen && window.screen.orientation) {
      try {
        if (mode === "auto" && typeof window.screen.orientation.unlock === "function") {
          window.screen.orientation.unlock();
        } else if (typeof window.screen.orientation.lock === "function") {
          const p = window.screen.orientation.lock(mode);
          if (p && typeof p.catch === "function") p.catch(() => {});
        }
      } catch (e) {}
    }
    syncOrientationLabels();
  }

  function cycleOrientationPref() {
    A.orientationPref = A.orientationPref === "landscape" ? "portrait" : (A.orientationPref === "portrait" ? "auto" : "landscape");
    try { window.localStorage.setItem("bb.orientationPref.v1", A.orientationPref); } catch (e) {}
    applyOrientationPref();
    resize();
  }

  function toStagePoint(clientX, clientY) {
    if (A.stageRotated === "landscape") return { x: clientY, y: A.rawViewW - clientX };
    if (A.stageRotated === "portrait") return { x: A.rawViewH - clientY, y: clientX };
    const rect = A.canvas.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  function resize() {
    const vv = window.visualViewport;
    const rawW = Math.max(320, Math.floor((vv && vv.width) ? vv.width : (window.innerWidth || document.documentElement.clientWidth || 640)));
    const rawH = Math.max(240, Math.floor((vv && vv.height) ? vv.height : (window.innerHeight || document.documentElement.clientHeight || 480)));
    A.rawViewW = rawW;
    A.rawViewH = rawH;
    const isCoarsePhone = ((window.matchMedia && window.matchMedia("(pointer: coarse)").matches) || Boolean(A.touchSeen)) && Math.min(rawW, rawH) <= 520;
    let rot = "";
    if (!window.PocketDisplay && isCoarsePhone) {
      if (A.orientationPref === "landscape" && rawH > rawW * 1.15) rot = "landscape";
      else if (A.orientationPref === "portrait" && rawW > rawH * 1.15) rot = "portrait";
    }
    A.stageRotated = rot;
    if (rot) {
      A.viewW = rawH;
      A.viewH = rawW;
    } else {
      A.viewW = rawW;
      A.viewH = rawH;
    }
    const stageEl = A.canvas ? A.canvas.closest(".bb-stage") : null;
    document.documentElement.classList.toggle("bb-rot-landscape", rot === "landscape");
    document.documentElement.classList.toggle("bb-rot-portrait", rot === "portrait");
    if (stageEl) {
      stageEl.classList.toggle("bb-rot-landscape", rot === "landscape");
      stageEl.classList.toggle("bb-rot-portrait", rot === "portrait");
    }
    try {
      const rs = document.documentElement.style;
      rs.setProperty("--bb-stage-w", A.viewW + "px");
      rs.setProperty("--bb-stage-h", A.viewH + "px");
    } catch (e) {}
    const rawSa = readSafeInsets();
    if (rot === "landscape") {
      A.safeInsets = { top: rawSa.right, right: rawSa.bottom, bottom: rawSa.left, left: rawSa.top };
    } else if (rot === "portrait") {
      A.safeInsets = { top: rawSa.left, right: rawSa.top, bottom: rawSa.right, left: rawSa.bottom };
    } else {
      A.safeInsets = rawSa;
    }
    // Smart DPR cap: 1x only on low-res handheld apps (e.g. Retroid 640x480), crisp Retina <=2x elsewhere
    const isLowResHandheld = A.isStandaloneApp && A.viewW <= 680 && A.viewH <= 500;
    A.dpr = isLowResHandheld ? 1 : Math.min(2, window.devicePixelRatio || 1);
    A.canvas.width = Math.round(A.viewW * A.dpr);
    A.canvas.height = Math.round(A.viewH * A.dpr);
    A.canvas.style.width = `${A.viewW}px`;
    A.canvas.style.height = `${A.viewH}px`;
    if (A.ctx) {
      A.ctx.setTransform(A.dpr, 0, 0, A.dpr, 0, 0);
      // Resizing resets 2D state: restore high-quality smoothing so enlarged sprites never shimmer
      A.ctx.imageSmoothingEnabled = true;
      A.ctx.imageSmoothingQuality = "high";
    }
    A.cachedLayout = null;
    A.cachedSkyGrad = null;
    A.cachedSkyKey = "";
    A.modalClearedPhase = "";
    A.frozenBackdropPhase = "";
    syncOrientationLabels();
  }
  applyOrientationPref();

  function computeLayout(w, h) {
    const safeTop = A.safeInsets ? A.safeInsets.top : 0;
    const safeLeft = A.safeInsets ? A.safeInsets.left : 0;
    const safeRight = A.safeInsets ? A.safeInsets.right : 0;
    const safeSide = Math.max(safeLeft, safeRight);
    const safeBottom = A.safeInsets ? A.safeInsets.bottom : 0;
    if (A.cachedLayout && A.cachedLayout.w === w && A.cachedLayout.h === h && A.cachedLayout.safeTop === safeTop && A.cachedLayout.safeLeft === safeLeft && A.cachedLayout.safeRight === safeRight && A.cachedLayout.safeBottom === safeBottom) return A.cachedLayout;
    const isPortraitPhone = h > w * 1.15 && w < 760;
    const sc = isPortraitPhone ? Math.max(0.56, Math.min(0.76, w / 560)) : Math.min(w / 1280, h / 720);
    const compact = w < 760 || h < 520;
    const basePadX = Math.max(4, Math.round(w * 0.01));
    const padLeft = basePadX + safeLeft;
    const padRight = basePadX + safeRight;
    const padX = Math.max(padLeft, padRight);
    const padY = Math.max(4, Math.round(h * 0.01)) + safeTop;
    // Bottom-anchored canvas HUD (card hand, dialogue, director bars) clears the home indicator
    const padB = Math.max(4, Math.round(h * 0.01)) + safeBottom;
    // Row 30: sleek floating single-row HUD everywhere (Option A Portrait frames arena cleanly between HUD & touch tray)
    const hudRows = 1;
    const rowH = isPortraitPhone ? Math.max(40, Math.round(46 * sc)) : Math.max(compact ? 34 : 32, Math.round(40 * sc));
    const hudH = rowH;
    const playY0 = isPortraitPhone ? (padY + hudH + 6) : 0;
    const bottomTrayH = isPortraitPhone ? Math.max(150, Math.round(h * 0.24)) : 0;
    const playH = isPortraitPhone ? Math.max(260, h - playY0 - bottomTrayH) : h;
    const fXs = Math.max(10, Math.round(16 * sc));
    const fSm = Math.max(12, Math.round(20 * sc));
    const fMd = Math.max(15, Math.round(25 * sc));
    A.cachedLayout = {
      w, h, safeTop, safeLeft, safeRight, safeSide, safeBottom, sc, compact, isPortraitPhone, playY0, playH, bottomTrayH, padX, padLeft, padRight, padY, padB, hudRows, hudH, fXs, fSm, fMd,
      fontXs: `700 ${fXs}px ui-sans-serif, system-ui, sans-serif`,
      fontSm: `700 ${fSm}px ui-sans-serif, system-ui, sans-serif`,
      fontMd: `700 ${Math.min(fMd, Math.max(12, Math.round(w * 0.032)))}px ui-sans-serif, system-ui, sans-serif`,
      fontHud: `700 ${compact ? Math.max(9, fXs) : fXs}px ui-sans-serif, system-ui, sans-serif`,
      fontKill: `900 ${Math.max(9, Math.round(12 * sc))}px ui-sans-serif, system-ui, sans-serif`,
    };
    try {
      const rootStyle = document.documentElement.style;
      rootStyle.setProperty("--bb-hud-bottom", (padY + hudH) + "px");
      rootStyle.setProperty("--bb-hud-left", padLeft + "px");
      rootStyle.setProperty("--bb-hud-right", padRight + "px");
      rootStyle.setProperty("--bb-hud-pad-b", padB + "px");
      rootStyle.setProperty("--bb-play-y0", playY0 + "px");
      rootStyle.setProperty("--bb-bottom-tray-h", bottomTrayH + "px");
    } catch (e) {}
    return A.cachedLayout;
  }

  function clearEl(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  function makeRigIconCanvas(col, row) {
    const cv = document.createElement("canvas");
    cv.width = 112;
    cv.height = 112;
    cv.className = "bb-shop-icon-canvas";
    const ic = cv.getContext("2d");
    const rigImg = A.sprites.get("hero-rig-atlas");
    if (rigImg) {
      ic.drawImage(rigImg, col * 128, row * 128, 128, 128, 0, 0, 112, 112);
    }
    return cv;
  }

  function makeCardArtCanvas(col, row, sz = 88) {
    const cv = document.createElement("canvas");
    cv.width = sz;
    cv.height = sz;
    cv.className = "bb-card-art-canvas";
    const ic = cv.getContext("2d");
    const atlas = A.sprites.get("card-art-atlas");
    if (atlas && atlas.complete !== false && atlas.naturalWidth !== 0) {
      ic.drawImage(atlas, col * 128, row * 128, 128, 128, 0, 0, sz, sz);
    } else if (atlas && !atlas._bbDeckHook) {
      atlas._bbDeckHook = true;
      atlas.addEventListener("load", () => { if (A.engine && A.engine.state.phase === "deck" && A.syncDeckDom) A.syncDeckDom(); }, { once: true });
    } else if (!atlas && !A._bbDeckAtlasRetry) {
      A._bbDeckAtlasRetry = setTimeout(() => { A._bbDeckAtlasRetry = 0; if (A.engine && A.engine.state.phase === "deck" && A.syncDeckDom) A.syncDeckDom(); }, 250);
    }
    return cv;
  }

  function makeMeterCanvas(val) {
    const cv = document.createElement("canvas");
    cv.width = 180;
    cv.height = 12;
    const mc = cv.getContext("2d");
    mc.fillStyle = "#1e293b";
    mc.fillRect(0, 0, 180, 12);
    mc.fillStyle = val >= 80 ? "#34d399" : (val >= 60 ? "#facc15" : "#ef4444");
    mc.fillRect(0, 0, Math.round((Math.max(0, Math.min(100, val)) / 100) * 180), 12);
    return cv;
  }

  function rigIconCoordsForSlot(slot, gear) {
    if (slot === SLOT_SIDEARM) return [(gear ? gear.gunId : 0) % 4, 4];
    if (slot === SLOT_ARMOR) return [(gear ? gear.rarity : 0) % 4, 1];
    if (slot === SLOT_BOOTS) return [4 + ((gear ? gear.rarity : 0) % 4), 3];
    return [4 + ((gear ? gear.rarity : 0) % 4), 4];
  }

  function formatGearSummary(it) {
    if (!it) return "";
    const parts = [];
    if (it.slot === SLOT_SIDEARM) {
      const sd = SIDEARMS[it.gunId % 4];
      if (sd && sd.bladeEffect) parts.push(sd.bladeEffect);
      if (it.dmgPct) parts.push("+" + it.dmgPct + "% DMG");
      if (it.swingSpdPct) parts.push("+" + it.swingSpdPct + "% SPD");
      if (it.slashReachBonus) parts.push("+" + it.slashReachBonus + "px RNG");
      if (it.critPct && parts.length < 3) parts.push("+" + it.critPct + "% CRIT");
      return parts.slice(0, 3).join(" · ") || (sd ? sd.role : "BLADE CORE");
    }
    if (it.hpBonus) parts.push("+" + it.hpBonus + " HP");
    if (it.armorBonus) parts.push("+" + it.armorBonus + " ARM");
    if (it.dmgPct) parts.push("+" + it.dmgPct + "% DMG");
    if (it.critPct) parts.push("+" + it.critPct + "% CRIT");
    if (it.blinkRange) parts.push("+" + it.blinkRange + "px RNG");
    if (it.blinkCdPct) parts.push("-" + it.blinkCdPct + "% CD");
    if (it.spdPct) parts.push("+" + it.spdPct + "% SPD");
    if (it.lifesteal) parts.push("+" + it.lifesteal + "% LEECH");
    return parts.slice(0, 3).join(" · ") || (RARITY_NAMES[it.rarity] + " " + SLOT_NAMES[it.slot]);
  }

  A.SKILL_ICON_META = {
    reach:  { glyph: "⟫", cls: "bb-skill-ico" },
    bounce: { glyph: "↺", cls: "bb-skill-ico bb-skill-ico-pulse" },
    flow:   { glyph: "⚡", cls: "bb-skill-ico bb-skill-ico-zap" },
    reaper: { glyph: "☠", cls: "bb-skill-ico bb-skill-ico-drip" },
    wings:  { glyph: "⌃", cls: "bb-skill-ico" },
    meteor: { glyph: "☄", cls: "bb-skill-ico bb-skill-ico-drip" },
    gust:   { glyph: "≋", cls: "bb-skill-ico bb-skill-ico-zap" },
    crown:  { glyph: "♛", cls: "bb-skill-ico bb-skill-ico-pulse" },
    ammo:   { glyph: "◈", cls: "bb-skill-ico" },
    shield: { glyph: "🛡", cls: "bb-skill-ico bb-skill-ico-pulse" },
    turret: { glyph: "◎", cls: "bb-skill-ico bb-skill-ico-zap" },
    heart:  { glyph: "❤", cls: "bb-skill-ico bb-skill-ico-pulse" },
  };

  function renderProgStrip(container, unlockLevel) {
    if (!container || !MECHANIC_MILESTONES) return;
    clearEl(container);
    const ul = Math.max(0, Math.min(9, Math.floor(Number(unlockLevel) || 0)));
    const showMax = Math.min(MECHANIC_MILESTONES.length - 1, Math.max(6, ul + 2));
    for (let i = 0; i <= showMax; i += 1) {
      const ms = MECHANIC_MILESTONES[i];
      const done = i <= ul;
      const isNext = i === ul + 1;
      const cls = "bb-prog-chip " + (done ? "bb-prog-chip-done" : (isNext ? "bb-prog-chip-next" : "bb-prog-chip-lock"));
      const txt = done ? ("✓ " + ms.shortName) : (isNext ? ("→ F" + String(ms.bossFloor) + ": " + ms.shortName) : ("F" + String(ms.bossFloor) + " " + ms.shortName));
      container.appendChild(A.el("span", { className: cls, textContent: txt }));
    }
  }

  function tryOpenDeck(fallbackPhase) {
    if (A.engine.state.phase !== "title" && !A.engine.hasMechanic("deck")) {
      A.engine.setBanner("LOCKED — BEAT FLOOR 4 BOSS TO UNLOCK YOUR DECK!", 2.4);
      A.audio.play("hurt");
      if (fallbackPhase) A.engine.setPhase(fallbackPhase);
      return false;
    }
    A.engine.setPhase("deck");
    A.syncPhaseOverlays();
    return true;
  }

  function tryOpenTech(fallbackPhase) {
    if (!A.engine.hasMechanic("techForge")) {
      A.engine.setBanner("LOCKED — BEAT FLOOR 5 BOSS TO UNLOCK TECH TREE!", 2.4);
      A.audio.play("hurt");
      if (fallbackPhase) A.engine.setPhase(fallbackPhase);
      return false;
    }
    A.engine.setPhase("upgrade");
    A.syncPhaseOverlays();
    return true;
  }

  function gearRoleChips(it) {
    const out = [];
    if (!it) return out;
    if ((it.dmgPct || 0) >= 8 || (it.blinkRange || 0) >= 24) out.push(["EXEC", "bb-role-exec"]);
    if ((it.hpBonus || 0) >= 12 || (it.armorBonus || 0) >= 2 || (it.lifesteal || 0) >= 2) out.push(["TANK", "bb-role-tank"]);
    if ((it.blinkCdPct || 0) >= 8 || (it.spdPct || 0) >= 6) out.push(["FAST", "bb-role-fast"]);
    if ((it.critPct || 0) >= 6) out.push(["CRIT", "bb-role-crit"]);
    if (out.length === 0) out.push(["GEAR", ""]);
    return out.slice(0, 2);
  }

  function drawGlowOn(c, x, y, r, color, alpha) {
    const stamp = A.sprites.getGlowStamp(color);
    if (!stamp) return;
    c.globalAlpha = alpha;
    c.globalCompositeOperation = "lighter";
    c.drawImage(stamp, x - r, y - r, r * 2, r * 2);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
  }
  function drawRingOn(c, x, y, r, color, alpha, width) {
    if (alpha !== 1) c.globalAlpha = alpha;
    c.strokeStyle = color;
    c.lineWidth = width || 5;
    c.beginPath();
    c.arc(x, y, Math.max(1, r), 0, Math.PI * 2);
    c.stroke();
    if (alpha !== 1) c.globalAlpha = 1;
  }
  function drawDiscOn(c, x, y, r, color, alpha = 1) {
    if (alpha !== 1) c.globalAlpha = alpha;
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, Math.max(1, r), 0, Math.PI * 2);
    c.fill();
    if (alpha !== 1) c.globalAlpha = 1;
  }

  function drawRigPart(c, rigImg, col, row, x, y, sc, angDeg, flipX, piv, flash = false, alpha = 1) {
    if (!rigImg) return;
    const s = 128 * sc;
    c.save();
    c.globalAlpha = alpha;
    c.translate(x, y);
    if (flipX) c.scale(-1, 1);
    c.rotate((angDeg * Math.PI) / 180);
    c.drawImage(rigImg, col * 128, row * 128, 128, 128, -piv[0] * s, -piv[1] * s, s, s);
    if (flash) {
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = 0.55;
      c.fillStyle = "#ff785f";
      c.fillRect(-piv[0] * s * 0.6, -piv[1] * s * 0.6, s * 0.6, s * 0.6);
    }
    c.restore();
  }

  /* Visible Artistic Equipment & "Boundary of Growth" Visual Progression Helpers */
    A.getDeckActions = getDeckActions;
    A.syncGraphFocus = syncGraphFocus;
    A.resize = resize;
    A.toStagePoint = toStagePoint;
    A.applyOrientationPref = applyOrientationPref;
    A.cycleOrientationPref = cycleOrientationPref;
    A.syncOrientationLabels = syncOrientationLabels;
    A.computeLayout = computeLayout;
    A.clearEl = clearEl;
    A.makeRigIconCanvas = makeRigIconCanvas;
    A.makeCardArtCanvas = makeCardArtCanvas;
    A.makeMeterCanvas = makeMeterCanvas;
    A.rigIconCoordsForSlot = rigIconCoordsForSlot;
    A.formatGearSummary = formatGearSummary;
    A.renderProgStrip = renderProgStrip;
    A.tryOpenDeck = tryOpenDeck;
    A.tryOpenTech = tryOpenTech;
    A.gearRoleChips = gearRoleChips;
    A.drawGlowOn = drawGlowOn;
    A.drawRingOn = drawRingOn;
    A.drawDiscOn = drawDiscOn;
    A.drawRigPart = drawRigPart;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
