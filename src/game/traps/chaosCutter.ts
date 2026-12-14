import { GAME_CONFIG } from '../config';
import { ChaosBehaviorKind, ChaosSpeedProfile, Rect, TrapDef } from '../types';
import { BaseTrap, TrapContext } from './trapBase';

const TRAIL_CAPACITY = 7;

/**
 * Computes deterministic instantaneous speed for any Chaos Speed Profile.
 */
export function evaluateChaosSpeed(
  baseSpeed: number,
  profile: ChaosSpeedProfile,
  t: number
): number {
  switch (profile) {
    case 'slow':
      return baseSpeed * 0.42;
    case 'normal':
      return baseSpeed;
    case 'fast':
      return baseSpeed * 1.18;
    case 'insane':
      return baseSpeed * 1.48;
    case 'variable':
      return baseSpeed * (0.62 + 0.58 * Math.sin(t * 4.0));
    case 'fakeSlow':
      return t < 0.72 ? baseSpeed * 0.34 : baseSpeed * 1.48;
    case 'fakeFast':
      if (t < 0.4) return baseSpeed * 1.45;
      if (t < 0.78) return baseSpeed * 0.08;
      return baseSpeed * 1.15;
  }
}

/**
 * ChaosCutterTrap:
 * Unified reusable Chaos Trap engine supporting physics-defying circular cutters
 * across 7 configurable behaviors and 7 speed profiles.
 *
 * Strictly obeys the Hidden Trap Lifecycle:
 *   DORMANT -> TRIGGERED -> EMERGING (visible telegraph, hitbox OFF < 0.65) -> ACTIVE -> RESET.
 */
export class ChaosCutterTrap extends BaseTrap {
  private cx = 0;
  private cy = 0;
  private baseCy = 0;
  private radius = 19;
  private angle = 0;
  private dir: 1 | -1 = 1;
  private emergeProgress = 0;
  private activeTime = 0;
  private despawned = false;
  private phasedOut = false;

  // Behavior-specific deterministic state
  private phaseIndex = 0;
  private phaseTimer = 0;
  private traveled = 0;
  private reversalsDone = 0;
  private burstTriggered = false;
  private gravityBroken = false;
  private vy = 0;
  private vx = 0;
  private invaderStartX = 0;
  private invaderStartY = 0;
  private invaderEndX = 0;
  private invaderEndY = 0;
  private invaderMarkerX = 0;
  private invaderMarkerY = 0;

  // Zero-allocation circular motion trail buffer
  private readonly trailX = new Float32Array(TRAIL_CAPACITY);
  private readonly trailY = new Float32Array(TRAIL_CAPACITY);
  private trailCount = 0;
  private trailTimer = 0;

  // Teleport / burst ring flash timer
  private flashTimer = 0;
  private emergeSoundPlayed = false;

  constructor(def: TrapDef) {
    super(def);
    this.reset();
  }

  public reset(): void {
    this.resetBase();
    this.radius = this.def.cutterRadius ?? Math.min(this.def.width, this.def.height) * 0.5;
    this.cx = this.def.x + this.def.width * 0.5;
    this.cy = this.def.y + this.def.height * 0.5;
    this.baseCy = this.cy;
    this.angle = 0;
    this.dir = this.def.initialDir ?? this.def.moveDir ?? 1;
    this.emergeProgress = 0;
    this.activeTime = 0;
    this.despawned = false;
    this.phasedOut = false;

    this.phaseIndex = 0;
    this.phaseTimer = 0;
    this.traveled = 0;
    this.reversalsDone = 0;
    this.burstTriggered = false;
    this.gravityBroken = false;
    this.vy = 0;
    this.vx = 0;
    this.invaderStartX = this.cx;
    this.invaderStartY = this.cy;
    this.invaderEndX = this.cx;
    this.invaderEndY = this.cy;

    this.trailCount = 0;
    this.trailTimer = 0;
    this.flashTimer = 0;
    this.emergeSoundPlayed = false;
  }

  public getCenter(): { x: number; y: number; radius: number } {
    return { x: this.cx, y: this.cy, radius: this.radius };
  }

