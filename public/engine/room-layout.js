(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.BlinkEngineModules = root.BlinkEngineModules || {};
    root.BlinkEngineModules.roomLayout = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  return function attach_roomLayout(ctx) {
    const { g, content, opts, director, paperMathMod, paperDirMod, PI, clamp, makeRng, compactInPlace, onSfx, onLoreUnlock, onCutsceneSeen, onProgressionChange } = ctx;
    const { ROOM_W, ROOM_H, WALL_T, GRID_LAYERS, DOOR_UP, DOOR_DOWN, ROOM_START, ROOM_COMBAT, ROOM_TREASURE, ROOM_SHRINE, ROOM_BOSS, ROOM_HEAL } = content;
    function decorateRoom3d(rm, floorNum, variant, customSeed) {
      rm.gaps = []; rm.plats = []; rm.pillars = []; rm.pads = []; rm.bookProps = [];
      rm.skyAnchors = []; rm.skyCoins = []; rm.skyCourseCleared = false;
      rm.stairUp = null; rm.stairDown = null;
      rm.lorePuzzle = { active: false, collected: false, x: 1320, y: 285, z: 168, relicId: -1 };

      // Room-local deterministic PRNG (never mutates main floor rng!)
      const rawSeed = typeof customSeed === "number"
        ? (customSeed >>> 0)
        : ((((g.runSeed || 1337) * 2654435761) ^ ((floorNum + 3) * 1597334677) ^ (((variant || 0) + 11) * 3812015801) ^ (((rm.layer || 0) + 5) * 974634777) ^ (((rm.type || 1) + 7) * 2246822519)) >>> 0) || 17;
      const rr = makeRng(rawSeed);
      const rf = (a, b) => a + rr() * (b - a);
      const ri = (n) => Math.floor(rr() * n);
      const pick = (arr) => arr[ri(arr.length)];
      const chance = (p) => rr() < p;

      const MIN_X = WALL_T + 84;
      const MAX_X = ROOM_W - WALL_T - 84;
      const MIN_Y = WALL_T + 84;
      const MAX_Y = ROOM_H - WALL_T - 84;

      const clampBox = (x, y, w, h) => ({
        x: clamp(Math.round(x), MIN_X, MAX_X - w),
        y: clamp(Math.round(y), MIN_Y, MAX_Y - h),
        w: Math.round(w),
        h: Math.round(h),
      });

      const solidBoxes = () => rm.plats.filter((p) => !p.floating).concat(rm.pillars);

      const blockedByDoorOrCenter = (x, y, w, h, keepCenter) => {
        const x1 = x + w, y1 = y + h;
        // Doorway corridors: N/S center lane and W/E center lane
        if (x < ROOM_W * 0.5 + 190 && x1 > ROOM_W * 0.5 - 190 && (y < WALL_T + 150 || y1 > ROOM_H - WALL_T - 150)) return true;
        if (y < ROOM_H * 0.5 + 165 && y1 > ROOM_H * 0.5 - 165 && (x < WALL_T + 160 || x1 > ROOM_W - WALL_T - 160)) return true;
        if (keepCenter) {
          const cx = x + w * 0.5, cy = y + h * 0.5;
          if (Math.abs(cx - ROOM_W * 0.5) < (w * 0.5 + 195) && Math.abs(cy - ROOM_H * 0.5) < (h * 0.5 + 145)) return true;
        }
        return false;
      };

      const overlapsBoxes = (x, y, w, h, boxes, pad) => {
        const p = pad == null ? 44 : pad;
        for (let i = 0; i < boxes.length; i += 1) {
          const b = boxes[i];
          if (x - p < b.x + b.w && x + w + p > b.x && y - p < b.y + b.h && y + h + p > b.y) return true;
        }
        return false;
      };

      const addAnchorSafe = (x, y, z, nextX, nextY, nextZ, minDist) => {
        const ax = Math.round(clamp(x, MIN_X + 20, MAX_X - 20));
        const ay = Math.round(clamp(y, MIN_Y + 20, MAX_Y - 20));
        const az = Math.round(clamp(z, 108, 266));
        const md = minDist == null ? 185 : minDist;
        for (let i = 0; i < rm.skyAnchors.length; i += 1) {
          if (Math.hypot(rm.skyAnchors[i].x - ax, rm.skyAnchors[i].y - ay) < md) return false;
        }
        rm.skyAnchors.push({
          x: ax, y: ay, z: az, r: 34, cooldown: 0,
          nextX: Math.round(clamp(nextX != null ? nextX : ax, MIN_X, MAX_X)),
          nextY: Math.round(clamp(nextY != null ? nextY : ay, MIN_Y, MAX_Y)),
          nextZ: Math.round(clamp(nextZ != null ? nextZ : az, 0, 276)),
        });
        return true;
      };

      const biomeForFloor = (content.BIOMES && content.BIOMES[Math.max(0, Math.min(content.BIOMES.length - 1, (floorNum || 1) - 1))]) || null;
      const isOutdoorFloor = Boolean(biomeForFloor && biomeForFloor.environment === "outdoor");
      const addRandomPillars = (targetCount, keepCenter) => {
        let added = 0;
        for (let attempt = 0; attempt < 90 && added < targetCount; attempt += 1) {
          const pw = Math.round(rf(64, isOutdoorFloor ? 94 : 86));
          const ph = Math.round(rf(64, isOutdoorFloor ? 78 : 86));
          const px = Math.round(rf(MIN_X + 70, MAX_X - pw - 70));
          const py = Math.round(rf(MIN_Y + 60, MAX_Y - ph - 60));
          if (blockedByDoorOrCenter(px, py, pw, ph, keepCenter)) continue;
          if (overlapsBoxes(px, py, pw, ph, solidBoxes(), 64)) continue;
          // Row 59: Outdoor floors use low brick planters/bollards; indoor floors use full structural columns
          const colH = isOutdoorFloor ? Math.round(rf(58, 72)) : Math.round(rf(108, 134));
          rm.pillars.push({ x: px, y: py, w: pw, h: ph, height: colH, style: biomeForFloor ? biomeForFloor.obstacleStyle : "" });
          added += 1;
        }
      };

      const findOpenFloorSpot = (prefX, prefY, r, keepCenter) => {
        const candidates = [[prefX, prefY]];
        for (let i = 0; i < 40; i += 1) {
          candidates.push([rf(MIN_X + 80, MAX_X - 80), rf(MIN_Y + 80, MAX_Y - 80)]);
        }
        for (let i = 0; i < candidates.length; i += 1) {
          const [cx, cy] = candidates[i];
          const x = cx - r, y = cy - r, s = r * 2;
          if (x < MIN_X || y < MIN_Y || x + s > MAX_X || y + s > MAX_Y) continue;
          if (blockedByDoorOrCenter(x, y, s, s, keepCenter)) continue;
          if (overlapsBoxes(x, y, s, s, solidBoxes(), 42)) continue;
          return { x: Math.round(cx), y: Math.round(cy) };
        }
        return { x: Math.round(clamp(prefX, MIN_X + 40, MAX_X - 40)), y: Math.round(clamp(prefY, MIN_Y + 40, MAX_Y - 40)) };
      };

      const buildSteppedCourse = (archetype, optsC) => {
        const optionsC = optsC || {};
        const flipX = typeof optionsC.flipX === "boolean" ? optionsC.flipX : chance(0.5);
        const zLevels = [
          Math.round(rf(58, 68)),
          Math.round(rf(128, 142)),
          Math.round(rf(194, 210)),
          Math.round(rf(254, 270)),
        ];
        const tierCount = optionsC.tiers || 4;
        let pts;
        if (archetype === "SOUTH_TERRACE") {
          const baseY = ROOM_H - 285;
          pts = [
            [330 + rf(-45, 45), baseY + rf(-55, 25)],
            [700 + rf(-55, 55), baseY + rf(-85, 15)],
            [1110 + rf(-55, 55), baseY + rf(-75, 20)],
            [1510 + rf(-65, 50), baseY + rf(-60, 20)],
          ];
        } else if (archetype === "DIAGONAL_NW_SE") {
          pts = [
            [320 + rf(-40, 50), 260 + rf(-30, 55)],
            [740 + rf(-60, 60), 420 + rf(-55, 55)],
            [1160 + rf(-60, 60), 615 + rf(-55, 55)],
            [1560 + rf(-70, 50), 795 + rf(-55, 35)],
          ];
        } else if (archetype === "DIAGONAL_NE_SW") {
          pts = [
            [1560 + rf(-50, 45), 260 + rf(-30, 55)],
            [1150 + rf(-60, 60), 430 + rf(-55, 55)],
            [740 + rf(-60, 60), 625 + rf(-55, 55)],
            [350 + rf(-40, 60), 805 + rf(-55, 35)],
          ];
        } else if (archetype === "CENTER_TOWER") {
          const sideY = rf(255, 340);
          pts = [
            [340 + rf(-45, 50), sideY + (chance(0.5) ? 0 : 410)],
            [680 + rf(-50, 50), 420 + rf(-70, 70)],
            [1020 + rf(-85, 85), 425 + rf(-80, 75)],
            [1020 + rf(-95, 95), 270 + rf(-40, 55)],
          ];
        } else if (archetype === "PERIMETER_GALLERY") {
          const rightSide = flipX;
          const xEdge = rightSide ? (ROOM_W - 350) : 330;
          const xTurn = rightSide ? 1180 : 860;
          const xEnd = rightSide ? 760 : 1280;
          pts = [
            [xEdge + rf(-35, 35), 760 + rf(-55, 40)],
            [xEdge + rf(-40, 40), 445 + rf(-55, 55)],
            [xTurn + rf(-60, 60), 255 + rf(-35, 45)],
            [xEnd + rf(-70, 70), 245 + rf(-35, 45)],
          ];
        } else {
          // NORTH_ARC
          pts = [
            [340 + rf(-45, 45), 255 + rf(-35, 45)],
            [725 + rf(-55, 55), 255 + rf(-35, 55)],
            [1125 + rf(-55, 55), 250 + rf(-35, 55)],
            [1515 + rf(-65, 55), 250 + rf(-35, 50)],
          ];
        }
        if (flipX && archetype !== "DIAGONAL_NW_SE" && archetype !== "DIAGONAL_NE_SW" && archetype !== "PERIMETER_GALLERY") {
          pts = pts.map(([px, py]) => [ROOM_W - px, py]);
        }

        const tiers = [];
        for (let i = 0; i < tierCount; i += 1) {
          const isSolid = i === 0;
          const w = Math.round(isSolid ? rf(230, 290) : (i === tierCount - 1 ? rf(240, 300) : rf(205, 255)));
          const h = Math.round(isSolid ? rf(125, 160) : (i === tierCount - 1 ? rf(122, 154) : rf(104, 130)));
          let box = clampBox(pts[i][0] - w * 0.5, pts[i][1] - h * 0.5, w, h);
          if (isSolid && blockedByDoorOrCenter(box.x, box.y, box.w, box.h, true)) {
            box.x = box.x + box.w * 0.5 < ROOM_W * 0.5 ? MIN_X + 40 : MAX_X - box.w - 40;
            box.y = box.y + box.h * 0.5 < ROOM_H * 0.5 ? MIN_Y + 40 : MAX_Y - box.h - 40;
          }
          const extra = {
            floating: !isSolid,
            thick: i === tierCount - 1 ? 28 : 26,
            label: isSolid ? "" : (i === tierCount - 1 ? (optionsC.summitLabel || "SKY DECK") : "SKY STEP"),
          };
          const mustMoveX = Boolean(optionsC.requireMoveX && i === 2);
          const mustStatic = Boolean(optionsC.requireStaticFloat && i === 1);
          if (!isSolid && !mustStatic && (mustMoveX || (i < tierCount - 1 && chance(0.55)))) {
            const rollAxis = mustMoveX ? "x" : pick(["x", "x", "y", "z"]);
            if (rollAxis === "x") {
              const roomLeft = box.x - MIN_X;
              const roomRight = MAX_X - (box.x + box.w);
              const maxAmp = Math.min(62, Math.floor(Math.min(roomLeft, roomRight) - 16));
              if (maxAmp >= 24) {
                extra.moveAxis = "x";
                extra.moveAmp = Math.round(rf(24, maxAmp));
                extra.moveSpeed = Number(rf(1.15, 1.65).toFixed(2));
                extra.movePhase = mustMoveX ? 0 : Number(rf(0, 6.28).toFixed(2));
                extra.label = "2D BRIDGE";
              }
            } else if (rollAxis === "y") {
              const roomUp = box.y - MIN_Y;
              const roomDown = MAX_Y - (box.y + box.h);
              const maxAmp = Math.min(54, Math.floor(Math.min(roomUp, roomDown) - 16));
              if (maxAmp >= 22) {
                extra.moveAxis = "y";
                extra.moveAmp = Math.round(rf(22, maxAmp));
                extra.moveSpeed = Number(rf(1.1, 1.55).toFixed(2));
                extra.movePhase = Number(rf(0, 6.28).toFixed(2));
                extra.label = "SHUTTLE";
              }
            } else {
              extra.moveAxis = "z";
              extra.moveAmp = Math.round(rf(18, 28));
              extra.moveSpeed = Number(rf(1.15, 1.5).toFixed(2));
              extra.movePhase = Number(rf(0, 6.28).toFixed(2));
              extra.label = "ELEVATOR";
            }
          }
          const plat = ctx.makePlat(box.x, box.y, box.w, box.h, zLevels[i], extra);
          rm.plats.push(plat);
          tiers.push(plat);
        }

        // Ground spring pad beside Tier 0 bastion (facing away from wall)
        const p0 = tiers[0];
        const p0cx = p0.x + p0.w * 0.5, p0cy = p0.y + p0.h * 0.5;
        const padX = p0cx < ROOM_W * 0.5 ? Math.max(MIN_X + 10, p0.x - 52) : Math.min(MAX_X - 10, p0.x + p0.w + 52);
        rm.pads.push(ctx.makePad(Math.round(padX), Math.round(p0cy), 0, 38, 690));

        if (optionsC.elevatedPad && tiers.length >= 2) {
          rm.pads.push(ctx.makePad(Math.round(p0.x + p0.w - 44), Math.round(p0cy), p0.z, 34, 650));
        }

        // Bridge Jump Crystals & Golden Sky-Coin Arcs between consecutive tiers
        for (let i = 0; i < tiers.length - 1; i += 1) {
          const a = tiers[i], b = tiers[i + 1];
          const ax = a.x + a.w * 0.5, ay = a.y + a.h * 0.5;
          const bx = b.x + b.w * 0.5, by = b.y + b.h * 0.5;
          ctx.addCoinArc(rm, ax, ay, a.z + 12, bx, by, b.z + 12, i === 1 ? 3 : 2, Math.round(rf(46, 58)));
          if (i >= 1) {
            const mx = ax + (bx - ax) * 0.5;
            const my = ay + (by - ay) * 0.5;
            addAnchorSafe(mx, my, b.z - 8, bx, by, b.z, optionsC.minCrystalDist || 175);
          }
        }
        return tiers;
      };

      const applyStairs = () => {
        if (rm.doors & DOOR_UP) {
          let summit = null;
          for (let i = 0; i < rm.plats.length; i += 1) {
            const p = rm.plats[i];
            if (!summit || p.z > summit.z) summit = p;
          }
          if (!summit || summit.z < 180) {
            const extTiers = buildSteppedCourse(pick(["NORTH_ARC", "SOUTH_TERRACE", "DIAGONAL_NW_SE", "DIAGONAL_NE_SW"]), { tiers: 3, summitLabel: "STAIR DECK" });
            summit = extTiers[extTiers.length - 1];
          }
          rm.stairUp = {
            x: Math.round(summit.x + summit.w * 0.5),
            y: Math.round(summit.y + summit.h * 0.48),
            z: summit.z,
            targetZ: Math.min(GRID_LAYERS - 1, (rm.layer || 0) + 1),
          };
        }
        if (rm.doors & DOOR_DOWN) {
          const spot = findOpenFloorSpot(rf(340, 560), ROOM_H - 145, 56, true);
          rm.stairDown = { x: spot.x, y: spot.y, z: 0, targetZ: Math.max(0, (rm.layer || 0) - 1) };
        }
      };

      const allowGlide = ctx.hasMechanic("glide");
      const allowSky = ctx.hasMechanic("skyBlink");

      if (!allowGlide) {
        // Level 0 (Floor 1 Core Grind): clean open arena, 1-2 low hoppable ledges, zero gaps/crystals/coins
        if (rm.type === ROOM_START) {
          rm.layoutArchetype = "CORE_COURTYARD";
          rm.plats.push(ctx.makePlat(Math.round(ROOM_W * 0.5 - 140), Math.round(rf(220, 265)), 280, 128, 56));
          addRandomPillars(2, true);
        } else if (rm.type === ROOM_TREASURE) {
          rm.layoutArchetype = "CORE_VAULT";
          rm.plats.push(ctx.makePlat(Math.round(ROOM_W * 0.5 - 150), Math.round(rf(215, 255)), 300, 124, 60));
          rm.pads.push(ctx.makePad(Math.round(ROOM_W * 0.5 - 210), 275, 0, 36, 540));
          addRandomPillars(2, true);
        } else if (rm.type === ROOM_BOSS) {
          rm.layoutArchetype = "CORE_BOSS";
          rm.plats.push(ctx.makePlat(260, 250, 270, 165, 58));
          rm.plats.push(ctx.makePlat(ROOM_W - 530, 250, 270, 165, 58));
          addRandomPillars(2, true);
        } else if (rm.type === ROOM_COMBAT || rm.type === ROOM_SHRINE) {
          rm.layoutArchetype = "CORE_ARENA";
          const pCnt = chance(0.5) ? 1 : 2;
          for (let pi = 0; pi < pCnt; pi += 1) {
            const w = Math.round(rf(230, 280)), h = Math.round(rf(125, 155));
            const px = pi === 0 ? Math.round(rf(240, 420)) : Math.round(ROOM_W - rf(520, 680));
            const py = Math.round(pi === 0 ? rf(230, 330) : (ROOM_H - rf(380, 460)));
            const bx = clampBox(px, py, w, h);
            if (!blockedByDoorOrCenter(bx.x, bx.y, bx.w, bx.h, true) && !overlapsBoxes(bx.x, bx.y, bx.w, bx.h, solidBoxes(), 60)) {
              rm.plats.push(ctx.makePlat(bx.x, bx.y, bx.w, bx.h, Math.round(rf(54, 64))));
            }
          }
          addRandomPillars(2 + ri(2), true);
        }
        return;
      }

      if (allowGlide && !allowSky) {
        // Level 1 (Floor 2 Glide Grind): elevated gliding platforms, spring pads, coin arcs, void chasms, NO crystals yet
        const buildGlideCourse = (arch, tiers) => {
          const zL = [60, 122, 176];
          const tOut = [];
          const flipX = chance(0.5);
          const pts = arch === "SOUTH_TERRACE"
            ? [[360, ROOM_H - 290], [880, ROOM_H - 295], [1420, ROOM_H - 290]]
            : [[360, 270], [880, 260], [1420, 265]];
          const ord = flipX ? pts.map(([px, py]) => [ROOM_W - px, py]) : pts;
          for (let i = 0; i < Math.min(tiers || 3, ord.length); i += 1) {
            const isSolid = i === 0;
            const w = Math.round(isSolid ? 255 : 230);
            const h = Math.round(isSolid ? 140 : 118);
            const bx = clampBox(ord[i][0] - w * 0.5, ord[i][1] - h * 0.5, w, h);
            const extra = { floating: !isSolid, thick: 26, label: isSolid ? "" : (i === 1 ? "GLIDE BRIDGE" : "GLIDE DECK") };
            if (!isSolid && i === 1) {
              extra.moveAxis = "x"; extra.moveAmp = 42; extra.moveSpeed = 1.25; extra.movePhase = 0;
            }
            const pl = ctx.makePlat(bx.x, bx.y, bx.w, bx.h, zL[i], extra);
            rm.plats.push(pl); tOut.push(pl);
          }
          const p0 = tOut[0];
          const padX = (p0.x + p0.w * 0.5) < ROOM_W * 0.5 ? Math.max(MIN_X + 10, p0.x - 52) : Math.min(MAX_X - 10, p0.x + p0.w + 52);
          rm.pads.push(ctx.makePad(Math.round(padX), Math.round(p0.y + p0.h * 0.5), 0, 38, 680));
          for (let i = 0; i < tOut.length - 1; i += 1) {
            const a = tOut[i], b = tOut[i + 1];
            ctx.addCoinArc(rm, a.x + a.w * 0.5, a.y + a.h * 0.5, a.z + 14, b.x + b.w * 0.5, b.y + b.h * 0.5, b.z + 14, 3, 52);
          }
          return tOut;
        };
        if (rm.type === ROOM_START) {
          rm.layoutArchetype = "GLIDE_START";
          buildGlideCourse("NORTH_ARC", 3);
          addRandomPillars(2, true);
        } else if (rm.type === ROOM_TREASURE) {
          rm.layoutArchetype = "GLIDE_TREASURE";
          const gt = buildGlideCourse(pick(["NORTH_ARC", "SOUTH_TERRACE"]), 3);
          const p0 = gt[0];
          rm.pads.push(ctx.makePad(Math.round(p0.x + p0.w - 42), Math.round(p0.y + p0.h * 0.5), p0.z, 34, 650));
          addRandomPillars(2, true);
        } else if (rm.type === ROOM_BOSS) {
          rm.layoutArchetype = "GLIDE_BOSS";
          rm.plats.push(ctx.makePlat(240, 225, 290, 180, 62));
          rm.plats.push(ctx.makePlat(ROOM_W - 530, 225, 290, 180, 62));
          rm.plats.push(ctx.makePlat(240, ROOM_H - 365, 290, 165, 60));
          rm.plats.push(ctx.makePlat(ROOM_W - 530, ROOM_H - 365, 290, 165, 60));
          rm.plats.push(ctx.makePlat(Math.round(ROOM_W * 0.5 - 240), 205, 480, 110, 138, { floating: true, thick: 26, label: "GLIDE BRIDGE" }));
          rm.pads = [
            ctx.makePad(175, 315, 0, 38, 690),
            ctx.makePad(ROOM_W - 175, 315, 0, 38, 690),
            ctx.makePad(175, ROOM_H - 275, 0, 38, 690),
            ctx.makePad(ROOM_W - 175, ROOM_H - 275, 0, 38, 690),
          ];
          addRandomPillars(2, true);
        } else if (rm.type === ROOM_COMBAT || rm.type === ROOM_SHRINE) {
          const arch = pick(["NORTH_ARC", "SOUTH_TERRACE"]);
          rm.layoutArchetype = "GLIDE_" + arch;
          buildGlideCourse(arch, 3);
          for (const side of [-1, 1]) {
            const gw = Math.round(rf(122, 150)), gh = Math.round(rf(200, 250));
            const gx = side < 0 ? Math.round(rf(420, 520)) : Math.round(ROOM_W - rf(560, 660));
            const gy = Math.round(rf(395, 455));
            if (!blockedByDoorOrCenter(gx, gy, gw, gh, true) && !overlapsBoxes(gx, gy, gw, gh, solidBoxes(), 36)) {
              rm.gaps.push({ x: gx, y: gy, w: gw, h: gh });
            }
          }
          addRandomPillars(2 + ri(2), true);
        }
        return;
      }

      if (rm.type === ROOM_START) {
        const arch = pick(["NORTH_ARC", "DIAGONAL_NW_SE", "DIAGONAL_NE_SW"]);
        rm.layoutArchetype = arch;
        const startTiers = buildSteppedCourse(arch, {
          tiers: 4,
          requireStaticFloat: true,
          requireMoveX: true,
          summitLabel: "SKY DECK",
          minCrystalDist: 225,
        });
        // Guarantee rm.skyAnchors[0] has clean open approach space on its West side (x >= 400)
        if (rm.skyAnchors.length > 0 && rm.skyAnchors[0].x < 420) {
          const s0 = startTiers[1] || startTiers[0];
          rm.skyAnchors[0].x = Math.round(Math.max(460, s0.x + s0.w * 0.5));
        }
        // Two randomized lower combat-practice Jump Crystals flanking open floor (never blocking neutral South ray at x=900)
        addAnchorSafe(rf(500, 680), rf(680, 770), Math.round(rf(112, 128)), 1020, 640, 124, 210);
        addAnchorSafe(rf(1300, 1520), rf(680, 770), Math.round(rf(112, 128)), 1020, 640, 124, 210);
        applyStairs();
        return;
      }

      if (rm.type === ROOM_HEAL) {
        rm.layoutArchetype = "SANCTUARY_ALTAR";
        rm.plats = [];
        rm.gaps = [];
        rm.pads = [];
        rm.skyAnchors = [];
        rm.skyCoins = [];
        const healH = isOutdoorFloor ? 66 : 120;
        const healStyle = biomeForFloor ? biomeForFloor.obstacleStyle : "";
        rm.pillars = [
          { x: 486, y: ROOM_H * 0.5 - 34, w: 68, h: 68, height: healH, style: healStyle },
          { x: ROOM_W - 554, y: ROOM_H * 0.5 - 34, w: 68, h: 68, height: healH, style: healStyle },
        ];
        applyStairs();
        return;
      }

      if (rm.type === ROOM_TREASURE) {
        const arch = pick(["NORTH_ARC", "SOUTH_TERRACE", "DIAGONAL_NW_SE", "DIAGONAL_NE_SW", "CENTER_TOWER", "PERIMETER_GALLERY"]);
        rm.layoutArchetype = arch;
        const tTiers = buildSteppedCourse(arch, {
          tiers: 4,
          elevatedPad: true,
          requireMoveX: true,
          summitLabel: "SUMMIT",
          minCrystalDist: 195,
        });
        const summit = tTiers[tTiers.length - 1];
        rm.lorePuzzle = {
          active: true, collected: false,
          x: Math.round(summit.x + summit.w * 0.5),
          y: Math.round(summit.y + summit.h * 0.5),
          z: summit.z,
          relicId: -1,
        };
        applyStairs();
        return;
      }

      if (rm.type === ROOM_BOSS) {
        const bossArch = pick(["FOUR_BASTION", "TWIN_CATWALK", "CRESCENT_FORTRESS"]);
        rm.layoutArchetype = bossArch;
        if (bossArch === "TWIN_CATWALK") {
          const b1 = clampBox(rf(230, 300), rf(230, 310), rf(260, 330), rf(165, 200));
          const b2 = clampBox(ROOM_W - rf(540, 600), rf(230, 310), rf(260, 330), rf(165, 200));
          rm.plats.push(ctx.makePlat(b1.x, b1.y, b1.w, b1.h, Math.round(rf(58, 66))));
          rm.plats.push(ctx.makePlat(b2.x, b2.y, b2.w, b2.h, Math.round(rf(58, 66))));
          rm.plats.push(ctx.makePlat(Math.round(rf(680, 780)), Math.round(rf(185, 225)), Math.round(rf(460, 560)), 108, Math.round(rf(136, 152)), { floating: true, moveAxis: chance(0.55) ? "x" : null, moveAmp: 46, moveSpeed: 1.25, label: "SKY BRIDGE" }));
          rm.plats.push(ctx.makePlat(Math.round(rf(680, 780)), ROOM_H - Math.round(rf(295, 335)), Math.round(rf(460, 560)), 108, Math.round(rf(128, 144)), { floating: true, label: "SOUTH DECK" }));
        } else if (bossArch === "CRESCENT_FORTRESS") {
          const off = Math.round(rf(-35, 35));
          rm.plats.push(ctx.makePlat(240 + off, 230, Math.round(rf(280, 340)), Math.round(rf(170, 205)), 62));
          rm.plats.push(ctx.makePlat(ROOM_W - 560 - off, 230, Math.round(rf(280, 340)), Math.round(rf(170, 205)), 62));
          rm.plats.push(ctx.makePlat(Math.round(rf(720, 810)), Math.round(rf(190, 230)), Math.round(rf(440, 520)), 112, 146, { floating: true, label: "HIGH ARCH" }));
          rm.plats.push(ctx.makePlat(Math.round(rf(250, 330)), ROOM_H - 350, Math.round(rf(280, 340)), 165, 60));
          rm.plats.push(ctx.makePlat(ROOM_W - Math.round(rf(580, 640)), ROOM_H - 350, Math.round(rf(280, 340)), 165, 60));
        } else {
          // FOUR_BASTION (jittered sizes & heights)
          const jx = Math.round(rf(-35, 35)), jy = Math.round(rf(-25, 25));
          rm.plats.push(ctx.makePlat(240 + jx, 220 + jy, Math.round(rf(270, 335)), Math.round(rf(175, 210)), Math.round(rf(56, 68))));
          rm.plats.push(ctx.makePlat(ROOM_W - 560 - jx, 220 - jy, Math.round(rf(270, 335)), Math.round(rf(175, 210)), Math.round(rf(56, 68))));
          rm.plats.push(ctx.makePlat(240 - jx, ROOM_H - 360 + jy, Math.round(rf(270, 335)), Math.round(rf(165, 195)), Math.round(rf(54, 66))));
          rm.plats.push(ctx.makePlat(ROOM_W - 560 + jx, ROOM_H - 360 - jy, Math.round(rf(270, 335)), Math.round(rf(165, 195)), Math.round(rf(54, 66))));
          rm.plats.push(ctx.makePlat(Math.round(rf(740, 800)), Math.round(rf(188, 225)), Math.round(rf(460, 540)), 112, Math.round(rf(136, 152)), { floating: true, thick: 26, label: "SKY BRIDGE" }));
        }
        rm.pads = [
          ctx.makePad(175, Math.round(rf(295, 345)), 0, 38, 690),
          ctx.makePad(ROOM_W - 175, Math.round(rf(295, 345)), 0, 38, 690),
          ctx.makePad(175, ROOM_H - Math.round(rf(250, 295)), 0, 38, 690),
          ctx.makePad(ROOM_W - 175, ROOM_H - Math.round(rf(250, 295)), 0, 38, 690),
        ];
        // Randomized quadrant-covering boss Jump Crystals (5–6 crystals)
        addAnchorSafe(rf(540, 680), rf(230, 300), rf(126, 146), 1020, 250, 142, 190);
        addAnchorSafe(ROOM_W - rf(540, 680), rf(230, 300), rf(126, 146), 1020, 250, 142, 190);
        addAnchorSafe(ROOM_W * 0.5 + rf(-85, 85), rf(450, 550), rf(136, 158), 1020, 250, 142, 190);
        addAnchorSafe(rf(450, 610), ROOM_H - rf(300, 390), rf(118, 136), 1020, 510, 144, 190);
        addAnchorSafe(ROOM_W - rf(450, 610), ROOM_H - rf(300, 390), rf(118, 136), 1020, 510, 144, 190);
        addRandomPillars(chance(0.5) ? 2 : 3, true);
        applyStairs();
        return;
      }

      if (rm.type !== ROOM_COMBAT && rm.type !== ROOM_SHRINE) {
        applyStairs();
        return;
      }

      // === Procedural Combat & Shrine Rooms (6 distinct spatial archetypes) ===
      const combatArch = pick(["NORTH_ARC", "SOUTH_TERRACE", "DIAGONAL_NW_SE", "DIAGONAL_NE_SW", "CENTER_TOWER", "PERIMETER_GALLERY"]);
      rm.layoutArchetype = combatArch;
      const tierCnt = (rm.doors & DOOR_UP) ? 4 : pick([3, 4, 4]);
      buildSteppedCourse(combatArch, { tiers: tierCnt, minCrystalDist: 175 });

      // Optional 2nd flanking solid bastion in opposite corner for rich tactical cover & verticality
      if (chance(0.8)) {
        const p0 = rm.plats[0];
        const oppX = p0.x + p0.w * 0.5 < ROOM_W * 0.5 ? (ROOM_W - rf(540, 620)) : rf(220, 310);
        const oppY = p0.y + p0.h * 0.5 < ROOM_H * 0.5 ? (ROOM_H - rf(360, 440)) : rf(200, 260);
        const b2 = clampBox(oppX, oppY, rf(240, 320), rf(150, 195));
        if (!blockedByDoorOrCenter(b2.x, b2.y, b2.w, b2.h, true) && !overlapsBoxes(b2.x, b2.y, b2.w, b2.h, solidBoxes(), 72)) {
          rm.plats.push(ctx.makePlat(b2.x, b2.y, b2.w, b2.h, Math.round(rf(58, 68))));
          const b2PadX = b2.x + b2.w * 0.5 < ROOM_W * 0.5 ? Math.min(MAX_X - 10, b2.x + b2.w + 48) : Math.max(MIN_X + 10, b2.x - 48);
          rm.pads.push(ctx.makePad(Math.round(b2PadX), Math.round(b2.y + b2.h * 0.5), 0, 36, 690));
        }
      }

      // Optional void gaps on Sky-Bridge floors (never blocking doors/center/solid bastions)
      if ((floorNum === 2 || floorNum === 6) && chance(0.55)) {
        for (const side of [-1, 1]) {
          const gw = Math.round(rf(120, 148)), gh = Math.round(rf(200, 260));
          const gx = side < 0 ? Math.round(rf(420, 520)) : Math.round(ROOM_W - rf(560, 660));
          const gy = Math.round(rf(380, 450));
          if (!blockedByDoorOrCenter(gx, gy, gw, gh, true) && !overlapsBoxes(gx, gy, gw, gh, solidBoxes(), 36)) {
            rm.gaps.push({ x: gx, y: gy, w: gw, h: gh });
          }
        }
      }

      // Randomized cover pillars (2–4 per room, strictly non-overlapping & clear of doors)
      addRandomPillars(2 + ri(3), true);

      // Quadrant + Center Jump Crystal Constellation (6–8 crystals total, <=420px worst quadrant dist)
      const quadTargets = [
        [rf(400, 560), rf(370, 500), rf(116, 134)],
        [ROOM_W - rf(400, 560), rf(370, 500), rf(118, 138)],
        [ROOM_W * 0.5 + rf(-95, 95), rf(520, 635), rf(136, 156)],
        [rf(420, 610), ROOM_H - rf(265, 365), rf(114, 130)],
        [ROOM_W - rf(420, 610), ROOM_H - rf(265, 365), rf(116, 132)],
      ];
      for (let qi = 0; qi < quadTargets.length; qi += 1) {
        const [qx, qy, qz] = quadTargets[qi];
        addAnchorSafe(qx, qy, qz, ROOM_W * 0.5, 570, 142, 165);
      }
      // Guarantee at least 6 crystals per combat/shrine room even if one overlapped
      for (let fill = 0; fill < 24 && rm.skyAnchors.length < 6; fill += 1) {
        addAnchorSafe(rf(360, ROOM_W - 360), rf(250, ROOM_H - 250), rf(114, 150), ROOM_W * 0.5, 570, 140, 130);
      }

      // Place canonical required book world-building props for this floor
      const bpMod = (typeof globalThis !== "undefined" && globalThis.BlinkBookProps) || (typeof require === "function" ? (() => { try { return require("./book-props-catalog"); } catch (e) { return null; } })() : null);
      if (bpMod && bpMod.getRequiredPropsForFloor) {
        const reqs = bpMod.getRequiredPropsForFloor(floorNum);
        for (let riB = 0; riB < reqs.length; riB += 1) {
          const rp = reqs[riB];
          const spot = findOpenFloorSpot(riB % 2 === 0 ? 370 : ROOM_W - 370, 310 + riB * 140, rp.radius || 44, true);
          rm.bookProps.push({ id: rp.id, label: rp.label, x: spot.x, y: spot.y, scale: rp.scale || 1.2, radius: rp.radius || 44, heightM: rp.heightM || 2.0, fillH: rp.fillH || 0.88, localSrc: rp.localSrc, celSrc: rp.celSrc, chapterRef: rp.chapterRef || "", required: true });
        }
      }

      applyStairs();
    }

    function buildCustomTestRoom(rm, spec) {
      const s = spec || {}, fl = clamp(Math.round(Number(s.floorNum) || g.floorNum || 1), 1, content.MAX_FLOORS || 10);
      const seed = (Number(s.seed) >>> 0) || (Date.now() >>> 0) || 1337, rr = makeRng(seed), rf = (a, b) => a + rr() * (b - a);
      const MIN_X = WALL_T + 90, MAX_X = ROOM_W - WALL_T - 90, MIN_Y = WALL_T + 90, MAX_Y = ROOM_H - WALL_T - 90;
      g.floorNum = fl; g.crates = [];
      rm.gaps = []; rm.plats = []; rm.pillars = []; rm.pads = []; rm.bookProps = []; rm.skyAnchors = []; rm.skyCoins = []; rm.cleared = true;
      const solid = () => rm.plats.filter((p) => !p.floating).concat(rm.pillars);
      const blocked = (x, y, w, h) => {
        if (x < ROOM_W * 0.5 + 175 && x + w > ROOM_W * 0.5 - 175 && (y < WALL_T + 140 || y + h > ROOM_H - WALL_T - 140)) return true;
        if (y < ROOM_H * 0.5 + 150 && y + h > ROOM_H * 0.5 - 150 && (x < WALL_T + 145 || x + w > ROOM_W - WALL_T - 145)) return true;
        return Math.abs(x + w * 0.5 - ROOM_W * 0.5) < (w * 0.5 + 165) && Math.abs(y + h * 0.5 - ROOM_H * 0.5) < (h * 0.5 + 125);
      };
      const overlaps = (x, y, w, h, boxes, pad) => {
        for (let i = 0; i < boxes.length; i += 1) { const b = boxes[i]; if (x - pad < b.x + b.w && x + w + pad > b.x && y - pad < b.y + b.h && y + h + pad > b.y) return true; }
        return false;
      };
      const findSpot = (r, pad) => {
        const bpBoxes = rm.bookProps.map((bp) => ({ x: bp.x - bp.radius, y: bp.y - bp.radius, w: bp.radius * 2, h: bp.radius * 2 }));
        for (let a = 0; a < 90; a += 1) {
          const cx = Math.round(rf(MIN_X + r, MAX_X - r)), cy = Math.round(rf(MIN_Y + r, MAX_Y - r));
          if (!blocked(cx - r, cy - r, r * 2, r * 2) && !overlaps(cx - r, cy - r, r * 2, r * 2, solid().concat(bpBoxes), pad)) return { x: cx, y: cy };
        }
        return { x: Math.round(clamp(rf(MIN_X + 120, MAX_X - 120), MIN_X + r, MAX_X - r)), y: Math.round(clamp(rf(MIN_Y + 120, MAX_Y - 120), MIN_Y + r, MAX_Y - r)) };
      };
      const nPlats = clamp(Math.round(Number(s.platforms) || 0), 0, 6);
      for (let i = 0; i < nPlats; i += 1) {
        const w = Math.round(rf(220, 310)), h = Math.round(rf(120, 175)), z = i % 2 === 0 ? 64 : 128;
        for (let a = 0; a < 80; a += 1) {
          const x = Math.round(rf(MIN_X + 30, MAX_X - w - 30)), y = Math.round(rf(MIN_Y + 30, MAX_Y - h - 30));
          if (blocked(x, y, w, h) || overlaps(x, y, w, h, solid(), 52)) continue;
          rm.plats.push(ctx.makePlat(x, y, w, h, z, i === 3 ? { floating: true, thick: 24, label: "BRIDGE" } : null));
          rm.pads.push(ctx.makePad(clamp(x + w + 40, MIN_X + 20, MAX_X - 20), Math.round(y + h * 0.5), 0, 36, 690));
          break;
        }
      }
      const nPil = clamp(Math.round(Number(s.pillars) || 0), 0, 8), nAnch = clamp(Math.round(Number(s.skyAnchors) || 0), 0, 8);
      for (let i = 0; i < nPil; i += 1) { const sp = findSpot(42, 48); rm.pillars.push({ x: sp.x - 38, y: sp.y - 38, w: 76, h: 76, height: 112, style: "" }); }
      for (let i = 0; i < nAnch; i += 1) { const sp = findSpot(36, 120); rm.skyAnchors.push({ x: sp.x, y: sp.y, z: 120 + (i % 3) * 32, r: 34, cooldown: 0, nextX: ROOM_W * 0.5, nextY: ROOM_H * 0.55, nextZ: 140 }); }
      const nCrates = clamp(Math.round(Number(s.crates) || 0), 0, 10), nTnt = clamp(Math.round(Number(s.tntBarrels) || 0), 0, 8), nHeal = clamp(Math.round(Number(s.healPads) || 0), 0, 3);
      for (let i = 0; i < nCrates; i += 1) { const sp = findSpot(26, 36); g.crates.push({ kind: content.CRATE_GOLD || 0, x: sp.x, y: sp.y, r: 24, hp: 30, maxHp: 30, hitFlash: 0, fuseT: 0 }); }
      for (let i = 0; i < nTnt; i += 1) { const sp = findSpot(26, 40); g.crates.push({ kind: content.CRATE_TNT || 1, x: sp.x, y: sp.y, r: 24, hp: 20, maxHp: 20, hitFlash: 0, fuseT: 0 }); }
      for (let i = 0; i < nHeal; i += 1) { const sp = findSpot(34, 48); rm.pads.push(ctx.makePad(sp.x, sp.y, 0, 38, 690)); }
      const bpMod = (typeof globalThis !== "undefined" && globalThis.BlinkBookProps) || (typeof require === "function" ? (() => { try { return require("./book-props-catalog"); } catch (e) { return null; } })() : null);
      const reqMap = Object.assign({}, (s.bookProps && typeof s.bookProps === "object") ? s.bookProps : {});
      if (s.includeFloorRequired !== false && bpMod && bpMod.getRequiredPropsForFloor) {
        const reqs = bpMod.getRequiredPropsForFloor(fl);
        for (let i = 0; i < reqs.length; i += 1) { if (!reqMap[reqs[i].id]) reqMap[reqs[i].id] = 1; }
      }
      const pKeys = Object.keys(reqMap);
      for (let pi = 0; pi < pKeys.length; pi += 1) {
        const pid = pKeys[pi], qty = clamp(Math.round(Number(reqMap[pid]) || 0), 0, 6);
        const def = (bpMod && bpMod.getBookPropById && bpMod.getBookPropById(pid)) || { id: pid, label: pid, scale: 1.25, radius: 44, localSrc: "./assets/props/" + pid + ".png", celSrc: "/video-studio/api/cel-sheets/" + pid + "/seed.png" };
        for (let q = 0; q < qty; q += 1) {
          const sp = findSpot(def.radius || 44, 40);
          rm.bookProps.push({ id: def.id, label: def.label, x: sp.x, y: sp.y, scale: def.scale || 1.25, radius: def.radius || 44, heightM: def.heightM || 2.0, fillH: def.fillH || 0.88, localSrc: def.localSrc, celSrc: def.celSrc, chapterRef: def.chapterRef || "", required: Boolean(def.requiredOnFloors && def.requiredOnFloors.indexOf(fl) >= 0) });
        }
      }
      return { ok: true, seed, floorNum: fl, counts: { platforms: rm.plats.length, pillars: rm.pillars.length, skyAnchors: rm.skyAnchors.length, crates: nCrates, tntBarrels: nTnt, healPads: nHeal, bookProps: rm.bookProps.length } };
    }

    ctx.decorateRoom3d = decorateRoom3d;
    ctx.buildCustomTestRoom = buildCustomTestRoom;
  };
});
