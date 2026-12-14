import { BossHudState, BossState, LevelCheckpointDef, LevelDef, Rect } from '../types';
import { Player } from '../entities/player';
import { AudioEngine } from '../engine/audio';
import { rectsOverlap } from '../engine/collision';
import { drawGeometricBlock } from '../worldTheme';
import { HazardEntry } from '../traps/trapBase';

interface RollingBoulder {
  x: number;
  y: number;
  radius: number;
  vx: number;
  angle: number;
  groundY: number;
}

interface GroundShockwave {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  life: number;
  maxLife: number;
  telegraphTimer: number;
  originX: number;
  active: boolean;
}

interface FallingRock {
  x: number;
  y: number;
  targetY: number;
  width: number;
  height: number;
  vy: number;
  warningTimer: number;
  maxWarning: number;
  landed: boolean;
  becomesPlatform: boolean;
  platformLife: number;
  fadeTimer: number;
}

interface GroundEruption {
  x: number;
  groundY: number;
  width: number;
  maxHeight: number;
  curHeight: number;
  warningTimer: number;
  activeTimer: number;
  phase: 'warning' | 'rising' | 'active' | 'receding' | 'done';
}

interface TempArenaBlock {
  x: number;
  y: number;
  targetY: number;
  width: number;
  height: number;
  life: number;
  maxLife: number;
  isWall: boolean;
}

interface StalactiteStrike {
  x: number;
  y: number;
  targetY: number;
  width: number;
  height: number;
  impacted: boolean;
  fadeTimer: number;
}

interface AmbientDust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface RockSegment {
  ox: number;
  oy: number;
  w: number;
  h: number;
  tone: 'dark' | 'mud' | 'rock' | 'clay';
  phaseOffset: number;
  hasCrack: boolean;
}

interface SeismicSwitch {
  x: number;
  y: number;
  width: number;
  height: number;
  active: boolean;
  triggered: boolean;
  label: string;
}

export interface LandslideUpdateParams {
  dt: number;
  player: Player;
  audio: AudioEngine;
  cameraX: number;
  cameraViewWidth: number;
  triggerShake: (magnitude: number, duration: number) => void;
  revealExit: () => void;
}

const ARENA_FLOOR_Y = 430;
const BOSS_MAX_HP = 1000;
const PHASE_2_HP = 700;
const PHASE_3_HP = 350;

export class LandslideController {
  private level: LevelDef;
  private animTime = 0;

  // Shared ambient debris & checkpoints
  private dust: AmbientDust[] = [];
  private boulders: RollingBoulder[] = [];
  private shockwaves: GroundShockwave[] = [];
  private fallingRocks: FallingRock[] = [];
  private eruptions: GroundEruption[] = [];
  private tempBlocks: TempArenaBlock[] = [];
  private stalactites: StalactiteStrike[] = [];

  // Checkpoints (persisted across retry attempts, cleared on fresh level load/restart)
  private activeCheckpoint: LevelCheckpointDef | null = null;
  private checkpointBannerTimer = 0;

  // Level 30: Awakening tremors & giant silhouette
  private tremorTimer = 2.8;
  private awakenRevealProgress = 0;
  private awakenRoarPlayed = false;

  // Level 31: Dynamic Chase Landslide
  private chaseX = -260;
  private chaseWarningTimer = 2.2;
  private chaseBoulderTimer = 3.1;
  private chaseRockTimer = 2.4;
  private chaseStopped = false;
  private chaseBreachPlayed = false;
  private chaseSurgeActive = false;

  // Level 32: Multi-Phase Boss Fight ("THE LANDSLIDE")
  private bossState: BossState = 'INTRO';
  private bossHp = BOSS_MAX_HP;
  private bossPhase: 1 | 2 | 3 = 1;
  private checkpointPhase: 1 | 2 | 3 = 1;
  private stateTimer = 0;
  private attackPatternIdx = 0;
  private attackFired = false;
  private attackSubTimer = 0;
  private phaseHitCount = 0;
  private bossDamageFlash = 0;
  private bossCollapseProgress = 0;
  private finalCollapseActive = false;
  private finalCollapseTimer = 0;
  private bannerText = '';
  private bannerTimer = 0;
  private switchObj: SeismicSwitch = {
    x: 470,
    y: ARENA_FLOOR_Y - 26,
    width: 56,
    height: 26,
    active: false,
    triggered: false,
    label: 'SEISMIC DETONATOR',
  };

  // Procedurally built deterministic rock formations for the boss & chase wall
  private bossRocks: RockSegment[] = [];
  private chaseRocks: RockSegment[] = [];

  constructor(level: LevelDef) {
    this.level = level;
    this.buildRockFormations();
    this.reset(false);
  }

