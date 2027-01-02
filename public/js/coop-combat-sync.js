(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // WebView 74 safe: ES5-compatible syntax only (var/function only).
  // Real campaign co-op gameplay sync built on B2eP2pNet v1.3.0 MSG types:
  //   - RUN_SYNC: host broadcasts floor/room/visionRoom/seed to joining peers
  //   - GUEST_HIT: guest forwards blade/blink/projectile hits to host authority
  //   - WORLD_SNAP: host syncs enemy positions, HP, bleed, exposedT & roomCleared by UID

  function getMsg(netMod, key, fallback) {
    if (netMod && netMod.MSG && typeof netMod.MSG[key] === "string") return netMod.MSG[key];
    return fallback;
  }

  function findEnemyIndex(enemies, uid, idxHint) {
    if (!Array.isArray(enemies)) return -1;
    if (uid != null && uid !== "") {
      for (var i = 0; i < enemies.length; i += 1) {
        if (enemies[i] && enemies[i].uid === uid) return i;
      }
    }
    if (typeof idxHint === "number" && idxHint >= 0 && idxHint < enemies.length && enemies[idxHint]) {
      return idxHint;
    }
    return -1;
  }

  function serializeCrates(crates) {
    var out = [];
    if (!Array.isArray(crates)) return out;
    for (var i = 0; i < crates.length && i < 24; i += 1) {
      var c = crates[i];
      if (!c) continue;
      out.push([Math.round(c.x || 0), Math.round(c.y || 0), Math.round(c.kind || 0), Math.round(c.hp || 1)]);
    }
    return out;
  }

  function applySyncedCrates(rows, A) {
    if (!Array.isArray(rows) || !A || !A.engine || !A.engine.state) return;
    if (rows.length > 24) return;
    for (var vi = 0; vi < rows.length; vi += 1) {
      var vr = rows[vi];
      if (!Array.isArray(vr) || vr.length < 3 || !Number.isFinite(vr[0]) || !Number.isFinite(vr[1]) || !Number.isFinite(vr[2])) return;
    }
    var g = A.engine.state, existing = Array.isArray(g.crates) ? g.crates : [], next = [];
    for (var i = 0; i < rows.length; i += 1) {
      var row = rows[i], prev = existing[i], hpVal = (row.length >= 4 && Number.isFinite(row[3])) ? row[3] : 1;
      if (prev && (prev.kind || 0) === row[2] && Math.hypot((prev.x || 0) - row[0], (prev.y || 0) - row[1]) < 96) {
        prev.x = row[0]; prev.y = row[1]; prev.hp = hpVal;
        next.push(prev);
      } else {
        next.push({ x: row[0], y: row[1], kind: row[2], hp: hpVal, r: 28, hitFlash: 0, armed: false, fuseT: 0 });
      }
    }
    g.crates = next;
  }

  function buildHostRunSyncPayload(A) {
    var g = A && A.engine && A.engine.state;
    if (!g) return null;
    var rm = A.engine.curRoom();
    if (!rm || !rm.exists || !g.runActive) return null;
    return {
      floorNum: g.floorNum, roomX: g.roomX, roomY: g.roomY, roomZ: g.roomZ,
      px: Math.round(g.px || 960), py: Math.round(g.py || 540),
      runSeed: g.runSeed, seed: g.runSeed, floorSeed: g.floorSeed, danger: g.danger,
      exploreBoston: !!g.exploreBoston, earnedBlink: !!g.earnedBlink, merchantOnly: !!g.merchantOnly,
      doors: rm.doors, type: rm.type, visionRoomId: rm._visionAppliedId || "",
      roomCleared: !!rm.cleared, sealBroken: !!rm.sealBroken,
      floorSealsBroken: g.floorSealsBroken, floorSealsRequired: g.floorSealsRequired,
      bossDefeatedFloor: !!g.bossDefeatedFloor, unlockLevel: g.runBossUnlockLevel || 0,
      crates: serializeCrates(g.crates),
      sequence: A._worldSequence = (A._worldSequence || 0) + 1,
    };
  }

  function applyRunSyncPayload(p, A) {
    if (!p || !A || !A.engine) return false;
    var engine = A.engine, g = engine.state;
    if (![p.runSeed, p.floorSeed, p.floorNum, p.roomX, p.roomY, p.roomZ, p.danger, p.sequence].every(Number.isSafeInteger)
        || p.floorNum < 0 || p.floorNum > 10 || p.runSeed <= 0 || p.floorSeed < 0 || p.floorSeed > 4294967295
        || p.danger < 0 || p.danger > 5 || p.sequence <= (A._lastWorldSequence || 0)) return false;
    var newRun = !g.runActive || g.runSeed !== p.runSeed || g.danger !== p.danger || !!g.exploreBoston !== p.exploreBoston;
    var rebuild = newRun || g.floorNum !== p.floorNum || g.floorSeed !== p.floorSeed;
    var moved = rebuild || g.roomX !== p.roomX || g.roomY !== p.roomY || g.roomZ !== p.roomZ;
    if (rebuild) {
      if (!engine.validateHostRoom(p)) return false;
      if (newRun) engine.startRun({ seed: p.runSeed, danger: p.danger, skipCutscene: true, startFloor: p.floorNum, exploreBoston: p.exploreBoston, merchantOnly: p.merchantOnly, earnedBlink: p.earnedBlink });
      if (g.floorNum !== p.floorNum || g.floorSeed !== p.floorSeed) engine.generateFloor(p.floorNum, p.floorSeed);
    }
    var layer = g.rooms3d[p.roomZ];
    var rm = layer && layer[p.roomY] && layer[p.roomY][p.roomX];
    if (!rm || !rm.exists || rm.doors !== p.doors || rm.type !== p.type) return false;
    A._lastWorldSequence = p.sequence;
    rm.cleared = !!p.roomCleared;
    rm.sealBroken = !!p.sealBroken;
    g.floorSealsRequired = p.floorSealsRequired;
    g.floorSealsBroken = p.floorSealsBroken;
    g.bossDefeatedFloor = !!p.bossDefeatedFloor;
    g.runBossUnlockLevel = p.unlockLevel;
    if (moved) {
      engine.enterRoom(p.roomX, p.roomY, 0, p.roomZ);
      if (Number.isFinite(p.px) && Number.isFinite(p.py)) {
        var nearNS = p.py < 240 || p.py > 840;
        var nearEW = !nearNS && (p.px < 260 || p.px > 1660);
        var offX = nearEW ? 0 : (p.px > 960 ? -38 : 38);
        var offY = nearEW ? (p.py > 540 ? -38 : 38) : 0;
        var wb = rm && rm.visionMap && rm.visionMap.walkBounds;
        var minX = wb ? (wb.minX + 48) : 110;
        var maxX = wb ? (wb.maxX - 48) : 1810;
        var minY = wb ? (wb.minY + 48) : 140;
        var maxY = wb ? (wb.maxY - 48) : 940;
        g.px = Math.max(minX, Math.min(maxX, Math.round(p.px + offX)));
        g.py = Math.max(minY, Math.min(maxY, Math.round(p.py + offY)));
        g.pvx = 0; g.pvy = 0;
      }
      if (A.b2eCampaignVision) A.b2eCampaignVision.sync(g);
      if (Array.isArray(p.crates)) applySyncedCrates(p.crates, A);
    } else if (Array.isArray(p.crates)) {
      applySyncedCrates(p.crates, A);
    }
    return true;
  }

  function buildHostWorldSnap(A) {
    var g = A && A.engine && A.engine.state;
    if (!g) return null;
    var rm = (A.engine && A.engine.curRoom) ? A.engine.curRoom() : null;
    var es = Array.isArray(g.enemies) ? g.enemies : [];
    var rows = [];
    for (var i = 0; i < es.length && i < 24; i += 1) {
      var e = es[i];
      if (!e) continue;
      rows.push([
        e.uid != null ? e.uid : i,
        Math.round(e.x || 0),
        Math.round(e.y || 0),
        Math.round(e.z || 0),
        Math.round(e.hp || 0),
        Math.round(e.maxHp || e.hp || 1),
        e.bleed ? 1 : 0,
        (e.exposedT || 0) > 0 ? 1 : 0,
        e.kind || 0,
      ]);
    }
    var packet = buildHostRunSyncPayload(A);
    if (packet) { packet.enemies = rows; packet.complete = es.length <= 24; }
    return packet;
  }

  function applyHostWorldSnap(payload, A) {
    if (!payload || !Array.isArray(payload.enemies) || payload.enemies.length > 24) return false;
    if (!payload.enemies.every(function (row) {
      return Array.isArray(row) && row.length === 9 && row.every(Number.isFinite) &&
        Number.isInteger(row[8]) && row[8] >= 0 && row[8] <= 13;
    })) return false;
    if (!applyRunSyncPayload(payload, A)) return false;
    var g = A.engine.state;
    var aliveByUid = {};
    for (var i = 0; i < payload.enemies.length; i += 1) {
      var row = payload.enemies[i];
      if (!Array.isArray(row) || row.length < 6) continue;
      var uid = row[0], tx = row[1], ty = row[2], tz = row[3], thp = row[4], tmax = row[5];
      var tbleed = Boolean(row[6]), texp = Boolean(row[7]);
      aliveByUid[String(uid)] = true;
      var idx = findEnemyIndex(g.enemies, uid, -1);
      if (idx >= 0 && g.enemies[idx].kind !== row[8]) { g.enemies.splice(idx, 1); idx = -1; }
      if (idx < 0 && thp > 0) {
        var spawned = A.engine.spawnEnemy(row[8], tx, ty);
        spawned.uid = uid; spawned.spawnT = 0; g.uidSeq = Math.max(uid, g.uidSeq);
        idx = g.enemies.indexOf(spawned);
      }
      if (idx >= 0) {
        var e = g.enemies[idx];
        e.x += (tx - e.x) * 0.42;
        e.y += (ty - e.y) * 0.42;
        if (typeof e.z === "number") e.z += (tz - e.z) * 0.42;
        e.hp = thp;
        if (tmax > 0) e.maxHp = tmax;
        e.bleed = tbleed;
        e.exposedT = texp ? Math.max(e.exposedT || 0, 0.5) : 0;
      }
    }
    if (payload.complete) {
      var order = new Map(payload.enemies.map(function (row, index) { return [row[0], index]; }));
      g.enemies.sort(function (a, b) { return order.get(a.uid) - order.get(b.uid); });
    }
    // Prune local enemies no longer alive on host
    for (var j = g.enemies.length - 1; j >= 0; j -= 1) {
      var cur = g.enemies[j];
      if (cur && cur.uid != null && !aliveByUid[String(cur.uid)] && payload.complete) {
        g.enemies.splice(j, 1);
      } else if (cur && cur.hp <= 0) {
        g.enemies.splice(j, 1);
      }
    }
    return true;
  }

  function applyGuestHitOnHost(payload, A) {
    if (!payload || !A || !A.engine || !A.engine.state) return false;
    var g = A.engine.state;
    var dmg = Math.max(0, Math.min(2500, Number(payload.dmg) || 0));
    if (dmg <= 0 || !Array.isArray(g.enemies)) return false;
    var idx = findEnemyIndex(g.enemies, payload.enemyUid, payload.enemyIdx);
    if (idx < 0) return false;
    var e = g.enemies[idx];
    if (!e || e.hp <= 0) return false;
    if (payload.enemyUid !== e.uid || e.spawnT > 0) return false;
    A.engine.damageEnemy(e, dmg, 0, 0, "CO-OP", Boolean(payload.fromBlink), payload.px, payload.py);
    return true;
  }

  function sendGuestHit(session, netMod, hitData) {
    if (!session || !session.isActive || !session.isActive()) return 0;
    if (session.isHost && session.isHost()) return 0;
    var msgType = getMsg(netMod, "GUEST_HIT", "guest_hit");
    var payload = {
      enemyUid: hitData.enemyUid != null ? hitData.enemyUid : null,
      enemyIdx: typeof hitData.enemyIdx === "number" ? hitData.enemyIdx : -1,
      dmg: Math.round(Number(hitData.dmg) || 0),
      fromBlink: Boolean(hitData.fromBlink),
      px: Math.round(Number(hitData.px) || 0),
      py: Math.round(Number(hitData.py) || 0),
    };
    return session.broadcast(msgType, payload, false);
  }

  function broadcastRunSync(session, netMod, A) {
    if (!session || !session.isActive || !session.isActive()) return 0;
    if (session.isHost && !session.isHost()) return 0;
    var payload = buildHostRunSyncPayload(A);
    if (!payload) return 0;
    var msgType = getMsg(netMod, "RUN_SYNC", "run_sync");
    return session.broadcast(msgType, payload, false);
  }

  function createSynergyAdapter(opts) {
    var mod = (typeof globalThis !== "undefined" && globalThis.B2eCoopSynergy) ? globalThis.B2eCoopSynergy : null;
    if (!mod || typeof mod.createCoopSynergy !== "function") return null;
    return mod.createCoopSynergy(opts || {});
  }

  root.BlinkClient.CoopCombatSync = {
    serializeCrates: serializeCrates,
    applySyncedCrates: applySyncedCrates,
    buildHostRunSyncPayload: buildHostRunSyncPayload,
    applyRunSyncPayload: applyRunSyncPayload,
    buildHostWorldSnap: buildHostWorldSnap,
    applyHostWorldSnap: applyHostWorldSnap,
    applyGuestHitOnHost: applyGuestHitOnHost,
    sendGuestHit: sendGuestHit,
    broadcastRunSync: broadcastRunSync,
    createSynergyAdapter: createSynergyAdapter,
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
