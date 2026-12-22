import React from 'react';
import { Download, Grid3X3, SlidersHorizontal, Square } from 'lucide-react';
import { EditorTab } from '../types/project';
import { AppTheme } from '../data/themes';

interface BottomNavBarProps {
  activeTab: EditorTab;
  onSelectTab: (tab: EditorTab) => void;
  theme: AppTheme;
}

const CrossedPencilRulerIcon: React.FC<{ size?: number; strokeWidth?: number; bgColor?: string }> = ({
  size = 20,
  strokeWidth = 1.9,
  bgColor = '#111C2E'
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5.5 2.5L21.5 18.5L18.5 21.5L2.5 5.5Z" />
    <line x1="7.5" y1="7.5" x2="9.2" y2="5.8" />
    <line x1="10.2" y1="10.2" x2="11.9" y2="8.5" />
    <line x1="12.9" y1="12.9" x2="14.6" y2="11.2" />
    <line x1="15.6" y1="15.6" x2="17.3" y2="13.9" />
    <path d="M18 3L21 6L7.5 19.5L3 21L4.5 16.5Z" fill={bgColor} stroke={bgColor} strokeWidth="3.2" />
    <path d="M18 3L21 6L7.5 19.5L3 21L4.5 16.5Z" fill={bgColor} stroke="currentColor" strokeWidth={strokeWidth} />
    <path d="M15.8 5.2L18.8 8.2" />
    <path d="M4.8 16.2L7.8 19.2" />
  </svg>
);

const TABS: {
  id: EditorTab;
  label: string;
  title: string;
  renderIcon: (active: boolean, bgColor: string) => React.ReactNode;
}[] = [
    {
      id: 'canvas',
      label: 'Canvas',
      title: 'Image Selection & Canvas',
      renderIcon: (active) => <Square size={20} strokeWidth={active ? 2.4 : 1.9} />
    },
    {
      id: 'adjustments',
      label: 'Adjust',
      title: 'Image Adjustments',
      renderIcon: (active) => <SlidersHorizontal size={20} strokeWidth={active ? 2.4 : 1.9} />
    },
    {
      id: 'grid',
      label: 'Grid',
      title: 'Grid Settings',
      renderIcon: (active) => <Grid3X3 size={20} strokeWidth={active ? 2.4 : 1.9} />
    },
    {
      id: 'tools',
      label: 'Tools',
      title: 'Drawing & Assistant Tools',
      renderIcon: (active, bgColor) => (
        <CrossedPencilRulerIcon size={21} strokeWidth={active ? 2.2 : 1.9} bgColor={bgColor} />
      )
    },
    {
      id: 'export',
      label: 'Export',
      title: 'Download & Export',
      renderIcon: (active) => <Download size={20} strokeWidth={active ? 2.4 : 1.9} />
    }
  ];

export const BottomNavBar: React.FC<BottomNavBarProps> = ({ activeTab, onSelectTab, theme }) => {
  const bg = theme.navBarColor || '#111C2E';
  return (
    <nav className="bottom-nav-bar" aria-label="Editor navigation" style={{ backgroundColor: bg }}>
      {TABS.map(({ id, label, title, renderIcon }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelectTab(id)}
            title={title}
            aria-label={title}
            aria-current={active ? 'page' : undefined}
            style={{
              position: 'relative',
              background: active ? 'rgba(37, 131, 245, 0.14)' : 'transparent',
              border: 'none',
              color: active ? '#2583F5' : '#AAB5C5',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
              cursor: 'pointer',
              transition: 'color 0.16s ease, background 0.16s ease',
              minWidth: 0
            }}
          >
            {active && (
              <span
                style={{
                  position: 'absolute',
                  top: 0,
                  left: '16%',
                  right: '16%',
                  height: 3,
                  borderRadius: '0 0 3px 3px',
                  background: '#2583F5'
                }}
              />
            )}
            {renderIcon(active, active ? '#152B49' : bg)}
            <span
              style={{
                fontSize: 10.5,
                fontWeight: active ? 600 : 500,
                letterSpacing: '-0.01em',
                whiteSpace: 'nowrap'
              }}
            >
              {label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
