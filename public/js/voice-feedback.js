(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  const VOICE_PREFS_KEY = "bb.voicePrefs.v1";

  function readVoicePrefs() {
    try {
      const p = JSON.parse((root.localStorage && root.localStorage.getItem(VOICE_PREFS_KEY)) || "{}");
      return { wakeWordOnly: Boolean(p.wakeWordOnly), duckMusic: p.duckMusic !== false };
    } catch { return { wakeWordOnly: false, duckMusic: true }; }
  }
  function saveVoicePrefs(prefs) {
    try { if (root.localStorage) root.localStorage.setItem(VOICE_PREFS_KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
  }

  root.BlinkClient.attachVoiceFeedback = function attachVoiceFeedback(A) {
    const helpers = root.BlinkWaymarkHelpers;
    const SpeechRec = root.SpeechRecognition || root.webkitSpeechRecognition || null;
    const prefs = readVoicePrefs();

    const VN = root.BlinkVoiceNative;
    // Android app: never gate the native mic on isSupported() — the bridge always prompts for RECORD_AUDIO
    function getNativeVoice() {
      return VN ? VN.getBridge(root) : null;
    }

    const state = {
      open: false, prevPhase: "", listening: false, draftParts: [], interimText: "", starting: false,
      supported: Boolean(getNativeVoice() || SpeechRec), secure: Boolean(getNativeVoice() || root.isSecureContext),
      permError: "", permBlocked: false, lastLogged: null, restartBackoff: 300, recognition: null,
      restartTimer: null, silenceTimer: null, autoStopTimer: null, maxDurationTimer: null, noSpeechTimer: null, captionClearTimer: null,
      sessionId: 0, activeSessionId: 0, submittedSessionId: 0, submitting: false, lastSubmittedText: "", lastSubmittedAt: 0,
    };
    A.feedbackState = state;

    function clearAllVoiceTimers() {
      ["restartTimer", "silenceTimer", "autoStopTimer", "maxDurationTimer", "noSpeechTimer", "captionClearTimer"].forEach((k) => {
        if (state[k]) { clearTimeout(state[k]); state[k] = null; }
      });
    }
    const normalizeDedupText = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

    const $ = (id) => document.getElementById(id);
    const hud = $("voiceBugHud"), btnVoiceDone = $("btnVoiceDone"), btnVoiceCancel = $("btnVoiceCancel"), btnMic = $("btnVoiceMic"), btnMobBug = $("btnMobBug");
    const btnOpen = $("btnFeedbackOpen"), authDot = $("feedbackAuthDot"), queueBadge = $("feedbackQueueBadge");
    const captionBar = $("voiceCaptionBar"), captionText = $("voiceCaptionText"), toastHost = $("voiceToastHost");
    const overlay = $("feedbackOverlay"), btnClose = $("btnFeedbackClose"), authSection = $("feedbackAuthBox"), voiceWarn = $("feedbackVoiceWarn");
    const btnModalMic = $("btnFeedbackMic"), btnVoiceMode = $("btnFeedbackVoiceMode"), btnDuck = $("btnFeedbackDuck");
    const input = $("feedbackInput"), selPriority = $("feedbackPriority"), selCategory = $("feedbackCategory");
    const btnSubmit = $("btnFeedbackSubmit"), btnSync = $("btnFeedbackSync"), formMsg = $("feedbackFormMsg"), recentList = $("feedbackRecentList");
    const btnTitleFb = $("btnTitleFeedback"), btnPauseFb = $("btnPauseFeedback");

    function getVersion() { return (A.content && A.content.GAME_VERSION) || root.__BLINK_STATIC_VERSION__ || "3.0.85"; }

    function captureGameSnapshot() {
      const g = (A.engine && A.engine.state) || {};
      const rm = (A.engine && typeof A.engine.curRoom === "function" && A.engine.curRoom()) || null;
      const heroes = (A.content && A.content.HEROES) || [];
      const hero = heroes[g.heroIdx] ? heroes[g.heroIdx].id || heroes[g.heroIdx].name : String(g.heroIdx || 0);
      const roomPart = rm ? `F${g.floorNum === 0 ? 0 : (g.floorNum || 1)} L${(g.roomZ || 0) + 1} (${g.roomX || 0},${g.roomY || 0} t=${rm.type}${rm.cleared ? " clr" : ""})` : `F${g.floorNum === 0 ? 0 : (g.floorNum || 1)}`;
      const hpPart = Number.isFinite(g.hp) ? `${Math.round(g.hp)}/${Math.round(g.maxHp || 0)}` : "n/a";
      const fps = Number.isFinite(A.fpsSmoothed) ? Math.round(A.fpsSmoothed) : 0;
      const vw = root.innerWidth || 0;
      const vh = root.innerHeight || 0;
      const inputMode = (A.isTouchUiActive && A.isTouchUiActive()) ? "touch" : (A.padDirectConnected ? "pad" : "kb");
      const errs = Array.isArray(root.__BB_RENDER_ERRORS__) ? root.__BB_RENDER_ERRORS__.length : 0;
      const iso = new Date().toISOString();
      const raw = `[Voice Bug • v${getVersion()} • ${iso}] Phase=${g.phase || "?"} | ${roomPart} | Hero=${hero} | HP=${hpPart} | Gold=${Math.round(g.gold || 0)} | Danger=D${g.danger || 0} | Mode=${g.deckMode || "season"} | FPS=${fps} | ${vw}x${vh} | Input=${inputMode} | RenderErrs=${errs}`;
      return raw.slice(0, 400);
    }

    function setCaption(text, isFinal) {
      if (!captionBar || !captionText) return;
      if (!text) {
        captionBar.classList.add("hidden");
        captionText.textContent = "";
        return;
      }
      captionText.textContent = text;
      captionBar.classList.toggle("bb-cap-final", Boolean(isFinal));
      captionBar.classList.remove("hidden");
    }

    function showToast(msg, opts) {
      if (!toastHost) return;
      const options = opts || {};
      const row = A.el("div", { className: `bb-vtoast${options.kind ? " bb-vtoast-" + options.kind : ""}`, role: "status" }, [
        A.el("span", { className: "bb-vtoast-txt", textContent: msg }),
      ]);
      if (options.undoItem) {
        const undoBtn = A.el("button", { type: "button", className: "bb-vtoast-undo", "aria-label": "Undo last logged bug", textContent: "UNDO" });
        undoBtn.addEventListener("click", () => { row.remove(); undoBug(options.undoItem.id, options.undoItem.updatedRange); });
        row.appendChild(undoBtn);
      }
      const nvs = options.settings ? getNativeVoice() : null;
      if (nvs && VN.canOpenSettings(nvs)) row.appendChild(VN.buildSettingsButton(A.el, nvs, () => row.remove()));
      toastHost.appendChild(row);
      setTimeout(() => { if (row.parentNode) row.remove(); }, options.durationMs || (options.undoItem ? 8000 : 4500));
    }

    function updateHudVisibility() {
      if (!hud) return;
      if (A.devMode && !A.devMode.isEnabled()) { hud.classList.add("hidden"); return; }
      const ph = A.engine && A.engine.state ? A.engine.state.phase : "title";
      const hideOnMenu = ph !== "playing" && !state.listening;
      hud.classList.toggle("bb-vhud-menu", ph !== "playing");
      hud.classList.toggle("hidden", hideOnMenu || state.open || Boolean(A.mapExpanded));
    }

    function syncAuthUi() {
      const st = A.waymark ? A.waymark.getStatus() : { signedIn: false, queuedCount: 0, user: null, lastError: "" };
      if (authDot) {
        authDot.classList.toggle("bb-auth-ok", st.signedIn);
        authDot.classList.toggle("bb-auth-off", !st.signedIn);
      }
      if (queueBadge) {
        queueBadge.classList.toggle("hidden", st.queuedCount <= 0);
        queueBadge.textContent = String(st.queuedCount);
      }
      if (btnTitleFb) {
        const first = st.user && st.user.given_name ? st.user.given_name : (st.user && st.user.name ? st.user.name.split(" ")[0] : "");
        const fbTxt = st.signedIn && first ? `WAYMARK: ${first}` : "BUGS / WAYMARK";
        const fbLbl = btnTitleFb.querySelector(".bb-more-lbl");
        if (fbLbl) fbLbl.textContent = fbTxt;
        else btnTitleFb.textContent = fbTxt;
      }
      if (btnPauseFb) {
        btnPauseFb.textContent = st.queuedCount > 0 ? `BUGS (${st.queuedCount} Q)` : "BUGS / WAYMARK";
      }
      if (btnSync) {
        btnSync.classList.toggle("hidden", !st.signedIn || st.queuedCount <= 0);
        btnSync.textContent = `SYNC QUEUED (${st.queuedCount})`;
      }
      if (authSection) {
        A.clearEl(authSection);
        if (st.signedIn) {
          const info = A.el("div", { className: "bb-fb-user" });
          if (st.user && st.user.picture) {
            info.appendChild(A.el("img", { className: "bb-fb-avatar", src: st.user.picture, alt: "" }));
          }
          const txt = A.el("div", { className: "bb-fb-user-meta" }, [
            A.el("strong", { textContent: (st.user && st.user.name) || "Waymark Connected" }),
            A.el("span", { textContent: (st.user && st.user.email) || "Ready to log bugs to Waymark" }),
          ]);
          info.appendChild(txt);
          const acts = A.el("div", { className: "bb-fb-auth-actions" }, [
            A.el("a", { className: "bb-mini-btn bb-mini-gold bb-fb-link", href: st.boardUrl, target: "_blank", rel: "noopener noreferrer", textContent: "OPEN BOARD" }),
          ]);
          const outBtn = A.el("button", { type: "button", id: "btnWaymarkLogout", className: "bb-mini-btn", "aria-label": "Sign out of Google Waymark", textContent: "SIGN OUT" });
          outBtn.addEventListener("click", () => { if (A.waymark) A.waymark.logout(); });
          acts.appendChild(outBtn);
          authSection.appendChild(info); authSection.appendChild(acts);
        } else {
          const msg = A.el("div", { className: "bb-fb-user-meta" }, [
            A.el("strong", { textContent: "Sign in with Google (Waymark)" }),
            A.el("span", { textContent: st.lastError || "Bugs queue locally until you sign in, then auto-sync to the workboard." }),
          ]);
          const acts = A.el("div", { className: "bb-fb-auth-actions" });
          const loginBtn = A.el("button", { type: "button", id: "btnWaymarkLogin", className: "bb-mini-btn bb-mini-gold", "aria-label": "Sign in with Google via Waymark", textContent: "SIGN IN WITH GOOGLE (WAYMARK)" });
          loginBtn.addEventListener("click", () => {
            if (!A.waymark) return;
            loginBtn.disabled = true; loginBtn.textContent = "OPENING GOOGLE...";
            A.waymark.login().then((res) => {
              if (!res || !res.redirecting) { loginBtn.disabled = false; syncAuthUi(); if (res && !res.ok && res.error) showToast(res.error, { kind: "warn" }); }
            });
          });
          acts.appendChild(loginBtn);
          acts.appendChild(A.el("a", { className: "bb-mini-btn bb-fb-link", href: st.boardUrl, target: "_blank", rel: "noopener noreferrer", textContent: "VIEW BOARD" }));
          authSection.appendChild(msg); authSection.appendChild(acts);
        }
      }
      renderRecentList();
      updateHudVisibility();
    }

    function syncVoiceUi() {
      if (btnMic) {
        btnMic.classList.toggle("bb-mic-live", state.listening);
        btnMic.setAttribute("aria-pressed", state.listening ? "true" : "false");
        btnMic.textContent = state.listening ? "MIC ON" : "MIC";
      }
      if (btnMobBug) {
        btnMobBug.classList.toggle("bb-mic-live", state.listening);
        btnMobBug.setAttribute("aria-pressed", state.listening ? "true" : "false");
      }
      if (btnModalMic) {
        btnModalMic.classList.toggle("bb-mic-live", state.listening);
        btnModalMic.textContent = state.listening ? "STOP VOICE MIC [B]" : "START VOICE MIC [B]";
      }
      if (btnVoiceMode) btnVoiceMode.textContent = prefs.wakeWordOnly ? 'VOICE: SAY "BUG" FIRST' : "VOICE: ALWAYS LISTEN";
      if (btnDuck) btnDuck.textContent = prefs.duckMusic ? "LOWER MUSIC ON MIC: ON" : "LOWER MUSIC ON MIC: OFF";
      if (voiceWarn) {
        A.clearEl(voiceWarn);
        let warn = "";
        let linkUrl = "";
        if (!state.secure) {
          warn = "Microphone requires HTTPS in browsers.";
          if (root.location && root.location.hostname === "pocket-cloud.local") {
            linkUrl = "https://pocket-cloud.local:8443/blink-breaker/";
          } else {
            linkUrl = "https://swiftirons.com/blink-the-end/";
          }
        } else if (!state.supported) {
          warn = getNativeVoice()
            ? "No speech recognizer on this device — type your bug below instead."
            : "Speech recognition is unavailable in this browser. Type below instead (works in Chrome, Edge, Safari).";
        } else if (state.permError) {
          warn = state.permError;
        }
        voiceWarn.classList.toggle("hidden", !warn);
        if (warn) {
          voiceWarn.appendChild(A.el("span", { textContent: warn + " " }));
          if (linkUrl) {
            voiceWarn.appendChild(A.el("a", { href: linkUrl, className: "bb-fb-warn-link", textContent: "Open HTTPS version" }));
          }
          const nvw = state.permError ? getNativeVoice() : null;
          if (nvw && VN.canOpenSettings(nvw)) voiceWarn.appendChild(VN.buildSettingsButton(A.el, nvw));
        }
      }
      if (A.audio && typeof A.audio.setMusicDuck === "function") {
        A.audio.setMusicDuck(state.listening && prefs.duckMusic);
      }
    }

    function renderRecentList() {
      if (!recentList || !A.waymark) return;
      A.clearEl(recentList);
      const items = A.waymark.getRecent();
      if (!items.length) {
        recentList.appendChild(A.el("p", {
          className: "bb-fb-empty",
          textContent: "No bugs logged yet this session. Tap MIC (or press B) and talk while you play!",
        }));
        return;
      }
      items.forEach((item) => {
        const badgeCls = item.status === "synced" ? "bb-fb-st-ok" : (item.status === "undone" ? "bb-fb-st-undo" : "bb-fb-st-q");
        const badgeTxt = item.status === "synced" ? "SYNCED" : (item.status === "undone" ? "UNDONE" : "QUEUED");
        const row = A.el("div", { className: "bb-fb-item" }, [
          A.el("div", { className: "bb-fb-item-main" }, [
            A.el("div", { className: "bb-fb-item-top" }, [
              A.el("span", { className: `bb-fb-st ${badgeCls}`, textContent: badgeTxt }),
              A.el("span", { className: "bb-fb-pri", textContent: item.priority || "P2" }),
              A.el("span", { className: "bb-fb-lbl", textContent: item.label || "bug" }),
            ]),
            A.el("p", { className: "bb-fb-item-title", textContent: item.title || item.description }),
          ]),
        ]);
        if (item.status !== "undone") {
          const uBtn = A.el("button", {
            type: "button",
            className: "bb-mini-btn bb-fb-undo-btn",
            "aria-label": `Undo bug ${item.title}`,
            textContent: "UNDO",
          });
          uBtn.addEventListener("click", () => undoBug(item.id, item.updatedRange));
          row.appendChild(uBtn);
        }
        recentList.appendChild(row);
      });
    }

    async function undoBug(id, updatedRange) {
      if (!A.waymark) return;
      const res = await A.waymark.undoBugRow(id, updatedRange);
      if (res && res.ok) {
        showToast("Undid last logged bug.", { kind: "ok" });
      } else {
        showToast((res && res.error) || "Could not undo bug.", { kind: "warn" });
      }
      syncAuthUi();
    }

    async function submitBug(opts) {
      if (!A.waymark) return null;
      const text = String((opts && opts.text) || "").trim();
      if (!text) return null;
      const source = (opts && opts.source) || "manual";
      const note = captureGameSnapshot();
      const res = await A.waymark.appendBugRow({
        text,
        description: text,
        priority: (opts && opts.priority) || "auto",
        category: (opts && opts.category) || "auto",
        source,
        note,
      });
      if (res && res.ok) {
        state.lastLogged = { id: res.id, updatedRange: res.updatedRange, title: res.row[0] };
        showToast(`Logged: ${res.row[0]}`, { kind: "ok", undoItem: state.lastLogged });
      } else {
        const qn = A.waymark.getQueue().length;
        state.lastLogged = { id: res && res.id, updatedRange: "", title: (res && res.row && res.row[0]) || text };
        showToast(`Saved locally (${qn} queued) — sign in to sync`, { kind: "warn", undoItem: state.lastLogged });
      }
      syncAuthUi();
      return res;
    }

    function scheduleRestart(expectedSessionId) {
      if (state.restartTimer) { clearTimeout(state.restartTimer); state.restartTimer = null; }
      const sid = expectedSessionId || state.activeSessionId;
      if (!state.listening || !sid || sid !== state.activeSessionId || state.submittedSessionId === sid) return;
      state.restartTimer = setTimeout(() => {
        state.restartTimer = null;
        if (state.listening && !document.hidden && state.activeSessionId === sid && state.submittedSessionId !== sid) startRecognitionInstance(sid);
      }, state.restartBackoff);
    }

    function renderDraftCaption() {
      const full = state.draftParts.concat(state.interimText ? [state.interimText] : []).join(" ").trim();
      const showBtns = state.listening || state.draftParts.length > 0;
      if (btnVoiceDone) btnVoiceDone.classList.toggle("hidden", !showBtns || !full);
      if (btnVoiceCancel) btnVoiceCancel.classList.toggle("hidden", !showBtns);
      if (full) setCaption(full, false);
      else if (state.listening) setCaption(prefs.wakeWordOnly ? "Listening… say \"Bug …\" then tap DONE" : "Listening… tap DONE when finished", false);
      else setCaption("", false);
    }

    function detachAndAbortRecognition() {
      const rec = state.recognition;
      state.recognition = null;
      if (!rec) return;
      ["onresult", "onerror", "onend", "onspeechend", "onnomatch"].forEach((k) => { try { rec[k] = null; } catch {} });
      try { if (typeof rec.abort === "function") rec.abort(); else if (typeof rec.stop === "function") rec.stop(); }
      catch { try { if (typeof rec.stop === "function") rec.stop(); } catch {} }
    }

    function commitVoiceDraft(commitOpts) {
      const optsObj = commitOpts || {};
      const sid = optsObj.sessionId != null ? optsObj.sessionId : (state.activeSessionId || state.sessionId);
      if (state.submitting || (sid && state.submittedSessionId === sid) || (optsObj.sessionId != null && optsObj.sessionId !== state.activeSessionId)) return null;
      clearAllVoiceTimers();
      const joined = state.draftParts.concat(state.interimText ? [state.interimText] : []).join(" ").trim();
      state.draftParts = []; state.interimText = "";
      if (sid) state.submittedSessionId = sid;
      state.activeSessionId = 0;
      stopListening(true);
      if (btnVoiceDone) btnVoiceDone.classList.add("hidden");
      if (btnVoiceCancel) btnVoiceCancel.classList.add("hidden");
      if (!joined) { setCaption("", false); showToast("No speech captured yet.", { kind: "warn", durationMs: 2000 }); return null; }
      const parsed = helpers.parseVoiceUtterance(joined, { wakeWordOnly: false });
      const text = (parsed && parsed.text) ? parsed.text : joined;
      const norm = normalizeDedupText(text), now = Date.now();
      if (norm && norm === state.lastSubmittedText && (now - state.lastSubmittedAt) < 8000) { setCaption("", false); return null; }
      state.submitting = true; state.lastSubmittedText = norm; state.lastSubmittedAt = now;
      setCaption(`✓ ${text}`, true);
      state.captionClearTimer = setTimeout(() => { state.captionClearTimer = null; if (!state.listening && state.draftParts.length === 0) setCaption("", false); }, 1800);
      return Promise.resolve(submitBug({ text, source: "voice" })).finally(() => { state.submitting = false; });
    }

    function cancelVoiceDraft() {
      clearAllVoiceTimers();
      if (state.activeSessionId) state.submittedSessionId = state.activeSessionId;
      state.activeSessionId = 0; state.draftParts = []; state.interimText = "";
      stopListening(true);
      if (btnVoiceDone) btnVoiceDone.classList.add("hidden");
      if (btnVoiceCancel) btnVoiceCancel.classList.add("hidden");
      setCaption("", false);
      showToast("Cancelled.", { kind: "ok", durationMs: 2000 });
    }

    function handleFinalTranscript(transcript, fromSessionId) {
      const sid = fromSessionId != null ? fromSessionId : state.activeSessionId;
      if (!state.listening || !state.activeSessionId || sid !== state.activeSessionId || state.submittedSessionId === sid || state.submitting) return;
      const raw = String(transcript || "").trim();
      if (!raw) return;
      const parsed = helpers.parseVoiceUtterance(raw, { wakeWordOnly: state.draftParts.length === 0 && prefs.wakeWordOnly });
      if (parsed.action === "undo") {
        state.draftParts = []; state.interimText = ""; setCaption("Undoing last bug…", true);
        if (state.lastLogged) undoBug(state.lastLogged.id, state.lastLogged.updatedRange);
        else showToast("Nothing to undo yet.", { kind: "warn" });
        return;
      }
      if (parsed.action === "cancel") { cancelVoiceDraft(); return; }
      const chunk = parsed.action === "log" ? parsed.text : (state.draftParts.length > 0 ? raw : "");
      if (!chunk) return;
      const doneMatch = /\b(?:send\s+bug|log\s+bug|i'?m\s+done|done\s+reporting)\.?$/i.exec(chunk);
      if (doneMatch) {
        const trimmed = chunk.slice(0, doneMatch.index).replace(/[\s,]+$/, "").trim();
        if (trimmed) state.draftParts.push(trimmed);
        state.interimText = "";
        commitVoiceDraft({ sessionId: sid });
        return;
      }
      state.draftParts.push(chunk); state.interimText = ""; renderDraftCaption();
    }

    root.__POCKET_VOICE_EVENT__ = function (kind, text) {
      const blocked = !state.listening || !state.activeSessionId || state.submittedSessionId === state.activeSessionId || state.submitting;
      if (kind === "partial") { if (!blocked) { state.interimText = String(text || "").trim(); renderDraftCaption(); } }
      else if (kind === "final") { if (!blocked) handleFinalTranscript(String(text || ""), state.activeSessionId); }
      else if (kind === "idle" && (!state.listening || state.submittedSessionId === state.sessionId)) return;
      else applyNativeEvent(VN ? VN.describeEvent(kind, text) : null);
    };

    function applyNativeEvent(ev) {
      if (!ev) return;
      if (ev.type === "permission-state") {
        if (ev.granted && state.permError) {
          state.permError = "";
          state.permBlocked = false;
          showToast("Microphone allowed — tap MIC and talk!", { kind: "ok" });
        } else if (ev.blocked) {
          state.permBlocked = true;
        }
        syncVoiceUi();
        return;
      }
      if (ev.clearError) { state.permError = ""; state.permBlocked = false; state.supported = true; }
      if (ev.unsupported) state.supported = false;
      if (ev.blocked) state.permBlocked = true;
      if (ev.permError) state.permError = ev.permError;
      if (ev.listening === false) { state.listening = false; setCaption("", false); }
      if (ev.caption) setCaption(ev.caption, false);
      syncVoiceUi();
      if (ev.unsupported && !state.open) openFeedbackModal();
      if (ev.message && !ev.silent) {
        showToast(ev.message, { kind: ev.toastKind, settings: ev.offerSettings, durationMs: ev.offerSettings ? 12000 : 0 });
      }
    }

    function startRecognitionInstance(expectedSessionId) {
      const sid = expectedSessionId || state.activeSessionId;
      if (!SpeechRec || !state.listening || !sid || sid !== state.activeSessionId || state.submittedSessionId === sid) return;
      detachAndAbortRecognition();
      try {
        const rec = new SpeechRec();
        rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
        rec.lang = (root.navigator && root.navigator.language) || "en-US";
        state.recognition = rec;
        rec.onresult = (ev) => {
          if (sid !== state.activeSessionId || !state.listening || state.submittedSessionId === sid || state.submitting) return;
          state.restartBackoff = 300;
          let interim = "";
          for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
            if (sid !== state.activeSessionId || !state.listening || state.submittedSessionId === sid || state.submitting) return;
            const r = ev.results[i], transcript = r && r[0] && r[0].transcript ? String(r[0].transcript) : "";
            if (r.isFinal) handleFinalTranscript(transcript, sid); else interim += transcript;
          }
          if (sid !== state.activeSessionId || !state.listening || state.submittedSessionId === sid) return;
          state.interimText = interim.trim(); renderDraftCaption();
        };
        rec.onerror = (ev) => {
          if (sid !== state.activeSessionId || !state.listening) return;
          const code = ev && ev.error ? String(ev.error) : "";
          if (code === "not-allowed" || code === "service-not-allowed") {
            state.permError = "Microphone permission blocked — allow mic access in browser settings.";
            state.listening = false; state.activeSessionId = 0; clearAllVoiceTimers(); setCaption("", false); syncVoiceUi();
            showToast(state.permError, { kind: "warn" });
            return;
          }
          if (code === "no-speech" || code === "aborted") return;
          state.restartBackoff = Math.min(2000, state.restartBackoff + 300);
        };
        rec.onend = () => {
          if (state.recognition === rec) state.recognition = null;
          if (sid !== state.activeSessionId || state.submittedSessionId === sid) return;
          if (state.listening && !document.hidden) scheduleRestart(sid); else renderDraftCaption();
        };
        rec.start();
      } catch {
        state.restartBackoff = Math.min(2000, state.restartBackoff + 400);
        if (state.listening && sid === state.activeSessionId && state.submittedSessionId !== sid) scheduleRestart(sid);
      }
    }

    function startListening() {
      const nv = getNativeVoice();
      if (!nv && !state.secure) { openFeedbackModal(); showToast("Voice mic requires HTTPS.", { kind: "warn" }); return false; }
      if (!nv && !state.supported) { openFeedbackModal(); showToast("Voice recognition not supported here — type your bug!", { kind: "warn" }); return false; }
      clearAllVoiceTimers(); detachAndAbortRecognition();
      state.sessionId += 1;
      const sid = state.sessionId;
      state.activeSessionId = sid; state.permError = ""; state.listening = true; state.draftParts = []; state.interimText = ""; state.restartBackoff = 300;
      syncVoiceUi(); renderDraftCaption();
      if (nv) {
        if (VN.permissionState(nv) !== "granted") setCaption("Allow microphone access to talk…", false);
        try { nv.start(); } catch { stopListening(); showToast("Could not start the microphone — tap MIC to retry.", { kind: "warn", settings: true }); return false; }
      } else startRecognitionInstance(sid);
      return true;
    }

    function stopListening(preserveCaption) {
      state.listening = false; state.activeSessionId = 0; clearAllVoiceTimers();
      const nv = getNativeVoice();
      if (nv) {
        try { if (typeof nv.cancel === "function") nv.cancel(); else if (typeof nv.stop === "function") nv.stop(); }
        catch { try { if (typeof nv.stop === "function") nv.stop(); } catch {} }
      }
      detachAndAbortRecognition();
      if (!preserveCaption) renderDraftCaption();
      syncVoiceUi();
    }

    function toggleVoiceBugMic() {
      if (state.listening) {
        if (state.draftParts.length > 0 || state.interimText) commitVoiceDraft();
        else stopListening();
      } else {
        startListening();
      }
      return state.listening;
    }

    function openFeedbackModal() {
      if (!overlay) return;
      if (A.audio && typeof A.audio.unlock === "function") A.audio.unlock();
      state.prevPhase = (A.engine && A.engine.state && A.engine.state.phase) || "title";
      state.open = true;
      overlay.classList.remove("hidden");
      if (formMsg) formMsg.textContent = "";
      syncAuthUi();
      syncVoiceUi();
      updateHudVisibility();
    }

    function closeFeedbackModal() {
      if (!overlay) return;
      state.open = false;
      overlay.classList.add("hidden");
      A.lastMs = performance.now();
      A.accum = 0;
      updateHudVisibility();
    }

    if (btnVoiceDone) btnVoiceDone.addEventListener("click", () => commitVoiceDraft());
    if (btnVoiceCancel) btnVoiceCancel.addEventListener("click", () => cancelVoiceDraft());
    if (btnMic) btnMic.addEventListener("click", () => toggleVoiceBugMic());
    root.__POCKET_VOICE_TEST__ = {
      commitVoiceDraft, cancelVoiceDraft, startListening, stopListening, clearAllVoiceTimers,
      getDraft: () => state.draftParts.slice(),
      getState: () => ({
        listening: state.listening, sessionId: state.sessionId, activeSessionId: state.activeSessionId,
        submittedSessionId: state.submittedSessionId, submitting: state.submitting,
        draftParts: state.draftParts.slice(), interimText: state.interimText, hasRecognition: Boolean(state.recognition),
        hasTimers: Boolean(state.restartTimer || state.silenceTimer || state.autoStopTimer || state.maxDurationTimer || state.noSpeechTimer),
      }),
    };
    if (btnMobBug) btnMobBug.addEventListener("click", () => toggleVoiceBugMic());
    if (btnOpen) btnOpen.addEventListener("click", () => openFeedbackModal());
    if (btnTitleFb) btnTitleFb.addEventListener("click", () => openFeedbackModal());
    if (btnPauseFb) btnPauseFb.addEventListener("click", () => openFeedbackModal());
    if (btnClose) btnClose.addEventListener("click", () => closeFeedbackModal());
    if (btnModalMic) btnModalMic.addEventListener("click", () => toggleVoiceBugMic());
    if (btnVoiceMode) btnVoiceMode.addEventListener("click", () => { prefs.wakeWordOnly = !prefs.wakeWordOnly; saveVoicePrefs(prefs); syncVoiceUi(); });
    if (btnDuck) btnDuck.addEventListener("click", () => { prefs.duckMusic = !prefs.duckMusic; saveVoicePrefs(prefs); syncVoiceUi(); });
    if (btnSync) btnSync.addEventListener("click", () => {
      if (!A.waymark) return;
      A.waymark.flushQueue().then((res) => { showToast(res.synced > 0 ? `Synced ${res.synced} queued bug(s)!` : "No queued bugs synced.", { kind: res.ok ? "ok" : "warn" }); syncAuthUi(); });
    });
    if (btnSubmit) btnSubmit.addEventListener("click", () => {
      if (state.submitting) return;
      const txt = input ? input.value.trim() : "";
      if (!txt) { if (formMsg) formMsg.textContent = "Describe the bug or idea first."; return; }
      state.submitting = true;
      btnSubmit.disabled = true;
      if (formMsg) formMsg.textContent = "Logging…";
      submitBug({ text: txt, source: "manual", priority: selPriority ? selPriority.value : "auto", category: selCategory ? selCategory.value : "auto" }).then((res) => {
        if (input) input.value = "";
        if (formMsg) formMsg.textContent = res && res.ok ? "Logged to Waymark board!" : "Saved locally — sign in with Google to sync.";
      }).finally(() => {
        state.submitting = false;
        btnSubmit.disabled = false;
      });
    });

    document.addEventListener("visibilitychange", () => {
      if (!state.listening) return;
      if (document.hidden && state.recognition) {
        detachAndAbortRecognition();
      } else if (!document.hidden && !state.recognition && state.activeSessionId && state.submittedSessionId !== state.activeSessionId) {
        scheduleRestart(state.activeSessionId);
      }
    });

    if (A.waymark) A.waymark.onChange(syncAuthUi);
    syncAuthUi();
    syncVoiceUi();

    A.captureGameSnapshot = captureGameSnapshot;
    A.toggleVoiceBugMic = toggleVoiceBugMic;
    A.openFeedbackModal = openFeedbackModal;
    A.closeFeedbackModal = closeFeedbackModal;
    A.syncVoiceBugHud = updateHudVisibility;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
