import React, { useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { CanvasState, CropRect, PhysicalUnit, Project } from '../types/project';
import { INCH_PRESETS, ISO_PRESETS } from '../data/paperPresets';
import { AppTheme } from '../data/themes';
import { clampBorderMm, fromMm, toMm } from '../utils/units';
import { fitCropRectToAspect, resizeCropRectLocked } from '../utils/cropMath';
import { buildFilterCss } from '../utils/filterCss';
import { hexToRgb } from '../utils/colorMath';
import { GridOverlaySvg } from './GridOverlaySvg';
import { ColorPickerPopup } from './ColorPickerPopup';
import { NumericField } from './NumericField';

interface CanvasTabProps {
  project: Project;
  theme: AppTheme;
  onUpdateCanvas: (patch: Partial<CanvasState>) => void;
  onOpenColorIdentifier?: () => void;
}

type HandleType = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'move';

const UNIT_OPTIONS: PhysicalUnit[] = ['cm', 'mm', 'inch', 'px'];

/** Custom Flip Horizontal SVG matching user's reference image */
const FlipIcon: React.FC = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
    <line x1="12" y1="2.5" x2="12" y2="21.5" strokeLinecap="round" />
    <path d="M9 5.5H4.5V18.5H9" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M15 5.5H19.5V18.5H15" strokeDasharray="2.2 2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Custom 90° Diamond Rotate SVG matching user's reference image */
const RotateDiamondIcon: React.FC = () => (
  <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12.5 5.5A7.5 7.5 0 1 0 19 15" />
    <polyline points="10.2 3.2 12.8 5.5 10.2 7.8" />
    <rect x="11.2" y="9.2" width="7" height="7" rx="0.8" transform="rotate(45 14.7 12.7)" />
  </svg>
);

/** Custom Portrait ↔ Landscape Swap Icon matching user's reference image */
const OrientationSwapIcon: React.FC = () => (
  <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="4" width="6.5" height="10.5" rx="1" />
    <rect x="9.5" y="13.5" width="10.5" height="6.5" rx="1" />
    <path d="M14 5.5C17 5.5 18.5 7 18.5 10" />
    <polyline points="16.5 8.2 18.5 10.2 20.5 8.2" />
  </svg>
);

export const CanvasTab: React.FC<CanvasTabProps> = ({
  project,
  onUpdateCanvas,
  onOpenColorIdentifier
}) => {
  const { canvas, adjustments, grid } = project;
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ w: 380, h: 520 });
  const [openPopup, setOpenPopup] = useState<'none' | 'canvas' | 'border_unit' | 'border_color'>('none');
  const [customUnitOpen, setCustomUnitOpen] = useState(false);
  const [rotatingActive, setRotatingActive] = useState(false);

  // Unified synchronized viewport Zoom & Pan (moves reference image, grid, border & handles TOGETHER)
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const viewRef = useRef(view);
  viewRef.current = view;

  const dragRef = useRef<{
    handle: HandleType;
    startX: number;
    startY: number;
    startRect: CropRect;
    startViewX: number;
    startViewY: number;
    boxW: number;
    boxH: number;
  } | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{
    dist: number;
    midX: number;
    midY: number;
    startView: { scale: number; x: number; y: number };
  } | null>(null);

  React.useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setStageSize({ w: Math.max(200, r.width - 28), h: Math.max(220, r.height - 28) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rawImgW = project.imageWidth > 0 ? project.imageWidth : 736;
  const rawImgH = project.imageHeight > 0 ? project.imageHeight : 1308;
  const isQuarterTurned = canvas.quarterTurns % 2 === 1;
  const effImgW = isQuarterTurned ? rawImgH : rawImgW;
  const effImgH = isQuarterTurned ? rawImgW : rawImgH;
  const canvasAspect = canvas.widthMm / Math.max(1, canvas.heightMm);

  // Fit the complete Canvas (A4/A3/etc.) centered inside the stage preserving exact aspect ratio
  let sheetW = stageSize.w;
  let sheetH = sheetW / canvasAspect;
  if (sheetH > stageSize.h) {
    sheetH = stageSize.h;
    sheetW = sheetH * canvasAspect;
  }

  // Scaled sheet dimensions (true-vector zoom keeps grid lines & labels crisp at every zoom level!)
  const scaledW = sheetW * view.scale;
  const scaledH = sheetH * view.scale;

  // Border calculations for inner grid area
  const borderMm = clampBorderMm(
    canvas.borderValue,
    canvas.borderUnit,
    canvas.widthMm,
    canvas.heightMm
  );
  const innerWidthMm = Math.max(10, canvas.widthMm - 2 * borderMm);
  const innerHeightMm = Math.max(10, canvas.heightMm - 2 * borderMm);

  const crop = canvas.cropRect;
  const cropW = Math.max(0.05, crop.right - crop.left);
  const cropH = Math.max(0.05, crop.bottom - crop.top);

  const borderPxX = (borderMm / canvas.widthMm) * scaledW;
  const borderPxY = (borderMm / canvas.heightMm) * scaledH;

  const borderRgb = hexToRgb(canvas.borderColorHex ?? '#ffffff');
  const borderAlpha = canvas.borderOpacity ?? 0;
  const borderBg = `rgba(${borderRgb.r}, ${borderRgb.g}, ${borderRgb.b}, ${borderAlpha})`;

  // Zoom image + grid together strictly towards pointer / touch midpoint
  const zoomAtPoint = (
    baseView: { scale: number; x: number; y: number },
    rawNextScale: number,
    clientX: number,
    clientY: number
  ) => {
    const el = stageRef.current;
    const nextScale = Math.max(0.5, Math.min(20, rawNextScale));
    if (!el) return { ...baseView, scale: nextScale };
    const rect = el.getBoundingClientRect();
    const rx = clientX - (rect.left + rect.width / 2);
    const ry = clientY - (rect.top + rect.height / 2);
    const ratio = nextScale / Math.max(0.01, baseView.scale);
    return {
      scale: nextScale,
      x: rx - (rx - baseView.x) * ratio,
      y: ry - (ry - baseView.y) * ratio
    };
  };

  const resetView = () => setView({ scale: 1, x: 0, y: 0 });

  const zoomByFactorAtCenter = (factor: number) => {
    const el = stageRef.current;
    if (!el) {
      setView((v) => ({ ...v, scale: Math.max(0.5, Math.min(20, v.scale * factor)) }));
      return;
    }
    const rect = el.getBoundingClientRect();
    setView((v) => zoomAtPoint(v, v.scale * factor, rect.left + rect.width / 2, rect.top + rect.height / 2));
  };

  // Start either: 1-finger/mouse pan (image + grid together), 2-finger pinch zoom, or 8-handle crop resize
  const startHandleDrag = (handle: HandleType) => (e: React.PointerEvent) => {
    e.stopPropagation();
    setOpenPopup('none');
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

    if (handle === 'move') {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointersRef.current.size === 2) {
        const pts = Array.from(pointersRef.current.values());
        pinchRef.current = {
          dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
          midX: (pts[0].x + pts[1].x) / 2,
          midY: (pts[0].y + pts[1].y) / 2,
          startView: { ...viewRef.current }
        };
        dragRef.current = null;
        return;
      }
    }

    dragRef.current = {
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startRect: { ...canvas.cropRect },
      startViewX: viewRef.current.x,
      startViewY: viewRef.current.y,
      boxW: Math.max(1, scaledW - 2 * borderPxX),
      boxH: Math.max(1, scaledH - 2 * borderPxY)
    };
  };

  const onHandleMove = (e: React.PointerEvent) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointersRef.current.size === 2 && pinchRef.current) {
        const pts = Array.from(pointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        const p = pinchRef.current;
        const factor = dist / Math.max(1, p.dist);
        const zoomed = zoomAtPoint(p.startView, p.startView.scale * factor, p.midX, p.midY);
        setView({
          scale: zoomed.scale,
          x: zoomed.x + (midX - p.midX),
          y: zoomed.y + (midY - p.midY)
        });
        return;
      }
    }

    const d = dragRef.current;
    if (!d) return;

    if (d.handle === 'move') {
      // Pan the reference image AND grid overlay TOGETHER in lockstep
      setView((v) => ({
        ...v,
        x: d.startViewX + (e.clientX - d.startX),
        y: d.startViewY + (e.clientY - d.startY)
      }));
      return;
    }

    // Handle drag: adjust crop frame inside the image (preserves A4/A3 aspect ratio!)
    const dx = (e.clientX - d.startX) / d.boxW;
    const dy = (e.clientY - d.startY) / d.boxH;
    if (canvas.preset === 'FreeSize') {
      const next: CropRect = { ...d.startRect };
      const minSpan = 0.15;
      if (d.handle.includes('w')) next.left = Math.max(-1.5, Math.min(next.right - minSpan, d.startRect.left + dx));
      if (d.handle.includes('e')) next.right = Math.min(2.5, Math.max(next.left + minSpan, d.startRect.right + dx));
      if (d.handle.includes('n')) next.top = Math.max(-1.5, Math.min(next.bottom - minSpan, d.startRect.top + dy));
      if (d.handle.includes('s')) next.bottom = Math.min(2.5, Math.max(next.top + minSpan, d.startRect.bottom + dy));
      const nextW = Math.round(effImgW * (next.right - next.left));
      const nextH = Math.round(effImgH * (next.bottom - next.top));
      onUpdateCanvas({
        cropRect: next,
        widthMm: toMm(Math.max(10, nextW), 'px'),
        heightMm: toMm(Math.max(10, nextH), 'px')
      });
      return;
    }

    const targetAspect = canvas.widthMm / Math.max(1, canvas.heightMm);
    const locked = resizeCropRectLocked(
      d.startRect,
      d.handle,
      dx,
      dy,
      effImgW,
      effImgH,
      targetAspect,
      0.15,
      true
    );
    onUpdateCanvas({ cropRect: locked });
  };

  const endHandleDrag = (e?: React.PointerEvent) => {
    if (e) pointersRef.current.delete(e.pointerId);
    else pointersRef.current.clear();
    if (pointersRef.current.size < 2) pinchRef.current = null;
    if (pointersRef.current.size === 0) dragRef.current = null;
  };

  // Mouse-wheel zoom centered on exact pointer cursor position
  const handleWheel = (e: React.WheelEvent) => {
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setView((v) => zoomAtPoint(v, v.scale * factor, e.clientX, e.clientY));
  };

  // Double-tap toggles between 1x Fit and 2.5x zoom at tapped spot
  const handleStageDoubleClick = (e: React.MouseEvent) => {
    if (Math.abs(view.scale - 1) > 0.05 || Math.abs(view.x) > 4 || Math.abs(view.y) > 4) {
      resetView();
    } else {
      setView((v) => zoomAtPoint(v, 2.5, e.clientX, e.clientY));
    }
  };

  const activeCanvasUnit: PhysicalUnit = canvas.canvasUnit ?? 'cm';

  const applyPreset = (id: string, widthMm: number, heightMm: number, unit: PhysicalUnit) => {
    const w = canvas.orientation === 'portrait' ? Math.min(widthMm, heightMm) : Math.max(widthMm, heightMm);
    const h = canvas.orientation === 'portrait' ? Math.max(widthMm, heightMm) : Math.min(widthMm, heightMm);
    const cx = (canvas.cropRect.left + canvas.cropRect.right) / 2;
    const cy = (canvas.cropRect.top + canvas.cropRect.bottom) / 2;
    const nextCrop = fitCropRectToAspect(effImgW, effImgH, w / Math.max(1, h), cx, cy);
    onUpdateCanvas({ preset: id, widthMm: w, heightMm: h, canvasUnit: unit, cropRect: nextCrop });
    resetView();
  };

  const selectDefaultPreset = () => {
    onUpdateCanvas({
      preset: 'Default',
      canvasUnit: 'px',
      widthMm: toMm(effImgW, 'px'),
      heightMm: toMm(effImgH, 'px'),
      orientation: effImgH >= effImgW ? 'portrait' : 'landscape',
      cropRect: { left: 0, top: 0, right: 1, bottom: 1 }
    });
    resetView();
  };

  const selectFreeSizePreset = () => {
    onUpdateCanvas({
      preset: 'FreeSize',
      canvasUnit: 'px',
      widthMm: toMm(Math.max(1, Math.round(effImgW * cropW)), 'px'),
      heightMm: toMm(Math.max(1, Math.round(effImgH * cropH)), 'px')
    });
  };

  const updateCustomDimension = (axis: 'w' | 'h', rawValue: string) => {
    const num = Math.max(1, Number(rawValue) || 1);
    const mm = toMm(num, activeCanvasUnit);
    const nextW = axis === 'w' ? mm : canvas.widthMm;
    const nextH = axis === 'h' ? mm : canvas.heightMm;
    const nextCrop = fitCropRectToAspect(effImgW, effImgH, nextW / Math.max(1, nextH));
    onUpdateCanvas({
      preset: 'Custom',
      canvasUnit: activeCanvasUnit,
      widthMm: nextW,
      heightMm: nextH,
      cropRect: nextCrop
    });
  };

  const changeCustomUnit = (nextUnit: PhysicalUnit) => {
    onUpdateCanvas({ canvasUnit: nextUnit });
    setCustomUnitOpen(false);
  };

  const toggleOrientation = () => {
    const nextW = canvas.heightMm;
    const nextH = canvas.widthMm;
    const nextCrop =
      canvas.preset === 'FreeSize'
        ? canvas.cropRect
        : fitCropRectToAspect(effImgW, effImgH, nextW / Math.max(1, nextH));
    onUpdateCanvas({
      orientation: canvas.orientation === 'portrait' ? 'landscape' : 'portrait',
      widthMm: nextW,
      heightMm: nextH,
      cropRect: nextCrop
    });
  };

  const dispW = fromMm(canvas.widthMm, activeCanvasUnit);
  const dispH = fromMm(canvas.heightMm, activeCanvasUnit);
  const formatDim = (val: number) => (activeCanvasUnit === 'px' ? Math.round(val).toString() : val.toFixed(1));
  const subtitleText =
    activeCanvasUnit === 'px'
      ? `${dispW.toFixed(1)} x ${dispH.toFixed(1)} px`
      : `${dispW.toFixed(1)} x ${dispH.toFixed(1)} ${activeCanvasUnit}`;

  const filterCss = buildFilterCss(adjustments);
  const totalRotation = canvas.quarterTurns * 90 + canvas.rotationDeg;
  const flipScaleX = canvas.flipHorizontal ? -1 : 1;
  // Auto cover-scale so straightening never exposes empty triangles
  const fineRad = (Math.abs(canvas.rotationDeg) * Math.PI) / 180;
  const imgAspect = effImgW / Math.max(1, effImgH);
  const straightenScale = Math.cos(fineRad) + Math.sin(fineRad) * Math.max(imgAspect, 1 / imgAspect);

  return (
    <div className="editor-workspace">
      <div
        ref={stageRef}
        className="editor-stage-area"
        onPointerDown={startHandleDrag('move')}
        onPointerMove={onHandleMove}
        onPointerUp={endHandleDrag}
        onPointerCancel={endHandleDrag}
        onDoubleClick={handleStageDoubleClick}
        onWheel={handleWheel}
        onClick={() => {
          setOpenPopup('none');
          setCustomUnitOpen(false);
        }}
        style={{
          background: '#080F1C',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '14px 0',
          touchAction: 'none',
          cursor: view.scale > 1.01 ? 'grab' : 'default'
        }}
      >
        {/* Synchronized Zoom & Reset View Navigation Bar (top-right) */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            top: 10,
            right: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            padding: '3px 5px',
            borderRadius: 18,
            background: 'rgba(17, 28, 46, 0.92)',
            border: '1px solid #263449',
            boxShadow: '0 4px 14px rgba(0,0,0,0.38)',
            zIndex: 25
          }}
        >
          <button
            type="button"
            onClick={() => zoomByFactorAtCenter(1 / 1.25)}
            aria-label="Zoom out"
            title="Zoom out"
            style={{
              width: 26,
              height: 26,
              borderRadius: '50%',
              border: 'none',
              background: 'transparent',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <Minus size={14} />
          </button>

          <button
            type="button"
            onClick={resetView}
            title="Reset zoom to 100%"
            aria-label="Current zoom percentage — tap to reset view"
            style={{
              minWidth: 42,
              height: 24,
              borderRadius: 6,
              border: 'none',
              background: 'transparent',
              color: '#AAB5C5',
              fontSize: 11.5,
              fontWeight: 600,
              fontVariantNumeric: 'tabular-nums',
              cursor: 'pointer',
              padding: '0 2px'
            }}
          >
            {Math.round(view.scale * 100).toLocaleString()}%
          </button>

          <button
            type="button"
            onClick={() => zoomByFactorAtCenter(1.25)}
            aria-label="Zoom in"
            title="Zoom in"
            style={{
              width: 26,
              height: 26,
              borderRadius: '50%',
              border: 'none',
              background: 'transparent',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <Plus size={14} />
          </button>

          <div style={{ width: 1, height: 16, background: '#263449', margin: '0 2px' }} />

          <button
            type="button"
            onClick={resetView}
            aria-label="Reset View"
            title="Reset View"
            style={{
              height: 26,
              padding: '0 8px',
              borderRadius: 13,
              border: 'none',
              background:
                Math.abs(view.scale - 1) > 0.02 || Math.abs(view.x) > 2 || Math.abs(view.y) > 2
                  ? '#2583F5'
                  : 'transparent',
              color: '#FFFFFF',
              fontSize: 11,
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              cursor: 'pointer'
            }}
          >
            <RotateCcw size={12} />
            <span>Reset View</span>
          </button>
        </div>

        {/* Single Unified Zoom & Pan Container: moves image, grid, border & handles TOGETHER in lockstep */}
        <div
          style={{
            position: 'relative',
            width: scaledW,
            height: scaledH,
            flexShrink: 0,
            userSelect: 'none',
            boxSizing: 'border-box',
            borderStyle: borderMm > 0 ? 'solid' : 'none',
            borderWidth: `${borderPxY}px ${borderPxX}px`,
            borderColor: borderBg,
            transform: `translate(${view.x}px, ${view.y}px)`,
            willChange: 'transform',
            boxShadow: '0 6px 24px rgba(0, 0, 0, 0.55)'
          }}
        >
          {/* Layer 1: Solid black backing strictly inside crop area (for zoomed-out letterbox margins) */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: '#000000',
              zIndex: 1,
              pointerEvents: 'none'
            }}
          />

          {/* Layer 2: Full unclipped photo layer — bleeds smoothly outside crop box when cropped/framed */}
          <div
            style={{
              position: 'absolute',
              left: `${(-crop.left / cropW) * 100}%`,
              top: `${(-crop.top / cropH) * 100}%`,
              width: `${(1 / cropW) * 100}%`,
              height: `${(1 / cropH) * 100}%`,
              transform: `scaleX(${flipScaleX}) rotate(${totalRotation}deg) scale(${straightenScale.toFixed(4)})`,
              transformOrigin: 'center center',
              zIndex: 2,
              pointerEvents: 'none'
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
                display: 'block',
                filter: filterCss
              }}
            />
          </div>

          {/* Layer 3: 4-panel dimmed scrim outside crop frame (keeps inside bright & crisp!) */}
          <div style={{ position: 'absolute', left: -16000, right: -16000, top: -16000, height: 16000 - borderPxY, background: 'rgba(18, 22, 30, 0.58)', zIndex: 3, pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', left: -16000, right: -16000, bottom: -16000, height: 16000 - borderPxY, background: 'rgba(18, 22, 30, 0.58)', zIndex: 3, pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', left: -16000, top: -borderPxY, bottom: -borderPxY, width: 16000 - borderPxX, background: 'rgba(18, 22, 30, 0.58)', zIndex: 3, pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', right: -16000, top: -borderPxY, bottom: -borderPxY, width: 16000 - borderPxX, background: 'rgba(18, 22, 30, 0.58)', zIndex: 3, pointerEvents: 'none' }} />

          {/* Layer 4: True-vector Grid Overlay locked directly to the scaled photo & canvas */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              overflow: 'hidden',
              zIndex: 4,
              pointerEvents: 'none'
            }}
          >
            {grid.isCustomized ? (
              <GridOverlaySvg
                innerWidthMm={innerWidthMm}
                innerHeightMm={innerHeightMm}
                grid={grid}
                zoomScale={view.scale}
              />
            ) : (
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
              >
                <line x1="50" y1="0" x2="50" y2="100" stroke="rgba(255,255,255,0.45)" strokeWidth="0.9" vectorEffect="non-scaling-stroke" />
                <line x1="0" y1="33.333" x2="100" y2="33.333" stroke="rgba(255,255,255,0.45)" strokeWidth="0.9" vectorEffect="non-scaling-stroke" />
                <line x1="0" y1="66.666" x2="100" y2="66.666" stroke="rgba(255,255,255,0.45)" strokeWidth="0.9" vectorEffect="non-scaling-stroke" />
              </svg>
            )}
          </div>

          {/* 4 Thick White L-Shaped Corner Brackets */}
          {(
            [
              ['nw', { top: -borderPxY - 3, left: -borderPxX - 3, borderTop: '5px solid #fff', borderLeft: '5px solid #fff', cursor: 'nwse-resize' }],
              ['ne', { top: -borderPxY - 3, right: -borderPxX - 3, borderTop: '5px solid #fff', borderRight: '5px solid #fff', cursor: 'nesw-resize' }],
              ['sw', { bottom: -borderPxY - 3, left: -borderPxX - 3, borderBottom: '5px solid #fff', borderLeft: '5px solid #fff', cursor: 'nesw-resize' }],
              ['se', { bottom: -borderPxY - 3, right: -borderPxX - 3, borderBottom: '5px solid #fff', borderRight: '5px solid #fff', cursor: 'nwse-resize' }]
            ] as [HandleType, React.CSSProperties][]
          ).map(([id, style]) => (
            <div
              key={id}
              onPointerDown={startHandleDrag(id)}
              style={{ position: 'absolute', width: 24, height: 24, touchAction: 'none', zIndex: 10, ...style }}
            />
          ))}

          {/* 4 Thick White Midpoint Edge Bars */}
          {(
            [
              ['n', { top: -borderPxY - 3, left: '50%', transform: 'translateX(-50%)', width: 28, height: 5, cursor: 'ns-resize' }],
              ['s', { bottom: -borderPxY - 3, left: '50%', transform: 'translateX(-50%)', width: 28, height: 5, cursor: 'ns-resize' }],
              ['w', { left: -borderPxX - 3, top: '50%', transform: 'translateY(-50%)', width: 5, height: 28, cursor: 'ew-resize' }],
              ['e', { right: -borderPxX - 3, top: '50%', transform: 'translateY(-50%)', width: 5, height: 28, cursor: 'ew-resize' }]
            ] as [HandleType, React.CSSProperties][]
          ).map(([id, style]) => (
            <div
              key={id}
              onPointerDown={startHandleDrag(id)}
              style={{ position: 'absolute', background: '#ffffff', touchAction: 'none', zIndex: 10, ...style }}
            />
          ))}
        </div>
      </div>

      <div
        className="editor-panel-area"
        onClick={() => {
          setOpenPopup('none');
          setCustomUnitOpen(false);
        }}
        style={{
          background: '#111C2E',
          padding: '12px 10px 14px',
          gap: 12,
          color: '#FFFFFF',
          position: 'relative'
        }}
      >
        {/* Row 1: Flip | White-Thumb Rotation Slider | 90° Diamond Rotate */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '0 6px' }}>
          <button
            type="button"
            title="Horizontal Flip"
            aria-label="Horizontal Flip"
            onClick={(e) => {
              e.stopPropagation();
              onUpdateCanvas({ flipHorizontal: !canvas.flipHorizontal });
            }}
            style={{
              background: canvas.flipHorizontal ? 'rgba(255,255,255,0.16)' : 'transparent',
              border: 'none',
              borderRadius: 4,
              padding: 4,
              color: '#ffffff',
              cursor: 'pointer',
              display: 'flex'
            }}
          >
            <FlipIcon />
          </button>

          <div
            style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center', height: 28, overflow: 'visible' }}
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={() => onUpdateCanvas({ rotationDeg: 0 })}
          >
            {/* Muted base track */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                height: 4,
                borderRadius: 2,
                background: '#7b8591',
                pointerEvents: 'none'
              }}
            />
            {/* Active white center-zero bar + live angle label while dragging */}
            <div
              style={{
                position: 'absolute',
                left: 9,
                right: 9,
                height: 4,
                pointerEvents: 'none',
                overflow: 'visible'
              }}
            >
              {(() => {
                const pct = ((canvas.rotationDeg + 45) / 90) * 100;
                const leftPct = Math.min(pct, 50);
                const widthPct = Math.abs(pct - 50);
                return (
                  <>
                    <div
                      style={{
                        position: 'absolute',
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                        height: 4,
                        borderRadius: 2,
                        background: '#ffffff'
                      }}
                    />
                    {rotatingActive && (
                      <div
                        style={{
                          position: 'absolute',
                          left: `${pct}%`,
                          top: -22,
                          transform: 'translateX(-50%)',
                          color: '#ffffff',
                          fontSize: 12,
                          fontWeight: 500,
                          lineHeight: 1,
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {Math.round(canvas.rotationDeg)}°
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
            <input
              type="range"
              className="adj-center-slider"
              min={-45}
              max={45}
              step={1}
              value={canvas.rotationDeg}
              onPointerDown={() => setRotatingActive(true)}
              onPointerUp={() => setRotatingActive(false)}
              onPointerCancel={() => setRotatingActive(false)}
              onFocus={() => setRotatingActive(true)}
              onBlur={() => setRotatingActive(false)}
              onChange={(e) => {
                setRotatingActive(true);
                onUpdateCanvas({ rotationDeg: Number(e.target.value) });
              }}
              aria-label="Straighten rotation angle"
              style={{
                position: 'relative',
                width: '100%',
                margin: 0,
                WebkitAppearance: 'none',
                appearance: 'none',
                background: 'transparent',
                cursor: 'pointer',
                zIndex: 2
              }}
            />
          </div>

          <button
            type="button"
            title="Rotate 90°"
            aria-label="Rotate 90 degrees"
            onClick={(e) => {
              e.stopPropagation();
              const nextTurns = (canvas.quarterTurns + 1) % 4;
              const nextIsQuarter = nextTurns % 2 === 1;
              const nextEffW = nextIsQuarter ? rawImgH : rawImgW;
              const nextEffH = nextIsQuarter ? rawImgW : rawImgH;
              if (canvas.preset === 'Default') {
                onUpdateCanvas({
                  quarterTurns: nextTurns,
                  widthMm: toMm(nextEffW, 'px'),
                  heightMm: toMm(nextEffH, 'px'),
                  orientation: nextEffH >= nextEffW ? 'portrait' : 'landscape',
                  cropRect: { left: 0, top: 0, right: 1, bottom: 1 }
                });
              } else {
                const targetAspect = canvas.widthMm / Math.max(1, canvas.heightMm);
                onUpdateCanvas({
                  quarterTurns: nextTurns,
                  cropRect: fitCropRectToAspect(nextEffW, nextEffH, targetAspect)
                });
              }
            }}
            style={{
              background: 'transparent',
              border: 'none',
              padding: 4,
              color: '#ffffff',
              cursor: 'pointer',
              display: 'flex'
            }}
          >
            <RotateDiamondIcon />
          </button>
        </div>

        {/* Row 2: Unified Black Canvas Box + Unified Black Border Box */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.22fr 1fr', gap: 8, minWidth: 0 }}>
          {/* Canvas Group */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, position: 'relative', minWidth: 0 }}>
            <span style={{ fontSize: 11.5, fontWeight: 400, color: '#e6edf5', paddingLeft: 2 }}>
              Canvas
            </span>
            <div
              style={{
                display: 'flex',
                alignItems: 'stretch',
                height: 44,
                background: '#000000',
                border: '1px solid #6e7885',
                borderRadius: 5,
                overflow: 'hidden'
              }}
            >
              {/* Preset Dropdown trigger button */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCustomUnitOpen(false);
                  setOpenPopup((p) => (p === 'canvas' ? 'none' : 'canvas'));
                }}
                aria-label="Canvas paper size"
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: 'flex',
                  alignItems: 'stretch',
                  border: 'none',
                  background: '#000000',
                  padding: 0,
                  cursor: 'pointer',
                  textAlign: 'left'
                }}
              >
                <div
                  style={{
                    flex: 1,
                    minWidth: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    padding: '0 8px',
                    lineHeight: 1.2,
                    borderRight: '1px solid #5c6672',
                    overflow: 'hidden'
                  }}
                >
                  <span style={{ fontSize: 14, fontWeight: 500, color: '#ffffff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {canvas.preset}
                  </span>
                  <span style={{ fontSize: 10, color: '#d0d7df', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {subtitleText}
                  </span>
                </div>
                <div
                  style={{
                    width: 26,
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#ffffff',
                    fontSize: 10,
                    borderRight: '1px solid #5c6672'
                  }}
                >
                  ▼
                </div>
              </button>

              {/* Orientation Swap Segment */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleOrientation();
                }}
                title="Toggle Portrait / Landscape"
                aria-label="Swap orientation"
                style={{
                  width: 38,
                  flexShrink: 0,
                  border: 'none',
                  background: '#000000',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                <OrientationSwapIcon />
              </button>
            </div>

            {/* EXACT Blue Canvas Preset & Custom Size Popup (matching uploaded image 2) */}
            {openPopup === 'canvas' && (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setCustomUnitOpen(false);
                }}
                style={{
                  position: 'absolute',
                  bottom: 50,
                  left: 0,
                  width: 'min(320px, calc(100vw - 24px))',
                  maxHeight: 'min(380px, calc(100dvh - 180px))',
                  overflowY: 'auto',
                  background: '#2583F5',
                  borderRadius: 5,
                  boxShadow: '0 10px 30px rgba(0,0,0,0.48)',
                  zIndex: 80,
                  padding: '8px 6px 10px',
                  color: '#ffffff'
                }}
              >
                {/* Row 1: A0 A1 A2 A3 A4 A5 */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', marginBottom: 4 }}>
                  {ISO_PRESETS.map((p) => {
                    const active = canvas.preset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          applyPreset(p.id, p.widthMm, p.heightMm, p.displayUnit);
                          setOpenPopup('none');
                        }}
                        style={{
                          height: 40,
                          background: 'transparent',
                          color: '#ffffff',
                          border: active ? '1px solid rgba(255,255,255,0.85)' : '1px solid transparent',
                          fontSize: 13.5,
                          fontWeight: active ? 600 : 400,
                          cursor: 'pointer'
                        }}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>

                {/* Row 2: 9x12 inch | 11x14 inch | 14x17 inch */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 2 }}>
                  {INCH_PRESETS.slice(0, 3).map((p) => {
                    const active = canvas.preset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          applyPreset(p.id, p.widthMm, p.heightMm, p.displayUnit);
                          setOpenPopup('none');
                        }}
                        style={{
                          height: 42,
                          background: 'transparent',
                          color: '#ffffff',
                          border: active ? '1px solid rgba(255,255,255,0.85)' : '1px solid transparent',
                          fontSize: 13,
                          fontWeight: active ? 600 : 400,
                          cursor: 'pointer'
                        }}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>

                {/* Row 3: 18x24 inch | Default | FreeSize */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 8 }}>
                  {(() => {
                    const p = INCH_PRESETS[3];
                    const active = canvas.preset === p.id;
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          applyPreset(p.id, p.widthMm, p.heightMm, p.displayUnit);
                          setOpenPopup('none');
                        }}
                        style={{
                          height: 44,
                          background: 'transparent',
                          color: '#ffffff',
                          border: active ? '1px solid rgba(255,255,255,0.85)' : '1px solid transparent',
                          fontSize: 13,
                          fontWeight: active ? 600 : 400,
                          cursor: 'pointer'
                        }}
                      >
                        {p.label}
                      </button>
                    );
                  })()}

                  <button
                    type="button"
                    onClick={() => {
                      selectDefaultPreset();
                      setOpenPopup('none');
                    }}
                    style={{
                      height: 44,
                      background: 'transparent',
                      color: '#ffffff',
                      border: canvas.preset === 'Default' ? '1px solid rgba(255,255,255,0.85)' : '1px solid transparent',
                      fontSize: 13.5,
                      fontWeight: canvas.preset === 'Default' ? 600 : 400,
                      cursor: 'pointer'
                    }}
                  >
                    Default
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      selectFreeSizePreset();
                      setOpenPopup('none');
                    }}
                    style={{
                      height: 44,
                      background: 'transparent',
                      color: '#ffffff',
                      border: canvas.preset === 'FreeSize' ? '1px solid rgba(255,255,255,0.85)' : '1px solid transparent',
                      fontSize: 13.5,
                      fontWeight: canvas.preset === 'FreeSize' ? 600 : 400,
                      cursor: 'pointer'
                    }}
                  >
                    FreeSize
                  </button>
                </div>

                {/* Horizontal Divider */}
                <div style={{ height: 1, background: 'rgba(255,255,255,0.45)', margin: '0 4px 10px' }} />

                {/* Custom W x H + Unit section */}
                <div style={{ padding: '0 8px' }}>
                  <div style={{ fontSize: 13.5, color: '#ffffff', marginBottom: 6 }}>Custom</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <NumericField
                      value={Math.round(Number(formatDim(dispW)))}
                      min={1}
                      max={10000}
                      ariaLabel="Custom canvas width"
                      onChange={(val) => updateCustomDimension('w', String(val))}
                      style={{
                        width: 82,
                        borderBottom: '1.5px solid rgba(255,255,255,0.85)',
                        padding: '2px 0'
                      }}
                      inputStyle={{ textAlign: 'right' }}
                    />
                    <span style={{ fontSize: 13, color: '#ffffff' }}>x</span>
                    <NumericField
                      value={Math.round(Number(formatDim(dispH)))}
                      min={1}
                      max={10000}
                      ariaLabel="Custom canvas height"
                      onChange={(val) => updateCustomDimension('h', String(val))}
                      style={{
                        width: 82,
                        borderBottom: '1.5px solid rgba(255,255,255,0.85)',
                        padding: '2px 0'
                      }}
                      inputStyle={{ textAlign: 'right' }}
                    />

                    {/* Custom Unit selector */}
                    <div style={{ position: 'relative', flex: 1 }}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCustomUnitOpen((v) => !v);
                        }}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          background: 'transparent',
                          border: 'none',
                          color: '#ffffff',
                          fontSize: 13.5,
                          padding: '4px 2px',
                          cursor: 'pointer'
                        }}
                      >
                        <span>{activeCanvasUnit}</span>
                        <span style={{ fontSize: 10 }}>▼</span>
                      </button>

                      {customUnitOpen && (
                        <div
                          style={{
                            position: 'absolute',
                            bottom: 32,
                            right: 0,
                            minWidth: 82,
                            background: '#1e5eb8',
                            borderRadius: 4,
                            boxShadow: '0 6px 18px rgba(0,0,0,0.4)',
                            overflow: 'hidden',
                            zIndex: 70
                          }}
                        >
                          {UNIT_OPTIONS.map((u) => (
                            <button
                              key={u}
                              type="button"
                              onClick={() => changeCustomUnit(u)}
                              style={{
                                width: '100%',
                                textAlign: 'left',
                                padding: '8px 12px',
                                border: 'none',
                                background: activeCanvasUnit === u ? 'rgba(255,255,255,0.2)' : 'transparent',
                                color: '#ffffff',
                                fontSize: 13,
                                cursor: 'pointer'
                              }}
                            >
                              {u}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Border Group */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, position: 'relative', minWidth: 0 }}>
            <span style={{ fontSize: 11.5, fontWeight: 400, color: '#e6edf5', paddingLeft: 2 }}>
              Border
            </span>
            <div
              style={{
                display: 'flex',
                alignItems: 'stretch',
                height: 44,
                background: '#000000',
                border: '1px solid #6e7885',
                borderRadius: 5,
                overflow: 'hidden'
              }}
            >
              {/* Numeric Border Input */}
              <NumericField
                value={Math.round(canvas.borderValue)}
                min={0}
                max={200}
                ariaLabel="Border thickness"
                onChange={(val) => {
                  const shouldShow = val > 0 && (canvas.borderOpacity ?? 0) === 0;
                  onUpdateCanvas(shouldShow ? { borderValue: val, borderOpacity: 1 } : { borderValue: val });
                }}
                style={{
                  width: 42,
                  flexShrink: 0,
                  height: '100%',
                  borderRight: '1px solid #5c6672',
                  background: '#000000',
                  padding: '0 6px'
                }}
                inputStyle={{ textAlign: 'right', fontSize: 14 }}
              />

              {/* Border Unit Blue Popup Trigger */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCustomUnitOpen(false);
                  setOpenPopup((p) => (p === 'border_unit' ? 'none' : 'border_unit'));
                }}
                aria-label="Border unit"
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 6px',
                  border: 'none',
                  borderRight: '1px solid #5c6672',
                  background: '#000000',
                  color: '#ffffff',
                  cursor: 'pointer'
                }}
              >
                <span style={{ fontSize: 13 }}>{canvas.borderUnit}</span>
                <span style={{ fontSize: 9.5 }}>▼</span>
              </button>

              {/* Border Color Swatch with Checkerboard Transparency */}
              <button
                type="button"
                className="checkerboard-swatch"
                title="Border Color & Transparency"
                aria-label="Border color"
                onClick={(e) => {
                  e.stopPropagation();
                  setCustomUnitOpen(false);
                  setOpenPopup((p) => (p === 'border_color' ? 'none' : 'border_color'));
                }}
                style={{
                  width: 38,
                  flexShrink: 0,
                  border: 'none',
                  borderLeft: '1px solid #9aa4b0',
                  borderRadius: '0 4px 4px 0',
                  padding: 0,
                  cursor: 'pointer',
                  position: 'relative',
                  overflow: 'hidden'
                }}
              >
                <span style={{ position: 'absolute', inset: 0, background: borderBg }} />
              </button>
            </div>

            {/* EXACT Blue Border Unit Popup (matching uploaded image 1: cm, mm, inch, px) */}
            {openPopup === 'border_unit' && (
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  bottom: 50,
                  right: 36,
                  width: 112,
                  maxHeight: 'min(300px, calc(100dvh - 180px))',
                  overflowY: 'auto',
                  background: '#2583F5',
                  borderRadius: 6,
                  boxShadow: '0 8px 24px rgba(0,0,0,0.52)',
                  zIndex: 80,
                  padding: '4px 0'
                }}
              >
                {UNIT_OPTIONS.map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => {
                      onUpdateCanvas({ borderUnit: unit });
                      setOpenPopup('none');
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '11px 16px',
                      border: 'none',
                      background: canvas.borderUnit === unit ? 'rgba(255,255,255,0.18)' : 'transparent',
                      color: '#ffffff',
                      fontSize: 15,
                      cursor: 'pointer'
                    }}
                  >
                    {unit}
                  </button>
                ))}
              </div>
            )}

            {/* Exact Blue HSVA Color Picker Popup */}
            {openPopup === 'border_color' && (
              <ColorPickerPopup
                colorHex={canvas.borderColorHex ?? '#ffffff'}
                opacity={borderAlpha}
                onChangeColor={(hex, nextAlpha) =>
                  onUpdateCanvas({ borderColorHex: hex, borderOpacity: nextAlpha })
                }
                onRequestEyedropper={() => {
                  setOpenPopup('none');
                  onOpenColorIdentifier?.();
                }}
                style={{
                  bottom: 50,
                  right: 0,
                  width: 'min(268px, calc(100vw - 24px))',
                  maxHeight: 'min(420px, calc(100dvh - 170px))',
                  overflowY: 'auto',
                  zIndex: 80
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
