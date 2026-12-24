import { Project } from '../types/project';
import { clampBorderMm } from './units';
import { buildFilterCss } from './filterCss';
import {
  computeGridGeometry,
  formatColEdgeLabel,
  formatRowEdgeLabel
} from './gridMath';
import { hexToRgb } from './colorMath';

function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

/**
 * Renders the full non-destructive project (border, crop, flip, rotation,
 * filters, grid lines, diagonals, and labels) to a high-resolution image Blob.
 */
export async function renderProjectToDataUrl(
  project: Project,
  format: 'image/png' | 'image/jpeg' = 'image/png',
  maxEdgePx = 2200,
  exactWidth?: number,
  exactHeight?: number
): Promise<string> {
  const { canvas: c, adjustments, grid } = project;
  const aspect = c.widthMm / c.heightMm;
  const outW =
    exactWidth && exactWidth > 0
      ? Math.round(exactWidth)
      : aspect >= 1
        ? maxEdgePx
        : Math.round(maxEdgePx * aspect);
  const outH =
    exactHeight && exactHeight > 0
      ? Math.round(exactHeight)
      : aspect >= 1
        ? Math.round(maxEdgePx / aspect)
        : maxEdgePx;

  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const borderMm = clampBorderMm(c.borderValue, c.borderUnit, c.widthMm, c.heightMm);
  const innerWidthMm = Math.max(10, c.widthMm - 2 * borderMm);
  const innerHeightMm = Math.max(10, c.heightMm - 2 * borderMm);

  const bx = (borderMm / c.widthMm) * outW;
  const by = (borderMm / c.heightMm) * outH;
  const innerW = outW - 2 * bx;
  const innerH = outH - 2 * by;

  // Fill background / border
  if (format === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);
  }
  ctx.fillStyle = hexToRgba(c.borderColorHex ?? '#ffffff', c.borderOpacity ?? 1);
  ctx.fillRect(0, 0, outW, outH);

  // Draw cropped + transformed + adjusted image inside inner drawable area
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to decode source image'));
    el.src = project.sourceDataUrl;
  });

  ctx.save();
  ctx.beginPath();
  ctx.rect(bx, by, innerW, innerH);
  ctx.clip();

  // Solid matte behind image so zoom-out margins match CanvasTab/EditorCanvasView identically
  ctx.fillStyle = '#000000';
  ctx.fillRect(bx, by, innerW, innerH);

  ctx.filter = buildFilterCss(adjustments);
  const cropW = Math.max(0.05, c.cropRect.right - c.cropRect.left);
  const cropH = Math.max(0.05, c.cropRect.bottom - c.cropRect.top);
  const drawW = innerW / cropW;
  const drawH = innerH / cropH;
  const dx = bx + (-c.cropRect.left / cropW) * innerW;
  const dy = by + (-c.cropRect.top / cropH) * innerH;

  const isQuarter = c.quarterTurns % 2 === 1;
  const effW = isQuarter ? img.height : img.width;
  const effH = isQuarter ? img.width : img.height;
  const imgAspect = effW / Math.max(1, effH);
  const dstAspect = drawW / Math.max(1, drawH);
  const fineRad = (Math.abs(c.rotationDeg) * Math.PI) / 180;
  const straightenScale = Math.cos(fineRad) + Math.sin(fineRad) * Math.max(dstAspect, 1 / dstAspect);

  // Match CSS objectFit: 'cover' inside the transformed wrapper rect
  let coverW = drawW;
  let coverH = drawH;
  if (imgAspect > dstAspect) {
    coverW = drawH * imgAspect;
  } else {
    coverH = drawW / imgAspect;
  }

  ctx.translate(dx + drawW / 2, dy + drawH / 2);
  ctx.scale(c.flipHorizontal ? -1 : 1, 1);
  ctx.rotate(((c.quarterTurns * 90 + c.rotationDeg) * Math.PI) / 180);
  ctx.scale(straightenScale, straightenScale);
  if (isQuarter) {
    ctx.drawImage(img, -coverH / 2, -coverW / 2, coverH, coverW);
  } else {
    ctx.drawImage(img, -coverW / 2, -coverH / 2, coverW, coverH);
  }
  ctx.restore();

  // Draw grid overlay
  if (grid.visible) {
    const geom = computeGridGeometry(
      innerWidthMm,
      innerHeightMm,
      grid.boxWidth,
      grid.boxHeight,
      grid.unit,
      grid.labelFormat
    );
    const sx = innerW / geom.innerWidthMm;
    const sy = innerH / geom.innerHeightMm;
    const strokeScale = Math.max(1, outW / 400);
    const lineW = Math.max(1, grid.lineWidthPx * strokeScale);

    const lineOpacity = grid.opacity;
    const diagColor = grid.diagonalColorHex ?? grid.colorHex;
    const diagOpacity = grid.diagonalOpacity ?? grid.opacity;
    const lblColor = grid.labelColorHex ?? grid.colorHex;
    const lblOpacity = grid.labelOpacity ?? grid.opacity;

    ctx.save();
    ctx.beginPath();
    ctx.rect(bx, by, innerW, innerH);
    ctx.clip();
    ctx.lineWidth = lineW;

    const isPointMode = grid.lineStyle === 'point';

    if (grid.lineStyle === 'dashed') {
      ctx.setLineDash([lineW * 6, lineW * 4]);
    }

    if (!isPointMode && grid.showDiagonals && diagOpacity > 0.01) {
      ctx.save();
      ctx.strokeStyle = diagColor;
      ctx.globalAlpha = diagOpacity;
      ctx.lineWidth = lineW;
      // Draw across full unclipped box size; ctx.clip() cleanly cuts partial edge cells
      const fullW = geom.boxWidthMm * sx;
      const fullH = geom.boxHeightMm * sy;
      for (const cell of geom.cells) {
        const cx = bx + cell.xMm * sx;
        const cy = by + cell.yMm * sy;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + fullW, cy + fullH);
        ctx.moveTo(cx + fullW, cy);
        ctx.lineTo(cx, cy + fullH);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (isPointMode && lineOpacity > 0.01) {
      // Single round dots at interior grid intersections only
      ctx.save();
      ctx.fillStyle = grid.colorHex;
      ctx.globalAlpha = lineOpacity;
      const dotR = Math.max(1.5, lineW * 1.15);
      for (let col = 1; col < geom.cols; col++) {
        const xMm = col * geom.boxWidthMm;
        if (xMm >= geom.innerWidthMm - 0.01) continue;
        const x = bx + xMm * sx;
        for (let row = 1; row < geom.rows; row++) {
          const yMm = row * geom.boxHeightMm;
          if (yMm >= geom.innerHeightMm - 0.01) continue;
          const y = by + yMm * sy;
          ctx.beginPath();
          ctx.arc(x, y, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    } else if (lineOpacity > 0.01) {
      ctx.save();
      ctx.strokeStyle = grid.colorHex;
      ctx.globalAlpha = lineOpacity;
      // Interior lines only (no overlapping colored line along outer image edge)
      for (let col = 1; col < geom.cols; col++) {
        const xMm = col * geom.boxWidthMm;
        if (xMm >= geom.innerWidthMm - 0.01) continue;
        const x = bx + xMm * sx;
        ctx.beginPath();
        ctx.moveTo(x, by);
        ctx.lineTo(x, by + innerH);
        ctx.stroke();
      }
      for (let row = 1; row < geom.rows; row++) {
        const yMm = row * geom.boxHeightMm;
        if (yMm >= geom.innerHeightMm - 0.01) continue;
        const y = by + yMm * sy;
        ctx.beginPath();
        ctx.moveTo(bx, y);
        ctx.lineTo(bx + innerW, y);
        ctx.stroke();
      }
      // Outer Grid / Frame Border (crisp white, matches GridOverlaySvg)
      if (grid.showFrameBorder ?? true) {
        const borderW = lineW * 1.4;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = borderW;
        ctx.strokeRect(
          bx + borderW / 2,
          by + borderW / 2,
          Math.max(1, innerW - borderW),
          Math.max(1, innerH - borderW)
        );
      }
      ctx.restore();
    }

    ctx.setLineDash([]);
    if (grid.labelMode !== 'off' && lblOpacity > 0.01) {
      const minBox = Math.min(geom.boxWidthMm, geom.boxHeightMm);
      const sizeFactor =
        grid.labelSize === 'smaller'
          ? 0.09
          : grid.labelSize === 'small'
            ? 0.12
            : grid.labelSize === 'large'
              ? 0.19
              : grid.labelSize === 'larger'
                ? 0.23
                : 0.15;
      const fontPx = Math.max(8, minBox * sizeFactor * sx);
      const rgb = hexToRgb(lblColor);
      const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;

      ctx.globalAlpha = lblOpacity;
      ctx.font = `600 ${fontPx}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = lblColor;
      ctx.strokeStyle = lum > 0.55 ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.65)';
      ctx.lineWidth = Math.max(1, fontPx * 0.14);

      if (grid.labelMode === 'edges_only') {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        for (let col = 0; col < geom.cols; col++) {
          const cx = bx + (col * geom.boxWidthMm + geom.boxWidthMm / 2) * sx;
          const lbl = formatColEdgeLabel(col, grid.labelFormat);
          ctx.fillText(lbl, cx, by + fontPx * 1.05);
          ctx.fillText(lbl, cx, by + innerH - fontPx * 0.25);
        }
        ctx.textBaseline = 'middle';
        for (let row = 0; row < geom.rows; row++) {
          const cy = by + (row * geom.boxHeightMm + geom.boxHeightMm / 2) * sy;
          const lbl = formatRowEdgeLabel(row, grid.labelFormat);
          const leftX = bx + fontPx * 0.92;
          const rightX = bx + innerW - fontPx * 0.92;

          ctx.save();
          ctx.translate(leftX, cy);
          ctx.rotate(Math.PI / 2);
          ctx.fillText(lbl, 0, 0);
          ctx.restore();

          ctx.save();
          ctx.translate(rightX, cy);
          ctx.rotate(Math.PI / 2);
          ctx.fillText(lbl, 0, 0);
          ctx.restore();
        }
      } else {
        ctx.textAlign = 'left';
        for (const cell of geom.cells) {
          const lx = bx + cell.xMm * sx + fontPx * 0.3;
          const ly = by + cell.yMm * sy + fontPx * 1.1;
          ctx.strokeText(cell.label, lx, ly);
          ctx.fillText(cell.label, lx, ly);
        }
      }
    }
    ctx.restore();
  }

  // Draw touch annotation/marking strokes on an isolated scratch layer (preserves eraser behavior)
  const strokes = project.drawing?.strokes ?? [];
  if (strokes.length > 0) {
    const scratch = document.createElement('canvas');
    scratch.width = Math.max(1, Math.round(innerW));
    scratch.height = Math.max(1, Math.round(innerH));
    const sctx = scratch.getContext('2d');
    if (sctx) {
      const strokeScale = Math.max(1, Math.min(innerW, innerH) / 340);
      for (const stroke of strokes) {
        if (stroke.points.length === 0) continue;
        sctx.save();
        sctx.lineCap = 'round';
        sctx.lineJoin = 'round';
        sctx.lineWidth = Math.max(1, stroke.widthPx * strokeScale);
        if (stroke.tool === 'eraser') {
          sctx.globalCompositeOperation = 'destination-out';
          sctx.strokeStyle = 'rgba(0,0,0,1)';
          sctx.fillStyle = 'rgba(0,0,0,1)';
        } else {
          sctx.globalCompositeOperation = 'source-over';
          sctx.strokeStyle = stroke.color;
          sctx.fillStyle = stroke.color;
        }
        if (stroke.points.length === 1) {
          const pt = stroke.points[0];
          sctx.beginPath();
          sctx.arc(pt.x * scratch.width, pt.y * scratch.height, Math.max(1, (stroke.widthPx * strokeScale) / 2), 0, Math.PI * 2);
          sctx.fill();
        } else {
          sctx.beginPath();
          sctx.moveTo(stroke.points[0].x * scratch.width, stroke.points[0].y * scratch.height);
          for (let i = 1; i < stroke.points.length; i++) {
            sctx.lineTo(stroke.points[i].x * scratch.width, stroke.points[i].y * scratch.height);
          }
          sctx.stroke();
        }
        sctx.restore();
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx, by, innerW, innerH);
      ctx.clip();
      ctx.drawImage(scratch, bx, by, innerW, innerH);
      ctx.restore();
    }
  }

  return out.toDataURL(format, 0.92);
}
