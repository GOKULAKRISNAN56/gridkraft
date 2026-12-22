import React, { useRef, useState } from 'react';
import { CanvasState, CropRect, PhysicalUnit, Project } from '../types/project';
import { INCH_PRESETS, ISO_PRESETS } from '../data/paperPresets';
import { AppTheme } from '../data/themes';
import { clampBorderMm, fromMm, toMm } from '../utils/units';
import {
  adaptCropRectToAspect,
  containCropRectToAspect,
  panCropRect,
  resizeCropRectLocked,
  zoomCropRectAtPoint
} from '../utils/cropMath';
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
  const [isInteracting, setIsInteracting] = useState(false);
  const [isSnapping, setIsSnapping] = useState(false);
  const [dragBox, setDragBox] = useState<{ startRect: CropRect; previewRect: CropRect } | null>(null);
  const dragBoxRef = useRef<{ startRect: CropRect; previewRect: CropRect } | null>(null);
  const snapTimerRef = useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current);
    };
  }, []);

  const triggerSnap = () => {
    if (snapTimerRef.current !== null) window.clearTimeout(snapTimerRef.current);
    setIsSnapping(true);
    snapTimerRef.current = window.setTimeout(() => {
      setIsSnapping(false);
      snapTimerRef.current = null;
    }, 260);
  };

  // Pointer / pinch tracking (moves & zooms ONLY the background image behind the fixed paper canvas)
  const dragRef = useRef<{
    handle: HandleType | 'pan_img';
    startX: number;
    startY: number;
    startRect: CropRect;
    innerW: number;
    innerH: number;
  } | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{
    dist: number;
    midX: number;
    midY: number;
    startRect: CropRect;
  } | null>(null);
  const cropRectRef = useRef<CropRect>(canvas.cropRect);
  cropRectRef.current = canvas.cropRect;

  React.useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setStageSize({ w: Math.max(200, r.width - 36), h: Math.max(220, r.height - 28) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rawImgW = project.imageWidth > 0 ? project.imageWidth : 736;
  const rawImgH = project.imageHeight > 0 ? project.imageHeight : 1308;
  const isQuarterTurned = canvas.quarterTurns % 2 === 1;
  const effImgW = isQuarterTurned ? rawImgH : rawImgW;
  const effImgH = isQuarterTurned ? rawImgW : rawImgH;

  // FIXED centered paper canvas frame sized strictly to the selected paper preset aspect ratio
  const paperAspect = canvas.widthMm / Math.max(1, canvas.heightMm);
  let sheetW = stageSize.w;
  let sheetH = sheetW / paperAspect;
  if (sheetH > stageSize.h) {
    sheetH = stageSize.h;
    sheetW = sheetH * paperAspect;
  }

  // Border calculations inside the fixed paper canvas
  const borderMm = clampBorderMm(
    canvas.borderValue,
    canvas.borderUnit,
    canvas.widthMm,
    canvas.heightMm
  );
  const innerWidthMm = Math.max(10, canvas.widthMm - 2 * borderMm);
  const innerHeightMm = Math.max(10, canvas.heightMm - 2 * borderMm);

  const borderPxX = (borderMm / Math.max(1, canvas.widthMm)) * sheetW;
  const borderPxY = (borderMm / Math.max(1, canvas.heightMm)) * sheetH;
  const innerW = Math.max(1, sheetW - 2 * borderPxX);
  const innerH = Math.max(1, sheetH - 2 * borderPxY);

  // While dragging a white handle, keep background photo stationary at startRect
  // and visibly shrink/expand the white crop frame over it; on release, smoothly
  // refit the selected crop to fill the fixed centered paper canvas (matching reference video!).
  const activeBaseCrop = dragBox ? dragBox.startRect : canvas.cropRect;
  const cropW = Math.max(0.05, activeBaseCrop.right - activeBaseCrop.left);
  const cropH = Math.max(0.05, activeBaseCrop.bottom - activeBaseCrop.top);
  const photoLeft = (-activeBaseCrop.left / cropW) * innerW;
  const photoTop = (-activeBaseCrop.top / cropH) * innerH;
  const photoW = (1 / cropW) * innerW;
  const photoH = (1 / cropH) * innerH;
  const photoAspect = photoW / Math.max(1, photoH);

  // Frame box offset inside the fixed paper inner area (0,0,innerW,innerH when idle)
  const frameInnerLeft = dragBox ? ((dragBox.previewRect.left - activeBaseCrop.left) / cropW) * innerW : 0;
  const frameInnerTop = dragBox ? ((dragBox.previewRect.top - activeBaseCrop.top) / cropH) * innerH : 0;
  const frameInnerW = dragBox ? ((dragBox.previewRect.right - dragBox.previewRect.left) / cropW) * innerW : innerW;
  const frameInnerH = dragBox ? ((dragBox.previewRect.bottom - dragBox.previewRect.top) / cropH) * innerH : innerH;
  const crop = canvas.cropRect;

  const snapTransition = isSnapping
    ? 'left 240ms cubic-bezier(0.22, 1, 0.36, 1), top 240ms cubic-bezier(0.22, 1, 0.36, 1), width 240ms cubic-bezier(0.22, 1, 0.36, 1), height 240ms cubic-bezier(0.22, 1, 0.36, 1)'
    : 'none';

  const borderRgb = hexToRgb(canvas.borderColorHex ?? '#ffffff');
  const borderAlpha = canvas.borderOpacity ?? 0;
  const borderBg = `rgba(${borderRgb.r}, ${borderRgb.g}, ${borderRgb.b}, ${borderAlpha})`;

  // Convert a client point into normalized [0..1] coordinates inside the fixed inner paper box
  const clientToInnerNorm = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return { nx: 0.5, ny: 0.5 };
    const rect = el.getBoundingClientRect();
    const innerLeft = rect.left + (rect.width - innerW) / 2;
    const innerTop = rect.top + (rect.height - innerH) / 2;
    return {
      nx: (clientX - innerLeft) / Math.max(1, innerW),
      ny: (clientY - innerTop) / Math.max(1, innerH)
    };
  };

  // Interactions (paper canvas ALWAYS stays fixed & centered for selected paper sizes):
  // - 8 white handles: adjust background image scale/crop behind the fixed paper frame (allows black margins!)
  // - 1-finger drag inside/outside frame: pan ONLY the background image behind the fixed paper frame & grid
  // - 2-finger pinch / mouse wheel: zoom ONLY the background image IN (up to 2,000%) or OUT (black margins)
  const startHandleDrag = (handle: HandleType) => (e: React.PointerEvent) => {
    e.stopPropagation();
    setOpenPopup('none');
    setIsSnapping(false);
    setIsInteracting(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

    if (handle === 'move') {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointersRef.current.size === 2) {
        const pts = Array.from(pointersRef.current.values());
        pinchRef.current = {
          dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
          midX: (pts[0].x + pts[1].x) / 2,
          midY: (pts[0].y + pts[1].y) / 2,
          startRect: { ...cropRectRef.current }
        };
        dragRef.current = null;
        dragBoxRef.current = null;
        setDragBox(null);
        return;
      }
    }

    const startRect = { ...cropRectRef.current };
    dragRef.current = {
      handle: handle === 'move' ? 'pan_img' : handle,
      startX: e.clientX,
      startY: e.clientY,
      startRect,
      innerW,
      innerH
    };
    if (handle !== 'move') {
      const box = { startRect, previewRect: startRect };
      dragBoxRef.current = box;
      setDragBox(box);
    }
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
        const { nx, ny } = clientToInnerNorm(p.midX, p.midY);
        const zoomed = zoomCropRectAtPoint(p.startRect, factor, nx, ny);
        const dxFrac = (midX - p.midX) / Math.max(1, innerW);
        const dyFrac = (midY - p.midY) / Math.max(1, innerH);
        onUpdateCanvas({ cropRect: panCropRect(zoomed, dxFrac, dyFrac) });
        return;
      }
    }

    const d = dragRef.current;
    if (!d) return;

    if (d.handle === 'pan_img' || d.handle === 'move') {
      const dxFrac = (e.clientX - d.startX) / Math.max(1, d.innerW);
      const dyFrac = (e.clientY - d.startY) / Math.max(1, d.innerH);
      onUpdateCanvas({ cropRect: panCropRect(d.startRect, dxFrac, dyFrac) });
      return;
    }

    // Handle drag normalized to the background image size so dragging feels 1:1 under the finger
    const startW = Math.max(0.05, d.startRect.right - d.startRect.left);
    const startH = Math.max(0.05, d.startRect.bottom - d.startRect.top);
    const imgPxW = Math.max(1, d.innerW / startW);
    const imgPxH = Math.max(1, d.innerH / startH);
    const dx = (e.clientX - d.startX) / imgPxW;
    const dy = (e.clientY - d.startY) / imgPxH;
    const minSpan = 0.05;

    if (canvas.preset === 'FreeSize') {
      const next: CropRect = { ...d.startRect };
      if (d.handle.includes('w')) next.left = Math.max(-1.5, Math.min(next.right - minSpan, d.startRect.left + dx));
      if (d.handle.includes('e')) next.right = Math.min(2.5, Math.max(next.left + minSpan, d.startRect.right + dx));
      if (d.handle.includes('n')) next.top = Math.max(-1.5, Math.min(next.bottom - minSpan, d.startRect.top + dy));
      if (d.handle.includes('s')) next.bottom = Math.min(2.5, Math.max(next.top + minSpan, d.startRect.bottom + dy));
      const box = { startRect: d.startRect, previewRect: next };
      dragBoxRef.current = box;
      setDragBox(box);
      return;
    }

    // Fixed paper size (Default, A0-A5, inch presets, Custom): keep paper aspect locked &
    // visually shrink/expand the white crop frame over the stationary photo while dragging.
    const locked = resizeCropRectLocked(
      d.startRect,
      d.handle,
      dx,
      dy,
      effImgW,
      effImgH,
      paperAspect,
      minSpan,
      true
    );
    const box = { startRect: d.startRect, previewRect: locked };
    dragBoxRef.current = box;
    setDragBox(box);
  };

  const endHandleDrag = (e?: React.PointerEvent) => {
    if (e) pointersRef.current.delete(e.pointerId);
    else pointersRef.current.clear();

    if (dragBoxRef.current) {
      const committed = dragBoxRef.current.previewRect;
      dragBoxRef.current = null;
      setDragBox(null);
      triggerSnap();
      if (canvas.preset === 'FreeSize') {
        const nextW = Math.round(effImgW * (committed.right - committed.left));
        const nextH = Math.round(effImgH * (committed.bottom - committed.top));
        onUpdateCanvas({
          cropRect: committed,
          widthMm: toMm(Math.max(1, nextW), 'px'),
          heightMm: toMm(Math.max(1, nextH), 'px')
        });
      } else {
        onUpdateCanvas({ cropRect: committed });
      }
    }

    if (pointersRef.current.size < 2) pinchRef.current = null;
    if (pointersRef.current.size === 0) {
      dragRef.current = null;
      setIsInteracting(false);
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const { nx, ny } = clientToInnerNorm(e.clientX, e.clientY);
    onUpdateCanvas({ cropRect: zoomCropRectAtPoint(cropRectRef.current, factor, nx, ny) });
  };

  const handleStageDoubleClick = (e: React.MouseEvent) => {
    const contained = containCropRectToAspect(effImgW, effImgH, paperAspect);
    const isDefaultContain =
      Math.abs(crop.left - contained.left) < 0.03 &&
      Math.abs(crop.right - contained.right) < 0.03 &&
      Math.abs(crop.top - contained.top) < 0.03 &&
      Math.abs(crop.bottom - contained.bottom) < 0.03;

    if (!isDefaultContain) {
      onUpdateCanvas({
        cropRect:
          canvas.preset === 'Default'
            ? { left: 0, top: 0, right: 1, bottom: 1 }
            : contained
      });
    } else {
      const { nx, ny } = clientToInnerNorm(e.clientX, e.clientY);
      onUpdateCanvas({ cropRect: zoomCropRectAtPoint(cropRectRef.current, 2.5, nx, ny) });
    }
  };

  const activeCanvasUnit: PhysicalUnit = canvas.canvasUnit ?? 'cm';

  // Changing paper preset keeps the paper canvas fixed to the chosen size and adjusts ONLY the background image
  const applyPreset = (id: string, widthMm: number, heightMm: number, unit: PhysicalUnit) => {
    const w = canvas.orientation === 'portrait' ? Math.min(widthMm, heightMm) : Math.max(widthMm, heightMm);
    const h = canvas.orientation === 'portrait' ? Math.max(widthMm, heightMm) : Math.min(widthMm, heightMm);
    const nextCrop = adaptCropRectToAspect(canvas.cropRect, effImgW, effImgH, w / Math.max(1, h));
    onUpdateCanvas({ preset: id, widthMm: w, heightMm: h, canvasUnit: unit, cropRect: nextCrop });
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
    const nextCrop = adaptCropRectToAspect(canvas.cropRect, effImgW, effImgH, nextW / Math.max(1, nextH));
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
        : adaptCropRectToAspect(canvas.cropRect, effImgW, effImgH, nextW / Math.max(1, nextH));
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
  // Auto cover-scale so straightening never exposes empty triangles inside the photo box
  const fineRad = (Math.abs(canvas.rotationDeg) * Math.PI) / 180;
  const straightenScale = Math.cos(fineRad) + Math.sin(fineRad) * Math.max(photoAspect, 1 / photoAspect);

  const imgTransformStyle: React.CSSProperties = {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: isQuarterTurned ? photoH : photoW,
    height: isQuarterTurned ? photoW : photoH,
    objectFit: 'cover',
    display: 'block',
    filter: filterCss,
    transform: `translate(-50%, -50%) scaleX(${flipScaleX}) rotate(${totalRotation}deg) scale(${straightenScale.toFixed(4)})`,
    transformOrigin: 'center center'
  };

  return (
    <div className="editor-workspace">
      <div
        ref={stageRef}
        className="editor-stage-area"
        onPointerDown={startHandleDrag('move')}
        onPointerMove={onHandleMove}
        onPointerUp={endHandleDrag}
        onPointerCancel={endHandleDrag}
        onWheel={handleWheel}
        onDoubleClick={handleStageDoubleClick}
        onClick={() => {
          setOpenPopup('none');
          setCustomUnitOpen(false);
        }}
        style={{
          position: 'relative',
          background: '#525252',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '10px 14px',
          overflow: 'hidden',
          touchAction: 'none',
          cursor: 'grab'
        }}
      >
        {/* Fixed centered paper canvas frame — size/shape strictly matches the selected paper preset */}
        <div
          style={{
            position: 'relative',
            width: sheetW,
            height: sheetH,
            flexShrink: 0,
            userSelect: 'none',
            touchAction: 'none'
          }}
        >
          {/* LAYER 1: Dimmed background photo overflow extending OUTSIDE the crop frame */}
          <div
            style={{
              position: 'absolute',
              left: borderPxX + photoLeft,
              top: borderPxY + photoTop,
              width: photoW,
              height: photoH,
              overflow: 'hidden',
              pointerEvents: 'none',
              zIndex: 1,
              transition: snapTransition
            }}
          >
            <img
              src={project.sourceDataUrl}
              alt=""
              aria-hidden="true"
              draggable={false}
              style={imgTransformStyle}
            />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(65, 65, 65, 0.56)'
              }}
            />
          </div>

          {/* LAYER 2: Active crop frame (fixed to paper canvas when idle; visibly shrinks/expands under handle drag) */}
          <div
            onPointerDown={startHandleDrag('move')}
            style={{
              position: 'absolute',
              left: frameInnerLeft,
              top: frameInnerTop,
              width: frameInnerW + 2 * borderPxX,
              height: frameInnerH + 2 * borderPxY,
              boxSizing: 'border-box',
              borderStyle: borderMm > 0 ? 'solid' : 'none',
              borderWidth: `${borderPxY}px ${borderPxX}px`,
              borderColor: borderBg,
              zIndex: 2,
              cursor: 'grab',
              transition: snapTransition
            }}
          >
            {/* Inner drawable area: black #000000 background shows through when zoomed out past photo edges */}
            <div
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                background: '#000000',
                overflow: 'hidden',
                pointerEvents: 'none'
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: photoLeft - frameInnerLeft,
                  top: photoTop - frameInnerTop,
                  width: photoW,
                  height: photoH,
                  overflow: 'hidden',
                  transition: snapTransition
                }}
              >
                <img
                  src={project.sourceDataUrl}
                  alt={project.title}
                  draggable={false}
                  style={imgTransformStyle}
                />
              </div>

              {/* Live Grid overlay covers the entire fixed paper canvas (including black margins!) */}
              {grid.isCustomized ? (
                <GridOverlaySvg
                  innerWidthMm={innerWidthMm}
                  innerHeightMm={innerHeightMm}
                  grid={grid}
                  zoomScale={1}
                />
              ) : (
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
                >
                  <line x1="50" y1="0" x2="50" y2="100" stroke="rgba(0,0,0,0.45)" strokeWidth="0.9" vectorEffect="non-scaling-stroke" />
                  <line x1="0" y1="33.333" x2="100" y2="33.333" stroke="rgba(0,0,0,0.45)" strokeWidth="0.9" vectorEffect="non-scaling-stroke" />
                  <line x1="0" y1="66.666" x2="100" y2="66.666" stroke="rgba(0,0,0,0.45)" strokeWidth="0.9" vectorEffect="non-scaling-stroke" />
                </svg>
              )}

              {/* Crisp white 3x3 rule-of-thirds guide lines shown ONLY while actively dragging/pinching */}
              {isInteracting && (
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
                >
                  <line x1="33.333" y1="0" x2="33.333" y2="100" stroke="rgba(255,255,255,0.88)" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
                  <line x1="66.666" y1="0" x2="66.666" y2="100" stroke="rgba(255,255,255,0.88)" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
                  <line x1="0" y1="33.333" x2="100" y2="33.333" stroke="rgba(255,255,255,0.88)" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
                  <line x1="0" y1="66.666" x2="100" y2="66.666" stroke="rgba(255,255,255,0.88)" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
                </svg>
              )}
            </div>

            {/* 4 Thick White L-Shaped Corner Brackets anchored to the active crop frame */}
            {(
              [
                ['nw', { top: -borderPxY - 4, left: -borderPxX - 4, borderTop: '5px solid #fff', borderLeft: '5px solid #fff', borderTopLeftRadius: 2, cursor: 'nwse-resize' }],
                ['ne', { top: -borderPxY - 4, right: -borderPxX - 4, borderTop: '5px solid #fff', borderRight: '5px solid #fff', borderTopRightRadius: 2, cursor: 'nesw-resize' }],
                ['sw', { bottom: -borderPxY - 4, left: -borderPxX - 4, borderBottom: '5px solid #fff', borderLeft: '5px solid #fff', borderBottomLeftRadius: 2, cursor: 'nesw-resize' }],
                ['se', { bottom: -borderPxY - 4, right: -borderPxX - 4, borderBottom: '5px solid #fff', borderRight: '5px solid #fff', borderBottomRightRadius: 2, cursor: 'nwse-resize' }]
              ] as [HandleType, React.CSSProperties][]
            ).map(([id, style]) => (
              <div
                key={id}
                onPointerDown={startHandleDrag(id)}
                style={{ position: 'absolute', width: 26, height: 26, touchAction: 'none', zIndex: 4, ...style }}
              />
            ))}

            {/* 4 Thick White Midpoint Edge Bars anchored to the active crop frame */}
            {(
              [
                ['n', { top: -borderPxY - 4, left: '50%', transform: 'translateX(-50%)', width: 30, height: 5, borderRadius: 1, cursor: 'ns-resize' }],
                ['s', { bottom: -borderPxY - 4, left: '50%', transform: 'translateX(-50%)', width: 30, height: 5, borderRadius: 1, cursor: 'ns-resize' }],
                ['w', { left: -borderPxX - 4, top: '50%', transform: 'translateY(-50%)', width: 5, height: 30, borderRadius: 1, cursor: 'ew-resize' }],
                ['e', { right: -borderPxX - 4, top: '50%', transform: 'translateY(-50%)', width: 5, height: 30, borderRadius: 1, cursor: 'ew-resize' }]
              ] as [HandleType, React.CSSProperties][]
            ).map(([id, style]) => (
              <div
                key={id}
                onPointerDown={startHandleDrag(id)}
                style={{ position: 'absolute', background: '#ffffff', touchAction: 'none', zIndex: 4, ...style }}
              />
            ))}
          </div>
        </div>
      </div>

      <div
        className="editor-panel-area"
        onClick={() => {
          setOpenPopup('none');
          setCustomUnitOpen(false);
        }}
        style={{
          background: '#17283d',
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
              className="canvas-straighten-slider"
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
                  cropRect: adaptCropRectToAspect(canvas.cropRect, nextEffW, nextEffH, targetAspect)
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
