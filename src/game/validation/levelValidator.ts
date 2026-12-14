import { GAME_CONFIG } from '../config';
import { LevelDef, Rect } from '../types';
import { rectsOverlap } from '../engine/collision';
import { Player } from '../entities/player';
import { TrapManager } from '../traps/trapManager';
import { BehaviorTracker } from '../engine/behaviorTracker';
import { ExitDoor } from '../entities/exit';
import { TrapContext } from '../traps/trapBase';
import { AudioEngine } from '../engine/audio';

export interface LevelValidationReport {
  levelId: string;
  levelNumber: number;
  title: string;
  passed: boolean;
  errors: string[];
  warnings: string[];
  reachableToExit: boolean;
  resetClean: boolean;
}

const noopProxy = <T extends object>(): T =>
  new Proxy({} as T, {
    get: () => () => undefined,
  });

function makeContext(level: LevelDef, player: Player, trapManager: TrapManager): TrapContext {
  const exitDoor = new ExitDoor(level.exit);
  const behavior = new BehaviorTracker();
  const ctx: TrapContext = {
    player,
    playerJumped: false,
    playerLanded: false,
    cameraX: 0,
    cameraViewWidth: GAME_CONFIG.VIEW_WIDTH,
    exitDoor,
    audio: noopProxy<AudioEngine>(),
    behavior,
    triggerShake: () => undefined,
    triggerTrapById: (id: string) => trapManager.triggerById(id, ctx),
  };
  return ctx;
}

/**
 * Checks if a player can physically jump from surface A to surface B
 * using GAME_CONFIG.PLAYER physics (with comfortable human margin).
 */
function canJumpBetween(a: Rect, b: Rect): boolean {
  const { MAX_SPEED, GRAVITY, JUMP_VELOCITY } = GAME_CONFIG.PLAYER;
  const maxRise = (JUMP_VELOCITY * JUMP_VELOCITY) / (2 * GRAVITY) - 6; // ~99px safe rise ceiling
  const dy = a.y - b.y; // positive means climbing up

  if (dy > maxRise) return false;

  // Compute exact flight time for height delta (y_end = y_start - dy)
  // Solve: 0.5*g*t^2 + v0*t + dy = 0 (since v0 < 0, down is +y, upward climb is dy > 0)
  const v0 = -JUMP_VELOCITY; // positive upward speed (595)
  const disc = v0 * v0 - 2 * GRAVITY * dy;
  if (disc < 0) return false;
  const tFlight = (v0 + Math.sqrt(disc)) / GRAVITY;

  // Comfortable horizontal reach (92% of theoretical max + 14px coyote allowance)
  const maxHorizGap = MAX_SPEED * tFlight * 0.92 + 14;

  // Horizontal gap between surfaces (0 if overlapping horizontally)
  const gapRight = b.x - (a.x + a.width);
  const gapLeft = a.x - (b.x + b.width);
  const horizGap = Math.max(0, gapRight, gapLeft);

  return horizGap <= maxHorizGap;
}

/**
 * Collects all solid walkable surfaces a level can produce across static platforms
 * and activated/cycled dynamic block traps.
 */
