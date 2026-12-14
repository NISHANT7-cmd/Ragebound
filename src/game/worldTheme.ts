import { Rect } from './types';

export interface WorldVisualTheme {
  worldId: number;
  isBlockWorld: boolean;
  outerFrameBg: string;
  stageBg: string;
  stageBgBottom: string;
  solid: string;
  solidFillSecondary: string;
  highlight: string;
  accentPurple: string;
  danger: string;
  white: string;
  playerColor: string;
  playerOutline: string;
  dustColor: string;
}

export const WORLD_01_THEME: WorldVisualTheme = {
  worldId: 1,
  isBlockWorld: false,
  outerFrameBg: '#F2F2F0',
  stageBg: '#FAFAFA',
  stageBgBottom: '#FAFAFA',
  solid: '#0D0D0D',
  solidFillSecondary: '#1F1F1F',
  highlight: '#0D0D0D',
  accentPurple: '#404040',
  danger: '#E11D2E',
  white: '#FFFFFF',
  playerColor: '#0D0D0D',
  playerOutline: 'rgba(255,255,255,0)',
  dustColor: '#BDBDBD',
};

/**
 * World 02 — MUD BLOCK WORLD ("SOLID GROUND? THINK AGAIN.")
 * Warm parchment cream sky, earthy mud-brick blocks with mossy grass tops,
 * golden-amber moving/activated blocks, dark espresso outlines, and crisp black stick figure.
 */
export const WORLD_02_THEME: WorldVisualTheme = {
  worldId: 2,
  isBlockWorld: true,
  outerFrameBg: '#E6D6BC',
  stageBg: '#F7EEDB', // Warm cream parchment sky
  stageBgBottom: '#EDE0C7', // Soft earthy horizon warmth
  solid: '#7B441B', // Rich mud brown
  solidFillSecondary: '#5A2F11', // Deep earth shadow
  highlight: '#79AD20', // Lush mossy grass green
  accentPurple: '#C87D28', // Warm clay / ochre accent
  danger: '#D93B1C', // Vivid terracotta-crimson activated danger
  white: '#FFFDF7',
  playerColor: '#14110E', // Crisp bold black stick figure (matches theme sheet)
  playerOutline: 'rgba(255, 253, 247, 0.35)',
  dustColor: '#B57B44',
};

let currentTheme: WorldVisualTheme = WORLD_01_THEME;

export function setActiveWorldTheme(worldId: number): WorldVisualTheme {
  currentTheme = worldId === 2 ? WORLD_02_THEME : WORLD_01_THEME;
  return currentTheme;
}

export function getActiveWorldTheme(): WorldVisualTheme {
  return currentTheme;
}

export function isBlockWorldActive(): boolean {
  return currentTheme.isBlockWorld;
}

export type BlockStyleVariant = 'platform' | 'moving' | 'hazard' | 'purple' | 'teleport' | 'ghost';

/**
 * Deterministic lightweight hash for mud speckles, cracks, and grass tufts
 * so block textures never flicker across frames.
 */
function mudHash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Renders a hand-crafted World 02 Mud Block matching the Mud Block World theme sheet:
 * - 'platform': Rich earthy mud-brick block with pebble speckles, mortar seams & lush green mossy grass cap.
 * - 'moving': Warm ochre/amber clay mud cube with chiseled light bevel & speckles.
 * - 'purple': Heavy stacked dark-mud wall/ceiling blocks with mortar grid & optional hanging moss.
 * - 'teleport': Golden-amber glowing mud block (or crisp dashed cube outline in 'ghost' state).
 * - 'hazard': Cracked terracotta-amber mud crusher / ambush block with vivid crimson-orange danger rim.
 */