  public isDespawned(): boolean {
    return this.despawned;
  }

  public isPhasedOut(): boolean {
    return this.phasedOut;
  }

  private pushTrailPoint(): void {
    for (let i = Math.min(this.trailCount, TRAIL_CAPACITY - 1); i > 0; i--) {
      this.trailX[i] = this.trailX[i - 1];
      this.trailY[i] = this.trailY[i - 1];
    }
    this.trailX[0] = this.cx;
    this.trailY[0] = this.cy;
    if (this.trailCount < TRAIL_CAPACITY) {
      this.trailCount += 1;
    }
  }

  private configureScreenInvader(ctx: TrapContext): void {
    const camX = ctx.cameraX ?? Math.max(0, ctx.player.x - GAME_CONFIG.VIEW_WIDTH * 0.42);
    const viewW = ctx.cameraViewWidth ?? GAME_CONFIG.VIEW_WIDTH;
    const viewH = GAME_CONFIG.VIEW_HEIGHT;
    const edge = this.def.screenEdge ?? 'right';
    const margin = this.radius + 26;

    if (edge === 'right') {
      this.invaderStartX = camX + viewW + margin;
      this.invaderStartY = this.def.y + this.def.height * 0.5;
      this.invaderEndX = camX - margin * 2;
      this.invaderEndY = this.invaderStartY;
      this.invaderMarkerX = camX + viewW - 14;
      this.invaderMarkerY = this.invaderStartY;
      this.dir = -1;
    } else if (edge === 'left') {
      this.invaderStartX = camX - margin;
      this.invaderStartY = this.def.y + this.def.height * 0.5;
      this.invaderEndX = camX + viewW + margin * 2;
      this.invaderEndY = this.invaderStartY;
      this.invaderMarkerX = camX + 14;
      this.invaderMarkerY = this.invaderStartY;
      this.dir = 1;
    } else if (edge === 'top') {
      this.invaderStartX = this.def.x + this.def.width * 0.5;
      this.invaderStartY = -margin;
      this.invaderEndX = this.invaderStartX;
      this.invaderEndY = viewH + margin * 2;
      this.invaderMarkerX = this.invaderStartX;
      this.invaderMarkerY = 14;
      this.dir = 1;
    } else {
      this.invaderStartX = this.def.x + this.def.width * 0.5;
      this.invaderStartY = viewH + margin;
      this.invaderEndX = this.invaderStartX;
      this.invaderEndY = -margin * 2;
      this.invaderMarkerX = this.invaderStartX;
      this.invaderMarkerY = viewH - 14;
      this.dir = -1;
    }

    this.cx = this.invaderStartX;
    this.cy = this.invaderStartY;
    this.baseCy = this.cy;
  }

  public update(dt: number, ctx: TrapContext): void {
    if (this.despawned) return;

    const delay = this.def.activationDelay ?? 0.04;
    const emergeDuration = Math.max(0.14, this.def.emergeDuration ?? 0.28);
    const rotSpeed = this.def.rotationSpeed ?? 15.5;
    const behavior: ChaosBehaviorKind = this.def.chaosBehavior ?? 'chaosHover';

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

    // STATE 2: TRIGGERED
    if (this.lifecycleState === 'TRIGGERED') {
      this.timer += dt;
      if (this.timer >= delay) {
        this.lifecycleState = 'EMERGING';
        this.timer = 0;
        this.flashTimer = 0.28;
        if (behavior === 'screenInvader') {
          this.configureScreenInvader(ctx);
        }
        if (!this.emergeSoundPlayed) {
          this.emergeSoundPlayed = true;
          if (behavior === 'teleport') {
            ctx.audio.playTeleportBlink();
          } else {
            ctx.audio.playMechanicalEmerge();
          }
          ctx.audio.playCutterSpin();
          ctx.triggerShake(2.2, 0.1);
        }
      }
      return;
    }

    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
    }

    // Spin continuously while emerging or active
    this.angle += rotSpeed * (this.dir || 1) * dt;

