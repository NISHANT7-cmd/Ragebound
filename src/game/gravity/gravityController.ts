import {
  GravityHudState,
  GravityRootDef,
  GravityState,
  GravitySwitchDef,
  GravityZoneDef,
  LevelCheckpointDef,
  LevelDef,
  Point,
  Rect,
} from '../types';
import { Player } from '../entities/player';
import { AudioEngine } from '../engine/audio';
import { rectsOverlap } from '../engine/collision';

interface ZoneRuntime {
  def: GravityZoneDef;
  effectiveKind: GravityZoneDef['kind'];
  revealed: boolean;
  useCount: number;
  playerInside: boolean;
  armedTimer: number;
  triggeredWhileInside: boolean;
  cooldownTimer: number;
  flashTimer: number;
}

interface SwitchRuntime {
  def: GravitySwitchDef;
  playerInside: boolean;
  cooldownTimer: number;
  pressAnim: number;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  shade: string;
}

interface FlipRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  inverted: boolean;
}

export interface GravityUpdateContext {
  dt: number;
  player: Player;
  solids: Rect[];
  audio: AudioEngine;
  cameraX: number;
  cameraViewWidth: number;
  triggerShake: (magnitude: number, duration: number) => void;
  spawnInversionBurst?: (x: number, y: number, inverted: boolean) => void;
}

/**
 * Reusable Gravity Inversion System for World 02 Batch 05 (Levels 33–35).
 * Manages NORMAL_GRAVITY, INVERTED_GRAVITY, GRAVITY_TRANSITION, and GRAVITY_LOCKED states,
 * automatic gravity zones, manual mud-block switches, checkpoints, hanging roots,
 * and directional floating soil particles.
 */
export class GravityController {
  private readonly level: LevelDef;
  private zones: ZoneRuntime[] = [];
  private switches: SwitchRuntime[] = [];
  private roots: GravityRootDef[] = [];
  private motes: AmbientMote[] = [];
  private flipRings: FlipRing[] = [];

  private state: GravityState = 'NORMAL_GRAVITY';
  private locked = false;
  private elapsed = 0;
  private bannerText = '';
  private bannerTimer = 0;

  private activeCheckpoint: LevelCheckpointDef | null = null;
  private checkpointReached = false;

  constructor(level: LevelDef) {
    this.level = level;
    this.roots = level.gravity?.hangingRoots ? [...level.gravity.hangingRoots] : [];
    this.initMotes();
    this.reset(false);
  }

  private initMotes(): void {
    this.motes = [];
    const shades = ['#6E411E', '#8F5829', '#A86A34', '#5A3416', '#C88542'];
    const count = 42;
    for (let i = 0; i < count; i++) {
      this.motes.push({
        x: (i * 239) % Math.max(960, this.level.width),
        y: (i * 97) % this.level.height,
        vx: ((i % 5) - 2) * 5.5,
        vy: 16 + (i % 7) * 5,
        size: 2.2 + (i % 3) * 1.1,
        alpha: 0.28 + (i % 4) * 0.1,
        shade: shades[i % shades.length],
      });
    }
  }

  public reset(preserveCheckpoint: boolean): void {
    if (!preserveCheckpoint) {
      this.activeCheckpoint = null;
      this.checkpointReached = false;
    }

    const cfg = this.level.gravity;
    this.zones = (cfg?.zones ?? []).map((def) => ({
      def,
      effectiveKind: def.kind,
      revealed: def.betrayalMode !== 'revealAfterCross',
      useCount: 0,
      playerInside: false,
      armedTimer: 0,
      triggeredWhileInside: false,
      cooldownTimer: 0,
      flashTimer: 0,
    }));

    this.switches = (cfg?.switches ?? []).map((def) => ({
      def,
      playerInside: false,
      cooldownTimer: 0,
      pressAnim: 0,
    }));

    const initDir = this.getSpawnGravityDir();
    this.state = initDir === -1 ? 'INVERTED_GRAVITY' : 'NORMAL_GRAVITY';
    this.locked = false;
    this.flipRings = [];
    this.bannerText = '';
    this.bannerTimer = 0;
  }

