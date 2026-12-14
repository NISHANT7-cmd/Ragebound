import { GAME_CONFIG } from '../config';
import { TrapDef } from '../types';
import { rectsOverlap } from '../engine/collision';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * LoopGateTrap:
 * Non-teleporting deterministic progression sensor & environmental switch.
 * Used both to track architectural loop passes (incrementing behavior.loopCount)
 * and as discoverable environmental pressure plates that unlock hidden alternate routes.
 */
export class LoopGateTrap extends BaseTrap {
  private insidePrev = false;
  private pulseTimer = 0;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.insidePrev = false;
    this.pulseTimer = 0;
  }

  public update(dt: number, ctx: TrapContext): void {
    if (this.pulseTimer > 0) {
      this.pulseTimer = Math.max(0, this.pulseTimer - dt);
    }

    if (!ctx.player.alive) return;

    const zone = this.def.triggerZone ?? {
      x: this.def.x,
      y: this.def.y,
      width: this.def.width,
      height: this.def.height,
    };

    const insideNow = rectsOverlap(ctx.player.getBounds(), zone);

    if (insideNow && !this.insidePrev) {
      this.insidePrev = true;

      if (this.def.clueStyle === 'switch') {
        // One-shot environmental interaction switch (reveals alternate route)
        if (!this.triggered) {
          this.triggered = true;
          this.active = true;
          this.pulseTimer = 0.7;
          if (this.def.setFlagOnTrigger) {
            ctx.behavior.setFlag(this.def.setFlagOnTrigger, true);
          }
          ctx.audio.playRespawn();
          ctx.triggerShake(2.4, 0.12);
          this.fireChain(ctx);
        }
      } else {
        // Repeatable architectural loop sensor
        ctx.behavior.recordLoop();
        if (this.def.setFlagOnTrigger) {
          ctx.behavior.setFlag(this.def.setFlagOnTrigger, true);
        }
        this.pulseTimer = 0.6;
        ctx.audio.playTrapActivate();
        this.fireChain(ctx);
      }
    } else if (!insideNow) {
      this.insidePrev = false;
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (this.def.clueStyle !== 'switch') return;

    const { x, y, width: w, height: h } = this.def;
    const pressedOffset = this.active ? 3 : 0;

    ctx.save();
    // Minimalist monochrome pressure plate flush on the floor
    ctx.fillStyle = this.active ? GAME_CONFIG.COLORS.DANGER : GAME_CONFIG.COLORS.SOLID;
    ctx.fillRect(x, y + pressedOffset, w, Math.max(3, h - pressedOffset));

    // Crisp micro-outline rim so observant players notice the interactive floor plate
    ctx.strokeStyle = 'rgba(13, 13, 13, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x - 3, y + h - 2, w + 6, 3);

    if (this.pulseTimer > 0) {
      const p = 1 - this.pulseTimer / 0.7;
      ctx.globalAlpha = Math.max(0, 0.45 * (1 - p));
      ctx.strokeStyle = GAME_CONFIG.COLORS.DANGER;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y, 10 + p * 34, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
