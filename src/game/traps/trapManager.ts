import { Rect, TrapDef } from '../types';
import { Player } from '../entities/player';
import { BaseTrap, HazardEntry, TrapContext } from './trapBase';
import { FakeFloorTrap } from './fakeFloor';
import { CollapsingPlatformTrap } from './collapsingPlatform';
import { SurpriseSpikesTrap } from './surpriseSpikes';
import { MovingExitTrap } from './movingExit';
import { DelayedTrap } from './delayedTrap';
import { FakeSafeZoneTrap } from './fakeSafeZone';
import { FallingObstacleTrap } from './fallingObstacle';
import { FakeExitTrap } from './fakeExit';
import { MovingPlatformTrap } from './movingPlatform';
import { RevealPlatformTrap } from './revealPlatform';
import { HorizontalHazardTrap } from './horizontalHazard';
import { FakeCheckpointTrap } from './fakeCheckpoint';
import { ReversePsychologyTrap } from './reversePsychologyTrap';
import { PatienceTrap } from './patienceTrap';
import { HabitPunisherTrap } from './habitPunisher';
import { MemoryTrap } from './memoryTrap';
import { LoopGateTrap } from './loopGate';
import { ConditionalPlatformTrap } from './conditionalPlatform';
import { FalseVictoryTrap } from './falseVictory';
import { EnvironmentalClueTrap } from './environmentalClue';
import { SecondVisitTrap } from './secondVisitTrap';
import { FalsePredictionTrap } from './falsePredictionTrap';
import { DelayedRevengeTrap } from './delayedRevenge';
import { ConditionSwitchTrap } from './conditionSwitch';
import { CircularCutterTrap } from './circularCutter';
import { WallAmbushTrap } from './wallAmbush';
import { HiddenTriggerTrap } from './hiddenTrigger';
import { ChaosCutterTrap } from './chaosCutter';
import { MovingBlockTrap } from './movingBlock';
import { CrusherBlockTrap } from './crusherBlock';
import { DisappearingBlockTrap } from './disappearingBlock';
import { TeleportBlockTrap } from './teleportBlock';
import { RotatingBlockTrap } from './rotatingBlock';
import { DuplicatingBlockTrap } from './duplicatingBlock';
import { BlockWallTrap } from './blockWall';
import { PushWallTrap } from './pushWall';
import { RollingBoulderTrap } from './rollingBoulder';

function createTrap(def: TrapDef): BaseTrap {
  switch (def.type) {
    case 'fakeFloor':
      return new FakeFloorTrap(def);
    case 'collapsingPlatform':
      return new CollapsingPlatformTrap(def);
    case 'surpriseSpikes':
      return new SurpriseSpikesTrap(def);
    case 'movingExit':
      return new MovingExitTrap(def);
    case 'delayedTrap':
      return new DelayedTrap(def);
    case 'fakeSafeZone':
      return new FakeSafeZoneTrap(def);
    case 'fallingObstacle':
      return new FallingObstacleTrap(def);
    case 'fakeExit':
      return new FakeExitTrap(def);
    case 'movingPlatform':
      return new MovingPlatformTrap(def);
    case 'revealPlatform':
      return new RevealPlatformTrap(def);
    case 'horizontalHazard':
      return new HorizontalHazardTrap(def);
    case 'fakeCheckpoint':
      return new FakeCheckpointTrap(def);
    case 'reversePsychology':
      return new ReversePsychologyTrap(def);
    case 'patienceTrap':
      return new PatienceTrap(def);
    case 'habitPunisher':
      return new HabitPunisherTrap(def);
    case 'memoryTrap':
      return new MemoryTrap(def);
    case 'loopGate':
      return new LoopGateTrap(def);
    case 'conditionalPlatform':
      return new ConditionalPlatformTrap(def);
    case 'falseVictory':
      return new FalseVictoryTrap(def);
    case 'environmentalClue':
      return new EnvironmentalClueTrap(def);
    case 'secondVisitTrap':
      return new SecondVisitTrap(def);
    case 'falsePrediction':
      return new FalsePredictionTrap(def);
    case 'delayedRevenge':
      return new DelayedRevengeTrap(def);
    case 'conditionSwitch':
      return new ConditionSwitchTrap(def);
    case 'circularCutter':
      return new CircularCutterTrap(def);
    case 'wallAmbush':
      return new WallAmbushTrap(def);
    case 'hiddenTrigger':
      return new HiddenTriggerTrap(def);
    case 'chaosCutter':
      return new ChaosCutterTrap(def);
    case 'movingBlock':
      return new MovingBlockTrap(def);
    case 'crusherBlock':
      return new CrusherBlockTrap(def);
    case 'disappearingBlock':
      return new DisappearingBlockTrap(def);
    case 'teleportBlock':
      return new TeleportBlockTrap(def);
    case 'rotatingBlock':
      return new RotatingBlockTrap(def);
    case 'duplicatingBlock':
      return new DuplicatingBlockTrap(def);
    case 'blockWall':
      return new BlockWallTrap(def);
    case 'pushWall':
      return new PushWallTrap(def);
    case 'rollingBoulder':
      return new RollingBoulderTrap(def);
  }
}

