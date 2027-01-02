(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.profilerMath = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var DEFAULT_HUMAN_PROFILE = {
    version: 1,
    source: "default-human-baseline",
    trainedFromCount: 0,
    trainedDurationSec: 0,
    updatedAt: null,
    params: {
      reactionDelaySec: 0.27,
      aimSlewDegS: 480,
      aimJitterDeg: 4.5,
      preferredDistMin: 88,
      preferredDistMax: 215,
      moveSmoothK: 10.5,
      commitMinSec: 0.28,
      commitMaxSec: 0.72,
      microPauseChance: 0.14,
      microPauseDurSec: 0.24,
      strafeFlipMinSec: 1.1,
      strafeFlipMaxSec: 2.6,
      slashComboTarget: 2.4,
      slashCadenceSec: 0.24,
      blinkHoldMinSec: 0.14,
      blinkHoldMaxSec: 0.42,
      blinkAggression: 0.48,
      dodgeOnsetPx: 145,
      dodgeCommitSec: 0.34,
      jumpFrequency: 0.18,
      shockwaveMarginPx: 64,
      flaskHpThreshold: 0.48,
      lootCollectChance: 0.85,
      crateSmashChance: 0.65,
      postClearPauseSec: 0.32,
      menuStepSec: 0.95
    }
  };

  var PARAM_BOUNDS = {
    reactionDelaySec: [0.16, 0.45],
    aimSlewDegS: [240, 820],
    aimJitterDeg: [1.2, 10.0],
    preferredDistMin: [62, 160],
    preferredDistMax: [145, 320],
    moveSmoothK: [5.0, 22.0],
    commitMinSec: [0.14, 0.65],
    commitMaxSec: [0.35, 1.4],
    microPauseChance: [0.02, 0.35],
    microPauseDurSec: [0.12, 0.55],
    strafeFlipMinSec: [0.6, 2.2],
    strafeFlipMaxSec: [1.2, 4.2],
    slashComboTarget: [1.5, 3.0],
    slashCadenceSec: [0.16, 0.42],
    blinkHoldMinSec: [0.10, 0.35],
    blinkHoldMaxSec: [0.24, 0.65],
    blinkAggression: [0.15, 0.88],
    dodgeOnsetPx: [95, 220],
    dodgeCommitSec: [0.18, 0.60],
    jumpFrequency: [0.04, 0.48],
    shockwaveMarginPx: [35, 115],
    flaskHpThreshold: [0.30, 0.68],
    lootCollectChance: [0.25, 1.0],
    crateSmashChance: [0.1, 1.0],
    postClearPauseSec: [0.08, 0.85],
    menuStepSec: [0.55, 1.55]
  };

  function clampNum(v, lo, hi, fallback) {
    var n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return n < lo ? lo : (n > hi ? hi : n);
  }

  function roundTo(v, digits) {
    var p = Math.pow(10, digits || 2);
    return Math.round((Number(v) || 0) * p) / p;
  }

  function wrapAngle(a) {
    var PI = Math.PI;
    while (a > PI) a -= PI * 2;
    while (a < -PI) a += PI * 2;
    return a;
  }

  function pushCapped(arr, item, maxLen) {
    if (arr.length >= maxLen) arr.shift();
    arr.push(item);
  }

  function avg(arr, fallback) {
    if (!arr || !arr.length) return fallback;
    var sum = 0;
    for (var i = 0; i < arr.length; i += 1) sum += arr[i];
    return sum / arr.length;
  }

  function percentile(arr, p, fallback) {
    if (!arr || !arr.length) return fallback;
    var copy = arr.slice().sort(function (a, b) { return a - b; });
    var idx = (copy.length - 1) * clampNum(p, 0, 1, 0.5);
    var lo = Math.floor(idx);
    var hi = Math.ceil(idx);
    if (lo === hi) return copy[lo];
    return copy[lo] + (copy[hi] - copy[lo]) * (idx - lo);
  }

  function clampProfileParams(inputParams) {
    var base = DEFAULT_HUMAN_PROFILE.params;
    var src = inputParams && typeof inputParams === "object" ? inputParams : {};
    var out = {};
    var keys = Object.keys(base);
    for (var i = 0; i < keys.length; i += 1) {
      var k = keys[i];
      var b = PARAM_BOUNDS[k];
      out[k] = roundTo(clampNum(src[k], b[0], b[1], base[k]), 3);
    }
    if (out.preferredDistMax < out.preferredDistMin + 40) {
      out.preferredDistMax = Math.min(PARAM_BOUNDS.preferredDistMax[1], out.preferredDistMin + 55);
    }
    if (out.commitMaxSec < out.commitMinSec + 0.14) {
      out.commitMaxSec = Math.min(PARAM_BOUNDS.commitMaxSec[1], out.commitMinSec + 0.22);
    }
    if (out.strafeFlipMaxSec < out.strafeFlipMinSec + 0.4) {
      out.strafeFlipMaxSec = Math.min(PARAM_BOUNDS.strafeFlipMaxSec[1], out.strafeFlipMinSec + 0.6);
    }
    if (out.blinkHoldMaxSec < out.blinkHoldMinSec + 0.08) {
      out.blinkHoldMaxSec = Math.min(PARAM_BOUNDS.blinkHoldMaxSec[1], out.blinkHoldMinSec + 0.12);
    }
    return out;
  }

  function cloneProfile(prof) {
    var p = prof && typeof prof === "object" ? prof : DEFAULT_HUMAN_PROFILE;
    return {
      version: 1,
      source: String(p.source || DEFAULT_HUMAN_PROFILE.source),
      trainedFromCount: Math.max(0, Math.round(Number(p.trainedFromCount) || 0)),
      trainedDurationSec: roundTo(Math.max(0, Number(p.trainedDurationSec) || 0), 1),
      updatedAt: p.updatedAt || null,
      params: clampProfileParams(p.params)
    };
  }

  function defaultSummaryFromProfile(prof) {
    var p = cloneProfile(prof).params;
    return {
      durationSec: 60,
      moveDutyCycle: 0.78,
      avgBurstSec: roundTo((p.commitMinSec + p.commitMaxSec) * 0.5, 2),
      avgPauseSec: roundTo(p.microPauseDurSec, 2),
      cardinalSnapPct: 0.28,
      avgAimSlewDegS: roundTo(p.aimSlewDegS, 1),
      medianCombatDist: roundTo((p.preferredDistMin + p.preferredDistMax) * 0.5, 1),
      p25CombatDist: roundTo(p.preferredDistMin, 1),
      p75CombatDist: roundTo(p.preferredDistMax, 1),
      avgAimErrorDeg: roundTo(p.aimJitterDeg * 1.4, 1),
      slashCount: 16,
      blinkCount: 8,
      jumpCount: 5,
      slashPerMin: 16,
      blinkPerMin: roundTo(16 * p.blinkAggression, 1),
      blinkToSlashRatio: roundTo(p.blinkAggression, 2),
      avgSlashComboLen: roundTo(p.slashComboTarget, 2),
      avgSlashIntervalMs: roundTo(p.slashCadenceSec * 1000, 0),
      avgBlinkHoldMs: roundTo((p.blinkHoldMinSec + p.blinkHoldMaxSec) * 500, 0),
      avgQteReactionMs: roundTo(p.reactionDelaySec * 1000, 0),
      avgDodgeOnsetPx: roundTo(p.dodgeOnsetPx, 1),
      strafeFlipSec: roundTo((p.strafeFlipMinSec + p.strafeFlipMaxSec) * 0.5, 2),
      airTimePct: 0.14,
      avgFlaskHpRatio: roundTo(p.flaskHpThreshold, 2),
      menuStepMs: roundTo(p.menuStepSec * 1000, 0),
      kills: 4,
      roomsCleared: 1,
      damageTaken: 24,
      cratesSmashed: 2,
      groundLootPicked: 1,
      anomalyCount: 0,
      anomaliesByKind: {},
      jitterEventsPerMin: 0,
      snagEventsPerMin: 0,
      aimSnapCount: 0,
      zeroMsQteCount: 0,
      skyBounceCount: 0
    };
  }

  function summarizeRecording(rec) {
    if (!rec) return defaultSummaryFromProfile(DEFAULT_HUMAN_PROFILE);
    if (rec.summary && !rec._samples) return rec.summary;
    var s = rec._samples || rec;
    var dur = Math.max(0.5, Number(rec.durationSec) || 0);
    var perMin = 60 / dur;
    var moveTotal = (s.movingSec || 0) + (s.pausedSec || 0);
    var slashCnt = Number(rec.slashCount) || 0;
    var blinkCnt = Number(rec.blinkCount) || 0;
    var byKind = {};
    var anoms = Array.isArray(rec.anomalies) ? rec.anomalies : [];
    for (var i = 0; i < anoms.length; i += 1) {
      var k = anoms[i] && anoms[i].kind ? String(anoms[i].kind) : "unknown";
      byKind[k] = (byKind[k] || 0) + 1;
    }
    var def = defaultSummaryFromProfile(DEFAULT_HUMAN_PROFILE);
    return {
      durationSec: roundTo(dur, 2),
      moveDutyCycle: roundTo(moveTotal > 0 ? (s.movingSec / moveTotal) : 0, 3),
      avgBurstSec: roundTo(avg(s.burstDurs, def.avgBurstSec), 2),
      avgPauseSec: roundTo(avg(s.pauseDurs, def.avgPauseSec), 2),
      cardinalSnapPct: roundTo(s.moveTicks > 0 ? ((s.cardinalTicks || 0) / s.moveTicks) : 0, 3),
      avgAimSlewDegS: roundTo(avg(s.aimSlews, def.avgAimSlewDegS), 1),
      medianCombatDist: roundTo(percentile(s.combatDists, 0.5, def.medianCombatDist), 1),
      p25CombatDist: roundTo(percentile(s.combatDists, 0.25, def.p25CombatDist), 1),
      p75CombatDist: roundTo(percentile(s.combatDists, 0.75, def.p75CombatDist), 1),
      avgAimErrorDeg: roundTo(avg(s.aimErrors, def.avgAimErrorDeg), 1),
      slashCount: slashCnt,
      blinkCount: blinkCnt,
      jumpCount: Number(rec.jumpCount) || 0,
      slashPerMin: roundTo(slashCnt * perMin, 1),
      blinkPerMin: roundTo(blinkCnt * perMin, 1),
      blinkToSlashRatio: roundTo(slashCnt > 0 ? (blinkCnt / slashCnt) : (blinkCnt > 0 ? 1.5 : 0), 2),
      avgSlashComboLen: roundTo(avg(s.slashBurstLengths, def.avgSlashComboLen), 2),
      avgSlashIntervalMs: roundTo(avg(s.slashIntervals, def.avgSlashIntervalMs), 0),
      avgBlinkHoldMs: roundTo(avg(s.blinkHoldMs, def.avgBlinkHoldMs), 0),
      avgQteReactionMs: roundTo(avg(s.qteReactionMs, def.avgQteReactionMs), 0),
      avgDodgeOnsetPx: roundTo(avg(s.dodgeOnsetPx, def.avgDodgeOnsetPx), 1),
      strafeFlipSec: roundTo(avg(s.strafeFlipDurs, def.strafeFlipSec), 2),
      airTimePct: roundTo(dur > 0 ? ((s.airSec || 0) / dur) : 0, 3),
      avgFlaskHpRatio: roundTo(avg(s.flaskHpRatios, def.avgFlaskHpRatio), 2),
      menuStepMs: roundTo(avg(s.menuStepMs, def.menuStepMs), 0),
      kills: Number(rec.kills) || 0,
      roomsCleared: Number(rec.roomsCleared) || 0,
      damageTaken: roundTo(Number(rec.damageTaken) || 0, 1),
      cratesSmashed: Number(rec.cratesSmashed) || 0,
      groundLootPicked: Number(rec.groundLootPicked) || 0,
      anomalyCount: anoms.length,
      anomaliesByKind: byKind,
      jitterEventsPerMin: roundTo((byKind.dir_jitter || 0) * perMin, 2),
      snagEventsPerMin: roundTo((byKind.wall_snag || 0) * perMin, 2),
      aimSnapCount: byKind.aim_snap || 0,
      zeroMsQteCount: byKind.zero_ms_qte || 0,
      skyBounceCount: byKind.sky_bounce || 0
    };
  }

  function aggregateHumanBaseline(sessions) {
    var list = Array.isArray(sessions) ? sessions.filter(function (x) {
      return x && x.source === "human" && x.includeInTraining !== false && x.summary;
    }) : [];
    if (!list.length) {
      return {
        isDefault: true,
        sessionCount: 0,
        totalDurationSec: 0,
        summary: defaultSummaryFromProfile(DEFAULT_HUMAN_PROFILE)
      };
    }
    var keys = [
      "moveDutyCycle", "avgBurstSec", "avgPauseSec", "cardinalSnapPct", "avgAimSlewDegS",
      "medianCombatDist", "p25CombatDist", "p75CombatDist", "avgAimErrorDeg", "slashPerMin",
      "blinkPerMin", "blinkToSlashRatio", "avgSlashComboLen", "avgSlashIntervalMs",
      "avgBlinkHoldMs", "avgQteReactionMs", "avgDodgeOnsetPx", "strafeFlipSec", "airTimePct",
      "avgFlaskHpRatio", "menuStepMs", "jitterEventsPerMin", "snagEventsPerMin"
    ];
    var totalW = 0;
    var acc = {};
    var i;
    var j;
    for (j = 0; j < keys.length; j += 1) acc[keys[j]] = 0;
    var totals = { kills: 0, roomsCleared: 0, cratesSmashed: 0, groundLootPicked: 0, anomalyCount: 0, aimSnapCount: 0, zeroMsQteCount: 0, skyBounceCount: 0 };
    for (i = 0; i < list.length; i += 1) {
      var sm = list[i].summary;
      var w = Math.max(1, Number(sm.durationSec) || 1);
      totalW += w;
      for (j = 0; j < keys.length; j += 1) {
        var k = keys[j];
        acc[k] += (Number(sm[k]) || 0) * w;
      }
      totals.kills += Number(sm.kills) || 0;
      totals.roomsCleared += Number(sm.roomsCleared) || 0;
      totals.cratesSmashed += Number(sm.cratesSmashed) || 0;
      totals.groundLootPicked += Number(sm.groundLootPicked) || 0;
      totals.anomalyCount += Number(sm.anomalyCount) || 0;
      totals.aimSnapCount += Number(sm.aimSnapCount) || 0;
      totals.zeroMsQteCount += Number(sm.zeroMsQteCount) || 0;
      totals.skyBounceCount += Number(sm.skyBounceCount) || 0;
    }
    var out = { durationSec: roundTo(totalW, 1), anomaliesByKind: {} };
    for (j = 0; j < keys.length; j += 1) {
      var mk = keys[j];
      var dec = (mk.indexOf("Pct") >= 0 || mk === "moveDutyCycle" || mk === "blinkToSlashRatio" || mk === "avgFlaskHpRatio" || mk === "airTimePct") ? 3 : 1;
      out[mk] = roundTo(acc[mk] / Math.max(1, totalW), dec);
    }
    out.kills = totals.kills;
    out.roomsCleared = totals.roomsCleared;
    out.cratesSmashed = totals.cratesSmashed;
    out.groundLootPicked = totals.groundLootPicked;
    out.anomalyCount = totals.anomalyCount;
    out.aimSnapCount = totals.aimSnapCount;
    out.zeroMsQteCount = totals.zeroMsQteCount;
    out.skyBounceCount = totals.skyBounceCount;
    return {
      isDefault: false,
      sessionCount: list.length,
      totalDurationSec: roundTo(totalW, 1),
      summary: out
    };
  }

  var COMPARE_METRICS = [
    { key: "avgQteReactionMs", label: "QTE Reaction", unit: "ms", scale: 180, fixHigh: "Speed up QTE reaction timing slightly", fixLow: "Add realistic 200-340ms QTE reaction delay" },
    { key: "avgAimSlewDegS", label: "Aim Turn Speed", unit: "°/s", scale: 360, fixHigh: "Slow aim slew rate to smooth human tracking", fixLow: "Increase aim tracking responsiveness" },
    { key: "medianCombatDist", label: "Combat Spacing", unit: "px", scale: 95, fixHigh: "Close combat spacing closer to human melee range", fixLow: "Keep more breathing room between engagements" },
    { key: "avgSlashComboLen", label: "Slash Combo Len", unit: "hits", scale: 1.0, fixHigh: "Shorten melee combo bursts slightly", fixLow: "Chain 2-3 hit melee combos before repositioning" },
    { key: "avgBlinkHoldMs", label: "Blink Aim Hold", unit: "ms", scale: 180, fixHigh: "Release aimed Blinks slightly faster", fixLow: "Hold Blink aim briefly (140-420ms) instead of instant snapping" },
    { key: "blinkToSlashRatio", label: "Blink / Slash Ratio", unit: "x", scale: 0.45, fixHigh: "Use more melee slashes and fewer Blinks", fixLow: "Use Blink Execute more proactively on exposed foes" },
    { key: "moveDutyCycle", label: "Movement Duty", unit: "%", scale: 0.25, pct: true, fixHigh: "Add brief human micro-pauses between actions", fixLow: "Reduce idle gaps during active combat" },
    { key: "strafeFlipSec", label: "Strafe Flip Rate", unit: "s", scale: 1.2, fixHigh: "Flip strafe direction slightly more dynamically", fixLow: "Commit longer to each strafe direction" },
    { key: "jitterEventsPerMin", label: "Dir Jitter", unit: "/m", scale: 3.0, fixHigh: "Smooth steering & commit dodge vectors to stop jitter", fixLow: "Steering cadence matches human smoothness" },
    { key: "snagEventsPerMin", label: "Wall Snags", unit: "/m", scale: 2.5, fixHigh: "Use whisker obstacle steering & detour recovery", fixLow: "Obstacle navigation matches human flow" },
    { key: "menuStepMs", label: "Menu Pacing", unit: "ms", scale: 550, fixHigh: "Speed up modal browsing steps slightly", fixLow: "Slow down shop/tech menu selection pacing" }
  ];

  function compareProfiles(humanSummary, demoSummary) {
    var h = humanSummary || defaultSummaryFromProfile(DEFAULT_HUMAN_PROFILE);
    var d = demoSummary || defaultSummaryFromProfile(DEFAULT_HUMAN_PROFILE);
    var diffs = [];
    var totalGap = 0;
    for (var i = 0; i < COMPARE_METRICS.length; i += 1) {
      var m = COMPARE_METRICS[i];
      var hv = Number(h[m.key]) || 0;
      var dv = Number(d[m.key]) || 0;
      var delta = dv - hv;
      var normGap = Math.min(1, Math.abs(delta) / Math.max(0.001, m.scale));
      var gapScore = Math.round(normGap * 100);
      totalGap += normGap;
      var verdict = gapScore <= 22 ? "match" : (delta > 0 ? "high" : "low");
      diffs.push({
        key: m.key, label: m.label, unit: m.unit, pct: Boolean(m.pct),
        humanVal: roundTo(hv, m.pct ? 3 : 1), demoVal: roundTo(dv, m.pct ? 3 : 1),
        delta: roundTo(delta, m.pct ? 3 : 1), gapScore: gapScore, verdict: verdict,
        fix: verdict === "match" ? "Well calibrated" : (delta > 0 ? m.fixHigh : m.fixLow)
      });
    }
    diffs.sort(function (a, b) { return b.gapScore - a.gapScore; });
    var roboticPenalty = Math.min(28, ((Number(d.aimSnapCount) || 0) * 6) + ((Number(d.zeroMsQteCount) || 0) * 9) + ((Number(d.skyBounceCount) || 0) * 5));
    var baseScore = 100 * (1 - (totalGap / COMPARE_METRICS.length) * 0.85);
    var score = Math.max(0, Math.min(100, Math.round(baseScore - roboticPenalty)));
    var topFixes = [];
    if ((Number(d.zeroMsQteCount) || 0) > 0) topFixes.push("Eliminate " + d.zeroMsQteCount + " instant 0ms QTE reaction(s) with human latency.");
    if ((Number(d.aimSnapCount) || 0) > 0) topFixes.push("Eliminate " + d.aimSnapCount + " aim snap(s) by slewing aim smoothly.");
    for (var j = 0; j < diffs.length && topFixes.length < 5; j += 1) {
      if (diffs[j].verdict !== "match") topFixes.push(diffs[j].label + ": " + diffs[j].fix);
    }
    return { humanLikenessScore: score, roboticPenalty: roboticPenalty, diffs: diffs, topFixes: topFixes, humanSummary: h, demoSummary: d };
  }

  function trainDemoProfile(humanSessions) {
    var list = Array.isArray(humanSessions) ? humanSessions.filter(function (x) {
      return x && x.source === "human" && x.includeInTraining !== false && x.summary;
    }) : [];
    var base = DEFAULT_HUMAN_PROFILE.params;
    if (!list.length) return cloneProfile(DEFAULT_HUMAN_PROFILE);
    var agg = aggregateHumanBaseline(list);
    var hs = agg.summary;
    var w = Math.min(1, agg.totalDurationSec / 45);
    var blend = function (target, fallback) { return fallback + (target - fallback) * w; };
    var medDist = clampNum(hs.medianCombatDist, 75, 280, (base.preferredDistMin + base.preferredDistMax) * 0.5);
    var spreadMin = hs.p25CombatDist > 0 ? hs.p25CombatDist : medDist - 45;
    var spreadMax = hs.p75CombatDist > 0 ? hs.p75CombatDist : medDist + 55;
    var holdMs = clampNum(hs.avgBlinkHoldMs, 110, 580, 280);
    var strafeS = clampNum(hs.strafeFlipSec, 0.7, 3.6, 1.85);
    var trained = {
      reactionDelaySec: blend(clampNum((hs.avgQteReactionMs || 270) / 1000, 0.16, 0.45, base.reactionDelaySec), base.reactionDelaySec),
      aimSlewDegS: blend(clampNum(hs.avgAimSlewDegS || base.aimSlewDegS, 240, 820, base.aimSlewDegS), base.aimSlewDegS),
      aimJitterDeg: blend(clampNum((hs.avgAimErrorDeg || 6) * 0.65, 1.2, 10.0, base.aimJitterDeg), base.aimJitterDeg),
      preferredDistMin: blend(spreadMin, base.preferredDistMin),
      preferredDistMax: blend(Math.max(spreadMin + 55, spreadMax), base.preferredDistMax),
      moveSmoothK: base.moveSmoothK,
      commitMinSec: blend(clampNum((hs.avgBurstSec || 0.5) * 0.6, 0.16, 0.58, base.commitMinSec), base.commitMinSec),
      commitMaxSec: blend(clampNum((hs.avgBurstSec || 0.5) * 1.45, 0.42, 1.25, base.commitMaxSec), base.commitMaxSec),
      microPauseChance: blend(clampNum(1 - (hs.moveDutyCycle || 0.78), 0.03, 0.34, base.microPauseChance), base.microPauseChance),
      microPauseDurSec: blend(clampNum(hs.avgPauseSec || base.microPauseDurSec, 0.12, 0.50, base.microPauseDurSec), base.microPauseDurSec),
      strafeFlipMinSec: blend(Math.max(0.6, strafeS * 0.65), base.strafeFlipMinSec),
      strafeFlipMaxSec: blend(Math.min(4.2, strafeS * 1.38), base.strafeFlipMaxSec),
      slashComboTarget: blend(clampNum(hs.avgSlashComboLen || base.slashComboTarget, 1.5, 3.0, base.slashComboTarget), base.slashComboTarget),
      slashCadenceSec: blend(clampNum((hs.avgSlashIntervalMs || 240) / 1000, 0.16, 0.42, base.slashCadenceSec), base.slashCadenceSec),
      blinkHoldMinSec: blend(Math.max(0.10, (holdMs * 0.55) / 1000), base.blinkHoldMinSec),
      blinkHoldMaxSec: blend(Math.min(0.65, (holdMs * 1.38) / 1000), base.blinkHoldMaxSec),
      blinkAggression: blend(clampNum(hs.blinkToSlashRatio || base.blinkAggression, 0.15, 0.88, base.blinkAggression), base.blinkAggression),
      dodgeOnsetPx: blend(clampNum(hs.avgDodgeOnsetPx || base.dodgeOnsetPx, 95, 220, base.dodgeOnsetPx), base.dodgeOnsetPx),
      dodgeCommitSec: base.dodgeCommitSec,
      jumpFrequency: blend(clampNum((hs.airTimePct || 0.14) * 1.15, 0.05, 0.44, base.jumpFrequency), base.jumpFrequency),
      shockwaveMarginPx: base.shockwaveMarginPx,
      flaskHpThreshold: blend(clampNum(hs.avgFlaskHpRatio || base.flaskHpThreshold, 0.30, 0.68, base.flaskHpThreshold), base.flaskHpThreshold),
      lootCollectChance: list.some(function (s) { return (s.summary.groundLootPicked || 0) > 0; }) ? 0.9 : base.lootCollectChance,
      crateSmashChance: list.some(function (s) { return (s.summary.cratesSmashed || 0) > 0; }) ? 0.72 : base.crateSmashChance,
      postClearPauseSec: base.postClearPauseSec,
      menuStepSec: blend(clampNum((hs.menuStepMs || 950) / 1000, 0.55, 1.55, base.menuStepSec), base.menuStepSec)
    };
    return {
      version: 1,
      source: "trained-from-human",
      trainedFromCount: agg.sessionCount,
      trainedDurationSec: agg.totalDurationSec,
      updatedAt: new Date().toISOString(),
      params: clampProfileParams(trained)
    };
  }

  return {
    DEFAULT_HUMAN_PROFILE: DEFAULT_HUMAN_PROFILE,
    PARAM_BOUNDS: PARAM_BOUNDS,
    clampNum: clampNum,
    roundTo: roundTo,
    wrapAngle: wrapAngle,
    pushCapped: pushCapped,
    clampProfileParams: clampProfileParams,
    cloneProfile: cloneProfile,
    defaultSummaryFromProfile: defaultSummaryFromProfile,
    summarizeRecording: summarizeRecording,
    aggregateHumanBaseline: aggregateHumanBaseline,
    compareProfiles: compareProfiles,
    trainDemoProfile: trainDemoProfile
  };
});
