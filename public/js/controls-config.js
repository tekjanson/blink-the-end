(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  root.BlinkClient.attachControlsConfig = function attachControlsConfig(A) {
    const STORAGE_KEY = "bb.controls.v2";
    const LEGACY_KEY = "bb.controls.v1";
    const MAX_BINDS = 3;

    const PAD_BUTTON_NAMES = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "SELECT", "START", "L3", "R3"];
    const DEFAULT_CONTROL_CONFIG = {
      pad: {
        attack: [0],
        interact: [0],
        jump: [1],
        blink: [4, 5, 2],
        inventory: [3],
        pause: [9],
        guide: [8],
      },
      kb: {
        up: ["w", "arrowup"],
        down: ["s", "arrowdown"],
        left: ["a", "arrowleft"],
        right: ["d", "arrowright"],
        attack: ["f"],
        interact: ["e", "enter"],
        jump: [" "],
        blink: ["shift", "x"],
        inventory: ["y", "i"],
        tech: ["t"],
        deck: ["k"],
        lore: ["l"],
        graph: ["g"],
      },
      touch: { layout: "arc", size: "md", gap: "normal", opacity: "normal" },
    };

    const PAD_PRESETS = [
      { id: "default", label: "DEFAULT", pad: { attack: [0], interact: [0], jump: [1], blink: [4, 5, 2], inventory: [3], pause: [9], guide: [8] } },
      { id: "platformer", label: "PLATFORMER", pad: { attack: [2], interact: [0], jump: [0], blink: [4, 5], inventory: [3], pause: [9], guide: [8] } },
      { id: "shoulder", label: "SHOULDER", pad: { attack: [5], interact: [0], jump: [0], blink: [4, 6], inventory: [2], pause: [9], guide: [8] } },
      { id: "blinkA", label: "BLINK ON A", pad: { attack: [2], interact: [3], jump: [1], blink: [0, 4, 5], inventory: [7], pause: [9], guide: [8] } },
    ];
    const KB_PRESETS = [
      { id: "wasd", label: "WASD", kb: { up: ["w", "arrowup"], down: ["s", "arrowdown"], left: ["a", "arrowleft"], right: ["d", "arrowright"], attack: ["f"], interact: ["e", "enter"], jump: [" "], blink: ["shift", "x"], inventory: ["y", "i"], tech: ["t"], deck: ["k"], lore: ["l"], graph: ["g"] } },
      { id: "arrows", label: "ARROWS + ZXC", kb: { up: ["arrowup"], down: ["arrowdown"], left: ["arrowleft"], right: ["arrowright"], attack: ["z"], interact: ["e", "enter"], jump: ["x"], blink: ["c", "shift"], inventory: ["i"], tech: ["t"], deck: ["k"], lore: ["l"], graph: ["g"] } },
    ];
    const PAD_REBIND_ROWS = [
      ["attack", "Attack / Slash"],
      ["interact", "Activate / Interact (Shop / Loot / Door)"],
      ["jump", "Jump / Hold to Glide"],
      ["blink", "Blink Dash (Hold)"],
      ["inventory", "Gear & Inventory"],
      ["pause", "Pause Menu"],
      ["guide", "Controls & Guide"],
    ];
    const KB_REBIND_ROWS = [
      ["up", "Move Up"],
      ["down", "Move Down"],
      ["left", "Move Left"],
      ["right", "Move Right"],
      ["attack", "Attack / Slash"],
      ["interact", "Activate / Interact (Shop / Loot / Door)"],
      ["jump", "Jump / Glide"],
      ["blink", "Blink Dash"],
      ["inventory", "Gear & Inventory"],
      ["tech", "Tech Tree"],
      ["deck", "Deck Builder"],
    ];
    const TOUCH_OPTION_ROWS = [
      ["layout", "LAYOUT", [["arc", "Classic Arc"], ["swap", "Swap Hit/Jump"], ["blinkLow", "Blink Low"], ["lefty", "Left-Handed"]]],
      ["size", "BUTTON SIZE", [["sm", "Compact"], ["md", "Normal"], ["lg", "Large"]]],
      ["gap", "SPACING", [["tight", "Compact"], ["normal", "Normal"], ["wide", "Wide"]]],
      ["opacity", "OPACITY", [["subtle", "Light"], ["normal", "Normal"], ["solid", "Solid"]]],
    ];

    function normPadArr(val, fallback) {
      let arr = [];
      if (Array.isArray(val)) arr = val.slice();
      else if (typeof val === "number" && val >= 0) arr = [val];
      else arr = fallback.slice();
      const out = [];
      for (let i = 0; i < arr.length; i += 1) {
        const n = Math.floor(Number(arr[i]));
        if (n >= 0 && n < PAD_BUTTON_NAMES.length && out.indexOf(n) < 0) out.push(n);
      }
      return out.length > 0 ? out.slice(0, MAX_BINDS) : fallback.slice();
    }

    function normKbArr(val, fallback) {
      let arr = [];
      if (Array.isArray(val)) arr = val.slice();
      else if (typeof val === "string" && val.length > 0) arr = [val];
      else arr = fallback.slice();
      const out = [];
      for (let i = 0; i < arr.length; i += 1) {
        const s = String(arr[i] || "").toLowerCase();
        if (s && out.indexOf(s) < 0) out.push(s);
      }
      return out.length > 0 ? out.slice(0, MAX_BINDS) : fallback.slice();
    }

    function cloneControlConfig(src) {
      const sp = (src && src.pad) || {};
      const sk = (src && src.kb) || {};
      const st = (src && src.touch) || {};
      const pad = {};
      Object.keys(DEFAULT_CONTROL_CONFIG.pad).forEach((k) => {
        pad[k] = normPadArr(sp[k], DEFAULT_CONTROL_CONFIG.pad[k]);
      });
      if (typeof sp.blinkAlt === "number" && sp.blinkAlt >= 0 && !Array.isArray(sp.blink)) {
        if (pad.blink.indexOf(sp.blinkAlt) < 0 && pad.blink.length < MAX_BINDS) pad.blink.push(sp.blinkAlt);
      }
      const kb = {};
      Object.keys(DEFAULT_CONTROL_CONFIG.kb).forEach((k) => {
        kb[k] = normKbArr(sk[k], DEFAULT_CONTROL_CONFIG.kb[k]);
      });
      // Migrate legacy conflict where WASD right="d" collided with deck="d"
      if (kb.right.indexOf("d") >= 0 && kb.deck.indexOf("d") >= 0) {
        kb.deck = kb.deck.filter((key) => key !== "d");
        if (kb.deck.length === 0) kb.deck = ["k"];
      }
      const touch = Object.assign({}, DEFAULT_CONTROL_CONFIG.touch, st);
      return { pad, kb, touch };
    }

    A.CONTROL_CONFIG_STORAGE_KEY = STORAGE_KEY;
    A.DEFAULT_CONTROL_CONFIG = DEFAULT_CONTROL_CONFIG;
    A.PAD_BUTTON_NAMES = PAD_BUTTON_NAMES;
    A.PAD_PRESETS = PAD_PRESETS;
    A.KB_PRESETS = KB_PRESETS;
    A.PAD_REBIND_ROWS = PAD_REBIND_ROWS;
    A.KB_REBIND_ROWS = KB_REBIND_ROWS;
    A.TOUCH_OPTION_ROWS = TOUCH_OPTION_ROWS;
    A.rebindState = { active: false, mode: null, action: null, slot: -1 };
    A.controlConfig = cloneControlConfig(DEFAULT_CONTROL_CONFIG);

    A.loadControlConfig = function loadControlConfig() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem(LEGACY_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object") {
            A.controlConfig = cloneControlConfig(parsed);
          }
        }
      } catch (e) {}
    };

    A.saveControlConfig = function saveControlConfig() {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(A.controlConfig));
      } catch (e) {}
    };

    A.applyTouchControlConfig = function applyTouchControlConfig() {
      const padEl = A.mobileTouchPad;
      if (!padEl) return;
      const t = (A.controlConfig && A.controlConfig.touch) || DEFAULT_CONTROL_CONFIG.touch;
      ["arc", "swap", "blinkLow", "lefty"].forEach((v) => padEl.classList.toggle("bb-tpad-layout-" + v, t.layout === v));
      ["sm", "md", "lg"].forEach((v) => padEl.classList.toggle("bb-tpad-size-" + v, t.size === v));
      ["tight", "normal", "wide"].forEach((v) => padEl.classList.toggle("bb-tpad-gap-" + v, t.gap === v));
      ["subtle", "normal", "solid"].forEach((v) => padEl.classList.toggle("bb-tpad-op-" + v, t.opacity === v));
    };

    A.resetControlConfig = function resetControlConfig(tabOnly) {
      if (tabOnly === "pad") A.controlConfig.pad = cloneControlConfig(DEFAULT_CONTROL_CONFIG).pad;
      else if (tabOnly === "kb") A.controlConfig.kb = cloneControlConfig(DEFAULT_CONTROL_CONFIG).kb;
      else if (tabOnly === "touch") A.controlConfig.touch = Object.assign({}, DEFAULT_CONTROL_CONFIG.touch);
      else A.controlConfig = cloneControlConfig(DEFAULT_CONTROL_CONFIG);
      A.rebindState = { active: false, mode: null, action: null, slot: -1 };
      A.saveControlConfig();
      A.applyTouchControlConfig();
      A.renderControlsList();
    };

    A.formatKeyName = function formatKeyName(k) {
      if (k === " ") return "SPACE";
      if (!k) return "---";
      const map = {
        arrowup: "UP", arrowdown: "DOWN", arrowleft: "LEFT", arrowright: "RIGHT",
        shift: "SHIFT", control: "CTRL", alt: "ALT", escape: "ESC", enter: "ENTER", tab: "TAB",
      };
      return map[k] || String(k).toUpperCase();
    };

    A.formatPadBtn = function formatPadBtn(idx) {
      return (idx >= 0 && idx < PAD_BUTTON_NAMES.length) ? PAD_BUTTON_NAMES[idx] : ("BTN " + idx);
    };

    A.isPadActionDown = function isPadActionDown(action, rawButtons) {
      const list = (A.controlConfig.pad && A.controlConfig.pad[action]) || [];
      for (let i = 0; i < list.length; i += 1) {
        if (rawButtons && rawButtons[list[i]]) return true;
      }
      return false;
    };

    A.isPadActionEdge = function isPadActionEdge(action, rawEdges) {
      const list = (A.controlConfig.pad && A.controlConfig.pad[action]) || [];
      for (let i = 0; i < list.length; i += 1) {
        if (rawEdges && rawEdges[list[i]]) return true;
      }
      return false;
    };

    A.isKbActionDown = function isKbActionDown(action, keysSet) {
      const list = (A.controlConfig.kb && A.controlConfig.kb[action]) || [];
      for (let i = 0; i < list.length; i += 1) {
        if (keysSet && keysSet.has(list[i])) return true;
      }
      return false;
    };

    A.isKbActionKey = function isKbActionKey(action, key) {
      const list = (A.controlConfig.kb && A.controlConfig.kb[action]) || [];
      return list.indexOf(key) >= 0;
    };

    A.formatActionPromptTag = function formatActionPromptTag(action, usePad) {
      if (usePad) {
        const list = (A.controlConfig.pad && A.controlConfig.pad[action]) || [];
        return list.length > 0 ? list.slice(0, 2).map(A.formatPadBtn).join("/") : "A";
      }
      const list = (A.controlConfig.kb && A.controlConfig.kb[action]) || [];
      return list.length > 0 ? list.slice(0, 2).map(A.formatKeyName).join("/") : "E";
    };

    A.formatInteractText = function formatInteractText(str) {
      if (!str) return "";
      if (A.isTouchUiActive && A.isTouchUiActive()) return String(str).replace(/\[A\] /g, "Tap ");
      const tag = A.formatActionPromptTag("interact", A.padDirectConnected);
      return String(str).replace(/\[A\]/g, "[" + tag + "]");
    };

    A.kbBoundToAction = function kbBoundToAction(key) {
      const actions = ["attack", "interact", "jump", "blink", "inventory", "tech", "deck", "lore", "graph"];
      for (let i = 0; i < actions.length; i += 1) {
        if (A.isKbActionKey(actions[i], key)) return true;
      }
      return false;
    };

    function arrEq(a, b) {
      if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
      for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
      return true;
    }

    A.matchesPadPreset = function matchesPadPreset(preset) {
      return Object.keys(preset.pad).every((k) => arrEq(A.controlConfig.pad[k], preset.pad[k]));
    };

    A.matchesKbPreset = function matchesKbPreset(preset) {
      return Object.keys(preset.kb).every((k) => arrEq(A.controlConfig.kb[k], preset.kb[k]));
    };

    A.bindPadButton = function bindPadButton(action, idx, slotIndex) {
      if (!action || idx < 0 || idx >= PAD_BUTTON_NAMES.length) return;
      const cur = (A.controlConfig.pad[action] || []).slice();
      const s = typeof slotIndex === "number" ? slotIndex : -1;
      if (s < 0) {
        if (cur.indexOf(idx) < 0 && cur.length < MAX_BINDS) cur.push(idx);
      } else if (s < cur.length) {
        cur[s] = idx;
      } else {
        cur.push(idx);
      }
      A.controlConfig.pad[action] = normPadArr(cur, DEFAULT_CONTROL_CONFIG.pad[action]);
      A.rebindState = { active: false, mode: null, action: null, slot: -1 };
      A.saveControlConfig();
      A.renderControlsList();
    };

    A.removePadButton = function removePadButton(action, slotIndex) {
      const cur = (A.controlConfig.pad[action] || []).slice();
      if (cur.length <= 1 || slotIndex < 0 || slotIndex >= cur.length) return;
      cur.splice(slotIndex, 1);
      A.controlConfig.pad[action] = cur;
      A.saveControlConfig();
      A.renderControlsList();
    };

    A.bindKbKey = function bindKbKey(action, key, slotIndex) {
      if (!action || !key) return;
      const k = String(key).toLowerCase();
      const cur = (A.controlConfig.kb[action] || []).slice();
      const s = typeof slotIndex === "number" ? slotIndex : -1;
      if (s < 0) {
        if (cur.indexOf(k) < 0 && cur.length < MAX_BINDS) cur.push(k);
      } else if (s < cur.length) {
        cur[s] = k;
      } else {
        cur.push(k);
      }
      A.controlConfig.kb[action] = normKbArr(cur, DEFAULT_CONTROL_CONFIG.kb[action]);
      A.rebindState = { active: false, mode: null, action: null, slot: -1 };
      A.saveControlConfig();
      A.renderControlsList();
    };

    A.removeKbKey = function removeKbKey(action, slotIndex) {
      const cur = (A.controlConfig.kb[action] || []).slice();
      if (cur.length <= 1 || slotIndex < 0 || slotIndex >= cur.length) return;
      cur.splice(slotIndex, 1);
      A.controlConfig.kb[action] = cur;
      A.saveControlConfig();
      A.renderControlsList();
    };

    A.getControlsFocusItems = function getControlsFocusItems() {
      const items = [];
      if (A.btnControlsBlinkBriefing) items.push(A.btnControlsBlinkBriefing);
      if (A.controlsList) {
        const rows = A.controlsList.querySelectorAll(".bb-ctrl-row-cfg, .bb-ctrl-row-touch");
        for (let i = 0; i < rows.length; i += 1) items.push(rows[i]);
      }
      if (A.btnControlsClose) {
        A.btnControlsClose.textContent = (A.isTouchUiActive && A.isTouchUiActive()) ? "GOT IT! PLAY" : "GOT IT! PLAY [ESC]";
        items.push(A.btnControlsClose);
      }
      return items;
    };

    A.syncControlsFocus = function syncControlsFocus() {
      const items = A.getControlsFocusItems();
      if (items.length === 0) return;
      A.uiFocus.ctrlSel = Math.max(0, Math.min(items.length - 1, A.uiFocus.ctrlSel || 0));
      for (let i = 0; i < items.length; i += 1) {
        const act = i === A.uiFocus.ctrlSel;
        items[i].classList.toggle("bb-sel", act);
        const subBtns = items[i].querySelectorAll("button.bb-ctrl-bind-btn, button.bb-ctrl-add-btn, button.bb-ctrl-del-btn");
        for (let j = 0; j < subBtns.length; j += 1) {
          subBtns[j].classList.toggle("bb-sel", act && j === (A.uiFocus.ctrlChipSel || 0));
        }
        if (act) A.ensureVisible(items[i]);
      }
    };

    function buildMultiBindStrip(mode, action, values, rowIdx) {
      const wrap = A.el("div", { className: "bb-ctrl-binds-wrap" });
      for (let s = 0; s < values.length; s += 1) {
        const val = values[s];
        const isListening = A.rebindState.active && A.rebindState.mode === mode && A.rebindState.action === action && A.rebindState.slot === s;
        const lbl = isListening ? (mode === "pad" ? "PRESS..." : "KEY...") : (mode === "pad" ? A.formatPadBtn(val) : A.formatKeyName(val));
        const bindBtn = A.el("button", {
          type: "button",
          className: "bb-ctrl-bind-btn" + (isListening ? " bb-ctrl-listening" : ""),
          "data-action": action,
          "data-slot": String(s),
          textContent: lbl,
        });
        bindBtn.addEventListener("click", (function (slotCopy) {
          return function () {
            A.uiFocus.ctrlSel = rowIdx;
            if (A.rebindState.active && A.rebindState.mode === mode && A.rebindState.action === action && A.rebindState.slot === slotCopy) {
              A.rebindState = { active: false, mode: null, action: null, slot: -1 };
            } else {
              A.rebindState = { active: true, mode, action, slot: slotCopy };
            }
            A.renderControlsList();
          };
        })(s));
        const chip = A.el("span", { className: "bb-ctrl-bind-chip" }, [bindBtn]);
        if (values.length > 1) {
          const delBtn = A.el("button", {
            type: "button",
            className: "bb-ctrl-del-btn",
            "data-action": action,
            "data-del-slot": String(s),
            "aria-label": "Remove binding",
            textContent: "×",
          });
          delBtn.addEventListener("click", (function (slotCopy) {
            return function () {
              A.uiFocus.ctrlSel = rowIdx;
              if (mode === "pad") A.removePadButton(action, slotCopy);
              else A.removeKbKey(action, slotCopy);
            };
          })(s));
          chip.appendChild(delBtn);
        }
        wrap.appendChild(chip);
      }
      if (values.length < MAX_BINDS) {
        const isAdding = A.rebindState.active && A.rebindState.mode === mode && A.rebindState.action === action && A.rebindState.slot === -1;
        const addBtn = A.el("button", {
          type: "button",
          className: "bb-ctrl-add-btn" + (isAdding ? " bb-ctrl-listening" : ""),
          "data-action": action,
          "data-add": "1",
          textContent: isAdding ? (mode === "pad" ? "PRESS..." : "KEY...") : "+ ADD",
        });
        addBtn.addEventListener("click", () => {
          A.uiFocus.ctrlSel = rowIdx;
          if (isAdding) A.rebindState = { active: false, mode: null, action: null, slot: -1 };
          else A.rebindState = { active: true, mode, action, slot: -1 };
          A.renderControlsList();
        });
        wrap.appendChild(addBtn);
      }
      return wrap;
    }

    A.renderControlsList = function renderControlsList() {
      const { el, clearEl } = A;
      const HOW_TO_PLAY_STEPS = (A.content && A.content.HOW_TO_PLAY_STEPS) || [];
      if (A.howToPlayCards && HOW_TO_PLAY_STEPS) {
        clearEl(A.howToPlayCards);
        HOW_TO_PLAY_STEPS.forEach((st) => {
          const icoGlyph = st.icon === "slash" ? "⚔" : (st.icon === "blood" ? "🩸" : "⚡");
          const icoAnim = st.icon === "blood" ? "bb-skill-ico-drip" : (st.icon === "blink" ? "bb-skill-ico-zap" : "");
          A.howToPlayCards.appendChild(el("div", { className: "bb-htp-card bb-htp-card-" + String(st.step) }, [
            el("div", { className: "bb-htp-ico " + icoAnim, textContent: icoGlyph }),
            el("div", { className: "bb-htp-step", textContent: "STEP " + String(st.step) }),
            el("div", { className: "bb-htp-title", textContent: st.title }),
            el("div", { className: "bb-htp-desc", textContent: st.desc }),
          ]));
        });
      }
      const gTabs = [
        [A.btnGuideTabTouch, "touch"],
        [A.btnGuideTabPad, "pad"],
        [A.btnGuideTabKb, "kb"],
      ];
      for (let i = 0; i < gTabs.length; i += 1) {
        const b = gTabs[i][0], id = gTabs[i][1];
        if (!b) continue;
        const act = A.activeGuideTab === id;
        b.classList.toggle("bb-preset-active", act);
        b.setAttribute("aria-selected", act ? "true" : "false");
      }
      if (A.ctrlPresetBar) {
        clearEl(A.ctrlPresetBar);
        if (A.activeGuideTab === "pad") {
          PAD_PRESETS.forEach((preset) => {
            const btn = el("button", {
              type: "button",
              className: "bb-ctrl-preset-btn" + (A.matchesPadPreset(preset) ? " bb-ctrl-preset-active" : ""),
              "data-preset-id": preset.id,
              textContent: preset.label,
            });
            btn.addEventListener("click", () => {
              A.controlConfig.pad = cloneControlConfig({ pad: preset.pad }).pad;
              A.rebindState = { active: false, mode: null, action: null, slot: -1 };
              A.saveControlConfig();
              A.renderControlsList();
            });
            A.ctrlPresetBar.appendChild(btn);
          });
        } else if (A.activeGuideTab === "kb") {
          KB_PRESETS.forEach((preset) => {
            const btn = el("button", {
              type: "button",
              className: "bb-ctrl-preset-btn" + (A.matchesKbPreset(preset) ? " bb-ctrl-preset-active" : ""),
              "data-preset-id": preset.id,
              textContent: preset.label,
            });
            btn.addEventListener("click", () => {
              A.controlConfig.kb = cloneControlConfig({ kb: preset.kb }).kb;
              A.rebindState = { active: false, mode: null, action: null, slot: -1 };
              A.saveControlConfig();
              A.renderControlsList();
            });
            A.ctrlPresetBar.appendChild(btn);
          });
        }
        const resetBtn = el("button", {
          type: "button",
          className: "bb-ctrl-preset-btn bb-ctrl-reset-btn",
          id: "btnCtrlReset",
          textContent: "RESET DEFAULTS",
        });
        resetBtn.addEventListener("click", () => A.resetControlConfig(A.activeGuideTab));
        A.ctrlPresetBar.appendChild(resetBtn);
      }
      if (A.ctrlListenHint) {
        if (A.rebindState.active) {
          const list = A.rebindState.mode === "pad" ? PAD_REBIND_ROWS : KB_REBIND_ROWS;
          const found = list.find((r) => r[0] === A.rebindState.action);
          const label = found ? found[1].toUpperCase() : String(A.rebindState.action || "").toUpperCase();
          const verb = A.rebindState.slot < 0 ? "TO ADD TO" : "FOR";
          A.ctrlListenHint.textContent = A.rebindState.mode === "pad"
            ? ('PRESS ANY GAMEPAD BUTTON ' + verb + ' "' + label + '"... (ESC TO CANCEL)')
            : ('PRESS ANY KEY ' + verb + ' "' + label + '"... (ESC TO CANCEL)');
          A.ctrlListenHint.classList.remove("hidden");
        } else {
          A.ctrlListenHint.classList.add("hidden");
        }
      }
      clearEl(A.controlsList);
      if (A.activeGuideTab === "pad") {
        PAD_REBIND_ROWS.forEach(([action, label], idx) => {
          A.controlsList.appendChild(el("div", { className: "bb-ctrl-row bb-ctrl-row-cfg", "data-action": action }, [
            el("span", { className: "bb-ctrl-desc", textContent: label }),
            buildMultiBindStrip("pad", action, A.controlConfig.pad[action] || [], idx),
          ]));
        });
        A.controlsList.appendChild(el("p", { className: "bb-ctrl-note", textContent: "Bind up to 3 buttons per action (e.g. LB + RB for Blink). Interact stays independent from Attack; menus always keep D-Pad + A/B." }));
      } else if (A.activeGuideTab === "kb") {
        KB_REBIND_ROWS.forEach(([action, label], idx) => {
          A.controlsList.appendChild(el("div", { className: "bb-ctrl-row bb-ctrl-row-cfg", "data-action": action }, [
            el("span", { className: "bb-ctrl-desc", textContent: label }),
            buildMultiBindStrip("kb", action, A.controlConfig.kb[action] || [], idx),
          ]));
        });
        A.controlsList.appendChild(el("p", { className: "bb-ctrl-note", textContent: "Bind up to 3 keys per action. Interact stays separate from Attack; menus keep Arrows + Enter + Space + Esc." }));
      } else {
        const modeOpts = [["auto", "Auto"], ["on", "Always On"], ["off", "Off"]];
        const modeGroup = el("div", { className: "bb-ctrl-opt-group" });
        modeOpts.forEach(([val, optLbl]) => {
          const active = A.touchModePref === val;
          const btn = el("button", {
            type: "button",
            className: "bb-ctrl-opt-btn" + (active ? " bb-ctrl-opt-active" : ""),
            "data-touch-mode": val,
            textContent: optLbl,
          });
          btn.addEventListener("click", () => {
            A.uiFocus.ctrlSel = 0;
            if (val === "off" && !A.hasExternalControls()) {
              A.touchModePref = "auto";
              if (A.engine && A.engine.setBanner) A.engine.setBanner("CONNECT CONTROLLER TO TURN TOUCH OFF", 2.4);
            } else {
              A.touchModePref = val;
            }
            try { window.localStorage.setItem("bb.touchPref.v1", A.touchModePref); } catch (e) {}
            if (A.syncPauseTouchLabel) A.syncPauseTouchLabel();
            if (A.syncTouchHudAndCoach) A.syncTouchHudAndCoach();
            A.renderControlsList();
          });
          modeGroup.appendChild(btn);
        });
        A.controlsList.appendChild(el("div", { className: "bb-ctrl-row bb-ctrl-row-touch", "data-touch-field": "mode" }, [
          el("span", { className: "bb-ctrl-key", textContent: "ON-SCREEN PAD" }),
          modeGroup,
        ]));
        TOUCH_OPTION_ROWS.forEach(([field, label, options], idx) => {
          const group = el("div", { className: "bb-ctrl-opt-group" });
          options.forEach(([val, optLbl]) => {
            const active = A.controlConfig.touch[field] === val;
            const btn = el("button", {
              type: "button",
              className: "bb-ctrl-opt-btn" + (active ? " bb-ctrl-opt-active" : ""),
              "data-touch-field": field,
              "data-touch-val": val,
              textContent: optLbl,
            });
            btn.addEventListener("click", () => {
              A.uiFocus.ctrlSel = idx + 1;
              A.controlConfig.touch[field] = val;
              A.saveControlConfig();
              A.applyTouchControlConfig();
              A.renderControlsList();
            });
            group.appendChild(btn);
          });
          A.controlsList.appendChild(el("div", { className: "bb-ctrl-row bb-ctrl-row-touch", "data-touch-field": field }, [
            el("span", { className: "bb-ctrl-key", textContent: label }),
            group,
          ]));
        });
        A.controlsList.appendChild(el("p", { className: "bb-ctrl-note", textContent: "Left-Handed moves the action pad to the left and the floating joystick to the right." }));
      }
      A.syncControlsFocus();
    };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
