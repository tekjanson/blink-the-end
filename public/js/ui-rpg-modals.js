(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachUiRpgModals = function attachUiRpgModals(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  const fmtSigned = (n, sfx) => { const v = Math.round(Number(n) || 0); return (v >= 0 ? "+" : "") + String(v) + (sfx || ""); };
  const cleanStatCopy = (s) => String(s || "").replace(/\+\s*-/g, "-").replace(/-\s*-/g, "+")
    .replace(/([+-]?\d+)\s*px\s+BLK\s*RNG/gi, "$1 Blink Range").replace(/([+-]?\d+)\s*px\s+(?:REACH|RNG|RCH)/gi, "$1 Reach")
    .replace(/(\d+)\s*→\s*(\d+)\s*px/gi, "$1 → $2").replace(/([+-]?\d+)\s*px\b/gi, "$1")
    .replace(/\bFLOW\s*x(\d+)/gi, "Flow $1x").replace(/\bEHP\b/g, "Toughness").replace(/\bDR\b/g, "Armor")
    .replace(/\bRNG\b/g, "Range").replace(/\bSPD\b/g, "Speed")
    .replace(/Obj>=50%\/P2/gi, "Halfway / Boss Phase 2").replace(/Foe\s*<140px/gi, "Close Foe");
  function sanitizeStatPills(pills) {
    if (!Array.isArray(pills)) return [];
    for (const p of pills) { if (p && p.textContent) p.textContent = cleanStatCopy(p.textContent); if (p && p.title) p.title = cleanStatCopy(p.title); }
    return pills;
  }
  function formatCleanGearSummary(it) {
    if (!it) return "";
    const parts = [];
    if (it.slot === SLOT_SIDEARM) {
      const sd = SIDEARMS[it.gunId % 4];
      if (sd && sd.bladeEffect) parts.push(sd.bladeEffect);
      if (it.dmgPct) parts.push(fmtSigned(it.dmgPct, "% DMG"));
      if (it.swingSpdPct) parts.push(fmtSigned(it.swingSpdPct, "% Swing"));
      if (it.slashReachBonus) parts.push(fmtSigned(it.slashReachBonus, " Reach"));
      if (it.critPct && parts.length < 3) parts.push(fmtSigned(it.critPct, "% Crit"));
      return parts.slice(0, 3).join(" · ") || (sd ? sd.role : "BLADE CORE");
    }
    const pairs = [[it.hpBonus, " HP"], [it.armorBonus, " Armor"], [it.dmgPct, "% DMG"], [it.critPct, "% Crit"], [it.blinkRange, " Blink Reach"], [it.blinkCdPct ? -Math.abs(it.blinkCdPct) : 0, "% Blink CD"], [it.spdPct, "% Move"], [it.lifesteal, "% Leech"]];
    for (const [val, lbl] of pairs) if (val) parts.push(fmtSigned(val, lbl));
    return parts.slice(0, 3).join(" · ") || (RARITY_NAMES[it.rarity] + " " + SLOT_NAMES[it.slot]);
  }
  function formatCleanGearDiff(it, eq) {
    const parts = []; if (!it) return parts;
    const cur = eq || {};
    const specs = [["DMG", "dmgPct", "%", 1], ["Swing", "swingSpdPct", "%", 1], ["Reach", "slashReachBonus", "", 1], ["HP", "hpBonus", "", 1], ["Armor", "armorBonus", "", 1], ["Crit", "critPct", "%", 1], ["Speed", "spdPct", "%", 1], ["Blink Reach", "blinkRange", "", 1], ["Blink CD", "blinkCdPct", "%", -1], ["Leech", "lifesteal", "%", 1]];
    for (const [lbl, k, sfx, sign] of specs) {
      const d = Math.round(((Number(it[k]) || 0) - (Number(cur[k]) || 0)) * sign);
      if (d !== 0) parts.push(fmtSigned(d, sfx) + " " + lbl);
    }
    return parts;
  }
  const getModalInputMode = () => (A.isTouchUiActive && A.isTouchUiActive()) ? "touch" : (A.padDirectConnected ? "pad" : "kb");
  function makeShopTonicSvg(sl) {
    const ns = "http://www.w3.org/2000/svg";
    const mk = (tag, attrs) => { const e = document.createElementNS(ns, tag); for (const k in attrs) e.setAttribute(k, String(attrs[k])); return e; };
    const svg = mk("svg", { viewBox: "0 0 64 64", width: 64, height: 64, class: "bb-shop-tonic-svg", "aria-hidden": "true" });
    if (sl.kind === 1) {
      [["rect", { x: 10, y: 18, width: 44, height: 34, rx: 7, fill: "#1e293b", stroke: "#d4a95a", "stroke-width": 2.6 }], ["path", { d: "M23 18v-4a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v4", fill: "none", stroke: "#e2be74", "stroke-width": 2.6, "stroke-linecap": "round" }], ["rect", { x: 15, y: 23, width: 34, height: 24, rx: 4, fill: "#7f1d1d", stroke: "#f87171", "stroke-width": 1.2 }], ["rect", { x: 29, y: 27, width: 6, height: 16, rx: 1.5, fill: "#fef3c7" }], ["rect", { x: 24, y: 32, width: 16, height: 6, rx: 1.5, fill: "#fef3c7" }]].forEach(([t, a]) => svg.appendChild(mk(t, a)));
    } else {
      const lo = String(sl.label || "").toLowerCase(), isOil = /whetstone|oil|blade/.test(lo), isVolt = /blink|volt|arc|capacitor/.test(lo);
      const fill = isOil ? "#d97706" : (isVolt ? "#0284c7" : "#059669"), glow = isOil ? "#fde68a" : (isVolt ? "#7dd3fc" : "#6ee7b7");
      [["rect", { x: 25, y: 8, width: 14, height: 6, rx: 2, fill: "#b48a46", stroke: "#fef3c7", "stroke-width": 1.2 }], ["path", { d: "M27 14v8L15 41a9 9 0 0 0 7.8 13.5h18.4A9 9 0 0 0 49 41L37 22v-8Z", fill: "#131b2c", stroke: "#d4a95a", "stroke-width": 2.4, "stroke-linejoin": "round" }], ["path", { d: "M19 37.5h26l3.2 5.4A6.5 6.5 0 0 1 42.5 52H21.5a6.5 6.5 0 0 1-5.7-9.1Z", fill, opacity: "0.92" }], ["path", { d: "M22 39.5h20", stroke: glow, "stroke-width": 1.8, "stroke-linecap": "round" }], ["path", { d: isOil ? "M32 25l3.5 7-3.5 3.5L28.5 32Z" : (isVolt ? "M34 25l-6 9h5l-3 9 7-10h-5Z" : "M32 26a5 5 0 1 0 0.1 0Z"), fill: "#fef3c7" }]].forEach(([t, a]) => svg.appendChild(mk(t, a)));
    }
    return A.el("div", { className: "bb-shop-svg-badge" }, [svg]);
  }
  function applyHeroPortrait(imgEl, hd) {
    if (!imgEl || !hd) return;
    const fb = A.sprites.getUrl(hd.spriteKey), primary = hd.id === "rift-assassin" ? "./assets/portrait-marcy-hd.png" : fb;
    if (imgEl.dataset.bbPrimarySrc === primary) return;
    imgEl.dataset.bbPrimarySrc = primary; imgEl.dataset.bbFallbackUsed = "0";
    imgEl.onerror = () => { if (imgEl.dataset.bbFallbackUsed === "1") return; imgEl.dataset.bbFallbackUsed = "1"; imgEl.src = fb; };
    imgEl.src = primary;
  }

  function syncTitleDom() {
    const g = A.engine.state;
    const hd = HEROES[g.heroIdx];
    const isUnlocked = !A.engine.isHeroUnlocked || A.engine.isHeroUnlocked(g.heroIdx);
    const season = getSeasonInfo();
    const prog = g.progression;
    const stageInfo = COMPLEXITY_STAGES[Math.min(COMPLEXITY_STAGES.length - 1, Math.max(0, g.complexityTier || 0))];
    applyHeroPortrait(A.titleHeroImg, hd);
    A.titleHeroImg.classList.toggle("bb-hero-locked", !isUnlocked);
    const lockBadge = document.getElementById("titleHeroLockBadge");
    if (lockBadge) lockBadge.classList.toggle("hidden", isUnlocked);
    if (A.titleHeroGlow) A.titleHeroGlow.className = "bb-hero-glow bb-hero-glow-" + String(g.heroIdx % 4);
    const cleanTitleHero = hd.name.indexOf(" (") >= 0 ? hd.name.split(" (")[1].replace(")", "") : hd.name;
    A.titleHeroName.textContent = isUnlocked ? cleanTitleHero : ("LOCKED · " + cleanTitleHero);
    A.titleHeroName.className = `bb-hero-name bb-txt-rar-${g.heroIdx === 0 ? 1 : (g.heroIdx === 3 ? 3 : (g.heroIdx === 2 ? 2 : 0))}`;
    A.titleHeroStats.textContent = `HP ${hd.hp}  |  Speed ${hd.speed}  |  Armor ${hd.armor}`;
    const setupImg = document.getElementById("setupHeroImg"), setupName = document.getElementById("setupHeroName");
    if (setupImg) { applyHeroPortrait(setupImg, hd); setupImg.classList.toggle("bb-hero-locked", !isUnlocked); }
    if (setupName) setupName.textContent = isUnlocked ? hd.name : ("LOCKED · " + hd.name);
    const sh = document.getElementById("setupStatHp"), ss = document.getElementById("setupStatSpd"), sa = document.getElementById("setupStatArm");
    if (sh) sh.textContent = "HP " + hd.hp; if (ss) ss.textContent = "Speed " + hd.speed; if (sa) sa.textContent = "Armor " + hd.armor;
    if (A.btnStartRun) { A.btnStartRun.textContent = isUnlocked ? "START GAME" : "LOCKED RUNNER"; A.btnStartRun.classList.toggle("bb-btn-locked", !isUnlocked); }
    const bcs = document.getElementById("btnCharStart");
    if (bcs) { bcs.textContent = isUnlocked ? "START GAME" : "LOCKED"; bcs.classList.toggle("bb-btn-locked", !isUnlocked); }
    if (A.titleHeroKit) A.titleHeroKit.textContent = hd.kitSummary || "";
    if (A.titleHeroTrait) {
      const tGlyph = hd.traitIcon === "dagger" ? "🗡" : (hd.traitIcon === "shield" ? "🛡" : (hd.traitIcon === "bolt" ? "⚡" : "✨"));
      A.titleHeroTrait.textContent = tGlyph + " " + (hd.traitName || "") + ": " + (hd.traitDesc || "");
    }
    if (A.titleSeasonBadge) {
      const ul = A.engine.getEffectiveUnlockLevel();
      if (g.deckMode === "eternal") {
        const ed = prog.eternalDecks[prog.activeEternalIdx] || prog.eternalDecks[0];
        A.titleSeasonBadge.textContent = `ETERNAL VAULT · ALL MOVES UNLOCKED · ${ed ? ed.name.toUpperCase() : "DECK"}`;
      } else {
        A.titleSeasonBadge.textContent = `PER-RUN UNLOCKS · START F1 BLADE · WEEK BEST F${prog.highestBossCleared || 0} · DECK ${prog.seasonDeck.length}/9`;
      }
    }
    if (A.titleProgStrip) A.renderProgStrip(A.titleProgStrip, A.engine.getEffectiveUnlockLevel());
    if (A.btnTitleDeck) {
      const deckLbl = A.btnTitleDeck.querySelector(".bb-more-lbl");
      if (deckLbl) deckLbl.textContent = "DECKS [K]";
      else A.btnTitleDeck.textContent = "DECKS & ETERNAL [K]";
      A.btnTitleDeck.classList.remove("bb-menu-locked");
    }
    if (A.btnCycleMode) {
      const mTxt = g.deckMode === "eternal" ? "ETERNAL (All)" : "SEASON (Per Run)";
      const lm = document.getElementById("lblCycleMode");
      if (lm) lm.textContent = mTxt; else A.btnCycleMode.textContent = "< " + mTxt + " >";
    }
    if (A.titleHeroTrait) {
      const tOk = A.engine.hasHeroTrait();
      A.titleHeroTrait.textContent = tOk
        ? `${hd.traitName}: ${hd.traitDesc}`
        : `${hd.traitName} [BASE STATS — BEAT F1 BOSS TO UNLOCK]`;
    }
    A.syncWeeklyResetLabels();
    A.syncPlayerProfileButton();
    const shortHero = hd.name.split(" (")[1] ? hd.name.split(" (")[1].replace(")", "") : hd.name;
    if (A.titleQuickTag) A.titleQuickTag.textContent = `${g.deckMode === "eternal" ? "ETERNAL" : "SEASON"} · D${g.danger}`;
    const abilEl = document.getElementById("titleHeroAbilities");
    if (abilEl) {
      if (!isUnlocked && hd.unlockMeta) {
        abilEl.textContent = "LOCKED: " + hd.unlockMeta.hint;
      } else {
        const mv = (hd.kitSummary || "").replace(/MOVE:\s*/i, "").replace(/ATK:\s*/i, "").replace(/\s*•\s*/g, " · ");
        const tOk = A.engine.hasHeroTrait();
        abilEl.textContent = `${mv}${tOk ? ` — ${hd.traitName}` : ""}`;
      }
    }
    const unlEl = document.getElementById("titleHeroUnlocks");
    if (unlEl) {
      const ul = A.engine.getEffectiveUnlockLevel();
      if (g.deckMode === "eternal") {
        unlEl.textContent = `UNLOCKED: ALL 9 MOVES (ETERNAL)`;
      } else {
        const msList = MECHANIC_MILESTONES || [];
        const names = msList.slice(0, Math.min(msList.length, ul + 1)).map((m) => m.shortName);
        const nxt = msList[ul + 1];
        const tail = nxt ? ` · Next Floor ${nxt.bossFloor}: ${nxt.name}` : " · ALL UNLOCKED";
        unlEl.textContent = `UNLOCKED (${names.length}/${msList.length || 9}): ${names.join(" · ")}${tail}`;
      }
    }
    const dotsWrap = document.getElementById("titleHeroDots");
    if (dotsWrap) {
      const dots = dotsWrap.querySelectorAll(".bb-hero-dot");
      for (let di = 0; di < dots.length; di += 1) {
        const act = di === g.heroIdx;
        const dUnl = !A.engine.isHeroUnlocked || A.engine.isHeroUnlocked(di);
        dots[di].classList.toggle("bb-hero-dot-active", act);
        dots[di].classList.toggle("bb-hero-dot-locked", !dUnl);
        dots[di].setAttribute("aria-current", act ? "true" : "false");
      }
    }
    const lh = document.getElementById("lblCycleHero"), ld = document.getElementById("lblCycleDanger");
    if (lh) lh.textContent = isUnlocked ? shortHero : (shortHero + " (LOCKED)");
    else A.btnCycleHero.textContent = `< Hero: ${shortHero} >`;
    if (ld) ld.textContent = `D${g.danger} (${Math.round(DANGER_HP[g.danger] * 100)}%)`;
    else A.btnCycleDanger.textContent = `< Danger D${g.danger} (${Math.round(DANGER_HP[g.danger] * 100)}%) >`;
    if (A.btnResumeRun && A.loadSavedRun) {
      const saved = A.loadSavedRun();
      if (saved) {
        const sHero = HEROES[saved.heroIdx || 0] || HEROES[0], sShort = sHero.name.split(" (")[1] ? sHero.name.split(" (")[1].replace(")", "") : sHero.name;
        A.btnResumeRun.textContent = `RESUME RUN  (F${saved.floorNum || 1} · ${sShort} · ${saved.resumeAsFloorRetry ? "RETRY FLOOR" : `${Math.round(saved.hp || 0)} HP`})`;
        A.btnResumeRun.classList.remove("hidden");
      } else A.btnResumeRun.classList.add("hidden");
    }
    const titleButtons = A.getTitleButtons();
    if (g.menuSel < 0 || g.menuSel >= titleButtons.length) g.menuSel = 0;
    titleButtons.forEach((b, i) => b.classList.toggle("bb-sel", i === g.menuSel));
    A.ensureVisible(titleButtons[g.menuSel]);
    if (A.titleHint) {
      const rem = Math.max(0, Math.ceil(A.AUTO_DEMO_IDLE_SEC - (g.titleIdleT || 0)));
      const mode = getModalInputMode();
      A.titleHint.textContent = mode === "pad"
        ? `PAD | D-Pad/Stick: Move | A: Select | L/R: Cycle | Demo ${rem}s`
        : (mode === "touch" ? `TAP TO PLAY · Auto-Demo ${rem}s` : `WASD / Arrows: Navigate · Enter: Select · Auto-Demo ${rem}s`);
    }
  }

  function syncInventoryDom() {
    const g = A.engine.state;
    const st = A.engine.getDerivedStats();
    const hero = HEROES[g.heroIdx] || HEROES[0];
    const confirmDrop = g.bag[g.invSel] && g.bag[g.invSel].uid === g.discardPending && g.discardUntil > Date.now();
    // Row 121: Selling happens strictly inside the Merchant Shop counter, never inside the Gear Bag.
    const action = !g.merchantOnly ? "SALVAGE" : confirmDrop ? "CONFIRM" : "DISCARD";
    A.btnInvSalvage.textContent = action + " [X]";
    A.btnInvSalvage.setAttribute("aria-label", action + " selected item");
    A.invTitle.textContent = `GEAR & STATS  |  ${g.gold}G  |  ${hero.name}`;
    A.clearEl(A.invStatsGrid);
    const slashDmgVal = Math.round(A.engine.getSlashDmg());
    const swingRateVal = (1 / Math.max(0.08, A.engine.getSlashCooldown())).toFixed(1);
    const slashReachVal = A.engine.getSlashReach();
    const chgWord = st.blinkMaxCharges === 1 ? "Charge" : "Charges";
    const pillars = [
      { cls: "bb-pillar-0", ico: "⚡", lbl: "Execute", val: `${st.execDmg} Finish`, sub: `${st.execMult}x Blink · Lv ${st.blinkLvl}`, pct: Math.min(100, Math.round(st.execDmg / 3)) },
      { cls: "bb-pillar-1", ico: "❤", lbl: "Vitality", val: `${st.ehp} Toughness`, sub: `${st.hp}/${st.maxHp} HP · ${st.drPct}% Armor`, pct: Math.min(100, Math.round(st.ehp / 3)) },
      { cls: "bb-pillar-2", ico: "💨", lbl: "Agility", val: `${st.blinkCd}s · ${st.blinkMaxCharges} ${chgWord}`, sub: `Range ${st.blinkRange} · Speed ${st.speed}`, pct: Math.min(100, Math.round(100 - st.blinkCd * 32)) },
      { cls: "bb-pillar-3", ico: "⚔", lbl: "Blade", val: `${slashDmgVal} DMG · ${swingRateVal}/s`, sub: `L${st.bladeLvl || 1} · Reach ${slashReachVal} · ${st.critPct}% Crit`, pct: Math.min(100, Math.round(slashDmgVal * 1.4)) },
    ];
    for (const pl of pillars) {
      A.invStatsGrid.appendChild(A.el("div", { className: "bb-pillar-card " + pl.cls }, [
        A.el("div", { className: "bb-pillar-head" }, [
          A.el("span", { textContent: pl.ico + " " + pl.lbl }),
          A.el("span", { textContent: st.roomShield > 0 && pl.lbl === "Vitality" ? `+${st.roomShield} Shield` : "" }),
        ]),
        A.el("div", { className: "bb-pillar-val", textContent: pl.val }),
        A.makeMeterCanvas(pl.pct),
        A.el("div", { className: "bb-pillar-sub", textContent: pl.sub }),
      ]));
    }
    if (A.invTraitBar) {
      const tGlyph = hero.traitIcon === "dagger" ? "🗡" : (hero.traitIcon === "shield" ? "🛡" : (hero.traitIcon === "bolt" ? "⚡" : "✨"));
      A.invTraitBar.textContent = cleanStatCopy(tGlyph + " " + hero.name.toUpperCase() + " — " + (hero.traitName || "") + ": " + (hero.traitDesc || ""));
    }

    A.clearEl(A.invEquippedList);
    for (let s = 0; s < 4; s += 1) {
      const it = g.equipped[s];
      const rar = it ? it.rarity : 0;
      const nm = it ? `${it.name}${it.upgradeLvl > 0 ? ` +${it.upgradeLvl}` : ""}` : `${SLOT_NAMES[s]}: —`;
      const statPills = (it && A.makeGearStatPills) ? sanitizeStatPills(A.makeGearStatPills(it, null, 4)) : [];
      const stickerEl = (it && A.makeGearStickerEl) ? A.makeGearStickerEl(it, "") : null;
      A.invEquippedList.appendChild(A.el("div", { className: `bb-eq-card bb-rar-${rar}` }, [
        A.el("div", { className: "bb-eq-visual-row" }, [
          stickerEl,
          A.el("div", { className: "bb-eq-meta" }, [
            A.el("div", { className: `bb-eq-name bb-txt-rar-${rar}`, textContent: nm }),
            A.el("div", { className: "bb-stat-pills" }, statPills),
          ]),
        ].filter(Boolean)),
      ]));
    }

    const invMode = getModalInputMode();
    const isTouchInv = invMode === "touch";
    const isPadInv = invMode === "pad";
    if (A.btnInvEquip) A.btnInvEquip.textContent = isTouchInv ? "EQUIP" : (isPadInv ? "EQUIP [A]" : "EQUIP [E]");
    if (A.btnInvClose) A.btnInvClose.textContent = isTouchInv ? "CLOSE" : (isPadInv ? "CLOSE [B]" : "CLOSE [ESC]");
    A.btnInvSalvage.textContent = action + (isTouchInv ? "" : " [X]");
    A.invBagHeader.textContent = `BACKPACK (${g.bag.length}/${BAG_SIZE}) — ${isTouchInv ? "TAP" : "CLICK"} TO COMPARE / EQUIP`;
    const invFooterHintEl = (typeof document !== "undefined" && document.getElementById) ? document.getElementById("invFooterHint") : null;
    if (invFooterHintEl) {
      const discardTxt = g.merchantOnly ? (isTouchInv ? "Tap Discard (sell at Shop)" : "X: Discard (sell at Shop)") : (isTouchInv ? "Tap Salvage for Gold" : "X: Salvage for Gold");
      invFooterHintEl.textContent = isTouchInv
        ? `Tap: Select / Equip  ·  ${discardTxt}`
        : (isPadInv ? `D-Pad: Select  ·  [A]: Equip / Swap  ·  ${discardTxt}  ·  [B]: Close` : `Arrows / Click: Select  ·  E: Equip  ·  ${discardTxt}  ·  Esc: Close`);
    }
    if (A.btnInvTabBag) A.btnInvTabBag.textContent = `BACKPACK (${g.bag.length}/${BAG_SIZE})`;
    const invGridEl = A.inventoryOverlay ? A.inventoryOverlay.querySelector(".bb-inv-grid") : null;
    if (invGridEl) {
      invGridEl.classList.toggle("bb-inv-tab-hero", A.uiFocus.invMobileTab !== "bag");
      invGridEl.classList.toggle("bb-inv-tab-bag", A.uiFocus.invMobileTab === "bag");
    }
    A.setMobileTab(A.uiFocus.invMobileTab === "bag" ? A.btnInvTabBag : A.btnInvTabHero, [A.btnInvTabHero, A.btnInvTabBag]);
    A.clearEl(A.invBagList);
    for (let i = 0; i < BAG_SIZE; i += 1) {
      if (i < g.bag.length) {
        const it = g.bag[i], eq = g.equipped[it.slot];
        const delta = g._compareGearPower ? g._compareGearPower(it, eq).delta : (it.score - (eq ? eq.score : 0));
        const sel = i === g.invSel;
        const archBadge = it.archetype || "SALVAGE";
        const slotShort = (SLOT_NAMES[it.slot] || "").split(" ")[0];
        const card = A.el("button", {
          type: "button",
          className: `bb-bag-tile bb-rar-${it.rarity}${sel ? " bb-bag-sel" : ""}`,
          "aria-label": `Select ${it.name} in backpack slot ${i + 1}`,
        }, [
          A.el("div", { className: "bb-bag-tile-top" }, [
            A.el("span", { className: "bb-bag-slot", textContent: slotShort }),
            A.el("span", { className: delta > 0 ? "bb-c-green" : (delta < 0 ? "bb-c-red" : "bb-c-muted"), textContent: `${delta >= 0 ? "+" : ""}${delta}` }),
          ]),
          A.el("div", { className: "bb-bag-tile-body" }, [
            A.makeGearStickerEl ? A.makeGearStickerEl(it, "bb-gs-sm") : null,
            A.el("div", { className: "bb-bag-tile-info" }, [
              A.el("div", { className: `bb-bag-tile-name bb-txt-rar-${it.rarity}`, textContent: it.name }),
              A.el("div", { className: "bb-bag-tile-arch", textContent: it.weaponTag || archBadge }),
            ]),
          ].filter(Boolean)),
        ].filter(Boolean));
        card.addEventListener("click", () => { if (g.invSel === i) A.engine.equipBagItem(i); else g.invSel = i; syncInventoryDom(); });
        A.invBagList.appendChild(card);
        if (sel) A.ensureVisible(card);
      } else A.invBagList.appendChild(A.el("div", { className: "bb-bag-tile bb-bag-empty", textContent: "—" }));
    }
    if (A.invCompareBar) {
      const selIt = g.bag[g.invSel];
      A.clearEl(A.invCompareBar);
      if (selIt) {
        const eq = g.equipped[selIt.slot];
        const diffPills = A.makeGearStatPills ? sanitizeStatPills(A.makeGearStatPills(selIt, eq, 5)) : [];
        const wrap = A.el("div", { className: "bb-inv-compare-pills" }, [
          A.makeGearStickerEl ? A.makeGearStickerEl(selIt, "bb-gs-sm") : null,
          A.el("strong", { className: `bb-txt-rar-${selIt.rarity}`, textContent: selIt.name }),
        ].concat(diffPills).filter(Boolean));
        A.invCompareBar.appendChild(wrap);
      } else {
        A.invCompareBar.textContent = (g.merchantOnly && A.engine.curRoom().type === ROOM_SHOP)
          ? "Backpack empty — bring loot to the Merchant Shop counter to sell."
          : "Backpack empty — pick up ground loot drops in combat.";
      }
    }
    if (A.btnInvClose) A.btnInvClose.classList.toggle("bb-sel", g.bag.length === 0);
    A.renderInvPreview();
  }

  function syncForgeDom() {
    const g = A.engine.state;
    A.forgeHeader.textContent = `FORGE ANVIL  |  ${g.gold} GOLD  |  UPGRADE GEAR (+1..+5)`;
    A.clearEl(A.forgeCards);
    for (let i = 0; i < 4; i += 1) {
      const it = g.equipped[i], rar = it ? it.rarity : 0, sel = i === g.forgeSel, cost = A.engine.forgeCostFor(it);
      const pv = A.engine.previewForgeUpgrade ? A.engine.previewForgeUpgrade(i) : null;
      const gainText = pv && !pv.maxed && pv.gains.length ? ("NEXT: " + cleanStatCopy(pv.gains.slice(0, 3).join(" · "))) : (pv && pv.maxed ? "MAXED OUT" : "");
      const [icCol, icRow] = A.rigIconCoordsForSlot(i, it);
      const forgeIcon = (it && A.makeGearStickerEl) ? A.makeGearStickerEl(it, "bb-gs-lg") : A.makeRigIconCanvas(icCol, icRow);
      const forgePills = (it && A.makeGearStatPills) ? sanitizeStatPills(A.makeGearStatPills(it, null, 4)) : [];
      const card = A.el("button", { type: "button", className: `bb-shop-card bb-rar-${rar}${sel ? " bb-shop-sel" : ""}`, "aria-label": `Upgrade ${SLOT_NAMES[i]}` }, [
        A.el("div", { className: "bb-shop-icon" }, [forgeIcon]),
        A.el("div", { className: "bb-shop-name", textContent: it ? `${it.name} +${it.upgradeLvl}` : SLOT_NAMES[i] }),
        A.el("div", { className: "bb-stat-pills" }, forgePills),
        A.el("div", { className: "bb-forge-gains", textContent: gainText }),
        A.el("div", { className: "bb-shop-price", textContent: cost > 0 ? `FORGE  ${cost}G` : "MAXED (+5)" }),
      ]);
      card.addEventListener("click", () => { g.forgeSel = i; A.engine.forgeUpgradeEquipped(i); syncForgeDom(); });
      A.forgeCards.appendChild(card); if (sel) A.ensureVisible(card);
    }
    if (A.btnForgeClose) {
      const fMode = getModalInputMode();
      A.btnForgeClose.textContent = fMode === "pad" ? "CLOSE FORGE [B]" : (fMode === "touch" ? "CLOSE FORGE" : "CLOSE FORGE [ESC]");
      A.btnForgeClose.classList.toggle("bb-shop-sel", g.forgeSel === 4);
      if (g.forgeSel === 4) A.ensureVisible(A.btnForgeClose);
    }
  }

  function syncShopDom() {
    const g = A.engine.state;
    A.shopHeader.textContent = `MERCHANT  |  FLOOR ${g.floorNum} STOCK  |  ${g.gold} GOLD`;
    A.clearEl(A.shopCards);
    const iconColRow = (sl) => (sl.gear && A.makeGearStickerEl) ? A.makeGearStickerEl(sl.gear, "bb-gs-lg") : A.makeRigIconCanvas(...A.rigIconCoordsForSlot(sl.gear.slot, sl.gear));
    g.shop.forEach((sl, i) => {
      const sel = i === g.menuSel, rar = sl.kind === 1 ? 1 : (sl.kind === 2 ? 2 : sl.gear.rarity);
      const iconWrap = A.el("div", { className: "bb-shop-icon" }, [sl.kind === 1 || sl.kind === 2 ? makeShopTonicSvg(sl) : iconColRow(sl)]);
      let roleLine = cleanStatCopy(sl.sub || "Heal +35 HP"), deltaLine = "INSTANT RESTORE", deltaCls = "bb-c-green";
      if (sl.kind === 2) { roleLine = cleanStatCopy(sl.sub || "Combat Tonic"); deltaLine = "PERMANENT BOOST"; deltaCls = "bb-c-cyan"; }
      else if (sl.kind === 0) {
        const it = sl.gear, eq = g.equipped[it.slot], cmp = g._compareGearPower ? g._compareGearPower(it, eq) : { itPwr: it.score, delta: it.score - (eq ? eq.score : 0) };
        const delta = cmp.delta;
        const diffParts = formatCleanGearDiff(it, eq);
        roleLine = formatCleanGearSummary(it);
        deltaLine = diffParts.length ? (`VS EQUIPPED: ${diffParts.slice(0, 3).join(" · ")}`) : (`PWR ${cmp.itPwr} (${fmtSigned(delta)} VS EQUIPPED)`);
        deltaCls = delta > 0 ? "bb-c-green" : (delta < 0 ? "bb-c-red" : "bb-c-cyan");
      }
      const card = A.el("button", { type: "button", className: `bb-shop-card bb-rar-${rar}${sel ? " bb-shop-sel" : ""}${sl.sold ? " bb-shop-sold" : ""}`, "aria-label": sl.sold ? `${sl.label} Sold` : `Buy ${sl.label} for ${sl.price} Gold` }, [
        iconWrap,
        A.el("div", { className: "bb-shop-name", textContent: sl.label }),
        A.el("div", { className: `bb-shop-sub ${sl.kind === 1 ? "bb-c-green" : `bb-txt-rar-${rar}`}`, textContent: roleLine }),
        A.el("div", { className: `bb-shop-delta ${deltaCls}`, textContent: deltaLine }),
        A.el("div", { className: `bb-shop-price${sl.sold ? " bb-c-muted" : ""}`, textContent: sl.sold ? "SOLD" : `BUY  ${sl.price}G` }),
      ]);
      card.addEventListener("click", () => { if (!sl.sold) { g.menuSel = i; A.engine.buyShopSlot(i); syncShopDom(); } });
      A.shopCards.appendChild(card);
      if (sel) A.ensureVisible(card);
    });
    if (A.shopSellList) {
      A.clearEl(A.shopSellList);
      if (A.shopSellHeader) A.shopSellHeader.textContent = `SELL FROM BACKPACK (${g.bag.length}/${BAG_SIZE})`;
      if (g.bag.length === 0) {
        A.shopSellList.appendChild(A.el("p", { className: "bb-shop-sell-empty", textContent: "Backpack empty — bring loot here to sell." }));
      } else {
        g.bag.forEach((it, bi) => {
          const val = Number(it.salvageVal) || 0;
          const slotShort = (SLOT_NAMES[it.slot] || "GEAR").split(" ")[0];
          const isSellSel = A.uiFocus.shopZone === "sell" && bi === (A.uiFocus.shopSellSel || 0);
          const sCard = A.el("button", { type: "button", className: `bb-shop-sell-card bb-rar-${it.rarity || 0}${isSellSel ? " bb-shop-sel" : ""}`, "aria-label": `Sell ${it.name} for ${val} Gold` }, [
            A.makeGearStickerEl ? A.makeGearStickerEl(it, "bb-gs-sm") : null,
            A.el("span", { className: "bb-shop-sell-meta" }, [A.el("span", { className: `bb-shop-sell-name bb-txt-rar-${it.rarity || 0}`, textContent: it.name }), A.el("span", { className: "bb-shop-sell-slot", textContent: slotShort })]),
            A.el("span", { className: "bb-shop-sell-val", textContent: `SELL +${val}G` }),
          ].filter(Boolean));
          sCard.addEventListener("click", () => { if (A.engine.salvageBagItem) A.engine.salvageBagItem(bi); syncShopDom(); });
          A.shopSellList.appendChild(sCard);
          if (isSellSel) A.ensureVisible(sCard);
        });
      }
    }
    const sMode = getModalInputMode();
    A.btnShopClose.textContent = sMode === "pad" ? "CLOSE SHOP [B]  ·  LB/RB: BUY / SELL" : (sMode === "touch" ? "CLOSE SHOP" : "CLOSE SHOP [ESC]");
    A.btnShopClose.classList.toggle("bb-shop-sel", A.uiFocus.shopZone !== "sell" && g.menuSel === 4);
    if (A.uiFocus.shopZone !== "sell" && g.menuSel === 4) A.ensureVisible(A.btnShopClose);
  }

  function closeTechTree() {
    const g = A.engine.state;
    A.engine.setPhase("playing");
    if (g.bossDefeatedFloor && g.floorNum < MAX_FLOORS) {
      A.engine.setBanner(`BOSS SLAIN! ENTER CENTER PORTAL -> FLOOR ${g.floorNum + 1}`, 4.5);
    }
    A.syncPhaseOverlays();
  }

  function syncTechDom() {
    const g = A.engine.state;
    const ownedCount = g.techs.reduce((a, b) => a + (b ? 1 : 0), 0);
    const activeBr = Math.max(0, Math.min(2, Math.floor((g.techSel < 12 ? g.techSel : A.uiFocus.techLastNode) / 4)));
    A.techHeader.textContent = `SKILLS  |  ${g.skillPts} PT${g.skillPts === 1 ? "" : "S"}  |  ${ownedCount}/12 UNLOCKED`;
    if (A.techHybridBar && HYBRID_COMBOS) {
      A.clearEl(A.techHybridBar);
      HYBRID_COMBOS.forEach((hc, idx) => {
        const bA = A.engine.getBranchCount(hc.branches[0]), bB = A.engine.getBranchCount(hc.branches[1]), active = A.engine.hasHybridCombo(idx);
        const ico = hc.icon === "wings" ? "⌃" : (hc.icon === "meteor" ? "☄" : "🛡");
        A.techHybridBar.appendChild(A.el("div", { className: "bb-hybrid-chip" + (active ? " bb-hybrid-on" : ""), title: hc.desc }, [
          A.el("span", { className: "bb-hybrid-name", textContent: ico + " " + hc.name }),
          A.el("span", { className: "bb-hybrid-state", textContent: active ? "ACTIVE!" : `${Math.min(2, bA)}/2 + ${Math.min(2, bB)}/2` }),
        ]));
      });
    }
    A.techGrid.className = `bb-tech-grid bb-tech-branch-${activeBr}`;
    const techTabs = [A.btnTechTab0, A.btnTechTab1, A.btnTechTab2];
    for (let br = 0; br < 3; br += 1) if (techTabs[br]) techTabs[br].textContent = `${BRANCH_NAMES[br]} (${A.engine.getBranchCount(br)}/4)`;
    A.setMobileTab(techTabs[activeBr], techTabs);
    A.clearEl(A.techGrid);
    for (let br = 0; br < 3; br += 1) {
      const brOwned = A.engine.getBranchCount(br);
      const col = A.el("div", { className: `bb-tech-col bb-tech-col-${br}` }, [
        A.el("h3", { className: `bb-tech-col-title ${br === 0 ? "bb-c-cyan" : (br === 1 ? "bb-txt-rar-3" : "bb-c-green")}`, textContent: BRANCH_NAMES[br] }),
      ]);
      for (let tier = 0; tier < 4; tier += 1) {
        if (tier > 0) {
          const linkOn = Boolean(g.techs[br * 4 + tier - 1] || (tier === 1 && ownedCount >= 1) || (tier === 2 && (brOwned >= 2 || ownedCount >= 3)));
          col.appendChild(A.el("div", { className: `bb-tech-link${linkOn ? " bb-tech-link-on" : ""}` }));
        }
        const id = br * 4 + tier, tk = TECHS[id], owned = Boolean(g.techs[id]), avail = A.engine.canUnlockTech(id), sel = g.techSel === id;
        const statusTxt = owned ? "OWNED" : (avail ? "UNLOCK" : (tier === 1 && ownedCount < 1 ? "ANY 1 SKILL" : (tier === 2 && brOwned < 2 && ownedCount < 3 ? "2 IN BR / 3 ALL" : (tier === 3 && brOwned < 3 ? "3 IN BRANCH" : "NEED PT"))));
        const ic = A.SKILL_ICON_META[tk.iconKey] || { glyph: "✦", cls: "bb-skill-ico" };
        const node = A.el("button", {
          type: "button", className: `bb-tech-node${owned ? ` bb-tech-owned bb-tech-owned-${br}` : (avail ? " bb-tech-avail" : "")}${sel ? " bb-tech-sel" : ""}`, "aria-label": `${tk.name}: ${statusTxt}`,
        }, [A.el("div", { className: "bb-tech-node-row" }, [
          A.el("span", { className: ic.cls, textContent: ic.glyph }),
          A.el("div", {}, [
            A.el("div", { className: "bb-tech-node-top" }, [A.el("span", { textContent: `T${tier + 1} ${tk.name}` }), A.el("span", { className: owned ? "bb-c-green" : (avail ? "bb-txt-rar-3" : "bb-c-muted"), textContent: statusTxt })]),
            A.el("div", { className: "bb-tech-node-line", textContent: tk.plainDesc || tk.line1 }),
            A.el("div", { className: "bb-tech-node-line", textContent: tk.line1 + " · " + tk.line2 }),
          ]),
        ])]);
        node.addEventListener("click", () => { g.techSel = id; if (avail) { A.engine.unlockTech(id); A.coachState.spentSkill = true; A.saveCoach(); } syncTechDom(); });
        col.appendChild(node); if (sel) A.ensureVisible(node);
      }
      A.techGrid.appendChild(col);
    }
    if (A.btnTechRespec) {
      const rCost = A.engine.getRespecCost();
      A.btnTechRespec.textContent = rCost === 0 ? "RESET SKILLS (FREE)" : `RESET SKILLS (${rCost}G)`;
      A.btnTechRespec.classList.toggle("bb-shop-sel", g.techSel === 13);
      A.btnTechRespec.disabled = ownedCount === 0;
    }
    if (A.btnTechClose) {
      const tMode = getModalInputMode();
      A.btnTechClose.textContent = tMode === "pad" ? "CLOSE [T / B]" : (tMode === "touch" ? "CLOSE SKILLS" : "CLOSE SKILLS [ESC]");
      A.btnTechClose.classList.toggle("bb-shop-sel", g.techSel === 12);
      if (g.techSel === 12) A.ensureVisible(A.btnTechClose);
    }
    const st = A.engine.getDerivedStats();
    const previewId = g.techSel < 12 && !g.techs[g.techSel] ? g.techSel : -1;
    A.clearEl(A.techMetrics);
    if (previewId >= 0) {
      const pv = A.engine.previewTechStats(previewId);
      const deltas = [];
      if (pv.after.execDmg > pv.before.execDmg) deltas.push(`Execute ${pv.before.execDmg} → ${pv.after.execDmg}`);
      if (pv.after.blinkRange > pv.before.blinkRange) deltas.push(`Range ${pv.before.blinkRange} → ${pv.after.blinkRange}`);
      if (pv.after.ehp > pv.before.ehp) deltas.push(`Toughness ${pv.before.ehp} → ${pv.after.ehp}`);
      if (pv.after.blinkMaxCharges > pv.before.blinkMaxCharges) deltas.push(`Charges ${pv.before.blinkMaxCharges} → ${pv.after.blinkMaxCharges}`);
      if (pv.after.blinkCd < pv.before.blinkCd) deltas.push(`Cooldown ${pv.before.blinkCd} → ${pv.after.blinkCd}s`);
      if (pv.after.sidearmDps > pv.before.sidearmDps) deltas.push(`DPS ${pv.before.sidearmDps} → ${pv.after.sidearmDps}`);
      if (pv.after.glidePct > pv.before.glidePct) deltas.push(`Glide ${pv.before.glidePct} → ${pv.after.glidePct}%`);
      if (pv.after.hybridCombos.length > pv.before.hybridCombos.length) deltas.push(`Combo: ${pv.after.hybridCombos[pv.after.hybridCombos.length - 1]}`);
      A.techMetrics.appendChild(A.el("span", { textContent: "PREVIEW " + TECHS[previewId].name + ": " }));
      A.techMetrics.appendChild(A.el("span", {
        className: "bb-preview-delta",
        textContent: deltas.length > 0 ? deltas.join("  |  ") : TECHS[previewId].plainDesc,
      }));
    } else {
      A.techMetrics.textContent =
        `Execute ${st.execDmg}  |  Toughness ${st.ehp}  |  DPS ${st.sidearmDps}  |  Range ${st.blinkRange}  |  Cooldown ${st.blinkCd}s  |  Flow ${st.flowStacks}/${st.flowMax}`;
    }
  }

  function loadSavedDecks() {
    A.apiFetch("./api/decks").then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!d || !Array.isArray(d.decks)) return;
      for (const sd of d.decks) {
        const m = /^custom-([1-4])$/.exec(sd.id || "");
        if (m && Array.isArray(sd.cardIds) && sd.cardIds.length === 9) {
          const idx = 3 + parseInt(m[1], 10);
          A.engine.state.savedPresets[idx] = { id: sd.id, name: sd.name, heroId: sd.heroId, cardIds: sd.cardIds.slice(0, 9), isCustom: true };
        }
      }
      if (A.engine.state.phase === "deck") syncDeckDom();
    }).catch(() => {});
  }

  function saveCurrentDeckToServer() {
    const g = A.engine.state;
    const customSlot = g.activePresetIdx >= 4 ? g.activePresetIdx - 4 : 0;
    const pr = A.engine.saveCustomPreset(customSlot, `Custom ${customSlot + 1} (${HEROES[g.heroIdx].name})`);
    A.apiFetch("./api/decks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: pr.id, name: pr.name, heroId: pr.heroId, cardIds: pr.cardIds }),
    }).catch(() => {});
    A.engine.setBanner(`SAVED PRESET: ${pr.name}`, 1.8);
    syncDeckDom();
  }

  function syncDeckDom() {
    const g = A.engine.state;
    const prog = g.progression;
    const season = getSeasonInfo();
    const isSeason = g.deckMode === "season";
    if (A.btnDeckModeSeason) A.btnDeckModeSeason.classList.toggle("bb-preset-active", isSeason);
    if (A.btnDeckModeEternal) A.btnDeckModeEternal.classList.toggle("bb-preset-active", !isSeason);
    if (A.btnDeckPromote) A.btnDeckPromote.classList.toggle("hidden", !isSeason || prog.seasonDeck.length === 0);
    A.syncWeeklyResetLabels();

    A.clearEl(A.deckPresetTabs);
    if (isSeason) {
      A.deckHeader.textContent = `SEASON ${season.seasonId}: ${season.name} (${season.daysRemaining}d LEFT)`;
      const hSize = handSizeForDeck(prog.seasonDeck), need = gritNeededForDeck(prog.seasonDeck.length);
      const nextAt = prog.seasonDeck.length < 1 ? 1 : (prog.seasonDeck.length < 4 ? 4 : (prog.seasonDeck.length < 7 ? 7 : 9));
      A.deckSynergyBar.textContent = prog.seasonDeck.length === 0
        ? `SEASON 0/9  |  GRIT ${prog.seasonGrit || 0}/${need} (OR BEAT BOSS)`
        : `SEASON ${prog.seasonDeck.length}/9  |  HAND ${hSize}  |  NEXT AT ${nextAt}  |  GRIT ${prog.seasonGrit || 0}/${need} (OR BEAT BOSS)`;
      if (A.deckCollectionHeader) A.deckCollectionHeader.textContent = `SEASON POOL (${prog.seasonPool.length}/18) — PLAY ROUNDS TO DRAFT MORE`;
      A.deckPresetTabs.appendChild(A.el("button", { type: "button", className: "bb-preset-tab", textContent: `RUNS: ${prog.seasonRuns}` }));
    } else {
      const ed = prog.eternalDecks[prog.activeEternalIdx] || prog.eternalDecks[0];
      A.deckHeader.textContent = `ETERNAL VAULT  |  ${ed ? ed.name.toUpperCase() : "DECK"}`;
      prog.eternalDecks.forEach((pd, idx) => {
        const tab = A.el("button", { type: "button", className: `bb-preset-tab${idx === prog.activeEternalIdx ? " bb-preset-active" : ""}`, "aria-label": `Select eternal deck ${pd.name}`, textContent: `E${idx + 1}` });
        tab.addEventListener("click", () => { A.engine.selectEternalDeck(idx); syncDeckDom(); });
        A.deckPresetTabs.appendChild(tab);
      });
      const tagCounts = [0, 0, 0, 0, 0, 0];
      for (const cid of g.activeDeck) if (CARDS[cid]) tagCounts[CARDS[cid].tag] += 1;
      const synList = [];
      for (let tg = 0; tg < 6; tg += 1) if (tagCounts[tg] >= 2) synList.push(`${FUSIONS[tg].name} (${tagCounts[tg]}x)`);
      if (synList.length === 0) synList.push("TRINITY SYNTHESIS");
      A.deckSynergyBar.textContent = `ETERNAL FUSIONS: ${synList.slice(0, 3).join("  |  ")}`;
      if (A.deckCollectionHeader) A.deckCollectionHeader.textContent = `ETERNAL UNLOCKED (${prog.eternalUnlocked.length}/18) — SAVED ACROSS SEASONS`;
    }

    A.clearEl(A.deckSlots);
    const displayDeck = isSeason ? prog.seasonDeck : g.activeDeck;
    const unlockedList = isSeason ? prog.seasonPool : prog.eternalUnlocked;
    if (A.uiFocus.deckZone === "slots") A.uiFocus.deckMobileTab = "slots";
    else if (A.uiFocus.deckZone === "pool") A.uiFocus.deckMobileTab = "pool";
    if (A.btnDeckTabSlots) A.btnDeckTabSlots.textContent = `MY DECK (${displayDeck.length}/9)`;
    if (A.btnDeckTabPool) A.btnDeckTabPool.textContent = `CARD POOL (${unlockedList.length}/18)`;
    A.setMobileTab(A.uiFocus.deckMobileTab === "pool" ? A.btnDeckTabPool : A.btnDeckTabSlots, [A.btnDeckTabSlots, A.btnDeckTabPool]);
    const deckGridEl = A.deckOverlay ? A.deckOverlay.querySelector(".bb-deck-grid") : null;
    if (deckGridEl) {
      deckGridEl.classList.toggle("bb-mtab-slots", A.uiFocus.deckMobileTab !== "pool");
      deckGridEl.classList.toggle("bb-mtab-pool", A.uiFocus.deckMobileTab === "pool");
    }
    const deckLeftPanel = A.deckOverlay ? A.deckOverlay.querySelector(".bb-deck-left") : null;
    const deckRightPanel = A.deckOverlay ? A.deckOverlay.querySelector(".bb-deck-right") : null;
    if (deckLeftPanel) deckLeftPanel.classList.toggle("bb-panel-focused", A.uiFocus.deckZone === "slots");
    if (deckRightPanel) deckRightPanel.classList.toggle("bb-panel-focused", A.uiFocus.deckZone === "pool");
    let focusTargetEl = null;
    for (let slotIdx = 0; slotIdx < 9; slotIdx += 1) {
      const isSlotFocused = A.uiFocus.deckZone === "slots" && slotIdx === g.deckSel;
      const isSlotTarget = A.uiFocus.deckZone === "pool" && slotIdx === g.deckSel;
      if (slotIdx < displayDeck.length) {
        const cid = displayDeck[slotIdx], cd = CARDS[cid] || CARDS[0];
        const tile = A.el("button", { type: "button", className: `bb-card-tile bb-card-type-${cd.type}${isSlotFocused ? " bb-card-sel" : (isSlotTarget ? " bb-card-target" : "")}`, "aria-label": `Deck slot ${slotIdx + 1}: ${cd.name}` }, [
          A.el("div", { className: "bb-card-tag", textContent: `${CARD_TYPE_NAMES[cd.type]} | ${TAG_NAMES[cd.tag]}` }),
          A.makeCardArtCanvas(cd.iconCol, cd.iconRow, 64),
          A.el("div", { className: "bb-card-name", textContent: cd.name }),
          A.el("div", { className: "bb-card-desc", textContent: cleanStatCopy(cd.shortDesc) }),
        ]);
        tile.addEventListener("click", () => { A.uiFocus.deckZone = "slots"; g.deckSel = slotIdx; syncDeckDom(); });
        A.deckSlots.appendChild(tile); if (isSlotFocused) focusTargetEl = tile;
      } else {
        const emptySlot = A.el("div", { className: `bb-card-tile bb-card-empty-slot${isSlotFocused ? " bb-card-sel" : (isSlotTarget ? " bb-card-target" : "")}` }, [
          A.el("div", { className: "bb-card-tag", textContent: `SLOT ${slotIdx + 1}` }),
          A.el("div", { className: "bb-card-name", textContent: isSeason ? "DRAFT NEXT" : "EMPTY" }),
        ]);
        A.deckSlots.appendChild(emptySlot); if (isSlotFocused) focusTargetEl = emptySlot;
      }
    }

    A.clearEl(A.deckCollection);
    CARDS.forEach((cd, cid) => {
      const unlocked = unlockedList.indexOf(cid) >= 0, isPoolFocused = A.uiFocus.deckZone === "pool" && cid === g.collectionSel;
      const tile = A.el("button", {
        type: "button", className: `bb-card-tile bb-card-type-${cd.type}${isPoolFocused ? " bb-card-sel" : ""}${unlocked ? "" : " bb-card-locked"}`,
        "aria-label": unlocked ? `Equip ${cd.name} into slot ${g.deckSel + 1}` : `${cd.name} locked`,
      }, [
        A.el("div", { className: "bb-card-tag", textContent: unlocked ? TAG_NAMES[cd.tag] : "LOCKED" }),
        A.makeCardArtCanvas(cd.iconCol, cd.iconRow, 56),
        A.el("div", { className: "bb-card-name", textContent: cd.name }),
        A.el("div", { className: "bb-card-desc", textContent: cleanStatCopy(cd.shortDesc) }),
      ]);
      tile.addEventListener("click", () => {
        if (!unlocked) { A.engine.setBanner("DRAFT THIS CARD BY PLAYING ROUNDS!", 1.6); return; }
        A.uiFocus.deckZone = "pool"; g.collectionSel = cid;
        const targetSlot = isSeason ? Math.min(g.deckSel, Math.max(0, prog.seasonDeck.length - 1)) : g.deckSel;
        if (isSeason && prog.seasonDeck.length === 0) { A.engine.setBanner("PLAY A ROUND TO DRAFT YOUR FIRST CARD!", 1.6); return; }
        A.engine.setDeckCard(targetSlot, cid); g.deckSel = targetSlot; syncDeckDom();
      });
      A.deckCollection.appendChild(tile); if (isPoolFocused) focusTargetEl = tile;
    });

    const actions = A.getDeckActions();
    if (A.uiFocus.deckActionSel >= actions.length) A.uiFocus.deckActionSel = Math.max(0, actions.length - 1);
    [A.btnDeckModeSeason, A.btnDeckModeEternal, A.btnDeckPromote, A.btnDeckSave].filter(Boolean).forEach((b) => b.classList.remove("bb-sel"));
    if (A.deckPresetTabs) A.deckPresetTabs.querySelectorAll("button.bb-preset-tab").forEach((b) => b.classList.remove("bb-sel"));
    if (A.btnDeckClose) {
      const dMode = getModalInputMode();
      A.btnDeckClose.classList.remove("bb-shop-sel");
      A.btnDeckClose.textContent = dMode === "pad"
        ? "CLOSE [B]  ·  LB/RB: MODE  ·  X: E1-E4/PROMOTE  ·  Y: SAVE"
        : (dMode === "touch" ? "TAP TO SELECT  ·  CLOSE" : "ESC: CLOSE  ·  CLICK: SELECT  ·  1-4: SLOT  ·  S: SAVE");
    }
    if (A.uiFocus.deckZone === "actions" && actions.length > 0) {
      const act = actions[A.uiFocus.deckActionSel];
      act.el.classList.add(act.id === "close" ? "bb-shop-sel" : "bb-sel");
      focusTargetEl = act.el;
    }
    if (focusTargetEl) A.ensureVisible(focusTargetEl);
  }
    Object.assign(A, { syncTitleDom, syncInventoryDom, syncForgeDom, syncShopDom, closeTechTree, syncTechDom, loadSavedDecks, saveCurrentDeckToServer, syncDeckDom });
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
