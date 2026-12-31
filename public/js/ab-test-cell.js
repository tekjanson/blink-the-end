(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachAbTestCell = function attachAbTestCell(A) {
    const content = A.content || {};
    const P = root.BlinkClient.createAbTestPresets(content);
    const { ROOM_W, ROOM_H, SPEED_STEPS, FOE_PRESETS, ACTION_MODES, ACTION_B_MODES, variants } = P;
    const FIXED_DT = content.FIXED_DT || 1 / 60;
    const HEROES = content.HEROES || [{ name: "Marcy", speed: 344 }];
    const ZOOM_STEPS = [1.0, 1.5, 2.0, 3.0, 4.0];
    const clamp = (v, lo, hi) => (v < lo ? lo : (v > hi ? hi : v));

    const state = {
      active: false, returnPhase: "title", expIdx: -1,
      variantAIdx: 0, variantBIdx: 1, actionAIdx: 0, actionBIdx: 0,
      foeIdx: 0, speedIdx: 0, viewMode: "mirror",
      curtainFrac: 0.5, zoom: 1.0, panX: 0, panY: 0,
      paused: false, scrubbing: false, t: 0,
      walkPhaseA: 0, walkPhaseB: 0, beatLabelA: "IDLE", beatLabelB: "IDLE",
      draggingCurtain: false, draggingPan: false,
      panStartX: 0, panStartY: 0, panOrigX: 0, panOrigY: 0,
      pinchDist0: 0, pinchZoom0: 1, lastTapMs: 0,
      savedPaperRim: false, lastPillA: null, lastPillB: null,
    };

    const byId = (id) => variants.find((v) => v.id === id) || variants[0];
    const experiments = [
      {
        id: "sat-noon-vs-now", label: "SAT NOON VS NOW", labelA: "A · SAT NOON (v3.0.2)", labelB: "B · STANDARD",
        applyA: (c) => byId("sat-noon").apply(c),
        applyB: (c) => byId("standard").apply(c),
        restore: restoreAll,
      },
      {
        id: "standard-baseline", label: "STANDARD", labelA: "A · STANDARD", labelB: "B · STANDARD",
        applyA: (c) => byId("standard").apply(c),
        applyB: (c) => byId("standard").apply(c),
        restore: restoreAll,
      },
      {
        id: "paper-rim", label: "PAPER RIM", labelA: "A · STANDARD", labelB: "B · STANDARD + RIM",
        applyA: (c) => byId("standard").apply(c),
        applyB: (c) => byId("standard-rim").apply(c),
        restore: restoreAll,
      },
    ];

    function restoreAll(ctxA) {
      ctxA.paperRimEnabled = state.savedPaperRim;
      ctxA._abRenderEra = ""; ctxA._abViewMode = "";
      ctxA._abCamZoom = 1; ctxA._abCamPanX = 0; ctxA._abCamPanY = 0; ctxA._abScrubbing = false;
      for (let i = 0; i < variants.length; i += 1) if (variants[i].restore) variants[i].restore(ctxA);
    }

    const curVarA = () => variants[((state.variantAIdx % variants.length) + variants.length) % variants.length];
    const curVarB = () => variants[((state.variantBIdx % variants.length) + variants.length) % variants.length];
    const curActA = () => ACTION_MODES[state.actionAIdx % ACTION_MODES.length];
    const curActB = () => ACTION_B_MODES[state.actionBIdx % ACTION_B_MODES.length];
    const curFoe = () => FOE_PRESETS[state.foeIdx % FOE_PRESETS.length];
    const curSpeed = () => SPEED_STEPS[state.speedIdx % SPEED_STEPS.length];
    const curExp = () => (state.expIdx >= 0 ? experiments[state.expIdx % experiments.length] : null);
    const getLoopDur = () => Math.max(
      P.getActionLoopDur(curActA().id),
      curActB().id === "sync" ? 0 : P.getActionLoopDur(curActB().id)
    );

    function registerExperiment(def) {
      if (!def || !def.id || typeof def.applyA !== "function" || typeof def.applyB !== "function") return false;
      const entry = {
        id: String(def.id), label: String(def.label || def.id).toUpperCase(),
        labelA: String(def.labelA || "A"), labelB: String(def.labelB || "B"),
        applyA: def.applyA, applyB: def.applyB,
        restore: typeof def.restore === "function" ? def.restore : restoreAll,
      };
      const idx = experiments.findIndex((x) => x.id === entry.id);
      if (idx >= 0) experiments[idx] = entry; else experiments.push(entry);
      syncHud();
      return true;
    }

    function listExperiments() {
      return experiments.map((x) => ({ id: x.id, label: x.label, labelA: x.labelA, labelB: x.labelB }));
    }

    function registerVariant(def) {
      const ok = P.registerVariant(def);
      if (ok) syncHud();
      return ok;
    }

    const getEl = (id) => (typeof document !== "undefined" ? document.getElementById(id) : null);
    const shortHeroName = (h) => {
      const m = String((h && h.name) || "Marcy").match(/\(([^)]+)\)/);
      return (m ? m[1] : String((h && h.name) || "Marcy")).toUpperCase();
    };
    const fmtZoom = (z) => (Math.abs(z - Math.round(z)) < 0.05 ? Math.round(z) + "x" : z.toFixed(1) + "x");

    function syncScrubber() {
      if (typeof document === "undefined") return;
      const loopDur = getLoopDur();
      const slider = getEl("abScrubSlider");
      if (slider) {
        slider.max = loopDur.toFixed(2);
        if (!state.scrubbing) slider.value = state.t.toFixed(2);
      }
      const lbl = getEl("abScrubTime");
      if (lbl) lbl.textContent = state.t.toFixed(2) + "s / " + loopDur.toFixed(1) + "s";
      const pp = getEl("btnAbPlayPause");
      if (pp) {
        pp.textContent = state.paused ? "▶" : "⏸";
        pp.classList.toggle("bb-ab-on", state.paused);
      }
    }

    function syncHud() {
      if (typeof document === "undefined") return;
      const hud = getEl("abTestCellHud");
      if (hud) hud.classList.toggle("hidden", !state.active);
      const setTxt = (id, txt, active) => {
        const b = getEl(id);
        if (!b) return;
        b.textContent = txt;
        if (typeof active === "boolean") b.classList.toggle("bb-ab-on", active);
      };
      const exp = curExp();
      const hero = (A.engine && A.engine.state && HEROES[A.engine.state.heroIdx]) || HEROES[0];
      setTxt("btnAbVarA", "A: " + (exp ? exp.labelA.replace(/^A\s*·\s*/i, "") : curVarA().label));
      setTxt("btnAbVarB", "B: " + (exp ? exp.labelB.replace(/^B\s*·\s*/i, "") : curVarB().label));
      setTxt("btnAbActA", "ACT A: " + curActA().label);
      setTxt("btnAbActB", "ACT B: " + curActB().label, curActB().id !== "sync");
      setTxt("btnAbHero", "HERO: " + shortHeroName(hero));
      setTxt("btnAbFoes", "FOES: " + curFoe().label);
      setTxt("btnAbSpeed", "SPD: " + curSpeed() + "x", curSpeed() < 1);
      setTxt("btnAbView", state.viewMode === "mirror" ? "VIEW: SPLIT" : (state.viewMode === "curtain" ? "VIEW: CURTAIN" : "VIEW: FULL"), state.viewMode !== "mirror");
      setTxt("btnAbZoom", "ZOOM: " + fmtZoom(state.zoom), Math.abs(state.zoom - 1) > 0.04);
      setTxt("btnAbResetView", "1:1", Math.abs(state.zoom - 1) > 0.04 || Math.abs(state.panX) > 2 || Math.abs(state.panY) > 2);
      syncScrubber();
    }

    function applyChoreographyAt(t) {
      if (!A.engine || !A.engine.state) return;
      const g = A.engine.state;
      const actA = curActA().id;
      const actB = curActB().id;
      if (actA === "playable") return;
      g.time = t;
      const hero = HEROES[g.heroIdx] || HEROES[0];
      const resA = P.resolveActionBeat(actA, t);
      const resB = actB === "sync" ? resA : P.resolveActionBeat(actB, t);
      state.beatLabelA = resA.beat.toUpperCase();
      state.beatLabelB = resB.beat.toUpperCase();
      state.walkPhaseA = P.walkPhaseForBeat(resA.beat, resA.bt);
      state.walkPhaseB = P.walkPhaseForBeat(resB.beat, resB.bt);
      P.stepHeroChoreography(g, hero, resA.beat, resA.bt, state.walkPhaseA);
      P.stepEnemiesChoreography(g, t);
    }

    function open(opts) {
      const o = opts || {};
      if (!A.engine || !A.engine.state) return false;
      if (!state.active) {
        state.returnPhase = A.engine.state.phase === "playing" ? "playing" : "title";
        state.savedPaperRim = Boolean(A.paperRimEnabled);
      }
      if (o.variantA) setVariantA(o.variantA);
      if (o.variantB) setVariantB(o.variantB);
      if (o.actionA) setActionA(o.actionA);
      if (o.actionB) setActionB(o.actionB);
      if (o.expId) {
        const idx = experiments.findIndex((x) => x.id === o.expId);
        if (idx >= 0) {
          state.expIdx = idx;
          applyExpVariantIndices(o.expId);
        }
      }
      if (o.viewMode === "curtain" || o.viewMode === "mirror" || o.viewMode === "full") state.viewMode = o.viewMode;
      A.titleSubmenu = "";
      A.engine.startRun({ skipCutscene: true });
      if (A.engine.setPhase) A.engine.setPhase("playing");
      if (typeof document !== "undefined" && document.body && document.body.classList) document.body.classList.add("bb-ab-active");
      const g = A.engine.state;
      g.demoMode = false; g.hp = 9999; g.maxHp = 9999; g.invuln = 9999;
      g.px = ROOM_W * 0.5; g.py = ROOM_H * 0.58; g.pz = 0; g.pvx = 0; g.pvy = 0; g.pFacing = 1; g.faceBlend = 1;
      const rm = A.engine.curRoom ? A.engine.curRoom() : null;
      if (rm) {
        if (o.expId === "vision-hd2d" && A.abVisionRoom && A.abVisionRoom.applyActiveRoomToEngine) {
          A.abVisionRoom.applyActiveRoomToEngine();
        } else {
          rm.platforms = []; rm.plats = []; rm.pillars = []; rm.crates = []; rm.barrels = []; rm.cleared = true;
        }
      }
      if (o.expId === "vision-hd2d" && A.abVisionRoom && A.abVisionRoom.preloadAll) A.abVisionRoom.preloadAll();
      state.active = true; state.t = 0; state.paused = false; state.scrubbing = false;
      state.zoom = 1.0; state.panX = 0; state.panY = 0;
      if (!A.celPlayer && root.PocketCelPlayer && root.PocketCelPlayer.createCelPlayer) {
        A.celPlayer = root.PocketCelPlayer.createCelPlayer({ baseUrl: "./assets/cel-sheets" });
      }
      if (A.celPlayer && A.celPlayer.requestSheet && !o.deferPreload) {
        ["hero-marcy", "fx-slash-arc", "fx-blink-burst"].forEach((id) => A.celPlayer.requestSheet(id));
      }
      if (A.abSatNoon && A.abSatNoon.preload) A.abSatNoon.preload();
      P.spawnFoePreset(A, curFoe().id);
      applyChoreographyAt(0);
      if (A.syncPhaseOverlays) A.syncPhaseOverlays();
      syncHud();
      return true;
    }

    function close() {
      if (!state.active) return false;
      if (A.abAnimVault && A.abAnimVault.active) A.abAnimVault.close();
      if (A.abSandbox && A.abSandbox.clearAll) A.abSandbox.clearAll();
      const exp = curExp();
      if (exp && exp.restore) exp.restore(A); else restoreAll(A);
      state.active = false; state.draggingCurtain = false; state.draggingPan = false;
      state.paused = false; state.scrubbing = false;
      state.zoom = 1.0; state.panX = 0; state.panY = 0;
      A._abViewportOffsetX = 0; A._abPassTag = "";
      A._abRenderEra = ""; A._abViewMode = "";
      if (typeof document !== "undefined" && document.body && document.body.classList) document.body.classList.remove("bb-ab-active");
      if (A.engine && A.engine.setPhase) A.engine.setPhase(state.returnPhase === "playing" ? "playing" : "title");
      if (A.syncPhaseOverlays) A.syncPhaseOverlays();
      syncHud();
      return true;
    }

    function step(dt) {
      if (!state.active || !A.engine || !A.engine.state) return;
      const g = A.engine.state;
      const sdt = Math.min(0.08, Math.max(0.001, dt)) * curSpeed();
      g.hp = g.maxHp; g.invuln = 9999; g.blinkCharges = g.blinkMaxCharges;
      if (A.abP2pCoop && A.abP2pCoop.step) A.abP2pCoop.step(sdt);
      if (curActA().id === "playable") {
        state.beatLabelA = "PLAYABLE"; state.beatLabelB = "PLAYABLE";
        if (!state.paused) {
          A.engine.step(Math.min(FIXED_DT, sdt));
          if (A.abSandbox && A.abSandbox.step) A.abSandbox.step(sdt, g);
        }
        return;
      }
      const loopDur = getLoopDur();
      if (!state.paused && !state.scrubbing) state.t = ((state.t + sdt) % loopDur + loopDur) % loopDur;
      applyChoreographyAt(state.t);
      syncScrubber();
    }

    function drawPill(ctx, text, x, y, bg, border, fg, align) {
      ctx.save();
      ctx.font = "800 11px ui-sans-serif, system-ui, sans-serif";
      const pw = ctx.measureText(text).width + 16;
      const ph = 22;
      const px = align === "right" ? x - pw : (align === "center" ? x - pw * 0.5 : x);
      const r = 11;
      ctx.fillStyle = bg; ctx.strokeStyle = border; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px + r, y); ctx.lineTo(px + pw - r, y); ctx.quadraticCurveTo(px + pw, y, px + pw, y + r);
      ctx.lineTo(px + pw, y + ph - r); ctx.quadraticCurveTo(px + pw, y + ph, px + pw - r, y + ph);
      ctx.lineTo(px + r, y + ph); ctx.quadraticCurveTo(px, y + ph, px, y + ph - r);
      ctx.lineTo(px, y + r); ctx.quadraticCurveTo(px, y, px + r, y);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = fg; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(text, px + pw * 0.5, y + ph * 0.5 + 0.5);
      ctx.restore();
      return { x: px, y, w: pw, h: ph };
    }

    function renderSplitCanvas() {
      if (!A.ctx || !state.active) return;
      const origViewW = A.viewW || 1280;
      const viewH = A.viewH || 720;
      const dpr = A.dpr || 1;
      const exp = curExp();
      const isFull = state.viewMode === "full";
      const isCurtain = state.viewMode === "curtain";
      const splitX = isFull ? origViewW : (isCurtain
        ? Math.round(origViewW * clamp(state.curtainFrac, 0.12, 0.88))
        : Math.floor(origViewW * 0.5));
      const rightW = Math.max(1, origViewW - splitX);
      const actA = curActA().id;
      const actB = curActB().id;
      const splitActions = !isFull && actB !== "sync" && actA !== "playable";
      const g = A.engine && A.engine.state;
      const hero = g ? (HEROES[g.heroIdx] || HEROES[0]) : HEROES[0];
      const poseSnap = splitActions && g ? P.snapshotHeroPose(g) : null;
      const applyA = exp ? exp.applyA : curVarA().apply;
      const applyB = exp ? exp.applyB : curVarB().apply;

      const runPass = (x, w, tag, applyFn, sideBeat) => {
        const rc = { ready: false };
        if (sideBeat && g) {
          const res = P.resolveActionBeat(sideBeat.mode, state.t);
          P.stepHeroChoreography(g, hero, res.beat, res.bt, sideBeat.walkPhase);
        }
        A.ctx.save();
        A.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        A.ctx.beginPath(); A.ctx.rect(x, 0, w, viewH); A.ctx.clip();
        A.viewW = (isCurtain || isFull) ? origViewW : w;
        A._abViewportOffsetX = (isCurtain || isFull) ? 0 : x;
        A._abPassTag = tag;
        A._abViewMode = state.viewMode;
        A._abCamZoom = state.zoom;
        A._abCamPanX = state.panX;
        A._abCamPanY = state.panY;
        A._abScrubbing = Boolean(state.paused || state.scrubbing);
        applyFn(A);
        if (A._abRenderEra === "sat-noon" && A.abSatNoon && typeof A.abSatNoon.renderWorld === "function") {
          A.abSatNoon.renderWorld(rc);
        } else {
          A.renderWorldBg(rc);
          if (rc.ready) {
            A.renderWorldPlatforms(rc);
            A.renderWorldEntities(rc);
            A.ctx.restore(); // Match world viewport clip save() in world-renderer-bg.js
          }
        }
        A.ctx.restore();
      };

      try {
        if (isFull) {
          runPass(0, origViewW, "B", applyB, null);
        } else {
          runPass(0, splitX, "A", applyA, splitActions ? { mode: actA, walkPhase: state.walkPhaseA } : null);
          runPass(splitX, rightW, "B", applyB, splitActions ? { mode: actB, walkPhase: state.walkPhaseB } : null);
        }
      } finally {
        if (poseSnap && g) P.restoreHeroPose(g, poseSnap);
        A.viewW = origViewW; A._abViewportOffsetX = 0; A._abPassTag = "";
        A._abRenderEra = ""; A._abViewMode = "";
        A._abCamZoom = 1; A._abCamPanX = 0; A._abCamPanY = 0; A._abScrubbing = false;
        if (exp && exp.restore) exp.restore(A); else restoreAll(A);
      }

      A.ctx.save();
      A.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (isFull) {
        if (!A._abSandboxHero && !A._abSandboxBiome && !(A._abSandboxCast && A._abSandboxCast.length)) {
          const pillParts = ["FULL VIEW", "PLAYABLE"];
          if (state.paused) pillParts.unshift("PAUSED");
          else if (Math.abs(state.zoom - 1) > 0.04) pillParts.push(fmtZoom(state.zoom) + " ZOOM");
          drawPill(A.ctx, pillParts.join(" · "), Math.floor(origViewW * 0.5), 12, "rgba(8,12,22,0.86)", "rgba(52,211,153,0.75)", "#a7f3d0", "center");
        }
        if (A.touchStick && A.touchStick.active) {
          A.ctx.save();
          A.ctx.globalAlpha = 0.45;
          A.ctx.strokeStyle = "#34d399";
          A.ctx.lineWidth = 2;
          A.ctx.beginPath(); A.ctx.arc(A.touchStick.ox, A.touchStick.oy, 44, 0, Math.PI * 2); A.ctx.stroke();
          A.ctx.fillStyle = "rgba(52,211,153,0.35)";
          A.ctx.beginPath(); A.ctx.arc(A.touchStick.cx, A.touchStick.cy, 19, 0, Math.PI * 2); A.ctx.fill();
          A.ctx.restore();
        }
        A.ctx.restore();
        return;
      }
      A.ctx.strokeStyle = isCurtain ? "#fde047" : "#38bdf8";
      A.ctx.lineWidth = 2;
      A.ctx.beginPath(); A.ctx.moveTo(splitX, 0); A.ctx.lineTo(splitX, viewH); A.ctx.stroke();
      if (isCurtain) {
        const hy = Math.round(viewH * 0.46);
        A.ctx.fillStyle = "rgba(8,12,22,0.92)"; A.ctx.strokeStyle = "#fde047"; A.ctx.lineWidth = 2;
        A.ctx.beginPath(); A.ctx.arc(splitX, hy, 18, 0, Math.PI * 2); A.ctx.fill(); A.ctx.stroke();
        A.ctx.fillStyle = "#fef08a"; A.ctx.font = "900 11px ui-sans-serif, system-ui, sans-serif";
        A.ctx.textAlign = "center"; A.ctx.textBaseline = "middle"; A.ctx.fillText("◀ ▶", splitX, hy + 0.5);
      }
      const lblA = (exp ? exp.labelA : "A · " + curVarA().label) + (splitActions ? " · " + state.beatLabelA : "");
      const lblB = (exp ? exp.labelB : "B · " + curVarB().label) + (splitActions ? " · " + state.beatLabelB : "");
      const parts = [];
      if (state.paused) parts.push("PAUSED");
      parts.push(splitActions ? "A:" + state.beatLabelA + " | B:" + state.beatLabelB : state.beatLabelA);
      if (Math.abs(state.zoom - 1) > 0.04) parts.push(fmtZoom(state.zoom) + " ZOOM");
      else parts.push(curSpeed() + "x");
      state.lastPillA = drawPill(A.ctx, lblA, 10, 12, "rgba(15,23,42,0.88)", "rgba(245,158,11,0.75)", "#fde68a", "left");
      state.lastPillB = drawPill(A.ctx, lblB, origViewW - 10, 12, "rgba(8,47,73,0.88)", "rgba(56,189,248,0.85)", "#bae6fd", "right");
      drawPill(A.ctx, parts.join(" · "), splitX, 40, "rgba(8,12,22,0.84)", "rgba(148,163,184,0.55)", "#f8fafc", "center");
      A.ctx.restore();
    }

    function setZoom(z) {
      state.zoom = clamp(Number(z) || 1, 0.75, 4.5);
      syncHud(); return state.zoom;
    }
    function cycleZoom() {
      const idx = ZOOM_STEPS.findIndex((s) => s > state.zoom + 0.08);
      return setZoom(idx >= 0 ? ZOOM_STEPS[idx] : ZOOM_STEPS[0]);
    }
    function setPan(x, y) {
      state.panX = clamp(Number(x) || 0, -680, 680);
      state.panY = clamp(Number(y) || 0, -420, 420);
      syncHud(); return { panX: state.panX, panY: state.panY };
    }
    function resetView() {
      state.zoom = 1.0; state.panX = 0; state.panY = 0;
      syncHud(); return { zoom: 1.0, panX: 0, panY: 0 };
    }
    function seekTo(sec) {
      const loopDur = getLoopDur();
      state.t = clamp(Number(sec) || 0, 0, loopDur);
      applyChoreographyAt(state.t);
      syncScrubber();
      return state.t;
    }
    function stepFrame(dir) {
      state.paused = true;
      const loopDur = getLoopDur();
      const next = ((state.t + (dir < 0 ? -1 : 1) * (1 / 30)) % loopDur + loopDur) % loopDur;
      state.t = next;
      applyChoreographyAt(state.t);
      syncScrubber();
      return state.t;
    }
    function togglePause() { state.paused = !state.paused; syncScrubber(); return state.paused; }

    function setVariantA(id) {
      const idx = variants.findIndex((v) => v.id === id);
      if (idx < 0) return null;
      state.expIdx = -1; state.variantAIdx = idx; syncHud(); return curVarA().id;
    }
    function setVariantB(id) {
      const idx = variants.findIndex((v) => v.id === id);
      if (idx < 0) return null;
      state.expIdx = -1; state.variantBIdx = idx; syncHud(); return curVarB().id;
    }
    function cycleVariantA() { state.expIdx = -1; state.variantAIdx = (state.variantAIdx + 1) % variants.length; syncHud(); return curVarA().id; }
    function cycleVariantB() { state.expIdx = -1; state.variantBIdx = (state.variantBIdx + 1) % variants.length; syncHud(); return curVarB().id; }
    function setActionA(id) {
      const idx = ACTION_MODES.findIndex((m) => m.id === id);
      if (idx < 0) return null;
      state.actionAIdx = idx; state.t = 0; applyChoreographyAt(0); syncHud(); return curActA().id;
    }
    function setActionB(id) {
      const idx = ACTION_B_MODES.findIndex((m) => m.id === id);
      if (idx < 0) return null;
      state.actionBIdx = idx; applyChoreographyAt(state.t); syncHud(); return curActB().id;
    }
    function cycleActionA() { state.actionAIdx = (state.actionAIdx + 1) % ACTION_MODES.length; state.t = 0; applyChoreographyAt(0); syncHud(); return curActA().id; }
    function cycleActionB() { state.actionBIdx = (state.actionBIdx + 1) % ACTION_B_MODES.length; applyChoreographyAt(state.t); syncHud(); return curActB().id; }
    function applyExpVariantIndices(expId) {
      const idxOf = (id) => Math.max(0, variants.findIndex((v) => v.id === id));
      if (expId === "sat-noon-vs-now") { state.variantAIdx = idxOf("sat-noon"); state.variantBIdx = idxOf("standard"); }
      else if (expId === "standard-baseline") { state.variantAIdx = idxOf("standard"); state.variantBIdx = idxOf("standard"); }
      else if (expId === "paper-rim") { state.variantAIdx = idxOf("standard"); state.variantBIdx = idxOf("standard-rim"); }
      else if (expId === "vision-hd2d") { state.variantAIdx = idxOf("standard"); state.variantBIdx = idxOf("vision-hd2d"); }
    }
    function cycleExperiment() {
      state.expIdx = (state.expIdx + 1) % experiments.length;
      const e = curExp();
      applyExpVariantIndices(e.id);
      syncHud(); return e.id;
    }
    function cycleHero() {
      if (!A.engine || !A.engine.state) return 0;
      A.engine.state.heroIdx = (A.engine.state.heroIdx + 1) % HEROES.length;
      syncHud(); return A.engine.state.heroIdx;
    }
    function cycleFoes() { state.foeIdx = (state.foeIdx + 1) % FOE_PRESETS.length; P.spawnFoePreset(A, curFoe().id); applyChoreographyAt(state.t); syncHud(); return curFoe().id; }
    function cycleSpeed() { state.speedIdx = (state.speedIdx + 1) % SPEED_STEPS.length; syncHud(); return curSpeed(); }
    function setViewMode(m) {
      if (m !== "mirror" && m !== "curtain" && m !== "full") return state.viewMode;
      state.viewMode = m; syncHud(); return state.viewMode;
    }
    function toggleView() {
      state.viewMode = state.viewMode === "mirror" ? "curtain" : (state.viewMode === "curtain" ? "full" : "mirror");
      syncHud(); return state.viewMode;
    }
    function getState() {
      const exp = curExp();
      return {
        active: state.active, expId: exp ? exp.id : "custom",
        variantA: curVarA().id, variantB: curVarB().id,
        actionA: curActA().id, actionB: curActB().id, actionMode: curActA().id,
        foePreset: curFoe().id, speedMult: curSpeed(), viewMode: state.viewMode,
        curtainFrac: state.curtainFrac,
        zoom: state.zoom, panX: state.panX, panY: state.panY,
        paused: state.paused, t: state.t,
        beatLabel: state.beatLabelA, beatLabelA: state.beatLabelA, beatLabelB: state.beatLabelB,
      };
    }

    if (typeof document !== "undefined") {
      const bind = (id, fn) => { const el = getEl(id); if (el) el.addEventListener("click", (ev) => { ev.stopPropagation(); fn(); }); };
      bind("btnTitleTestCell", () => open()); bind("btnPauseTestCell", () => open());
      bind("btnAbVarA", cycleVariantA); bind("btnAbVarB", cycleVariantB);
      bind("btnAbActA", cycleActionA); bind("btnAbActB", cycleActionB);
      bind("btnAbHero", cycleHero); bind("btnAbFoes", cycleFoes);
      bind("btnAbSpeed", cycleSpeed); bind("btnAbView", toggleView);
      bind("btnAbPlayPause", togglePause); bind("btnAbStepBack", () => stepFrame(-1));
      bind("btnAbStepFwd", () => stepFrame(1)); bind("btnAbZoom", cycleZoom);
      bind("btnAbResetView", resetView); bind("btnAbVault", () => { if (A.abAnimVault) A.abAnimVault.toggle(); });
      bind("btnAbExit", close);

      const slider = getEl("abScrubSlider");
      if (slider) {
        slider.addEventListener("pointerdown", () => { state.scrubbing = true; state.paused = true; syncScrubber(); });
        slider.addEventListener("touchstart", () => { state.scrubbing = true; state.paused = true; syncScrubber(); }, { passive: true });
        slider.addEventListener("input", () => { state.paused = true; seekTo(Number(slider.value)); });
        const endScrub = () => { state.scrubbing = false; syncScrubber(); };
        slider.addEventListener("pointerup", endScrub);
        slider.addEventListener("touchend", endScrub);
        slider.addEventListener("change", endScrub);
      }

      const cv = A.canvas;
      const clientToCanvas = (clientX, clientY) => {
        if (!cv) return { x: 0, y: 0, w: A.viewW || 1280, h: A.viewH || 720 };
        const r = cv.getBoundingClientRect();
        const rot = document.documentElement && document.documentElement.classList.contains("bb-rot-landscape");
        if (rot) return { x: clientY - r.top, y: r.right - clientX, w: r.height || 1, h: r.width || 1 };
        return { x: clientX - r.left, y: clientY - r.top, w: r.width || 1, h: r.height || 1 };
      };
      const inBox = (x, y, b) => Boolean(b && x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 4 && y <= b.y + b.h + 4);
      const tryPillTap = (p) => {
        if (inBox(p.x, p.y, state.lastPillA)) { cycleVariantA(); return true; }
        if (inBox(p.x, p.y, state.lastPillB)) { cycleVariantB(); return true; }
        return false;
      };
      const startPan = (p) => { state.draggingPan = true; state.panStartX = p.x; state.panStartY = p.y; state.panOrigX = state.panX; state.panOrigY = state.panY; };
      const movePan = (p) => {
        const sc = Math.max(0.5, state.zoom * 1.1);
        setPan(state.panOrigX - (p.x - state.panStartX) / sc, state.panOrigY - (p.y - state.panStartY) / sc);
      };
      if (cv && cv.addEventListener) {
        cv.addEventListener("dblclick", () => { if (state.active) resetView(); });
        cv.addEventListener("wheel", (e) => {
          if (!state.active) return;
          e.preventDefault();
          setZoom(state.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
        }, { passive: false });
        cv.addEventListener("pointerdown", (e) => {
          if (!state.active) return;
          const p = clientToCanvas(e.clientX, e.clientY);
          if (tryPillTap(p)) return;
          const splitX = p.w * clamp(state.curtainFrac, 0.12, 0.88);
          if (state.viewMode === "curtain" && Math.abs(p.x - splitX) <= 28) {
            state.draggingCurtain = true; state.curtainFrac = clamp(p.x / p.w, 0.12, 0.88);
          } else if (curActA().id !== "playable") { startPan(p); }
        });
        root.addEventListener && root.addEventListener("pointermove", (e) => {
          if (!state.active || (!state.draggingCurtain && !state.draggingPan)) return;
          const p = clientToCanvas(e.clientX, e.clientY);
          if (state.draggingCurtain) state.curtainFrac = clamp(p.x / p.w, 0.12, 0.88);
          else movePan(p);
        });
        root.addEventListener && root.addEventListener("pointerup", () => { state.draggingCurtain = false; state.draggingPan = false; });
        cv.addEventListener("touchstart", (e) => {
          if (!state.active) return;
          if (e.touches.length === 2) {
            state.draggingPan = false; state.draggingCurtain = false;
            state.pinchDist0 = Math.max(10, Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY));
            state.pinchZoom0 = state.zoom;
            return;
          }
          if (!e.touches[0]) return;
          const now = Date.now();
          if (now - state.lastTapMs < 260) resetView();
          state.lastTapMs = now;
          const p = clientToCanvas(e.touches[0].clientX, e.touches[0].clientY);
          if (tryPillTap(p)) return;
          const splitX = p.w * clamp(state.curtainFrac, 0.12, 0.88);
          if (state.viewMode === "curtain" && Math.abs(p.x - splitX) <= 34) {
            state.draggingCurtain = true; state.curtainFrac = clamp(p.x / p.w, 0.12, 0.88);
          } else if (curActA().id !== "playable") { startPan(p); }
        }, { passive: true });
        cv.addEventListener("touchmove", (e) => {
          if (!state.active) return;
          if (e.touches.length === 2 && state.pinchDist0 > 0) {
            const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
            setZoom(state.pinchZoom0 * (d / state.pinchDist0));
            return;
          }
          if (!e.touches[0] || (!state.draggingCurtain && !state.draggingPan)) return;
          const p = clientToCanvas(e.touches[0].clientX, e.touches[0].clientY);
          if (state.draggingCurtain) state.curtainFrac = clamp(p.x / p.w, 0.12, 0.88);
          else movePan(p);
        }, { passive: true });
        cv.addEventListener("touchend", () => { state.draggingCurtain = false; state.draggingPan = false; state.pinchDist0 = 0; });
      }
      root.addEventListener && root.addEventListener("keydown", (e) => {
        if (!state.active) return;
        if (e.key === "Escape") { e.preventDefault(); close(); return; }
        if (curActA().id === "playable") return;
        if (e.key === " ") { e.preventDefault(); togglePause(); }
        else if (e.key === "ArrowLeft") { e.preventDefault(); stepFrame(-1); }
        else if (e.key === "ArrowRight") { e.preventDefault(); stepFrame(1); }
        else if (e.key === "+" || e.key === "=") { e.preventDefault(); setZoom(state.zoom * 1.2); }
        else if (e.key === "-") { e.preventDefault(); setZoom(state.zoom / 1.2); }
        else if (e.key === "0") { e.preventDefault(); resetView(); }
      });
    }

    A.abTestCell = {
      get active() { return state.active; },
      open, close, step, renderSplitCanvas,
      registerExperiment, listExperiments, registerVariant, listVariants: P.listVariants,
      getState, cycleExperiment, cycleHero, cycleFoes, cycleAction: cycleActionA,
      cycleActionA, cycleActionB, setActionA, setActionB,
      cycleVariantA, cycleVariantB, setVariantA, setVariantB,
      setZoom, cycleZoom, setPan, resetView, seekTo, stepFrame, togglePause,
      cycleSpeed, toggleView, setViewMode,
    };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
