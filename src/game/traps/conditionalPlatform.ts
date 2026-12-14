import { GAME_CONFIG } from '../config';
import { Rect, TrapDef } from '../types';
import { drawRoundedPlatform } from '../entities/platform';
import { evaluateHabitRule } from './habitPunisher';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * ConditionalPlatformTrap:
 * Deterministically materializes (or disappears) based on a BehaviorTracker rule
 * or external chain activation, enabling branching yet always-completable routes.
 */
export class ConditionalPlatformTrap extends BaseTrap {
  private isSolidNow = false;
  private visibility = 0;
  private announced = false;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.isSolidNow = Boolean(this.def.startsSolid);
    this.visibility = this.isSolidNow ? 1 : 0;
    this.announced = false;
  }

  public update(dt: number, ctx: TrapContext): void {
    const startsSolid = Boolean(this.def.startsSolid);
    const ruleMet =
      this.def.triggerCondition === 'chain'
        ? this.triggered
        : this.def.habitRule
        ? evaluateHabitRule(this.def, ctx.behavior)
        : this.triggered;

    const desiredSolid = startsSolid ? !ruleMet : ruleMet;

    if (desiredSolid !== this.isSolidNow) {
      this.isSolidNow = desiredSolid;
      if (!this.announced) {
        this.announced = true;
        if (desiredSolid) {
          ctx.audio.playRespawn();
        } else {
          ctx.audio.playTrapActivate();
        }
      }
    }

    const targetVis = this.isSolidNow ? 1 : 0;
    const rate = dt * 5.2;
    if (this.visibility < targetVis) {
      this.visibility = Math.min(1, this.visibility + rate);
    } else if (this.visibility > targetVis) {
      this.visibility = Math.max(0, this.visibility - rate);
    }
  }

  public getSolidRects(): Rect[] {
    if (!this.isSolidNow || this.visibility < 0.3) return [];
    return [
      {
        x: this.def.x,
        y: this.def.y,
        width: this.def.width,
        height: this.def.height,
      },
    ];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (this.visibility <= 0.02) return;

    const eased = 1 - Math.pow(1 - this.visibility, 3);
    const slideY = (1 - eased) * 10;

    ctx.save();
    ctx.globalAlpha = eased;
    drawRoundedPlatform(
      ctx,
      {
        x: this.def.x,
        y: this.def.y + slideY,
        width: this.def.width,
        height: this.def.height,
      },
      GAME_CONFIG.COLORS.SOLID
    );
    ctx.restore();
  }
}
