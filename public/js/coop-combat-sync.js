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

  function buildHostRunSyncPayload(A) {
    var g = A && A.engine && A.engine.state;
    if (!g) return null;
    var visionRoomId = (A.abVisionRoom && A.abVisionRoom.getActiveRoomId) ? String(A.abVisionRoom.getActiveRoomId() || "") : "";
    return {
      floorNum: Number(g.floorNum) || 1,
      roomX: Number(g.roomX) || 0,
      roomY: Number(g.roomY) || 0,
      roomZ: Number(g.roomZ) || 0,
      visionRoomId: visionRoomId,
      seed: Number(g.seed || g.runSeed) || 0,
      roomCleared: Boolean(A.engine.curRoom && A.engine.curRoom() && A.engine.curRoom().cleared),
    };
  }

  function applyRunSyncPayload(payload, A) {
    if (!payload || !A) return false;
    var changed = false;
    if (payload.visionRoomId && A.abVisionRoom && A.abVisionRoom.getActiveRoomId && A.abVisionRoom.getActiveRoomId() !== payload.visionRoomId) {
      if (A.abVisionRoom.setRoom) A.abVisionRoom.setRoom(payload.visionRoomId, true);
      changed = true;
    }
    var g = A.engine && A.engine.state;
    if (!g) return changed;
    if (typeof payload.floorNum === "number" && payload.floorNum >= 1 && payload.floorNum <= 10 && g.floorNum !== payload.floorNum) {
      g.floorNum = payload.floorNum;
      if (A.b2eCampaignVision && A.b2eCampaignVision.sync) A.b2eCampaignVision.sync(g);
      changed = true;
    }
    if (typeof payload.roomX === "number") g.roomX = payload.roomX;
    if (typeof payload.roomY === "number") g.roomY = payload.roomY;
    if (typeof payload.roomZ === "number") g.roomZ = payload.roomZ;
    if (payload.roomCleared && A.engine.curRoom) {
      var rm = A.engine.curRoom();
      if (rm) rm.cleared = true;
    }
    return changed;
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
    return {
      floorNum: Number(g.floorNum) || 1,
      roomX: Number(g.roomX) || 0,
      roomY: Number(g.roomY) || 0,
      roomZ: Number(g.roomZ) || 0,
      roomCleared: Boolean(rm && rm.cleared),
      visionRoomId: (A.abVisionRoom && A.abVisionRoom.getActiveRoomId) ? String(A.abVisionRoom.getActiveRoomId() || "") : "",
      enemies: rows,
    };
  }

  function applyHostWorldSnap(payload, A) {
    if (!payload || !A || !A.engine || !A.engine.state) return false;
    var g = A.engine.state;
    if (payload.visionRoomId && A.abVisionRoom && A.abVisionRoom.getActiveRoomId && A.abVisionRoom.getActiveRoomId() !== payload.visionRoomId) {
      if (A.abVisionRoom.setRoom) A.abVisionRoom.setRoom(payload.visionRoomId, true);
    }
    if (typeof payload.roomCleared === "boolean" && A.engine.curRoom) {
      var rm = A.engine.curRoom();
      if (rm) rm.cleared = payload.roomCleared;
    }
    if (!Array.isArray(payload.enemies) || !Array.isArray(g.enemies)) return true;

    // Support both legacy 3-element [x,y,hp] tuples and v1.3 9-element UID tuples
    var isLegacy = payload.enemies.length > 0 && Array.isArray(payload.enemies[0]) && payload.enemies[0].length <= 4;
    if (isLegacy) {
      if (g.enemies.length === payload.enemies.length) {
        for (var li = 0; li < payload.enemies.length; li += 1) {
          g.enemies[li].x += (payload.enemies[li][0] - g.enemies[li].x) * 0.35;
          g.enemies[li].y += (payload.enemies[li][1] - g.enemies[li].y) * 0.35;
          g.enemies[li].hp = payload.enemies[li][2];
        }
      }
      return true;
    }

    var aliveByUid = {};
    for (var i = 0; i < payload.enemies.length; i += 1) {
      var row = payload.enemies[i];
      if (!Array.isArray(row) || row.length < 6) continue;
      var uid = row[0], tx = row[1], ty = row[2], tz = row[3], thp = row[4], tmax = row[5];
      var tbleed = Boolean(row[6]), texp = Boolean(row[7]);
      aliveByUid[String(uid)] = true;
      var idx = findEnemyIndex(g.enemies, uid, -1);
      if (idx >= 0) {
        var e = g.enemies[idx];
        e.x += (tx - e.x) * 0.42;
        e.y += (ty - e.y) * 0.42;
        if (typeof e.z === "number") e.z += (tz - e.z) * 0.42;
        e.hp = thp;
        if (tmax > 0) e.maxHp = tmax;
        e.bleed = tbleed;
        if (texp) e.exposedT = Math.max(e.exposedT || 0, 0.5);
      }
    }
    // Prune local enemies no longer alive on host
    for (var j = g.enemies.length - 1; j >= 0; j -= 1) {
      var cur = g.enemies[j];
      if (cur && cur.uid != null && !aliveByUid[String(cur.uid)] && payload.roomCleared) {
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
    e.hp = Math.max(0, e.hp - dmg);
    e.hitFlash = 0.12;
    if (payload.fromBlink) e.bleed = false;
    else if (e.hp > 0 && e.hp <= e.maxHp * 0.45) e.bleed = true;
    if (e.hp <= 0) {
      g.kills = (g.kills || 0) + 1;
      g.score = (g.score || 0) + (e.kind >= 7 ? 1800 : 120);
      g.enemies.splice(idx, 1);
      if (g.enemies.length === 0 && A.engine.curRoom) {
        var rm = A.engine.curRoom();
        if (rm) rm.cleared = true;
      }
    }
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

  root.BlinkClient.CoopCombatSync = {
    buildHostRunSyncPayload: buildHostRunSyncPayload,
    applyRunSyncPayload: applyRunSyncPayload,
    buildHostWorldSnap: buildHostWorldSnap,
    applyHostWorldSnap: applyHostWorldSnap,
    applyGuestHitOnHost: applyGuestHitOnHost,
    sendGuestHit: sendGuestHit,
    broadcastRunSync: broadcastRunSync,
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
