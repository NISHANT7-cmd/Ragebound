import { GAME_CONFIG } from '../config';
import { CutterMode, EmergeDirection, Rect, TrapDef } from '../types';
import { BaseTrap, TrapContext } from './trapBase';
import { getActiveWorldTheme } from '../worldTheme';

/**
 * CircularCutterTrap:
 * Mechanical monochrome circular sawblade with subtle red danger accent.
 * Strictly obeys the Batch 06 Hidden Trap Lifecycle:
 *   DORMANT   -> Completely invisible, zero collision.
 *   TRIGGERED -> Trigger activated, optional brief pre-emergence delay.
 *   EMERGING  -> Aperture opens & rotating blade slides out from concealed compartment.
 *                Collision stays OFF until emergeProgress >= 0.65 (fair reaction window).
 *   ACTIVE    -> Executes deterministic bounded movement & rotation.
 *   RESET     -> Restores full dormant state on death or restart.
 */
export class CircularCutterTrap extends BaseTrap {
  private cx = 0;
  private cy = 0;
  private startCx = 0;
  private startCy = 0;
  private radius = 20;
  private angle = 0;
  private dir: 1 | -1 = 1;
  private emergeProgress = 0; // 0 = concealed, 1 = fully emerged
  private activeTime = 0;
  private traveled = 0;
  private stopped = false;
  private emergeSoundPlayed = false;
  private spinSoundPlayed = false;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.radius = this.def.cutterRadius ?? Math.min(this.def.width, this.def.height) * 0.5;
    this.startCx = this.def.x + this.def.width * 0.5;
    this.startCy = this.def.y + this.def.height * 0.5;
    this.cx = this.startCx;
    this.cy = this.startCy;
    this.angle = 0;
    this.dir = this.def.initialDir ?? this.def.moveDir ?? 1;
    this.emergeProgress = 0;
    this.activeTime = 0;
    this.traveled = 0;
    this.stopped = false;
    this.emergeSoundPlayed = false;
    this.spinSoundPlayed = false;
  }

  private getEmergeOffset(): { ox: number; oy: number } {
    const mode: CutterMode = this.def.cutterMode ?? 'horizontal';
    const defaultFrom: EmergeDirection =
      mode === 'rising'
        ? 'bottom'
        : mode === 'vertical'
          ? 'bottom'
          : this.dir === 1
            ? 'left'
            : 'right';
    const from = this.def.emergeFrom ?? defaultFrom;
    const hideDist = this.radius * 2.15 * (1 - this.emergeProgress);

    switch (from) {
      case 'left':
        return { ox: -hideDist, oy: 0 };
      case 'right':
        return { ox: hideDist, oy: 0 };
      case 'top':
        return { ox: 0, oy: -hideDist };
      case 'bottom':
        return { ox: 0, oy: hideDist };
      case 'center':
      default:
        return { ox: 0, oy: 0 };
    }
  }

  public getCenter(): { x: number; y: number; radius: number } {
    const { ox, oy } = this.getEmergeOffset();
    return {
      x: this.cx + ox,
      y: this.cy + oy,
      radius: this.radius,
    };
  }

  public update(dt: number, ctx: TrapContext): void {
    const delay = this.def.activationDelay ?? 0.04;
    const emergeDuration = Math.max(0.12, this.def.emergeDuration ?? 0.26);
    const rotSpeed = this.def.rotationSpeed ?? 12.5;
    const mode: CutterMode = this.def.cutterMode ?? 'horizontal';

    // STATE 1: DORMANT
    if (this.lifecycleState === 'DORMANT') {
      if (this.shouldActivate(ctx)) {
        this.triggered = true;
        this.lifecycleState = 'TRIGGERED';
        this.timer = 0;
        this.fireChain(ctx);
      }
      return;
    }

    // STATE 2: TRIGGERED (pre-emergence delay)
    if (this.lifecycleState === 'TRIGGERED') {
      this.timer += dt;
      if (this.timer >= delay) {
        this.lifecycleState = 'EMERGING';
        this.timer = 0;
        if (!this.emergeSoundPlayed) {
          this.emergeSoundPlayed = true;
          ctx.audio.playMechanicalEmerge();
          ctx.triggerShake(2.0, 0.09);
        }
      }
      return;
    }

    // Rotate blade smoothly during EMERGING and ACTIVE
    this.angle += rotSpeed * this.dir * dt;

    // STATE 3: EMERGING
    if (this.lifecycleState === 'EMERGING') {
      this.emergeProgress = Math.min(1, this.emergeProgress + dt / emergeDuration);
      if (this.emergeProgress >= 0.45 && !this.spinSoundPlayed) {
        this.spinSoundPlayed = true;
        ctx.audio.playCutterSpin();
      }
      if (this.emergeProgress >= 1) {
        this.emergeProgress = 1;
        this.lifecycleState = 'ACTIVE';
        this.active = true;
        this.activeTime = 0;
      }
      return;
    }

    // STATE 4: ACTIVE
    this.activeTime += dt;
    if (this.stopped) return;

    const speed = this.def.speed ?? 165;

    if (mode === 'horizontal') {
      const minX = this.def.moveMinX ?? this.startCx;
      const maxX = this.def.moveMaxX ?? this.startCx + (this.def.travelDistance ?? 180);
      const lo = Math.min(minX, maxX);
      const hi = Math.max(minX, maxX);

      if (hi > lo) {
        this.cx += this.dir * speed * dt;
        if (this.cx >= hi) {
          this.cx = hi;
          this.dir = -1;
          ctx.audio.playCutterMove();
        } else if (this.cx <= lo) {
          this.cx = lo;
          this.dir = 1;
          ctx.audio.playCutterMove();
        }
      }
    } else if (mode === 'vertical') {
      const minY = this.def.moveMinY ?? this.startCy - (this.def.travelDistance ?? 110);
      const maxY = this.def.moveMaxY ?? this.startCy;
      const lo = Math.min(minY, maxY);
      const hi = Math.max(minY, maxY);

      if (hi > lo) {
        this.cy += this.dir * speed * dt;
        if (this.cy >= hi) {
          this.cy = hi;
          this.dir = -1;
          ctx.audio.playCutterMove();
        } else if (this.cy <= lo) {
          this.cy = lo;
          this.dir = 1;
          ctx.audio.playCutterMove();
        }
      }
    } else if (mode === 'rising') {
      const targetY = this.def.targetY ?? this.startCy - (this.def.travelDistance ?? 44);
      const lo = Math.min(this.def.moveMinY ?? targetY, targetY);
      const hi = Math.max(this.def.moveMaxY ?? this.startCy, targetY);

      if (this.def.moveMinY != null && this.def.moveMaxY != null && hi > lo) {
        // Rise first, then oscillate cleanly within bounds
        this.cy += this.dir * speed * dt;
        if (this.cy <= lo) {
          this.cy = lo;
          this.dir = 1;
          ctx.audio.playCutterMove();
        } else if (this.cy >= hi) {
          this.cy = hi;
          this.dir = -1;
          ctx.audio.playCutterMove();
        }
      } else {
        // Smooth rise to targetY, then hold spinning
        if (this.cy > targetY) {
          this.cy = Math.max(targetY, this.cy - speed * dt);
        }
      }
    } else if (mode === 'following') {
      // Moves strictly along a limited predefined route behind the player; never tracks indefinitely
      const maxDist = this.def.travelDistance ?? 220;
      const moveDir = this.def.moveDir ?? this.dir;
      const step = speed * dt;
      this.cx += moveDir * step;
      this.traveled += step;

      if (this.def.moveMinX != null) {
        this.cx = Math.max(this.def.moveMinX, this.cx);
      }
      if (this.def.moveMaxX != null) {
        this.cx = Math.min(this.def.moveMaxX, this.cx);
      }

      if (
        this.traveled >= maxDist ||
        (moveDir === 1 && this.def.moveMaxX != null && this.cx >= this.def.moveMaxX) ||
        (moveDir === -1 && this.def.moveMinX != null && this.cx <= this.def.moveMinX)
      ) {
        this.stopped = true;
      }
    } else if (mode === 'ambush') {
      // Rapid bounded ambush lunge (horizontal or stationary spinning)
      if (this.def.moveMinX != null && this.def.moveMaxX != null) {
        const lo = Math.min(this.def.moveMinX, this.def.moveMaxX);
        const hi = Math.max(this.def.moveMinX, this.def.moveMaxX);
        this.cx += this.dir * speed * dt;
        if (this.cx >= hi) {
          this.cx = hi;
          this.dir = -1;
          ctx.audio.playCutterMove();
        } else if (this.cx <= lo) {
          this.cx = lo;
          this.dir = 1;
          ctx.audio.playCutterMove();
        }
      } else if (this.def.travelDistance && this.def.travelDistance > 0) {
        const moveDir = this.def.moveDir ?? this.dir;
        const step = speed * dt;
        this.cx += moveDir * step;
        this.traveled += step;
        if (this.traveled >= this.def.travelDistance) {
          this.stopped = true;
        }
      }
    }

    // Optional retraction after configured duration
    if (this.def.retractAfter != null && this.activeTime >= this.def.retractAfter) {
      this.emergeProgress = Math.max(0, this.emergeProgress - dt / emergeDuration);
      if (this.emergeProgress <= 0.01) {
        this.stopped = true;
        this.active = false;
      }
    }
  }

  public getHazardRects(): Rect[] {
    // Strictly ZERO collision while DORMANT, TRIGGERED, or early EMERGING
    if (this.lifecycleState === 'DORMANT' || this.lifecycleState === 'TRIGGERED') {
      return [];
    }
    if (this.emergeProgress < 0.65) {
      return [];
    }

    const { x: centerX, y: centerY } = this.getCenter();
    const effR = this.radius * (this.def.emergeFrom === 'center' ? this.emergeProgress : 1);
    // Tight octagonal cross inscribed strictly within 0.84*radius so visual blade & hitbox match closely
    const wide = effR * 0.74;
    const narrow = effR * 0.46;

    return [
      {
        x: centerX - wide,
        y: centerY - narrow,
        width: wide * 2,
        height: narrow * 2,
      },
      {
        x: centerX - narrow,
        y: centerY - wide,
        width: narrow * 2,
        height: wide * 2,
      },
    ];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    // Completely invisible while DORMANT or waiting in TRIGGERED delay
    if (
      this.lifecycleState === 'DORMANT' ||
      this.lifecycleState === 'TRIGGERED' ||
      this.emergeProgress <= 0.01
    ) {
      return;
    }

    const { x: drawX, y: drawY } = this.getCenter();
    const scale = this.def.emergeFrom === 'center' ? 0.25 + 0.75 * this.emergeProgress : 1;
    const r = this.radius * scale;

    ctx.save();

    const theme = getActiveWorldTheme();
    // Concealed aperture slot mark at emergence origin (no movement boundary/track lines!)
    const mode: CutterMode = this.def.cutterMode ?? 'horizontal';
    ctx.globalAlpha = Math.min(1, this.emergeProgress);
    if (this.emergeProgress < 0.99 || mode === 'rising') {
      ctx.fillStyle = theme.danger;
      ctx.globalAlpha = 0.35 * this.emergeProgress;
      ctx.fillRect(this.startCx - r * 0.85, this.startCy - 2, r * 1.7, 4);
      ctx.globalAlpha = 1;
    }

    // Draw rotating sawblade
    ctx.translate(drawX, drawY);
    ctx.rotate(this.angle);

    const teeth = 12;
    const outerR = r;
    const innerR = r * 0.73;

    // Sharp mechanical teeth silhouette
    ctx.fillStyle = theme.isBlockWorld ? '#5B3920' : GAME_CONFIG.COLORS.SOLID;
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const aTip = ((i + 0.38) / teeth) * Math.PI * 2;
      const aValley = ((i + 0.85) / teeth) * Math.PI * 2;
      if (i === 0) {
        ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      } else {
        ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      }
      ctx.lineTo(Math.cos(aTip) * outerR, Math.sin(aTip) * outerR);
      ctx.lineTo(Math.cos(aValley) * innerR, Math.sin(aValley) * innerR);
    }
    ctx.closePath();
    ctx.fill();

    if (theme.isBlockWorld) {
      ctx.strokeStyle = '#D9942A';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Crisp inner machined disc
    ctx.fillStyle = theme.isBlockWorld ? '#E3B04B' : GAME_CONFIG.COLORS.WHITE;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
    ctx.fill();

    // Danger mechanical hub & directional ticks
    ctx.strokeStyle = theme.isBlockWorld ? '#3A1C08' : GAME_CONFIG.COLORS.SOLID;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = theme.danger;
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24);
      ctx.lineTo(Math.cos(a) * r * 0.64, Math.sin(a) * r * 0.64);
      ctx.stroke();
    }

    ctx.fillStyle = theme.isBlockWorld ? '#3A1C08' : GAME_CONFIG.COLORS.DANGER;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
