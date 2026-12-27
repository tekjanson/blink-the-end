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
    function supportPlatformAt(rm, x, y, curZ) {
      let best = null;
      if (!rm || !rm.plats) return null;
      for (let i = 0; i < rm.plats.length; i += 1) {
        const pl = rm.plats[i];
        if (x >= pl.x - 6 && x <= pl.x + pl.w + 6 && y >= pl.y - 6 && y <= pl.y + pl.h + 6 && curZ >= pl.z - 18) {
          if (!best || pl.z > best.z) best = pl;
        }
      }
      return best;
    }

    function groundZAt(rm, x, y, curZ) {
      const pl = supportPlatformAt(rm, x, y, curZ);
      return pl ? pl.z : 0;
    }

    function resolvePillarPush(rm, obj, rad) {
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
      for (const pl of rm.plats) {
        if (pl.floating) continue;
        if (z + 20 >= pl.z) continue;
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

    const pointInPillar = (rm, x, y, pad) =>
      rm.pillars.some((pl) => x > pl.x - pad && x < pl.x + pl.w + pad && y > pl.y - pad && y < pl.y + pl.h + pad);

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

    ctx.supportPlatformAt = supportPlatformAt; ctx.groundZAt = groundZAt; ctx.resolvePillarPush = resolvePillarPush; ctx.resolvePlatformWalls = resolvePlatformWalls; ctx.pointInPillar = pointInPillar; ctx.navBfsDir = navBfsDir; ctx.makePlat = makePlat; ctx.makePad = makePad; ctx.addCoinArc = addCoinArc;
  };
});
