import type { CropRect } from '../types/project.ts';

/**
 * ZOOM IN TO FIT (cover): returns the largest CropRect inside [0..1] x [0..1]
 * matching targetAspect with ZERO empty margins around the image.
 */
export function fitCropRectToAspect(
  imgWidth: number,
  imgHeight: number,
  targetAspect: number,
  centerX = 0.5,
  centerY = 0.5
): CropRect {
  const safeImgW = Math.max(1, imgWidth);
  const safeImgH = Math.max(1, imgHeight);
  const imgAspect = safeImgW / safeImgH;
  const safeTarget = Math.max(0.05, targetAspect);

  let w = 1;
  let h = 1;
  if (safeTarget > imgAspect) {
    w = 1;
    h = imgAspect / safeTarget;
  } else {
    h = 1;
    w = safeTarget / imgAspect;
  }

  const left = Math.max(0, Math.min(1 - w, centerX - w / 2));
  const top = Math.max(0, Math.min(1 - h, centerY - h / 2));
  return { left, top, right: left + w, bottom: top + h };
}

/**
 * ZOOM OUT TO FIT (contain): returns a CropRect matching targetAspect that fits
 * 100% of the entire image inside the canvas frame (adding letterbox margins if needed).
 * Negative left/top or right/bottom > 1 represent dark canvas margins outside the image.
 */
export function containCropRectToAspect(
  imgWidth: number,
  imgHeight: number,
  targetAspect: number,
  centerX = 0.5,
  centerY = 0.5
): CropRect {
  const safeImgW = Math.max(1, imgWidth);
  const safeImgH = Math.max(1, imgHeight);
  const imgAspect = safeImgW / safeImgH;
  const safeTarget = Math.max(0.05, targetAspect);

  let w = 1;
  let h = 1;
  if (safeTarget > imgAspect) {
    // Canvas is wider than image: keep full image height, pad left & right
    h = 1;
    w = safeTarget / imgAspect;
  } else {
    // Canvas is taller than image: keep full image width, pad top & bottom
    w = 1;
    h = imgAspect / safeTarget;
  }

  const left = centerX - w / 2;
  const top = centerY - h / 2;
  return { left, top, right: left + w, bottom: top + h };
}

/**
 * Zooms the image inside the fixed canvas/grid frame around the current crop center.
 * factor > 1 zooms IN (smaller cropRect window).
 * factor < 1 zooms OUT (larger cropRect window, showing margins outside image).
 */
export function zoomCropRect(rect: CropRect, factor: number): CropRect {
  const safeFactor = Math.max(0.1, factor);
  const currW = Math.max(0.05, rect.right - rect.left);
  const currH = Math.max(0.05, rect.bottom - rect.top);
  const cx = (rect.left + rect.right) / 2;
  const cy = (rect.top + rect.bottom) / 2;

  // Clamp zoom span between 0.05 (20x / 2,000% zoom in) and 4.0 (0.25x zoom out with wide margins)
  const desiredW = currW / safeFactor;
  const scale = Math.max(0.05 / currW, Math.min(4.0 / currW, desiredW / currW));
  const nextW = currW * scale;
  const nextH = currH * scale;

  return {
    left: cx - nextW / 2,
    top: cy - nextH / 2,
    right: cx + nextW / 2,
    bottom: cy + nextH / 2
  };
}

/**
 * Zooms the background image inside the fixed paper canvas anchored at normalized
 * frame coordinates (normX, normY in [0..1]).
 */
export function zoomCropRectAtPoint(
  rect: CropRect,
  factor: number,
  normX: number,
  normY: number
): CropRect {
  const safeFactor = Math.max(0.1, factor);
  const currW = Math.max(0.05, rect.right - rect.left);
  const currH = Math.max(0.05, rect.bottom - rect.top);
  const anchorX = rect.left + normX * currW;
  const anchorY = rect.top + normY * currH;

  const desiredW = currW / safeFactor;
  const scale = Math.max(0.05 / currW, Math.min(4.0 / currW, desiredW / currW));
  const nextW = currW * scale;
  const nextH = currH * scale;

  return {
    left: anchorX - normX * nextW,
    top: anchorY - normY * nextH,
    right: anchorX + (1 - normX) * nextW,
    bottom: anchorY + (1 - normY) * nextH
  };
}

