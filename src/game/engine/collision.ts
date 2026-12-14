import { Rect } from '../types';

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export function rectContainsPoint(rect: Rect, px: number, py: number): boolean {
  return px >= rect.x && px <= rect.x + rect.width && py >= rect.y && py <= rect.y + rect.height;
}

export function rectCenter(r: Rect): { x: number; y: number } {
  return {
    x: r.x + r.width * 0.5,
    y: r.y + r.height * 0.5,
  };
}

export function rectDistance(a: Rect, b: Rect): number {
  const ca = rectCenter(a);
  const cb = rectCenter(b);
  return Math.hypot(ca.x - cb.x, ca.y - cb.y);
}

/**
 * Slightly inset a hazard hitbox so edge grazing feels fair rather than frustrating.
 */
export function insetRect(r: Rect, insetX: number, insetY: number): Rect {
  const width = Math.max(2, r.width - insetX * 2);
  const height = Math.max(2, r.height - insetY * 2);
  return {
    x: r.x + (r.width - width) * 0.5,
    y: r.y + (r.height - height) * 0.5,
    width,
    height,
  };
}
