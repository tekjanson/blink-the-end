(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.PaperSprite = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const EIGHT_DIRS = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [0.707, 0.707], [-0.707, 0.707], [0.707, -0.707], [-0.707, -0.707],
  ];

  // 16 radial directions (every 22.5 deg) eliminate polygonal corner notches on enlarged die-cut rims
  const SIXTEEN_DIRS = [];
  for (let _di = 0; _di < 16; _di += 1) {
    const _da = (_di / 16) * Math.PI * 2;
    SIXTEEN_DIRS.push([Math.cos(_da), Math.sin(_da)]);
  }

  function createPaperSpriteRenderer(opts) {
    const cfg = opts && typeof opts === "object" ? opts : {};
    const maxCache = typeof cfg.maxCache === "number" && cfg.maxCache > 8 ? cfg.maxCache : 96;
    const defaultRimColor = cfg.rimColor || "#f8f4e8";
    const defaultRimPx = typeof cfg.rimPx === "number" ? cfg.rimPx : 3;
    const cache = new Map();

    function canUseDom() {
      return typeof document !== "undefined" && typeof document.createElement === "function";
    }

    function touchCache(key, val) {
      if (cache.has(key)) cache.delete(key);
      cache.set(key, val);
      while (cache.size > maxCache) {
        const oldest = cache.keys().next().value;
        cache.delete(oldest);
      }
    }

    function clearCache() {
      cache.clear();
    }

    function getCacheSize() {
      return cache.size;
    }

    // Quantize the on-screen magnification into sqrt(2) buckets (1, 1.41, 2, 2.83) so an enlarged sprite
    // is stamped ONCE at near-native device resolution: crisp die-cut rim, identical sampling every frame.
    function scaleBucket(devScale) {
      const r = typeof devScale === "number" && devScale > 0 ? devScale : 1;
      if (r <= 1.0) return 1;
      const q = Math.pow(2, Math.ceil(Math.log2(r) * 2) / 2);
      return Math.min(2.83, Math.round(q * 100) / 100);
    }

    function getDieCutCanvas(cacheKey, img, sx, sy, sw, sh, rimPx, rimColor, cacheScale) {
      if (!canUseDom() || !img || sw <= 0 || sh <= 0) return null;
      const q = scaleBucket(cacheScale);
      const pad = Math.max(1, Math.min(24, Math.round((typeof rimPx === "number" ? rimPx : defaultRimPx) * q)));
      const col = rimColor || defaultRimColor;
      const key = String(cacheKey || "sp") + "::r" + pad + "::q" + q + "::" + col;
      if (cache.has(key)) {
        const hit = cache.get(key);
        touchCache(key, hit);
        return hit;
      }

      const dw = Math.max(1, Math.round(sw * q));
      const dh = Math.max(1, Math.round(sh * q));
      const cw = dw + pad * 2;
      const ch = dh + pad * 2;

      const sil = document.createElement("canvas");
      sil.width = dw;
      sil.height = dh;
      const scx = sil.getContext("2d");
      if (!scx) return null;
      scx.imageSmoothingEnabled = true;
      scx.imageSmoothingQuality = "high";
      scx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
      scx.globalCompositeOperation = "source-in";
      scx.fillStyle = col;
      scx.fillRect(0, 0, dw, dh);

      const out = document.createElement("canvas");
      out.width = cw;
      out.height = ch;
      const ocx = out.getContext("2d");
      if (!ocx) return null;
      ocx.imageSmoothingEnabled = true;
      ocx.imageSmoothingQuality = "high";

      // Crisp die-cut paper silhouette halo (16-dir when enlarged so outline stays round & smooth)
      const dirs = pad > 4 ? SIXTEEN_DIRS : EIGHT_DIRS;
      for (let i = 0; i < dirs.length; i += 1) {
        const dir = dirs[i];
        ocx.drawImage(sil, pad + dir[0] * pad, pad + dir[1] * pad);
      }
      // Slight inner ink separation keeps cream border crisp on bright highlights
      ocx.globalCompositeOperation = "source-over";
      ocx.drawImage(img, sx, sy, sw, sh, pad, pad, dw, dh);

      const entry = { canvas: out, pad: pad, width: cw, height: ch, srcW: dw, srcH: dh, scale: q };
      touchCache(key, entry);
      return entry;
    }

    function drawContactShadow(ctx, x, y, radiusX, radiusY, altitudeZ, alpha) {
      if (!ctx) return;
      const alt = Math.max(0, typeof altitudeZ === "number" ? altitudeZ : 0);
      const shrink = Math.max(0.32, 1 - alt / 260);
      const baseA = typeof alpha === "number" ? alpha : 0.42;
      const a = Math.max(0.08, baseA * shrink);
      ctx.save();
      ctx.fillStyle = "rgba(2, 6, 23, " + a.toFixed(3) + ")";
      ctx.beginPath();
      ctx.ellipse(x, y, Math.max(4, radiusX * shrink), Math.max(2, radiusY * shrink), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawPaperActor(ctx, img, sx, sy, sw, sh, drawOpts) {
      if (!ctx || !img || sw <= 0 || sh <= 0) return false;
      const o = drawOpts && typeof drawOpts === "object" ? drawOpts : {};
      const dx = typeof o.x === "number" ? o.x : 0;
      const dy = typeof o.y === "number" ? o.y : 0;
      const dw = typeof o.w === "number" ? o.w : sw;
      const dh = typeof o.h === "number" ? o.h : sh;
      const scaleX = typeof o.scaleX === "number" ? o.scaleX : 1;
      const scaleY = typeof o.scaleY === "number" ? o.scaleY : 1;
      const rot = typeof o.rot === "number" ? o.rot : 0;
      const anchorX = typeof o.anchorX === "number" ? o.anchorX : 0.5;
      const anchorY = typeof o.anchorY === "number" ? o.anchorY : 0.92;
      const alpha = typeof o.alpha === "number" ? o.alpha : 1;
      const useRim = o.paperRim !== false;
      const edgeDarken = typeof o.edgeDarken === "number" ? o.edgeDarken : 0;

      ctx.save();
      ctx.globalAlpha = ctx.globalAlpha * alpha;
      ctx.translate(dx, dy);
      if (rot) ctx.rotate(rot);
      ctx.scale(scaleX, scaleY);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      if (useRim && canUseDom() && o.cacheKey) {
        // Vertical device magnification (ignores the card-flip X squash so flips never re-stamp)
        let devScale = dh / Math.max(1, sh);
        if (typeof ctx.getTransform === "function") {
          const m = ctx.getTransform();
          devScale *= Math.hypot(m.c, m.d) || 1;
        }
        const stamped = getDieCutCanvas(
          o.cacheKey,
          img,
          sx,
          sy,
          sw,
          sh,
          o.rimPx,
          o.rimColor,
          devScale
        );
        if (stamped && stamped.canvas) {
          const padRatioX = dw / Math.max(1, stamped.srcW);
          const padRatioY = dh / Math.max(1, stamped.srcH);
          const padW = stamped.pad * padRatioX;
          const padH = stamped.pad * padRatioY;
          const rw = dw + padW * 2;
          const rh = dh + padH * 2;
          // Align the inner sprite pixels (offset by padW/padH) with the unrimmed anchor so
          // toggling paperRim, hit-flash frames, or scale buckets never pops the sprite position.
          ctx.drawImage(
            stamped.canvas,
            -dw * anchorX - padW,
            -dh * anchorY - padH,
            rw,
            rh
          );
          if (edgeDarken > 0.02) {
            ctx.fillStyle = "rgba(15, 23, 42, " + (edgeDarken * 0.25).toFixed(3) + ")";
            ctx.fillRect(-dw * anchorX, -dh * anchorY, dw, dh);
          }
          ctx.restore();
          return true;
        }
      }

      ctx.drawImage(img, sx, sy, sw, sh, -dw * anchorX, -dh * anchorY, dw, dh);
      ctx.restore();
      return true;
    }

    return {
      getDieCutCanvas: getDieCutCanvas,
      scaleBucket: scaleBucket,
      drawContactShadow: drawContactShadow,
      drawPaperActor: drawPaperActor,
      clearCache: clearCache,
      getCacheSize: getCacheSize,
    };
  }

  return {
    createPaperSpriteRenderer: createPaperSpriteRenderer,
  };
});
