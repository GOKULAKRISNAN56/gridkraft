import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Project } from '../types/project';
import { PIGMENT_PALETTES } from '../data/pigments';
import {
  deltaE2000,
  deltaEToMatchPercent,
  RgbColor,
  rgbToHex,
  rgbToHsl,
  rgbToLab
} from '../utils/colorMath';
import { buildFilterCss } from '../utils/filterCss';

interface ColorIdentifierModalProps {
  project: Project;
  onClose: () => void;
}

export const ColorIdentifierModal: React.FC<ColorIdentifierModalProps> = ({
  project,
  onClose
}) => {
  const imageWrapRef = useRef<HTMLDivElement>(null);
  const samplerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [wrapSize, setWrapSize] = useState({ w: 300, h: 420 });
  const [samplePos, setSamplePos] = useState({ x: 0.5, y: 0.45 });
  const [sampledRgb, setSampledRgb] = useState<RgbColor>({ r: 220, g: 176, b: 149 });
  const [paletteId, setPaletteId] = useState<string>(PIGMENT_PALETTES[0].id);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const draggingRef = useRef(false);

  // Track exact rendered preview box size so quarter-turn & straighten transforms match pixel sampling
  useEffect(() => {
    const el = imageWrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setWrapSize({ w: Math.max(1, r.width), h: Math.max(1, r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Render cropped & filtered image to an offscreen canvas buffer once for exact pixel sampling
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const { canvas: c, adjustments } = project;
      const buf = document.createElement('canvas');
      const bw = 420;
      const bh = Math.max(120, Math.round(bw / (c.widthMm / c.heightMm)));
      buf.width = bw;
      buf.height = bh;
      const ctx = buf.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, bw, bh);
      ctx.filter = buildFilterCss(adjustments);
      ctx.save();
      const cropW = Math.max(0.05, c.cropRect.right - c.cropRect.left);
      const cropH = Math.max(0.05, c.cropRect.bottom - c.cropRect.top);
      const drawW = bw / cropW;
      const drawH = bh / cropH;
      const dx = -c.cropRect.left * drawW;
      const dy = -c.cropRect.top * drawH;
      const isQuarter = c.quarterTurns % 2 === 1;
      const effW = isQuarter ? img.height : img.width;
      const effH = isQuarter ? img.width : img.height;
      const imgAspect = effW / Math.max(1, effH);
      const dstAspect = drawW / Math.max(1, drawH);
      const fineRad = (Math.abs(c.rotationDeg) * Math.PI) / 180;
      const straightenScale = Math.cos(fineRad) + Math.sin(fineRad) * Math.max(dstAspect, 1 / dstAspect);
      let coverW = drawW;
      let coverH = drawH;
      if (imgAspect > dstAspect) coverW = drawH * imgAspect;
      else coverH = drawW / imgAspect;
      ctx.translate(dx + drawW / 2, dy + drawH / 2);
      ctx.scale(c.flipHorizontal ? -1 : 1, 1);
      ctx.rotate(((c.quarterTurns * 90 + c.rotationDeg) * Math.PI) / 180);
      ctx.scale(straightenScale, straightenScale);
      if (isQuarter) {
        ctx.drawImage(img, -coverH / 2, -coverW / 2, coverH, coverW);
      } else {
        ctx.drawImage(img, -coverW / 2, -coverH / 2, coverW, coverH);
      }
      ctx.restore();

      samplerCanvasRef.current = buf;
      readPixel(0.5, 0.45);
    };
    img.src = project.sourceDataUrl;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.sourceDataUrl, project.canvas, project.adjustments]);

  const readPixel = (nx: number, ny: number) => {
    const buf = samplerCanvasRef.current;
    if (!buf) return;
    const ctx = buf.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const px = Math.max(0, Math.min(buf.width - 1, Math.round(nx * (buf.width - 1))));
    const py = Math.max(0, Math.min(buf.height - 1, Math.round(ny * (buf.height - 1))));
    const data = ctx.getImageData(px, py, 1, 1).data;
    setSampledRgb({ r: data[0], g: data[1], b: data[2] });
  };

  const updatePointer = (clientX: number, clientY: number) => {
    const el = imageWrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    setSamplePos({ x: nx, y: ny });
    readPixel(nx, ny);
  };

  const hex = useMemo(() => rgbToHex(sampledRgb), [sampledRgb]);
  const hsl = useMemo(() => rgbToHsl(sampledRgb), [sampledRgb]);
  const palette = useMemo(
    () => PIGMENT_PALETTES.find((p) => p.id === paletteId) ?? PIGMENT_PALETTES[0],
    [paletteId]
  );

  const bestMatch = useMemo(() => {
    const targetLab = rgbToLab(sampledRgb);
    let best = palette.colors[0];
    let minDe = Infinity;
    for (const c of palette.colors) {
      const de = deltaE2000(targetLab, c.lab);
      if (de < minDe) {
        minDe = de;
        best = c;
      }
    }
    return {
      entry: best,
      matchPercent: deltaEToMatchPercent(minDe)
    };
  }, [sampledRgb, palette]);

  const copyValue = (text: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => { });
    }
    setCopiedText(text);
    window.setTimeout(() => setCopiedText(null), 1100);
  };

  const { canvas: c, adjustments } = project;
  const cropW = Math.max(0.05, c.cropRect.right - c.cropRect.left);
  const cropH = Math.max(0.05, c.cropRect.bottom - c.cropRect.top);
  const aspect = c.widthMm / c.heightMm;
  const isQuarterTurned = c.quarterTurns % 2 === 1;
  const photoW = wrapSize.w / cropW;
  const photoH = wrapSize.h / cropH;
  const photoLeft = (-c.cropRect.left / cropW) * wrapSize.w;
  const photoTop = (-c.cropRect.top / cropH) * wrapSize.h;
  const photoAspect = photoW / Math.max(1, photoH);
  const fineRad = (Math.abs(c.rotationDeg) * Math.PI) / 180;
  const straightenScale = Math.cos(fineRad) + Math.sin(fineRad) * Math.max(photoAspect, 1 / photoAspect);

  return (
    <div
      className="modal-backdrop"
      style={{ background: '#ffffff', color: '#111111', userSelect: 'none' }}
    >
      {/* Top Close Button (X) */}
      <div
        style={{
          height: 48,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          padding: '0 10px'
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Color Identifier"
          style={{
            background: 'transparent',
            border: 'none',
            color: '#111111',
            padding: 6,
            cursor: 'pointer',
            display: 'flex'
          }}
        >
          <X size={28} strokeWidth={2.5} />
        </button>
      </div>

      {/* Main image stage with draggable sampling ring + crosshair */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '8px 24px 20px',
          overflow: 'hidden'
        }}
      >
        <div
          ref={imageWrapRef}
          onPointerDown={(e) => {
            draggingRef.current = true;
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            updatePointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            updatePointer(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: 340,
            maxHeight: '100%',
            aspectRatio: `${aspect}`,
            overflow: 'hidden',
            cursor: 'crosshair',
            touchAction: 'none',
            background: '#000000'
          }}
        >
          {/* Image — matches offscreen pixel sampler identically (quarter-turn, flip, straighten) */}
          <div
            style={{
              position: 'absolute',
              left: photoLeft,
              top: photoTop,
              width: photoW,
              height: photoH,
              overflow: 'hidden'
            }}
          >
            <img
              src={project.sourceDataUrl}
              alt={project.title}
              draggable={false}
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: isQuarterTurned ? photoH : photoW,
                height: isQuarterTurned ? photoW : photoH,
                objectFit: 'cover',
                filter: buildFilterCss(adjustments),
                display: 'block',
                transform: `translate(-50%, -50%) scaleX(${c.flipHorizontal ? -1 : 1}) rotate(${c.quarterTurns * 90 + c.rotationDeg}deg) scale(${straightenScale.toFixed(4)})`,
                transformOrigin: 'center center'
              }}
            />
          </div>

          {/* Colored circular sampling ring + crosshair reticle matching Ref Page 7 */}
          <div
            style={{
              position: 'absolute',
              left: `${samplePos.x * 100}%`,
              top: `${samplePos.y * 100}%`,
              transform: 'translate(-50%, -50%)',
              width: 96,
              height: 96,
              borderRadius: '50%',
              border: `5px solid ${hex}`,
              boxShadow: '0 0 0 1.5px rgba(0,0,0,0.28), inset 0 0 0 1px rgba(0,0,0,0.18)',
              pointerEvents: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            {/* Crosshair */}
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <circle cx="8" cy="8" r="4.5" stroke="#111" strokeWidth="1.2" />
              <line x1="8" y1="0" x2="8" y2="5" stroke="#111" strokeWidth="1.2" />
              <line x1="8" y1="11" x2="8" y2="16" stroke="#111" strokeWidth="1.2" />
              <line x1="0" y1="8" x2="5" y2="8" stroke="#111" strokeWidth="1.2" />
              <line x1="11" y1="8" x2="16" y2="8" stroke="#111" strokeWidth="1.2" />
            </svg>
          </div>
        </div>
      </div>

      {/* Bottom Readout Panel matching Ref Page 7 */}
      <div style={{ borderTop: '1px solid #d4d4d4', background: '#ffffff' }}>
        {/* Row 1: Swatch + HEX + RGB + HSL */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px 10px',
            padding: '10px 14px',
            borderBottom: '1px solid #e0e0e0',
            fontSize: 12.5
          }}
        >
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 2,
              background: hex,
              border: '1px solid rgba(0,0,0,0.18)',
              flexShrink: 0
            }}
          />
          <button
            type="button"
            onClick={() => copyValue(hex)}
            style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 12.5, color: '#222' }}
            title="Tap to copy HEX"
          >
            {hex}
          </button>
          <button
            type="button"
            onClick={() => copyValue(`rgb(${sampledRgb.r},${sampledRgb.g},${sampledRgb.b})`)}
            style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 12, color: '#333' }}
            title="Tap to copy RGB"
          >
            rgb({sampledRgb.r},{sampledRgb.g},{sampledRgb.b})
          </button>
          <button
            type="button"
            onClick={() => copyValue(`hsl(${hsl.h},${hsl.s}%,${hsl.l}%)`)}
            style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 12, color: '#333' }}
            title="Tap to copy HSL"
          >
            hsl({hsl.h},{hsl.s}%,{hsl.l}%)
          </button>
        </div>

        {copiedText && (
          <div
            style={{
              textAlign: 'center',
              fontSize: 11,
              color: '#1976d2',
              padding: '2px 0',
              background: '#eef5fd'
            }}
          >
            Copied {copiedText}
          </div>
        )}

        {/* Row 2: 3-column Pigment Brand Matcher (Polychromos / Burnt Ochre / Match %) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1.25fr 1.25fr 0.72fr',
            alignItems: 'stretch',
            minHeight: 62
          }}
        >
          {/* Col 1: Brand / Set dropdown */}
          <div
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 10px',
              borderRight: '1px solid #d4d4d4'
            }}
          >
            <div style={{ lineHeight: 1.28, pointerEvents: 'none' }}>
              <div style={{ fontSize: 13.5, fontWeight: 600 }}>{palette.brand}</div>
              <div style={{ fontSize: 10.5, color: '#666' }}>{palette.setLabel}</div>
            </div>
            <span style={{ fontSize: 10, color: '#333' }}>▼</span>
            <select
              aria-label="Select pigment brand palette"
              value={paletteId}
              onChange={(e) => setPaletteId(e.target.value)}
              style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
            >
              {PIGMENT_PALETTES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.brand} — {p.setLabel}
                </option>
              ))}
            </select>
          </div>

          {/* Col 2: Matched Pigment Name & Code */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              padding: '8px 10px',
              borderRight: '1px solid #d4d4d4',
              lineHeight: 1.28
            }}
          >
            <div style={{ fontSize: 13.5, fontWeight: 600 }}>{bestMatch.entry.name}</div>
            <div style={{ fontSize: 11, color: '#666' }}>
              {bestMatch.entry.code}
              {bestMatch.entry.lightfastness}
            </div>
          </div>

          {/* Col 3: Swatch + Match % */}
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div
              style={{
                flex: 1,
                background: bestMatch.entry.hex,
                borderBottom: '1px solid rgba(0,0,0,0.08)'
              }}
            />
            <div
              style={{
                textAlign: 'center',
                fontSize: 11.5,
                fontWeight: 600,
                padding: '3px 0',
                color: '#222'
              }}
            >
              {bestMatch.matchPercent.toFixed(1)} %
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
