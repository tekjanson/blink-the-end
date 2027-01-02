(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.B2eWorldGrammar = api;
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function () {
  "use strict";

  // WebView 74 safe: strict ES5 syntax (var/function only).
  // B2E Engine — Minecraft-Style Multi-Noise Districts + Ontology-Driven Room Grammar
  // + 3-State Map Fog of War + Zero-Credit Ontology Coherence Auditor.

  function hash2i(seed, x, y) {
    var h = (seed | 0) ^ Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }

  function smoothstep(t) {
    return t * t * (3 - 2 * t);
  }

  function valueNoise2d(seed, x, y, scale) {
    var sc = scale || 1;
    var sx = x / sc;
    var sy = y / sc;
    var x0 = Math.floor(sx);
    var y0 = Math.floor(sy);
    var fx = smoothstep(sx - x0);
    var fy = smoothstep(sy - y0);
    var v00 = hash2i(seed, x0, y0);
    var v10 = hash2i(seed, x0 + 1, y0);
    var v01 = hash2i(seed, x0, y0 + 1);
    var v11 = hash2i(seed, x0 + 1, y0 + 1);
    var a = v00 + (v10 - v00) * fx;
    var b = v01 + (v11 - v01) * fx;
    return a + (b - a) * fy;
  }

  function sampleNoise2d(seed, x, y, scale) {
    var sc = scale || 2.8;
    var o1 = valueNoise2d(seed, x, y, sc);
    var o2 = valueNoise2d((seed | 0) + 1013, x, y, sc * 0.5);
    return o1 * 0.68 + o2 * 0.32;
  }

  function sampleFloorFields(seed, floorNum, x, y, z) {
    var base = ((seed | 0) ^ Math.imul(floorNum | 0, 9137) ^ Math.imul((z | 0) + 1, 2719)) | 0;
    return {
      security: sampleNoise2d(base + 11, x, y, 2.7),
      industrial: sampleNoise2d(base + 293, x, y, 2.9),
      shelter: sampleNoise2d(base + 617, x, y, 2.5),
    };
  }

  function countDoors(doors) {
    var n = 0;
    if (doors & 1) n += 1;
    if (doors & 2) n += 1;
    if (doors & 4) n += 1;
    if (doors & 8) n += 1;
    return n;
  }

  var BIOME_FAMILIES = [
    { id: "sunken_atrium", name: "Sunken Atrium", district: "civic", archetype: "transit_plaza", grammar: "colonnade_nave", landmark: "atrium_fountain", palette: { floorTint: "#5b4134", wallTint: "#3f2e28", accent: "#f59e0b", light: "#fbbf24", asphaltBias: 0.60 } },
    { id: "brick_arcade", name: "Brick Arcade", district: "civic", archetype: "archive_study", grammar: "arched_gallery", landmark: "arcade_kiosk", palette: { floorTint: "#6c3d30", wallTint: "#4a271f", accent: "#ea580c", light: "#fdba74", asphaltBias: 0.64 } },
    { id: "transit_vault", name: "Transit Vault", district: "transit", archetype: "transit_plaza", grammar: "platform_concourse", landmark: "ticket_spine", palette: { floorTint: "#364152", wallTint: "#1e293b", accent: "#0284c7", light: "#38bdf8", asphaltBias: 0.44 } },
    { id: "flooded_boiler", name: "Flooded Boiler", district: "industrial", archetype: "fuel_depot", grammar: "boiler_lanes", landmark: "steam_manifold", palette: { floorTint: "#3c332d", wallTint: "#27211d", accent: "#ea580c", light: "#fb923c", asphaltBias: 0.40 } },
    { id: "overgrown_courtyard", name: "Overgrown Courtyard", district: "shelter", archetype: "archive_study", grammar: "garden_cloister", landmark: "ivy_planter_ring", palette: { floorTint: "#344638", wallTint: "#223127", accent: "#16a34a", light: "#4ade80", asphaltBias: 0.68 } },
    { id: "security_concourse", name: "Security Concourse", district: "security", archetype: "security_checkpoint", grammar: "checkpoint_bastion", landmark: "turnstile_bunker", palette: { floorTint: "#2f3644", wallTint: "#1b202b", accent: "#dc2626", light: "#f87171", asphaltBias: 0.46 } },
  ];

  function getBiomeDef(id) {
    for (var i = 0; i < BIOME_FAMILIES.length; i += 1) {
      if (BIOME_FAMILIES[i].id === id) return BIOME_FAMILIES[i];
    }
    return BIOME_FAMILIES[0];
  }

  function assignBiomeRegions(rooms3d, cells, seed, floorNum) {
    if (!cells || !cells.length) return 0;
    var base = ((seed | 0) ^ Math.imul((floorNum | 0) + 1, 7919)) | 0;
    var kCount = Math.min(cells.length, Math.min(BIOME_FAMILIES.length, Math.max(3, Math.round(cells.length / 4.2))));
    var anchors = [cells[Math.abs(base) % cells.length]];
    var i, j, c, a, d;
    while (anchors.length < kCount) {
      var bestCell = null, bestMinD = -1;
      for (i = 0; i < cells.length; i += 1) {
        c = cells[i];
        var minD = 1e9;
        for (j = 0; j < anchors.length; j += 1) {
          a = anchors[j];
          d = Math.hypot(c.x - a.x, c.y - a.y) + Math.abs((c.z || 0) - (a.z || 0)) * 2.2;
          if (d < minD) minD = d;
        }
        var sc = minD + hash2i(base + 31, c.x * 5 + anchors.length, c.y * 7) * 0.12;
        if (sc > bestMinD) { bestMinD = sc; bestCell = c; }
      }
      if (!bestCell) break;
      anchors.push(bestCell);
    }
    var rot = Math.abs((seed | 0) + (floorNum | 0) * 3) % BIOME_FAMILIES.length;
    var usedBiomes = {};
    for (i = 0; i < cells.length; i += 1) {
      var cl = cells[i], rm = rooms3d[cl.z][cl.y][cl.x], bestIdx = 0, bestDist = 1e9;
      var warp = (sampleNoise2d(base + 431, cl.x, cl.y, 2.4) - 0.5) * 0.65;
      for (j = 0; j < anchors.length; j += 1) {
        var an = anchors[j];
        var score = Math.hypot(cl.x - an.x, cl.y - an.y) + Math.abs((cl.z || 0) - (an.z || 0)) * 2.4 + warp * (j % 2 === 0 ? 1 : -1);
        if (score < bestDist) { bestDist = score; bestIdx = j; }
      }
      var bDef = BIOME_FAMILIES[(rot + bestIdx) % BIOME_FAMILIES.length], pal = bDef.palette;
      rm.biome = bDef.id; rm.biomeName = bDef.name; rm.biomeGrammar = bDef.grammar; rm.biomeLandmark = bDef.landmark;
      rm.biomePalette = { floorTint: pal.floorTint, wallTint: pal.wallTint, accent: pal.accent, light: pal.light, asphaltBias: pal.asphaltBias };
      usedBiomes[bDef.id] = true;
    }
    return Object.keys(usedBiomes).length;
  }

  function assignArchetype(rm, T) {
    var n = rm.noise || { security: 0.5, industrial: 0.5, shelter: 0.5 };
    var bDef = rm.biome ? getBiomeDef(rm.biome) : null;
    if (rm.type === T.START) { rm.archetype = "transit_plaza"; rm.district = bDef ? bDef.district : "civic"; return; }
    if (rm.type === T.BOSS) { rm.archetype = "quarantine_boss"; rm.district = "security"; return; }
    if (rm.type === T.SHOP) { rm.archetype = "salvage_market"; rm.district = "civic"; return; }
    if (rm.type === T.HEAL) { rm.archetype = "triage_bay"; rm.district = "shelter"; return; }
    if (rm.type === T.TREASURE) { rm.archetype = "relic_alcove"; rm.district = "archive"; return; }
    if (rm.type === T.FORGE) { rm.archetype = "forge_bay"; rm.district = "industrial"; return; }
    if (rm.type === T.SHRINE) { rm.archetype = "shrine_sanctum"; rm.district = "security"; return; }
    if (rm.hasSeal) { rm.archetype = "relay_substation"; rm.district = "security"; return; }
    if (rm.layer >= 1) { rm.archetype = "sniper_overpass"; rm.district = "transit"; return; }
    if (bDef) { rm.archetype = bDef.archetype; rm.district = bDef.district; return; }
    if (n.industrial >= 0.58) { rm.archetype = "fuel_depot"; rm.district = "industrial"; return; }
    if (n.security >= 0.60 || rm.isEliteRoom) { rm.archetype = "security_checkpoint"; rm.district = "security"; return; }
    if (n.shelter >= 0.62) { rm.archetype = "archive_study"; rm.district = "civic"; return; }
    rm.archetype = "transit_plaza";
    rm.district = "transit";
  }

  function recomputeBfs(rooms3d, activeLayers, gridSz, sx, sy, DX, DY, DOOR_UP, DOOR_DOWN) {
    var vis = [];
    var z, y, x;
    for (z = 0; z < rooms3d.length; z += 1) {
      vis[z] = [];
      for (y = 0; y < gridSz; y += 1) {
        vis[z][y] = [];
        for (x = 0; x < gridSz; x += 1) vis[z][y][x] = -1;
      }
    }
    var q = [{ x: sx, y: sy, z: 0, depth: 0 }];
    vis[0][sy][sx] = 0;
    var maxD = 0;
    while (q.length > 0) {
      var cur = q.shift();
      var rm = rooms3d[cur.z][cur.y][cur.x];
      rm.depth = cur.depth;
      rm.zone = cur.depth <= 2 ? 0 : (cur.depth <= 4 ? 1 : 2);
      if (cur.depth > maxD) maxD = cur.depth;
      var d, nx, ny;
      for (d = 0; d < 4; d += 1) {
        if (!(rm.doors & (1 << d))) continue;
        nx = cur.x + DX[d];
        ny = cur.y + DY[d];
        if (nx < 0 || nx >= gridSz || ny < 0 || ny >= gridSz) continue;
        if (!rooms3d[cur.z][ny][nx].exists || vis[cur.z][ny][nx] >= 0) continue;
        vis[cur.z][ny][nx] = cur.depth + 1;
        q.push({ x: nx, y: ny, z: cur.z, depth: cur.depth + 1 });
      }
      if ((rm.doors & DOOR_UP) && cur.z + 1 < activeLayers && rooms3d[cur.z + 1][cur.y][cur.x].exists && vis[cur.z + 1][cur.y][cur.x] < 0) {
        vis[cur.z + 1][cur.y][cur.x] = cur.depth + 1;
        q.push({ x: cur.x, y: cur.y, z: cur.z + 1, depth: cur.depth + 1 });
      }
      if ((rm.doors & DOOR_DOWN) && cur.z - 1 >= 0 && rooms3d[cur.z - 1][cur.y][cur.x].exists && vis[cur.z - 1][cur.y][cur.x] < 0) {
        vis[cur.z - 1][cur.y][cur.x] = cur.depth + 1;
        q.push({ x: cur.x, y: cur.y, z: cur.z - 1, depth: cur.depth + 1 });
      }
    }
    return maxD;
  }

  function refineFloorTopology(rooms3d, cells, cfg) {
    var T = cfg.types;
    var DX = cfg.dx;
    var DY = cfg.dy;
    var DOOR_UP = cfg.doors.UP;
    var DOOR_DOWN = cfg.doors.DOWN;
    var gridSz = cfg.gridSz;
    var sx = cfg.sx;
    var sy = cfg.sy;
    var seed = cfg.seed | 0;
    var floorNum = cfg.floorNum || 1;
    var activeLayers = cfg.activeLayers || 1;
    var i, c, rm;

    // A. Sample continuous Minecraft-style noise fields per cell
    for (i = 0; i < cells.length; i += 1) {
      c = cells[i];
      rm = rooms3d[c.z][c.y][c.x];
      rm.noise = sampleFloorFields(seed, floorNum, c.x, c.y, c.z);
    }

    // B. Initial BFS depths before cross-links
    recomputeBfs(rooms3d, activeLayers, gridSz, sx, sy, DX, DY, DOOR_UP, DOOR_DOWN);

    // C. Add 20-30% natural district cross-link loops (never shortcutting START to deep Boss)
    var targetLoops = cells.length >= 6 ? Math.max(1, Math.round(cells.length * 0.24)) : 0;
    var loopsAdded = 0;
    var cands = [];
    for (i = 0; i < cells.length; i += 1) {
      c = cells[i];
      rm = rooms3d[c.z][c.y][c.x];
      for (var d = 1; d <= 2; d += 1) { // East & South pairs only (avoid duplicate checks)
        if (rm.doors & (1 << d)) continue;
        var nx = c.x + DX[d];
        var ny = c.y + DY[d];
        if (nx < 0 || nx >= gridSz || ny < 0 || ny >= gridSz) continue;
        var nb = rooms3d[c.z][ny][nx];
        if (!nb.exists) continue;
        if ((c.x === sx && c.y === sy && c.z === 0 && nb.depth >= 4) ||
            (nx === sx && ny === sy && c.z === 0 && rm.depth >= 4)) continue;
        var secDiff = Math.abs(rm.noise.security - nb.noise.security);
        if (secDiff < 0.34) {
          cands.push({ x: c.x, y: c.y, z: c.z, nx: nx, ny: ny, d: d, score: secDiff + hash2i(seed + 77, c.x * 7 + nx, c.y * 11 + ny) * 0.22 });
        }
      }
    }
    cands.sort(function (a, b) { return a.score - b.score; });
    for (i = 0; i < cands.length && loopsAdded < targetLoops; i += 1) {
      var lc = cands[i];
      rooms3d[lc.z][lc.y][lc.x].doors |= (1 << lc.d);
      rooms3d[lc.z][lc.ny][lc.nx].doors |= (1 << ((lc.d + 2) % 4));
      loopsAdded += 1;
    }

    // Recompute exact BFS depths & zones with natural loops
    var maxFloorDepth = recomputeBfs(rooms3d, activeLayers, gridSz, sx, sy, DX, DY, DOOR_UP, DOOR_DOWN);

    // Helper: pick highest-scoring unused COMBAT cell
    function isFreeCombat(cell) {
      var rr = rooms3d[cell.z][cell.y][cell.x];
      return rr.type === T.COMBAT && !rr.hasSeal && !rr.isEliteRoom && !(cell.x === sx && cell.y === sy && cell.z === 1);
    }
    function pickBest(list, scoreFn) {
      var best = null;
      var bestS = -1e9;
      for (var k = 0; k < list.length; k += 1) {
        var sc = scoreFn(list[k], rooms3d[list[k].z][list[k].y][list[k].x]);
        if (sc > bestS) { bestS = sc; best = list[k]; }
      }
      return best;
    }

    // D1. Boss: farthest highest layer + high security
    var bossCell = pickBest(cells.slice(1), function (cell, rr) {
      var man = Math.abs(cell.x - sx) + Math.abs(cell.y - sy);
      return cell.z * 100 + rr.depth * 12 + Math.round((rr.noise ? rr.noise.security : 0.5) * 25) + man;
    }) || cells[cells.length - 1];
    rooms3d[bossCell.z][bossCell.y][bossCell.x].type = T.BOSS;

    // D2. Shop: high-shelter multi-door hub at mid-depth (2..3)
    var shopCell = pickBest(cells.filter(isFreeCombat), function (_cell, rr) {
      var dc = countDoors(rr.doors);
      return (dc >= 2 ? 40 : 0) + (rr.depth >= 2 && rr.depth <= 3 ? 30 : -Math.abs(rr.depth - 2.5) * 6) + (rr.noise.shelter * 35);
    });
    if (shopCell) {
      rooms3d[shopCell.z][shopCell.y][shopCell.x].type = T.SHOP;
      rooms3d[shopCell.z][shopCell.y][shopCell.x].cleared = true;
    }

    // D3. Treasure, Forge, Shrine: prefer dead-end alcoves branching off industrial/security pockets
    var alcoveTypes = [T.TREASURE];
    if (cfg.hasTechForge) alcoveTypes.push(T.FORGE);
    if (cfg.hasShrineDuel) alcoveTypes.push(T.SHRINE);
    for (i = 0; i < alcoveTypes.length; i += 1) {
      var at = alcoveTypes[i];
      var picked = pickBest(cells.filter(isFreeCombat), function (_cell, rr) {
        var dc = countDoors(rr.doors);
        var noisePref = at === T.FORGE ? rr.noise.industrial : (at === T.SHRINE ? rr.noise.security : (1 - rr.noise.security));
        return (dc === 1 ? 35 : 0) + rr.depth * 4 + noisePref * 28;
      });
      if (picked) {
        rooms3d[picked.z][picked.y][picked.x].type = at;
        rooms3d[picked.z][picked.y][picked.x].cleared = true;
      }
    }

    // D4. Relay Seals: high-security deep combat rooms spaced >= 2 Manhattan apart
    var sealsTarget = cfg.instantBossMode ? 0 : (floorNum <= 2 ? 2 : (activeLayers >= 3 ? 3 : 2));
    var sealPool = cells.filter(isFreeCombat).sort(function (a, b) {
      var ra = rooms3d[a.z][a.y][a.x];
      var rb = rooms3d[b.z][b.y][b.x];
      return (rb.depth * 10 + rb.noise.security * 24) - (ra.depth * 10 + ra.noise.security * 24);
    });
    var sealPicked = [];
    for (i = 0; i < sealPool.length && sealPicked.length < sealsTarget; i += 1) {
      var cand = sealPool[i];
      var farEnough = true;
      for (var sp = 0; sp < sealPicked.length; sp += 1) {
        if (sealPicked[sp].z === cand.z && (Math.abs(sealPicked[sp].x - cand.x) + Math.abs(sealPicked[sp].y - cand.y) < 2)) {
          farEnough = false;
          break;
        }
      }
      if (farEnough || i >= sealPool.length - (sealsTarget - sealPicked.length)) {
        rooms3d[cand.z][cand.y][cand.x].hasSeal = true;
        rooms3d[cand.z][cand.y][cand.x].sealBroken = false;
        sealPicked.push(cand);
      }
    }

    // D5. Mid-Floor Elite Guardian in Inner/Apex high-security room
    var elitePool = cells.filter(isFreeCombat);
    var eliteCand = pickBest(elitePool, function (_cell, rr) {
      return (rr.depth >= 3 ? 25 : 0) + rr.noise.security * 30;
    });
    if (eliteCand) {
      rooms3d[eliteCand.z][eliteCand.y][eliteCand.x].isEliteRoom = true;
    }

    // D6. Clinic Sanctuary (ROOM_HEAL): preserves D0/D1=100%, D2+=65% standalone hash guarantee
    var healHash = ((Math.imul(seed ^ (floorNum * 0x9e3779b1), 0x45d9f3b)) >>> 0) % 100;
    if (!cfg.instantBossMode && healHash < ((cfg.danger || 0) <= 1 ? 100 : 65)) {
      var healPool = cells.filter(isFreeCombat);
      var healCand = pickBest(healPool, function (_cell, rr) {
        var dc = countDoors(rr.doors);
        return (rr.depth >= 2 ? 25 : 0) + (dc >= 2 ? 20 : 0) + rr.noise.shelter * 35;
      });
      if (healCand) {
        var hrm = rooms3d[healCand.z][healCand.y][healCand.x];
        hrm.type = T.HEAL;
        hrm.cleared = true;
        hrm.rewardTaken = false;
        hrm.healStandT = 0;
      }
    }

    // E. Sculpt Voronoi + noise Minecraft-style biome regions, then assign semantic archetype & district
    var biomeCount = assignBiomeRegions(rooms3d, cells, seed, floorNum);
    for (i = 0; i < cells.length; i += 1) {
      c = cells[i];
      assignArchetype(rooms3d[c.z][c.y][c.x], T);
    }

    return {
      maxFloorDepth: maxFloorDepth,
      loopsAdded: loopsAdded,
      sealsRequired: sealPicked.length,
      biomeCount: biomeCount,
    };
  }

  var OBJECT_ONTOLOGY = {
    tnt_barrel: { role: "hazard", domain: "industrial", forbiddenArchetypes: ["triage_bay", "salvage_market", "transit_plaza_start"], pillarBand: [54, 145], radius: 32, marginPx: 16, groundOnly: true },
    gold_crate: { role: "satellite", domain: "civic", pillarBand: [44, 136], radius: 32, marginPx: 16, groundOnly: true },
    sniper: { role: "unit", domain: "security", prefersElevated: true, radius: 28, marginPx: 8, groundOnly: false },
    brute: { role: "unit", domain: "security", prefersWideLane: true, radius: 30, marginPx: 8, groundOnly: false },
    charger: { role: "unit", domain: "security", prefersWideLane: true, radius: 28, marginPx: 8, groundOnly: false },
    swarmer: { role: "unit", domain: "swarm", packAffinity: true, radius: 26, marginPx: 8, groundOnly: false },
  };

  function sampleCandidates(grid, wb, stepPx, groundOnly) {
    var out = [];
    if (!grid || !wb) return out;
    var step = stepPx || 48;
    var x, y, gx, gy, val;
    for (y = wb.minY + 64; y <= wb.maxY - 64; y += step) {
      for (x = wb.minX + 64; x <= wb.maxX - 64; x += step) {
        gx = Math.floor(x / grid.cellSize);
        gy = Math.floor(y / grid.cellSize);
        if (gx < 0 || gy < 0 || gx >= grid.width || gy >= grid.height) continue;
        val = grid.data[gy * grid.width + gx];
        if (groundOnly ? (val === 1) : (val !== 0)) out.push({ x: x, y: y, cell: val });
      }
    }
    return out;
  }

  function nearestSolidDist(field, x, y, grid) {
    var gx = Math.max(0, Math.min(grid.width - 1, Math.floor(x / grid.cellSize)));
    var gy = Math.max(0, Math.min(grid.height - 1, Math.floor(y / grid.cellSize)));
    return field.walkDist[gy * grid.width + gx];
  }

  function isInDoorSightline(rm, x, y, pad) {
    var d = (rm && typeof rm.doors === "number") ? rm.doors : 15;
    var p = pad || 115;
    if ((d & 1) && Math.abs(x - 960) < p && y < 480) return true;
    if ((d & 4) && Math.abs(x - 960) < p && y > 600) return true;
    if ((d & 8) && Math.abs(y - 540) < p && x < 760) return true;
    if ((d & 2) && Math.abs(y - 540) < p && x > 1160) return true;
    return false;
  }

  var GRAMMAR_PILLARS = {
    colonnade_nave: [[520, 340, 76, 76], [1324, 340, 76, 76], [520, 664, 76, 76], [1324, 664, 76, 76]],
    arched_gallery: [[420, 265, 86, 68], [1414, 265, 86, 68], [420, 748, 86, 68], [1414, 748, 86, 68]],
    platform_concourse: [[560, 335, 118, 60], [1242, 335, 118, 60], [560, 685, 118, 60], [1242, 685, 118, 60]],
    boiler_lanes: [[490, 355, 92, 82], [1338, 643, 92, 82], [650, 675, 86, 72], [1184, 333, 86, 72]],
    garden_cloister: [[545, 345, 92, 74], [1283, 345, 92, 74], [545, 661, 92, 74], [1283, 661, 92, 74]],
    checkpoint_bastion: [[555, 360, 112, 64], [1253, 360, 112, 64], [555, 656, 112, 64], [1253, 656, 112, 64]],
  };

  function applyBiomeArchitecture(rm, opts) {
    if (!rm || rm.isPrologue) return null;
    var o = opts || {}, rw = o.roomW || 1920, rh = o.roomH || 1080;
    var grammar = rm.biomeGrammar || (rm.biome ? getBiomeDef(rm.biome).grammar : "colonnade_nave");
    var plats = Array.isArray(rm.plats) ? rm.plats : [];
    var specs = GRAMMAR_PILLARS[grammar] || GRAMMAR_PILLARS.colonnade_nave;
    var colH = (o.isOutdoor || grammar === "garden_cloister" || grammar === "checkpoint_bastion") ? 66 : 118;
    var kept = [];
    for (var i = 0; i < specs.length; i += 1) {
      var s = specs[i], clash = isInDoorSightline(rm, s[0] + s[2] * 0.5, s[1] + s[3] * 0.5, 125);
      for (var pi = 0; !clash && pi < plats.length; pi += 1) {
        var pl = plats[pi];
        if (pl && !pl.floating && s[0] - 54 < pl.x + pl.w && s[0] + s[2] + 54 > pl.x && s[1] - 54 < pl.y + pl.h && s[1] + s[3] + 54 > pl.y) clash = true;
      }
      if (!clash) kept.push({ x: s[0], y: s[1], w: s[2], h: s[3], height: colH, style: o.obstacleStyle || grammar, grammar: grammar, biome: rm.biome || "sunken_atrium" });
    }
    if (kept.length >= 2) rm.pillars = kept;
    rm.biomeLandmarkPos = { x: rw * 0.5, y: rh * 0.5, id: rm.biomeLandmark || "atrium_fountain" };
    return { grammar: grammar, pillars: rm.pillars.length, landmark: rm.biomeLandmarkPos };
  }

  function planRoomCrates(rm, px, py, seed, opts) {
    var o = opts || {}, rw = o.roomW || 1920, rh = o.roomH || 1080;
    var pillars = (rm && Array.isArray(rm.pillars)) ? rm.pillars : [];
    var gaps = (rm && Array.isArray(rm.gaps)) ? rm.gaps : [];
    var alcoves = [[280, 270], [rw - 280, 270], [280, rh - 270], [rw - 280, rh - 270], [350, 240], [rw - 350, 240], [350, rh - 240], [rw - 350, rh - 240]];
    var flanks = [[660, 420], [rw - 660, 420], [660, rh - 420], [rw - 660, rh - 420], [520, 495], [rw - 520, 495], [760, 320], [rw - 760, rh - 320]];
    function spotOk(x, y, used) {
      if (Math.hypot(x - px, y - py) < 180 || isInDoorSightline(rm, x, y, 165)) return false;
      var k;
      for (k = 0; k < pillars.length; k += 1) if (x > pillars[k].x - 42 && x < pillars[k].x + pillars[k].w + 42 && y > pillars[k].y - 42 && y < pillars[k].y + pillars[k].h + 42) return false;
      for (k = 0; k < gaps.length; k += 1) if (x > gaps[k].x - 40 && x < gaps[k].x + gaps[k].w + 40 && y > gaps[k].y - 40 && y < gaps[k].y + gaps[k].h + 40) return false;
      for (k = 0; k < used.length; k += 1) if (Math.hypot(x - used[k].x, y - used[k].y) < 130) return false;
      return true;
    }
    var used = [], out = [], rot = Math.abs(seed | 0);
    var tntCount = o.tntCount != null ? o.tntCount : 1, goldCount = o.goldCount != null ? o.goldCount : 2, i, pt;
    for (i = 0; i < flanks.length && out.length < tntCount; i += 1) {
      pt = flanks[(rot + i) % flanks.length];
      if (spotOk(pt[0], pt[1], used)) { used.push({ x: pt[0], y: pt[1] }); out.push({ x: pt[0], y: pt[1], isTnt: true, role: "tactical_flank" }); }
    }
    for (i = 0; i < alcoves.length && (out.length - tntCount) < goldCount; i += 1) {
      pt = alcoves[(rot + i) % alcoves.length];
      if (spotOk(pt[0], pt[1], used)) { used.push({ x: pt[0], y: pt[1] }); out.push({ x: pt[0], y: pt[1], isTnt: false, role: "alcove_depot" }); }
    }
    return out;
  }

  function dressRoomWithOntology(rm, grid, wb, payload, opts) {
    var sp = (opts && opts.safePlacement) || root.B2eSafePlacement;
    if (!rm || !grid || !wb || !sp) return { ok: true, skipped: true };
    var field = sp.buildDistanceField(grid);
    var occupied = [];
    if (typeof payload.px === "number" && typeof payload.py === "number" && isFinite(payload.px) && isFinite(payload.py)) {
      occupied.push({ x: payload.px, y: payload.py, r: 34 });
    }
    var groundCands = sampleCandidates(grid, wb, 48, true);
    var walkCands = sampleCandidates(grid, wb, 48, false);
    var anchors = [];

    function pickCandidate(cands, r, marginPx, groundOnly, avoidDoors, spacingPx, scoreFn, origX, origY) {
      var best = null;
      var bestScore = -1e9;
      for (var i = 0; i < cands.length; i += 1) {
        var pt = cands[i];
        var ok = sp.isFootprintSafe(grid, pt.x, pt.y, r, {
          marginPx: marginPx, groundOnly: groundOnly, avoidDoors: avoidDoors,
          doorClearPx: 140, spacingPx: spacingPx, walkBounds: wb, occupied: occupied,
        });
        if (!ok.ok) continue;
        var sc = scoreFn(pt, ok.distPx);
        // Mild preference for staying near original intent when ties occur
        sc -= Math.hypot(pt.x - origX, pt.y - origY) * 0.008;
        if (sc > bestScore) { bestScore = sc; best = pt; }
      }
      if (best) return { x: best.x, y: best.y, safe: true };
      return sp.placeSafely(grid, origX, origY, r, {
        marginPx: marginPx, groundOnly: groundOnly, avoidDoors: avoidDoors,
        doorClearPx: 140, spacingPx: spacingPx, walkBounds: wb, occupied: occupied,
      });
    }

    // Pass 1: Objectives
    var objs = payload.objectives || [];
    for (var oi = 0; oi < objs.length; oi += 1) {
      var ob = objs[oi];
      if (!ob || !ob.ref) continue;
      var orad = ob.r || 36;
      var ores = sp.placeSafely(grid, ob.ref.x, ob.ref.y, orad, {
        marginPx: 14, groundOnly: true, avoidDoors: true, doorClearPx: 140, spacingPx: 16, walkBounds: wb, occupied: occupied,
      });
      ob.ref.x = ores.x; ob.ref.y = ores.y;
      if (ob.sync) ob.sync(ores.x, ores.y);
      occupied.push({ x: ores.x, y: ores.y, r: orad });
      anchors.push({ kind: "objective", x: ores.x, y: ores.y });
    }

    // Pass 2: Crates & TNT Barrels (cluster near pillars/anchors, away from player/doors)
    var crates = payload.crates || [];
    for (var ci = 0; ci < crates.length; ci += 1) {
      var cr = crates[ci];
      if (!cr) continue;
      var isTnt = Boolean(cr.isTnt || cr.kind === 1 || cr.type === 1);
      var crR = Math.max(32, Number(cr.r) || 28);
      var cres = pickCandidate(groundCands, crR, 16, true, true, 22, function (pt) {
        var sd = nearestSolidDist(field, pt.x, pt.y, grid);
        var sc = 0;
        // Prefer corner alcoves & wall flanks; penalize blocking door sightlines
        if (isInDoorSightline(rm, pt.x, pt.y, 145)) sc -= 65;
        if (sd >= 44 && sd <= 145) sc += 36;
        else if (sd > 145) sc -= (sd - 145) * 0.14;
        // TNT prefers chokepoint flanks near cover; Gold prefers quiet corner/wall supply depots
        if (isTnt && anchors.length > 0) {
          var ad = Math.hypot(pt.x - anchors[0].x, pt.y - anchors[0].y);
          sc += ad >= 70 && ad <= 260 ? 22 : 0;
        } else if (!isTnt) {
          var edgeDist = Math.min(pt.x - wb.minX, wb.maxX - pt.x, pt.y - wb.minY, wb.maxY - pt.y);
          if (edgeDist <= 220) sc += 24;
        }
        return sc;
      }, cr.x, cr.y);
      cr.x = cres.x; cr.y = cres.y;
      occupied.push({ x: cr.x, y: cr.y, r: crR });
      anchors.push({ kind: isTnt ? "tnt_barrel" : "gold_crate", x: cr.x, y: cr.y });
    }

    // Pass 3: Enemy squads guided by ontology (Snipers->elevated, Swarmers->packs, Brutes->wide lanes)
    var enemies = payload.enemies || [];
    var firstSwarm = null;
    for (var ei = 0; ei < enemies.length; ei += 1) {
      var en = enemies[ei];
      if (!en || en.isFlying) continue;
      var er = (Number(en.radius) || 22) + 6;
      var ek = en.kind;
      var eres = pickCandidate(walkCands, er, 8, false, false, 8, function (pt, distPx) {
        var sc = 0;
        if (ek === 3) { // Sniper prefers elevated terraces with clear distance
          if (pt.cell === 2) sc += 90;
          sc += Math.min(30, distPx * 0.4);
        } else if (ek === 1 || ek === 2) { // Brute/Charger prefers wide ground lanes guarding anchors
          if (pt.cell === 1) sc += 28;
          sc += Math.min(40, distPx * 0.55);
          if (anchors.length > 0) {
            var gd = Math.hypot(pt.x - anchors[0].x, pt.y - anchors[0].y);
            if (gd >= 60 && gd <= 240) sc += 24;
          }
        } else if (ek === 0) { // Swarmer flocks in ecological packs
          if (pt.cell === 1) sc += 18;
          if (firstSwarm) {
            var pd = Math.hypot(pt.x - firstSwarm.x, pt.y - firstSwarm.y);
            sc += (pd >= 48 && pd <= 150) ? 45 : -Math.max(0, pd - 150) * 0.15;
          }
        }
        return sc;
      }, en.x, en.y);
      en.x = eres.x; en.y = eres.y;
      occupied.push({ x: en.x, y: en.y, r: er });
      if (ek === 0 && !firstSwarm) firstSwarm = { x: en.x, y: en.y };
    }

    return { ok: true, anchorsPlaced: anchors.length, dressedCrates: crates.length, dressedEnemies: enemies.length };
  }

  function computeFogOfWar(grid3d, curZ, gridSz, DX, DY) {
    var layer = grid3d[curZ] || [];
    var vis = [];
    var y, x, d, nx, ny, rm, nr;
    var visitedCount = 0;
    var totalCount = 0;
    for (y = 0; y < gridSz; y += 1) {
      vis[y] = [];
      for (x = 0; x < gridSz; x += 1) {
        rm = layer[y] && layer[y][x];
        if (!rm || !rm.exists) { vis[y][x] = 0; continue; }
        totalCount += 1;
        if (rm.visited) { vis[y][x] = 2; visitedCount += 1; continue; }
        var adjVisited = false;
        for (d = 0; d < 4; d += 1) {
          if (!(rm.doors & (1 << d))) continue;
          nx = x + DX[d]; ny = y + DY[d];
          nr = (nx >= 0 && nx < gridSz && ny >= 0 && ny < gridSz && layer[ny]) ? layer[ny][nx] : null;
          if (nr && nr.exists && nr.visited) { adjVisited = true; break; }
        }
        vis[y][x] = adjVisited ? 1 : 0;
      }
    }
    return { vis: vis, visitedCount: visitedCount, totalCount: totalCount };
  }

  function auditFloorAndRoomOntology(rooms3d, activeLayers, gridSz, T, opts) {
    var issues = [];
    var roomCount = 0;
    var edgeSum = 0;
    var missingArch = 0;
    var badNoise = 0;
    var biomes = {};
    var adjPairs = 0;
    var sameBiomePairs = 0;
    for (var z = 0; z < (activeLayers || 1); z += 1) {
      for (var y = 0; y < gridSz; y += 1) {
        for (var x = 0; x < gridSz; x += 1) {
          var rm = rooms3d[z] && rooms3d[z][y] && rooms3d[z][y][x];
          if (!rm || !rm.exists) continue;
          roomCount += 1;
          if (!rm.archetype) missingArch += 1;
          if (rm.biome) biomes[rm.biome] = true;
          if (!rm.noise || !isFinite(rm.noise.security) || !isFinite(rm.noise.industrial) || !isFinite(rm.noise.shelter)) badNoise += 1;
          edgeSum += countDoors(rm.doors);
          if ((rm.doors & 2) && x + 1 < gridSz && rooms3d[z][y][x + 1] && rooms3d[z][y][x + 1].exists) {
            adjPairs += 1;
            if (rm.biome && rm.biome === rooms3d[z][y][x + 1].biome) sameBiomePairs += 1;
          }
          if ((rm.doors & 4) && y + 1 < gridSz && rooms3d[z][y + 1][x] && rooms3d[z][y + 1][x].exists) {
            adjPairs += 1;
            if (rm.biome && rm.biome === rooms3d[z][y + 1][x].biome) sameBiomePairs += 1;
          }
        }
      }
    }
    var loops = Math.floor(edgeSum / 2) - (roomCount - 1);
    var biomeCount = Object.keys(biomes).length;
    var biomeCoherence = adjPairs > 0 ? Number((sameBiomePairs / adjPairs).toFixed(3)) : 1;
    if (missingArch > 0) issues.push("missing_archetype:" + missingArch);
    if (badNoise > 0) issues.push("invalid_noise_fields:" + badNoise);
    if (opts && opts.requireLoops && roomCount >= 8 && loops < 1) issues.push("no_natural_loops:edges=" + (edgeSum / 2) + ",rooms=" + roomCount);
    return { ok: issues.length === 0, roomCount: roomCount, loops: loops, biomeCount: biomeCount, biomeCoherence: biomeCoherence, issues: issues };
  }

  return {
    BIOME_FAMILIES: BIOME_FAMILIES,
    OBJECT_ONTOLOGY: OBJECT_ONTOLOGY,
    getBiomeDef: getBiomeDef,
    sampleNoise2d: sampleNoise2d,
    sampleFloorFields: sampleFloorFields,
    assignBiomeRegions: assignBiomeRegions,
    refineFloorTopology: refineFloorTopology,
    isInDoorSightline: isInDoorSightline,
    applyBiomeArchitecture: applyBiomeArchitecture,
    planRoomCrates: planRoomCrates,
    dressRoomWithOntology: dressRoomWithOntology,
    computeFogOfWar: computeFogOfWar,
    auditFloorAndRoomOntology: auditFloorAndRoomOntology,
  };
});
