import { LevelDef, TrapDef, TrapType, WorldDef } from '../types';

const RIDEABLE_TRAP_TYPES = new Set<TrapType>([
  'movingPlatform',
  'movingBlock',
  'rotatingBlock',
  'teleportBlock',
]);

const COLLAPSE_TIMED_TYPES = new Set<TrapType>([
  'collapsingPlatform',
  'disappearingBlock',
  'fallingObstacle',
  'crusherBlock',
]);

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function tuneTrapHardcore(trap: TrapDef): TrapDef {
  const tuned: TrapDef = { ...trap };
  const isRideable = RIDEABLE_TRAP_TYPES.has(trap.type);
  const isCollapseTimed = COLLAPSE_TIMED_TYPES.has(trap.type);

  // Tighten reaction / activation windows (+10 hardcore intensity while preserving fair human reaction floors)
  if (typeof tuned.activationDelay === 'number') {
    if (trap.type === 'fakeFloor') {
      tuned.activationDelay = round2(Math.max(0.02, tuned.activationDelay * 0.8));
    } else if (isCollapseTimed) {
      tuned.activationDelay = round2(Math.max(0.24, tuned.activationDelay * 0.82));
    } else {
      tuned.activationDelay = round2(Math.max(0.15, tuned.activationDelay * 0.8));
    }
  }

  // Faster trap emergence animations
  if (typeof tuned.emergeDuration === 'number') {
    tuned.emergeDuration = round2(Math.max(0.14, tuned.emergeDuration * 0.85));
  }

  // Shorter hesitation / pause windows
  if (typeof tuned.pauseDuration === 'number') {
    tuned.pauseDuration = round2(Math.max(0.15, tuned.pauseDuration * 0.78));
  }

  // Faster patience / fake-safe punishment (no camping!)
  if (typeof tuned.waitThreshold === 'number') {
    tuned.waitThreshold = round2(Math.max(0.3, tuned.waitThreshold * 0.78));
  }
  if (typeof tuned.warningDuration === 'number') {
    tuned.warningDuration = round2(Math.max(0.18, tuned.warningDuration * 0.84));
  }
  if (typeof tuned.solidDuration === 'number') {
    tuned.solidDuration = round2(Math.max(0.38, tuned.solidDuration * 0.82));
  }

  // Snappier speed across moving hazards and platforms without breaking jump reachability
  if (typeof tuned.speed === 'number') {
    const mult = isRideable ? 1.14 : 1.18;
    tuned.speed = round2(tuned.speed * mult);
  }
  if (typeof tuned.pushSpeed === 'number') {
    tuned.pushSpeed = round2(Math.min(235, tuned.pushSpeed * 1.16));
  }
  if (typeof tuned.angularSpeed === 'number') {
    tuned.angularSpeed = round2(tuned.angularSpeed * 1.15);
  }
  if (typeof tuned.burstSpeed === 'number') {
    tuned.burstSpeed = round2(tuned.burstSpeed * 1.16);
  }
  if (typeof tuned.teleportDashSpeed === 'number') {
    tuned.teleportDashSpeed = round2(tuned.teleportDashSpeed * 1.15);
  }
  if (typeof tuned.boomerangReturnSpeed === 'number') {
    tuned.boomerangReturnSpeed = round2(tuned.boomerangReturnSpeed * 1.15);
  }
  if (typeof tuned.boostSpeed === 'number') {
    tuned.boostSpeed = round2(tuned.boostSpeed * 1.14);
  }

  // Faster boulder waves & revenge strikes
  if (typeof tuned.boulderRepeatInterval === 'number') {
    tuned.boulderRepeatInterval = round2(Math.max(1.3, tuned.boulderRepeatInterval * 0.84));
  }
  if (typeof tuned.revengeDelay === 'number') {
    tuned.revengeDelay = round2(Math.max(0.28, tuned.revengeDelay * 0.82));
  }
  if (typeof tuned.returnAfter === 'number') {
    tuned.returnAfter = round2(Math.max(0.38, tuned.returnAfter * 0.82));
  }

  // Faster chained trap cascades
  if (Array.isArray(tuned.chainDelays)) {
    tuned.chainDelays = tuned.chainDelays.map((d) => round2(Math.max(0.04, d * 0.84)));
  }

  // Faster duplicate copy spawns
  if (Array.isArray(tuned.duplicateCopies)) {
    tuned.duplicateCopies = tuned.duplicateCopies.map((copy) => ({
      ...copy,
      delay: round2(Math.max(0.08, copy.delay * 0.85)),
      speed: typeof copy.speed === 'number' ? round2(copy.speed * 1.15) : copy.speed,
    }));
  }

  return tuned;
}

function tuneLevelHardcore(level: LevelDef): LevelDef {
  return {
    ...level,
    traps: level.traps.map(tuneTrapHardcore),
    landslide: level.landslide
      ? {
          ...level.landslide,
          chaseBaseSpeed:
            typeof level.landslide.chaseBaseSpeed === 'number'
              ? Math.min(218, Math.round(level.landslide.chaseBaseSpeed * 1.11))
              : level.landslide.chaseBaseSpeed,
          chaseWarningTime:
            typeof level.landslide.chaseWarningTime === 'number'
              ? round2(Math.max(1.4, level.landslide.chaseWarningTime * 0.85))
              : level.landslide.chaseWarningTime,
        }
      : undefined,
    gravity: level.gravity
      ? {
          ...level.gravity,
          zones: level.gravity.zones.map((z) => ({
            ...z,
            warningTime:
              typeof z.warningTime === 'number'
                ? round2(Math.max(0.05, z.warningTime * 0.82))
                : z.warningTime,
          })),
        }
      : undefined,
  };
}

/**
 * Applies the global +10-point Extreme Hardcore difficulty pass deterministically
 * across every level (Levels 01–40) while preserving physical reachability and fairness.
 */
export function applyHardcoreDifficultyBoost(world: WorldDef): WorldDef {
  return {
    ...world,
    levels: world.levels.map(tuneLevelHardcore),
  };
}