  private buildRockFormations(): void {
    // 44 interlocking mud, soil, clay, and rock formations composing THE LANDSLIDE
    const tones: RockSegment['tone'][] = ['dark', 'mud', 'rock', 'clay'];
    this.bossRocks = [];
    for (let row = 0; row < 6; row++) {
      const cols = 6 + (row % 2);
      for (let col = 0; col < cols; col++) {
        const seed = row * 17 + col * 31;
        const jitterX = Math.sin(seed * 1.7) * 14;
        const jitterY = Math.cos(seed * 2.3) * 10;
        const w = 54 + ((seed * 19) % 36);
        const h = 48 + ((seed * 23) % 34);
        // Pyramid/avalanche slope profile: wider at base, terraced peaks at top
        const slopeIndent = Math.max(0, (5 - row) * 24 - col * 8);
        this.bossRocks.push({
          ox: slopeIndent + col * 48 + jitterX,
          oy: row * 56 + jitterY,
          w,
          h,
          tone: tones[(row + col) % tones.length],
          phaseOffset: (seed % 12) * 0.55,
          hasCrack: (row + col) % 3 === 0,
        });
      }
    }

    // 32 layered avalanche wall blocks for Level 31 Chase
    this.chaseRocks = [];
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 4; col++) {
        const seed = row * 29 + col * 13;
        const slopePush = row * 14; // leaning forward like a crashing wall of earth
        this.chaseRocks.push({
          ox: -220 + col * 52 + slopePush + Math.sin(seed) * 12,
          oy: 30 + row * 62 + Math.cos(seed) * 10,
          w: 66 + ((seed * 11) % 30),
          h: 58 + ((seed * 17) % 28),
          tone: tones[(row + col) % tones.length],
          phaseOffset: seed * 0.4,
          hasCrack: (row + col) % 2 === 0,
        });
      }
    }
  }

  public isBossLevel(): boolean {
    return this.level.landslide?.kind === 'boss';
  }

  public isChaseLevel(): boolean {
    return this.level.landslide?.kind === 'chase';
  }

  public isAwakeningLevel(): boolean {
    return this.level.landslide?.kind === 'awakening';
  }

  public getSpawnPoint(): { x: number; y: number } {
    if (this.activeCheckpoint) {
      return { x: this.activeCheckpoint.x, y: this.activeCheckpoint.y };
    }
    return { x: this.level.spawn.x, y: this.level.spawn.y };
  }

  public clearCheckpoints(): void {
    this.activeCheckpoint = null;
    this.checkpointPhase = 1;
  }

  public reset(preserveCheckpoint: boolean): void {
    this.animTime = 0;
    this.dust = [];
    this.boulders = [];
    this.shockwaves = [];
    this.fallingRocks = [];
    this.eruptions = [];
    this.tempBlocks = [];
    this.stalactites = [];
    this.checkpointBannerTimer = 0;

    if (!preserveCheckpoint) {
      this.activeCheckpoint = null;
      this.checkpointPhase = 1;
    }

    // Level 30 Awakening reset
    this.tremorTimer = 2.6;
    this.awakenRevealProgress = 0;
    this.awakenRoarPlayed = false;

    // Level 31 Chase reset
    const cfg = this.level.landslide;
    if (cfg?.kind === 'chase') {
      if (preserveCheckpoint && this.activeCheckpoint) {
        this.chaseX = this.activeCheckpoint.bossStartX ?? this.activeCheckpoint.x - 360;
        this.chaseWarningTimer = 1.1;
      } else {
        this.chaseX = cfg.chaseStartX ?? -260;
        this.chaseWarningTimer = cfg.chaseWarningTime ?? 2.2;
      }
      this.chaseBoulderTimer = 3.2;
      this.chaseRockTimer = 2.6;
      this.chaseStopped = false;
      this.chaseBreachPlayed = false;
      this.chaseSurgeActive = false;
      this.bannerText = this.activeCheckpoint ? 'CHECKPOINT RESUMED — RUN!' : 'THE LANDSLIDE IS COMING!';
      this.bannerTimer = 2.0;
    }

    // Level 32 Boss reset
    if (cfg?.kind === 'boss') {
      this.bossDamageFlash = 0;
      this.bossCollapseProgress = 0;
      this.finalCollapseActive = false;
      this.finalCollapseTimer = 0;
      this.attackFired = false;
      this.attackSubTimer = 0;
      this.phaseHitCount = 0;
      this.attackPatternIdx = 0;
      this.switchObj.active = false;
      this.switchObj.triggered = false;

      if (preserveCheckpoint && this.checkpointPhase === 3) {
        this.bossPhase = 3;
        this.bossHp = PHASE_3_HP;
        this.bossState = 'IDLE';
        this.stateTimer = 1.1;
        this.bannerText = 'CHECKPOINT · PHASE 3 — TOTAL COLLAPSE';
        this.bannerTimer = 2.2;
      } else if (preserveCheckpoint && this.checkpointPhase === 2) {
        this.bossPhase = 2;
        this.bossHp = PHASE_2_HP;
        this.bossState = 'IDLE';
        this.stateTimer = 1.1;
        this.bannerText = 'CHECKPOINT · PHASE 2 — THE COLLAPSING GIANT';
        this.bannerTimer = 2.2;
      } else {
        this.bossPhase = 1;
        this.bossHp = BOSS_MAX_HP;
        this.bossState = 'INTRO';
        this.stateTimer = 2.0;
        this.bannerText = 'THE LANDSLIDE';
        this.bannerTimer = 2.4;
      }
    }
  }

  // Test helpers (dev validation)
  public getBossState(): BossState {
    return this.bossState;
  }
  public getBossHp(): number {
    return this.bossHp;
  }
  public getBossPhase(): 1 | 2 | 3 {
    return this.bossPhase;
  }
  public getCheckpointPhase(): 1 | 2 | 3 {
    return this.checkpointPhase;
  }
  public getChaseX(): number {
    return this.chaseX;
  }
  public getActiveSwitchRect(): Rect | null {
    return this.switchObj.active && !this.switchObj.triggered
      ? {
          x: this.switchObj.x,
          y: this.switchObj.y,
          width: this.switchObj.width,
          height: this.switchObj.height,
        }
      : null;
  }

  public getHudState(player: Player): BossHudState | null {
    const kind = this.level.landslide?.kind;
    if (kind === 'boss') {
      const phaseTitle =
        this.bossPhase === 1
          ? 'PHASE 1 · THE FIRST IMPACT'
          : this.bossPhase === 2
            ? 'PHASE 2 · THE COLLAPSING GIANT'
            : 'PHASE 3 · TOTAL COLLAPSE';
      return {
        name: 'THE LANDSLIDE',
        hp: Math.max(0, Math.round(this.bossHp)),
        maxHp: BOSS_MAX_HP,
        phase: this.bossPhase,
        phaseTitle,
        state: this.bossState,
        mode: 'boss',
        checkpointPhase: this.checkpointPhase,
        bannerText: this.bannerTimer > 0 ? this.bannerText : undefined,
      };
    }

    if (kind === 'chase') {
      const lead = Math.max(0, Math.round(player.x - this.chaseX));
      return {
        name: 'THE LANDSLIDE',
        hp: 100,
        maxHp: 100,
        phase: 1,
        phaseTitle: this.chaseStopped
          ? 'THE MOUNTAIN HAS ARRIVED'
          : this.chaseSurgeActive
            ? 'SURGING — KEEP RUNNING!'
            : 'OUTRUN THE LANDSLIDE',
        state: this.chaseStopped ? 'INTRO' : 'ATTACK',
        mode: 'chase',
        checkpointReached: this.activeCheckpoint !== null,
        chaseLeadPx: lead,
        bannerText:
          this.checkpointBannerTimer > 0
            ? 'CHECKPOINT REACHED'
            : this.bannerTimer > 0
              ? this.bannerText
              : undefined,
      };
    }

    return null;
  }

  public getSolidRects(): Rect[] {
    const rects: Rect[] = [];

    for (const r of this.fallingRocks) {
      if (r.landed && r.becomesPlatform && r.platformLife > 0) {
        rects.push({ x: r.x, y: r.y, width: r.width, height: r.height });
      }
    }

    for (const tb of this.tempBlocks) {
      if (tb.life > 0) {
        rects.push({ x: tb.x, y: tb.y, width: tb.width, height: tb.height });
      }
    }

    return rects;
  }

  public getHazardEntries(): HazardEntry[] {
    const hazards: HazardEntry[] = [];

    // Level 31 Chasing Landslide lethal wall (tucked slightly inside leading edge so dust never kills unfairly)
    if (this.level.landslide?.kind === 'chase' && !this.chaseStopped && this.chaseWarningTimer <= 0) {
      hazards.push({
        rect: {
          x: this.chaseX - 240,
          y: 0,
          width: 222,
          height: this.level.height,
        },
        category: 'landslide',
      });
    }

    // Level 32 Boss body hazard (active only while alive; touching boss body hurts player, never hurts boss)
    if (this.level.landslide?.kind === 'boss' && this.bossState !== 'DEFEATED') {
      const bodyLeft = 815;
      hazards.push({
        rect: {
          x: bodyLeft,
          y: 80 + this.bossCollapseProgress * 300,
          width: 305,
          height: Math.max(40, ARENA_FLOOR_Y - 80 - this.bossCollapseProgress * 300),
        },
        category: 'landslide',
      });
    }

    // Rolling boulders (forgiving inner hitbox)
    for (const b of this.boulders) {
      const pad = 6;
      hazards.push({
        rect: {
          x: b.x - b.radius + pad,
          y: b.y - b.radius + pad,
          width: (b.radius - pad) * 2,
          height: (b.radius - pad) * 2,
        },
        category: 'landslide',
      });
    }

    // Active ground shockwaves (never hazardous during telegraph!)
    for (const sw of this.shockwaves) {
      if (sw.active && sw.life > 0) {
        hazards.push({
          rect: {
            x: sw.x + 4,
            y: sw.y + 4,
            width: Math.max(10, sw.width - 8),
            height: Math.max(10, sw.height - 6),
          },
          category: 'landslide',
        });
      }
    }

    // Falling rocks (hazardous ONLY while falling, after warning completes, before landing)
    for (const r of this.fallingRocks) {
      if (r.warningTimer <= 0 && !r.landed) {
        hazards.push({
          rect: {
            x: r.x + 5,
            y: r.y + 5,
            width: Math.max(8, r.width - 10),
            height: Math.max(8, r.height - 10),
          },
          category: 'landslide',
        });
      }
    }

    // Active ground eruptions (hazardous ONLY during rising/active, never during warning)
    for (const er of this.eruptions) {
      if ((er.phase === 'rising' || er.phase === 'active') && er.curHeight > 14) {
        hazards.push({
          rect: {
            x: er.x + 5,
            y: er.groundY - er.curHeight + 4,
            width: Math.max(8, er.width - 10),
            height: er.curHeight - 4,
          },
          category: 'landslide',
        });
      }
    }

    return hazards;
  }

  public update(params: LandslideUpdateParams): void {
    const { dt, player, audio, triggerShake } = params;
    this.animTime += dt;

    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.checkpointBannerTimer > 0) {
      this.checkpointBannerTimer = Math.max(0, this.checkpointBannerTimer - dt);
    }
    if (this.bossDamageFlash > 0) {
      this.bossDamageFlash = Math.max(0, this.bossDamageFlash - dt);
    }

    // Checkpoints (Level 31)
    if (this.level.checkpoints && player.alive) {
      for (const cp of this.level.checkpoints) {
        if (
          (!this.activeCheckpoint || this.activeCheckpoint.triggerX < cp.triggerX) &&
          player.x >= cp.triggerX
        ) {
          this.activeCheckpoint = cp;
          this.checkpointBannerTimer = 2.1;
          audio.playCheckpoint();
          this.spawnAmbientBurst(cp.x + 12, cp.y, 14, '#F59E0B');
        }
      }
    }

    this.updateAmbientDust(dt);
    this.updateProjectiles(dt, audio, triggerShake);

    const kind = this.level.landslide?.kind;
    if (kind === 'awakening') {
      this.updateAwakening(params);
    } else if (kind === 'chase') {
      this.updateChase(params);
    } else if (kind === 'boss') {
      this.updateBoss(params);
    }
  }

  private updateAwakening(params: LandslideUpdateParams): void {
    const { dt, player, audio, cameraX, cameraViewWidth, triggerShake } = params;
    const progress = Math.max(0, Math.min(1, player.x / Math.max(1, this.level.width)));

    // Periodic ambient cavern tremors increasing across Phases 1 -> 2 -> 3
    this.tremorTimer -= dt;
    if (this.tremorTimer <= 0) {
      const interval = progress < 0.35 ? 4.4 : progress < 0.68 ? 3.1 : 2.1;
      this.tremorTimer = interval;
      const intensity = progress < 0.35 ? 0.38 : progress < 0.68 ? 0.65 : 0.9;
      triggerShake(1.8 + intensity * 3.2, 0.32);
      audio.playGroundRumble(intensity);
      // Ceiling soil shower across visible viewport
      for (let i = 0; i < 10; i++) {
        this.dust.push({
          x: cameraX + Math.random() * cameraViewWidth,
          y: 45 + Math.random() * 45,
          vx: (Math.random() - 0.5) * 28,
          vy: 40 + Math.random() * 90,
          size: 3 + Math.random() * 4,
          life: 1.2 + Math.random() * 0.8,
          maxLife: 2.0,
          color: i % 3 === 0 ? '#C87D28' : '#7B441B',
        });
      }
    }

    // Phase 3 awakening mountain reveal in background
    const revealX = this.level.landslide?.awakeningRevealX ?? 2800;
    if (player.x >= revealX) {
      this.awakenRevealProgress = Math.min(1, this.awakenRevealProgress + dt * 0.45);
      if (!this.awakenRoarPlayed) {
        this.awakenRoarPlayed = true;
        audio.playBossRoar();
        triggerShake(5.5, 0.55);
      }
    }
  }

  private updateChase(params: LandslideUpdateParams): void {
    const { dt, player, audio, triggerShake } = params;
    const cfg = this.level.landslide!;
    const stopX = cfg.chaseStopX ?? this.level.width - 420;

    if (this.chaseWarningTimer > 0) {
      this.chaseWarningTimer = Math.max(0, this.chaseWarningTimer - dt);
      if (Math.random() < dt * 10) {
        this.spawnAmbientBurst(this.chaseX + 30, 120 + Math.random() * 280, 2, '#9A5A28');
      }
      if (this.chaseWarningTimer === 0) {
        audio.playBossRoar();
        triggerShake(5.5, 0.45);
      }
      return;
    }

    // Stop dramatically at the outer sanctuary pillars once player nears the exit chamber
    if (this.chaseX >= stopX || player.x >= stopX + 130) {
      if (!this.chaseBreachPlayed) {
        this.chaseBreachPlayed = true;
        this.chaseStopped = true;
        this.chaseX = Math.min(this.chaseX, stopX);
        audio.playBossRoar();
        triggerShake(8.5, 0.65);
        this.bannerText = 'THE LANDSLIDE HAS AWAKENED';
        this.bannerTimer = 2.6;
        // Clear stray hazards so the final cinematic reveal is fair & triumphant
        this.boulders = [];
        this.fallingRocks = [];
        this.spawnAmbientBurst(stopX + 20, 260, 28, '#C87D28');
      }
      return;
    }

    // Fair tuned speed with designated surge zones & anti-unfair proximity easing
    let speed = cfg.chaseBaseSpeed ?? 178;
    this.chaseSurgeActive = false;
    if (cfg.chaseSurgeZones) {
      for (const sz of cfg.chaseSurgeZones) {
        if (player.x >= sz.startX && player.x <= sz.endX) {
          speed *= sz.speedMult;
          this.chaseSurgeActive = true;
          break;
        }
      }
    }

    const lead = player.x - this.chaseX;
    if (lead < 165) {
      speed = Math.min(speed, 176); // Tight hardcore recovery margin that still allows skilled survival
    } else if (lead > 660) {
      speed = Math.max(speed, 248); // Relentless catch-up keeps chase pressure intense
    }

    this.chaseX += speed * dt;

    // Continuous dust clouds billowing from the avalanche wall
    if (Math.random() < dt * 26) {
      this.dust.push({
        x: this.chaseX - 10 + Math.random() * 35,
        y: 90 + Math.random() * 320,
        vx: 40 + Math.random() * 90,
        vy: -30 + Math.random() * 50,
        size: 5 + Math.random() * 8,
        life: 0.55 + Math.random() * 0.45,
        maxLife: 1.0,
        color: Math.random() < 0.25 ? '#EA580C' : '#A8713C',
      });
    }

    // Subtle periodic rumble while landslide advances
    this.tremorTimer -= dt;
    if (this.tremorTimer <= 0) {
      this.tremorTimer = this.chaseSurgeActive ? 0.95 : 1.55;
      triggerShake(this.chaseSurgeActive ? 3.2 : 1.8, 0.22);
      audio.playGroundRumble(this.chaseSurgeActive ? 0.85 : 0.45);
    }

    // Periodic telegraphed falling ceiling rocks ahead on SOLID ground only (never over pits!)
    this.chaseRockTimer -= dt;
    if (this.chaseRockTimer <= 0 && player.x < stopX - 240) {
      this.chaseRockTimer = 2.35;
      const targetX = player.x + 250;
      const support = this.level.platforms.find(
        (p) => targetX >= p.x + 36 && targetX + 38 <= p.x + p.width - 36 && p.y >= 240
      );
      if (support) {
        this.fallingRocks.push({
          x: targetX,
          y: 32,
          targetY: support.y - 36,
          width: 38,
          height: 36,
          vy: 0,
          warningTimer: 0.78,
          maxWarning: 0.78,
          landed: false,
          becomesPlatform: false,
          platformLife: 0,
          fadeTimer: 0.35,
        });
      }
    }

    // Periodic jumpable rolling boulder launched on long flat segments
    this.chaseBoulderTimer -= dt;
    if (this.chaseBoulderTimer <= 0 && player.x > 650 && player.x < stopX - 380) {
      this.chaseBoulderTimer = 3.45;
      const spawnX = player.x + 420;
      const support = this.level.platforms.find(
        (p) => spawnX >= p.x + 20 && spawnX <= p.x + p.width - 20 && p.width >= 260 && p.y >= 260
      );
      if (support) {
        this.boulders.push({
          x: spawnX,
          y: support.y - 17,
          radius: 17,
          vx: -245,
          angle: 0,
          groundY: support.y,
        });
        audio.playBoulderRoll();
      }
    }
  }

  private clearAllBossAttacks(): void {
    this.boulders = [];
    this.shockwaves = [];
    this.fallingRocks = [];
    this.eruptions = [];
    this.tempBlocks = [];
    this.stalactites = [];
    this.switchObj.active = false;
    this.switchObj.triggered = false;
  }

  private updateBoss(params: LandslideUpdateParams): void {
    const { dt, player, audio, triggerShake, revealExit } = params;

    // Handle Final Collapse Survivable Sequence right before full defeat
    if (this.finalCollapseActive) {
      this.finalCollapseTimer -= dt;
      this.bossCollapseProgress = Math.min(0.65, this.bossCollapseProgress + dt * 0.22);

      if (Math.random() < dt * 24) {
        this.spawnAmbientBurst(820 + Math.random() * 260, 110 + Math.random() * 290, 2, '#EA580C');
      }

      if (this.finalCollapseTimer <= 0) {
        this.finalCollapseActive = false;
        this.bossState = 'DEFEATED';
        this.stateTimer = 0;
        this.clearAllBossAttacks();
        audio.playBossDefeat();
        triggerShake(9.5, 0.85);
        this.bannerText = 'THE LANDSLIDE COLLAPSED!';
        this.bannerTimer = 4.0;
        this.spawnAmbientBurst(920, 260, 42, '#EA580C');
        this.spawnAmbientBurst(890, 320, 36, '#7B441B');
        revealExit();
      }
      return;
    }

    if (this.bossState === 'DEFEATED') {
      this.bossCollapseProgress = Math.min(1, this.bossCollapseProgress + dt * 0.65);
      if (this.bossCollapseProgress < 0.98 && Math.random() < dt * 16) {
        this.spawnAmbientBurst(830 + Math.random() * 240, 340 + Math.random() * 80, 2, '#9A5A28');
      }
      return;
    }

    // Subtle boss breathing dust
    if (Math.random() < dt * 9) {
      this.dust.push({
        x: 810 + Math.random() * 260,
        y: 80 + Math.random() * 320,
        vx: -25 - Math.random() * 40,
        vy: 15 + Math.random() * 45,
        size: 3.5 + Math.random() * 4,
        life: 0.7 + Math.random() * 0.5,
        maxLife: 1.2,
        color: Math.random() < 0.3 ? '#F59E0B' : '#8B5523',
      });
    }

    this.stateTimer -= dt;

    if (this.bossState === 'INTRO') {
      if (this.stateTimer <= 1.2 && !this.awakenRoarPlayed) {
        this.awakenRoarPlayed = true;
        audio.playBossRoar();
        triggerShake(6.5, 0.55);
      }
      if (this.stateTimer <= 0) {
        this.bossState = 'IDLE';
        this.stateTimer = 0.85;
      }
      return;
    }

    if (this.bossState === 'PHASE_TRANSITION') {
      // Completely safe cinematic rock-shift clearing all hazards
      if (Math.random() < dt * 18) {
        this.spawnAmbientBurst(830 + Math.random() * 220, 120 + Math.random() * 260, 2, '#EA580C');
      }
      if (this.stateTimer <= 0) {
        this.bossState = 'IDLE';
        this.stateTimer = 0.72;
      }
      return;
    }

    if (this.bossState === 'IDLE') {
      if (this.stateTimer <= 0) {
        this.bossState = 'TELEGRAPH';
        this.stateTimer = this.bossPhase === 3 ? 0.72 : 0.82;
        this.attackFired = false;
        this.attackSubTimer = 0;
        audio.playGroundRumble(0.8);
        triggerShake(2.6, 0.35);
      }
      return;
    }

    if (this.bossState === 'TELEGRAPH') {
      if (this.stateTimer <= 0) {
        this.bossState = 'ATTACK';
        this.attackSubTimer = 0;
        this.launchBossAttackPattern(audio, triggerShake);
      }
      return;
    }

    if (this.bossState === 'ATTACK') {
      this.attackSubTimer += dt;
      this.updateActiveAttackFollowups(dt, audio, triggerShake);
      if (this.stateTimer <= 0) {
        this.bossState = 'RECOVERY';
        this.stateTimer = 0.44;
      }
      return;
    }

    if (this.bossState === 'RECOVERY') {
      if (this.stateTimer <= 0) {
        this.enterVulnerableWindow(audio, triggerShake);
      }
      return;
    }

    if (this.bossState === 'VULNERABLE') {
      // Check if player activates the environmental seismic switch
      if (this.switchObj.active && !this.switchObj.triggered && player.alive) {
        const switchRect: Rect = {
          x: this.switchObj.x - 4,
          y: this.switchObj.y - 8,
          width: this.switchObj.width + 8,
          height: this.switchObj.height + 12,
        };
        if (rectsOverlap(player.getBounds(), switchRect)) {
          this.triggerWeakPointDamage(audio, triggerShake);
          return;
        }
      }

      if (this.stateTimer <= 0) {
        // Window expired without activation — return cleanly to next deterministic attack cycle
        this.switchObj.active = false;
        this.attackPatternIdx = (this.attackPatternIdx + 1) % 2;
        this.bossState = 'IDLE';
        this.stateTimer = 0.85;
      }
    }
  }

  private launchBossAttackPattern(
    audio: AudioEngine,
    triggerShake: (magnitude: number, duration: number) => void
  ): void {
    const pattern = this.attackPatternIdx % 2;

    if (this.bossPhase === 1) {
      if (pattern === 0) {
        // Phase 1A: Rolling boulders + short-range ground eruptions (wide safe spacing)
        this.stateTimer = 3.2;
        this.spawnBossBoulder(248);
        audio.playBoulderRoll();
        this.spawnEruption(545);
        this.spawnEruption(335);
      } else {
        // Phase 1B: Ground shockwave + telegraphed falling mud blocks
        this.stateTimer = 3.2;
        this.spawnShockwave(295);
        audio.playShockwave();
        this.spawnFallingRock(230, ARENA_FLOOR_Y, false, 0.95);
        this.spawnFallingRock(435, ARENA_FLOOR_Y, false, 1.15);
        this.spawnFallingRock(635, ARENA_FLOOR_Y, false, 1.35);
      }
    } else if (this.bossPhase === 2) {
      if (pattern === 0) {
        // Phase 2A: Multiple rolling boulders + falling mud blocks forming climbable temporary safe steps!
        this.stateTimer = 3.6;
        this.spawnBossBoulder(272);
        audio.playBoulderRoll();
        // Temporary stepped safe platforms for reaching the elevated Phase 2 switch
        this.spawnFallingRock(185, 358, true, 0.85, 10.5);
        this.spawnFallingRock(315, 294, true, 1.15, 10.5);
        this.spawnFallingRock(585, ARENA_FLOOR_Y, false, 1.35);
      } else {
        // Phase 2B: Larger shockwave + temporary mud perch wall + stepped blocks
        this.stateTimer = 3.6;
        this.spawnShockwave(325, 42);
        audio.playShockwave();
        this.tempBlocks.push({
          x: 455,
          y: ARENA_FLOOR_Y,
          targetY: ARENA_FLOOR_Y - 58,
          width: 58,
          height: 58,
          life: 9.5,
          maxLife: 9.5,
          isWall: true,
        });
        this.spawnFallingRock(185, 358, true, 0.95, 10.5);
        this.spawnFallingRock(315, 294, true, 1.25, 10.5);
      }
    } else {
      // PHASE 3 — TOTAL COLLAPSE: Faster boulders, sequential shockwaves, falling rain & climbing platforms
      if (pattern === 0) {
        this.stateTimer = 3.8;
        this.spawnBossBoulder(302);
        audio.playBoulderRoll();
        this.spawnShockwave(340, 40);
        this.spawnFallingRock(175, 356, true, 0.9, 11.0);
        this.spawnFallingRock(295, 290, true, 1.2, 11.0);
      } else {
        this.stateTimer = 3.8;
        this.spawnShockwave(335, 42);
        audio.playShockwave();
        this.spawnEruption(600);
        this.spawnEruption(415);
        this.spawnFallingRock(175, 356, true, 0.85, 11.0);
        this.spawnFallingRock(295, 290, true, 1.15, 11.0);
        this.spawnFallingRock(520, ARENA_FLOOR_Y, false, 1.35);
      }
    }

    triggerShake(4.2, 0.3);
  }

  private updateActiveAttackFollowups(
    _dt: number,
    audio: AudioEngine,
    _triggerShake: (magnitude: number, duration: number) => void
  ): void {
    const pattern = this.attackPatternIdx % 2;

    if (!this.attackFired && this.attackSubTimer >= 1.25) {
      this.attackFired = true;
      if (this.bossPhase === 1 && pattern === 0) {
        this.spawnBossBoulder(255);
        audio.playBoulderRoll();
      } else if (this.bossPhase === 2 && pattern === 0) {
        this.spawnBossBoulder(282);
        audio.playBoulderRoll();
      } else if (this.bossPhase === 2 && pattern === 1) {
        this.spawnBossBoulder(272);
        audio.playBoulderRoll();
      } else if (this.bossPhase === 3) {
        // Sequential second shockwave or fast second boulder (clearly spaced 1.25s!)
        this.spawnShockwave(345, 42);
        audio.playShockwave();
      }
    }
  }

  private enterVulnerableWindow(
    audio: AudioEngine,
    triggerShake: (magnitude: number, duration: number) => void
  ): void {
    this.bossState = 'VULNERABLE';
    this.stateTimer = this.bossPhase === 1 ? 5.8 : this.bossPhase === 2 ? 6.4 : 6.8;
    audio.playGroundRumble(0.6);
    triggerShake(2.2, 0.2);

    // Position the phase-appropriate environmental mechanism (always reachable!)
    if (this.bossPhase === 1) {
      const posX = this.phaseHitCount % 2 === 0 ? 470 : 280;
      this.switchObj = {
        x: posX,
        y: ARENA_FLOOR_Y - 24,
        width: 58,
        height: 24,
        active: true,
        triggered: false,
        label: 'SEISMIC DETONATOR',
      };
    } else if (this.bossPhase === 2) {
      // Ensure climbable temporary platforms exist if needed to reach elevated switch cleanly
      this.ensurePhaseClimbPlatforms();
      const posX = this.phaseHitCount % 2 === 0 ? 405 : 220;
      const posY = this.phaseHitCount % 2 === 0 ? 228 - 24 : 292 - 24;
      this.switchObj = {
        x: posX,
        y: posY,
        width: 58,
        height: 24,
        active: true,
        triggered: false,
        label: 'TECTONIC SWITCH',
      };
    } else {
      this.ensurePhaseClimbPlatforms();
      this.switchObj = {
        x: 385,
        y: 228 - 24,
        width: 62,
        height: 24,
        active: true,
        triggered: false,
        label: this.bossHp <= 180 ? 'FINAL COLLAPSE SWITCH' : 'CORE DETONATOR',
      };
    }
  }

  private ensurePhaseClimbPlatforms(): void {
    const hasStep = this.tempBlocks.some((b) => !b.isWall && b.y <= 370);
    if (!hasStep) {
      this.tempBlocks.push(
        {
          x: 185,
          y: 358,
          targetY: 358,
          width: 78,
          height: 22,
          life: 7.5,
          maxLife: 7.5,
          isWall: false,
        },
        {
          x: 290,
          y: 292,
          targetY: 292,
          width: 78,
          height: 22,
          life: 7.5,
          maxLife: 7.5,
          isWall: false,
        }
      );
    }
  }

  private triggerWeakPointDamage(
    audio: AudioEngine,
    triggerShake: (magnitude: number, duration: number) => void
  ): void {
    this.switchObj.triggered = true;
    this.switchObj.active = false;
    this.bossDamageFlash = 0.55;
    this.phaseHitCount += 1;
    this.attackPatternIdx = (this.attackPatternIdx + 1) % 2;

    audio.playWeakPointActivate();
    triggerShake(7.5, 0.45);

    // Drop dramatic ceiling stalactite strike directly onto THE LANDSLIDE's exposed molten weak point!
    this.stalactites.push({
      x: 845,
      y: 30,
      targetY: 255,
      width: 54,
      height: 82,
      impacted: false,
      fadeTimer: 0.65,
    });
    this.spawnAmbientBurst(872, 275, 24, '#F59E0B');

    const damage = this.bossPhase === 1 ? 150 : 175;
    this.bossHp = Math.max(0, this.bossHp - damage);

    // Check Phase 1 -> Phase 2 Transition (70% HP = 700)
    if (this.bossPhase === 1 && this.bossHp <= PHASE_2_HP) {
      this.bossHp = PHASE_2_HP;
      this.bossPhase = 2;
      this.checkpointPhase = 2;
      this.phaseHitCount = 0;
      this.clearAllBossAttacks();
      this.bossState = 'PHASE_TRANSITION';
      this.stateTimer = 1.9;
      this.bannerText = 'PHASE 2 · THE COLLAPSING GIANT · CHECKPOINT SAVED';
      this.bannerTimer = 2.6;
      audio.playBossPhaseTransition();
      triggerShake(8.0, 0.6);
      return;
    }

    // Check Phase 2 -> Phase 3 Transition (35% HP = 350)
    if (this.bossPhase === 2 && this.bossHp <= PHASE_3_HP) {
      this.bossHp = PHASE_3_HP;
      this.bossPhase = 3;
      this.checkpointPhase = 3;
      this.phaseHitCount = 0;
      this.clearAllBossAttacks();
      this.bossState = 'PHASE_TRANSITION';
      this.stateTimer = 2.0;
      this.bannerText = 'PHASE 3 · TOTAL COLLAPSE · CHECKPOINT SAVED';
      this.bannerTimer = 2.8;
      audio.playBossPhaseTransition();
      triggerShake(9.0, 0.65);
      return;
    }

    // Check Boss Defeat (0% HP -> Final survivable collapse sequence!)
    if (this.bossHp <= 0) {
      this.bossHp = 0;
      this.clearAllBossAttacks();
      this.finalCollapseActive = true;
      this.finalCollapseTimer = 3.0;
      this.bannerText = 'CORE SHATTERED — SURVIVE THE COLLAPSE!';
      this.bannerTimer = 3.0;
      audio.playBossRoar();
      triggerShake(8.5, 0.7);
      // One final clearly telegraphed shockwave + 2 spaced falling rocks (survivable on elevated ledge or ground jump!)
      this.spawnShockwave(310, 40);
      this.spawnFallingRock(250, ARENA_FLOOR_Y, false, 1.05);
      this.spawnFallingRock(560, ARENA_FLOOR_Y, false, 1.25);
      return;
    }

    // Same phase continues cleanly
    this.bossState = 'IDLE';
    this.stateTimer = 0.9;
  }

  private spawnBossBoulder(speed: number): void {
    this.boulders.push({
      x: 805,
      y: ARENA_FLOOR_Y - 18,
      radius: 18,
      vx: -speed,
      angle: 0,
      groundY: ARENA_FLOOR_Y,
    });
  }

  private spawnShockwave(speed: number, height = 36): void {
    this.shockwaves.push({
      x: 785,
      y: ARENA_FLOOR_Y - height,
      width: 48,
      height,
      vx: -speed,
      life: 2.8,
      maxLife: 2.8,
      telegraphTimer: 0.85,
      originX: 785,
      active: false,
    });
  }

  private spawnFallingRock(
    x: number,
    targetFloorY: number,
    becomesPlatform: boolean,
    warningTime = 0.95,
    platformLife = 9.0
  ): void {
    const w = becomesPlatform ? 76 : 44;
    const h = becomesPlatform ? 22 : 42;
    this.fallingRocks.push({
      x,
      y: 36,
      targetY: targetFloorY - h,
      width: w,
      height: h,
      vy: 0,
      warningTimer: warningTime,
      maxWarning: warningTime,
      landed: false,
      becomesPlatform,
      platformLife,
      fadeTimer: 0.32,
    });
  }

  private spawnEruption(x: number): void {
    this.eruptions.push({
      x,
      groundY: ARENA_FLOOR_Y,
      width: 46,
      maxHeight: 82,
      curHeight: 0,
      warningTimer: 0.95,
      activeTimer: 0.65,
      phase: 'warning',
    });
  }

  private updateProjectiles(
    dt: number,
    audio: AudioEngine,
    triggerShake: (magnitude: number, duration: number) => void
  ): void {
    // Rolling boulders
    for (let i = this.boulders.length - 1; i >= 0; i--) {
      const b = this.boulders[i];
      b.x += b.vx * dt;
      b.angle += (b.vx / Math.max(10, b.radius)) * dt;
      if (b.x < -60 || b.x > this.level.width + 80) {
        this.boulders.splice(i, 1);
      }
    }

    // Ground shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      if (!sw.active) {
        sw.telegraphTimer -= dt;
        if (sw.telegraphTimer <= 0) {
          sw.active = true;
          audio.playShockwave();
          triggerShake(3.8, 0.25);
        }
        continue;
      }
      sw.x += sw.vx * dt;
      sw.life -= dt;
      if (sw.life <= 0 || sw.x + sw.width < -20) {
        this.shockwaves.splice(i, 1);
      }
    }

    // Falling rocks & temporary landing platforms
    for (let i = this.fallingRocks.length - 1; i >= 0; i--) {
      const r = this.fallingRocks[i];
      if (r.warningTimer > 0) {
        r.warningTimer = Math.max(0, r.warningTimer - dt);
        continue;
      }
      if (!r.landed) {
        r.vy = Math.min(720, r.vy + 1480 * dt);
        r.y += r.vy * dt;
        if (r.y >= r.targetY) {
          r.y = r.targetY;
          r.landed = true;
          audio.playRockImpact();
          triggerShake(3.4, 0.18);
          this.spawnAmbientBurst(r.x + r.width * 0.5, r.y + r.height, 8, '#8B5523');
        }
      } else if (r.becomesPlatform) {
        r.platformLife -= dt;
        if (r.platformLife <= 0) {
          this.spawnAmbientBurst(r.x + r.width * 0.5, r.y + r.height * 0.5, 6, '#7B441B');
          this.fallingRocks.splice(i, 1);
        }
      } else {
        r.fadeTimer -= dt;
        if (r.fadeTimer <= 0) {
          this.fallingRocks.splice(i, 1);
        }
      }
    }

    // Ground eruptions
    for (let i = this.eruptions.length - 1; i >= 0; i--) {
      const er = this.eruptions[i];
      if (er.phase === 'warning') {
        er.warningTimer -= dt;
        if (er.warningTimer <= 0) {
          er.phase = 'rising';
          audio.playRockImpact();
          triggerShake(3.2, 0.2);
        }
      } else if (er.phase === 'rising') {
        er.curHeight = Math.min(er.maxHeight, er.curHeight + 480 * dt);
        if (er.curHeight >= er.maxHeight) {
          er.phase = 'active';
        }
      } else if (er.phase === 'active') {
        er.activeTimer -= dt;
        if (er.activeTimer <= 0) {
          er.phase = 'receding';
        }
      } else if (er.phase === 'receding') {
        er.curHeight = Math.max(0, er.curHeight - 260 * dt);
        if (er.curHeight <= 0) {
          this.eruptions.splice(i, 1);
        }
      }
    }

    // Temporary arena platforms / walls
    for (let i = this.tempBlocks.length - 1; i >= 0; i--) {
      const tb = this.tempBlocks[i];
      if (tb.y > tb.targetY) {
        tb.y = Math.max(tb.targetY, tb.y - 260 * dt);
      }
      tb.life -= dt;
      if (tb.life <= 0) {
        this.tempBlocks.splice(i, 1);
      }
    }

    // Stalactite weak-point strikes
    for (let i = this.stalactites.length - 1; i >= 0; i--) {
      const st = this.stalactites[i];
      if (!st.impacted) {
        st.y += 980 * dt;
        if (st.y >= st.targetY) {
          st.y = st.targetY;
          st.impacted = true;
          this.spawnAmbientBurst(st.x + st.width * 0.5, st.y + st.height, 18, '#F59E0B');
        }
      } else {
        st.fadeTimer -= dt;
        if (st.fadeTimer <= 0) {
          this.stalactites.splice(i, 1);
        }
      }
    }
  }

  private spawnAmbientBurst(x: number, y: number, count: number, color: string): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 140;
      this.dust.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        size: 3 + Math.random() * 4.5,
        life: 0.4 + Math.random() * 0.45,
        maxLife: 0.85,
        color,
      });
    }
  }

  private updateAmbientDust(dt: number): void {
    for (let i = this.dust.length - 1; i >= 0; i--) {
      const d = this.dust[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.dust.splice(i, 1);
        continue;
      }
      d.vy += 260 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
    }
  }

  /**
   * Renders distant geological mountain silhouette behind foreground platforms
   * (Level 30 Phase 3 Awakening foreshadowing & Level 32 boss cavern glow).
   */
  public renderBackground(ctx: CanvasRenderingContext2D, cameraX: number, viewWidth: number): void {
    const kind = this.level.landslide?.kind;

    if (kind === 'awakening' && this.awakenRevealProgress > 0.01) {
      // Colossal awakening rock formation rising and shifting across the distant cavern
      const baseX = cameraX + viewWidth * 0.62 - this.awakenRevealProgress * 65;
      const riseY = 220 * (1 - this.awakenRevealProgress);
      ctx.save();
      ctx.globalAlpha = Math.min(0.88, this.awakenRevealProgress * 0.9);
      ctx.translate(baseX, 85 + riseY);
      this.drawRockCluster(ctx, this.bossRocks, 0.92, true, false);
      ctx.restore();
    }

    if (kind === 'boss') {
      // Subtle molten orange cavern ambient glow behind THE LANDSLIDE
      const pulse = 0.24 + Math.sin(this.animTime * 3.2) * 0.08;
      const grad = ctx.createRadialGradient(930, 270, 40, 930, 270, 320);
      grad.addColorStop(0, `rgba(234, 88, 12, ${pulse * (1 - this.bossCollapseProgress)})`);
      grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(580, 0, 560, 460);
      ctx.restore();
    }
  }

  /**
   * Renders foreground Landslide boss entity, chase avalanche, checkpoints,
   * environmental switches, telegraphed attacks, and debris.
   */
  public renderForeground(ctx: CanvasRenderingContext2D): void {
    const kind = this.level.landslide?.kind;

    // Level 31 Checkpoints (earthy carved stone lantern beacons)
    if (this.level.checkpoints) {
      for (const cp of this.level.checkpoints) {
        const reached = this.activeCheckpoint?.id === cp.id;
        ctx.save();
        // Stone pillar
        drawGeometricBlock(ctx, { x: cp.x + 2, y: cp.y - 12, width: 18, height: 56 }, 'purple');
        // Beacon flame crystal
        ctx.fillStyle = reached ? '#F59E0B' : '#7B441B';
        ctx.beginPath();
        ctx.arc(cp.x + 11, cp.y - 22, reached ? 10 : 7, 0, Math.PI * 2);
        ctx.fill();
        if (reached) {
          ctx.strokeStyle = '#FDE68A';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(cp.x + 11, cp.y - 22, 14 + Math.sin(this.animTime * 8) * 2.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Temporary arena platforms & walls
    for (const tb of this.tempBlocks) {
      const fadeWarn = tb.life < 1.3 ? Math.sin(this.animTime * 28) * 2 : 0;
      drawGeometricBlock(
        ctx,
        { x: tb.x + fadeWarn, y: tb.y, width: tb.width, height: tb.height },
        tb.isWall ? 'purple' : 'platform',
        { grassy: !tb.isWall, alpha: tb.life < 0.8 ? 0.55 + tb.life * 0.5 : 1 }
      );
    }

    // Falling rocks & clear warning markers (beam + ground shadow oval!)
    for (const r of this.fallingRocks) {
      if (r.warningTimer > 0) {
        const t = 1 - r.warningTimer / r.maxWarning;
        ctx.save();
        // Vertical warning column
        ctx.fillStyle = `rgba(234, 88, 12, ${0.12 + t * 0.22})`;
        ctx.fillRect(r.x + 4, 30, r.width - 8, r.targetY + r.height - 30);
        // Ground target shadow oval growing as rock approaches
        ctx.fillStyle = `rgba(58, 28, 8, ${0.25 + t * 0.45})`;
        ctx.beginPath();
        ctx.ellipse(
          r.x + r.width * 0.5,
          r.targetY + r.height - 2,
          (r.width * 0.45) * (0.45 + 0.55 * t),
          6,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
        // Pulsing orange warning diamond at top
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(r.x + 2, 42, r.width - 4, 16);
        ctx.restore();
      } else {
        const alpha = r.landed && !r.becomesPlatform ? Math.max(0, r.fadeTimer / 0.32) : 1;
        const variant = r.becomesPlatform ? 'platform' : 'hazard';
        drawGeometricBlock(ctx, { x: r.x, y: r.y, width: r.width, height: r.height }, variant, {
          alpha,
          grassy: r.becomesPlatform && r.landed,
        });
      }
    }

    // Ground eruptions (molten cracked mound indicator -> erupting mud rock spire)
    for (const er of this.eruptions) {
      if (er.phase === 'warning') {
        const pulse = 0.45 + Math.abs(Math.sin(this.animTime * 22)) * 0.5;
        ctx.save();
        ctx.fillStyle = `rgba(234, 88, 12, ${pulse})`;
        ctx.fillRect(er.x, er.groundY - 7, er.width, 7);
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(er.x + 6, er.groundY - 14);
        ctx.lineTo(er.x + er.width * 0.5, er.groundY - 26);
        ctx.lineTo(er.x + er.width - 6, er.groundY - 14);
        ctx.stroke();
        ctx.restore();
      } else if (er.curHeight > 2) {
        drawGeometricBlock(
          ctx,
          { x: er.x, y: er.groundY - er.curHeight, width: er.width, height: er.curHeight },
          'hazard'
        );
      }
    }

    // Ground shockwaves (clear floor warning line during telegraph -> sweeping molten ridge)
    for (const sw of this.shockwaves) {
      if (!sw.active) {
        const pulse = 0.4 + Math.abs(Math.sin(this.animTime * 24)) * 0.55;
        ctx.save();
        ctx.strokeStyle = `rgba(249, 115, 22, ${pulse})`;
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(40, ARENA_FLOOR_Y - 4);
        ctx.lineTo(sw.originX + 20, ARENA_FLOOR_Y - 4);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else {
        ctx.save();
        // Jagged rock & molten-orange crest wave
        ctx.fillStyle = '#5A2F11';
        ctx.strokeStyle = '#F97316';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(sw.x, sw.y + sw.height);
        ctx.lineTo(sw.x + sw.width * 0.28, sw.y + 4);
        ctx.lineTo(sw.x + sw.width * 0.58, sw.y + 12);
        ctx.lineTo(sw.x + sw.width * 0.82, sw.y);
        ctx.lineTo(sw.x + sw.width, sw.y + sw.height);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Rolling boulders (rotating rocky mud spheres with orange cracks)
    for (const b of this.boulders) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.fillStyle = '#6B3B18';
      ctx.strokeStyle = '#321706';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (Math.PI * 2 * k) / 8;
        const rr = b.radius * (k % 2 === 0 ? 1 : 0.86);
        if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Molten rock fissure inside boulder
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-b.radius * 0.5, -3);
      ctx.lineTo(2, 4);
      ctx.lineTo(b.radius * 0.45, -5);
      ctx.stroke();
      ctx.restore();
    }

    // Level 31 Chasing Avalanche Wall
    if (kind === 'chase') {
      ctx.save();
      const shakeY = this.chaseStopped ? 0 : Math.sin(this.animTime * 24) * 3;
      ctx.translate(this.chaseX, shakeY);
      this.drawRockCluster(ctx, this.chaseRocks, 1, true, this.chaseSurgeActive);
      ctx.restore();
    }

    // Level 32 Boss Entity — THE LANDSLIDE
    if (kind === 'boss') {
      this.renderBossEntity(ctx);
      this.renderSeismicSwitch(ctx);
    }

    // Stalactite weak-point strikes
    for (const st of this.stalactites) {
      ctx.save();
      ctx.globalAlpha = st.impacted ? Math.max(0, st.fadeTimer / 0.65) : 1;
      ctx.fillStyle = '#5A2F11';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(st.x + st.width, st.y);
      ctx.lineTo(st.x + st.width * 0.5, st.y + st.height);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Ambient soil & molten dust particles
    for (const d of this.dust) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, d.life / d.maxLife);
      ctx.fillStyle = d.color;
      ctx.fillRect(d.x - d.size * 0.5, d.y - d.size * 0.5, d.size, d.size);
      ctx.restore();
    }
  }

  private renderBossEntity(ctx: CanvasRenderingContext2D): void {
    const collapseDrop = this.bossCollapseProgress * 370;
    const isTelegraph = this.bossState === 'TELEGRAPH';
    const isVulnerable = this.bossState === 'VULNERABLE';
    const shakeX =
      this.bossDamageFlash > 0
        ? Math.sin(this.animTime * 70) * 6
        : isTelegraph || this.bossState === 'PHASE_TRANSITION'
          ? Math.sin(this.animTime * 44) * 3.5
          : 0;

    ctx.save();
    ctx.translate(780 + shakeX, 76 + collapseDrop);
    ctx.globalAlpha = Math.max(0, 1 - this.bossCollapseProgress * 0.92);

    this.drawRockCluster(
      ctx,
      this.bossRocks,
      1,
      true,
      isTelegraph || this.bossPhase === 3 || this.bossDamageFlash > 0
    );

    // Exposed glowing molten orange weak-point core during VULNERABLE state
    if (isVulnerable && this.bossCollapseProgress < 0.5) {
      const coreY = this.bossPhase === 1 ? 235 : 165;
      const pulse = 0.72 + Math.sin(this.animTime * 14) * 0.25;
      ctx.save();
      const g = ctx.createRadialGradient(78, coreY, 8, 78, coreY, 54);
      g.addColorStop(0, `rgba(254, 240, 138, ${pulse})`);
      g.addColorStop(0.5, `rgba(249, 115, 22, ${pulse * 0.85})`);
      g.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(78, coreY, 54, 0, Math.PI * 2);
      ctx.fill();

      // Cracked jagged core crystal
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#EA580C';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(78, coreY - 26);
      ctx.lineTo(100, coreY - 6);
      ctx.lineTo(90, coreY + 24);
      ctx.lineTo(64, coreY + 20);
      ctx.lineTo(54, coreY - 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  private renderSeismicSwitch(ctx: CanvasRenderingContext2D): void {
    if (!this.switchObj.active || this.switchObj.triggered) return;

    const { x, y, width, height } = this.switchObj;
    const pulse = 0.65 + Math.sin(this.animTime * 12) * 0.35;

    ctx.save();
    // Glowing vertical energy pillar drawing player's eye immediately
    const beamGrad = ctx.createLinearGradient(x, y - 95, x, y);
    beamGrad.addColorStop(0, 'rgba(245, 158, 11, 0)');
    beamGrad.addColorStop(1, `rgba(245, 158, 11, ${0.34 * pulse})`);
    ctx.fillStyle = beamGrad;
    ctx.fillRect(x + 6, y - 95, width - 12, 95);

    // Subtle energy tether line connecting the switch up toward the ceiling stalactite over the boss
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.42 * pulse})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(x + width * 0.5, y);
    ctx.lineTo(x + width * 0.5, 42);
    ctx.lineTo(870, 42);
    ctx.stroke();
    ctx.setLineDash([]);

    // Pedestal base
    drawGeometricBlock(ctx, { x, y: y + 10, width, height: height - 10 }, 'purple');
    // Glowing orange-gold pressure plate on top
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(x + 6, y + 2, width - 12, 10, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawRockCluster(
    ctx: CanvasRenderingContext2D,
    segments: RockSegment[],
    scale: number,
    showMoltenCracks: boolean,
    enraged: boolean
  ): void {
    const palette: Record<RockSegment['tone'], [string, string]> = {
      dark: ['#4B260D', '#2D1405'],
      mud: ['#7B441B', '#4F280D'],
      rock: ['#6C5A4B', '#46392F'],
      clay: ['#A35824', '#6E3510'],
    };

    for (const seg of segments) {
      const bobX = Math.sin(this.animTime * 2.2 + seg.phaseOffset) * 3.5;
      const bobY = Math.cos(this.animTime * 2.7 + seg.phaseOffset) * 3.5;
      const x = (seg.ox + bobX) * scale;
      const y = (seg.oy + bobY) * scale;
      const w = seg.w * scale;
      const h = seg.h * scale;
      const [topCol, botCol] = palette[seg.tone];

      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, topCol);
      grad.addColorStop(1, botCol);
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#241004';
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 5);
      ctx.fill();
      ctx.stroke();

      // Glowing molten orange fissures between rock plates
      if (showMoltenCracks && seg.hasCrack) {
        const glow = enraged ? 0.92 : 0.55 + Math.sin(this.animTime * 5 + seg.phaseOffset) * 0.25;
        ctx.strokeStyle = `rgba(249, 115, 22, ${glow})`;
        ctx.lineWidth = enraged ? 2.8 : 2;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.18, y + h * 0.25);
        ctx.lineTo(x + w * 0.52, y + h * 0.52);
        ctx.lineTo(x + w * 0.84, y + h * 0.78);
        ctx.stroke();
      }
    }
  }
}
