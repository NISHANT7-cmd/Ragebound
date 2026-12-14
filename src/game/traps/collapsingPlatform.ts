import { GAME_CONFIG } from '../config';
import { Rect, TrapDef } from '../types';
import { drawRoundedPlatform } from '../entities/platform';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * CollapsingPlatform: Solid until the player lands on it (or triggers it).
 * Shakes briefly to give fair reaction time, then drops rapidly with motion lines.
 */
export class CollapsingPlatformTrap extends BaseTrap {
  private y = 0;
  private vy = 0;
  private shaking = false;
  private falling = false;
  private shakeX = 0;
  private wasStanding = false;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.y = this.def.y;
    this.vy = 0;
    this.shaking = false;
    this.falling = false;
    this.shakeX = 0;
    this.wasStanding = false;
  }

  public update(dt: number, ctx: TrapContext): void {
    const delay = this.def.activationDelay ?? 0.38;
    const currentRect: Rect = {
      x: this.def.x,
      y: this.y,
      width: this.def.width,
      height: this.def.height,
    };

    const effectiveTrigger =
      this.def.switchFlag && ctx.behavior.hasFlag(this.def.switchFlag) && this.def.switchedCollapseTrigger
        ? this.def.switchedCollapseTrigger
        : this.def.collapseTrigger ?? 'land';

    const standingNow = !this.falling && this.isPlayerStandingOn(ctx.player, currentRect);

    if (!this.triggered && ctx.player.alive && this.def.triggerCondition !== 'chain') {
      const inCustomTrigger = this.def.triggerZone ? this.shouldActivate(ctx) : false;
      let shouldFire = false;

      if (effectiveTrigger === 'land') {
        shouldFire = standingNow || inCustomTrigger;
      } else if (effectiveTrigger === 'jumpOff') {
        // Stable while standing; collapses the moment player jumps away from this platform
        const jumpedAway =
          this.wasStanding && (ctx.playerJumped || (!standingNow && ctx.player.vy < -150));
        shouldFire = jumpedAway;
      } else if (effectiveTrigger === 'jumpOn') {
        // Safe when walked across; collapses if player jumps while on it
        shouldFire = (standingNow || this.wasStanding) && ctx.playerJumped;
      }

      if (shouldFire) {
        this.triggered = true;
        this.shaking = true;
        this.timer = 0;
        ctx.audio.playTrapActivate();
        this.fireChain(ctx);
      }
    }

    this.wasStanding = standingNow;

    if (this.triggered && !this.falling) {
      this.shaking = true;
      this.timer += dt;
      this.shakeX = Math.sin(this.timer * 75) * 2.6;
      if (this.timer >= delay) {
        this.falling = true;
        this.shaking = false;
        this.active = true;
        this.shakeX = 0;
        this.vy = 60;
        ctx.audio.playPlatformCollapse();
      }
    } else if (this.falling) {
      this.vy = Math.min(950, this.vy + 1850 * dt);
      this.y += this.vy * dt;
    }
  }

  public getSolidRects(): Rect[] {
    // Once it falls significantly away, stop acting as solid
    if (this.falling && this.y > this.def.y + 8) {
      return [];
    }
    return [
      {
        x: this.def.x,
        y: this.y,
        width: this.def.width,
        height: this.def.height,
      },
    ];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (this.y > GAME_CONFIG.VIEW_HEIGHT + 80) return;

    // Subtle motion lines above falling platform (matching theme sheet diagram)
    if (this.falling) {
      ctx.save();
      ctx.strokeStyle = 'rgba(13, 13, 13, 0.25)';
      ctx.lineWidth = 1.6;
      const lines = 4;
      for (let i = 0; i < lines; i++) {
        const lx = this.def.x + ((i + 0.5) * this.def.width) / lines;
        const len = 14 + (i % 2) * 8;
        ctx.beginPath();
        ctx.moveTo(lx, this.y - 6);
        ctx.lineTo(lx, this.y - 6 - len);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Render flush flat-edge block when embedded seamlessly in ordinary floor
    if (this.def.seamless && !this.falling) {
      ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
      ctx.fillRect(
        this.def.x + this.shakeX,
        this.y,
        this.def.width,
        this.def.height
      );
    } else {
      drawRoundedPlatform(
        ctx,
        {
          x: this.def.x + this.shakeX,
          y: this.y,
          width: this.def.width,
          height: this.def.height,
        },
        GAME_CONFIG.COLORS.SOLID
      );
    }

    if (this.shaking) {
      // Subtle physical shudder only — no color spoiler before drop
      return;
    }
  }
}
