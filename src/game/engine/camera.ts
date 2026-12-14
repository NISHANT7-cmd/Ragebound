import { GAME_CONFIG } from '../config';
import { Rect } from '../types';

export class Camera {
  public x = 0;
  public y = 0;
  public viewWidth: number = GAME_CONFIG.VIEW_WIDTH;
  public viewHeight: number = GAME_CONFIG.VIEW_HEIGHT;

  private rawLevelWidth: number = GAME_CONFIG.VIEW_WIDTH;
  private levelWidth: number = GAME_CONFIG.VIEW_WIDTH;
  private levelHeight: number = GAME_CONFIG.VIEW_HEIGHT;
  private isFixed = true;

  private shakeTime = 0;
  private shakeDuration = 0;
  private shakeMagnitude = 0;
  public shakeOffsetX = 0;
  public shakeOffsetY = 0;
  public shakeEnabled = true;

  public configure(levelWidth: number, levelHeight: number, targetX: number): void {
    this.rawLevelWidth = levelWidth;
    this.levelWidth = Math.max(levelWidth, this.viewWidth);
    this.levelHeight = Math.max(levelHeight, this.viewHeight);
    this.isFixed = this.rawLevelWidth <= this.viewWidth + 4;
    this.shakeTime = 0;
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;

    if (this.isFixed) {
      // Center narrow single-screen levels (e.g. Level 01 on ultrawide PC monitors)
      this.x = -(this.viewWidth - this.rawLevelWidth) * 0.5;
      this.y = 0;
    } else {
      const anchorRatio = this.viewWidth < 700 ? 0.32 : 0.36;
      const desiredX = targetX - this.viewWidth * anchorRatio;
      this.x = this.clampX(desiredX);
      this.y = 0;
    }
  }

  public setViewport(viewWidth: number, viewHeight: number, focusX?: number): void {
    this.viewWidth = Math.max(480, viewWidth);
    this.viewHeight = Math.max(GAME_CONFIG.VIEW_HEIGHT, viewHeight);
    this.levelWidth = Math.max(this.rawLevelWidth, this.viewWidth);
    this.isFixed = this.rawLevelWidth <= this.viewWidth + 4;

    if (this.isFixed) {
      this.x = -(this.viewWidth - this.rawLevelWidth) * 0.5;
    } else if (typeof focusX === 'number') {
      const anchorRatio = this.viewWidth < 700 ? 0.34 : 0.42;
      this.x = this.clampX(focusX - this.viewWidth * anchorRatio);
    } else {
      this.x = this.clampX(this.x);
    }
  }

  public triggerShake(magnitude: number, duration: number): void {
    if (!this.shakeEnabled) return;
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
    this.shakeDuration = Math.max(this.shakeDuration, duration);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  public update(
    dt: number,
    playerBounds: Rect,
    playerFacing: 1 | -1,
    playerVx: number,
    chaseMode = false
  ): void {
    if (!this.isFixed) {
      const playerCenterX = playerBounds.x + playerBounds.width * 0.5;
      const isNarrow = this.viewWidth < 700;
      const lookAhead = chaseMode
        ? isNarrow
          ? 128
          : 155
        : isNarrow
          ? Math.abs(playerVx) > 25
            ? playerFacing * 86
            : playerFacing * 48
          : Math.abs(playerVx) > 30
            ? playerFacing * 70
            : playerFacing * 32;
      const anchorRatio = chaseMode ? (isNarrow ? 0.34 : 0.36) : isNarrow ? 0.38 : 0.44;
      const desiredX = this.clampX(playerCenterX + lookAhead - this.viewWidth * anchorRatio);

      // Exponential smoothing for silky frame-rate independent camera motion
      const smoothFactor = 1 - Math.exp(-(chaseMode ? 9.5 : 8.2) * dt);
      this.x += (desiredX - this.x) * smoothFactor;
      if (Math.abs(desiredX - this.x) < 0.2) {
        this.x = desiredX;
      }
    } else {
      this.x = -(this.viewWidth - this.rawLevelWidth) * 0.5;
    }

    this.y = 0;

    if (this.shakeTime > 0 && this.shakeEnabled) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const decay = this.shakeDuration > 0 ? this.shakeTime / this.shakeDuration : 0;
      const amp = this.shakeMagnitude * decay;
      this.shakeOffsetX = (Math.random() * 2 - 1) * amp;
      this.shakeOffsetY = (Math.random() * 2 - 1) * amp;
      if (this.shakeTime === 0) {
        this.shakeMagnitude = 0;
        this.shakeDuration = 0;
        this.shakeOffsetX = 0;
        this.shakeOffsetY = 0;
      }
    } else {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }
  }

  private clampX(val: number): number {
    const maxScroll = Math.max(0, this.rawLevelWidth - this.viewWidth);
    return Math.max(0, Math.min(maxScroll, val));
  }
}