/**
 * Adjusts ONLY the background image framing (CropRect) when switching to a new
 * fixed paper canvas aspect ratio, preserving the user's zoom center and scale
 * while keeping the whole image visible if not already zoomed in.
 */
export function adaptCropRectToAspect(
  prevRect: CropRect,
  imgWidth: number,
  imgHeight: number,
  targetAspect: number
): CropRect {
  const safeImgW = Math.max(1, imgWidth);
  const safeImgH = Math.max(1, imgHeight);
  const imgAspect = safeImgW / safeImgH;
  const safeTarget = Math.max(0.05, targetAspect);

  const prevW = Math.max(0.05, prevRect.right - prevRect.left);
  const prevH = Math.max(0.05, prevRect.bottom - prevRect.top);
  const cx = (prevRect.left + prevRect.right) / 2;
  const cy = (prevRect.top + prevRect.bottom) / 2;

  // If the user hasn't zoomed in past contain/default, fit the full image centered
  // inside the newly selected fixed paper canvas (adding black margins where needed).
  if (prevW >= 0.99 && prevH >= 0.99) {
    return containCropRectToAspect(safeImgW, safeImgH, safeTarget, 0.5, 0.5);
  }

  // Otherwise preserve the user's focus point and effective magnification area
  const normRatio = imgAspect / safeTarget;
  const currArea = prevW * prevH;
  let nextW = Math.sqrt(currArea / normRatio);
  let nextH = nextW * normRatio;
  if (nextW > 4.0) {
    nextW = 4.0;
    nextH = nextW * normRatio;
  }
  if (nextW < 0.05) {
    nextW = 0.05;
    nextH = nextW * normRatio;
  }
  return {
    left: cx - nextW / 2,
    top: cy - nextH / 2,
    right: cx + nextW / 2,
    bottom: cy + nextH / 2
  };
}

/** Shared zoom clamp for Adjustments, Grid, Tools, and Export stages (10% to 2,000%). */
export function clampViewportScale(scale: number): number {
  return Math.max(0.1, Math.min(20, scale));
}

/**
 * Computes anchored viewport zoom around (relX, relY) relative to the stage center
 * so pinch/wheel zoom stays locked directly under the user's fingers or cursor.
 */
export function zoomViewportAtPoint(
  start: { scale: number; offsetX: number; offsetY: number },
  nextRawScale: number,
  relX: number,
  relY: number
): { scale: number; offsetX: number; offsetY: number } {
  const scale = clampViewportScale(nextRawScale);
  const ratio = scale / Math.max(0.01, start.scale);
  return {
    scale,
    offsetX: relX - (relX - start.offsetX) * ratio,
    offsetY: relY - (relY - start.offsetY) * ratio
  };
}

/**
 * Moves/pans the image inside the fixed canvas/grid frame by normalized crop delta.
 * Dragging the image RIGHT (dx > 0) shifts the crop window LEFT.
 */
export function panCropRect(rect: CropRect, dxFrac: number, dyFrac: number): CropRect {
  const w = Math.max(0.05, rect.right - rect.left);
  const h = Math.max(0.05, rect.bottom - rect.top);
  let nextLeft = rect.left - dxFrac * w;
  let nextTop = rect.top - dyFrac * h;

  // Keep at least 15% of the image visible inside the frame so it never gets lost off-screen
  const minVisible = 0.15;
  nextLeft = Math.max(-w + minVisible, Math.min(1 - minVisible, nextLeft));
  nextTop = Math.max(-h + minVisible, Math.min(1 - minVisible, nextTop));

  return {
    left: nextLeft,
    top: nextTop,
    right: nextLeft + w,
    bottom: nextTop + h
  };
}

/**
 * Resizes a CropRect while strictly keeping its pixel aspect ratio equal to targetAspect.
 * Allows expanding past [0..1] (zoom out with margins) as well as shrinking inside (zoom in).
 */
