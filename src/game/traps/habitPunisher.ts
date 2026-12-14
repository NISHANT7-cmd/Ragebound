import { GAME_CONFIG } from '../config';
import { HabitRuleKind, Rect, TrapDef } from '../types';
import { drawRoundedPlatform, drawSpikesRow } from '../entities/platform';
import { insetRect, rectsOverlap } from '../engine/collision';
import { BehaviorTracker } from '../engine/behaviorTracker';
import { BaseTrap, TrapContext } from './trapBase';

export function evaluateHabitRule(def: TrapDef, behavior: BehaviorTracker): boolean {
  const rule: HabitRuleKind | undefined = def.habitRule;
  if (!rule) return true;
  const threshold = def.habitThreshold ?? 1;

  switch (rule) {
    case 'jumpCount':
      return behavior.totalJumps >= threshold;
    case 'waitTime':
      return behavior.totalWaitTime >= threshold;
    case 'reverseCount':
      return behavior.reverseCount >= threshold;
    case 'loopCount':
      return behavior.loopCount >= threshold;
    case 'zoneJumpCount':
      return behavior.getZoneJumps(def.habitZoneId ?? '') >= threshold;
    case 'zoneWaitTime':
      return behavior.getZoneWaitTime(def.habitZoneId ?? '') >= threshold;
    case 'routeTaken':
      return behavior.routeChosen === (def.habitRoute ?? 'upper');
    case 'flagSet':
      return behavior.hasFlag(def.habitFlag ?? '');
  }
}

/**
 * HabitPunisherTrap:
 * Evaluates a deterministic BehaviorTracker rule ONLY when the player enters its designed
 * triggerZone. If the tracked habit condition is met, activates a predictable counter-trap
 * (spikes, falling ceiling block, collapsing floor, or chaining to a branch of traps).
 */
