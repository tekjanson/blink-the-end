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
      if (["rail-wrench", "pipe-wrench", "lance", "cleaver"].includes(iconKind)) {
        const heavy = iconKind === "pipe-wrench" || iconKind === "cleaver";
        add("path", { d: heavy ? "M9 50 L32 23 L29 13 L52 5 L57 13 L40 20 L44 26 L57 21 L54 31 L40 34 L18 58 Z"
          : "M7 52 L34 24 Q30 8 47 6 L41 17 L48 23 L59 15 Q59 33 41 32 L14 59 Z", fill: heavy ? "#785645" : "#52647c", stroke: rim, "stroke-width": 2 });
        add("path", { d: "M13 52 L34 30 M36 27 L43 31", stroke: col, "stroke-width": heavy ? 5 : 3, fill: "none" });
        add("circle", { cx: 14, cy: 52, r: 2.5, fill: "#101825" });
      } else if (iconKind === "gauntlets" || iconKind === "staff") {
        add("path", { d: "M16 55 L12 35 L5 24 L9 19 L20 26 L20 9 L27 7 L30 18 L32 5 L39 6 L40 18 L44 10 L51 12 L50 24 L55 20 L59 25 L49 43 L46 56 Z", fill: "#37465d", stroke: rim, "stroke-width": 2 });
        add("path", { d: "M15 47 L48 46 M23 34 L32 23 L42 33 L33 41 Z", fill: "#0f172a", stroke: col, "stroke-width": 3 });
        add("circle", { cx: 33, cy: 33, r: 4, fill: col });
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
