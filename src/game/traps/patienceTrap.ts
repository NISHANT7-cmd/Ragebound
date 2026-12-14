import { GAME_CONFIG } from '../config';
import { Rect, TrapDef } from '../types';
import { drawRoundedPlatform, drawSpikesRow } from '../entities/platform';
import { insetRect, rectsOverlap } from '../engine/collision';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * PatienceTrap:
 * A safe-looking platform or floor section that turns lethal if the player lingers too long.
 * Features a deterministic dwell timer, a clear readable warning window (red tension pulse + `!`),
 * and cleanly resets on death or when leaving (configurable via resetOnLeave).
 */
export class PatienceTrap extends BaseTrap {
  private dwellTimer = 0;
  private warningActive = false;
  private warningSoundPlayed = false;
  private spikeExtend = 0;
  private collapsed = false;
  private fallY = 0;
  private fallVy = 0;
  private shakeX = 0;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.dwellTimer = 0;
    this.warningActive = false;
    this.warningSoundPlayed = false;
    this.spikeExtend = 0;
    this.collapsed = false;
    this.fallY = this.def.y;
    this.fallVy = 0;
    this.shakeX = 0;
  }

  private getPlatformRect(): Rect {
    return {
      x: this.def.x,
      y: this.fallY,
      width: this.def.width,
      height: this.def.height,
    };
  }

  public update(dt: number, ctx: TrapContext): void {
    const threshold = this.def.waitThreshold ?? 1.45;
    const warningDur = Math.min(threshold * 0.65, this.def.warningDuration ?? 0.52);
    const warnStart = Math.max(0.15, threshold - warningDur);
    const mode = this.def.patienceMode ?? 'spikes';

    const platRect = this.getPlatformRect();
    const zone = this.def.triggerZone ?? {
      x: this.def.x + 2,
      y: this.def.y - 54,
      width: Math.max(8, this.def.width - 4),
      height: 58,
    };

    const playerInside =
      ctx.player.alive &&
      (this.isPlayerStandingOn(ctx.player, platRect) || rectsOverlap(ctx.player.getBounds(), zone));

    if (!this.active) {
      if (playerInside) {
        this.dwellTimer += dt;
        if (this.dwellTimer >= warnStart) {
          this.warningActive = true;
          this.shakeX = Math.sin(this.dwellTimer * 70) * 1.8;
          if (!this.warningSoundPlayed) {
            this.warningSoundPlayed = true;
            ctx.audio.playTrapActivate();
          }
        }
        if (this.dwellTimer >= threshold) {
          this.triggered = true;
          this.active = true;
          this.warningActive = false;
          this.shakeX = 0;
          this.fireChain(ctx);
          if (mode === 'collapse') {
            this.collapsed = true;
            this.fallVy = 70;
            ctx.audio.playPlatformCollapse();
            ctx.triggerShake(3.2, 0.14);
          } else {
            ctx.audio.playSpikeActivate();
            ctx.triggerShake(2.8, 0.12);
          }
        }
      } else {
        this.warningActive = false;
        this.shakeX = 0;
        if (this.def.resetOnLeave !== false) {
          this.dwellTimer = Math.max(0, this.dwellTimer - dt * 1.8);
          if (this.dwellTimer < warnStart * 0.6) {
            this.warningSoundPlayed = false;
          }
        }
      }
    } else if (mode === 'spikes') {
      this.spikeExtend = Math.min(1, this.spikeExtend + dt * (this.def.speed ?? 15));
    } else if (this.collapsed) {
      this.fallVy = Math.min(950, this.fallVy + 1850 * dt);
      this.fallY += this.fallVy * dt;
    }
  }

  public getSolidRects(): Rect[] {
    if (this.collapsed && this.fallY > this.def.y + 8) {
      return [];
    }
    return [this.getPlatformRect()];
  }

  public getHazardRects(): Rect[] {
    if (this.def.patienceMode === 'collapse' || this.spikeExtend < 0.35) {
      return [];
    }
    const spikeH = 24;
    const currentH = spikeH * this.spikeExtend;
    return [
      insetRect(
        {
          x: this.def.x + 4,
          y: this.def.y - currentH,
          width: Math.max(8, this.def.width - 8),
          height: currentH,
        },
        4,
        4
      ),
    ];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (this.fallY > GAME_CONFIG.VIEW_HEIGHT + 80) return;

    const threshold = this.def.waitThreshold ?? 1.45;
    const warningDur = Math.min(threshold * 0.65, this.def.warningDuration ?? 0.52);
    const warnStart = Math.max(0.15, threshold - warningDur);

    const drawRect: Rect = {
      x: this.def.x + this.shakeX,
      y: this.fallY,
      width: this.def.width,
      height: this.def.height,
    };

    if (this.def.seamless && !this.collapsed) {
      ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
      ctx.fillRect(drawRect.x, drawRect.y, drawRect.width, drawRect.height);
    } else {
      drawRoundedPlatform(ctx, drawRect, GAME_CONFIG.COLORS.SOLID);
    }

    // Readable warning telegraph during the reaction window before trap fires
    if (this.warningActive && !this.active) {
      const warnProgress = Math.max(
        0,
        Math.min(1, (this.dwellTimer - warnStart) / Math.max(0.05, warningDur))
      );
      ctx.save();
      ctx.fillStyle = GAME_CONFIG.COLORS.DANGER;
      ctx.fillRect(drawRect.x + 2, drawRect.y, (drawRect.width - 4) * warnProgress, 3.5);
      if (this.def.showWarning !== false) {
        this.drawWarningMark(ctx, drawRect.x + drawRect.width * 0.5, drawRect.y - 24, warnProgress);
      }
      ctx.restore();
    }

    // Erupting spikes along the top edge
    if (this.spikeExtend > 0.01) {
      const spikeH = 24;
      const currentH = spikeH * this.spikeExtend;
      ctx.save();
      ctx.beginPath();
      ctx.rect(this.def.x + 2, this.def.y - spikeH - 1, this.def.width - 4, spikeH + 2);
      ctx.clip();
      drawSpikesRow(
        ctx,
        {
          x: this.def.x + 4,
          y: this.def.y - currentH,
          width: Math.max(8, this.def.width - 8),
          height: spikeH,
        },
        'up',
        GAME_CONFIG.COLORS.SOLID,
        true
      );
      ctx.restore();
    }
  }
}
