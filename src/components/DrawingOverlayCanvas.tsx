import React, { useEffect, useRef } from 'react';
import { DrawingStroke } from '../types/project';

interface DrawingOverlayCanvasProps {
  strokes: DrawingStroke[];
  activeStroke?: DrawingStroke | null;
  width: number;
  height: number;
}

/**
 * Renders normalized (0..1) pen, line, and eraser strokes on a dedicated transparent
 * canvas layer so eraser strokes cleanly remove marks without erasing the photo or grid.
 */
export const DrawingOverlayCanvas: React.FC<DrawingOverlayCanvasProps> = ({
  strokes,
  activeStroke,
  width,
  height
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el || width <= 0 || height <= 0) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.max(1, Math.round(width * dpr));
    const ph = Math.max(1, Math.round(height * dpr));
    if (el.width !== pw || el.height !== ph) {
      el.width = pw;
      el.height = ph;
    }

    const ctx = el.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pw, ph);

    const all = activeStroke ? [...strokes, activeStroke] : strokes;
    if (all.length === 0) return;

    ctx.scale(dpr, dpr);
    const strokeScale = Math.max(0.5, Math.min(width, height) / 340);

    for (const stroke of all) {
      if (stroke.points.length === 0) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(1, stroke.widthPx * strokeScale);

      if (stroke.tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.fillStyle = 'rgba(0,0,0,1)';
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = stroke.color;
        ctx.fillStyle = stroke.color;
      }

      if (stroke.points.length === 1) {
        const pt = stroke.points[0];
        ctx.beginPath();
        ctx.arc(pt.x * width, pt.y * height, Math.max(1, (stroke.widthPx * strokeScale) / 2), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(stroke.points[0].x * width, stroke.points[0].y * height);
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(stroke.points[i].x * width, stroke.points[i].y * height);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }, [strokes, activeStroke, width, height]);

  if (strokes.length === 0 && !activeStroke) return null;

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 8
      }}
    />
  );
};
