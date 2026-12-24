import React, { useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import {
  GridState,
  GridUnit,
  LabelFormat,
  LabelMode,
  LabelSize,
  LineStyle,
  Project,
  ViewportState
} from '../types/project';
import { hexToRgb } from '../utils/colorMath';
import { normalizeAngleDeltaDeg, zoomViewportAtPoint } from '../utils/cropMath';
import { AppTheme } from '../data/themes';
import { EditorCanvasView } from './EditorCanvasView';
import { ColorPickerPopup } from './ColorPickerPopup';
import { StickyEdgeLabels } from './StickyEdgeLabels';
import { NumericField } from './NumericField';

interface GridTabProps {
  project: Project;
  theme: AppTheme;
  onUpdateGrid: (patch: Partial<GridState>) => void;
  onUpdateViewport: (patch: Partial<ViewportState>) => void;
  onOpenColorIdentifier?: () => void;
}

type PopupKey =
  | 'none'
  | 'line_style'
  | 'label_mode'
  | 'label_size'
  | 'label_format'
  | 'box_unit'
  | 'diagonal'
  | 'color';

const LINE_STYLE_OPTIONS: { id: LineStyle; label: string }[] = [
  { id: 'solid', label: 'Solid' },
  { id: 'dashed', label: 'Dash' },
  { id: 'point', label: 'Point' }
];

const LABEL_MODE_OPTIONS: { id: LabelMode; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'all_boxes', label: 'All Boxes' },
  { id: 'edges_only', label: 'Edge Only' }
];

const LABEL_SIZE_OPTIONS: { id: LabelSize; label: string }[] = [
  { id: 'smaller', label: 'Smaller' },
  { id: 'small', label: 'Small' },
  { id: 'medium', label: 'Medium' },
  { id: 'large', label: 'Large' },
  { id: 'larger', label: 'Larger' }
];

const LABEL_FORMAT_OPTIONS: LabelFormat[] = ['1-1', '1-A', 'A-1', 'A-A'];
const GRID_UNIT_OPTIONS: GridUnit[] = ['cm', 'mm', 'inch', 'px', 'box'];

const BluePopupMenu: React.FC<{
  options: { value: string; label: string }[];
  selectedValue: string;
  onSelect: (val: string) => void;
  style?: React.CSSProperties;
}> = ({ options, selectedValue, onSelect, style }) => (
  <div
    onClick={(e) => e.stopPropagation()}
    style={{
      position: 'absolute',
      bottom: 48,
      minWidth: 112,
      maxHeight: 'min(320px, calc(100dvh - 180px))',
      overflowY: 'auto',
      background: '#2583F5',
      borderRadius: 6,
      boxShadow: '0 8px 26px rgba(0,0,0,0.52)',
      zIndex: 80,
      padding: '4px 0',
      ...style
    }}
  >
    {options.map((opt) => (
      <button
        key={opt.value}
        type="button"
        onClick={() => onSelect(opt.value)}
        style={{
          width: '100%',
          textAlign: 'left',
          padding: '10px 14px',
          border: 'none',
          background: selectedValue === opt.value ? 'rgba(255,255,255,0.2)' : 'transparent',
          color: '#FFFFFF',
          fontSize: 14,
          cursor: 'pointer'
        }}
      >
        {opt.label}
      </button>
    ))}
  </div>
);

