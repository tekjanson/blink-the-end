(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.BlinkMiniQr = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // WebView 74 safe: ES5-compatible syntax only. Zero external dependencies.
  // Byte-mode QR Code encoder (Versions 1-10, Error Correction Level L, up to 271 UTF-8 bytes).

  // [totalCodewords, ecPerBlock, blocksG1, dataG1, blocksG2, dataG2, alignCenters]
  var VER_TABLE = [
    null,
    [26, 7, 1, 19, 0, 0, []],
    [44, 10, 1, 34, 0, 0, [6, 18]],
    [70, 15, 1, 55, 0, 0, [6, 22]],
    [100, 20, 1, 80, 0, 0, [6, 26]],
    [134, 26, 1, 108, 0, 0, [6, 30]],
    [172, 18, 2, 68, 0, 0, [6, 34]],
    [196, 20, 2, 78, 0, 0, [6, 22, 38]],
    [242, 24, 2, 97, 0, 0, [6, 24, 42]],
    [292, 30, 2, 116, 0, 0, [6, 26, 46]],
    [346, 18, 2, 68, 2, 69, [6, 28, 50]],
  ];

  var GF_EXP = new Array(512);
  var GF_LOG = new Array(256);
  (function initGf() {
    var x = 1;
    for (var i = 0; i < 255; i += 1) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 256) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j += 1) GF_EXP[j] = GF_EXP[j - 255];
  })();

  function gfMul(a, b) { return (a === 0 || b === 0) ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]; }

  function rsGenerator(degree) {
    var poly = [1];
    for (var i = 0; i < degree; i += 1) {
      var next = new Array(poly.length + 1);
      for (var k = 0; k < next.length; k += 1) next[k] = 0;
      var root = GF_EXP[i];
      for (var j = 0; j < poly.length; j += 1) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], root);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecLen) {
    var gen = rsGenerator(ecLen);
    var res = new Array(data.length + ecLen);
    var i;
    for (i = 0; i < data.length; i += 1) res[i] = data[i];
    for (i = data.length; i < res.length; i += 1) res[i] = 0;
    for (i = 0; i < data.length; i += 1) {
      var factor = res[i];
      if (factor !== 0) {
        for (var j = 0; j < gen.length; j += 1) {
          res[i + j] ^= gfMul(gen[j], factor);
        }
      }
    }
    return res.slice(data.length);
  }

  function utf8Bytes(str) {
    var s = String(str || "");
    var out = [];
    for (var i = 0; i < s.length; i += 1) {
      var c = s.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) { out.push(0xc0 | (c >> 6)); out.push(0x80 | (c & 63)); }
      else { out.push(0xe0 | (c >> 12)); out.push(0x80 | ((c >> 6) & 63)); out.push(0x80 | (c & 63)); }
    }
    return out;
  }

  function pickVersion(byteLen) {
    for (var v = 1; v < VER_TABLE.length; v += 1) {
      var info = VER_TABLE[v];
      var dataCap = info[2] * info[3] + info[4] * info[5];
      var hdrBytes = v < 10 ? 2 : 3;
      if (byteLen + hdrBytes <= dataCap) return v;
    }
    return 10;
  }

  function buildCodewords(bytes, ver) {
    var info = VER_TABLE[ver];
    var ecLen = info[1], b1 = info[2], d1 = info[3], b2 = info[4], d2 = info[5];
    var dataCap = b1 * d1 + b2 * d2;
    var bits = [];
    var pushBits = function (val, len) {
      for (var i = len - 1; i >= 0; i -= 1) bits.push((val >> i) & 1);
    };
    pushBits(4, 4); // Byte mode indicator
    pushBits(bytes.length, ver < 10 ? 8 : 16);
    var i;
    for (i = 0; i < bytes.length; i += 1) pushBits(bytes[i], 8);
    var maxBits = dataCap * 8;
    var term = Math.min(4, maxBits - bits.length);
    for (i = 0; i < term; i += 1) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    var data = [];
    for (i = 0; i < bits.length; i += 8) {
      var b = 0;
      for (var j = 0; j < 8; j += 1) b = (b << 1) | bits[i + j];
      data.push(b);
    }
    var pads = [0xec, 0x11], pi = 0;
    while (data.length < dataCap) { data.push(pads[pi % 2]); pi += 1; }

    var dataBlocks = [], ecBlocks = [], off = 0, maxDataLen = Math.max(d1, d2);
    for (i = 0; i < b1; i += 1) {
      var blk1 = data.slice(off, off + d1); off += d1;
      dataBlocks.push(blk1); ecBlocks.push(rsEncode(blk1, ecLen));
    }
    for (i = 0; i < b2; i += 1) {
      var blk2 = data.slice(off, off + d2); off += d2;
      dataBlocks.push(blk2); ecBlocks.push(rsEncode(blk2, ecLen));
    }
    var out = [];
    for (i = 0; i < maxDataLen; i += 1) {
      for (var bi = 0; bi < dataBlocks.length; bi += 1) {
        if (i < dataBlocks[bi].length) out.push(dataBlocks[bi][i]);
      }
    }
    for (i = 0; i < ecLen; i += 1) {
      for (var ei = 0; ei < ecBlocks.length; ei += 1) out.push(ecBlocks[ei][i]);
    }
    return out;
  }

  function makeBch(val, poly, dataBits, totalBits) {
    var rem = val << (totalBits - dataBits);
    for (var i = dataBits - 1; i >= 0; i -= 1) {
      if ((rem >> (i + (totalBits - dataBits))) & 1) rem ^= (poly << i);
    }
    return (val << (totalBits - dataBits)) | rem;
  }

  function encodeQrMatrix(text) {
    var bytes = utf8Bytes(text);
    var ver = pickVersion(bytes.length);
    var info = VER_TABLE[ver];
    var dataCap = info[2] * info[3] + info[4] * info[5] - (ver < 10 ? 2 : 3);
    if (bytes.length > dataCap) bytes = bytes.slice(0, dataCap);
    var cw = buildCodewords(bytes, ver);
    var size = 17 + ver * 4;
    var mat = [], fixed = [];
    var r, c;
    for (r = 0; r < size; r += 1) {
      mat.push(new Array(size)); fixed.push(new Array(size));
      for (c = 0; c < size; c += 1) { mat[r][c] = 0; fixed[r][c] = false; }
    }
    var set = function (x, y, val, isFix) {
      if (x >= 0 && y >= 0 && x < size && y < size) {
        mat[y][x] = val ? 1 : 0;
        if (isFix) fixed[y][x] = true;
      }
    };
    var drawFinder = function (fx, fy) {
      for (var dy = -1; dy <= 7; dy += 1) {
        for (var dx = -1; dx <= 7; dx += 1) {
          var inB = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6;
          var dark = inB && (dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4));
          set(fx + dx, fy + dy, dark, true);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(size - 7, 0);
    drawFinder(0, size - 7);
    var align = info[6];
    for (var ai = 0; ai < align.length; ai += 1) {
      for (var aj = 0; aj < align.length; aj += 1) {
        var ax = align[ai], ay = align[aj];
        if (fixed[ay][ax]) continue;
        for (var dy2 = -2; dy2 <= 2; dy2 += 1) {
          for (var dx2 = -2; dx2 <= 2; dx2 += 1) {
            var dk = Math.abs(dx2) === 2 || Math.abs(dy2) === 2 || (dx2 === 0 && dy2 === 0);
            set(ax + dx2, ay + dy2, dk, true);
          }
        }
      }
    }
    for (c = 8; c < size - 8; c += 1) { set(c, 6, c % 2 === 0, true); set(6, c, c % 2 === 0, true); }
    set(8, size - 8, 1, true);
    // Reserve format strips
    for (c = 0; c <= 8; c += 1) {
      if (!fixed[8][c]) fixed[8][c] = true;
      if (!fixed[c][8]) fixed[c][8] = true;
    }
    for (c = size - 8; c < size; c += 1) { fixed[8][c] = true; fixed[c][8] = true; }
    // Version info for v7+
    if (ver >= 7) {
      var vInfo = makeBch(ver, 0x1f25, 6, 18);
      for (var vi = 0; vi < 18; vi += 1) {
        var bit = (vInfo >> vi) & 1;
        set(size - 11 + (vi % 3), Math.floor(vi / 3), bit, true);
        set(Math.floor(vi / 3), size - 11 + (vi % 3), bit, true);
      }
    }
    // Zig-zag data placement with mask 0 ((r + c) % 2 === 0)
    var bitIdx = 0, totalBits = cw.length * 8, up = true;
    for (var col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col -= 1;
      for (var step = 0; step < size; step += 1) {
        var row = up ? (size - 1 - step) : step;
        for (var dx3 = 0; dx3 < 2; dx3 += 1) {
          var cx = col - dx3;
          if (fixed[row][cx]) continue;
          var db = 0;
          if (bitIdx < totalBits) { db = (cw[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1; bitIdx += 1; }
          if ((row + cx) % 2 === 0) db ^= 1;
          mat[row][cx] = db;
        }
      }
      up = !up;
    }
    // Format bits for ECC Level L (01) + Mask 0 (000) -> masked with 0x5412
    var fmt = makeBch((1 << 3) | 0, 0x537, 5, 15) ^ 0x5412;
    for (var fi = 0; fi < 15; fi += 1) {
      var fb = (fmt >> fi) & 1;
      if (fi < 6) mat[8][size - 1 - fi] = fb;
      else if (fi < 8) mat[8][size - 1 - fi] = fb;
      else mat[8][14 - fi + (fi >= 9 ? 1 : 0)] = fb;
      if (fi < 6) mat[fi][8] = fb;
      else if (fi < 8) mat[fi + 1][8] = fb;
      else mat[size - 15 + fi][8] = fb;
    }
    // Fix exact ISO horizontal format positions (overwrite cleanly)
    var fBits = function (idx) { return (fmt >> idx) & 1; };
    for (c = 0; c <= 5; c += 1) mat[8][c] = fBits(14 - c);
    mat[8][7] = fBits(8); mat[8][8] = fBits(7); mat[7][8] = fBits(6);
    for (r = 0; r <= 5; r += 1) mat[r][8] = fBits(r);
    for (r = 0; r < 7; r += 1) mat[size - 1 - r][8] = fBits(14 - r);
    for (c = 0; c < 8; c += 1) mat[8][size - 8 + c] = fBits(7 - c);
    mat[size - 8][8] = 1;
    return { size: size, version: ver, modules: mat };
  }

  function renderQrToCanvas(canvas, text, opts) {
    if (!canvas || !canvas.getContext) return null;
    var o = opts || {};
    var qr = encodeQrMatrix(text);
    var quiet = o.quiet !== undefined ? o.quiet : 3;
    var targetPx = o.size || canvas.width || 168;
    var total = qr.size + quiet * 2;
    var cell = Math.max(2, Math.floor(targetPx / total));
    var px = total * cell;
    canvas.width = px; canvas.height = px;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = o.bg || "#ffffff";
    ctx.fillRect(0, 0, px, px);
    ctx.fillStyle = o.fg || "#0b1120";
    for (var y = 0; y < qr.size; y += 1) {
      for (var x = 0; x < qr.size; x += 1) {
        if (qr.modules[y][x]) ctx.fillRect((x + quiet) * cell, (y + quiet) * cell, cell, cell);
      }
    }
    return qr;
  }

  return { encodeQrMatrix: encodeQrMatrix, renderQrToCanvas: renderQrToCanvas };
});