    // STATE 3: EMERGING
    if (this.lifecycleState === 'EMERGING') {
      this.emergeProgress = Math.min(1, this.emergeProgress + dt / emergeDuration);
      if (this.emergeProgress >= 1) {
        this.emergeProgress = 1;
        this.lifecycleState = 'ACTIVE';
        this.active = true;
        this.activeTime = 0;
        this.phaseTimer = 0;
        if (behavior === 'screenInvader') {
          ctx.audio.playChaosDash();
        }
      }
      return;
    }

    // STATE 4: ACTIVE
    this.activeTime += dt;
    const profile: ChaosSpeedProfile = this.def.speedProfile ?? 'normal';
    const baseSpeed = this.def.speed ?? 190;
    const speed = evaluateChaosSpeed(baseSpeed, profile, this.activeTime);

    switch (behavior) {
      case 'teleport':
        this.updateTeleport(dt, ctx, emergeDuration);
        break;
      case 'boomerang':
        this.updateBoomerang(dt, ctx, speed);
        break;
      case 'patientKiller':
        this.updatePatientKiller(dt, ctx, speed);
        break;
      case 'gravityBreaker':
        this.updateGravityBreaker(dt, ctx, speed);
        break;
      case 'screenInvader':
        this.updateScreenInvader(dt, speed);
        break;
      case 'shadowFollower':
        this.updateShadowFollower(dt, ctx, speed);
        break;
      case 'chaosHover':
      default:
        this.updateChaosHover(dt, speed);
        break;
    }

    // Update motion trail ring buffer for fast/dash hazards
    const wantsTrail =
      this.def.motionTrail ||
      profile === 'insane' ||
      profile === 'fast' ||
      profile === 'fakeSlow' ||
      behavior === 'screenInvader' ||
      behavior === 'boomerang' ||
      this.burstTriggered;

    if (wantsTrail && !this.phasedOut) {
      this.trailTimer += dt;
      if (this.trailTimer >= 0.025) {
        this.trailTimer = 0;
        this.pushTrailPoint();
      }
    } else if (this.phasedOut) {
      this.trailCount = 0;
    }

