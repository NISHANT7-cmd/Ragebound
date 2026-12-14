import { GAME_CONFIG } from '../config';
import { LevelDef } from '../types';
import { Camera } from './camera';
import { Player } from '../entities/player';
import { StaticPlatform, StaticSpike } from '../entities/platform';
import { ExitDoor } from '../entities/exit';
import { TrapManager } from '../traps/trapManager';
import { LandslideController } from '../boss/landslideController';
import { GravityController } from '../gravity/gravityController';
import { drawGeometricBlock, setActiveWorldTheme } from '../worldTheme';
import { computeCanvasViewport, ViewportLayoutMode, ViewportMetrics } from '../viewport';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
}

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private layoutMode: ViewportLayoutMode = 'desktop';
  private metrics: ViewportMetrics;

  constructor(canvas: HTMLCanvasElement, initialMode: ViewportLayoutMode = 'desktop') {
    this.canvas = canvas;
    this.layoutMode = initialMode;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D rendering context');
    }
    this.ctx = context;
    this.metrics = computeCanvasViewport(GAME_CONFIG.VIEW_WIDTH, GAME_CONFIG.VIEW_HEIGHT, initialMode);
    this.resize(initialMode);
  }

  public getViewportMetrics(): ViewportMetrics {
    return this.metrics;
  }

  public resize(mode?: ViewportLayoutMode): ViewportMetrics {
    if (mode) {
      this.layoutMode = mode;
    }
    const parent = this.canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    const cssWidth = Math.max(240, Math.floor(rect.width));
    const cssHeight = Math.max(180, Math.floor(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(cssWidth * this.dpr);
    this.canvas.height = Math.round(cssHeight * this.dpr);
    this.canvas.style.width = `${cssWidth}px`;
    this.canvas.style.height = `${cssHeight}px`;

    this.metrics = computeCanvasViewport(cssWidth, cssHeight, this.layoutMode);
    return this.metrics;
  }

  public renderFrame(params: {
    level: LevelDef;
    camera: Camera;
    platforms: StaticPlatform[];
    spikes: StaticSpike[];
    traps: TrapManager;
    landslide?: LandslideController | null;
    gravity?: GravityController | null;
    exitDoor: ExitDoor;
    player: Player;
    particles: Particle[];
    hasMoved: boolean;
  }): void {
    const { level, camera, platforms, spikes, traps, landslide, gravity, exitDoor, player, particles } = params;
    const ctx = this.ctx;
    const theme = setActiveWorldTheme(level.worldId);
    const isLandslideChapter = Boolean(level.landslide);
    const isGravityChapter = Boolean(level.gravity?.enabled);
    const isFinalHell = level.atmosphere === 'finalHell';
    const { cssWidth, cssHeight, viewWidth, viewHeight, scale, offsetX, offsetY, topBleed, bottomBleed } =
      this.metrics;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Seamless full-canvas background fill matching active world sky
    if (theme.isBlockWorld) {
      const bgGrad = ctx.createLinearGradient(0, 0, 0, cssHeight);
      if (isFinalHell) {
        if (player.gravityDir === -1) {
          // Inverted Final Hell: warm molten-amber upper glow against deeper cavern mud
          bgGrad.addColorStop(0, '#BC8D5C');
          bgGrad.addColorStop(0.55, '#CFA778');
          bgGrad.addColorStop(1, '#DEC096');
        } else {
          // Deeper dark-mud underground cavern with warm earth-orange ember glow below
          bgGrad.addColorStop(0, '#CDB18B');
          bgGrad.addColorStop(0.58, '#BE966A');
          bgGrad.addColorStop(1, '#A97648');
        }
      } else if (isGravityChapter) {
        if (player.gravityDir === -1) {
          // Subtle warm-amber top & darker earthy underside shift communicating inverted gravity clearly
          bgGrad.addColorStop(0, '#D4B68C');
          bgGrad.addColorStop(1, '#EADAC0');
        } else {
          bgGrad.addColorStop(0, '#E8D8BC');
          bgGrad.addColorStop(1, '#D6BA92');
        }
      } else if (isLandslideChapter) {
        bgGrad.addColorStop(0, '#E2CFAF');
        bgGrad.addColorStop(1, '#CDB086');
      } else {
        bgGrad.addColorStop(0, theme.stageBg);
        bgGrad.addColorStop(1, theme.stageBgBottom);
      }
      ctx.fillStyle = bgGrad;
    } else {
      ctx.fillStyle = GAME_CONFIG.COLORS.BG;
    }
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    // Transform into logical world coordinates covering the entire canvas (no letterbox clipping)
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    const visibleLeft = -offsetX / scale;
    const visibleWidth = cssWidth / scale;
    const visibleTop = -topBleed;
    const visibleBottom = viewHeight + bottomBleed;

    // Parallax backdrop spanning the entire visible width & extended vertical sky/horizon
    if (theme.isBlockWorld) {
      this.drawBlockWorldBackdrop(
        ctx,
        camera.x,
        visibleLeft,
        visibleWidth,
        visibleTop,
        visibleBottom,
        isFinalHell
      );
    } else {
      this.drawWorldBackdrop(ctx, camera.x, visibleLeft, visibleWidth, visibleBottom);
    }

    // World space transform (camera + subtle screen shake)
    ctx.save();
    ctx.translate(
      Math.round(-camera.x + camera.shakeOffsetX),
      Math.round(-camera.y + camera.shakeOffsetY)
    );

    // Distant landslide mountain silhouette / molten boss cavern glow behind foreground geometry
    if (landslide) {
      landslide.renderBackground(ctx, camera.x, viewWidth);
    }

    // Hanging cavern roots, gravity zones, and floating soil particles
    if (gravity) {
      gravity.renderBackground(ctx, camera.x, viewWidth);
    }

    // Exit door (behind player so player walks into it cleanly)
    exitDoor.render(ctx);

    // Static spikes
    for (const spike of spikes) {
      spike.render(ctx);
    }

    // Dynamic traps
    traps.render(ctx);

    // Solid platforms + seamless underground pier extension on tall mobile portrait screens
    for (const plat of platforms) {
      plat.render(ctx);

      const pr = plat.getRect();
      if (bottomBleed > 1 && pr.y + pr.height >= level.height - 2) {
        const extY = pr.y + pr.height - 1;
        const extH = bottomBleed + 28;
        if (theme.isBlockWorld) {
          drawGeometricBlock(
            ctx,
            { x: pr.x, y: extY, width: pr.width, height: extH },
            'purple'
          );
        } else {
          ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
          ctx.fillRect(pr.x, extY, pr.width, extH);
        }
      }
    }

    // Seamless solid architectural side walls when a narrow room (e.g. Level 01) is viewed on an ultrawide screen
    if (level.width < viewWidth - 2) {
      const sidePad = Math.ceil((viewWidth - level.width) * 0.5) + 120;
      const wallTop = visibleTop - 40;
      const wallHeight = visibleBottom - wallTop + 60;
      if (theme.isBlockWorld) {
        drawGeometricBlock(ctx, { x: -sidePad, y: wallTop, width: sidePad, height: wallHeight }, 'purple');
        drawGeometricBlock(ctx, { x: level.width, y: wallTop, width: sidePad, height: wallHeight }, 'purple');
      } else {
        ctx.fillStyle = '#EAEAE7';
        ctx.fillRect(-sidePad, wallTop, sidePad, wallHeight);
        ctx.fillRect(level.width, wallTop, sidePad, wallHeight);
        ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
        ctx.fillRect(-4, wallTop, 4, wallHeight);
        ctx.fillRect(level.width, wallTop, 4, wallHeight);
      }
    }

    // Landslide foreground boss entity, chase wall, switches, boulders, shockwaves, and warnings
    if (landslide) {
      landslide.renderForeground(ctx);
    }

    // Gravity manual switches, checkpoints, and inversion shockwave rings
    if (gravity) {
      gravity.renderForeground(ctx, camera.x, viewWidth);
    }

    // Particles (dust puffs, death burst)
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      ctx.restore();
    }

    // Stick figure protagonist
    player.render(ctx);

    ctx.restore();
    ctx.restore();
  }

  private drawBlockWorldBackdrop(
    ctx: CanvasRenderingContext2D,
    cameraX: number,
    left: number,
    width: number,
    top: number,
    bottom: number,
    isFinalHell = false
  ): void {
    const right = left + width;
    const h = GAME_CONFIG.VIEW_HEIGHT;
    const extraDown = Math.max(0, bottom - h);

    ctx.save();

    // Soft distant dusty-tan blocky canyon & ruin tower silhouettes (tiled seamlessly for any screen width)
    const period = 1360;
    const farTowers = [
      { x: 30, y: 190, w: 95, h: 350 },
      { x: 145, y: 245, w: 72, h: 295 },
      { x: 255, y: 160, w: 112, h: 380 },
      { x: 400, y: 225, w: 86, h: 315 },
      { x: 520, y: 145, w: 120, h: 395 },
      { x: 680, y: 215, w: 92, h: 325 },
      { x: 810, y: 175, w: 108, h: 365 },
      { x: 960, y: 235, w: 82, h: 305 },
      { x: 1090, y: 165, w: 118, h: 375 },
      { x: 1245, y: 220, w: 90, h: 320 },
    ];
    const pxFar = -(((cameraX * 0.1) % period) + period) % period;
    const startShiftFar = Math.floor((left - pxFar) / period) * period;
    ctx.fillStyle = isFinalHell ? '#A87D52' : '#E4D5BC';
    for (let shift = startShiftFar; shift < right - pxFar + period; shift += period) {
      for (const t of farTowers) {
        const tx = t.x + pxFar + shift;
        if (tx + t.w < left - 40 || tx > right + 40) continue;
        ctx.fillRect(tx, t.y, t.w, t.h + extraDown + 20);
        // Stepped ruin notch on top
        ctx.fillRect(tx + t.w * 0.2, t.y - 18, t.w * 0.55, 18);

        // Glowing earth-orange tectonic fissures in Final Hell cavern pillars
        if (isFinalHell) {
          ctx.strokeStyle = 'rgba(234, 88, 12, 0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(tx + t.w * 0.35, t.y + 34);
          ctx.lineTo(tx + t.w * 0.56, t.y + 92);
          ctx.lineTo(tx + t.w * 0.4, t.y + 158);
          ctx.lineTo(tx + t.w * 0.62, t.y + 224);
          ctx.stroke();
        }
      }
    }

    // Midground warmer khaki-brown block terraces & floating distant debris cubes
    const midPillars = [
      { x: 75, y: 290, w: 84, h: 250 },
      { x: 220, y: 325, w: 110, h: 215 },
      { x: 385, y: 268, w: 76, h: 272 },
      { x: 560, y: 310, w: 105, h: 230 },
      { x: 730, y: 278, w: 90, h: 262 },
      { x: 900, y: 320, w: 112, h: 220 },
      { x: 1085, y: 280, w: 88, h: 260 },
      { x: 1225, y: 315, w: 96, h: 225 },
    ];
    const pxNear = -(((cameraX * 0.2) % period) + period) % period;
    const startShiftNear = Math.floor((left - pxNear) / period) * period;
    ctx.fillStyle = isFinalHell ? '#8D5F35' : '#D5C1A1';
    for (let shift = startShiftNear; shift < right - pxNear + period; shift += period) {
      for (const p of midPillars) {
        const px = p.x + pxNear + shift;
        if (px + p.w < left - 40 || px > right + 40) continue;
        ctx.fillRect(px, p.y, p.w, p.h + extraDown + 20);
        ctx.fillStyle = isFinalHell ? 'rgba(234, 88, 12, 0.28)' : 'rgba(181, 146, 102, 0.32)';
        ctx.fillRect(px + p.w * 0.35, p.y - 52, 26, 26);
        ctx.fillStyle = isFinalHell ? '#8D5F35' : '#D5C1A1';
      }
    }

    if (isFinalHell) {
      // Glowing molten earth-orange under-cavern mist & drifting soil embers
      const nowSec = performance.now() * 0.001;
      const emberGlow = ctx.createLinearGradient(0, h * 0.62, 0, bottom);
      emberGlow.addColorStop(0, 'rgba(234, 88, 12, 0)');
      emberGlow.addColorStop(1, 'rgba(180, 62, 18, 0.28)');
      ctx.fillStyle = emberGlow;
      ctx.fillRect(left, h * 0.62, width, bottom - h * 0.62 + 10);

      for (let i = 0; i < 22; i++) {
        const seed = i * 97.3;
        const ex = left + (((seed * 17 - cameraX * 0.35 + nowSec * (14 + (i % 4) * 5)) % width) + width) % width;
        const ey = ((seed * 11 + nowSec * (24 + (i % 5) * 9)) % (h + 40)) - 20;
        const isEmber = i % 3 === 0;
        ctx.fillStyle = isEmber ? 'rgba(245, 158, 11, 0.55)' : 'rgba(74, 38, 13, 0.42)';
        ctx.fillRect(ex, ey, isEmber ? 3.5 : 3, isEmber ? 3.5 : 3);
      }
    } else {
      // Subtle warm sunlit haze gradient near the horizon so foreground mud blocks pop crisply
      const hazeTop = Math.min(top, h * 0.52);
      const haze = ctx.createLinearGradient(0, h * 0.52, 0, bottom);
      haze.addColorStop(0, 'rgba(247, 238, 219, 0)');
      haze.addColorStop(1, 'rgba(235, 220, 192, 0.48)');
      ctx.fillStyle = haze;
      ctx.fillRect(left, Math.max(hazeTop, h * 0.52), width, bottom - h * 0.52 + 10);
    }

    ctx.restore();
  }

  private drawWorldBackdrop(
    ctx: CanvasRenderingContext2D,
    cameraX: number,
    left: number,
    width: number,
    bottom: number
  ): void {
    const right = left + width;
    const period = 1360;
    const baseLine = bottom + 20;

    // Far minimalist angular peaks (tiled seamlessly for ultrawide PC & long scrolling levels)
    const pxFar = -(((cameraX * 0.12) % period) + period) % period;
    const startFar = Math.floor((left - pxFar) / period) * period - period;
    ctx.fillStyle = GAME_CONFIG.COLORS.BG_SILHOUETTE_LIGHT;
    for (let shift = startFar; shift < right - pxFar + period; shift += period) {
      const ox = pxFar + shift;
      ctx.beginPath();
      ctx.moveTo(ox, baseLine);
      ctx.lineTo(ox + 140, 290);
      ctx.lineTo(ox + 310, 420);
      ctx.lineTo(ox + 520, 220);
      ctx.lineTo(ox + 740, 390);
      ctx.lineTo(ox + 940, 240);
      ctx.lineTo(ox + 1180, 410);
      ctx.lineTo(ox + period, baseLine);
      ctx.closePath();
      ctx.fill();
    }

    // Nearer subtle geometric ridges (tiled seamlessly)
    const pxNear = -(((cameraX * 0.24) % period) + period) % period;
    const startNear = Math.floor((left - pxNear) / period) * period - period;
    ctx.fillStyle = GAME_CONFIG.COLORS.BG_SILHOUETTE;
    for (let shift = startNear; shift < right - pxNear + period; shift += period) {
      const ox = pxNear + shift;
      ctx.beginPath();
      ctx.moveTo(ox, baseLine);
      ctx.lineTo(ox + 220, 360);
      ctx.lineTo(ox + 390, 455);
      ctx.lineTo(ox + 660, 305);
      ctx.lineTo(ox + 860, 430);
      ctx.lineTo(ox + 1120, 295);
      ctx.lineTo(ox + period, baseLine);
      ctx.closePath();
      ctx.fill();
    }
  }
}
