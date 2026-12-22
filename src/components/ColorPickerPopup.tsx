import React, { useEffect, useRef, useState } from 'react';
import { Pipette } from 'lucide-react';
import { hexToRgb, hsvToRgb, rgbToHex, rgbToHsv } from '../utils/colorMath';

interface ColorPickerPopupProps {
  colorHex: string;
  opacity: number; // 0..1
  onChangeColor: (hex: string, opacity: number) => void;
  onRequestEyedropper?: () => void;
  tabs?: { id: string; label: string }[];
  activeTab?: string;
  onSelectTab?: (id: string) => void;
  style?: React.CSSProperties;
}

/** Exact 2x5 preset swatch grid matching the user's 3rd uploaded reference image */
const PRESET_SWATCHES = [
  '#000000', // Black
  '#ffffff', // White
  '#ff0000', // Red
  '#ffff00', // Yellow
  '#00ff00', // Green
  '#00ffff', // Cyan
  '#0000ff', // Blue
  '#ff00ff', // Magenta
  '#ffa500', // Orange
  '#87ceeb'  // Sky blue
];

export const ColorPickerPopup: React.FC<ColorPickerPopupProps> = ({
  colorHex,
  opacity,
  onChangeColor,
  onRequestEyedropper,
  tabs,
  activeTab,
  onSelectTab,
  style
}) => {
  const initialHsv = rgbToHsv(hexToRgb(colorHex));
  const [hsv, setHsv] = useState(initialHsv);
  const svRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const alphaRef = useRef<HTMLDivElement>(null);
  const activeDrag = useRef<'sv' | 'hue' | 'alpha' | null>(null);

  // Keep internal HSV synced when colorHex changes externally (only when not dragging)
  useEffect(() => {
    if (activeDrag.current) return;
    const next = rgbToHsv(hexToRgb(colorHex));
    setHsv((prev) => ({
      h: next.s < 0.01 ? prev.h : next.h,
      s: next.s,
      v: next.v
    }));
  }, [colorHex]);

  const emitFromHsv = (nextHsv: { h: number; s: number; v: number }, nextAlpha = opacity) => {
    setHsv(nextHsv);
    const hex = rgbToHex(hsvToRgb(nextHsv));
    onChangeColor(hex, nextAlpha);
  };

  const updateSv = (clientX: number, clientY: number) => {
    const el = svRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const s = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    emitFromHsv({ h: hsv.h, s, v });
  };

  const updateHue = (clientY: number) => {
    const el = hueRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const t = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    emitFromHsv({ h: t * 360, s: hsv.s, v: hsv.v });
  };

  const updateAlpha = (clientX: number) => {
    const el = alphaRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const a = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const hex = rgbToHex(hsvToRgb(hsv));
    onChangeColor(hex, Math.round(a * 100) / 100);
  };

  const handleEyedropper = async () => {
    // Use native EyeDropper API when available (Chrome/Edge)
    const eyeDropperCtor = (
      window as unknown as {
        EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
      }
    ).EyeDropper;
    if (eyeDropperCtor) {
      try {
        const result = await new eyeDropperCtor().open();
        const nextHsv = rgbToHsv(hexToRgb(result.sRGBHex));
        setHsv(nextHsv);
        onChangeColor(result.sRGBHex, opacity);
        return;
      } catch {
        // User cancelled or failed; fall back if provided
      }
    }
    onRequestEyedropper?.();
  };

  const pureHueCss = `hsl(${hsv.h}, 100%, 50%)`;
  const currentRgb = hsvToRgb(hsv);
  const currentRgba = `rgba(${currentRgb.r}, ${currentRgb.g}, ${currentRgb.b}, ${opacity})`;
  const solidCurrentCss = `rgb(${currentRgb.r}, ${currentRgb.g}, ${currentRgb.b})`;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onPointerMove={(e) => {
        if (activeDrag.current === 'sv') updateSv(e.clientX, e.clientY);
        else if (activeDrag.current === 'hue') updateHue(e.clientY);
        else if (activeDrag.current === 'alpha') updateAlpha(e.clientX);
      }}
      onPointerUp={() => {
        activeDrag.current = null;
      }}
      onPointerCancel={() => {
        activeDrag.current = null;
      }}
      style={{
        position: 'absolute',
        width: 268,
        padding: '10px 10px 12px',
        background: '#2a76d9',
        borderRadius: 6,
        boxShadow: '0 10px 30px rgba(0,0,0,0.48)',
        zIndex: 60,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        userSelect: 'none',
        touchAction: 'none',
        ...style
      }}
    >
      {/* Optional top tab strip (e.g. All | Line | Diagonal | Label matching Tab 3 ref image 6) */}
      {tabs && tabs.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${tabs.length}, 1fr)`,
            gap: 2,
            marginBottom: -2
          }}
        >
          {tabs.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab?.(tab.id)}
                style={{
                  height: 36,
                  border: 'none',
                  borderRadius: 2,
                  background: isSelected ? '#ffffff' : 'transparent',
                  color: isSelected ? '#111111' : '#ffffff',
                  fontSize: 13.5,
                  fontWeight: isSelected ? 500 : 400,
                  cursor: 'pointer'
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Top Row: 2D Saturation/Value Square + Vertical Hue Rainbow Bar */}
      <div style={{ display: 'flex', alignItems: 'stretch', gap: 12 }}>
        <div
          ref={svRef}
          onPointerDown={(e) => {
            activeDrag.current = 'sv';
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            updateSv(e.clientX, e.clientY);
          }}
          style={{
            position: 'relative',
            flex: 1,
            aspectRatio: '1 / 1',
            backgroundColor: pureHueCss,
            backgroundImage:
              'linear-gradient(to top, #000000, rgba(0,0,0,0)), linear-gradient(to right, #ffffff, rgba(255,255,255,0))',
            borderRadius: 2,
            cursor: 'crosshair'
          }}
        >
          {/* Circular selector handle */}
          <div
            style={{
              position: 'absolute',
              left: `${hsv.s * 100}%`,
              top: `${(1 - hsv.v) * 100}%`,
              transform: 'translate(-50%, -50%)',
              width: 18,
              height: 18,
              borderRadius: '50%',
              background: solidCurrentCss,
              border: '2px solid #ffffff',
              boxShadow: '0 0 0 1px rgba(0,0,0,0.45)',
              pointerEvents: 'none'
            }}
          />
        </div>

        {/* Vertical Hue Bar */}
        <div
          ref={hueRef}
          onPointerDown={(e) => {
            activeDrag.current = 'hue';
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            updateHue(e.clientY);
          }}
          style={{
            position: 'relative',
            width: 10,
            margin: '0 6px',
            borderRadius: 5,
            background:
              'linear-gradient(to bottom, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
            cursor: 'ns-resize'
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: `${(hsv.h / 360) * 100}%`,
              transform: 'translate(-50%, -50%)',
              width: 18,
              height: 18,
              borderRadius: '50%',
              background: '#ffffff',
              boxShadow: '0 1px 4px rgba(0,0,0,0.45)',
              pointerEvents: 'none'
            }}
          />
        </div>
      </div>

      {/* Middle Row: Checkerboard Alpha/Opacity Slider + White Eyedropper Icon */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div
          ref={alphaRef}
          className="checkerboard-swatch"
          onPointerDown={(e) => {
            activeDrag.current = 'alpha';
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            updateAlpha(e.clientX);
          }}
          style={{
            position: 'relative',
            flex: 1,
            height: 9,
            borderRadius: 5,
            cursor: 'ew-resize'
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: 5,
              background: `linear-gradient(to right, rgba(${currentRgb.r},${currentRgb.g},${currentRgb.b},0) 0%, ${solidCurrentCss} 100%)`
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: `${opacity * 100}%`,
              top: '50%',
              transform: 'translate(-50%, -50%)',
              width: 18,
              height: 18,
              borderRadius: '50%',
              background: '#ffffff',
              boxShadow: '0 1px 4px rgba(0,0,0,0.45)',
              pointerEvents: 'none'
            }}
          />
        </div>

        <button
          type="button"
          onClick={handleEyedropper}
          title="Pick color from image"
          aria-label="Pick color with eyedropper"
          style={{
            background: 'transparent',
            border: 'none',
            color: '#ffffff',
            padding: 2,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <Pipette size={18} strokeWidth={2.1} />
        </button>
      </div>

      {/* Bottom Row: Large Live Preview Swatch + 2x5 Preset Swatch Grid */}
      <div style={{ display: 'flex', alignItems: 'stretch', gap: 12 }}>
        {/* Live Preview Swatch */}
        <div
          className="checkerboard-swatch"
          style={{
            position: 'relative',
            width: 56,
            height: 56,
            flexShrink: 0,
            borderRadius: 2,
            border: '1px solid rgba(255,255,255,0.55)',
            overflow: 'hidden'
          }}
        >
          <div style={{ position: 'absolute', inset: 0, background: currentRgba }} />
        </div>

        {/* 2 rows × 5 cols Preset Color Swatches */}
        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: 'repeat(5, 1fr)',
            gridTemplateRows: 'repeat(2, 1fr)',
            gap: 7
          }}
        >
          {PRESET_SWATCHES.map((swatchHex) => {
            const isSelected = colorHex.toLowerCase() === swatchHex && opacity > 0.9;
            return (
              <button
                key={swatchHex}
                type="button"
                aria-label={`Select color ${swatchHex}`}
                onClick={() => {
                  const nextHsv = rgbToHsv(hexToRgb(swatchHex));
                  setHsv((prev) => ({
                    h: nextHsv.s < 0.01 ? prev.h : nextHsv.h,
                    s: nextHsv.s,
                    v: nextHsv.v
                  }));
                  onChangeColor(swatchHex, 1);
                }}
                style={{
                  padding: 0,
                  borderRadius: 2,
                  border: isSelected ? '2px solid #ffffff' : '1px solid rgba(255,255,255,0.55)',
                  background: swatchHex,
                  cursor: 'pointer'
                }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};
