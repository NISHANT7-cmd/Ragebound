import { Rect } from '../types';
import { BaseTrap, TrapContext } from './trapBase';

type BoulderPhase = 'dormant' | 'warning' | 'rolling' | 'finished';

/**
 * RollingBoulderTrap — Reusable Landslide Attack (Rolling Mud Boulders & Falling Cavern Rocks).
 * Strictly follows DORMANT -> TRIGGERED (warning rumble + directional cue) -> EMERGING -> ACTIVE -> RESET.
 */
export class RollingBoulderTrap extends BaseTrap {
  private phase: BoulderPhase = 'dormant';
  private curX = 0;
  private curY = 0;
  private vx = 0;
  private vy = 0;
  private angle = 0;
  private phaseTimer = 0;
  private repeatTimer = 0;

  constructor(def: BaseTrap['def']) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.phase = 'dormant';
    this.curX = this.def.x;
    this.curY = this.def.y;
    this.vx = 0;
    this.vy = 0;
    this.angle = 0;
    this.phaseTimer = 0;
    this.repeatTimer = 0;
  }

  public override triggerExternally(ctx: TrapContext): void {
    if (!this.triggered) {
      super.triggerExternally(ctx);
      this.startWarning(ctx);
    }
  }

  private startWarning(ctx: TrapContext): void {
    this.curX = this.def.x;
    this.curY = this.def.y;
    this.vx = 0;
    this.vy = 0;
    this.angle = 0;
    this.phaseTimer = 0;
    this.phase = 'warning';
    this.lifecycleState = 'TRIGGERED';
    ctx.audio.playGroundRumble(0.65);
    ctx.triggerShake(2.6, 0.16);
  }

  private launchBoulder(ctx: TrapContext): void {
    const mode = this.def.boulderMode ?? 'roll';
    const speed = this.def.speed ?? 225;
    const dir = this.def.moveDir ?? -1;

    this.phase = 'rolling';
    this.phaseTimer = 0;
    this.lifecycleState = 'ACTIVE';
    this.active = true;

    if (mode === 'drop') {
      this.vx = dir * (speed * 0.18);
      this.vy = 85;
    } else {
      this.vx = dir * speed;
      this.vy = 0;
    }
    ctx.audio.playBoulderRoll();
  }

  public update(dt: number, ctx: TrapContext): void {
    const radius = this.def.boulderRadius ?? Math.max(16, Math.min(this.def.width, this.def.height) * 0.5);

    if (this.phase === 'dormant') {
      if (this.shouldActivate(ctx, dt)) {
        this.triggered = true;
        this.lifecycleState = 'TRIGGERED';
        this.fireChain(ctx);
        this.startWarning(ctx);
      }
      return;
    }

    this.phaseTimer += dt;

    if (this.phase === 'warning') {
      const delay = this.def.activationDelay ?? 0.36;
      if (this.phaseTimer >= delay) {
        this.launchBoulder(ctx);
      }
      return;
    }

    if (this.phase === 'rolling') {
      const mode = this.def.boulderMode ?? 'roll';
      const travel = this.def.travelDistance ?? 620;

      if (mode === 'drop') {
        this.vy = Math.min(620, this.vy + 1120 * dt);
        this.curX += this.vx * dt;
        this.curY += this.vy * dt;
        this.angle += (this.vx >= 0 ? 1 : -1) * 4.5 * dt;
        const floorY = this.def.floorY ?? 560;
        if (this.curY + radius >= floorY) {
          this.curY = floorY - radius;
          ctx.audio.playRockImpact();
          ctx.triggerShake(3.2, 0.12);
          this.phase = 'finished';
          this.repeatTimer = 0;
        }
      } else {
        this.curX += this.vx * dt;
        if (mode === 'bounce') {
          this.vy += 1250 * dt;
          this.curY += this.vy * dt;
          const floorY = this.def.floorY ?? this.def.y + radius;
          if (this.curY + radius >= floorY) {
            this.curY = floorY - radius;
            this.vy = -340;
            ctx.audio.playRockImpact();
          }
        }
        this.angle += (this.vx / Math.max(12, radius)) * dt;

        if (Math.abs(this.curX - this.def.x) >= travel || this.phaseTimer >= (this.def.duration ?? 6)) {
          this.phase = 'finished';
          this.repeatTimer = 0;
        }
      }
      return;
    }

    if (this.phase === 'finished') {
      if (this.def.boulderRepeatInterval && this.def.boulderRepeatInterval > 0) {
        this.repeatTimer += dt;
        if (this.repeatTimer >= this.def.boulderRepeatInterval) {
          this.startWarning(ctx);
        }
      }
    }
  }

  public override getHazardRects(): Rect[] {
    if (this.phase !== 'rolling') return [];
    const radius = this.def.boulderRadius ?? Math.max(16, Math.min(this.def.width, this.def.height) * 0.5);
    const hitHalf = radius * 0.72;
    return [
      {
        x: this.curX - hitHalf,
        y: this.curY - hitHalf,
        width: hitHalf * 2,
        height: hitHalf * 2,
      },
    ];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (this.phase === 'dormant' || this.phase === 'finished') return;

    const radius = this.def.boulderRadius ?? Math.max(16, Math.min(this.def.width, this.def.height) * 0.5);

    if (this.phase === 'warning') {
      const delay = Math.max(0.08, this.def.activationDelay ?? 0.36);
      const t = Math.min(1, this.phaseTimer / delay);
      const dir = this.def.moveDir ?? -1;
      const mode = this.def.boulderMode ?? 'roll';

      ctx.save();
      ctx.globalAlpha = 0.45 + 0.5 * t;
      ctx.strokeStyle = '#EA580C';
      ctx.fillStyle = '#F59E0B';
      ctx.lineWidth = 2.6;

      // Pulsing warning ring & directional arrow
      ctx.beginPath();
      ctx.arc(this.def.x, this.def.y, radius * (0.65 + 0.35 * t), 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      if (mode === 'drop') {
        ctx.moveTo(this.def.x - 8, this.def.y - 4);
        ctx.lineTo(this.def.x, this.def.y + 8);
        ctx.lineTo(this.def.x + 8, this.def.y - 4);
      } else {
        ctx.moveTo(this.def.x - 6 * dir, this.def.y - 8);
        ctx.lineTo(this.def.x + 7 * dir, this.def.y);
        ctx.lineTo(this.def.x - 6 * dir, this.def.y + 8);
      }
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Cracked mud-rock boulder rolling with earthen highlights
    ctx.save();
    ctx.translate(this.curX, this.curY);
    ctx.rotate(this.angle);

    // Outer irregular polygonal rock silhouette
    ctx.fillStyle = '#5B3418';
    ctx.strokeStyle = '#2B1406';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    const sides = 9;
    for (let i = 0; i < sides; i++) {
      const a = (Math.PI * 2 * i) / sides;
      const r = radius * (i % 2 === 0 ? 1.0 : 0.88);
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner clay facet
    ctx.fillStyle = '#8B5523';
    ctx.beginPath();
    ctx.arc(-radius * 0.18, -radius * 0.16, radius * 0.54, 0, Math.PI * 2);
    ctx.fill();

    // Glowing molten-earth warning crack lines so boulder reads crisply as a hazard
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-radius * 0.45, -radius * 0.1);
    ctx.lineTo(0, radius * 0.15);
    ctx.lineTo(radius * 0.42, -radius * 0.25);
    ctx.moveTo(0, radius * 0.15);
    ctx.lineTo(-radius * 0.15, radius * 0.52);
    ctx.stroke();

    ctx.restore();
  }
}
