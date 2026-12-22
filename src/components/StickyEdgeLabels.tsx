import React, { useMemo } from 'react';
import { Project } from '../types/project';
import { clampBorderMm } from '../utils/units';
import {
  computeGridGeometry,
  formatColEdgeLabel,
  formatRowEdgeLabel
} from '../utils/gridMath';

interface StickyEdgeLabelsProps {
  project: Project;
  stageWidth: number;
  stageHeight: number;
  fitWidth: number;
  fitHeight: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  /** 'center' for ToolsTab, 'flex-end' for AdjustmentsTab / GridTab */
  verticalAlign?: 'center' | 'flex-end';
  quarterTurns?: number;
  masterOpacity?: number;
}

/**
 * Renders sticky viewport-pinned row & column edge labels whenever the zoomed/panned
 * image extends past any edge of the stage (matching reference screenshots for Tab 3 & Tab 4).
 */
export const StickyEdgeLabels: React.FC<StickyEdgeLabelsProps> = ({
  project,
  stageWidth,
  stageHeight,
  fitWidth,
  fitHeight,
  scale,
  offsetX,
  offsetY,
  verticalAlign = 'center',
  quarterTurns = 0,
  masterOpacity = 1
}) => {
  const { grid, canvas } = project;

  const data = useMemo(() => {
    if (
      !grid.visible ||
      masterOpacity <= 0.01 ||
      grid.labelMode !== 'edges_only' ||
      quarterTurns % 4 !== 0 ||
      scale <= 1.02
    ) {
      return null;
    }

    const borderMm = clampBorderMm(
      canvas.borderValue,
      canvas.borderUnit,
      canvas.widthMm,
      canvas.heightMm
    );
    const innerWidthMm = Math.max(10, canvas.widthMm - 2 * borderMm);
    const innerHeightMm = Math.max(10, canvas.heightMm - 2 * borderMm);
    const geom = computeGridGeometry(
      innerWidthMm,
      innerHeightMm,
      grid.boxWidth,
      grid.boxHeight,
      grid.unit,
      grid.labelFormat
    );

    const lblColor = grid.labelColorHex ?? grid.colorHex;
    const lblOpacity = (grid.labelOpacity ?? grid.opacity) * masterOpacity;
    if (lblOpacity <= 0.02) return null;

    // Match transformOrigin: 'center center' around base sheet position
    const baseLeft = (stageWidth - fitWidth) / 2;
    const baseTop = verticalAlign === 'flex-end' ? stageHeight - fitHeight : (stageHeight - fitHeight) / 2;
    const sheetW = fitWidth * scale;
    const sheetH = fitHeight * scale;
    const sheetLeft = baseLeft + fitWidth / 2 + offsetX - sheetW / 2;
    const sheetTop = baseTop + fitHeight / 2 + offsetY - sheetH / 2;

    const borderPxX = (borderMm / canvas.widthMm) * sheetW;
    const borderPxY = (borderMm / canvas.heightMm) * sheetH;
    const innerLeft = sheetLeft + borderPxX;
    const innerTop = sheetTop + borderPxY;
    const innerW = sheetW - 2 * borderPxX;
    const innerH = sheetH - 2 * borderPxY;
    const pxPerMmX = innerW / geom.innerWidthMm;
    const pxPerMmY = innerH / geom.innerHeightMm;

    // Match GridOverlaySvg exact scaled font size for seamless continuity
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
    const clampedFontMm = Math.max(2.2, Math.min(20, minBox * sizeFactor));
    const fontPx = Math.max(9, Math.min(22, clampedFontMm * Math.min(pxPerMmX, pxPerMmY)));

    const cols = Array.from({ length: geom.cols })
      .map((_, c) => {
        const cx = innerLeft + (c * geom.boxWidthMm + geom.boxWidthMm / 2) * pxPerMmX;
        return { key: c, x: cx, label: formatColEdgeLabel(c, grid.labelFormat) };
      })
      .filter((it) => it.x >= -10 && it.x <= stageWidth + 10);

    const rows = Array.from({ length: geom.rows })
      .map((_, r) => {
        const cy = innerTop + (r * geom.boxHeightMm + geom.boxHeightMm / 2) * pxPerMmY;
        return { key: r, y: cy, label: formatRowEdgeLabel(r, grid.labelFormat) };
      })
      .filter((it) => it.y >= -10 && it.y <= stageHeight + 10);

    return {
      cols,
      rows,
      showTop: innerTop < -1,
      showLeft: innerLeft < -1,
      showRight: innerLeft + innerW > stageWidth + 1,
      showBottom: innerTop + innerH > stageHeight + 1,
      color: lblColor,
      opacity: lblOpacity,
      fontPx
    };
  }, [grid, canvas, stageWidth, stageHeight, fitWidth, fitHeight, scale, offsetX, offsetY, verticalAlign, quarterTurns, masterOpacity]);

  if (!data) return null;

  const sideInset = Math.max(10, data.fontPx * 0.65);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        zIndex: 15,
        opacity: data.opacity
      }}
    >
      {data.showTop &&
        data.cols.map((it) => (
          <span
            key={`st-${it.key}`}
            style={{
              position: 'absolute',
              left: it.x,
              top: 4,
              transform: 'translateX(-50%)',
              color: data.color,
              fontSize: data.fontPx,
              fontWeight: 500,
              lineHeight: 1,
              fontFamily: 'system-ui, -apple-system, sans-serif'
            }}
          >
            {it.label}
          </span>
        ))}
      {data.showBottom &&
        data.cols.map((it) => (
          <span
            key={`sb-${it.key}`}
            style={{
              position: 'absolute',
              left: it.x,
              bottom: 4,
              transform: 'translateX(-50%)',
              color: data.color,
              fontSize: data.fontPx,
              fontWeight: 500,
              lineHeight: 1,
              fontFamily: 'system-ui, -apple-system, sans-serif'
            }}
          >
            {it.label}
          </span>
        ))}
      {data.showLeft &&
        data.rows.map((it) => (
          <span
            key={`sl-${it.key}`}
            style={{
              position: 'absolute',
              left: sideInset,
              top: it.y,
              transform: 'translate(-50%, -50%) rotate(90deg)',
              color: data.color,
              fontSize: data.fontPx,
              fontWeight: 500,
              lineHeight: 1,
              fontFamily: 'system-ui, -apple-system, sans-serif'
            }}
          >
            {it.label}
          </span>
        ))}
      {data.showRight &&
        data.rows.map((it) => (
          <span
            key={`sr-${it.key}`}
            style={{
              position: 'absolute',
              right: sideInset,
              top: it.y,
              transform: 'translate(50%, -50%) rotate(90deg)',
              color: data.color,
              fontSize: data.fontPx,
              fontWeight: 500,
              lineHeight: 1,
              fontFamily: 'system-ui, -apple-system, sans-serif'
            }}
          >
            {it.label}
          </span>
        ))}
    </div>
  );
};
