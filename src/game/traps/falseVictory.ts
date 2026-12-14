import { GAME_CONFIG } from '../config';
import { TrapDef } from '../types';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * FalseVictoryTrap:
 * Mimics the genuine exit door completely. When touched, plays a convincing apparent
 * "LEVEL COMPLETE!" fanfare and brief minimalist celebratory banner, then flips red
 * ("NOT SO FAST."), vanishes with a red `?`, and chains to reveal the true Stage-2
 * challenge ahead. NEVER triggers real level completion or saves progress.
 */
export class FalseVictoryTrap extends BaseTrap {
  private pulseTime = 0;
  private phase: 'idle' | 'celebrate' | 'betray' | 'gone' = 'idle';
  private phaseTimer = 0;
  private bursts: Array<{ x: number; y: number; vx: number; vy: number; red: boolean }> = [];

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.pulseTime = 0;
    this.phase = 'idle';
    this.phaseTimer = 0;
    this.bursts = [];
  }

  public update(dt: number, ctx: TrapContext): void {
    this.pulseTime += dt;

    if (this.phase === 'idle' && this.shouldActivate(ctx)) {
      this.triggered = true;
      this.phase = 'celebrate';
      this.phaseTimer = 0;
      ctx.audio.playLevelComplete();

      // Minimalist celebratory particle burst
      const cx = this.def.x + this.def.width * 0.5;
      const cy = this.def.y + this.def.height * 0.35;
      this.bursts = [];
      for (let i = 0; i < 14; i++) {
        const angle = (Math.PI * 2 * i) / 14;
        const speed = 75 + (i % 3) * 35;
        this.bursts.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 45,
          red: i % 2 === 0,
        });
      }
      return;
    }

    if (this.bursts.length > 0) {
      for (const b of this.bursts) {
        b.vy += 320 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
    }

    if (this.phase === 'celebrate') {
      this.phaseTimer += dt;
      if (this.phaseTimer >= 0.62) {
        this.phase = 'betray';
        this.phaseTimer = 0;
        this.active = true;
        ctx.behavior.setFlag(this.def.setFlagOnTrigger ?? 'falseVictoryTriggered', true);
        ctx.audio.playFakeExit();
        ctx.triggerShake(5.5, 0.22);
        this.fireChain(ctx);
      }
    } else if (this.phase === 'betray') {
      this.phaseTimer += dt;
      if (this.phaseTimer >= 1.35) {
        this.phase = 'gone';
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const { x, y, width: w, height: h } = this.def;
    const cx = x + w * 0.5;

    ctx.save();

    // Render celebratory burst squares
    if (this.phase === 'celebrate' || (this.phase === 'betray' && this.phaseTimer < 0.45)) {
      const alpha = this.phase === 'celebrate' ? 0.9 : Math.max(0, 1 - this.phaseTimer / 0.45);
      ctx.globalAlpha = alpha;
      for (const b of this.bursts) {
        ctx.fillStyle = b.red ? GAME_CONFIG.COLORS.DANGER : GAME_CONFIG.COLORS.SOLID;
        ctx.fillRect(b.x - 2.5, b.y - 2.5, 5, 5);
      }
      ctx.globalAlpha = 1;
    }

    if (this.phase === 'idle' || this.phase === 'celebrate') {
      // Visually identical to ExitDoor
      ctx.strokeStyle = 'rgba(13, 13, 13, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x - 3, y - 3, w + 6, h + 3, [6, 6, 0, 0]);
      ctx.stroke();

      ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, [4, 4, 0, 0]);
      ctx.fill();

      const knobR = 2.8 + Math.sin(this.pulseTime * 3.2) * 0.35;
      ctx.fillStyle = GAME_CONFIG.COLORS.WHITE;
      ctx.beginPath();
      ctx.arc(x + w - 10, y + h * 0.54, knobR, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.phase === 'betray') {
      const doorAlpha = Math.max(0, 1 - this.phaseTimer / 0.55);
      if (doorAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = doorAlpha;
        ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, [4, 4, 0, 0]);
        ctx.fill();

        ctx.strokeStyle = GAME_CONFIG.COLORS.DANGER;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

        ctx.fillStyle = GAME_CONFIG.COLORS.DANGER;
        ctx.font = '800 30px "Oswald", "Montserrat", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', cx, y + h * 0.52);
        ctx.restore();
      }
    }

    // Convincing minimalist in-world banner above the door
    if (this.phase === 'celebrate') {
      const bannerText = this.def.falseBannerText ?? 'LEVEL COMPLETE!';
      ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
      ctx.font = '800 20px "Oswald", "Montserrat", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bannerText, cx, y - 36);
    } else if (this.phase === 'betray') {
      const alpha = Math.max(0, 1 - Math.max(0, this.phaseTimer - 0.8) / 0.55);
      const revealText = this.def.revealBannerText ?? 'NOT SO FAST.';
      ctx.globalAlpha = alpha;
      ctx.fillStyle = GAME_CONFIG.COLORS.DANGER;
      ctx.font = '800 20px "Oswald", "Montserrat", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(revealText, cx, y - 36);
    }

    ctx.restore();
  }
}
