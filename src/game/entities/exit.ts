import { GAME_CONFIG } from '../config';
import { ExitDef, Rect } from '../types';
import { getActiveWorldTheme } from '../worldTheme';

export class ExitDoor {
  public x: number;
  public y: number;
  public width: number;
  public height: number;
  private initial: ExitDef;
  private pulseTime = 0;
  private revealed = true;
  private revealProgress = 1;
  private entering = false;
  private enterProgress = 0;
  private readonly enterDuration = 0.68;

  constructor(def: ExitDef) {
    this.initial = { ...def };
    this.x = def.x;
    this.y = def.y;
    this.width = def.width;
    this.height = def.height;
    this.revealed = !def.hiddenUntilFlag;
    this.revealProgress = this.revealed ? 1 : 0;
  }

  public reset(): void {
    this.x = this.initial.x;
    this.y = this.initial.y;
    this.width = this.initial.width;
    this.height = this.initial.height;
    this.pulseTime = 0;
    this.revealed = !this.initial.hiddenUntilFlag;
    this.revealProgress = this.revealed ? 1 : 0;
    this.entering = false;
    this.enterProgress = 0;
  }

  public getHiddenUntilFlag(): string | undefined {
    return this.initial.hiddenUntilFlag;
  }

  public isRevealed(): boolean {
    return this.revealed && this.revealProgress >= 0.7;
  }

  public reveal(): boolean {
    if (this.revealed) return false;
    this.revealed = true;
    this.revealProgress = 0;
    return true;
  }

  public startEnterAnimation(): void {
    if (this.entering) return;
    this.entering = true;
    this.enterProgress = 0;
  }

  public isEntering(): boolean {
    return this.entering;
  }

  public getEnterProgress(): number {
    return this.enterProgress;
  }

  public isEnterAnimationDone(): boolean {
    return this.entering && this.enterProgress >= 1;
  }

  public setPosition(x: number, y: number): void {
    this.x = x;
    this.y = y;
  }

  public getTriggerRect(): Rect {
    return {
      x: this.x + 8,
      y: this.y + 10,
      width: Math.max(12, this.width - 16),
      height: Math.max(20, this.height - 10),
    };
  }

