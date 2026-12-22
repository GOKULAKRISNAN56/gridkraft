import React from 'react';
import { AppTheme } from '../data/themes';

interface ToolsActionBarProps {
  theme?: AppTheme;
  isCompareActive: boolean;
  isRealSize: boolean;
  isLocked: boolean;
  isHideGridActive: boolean;
  isFullscreen: boolean;
  /** Add bottom safe-area inset when BottomNavBar is hidden in fullscreen */
  padSafeBottom?: boolean;
  onCompare: () => void;
  onFindColour: () => void;
  onToggleRealSize: () => void;
  onToggleLock: () => void;
  onToggleHideGrid: () => void;
  onToggleFullscreen: () => void;
}

const CompareIcon: React.FC = () => (
  <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M17.5 8.5l2.2 1.1a1.2 1.2 0 0 1 .5 1.6l-4.2 8.2a1.2 1.2 0 0 1-1.6.5l-7.2-3.7" />
    <rect x="3.5" y="4.5" width="13.5" height="10.8" rx="1.6" fill="#172B3C" />
    <rect x="3.5" y="12.2" width="13.5" height="3.1" rx="0.6" fill="currentColor" stroke="none" />
  </svg>
);

const FindColourIcon: React.FC = () => (
  <svg width="23" height="23" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M11 4.2C6.4 4.2 2.8 7.5 2.8 11.7c0 3.7 3.1 6.6 6.8 6.6.9 0 1.6-.6 1.6-1.4 0-.4-.2-.8-.5-1.1-.3-.3-.4-.7-.4-1.1 0-.8.7-1.4 1.6-1.4h1.1"
      fill="currentColor"
    />
    <circle cx="6.8" cy="10.4" r="1.15" fill="#172B3C" />
    <circle cx="9.8" cy="7.9" r="1.15" fill="#172B3C" />
    <circle cx="6.7" cy="14.1" r="1.15" fill="#172B3C" />
    <path
      d="M13.3 15.8l5.1-5.1 2.2 2.2-5.1 5.1-2.8.6.6-2.8z"
      fill="#172B3C"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <path d="M17.2 9.2l3.8 3.8" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    <path d="M19.3 7.1l1.9 1.9" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
  </svg>
);

