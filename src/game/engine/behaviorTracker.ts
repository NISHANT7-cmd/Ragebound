import { Rect } from '../types';
import { rectsOverlap } from './collision';

export interface BehaviorZoneDef {
  id: string;
  rect: Rect;
}

/**
 * Lightweight, deterministic within-level player behaviour tracker.
 * Observes player actions (jumps, waits, direction reversals, route choices, loop counts)
 * strictly inside the current level with zero external storage or randomness.
 */
export class BehaviorTracker {
  public totalJumps = 0;
  public totalWaitTime = 0;
  public reverseCount = 0;
  public loopCount = 0;
  public routeChosen: string = 'none';

  private zoneJumps: Record<string, number> = {};
  private zoneWaitTime: Record<string, number> = {};
  private flags: Record<string, boolean> = {};
  private lastFacing: 1 | -1 | 0 = 0;
  private stationaryTimer = 0;

  public reset(): void {
    this.totalJumps = 0;
    this.totalWaitTime = 0;
    this.reverseCount = 0;
    this.loopCount = 0;
    this.routeChosen = 'none';
    this.zoneJumps = {};
    this.zoneWaitTime = {};
    this.flags = {};
    this.lastFacing = 0;
    this.stationaryTimer = 0;
  }

  public step(params: {
    dt: number;
    playerBounds: Rect;
    grounded: boolean;
    vx: number;
    facing: 1 | -1;
    jumped: boolean;
    observationZones?: BehaviorZoneDef[];
    routeZones?: Array<{ route: string; rect: Rect }>;
  }): void {
    const { dt, playerBounds, grounded, vx, facing, jumped, observationZones, routeZones } = params;

    // Track direction reversals while actively moving
    if (Math.abs(vx) > 40) {
      if (this.lastFacing !== 0 && this.lastFacing !== facing) {
        this.reverseCount += 1;
      }
      this.lastFacing = facing;
    }

    // Track stationary waiting time on solid ground
    const isWaiting = grounded && Math.abs(vx) < 12;
    if (isWaiting) {
      this.stationaryTimer += dt;
      this.totalWaitTime += dt;
    } else {
      this.stationaryTimer = 0;
    }

    // Track jumps
    if (jumped) {
      this.totalJumps += 1;
    }

    // Track scoped observation zones
    if (observationZones && observationZones.length > 0) {
      for (const zone of observationZones) {
        if (rectsOverlap(playerBounds, zone.rect)) {
          if (jumped) {
            this.zoneJumps[zone.id] = (this.zoneJumps[zone.id] ?? 0) + 1;
          }
          if (isWaiting) {
            this.zoneWaitTime[zone.id] = (this.zoneWaitTime[zone.id] ?? 0) + dt;
          }
        }
      }
    }

    // Track deterministic route selection zones (first chosen route wins unless overwritten by priority)
    if (routeZones && routeZones.length > 0) {
      for (const rz of routeZones) {
        if (rectsOverlap(playerBounds, rz.rect)) {
          this.routeChosen = rz.route;
        }
      }
    }
  }

  public getZoneJumps(zoneId: string): number {
    return this.zoneJumps[zoneId] ?? 0;
  }

  public getZoneWaitTime(zoneId: string): number {
    return this.zoneWaitTime[zoneId] ?? 0;
  }

  public getCurrentStationaryTime(): number {
    return this.stationaryTimer;
  }

  public recordLoop(): number {
    this.loopCount += 1;
    return this.loopCount;
  }

  public setFlag(flag: string, value = true): void {
    this.flags[flag] = value;
  }

  public hasFlag(flag: string): boolean {
    return Boolean(this.flags[flag]);
  }
}
