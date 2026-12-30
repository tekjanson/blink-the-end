(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  root.BlinkClient.attachUiCodex = function attachUiCodex(A) {
    const ENEMY_CODEX = A.content.ENEMY_CODEX || [];
    const getCodexEntryTier = A.content.getCodexEntryTier;

    const codexOverlay = document.getElementById("codexOverlay");
    const codexGrid = document.getElementById("codexGrid");
    const codexList = document.getElementById("codexList");
    const codexDetail = document.getElementById("codexDetail");
    const codexProgressBadge = document.getElementById("codexProgressBadge");
    const btnCodexTabList = document.getElementById("btnCodexTabList");
    const btnCodexTabDetail = document.getElementById("btnCodexTabDetail");
    const btnCodexClose = document.getElementById("btnCodexClose");

    A.codexOverlay = codexOverlay;
    A.uiFocus.codexSel = 0;
    A.uiFocus.codexMobileTab = "list";

    function syncCodexDom() {
      if (!codexOverlay || !codexList || !codexDetail) return;
      const g = A.engine.state;
      const prog = A.engine.getCodexProgress
        ? A.engine.getCodexProgress()
        : { entries: [], discovered: 0, mastered: 0, total: ENEMY_CODEX.length };

      if (codexProgressBadge) {
        codexProgressBadge.textContent = prog.discovered + "/" + prog.total + " FOUND · " + prog.mastered + " MASTERED";
      }
      if (codexGrid) {
        codexGrid.classList.toggle("bb-codex-tab-list", A.uiFocus.codexMobileTab !== "detail");
        codexGrid.classList.toggle("bb-codex-tab-detail", A.uiFocus.codexMobileTab === "detail");
      }
      A.setMobileTab(
        A.uiFocus.codexMobileTab === "detail" ? btnCodexTabDetail : btnCodexTabList,
        [btnCodexTabList, btnCodexTabDetail]
      );

      const list = prog.entries.length > 0
        ? prog.entries
        : ENEMY_CODEX.map((entry) => ({ entry, seen: 0, kills: 0, tier: 0 }));
      if (A.uiFocus.codexSel >= list.length) A.uiFocus.codexSel = Math.max(0, list.length - 1);

      A.clearEl(codexList);
      list.forEach((item, idx) => {
        const entry = item.entry;
        const unseen = item.tier < 1;
        const isSel = idx === A.uiFocus.codexSel;
        const pipNodes = [1, 2, 3].map((t) => A.el("span", {
          className: "bb-codex-pip" + (item.tier >= t ? " bb-on" : ""),
          "aria-hidden": "true",
        }));
        const row = A.el("button", {
          type: "button",
          className: "bb-codex-item" + (isSel ? " bb-sel" : ""),
          "aria-label": unseen ? "Unencountered machine" : entry.name,
        }, [
          A.el("img", {
            className: "bb-codex-thumb" + (unseen ? " bb-codex-unseen" : ""),
            src: A.sprites.getUrl(entry.spriteKey),
            alt: unseen ? "Unknown machine" : entry.name,
          }),
          A.el("div", { className: "bb-codex-item-txt" }, [
            A.el("div", { className: "bb-codex-item-name", textContent: unseen ? "UNKNOWN — UNENCOUNTERED" : entry.name }),
            A.el("div", {
              className: "bb-codex-item-sub",
              textContent: unseen ? "Encounter in tower" : ("Seen " + item.seen + " · Slain " + item.kills),
            }),
          ]),
          A.el("div", { className: "bb-codex-pips" }, pipNodes),
        ]);
        row.addEventListener("click", () => {
          A.uiFocus.codexSel = idx;
          if (A.isCompactViewport()) A.uiFocus.codexMobileTab = "detail";
          syncCodexDom();
        });
        codexList.appendChild(row);
        if (isSel) A.ensureVisible(row);
      });

      const cur = list[A.uiFocus.codexSel] || list[0];
      A.clearEl(codexDetail);
      if (!cur) return;
      const entry = cur.entry;
      const tier = typeof getCodexEntryTier === "function" ? getCodexEntryTier(entry, cur) : cur.tier;
      const unseen = tier < 1;

      codexDetail.appendChild(A.el("div", { className: "bb-codex-hero-row" }, [
        A.el("div", { className: "bb-codex-portrait" }, [
          A.el("img", {
            className: unseen ? "bb-codex-unseen" : "",
            src: A.sprites.getUrl(entry.spriteKey),
            alt: unseen ? "Unknown machine" : entry.name,
          }),
        ]),
        A.el("div", {}, [
          A.el("h3", { className: "bb-codex-detail-name", textContent: unseen ? "UNIDENTIFIED UNIT" : entry.name }),
          A.el("p", {
            className: "bb-codex-detail-desig",
            textContent: unseen ? "Encounter this unit in Steward Tower to scan." : (entry.designation + " · " + entry.chapterRef),
          }),
          A.el("p", {
            className: "bb-codex-weakness",
            textContent: unseen ? "Seen: 0 · Slain: 0" : ("Seen: " + cur.seen + " · Slain: " + cur.kills + " · " + entry.weaknessTip),
          }),
          A.el("p", {
            className: "bb-codex-detail-desig",
            textContent: tier >= 3 ? "MASTERED EDGE: +8% DMG vs this unit" : (tier >= 2 ? "TACTICAL EDGE: +4% DMG vs this unit" : "SLAY TO UNLOCK TACTICAL EDGE (+4%/+8%)"),
          }),
        ]),
      ]));

      const tierNames = ["TIER I — FIELD SIGHTING", "TIER II — BEFORE THE PAUSE", "TIER III — THE QUIET TRUTH"];
      const reqs = [
        "Encounter this machine once in combat",
        "Defeat " + entry.thresholds.tier2 + " (" + cur.kills + "/" + entry.thresholds.tier2 + ")",
        "Defeat " + entry.thresholds.tier3 + " (" + cur.kills + "/" + entry.thresholds.tier3 + ")",
      ];
      for (let ti = 0; ti < 3; ti += 1) {
        const unlocked = tier >= ti + 1;
        codexDetail.appendChild(A.el("div", { className: "bb-codex-tier-card" + (unlocked ? "" : " bb-locked") }, [
          A.el("p", { className: "bb-codex-tier-hdr", textContent: tierNames[ti] + (unlocked ? " ✓" : " · LOCKED") }),
          A.el("p", {
            className: "bb-codex-tier-body",
            textContent: unlocked ? entry.entries[ti] : reqs[ti],
          }),
        ]));
      }
      void g;
    }

    if (btnCodexTabList) btnCodexTabList.addEventListener("click", () => { A.uiFocus.codexMobileTab = "list"; syncCodexDom(); });
    if (btnCodexTabDetail) btnCodexTabDetail.addEventListener("click", () => { A.uiFocus.codexMobileTab = "detail"; syncCodexDom(); });
    if (btnCodexClose) btnCodexClose.addEventListener("click", () => {
      A.engine.setPhase(A.engine.state.roomCount > 0 ? "playing" : "title");
      A.syncPhaseOverlays();
    });

    const btnTitleCodex = document.getElementById("btnTitleCodex");
    const btnPauseCodex = document.getElementById("btnPauseCodex");
    const btnLoreOpenCodex = document.getElementById("btnLoreOpenCodex");
    [btnTitleCodex, btnPauseCodex, btnLoreOpenCodex].forEach((b) => {
      if (!b) return;
      b.addEventListener("click", () => {
        if (A.audio && typeof A.audio.unlock === "function") A.audio.unlock();
        if (A.closeTitleSubmenu) A.closeTitleSubmenu();
        A.uiFocus.codexMobileTab = "list";
        A.engine.setPhase("codex");
        A.syncPhaseOverlays();
      });
    });

    A.syncCodexDom = syncCodexDom;
    A.btnTitleCodex = btnTitleCodex;
    A.btnPauseCodex = btnPauseCodex;
    A.btnLoreOpenCodex = btnLoreOpenCodex;
    A.btnCodexClose = btnCodexClose;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
