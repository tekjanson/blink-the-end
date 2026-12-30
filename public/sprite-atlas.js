(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ArenaForgeSprites = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const MANIFEST = [
    { key: "title-hero", group: "environment", file: "./assets/title-hero.jpg", label: "Title Key Art", chroma: false },
    { key: "arena-floor", group: "environment", file: "./assets/arena-floor.jpg", label: "Arena Floor Tile", chroma: false },
    // Grounded Boston x Bastion-craft biome packs, horizon & storytelling centerpieces
    { key: "floor-courtyard", group: "biomes", file: "./assets/biomes/floor-courtyard.jpg", label: "Courtyard Floor", chroma: false, hiddenInStudio: true },
    { key: "floor-foundry", group: "biomes", file: "./assets/biomes/floor-foundry.jpg", label: "Foundry Floor", chroma: false, hiddenInStudio: true },
    { key: "floor-coolant", group: "biomes", file: "./assets/biomes/floor-coolant.jpg", label: "Coolant Floor", chroma: false, hiddenInStudio: true },
    { key: "floor-archives", group: "biomes", file: "./assets/biomes/floor-archives.jpg", label: "Archives Floor", chroma: false, hiddenInStudio: true },
    { key: "floor-conservatory", group: "biomes", file: "./assets/biomes/floor-conservatory.jpg", label: "Conservatory Floor", chroma: false, hiddenInStudio: true },
    { key: "floor-f1", group: "biomes", file: "./assets/biomes/floor-f1.jpg", label: "F1 Oak St Courtyard Floor", chroma: false, hiddenInStudio: true },
    { key: "floor-f2", group: "biomes", file: "./assets/biomes/floor-f2.jpg", label: "F2 Longfellow Overpass Floor", chroma: false, hiddenInStudio: true },
    { key: "floor-f3", group: "biomes", file: "./assets/biomes/floor-f3.jpg", label: "F3 Foundry Detour Floor", chroma: false, hiddenInStudio: true },
    { key: "floor-f4", group: "biomes", file: "./assets/biomes/floor-f4.jpg", label: "F4 Cryo-Coolant Vault Floor", chroma: false, hiddenInStudio: true },
    { key: "floor-f5", group: "biomes", file: "./assets/biomes/floor-f5.jpg", label: "F5 Dead Observatory Floor", chroma: false, hiddenInStudio: true },
    { key: "floor-f6", group: "biomes", file: "./assets/biomes/floor-f6.jpg", label: "F6 Park St Arc-Fault Floor", chroma: false, hiddenInStudio: true },
    { key: "floor-f7", group: "biomes", file: "./assets/biomes/floor-f7.jpg", label: "F7 Mirror Archive Floor", chroma: false, hiddenInStudio: true },
    { key: "floor-f8", group: "biomes", file: "./assets/biomes/floor-f8.jpg", label: "F8 Thermal Reactor Floor", chroma: false, hiddenInStudio: true },
    { key: "floor-f9", group: "biomes", file: "./assets/biomes/floor-f9.jpg", label: "F9 Sealed Gateway Floor", chroma: false, hiddenInStudio: true },
    { key: "floor-f10", group: "biomes", file: "./assets/biomes/floor-f10.jpg", label: "F10 Glass Sanctum Floor", chroma: false, hiddenInStudio: true },
    { key: "wall-courtyard", group: "biomes", file: "./assets/biomes/wall-courtyard.png", label: "Courtyard North Wall", chroma: false, hiddenInStudio: true },
    { key: "wall-foundry", group: "biomes", file: "./assets/biomes/wall-foundry.png", label: "Foundry North Wall", chroma: false, hiddenInStudio: true },
    { key: "wall-coolant", group: "biomes", file: "./assets/biomes/wall-coolant.png", label: "Coolant North Wall", chroma: false, hiddenInStudio: true },
    { key: "wall-archives", group: "biomes", file: "./assets/biomes/wall-archives.png", label: "Archives North Wall", chroma: false, hiddenInStudio: true },
    { key: "wall-conservatory", group: "biomes", file: "./assets/biomes/wall-conservatory.png", label: "Conservatory North Wall", chroma: false, hiddenInStudio: true },
    { key: "wall-f1", group: "biomes", file: "./assets/biomes/wall-f1.png", label: "F1 Oak St Courtyard Wall", chroma: false, hiddenInStudio: true },
    { key: "wall-f2", group: "biomes", file: "./assets/biomes/wall-f2.png", label: "F2 Longfellow Overpass Wall", chroma: false, hiddenInStudio: true },
    { key: "wall-f3", group: "biomes", file: "./assets/biomes/wall-f3.png", label: "F3 Foundry Detour Wall", chroma: false, hiddenInStudio: true },
    { key: "wall-f4", group: "biomes", file: "./assets/biomes/wall-f4.png", label: "F4 Cryo-Coolant Vault Wall", chroma: false, hiddenInStudio: true },
    { key: "wall-f5", group: "biomes", file: "./assets/biomes/wall-f5.png", label: "F5 Dead Observatory Wall", chroma: false, hiddenInStudio: true },
    { key: "wall-f6", group: "biomes", file: "./assets/biomes/wall-f6.png", label: "F6 Park St Arc-Fault Wall", chroma: false, hiddenInStudio: true },
    { key: "wall-f7", group: "biomes", file: "./assets/biomes/wall-f7.png", label: "F7 Mirror Archive Wall", chroma: false, hiddenInStudio: true },
    { key: "wall-f8", group: "biomes", file: "./assets/biomes/wall-f8.png", label: "F8 Thermal Reactor Wall", chroma: false, hiddenInStudio: true },
    { key: "wall-f9", group: "biomes", file: "./assets/biomes/wall-f9.png", label: "F9 Sealed Gateway Wall", chroma: false, hiddenInStudio: true },
    { key: "wall-f10", group: "biomes", file: "./assets/biomes/wall-f10.png", label: "F10 Glass Sanctum Wall", chroma: false, hiddenInStudio: true },
    { key: "sky-boston-harbor", group: "biomes", file: "./assets/biomes/sky-boston-harbor.png", label: "Boston Harbor Horizon", chroma: false, hiddenInStudio: true },
    { key: "prop-glider-harness", group: "props", file: "./assets/props/prop-glider-harness.png", label: "Folding Glider Harness", chroma: false, hiddenInStudio: true },
    { key: "prop-clinic-kiosk", group: "props", file: "./assets/props/prop-clinic-kiosk.png", label: "Locked Clinic Kiosk", chroma: false, hiddenInStudio: true },
    { key: "prop-arthur-bench", group: "props", file: "./assets/props/prop-arthur-bench.png", label: "Arthur Workbench", chroma: false, hiddenInStudio: true },
    { key: "prop-salvage-stall", group: "props", file: "./assets/props/prop-salvage-stall.png", label: "Salvage Merchant Cart", chroma: false, hiddenInStudio: true },
    { key: "prop-cookie-tin-plinth", group: "props", file: "./assets/props/prop-cookie-tin-plinth.png", label: "Cookie Tin Pedestal", chroma: false, hiddenInStudio: true },
    { key: "prop-oil-drum", group: "props", file: "./assets/props/prop-oil-drum.png", label: "Pressurized Fuel Drum", chroma: false, hiddenInStudio: true },
    { key: "vignette-curbbot", group: "props", file: "./assets/props/vignette-curbbot.png", label: "Stalled Curb-Bot", chroma: false, hiddenInStudio: true },
    { key: "vignette-mbta-sign", group: "props", file: "./assets/props/vignette-mbta-sign.png", label: "MBTA Delayed Sign", chroma: false, hiddenInStudio: true },
    { key: "vignette-welding-arm", group: "props", file: "./assets/props/vignette-welding-arm.png", label: "Stalled Welding Arm", chroma: false, hiddenInStudio: true },
    { key: "vignette-train-vitrine", group: "props", file: "./assets/props/vignette-train-vitrine.png", label: "Train Book Vitrine", chroma: false, hiddenInStudio: true },
    { key: "vignette-crt-tv", group: "props", file: "./assets/props/vignette-crt-tv.png", label: "Channel Four CRT", chroma: false, hiddenInStudio: true },
    { key: "vignette-cookie-tin", group: "props", file: "./assets/props/vignette-cookie-tin.png", label: "Butter-Cookie Tin", chroma: false, hiddenInStudio: true },
    { key: "vignette-chess-table", group: "props", file: "./assets/props/vignette-chess-table.png", label: "Candlelight Chessboard", chroma: false, hiddenInStudio: true },
    { key: "vignette-seed-jar", group: "props", file: "./assets/props/vignette-seed-jar.png", label: "Seed Jar Crate", chroma: false, hiddenInStudio: true },
    { key: "vignette-planter", group: "props", file: "./assets/props/vignette-planter.png", label: "Tomato Planter", chroma: false, hiddenInStudio: true },
    { key: "vignette-books-compass", group: "props", file: "./assets/props/vignette-books-compass.png", label: "Two Books & Compass", chroma: false, hiddenInStudio: true },
    { key: "vignette-gate-arm", group: "props", file: "./assets/props/vignette-gate-arm.png", label: "Freight Gate Arm", chroma: false, hiddenInStudio: true },
    { key: "vignette-rain-barrel", group: "props", file: "./assets/props/vignette-rain-barrel.png", label: "Rain Barrel", chroma: false, hiddenInStudio: true },
    { key: "vignette-sealed-letter", group: "props", file: "./assets/props/vignette-sealed-letter.png", label: "Sealed Letter Stool", chroma: false, hiddenInStudio: true },
    { key: "vignette-reactor-fin", group: "props", file: "./assets/props/vignette-reactor-fin.png", label: "Reactor Cooling Fin", chroma: false, hiddenInStudio: true },
    { key: "vignette-ledger-desk", group: "props", file: "./assets/props/vignette-ledger-desk.png", label: "Field Ledger Desk", chroma: false, hiddenInStudio: true },
    { key: "vignette-toolbox-radio", group: "props", file: "./assets/props/vignette-toolbox-radio.png", label: "Mechanic Toolbox", chroma: false, hiddenInStudio: true },
    { key: "gear-weapon-0", group: "gear", file: "./assets/gear/gear-weapon-0.png", label: "Cryo Valve", chroma: false, hiddenInStudio: true },
    { key: "gear-weapon-1", group: "gear", file: "./assets/gear/gear-weapon-1.png", label: "Pneumatic Scatter", chroma: false, hiddenInStudio: true },
    { key: "gear-weapon-2", group: "gear", file: "./assets/gear/gear-weapon-2.png", label: "Arc Driver", chroma: false, hiddenInStudio: true },
    { key: "gear-weapon-3", group: "gear", file: "./assets/gear/gear-weapon-3.png", label: "Rail Cutter", chroma: false, hiddenInStudio: true },
    { key: "gear-armor-0", group: "gear", file: "./assets/gear/gear-armor-0.png", label: "Weathered Coat", chroma: false, hiddenInStudio: true },
    { key: "gear-armor-1", group: "gear", file: "./assets/gear/gear-armor-1.png", label: "Transit Rig", chroma: false, hiddenInStudio: true },
    { key: "gear-armor-2", group: "gear", file: "./assets/gear/gear-armor-2.png", label: "Composite Plate", chroma: false, hiddenInStudio: true },
    { key: "gear-armor-3", group: "gear", file: "./assets/gear/gear-armor-3.png", label: "Substation Shell", chroma: false, hiddenInStudio: true },
    { key: "gear-boots-0", group: "gear", file: "./assets/gear/gear-boots-0.png", label: "Courier Treads", chroma: false, hiddenInStudio: true },
    { key: "gear-boots-1", group: "gear", file: "./assets/gear/gear-boots-1.png", label: "Relay Striders", chroma: false, hiddenInStudio: true },
    { key: "gear-boots-2", group: "gear", file: "./assets/gear/gear-boots-2.png", label: "Steel Shanks", chroma: false, hiddenInStudio: true },
    { key: "gear-boots-3", group: "gear", file: "./assets/gear/gear-boots-3.png", label: "Salt-Seal Boots", chroma: false, hiddenInStudio: true },
    { key: "gear-charm-0", group: "gear", file: "./assets/gear/gear-charm-0.png", label: "Brass Compass", chroma: false, hiddenInStudio: true },
    { key: "gear-charm-1", group: "gear", file: "./assets/gear/gear-charm-1.png", label: "Twine Keepsake", chroma: false, hiddenInStudio: true },
    { key: "gear-charm-2", group: "gear", file: "./assets/gear/gear-charm-2.png", label: "Hacker Keytag", chroma: false, hiddenInStudio: true },
    { key: "gear-charm-3", group: "gear", file: "./assets/gear/gear-charm-3.png", label: "Relay Fuse", chroma: false, hiddenInStudio: true },
    { key: "briefing-glide", group: "environment", file: "./assets/briefing-glide.jpg", label: "Briefing: Glide Harness", chroma: false, hiddenInStudio: true },
    { key: "briefing-deck", group: "environment", file: "./assets/briefing-deck.jpg", label: "Briefing: Wetware Deck", chroma: false, hiddenInStudio: true },
    { key: "briefing-forge", group: "environment", file: "./assets/briefing-forge.jpg", label: "Briefing: Arthur Forge", chroma: false, hiddenInStudio: true },

    { key: "hero-bonk-knight", group: "heroes", file: "./assets/hero-bonk-knight.png", label: "Bonk Knight", chroma: true },
    { key: "hero-auto-striker", group: "heroes", file: "./assets/hero-auto-striker.png", label: "Auto Striker", chroma: true },
    { key: "hero-tater-engineer", group: "heroes", file: "./assets/hero-tater-engineer.png", label: "Tater Engineer", chroma: true },
    { key: "hero-glass-phantom", group: "heroes", file: "./assets/hero-glass-phantom.png", label: "Glass Phantom", chroma: true },
    { key: "hero-chaos-demo", group: "heroes", file: "./assets/hero-chaos-demo.png", label: "Chaos Demo", chroma: true },
    { key: "hero-data-breaker", group: "heroes", file: "./assets/hero-data-breaker.png", label: "Data Breaker", chroma: true },
    { key: "hero-rig-atlas", group: "heroes", file: "./assets/hero-rig-atlas.png", label: "3D Articulated Hero Rig Atlas", chroma: false, hiddenInStudio: true },
    { key: "card-art-atlas", group: "cards", file: "./assets/card-art-atlas.png", label: "3D Duel Card Art Atlas", chroma: false, hiddenInStudio: true },

    { key: "boss-mr-data", group: "bosses", file: "./assets/boss-mr-data.png", label: "Mr. Data (Phase 1-2)", chroma: true },
    { key: "boss-mr-data-overclock", group: "bosses", file: "./assets/boss-mr-data-overclock.png", label: "Mr. Data (Phase 3)", chroma: true },
    { key: "boss-subroutine", group: "bosses", file: "./assets/boss-subroutine.png", label: "Sub-Routine Alpha", chroma: true },

    { key: "enemy-swarmer", group: "enemies", file: "./assets/enemy-swarmer.png", label: "Swarmer", chroma: true },
    { key: "enemy-brute", group: "enemies", file: "./assets/enemy-brute.png", label: "Brute", chroma: true },
    { key: "enemy-charger", group: "enemies", file: "./assets/enemy-charger.png", label: "Charger", chroma: true },
    { key: "enemy-sniper", group: "enemies", file: "./assets/enemy-sniper.png", label: "Sniper", chroma: true },
    { key: "enemy-orbiter", group: "enemies", file: "./assets/enemy-orbiter.png", label: "Orbiter", chroma: true },
    { key: "enemy-splitter", group: "enemies", file: "./assets/enemy-splitter.png", label: "Splitter", chroma: true },
    { key: "enemy-shield-drone", group: "enemies", file: "./assets/enemy-shield-drone.png", label: "Logic Drone", chroma: true },
    { key: "enemy-elite", group: "enemies", file: "./assets/enemy-elite.png", label: "Overclocked Elite", chroma: true },
    { key: "enemy-goblin", group: "enemies", file: "./assets/enemy-goblin.png", label: "Scrap Runner", chroma: true },
    { key: "enemy-sky-striker", group: "enemies", file: "./assets/enemy-sky-striker.png", label: "Sky-Striker", chroma: true },
    { key: "enemy-dive-hawk", group: "enemies", file: "./assets/enemy-dive-hawk.png", label: "Dive-Hawk", chroma: true },

    // 4-frame horizontal organic animation strips (frame 0 idle, 1-2 run/stride, 3 dash/cast/windup)
    { key: "hero-bonk-knight-anim", group: "anim", file: "./assets/hero-bonk-knight-anim.png", label: "Bonk Knight Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "hero-auto-striker-anim", group: "anim", file: "./assets/hero-auto-striker-anim.png", label: "Auto Striker Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "hero-tater-engineer-anim", group: "anim", file: "./assets/hero-tater-engineer-anim.png", label: "Tater Engineer Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "hero-glass-phantom-anim", group: "anim", file: "./assets/hero-glass-phantom-anim.png", label: "Glass Phantom Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "hero-chaos-demo-anim", group: "anim", file: "./assets/hero-chaos-demo-anim.png", label: "Chaos Demo Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "hero-data-breaker-anim", group: "anim", file: "./assets/hero-data-breaker-anim.png", label: "Data Breaker Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "boss-mr-data-anim", group: "anim", file: "./assets/boss-mr-data-anim.png", label: "Mr. Data Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "boss-mr-data-overclock-anim", group: "anim", file: "./assets/boss-mr-data-overclock-anim.png", label: "Mr. Data P3 Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "boss-subroutine-anim", group: "anim", file: "./assets/boss-subroutine-anim.png", label: "Sub-Routine Alpha Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "enemy-swarmer-anim", group: "anim", file: "./assets/enemy-swarmer-anim.png", label: "Swarmer Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "enemy-brute-anim", group: "anim", file: "./assets/enemy-brute-anim.png", label: "Brute Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "enemy-charger-anim", group: "anim", file: "./assets/enemy-charger-anim.png", label: "Charger Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "enemy-sniper-anim", group: "anim", file: "./assets/enemy-sniper-anim.png", label: "Sniper Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "enemy-splitter-anim", group: "anim", file: "./assets/enemy-splitter-anim.png", label: "Splitter Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "enemy-shield-drone-anim", group: "anim", file: "./assets/enemy-shield-drone-anim.png", label: "Logic Drone Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "enemy-elite-anim", group: "anim", file: "./assets/enemy-elite-anim.png", label: "Elite Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "enemy-orbiter-anim", group: "anim", file: "./assets/enemy-orbiter-anim.png", label: "Orbiter Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "enemy-goblin-anim", group: "anim", file: "./assets/enemy-goblin-anim.png", label: "Scrap Runner Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "enemy-sky-striker-anim", group: "anim", file: "./assets/enemy-sky-striker-anim.png", label: "Sky-Striker Anim", frames: 4, chroma: false, hiddenInStudio: true },
    { key: "enemy-dive-hawk-anim", group: "anim", file: "./assets/enemy-dive-hawk-anim.png", label: "Dive-Hawk Anim", frames: 4, chroma: false, hiddenInStudio: true },

    { key: "prop-logic-core", group: "props", file: "./assets/prop-logic-core.png", label: "Logic Core", chroma: true },
    { key: "prop-crate", group: "props", file: "./assets/prop-crate.png", label: "Supply Crate", chroma: true },
    { key: "prop-shrine", group: "props", file: "./assets/prop-shrine.png", label: "Power Shrine", chroma: true },
    { key: "prop-turret", group: "props", file: "./assets/prop-turret.png", label: "Sentry Turret", chroma: true },
    { key: "prop-drone", group: "props", file: "./assets/prop-drone.png", label: "Wingman Drone", chroma: true },

    { key: "weapon-pulse-smg", group: "weapons", file: "./assets/weapon-pulse-smg.png", label: "Pulse SMG", chroma: true },
    { key: "weapon-mega-mallet", group: "weapons", file: "./assets/weapon-mega-mallet.png", label: "Mega Mallet", chroma: true },
    { key: "weapon-scatter-cannon", group: "weapons", file: "./assets/weapon-scatter-cannon.png", label: "Scatter Cannon", chroma: true },
    { key: "weapon-arc-tesla", group: "weapons", file: "./assets/weapon-arc-tesla.png", label: "Arc Tesla", chroma: true },
    { key: "weapon-ricochet-disc", group: "weapons", file: "./assets/weapon-ricochet-disc.png", label: "Ricochet Disc", chroma: true },
    { key: "weapon-plasma-railgun", group: "weapons", file: "./assets/weapon-plasma-railgun.png", label: "Plasma Railgun", chroma: true },
    { key: "weapon-orbital-saw", group: "weapons", file: "./assets/weapon-orbital-saw.png", label: "Orbital Saw", chroma: true },
    { key: "weapon-cluster-mortar", group: "weapons", file: "./assets/weapon-cluster-mortar.png", label: "Cluster Mortar", chroma: true },
    { key: "weapon-frost-needle", group: "weapons", file: "./assets/weapon-frost-needle.png", label: "Frost Needle", chroma: true },
    { key: "weapon-flame-torch", group: "weapons", file: "./assets/weapon-flame-torch.png", label: "Flame Torch", chroma: true },
    { key: "weapon-turret-pod", group: "weapons", file: "./assets/weapon-turret-pod.png", label: "Turret Pod", chroma: true },
    { key: "weapon-positronic-disruptor", group: "weapons", file: "./assets/weapon-positronic-disruptor.png", label: "Positronic Disruptor", chroma: true },
  ];

  function createSpriteAtlas(opts = {}) {
    const manifest = MANIFEST.map((m) => ({ ...m }));
    const customUrls = new Map();
    const images = new Map();
    const flashCache = new Map();
    const tintCache = new Map();
    const glowCache = new Map();
    const biomeFloorCache = new Map();
    const platTexCache = new Map();
    const pillarTexCache = new Map();
    let tintQueue = [];
    let floorPattern = null;
    let floorPatternCtx = null;
    let loadedCount = 0;
    let totalCount = manifest.length;
    const onLoad = typeof opts.onLoad === "function" ? opts.onLoad : () => {};

    function canUseDom() {
      return typeof Image === "function" && typeof document !== "undefined";
    }

    function buildTintedCanvas(img, color) {
      if (!canUseDom() || !img || !img.naturalWidth || !img.naturalHeight) return null;
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const cx = c.getContext("2d");
      if (!cx) return null;
      cx.imageSmoothingEnabled = true;
      cx.imageSmoothingQuality = "high";
      cx.drawImage(img, 0, 0);
      cx.globalCompositeOperation = "source-in";
      cx.fillStyle = color;
      cx.fillRect(0, 0, c.width, c.height);
      return c;
    }

    function loadKey(key, url) {
      if (!canUseDom() || !url) return;
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        images.set(key, img);
        flashCache.delete(key);
        for (const k of Array.from(tintCache.keys())) {
          if (k.startsWith(`${key}::`)) tintCache.delete(k);
        }
        if (key === "arena-floor") {
          floorPattern = null;
          floorPatternCtx = null;
        }
        loadedCount = images.size;
        onLoad(key, img);
      };
      img.onerror = () => {
        loadedCount = images.size;
      };
      img.src = url;
    }

    function preloadAll() {
      if (!canUseDom()) return;
      for (const item of manifest) {
        loadKey(item.key, customUrls.get(item.key) || item.file);
      }
    }

    function get(key) {
      const img = images.get(key);
      if (img && img.complete && img.naturalWidth > 0) return img;
      return null;
    }

    function getUrl(key) {
      if (customUrls.has(key)) return customUrls.get(key);
      const item = manifest.find((m) => m.key === key);
      return item ? item.file : "";
    }

    function getFlash(key) {
      if (flashCache.has(key)) return flashCache.get(key);
      const img = get(key);
      if (!img) return null;
      const c = buildTintedCanvas(img, "#ffffff");
      if (c) flashCache.set(key, c);
      return c;
    }

    function getTinted(key, color) {
      const cacheKey = `${key}::${color}`;
      if (tintCache.has(cacheKey)) return tintCache.get(cacheKey);
      const img = get(key);
      if (!img) return null;
      const c = buildTintedCanvas(img, color);
      if (c) tintCache.set(cacheKey, c);
      return c;
    }

    function getGlowStamp(color) {
      const key = String(color || "#f97316");
      if (glowCache.has(key)) return glowCache.get(key);
      if (!canUseDom()) return null;
      const c = document.createElement("canvas");
      c.width = 64;
      c.height = 64;
      const cx = c.getContext("2d");
      if (!cx) return null;
      const g = cx.createRadialGradient(32, 32, 2, 32, 32, 32);
      g.addColorStop(0, key);
      g.addColorStop(1, "rgba(0,0,0,0)");
      cx.fillStyle = g;
      cx.fillRect(0, 0, 64, 64);
      glowCache.set(key, c);
      return c;
    }

    function getBiomeFloorTile(biomeKey, tintColor) {
      const ck = String(biomeKey || "f1") + "::" + String(tintColor || "");
      if (biomeFloorCache.has(ck)) return biomeFloorCache.get(ck);
      const img = get("arena-floor");
      if (!img || !canUseDom()) return null;
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      const cx = c.getContext("2d");
      if (!cx) return img;
      cx.drawImage(img, 0, 0, 512, 512);
      if (tintColor) {
        cx.globalCompositeOperation = "soft-light";
        cx.fillStyle = tintColor;
        cx.fillRect(0, 0, 512, 512);
        cx.globalCompositeOperation = "source-over";
      }
      cx.fillStyle = "rgba(255,250,235,0.08)";
      cx.fillRect(0, 0, 512, 512);
      biomeFloorCache.set(ck, c);
      return c;
    }

    function getPlatformTextures(biomeKey, tier, accentColor, trimColor) {
      const t = Math.max(0, Math.min(2, tier || 0));
      const ck = String(biomeKey || "f1") + "::t" + String(t) + "::" + String(accentColor || "") + "::" + String(trimColor || "");
      if (platTexCache.has(ck)) return platTexCache.get(ck);
      if (!canUseDom()) return null;

      // Biome/tier surface palettes — cohesive clockwork/sky-steel/royal-sanctum instead of flat color blobs
      const palettes = [
        { glaze: "rgba(16,94,68,0.50)", metalA: "#334155", metalB: "#1e293b", rib: "#475569", trim: trimColor || "#6ee7b7", vent: accentColor || "#10b981" },
        { glaze: "rgba(14,82,128,0.54)", metalA: "#2b425c", metalB: "#17253d", rib: "#38bdf8", trim: trimColor || "#67e8f9", vent: "#38bdf8" },
        { glaze: "rgba(88,28,135,0.58)", metalA: "#3b235a", metalB: "#1e1233", rib: "#a855f7", trim: trimColor || "#fde047", vent: "#facc15" },
      ];
      const pal = palettes[t];
      const floorImg = get("arena-floor");

      // 1. TOP DECK (256x256): scaled metal hex plate + tier glaze + recessed inner panel + corner rivets + sheen
      const top = document.createElement("canvas");
      top.width = 256;
      top.height = 256;
      const tcx = top.getContext("2d");
      if (tcx) {
        if (floorImg) {
          tcx.drawImage(floorImg, 0, 0, 256, 256);
        } else {
          tcx.fillStyle = pal.metalA;
          tcx.fillRect(0, 0, 256, 256);
        }
        tcx.fillStyle = pal.glaze;
        tcx.fillRect(0, 0, 256, 256);
        // Conduit cross-lines
        tcx.strokeStyle = pal.vent;
        tcx.globalAlpha = 0.28;
        tcx.lineWidth = 3;
        tcx.beginPath();
        tcx.moveTo(0, 128); tcx.lineTo(256, 128);
        tcx.moveTo(128, 0); tcx.lineTo(128, 256);
        tcx.stroke();
        tcx.globalAlpha = 1;
        // Beveled recessed inner deck frame
        tcx.strokeStyle = "rgba(15,23,42,0.58)";
        tcx.lineWidth = 10;
        tcx.strokeRect(10, 10, 236, 236);
        tcx.strokeStyle = pal.trim;
        tcx.globalAlpha = 0.72;
        tcx.lineWidth = 3;
        tcx.strokeRect(14, 14, 228, 228);
        tcx.globalAlpha = 1;
        // Diagonal sunlit sheen
        const sg = tcx.createLinearGradient(0, 0, 256, 256);
        sg.addColorStop(0, "rgba(255,255,255,0.22)");
        sg.addColorStop(0.45, "rgba(255,255,255,0.04)");
        sg.addColorStop(1, "rgba(0,0,0,0.20)");
        tcx.fillStyle = sg;
        tcx.fillRect(0, 0, 256, 256);
        // 4 Metallic corner bolts
        const rivets = [[24, 24], [232, 24], [24, 232], [232, 232]];
        for (let ri = 0; ri < rivets.length; ri += 1) {
          const rx = rivets[ri][0], ry = rivets[ri][1];
          tcx.fillStyle = "#0f172a";
          tcx.beginPath(); tcx.arc(rx + 1, ry + 1, 6, 0, Math.PI * 2); tcx.fill();
          tcx.fillStyle = "#e2e8f0";
          tcx.beginPath(); tcx.arc(rx, ry, 5, 0, Math.PI * 2); tcx.fill();
          tcx.fillStyle = pal.trim;
          tcx.beginPath(); tcx.arc(rx - 1, ry - 1, 2, 0, Math.PI * 2); tcx.fill();
        }
      }

      // 2. FRONT GIRDER FASCIA (256x64): riveted steel girder + I-beam ribs + glowing energy vents + cornice lip
      const front = document.createElement("canvas");
      front.width = 256;
      front.height = 64;
      const fcx = front.getContext("2d");
      if (fcx) {
        const fg = fcx.createLinearGradient(0, 0, 0, 64);
        fg.addColorStop(0, pal.metalA);
        fg.addColorStop(0.55, pal.metalB);
        fg.addColorStop(1, "#090d16");
        fcx.fillStyle = fg;
        fcx.fillRect(0, 0, 256, 64);
        // Upper beveled cornice lip
        fcx.fillStyle = pal.trim;
        fcx.globalAlpha = 0.85;
        fcx.fillRect(0, 0, 256, 5);
        fcx.globalAlpha = 1;
        // Vertical I-beam ribs
        fcx.fillStyle = "rgba(255,255,255,0.10)";
        for (let x = 32; x < 256; x += 64) {
          fcx.fillRect(x - 3, 6, 6, 52);
          fcx.fillStyle = "rgba(0,0,0,0.45)";
          fcx.fillRect(x + 3, 6, 2, 52);
          fcx.fillStyle = "rgba(255,255,255,0.10)";
        }
        // Horizontal glowing energy vents
        fcx.fillStyle = "rgba(0,0,0,0.55)";
        fcx.fillRect(10, 26, 236, 12);
        fcx.fillStyle = pal.vent;
        fcx.globalAlpha = 0.65;
        for (let x = 16; x < 240; x += 64) {
          fcx.fillRect(x, 29, 36, 6);
        }
        fcx.globalAlpha = 1;
        // Bottom trim bar & rivets
        fcx.fillStyle = "#475569";
        fcx.fillRect(0, 56, 256, 8);
        for (let x = 16; x < 256; x += 32) {
          fcx.fillStyle = "#cbd5e1";
          fcx.beginPath(); fcx.arc(x, 15, 2.2, 0, Math.PI * 2); fcx.fill();
          fcx.beginPath(); fcx.arc(x, 49, 2.2, 0, Math.PI * 2); fcx.fill();
        }
      }

      // 3. SIDE BULKHEAD (128x64)
      const side = document.createElement("canvas");
      side.width = 128;
      side.height = 64;
      const scx = side.getContext("2d");
      if (scx) {
        const sg2 = scx.createLinearGradient(0, 0, 0, 64);
        sg2.addColorStop(0, pal.metalB);
        sg2.addColorStop(1, "#050810");
        scx.fillStyle = sg2;
        scx.fillRect(0, 0, 128, 64);
        scx.fillStyle = pal.trim;
        scx.globalAlpha = 0.6;
        scx.fillRect(0, 0, 128, 4);
        scx.globalAlpha = 1;
        scx.strokeStyle = "rgba(148,163,184,0.28)";
        scx.lineWidth = 2;
        scx.strokeRect(8, 10, 112, 44);
        scx.fillStyle = pal.vent;
        scx.globalAlpha = 0.35;
        scx.fillRect(16, 28, 96, 6);
        scx.globalAlpha = 1;
      }

      const pack = { top, front, side };
      platTexCache.set(ck, pack);
      return pack;
    }

    function getPillarTextures(biomeKey, accentColor) {
      const ck = String(biomeKey || "f1") + "::" + String(accentColor || "");
      if (pillarTexCache.has(ck)) return pillarTexCache.get(ck);
      if (!canUseDom()) return null;

      const top = document.createElement("canvas");
      top.width = 96;
      top.height = 96;
      const tcx = top.getContext("2d");
      if (tcx) {
        tcx.fillStyle = "#334155";
        tcx.fillRect(0, 0, 96, 96);
        tcx.strokeStyle = "#cbd5e1";
        tcx.lineWidth = 6;
        tcx.strokeRect(4, 4, 88, 88);
        tcx.strokeStyle = accentColor || "#38bdf8";
        tcx.globalAlpha = 0.6;
        tcx.lineWidth = 3;
        tcx.strokeRect(18, 18, 60, 60);
        tcx.globalAlpha = 1;
      }

      const front = document.createElement("canvas");
      front.width = 96;
      front.height = 128;
      const fcx = front.getContext("2d");
      if (fcx) {
        const pg = fcx.createLinearGradient(0, 0, 96, 0);
        pg.addColorStop(0, "#0f172a");
        pg.addColorStop(0.5, "#334155");
        pg.addColorStop(1, "#0f172a");
        fcx.fillStyle = pg;
        fcx.fillRect(0, 0, 96, 128);
        // Glowing corner strips
        fcx.fillStyle = accentColor || "#38bdf8";
        fcx.globalAlpha = 0.55;
        fcx.fillRect(6, 8, 5, 112);
        fcx.fillRect(85, 8, 5, 112);
        fcx.globalAlpha = 1;
        // Horizontal girder bands
        fcx.fillStyle = "#475569";
        fcx.fillRect(0, 32, 96, 8);
        fcx.fillRect(0, 88, 96, 8);
      }

      const side = front;
      const pack = { top, front, side };
      pillarTexCache.set(ck, pack);
      return pack;
    }

    function queueTintWarmup(keys, color) {
      if (!Array.isArray(keys)) return;
      for (let i = 0; i < keys.length; i += 1) {
        const k = keys[i];
        if (!k) continue;
        const animKey = k + "-anim";
        if (!flashCache.has(animKey)) tintQueue.push({ key: animKey, color: null });
        if (color && !tintCache.has(animKey + "::" + color)) tintQueue.push({ key: animKey, color });
      }
    }

    function pumpTintWarmup() {
      if (tintQueue.length === 0) return;
      const job = tintQueue.shift();
      if (!job) return;
      if (!get(job.key)) {
        if (tintQueue.length < 24) tintQueue.push(job);
        return;
      }
      if (job.color) getTinted(job.key, job.color);
      else getFlash(job.key);
    }

    function getFloorPattern(ctx) {
      if (!ctx) return null;
      const img = get("arena-floor");
      if (!img) return null;
      if (floorPattern && floorPatternCtx === ctx) return floorPattern;
      try {
        floorPattern = ctx.createPattern(img, "repeat");
        floorPatternCtx = ctx;
      } catch {
        floorPattern = null;
      }
      return floorPattern;
    }

    function registerCustom(key, url) {
      if (!key || !url) return;
      customUrls.set(key, url);
      loadKey(key, url);
    }

    function drawAnimFrame(ctx, key, frameIndex, targetHeight, flash = false, flipX = false, frames = 4, tintColor = null, paperOpts = null) {
      const animKey = `${key}-anim`;
      const img = tintColor ? getTinted(animKey, tintColor) : (flash ? (getFlash(animKey) || get(animKey)) : get(animKey));
      if (!img) return false;
      const iw = img.naturalWidth || img.width || 1;
      const ih = img.naturalHeight || img.height || 1;
      const cellW = Math.floor(iw / frames);
      if (cellW <= 0) return false;
      const fi = Math.max(0, Math.min(frames - 1, Math.floor(frameIndex) || 0));
      const sx = fi * cellW;
      const scale = targetHeight / Math.max(1, ih);
      const dw = cellW * scale;
      const dh = ih * scale;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      if (flipX) ctx.scale(-1, 1);
      if (paperOpts && paperOpts.renderer && paperOpts.paperRim && !flash && !tintColor) {
        paperOpts.renderer.drawPaperActor(ctx, img, sx, 0, cellW, ih, {
          x: 0,
          y: dh * 0.38,
          w: dw,
          h: dh,
          anchorX: 0.5,
          anchorY: 1.0,
          paperRim: true,
          rimPx: paperOpts.rimPx || 3,
          rimColor: paperOpts.rimColor || "#f8f4e8",
          cacheKey: animKey + "#f" + fi,
          edgeDarken: paperOpts.edgeDarken || 0,
        });
      } else {
        // Bottom-center anchor so feet stay planted on the drop shadow
        ctx.drawImage(img, sx, 0, cellW, ih, -dw * 0.5, -dh * 0.62, dw, dh);
      }
      ctx.restore();
      return true;
    }

    function listManifest() {
      return manifest.filter((m) => !m.hiddenInStudio).map((m) => ({
        ...m,
        url: customUrls.get(m.key) || m.file,
        isCustom: customUrls.has(m.key),
        loaded: Boolean(get(m.key)),
      }));
    }

    function isReady() {
      return loadedCount >= Math.min(totalCount, 4);
    }

    if (opts.autoPreload !== false) {
      preloadAll();
    }

    return {
      get,
      getUrl,
      getFlash,
      getTinted,
      getGlowStamp,
      getBiomeFloorTile,
      getPlatformTextures,
      getPillarTextures,
      queueTintWarmup,
      pumpTintWarmup,
      getFloorPattern,
      drawAnimFrame,
      registerCustom,
      listManifest,
      isReady,
      preloadAll,
    };
  }

  return { createSpriteAtlas, MANIFEST };
});
