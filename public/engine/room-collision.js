(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.roomCollision = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  return function attach_roomCollision(ctx) {
    const { g, content, opts, director, paperMathMod, paperDirMod, PI, clamp, makeRng, compactInPlace, onSfx, onLoreUnlock, onCutsceneSeen, onProgressionChange } = ctx;
    const { GRID_SZ, GRID_LAYERS, DOOR_UP, DOOR_DOWN, MAX_FLOORS, ROOM_COMBAT, ROOM_TREASURE, ROOM_BOSS, DX, DY } = content;

    function decodeBase64Bytes(b64) {
      if (!b64 || typeof b64 !== "string") return null;
      if (typeof atob === "function") {
        const bin = atob(b64);
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i) & 255;
        return out;
      }
      if (typeof Buffer === "function") {
        const buf = Buffer.from(b64, "base64");
        return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
      }
      return null;
    }

    function decodeVisionGrid(map) {
      if (!map || !map.collisionGrid || !map.collisionGrid.dataB64) return null;
      if (map._decodedGrid) return map._decodedGrid;
      const cg = map.collisionGrid;
      const bytes = decodeBase64Bytes(cg.dataB64);
      const w = cg.width || 160;
      const h = cg.height || 90;
      if (!bytes || bytes.length < w * h) return null;
      const decoded = {
        width: w,
        height: h,
        cellSize: cg.cellSize || 12,
        data: bytes,
        walkBounds: map.walkBounds || null,
      };
      map._decodedGrid = decoded;
      return decoded;
    }

    function visionCellAt(grid, x, y) {
      if (!grid || !grid.data) return 1;
      const gx = Math.floor(x / grid.cellSize);
      const gy = Math.floor(y / grid.cellSize);
      if (gx < 0 || gy < 0 || gx >= grid.width || gy >= grid.height) return 0;
      return grid.data[gy * grid.width + gx];
    }

    function isVisionCellBlocked(grid, gx, gy, effZ, rm) {
      if (gx < 0 || gy < 0 || gx >= grid.width || gy >= grid.height) return true;
      const cell = grid.data[gy * grid.width + gx];
      if (cell === 0) return true;
      if (rm && rm._scene3dMetric) {
        const wx = gx * grid.cellSize + grid.cellSize * 0.5;
        const wy = gy * grid.cellSize + grid.cellSize * 0.5;
        if (rampZAt(rm, wx, wy) >= 0) return false;
        if (Array.isArray(rm.plats) && rm.plats.length) {
          for (let pi = 0; pi < rm.plats.length; pi += 1) {
            const pl = rm.plats[pi];
            if (wx >= pl.x && wx <= pl.x + pl.w && wy >= pl.y && wy <= pl.y + pl.h) return (effZ + 24) < pl.z;
          }
          return false;
        }
      }
      if (cell === 2) return (effZ + 24) < 64;
      if (cell === 3) return (effZ + 24) < 128;
      return false;
    }

    function rampZAt(rm, x, y) {
      if (!rm || !rm.ramps || !rm.ramps.length) return -1;
      let best = -1;
      for (let i = 0; i < rm.ramps.length; i += 1) {
        const r = rm.ramps[i];
        if (!r) continue;
        if (x < r.x - 6 || x > r.x + r.w + 6 || y < r.y - 6 || y > r.y + r.h + 6) continue;
        const dir = String(r.dir || "").toUpperCase();
        let t = 0;
        if (dir === "W" || dir === "WEST") t = clamp((r.x + r.w - x) / Math.max(1, r.w), 0, 1);
        else if (dir === "E" || dir === "EAST") t = clamp((x - r.x) / Math.max(1, r.w), 0, 1);
        else if (dir === "N" || dir === "NORTH") t = clamp((r.y + r.h - y) / Math.max(1, r.h), 0, 1);
        else if (dir === "S" || dir === "SOUTH") t = clamp((y - r.y) / Math.max(1, r.h), 0, 1);
        const z = r.z0 + t * (r.z1 - r.z0);
        if (z > best) best = z;
      }
      return best;
    }

    function supportPlatformAt(rm, x, y, curZ) {
      let best = null;
      if (!rm || !rm.plats) return null;
      for (let i = 0; i < rm.plats.length; i += 1) {
        const pl = rm.plats[i];
        if (x >= pl.x - 6 && x <= pl.x + pl.w + 6 && y >= pl.y - 6 && y <= pl.y + pl.h + 6 && curZ >= pl.z - 22) {
          if (!best || pl.z > best.z) best = pl;
        }
      }
      return best;
    }

    function groundZAt(rm, x, y, curZ) {
      const zNow = typeof curZ === "number" ? curZ : 0;
      const pl = supportPlatformAt(rm, x, y, zNow);
      let best = pl ? pl.z : 0;
      const rz = rampZAt(rm, x, y);
      if (rz >= 0 && zNow >= rz - 28 && rz > best) best = rz;
      if (rm && rm.visionGrid && !rm._scene3dMetric) {
        const cell = visionCellAt(rm.visionGrid, x, y);
        const gz = cell === 3 ? 128 : (cell === 2 ? 64 : 0);
        if (gz > best && zNow >= gz - 22) best = gz;
      }
      return best;
    }

    function clampToWalkBounds(rm, obj, rad) {
      const wb = (rm && rm.visionMap && rm.visionMap.walkBounds) || (rm && rm.visionGrid && rm.visionGrid.walkBounds);
      if (!wb || !obj) return;
      const r = rad || 0;
      obj.x = clamp(obj.x, wb.minX + r, wb.maxX - r);
      obj.y = clamp(obj.y, wb.minY + r, wb.maxY - r);
    }

    function areDoorsOpen(rm) {
      if (!rm) return false;
      if (rm.cleared) return true;
      if (rm.type === content.ROOM_BOSS) return false;
      if (rm.type === content.ROOM_SHRINE && rm.shrineActive) return false;
      return true;
    }

    function inVisionDoorAperture(rm, objX, objY) {
      if (!rm || !rm.visionDoorBounds || !areDoorsOpen(rm) || !rm.visionMap || !rm.visionMap.walkBounds) return false;
      const wb = rm.visionMap.walkBounds;
      const vCx = (rm.visionMap.roomW || 1920) * 0.5;
      const vCy = (rm.visionMap.roomH || 1080) * 0.5;
      const dh = (content.DOOR_W || 188) * 0.5 - 12;
      if ((rm.doors & 1) && Math.abs(objX - vCx) < dh && objY <= wb.minY + 42) return true;
      if ((rm.doors & 4) && Math.abs(objX - vCx) < dh && objY >= wb.maxY - 42) return true;
      if ((rm.doors & 2) && Math.abs(objY - vCy) < dh && objX >= wb.maxX - 42) return true;
      if ((rm.doors & 8) && Math.abs(objY - vCy) < dh && objX <= wb.minX + 42) return true;
      return false;
    }

    function resolveVisionGridPush(rm, obj, z, rad) {
      if (!rm || !rm.visionGrid || !obj) return;
      const grid = rm.visionGrid;
      const cs = grid.cellSize;
      const r = rad || 22;
      const doorPass = inVisionDoorAperture(rm, obj.x, obj.y);
      if (!doorPass) clampToWalkBounds(rm, obj, r);
      const rz = rampZAt(rm, obj.x, obj.y);
      const effZ = rz >= 0 ? Math.max(z || 0, rz) : (z || 0);
      for (let pass = 0; pass < 2; pass += 1) {
        const gx0 = Math.max(0, Math.floor((obj.x - r) / cs));
        const gx1 = Math.min(grid.width - 1, Math.floor((obj.x + r) / cs));
        const gy0 = Math.max(0, Math.floor((obj.y - r) / cs));
        const gy1 = Math.min(grid.height - 1, Math.floor((obj.y + r) / cs));
        for (let mode = 0; mode < 2; mode += 1) {
          for (let gy = gy0; gy <= gy1; gy += 1) {
            for (let gx = gx0; gx <= gx1; gx += 1) {
              if (!isVisionCellBlocked(grid, gx, gy, effZ, rm)) continue;
              if (doorPass && inVisionDoorAperture(rm, gx * cs + cs * 0.5, gy * cs + cs * 0.5)) continue;
              const bx0 = gx * cs;
              const by0 = gy * cs;
              const bx1 = bx0 + cs;
              const by1 = by0 + cs;
              const faceAligned = (obj.x >= bx0 && obj.x <= bx1) || (obj.y >= by0 && obj.y <= by1);
              if (mode === 0 && !faceAligned) continue;
              if (mode === 1 && faceAligned) continue;
              const cx = clamp(obj.x, bx0, bx1);
              const cy = clamp(obj.y, by0, by1);
              const dx = obj.x - cx;
              const dy = obj.y - cy;
              const d2 = dx * dx + dy * dy;
              if (d2 >= r * r) continue;
              if (d2 < 0.01) {
                const dl = Math.abs(obj.x - bx0);
                const dr = Math.abs(bx1 - obj.x);
                const dt = Math.abs(obj.y - by0);
                const db = Math.abs(by1 - obj.y);
                const m = Math.min(dl, dr, dt, db);
                if (m === dl) obj.x = bx0 - r;
                else if (m === dr) obj.x = bx1 + r;
                else if (m === dt) obj.y = by0 - r;
                else obj.y = by1 + r;
              } else {
                const d = Math.sqrt(d2);
                obj.x = cx + (dx / d) * r;
                obj.y = cy + (dy / d) * r;
              }
            }
          }
        }
      }
      if (!inVisionDoorAperture(rm, obj.x, obj.y)) clampToWalkBounds(rm, obj, r);
    }

    function resolvePillarPush(rm, obj, rad) {
      if (!rm || !rm.pillars) return;
      for (const pl of rm.pillars) {
        const cx = clamp(obj.x, pl.x, pl.x + pl.w);
        const cy = clamp(obj.y, pl.y, pl.y + pl.h);
        const dx = obj.x - cx;
        const dy = obj.y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 < rad * rad) {
          if (d2 < 0.01) {
            const dl = Math.abs(obj.x - pl.x), dr = Math.abs(pl.x + pl.w - obj.x);
            const dt = Math.abs(obj.y - pl.y), db = Math.abs(pl.y + pl.h - obj.y);
            const m = Math.min(dl, dr, dt, db);
            if (m === dl) obj.x = pl.x - rad;
            else if (m === dr) obj.x = pl.x + pl.w + rad;
            else if (m === dt) obj.y = pl.y - rad;
            else obj.y = pl.y + pl.h + rad;
          } else {
            const d = Math.sqrt(d2);
            obj.x = cx + (dx / d) * rad;
            obj.y = cy + (dy / d) * rad;
          }
        }
      }
    }

    function resolvePlatformWalls(rm, obj, z, rad) {
      if (!rm || !rm.plats) return;
      const rz = rampZAt(rm, obj.x, obj.y);
      const effZ = rz >= 0 ? Math.max(z || 0, rz) : (z || 0);
      for (const pl of rm.plats) {
        if (pl.floating) continue;
        if (effZ + 20 >= pl.z) continue;
        const cx = clamp(obj.x, pl.x, pl.x + pl.w);
        const cy = clamp(obj.y, pl.y, pl.y + pl.h);
        const dx = obj.x - cx;
        const dy = obj.y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 < rad * rad) {
          if (d2 < 0.01) {
            const dl = Math.abs(obj.x - pl.x), dr = Math.abs(pl.x + pl.w - obj.x);
            const dt = Math.abs(obj.y - pl.y), db = Math.abs(pl.y + pl.h - obj.y);
            const m = Math.min(dl, dr, dt, db);
            if (m === dl) obj.x = pl.x - rad;
            else if (m === dr) obj.x = pl.x + pl.w + rad;
            else if (m === dt) obj.y = pl.y - rad;
            else obj.y = pl.y + pl.h + rad;
          } else {
            const d = Math.sqrt(d2);
            obj.x = cx + (dx / d) * rad;
            obj.y = cy + (dy / d) * rad;
          }
        }
      }
    }

    function clampBlinkToVision(rm, ox, oy, pt, curZ, rad) {
      if (!rm || !rm.visionGrid || !pt) return;
      const grid = rm.visionGrid;
      const r = rad || 24;
      clampToWalkBounds(rm, pt, r);
      const dx = pt.x - ox;
      const dy = pt.y - oy;
      const dist = Math.hypot(dx, dy);
      if (dist > 1) {
        const steps = Math.max(1, Math.ceil(dist / 8));
        let lastX = ox;
        let lastY = oy;
        for (let i = 1; i <= steps; i += 1) {
          const sx = ox + (dx * i) / steps;
          const sy = oy + (dy * i) / steps;
          if (visionCellAt(grid, sx, sy) === 0) {
            pt.x = lastX;
            pt.y = lastY;
            break;
          }
          lastX = sx;
          lastY = sy;
        }
      }
      const destCell = visionCellAt(grid, pt.x, pt.y);
      const destZ = destCell === 3 ? 128 : (destCell === 2 ? 64 : 0);
      resolvePillarPush(rm, pt, r);
      resolveVisionGridPush(rm, pt, Math.max(curZ || 0, destZ), r);
    }

    function pointInPillar(rm, x, y, pad) {
      if (rm && rm.pillars && rm.pillars.some((pl) => x > pl.x - pad && x < pl.x + pl.w + pad && y > pl.y - pad && y < pl.y + pl.h + pad)) {
        return true;
      }
      if (rm && rm.visionGrid && visionCellAt(rm.visionGrid, x, y) === 0) {
        return true;
      }
      return false;
    }

    function navBfsDir(wantPortalOnly = false) {
      const sx = g.roomX, sy = g.roomY, sz = g.roomZ || 0;
      const grid3d = g.rooms3d && g.rooms3d.length === GRID_LAYERS ? g.rooms3d : [g.rooms];
      const maxL = grid3d.length;
      const vis = Array.from({ length: maxL }, () => Array.from({ length: GRID_SZ }, () => new Array(GRID_SZ).fill(false)));
      vis[sz][sy][sx] = true;
      const q = [];
      const cur = grid3d[sz] && grid3d[sz][sy] && grid3d[sz][sy][sx];
      if (!cur) return -1;
      for (let d = 0; d < 4; d += 1) {
        if (!(cur.doors & (1 << d))) continue;
        const nx = sx + DX[d], ny = sy + DY[d];
        if (nx < 0 || nx >= GRID_SZ || ny < 0 || ny >= GRID_SZ || !grid3d[sz][ny][nx].exists) continue;
        vis[sz][ny][nx] = true;
        q.push({ x: nx, y: ny, z: sz, first: d });
      }
      if ((cur.doors & DOOR_UP) && sz + 1 < maxL && grid3d[sz + 1][sy][sx].exists) {
        vis[sz + 1][sy][sx] = true;
        q.push({ x: sx, y: sy, z: sz + 1, first: 4 });
      }
      if ((cur.doors & DOOR_DOWN) && sz - 1 >= 0 && grid3d[sz - 1][sy][sx].exists) {
        vis[sz - 1][sy][sx] = true;
        q.push({ x: sx, y: sy, z: sz - 1, first: 5 });
      }
      let fbBoss = -1, fbSeal = -1, fbAny = -1;
      const needSeals = (g.floorSealsBroken || 0) < (g.floorSealsRequired || 0);
      while (q.length > 0) {
        const { x, y, z, first } = q.shift();
        const rm = grid3d[z][y][x];
        if (rm.type === ROOM_BOSS && rm.cleared && g.floorNum < MAX_FLOORS) return first;
        if (!wantPortalOnly) {
          if (needSeals && rm.hasSeal && !rm.sealBroken) { if (fbSeal < 0) fbSeal = first; }
          if (rm.type === ROOM_BOSS && !rm.cleared && !needSeals) { if (fbBoss < 0) fbBoss = first; }
          if (!needSeals && rm.type === ROOM_TREASURE && !rm.rewardTaken) return first;
          if (!needSeals && rm.type === ROOM_COMBAT && !rm.cleared) return first;
          if (!rm.visited && fbAny < 0) fbAny = first;
        }
        for (let d = 0; d < 4; d += 1) {
          if (!(rm.doors & (1 << d))) continue;
          const nx = x + DX[d], ny = y + DY[d];
          if (nx < 0 || nx >= GRID_SZ || ny < 0 || ny >= GRID_SZ || !grid3d[z][ny][nx].exists || vis[z][ny][nx]) continue;
          vis[z][ny][nx] = true;
          q.push({ x: nx, y: ny, z, first });
        }
        if ((rm.doors & DOOR_UP) && z + 1 < maxL && grid3d[z + 1][y][x].exists && !vis[z + 1][y][x]) {
          vis[z + 1][y][x] = true;
          q.push({ x, y, z: z + 1, first });
        }
        if ((rm.doors & DOOR_DOWN) && z - 1 >= 0 && grid3d[z - 1][y][x].exists && !vis[z - 1][y][x]) {
          vis[z - 1][y][x] = true;
          q.push({ x, y, z: z - 1, first });
        }
      }
      if (fbSeal >= 0) return fbSeal;
      return fbBoss >= 0 ? fbBoss : fbAny;
    }

    function makePlat(x, y, w, h, z, extra) {
      const base = {
        x, y, w, h, z,
        baseX: x, baseY: y, baseZ: z,
        floating: false, thick: 26,
        moveAxis: null, moveAmp: 0, moveSpeed: 0, movePhase: 0,
        dx: 0, dy: 0, dz: 0,
        label: "",
      };
      if (extra) {
        for (const k in extra) {
          if (Object.prototype.hasOwnProperty.call(extra, k)) base[k] = extra[k];
        }
      }
      return base;
    }

    function makePad(x, y, z, r, power) {
      return { x, y, z: z || 0, r: r || 38, power: power || 690, bounceT: 0 };
    }

    function addCoinArc(rm, x0, y0, z0, x1, y1, z1, count, peakBoost) {
      const n = Math.max(1, count || 3);
      const peak = peakBoost || 52;
      for (let i = 0; i < n; i += 1) {
        const t = n === 1 ? 0.5 : (i + 1) / (n + 1);
        const arc = 4 * t * (1 - t) * peak;
        rm.skyCoins.push({
          x: x0 + (x1 - x0) * t,
          y: y0 + (y1 - y0) * t,
          z: z0 + (z1 - z0) * t + arc,
          taken: false,
          val: 0,
        });
      }
    }

    ctx.decodeVisionGrid = decodeVisionGrid;
    ctx.areDoorsOpen = areDoorsOpen;
    ctx.rampZAt = rampZAt;
    ctx.resolveVisionGridPush = resolveVisionGridPush;
    ctx.clampBlinkToVision = clampBlinkToVision;
    ctx.supportPlatformAt = supportPlatformAt;
    ctx.groundZAt = groundZAt;
    ctx.resolvePillarPush = resolvePillarPush;
    ctx.resolvePlatformWalls = resolvePlatformWalls;
    ctx.pointInPillar = pointInPillar;
    ctx.navBfsDir = navBfsDir;
    ctx.makePlat = makePlat;
    ctx.makePad = makePad;
    ctx.addCoinArc = addCoinArc;
  };
});
