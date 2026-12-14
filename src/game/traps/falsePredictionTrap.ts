import { GAME_CONFIG } from '../config';
import { Rect, TrapDef } from '../types';
import { drawRoundedPlatform, drawSpikesRow } from '../entities/platform';
import { insetRect, rectsOverlap } from '../engine/collision';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * FalsePredictionTrap:
 * Mimics a familiar collapsing floor — shudders dramatically with a crack when landed on,
 * baiting the player into predicting a collapse — yet remains 100% solid under that expected
 * condition. Optionally triggers its REAL trap under a different discoverable rule:
 * - 'none': Pure fake-out shudder; stays completely solid!
 * - 'jump': Stays solid when walked/stood on, but snaps overhead spikes if the player panic-jumps!
 * - 'secondStep': False alarm on first visit; actually collapses if landed on a second time!
 */
export class FalsePredictionTrap extends BaseTrap {
  private fakeShuddering = false;
  private fakeShudderTimer = 0;
  private fakeCompleted = false;
  private wasStanding = false;
  private stepCount = 0;

  // Real condition states
  private overheadExtend = 0;
  private overheadFired = false;
  private falling = false;
  private fallY = 0;
  private fallVy = 0;
  private shakeX = 0;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.fakeShuddering = false;
    this.fakeShudderTimer = 0;
    this.fakeCompleted = false;
    this.wasStanding = false;
    this.stepCount = 0;
    this.overheadExtend = 0;
    this.overheadFired = false;
    this.falling = false;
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

  private getOverheadRect(): Rect {
    const oy = this.def.overheadY ?? this.def.y - 106;
    const oh = this.def.overheadHeight ?? 26;
    return {
      x: this.def.x + 8,
      y: oy,
      width: Math.max(24, this.def.width - 16),
      height: oh,
    };
  }

  public update(dt: number, ctx: TrapContext): void {
    const realTrigger = this.def.realTrigger ?? 'none';
    const platRect = this.getPlatformRect();
    const standing = !this.falling && this.isPlayerStandingOn(ctx.player, platRect);

    if (standing && !this.wasStanding) {
      this.stepCount += 1;
      if (this.stepCount === 1 && !this.fakeShuddering && !this.fakeCompleted) {
        // Trigger convincing Level-04 style shudder fakeout
        this.fakeShuddering = true;
        this.fakeShudderTimer = 0;
        ctx.audio.playTrapActivate();
      } else if (realTrigger === 'secondStep' && this.stepCount >= 2 && !this.falling) {
        this.triggered = true;
        this.falling = true;
        this.active = true;
        this.fallVy = 75;
        ctx.audio.playPlatformCollapse();
        this.fireChain(ctx);
      }
    }
    this.wasStanding = standing;

    if (this.fakeShuddering) {
      this.fakeShudderTimer += dt;
      this.shakeX = Math.sin(this.fakeShudderTimer * 78) * 2.6;
      if (this.fakeShudderTimer >= 0.36) {
        this.fakeShuddering = false;
        this.fakeCompleted = true;
        this.shakeX = 0;
      }
    }

    // Real condition: panic-jumping while over the inner platform snaps overhead spikes
    if (realTrigger === 'jump' && !this.triggered && ctx.player.alive) {
      const jumpZone: Rect = this.def.triggerZone ?? {
        x: this.def.x + 6,
        y: this.def.y - 115,
        width: Math.max(20, this.def.width - 28),
        height: 122,
      };
      if (rectsOverlap(ctx.player.getBounds(), jumpZone)) {
        const jumped = ctx.playerJumped || (!ctx.player.grounded && ctx.player.vy < -180);
        if (jumped) {
          this.triggered = true;
          this.timer = 0;
          this.fireChain(ctx);
        }
      }
    }

    if (realTrigger === 'jump' && this.triggered) {
      this.timer += dt;
      if (this.timer >= (this.def.activationDelay ?? 0.04)) {
        if (!this.overheadFired) {
          this.overheadFired = true;
          this.active = true;
          ctx.audio.playSpikeActivate();
          ctx.triggerShake(2.6, 0.1);
        }
        this.overheadExtend = Math.min(1, this.overheadExtend + dt * (this.def.speed ?? 18));
      }
    }

    if (this.falling) {
      this.fallVy = Math.min(960, this.fallVy + 1850 * dt);
      this.fallY += this.fallVy * dt;
    }
  }

  public getSolidRects(): Rect[] {
    if (this.falling && this.fallY > this.def.y + 8) return [];
    return [this.getPlatformRect()];
  }

  public getHazardRects(): Rect[] {
    if (this.overheadExtend < 0.3) return [];
    const ov = this.getOverheadRect();
    const curH = ov.height * this.overheadExtend;
    return [
      insetRect(
        {
          x: ov.x,
          y: ov.y,
          width: ov.width,
          height: curH,
        },
        4,
        3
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

    if (this.def.seamless && !this.falling) {
      ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
    } else {
      drawRoundedPlatform(ctx, rect, GAME_CONFIG.COLORS.SOLID);
    }

    if (this.overheadExtend > 0.01) {
      const ov = this.getOverheadRect();
      const curH = ov.height * this.overheadExtend;
      ctx.save();
      ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
      ctx.fillRect(ov.x, ov.y - 5, ov.width, 5);
      ctx.beginPath();
      ctx.rect(ov.x - 1, ov.y, ov.width + 2, curH + 2);
      ctx.clip();
      drawSpikesRow(
        ctx,
        {
          x: ov.x,
          y: ov.y - (ov.height - curH),
          width: ov.width,
          height: ov.height,
        },
        'down',
        GAME_CONFIG.COLORS.SOLID,
        true
      );
      ctx.restore();
    }
  }
}
