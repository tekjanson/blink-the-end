(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachBookReader = function attachBookReader(A) {
    const { ROOM_W, ROOM_H, VIEW_W, VIEW_H, DOOR_W, WALL_T, WALL_DEPTH, GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, LAYER_NAMES, ZONE_NAMES, MAX_FLOORS, FIXED_DT, BAG_SIZE, CRATE_GOLD, PROTO_SNARES, PROTO_AEGIS, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHOP, ROOM_FORGE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL, OBJ_NONE, OBJ_KOTH, OBJ_BEACONS, OBJ_VIP, OBJ_SURVIVE, CARD_MONSTER, CARD_TRAP, CARD_TYPE_NAMES, CARD_TYPE_COLORS, TAG_NAMES, CARDS, FUSIONS, ENEMY_CARDS, SLOT_SIDEARM, SLOT_ARMOR, SLOT_BOOTS, SLOT_CHARM, RAR_RARE, RAR_EPIC, RAR_MYTHIC, HEROES, SIDEARMS, RIG_PIVOTS, EVO_COLORS, RARITY_NAMES, RARITY_COLORS, SLOT_NAMES, BRANCH_NAMES, BRANCH_COLORS, TECHS, HYBRID_COMBOS, STAT_GLOSSARY, HOW_TO_PLAY_STEPS, DANGER_HP, BIOMES, FLOOR_POWERUPS, CUTSCENES, LORE_RELICS, BOSS_NAMES, CONTROLS_GUIDE, ENEMY_SPRITES, COMPLEXITY_STAGES, MECHANIC_MILESTONES, getMilestoneForLevel, getNextMilestone, getSeasonInfo, handSizeForDeck, gritNeededForDeck } = A.content;
  A.BOOK_STORAGE_KEY = "bb.book.bookmark.v1";
  A.BOOK_FONT_SIZES = ["sm", "md", "lg"];
  A.bookState = {
    open: false,
    loaded: false,
    loading: false,
    error: "",
    data: null,
    partFilter: 0,
    chapterIdx: 0,
    listSel: 0,
    fontIdx: 1,
    mobileTab: "chapters",
    zone: "chapters",
    pendingScrollTop: null,
  };
  A.bookScrollSaveTimer = null;

  function loadBookBookmark() {
    try {
      const raw = window.localStorage.getItem(A.BOOK_STORAGE_KEY);
      if (!raw) return;
      const bm = JSON.parse(raw);
      if (bm && Number.isFinite(Number(bm.chapterIdx))) A.bookState.chapterIdx = Math.max(0, Number(bm.chapterIdx));
      if (bm && Number.isFinite(Number(bm.fontIdx))) A.bookState.fontIdx = Math.max(0, Math.min(2, Number(bm.fontIdx)));
      if (bm && Number.isFinite(Number(bm.scrollTop))) A.bookState.pendingScrollTop = Math.max(0, Number(bm.scrollTop));
    } catch (e) {}
  }
  loadBookBookmark();

  function saveBookBookmark() {
    try {
      window.localStorage.setItem(A.BOOK_STORAGE_KEY, JSON.stringify({
        chapterIdx: A.bookState.chapterIdx,
        fontIdx: A.bookState.fontIdx,
        scrollTop: A.bookReaderScroll ? Math.round(A.bookReaderScroll.scrollTop) : 0,
      }));
    } catch (e) {}
  }

  function getFilteredBookChapters() {
    if (!A.bookState.data || !Array.isArray(A.bookState.data.chapters)) return [];
    if (A.bookState.partFilter === 0) return A.bookState.data.chapters;
    return A.bookState.data.chapters.filter((ch) => ch.part === A.bookState.partFilter);
  }

  function applyBookFontSize() {
    if (!A.bookReaderScroll) return;
    A.BOOK_FONT_SIZES.forEach((sz, idx) => {
      A.bookReaderScroll.classList.toggle(`bb-book-fs-${sz}`, idx === A.bookState.fontIdx);
    });
  }

  function renderBookDom() {
    if (!A.bookOverlay) return;
    applyBookFontSize();
    if (A.bookGrid) {
      A.bookGrid.classList.toggle("bb-book-tab-chapters", A.bookState.mobileTab !== "read");
      A.bookGrid.classList.toggle("bb-book-tab-read", A.bookState.mobileTab === "read");
    }
    A.setMobileTab(A.bookState.mobileTab === "read" ? A.btnBookTabRead : A.btnBookTabChapters, [A.btnBookTabChapters, A.btnBookTabRead]);

    if (A.bookPartTabs) {
      A.clearEl(A.bookPartTabs);
      const defs = [
        { val: 0, label: "ALL" },
        { val: 1, label: "I" },
        { val: 2, label: "II" },
        { val: 3, label: "III" },
        { val: 4, label: "IV" },
      ];
      defs.forEach((d) => {
        const b = A.el("button", {
          type: "button",
          className: `bb-preset-tab${A.bookState.partFilter === d.val ? " bb-sel" : ""}`,
          textContent: d.label,
          "aria-label": d.val === 0 ? "Show all novel parts" : `Filter Part ${d.label}`,
        });
        b.addEventListener("click", () => {
          A.bookState.partFilter = d.val;
          const list = getFilteredBookChapters();
          const foundIdx = list.findIndex((c) => c.index === A.bookState.chapterIdx);
          A.bookState.listSel = foundIdx >= 0 ? foundIdx : 0;
          renderBookDom();
        });
        A.bookPartTabs.appendChild(b);
      });
    }

    if (!A.bookState.loaded) {
      if (A.bookChapterMeta) A.bookChapterMeta.textContent = A.bookState.error ? A.bookState.error : "Loading The End of Us…";
      if (A.bookChapterList) {
        A.clearEl(A.bookChapterList);
        A.bookChapterList.appendChild(A.el("p", { className: "bb-book-meta", textContent: A.bookState.error || "Loading 38 chapters…" }));
      }
      return;
    }

    const total = A.bookState.data.chapters.length;
    if (A.bookHeader) {
      A.bookHeader.textContent = `THE END OF US  |  ${total} SECTIONS  |  ${A.bookState.data.totalWords.toLocaleString()} WORDS`;
    }
    if (A.btnBookTabChapters) {
      A.btnBookTabChapters.textContent = `CHAPTERS (${total})`;
    }
    const filtered = getFilteredBookChapters();
    if (A.bookListHeader) {
      A.bookListHeader.textContent = A.bookState.partFilter === 0 ? `ALL CHAPTERS (${filtered.length})` : `PART ${["", "I", "II", "III", "IV"][A.bookState.partFilter]} (${filtered.length})`;
    }
    if (A.bookState.chapterIdx < 0 || A.bookState.chapterIdx >= total) A.bookState.chapterIdx = 0;
    if (A.bookState.listSel < 0 || A.bookState.listSel >= filtered.length) {
      const fIdx = filtered.findIndex((c) => c.index === A.bookState.chapterIdx);
      A.bookState.listSel = fIdx >= 0 ? fIdx : 0;
    }

    if (A.bookChapterList) {
      A.clearEl(A.bookChapterList);
      filtered.forEach((ch, idx) => {
        const isActive = ch.index === A.bookState.chapterIdx;
        const isSel = A.bookState.zone === "chapters" && idx === A.bookState.listSel;
        const btn = A.el("button", {
          type: "button",
          className: `bb-book-ch-btn${isActive ? " bb-book-active" : ""}${isSel ? " bb-sel" : ""}`,
        }, [
          A.el("span", { className: "bb-book-ch-title", textContent: ch.title }),
          A.el("span", { className: "bb-book-ch-meta", textContent: `Part ${ch.partRoman} · ${(ch.words != null ? ch.words : (ch.wordCount || 0)).toLocaleString()}w · ~${ch.readMin || 1} min${isActive ? " · BOOKMARK" : ""}` }),
        ]);
        btn.addEventListener("click", () => {
          A.bookState.chapterIdx = ch.index;
          A.bookState.listSel = idx;
          A.bookState.zone = "reader";
          A.bookState.mobileTab = "read";
          A.bookState.pendingScrollTop = 0;
          saveBookBookmark();
          renderBookDom();
        });
        A.bookChapterList.appendChild(btn);
        if (isSel) A.ensureVisible(btn);
      });
    }

    const ch = A.bookState.data.chapters[A.bookState.chapterIdx];
    if (ch) {
      const chNum = (ch.index != null ? ch.index : A.bookState.chapterIdx) + 1;
      const chWords = ch.words != null ? ch.words : (ch.wordCount || 0);
      if (A.bookChapterKicker) A.bookChapterKicker.textContent = `${ch.partTitle.toUpperCase()}  ·  SECTION ${chNum} OF ${total}`;
      if (A.bookChapterTitle) A.bookChapterTitle.textContent = ch.title;
      if (A.bookChapterByline) A.bookChapterByline.textContent = ch.byline || "";
      if (A.bookChapterMeta) A.bookChapterMeta.textContent = `${chNum}/${total}  ·  ${chWords.toLocaleString()} words  ·  ~${ch.readMin || 1} min read`;
      if (A.bookChapterBody) {
        A.clearEl(A.bookChapterBody);
        for (let i = 0; i < ch.paragraphs.length; i += 1) {
          A.bookChapterBody.appendChild(A.el("p", { textContent: ch.paragraphs[i] }));
        }
      }
      if (A.bookReaderScroll && A.bookState.pendingScrollTop !== null) {
        A.bookReaderScroll.scrollTop = A.bookState.pendingScrollTop;
        A.bookState.pendingScrollTop = null;
      }
    }
    const atStart = A.bookState.chapterIdx <= 0;
    const atEnd = A.bookState.chapterIdx >= total - 1;
    if (A.btnBookPrev) A.btnBookPrev.disabled = atStart;
    if (A.btnBookPrevBottom) A.btnBookPrevBottom.disabled = atStart;
    if (A.btnBookNext) A.btnBookNext.disabled = atEnd;
    if (A.btnBookNextBottom) A.btnBookNextBottom.disabled = atEnd;
  }

  function stepBookChapter(delta) {
    if (!A.bookState.loaded || !A.bookState.data) return;
    const next = Math.max(0, Math.min(A.bookState.data.chapters.length - 1, A.bookState.chapterIdx + delta));
    if (next === A.bookState.chapterIdx) return;
    A.bookState.chapterIdx = next;
    A.bookState.pendingScrollTop = 0;
    const filtered = getFilteredBookChapters();
    const fIdx = filtered.findIndex((c) => c.index === next);
    if (fIdx >= 0) A.bookState.listSel = fIdx;
    else { A.bookState.partFilter = 0; A.bookState.listSel = next; }
    saveBookBookmark();
    renderBookDom();
  }

  function openBookOverlay() {
    if (!A.bookOverlay) return;
    if (A.closeB2eMenu) A.closeB2eMenu();
    A.audio.unlock();
    A.bookState.open = true;
    A.engine.state.titleIdleT = 0;
    A.bookOverlay.classList.remove("hidden");
    renderBookDom();
    if (!A.bookState.loaded && !A.bookState.loading) {
      A.bookState.loading = true;
      A.bookState.error = "";
      fetch("./assets/book/the-end-of-us.json")
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        })
        .then((data) => {
          if (data && Array.isArray(data.chapters)) {
            data.chapters.forEach((c, idx) => {
              if (c.index == null) c.index = idx;
              if (c.words == null) c.words = c.wordCount || 0;
            });
          }
          A.bookState.data = data;
          A.bookState.loaded = true;
          A.bookState.loading = false;
          renderBookDom();
        })
        .catch((err) => {
          A.bookState.loading = false;
          A.bookState.error = `Could not load novel: ${err && err.message ? err.message : err}`;
          renderBookDom();
        });
    }
  }

  function closeBookOverlay() {
    if (!A.bookOverlay || !A.bookState.open) return;
    saveBookBookmark();
    A.bookState.open = false;
    A.bookOverlay.classList.add("hidden");
    A.engine.state.titleIdleT = 0;
  }

    A.loadBookBookmark = loadBookBookmark;
    A.saveBookBookmark = saveBookBookmark;
    A.getFilteredBookChapters = getFilteredBookChapters;
    A.applyBookFontSize = applyBookFontSize;
    A.renderBookDom = renderBookDom;
    A.stepBookChapter = stepBookChapter;
    A.openBookOverlay = openBookOverlay;
    A.closeBookOverlay = closeBookOverlay;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
