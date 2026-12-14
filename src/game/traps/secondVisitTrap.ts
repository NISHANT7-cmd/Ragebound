import { GAME_CONFIG } from '../config';
import { Rect, TrapDef } from '../types';
import { drawRoundedPlatform, drawSpikesRow } from '../entities/platform';
import { insetRect, rectsOverlap } from '../engine/collision';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * SecondVisitTrap:
 * Tracks visits to a platform/area (and optional condition-switch flag) so the second
 * traversal behaves completely differently from the first:
 * - 'safeThenCollapse': Visit 1 safe; Visit 2 (or after switchFlag) collapses when landed on.
 * - 'safeThenSpikes': Visit 1 safe; Visit 2 erupts spikes when approached/landed on.
 * - 'spikesThenSafe': Visit 1 has active floor spikes; Visit 2 (or after switchFlag) retracts
 *   the spikes smoothly into the floor, making the platform completely safe!
 */
export class SecondVisitTrap extends BaseTrap {
  private visitCount = 0;
  private wasInsideArea = false;
  private fallY = 0;
  private fallVy = 0;
  private shakeX = 0;
  private shaking = false;
  private falling = false;
  private spikeExtend = 0;
  private soundPlayed = false;
  private flippedSafeSoundPlayed = false;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.visitCount = 0;
    this.wasInsideArea = false;
    this.fallY = this.def.y;
    this.fallVy = 0;
    this.shakeX = 0;
    this.shaking = false;
    this.falling = false;
    this.spikeExtend = this.def.visitBehavior === 'spikesThenSafe' ? 1 : 0;
    this.soundPlayed = false;
    this.flippedSafeSoundPlayed = false;
  }

  private getCurrentRect(): Rect {
    return {
      x: this.def.x,
      y: this.fallY,
      width: this.def.width,
      height: this.def.height,
    };
  }

  public update(dt: number, ctx: TrapContext): void {
    const mode = this.def.visitBehavior ?? 'safeThenCollapse';
    const delay = this.def.activationDelay ?? 0.22;
    const rect = this.getCurrentRect();
    const flagFlipped = this.def.switchFlag ? ctx.behavior.hasFlag(this.def.switchFlag) : false;

    const area: Rect = this.def.areaZone ?? {
      x: this.def.x - 12,
      y: this.def.y - 68,
      width: this.def.width + 24,
      height: 76,
    };
    const standing = !this.falling && this.isPlayerStandingOn(ctx.player, rect);
    const inArea = ctx.player.alive && (standing || rectsOverlap(ctx.player.getBounds(), area));

    if (inArea && !this.wasInsideArea) {
      this.visitCount += 1;
      this.wasInsideArea = true;
    } else if (!inArea && this.wasInsideArea) {
      const playerCenterX = ctx.player.x + ctx.player.width * 0.5;
      const clearlyLeft =
        playerCenterX < area.x - 24 ||
        playerCenterX > area.x + area.width + 24 ||
        ctx.player.y > this.def.y + 42;
      if (clearlyLeft) {
        this.wasInsideArea = false;
      }
    }

    const isSecondVisit = this.visitCount >= 2 || flagFlipped;

    if (mode === 'spikesThenSafe') {
      if (isSecondVisit) {
        if (!this.flippedSafeSoundPlayed && this.spikeExtend > 0.5) {
          this.flippedSafeSoundPlayed = true;
        }
        this.spikeExtend = Math.max(0, this.spikeExtend - dt * 6.5);
      } else {
        this.spikeExtend = 1;
      }
      return;
    }

    if (isSecondVisit && standing && !this.triggered) {
      this.triggered = true;
      this.timer = 0;
      this.shaking = mode === 'safeThenCollapse';
      ctx.audio.playTrapActivate();
      this.fireChain(ctx);
    }

    if (!this.triggered) return;

    this.timer += dt;
    if (mode === 'safeThenCollapse') {
      if (!this.falling) {
        this.shaking = true;
        this.shakeX = Math.sin(this.timer * 76) * 2.5;
        if (this.timer >= delay) {
          this.falling = true;
          this.shaking = false;
          this.active = true;
          this.shakeX = 0;
          this.fallVy = 65;
          ctx.audio.playPlatformCollapse();
        }
      } else {
        this.fallVy = Math.min(960, this.fallVy + 1850 * dt);
        this.fallY += this.fallVy * dt;
      }
    } else if (mode === 'safeThenSpikes') {
      if (this.timer >= delay) {
        if (!this.soundPlayed) {
          this.soundPlayed = true;
          this.active = true;
          ctx.audio.playSpikeActivate();
          ctx.triggerShake(2.5, 0.11);
        }
        this.spikeExtend = Math.min(1, this.spikeExtend + dt * (this.def.speed ?? 15));
      }
    }
  }

  public getSolidRects(): Rect[] {
    if (this.falling && this.fallY > this.def.y + 8) return [];
    return [this.getCurrentRect()];
  }

  public getHazardRects(): Rect[] {
    if (this.spikeExtend < 0.35) return [];
    const spikeH = 24;
    const currentH = spikeH * this.spikeExtend;
    const padX = Math.min(26, this.def.width * 0.22);
    return [
      insetRect(
        {
          x: this.def.x + padX,
          y: this.def.y - currentH,
          width: Math.max(18, this.def.width - padX * 2),
          height: currentH,
        },
        4,
        4
      ),
    ];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (this.fallY > GAME_CONFIG.VIEW_HEIGHT + 80) return;

    const rect: Rect = {
      x: this.def.x + this.shakeX,
      y: this.fallY,
      width: this.def.width,
      height: this.def.height,
    };

    drawRoundedPlatform(ctx, rect, GAME_CONFIG.COLORS.SOLID);

    if (this.shaking && !this.falling) {
      ctx.save();
      ctx.fillStyle = GAME_CONFIG.COLORS.DANGER;
      ctx.fillRect(rect.x + 2, rect.y, rect.width - 4, 2.5);
      ctx.restore();
    }

    if (this.spikeExtend > 0.01) {
      const spikeH = 24;
      const currentH = spikeH * this.spikeExtend;
      const padX = Math.min(26, this.def.width * 0.22);
      const sx = this.def.x + padX;
      const sw = Math.max(18, this.def.width - padX * 2);

      ctx.save();
      ctx.beginPath();
      ctx.rect(sx - 1, this.def.y - spikeH - 1, sw + 2, spikeH + 2);
      ctx.clip();
      drawSpikesRow(
        ctx,
        {
          x: sx,
          y: this.def.y - currentH,
          width: sw,
          height: spikeH,
        },
        'up',
        GAME_CONFIG.COLORS.SOLID,
        this.def.visitBehavior !== 'spikesThenSafe'
      );
      ctx.restore();
    }
  }
}