export class HabitPunisherTrap extends BaseTrap {
  private conditionMet = false;
  private evaluated = false;
  private extend = 0;
  private soundPlayed = false;
  private dropY = 0;
  private dropVy = 0;
  private landed = false;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.conditionMet = false;
    this.evaluated = false;
    this.extend = 0;
    this.soundPlayed = false;
    this.dropY = this.def.y;
    this.dropVy = 0;
    this.landed = false;
  }

  public update(dt: number, ctx: TrapContext): void {
    const action = this.def.punishAction ?? 'spikes';
    const delay = this.def.activationDelay ?? 0.1;

    if (!this.evaluated && ctx.player.alive && this.def.triggerCondition !== 'chain') {
      const inZone = this.def.triggerZone
        ? rectsOverlap(ctx.player.getBounds(), this.def.triggerZone)
        : this.isPlayerInTrigger(ctx.player.getBounds());

      if (inZone) {
        this.evaluated = true;
        this.conditionMet = evaluateHabitRule(this.def, ctx.behavior);
        if (this.conditionMet) {
          this.triggered = true;
          this.timer = 0;
          if (this.def.setFlagOnTrigger) {
            ctx.behavior.setFlag(this.def.setFlagOnTrigger, true);
          }
          this.fireChain(ctx);
        }
      }
    }

    if (this.triggered && !this.conditionMet) {
      // Triggered via external chain
      this.conditionMet = true;
      this.evaluated = true;
    }

    if (!this.triggered || !this.conditionMet) return;

    this.timer += dt;
    if (this.timer < delay) return;

    if (action === 'chainOnly') {
      this.active = true;
      return;
    }

    if (action === 'spikes') {
      if (!this.soundPlayed) {
        this.soundPlayed = true;
        this.active = true;
        ctx.audio.playSpikeActivate();
        ctx.triggerShake(2.4, 0.1);
      }
      this.extend = Math.min(1, this.extend + dt * (this.def.speed ?? 15));
    } else if (action === 'ceilingDrop') {
      if (!this.soundPlayed) {
        this.soundPlayed = true;
        this.active = true;
        ctx.audio.playTrapActivate();
      }
      if (!this.landed) {
        this.dropVy = Math.min(980, this.dropVy + 1950 * dt);
        this.dropY += this.dropVy * dt;
        const stopY = this.def.stopY ?? GAME_CONFIG.VIEW_HEIGHT + 80;
        if (this.dropY + this.def.height >= stopY) {
          this.dropY = stopY - this.def.height;
          this.dropVy = 0;
          this.landed = true;
          ctx.audio.playPlatformCollapse();
          ctx.triggerShake(3.6, 0.15);
        }
      }
    } else if (action === 'collapseFloor') {
      if (!this.soundPlayed) {
        this.soundPlayed = true;
        this.active = true;
        this.dropVy = 65;
        ctx.audio.playPlatformCollapse();
      }
      this.dropVy = Math.min(950, this.dropVy + 1850 * dt);
      this.dropY += this.dropVy * dt;
    }
  }

  public getSolidRects(): Rect[] {
    const action = this.def.punishAction ?? 'spikes';
    if (action === 'collapseFloor') {
      if (this.active && this.dropY > this.def.y + 8) return [];
      return [
        {
          x: this.def.x,
          y: this.dropY,
          width: this.def.width,
          height: this.def.height,
        },
      ];
    }
    if (action === 'ceilingDrop' && this.landed && this.def.becomeSolidOnLand) {
      return [
        {
          x: this.def.x,
          y: this.dropY,
          width: this.def.width,
          height: this.def.height,
        },
      ];
    }
    return [];
  }

  public getHazardRects(): Rect[] {
    const action = this.def.punishAction ?? 'spikes';
    if (action === 'spikes') {
      if (this.extend < 0.35) return [];
      const dir = this.def.direction ?? 'up';
      const currentH = this.def.height * this.extend;
      const rect: Rect =
        dir === 'up'
          ? {
              x: this.def.x,
              y: this.def.y + (this.def.height - currentH),
              width: this.def.width,
              height: currentH,
            }
          : {
              x: this.def.x,
              y: this.def.y,
              width: this.def.width,
              height: currentH,
            };
      return [insetRect(rect, 4, 4)];
    }
    if (action === 'ceilingDrop' && this.active && !this.landed) {
      return [
        insetRect(
          {
            x: this.def.x,
            y: this.dropY,
            width: this.def.width,
            height: this.def.height,
          },
          3,
          3
        ),
      ];
    }
    return [];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const action = this.def.punishAction ?? 'spikes';

    if (action === 'collapseFloor') {
      if (this.dropY > GAME_CONFIG.VIEW_HEIGHT + 80) return;
      const rect = {
        x: this.def.x,
        y: this.dropY,
        width: this.def.width,
        height: this.def.height,
      };
      if (this.def.seamless && !this.active) {
        ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
        ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
      } else {
        drawRoundedPlatform(ctx, rect, GAME_CONFIG.COLORS.SOLID);
      }
      return;
    }

    if (action === 'spikes' && this.extend > 0.01) {
      const dir = this.def.direction ?? 'up';
      const currentH = this.def.height * this.extend;
      ctx.save();
      if (dir === 'down') {
        ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
        ctx.fillRect(this.def.x, this.def.y - 5, this.def.width, 5);
      }
      ctx.beginPath();
      ctx.rect(this.def.x - 1, this.def.y - 1, this.def.width + 2, this.def.height + 2);
      ctx.clip();
      const drawY =
        dir === 'up'
          ? this.def.y + (this.def.height - currentH)
          : this.def.y - (this.def.height - currentH);
      drawSpikesRow(
        ctx,
        {
          x: this.def.x,
          y: drawY,
          width: this.def.width,
          height: this.def.height,
        },
        dir,
        GAME_CONFIG.COLORS.SOLID,
        true
      );
      ctx.restore();
      return;
    }

    if (action === 'ceilingDrop' && this.active && this.dropY < GAME_CONFIG.VIEW_HEIGHT + 60) {
      ctx.save();
      drawRoundedPlatform(
        ctx,
        {
          x: this.def.x,
          y: this.dropY,
          width: this.def.width,
          height: this.def.height,
        },
        GAME_CONFIG.COLORS.SOLID
      );
      if (!this.landed) {
        ctx.fillStyle = GAME_CONFIG.COLORS.DANGER;
        ctx.fillRect(this.def.x + 4, this.dropY + this.def.height - 4, this.def.width - 8, 3);
      }
      ctx.restore();
    }
  }
}
