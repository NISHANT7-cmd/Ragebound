import { Rect } from '../types';
import { Player } from '../entities/player';
import { BaseTrap, TrapContext } from './trapBase';
import { drawGeometricBlock, isBlockWorldActive } from '../worldTheme';
import { rectsOverlap } from '../engine/collision';

export class MovingBlockTrap extends BaseTrap {
  private curX = 0;
  private curY = 0;
  private prevX = 0;
  private prevY = 0;
  private dx = 0;
  private dy = 0;

  private dir: 1 | -1 = 1;
  private waypointIdx = 0;
  private moving = false;
  private speedMult = 1;
  private pauseTimer = 0;
  private emergeProgress = 0;
  private flashTimer = 0;
  private secondTriggered = false;
  private hasReversed = false;
  private activeElapsed = 0;
  private soundPlayed = false;
  private visible = true;

  constructor(def: BaseTrap['def']) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.curX = this.def.x;
    this.curY = this.def.y;
    this.prevX = this.def.x;
    this.prevY = this.def.y;
    this.dx = 0;
    this.dy = 0;
    this.dir = this.def.initialDir ?? 1;
    this.waypointIdx = 0;
    this.speedMult = 1;
    this.pauseTimer = 0;
    this.emergeProgress = this.def.startsHidden || this.def.isHazard ? 0 : 1;
    this.flashTimer = 0;
    this.secondTriggered = false;
    this.hasReversed = false;
    this.activeElapsed = 0;
    this.soundPlayed = false;
    this.visible = !this.def.startsHidden;

    const mode = this.def.blockMoveMode ?? 'steady';
    const startsMoving =
      !this.def.startsHidden &&
      !this.def.isHazard &&
      (mode === 'steady' || mode === 'stopOnApproach' || mode === 'reverse' || mode === 'accelerate') &&
      this.def.triggerCondition !== 'chain';

