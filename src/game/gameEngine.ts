import { GAME_CONFIG } from './config';
import { deathMessageTracker } from './deathMessageTracker';
import { DeathCategory, GameSettings, LevelDef, PlayState, Rect, RunHudSnapshot } from './types';
import { Camera } from './engine/camera';
import { InputManager } from './engine/input';
import { Renderer, Particle } from './engine/renderer';
import { stepPlayerPhysics } from './engine/physics';
import { rectsOverlap } from './engine/collision';
import { audioEngine } from './engine/audio';
import { BehaviorTracker } from './engine/behaviorTracker';
import { Player } from './entities/player';
import { StaticPlatform, StaticSpike } from './entities/platform';
import { ExitDoor } from './entities/exit';
import { TrapManager } from './traps/trapManager';
import { LandslideController } from './boss/landslideController';
import { GravityController } from './gravity/gravityController';
import { levelManager } from './levels/levelManager';
import { getActiveWorldTheme, setActiveWorldTheme } from './worldTheme';
import { ViewportLayoutMode } from './viewport';

export interface GameEngineCallbacks {
  onHudUpdate: (snapshot: RunHudSnapshot) => void;
  onDeathRecorded: () => void;
  onLevelComplete: (info: {
    level: LevelDef;
    elapsedMs: number;
    levelDeaths: number;
    nextLevel: LevelDef | null;
  }) => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private renderer: Renderer;
  private camera: Camera;
  private input: InputManager;
  private player: Player;
  private trapManager: TrapManager;
  private behavior: BehaviorTracker;
  private callbacks: GameEngineCallbacks;

  private currentLevel: LevelDef;
  private staticPlatforms: StaticPlatform[] = [];
  private staticSpikes: StaticSpike[] = [];
  private exitDoor: ExitDoor;
  private landslide: LandslideController | null = null;
  private gravity: GravityController | null = null;
  private particles: Particle[] = [];

  private playState: PlayState = 'ACTIVE';
  private settings: GameSettings;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;
  private hitStopTimer = 0;

  private levelDeaths = 0;
  private elapsedMs = 0;
  private deathElapsed = 0;
  private currentDeathMessage = '';
  private hasMoved = false;

  private prevStepJumped = false;
  private prevStepLanded = false;
  private prevGravityFlipped = false;
  private pendingCompletion = false;
  private pendingCompletionInfo: {
    level: LevelDef;
    elapsedMs: number;
    levelDeaths: number;
    nextLevel: LevelDef | null;
  } | null = null;

  // Throttled HUD sync so React is never updated every frame unnecessarily
  private lastHudPushTime = 0;

  private boundResize: () => void;
  private resizeObserver: ResizeObserver | null = null;
  private viewportMode: ViewportLayoutMode;

