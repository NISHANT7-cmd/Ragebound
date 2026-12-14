import { GAME_CONFIG } from '../config';
import { Rect, TrapDef } from '../types';
import { insetRect } from '../engine/collision';
import { BaseTrap, TrapContext } from './trapBase';
import { getActiveWorldTheme } from '../worldTheme';

/**
 * FakeExit: Mimics the real exit door until approached, then flashes a danger `?`
 * and flips into a deceptive hazard or vanishes so the player discovers the real route.
 */
export class FakeExitTrap extends BaseTrap {
  private revealed = false;
  private revealTime = 0;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.revealed = false;
    this.revealTime = 0;
  }

  public update(dt: number, ctx: TrapContext): void {
    if (!this.triggered && this.shouldActivate(ctx)) {
      this.triggered = true;
      this.revealed = true;
      this.active = true;
      ctx.audio.playFakeExit();
      this.fireChain(ctx);
    }

    if (this.revealed) {
      this.revealTime += dt;
    }
  }

  public getHazardRects(): Rect[] {
    if (this.def.fakeExitMode === 'vanish') return [];
    if (!this.revealed || this.revealTime < 0.16) return [];
    return [
      insetRect(
        {
          x: this.def.x,
          y: this.def.y,
          width: this.def.width,
          height: this.def.height,
        },
        6,
        6
      ),
    ];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const { x, y, width: w, height: h } = this.def;
    const isVanish = this.def.fakeExitMode === 'vanish';
    const theme = getActiveWorldTheme();

    if (this.revealed && isVanish && this.revealTime > 0.32) {
      return;
    }

    ctx.save();
    if (this.revealed && isVanish) {
      ctx.globalAlpha = Math.max(0, 1 - this.revealTime / 0.32);
    }

    // Door silhouette matching active world
    ctx.fillStyle = theme.isBlockWorld ? '#4A260D' : GAME_CONFIG.COLORS.SOLID;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, [4, 4, 0, 0]);
    ctx.fill();

    if (!this.revealed) {
      if (theme.isBlockWorld) {
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x + 1.5, y + 1.5, w - 3, h - 1.5, [4, 4, 0, 0]);
        ctx.stroke();
      }
      // Looks just like the real exit door
      ctx.fillStyle = theme.isBlockWorld ? '#FDE047' : GAME_CONFIG.COLORS.WHITE;
      ctx.beginPath();
      ctx.arc(x + w - 10, y + h * 0.54, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Flashes crisp danger '?'
      ctx.strokeStyle = theme.danger;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

      ctx.fillStyle = theme.danger;
      ctx.font = '800 30px "Oswald", "Montserrat", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', x + w * 0.5, y + h * 0.52);
    }

    ctx.restore();
  }
}
