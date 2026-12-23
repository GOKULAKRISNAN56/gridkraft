import React, { useRef, useState } from 'react';
import { Check, Contrast, Droplets, LucideIcon, Palette, RotateCcw, Sun } from 'lucide-react';
import { AdjustmentsState, DEFAULT_ADJUSTMENTS, Project, ViewportState } from '../types/project';
import { AppTheme } from '../data/themes';
import { normalizeAngleDeltaDeg, zoomViewportAtPoint } from '../utils/cropMath';
import { EditorCanvasView } from './EditorCanvasView';
import { StickyEdgeLabels } from './StickyEdgeLabels';

interface AdjustmentsTabProps {
  project: Project;
  theme: AppTheme;
  onUpdateAdjustments: (patch: Partial<AdjustmentsState>) => void;
  onUpdateViewport: (patch: Partial<ViewportState>) => void;
}

const DarkCheckbox: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
}> = ({ checked, onChange, ariaLabel }) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={() => onChange(!checked)}
    style={{
      width: 22,
      height: 22,
      borderRadius: 5,
      border: checked ? '2px solid #2583F5' : '2px solid #536176',
      background: checked ? '#2583F5' : '#080F1C',
      color: '#FFFFFF',
      padding: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      cursor: 'pointer',
      flexShrink: 0
    }}
  >
    {checked && <Check size={14} strokeWidth={3} />}
  </button>
);

const CenterZeroSlider: React.FC<{
  id: string;
  min: number;
  max: number;
  step: number;
  value: number;
  displayValue: string;
  onChange: (val: number) => void;
}> = ({ id, min, max, step, value, displayValue, onChange }) => {
  const [isActive, setIsActive] = useState(false);
  const span = max - min;
  const pct = Math.max(0, Math.min(100, ((value - min) / span) * 100));
  const zeroPct = Math.max(0, Math.min(100, ((0 - min) / span) * 100));
  const fillLeftPct = Math.min(pct, zeroPct);
  const fillWidthPct = Math.abs(pct - zeroPct);

  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', height: 28, overflow: 'visible' }}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          height: 4,
          borderRadius: 2,
          background: '#536176',
          pointerEvents: 'none'
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 10,
          right: 10,
          height: 4,
          pointerEvents: 'none',
          overflow: 'visible'
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: `${fillLeftPct}%`,
            width: `${fillWidthPct}%`,
            height: 4,
            borderRadius: 2,
            background: '#2583F5'
          }}
        />
        {isActive && (
          <div
            style={{
              position: 'absolute',
              left: `${pct}%`,
              top: -26,
              transform: 'translateX(-50%)',
              padding: '2px 7px',
              borderRadius: 6,
              background: '#2583F5',
              color: '#FFFFFF',
              fontSize: 11,
              fontWeight: 600,
              lineHeight: 1.3,
              whiteSpace: 'nowrap',
              pointerEvents: 'none'
            }}
          >
            {displayValue}
          </div>
        )}
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onPointerDown={() => setIsActive(true)}
        onPointerUp={() => setIsActive(false)}
        onPointerCancel={() => setIsActive(false)}
        onFocus={() => setIsActive(true)}
        onBlur={() => setIsActive(false)}
        onChange={(e) => {
          setIsActive(true);
          onChange(Number(e.target.value));
        }}
        className="adj-center-slider"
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
  );
};

export const AdjustmentsTab: React.FC<AdjustmentsTabProps> = ({
  project,
  onUpdateAdjustments,
  onUpdateViewport
}) => {
  const { adjustments, canvas, viewport } = project;
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageBox, setStageBox] = useState({ w: 388, h: 460 });
  const dragRef = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{
    dist: number;
    midX: number;
    midY: number;
    lastAngleDeg: number;
    start: { scale: number; offsetX: number; offsetY: number };
  } | null>(null);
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

  const handlePointerDown = (e: React.PointerEvent) => {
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

  const sliders: {
    key: 'brightness' | 'contrast' | 'saturation' | 'hue';
    label: string;
    Icon: LucideIcon;
    min: number;
    max: number;
    step: number;
    format: (v: number) => string;
  }[] = [
      { key: 'brightness', label: 'Brightness', Icon: Sun, min: -1, max: 1, step: 0.01, format: (v) => `${Math.round(v * 100)}` },
      { key: 'contrast', label: 'Contrast', Icon: Contrast, min: -1, max: 1, step: 0.01, format: (v) => `${Math.round(v * 100)}` },
      { key: 'saturation', label: 'Saturation', Icon: Droplets, min: -1, max: 1, step: 0.01, format: (v) => `${Math.round(v * 100)}` },
      { key: 'hue', label: 'Hue', Icon: Palette, min: -180, max: 180, step: 1, format: (v) => `${Math.round(v)}°` }
    ];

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
        style={{
          background: '#111C2E',
          padding: '14px 16px 16px',
          gap: 12,
          color: '#FFFFFF'
        }}
      >
        {sliders.map(({ key, label, Icon, min, max, step, format }) => {
          const valText = format(adjustments[key]);
          return (
            <div
              key={key}
              style={{
                display: 'grid',
                gridTemplateColumns: '104px 1fr 44px',
                alignItems: 'center',
                gap: 10
              }}
            >
              <label
                htmlFor={`adj-${key}`}
                title="Double-tap to reset to 0"
                onDoubleClick={() => onUpdateAdjustments({ [key]: 0 })}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  fontSize: 13,
                  fontWeight: 500,
                  color: '#FFFFFF',
                  cursor: 'pointer',
                  userSelect: 'none'
                }}
              >
                <Icon size={15} color="#2583F5" />
                <span>{label}</span>
              </label>

              <CenterZeroSlider
                id={`adj-${key}`}
                min={min}
                max={max}
                step={step}
                value={adjustments[key]}
                displayValue={valText}
                onChange={(val) => onUpdateAdjustments({ [key]: val })}
              />

              <span
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: '#AAB5C5',
                  textAlign: 'right',
                  fontVariantNumeric: 'tabular-nums'
                }}
              >
                {valText}
              </span>
            </div>
          );
        })}

        {/* Grayscale, Invert & Reset button */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            paddingTop: 6,
            borderTop: '1px solid #263449'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <div
              onClick={() => onUpdateAdjustments({ grayscale: !adjustments.grayscale })}
              style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}
            >
              <DarkCheckbox
                checked={adjustments.grayscale}
                onChange={(v) => onUpdateAdjustments({ grayscale: v })}
                ariaLabel="Grayscale"
              />
              <span>Grayscale</span>
            </div>

            <div
              onClick={() => onUpdateAdjustments({ invert: !adjustments.invert })}
              style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}
            >
              <DarkCheckbox
                checked={adjustments.invert}
                onChange={(v) => onUpdateAdjustments({ invert: v })}
                ariaLabel="Invert"
              />
              <span>Invert</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onUpdateAdjustments({ ...DEFAULT_ADJUSTMENTS })}
            title="Reset all adjustments"
            style={{
              height: 34,
              padding: '0 11px',
              borderRadius: 7,
              border: '1px solid #263449',
              background: '#080F1C',
              color: '#FFFFFF',
              fontSize: 12,
              fontWeight: 500,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              cursor: 'pointer'
            }}
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
};
