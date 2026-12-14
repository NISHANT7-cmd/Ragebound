import { GAME_CONFIG } from '../config';
import { Rect, TrapDef } from '../types';
import { drawRoundedPlatform } from '../entities/platform';
import { insetRect } from '../engine/collision';
import { BaseTrap, TrapContext } from './trapBase';
import { drawGeometricBlock, isBlockWorldActive } from '../worldTheme';

/**
 * FallingObstacle: Overhead black block that shudders briefly with a red `!`
 * warning when triggered, then plunges down. Deadly while falling; can optionally
 * settle as a solid steppable block after landing.
 */
export class FallingObstacleTrap extends BaseTrap {
  private y = 0;
  private vy = 0;
  private landed = false;
  private shakeX = 0;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.y = this.def.y;
    this.vy = 0;
    this.landed = false;
    this.shakeX = 0;
  }

  public update(dt: number, ctx: TrapContext): void {
    const delay = this.def.activationDelay ?? 0.06;

    if (!this.triggered && this.shouldActivate(ctx)) {
      this.triggered = true;
      this.timer = 0;
      ctx.audio.playTrapActivate();
      this.fireChain(ctx);
    }

    if (!this.triggered || this.landed) return;

    this.timer += dt;
    if (this.timer < delay) {
      this.shakeX = Math.sin(this.timer * 80) * 2;
      return;
    }

    this.shakeX = 0;
    this.active = true;
    this.vy = Math.min(1050, this.vy + 2500 * dt);
    this.y += this.vy * dt;

    const stopY = this.def.stopY ?? GAME_CONFIG.VIEW_HEIGHT + 120;
    if (this.y + this.def.height >= stopY) {
      this.y = stopY - this.def.height;
      this.vy = 0;
      this.landed = true;
      ctx.audio.playLand();
      ctx.triggerShake(3.5, 0.14);
    }
  }

  public getHazardRects(): Rect[] {
    // Deadly strictly while falling fast
    if (!this.active || this.landed) return [];
    return [
      insetRect(
        {
          x: this.def.x,
          y: this.y,
          width: this.def.width,
          height: this.def.height,
        },
        3,
        3
      ),
    ];
  }

  public getSolidRects(): Rect[] {
    if (this.landed && this.def.becomeSolidOnLand !== false) {
      return [
        {
          x: this.def.x,
          y: this.y,
          width: this.def.width,
          height: this.def.height,
        },
      ];
    }
    return [];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    // Completely invisible until triggered
    if (!this.triggered || this.y > GAME_CONFIG.VIEW_HEIGHT + 60) return;

    // Motion lines while falling
    if (this.active && !this.landed) {
      ctx.save();
      ctx.strokeStyle = 'rgba(13, 13, 13, 0.28)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const lx = this.def.x + ((i + 0.5) * this.def.width) / 3;
        ctx.beginPath();
        ctx.moveTo(lx, this.y - 4);
        ctx.lineTo(lx, this.y - 24);
        ctx.stroke();
      }
      ctx.restore();
    }

    const drawRect: Rect = {
      x: this.def.x + this.shakeX,
      y: this.y,
      width: this.def.width,
      height: this.def.height,
    };

    if (isBlockWorldActive()) {
      const variant = this.landed ? 'platform' : 'hazard';
      drawGeometricBlock(ctx, drawRect, variant, {
        flash: !this.active && !this.landed ? 0.45 : 0,
      });
      if (!this.landed) {
        ctx.save();
        ctx.fillStyle = '#A65D28';
        ctx.globalAlpha = 0.85;
        for (let i = 0; i < 3; i++) {
          const px = drawRect.x + ((i + 0.5) * drawRect.width) / 3;
          const py = drawRect.y + drawRect.height + ((this.timer * 48 + i * 7) % 14);
          ctx.fillRect(px - 2, py, 4, 4);
        }
        ctx.restore();
      }
      return;
    }

    drawRoundedPlatform(ctx, drawRect, GAME_CONFIG.COLORS.SOLID);

    if (!this.landed && this.active) {
      ctx.fillStyle = GAME_CONFIG.COLORS.DANGER;
      ctx.fillRect(
        this.def.x + this.shakeX + 3,
        this.y + this.def.height - 4,
        this.def.width - 6,
        4
      );
    }
  }
}
