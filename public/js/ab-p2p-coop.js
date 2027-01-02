(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // WebView 74 safe: ES5-compatible syntax only.
  // Waymark-First Co-op Party UX (runs in main campaign OR A/B Test Cell):
  //   - Auto-defaults to "sheet" (Waymark Google Sheets) on static hosts without /api/coop/ice
  //   - Auto-shares created co-op sheets via B2eWaymarkAuth.createCoopSheet(..., { shareAnyone: true })
  //   - ?coop= auto-join parsing (sheet:, room:, local:, or bare code)
  //   - Offline QR invite canvas + Web Share API + Clipboard copy + Share Sheet badge
  //   - Real campaign combat sync via BlinkClient.CoopCombatSync (RUN_SYNC, GUEST_HIT, UID WORLD_SNAP)

  var PEER_COLORS = ["#34d399", "#f472b6", "#facc15", "#a78bfa", "#fb923c", "#38bdf8", "#f87171"];
  var TURN_STORAGE_KEY = "bb.coopTurn.v1";

  function parseCoopQuery(searchStr) {
    var raw = String(searchStr || "");
    if (!raw) return null;
    var q = raw.charAt(0) === "?" ? raw.slice(1) : raw;
    var params = {};
    var parts = q.split("&");
    for (var i = 0; i < parts.length; i += 1) {
      if (!parts[i]) continue;
      var eq = parts[i].indexOf("=");
      var k = eq >= 0 ? parts[i].slice(0, eq) : parts[i];
      var v = eq >= 0 ? parts[i].slice(eq + 1) : "";
      try { params[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, " ")); } catch (e) { params[k] = v; }
    }
    var coopRaw = String(params.coop || "").trim();
    if (!coopRaw) return null;
    var ci = coopRaw.indexOf(":");
    var mode = "room";
    var roomId = coopRaw;
    if (ci > 0) {
      var pref = coopRaw.slice(0, ci).toLowerCase();
      roomId = coopRaw.slice(ci + 1).trim();
      mode = (pref === "sheet" || pref === "local" || pref === "room") ? pref : "room";
    } else if (/\/spreadsheets\/d\/|#\/sheet\//.test(coopRaw) || coopRaw.length >= 20) {
      mode = "sheet";
    }
    if (!roomId) return null;
    return { mode: mode, roomId: roomId, visionRoomId: String(params.room || "").trim(), playerName: String(params.name || "").trim().slice(0, 20) };
  }

  function parseJoinInput(input) {
    var raw = String(input || "").trim();
    if (!raw) return null;
    var qi = raw.indexOf("?");
    if (qi >= 0 && raw.indexOf("coop=") >= 0) return parseCoopQuery(raw.slice(qi));
    if (/\/spreadsheets\/d\/|#\/sheet\//.test(raw) || raw.length >= 20) return { mode: "sheet", roomId: raw };
    return { mode: "room", roomId: raw.toUpperCase() };
  }

  root.BlinkClient.parseCoopQuery = parseCoopQuery;
  root.BlinkClient.attachAbP2pCoop = function attachAbP2pCoop(A) {
    var netMod = root.B2eP2pNet;
    var combatSync = root.BlinkClient.CoopCombatSync || null;
    var session = null, drawerOpen = false, mode = "sheet", modeExplicit = false, backendRoomOk = null;
    var roomInput = "", joinInput = "", passphraseInput = "";
    var sheetShareInfo = { shared: false, shareUrl: "", waymarkUrl: "", manualShareRequired: false, warning: "" };
    var playerName = "Player " + String(10 + Math.floor(Math.random() * 89));
    var peerList = [], remoteStates = new Map(), separatedRoomKey = "";
    var sendAccum = 0, snapAccum = 0, localTick = 0, snapBuf = null;
    if (root.B2eSimClock && typeof root.B2eSimClock.createSnapshotBuffer === "function") {
      snapBuf = root.B2eSimClock.createSnapshotBuffer({ interpDelayMs: 90, snapThreshold: 220, numericFields: ["x", "y", "z", "vx", "vy"] });
    }
    var cachedIce = { iceServers: null, turnServers: [], hasTurn: false };
    var lastStatus = { active: false, mode: mode, roomId: "", status: "READY", connectedCount: 0, rttMs: 0, isHost: true, peerId: "", connectionType: "direct", hasTurn: false };

    function getEl(id) { return typeof document !== "undefined" ? document.getElementById(id) : null; }
    function esc(v) {
      return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    function colorForPeer(pid) {
      var h = 0, s = String(pid || "");
      for (var i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0;
      var hostId = (session && session.getSnapshot) ? session.getSnapshot().hostId : "";
      if (hostId && pid === hostId) return "#facc15";
      return PEER_COLORS[Math.abs(h) % PEER_COLORS.length];
    }
    function readSavedTurn() {
      try { var raw = root.localStorage && root.localStorage.getItem(TURN_STORAGE_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
    }
    function saveTurnCfg(url, user, cred) {
      var cleanUrl = String(url || "").trim();
      try {
        if (root.localStorage) {
          if (cleanUrl) root.localStorage.setItem(TURN_STORAGE_KEY, JSON.stringify({ urls: cleanUrl, username: String(user || "").trim(), credential: String(cred || "") }));
          else root.localStorage.removeItem(TURN_STORAGE_KEY);
        }
      } catch (e) {}
    }
    function collectIceConfig() {
      var custom = readSavedTurn();
      var extraTurn = (custom && custom.urls) ? [custom] : [];
      if (typeof fetch !== "function") {
        backendRoomOk = false;
        cachedIce = { iceServers: null, turnServers: extraTurn, hasTurn: extraTurn.length > 0 };
        return Promise.resolve(cachedIce);
      }
      return fetch("./api/coop/ice", { cache: "no-cache" })
        .then(function (r) {
          var ct = (r && r.headers && r.headers.get) ? String(r.headers.get("content-type") || "") : "";
          if (!r || !r.ok || ct.indexOf("json") < 0) { backendRoomOk = false; return null; }
          backendRoomOk = true;
          return r.json();
        })
        .then(function (d) {
          if (backendRoomOk === false && !modeExplicit) mode = "sheet";
          else if (backendRoomOk === true && !modeExplicit && !(A.waymarkAuth && A.waymarkAuth.getStatus && A.waymarkAuth.getStatus().signedIn)) mode = "room";
          var srvTurn = (d && Array.isArray(d.turnServers)) ? d.turnServers : [];
          var allTurn = srvTurn.concat(extraTurn);
          cachedIce = { iceServers: (d && Array.isArray(d.iceServers)) ? d.iceServers : null, turnServers: allTurn, hasTurn: allTurn.length > 0 };
          return cachedIce;
        })
        .catch(function () {
          backendRoomOk = false;
          if (!modeExplicit) mode = "sheet";
          cachedIce = { iceServers: null, turnServers: extraTurn, hasTurn: extraTurn.length > 0 };
          return cachedIce;
        });
    }
    function makeRoomSignalAdapter() {
      if (typeof fetch !== "function") return null;
      return {
        readRange: function (code) {
          return fetch("./api/coop/signal?room=" + encodeURIComponent(code), { cache: "no-cache" })
            .then(function (r) { if (!r.ok) throw new Error("Room sync HTTP " + String(r.status)); return r.json(); })
            .then(function (d) { return (d && Array.isArray(d.values)) ? d.values : []; });
        },
        writeCell: function (code, cellA1, value) {
          return fetch("./api/coop/signal", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ room: code, cell: cellA1, value: String(value == null ? "" : value) }),
          }).then(function (r) { if (!r.ok) throw new Error("Signal write HTTP " + String(r.status)); return true; });
        },
      };
    }
    function makeSheetSignalAdapter() {
      var wa = A.waymarkAuth || A.waymark;
      if (wa && typeof wa.createSheetSignalAdapter === "function") return wa.createSheetSignalAdapter();
      return null;
    }
    function buildInviteUrl() {
      var base = (root.location && root.location.href) ? root.location.href.split("?")[0].split("#")[0] : "";
      var activeMode = (session && session.getSnapshot) ? session.getSnapshot().mode : mode;
      var activeCode = (session && session.getSnapshot) ? session.getSnapshot().roomId : (roomInput || "COOP1");
      var roomQ = (A.abVisionRoom && A.abVisionRoom.getActiveRoomId) ? ("&room=" + encodeURIComponent(A.abVisionRoom.getActiveRoomId())) : "";
      return base + "?coop=" + encodeURIComponent(activeMode + ":" + activeCode) + roomQ;
    }
    function ensurePlayableSession() {
      // Only stay in A/B Test Cell god-mode if the user explicitly launched Co-op inside it!
      if (A.abTestCell && A.abTestCell.active) {
        if (A.abVisionRoom && A.abVisionRoom.preloadAll) {
          A.abVisionRoom.preloadAll().then(function () { if (A.abVisionRoom && A.abVisionRoom.applyActiveRoomToEngine) A.abVisionRoom.applyActiveRoomToEngine(); });
        }
        return;
      }
      if (A.engine && A.engine.state && A.engine.state.phase !== "playing") {
        if (A.engine.state.runActive && A.engine.setPhase) A.engine.setPhase("playing");
        else if (A.engine.startRun) A.engine.startRun({ skipCutscene: true, instantBoss: false });
        if (A.b2eCampaignVision && A.b2eCampaignVision.sync) A.b2eCampaignVision.sync(A.engine.state);
        if (A.syncPhaseOverlays) A.syncPhaseOverlays();
      }
    }
    function separateGuestFromHost(hx, hy, forceRoom) {
      if (!A.engine || !A.engine.state || (session && session.isHost && session.isHost())) return;
      var g = A.engine.state, rm = A.engine.curRoom ? A.engine.curRoom() : null;
      if (!Number.isFinite(hx) || !Number.isFinite(hy)) return;
      var rKey = String(g.floorNum) + ":" + String(g.roomZ) + ":" + String(g.roomX) + ":" + String(g.roomY);
      if (!forceRoom && separatedRoomKey === rKey) return;
      if (Math.hypot((g.px || 0) - hx, (g.py || 0) - hy) >= 62) { separatedRoomKey = rKey; return; }
      var wb = rm && rm.visionMap && rm.visionMap.walkBounds;
      var minX = wb ? (wb.minX + 64) : 132, maxX = wb ? (wb.maxX - 64) : 1788;
      var offX = (hx + 68 <= maxX) ? 68 : -68;
      g.px = Math.max(minX, Math.min(maxX, Math.round(hx + offX)));
      g.pvx = 0; g.pvy = 0; separatedRoomKey = rKey;
    }
    function handlePacket(fromPeerId, type, payload) {
      if (!netMod || !payload) return;
      if (type === netMod.MSG.HERO_STATE) {
        var cur = remoteStates.get(fromPeerId), isFirstSight = !cur;
        var tx = Number(payload.x) || 960, ty = Number(payload.y) || 620, tz = Number(payload.z) || 0;
        if (!cur) {
          cur = { peerId: fromPeerId, name: String(payload.name || "Friend").slice(0, 20), x: tx, y: ty, z: tz, tx: tx, ty: ty, tz: tz, vx: 0, vy: 0, facing: payload.facing || 1, heroIdx: Number(payload.heroIdx) || 0, hp: Number(payload.hp) || 0, maxHp: Number(payload.maxHp) || 0, sandboxHeroId: payload.sandboxHeroId || "", slashT: 0, blinkFlashT: 0, color: colorForPeer(fromPeerId), lastAt: Date.now() };
          remoteStates.set(fromPeerId, cur);
        } else {
          cur.name = String(payload.name || cur.name).slice(0, 20);
          cur.tx = tx; cur.ty = ty; cur.tz = tz;
          if (Math.hypot(tx - cur.x, ty - cur.y) > 220) { cur.x = tx; cur.y = ty; cur.z = tz; }
          cur.vx = Number(payload.vx) || 0; cur.vy = Number(payload.vy) || 0;
          cur.facing = payload.facing || cur.facing; cur.heroIdx = Number(payload.heroIdx) || 0;
          if (typeof payload.hp === "number") cur.hp = payload.hp;
          if (typeof payload.maxHp === "number") cur.maxHp = payload.maxHp;
          cur.sandboxHeroId = payload.sandboxHeroId || "";
          if ((payload.slashT || 0) > 0) cur.slashT = payload.slashT;
          if ((payload.blinkFlashT || 0) > 0) cur.blinkFlashT = payload.blinkFlashT;
          cur.lastAt = Date.now();
        }
        if (isFirstSight && session && !session.isHost() && session.getSnapshot && session.getSnapshot().hostId === fromPeerId) separateGuestFromHost(tx, ty, false);
        if (snapBuf) {
          var ents = {};
          ents[fromPeerId] = { x: tx, y: ty, z: tz, vx: Number(payload.vx) || 0, vy: Number(payload.vy) || 0, facing: cur.facing };
          snapBuf.push({ tick: typeof payload.tick === "number" ? payload.tick : -1, serverTimeMs: typeof payload.serverTimeMs === "number" ? payload.serverTimeMs : Date.now(), entities: ents });
        }
        return;
      }
      if (session && (type === netMod.MSG.WORLD_SNAP || type === netMod.MSG.RUN_SYNC || type === netMod.MSG.ROOM_SYNC)) {
        var elected = session.getSnapshot().hostId;
        if (fromPeerId !== elected || session.isHost()) return;
      }
      if (type === netMod.MSG.ROOM_SYNC) {
        if (Array.isArray(payload.crates) && combatSync && combatSync.applySyncedCrates) combatSync.applySyncedCrates(payload.crates, A);
        if (A.abTestCell && A.abTestCell.active && payload.visionRoomId && A.abVisionRoom && A.abVisionRoom.getActiveRoomId() !== payload.visionRoomId) A.abVisionRoom.setRoom(payload.visionRoomId, true);
        return;
      }
      if (combatSync && type === (netMod.MSG.RUN_SYNC || "run_sync") && session && !session.isHost()) {
        if (combatSync.applyRunSyncPayload(payload, A)) separateGuestFromHost(payload.px, payload.py, true);
        return;
      }
      if (combatSync && type === (netMod.MSG.GUEST_HIT || "guest_hit") && session && session.isHost()) {
        if (combatSync.applyGuestHitOnHost(payload, A)) snapAccum = 1;
        return;
      }
      if (type === netMod.MSG.WORLD_SNAP && session && !session.isHost()) {
        if (combatSync) combatSync.applyHostWorldSnap(payload, A);
      }
    }

    function connect(opts) {
      if (!netMod) return Promise.resolve(lastStatus);
      disconnect();
      A._lastWorldSequence = 0;
      var o = opts || {};
      if (o.mode === "sheet" || o.mode === "local" || o.mode === "room") { mode = o.mode; modeExplicit = true; }
      if (o.roomId) roomInput = String(o.roomId).trim();
      if (o.displayName) playerName = String(o.displayName).trim().slice(0, 20);
      if (o.passphrase !== undefined) passphraseInput = String(o.passphrase);
      ensurePlayableSession();
      return collectIceConfig().then(function (ice) {
        var wa = A.waymarkAuth || A.waymark;
        var sig = mode === "sheet" ? makeSheetSignalAdapter() : (mode === "room" ? makeRoomSignalAdapter() : null);
        session = netMod.createSession({
          mode: mode, roomId: roomInput || "COOP1", displayName: playerName, passphrase: passphraseInput,
          preferHost: Boolean(o.preferHost),
          waymarkAuth: mode === "sheet" ? wa : null,
          signal: sig, iceServers: ice.iceServers, turnServers: ice.turnServers,
          onStatus: function (snap) { lastStatus = snap; syncButton(); renderDrawer(); },
          onPeers: function (list) {
            peerList = list || [];
            var keep = {};
            for (var i = 0; i < peerList.length; i += 1) keep[peerList[i].id] = 1;
            remoteStates.forEach(function (_v, k) { if (!keep[k]) remoteStates.delete(k); });
            if (session && session.isHost() && combatSync) combatSync.broadcastRunSync(session, netMod, A);
            syncButton(); renderDrawer();
          },
          onHost: function (isHostNow) {
            A._lastWorldSequence = 0;
            if (A.b2eWorldStore && A.b2eWorldStore.bindWorld && session && session.getSnapshot) {
              var hs = session.getSnapshot();
              if (hs && hs.roomId) A.b2eWorldStore.bindWorld("coop-" + hs.roomId);
            }
            if (isHostNow) {
              if (A.abVisionRoom && A.abVisionRoom.getActiveRoomId) broadcastRoomSync({ visionRoomId: A.abVisionRoom.getActiveRoomId() });
              if (combatSync) combatSync.broadcastRunSync(session, netMod, A);
            }
            renderDrawer();
          },
          onPacket: handlePacket,
        });
        return session.start().then(function (snap) {
          lastStatus = snap; roomInput = snap.roomId;
          if (A.b2eWorldStore && A.b2eWorldStore.bindWorld && snap && snap.roomId) A.b2eWorldStore.bindWorld("coop-" + snap.roomId);
          syncButton(); renderDrawer();
          return snap;
        });
      });
    }

    function createQuickRoom() {
      if (mode === "sheet") {
        var wa = A.waymarkAuth || A.waymark;
        if (!wa || !wa.createCoopSheet) return Promise.resolve(lastStatus);
        var st = wa.getStatus ? wa.getStatus() : { signedIn: false };
        if (!st.signedIn) { if (wa.startLogin) wa.startLogin(); return Promise.resolve(lastStatus); }
        return wa.createCoopSheet("Blink the End Co-op Room", { shareAnyone: true }).then(function (d) {
          if (d && d.spreadsheetId) {
            sheetShareInfo = {
              shared: Boolean(d.shared),
              shareUrl: d.shareUrl || d.spreadsheetUrl || "",
              waymarkUrl: d.waymarkUrl || "",
              manualShareRequired: Boolean(d.manualShareRequired),
              warning: d.shareWarning || "",
            };
            return connect({ mode: "sheet", roomId: d.spreadsheetId, preferHost: true });
          }
          lastStatus.lastError = "Could not create Waymark co-op sheet.";
          renderDrawer();
          return lastStatus;
        }).catch(function (err) {
          lastStatus.lastError = String((err && err.message) || "Sheet creation failed — sign in to Waymark.");
          renderDrawer();
          return lastStatus;
        });
      }
      if (mode === "local") return connect({ mode: "local", roomId: "party-" + String(Math.floor(100 + Math.random() * 899)), preferHost: true });
      return (typeof fetch === "function"
        ? fetch("./api/coop/rooms", { method: "POST" }).then(function (r) { return r && r.ok ? r.json() : null; }).catch(function () { return null; })
        : Promise.resolve(null)
      ).then(function (d) {
        if (!d || !d.roomCode) {
          backendRoomOk = false;
          lastStatus.lastError = "Quick Room server unavailable here — switch to Waymark Sheet!";
          mode = "sheet";
          renderDrawer();
          return lastStatus;
        }
        return connect({ mode: "room", roomId: d.roomCode, preferHost: true });
      });
    }

    function disconnect() {
      if (session) { session.stop(); session = null; }
      peerList = []; remoteStates.clear();
      if (snapBuf) snapBuf.clear();
      localTick = 0;
      lastStatus = { active: false, mode: mode, roomId: roomInput, status: "READY", connectedCount: 0, rttMs: 0, isHost: true, peerId: "", connectionType: "direct", hasTurn: cachedIce.hasTurn };
      syncButton(); renderDrawer();
    }
    function broadcastRoomSync(data) {
      if (session && session.isHost && session.isHost() && A.b2eWorldStore && A.b2eWorldStore.saveAutoCheckpoint) A.b2eWorldStore.saveAutoCheckpoint("coop-room-sync");
      if (session && session.isHost && session.isHost() && combatSync) combatSync.broadcastRunSync(session, netMod, A);
      var out = Object.assign({}, data || {});
      if (combatSync && combatSync.serializeCrates && A.engine && A.engine.state && !out.crates) out.crates = combatSync.serializeCrates(A.engine.state.crates);
      return (!session || !session.isActive() || !netMod) ? 0 : session.broadcast(netMod.MSG.ROOM_SYNC, out, false);
    }
    function reportLocalHit(hitData) {
      if (!combatSync || !session || !session.isActive() || session.isHost()) return 0;
      return combatSync.sendGuestHit(session, netMod, hitData);
    }
    function step(dt) {
      var sampled = snapBuf ? snapBuf.sample(Date.now()) : null;
      var alpha = Math.min(1, dt * 16);
      remoteStates.forEach(function (rp, pid) {
        var se = sampled && sampled.entities && sampled.entities[pid];
        if (se) { rp.x = se.x; rp.y = se.y; rp.z = se.z; }
        else { rp.x += (rp.tx - rp.x) * alpha; rp.y += (rp.ty - rp.y) * alpha; rp.z += (rp.tz - rp.z) * alpha; }
        if (rp.slashT > 0) rp.slashT = Math.max(0, rp.slashT - dt);
        if (rp.blinkFlashT > 0) rp.blinkFlashT = Math.max(0, rp.blinkFlashT - dt);
      });
      if (!session || !session.isActive() || !A.engine || !A.engine.state || !netMod) return;
      var g = A.engine.state;
      sendAccum += dt;
      if (sendAccum >= 0.04) {
        sendAccum = 0; localTick += 1;
        session.broadcast(netMod.MSG.HERO_STATE, {
          tick: localTick, serverTimeMs: Date.now(),
          name: playerName, x: Math.round(g.px || 960), y: Math.round(g.py || 620), z: Math.round(g.pz || 0),
          vx: Math.round(g.pvx || 0), vy: Math.round(g.pvy || 0), facing: g.pFacing < 0 ? -1 : 1,
          heroIdx: g.heroIdx || 0, hp: Math.round(g.hp || 0), maxHp: Math.round(g.maxHp || 100),
          sandboxHeroId: (A._abSandboxHero && A._abSandboxHero.id) || "",
          slashT: g.slashT || 0, blinkFlashT: g.blinkFlashT || 0,
        }, true);
      }
      if (session.isHost()) {
        snapAccum += dt;
        if (snapAccum >= 0.08 && combatSync) {
          snapAccum = 0;
          var ws = combatSync.buildHostWorldSnap(A);
          if (ws) session.broadcast(netMod.MSG.WORLD_SNAP, ws, true);
        }
      }
    }
    function getPrimaryRemoteLight() {
      var first = null;
      remoteStates.forEach(function (rp) {
        if (!first) first = { x: rp.x, y: rp.y, z: (rp.z || 0) + 60, radius: 320, color: rp.color || "#34d399", intensity: rp.blinkFlashT > 0 ? 1.4 : 0.7 };
      });
      return first;
    }
    function pushRemotePeers(rc, depthItems, orderSeq) {
      var seq = orderSeq || 0;
      if (remoteStates.size === 0 || !rc) return seq;
      var HEROES = (A.content && A.content.HEROES) || [{ spriteKey: "hero-glass-phantom" }];
      var heroCels = ["hero-marcy", "hero-arthur", "hero-lexi", "hero-miller"];
      var activeRoom = A.engine.curRoom();
      var vMap = activeRoom && activeRoom.visionMap;
      var vLightOn = Boolean(vMap && A.abHd2dLighting && A.abHd2dLighting.isEnabled && A.abHd2dLighting.isEnabled());
      var hostPeerId = (session && session.getSnapshot) ? session.getSnapshot().hostId : "";
      var guestIdx = 2;
      remoteStates.forEach(function (rp) {
        var playerNum = (hostPeerId && rp.peerId === hostPeerId) ? 1 : guestIdx++;
        var pos = rc.P3(rp.x, rp.y, rp.z || 0), gPos = rc.P3(rp.x, rp.y, 0);
        var sc = rc.sc || 1, depthSc = (vMap && A.abSpriteLighting && A.abSpriteLighting.computeDepthScale) ? A.abSpriteLighting.computeDepthScale(rp.y, vMap) : 1.0;
        var celId = rp.sandboxHeroId || heroCels[(Number(rp.heroIdx) || 0) % heroCels.length] || "hero-marcy";
        var HS = root.BlinkHeightScale || null;
        var drawH = (HS ? HS.heightMetersToPaintedPx(HS.getSpriteHeightM(celId, "biped"), sc) : 80 * sc) * depthSc;
        depthItems.push({
          kind: "entity", y: rp.y, z: rp.z || 0,
          sxMin: pos[0] - drawH * 0.6, sxMax: pos[0] + drawH * 0.6,
          syMin: pos[1] - drawH, syMax: Math.max(pos[1], gPos[1]) + 32 * sc, order: seq++,
          draw: function () {
            var ctx = A.ctx, tNow = (rc.g && rc.g.time) || 0;
            ctx.save();
            var li = (vLightOn && A.abHd2dLighting.getDominantLightVec) ? A.abHd2dLighting.getDominantLightVec(vMap, rp.x, rp.y, rp.z || 0, tNow) : null;
            if (vMap && A.abSpriteLighting && A.abSpriteLighting.drawProjectedShadow) A.abSpriteLighting.drawProjectedShadow(ctx, gPos[0], gPos[1] + 18 * sc, 29 * depthSc, rp.z || 0, sc, li);
            else { ctx.fillStyle = "rgba(2, 6, 23, 0.45)"; ctx.beginPath(); ctx.ellipse(gPos[0], gPos[1] + 18 * sc, 28 * sc, 9 * sc, 0, 0, Math.PI * 2); ctx.fill(); }
            var isRemoteHost = Boolean(hostPeerId && rp.peerId === hostPeerId);
            var ringCol = isRemoteHost ? "#facc15" : "#f472b6";
            ctx.strokeStyle = ringCol; ctx.lineWidth = Math.max(2.5, 3.2 * sc);
            ctx.beginPath(); ctx.ellipse(gPos[0], gPos[1] + 18 * sc, 32 * sc, 11.5 * sc, 0, 0, Math.PI * 2); ctx.stroke();
            if (rp.blinkFlashT > 0 && A.drawGlowOn) A.drawGlowOn(ctx, pos[0], pos[1] - 12 * sc, 54 * sc, ringCol, 0.55);
            var moving = Math.hypot(rp.vx, rp.vy) > 25, clip = rp.slashT > 0 ? "slash" : (moving ? "run" : "idle"), drew = false;
            if (A.celPlayer && A.celPlayer.requestSheet) A.celPlayer.requestSheet(celId);
            if (A.celPlayer && A.celPlayer.isSheetReady && A.celPlayer.isSheetReady(celId) && A.celPlayer.getSheet) {
              var sheet = A.celPlayer.getSheet(celId);
              var sampled = A.celPlayer.sampleCelClip(sheet.meta, clip, tNow, { speedScale: 1 });
              var lighting = vLightOn ? { relighter: A.abSpriteLighting ? A.abSpriteLighting.relightSpriteFrame : null, normalImg: A.abVisionRoom.getSpriteNormal ? A.abVisionRoom.getSpriteNormal(celId) : null, wx: rp.x, wy: rp.y, wz: rp.z || 0, roomMap: vMap, timeSec: tNow, lightInfo: li } : null;
              drew = A.celPlayer.drawCelFrame(ctx, sheet, sampled.frame, pos[0], pos[1] + 28 * sc, drawH, { facing: rp.facing < 0 ? -1 : 1, normalizeHeight: true, paintedHeight: Boolean(HS), clipName: clip, lighting: lighting, depthExtrude: Boolean(vMap) });
            }
            if (!drew && A.sprites && A.sprites.drawAnimFrame) {
              var hero = HEROES[rp.heroIdx % HEROES.length] || HEROES[0];
              ctx.save(); ctx.translate(pos[0], pos[1] + 8 * sc); if (rp.facing < 0) ctx.scale(-1, 1);
              A.sprites.drawAnimFrame(ctx, hero.spriteKey, moving ? Math.floor(tNow * 8) % 4 : 0, drawH, false, false, 4); ctx.restore();
            }
            ctx.restore();
          },
        });
      });
      return seq;
    }

    function drawRemoteOverlays(rc) {
      if (remoteStates.size === 0 || !rc) return;
      var ctx = A.ctx, W = rc.W || 1280, H = rc.H || 720, sc = rc.sc || 1;
      var vMap = A.engine && A.engine.curRoom && A.engine.curRoom() ? A.engine.curRoom().visionMap : null;
      var hostPeerId = (session && session.getSnapshot) ? session.getSnapshot().hostId : "";
      var minLabelY = (rc.L && rc.L.hudH ? (rc.L.padY || 10) + rc.L.hudH + 10 : 62);
      var bannerActive = Boolean(rc.g && rc.g.bannerT > 0);
      var guestIdx = 2;
      var amHost = Boolean(session && session.isHost && session.isHost());
      var atDoor = function (px, py) { return (py < 175 && Math.abs(px - 960) < 220 && (rc.rm.doors & 1)) || (py > 910 && Math.abs(px - 960) < 220 && (rc.rm.doors & 4) && rc.rm.type !== 0) || (px < 175 && Math.abs(py - 540) < 200 && (rc.rm.doors & 8)) || (px > 1745 && Math.abs(py - 540) < 200 && (rc.rm.doors & 2)); };
      var localAtDoor = Boolean(rc.g && rc.rm && rc.rm.cleared && rc.g.phase === "playing" && session && atDoor(rc.g.px, rc.g.py));
      var readyCount = localAtDoor ? 1 : 0;
      if (rc.g && rc.rm && rc.rm.cleared && rc.g.phase === "playing" && session) remoteStates.forEach(function (rp2) { if (atDoor(rp2.x, rp2.y)) readyCount += 1; });
      var doorWaitActive = readyCount > 0 && readyCount < (1 + remoteStates.size);
      ctx.save();
      remoteStates.forEach(function (rp) {
        var playerNum = (hostPeerId && rp.peerId === hostPeerId) ? 1 : guestIdx++;
        var pos = rc.P3(rp.x, rp.y, rp.z || 0), headPos = rc.isScene3dActive ? rc.P3(rp.x, rp.y, (rp.z || 0) + 96) : null;
        var depthSc = (vMap && A.abSpriteLighting && A.abSpriteLighting.computeDepthScale) ? A.abSpriteLighting.computeDepthScale(rp.y, vMap) : 1.0;
        var drawH = headPos ? Math.max(44 * sc, pos[1] - headPos[1]) : (92 * sc * depthSc);
        var offLeft = pos[0] < -16, offRight = pos[0] > W + 16, offTop = pos[1] < 16, offBot = (pos[1] - drawH) > H - 10;
        ctx.font = "800 " + Math.max(10, Math.round(11 * sc)) + "px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        if (offLeft || offRight || offTop || offBot) {
          var tag = (offLeft ? "\u2190" : (offRight ? "\u2192" : (offTop ? "\u2191" : "\u2193"))) + " P" + String(playerNum);
          var aw = ctx.measureText(tag).width + 14, ah = Math.max(18, Math.round(20 * sc));
          var ax = Math.max(aw * 0.5 + 12, Math.min(W - aw * 0.5 - 12, pos[0])), ay = Math.max(minLabelY + ah * 0.5 + 8, Math.min(H - ah * 0.5 - 16, pos[1]));
          ctx.fillStyle = "rgba(8, 12, 22, 0.92)"; ctx.strokeStyle = rp.color || "#34d399"; ctx.lineWidth = 1.6;
          ctx.fillRect(ax - aw * 0.5, ay - ah * 0.5, aw, ah); ctx.strokeRect(ax - aw * 0.5, ay - ah * 0.5, aw, ah);
          ctx.fillStyle = "#f8fafc"; ctx.fillText(tag, ax, ay);
          return;
        }
        var label = "P" + String(playerNum) + " · " + rp.name, tw = ctx.measureText(label).width + 12, th = Math.max(16, Math.round(18 * sc));
        var bx = Math.max(8, Math.min(W - tw - 8, pos[0] - tw * 0.5));
        var aboveHeadY = Math.max(minLabelY + 10, pos[1] - drawH * 0.86 - th - 6 * sc);
        var by = aboveHeadY;
        var nearBanner = (bannerActive || doorWaitActive) && Math.abs(pos[0] - W * 0.5) < 300 * sc && by < minLabelY + 92;
        var tutEl = (typeof document !== "undefined" && document.querySelector) ? document.querySelector(".b2e-tut-box:not(.hidden), .bb-tut-toast:not(.hidden), #coachBanner:not(.hidden)") : null;
        var tutRect = (tutEl && tutEl.getBoundingClientRect) ? tutEl.getBoundingClientRect() : null;
        if (nearBanner) by = Math.min(H - th - 8, pos[1] + 26 * sc);
        if (tutRect && tutRect.width > 0 && bx < tutRect.right + 6 && bx + tw > tutRect.left - 6 && by < tutRect.bottom + 6 && by + th > tutRect.top - 6) {
          by = Math.max(minLabelY + 10, tutRect.top - th - 8);
        }
        if (bx < 340 && by + th > H - 148) { by = aboveHeadY; if (by + th > H - 148) bx = Math.min(W - tw - 8, Math.max(bx, 344)); }
        var badgeCol = (hostPeerId && rp.peerId === hostPeerId) ? "#facc15" : "#f472b6";
        ctx.fillStyle = "rgba(8, 12, 22, 0.90)"; ctx.strokeStyle = badgeCol; ctx.lineWidth = 1.6;
        ctx.fillRect(bx, by, tw, th); ctx.strokeRect(bx, by, tw, th);
        ctx.fillStyle = "#f8fafc"; ctx.fillText(label, bx + tw * 0.5, by + th * 0.5);
        // Compact teammate HP HUD pill docked top-left beneath local player's HUD
        var padL = (rc.L && rc.L.padLeft != null) ? rc.L.padLeft : ((rc.L && rc.L.padX) || 12);
        var helpEl = (typeof document !== "undefined" && document.getElementById) ? (document.getElementById("btnTouchHelp") || document.getElementById("btnDeskGuide") || document.getElementById("btnHelp")) : null;
        var helpOffX = (helpEl && !helpEl.classList.contains("hidden") && helpEl.getBoundingClientRect) ? Math.max(0, Math.round(helpEl.getBoundingClientRect().right - padL + 8)) : (W >= 600 && !(A.isTouchUiActive && A.isTouchUiActive()) ? 44 : 0);
        var pillX = padL + helpOffX, pw = 166, ph = 24;
        var hudBottomY = (rc.L && rc.L.padY != null ? rc.L.padY : 10) + ((rc.L && rc.L.hudH) || 44) + 8 + (playerNum > 2 ? (playerNum - 2) * 30 : 0);
        var pMax = Math.max(1, rp.maxHp || 100), pHp = Math.max(0, Math.min(pMax, rp.hp > 0 ? rp.hp : pMax));
        ctx.fillStyle = "rgba(8, 12, 22, 0.84)"; ctx.strokeStyle = badgeCol; ctx.lineWidth = 1.4;
        ctx.fillRect(pillX, hudBottomY, pw, ph); ctx.strokeRect(pillX, hudBottomY, pw, ph);
        ctx.fillStyle = "rgba(30, 41, 59, 0.92)"; ctx.fillRect(pillX + 6, hudBottomY + ph - 6, pw - 12, 3.5);
        ctx.fillStyle = badgeCol; ctx.fillRect(pillX + 6, hudBottomY + ph - 6, (pw - 12) * (pHp / pMax), 3.5);
        ctx.font = "800 9.5px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "left"; ctx.fillStyle = badgeCol; ctx.fillText("P" + playerNum + " " + rp.name.slice(0, 10), pillX + 7, hudBottomY + 9);
        ctx.textAlign = "right"; ctx.fillStyle = "#f8fafc"; ctx.fillText(Math.round(pHp) + "/" + Math.round(pMax), pillX + pw - 7, hudBottomY + 9);
      });
      // Show waiting cue only when at least one peer is inside a doorway trigger & others have not joined yet
      if (doorWaitActive) {
        var otherLabel = amHost ? "P2" : "P1";
        var wTxt = localAtDoor ? ("WAITING FOR " + otherLabel + " (" + readyCount + "/" + (1 + remoteStates.size) + ")") : (otherLabel + " AT DOOR — JOIN!");
        ctx.font = "800 " + Math.max(10, Math.round(11 * sc)) + "px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        var ww = ctx.measureText(wTxt).width + 20, wh = 24, wx = Math.max(12, Math.min(W - ww - 12, W * 0.5 - ww * 0.5));
        var wy = bannerActive ? (minLabelY + 58) : (minLabelY + 6);
        ctx.fillStyle = "rgba(8, 12, 22, 0.92)"; ctx.strokeStyle = amHost ? "#f472b6" : "#facc15"; ctx.lineWidth = 1.6;
        ctx.fillRect(wx, wy, ww, wh); ctx.strokeRect(wx, wy, ww, wh);
        ctx.fillStyle = amHost ? "#fbcfe8" : "#fef08a"; ctx.fillText(wTxt, wx + ww * 0.5, wy + wh * 0.5);
      }
      ctx.restore();
    }

    function friendlyStatusLabel() {
      if (!lastStatus.active) return "READY TO PLAY";
      var n = (lastStatus.connectedCount || 0) + 1;
      if (lastStatus.status === "RETRYING RELAY...") return "SWITCHING TO RELAY...";
      if (lastStatus.status === "NETWORK BLOCKED") return "NETWORK BLOCKED";
      if (lastStatus.connectedCount > 0) return "LIVE · " + String(n) + " PLAYERS" + (lastStatus.rttMs > 0 ? (" · " + String(lastStatus.rttMs) + "ms") : "") + (lastStatus.connectionType === "relay" ? " · RELAY" : "");
      return lastStatus.status === "CONNECTING..." ? "STARTING ROOM..." : "WAITING FOR FRIENDS";
    }
    function syncButton() {
      var b = getEl("btnAbCoop");
      if (!b) return;
      b.textContent = lastStatus.active ? ("CO-OP: " + String((lastStatus.connectedCount || 0) + 1) + "P") : "CO-OP";
      b.classList.toggle("bb-ab-on", Boolean(lastStatus.active));
    }
    function renderQrCanvas() {
      var cv = getEl("coopQrCanvas");
      if (!cv || !lastStatus.active) return;
      if (root.BlinkMiniQr && root.BlinkMiniQr.renderQrToCanvas) root.BlinkMiniQr.renderQrToCanvas(cv, buildInviteUrl(), { size: 156, quiet: 3 });
    }
    function renderDrawer() {
      var el = getEl("abCoopDrawer");
      if (!el) return;
      el.classList.toggle("hidden", !drawerOpen);
      if (!drawerOpen) return;
      var waStatus = (A.waymarkAuth && A.waymarkAuth.getStatus) ? A.waymarkAuth.getStatus() : { signedIn: false };
      var stClass = lastStatus.active ? ((lastStatus.connectedCount > 0) ? "is-live" : "is-warn") : "";
      var savedTurn = readSavedTurn() || { urls: "", username: "", credential: "" };
      var peerRows = '<div class="bb-coop-peer-row"><span><strong>P1 · ' + esc(playerName) + ' (You)</strong></span><span>' + (lastStatus.isHost ? "Host" : "Guest") + "</span></div>";
      for (var i = 0; i < peerList.length; i += 1) {
        var pr = peerList[i];
        peerRows += '<div class="bb-coop-peer-row"><span>P' + String(i + 2) + " · " + esc(pr.name) + "</span><span>" + esc(pr.rttMs ? (pr.rttMs + "ms") : (pr.state === "connected" ? "Live" : "Joining...")) + "</span></div>";
      }
      var modeTabs = '<div class="bb-coop-modes">' +
        '<button type="button" class="bb-coop-tab' + (mode === "sheet" ? " is-active" : "") + '" data-coop-mode="sheet" aria-label="Waymark Google Sheet mode">Waymark Sheet</button>' +
        '<button type="button" class="bb-coop-tab' + (mode === "room" ? " is-active" : "") + '" data-coop-mode="room" aria-label="LAN Quick Room mode">Quick Room</button>' +
        '<button type="button" class="bb-coop-tab' + (mode === "local" ? " is-active" : "") + '" data-coop-mode="local" aria-label="Same Device mode">Local</button>' +
        "</div>";
      var sheetBadge = (lastStatus.active && lastStatus.mode === "sheet")
        ? ('<p class="bb-coop-hint">' + (sheetShareInfo.shared ? "Shared via Link — friends can join directly!" : "Ensure Sheet is shared ('Anyone with link can edit').") +
          (sheetShareInfo.shareUrl ? (' <a class="bb-coop-link" href="' + esc(sheetShareInfo.shareUrl) + '" target="_blank" rel="noopener noreferrer">Open Sheet</a>') : "") + "</p>")
        : "";
      var activeBody = lastStatus.active
        ? ('<div class="bb-coop-qr-card"><div class="bb-coop-code-pill" id="coopRoomCodeBadge">' + esc(lastStatus.roomId) + '</div><div class="bb-coop-qr-frame"><canvas id="coopQrCanvas" width="156" height="156" aria-label="Scan QR code to join co-op room"></canvas></div><p class="bb-coop-hint">Scan with another phone to join this run!</p>' + sheetBadge + '</div>' +
          '<div class="bb-coop-actions"><button type="button" class="bb-coop-btn bb-coop-btn-primary" data-coop-act="share" aria-label="Share co-op invite link">SHARE</button>' +
          '<button type="button" class="bb-coop-btn" data-coop-act="invite" aria-label="Copy co-op invite link">COPY LINK</button>' +
          '<button type="button" class="bb-coop-btn bb-coop-btn-danger" data-coop-act="disconnect" aria-label="Leave co-op room">LEAVE</button></div>')
        : (modeTabs +
          (mode === "sheet" && !waStatus.signedIn
            ? '<button type="button" class="bb-coop-btn bb-coop-btn-primary bb-coop-btn-hero" data-coop-act="signin" aria-label="Sign in with Waymark">SIGN IN WITH WAYMARK</button>'
            : '<div class="bb-coop-actions"><button type="button" class="bb-coop-btn bb-coop-btn-primary bb-coop-btn-hero" data-coop-act="create" aria-label="Create a new co-op room">' + (mode === "sheet" ? "CREATE WAYMARK ROOM" : "CREATE ROOM") + "</button></div>") +
          '<div class="bb-coop-field"><label for="coopJoinInput" class="bb-coop-label">JOIN WITH CODE, SHEET ID, OR LINK</label><div class="bb-coop-join-row"><input id="coopJoinInput" class="bb-coop-input" type="text" value="' + esc(joinInput) + '" placeholder="Sheet URL or room code" aria-label="Enter room code or invite link" /><button type="button" class="bb-coop-btn bb-coop-btn-join" data-coop-act="join" aria-label="Join co-op room">JOIN</button></div></div>' +
          '<div class="bb-coop-field"><label for="coopNameInput" class="bb-coop-label">YOUR NAME</label><input id="coopNameInput" class="bb-coop-input" type="text" value="' + esc(playerName) + '" aria-label="Your display name" /></div>');

      el.innerHTML =
        '<div class="bb-coop-head"><span class="bb-coop-title">CO-OP PARTY</span><button type="button" class="bb-coop-close" data-coop-act="close" aria-label="Close Co-op menu">✕</button></div>' +
        '<div class="bb-coop-status ' + stClass + '"><span>' + esc(friendlyStatusLabel()) + '</span><span>' + esc(String((lastStatus.connectedCount || 0) + (lastStatus.active ? 1 : 0)) + "P") + "</span></div>" +
        activeBody +
        (lastStatus.lastError ? '<p class="bb-coop-hint bb-coop-err">' + esc(lastStatus.lastError) + "</p>" : "") +
        '<div class="bb-coop-peers">' + peerRows + "</div>" +
        '<details class="bb-coop-adv"><summary class="bb-coop-adv-sum">Relay &amp; Cloud Snapshot Options</summary>' +
          (mode === "sheet" ? '<div class="bb-coop-field"><label for="coopPassInput" class="bb-coop-label">Optional Room Passcode</label><input id="coopPassInput" class="bb-coop-input" type="password" value="' + esc(passphraseInput) + '" aria-label="Optional room passcode" /></div>' : "") +
          '<div class="bb-coop-field"><label for="coopTurnUrl" class="bb-coop-label">Relay Server URL (optional)</label><input id="coopTurnUrl" class="bb-coop-input" type="text" value="' + esc(savedTurn.urls || "") + '" placeholder="turn:relay.example.com:3478" aria-label="Optional relay server URL" /></div>' +
          '<div class="bb-coop-field"><label for="coopTurnUser" class="bb-coop-label">Relay Username</label><input id="coopTurnUser" class="bb-coop-input" type="text" value="' + esc(savedTurn.username || "") + '" aria-label="Optional relay username" /></div>' +
          '<div class="bb-coop-field"><label for="coopTurnCred" class="bb-coop-label">Relay Password</label><input id="coopTurnCred" class="bb-coop-input" type="password" value="' + esc(savedTurn.credential || "") + '" aria-label="Optional relay password" /></div>' +
          '<button type="button" class="bb-coop-btn" data-coop-act="save-turn" aria-label="Save relay settings">SAVE RELAY</button>' +
          '<div class="bb-coop-actions"><button type="button" class="bb-coop-btn" data-coop-act="save-world" aria-label="Save cold-storage world snapshot">SAVE SNAPSHOT</button><button type="button" class="bb-coop-btn" data-coop-act="load-world" aria-label="Load latest cold-storage world snapshot">LOAD SNAPSHOT</button></div>' +
        "</details>";

      renderQrCanvas();
      var nameEl = getEl("coopNameInput"); if (nameEl) nameEl.addEventListener("input", function () { playerName = String(nameEl.value || "Player").slice(0, 20); });
      var joinEl = getEl("coopJoinInput"); if (joinEl) joinEl.addEventListener("input", function () { joinInput = String(joinEl.value || "").trim(); });
      var passEl = getEl("coopPassInput"); if (passEl) passEl.addEventListener("input", function () { passphraseInput = String(passEl.value || ""); });
      el.querySelectorAll("[data-coop-mode]").forEach(function (btn) {
        btn.addEventListener("click", function (ev) {
          ev.stopPropagation();
          var m = btn.getAttribute("data-coop-mode");
          mode = (m === "sheet" || m === "local") ? m : "room";
          modeExplicit = true;
          renderDrawer();
        });
      });
      el.querySelectorAll("[data-coop-act]").forEach(function (btn) {
        btn.addEventListener("click", function (ev) {
          ev.stopPropagation();
          var act = btn.getAttribute("data-coop-act");
          if (act === "close") { drawerOpen = false; renderDrawer(); }
          else if (act === "create") createQuickRoom();
          else if (act === "join") { var parsed = parseJoinInput(joinInput || roomInput); if (parsed) connect({ mode: parsed.mode, roomId: parsed.roomId }); }
          else if (act === "disconnect") disconnect();
          else if (act === "signin" && A.waymarkAuth && A.waymarkAuth.startLogin) A.waymarkAuth.startLogin();
          else if (act === "save-turn") {
            saveTurnCfg((getEl("coopTurnUrl") || {}).value || "", (getEl("coopTurnUser") || {}).value || "", (getEl("coopTurnCred") || {}).value || "");
            collectIceConfig(); btn.textContent = "SAVED!"; setTimeout(function () { btn.textContent = "SAVE RELAY"; }, 1200);
          } else if (act === "save-world" && A.b2eWorldStore && A.b2eWorldStore.saveSnapshot) {
            A.b2eWorldStore.saveSnapshot("coop-manual").then(function (r) { btn.textContent = r && r.skipped ? "HOST ONLY" : (r && r.ok ? "SAVED r" + String(r.revision || 1) : "FAILED"); setTimeout(function () { btn.textContent = "SAVE SNAPSHOT"; }, 1500); });
          } else if (act === "load-world" && A.b2eWorldStore && A.b2eWorldStore.loadSnapshot) {
            A.b2eWorldStore.loadSnapshot().then(function (r) { btn.textContent = r && r.ok ? "LOADED r" + String(r.revision || 1) : "NO SAVE"; setTimeout(function () { btn.textContent = "LOAD SNAPSHOT"; }, 1500); });
          } else if (act === "share") {
            var url = buildInviteUrl();
            if (typeof navigator !== "undefined" && typeof navigator.share === "function") navigator.share({ title: "Join my Blink the End Co-op Room!", text: "Room " + lastStatus.roomId, url: url }).catch(function () {});
            else { if (root.PocketUI && root.PocketUI.copyTextToClipboard) root.PocketUI.copyTextToClipboard(url); btn.textContent = "COPIED!"; setTimeout(function () { btn.textContent = "SHARE"; }, 1200); }
          } else if (act === "invite") {
            var link = buildInviteUrl();
            if (root.PocketUI && root.PocketUI.copyTextToClipboard) root.PocketUI.copyTextToClipboard(link);
            btn.textContent = "COPIED!"; setTimeout(function () { btn.textContent = "COPY LINK"; }, 1200);
          }
        });
      });
    }

    function openPartyDrawer() { ensurePlayableSession(); collectIceConfig(); drawerOpen = true; renderDrawer(); return true; }
    function toggleDrawer() { drawerOpen = !drawerOpen; if (drawerOpen) collectIceConfig(); renderDrawer(); return drawerOpen; }

    if (typeof document !== "undefined") {
      var bindOpen = function (id, fn) { var elB = getEl(id); if (elB) elB.addEventListener("click", function (ev) { ev.stopPropagation(); fn(); }); };
      bindOpen("btnAbCoop", toggleDrawer); bindOpen("btnTitleCoop", openPartyDrawer); bindOpen("btnPauseCoop", openPartyDrawer);
    }

    var synergy = (root.BlinkClient.CoopCombatSync && root.BlinkClient.CoopCombatSync.createSynergyAdapter) ? root.BlinkClient.CoopCombatSync.createSynergyAdapter() : null;
    A.coopSynergy = synergy;
    A.abP2pCoop = {
      connect: connect, createQuickRoom: createQuickRoom, disconnect: disconnect,
      step: step, pushRemotePeers: pushRemotePeers, drawRemoteOverlays: drawRemoteOverlays, broadcastRoomSync: broadcastRoomSync, reportLocalHit: reportLocalHit,
      getPrimaryRemoteLight: getPrimaryRemoteLight, toggleDrawer: toggleDrawer,
      openPartyDrawer: openPartyDrawer, buildInviteUrl: buildInviteUrl, separateGuestFromHost: separateGuestFromHost,
      parseCoopQuery: parseCoopQuery, parseJoinInput: parseJoinInput,
      getSynergy: function () { return synergy; },
      getStatus: function () { return Object.assign({}, lastStatus); },
      getPeerList: function () { return peerList.slice(); },
      getRemoteStates: function () { var out = []; remoteStates.forEach(function (v) { out.push(v); }); return out; },
      getPeerCount: function () { return remoteStates.size; },
    };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
