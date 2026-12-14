import { GAME_CONFIG } from '../config';
import { Rect, TrapDef } from '../types';
import { drawRoundedPlatform, drawSpikesRow } from '../entities/platform';
import { insetRect, rectsOverlap } from '../engine/collision';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * DelayedRevengeTrap:
 * Arms quietly when the player crosses an already-passed section (armZone) or via chain,
 * then strikes behind them after a deterministic delay (revengeDelay) — either launching
 * a sweeping hazard block or erupting spikes across the section they just cleared.
 */
export class DelayedRevengeTrap extends BaseTrap {
  private armed = false;
  private x = 0;
  private traveled = 0;
  private done = false;
  private spikeExtend = 0;
  private soundPlayed = false;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.armed = false;
    this.x = this.def.x;
    this.traveled = 0;
    this.done = false;
    this.spikeExtend = 0;
    this.soundPlayed = false;
  }

  public update(dt: number, ctx: TrapContext): void {
    const kind = this.def.revengeKind ?? 'sweeper';
    const delay = this.def.revengeDelay ?? this.def.activationDelay ?? 0.4;

    if (!this.armed && !this.triggered && ctx.player.alive && this.def.triggerCondition !== 'chain') {
      const zone = this.def.armZone ?? this.def.triggerZone;
      if (zone ? rectsOverlap(ctx.player.getBounds(), zone) : this.isPlayerInTrigger(ctx.player.getBounds())) {
        this.armed = true;
        this.triggered = true;
        this.timer = 0;
        this.fireChain(ctx);
      }
    }

    if (this.triggered && !this.armed) {
      // Activated externally via chain
      this.armed = true;
      this.timer = 0;
    }

    if (!this.armed || this.done) return;

    this.timer += dt;
    if (this.timer < delay) return;

    if (kind === 'sweeper') {
      if (!this.soundPlayed) {
        this.soundPlayed = true;
        this.active = true;
        ctx.audio.playSpikeActivate();
        ctx.triggerShake(2.4, 0.1);
      }
      const speed = this.def.speed ?? 250;
      const moveDir = this.def.moveDir ?? 1;
      const maxDist = this.def.travelDistance ?? 220;
      const step = speed * dt;
      this.x += moveDir * step;
      this.traveled += step;
      if (this.traveled >= maxDist) {
        this.done = true;
        this.active = false;
      }
    } else if (kind === 'spikes') {
      if (!this.soundPlayed) {
        this.soundPlayed = true;
        this.active = true;
        ctx.audio.playSpikeActivate();
        ctx.triggerShake(2.2, 0.1);
      }
      this.spikeExtend = Math.min(1, this.spikeExtend + dt * (this.def.speed ?? 15));
    }
  }

  public getHazardRects(): Rect[] {
    const kind = this.def.revengeKind ?? 'sweeper';
    if (kind === 'sweeper') {
      if (!this.active || this.done) return [];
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

    if (kind === 'spikes') {
      if (this.spikeExtend < 0.35) return [];
      const curH = this.def.height * this.spikeExtend;
      return [
        insetRect(
          {
            x: this.def.x,
            y: this.def.y + (this.def.height - curH),
            width: this.def.width,
            height: curH,
          },
          4,
          4
        ),
      ];
    }
    return [];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const kind = this.def.revengeKind ?? 'sweeper';

    if (kind === 'sweeper') {
      if (!this.active || this.done) return;
      const rect: Rect = {
        x: this.x,
        y: this.def.y,
        width: this.def.width,
        height: this.def.height,
      };
      ctx.save();
      drawRoundedPlatform(ctx, rect, GAME_CONFIG.COLORS.SOLID);
      const dir = this.def.moveDir ?? 1;
      // Subtle red leading edge matching World 01 aesthetic
      ctx.fillStyle = GAME_CONFIG.COLORS.DANGER;
      if (dir > 0) {
        ctx.fillRect(rect.x + rect.width - 4, rect.y + 3, 4, rect.height - 6);
      } else {
        ctx.fillRect(rect.x, rect.y + 3, 4, rect.height - 6);
      }
      ctx.restore();
      return;
    }

    if (kind === 'spikes' && this.spikeExtend > 0.01) {
      const curH = this.def.height * this.spikeExtend;
      ctx.save();
      ctx.beginPath();
      ctx.rect(this.def.x - 1, this.def.y - 1, this.def.width + 2, this.def.height + 2);
      ctx.clip();
      drawSpikesRow(
        ctx,
        {
          x: this.def.x,
          y: this.def.y + (this.def.height - curH),
          width: this.def.width,
          height: this.def.height,
        },
        'up',
        GAME_CONFIG.COLORS.SOLID,
        true
      );
      ctx.restore();
    }
  }
}
