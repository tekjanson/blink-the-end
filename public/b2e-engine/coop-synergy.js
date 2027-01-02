(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.B2eCoopSynergy = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Windblown/Ravenswatch-style Co-op Synergy: Ghost-Assist & Revive,
  // Cross-Player Resonance bursts, and tactical pings.
  // Strict WebView 74 ES5.

  var RESONANCE_WINDOW_MS = 3500;
  var GHOST_PULSE_CD_MS = 2200;
  var GHOST_PULSE_RADIUS = 220;
  var REVIVE_RADIUS = 140;
  var REVIVE_RATE_PER_SEC = 0.34;
  var PING_TTL_MS = 4500;
  var VALID_PINGS = { focus: true, revive: true, loot: true, door: true };

  function createCoopSynergy(opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    var resonanceWindowMs = Number(o.resonanceWindowMs) || RESONANCE_WINDOW_MS;
    var ghostPulseCdMs = Number(o.ghostPulseCdMs) || GHOST_PULSE_CD_MS;
    var reviveRate = Number(o.reviveRatePerSec) || REVIVE_RATE_PER_SEC;
    var peers = {};
    var marks = {};
    var pings = [];
    var resonanceCount = 0;
    var reviveCount = 0;

    function ensurePeer(peerId) {
      var id = String(peerId || "peer");
      if (!peers[id]) {
        peers[id] = {
          peerId: id,
          ghost: false,
          x: 0,
          y: 0,
          downAtMs: 0,
          reviveProgress: 0,
          lastPulseMs: 0
        };
      }
      return peers[id];
    }

    function enterGhostState(peerId, x, y, nowMs) {
      var p = ensurePeer(peerId);
      var t = Number(nowMs) || Date.now();
      p.ghost = true;
      p.x = Number(x) || 0;
      p.y = Number(y) || 0;
      p.downAtMs = t;
      p.reviveProgress = 0;
      pushPing(peerId, "revive", p.x, p.y, t);
      return {
        peerId: p.peerId,
        ghost: true,
        reviveProgress: 0,
        x: p.x,
        y: p.y
      };
    }

    function triggerGhostPulse(peerId, x, y, nowMs) {
      var p = ensurePeer(peerId);
      var t = Number(nowMs) || Date.now();
      if (!p.ghost) return { ok: false, reason: "not-ghost", radius: 0 };
      if (p.lastPulseMs && (t - p.lastPulseMs) < ghostPulseCdMs) {
        return {
          ok: false,
          reason: "cooldown",
          remainingMs: ghostPulseCdMs - (t - p.lastPulseMs),
          radius: 0
        };
      }
      p.x = x !== undefined ? (Number(x) || 0) : p.x;
      p.y = y !== undefined ? (Number(y) || 0) : p.y;
      p.lastPulseMs = t;
      return {
        ok: true,
        peerId: p.peerId,
        x: p.x,
        y: p.y,
        radius: GHOST_PULSE_RADIUS,
        slowSec: 2.8,
        markTag: "ghost_mark",
        color: "#67e8f9"
      };
    }

    function stepRevive(peerId, livingPeers, dt, combatCredit) {
      var p = ensurePeer(peerId);
      if (!p.ghost) return { revived: false, ghost: false, reviveProgress: 0 };
      var d = Math.max(0, Math.min(0.25, Number(dt) || 0));
      var allyNear = false;
      var arr = Array.isArray(livingPeers) ? livingPeers : [];
      var i;
      for (i = 0; i < arr.length; i += 1) {
        var a = arr[i];
        if (!a || String(a.peerId || "") === p.peerId) continue;
        var dx = (Number(a.x) || 0) - p.x;
        var dy = (Number(a.y) || 0) - p.y;
        if (dx * dx + dy * dy <= REVIVE_RADIUS * REVIVE_RADIUS) {
          allyNear = true;
          break;
        }
      }
      var gain = (allyNear ? (reviveRate * d) : 0) + Math.max(0, Number(combatCredit) || 0);
      if (gain > 0) {
        p.reviveProgress = Math.min(1, p.reviveProgress + gain);
      } else if (d > 0) {
        p.reviveProgress = Math.max(0, p.reviveProgress - d * 0.04);
      }
      if (p.reviveProgress >= 1) {
        p.ghost = false;
        p.reviveProgress = 0;
        reviveCount += 1;
        return {
          revived: true,
          ghost: false,
          peerId: p.peerId,
          hpRatio: 0.45,
          reviveProgress: 1,
          label: "REVIVED!"
        };
      }
      return {
        revived: false,
        ghost: true,
        peerId: p.peerId,
        allyNear: allyNear,
        reviveProgress: Number(p.reviveProgress.toFixed(3))
      };
    }

    function markTarget(enemyUid, byPeerId, tag, nowMs) {
      if (enemyUid === undefined || enemyUid === null || enemyUid === "") return null;
      var t = Number(nowMs) || Date.now();
      var key = String(enemyUid);
      marks[key] = {
        enemyUid: key,
        byPeerId: String(byPeerId || "p1"),
        tag: String(tag || "prime"),
        markedAtMs: t,
        expiresAtMs: t + resonanceWindowMs
      };
      return marks[key];
    }

    function tryTriggerResonance(enemyUid, attackerPeerId, nowMs) {
      if (enemyUid === undefined || enemyUid === null || enemyUid === "") {
        return { triggered: false, bonusMult: 1.0 };
      }
      var t = Number(nowMs) || Date.now();
      var key = String(enemyUid);
      var m = marks[key];
      if (!m) return { triggered: false, bonusMult: 1.0 };
      if (t > m.expiresAtMs) {
        delete marks[key];
        return { triggered: false, bonusMult: 1.0 };
      }
      var atk = String(attackerPeerId || "p1");
      if (m.byPeerId === atk) {
        return { triggered: false, bonusMult: 1.0 };
      }
      delete marks[key];
      resonanceCount += 1;
      return {
        triggered: true,
        enemyUid: key,
        primerPeerId: m.byPeerId,
        finisherPeerId: atk,
        tag: m.tag,
        bonusMult: 1.45,
        shieldGain: 12,
        flaskGain: 14,
        label: "RESONANCE BURST!",
        color: "#f472b6"
      };
    }

    function pushPing(peerId, kind, x, y, nowMs) {
      var k = VALID_PINGS[kind] ? kind : "focus";
      var t = Number(nowMs) || Date.now();
      var ping = {
        peerId: String(peerId || "p1"),
        kind: k,
        x: Math.round(Number(x) || 0),
        y: Math.round(Number(y) || 0),
        createdAtMs: t,
        expiresAtMs: t + PING_TTL_MS
      };
      pings.push(ping);
      if (pings.length > 16) pings.shift();
      return ping;
    }

    function getActivePings(nowMs) {
      var t = Number(nowMs) || Date.now();
      var out = [];
      var i;
      for (i = pings.length - 1; i >= 0; i -= 1) {
        if (t > pings[i].expiresAtMs) pings.splice(i, 1);
      }
      for (i = 0; i < pings.length; i += 1) {
        out.push(pings[i]);
      }
      return out;
    }

    function pruneMarks(nowMs) {
      var t = Number(nowMs) || Date.now();
      var k;
      for (k in marks) {
        if (Object.prototype.hasOwnProperty.call(marks, k) && t > marks[k].expiresAtMs) {
          delete marks[k];
        }
      }
    }

    function getPeerState(peerId) {
      var p = peers[String(peerId || "")];
      if (!p) return null;
      return {
        peerId: p.peerId,
        ghost: p.ghost,
        x: p.x,
        y: p.y,
        reviveProgress: p.reviveProgress
      };
    }

    function getAllPeerStates() {
      var out = [];
      var k;
      for (k in peers) {
        if (Object.prototype.hasOwnProperty.call(peers, k)) {
          out.push(getPeerState(k));
        }
      }
      return out;
    }

    function reset() {
      peers = {};
      marks = {};
      pings = [];
    }

    function getStats() {
      var ghosts = 0;
      var k;
      for (k in peers) {
        if (Object.prototype.hasOwnProperty.call(peers, k) && peers[k].ghost) ghosts += 1;
      }
      return {
        trackedPeers: Object.keys(peers).length,
        activeGhosts: ghosts,
        activeMarks: Object.keys(marks).length,
        activePings: pings.length,
        resonanceCount: resonanceCount,
        reviveCount: reviveCount
      };
    }

    return {
      enterGhostState: enterGhostState,
      triggerGhostPulse: triggerGhostPulse,
      stepRevive: stepRevive,
      isGhost: function (peerId) {
        var p = peers[String(peerId || "")];
        return Boolean(p && p.ghost);
      },
      setPeerPos: function (peerId, x, y) {
        var p = ensurePeer(peerId);
        p.x = Number(x) || 0;
        p.y = Number(y) || 0;
      },
      markTarget: markTarget,
      tryTriggerResonance: tryTriggerResonance,
      pushPing: pushPing,
      getActivePings: getActivePings,
      pruneMarks: pruneMarks,
      getPeerState: getPeerState,
      getAllPeerStates: getAllPeerStates,
      reset: reset,
      getStats: getStats
    };
  }

  return {
    RESONANCE_WINDOW_MS: RESONANCE_WINDOW_MS,
    GHOST_PULSE_RADIUS: GHOST_PULSE_RADIUS,
    REVIVE_RADIUS: REVIVE_RADIUS,
    createCoopSynergy: createCoopSynergy
  };
});
