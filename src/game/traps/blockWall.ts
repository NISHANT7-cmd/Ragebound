import { Rect } from '../types';
import { Player } from '../entities/player';
import { BaseTrap, TrapContext } from './trapBase';
import { drawGeometricBlock } from '../worldTheme';
import { rectsOverlap } from '../engine/collision';

type WallPhase =
  | 'dormant'
  | 'warning'
  | 'emerging'
  | 'moving'
  | 'paused'
  | 'settled'
  | 'vanished'
  | 'open'
  | 'patrolMove'
  | 'patrolPause';

export class BlockWallTrap extends BaseTrap {
  private phase: WallPhase = 'dormant';
  private curX = 0;
  private curY = 0;
  private prevX = 0;
  private prevY = 0;
  private progress = 0;
  private phaseTimer = 0;
  private flashTimer = 0;
  private pausedOnce = false;
  private ghostTimer = 0;
  private patrolDir: 1 | -1 = 1;

  constructor(def: BaseTrap['def']) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    const mode = this.def.blockWallMode ?? 'advance';
    this.progress = 0;
    this.phaseTimer = 0;
    this.flashTimer = 0;
    this.pausedOnce = false;
    this.ghostTimer = 0;
    this.patrolDir = this.def.initialDir ?? this.def.moveDir ?? 1;

    if (mode === 'emergeFloor') {
      this.curX = this.def.x;
      this.curY = this.def.y + this.def.height;
      this.phase = 'dormant';
    } else if (mode === 'dropCeiling') {
      this.curX = this.def.x;
      this.curY = this.def.y - this.def.height;
      this.phase = 'dormant';
    } else if (mode === 'patrol') {
      this.curX = this.def.x;
      this.curY = this.def.y;
      if (!this.def.triggerZone && this.def.triggerRadius == null && this.def.triggerCondition !== 'chain') {
        this.phase = 'patrolMove';
        this.lifecycleState = 'ACTIVE';
        this.active = true;
      } else {
        this.phase = 'dormant';
      }
    } else {
      this.curX = this.def.x;
      this.curY = this.def.y;
      this.phase = 'dormant';
    }

