import React, { useEffect, useRef, useState } from 'react';
import { Check, RefreshCw, X } from 'lucide-react';

interface CalibrateRealSizeModalProps {
  currentFactor: number;
  onCalibrate: (newFactor: number) => void;
  onRestore: () => void;
  onClose: () => void;
}

/** Custom diagonal ruler icon matching reference black bottom bar */
const RulerSmallIcon: React.FC = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="8.5" y="2.5" width="7" height="19" rx="1.4" transform="rotate(-45 12 12)" />
    <line x1="9.4" y1="6.7" x2="7.7" y2="8.4" />
    <line x1="11.7" y1="9" x2="10" y2="10.7" />
    <line x1="14" y1="11.3" x2="12.3" y2="13" />
    <line x1="16.3" y1="13.6" x2="14.6" y2="15.3" />
  </svg>
);

export const CalibrateRealSizeModal: React.FC<CalibrateRealSizeModalProps> = ({
  currentFactor,
  onCalibrate,
  onRestore,
  onClose
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 390, h: 660 });
  const [measuredCm, setMeasuredCm] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setBox({ w: Math.max(200, r.width), h: Math.max(200, r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Diagonal line coordinates spanning bottom-left -> top-right with crisp perpendicular T-caps
  const x1 = box.w * 0.1;
  const y1 = box.h * 0.9;
  const x2 = box.w * 0.9;
  const y2 = box.h * 0.1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lineLengthPx = Math.hypot(dx, dy);
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

  // Unit normal pointing toward upper-left for end caps & parallel label
  const nx = -dy / Math.max(1, lineLengthPx);
  const ny = dx / Math.max(1, lineLengthPx);
  const capHalf = 6;
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;
  const labelOffset = 22;
  const labelX = midX - nx * labelOffset;
  const labelY = midY - ny * labelOffset;

  // Pre-fill current expected length in cm as placeholder hint
  const defaultPxPerMm = 96 / 25.4;
  const expectedCm = (lineLengthPx / (defaultPxPerMm * Math.max(0.2, currentFactor) * 10)).toFixed(1);

  const handleApplyCalibrate = () => {
    const val = parseFloat(measuredCm);
    if (!Number.isFinite(val) || val <= 0) {
      setError(true);
      return;
    }
    const measuredMm = val * 10;
    const truePxPerMm = lineLengthPx / measuredMm;
    const factor = Math.max(0.3, Math.min(3.0, truePxPerMm / defaultPxPerMm));
    onCalibrate(factor);
  };

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        background: '#ffffff',
        zIndex: 80,
        display: 'flex',
        flexDirection: 'column',
        userSelect: 'none'
      }}
    >
      {/* Pure white canvas with diagonal black measurement line & perpendicular T end-caps */}
      <div
        ref={stageRef}
        style={{
          flex: 1,
          position: 'relative',
          background: '#ffffff',
          overflow: 'hidden'
        }}
      >
        <svg
          width={box.w}
          height={box.h}
          style={{ display: 'block', width: '100%', height: '100%' }}
        >
          {/* Main diagonal measurement line */}
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="#000000"
            strokeWidth="1.8"
          />
          {/* Bottom-left end cap */}
          <line
            x1={x1 - nx * capHalf}
            y1={y1 - ny * capHalf}
            x2={x1 + nx * capHalf}
            y2={y1 + ny * capHalf}
            stroke="#000000"
            strokeWidth="1.8"
          />
          {/* Top-right end cap */}
          <line
            x1={x2 - nx * capHalf}
            y1={y2 - ny * capHalf}
            x2={x2 + nx * capHalf}
            y2={y2 + ny * capHalf}
            stroke="#000000"
            strokeWidth="1.8"
          />
          {/* Rotated instruction text parallel along diagonal */}
          <text
            x={labelX}
            y={labelY}
            textAnchor="middle"
            dominantBaseline="central"
            transform={`rotate(${angleDeg} ${labelX} ${labelY})`}
            fill="#111111"
            fontSize="15"
            fontWeight="400"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            Measure this line using a ruler
          </text>
        </svg>

        {/* Mobile-friendly Close / Cancel button (preserves current calibration) */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Cancel calibration"
          title="Close"
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            width: 38,
            height: 38,
            borderRadius: '50%',
            border: '1px solid rgba(0,0,0,0.14)',
            background: 'rgba(255,255,255,0.92)',
            color: '#111111',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 2px 8px rgba(0,0,0,0.14)',
            cursor: 'pointer',
            zIndex: 10
          }}
        >
          <X size={20} strokeWidth={2.4} />
        </button>
      </div>

      {/* Pure black bottom control panel matching reference screenshot */}
      <div
        style={{
          background: '#000000',
          padding: '14px 10px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          color: '#ffffff'
        }}
      >
        {/* Row 1: Ruler icon + "Enter measured length" + [ input | cm ] box */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <RulerSmallIcon />
            <span style={{ fontSize: 14.5, color: '#ffffff' }}>
              Enter measured length
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'stretch',
              height: 44,
              width: 112,
              borderRadius: 5,
              border: error ? '1.5px solid #ff5252' : '1px solid #8c8c8c',
              overflow: 'hidden',
              background: '#000000',
              flexShrink: 0
            }}
          >
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={measuredCm}
              placeholder={String(Math.round(Number(expectedCm)))}
              onChange={(e) => {
                setMeasuredCm(e.target.value.replace(/\D/g, ''));
                if (error) setError(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleApplyCalibrate();
                  return;
                }
                const allowed = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Home', 'End'];
                if (!e.ctrlKey && !e.metaKey && !allowed.includes(e.key) && !/^[0-9]$/.test(e.key)) {
                  e.preventDefault();
                }
              }}
              aria-label="Measured length in centimeters"
              style={{
                flex: 1,
                minWidth: 0,
                border: 'none',
                borderRight: '1px solid #8c8c8c',
                background: '#000000',
                color: '#ffffff',
                fontSize: 15,
                textAlign: 'right',
                padding: '0 8px',
                outline: 'none'
              }}
            />
            <span
              style={{
                width: 34,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 14,
                color: '#ffffff'
              }}
            >
              cm
            </span>
          </div>
        </div>

        {/* Row 2: [ Restore ] | [ Calibrate ] */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 10
          }}
        >
          <button
            type="button"
            onClick={onRestore}
            style={{
              height: 44,
              borderRadius: 5,
              border: '1px solid #8c8c8c',
              background: '#000000',
              color: '#ffffff',
              fontSize: 14.5,
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={18} strokeWidth={2} />
            <span>Restore</span>
          </button>

          <button
            type="button"
            onClick={handleApplyCalibrate}
            style={{
              height: 44,
              borderRadius: 5,
              border: '1px solid #8c8c8c',
              background: '#000000',
              color: '#ffffff',
              fontSize: 14.5,
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              cursor: 'pointer'
            }}
          >
            <Check size={20} strokeWidth={2.2} />
            <span>Calibrate</span>
          </button>
        </div>
      </div>
    </div>
  );
};
