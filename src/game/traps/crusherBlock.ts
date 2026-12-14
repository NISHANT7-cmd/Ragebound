import { Rect } from '../types';
import { BaseTrap, TrapContext } from './trapBase';
import { drawGeometricBlock } from '../worldTheme';

type CrusherPhase = 'dormant' | 'delay' | 'emerging' | 'slam' | 'hold' | 'retract';

export class CrusherBlockTrap extends BaseTrap {
  private phase: CrusherPhase = 'dormant';
  private phaseTimer = 0;
  private progress = 0; // 0 = rest position, 1 = fully extended crush target
  private emergeProgress = 0;
  private fakeReversedOnce = false;
  private flashTimer = 0;

  constructor(def: BaseTrap['def']) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.phase = 'dormant';
    this.phaseTimer = 0;
    this.progress = 0;
    this.emergeProgress = 0;
    this.fakeReversedOnce = false;
    this.flashTimer = 0;
  }

  public override triggerExternally(ctx: TrapContext): void {
    if (!this.triggered) {
      super.triggerExternally(ctx);
      this.startActivation(ctx);
    }
  }

  private startActivation(ctx: TrapContext): void {
    const delay = this.def.activationDelay ?? 0;
    this.phaseTimer = 0;
    this.emergeProgress = 0;
    this.flashTimer = 0.25;
    if (delay > 0) {
      this.phase = 'delay';
      this.lifecycleState = 'TRIGGERED';
    } else {
      this.phase = 'emerging';
      this.lifecycleState = 'EMERGING';
      ctx.audio.playCrusherActivate();
    }
  }

  public update(dt: number, ctx: TrapContext): void {
    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
    }

    if (this.phase === 'dormant') {
      if (this.shouldActivate(ctx)) {
        this.triggered = true;
        this.lifecycleState = 'TRIGGERED';
        this.fireChain(ctx);
        this.startActivation(ctx);
      }
      return;
    }

    this.phaseTimer += dt;

    if (this.phase === 'delay') {
      const delay = this.def.activationDelay ?? 0.2;
      if (this.phaseTimer >= delay) {
        this.phase = 'emerging';
        this.phaseTimer = 0;
        this.lifecycleState = 'EMERGING';
        this.flashTimer = 0.25;
        ctx.audio.playCrusherActivate();
      }
      return;
    }

    if (this.phase === 'emerging') {
      const emergeDur = Math.max(0.08, this.def.emergeDuration ?? 0.16);
      this.emergeProgress = Math.min(1, this.phaseTimer / emergeDur);
      if (this.emergeProgress >= 1) {
        this.phase = 'slam';
        this.phaseTimer = 0;
        this.lifecycleState = 'ACTIVE';
        this.active = true;
      }
      return;
    }

    const travel = this.getTravelDistance();
    const baseSpeed = this.def.speed ?? 420;
    const variant = this.def.crusherVariant ?? 'ceiling';

    if (this.phase === 'slam') {
      let currentSpeed = baseSpeed;
      if (variant === 'fakeSlow') {
        // Creeps slowly for first 34%, then suddenly rockets to crush
        currentSpeed = this.progress < 0.34 ? baseSpeed * 0.24 : (this.def.boostSpeed ?? baseSpeed * 2.15);
      }

      this.progress = Math.min(1, this.progress + (currentSpeed * dt) / Math.max(1, travel));

      // Optional mid-way direction feint
      if (this.def.crusherReverseMidway && !this.fakeReversedOnce && this.progress >= 0.48) {
        this.fakeReversedOnce = true;
        this.phase = 'retract';
        this.phaseTimer = 0;
        ctx.audio.playBlockMove();
        return;
      }

      if (this.progress >= 1) {
        this.progress = 1;
        this.phase = 'hold';
        this.phaseTimer = 0;
        this.flashTimer = 0.22;
        ctx.triggerShake(6, 0.16);
        ctx.audio.playBlockLand();
      }
      return;
    }

    if (this.phase === 'hold') {
      const holdDur = this.def.pauseDuration ?? 0.42;
      if (this.phaseTimer >= holdDur) {
        if (this.def.crusherCycle) {
          this.phase = 'retract';
          this.phaseTimer = 0;
          ctx.audio.playBlockMove();
        }
      }
      return;
    }

    if (this.phase === 'retract') {
      const retractSpeed = Math.max(120, baseSpeed * 0.52);
      this.progress = Math.max(0, this.progress - (retractSpeed * dt) / Math.max(1, travel));
      if (this.progress <= 0) {
        this.progress = 0;
        this.phase = 'delay';
        this.phaseTimer = 0;
        // Brief pause before next slam cycle
        if (this.fakeReversedOnce && !this.def.crusherCycle) {
          this.phase = 'slam';
          this.flashTimer = 0.25;
          ctx.audio.playCrusherActivate();
        }
      }
    }
  }

  private getTravelDistance(): number {
    if (this.def.travelDistance != null) return Math.max(12, this.def.travelDistance);
    const variant = this.def.crusherVariant ?? 'ceiling';
    if (variant === 'wall' || variant === 'sideways') {
      return Math.abs((this.def.targetX ?? this.def.x + 140) - this.def.x);
    }
    if (variant === 'double') {
      return Math.max(30, (this.def.crusherSplitGap ?? 140) * 0.5);
    }
    return Math.abs((this.def.targetY ?? this.def.y + 150) - this.def.y);
  }

  private getActiveRects(): Rect[] {
    const variant = this.def.crusherVariant ?? 'ceiling';
    const travel = this.getTravelDistance();
    const offset = travel * this.progress;

    if (variant === 'double') {
      const axis = this.def.crusherAxis ?? 'horizontal';
      const splitGap = this.def.crusherSplitGap ?? 140;
      if (axis === 'horizontal') {
        const leftX = this.def.x - splitGap * 0.5 + offset;
        const rightX = this.def.x + this.def.width + splitGap * 0.5 - offset - this.def.width;
        return [
          { x: leftX, y: this.def.y, width: this.def.width, height: this.def.height },
          { x: rightX, y: this.def.y, width: this.def.width, height: this.def.height },
        ];
      }
      const topY = this.def.y - splitGap * 0.5 + offset;
      const botY = this.def.y + this.def.height + splitGap * 0.5 - offset - this.def.height;
      return [
        { x: this.def.x, y: topY, width: this.def.width, height: this.def.height },
        { x: this.def.x, y: botY, width: this.def.width, height: this.def.height },
      ];
    }

    if (variant === 'wall' || variant === 'sideways') {
      const dir = this.def.moveDir ?? 1;
      return [
        {
          x: this.def.x + dir * offset,
          y: this.def.y,
          width: this.def.width,
          height: this.def.height,
        },
      ];
    }

    if (variant === 'floorRiser') {
      return [
        {
          x: this.def.x,
          y: this.def.y - offset,
          width: this.def.width,
          height: this.def.height,
        },
      ];
    }

    // ceiling / delayed / fakeSlow
    return [
      {
        x: this.def.x,
        y: this.def.y + offset,
        width: this.def.width,
        height: this.def.height,
      },
    ];
  }

  public override getHazardRects(): Rect[] {
    // Strictly hidden/safe during DORMANT and DELAY, and until emerging >= 75%
    if (this.phase === 'dormant' || this.phase === 'delay') return [];
    if (this.phase === 'emerging' && this.emergeProgress < 0.75) return [];
    // When retracted all the way back to rest, give player safe breathing space
    if (this.phase === 'retract' && this.progress < 0.15) return [];

    const pad = 4;
    return this.getActiveRects().map((r) => ({
      x: r.x + pad,
      y: r.y + pad,
      width: Math.max(6, r.width - pad * 2),
      height: Math.max(6, r.height - pad * 2),
    }));
  }

  public render(ctx: CanvasRenderingContext2D): void {
    // Concealed until activated
    if (this.phase === 'dormant') {
      if (this.def.startsHidden !== false) return;
      for (const r of this.getActiveRects()) {
        drawGeometricBlock(ctx, r, 'purple', { seamless: true });
      }
      return;
    }

    // Readable warning tremor + falling mud dust during post-trigger delay before slamming
    if (this.phase === 'delay') {
      const delay = Math.max(0.05, this.def.activationDelay ?? 0.25);
      const t = Math.min(1, this.phaseTimer / delay);
      const shake = Math.sin(this.phaseTimer * 70) * (1.5 + t * 2);
      const rects = this.getActiveRects();
      for (const r of rects) {
        drawGeometricBlock(
          ctx,
          { x: r.x + shake, y: r.y, width: r.width, height: r.height },
          'hazard',
          { alpha: 0.32 + 0.55 * t, flash: 0.25 + 0.45 * t }
        );
        // Falling soil / mud dust warning specks beneath or along the crusher edge
        ctx.save();
        ctx.fillStyle = '#E6A13A';
        ctx.globalAlpha = 0.45 + 0.45 * t;
        for (let i = 0; i < 4; i++) {
          const px = r.x + ((i + 0.5) * r.width) / 4 + Math.sin(this.phaseTimer * 28 + i * 2) * 3;
          const py = r.y + r.height + ((this.phaseTimer * 52 + i * 9) % 20);
          ctx.fillRect(px - 2, py, 4, 4);
        }
        ctx.restore();
      }
      return;
    }

    const alpha = this.phase === 'emerging' ? 0.35 + 0.65 * this.emergeProgress : 1;
    const scale = this.phase === 'emerging' ? 0.65 + 0.35 * this.emergeProgress : 1;
    const rects = this.getActiveRects();

    for (const r of rects) {
      const w = r.width * scale;
      const h = r.height * scale;
      const drawRect: Rect = {
        x: r.x + (r.width - w) * 0.5,
        y: r.y + (r.height - h) * 0.5,
        width: w,
        height: h,
      };
      drawGeometricBlock(ctx, drawRect, 'hazard', {
        alpha,
        flash: this.flashTimer > 0 ? this.flashTimer / 0.25 : 0,
      });

      // Crisp danger chevron face on the crushing mud block
      ctx.save();
      ctx.globalAlpha = alpha * 0.92;
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.2;
      const cx = drawRect.x + drawRect.width * 0.5;
      const cy = drawRect.y + drawRect.height * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 4);
      ctx.lineTo(cx, cy + 5);
      ctx.lineTo(cx + 8, cy - 4);
      ctx.stroke();
      ctx.restore();
    }
  }
}
