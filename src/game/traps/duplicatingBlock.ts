import { DuplicateCopySpec, Rect } from '../types';
import { Player } from '../entities/player';
import { BaseTrap, TrapContext } from './trapBase';
import { drawGeometricBlock } from '../worldTheme';

interface ActiveCopy {
  spec: DuplicateCopySpec;
  spawned: boolean;
  vanished: boolean;
  age: number;
  emergeProgress: number;
  curX: number;
  curY: number;
  prevX: number;
  prevY: number;
  width: number;
  height: number;
  traveled: number;
  dir: 1 | -1;
  flashTimer: number;
}

export class DuplicatingBlockTrap extends BaseTrap {
  private copies: ActiveCopy[] = [];
  private elapsed = 0;
  private sourceFlash = 0;

  constructor(def: BaseTrap['def']) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.elapsed = 0;
    this.sourceFlash = 0;
    const specs = this.def.duplicateCopies ?? [];
    this.copies = specs.map((spec) => {
      const sx = this.def.x + spec.offsetX;
      const sy = this.def.y + spec.offsetY;
      return {
        spec,
        spawned: false,
        vanished: false,
        age: 0,
        emergeProgress: 0,
        curX: sx,
        curY: sy,
        prevX: sx,
        prevY: sy,
        width: spec.width ?? this.def.width,
        height: spec.height ?? this.def.height,
        traveled: 0,
        dir: spec.moveDir ?? 1,
        flashTimer: 0,
      };
    });
  }

  public override triggerExternally(ctx: TrapContext): void {
    if (!this.triggered) {
      super.triggerExternally(ctx);
      this.onActivated(ctx);
    }
  }

  private onActivated(ctx: TrapContext): void {
    this.lifecycleState = 'ACTIVE';
    this.active = true;
    this.elapsed = 0;
    this.sourceFlash = 0.35;
    ctx.audio.playBlockDuplicate();
  }

  public update(dt: number, ctx: TrapContext): void {
    if (this.sourceFlash > 0) {
      this.sourceFlash = Math.max(0, this.sourceFlash - dt);
    }

    for (const copy of this.copies) {
      copy.prevX = copy.curX;
      copy.prevY = copy.curY;
    }

    const baseRect: Rect = {
      x: this.def.x,
      y: this.def.y,
      width: this.def.width,
      height: this.def.height,
    };

    if (!this.triggered) {
      const standing = this.isPlayerStandingOn(ctx.player, baseRect);
      const fire =
        this.def.triggerZone || this.def.triggerRadius != null
          ? this.shouldActivate(ctx)
          : standing;
      if (fire) {
        this.triggered = true;
        this.lifecycleState = 'TRIGGERED';
        this.fireChain(ctx);
        this.onActivated(ctx);
      }
      return;
    }

    this.elapsed += dt;

    for (const copy of this.copies) {
      if (copy.vanished) continue;

      if (!copy.spawned) {
        if (this.elapsed >= copy.spec.delay) {
          copy.spawned = true;
          copy.age = 0;
          copy.emergeProgress = 0;
          copy.flashTimer = 0.3;
          ctx.audio.playBlockDuplicate();
        }
        continue;
      }

      copy.age += dt;
      if (copy.flashTimer > 0) copy.flashTimer = Math.max(0, copy.flashTimer - dt);

      const emergeDur = 0.2;
      if (copy.emergeProgress < 1) {
        copy.emergeProgress = Math.min(1, copy.emergeProgress + dt / emergeDur);
      }

      // Optional moving copy travel (horizontal or vertical)
      if (copy.emergeProgress >= 1 && copy.spec.speed && copy.spec.speed > 0) {
        const step = copy.spec.speed * dt;
        const maxDist = copy.spec.travelDistance ?? 180;
        if (copy.spec.moveAxis === 'y') {
          copy.curY += copy.dir * step;
        } else {
          copy.curX += copy.dir * step;
        }
        copy.traveled += step;
        if (copy.traveled >= maxDist) {
          copy.traveled = 0;
          copy.dir = copy.dir === 1 ? -1 : 1;
        }
      }

      // Optional vanishing copy
      if (copy.spec.vanishAfter && copy.spec.vanishAfter > 0 && copy.age >= copy.spec.vanishAfter) {
        copy.vanished = true;
        ctx.audio.playBlockCollapse();
      }
    }
  }

  public override getSolidRects(): Rect[] {
    const solids: Rect[] = [
      {
        x: this.def.x,
        y: this.def.y,
        width: this.def.width,
        height: this.def.height,
      },
    ];

    for (const copy of this.copies) {
      if (!copy.spawned || copy.vanished) continue;
      if (copy.spec.role === 'hazard') continue;
      if (copy.emergeProgress < 0.45) continue;
      solids.push({
        x: copy.curX,
        y: copy.curY,
        width: copy.width,
        height: copy.height,
      });
    }
    return solids;
  }

  public override getCarryDelta(player: Player): { dx: number; dy: number } | null {
    for (const copy of this.copies) {
      if (!copy.spawned || copy.vanished || copy.spec.role === 'hazard' || copy.emergeProgress < 0.45) {
        continue;
      }
      const prevRect: Rect = {
        x: copy.prevX,
        y: copy.prevY,
        width: copy.width,
        height: copy.height,
      };
      if (this.isPlayerStandingOn(player, prevRect)) {
        const dx = copy.curX - copy.prevX;
        const dy = copy.curY - copy.prevY;
        if (dx !== 0 || dy !== 0) {
          return { dx, dy };
        }
      }
    }
    return null;
  }

  public override getHazardRects(): Rect[] {
    const hazards: Rect[] = [];
    for (const copy of this.copies) {
      if (!copy.spawned || copy.vanished) continue;
      if (copy.spec.role !== 'hazard') continue;
      if (copy.emergeProgress < 0.78) continue;
      const pad = 4;
      hazards.push({
        x: copy.curX + pad,
        y: copy.curY + pad,
        width: Math.max(6, copy.width - pad * 2),
        height: Math.max(6, copy.height - pad * 2),
      });
    }
    return hazards;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const srcCx = this.def.x + this.def.width * 0.5;
    const srcCy = this.def.y + this.def.height * 0.5;

    // Obvious split-trail beam from source cube to newly emerging copies
    for (const copy of this.copies) {
      if (!copy.spawned || copy.vanished || copy.emergeProgress >= 1) continue;
      const dstCx = copy.curX + copy.width * 0.5;
      const dstCy = copy.curY + copy.height * 0.5;
      ctx.save();
      ctx.globalAlpha = (1 - copy.emergeProgress) * 0.85;
      ctx.strokeStyle = copy.spec.role === 'hazard' ? '#EA580C' : '#FDE047';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(srcCx, srcCy);
      ctx.lineTo(dstCx, dstCy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Original harmless cube
    drawGeometricBlock(
      ctx,
      { x: this.def.x, y: this.def.y, width: this.def.width, height: this.def.height },
      this.def.blockStyle ?? 'purple',
      { flash: this.sourceFlash > 0 ? this.sourceFlash / 0.35 : 0 }
    );

    // Subtle golden emblem diamond on source mud cube
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.88)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(srcCx, srcCy - 6);
    ctx.lineTo(srcCx + 6, srcCy);
    ctx.lineTo(srcCx, srcCy + 6);
    ctx.lineTo(srcCx - 6, srcCy);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Duplicated copies (animating outward from source cube during emerge)
    for (const copy of this.copies) {
      if (!copy.spawned || copy.vanished) continue;

      const t = copy.emergeProgress;
      const easeOut = 1 - (1 - t) * (1 - t);
      const scale = 0.45 + 0.55 * easeOut;
      const w = copy.width * scale;
      const h = copy.height * scale;

      const interpX = this.def.x + (copy.curX - this.def.x) * easeOut;
      const interpY = this.def.y + (copy.curY - this.def.y) * easeOut;

      let shudder = 0;
      if (copy.spec.vanishAfter && copy.spec.vanishAfter - copy.age < 0.35) {
        shudder = Math.sin(copy.age * 70) * 2.5;
      }

      const drawRect: Rect = {
        x: interpX + (copy.width - w) * 0.5 + shudder,
        y: interpY + (copy.height - h) * 0.5,
        width: w,
        height: h,
      };

      const variant =
        copy.spec.role === 'hazard'
          ? 'hazard'
          : copy.spec.role === 'blocker'
            ? 'purple'
            : copy.spec.role === 'revealRoute'
              ? 'teleport'
              : 'moving';

      drawGeometricBlock(ctx, drawRect, variant, {
        alpha: 0.45 + 0.55 * easeOut,
        flash: copy.flashTimer > 0 ? copy.flashTimer / 0.3 : 0,
      });
    }
  }
}
