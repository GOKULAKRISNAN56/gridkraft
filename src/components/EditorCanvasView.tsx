import React from 'react';
import { DrawingStroke, Project } from '../types/project';
import { clampBorderMm } from '../utils/units';
import { buildFilterCss } from '../utils/filterCss';
import { hexToRgb } from '../utils/colorMath';
import { GridOverlaySvg } from './GridOverlaySvg';
import { DrawingOverlayCanvas } from './DrawingOverlayCanvas';

function borderBgRgba(hex?: string, opacity?: number): string {
  const { r, g, b } = hexToRgb(hex ?? '#f9f9f9');
  const a = opacity ?? 1;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, a))})`;
}

interface EditorCanvasViewProps {
  project: Project;
  showGrid?: boolean;
  showBorderFrame?: boolean;
  masterGridOpacity?: number;
  maxWidth?: number;
  maxHeight?: number;
  /** Optional explicit rendered sheet dimensions for razor-sharp true-vector zoom */
  exactWidth?: number;
  exactHeight?: number;
  zoomScale?: number;
  activeStroke?: DrawingStroke | null;
  children?: React.ReactNode;
}

/**
 * Shared non-destructive renderer: draws paper sheet, border margin, cropped/flipped/rotated
 * reference image with live CSS color filters, crisp vector GridOverlaySvg, and drawing marks.
 */
export const EditorCanvasView: React.FC<EditorCanvasViewProps> = ({
  project,
  showGrid = true,
  showBorderFrame = true,
  masterGridOpacity = 1,
  maxWidth = 340,
  maxHeight = 520,
  exactWidth,
  exactHeight,
  zoomScale = 1,
  activeStroke = null,
  children
}) => {
  const { canvas, adjustments, grid } = project;
  const borderMm = clampBorderMm(
    canvas.borderValue,
    canvas.borderUnit,
    canvas.widthMm,
    canvas.heightMm
  );
  const innerWidthMm = Math.max(10, canvas.widthMm - 2 * borderMm);
  const innerHeightMm = Math.max(10, canvas.heightMm - 2 * borderMm);

  const aspect = canvas.widthMm / canvas.heightMm;
  let sheetW = maxWidth;
  let sheetH = sheetW / aspect;
  if (sheetH > maxHeight) {
    sheetH = maxHeight;
    sheetW = sheetH * aspect;
  }
  if (exactWidth && exactHeight) {
    sheetW = exactWidth;
    sheetH = exactHeight;
  }

  const borderPxX = (borderMm / canvas.widthMm) * sheetW;
  const borderPxY = (borderMm / canvas.heightMm) * sheetH;

  // Map normalized cropRect to positioned inner image
  const cropW = Math.max(0.08, canvas.cropRect.right - canvas.cropRect.left);
  const cropH = Math.max(0.08, canvas.cropRect.bottom - canvas.cropRect.top);

  const filterCss = buildFilterCss(adjustments);
  const totalRotation = canvas.quarterTurns * 90 + canvas.rotationDeg;
  const flipScaleX = canvas.flipHorizontal ? -1 : 1;
  const fineRad = (Math.abs(canvas.rotationDeg) * Math.PI) / 180;
  const straightenScale = Math.cos(fineRad) + Math.sin(fineRad) * Math.max(aspect, 1 / aspect);

  return (
    <div
      style={{
        position: 'relative',
        width: sheetW,
        height: sheetH,
        background: showBorderFrame
          ? borderBgRgba(canvas.borderColorHex, canvas.borderOpacity)
          : 'transparent',
        boxShadow: showBorderFrame ? '0 3px 14px rgba(0,0,0,0.18)' : 'none',
        padding: `${borderPxY}px ${borderPxX}px`,
        flexShrink: 0,
        userSelect: 'none'
      }}
    >
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
          background: '#000000',
          boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.85)'
        }}
      >
        {/* Non-destructive cropped + transformed + filtered image */}
        <div
          style={{
            position: 'absolute',
            left: `${(-canvas.cropRect.left / cropW) * 100}%`,
            top: `${(-canvas.cropRect.top / cropH) * 100}%`,
            width: `${(1 / cropW) * 100}%`,
            height: `${(1 / cropH) * 100}%`,
            transform: `scaleX(${flipScaleX}) rotate(${totalRotation}deg) scale(${straightenScale.toFixed(4)})`,
            transformOrigin: 'center center'
          }}
        >
          <img
            src={project.sourceDataUrl}
            alt={project.title}
            draggable={false}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: filterCss,
              display: 'block'
            }}
          />
        </div>

        {/* Crisp vector grid overlay */}
        {showGrid && (
          <GridOverlaySvg
            innerWidthMm={innerWidthMm}
            innerHeightMm={innerHeightMm}
            grid={grid}
            masterOpacity={masterGridOpacity}
            zoomScale={zoomScale}
          />
        )}

        {/* Touch drawing & marking layer (isolated so eraser never affects photo or grid) */}
        <DrawingOverlayCanvas
          strokes={project.drawing?.strokes ?? []}
          activeStroke={activeStroke}
          width={Math.max(1, sheetW - 2 * borderPxX)}
          height={Math.max(1, sheetH - 2 * borderPxY)}
        />

        {/* Optional Crop Handles / Interactive overlays */}
        {children}
      </div>
    </div>
  );
};
