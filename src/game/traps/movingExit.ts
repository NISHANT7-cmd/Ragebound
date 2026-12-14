import { TrapDef } from '../types';
import { BaseTrap, TrapContext } from './trapBase';

/**
 * MovingExit: Moves the level's exit door smoothly to a new target coordinate
 * when the player gets close — classic psychological surprise!
 */
export class MovingExitTrap extends BaseTrap {
  private startX = 0;
  private startY = 0;
  private progress = 0;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.progress = 0;
    this.startX = this.def.x;
    this.startY = this.def.y;
  }

  public update(dt: number, ctx: TrapContext): void {
    if (!this.triggered && this.shouldActivate(ctx)) {
      this.triggered = true;
      this.active = true;
      this.startX = ctx.exitDoor.x;
      this.startY = ctx.exitDoor.y;
      ctx.audio.playTrapActivate();
      this.fireChain(ctx);
    }

    if (this.triggered && !this.active) {
      this.active = true;
      this.startX = ctx.exitDoor.x;
      this.startY = ctx.exitDoor.y;
      ctx.audio.playTrapActivate();
    }

    if (this.active && this.progress < 1) {
      const speed = this.def.speed ?? 4.8;
      this.progress = Math.min(1, this.progress + dt * speed);
      // Crisp ease-out cubic
      const eased = 1 - Math.pow(1 - this.progress, 3);
      const targetX = this.def.targetX ?? this.startX + 90;
      const targetY = this.def.targetY ?? this.startY;
      ctx.exitDoor.setPosition(
        this.startX + (targetX - this.startX) * eased,
        this.startY + (targetY - this.startY) * eased
      );
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (!this.active || this.progress >= 1) return;
    // Brief subtle horizontal slide lines behind the moving exit
    ctx.save();
    ctx.strokeStyle = 'rgba(225, 29, 46, 0.45)';
    ctx.lineWidth = 2;
    const targetX = this.def.targetX ?? this.startX + 90;
    const dir = Math.sign(targetX - this.startX) || 1;
    const x = this.startX + (targetX - this.startX) * this.progress - dir * 10;
    for (let i = 0; i < 3; i++) {
      const ly = this.startY + 14 + i * 20;
      ctx.beginPath();
      ctx.moveTo(x, ly);
      ctx.lineTo(x - dir * 18, ly);
      ctx.stroke();
    }
    ctx.restore();
  }
}
