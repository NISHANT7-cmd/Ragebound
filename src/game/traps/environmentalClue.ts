import { GAME_CONFIG } from '../config';
import { TrapDef } from '../types';
import { evaluateHabitRule } from './habitPunisher';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * EnvironmentalClueTrap:
 * Renders subtle minimalist World 01 in-world visual clues (timing rhythm dots,
 * directional etched chevrons, dynamic loop tally marks, watching geometric eye,
 * or understated wall engravings) that help observant players decode trap rules.
 */
export class EnvironmentalClueTrap extends BaseTrap {
  private animTime = 0;
  private pupilOffsetX = 0;
  private pupilOffsetY = 0;
  private alertGlow = 0;
  private loopCount = 0;
  private ruleTriggered = false;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.animTime = 0;
    this.pupilOffsetX = 0;
    this.pupilOffsetY = 0;
    this.alertGlow = 0;
    this.loopCount = 0;
    this.ruleTriggered = false;
  }

  public update(dt: number, ctx: TrapContext): void {
    this.animTime += dt;
    this.loopCount = ctx.behavior.loopCount;

    if (this.def.habitRule) {
      this.ruleTriggered = evaluateHabitRule(this.def, ctx.behavior);
    } else {
      this.ruleTriggered =
        ctx.behavior.hasFlag('habitJump') ||
        ctx.behavior.hasFlag('habitWait') ||
        ctx.behavior.hasFlag('habitAlt');
    }

    if (this.def.clueStyle === 'eye') {
      const cx = this.def.x + this.def.width * 0.5;
      const cy = this.def.y + this.def.height * 0.5;
      const px = ctx.player.x + ctx.player.width * 0.5;
      const py = ctx.player.y + ctx.player.height * 0.5;
      const dx = px - cx;
      const dy = py - cy;
      const dist = Math.hypot(dx, dy) || 1;
      this.pupilOffsetX = (dx / dist) * 7.5;
      this.pupilOffsetY = (dy / dist) * 3.5;

      const targetGlow = this.ruleTriggered ? 1 : 0;
      this.alertGlow += (targetGlow - this.alertGlow) * Math.min(1, dt * 6);
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const { x, y, width: w, height: h } = this.def;
    const style = this.def.clueStyle ?? 'ticks';

    // Optional gate: only reveal clue after N loops (e.g. Level 11 return hints)
    if (this.def.clueShowAfterLoop != null && this.loopCount < this.def.clueShowAfterLoop) {
      return;
    }

    ctx.save();

    if (style === 'ticks') {
      // Minimalist horizontal rhythm dots / floor-level seam ticks
      const count = 3;
      const spacing = w / (count + 1);
      const activeIdx = Math.floor(this.animTime * 2.1) % count;
      for (let i = 0; i < count; i++) {
        const dx = x + spacing * (i + 1);
        const dy = y + h * 0.5;
        ctx.fillStyle =
          i === activeIdx ? 'rgba(225, 29, 46, 0.55)' : 'rgba(13, 13, 13, 0.22)';
        ctx.beginPath();
        ctx.arc(dx, dy, i === activeIdx ? 3.2 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 'arrow') {
      // Understated etched directional chevrons
      const dir = this.def.clueDirection ?? 'left';
      const cx = x + w * 0.5;
      const cy = y + h * 0.5;
      const pulse = 0.24 + Math.sin(this.animTime * 2.6) * 0.08;
      ctx.strokeStyle = `rgba(13, 13, 13, ${pulse})`;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const drawChevron = (ox: number, oy: number) => {
        ctx.beginPath();
        if (dir === 'left') {
          ctx.moveTo(ox + 6, oy - 7);
          ctx.lineTo(ox - 5, oy);
          ctx.lineTo(ox + 6, oy + 7);
        } else if (dir === 'right') {
          ctx.moveTo(ox - 6, oy - 7);
          ctx.lineTo(ox + 5, oy);
          ctx.lineTo(ox - 6, oy + 7);
        } else if (dir === 'up') {
          ctx.moveTo(ox - 7, oy + 6);
          ctx.lineTo(ox, oy - 5);
          ctx.lineTo(ox + 7, oy + 6);
        } else {
          ctx.moveTo(ox - 7, oy - 6);
          ctx.lineTo(ox, oy + 5);
          ctx.lineTo(ox + 7, oy - 6);
        }
        ctx.stroke();
      };

      drawChevron(cx - 6, cy);
      drawChevron(cx + 6, cy);
    } else if (style === 'eye') {
      // Minimalist geometric watching eye (Level 12: THE GAME KNOWS)
      const cx = x + w * 0.5;
      const cy = y + h * 0.5;
      const rx = Math.max(16, w * 0.5);
      const ry = Math.max(9, h * 0.5);

      ctx.strokeStyle =
        this.alertGlow > 0.35
          ? 'rgba(225, 29, 46, 0.55)'
          : 'rgba(13, 13, 13, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - rx, cy);
      ctx.quadraticCurveTo(cx, cy - ry * 1.4, cx + rx, cy);
      ctx.quadraticCurveTo(cx, cy + ry * 1.4, cx - rx, cy);
      ctx.closePath();
      ctx.stroke();

      // Tracking pupil
      ctx.fillStyle =
        this.alertGlow > 0.35 ? GAME_CONFIG.COLORS.DANGER : 'rgba(13, 13, 13, 0.55)';
      ctx.beginPath();
      ctx.arc(cx + this.pupilOffsetX, cy + this.pupilOffsetY, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Optional subtle etched label underneath when triggered
      if (this.def.clueText) {
        const txt =
          this.ruleTriggered && this.def.clueSecondaryText
            ? this.def.clueSecondaryText
            : this.def.clueText;
        ctx.fillStyle =
          this.ruleTriggered ? 'rgba(225, 29, 46, 0.65)' : 'rgba(13, 13, 13, 0.32)';
        ctx.font = '700 10px "Montserrat", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(txt, cx, cy + ry + 6);
      }
    } else if (style === 'tally') {
      // Etched loop tally marks that increment each time player loops back
      const marks = Math.min(8, this.loopCount);
      if (marks <= 0) {
        ctx.restore();
        return;
      }
      ctx.strokeStyle = 'rgba(225, 29, 46, 0.55)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      const startX = x;
      for (let i = 0; i < marks; i++) {
        const mx = startX + i * 8;
        ctx.beginPath();
        ctx.moveTo(mx, y);
        ctx.lineTo(mx - 1.5, y + 16);
        ctx.stroke();
      }
      if (this.def.clueText) {
        ctx.fillStyle = 'rgba(13, 13, 13, 0.42)';
        ctx.font = '700 10px "Montserrat", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(this.def.clueText, startX, y + 21);
      }
    } else if (style === 'label') {
      const txt =
        this.ruleTriggered && this.def.clueSecondaryText
          ? this.def.clueSecondaryText
          : this.def.clueText ?? '';
      if (txt) {
        ctx.fillStyle =
          this.ruleTriggered && this.def.clueSecondaryText
            ? 'rgba(225, 29, 46, 0.55)'
            : 'rgba(13, 13, 13, 0.32)';
        ctx.font = '700 11px "Montserrat", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, x + w * 0.5, y + h * 0.5);
      }
    }

    ctx.restore();
  }
}
