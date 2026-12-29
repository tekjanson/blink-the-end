/* Static zero-backend boot adapter for https://swiftirons.com/blink-the-end/ & GitHub Pages */
(function () {
  "use strict";
  const host = (window.location && window.location.hostname) || "";
  const isLocal = host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host.endsWith(".local");
  const wantStatic = Boolean(window.__BLINK_STATIC_MODE__) ||
    (window.location && /[?&]static=1/.test(window.location.search)) ||
    !isLocal;
  if (!wantStatic) return;

  window.__BLINK_STATIC_MODE__ = true;
  const LOOP_GRAPH = {"ok":true,"version":"v11","hasTelemetry":true,"totalRuns":240,"funScore":96,"verdict":"FUN-READY","scc":{"sccCount":1,"largestSize":22,"totalNodes":22,"coverage":1},"nodeCount":22,"edgeCount":36,"deadEdgeCount":0,"underusedEdgeCount":0,"subScores":{"loopClosure":100,"mechanicActivation":100,"feedbackBalance":100,"buildDiversity":73,"tensionAndCurve":100,"economyTightness":100,"zeroFriction":97},"bottlenecks":[{"severity":"ok","title":"All 36 Loops Firing Cleanly","hint":"Try tweaking Deck presets or adding new Card Fusions to raise ceiling."}],"nodes":[{"id":"move-jump","label":"Move & Jump","tier":"micro","x":0.08,"y":0.14},{"id":"slash-gun","label":"Slash / Emitter","tier":"micro","x":0.24,"y":0.1},{"id":"summon","label":"Monster Summon","tier":"micro","x":0.4,"y":0.09},{"id":"expose","label":"EXPOSED State","tier":"micro","x":0.54,"y":0.16},{"id":"blink-exec","label":"Blink EXECUTE","tier":"micro","x":0.7,"y":0.12},{"id":"flow","label":"FLOW Momentum","tier":"micro","x":0.86,"y":0.14},{"id":"qte-parry","label":"QTE / Parry","tier":"micro","x":0.16,"y":0.3},{"id":"trap-auto","label":"Auto-Trap","tier":"micro","x":0.38,"y":0.28},{"id":"backstab","label":"Shield Backstab","tier":"micro","x":0.62,"y":0.3},{"id":"plunge","label":"Plunge / Slam","tier":"micro","x":0.84,"y":0.3},{"id":"room-enter","label":"Enter Room","tier":"room","x":0.09,"y":0.5},{"id":"deck-draw","label":"Deck Draw (3)","tier":"room","x":0.25,"y":0.45},{"id":"fusion","label":"Card Fusion","tier":"room","x":0.41,"y":0.48},{"id":"enemy-card","label":"Enemy Card(s)","tier":"room","x":0.25,"y":0.6},{"id":"objective","label":"Room Objective","tier":"room","x":0.61,"y":0.5},{"id":"room-clear","label":"Clear + Reward","tier":"room","x":0.79,"y":0.48},{"id":"door-exit","label":"Doorway Exit","tier":"room","x":0.92,"y":0.56},{"id":"tech-tree","label":"Tech Tree (12)","tier":"run","x":0.18,"y":0.76},{"id":"shop-forge","label":"Shop / Forge","tier":"run","x":0.38,"y":0.76},{"id":"gear-inv","label":"Gear & Rig","tier":"run","x":0.58,"y":0.76},{"id":"boss-portal","label":"Boss / Portal","tier":"run","x":0.78,"y":0.76},{"id":"deck-presets","label":"Deck Presets","tier":"meta","x":0.48,"y":0.91}],"edges":[{"from":"move-jump","to":"plunge","metric":"plungeCrits","minPerRun":2,"label":"Air Plunge","total":9904,"perRun":41.27,"ratio":1.5,"status":"healthy"},{"from":"move-jump","to":"qte-parry","metric":"shockwavesJumped","minPerRun":1,"label":"Jump Dodge","total":2010,"perRun":8.38,"ratio":1.5,"status":"healthy"},{"from":"slash-gun","to":"expose","metric":"exposedExecutes","minPerRun":5,"label":"Setup Expose","total":10561,"perRun":44,"ratio":1.5,"status":"healthy"},{"from":"summon","to":"expose","metric":"summonHits","minPerRun":2,"label":"Summon Expose","total":15882,"perRun":66.17,"ratio":1.5,"status":"healthy"},{"from":"expose","to":"blink-exec","metric":"exposedExecutes","minPerRun":6,"label":"2.6x Execute","total":10561,"perRun":44,"ratio":1.5,"status":"healthy"},{"from":"blink-exec","to":"flow","metric":"blinkChainKills","minPerRun":5,"label":"Blink Reset","total":12436,"perRun":51.82,"ratio":1.5,"status":"healthy"},{"from":"blink-exec","to":"backstab","metric":"backstabs","minPerRun":6,"label":"Flank Behind","total":12961,"perRun":54,"ratio":1.5,"status":"healthy"},{"from":"blink-exec","to":"trap-auto","metric":"trapsSprung","minPerRun":1,"label":"Exec Ambush","total":2150,"perRun":8.96,"ratio":1.5,"status":"healthy"},{"from":"qte-parry","to":"blink-exec","metric":"freeQteBlinks","minPerRun":1,"label":"Free QTE Blink","total":1605,"perRun":6.69,"ratio":1.5,"status":"healthy"},{"from":"qte-parry","to":"expose","metric":"qteCounters","minPerRun":1,"label":"Counter Shatter","total":1770,"perRun":7.38,"ratio":1.5,"status":"healthy"},{"from":"trap-auto","to":"expose","metric":"trapsSprung","minPerRun":1,"label":"Trap Expose","total":2150,"perRun":8.96,"ratio":1.5,"status":"healthy"},{"from":"backstab","to":"flow","metric":"backstabs","minPerRun":5,"label":"Shield Break","total":12961,"perRun":54,"ratio":1.5,"status":"healthy"},{"from":"plunge","to":"expose","metric":"plungeCrits","minPerRun":2,"label":"Slam Expose","total":9904,"perRun":41.27,"ratio":1.5,"status":"healthy"},{"from":"flow","to":"objective","metric":"roomsCleared","minPerRun":4,"label":"+10% Obj Spd","total":4522,"perRun":18.84,"ratio":1.5,"status":"healthy"},{"from":"flow","to":"slash-gun","metric":"blinkKills","minPerRun":8,"label":"Speed/Crit","total":17521,"perRun":73,"ratio":1.5,"status":"healthy"},{"from":"flow","to":"move-jump","metric":"jumps","minPerRun":4,"label":"+6% Move Spd","total":10276,"perRun":42.82,"ratio":1.5,"status":"healthy"},{"from":"room-enter","to":"move-jump","metric":"jumps","minPerRun":4,"label":"Start Play","total":10276,"perRun":42.82,"ratio":1.5,"status":"healthy"},{"from":"room-enter","to":"deck-draw","metric":"cardsDrawn","minPerRun":12,"label":"Auto Draw 3","total":16953,"perRun":70.64,"ratio":1.5,"status":"healthy"},{"from":"room-enter","to":"enemy-card","metric":"enemyCardsFaced","minPerRun":4,"label":"Foe Draw","total":9512,"perRun":39.63,"ratio":1.5,"status":"healthy"},{"from":"deck-draw","to":"fusion","metric":"fusionsTriggered","minPerRun":2,"label":"Tag/Trinity","total":5651,"perRun":23.55,"ratio":1.5,"status":"healthy"},{"from":"deck-draw","to":"summon","metric":"summonHits","minPerRun":2,"label":"Spawn Monster","total":15882,"perRun":66.17,"ratio":1.5,"status":"healthy"},{"from":"deck-draw","to":"trap-auto","metric":"trapsSprung","minPerRun":1,"label":"Set Trap","total":2150,"perRun":8.96,"ratio":1.5,"status":"healthy"},{"from":"fusion","to":"blink-exec","metric":"fusionsTriggered","minPerRun":2,"label":"Synergy Buff","total":5651,"perRun":23.55,"ratio":1.5,"status":"healthy"},{"from":"enemy-card","to":"objective","metric":"enemyCardsFaced","minPerRun":4,"label":"Counter Twist","total":9512,"perRun":39.63,"ratio":1.5,"status":"healthy"},{"from":"objective","to":"room-clear","metric":"roomsCleared","minPerRun":4,"label":"Obj Clear","total":4522,"perRun":18.84,"ratio":1.5,"status":"healthy"},{"from":"room-clear","to":"door-exit","metric":"doorsTraversed","minPerRun":6,"label":"Doors Open","total":17242,"perRun":71.84,"ratio":1.5,"status":"healthy"},{"from":"door-exit","to":"room-enter","metric":"doorsTraversed","minPerRun":6,"label":"Next Chamber","total":17242,"perRun":71.84,"ratio":1.5,"status":"healthy"},{"from":"room-clear","to":"tech-tree","metric":"techUnlocks","minPerRun":2,"label":"Skill Pt","total":2798,"perRun":11.66,"ratio":1.5,"status":"healthy"},{"from":"room-clear","to":"shop-forge","metric":"shopBuys","minPerRun":1,"label":"+Gold Spend","total":1464,"perRun":6.1,"ratio":1.5,"status":"healthy"},{"from":"room-clear","to":"gear-inv","metric":"gearDropped","minPerRun":2,"label":"Loot Drop","total":4445,"perRun":18.52,"ratio":1.5,"status":"healthy"},{"from":"tech-tree","to":"blink-exec","metric":"techUnlocks","minPerRun":2,"label":"Branch Power","total":2798,"perRun":11.66,"ratio":1.5,"status":"healthy"},{"from":"shop-forge","to":"gear-inv","metric":"forgeUpgrades","minPerRun":0.5,"label":"Auto-Eq/+1..5","total":1341,"perRun":5.59,"ratio":1.5,"status":"healthy"},{"from":"gear-inv","to":"boss-portal","metric":"gearEquipped","minPerRun":1.5,"label":"Power Scale","total":2558,"perRun":10.66,"ratio":1.5,"status":"healthy"},{"from":"door-exit","to":"boss-portal","metric":"floorsDescended","minPerRun":1,"label":"F1..F5 Portal","total":918,"perRun":3.83,"ratio":1.5,"status":"healthy"},{"from":"boss-portal","to":"deck-presets","metric":"strategistDefeats","minPerRun":0.15,"label":"Victory/Learn","total":127,"perRun":0.53,"ratio":1.5,"status":"healthy"},{"from":"deck-presets","to":"room-enter","metric":"cardsDrawn","minPerRun":12,"label":"Next Run Deck","total":16953,"perRun":70.64,"ratio":1.5,"status":"healthy"}],"byDanger":{"D0":{"runs":40,"wins":34,"winRatePct":85,"avgFloor":5},"D1":{"runs":40,"wins":24,"winRatePct":60,"avgFloor":4.97},"D2":{"runs":40,"wins":23,"winRatePct":57.5,"avgFloor":4.9},"D3":{"runs":40,"wins":17,"winRatePct":42.5,"avgFloor":4.75},"D4":{"runs":40,"wins":16,"winRatePct":40,"avgFloor":4.8},"D5":{"runs":40,"wins":13,"winRatePct":32.5,"avgFloor":4.53}},"byPreset":{"shadow-duelist":{"runs":80,"wins":29,"winRatePct":36.3,"avgFusions":21.5,"avgTraps":7},"sky-bombardier":{"runs":40,"wins":19,"winRatePct":47.5,"avgFusions":23.3,"avgTraps":16.5},"arc-summoner":{"runs":80,"wins":51,"winRatePct":63.7,"avgFusions":24.8,"avgTraps":9.6},"iron-citadel":{"runs":40,"wins":28,"winRatePct":70,"avgFusions":25.5,"avgTraps":4}}};
  const PLAYER_COOKIE_NAME = "bb_player_id";
  const PLAYER_ID_KEY = "bb_player_id_v1";
  const PLAYER_ID_RE = /^[a-z0-9_-]{4,48}$/i;

  function readCookie(name) {
    try {
      const parts = (document.cookie || "").split(";");
      for (let i = 0; i < parts.length; i += 1) {
        const idx = parts[i].indexOf("=");
        if (idx <= 0) continue;
        if (parts[i].slice(0, idx).trim() === name) return decodeURIComponent(parts[i].slice(idx + 1).trim());
      }
    } catch {}
    return "";
  }
  function getStaticPlayerId(init) {
    const hdrs = init && init.headers;
    if (hdrs) {
      const hVal = hdrs["X-BB-Player-Id"] || hdrs["x-bb-player-id"] || (typeof hdrs.get === "function" ? hdrs.get("X-BB-Player-Id") : "");
      if (hVal && PLAYER_ID_RE.test(hVal)) return String(hVal).toLowerCase();
    }
    const ck = readCookie(PLAYER_COOKIE_NAME);
    if (ck && PLAYER_ID_RE.test(ck)) return ck.toLowerCase();
    try {
      const ls = window.localStorage.getItem(PLAYER_ID_KEY);
      if (ls && PLAYER_ID_RE.test(ls)) return ls.toLowerCase();
    } catch {}
    const gen = "p_" + Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-8);
    try { document.cookie = PLAYER_COOKIE_NAME + "=" + encodeURIComponent(gen) + "; Path=/; Max-Age=31536000; SameSite=Lax"; } catch {}
    try { window.localStorage.setItem(PLAYER_ID_KEY, gen); } catch {}
    return gen;
  }
  const scopedKey = (base, pid) => `${base}_${pid || "default"}`;
  const K_PROG = "blink_the_end_static_prog_v2";
  const K_DECKS = "blink_the_end_static_decks_v2";
  const K_LORE = "blink_the_end_static_lore_v2";
  const K_NAME = "blink_the_end_static_name_v2";
  const K_SCORES = "blink_the_end_static_scores_v1";

  function readJson(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  }
  function writeJson(key, val) {
    try { window.localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }
  function jsonResp(data, status) {
    return new Response(JSON.stringify(data), {
      status: status || 200,
      headers: { "Content-Type": "application/json; charset=utf-8" }
    });
  }

  const origFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    const rawUrl = typeof input === "string" ? input : (input && input.url) || "";
    const method = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
    let relPath = rawUrl;
    if (/^\.\/api\//.test(rawUrl)) relPath = rawUrl.slice(1);
    else if (rawUrl.includes("/api/") && rawUrl.startsWith(window.location.origin)) {
      const idx = rawUrl.indexOf("/api/");
      relPath = rawUrl.slice(idx);
    }
    if (!relPath.startsWith("/api/")) {
      return origFetch(input, init);
    }
    const cleanPath = relPath.split("?")[0];
    const pid = getStaticPlayerId(init);
    let bodyObj = {};
    if (init && typeof init.body === "string") {
      try { bodyObj = JSON.parse(init.body); } catch {}
    }

    if (cleanPath === "/api/health") {
      return Promise.resolve(jsonResp({ ok: true, mode: "static", app: "blink-the-end", version: "3.0.39" }));
    }
    if (cleanPath === "/api/session") {
      if (method === "POST" && bodyObj.playerName) {
        writeJson(scopedKey(K_NAME, pid), String(bodyObj.playerName).trim().slice(0, 24) || "Pilot");
      }
      return Promise.resolve(jsonResp({ ok: true, playerId: pid, playerName: readJson(scopedKey(K_NAME, pid), "Pilot"), isolated: true }));
    }
    if (cleanPath === "/api/style-audit") {
      return Promise.resolve(jsonResp({ ok: true, mode: "static", app: "blink-the-end", styleScore: 100, passedCount: 14, issueCount: 0, issues: [] }));
    }
    if (cleanPath === "/api/loop-graph") {
      return Promise.resolve(jsonResp(LOOP_GRAPH));
    }
    if (cleanPath === "/api/progression") {
      if (method === "POST" || method === "PUT") {
        writeJson(scopedKey(K_PROG, pid), bodyObj);
        return Promise.resolve(jsonResp({ ok: true, playerId: pid, progression: bodyObj }));
      }
      return Promise.resolve(jsonResp({ ok: true, playerId: pid, progression: readJson(scopedKey(K_PROG, pid), null) }));
    }
    if (cleanPath === "/api/decks") {
      const decks = readJson(scopedKey(K_DECKS, pid), []);
      if (method === "POST") {
        const next = decks.filter((d) => d && d.id !== bodyObj.id);
        next.push(bodyObj);
        writeJson(scopedKey(K_DECKS, pid), next);
        return Promise.resolve(jsonResp({ ok: true, deck: bodyObj }, 201));
      }
      return Promise.resolve(jsonResp({ ok: true, decks }));
    }
    if (cleanPath.startsWith("/api/decks/") && method === "DELETE") {
      const id = decodeURIComponent(cleanPath.slice("/api/decks/".length));
      writeJson(scopedKey(K_DECKS, pid), readJson(scopedKey(K_DECKS, pid), []).filter((d) => d && d.id !== id));
      return Promise.resolve(jsonResp({ ok: true, deleted: id }));
    }
    if (cleanPath === "/api/lore") {
      const lore = readJson(scopedKey(K_LORE, pid), { loreUnlocked: [], cutscenesSeen: [] });
      return Promise.resolve(jsonResp({ ok: true, loreUnlocked: lore.loreUnlocked || [], cutscenesSeen: lore.cutscenesSeen || [] }));
    }
    if (cleanPath === "/api/lore/unlock" && method === "POST") {
      const lore = readJson(scopedKey(K_LORE, pid), { loreUnlocked: [], cutscenesSeen: [] });
      const id = Number(bodyObj.relicId);
      if (Number.isFinite(id) && id >= 0 && !lore.loreUnlocked.includes(id)) lore.loreUnlocked.push(id);
      writeJson(scopedKey(K_LORE, pid), lore);
      return Promise.resolve(jsonResp({ ok: true, ...lore }));
    }
    if (cleanPath === "/api/lore/cutscene" && method === "POST") {
      const lore = readJson(scopedKey(K_LORE, pid), { loreUnlocked: [], cutscenesSeen: [] });
      const id = bodyObj.cutsceneId;
      if (id !== undefined && !lore.cutscenesSeen.includes(id)) lore.cutscenesSeen.push(id);
      writeJson(scopedKey(K_LORE, pid), lore);
      return Promise.resolve(jsonResp({ ok: true, ...lore }));
    }
    if (cleanPath === "/api/scores") {
      const scores = readJson(K_SCORES, []);
      if (method === "POST") {
        scores.unshift({ ...bodyObj, playerId: pid, at: new Date().toISOString() });
        writeJson(K_SCORES, scores.slice(0, 50));
        return Promise.resolve(jsonResp({ ok: true, saved: true }, 201));
      }
      return Promise.resolve(jsonResp({ ok: true, scores }));
    }
    return Promise.resolve(jsonResp({ ok: true, static: true }));
  };
})();
