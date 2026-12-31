(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  const esc = (v) => String(v == null ? "" : v)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

  const SPECIES_PROFILES = {
    quadruped: { scaleMult: 1.44, speedMult: 1.15, jumpVz: 500, ringCol: "#34d399" }, arachnid: { scaleMult: 1.18, speedMult: 1.05, jumpVz: 440, ringCol: "#fb923c" },
    insect: { scaleMult: 1.12, speedMult: 1.22, jumpVz: 520, ringCol: "#facc15" }, crustacean: { scaleMult: 1.22, speedMult: 1.02, jumpVz: 450, ringCol: "#f97316" },
    serpentine: { scaleMult: 1.26, speedMult: 1.14, jumpVz: 430, ringCol: "#4ade80" }, cephalopod: { scaleMult: 1.24, speedMult: 1.10, jumpVz: 490, ringCol: "#c084fc" },
    biped: { scaleMult: 1.18, speedMult: 1.00, jumpVz: 520, ringCol: "#38bdf8" }, avian: { scaleMult: 1.16, speedMult: 1.26, jumpVz: 610, ringCol: "#7dd3fc" },
    aquatic: { scaleMult: 1.24, speedMult: 1.12, jumpVz: 480, ringCol: "#22d3ee" }, hopper: { scaleMult: 1.14, speedMult: 1.20, jumpVz: 580, ringCol: "#fde047" },
    mech: { scaleMult: 1.32, speedMult: 0.90, jumpVz: 420, ringCol: "#a78bfa" }, vfx: { scaleMult: 1.30, speedMult: 1.05, jumpVz: 460, ringCol: "#f472b6" },
    prop: { scaleMult: 1.28, speedMult: 0.85, jumpVz: 400, ringCol: "#94a3b8" },
  };
  const PACK_OVERRIDES = {
    "glb-trex": { scaleMult: 1.52, speedMult: 0.92, jumpVz: 460, ringCol: "#f97316" }, "glb-triceratops": { scaleMult: 1.48, speedMult: 0.90, jumpVz: 440, ringCol: "#f59e0b" },
    "glb-stegosaurus": { scaleMult: 1.46, speedMult: 0.88, jumpVz: 430, ringCol: "#84cc16" }, "glb-apatosaurus": { scaleMult: 1.60, speedMult: 0.82, jumpVz: 400, ringCol: "#34d399" },
    "glb-velociraptor": { scaleMult: 1.30, speedMult: 1.24, jumpVz: 560, ringCol: "#fb923c" }, "glb-whale": { scaleMult: 1.58, speedMult: 0.92, jumpVz: 450, ringCol: "#38bdf8" },
    "glb-great-shark": { scaleMult: 1.46, speedMult: 1.20, jumpVz: 500, ringCol: "#22d3ee" }, "glb-manta-ray": { scaleMult: 1.38, speedMult: 1.18, jumpVz: 520, ringCol: "#67e8f9" },
    "glb-spider": { scaleMult: 1.24, speedMult: 1.14, jumpVz: 490, ringCol: "#f43f5e" }, "glb-crab": { scaleMult: 1.20, speedMult: 1.06, jumpVz: 460, ringCol: "#fb7185" },
    "glb-snake": { scaleMult: 1.26, speedMult: 1.16, jumpVz: 440, ringCol: "#4ade80" }, "glb-cobra": { scaleMult: 1.30, speedMult: 1.18, jumpVz: 460, ringCol: "#facc15" },
    "glb-horse": { scaleMult: 1.38, speedMult: 1.30, jumpVz: 540 }, "glb-stag": { scaleMult: 1.36, speedMult: 1.18, jumpVz: 540 }, "glb-bull": { scaleMult: 1.40, speedMult: 1.06, jumpVz: 450 },
    "glb-george-mech": { scaleMult: 1.36, speedMult: 0.88, jumpVz: 410 }, "glb-leela-mech": { scaleMult: 1.34, speedMult: 0.92, jumpVz: 430 },
    "glb-mike-mech": { scaleMult: 1.38, speedMult: 0.86, jumpVz: 410 }, "glb-stan-mech": { scaleMult: 1.36, speedMult: 0.88, jumpVz: 420 },
  };
  const CLIP_CANDIDATES = {
    idle: ["idle", "stand", "breathe", "hover", "swimming-fast", "play", "views"], walk: ["walk", "stalk", "swimming-fast", "move", "run", "play", "views"],
    stalk: ["stalk", "sneak", "crouch", "walk", "idle"], run: ["run", "sprint", "gallop", "swimming-fast", "swimming-impulse", "charge", "walk", "play", "views"],
    attack: ["attack", "slash", "bite", "strike", "clash", "burst", "kick", "shoot", "charge", "howl"],
    jump: ["jump", "hop", "leap", "out-of-water", "swimming-impulse", "fly", "run", "views"],
    blink: ["blink", "dash", "swimming-impulse", "burst", "jump", "run", "attack"], hurt: ["hit", "hurt", "death", "ko", "stagger", "defeat", "idle"],
  };
  const PROP_RING_SLOTS = [
    { x: 560, y: 390, s: 1.05 }, { x: 760, y: 350, s: 0.92 }, { x: 1160, y: 350, s: 0.92 }, { x: 1360, y: 395, s: 1.08 },
    { x: 520, y: 585, s: 1.00 }, { x: 1400, y: 590, s: 1.02 }, { x: 720, y: 695, s: 0.86 }, { x: 1200, y: 695, s: 0.86 },
  ];

  function getProfile(family, packId) {
    const base = SPECIES_PROFILES[family] || SPECIES_PROFILES.biped;
    const ov = packId && PACK_OVERRIDES[packId];
    return ov ? Object.assign({}, base, ov) : Object.assign({}, base);
  }

  function resolveClipForState(meta, wantedState) {
    const clips = (meta && meta.clips) || {};
    const keys = Object.keys(clips);
    if (!keys.length) return "idle";
    const want = String(wantedState || "idle").toLowerCase();
    if (clips[want]) return want;
    const cands = CLIP_CANDIDATES[want] || [want, "idle"];
    for (let i = 0; i < cands.length; i += 1) {
      if (clips[cands[i]]) return cands[i];
    }
    for (let i = 0; i < cands.length; i += 1) {
      const c = cands[i];
      for (let k = 0; k < keys.length; k += 1) {
        const kn = keys[k].toLowerCase();
        if (kn.endsWith("-" + c) || kn.indexOf(c) >= 0) return keys[k];
      }
    }
    return keys[0];
  }

  function classifyMove(clipName) {
    const n = String(clipName || "").toLowerCase();
    if (/stalk|sneak|crouch|guard|sit|rest/.test(n)) return "stance";
    if (/jump|hop|leap|out-of-water|fly|impulse/.test(n)) return "jump";
    if (/attack|slash|bite|strike|clash|charge|kick|punch|shoot|burst|stomp|roar/.test(n)) return "attack";
    if (/idle|walk|run|sprint|gallop|swim|move|hover|views/.test(n)) return "locomotion";
    return "special";
  }

  function formatMoveLabel(clipName) {
    const raw = String(clipName || "idle").replace(/^(trex|velociraptor|hero|enemy)-/i, "");
    return raw.replace(/[-_]+/g, " ").toUpperCase();
  }

  root.BlinkClient.attachAbSandboxController = function attachAbSandboxController(A) {
    const getEl = (id) => (typeof document !== "undefined" ? document.getElementById(id) : null);
    const ringPulses = [], propImgCache = new Map(), seedImgCache = new Map(), loadingPacks = new Map();
    const ecoAi = (root.BlinkClient.EcosystemAi && root.BlinkClient.EcosystemAi.createAbEcosystemAi) ? root.BlinkClient.EcosystemAi.createAbEcosystemAi() : null;
    let moveBanner = "", moveBannerT = 0, nextNpcUid = 9200;
    A._abSandboxCast = Array.isArray(A._abSandboxCast) ? A._abSandboxCast : [];

    function ensureCelPlayer() {
      if (!A.celPlayer && root.PocketCelPlayer && root.PocketCelPlayer.createCelPlayer) {
        A.celPlayer = root.PocketCelPlayer.createCelPlayer({ baseUrl: "./assets/cel-sheets" });
      }
      return A.celPlayer;
    }

    function registerIfReady(packId, meta, img) {
      const cp = ensureCelPlayer();
      if (!cp || !packId) return false;
      if (meta && img) {
        cp.registerSheet(packId, meta, img);
        return true;
      }
      return cp.isSheetReady(packId);
    }

    function preloadSeedImage(packId, celBaseUrl) {
      if (!packId || seedImgCache.has(packId)) return seedImgCache.get(packId) || null;
      if (typeof Image !== "function") return null;
      const base = String(celBaseUrl || "/video-studio/api/cel-sheets").replace(/\/+$/, "");
      const img = new Image();
      img.crossOrigin = "anonymous";
      const rec = { img, ready: false };
      img.onload = () => { rec.ready = true; };
      img.src = base + "/" + encodeURIComponent(packId) + "/seed.png";
      seedImgCache.set(packId, rec);
      return rec;
    }

    function getSeedImage(packId) {
      const rec = packId && seedImgCache.get(packId);
      return rec && rec.ready && rec.img && rec.img.naturalHeight > 0 ? rec.img : null;
    }

    function ensurePackLoaded(packId, celBaseUrl, meta, img) {
      const cp = ensureCelPlayer();
      if (!cp || !packId) return Promise.resolve(false);
      preloadSeedImage(packId, celBaseUrl);
      if (meta && img) { cp.registerSheet(packId, meta, img); return Promise.resolve(true); }
      if (cp.isSheetReady(packId)) return Promise.resolve(true);
      const v = A.abAnimVault && A.abAnimVault.getSheet ? A.abAnimVault.getSheet(packId) : null;
      if (v && v.ready && v.meta && v.img) { cp.registerSheet(packId, v.meta, v.img); return Promise.resolve(true); }
      if (loadingPacks.has(packId)) return loadingPacks.get(packId);
      const base = String(celBaseUrl || "/video-studio/api/cel-sheets").replace(/\/+$/, "");
      if (typeof fetch !== "function" || typeof Image !== "function") return Promise.resolve(false);
      const jsonUrl = base + "/" + encodeURIComponent(packId) + "/" + encodeURIComponent(packId) + "-cel12.json";
      const p = fetch(jsonUrl, { cache: "no-cache" })
        .then((r) => (r && r.ok ? r.json() : null))
        .then((m) => {
          if (!m || !m.image) return false;
          return new Promise((resolve) => {
            const im = new Image();
            im.crossOrigin = "anonymous";
            im.onload = () => { cp.registerSheet(packId, m, im); resolve(true); };
            im.onerror = () => resolve(false);
            im.src = base + "/" + encodeURIComponent(packId) + "/" + encodeURIComponent(m.image);
          });
        })
        .catch(() => false)
        .then((ok) => { loadingPacks.delete(packId); return ok; });
      loadingPacks.set(packId, p);
      return p;
    }

    function getAvailableMoves(packId) {
      const cp = ensureCelPlayer();
      const id = packId || (A._abSandboxHero && A._abSandboxHero.id);
      if (!cp || !id || !cp.isSheetReady(id)) return [];
      const sheet = cp.getSheet(id);
      const clips = (sheet && sheet.meta && sheet.meta.clips) || {};
      const keys = Object.keys(clips);
      return keys.map((cn, idx) => {
        const def = clips[cn] || {};
        const frames = Array.isArray(def.frames) ? def.frames : [0];
        const fps = Number(def.fps) || 10;
        const durSec = Math.max(0.32, frames.length / Math.max(1, fps));
        return {
          index: idx,
          clipName: cn,
          label: formatMoveLabel(cn),
          category: classifyMove(cn),
          framesCount: frames.length,
          fps,
          loop: Boolean(def.loop),
          durSec,
        };
      });
    }

    function ensureSparringFoe() {
      if (!A.engine || !A.engine.state) return;
      const g = A.engine.state;
      if (g.enemies && g.enemies.length > 0) return;
      const content = A.content || {};
      const P = root.BlinkClient.createAbTestPresets ? root.BlinkClient.createAbTestPresets(content) : null;
      const rw = content.ROOM_W || 1920;
      const rh = content.ROOM_H || 1080;
      if (P && P.makeEnemy) {
        const foe = P.makeEnemy(g, 1, rw * 0.5 + 220, rh * 0.56);
        foe.hp = 150; foe.maxHp = 150;
        g.enemies = [foe];
      } else {
        g.enemies = [{ uid: 9001, kind: 1, x: rw * 0.5 + 220, y: rh * 0.56, z: 0, vx: 0, vy: 0, kbX: 0, kbY: 0, radius: 30, speed: 90, hp: 150, maxHp: 150, spawnT: 0, facingAng: Math.PI, hitFlash: 0, stunT: 0, _homeX: rw * 0.5 + 220, _homeY: rh * 0.56 }];
      }
    }

    function renderBar() {
      const bar = getEl("abSandboxBar");
      const hero = A._abSandboxHero;
      const foe = A._abSandboxFoe;
      const biome = A._abSandboxBiome;
      const cast = Array.isArray(A._abSandboxCast) ? A._abSandboxCast : [];
      const active = Boolean(hero || foe || biome || cast.length > 0);
      if (typeof document !== "undefined" && document.body && document.body.classList) {
        document.body.classList.toggle("bb-sandbox-active", active);
        if (!active) document.body.classList.remove("bb-sandbox-show-ab");
      }
      if (!bar) return;
      bar.classList.toggle("hidden", !active);
      if (!active) { bar.innerHTML = ""; return; }

      const activeClip = (A._abSandboxManualMove && A._abSandboxManualMove.clipName) || (A._abSandboxStalk ? "stalk" : "");
      const moves = hero ? getAvailableMoves(hero.id) : [];
      const moveBtns = moves.map((m) => {
        const keyTxt = m.index < 9 ? (m.index + 1) + "·" : "";
        const isOn = m.clipName === activeClip || (m.category === "stance" && A._abSandboxStalk);
        return '<button type="button" class="bb-sb-btn is-' + esc(m.category) + (isOn ? " is-active" : "") + '" data-sb-move="' + esc(m.clipName) + '" aria-label="Trigger move ' + esc(m.label) + '">' + esc(keyTxt + m.label) + "</button>";
      }).join("");

      const ecoStats = (ecoAi && ecoAi.getStats) ? ecoAi.getStats() : { kgLive: false, kgEdgeCount: 0, killCount: 0 };
      const bf = A.engine && A.engine.state && A.engine.state.bioFusion && A.engine.state.bioFusion.active ? A.engine.state.bioFusion : null;
      const fmtT = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
      const summaryParts = [];
      if (bf) summaryParts.push("⚡ " + String(bf.label || bf.packId).replace(/\s*\(GLB[^)]*\)/i, "") + " " + fmtT(bf.timeLeft || 0));
      else if (hero) summaryParts.push(hero.label.replace(/\s*\(GLB[^)]*\)/i, ""));
      if (cast.length > 0) summaryParts.push(cast.length + " NPCs");
      else if (foe) summaryParts.push("vs " + foe.label.replace(/\s*\(GLB[^)]*\)/i, ""));
      if (ecoStats.kgLive) summaryParts.push("KG " + ecoStats.kgEdgeCount);
      if (ecoStats.killCount > 0) summaryParts.push("KO " + ecoStats.killCount);
      if (biome) summaryParts.push(biome.label.replace(/^(New England|Boston|Coastal)\s+/i, ""));
      const showAb = Boolean(typeof document !== "undefined" && document.body && document.body.classList && document.body.classList.contains("bb-sandbox-show-ab"));

      const presets = (ecoAi && ecoAi.ECOSYSTEM_PRESETS) || [];
      const ecoBtns = presets.map((pr) =>
        '<button type="button" class="bb-sb-btn is-eco" data-sb-preset="' + esc(pr.id) + '" aria-label="Spawn ' + esc(pr.label) + ' ecosystem">' + esc(pr.label) + "</button>"
      ).join("") + (cast.length > 0 ? '<button type="button" class="bb-sb-btn is-clear" data-sb-action="clear-npcs" aria-label="Clear all NPCs">CLR NPCs</button>' : "");

      const castPills = cast.slice(0, 12).map((c) => {
        const nm = String(c.label || c.id).replace(/\s*\(GLB[^)]*\)/i, "").replace(/^CC0\s+/i, "");
        return '<button type="button" class="bb-sb-btn is-cast" data-sb-rm-npc="' + esc(c.uid) + '" aria-label="Remove ' + esc(nm) + '">× ' + esc(nm) + "</button>";
      }).join("");

      bar.innerHTML = '<div class="bb-sb-top">' + '<span class="bb-sb-pill">' + esc(summaryParts.join(" · ") || "SANDBOX") + "</span>" +
        (bf ? '<button type="button" class="bb-sb-btn is-fusion" data-sb-action="unfuse" aria-label="Separate Wormhole Bio-Fusion">UN-FUSE</button>' : "") +
        '<button type="button" class="bb-sb-btn is-util" data-sb-action="room" aria-label="Open Room Builder">ROOM</button>' +
        '<button type="button" class="bb-sb-btn is-util" data-sb-action="vault" aria-label="Open Vault">VAULT</button>' +
        '<button type="button" class="bb-sb-btn ' + (showAb ? "is-active" : "") + '" data-sb-action="toggle-ab" aria-label="Toggle A/B test controls">A/B</button>' +
        '<button type="button" class="bb-sb-btn is-clear" data-sb-action="clear" aria-label="Exit Sandbox">✕</button></div>' +
        (ecoBtns ? '<div class="bb-sb-eco-row">' + ecoBtns + "</div>" : "") + (castPills ? '<div class="bb-sb-cast-row">' + castPills + "</div>" : "") + (moveBtns ? '<div class="bb-sb-dock">' + moveBtns + "</div>" : "");
      bar.querySelectorAll("[data-sb-move]").forEach((btn) => { btn.addEventListener("click", (ev) => { ev.stopPropagation(); triggerMove(btn.getAttribute("data-sb-move")); }); });
      bar.querySelectorAll("[data-sb-preset]").forEach((btn) => { btn.addEventListener("click", (ev) => { ev.stopPropagation(); spawnEcosystemPreset(btn.getAttribute("data-sb-preset")); }); });
      bar.querySelectorAll("[data-sb-rm-npc]").forEach((btn) => { btn.addEventListener("click", (ev) => { ev.stopPropagation(); removeSandboxNpc(Number(btn.getAttribute("data-sb-rm-npc"))); }); });
      bar.querySelectorAll("[data-sb-action]").forEach((btn) => {
        btn.addEventListener("click", (ev) => {
          ev.stopPropagation(); const act = btn.getAttribute("data-sb-action");
          if (act === "vault" && A.abAnimVault) A.abAnimVault.open();
          else if (act === "room" && A.abRoomBuilder) A.abRoomBuilder.toggle();
          else if (act === "unfuse" && A.engine && A.engine.unfuseBioForm) A.engine.unfuseBioForm("⚡ WORMHOLE SEPARATED!");
          else if (act === "toggle-ab" && typeof document !== "undefined" && document.body && document.body.classList) { document.body.classList.toggle("bb-sandbox-show-ab"); renderBar(); }
          else if (act === "clear-npcs") clearNpcs(); else if (act === "clear") clearAll();
        });
      });
    }

    function enterPlayableFull() {
      if (A.abAnimVault && A.abAnimVault.active) A.abAnimVault.close();
      if (A.abTestCell) {
        if (!A.abTestCell.active && typeof A.abTestCell.open === "function") A.abTestCell.open();
        if (typeof A.abTestCell.setActionA === "function") A.abTestCell.setActionA("playable");
        if (typeof A.abTestCell.setViewMode === "function") A.abTestCell.setViewMode("full");
      }
      ensureSparringFoe();
    }

    function setPlayableHero(packId, meta, img, packInfo) {
      if (!packId) return false;
      const info = packInfo || {};
      const fam = info.family || "biped";
      const prof = getProfile(fam, packId);
      const trH = (ecoAi && ecoAi.getTraits) ? ecoAi.getTraits(packId, fam) : {};
      A._abSandboxHero = { id: packId, label: info.label || packId, family: fam, sourceType: info.sourceType || "vault", heightM: trH.heightM || 1.65, scaleMult: trH.scaleMult || prof.scaleMult, speedMult: prof.speedMult, jumpVz: prof.jumpVz, ringCol: prof.ringCol };
      A._abSandboxManualMove = null;
      A._abSandboxStalk = false;
      if (meta && img) registerIfReady(packId, meta, img);
      else ensurePackLoaded(packId, info.celBaseUrl).then(() => renderBar());
      enterPlayableFull();
      renderBar();
      return true;
    }

    function addSandboxNpc(packId, meta, img, packInfo) {
      if (!packId) return false;
      const info = packInfo || {};
      const fam = info.family || "quadruped";
      const prof = getProfile(fam, packId);
      const cast = A._abSandboxCast;
      if (cast.length >= 12) cast.shift();
      const uid = nextNpcUid++;
      const tr = (ecoAi && ecoAi.getTraits) ? ecoAi.getTraits(packId, fam) : { maxHp: 120, damage: 24, speed: 140 };
      const packRec = { uid: uid, id: packId, label: info.label || packId, family: fam, heightM: tr.heightM || 1.65, scaleMult: tr.scaleMult || prof.scaleMult, speedMult: prof.speedMult, jumpVz: prof.jumpVz };
      cast.push(packRec);
      A._abSandboxFoe = packRec;
      if (meta && img) registerIfReady(packId, meta, img);
      else ensurePackLoaded(packId, info.celBaseUrl).then(() => renderBar());
      if (ecoAi && ecoAi.ensureKnowledgeGraphLoaded) ecoAi.ensureKnowledgeGraphLoaded(() => renderBar());
      if (A.engine && A.engine.state) {
        const g = A.engine.state, rw = (A.content && A.content.ROOM_W) || 1920, rh = (A.content && A.content.ROOM_H) || 1080;
        const ang = (cast.length - 1) * 2.39996, rad = 220 + ((cast.length - 1) % 3) * 95;
        const sx = Math.max(430, Math.min(rw - 430, rw * 0.5 + Math.cos(ang) * rad)), sy = Math.max(320, Math.min(rh - 260, rh * 0.55 + Math.sin(ang) * (rad * 0.48)));
        g.enemies = (g.enemies || []).filter((e) => e && e._sbPack);
        g.enemies.push({ uid: uid, kind: 1, x: sx, y: sy, z: 0, vx: 0, vy: 0, vz: 0, kbX: 0, kbY: 0, radius: tr.hitRadius || 28, speed: tr.speed || 120 * prof.speedMult, dmg: tr.damage || 22, hp: tr.maxHp || 120, maxHp: tr.maxHp || 120, spawnT: 0, facingAng: Math.PI, hitFlash: 0, stunT: 0, _homeX: sx, _homeY: sy, _sbPack: packRec, _ecoMood: "PATROL", _ecoAnimState: "idle" });
      }
      renderBar();
      return true;
    }

    function removeSandboxNpc(uid) {
      A._abSandboxCast = (A._abSandboxCast || []).filter((c) => c.uid !== uid);
      if (A.engine && A.engine.state && Array.isArray(A.engine.state.enemies)) {
        A.engine.state.enemies = A.engine.state.enemies.filter((e) => !(e && e.uid === uid));
      }
      A._abSandboxFoe = A._abSandboxCast.length ? A._abSandboxCast[A._abSandboxCast.length - 1] : null;
      renderBar();
    }

    function clearNpcs() {
      A._abSandboxCast = [];
      A._abSandboxFoe = null;
      if (A.engine && A.engine.state && Array.isArray(A.engine.state.enemies)) {
        A.engine.state.enemies = A.engine.state.enemies.filter((e) => !(e && e._sbPack));
      }
      renderBar();
    }

    function spawnEcosystemPreset(presetId) {
      const presets = (ecoAi && ecoAi.ECOSYSTEM_PRESETS) || [];
      const pr = presets.find((p) => p.id === presetId);
      if (!pr) return false;
      const allPacks = (A.abAnimVault && A.abAnimVault.getAllPacks) ? A.abAnimVault.getAllPacks() : [];
      clearNpcs();
      for (let i = 0; i < pr.packs.length; i += 1) {
        const pid = pr.packs[i];
        const info = allPacks.find((p) => p.id === pid) || { id: pid, label: pid, family: "quadruped" };
        addSandboxNpc(pid, null, null, Object.assign({}, info, { celBaseUrl: "/video-studio/api/cel-sheets" }));
      }
      enterPlayableFull();
      renderBar();
      return true;
    }

    function enterEcosystemCell() {
      enterPlayableFull();
      renderBar();
    }

    function setSandboxFoe(packId, meta, img, packInfo) {
      return addSandboxNpc(packId, meta, img, packInfo);
    }

    function preloadPropImage(prop, celBaseUrl) {
      const id = prop && prop.id;
      if (!id) return null;
      if (propImgCache.has(id)) return propImgCache.get(id);
      if (typeof Image !== "function") return null;
      const base = String(celBaseUrl || "/video-studio/api/cel-sheets").replace(/\/+$/, "");
      const img = new Image();
      img.crossOrigin = "anonymous";
      const rec = { id, img, ready: false };
      img.onload = () => { rec.ready = true; };
      img.onerror = () => {
        if (!rec.triedAtlas) {
          rec.triedAtlas = true;
          img.src = base + "/" + encodeURIComponent(id) + "/" + encodeURIComponent(id) + "-cel12.png";
        }
      };
      img.src = base + "/" + encodeURIComponent(id) + "/seed.png";
      propImgCache.set(id, rec);
      return rec;
    }

    function setSandboxBiome(biomeObj, propPacks, celBaseUrl) {
      if (!biomeObj || !biomeObj.id) return false;
      const list = Array.isArray(propPacks) ? propPacks : [];
      const placements = [];
      const HS = root.BlinkHeightScale || null;
      if (list.length > 0) {
        const count = Math.min(PROP_RING_SLOTS.length, Math.max(6, list.length * 2));
        for (let i = 0; i < count; i += 1) {
          const prop = list[i % list.length];
          const slot = PROP_RING_SLOTS[i];
          const asset = preloadPropImage(prop, celBaseUrl);
          const pH = prop.heightM || (HS ? HS.getSpriteHeightM(prop.id, "prop") : 2.5);
          placements.push({ id: prop.id, label: prop.label || prop.id, x: slot.x, y: slot.y, scale: slot.s, heightM: pH, asset });
        }
      }
      A._abSandboxBiome = {
        id: biomeObj.id,
        label: biomeObj.label || biomeObj.id,
        palette: Array.isArray(biomeObj.palette) ? biomeObj.palette : ["#1e293b", "#475569", "#d97706", "#38bdf8"],
        blinkFloors: Array.isArray(biomeObj.blinkFloors) ? biomeObj.blinkFloors : [],
        placements,
      };
      enterPlayableFull();
      renderBar();
      return true;
    }

    function triggerMove(clipName) {
      if (!A._abSandboxHero || !clipName) return false;
      const g = A.engine && A.engine.state;
      const moves = getAvailableMoves(A._abSandboxHero.id);
      const found = moves.find((m) => m.clipName === clipName) || {
        clipName, label: formatMoveLabel(clipName), category: classifyMove(clipName), durSec: 0.55,
      };
      const dur = found.category === "attack" ? Math.max(0.45, found.durSec)
        : (found.category === "special" ? Math.max(0.85, found.durSec) : Math.max(0.55, found.durSec));

      if (found.category === "stance") {
        A._abSandboxStalk = !A._abSandboxStalk;
        A._abSandboxManualMove = A._abSandboxStalk ? { clipName: found.clipName, t: 0, dur: 999, category: "stance", loop: true } : null;
      } else {
        A._abSandboxManualMove = { clipName: found.clipName, t: 0, dur, category: found.category, loop: found.loop && found.category === "locomotion" };
      }

      moveBanner = found.label;
      moveBannerT = Math.max(0.85, Math.min(1.4, dur));

      if (g) {
        const dir = g.pFacing < 0 ? -1 : 1;
        ringPulses.push({ x: g.px, y: g.py, r: 22, maxR: found.category === "attack" ? 135 : 96, t: 0, dur: 0.42, color: A._abSandboxHero.ringCol || "#38bdf8" });
        if (found.category === "jump") {
          g.pvz = Math.max(g.pvz || 0, A._abSandboxHero.jumpVz || 520);
        } else if (found.category === "attack") {
          g.pvx = (g.pvx || 0) + dir * 240;
          g.slashDur = Math.max(0.32, dur);
          g.slashT = g.slashDur;
          g.slashDir = dir;
          if (Array.isArray(g.enemies)) {
            const hTr = (ecoAi && ecoAi.getTraits) ? ecoAi.getTraits(A._abSandboxHero.id, A._abSandboxHero.family) : { damage: 34 };
            const hitDmg = Math.max(32, Math.round((hTr.damage || 34) * 1.35));
            for (let i = 0; i < g.enemies.length; i += 1) {
              const foe = g.enemies[i];
              if (!foe || foe._ecoDead || foe.hp <= 0) continue;
              const dx = foe.x - g.px, dy = foe.y - g.py, dist = Math.hypot(dx, dy);
              if (dist < 220) {
                foe.hp = Math.max(0, foe.hp - hitDmg); foe.hitFlash = 0.24; foe.stunT = 0.28;
                const nx = dist > 1 ? dx / dist : dir, ny = dist > 1 ? dy / dist : 0;
                foe.kbX = (foe.kbX || 0) + nx * 240; foe.kbY = (foe.kbY || 0) + ny * 110;
                if (foe.hp <= 0 && ecoAi && ecoAi.markDead) ecoAi.markDead(foe, "HERO");
              }
            }
          }
        }
      }
      renderBar();
      return true;
    }

    function step(dt, g) {
      if (A._abSandboxManualMove) {
        A._abSandboxManualMove.t += dt;
        if (!A._abSandboxManualMove.loop && A._abSandboxManualMove.t >= A._abSandboxManualMove.dur) {
          const sh = A.celPlayer && A._abSandboxHero && A.celPlayer.getSheet ? A.celPlayer.getSheet(A._abSandboxHero.id) : null;
          A._abSandboxManualMove = A._abSandboxStalk ? { clipName: resolveClipForState(sh && sh.meta, "stalk"), t: 0, dur: 999, category: "stance", loop: true } : null;
          renderBar();
        }
      }
      if (moveBannerT > 0) moveBannerT = Math.max(0, moveBannerT - dt);
      for (let i = ringPulses.length - 1; i >= 0; i -= 1) {
        ringPulses[i].t += dt;
        if (ringPulses[i].t >= ringPulses[i].dur) ringPulses.splice(i, 1);
      }
      if (g && A._abSandboxStalk) {
        g.pvx = (g.pvx || 0) * 0.62;
        g.pvy = (g.pvy || 0) * 0.62;
      }
      if (g && Array.isArray(g.enemies)) {
        const hasEco = g.enemies.some((en) => en && en._sbPack && en._sbPack.id);
        let dirtyBar = false;
        if (hasEco && ecoAi && ecoAi.stepEcosystem) {
          const res = ecoAi.stepEcosystem(dt, g, A._abSandboxHero);
          if (res && ((res.removedUids && res.removedUids.length) || (res.killEvents && res.killEvents.length))) dirtyBar = true;
        } else {
          for (let i = 0; i < g.enemies.length; i += 1) {
            const foe = g.enemies[i];
            if (foe.hitFlash > 0) foe.hitFlash = Math.max(0, foe.hitFlash - dt);
            if (foe.stunT > 0) foe.stunT = Math.max(0, foe.stunT - dt);
            if (foe.kbX || foe.kbY) { foe.x = Math.max(180, Math.min(1740, foe.x + (foe.kbX || 0) * dt)); foe.y = Math.max(220, Math.min(860, foe.y + (foe.kbY || 0) * dt)); foe.kbX = (foe.kbX || 0) * 0.84; foe.kbY = (foe.kbY || 0) * 0.84; }
            foe.facingAng = Math.atan2(g.py - foe.y, g.px - foe.x);
          }
        }
        const aliveUids = new Set(g.enemies.map((e) => e && e.uid));
        const prevLen = A._abSandboxCast.length;
        if (prevLen) {
          A._abSandboxCast = A._abSandboxCast.filter((c) => aliveUids.has(c.uid));
          if (A._abSandboxCast.length !== prevLen) { A._abSandboxFoe = A._abSandboxCast[A._abSandboxCast.length - 1] || null; dirtyBar = true; }
        }
        if (g && g.bioFusion && g.bioFusion.active) { const sec = Math.floor(g.bioFusion.timeLeft || 0); if (sec !== lastBfSec) { lastBfSec = sec; dirtyBar = true; } }
        if (dirtyBar) renderBar();
      }
    }

    function drawBiomeBackdrop(rc) {
      const b = A._abSandboxBiome;
      if (!b || !rc || !rc.ctx) return;
      const ctx = rc.ctx;
      const pal = b.palette;
      const c0 = pal[0] || "#1e293b";
      const c1 = pal[1] || "#334155";
      const c2 = pal[2] || "#d97706";
      ctx.save();
      const grad = ctx.createLinearGradient(0, rc.wy0 || 0, 0, rc.H || 720);
      grad.addColorStop(0, c0);
      grad.addColorStop(0.55, c1);
      grad.addColorStop(1, c0);
      ctx.globalAlpha = 0.58;
      ctx.fillStyle = grad;
      ctx.fillRect(rc.WX(0), rc.WY(0), rc.ROOM_W * rc.sxScale, rc.ROOM_H * rc.syScale);
      const glow = ctx.createRadialGradient(
        rc.WX(rc.ROOM_W * 0.5), rc.WY(rc.ROOM_H * 0.52), 40 * rc.sc,
        rc.WX(rc.ROOM_W * 0.5), rc.WY(rc.ROOM_H * 0.52), 780 * rc.sc
      );
      glow.addColorStop(0, c2);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = glow;
      ctx.fillRect(rc.WX(0), rc.WY(0), rc.ROOM_W * rc.sxScale, rc.ROOM_H * rc.syScale);
      ctx.restore();
    }

    function pushBiomeProps(rc, depthItems, orderSeq) {
      const ctx = A.ctx;
      let seq = orderSeq || 0;
      const b = A._abSandboxBiome;
      const HS = root.BlinkHeightScale || null;
      if (b && Array.isArray(b.placements) && rc) {
        for (let i = 0; i < b.placements.length; i += 1) {
          const p = b.placements[i];
          const sx = rc.WX(p.x);
          const sy = rc.WY(p.y);
          const dh = (HS ? HS.heightMetersToPaintedPx(p.heightM || 2.5, rc.sc) : 152 * p.scale * rc.sc) / 0.55;
          depthItems.push({
            kind: "entity", y: p.y, z: 0,
            sxMin: sx - dh * 0.6, sxMax: sx + dh * 0.6, syMin: sy - dh, syMax: sy + 20 * rc.sc, order: seq++,
            draw: () => {
              if (!ctx) return;
              ctx.save();
              ctx.fillStyle = "rgba(2,6,23,0.42)";
              ctx.beginPath(); ctx.ellipse(sx, sy + 6 * rc.sc, dh * 0.34, dh * 0.1, 0, 0, Math.PI * 2); ctx.fill();
              if (p.asset && p.asset.ready && p.asset.img && p.asset.img.naturalHeight > 0) {
                const ar = p.asset.img.naturalWidth / Math.max(1, p.asset.img.naturalHeight);
                const dw = dh * Math.max(0.55, Math.min(1.6, ar));
                ctx.drawImage(p.asset.img, sx - dw * 0.5, sy - dh * 0.88, dw, dh);
              } else {
                ctx.fillStyle = (b.palette && b.palette[2]) || "#64748b";
                ctx.globalAlpha = 0.4;
                ctx.beginPath(); ctx.arc(sx, sy - dh * 0.4, dh * 0.28, 0, Math.PI * 2); ctx.fill();
              }
              ctx.restore();
            },
          });
        }
      }
      if (ctx && rc && ringPulses.length > 0) {
        for (let i = 0; i < ringPulses.length; i += 1) {
          const rp = ringPulses[i];
          const u = rp.t / Math.max(0.01, rp.dur);
          const rx = rc.WX(rp.x), ry = rc.WY(rp.y);
          const rad = (rp.r + (rp.maxR - rp.r) * u) * rc.sc;
          depthItems.push({
            kind: "entity", y: rp.y + 4, z: 0, order: seq++,
            draw: () => {
              ctx.save();
              ctx.globalAlpha = Math.max(0, 1 - u) * 0.85;
              ctx.strokeStyle = rp.color;
              ctx.lineWidth = Math.max(2, 4 * rc.sc);
              ctx.beginPath(); ctx.ellipse(rx, ry + 18 * rc.sc, rad, rad * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
              ctx.restore();
            },
          });
        }
      }
      if (ctx && rc && moveBannerT > 0 && moveBanner && rc.g) {
        const bx = rc.WX(rc.g.px);
        const by = rc.WY(rc.g.py) - 108 * rc.sc;
        depthItems.push({
          kind: "entity", y: rc.g.py + 20, z: 80, order: seq++,
          draw: () => {
            ctx.save();
            ctx.globalAlpha = Math.min(1, moveBannerT * 2.2);
            ctx.font = "900 " + Math.max(11, Math.round(14 * rc.sc)) + "px ui-sans-serif, system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.strokeStyle = "#080c16"; ctx.lineWidth = 4;
            ctx.strokeText(moveBanner, bx, by);
            ctx.fillStyle = "#fef08a";
            ctx.fillText(moveBanner, bx, by);
            ctx.restore();
          },
        });
      }
      if (ctx && rc && ecoAi && ecoAi.drawNpcBadges && rc.g && Array.isArray(rc.g.enemies)) {
        depthItems.push({
          kind: "entity", y: 1200, z: 90, order: seq++,
          draw: () => { ecoAi.drawNpcBadges(ctx, rc, rc.g.enemies); },
        });
      }
      return seq;
    }

    function clearHero() { A._abSandboxHero = null; A._abSandboxManualMove = null; A._abSandboxStalk = false; renderBar(); }
    function clearFoe() { A._abSandboxFoe = null; renderBar(); }
    function clearBiome() { A._abSandboxBiome = null; renderBar(); }
    function clearAll() { A._abSandboxHero = null; A._abSandboxFoe = null; A._abSandboxBiome = null; A._abSandboxCast = []; A._abSandboxManualMove = null; A._abSandboxStalk = false; ringPulses.length = 0; moveBanner = ""; moveBannerT = 0; renderBar(); }

    if (typeof root.addEventListener === "function") {
      root.addEventListener("keydown", (e) => {
        if (!A._abSandboxHero || !A.abTestCell || !A.abTestCell.active) return;
        if (A.abAnimVault && A.abAnimVault.active) return;
        const tag = e.target && e.target.tagName ? String(e.target.tagName).toLowerCase() : "";
        if (tag === "input" || tag === "textarea" || tag === "select") return;
        if (e.key >= "1" && e.key <= "9") {
          const moves = getAvailableMoves(A._abSandboxHero.id);
          const idx = Number(e.key) - 1;
          if (moves[idx]) { e.preventDefault(); triggerMove(moves[idx].clipName); }
        }
      });
    }

    let preFusionHero = null, lastBfSec = -1;
    if (A.engine && typeof A.engine.setBioFusionListener === "function") {
      A.engine.setBioFusionListener((bf, prev) => {
        if (bf && bf.active) {
          preFusionHero = A._abSandboxHero || null;
          A._abSandboxHero = { id: bf.packId, label: bf.label, family: bf.family, sourceType: "fusion", heightM: bf.heightM || 1.65, scaleMult: bf.scaleMult || 1.0, speedMult: bf.speedMult || 1.0, jumpVz: bf.jumpVz || 480, ringCol: "#fde047" };
          ensurePackLoaded(bf.packId, "/video-studio/api/cel-sheets").then(() => renderBar());
        } else {
          A._abSandboxHero = preFusionHero; preFusionHero = null;
          if (prev && prev.sbPack) { A._abSandboxCast.push(prev.sbPack); A._abSandboxFoe = prev.sbPack; }
        }
        lastBfSec = -1; renderBar();
      });
    }
    function setEcologyGraph(graphData) { if (ecoAi && ecoAi.setKnowledgeGraph && ecoAi.setKnowledgeGraph(graphData)) renderBar(); }
    A.abSandbox = { resolveClipForState, getAvailableMoves, getProfile, getSeedImage, setEcologyGraph, setPlayableHero, setSandboxFoe, addSandboxNpc, removeSandboxNpc, spawnEcosystemPreset, enterEcosystemCell, clearNpcs, setSandboxBiome, triggerMove, step, drawBiomeBackdrop, pushBiomeProps, renderBar, clearHero, clearFoe, clearBiome, clearAll };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
