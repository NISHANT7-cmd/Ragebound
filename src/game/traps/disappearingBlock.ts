import { Rect } from '../types';
import { BaseTrap, TrapContext } from './trapBase';
import { drawGeometricBlock } from '../worldTheme';

type DisappearState = 'hidden' | 'solid' | 'shudder' | 'gone' | 'reappearing';

export class DisappearingBlockTrap extends BaseTrap {
  private state: DisappearState = 'solid';
  private stateTimer = 0;
  private wasStanding = false;
  private standElapsed = 0;
  private shakeOffset = 0;
  private flashTimer = 0;

  constructor(def: BaseTrap['def']) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.state = this.def.startsHidden ? 'hidden' : 'solid';
    this.stateTimer = 0;
    this.wasStanding = false;
    this.standElapsed = 0;
    this.shakeOffset = 0;
    this.flashTimer = 0;
  }

  public override triggerExternally(ctx: TrapContext): void {
    if (!this.triggered) {
      super.triggerExternally(ctx);
      if (this.state === 'hidden') {
        this.state = 'reappearing';
        this.stateTimer = 0;
        this.flashTimer = 0.28;
        this.lifecycleState = 'EMERGING';
        ctx.audio.playBlockTeleport();
      } else if (this.state === 'solid') {
        this.beginCollapse(ctx);
      }
    }
  }

  private beginCollapse(ctx: TrapContext): void {
    if (this.state === 'shudder' || this.state === 'gone') return;
    const delay = this.def.activationDelay ?? 0.22;
    this.stateTimer = 0;
    this.lifecycleState = 'ACTIVE';
    this.active = true;
    this.fireChain(ctx);
    if (delay <= 0.02) {
      this.state = 'gone';
      this.flashTimer = 0.24;
      ctx.audio.playBlockCollapse();
    } else {
      this.state = 'shudder';
      ctx.audio.playBlockDestroy();
    }
  }

  public update(dt: number, ctx: TrapContext): void {
    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
    }

    const rect = this.getRect();
    const standing = this.state !== 'gone' && this.state !== 'hidden' && this.isPlayerStandingOn(ctx.player, rect);
    const triggerMode = this.def.disappearTrigger ?? 'land';

    if (this.state === 'hidden') {
      if (this.def.triggerZone && this.shouldActivate(ctx)) {
        this.triggered = true;
        this.state = 'reappearing';
        this.stateTimer = 0;
        this.flashTimer = 0.26;
        this.lifecycleState = 'EMERGING';
        ctx.audio.playBlockTeleport();
        this.fireChain(ctx);
      }
      return;
    }

    if (this.state === 'reappearing') {
      this.stateTimer += dt;
      if (this.stateTimer >= 0.16) {
        this.state = 'solid';
        this.stateTimer = 0;
        this.lifecycleState = 'ACTIVE';
        this.active = true;
      }
      return;
    }

    if (this.state === 'solid') {
      if (triggerMode === 'land') {
        if (standing) {
          this.triggered = true;
          this.beginCollapse(ctx);
        }
      } else if (triggerMode === 'jumpOff') {
        if (standing) {
          this.wasStanding = true;
        } else if (this.wasStanding) {
          this.wasStanding = false;
          this.triggered = true;
          this.beginCollapse(ctx);
        }
      } else if (triggerMode === 'standTooLong') {
        if (standing) {
          this.standElapsed += dt;
          if (this.standElapsed >= (this.def.solidDuration ?? 0.55)) {
            this.triggered = true;
            this.beginCollapse(ctx);
          }
        } else {
          this.standElapsed = Math.max(0, this.standElapsed - dt * 1.5);
        }
      } else if (triggerMode === 'timer') {
        if (!this.triggered && this.def.triggerZone) {
          if (this.shouldActivate(ctx)) {
            this.triggered = true;
            this.stateTimer = 0;
          }
        } else {
          this.stateTimer += dt;
          if (this.stateTimer >= (this.def.solidDuration ?? 1.25)) {
            this.beginCollapse(ctx);
          }
        }
      } else if (triggerMode === 'chain') {
        if (this.def.triggerZone && this.shouldActivate(ctx)) {
          this.triggered = true;
          this.beginCollapse(ctx);
        }
      }
      return;
    }

    if (this.state === 'shudder') {
      this.stateTimer += dt;
      this.shakeOffset = Math.sin(this.stateTimer * 75) * 3;
      const delay = this.def.activationDelay ?? 0.22;
      if (this.stateTimer >= delay) {
        this.state = 'gone';
        this.stateTimer = 0;
        this.shakeOffset = 0;
        this.flashTimer = 0.22;
        ctx.audio.playBlockCollapse();
      }
      return;
    }

    if (this.state === 'gone') {
      this.stateTimer += dt;
      if (this.def.reappearDelay && this.def.reappearDelay > 0 && this.stateTimer >= this.def.reappearDelay) {
        this.state = 'reappearing';
        this.stateTimer = 0;
        this.standElapsed = 0;
        this.wasStanding = false;
        this.flashTimer = 0.25;
        ctx.audio.playBlockTeleport();
      }
    }
  }

  private getRect(): Rect {
    return {
      x: this.def.x,
      y: this.def.y,
      width: this.def.width,
      height: this.def.height,
    };
  }

  public override getSolidRects(): Rect[] {
    if (this.state === 'solid' || this.state === 'shudder') {
      return [this.getRect()];
    }
    return [];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (this.state === 'hidden') return;

    const r = this.getRect();

    if (this.state === 'gone') {
      // Brief dissolving outline only if it will reappear or just collapsed
      if (this.flashTimer > 0) {
        drawGeometricBlock(ctx, r, 'ghost', {
          alpha: (this.flashTimer / 0.24) * 0.7,
        });
      } else if (this.def.reappearDelay && this.def.reappearDelay > 0) {
        // Subtle dotted cyan wireframe cue right before it reappears
        const ratio = Math.min(1, this.stateTimer / this.def.reappearDelay);
        if (ratio > 0.65) {
          drawGeometricBlock(ctx, r, 'ghost', {
            alpha: (ratio - 0.65) * 1.4,
          });
        }
      }
      return;
    }

    if (this.state === 'reappearing') {
      const p = Math.min(1, this.stateTimer / 0.16);
      drawGeometricBlock(ctx, r, this.def.blockStyle ?? 'teleport', {
        alpha: 0.35 + 0.65 * p,
        flash: 1 - p,
      });
      return;
    }

    const drawRect: Rect = {
      x: r.x + this.shakeOffset,
      y: r.y,
      width: r.width,
      height: r.height,
    };

    const variant = this.state === 'shudder' ? 'hazard' : this.def.blockStyle ?? 'platform';
    drawGeometricBlock(ctx, drawRect, variant, {
      flash: this.state === 'shudder' ? 0.35 : this.flashTimer > 0 ? this.flashTimer / 0.25 : 0,
      seamless: this.def.seamless,
    });

    // Clear instability cue: jagged cracks + falling mud particles while shuddering
    if (this.state === 'shudder') {
      const delay = Math.max(0.05, this.def.activationDelay ?? 0.3);
      const p = Math.min(1, this.stateTimer / delay);
      ctx.save();
      ctx.strokeStyle = '#2B1306';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(drawRect.x + drawRect.width * 0.28, drawRect.y + 2);
      ctx.lineTo(drawRect.x + drawRect.width * 0.42, drawRect.y + drawRect.height * 0.52);
      ctx.lineTo(drawRect.x + drawRect.width * 0.35, drawRect.y + drawRect.height - 2);
      ctx.moveTo(drawRect.x + drawRect.width * 0.72, drawRect.y + 2);
      ctx.lineTo(drawRect.x + drawRect.width * 0.6, drawRect.y + drawRect.height * 0.58);
      ctx.lineTo(drawRect.x + drawRect.width * 0.68, drawRect.y + drawRect.height - 2);
      ctx.stroke();

      ctx.fillStyle = '#8B4A1E';
      ctx.globalAlpha = 0.85;
      for (let i = 0; i < 4; i++) {
        const px = drawRect.x + ((i + 0.4) * drawRect.width) / 4;
        const py = drawRect.y + drawRect.height + p * 18 + (i % 2) * 5;
        ctx.fillRect(px - 2, py, 4, 4);
      }
      ctx.restore();
    }
  }
}