export const GridTab: React.FC<GridTabProps> = ({
  project,
  onUpdateGrid,
  onUpdateViewport,
  onOpenColorIdentifier
}) => {
  const { grid, canvas, viewport } = project;
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageBox, setStageBox] = useState({ w: 388, h: 460 });
  const [openPopup, setOpenPopup] = useState<PopupKey>('none');
  const [colorTarget, setColorTarget] = useState<'all' | 'line' | 'diagonal' | 'label'>('all');
  const [squareLock, setSquareLock] = useState<boolean>(
    () => grid.unit !== 'box' && grid.boxWidth === grid.boxHeight
  );

  const view = { scale: viewport.scale, x: viewport.offsetX, y: viewport.offsetY };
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
  const dragRef = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{
    dist: number;
    midX: number;
    midY: number;
    lastAngleDeg: number;
    start: { scale: number; offsetX: number; offsetY: number };
  } | null>(null);

  React.useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setStageBox({ w: Math.max(200, r.width), h: Math.max(180, r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const stageSize = { w: Math.max(200, stageBox.w - 24), h: Math.max(180, stageBox.h - 20) };
  const aspect = canvas.widthMm / Math.max(1, canvas.heightMm);
  let fitW = stageSize.w;
  let fitH = fitW / aspect;
  if (fitH > stageSize.h) {
    fitH = stageSize.h;
    fitW = fitH * aspect;
  }

  const togglePopup = (key: PopupKey) => (e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenPopup((curr) => (curr === key ? 'none' : key));
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    setOpenPopup('none');
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const lastAngleDeg =
        (Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) * 180) / Math.PI;
      pinchStartRef.current = {
        dist,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
        lastAngleDeg,
        start: { ...vpRef.current }
      };
      dragRef.current = null;
    } else if (pointersRef.current.size === 1) {
      dragRef.current = { sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y };
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2 && pinchStartRef.current && stageRef.current) {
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
      const d = dragRef.current;
      onUpdateViewport({ offsetX: d.ox + (e.clientX - d.sx), offsetY: d.oy + (e.clientY - d.sy) });
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchStartRef.current = null;
    if (pointersRef.current.size === 0) dragRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!stageRef.current) return;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const rect = stageRef.current.getBoundingClientRect();
    const relX = e.clientX - (rect.left + rect.width / 2);
    const relY = e.clientY - (rect.top + rect.height / 2);
    const zoomed = zoomViewportAtPoint(vpRef.current, vpRef.current.scale * factor, relX, relY);
    onUpdateViewport({ isRealSize: false, ...zoomed });
  };

  const styleLabel = LINE_STYLE_OPTIONS.find((o) => o.id === grid.lineStyle)?.label ?? 'Solid';
  const modeLabel = LABEL_MODE_OPTIONS.find((o) => o.id === grid.labelMode)?.label ?? 'Edge Only';
  const sizeLabel = LABEL_SIZE_OPTIONS.find((o) => o.id === grid.labelSize)?.label ?? 'Medium';

  const isBoxMode = grid.unit === 'box';
  const isSquareMode = !isBoxMode && squareLock;
  const isRectMode = !isBoxMode && !squareLock;

  return (
    <div className="editor-workspace">
      <div
        ref={stageRef}
        className="editor-stage-area"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onDoubleClick={() =>
          onUpdateViewport({ scale: 1, offsetX: 0, offsetY: 0, viewQuarterTurns: 0, isRealSize: false })
        }
        style={{
          background: '#000000',
          alignItems: 'center',
          justifyContent: 'center',
          touchAction: 'none',
          cursor: view.scale > 1 ? 'grab' : 'default'
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: `translate(calc(-50% + ${view.x}px), calc(-50% + ${view.y}px)) rotate(${viewport.viewQuarterTurns * 90}deg)`,
            transformOrigin: 'center center',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <EditorCanvasView
            project={project}
            showGrid={true}
            showBorderFrame={true}
            exactWidth={fitW * view.scale}
            exactHeight={fitH * view.scale}
            zoomScale={view.scale}
          />
        </div>

        <StickyEdgeLabels
          project={project}
          stageWidth={stageBox.w}
          stageHeight={stageBox.h}
          fitWidth={fitW}
          fitHeight={fitH}
          scale={view.scale}
          offsetX={view.x}
          offsetY={view.y}
          verticalAlign="center"
          quarterTurns={viewport.viewQuarterTurns}
        />
      </div>

      <div
        className="editor-panel-area"
        onClick={() => setOpenPopup('none')}
        style={{
          background: '#111C2E',
          padding: '10px 10px 12px',
          gap: 10,
          color: '#FFFFFF',
          position: 'relative'
        }}
      >
        {/* Quick Mode Bar: Square | Rectangle | Rows×Cols | Visibility Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className={`dark-pill-btn${isSquareMode ? ' active' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              setSquareLock(true);
              const nextUnit = grid.unit === 'box' ? 'cm' : grid.unit;
              const size = Math.max(1, Math.round(grid.boxWidth));
              onUpdateGrid({ unit: nextUnit, boxWidth: size, boxHeight: size });
            }}
          >
            Square
          </button>
          <button
            type="button"
            className={`dark-pill-btn${isRectMode ? ' active' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              setSquareLock(false);
              if (grid.unit === 'box') onUpdateGrid({ unit: 'cm' });
            }}
          >
            Rectangle
          </button>
          <button
            type="button"
            className={`dark-pill-btn${isBoxMode ? ' active' : ''}`}
            style={{ flex: 1.08 }}
            onClick={() => {
              setSquareLock(false);
              onUpdateGrid({
                unit: 'box',
                boxWidth: Math.min(40, Math.max(2, Math.round(grid.boxWidth))),
                boxHeight: Math.min(40, Math.max(2, Math.round(grid.boxHeight)))
              });
            }}
          >
            Rows × Cols
          </button>
          <button
            type="button"
            className={`dark-pill-btn${(grid.showFrameBorder ?? true) ? ' active' : ''}`}
            aria-pressed={grid.showFrameBorder ?? true}
            title="Toggle outer Grid / Frame border"
            style={{ flex: 0.72, padding: '0 6px' }}
            onClick={() => onUpdateGrid({ showFrameBorder: !(grid.showFrameBorder ?? true) })}
          >
            Frame
          </button>
          <button
            type="button"
            aria-label={grid.visible ? 'Hide grid' : 'Show grid'}
            title={grid.visible ? 'Hide grid' : 'Show grid'}
            onClick={() => onUpdateGrid({ visible: !grid.visible })}
            style={{
              width: 36,
              height: 32,
              borderRadius: 6,
              border: '1px solid #263449',
              background: grid.visible ? 'rgba(37,131,245,0.2)' : '#080F1C',
              color: grid.visible ? '#2583F5' : '#AAB5C5',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            {grid.visible ? <Eye size={16} /> : <EyeOff size={16} />}
          </button>
        </div>

        {/* Row 1: Line & Label */}
        <div style={{ display: 'flex', gap: 6, minWidth: 0 }}>
          <div style={{ flex: 1.05, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4, position: 'relative' }}>
            <span style={{ fontSize: 11, color: '#AAB5C5', paddingLeft: 2 }}>Line</span>
            <div style={{ display: 'flex', alignItems: 'stretch', height: 42, background: '#080F1C', border: '1px solid #263449', borderRadius: 6, overflow: 'hidden' }}>
              <button
                type="button"
                onClick={togglePopup('line_style')}
                aria-label="Line style"
                style={{
                  flex: 1.15,
                  minWidth: 0,
                  border: 'none',
                  borderRight: '1px solid #263449',
                  background: '#080F1C',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 7px',
                  fontSize: 13,
                  cursor: 'pointer'
                }}
              >
                <span>{styleLabel}</span>
                <span style={{ fontSize: 9 }}>▼</span>
              </button>

              <div
                onClick={(e) => e.stopPropagation()}
                style={{ flex: 0.85, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', padding: '0 6px', gap: 3 }}
              >
                <NumericField
                  value={Math.max(1, Math.round(grid.lineWidthPx))}
                  min={1}
                  max={20}
                  ariaLabel="Line width in pixels"
                  onChange={(val) => onUpdateGrid({ lineWidthPx: val })}
                  style={{ width: 32, height: '100%' }}
                  inputStyle={{ fontSize: 13, textAlign: 'right' }}
                />
                <span style={{ fontSize: 11, color: '#AAB5C5' }}>px</span>
              </div>
            </div>

            {openPopup === 'line_style' && (
              <BluePopupMenu
                options={LINE_STYLE_OPTIONS.map((o) => ({ value: o.id, label: o.label }))}
                selectedValue={grid.lineStyle}
                onSelect={(val) => {
                  const nextStyle = val as LineStyle;
                  if (nextStyle === 'point') {
                    onUpdateGrid({ lineStyle: nextStyle, showDiagonals: false });
                    if (colorTarget === 'diagonal') setColorTarget('all');
                  } else {
                    onUpdateGrid({ lineStyle: nextStyle });
                  }
                  setOpenPopup('none');
                }}
                style={{ left: 0 }}
              />
            )}
          </div>

          <div style={{ flex: 1.55, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4, position: 'relative' }}>
            <span style={{ fontSize: 11, color: '#AAB5C5', paddingLeft: 2 }}>Label</span>
            <div style={{ display: 'grid', gridTemplateColumns: '1.22fr 1.05fr 0.8fr', height: 42, background: '#080F1C', border: '1px solid #263449', borderRadius: 6, overflow: 'hidden' }}>
              <button
                type="button"
                onClick={togglePopup('label_mode')}
                aria-label="Label mode"
                style={{
                  border: 'none',
                  borderRight: '1px solid #263449',
                  background: '#080F1C',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 5px',
                  fontSize: 11,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                <span>{modeLabel}</span>
                <span style={{ fontSize: 8 }}>▼</span>
              </button>

              <button
                type="button"
                disabled={grid.labelMode === 'off'}
                onClick={togglePopup('label_size')}
                aria-label="Label size"
                style={{
                  border: 'none',
                  borderRight: '1px solid #263449',
                  background: '#080F1C',
                  color: '#FFFFFF',
                  opacity: grid.labelMode === 'off' ? 0.36 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 5px',
                  fontSize: 11,
                  cursor: grid.labelMode === 'off' ? 'not-allowed' : 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                <span>{sizeLabel}</span>
                <span style={{ fontSize: 8 }}>▼</span>
              </button>

              <button
                type="button"
                disabled={grid.labelMode === 'off'}
                onClick={togglePopup('label_format')}
                aria-label="Label format"
                style={{
                  border: 'none',
                  background: '#080F1C',
                  color: '#FFFFFF',
                  opacity: grid.labelMode === 'off' ? 0.36 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 5px',
                  fontSize: 11.5,
                  cursor: grid.labelMode === 'off' ? 'not-allowed' : 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                <span>{grid.labelFormat}</span>
                <span style={{ fontSize: 8 }}>▼</span>
              </button>
            </div>

            {openPopup === 'label_mode' && (
              <BluePopupMenu
                options={LABEL_MODE_OPTIONS.map((o) => ({ value: o.id, label: o.label }))}
                selectedValue={grid.labelMode}
                onSelect={(val) => {
                  onUpdateGrid({ labelMode: val as LabelMode });
                  if (val === 'off' && colorTarget === 'label') setColorTarget('all');
                  setOpenPopup('none');
                }}
                style={{ left: -10 }}
              />
            )}

            {openPopup === 'label_size' && grid.labelMode !== 'off' && (
              <BluePopupMenu
                options={LABEL_SIZE_OPTIONS.map((o) => ({ value: o.id, label: o.label }))}
                selectedValue={grid.labelSize}
                onSelect={(val) => {
                  onUpdateGrid({ labelSize: val as LabelSize });
                  setOpenPopup('none');
                }}
                style={{ left: '34%' }}
              />
            )}

            {openPopup === 'label_format' && grid.labelMode !== 'off' && (
              <BluePopupMenu
                options={LABEL_FORMAT_OPTIONS.map((f) => ({ value: f, label: f }))}
                selectedValue={grid.labelFormat}
                onSelect={(val) => {
                  onUpdateGrid({ labelFormat: val as LabelFormat });
                  setOpenPopup('none');
                }}
                style={{ right: 0, width: 100 }}
              />
            )}
          </div>
        </div>

        {/* Row 2: Box Size / Spacing | Diagonal | Color Swatch */}
        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end', minWidth: 0 }}>
          <div style={{ flex: 1.7, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4, position: 'relative' }}>
            <span style={{ fontSize: 11, color: '#AAB5C5', paddingLeft: 2 }}>
              {isBoxMode ? 'Cols × Rows' : isSquareMode ? 'Square Spacing' : 'Box Size (W × H)'}
            </span>
            <div style={{ display: 'flex', alignItems: 'stretch', height: 42, background: '#080F1C', border: '1px solid #263449', borderRadius: 6, overflow: 'hidden' }}>
              <div
                onClick={(e) => e.stopPropagation()}
                style={{ flex: 1.45, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, borderRight: '1px solid #263449', padding: '0 6px' }}
              >
                <NumericField
                  value={Math.max(1, Math.round(grid.boxWidth))}
                  min={1}
                  max={grid.unit === 'box' ? 80 : 2000}
                  ariaLabel="Box width"
                  onChange={(val) =>
                    onUpdateGrid(squareLock && !isBoxMode ? { boxWidth: val, boxHeight: val } : { boxWidth: val })
                  }
                  style={{ flex: 1, height: '100%' }}
                  inputStyle={{ fontSize: 13.5, textAlign: 'center' }}
                />
                <span style={{ fontSize: 11.5, color: '#AAB5C5' }}>×</span>
                <NumericField
                  value={Math.max(1, Math.round(grid.boxHeight))}
                  min={1}
                  max={grid.unit === 'box' ? 80 : 2000}
                  ariaLabel="Box height"
                  onChange={(val) =>
                    onUpdateGrid(squareLock && !isBoxMode ? { boxWidth: val, boxHeight: val } : { boxHeight: val })
                  }
                  style={{ flex: 1, height: '100%' }}
                  inputStyle={{ fontSize: 13.5, textAlign: 'center' }}
                />
              </div>

              <button
                type="button"
                onClick={togglePopup('box_unit')}
                aria-label="Box size unit"
                style={{
                  flex: 0.78,
                  border: 'none',
                  background: '#080F1C',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 7px',
                  fontSize: 13,
                  cursor: 'pointer'
                }}
              >
                <span>{grid.unit}</span>
                <span style={{ fontSize: 9 }}>▼</span>
              </button>
            </div>

            {openPopup === 'box_unit' && (
              <BluePopupMenu
                options={GRID_UNIT_OPTIONS.map((u) => ({ value: u, label: u }))}
                selectedValue={grid.unit}
                onSelect={(val) => {
                  if (val === 'box') setSquareLock(false);
                  onUpdateGrid({ unit: val as GridUnit });
                  setOpenPopup('none');
                }}
                style={{ right: 0, width: 108 }}
              />
            )}
          </div>

          <div style={{ flex: 0.9, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4, position: 'relative' }}>
            <span style={{ fontSize: 11, color: '#AAB5C5', paddingLeft: 2 }}>Diagonal</span>
            <button
              type="button"
              disabled={grid.lineStyle === 'point'}
              onClick={togglePopup('diagonal')}
              aria-label="Diagonal lines"
              style={{
                height: 42,
                borderRadius: 6,
                border: '1px solid #263449',
                background: grid.lineStyle === 'point' ? 'rgba(8,15,28,0.45)' : '#080F1C',
                color: grid.lineStyle === 'point' ? '#536176' : '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0 9px',
                fontSize: 13,
                cursor: grid.lineStyle === 'point' ? 'not-allowed' : 'pointer'
              }}
            >
              <span>{grid.lineStyle === 'point' ? 'Off' : grid.showDiagonals ? 'On' : 'Off'}</span>
              {grid.lineStyle !== 'point' && <span style={{ fontSize: 9 }}>▼</span>}
            </button>

            {openPopup === 'diagonal' && grid.lineStyle !== 'point' && (
              <BluePopupMenu
                options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]}
                selectedValue={grid.showDiagonals ? 'on' : 'off'}
                onSelect={(val) => {
                  const isOn = val === 'on';
                  onUpdateGrid({ showDiagonals: isOn });
                  if (!isOn && colorTarget === 'diagonal') setColorTarget('all');
                  setOpenPopup('none');
                }}
                style={{ right: 0, width: 96 }}
              />
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, width: 44, flexShrink: 0, position: 'relative' }}>
            <span style={{ fontSize: 11, color: '#AAB5C5', paddingLeft: 2 }}>Color</span>
            <button
              type="button"
              className="checkerboard-swatch"
              onClick={togglePopup('color')}
              aria-label="Grid line color"
              style={{
                height: 42,
                width: '100%',
                borderRadius: 6,
                border: '1px solid #536176',
                padding: 0,
                position: 'relative',
                overflow: 'hidden',
                cursor: 'pointer'
              }}
            >
              <span
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: (() => {
                    const rgb = hexToRgb(grid.colorHex);
                    return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${grid.opacity})`;
                  })()
                }}
              />
            </button>

            {openPopup === 'color' && (() => {
              const diagEnabled = grid.lineStyle !== 'point' && grid.showDiagonals;
              const visibleTabs: { id: 'all' | 'line' | 'diagonal' | 'label'; label: string }[] = [
                { id: 'all', label: 'All' },
                { id: 'line', label: 'Line' },
                ...(diagEnabled ? [{ id: 'diagonal' as const, label: 'Diagonal' }] : []),
                ...(grid.labelMode !== 'off' ? [{ id: 'label' as const, label: 'Label' }] : [])
              ];
              const effectiveTarget = visibleTabs.some((t) => t.id === colorTarget) ? colorTarget : 'all';
              const activeHex =
                effectiveTarget === 'diagonal'
                  ? (grid.diagonalColorHex ?? grid.colorHex)
                  : effectiveTarget === 'label'
                    ? (grid.labelColorHex ?? grid.colorHex)
                    : grid.colorHex;
              const activeOpacity =
                effectiveTarget === 'diagonal'
                  ? (grid.diagonalOpacity ?? grid.opacity)
                  : effectiveTarget === 'label'
                    ? (grid.labelOpacity ?? grid.opacity)
                    : grid.opacity;

              return (
                <ColorPickerPopup
                  colorHex={activeHex}
                  opacity={activeOpacity}
                  tabs={visibleTabs}
                  activeTab={effectiveTarget}
                  onSelectTab={(id) => setColorTarget(id as 'all' | 'line' | 'diagonal' | 'label')}
                  onChangeColor={(hex, nextAlpha) => {
                    if (effectiveTarget === 'all') {
                      onUpdateGrid({
                        colorHex: hex,
                        opacity: nextAlpha,
                        ...(grid.showDiagonals ? { diagonalColorHex: hex, diagonalOpacity: nextAlpha } : {}),
                        ...(grid.labelMode !== 'off' ? { labelColorHex: hex, labelOpacity: nextAlpha } : {})
                      });
                    } else if (effectiveTarget === 'line') {
                      onUpdateGrid({ colorHex: hex, opacity: nextAlpha });
                    } else if (effectiveTarget === 'diagonal') {
                      onUpdateGrid({ diagonalColorHex: hex, diagonalOpacity: nextAlpha });
                    } else {
                      onUpdateGrid({ labelColorHex: hex, labelOpacity: nextAlpha });
                    }
                  }}
                  onRequestEyedropper={() => {
                    setOpenPopup('none');
                    onOpenColorIdentifier?.();
                  }}
                  style={{
                    bottom: 48,
                    right: 0,
                    width: 'min(274px, calc(100vw - 24px))',
                    maxHeight: 'min(430px, calc(100dvh - 170px))',
                    overflowY: 'auto',
                    zIndex: 80
                  }}
                />
              );
            })()}
          </div>
        </div>

        {/* Row 3: Grid Opacity Slider */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 11.5, color: '#AAB5C5', whiteSpace: 'nowrap', width: 78 }}>
            Grid Opacity
          </span>
          <input
            type="range"
            className="grid-slider"
            min={0}
            max={1}
            step={0.01}
            value={grid.opacity}
            onChange={(e) => onUpdateGrid({ opacity: Number(e.target.value) })}
            aria-label="Grid opacity"
          />
          <span style={{ fontSize: 12, fontWeight: 600, color: '#FFFFFF', width: 38, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
            {Math.round(grid.opacity * 100)}%
          </span>
        </div>
      </div>
    </div>
  );
};