export class TrapManager {
  private traps: BaseTrap[] = [];
  private trapsById = new Map<string, BaseTrap>();
  private pendingChains: { id: string; delay: number }[] = [];

  public load(defs: TrapDef[]): void {
    this.traps = defs.map((def) => createTrap(def));
    this.trapsById.clear();
    this.pendingChains = [];
    for (const trap of this.traps) {
      this.trapsById.set(trap.def.id, trap);
    }
  }

  public resetAll(): void {
    this.pendingChains = [];
    for (const trap of this.traps) {
      trap.reset();
    }
  }

  private readonly maxChainDepth = 12;

  public update(dt: number, ctx: Omit<TrapContext, 'triggerTrapById'>): void {
    const visitedInTick = new Set<string>();
    let depth = 0;

    const fullCtx: TrapContext = {
      ...ctx,
      triggerTrapById: (id: string, delaySec = 0) => {
        if (delaySec > 0.001) {
          this.pendingChains.push({ id, delay: delaySec });
          return;
        }
        if (visitedInTick.has(id) || depth >= this.maxChainDepth) return;
        const target = this.trapsById.get(id);
        if (target) {
          visitedInTick.add(id);
          depth += 1;
          try {
            target.triggerExternally(fullCtx);
          } finally {
            depth -= 1;
          }
        }
      },
    };

    // Process scheduled delayed trap chains deterministically
    for (let i = this.pendingChains.length - 1; i >= 0; i--) {
      const item = this.pendingChains[i];
      item.delay -= dt;
      if (item.delay <= 0) {
        this.pendingChains.splice(i, 1);
        fullCtx.triggerTrapById(item.id, 0);
      }
    }

    for (const trap of this.traps) {
      trap.update(dt, fullCtx);
    }
  }

  public triggerById(id: string, ctx: Omit<TrapContext, 'triggerTrapById'>): void {
    const visited = new Set<string>();
    let depth = 0;

    const fire = (targetId: string, delaySec = 0) => {
      if (delaySec > 0.001) {
        this.pendingChains.push({ id: targetId, delay: delaySec });
        return;
      }
      if (visited.has(targetId) || depth >= this.maxChainDepth) return;
      const target = this.trapsById.get(targetId);
      if (!target) return;
      visited.add(targetId);
      depth += 1;
      try {
        target.triggerExternally(fullCtx);
      } finally {
        depth -= 1;
      }
    };

    const fullCtx: TrapContext = {
      ...ctx,
      triggerTrapById: fire,
    };
    fire(id, 0);
  }

  public getSolidRects(): Rect[] {
    const rects: Rect[] = [];
    for (const trap of this.traps) {
      const solids = trap.getSolidRects();
      for (const s of solids) {
        rects.push(s);
      }
    }
    return rects;
  }

  public getHazardRects(): Rect[] {
    const rects: Rect[] = [];
    for (const trap of this.traps) {
      const hazards = trap.getHazardRects();
      for (const h of hazards) {
        rects.push(h);
      }
    }
    return rects;
  }

  public getHazardEntries(): HazardEntry[] {
    const entries: HazardEntry[] = [];
    for (const trap of this.traps) {
      const trapEntries = trap.getHazardEntries();
      for (const entry of trapEntries) {
        entries.push(entry);
      }
    }
    return entries;
  }

  public getCarryDelta(player: Player): { dx: number; dy: number } | null {
    for (const trap of this.traps) {
      const delta = trap.getCarryDelta(player);
      if (delta) {
        return delta;
      }
    }
    return null;
  }

  public getPushDelta(player: Player): { dx: number; dy: number } | null {
    for (const trap of this.traps) {
      const delta = trap.getPushDelta(player);
      if (delta) {
        return delta;
      }
    }
    return null;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    for (const trap of this.traps) {
      trap.render(ctx);
    }
  }
}
