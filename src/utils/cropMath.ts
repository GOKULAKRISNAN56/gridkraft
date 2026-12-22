import type { CropRect } from '../types/project.ts';

/**
 * Returns the largest normalized CropRect inside [0..1] x [0..1]
 * matching targetAspect (width / height in display space).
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
 * Resizes a CropRect while strictly keeping its pixel aspect ratio equal to targetAspect.
 * Handles corner drags and edge drags cleanly, clamping inside [0..1] x [0..1].
 */
export function resizeCropRectLocked(
  startRect: CropRect,
  handle: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w',
  dx: number,
  dy: number,
  imgWidth: number,
  imgHeight: number,
  targetAspect: number,
  minSpan = 0.2
): CropRect {
  const imgAspect = Math.max(1, imgWidth) / Math.max(1, imgHeight);
  // In normalized coordinates: (w * imgAspect) / h = targetAspect  =>  h = (w * imgAspect) / targetAspect
  const normRatio = imgAspect / Math.max(0.05, targetAspect);

  let { left, top, right, bottom } = startRect;
  const startW = right - left;
  const startH = bottom - top;
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;

  const clampSize = (desiredW: number, maxW: number, maxH: number) => {
    const minW = Math.max(minSpan, minSpan / normRatio);
    const capW = Math.min(maxW, maxH / normRatio);
    const w = Math.max(Math.min(minW, capW), Math.min(capW, desiredW));
    const h = w * normRatio;
    return { w, h };
  };

  if (handle === 'se') {
    const desiredW = Math.max(startW + dx, (startH + dy) / normRatio);
    const { w, h } = clampSize(desiredW, 1 - left, 1 - top);
    return { left, top, right: left + w, bottom: top + h };
  }
  if (handle === 'sw') {
    const desiredW = Math.max(startW - dx, (startH + dy) / normRatio);
    const { w, h } = clampSize(desiredW, right, 1 - top);
    return { left: right - w, top, right, bottom: top + h };
  }
  if (handle === 'ne') {
    const desiredW = Math.max(startW + dx, (startH - dy) / normRatio);
    const { w, h } = clampSize(desiredW, 1 - left, bottom);
    return { left, top: bottom - h, right: left + w, bottom };
  }
  if (handle === 'nw') {
    const desiredW = Math.max(startW - dx, (startH - dy) / normRatio);
    const { w, h } = clampSize(desiredW, right, bottom);
    return { left: right - w, top: bottom - h, right, bottom };
  }
  if (handle === 'e') {
    const { w, h } = clampSize(startW + dx, 1 - left, 1);
    const nextTop = Math.max(0, Math.min(1 - h, cy - h / 2));
    return { left, top: nextTop, right: left + w, bottom: nextTop + h };
  }
  if (handle === 'w') {
    const { w, h } = clampSize(startW - dx, right, 1);
    const nextTop = Math.max(0, Math.min(1 - h, cy - h / 2));
    return { left: right - w, top: nextTop, right, bottom: nextTop + h };
  }
  if (handle === 's') {
    const desiredW = (startH + dy) / normRatio;
    const { w, h } = clampSize(desiredW, 1, 1 - top);
    const nextLeft = Math.max(0, Math.min(1 - w, cx - w / 2));
    return { left: nextLeft, top, right: nextLeft + w, bottom: top + h };
  }
  // 'n'
  const desiredW = (startH - dy) / normRatio;
  const { w, h } = clampSize(desiredW, 1, bottom);
  const nextLeft = Math.max(0, Math.min(1 - w, cx - w / 2));
  return { left: nextLeft, top: bottom - h, right: nextLeft + w, bottom };
}
