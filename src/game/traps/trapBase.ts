import { GAME_CONFIG } from '../config';
import { DeathCategory, Rect, TrapDef, TrapLifecycleState } from '../types';
import { Player } from '../entities/player';
import { ExitDoor } from '../entities/exit';
import { AudioEngine } from '../engine/audio';
import { BehaviorTracker } from '../engine/behaviorTracker';
import { rectDistance, rectsOverlap } from '../engine/collision';

export interface HazardEntry {
  rect: Rect;
  category: DeathCategory;
}

export interface TrapContext {
  player: Player;
  playerJumped: boolean;
  playerLanded?: boolean;
  gravityFlipped?: boolean;
  cameraX?: number;
  cameraViewWidth?: number;
  exitDoor: ExitDoor;
  audio: AudioEngine;
  behavior: BehaviorTracker;
  triggerShake: (magnitude: number, duration: number) => void;
  triggerTrapById: (id: string, delaySec?: number) => void;
}

export abstract class BaseTrap {
  public readonly def: TrapDef;
  protected triggered = false;
  protected active = false;
  protected timer = 0;
  protected lifecycleState: TrapLifecycleState = 'DORMANT';
  protected backtrackArmed = false;
  protected waitTriggerTimer = 0;
  private chainFired = false;

  constructor(def: TrapDef) {
    this.def = def;
  }

  public getLifecycleState(): TrapLifecycleState {
    return this.lifecycleState;
  }

  public abstract reset(): void;
  public abstract update(dt: number, ctx: TrapContext): void;
  public abstract render(ctx: CanvasRenderingContext2D): void;

  public triggerExternally(ctx: TrapContext): void {
    if (!this.triggered) {
      this.triggered = true;
      this.lifecycleState = 'TRIGGERED';
      this.timer = 0;
      this.fireChain(ctx);
    }
  }

  protected resetBase(): void {
    this.triggered = false;
    this.active = false;
    this.timer = 0;
    this.lifecycleState = 'DORMANT';
    this.backtrackArmed = false;
    this.waitTriggerTimer = 0;
    this.chainFired = false;
  }

  protected fireChain(ctx: TrapContext): void {
    if (this.chainFired || !this.def.chainTargetIds || this.def.chainTargetIds.length === 0) {
      return;
    }
    this.chainFired = true;
    ctx.audio.playChainReaction();
    this.def.chainTargetIds.forEach((targetId, index) => {
      const delaySec = this.def.chainDelays?.[index] ?? 0;
      ctx.triggerTrapById(targetId, delaySec);
    });
  }

  public getSolidRects(): Rect[] {
    return [];
  }

  public getHazardRects(): Rect[] {
    return [];
  }

  public getHazardEntries(): HazardEntry[] {
    const category = this.def.deathCategory ?? this.getDefaultDeathCategory();
    return this.getHazardRects().map((rect) => ({ rect, category }));
  }

  protected getDefaultDeathCategory(): DeathCategory {
    switch (this.def.type) {
      case 'fakeExit':
        return 'fakeExit';
      case 'fallingObstacle':
        return 'falling';
      case 'fakeCheckpoint':
        return 'checkpoint';
      case 'patienceTrap':
        return 'patience';
      case 'reversePsychology':
        return 'reversePsych';
      case 'memoryTrap':
      case 'loopGate':
        return 'loop';
      case 'habitPunisher':
        return 'habit';
      case 'falseVictory':
        return 'falseVictory';
      case 'secondVisitTrap':
      case 'falsePrediction':
        return 'dejaVu';
      case 'delayedRevenge':
        return 'revenge';
      case 'circularCutter':
        return 'cutter';
      case 'chaosCutter':
        return 'chaos';
      case 'wallAmbush':
      case 'hiddenTrigger':
        return 'hiddenTrap';
      case 'movingBlock':
      case 'crusherBlock':
      case 'disappearingBlock':
      case 'teleportBlock':
      case 'rotatingBlock':
      case 'duplicatingBlock':
      case 'blockWall':
      case 'pushWall':
        return 'betrayal';
      case 'rollingBoulder':
        return 'landslide';
      case 'surpriseSpikes':
      case 'delayedTrap':
      case 'fakeSafeZone':
        return this.def.triggerCondition === 'jump' ? 'jumpTrap' : 'spikes';
      default:
        return 'generic';
    }
  }

  public getCarryDelta(_player: Player): { dx: number; dy: number } | null {
    return null;
  }

