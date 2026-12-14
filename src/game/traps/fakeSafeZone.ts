import { GAME_CONFIG } from '../config';
import { Rect, TrapDef } from '../types';
import { drawRoundedPlatform, drawSpikesRow } from '../entities/platform';
import { insetRect } from '../engine/collision';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * FakeSafeZone: A solid, inviting platform that turns hazardous shortly after
 * the player stands on it (either sprouting spikes along its top or collapsing).
 */
export class FakeSafeZoneTrap extends BaseTrap {
  private spikeExtend = 0;
  private soundPlayed = false;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.spikeExtend = 0;
    this.soundPlayed = false;
  }

  public update(dt: number, ctx: TrapContext): void {
    const delay = this.def.activationDelay ?? 0.55;
    const platRect: Rect = {
      x: this.def.x,
      y: this.def.y,
      width: this.def.width,
      height: this.def.height,
    };

    if (!this.triggered && ctx.player.alive && this.isPlayerStandingOn(ctx.player, platRect)) {
      this.triggered = true;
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
        this.spikeExtend = Math.min(1, this.spikeExtend + dt * 9.5);
      }
    }
  }

  public getSolidRects(): Rect[] {
    if (this.def.safeZoneMode === 'collapse' && this.active) {
      return [];
    }
    return [
      {
        x: this.def.x,
        y: this.def.y,
        width: this.def.width,
        height: this.def.height,
      },
    ];
  }

  public getHazardRects(): Rect[] {
    if (this.def.safeZoneMode === 'collapse') return [];
    if (this.spikeExtend < 0.35) return [];
    const spikeH = 18 * this.spikeExtend;
    return [
      insetRect(
        {
          x: this.def.x + 2,
          y: this.def.y - spikeH,
          width: this.def.width - 4,
          height: spikeH,
        },
        4,
        3
      ),
    ];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const mode = this.def.safeZoneMode ?? 'spikes';

    if (mode !== 'collapse' || !this.active) {
      drawRoundedPlatform(ctx, {
        x: this.def.x,
        y: this.def.y,
        width: this.def.width,
        height: this.def.height,
      });
    }

    if (mode === 'spikes' && this.spikeExtend > 0.01) {
      const spikeH = 18 * this.spikeExtend;
      drawSpikesRow(
        ctx,
        {
          x: this.def.x + 2,
          y: this.def.y - spikeH,
          width: this.def.width - 4,
          height: spikeH,
        },
        'up',
        GAME_CONFIG.COLORS.SOLID,
        true
      );
    }
  }
}
