(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.B2eScene3dTextures = api;
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.scene3dTextures = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function () {
  "use strict";

  // WebView 74 safe: strict ES5 syntax (var/function only, <= 650 LOC).
  // B2E Engine — Pluggable Procedural Texture Pack for B2eScene3d.

  var _builders = {};

  function drawMasonry(c, w, h, grout, cols, bw, bh, pad, baseH, pCol, capCol) {
    c.fillStyle = grout;
    c.fillRect(0, 0, w, h);
    var rows = Math.ceil(h / bh);
    var nCols = Math.ceil(w / bw) + 1;
    for (var r = 0; r < rows; r += 1) {
      var off = (r % 2) * Math.floor(bw * 0.5);
      for (var col = -1; col <= nCols; col += 1) {
        var bx = col * bw + off + pad;
        var by = r * bh + pad;
        var tw = bw - pad * 2;
        var th = bh - pad * 2;
        c.fillStyle = cols[(r * 13 + col * 7) & 3];
        c.fillRect(bx, by, tw, th);
        c.fillStyle = "rgba(255,240,222,0.15)";
        c.fillRect(bx, by, tw, Math.max(2, pad + 1));
        c.fillStyle = "rgba(12,10,12,0.30)";
        c.fillRect(bx, by + th - Math.max(2, pad + 1), tw, Math.max(2, pad + 1));
      }
    }
    if (baseH > 0) {
      c.fillStyle = pCol;
      c.fillRect(0, h - baseH, w, baseH);
      c.fillStyle = capCol;
      c.fillRect(0, h - baseH - 6, w, 8);
      c.fillStyle = "#141112";
      c.fillRect(0, h - baseH - 8, w, 2);
      c.fillRect(0, h - baseH + 2, w, 2);
    }
  }

  function drawFacadeWindows(c, cols, rows, style) {
    for (var wr = 0; wr < rows; wr += 1) {
      for (var wc = 0; wc < cols; wc += 1) {
        var wx = 44 + wc * 162;
        var wy = 52 + wr * 182;
        if (style === "arch") {
          c.fillStyle = "#8d7b6c";
          c.beginPath();
          c.arc(wx + 38, wy + 20, 44, Math.PI, 0);
          c.fill();
        } else if (style === "shutter") {
          c.fillStyle = "#2b4234";
          c.fillRect(wx - 22, wy, 20, 108);
          c.fillRect(wx + 74, wy, 20, 108);
          c.strokeStyle = "#141816";
          c.lineWidth = 2;
          c.strokeRect(wx - 22, wy, 20, 108);
          c.strokeRect(wx + 74, wy, 20, 108);
        } else {
          c.fillStyle = "#6e6a64";
          c.fillRect(wx - 8, wy - 12, 92, 14);
        }
        c.fillStyle = "#1d2433";
        c.fillRect(wx, wy + (style === "arch" ? 16 : 0), 76, 114);
        if ((wr + wc) % 2 === (style === "arch" ? 1 : 0)) {
          c.fillStyle = "rgba(251,191,36,0.38)";
          c.fillRect(wx + 6, wy + (style === "arch" ? 22 : 6), 64, 102);
        }
        c.strokeStyle = "#dcd3c4";
        c.lineWidth = 4;
        c.strokeRect(wx + 2, wy + (style === "arch" ? 18 : 2), 72, 110);
        c.beginPath();
        c.moveTo(wx + 38, wy + 18);
        c.lineTo(wx + 38, wy + 126);
        c.moveTo(wx, wy + 70);
        c.lineTo(wx + 76, wy + 70);
        c.stroke();
        c.fillStyle = "#7b746a";
        c.fillRect(wx - 6, wy + 120, 88, 10);
      }
    }
  }

  function registerTexture(key, specOrFn, opts) {
    if (!key || typeof key !== "string") return false;
    var o = opts || {};
    if (typeof specOrFn === "function") {
      _builders[key] = {
        size: Number(o.size) || 256,
        repeat: o.repeat !== false,
        draw: specOrFn,
      };
      return true;
    }
    if (specOrFn && typeof specOrFn.draw === "function") {
      _builders[key] = {
        size: Number(specOrFn.size) || 256,
        repeat: specOrFn.repeat !== false,
        draw: specOrFn.draw,
      };
      return true;
    }
    return false;
  }

  function getTextureBuilder(key) {
    return Object.prototype.hasOwnProperty.call(_builders, key) ? _builders[key] : null;
  }

  function listTextures() {
    return Object.keys(_builders).sort();
  }

  function getAllBuilders() {
    var out = {};
    var keys = Object.keys(_builders);
    for (var i = 0; i < keys.length; i += 1) out[keys[i]] = _builders[keys[i]];
    return out;
  }

  function installInto(scene3dApi) {
    if (!scene3dApi || typeof scene3dApi.registerProceduralTexture !== "function") return 0;
    var keys = Object.keys(_builders);
    for (var i = 0; i < keys.length; i += 1) {
      scene3dApi.registerProceduralTexture(keys[i], _builders[keys[i]]);
    }
    return keys.length;
  }

  // Built-in default Boston / urban HD-2D procedural material pack
  registerTexture("road-asphalt-dashes", {
    size: 512, repeat: true,
    draw: function (c, w, h) {
      c.fillStyle = "#292d35"; c.fillRect(0, 0, w, h);
      for (var i = 0; i < 4200; i += 1) {
        c.fillStyle = (i % 3 === 0) ? "rgba(255,250,242,0.08)" : "rgba(8,10,14,0.20)";
        c.fillRect((i * 73) % w, (i * 151) % h, 2, 2);
      }
      c.strokeStyle = "rgba(10,12,16,0.72)"; c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, h * 0.25); c.lineTo(w, h * 0.25);
      c.moveTo(0, h * 0.75); c.lineTo(w, h * 0.75);
      c.moveTo(128, 0); c.lineTo(128, h);
      c.moveTo(384, 0); c.lineTo(384, h);
      c.moveTo(40, 64); c.lineTo(118, 92); c.lineTo(154, 138);
      c.moveTo(312, 330); c.lineTo(396, 358);
      c.stroke();
      c.strokeStyle = "rgba(255,248,236,0.14)"; c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(0, h * 0.25 + 3); c.lineTo(w, h * 0.25 + 3);
      c.moveTo(0, h * 0.75 + 3); c.lineTo(w, h * 0.75 + 3);
      c.stroke();
      c.fillStyle = "#161414"; c.fillRect(26, h * 0.48 - 2, 134, 15); c.fillRect(282, h * 0.48 - 2, 134, 15);
      c.fillStyle = "rgba(234,179,8,0.84)"; c.fillRect(28, h * 0.48, 130, 11); c.fillRect(284, h * 0.48, 130, 11);
      c.fillStyle = "rgba(10,12,16,0.22)"; c.fillRect(0, h * 0.24, w, 22); c.fillRect(0, h * 0.74, w, 22);
    },
  });

  registerTexture("cobble-street", {
    size: 256, repeat: true,
    draw: function (c, w, h) {
      drawMasonry(c, w, h, "#1a1718", ["#4d494a", "#5c5452", "#434248", "#655a54"], 32, 32, 2, 0);
    },
  });

  registerTexture("sidewalk-brick", {
    size: 256, repeat: true,
    draw: function (c, w, h) {
      drawMasonry(c, w, h, "#261713", ["#8a5a48", "#7d4f3f", "#94644e", "#74493b"], 64, 32, 2, 0);
    },
  });

  registerTexture("granite-curb", {
    size: 256, repeat: true,
    draw: function (c, w, h) {
      c.fillStyle = "#8a8680"; c.fillRect(0, 0, w, h);
      for (var i = 0; i < 1600; i += 1) {
        c.fillStyle = (i % 2 === 0) ? "rgba(255,255,255,0.11)" : "rgba(18,16,14,0.16)";
        c.fillRect((i * 41) % w, (i * 97) % h, 3, 2);
      }
      c.fillStyle = "rgba(255,250,242,0.22)"; c.fillRect(0, 0, w, 4);
      c.fillStyle = "rgba(16,14,12,0.38)"; c.fillRect(0, h - 4, w, 4);
      c.strokeStyle = "rgba(20,18,16,0.68)"; c.lineWidth = 3;
      c.beginPath(); c.moveTo(128, 0); c.lineTo(128, h); c.stroke();
    },
  });

  registerTexture("timber-deck", {
    size: 256, repeat: true,
    draw: function (c, w, h) {
      var pal = ["#6d4b30", "#63432b", "#735135", "#5a3d27"];
      c.fillStyle = "#5c3f28"; c.fillRect(0, 0, w, h);
      for (var pr = 0; pr < 8; pr += 1) {
        var py = pr * 32;
        c.fillStyle = pal[(pr * 7) & 3]; c.fillRect(0, py + 1, w, 29);
        c.fillStyle = "rgba(24,14,8,0.62)"; c.fillRect(0, py + 30, w, 2);
        for (var gL = 0; gL < 4; gL += 1) {
          c.fillStyle = gL % 2 === 0 ? "rgba(255,220,175,0.08)" : "rgba(26,16,8,0.12)";
          c.fillRect(0, py + 5 + gL * 6, w, 2);
        }
        c.fillStyle = "rgba(22,14,8,0.58)";
        c.fillRect(((pr * 97 + 42) % (w - 24)) + 12, py + 1, 2, 29);
      }
    },
  });

  registerTexture("limestone-ashlar", {
    size: 256, repeat: true,
    draw: function (c, w, h) {
      drawMasonry(c, w, h, "#161412", ["#736d62", "#7d766b", "#686258", "#605a51"], 128, 64, 2, 0);
    },
  });

  registerTexture("plain-brick", {
    size: 256, repeat: true,
    draw: function (c, w, h) {
      drawMasonry(c, w, h, "#22110e", ["#6a382f", "#5c3028", "#733e33", "#502922"], 42, 16, 1, 42, "#3c3937", "#64605a");
    },
  });

  registerTexture("brownstone-facade", {
    size: 512, repeat: true,
    draw: function (c, w, h) {
      drawMasonry(c, w, h, "#22110e", ["#6f3c31", "#5e3129", "#784236", "#532b24"], 42, 16, 1, 88, "#484542", "#757069");
      drawFacadeWindows(c, 3, 2, "lintel");
    },
  });

  registerTexture("brownstone-carved", {
    size: 512, repeat: true,
    draw: function (c, w, h) {
      drawMasonry(c, w, h, "#1c1512", ["#6e5144", "#64493d", "#785a4c", "#5a4136"], 128, 64, 2, 84, "#3f3632", "#8a7667");
      drawFacadeWindows(c, 3, 2, "arch");
    },
  });

  registerTexture("stucco-ochre", {
    size: 512, repeat: true,
    draw: function (c, w, h) {
      c.fillStyle = "#946c47"; c.fillRect(0, 0, w, h);
      for (var i = 0; i < 2200; i += 1) {
        c.fillStyle = (i & 1) ? "rgba(255,236,204,0.09)" : "rgba(56,34,18,0.12)";
        c.fillRect((i * 83) % w, (i * 139) % h, 4, 3);
      }
      c.fillStyle = "#5c3024"; c.fillRect(0, h - 104, w, 104);
      c.fillStyle = "#3b2319"; c.fillRect(0, h - 112, w, 10);
      drawFacadeWindows(c, 3, 2, "shutter");
    },
  });

  registerTexture("harbor-slate", {
    size: 512, repeat: true,
    draw: function (c, w, h) {
      var pal = ["#394654", "#323e4b", "#404e5e", "#2d3844"];
      for (var r = 0; r < 16; r += 1) {
        var y = r * 32;
        c.fillStyle = pal[(r * 3) & 3]; c.fillRect(0, y, w, 29);
        c.fillStyle = "rgba(220,235,248,0.12)"; c.fillRect(0, y, w, 2);
        c.fillStyle = "#12171e"; c.fillRect(0, y + 29, w, 3);
      }
      c.fillStyle = "#262b30"; c.fillRect(0, h - 86, w, 86);
      c.fillStyle = "#4d5660"; c.fillRect(0, h - 92, w, 8);
      for (var vx = 0; vx < w; vx += 170) {
        c.fillStyle = "#222931"; c.fillRect(vx, 0, 14, h);
        c.strokeStyle = "#0e1217"; c.lineWidth = 2; c.strokeRect(vx, 0, 14, h);
      }
      for (var wc = 0; wc < 3; wc += 1) {
        var wx = 44 + wc * 170;
        c.fillStyle = "#1a2430"; c.fillRect(wx, 120, 88, 124);
        c.fillStyle = "rgba(251,191,36,0.34)"; c.fillRect(wx + 6, 126, 76, 112);
        c.strokeStyle = "#94a3b8"; c.lineWidth = 4; c.strokeRect(wx + 2, 122, 84, 120);
        c.beginPath();
        c.moveTo(wx + 44, 122); c.lineTo(wx + 44, 242);
        c.moveTo(wx + 2, 182); c.lineTo(wx + 86, 182);
        c.stroke();
      }
    },
  });

  registerTexture("iron-railing", {
    size: 256, repeat: true,
    draw: function (c, w, h) {
      c.fillStyle = "#1f2428"; c.fillRect(0, 0, w, h);
      c.fillStyle = "#2c3438"; c.fillRect(0, 0, w, 26); c.fillRect(0, h - 22, w, 22);
      c.fillStyle = "#111618";
      for (var x = 10; x < w; x += 26) c.fillRect(x, 22, 8, h - 42);
    },
  });

  registerTexture("river-water", {
    size: 256, repeat: true,
    draw: function (c, w, h) {
      c.fillStyle = "#1e3a52"; c.fillRect(0, 0, w, h);
      for (var i = 0; i < 60; i += 1) {
        c.fillStyle = (i % 2 === 0) ? "rgba(125,211,252,0.14)" : "rgba(12,24,38,0.22)";
        c.fillRect((i * 47) % w, (i * 29) % h, 52 + (i % 24), 5);
      }
    },
  });

  registerTexture("park-grass", {
    size: 256, repeat: true,
    draw: function (c, w, h) {
      c.fillStyle = "#263d28"; c.fillRect(0, 0, w, h);
      for (var g = 0; g < 1800; g += 1) {
        c.fillStyle = (g % 5 === 0) ? "rgba(120,164,98,0.26)" : ((g % 3 === 0) ? "rgba(18,32,19,0.28)" : "rgba(58,96,56,0.28)");
        c.fillRect((g * 73) % w, (g * 137) % h, 2 + (g % 3), 5 + (g % 4));
      }
      for (var lf = 0; lf < 24; lf += 1) {
        c.fillStyle = (lf % 2 === 0) ? "rgba(180,104,48,0.24)" : "rgba(146,82,36,0.22)";
        c.fillRect((lf * 97) % w, (lf * 61) % h, 5, 3);
      }
    },
  });

  registerTexture("park-hedge", {
    size: 128, repeat: true,
    draw: function (c, w, h) {
      c.fillStyle = "#192d1b"; c.fillRect(0, 0, w, h);
      for (var hi = 0; hi < 900; hi += 1) {
        c.fillStyle = (hi % 4 === 0) ? "rgba(76,128,68,0.34)" : ((hi % 2 === 0) ? "rgba(12,24,14,0.34)" : "rgba(42,78,42,0.32)");
        c.fillRect((hi * 43) % w, (hi * 89) % h, 5, 4);
      }
    },
  });

  return {
    drawMasonry: drawMasonry,
    drawFacadeWindows: drawFacadeWindows,
    registerTexture: registerTexture,
    getTextureBuilder: getTextureBuilder,
    listTextures: listTextures,
    getAllBuilders: getAllBuilders,
    installInto: installInto,
  };
});
