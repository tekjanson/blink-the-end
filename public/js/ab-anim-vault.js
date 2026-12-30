(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  const esc = (v) => String(v == null ? "" : v)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const srcCls = (s) => (s === "glb-toon-bake" || s === "glb-prop-bake" ? "is-glb" : (s === "premade-2d-import" ? "is-premade" : (s === "omni-director" ? "is-omni" : "is-nano")));
  const srcLbl = (s) => (s === "glb-toon-bake" ? "GLB TOON" : (s === "glb-prop-bake" ? "GLB PROP" : (s === "premade-2d-import" ? "PREMADE 2D" : (s === "omni-director" ? "OMNI" : "NANO BANANA"))));

  root.BlinkClient.attachAbAnimVault = function attachAbAnimVault(A) {
    const state = {
      open: false, loaded: false, loading: false, liveConnected: false,
      tab: "cel", compareMode: true, paused: false, speed: 1.0, flipH: false,
      showLandmarks: true, showQa: false,
      sourceFilter: "all", familyFilter: "all", phaseFilter: "all", search: "",
      sideAId: "", sideBId: "", clipA: "", clipB: "",
      selectedOmniId: "", selectedMovesetId: "paired-clash", selectedBiomeId: "boston-industrial",
      animTime: 0, lastFrameMs: 0, rafId: 0,
      graph: null, omniIndex: null,
      sheetCache: new Map(), omniProfileCache: new Map(),
      celBaseUrl: "/video-studio/api/cel-sheets",
      omniBaseUrl: "/video-studio/api/omni-directors",
    };

    const getEl = (id) => (typeof document !== "undefined" ? document.getElementById(id) : null);
    const getOmniEntries = () => {
      const idx = state.omniIndex && Array.isArray(state.omniIndex.entries) ? state.omniIndex.entries : [];
      return idx.length ? idx : ((state.graph && Array.isArray(state.graph.omniDirectors)) ? state.graph.omniDirectors : []);
    };

    async function fetchJson(url) {
      if (typeof fetch !== "function") return null;
      try { const r = await fetch(url, { cache: "no-cache" }); return r && r.ok ? await r.json() : null; }
      catch { return null; }
    }

    async function loadData() {
      if (state.loading) return;
      state.loading = true;
      const [gRes, oRes] = await Promise.all([
        fetchJson("/video-studio/api/animation-graph"),
        fetchJson("/video-studio/api/omni-directors"),
      ]);
      if (gRes && gRes.ok && Array.isArray(gRes.packs)) {
        state.liveConnected = true;
        state.graph = gRes;
        state.omniIndex = oRes && oRes.ok ? oRes : { entries: gRes.omniDirectors || [] };
        state.celBaseUrl = "/video-studio/api/cel-sheets";
      } else {
        state.liveConnected = false;
        state.celBaseUrl = "./assets/cel-sheets";
        const reg = await fetchJson("./assets/cel-sheets/cast-registry.json");
        const localPacks = [];
        for (const [id, meta] of Object.entries((reg && reg.entries) || {})) {
          if (!meta || !Array.isArray(meta.targets) || !meta.targets.includes("blink-breaker")) continue;
          localPacks.push({
            id, label: meta.label || id,
            family: /hero|marcy|arthur|lexi|miller/.test(id) ? "biped" : (/^fx-/.test(id) ? "vfx" : "mech"),
            sourceType: "nano-banana", frameCount: 12, frameW: 256, frameH: 256, hd: false,
            clips: ["idle", "walk", "run"], movesets: [], qaScore: null, qaPass: null,
          });
        }
        state.graph = {
          ok: true,
          summary: { familyCount: 0, movesetCount: 0, celPackCount: localPacks.length, hdCelPackCount: 0, totalCelFrames: localPacks.length * 12, motionRefCount: 0, omniDirectorCount: 0, edgeCount: 0, gapCount: 0 },
          families: [], movesets: [], packs: localPacks, omniDirectors: [], edges: [], coverageGaps: [],
        };
        state.omniIndex = { entries: [] };
      }

      const packs = (state.graph && state.graph.packs) || [];
      if (!state.sideAId && packs.length) state.sideAId = (packs.find((p) => p.id === "grasshopper-mouse") || packs.find((p) => p.id === "glb-fox") || packs[0]).id;
      if (!state.sideBId && packs.length) state.sideBId = (packs.find((p) => p.id === "glb-wolf") || packs.find((p) => p.id !== state.sideAId) || packs[0]).id;
      const omnis = getOmniEntries();
      if (!state.selectedOmniId && omnis.length) state.selectedOmniId = omnis[0].id;
      state.loaded = true;
      state.loading = false;
      ensureSheet(state.sideAId);
      ensureSheet(state.sideBId);
      if (state.selectedOmniId) ensureOmniProfile(state.selectedOmniId);
      render();
    }

    async function ensureSheet(packId) {
      if (!packId || state.sheetCache.has(packId)) return state.sheetCache.get(packId) || null;
      state.sheetCache.set(packId, { loading: true });
      const meta = await fetchJson(`${state.celBaseUrl}/${encodeURIComponent(packId)}/${encodeURIComponent(packId)}-cel12.json`);
      if (!meta || !meta.image) { state.sheetCache.set(packId, { error: true }); return null; }
      const img = new Image();
      img.crossOrigin = "anonymous";
      const rec = { meta, img, ready: false };
      img.onload = () => { rec.ready = true; if (state.open && state.tab === "cel") renderStageCards(); };
      img.onerror = () => { rec.error = true; };
      img.src = `${state.celBaseUrl}/${encodeURIComponent(packId)}/${encodeURIComponent(meta.image)}`;
      state.sheetCache.set(packId, rec);
      return rec;
    }

    async function ensureOmniProfile(omniId) {
      if (!omniId || !state.liveConnected || state.omniProfileCache.has(omniId)) return;
      state.omniProfileCache.set(omniId, { loading: true });
      const prof = await fetchJson(`${state.omniBaseUrl}/${encodeURIComponent(omniId)}/director-profile.json`);
      state.omniProfileCache.set(omniId, prof || { error: true });
      if (state.open && state.tab === "omni") renderMain();
    }

    function filteredPacks() {
      const q = state.search.trim().toLowerCase();
      return ((state.graph && state.graph.packs) || []).filter((p) => {
        if (state.sourceFilter !== "all" && p.sourceType !== state.sourceFilter) return false;
        if (state.familyFilter !== "all" && p.family !== state.familyFilter) return false;
        return !q || `${p.id} ${p.label} ${p.family} ${(p.clips || []).join(" ")} ${(p.movesets || []).join(" ")}`.toLowerCase().includes(q);
      });
    }

    function filteredOmnis() {
      const q = state.search.trim().toLowerCase();
      return getOmniEntries().filter((o) => {
        if (state.familyFilter !== "all" && o.family !== state.familyFilter) return false;
        return !q || `${o.id} ${o.creatureA || ""} ${o.creatureB || ""} ${o.action || ""} ${o.family || ""} ${(o.movesets || []).join(" ")}`.toLowerCase().includes(q);
      });
    }

    function filteredMovesets() {
      const q = state.search.trim().toLowerCase();
      return ((state.graph && state.graph.movesets) || []).filter((m) => {
        if (state.phaseFilter !== "all" && m.phase !== state.phaseFilter) return false;
        return !q || `${m.id} ${m.label} ${m.phase} ${m.cameraGrammar || ""} ${(m.families || []).join(" ")}`.toLowerCase().includes(q);
      });
    }

    function pickClip(rec, preferred) {
      const clips = (rec && rec.meta && rec.meta.clips) || {};
      if (preferred && clips[preferred]) return preferred;
      for (const p of ["run", "walk", "stalk", "play", "burst", "puff", "idle"]) if (clips[p]) return p;
      return Object.keys(clips)[0] || "";
    }

    function drawPackCanvas(canvasEl, packId, preferredClip) {
      if (!canvasEl) return;
      const ctx = canvasEl.getContext("2d");
      if (!ctx) return;
      const W = canvasEl.width, H = canvasEl.height;
      ctx.clearRect(0, 0, W, H);
      const rec = state.sheetCache.get(packId);
      if (!rec || !rec.ready || !rec.meta) {
        ctx.fillStyle = "#94a3b8";
        ctx.font = "700 13px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(rec && rec.error ? "Asset unavailable" : "Loading sprite atlas...", W / 2, H / 2);
        return;
      }
      const meta = rec.meta;
      const clipName = pickClip(rec, preferredClip);
      const clipDef = meta.clips[clipName];
      const frames = (clipDef && clipDef.frames) || [0];
      const fps = Number(clipDef && clipDef.fps) || 10;
      const fi = Math.floor(state.animTime * fps) % frames.length;
      const frameIdx = frames[fi];
      const cols = Number(meta.cols) || Number(meta.frameCount) || 1;
      const fw = Number(meta.frameW) || 256, fh = Number(meta.frameH) || 256;
      const sx = (frameIdx % cols) * fw, sy = Math.floor(frameIdx / cols) * fh;
      const scale = Math.min((W - 36) / fw, (H - 36) / fh);
      const dw = fw * scale, dh = fh * scale, dx = (W - dw) / 2, dy = (H - dh) / 2;

      ctx.save();
      if (state.flipH) { ctx.translate(W, 0); ctx.scale(-1, 1); }
      ctx.drawImage(rec.img, sx, sy, fw, fh, dx, dy, dw, dh);
      if (state.showLandmarks) {
        const ay = meta.anchor && typeof meta.anchor.y === "number" ? meta.anchor.y : 0.92;
        ctx.strokeStyle = "rgba(248, 113, 113, 0.85)"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(dx, dy + dh * ay); ctx.lineTo(dx + dw, dy + dh * ay); ctx.stroke();
        const lm = Array.isArray(meta.frames) && meta.frames[frameIdx] && meta.frames[frameIdx].landmarks;
        if (lm && typeof lm === "object") {
          for (const [k, v] of Object.entries(lm)) {
            if (!Array.isArray(v) || v.length !== 2) continue;
            ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.arc(dx + v[0] * dw, dy + v[1] * dh, 4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#e0f2fe"; ctx.font = "700 9px ui-monospace, monospace"; ctx.fillText(k, dx + v[0] * dw + 6, dy + v[1] * dh + 3);
          }
          if (lm.boneLandmarks && typeof lm.boneLandmarks === "object") {
            for (const [bk, bv] of Object.entries(lm.boneLandmarks)) {
              if (!Array.isArray(bv) || bv.length !== 2) continue;
              ctx.fillStyle = "#34d399"; ctx.beginPath(); ctx.arc(dx + bv[0] * dw, dy + bv[1] * dh, 4.5, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = "#a7f3d0"; ctx.font = "700 9px ui-monospace, monospace"; ctx.fillText(`b:${bk}`, dx + bv[0] * dw + 6, dy + bv[1] * dh - 4);
            }
          }
        }
      }
      ctx.restore();
      ctx.fillStyle = "rgba(15,23,42,0.78)"; ctx.fillRect(8, 8, 165, 22);
      ctx.fillStyle = "#e2e8f0"; ctx.font = "800 11px ui-monospace, monospace";
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(`${clipName} · f${frameIdx} (${fi + 1}/${frames.length})`, 14, 19);
    }

    function tickLoop(now) {
      if (!state.open) { state.rafId = 0; return; }
      if (!state.lastFrameMs) state.lastFrameMs = now;
      const dt = Math.min(0.1, Math.max(0, (now - state.lastFrameMs) / 1000));
      state.lastFrameMs = now;
      if (!state.paused && state.tab === "cel") state.animTime += dt * state.speed;
      if (state.tab === "cel") {
        drawPackCanvas(getEl("vaultCanvasA"), state.sideAId, state.clipA);
        if (state.compareMode) drawPackCanvas(getEl("vaultCanvasB"), state.sideBId, state.clipB);
      }
      state.rafId = root.requestAnimationFrame ? root.requestAnimationFrame(tickLoop) : 0;
    }

    function startLoop() {
      if (state.rafId || !root.requestAnimationFrame) return;
      state.lastFrameMs = 0;
      state.rafId = root.requestAnimationFrame(tickLoop);
    }

    const chipBtns = (items, cls, attr, fmt) => items.map((x) =>
      `<button type="button" class="bb-vault-chip ${cls}" ${attr}="${esc(x)}" aria-label="${esc(fmt(x))}">${esc(fmt(x))}</button>`
    ).join("");

    function packCardHtml(side, packId, clipPref) {
      const pack = ((state.graph && state.graph.packs) || []).find((p) => p.id === packId);
      if (!pack) return `<div class="bb-vault-card"><div class="bb-vault-empty">Select a cel pack.</div></div>`;
      const rec = state.sheetCache.get(packId);
      const clips = (rec && rec.meta && rec.meta.clips) ? Object.keys(rec.meta.clips) : (pack.clips || []);
      const activeClip = (clipPref && clips.includes(clipPref)) ? clipPref : (clips[0] || "");
      const qaTxt = typeof pack.qaScore === "number" ? `QA ${pack.qaScore}` : "QA —";
      const clipBtns = clips.map((cn) => `<button type="button" class="bb-vault-btn ${cn === activeClip ? "is-active" : ""}" data-vault-clip-side="${side}" data-vault-clip="${esc(cn)}" aria-label="Play ${esc(cn)} on side ${side}">${esc(cn)}</button>`).join("");
      const msChips = chipBtns(pack.movesets || [], "is-pair", "data-vault-jump-moveset", (m) => m);
      const qaHtml = state.showQa && state.liveConnected ? `<img class="bb-vault-qa-img" src="${esc(state.celBaseUrl)}/${encodeURIComponent(pack.id)}/${encodeURIComponent(pack.id)}-cel12-qa.png" alt="QA sheet for ${esc(pack.label)}" />` : "";
      return `<div class="bb-vault-card ${side === "A" ? "is-side-a" : "is-side-b"}">
        <div class="bb-vault-card-head">
          <h3 class="bb-vault-card-title">${side} · ${esc(pack.label)}</h3>
          <div class="bb-vault-item-meta">
            <span class="bb-vault-badge ${srcCls(pack.sourceType)}">${esc(srcLbl(pack.sourceType))}</span>
            <span class="bb-vault-badge">${esc(pack.family)}</span>
            <span class="bb-vault-badge">${pack.frameW}×${pack.frameH} · ${pack.frameCount}f</span>
            <span class="bb-vault-badge ${pack.qaPass ? "is-pass" : "is-warn"}">${esc(qaTxt)}</span>
            <button type="button" class="bb-vault-btn is-play" data-vault-play-hero="${esc(pack.id)}" aria-label="Play as ${esc(pack.label)} in live sandbox">PLAY</button>
            <button type="button" class="bb-vault-btn is-foe" data-vault-spawn-foe="${esc(pack.id)}" aria-label="Spawn ${esc(pack.label)} as sparring foe">FOE</button>
          </div>
        </div>
        <div class="bb-vault-canvas-wrap"><canvas id="vaultCanvas${side}" class="bb-vault-canvas" width="400" height="400"></canvas></div>
        <div class="bb-vault-clips">${clipBtns}</div>
        ${msChips ? `<div class="bb-vault-section-lbl">Movesets</div><div class="bb-vault-chips">${msChips}</div>` : ""}
        ${qaHtml}
      </div>`;
    }

    function renderStageCards() {
      const wrap = getEl("vaultStageGrid");
      if (!wrap) return;
      wrap.classList.toggle("is-compare", state.compareMode);
      wrap.innerHTML = packCardHtml("A", state.sideAId, state.clipA) + (state.compareMode ? packCardHtml("B", state.sideBId, state.clipB) : "");
      bindDynamicEvents(wrap);
      drawPackCanvas(getEl("vaultCanvasA"), state.sideAId, state.clipA);
      if (state.compareMode) drawPackCanvas(getEl("vaultCanvasB"), state.sideBId, state.clipB);
    }

    function renderMain() {
      const main = getEl("vaultMain");
      if (!main) return;
      if (state.tab === "cel") {
        main.innerHTML = `<div class="bb-vault-toolbar">
          <button type="button" class="bb-vault-btn ${state.paused ? "is-active" : ""}" data-vault-action="toggle-pause" aria-label="Play or pause preview">${state.paused ? "▶ PLAY" : "⏸ PAUSE"}</button>
          <button type="button" class="bb-vault-btn ${state.compareMode ? "is-active" : ""}" data-vault-action="toggle-compare" aria-label="Toggle single or A/B compare">${state.compareMode ? "COMPARE: A vs B" : "VIEW: SINGLE"}</button>
          <button type="button" class="bb-vault-btn" data-vault-action="cycle-speed" aria-label="Cycle playback speed">SPD: ${state.speed}x</button>
          <button type="button" class="bb-vault-btn ${state.flipH ? "is-active" : ""}" data-vault-action="toggle-flip" aria-label="Flip sprites horizontally">FLIP H</button>
          <button type="button" class="bb-vault-btn ${state.showLandmarks ? "is-active" : ""}" data-vault-action="toggle-landmarks" aria-label="Toggle footline and landmarks overlay">LANDMARKS</button>
          <button type="button" class="bb-vault-btn ${state.showQa ? "is-active" : ""}" data-vault-action="toggle-qa" aria-label="Toggle QA sheet image">QA SHEET</button>
        </div>
        <div id="vaultStageGrid" class="bb-vault-stage-grid ${state.compareMode ? "is-compare" : ""}"></div>`;
        bindDynamicEvents(main);
        renderStageCards();
        return;
      }

      if (state.tab === "omni") {
        const omnis = getOmniEntries();
        const entry = omnis.find((o) => o.id === state.selectedOmniId) || omnis[0];
        if (!entry) { main.innerHTML = `<div class="bb-vault-empty">No Omni Reference Director studies available in this environment.</div>`; return; }
        const prof = state.omniProfileCache.get(entry.id) || {};
        const ip = prof.interactionProfile || {}, cp = prof.cameraProfile || {};
        const cuts = Array.isArray(cp.shotCuts) ? cp.shotCuts.map((c) => `${c.id}@${c.atSec}s`).join(" → ") : "—";
        const cw = Array.isArray(ip.clashWindow) ? ip.clashWindow : (Array.isArray(entry.clashWindow) ? entry.clashWindow : null);
        const msChips = chipBtns(entry.movesets || [], "is-pair", "data-vault-jump-moveset", (m) => m);
        const base = `${state.omniBaseUrl}/${encodeURIComponent(entry.id)}`;
        main.innerHTML = `<div class="bb-vault-card">
          <div class="bb-vault-card-head">
            <h3 class="bb-vault-card-title">${esc(entry.creatureA || entry.id)} vs ${esc(entry.creatureB || "Target")}</h3>
            <div class="bb-vault-item-meta"><span class="bb-vault-badge is-omni">${esc(entry.action || "clash")}</span><span class="bb-vault-badge">${esc(entry.family || "")}</span>${entry.costUsd ? `<span class="bb-vault-badge">$${Number(entry.costUsd).toFixed(2)}</span>` : ""}</div>
          </div>
          <div class="bb-vault-omni-grid">
            <video class="bb-vault-video" src="${esc(base)}/omni-director-ref.mp4" controls muted loop playsinline aria-label="Omni choreography study video"></video>
            <div class="bb-vault-card">
              <div class="bb-vault-kv-grid">
                <div class="bb-vault-kv"><div class="bb-vault-kv-k">Contact At</div><div class="bb-vault-kv-v">${esc(ip.contactAtSec != null ? ip.contactAtSec : (entry.contactAtSec != null ? entry.contactAtSec : "—"))}s</div></div>
                <div class="bb-vault-kv"><div class="bb-vault-kv-k">Clash Window</div><div class="bb-vault-kv-v">${cw ? `[${esc(cw[0])}, ${esc(cw[1])}]` : "—"}</div></div>
                <div class="bb-vault-kv"><div class="bb-vault-kv-k">Recoil At</div><div class="bb-vault-kv-v">${esc(ip.recoilAtSec != null ? ip.recoilAtSec : "—")}s</div></div>
                <div class="bb-vault-kv"><div class="bb-vault-kv-k">Camera Pan</div><div class="bb-vault-kv-v">${esc(cp.panSpanPx != null ? cp.panSpanPx : "—")} px</div></div>
              </div>
              <div class="bb-vault-section-lbl">Shot Cuts</div><div class="bb-vault-item-meta">${esc(cuts)}</div>
              ${msChips ? `<div class="bb-vault-section-lbl">Directed Movesets</div><div class="bb-vault-chips">${msChips}</div>` : ""}
              ${prof.prompt ? `<div class="bb-vault-section-lbl">Study Prompt</div><div class="bb-vault-item-meta">${esc(prof.prompt)}</div>` : ""}
            </div>
          </div>
          <div class="bb-vault-section-lbl">6-Frame Choreography &amp; Pose Sheet</div>
          <img class="bb-vault-pose-img" src="${esc(base)}/omni-ref-poses.png" alt="6-frame pose sheet for ${esc(entry.id)}" />
        </div>`;
        bindDynamicEvents(main);
        return;
      }

      const g = state.graph || {}, fams = g.families || [], msList = g.movesets || [];
      if (state.tab === "biomes") {
        const bList = g.biomes || [];
        const b = bList.find((x) => x.id === state.selectedBiomeId) || bList[0];
        if (!b) { main.innerHTML = `<div class="bb-vault-empty">Biome &amp; World Prop Vault is live on http://pocket-cloud.local:8080/blink-breaker/?dev=1&amp;vault=1.</div>`; return; }
        const props = (g.worldProps || []).filter((wp) => wp.biome === b.id);
        const chars = (g.packs || []).filter((p) => (b.families || []).includes(p.family) && p.family !== "prop");
        const floorTags = (b.blinkFloors || []).map((fl) => `<span class="bb-vault-badge is-omni">${esc(fl)}</span>`).join("");
        const sw = (b.palette || []).map((hex) => `<span class="bb-vault-swatch-pill">${esc(hex)}</span>`).join("");
        const propCards = props.map((wp) => `<div class="bb-vault-prop-card">
          <img class="bb-vault-prop-img" src="${esc(state.celBaseUrl)}/${encodeURIComponent(wp.id)}/seed.png" alt="${esc(wp.label)}" />
          <div class="bb-vault-item-name">${esc(wp.label)}</div>
          <div class="bb-vault-item-meta"><span class="bb-vault-badge ${srcCls(wp.sourceType)}">${esc(srcLbl(wp.sourceType))}</span><span>${wp.frameW}px · ${wp.frameCount}f</span></div>
          <button type="button" class="bb-vault-btn is-a" data-vault-open-pack="${esc(wp.id)}" aria-label="Open ${esc(wp.label)} in A/B canvas">OPEN IN A/B</button>
        </div>`).join("");
        const charChips = chars.slice(0, 12).map((p) => `<button type="button" class="bb-vault-chip is-pack" data-vault-open-pack="${esc(p.id)}" aria-label="Open character ${esc(p.label)}">${esc(p.label)}</button>`).join("");
        main.innerHTML = `<div class="bb-vault-card">
          <div class="bb-vault-card-head"><h3 class="bb-vault-card-title">${esc(b.label)}</h3><div class="bb-vault-item-meta">${floorTags || '<span class="bb-vault-badge">Video Studio</span>'}<button type="button" class="bb-vault-btn is-play" data-vault-use-biome="${esc(b.id)}" aria-label="Play inside ${esc(b.label)} biome">PLAY IN THIS BIOME</button></div></div>
          <div class="bb-vault-item-meta">${esc(b.summary || "")}</div>
          <div class="bb-vault-section-lbl">Palette Tokens</div><div class="bb-vault-palette">${sw}</div>
          <div class="bb-vault-section-lbl">Compatible Cast (${chars.length})</div><div class="bb-vault-chips">${charChips || '<span class="bb-vault-item-meta">No cast packs yet</span>'}</div>
        </div>
        <div class="bb-vault-card">
          <div class="bb-vault-section-lbl">World Props &amp; Parallax Layers (${props.length})</div>
          <div class="bb-vault-props-grid">${propCards || '<div class="bb-vault-empty">No prop packs imported for this biome yet.</div>'}</div>
        </div>`;
        bindDynamicEvents(main);
        return;
      }

      const ms = msList.find((m) => m.id === state.selectedMovesetId) || msList[0];
      if (!ms) { main.innerHTML = `<div class="bb-vault-empty">Moveset Knowledge Graph is live on http://pocket-cloud.local:8080/blink-breaker/?dev=1&amp;vault=1.</div>`; return; }
      const famHtml = fams.map((f) => `<div class="bb-vault-fam-card ${!(f.celPackCount > 0) ? "is-gap" : ""}"><div class="bb-vault-fam-name">${esc(f.label)}</div><div>${f.celPackCount} packs · ${f.motionRefCount} refs</div>${!(f.celPackCount > 0) ? `<span class="bb-vault-badge is-gap">GAP</span>` : ""}</div>`).join("");
      const matchingPacks = (g.packs || []).filter((p) => (p.movesets || []).includes(ms.id));
      const matchingOmnis = getOmniEntries().filter((o) => (o.movesets || []).includes(ms.id));
      const packChips = matchingPacks.map((p) => `<button type="button" class="bb-vault-chip is-pack" data-vault-open-pack="${esc(p.id)}" aria-label="Open cel pack ${esc(p.label)}">${esc(p.label)}</button>`).join("");
      const omniChips = matchingOmnis.map((o) => `<button type="button" class="bb-vault-chip is-omni" data-vault-open-omni="${esc(o.id)}" aria-label="Open Omni study ${esc(o.id)}">${esc(o.creatureA || o.id)} vs ${esc(o.creatureB || "")}</button>`).join("");
      main.innerHTML = `<div class="bb-vault-card"><div class="bb-vault-section-lbl">Biomechanical Family Coverage (${fams.length})</div><div class="bb-vault-families">${famHtml}</div></div>
      <div class="bb-vault-card">
        <div class="bb-vault-card-head"><h3 class="bb-vault-card-title">${esc(ms.label)}</h3><div class="bb-vault-item-meta"><span class="bb-vault-badge is-omni">${esc(ms.phase)}</span><span class="bb-vault-badge">${esc(ms.cameraGrammar || "")}</span></div></div>
        <div class="bb-vault-section-lbl">Transitions To</div><div class="bb-vault-chips">${chipBtns(ms.transitionsTo || [], "is-trans", "data-vault-jump-moveset", (t) => `${t} →`) || '<span class="bb-vault-item-meta">Terminal beat</span>'}</div>
        <div class="bb-vault-section-lbl">Pairs With</div><div class="bb-vault-chips">${chipBtns(ms.pairsWith || [], "is-pair", "data-vault-jump-moveset", (p) => `↔ ${p}`) || '<span class="bb-vault-item-meta">Solo / any</span>'}</div>
        <div class="bb-vault-section-lbl">Counters</div><div class="bb-vault-chips">${chipBtns(ms.counters || [], "is-counter", "data-vault-jump-moveset", (c) => `⚔ ${c}`) || '<span class="bb-vault-item-meta">None defined</span>'}</div>
        <div class="bb-vault-section-lbl">Cel Packs (${matchingPacks.length})</div><div class="bb-vault-chips">${packChips || '<span class="bb-vault-item-meta">No cel pack tagged yet</span>'}</div>
        <div class="bb-vault-section-lbl">Omni Studies (${matchingOmnis.length})</div><div class="bb-vault-chips">${omniChips || '<span class="bb-vault-item-meta">No Omni study tagged yet</span>'}</div>
      </div>`;
      bindDynamicEvents(main);
    }

    function renderList() {
      const list = getEl("vaultList");
      if (!list) return;
      if (state.tab === "cel") {
        const items = filteredPacks();
        list.innerHTML = items.length ? items.map((p) => {
          const isA = p.id === state.sideAId, isB = state.compareMode && p.id === state.sideBId;
          return `<div class="bb-vault-item ${isA ? "is-side-a" : ""} ${isB ? "is-side-b" : ""}">
            <div class="bb-vault-item-top"><span class="bb-vault-item-name">${esc(p.label)}</span><span class="bb-vault-badge ${srcCls(p.sourceType)}">${esc(srcLbl(p.sourceType))}</span></div>
            <div class="bb-vault-item-meta">${esc(p.family)} · ${p.frameW}px · ${p.frameCount}f${typeof p.qaScore === "number" ? ` · QA ${p.qaScore}` : ""}</div>
            <div class="bb-vault-item-actions">
              <button type="button" class="bb-vault-btn is-a ${isA ? "is-active" : ""}" data-vault-set-a="${esc(p.id)}" aria-label="Load ${esc(p.label)} in Side A">SIDE A</button>
              <button type="button" class="bb-vault-btn is-b ${isB ? "is-active" : ""}" data-vault-set-b="${esc(p.id)}" aria-label="Load ${esc(p.label)} in Side B">SIDE B</button>
              <button type="button" class="bb-vault-btn is-play" data-vault-play-hero="${esc(p.id)}" aria-label="Play as ${esc(p.label)}">PLAY</button>
              <button type="button" class="bb-vault-btn is-foe" data-vault-spawn-foe="${esc(p.id)}" aria-label="Spawn ${esc(p.label)} as foe">FOE</button>
            </div>
          </div>`;
        }).join("") : `<div class="bb-vault-empty">No matching cel packs.</div>`;
      } else if (state.tab === "omni") {
        const items = filteredOmnis();
        list.innerHTML = items.length ? items.map((o) => `<button type="button" class="bb-vault-item ${o.id === state.selectedOmniId ? "is-selected" : ""}" data-vault-select-omni="${esc(o.id)}" aria-label="Select Omni study ${esc(o.id)}"><div class="bb-vault-item-top"><span class="bb-vault-item-name">${esc(o.creatureA || o.id)} vs ${esc(o.creatureB || "")}</span><span class="bb-vault-badge is-omni">${esc(o.family || "")}</span></div><div class="bb-vault-item-meta">${esc(o.action || "")}${o.costUsd ? ` · $${Number(o.costUsd).toFixed(2)}` : ""}</div></button>`).join("") : `<div class="bb-vault-empty">No matching Omni studies.</div>`;
      } else if (state.tab === "biomes") {
        const items = (state.graph && state.graph.biomes) || [];
        list.innerHTML = items.length ? items.map((b) => {
          const isGap = !(b.propCount > 0);
          return `<button type="button" class="bb-vault-item ${b.id === state.selectedBiomeId ? "is-selected" : ""}" data-vault-select-biome="${esc(b.id)}" aria-label="Select biome ${esc(b.label)}"><div class="bb-vault-item-top"><span class="bb-vault-item-name">${esc(b.label)}</span><span class="bb-vault-badge ${isGap ? "is-gap" : "is-pass"}">${b.propCount || 0} props</span></div><div class="bb-vault-item-meta">${esc((b.blinkFloors || []).join(", ") || "Video Studio")}</div></button>`;
        }).join("") : `<div class="bb-vault-empty">No biomes loaded.</div>`;
      } else {
        const items = filteredMovesets();
        list.innerHTML = items.length ? items.map((m) => `<button type="button" class="bb-vault-item ${m.id === state.selectedMovesetId ? "is-selected" : ""}" data-vault-select-moveset="${esc(m.id)}" aria-label="Select moveset ${esc(m.label)}"><div class="bb-vault-item-top"><span class="bb-vault-item-name">${esc(m.label)}</span><span class="bb-vault-badge">${esc(m.phase)}</span></div><div class="bb-vault-item-meta">${esc(m.id)} · ${esc(m.cameraGrammar || "")}</div></button>`).join("") : `<div class="bb-vault-empty">No matching movesets.</div>`;
      }
      bindDynamicEvents(list);
    }

    function bindDynamicEvents(container) {
      if (!container) return;
      const onAll = (sel, fn) => container.querySelectorAll(sel).forEach((el) => el.addEventListener("click", () => fn(el)));
      onAll("[data-vault-set-a]", (el) => { state.sideAId = el.getAttribute("data-vault-set-a"); state.clipA = ""; ensureSheet(state.sideAId).then(() => { if (state.open && state.tab === "cel") renderStageCards(); }); renderList(); renderStageCards(); });
      onAll("[data-vault-set-b]", (el) => { state.compareMode = true; state.sideBId = el.getAttribute("data-vault-set-b"); state.clipB = ""; ensureSheet(state.sideBId).then(() => { if (state.open && state.tab === "cel") renderStageCards(); }); renderList(); renderMain(); });
      onAll("[data-vault-clip-side]", (el) => { if (el.getAttribute("data-vault-clip-side") === "A") state.clipA = el.getAttribute("data-vault-clip"); else state.clipB = el.getAttribute("data-vault-clip"); renderStageCards(); });
      onAll("[data-vault-select-omni]", (el) => { state.selectedOmniId = el.getAttribute("data-vault-select-omni"); ensureOmniProfile(state.selectedOmniId); renderList(); renderMain(); });
      onAll("[data-vault-select-moveset],[data-vault-jump-moveset]", (el) => { state.selectedMovesetId = el.getAttribute("data-vault-select-moveset") || el.getAttribute("data-vault-jump-moveset"); if (state.tab !== "kg") { state.tab = "kg"; render(); } else { renderList(); renderMain(); } });
      onAll("[data-vault-select-biome]", (el) => { state.selectedBiomeId = el.getAttribute("data-vault-select-biome"); renderList(); renderMain(); });
      onAll("[data-vault-open-pack]", (el) => { state.sideAId = el.getAttribute("data-vault-open-pack"); state.clipA = ""; state.tab = "cel"; ensureSheet(state.sideAId).then(() => { if (state.open && state.tab === "cel") renderStageCards(); }); render(); });
      onAll("[data-vault-play-hero]", (el) => {
        const id = el.getAttribute("data-vault-play-hero");
        const pInfo = ((state.graph && state.graph.packs) || []).find((p) => p.id === id) || { id, label: id, family: "biped" };
        const rec = state.sheetCache.get(id);
        if (A.abSandbox && A.abSandbox.setPlayableHero) {
          A.abSandbox.setPlayableHero(id, rec && rec.ready ? rec.meta : null, rec && rec.ready ? rec.img : null, Object.assign({}, pInfo, { celBaseUrl: state.celBaseUrl }));
        }
      });
      onAll("[data-vault-spawn-foe]", (el) => {
        const id = el.getAttribute("data-vault-spawn-foe");
        const pInfo = ((state.graph && state.graph.packs) || []).find((p) => p.id === id) || { id, label: id, family: "quadruped" };
        const rec = state.sheetCache.get(id);
        if (A.abSandbox && A.abSandbox.setSandboxFoe) {
          A.abSandbox.setSandboxFoe(id, rec && rec.ready ? rec.meta : null, rec && rec.ready ? rec.img : null, Object.assign({}, pInfo, { celBaseUrl: state.celBaseUrl }));
        }
      });
      onAll("[data-vault-use-biome]", (el) => {
        const bid = el.getAttribute("data-vault-use-biome");
        const g = state.graph || {};
        const bObj = (g.biomes || []).find((b) => b.id === bid);
        const props = (g.worldProps || []).filter((wp) => wp.biome === bid);
        if (bObj && A.abSandbox && A.abSandbox.setSandboxBiome) {
          A.abSandbox.setSandboxBiome(bObj, props, state.celBaseUrl);
        }
      });
      onAll("[data-vault-open-omni]", (el) => { state.selectedOmniId = el.getAttribute("data-vault-open-omni"); state.tab = "omni"; ensureOmniProfile(state.selectedOmniId); render(); });
      onAll("[data-vault-action]", (el) => {
        const act = el.getAttribute("data-vault-action");
        if (act === "toggle-pause") state.paused = !state.paused;
        else if (act === "toggle-compare") state.compareMode = !state.compareMode;
        else if (act === "cycle-speed") state.speed = state.speed === 1 ? 0.5 : (state.speed === 0.5 ? 0.25 : 1);
        else if (act === "toggle-flip") state.flipH = !state.flipH;
        else if (act === "toggle-landmarks") state.showLandmarks = !state.showLandmarks;
        else if (act === "toggle-qa") state.showQa = !state.showQa;
        renderMain();
      });
    }

    function render() {
      const overlay = getEl("abAnimVault");
      if (!overlay) return;
      overlay.classList.toggle("hidden", !state.open);
      if (!state.open) return;
      const s = (state.graph && state.graph.summary) || {}, fams = (state.graph && state.graph.families) || [];
      const famOpts = `<option value="all">All Families</option>` + fams.map((f) => `<option value="${esc(f.id)}" ${state.familyFilter === f.id ? "selected" : ""}>${esc(f.label)} (${f.celPackCount})</option>`).join("");
      const sourceRow = state.tab === "cel" ? `<select id="vaultSourceSel" class="bb-vault-select" aria-label="Filter cel packs by source"><option value="all" ${state.sourceFilter === "all" ? "selected" : ""}>All Sources</option><option value="glb-toon-bake" ${state.sourceFilter === "glb-toon-bake" ? "selected" : ""}>GLB Toon Bake</option><option value="glb-prop-bake" ${state.sourceFilter === "glb-prop-bake" ? "selected" : ""}>GLB Prop Bake</option><option value="nano-banana" ${state.sourceFilter === "nano-banana" ? "selected" : ""}>Nano Banana</option><option value="premade-2d-import" ${state.sourceFilter === "premade-2d-import" ? "selected" : ""}>Premade 2D</option></select>` : "";
      const filterSecond = state.tab === "kg"
        ? `<select id="vaultPhaseSel" class="bb-vault-select" aria-label="Filter movesets by phase">${["all", "anticipation", "locomotion", "engagement", "contact", "recovery", "payoff", "vfx"].map((ph) => `<option value="${ph}" ${state.phaseFilter === ph ? "selected" : ""}>${ph === "all" ? "All Phases" : ph}</option>`).join("")}</select>`
        : (state.tab === "biomes" ? "" : `<select id="vaultFamilySel" class="bb-vault-select" aria-label="Filter by family">${famOpts}</select>`);
      const offlineBanner = !state.liveConnected && state.loaded ? `<div class="bb-vault-banner">Local bundled view (${s.celPackCount || 0} Blink packs). Open <strong>http://pocket-cloud.local:8080/blink-breaker/?dev=1&amp;vault=1</strong> for full Vault, Biomes, Omni Directors &amp; Moveset KG.</div>` : "";
      overlay.innerHTML = `<header class="bb-vault-header">
        <div class="bb-vault-brand"><h2 class="bb-vault-title">ANIMATION VAULT</h2><span class="bb-vault-stats">${s.celPackCount || 0} packs · ${s.worldPropCount || 0} props · ${s.omniDirectorCount || 0} Omni · ${s.movesetCount || 0} movesets</span></div>
        <nav class="bb-vault-tabs" aria-label="Animation Vault sections">
          <button type="button" class="bb-vault-tab ${state.tab === "cel" ? "is-active" : ""}" data-vault-tab="cel" aria-label="Browse Cel Packs">CEL PACKS</button>
          <button type="button" class="bb-vault-tab ${state.tab === "biomes" ? "is-active" : ""}" data-vault-tab="biomes" aria-label="Browse Biomes and World Props">BIOMES</button>
          <button type="button" class="bb-vault-tab ${state.tab === "omni" ? "is-active" : ""}" data-vault-tab="omni" aria-label="Browse Omni Directors">OMNI DIRECTORS</button>
          <button type="button" class="bb-vault-tab ${state.tab === "kg" ? "is-active" : ""}" data-vault-tab="kg" aria-label="Browse Moveset Knowledge Graph">MOVESET KG</button>
          <button type="button" class="bb-vault-close" id="btnVaultClose" aria-label="Close Animation Vault">CLOSE</button>
        </nav>
      </header>${offlineBanner}
      <div class="bb-vault-body">
        <aside class="bb-vault-sidebar">
          <div class="bb-vault-filters"><input id="vaultSearchInput" class="bb-vault-input" type="search" value="${esc(state.search)}" placeholder="Search packs, movesets, Omni..." aria-label="Search animation vault" /><div class="bb-vault-filter-row">${sourceRow}${filterSecond}</div></div>
          <div id="vaultList" class="bb-vault-list"></div>
        </aside>
        <main id="vaultMain" class="bb-vault-main"></main>
      </div>`;
      overlay.querySelectorAll("[data-vault-tab]").forEach((btn) => btn.addEventListener("click", () => { state.tab = btn.getAttribute("data-vault-tab"); render(); }));
      const onId = (id, ev, fn) => { const e = getEl(id); if (e) e.addEventListener(ev, fn); };
      onId("btnVaultClose", "click", close);
      onId("vaultSearchInput", "input", (ev) => { state.search = ev.target.value; renderList(); });
      onId("vaultSourceSel", "change", (ev) => { state.sourceFilter = ev.target.value; renderList(); });
      onId("vaultFamilySel", "change", (ev) => { state.familyFilter = ev.target.value; renderList(); });
      onId("vaultPhaseSel", "change", (ev) => { state.phaseFilter = ev.target.value; renderList(); });
      renderList(); renderMain(); startLoop();
    }

    function open(opts) {
      if (opts && opts.tab) state.tab = opts.tab;
      state.open = true;
      const btn = getEl("btnAbVault"); if (btn) btn.classList.add("bb-ab-on");
      render();
      if (!state.loaded) loadData(); else { ensureSheet(state.sideAId); ensureSheet(state.sideBId); }
      return true;
    }
    function close() {
      state.open = false;
      const btn = getEl("btnAbVault"); if (btn) btn.classList.remove("bb-ab-on");
      const overlay = getEl("abAnimVault"); if (overlay) overlay.classList.add("hidden");
      return true;
    }
    A.abAnimVault = {
      get active() { return state.open; },
      open, close, toggle: () => (state.open ? close() : open()),
      reload: () => { state.loaded = false; return loadData(); },
      getState: () => ({ open: state.open, tab: state.tab, liveConnected: state.liveConnected, sideAId: state.sideAId, sideBId: state.sideBId, packCount: ((state.graph && state.graph.packs) || []).length, omniCount: getOmniEntries().length, movesetCount: ((state.graph && state.graph.movesets) || []).length }),
    };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
