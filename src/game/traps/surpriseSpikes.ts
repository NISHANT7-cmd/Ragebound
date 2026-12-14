import { GAME_CONFIG } from '../config';
import { Rect, TrapDef } from '../types';
import { drawSpikesRow } from '../entities/platform';
import { insetRect } from '../engine/collision';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * SurpriseSpikes: Hidden inside a surface until triggered, flashes a brief red `!`
 * telegraph, then snaps upward smoothly.
 */
export class SurpriseSpikesTrap extends BaseTrap {
  private extend = 0; // 0 = hidden, 1 = fully extended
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
    const delay = this.def.activationDelay ?? 0.08;
    const speed = this.def.speed ?? 14;

    if (!this.triggered && this.shouldActivate(ctx)) {
      this.triggered = true;
      this.timer = 0;
      this.fireChain(ctx);
    }

    if (this.triggered) {
      this.timer += dt;
      if (this.timer >= delay) {
        if (!this.soundPlayed) {
          this.soundPlayed = true;
          ctx.audio.playSpikeActivate();
          ctx.triggerShake(2.5, 0.1);
        }
        this.active = true;
        this.extend = Math.min(1, this.extend + dt * speed);
      }
    }
  }

  public getHazardRects(): Rect[] {
    if (this.extend < 0.35) return [];
    const currentH = this.def.height * this.extend;
    const direction = this.def.direction ?? 'up';

    const rect: Rect =
      direction === 'up'
        ? {
            x: this.def.x,
            y: this.def.y + (this.def.height - currentH),
            width: this.def.width,
            height: currentH,
          }
        : {
            x: this.def.x,
            y: this.def.y,
            width: this.def.width,
            height: currentH,
          };

    return [insetRect(rect, 4, 4)];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    // Completely invisible until spikes actually erupt
    if (this.extend <= 0.01) return;

    const currentH = this.def.height * this.extend;
    const direction = this.def.direction ?? 'up';

    ctx.save();
    ctx.beginPath();
    ctx.rect(this.def.x - 1, this.def.y - 1, this.def.width + 2, this.def.height + 2);
    ctx.clip();

    const drawY =
      direction === 'up'
        ? this.def.y + (this.def.height - currentH)
        : this.def.y - (this.def.height - currentH);

    drawSpikesRow(
      ctx,
      {
        x: this.def.x,
        y: drawY,
        width: this.def.width,
        height: this.def.height,
      },
      direction,
      GAME_CONFIG.COLORS.SOLID,
      true
    );

    ctx.restore();
  }
}