function collectReachableSurfaces(level: LevelDef): Rect[] {
  const surfaces: Rect[] = level.platforms.map((p) => ({
    x: p.x,
    y: p.y,
    width: p.width,
    height: p.height,
  }));

  const player = new Player();
  player.spawnAt(level.spawn.x, level.spawn.y);
  const tm = new TrapManager();
  tm.load(level.traps);
  const ctx = makeContext(level, player, tm);

  // Include initial pre-trigger solid surfaces (e.g., collapsingPlatform, disappearingBlock)
  for (const r of tm.getSolidRects()) {
    if (r.height <= 64 || r.width >= 44) {
      surfaces.push({ ...r });
    }
  }

  // Trigger all dynamic platform traps cleanly to inspect their reachable states (tilts, duplicates, teleports, reveals)
  for (const t of level.traps) {
    if (
      t.type === 'rotatingBlock' ||
      t.type === 'movingBlock' ||
      t.type === 'teleportBlock' ||
      t.type === 'duplicatingBlock' ||
      t.type === 'disappearingBlock' ||
      t.type === 'movingPlatform' ||
      t.type === 'revealPlatform' ||
      t.type === 'conditionalPlatform'
    ) {
      tm.triggerById(t.id, ctx);
    }
  }

  // Sample 6 seconds at 0.1s intervals to capture moving/rotating/tilted/teleport/duplicate footprints
  for (let step = 0; step < 60; step++) {
    tm.update(0.1, ctx);
    for (const r of tm.getSolidRects()) {
      if (r.height <= 64 || r.width >= 44) {
        surfaces.push({ ...r });
      }
    }
  }

  // Also include static teleport waypoints and conditional/reveal/memory platforms directly
  for (const t of level.traps) {
    if (
      t.type === 'revealPlatform' ||
      t.type === 'conditionalPlatform' ||
      t.type === 'collapsingPlatform' ||
      t.type === 'memoryTrap' ||
      t.type === 'secondVisitTrap' ||
      t.type === 'fakeSafeZone'
    ) {
      surfaces.push({ x: t.x, y: t.y, width: t.width, height: t.height });
    }
    if (t.type === 'loopGate' && t.targetX != null && t.targetY != null) {
      surfaces.push({ x: t.targetX, y: t.targetY + GAME_CONFIG.PLAYER.HEIGHT, width: 64, height: 24 });
    }
    if (t.type === 'teleportBlock') {
      if (t.waypoints) {
        for (const wp of t.waypoints) {
          surfaces.push({ x: wp.x, y: wp.y, width: t.width, height: t.height });
        }
      } else if (t.targetX != null || t.targetY != null) {
        surfaces.push({
          x: t.targetX ?? t.x,
          y: t.targetY ?? t.y,
          width: t.width,
          height: t.height,
        });
      }
    }
  }

  return surfaces;
}

