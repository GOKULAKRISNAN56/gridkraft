import React, { useRef, useState } from 'react';
import {
  Eraser,
  Lock,
  Minus,
  Pencil,
  Redo2,
  RotateCw,
  Trash2,
  Undo2
} from 'lucide-react';
import {
  DrawingState,
  DrawingStroke,
  DrawingToolType,
  GridState,
  Project,
  ViewportState
} from '../types/project';
import { AppTheme } from '../data/themes';
import { clampBorderMm } from '../utils/units';
import { normalizeAngleDeltaDeg, zoomViewportAtPoint } from '../utils/cropMath';
import { EditorCanvasView } from './EditorCanvasView';
import { ToolsActionBar } from './ToolsActionBar';
import { StickyEdgeLabels } from './StickyEdgeLabels';

interface ToolsTabProps {
  project: Project;
  theme: AppTheme;
  dpiCalibrationFactor: number;
  onUpdateViewport: (patch: Partial<ViewportState>) => void;
  onUpdateGrid: (patch: Partial<GridState>) => void;
  onUpdateDrawing: (drawing: DrawingState) => void;
  onOpenCalibrateRealSize: () => void;
  onOpenCompare: () => void;
  onOpenFindColour: () => void;
}

const DRAW_COLORS = ['#2583F5', '#EF4444', '#22C55E', '#FFC107', '#FFFFFF', '#111111'];
const STROKE_SIZES = [2, 4, 8, 14];