  public getSpawnPoint(): Point {
    if (this.activeCheckpoint) {
      return { x: this.activeCheckpoint.x, y: this.activeCheckpoint.y };
    }
    return this.level.spawn;
  }

  public getSpawnGravityDir(): 1 | -1 {
    if (this.activeCheckpoint?.gravityDir) {
      return this.activeCheckpoint.gravityDir;
    }
    return this.level.gravity?.initialGravity ?? 1;
  }

  public getState(): GravityState {
    return this.state;
  }

  public isLocked(): boolean {
    return this.locked;
  }

  public getHudState(player: Player): GravityHudState | null {
    const hasGravityMechanics = this.zones.length > 0 || this.switches.length > 0;
    if (!hasGravityMechanics && this.bannerTimer <= 0) {
      return null;
    }
    return {
      state: this.state,
      dir: player.gravityDir,
      locked: this.locked,
      bannerText: this.bannerTimer > 0 ? this.bannerText : undefined,
      checkpointReached: this.checkpointReached,
    };
  }

  public update(ctx: GravityUpdateContext): boolean {
    const { dt, player, solids, audio, cameraX, cameraViewWidth } = ctx;
    this.elapsed += dt;
    let flippedThisStep = false;

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    }

    // Update ambient floating/falling soil motes aligned with active gravity direction
    const g = player.gravityDir;
    const viewMinX = cameraX - 120;
    const viewMaxX = cameraX + cameraViewWidth + 120;
    for (const m of this.motes) {
      m.x += m.vx * dt;
      m.y += m.vy * g * dt;
      if (m.y > this.level.height + 16) {
        m.y = -10;
      } else if (m.y < -16) {
        m.y = this.level.height + 10;
      }
      if (m.x < viewMinX) {
        m.x = viewMaxX - Math.random() * 60;
      } else if (m.x > viewMaxX) {
        m.x = viewMinX + Math.random() * 60;
      }
    }

