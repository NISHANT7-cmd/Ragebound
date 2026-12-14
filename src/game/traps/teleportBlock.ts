import { Point, Rect } from '../types';
import { BaseTrap, TrapContext } from './trapBase';
import { drawGeometricBlock } from '../worldTheme';

export class TeleportBlockTrap extends BaseTrap {
  private curX = 0;
  private curY = 0;
  private ghostPos: Point | null = null;
  private ghostTimer = 0;
  private visible = true;
  private flashTimer = 0;
  private swapIdx = 0;
  private swapTimer = 0;
  private hasTeleported = false;
  private animTime = 0;

  constructor(def: BaseTrap['def']) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.curX = this.def.x;
    this.curY = this.def.y;
    this.ghostPos = null;
    this.ghostTimer = 0;
    this.flashTimer = 0;
    this.swapIdx = 0;
    this.swapTimer = 0;
    this.hasTeleported = false;
    this.animTime = 0;

    const mode = this.def.teleportBlockMode ?? 'fleeOnApproach';
    this.visible =
      this.def.startsHidden != null
        ? !this.def.startsHidden
        : mode !== 'appearUnderPlayer' && mode !== 'formBridge';
  }

  public override triggerExternally(ctx: TrapContext): void {
    if (!this.triggered) {
      super.triggerExternally(ctx);
      this.executeTeleport(ctx);
    } else if ((this.def.teleportBlockMode ?? 'fleeOnApproach') === 'swap') {
      this.executeTeleport(ctx);
    }
  }

  private getNextDestination(): Point | null {
    const mode = this.def.teleportBlockMode ?? 'fleeOnApproach';
    if (mode === 'swap') {
      const points: Point[] =
        this.def.waypoints && this.def.waypoints.length >= 2
          ? this.def.waypoints
          : [
              { x: this.def.x, y: this.def.y },
              { x: this.def.targetX ?? this.def.x + 120, y: this.def.targetY ?? this.def.y },
            ];
      const nextIdx = (this.swapIdx + 1) % points.length;
      return points[nextIdx];
    }

    if (mode === 'formBridge' && !this.visible && this.def.showDestinationCue) {
      return { x: this.def.targetX ?? this.def.x, y: this.def.targetY ?? this.def.y };
    }

    if (mode === 'fleeOnApproach' && this.def.showDestinationCue) {
      if (this.def.waypoints && this.def.waypoints.length >= 2) {
        const nextIdx = (this.swapIdx + 1) % this.def.waypoints.length;
        return this.def.waypoints[nextIdx];
      }
      if (this.def.targetX != null || this.def.targetY != null) {
        if (!this.hasTeleported) {
          return { x: this.def.targetX ?? this.def.x, y: this.def.targetY ?? this.def.y };
        }
      }
    }

    return null;
  }

  private executeTeleport(ctx: TrapContext): void {
    const mode = this.def.teleportBlockMode ?? 'fleeOnApproach';
    if (this.visible) {
      this.ghostPos = { x: this.curX, y: this.curY };
      this.ghostTimer = 0.34;
    }

    if (mode === 'appearUnderPlayer') {
      this.curX = this.def.targetX ?? Math.round(ctx.player.x - this.def.width * 0.35);
      this.curY = this.def.targetY ?? Math.round(ctx.player.y + ctx.player.height + 12);
      this.visible = true;
    } else if (mode === 'behindPlayer') {
      const dir = ctx.player.facing >= 0 ? -1 : 1;
      this.curX = this.def.targetX ?? Math.round(ctx.player.x + dir * (this.def.width + 26));
      this.curY = this.def.targetY ?? this.def.y;
      this.visible = true;
    } else if (mode === 'formBridge') {
      this.curX = this.def.targetX ?? this.def.x;
      this.curY = this.def.targetY ?? this.def.y;
      this.visible = true;
    } else if (mode === 'swap') {
      const points: Point[] =
        this.def.waypoints && this.def.waypoints.length >= 2
          ? this.def.waypoints
          : [
              { x: this.def.x, y: this.def.y },
              { x: this.def.targetX ?? this.def.x + 120, y: this.def.targetY ?? this.def.y },
            ];
      this.swapIdx = (this.swapIdx + 1) % points.length;
      this.curX = points[this.swapIdx].x;
      this.curY = points[this.swapIdx].y;
      this.visible = true;
    } else {
      // fleeOnApproach
      if (this.def.targetX == null && this.def.targetY == null && !this.def.waypoints) {
        this.visible = false;
      } else if (this.def.waypoints && this.def.waypoints.length >= 2) {
        this.swapIdx = (this.swapIdx + 1) % this.def.waypoints.length;
        this.curX = this.def.waypoints[this.swapIdx].x;
        this.curY = this.def.waypoints[this.swapIdx].y;
        this.visible = true;
      } else {
        this.curX = this.def.targetX ?? this.def.x;
        this.curY = this.def.targetY ?? this.def.y;
        this.visible = true;
      }
    }

    this.hasTeleported = true;
    this.lifecycleState = 'ACTIVE';
    this.active = true;
    this.flashTimer = 0.36;
    ctx.audio.playBlockTeleport();
  }

  public update(dt: number, ctx: TrapContext): void {
    this.animTime += dt;
    if (this.ghostTimer > 0) {
      this.ghostTimer = Math.max(0, this.ghostTimer - dt);
      if (this.ghostTimer <= 0) this.ghostPos = null;
    }
    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
    }

    const mode = this.def.teleportBlockMode ?? 'fleeOnApproach';

    if (!this.triggered && this.shouldActivate(ctx)) {
      this.triggered = true;
      this.lifecycleState = 'TRIGGERED';
      this.fireChain(ctx);
      this.executeTeleport(ctx);
      return;
    }

    // Periodic swap if duration is configured
    if (mode === 'swap' && this.def.duration && this.def.duration > 0) {
      if (this.triggered || !this.def.triggerZone) {
        this.swapTimer += dt;
        if (this.swapTimer >= this.def.duration) {
          this.swapTimer = 0;
          this.executeTeleport(ctx);
        }
      }
    }

    // Optional second flee if player approaches the new position of a multi-waypoint flee block
    if (
      mode === 'fleeOnApproach' &&
      this.hasTeleported &&
      this.def.waypoints &&
      this.def.waypoints.length >= 3 &&
      this.swapIdx < this.def.waypoints.length - 1
    ) {
      const dist = Math.hypot(
        ctx.player.x + ctx.player.width * 0.5 - (this.curX + this.def.width * 0.5),
        ctx.player.y + ctx.player.height * 0.5 - (this.curY + this.def.height * 0.5)
      );
      if (dist <= (this.def.triggerRadius ?? 56)) {
        this.executeTeleport(ctx);
      }
    }
  }

  public override getSolidRects(): Rect[] {
    if (!this.visible) return [];
    return [
      {
        x: this.curX,
        y: this.curY,
        width: this.def.width,
        height: this.def.height,
      },
    ];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const mode = this.def.teleportBlockMode ?? 'fleeOnApproach';
    const isAboutToSwap =
      mode === 'swap' &&
      this.def.duration != null &&
      this.def.duration > 0 &&
      (this.triggered || !this.def.triggerZone) &&
      this.def.duration - this.swapTimer <= 0.36;

    // Clear destination visual cue (pulsing dashed earthen-amber frame + corner brackets)
    const nextDest = this.getNextDestination();
    if (nextDest && (mode === 'swap' || this.def.showDestinationCue)) {
      const pulse = isAboutToSwap
        ? 0.52 + Math.abs(Math.sin(this.animTime * 22)) * 0.42
        : 0.24 + Math.sin(this.animTime * 4) * 0.1;

      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = isAboutToSwap ? '#F59E0B' : '#D98A36';
      ctx.lineWidth = isAboutToSwap ? 2.4 : 1.6;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(nextDest.x + 1, nextDest.y + 1, this.def.width - 2, this.def.height - 2);
      ctx.setLineDash([]);

      // Corner anchor ticks so the destination silhouette is unmistakable
      const tick = 7;
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      // Top-left
      ctx.moveTo(nextDest.x, nextDest.y + tick);
      ctx.lineTo(nextDest.x, nextDest.y);
      ctx.lineTo(nextDest.x + tick, nextDest.y);
      // Top-right
      ctx.moveTo(nextDest.x + this.def.width - tick, nextDest.y);
      ctx.lineTo(nextDest.x + this.def.width, nextDest.y);
      ctx.lineTo(nextDest.x + this.def.width, nextDest.y + tick);
      // Bottom-left
      ctx.moveTo(nextDest.x, nextDest.y + this.def.height - tick);
      ctx.lineTo(nextDest.x, nextDest.y + this.def.height);
      ctx.lineTo(nextDest.x + tick, nextDest.y + this.def.height);
      // Bottom-right
      ctx.moveTo(nextDest.x + this.def.width - tick, nextDest.y + this.def.height);
      ctx.lineTo(nextDest.x + this.def.width, nextDest.y + this.def.height);
      ctx.lineTo(nextDest.x + this.def.width, nextDest.y + this.def.height - tick);
      ctx.stroke();
      ctx.restore();
    }

    // Fading afterimage where the block teleported away from
    if (this.ghostPos && this.ghostTimer > 0) {
      drawGeometricBlock(
        ctx,
        {
          x: this.ghostPos.x,
          y: this.ghostPos.y,
          width: this.def.width,
          height: this.def.height,
        },
        'ghost',
        { alpha: (this.ghostTimer / 0.34) * 0.85 }
      );
    }

    if (!this.visible) return;

    const variant =
      this.def.isFakeSafe && !this.hasTeleported
        ? 'platform'
        : this.def.blockStyle ?? 'teleport';

    const preSwapTremor = isAboutToSwap ? Math.sin(this.animTime * 65) * 2.2 : 0;

    drawGeometricBlock(
      ctx,
      {
        x: this.curX + preSwapTremor,
        y: this.curY,
        width: this.def.width,
        height: this.def.height,
      },
      variant,
      {
        flash: isAboutToSwap ? 0.45 : this.flashTimer > 0 ? this.flashTimer / 0.36 : 0,
      }
    );
  }
}
