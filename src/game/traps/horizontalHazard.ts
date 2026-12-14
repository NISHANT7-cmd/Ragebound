import { GAME_CONFIG } from '../config';
import { Rect, TrapDef } from '../types';
import { insetRect } from '../engine/collision';
import { drawSpikesRow } from '../entities/platform';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * HorizontalHazardTrap: Invisible until triggered, then lunges horizontally
 * across a span (ideal for Following Traps behind the player or surprise sweepers).
 */
export class HorizontalHazardTrap extends BaseTrap {
  private x = 0;
  private traveled = 0;
  private finished = false;
  private soundPlayed = false;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.x = this.def.x;
    this.traveled = 0;
    this.finished = false;
    this.soundPlayed = false;
  }

  public update(dt: number, ctx: TrapContext): void {
    const delay = this.def.activationDelay ?? 0.08;

    if (!this.triggered && this.shouldActivate(ctx)) {
      this.triggered = true;
      this.timer = 0;
      this.fireChain(ctx);
    }

    if (!this.triggered || this.finished) return;

    this.timer += dt;
    if (this.timer < delay) return;

    if (!this.soundPlayed) {
      this.soundPlayed = true;
      this.active = true;
      ctx.audio.playSpikeActivate();
      ctx.triggerShake(2.2, 0.09);
    }

    const dir = this.def.moveDir ?? 1;
    const speed = this.def.speed ?? 330;
    const maxDist = this.def.travelDistance ?? 260;

    const step = speed * dt;
    this.x += dir * step;
    this.traveled += step;

    if (this.traveled >= maxDist) {
      this.finished = true;
      this.active = false;
    }
  }

  public getHazardRects(): Rect[] {
    if (!this.active || this.finished) return [];
    return [
      insetRect(
        {
          x: this.x,
          y: this.def.y,
          width: this.def.width,
          height: this.def.height,
        },
        4,
        4
      ),
    ];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (!this.active || this.finished) return;

    const dir = this.def.moveDir ?? 1;
    const { y, width: w, height: h } = this.def;

    ctx.save();
    // Crisp solid black sweeping block with crimson leading edge spikes
    const bodyW = Math.max(10, w - 12);
    const bodyX = dir === 1 ? this.x : this.x + 12;
    ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
    ctx.fillRect(bodyX, y, bodyW, h);

    // Leading edge spikes
    const spikeX = dir === 1 ? this.x + bodyW : this.x;
    drawSpikesRow(
      ctx,
      {
        x: spikeX,
        y,
        width: 12,
        height: h,
      },
      dir === 1 ? 'right' : 'left',
      GAME_CONFIG.COLORS.DANGER
    );

    // Subtle speed streaks trailing behind
    ctx.strokeStyle = 'rgba(13, 13, 13, 0.25)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const ly = y + 6 + ((h - 12) * i) / 2;
      const sx = dir === 1 ? this.x - 4 : this.x + w + 4;
      ctx.beginPath();
      ctx.moveTo(sx, ly);
      ctx.lineTo(sx - dir * 18, ly);
      ctx.stroke();
    }
    ctx.restore();
  }
}