    // Optional timed despawn
    if (this.def.maxActiveTime != null && this.activeTime >= this.def.maxActiveTime) {
      this.emergeProgress = Math.max(0, this.emergeProgress - dt / emergeDuration);
      if (this.emergeProgress <= 0.02) {
        this.despawned = true;
        this.active = false;
      }
    }
  }

  private updateTeleport(dt: number, ctx: TrapContext, emergeDuration: number): void {
    const points = this.def.teleportPoints ?? [];
    const dwell = this.def.teleportDwell ?? 0.65;
    const approachRadius = this.def.approachRadius ?? 125;
    const pCx = ctx.player.x + ctx.player.width * 0.5;
    const pCy = ctx.player.y + ctx.player.height * 0.5;
    const dist = Math.hypot(pCx - this.cx, pCy - this.cy);

    // Phase 0: Waiting / visible at current point -> blink out when approached or dwell expires
    if (this.phaseIndex === 0) {
      this.phaseTimer += dt;
      const shouldBlink =
        (this.def.approachRadius != null && dist <= approachRadius && this.phaseTimer >= 0.14) ||
        this.phaseTimer >= dwell;
      if (shouldBlink) {
        this.phaseIndex = 1;
        this.phaseTimer = 0;
        this.phasedOut = true;
        this.emergeProgress = 0;
        this.trailCount = 0;
        ctx.audio.playTeleportBlink();
      }
      return;
    }

    // Phase 1: Brief vanished transit -> pick safe destination and begin re-emergence
    if (this.phaseIndex === 1) {
      this.phaseTimer += dt;
      if (this.phaseTimer >= 0.18) {
        if (points.length > 0) {
          const nextPt = points[this.reversalsDone % points.length];
          this.cx = nextPt.x;
          this.cy = nextPt.y;
          this.reversalsDone += 1;
        } else if (this.def.teleportRelative === 'behind') {
          // Safely behind player (never overlapping player!)
          const safeOffset = 128;
          const targetX = pCx - ctx.player.facing * safeOffset;
          this.cx = Math.max(
            this.def.moveMinX ?? 40,
            Math.min(this.def.moveMaxX ?? 9999, targetX)
          );
          this.cy = this.baseCy;
        } else if (this.def.teleportRelative === 'ahead') {
          const safeOffset = 148;
          const targetX = pCx + ctx.player.facing * safeOffset;
          this.cx = Math.max(
            this.def.moveMinX ?? 40,
            Math.min(this.def.moveMaxX ?? 9999, targetX)
          );
          this.cy = this.baseCy;
        } else if (this.def.targetX != null) {
          this.cx = this.def.targetX;
          this.cy = this.def.targetY ?? this.baseCy;
        }

        this.phasedOut = false;
        this.emergeProgress = 0;
        this.phaseIndex = 2;
        this.phaseTimer = 0;
        this.flashTimer = 0.28;
        ctx.audio.playTeleportBlink();
      }
      return;
    }

    // Phase 2: Re-emerging at new location (collision stays OFF until >= 0.65)
    if (this.phaseIndex === 2) {
      this.emergeProgress = Math.min(1, this.emergeProgress + dt / emergeDuration);
      if (this.emergeProgress >= 1) {
        this.emergeProgress = 1;
        this.phaseTimer = 0;
        if (this.def.teleportDashSpeed && this.def.teleportDashSpeed > 0) {
          this.phaseIndex = 3;
          this.traveled = 0;
          this.dir = this.def.teleportDashDir ?? (pCx >= this.cx ? 1 : -1);
          ctx.audio.playChaosDash();
        } else if (points.length > 1 && this.reversalsDone < points.length * 2) {
          this.phaseIndex = 0;
        } else {
          this.phaseIndex = 4; // Hold spinning cleanly
        }
      }
      return;
    }

    // Phase 3: High-speed bounded horizontal dash after teleport
    if (this.phaseIndex === 3) {
      const dashSpeed = this.def.teleportDashSpeed ?? 340;
      const maxDist = this.def.travelDistance ?? 320;
      const step = dashSpeed * dt;
      this.cx += this.dir * step;
      this.traveled += step;

      if (this.def.moveMinX != null) this.cx = Math.max(this.def.moveMinX, this.cx);
      if (this.def.moveMaxX != null) this.cx = Math.min(this.def.moveMaxX, this.cx);

      if (
        this.traveled >= maxDist ||
        (this.dir === 1 && this.def.moveMaxX != null && this.cx >= this.def.moveMaxX) ||
        (this.dir === -1 && this.def.moveMinX != null && this.cx <= this.def.moveMinX)
      ) {
        this.phaseIndex = 4;
        if (this.def.retractAfter != null) {
          this.phaseTimer = 0;
        }
      }
      return;
    }

    // Phase 4: Optional retract after finishing teleport sequence
    if (this.def.retractAfter != null) {
      this.phaseTimer += dt;
      if (this.phaseTimer >= this.def.retractAfter) {
        this.emergeProgress = Math.max(0, this.emergeProgress - dt / emergeDuration);
        if (this.emergeProgress <= 0.02) {
          this.despawned = true;
          this.active = false;
        }
      }
    }
  }

  private updateBoomerang(dt: number, ctx: TrapContext, speed: number): void {
    const maxDist = this.def.travelDistance ?? 310;
    const maxReversals = this.def.boomerangReversals ?? 1;
    const isReturning = this.reversalsDone % 2 === 1;
    const effSpeed =
      isReturning && this.def.boomerangReturnSpeed != null
        ? this.def.boomerangReturnSpeed
        : speed;

    // Optional blink-out during middle of return leg (harmless while phased out!)
    if (isReturning && this.def.boomerangBlinkReturn) {
      const progress = this.traveled / Math.max(1, maxDist);
      this.phasedOut = progress > 0.25 && progress < 0.52;
    } else {
      this.phasedOut = false;
    }

    const step = effSpeed * dt;
    this.cx += this.dir * step;
    this.traveled += step;

    if (this.def.moveMinX != null && this.cx < this.def.moveMinX) {
      this.cx = this.def.moveMinX;
      this.traveled = maxDist;
    }
    if (this.def.moveMaxX != null && this.cx > this.def.moveMaxX) {
      this.cx = this.def.moveMaxX;
      this.traveled = maxDist;
    }

    if (this.traveled >= maxDist) {
      if (this.reversalsDone < maxReversals) {
        this.reversalsDone += 1;
        this.traveled = 0;
        this.dir = this.dir === 1 ? -1 : 1;
        if (this.def.boomerangYShift) {
          const shiftDir = this.reversalsDone % 2 === 1 ? 1 : -1;
          this.cy += this.def.boomerangYShift * shiftDir;
        }
        this.flashTimer = 0.22;
        ctx.audio.playChaosDash();
      } else {
        this.despawned = true;
        this.active = false;
      }
    }
  }

  private updatePatientKiller(dt: number, ctx: TrapContext, speed: number): void {
    const pCx = ctx.player.x + ctx.player.width * 0.5;
    const pCy = ctx.player.y + ctx.player.height * 0.5;
    const approachRadius = this.def.approachRadius ?? 150;
    const waitLimit = this.def.waitThreshold ?? 1.1;

    if (!this.burstTriggered) {
      // Gentle tense creep/hover before bursting
      const creepSpeed = speed * 0.28;
      this.cx += this.dir * creepSpeed * dt;
      this.cy = this.baseCy + Math.sin(this.activeTime * 5.2) * 5;

      const dist = Math.hypot(pCx - this.cx, pCy - this.cy);
      if (dist <= approachRadius || this.activeTime >= waitLimit) {
        this.burstTriggered = true;
        this.flashTimer = 0.26;
        ctx.audio.playChaosDash();
        ctx.triggerShake(2.0, 0.08);
      }
    } else {
      const burst = this.def.burstSpeed ?? Math.max(310, (this.def.speed ?? 180) * 2.0);
      this.cx += this.dir * burst * dt;
      this.cy += (this.baseCy - this.cy) * Math.min(1, dt * 10);
    }

    if (this.def.moveMinX != null && this.def.moveMaxX != null) {
      const lo = Math.min(this.def.moveMinX, this.def.moveMaxX);
      const hi = Math.max(this.def.moveMinX, this.def.moveMaxX);
      if (this.cx <= lo) {
        this.cx = lo;
        this.dir = 1;
      } else if (this.cx >= hi) {
        this.cx = hi;
        this.dir = -1;
      }
    }
  }

  private updateGravityBreaker(dt: number, ctx: TrapContext, speed: number): void {
    const breakY = this.def.gravityBreakAt ?? this.baseCy + 110;
    const mode = this.def.gravityBreakMode ?? 'upward';

    if (!this.gravityBroken) {
      // Appears to drop with gravity first
      this.vy = Math.min(540, this.vy + 1180 * dt);
      this.cy += this.vy * dt;
      if (this.cy >= breakY) {
        this.cy = breakY;
        this.gravityBroken = true;
        this.phaseTimer = 0;
        this.flashTimer = 0.25;
        ctx.audio.playTeleportBlink();
        if (mode === 'upward') {
          this.vy = -(speed * 1.45);
        } else if (mode === 'sideways') {
          this.vy = 0;
          this.vx = this.dir * speed * 1.6;
        } else {
          this.vy = 0;
          this.vx = this.dir * speed;
        }
      }
      return;
    }

    this.phaseTimer += dt;
    if (mode === 'upward') {
      // Falls UPWARDS defying gravity, oscillating smoothly if bounds are set
      this.cy += this.vy * dt;
      const minY = this.def.moveMinY ?? 90;
      const maxY = this.def.moveMaxY ?? breakY;
      if (this.cy <= minY) {
        this.cy = minY;
        this.vy = Math.abs(this.vy);
      } else if (this.cy >= maxY) {
        this.cy = maxY;
        this.vy = -Math.abs(this.vy);
      }
    } else if (mode === 'sideways') {
      // Snaps horizontally and patrols strictly within bounds
      this.cx += this.vx * dt;
      const lo = this.def.moveMinX ?? this.def.x - 160;
      const hi = this.def.moveMaxX ?? this.def.x + 160;
      if (this.cx <= lo) {
        this.cx = lo;
        this.vx = Math.abs(this.vx);
        this.dir = 1;
      } else if (this.cx >= hi) {
        this.cx = hi;
        this.vx = -Math.abs(this.vx);
        this.dir = -1;
      }
    } else {
      // Floating curved hover after breaking gravity
      this.cx += this.vx * dt;
      const amp = this.def.curveAmplitude ?? 34;
      const freq = this.def.curveFrequency ?? 4.2;
      this.cy = breakY + Math.sin(this.phaseTimer * freq) * amp;
      if (this.def.moveMinX != null && this.def.moveMaxX != null) {
        if (this.cx <= this.def.moveMinX) {
          this.cx = this.def.moveMinX;
          this.vx = Math.abs(this.vx);
          this.dir = 1;
        } else if (this.cx >= this.def.moveMaxX) {
          this.cx = this.def.moveMaxX;
          this.vx = -Math.abs(this.vx);
          this.dir = -1;
        }
      }
    }
  }

  private updateScreenInvader(dt: number, speed: number): void {
    const edge = this.def.screenEdge ?? 'right';
    const step = speed * dt;
    if (edge === 'right') {
      this.cx -= step;
      if (this.cx <= this.invaderEndX) {
        this.despawned = true;
        this.active = false;
      }
    } else if (edge === 'left') {
      this.cx += step;
      if (this.cx >= this.invaderEndX) {
        this.despawned = true;
        this.active = false;
      }
    } else if (edge === 'top') {
      this.cy += step;
      if (this.cy >= this.invaderEndY) {
        this.despawned = true;
        this.active = false;
      }
    } else {
      this.cy -= step;
      if (this.cy <= this.invaderEndY) {
        this.despawned = true;
        this.active = false;
      }
    }
  }

  private updateShadowFollower(dt: number, ctx: TrapContext, speed: number): void {
    const followDuration = this.def.duration ?? 2.1;
    const pCx = ctx.player.x + ctx.player.width * 0.5;
    const pCy = ctx.player.y + ctx.player.height * 0.5;

    if (this.activeTime < followDuration) {
      const dx = pCx - this.cx;
      const dy = pCy - this.cy;
      const dist = Math.hypot(dx, dy);
      if (dist > 4) {
        const step = Math.min(dist, speed * dt);
        this.cx += (dx / dist) * step;
        this.cy += (dy / dist) * step * 0.72;
        this.dir = dx >= 0 ? 1 : -1;
      }
      if (this.def.moveMinX != null) this.cx = Math.max(this.def.moveMinX, this.cx);
      if (this.def.moveMaxX != null) this.cx = Math.min(this.def.moveMaxX, this.cx);
      if (this.def.moveMinY != null) this.cy = Math.max(this.def.moveMinY, this.cy);
      if (this.def.moveMaxY != null) this.cy = Math.min(this.def.moveMaxY, this.cy);
    } else {
      // Predictably retreats upward & vanishes after duration (no infinite homing)
      this.cy -= 220 * dt;
      this.emergeProgress = Math.max(0, this.emergeProgress - dt * 2.8);
      if (this.emergeProgress <= 0.02) {
        this.despawned = true;
        this.active = false;
      }
    }
  }

  private updateChaosHover(dt: number, speed: number): void {
    const loX = this.def.moveMinX ?? this.cx;
    const hiX = this.def.moveMaxX ?? this.cx;
    if (hiX > loX) {
      this.cx += this.dir * speed * dt;
      if (this.cx >= hiX) {
        this.cx = hiX;
        this.dir = -1;
      } else if (this.cx <= loX) {
        this.cx = loX;
        this.dir = 1;
      }
    }

    const amp = this.def.curveAmplitude ?? 0;
    const freq = this.def.curveFrequency ?? 3.6;
    if (amp > 0) {
      this.cy = this.baseCy + Math.sin(this.activeTime * freq) * amp;
    } else if (this.def.moveMinY != null && this.def.moveMaxY != null) {
      const loY = Math.min(this.def.moveMinY, this.def.moveMaxY);
      const hiY = Math.max(this.def.moveMinY, this.def.moveMaxY);
      this.cy += this.dir * speed * dt;
      if (this.cy >= hiY) {
        this.cy = hiY;
        this.dir = -1;
      } else if (this.cy <= loY) {
        this.cy = loY;
        this.dir = 1;
      }
    }
  }

  public getHazardRects(): Rect[] {
    if (
      this.despawned ||
      this.phasedOut ||
      this.lifecycleState === 'DORMANT' ||
      this.lifecycleState === 'TRIGGERED' ||
      this.emergeProgress < 0.65
    ) {
      return [];
    }

    const effR = this.radius * Math.min(1, this.emergeProgress);
    const wide = effR * 0.74;
    const narrow = effR * 0.46;

    return [
      {
        x: this.cx - wide,
        y: this.cy - narrow,
        width: wide * 2,
        height: narrow * 2,
      },
      {
        x: this.cx - narrow,
        y: this.cy - wide,
        width: narrow * 2,
        height: wide * 2,
      },
    ];
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (
      this.despawned ||
      this.phasedOut ||
      this.lifecycleState === 'DORMANT' ||
      this.lifecycleState === 'TRIGGERED' ||
      this.emergeProgress <= 0.01
    ) {
      return;
    }

    const scale = 0.25 + 0.75 * this.emergeProgress;
    const r = this.radius * scale;

    ctx.save();

    // Visible viewport-edge pulse marker during Screen Invader emergence
    if (this.def.chaosBehavior === 'screenInvader' && this.lifecycleState === 'EMERGING') {
      ctx.strokeStyle = GAME_CONFIG.COLORS.DANGER;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.85 * (1 - this.emergeProgress * 0.4);
      ctx.beginPath();
      ctx.arc(this.invaderMarkerX, this.invaderMarkerY, 8 + this.emergeProgress * 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = GAME_CONFIG.COLORS.DANGER;
      ctx.beginPath();
      ctx.arc(this.invaderMarkerX, this.invaderMarkerY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Motion trails for fast / chaotic / dash attacks
    if (this.trailCount > 0) {
      for (let i = this.trailCount - 1; i >= 0; i--) {
        const ratio = 1 - (i + 1) / (this.trailCount + 1);
        ctx.globalAlpha = ratio * 0.24 * this.emergeProgress;
        ctx.fillStyle = i < 2 ? GAME_CONFIG.COLORS.DANGER : GAME_CONFIG.COLORS.SOLID;
        ctx.beginPath();
        ctx.arc(this.trailX[i], this.trailY[i], r * (0.55 + ratio * 0.3), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Brief crimson emergence / teleport / burst pulse ring
    if (this.flashTimer > 0 || this.emergeProgress < 0.95) {
      const pulse = this.flashTimer > 0 ? this.flashTimer / 0.28 : 1 - this.emergeProgress;
      ctx.strokeStyle = GAME_CONFIG.COLORS.DANGER;
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = Math.min(0.85, pulse * 0.95);
      ctx.beginPath();
      ctx.arc(this.cx, this.cy, this.radius * (1.1 + (1 - pulse) * 0.75), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Crisp monochrome rotating circular cutter blade with subtle red core
    ctx.translate(this.cx, this.cy);
    ctx.rotate(this.angle);

    const teeth = 12;
    const outerR = r;
    const innerR = r * 0.72;

    ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const aTip = ((i + 0.36) / teeth) * Math.PI * 2;
      const aValley = ((i + 0.84) / teeth) * Math.PI * 2;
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

    // Inner machined disc
    ctx.fillStyle = GAME_CONFIG.COLORS.WHITE;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = GAME_CONFIG.COLORS.SOLID;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle red chaos danger accent cross + hub
    ctx.strokeStyle = GAME_CONFIG.COLORS.DANGER;
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2);
      ctx.lineTo(Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66);
      ctx.stroke();
    }

    ctx.fillStyle = GAME_CONFIG.COLORS.DANGER;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
