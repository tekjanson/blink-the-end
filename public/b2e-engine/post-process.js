(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.B2ePostProcess = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Octopath-inspired HD-2D post-processing + 2D Radiance-Cascade bounce GI.
  // Strict WebView 74 ES5. WebGL preserveDrawingBuffer: false with 2D fallback.

  var BIOME_GRADES = {
    "boston-twilight": {
      label: "Boston Twilight",
      tint: [1.01, 0.96, 1.05],
      shadowLift: [0.02, 0.03, 0.08],
      contrast: 1.07,
      saturation: 1.10,
      warmth: 0.08,
      ambientBounce: [0.24, 0.22, 0.36]
    },
    "sunken-atrium": {
      label: "Sunken Atrium",
      tint: [0.91, 1.04, 1.06],
      shadowLift: [0.01, 0.05, 0.07],
      contrast: 1.06,
      saturation: 1.06,
      warmth: -0.04,
      ambientBounce: [0.16, 0.35, 0.40]
    },
    "brick-arcade": {
      label: "Brick Arcade",
      tint: [1.07, 0.97, 0.89],
      shadowLift: [0.04, 0.02, 0.02],
      contrast: 1.08,
      saturation: 1.13,
      warmth: 0.14,
      ambientBounce: [0.40, 0.25, 0.14]
    },
    "transit-vault": {
      label: "Transit Vault",
      tint: [0.96, 0.99, 1.08],
      shadowLift: [0.02, 0.03, 0.07],
      contrast: 1.09,
      saturation: 1.00,
      warmth: -0.03,
      ambientBounce: [0.24, 0.27, 0.42]
    },
    "flooded-boiler": {
      label: "Flooded Boiler",
      tint: [1.06, 0.93, 0.85],
      shadowLift: [0.05, 0.02, 0.02],
      contrast: 1.10,
      saturation: 1.12,
      warmth: 0.17,
      ambientBounce: [0.46, 0.23, 0.12]
    },
    "overgrown-courtyard": {
      label: "Overgrown Courtyard",
      tint: [0.95, 1.06, 0.94],
      shadowLift: [0.02, 0.04, 0.02],
      contrast: 1.05,
      saturation: 1.11,
      warmth: 0.04,
      ambientBounce: [0.20, 0.35, 0.22]
    },
    "security-concourse": {
      label: "Security Concourse",
      tint: [0.93, 0.98, 1.10],
      shadowLift: [0.01, 0.03, 0.08],
      contrast: 1.09,
      saturation: 1.04,
      warmth: -0.07,
      ambientBounce: [0.18, 0.30, 0.46]
    },
    "steward-boss": {
      label: "Steward Boss",
      tint: [1.09, 0.92, 0.94],
      shadowLift: [0.05, 0.01, 0.04],
      contrast: 1.12,
      saturation: 1.15,
      warmth: 0.10,
      ambientBounce: [0.48, 0.18, 0.24]
    },
    "neutral": {
      label: "Neutral",
      tint: [1.0, 1.0, 1.0],
      shadowLift: [0.0, 0.0, 0.0],
      contrast: 1.0,
      saturation: 1.0,
      warmth: 0.0,
      ambientBounce: [0.22, 0.22, 0.24]
    }
  };

  var DEFAULT_CONFIG = {
    enabled: true,
    tiltShiftEnabled: true,
    focalY: 0.54,
    focalWidth: 0.28,
    maxBlurPx: 2.8,
    bloomEnabled: true,
    bloomThreshold: 0.68,
    bloomIntensity: 0.38,
    giEnabled: true,
    giIntensity: 0.16,
    giCascades: 4,
    vignette: 0.19,
    chromaMaxPx: 3.8,
    activeGrade: "boston-twilight"
  };

  function clampNum(v, lo, hi, fb) {
    var n = Number(v);
    if (!isFinite(n)) return fb;
    if (n < lo) return lo;
    if (n > hi) return hi;
    return n;
  }

  function cloneObj(src) {
    var out = {};
    var k;
    for (k in src) {
      if (Object.prototype.hasOwnProperty.call(src, k)) {
        out[k] = src[k];
      }
    }
    return out;
  }

  function normalizeGradeId(id) {
    var clean = String(id || "").toLowerCase().replace(/_/g, "-").trim();
    if (Object.prototype.hasOwnProperty.call(BIOME_GRADES, clean)) return clean;
    return "boston-twilight";
  }

  function normalizePostConfig(raw) {
    var src = raw && typeof raw === "object" ? raw : {};
    return {
      enabled: src.enabled !== undefined ? Boolean(src.enabled) : DEFAULT_CONFIG.enabled,
      tiltShiftEnabled: src.tiltShiftEnabled !== undefined ? Boolean(src.tiltShiftEnabled) : DEFAULT_CONFIG.tiltShiftEnabled,
      focalY: clampNum(src.focalY, 0.15, 0.85, DEFAULT_CONFIG.focalY),
      focalWidth: clampNum(src.focalWidth, 0.08, 0.55, DEFAULT_CONFIG.focalWidth),
      maxBlurPx: clampNum(src.maxBlurPx, 0, 10, DEFAULT_CONFIG.maxBlurPx),
      bloomEnabled: src.bloomEnabled !== undefined ? Boolean(src.bloomEnabled) : DEFAULT_CONFIG.bloomEnabled,
      bloomThreshold: clampNum(src.bloomThreshold, 0.2, 0.98, DEFAULT_CONFIG.bloomThreshold),
      bloomIntensity: clampNum(src.bloomIntensity, 0, 1.2, DEFAULT_CONFIG.bloomIntensity),
      giEnabled: src.giEnabled !== undefined ? Boolean(src.giEnabled) : DEFAULT_CONFIG.giEnabled,
      giIntensity: clampNum(src.giIntensity, 0, 1.0, DEFAULT_CONFIG.giIntensity),
      giCascades: Math.round(clampNum(src.giCascades, 1, 4, DEFAULT_CONFIG.giCascades)),
      vignette: clampNum(src.vignette, 0, 0.85, DEFAULT_CONFIG.vignette),
      chromaMaxPx: clampNum(src.chromaMaxPx, 0, 12, DEFAULT_CONFIG.chromaMaxPx),
      activeGrade: normalizeGradeId(src.activeGrade || DEFAULT_CONFIG.activeGrade)
    };
  }

  function mergePostConfig(base, patch) {
    var out = normalizePostConfig(base);
    var p = patch && typeof patch === "object" ? patch : {};
    var k;
    for (k in p) {
      if (Object.prototype.hasOwnProperty.call(p, k) && Object.prototype.hasOwnProperty.call(DEFAULT_CONFIG, k)) {
        out[k] = p[k];
      }
    }
    return normalizePostConfig(out);
  }

  function parseHexRgb(color) {
    if (Array.isArray(color) && color.length >= 3) {
      var scale = (color[0] > 1 || color[1] > 1 || color[2] > 1) ? (1 / 255) : 1;
      return [
        clampNum(color[0] * scale, 0, 1, 1),
        clampNum(color[1] * scale, 0, 1, 1),
        clampNum(color[2] * scale, 0, 1, 1)
      ];
    }
    var s = String(color || "#fde68a").replace(/^#/, "");
    if (s.length === 3) {
      s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
    }
    if (s.length !== 6) return [1, 0.88, 0.56];
    var r = parseInt(s.slice(0, 2), 16);
    var g = parseInt(s.slice(2, 4), 16);
    var b = parseInt(s.slice(4, 6), 16);
    if (!isFinite(r) || !isFinite(g) || !isFinite(b)) return [1, 0.88, 0.56];
    return [r / 255, g / 255, b / 255];
  }

  function segmentIntersectsRect(x0, y0, x1, y1, rect) {
    var dx = x1 - x0;
    var dy = y1 - y0;
    var rx = rect.x - (rect.w ? 0 : (rect.r || 0));
    var ry = rect.y - (rect.h ? 0 : (rect.r || 0));
    var rw = rect.w || ((rect.r || 0) * 2);
    var rh = rect.h || ((rect.r || 0) * 2);
    var t0 = 0;
    var t1 = 1;
    var p = [-dx, dx, -dy, dy];
    var q = [x0 - rx, (rx + rw) - x0, y0 - ry, (ry + rh) - y0];
    var i, r;
    for (i = 0; i < 4; i += 1) {
      if (Math.abs(p[i]) < 1e-6) {
        if (q[i] < 0) return false;
      } else {
        r = q[i] / p[i];
        if (p[i] < 0) {
          if (r > t1) return false;
          if (r > t0) t0 = r;
        } else {
          if (r < t0) return false;
          if (r < t1) t1 = r;
        }
      }
    }
    return t0 < t1 && t1 > 0.04 && t0 < 0.96;
  }

  // Deterministic 2D Radiance-Cascade-inspired indirect light field.
  // Coordinates are normalized [0..1] across the viewport/room.
  function computeGiLightField(lights, occluders, gridW, gridH, opts) {
    var gw = Math.max(4, Math.min(32, Math.round(gridW || 16)));
    var gh = Math.max(4, Math.min(24, Math.round(gridH || 9)));
    var o = opts && typeof opts === "object" ? opts : {};
    var cascades = Math.round(clampNum(o.cascades, 1, 4, 3));
    var lList = Array.isArray(lights) ? lights : [];
    var oList = Array.isArray(occluders) ? occluders : [];
    var cells = new Float32Array(gw * gh * 3);
    var totalEnergy = 0;
    var maxLuma = 0;
    var gy, gx, li, oi, ci;

    for (gy = 0; gy < gh; gy += 1) {
      var ny = (gy + 0.5) / gh;
      for (gx = 0; gx < gw; gx += 1) {
        var nx = (gx + 0.5) / gw;
        var sumR = 0;
        var sumG = 0;
        var sumB = 0;
        for (li = 0; li < lList.length; li += 1) {
          var lgt = lList[li];
          if (!lgt) continue;
          var lx = clampNum(lgt.nx !== undefined ? lgt.nx : lgt.x, 0, 1, 0.5);
          var ly = clampNum(lgt.ny !== undefined ? lgt.ny : lgt.y, 0, 1, 0.5);
          var rad = clampNum(lgt.radius, 0.05, 1.5, 0.35);
          var inten = clampNum(lgt.intensity, 0, 4, 1.0);
          var rgb = parseHexRgb(lgt.color);
          var dist = Math.sqrt((nx - lx) * (nx - lx) + (ny - ly) * (ny - ly));
          var vis = 1.0;
          for (oi = 0; oi < oList.length; oi += 1) {
            if (oList[oi] && segmentIntersectsRect(nx, ny, lx, ly, oList[oi])) {
              vis *= 0.28;
              if (vis < 0.14) { vis = 0.14; break; }
            }
          }
          // Multi-interval cascade blend: crisp near falloff + soft distant bounce
          var accum = 0;
          for (ci = 0; ci < cascades; ci += 1) {
            var cRad = rad * (1 + ci * 0.72);
            var norm = dist / cRad;
            if (norm < 1.0) {
              var w = 1.0 / (ci + 1);
              var fall = (1.0 - norm) * (1.0 - norm);
              accum += fall * w * (ci === 0 ? vis : (0.55 + 0.45 * vis));
            }
          }
          sumR += rgb[0] * accum * inten;
          sumG += rgb[1] * accum * inten;
          sumB += rgb[2] * accum * inten;
        }
        var idx = (gy * gw + gx) * 3;
        cells[idx] = sumR > 1.5 ? 1.5 : sumR;
        cells[idx + 1] = sumG > 1.5 ? 1.5 : sumG;
        cells[idx + 2] = sumB > 1.5 ? 1.5 : sumB;
        var lum = cells[idx] * 0.2126 + cells[idx + 1] * 0.7152 + cells[idx + 2] * 0.0722;
        totalEnergy += lum;
        if (lum > maxLuma) maxLuma = lum;
      }
    }

    return {
      gridW: gw,
      gridH: gh,
      cascades: cascades,
      cells: cells,
      totalEnergy: Number(totalEnergy.toFixed(4)),
      maxLuma: Number(maxLuma.toFixed(4)),
      lightCount: lList.length,
      occluderCount: oList.length
    };
  }

  function createPostProcessor(opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    var cfg = normalizePostConfig(o.config || DEFAULT_CONFIG);
    var chromaStrength = 0;
    var chromaLife = 0;
    var chromaMaxLife = 0.25;
    var giCanvas = null;
    var giCtx = null;
    var glCanvas = null;
    var gl = null;
    var glProg = null;
    var glTex = null;
    var glDisabled = Boolean(o.disableWebGL);
    var lastMode = "idle";
    var framesApplied = 0;
    var lastEnergy = 0;

    function ensureGl(w, h) {
      if (glDisabled || typeof document === "undefined" || !document.createElement) return false;
      if (!glCanvas) {
        try {
          glCanvas = document.createElement("canvas");
          gl = glCanvas.getContext("webgl", { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: false, antialias: false })
            || glCanvas.getContext("experimental-webgl", { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: false, antialias: false });
          if (!gl) { glDisabled = true; return false; }
          var vsSrc = "attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos * 0.5 + 0.5; vUv.y = 1.0 - vUv.y; gl_Position = vec4(aPos, 0.0, 1.0); }";
          var fsSrc = [
            "precision mediump float;",
            "varying vec2 vUv;",
            "uniform sampler2D uTex;",
            "uniform vec2 uRes;",
            "uniform vec3 uTint;",
            "uniform vec3 uLift;",
            "uniform float uContrast;",
            "uniform float uSat;",
            "uniform float uBloomI;",
            "uniform float uBloomT;",
            "uniform float uFocalY;",
            "uniform float uFocalW;",
            "uniform float uBlurPx;",
            "uniform float uVignette;",
            "uniform float uChromaPx;",
            "void main(){",
            "  vec2 texel = 1.0 / max(uRes, vec2(1.0));",
            "  float distY = abs(vUv.y - uFocalY);",
            "  float blurAmt = smoothstep(uFocalW, uFocalW + 0.28, distY) * uBlurPx;",
            "  vec4 base = texture2D(uTex, vUv);",
            "  vec3 c = base.rgb;",
            "  if (uChromaPx > 0.05) {",
            "    float off = uChromaPx * texel.x;",
            "    c.r = texture2D(uTex, vec2(vUv.x + off, vUv.y)).r;",
            "    c.b = texture2D(uTex, vec2(vUv.x - off, vUv.y)).b;",
            "  }",
            "  if (blurAmt > 0.15) {",
            "    vec3 b = c * 0.28;",
            "    b += texture2D(uTex, vUv + vec2(texel.x * blurAmt, 0.0)).rgb * 0.18;",
            "    b += texture2D(uTex, vUv - vec2(texel.x * blurAmt, 0.0)).rgb * 0.18;",
            "    b += texture2D(uTex, vUv + vec2(0.0, texel.y * blurAmt)).rgb * 0.18;",
            "    b += texture2D(uTex, vUv - vec2(0.0, texel.y * blurAmt)).rgb * 0.18;",
            "    c = b;",
            "  }",
            "  if (uBloomI > 0.01) {",
            "    vec3 s1 = texture2D(uTex, vUv + texel * vec2(3.0, 2.0)).rgb;",
            "    vec3 s2 = texture2D(uTex, vUv - texel * vec2(3.0, 2.0)).rgb;",
            "    vec3 avg = (s1 + s2) * 0.5;",
            "    float l = dot(avg, vec3(0.2126, 0.7152, 0.0722));",
            "    if (l > uBloomT) c += avg * (l - uBloomT) * uBloomI * 2.2;",
            "  }",
            "  c = (c - 0.5) * uContrast + 0.5;",
            "  float gray = dot(c, vec3(0.2126, 0.7152, 0.0722));",
            "  c = mix(vec3(gray), c, uSat);",
            "  c = c * uTint + uLift;",
            "  vec2 dv = vUv - 0.5;",
            "  float vig = 1.0 - dot(dv, dv) * uVignette * 2.1;",
            "  c *= clamp(vig, 0.25, 1.0);",
            "  gl_FragColor = vec4(clamp(c, 0.0, 1.0), base.a);",
            "}"
          ].join("\n");
          var vs = gl.createShader(gl.VERTEX_SHADER);
          gl.shaderSource(vs, vsSrc); gl.compileShader(vs);
          var fs = gl.createShader(gl.FRAGMENT_SHADER);
          gl.shaderSource(fs, fsSrc); gl.compileShader(fs);
          glProg = gl.createProgram();
          gl.attachShader(glProg, vs); gl.attachShader(glProg, fs);
          gl.linkProgram(glProg);
          if (!gl.getProgramParameter(glProg, gl.LINK_STATUS)) { glDisabled = true; return false; }
          var buf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
          var aPos = gl.getAttribLocation(glProg, "aPos");
          gl.enableVertexAttribArray(aPos);
          gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
          glTex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, glTex);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        } catch (err) {
          glDisabled = true;
          return false;
        }
      }
      if (glCanvas.width !== w || glCanvas.height !== h) {
        glCanvas.width = w;
        glCanvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      return true;
    }

    function drawGiOverlay(ctx2d, x0, y0, w, h, frameOpts) {
      if (!cfg.giEnabled || cfg.giIntensity <= 0.01) return;
      var lights = frameOpts.lights || [];
      if (!lights.length) return;
      var field = computeGiLightField(lights, frameOpts.occluders || [], 16, 9, { cascades: cfg.giCascades });
      lastEnergy = field.totalEnergy;
      if (typeof document === "undefined" || !document.createElement) return;
      if (!giCanvas) {
        giCanvas = document.createElement("canvas");
        giCanvas.width = field.gridW;
        giCanvas.height = field.gridH;
        giCtx = giCanvas.getContext("2d");
      }
      if (!giCtx) return;
      var imgData = giCtx.createImageData(field.gridW, field.gridH);
      var i, p = 0;
      for (i = 0; i < field.gridW * field.gridH; i += 1) {
        var ci = i * 3;
        imgData.data[p] = Math.min(255, Math.round(field.cells[ci] * 255));
        imgData.data[p + 1] = Math.min(255, Math.round(field.cells[ci + 1] * 255));
        imgData.data[p + 2] = Math.min(255, Math.round(field.cells[ci + 2] * 255));
        imgData.data[p + 3] = 255;
        p += 4;
      }
      giCtx.putImageData(imgData, 0, 0);
      ctx2d.save();
      ctx2d.globalCompositeOperation = "lighter";
      ctx2d.globalAlpha = clampNum(cfg.giIntensity * 0.38, 0, 0.24, 0.08);
      ctx2d.imageSmoothingEnabled = true;
      ctx2d.drawImage(giCanvas, x0, y0, w, h);
      ctx2d.restore();
    }

    function applyFallback2d(ctx2d, x0, y0, w, h, grade) {
      ctx2d.save();
      if (cfg.activeGrade !== "neutral") {
        var tr = Math.round(clampNum(grade.ambientBounce[0] * 255, 0, 255, 45));
        var tg = Math.round(clampNum(grade.ambientBounce[1] * 255, 0, 255, 55));
        var tb = Math.round(clampNum(grade.ambientBounce[2] * 255, 0, 255, 85));
        ctx2d.globalCompositeOperation = "soft-light";
        ctx2d.globalAlpha = 0.08;
        ctx2d.fillStyle = "rgb(" + tr + "," + tg + "," + tb + ")";
        ctx2d.fillRect(x0, y0, w, h);
      }
      if (cfg.tiltShiftEnabled && cfg.maxBlurPx > 0.25) {
        ctx2d.globalCompositeOperation = "source-over";
        var bandTop = y0 + Math.max(0, (cfg.focalY - cfg.focalWidth) * h);
        var bandBot = y0 + Math.min(h, (cfg.focalY + cfg.focalWidth) * h);
        var gTop = ctx2d.createLinearGradient(0, y0, 0, Math.max(y0 + 1, bandTop));
        gTop.addColorStop(0, "rgba(8,12,24,0.22)");
        gTop.addColorStop(1, "rgba(8,12,24,0)");
        ctx2d.fillStyle = gTop;
        ctx2d.fillRect(x0, y0, w, Math.max(0, bandTop - y0));
        var gBot = ctx2d.createLinearGradient(0, bandBot, 0, y0 + h);
        gBot.addColorStop(0, "rgba(8,12,24,0)");
        gBot.addColorStop(1, "rgba(8,12,24,0.20)");
        ctx2d.fillStyle = gBot;
        ctx2d.fillRect(x0, bandBot, w, Math.max(0, (y0 + h) - bandBot));
      }
      if (cfg.vignette > 0.01) {
        ctx2d.globalCompositeOperation = "source-over";
        var cx = x0 + w * 0.5;
        var cy = y0 + h * 0.5;
        var rad = Math.max(w, h) * 0.72;
        var vg = ctx2d.createRadialGradient(cx, cy, rad * 0.42, cx, cy, rad);
        vg.addColorStop(0, "rgba(0,0,0,0)");
        vg.addColorStop(1, "rgba(4,7,14," + clampNum(cfg.vignette * 1.4, 0, 0.72, 0.3).toFixed(3) + ")");
        ctx2d.fillStyle = vg;
        ctx2d.fillRect(x0, y0, w, h);
      }
      if (chromaLife > 0 && chromaStrength > 0.05) {
        ctx2d.globalCompositeOperation = "screen";
        ctx2d.globalAlpha = clampNum(chromaStrength * 0.14, 0, 0.28, 0.1);
        ctx2d.strokeStyle = "#f472b6";
        ctx2d.lineWidth = Math.max(2, cfg.chromaMaxPx * chromaStrength);
        ctx2d.strokeRect(x0 + 2, y0 + 2, w - 4, h - 4);
      }
      ctx2d.restore();
    }

    function applyFrame(ctx2d, width, height, frameOpts) {
      if (!cfg.enabled || !ctx2d || width <= 0 || height <= 0) {
        lastMode = "bypass";
        return false;
      }
      var fo = frameOpts && typeof frameOpts === "object" ? frameOpts : {};
      var y0 = Number(fo.wy0) || 0;
      var vh = Number(fo.vh) || height;
      var grade = BIOME_GRADES[cfg.activeGrade] || BIOME_GRADES["boston-twilight"];
      var activeChroma = chromaLife > 0 ? (chromaStrength * (chromaLife / Math.max(0.05, chromaMaxLife)) * cfg.chromaMaxPx) : 0;

      if (fo.useWebGL && ctx2d.canvas && ensureGl(Math.min(1280, Math.round(width)), Math.min(720, Math.round(vh)))) {
        try {
          gl.useProgram(glProg);
          gl.bindTexture(gl.TEXTURE_2D, glTex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ctx2d.canvas);
          gl.uniform2f(gl.getUniformLocation(glProg, "uRes"), glCanvas.width, glCanvas.height);
          gl.uniform3f(gl.getUniformLocation(glProg, "uTint"), grade.tint[0], grade.tint[1], grade.tint[2]);
          gl.uniform3f(gl.getUniformLocation(glProg, "uLift"), grade.shadowLift[0], grade.shadowLift[1], grade.shadowLift[2]);
          gl.uniform1f(gl.getUniformLocation(glProg, "uContrast"), grade.contrast);
          gl.uniform1f(gl.getUniformLocation(glProg, "uSat"), grade.saturation);
          gl.uniform1f(gl.getUniformLocation(glProg, "uBloomI"), cfg.bloomEnabled ? cfg.bloomIntensity : 0);
          gl.uniform1f(gl.getUniformLocation(glProg, "uBloomT"), cfg.bloomThreshold);
          gl.uniform1f(gl.getUniformLocation(glProg, "uFocalY"), cfg.focalY);
          gl.uniform1f(gl.getUniformLocation(glProg, "uFocalW"), cfg.focalWidth);
          gl.uniform1f(gl.getUniformLocation(glProg, "uBlurPx"), cfg.tiltShiftEnabled ? cfg.maxBlurPx : 0);
          gl.uniform1f(gl.getUniformLocation(glProg, "uVignette"), cfg.vignette);
          gl.uniform1f(gl.getUniformLocation(glProg, "uChromaPx"), activeChroma);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          ctx2d.save();
          ctx2d.drawImage(glCanvas, 0, y0, width, vh);
          ctx2d.restore();
          lastMode = "webgl";
        } catch (err) {
          applyFallback2d(ctx2d, 0, y0, width, vh, grade);
          lastMode = "canvas2d";
        }
      } else {
        applyFallback2d(ctx2d, 0, y0, width, vh, grade);
        lastMode = "canvas2d";
      }

      drawGiOverlay(ctx2d, 0, y0, width, vh, fo);
      framesApplied += 1;
      return true;
    }

    return {
      setBiome: function (biomeId) {
        cfg.activeGrade = normalizeGradeId(biomeId);
        return cfg.activeGrade;
      },
      setConfig: function (patch) {
        cfg = mergePostConfig(cfg, patch);
        return cloneObj(cfg);
      },
      getConfig: function () {
        return cloneObj(cfg);
      },
      pulseChroma: function (strength, durationSec) {
        var s = clampNum(strength, 0, 1.5, 0.7);
        var d = clampNum(durationSec, 0.05, 1.5, 0.24);
        chromaStrength = Math.max(chromaStrength, s);
        chromaLife = Math.max(chromaLife, d);
        chromaMaxLife = Math.max(0.05, d);
      },
      step: function (dt) {
        var d = Math.max(0, Number(dt) || 0);
        if (chromaLife > 0) {
          chromaLife = Math.max(0, chromaLife - d);
          if (chromaLife <= 0) chromaStrength = 0;
        }
      },
      computeGiLightField: computeGiLightField,
      applyFrame: applyFrame,
      getStats: function () {
        return {
          mode: lastMode,
          enabled: cfg.enabled,
          activeGrade: cfg.activeGrade,
          framesApplied: framesApplied,
          lastEnergy: lastEnergy,
          chromaActive: chromaLife > 0,
          webglAvailable: !glDisabled
        };
      },
      destroy: function () {
        if (gl && glTex) { try { gl.deleteTexture(glTex); } catch (e) {} }
        if (gl && glProg) { try { gl.deleteProgram(glProg); } catch (e) {} }
        gl = null; glProg = null; glTex = null; glCanvas = null; giCanvas = null; giCtx = null;
      }
    };
  }

  return {
    BIOME_GRADES: BIOME_GRADES,
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    normalizeGradeId: normalizeGradeId,
    normalizePostConfig: normalizePostConfig,
    mergePostConfig: mergePostConfig,
    computeGiLightField: computeGiLightField,
    createPostProcessor: createPostProcessor
  };
});
