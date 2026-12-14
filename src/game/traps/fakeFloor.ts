import { GAME_CONFIG } from '../config';
import { Rect, TrapDef } from '../types';
import { drawRoundedPlatform } from '../entities/platform';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * FakeFloor: Appears as a solid black platform until the player approaches,
 * then rapidly vanishes leaving a dashed outline reveal (matching the theme sheet).
 */
export class FakeFloorTrap extends BaseTrap {
  private vanishProgress = 0;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.triggered = false;
    this.active = false;
    this.timer = 0;
    this.vanishProgress = 0;
  }

  public update(dt: number, ctx: TrapContext): void {
    const delay = this.def.activationDelay ?? 0.04;

    if (!this.triggered && ctx.player.alive && this.isPlayerInTrigger(ctx.player.getBounds())) {
      this.triggered = true;
      this.timer = 0;
      ctx.audio.playTrapActivate();
    }

    if (this.triggered) {
      this.timer += dt;
      if (this.timer >= delay) {
        this.active = true;
        this.vanishProgress = Math.min(1, this.vanishProgress + dt * 7.5);
      }
    }
  }

  public getSolidRects(): Rect[] {
    if (this.active) return [];
    return [
      {
        x: this.def.x,
        y: this.def.y,
        width: this.def.width,
        height: this.def.height,
      },
    ];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const rect: Rect = {
      x: this.def.x,
      y: this.def.y,
      width: this.def.width,
      height: this.def.height,
    };

    if (!this.active) {
      if (this.def.seamless) {
        ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
        ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
      } else {
        drawRoundedPlatform(ctx, rect, GAME_CONFIG.COLORS.SOLID);
      }
      return;
    }

    // Fast drop-fade vanish after trigger
    if (this.vanishProgress < 1) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - this.vanishProgress);
      ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
      ctx.fillRect(
        rect.x,
        rect.y + this.vanishProgress * 16,
        rect.width,
        rect.height
      );
      ctx.restore();
    }
  }
}
