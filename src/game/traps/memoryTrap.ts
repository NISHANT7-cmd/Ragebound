import { GAME_CONFIG } from '../config';
import { Rect, TrapDef } from '../types';
import { drawRoundedPlatform, drawSpikesRow } from '../entities/platform';
import { insetRect } from '../engine/collision';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * MemoryTrap:
 * A platform that behaves differently when revisited.
 * Visit 1 is completely safe and solid. Once the player leaves and returns (Visit 2+),
 * it betrays them via collapse, spikes, or vanishing — with subtle hairline memory cracks
 * visible after Visit 1 for observant players.
 */
export class MemoryTrap extends BaseTrap {
  private visitCount = 0;
  private wasStanding = false;
  private leaveCooldown = 0;

  private fallY = 0;
  private fallVy = 0;
  private shakeX = 0;
  private shaking = false;
  private falling = false;
  private vanished = false;
  private spikeExtend = 0;
  private soundPlayed = false;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.visitCount = 0;
    this.wasStanding = false;
    this.leaveCooldown = 0;
    this.fallY = this.def.y;
    this.fallVy = 0;
    this.shakeX = 0;
    this.shaking = false;
    this.falling = false;
    this.vanished = false;
    this.spikeExtend = 0;
    this.soundPlayed = false;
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
    const triggerOnVisit = this.def.triggerOnVisit ?? 2;
    const mode = this.def.memoryMode ?? 'collapse';
    const delay = this.def.activationDelay ?? 0.22;
    const currentRect = this.getCurrentRect();

    const standing = !this.falling && !this.vanished && this.isPlayerStandingOn(ctx.player, currentRect);

    if (standing) {
      if (!this.wasStanding && this.leaveCooldown <= 0) {
        this.visitCount += 1;
        this.wasStanding = true;
        if (this.visitCount >= triggerOnVisit && !this.triggered) {
          this.triggered = true;
          this.timer = 0;
          this.shaking = mode === 'collapse';
          ctx.audio.playTrapActivate();
          this.fireChain(ctx);
        }
      }
      this.leaveCooldown = 0.28;
    } else {
      if (this.wasStanding) {
        // Count as left only once player moves horizontally away or stays airborne cleanly
        const playerCenterX = ctx.player.x + ctx.player.width * 0.5;
        const farAway =
          playerCenterX < this.def.x - 16 ||
          playerCenterX > this.def.x + this.def.width + 16 ||
          ctx.player.y > this.def.y + 32;
        if (farAway) {
          this.wasStanding = false;
          this.leaveCooldown = 0;
        }
      } else if (this.leaveCooldown > 0) {
        this.leaveCooldown = Math.max(0, this.leaveCooldown - dt);
      }
    }

    if (!this.triggered) return;

    this.timer += dt;
    if (mode === 'collapse') {
      if (!this.falling) {
        this.shaking = true;
        this.shakeX = Math.sin(this.timer * 78) * 2.5;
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
    } else if (mode === 'vanish') {
      if (this.timer >= delay) {
        if (!this.vanished) {
          this.vanished = true;
          this.active = true;
          ctx.audio.playPlatformCollapse();
        }
      }
    } else if (mode === 'spikes') {
      if (this.timer >= delay) {
        if (!this.soundPlayed) {
          this.soundPlayed = true;
          this.active = true;
          ctx.audio.playSpikeActivate();
          ctx.triggerShake(2.6, 0.11);
        }
        this.spikeExtend = Math.min(1, this.spikeExtend + dt * (this.def.speed ?? 16));
      }
    }
  }

  public getSolidRects(): Rect[] {
    if (this.vanished) return [];
    if (this.falling && this.fallY > this.def.y + 8) return [];
    return [this.getCurrentRect()];
  }

  public getHazardRects(): Rect[] {
    if (this.def.memoryMode !== 'spikes' || this.spikeExtend < 0.35) return [];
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
    if (this.vanished || this.fallY > GAME_CONFIG.VIEW_HEIGHT + 80) return;

    const rect: Rect = {
      x: this.def.x + this.shakeX,
      y: this.fallY,
      width: this.def.width,
      height: this.def.height,
    };

    if (this.def.seamless && !this.falling) {
      ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
    } else {
      drawRoundedPlatform(ctx, rect, GAME_CONFIG.COLORS.SOLID);
    }

    // Subtle monochrome memory notch after Visit 1 so observant returning players can spot the shift
    if (this.visitCount >= 1 && !this.wasStanding && !this.falling) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.4;
      const cx = rect.x + rect.width * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx - 10, rect.y + 1);
      ctx.lineTo(cx - 4, rect.y + 8);
      ctx.lineTo(cx + 2, rect.y + 4);
      ctx.lineTo(cx + 9, rect.y + 10);
      ctx.stroke();
      ctx.restore();
    }

    if (this.shaking && !this.falling) {
      ctx.save();
      ctx.fillStyle = GAME_CONFIG.COLORS.DANGER;
      ctx.fillRect(rect.x + 2, rect.y, rect.width - 4, 2.5);
      ctx.restore();
    }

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
