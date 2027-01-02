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
    const STEP_UP_MAX = 28;

    function pushCircleOutOfBox(obj, bx0, by0, bx1, by1, rad) {
      const cx = clamp(obj.x, bx0, bx1);
      const cy = clamp(obj.y, by0, by1);
      const dx = obj.x - cx;
      const dy = obj.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= rad * rad) return false;
      if (d2 < 0.01) {
        const dl = Math.abs(obj.x - bx0), dr = Math.abs(bx1 - obj.x);
        const dt = Math.abs(obj.y - by0), db = Math.abs(by1 - obj.y);
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) obj.x = bx0 - rad;
        else if (m === dr) obj.x = bx1 + rad;
        else if (m === dt) obj.y = by0 - rad;
        else obj.y = by1 + rad;
      } else {
        const d = Math.sqrt(d2);
        obj.x = cx + (dx / d) * rad;
        obj.y = cy + (dy / d) * rad;
      }
      return true;
    }

    function singleRampZ(r, x, y, padLow, padHigh, padSide) {
      const dir = String(r.dir || "").toUpperCase();
      const isW = dir === "W" || dir === "WEST";
      const isE = dir === "E" || dir === "EAST";
      const isN = dir === "N" || dir === "NORTH";
      const isS = dir === "S" || dir === "SOUTH";
      const xMin = isE ? r.x - padLow : (isW ? r.x - padHigh : r.x - padSide);
      const xMax = isE ? r.x + r.w + padHigh : (isW ? r.x + r.w + padLow : r.x + r.w + padSide);
      const yMin = isS ? r.y - padLow : (isN ? r.y - padHigh : r.y - padSide);
      const yMax = isS ? r.y + r.h + padHigh : (isN ? r.y + r.h + padLow : r.y + r.h + padSide);
      if (x < xMin || x > xMax || y < yMin || y > yMax) return -1;
      let t = 0;
      if (isW) t = clamp((r.x + r.w - x) / Math.max(1, r.w), 0, 1);
      else if (isE) t = clamp((x - r.x) / Math.max(1, r.w), 0, 1);
      else if (isN) t = clamp((r.y + r.h - y) / Math.max(1, r.h), 0, 1);
      else if (isS) t = clamp((y - r.y) / Math.max(1, r.h), 0, 1);
      return r.z0 + t * (r.z1 - r.z0);
    }

    function isOnConnectedRamp(rm, x, y, z, pl) {
      if (!rm || !rm.ramps || !rm.ramps.length || !pl) return false;
      for (let i = 0; i < rm.ramps.length; i += 1) {
        const r = rm.ramps[i];
        if (!r || Math.abs(r.z1 - pl.z) > 14) continue;
        const touches = r.x + r.w + 14 >= pl.x && r.x - 14 <= pl.x + pl.w && r.y + r.h + 14 >= pl.y && r.y - 14 <= pl.y + pl.h;
        if (!touches) continue;
        const rz = singleRampZ(r, x, y, 10, 14, 14);
        if (rz >= 0 && z >= rz - STEP_UP_MAX && rz >= r.z1 - STEP_UP_MAX) return true;
      }
      return false;
    }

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
      if (cell === 0 || cell === 5) return true;
      if (rm && rm._scene3dMetric) {
        if (cell === 2 || cell === 3 || cell === 4) return false;
        return false;
      }
      const wx = gx * grid.cellSize + grid.cellSize * 0.5;
      const wy = gy * grid.cellSize + grid.cellSize * 0.5;
      if (cell === 2 || cell === 3) {
        const rz = rampZAt(rm, wx, wy);
        if (rz >= 0) return (effZ + STEP_UP_MAX) < rz;
      }
      if (cell === 2) {
        if (rm && Array.isArray(rm.plats)) {
          for (let pi = 0; pi < rm.plats.length; pi += 1) {
            const pl = rm.plats[pi];
            if (wx >= pl.x && wx <= pl.x + pl.w && wy >= pl.y && wy <= pl.y + pl.h) {
              if (isOnConnectedRamp(rm, wx, wy, effZ, pl)) return false;
              return (effZ + STEP_UP_MAX) < pl.z;
            }
          }
        }
        return (effZ + STEP_UP_MAX) < 64;
      }
      if (cell === 3) return (effZ + STEP_UP_MAX) < 128;
      return false;
    }

    function rampZAt(rm, x, y) {
      if (!rm || !rm.ramps || !rm.ramps.length) return -1;
      let best = -1;
      for (let i = 0; i < rm.ramps.length; i += 1) {
        const r = rm.ramps[i];
        if (!r) continue;
        const z = singleRampZ(r, x, y, 10, 14, 6);
        if (z > best) best = z;
      }
      return best;
    }

    function supportPlatformAt(rm, x, y, curZ) {
      let best = null;
      if (!rm || !rm.plats) return null;
      for (let i = 0; i < rm.plats.length; i += 1) {
        const pl = rm.plats[i];
        if (x >= pl.x - 6 && x <= pl.x + pl.w + 6 && y >= pl.y - 6 && y <= pl.y + pl.h + 6 && curZ >= pl.z - STEP_UP_MAX) {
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
      if (rz >= 0 && zNow >= rz - STEP_UP_MAX && rz > best) best = rz;
      if (rm && rm.visionGrid && !rm._scene3dMetric) {
        const cell = visionCellAt(rm.visionGrid, x, y);
        const gz = cell === 3 ? 128 : (cell === 2 ? 64 : 0);
        if (gz > best && zNow >= gz - STEP_UP_MAX) best = gz;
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
      if (rm._scene3dMetric) return;
      const rz = rampZAt(rm, obj.x, obj.y);
      const effZ = (rz >= 0 && (z || 0) >= rz - STEP_UP_MAX) ? Math.max(z || 0, rz) : (z || 0);
      for (let pass = 0; pass < 2; pass += 1) {
        const gx0 = Math.max(0, Math.floor((obj.x - r) / cs));
        const gx1 = Math.min(grid.width - 1, Math.floor((obj.x + r) / cs));
        const gy0 = Math.max(0, Math.floor((obj.y - r) / cs));
        const gy1 = Math.min(grid.height - 1, Math.floor((obj.y + r) / cs));
        for (let mode = 0; mode < 2; mode += 1) {
          for (let gy = gy0; gy <= gy1; gy += 1) {
            for (let gx = gx0; gx <= gx1; gx += 1) {
              if (!isVisionCellBlocked(grid, gx, gy, effZ, rm)) continue;
              const cxMid = gx * cs + cs * 0.5, cyMid = gy * cs + cs * 0.5;
              if (doorPass && inVisionDoorAperture(rm, cxMid, cyMid)) continue;
              if (grid.data[gy * grid.width + gx] === 2 && Array.isArray(rm.plats)) {
                let skipLedge = false;
                for (let pi = 0; pi < rm.plats.length; pi += 1) {
                  const pl = rm.plats[pi];
                  if (cxMid >= pl.x && cxMid <= pl.x + pl.w && cyMid >= pl.y && cyMid <= pl.y + pl.h && isOnConnectedRamp(rm, obj.x, obj.y, effZ, pl)) {
                    skipLedge = true; break;
                  }
                }
                if (skipLedge) continue;
              }
              const bx0 = gx * cs;
              const by0 = gy * cs;
              const bx1 = bx0 + cs;
              const by1 = by0 + cs;
              const faceAligned = (obj.x >= bx0 && obj.x <= bx1) || (obj.y >= by0 && obj.y <= by1);
              if (mode === 0 && !faceAligned) continue;
              if (mode === 1 && faceAligned) continue;
              pushCircleOutOfBox(obj, bx0, by0, bx1, by1, r);
            }
          }
        }
      }
      if (!inVisionDoorAperture(rm, obj.x, obj.y)) clampToWalkBounds(rm, obj, r);
    }

    function resolvePillarPush(rm, obj, rad) {
      if (!rm || !rm.pillars) return;
      for (const pl of rm.pillars) {
        pushCircleOutOfBox(obj, pl.x, pl.y, pl.x + pl.w, pl.y + pl.h, rad);
      }
    }

    function resolvePlatformWalls(rm, obj, z, rad) {
      if (!rm) return;
      const curZ = z || 0;
      if (rm.blinkGrates) {
        for (let gi = 0; gi < rm.blinkGrates.length; gi += 1) {
          const bg = rm.blinkGrates[gi];
          if (bg) pushCircleOutOfBox(obj, bg.x, bg.y, bg.x + bg.w, bg.y + bg.h, rad);
        }
      }
      if (rm.ramps) {
        for (let ri = 0; ri < rm.ramps.length; ri += 1) {
          const r = rm.ramps[ri];
          if (!r) continue;
          const cx = clamp(obj.x, r.x, r.x + r.w);
          const cy = clamp(obj.y, r.y, r.y + r.h);
          const edgeZ = singleRampZ(r, cx, cy, 0, 0, 0);
          if (edgeZ > curZ + STEP_UP_MAX) {
            pushCircleOutOfBox(obj, r.x, r.y, r.x + r.w, r.y + r.h, rad);
          }
        }
      }
      if (!rm.plats) return;
      const rz = rampZAt(rm, obj.x, obj.y);
      const effZ = (rz >= 0 && curZ >= rz - STEP_UP_MAX) ? Math.max(curZ, rz) : curZ;
      for (const pl of rm.plats) {
        if (pl.floating) continue;
        if (effZ + STEP_UP_MAX >= pl.z) continue;
        if (isOnConnectedRamp(rm, obj.x, obj.y, effZ, pl)) continue;
        pushCircleOutOfBox(obj, pl.x, pl.y, pl.x + pl.w, pl.y + pl.h, rad);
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
      // Never leave the player trapped inside a Blink Grate — nudge forward past it along blink vector
      const inGrate = (x, y) => {
        if (visionCellAt(grid, x, y) === 5) return true;
        if (rm.blinkGrates) {
          for (let gi = 0; gi < rm.blinkGrates.length; gi += 1) {
            const bg = rm.blinkGrates[gi];
            if (bg && x > bg.x - r && x < bg.x + bg.w + r && y > bg.y - r && y < bg.y + bg.h + r) return true;
          }
        }
        return false;
      };
      if (inGrate(pt.x, pt.y) && dist > 1) {
        const ux = dx / dist, uy = dy / dist;
        for (let step = 12; step <= 140; step += 12) {
          const tx = pt.x + ux * step, ty = pt.y + uy * step;
          if (visionCellAt(grid, tx, ty) === 0) break;
          if (!inGrate(tx, ty)) {
            pt.x = tx; pt.y = ty;
            break;
          }
        }
        clampToWalkBounds(rm, pt, r);
      }
      const destZ = rm._scene3dMetric
        ? groundZAt(rm, pt.x, pt.y, Math.max(curZ || 0, 128))
        : (visionCellAt(grid, pt.x, pt.y) === 3 ? 128 : (visionCellAt(grid, pt.x, pt.y) === 2 ? 64 : 0));
      const effZ = Math.max(curZ || 0, destZ);
      resolvePillarPush(rm, pt, r);
      resolvePlatformWalls(rm, pt, effZ, r);
      resolveVisionGridPush(rm, pt, effZ, r);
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
