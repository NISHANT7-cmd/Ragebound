import { Rect } from '../types';
import { Player } from '../entities/player';
import { BaseTrap, TrapContext } from './trapBase';
import { drawGeometricBlock } from '../worldTheme';
import { rectsOverlap } from '../engine/collision';

type TiltState = 'idle' | 'warning' | 'tiltingUp' | 'holding' | 'returning';

export class RotatingBlockTrap extends BaseTrap {
  private centerX = 0;
  private centerY = 0;
  private centerDir: 1 | -1 = 1;
  private angle = 0;
  private spinDir: 1 | -1 = 1;
  private spinning = true;
  private speedMult = 1;
  private prevRects: Rect[] = [];
  private currRects: Rect[] = [];
  private pauseTimer = 0;
  private burstTimer = 0;
  private flashTimer = 0;
  private warningTimer = 0;
  private secondTriggered = false;
  private soundCooldown = 0;

  // Tilted structure / rotating bridge state
  private tiltState: TiltState = 'idle';
  private tiltTimer = 0;

  constructor(def: BaseTrap['def']) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.centerX = this.def.x;
    this.centerY = this.def.y;
    this.centerDir = this.def.initialDir ?? 1;
    this.angle = this.def.initialAngle ?? 0;
    this.spinDir = this.def.initialDir ?? 1;
    this.speedMult = 1;
    this.pauseTimer = 0;
    this.burstTimer = 0;
    this.flashTimer = 0;
    this.warningTimer = 0;
    this.secondTriggered = false;
    this.soundCooldown = 0;
    this.tiltState = 'idle';
    this.tiltTimer = 0;

    const mode = this.def.rotatingMode ?? 'steady';
    if (mode === 'tiltBridge') {
      this.spinning = false;
      this.lifecycleState = 'ACTIVE';
      this.active = true;
      // Auto-cycling tilt bridges start in idle hold and cycle automatically if no triggerZone is defined
      if (!this.def.triggerZone && this.def.triggerRadius == null && this.def.crusherCycle) {
        this.tiltTimer = this.def.pauseDuration ?? 0.9;
      }
    } else {
      this.spinning = mode !== 'triggerStart';
      if (this.spinning) {
        this.lifecycleState = 'ACTIVE';
        this.active = true;
      }
    }

