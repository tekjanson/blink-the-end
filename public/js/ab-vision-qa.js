(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // WebView 74 safe: ES5-compatible syntax only.
  // Live [QA] wireframe overlay for Vision HD-2D rooms (160x90 grid, platforms, ramps, pillars, sockets, A* paths).
  root.BlinkClient.drawVisionQaOverlay = function drawVisionQaOverlay(A, ctx, rc, m, navPaths) {
    ctx.save();
    var vg = (rc.rm && rc.rm.visionGrid) || null;
    if (vg && vg.data) {
      var cs = vg.cellSize, cw = cs * rc.sxScale, ch = cs * rc.syScale;
      ctx.fillStyle = "rgba(239, 68, 68, 0.22)";
      for (var gy = 0; gy < vg.height; gy += 1) {
        var runStart = -1;
        for (var gx = 0; gx <= vg.width; gx += 1) {
          var blk = gx < vg.width && vg.data[gy * vg.width + gx] === 0;
          if (blk && runStart < 0) runStart = gx;
          else if (!blk && runStart >= 0) {
            ctx.fillRect(rc.WX(runStart * cs), rc.WY(gy * cs), (gx - runStart) * cw, ch);
            runStart = -1;
          }
        }
      }
    }
    var wb = m.walkBounds;
    if (wb) {
      ctx.strokeStyle = "rgba(34, 197, 94, 0.9)";
      ctx.lineWidth = Math.max(2, 2.5 * rc.sc);
      ctx.strokeRect(rc.WX(wb.minX), rc.WY(wb.minY), (wb.maxX - wb.minX) * rc.sxScale, (wb.maxY - wb.minY) * rc.syScale);
    }
    var plats = (rc.rm && rc.rm.plats) || m.plats || [];
    for (var ti = 0; ti < plats.length; ti += 1) {
      var pt = plats[ti], lift = pt.z * 0.72;
      ctx.fillStyle = "rgba(59, 130, 246, 0.14)";
      ctx.strokeStyle = "rgba(59, 130, 246, 0.85)";
      ctx.lineWidth = 2;
      ctx.fillRect(rc.WX(pt.x), rc.WY(pt.y), pt.w * rc.sxScale, pt.h * rc.syScale);
      ctx.strokeRect(rc.WX(pt.x), rc.WY(pt.y), pt.w * rc.sxScale, pt.h * rc.syScale);
      ctx.strokeStyle = "#22d3ee";
      ctx.strokeRect(rc.WX(pt.x), rc.WY(pt.y - lift), pt.w * rc.sxScale, pt.h * rc.syScale);
    }
    var ramps = (rc.rm && rc.rm.ramps) || m.ramps || [];
    ctx.fillStyle = "rgba(250, 204, 21, 0.22)"; ctx.strokeStyle = "#fde047"; ctx.lineWidth = 2;
    for (var ri = 0; ri < ramps.length; ri += 1) {
      var rp = ramps[ri];
      ctx.fillRect(rc.WX(rp.x), rc.WY(rp.y), rp.w * rc.sxScale, rp.h * rc.syScale);
      ctx.strokeRect(rc.WX(rp.x), rc.WY(rp.y), rp.w * rc.sxScale, rp.h * rc.syScale);
      var rcx = rc.WX(rp.x + rp.w * 0.5), rcy = rc.WY(rp.y + rp.h * 0.5), ad = 18 * rc.sc;
      var ax = rp.dir === "E" ? ad : (rp.dir === "W" ? -ad : 0);
      var ay = rp.dir === "S" ? ad : (rp.dir === "N" ? -ad : 0);
      ctx.beginPath(); ctx.moveTo(rcx - ax, rcy - ay); ctx.lineTo(rcx + ax, rcy + ay); ctx.stroke();
    }
    var pils = (rc.rm && rc.rm.pillars) || m.pillars || [];
    ctx.strokeStyle = "#fb923c"; ctx.fillStyle = "rgba(239, 68, 68, 0.22)";
    for (var pi = 0; pi < pils.length; pi += 1) {
      var pl = pils[pi];
      ctx.fillRect(rc.WX(pl.x), rc.WY(pl.y), pl.w * rc.sxScale, pl.h * rc.syScale);
      ctx.strokeRect(rc.WX(pl.x), rc.WY(pl.y), pl.w * rc.sxScale, pl.h * rc.syScale);
    }
    var socks = m.cadSockets || [];
    ctx.strokeStyle = "#e879f9";
    for (var si = 0; si < socks.length; si += 1) {
      var sk = socks[si];
      ctx.strokeRect(rc.WX(sk.x - 28), rc.WY(sk.y - 28), 56 * rc.sxScale, 56 * rc.syScale);
    }
    ctx.strokeStyle = "#fde047"; ctx.setLineDash([6, 4]);
    if (navPaths && navPaths.forEach) {
      navPaths.forEach(function (val) {
        if (!val || !val.pts || val.pts.length < 2) return;
        ctx.beginPath(); ctx.moveTo(rc.WX(val.pts[0].x), rc.WY(val.pts[0].y));
        for (var k = 1; k < val.pts.length; k += 1) ctx.lineTo(rc.WX(val.pts[k].x), rc.WY(val.pts[k].y));
        ctx.stroke();
      });
    }
    ctx.setLineDash([]);
    var g = rc.g;
    if (g) {
      ctx.strokeStyle = "#4ade80"; ctx.fillStyle = "rgba(74, 222, 128, 0.20)"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(rc.WX(g.px), rc.WY(g.py), 22 * rc.sc, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      var rz = (A.engine && A.engine.rampZAt) ? A.engine.rampZAt(rc.rm, g.px, g.py) : -1;
      var surf = rz >= 0 ? "RAMP" : ((g.groundZ || 0) >= 64 ? "DECK" : "FLOOR");
      var badge = "160x90 LOCKED · Z=" + Math.round(g.pz || 0) + " · ON " + surf;
      ctx.font = "bold " + Math.max(11, Math.round(13 * rc.sc)) + "px monospace";
      ctx.fillStyle = "rgba(8, 12, 22, 0.85)"; ctx.fillRect(rc.WX(g.px) - 110 * rc.sc, rc.WY(g.py) + 26 * rc.sc, 220 * rc.sc, 22 * rc.sc);
      ctx.fillStyle = "#4ade80"; ctx.textAlign = "center";
      ctx.fillText(badge, rc.WX(g.px), rc.WY(g.py) + 41 * rc.sc);
    }
    ctx.restore();
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
