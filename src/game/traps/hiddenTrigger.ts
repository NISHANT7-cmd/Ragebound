import { GAME_CONFIG } from '../config';
import { TrapDef } from '../types';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * HiddenTriggerTrap:
 * Reusable concealed trigger supporting:
 * - Silent Trigger ('silent'): completely invisible; activates one or more target traps
 *   with optional staggered chainDelays (Delayed Chain Reaction / Combination Ambush),
 *   sets deterministic flags, or reveals a concealed Exit Door.
 * - False Trigger ('false'): completely invisible while DORMANT, then produces a brief
 *   harmless decoy click/shudder animation when activated to mislead the player.
 */
export class HiddenTriggerTrap extends BaseTrap {
  private chainFiredMask: boolean[] = [];
  private decoyTime = 0;
  private flagApplied = false;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    const count = this.def.chainTargetIds?.length ?? 0;
    this.chainFiredMask = Array.from({ length: count }, () => false);
    this.decoyTime = 0;
    this.flagApplied = false;
  }

  public override triggerExternally(ctx: TrapContext): void {
    if (!this.triggered) {
      this.triggered = true;
      this.lifecycleState = 'TRIGGERED';
      this.timer = 0;
      this.onActivated(ctx);
    }
  }

  private onActivated(ctx: TrapContext): void {
    const kind = this.def.hiddenTriggerKind ?? 'silent';
    if (kind === 'false') {
      ctx.audio.playDecoyClick();
      ctx.triggerShake(1.6, 0.08);
    }
  }

  public update(dt: number, ctx: TrapContext): void {
    const delay = this.def.activationDelay ?? 0;
    const kind = this.def.hiddenTriggerKind ?? 'silent';

    if (this.lifecycleState === 'DORMANT') {
      if (this.shouldActivate(ctx)) {
        this.triggered = true;
        this.lifecycleState = 'TRIGGERED';
        this.timer = 0;
        this.onActivated(ctx);
      }
      return;
    }

    this.timer += dt;

    if (kind === 'false') {
      this.lifecycleState = this.decoyTime < 0.42 ? 'EMERGING' : 'ACTIVE';
      this.decoyTime += dt;
    }

    if (this.timer < delay) return;

    const elapsedSinceReady = this.timer - delay;
    this.lifecycleState = 'ACTIVE';
    this.active = true;

    if (!this.flagApplied) {
      this.flagApplied = true;
      if (this.def.setFlagOnTrigger) {
        ctx.behavior.setFlag(this.def.setFlagOnTrigger, true);
      }
      if (this.def.revealExitOnTrigger) {
        if (ctx.exitDoor.reveal()) {
          ctx.audio.playExitReveal();
          ctx.triggerShake(2.4, 0.14);
        }
      }
    }

    // Fire staggered chain targets deterministically
    const targets = this.def.chainTargetIds;
    if (targets && targets.length > 0) {
      const delays = this.def.chainDelays ?? [];
      for (let i = 0; i < targets.length; i++) {
        if (this.chainFiredMask[i]) continue;
        const targetDelay = delays[i] ?? 0;
        if (elapsedSinceReady >= targetDelay) {
          this.chainFiredMask[i] = true;
          ctx.audio.playChainReaction();
          ctx.triggerTrapById(targets[i]);
        }
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    // Silent triggers never render anything
    if ((this.def.hiddenTriggerKind ?? 'silent') !== 'false') {
      return;
    }
    // False trigger decoy is completely invisible until activated, then flashes a brief harmless mechanical click
    if (this.lifecycleState === 'DORMANT' || this.decoyTime > 0.55) {
      return;
    }

    const t = Math.min(1, this.decoyTime / 0.55);
    const alpha = Math.max(0, 1 - t);
    const cx = this.def.x + this.def.width * 0.5;
    const cy = this.def.y + this.def.height * 0.5;
    const jitter = Math.sin(this.decoyTime * 90) * 2 * alpha;

    ctx.save();
    // Brief harmless shuddering plate + expanding subtle ring
    ctx.globalAlpha = alpha * 0.85;
    ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
    ctx.fillRect(this.def.x + jitter, this.def.y, this.def.width, Math.max(4, this.def.height));

    ctx.strokeStyle = GAME_CONFIG.COLORS.DANGER;
    ctx.lineWidth = 1.8;
    ctx.globalAlpha = alpha * 0.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 8 + t * 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
