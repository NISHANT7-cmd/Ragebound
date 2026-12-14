import { GAME_CONFIG } from '../config';
import { Rect, TrapDef } from '../types';
import { drawSpikesRow } from '../entities/platform';
import { insetRect } from '../engine/collision';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * WallAmbushTrap:
 * Concealed mechanical spike-ram hidden flush inside a wall until triggered.
 * Obeys the strict hidden lifecycle:
 *   DORMANT -> TRIGGERED -> EMERGING (slides out of wall) -> ACTIVE (holds / retracts) -> RESET
 */
export class WallAmbushTrap extends BaseTrap {
  private extend = 0; // 0 = concealed, 1 = fully extended
  private holdTimer = 0;
  private retracting = false;
  private emergeSoundPlayed = false;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.extend = 0;
    this.holdTimer = 0;
    this.retracting = false;
    this.emergeSoundPlayed = false;
  }

  public update(dt: number, ctx: TrapContext): void {
    const delay = this.def.activationDelay ?? 0.06;
    const emergeDuration = Math.max(0.1, this.def.emergeDuration ?? 0.22);

    if (this.lifecycleState === 'DORMANT') {
      if (this.shouldActivate(ctx)) {
        this.triggered = true;
        this.lifecycleState = 'TRIGGERED';
        this.timer = 0;
        this.fireChain(ctx);
      }
      return;
    }

    if (this.lifecycleState === 'TRIGGERED') {
      this.timer += dt;
      if (this.timer >= delay) {
        this.lifecycleState = 'EMERGING';
        this.timer = 0;
        if (!this.emergeSoundPlayed) {
          this.emergeSoundPlayed = true;
          ctx.audio.playMechanicalEmerge();
          ctx.triggerShake(2.2, 0.1);
        }
      }
      return;
    }

    if (this.lifecycleState === 'EMERGING') {
      this.extend = Math.min(1, this.extend + dt / emergeDuration);
      if (this.extend >= 1) {
        this.extend = 1;
        this.lifecycleState = 'ACTIVE';
        this.active = true;
        ctx.audio.playSpikeActivate();
      }
      return;
    }

    // ACTIVE
    if (this.def.retractAfter != null) {
      this.holdTimer += dt;
      if (this.holdTimer >= this.def.retractAfter) {
        this.retracting = true;
      }
    }

    if (this.retracting) {
      this.extend = Math.max(0, this.extend - dt / (emergeDuration * 1.4));
      if (this.extend <= 0.01) {
        this.active = false;
      }
    }
  }

  private getExtendedRect(): Rect {
    const fromRight = (this.def.emergeFrom ?? 'right') === 'right';
    const fullW = this.def.travelDistance ?? this.def.width;
    const currentW = fullW * this.extend;

    if (fromRight) {
      return {
        x: this.def.x + this.def.width - currentW,
        y: this.def.y,
        width: currentW,
        height: this.def.height,
      };
    }

    return {
      x: this.def.x,
      y: this.def.y,
      width: currentW,
      height: this.def.height,
    };
  }

  public getHazardRects(): Rect[] {
    if (this.lifecycleState === 'DORMANT' || this.lifecycleState === 'TRIGGERED') {
      return [];
    }
    if (this.extend < 0.55) {
      return [];
    }
    return [insetRect(this.getExtendedRect(), 3, 3)];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (
      this.lifecycleState === 'DORMANT' ||
      this.lifecycleState === 'TRIGGERED' ||
      this.extend <= 0.01
    ) {
      return;
    }

    const fromRight = (this.def.emergeFrom ?? 'right') === 'right';
    const rect = this.getExtendedRect();
    const spikeW = Math.min(14, rect.width * 0.45);
    const bodyW = Math.max(0, rect.width - spikeW);

    ctx.save();

    // Mechanical piston shaft
    if (bodyW > 0) {
      const bodyX = fromRight ? rect.x + spikeW : rect.x;
      ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
      ctx.fillRect(bodyX, rect.y + 3, bodyW, Math.max(6, rect.height - 6));

      // Subtle monochrome mechanical stripe
      ctx.fillStyle = GAME_CONFIG.COLORS.WHITE;
      ctx.fillRect(bodyX + 3, rect.y + rect.height * 0.46, Math.max(0, bodyW - 6), 2);
    }

    // Leading crimson-accented spikes
    const spikeX = fromRight ? rect.x : rect.x + bodyW;
    drawSpikesRow(
      ctx,
      {
        x: spikeX,
        y: rect.y,
        width: spikeW,
        height: rect.height,
      },
      fromRight ? 'left' : 'right',
      GAME_CONFIG.COLORS.DANGER
    );

    ctx.restore();
  }
}
