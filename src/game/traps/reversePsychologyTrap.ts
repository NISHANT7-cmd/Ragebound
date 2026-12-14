import { GAME_CONFIG } from '../config';
import { Rect, TrapDef } from '../types';
import { drawSpikesRow } from '../entities/platform';
import { insetRect, rectsOverlap } from '../engine/collision';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * ReversePsychologyTrap:
 * An apparent gap that looks like it demands a jump, yet quietly supports walking straight across
 * (revealing subtle monochrome tiles beneath the player's footsteps). If the player trusts their
 * platformer instinct and jumps inside the trigger zone, an overhead downward spike barrier
 * snaps straight into their jump arc.
 */
export class ReversePsychologyTrap extends BaseTrap {
  private spikeExtend = 0;
  private spikesFired = false;
  private bridgeReveal = 0;
  private stepGlowX = 0;
  private steppedOn = false;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.spikeExtend = 0;
    this.spikesFired = false;
    this.bridgeReveal = 0;
    this.stepGlowX = this.def.x;
    this.steppedOn = false;
  }

  private getBridgeRect(): Rect {
    return {
      x: this.def.x,
      y: this.def.y,
      width: this.def.width,
      height: this.def.height,
    };
  }

  private getOverheadRect(): Rect {
    const overheadY = this.def.overheadY ?? this.def.y - 106;
    const overheadH = this.def.overheadHeight ?? 28;
    return {
      x: this.def.x - 8,
      y: overheadY,
      width: this.def.width + 16,
      height: overheadH,
    };
  }

  public update(dt: number, ctx: TrapContext): void {
    const bridge = this.getBridgeRect();
    const playerBounds = ctx.player.getBounds();

    // Gently materialize subtle monochrome walkway when the player walks calmly onto it
    if (this.isPlayerStandingOn(ctx.player, bridge)) {
      if (!this.steppedOn) {
        this.steppedOn = true;
        ctx.audio.playFootstep();
      }
      this.stepGlowX = ctx.player.x + ctx.player.width * 0.5;
      this.bridgeReveal = Math.min(1, this.bridgeReveal + dt * 5.5);
    }

    // Check if the player jumps inside the trigger zone — punish the expected jump!
    const zone = this.def.triggerZone ?? {
      x: this.def.x - 42,
      y: this.def.y - 120,
      width: this.def.width + 84,
      height: 135,
    };

    if (!this.triggered && ctx.player.alive && rectsOverlap(playerBounds, zone)) {
      const jumping = ctx.playerJumped || (!ctx.player.grounded && ctx.player.vy < -175);
      if (jumping) {
        this.triggered = true;
        this.timer = 0;
        this.fireChain(ctx);
      }
    }

    if (this.triggered) {
      const delay = this.def.activationDelay ?? 0.04;
      const speed = this.def.speed ?? 18;
      this.timer += dt;
      if (this.timer >= delay) {
        if (!this.spikesFired) {
          this.spikesFired = true;
          this.active = true;
          ctx.audio.playSpikeActivate();
          ctx.triggerShake(2.8, 0.11);
        }
        this.spikeExtend = Math.min(1, this.spikeExtend + dt * speed);
      }
    }
  }

  public getSolidRects(): Rect[] {
    return [this.getBridgeRect()];
  }

  public getHazardRects(): Rect[] {
    if (this.spikeExtend < 0.3) return [];
    const overhead = this.getOverheadRect();
    const currentH = overhead.height * this.spikeExtend;
    return [
      insetRect(
        {
          x: overhead.x,
          y: overhead.y,
          width: overhead.width,
          height: currentH,
        },
        4,
        3
      ),
    ];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const bridge = this.getBridgeRect();

    // Subtle monochrome walkway tiles materialize quietly as the player trusts walking across
    if (this.bridgeReveal > 0.01) {
      ctx.save();
      ctx.globalAlpha = 0.85 * this.bridgeReveal;
      ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
      ctx.fillRect(bridge.x, bridge.y, bridge.width, 6);

      // Clean minimalist geometric ticks along the revealed walkway
      ctx.strokeStyle = 'rgba(13, 13, 13, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(bridge.x + 2, bridge.y + 12);
      ctx.lineTo(bridge.x + bridge.width - 2, bridge.y + 12);
      ctx.stroke();

      // Subtle step-position ripple highlight
      if (this.steppedOn) {
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(13, 13, 13, 0.14)';
        ctx.fillRect(
          Math.max(bridge.x, this.stepGlowX - 18),
          bridge.y + 6,
          36,
          Math.max(4, bridge.height - 6)
        );
      }
      ctx.restore();
    }

    // Overhead downward spikes erupt only when player jumps
    if (this.spikeExtend > 0.01) {
      const overhead = this.getOverheadRect();
      const currentH = overhead.height * this.spikeExtend;

      ctx.save();
      ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
      ctx.fillRect(overhead.x, overhead.y - 6, overhead.width, 6);

      ctx.beginPath();
      ctx.rect(overhead.x - 1, overhead.y, overhead.width + 2, currentH + 2);
      ctx.clip();

      drawSpikesRow(
        ctx,
        {
          x: overhead.x,
          y: overhead.y - (overhead.height - currentH),
          width: overhead.width,
          height: overhead.height,
        },
        'down',
        GAME_CONFIG.COLORS.SOLID,
        true
      );
      ctx.restore();
    }
  }
}
