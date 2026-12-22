import React from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { CanvasState, Project } from '../types/project';
import { containCropRectToAspect, fitCropRectToAspect } from '../utils/cropMath';

interface FitFillControlsProps {
  project: Project;
  onUpdateCanvas: (patch: Partial<CanvasState>) => void;
  /** Optional callback to reset temporary viewport zoom/pan after applying Fit/Fill */
  onAfterApply?: () => void;
  style?: React.CSSProperties;
}

/**
 * Shared Fit (zoom out to fit full image inside grid) & Fill (zoom in to fill grid)
 * quick pills used identically across Canvas, Adjust, Grid, Tools, Export, Compare,
 * and Color Identifier modules.
 */
export const FitFillControls: React.FC<FitFillControlsProps> = ({
  project,
  onUpdateCanvas,
  onAfterApply,
  style
}) => {
  const { canvas } = project;
  const rawW = project.imageWidth > 0 ? project.imageWidth : 736;
  const rawH = project.imageHeight > 0 ? project.imageHeight : 1308;
  const isQuarter = canvas.quarterTurns % 2 === 1;
  const effW = isQuarter ? rawH : rawW;
  const effH = isQuarter ? rawW : rawH;
  const targetAspect = canvas.widthMm / Math.max(1, canvas.heightMm);

  const handleFitOut = (e: React.MouseEvent) => {
    e.stopPropagation();
    onUpdateCanvas({ cropRect: containCropRectToAspect(effW, effH, targetAspect) });
    onAfterApply?.();
  };

  const handleFillIn = (e: React.MouseEvent) => {
    e.stopPropagation();
    onUpdateCanvas({ cropRect: fitCropRectToAspect(effW, effH, targetAspect) });
    onAfterApply?.();
  };

  const btnStyle: React.CSSProperties = {
    height: 30,
    padding: '0 9px',
    borderRadius: 15,
    border: '1px solid #263449',
    background: 'rgba(17, 28, 46, 0.92)',
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: 500,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(0,0,0,0.35)'
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        zIndex: 25,
        ...style
      }}
    >
      <button
        type="button"
        onClick={handleFitOut}
        title="Zoom out to fit full image inside grid"
        aria-label="Zoom out to fit"
        style={btnStyle}
      >
        <Minimize2 size={13} color="#2583F5" />
        <span>Fit</span>
      </button>
      <button
        type="button"
        onClick={handleFillIn}
        title="Zoom in to fill grid edge-to-edge"
        aria-label="Zoom in to fill"
        style={btnStyle}
      >
        <Maximize2 size={13} color="#2583F5" />
        <span>Fill</span>
      </button>
    </div>
  );
};
