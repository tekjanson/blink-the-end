(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.B2eBostonOverworld = api;
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.bostonOverworld = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function () {
  "use strict";

  // WebView 74 safe: strict ES5 syntax (var/function only).
  // B2E Engine — Boston Overworld Floor 0 District Builders (15 atmospheric zones)

  var ALL_DISTRICTS = [
    "oak_home",
    "oak_avenue",
    "charles_bridge",
    "tower_gate",
    "beacon_hill",
    "state_house",
    "back_bay",
    "boston_common",
    "harborwalk",
    "south_station",
    "seaport_market",
    "esplanade_dock",
    "copley_library",
    "north_end_alley",
    "commonwealth_mall",
  ];

  function addStreetBase(makeBox, meshes, decals, lights, opts) {
    var o = opts || {};
    meshes.push(makeBox("road-main", "ground", -34, -0.30, 0.2, 34, 0.0, 5.4, { textureKey: "road-asphalt-dashes", color: [0.24, 0.25, 0.28], repeatU: 9, repeatV: 1, label: "Road 0.0m" }));
    meshes.push(makeBox("sidewalk-north", "sidewalk", -34, -0.30, -5.2, 34, 0.18, 0.2, { textureKey: "sidewalk-brick", color: [0.56, 0.44, 0.37], repeatU: 17, repeatV: 1.5, sideWalk: true, label: "Sidewalk +0.18m" }));
    meshes.push(makeBox("curb-north", "curb", -34, 0.0, 0.02, 34, 0.19, 0.24, { textureKey: "granite-curb", color: [0.64, 0.62, 0.59], repeatU: 28, repeatV: 1 }));
    meshes.push(makeBox("sidewalk-south", "sidewalk", -34, -0.30, 5.4, 34, 0.18, 14.5, { textureKey: "sidewalk-brick", color: [0.52, 0.41, 0.34], repeatU: 17, repeatV: 2.2, sideWalk: true }));
    meshes.push(makeBox("curb-south", "curb", -34, 0.0, 5.36, 34, 0.19, 5.58, { textureKey: "granite-curb", color: [0.62, 0.60, 0.57], repeatU: 28, repeatV: 1 }));
    meshes.push(makeBox("wall-south-low", "wall", -34, 0.18, 9.2, 34, 0.72, 9.8, { textureKey: "granite-curb", color: [0.32, 0.27, 0.25], repeatU: 22, repeatV: 0.5 }));
    if (!o.skipNorthWall) {
      var nb = { textureKey: "brownstone-facade", color: [0.58, 0.30, 0.24], repeatU: 8.5, repeatV: 1.0, label: "Brownstone 6.0m" };
      var nc = { textureKey: "granite-curb", color: [0.46, 0.43, 0.40], repeatU: 22, repeatV: 0.5 };
      if (o.openNorth) {
        var nbW = Object.assign({}, nb, { repeatU: 3.8 });
        var ncW = Object.assign({}, nc, { repeatU: 10 });
        meshes.push(makeBox("wall-north-w", "wall", -34, 0.18, -6.2, -3.4, 6.2, -5.0, nbW), makeBox("wall-north-e", "wall", 3.4, 0.18, -6.2, 34, 6.2, -5.0, nbW));
        meshes.push(makeBox("cornice-w", "trim", -34, 6.05, -6.3, -3.4, 6.45, -4.78, ncW), makeBox("cornice-e", "trim", 3.4, 6.05, -6.3, 34, 6.45, -4.78, ncW));
      } else {
        meshes.push(makeBox("wall-north-brownstone", "wall", -34, 0.18, -6.2, 34, 6.2, -5.0, nb));
        meshes.push(makeBox("wall-north-cornice", "trim", -34, 6.05, -6.3, 34, 6.45, -4.78, nc));
      }
    }
    decals.push({ key: "decal-leaves", x: -13.0, y: 0.19, z: -0.35, w: 2.3, d: 1.5, alpha: 0.90 });
    decals.push({ key: "decal-leaves", x: -2.2, y: 0.015, z: 0.85, w: 2.1, d: 1.4, alpha: 0.85 });
    decals.push({ key: "decal-leaves", x: 10.6, y: 0.19, z: -0.38, w: 2.4, d: 1.5, alpha: 0.92 });
    decals.push({ key: "decal-puddle", x: 4.5, y: 0.014, z: 3.1, w: 3.0, d: 1.9, alpha: 0.34 });
    void lights;
  }

  function buildDistrictSpec(archetype, deps, doorMask) {
    var d = deps || {};
    var makeBox = d.makeBox;
    var ARTHUR_HEIGHT_M = typeof d.ARTHUR_HEIGHT_M === "number" ? d.ARTHUR_HEIGHT_M : 1.80;
    var arch = archetype || "oak_home";
    var meshes = [];
    var decals = [];
    var standees = [];
    var lights = [];
    var groundZones = [];
    var doors = 10;
    var walk = { minX: -16.8, maxX: 16.8, minZ: -4.1, maxZ: 6.4 };
    var title = "OAK STREET HOME";
    var hasN = typeof doorMask === "number" && (doorMask & 1);
    var n, tier, rad, cp;

    if (arch === "oak_home") {
      doors = 2; title = "OAK STREET — HOME";
      groundZones = [{ x0: -34, x1: 34, z0: -10, z1: 0.2, y: 0.18 }, { x0: -34, x1: 34, z0: 5.4, z1: 12, y: 0.18 }];
      addStreetBase(makeBox, meshes, decals, lights);
      standees.push(
        { id: "oak-door", key: "front-oak-door", kind: "landmark", label: "Oak St #14", x: -9.2, z: -4.78, height_m: 3.55, aspect: 0.715, projection: "front_0deg", solidW_m: 2.4, solidD_m: 0.6, noShadow: true },
        { id: "oak-tree-w", key: "front-boston-tree", kind: "prop", x: -13.6, z: -3.55, height_m: 5.1, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "oak-hedge-c", key: "front-park-hedge", kind: "prop", x: -4.2, z: -4.25, height_m: 1.35, aspect: 3.092, projection: "front_0deg", solidW_m: 3.8, solidD_m: 0.55 },
        { id: "oak-tree-e", key: "front-boston-tree", kind: "prop", x: 12.8, z: -3.55, height_m: 5.2, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "cookie-tin", key: "front-cookie-tin", kind: "prop", label: "Cookie Tin 0.4m", x: -8.9, z: -3.45, height_m: 0.42, aspect: 1.662, projection: "front_0deg", solidW_m: 0, solidD_m: 0 },
        { id: "home-bench", key: "front-park-bench", kind: "prop", label: "Bench 0.95m", x: 1.2, z: -3.75, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "lamp-nw", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: -3.0, z: -0.55, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "lamp-ne", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: 8.6, z: -0.55, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "lamp-se", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: 8.6, z: 6.10, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -9.0, y: 2.3, z: -4.2, color: [1.0, 0.78, 0.42], radius: 9.0, intensity: 1.25 }, { x: -3.0, y: 3.1, z: -0.55, color: [1.0, 0.76, 0.38], radius: 10.0, intensity: 1.1 }, { x: 8.6, y: 3.1, z: -0.55, color: [1.0, 0.76, 0.38], radius: 10.0, intensity: 1.1 });
      decals.push({ key: "decal-grate", x: -5.2, y: 0.015, z: 0.9, w: 1.8, d: 1.2, alpha: 0.9 });
    } else if (arch === "oak_avenue") {
      doors = 10; title = "OAK STREET AVENUE";
      groundZones = [{ x0: -34, x1: 34, z0: -10, z1: 0.2, y: 0.18 }, { x0: -34, x1: 34, z0: 5.4, z1: 12, y: 0.18 }];
      addStreetBase(makeBox, meshes, decals, lights);
      standees.push(
        { id: "ave-tree-w", key: "front-boston-tree", kind: "prop", x: -13.2, z: -3.55, height_m: 5.0, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "ave-hedge-c", key: "front-park-hedge", kind: "prop", x: 3.4, z: -4.25, height_m: 1.35, aspect: 3.092, projection: "front_0deg", solidW_m: 3.8, solidD_m: 0.55 },
        { id: "ave-tree-e", key: "front-boston-tree", kind: "prop", x: 13.4, z: -3.55, height_m: 5.2, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "ave-bench", key: "front-park-bench", kind: "prop", label: "Bench 0.95m", x: -7.8, z: -3.75, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "ave-barrier", key: "prop-jersey-barrier", kind: "prop", label: "Barrier 1.0m", x: 6.8, z: 2.2, height_m: 1.00, aspect: 1.95, projection: "front_0deg", solidW_m: 2.0, solidD_m: 0.68 },
        { id: "ave-crate-deco", key: "prop-salvage-crate", kind: "prop", label: "Crate 0.85m", x: -2.0, z: -2.75, height_m: 0.85, aspect: 1.12, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.85 },
        { id: "ave-drum-deco", key: "prop-fuel-drum", kind: "prop", label: "Drum 0.95m", x: 8.6, z: -2.85, height_m: 0.95, aspect: 0.72, projection: "front_0deg", solidW_m: 0.72, solidD_m: 0.72 },
        { id: "lamp-1", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: -11.8, z: -0.55, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "lamp-2", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: 1.2, z: -0.55, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "lamp-3", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: 11.4, z: 6.10, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -11.8, y: 3.1, z: -0.55, color: [1.0, 0.76, 0.38], radius: 10.0, intensity: 1.1 }, { x: 1.2, y: 3.1, z: -0.55, color: [1.0, 0.76, 0.38], radius: 10.0, intensity: 1.1 }, { x: 11.4, y: 3.1, z: 6.10, color: [1.0, 0.74, 0.36], radius: 9.5, intensity: 1.0 });
      decals.push({ key: "decal-grate", x: -0.6, y: 0.015, z: 2.8, w: 2.0, d: 1.35, alpha: 0.9 });
    } else if (arch === "charles_bridge") {
      doors = 10; title = "CHARLES RIVER FOOTBRIDGE";
      walk = { minX: -16.8, maxX: 16.8, minZ: -3.2, maxZ: 4.5 };
      meshes.push(
        makeBox("river-water", "water", -34, -1.8, -14, 34, -1.35, 14, { textureKey: "river-water", color: [0.16, 0.30, 0.42], repeatU: 12, repeatV: 5, wave: true, label: "River -1.4m" }),
        makeBox("far-embankment", "wall", -34, -1.35, -11.8, 34, 0.35, -9.8, { textureKey: "granite-curb", color: [0.42, 0.40, 0.38], repeatU: 16, repeatV: 1 }),
        makeBox("far-skyline", "wall", -34, 0.35, -13.0, 34, 5.2, -11.4, { textureKey: "brownstone-facade", color: [0.36, 0.28, 0.28], repeatU: 8.5, repeatV: 1.0 }),
        makeBox("bridge-deck", "ground", -34, -0.45, -4.0, 34, 0.0, 5.2, { textureKey: "sidewalk-brick", color: [0.56, 0.49, 0.43], repeatU: 14, repeatV: 2.2, label: "Bridge 0.0m" }),
        makeBox("pier-w", "pillar", -10.5, -1.7, -4.2, -8.8, -0.45, 5.4, { textureKey: "granite-curb", color: [0.44, 0.42, 0.40], repeatU: 1, repeatV: 1 }),
        makeBox("pier-c", "pillar", -0.8, -1.7, -4.2, 0.8, -0.45, 5.4, { textureKey: "granite-curb", color: [0.44, 0.42, 0.40], repeatU: 1, repeatV: 1 }),
        makeBox("pier-e", "pillar", 8.8, -1.7, -4.2, 10.5, -0.45, 5.4, { textureKey: "granite-curb", color: [0.44, 0.42, 0.40], repeatU: 1, repeatV: 1 }),
        makeBox("parapet-north-base", "wall", -34, 0.0, -4.15, 34, 0.45, -3.65, { textureKey: "granite-curb", color: [0.56, 0.54, 0.51], repeatU: 22, repeatV: 0.4 }),
        makeBox("parapet-north-rail", "railing", -34, 0.45, -4.00, 34, 0.98, -3.80, { textureKey: "iron-railing", color: [0.22, 0.25, 0.26], repeatU: 26, repeatV: 0.6 }),
        makeBox("parapet-south-base", "wall", -34, 0.0, 4.85, 34, 0.45, 5.30, { textureKey: "granite-curb", color: [0.52, 0.50, 0.48], repeatU: 22, repeatV: 0.4 }),
        makeBox("bridge-south-apron", "water", -34, -1.8, 5.30, 34, -1.34, 15.0, { textureKey: "river-water", color: [0.16, 0.30, 0.42], repeatU: 12, repeatV: 3, wave: true })
      );
      standees.push(
        { id: "arthur-npc", key: "prop-arthur-npc", kind: "humanoid", role: "npc", label: "Arthur 1.80m", x: -5.2, z: -0.6, height_m: ARTHUR_HEIGHT_M, aspect: 0.449, projection: "front_0deg", solidW_m: 0.85, solidD_m: 0.65 },
        { id: "bridge-bench", key: "front-park-bench", kind: "prop", label: "Bench 0.95m", x: -1.6, z: -2.95, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "blamp-1", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: -11.0, z: -3.25, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "blamp-2", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: 1.5, z: -3.25, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "blamp-3", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: 11.2, z: -3.25, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -11.0, y: 3.1, z: -3.25, color: [1.0, 0.78, 0.44], radius: 10.0, intensity: 1.2 }, { x: -5.2, y: 2.8, z: -0.6, color: [1.0, 0.85, 0.52], radius: 8.5, intensity: 0.95 }, { x: 1.5, y: 3.1, z: -3.25, color: [1.0, 0.78, 0.44], radius: 10.0, intensity: 1.2 }, { x: 11.2, y: 3.1, z: -3.25, color: [1.0, 0.78, 0.44], radius: 10.0, intensity: 1.2 });
      decals.push({ key: "decal-leaves", x: -8.0, y: 0.015, z: -2.6, w: 2.1, d: 1.4, alpha: 0.85 }, { key: "decal-leaves", x: 5.8, y: 0.015, z: 3.5, w: 2.2, d: 1.4, alpha: 0.88 });
    } else if (arch === "tower_gate") {
      doors = 8; title = "STEWARD TOWER GATE";
      walk = { minX: -16.8, maxX: 16.8, minZ: -1.6, maxZ: 6.2 };
      groundZones = [{ x0: -34, x1: 34, z0: -10, z1: 0.2, y: 0.18 }, { x0: -34, x1: 34, z0: 5.4, z1: 12, y: 0.18 }];
      addStreetBase(makeBox, meshes, decals, lights, { skipNorthWall: true });
      meshes.push(
        makeBox("tower-plaza", "ground", -34, -0.26, -3.0, 34, 0.185, 0.2, { textureKey: "sidewalk-brick", color: [0.49, 0.46, 0.43], repeatU: 15, repeatV: 1.5, sideWalk: true, label: "Tower Plaza +0.18m" }),
        makeBox("wall-gate-west", "gate_wall", -34.0, 0.18, -3.45, 2.8, 3.85, -2.55, { textureKey: "plain-brick", color: [0.46, 0.25, 0.22], repeatU: 16.0, repeatV: 1.9, label: "Gate Wall W" }),
        makeBox("wall-gate-east", "gate_wall", 7.6, 0.18, -3.45, 34.0, 3.85, -2.55, { textureKey: "plain-brick", color: [0.46, 0.25, 0.22], repeatU: 12.0, repeatV: 1.9, label: "Gate Wall E" }),
        makeBox("wall-cap-west", "trim", -34.0, 3.85, -3.55, 2.9, 4.10, -2.42, { textureKey: "granite-curb", color: [0.54, 0.51, 0.48], repeatU: 14, repeatV: 0.4 }),
        makeBox("wall-cap-east", "trim", 7.5, 3.85, -3.55, 34.0, 4.10, -2.42, { textureKey: "granite-curb", color: [0.54, 0.51, 0.48], repeatU: 10, repeatV: 0.4 }),
        makeBox("tower-courtyard-floor", "ground", 2.0, -0.10, -10.5, 8.6, 0.18, -2.8, { textureKey: "granite-curb", color: [0.30, 0.30, 0.31], repeatU: 3, repeatV: 3 }),
        makeBox("tower-rear-facade", "wall", -34.0, 0.18, -9.8, 34.0, 6.2, -8.4, { textureKey: "limestone-ashlar", color: [0.18, 0.21, 0.28], repeatU: 9.0, repeatV: 1.2, label: "Steward Wall" }),
        makeBox("tower-spire-base", "wall", 2.2, 0.18, -14.2, 8.2, 12.5, -11.4, { textureKey: "limestone-ashlar", color: [0.14, 0.18, 0.26], repeatU: 2.0, repeatV: 3.0, label: "Steward Tower" }),
        makeBox("tower-spire-crown", "trim", 3.6, 12.5, -13.6, 6.8, 16.0, -12.0, { textureKey: "granite-curb", color: [0.20, 0.26, 0.36], repeatU: 1.0, repeatV: 1.5 }),
        makeBox("tower-beacon-ring", "trim", 4.1, 13.8, -12.1, 6.3, 14.3, -11.8, { color: [0.24, 0.78, 0.98] })
      );
      standees.push(
        { id: "steward-gate", key: "front-tower-gate", kind: "gate", label: "Gate 3.85m", x: 5.2, z: -2.40, height_m: 4.15, aspect: 1.084, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "gate-bench", key: "front-park-bench", kind: "prop", label: "Bench 0.95m", x: -3.8, z: -1.85, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "glamp-1", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: -8.6, z: -0.55, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "glamp-2", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: 0.6, z: -0.55, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "glamp-3", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: 9.8, z: -0.55, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: 5.2, y: 3.2, z: -2.1, color: [1.0, 0.80, 0.44], radius: 12.0, intensity: 1.5 }, { x: 0.6, y: 3.1, z: -0.55, color: [1.0, 0.76, 0.38], radius: 10.0, intensity: 1.1 }, { x: 9.8, y: 3.1, z: -0.55, color: [1.0, 0.76, 0.38], radius: 10.0, intensity: 1.1 });
    } else if (arch === "beacon_hill" || arch === "state_house") {
      var dome = arch === "state_house";
      title = dome ? "MASSACHUSETTS STATE HOUSE" : "BEACON HILL";
      doors = dome ? 12 : 6;
      addStreetBase(makeBox, meshes, decals, lights);
      groundZones = [{ x0: -34, x1: 34, z0: -10, z1: 0.2, y: 0.18 }, { x0: -34, x1: 34, z0: 5.4, z1: 12, y: 0.18 }];
      if (dome) {
        standees.push(
          { id: "state-house-facade", key: "front-state-house-dome", kind: "landmark", label: "State House", x: 0, z: -4.85, height_m: 6.2, aspect: 1.297, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
          { id: "sh-hedge-w", key: "front-park-hedge", kind: "prop", x: -6.8, z: -3.65, height_m: 1.35, aspect: 3.092, projection: "front_0deg", solidW_m: 3.8, solidD_m: 0.55 },
          { id: "sh-hedge-e", key: "front-park-hedge", kind: "prop", x: 6.8, z: -3.65, height_m: 1.35, aspect: 3.092, projection: "front_0deg", solidW_m: 3.8, solidD_m: 0.55 },
          { id: "sh-tree-w", key: "front-boston-tree", kind: "prop", x: -11.4, z: -3.45, height_m: 5.3, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
          { id: "sh-tree-e", key: "front-boston-tree", kind: "prop", x: 11.4, z: -3.45, height_m: 5.3, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 }
        );
      } else {
        standees.push(
          { id: "bh-hedge", key: "front-park-hedge", kind: "prop", x: 2.6, z: -4.1, height_m: 1.35, aspect: 3.092, projection: "front_0deg", solidW_m: 3.8, solidD_m: 0.55 },
          { id: "bh-tree-w", key: "front-boston-tree", kind: "prop", x: -8.2, z: -3.55, height_m: 5.1, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
          { id: "bh-tree-e", key: "front-boston-tree", kind: "prop", x: 8.6, z: -3.55, height_m: 5.1, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 }
        );
      }
      standees.push(
        { id: "hill-bench", key: "front-park-bench", kind: "prop", x: -5, z: -2, height_m: 0.95, aspect: 1.719, solidW_m: 1.75, solidD_m: 0.65 },
        { id: "hill-l1", key: "prop-lamp-post", kind: "prop", x: -10.5, z: -0.55, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 },
        { id: "hill-l2", key: "prop-lamp-post", kind: "prop", x: 10.5, z: -0.55, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: 0, y: 4, z: -3, color: [1, 0.82, 0.52], radius: 12, intensity: 1.25 });
    } else if (arch === "back_bay") {
      doors = 14; title = "BACK BAY BOULEVARD";
      groundZones = [{ x0: -34, x1: 34, z0: -10, z1: 0.2, y: 0.18 }, { x0: -34, x1: 34, z0: 5.4, z1: 12, y: 0.18 }];
      addStreetBase(makeBox, meshes, decals, lights);
      standees.push(
        { id: "bb-tree-w", key: "front-boston-tree", kind: "prop", x: -13.0, z: -3.55, height_m: 5.2, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "bb-hedge-c", key: "front-park-hedge", kind: "prop", x: -1.4, z: -4.25, height_m: 1.35, aspect: 3.092, projection: "front_0deg", solidW_m: 3.8, solidD_m: 0.55 },
        { id: "bb-tree-e", key: "front-boston-tree", kind: "prop", x: 12.6, z: -3.55, height_m: 5.1, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "bb-bench", key: "front-park-bench", kind: "prop", label: "Bench", x: -7.5, z: -3.6, height_m: 0.95, aspect: 1.719, solidW_m: 1.75, solidD_m: 0.65 },
        { id: "bb-crate", key: "prop-salvage-crate", kind: "prop", label: "Crate", x: 7.4, z: -2.8, height_m: 0.85, aspect: 1.12, solidW_m: 0.95, solidD_m: 0.85 },
        { id: "bb-l1", key: "prop-lamp-post", kind: "prop", x: -10.5, z: -0.55, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 },
        { id: "bb-l2", key: "prop-lamp-post", kind: "prop", x: 2.2, z: -0.55, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 },
        { id: "bb-l3", key: "prop-lamp-post", kind: "prop", x: 10.5, z: 6.1, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -10.5, y: 3.1, z: -0.55, color: [1, 0.78, 0.42], radius: 11, intensity: 1.25 }, { x: 2.2, y: 3.1, z: -0.55, color: [1, 0.78, 0.42], radius: 11, intensity: 1.25 }, { x: 10.5, y: 3.1, z: 6.1, color: [1, 0.74, 0.38], radius: 10, intensity: 1.1 });
    } else if (arch === "boston_common") {
      doors = 14; title = "BOSTON COMMON";
      groundZones = [{ x0: -34, x1: 34, z0: -10, z1: -0.4, y: 0.14 }, { x0: -34, x1: 34, z0: 5.2, z1: 12, y: 0.14 }];
      meshes.push(
        makeBox("common-lawn-n", "ground", -34, -0.3, -10, 34, 0.14, -0.4, { textureKey: "park-grass", color: [0.68, 0.80, 0.64], repeatU: 11, repeatV: 3 }),
        makeBox("common-path", "ground", -34, -0.3, -0.4, 34, 0.0, 5.2, { textureKey: "sidewalk-brick", color: [0.58, 0.46, 0.38], repeatU: 16, repeatV: 2 }),
        makeBox("common-lawn-s", "ground", -34, -0.3, 5.2, 34, 0.14, 10, { textureKey: "park-grass", color: [0.62, 0.74, 0.58], repeatU: 11, repeatV: 2 }),
        makeBox("common-fence", "railing", -34, 0.14, -7.4, 34, 1.05, -7.1, { textureKey: "iron-railing", color: [0.20, 0.24, 0.24], repeatU: 24, repeatV: 0.6 })
      );
      standees.push(
        { id: "cm-monument", key: "front-mall-monument", kind: "landmark", label: "Common Memorial", x: 0, z: -3.2, height_m: 4.1, aspect: 0.562, projection: "front_0deg", solidW_m: 2.1, solidD_m: 1.35 },
        { id: "cm-hedge-w", key: "front-park-hedge", kind: "prop", x: -6.2, z: -4.2, height_m: 1.4, aspect: 3.092, projection: "front_0deg", solidW_m: 4.0, solidD_m: 0.60 },
        { id: "cm-hedge-e", key: "front-park-hedge", kind: "prop", x: 6.2, z: -4.2, height_m: 1.4, aspect: 3.092, projection: "front_0deg", solidW_m: 4.0, solidD_m: 0.60 },
        { id: "cm-tree-1", key: "front-boston-tree", kind: "prop", x: -12.6, z: -5.2, height_m: 5.5, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "cm-tree-2", key: "front-boston-tree", kind: "prop", x: -4.2, z: -5.6, height_m: 5.2, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "cm-tree-3", key: "front-boston-tree", kind: "prop", x: 4.2, z: -5.6, height_m: 5.2, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "cm-tree-4", key: "front-boston-tree", kind: "prop", x: 12.6, z: -5.2, height_m: 5.5, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "cm-b1", key: "front-park-bench", kind: "prop", x: -6.5, z: -1.6, height_m: 0.95, aspect: 1.719, solidW_m: 1.75, solidD_m: 0.65 },
        { id: "cm-b2", key: "front-park-bench", kind: "prop", x: 6.0, z: -1.6, height_m: 0.95, aspect: 1.719, solidW_m: 1.75, solidD_m: 0.65 },
        { id: "cm-l1", key: "prop-lamp-post", kind: "prop", x: -10, z: -0.9, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 },
        { id: "cm-l2", key: "prop-lamp-post", kind: "prop", x: 0, z: -0.9, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 },
        { id: "cm-l3", key: "prop-lamp-post", kind: "prop", x: 10, z: -0.9, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -10, y: 3.1, z: -0.9, color: [1, 0.84, 0.50], radius: 11, intensity: 1.25 }, { x: 0, y: 3.1, z: -0.9, color: [1, 0.84, 0.50], radius: 12, intensity: 1.35 }, { x: 10, y: 3.1, z: -0.9, color: [1, 0.84, 0.50], radius: 11, intensity: 1.25 });
      decals.push({ key: "decal-leaves", x: -4.2, y: 0.015, z: 1.2, w: 2.5, d: 1.6, alpha: 0.9 }, { key: "decal-leaves", x: 4.5, y: 0.015, z: 3.6, w: 2.4, d: 1.5, alpha: 0.88 });
    } else if (arch === "harborwalk") {
      doors = 12; title = "BOSTON HARBORWALK"; walk = { minX: -16.8, maxX: 16.4, minZ: -3.4, maxZ: 5.8 };
      meshes.push(
        makeBox("harbor-water", "water", -34, -1.8, -14, 34, -1.25, 12, { textureKey: "river-water", color: [0.13, 0.28, 0.42], repeatU: 13, repeatV: 5, wave: true }),
        makeBox("harbor-pier", "ground", -34, -0.45, -4.2, 20, 0.0, 6.6, { textureKey: "sidewalk-brick", color: [0.54, 0.48, 0.43], repeatU: 14, repeatV: 2.6 }),
        makeBox("harbor-rail-n", "railing", -34, 0.0, -4.2, 20, 1.0, -3.85, { textureKey: "iron-railing", color: [0.22, 0.25, 0.27], repeatU: 24, repeatV: 0.6 }),
        makeBox("harbor-rail-e", "railing", 19.6, 0.0, -4.2, 20, 1.0, 6.6, { textureKey: "iron-railing", color: [0.22, 0.25, 0.27], repeatU: 5, repeatV: 0.6 })
      );
      standees.push(
        { id: "hb-bol-w", key: "front-harbor-bollard", kind: "prop", x: -7.8, z: -3.3, height_m: 0.85, aspect: 1.219, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "hb-bol-c", key: "front-harbor-bollard", kind: "prop", x: 1.0, z: -3.3, height_m: 0.85, aspect: 1.219, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "hb-bol-e", key: "front-harbor-bollard", kind: "prop", x: 8.8, z: -3.3, height_m: 0.85, aspect: 1.219, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "hb-tree-w", key: "front-boston-tree", kind: "prop", x: -13.6, z: -3.2, height_m: 4.9, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "hb-bench", key: "front-park-bench", kind: "prop", x: -3.5, z: -2.8, height_m: 0.95, aspect: 1.719, solidW_m: 1.75, solidD_m: 0.65 },
        { id: "hb-drum", key: "prop-fuel-drum", kind: "prop", x: 11.2, z: -2.6, height_m: 0.95, aspect: 0.72, solidW_m: 0.72, solidD_m: 0.72 },
        { id: "hb-l1", key: "prop-lamp-post", kind: "prop", x: -10.5, z: -3.3, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 },
        { id: "hb-l2", key: "prop-lamp-post", kind: "prop", x: 4.5, z: -3.3, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -10.5, y: 3.1, z: -3.3, color: [0.68, 0.88, 1.0], radius: 11, intensity: 1.2 }, { x: 4.5, y: 3.1, z: -3.3, color: [1.0, 0.80, 0.44], radius: 12, intensity: 1.35 });
    } else if (arch === "south_station") {
      doors = 3; title = "SOUTH STATION CONCOURSE";
      groundZones = [{ x0: -34, x1: 34, z0: -10, z1: 0.2, y: 0.18 }, { x0: -34, x1: 34, z0: 5.4, z1: 12, y: 0.18 }];
      addStreetBase(makeBox, meshes, decals, lights);
      for (cp = -8; cp <= 8; cp += 8) meshes.push(makeBox("ss-col" + cp, "column", cp - 0.5, 0.18, -4.6, cp + 0.5, 4.9, -3.6, { textureKey: "granite-curb", color: [0.68, 0.65, 0.58], repeatU: 1, repeatV: 2 }));
      standees.push(
        { id: "ss-tree-w", key: "front-boston-tree", kind: "prop", x: -13.0, z: -3.55, height_m: 5.0, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "ss-tree-e", key: "front-boston-tree", kind: "prop", x: 13.0, z: -3.55, height_m: 5.0, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "ss-bench", key: "front-park-bench", kind: "prop", x: -3.8, z: -2.0, height_m: 0.95, aspect: 1.719, solidW_m: 1.75, solidD_m: 0.65 },
        { id: "ss-crate", key: "prop-salvage-crate", kind: "prop", x: 5.5, z: -2.5, height_m: 0.85, aspect: 1.12, solidW_m: 0.95, solidD_m: 0.85 },
        { id: "ss-l1", key: "prop-lamp-post", kind: "prop", x: -9.5, z: -0.55, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 },
        { id: "ss-l2", key: "prop-lamp-post", kind: "prop", x: 9.5, z: -0.55, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -9.5, y: 3.1, z: -0.55, color: [1, 0.78, 0.42], radius: 12, intensity: 1.3 }, { x: 0, y: 3.6, z: -2.2, color: [1, 0.86, 0.60], radius: 11, intensity: 1.1 }, { x: 9.5, y: 3.1, z: -0.55, color: [1, 0.78, 0.42], radius: 12, intensity: 1.3 });
    } else if (arch === "seaport_market") {
      doors = 9; title = "SEAPORT SALVAGE ROW";
      groundZones = [{ x0: -34, x1: 34, z0: -10, z1: 0.2, y: 0.18 }, { x0: -34, x1: 34, z0: 5.4, z1: 12, y: 0.18 }];
      addStreetBase(makeBox, meshes, decals, lights);
      standees.push(
        { id: "sp-bol-w", key: "front-harbor-bollard", kind: "prop", x: -11.4, z: -3.2, height_m: 0.85, aspect: 1.219, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "sp-bol-e", key: "front-harbor-bollard", kind: "prop", x: 10.6, z: -3.2, height_m: 0.85, aspect: 1.219, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "sp-c1", key: "prop-salvage-crate", kind: "prop", x: -6.8, z: -2.7, height_m: 0.85, aspect: 1.12, solidW_m: 0.95, solidD_m: 0.85 },
        { id: "sp-d1", key: "prop-fuel-drum", kind: "prop", x: -4.8, z: -2.7, height_m: 0.95, aspect: 0.72, solidW_m: 0.72, solidD_m: 0.72 },
        { id: "sp-bar", key: "prop-jersey-barrier", kind: "prop", x: 6.4, z: 2.3, height_m: 1.0, aspect: 1.95, solidW_m: 2.0, solidD_m: 0.68 },
        { id: "sp-l1", key: "prop-lamp-post", kind: "prop", x: -10, z: -0.55, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 },
        { id: "sp-l2", key: "prop-lamp-post", kind: "prop", x: 4, z: -0.55, height_m: 3.4, aspect: 0.4, solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -10, y: 3.1, z: -0.55, color: [1, 0.72, 0.36], radius: 11, intensity: 1.25 }, { x: 4, y: 3.1, z: -0.55, color: [1, 0.72, 0.36], radius: 12, intensity: 1.35 });
    } else if (arch === "esplanade_dock") {
      doors = 14; title = "ESPLANADE TIMBER DOCK";
      walk = { minX: -16.8, maxX: 16.8, minZ: -3.2, maxZ: 5.6 };
      meshes.push(
        makeBox("esp-water", "water", -34, -1.8, -14, 34, -1.30, 14, { textureKey: "river-water", color: [0.14, 0.32, 0.44], repeatU: 12, repeatV: 5, wave: true, label: "Charles River" }),
        makeBox("esp-embankment", "wall", -34, -1.30, -14.2, 34, 0.28, -12.2, { textureKey: "granite-curb", color: [0.40, 0.39, 0.38], repeatU: 16, repeatV: 1 }),
        makeBox("esp-skyline", "wall", -34, 0.28, -15.6, 34, 2.85, -14.0, { textureKey: "brownstone-facade", color: [0.34, 0.28, 0.29], repeatU: 8.5, repeatV: 0.7 }),
        makeBox("esp-pier", "ground", -34, -0.45, -4.0, 34, 0.0, 12.8, { textureKey: "timber-deck", color: [0.68, 0.52, 0.38], repeatU: 10, repeatV: 5.2, label: "Timber Pier" }),
        makeBox("esp-rail-n", "railing", -34, 0.0, -4.15, 34, 0.96, -3.85, { textureKey: "iron-railing", color: [0.22, 0.25, 0.27], repeatU: 26, repeatV: 0.6 }),
        makeBox("esp-piling-w", "pillar", -10.5, -1.7, -4.2, -9.2, -0.45, 6.5, { textureKey: "granite-curb", color: [0.36, 0.30, 0.24], repeatU: 1, repeatV: 1 }),
        makeBox("esp-piling-e", "pillar", 9.2, -1.7, -4.2, 10.5, -0.45, 6.5, { textureKey: "granite-curb", color: [0.36, 0.30, 0.24], repeatU: 1, repeatV: 1 }),
        makeBox("esp-curb-south", "trim", -34, 0.0, 5.8, 34, 0.22, 6.25, { textureKey: "granite-curb", color: [0.40, 0.34, 0.28], repeatU: 20, repeatV: 0.4 })
      );
      standees.push(
        { id: "esp-bol-w", key: "front-harbor-bollard", kind: "prop", label: "Bollard", x: -4.0, z: -3.3, height_m: 0.85, aspect: 1.219, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "esp-bol-e", key: "front-harbor-bollard", kind: "prop", label: "Bollard", x: 4.0, z: -3.3, height_m: 0.85, aspect: 1.219, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "esp-tree-w", key: "front-boston-tree", kind: "prop", x: -13.2, z: -3.2, height_m: 4.9, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "esp-bench", key: "front-park-bench", kind: "prop", label: "Bench", x: -6.0, z: -2.9, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "esp-crate", key: "prop-salvage-crate", kind: "prop", label: "Crate", x: 6.4, z: -2.7, height_m: 0.85, aspect: 1.12, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.85 },
        { id: "esp-drum", key: "prop-fuel-drum", kind: "prop", label: "Drum", x: 8.6, z: -2.7, height_m: 0.95, aspect: 0.72, projection: "front_0deg", solidW_m: 0.72, solidD_m: 0.72 },
        { id: "esp-l1", key: "prop-lamp-post", kind: "prop", x: -10.8, z: -3.25, height_m: 3.4, aspect: 0.4, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "esp-l2", key: "prop-lamp-post", kind: "prop", x: 0.2, z: -3.25, height_m: 3.4, aspect: 0.4, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "esp-l3", key: "prop-lamp-post", kind: "prop", x: 11.0, z: -3.25, height_m: 3.4, aspect: 0.4, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -10.8, y: 3.1, z: -3.25, color: [0.74, 0.90, 1.0], radius: 11, intensity: 1.2 }, { x: 0.2, y: 3.1, z: -3.25, color: [1.0, 0.82, 0.46], radius: 12, intensity: 1.3 }, { x: 11.0, y: 3.1, z: -3.25, color: [0.74, 0.90, 1.0], radius: 11, intensity: 1.15 });
      decals.push({ key: "decal-leaves", x: -3.5, y: 0.015, z: 1.2, w: 2.3, d: 1.5, alpha: 0.86 });
    } else if (arch === "copley_library") {
      doors = 3; title = "COPLEY LIBRARY PLAZA";
      groundZones = [{ x0: -34, x1: 34, z0: -10, z1: 0.2, y: 0.18 }, { x0: -34, x1: 34, z0: 5.4, z1: 12, y: 0.18 }];
      addStreetBase(makeBox, meshes, decals, lights, { skipNorthWall: true });
      meshes.push(
        makeBox("lib-plaza", "ground", -34, -0.26, -5.2, 34, 0.185, 0.2, { textureKey: "limestone-ashlar", color: [0.54, 0.50, 0.45], repeatU: 12, repeatV: 2, sideWalk: true, label: "Library Plaza" }),
        makeBox("lib-facade", "wall", -34, 0.18, -7.2, 34, 7.6, -5.4, { textureKey: "limestone-ashlar", color: [0.50, 0.47, 0.42], repeatU: 8, repeatV: 1.4, label: "Public Library" })
      );
      standees.push(
        { id: "lib-portico", key: "front-copley-portico", kind: "landmark", label: "Library Portico", x: 0, z: -4.85, height_m: 5.8, aspect: 2.023, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "lib-tree-w", key: "front-boston-tree", kind: "prop", x: -11.5, z: -3.5, height_m: 5.2, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "lib-tree-e", key: "front-boston-tree", kind: "prop", x: 11.5, z: -3.5, height_m: 5.2, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "lib-b1", key: "front-park-bench", kind: "prop", label: "Bench", x: -7.0, z: -2.6, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "lib-b2", key: "front-park-bench", kind: "prop", label: "Bench", x: 7.0, z: -2.6, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "lib-l1", key: "prop-lamp-post", kind: "prop", x: -11.2, z: -0.55, height_m: 3.4, aspect: 0.4, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "lib-l2", key: "prop-lamp-post", kind: "prop", x: -1.8, z: -0.55, height_m: 3.4, aspect: 0.4, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "lib-l3", key: "prop-lamp-post", kind: "prop", x: 11.2, z: -0.55, height_m: 3.4, aspect: 0.4, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -11.2, y: 3.1, z: -0.55, color: [1.0, 0.84, 0.56], radius: 12, intensity: 0.95 }, { x: 0.0, y: 4.2, z: -3.2, color: [1.0, 0.88, 0.64], radius: 13, intensity: 0.90 }, { x: 11.2, y: 3.1, z: -0.55, color: [1.0, 0.84, 0.56], radius: 12, intensity: 0.95 });
    } else if (arch === "north_end_alley") {
      doors = 12; title = "NORTH END BRICK ALLEY";
      walk = { minX: -16.8, maxX: 16.8, minZ: -3.4, maxZ: 5.8 };
      meshes.push(
        makeBox("alley-floor", "ground", -34, -0.30, -4.6, 34, 0.0, 7.8, { textureKey: "sidewalk-brick", color: [0.42, 0.31, 0.27], repeatU: 16, repeatV: 3, label: "Brick Alley" }),
        makeBox("alley-walk-n", "sidewalk", -34, -0.30, -5.8, 34, 0.14, -4.6, { textureKey: "granite-curb", color: [0.48, 0.44, 0.41], repeatU: 18, repeatV: 0.8 }),
        makeBox("alley-wall-n", "wall", -34, 0.14, -7.2, 34, 7.4, -5.6, { textureKey: "plain-brick", color: [0.54, 0.25, 0.20], repeatU: 10, repeatV: 1.5, label: "Brick Tenements" }),
        makeBox("alley-cornice-n", "trim", -34, 7.2, -7.3, 34, 7.6, -5.3, { textureKey: "granite-curb", color: [0.42, 0.38, 0.35], repeatU: 20, repeatV: 0.4 }),
        makeBox("alley-wall-s", "wall", -34, 0.0, 7.6, 34, 0.88, 13.5, { textureKey: "granite-curb", color: [0.30, 0.25, 0.23], repeatU: 22, repeatV: 1.2 })
      );
      standees.push(
        { id: "ne-arch", key: "front-north-end-arch", kind: "landmark", label: "North End Arch", x: 0, z: -5.0, height_m: 5.2, aspect: 0.982, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "ne-tree-w", key: "front-boston-tree", kind: "prop", x: -12.6, z: -3.55, height_m: 5.0, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "ne-c1", key: "prop-salvage-crate", kind: "prop", label: "Crate", x: -7.8, z: -2.6, height_m: 0.85, aspect: 1.12, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.85 },
        { id: "ne-d1", key: "prop-fuel-drum", kind: "prop", label: "Drum", x: -5.4, z: -2.6, height_m: 0.95, aspect: 0.72, projection: "front_0deg", solidW_m: 0.72, solidD_m: 0.72 },
        { id: "ne-bar", key: "prop-jersey-barrier", kind: "prop", label: "Barrier", x: 5.2, z: 2.6, height_m: 1.0, aspect: 1.95, projection: "front_0deg", solidW_m: 2.0, solidD_m: 0.68 },
        { id: "ne-c2", key: "prop-salvage-crate", kind: "prop", label: "Stash", x: 8.8, z: -2.4, height_m: 0.85, aspect: 1.12, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.85 },
        { id: "ne-l1", key: "prop-lamp-post", kind: "prop", x: -10.6, z: -3.5, height_m: 3.4, aspect: 0.4, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "ne-l2", key: "prop-lamp-post", kind: "prop", x: -0.5, z: -3.5, height_m: 3.4, aspect: 0.4, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "ne-l3", key: "prop-lamp-post", kind: "prop", x: 10.8, z: -3.5, height_m: 3.4, aspect: 0.4, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -10.6, y: 3.1, z: -3.5, color: [1.0, 0.70, 0.34], radius: 10, intensity: 1.25 }, { x: -0.5, y: 3.1, z: -3.5, color: [1.0, 0.74, 0.38], radius: 11, intensity: 1.3 }, { x: 10.8, y: 3.1, z: -3.5, color: [1.0, 0.68, 0.32], radius: 10, intensity: 1.25 });
      decals.push({ key: "decal-leaves", x: -2.4, y: 0.015, z: 0.8, w: 2.2, d: 1.4, alpha: 0.9 }, { key: "decal-puddle", x: 2.2, y: 0.014, z: 1.8, w: 2.6, d: 1.7, alpha: 0.36 });
    } else if (arch === "commonwealth_mall") {
      doors = 9; title = "COMMONWEALTH MALL";
      groundZones = [{ x0: -34, x1: 34, z0: -1.6, z1: 2.6, y: 0.12 }];
      meshes.push(
        makeBox("mall-walk-n", "ground", -34, -0.30, -5.2, 34, 0.0, -1.6, { textureKey: "sidewalk-brick", color: [0.56, 0.44, 0.38], repeatU: 16, repeatV: 1.5, label: "North Promenade" }),
        makeBox("mall-grass", "sidewalk", -34, -0.30, -1.6, 34, 0.12, 2.6, { textureKey: "park-grass", color: [0.68, 0.80, 0.64], repeatU: 12, repeatV: 2, label: "Park Mall +0.12m" }),
        makeBox("mall-walk-s", "ground", -34, -0.30, 2.6, 34, 0.0, 13.5, { textureKey: "sidewalk-brick", color: [0.54, 0.42, 0.36], repeatU: 16, repeatV: 3.2, label: "South Promenade" }),
        makeBox("mall-wall-n", "wall", -34, 0.0, -7.2, 34, 6.0, -5.2, { textureKey: "brownstone-facade", color: [0.56, 0.31, 0.25], repeatU: 9.0, repeatV: 1.0, label: "Back Bay Rowhouses" })
      );
      standees.push(
        { id: "mall-monument", key: "front-mall-monument", kind: "landmark", label: "Mall Memorial", x: 0, z: 0.5, height_m: 4.1, aspect: 0.562, projection: "front_0deg", solidW_m: 2.1, solidD_m: 1.35 },
        { id: "mall-hedge-w", key: "front-park-hedge", kind: "prop", x: -6.2, z: -1.1, height_m: 1.45, aspect: 3.092, projection: "front_0deg", solidW_m: 4.1, solidD_m: 0.60 },
        { id: "mall-hedge-e", key: "front-park-hedge", kind: "prop", x: 6.2, z: -1.1, height_m: 1.45, aspect: 3.092, projection: "front_0deg", solidW_m: 4.1, solidD_m: 0.60 },
        { id: "mall-tree-w1", key: "front-boston-tree", kind: "prop", x: -13.4, z: -3.55, height_m: 5.3, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "mall-tree-w2", key: "front-boston-tree", kind: "prop", x: -8.4, z: -3.55, height_m: 5.0, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "mall-tree-e1", key: "front-boston-tree", kind: "prop", x: 8.4, z: -3.55, height_m: 5.0, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "mall-tree-e2", key: "front-boston-tree", kind: "prop", x: 13.4, z: -3.55, height_m: 5.3, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "mw-b1", key: "front-park-bench", kind: "prop", label: "Bench", x: -7.2, z: 0.5, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "mw-b2", key: "front-park-bench", kind: "prop", label: "Bench", x: 7.2, z: 0.5, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "mw-l1", key: "prop-lamp-post", kind: "prop", x: -11.0, z: -2.2, height_m: 3.4, aspect: 0.4, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "mw-l2", key: "prop-lamp-post", kind: "prop", x: -4.4, z: -2.2, height_m: 3.4, aspect: 0.4, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "mw-l3", key: "prop-lamp-post", kind: "prop", x: 11.0, z: -2.2, height_m: 3.4, aspect: 0.4, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "mw-l4", key: "prop-lamp-post", kind: "prop", x: -6.0, z: 3.3, height_m: 3.4, aspect: 0.4, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "mw-l5", key: "prop-lamp-post", kind: "prop", x: 9.8, z: 3.3, height_m: 3.4, aspect: 0.4, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -11.0, y: 3.1, z: -2.2, color: [1, 0.82, 0.48], radius: 11, intensity: 1.0 }, { x: -4.4, y: 3.1, z: -2.2, color: [1, 0.84, 0.52], radius: 12, intensity: 0.95 }, { x: 11.0, y: 3.1, z: -2.2, color: [1, 0.82, 0.48], radius: 11, intensity: 1.0 });
      decals.push({ key: "decal-leaves", x: -4.2, y: 0.13, z: 0.6, w: 2.6, d: 1.6, alpha: 0.92 }, { key: "decal-leaves", x: 3.8, y: 0.13, z: 1.2, w: 2.5, d: 1.6, alpha: 0.90 }, { key: "decal-leaves", x: -8.5, y: 0.015, z: -3.4, w: 2.3, d: 1.4, alpha: 0.86 });
    }

    if (typeof doorMask === "number") doors = doorMask & 15;
    var isRiver = arch === "charles_bridge" || arch === "esplanade_dock" || arch === "harborwalk";
    return {
      id: "f0-" + arch,
      archetype: arch,
      title: title,
      doors: doors,
      walkBoundsM: walk,
      groundZones: groundZones,
      meshes: meshes,
      decals: decals,
      standees: standees,
      lights: lights,
      theme: {
        skyTop: isRiver ? [0.14, 0.22, 0.34] : (arch === "north_end_alley" ? [0.11, 0.12, 0.20] : [0.18, 0.20, 0.30]),
        skyHorizon: isRiver ? [0.64, 0.45, 0.32] : (arch === "north_end_alley" ? [0.46, 0.29, 0.22] : [0.60, 0.40, 0.28]),
        fogColor: isRiver ? [0.34, 0.30, 0.32] : (arch === "north_end_alley" ? [0.24, 0.18, 0.18] : [0.34, 0.26, 0.24]),
        fogNear: 20,
        fogFar: 54,
        sunDir: [-0.46, 0.70, 0.54],
        sunColor: [1.0, 0.86, 0.66],
        ambientSky: [0.46, 0.50, 0.62],
        ambientGround: [0.24, 0.19, 0.17],
      },
    };
  }

  return {
    ALL_DISTRICTS: ALL_DISTRICTS,
    addStreetBase: addStreetBase,
    buildDistrictSpec: buildDistrictSpec,
  };
});