export function drawGeometricBlock(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  variant: BlockStyleVariant = 'platform',
  options?: { alpha?: number; flash?: number; pulse?: number; seamless?: boolean; grassy?: boolean }
): void {
  const { x, y, width: w, height: h } = rect;
  if (w <= 0 || h <= 0) return;

  const alpha = options?.alpha ?? 1;
  const flash = options?.flash ?? 0;
  const r = options?.seamless ? 0 : Math.min(4, w * 0.14, h * 0.18);

  // Ghost / phasing wireframe block (matches the dashed white cube in the theme sheet)
  if (variant === 'ghost') {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(247, 238, 219, 0.22)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#5A2F11';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(x + 1, y + 1, Math.max(0, w - 2), Math.max(0, h - 2));
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  let topColor = '#935424';
  let bottomColor = '#5E3010';
  let highlightColor = '#C98338';
  let outlineColor = '#3A1C08';
  let seamColor = 'rgba(46, 21, 6, 0.42)';
  let drawGrassCap = options?.grassy ?? variant === 'platform';

  if (variant === 'moving') {
    topColor = '#C98132';
    bottomColor = '#8E4E1B';
    highlightColor = '#E7AD52';
    outlineColor = '#462209';
    seamColor = 'rgba(66, 30, 8, 0.34)';
    drawGrassCap = false;
  } else if (variant === 'purple') {
    // Stacked mudstone wall / ceiling blocks
    topColor = '#78421B';
    bottomColor = '#4E270D';
    highlightColor = '#A5632D';
    outlineColor = '#321706';
    seamColor = 'rgba(38, 16, 4, 0.48)';
    drawGrassCap = false;
  } else if (variant === 'teleport') {
    topColor = '#D9942A';
    bottomColor = '#985519';
    highlightColor = '#F7C95B';
    outlineColor = '#4A2408';
    seamColor = 'rgba(72, 34, 8, 0.32)';
    drawGrassCap = false;
  } else if (variant === 'hazard') {
    topColor = '#BF4A1B';
    bottomColor = '#7A220B';
    highlightColor = '#F59E0B';
    outlineColor = '#421104';
    seamColor = 'rgba(66, 17, 4, 0.46)';
    drawGrassCap = false;
  }

  ctx.save();
  ctx.globalAlpha = alpha;

  // Soft warm earth drop shadow for tactile depth
  if (!options?.seamless) {
    ctx.fillStyle = 'rgba(58, 28, 8, 0.22)';
    ctx.beginPath();
    ctx.roundRect(x + 2.5, y + 3.5, w, h, r);
    ctx.fill();
  }

  // Earthy vertical mud gradient body
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, topColor);
  grad.addColorStop(1, bottomColor);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();

  // Clip interior details (brick seams, pebble grain, mud cracks) cleanly inside block
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, Math.max(0, w - 2), Math.max(0, h - 2), Math.max(0, r - 1));
  ctx.clip();

  // Subtle top bevel highlight (when not covered by mossy grass)
  if (!drawGrassCap) {
    ctx.fillStyle = highlightColor;
    ctx.globalAlpha = alpha * 0.45;
    ctx.fillRect(x + 2, y + 2, Math.max(0, w - 4), Math.min(5, h * 0.22));
    ctx.globalAlpha = alpha;
  }

  // Mud-brick tile seams for larger terrain blocks and walls
  const tileSize = 36;
  ctx.strokeStyle = seamColor;
  ctx.lineWidth = 1.4;
  if (h > tileSize * 1.1) {
    for (let gy = y + tileSize; gy < y + h - 4; gy += tileSize) {
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + w, gy);
      ctx.stroke();
    }
  }
  if (w > tileSize * 1.1) {
    const rows = Math.max(1, Math.ceil(h / tileSize));
    for (let row = 0; row < rows; row++) {
      const rowTop = y + row * tileSize;
      const rowBot = Math.min(y + h, rowTop + tileSize);
      const stagger = (row % 2) * (tileSize * 0.5);
      for (let gx = x + tileSize - stagger; gx < x + w - 4; gx += tileSize) {
        ctx.beginPath();
        ctx.moveTo(gx, rowTop);
        ctx.lineTo(gx, rowBot);
        ctx.stroke();
      }
    }
  }

  // Deterministic mud pebble speckles & warm dirt clods
  const seedBase = Math.round(x * 0.31 + y * 0.73);
  const speckCount = Math.min(28, Math.max(4, Math.floor((w * h) / 620)));
  for (let i = 0; i < speckCount; i++) {
    const rx = mudHash(seedBase + i * 3.1);
    const ry = mudHash(seedBase + i * 7.7 + 19);
    const sz = 2 + mudHash(seedBase + i * 11.3) * 3.2;
    const sx = x + 5 + rx * Math.max(2, w - 12);
    const sy = y + (drawGrassCap ? 10 : 5) + ry * Math.max(2, h - (drawGrassCap ? 16 : 10));
    ctx.fillStyle = i % 2 === 0 ? 'rgba(42, 18, 5, 0.34)' : 'rgba(222, 160, 74, 0.28)';
    ctx.fillRect(sx, sy, sz, sz * 0.85);
  }

  // Lush mossy green grass cap with hanging tufts on solid ground/platforms
  if (drawGrassCap && h >= 14) {
    const capH = Math.min(9, Math.max(6, h * 0.3));
    ctx.fillStyle = '#6A9D1A';
    ctx.fillRect(x, y, w, capH);

    // Bright sunlit grass rim along the very top
    ctx.fillStyle = '#92C92E';
    ctx.fillRect(x, y, w, Math.max(2.5, capH * 0.38));

    // Organic overhanging grass blades dripping over the mud edge
    ctx.fillStyle = '#5B8A14';
    const bladeStep = 12;
    for (let bx = x + 3; bx < x + w - 5; bx += bladeStep) {
      const hRand = 3 + mudHash(seedBase + bx * 0.17) * 5.5;
      const bw = 4 + mudHash(seedBase + bx * 0.29) * 3.5;
      ctx.beginPath();
      ctx.moveTo(bx, y + capH - 1);
      ctx.lineTo(bx + bw * 0.5, y + capH + hRand);
      ctx.lineTo(bx + bw, y + capH - 1);
      ctx.closePath();
      ctx.fill();
    }

    // Crisp dark soil shadow line right under grass overhang
    ctx.fillStyle = 'rgba(42, 18, 5, 0.32)';
    ctx.fillRect(x, y + capH, w, 2);
  }

  // Activated danger warning stripes/rim on mud crushers & ambush blocks
  if (variant === 'hazard') {
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 3, y + 3, Math.max(0, w - 6), Math.max(0, h - 6));
  }

  ctx.restore();

  // Crisp dark espresso ink outline framing the block (matching theme sheet's illustrated crispness)
  ctx.strokeStyle = variant === 'hazard' ? '#D93B1C' : outlineColor;
  ctx.lineWidth = variant === 'hazard' ? 2.4 : 2;
  ctx.beginPath();
  ctx.roundRect(x + 0.8, y + 0.8, Math.max(0, w - 1.6), Math.max(0, h - 1.6), r);
  ctx.stroke();

  // Optional activation / impact flash overlay
  if (flash > 0.01) {
    ctx.globalAlpha = Math.min(0.7, flash * 0.7) * alpha;
    ctx.fillStyle = variant === 'hazard' ? '#F59E0B' : '#FFF7E0';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  ctx.restore();
}
