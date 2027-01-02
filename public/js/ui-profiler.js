(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  var SESSIONS_KEY = "bb.profiler.sessions.v1";
  var PROFILE_KEY = "bb.profiler.demoProfile.v1";
  var MAX_LOCAL_SESSIONS = 30;

  function fmtMetric(val, unit, pct) {
    var n = Number(val) || 0;
    if (pct) return Math.round(n * 100) + "%";
    if (unit === "ms" || unit === "px" || unit === "°/s") return Math.round(n) + unit;
    return (Math.round(n * 100) / 100) + unit;
  }

  function detectHumanInput(A) {
    if (A.isTouchUiActive && A.isTouchUiActive()) return "touch";
    if (A.padDirectConnected || A.padInputSeen) return "gamepad";
    return "keyboard";
  }

  function readJsonStorage(key, fallback) {
    try {
      var raw = root.localStorage && root.localStorage.getItem(key);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeJsonStorage(key, val) {
    try {
      if (root.localStorage) root.localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { /* ignore quota */ }
  }

  root.BlinkClient.attachUiProfiler = function attachUiProfiler(A) {
    var gp = root.BlinkEngineModules && root.BlinkEngineModules.gameplayProfiler ? root.BlinkEngineModules.gameplayProfiler : null;
    var overlay = document.getElementById("profilerOverlay");
    var liveHud = document.getElementById("profilerLiveHud");
    var liveText = document.getElementById("profilerLiveText");
    var btnLiveStop = document.getElementById("btnProfLiveStop");
    var scoreBadge = document.getElementById("profilerScoreBadge");
    var statusEl = document.getElementById("profilerStatus");
    var bodyEl = document.getElementById("profilerBody");
    var btnClose = document.getElementById("btnProfilerClose");
    var btnRecordHuman = document.getElementById("btnProfRecordHuman");
    var btnProfileDemo = document.getElementById("btnProfProfileDemo");
    var btnTrain = document.getElementById("btnProfTrain");
    var btnReset = document.getElementById("btnProfReset");
    var btnExport = document.getElementById("btnProfExport");
    var btnTabCompare = document.getElementById("btnProfTabCompare");
    var btnTabSessions = document.getElementById("btnProfTabSessions");
    var btnTabBrain = document.getElementById("btnProfTabBrain");
    var btnTitleProfiler = document.getElementById("btnTitleProfiler");

    var sessions = readJsonStorage(SESSIONS_KEY, []);
    if (!Array.isArray(sessions)) sessions = [];
    var demoProfile = readJsonStorage(PROFILE_KEY, gp ? gp.cloneProfile(gp.DEFAULT_HUMAN_PROFILE) : null);
    var activeTab = "compare";
    var explicitHudActive = false;
    var hudAccum = 0;
    var lastDemoSavedId = "";
    var lastHumanPhase = "title";
    var statusMsg = "Record a human run, watch a Live Demo, then Train the Demo AI to match your style.";
    var serverSynced = false;

    function applyDemoProfile(prof) {
      if (!prof) return;
      demoProfile = gp ? gp.cloneProfile(prof) : prof;
      writeJsonStorage(PROFILE_KEY, demoProfile);
      if (A.engine && typeof A.engine.setDemoProfile === "function") {
        A.engine.setDemoProfile(demoProfile);
      }
    }

    if (demoProfile) applyDemoProfile(demoProfile);

    function setStatus(msg) {
      statusMsg = String(msg || "");
      if (statusEl) statusEl.textContent = statusMsg;
    }

    function persistSessionsLocal() {
      if (sessions.length > MAX_LOCAL_SESSIONS) sessions = sessions.slice(0, MAX_LOCAL_SESSIONS);
      writeJsonStorage(SESSIONS_KEY, sessions);
    }

    function upsertLocalSession(sess) {
      if (!sess || !sess.id) return;
      var found = -1;
      for (var i = 0; i < sessions.length; i += 1) {
        if (sessions[i] && sessions[i].id === sess.id) { found = i; break; }
      }
      if (found >= 0) sessions[found] = sess;
      else sessions.unshift(sess);
      persistSessionsLocal();
    }

    function syncFromServer() {
      if (typeof A.apiFetch !== "function") return;
      A.apiFetch("./api/profiler/sessions").then(function (res) {
        if (!res || !res.ok) return null;
        return res.json();
      }).then(function (data) {
        if (!data || !data.ok) return;
        serverSynced = true;
        if (Array.isArray(data.sessions) && data.sessions.length > 0) {
          sessions = data.sessions;
          persistSessionsLocal();
        }
        if (data.demoProfile) applyDemoProfile(data.demoProfile);
        if (overlay && !overlay.classList.contains("hidden")) renderModal();
      }).catch(function () { /* offline/static mirror OK */ });
    }

    function saveSession(sess) {
      if (!sess) return;
      upsertLocalSession(sess);
      if (typeof A.apiFetch === "function") {
        A.apiFetch("./api/profiler/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(sess),
        }).then(function (res) {
          if (!res || !res.ok) return null;
          return res.json();
        }).then(function (data) {
          if (data && data.ok && Array.isArray(data.sessions)) {
            serverSynced = true;
            sessions = data.sessions;
            persistSessionsLocal();
          }
        }).catch(function () { /* keep local copy */ });
      }
    }

    function deleteSessionById(id) {
      sessions = sessions.filter(function (s) { return s && s.id !== id; });
      persistSessionsLocal();
      if (typeof A.apiFetch === "function") {
        A.apiFetch("./api/profiler/sessions/" + encodeURIComponent(id), { method: "DELETE" }).catch(function () {});
      }
      renderModal();
    }

    function computeComparison() {
      if (!gp) return { hasDemo: false, hasHuman: false, humanSessionCount: 0, report: null };
      var humanBase = gp.aggregateHumanBaseline(sessions);
      var latestDemo = null;
      for (var i = 0; i < sessions.length; i += 1) {
        if (sessions[i] && sessions[i].source === "demo") { latestDemo = sessions[i]; break; }
      }
      if (!latestDemo) {
        return {
          hasDemo: false,
          hasHuman: !humanBase.isDefault,
          humanSessionCount: humanBase.sessionCount,
          humanDurationSec: humanBase.totalDurationSec,
          latestDemo: null,
          report: null,
        };
      }
      return {
        hasDemo: true,
        hasHuman: !humanBase.isDefault,
        humanSessionCount: humanBase.sessionCount,
        humanDurationSec: humanBase.totalDurationSec,
        latestDemo: latestDemo,
        report: gp.compareProfiles(humanBase.summary, latestDemo.summary),
      };
    }

    function trainNow() {
      if (!gp) return null;
      var humanPool = sessions.filter(function (s) { return s && s.source === "human" && s.includeInTraining !== false; });
      if (!humanPool.length) {
        setStatus("Record at least 1 human run first so the Live Demo can learn your style.");
        return null;
      }
      var trained = gp.trainDemoProfile(humanPool);
      applyDemoProfile(trained);
      setStatus("Trained Live Demo AI from " + trained.trainedFromCount + " human run(s) (" + trained.trainedDurationSec + "s).");
      if (typeof A.apiFetch === "function") {
        A.apiFetch("./api/profiler/train", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionIds: humanPool.map(function (s) { return s.id; }) }),
        }).catch(function () {});
      }
      renderModal();
      return trained;
    }

    function resetProfile() {
      if (!gp) return;
      applyDemoProfile(gp.DEFAULT_HUMAN_PROFILE);
      setStatus("Reset Live Demo AI to built-in human-like baseline.");
      if (typeof A.apiFetch === "function") {
        A.apiFetch("./api/profiler/train", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reset: true }),
        }).catch(function () {});
      }
      renderModal();
    }

    function exportJson() {
      var cmp = computeComparison();
      var payload = {
        exportedAt: new Date().toISOString(),
        serverSynced: serverSynced,
        demoProfile: demoProfile,
        comparison: cmp.report,
        sessions: sessions,
      };
      var text = JSON.stringify(payload, null, 2);
      try {
        var blob = new Blob([text], { type: "application/json" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "blink-gameplay-profiles.json";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        setStatus("Exported blink-gameplay-profiles.json (" + sessions.length + " sessions).");
      } catch (e) {
        setStatus("Export failed on this browser.");
      }
    }

    function setTab(name) {
      activeTab = name;
      if (btnTabCompare) btnTabCompare.classList.toggle("bb-preset-active", name === "compare");
      if (btnTabSessions) btnTabSessions.classList.toggle("bb-preset-active", name === "sessions");
      if (btnTabBrain) btnTabBrain.classList.toggle("bb-preset-active", name === "brain");
      renderModal();
    }

    function renderCompareTab(cmp) {
      if (!bodyEl) return;
      if (!cmp.hasDemo || !cmp.report) {
        var emptySec = A.el("div", { className: "bb-prof-section" });
        emptySec.appendChild(A.el("p", { className: "bb-prof-sec-title", textContent: "Human vs Live Demo Comparison" }));
        emptySec.appendChild(A.el("p", { className: "bb-prof-status", textContent: cmp.hasHuman ? "You have " + cmp.humanSessionCount + " human run(s). Click PROFILE LIVE DEMO to benchmark the AI against your play!" : "No demo or human sessions yet. Click RECORD HUMAN RUN or PROFILE LIVE DEMO to start." }));
        bodyEl.appendChild(emptySec);
        return;
      }
      var rep = cmp.report;
      var diffSec = A.el("div", { className: "bb-prof-section" });
      diffSec.appendChild(A.el("p", { className: "bb-prof-sec-title", textContent: "Human vs Demo Breakdown (" + (cmp.hasHuman ? cmp.humanSessionCount + " human run(s)" : "Default Baseline") + ")" }));
      var tbl = A.el("div", { className: "bb-prof-diff-table" });
      var hdr = A.el("div", { className: "bb-prof-diff-row bb-prof-diff-hdr" });
      hdr.appendChild(A.el("span", { textContent: "Metric" }));
      hdr.appendChild(A.el("span", { textContent: "Human" }));
      hdr.appendChild(A.el("span", { textContent: "Demo" }));
      hdr.appendChild(A.el("span", { textContent: "Gap" }));
      hdr.appendChild(A.el("span", { textContent: "Status" }));
      tbl.appendChild(hdr);
      for (var i = 0; i < rep.diffs.length; i += 1) {
        var d = rep.diffs[i];
        var row = A.el("div", { className: "bb-prof-diff-row" });
        row.appendChild(A.el("span", { textContent: d.label }));
        row.appendChild(A.el("span", { textContent: fmtMetric(d.humanVal, d.unit, d.pct) }));
        row.appendChild(A.el("span", { textContent: fmtMetric(d.demoVal, d.unit, d.pct) }));
        var track = A.el("div", { className: "bb-prof-bar-track" });
        var fillCls = "bb-prof-bar-fill " + (d.verdict === "match" ? "bb-prof-bar-match" : (d.gapScore >= 60 ? "bb-prof-bar-bad" : "bb-prof-bar-warn"));
        var fill = A.el("div", { className: fillCls });
        fill.setAttribute("data-gap", String(d.gapScore));
        fill.style.width = Math.max(8, Math.min(100, d.gapScore)) + "%";
        track.appendChild(fill);
        row.appendChild(track);
        var tagCls = "bb-prof-tag " + (d.verdict === "match" ? "bb-prof-tag-match" : (d.verdict === "high" ? "bb-prof-tag-high" : "bb-prof-tag-low"));
        row.appendChild(A.el("span", { className: tagCls, textContent: d.verdict === "match" ? "MATCH" : d.verdict.toUpperCase() }));
        tbl.appendChild(row);
      }
      diffSec.appendChild(tbl);
      bodyEl.appendChild(diffSec);

      var fixSec = A.el("div", { className: "bb-prof-section" });
      fixSec.appendChild(A.el("p", { className: "bb-prof-sec-title", textContent: "Top Human-Likeness Improvements" }));
      if (rep.topFixes.length) {
        var ul = A.el("ul", { className: "bb-prof-fix-list" });
        for (var fi = 0; fi < rep.topFixes.length; fi += 1) {
          ul.appendChild(A.el("li", { textContent: rep.topFixes[fi] }));
        }
        fixSec.appendChild(ul);
      } else {
        fixSec.appendChild(A.el("p", { className: "bb-prof-status", textContent: "All tracked metrics are well-aligned with human play!" }));
      }
      bodyEl.appendChild(fixSec);

      var anomSec = A.el("div", { className: "bb-prof-section" });
      var anoms = (cmp.latestDemo && Array.isArray(cmp.latestDemo.anomalies)) ? cmp.latestDemo.anomalies : [];
      anomSec.appendChild(A.el("p", { className: "bb-prof-sec-title", textContent: "Detected Demo Anomalies (" + anoms.length + ")" }));
      if (anoms.length) {
        var aList = A.el("div", { className: "bb-prof-anomaly-list" });
        var cap = Math.min(20, anoms.length);
        for (var ai = 0; ai < cap; ai += 1) {
          var an = anoms[ai];
          aList.appendChild(A.el("div", { className: "bb-prof-anomaly-item", textContent: "[" + an.t + "s] " + an.kind + " — " + an.detail }));
        }
        anomSec.appendChild(aList);
      } else {
        anomSec.appendChild(A.el("p", { className: "bb-prof-status", textContent: "Zero robotic snaps, zero-ms QTEs, wall snags, or jitter spikes detected!" }));
      }
      bodyEl.appendChild(anomSec);
    }

    function renderSessionsTab() {
      if (!bodyEl) return;
      var sec = A.el("div", { className: "bb-prof-section" });
      sec.appendChild(A.el("p", { className: "bb-prof-sec-title", textContent: "Saved Sessions (" + sessions.length + ")" }));
      if (!sessions.length) {
        sec.appendChild(A.el("p", { className: "bb-prof-status", textContent: "No sessions recorded yet." }));
        bodyEl.appendChild(sec);
        return;
      }
      var list = A.el("div", { className: "bb-prof-session-list" });
      for (var i = 0; i < sessions.length; i += 1) {
        (function (s) {
          var card = A.el("div", { className: "bb-prof-session-card" });
          var meta = A.el("div", { className: "bb-prof-session-meta" });
          var nm = A.el("span", { className: "bb-prof-session-name" });
          nm.appendChild(A.el("span", { className: s.source === "human" ? "bb-prof-src-human" : "bb-prof-src-demo", textContent: s.source === "human" ? "[HUMAN] " : "[DEMO] " }));
          nm.appendChild(document.createTextNode(s.label || s.id));
          meta.appendChild(nm);
          var sm = s.summary || {};
          meta.appendChild(A.el("span", { className: "bb-prof-session-sub", textContent: Math.round(sm.durationSec || 0) + "s | " + (s.heroId || "marcy") + " | K:" + (sm.kills || 0) + " R:" + (sm.roomsCleared || 0) + " | Dist:" + Math.round(sm.medianCombatDist || 0) + "px | Anom:" + (sm.anomalyCount || 0) }));
          card.appendChild(meta);
          var btns = A.el("div", { className: "bb-prof-session-btns" });
          if (s.source === "human") {
            var btnInc = A.el("button", { type: "button", className: "bb-mini-btn", "aria-label": "Toggle session in training", textContent: s.includeInTraining !== false ? "TRAIN: ON" : "TRAIN: OFF" });
            btnInc.addEventListener("click", function () {
              s.includeInTraining = s.includeInTraining === false;
              persistSessionsLocal();
              renderModal();
            });
            btns.appendChild(btnInc);
          }
          var btnDel = A.el("button", { type: "button", className: "bb-mini-btn bb-mini-warn", "aria-label": "Delete session", textContent: "DEL" });
          btnDel.addEventListener("click", function () { deleteSessionById(s.id); });
          btns.appendChild(btnDel);
          card.appendChild(btns);
          list.appendChild(card);
        })(sessions[i]);
      }
      sec.appendChild(list);
      bodyEl.appendChild(sec);
    }

    function renderBrainTab() {
      if (!bodyEl) return;
      var sec = A.el("div", { className: "bb-prof-section" });
      var p = (demoProfile && demoProfile.params) || {};
      var srcText = demoProfile && demoProfile.source === "trained-from-human"
        ? "Trained from " + demoProfile.trainedFromCount + " human run(s) (" + demoProfile.trainedDurationSec + "s)"
        : "Built-in Human Baseline (record a human run and click Train!)";
      sec.appendChild(A.el("p", { className: "bb-prof-sec-title", textContent: "Active Demo AI Brain — " + srcText }));
      var grid = A.el("div", { className: "bb-prof-param-grid" });
      var items = [
        ["Reaction Delay", Math.round((p.reactionDelaySec || 0.27) * 1000) + "ms"],
        ["Aim Turn Speed", Math.round(p.aimSlewDegS || 480) + "°/s"],
        ["Aim Variance", (p.aimJitterDeg || 4.5) + "°"],
        ["Combat Spacing", Math.round(p.preferredDistMin || 88) + "-" + Math.round(p.preferredDistMax || 215) + "px"],
        ["Slash Combo Len", (p.slashComboTarget || 2.4) + " hits"],
        ["Slash Cadence", Math.round((p.slashCadenceSec || 0.24) * 1000) + "ms"],
        ["Blink Hold Range", Math.round((p.blinkHoldMinSec || 0.14) * 1000) + "-" + Math.round((p.blinkHoldMaxSec || 0.42) * 1000) + "ms"],
        ["Blink Aggression", Math.round((p.blinkAggression || 0.48) * 100) + "%"],
        ["Strafe Flip", (p.strafeFlipMinSec || 1.1) + "-" + (p.strafeFlipMaxSec || 2.6) + "s"],
        ["Dodge Commit", Math.round((p.dodgeCommitSec || 0.34) * 1000) + "ms @ " + Math.round(p.dodgeOnsetPx || 145) + "px"],
        ["Flask Threshold", Math.round((p.flaskHpThreshold || 0.48) * 100) + "% HP"],
        ["Menu Pace", Math.round((p.menuStepSec || 0.95) * 1000) + "ms/step"],
      ];
      for (var i = 0; i < items.length; i += 1) {
        var card = A.el("div", { className: "bb-prof-param-card" });
        card.appendChild(A.el("span", { className: "bb-prof-param-lbl", textContent: items[i][0] }));
        card.appendChild(A.el("span", { className: "bb-prof-param-val", textContent: items[i][1] }));
        grid.appendChild(card);
      }
      sec.appendChild(grid);
      bodyEl.appendChild(sec);
    }

    function renderModal() {
      if (!overlay || !bodyEl) return;
      var cmp = computeComparison();
      if (scoreBadge) {
        scoreBadge.className = "bb-prof-score-badge";
        if (cmp.report) {
          var sc = cmp.report.humanLikenessScore;
          scoreBadge.textContent = "HUMAN SCORE: " + sc + " / 100";
          scoreBadge.classList.add(sc >= 75 ? "bb-prof-score-good" : (sc >= 50 ? "bb-prof-score-warn" : "bb-prof-score-bad"));
        } else {
          scoreBadge.textContent = "HUMAN SCORE: -- / 100";
        }
      }
      if (statusEl) statusEl.textContent = statusMsg;
      A.clearEl(bodyEl);
      if (activeTab === "compare") renderCompareTab(cmp);
      else if (activeTab === "sessions") renderSessionsTab();
      else renderBrainTab();
    }

    function openModal() {
      if (!overlay) return;
      if (A.closeTitleSubmenu) A.closeTitleSubmenu();
      overlay.classList.remove("hidden");
      syncFromServer();
      renderModal();
    }

    function closeModal() {
      if (!overlay) return false;
      var wasOpen = !overlay.classList.contains("hidden");
      overlay.classList.add("hidden");
      return wasOpen;
    }

    function startHumanRecordingRun() {
      closeModal();
      explicitHudActive = true;
      if (A.engine && A.engine.startRun) {
        if (A.engine.isProfiling && A.engine.isProfiling()) A.engine.stopProfiling();
        A.engine.startRun({ instantBoss: false });
        if (A.engine.startProfiling) {
          A.engine.startProfiling({ source: "human", inputMode: detectHumanInput(A), label: "Human Run #" + (sessions.filter(function (s) { return s.source === "human"; }).length + 1) });
        }
        if (A.syncPhaseOverlays) A.syncPhaseOverlays();
      }
      setStatus("Recording live human gameplay...");
    }

    function startDemoProfilingRun() {
      closeModal();
      explicitHudActive = true;
      if (A.engine && A.engine.startDemo) {
        A.engine.startDemo(A.engine.state.demoRunIdx || 0);
        if (A.syncPhaseOverlays) A.syncPhaseOverlays();
      }
      setStatus("Profiling Live Demo AI...");
    }

    function stopAndOpenCompare() {
      explicitHudActive = false;
      if (liveHud) liveHud.classList.add("hidden");
      if (A.engine && A.engine.isProfiling && A.engine.isProfiling()) {
        var snap = A.engine.getProfilerSnapshot ? A.engine.getProfilerSnapshot() : null;
        if (snap && snap.source === "demo" && A.engine.stopDemo) {
          A.engine.stopDemo();
        } else {
          var done = A.engine.stopProfiling();
          if (done && done.summary && done.summary.durationSec >= 1) saveSession(done);
        }
      }
      if (A.syncPhaseOverlays) A.syncPhaseOverlays();
      activeTab = "compare";
      openModal();
    }

    function onTick(dt) {
      if (!A.engine || !A.engine.state) return;
      var g = A.engine.state;
      // Auto-capture finalized demo sessions
      if (A.engine.getLastDemoSession) {
        var ds = A.engine.getLastDemoSession();
        if (ds && ds.id && ds.id !== lastDemoSavedId && ds.summary && ds.summary.durationSec >= 2) {
          lastDemoSavedId = ds.id;
          saveSession(ds);
        }
      }
      // Auto-record human gameplay sessions quietly when playing
      if (!g.demoMode && g.phase === "playing" && (g.roomCount || 0) > 0) {
        if (A.engine.isProfiling && !A.engine.isProfiling() && A.engine.startProfiling) {
          A.engine.startProfiling({ source: "human", inputMode: detectHumanInput(A), label: "Human Run" });
        }
      } else if (!g.demoMode && lastHumanPhase === "playing" && (g.phase === "gameover" || g.phase === "victory" || g.phase === "title")) {
        if (A.engine.isProfiling && A.engine.isProfiling()) {
          var cur = A.engine.getProfilerSnapshot ? A.engine.getProfilerSnapshot() : null;
          if (cur && cur.source === "human") {
            var hs = A.engine.stopProfiling();
            if (hs && hs.summary && hs.summary.durationSec >= 8) saveSession(hs);
            if (explicitHudActive) {
              explicitHudActive = false;
              if (liveHud) liveHud.classList.add("hidden");
              openModal();
            }
          }
        }
      }
      lastHumanPhase = g.phase;

      // Update live REC pill only when user explicitly launched recording/demo profiling
      if (explicitHudActive && liveHud && liveText && A.engine.isProfiling && A.engine.isProfiling()) {
        hudAccum += dt;
        if (hudAccum >= 0.25) {
          hudAccum = 0;
          var sn = A.engine.getProfilerSnapshot();
          var isDemo = sn.source === "demo";
          liveHud.classList.remove("hidden");
          liveHud.classList.toggle("bb-prof-live-demo", isDemo);
          liveText.textContent = (isDemo ? "DEMO " : "REC ") + sn.durationSec.toFixed(1) + "s | S:" + sn.slashCount + " B:" + sn.blinkCount + (sn.combatDist !== null ? " | " + sn.combatDist + "px" : "") + " | Anom:" + sn.anomalyCount;
        }
      } else if (liveHud && (!explicitHudActive || !A.engine.isProfiling || !A.engine.isProfiling())) {
        liveHud.classList.add("hidden");
      }
    }

    if (btnClose) btnClose.addEventListener("click", closeModal);
    if (btnRecordHuman) btnRecordHuman.addEventListener("click", startHumanRecordingRun);
    if (btnProfileDemo) btnProfileDemo.addEventListener("click", startDemoProfilingRun);
    if (btnTrain) btnTrain.addEventListener("click", trainNow);
    if (btnReset) btnReset.addEventListener("click", resetProfile);
    if (btnExport) btnExport.addEventListener("click", exportJson);
    if (btnLiveStop) btnLiveStop.addEventListener("click", stopAndOpenCompare);
    if (btnTabCompare) btnTabCompare.addEventListener("click", function () { setTab("compare"); });
    if (btnTabSessions) btnTabSessions.addEventListener("click", function () { setTab("sessions"); });
    if (btnTabBrain) btnTabBrain.addEventListener("click", function () { setTab("brain"); });
    if (btnTitleProfiler) btnTitleProfiler.addEventListener("click", function () { if (A.audio && A.audio.unlock) A.audio.unlock(); openModal(); });
    if (overlay) {
      overlay.addEventListener("click", function (ev) { if (ev.target === overlay) closeModal(); });
    }

    A.openProfilerModal = openModal;
    A.closeProfilerModal = closeModal;
    A.profiler = {
      open: openModal,
      close: closeModal,
      onTick: onTick,
      trainNow: trainNow,
      resetProfile: resetProfile,
      exportJson: exportJson,
      getSessions: function () { return sessions.slice(); },
      getDemoProfile: function () { return demoProfile; },
      getComparison: computeComparison,
    };

    syncFromServer();
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
