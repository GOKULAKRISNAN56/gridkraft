import React, { useRef } from 'react';
import { Eye, EyeOff, Home, ImagePlus, RotateCcw, Settings, Trash2 } from 'lucide-react';

interface TopNavBarProps {
  projectTitle?: string;
  isEditorActive: boolean;
  isGridVisible?: boolean;
  onGoHome: () => void;
  onReplaceImage?: (file: File) => void;
  onResetImageSettings?: () => void;
  onRemoveImage?: () => void;
  onToggleGrid?: () => void;
  onOpenSettings: () => void;
}

const MiniLogo: React.FC = () => (
  <img
    src="/logo.png"
    alt=""
    aria-hidden="true"
    draggable={false}
    style={{
      width: 32,
      height: 32,
      objectFit: 'contain',
      background: 'transparent',
      flexShrink: 0,
      display: 'block'
    }}
  />
);

export const TopNavBar: React.FC<TopNavBarProps> = ({
  projectTitle,
  isEditorActive,
  isGridVisible = true,
  onGoHome,
  onReplaceImage,
  onResetImageSettings,
  onRemoveImage,
  onToggleGrid,
  onOpenSettings
}) => {
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onReplaceImage) onReplaceImage(file);
    e.target.value = '';
  };

  return (
    <header className="top-nav">
      <button
        type="button"
        onClick={onGoHome}
        title="Home"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          background: 'transparent',
          border: 'none',
          color: '#FFFFFF',
          cursor: 'pointer',
          padding: 0,
          minWidth: 0,
          flex: 1,
          overflow: 'hidden'
        }}
      >
        <MiniLogo />
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.15, minWidth: 0 }}>
          <span
            style={{
              fontSize: 13.5,
              fontWeight: 600,
              letterSpacing: '-0.02em',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              maxWidth: '100%'
            }}
          >
            GridKraft
          </span>
          {isEditorActive && projectTitle && (
            <span
              style={{
                fontSize: 10,
                color: '#AAB5C5',
                maxWidth: 140,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}
            >
              {projectTitle}
            </span>
          )}
        </div>
      </button>

      <div style={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
        {isEditorActive && (
          <>
            <button type="button" className="top-nav-btn" onClick={onGoHome} title="Home" aria-label="Home">
              <Home size={17} />
              <span className="top-nav-label">Home</span>
            </button>

            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              style={{ display: 'none' }}
              onChange={handleFile}
            />
            <button
              type="button"
              className="top-nav-btn"
              onClick={() => fileRef.current?.click()}
              title="Replace image (JPG, JPEG, PNG, WEBP)"
              aria-label="Replace image"
            >
              <ImagePlus size={17} />
              <span className="top-nav-label">Replace</span>
            </button>

            {onToggleGrid && (
              <button
                type="button"
                className="top-nav-btn"
                onClick={onToggleGrid}
                title={isGridVisible ? 'Hide grid' : 'Show grid'}
                aria-label={isGridVisible ? 'Hide grid' : 'Show grid'}
                style={{ color: isGridVisible ? '#2583F5' : '#AAB5C5' }}
              >
                {isGridVisible ? <Eye size={17} /> : <EyeOff size={17} />}
                <span className="top-nav-label">Grid</span>
              </button>
            )}

            {onResetImageSettings && (
              <button
                type="button"
                className="top-nav-btn"
                onClick={onResetImageSettings}
                title="Reset image crop, rotation & adjustments"
                aria-label="Reset image settings"
              >
                <RotateCcw size={15} />
                <span className="top-nav-label">Reset</span>
              </button>
            )}

            {onRemoveImage && (
              <button
                type="button"
                className="top-nav-btn danger"
                onClick={onRemoveImage}
                title="Remove image"
                aria-label="Remove image"
              >
                <Trash2 size={16} />
                <span className="top-nav-label">Remove</span>
              </button>
            )}
          </>
        )}

        <button
          type="button"
          className="top-nav-btn"
          onClick={onOpenSettings}
          title="Settings"
          aria-label="Settings"
          style={{ color: '#FFFFFF' }}
        >
          <Settings size={17} />
        </button>
      </div>
    </header>
  );
};