    this.currRects = this.computePlatformRects();
    this.prevRects = this.currRects.map((r) => ({ ...r }));
  }

  private computePlatformRects(): Rect[] {
    const mode = this.def.rotatingMode ?? 'steady';

    if (mode === 'tiltBridge') {
      const segments = Math.max(2, this.def.tiltSegments ?? 4);
      const span = this.def.tiltSpan ?? 200;
      const bw = this.def.orbitBlockWidth ?? Math.max(46, Math.round(span / segments) + 8);
      const bh = this.def.orbitBlockHeight ?? 20;
      const rects: Rect[] = [];

      // Articulated stepped slabs extending from pivot (centerX, centerY) along this.angle
      for (let i = 0; i < segments; i++) {
        const frac = segments === 1 ? 0 : i / (segments - 1);
        const dist = frac * (span - bw);
        const px = this.centerX + Math.cos(this.angle) * dist;
        const py = this.centerY + Math.sin(this.angle) * dist;
        rects.push({ x: px, y: py, width: bw, height: bh });
      }
      return rects;
    }

    const count = Math.max(1, this.def.orbitCount ?? 3);
    const radius = this.def.orbitRadius ?? 76;
    const bw = this.def.orbitBlockWidth ?? 68;
    const bh = this.def.orbitBlockHeight ?? 18;
    const rects: Rect[] = [];

    for (let i = 0; i < count; i++) {
      const a = this.angle + (i * Math.PI * 2) / count;
      const px = this.centerX + Math.cos(a) * radius - bw * 0.5;
      const py = this.centerY + Math.sin(a) * radius - bh * 0.5;
      rects.push({ x: px, y: py, width: bw, height: bh });
    }
    return rects;
  }

  public override triggerExternally(ctx: TrapContext): void {
    const mode = this.def.rotatingMode ?? 'steady';
    if (mode === 'tiltBridge') {
      if (this.tiltState === 'idle') {
        this.triggered = true;
        this.tiltState = 'warning';
        this.warningTimer = this.def.activationDelay ?? 0.24;
        this.flashTimer = 0.28;
        ctx.audio.playBlockRotate();
      }
      return;
    }

    if (!this.triggered) {
      super.triggerExternally(ctx);
      this.onActivated(ctx);
    } else {
      this.spinDir = this.spinDir === 1 ? -1 : 1;
      this.flashTimer = 0.25;
      ctx.audio.playBlockRotate();
    }
  }

  private onActivated(ctx: TrapContext): void {
    const mode = this.def.rotatingMode ?? 'steady';
    this.flashTimer = 0.28;
    this.lifecycleState = 'ACTIVE';
    this.active = true;

    if (mode === 'tiltBridge') {
      this.tiltState = 'warning';
      this.warningTimer = this.def.activationDelay ?? 0.22;
      ctx.audio.playBlockRotate();
    } else if (mode === 'triggerStart') {
      this.warningTimer = this.def.activationDelay ?? 0.22;
      this.spinning = true;
      ctx.audio.playBlockRotate();
    } else if (mode === 'reverse') {
      this.warningTimer = this.def.activationDelay ?? 0.18;
      this.spinDir = this.spinDir === 1 ? -1 : 1;
      this.speedMult = this.def.boostSpeed ? this.def.boostSpeed / Math.max(0.2, this.def.angularSpeed ?? 1.1) : 1.3;
      ctx.audio.playBlockRotate();
    } else if (mode === 'pauseBurst') {
      this.pauseTimer = this.def.pauseDuration ?? 0.25;
      this.speedMult = 1.75;
      ctx.audio.playBlockRotate();
    }
  }

  private updateTiltBridge(dt: number, ctx: TrapContext, standingOnAny: boolean): void {
    const startAngle = this.def.initialAngle ?? 0;
    const targetAngle = this.def.tiltAngle ?? -0.52;
    const speed = Math.max(0.25, this.def.angularSpeed ?? 1.05);
    const autoCycle = !this.def.triggerZone && this.def.triggerRadius == null && Boolean(this.def.crusherCycle);

    if (this.tiltState === 'idle') {
      if (autoCycle) {
        this.tiltTimer -= dt;
        if (this.tiltTimer <= 0) {
          this.tiltState = 'warning';
          this.warningTimer = 0.26;
          this.flashTimer = 0.26;
          ctx.audio.playBlockRotate();
        }
      } else {
        const hitTrigger =
          this.def.triggerZone || this.def.triggerRadius != null
            ? this.shouldActivate(ctx)
            : standingOnAny;
        if (hitTrigger) {
          this.triggered = true;
          this.lifecycleState = 'TRIGGERED';
          this.fireChain(ctx);
          this.onActivated(ctx);
        }
      }
      return;
    }

    if (this.tiltState === 'warning') {
      this.warningTimer -= dt;
      if (this.warningTimer <= 0) {
        this.warningTimer = 0;
        this.tiltState = 'tiltingUp';
        ctx.audio.playBlockMove();
      }
      return;
    }

    if (this.tiltState === 'tiltingUp') {
      const diff = targetAngle - this.angle;
      const step = speed * dt;
      if (Math.abs(diff) <= step) {
        this.angle = targetAngle;
        this.tiltState = 'holding';
        this.tiltTimer = this.def.tiltReturnDelay ?? (autoCycle ? this.def.pauseDuration ?? 1.5 : 0);
        this.flashTimer = 0.2;
        ctx.audio.playBlockLand();
      } else {
        this.angle += Math.sign(diff) * step;
      }
      return;
    }

    if (this.tiltState === 'holding') {
      const returnDelay = this.def.tiltReturnDelay ?? (autoCycle ? this.def.pauseDuration ?? 1.5 : 0);
      if (returnDelay > 0) {
        this.tiltTimer -= dt;
        if (this.tiltTimer <= 0.3 && this.tiltTimer > 0 && this.warningTimer <= 0) {
          this.warningTimer = 0.28;
          this.flashTimer = 0.24;
        }
        if (this.tiltTimer <= 0) {
          this.warningTimer = 0;
          this.tiltState = 'returning';
          ctx.audio.playBlockRotate();
        }
      }
      return;
    }

    if (this.tiltState === 'returning') {
      const diff = startAngle - this.angle;
      const step = speed * 0.85 * dt;
      if (Math.abs(diff) <= step) {
        this.angle = startAngle;
        this.tiltState = 'idle';
        this.triggered = false;
        this.tiltTimer = autoCycle ? this.def.pauseDuration ?? 1.2 : 0;
        ctx.audio.playBlockLand();
      } else {
        this.angle += Math.sign(diff) * step;
      }
    }
  }

  public update(dt: number, ctx: TrapContext): void {
    this.prevRects = this.currRects.map((r) => ({ ...r }));

    if (this.flashTimer > 0) this.flashTimer = Math.max(0, this.flashTimer - dt);
    if (this.soundCooldown > 0) this.soundCooldown = Math.max(0, this.soundCooldown - dt);

    const standingOnAny = this.currRects.some((r) => this.isPlayerStandingOn(ctx.player, r));
    const mode = this.def.rotatingMode ?? 'steady';

    if (mode === 'tiltBridge') {
      this.updateTiltBridge(dt, ctx, standingOnAny);
      this.currRects = this.computePlatformRects();
      return;
    }

    if (!this.triggered) {
      const hitTrigger =
        this.def.triggerZone || this.def.triggerRadius != null
          ? this.shouldActivate(ctx)
          : mode === 'triggerStart' && standingOnAny;

      if (hitTrigger || (standingOnAny && this.def.chainTargetIds && this.def.chainTargetIds.length > 0)) {
        this.triggered = true;
        this.lifecycleState = 'TRIGGERED';
        this.fireChain(ctx);
        this.onActivated(ctx);
      }
    }

    // Secondary zone flips direction or accelerates mid-climb
    if (
      this.triggered &&
      !this.secondTriggered &&
      this.def.secondTriggerZone &&
      ctx.player.alive &&
      rectsOverlap(ctx.player.getBounds(), this.def.secondTriggerZone)
    ) {
      this.secondTriggered = true;
      this.warningTimer = 0.16;
      this.spinDir = this.spinDir === 1 ? -1 : 1;
      this.speedMult = 1.35;
      this.flashTimer = 0.28;
      ctx.audio.playBlockRotate();
    }

    if (this.warningTimer > 0) {
      this.warningTimer = Math.max(0, this.warningTimer - dt);
    } else if (this.spinning) {
      if (this.pauseTimer > 0) {
        this.pauseTimer = Math.max(0, this.pauseTimer - dt);
      } else {
        const baseAng = this.def.angularSpeed ?? 1.05;
        let currentMult = this.speedMult;

        if (mode === 'pauseBurst') {
          this.burstTimer += dt;
          const cycle = this.burstTimer % 2.4;
          if (cycle < 0.5) {
            currentMult = 0.18;
          } else if (cycle < 1.2) {
            currentMult = 1.85;
          } else {
            currentMult = 0.82;
          }
        }

        this.angle += this.spinDir * baseAng * currentMult * dt;

        if (mode === 'movingOrbit') {
          const minX = this.def.moveMinX ?? this.def.x - 50;
          const maxX = this.def.moveMaxX ?? this.def.x + 50;
          const moveSpeed = this.def.speed ?? 55;
          this.centerX += this.centerDir * moveSpeed * dt;
          if (this.centerX >= maxX) {
            this.centerX = maxX;
            this.centerDir = -1;
          } else if (this.centerX <= minX) {
            this.centerX = minX;
            this.centerDir = 1;
          }
        }
      }
    }

    this.currRects = this.computePlatformRects();
  }

  public override getSolidRects(): Rect[] {
    return this.currRects;
  }

  public override getCarryDelta(player: Player): { dx: number; dy: number } | null {
    for (let i = 0; i < this.prevRects.length; i++) {
      if (this.isPlayerStandingOn(player, this.prevRects[i])) {
        const dx = this.currRects[i].x - this.prevRects[i].x;
        const dy = this.currRects[i].y - this.prevRects[i].y;
        if (dx !== 0 || dy !== 0) {
          return { dx, dy };
        }
      }
    }
    return null;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const mode = this.def.rotatingMode ?? 'steady';
    const tremor = this.warningTimer > 0 ? Math.sin(this.warningTimer * 80) * 2.2 : 0;

    if (mode === 'tiltBridge') {
      const span = this.def.tiltSpan ?? 200;
      const bw = this.def.orbitBlockWidth ?? 52;
      const bh = this.def.orbitBlockHeight ?? 20;
      const pivotX = this.centerX + bw * 0.5;
      const pivotY = this.centerY + bh * 0.5;
      const endRect = this.currRects[this.currRects.length - 1];
      const endX = endRect ? endRect.x + endRect.width * 0.5 : pivotX + span;
      const endY = endRect ? endRect.y + endRect.height * 0.5 : pivotY;

      // Subtle dashed arc cue showing tilt sweep
      ctx.save();
      const targetAngle = this.def.tiltAngle ?? -0.52;
      const startAngle = this.def.initialAngle ?? 0;
      ctx.strokeStyle = 'rgba(194, 114, 42, 0.35)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(
        pivotX,
        pivotY,
        Math.max(40, span - bw),
        Math.min(startAngle, targetAngle),
        Math.max(startAngle, targetAngle)
      );
      ctx.stroke();
      ctx.setLineDash([]);

      // Heavy iron truss beam linking the tilted mud slabs
      ctx.strokeStyle = this.warningTimer > 0 || this.flashTimer > 0 ? '#E87A24' : '#4A260D';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      ctx.strokeStyle = '#8C5223';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.restore();

      // Articulated stepped mud blocks
      for (const r of this.currRects) {
        drawGeometricBlock(
          ctx,
          { x: r.x + tremor, y: r.y, width: r.width, height: r.height },
          this.def.blockStyle ?? 'moving',
          {
            flash: this.warningTimer > 0 ? 0.55 : this.flashTimer > 0 ? this.flashTimer / 0.28 : 0,
          }
        );
      }

      // Pivot hinge bolt at anchor block
      ctx.save();
      ctx.translate(pivotX, pivotY);
      ctx.rotate(this.angle);
      drawGeometricBlock(ctx, { x: -11, y: -11, width: 22, height: 22 }, 'purple', {
        flash: this.warningTimer > 0 ? 0.6 : this.flashTimer > 0 ? this.flashTimer / 0.28 : 0,
      });
      ctx.restore();
      return;
    }

    const radius = this.def.orbitRadius ?? 76;

    // Rustic iron ring & spoke arms connecting central hub to orbiting mud blocks
    ctx.save();
    ctx.strokeStyle = 'rgba(74, 38, 13, 0.32)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(this.centerX, this.centerY, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = this.warningTimer > 0 || this.flashTimer > 0 ? '#D93B1C' : '#5A3214';
    ctx.lineWidth = 3;
    for (const r of this.currRects) {
      const bx = r.x + r.width * 0.5;
      const by = r.y + r.height * 0.5;
      ctx.beginPath();
      ctx.moveTo(this.centerX, this.centerY);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }

    // Central rotating geometric hub cube
    ctx.translate(this.centerX, this.centerY);
    ctx.rotate(this.angle);
    drawGeometricBlock(ctx, { x: -14, y: -14, width: 28, height: 28 }, 'purple', {
      flash: this.warningTimer > 0 ? 0.65 : this.flashTimer > 0 ? this.flashTimer / 0.28 : 0,
    });
    ctx.restore();

    // Orbiting horizontal solid block platforms
    for (const r of this.currRects) {
      drawGeometricBlock(
        ctx,
        { x: r.x + tremor, y: r.y, width: r.width, height: r.height },
        this.def.blockStyle ?? 'moving',
        {
          flash: this.warningTimer > 0 ? 0.55 : this.flashTimer > 0 ? this.flashTimer / 0.28 : 0,
        }
      );
    }
  }
}