    this.prevX = this.curX;
    this.prevY = this.curY;
  }

  public override triggerExternally(ctx: TrapContext): void {
    if (!this.triggered) {
      super.triggerExternally(ctx);
      this.startWall(ctx);
    }
  }

  private startWall(ctx: TrapContext): void {
    const mode = this.def.blockWallMode ?? 'advance';
    this.phaseTimer = 0;
    this.flashTimer = 0.28;
    if (mode === 'emergeFloor' || mode === 'dropCeiling') {
      this.phase = 'emerging';
      this.lifecycleState = 'EMERGING';
      ctx.audio.playBlockWallEmerge();
    } else if (mode === 'openTemp') {
      this.phase = 'open';
      this.lifecycleState = 'ACTIVE';
      this.active = true;
      ctx.audio.playBlockMove();
    } else if (mode === 'patrol') {
      this.phase = 'patrolMove';
      this.lifecycleState = 'ACTIVE';
      this.active = true;
      ctx.audio.playBlockMove();
    } else if (mode === 'tempVanish') {
      this.phase = 'warning';
      this.lifecycleState = 'TRIGGERED';
      ctx.audio.playBlockMove();
    } else {
      this.phase = 'moving';
      this.lifecycleState = 'ACTIVE';
      this.active = true;
      ctx.audio.playBlockWallEmerge();
    }
  }

  private getTravel(): number {
    if (this.def.travelDistance != null) return Math.max(10, this.def.travelDistance);
    const mode = this.def.blockWallMode ?? 'advance';
    if (mode === 'emergeFloor' || mode === 'dropCeiling') return this.def.height;
    const dx = Math.abs((this.def.targetX ?? this.def.x) - this.def.x);
    const dy = Math.abs((this.def.targetY ?? this.def.y) - this.def.y);
    return Math.max(10, Math.hypot(dx, dy) || 180);
  }

  public update(dt: number, ctx: TrapContext): void {
    this.prevX = this.curX;
    this.prevY = this.curY;

    if (this.flashTimer > 0) this.flashTimer = Math.max(0, this.flashTimer - dt);
    if (this.ghostTimer > 0) this.ghostTimer = Math.max(0, this.ghostTimer - dt);

    const mode = this.def.blockWallMode ?? 'advance';

    if (this.phase === 'dormant') {
      if (this.shouldActivate(ctx)) {
        this.triggered = true;
        this.lifecycleState = 'TRIGGERED';
        this.fireChain(ctx);
        this.startWall(ctx);
      }
      return;
    }

    this.phaseTimer += dt;

    if (this.phase === 'warning') {
      const warnDur = Math.max(0.18, this.def.activationDelay ?? 0.28);
      if (this.phaseTimer >= warnDur) {
        this.phase = 'vanished';
        this.phaseTimer = 0;
        this.lifecycleState = 'ACTIVE';
        this.active = true;
        this.ghostTimer = this.def.reappearDelay ?? 2.6;
        ctx.audio.playBlockCollapse();
      }
      return;
    }

    if (this.phase === 'vanished') {
      if (mode === 'tempVanish') {
        const reopenDur = this.def.reappearDelay ?? 2.6;
        if (this.phaseTimer >= reopenDur) {
          // Never reform on top of the player — wait cleanly until player clears wall footprint
          const wallRect: Rect = {
            x: this.curX,
            y: this.curY,
            width: this.def.width,
            height: this.def.height,
          };
          if (!ctx.player.alive || !rectsOverlap(ctx.player.getBounds(), wallRect)) {
            this.phase = 'dormant';
            this.triggered = false;
            this.phaseTimer = 0;
            this.flashTimer = 0.26;
            ctx.audio.playBlockLand();
          }
        }
      }
      return;
    }

    if (this.phase === 'patrolPause') {
      const pauseDur = this.def.pauseDuration ?? 0.65;
      if (this.phaseTimer >= pauseDur) {
        this.phase = 'patrolMove';
        this.phaseTimer = 0;
        this.flashTimer = 0.16;
        ctx.audio.playBlockMove();
      }
      return;
    }

    if (this.phase === 'patrolMove') {
      const axis = this.def.patrolAxis ?? (this.def.moveMinY != null || this.def.moveMaxY != null ? 'y' : 'x');
      const speed = this.def.speed ?? 105;

      if (axis === 'y') {
        const minY = this.def.moveMinY ?? this.def.y - 110;
        const maxY = this.def.moveMaxY ?? this.def.y;
        this.curY += this.patrolDir * speed * dt;
        if (this.curY >= maxY) {
          this.curY = maxY;
          this.patrolDir = -1;
          this.phase = 'patrolPause';
          this.phaseTimer = 0;
          ctx.audio.playBlockLand();
        } else if (this.curY <= minY) {
          this.curY = minY;
          this.patrolDir = 1;
          this.phase = 'patrolPause';
          this.phaseTimer = 0;
          ctx.audio.playBlockLand();
        }
      } else {
        const minX = this.def.moveMinX ?? this.def.x;
        const maxX = this.def.moveMaxX ?? this.def.x + 150;
        this.curX += this.patrolDir * speed * dt;
        if (this.curX >= maxX) {
          this.curX = maxX;
          this.patrolDir = -1;
          this.phase = 'patrolPause';
          this.phaseTimer = 0;
          ctx.audio.playBlockLand();
        } else if (this.curX <= minX) {
          this.curX = minX;
          this.patrolDir = 1;
          this.phase = 'patrolPause';
          this.phaseTimer = 0;
          ctx.audio.playBlockLand();
        }
      }
      return;
    }

    if (this.phase === 'emerging') {
      const emergeDur = Math.max(0.12, this.def.emergeDuration ?? 0.24);
      this.progress = Math.min(1, this.phaseTimer / emergeDur);
      if (mode === 'emergeFloor') {
        this.curY = this.def.y + this.def.height * (1 - this.progress);
      } else {
        this.curY = this.def.y - this.def.height * (1 - this.progress);
      }
      if (this.progress >= 1) {
        this.curY = this.def.y;
        this.phase = 'settled';
        this.lifecycleState = 'ACTIVE';
        this.active = true;
        ctx.triggerShake(4, 0.12);
        ctx.audio.playBlockLand();
      }
      return;
    }

    if (this.phase === 'open') {
      const targetX = this.def.targetX ?? this.def.x;
      const targetY = this.def.targetY ?? this.def.y - this.def.height - 20;
      const openDur = this.def.duration ?? 2.2;
      const moveSpeed = this.def.speed ?? 260;

      if (this.phaseTimer < openDur) {
        const dx = targetX - this.curX;
        const dy = targetY - this.curY;
        const d = Math.hypot(dx, dy);
        if (d > 2) {
          const step = Math.min(d, moveSpeed * dt);
          this.curX += (dx / d) * step;
          this.curY += (dy / d) * step;
        }
      } else {
        const dx = this.def.x - this.curX;
        const dy = this.def.y - this.curY;
        const d = Math.hypot(dx, dy);
        if (d > 2) {
          const step = Math.min(d, moveSpeed * 0.75 * dt);
          this.curX += (dx / d) * step;
          this.curY += (dy / d) * step;
        } else {
          this.curX = this.def.x;
          this.curY = this.def.y;
          this.phase = 'dormant';
          this.triggered = false;
        }
      }
      return;
    }

    if (this.phase === 'paused') {
      const pauseDur = this.def.pauseDuration ?? 0.45;
      if (this.phaseTimer >= pauseDur) {
        this.phase = 'moving';
        this.phaseTimer = 0;
        this.flashTimer = 0.25;
        ctx.audio.playBlockMove();
      }
      return;
    }

    if (this.phase === 'moving') {
      const travel = this.getTravel();
      const baseSpeed = this.def.speed ?? 130;
      const speed = this.pausedOnce && this.def.boostSpeed ? this.def.boostSpeed : baseSpeed;

      const hasTargetY = this.def.targetY != null && this.def.targetY !== this.def.y;
      this.progress = Math.min(1, this.progress + (speed * dt) / Math.max(1, travel));

      if (hasTargetY && (this.def.targetX == null || this.def.targetX === this.def.x)) {
        this.curY = this.def.y + (this.def.targetY! - this.def.y) * this.progress;
      } else {
        const dir = this.def.moveDir ?? (this.def.targetX != null && this.def.targetX < this.def.x ? -1 : 1);
        this.curX = this.def.x + dir * travel * this.progress;
      }

      if (mode === 'pauseResume' && !this.pausedOnce && this.progress >= 0.42) {
        this.pausedOnce = true;
        this.phase = 'paused';
        this.phaseTimer = 0;
        ctx.audio.playBlockLand();
        return;
      }

      if (mode === 'fakeVanish' && this.progress >= 0.72) {
        this.phase = 'vanished';
        this.ghostTimer = 0.35;
        ctx.audio.playBlockCollapse();
        return;
      }

      if (this.progress >= 1) {
        this.phase = 'settled';
        ctx.triggerShake(4, 0.12);
        ctx.audio.playBlockLand();
      }
    }
  }

  public override getSolidRects(): Rect[] {
    const mode = this.def.blockWallMode ?? 'advance';
    if (this.phase === 'vanished') return [];
    if (this.phase === 'dormant') {
      if (this.def.startsHidden || mode === 'emergeFloor' || mode === 'dropCeiling') return [];
      return [{ x: this.curX, y: this.curY, width: this.def.width, height: this.def.height }];
    }
    if (this.phase === 'emerging' && this.progress < 0.3) return [];
    return [{ x: this.curX, y: this.curY, width: this.def.width, height: this.def.height }];
  }

  public override getCarryDelta(player: Player): { dx: number; dy: number } | null {
    if (this.phase === 'vanished') return null;
    const prevRect: Rect = {
      x: this.prevX,
      y: this.prevY,
      width: this.def.width,
      height: this.def.height,
    };
    if (this.isPlayerStandingOn(player, prevRect)) {
      const dx = this.curX - this.prevX;
      const dy = this.curY - this.prevY;
      if (dx !== 0 || dy !== 0) {
        return { dx, dy };
      }
    }
    return null;
  }

  public override getHazardRects(): Rect[] {
    if (!this.def.crushHazard) return [];

    if (this.phase === 'patrolMove') {
      const axis = this.def.patrolAxis ?? (this.def.moveMinY != null || this.def.moveMaxY != null ? 'y' : 'x');
      if (axis === 'y') {
        const edgeH = 9;
        const edgeY = this.patrolDir > 0 ? this.curY + this.def.height - edgeH + 2 : this.curY - 2;
        return [
          {
            x: this.curX + 6,
            y: edgeY,
            width: Math.max(8, this.def.width - 12),
            height: edgeH,
          },
        ];
      }
      const edgeW = 9;
      const edgeX = this.patrolDir > 0 ? this.curX + this.def.width - edgeW + 2 : this.curX - 2;
      return [
        {
          x: edgeX,
          y: this.curY + 6,
          width: edgeW,
          height: Math.max(8, this.def.height - 12),
        },
      ];
    }

    if (this.phase !== 'moving') return [];
    const dir = this.def.moveDir ?? (this.def.targetX != null && this.def.targetX < this.def.x ? -1 : 1);
    const edgeWidth = 10;
    const edgeX = dir > 0 ? this.curX + this.def.width - edgeWidth + 2 : this.curX - 2;
    return [
      {
        x: edgeX,
        y: this.curY + 6,
        width: edgeWidth,
        height: Math.max(8, this.def.height - 12),
      },
    ];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const mode = this.def.blockWallMode ?? 'advance';

    if (this.phase === 'vanished') {
      if (mode === 'tempVanish') {
        const reopenDur = this.def.reappearDelay ?? 2.6;
        const remaining = Math.max(0, reopenDur - this.phaseTimer);
        const pulse = remaining < 0.55 ? 0.35 + Math.abs(Math.sin(this.phaseTimer * 22)) * 0.45 : 0.32;
        drawGeometricBlock(
          ctx,
          { x: this.curX, y: this.curY, width: this.def.width, height: this.def.height },
          'ghost',
          { alpha: pulse }
        );
      } else if (this.ghostTimer > 0) {
        drawGeometricBlock(
          ctx,
          { x: this.curX, y: this.curY, width: this.def.width, height: this.def.height },
          'ghost',
          { alpha: (this.ghostTimer / 0.35) * 0.85 }
        );
      }
      return;
    }

    if (this.phase === 'dormant' && (this.def.startsHidden || mode === 'emergeFloor' || mode === 'dropCeiling')) {
      return;
    }

    const shudder = this.phase === 'warning' ? Math.sin(this.phaseTimer * 75) * 2.4 : 0;
    const isDangerous = Boolean(
      this.def.crushHazard && (this.phase === 'moving' || this.phase === 'patrolMove')
    );
    const variant = isDangerous
      ? 'hazard'
      : mode === 'tempVanish'
        ? 'teleport'
        : this.def.blockStyle ?? 'purple';

    drawGeometricBlock(
      ctx,
      { x: this.curX + shudder, y: this.curY, width: this.def.width, height: this.def.height },
      variant,
      {
        alpha: this.phase === 'emerging' ? 0.4 + 0.6 * this.progress : 1,
        flash: this.phase === 'warning' ? 0.6 : this.flashTimer > 0 ? this.flashTimer / 0.28 : 0,
      }
    );
  }
}
