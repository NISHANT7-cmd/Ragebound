import { GAME_CONFIG } from '../config';
import { TrapDef } from '../types';
import { rectsOverlap } from '../engine/collision';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * ConditionSwitchTrap:
 * A pure physical monochrome floor pressure relay (zero text, zero arrows).
 * Stepping onto it depresses the plate, emits a subtle radial shockwave ripple and audio cue,
 * sets a deterministic flag in BehaviorTracker, and chains targets to invert/switch trap rules.
 */
export class ConditionSwitchTrap extends BaseTrap {
  private rippleTimer = 0;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.rippleTimer = 0;
  }

  public update(dt: number, ctx: TrapContext): void {
    if (this.rippleTimer > 0) {
      this.rippleTimer = Math.max(0, this.rippleTimer - dt);
    }

    if (this.triggered || !ctx.player.alive) return;

    const zone = this.def.triggerZone ?? {
      x: this.def.x - 4,
      y: this.def.y - 44,
      width: this.def.width + 8,
      height: this.def.height + 46,
    };

    if (rectsOverlap(ctx.player.getBounds(), zone)) {
      this.triggered = true;
      this.active = true;
      this.rippleTimer = 0.75;
      if (this.def.setFlagOnTrigger) {
        ctx.behavior.setFlag(this.def.setFlagOnTrigger, true);
      }
      ctx.audio.playRespawn();
      ctx.triggerShake(2.6, 0.13);
      this.fireChain(ctx);
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const { x, y, width: w, height: h } = this.def;
    const depress = this.active ? Math.min(4, h * 0.5) : 0;

    ctx.save();
    // Base housing rim flush with floor
    ctx.fillStyle = '#3A3A3A';
    ctx.fillRect(x - 4, y + h - 2, w + 8, 3);

    // Physical switch plate (black unpressed -> crisp red depressed)
    ctx.fillStyle = this.active ? GAME_CONFIG.COLORS.DANGER : GAME_CONFIG.COLORS.SOLID;
    ctx.fillRect(x, y + depress, w, Math.max(3, h - depress));

    // Radial shockwave ripple communicating the global rule flip purely visually
    if (this.rippleTimer > 0) {
      const p = 1 - this.rippleTimer / 0.75;
      ctx.globalAlpha = Math.max(0, 0.55 * (1 - p));
      ctx.strokeStyle = GAME_CONFIG.COLORS.DANGER;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h, 14 + p * 64, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