export function validateLevel(level: LevelDef): LevelValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  const player = new Player();
  player.spawnAt(level.spawn.x, level.spawn.y);
  const spawnBounds = player.getBounds();

  // 1. Spawn safety
  for (const p of level.platforms) {
    if (rectsOverlap(spawnBounds, p)) {
      errors.push(`Spawn overlaps solid platform ${p.id}`);
    }
  }
  for (const s of level.spikes) {
    if (rectsOverlap(spawnBounds, s)) {
      errors.push(`Spawn overlaps static spike ${s.id}`);
    }
  }

  const tm = new TrapManager();
  tm.load(level.traps);
  const ctx = makeContext(level, player, tm);

  for (const hz of tm.getHazardRects()) {
    if (rectsOverlap(spawnBounds, hz)) {
      errors.push(`Spawn overlaps initial active hazard at (${hz.x}, ${hz.y})`);
    }
  }

  // 2. Exit bounds & visibility
  if (level.exit.x < 0 || level.exit.x + level.exit.width > level.width) {
    errors.push(`Exit x=${level.exit.x} is outside level width ${level.width}`);
  }
  if (level.exit.y < 0 || level.exit.y + level.exit.height > level.height) {
    errors.push(`Exit y=${level.exit.y} is outside level height ${level.height}`);
  }

  // 3. Chain integrity
  const trapIds = new Set(level.traps.map((t) => t.id));
  for (const t of level.traps) {
    if (t.chainTargetIds) {
      for (const targetId of t.chainTargetIds) {
        if (!trapIds.has(targetId)) {
          errors.push(`Trap ${t.id} chains to missing trap ID ${targetId}`);
        }
      }
    }
  }

  // 4. World 02 fairness check: crushers and cutters must sit over solid ground (no mid-jump pit ambushes)
  if (level.worldId === 2) {
    for (const t of level.traps) {
      if (t.type === 'crusherBlock' || t.type === 'circularCutter') {
        const cx = t.x + t.width * 0.5;
        const isFloorRiser = t.type === 'crusherBlock' && t.crusherVariant === 'floorRiser';
        const hasGroundUnder = level.platforms.some((p) =>
          isFloorRiser
            ? p.x <= cx && p.x + p.width >= cx && p.y <= t.y + t.height
            : p.x <= cx && p.x + p.width >= cx && p.y >= t.y
        );
        if (!hasGroundUnder) {
          errors.push(`Hazard ${t.id} (${t.type}) has no solid ground underneath at x=${cx}`);
        }
      }
    }
  }

  // 5. Physics reachability graph (start surface -> exit rect; gravity-aware for Levels 33–35)
  const surfaces = collectReachableSurfaces(level);
  const startIdx = surfaces.findIndex(
    (s) =>
      spawnBounds.x + spawnBounds.width > s.x &&
      spawnBounds.x < s.x + s.width &&
      Math.abs(s.y - (spawnBounds.y + spawnBounds.height)) <= 16
  );

  let reachableToExit = false;
  if (startIdx === -1) {
    errors.push('Player spawn does not rest on a starting surface');
  } else if (level.gravity?.enabled) {
    // State = (surfaceIndex, gravityDir: 1 | -1)
    const canJumpInverted = (a: Rect, b: Rect): boolean => {
      // Inverted player stands on ceiling undersides (y + height); jumping pushes downward (+y),
      // so "climbing" against inverted gravity means moving to a LOWER-y (higher on screen) ceiling underside:
      // actually higher ceiling (smaller underside Y) is easier to fall UP onto, whereas lower ceiling (larger underside Y) requires jumping down!
      const { MAX_SPEED, GRAVITY, JUMP_VELOCITY } = GAME_CONFIG.PLAYER;
      const aUnder = a.y + a.height;
      const bUnder = b.y + b.height;
      const maxPushDown = (JUMP_VELOCITY * JUMP_VELOCITY) / (2 * GRAVITY) - 6;
      const dyDown = bUnder - aUnder; // positive = jumping downward against upward gravity
      if (dyDown > maxPushDown) return false;
      const v0 = -JUMP_VELOCITY;
      const disc = v0 * v0 - 2 * GRAVITY * dyDown;
      if (disc < 0) return false;
      const tFlight = (v0 + Math.sqrt(disc)) / GRAVITY;
      const maxHorizGap = MAX_SPEED * tFlight * 0.92 + 14;
      const horizGap = Math.max(0, b.x - (a.x + a.width), a.x - (b.x + b.width));
      return horizGap <= maxHorizGap;
    };

    const gZones = level.gravity.zones;
    const gSwitches = level.gravity.switches;
    const hasFlipTo = (src: Rect, fromDir: 1 | -1, toDir: 1 | -1): { xMin: number; xMax: number }[] => {
      const bands: { xMin: number; xMax: number }[] = [];
      for (const z of gZones) {
        const matches =
          (toDir === -1 && (z.kind === 'autoInvert' || z.kind === 'autoToggle')) ||
          (toDir === 1 && (z.kind === 'autoNormal' || z.kind === 'autoToggle'));
        if (!matches) continue;
        // Player standing on src overlaps zone horizontally
        if (z.x + z.width >= src.x - 12 && z.x <= src.x + src.width + 12) {
          const contactY = fromDir === 1 ? src.y - 24 : src.y + src.height + 24;
          if (contactY >= z.y - 40 && contactY <= z.y + z.height + 40) {
            bands.push({ xMin: z.x - 18, xMax: z.x + z.width + 18 });
          }
        }
      }
      for (const sw of gSwitches) {
        const matches = sw.targetGravity === 'toggle' || sw.targetGravity === toDir;
        const onRightSide = (fromDir === 1 && sw.surface === 'floor') || (fromDir === -1 && sw.surface === 'ceiling');
        if (!matches || !onRightSide) continue;
        if (sw.x + sw.width >= src.x - 8 && sw.x <= src.x + src.width + 8) {
          const distY =
            fromDir === 1
              ? Math.abs(sw.y + sw.height - src.y)
              : Math.abs(sw.y - (src.y + src.height));
          if (distY <= 26) {
            bands.push({ xMin: sw.x - 24, xMax: sw.x + sw.width + 24 });
          }
        }
      }
      return bands;
    };

    const visited = new Set<string>();
    const queue: { idx: number; dir: 1 | -1 }[] = [{ idx: startIdx, dir: 1 }];
    visited.add(`${startIdx}:1`);

    const exitFootRect: Rect = {
      x: level.exit.x - 16,
      y: level.exit.y + level.exit.height - 8,
      width: level.exit.width + 32,
      height: 24,
    };

    while (queue.length > 0) {
      const { idx, dir } = queue.shift()!;
      const curRect = surfaces[idx];

      if (dir === 1 && (rectsOverlap(curRect, exitFootRect) || canJumpBetween(curRect, level.exit))) {
        reachableToExit = true;
        break;
      }

      // 1. Same-gravity platform jumps
      for (let i = 0; i < surfaces.length; i++) {
        const key = `${i}:${dir}`;
        if (visited.has(key)) continue;
        const ok = dir === 1 ? canJumpBetween(curRect, surfaces[i]) : canJumpInverted(curRect, surfaces[i]);
        if (ok) {
          visited.add(key);
          queue.push({ idx: i, dir });
        }
      }

      // 2. Gravity-flip vertical transitions onto opposite-orientation surfaces directly aligned with flip band
      const nextDir: 1 | -1 = dir === 1 ? -1 : 1;
      const flipBands = hasFlipTo(curRect, dir, nextDir);
      if (flipBands.length > 0) {
        for (const band of flipBands) {
          for (let i = 0; i < surfaces.length; i++) {
            const key = `${i}:${nextDir}`;
            if (visited.has(key)) continue;
            const target = surfaces[i];
            const horizOverlap = target.x + target.width >= band.xMin && target.x <= band.xMax;
            const verticalCorrect =
              nextDir === -1
                ? target.y + target.height <= curRect.y - 44
                : target.y >= curRect.y + curRect.height + 44;
            if (horizOverlap && verticalCorrect) {
              visited.add(key);
              queue.push({ idx: i, dir: nextDir });
            }
          }
        }
      }
    }

    if (!reachableToExit) {
      errors.push('Gravity-aware physics graph could not find a reachable route from spawn to exit');
    }
  } else {
    const visited = new Uint8Array(surfaces.length);
    const queue: number[] = [startIdx];
    visited[startIdx] = 1;

    const exitFootRect: Rect = {
      x: level.exit.x - 16,
      y: level.exit.y + level.exit.height - 8,
      width: level.exit.width + 32,
      height: 24,
    };

    while (queue.length > 0) {
      const cur = queue.shift()!;
      const curRect = surfaces[cur];

      if (rectsOverlap(curRect, exitFootRect) || canJumpBetween(curRect, level.exit)) {
        reachableToExit = true;
        break;
      }

      for (let i = 0; i < surfaces.length; i++) {
        if (visited[i]) continue;
        if (canJumpBetween(curRect, surfaces[i])) {
          visited[i] = 1;
          queue.push(i);
        }
      }
    }

    if (!reachableToExit) {
      errors.push('Physics jump-graph could not find a reachable route from spawn to exit');
    }
  }

  // 6. Clean reset verification
  const initialSolids = JSON.stringify(tm.getSolidRects());
  const initialHazards = JSON.stringify(tm.getHazardRects());

  for (let i = 0; i < 60; i++) {
    player.x = Math.min(level.width - 40, player.x + 12);
    tm.update(0.05, ctx);
  }
  tm.resetAll();
  const afterResetSolids = JSON.stringify(tm.getSolidRects());
  const afterResetHazards = JSON.stringify(tm.getHazardRects());
  const resetClean = initialSolids === afterResetSolids && initialHazards === afterResetHazards;
  if (!resetClean) {
    errors.push('TrapManager.resetAll() did not restore exact initial solid/hazard geometry');
  }

  return {
    levelId: level.id,
    levelNumber: level.levelNumber,
    title: level.title,
    passed: errors.length === 0,
    errors,
    warnings,
    reachableToExit,
    resetClean,
  };
}