    // Update visual pulse rings
    for (let i = this.flipRings.length - 1; i >= 0; i--) {
      const r = this.flipRings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.flipRings.splice(i, 1);
      } else {
        const progress = 1 - r.life / r.maxLife;
        r.radius = 8 + (r.maxRadius - 8) * (1 - Math.pow(1 - progress, 3));
      }
    }

    if (!player.alive) return false;

    const bounds = player.getBounds();

    // Checkpoints
    if (this.level.checkpoints && this.level.checkpoints.length > 0) {
      for (const cp of this.level.checkpoints) {
        const alreadyActive = this.activeCheckpoint && this.activeCheckpoint.id === cp.id;
        if (!alreadyActive && player.x >= cp.triggerX) {
          this.activeCheckpoint = cp;
          this.checkpointReached = true;
          audio.playCheckpoint();
          this.showBanner('CHECKPOINT REACHED', 2.0);
        }
      }
    }

    // 1. Reveal any gravity betrayal zones & evaluate GRAVITY_LOCKED zones
    let insideLockZone = false;
    for (const z of this.zones) {
      if (z.cooldownTimer > 0) z.cooldownTimer = Math.max(0, z.cooldownTimer - dt);
      if (z.flashTimer > 0) z.flashTimer = Math.max(0, z.flashTimer - dt);

      if (!z.revealed && z.def.betrayalMode === 'revealAfterCross') {
        const thresholdX = z.def.revealAfterX ?? z.def.x - 45;
        if (player.x >= thresholdX) {
          z.revealed = true;
          z.flashTimer = 0.45;
          audio.playBetrayalTrigger();
        }
      }

      const inside = z.revealed && rectsOverlap(bounds, z.def);
      z.playerInside = inside;
      if (!inside) {
        z.armedTimer = 0;
        z.triggeredWhileInside = false;
      } else if (z.effectiveKind === 'lock') {
        insideLockZone = true;
      }
    }
    this.locked = insideLockZone;

    // 2. Evaluate Automatic Gravity Zones (only when revealed & not locked)
    if (!this.locked) {
      for (const z of this.zones) {
        if (!z.revealed || z.effectiveKind === 'lock') continue;
        if (z.def.betrayalMode === 'oneShot' && z.useCount >= 1) continue;
        if (!z.playerInside || z.triggeredWhileInside || z.cooldownTimer > 0) continue;

        const targetDir: 1 | -1 =
          z.effectiveKind === 'autoInvert'
            ? -1
            : z.effectiveKind === 'autoNormal'
              ? 1
              : player.gravityDir === 1
                ? -1
                : 1;

        if (targetDir === player.gravityDir) {
          z.triggeredWhileInside = true;
          continue;
        }

        const warningTime = z.def.warningTime ?? 0.08;
        z.armedTimer += dt;
        if (z.armedTimer >= warningTime) {
          z.triggeredWhileInside = true;
          z.cooldownTimer = z.def.cooldown ?? 0.55;
          z.flashTimer = 0.35;
          z.useCount += 1;
          this.applyGravityChange(player, solids, targetDir, false, ctx);
          flippedThisStep = true;

          // Betrayal mode: invert zone polarity after first use so backtracking behaves unexpectedly
          if (z.def.betrayalMode === 'invertAfterUse') {
            if (z.effectiveKind === 'autoInvert') z.effectiveKind = 'autoNormal';
            else if (z.effectiveKind === 'autoNormal') z.effectiveKind = 'autoInvert';
          }
        }
      }
    }

    // 3. Evaluate Manual Gravity Switches (distinct mud-block pads on floor or ceiling)
    for (const sw of this.switches) {
      if (sw.cooldownTimer > 0) sw.cooldownTimer = Math.max(0, sw.cooldownTimer - dt);
      sw.pressAnim = Math.max(0, sw.pressAnim - dt * 3.5);

      const padRect: Rect = {
        x: sw.def.x - 2,
        y: sw.def.y - 4,
        width: sw.def.width + 4,
        height: sw.def.height + 8,
      };
      const overlapping = rectsOverlap(bounds, padRect);

      if (!overlapping) {
        sw.playerInside = false;
        continue;
      }

      if (!sw.playerInside && sw.cooldownTimer <= 0 && !this.locked) {
        sw.playerInside = true;
        sw.cooldownTimer = sw.def.cooldown ?? 0.72;
        sw.pressAnim = 1;

        const targetDir: 1 | -1 =
          sw.def.targetGravity === 'toggle'
            ? player.gravityDir === 1
              ? -1
              : 1
            : sw.def.targetGravity;

        audio.playGravitySwitch();
        if (targetDir !== player.gravityDir) {
          this.applyGravityChange(player, solids, targetDir, true, ctx);
          flippedThisStep = true;
        }
      }
    }

    // 4. Synchronize explicit GravityState enum
    if (this.locked) {
      this.state = 'GRAVITY_LOCKED';
    } else if (player.gravityTransitionTimer > 0) {
      this.state = 'GRAVITY_TRANSITION';
    } else {
      this.state = player.gravityDir === -1 ? 'INVERTED_GRAVITY' : 'NORMAL_GRAVITY';
    }

    return flippedThisStep;
  }

  private applyGravityChange(
    player: Player,
    solids: Rect[],
    targetDir: 1 | -1,
    fromSwitch: boolean,
    ctx: GravityUpdateContext
  ): void {
    if (player.gravityDir === targetDir) return;

    player.setGravityDirection(targetDir, 0.16);

    // Clamp extreme opposite velocity so gravity transition feels smooth & readable
    player.vy = Math.max(-210, Math.min(210, player.vy * 0.3));

    // Gently nudge 2px away from departure surface without clipping into any solid block
    const nudge = targetDir === -1 ? -2 : 2;
    const prevY = player.y;
    player.y += nudge;
    const nudgedBounds = player.getBounds();
    for (const solid of solids) {
      if (rectsOverlap(nudgedBounds, solid)) {
        player.y = prevY;
        break;
      }
    }

    const cx = player.x + player.width * 0.5;
    const cy = player.y + player.height * 0.5;
    this.flipRings.push({
      x: cx,
      y: cy,
      radius: 10,
      maxRadius: fromSwitch ? 64 : 56,
      life: 0.34,
      maxLife: 0.34,
      inverted: targetDir === -1,
    });

    ctx.audio.playGravityInvert(targetDir === -1);
    ctx.triggerShake(2.2, 0.12);
    ctx.spawnInversionBurst?.(cx, cy, targetDir === -1);

    this.state = 'GRAVITY_TRANSITION';
  }

  private showBanner(text: string, duration: number): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  public renderBackground(ctx: CanvasRenderingContext2D, cameraX: number, viewWidth: number): void {
    const viewMin = cameraX - 80;
    const viewMax = cameraX + viewWidth + 80;

    // 1. Subtle underground hanging roots attached to ceilings
    ctx.save();
    for (const root of this.roots) {
      if (root.x < viewMin || root.x > viewMax) continue;
      const sway = Math.sin(this.elapsed * 1.45 + (root.swayOffset ?? root.x * 0.02)) * 3.5;
      ctx.strokeStyle = '#5C3A1E';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(root.x, root.y);
      ctx.quadraticCurveTo(
        root.x + sway * 0.5,
        root.y + root.length * 0.55,
        root.x + sway,
        root.y + root.length
      );
      ctx.stroke();

      // Secondary fine root tendril
      ctx.strokeStyle = '#7C502B';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(root.x + sway * 0.35, root.y + root.length * 0.42);
      ctx.lineTo(root.x + sway * 0.9 + 6, root.y + root.length * 0.78);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Gravity zones (rendered behind player & foreground mud blocks so cues stay clean)
    for (const z of this.zones) {
      const r = z.def;
      if (r.x + r.width < viewMin || r.x > viewMax) continue;
      this.renderZone(ctx, z);
    }

    // 3. Ambient drifting / rising soil particles
    ctx.save();
    for (const m of this.motes) {
      if (m.x < viewMin || m.x > viewMax) continue;
      ctx.globalAlpha = m.alpha;
      ctx.fillStyle = m.shade;
      ctx.fillRect(m.x, m.y, m.size, m.size);
    }
    ctx.restore();
  }

  public renderForeground(ctx: CanvasRenderingContext2D, cameraX: number, viewWidth: number): void {
    const viewMin = cameraX - 80;
    const viewMax = cameraX + viewWidth + 80;

    // 1. Manual Gravity Switches (mud-block rune pads on floor or ceiling)
    for (const sw of this.switches) {
      if (sw.def.x + sw.def.width < viewMin || sw.def.x > viewMax) continue;
      this.renderSwitch(ctx, sw);
    }

    // 2. Checkpoints (Levels 34 & 35)
    if (this.level.checkpoints) {
      for (const cp of this.level.checkpoints) {
        if (cp.x < viewMin || cp.x > viewMax) continue;
        this.renderCheckpoint(ctx, cp);
      }
    }

    // 3. Inversion expansion rings
    ctx.save();
    for (const ring of this.flipRings) {
      const alpha = Math.max(0, ring.life / ring.maxLife) * 0.72;
      ctx.strokeStyle = ring.inverted
        ? `rgba(217, 119, 6, ${alpha.toFixed(2)})`
        : `rgba(106, 157, 26, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderZone(ctx: CanvasRenderingContext2D, z: ZoneRuntime): void {
    if (!z.revealed) return;
    const { x, y, width, height } = z.def;
    const kind = z.effectiveKind;
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 3.8 + x * 0.01);
    const armedRatio = z.def.warningTime && z.def.warningTime > 0
      ? Math.min(1, z.armedTimer / z.def.warningTime)
      : 0;
    const flashBoost = z.flashTimer > 0 ? 0.22 : 0;

    let fillTop = 'rgba(217, 119, 6, 0.10)';
    let fillBot = 'rgba(180, 83, 9, 0.22)';
    let border = 'rgba(217, 119, 6, 0.62)';
    let glyphColor = '#B45309';

    if (kind === 'autoNormal') {
      fillTop = 'rgba(106, 157, 26, 0.16)';
      fillBot = 'rgba(77, 124, 15, 0.08)';
      border = 'rgba(101, 163, 13, 0.62)';
      glyphColor = '#4D7C0F';
    } else if (kind === 'autoToggle') {
      fillTop = 'rgba(194, 65, 12, 0.16)';
      fillBot = 'rgba(217, 119, 6, 0.16)';
      border = 'rgba(194, 65, 12, 0.68)';
      glyphColor = '#9A3412';
    } else if (kind === 'lock') {
      fillTop = 'rgba(92, 54, 24, 0.13)';
      fillBot = 'rgba(92, 54, 24, 0.18)';
      border = 'rgba(120, 74, 34, 0.58)';
      glyphColor = '#5C3618';
    }

    ctx.save();

    // Soft translucent field fill
    const grad = ctx.createLinearGradient(x, y, x, y + height);
    grad.addColorStop(0, fillTop);
    grad.addColorStop(1, fillBot);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, width, height);

    if (armedRatio > 0 || flashBoost > 0) {
      ctx.fillStyle = `rgba(245, 158, 11, ${(armedRatio * 0.22 + flashBoost).toFixed(2)})`;
      ctx.fillRect(x, y, width, height);
    }

    // Subtle distortion shimmer bands inside gravity-switching zones
    if (kind !== 'lock') {
      const flowDir = kind === 'autoNormal' ? 1 : -1;
      ctx.strokeStyle = border;
      ctx.globalAlpha = 0.24 + pulse * 0.12;
      ctx.lineWidth = 1.5;
      const bandSpacing = 28;
      const offset = ((this.elapsed * 38 * flowDir) % bandSpacing + bandSpacing) % bandSpacing;
      for (let by = y + offset; by < y + height - 4; by += bandSpacing) {
        const wave = Math.sin(this.elapsed * 5 + by * 0.08) * 3;
        ctx.beginPath();
        ctx.moveTo(x + 6, by);
        ctx.quadraticCurveTo(x + width * 0.5, by + wave, x + width - 6, by);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Clear dashed zone boundary so players always understand where gravity changes
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.setLineDash(kind === 'lock' ? [4, 4] : [7, 5]);
    ctx.strokeRect(x + 1, y + 1, width - 2, height - 2);
    ctx.setLineDash([]);

    // Directional chevron indicator(s) centered cleanly inside zone
    const cx = x + width * 0.5;
    const cy = y + height * 0.5;
    ctx.strokeStyle = glyphColor;
    ctx.fillStyle = glyphColor;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const bob = Math.sin(this.elapsed * 4.5) * 4;
    if (kind === 'autoInvert') {
      this.drawChevron(ctx, cx, cy - 8 - bob, -1);
      this.drawChevron(ctx, cx, cy + 8 - bob, -1);
    } else if (kind === 'autoNormal') {
      this.drawChevron(ctx, cx, cy - 8 + bob, 1);
      this.drawChevron(ctx, cx, cy + 8 + bob, 1);
    } else if (kind === 'autoToggle') {
      this.drawChevron(ctx, cx, cy - 10 - bob * 0.5, -1);
      this.drawChevron(ctx, cx, cy + 10 + bob * 0.5, 1);
    } else {
      // Lock icon
      ctx.beginPath();
      ctx.arc(cx, cy - 5, 6, Math.PI, 0);
      ctx.stroke();
      ctx.fillRect(cx - 8, cy - 4, 16, 12);
      ctx.fillStyle = '#F7EEDB';
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawChevron(ctx: CanvasRenderingContext2D, cx: number, cy: number, dir: 1 | -1): void {
    const h = 7 * dir;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - h * 0.5);
    ctx.lineTo(cx, cy + h * 0.5);
    ctx.lineTo(cx + 10, cy - h * 0.5);
    ctx.stroke();
  }

  private renderSwitch(ctx: CanvasRenderingContext2D, sw: SwitchRuntime): void {
    const { x, y, width, height, surface, targetGravity } = sw.def;
    const isCeiling = surface === 'ceiling';
    const onCooldown = sw.cooldownTimer > 0.05;
    const pressOffset = sw.pressAnim * 4 * (isCeiling ? -1 : 1);
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 5 + x * 0.03);

    ctx.save();

    // Base dark mud-stone housing anchored to floor or ceiling
    ctx.fillStyle = '#4A260D';
    ctx.strokeStyle = '#2B1406';
    ctx.lineWidth = 2;
    ctx.fillRect(x, y, width, height);
    ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);

    // Raised glowing rune plate
    const plateH = Math.max(6, height * 0.55);
    const plateY = isCeiling ? y + height - plateH + pressOffset : y - 3 + pressOffset;
    const activeGlow = onCooldown ? '#926743' : targetGravity === 1 ? '#84CC16' : '#F59E0B';

    ctx.fillStyle = activeGlow;
    ctx.fillRect(x + 4, plateY, width - 8, plateH);

    // Inner bright highlight strip
    ctx.fillStyle = onCooldown ? '#B68F68' : '#FEF3C7';
    ctx.globalAlpha = onCooldown ? 0.35 : 0.65 + pulse * 0.3;
    ctx.fillRect(x + 8, plateY + 2, width - 16, 2.5);
    ctx.globalAlpha = 1;

    // Clear floating arrow cue showing what this switch does
    const cx = x + width * 0.5;
    const arrowY = isCeiling ? y + height + 14 : y - 14;
    ctx.strokeStyle = onCooldown ? '#8C6239' : '#7C2D12';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (targetGravity === -1) {
      this.drawChevron(ctx, cx, arrowY, -1);
    } else if (targetGravity === 1) {
      this.drawChevron(ctx, cx, arrowY, 1);
    } else {
      // Toggle double-chevron
      this.drawChevron(ctx, cx, arrowY - 4, -1);
      this.drawChevron(ctx, cx, arrowY + 4, 1);
    }

    ctx.restore();
  }

  private renderCheckpoint(ctx: CanvasRenderingContext2D, cp: LevelCheckpointDef): void {
    const reached = Boolean(this.activeCheckpoint && this.activeCheckpoint.id === cp.id);
    const invertedCp = cp.gravityDir === -1;
    const cx = cp.x + 11;
    const baseY = invertedCp ? cp.y : cp.y + 44;
    const dir = invertedCp ? 1 : -1;

    ctx.save();
    // Wooden-iron lantern post anchored on floor or ceiling
    ctx.strokeStyle = '#3A1C08';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.lineTo(cx, baseY + dir * 42);
    ctx.stroke();

    // Flag / stone marker
    ctx.fillStyle = reached ? '#84CC16' : '#C87D28';
    ctx.beginPath();
    ctx.moveTo(cx, baseY + dir * 42);
    ctx.lineTo(cx + 20, baseY + dir * 35);
    ctx.lineTo(cx, baseY + dir * 28);
    ctx.closePath();
    ctx.fill();

    if (reached) {
      const glow = 0.45 + 0.35 * Math.sin(this.elapsed * 5);
      ctx.fillStyle = `rgba(163, 230, 53, ${glow.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(cx, baseY + dir * 42, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