export const ToolsTab: React.FC<ToolsTabProps> = ({
  project,
  theme,
  dpiCalibrationFactor,
  onUpdateViewport,
  onUpdateGrid,
  onUpdateDrawing,
  onOpenCalibrateRealSize,
  onOpenCompare,
  onOpenFindColour
}) => {
  const { viewport, grid, canvas } = project;
  const drawing: DrawingState = project.drawing ?? { strokes: [], redoStack: [] };

  const stageRef = useRef<HTMLDivElement>(null);
  const sheetContainerRef = useRef<HTMLDivElement>(null);
  const [stageBox, setStageBox] = useState({ w: 388, h: 544 });
  const [showOpacitySlider, setShowOpacitySlider] = useState(false);
  const [showRealSizeToast, setShowRealSizeToast] = useState(false);
  const realSizeTimerRef = useRef<number | null>(null);

  const flashRealSizeToast = () => {
    if (realSizeTimerRef.current !== null) window.clearTimeout(realSizeTimerRef.current);
    setShowRealSizeToast(true);
    realSizeTimerRef.current = window.setTimeout(() => {
      setShowRealSizeToast(false);
      realSizeTimerRef.current = null;
    }, 3000);
  };

  React.useEffect(() => {
    if (!viewport.isRealSize) {
      if (realSizeTimerRef.current !== null) {
        window.clearTimeout(realSizeTimerRef.current);
        realSizeTimerRef.current = null;
      }
      setShowRealSizeToast(false);
    }
    return () => {
      if (realSizeTimerRef.current !== null) window.clearTimeout(realSizeTimerRef.current);
    };
  }, [viewport.isRealSize]);

  // Touch drawing / marking mode state
  const [drawMode, setDrawMode] = useState(false);
  const [drawTool, setDrawTool] = useState<DrawingToolType>('pen');
  const [drawColor, setDrawColor] = useState('#2583F5');
  const [drawWidth, setDrawWidth] = useState(4);
  const [activeStroke, setActiveStroke] = useState<DrawingStroke | null>(null);
  const activeStrokeRef = useRef<DrawingStroke | null>(null);

  const dragRef = useRef<{
    startX: number;
    startY: number;
    ox: number;
    oy: number;
  } | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{
    dist: number;
    midX: number;
    midY: number;
    lastAngleDeg: number;
    start: { scale: number; offsetX: number; offsetY: number };
  } | null>(null);
  const vpRef = useRef({
    scale: viewport.scale,
    offsetX: viewport.offsetX,
    offsetY: viewport.offsetY,
    viewQuarterTurns: viewport.viewQuarterTurns
  });
  vpRef.current = {
    scale: viewport.scale,
    offsetX: viewport.offsetX,
    offsetY: viewport.offsetY,
    viewQuarterTurns: viewport.viewQuarterTurns
  };

  React.useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setStageBox({ w: Math.max(200, r.width), h: Math.max(200, r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const stageSize = { w: Math.max(200, stageBox.w - 24), h: Math.max(200, stageBox.h - 24) };

  const aspect = canvas.widthMm / Math.max(1, canvas.heightMm);
  let fitW = stageSize.w;
  let fitH = fitW / aspect;
  if (fitH > stageSize.h) {
    fitH = stageSize.h;
    fitW = fitH * aspect;
  }

  const realSizePxPerMm = (96 / 25.4) * dpiCalibrationFactor;
  const targetRealWidthPx = canvas.widthMm * realSizePxPerMm;
  const realSizeScale = targetRealWidthPx / Math.max(1, fitW);
  const activeScale = viewport.isRealSize ? realSizeScale : viewport.scale;
  const masterOpacity = grid.visible ? (viewport.gridMasterOpacity ?? 1) : 0;

  const sheetW = fitW * activeScale;
  const sheetH = fitH * activeScale;
  const borderMm = clampBorderMm(canvas.borderValue, canvas.borderUnit, canvas.widthMm, canvas.heightMm);
  const borderPxX = (borderMm / canvas.widthMm) * sheetW;
  const borderPxY = (borderMm / canvas.heightMm) * sheetH;

  const clampOffsets = (ox: number, oy: number, scale: number) => {
    const sw = fitW * scale;
    const sh = fitH * scale;
    const maxX = Math.max(0, (sw - stageBox.w) / 2);
    const maxY = Math.max(0, (sh - stageBox.h) / 2);
    return {
      offsetX: Math.max(-maxX, Math.min(maxX, ox)),
      offsetY: Math.max(-maxY, Math.min(maxY, oy))
    };
  };

  const clientToNormalizedPoint = (clientX: number, clientY: number) => {
    const container = sheetContainerRef.current;
    if (!container) return null;
    const rect = container.getBoundingClientRect();
    const innerLeft = rect.left + borderPxX;
    const innerTop = rect.top + borderPxY;
    const innerW = Math.max(1, rect.width - 2 * borderPxX);
    const innerH = Math.max(1, rect.height - 2 * borderPxY);

    // Undo viewQuarterTurns rotation around container center when rotated
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const turns = ((viewport.viewQuarterTurns % 4) + 4) % 4;
    let rx = dx;
    let ry = dy;
    if (turns === 1) {
      rx = dy;
      ry = -dx;
    } else if (turns === 2) {
      rx = -dx;
      ry = -dy;
    } else if (turns === 3) {
      rx = -dy;
      ry = dx;
    }
    const unrotX = cx + rx;
    const unrotY = cy + ry;
    return {
      x: Math.max(0, Math.min(1, (unrotX - innerLeft) / innerW)),
      y: Math.max(0, Math.min(1, (unrotY - innerTop) / innerH))
    };
  };

  const commitStroke = (stroke: DrawingStroke) => {
    const nextStrokes = [...drawing.strokes, stroke];
    onUpdateDrawing({ strokes: nextStrokes, redoStack: [] });
  };

  const handleUndo = () => {
    if (drawing.strokes.length === 0) return;
    const last = drawing.strokes[drawing.strokes.length - 1];
    onUpdateDrawing({
      strokes: drawing.strokes.slice(0, -1),
      redoStack: [...drawing.redoStack, last]
    });
  };

  const handleRedo = () => {
    if (drawing.redoStack.length === 0) return;
    const restored = drawing.redoStack[drawing.redoStack.length - 1];
    onUpdateDrawing({
      strokes: [...drawing.strokes, restored],
      redoStack: drawing.redoStack.slice(0, -1)
    });
  };

  const handleClearDrawing = () => {
    if (drawing.strokes.length === 0) return;
    onUpdateDrawing({ strokes: [], redoStack: [] });
  };

  const handleToggleRealSize = () => {
    if (!viewport.isRealSize) {
      onUpdateViewport({
        isRealSize: true,
        viewQuarterTurns: 0,
        offsetX: 0,
        offsetY: 0
      });
      flashRealSizeToast();
    } else {
      if (realSizeTimerRef.current !== null) {
        window.clearTimeout(realSizeTimerRef.current);
        realSizeTimerRef.current = null;
      }
      setShowRealSizeToast(false);
      onUpdateViewport({
        isRealSize: false,
        scale: 1,
        offsetX: 0,
        offsetY: 0
      });
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (showOpacitySlider) setShowOpacitySlider(false);

    if (drawMode) {
      const pt = clientToNormalizedPoint(e.clientX, e.clientY);
      if (!pt) return;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      const id = `s_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const stroke: DrawingStroke = {
        id,
        tool: drawTool,
        color: drawColor,
        widthPx: drawWidth,
        points: [pt]
      };
      activeStrokeRef.current = stroke;
      setActiveStroke(stroke);
      return;
    }

    if (viewport.isLocked) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      if (viewport.isRealSize) {
        // Real Size locks zoom strictly at 1:1 — show 3s notice instead of zooming
        pinchStartRef.current = null;
        dragRef.current = null;
        flashRealSizeToast();
        return;
      }
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const lastAngleDeg =
        (Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) * 180) / Math.PI;
      pinchStartRef.current = {
        dist,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
        lastAngleDeg,
        start: { scale: activeScale, offsetX: vpRef.current.offsetX, offsetY: vpRef.current.offsetY }
      };
      dragRef.current = null;
    } else if (pointersRef.current.size === 1) {
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        ox: viewport.offsetX,
        oy: viewport.offsetY
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (drawMode && activeStrokeRef.current) {
      const pt = clientToNormalizedPoint(e.clientX, e.clientY);
      if (!pt) return;
      const curr = activeStrokeRef.current;
      const nextPoints =
        curr.tool === 'line'
          ? [curr.points[0], pt]
          : [...curr.points, pt];
      const nextStroke = { ...curr, points: nextPoints };
      activeStrokeRef.current = nextStroke;
      setActiveStroke(nextStroke);
      return;
    }

    if (viewport.isLocked || !pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchStartRef.current && stageRef.current) {
      if (viewport.isRealSize) return;
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const p = pinchStartRef.current;
      const rect = stageRef.current.getBoundingClientRect();
      const relX = p.midX - (rect.left + rect.width / 2);
      const relY = p.midY - (rect.top + rect.height / 2);
      const zoomed = zoomViewportAtPoint(
        p.start,
        p.start.scale * (dist / Math.max(1, p.dist)),
        relX,
        relY
      );
      const patch: Partial<ViewportState> = {
        isRealSize: false,
        scale: zoomed.scale,
        offsetX: zoomed.offsetX + (midX - p.midX),
        offsetY: zoomed.offsetY + (midY - p.midY)
      };
      const currAngleDeg =
        (Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) * 180) / Math.PI;
      const angleDelta = normalizeAngleDeltaDeg(currAngleDeg - p.lastAngleDeg);
      if (Math.abs(angleDelta) >= 36) {
        const step = angleDelta > 0 ? 1 : 3;
        patch.viewQuarterTurns = (vpRef.current.viewQuarterTurns + step) % 4;
        p.lastAngleDeg = currAngleDeg;
      }
      onUpdateViewport(patch);
    } else if (dragRef.current) {
      const nextOx = dragRef.current.ox + (e.clientX - dragRef.current.startX);
      const nextOy = dragRef.current.oy + (e.clientY - dragRef.current.startY);
      if (viewport.isRealSize || activeScale > 1.01) {
        onUpdateViewport(clampOffsets(nextOx, nextOy, activeScale));
      } else {
        onUpdateViewport({ offsetX: nextOx, offsetY: nextOy });
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (drawMode && activeStrokeRef.current) {
      commitStroke(activeStrokeRef.current);
      activeStrokeRef.current = null;
      setActiveStroke(null);
      return;
    }

    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchStartRef.current = null;
    if (pointersRef.current.size === 0) dragRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (viewport.isLocked || drawMode || !stageRef.current) return;
    if (viewport.isRealSize) {
      flashRealSizeToast();
      return;
    }
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const rect = stageRef.current.getBoundingClientRect();
    const relX = e.clientX - (rect.left + rect.width / 2);
    const relY = e.clientY - (rect.top + rect.height / 2);
    const zoomed = zoomViewportAtPoint(
      { scale: activeScale, offsetX: viewport.offsetX, offsetY: viewport.offsetY },
      activeScale * factor,
      relX,
      relY
    );
    onUpdateViewport({ isRealSize: false, ...zoomed });
  };

  return (
    <div className="editor-workspace">
      {/* Dark navy workspace stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onDoubleClick={() => {
          if (viewport.isRealSize) {
            flashRealSizeToast();
            return;
          }
          if (!viewport.isLocked && !drawMode) {
            onUpdateViewport({ scale: 1, offsetX: 0, offsetY: 0, isRealSize: false });
          }
        }}
        style={{
          flex: 1,
          background: '#000000',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          position: 'relative',
          touchAction: 'none',
          cursor: drawMode ? 'crosshair' : viewport.isLocked ? 'default' : 'grab'
        }}
      >
        <div
          ref={sheetContainerRef}
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: `translate(calc(-50% + ${viewport.offsetX}px), calc(-50% + ${viewport.offsetY}px)) rotate(${viewport.viewQuarterTurns * 90}deg)`,
            transformOrigin: 'center center'
          }}
        >
          <EditorCanvasView
            project={project}
            showGrid={true}
            showBorderFrame={true}
            masterGridOpacity={masterOpacity}
            exactWidth={sheetW}
            exactHeight={sheetH}
            zoomScale={activeScale}
            activeStroke={activeStroke}
          />
        </div>

        {/* Floating Blue Grid Opacity Slider Pill */}
        {showOpacitySlider && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              bottom: 10,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 'min(260px, calc(100vw - 28px))',
              padding: '8px 18px 12px',
              borderRadius: 8,
              background: '#2583F5',
              boxShadow: '0 6px 20px rgba(0,0,0,0.48)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 4,
              zIndex: 30
            }}
          >
            <span style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: 600, userSelect: 'none' }}>
              {Math.round(masterOpacity * 100)} %
            </span>
            <div style={{ position: 'relative', width: '100%', height: 24, display: 'flex', alignItems: 'center' }}>
              <div style={{ position: 'absolute', left: 0, right: 0, height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.4)', pointerEvents: 'none' }} />
              <div style={{ position: 'absolute', left: 0, right: 16, height: 4, pointerEvents: 'none' }}>
                <div style={{ width: `${Math.round(masterOpacity * 100)}%`, height: 4, borderRadius: 2, background: '#FFFFFF' }} />
              </div>
              <input
                type="range"
                className="adj-center-slider"
                min={0}
                max={1}
                step={0.01}
                value={masterOpacity}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdateViewport({ gridMasterOpacity: val });
                  if (val > 0.01 && !grid.visible) onUpdateGrid({ visible: true });
                }}
                aria-label="Grid overlay opacity"
                style={{ position: 'relative', width: '100%', WebkitAppearance: 'none', appearance: 'none', background: 'transparent', zIndex: 2 }}
              />
            </div>
          </div>
        )}

        {/* Top-right Quick Actions: Draw toggle + 90° Rotate */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            top: 10,
            right: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            zIndex: 24
          }}
        >
          <button
            type="button"
            onClick={() => setDrawMode((v) => !v)}
            aria-pressed={drawMode}
            title="Toggle touch drawing & marking"
            style={{
              height: 34,
              padding: '0 11px',
              borderRadius: 17,
              border: drawMode ? '1px solid #2583F5' : '1px solid #263449',
              background: drawMode ? '#2583F5' : 'rgba(17, 28, 46, 0.9)',
              color: '#FFFFFF',
              fontSize: 12,
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              cursor: 'pointer'
            }}
          >
            <Pencil size={14} />
            <span>{drawMode ? 'Done' : 'Draw'}</span>
          </button>

          {!viewport.isLocked && !drawMode && (
            <button
              type="button"
              title="Rotate View 90°"
              aria-label="Rotate View 90 degrees"
              onClick={() => onUpdateViewport({ viewQuarterTurns: (viewport.viewQuarterTurns + 1) % 4 })}
              style={{
                height: 34,
                padding: '0 10px',
                borderRadius: 17,
                border: '1px solid #263449',
                background: 'rgba(17, 28, 46, 0.9)',
                color: '#FFFFFF',
                fontSize: 11.5,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                cursor: 'pointer'
              }}
            >
              <RotateCw size={14} />
              <span>90°</span>
            </button>
          )}
        </div>

        {/* Status Pills */}
        {viewport.isLocked && !drawMode && (
          <div
            style={{
              position: 'absolute',
              top: 12,
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 12px',
              borderRadius: 16,
              background: 'rgba(17, 28, 46, 0.92)',
              border: '1px solid #263449',
              color: '#FFFFFF',
              fontSize: 11.5,
              fontWeight: 600,
              pointerEvents: 'none',
              zIndex: 22
            }}
          >
            <Lock size={12} />
            <span>Zoom &amp; Pan Locked</span>
          </div>
        )}

        <StickyEdgeLabels
          project={project}
          stageWidth={stageBox.w}
          stageHeight={stageBox.h}
          fitWidth={fitW}
          fitHeight={fitH}
          scale={activeScale}
          offsetX={viewport.offsetX}
          offsetY={viewport.offsetY}
          verticalAlign="center"
          quarterTurns={viewport.viewQuarterTurns}
          masterOpacity={masterOpacity}
        />

        {/* Blue "Calibrate Real Size" Pill */}
        {viewport.isRealSize && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onOpenCalibrateRealSize();
            }}
            style={{
              position: 'absolute',
              top: 10,
              left: 10,
              height: 34,
              padding: '0 12px',
              borderRadius: 6,
              border: 'none',
              background: '#2583F5',
              color: '#FFFFFF',
              fontSize: 12.5,
              fontWeight: 600,
              boxShadow: '0 3px 12px rgba(0,0,0,0.4)',
              cursor: 'pointer',
              zIndex: 25
            }}
          >
            Calibrate Real Size
          </button>
        )}

        {/* Bottom-center "Real Size is active" indicator pill (auto-hides after 3s) */}
        {viewport.isRealSize && showRealSizeToast && !showOpacitySlider && (
          <div
            role="status"
            aria-live="polite"
            style={{
              position: 'absolute',
              bottom: 14,
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '7px 16px',
              borderRadius: 999,
              background: 'rgba(17, 24, 39, 0.92)',
              border: '1px solid rgba(255,255,255,0.12)',
              color: '#FFFFFF',
              fontSize: 12.5,
              fontWeight: 500,
              whiteSpace: 'nowrap',
              boxShadow: '0 6px 20px rgba(0,0,0,0.48)',
              pointerEvents: 'none',
              zIndex: 25
            }}
          >
            <img
              src="/logo.png"
              alt=""
              aria-hidden="true"
              style={{ width: 16, height: 16, objectFit: 'contain', display: 'block' }}
            />
            <span>Real Size is active</span>
          </div>
        )}
      </div>

      {/* Expandable Touch Drawing Controls Bar (Pen, Line, Eraser, Colors, Size, Undo, Redo, Clear) */}
      {drawMode && (
        <div
          style={{
            background: '#111C2E',
            borderTop: '1px solid #263449',
            padding: '8px 10px',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            flexShrink: 0,
            zIndex: 26
          }}
        >
          {/* Row 1: Tool selector + Undo / Redo / Clear */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 4 }}>
              {(
                [
                  { id: 'pen', label: 'Pen', Icon: Pencil },
                  { id: 'line', label: 'Line', Icon: Minus },
                  { id: 'eraser', label: 'Eraser', Icon: Eraser }
                ] as { id: DrawingToolType; label: string; Icon: typeof Pencil }[]
              ).map(({ id, label, Icon }) => {
                const active = drawTool === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDrawTool(id)}
                    style={{
                      height: 32,
                      padding: '0 10px',
                      borderRadius: 6,
                      border: `1px solid ${active ? '#2583F5' : '#263449'}`,
                      background: active ? '#2583F5' : '#080F1C',
                      color: '#FFFFFF',
                      fontSize: 12,
                      fontWeight: 500,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      cursor: 'pointer'
                    }}
                  >
                    <Icon size={14} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                disabled={drawing.strokes.length === 0}
                onClick={handleUndo}
                aria-label="Undo drawing"
                title="Undo"
                style={{
                  width: 34,
                  height: 32,
                  borderRadius: 6,
                  border: '1px solid #263449',
                  background: '#080F1C',
                  color: '#FFFFFF',
                  opacity: drawing.strokes.length === 0 ? 0.35 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: drawing.strokes.length === 0 ? 'not-allowed' : 'pointer'
                }}
              >
                <Undo2 size={15} />
              </button>
              <button
                type="button"
                disabled={drawing.redoStack.length === 0}
                onClick={handleRedo}
                aria-label="Redo drawing"
                title="Redo"
                style={{
                  width: 34,
                  height: 32,
                  borderRadius: 6,
                  border: '1px solid #263449',
                  background: '#080F1C',
                  color: '#FFFFFF',
                  opacity: drawing.redoStack.length === 0 ? 0.35 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: drawing.redoStack.length === 0 ? 'not-allowed' : 'pointer'
                }}
              >
                <Redo2 size={15} />
              </button>
              <button
                type="button"
                disabled={drawing.strokes.length === 0}
                onClick={handleClearDrawing}
                aria-label="Clear all drawings"
                title="Clear drawing"
                style={{
                  height: 32,
                  padding: '0 8px',
                  borderRadius: 6,
                  border: '1px solid #263449',
                  background: '#080F1C',
                  color: '#f87171',
                  opacity: drawing.strokes.length === 0 ? 0.35 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 11.5,
                  cursor: drawing.strokes.length === 0 ? 'not-allowed' : 'pointer'
                }}
              >
                <Trash2 size={14} />
                <span>Clear</span>
              </button>
            </div>
          </div>

          {/* Row 2: Color swatches + Stroke thickness pills */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, opacity: drawTool === 'eraser' ? 0.35 : 1 }}>
              {DRAW_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  disabled={drawTool === 'eraser'}
                  aria-label={`Drawing color ${hex}`}
                  onClick={() => setDrawColor(hex)}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    background: hex,
                    border: drawColor === hex ? '2.5px solid #2583F5' : '1.5px solid #536176',
                    boxShadow: drawColor === hex ? '0 0 0 2px rgba(37,131,245,0.35)' : 'none',
                    cursor: drawTool === 'eraser' ? 'not-allowed' : 'pointer'
                  }}
                />
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              {STROKE_SIZES.map((sz) => {
                const active = drawWidth === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setDrawWidth(sz)}
                    aria-label={`Stroke width ${sz}px`}
                    style={{
                      width: 28,
                      height: 26,
                      borderRadius: 5,
                      border: `1px solid ${active ? '#2583F5' : '#263449'}`,
                      background: active ? 'rgba(37,131,245,0.22)' : '#080F1C',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer'
                    }}
                  >
                    <span
                      style={{
                        width: Math.min(14, sz + 2),
                        height: Math.min(14, sz + 2),
                        borderRadius: '50%',
                        background: '#FFFFFF'
                      }}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 6-Button Dark Secondary Action Bar */}
      <ToolsActionBar
        theme={theme}
        isCompareActive={false}
        isRealSize={viewport.isRealSize}
        isLocked={viewport.isLocked}
        isHideGridActive={showOpacitySlider || masterOpacity < 0.05}
        isFullscreen={viewport.isFullscreen}
        padSafeBottom={viewport.isFullscreen}
        onCompare={onOpenCompare}
        onFindColour={onOpenFindColour}
        onToggleRealSize={handleToggleRealSize}
        onToggleLock={() => onUpdateViewport({ isLocked: !viewport.isLocked })}
        onToggleHideGrid={() => setShowOpacitySlider((v) => !v)}
        onToggleFullscreen={() => onUpdateViewport({ isFullscreen: !viewport.isFullscreen })}
      />
    </div>
  );
};