  public getPushDelta(_player: Player): { dx: number; dy: number } | null {
    return null;
  }

  protected shouldActivate(ctx: TrapContext, dt = 1 / 60): boolean {
    if (!ctx.player.alive) return false;
    if (this.def.requireFlag && !ctx.behavior.hasFlag(this.def.requireFlag)) {
      return false;
    }

    const condition = this.def.triggerCondition ?? 'enter';
    if (condition === 'chain') {
      return false; // Only activated externally via triggerExternally
    }

    const playerBounds = ctx.player.getBounds();

    if (condition === 'backtrack') {
      // Arms silently once the player reaches armZone (or crosses right of triggerZone),
      // then fires deterministically when the player returns to triggerZone.
      if (!this.backtrackArmed) {
        if (this.def.armZone) {
          if (rectsOverlap(playerBounds, this.def.armZone)) {
            this.backtrackArmed = true;
          }
        } else if (this.def.triggerZone) {
          if (playerBounds.x > this.def.triggerZone.x + this.def.triggerZone.width + 24) {
            this.backtrackArmed = true;
          }
        }
        return false;
      }
      return this.isPlayerInTrigger(playerBounds);
    }

    if (condition === 'stepOn') {
      const ownRect: Rect = {
        x: this.def.x,
        y: this.def.y,
        width: this.def.width,
        height: this.def.height,
      };
      return this.isPlayerStandingOn(ctx.player, ownRect);
    }

    if (condition === 'reachExit') {
      const exitRect = ctx.exitDoor.getTriggerRect();
      const radius = this.def.triggerRadius ?? 135;
      return rectDistance(playerBounds, exitRect) <= radius;
    }

    if (condition === 'gravityFlip') {
      if (!ctx.gravityFlipped) return false;
      if (this.def.triggerZone) {
        return rectsOverlap(playerBounds, this.def.triggerZone);
      }
      return true;
    }

    const inZone = this.isPlayerInTrigger(playerBounds);
    if (!inZone) {
      this.waitTriggerTimer = 0;
      return false;
    }

    if (condition === 'wait') {
      this.waitTriggerTimer += dt;
      return this.waitTriggerTimer >= (this.def.waitThreshold ?? 0.5);
    }
    if (condition === 'jump') {
      return ctx.playerJumped || (!ctx.player.grounded && ctx.player.vy * ctx.player.gravityDir < -180);
    }
    if (condition === 'land') {
      return Boolean(ctx.playerLanded);
    }
    if (condition === 'walk') {
      return ctx.player.grounded && Math.abs(ctx.player.vx) > 25;
    }
    return true;
  }

  protected isPlayerInTrigger(playerBounds: Rect): boolean {
    if (this.def.triggerZone) {
      return rectsOverlap(playerBounds, this.def.triggerZone);
    }
    if (this.def.triggerRadius != null) {
      const ownRect: Rect = {
        x: this.def.x,
        y: this.def.y,
        width: this.def.width,
        height: this.def.height,
      };
      return rectDistance(playerBounds, ownRect) <= this.def.triggerRadius;
    }
    // Default trigger: slightly expanded zone around trap
    const fallbackZone: Rect = {
      x: this.def.x - 16,
      y: this.def.y - 30,
      width: this.def.width + 32,
      height: this.def.height + 36,
    };
    return rectsOverlap(playerBounds, fallbackZone);
  }

  protected isPlayerStandingOn(player: Player, rect: Rect): boolean {
    if (!player.alive) return false;
    const withinX = player.x + player.width > rect.x + 2 && player.x < rect.x + rect.width - 2;
    if (player.gravityDir === -1) {
      const ceilingFootY = player.y;
      const onUnderside = Math.abs(ceilingFootY - (rect.y + rect.height)) <= 3 && player.vy <= 0;
      return withinX && onUnderside;
    }
    const footY = player.y + player.height;
    const onTop = Math.abs(footY - rect.y) <= 3 && player.vy >= 0;
    return withinX && onTop;
  }

  protected drawWarningMark(ctx: CanvasRenderingContext2D, cx: number, cy: number, progress: number): void {
    ctx.save();
    const pop = 0.85 + Math.sin(Math.min(1, progress * 2) * Math.PI) * 0.25;
    ctx.translate(cx, cy);
    ctx.scale(pop, pop);
    ctx.fillStyle = GAME_CONFIG.COLORS.DANGER;
    ctx.font = '900 26px "Oswald", "Montserrat", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, 0);
    ctx.restore();
  }
}
