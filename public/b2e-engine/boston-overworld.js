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
  // B2E Engine — Boston Overworld Floor 0 District Builders (15 distinct New England zones, <= 650 lines).

  var ALL_DISTRICTS = [
    "oak_home", "oak_avenue", "charles_bridge", "tower_gate", "beacon_hill",
    "state_house", "back_bay", "boston_common", "harborwalk", "south_station",
    "seaport_market", "esplanade_dock", "copley_library", "north_end_alley", "commonwealth_mall",
  ];
  var INTERIOR_DISTRICTS = ["marcy_house"];

  function addStreetBase(makeBox, meshes, decals, lights, opts) {
    var o = opts || {}, roadTex = o.roadTex || "road-asphalt-dashes", roadCol = o.roadCol || [0.24, 0.25, 0.28];
    var walkTex = o.walkTex || "sidewalk-brick", walkCol = o.walkCol || [0.56, 0.44, 0.37];
    var walkColS = o.walkColS || [walkCol[0] * 0.93, walkCol[1] * 0.93, walkCol[2] * 0.93];
    var curbCol = o.curbCol || [0.64, 0.62, 0.59], wallTex = o.wallTex || "brownstone-facade", wallCol = o.wallCol || [0.58, 0.30, 0.24];
    var corniceCol = o.corniceCol || [0.46, 0.43, 0.40], roadRepU = roadTex === "cobble-street" ? 16 : 9, roadRepV = roadTex === "cobble-street" ? 2.2 : 1;

    meshes.push(
      makeBox("road-main", "ground", -34, -0.30, 0.2, 34, 0.0, 5.4, { textureKey: roadTex, color: roadCol, repeatU: roadRepU, repeatV: roadRepV, label: "Road 0.0m" }),
      makeBox("sidewalk-north", "sidewalk", -34, -0.30, -5.2, 34, 0.18, 0.2, { textureKey: walkTex, color: walkCol, repeatU: 17, repeatV: 1.5, sideWalk: true, label: "Sidewalk +0.18m" }),
      makeBox("curb-north", "curb", -34, 0.0, 0.02, 34, 0.19, 0.24, { textureKey: "granite-curb", color: curbCol, repeatU: 28, repeatV: 1 }),
      makeBox("sidewalk-south", "sidewalk", -34, -0.30, 5.4, 34, 0.18, 14.5, { textureKey: walkTex, color: walkColS, repeatU: 17, repeatV: 2.2, sideWalk: true }),
      makeBox("curb-south", "curb", -34, 0.0, 5.36, 34, 0.19, 5.58, { textureKey: "granite-curb", color: curbCol, repeatU: 28, repeatV: 1 })
    );

    if (o.openSouth) {
      meshes.push(
        makeBox("wall-south-w", "wall", -34, 0.18, 9.2, -3.2, 0.72, 9.8, { textureKey: "granite-curb", color: [0.32, 0.27, 0.25], repeatU: 11, repeatV: 0.5 }),
        makeBox("wall-south-e", "wall", 3.2, 0.18, 9.2, 34, 0.72, 9.8, { textureKey: "granite-curb", color: [0.32, 0.27, 0.25], repeatU: 11, repeatV: 0.5 }),
        makeBox("south-lane-cobble", "ground", -3.3, -0.20, 5.4, 3.3, 0.184, 14.4, { textureKey: "cobble-street", color: [0.52, 0.45, 0.40], repeatU: 3.2, repeatV: 4.4, label: "South Passage" }),
        makeBox("south-bollard-w", "trim", -3.45, 0.18, 8.85, -2.95, 1.04, 9.55, { textureKey: "granite-curb", color: [0.74, 0.70, 0.64], repeatU: 0.6, repeatV: 0.8 }),
        makeBox("south-bollard-e", "trim", 2.95, 0.18, 8.85, 3.45, 1.04, 9.55, { textureKey: "granite-curb", color: [0.74, 0.70, 0.64], repeatU: 0.6, repeatV: 0.8 }),
        makeBox("south-exit-glow", "trim", -2.85, 0.185, 8.95, 2.85, 0.205, 9.45, { color: [1.0, 0.76, 0.36], emissive: 0.42 })
      );
      if (lights) lights.push({ x: 0, y: 2.6, z: 8.4, color: [1.0, 0.76, 0.36], radius: 9.2, intensity: 1.15 });
    } else {
      meshes.push(makeBox("wall-south-low", "wall", -34, 0.18, 9.2, 34, 0.72, 9.8, { textureKey: "granite-curb", color: [0.32, 0.27, 0.25], repeatU: 22, repeatV: 0.5 }));
    }

    if (!o.skipNorthWall) {
      var nb = { textureKey: wallTex, color: wallCol, repeatU: o.wallRepU || 8.5, repeatV: o.wallRepV || 1.0, label: "Facade 6.0m" };
      var nc = { textureKey: "granite-curb", color: corniceCol, repeatU: 22, repeatV: 0.5 };
      if (o.openNorth) {
        var nbW = Object.assign({}, nb, { repeatU: 3.8 });
        var ncW = Object.assign({}, nc, { repeatU: 10 });
        meshes.push(
          makeBox("wall-north-w", "wall", -34, 0.18, -6.2, -3.1, 6.2, -5.0, nbW),
          makeBox("wall-north-e", "wall", 3.1, 0.18, -6.2, 34, 6.2, -5.0, nbW),
          makeBox("cornice-w", "trim", -34, 6.05, -6.3, -3.1, 6.45, -4.78, ncW),
          makeBox("cornice-e", "trim", 3.1, 6.05, -6.3, 34, 6.45, -4.78, ncW),
          makeBox("north-lane-cobble", "ground", -3.4, -0.20, -13.0, 3.4, 0.178, -4.6, { textureKey: "cobble-street", color: [0.46, 0.42, 0.40], repeatU: 3.2, repeatV: 4.0, label: "North Passage" }),
          makeBox("north-alley-wall-w", "wall", -4.1, 0.18, -12.4, -3.1, 5.8, -6.1, { textureKey: "plain-brick", color: [0.34, 0.22, 0.22], repeatU: 2.2, repeatV: 1.4 }),
          makeBox("north-alley-wall-e", "wall", 3.1, 0.18, -12.4, 4.1, 5.8, -6.1, { textureKey: "plain-brick", color: [0.34, 0.22, 0.22], repeatU: 2.2, repeatV: 1.4 }),
          makeBox("north-alley-back", "wall", -5.2, 0.18, -12.6, 5.2, 5.9, -11.4, { textureKey: "brownstone-facade", color: [0.28, 0.22, 0.26], repeatU: 2.2, repeatV: 1.0, label: "North Alley Backdrop" }),
          makeBox("north-pier-cap-w", "trim", -3.55, 0.18, -6.3, -3.05, 5.2, -4.85, { textureKey: "granite-curb", color: curbCol, repeatU: 0.6, repeatV: 2.5 }),
          makeBox("north-pier-cap-e", "trim", 3.05, 0.18, -6.3, 3.55, 5.2, -4.85, { textureKey: "granite-curb", color: curbCol, repeatU: 0.6, repeatV: 2.5 })
        );
      } else {
        meshes.push(makeBox("wall-north-brownstone", "wall", -34, 0.18, -6.2, 34, 6.2, -5.0, nb));
        meshes.push(makeBox("wall-north-cornice", "trim", -34, 6.05, -6.3, 34, 6.45, -4.78, nc));
      }
      if (o.wingTex) {
        var wc = o.wingCol || [wallCol[0] * 0.90, wallCol[1] * 0.95, wallCol[2] * 1.04];
        meshes.push(
          makeBox("wall-wing-w", "wall", -34, 0.18, -6.26, -13.0, 6.02, -4.94, { textureKey: o.wingTex, color: wc, repeatU: 2.6, repeatV: 1.0 }),
          makeBox("wall-wing-e", "wall", 13.0, 0.18, -6.26, 34, 6.02, -4.94, { textureKey: o.wingTex, color: wc, repeatU: 2.6, repeatV: 1.0 })
        );
      }
    }
    decals.push({ key: "decal-leaves", x: -13.0, y: 0.19, z: -0.35, w: 2.3, d: 1.5, alpha: 0.90 }, { key: "decal-leaves", x: -4.2, y: 0.015, z: 0.95, w: 2.1, d: 1.4, alpha: 0.85 }, { key: "decal-leaves", x: 10.6, y: 0.19, z: -0.38, w: 2.4, d: 1.5, alpha: 0.92 }, { key: "decal-puddle", x: 5.0, y: 0.014, z: 3.1, w: 3.0, d: 1.9, alpha: 0.34 });
  }

  function addNorthGateArch(standees, lights, zPos) {
    var gz = typeof zPos === "number" ? zPos : -4.92;
    standees.push({ id: "north-gate-arch", key: "front-north-gate-arch", kind: "landmark", label: "North Gate Arch", x: 0, z: gz, height_m: 4.95, aspect: 1.149, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true });
    lights.push({ x: 0, y: 4.0, z: gz + 0.65, color: [1.0, 0.80, 0.42], radius: 11.5, intensity: 1.35 });
  }

  function addDistrictVerticality(arch, meshes, standees, ramps, ledges, bounceVents, blinkGrates, makeBox) {
    var cfg = {
      oak_home: { r: [4.2, 6.6, 1.4, 3.8, 0.48, "e", "granite-curb"], l: [6.6, 10.4, 1.4, 3.8, 0.48, "limestone-ashlar"], v: [-7.4, 3.4], b: [-11.2, 2.4] },
      oak_avenue: { r: [-9.8, -7.4, 1.4, 3.8, 0.52, "e", "granite-curb"], l: [-7.4, -4.0, 1.4, 3.8, 0.52, "limestone-ashlar"], v: [3.8, 3.6], g: [11.6, 12.3, 1.2, 3.6], p: [12.2, -3.55] },
      charles_bridge: { r: [4.2, 6.6, 1.6, 3.8, 0.48, "e", "granite-curb"], l: [6.6, 10.2, 1.6, 3.8, 0.48, "limestone-ashlar"], v: [-8.6, 2.6], g: [-12.8, -12.1, 1.2, 3.4] },
      tower_gate: { v: [-6.8, 3.8], p: [-12.4, -1.85], p2: [12.4, -1.85] },
      beacon_hill: { r: [4.0, 6.4, 1.4, 3.8, 0.52, "e", "granite-curb"], l: [6.4, 10.0, 1.4, 3.8, 0.52, "limestone-ashlar"], v: [-7.2, 3.2] },
      state_house: { r: [-10.4, -8.0, 1.5, 3.9, 0.52, "e", "granite-curb"], l: [-8.0, -4.2, 1.5, 3.9, 0.52, "limestone-ashlar"], v: [7.4, 3.4], p: [14.2, -2.5] },
      back_bay: { r: [-9.6, -7.2, 1.4, 3.8, 0.52, "e", "granite-curb"], l: [-7.2, -3.6, 1.4, 3.8, 0.52, "limestone-ashlar"], v: [6.8, 3.4], g: [11.6, 12.3, 1.2, 3.6] },
      boston_common: { r: [4.2, 6.6, 1.4, 3.8, 0.50, "e", "granite-curb"], l: [6.6, 10.4, 1.4, 3.8, 0.50, "sidewalk-brick"], v: [-7.6, 3.2] },
      harborwalk: { r: [-9.8, -7.4, 1.4, 3.8, 0.52, "e", "timber-deck"], l: [-7.4, -3.8, 1.4, 3.8, 0.52, "timber-deck"], v: [6.4, 3.2], g: [11.4, 12.1, 1.2, 3.6] },
      south_station: { r: [4.0, 6.4, 1.4, 3.8, 0.52, "e", "granite-curb"], l: [6.4, 10.2, 1.4, 3.8, 0.52, "limestone-ashlar"], v: [-7.2, 3.4], p: [11.6, -2.5] },
      seaport_market: { r: [-10.2, -7.8, 1.4, 3.8, 0.52, "e", "timber-deck"], l: [-7.8, -4.2, 1.4, 3.8, 0.52, "timber-deck"], v: [10.6, 3.4], g: [-13.4, -12.7, 1.2, 3.6] },
      esplanade_dock: { v: [7.8, 3.4], g: [-11.8, -11.1, 1.2, 3.6] },
      copley_library: { r: [4.2, 6.6, 1.4, 3.8, 0.52, "e", "granite-curb"], l: [6.6, 10.4, 1.4, 3.8, 0.52, "limestone-ashlar"], v: [-7.8, 3.2] },
      north_end_alley: { r: [-10.2, -7.8, 1.4, 3.8, 0.50, "e", "granite-curb"], l: [-7.8, -4.2, 1.4, 3.8, 0.50, "limestone-ashlar"], v: [9.6, 3.4], g: [-13.2, -12.5, 1.2, 3.4] },
      commonwealth_mall: { p: [12.4, 0.65] },
    }[arch];
    if (!cfg) return;
    if (cfg.r) ramps.push({ id: arch + "-ramp", x0: cfg.r[0], x1: cfg.r[1], z0: cfg.r[2], z1: cfg.r[3], y0: 0, y1: cfg.r[4], dir: cfg.r[5], textureKey: cfg.r[6], label: "Ramp" });
    if (cfg.l) ledges.push({ id: arch + "-ledge", x0: cfg.l[0], x1: cfg.l[1], z0: cfg.l[2], z1: cfg.l[3], y: cfg.l[4], textureKey: cfg.l[5], label: "Overlook" });
    if (cfg.v) bounceVents.push({ id: arch + "-vent", x: cfg.v[0], z: cfg.v[1], radiusM: 0.88, power: 685 });
    if (cfg.g) blinkGrates.push({ id: arch + "-grate", x0: cfg.g[0], x1: cfg.g[1], z0: cfg.g[2], z1: cfg.g[3], h: 1.8, blinkPassable: true });
    if (cfg.b) standees.push({ id: arch + "-caution", key: "prop-jersey-barrier", kind: "prop", label: "Weathered Barrier", x: cfg.b[0], z: cfg.b[1], height_m: 0.96, aspect: 1.95, projection: "front_0deg", solidW_m: 1.85, solidD_m: 0.62 });
    if (cfg.p) standees.push({ id: arch + "-pylon", key: "prop-steward-pylon", kind: "prop", label: "Steward Pylon", x: cfg.p[0], z: cfg.p[1], height_m: 2.85, aspect: 0.42, projection: "front_0deg", solidW_m: 0.55, solidD_m: 0.55 });
    if (cfg.p2) standees.push({ id: arch + "-pylon-e", key: "prop-steward-pylon", kind: "prop", label: "Steward Pylon E", x: cfg.p2[0], z: cfg.p2[1], height_m: 2.85, aspect: 0.42, projection: "front_0deg", solidW_m: 0.55, solidD_m: 0.55 });
    if (makeBox && (arch === "oak_avenue" || arch === "seaport_market" || arch === "north_end_alley")) {
      meshes.push(makeBox(arch + "-abandoned-trim", "wall", -22, 0.18, -6.28, -14, 5.9, -4.96, { textureKey: "abandoned-facade", color: [0.54, 0.42, 0.38], repeatU: 1.6, repeatV: 1.0, label: "Boarded Facade" }));
    }
    // Row 147: Post-collapse curfew barricades & abandoned commuter bicycles across key Boston blocks
    var curfew = {
      oak_home: { cb: [13.6, 2.35], bk: [-1.2, -2.95] },
      oak_avenue: { cb: [-12.6, 2.35], bk: [5.8, -2.45] },
      charles_bridge: { cb: [12.6, 2.35], bk: [-1.6, -2.95] },
      back_bay: { cb: [9.2, 1.95], bk: [-11.4, -2.45] },
      copley_library: { cb: [-11.6, 2.35], bk: [10.6, -2.55] },
      north_end_alley: { cb: [12.6, 2.25], bk: [3.2, -2.65] },
      seaport_market: { cb: [13.2, 2.15], bk: [8.6, -2.55] },
    }[arch];
    if (curfew) {
      standees.push(
        { id: arch + "-curfew", key: "prop-curfew-barricade", kind: "prop", label: "Curfew Barricade", x: curfew.cb[0], z: curfew.cb[1], height_m: 1.15, aspect: 1.631, projection: "front_0deg", solidW_m: 1.72, solidD_m: 0.62 },
        { id: arch + "-bike", key: "prop-abandoned-bike", kind: "prop", label: "Abandoned Bike", x: curfew.bk[0], z: curfew.bk[1], height_m: 1.18, aspect: 1.533, projection: "front_0deg", solidW_m: 1.45, solidD_m: 0.55 }
      );
    }
  }

  function buildDistrictSpec(archetype, deps, doorMask) {
    var d = deps || {};
    var makeBox = d.makeBox;
    var ARTHUR_HEIGHT_M = typeof d.ARTHUR_HEIGHT_M === "number" ? d.ARTHUR_HEIGHT_M : 1.80;
    var arch = archetype || "oak_home";
    var meshes = [], decals = [], standees = [], lights = [], groundZones = [];
    var ramps = [], ledges = [], bounceVents = [], blinkGrates = [];
    var doors = 10;
    var walk = { minX: -16.8, maxX: 16.8, minZ: -4.1, maxZ: 6.4 };
    var title = "OAK STREET HOME";
    var hasN = Boolean(typeof doorMask === "number" && (doorMask & 1));
    var hasS = Boolean(typeof doorMask === "number" && (doorMask & 4));

    if (arch === "oak_home") {
      doors = 2; title = "OAK STREET — HOME";
      groundZones = [{ x0: -34, x1: 34, z0: -14, z1: 0.2, y: 0.18 }, { x0: -34, x1: 34, z0: 5.4, z1: 12, y: 0.18 }];
      addStreetBase(makeBox, meshes, decals, lights, {
        openNorth: hasN, openSouth: hasS,
        wallTex: "brownstone-facade", wallCol: [0.62, 0.31, 0.24], wingTex: "plain-brick", wingCol: [0.52, 0.26, 0.22],
        roadTex: "cobble-street", roadCol: [0.36, 0.34, 0.36], walkCol: [0.60, 0.44, 0.36],
      });
      if (hasN) addNorthGateArch(standees, lights, -4.92);
      meshes.push(
        makeBox("oak-door-pier", "wall", -10.95, 0.18, -5.05, -7.45, 6.08, -4.84, { textureKey: "plain-brick", color: [0.58, 0.29, 0.23], repeatU: 1.6, repeatV: 2.4, label: "Oak #14 Pier" }),
        makeBox("oak-door-plinth", "trim", -11.05, 0.18, -4.92, -7.35, 0.34, -4.72, { textureKey: "granite-curb", color: [0.62, 0.60, 0.57], repeatU: 2.0, repeatV: 0.3 })
      );
      standees.push(
        { id: "oak-door", key: "front-oak-door", kind: "landmark", label: "Oak St #14", x: -9.2, z: -4.78, height_m: 3.55, aspect: 0.714, projection: "front_0deg", solidW_m: 2.4, solidD_m: 0.6, noShadow: true },
        { id: "oak-pub-e", key: "front-new-england-pub", kind: "landmark", label: "Corner Bakery", x: 9.8, z: -4.82, height_m: 4.55, aspect: 1.207, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "oak-tree-w", key: "prop-autumn-maple", kind: "prop", x: -13.6, z: -3.55, height_m: 5.3, aspect: 0.807, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "oak-hedge-c", key: "front-park-hedge", kind: "prop", x: -5.4, z: -4.25, height_m: 1.35, aspect: 3.092, projection: "front_0deg", solidW_m: 2.6, solidD_m: 0.55 },
        { id: "oak-tree-e", key: "front-boston-tree", kind: "prop", x: 14.2, z: -3.55, height_m: 5.2, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "cookie-tin", key: "front-cookie-tin", kind: "prop", label: "Cookie Tin 0.36m", x: -8.25, z: -4.18, height_m: 0.36, aspect: 1.665, projection: "front_0deg", solidW_m: 0, solidD_m: 0 },
        { id: "home-bench", key: "front-park-bench", kind: "prop", label: "Bench 0.95m", x: 11.4, z: -2.25, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "oak-cart", key: "front-flower-cart", kind: "prop", label: "Flower Cart", x: 6.2, z: -3.55, height_m: 1.75, aspect: 1.38, projection: "front_0deg", solidW_m: 1.85, solidD_m: 0.75 },
        { id: "lamp-nw", key: "prop-cobble-gaslamp", kind: "prop", label: "Gaslamp 3.5m", x: -3.6, z: -0.55, height_m: 3.50, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "lamp-ne", key: "prop-cobble-gaslamp", kind: "prop", label: "Gaslamp 3.5m", x: 3.6, z: -0.55, height_m: 3.50, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "lamp-se", key: "prop-cobble-gaslamp", kind: "prop", label: "Gaslamp 3.5m", x: 9.2, z: 6.10, height_m: 3.50, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -9.0, y: 2.3, z: -4.2, color: [1.0, 0.78, 0.42], radius: 9.0, intensity: 1.25 }, { x: -3.6, y: 3.1, z: -0.55, color: [1.0, 0.76, 0.38], radius: 10.0, intensity: 1.1 }, { x: 9.6, y: 2.8, z: -3.6, color: [1.0, 0.78, 0.40], radius: 9.5, intensity: 1.15 });
      decals.push({ key: "decal-grate", x: -5.4, y: 0.015, z: 1.2, w: 1.8, d: 1.2, alpha: 0.9 }, { key: "decal-leaves", x: 4.8, y: 0.19, z: -2.2, w: 2.2, d: 1.4, alpha: 0.88 });
    } else if (arch === "oak_avenue") {
      doors = 10; title = "OAK STREET AVENUE";
      groundZones = [{ x0: -34, x1: 34, z0: -14, z1: 0.2, y: 0.18 }, { x0: -34, x1: 34, z0: 5.4, z1: 12, y: 0.18 }];
      addStreetBase(makeBox, meshes, decals, lights, {
        openNorth: hasN, openSouth: hasS,
        wallTex: "brownstone-carved", wallCol: [0.58, 0.39, 0.32], wingTex: "stucco-ochre", wingCol: [0.68, 0.50, 0.36],
        roadTex: "road-asphalt-dashes", roadCol: [0.24, 0.25, 0.28], walkCol: [0.58, 0.45, 0.38],
      });
      if (hasN) addNorthGateArch(standees, lights, -4.92);
      standees.push(
        { id: "ave-tkiosk", key: "front-boston-t-kiosk", kind: "landmark", label: "Oak St T-Station", x: -9.8, z: -4.75, height_m: 3.9, aspect: 1.144, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "ave-pub", key: "front-new-england-pub", kind: "landmark", label: "Avenue Tavern", x: 9.8, z: -4.82, height_m: 4.5, aspect: 1.207, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "ave-tree-w", key: "prop-autumn-maple", kind: "prop", x: -14.2, z: -3.55, height_m: 5.2, aspect: 0.807, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "ave-hedge-c", key: "front-park-hedge", kind: "prop", x: 5.6, z: -4.25, height_m: 1.35, aspect: 3.092, projection: "front_0deg", solidW_m: 2.8, solidD_m: 0.55 },
        { id: "ave-tree-e", key: "front-boston-tree", kind: "prop", x: 14.2, z: -3.55, height_m: 5.2, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "ave-bench", key: "front-park-bench", kind: "prop", label: "Bench 0.95m", x: -6.8, z: -2.45, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "ave-kiosk", key: "front-beacon-kiosk", kind: "prop", label: "Dispatch Kiosk", x: -4.6, z: -3.55, height_m: 2.35, aspect: 0.74, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "ave-barrier", key: "prop-jersey-barrier", kind: "prop", label: "Barrier 1.0m", x: 7.4, z: 2.2, height_m: 1.00, aspect: 1.95, projection: "front_0deg", solidW_m: 2.0, solidD_m: 0.68 },
        { id: "ave-drum-deco", key: "prop-fuel-drum", kind: "prop", label: "Drum 0.95m", x: 9.6, z: -2.55, height_m: 0.95, aspect: 0.72, projection: "front_0deg", solidW_m: 0.72, solidD_m: 0.72 },
        { id: "lamp-1", key: "prop-cobble-gaslamp", kind: "prop", label: "Gaslamp 3.5m", x: -11.8, z: -0.55, height_m: 3.50, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "lamp-2", key: "prop-cobble-gaslamp", kind: "prop", label: "Gaslamp 3.5m", x: 3.6, z: -0.55, height_m: 3.50, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "lamp-3", key: "prop-lamp-post", kind: "prop", label: "Lamp 3.4m", x: 11.4, z: 6.10, height_m: 3.40, aspect: 0.40, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -9.8, y: 3.0, z: -3.8, color: [1.0, 0.80, 0.44], radius: 10.0, intensity: 1.15 }, { x: -4.6, y: 2.6, z: -2.8, color: [0.55, 0.88, 1.0], radius: 8.5, intensity: 1.0 }, { x: 9.8, y: 3.0, z: -3.8, color: [1.0, 0.76, 0.38], radius: 10.0, intensity: 1.15 });
      decals.push({ key: "decal-grate", x: -0.6, y: 0.015, z: 2.8, w: 2.0, d: 1.35, alpha: 0.9 }, { key: "decal-leaves", x: -6.2, y: 0.19, z: -1.8, w: 2.2, d: 1.4, alpha: 0.88 });
    } else if (arch === "charles_bridge") {
      doors = 10; title = "CHARLES RIVER FOOTBRIDGE";
      walk = { minX: -16.8, maxX: 16.8, minZ: -3.2, maxZ: 4.5 };
      meshes.push(
        makeBox("river-water", "water", -34, -1.8, -14, 34, -1.35, 14, { textureKey: "river-water", color: [0.16, 0.30, 0.42], repeatU: 12, repeatV: 5, wave: true, label: "River -1.4m" }),
        makeBox("far-embankment", "wall", -34, -1.35, -11.8, 34, 0.35, -9.8, { textureKey: "granite-curb", color: [0.42, 0.40, 0.38], repeatU: 16, repeatV: 1 }),
        makeBox("far-skyline", "wall", -34, 0.35, -13.0, 34, 5.2, -11.4, { textureKey: "brownstone-carved", color: [0.38, 0.30, 0.30], repeatU: 8.5, repeatV: 1.0 }),
        makeBox("bridge-deck", "ground", -34, -0.45, -4.0, 34, 0.0, 5.2, { textureKey: "limestone-ashlar", color: [0.56, 0.52, 0.48], repeatU: 14, repeatV: 2.2, label: "Bridge 0.0m" }),
        makeBox("pier-w", "pillar", -10.5, -1.7, -4.2, -8.8, -0.45, 5.4, { textureKey: "granite-curb", color: [0.44, 0.42, 0.40], repeatU: 1, repeatV: 1 }),
        makeBox("pier-c", "pillar", -0.8, -1.7, -4.2, 0.8, -0.45, 5.4, { textureKey: "granite-curb", color: [0.44, 0.42, 0.40], repeatU: 1, repeatV: 1 }),
        makeBox("pier-e", "pillar", 8.8, -1.7, -4.2, 10.5, -0.45, 5.4, { textureKey: "granite-curb", color: [0.44, 0.42, 0.40], repeatU: 1, repeatV: 1 }),
        makeBox("parapet-south-base", "wall", -34, 0.0, 4.85, 34, 0.45, 5.30, { textureKey: "granite-curb", color: [0.52, 0.50, 0.48], repeatU: 22, repeatV: 0.4 }),
        makeBox("bridge-south-apron", "water", -34, -1.8, 5.30, 34, -1.34, 15.0, { textureKey: "river-water", color: [0.16, 0.30, 0.42], repeatU: 12, repeatV: 3, wave: true })
      );
      if (hasN) {
        meshes.push(
          makeBox("parapet-nw", "wall", -34, 0.0, -4.15, -2.9, 0.45, -3.65, { textureKey: "granite-curb", color: [0.56, 0.54, 0.51], repeatU: 10, repeatV: 0.4 }),
          makeBox("parapet-ne", "wall", 2.9, 0.0, -4.15, 34, 0.45, -3.65, { textureKey: "granite-curb", color: [0.56, 0.54, 0.51], repeatU: 10, repeatV: 0.4 }),
          makeBox("rail-nw", "railing", -34, 0.45, -4.00, -2.9, 0.98, -3.80, { textureKey: "iron-railing", color: [0.22, 0.25, 0.26], repeatU: 12, repeatV: 0.6 }),
          makeBox("rail-ne", "railing", 2.9, 0.45, -4.00, 34, 0.98, -3.80, { textureKey: "iron-railing", color: [0.22, 0.25, 0.26], repeatU: 12, repeatV: 0.6 }),
          makeBox("bridge-north-spur", "ground", -2.9, -0.45, -10.5, 2.9, 0.0, -3.8, { textureKey: "timber-deck", color: [0.64, 0.48, 0.34], repeatU: 2.5, repeatV: 3.5 })
        );
        addNorthGateArch(standees, lights, -3.92);
      } else {
        meshes.push(
          makeBox("parapet-north-base", "wall", -34, 0.0, -4.15, 34, 0.45, -3.65, { textureKey: "granite-curb", color: [0.56, 0.54, 0.51], repeatU: 22, repeatV: 0.4 }),
          makeBox("parapet-north-rail", "railing", -34, 0.45, -4.00, 34, 0.98, -3.80, { textureKey: "iron-railing", color: [0.22, 0.25, 0.26], repeatU: 26, repeatV: 0.6 })
        );
      }
      standees.push(
        { id: "arthur-npc", key: "prop-arthur-npc", kind: "humanoid", role: "npc", label: "Arthur 1.80m", x: -5.2, z: -0.6, height_m: ARTHUR_HEIGHT_M, aspect: 0.449, projection: "front_0deg", solidW_m: 0.85, solidD_m: 0.65 },
        { id: "bridge-bench", key: "front-park-bench", kind: "prop", label: "Bench 0.95m", x: -8.2, z: -2.95, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "bridge-crate", key: "prop-salvage-crate", kind: "prop", label: "Lamp Crate", x: 5.8, z: -2.95, height_m: 0.85, aspect: 1.12, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.85 },
        { id: "blamp-1", key: "prop-cobble-gaslamp", kind: "prop", label: "Gaslamp 3.5m", x: -11.0, z: -3.25, height_m: 3.50, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "blamp-2", key: "prop-cobble-gaslamp", kind: "prop", label: "Gaslamp 3.5m", x: 3.6, z: -3.25, height_m: 3.50, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "blamp-3", key: "prop-cobble-gaslamp", kind: "prop", label: "Gaslamp 3.5m", x: 11.2, z: -3.25, height_m: 3.50, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -11.0, y: 3.1, z: -3.25, color: [1.0, 0.78, 0.44], radius: 10.0, intensity: 1.2 }, { x: -5.2, y: 2.8, z: -0.6, color: [1.0, 0.85, 0.52], radius: 8.5, intensity: 0.95 }, { x: 11.2, y: 3.1, z: -3.25, color: [1.0, 0.78, 0.44], radius: 10.0, intensity: 1.2 });
      decals.push({ key: "decal-leaves", x: -8.0, y: 0.015, z: -2.0, w: 2.1, d: 1.4, alpha: 0.85 }, { key: "decal-leaves", x: 5.8, y: 0.015, z: 3.5, w: 2.2, d: 1.4, alpha: 0.88 }, { key: "decal-grate", x: 3.6, y: 0.015, z: 0.4, w: 1.7, d: 1.15, alpha: 0.86 });
    } else if (arch === "tower_gate") {
      doors = 8; title = "STEWARD TOWER GATE";
      walk = { minX: -16.8, maxX: 16.8, minZ: -1.6, maxZ: 6.2 };
      groundZones = [{ x0: -34, x1: 34, z0: -14, z1: 0.2, y: 0.18 }, { x0: -34, x1: 34, z0: 5.4, z1: 12, y: 0.18 }];
      addStreetBase(makeBox, meshes, decals, lights, {
        skipNorthWall: true, openSouth: hasS,
        roadTex: "road-asphalt-dashes", roadCol: [0.20, 0.22, 0.26], walkTex: "limestone-ashlar", walkCol: [0.40, 0.41, 0.44],
      });
      meshes.push(
        makeBox("tower-plaza", "ground", -34, -0.26, -3.0, 34, 0.185, 0.2, { textureKey: "limestone-ashlar", color: [0.42, 0.42, 0.45], repeatU: 15, repeatV: 1.5, sideWalk: true, label: "Tower Plaza +0.18m" }),
        makeBox("wall-gate-east", "gate_wall", 7.6, 0.18, -3.45, 34.0, 3.85, -2.55, { textureKey: "plain-brick", color: [0.40, 0.22, 0.22], repeatU: 12.0, repeatV: 1.9, label: "Gate Wall E" }),
        makeBox("wall-cap-east", "trim", 7.5, 3.85, -3.55, 34.0, 4.10, -2.42, { textureKey: "granite-curb", color: [0.48, 0.48, 0.50], repeatU: 10, repeatV: 0.4 }),
        makeBox("tower-courtyard-floor", "ground", 2.0, -0.10, -12.4, 8.6, 0.18, -2.8, { textureKey: "granite-curb", color: [0.26, 0.28, 0.32], repeatU: 3, repeatV: 3 }),
        makeBox("tower-rear-facade", "wall", -34.0, 0.18, -12.6, 34.0, 3.2, -11.4, { textureKey: "limestone-ashlar", color: [0.16, 0.20, 0.28], repeatU: 9.0, repeatV: 0.7, label: "Steward Basalt" })
      );
      if (hasN) {
        meshes.push(
          makeBox("wall-gate-west", "gate_wall", -34.0, 0.18, -3.45, -2.9, 3.85, -2.55, { textureKey: "plain-brick", color: [0.40, 0.22, 0.22], repeatU: 13.0, repeatV: 1.9, label: "Gate Wall W" }),
          makeBox("wall-gate-mid", "wall", 2.9, 0.18, -3.45, 3.4, 3.85, -2.55, { textureKey: "plain-brick", color: [0.40, 0.22, 0.22], repeatU: 0.4, repeatV: 1.9 }),
          makeBox("wall-cap-west", "trim", -34.0, 3.85, -3.55, -2.8, 4.10, -2.42, { textureKey: "granite-curb", color: [0.48, 0.48, 0.50], repeatU: 12, repeatV: 0.4 }),
          makeBox("tower-north-lane", "ground", -3.0, -0.10, -11.6, 3.0, 0.18, -2.4, { textureKey: "cobble-street", color: [0.38, 0.34, 0.34], repeatU: 2.8, repeatV: 3.6 }),
          makeBox("tower-north-back", "wall", -4.2, 0.18, -11.4, 3.2, 5.2, -10.5, { textureKey: "plain-brick", color: [0.26, 0.20, 0.24], repeatU: 2.0, repeatV: 1.2 })
        );
        addNorthGateArch(standees, lights, -2.95);
      } else {
        meshes.push(
          makeBox("wall-gate-west", "gate_wall", -34.0, 0.18, -3.45, 2.8, 3.85, -2.55, { textureKey: "plain-brick", color: [0.40, 0.22, 0.22], repeatU: 16.0, repeatV: 1.9, label: "Gate Wall W" }),
          makeBox("wall-cap-west", "trim", -34.0, 3.85, -3.55, 2.9, 4.10, -2.42, { textureKey: "granite-curb", color: [0.48, 0.48, 0.50], repeatU: 14, repeatV: 0.4 })
        );
      }
      standees.push(
        { id: "steward-spire", key: "front-steward-spire", kind: "landmark", label: "Steward Spire", x: 5.2, z: -9.4, height_m: 11.4, aspect: 0.376, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "steward-gate", key: "front-tower-gate", kind: "gate", label: "Gate 3.85m", x: 5.2, z: -2.40, height_m: 4.15, aspect: 1.084, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "gate-kiosk", key: "front-beacon-kiosk", kind: "prop", label: "Gate Comm", x: -7.6, z: -1.85, height_m: 2.35, aspect: 0.74, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "gate-bench", key: "front-park-bench", kind: "prop", label: "Bench 0.95m", x: -5.0, z: -1.85, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "glamp-1", key: "prop-cobble-gaslamp", kind: "prop", label: "Gaslamp 3.5m", x: -9.8, z: -0.55, height_m: 3.50, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "glamp-2", key: "prop-cobble-gaslamp", kind: "prop", label: "Gaslamp 3.5m", x: 2.8, z: -0.55, height_m: 3.50, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "glamp-3", key: "prop-cobble-gaslamp", kind: "prop", label: "Gaslamp 3.5m", x: 9.8, z: -0.55, height_m: 3.50, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: 5.2, y: 3.2, z: -2.1, color: [1.0, 0.80, 0.44], radius: 12.0, intensity: 1.5 }, { x: 5.2, y: 8.6, z: -10.4, color: [0.32, 0.84, 1.0], radius: 18.0, intensity: 1.45 }, { x: 9.8, y: 3.1, z: -0.55, color: [1.0, 0.76, 0.38], radius: 10.0, intensity: 1.1 });
      ramps.push({ id: "gate-approach-ramp", x0: 1.4, x1: 3.8, z0: 0.6, z1: 3.4, y0: 0, y1: 0.48, dir: "e", textureKey: "granite-curb", label: "Gate Approach" });
      ledges.push({ id: "gate-approach-deck", x0: 3.8, x1: 7.4, z0: 0.6, z1: 3.4, y: 0.48, textureKey: "limestone-ashlar", label: "Gate Deck" });
      blinkGrates.push({ id: "gate-grate-w", x0: -2.2, x1: -1.4, z0: 1.2, z1: 4.0, h: 1.8, blinkPassable: true });
      decals.push({ key: "decal-grate", x: 2.2, y: 0.015, z: 1.2, w: 1.9, d: 1.3, alpha: 0.9 });
    } else if (arch === "beacon_hill" || arch === "state_house") {
      var dome = arch === "state_house";
      title = dome ? "MASSACHUSETTS STATE HOUSE" : "BEACON HILL";
      doors = dome ? 12 : 6;
      groundZones = [{ x0: -34, x1: 34, z0: -14, z1: 0.2, y: 0.18 }, { x0: -34, x1: 34, z0: 5.4, z1: 12, y: 0.18 }];
      addStreetBase(makeBox, meshes, decals, lights, dome ? {
        skipNorthWall: true, openSouth: hasS,
        wallTex: "brownstone-carved", wallCol: [0.68, 0.56, 0.46],
        roadTex: "road-asphalt-dashes", roadCol: [0.26, 0.27, 0.30], walkTex: "limestone-ashlar", walkCol: [0.64, 0.60, 0.54],
      } : {
        openNorth: hasN, openSouth: hasS,
        wallTex: "plain-brick", wallCol: [0.56, 0.20, 0.18], wingTex: "brownstone-facade", wingCol: [0.54, 0.28, 0.24],
        roadTex: "cobble-street", roadCol: [0.38, 0.34, 0.36], walkTex: "sidewalk-brick", walkCol: [0.62, 0.38, 0.32],
      });
      if (dome) {
        meshes.push(
          makeBox("sh-wing-w", "wall", -34, 0.18, -6.2, -5.2, 5.1, -5.0, { textureKey: "brownstone-carved", color: [0.62, 0.46, 0.38], repeatU: 3.6, repeatV: 0.85, label: "Beacon Wing W" }),
          makeBox("sh-wing-e", "wall", 5.2, 0.18, -6.2, 34, 5.1, -5.0, { textureKey: "brownstone-carved", color: [0.62, 0.46, 0.38], repeatU: 3.6, repeatV: 0.85, label: "Beacon Wing E" }),
          makeBox("sh-plaza-apron", "ground", -6.2, -0.20, -6.4, 6.2, 0.185, -4.6, { textureKey: "limestone-ashlar", color: [0.66, 0.62, 0.56], repeatU: 3.2, repeatV: 0.6, sideWalk: true, label: "State House Apron" })
        );
        standees.push(
          { id: "state-house-facade", key: "front-state-house-dome", kind: "landmark", label: "Massachusetts State House", x: 0, z: -4.85, height_m: 7.4, aspect: 1.228, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
          { id: "sh-kiosk", key: "front-beacon-kiosk", kind: "prop", label: "Capitol Bell", x: -9.8, z: -2.75, height_m: 2.35, aspect: 0.74, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
          { id: "sh-hedge-w", key: "front-park-hedge", kind: "prop", x: -7.6, z: -3.75, height_m: 1.35, aspect: 3.092, projection: "front_0deg", solidW_m: 3.4, solidD_m: 0.55 },
          { id: "sh-hedge-e", key: "front-park-hedge", kind: "prop", x: 7.6, z: -3.75, height_m: 1.35, aspect: 3.092, projection: "front_0deg", solidW_m: 3.4, solidD_m: 0.55 },
          { id: "sh-tree-w", key: "prop-autumn-maple", kind: "prop", x: -12.6, z: -3.45, height_m: 5.4, aspect: 0.807, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
          { id: "sh-tree-e", key: "front-boston-tree", kind: "prop", x: 12.6, z: -3.45, height_m: 5.3, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 }
        );
      } else {
        standees.push(
          { id: "bh-pub", key: "front-new-england-pub", kind: "landmark", label: "Beacon Tavern", x: -1.8, z: -4.82, height_m: 4.55, aspect: 1.207, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
          { id: "bh-kiosk", key: "front-beacon-kiosk", kind: "prop", label: "Dispatch Board", x: -8.0, z: -3.25, height_m: 2.35, aspect: 0.74, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
          { id: "bh-cart", key: "front-flower-cart", kind: "prop", label: "Flower Cart", x: 6.4, z: -2.75, height_m: 1.75, aspect: 1.38, projection: "front_0deg", solidW_m: 1.85, solidD_m: 0.75 },
          { id: "bh-hedge", key: "front-park-hedge", kind: "prop", x: 3.4, z: -4.15, height_m: 1.35, aspect: 3.092, projection: "front_0deg", solidW_m: 3.4, solidD_m: 0.55 },
          { id: "bh-tree-w", key: "prop-autumn-maple", kind: "prop", x: -11.4, z: -3.55, height_m: 5.3, aspect: 0.807, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
          { id: "bh-tree-e", key: "front-boston-tree", kind: "prop", x: 10.6, z: -3.55, height_m: 5.1, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 }
        );
      }
      standees.push(
        { id: "hill-bench", key: "front-park-bench", kind: "prop", x: -5.2, z: -2.0, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "hill-l1", key: "prop-cobble-gaslamp", kind: "prop", x: -10.5, z: -0.55, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "hill-l2", key: "prop-cobble-gaslamp", kind: "prop", x: 10.5, z: -0.55, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: 0, y: 4, z: -3, color: [1, 0.82, 0.52], radius: 12, intensity: 1.25 }, { x: -10.5, y: 3.1, z: -0.55, color: [1, 0.78, 0.42], radius: 10, intensity: 1.1 }, { x: 10.5, y: 3.1, z: -0.55, color: [1, 0.78, 0.42], radius: 10, intensity: 1.1 });
      decals.push({ key: "decal-grate", x: -1.8, y: 0.015, z: 2.2, w: 1.85, d: 1.25, alpha: 0.9 });
    } else if (arch === "back_bay") {
      doors = 14; title = "BACK BAY BOULEVARD";
      groundZones = [{ x0: -34, x1: 34, z0: -14, z1: 0.2, y: 0.18 }, { x0: -34, x1: 34, z0: 5.4, z1: 12, y: 0.18 }];
      addStreetBase(makeBox, meshes, decals, lights, {
        openNorth: hasN, openSouth: hasS,
        wallTex: "brownstone-carved", wallCol: [0.66, 0.46, 0.35], wingTex: "limestone-ashlar", wingCol: [0.60, 0.56, 0.50],
        roadTex: "road-asphalt-dashes", roadCol: [0.24, 0.25, 0.29], walkCol: [0.58, 0.46, 0.38],
      });
      standees.push(
        { id: "bb-pub", key: "front-new-england-pub", kind: "landmark", label: "Newbury Bakery", x: -7.4, z: -4.82, height_m: 4.55, aspect: 1.207, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "bb-tkiosk", key: "front-boston-t-kiosk", kind: "landmark", label: "Back Bay T", x: 7.4, z: -4.75, height_m: 3.9, aspect: 1.144, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "bb-tree-w", key: "prop-autumn-maple", kind: "prop", x: -13.4, z: -3.55, height_m: 5.3, aspect: 0.807, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "bb-hedge-c", key: "front-park-hedge", kind: "prop", x: -0.6, z: -4.25, height_m: 1.35, aspect: 3.092, projection: "front_0deg", solidW_m: 3.6, solidD_m: 0.55 },
        { id: "bb-tree-e", key: "front-boston-tree", kind: "prop", x: 13.0, z: -3.55, height_m: 5.1, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "bb-bench", key: "front-park-bench", kind: "prop", label: "Bench", x: -8.0, z: -2.55, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "bb-cart", key: "front-flower-cart", kind: "prop", label: "Cider Cart", x: -4.6, z: -3.15, height_m: 1.78, aspect: 1.38, projection: "front_0deg", solidW_m: 1.85, solidD_m: 0.75 },
        { id: "bb-crate", key: "prop-salvage-crate", kind: "prop", label: "Crate", x: 7.4, z: -2.4, height_m: 0.85, aspect: 1.12, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.85 },
        { id: "bb-l1", key: "prop-cobble-gaslamp", kind: "prop", x: -10.5, z: -0.55, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "bb-l2", key: "prop-cobble-gaslamp", kind: "prop", x: 2.2, z: -0.55, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "bb-l3", key: "prop-cobble-gaslamp", kind: "prop", x: 10.5, z: 6.1, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -10.5, y: 3.1, z: -0.55, color: [1, 0.78, 0.42], radius: 11, intensity: 1.25 }, { x: -7.4, y: 2.8, z: -3.6, color: [1, 0.76, 0.36], radius: 9.5, intensity: 1.15 }, { x: 7.4, y: 3.0, z: -3.6, color: [1, 0.82, 0.48], radius: 11, intensity: 1.25 }, { x: 10.5, y: 3.1, z: 6.1, color: [1, 0.74, 0.38], radius: 10, intensity: 1.1 });
      decals.push({ key: "decal-grate", x: -3.2, y: 0.015, z: 2.4, w: 1.9, d: 1.3, alpha: 0.9 }, { key: "decal-leaves", x: 5.4, y: 0.19, z: -1.8, w: 2.3, d: 1.5, alpha: 0.9 });
    } else if (arch === "boston_common") {
      doors = 14; title = "BOSTON COMMON";
      groundZones = [{ x0: -34, x1: 34, z0: -10, z1: -0.4, y: 0.14 }, { x0: -34, x1: 34, z0: 5.2, z1: 12, y: 0.14 }];
      meshes.push(
        makeBox("common-lawn-n", "ground", -34, -0.3, -10, 34, 0.14, -0.4, { textureKey: "park-grass", color: [0.68, 0.80, 0.64], repeatU: 11, repeatV: 3 }),
        makeBox("common-path", "ground", -34, -0.3, -0.4, 34, 0.0, 5.2, { textureKey: "sidewalk-brick", color: [0.62, 0.46, 0.38], repeatU: 16, repeatV: 2 }),
        makeBox("common-lawn-s", "ground", -34, -0.3, 5.2, 34, 0.14, 10, { textureKey: "park-grass", color: [0.62, 0.74, 0.58], repeatU: 11, repeatV: 2 }),
        makeBox("common-fence", "railing", -34, 0.14, -7.4, 34, 1.05, -7.1, { textureKey: "iron-railing", color: [0.20, 0.24, 0.24], repeatU: 24, repeatV: 0.6 })
      );
      standees.push(
        { id: "cm-monument", key: "front-mall-monument", kind: "landmark", label: "Common Memorial", x: 0, z: -3.4, height_m: 4.1, aspect: 0.562, projection: "front_0deg", solidW_m: 2.1, solidD_m: 1.35 },
        { id: "cm-parkst-t", key: "front-boston-t-kiosk", kind: "landmark", label: "Park St T-Kiosk", x: -10.8, z: -4.4, height_m: 3.9, aspect: 1.144, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "cm-hedge-w", key: "front-park-hedge", kind: "prop", x: -5.6, z: -4.4, height_m: 1.4, aspect: 3.092, projection: "front_0deg", solidW_m: 3.8, solidD_m: 0.60 },
        { id: "cm-hedge-e", key: "front-park-hedge", kind: "prop", x: 6.2, z: -4.4, height_m: 1.4, aspect: 3.092, projection: "front_0deg", solidW_m: 3.8, solidD_m: 0.60 },
        { id: "cm-cart", key: "front-flower-cart", kind: "prop", label: "Park Cart", x: -9.2, z: -2.2, height_m: 1.75, aspect: 1.38, projection: "front_0deg", solidW_m: 1.85, solidD_m: 0.75 },
        { id: "cm-kiosk", key: "front-beacon-kiosk", kind: "prop", label: "Park Plaque", x: 9.6, z: -2.75, height_m: 2.35, aspect: 0.74, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "cm-tree-1", key: "prop-autumn-maple", kind: "prop", x: -14.0, z: -5.4, height_m: 5.6, aspect: 0.807, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "cm-tree-2", key: "front-boston-tree", kind: "prop", x: -4.2, z: -5.8, height_m: 5.2, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "cm-tree-3", key: "prop-autumn-maple", kind: "prop", x: 4.2, z: -5.8, height_m: 5.4, aspect: 0.807, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "cm-tree-4", key: "front-boston-tree", kind: "prop", x: 12.6, z: -5.2, height_m: 5.5, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "cm-b1", key: "front-park-bench", kind: "prop", x: -6.2, z: -1.6, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "cm-b2", key: "front-park-bench", kind: "prop", x: 6.0, z: -1.6, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "cm-l1", key: "prop-cobble-gaslamp", kind: "prop", x: -10, z: -0.9, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "cm-l2", key: "prop-cobble-gaslamp", kind: "prop", x: 0, z: -0.9, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "cm-l3", key: "prop-cobble-gaslamp", kind: "prop", x: 10, z: -0.9, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -10, y: 3.1, z: -0.9, color: [1, 0.84, 0.50], radius: 11, intensity: 1.25 }, { x: 0, y: 3.1, z: -0.9, color: [1, 0.84, 0.50], radius: 12, intensity: 1.35 }, { x: 10, y: 3.1, z: -0.9, color: [1, 0.84, 0.50], radius: 11, intensity: 1.25 });
      decals.push({ key: "decal-leaves", x: -4.2, y: 0.015, z: 1.2, w: 2.5, d: 1.6, alpha: 0.9 }, { key: "decal-leaves", x: 4.5, y: 0.015, z: 3.6, w: 2.4, d: 1.5, alpha: 0.88 }, { key: "decal-leaves", x: -10.5, y: 0.015, z: 2.8, w: 2.3, d: 1.5, alpha: 0.86 });
    } else if (arch === "harborwalk") {
      doors = 12; title = "BOSTON HARBORWALK"; walk = { minX: -16.8, maxX: 16.4, minZ: -3.4, maxZ: 5.8 };
      meshes.push(
        makeBox("harbor-water", "water", -34, -1.8, -14, 34, -1.25, 12, { textureKey: "river-water", color: [0.13, 0.28, 0.42], repeatU: 13, repeatV: 5, wave: true }),
        makeBox("harbor-pier", "ground", -34, -0.45, -4.2, 20, 0.0, 6.6, { textureKey: "limestone-ashlar", color: [0.46, 0.49, 0.53], repeatU: 14, repeatV: 2.6 }),
        makeBox("harbor-rail-n", "railing", -34, 0.0, -4.2, 20, 1.0, -3.85, { textureKey: "iron-railing", color: [0.22, 0.25, 0.27], repeatU: 24, repeatV: 0.6 }),
        makeBox("harbor-rail-e", "railing", 19.6, 0.0, -4.2, 20, 1.0, 6.6, { textureKey: "iron-railing", color: [0.22, 0.25, 0.27], repeatU: 5, repeatV: 0.6 })
      );
      standees.push(
        { id: "hb-boathouse", key: "front-harbor-boathouse", kind: "landmark", label: "Harbor Boathouse", x: 12.6, z: -3.90, height_m: 4.3, aspect: 0.525, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "hb-bol-w", key: "front-harbor-bollard", kind: "prop", x: -7.8, z: -3.3, height_m: 0.85, aspect: 1.219, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "hb-bol-c", key: "front-harbor-bollard", kind: "prop", x: 1.0, z: -3.3, height_m: 0.85, aspect: 1.219, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "hb-bol-e", key: "front-harbor-bollard", kind: "prop", x: 8.8, z: -3.3, height_m: 0.85, aspect: 1.219, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "hb-kiosk", key: "front-beacon-kiosk", kind: "prop", label: "Foghorn Post", x: -6.2, z: -2.45, height_m: 2.35, aspect: 0.74, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "hb-tree-w", key: "prop-autumn-maple", kind: "prop", x: -13.6, z: -3.2, height_m: 5.0, aspect: 0.807, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "hb-bench", key: "front-park-bench", kind: "prop", x: -3.5, z: -2.8, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "hb-drum", key: "prop-fuel-drum", kind: "prop", x: 11.2, z: -2.6, height_m: 0.95, aspect: 0.72, projection: "front_0deg", solidW_m: 0.72, solidD_m: 0.72 },
        { id: "hb-l1", key: "prop-cobble-gaslamp", kind: "prop", x: -10.5, z: -3.3, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "hb-l2", key: "prop-cobble-gaslamp", kind: "prop", x: 4.5, z: -3.3, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -10.5, y: 3.1, z: -3.3, color: [0.68, 0.88, 1.0], radius: 11, intensity: 1.2 }, { x: -6.2, y: 2.6, z: -2.2, color: [0.55, 0.86, 1.0], radius: 9, intensity: 1.05 }, { x: 4.5, y: 3.1, z: -3.3, color: [1.0, 0.80, 0.44], radius: 12, intensity: 1.35 });
      decals.push({ key: "decal-puddle", x: -1.8, y: 0.014, z: 1.6, w: 2.8, d: 1.8, alpha: 0.36 }, { key: "decal-leaves", x: 7.4, y: 0.015, z: 2.4, w: 2.2, d: 1.4, alpha: 0.84 }, { key: "decal-grate", x: -8.8, y: 0.015, z: 0.8, w: 1.8, d: 1.2, alpha: 0.88 });
    } else if (arch === "south_station") {
      doors = 3; title = "SOUTH STATION CONCOURSE";
      groundZones = [{ x0: -34, x1: 34, z0: -14, z1: 0.2, y: 0.18 }, { x0: -34, x1: 34, z0: 5.4, z1: 12, y: 0.18 }];
      addStreetBase(makeBox, meshes, decals, lights, {
        openNorth: hasN, openSouth: hasS,
        wallTex: "limestone-ashlar", wallCol: [0.46, 0.48, 0.52], wingTex: "harbor-slate", wingCol: [0.36, 0.42, 0.50],
        roadTex: "road-asphalt-dashes", roadCol: [0.22, 0.24, 0.28], walkTex: "limestone-ashlar", walkCol: [0.54, 0.53, 0.52],
      });
      if (hasN) addNorthGateArch(standees, lights, -4.92);
      standees.push(
        { id: "ss-clock", key: "front-south-station-clock", kind: "landmark", label: "South Station", x: hasN ? 8.8 : 0, z: -4.85, height_m: 5.8, aspect: 1.614, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "ss-tkiosk", key: "front-boston-t-kiosk", kind: "landmark", label: "Red Line Kiosk", x: -8.2, z: -4.75, height_m: 3.9, aspect: 1.144, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "ss-kiosk", key: "front-beacon-kiosk", kind: "prop", label: "Departure Kiosk", x: -5.6, z: -2.6, height_m: 2.35, aspect: 0.74, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "ss-tree-w", key: "front-boston-tree", kind: "prop", x: -13.6, z: -3.55, height_m: 5.0, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "ss-tree-e", key: "prop-autumn-maple", kind: "prop", x: 13.8, z: -3.55, height_m: 5.2, aspect: 0.807, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "ss-bench", key: "front-park-bench", kind: "prop", x: -3.8, z: -1.8, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "ss-crate", key: "prop-salvage-crate", kind: "prop", x: 5.5, z: -2.5, height_m: 0.85, aspect: 1.12, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.85 },
        { id: "ss-l1", key: "prop-cobble-gaslamp", kind: "prop", x: -9.5, z: -0.55, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "ss-l2", key: "prop-cobble-gaslamp", kind: "prop", x: 9.5, z: -0.55, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -9.5, y: 3.1, z: -0.55, color: [1, 0.78, 0.42], radius: 12, intensity: 1.3 }, { x: 8.8, y: 3.8, z: -3.0, color: [1, 0.86, 0.60], radius: 13, intensity: 1.25 }, { x: 9.5, y: 3.1, z: -0.55, color: [1, 0.78, 0.42], radius: 12, intensity: 1.3 });
      decals.push({ key: "decal-grate", x: 1.6, y: 0.015, z: 2.2, w: 2.0, d: 1.3, alpha: 0.9 });
    } else if (arch === "seaport_market") {
      doors = 9; title = "SEAPORT SALVAGE ROW";
      groundZones = [{ x0: -34, x1: 34, z0: -14, z1: 0.2, y: 0.18 }, { x0: -34, x1: 34, z0: 5.4, z1: 12, y: 0.18 }];
      addStreetBase(makeBox, meshes, decals, lights, {
        openNorth: hasN, openSouth: hasS,
        wallTex: "harbor-slate", wallCol: [0.38, 0.46, 0.56], wingTex: "plain-brick", wingCol: [0.48, 0.28, 0.24],
        roadTex: "cobble-street", roadCol: [0.32, 0.34, 0.38], walkTex: "timber-deck", walkCol: [0.58, 0.46, 0.36],
      });
      if (hasN) addNorthGateArch(standees, lights, -4.92);
      standees.push(
        { id: "sp-awning", key: "front-seaport-awning", kind: "landmark", label: "Salvage Stall", x: -7.6, z: -3.9, height_m: 3.1, aspect: 1.217, projection: "front_0deg", solidW_m: 3.2, solidD_m: 0.85 },
        { id: "sp-pub", key: "front-new-england-pub", kind: "landmark", label: "Wharf Tavern", x: 8.4, z: -4.82, height_m: 4.5, aspect: 1.207, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "sp-bol-w", key: "front-harbor-bollard", kind: "prop", x: -12.4, z: -3.2, height_m: 0.85, aspect: 1.219, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "sp-bol-e", key: "front-harbor-bollard", kind: "prop", x: 12.6, z: -3.2, height_m: 0.85, aspect: 1.219, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "sp-c1", key: "prop-salvage-crate", kind: "prop", x: -5.2, z: -2.4, height_m: 0.85, aspect: 1.12, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.85 },
        { id: "sp-d1", key: "prop-fuel-drum", kind: "prop", x: -3.6, z: -2.4, height_m: 0.95, aspect: 0.72, projection: "front_0deg", solidW_m: 0.72, solidD_m: 0.72 },
        { id: "sp-c2", key: "prop-salvage-crate", kind: "prop", x: 4.2, z: -2.75, height_m: 0.85, aspect: 1.12, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.85 },
        { id: "sp-d2", key: "prop-fuel-drum", kind: "prop", x: 5.8, z: -2.75, height_m: 0.95, aspect: 0.72, projection: "front_0deg", solidW_m: 0.72, solidD_m: 0.72 },
        { id: "sp-bar", key: "prop-jersey-barrier", kind: "prop", x: 6.4, z: 2.3, height_m: 1.0, aspect: 1.95, projection: "front_0deg", solidW_m: 2.0, solidD_m: 0.68 },
        { id: "sp-l1", key: "prop-cobble-gaslamp", kind: "prop", x: -10.4, z: -0.55, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "sp-l2", key: "prop-cobble-gaslamp", kind: "prop", x: 3.8, z: -0.55, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "sp-l3", key: "prop-lamp-post", kind: "prop", x: 11.4, z: -0.55, height_m: 3.4, aspect: 0.4, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -10.4, y: 3.1, z: -0.55, color: [1, 0.72, 0.36], radius: 11, intensity: 1.25 }, { x: 8.4, y: 2.8, z: -3.5, color: [1, 0.78, 0.38], radius: 11, intensity: 1.35 }, { x: 3.8, y: 3.1, z: -0.55, color: [1, 0.72, 0.36], radius: 12, intensity: 1.35 });
      decals.push({ key: "decal-leaves", x: -2.6, y: 0.19, z: -2.4, w: 2.4, d: 1.5, alpha: 0.9 }, { key: "decal-grate", x: -1.4, y: 0.015, z: 2.6, w: 1.9, d: 1.3, alpha: 0.9 });
    } else if (arch === "esplanade_dock") {
      doors = 14; title = "ESPLANADE TIMBER DOCK";
      walk = { minX: -16.8, maxX: 16.8, minZ: -3.2, maxZ: 5.6 };
      groundZones = [{ x0: -34, x1: 34, z0: -16.0, z1: -12.0, y: 0.24 }];
      meshes.push(
        makeBox("esp-water", "water", -34, -1.8, -14, 34, -1.30, 14, { textureKey: "river-water", color: [0.14, 0.32, 0.44], repeatU: 12, repeatV: 5, wave: true, label: "Charles River" }),
        makeBox("esp-embankment", "wall", -34, -1.30, -14.2, 34, 0.28, -12.2, { textureKey: "granite-curb", color: [0.40, 0.39, 0.38], repeatU: 16, repeatV: 1 }),
        makeBox("esp-pier", "ground", -34, -0.45, -4.0, 34, 0.0, 12.8, { textureKey: "timber-deck", color: [0.68, 0.52, 0.38], repeatU: 10, repeatV: 5.2, label: "Timber Pier" }),
        makeBox("esp-rail-n", "railing", -34, 0.0, -4.15, 34, 0.96, -3.85, { textureKey: "iron-railing", color: [0.22, 0.25, 0.27], repeatU: 26, repeatV: 0.6 }),
        makeBox("esp-piling-w", "pillar", -10.5, -1.7, -4.2, -9.2, -0.45, 6.5, { textureKey: "granite-curb", color: [0.36, 0.30, 0.24], repeatU: 1, repeatV: 1 }),
        makeBox("esp-piling-e", "pillar", 9.2, -1.7, -4.2, 10.5, -0.45, 6.5, { textureKey: "granite-curb", color: [0.36, 0.30, 0.24], repeatU: 1, repeatV: 1 }),
        makeBox("esp-curb-south", "trim", -34, 0.0, 5.8, 34, 0.22, 6.25, { textureKey: "granite-curb", color: [0.40, 0.34, 0.28], repeatU: 20, repeatV: 0.4 })
      );
      standees.push(
        { id: "esp-skyline-c", key: "front-charles-skyline", kind: "landmark", label: "Cambridge Skyline", x: 0, z: -13.6, height_m: 7.8, aspect: 3.015, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "esp-skyline-w", key: "front-charles-skyline", kind: "landmark", label: "Charles Skyline W", x: -22.2, z: -13.8, height_m: 7.2, aspect: 3.015, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true, flipX: true },
        { id: "esp-skyline-e", key: "front-charles-skyline", kind: "landmark", label: "Charles Skyline E", x: 22.2, z: -13.8, height_m: 7.2, aspect: 3.015, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true, flipX: true },
        { id: "esp-boathouse", key: "front-harbor-boathouse", kind: "landmark", label: "Charles Boathouse", x: 5.8, z: -3.85, height_m: 4.4, aspect: 0.525, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "esp-bol-w", key: "front-harbor-bollard", kind: "prop", label: "Bollard", x: -4.0, z: -3.3, height_m: 0.85, aspect: 1.219, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "esp-bol-e", key: "front-harbor-bollard", kind: "prop", label: "Bollard", x: 4.0, z: -3.3, height_m: 0.85, aspect: 1.219, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "esp-kiosk", key: "front-beacon-kiosk", kind: "prop", label: "Boathouse Post", x: -8.6, z: -2.7, height_m: 2.35, aspect: 0.74, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "esp-tree-w", key: "prop-autumn-maple", kind: "prop", x: -13.2, z: -3.2, height_m: 5.1, aspect: 0.807, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "esp-bench", key: "front-park-bench", kind: "prop", label: "Bench", x: -6.0, z: -2.9, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "esp-crate", key: "prop-salvage-crate", kind: "prop", label: "Crate", x: 6.4, z: -2.7, height_m: 0.85, aspect: 1.12, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.85 },
        { id: "esp-drum", key: "prop-fuel-drum", kind: "prop", label: "Drum", x: 8.6, z: -2.7, height_m: 0.95, aspect: 0.72, projection: "front_0deg", solidW_m: 0.72, solidD_m: 0.72 },
        { id: "esp-l1", key: "prop-cobble-gaslamp", kind: "prop", x: -10.8, z: -3.25, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "esp-l2", key: "prop-cobble-gaslamp", kind: "prop", x: 0.2, z: -3.25, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "esp-l3", key: "prop-cobble-gaslamp", kind: "prop", x: 11.0, z: -3.25, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -10.8, y: 3.1, z: -3.25, color: [0.74, 0.90, 1.0], radius: 11, intensity: 1.2 }, { x: -8.6, y: 2.5, z: -2.2, color: [1.0, 0.82, 0.46], radius: 8.5, intensity: 1.05 }, { x: 0.2, y: 3.1, z: -3.25, color: [1.0, 0.82, 0.46], radius: 12, intensity: 1.3 }, { x: 11.0, y: 3.1, z: -3.25, color: [0.74, 0.90, 1.0], radius: 11, intensity: 1.15 });
      ramps.push({ id: "esp-overlook-ramp", x0: -4.2, x1: -1.4, z0: 1.2, z1: 4.0, y0: 0, y1: 0.65, dir: "e", textureKey: "timber-deck", label: "Pier Ramp" });
      ledges.push({ id: "esp-overlook-deck", x0: -1.4, x1: 3.8, z0: 1.2, z1: 4.0, y: 0.65, textureKey: "timber-deck", label: "River Overlook" });
      decals.push({ key: "decal-leaves", x: -3.5, y: 0.015, z: 1.2, w: 2.3, d: 1.5, alpha: 0.86 });
    } else if (arch === "copley_library") {
      doors = 3; title = "COPLEY LIBRARY PLAZA";
      groundZones = [{ x0: -34, x1: 34, z0: -14, z1: 0.2, y: 0.18 }, { x0: -34, x1: 34, z0: 5.4, z1: 12, y: 0.18 }];
      addStreetBase(makeBox, meshes, decals, lights, {
        skipNorthWall: true, openSouth: hasS,
        roadTex: "road-asphalt-dashes", roadCol: [0.24, 0.25, 0.28], walkTex: "limestone-ashlar", walkCol: [0.62, 0.58, 0.52],
      });
      meshes.push(
        makeBox("lib-plaza", "ground", -34, -0.26, -5.2, 34, 0.185, 0.2, { textureKey: "limestone-ashlar", color: [0.60, 0.56, 0.50], repeatU: 12, repeatV: 2, sideWalk: true, label: "Library Plaza" }),
        makeBox("lib-facade-w", "wall", -34, 0.18, -7.2, hasN ? -3.1 : 34, 7.6, -5.4, { textureKey: "limestone-ashlar", color: [0.62, 0.58, 0.52], repeatU: hasN ? 4.2 : 8, repeatV: 1.4, label: "Public Library" })
      );
      if (hasN) {
        meshes.push(
          makeBox("lib-facade-e", "wall", 3.1, 0.18, -7.2, 34, 7.6, -5.4, { textureKey: "limestone-ashlar", color: [0.62, 0.58, 0.52], repeatU: 4.2, repeatV: 1.4 }),
          makeBox("lib-north-lane", "ground", -3.4, -0.20, -13.0, 3.4, 0.182, -4.6, { textureKey: "limestone-ashlar", color: [0.54, 0.51, 0.46], repeatU: 2.5, repeatV: 3.5 }),
          makeBox("lib-north-back", "wall", -4.8, 0.18, -12.6, 4.8, 6.0, -11.4, { textureKey: "brownstone-carved", color: [0.30, 0.25, 0.28], repeatU: 2.2, repeatV: 1.0 })
        );
        addNorthGateArch(standees, lights, -4.92);
      }
      standees.push(
        { id: "lib-portico", key: "front-copley-portico", kind: "landmark", label: "Library Portico", x: hasN ? -9.6 : 0, z: -4.85, height_m: 5.4, aspect: 2.023, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "lib-arch-e", key: "front-library-arch", kind: "landmark", label: "Library Arch E", x: 8.6, z: -4.75, height_m: 4.8, aspect: 1.498, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "lib-tkiosk", key: "front-boston-t-kiosk", kind: "landmark", label: "Copley T-Kiosk", x: 14.0, z: -4.65, height_m: 3.8, aspect: 1.144, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "lib-kiosk", key: "front-beacon-kiosk", kind: "prop", label: "Catalog Kiosk", x: -4.6, z: -2.85, height_m: 2.35, aspect: 0.74, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "lib-cart", key: "front-flower-cart", kind: "prop", label: "Book Cart", x: 4.8, z: -2.85, height_m: 1.75, aspect: 1.38, projection: "front_0deg", solidW_m: 1.85, solidD_m: 0.75 },
        { id: "lib-tree-w", key: "prop-autumn-maple", kind: "prop", x: -13.6, z: -3.5, height_m: 5.3, aspect: 0.807, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "lib-b1", key: "front-park-bench", kind: "prop", label: "Bench", x: -7.4, z: -2.4, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "lib-b2", key: "front-park-bench", kind: "prop", label: "Bench", x: 7.4, z: -2.4, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "lib-l1", key: "prop-cobble-gaslamp", kind: "prop", x: -11.2, z: -0.55, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "lib-l2", key: "prop-cobble-gaslamp", kind: "prop", x: -3.6, z: -0.55, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "lib-l3", key: "prop-cobble-gaslamp", kind: "prop", x: 11.2, z: -0.55, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -11.2, y: 3.1, z: -0.55, color: [1.0, 0.84, 0.56], radius: 12, intensity: 0.95 }, { x: 8.6, y: 4.0, z: -3.2, color: [1.0, 0.88, 0.64], radius: 13, intensity: 0.90 }, { x: 11.2, y: 3.1, z: -0.55, color: [1.0, 0.84, 0.56], radius: 12, intensity: 0.95 });
      decals.push({ key: "decal-grate", x: -3.6, y: 0.015, z: 2.2, w: 1.9, d: 1.3, alpha: 0.9 });
    } else if (arch === "north_end_alley") {
      doors = 12; title = "NORTH END BRICK ALLEY";
      walk = { minX: -16.8, maxX: 16.8, minZ: -3.4, maxZ: 5.8 };
      meshes.push(
        makeBox("alley-floor", "ground", -34, -0.30, -4.6, 34, 0.0, 7.8, { textureKey: "cobble-street", color: [0.42, 0.34, 0.31], repeatU: 16, repeatV: 3, label: "Cobble Alley" }),
        makeBox("alley-walk-n", "sidewalk", -34, -0.30, -5.8, 34, 0.14, -4.6, { textureKey: "granite-curb", color: [0.52, 0.46, 0.40], repeatU: 18, repeatV: 0.8 }),
        makeBox("alley-wall-n", "wall", -34, 0.14, -7.2, 34, 7.4, -5.6, { textureKey: "stucco-ochre", color: [0.76, 0.56, 0.38], repeatU: 9, repeatV: 1.3, label: "Ochre Tenements" }),
        makeBox("alley-cornice-n", "trim", -34, 7.2, -7.3, 34, 7.6, -5.3, { textureKey: "granite-curb", color: [0.46, 0.38, 0.34], repeatU: 20, repeatV: 0.4 }),
        makeBox("alley-wall-s", "wall", -34, 0.0, 7.6, 34, 0.88, 13.5, { textureKey: "granite-curb", color: [0.30, 0.25, 0.23], repeatU: 22, repeatV: 1.2 })
      );
      standees.push(
        { id: "ne-arch", key: "front-north-end-arch", kind: "landmark", label: "North End Arch", x: 0, z: -5.0, height_m: 5.2, aspect: 0.982, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "ne-bistro", key: "front-bistro-terrace", kind: "landmark", label: "Bistro Terrace", x: 5.6, z: -4.2, height_m: 3.4, aspect: 0.991, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "ne-pub", key: "front-new-england-pub", kind: "landmark", label: "North End Bakery", x: -7.2, z: -5.1, height_m: 4.5, aspect: 1.207, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "ne-cart", key: "front-flower-cart", kind: "prop", label: "Ember Cart", x: -2.6, z: -2.85, height_m: 1.75, aspect: 1.38, projection: "front_0deg", solidW_m: 1.85, solidD_m: 0.75 },
        { id: "ne-tree-w", key: "prop-autumn-maple", kind: "prop", x: -13.0, z: -3.55, height_m: 5.1, aspect: 0.807, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "ne-c1", key: "prop-salvage-crate", kind: "prop", label: "Crate", x: -7.8, z: -2.6, height_m: 0.85, aspect: 1.12, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.85 },
        { id: "ne-d1", key: "prop-fuel-drum", kind: "prop", label: "Drum", x: -5.4, z: -2.6, height_m: 0.95, aspect: 0.72, projection: "front_0deg", solidW_m: 0.72, solidD_m: 0.72 },
        { id: "ne-bar", key: "prop-jersey-barrier", kind: "prop", label: "Barrier", x: 5.2, z: 2.6, height_m: 1.0, aspect: 1.95, projection: "front_0deg", solidW_m: 2.0, solidD_m: 0.68 },
        { id: "ne-c2", key: "prop-salvage-crate", kind: "prop", label: "Stash", x: 8.8, z: -2.4, height_m: 0.85, aspect: 1.12, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.85 },
        { id: "ne-l1", key: "prop-cobble-gaslamp", kind: "prop", x: -10.6, z: -3.5, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "ne-l2", key: "prop-cobble-gaslamp", kind: "prop", x: -0.5, z: -3.5, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "ne-l3", key: "prop-cobble-gaslamp", kind: "prop", x: 10.8, z: -3.5, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -10.6, y: 3.1, z: -3.5, color: [1.0, 0.70, 0.34], radius: 10, intensity: 1.25 }, { x: -7.2, y: 2.8, z: -3.8, color: [1.0, 0.66, 0.32], radius: 10, intensity: 1.25 }, { x: -0.5, y: 3.1, z: -3.5, color: [1.0, 0.74, 0.38], radius: 11, intensity: 1.3 }, { x: 10.8, y: 3.1, z: -3.5, color: [1.0, 0.68, 0.32], radius: 10, intensity: 1.25 });
      decals.push({ key: "decal-leaves", x: -2.4, y: 0.015, z: 0.8, w: 2.2, d: 1.4, alpha: 0.9 }, { key: "decal-puddle", x: 2.2, y: 0.014, z: 1.8, w: 2.6, d: 1.7, alpha: 0.36 }, { key: "decal-grate", x: -6.4, y: 0.015, z: 1.2, w: 1.8, d: 1.2, alpha: 0.88 });
    } else if (arch === "commonwealth_mall") {
      doors = 9; title = "COMMONWEALTH MALL";
      groundZones = [{ x0: -34, x1: 34, z0: -1.6, z1: 2.6, y: 0.12 }];
      meshes.push(
        makeBox("mall-walk-n", "ground", -34, -0.30, -5.2, 34, 0.0, -1.6, { textureKey: "sidewalk-brick", color: [0.58, 0.44, 0.38], repeatU: 16, repeatV: 1.5, label: "North Promenade" }),
        makeBox("mall-grass", "sidewalk", -34, -0.30, -1.6, 34, 0.12, 2.6, { textureKey: "park-grass", color: [0.68, 0.80, 0.64], repeatU: 12, repeatV: 2, label: "Park Mall +0.12m" }),
        makeBox("mall-walk-s", "ground", -34, -0.30, 2.6, 34, 0.0, 13.5, { textureKey: "sidewalk-brick", color: [0.54, 0.42, 0.36], repeatU: 16, repeatV: 3.2, label: "South Promenade" })
      );
      if (hasN) {
        meshes.push(
          makeBox("mall-wall-nw", "wall", -34, 0.0, -7.2, -3.1, 6.0, -5.2, { textureKey: "brownstone-carved", color: [0.60, 0.40, 0.32], repeatU: 4.2, repeatV: 1.0 }),
          makeBox("mall-wall-ne", "wall", 3.1, 0.0, -7.2, 34, 6.0, -5.2, { textureKey: "brownstone-carved", color: [0.60, 0.40, 0.32], repeatU: 4.2, repeatV: 1.0 }),
          makeBox("mall-north-lane", "ground", -3.4, -0.30, -13.0, 3.4, 0.0, -4.8, { textureKey: "cobble-street", color: [0.44, 0.40, 0.38], repeatU: 3.0, repeatV: 4.0 }),
          makeBox("mall-alley-w", "wall", -4.1, 0.0, -12.4, -3.1, 5.8, -7.1, { textureKey: "plain-brick", color: [0.34, 0.22, 0.22], repeatU: 2.0, repeatV: 1.4 }),
          makeBox("mall-alley-e", "wall", 3.1, 0.0, -12.4, 4.1, 5.8, -7.1, { textureKey: "plain-brick", color: [0.34, 0.22, 0.22], repeatU: 2.0, repeatV: 1.4 }),
          makeBox("mall-north-back", "wall", -5.2, 0.0, -12.6, 5.2, 5.9, -11.4, { textureKey: "brownstone-carved", color: [0.28, 0.22, 0.26], repeatU: 2.2, repeatV: 1.0 })
        );
        addNorthGateArch(standees, lights, -5.05);
      } else {
        meshes.push(makeBox("mall-wall-n", "wall", -34, 0.0, -7.2, 34, 6.0, -5.2, { textureKey: "brownstone-carved", color: [0.60, 0.40, 0.32], repeatU: 9.0, repeatV: 1.0, label: "Back Bay Rowhouses" }));
      }
      standees.push(
        { id: "mall-monument", key: "front-mall-monument", kind: "landmark", label: "Mall Memorial", x: -6.8, z: 0.55, height_m: 4.1, aspect: 0.621, projection: "front_0deg", solidW_m: 2.1, solidD_m: 1.35 },
        { id: "mall-cart", key: "front-flower-cart", kind: "prop", label: "Flower Cart", x: 4.4, z: 0.55, height_m: 1.75, aspect: 1.38, projection: "front_0deg", solidW_m: 1.85, solidD_m: 0.75 },
        { id: "mall-hedge-w", key: "front-park-hedge", kind: "prop", x: -6.4, z: -1.1, height_m: 1.45, aspect: 3.092, projection: "front_0deg", solidW_m: 3.8, solidD_m: 0.60 },
        { id: "mall-hedge-e", key: "front-park-hedge", kind: "prop", x: 6.4, z: -1.1, height_m: 1.45, aspect: 3.092, projection: "front_0deg", solidW_m: 3.8, solidD_m: 0.60 },
        { id: "mall-tree-w1", key: "prop-autumn-maple", kind: "prop", x: -13.4, z: -3.55, height_m: 5.4, aspect: 0.807, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "mall-tree-w2", key: "front-boston-tree", kind: "prop", x: -8.4, z: -3.55, height_m: 5.0, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "mall-tree-e1", key: "prop-autumn-maple", kind: "prop", x: 8.4, z: -3.55, height_m: 5.2, aspect: 0.807, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "mall-tree-e2", key: "front-boston-tree", kind: "prop", x: 13.4, z: -3.55, height_m: 5.3, aspect: 0.803, projection: "front_0deg", solidW_m: 0.75, solidD_m: 0.75 },
        { id: "mw-b1", key: "front-park-bench", kind: "prop", label: "Bench", x: -4.2, z: 0.60, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "mw-b2", key: "front-park-bench", kind: "prop", label: "Bench", x: 7.8, z: 0.55, height_m: 0.95, aspect: 1.719, projection: "front_0deg", solidW_m: 1.75, solidD_m: 0.65 },
        { id: "mw-kiosk", key: "front-beacon-kiosk", kind: "prop", label: "Mall Plaque", x: -11.2, z: 0.65, height_m: 2.35, aspect: 0.74, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.65 },
        { id: "mw-l1", key: "prop-cobble-gaslamp", kind: "prop", x: -11.0, z: -2.2, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "mw-l2", key: "prop-cobble-gaslamp", kind: "prop", x: -4.4, z: -2.2, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "mw-l3", key: "prop-cobble-gaslamp", kind: "prop", x: 11.0, z: -2.2, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "mw-l4", key: "prop-cobble-gaslamp", kind: "prop", x: -6.0, z: 3.3, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 },
        { id: "mw-l5", key: "prop-cobble-gaslamp", kind: "prop", x: 9.8, z: 3.3, height_m: 3.5, aspect: 0.244, projection: "front_0deg", solidW_m: 0.45, solidD_m: 0.45 }
      );
      lights.push({ x: -11.0, y: 3.1, z: -2.2, color: [1, 0.82, 0.48], radius: 11, intensity: 1.0 }, { x: -4.4, y: 3.1, z: -2.2, color: [1, 0.84, 0.52], radius: 12, intensity: 0.95 }, { x: 11.0, y: 3.1, z: -2.2, color: [1, 0.82, 0.48], radius: 11, intensity: 1.0 });
      ramps.push({ id: "mall-ramp-w", x0: -2.6, x1: -0.6, z0: 2.4, z1: 4.8, y0: 0, y1: 0.55, dir: "e", textureKey: "granite-curb", label: "Mall Ramp W" });
      ramps.push({ id: "mall-ramp-e", x0: 3.6, x1: 5.6, z0: 2.4, z1: 4.8, y0: 0, y1: 0.55, dir: "w", textureKey: "granite-curb", label: "Mall Ramp E" });
      ledges.push({ id: "mall-plaza-deck", x0: -0.6, x1: 3.6, z0: 2.4, z1: 4.8, y: 0.55, textureKey: "limestone-ashlar", label: "Mall Overlook" });
      bounceVents.push({ id: "mall-vent", x: 1.5, z: 5.4, radiusM: 0.85, power: 680 });
      decals.push({ key: "decal-leaves", x: -4.2, y: 0.13, z: 0.6, w: 2.6, d: 1.6, alpha: 0.92 }, { key: "decal-leaves", x: 3.8, y: 0.13, z: 1.2, w: 2.5, d: 1.6, alpha: 0.90 }, { key: "decal-leaves", x: -8.5, y: 0.015, z: -3.4, w: 2.3, d: 1.4, alpha: 0.86 }, { key: "decal-grate", x: 2.8, y: 0.015, z: 3.8, w: 1.9, d: 1.3, alpha: 0.88 });
    } else if (arch === "marcy_house") {
      doors = 4; title = "OAK ST #14 — MARCY'S PARLOR";
      walk = { minX: -7.4, maxX: 7.4, minZ: -3.2, maxZ: 4.5 };
      groundZones = [{ x0: -3.4, x1: 3.4, z0: -1.4, z1: 2.2, y: 0.015 }];
      meshes.push(
        makeBox("mh-apron", "ground", -20, -0.65, -10, 20, -0.30, 12, { color: [0.09, 0.07, 0.10] }),
        makeBox("mh-floor", "ground", -8.4, -0.30, -4.8, 8.4, 0.0, 5.2, { textureKey: "timber-deck", color: [0.76, 0.56, 0.38], repeatU: 5.5, repeatV: 3.4, label: "Parlor Floor" }),
        makeBox("mh-rug", "trim", -3.4, 0.0, -1.4, 3.4, 0.016, 2.2, { textureKey: "sidewalk-brick", color: [0.62, 0.24, 0.20], repeatU: 2.6, repeatV: 1.4, label: "Parlor Rug" }),
        makeBox("mh-back", "wall", -8.6, 0.0, -5.2, 8.6, 5.2, -4.65, { textureKey: "brownstone-facade", color: [0.46, 0.30, 0.24], repeatU: 3.2, repeatV: 1.0 }),
        makeBox("mh-wall-w", "wall", -8.6, 0.0, -4.8, -7.8, 4.4, 5.2, { textureKey: "stucco-ochre", color: [0.58, 0.44, 0.34], repeatU: 2.2, repeatV: 1.0 }),
        makeBox("mh-wall-e", "wall", 7.8, 0.0, -4.8, 8.6, 4.4, 5.2, { textureKey: "stucco-ochre", color: [0.58, 0.44, 0.34], repeatU: 2.2, repeatV: 1.0 }),
        makeBox("mh-south-w", "wall", -8.6, 0.0, 4.8, -1.9, 0.82, 5.4, { textureKey: "granite-curb", color: [0.42, 0.32, 0.26], repeatU: 3, repeatV: 0.4 }),
        makeBox("mh-south-e", "wall", 1.9, 0.0, 4.8, 8.6, 0.82, 5.4, { textureKey: "granite-curb", color: [0.42, 0.32, 0.26], repeatU: 3, repeatV: 0.4 }),
        makeBox("mh-stoop", "ground", -2.1, -0.25, 4.8, 2.1, 0.01, 9.6, { textureKey: "cobble-street", color: [0.52, 0.44, 0.38], repeatU: 2.2, repeatV: 2.4, label: "Front Door Stoop" }),
        makeBox("mh-thr", "trim", -1.85, 0.012, 4.65, 1.85, 0.055, 5.15, { color: [1.0, 0.78, 0.38], emissive: 0.44 })
      );
      ramps.push({ id: "mh-nook-ramp", x0: 3.4, x1: 5.0, z0: 1.4, z1: 3.4, y0: 0, y1: 0.36, dir: "e", textureKey: "timber-deck", label: "Bay Step" });
      ledges.push({ id: "mh-nook-deck", x0: 5.0, x1: 7.2, z0: 1.4, z1: 3.4, y: 0.36, textureKey: "timber-deck", label: "Window Nook" });
      bounceVents.push({ id: "mh-cushion-hop", x: -5.4, z: 2.6, radiusM: 0.82, power: 620 });
      standees.push(
        { id: "mh-parlor-wall", key: "front-marcy-interior", kind: "landmark", label: "Marcy's Parlor", x: 0, z: -4.42, height_m: 4.9, aspect: 1.966, projection: "front_0deg", solidW_m: 0, solidD_m: 0, noShadow: true },
        { id: "mh-arthur-pack", key: "prop-salvage-crate", kind: "prop", label: "Arthur's Backpack", x: 4.8, z: -2.45, height_m: 0.85, aspect: 1.12, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.85 },
        { id: "mh-cookie-tin", key: "front-cookie-tin", kind: "prop", label: "Mom's Cookie Tin", x: -2.6, z: -2.65, height_m: 0.36, aspect: 1.665, projection: "front_0deg", solidW_m: 0, solidD_m: 0 },
        { id: "mh-coffer", key: "prop-relic-coffer", kind: "prop", label: "Heirloom Coffer", x: -5.2, z: -2.35, height_m: 0.95, aspect: 1.058, projection: "front_0deg", solidW_m: 0.95, solidD_m: 0.72 }
      );
      lights.push({ x: 0, y: 3.2, z: -2.8, color: [1.0, 0.80, 0.48], radius: 11.5, intensity: 1.45 }, { x: -4.8, y: 2.4, z: -1.6, color: [1.0, 0.72, 0.36], radius: 8.5, intensity: 1.15 }, { x: 0, y: 2.2, z: 4.6, color: [1.0, 0.78, 0.42], radius: 8.0, intensity: 1.10 });
      decals.push({ key: "decal-leaves", x: 0.4, y: 0.018, z: 4.1, w: 1.8, d: 1.1, alpha: 0.72 });
    }

    addDistrictVerticality(arch, meshes, standees, ramps, ledges, bounceVents, blinkGrates, makeBox);
    if (typeof doorMask === "number") doors = doorMask & 15;
    var isRiver = arch === "charles_bridge" || arch === "esplanade_dock" || arch === "harborwalk" || arch === "seaport_market";
    var isWarm = arch === "north_end_alley" || arch === "beacon_hill" || arch === "marcy_house";
    return {
      id: "f0-" + arch, archetype: arch, title: title, doors: doors,
      walkBoundsM: walk, groundZones: groundZones, meshes: meshes, decals: decals, standees: standees,
      lights: lights, ramps: ramps, ledges: ledges, bounceVents: bounceVents, blinkGrates: blinkGrates,
      theme: {
        skyTop: isRiver ? [0.13, 0.22, 0.35] : (isWarm ? [0.14, 0.11, 0.20] : [0.18, 0.20, 0.30]),
        skyHorizon: isRiver ? [0.60, 0.45, 0.36] : (isWarm ? [0.50, 0.30, 0.22] : [0.60, 0.40, 0.28]),
        fogColor: isRiver ? [0.30, 0.32, 0.36] : (isWarm ? [0.26, 0.19, 0.17] : [0.34, 0.26, 0.24]),
        fogNear: 20, fogFar: 54, sunDir: [-0.46, 0.70, 0.54], sunColor: [1.0, 0.86, 0.66],
        ambientSky: arch === "marcy_house" ? [0.56, 0.48, 0.46] : [0.46, 0.50, 0.62],
        ambientGround: arch === "marcy_house" ? [0.32, 0.22, 0.16] : [0.24, 0.19, 0.17],
      },
    };
  }

  return { ALL_DISTRICTS: ALL_DISTRICTS, INTERIOR_DISTRICTS: INTERIOR_DISTRICTS, addStreetBase: addStreetBase, buildDistrictSpec: buildDistrictSpec };
});