  constructor(
    canvas: HTMLCanvasElement,
    initialLevel: LevelDef,
    initialSettings: GameSettings,
    callbacks: GameEngineCallbacks,
    initialViewportMode: ViewportLayoutMode = 'desktop'
  ) {
    this.canvas = canvas;
    this.viewportMode = initialViewportMode;
    this.renderer = new Renderer(canvas, initialViewportMode);
    this.camera = new Camera();
    const initialMetrics = this.renderer.getViewportMetrics();
    this.camera.setViewport(initialMetrics.viewWidth, initialMetrics.viewHeight);
    this.player = new Player();
    this.trapManager = new TrapManager();
    this.behavior = new BehaviorTracker();
    this.callbacks = callbacks;
    this.settings = { ...initialSettings };
    this.camera.shakeEnabled = initialSettings.screenShake;

    this.currentLevel = initialLevel;
    this.exitDoor = new ExitDoor(initialLevel.exit);

    this.input = new InputManager({
      onRestart: () => {
        if (this.playState === 'ACTIVE' || this.playState === 'DEAD') {
          this.restartAttempt();
        }
      },
      onPauseToggle: () => {
        if (this.playState === 'ACTIVE') {
          this.setPaused(true);
        } else if (this.playState === 'PAUSED') {
          this.setPaused(false);
        }
      },
      onRetryAction: () => {
        if (this.playState === 'DEAD' && this.deathElapsed >= GAME_CONFIG.DEATH.ANIMATION_MIN_TIME) {
          this.restartAttempt();
        }
      },
      onUserGesture: () => {
        audioEngine.unlock();
      },
    });

    this.boundResize = () => this.syncViewport();
    window.addEventListener('resize', this.boundResize);
    window.addEventListener('orientationchange', this.boundResize);

    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.syncViewport());
      this.resizeObserver.observe(this.canvas.parentElement);
    }

    this.loadLevel(initialLevel, true);
  }

  public setViewportMode(mode: ViewportLayoutMode): void {
    this.viewportMode = mode;
    this.syncViewport();
  }

  private syncViewport(): void {
    const metrics = this.renderer.resize(this.viewportMode);
    this.camera.setViewport(metrics.viewWidth, metrics.viewHeight, this.player.x);
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    audioEngine.setMusicPlaying(true);
    const loop = (now: number) => {
      this.rafId = window.requestAnimationFrame(loop);
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const frameDt = Math.min(Math.max(rawDt, 0), GAME_CONFIG.MAX_FRAME_DT);
      this.tick(frameDt, now);
    };
    this.rafId = window.requestAnimationFrame(loop);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.input.destroy();
    audioEngine.setMusicTempo(150);
    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('orientationchange', this.boundResize);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
  }

  public applySettings(settings: GameSettings): void {
    this.settings = { ...settings };
    this.camera.shakeEnabled = settings.screenShake;
    audioEngine.applySettings(settings);
  }

  public setTouchControl(control: 'left' | 'right' | 'jump', pressed: boolean): void {
    this.input.setTouchControl(control, pressed);
  }

  public loadLevel(level: LevelDef, resetRunStats = true): void {
    this.currentLevel = level;
    setActiveWorldTheme(level.worldId);
    this.staticPlatforms = level.platforms.map((p) => new StaticPlatform(p));
    this.staticSpikes = level.spikes.map((s) => new StaticSpike(s));
    this.exitDoor = new ExitDoor(level.exit);
    this.trapManager.load(level.traps);
    this.landslide = level.landslide ? new LandslideController(level) : null;
    this.gravity = level.gravity?.enabled ? new GravityController(level) : null;

    if (resetRunStats) {
      this.levelDeaths = 0;
      this.elapsedMs = 0;
      this.hasMoved = false;
    }

    this.resetWorldObjects(false);
    audioEngine.setMusicTempo(level.atmosphere === 'finalHell' ? 124 : 150);
    this.playState = 'ACTIVE';
    this.pushHudSnapshot(true);
  }

  public restartLevelFresh(): void {
    this.loadLevel(this.currentLevel, true);
    audioEngine.playRespawn();
  }

  public restartAttempt(): void {
    // Preserve Level 31 mid-chase checkpoint & Level 32 boss phase checkpoints across death retries
    this.resetWorldObjects(true);
    this.playState = 'ACTIVE';
    audioEngine.playRespawn();
    this.pushHudSnapshot(true);
  }

  public setPaused(paused: boolean): void {
    if (this.playState === 'COMPLETE' || this.playState === 'DEAD') return;
    this.playState = paused ? 'PAUSED' : 'ACTIVE';
    this.input.clearAll();
    this.pushHudSnapshot(true);
  }

  private resetWorldObjects(preserveCheckpoint: boolean): void {
    if (this.landslide) {
      this.landslide.reset(preserveCheckpoint);
    }
    if (this.gravity) {
      this.gravity.reset(preserveCheckpoint);
    }
    const spawnPt = this.landslide
      ? this.landslide.getSpawnPoint()
      : this.gravity
        ? this.gravity.getSpawnPoint()
        : this.currentLevel.spawn;
    const spawnGravityDir = this.gravity ? this.gravity.getSpawnGravityDir() : 1;
    this.player.spawnAt(spawnPt.x, spawnPt.y, spawnGravityDir);
    this.exitDoor.reset();
    this.trapManager.resetAll();
    this.behavior.reset();
    this.camera.configure(this.currentLevel.width, this.currentLevel.height, this.player.x);
    this.particles = [];
    this.hitStopTimer = 0;
    this.deathElapsed = 0;
    this.currentDeathMessage = '';
    this.accumulator = 0;
    this.prevStepJumped = false;
    this.prevStepLanded = false;
    this.prevGravityFlipped = false;
    this.pendingCompletion = false;
    this.pendingCompletionInfo = null;
    this.input.clearAll();
  }

  private triggerPlayerDeath(category: DeathCategory = 'generic'): void {
    if (this.playState !== 'ACTIVE' || !this.player.alive) return;

    this.player.kill();
    this.playState = 'DEAD';
    this.levelDeaths += 1;
    this.deathElapsed = 0;
    this.hitStopTimer = GAME_CONFIG.DEATH.HIT_STOP;
    this.currentDeathMessage = deathMessageTracker.pickNext(category);

    audioEngine.playDeath();
    this.camera.triggerShake(7.5, 0.24);
    this.spawnDeathParticles(
      this.player.x + this.player.width * 0.5,
      this.player.y + this.player.height * 0.5
    );
    this.callbacks.onDeathRecorded();
    this.pushHudSnapshot(true);
  }

  private triggerLevelComplete(): void {
    if (this.playState !== 'ACTIVE') return;
    this.playState = 'COMPLETE';
    this.player.vx = 0;
    this.player.vy = 0;
    this.input.clearAll();

    // Trigger crisp door swing-open & stick-figure walk-through animation
    this.exitDoor.startEnterAnimation();
    this.player.startExitEnter(
      this.exitDoor.x + this.exitDoor.width * 0.5,
      this.exitDoor.y + this.exitDoor.height
    );

    const isWorld01Finale = this.currentLevel.id === 'w1-l20';
    const isWorld02Finale = this.currentLevel.id === 'w2-l40';
    if (isWorld02Finale) {
      audioEngine.setMusicTempo(150);
      audioEngine.playFinalEscapeCollapse();
      this.camera.triggerShake(7.2, 0.46);
      this.spawnCelebrationParticles(
        this.exitDoor.x + this.exitDoor.width * 0.5,
        this.exitDoor.y + this.exitDoor.height * 0.4,
        46
      );
      this.spawnDustPuff(this.exitDoor.x - 40, this.exitDoor.y + this.exitDoor.height, 14, 1);
      this.spawnDustPuff(this.exitDoor.x + 60, this.exitDoor.y + this.exitDoor.height, 14, 1);
    } else if (isWorld01Finale) {
      audioEngine.playWorldComplete();
      this.camera.triggerShake(4.2, 0.28);
      this.spawnCelebrationParticles(
        this.exitDoor.x + this.exitDoor.width * 0.5,
        this.exitDoor.y + this.exitDoor.height * 0.4,
        34
      );
    } else {
      audioEngine.playLevelComplete();
      this.spawnCelebrationParticles(
        this.exitDoor.x + this.exitDoor.width * 0.5,
        this.exitDoor.y + this.exitDoor.height * 0.4
      );
    }

    const nextLevel = levelManager.getNextLevel(this.currentLevel.id);
    this.pendingCompletion = true;
    this.pendingCompletionInfo = {
      level: this.currentLevel,
      elapsedMs: this.elapsedMs,
      levelDeaths: this.levelDeaths,
      nextLevel,
    };
    this.pushHudSnapshot(true);
  }

  private tick(frameDt: number, now: number): void {
    if (this.playState === 'PAUSED') {
      this.render();
      return;
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - frameDt);
      this.camera.update(frameDt, this.player.getBounds(), this.player.facing, this.player.vx);
      this.render();
      return;
    }

    this.accumulator += frameDt;
    const step = GAME_CONFIG.FIXED_DT;

    while (this.accumulator >= step) {
      this.fixedUpdate(step);
      this.accumulator -= step;
    }

    // Periodic lightweight HUD sync (every 120ms while active, or when canRetry transitions)
    if (now - this.lastHudPushTime > 120) {
      this.pushHudSnapshot(false);
      this.lastHudPushTime = now;
    }

    this.render();
  }

  private fixedUpdate(dt: number): void {
    this.updateParticles(dt);
    this.exitDoor.update(dt);

    if (this.playState === 'DEAD') {
      const prevCanRetry = this.deathElapsed >= GAME_CONFIG.DEATH.ANIMATION_MIN_TIME;
      this.deathElapsed += dt;
      const nowCanRetry = this.deathElapsed >= GAME_CONFIG.DEATH.ANIMATION_MIN_TIME;
      if (!prevCanRetry && nowCanRetry) {
        this.pushHudSnapshot(true);
      }

      this.player.updateVisuals(dt);
      this.camera.update(dt, this.player.getBounds(), this.player.facing, 0);

      if (
        this.settings.autoRespawn &&
        this.deathElapsed >= GAME_CONFIG.DEATH.AUTO_RESPAWN_DELAY
      ) {
        this.restartAttempt();
      }
      return;
    }

    if (this.playState === 'COMPLETE') {
      this.player.updateVisuals(dt);
      this.camera.update(dt, this.player.getBounds(), this.player.facing, 0);
      if (this.pendingCompletion && this.exitDoor.isEnterAnimationDone() && this.pendingCompletionInfo) {
        this.pendingCompletion = false;
        const info = this.pendingCompletionInfo;
        this.pendingCompletionInfo = null;
        this.camera.triggerShake(1.8, 0.08);
        this.callbacks.onLevelComplete(info);
      }
      return;
    }

    // ACTIVE GAMEPLAY
    this.elapsedMs += dt * 1000;
    const input = this.input.consumeSnapshot();
    if (input.left || input.right || input.jumpJustPressed) {
      this.hasMoved = true;
    }

    const playerJumped =
      this.prevStepJumped || (input.jumpJustPressed && this.player.coyoteTimer > 0);

    // Update modular traps before collecting solid & hazard geometry
    this.trapManager.update(dt, {
      player: this.player,
      exitDoor: this.exitDoor,
      audio: audioEngine,
      behavior: this.behavior,
      triggerShake: (mag, dur) => this.camera.triggerShake(mag, dur),
      playerJumped,
      playerLanded: this.prevStepLanded,
      gravityFlipped: this.prevGravityFlipped,
      cameraX: this.camera.x,
      cameraViewWidth: this.camera.viewWidth,
    });

    // Update Landslide boss / chase / awakening controller
    if (this.landslide) {
      this.landslide.update({
        dt,
        player: this.player,
        audio: audioEngine,
        cameraX: this.camera.x,
        cameraViewWidth: this.camera.viewWidth,
        triggerShake: (mag, dur) => this.camera.triggerShake(mag, dur),
        revealExit: () => {
          this.behavior.setFlag('w2_l32_boss_defeated');
          if (this.exitDoor.reveal()) {
            audioEngine.playExitReveal();
            this.camera.triggerShake(3.2, 0.22);
          }
          this.pushHudSnapshot(true);
        },
      });
    }

    // Reveal concealed genuine exit if its unlock flag has been satisfied
    const exitFlag = this.exitDoor.getHiddenUntilFlag();
    if (exitFlag && this.behavior.hasFlag(exitFlag)) {
      if (this.exitDoor.reveal()) {
        audioEngine.playExitReveal();
        this.camera.triggerShake(2.4, 0.14);
      }
    }

    // Gather all solid collision rectangles
    const solids: Rect[] = [];
    for (const p of this.staticPlatforms) {
      solids.push(p.getRect());
    }
    const trapSolids = this.trapManager.getSolidRects();
    for (const s of trapSolids) {
      solids.push(s);
    }
    if (this.landslide) {
      const bossSolids = this.landslide.getSolidRects();
      for (const bs of bossSolids) {
        solids.push(bs);
      }
    }

    // Carry player smoothly with moving platform underneath (or overhead when inverted) without wall clipping
    const carry = this.trapManager.getCarryDelta(this.player);
    if (carry) {
      const prevX = this.player.x;
      this.player.x = Math.max(
        0,
        Math.min(this.currentLevel.width - this.player.width, this.player.x + carry.dx)
      );
      const carriedBoundsX = this.player.getBounds();
      for (const solid of solids) {
        if (rectsOverlap(carriedBoundsX, solid)) {
          this.player.x = prevX;
          break;
        }
      }
      const prevY = this.player.y;
      this.player.y += carry.dy;
      const carriedBoundsY = this.player.getBounds();
      for (const solid of solids) {
        if (rectsOverlap(carriedBoundsY, solid)) {
          this.player.y = prevY;
          break;
        }
      }
    }

    // Controlled horizontal push from side-pushing mud walls (never teleports or clips into solids)
    const push = this.trapManager.getPushDelta(this.player);
    if (push) {
      const prevX = this.player.x;
      this.player.x = Math.max(
        0,
        Math.min(this.currentLevel.width - this.player.width, this.player.x + push.dx)
      );
      const pushedBounds = this.player.getBounds();
      for (const solid of solids) {
        if (rectsOverlap(pushedBounds, solid)) {
          this.player.x = prevX;
          break;
        }
      }
    }

    // Update Gravity Inversion Controller (zones, switches, lock fields, checkpoints)
    this.prevGravityFlipped = false;
    if (this.gravity) {
      this.prevGravityFlipped = this.gravity.update({
        dt,
        player: this.player,
        solids,
        audio: audioEngine,
        cameraX: this.camera.x,
        cameraViewWidth: this.camera.viewWidth,
        triggerShake: (mag, dur) => this.camera.triggerShake(mag, dur),
        spawnInversionBurst: (x, y, inverted) => this.spawnGravityParticles(x, y, inverted),
      });
    }

    // Step responsive player physics
    const events = stepPlayerPhysics(this.player, input, solids, this.currentLevel.width, dt);
    this.prevStepJumped = events.jumped;
    this.prevStepLanded = events.landed;

    // Record deterministic within-level player behaviour (jumps, waits, reversals, route choices)
    this.behavior.step({
      dt,
      playerBounds: this.player.getBounds(),
      grounded: this.player.grounded,
      vx: this.player.vx,
      facing: this.player.facing,
      jumped: events.jumped,
      observationZones: this.currentLevel.observationZones,
      routeZones: this.currentLevel.routeZones,
    });

    const footSurfaceY =
      this.player.gravityDir === 1 ? this.player.y + this.player.height : this.player.y;
    if (events.jumped) {
      audioEngine.playJump();
      this.spawnDustPuff(this.player.x + this.player.width * 0.5, footSurfaceY, 4, this.player.gravityDir);
    }
    if (events.landed) {
      if (events.landedCeiling) {
        audioEngine.playCeilingLand();
      } else {
        audioEngine.playLand();
      }
      this.spawnDustPuff(this.player.x + this.player.width * 0.5, footSurfaceY, 6, this.player.gravityDir);
    }
    if (events.footstep) {
      audioEngine.playFootstep();
    }

    this.player.updateVisuals(dt);

    // Check lethal fall below floor OR upward into open sky while inverted
    if (this.player.y > this.currentLevel.height + 40) {
      this.triggerPlayerDeath(this.gravity ? 'gravity' : 'pit');
      return;
    }
    if (this.player.y + this.player.height < -40) {
      this.triggerPlayerDeath('gravity');
      return;
    }

    // Check static & trap hazards
    const playerBounds = this.player.getBounds();
    for (const spike of this.staticSpikes) {
      if (rectsOverlap(playerBounds, spike.getHazardRect())) {
        this.triggerPlayerDeath('spikes');
        return;
      }
    }

    const trapHazards = this.trapManager.getHazardEntries();
    for (const entry of trapHazards) {
      if (rectsOverlap(playerBounds, entry.rect)) {
        this.triggerPlayerDeath(entry.category);
        return;
      }
    }

    if (this.landslide) {
      const bossHazards = this.landslide.getHazardEntries();
      for (const entry of bossHazards) {
        if (rectsOverlap(playerBounds, entry.rect)) {
          this.triggerPlayerDeath(entry.category);
          return;
        }
      }
    }

    // Check reaching Exit Door (only when genuinely revealed)
    if (this.exitDoor.isRevealed() && rectsOverlap(playerBounds, this.exitDoor.getTriggerRect())) {
      this.triggerLevelComplete();
      return;
    }

    // Escalate tempo during Level 40 Phase 6–7 Final Collapse Escape
    if (this.currentLevel.id === 'w2-l40') {
      audioEngine.setMusicTempo(this.player.x >= 5300 ? 108 : 124);
    }

    // Update hybrid camera (with extended forward sightline during Level 31 chase)
    this.camera.update(
      dt,
      playerBounds,
      this.player.facing,
      this.player.vx,
      Boolean(this.landslide?.isChaseLevel())
    );
  }

  private render(): void {
    this.renderer.renderFrame({
      level: this.currentLevel,
      camera: this.camera,
      platforms: this.staticPlatforms,
      spikes: this.staticSpikes,
      traps: this.trapManager,
      landslide: this.landslide,
      gravity: this.gravity,
      exitDoor: this.exitDoor,
      player: this.player,
      particles: this.particles,
      hasMoved: this.hasMoved,
    });
  }

  private spawnDustPuff(x: number, y: number, count: number, gravityDir: 1 | -1 = 1): void {
    const theme = getActiveWorldTheme();
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 90;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y - 2 * gravityDir,
        vx: spread,
        vy: (-20 - Math.random() * 55) * gravityDir,
        size: 3 + Math.random() * 2.5,
        life: 0.24 + Math.random() * 0.14,
        maxLife: 0.38,
        color: theme.dustColor,
        gravity: 220 * gravityDir,
      });
    }
  }

  private spawnGravityParticles(x: number, y: number, inverted: boolean): void {
    const dir = inverted ? -1 : 1;
    for (let i = 0; i < 14; i++) {
      const spread = (Math.random() - 0.5) * 140;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 20,
        vx: spread,
        vy: dir * (75 + Math.random() * 140),
        size: 3 + Math.random() * 2.5,
        life: 0.32 + Math.random() * 0.2,
        maxLife: 0.52,
        color: i % 2 === 0 ? (inverted ? '#F59E0B' : '#84CC16') : '#8B5523',
        gravity: 160 * dir,
      });
    }
  }

  private spawnDeathParticles(x: number, y: number): void {
    const theme = getActiveWorldTheme();
    for (let i = 0; i < 16; i++) {
      const angle = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.3;
      const speed = 90 + Math.random() * 210;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 90,
        size: 3.5 + Math.random() * 3.5,
        life: 0.4 + Math.random() * 0.28,
        maxLife: 0.68,
        color: i % 3 === 0 ? theme.danger : theme.playerColor,
        gravity: 680,
      });
    }
  }

  private spawnCelebrationParticles(x: number, y: number, count = 18): void {
    const theme = getActiveWorldTheme();
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count;
      const speed = 75 + Math.random() * (count > 20 ? 190 : 140);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (count > 20 ? 95 : 60),
        size: 3.5 + Math.random() * 3,
        life: 0.45 + Math.random() * (count > 20 ? 0.5 : 0.35),
        maxLife: count > 20 ? 0.95 : 0.8,
        color: theme.isBlockWorld
          ? i % 2 === 0
            ? theme.highlight
            : theme.accentPurple
          : i % 2 === 0
            ? GAME_CONFIG.COLORS.DANGER
            : GAME_CONFIG.COLORS.SOLID,
        gravity: 340,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  private pushHudSnapshot(force: boolean): void {
    if (!force && this.playState === 'PAUSED') return;

    const span = Math.max(1, this.exitDoor.x - this.currentLevel.spawn.x);
    const progressRatio = Math.max(
      0,
      Math.min(1, (this.player.x - this.currentLevel.spawn.x) / span)
    );

    this.callbacks.onHudUpdate({
      worldId: this.currentLevel.worldId,
      worldName: this.currentLevel.worldName,
      levelId: this.currentLevel.id,
      levelNumber: this.currentLevel.levelNumber,
      totalLevelsInWorld: levelManager.getWorldLevelCount(this.currentLevel.worldId),
      levelTitle: this.currentLevel.title,
      playState: this.playState,
      levelDeaths: this.levelDeaths,
      elapsedMs: this.elapsedMs,
      deathMessage: this.currentDeathMessage,
      canRetry: this.playState === 'DEAD' && this.deathElapsed >= GAME_CONFIG.DEATH.ANIMATION_MIN_TIME,
      progressRatio,
      bossHud: this.landslide ? this.landslide.getHudState(this.player) : null,
      gravityHud: this.gravity ? this.gravity.getHudState(this.player) : null,
    });
  }
}
