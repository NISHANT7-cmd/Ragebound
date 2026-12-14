import { Rect } from '../types';
import { Player } from '../entities/player';
import { BaseTrap, TrapContext } from './trapBase';
import { drawGeometricBlock } from '../worldTheme';

type PushWallPhase =
  | 'dormant'
  | 'warning'
  | 'emerging'
  | 'pushing'
  | 'hold'
  | 'retracting'
  | 'returningWait'
  | 'settled';

/**
 * PushWallTrap — Reusable Side-Pushing Wall & Surprise Mud Wall.
 * Emerges smoothly from the floor, ceiling, or side wall after a deterministic trigger
 * and clear reaction window, then pushes the player along a controlled path without
 * clipping or teleporting. Supports optional shadowTelegraph (moving background silhouette
 * before foreground emergence) and returnAfter (deterministic second activation).
 */
export class PushWallTrap extends BaseTrap {
  private phase: PushWallPhase = 'dormant';
  private curX = 0;
  private curY = 0;
  private prevX = 0;
  private prevY = 0;
  private phaseTimer = 0;
  private emergeProgress = 0;
  private pushProgress = 0;
  private hazardArmed = false;
  private hasReturnedOnce = false;

  constructor(def: BaseTrap['def']) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.phase = 'dormant';
    this.phaseTimer = 0;
    this.emergeProgress = 0;
    this.pushProgress = 0;
    this.hazardArmed = false;
    this.hasReturnedOnce = false;

