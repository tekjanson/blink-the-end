(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // Row 77: High-res die-cut paper-cut sticker gear helpers & scannable icon-stat pills.
  // Replaces walls of text in Inventory, Forge, Shop, and World Ground Loot.
  // WebView 74 clean: no optional chaining, nullish coalescing, or rounded-rect canvas helper.
  root.BlinkClient.attachGearVisuals = function attachGearVisuals(A) {
    const SLOT_FALLBACK_KEYS = ["gear-weapon-0", "gear-armor-0", "gear-boots-0", "gear-charm-0"];

    function clampIdx(v, lo, hi) {
      const n = Number(v) || 0;
      return n < lo ? lo : (n > hi ? hi : n);
    }

    function getGearStickerKey(it) {
      if (!it || typeof it !== "object") return SLOT_FALLBACK_KEYS[0];
      const slot = Number(it.slot) || 0;
      if (slot === 0) return "gear-weapon-" + String(clampIdx(it.gunId, 0, 3));
      if (slot === 1) return "gear-armor-" + String(clampIdx(it.rarity, 0, 3));
      if (slot === 2) return "gear-boots-" + String(clampIdx(it.rarity, 0, 3));
      if (slot === 3) return "gear-charm-" + String(clampIdx(it.rarity, 0, 3));
      return SLOT_FALLBACK_KEYS[clampIdx(slot, 0, 3)];
    }

    function makeHeroWeaponSvg(iconKind, accentCol, rar) {
      const ns = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(ns, "svg");
      svg.setAttribute("viewBox", "0 0 64 64");
      svg.setAttribute("class", "bb-gear-sticker-svg");
      svg.setAttribute("aria-hidden", "true");
      const add = (tag, attrs) => {
        const node = document.createElementNS(ns, tag);
        const ks = Object.keys(attrs);
        for (let i = 0; i < ks.length; i += 1) node.setAttribute(ks[i], String(attrs[ks[i]]));
        svg.appendChild(node);
        return node;
      };
      const col = accentCol || "#38bdf8";
      const rim = rar >= 3 ? "#fef08a" : (rar === 2 ? "#e9d5ff" : "#e2e8f0");
      if (iconKind === "lance") {
        // Lexi: Spear-Sword / Volt-Lance
        add("line", { x1: 10, y1: 54, x2: 40, y2: 24, stroke: "#cbd5e1", "stroke-width": 4.5, "stroke-linecap": "round" });
        add("ellipse", { cx: 29, cy: 35, rx: 6, ry: 9, transform: "rotate(-45 29 35)", fill: "#1e293b", stroke: col, "stroke-width": 2.4 });
        add("polygon", { points: "56,8 37,20 43,25 49,31", fill: col, stroke: rim, "stroke-width": 1.8 });
        add("line", { x1: 31, y1: 33, x2: 53, y2: 11, stroke: "#fef9c3", "stroke-width": 1.8, "stroke-linecap": "round" });
      } else if (iconKind === "cleaver") {
        // Arthur: Heavy Cleaver / Maul
        add("line", { x1: 14, y1: 52, x2: 40, y2: 26, stroke: "#78350f", "stroke-width": 5.5, "stroke-linecap": "round" });
        add("path", { d: "M31,14 L49,10 L56,28 L39,35 Z", fill: "#475569", stroke: rim, "stroke-width": 2 });
        add("line", { x1: 49, y1: 10, x2: 56, y2: 28, stroke: col, "stroke-width": 4, "stroke-linecap": "round" });
        add("circle", { cx: 40, cy: 23, r: 2.5, fill: col });
      } else if (iconKind === "staff") {
        // Dr. Miller: Arc Conduit Staff
        add("line", { x1: 13, y1: 52, x2: 43, y2: 22, stroke: "#b45309", "stroke-width": 4.5, "stroke-linecap": "round" });
        add("circle", { cx: 46, cy: 18, r: 10, fill: "none", stroke: col, "stroke-width": 3 });
        add("circle", { cx: 46, cy: 18, r: 4.5, fill: "#fef08a", stroke: rim, "stroke-width": 1.4 });
      } else {
        // Marcy: Combat Knife / Twin Blade
        add("line", { x1: 12, y1: 50, x2: 25, y2: 37, stroke: "#475569", "stroke-width": 5.5, "stroke-linecap": "round" });
        add("line", { x1: 21, y1: 31, x2: 31, y2: 41, stroke: col, "stroke-width": 3.5, "stroke-linecap": "round" });
        add("polygon", { points: "26,34 54,10 47,29 31,39", fill: "#e2e8f0", stroke: rim, "stroke-width": 1.8 });
        add("line", { x1: 28, y1: 33, x2: 53, y2: 11, stroke: col, "stroke-width": 2.4, "stroke-linecap": "round" });
      }
      return svg;
    }

    function makeGearStickerEl(it, sizeCls) {
      const rar = it ? clampIdx(it.rarity, 0, 3) : 0;
      const isHeroWeapon = Boolean(it && Number(it.slot) === 0 && typeof document !== "undefined" && document.createElementNS);
      let visual = null;
      if (isHeroWeapon) {
        let iconKind = it.weaponIconKind || "";
        let accentCol = it.weaponColor || "";
        if (!iconKind && A.engine && A.engine.state && A.content && A.content.HEROES) {
          const hero = A.content.HEROES[A.engine.state.heroIdx] || A.content.HEROES[0];
          const wSpec = (A.content.getHeroWeaponSpec && hero) ? A.content.getHeroWeaponSpec(hero.id, it.gunId || 0) : null;
          if (wSpec) { iconKind = wSpec.iconKind; if (!accentCol) accentCol = wSpec.color; }
        }
        visual = makeHeroWeaponSvg(iconKind || "knife", accentCol || "#38bdf8", rar);
      } else {
        const key = getGearStickerKey(it);
        const url = (A.sprites && A.sprites.getUrl) ? A.sprites.getUrl(key) : "";
        const img = document.createElement("img");
        img.className = "bb-gear-sticker-img";
        img.src = url;
        img.alt = (it && it.name) ? it.name : "Gear";
        img.decoding = "async";
        visual = img;
      }
      return A.el("div", {
        className: "bb-gear-sticker bb-gs-rar-" + String(rar) + (sizeCls ? " " + sizeCls : ""),
      }, [visual]);
    }

    const STAT_SPECS = [
      { key: "dmgPct",          ico: "⚔", unit: "%",  label: "DMG" },
      { key: "hpBonus",         ico: "❤", unit: "",   label: "HP" },
      { key: "armorBonus",      ico: "🛡", unit: "",   label: "ARM" },
      { key: "blinkRange",      ico: "⚡", unit: "px", label: "RNG" },
      { key: "blinkCdPct",      ico: "⏱", unit: "%",  label: "CD" },
      { key: "critPct",         ico: "🎯", unit: "%",  label: "CRT" },
      { key: "swingSpdPct",     ico: "✦", unit: "%",  label: "SWG" },
      { key: "slashReachBonus", ico: "↔", unit: "px", label: "RCH" },
      { key: "spdPct",          ico: "💨", unit: "%",  label: "SPD" },
      { key: "lifesteal",       ico: "🩸", unit: "%",  label: "LS" },
      { key: "goldPct",         ico: "🪙", unit: "%",  label: "G" },
    ];

    function makeGearStatPills(it, compareTo, maxCount) {
      const pills = [];
      if (!it) return pills;
      const limit = maxCount || 5;
      if (it.weaponTag) {
        pills.push(A.el("span", {
          className: "bb-stat-pill bb-pill-mod",
          title: it.weaponMod || it.weaponTag,
          textContent: "✦ " + it.weaponTag,
        }));
      }
      for (let i = 0; i < STAT_SPECS.length; i += 1) {
        const sp = STAT_SPECS[i];
        const v = Number(it[sp.key]) || 0;
        const cv = compareTo ? (Number(compareTo[sp.key]) || 0) : 0;
        const diff = compareTo ? (v - cv) : v;
        if (compareTo) {
          if (diff === 0 && v === 0) continue;
          if (diff === 0) continue;
        } else {
          if (v === 0) continue;
        }
        const cls = compareTo
          ? (diff > 0 ? "bb-stat-pill bb-pill-up" : "bb-stat-pill bb-pill-down")
          : "bb-stat-pill";
        const valStr = (diff > 0 ? "+" : "") + String(diff) + sp.unit;
        pills.push(A.el("span", {
          className: cls,
          title: sp.label + " " + valStr,
          textContent: sp.ico + " " + valStr,
        }));
        if (pills.length >= limit) break;
      }
      if (!pills.length && it.score) {
        pills.push(A.el("span", {
          className: "bb-stat-pill",
          textContent: "PWR " + String(it.score),
        }));
      }
      return pills;
    }

    A.getGearStickerKey = getGearStickerKey;
    A.makeGearStickerEl = makeGearStickerEl;
    A.makeGearStatPills = makeGearStatPills;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