  public update(dt: number): void {
    this.pulseTime += dt;
    if (this.revealed && this.revealProgress < 1) {
      this.revealProgress = Math.min(1, this.revealProgress + dt * 3.8);
    }
    if (this.entering && this.enterProgress < 1) {
      this.enterProgress = Math.min(1, this.enterProgress + dt / this.enterDuration);
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (!this.revealed && this.revealProgress <= 0.01) return;

    ctx.save();

    const r = 4;
    const x = this.x;
    const y = this.y;
    const w = this.width;
    const h = this.height;

    const ease = 1 - Math.pow(1 - this.revealProgress, 3);
    const visibleH = h * ease;
    const drawY = y + (h - visibleH);

    ctx.globalAlpha = Math.min(1, ease * 1.15);

    if (this.entering) {
      this.renderEnterAnimation(ctx, x, y, w, h, r);
      ctx.restore();
      return;
    }

    const theme = getActiveWorldTheme();

    // Outer halo frame
    ctx.strokeStyle = theme.isBlockWorld ? 'rgba(245, 158, 11, 0.48)' : 'rgba(13, 13, 13, 0.14)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x - 3, drawY - 3, w + 6, visibleH + 3, [r + 2, r + 2, 0, 0]);
    ctx.stroke();

    // Solid exit door body
    ctx.fillStyle = theme.isBlockWorld ? '#4A260D' : GAME_CONFIG.COLORS.SOLID;
    ctx.beginPath();
    ctx.roundRect(x, drawY, w, visibleH, [r, r, 0, 0]);
    ctx.fill();

    if (theme.isBlockWorld) {
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x + 1.5, drawY + 1.5, w - 3, Math.max(0, visibleH - 1.5), [r, r, 0, 0]);
      ctx.stroke();
    }

    // Crisp doorknob with subtle breathing pulse once mostly emerged
    if (ease > 0.55) {
      const knobRadius = 2.8 + Math.sin(this.pulseTime * 3.2) * 0.35;
      ctx.fillStyle = theme.isBlockWorld ? '#FDE047' : GAME_CONFIG.COLORS.WHITE;
      ctx.beginPath();
      ctx.arc(x + w - 10, drawY + visibleH * 0.54, knobRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private renderEnterAnimation(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const theme = getActiveWorldTheme();
    const p = this.enterProgress;

    // Smooth open ratio: swings open (0..0.34), holds open (0.34..0.68), swings shut (0.68..1.0)
    let openRatio = 0;
    if (p < 0.34) {
      const t = p / 0.34;
      openRatio = 1 - Math.pow(1 - t, 3);
    } else if (p < 0.68) {
      openRatio = 1;
    } else {
      const t = (p - 0.68) / 0.32;
      openRatio = 1 - (t * t * (3 - 2 * t));
    }

    // Subtle light rays spilling out while open
    if (openRatio > 0.15) {
      const cx = x + w * 0.5;
      const cy = y + h * 0.48;
      ctx.save();
      ctx.strokeStyle = theme.isBlockWorld ? 'rgba(245, 158, 11, 0.55)' : 'rgba(13, 13, 13, 0.2)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.globalAlpha = openRatio * (1 - Math.max(0, (p - 0.65) / 0.35));
      const rayAngles = [-2.55, -2.15, -1.57, -0.99, -0.59];
      for (const a of rayAngles) {
        const inner = 26 + openRatio * 8;
        const outer = inner + 10 + openRatio * 8;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Bright interior doorway opening revealed behind the swinging door
    ctx.fillStyle = theme.isBlockWorld ? '#FEF9C3' : GAME_CONFIG.COLORS.WHITE;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, [r, r, 0, 0]);
    ctx.fill();

    // Subtle interior threshold shadow
    ctx.fillStyle = theme.isBlockWorld ? 'rgba(180, 83, 9, 0.16)' : 'rgba(13, 13, 13, 0.06)';
    ctx.fillRect(x + 3, y + 3, w - 6, 8);

    // Crisp solid door frame outline
    ctx.strokeStyle = theme.isBlockWorld ? '#F59E0B' : GAME_CONFIG.COLORS.SOLID;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, [r, r, 0, 0]);
    ctx.stroke();

    // 2.5D swinging door leaf pivoting on left hinge (x, y..y+h)
    const leafWidth = Math.max(6, w * (1 - openRatio * 0.82));
    const skewY = openRatio * 6.5;

    ctx.fillStyle = theme.isBlockWorld ? '#4A260D' : GAME_CONFIG.COLORS.SOLID;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + leafWidth, y - skewY);
    ctx.lineTo(x + leafWidth, y + h + skewY * 0.55);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();

    // Doorknob riding smoothly on the swinging door leaf
    if (leafWidth > 9) {
      const knobX = x + leafWidth * 0.77;
      const knobY = y + h * 0.54 - skewY * 0.25;
      const knobRx = Math.max(1.3, 2.8 * (leafWidth / w));
      ctx.fillStyle = theme.isBlockWorld ? '#FDE047' : GAME_CONFIG.COLORS.WHITE;
      ctx.beginPath();
      ctx.ellipse(knobX, knobY, knobRx, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp closing latch pulse ring as the door clicks shut
    if (p > 0.84) {
      const closeT = (p - 0.84) / 0.16;
      ctx.save();
      ctx.strokeStyle = theme.danger;
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = Math.max(0, (1 - closeT) * 0.85);
      const pad = 3 + closeT * 11;
      ctx.beginPath();
      ctx.roundRect(x - pad, y - pad, w + pad * 2, h + pad, [r + pad * 0.5, r + pad * 0.5, 0, 0]);
      ctx.stroke();
      ctx.restore();
    }
  }
}