    const emerge = this.def.emergeFrom ?? 'bottom';
    if (emerge === 'bottom') {
      this.curX = this.def.x;
      this.curY = this.def.y + this.def.height;
    } else if (emerge === 'top') {
      this.curX = this.def.x;
      this.curY = this.def.y - this.def.height;
    } else if (emerge === 'left') {
      this.curX = this.def.x - this.def.width;
      this.curY = this.def.y;
    } else if (emerge === 'right') {
      this.curX = this.def.x + this.def.width;
      this.curY = this.def.y;
    } else {
      this.curX = this.def.x;
      this.curY = this.def.y;
    }
    this.prevX = this.curX;
    this.prevY = this.curY;
  }

  public override triggerExternally(ctx: TrapContext): void {
    if (!this.triggered) {
      super.triggerExternally(ctx);
      this.beginWarning(ctx);
    }
  }

  private beginWarning(ctx: TrapContext): void {
    this.phaseTimer = 0;
    const delay = this.def.activationDelay ?? 0.24;
    if (delay > 0) {
      this.phase = 'warning';
      this.lifecycleState = 'TRIGGERED';
      ctx.audio.playBetrayalTrigger();
    } else {
      this.phase = 'emerging';
      this.lifecycleState = 'EMERGING';
      ctx.audio.playBlockWallEmerge();
    }
  }

  public update(dt: number, ctx: TrapContext): void {
    this.prevX = this.curX;
    this.prevY = this.curY;

    if (this.phase === 'dormant') {
      if (this.shouldActivate(ctx, dt)) {
        this.triggered = true;
        this.lifecycleState = 'TRIGGERED';
        this.fireChain(ctx);
        this.beginWarning(ctx);
      }
      return;
    }

    this.phaseTimer += dt;

    if (this.phase === 'warning') {
      const delay = this.def.activationDelay ?? 0.24;
      if (this.phaseTimer >= delay) {
        this.phase = 'emerging';
        this.phaseTimer = 0;
        this.lifecycleState = 'EMERGING';
        ctx.audio.playBlockWallEmerge();
      }
      return;
    }

    if (this.phase === 'emerging') {
      const emergeDur = Math.max(0.14, this.def.emergeDuration ?? 0.24);
      this.emergeProgress = Math.min(1, this.phaseTimer / emergeDur);
      const ease = 1 - Math.pow(1 - this.emergeProgress, 2);
      const emerge = this.def.emergeFrom ?? 'bottom';

      if (emerge === 'bottom') {
        this.curY = this.def.y + this.def.height * (1 - ease);
      } else if (emerge === 'top') {
        this.curY = this.def.y - this.def.height * (1 - ease);
      } else if (emerge === 'left') {
        this.curX = this.def.x - this.def.width * (1 - ease);
      } else if (emerge === 'right') {
        this.curX = this.def.x + this.def.width * (1 - ease);
      }

      if (this.emergeProgress >= 1) {
        this.curX = this.def.x;
        this.curY = this.def.y;
        this.phaseTimer = 0;
        this.lifecycleState = 'ACTIVE';
        this.active = true;
        ctx.triggerShake(3.2, 0.12);
        const travel = this.getTravelDistance();
        if (travel > 4) {
          this.phase = 'pushing';
          ctx.audio.playWallPush();
        } else {
          this.phase = 'hold';
          ctx.audio.playBlockLand();
        }
      }
      return;
    }

    if (this.phase === 'pushing') {
      const travel = this.getTravelDistance();
      const speed = this.def.pushSpeed ?? this.def.speed ?? 150;
      const dir = this.def.moveDir ?? (this.def.targetX != null && this.def.targetX < this.def.x ? -1 : 1);

      this.pushProgress = Math.min(1, this.pushProgress + (speed * dt) / Math.max(1, travel));
      this.curX = this.def.x + dir * travel * this.pushProgress;

      if (this.def.becomeHazardAfter != null && this.phaseTimer >= this.def.becomeHazardAfter) {
        this.hazardArmed = true;
      }

      if (this.pushProgress >= 1) {
        this.phase = 'hold';
        this.phaseTimer = 0;
        ctx.audio.playBlockLand();
        ctx.triggerShake(3, 0.1);
      }
      return;
    }

    if (this.phase === 'hold') {
      if (this.def.becomeHazardAfter != null && this.phaseTimer >= this.def.becomeHazardAfter) {
        this.hazardArmed = true;
      }
      if (this.def.retractAfter != null && this.phaseTimer >= this.def.retractAfter) {
        this.phase = 'retracting';
        this.phaseTimer = 0;
        this.hazardArmed = false;
        ctx.audio.playBlockMove();
      }
      return;
    }

    if (this.phase === 'retracting') {
      const speed = Math.max(100, (this.def.pushSpeed ?? this.def.speed ?? 150) * 0.85);
      const travel = this.getTravelDistance();
      if (travel > 4 && this.pushProgress > 0) {
        const dir = this.def.moveDir ?? (this.def.targetX != null && this.def.targetX < this.def.x ? -1 : 1);
        this.pushProgress = Math.max(0, this.pushProgress - (speed * dt) / Math.max(1, travel));
        this.curX = this.def.x + dir * travel * this.pushProgress;
      } else {
        // Sink cleanly back into origin surface and reset to dormant
        this.emergeProgress = Math.max(0, this.emergeProgress - dt * 3.8);
        const emerge = this.def.emergeFrom ?? 'bottom';
        if (emerge === 'bottom') {
          this.curY = this.def.y + this.def.height * (1 - this.emergeProgress);
        } else if (emerge === 'top') {
          this.curY = this.def.y - this.def.height * (1 - this.emergeProgress);
        }
        if (this.emergeProgress <= 0) {
          if (this.def.returnAfter != null && !this.hasReturnedOnce) {
            this.hasReturnedOnce = true;
            this.phase = 'returningWait';
            this.phaseTimer = 0;
            this.pushProgress = 0;
            this.emergeProgress = 0;
          } else {
            this.reset();
          }
        }
      }
      return;
    }

    if (this.phase === 'returningWait') {
      const waitDur = Math.max(0.2, this.def.returnAfter ?? 0.6);
      if (this.phaseTimer >= waitDur) {
        this.beginWarning(ctx);
      }
    }
  }

  private getTravelDistance(): number {
    if (this.def.travelDistance != null) return Math.max(0, this.def.travelDistance);
    if (this.def.targetX != null) return Math.abs(this.def.targetX - this.def.x);
    return 0;
  }

  public override getSolidRects(): Rect[] {
    if (this.phase === 'dormant' || this.phase === 'warning' || this.phase === 'returningWait') return [];
    if (this.phase === 'emerging' && this.emergeProgress < 0.25) return [];
    if (this.phase === 'retracting' && this.emergeProgress < 0.2) return [];
    return [{ x: this.curX, y: this.curY, width: this.def.width, height: this.def.height }];
  }

  public override getCarryDelta(player: Player): { dx: number; dy: number } | null {
    if (this.phase !== 'pushing' && this.phase !== 'retracting' && this.phase !== 'emerging') return null;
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

  public override getPushDelta(player: Player): { dx: number; dy: number } | null {
    if (!player.alive) return null;
    if (this.phase !== 'pushing' && this.phase !== 'retracting') return null;
    const dx = this.curX - this.prevX;
    if (Math.abs(dx) < 0.01) return null;

    // Only push if vertically aligned with the wall's body (player jumping over top clears cleanly!)
    const verticallyAligned =
      player.y + player.height > this.curY + 6 && player.y < this.curY + this.def.height - 6;
    if (!verticallyAligned) return null;

    const pLeft = player.x;
    const pRight = player.x + player.width;
    const wLeft = this.curX;
    const wRight = this.curX + this.def.width;

    if (dx > 0) {
      // Pushing rightward: check player against right face of wall
      if (pLeft <= wRight + 2 && pRight > this.prevX + this.def.width - 4) {
        const pushNeeded = Math.max(dx, wRight - pLeft + 0.5);
        return { dx: Math.min(pushNeeded, 14), dy: 0 };
      }
    } else {
      // Pushing leftward: check player against left face of wall
      if (pRight >= wLeft - 2 && pLeft < this.prevX + 4) {
        const pushNeeded = Math.min(dx, wLeft - pRight - 0.5);
        return { dx: Math.max(pushNeeded, -14), dy: 0 };
      }
    }
    return null;
  }

  public override getHazardRects(): Rect[] {
    if (!this.hazardArmed && !this.def.isHazard) return [];
    if (this.phase !== 'pushing' && this.phase !== 'hold') return [];
    return [
      {
        x: this.curX + 4,
        y: this.curY + 4,
        width: Math.max(6, this.def.width - 8),
        height: Math.max(6, this.def.height - 8),
      },
    ];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (this.phase === 'dormant' || this.phase === 'returningWait') return;

    // Clear warning tremor & cracked soil dust puff at emergence seam (plus optional looming shadow silhouette)
    if (this.phase === 'warning') {
      const delay = Math.max(0.06, this.def.activationDelay ?? 0.24);
      const t = Math.min(1, this.phaseTimer / delay);
      const emerge = this.def.emergeFrom ?? 'bottom';
      ctx.save();

      if (this.def.shadowTelegraph) {
        // Dark background silhouette sliding swiftly into alignment before foreground materialization
        const travel = this.getTravelDistance();
        const dir = this.def.moveDir ?? (this.def.targetX != null && this.def.targetX < this.def.x ? -1 : 1);
        const shadowX = this.def.x - dir * Math.min(60, Math.max(26, travel * 0.45)) * (1 - t);
        const shadowY =
          emerge === 'top'
            ? this.def.y - this.def.height * 0.35 * (1 - t)
            : emerge === 'bottom'
              ? this.def.y + this.def.height * 0.35 * (1 - t)
              : this.def.y;
        ctx.fillStyle = 'rgba(42, 20, 8, 0.42)';
        ctx.fillRect(shadowX - 3, shadowY - 3, this.def.width + 6, this.def.height + 6);
        ctx.strokeStyle = 'rgba(234, 88, 12, 0.78)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(shadowX - 2, shadowY - 2, this.def.width + 4, this.def.height + 4);
        ctx.setLineDash([]);
      }

      ctx.fillStyle = '#E6A13A';
      ctx.globalAlpha = 0.45 + 0.5 * t;
      const seamY = emerge === 'top' ? this.def.y : this.def.y + this.def.height - 4;
      ctx.fillRect(this.def.x - 2, seamY, this.def.width + 4, 5);
      for (let i = 0; i < 4; i++) {
        const px = this.def.x + ((i + 0.5) * this.def.width) / 4;
        const dir = emerge === 'top' ? 1 : -1;
        const py = seamY + dir * (4 + ((this.phaseTimer * 60 + i * 7) % 16));
        ctx.fillRect(px - 2, py, 4, 4);
      }
      ctx.restore();
      return;
    }

    const isDangerous = this.hazardArmed || Boolean(this.def.isHazard && (this.phase === 'pushing' || this.phase === 'hold'));
    const variant = isDangerous ? 'hazard' : this.def.blockStyle ?? 'moving';
    const alpha = this.phase === 'emerging' ? 0.45 + 0.55 * this.emergeProgress : 1;

    drawGeometricBlock(
      ctx,
      { x: this.curX, y: this.curY, width: this.def.width, height: this.def.height },
      variant,
      {
        alpha,
        flash: this.phase === 'pushing' ? 0.16 : 0,
      }
    );

    // Subtle directional push chevrons on side-pushing walls so player instantly reads direction
    if (this.getTravelDistance() > 4 && (this.phase === 'pushing' || this.phase === 'emerging')) {
      const dir = this.def.moveDir ?? (this.def.targetX != null && this.def.targetX < this.def.x ? -1 : 1);
      const cx = this.curX + this.def.width * 0.5;
      const cy = this.curY + this.def.height * 0.5;
      ctx.save();
      ctx.strokeStyle = isDangerous ? '#FEF08A' : '#FDE68A';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = 0.85 * alpha;
      ctx.beginPath();
      ctx.moveTo(cx - 5 * dir, cy - 8);
      ctx.lineTo(cx + 5 * dir, cy);
      ctx.lineTo(cx - 5 * dir, cy + 8);
      ctx.stroke();
      ctx.restore();
    }
  }
}
