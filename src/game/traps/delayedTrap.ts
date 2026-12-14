import { GAME_CONFIG } from '../config';
import { Rect, TrapDef } from '../types';
import { drawRoundedPlatform, drawSpikesRow } from '../entities/platform';
import { insetRect } from '../engine/collision';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * DelayedTrap: Triggers when entered, counts down a clear delay with a subtle
 * progress pulse, then activates either emerging spikes or floor drop.
 */
export class DelayedTrap extends BaseTrap {
  private extend = 0;
  private soundPlayed = false;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.extend = 0;
    this.soundPlayed = false;
  }

  public update(dt: number, ctx: TrapContext): void {
    const delay = this.def.activationDelay ?? 0.5;

    if (!this.triggered && this.shouldActivate(ctx)) {
      this.triggered = true;
      this.lifecycleState = 'TRIGGERED';
      this.timer = 0;
      ctx.audio.playTrapActivate();
      this.fireChain(ctx);
    }

    if (this.triggered) {
      this.timer += dt;
      if (this.timer >= delay) {
        if (!this.soundPlayed) {
          this.soundPlayed = true;
          ctx.audio.playSpikeActivate();
        }
        this.active = true;
        this.lifecycleState = this.extend < 1 ? 'EMERGING' : 'ACTIVE';
        this.extend = Math.min(1, this.extend + dt * 9);
      }
    }
  }

  public getSolidRects(): Rect[] {
    if ((this.def.hazardKind ?? 'spikes') === 'drop' && !this.active) {
      return [
        {
          x: this.def.x,
          y: this.def.y,
          width: this.def.width,
          height: this.def.height,
        },
      ];
    }
    return [];
  }

  public getHazardRects(): Rect[] {
    if ((this.def.hazardKind ?? 'spikes') === 'spikes' && this.extend > 0.35) {
      const h = this.def.height * this.extend;
      return [
        insetRect(
          {
            x: this.def.x,
            y: this.def.y + (this.def.height - h),
            width: this.def.width,
            height: h,
          },
          4,
          4
        ),
      ];
    }
    return [];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const kind = this.def.hazardKind ?? 'spikes';

    if (kind === 'drop') {
      if (!this.active) {
        drawRoundedPlatform(ctx, {
          x: this.def.x,
          y: this.def.y,
          width: this.def.width,
          height: this.def.height,
        });
      }
      return;
    }

    if (this.extend > 0.01) {
      const h = this.def.height * this.extend;
      drawSpikesRow(
        ctx,
        {
          x: this.def.x,
          y: this.def.y + (this.def.height - h),
          width: this.def.width,
          height: h,
        },
        this.def.direction ?? 'up',
        GAME_CONFIG.COLORS.SOLID,
        true
      );
    }
  }
}
