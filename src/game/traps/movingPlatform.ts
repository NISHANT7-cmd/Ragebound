import { GAME_CONFIG } from '../config';
import { Rect, TrapDef } from '../types';
import { Player } from '../entities/player';
import { drawRoundedPlatform } from '../entities/platform';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * MovingPlatformTrap: Smooth horizontal moving platform supporting:
 * - 'steady': predictable continuous shuttle between moveMinX and moveMaxX
 * - 'reverseOnTrigger': telegraphs briefly with red `!` when approached/landed on, then reverses direction once
 * - 'hesitate': briefly pauses near midpoint with subtle pause indicator before resuming
 * Carries the player seamlessly while standing on top.
 */
export class MovingPlatformTrap extends BaseTrap {
  private x = 0;
  private y = 0;
  private dir: 1 | -1 = 1;
  private frameDx = 0;
  private frameDy = 0;
  private playerWasRiding = false;

  // Reverse-on-trigger state
  private reverseArmed = false;
  private reverseExecuted = false;
  private reverseWarningTimer = 0;

  // Hesitate pause state
  private pauseTimer = 0;
  private pausedOnceThisPass = false;

  // Batch 05 altered behaviors
  private rideStarted = false;
  private freezeTimer = 0;
  private freezeUsed = false;
  private vanishTimer = 0;
  private vanished = false;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.x = this.def.x;
    this.y = this.def.y;
    this.dir = this.def.initialDir ?? 1;
    this.frameDx = 0;
    this.frameDy = 0;
    this.playerWasRiding = false;
    this.reverseArmed = false;
    this.reverseExecuted = false;
    this.reverseWarningTimer = 0;
    this.pauseTimer = 0;
    this.pausedOnceThisPass = false;
    this.rideStarted = false;
    this.freezeTimer = 0;
    this.freezeUsed = false;
    this.vanishTimer = 0;
    this.vanished = false;
  }

  public update(dt: number, ctx: TrapContext): void {
    const prevX = this.x;
    const prevY = this.y;
    const prevRect: Rect = {
      x: prevX,
      y: prevY,
      width: this.def.width,
      height: this.def.height,
    };

    const behavior = this.def.behavior ?? 'steady';

    // Detect if the player is standing on this platform at start of step
    this.playerWasRiding = !this.vanished && this.isPlayerStandingOn(ctx.player, prevRect);

    const minX = this.def.moveMinX ?? this.def.x - 80;
    const maxX = this.def.moveMaxX ?? this.def.x + 80;
    const speed = this.def.speed ?? 115;

    // 'startOnRide': motionless until player lands on it, then zooms across
    if (behavior === 'startOnRide') {
      if (!this.rideStarted) {
        if (this.playerWasRiding) {
          this.rideStarted = true;
          ctx.audio.playTrapActivate();
          this.fireChain(ctx);
        } else {
          this.frameDx = 0;
          this.frameDy = 0;
          return;
        }
      }
    }

    // 'stopOnRide': shuttles normally until player lands on it, then abruptly halts briefly
    if (behavior === 'stopOnRide') {
      if (!this.freezeUsed && this.playerWasRiding) {
        this.freezeUsed = true;
        this.freezeTimer = this.def.pauseDuration ?? 0.65;
        ctx.audio.playTrapActivate();
      }
      if (this.freezeTimer > 0) {
        this.freezeTimer = Math.max(0, this.freezeTimer - dt);
        this.frameDx = 0;
        this.frameDy = 0;
        return;
      }
    }

    // 'vanishAtPeak': briefly vanishes at maxX before reappearing on the return pass
    if (behavior === 'vanishAtPeak' && this.vanishTimer > 0) {
      this.vanishTimer = Math.max(0, this.vanishTimer - dt);
      if (this.vanishTimer <= 0) {
        this.vanished = false;
      }
      this.frameDx = 0;
      this.frameDy = 0;
      return;
    }

    // Handle 'reverseOnTrigger' surprise direction flip with fair telegraph
    if (behavior === 'reverseOnTrigger' && !this.reverseExecuted) {
      const triggeredNow =
        !this.reverseArmed &&
        ctx.player.alive &&
        (this.playerWasRiding ||
          (this.def.triggerZone ? this.isPlayerInTrigger(ctx.player.getBounds()) : false));

      if (triggeredNow) {
        this.reverseArmed = true;
        this.reverseWarningTimer = this.def.activationDelay ?? 0.08;
        ctx.audio.playTrapActivate();
      }

      if (this.reverseArmed) {
        this.reverseWarningTimer -= dt;
        if (this.reverseWarningTimer <= 0) {
          this.dir = this.dir === 1 ? -1 : 1;
          this.reverseExecuted = true;
          this.reverseArmed = false;
          ctx.triggerShake(2, 0.08);
        }
      }
    }

    // Handle 'hesitate' mid-track pause
    if (behavior === 'hesitate') {
      if (this.pauseTimer > 0) {
        this.pauseTimer = Math.max(0, this.pauseTimer - dt);
        this.frameDx = 0;
        this.frameDy = 0;
        return;
      }

      const midX = (minX + maxX) * 0.5;
      if (!this.pausedOnceThisPass && Math.abs(this.x - midX) <= speed * dt * 1.4) {
        this.pausedOnceThisPass = true;
        this.pauseTimer = this.def.pauseDuration ?? 0.55;
        this.frameDx = 0;
        this.frameDy = 0;
        return;
      }
    }

    // Advance horizontal motion smoothly
    this.x += this.dir * speed * dt;

    if (this.x >= maxX) {
      this.x = maxX;
      this.dir = -1;
      this.pausedOnceThisPass = false;
      if (behavior === 'vanishAtPeak') {
        this.vanished = true;
        this.vanishTimer = this.def.pauseDuration ?? 0.72;
        ctx.audio.playPlatformCollapse();
      }
    } else if (this.x <= minX) {
      this.x = minX;
      this.dir = 1;
      this.pausedOnceThisPass = false;
    }

    this.frameDx = this.x - prevX;
    this.frameDy = this.y - prevY;
  }

  public getSolidRects(): Rect[] {
    if (this.vanished) return [];
    return [
      {
        x: this.x,
        y: this.y,
        width: this.def.width,
        height: this.def.height,
      },
    ];
  }

  public getCarryDelta(player: Player): { dx: number; dy: number } | null {
    if (this.vanished || !this.playerWasRiding || !player.alive || player.vy < 0) {
      return null;
    }
    if (this.frameDx === 0 && this.frameDy === 0) {
      return null;
    }
    return { dx: this.frameDx, dy: this.frameDy };
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (this.vanished) return;

    const behavior = this.def.behavior ?? 'steady';
    const maxX = this.def.moveMaxX ?? this.def.x + 80;
    const nearVanish =
      behavior === 'vanishAtPeak' && this.dir === 1 && maxX - this.x < 34;

    ctx.save();
    if (nearVanish) {
      ctx.globalAlpha = 0.55 + Math.sin(this.x * 0.9) * 0.3;
    }
    drawRoundedPlatform(
      ctx,
      {
        x: this.x,
        y: this.y,
        width: this.def.width,
        height: this.def.height,
      },
      GAME_CONFIG.COLORS.SOLID
    );
    ctx.restore();
  }
}
