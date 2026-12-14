import { GAME_CONFIG } from './config';

export type ViewportLayoutMode = 'desktop' | 'mobile-portrait' | 'mobile-landscape';

export interface ViewportMetrics {
  mode: ViewportLayoutMode;
  cssWidth: number;
  cssHeight: number;
  /** Logical world width visible across the canvas */
  viewWidth: number;
  /** Core playable world height (canonical 540px across all levels) */
  viewHeight: number;
  /** Uniform pixel scale from logical world units to CSS pixels */
  scale: number;
  /** Horizontal CSS pixel offset (0 whenever full-bleed) */
  offsetX: number;
  /** Vertical CSS pixel offset where world y=0 starts */
  offsetY: number;
  /** Extra logical sky units visible above y=0 (e.g. tall mobile portrait) */
  topBleed: number;
  /** Extra logical ground/abyss units visible below y=540 */
  bottomBleed: number;
}

/**
 * Classifies the outer browser window into a distinct layout profile so PC/laptops
 * get a full-bleed widescreen canvas while mobile gets tailored portrait & landscape ratios.
 */
export function detectViewportLayoutMode(
  windowWidth: number,
  windowHeight: number,
  isTouchCapable: boolean
): ViewportLayoutMode {
  const w = Math.max(1, windowWidth);
  const h = Math.max(1, windowHeight);
  const isPortrait = h > w;
  const shortSide = Math.min(w, h);

  if (isPortrait && (w <= 768 || isTouchCapable)) {
    return 'mobile-portrait';
  }
  if (!isPortrait && (shortSide <= 520 || (isTouchCapable && w <= 960))) {
    return 'mobile-landscape';
  }
  return 'desktop';
}

/**
 * Computes crisp uniform scaling and logical viewport dimensions for a canvas container:
 * - Desktop / Laptop: Full-bleed edge-to-edge fill matching the screen's exact aspect ratio
 *   (16:9 -> 960x540, 16:10 -> 864x540, 3:2 -> 810x540, 21:9 -> 1280x540).
 * - Mobile Landscape: Full-bleed widescreen ratio (~18:9 to 21:9) maximizing vertical size.
 * - Mobile Portrait: Dedicated tighter ~10:9 (600x540) horizontal window for large readable
 *   characters & platforms with seamless sky above and extended ground/abyss below.
 */
export function computeCanvasViewport(
  cssWidth: number,
  cssHeight: number,
  mode: ViewportLayoutMode
): ViewportMetrics {
  const w = Math.max(240, cssWidth);
  const h = Math.max(180, cssHeight);
  const viewHeight = GAME_CONFIG.VIEW_HEIGHT; // 540
  const aspect = w / h;

  if (mode === 'mobile-portrait') {
    // Dedicated mobile portrait ratio (~10:9 to 5:4 playable core) so characters & traps
    // are ~60% larger than 16:9 while keeping generous horizontal sightlines (580-660px).
    const minPortraitWidth = 580;
    const maxPortraitWidth = 660;
    const naturalWidth = Math.round(viewHeight * aspect);
    const viewWidth = Math.max(minPortraitWidth, Math.min(maxPortraitWidth, naturalWidth));

    const scaleX = w / viewWidth;
    const scaleY = h / viewHeight;
    const scale = Math.min(scaleX, scaleY);

    const renderedW = viewWidth * scale;
    const renderedH = viewHeight * scale;
    const extraW = Math.max(0, w - renderedW);
    const extraH = Math.max(0, h - renderedH);

    // Position the core 0..540 band comfortably in the lower-middle zone right above the
    // docked thumb controls: ~72% seamless sky above, ~28% extended ground/abyss below.
    const offsetX = extraW * 0.5;
    const offsetY = extraH * 0.72;
    const topBleed = offsetY / scale;
    const bottomBleed = Math.max(0, h - (offsetY + renderedH)) / scale;

    return {
      mode,
      cssWidth: w,
      cssHeight: h,
      viewWidth,
      viewHeight,
      scale,
      offsetX,
      offsetY,
      topBleed,
      bottomBleed,
    };
  }

  if (mode === 'mobile-landscape') {
    // Dedicated mobile landscape widescreen fill: maximize vertical playfield height (540px)
    // and adapt width smoothly to 16:9 / 19.5:9 / 21:9 phone screens without letterbox bars.
    const minLandscapeWidth = 740;
    const maxLandscapeWidth = 1220;
    const naturalWidth = Math.round(viewHeight * aspect);
    const viewWidth = Math.max(minLandscapeWidth, Math.min(maxLandscapeWidth, naturalWidth));

    const scaleX = w / viewWidth;
    const scaleY = h / viewHeight;
    const scale = Math.min(scaleX, scaleY);

    const renderedW = viewWidth * scale;
    const renderedH = viewHeight * scale;
    const offsetX = (w - renderedW) * 0.5;
    const offsetY = (h - renderedH) * 0.65;
    const topBleed = offsetY / scale;
    const bottomBleed = Math.max(0, h - (offsetY + renderedH)) / scale;

    return {
      mode,
      cssWidth: w,
      cssHeight: h,
      viewWidth,
      viewHeight,
      scale,
      offsetX,
      offsetY,
      topBleed,
      bottomBleed,
    };
  }

  // Desktop / Laptop: Full-screen edge-to-edge fill adapting to any laptop/monitor aspect ratio
  const minDesktopWidth = 720;
  const maxDesktopWidth = 1360;
  const naturalWidth = Math.round(viewHeight * aspect);
  const viewWidth = Math.max(minDesktopWidth, Math.min(maxDesktopWidth, naturalWidth));

  const scaleX = w / viewWidth;
  const scaleY = h / viewHeight;
  const scale = Math.min(scaleX, scaleY);

  const renderedW = viewWidth * scale;
  const renderedH = viewHeight * scale;
  const offsetX = (w - renderedW) * 0.5;
  const offsetY = (h - renderedH) * 0.7;
  const topBleed = offsetY / scale;
  const bottomBleed = Math.max(0, h - (offsetY + renderedH)) / scale;

  return {
    mode,
    cssWidth: w,
    cssHeight: h,
    viewWidth,
    viewHeight,
    scale,
    offsetX,
    offsetY,
    topBleed,
    bottomBleed,
  };
}
