(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  const VOICE_PREFS_KEY = "bb.voicePrefs.v1";

  function readVoicePrefs() {
    try {
      const raw = root.localStorage && root.localStorage.getItem(VOICE_PREFS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        wakeWordOnly: Boolean(parsed.wakeWordOnly),
        duckMusic: parsed.duckMusic !== false,
      };
    } catch {
      return { wakeWordOnly: false, duckMusic: true };
    }
  }

  function saveVoicePrefs(prefs) {
    try {
      if (root.localStorage) root.localStorage.setItem(VOICE_PREFS_KEY, JSON.stringify(prefs));
    } catch { /* ignore */ }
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
      open: false,
      prevPhase: "",
      listening: false,
      starting: false,
      supported: Boolean(getNativeVoice() || SpeechRec),
      secure: Boolean(getNativeVoice() || root.isSecureContext),
      permError: "",
      permBlocked: false,
      lastLogged: null,
      restartTimer: null,
      restartBackoff: 300,
      recognition: null,
    };
    A.feedbackState = state;

    const $ = (id) => document.getElementById(id);
    const hud = $("voiceBugHud");
    const btnMic = $("btnVoiceMic");
    const btnMobBug = $("btnMobBug");
    const btnOpen = $("btnFeedbackOpen");
    const authDot = $("feedbackAuthDot");
    const queueBadge = $("feedbackQueueBadge");
    const captionBar = $("voiceCaptionBar");
    const captionText = $("voiceCaptionText");
    const toastHost = $("voiceToastHost");

    const overlay = $("feedbackOverlay");
    const btnClose = $("btnFeedbackClose");
    const authSection = $("feedbackAuthBox");
    const voiceWarn = $("feedbackVoiceWarn");
    const btnModalMic = $("btnFeedbackMic");
    const btnVoiceMode = $("btnFeedbackVoiceMode");
    const btnDuck = $("btnFeedbackDuck");
    const input = $("feedbackInput");
    const selPriority = $("feedbackPriority");
    const selCategory = $("feedbackCategory");
    const btnSubmit = $("btnFeedbackSubmit");
    const btnSync = $("btnFeedbackSync");
    const formMsg = $("feedbackFormMsg");
    const recentList = $("feedbackRecentList");
    const btnTitleFb = $("btnTitleFeedback");
    const btnPauseFb = $("btnPauseFeedback");

    function getVersion() {
      return (A.content && A.content.GAME_VERSION) ||
        (root.__BLINK_STATIC_VERSION__) ||
        "3.0.50";
    }

    function captureGameSnapshot() {
      const g = (A.engine && A.engine.state) || {};
      const rm = (A.engine && typeof A.engine.curRoom === "function" && A.engine.curRoom()) || null;
      const heroes = (A.content && A.content.HEROES) || [];
      const hero = heroes[g.heroIdx] ? heroes[g.heroIdx].id || heroes[g.heroIdx].name : String(g.heroIdx || 0);
      const roomPart = rm ? `F${g.floorNum || 1} L${(g.roomZ || 0) + 1} (${g.roomX || 0},${g.roomY || 0} t=${rm.type}${rm.cleared ? " clr" : ""})` : `F${g.floorNum || 1}`;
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
      const row = A.el("div", {
        className: `bb-vtoast${options.kind ? " bb-vtoast-" + options.kind : ""}`,
        role: "status",
      }, [
        A.el("span", { className: "bb-vtoast-txt", textContent: msg }),
      ]);
      if (options.undoItem) {
        const undoBtn = A.el("button", {
          type: "button",
          className: "bb-vtoast-undo",
          "aria-label": "Undo last logged bug",
          textContent: "UNDO",
        });
        undoBtn.addEventListener("click", () => {
          row.remove();
          undoBug(options.undoItem.id, options.undoItem.updatedRange);
        });
        row.appendChild(undoBtn);
      }
      const nvs = options.settings ? getNativeVoice() : null;
      if (nvs && VN.canOpenSettings(nvs)) {
        row.appendChild(VN.buildSettingsButton(A.el, nvs, () => row.remove()));
      }
      toastHost.appendChild(row);
      setTimeout(() => {
        if (row.parentNode) row.remove();
      }, options.durationMs || (options.undoItem ? 8000 : 4500));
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
            A.el("a", {
              className: "bb-mini-btn bb-mini-gold bb-fb-link",
              href: st.boardUrl,
              target: "_blank",
              rel: "noopener noreferrer",
              textContent: "OPEN BOARD",
            }),
          ]);
          const outBtn = A.el("button", {
            type: "button",
            id: "btnWaymarkLogout",
            className: "bb-mini-btn",
            "aria-label": "Sign out of Google Waymark",
            textContent: "SIGN OUT",
          });
          outBtn.addEventListener("click", () => {
            if (A.waymark) A.waymark.logout();
          });
          acts.appendChild(outBtn);
          authSection.appendChild(info);
          authSection.appendChild(acts);
        } else {
          const msg = A.el("div", { className: "bb-fb-user-meta" }, [
            A.el("strong", { textContent: "Sign in with Google (Waymark)" }),
            A.el("span", { textContent: st.lastError || "Bugs queue locally until you sign in, then auto-sync to the workboard." }),
          ]);
          const acts = A.el("div", { className: "bb-fb-auth-actions" });
          const loginBtn = A.el("button", {
            type: "button",
            id: "btnWaymarkLogin",
            className: "bb-mini-btn bb-mini-gold",
            "aria-label": "Sign in with Google via Waymark",
            textContent: "SIGN IN WITH GOOGLE (WAYMARK)",
          });
          loginBtn.addEventListener("click", () => {
            if (!A.waymark) return;
            loginBtn.disabled = true;
            loginBtn.textContent = "OPENING GOOGLE...";
            A.waymark.login().then((res) => {
              if (!res || !res.redirecting) {
                loginBtn.disabled = false;
                syncAuthUi();
                if (res && !res.ok && res.error) showToast(res.error, { kind: "warn" });
              }
            });
          });
          acts.appendChild(loginBtn);
          acts.appendChild(A.el("a", {
            className: "bb-mini-btn bb-fb-link",
            href: st.boardUrl,
            target: "_blank",
            rel: "noopener noreferrer",
            textContent: "VIEW BOARD",
          }));
          authSection.appendChild(msg);
          authSection.appendChild(acts);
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
      if (btnVoiceMode) {
        btnVoiceMode.textContent = prefs.wakeWordOnly ? 'VOICE: SAY "BUG" FIRST' : "VOICE: ALWAYS LISTEN";
      }
      if (btnDuck) {
        btnDuck.textContent = prefs.duckMusic ? "LOWER MUSIC ON MIC: ON" : "LOWER MUSIC ON MIC: OFF";
      }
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

    function scheduleRestart() {
      if (state.restartTimer) clearTimeout(state.restartTimer);
      if (!state.listening) return;
      state.restartTimer = setTimeout(() => {
        state.restartTimer = null;
        if (state.listening && !document.hidden) startRecognitionInstance();
      }, state.restartBackoff);
    }

    function handleFinalTranscript(transcript) {
      const parsed = helpers.parseVoiceUtterance(transcript, { wakeWordOnly: prefs.wakeWordOnly });
      if (parsed.action === "undo") {
        setCaption("Undoing last bug…", true);
        if (state.lastLogged) undoBug(state.lastLogged.id, state.lastLogged.updatedRange);
        else showToast("Nothing to undo yet.", { kind: "warn" });
      } else if (parsed.action === "cancel") {
        setCaption("", false);
        showToast("Cancelled.", { kind: "ok", durationMs: 2000 });
      } else if (parsed.action === "log") {
        setCaption(`✓ ${parsed.text}`, true);
        submitBug({ text: parsed.text, source: "voice" });
        setTimeout(() => { if (!state.listening) setCaption("", false); }, 1800);
      }
    }

    root.__POCKET_VOICE_EVENT__ = function (kind, text) {
      if (kind === "partial") {
        if (text && String(text).trim()) setCaption(String(text).trim(), false);
      } else if (kind === "final") {
        handleFinalTranscript(String(text || ""));
      } else {
        applyNativeEvent(VN ? VN.describeEvent(kind, text) : null);
      }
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

    function startRecognitionInstance() {
      if (!SpeechRec || !state.listening) return;
      try {
        const rec = new SpeechRec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 1;
        rec.lang = (root.navigator && root.navigator.language) || "en-US";
        state.recognition = rec;

        rec.onresult = (ev) => {
          state.restartBackoff = 300;
          let interim = "";
          for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
            const r = ev.results[i];
            const transcript = r && r[0] && r[0].transcript ? String(r[0].transcript) : "";
            if (r.isFinal) {
              handleFinalTranscript(transcript);
            } else {
              interim += transcript;
            }
          }
          if (interim.trim()) setCaption(interim.trim(), false);
        };

        rec.onerror = (ev) => {
          const code = ev && ev.error ? String(ev.error) : "";
          if (code === "not-allowed" || code === "service-not-allowed") {
            state.permError = "Microphone permission blocked — allow mic access in browser settings.";
            state.listening = false;
            setCaption("", false);
            syncVoiceUi();
            showToast(state.permError, { kind: "warn" });
            return;
          }
          if (code === "no-speech" || code === "aborted") return;
          state.restartBackoff = Math.min(2000, state.restartBackoff + 300);
        };

        rec.onend = () => {
          state.recognition = null;
          if (state.listening && !document.hidden) scheduleRestart();
          else setCaption("", false);
        };

        rec.start();
      } catch {
        state.restartBackoff = Math.min(2000, state.restartBackoff + 400);
        if (state.listening) scheduleRestart();
      }
    }

    function startListening() {
      const nv = getNativeVoice();
      if (!nv && !state.secure) {
        openFeedbackModal();
        showToast("Voice mic requires HTTPS.", { kind: "warn" });
        return false;
      }
      if (!nv && !state.supported) {
        openFeedbackModal();
        showToast("Voice recognition not supported here — type your bug!", { kind: "warn" });
        return false;
      }
      state.permError = "";
      state.listening = true;
      state.restartBackoff = 300;
      syncVoiceUi();
      setCaption(prefs.wakeWordOnly ? "Listening… say \"Bug …\"" : "Listening… just talk to log bugs", false);
      if (nv) {
        if (VN.permissionState(nv) !== "granted") setCaption("Allow microphone access to talk…", false);
        try {
          nv.start();
        } catch {
          stopListening();
          showToast("Could not start the microphone — tap MIC to retry.", { kind: "warn", settings: true });
          return false;
        }
      } else {
        startRecognitionInstance();
      }
      return true;
    }

    function stopListening() {
      state.listening = false;
      if (state.restartTimer) {
        clearTimeout(state.restartTimer);
        state.restartTimer = null;
      }
      const nv = getNativeVoice();
      if (nv && typeof nv.stop === "function") {
        try { nv.stop(); } catch { /* ignore */ }
      }
      if (state.recognition) {
        try { state.recognition.stop(); } catch { /* ignore */ }
        state.recognition = null;
      }
      setCaption("", false);
      syncVoiceUi();
    }

    function toggleVoiceBugMic() {
      if (state.listening) stopListening();
      else startListening();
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

    if (btnMic) btnMic.addEventListener("click", () => toggleVoiceBugMic());
    if (btnMobBug) btnMobBug.addEventListener("click", () => toggleVoiceBugMic());
    if (btnOpen) btnOpen.addEventListener("click", () => openFeedbackModal());
    if (btnTitleFb) btnTitleFb.addEventListener("click", () => openFeedbackModal());
    if (btnPauseFb) btnPauseFb.addEventListener("click", () => openFeedbackModal());
    if (btnClose) btnClose.addEventListener("click", () => closeFeedbackModal());
    if (btnModalMic) btnModalMic.addEventListener("click", () => toggleVoiceBugMic());
    if (btnVoiceMode) btnVoiceMode.addEventListener("click", () => {
      prefs.wakeWordOnly = !prefs.wakeWordOnly;
      saveVoicePrefs(prefs);
      syncVoiceUi();
    });
    if (btnDuck) btnDuck.addEventListener("click", () => {
      prefs.duckMusic = !prefs.duckMusic;
      saveVoicePrefs(prefs);
      syncVoiceUi();
    });
    if (btnSync) btnSync.addEventListener("click", () => {
      if (!A.waymark) return;
      A.waymark.flushQueue().then((res) => {
        showToast(res.synced > 0 ? `Synced ${res.synced} queued bug(s)!` : "No queued bugs synced.", { kind: res.ok ? "ok" : "warn" });
        syncAuthUi();
      });
    });
    if (btnSubmit) btnSubmit.addEventListener("click", () => {
      const txt = input ? input.value.trim() : "";
      if (!txt) {
        if (formMsg) formMsg.textContent = "Describe the bug or idea first.";
        return;
      }
      if (formMsg) formMsg.textContent = "Logging…";
      submitBug({
        text: txt,
        source: "manual",
        priority: selPriority ? selPriority.value : "auto",
        category: selCategory ? selCategory.value : "auto",
      }).then((res) => {
        if (input) input.value = "";
        if (formMsg) {
          formMsg.textContent = res && res.ok ? "Logged to Waymark board!" : "Saved locally — sign in with Google to sync.";
        }
      });
    });

    document.addEventListener("visibilitychange", () => {
      if (!state.listening) return;
      if (document.hidden && state.recognition) {
        try { state.recognition.stop(); } catch { /* ignore */ }
      } else if (!document.hidden && !state.recognition) {
        scheduleRestart();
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
