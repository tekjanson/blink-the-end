(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  const esc = (v) => String(v == null ? "" : v)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const isPropPack = (p) => Boolean(p && (p.sourceType === "glb-prop-bake" || p.sourceType === "glb-prop-nano" || /^prop-|^biome-/.test(String(p.id || ""))));
  const srcCls = (s) => (s === "glb-nano-restyle" ? "is-nano3d" : (s === "glb-toon-bake" || s === "glb-prop-bake" || s === "glb-prop-nano" ? "is-glb" : (s === "premade-2d-import" ? "is-premade" : (s === "omni-director" ? "is-omni" : "is-nano"))));
  const srcLbl = (s) => (s === "glb-nano-restyle" ? "NANO 3D" : (s === "glb-prop-nano" || s === "glb-prop-bake" ? "PROP" : (s === "glb-toon-bake" ? "GLB" : (s === "premade-2d-import" ? "2D" : (s === "omni-director" ? "OMNI" : "NANO")))));
  const isCompactViewport = () => (typeof window !== "undefined" ? (window.innerWidth < 960 || window.innerHeight < 540) : false);
  const FAMILY_ORDER = ["all", "quadruped", "aquatic", "biped", "mech", "arachnid", "insect", "serpentine", "crustacean", "hopper", "avian", "vfx", "props"];
  const FAMILY_LABELS = { all: "ALL", quadruped: "QUADRUPED", aquatic: "AQUATIC", biped: "BIPED", mech: "MECH", arachnid: "ARACHNID", insect: "INSECT", serpentine: "SERPENTINE", crustacean: "CRUSTACEAN", hopper: "HOPPER", avian: "AVIAN", vfx: "VFX", props: "PROPS" };

  root.BlinkClient.attachAbAnimVault = function attachAbAnimVault(A) {
    const state = {
      open: false, loaded: false, loading: false, liveConnected: false,
      tab: "cel", inspecting: false, compareMode: false, paused: false, speed: 1.0, flipH: false,
      showLandmarks: true, showQa: false, thumbMode: "idle",
      sourceFilter: "all", familyFilter: "all", phaseFilter: "all", search: "",
      sideAId: "", sideBId: "", clipA: "", clipB: "",
      selectedOmniId: "", selectedMovesetId: "paired-clash", selectedBiomeId: "boston-industrial",
      animTime: 0, lastFrameMs: 0, rafId: 0, toastMsg: "", toastTimer: 0,
      graph: null, omniIndex: null,
      sheetCache: new Map(), omniProfileCache: new Map(),
      celBaseUrl: "/video-studio/api/cel-sheets",
      omniBaseUrl: "/video-studio/api/omni-directors",
    };

    const thumbs = (root.BlinkClient.VaultThumbs && root.BlinkClient.VaultThumbs.createAbVaultThumbs)
      ? root.BlinkClient.VaultThumbs.createAbVaultThumbs({
          ensureSheet: (id) => ensureSheet(id),
          getSheet: (id) => state.sheetCache.get(id) || null,
          getScrollRoot: () => getEl("vaultMain"),
        })
      : null;

    const getEl = (id) => (typeof document !== "undefined" ? document.getElementById(id) : null);
    const getAllPacks = () => (state.graph && Array.isArray(state.graph.packs) ? state.graph.packs : []);
    const getCreaturePacks = () => getAllPacks().filter((p) => !isPropPack(p));
    const getOmniEntries = () => {
      const idx = state.omniIndex && Array.isArray(state.omniIndex.entries) ? state.omniIndex.entries : [];
      return idx.length ? idx : ((state.graph && Array.isArray(state.graph.omniDirectors)) ? state.graph.omniDirectors : []);
    };

    function showToast(msg) {
      state.toastMsg = String(msg || "");
      const el = getEl("vaultToast");
      if (el) { el.textContent = state.toastMsg; el.classList.remove("hidden"); }
      if (state.toastTimer) clearTimeout(state.toastTimer);
      state.toastTimer = setTimeout(() => {
        state.toastMsg = "";
        const t = getEl("vaultToast");
        if (t) t.classList.add("hidden");
      }, 1900);
    }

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
        if (A.abSandbox && A.abSandbox.setEcologyGraph) A.abSandbox.setEcologyGraph(gRes);
      } else {
        state.liveConnected = false;
        state.celBaseUrl = "./assets/cel-sheets";
        const reg = await fetchJson("./assets/cel-sheets/cast-registry.json");
        const localPacks = [];
        for (const [id, meta] of Object.entries((reg && reg.entries) || {})) {
          if (!meta || !Array.isArray(meta.targets) || (!meta.targets.includes("blink-the-end") && !meta.targets.includes("blink-breaker"))) continue;
          localPacks.push({
            id, label: meta.label || id,
            family: /hero|marcy|arthur|lexi|miller/.test(id) ? "biped" : (/^fx-/.test(id) ? "vfx" : "mech"),
            sourceType: "nano-banana", frameCount: 12, frameW: 256, frameH: 256, hd: false,
            clips: ["idle", "walk", "run"], movesets: [], qaScore: null, qaPass: null,
          });
        }
        state.graph = {
          ok: true,
          summary: { celPackCount: localPacks.length, worldPropCount: 0, omniDirectorCount: 0, movesetCount: 0 },
          families: [], movesets: [], packs: localPacks, biomes: [], worldProps: [], omniDirectors: [],
        };
        state.omniIndex = { entries: [] };
      }

      const creatures = getCreaturePacks();
      const pool = creatures.length ? creatures : getAllPacks();
      if (!state.sideAId && pool.length) state.sideAId = (pool.find((p) => p.id === "grasshopper-mouse") || pool.find((p) => p.id === "glb-triceratops") || pool.find((p) => p.id === "glb-wolf") || pool[0]).id;
      if (!state.sideBId && pool.length) state.sideBId = (pool.find((p) => p.id === "bark-scorpion") || pool.find((p) => p.id !== state.sideAId) || pool[0]).id;
      const omnis = getOmniEntries();
      if (!state.selectedOmniId && omnis.length) state.selectedOmniId = omnis[0].id;
      state.loaded = true;
      state.loading = false;
      if (state.inspecting) {
        ensureSheet(state.sideAId);
        ensureSheet(state.sideBId);
      }
      if (state.selectedOmniId) ensureOmniProfile(state.selectedOmniId);
      render();
    }

    function ensureSheet(packId) {
      if (!packId) return Promise.resolve(null);
      const existing = state.sheetCache.get(packId);
      if (existing) return existing.promise || Promise.resolve(existing);
      const rec = { loading: true, ready: false, meta: null, img: null, error: false, promise: null };
      rec.promise = fetchJson(state.celBaseUrl + "/" + encodeURIComponent(packId) + "/" + encodeURIComponent(packId) + "-cel12.json")
        .then((meta) => {
          if (!meta || !meta.image) { rec.loading = false; rec.error = true; return null; }
          rec.meta = meta;
          return new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = "anonymous";
            rec.img = img;
            img.onload = () => {
              rec.loading = false;
              rec.ready = true;
              if (!A.celPlayer && root.PocketCelPlayer && root.PocketCelPlayer.createCelPlayer) {
                A.celPlayer = root.PocketCelPlayer.createCelPlayer({ baseUrl: "./assets/cel-sheets" });
              }
              if (A.celPlayer && A.celPlayer.registerSheet) A.celPlayer.registerSheet(packId, meta, img);
              if (state.open && state.tab === "cel" && state.inspecting) renderStageCards();
              resolve(rec);
            };
            img.onerror = () => { rec.loading = false; rec.error = true; resolve(null); };
            img.src = state.celBaseUrl + "/" + encodeURIComponent(packId) + "/" + encodeURIComponent(meta.image);
          });
        })
        .catch(() => { rec.loading = false; rec.error = true; return null; });
      state.sheetCache.set(packId, rec);
      return rec.promise;
    }

    async function ensureOmniProfile(omniId) {
      if (!omniId || !state.liveConnected || state.omniProfileCache.has(omniId)) return;
      state.omniProfileCache.set(omniId, { loading: true });
      const prof = await fetchJson(state.omniBaseUrl + "/" + encodeURIComponent(omniId) + "/director-profile.json");
      state.omniProfileCache.set(omniId, prof || { error: true });
      if (state.open && state.tab === "omni") renderMain();
    }

    function countByFamily() {
      const counts = { all: 0, props: 0 };
      const all = getAllPacks();
      for (let i = 0; i < all.length; i += 1) {
        const p = all[i];
        if (isPropPack(p)) { counts.props += 1; continue; }
        counts.all += 1;
        counts[p.family] = (counts[p.family] || 0) + 1;
      }
      return counts;
    }

    function filteredPacks() {
      const q = state.search.trim().toLowerCase();
      return getAllPacks().filter((p) => {
        const prop = isPropPack(p);
        if (state.familyFilter === "props") { if (!prop) return false; }
        else {
          if (prop) return false;
          if (state.familyFilter !== "all" && p.family !== state.familyFilter) return false;
        }
        if (state.sourceFilter !== "all" && p.sourceType !== state.sourceFilter) return false;
        return !q || (p.id + " " + p.label + " " + p.family + " " + (p.clips || []).join(" ") + " " + (p.movesets || []).join(" ")).toLowerCase().indexOf(q) >= 0;
      });
    }

    function filteredOmnis() {
      const q = state.search.trim().toLowerCase();
      return getOmniEntries().filter((o) => {
        if (state.familyFilter !== "all" && state.familyFilter !== "props" && o.family !== state.familyFilter) return false;
        return !q || (o.id + " " + (o.creatureA || "") + " " + (o.creatureB || "") + " " + (o.action || "") + " " + (o.family || "")).toLowerCase().indexOf(q) >= 0;
      });
    }

    function filteredMovesets() {
      const q = state.search.trim().toLowerCase();
      return ((state.graph && state.graph.movesets) || []).filter((m) => {
        if (state.phaseFilter !== "all" && m.phase !== state.phaseFilter) return false;
        return !q || (m.id + " " + m.label + " " + m.phase + " " + (m.cameraGrammar || "")).toLowerCase().indexOf(q) >= 0;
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
      const scale = Math.min((W - 28) / fw, (H - 28) / fh);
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
        }
      }
      ctx.restore();
      ctx.fillStyle = "rgba(15,23,42,0.82)"; ctx.fillRect(8, 8, 170, 22);
      ctx.fillStyle = "#e2e8f0"; ctx.font = "800 11px ui-monospace, monospace";
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(clipName + " · f" + frameIdx + " (" + (fi + 1) + "/" + frames.length + ")", 14, 19);
    }

    function tickLoop(now) {
      if (!state.open) { state.rafId = 0; return; }
      if (!state.lastFrameMs) state.lastFrameMs = now;
      const dt = Math.min(0.1, Math.max(0, (now - state.lastFrameMs) / 1000));
      state.lastFrameMs = now;
      if (!state.paused && state.tab === "cel") state.animTime += dt * state.speed;
      if (state.tab === "cel" && state.inspecting) {
        drawPackCanvas(getEl("vaultCanvasA"), state.sideAId, state.clipA);
        if (state.compareMode) drawPackCanvas(getEl("vaultCanvasB"), state.sideBId, state.clipB);
      } else if (state.tab === "cel" && !state.inspecting && thumbs) {
        thumbs.tick(now, state.thumbMode, state.animTime);
      }
      state.rafId = root.requestAnimationFrame ? root.requestAnimationFrame(tickLoop) : 0;
    }

    function startLoop() {
      if (state.rafId || !root.requestAnimationFrame) return;
      state.lastFrameMs = 0;
      state.rafId = root.requestAnimationFrame(tickLoop);
    }

    function bindImgFallbacks(container) {
      if (!container) return;
      container.querySelectorAll("img[data-fallback]").forEach((img) => {
        img.addEventListener("error", () => {
          const fb = img.getAttribute("data-fallback");
          if (fb && img.getAttribute("src") !== fb) {
            img.removeAttribute("data-fallback");
            img.src = fb;
          }
        });
      });
    }

    const chipBtns = (items, cls, attr, fmt) => items.map((x) =>
      '<button type="button" class="bb-vault-chip ' + cls + '" ' + attr + '="' + esc(x) + '" aria-label="' + esc(fmt(x)) + '">' + esc(fmt(x)) + "</button>"
    ).join("");

    function packThumbUrl(packId) {
      return state.liveConnected
        ? state.celBaseUrl + "/" + encodeURIComponent(packId) + "/seed.png"
        : state.celBaseUrl + "/" + encodeURIComponent(packId) + "-cel12.png";
    }

    function packFallbackUrl(packId) {
      return state.celBaseUrl + "/" + encodeURIComponent(packId) + "/" + encodeURIComponent(packId) + "-cel12.png";
    }

    function packCardHtml(side, packId, clipPref) {
      const pack = getAllPacks().find((p) => p.id === packId);
      if (!pack) return '<div class="bb-vault-card"><div class="bb-vault-empty">Select a creature pack.</div></div>';
      const rec = state.sheetCache.get(packId);
      const clips = (rec && rec.meta && rec.meta.clips) ? Object.keys(rec.meta.clips) : (pack.clips || []);
      const activeClip = (clipPref && clips.indexOf(clipPref) >= 0) ? clipPref : (clips[0] || "");
      const qaTxt = typeof pack.qaScore === "number" ? "QA " + pack.qaScore : "QA —";
      const clipBtns = clips.map((cn) => '<button type="button" class="bb-vault-btn ' + (cn === activeClip ? "is-active" : "") + '" data-vault-clip-side="' + side + '" data-vault-clip="' + esc(cn) + '" aria-label="Preview ' + esc(cn) + '">' + esc(cn) + "</button>").join("");
      const msChips = chipBtns(pack.movesets || [], "is-pair", "data-vault-jump-moveset", (m) => m);
      const qaHtml = state.showQa && state.liveConnected ? '<img class="bb-vault-qa-img" src="' + esc(state.celBaseUrl + "/" + encodeURIComponent(pack.id) + "/" + encodeURIComponent(pack.id) + "-cel12-qa.png") + '" alt="QA sheet for ' + esc(pack.label) + '" />' : "";
      return '<div class="bb-vault-card ' + (side === "A" ? "is-side-a" : "is-side-b") + '">' +
        '<div class="bb-vault-card-head">' +
          '<h3 class="bb-vault-card-title">' + (state.compareMode ? side + " · " : "") + esc(pack.label) + "</h3>" +
          '<div class="bb-vault-item-meta">' +
            '<span class="bb-vault-badge ' + srcCls(pack.sourceType) + '">' + esc(srcLbl(pack.sourceType)) + "</span>" +
            '<span class="bb-vault-badge">' + esc(pack.family) + "</span>" +
            '<span class="bb-vault-badge">' + pack.frameCount + "f</span>" +
            '<span class="bb-vault-badge ' + (pack.qaPass ? "is-pass" : "is-warn") + '">' + esc(qaTxt) + "</span>" +
            '<button type="button" class="bb-vault-btn is-play" data-vault-play-hero="' + esc(pack.id) + '" aria-label="Play as ' + esc(pack.label) + '">PLAY</button>' +
            '<button type="button" class="bb-vault-btn is-foe" data-vault-spawn-foe="' + esc(pack.id) + '" aria-label="Spawn ' + esc(pack.label) + ' as foe">FOE</button>' +
          "</div>" +
        "</div>" +
        '<div class="bb-vault-canvas-wrap"><canvas id="vaultCanvas' + side + '" class="bb-vault-canvas" width="400" height="400"></canvas></div>' +
        '<div class="bb-vault-clips">' + clipBtns + "</div>" +
        (msChips ? '<div class="bb-vault-section-lbl">Movesets</div><div class="bb-vault-chips">' + msChips + "</div>" : "") +
        qaHtml +
      "</div>";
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

    function getCastCount(packId) {
      const cast = (A._abSandboxCast && Array.isArray(A._abSandboxCast)) ? A._abSandboxCast : [];
      if (!packId) return cast.length;
      let n = 0;
      for (let i = 0; i < cast.length; i += 1) if (cast[i].id === packId) n += 1;
      return n;
    }

    function creatureTilesHtml(items) {
      if (!items.length) return '<div class="bb-vault-empty">No matching creatures. Try clearing search or picking ALL.</div>';
      return items.map((p) => {
        const clipCount = Array.isArray(p.clips) ? p.clips.length : 0;
        const cnt = getCastCount(p.id);
        return '<div class="bb-vault-tile">' +
          '<button type="button" class="bb-vault-thumb-btn" data-vault-inspect-pack="' + esc(p.id) + '" aria-label="Inspect ' + esc(p.label) + '">' +
            '<img class="bb-vault-thumb" src="' + esc(packThumbUrl(p.id)) + '" data-fallback="' + esc(packFallbackUrl(p.id)) + '" loading="lazy" alt="' + esc(p.label) + '" />' +
            '<canvas class="bb-vault-thumb-canvas" data-thumb-pack="' + esc(p.id) + '" width="220" height="165"></canvas>' +
            '<span class="bb-vault-tile-src ' + srcCls(p.sourceType) + '">' + esc(srcLbl(p.sourceType)) + "</span>" +
            (cnt > 0 ? '<span class="bb-vault-tile-cnt">×' + cnt + "</span>" : "") +
          "</button>" +
          '<div class="bb-vault-tile-info">' +
            '<div class="bb-vault-tile-name">' + esc(p.label) + "</div>" +
            '<div class="bb-vault-tile-sub">' + esc(p.family) + " · " + clipCount + (clipCount === 1 ? " move" : " moves") + "</div>" +
          "</div>" +
          '<div class="bb-vault-tile-actions">' +
            '<button type="button" class="bb-vault-btn is-play" data-vault-play-hero="' + esc(p.id) + '" aria-label="Play as ' + esc(p.label) + '">PLAY</button>' +
            '<button type="button" class="bb-vault-btn is-foe ' + (cnt > 0 ? "is-active" : "") + '" data-vault-spawn-foe="' + esc(p.id) + '" aria-label="Add ' + esc(p.label) + ' to test cell">+ ADD</button>' +
            '<button type="button" class="bb-vault-btn" data-vault-inspect-pack="' + esc(p.id) + '" aria-label="View moves for ' + esc(p.label) + '">VIEW</button>' +
          "</div>" +
        "</div>";
      }).join("");
    }

    function renderCreaturesGallery(main) {
      const counts = countByFamily();
      const famChips = FAMILY_ORDER.filter((fid) => fid === "all" || (counts[fid] || 0) > 0).map((fid) => {
        const lbl = (FAMILY_LABELS[fid] || fid.toUpperCase()) + " " + (counts[fid] || 0);
        return '<button type="button" class="bb-vault-fchip ' + (state.familyFilter === fid ? "is-active" : "") + '" data-vault-fam="' + esc(fid) + '" aria-label="Filter ' + esc(lbl) + '">' + esc(lbl) + "</button>";
      }).join("");
      const thumbModes = (thumbs && thumbs.MODES) || ["still", "idle", "walk", "run", "attack", "jump", "death", "cycle"];
      const modeChips = thumbModes.map((m) =>
        '<button type="button" class="bb-vault-mchip ' + (state.thumbMode === m ? "is-active" : "") + '" data-vault-tmode="' + esc(m) + '" aria-label="Animate thumbnails on ' + esc(m) + '">' + esc(m.toUpperCase()) + "</button>"
      ).join("");

      main.innerHTML =
        '<div class="bb-vault-filterbar">' +
          '<input id="vaultSearchInput" class="bb-vault-input" type="search" value="' + esc(state.search) + '" placeholder="Search creatures, moves..." aria-label="Search creatures" />' +
          '<div class="bb-vault-chipstrip" role="tablist" aria-label="Filter by species family">' + famChips + "</div>" +
        "</div>" +
        '<div class="bb-vault-modestrip" role="tablist" aria-label="Thumbnail animation mode">' +
          '<span class="bb-vault-mode-lbl">ANIM:</span>' + modeChips +
        "</div>" +
        '<div class="bb-vault-grid">' + creatureTilesHtml(filteredPacks()) + "</div>";
      bindImgFallbacks(main);
      bindDynamicEvents(main);
      if (thumbs) thumbs.observeGrid(main.querySelector(".bb-vault-grid"), state.thumbMode);
      const inp = getEl("vaultSearchInput");
      if (inp) inp.addEventListener("input", (ev) => { state.search = ev.target.value; updateGalleryGridOnly(); });
    }

    function updateGalleryGridOnly() {
      const main = getEl("vaultMain");
      if (!main || state.tab !== "cel" || state.inspecting) return;
      const grid = main.querySelector(".bb-vault-grid");
      if (!grid) { renderCreaturesGallery(main); return; }
      grid.innerHTML = creatureTilesHtml(filteredPacks());
      bindImgFallbacks(grid);
      bindDynamicEvents(grid);
      if (thumbs) thumbs.observeGrid(grid, state.thumbMode);
    }

    function renderMain() {
      const main = getEl("vaultMain");
      if (!main) return;
      if (state.tab === "cel") {
        if (!state.inspecting) { renderCreaturesGallery(main); return; }
        main.innerHTML =
          '<div class="bb-vault-toolbar">' +
            '<button type="button" class="bb-vault-btn is-active" data-vault-action="back-gallery" aria-label="Back to creature gallery">← GALLERY</button>' +
            '<button type="button" class="bb-vault-btn ' + (state.paused ? "is-active" : "") + '" data-vault-action="toggle-pause" aria-label="Play or pause preview">' + (state.paused ? "▶ PLAY" : "⏸ PAUSE") + "</button>" +
            '<button type="button" class="bb-vault-btn ' + (state.compareMode ? "is-active" : "") + '" data-vault-action="toggle-compare" aria-label="Toggle single or compare mode">' + (state.compareMode ? "A vs B" : "SINGLE") + "</button>" +
            '<button type="button" class="bb-vault-btn" data-vault-action="cycle-speed" aria-label="Cycle playback speed">' + state.speed + "x</button>" +
            '<button type="button" class="bb-vault-btn ' + (state.flipH ? "is-active" : "") + '" data-vault-action="toggle-flip" aria-label="Flip horizontally">FLIP</button>' +
            '<button type="button" class="bb-vault-btn ' + (state.showLandmarks ? "is-active" : "") + '" data-vault-action="toggle-landmarks" aria-label="Toggle landmarks overlay">LM</button>' +
            '<button type="button" class="bb-vault-btn ' + (state.showQa ? "is-active" : "") + '" data-vault-action="toggle-qa" aria-label="Toggle QA sheet">QA</button>' +
          "</div>" +
          '<div id="vaultStageGrid" class="bb-vault-stage-grid ' + (state.compareMode ? "is-compare" : "") + '"></div>';
        bindDynamicEvents(main);
        renderStageCards();
        return;
      }

      if (state.tab === "biomes") {
        const g = state.graph || {};
        const bList = g.biomes || [];
        const b = bList.find((x) => x.id === state.selectedBiomeId) || bList[0];
        const pills = bList.map((x) => '<button type="button" class="bb-vault-fchip ' + (b && x.id === b.id ? "is-active" : "") + '" data-vault-select-biome="' + esc(x.id) + '" aria-label="Select biome ' + esc(x.label) + '">' + esc(x.label) + " (" + (x.propCount || 0) + ")</button>").join("");
        if (!b) { main.innerHTML = '<div class="bb-vault-empty">Biome Vault is available on Pocket Cloud.</div>'; return; }
        const props = (g.worldProps || []).filter((wp) => wp.biome === b.id);
        const chars = getCreaturePacks().filter((p) => (b.families || []).indexOf(p.family) >= 0);
        const propCards = props.map((wp) => '<div class="bb-vault-prop-card">' +
          '<img class="bb-vault-prop-img" src="' + esc(packThumbUrl(wp.id)) + '" data-fallback="' + esc(packFallbackUrl(wp.id)) + '" loading="lazy" alt="' + esc(wp.label) + '" />' +
          '<div class="bb-vault-tile-name">' + esc(wp.label) + "</div>" +
          '<button type="button" class="bb-vault-btn" data-vault-inspect-pack="' + esc(wp.id) + '" aria-label="Inspect ' + esc(wp.label) + '">VIEW</button>' +
        "</div>").join("");
        const charChips = chars.slice(0, 14).map((p) => '<button type="button" class="bb-vault-chip is-pack" data-vault-play-hero="' + esc(p.id) + '" aria-label="Play as ' + esc(p.label) + '">▶ ' + esc(p.label) + "</button>").join("");
        main.innerHTML = '<div class="bb-vault-filterbar"><div class="bb-vault-chipstrip">' + pills + "</div></div>" +
          '<div class="bb-vault-card">' +
            '<div class="bb-vault-card-head"><h3 class="bb-vault-card-title">' + esc(b.label) + '</h3><button type="button" class="bb-vault-btn is-play" data-vault-use-biome="' + esc(b.id) + '" aria-label="Play inside ' + esc(b.label) + '">PLAY IN THIS BIOME</button></div>' +
            '<div class="bb-vault-item-meta">' + esc(b.summary || "") + "</div>" +
            '<div class="bb-vault-section-lbl">World Props (' + props.length + ')</div><div class="bb-vault-props-grid">' + (propCards || '<div class="bb-vault-empty">No props yet.</div>') + "</div>" +
            '<div class="bb-vault-section-lbl">Playable Cast (' + chars.length + ')</div><div class="bb-vault-chips">' + (charChips || '<span class="bb-vault-item-meta">No cast packs yet</span>') + "</div>" +
          "</div>";
        bindImgFallbacks(main);
        bindDynamicEvents(main);
        return;
      }

      if (state.tab === "omni") {
        const omnis = filteredOmnis();
        const entry = omnis.find((o) => o.id === state.selectedOmniId) || omnis[0];
        const pills = omnis.map((o) => '<button type="button" class="bb-vault-fchip ' + (entry && o.id === entry.id ? "is-active" : "") + '" data-vault-select-omni="' + esc(o.id) + '" aria-label="Select Omni study ' + esc(o.id) + '">' + esc((o.creatureA || o.id) + " vs " + (o.creatureB || "")) + "</button>").join("");
        if (!entry) { main.innerHTML = '<div class="bb-vault-filterbar"><div class="bb-vault-chipstrip">' + pills + '</div></div><div class="bb-vault-empty">No Omni studies available here.</div>'; return; }
        const prof = state.omniProfileCache.get(entry.id) || {};
        const ip = prof.interactionProfile || {}, cp = prof.cameraProfile || {};
        const base = state.omniBaseUrl + "/" + encodeURIComponent(entry.id);
        main.innerHTML = '<div class="bb-vault-filterbar"><div class="bb-vault-chipstrip">' + pills + "</div></div>" +
          '<div class="bb-vault-card">' +
            '<div class="bb-vault-card-head"><h3 class="bb-vault-card-title">' + esc(entry.creatureA || entry.id) + " vs " + esc(entry.creatureB || "Target") + '</h3><span class="bb-vault-badge is-omni">' + esc(entry.action || "clash") + " · " + esc(entry.family || "") + "</span></div>" +
            '<div class="bb-vault-omni-grid">' +
              '<video class="bb-vault-video" src="' + esc(base) + '/omni-director-ref.mp4" controls muted loop playsinline aria-label="Omni study video"></video>' +
              '<div class="bb-vault-kv-grid">' +
                '<div class="bb-vault-kv"><div class="bb-vault-kv-k">Contact</div><div class="bb-vault-kv-v">' + esc(ip.contactAtSec != null ? ip.contactAtSec : (entry.contactAtSec != null ? entry.contactAtSec : "—")) + "s</div></div>" +
                '<div class="bb-vault-kv"><div class="bb-vault-kv-k">Recoil</div><div class="bb-vault-kv-v">' + esc(ip.recoilAtSec != null ? ip.recoilAtSec : "—") + "s</div></div>" +
                '<div class="bb-vault-kv"><div class="bb-vault-kv-k">Pan Span</div><div class="bb-vault-kv-v">' + esc(cp.panSpanPx != null ? cp.panSpanPx : "—") + " px</div></div>" +
                '<div class="bb-vault-kv"><div class="bb-vault-kv-k">Cost</div><div class="bb-vault-kv-v">' + (entry.costUsd ? "$" + Number(entry.costUsd).toFixed(2) : "—") + "</div></div>" +
              "</div>" +
            "</div>" +
            '<img class="bb-vault-pose-img" src="' + esc(base) + '/omni-ref-poses.png" loading="lazy" alt="Pose sheet for ' + esc(entry.id) + '" />' +
          "</div>";
        bindDynamicEvents(main);
        return;
      }

      const g = state.graph || {}, fams = g.families || [], msList = filteredMovesets();
      const ms = msList.find((m) => m.id === state.selectedMovesetId) || msList[0];
      const msPills = msList.slice(0, 40).map((m) => '<button type="button" class="bb-vault-fchip ' + (ms && m.id === ms.id ? "is-active" : "") + '" data-vault-select-moveset="' + esc(m.id) + '" aria-label="Select moveset ' + esc(m.label) + '">' + esc(m.label) + "</button>").join("");
      const famHtml = fams.map((f) => '<div class="bb-vault-fam-card ' + (!(f.celPackCount > 0) ? "is-gap" : "") + '"><div class="bb-vault-fam-name">' + esc(f.label) + "</div><div>" + f.celPackCount + " packs · " + f.motionRefCount + " refs</div></div>").join("");
      const mPacks = ms ? getCreaturePacks().filter((p) => (p.movesets || []).indexOf(ms.id) >= 0) : [];
      const pChips = mPacks.map((p) => '<button type="button" class="bb-vault-chip is-pack" data-vault-play-hero="' + esc(p.id) + '" aria-label="Play as ' + esc(p.label) + '">▶ ' + esc(p.label) + "</button>").join("");
      main.innerHTML = '<div class="bb-vault-filterbar"><div class="bb-vault-chipstrip">' + msPills + "</div></div>" +
        (ms ? '<div class="bb-vault-card"><div class="bb-vault-card-head"><h3 class="bb-vault-card-title">' + esc(ms.label) + '</h3><span class="bb-vault-badge is-omni">' + esc(ms.phase) + " · " + esc(ms.cameraGrammar || "") + "</span></div>" +
          '<div class="bb-vault-section-lbl">Playable Creatures (' + mPacks.length + ')</div><div class="bb-vault-chips">' + (pChips || '<span class="bb-vault-item-meta">No packs tagged yet</span>') + "</div>" +
          '<div class="bb-vault-section-lbl">Transitions</div><div class="bb-vault-chips">' + (chipBtns(ms.transitionsTo || [], "is-trans", "data-vault-jump-moveset", (t) => t + " →") || "—") + "</div>" +
        "</div>" : "") +
        '<div class="bb-vault-card"><div class="bb-vault-section-lbl">Family Coverage (' + fams.length + ')</div><div class="bb-vault-families">' + famHtml + "</div></div>";
      bindDynamicEvents(main);
    }

    function bindDynamicEvents(container) {
      if (!container) return;
      const onAll = (sel, fn) => container.querySelectorAll(sel).forEach((el) => el.addEventListener("click", () => fn(el)));
      onAll("[data-vault-fam]", (el) => { state.familyFilter = el.getAttribute("data-vault-fam"); renderMain(); });
      onAll("[data-vault-tmode]", (el) => { state.thumbMode = el.getAttribute("data-vault-tmode") || "idle"; state.animTime = 0; renderMain(); });
      onAll("[data-vault-inspect-pack]", (el) => {
        state.sideAId = el.getAttribute("data-vault-inspect-pack");
        state.clipA = "";
        state.inspecting = true;
        ensureSheet(state.sideAId).then(() => { if (state.open && state.tab === "cel" && state.inspecting) renderStageCards(); });
        renderMain();
      });
      onAll("[data-vault-clip-side]", (el) => { if (el.getAttribute("data-vault-clip-side") === "A") state.clipA = el.getAttribute("data-vault-clip"); else state.clipB = el.getAttribute("data-vault-clip"); renderStageCards(); });
      onAll("[data-vault-select-omni]", (el) => { state.selectedOmniId = el.getAttribute("data-vault-select-omni"); ensureOmniProfile(state.selectedOmniId); renderMain(); });
      onAll("[data-vault-select-moveset],[data-vault-jump-moveset]", (el) => { state.selectedMovesetId = el.getAttribute("data-vault-select-moveset") || el.getAttribute("data-vault-jump-moveset"); if (state.tab !== "kg") { state.tab = "kg"; render(); } else { renderMain(); } });
      onAll("[data-vault-select-biome]", (el) => { state.selectedBiomeId = el.getAttribute("data-vault-select-biome"); renderMain(); });
      onAll("[data-vault-play-hero]", (el) => {
        const id = el.getAttribute("data-vault-play-hero");
        const pInfo = getAllPacks().find((p) => p.id === id) || { id, label: id, family: "biped" };
        const rec = state.sheetCache.get(id);
        if (A.abSandbox && A.abSandbox.setPlayableHero) A.abSandbox.setPlayableHero(id, rec && rec.ready ? rec.meta : null, rec && rec.ready ? rec.img : null, Object.assign({}, pInfo, { celBaseUrl: state.celBaseUrl }));
      });
      onAll("[data-vault-spawn-foe]", (el) => {
        const id = el.getAttribute("data-vault-spawn-foe");
        const pInfo = getAllPacks().find((p) => p.id === id) || { id, label: id, family: "quadruped" };
        const rec = state.sheetCache.get(id);
        if (A.abSandbox) {
          const fn = A.abSandbox.addSandboxNpc || A.abSandbox.setSandboxFoe;
          fn(id, rec && rec.ready ? rec.meta : null, rec && rec.ready ? rec.img : null, Object.assign({}, pInfo, { celBaseUrl: state.celBaseUrl }));
          const total = getCastCount(null);
          showToast("ADDED: " + pInfo.label + " (" + total + " in cell)");
          render();
        }
      });
      onAll("[data-vault-use-biome]", (el) => {
        const bid = el.getAttribute("data-vault-use-biome");
        const g = state.graph || {};
        const bObj = (g.biomes || []).find((b) => b.id === bid);
        const props = (g.worldProps || []).filter((wp) => wp.biome === bid);
        if (bObj && A.abSandbox && A.abSandbox.setSandboxBiome) A.abSandbox.setSandboxBiome(bObj, props, state.celBaseUrl);
      });
      onAll("[data-vault-action]", (el) => {
        const act = el.getAttribute("data-vault-action");
        if (act === "back-gallery") state.inspecting = false;
        else if (act === "toggle-pause") state.paused = !state.paused;
        else if (act === "toggle-compare") { state.compareMode = !state.compareMode; if (state.compareMode) ensureSheet(state.sideBId); }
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
      const creatureCount = getCreaturePacks().length;
      const castCount = getCastCount(null);
      const enterBtn = castCount > 0 ? '<button type="button" class="bb-vault-btn is-enter" id="btnVaultEnterCell" aria-label="Enter live test cell with ' + castCount + ' NPCs">CELL (' + castCount + ")</button>" : "";
      const banner = !state.liveConnected && state.loaded ? '<div class="bb-vault-banner">Bundled view (' + creatureCount + " creatures). Open on Pocket Cloud for full CC0 vault, biomes &amp; Omni.</div>" : "";
      overlay.innerHTML =
        '<header class="bb-vault-header">' +
          '<div class="bb-vault-brand"><h2 class="bb-vault-title">VAULT · ' + creatureCount + '</h2></div>' +
          '<nav class="bb-vault-tabs" aria-label="Vault sections">' +
            '<button type="button" class="bb-vault-tab ' + (state.tab === "cel" ? "is-active" : "") + '" data-vault-tab="cel" aria-label="Browse Creatures">CREATURES</button>' +
            '<button type="button" class="bb-vault-tab ' + (state.tab === "biomes" ? "is-active" : "") + '" data-vault-tab="biomes" aria-label="Browse Biomes">BIOMES</button>' +
            '<button type="button" class="bb-vault-tab ' + (state.tab === "omni" ? "is-active" : "") + '" data-vault-tab="omni" aria-label="Browse Omni Studies">OMNI</button>' +
            '<button type="button" class="bb-vault-tab ' + (state.tab === "kg" ? "is-active" : "") + '" data-vault-tab="kg" aria-label="Browse Moveset KG">KG</button>' +
          "</nav>" + enterBtn +
          '<button type="button" class="bb-vault-close" id="btnVaultClose" aria-label="Close Vault">✕</button>' +
        "</header>" + banner +
        '<main id="vaultMain" class="bb-vault-main"></main>' +
        '<div id="vaultToast" class="bb-vault-toast ' + (state.toastMsg ? "" : "hidden") + '" role="status" aria-live="polite">' + esc(state.toastMsg) + "</div>";
      overlay.querySelectorAll("[data-vault-tab]").forEach((btn) => btn.addEventListener("click", () => { state.tab = btn.getAttribute("data-vault-tab"); state.inspecting = false; render(); }));
      const enterEl = getEl("btnVaultEnterCell");
      if (enterEl) enterEl.addEventListener("click", () => { if (A.abSandbox && A.abSandbox.enterEcosystemCell) A.abSandbox.enterEcosystemCell(); else close(); });
      const closeBtn = getEl("btnVaultClose");
      if (closeBtn) closeBtn.addEventListener("click", close);
      renderMain();
      startLoop();
    }

    function open(opts) {
      if (opts && opts.tab) state.tab = opts.tab;
      state.open = true;
      state.inspecting = false;
      state.compareMode = !isCompactViewport();
      const btn = getEl("btnAbVault"); if (btn) btn.classList.add("bb-ab-on");
      render();
      if (!state.loaded) loadData();
      else if (state.inspecting) { ensureSheet(state.sideAId); ensureSheet(state.sideBId); }
      return true;
    }

    function close() {
      state.open = false;
      if (thumbs) thumbs.disconnect();
      const btn = getEl("btnAbVault"); if (btn) btn.classList.remove("bb-ab-on");
      const overlay = getEl("abAnimVault"); if (overlay) overlay.classList.add("hidden");
      return true;
    }

    A.abAnimVault = {
      get active() { return state.open; },
      open, close, toggle: () => (state.open ? close() : open()),
      reload: () => { state.loaded = false; return loadData(); },
      getSheet: (id) => state.sheetCache.get(id) || null,
      getAllPacks,
      getState: () => ({ open: state.open, tab: state.tab, inspecting: state.inspecting, thumbMode: state.thumbMode, liveConnected: state.liveConnected, sideAId: state.sideAId, sideBId: state.sideBId, packCount: getAllPacks().length, creatureCount: getCreaturePacks().length, omniCount: getOmniEntries().length, movesetCount: ((state.graph && state.graph.movesets) || []).length }),
    };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
