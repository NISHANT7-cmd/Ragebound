import { GAME_CONFIG } from '../config';
import { TrapDef } from '../types';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * FakeCheckpointTrap: Appears as a trustworthy minimalist monochrome flag
 * (matching the RAGEBOUND Theme Sheet's flag asset). Touching it flips it red,
 * snaps the pole askew, and fires chained betrayal hazards.
 */
export class FakeCheckpointTrap extends BaseTrap {
  private snapProgress = 0;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.snapProgress = 0;
  }

  public update(dt: number, ctx: TrapContext): void {
    if (!this.triggered && this.shouldActivate(ctx)) {
      this.triggered = true;
      this.active = true;
      this.timer = 0;
      ctx.audio.playFakeExit();
      ctx.triggerShake(3, 0.12);
      this.fireChain(ctx);
    }

    if (this.triggered) {
      this.timer += dt;
      this.snapProgress = Math.min(1, this.snapProgress + dt * 6);
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const { x, y, height: h } = this.def;
    const baseX = x + this.def.width * 0.5;
    const baseY = y + h;

    ctx.save();
    ctx.translate(baseX, baseY);

    // Pole bends sideways mockingly once triggered
    const tilt = this.snapProgress * 0.42;
    ctx.rotate(tilt);

    // Flagpole
    ctx.strokeStyle = this.triggered ? GAME_CONFIG.COLORS.DANGER : GAME_CONFIG.COLORS.SOLID;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -h);
    ctx.stroke();

    // Flag pennant
    ctx.fillStyle = this.triggered ? GAME_CONFIG.COLORS.DANGER : GAME_CONFIG.COLORS.SOLID;
    ctx.beginPath();
    ctx.moveTo(1, -h + 2);
    ctx.lineTo(24, -h + 11);
    ctx.lineTo(1, -h + 22);
    ctx.closePath();
    ctx.fill();

    // Small base foot
    ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
    ctx.fillRect(-6, -3, 12, 3);

    // Tiny X mark on flag when exposed as fake
    if (this.triggered) {
      ctx.strokeStyle = GAME_CONFIG.COLORS.WHITE;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(5, -h + 8);
      ctx.lineTo(11, -h + 14);
      ctx.moveTo(11, -h + 8);
      ctx.lineTo(5, -h + 14);
      ctx.stroke();
    }

    ctx.restore();
  }
}