export function resizeCropRectLocked(
  startRect: CropRect,
  handle: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w',
  dx: number,
  dy: number,
  imgWidth: number,
  imgHeight: number,
  targetAspect: number,
  minSpan = 0.15,
  allowOutOfBounds = false
): CropRect {
  const imgAspect = Math.max(1, imgWidth) / Math.max(1, imgHeight);
  const normRatio = imgAspect / Math.max(0.05, targetAspect);

  const { left, top, right, bottom } = startRect;
  const startW = right - left;
  const startH = bottom - top;
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;

  const minBound = allowOutOfBounds ? -1.5 : 0;
  const maxBound = allowOutOfBounds ? 2.5 : 1;

  const clampSize = (desiredW: number, maxW: number, maxH: number) => {
    const minW = Math.max(minSpan, minSpan / normRatio);
    const capW = Math.min(maxW, maxH / normRatio, allowOutOfBounds ? 4.0 : 1.0);
    const w = Math.max(Math.min(minW, capW), Math.min(capW, desiredW));
    const h = w * normRatio;
    return { w, h };
  };

  if (handle === 'se') {
    const desiredW = Math.max(startW + dx, (startH + dy) / normRatio);
    const { w, h } = clampSize(desiredW, maxBound - left, maxBound - top);
    return { left, top, right: left + w, bottom: top + h };
  }
  if (handle === 'sw') {
    const desiredW = Math.max(startW - dx, (startH + dy) / normRatio);
    const { w, h } = clampSize(desiredW, right - minBound, maxBound - top);
    return { left: right - w, top, right, bottom: top + h };
  }
  if (handle === 'ne') {
    const desiredW = Math.max(startW + dx, (startH - dy) / normRatio);
    const { w, h } = clampSize(desiredW, maxBound - left, bottom - minBound);
    return { left, top: bottom - h, right: left + w, bottom };
  }
  if (handle === 'nw') {
    const desiredW = Math.max(startW - dx, (startH - dy) / normRatio);
    const { w, h } = clampSize(desiredW, right - minBound, bottom - minBound);
    return { left: right - w, top: bottom - h, right, bottom };
  }
  if (handle === 'e') {
    const { w, h } = clampSize(startW + dx, maxBound - left, maxBound - minBound);
    const nextTop = Math.max(minBound, Math.min(maxBound - h, cy - h / 2));
    return { left, top: nextTop, right: left + w, bottom: nextTop + h };
  }
  if (handle === 'w') {
    const { w, h } = clampSize(startW - dx, right - minBound, maxBound - minBound);
    const nextTop = Math.max(minBound, Math.min(maxBound - h, cy - h / 2));
    return { left: right - w, top: nextTop, right, bottom: nextTop + h };
  }
  if (handle === 's') {
    const desiredW = (startH + dy) / normRatio;
    const { w, h } = clampSize(desiredW, maxBound - minBound, maxBound - top);
    const nextLeft = Math.max(minBound, Math.min(maxBound - w, cx - w / 2));
    return { left: nextLeft, top, right: nextLeft + w, bottom: top + h };
  }
  const desiredW = (startH - dy) / normRatio;
  const { w, h } = clampSize(desiredW, maxBound - minBound, bottom - minBound);
  const nextLeft = Math.max(minBound, Math.min(maxBound - w, cx - w / 2));
  return { left: nextLeft, top: bottom - h, right: nextLeft + w, bottom };
}

/** Normalizes any angle delta in degrees to the shortest signed turn in [-180, 180]. */
export function normalizeAngleDeltaDeg(deltaDeg: number): number {
  let d = ((deltaDeg + 180) % 360 + 360) % 360 - 180;
  if (d === -180 && deltaDeg > 0) d = 180;
  return d;
}

/**
 * Splits a continuous angle (e.g., from a 2-finger twist gesture) into
 * quarterTurns (0..3) and fine rotationDeg (-45..45), with magnetic snap
 * to exact 90-degree multiples within snapToleranceDeg.
 */
export function decomposeTotalRotationDeg(
  totalDeg: number,
  snapToleranceDeg = 3
): { quarterTurns: number; rotationDeg: number } {
  const mod = ((totalDeg % 360) + 360) % 360;
  const nearestQuarter = Math.round(mod / 90);
  const nearestRight = nearestQuarter * 90;
  let fine = mod - nearestRight;
  if (Math.abs(fine) <= snapToleranceDeg) {
    fine = 0;
  }
  const quarterTurns = ((nearestQuarter % 4) + 4) % 4;
  const rotationDeg = Math.max(-45, Math.min(45, Math.round(fine)));
  return { quarterTurns, rotationDeg };
}