const RealSizeIcon: React.FC<{ active?: boolean }> = ({ active = false }) => {
  const svg = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="8.3" y="2.2" width="7.4" height="19.6" rx="1.6" transform="rotate(-45 12 12)" />
      <line x1="9.2" y1="6.4" x2="7.5" y2="8.1" />
      <line x1="11.6" y1="8.8" x2="9.9" y2="10.5" />
      <line x1="14" y1="11.2" x2="12.3" y2="12.9" />
      <line x1="16.4" y1="13.6" x2="14.7" y2="15.3" />
    </svg>
  );
  if (!active) return svg;
  return (
    <span
      style={{
        width: 30,
        height: 28,
        borderRadius: 5,
        background: '#2583F5',
        color: '#FFFFFF',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      {svg}
    </span>
  );
};

const LockIcon: React.FC<{ locked: boolean }> = ({ locked }) => (
  <svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    {locked ? (
      <path d="M7.5 10.5V7.8a4.5 4.5 0 0 1 9 0v2.7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    ) : (
      <path d="M7.5 10.5V7.6a4.5 4.5 0 0 1 8.4-2.1" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    )}
    <rect x="5" y="10.2" width="14" height="11" rx="2.2" fill="currentColor" />
  </svg>
);

const HideGridIcon: React.FC = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3.5" y="3.5" width="17" height="17" rx="1.6" stroke="currentColor" strokeWidth="1.9" />
    <line x1="9.2" y1="3.5" x2="9.2" y2="20.5" stroke="currentColor" strokeWidth="1.7" />
    <line x1="14.8" y1="3.5" x2="14.8" y2="20.5" stroke="currentColor" strokeWidth="1.7" />
    <line x1="3.5" y1="9.2" x2="20.5" y2="9.2" stroke="currentColor" strokeWidth="1.7" />
    <line x1="3.5" y1="14.8" x2="20.5" y2="14.8" stroke="currentColor" strokeWidth="1.7" />
    <line x1="2.2" y1="2.2" x2="21.8" y2="21.8" stroke="#172B3C" strokeWidth="4.2" strokeLinecap="round" />
    <line x1="2.2" y1="2.2" x2="21.8" y2="21.8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

const FullscreenBracketsIcon: React.FC = () => (
  <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true">
    <polyline points="4 9 4 4 9 4" />
    <polyline points="15 4 20 4 20 9" />
    <polyline points="20 15 20 20 15 20" />
    <polyline points="9 20 4 20 4 15" />
  </svg>
);

const RestoreBracketsIcon: React.FC = () => (
  <span
    style={{
      width: 30,
      height: 28,
      borderRadius: 5,
      background: '#2583F5',
      color: '#FFFFFF',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center'
    }}
  >
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true">
      <polyline points="3 9.5 9.5 9.5 9.5 3" />
      <polyline points="14.5 3 14.5 9.5 21 9.5" />
      <polyline points="21 14.5 14.5 14.5 14.5 21" />
      <polyline points="9.5 21 9.5 14.5 3 14.5" />
    </svg>
  </span>
);

export const ToolsActionBar: React.FC<ToolsActionBarProps> = ({
  isCompareActive,
  isRealSize,
  isLocked,
  isHideGridActive,
  isFullscreen,
  padSafeBottom = false,
  onCompare,
  onFindColour,
  onToggleRealSize,
  onToggleLock,
  onToggleHideGrid,
  onToggleFullscreen
}) => {
  const items: {
    id: string;
    label: string;
    active: boolean;
    onClick: () => void;
    renderIcon: () => React.ReactNode;
  }[] = [
      { id: 'compare', label: 'Compare', active: isCompareActive, onClick: onCompare, renderIcon: () => <CompareIcon /> },
      { id: 'find-colour', label: 'Find Colour', active: false, onClick: onFindColour, renderIcon: () => <FindColourIcon /> },
      { id: 'real-size', label: 'Real Size', active: isRealSize, onClick: onToggleRealSize, renderIcon: () => <RealSizeIcon active={isRealSize} /> },
      { id: 'lock', label: 'Lock', active: isLocked, onClick: onToggleLock, renderIcon: () => <LockIcon locked={isLocked} /> },
      { id: 'hide-grid', label: 'HideGrid', active: isHideGridActive, onClick: onToggleHideGrid, renderIcon: () => <HideGridIcon /> },
      { id: 'fullscreen', label: isFullscreen ? 'Restore' : 'Fullscreen', active: isFullscreen, onClick: onToggleFullscreen, renderIcon: () => (isFullscreen ? <RestoreBracketsIcon /> : <FullscreenBracketsIcon />) }
    ];

  return (
    <div
      style={{
        height: padSafeBottom ? 'calc(68px + var(--safe-bottom))' : 68,
        minHeight: padSafeBottom ? 'calc(68px + var(--safe-bottom))' : 68,
        paddingBottom: padSafeBottom ? 'var(--safe-bottom)' : 0,
        background: '#172B3C',
        borderTop: '1px solid #263449',
        display: 'grid',
        gridTemplateColumns: 'repeat(6, 1fr)',
        alignItems: 'stretch',
        zIndex: 25,
        flexShrink: 0
      }}
    >
      {items.map(({ id, label, active, onClick, renderIcon }) => {
        const isHL = (id === 'compare' || id === 'lock' || id === 'hide-grid') && active;
        return (
          <button
            key={id}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={active}
            onClick={onClick}
            style={{
              position: 'relative',
              border: 'none',
              background: isHL ? 'rgba(37, 131, 245, 0.2)' : 'transparent',
              color: isHL ? '#7AB8FF' : '#FFFFFF',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
              cursor: 'pointer',
              padding: '4px 1px',
              minWidth: 0
            }}
          >
            <span
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: 28
              }}
            >
              {renderIcon()}
            </span>
            <span
              style={{
                fontSize: 10,
                fontWeight: active ? 600 : 500,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: '100%'
              }}
            >
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
};
