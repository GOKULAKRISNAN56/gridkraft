import React, { useEffect, useRef, useState } from 'react';
import { CameraOff } from 'lucide-react';
import { CanvasState, EditorTab, GridState, Project } from '../types/project';
import { AppTheme } from '../data/themes';
import { EditorCanvasView } from './EditorCanvasView';
import { ToolsActionBar } from './ToolsActionBar';
import { BottomNavBar } from './BottomNavBar';
import { FitFillControls } from './FitFillControls';

interface CompareCameraModalProps {
  project: Project;
  theme: AppTheme;
  onUpdateGrid: (patch: Partial<GridState>) => void;
  onUpdateCanvas: (patch: Partial<CanvasState>) => void;
  onClose: () => void;
  onFindColour: () => void;
  onSelectTab: (tab: EditorTab) => void;
}

export const CompareCameraModal: React.FC<CompareCameraModalProps> = ({
  project,
  theme,
  onUpdateGrid,
  onUpdateCanvas,
  onClose,
  onFindColour,
  onSelectTab
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [opacity, setOpacity] = useState(0.42);
  const [isLocked, setIsLocked] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);
  const dragRef = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera API unavailable on this device/browser.');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        if (!cancelled) {
          setCameraError('Camera permission denied or no camera found. Showing sketchbook preview backdrop.');
        }
      }
    }

    startCamera();
    return () => {
      cancelled = true;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const handleToggleHideGrid = () => {
    onUpdateGrid({ visible: !project.grid.visible });
  };

  return (
    <div className="modal-backdrop" style={{ background: '#2b241d' }}>
      {/* Live Camera / Desk Preview Area */}
      <div
        onPointerDown={(e) => {
          if (isLocked) return;
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          dragRef.current = { sx: e.clientX, sy: e.clientY, ox: offset.x, oy: offset.y };
        }}
        onPointerMove={(e) => {
          if (isLocked || !dragRef.current) return;
          setOffset({
            x: dragRef.current.ox + (e.clientX - dragRef.current.sx),
            y: dragRef.current.oy + (e.clientY - dragRef.current.sy)
          });
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onWheel={(e) => {
          if (isLocked) return;
          setScale((s) => Math.max(0.4, Math.min(4, s * (e.deltaY < 0 ? 1.08 : 0.92))));
        }}
        style={{
          flex: 1,
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          touchAction: 'none'
        }}
      >
        {/* Background video feed */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover'
          }}
        />

        {/* Fallback desk + blank sketchbook sheet if camera unavailable */}
        {cameraError && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(135deg, #6b5340 0%, #86684f 45%, #5c4635 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <div
              style={{
                width: '72%',
                height: '66%',
                background: '#f5f2eb',
                borderRadius: 4,
                boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
                borderLeft: '10px solid #dcd7cc'
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 12,
                left: 12,
                right: 12,
                padding: '6px 10px',
                borderRadius: 6,
                background: 'rgba(0,0,0,0.65)',
                color: '#fff',
                fontSize: 11,
                display: 'flex',
                alignItems: 'center',
                gap: 6
              }}
            >
              <CameraOff size={14} />
              <span>{cameraError}</span>
            </div>
          </div>
        )}

        {/* Semi-transparent Reference Image + Grid Overlay */}
        <div
          style={{
            position: 'relative',
            zIndex: 10,
            opacity,
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
            pointerEvents: 'none'
          }}
        >
          <EditorCanvasView
            project={project}
            showGrid={true}
            showBorderFrame={false}
            maxWidth={290}
            maxHeight={460}
          />
        </div>

        {/* Floating Blue Opacity Slider Pill matching Ref Page 6 */}
        <FitFillControls
          project={project}
          onUpdateCanvas={onUpdateCanvas}
          onAfterApply={() => {
            setScale(1);
            setOffset({ x: 0, y: 0 });
          }}
          style={{ position: 'absolute', top: 10, right: 10 }}
        />

        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            bottom: 18,
            left: '50%',
            transform: 'translateX(-50%)',
            width: '56%',
            minWidth: 190,
            maxWidth: 260,
            height: 44,
            borderRadius: 6,
            background: '#2b7de9',
            boxShadow: '0 4px 16px rgba(0,0,0,0.35)',
            display: 'flex',
            alignItems: 'center',
            padding: '0 16px',
            zIndex: 20
          }}
        >
          <input
            type="range"
            className="compare-slider"
            min={0}
            max={1}
            step={0.01}
            value={opacity}
            onChange={(e) => setOpacity(Number(e.target.value))}
            aria-label="Reference overlay opacity"
          />
        </div>
      </div>

      {/* Bottom Tools bar + Blue Nav Bar matching Ref Page 6 */}
      {!isFullscreen && (
        <>
          <ToolsActionBar
            theme={theme}
            isCompareActive={true}
            isRealSize={false}
            isLocked={isLocked}
            isHideGridActive={!project.grid.visible}
            isFullscreen={isFullscreen}
            onCompare={onClose}
            onFindColour={onFindColour}
            onToggleRealSize={() => setScale((s) => (Math.abs(s - 1) < 0.05 ? 1.35 : 1))}
            onToggleLock={() => setIsLocked((v) => !v)}
            onToggleHideGrid={handleToggleHideGrid}
            onToggleFullscreen={() => setIsFullscreen((v) => !v)}
          />
          <BottomNavBar
            activeTab="tools"
            onSelectTab={(tab) => {
              onClose();
              onSelectTab(tab);
            }}
            theme={theme}
          />
        </>
      )}

      {isFullscreen && (
        <button
          type="button"
          onClick={() => setIsFullscreen(false)}
          style={{
            position: 'absolute',
            top: 14,
            right: 14,
            padding: '6px 12px',
            borderRadius: 16,
            border: 'none',
            background: 'rgba(25,118,210,0.9)',
            color: '#fff',
            fontSize: 12,
            fontWeight: 600,
            zIndex: 30,
            cursor: 'pointer'
          }}
        >
          Exit Fullscreen
        </button>
      )}
    </div>
  );
};
