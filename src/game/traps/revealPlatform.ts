import { GAME_CONFIG } from '../config';
import { Rect, TrapDef } from '../types';
import { drawRoundedPlatform } from '../entities/platform';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * RevealPlatformTrap: Hidden until its trigger zone is activated (e.g. when a fake exit
 * is exposed), then smoothly materializes to reveal an alternate platforming route.
 */
export class RevealPlatformTrap extends BaseTrap {
  private appearProgress = 0;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.appearProgress = 0;
  }

  public update(dt: number, ctx: TrapContext): void {
    const delay = this.def.activationDelay ?? 0.12;

    if (!this.triggered && this.shouldActivate(ctx)) {
      this.triggered = true;
      this.timer = 0;
      this.fireChain(ctx);
    }

    if (this.triggered) {
      this.timer += dt;
      if (this.timer >= delay) {
        if (!this.active) {
          this.active = true;
          ctx.audio.playRespawn();
        }
        this.appearProgress = Math.min(1, this.appearProgress + dt * 5.2);
      }
    }
  }

  public getSolidRects(): Rect[] {
    if (!this.active || this.appearProgress < 0.25) return [];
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
    if (!this.active || this.appearProgress <= 0.01) return;

    const eased = 1 - Math.pow(1 - this.appearProgress, 3);
    const slideOffset = (1 - eased) * 14;

    ctx.save();
    ctx.globalAlpha = eased;
    drawRoundedPlatform(
      ctx,
      {
        x: this.def.x,
        y: this.def.y + slideOffset,
        width: this.def.width,
        height: this.def.height,
      },
      GAME_CONFIG.COLORS.SOLID
    );

    // Clean monochrome reveal without hand-holding arrows
    ctx.restore();
  }
}