    this.moving = startsMoving;
    if (startsMoving) {
      this.lifecycleState = 'ACTIVE';
      this.active = true;
    }
  }

  public override triggerExternally(ctx: TrapContext): void {
    if (!this.triggered) {
      super.triggerExternally(ctx);
      this.onActivated(ctx);
    } else if (this.def.blockMoveMode === 'reverse' && !this.hasReversed) {
      this.hasReversed = true;
      this.dir = this.dir === 1 ? -1 : 1;
      this.pauseTimer = this.def.pauseDuration ?? 0.14;
      this.flashTimer = 0.25;
      ctx.audio.playBlockMove();
    } else if (this.def.blockMoveMode === 'accelerate' && !this.secondTriggered) {
      this.secondTriggered = true;
      this.speedMult = (this.def.boostSpeed ?? (this.def.speed ?? 120) * 1.9) / Math.max(1, this.def.speed ?? 120);
      this.flashTimer = 0.28;
      ctx.audio.playBlockMove();
    }
  }

  private onActivated(ctx: TrapContext): void {
    this.visible = true;
    this.flashTimer = 0.3;
    const mode = this.def.blockMoveMode ?? 'steady';

    if (this.def.startsHidden || this.def.isHazard) {
      this.lifecycleState = 'EMERGING';
      this.emergeProgress = 0;
      if (this.def.isHazard) {
        ctx.audio.playBlockWallEmerge();
      } else {
        ctx.audio.playBlockTeleport();
      }
      return;
    }

    if (mode === 'stopOnApproach') {
      this.moving = false;
      ctx.audio.playBlockLand();
      return;
    }

    if (mode === 'startOnTouch' || mode === 'antiGravity' || mode === 'followBrief') {
      this.pauseTimer = this.def.pauseDuration ?? 0.12;
      this.moving = true;
      this.lifecycleState = 'ACTIVE';
      this.active = true;
      ctx.audio.playBlockMove();
      return;
    }

    if (mode === 'reverse' && !this.hasReversed) {
      this.hasReversed = true;
      this.pauseTimer = this.def.pauseDuration ?? 0.14;
      this.dir = this.dir === 1 ? -1 : 1;
      ctx.audio.playBlockMove();
      return;
    }

    if (mode === 'accelerate') {
      this.speedMult = (this.def.boostSpeed ?? (this.def.speed ?? 120) * 1.85) / Math.max(1, this.def.speed ?? 120);
      ctx.audio.playBlockMove();
    }
  }

  public update(dt: number, ctx: TrapContext): void {
    this.prevX = this.curX;
    this.prevY = this.curY;
    this.dx = 0;
    this.dy = 0;

    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
    }

    const mode = this.def.blockMoveMode ?? 'steady';
    const currentRect = this.getCurrentRect();
    const playerStanding = this.visible && !this.def.isHazard && this.isPlayerStandingOn(ctx.player, currentRect);

    // Trigger detection
    if (!this.triggered) {
      let fire = false;
      if (mode === 'startOnTouch' && !this.def.triggerZone) {
        fire = playerStanding;
      } else if (this.def.triggerZone || this.def.triggerRadius != null || this.def.triggerCondition) {
        fire = this.shouldActivate(ctx);
      }
      if (fire) {
        this.triggered = true;
        this.lifecycleState = 'TRIGGERED';
        this.timer = 0;
        this.fireChain(ctx);
        this.onActivated(ctx);
      }
    }

    // Secondary trigger zone (e.g., accelerate or reverse mid-ride)
    if (
      this.triggered &&
      !this.secondTriggered &&
      this.def.secondTriggerZone &&
      ctx.player.alive &&
      rectsOverlap(ctx.player.getBounds(), this.def.secondTriggerZone)
    ) {
      this.secondTriggered = true;
      this.flashTimer = 0.28;
      if (this.def.boostSpeed) {
        const baseSpeed = Math.max(1, this.def.speed ?? 120);
        this.speedMult = this.def.boostSpeed / baseSpeed;
      } else {
        this.dir = this.dir === 1 ? -1 : 1;
      }
      ctx.audio.playBlockMove();
    }

    // Emerging phase (hidden reveal or hazard ambush)
    if (this.lifecycleState === 'EMERGING') {
      const emergeDur = Math.max(0.08, this.def.emergeDuration ?? 0.2);
      this.emergeProgress = Math.min(1, this.emergeProgress + dt / emergeDur);
      if (this.emergeProgress >= 1) {
        this.lifecycleState = 'ACTIVE';
        this.active = true;
        this.moving = true;
        this.pauseTimer = this.def.activationDelay ?? 0;
        if (!this.soundPlayed) {
          this.soundPlayed = true;
          ctx.audio.playBlockMove();
        }
      }
      return;
    }

    if (!this.moving) return;

    if (this.pauseTimer > 0) {
      this.pauseTimer = Math.max(0, this.pauseTimer - dt);
      return;
    }

    this.activeElapsed += dt;
    const speed = (this.def.speed ?? 120) * this.speedMult;

    if (mode === 'followBrief') {
      const maxDur = this.def.duration ?? 1.4;
      if (this.activeElapsed <= maxDur) {
        const targetCenterX = ctx.player.x + ctx.player.width * 0.5;
        const myCenterX = this.curX + this.def.width * 0.5;
        const diff = targetCenterX - myCenterX;
        if (Math.abs(diff) > 6) {
          const step = Math.sign(diff) * Math.min(Math.abs(diff), speed * dt);
          this.curX += step;
          if (this.def.moveMinX != null) this.curX = Math.max(this.def.moveMinX, this.curX);
          if (this.def.moveMaxX != null) this.curX = Math.min(this.def.moveMaxX, this.curX);
        }
      }
    } else if (this.def.waypoints && this.def.waypoints.length >= 2) {
      const target = this.def.waypoints[this.waypointIdx];
      const toX = target.x - this.curX;
      const toY = target.y - this.curY;
      const dist = Math.hypot(toX, toY);
      const step = speed * dt;
      if (dist <= step || dist < 1) {
        this.curX = target.x;
        this.curY = target.y;
        this.waypointIdx = (this.waypointIdx + 1) % this.def.waypoints.length;
        if (this.def.pauseDuration && this.def.pauseDuration > 0) {
          this.pauseTimer = this.def.pauseDuration;
        }
      } else {
        this.curX += (toX / dist) * step;
        this.curY += (toY / dist) * step;
      }
    } else if (mode === 'antiGravity' || (this.def.moveMinY != null && this.def.moveMaxY != null && this.def.moveMinX == null)) {
      const minY = this.def.moveMinY ?? this.def.y - 110;
      const maxY = this.def.moveMaxY ?? this.def.y;
      this.curY += this.dir * speed * dt;
      if (this.curY <= minY) {
        this.curY = minY;
        this.dir = 1;
        if (this.def.pauseDuration) this.pauseTimer = this.def.pauseDuration;
      } else if (this.curY >= maxY) {
        this.curY = maxY;
        this.dir = -1;
        if (this.def.pauseDuration) this.pauseTimer = this.def.pauseDuration;
      }
    } else {
      const minX = this.def.moveMinX ?? this.def.x;
      const maxX = this.def.moveMaxX ?? this.def.x + (this.def.travelDistance ?? 140);
      if (maxX > minX) {
        this.curX += this.dir * speed * dt;
        if (this.curX >= maxX) {
          this.curX = maxX;
          this.dir = -1;
          if (this.def.pauseDuration) this.pauseTimer = this.def.pauseDuration;
        } else if (this.curX <= minX) {
          this.curX = minX;
          this.dir = 1;
          if (this.def.pauseDuration) this.pauseTimer = this.def.pauseDuration;
        }
      }
      if (this.def.moveMinY != null && this.def.moveMaxY != null && this.def.moveMaxY > this.def.moveMinY) {
        const ratio = maxX > minX ? (this.curX - minX) / (maxX - minX) : 0;
        this.curY = this.def.moveMinY + (this.def.moveMaxY - this.def.moveMinY) * ratio;
      }
    }

    this.dx = this.curX - this.prevX;
    this.dy = this.curY - this.prevY;
  }

  private getCurrentRect(): Rect {
    return {
      x: this.curX,
      y: this.curY,
      width: this.def.width,
      height: this.def.height,
    };
  }

  public override getSolidRects(): Rect[] {
    if (!this.visible || this.def.isHazard) return [];
    if (this.lifecycleState === 'EMERGING' && this.emergeProgress < 0.5) return [];
    return [this.getCurrentRect()];
  }

  public override getHazardRects(): Rect[] {
    if (!this.def.isHazard) return [];
    if (this.lifecycleState !== 'ACTIVE' && !(this.lifecycleState === 'EMERGING' && this.emergeProgress >= 0.78)) {
      return [];
    }
    const pad = 4;
    return [
      {
        x: this.curX + pad,
        y: this.curY + pad,
        width: Math.max(6, this.def.width - pad * 2),
        height: Math.max(6, this.def.height - pad * 2),
      },
    ];
  }

  public override getCarryDelta(player: Player): { dx: number; dy: number } | null {
    if (!this.visible || this.def.isHazard) return null;
    if (this.dx === 0 && this.dy === 0) return null;
    const prevRect: Rect = {
      x: this.prevX,
      y: this.prevY,
      width: this.def.width,
      height: this.def.height,
    };
    if (this.isPlayerStandingOn(player, prevRect)) {
      return { dx: this.dx, dy: this.dy };
    }
    return null;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    // Concealed hazard block disguised as decorative purple wall until triggered
    if (this.def.isHazard && this.lifecycleState === 'DORMANT') {
      if (this.def.startsHidden) return;
      drawGeometricBlock(ctx, this.getCurrentRect(), 'purple', { seamless: this.def.seamless });
      return;
    }

    if (!this.visible) return;

    const scale = this.lifecycleState === 'EMERGING' ? 0.4 + 0.6 * this.emergeProgress : 1;
    const w = this.def.width * scale;
    const h = this.def.height * scale;
    const drawRect: Rect = {
      x: this.curX + (this.def.width - w) * 0.5,
      y: this.curY + (this.def.height - h) * 0.5,
      width: w,
      height: h,
    };

    const variant = this.def.isHazard
      ? 'hazard'
      : this.def.blockStyle ?? (isBlockWorldActive() ? 'moving' : 'platform');

    drawGeometricBlock(ctx, drawRect, variant, {
      alpha: this.lifecycleState === 'EMERGING' ? 0.45 + 0.55 * this.emergeProgress : 1,
      flash: this.flashTimer > 0 ? this.flashTimer / 0.3 : 0,
      seamless: this.def.seamless,
    });

    // Subtle directional chevron accent inside moving platforms so players feel motion direction
    if (!this.def.isHazard && this.def.width >= 44 && this.def.height >= 16 && scale >= 0.9) {
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.38)';
      ctx.lineWidth = 1.6;
      const cx = drawRect.x + drawRect.width * 0.5;
      const cy = drawRect.y + drawRect.height * 0.5 + 1;
      const arrowDir = Math.abs(this.dx) >= Math.abs(this.dy) ? (this.dir >= 0 ? 1 : -1) : 0;
      ctx.beginPath();
      if (arrowDir !== 0) {
        ctx.moveTo(cx - 4 * arrowDir, cy - 3.5);
        ctx.lineTo(cx + 3 * arrowDir, cy);
        ctx.lineTo(cx - 4 * arrowDir, cy + 3.5);
      } else {
        const vd = this.dir >= 0 ? 1 : -1;
        ctx.moveTo(cx - 4, cy - 2 * vd);
        ctx.lineTo(cx, cy + 3 * vd);
        ctx.lineTo(cx + 4, cy - 2 * vd);
      }
      ctx.stroke();
      ctx.restore();
    }
  }
}
