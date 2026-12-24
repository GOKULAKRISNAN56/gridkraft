import React, { useMemo } from 'react';
import { GridState } from '../types/project';
import {
  computeGridGeometry,
  formatColEdgeLabel,
  formatRowEdgeLabel
} from '../utils/gridMath';
import { hexToRgb } from '../utils/colorMath';

interface GridOverlaySvgProps {
  innerWidthMm: number;
  innerHeightMm: number;
  grid: GridState;
  masterOpacity?: number;
  zoomScale?: number;
}

export const GridOverlaySvg: React.FC<GridOverlaySvgProps> = ({
  innerWidthMm,
  innerHeightMm,
  grid,
  masterOpacity = 1,
  zoomScale = 1
}) => {
  const geometry = useMemo(
    () =>
      computeGridGeometry(
        innerWidthMm,
        innerHeightMm,
        grid.boxWidth,
        grid.boxHeight,
        grid.unit,
        grid.labelFormat
      ),
    [innerWidthMm, innerHeightMm, grid.boxWidth, grid.boxHeight, grid.unit, grid.labelFormat]
  );

  if (!grid.visible || masterOpacity <= 0.01) return null;

  const lineOpacity = grid.opacity * masterOpacity;
  const diagColor = grid.diagonalColorHex ?? grid.colorHex;
  const diagOpacity = (grid.diagonalOpacity ?? grid.opacity) * masterOpacity;
  const lblColor = grid.labelColorHex ?? grid.colorHex;
  const lblOpacity = (grid.labelOpacity ?? grid.opacity) * masterOpacity;

  if (lineOpacity <= 0.01 && diagOpacity <= 0.01 && lblOpacity <= 0.01) return null;

  const isPointMode = grid.lineStyle === 'point';

  const minBox = Math.min(geometry.boxWidthMm, geometry.boxHeightMm);
  // Crisp thin stroke even when zoomed in (matches native vector hairlines in reference image)
  const strokePx = Math.max(0.35, Math.min(grid.lineWidthPx, grid.lineWidthPx));
  const dotStrokePx = Math.max(1.8, Math.min(8, strokePx * 2.1));
  const dashScale = Math.max(1, Math.sqrt(zoomScale));
  const dashArray =
    grid.lineStyle === 'dashed'
      ? `${(Math.max(1.4, minBox * 0.14) / dashScale).toFixed(2)} ${(Math.max(0.9, minBox * 0.1) / dashScale).toFixed(2)}`
      : undefined;

  const lineCap = 'butt';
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
  const rgb = hexToRgb(lblColor);
  const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  const haloColor = lum > 0.55 ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.65)';

  return (
    <svg
      viewBox={`0 0 ${geometry.innerWidthMm} ${geometry.innerHeightMm}`}
      preserveAspectRatio="none"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        pointerEvents: 'none'
      }}
    >
      {/* Diagonal cross lines drawn across full cell dimensions and clipped to paper edge
          so partial boxes (e.g. 11th column / bottom row) keep exact true diagonal angle.
          Hidden in Point mode (intersection dots only). */}
      {!isPointMode && grid.showDiagonals && diagOpacity > 0.01 &&
        geometry.cells.map((cell) => (
          <g key={`d-${cell.row}-${cell.col}`} opacity={diagOpacity}>
            <line
              x1={cell.xMm}
              y1={cell.yMm}
              x2={cell.xMm + geometry.boxWidthMm}
              y2={cell.yMm + geometry.boxHeightMm}
              stroke={diagColor}
              strokeWidth={strokePx}
              strokeDasharray={dashArray}
              strokeLinecap={lineCap}
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1={cell.xMm + geometry.boxWidthMm}
              y1={cell.yMm}
              x2={cell.xMm}
              y2={cell.yMm + geometry.boxHeightMm}
              stroke={diagColor}
              strokeWidth={strokePx}
              strokeDasharray={dashArray}
              strokeLinecap={lineCap}
              vectorEffect="non-scaling-stroke"
            />
          </g>
        ))}

      {/* Point mode: crisp single round dots at interior grid intersections only */}
      {isPointMode && lineOpacity > 0.01 && (
        <g opacity={lineOpacity}>
          {Array.from({ length: Math.max(0, geometry.cols - 1) }).map((_, ci) => {
            const c = ci + 1;
            const x = c * geometry.boxWidthMm;
            if (x >= geometry.innerWidthMm - 0.01) return null;
            return Array.from({ length: Math.max(0, geometry.rows - 1) }).map((__, ri) => {
              const r = ri + 1;
              const y = r * geometry.boxHeightMm;
              if (y >= geometry.innerHeightMm - 0.01) return null;
              return (
                <line
                  key={`pt-${c}-${r}`}
                  x1={x}
                  y1={y}
                  x2={x}
                  y2={y}
                  stroke={grid.colorHex}
                  strokeWidth={dotStrokePx}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              );
            });
          })}
        </g>
      )}

      {/* Solid / Dash mode: interior vertical & horizontal grid lines only */}
      {!isPointMode && lineOpacity > 0.01 && (
        <g opacity={lineOpacity}>
          {Array.from({ length: Math.max(0, geometry.cols - 1) }).map((_, i) => {
            const c = i + 1;
            const x = c * geometry.boxWidthMm;
            if (x >= geometry.innerWidthMm - 0.01) return null;
            return (
              <line
                key={`v-${c}`}
                x1={x}
                y1={0}
                x2={x}
                y2={geometry.innerHeightMm}
                stroke={grid.colorHex}
                strokeWidth={strokePx}
                strokeDasharray={dashArray}
                strokeLinecap={lineCap}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}

          {Array.from({ length: Math.max(0, geometry.rows - 1) }).map((_, i) => {
            const r = i + 1;
            const y = r * geometry.boxHeightMm;
            if (y >= geometry.innerHeightMm - 0.01) return null;
            return (
              <line
                key={`h-${r}`}
                x1={0}
                y1={y}
                x2={geometry.innerWidthMm}
                y2={y}
                stroke={grid.colorHex}
                strokeWidth={strokePx}
                strokeDasharray={dashArray}
                strokeLinecap={lineCap}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}

          {/* Outer Grid / Frame Border (crisp white) */}
          {(grid.showFrameBorder ?? true) && (
            <rect
              x={0}
              y={0}
              width={geometry.innerWidthMm}
              height={geometry.innerHeightMm}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={strokePx * 1.4}
              strokeDasharray={dashArray}
              vectorEffect="non-scaling-stroke"
            />
          )}
        </g>
      )}

      {/* Coordinate labels (independent color/opacity) */}
      {grid.labelMode === 'edges_only' && lblOpacity > 0.01 && (
        <g opacity={lblOpacity}>
          {/* Top & Bottom column edge labels centered on FULL box width, clipped at paper edge */}
          {Array.from({ length: geometry.cols }).map((_, c) => {
            const cx = c * geometry.boxWidthMm + geometry.boxWidthMm / 2;
            const label = formatColEdgeLabel(c, grid.labelFormat);
            return (
              <g key={`ec-${c}`}>
                <text
                  x={cx}
                  y={clampedFontMm * 0.96}
                  textAnchor="middle"
                  fill={lblColor}
                  fontSize={clampedFontMm}
                  fontWeight={500}
                  fontFamily="system-ui, -apple-system, sans-serif"
                >
                  {label}
                </text>
                <text
                  x={cx}
                  y={geometry.innerHeightMm - clampedFontMm * 0.25}
                  textAnchor="middle"
                  fill={lblColor}
                  fontSize={clampedFontMm}
                  fontWeight={500}
                  fontFamily="system-ui, -apple-system, sans-serif"
                >
                  {label}
                </text>
              </g>
            );
          })}

          {/* Left & Right row edge labels rotated 90° flush inside the vertical border, centered on FULL box height */}
          {Array.from({ length: geometry.rows }).map((_, r) => {
            const cy = r * geometry.boxHeightMm + geometry.boxHeightMm / 2;
            const label = formatRowEdgeLabel(r, grid.labelFormat);
            const leftX = clampedFontMm * 0.56;
            const rightX = geometry.innerWidthMm - clampedFontMm * 0.56;
            return (
              <g key={`er-${r}`}>
                <text
                  x={leftX}
                  y={cy}
                  textAnchor="middle"
                  dominantBaseline="central"
                  transform={`rotate(90 ${leftX} ${cy})`}
                  fill={lblColor}
                  fontSize={clampedFontMm}
                  fontWeight={500}
                  fontFamily="system-ui, -apple-system, sans-serif"
                >
                  {label}
                </text>
                <text
                  x={rightX}
                  y={cy}
                  textAnchor="middle"
                  dominantBaseline="central"
                  transform={`rotate(90 ${rightX} ${cy})`}
                  fill={lblColor}
                  fontSize={clampedFontMm}
                  fontWeight={500}
                  fontFamily="system-ui, -apple-system, sans-serif"
                >
                  {label}
                </text>
              </g>
            );
          })}
        </g>
      )}

      {grid.labelMode === 'all_boxes' && lblOpacity > 0.01 &&
        geometry.cells.map((cell) => {
          if (cell.wMm < clampedFontMm * 0.9 || cell.hMm < clampedFontMm * 0.9) {
            return null;
          }
          return (
            <text
              key={`l-${cell.row}-${cell.col}`}
              x={cell.xMm + clampedFontMm * 0.35}
              y={cell.yMm + clampedFontMm * 1.15}
              fill={lblColor}
              stroke={haloColor}
              strokeWidth={clampedFontMm * 0.14}
              paintOrder="stroke"
              fontSize={clampedFontMm}
              fontWeight={600}
              opacity={lblOpacity}
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              {cell.label}
            </text>
          );
        })}
    </svg>
  );
};
