(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  var esc = function (v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  };

  root.BlinkClient.attachAbRoomBuilder = function attachAbRoomBuilder(A) {
    var propImgCache = new Map();
    var openState = false;
    var spec = {
      floorNum: 3,
      seed: 1337,
      platforms: 2,
      pillars: 2,
      crates: 3,
      tntBarrels: 2,
      skyAnchors: 3,
      healPads: 1,
      includeFloorRequired: true,
      bookProps: {},
    };

    function getEl(id) {
      return typeof document !== "undefined" ? document.getElementById(id) : null;
    }

    function getCatalog() {
      var mod = root.BlinkBookProps || null;
      return (mod && Array.isArray(mod.BOOK_WORLD_PROPS)) ? mod.BOOK_WORLD_PROPS : [];
    }

    function getPropImage(p) {
      if (!p || !p.id) return null;
      if (propImgCache.has(p.id)) return propImgCache.get(p.id);
      if (typeof Image !== "function") return null;
      var img = new Image();
      img.crossOrigin = "anonymous";
      var rec = { img: img, ready: false, triedCel: false };
      img.onload = function () { rec.ready = true; };
      img.onerror = function () {
        if (!rec.triedCel && p.celSrc) {
          rec.triedCel = true;
          img.src = p.celSrc;
        }
      };
      img.src = p.localSrc || p.celSrc || "";
      propImgCache.set(p.id, rec);
      return rec;
    }

    function ensureDrawer() {
      if (typeof document === "undefined") return null;
      var el = getEl("abRoomBuilderPanel");
      if (el) return el;
      var stage = document.querySelector(".bb-stage") || document.body;
      el = document.createElement("aside");
      el.id = "abRoomBuilderPanel";
      el.className = "bb-rb-panel hidden";
      el.setAttribute("aria-label", "Procedural Room Builder");
      stage.appendChild(el);
      return el;
    }

    function applyToRoom() {
      if (!A.engine || !A.engine.buildCustomTestRoom) return null;
      if (A.abTestCell && !A.abTestCell.active && A.abTestCell.open) A.abTestCell.open();
      if (A.abTestCell && A.abTestCell.setActionA) A.abTestCell.setActionA("playable");
      if (A.abTestCell && A.abTestCell.setViewMode) A.abTestCell.setViewMode("full");
      var res = A.engine.buildCustomTestRoom(spec);
      if (A.abSandbox && A.abSandbox.renderBar) A.abSandbox.renderBar();
      render();
      return res;
    }

    function stepVal(key, delta, minV, maxV) {
      var cur = Number(spec[key]) || 0;
      spec[key] = Math.max(minV, Math.min(maxV, cur + delta));
      applyToRoom();
    }

    function stepPropQty(propId, delta) {
      var cur = Number(spec.bookProps[propId]) || 0;
      var nxt = Math.max(0, Math.min(6, cur + delta));
      if (nxt <= 0) delete spec.bookProps[propId];
      else spec.bookProps[propId] = nxt;
      applyToRoom();
    }

    function render() {
      var el = ensureDrawer();
      if (!el) return;
      el.classList.toggle("hidden", !openState);
      if (!openState) return;
      var floorBtns = "";
      for (var f = 1; f <= 10; f += 1) {
        floorBtns += '<button type="button" class="bb-rb-chip' + (spec.floorNum === f ? " is-active" : "") + '" data-rb-floor="' + f + '" aria-label="Switch to Floor ' + f + '">F' + f + "</button>";
      }
      var structRows = [
        ["platforms", "Platforms", 0, 6],
        ["pillars", "Pillars", 0, 8],
        ["crates", "Gold Crates", 0, 10],
        ["tntBarrels", "TNT Barrels", 0, 8],
        ["skyAnchors", "Sky-Anchors", 0, 8],
        ["healPads", "Jump/Heal Pads", 0, 3],
      ];
      var structHtml = structRows.map(function (r) {
        return '<div class="bb-rb-row">' +
          '<span class="bb-rb-lbl">' + esc(r[1]) + "</span>" +
          '<div class="bb-rb-step">' +
            '<button type="button" class="bb-rb-btn" data-rb-step="' + r[0] + '" data-rb-delta="-1" data-rb-min="' + r[2] + '" data-rb-max="' + r[3] + '" aria-label="Decrease ' + esc(r[1]) + '">-</button>' +
            '<span class="bb-rb-num">' + esc(spec[r[0]]) + "</span>" +
            '<button type="button" class="bb-rb-btn" data-rb-step="' + r[0] + '" data-rb-delta="1" data-rb-min="' + r[2] + '" data-rb-max="' + r[3] + '" aria-label="Increase ' + esc(r[1]) + '">+</button>' +
          "</div></div>";
      }).join("");

      var catalog = getCatalog();
      var propHtml = catalog.map(function (p) {
        var isReq = Array.isArray(p.requiredOnFloors) && p.requiredOnFloors.indexOf(spec.floorNum) >= 0;
        var q = spec.bookProps[p.id] != null ? spec.bookProps[p.id] : (isReq && spec.includeFloorRequired ? 1 : 0);
        return '<div class="bb-rb-prop' + (isReq ? " is-req" : "") + '">' +
          '<img class="bb-rb-thumb" src="' + esc(p.localSrc || p.celSrc) + '" alt="' + esc(p.label) + '" />' +
          '<div class="bb-rb-pmeta">' +
            '<div class="bb-rb-pname">' + esc(p.label) + (isReq ? ' <span class="bb-rb-req">REQ</span>' : "") + "</div>" +
            '<div class="bb-rb-pch">' + esc(p.chapterRef || "") + " · " + Number(p.heightM || 2.0).toFixed(2) + "m</div>" +
          "</div>" +
          '<div class="bb-rb-step">' +
            '<button type="button" class="bb-rb-btn" data-rb-prop="' + esc(p.id) + '" data-rb-delta="-1" aria-label="Remove ' + esc(p.label) + '">-</button>' +
            '<span class="bb-rb-num">' + esc(q) + "</span>" +
            '<button type="button" class="bb-rb-btn" data-rb-prop="' + esc(p.id) + '" data-rb-delta="1" aria-label="Add ' + esc(p.label) + '">+</button>' +
          "</div></div>";
      }).join("");

      el.innerHTML =
        '<div class="bb-rb-head">' +
          '<span class="bb-rb-title">ROOM BUILDER · SEED ' + esc(spec.seed) + "</span>" +
          '<button type="button" class="bb-rb-btn is-accent" data-rb-act="reroll" aria-label="Re-roll procedural room seed">REROLL</button>' +
          '<button type="button" class="bb-rb-btn is-close" data-rb-act="close" aria-label="Close Room Builder">✕</button>' +
        "</div>" +
        '<div class="bb-rb-floors">' + floorBtns + "</div>" +
        '<div class="bb-rb-sec">STRUCTURAL &amp; INTERACTIVE</div>' +
        '<div class="bb-rb-grid">' + structHtml + "</div>" +
        '<div class="bb-rb-sec">CANONICAL BOOK WORLD PROPS</div>' +
        '<div class="bb-rb-props">' + propHtml + "</div>" +
        '<div class="bb-rb-foot">' +
          '<button type="button" class="bb-rb-btn is-accent" data-rb-act="apply" aria-label="Rebuild room procedurally">REBUILD ROOM</button>' +
          '<button type="button" class="bb-rb-btn" data-rb-act="clear" aria-label="Clear custom room items">CLEAR</button>' +
        "</div>";

      el.querySelectorAll("[data-rb-floor]").forEach(function (b) {
        b.addEventListener("click", function (ev) {
          ev.stopPropagation();
          spec.floorNum = Number(b.getAttribute("data-rb-floor")) || 1;
          applyToRoom();
        });
      });
      el.querySelectorAll("[data-rb-step]").forEach(function (b) {
        b.addEventListener("click", function (ev) {
          ev.stopPropagation();
          stepVal(b.getAttribute("data-rb-step"), Number(b.getAttribute("data-rb-delta")) || 0, Number(b.getAttribute("data-rb-min")) || 0, Number(b.getAttribute("data-rb-max")) || 10);
        });
      });
      el.querySelectorAll("[data-rb-prop]").forEach(function (b) {
        b.addEventListener("click", function (ev) {
          ev.stopPropagation();
          stepPropQty(b.getAttribute("data-rb-prop"), Number(b.getAttribute("data-rb-delta")) || 0);
        });
      });
      el.querySelectorAll("[data-rb-act]").forEach(function (b) {
        b.addEventListener("click", function (ev) {
          ev.stopPropagation();
          var act = b.getAttribute("data-rb-act");
          if (act === "close") close();
          else if (act === "reroll") { spec.seed = Math.floor(Math.random() * 999999) + 1; applyToRoom(); }
          else if (act === "apply") applyToRoom();
          else if (act === "clear") {
            spec.platforms = 0; spec.pillars = 0; spec.crates = 0; spec.tntBarrels = 0;
            spec.skyAnchors = 0; spec.healPads = 0; spec.bookProps = {}; spec.includeFloorRequired = false;
            applyToRoom();
            spec.includeFloorRequired = true;
          }
        });
      });
    }

    function pushBookProps(rc, depthItems, orderSeq) {
      var seq = orderSeq || 0;
      var ctx = A.ctx;
      var rm = rc && rc.rm;
      if (!ctx || !rc || !rm || !Array.isArray(rm.bookProps) || !rm.bookProps.length) return seq;
      var HS = root.BlinkHeightScale || null;
      for (var i = 0; i < rm.bookProps.length; i += 1) {
        var bp = rm.bookProps[i];
        var rec = getPropImage(bp);
        var sx = rc.WX(bp.x), sy = rc.WY(bp.y);
        var paintedH = HS ? HS.heightMetersToPaintedPx(bp.heightM || 2.0, rc.sc) : (80 * (bp.scale || 1.0) * rc.sc);
        var dh = paintedH / Math.max(0.25, bp.fillH || 0.88);
        var footY = sy + 18 * rc.sc;
        (function (prop, px, py, drawH, imgRec) {
          depthItems.push({
            kind: "entity", y: prop.y, z: 0, order: seq++,
            draw: function () {
              ctx.save();
              ctx.fillStyle = "rgba(2,6,23,0.44)";
              ctx.beginPath(); ctx.ellipse(px, py + 4 * rc.sc, Math.max(12 * rc.sc, drawH * 0.34), Math.max(4 * rc.sc, drawH * 0.09), 0, 0, Math.PI * 2); ctx.fill();
              if (imgRec && imgRec.ready && imgRec.img && imgRec.img.naturalHeight > 0) {
                var ar = imgRec.img.naturalWidth / Math.max(1, imgRec.img.naturalHeight);
                var dw = drawH * Math.max(0.5, Math.min(1.65, ar));
                ctx.drawImage(imgRec.img, px - dw * 0.5, py - drawH * 0.93, dw, drawH);
              } else {
                ctx.fillStyle = "rgba(217,155,82,0.5)";
                ctx.beginPath(); ctx.arc(px, py - drawH * 0.36, drawH * 0.22, 0, Math.PI * 2); ctx.fill();
              }
              ctx.restore();
            },
          });
        })(bp, sx, footY, dh, rec);
      }
      return seq;
    }

    function open(floorOverride) {
      if (typeof floorOverride === "number") spec.floorNum = floorOverride;
      else if (A.engine && A.engine.state && A.engine.state.floorNum) spec.floorNum = A.engine.state.floorNum;
      openState = true;
      applyToRoom();
      return true;
    }

    function close() { openState = false; render(); return true; }
    function toggle() { return openState ? close() : open(); }

    A.abRoomBuilder = {
      get active() { return openState; },
      open: open, close: close, toggle: toggle,
      applyToRoom: applyToRoom, pushBookProps: pushBookProps,
      getSpec: function () { return Object.assign({}, spec, { bookProps: Object.assign({}, spec.bookProps) }); },
      setSpec: function (partial) { Object.assign(spec, partial || {}); return applyToRoom(); },
    };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
