import { GAME_CONFIG } from '../config';
import { PlatformDef, Rect, SpikeDirection, StaticSpikeDef } from '../types';
import { insetRect } from '../engine/collision';
import { drawGeometricBlock, isBlockWorldActive } from '../worldTheme';

export function drawRoundedPlatform(ctx: CanvasRenderingContext2D, rect: Rect, color: string = GAME_CONFIG.COLORS.SOLID): void {
  if (isBlockWorldActive()) {
    drawGeometricBlock(ctx, rect, 'platform');
    return;
  }
  const r = Math.min(3, rect.width * 0.15, rect.height * 0.25);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(rect.x + r, rect.y);
  ctx.lineTo(rect.x + rect.width - r, rect.y);
  ctx.quadraticCurveTo(rect.x + rect.width, rect.y, rect.x + rect.width, rect.y + r);
  ctx.lineTo(rect.x + rect.width, rect.y + rect.height);
  ctx.lineTo(rect.x, rect.y + rect.height);
  ctx.lineTo(rect.x, rect.y + r);
  ctx.quadraticCurveTo(rect.x, rect.y, rect.x + r, rect.y);
  ctx.closePath();
  ctx.fill();
}

export function drawSpikesRow(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  direction: SpikeDirection = 'up',
  color: string = GAME_CONFIG.COLORS.SOLID,
  tipAccent = false
): void {
  const toothSize = 18;
  ctx.save();
  ctx.fillStyle = color;

  if (direction === 'up' || direction === 'down') {
    const count = Math.max(1, Math.round(rect.width / toothSize));
    const step = rect.width / count;

    for (let i = 0; i < count; i++) {
      const sx = rect.x + i * step;
      ctx.beginPath();
      if (direction === 'up') {
        ctx.moveTo(sx, rect.y + rect.height);
        ctx.lineTo(sx + step * 0.5, rect.y);
        ctx.lineTo(sx + step, rect.y + rect.height);
      } else {
        ctx.moveTo(sx, rect.y);
        ctx.lineTo(sx + step * 0.5, rect.y + rect.height);
        ctx.lineTo(sx + step, rect.y);
      }
      ctx.closePath();
      ctx.fill();

      if (tipAccent) {
        ctx.fillStyle = GAME_CONFIG.COLORS.DANGER;
        ctx.beginPath();
        if (direction === 'up') {
          ctx.moveTo(sx + step * 0.34, rect.y + rect.height * 0.32);
          ctx.lineTo(sx + step * 0.5, rect.y);
          ctx.lineTo(sx + step * 0.66, rect.y + rect.height * 0.32);
        } else {
          ctx.moveTo(sx + step * 0.34, rect.y + rect.height * 0.68);
          ctx.lineTo(sx + step * 0.5, rect.y + rect.height);
          ctx.lineTo(sx + step * 0.66, rect.y + rect.height * 0.68);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = color;
      }
    }
  } else {
    const count = Math.max(1, Math.round(rect.height / toothSize));
    const step = rect.height / count;
    for (let i = 0; i < count; i++) {
      const sy = rect.y + i * step;
      ctx.beginPath();
      if (direction === 'left') {
        ctx.moveTo(rect.x + rect.width, sy);
        ctx.lineTo(rect.x, sy + step * 0.5);
        ctx.lineTo(rect.x + rect.width, sy + step);
      } else {
        ctx.moveTo(rect.x, sy);
        ctx.lineTo(rect.x + rect.width, sy + step * 0.5);
        ctx.lineTo(rect.x, sy + step);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

export class StaticPlatform {
  public readonly def: PlatformDef;

  constructor(def: PlatformDef) {
    this.def = def;
  }

  public getRect(): Rect {
    return {
      x: this.def.x,
      y: this.def.y,
      width: this.def.width,
      height: this.def.height,
    };
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const r = this.getRect();
    if (isBlockWorldActive()) {
      const isDeco = this.def.id.includes('deco') || this.def.id.includes('ceil') || this.def.id.includes('wall');
      drawGeometricBlock(ctx, r, isDeco ? 'purple' : 'platform', {
        seamless: this.def.seamless,
      });
      return;
    }
    if (this.def.seamless) {
      ctx.fillStyle = GAME_CONFIG.COLORS.SOLID;
      ctx.fillRect(r.x, r.y, r.width, r.height);
    } else {
      drawRoundedPlatform(ctx, r);
    }
  }
}

export class StaticSpike {
  public readonly def: StaticSpikeDef;

  constructor(def: StaticSpikeDef) {
    this.def = def;
  }

  public getHazardRect(): Rect {
    // Fair inset hitbox so brushing thin air near spike tips never feels cheap
    return insetRect(
      {
        x: this.def.x,
        y: this.def.y,
        width: this.def.width,
        height: this.def.height,
      },
      4,
      5
    );
  }

  public render(ctx: CanvasRenderingContext2D): void {
    drawSpikesRow(
      ctx,
      {
        x: this.def.x,
        y: this.def.y,
        width: this.def.width,
        height: this.def.height,
      },
      this.def.direction ?? 'up',
      GAME_CONFIG.COLORS.SOLID
    );
  }
}
