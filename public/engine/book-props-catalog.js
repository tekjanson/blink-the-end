(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkBookProps = api;
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.bookPropsCatalog = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Canonical physical world-building props drawn from The End of Us.
  // Required props spawn automatically on their canonical floors inside decorateRoom3d
  // and appear in the Test Cell procedural Room Builder with `- / N / +` quantity controls.
  // Every prop derives scale & hitRadius from BlinkHeightScale (anchored to hero-marcy = 1.65m).
  const HS = (typeof globalThis !== "undefined" && globalThis.BlinkHeightScale)
    || (typeof require === "function" ? (() => { try { return require("./height-scale"); } catch (e) { return null; } })() : null);

  const RAW_BOOK_WORLD_PROPS = [
    {
      id: "prop-book-yellow-bus",
      label: "Mrs. Miller's Bus",
      floors: [1],
      requiredOnFloors: [1],
      chapterRef: "Ch. 4 · Wetware",
      biome: "boston-industrial",
      heightM: 3.10,
      fillH: 0.77,
      localSrc: "./assets/props/prop-book-yellow-bus.png",
      celSrc: "/video-studio/api/cel-sheets/prop-book-yellow-bus/seed.png",
    },
    {
      id: "prop-cookie-tin-plinth",
      label: "Butter-Cookie Tin",
      floors: [1, 7, 10],
      requiredOnFloors: [],
      chapterRef: "Ch. 3 · Eighteen",
      biome: "boston-industrial",
      heightM: 0.14,
      fillH: 1.00,
      localSrc: "./assets/props/prop-cookie-tin-plinth.png",
      celSrc: "",
    },
    {
      id: "prop-arthur-bench",
      label: "Arthur's Repair Bench",
      floors: [1, 3],
      requiredOnFloors: [],
      chapterRef: "Ch. 14 · Chess by Candlelight",
      biome: "boston-industrial",
      heightM: 0.95,
      fillH: 1.00,
      localSrc: "./assets/props/prop-arthur-bench.png",
      celSrc: "",
    },
    {
      id: "prop-book-welding-arm",
      label: "Bay 3 Welding Arm",
      floors: [3],
      requiredOnFloors: [3],
      chapterRef: "Ch. 15 · Foundry Detour",
      biome: "boston-industrial",
      heightM: 3.20,
      fillH: 0.88,
      localSrc: "./assets/props/prop-book-welding-arm.png",
      celSrc: "/video-studio/api/cel-sheets/prop-book-welding-arm/seed.png",
    },
    {
      id: "prop-oil-drum",
      label: "Oil-Drum Fire",
      floors: [1, 3, 8],
      requiredOnFloors: [],
      chapterRef: "Ch. 15 · Foundry Detour",
      biome: "boston-industrial",
      heightM: 0.90,
      fillH: 1.00,
      localSrc: "./assets/props/prop-oil-drum.png",
      celSrc: "",
    },
    {
      id: "prop-book-cryo-tank",
      label: "Cryo-Coolant Tank",
      floors: [4],
      requiredOnFloors: [4],
      chapterRef: "Ch. 7 & 21 · Mercy Vault",
      biome: "cyber-server-vault",
      heightM: 2.50,
      fillH: 0.88,
      localSrc: "./assets/props/prop-book-cryo-tank.png",
      celSrc: "/video-studio/api/cel-sheets/prop-book-cryo-tank/seed.png",
    },
    {
      id: "prop-clinic-kiosk",
      label: "Clinic Triage Kiosk",
      floors: [2, 4],
      requiredOnFloors: [],
      chapterRef: "Ch. 7 · What Machines Forgot",
      biome: "cyber-server-vault",
      heightM: 1.85,
      fillH: 1.00,
      localSrc: "./assets/props/prop-clinic-kiosk.png",
      celSrc: "",
    },
    {
      id: "prop-book-brass-orrery",
      label: "Brass Orrery",
      floors: [5],
      requiredOnFloors: [5],
      chapterRef: "Ch. 17 · Caretaker of Circuits",
      biome: "cyber-server-vault",
      heightM: 2.10,
      fillH: 0.88,
      localSrc: "./assets/props/prop-book-brass-orrery.png",
      celSrc: "/video-studio/api/cel-sheets/prop-book-brass-orrery/seed.png",
    },
    {
      id: "prop-book-mirror-rack",
      label: "Mirror-Tape Rack",
      floors: [7],
      requiredOnFloors: [7],
      chapterRef: "Ch. 21 · Mirror Archive",
      biome: "cyber-server-vault",
      heightM: 2.30,
      fillH: 0.88,
      localSrc: "./assets/props/prop-book-mirror-rack.png",
      celSrc: "/video-studio/api/cel-sheets/prop-book-mirror-rack/seed.png",
    },
    {
      id: "prop-salvage-stall",
      label: "Salvage Stall",
      floors: [2, 6, 9],
      requiredOnFloors: [],
      chapterRef: "Ch. 18 · Tin and Twine",
      biome: "boston-industrial",
      heightM: 2.20,
      fillH: 1.00,
      localSrc: "./assets/props/prop-salvage-stall.png",
      celSrc: "",
    },
    {
      id: "prop-book-seed-vault",
      label: "Seed Vault Bench",
      floors: [10],
      requiredOnFloors: [10],
      chapterRef: "Ch. 25 & Epilogue",
      biome: "new-england-forest",
      heightM: 1.25,
      fillH: 0.88,
      localSrc: "./assets/props/prop-book-seed-vault.png",
      celSrc: "/video-studio/api/cel-sheets/prop-book-seed-vault/seed.png",
    },
  ];

  const BOOK_WORLD_PROPS = RAW_BOOK_WORLD_PROPS.map(function (p) {
    const h = HS ? HS.getSpriteHeightM(p.id, "prop") : p.heightM;
    return Object.assign({}, p, {
      heightM: h,
      scale: HS ? HS.heightMetersToScale(h) : Number((h / 1.65).toFixed(3)),
      radius: HS ? HS.heightMetersToHitRadius(h) : 44,
    });
  });

  function getBookPropById(id) {
    for (let i = 0; i < BOOK_WORLD_PROPS.length; i += 1) {
      if (BOOK_WORLD_PROPS[i].id === id) return BOOK_WORLD_PROPS[i];
    }
    return null;
  }

  function getRequiredPropsForFloor(floorNum) {
    const fl = Number(floorNum) || 1;
    const out = [];
    for (let i = 0; i < BOOK_WORLD_PROPS.length; i += 1) {
      const p = BOOK_WORLD_PROPS[i];
      if (Array.isArray(p.requiredOnFloors) && p.requiredOnFloors.indexOf(fl) >= 0) {
        out.push(p);
      }
    }
    return out;
  }

  return {
    BOOK_WORLD_PROPS,
    getBookPropById,
    getRequiredPropsForFloor,
  };
});
