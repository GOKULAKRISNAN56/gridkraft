import React, { useEffect, useState } from 'react';
import {
  Bug,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  HardDrive,
  Info,
  Languages,
  LayoutGrid,
  Ruler,
  Settings,
  Share2,
  Shield,
  Star,
  SwatchBook,
  Trash2,
  Youtube
} from 'lucide-react';
import { APP_THEMES, AppTheme } from '../data/themes';
import {
  AppSettings,
  DEFAULT_GRID_CONFIG,
  DEFAULT_SETTINGS,
  GridUnit,
  LabelMode,
  LineStyle,
  PhysicalUnit,
  ThemeId
} from '../types/project';
import { NumericField } from './NumericField';

interface SettingsModalProps {
  theme: AppTheme;
  settings: AppSettings;
  storageSummary: { projectCount: number; usageLabel: string };
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onClearAllProjects: () => Promise<void>;
  onOpenCalibrateRealSize: () => void;
  onClose: () => void;
}

type SubView = 'main' | 'language' | 'theme' | 'more' | 'privacy' | 'about' | 'tutorial' | 'rate' | 'more_apps';

const LANGUAGES = ['Default', 'English', 'தமிழ் (Tamil)', 'हिन्दी (Hindi)', 'Español', 'Français'];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  theme,
  settings,
  storageSummary,
  onUpdateSettings,
  onClearAllProjects,
  onOpenCalibrateRealSize,
  onClose
}) => {
  const [subView, setSubView] = useState<SubView>('main');
  const [toast, setToast] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [rating, setRating] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('grid_app_rating') || 0);
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (subView !== 'main') setSubView('main');
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [subView, onClose]);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 1900);
  };

  const handleShareApp = async () => {
    const url = window.location.origin;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'GridKraft',
          text: 'Grid Drawing & Kraft Sketching',
          url
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        flash('App link copied to clipboard');
      } else {
        flash('Share link ready');
      }
    } catch {
      // cancelled
    }
  };

  const handleReportBug = async () => {
    const info = `GridKraft v1.0.0\nPlatform: ${navigator.userAgent}`;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(info);
        flash('Diagnostic info copied for bug report');
        return;
      }
    } catch {
      // ignore
    }
    flash('Bug report ready (v1.0.0)');
  };

  const gCfg = settings.defaultGrid ?? DEFAULT_GRID_CONFIG;
  const updateGridDefault = (patch: Partial<typeof DEFAULT_GRID_CONFIG>) => {
    onUpdateSettings({ defaultGrid: { ...gCfg, ...patch } });
  };

  const currentThemeLabel = settings.themeId === 'deep_navy' ? 'Midnight Navy' : theme.displayName;
  const currentLangLabel = settings.language || 'Default';

  const rowStyle: React.CSSProperties = {
    width: '100%',
    minHeight: 54,
    padding: '0 16px',
    border: 'none',
    background: 'transparent',
    color: '#FFFFFF',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    cursor: 'pointer',
    textAlign: 'left',
    fontSize: 15
  };

  const leftStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 18
  };

  const rightMetaStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    color: '#AAB5C5',
    fontSize: 14
  };

  return (
    <div
      className="modal-backdrop"
      style={{
        background: '#080F1C',
        color: '#FFFFFF',
        zIndex: 70,
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      <header
        style={{
          height: 48,
          minHeight: 48,
          padding: '0 8px',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          background: '#111C2E',
          borderBottom: '1px solid #263449'
        }}
      >
        <button
          type="button"
          onClick={() => {
            setConfirmClear(false);
            if (subView === 'main') onClose();
            else setSubView('main');
          }}
          aria-label="Back"
          style={{
            background: 'transparent',
            border: 'none',
            color: '#FFFFFF',
            padding: 6,
            cursor: 'pointer',
            display: 'flex'
          }}
        >
          <ChevronLeft size={23} />
        </button>
        <span style={{ fontSize: 16, fontWeight: 600 }}>
          {subView === 'main'
            ? 'Settings'
            : subView === 'language'
              ? 'Language'
              : subView === 'theme'
                ? 'Theme'
                : subView === 'more'
                  ? 'More Settings'
                  : subView === 'privacy'
                    ? 'Privacy'
                    : subView === 'tutorial'
                      ? 'Quick Tutorial'
                      : subView === 'rate'
                        ? 'Rate App'
                        : subView === 'more_apps'
                          ? 'Features & Tools'
                          : 'About'}
        </span>
      </header>

      {/* Main 12-row Settings Menu */}
      {subView === 'main' && (
        <div className="no-scrollbar" style={{ flex: 1, overflowY: 'auto', paddingBottom: 28 }}>
          <button type="button" style={rowStyle} onClick={() => setSubView('language')}>
            <span style={leftStyle}>
              <Languages size={21} />
              <span>Language</span>
            </span>
            <span style={rightMetaStyle}>
              <span>{currentLangLabel}</span>
              <ChevronRight size={19} />
            </span>
          </button>

          <button type="button" style={rowStyle} onClick={() => setSubView('theme')}>
            <span style={leftStyle}>
              <SwatchBook size={21} />
              <span>Theme</span>
            </span>
            <span style={rightMetaStyle}>
              <span>{currentThemeLabel}</span>
              <ChevronRight size={19} />
            </span>
          </button>

          <button type="button" style={rowStyle} onClick={() => setSubView('more')}>
            <span style={leftStyle}>
              <Settings size={21} />
              <span>More Settings</span>
            </span>
            <span style={rightMetaStyle}>
              <ChevronRight size={19} />
            </span>
          </button>

          <button type="button" style={rowStyle} onClick={() => setSubView('privacy')}>
            <span style={leftStyle}>
              <Shield size={21} />
              <span>Privacy</span>
            </span>
            <span style={rightMetaStyle}>
              <ChevronRight size={19} />
            </span>
          </button>

          <button type="button" style={rowStyle} onClick={() => setSubView('tutorial')}>
            <span style={leftStyle}>
              <Youtube size={21} />
              <span>Watch Tutorial</span>
            </span>
            <ExternalLink size={17} color="#AAB5C5" />
          </button>

          <button type="button" style={rowStyle} onClick={() => setSubView('about')}>
            <span style={leftStyle}>
              <Info size={21} />
              <span>About</span>
            </span>
          </button>

          <button type="button" style={rowStyle} onClick={() => setSubView('rate')}>
            <span style={leftStyle}>
              <Star size={21} />
              <span>Rate App</span>
            </span>
            <ExternalLink size={17} color="#AAB5C5" />
          </button>

          <button type="button" style={rowStyle} onClick={handleShareApp}>
            <span style={leftStyle}>
              <Share2 size={21} />
              <span>Share App</span>
            </span>
            <ExternalLink size={17} color="#AAB5C5" />
          </button>

          <button type="button" style={rowStyle} onClick={handleReportBug}>
            <span style={leftStyle}>
              <Bug size={21} />
              <span>Report a bug</span>
            </span>
            <ExternalLink size={17} color="#AAB5C5" />
          </button>

          <button type="button" style={rowStyle} onClick={() => setSubView('more_apps')}>
            <span style={leftStyle}>
              <LayoutGrid size={21} />
              <span>More from Us</span>
            </span>
            <ExternalLink size={17} color="#AAB5C5" />
          </button>

          <div style={{ padding: '22px 16px 0', display: 'flex', flexDirection: 'column', gap: 14, color: '#AAB5C5', fontSize: 12.5 }}>
            <div>GridKraft · Grid Drawing &amp; Kraft Sketching</div>
          </div>
        </div>
      )}

      {/* Language */}
      {subView === 'language' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
          {LANGUAGES.map((lang) => {
            const active = currentLangLabel === lang;
            return (
              <button
                key={lang}
                type="button"
                style={rowStyle}
                onClick={() => {
                  onUpdateSettings({ language: lang });
                  setSubView('main');
                }}
              >
                <span>{lang}</span>
                {active && <Check size={19} color="#2583F5" strokeWidth={2.8} />}
              </button>
            );
          })}
        </div>
      )}

      {/* Theme */}
      {subView === 'theme' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
            {APP_THEMES.map((t) => {
              const selected = settings.themeId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onUpdateSettings({ themeId: t.id as ThemeId })}
                  style={{
                    height: 112,
                    borderRadius: 10,
                    border: selected ? '2.5px solid #2583F5' : '1px solid #263449',
                    background: t.backgroundCss,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: 12,
                    cursor: 'pointer'
                  }}
                >
                  <div
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      background: selected ? '#2583F5' : 'rgba(128,128,128,0.28)',
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {selected && <Check size={15} strokeWidth={3} />}
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 600, color: t.textColor }}>
                    {t.displayName}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* More Settings: Image Units + Default Grid Configuration + Real Size Calibration + Storage Management */}
      {subView === 'more' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Default Measurement Unit */}
          <div style={{ padding: '12px 14px', borderRadius: 10, background: '#111C2E', border: '1px solid #263449', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>Default Measurement Unit</div>
              <div style={{ fontSize: 12, color: '#AAB5C5' }}>Used for new image borders</div>
            </div>
            <select
              className="panel-select"
              value={settings.defaultUnit}
              onChange={(e) => onUpdateSettings({ defaultUnit: e.target.value as PhysicalUnit })}
            >
              <option value="cm">cm</option>
              <option value="mm">mm</option>
              <option value="inch">inch</option>
              <option value="px">px</option>
            </select>
          </div>

          {/* Default Grid Configuration */}
          <div style={{ padding: 14, borderRadius: 10, background: '#111C2E', border: '1px solid #263449', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>Default Grid Configuration</div>
              <div style={{ fontSize: 12, color: '#AAB5C5' }}>Applied automatically when creating new projects</div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: '#AAB5C5' }}>
                <span>Grid Unit</span>
                <select
                  className="panel-select"
                  value={gCfg.unit}
                  onChange={(e) => updateGridDefault({ unit: e.target.value as GridUnit })}
                >
                  <option value="cm">cm</option>
                  <option value="mm">mm</option>
                  <option value="inch">inch</option>
                  <option value="px">px</option>
                  <option value="box">Rows × Cols (box)</option>
                </select>
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: '#AAB5C5' }}>
                <span>Line Style</span>
                <select
                  className="panel-select"
                  value={gCfg.lineStyle}
                  onChange={(e) => updateGridDefault({ lineStyle: e.target.value as LineStyle })}
                >
                  <option value="solid">Solid</option>
                  <option value="dashed">Dash</option>
                  <option value="point">Point</option>
                </select>
              </label>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: '#AAB5C5' }}>
                <span>Default Spacing (W × H)</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, height: 36, background: '#080F1C', border: '1px solid #263449', borderRadius: 6, padding: '0 8px' }}>
                  <NumericField
                    value={gCfg.boxWidth}
                    min={1}
                    max={80}
                    ariaLabel="Default box width"
                    onChange={(v) => updateGridDefault({ boxWidth: v })}
                    style={{ flex: 1, height: '100%' }}
                    inputStyle={{ textAlign: 'center', fontSize: 13 }}
                  />
                  <span>×</span>
                  <NumericField
                    value={gCfg.boxHeight}
                    min={1}
                    max={80}
                    ariaLabel="Default box height"
                    onChange={(v) => updateGridDefault({ boxHeight: v })}
                    style={{ flex: 1, height: '100%' }}
                    inputStyle={{ textAlign: 'center', fontSize: 13 }}
                  />
                </div>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: '#AAB5C5' }}>
                <span>Labels</span>
                <select
                  className="panel-select"
                  value={gCfg.labelMode}
                  onChange={(e) => updateGridDefault({ labelMode: e.target.value as LabelMode })}
                >
                  <option value="off">Off</option>
                  <option value="edges_only">Edge Only</option>
                  <option value="all_boxes">All Boxes</option>
                </select>
              </label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <span style={{ fontSize: 12.5, color: '#AAB5C5' }}>Default Opacity: {Math.round(gCfg.opacity * 100)}%</span>
              <input
                type="range"
                className="grid-slider"
                min={0.1}
                max={1}
                step={0.05}
                value={gCfg.opacity}
                onChange={(e) => updateGridDefault({ opacity: Number(e.target.value) })}
                style={{ width: 150 }}
                aria-label="Default grid opacity"
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, cursor: 'pointer' }}>
              <span>Show Diagonals by Default</span>
              <input
                type="checkbox"
                checked={gCfg.showDiagonals}
                onChange={(e) => updateGridDefault({ showDiagonals: e.target.checked })}
                style={{ width: 18, height: 18, accentColor: '#2583F5' }}
              />
            </label>
          </div>

          {/* Calibrate Real Size */}
          <button
            type="button"
            onClick={onOpenCalibrateRealSize}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: 14,
              borderRadius: 10,
              background: '#111C2E',
              border: '1px solid #263449',
              color: '#FFFFFF',
              fontSize: 14,
              fontWeight: 500,
              cursor: 'pointer'
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Ruler size={19} color="#2583F5" />
              <span>Calibrate Real Size ({Math.round(settings.dpiCalibrationFactor * 100)}%)</span>
            </span>
            <ChevronRight size={19} />
          </button>

          {/* Storage & Data Management */}
          <div style={{ padding: 14, borderRadius: 10, background: '#111C2E', border: '1px solid #263449', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <HardDrive size={18} color="#2583F5" />
              <div style={{ fontSize: 14, fontWeight: 600 }}>Storage &amp; Data Management</div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: '#AAB5C5' }}>
              <span>Saved projects: <strong style={{ color: '#FFFFFF' }}>{storageSummary.projectCount}</strong></span>
              <span>Estimated size: <strong style={{ color: '#FFFFFF' }}>{storageSummary.usageLabel}</strong></span>
            </div>
            {!confirmClear ? (
              <button
                type="button"
                disabled={storageSummary.projectCount === 0}
                onClick={() => setConfirmClear(true)}
                style={{
                  height: 40,
                  borderRadius: 8,
                  border: '1px solid #7f1d1d',
                  background: 'rgba(220,38,38,0.12)',
                  color: '#f87171',
                  fontSize: 13,
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  opacity: storageSummary.projectCount === 0 ? 0.45 : 1,
                  cursor: storageSummary.projectCount === 0 ? 'not-allowed' : 'pointer'
                }}
              >
                <Trash2 size={15} />
                <span>Clear All Saved Projects</span>
              </button>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  style={{ flex: 1, height: 40, borderRadius: 8, border: '1px solid #263449', background: '#080F1C', color: '#FFFFFF', fontSize: 13, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onClearAllProjects();
                    setConfirmClear(false);
                    flash('All projects cleared');
                  }}
                  style={{ flex: 1, height: 40, borderRadius: 8, border: 'none', background: '#dc2626', color: '#FFFFFF', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
                >
                  Confirm Delete
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              onUpdateSettings({ ...DEFAULT_SETTINGS, defaultGrid: { ...DEFAULT_GRID_CONFIG } });
              flash('Settings reset to default');
            }}
            style={{
              height: 44,
              borderRadius: 8,
              border: '1px solid #263449',
              background: 'transparent',
              color: '#f87171',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            Reset All Settings
          </button>
        </div>
      )}

      {/* Privacy */}
      {subView === 'privacy' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: 18, lineHeight: 1.6, fontSize: 13.5, color: '#dce3eb' }}>
          <p style={{ marginBottom: 12 }}>
            <strong>GridKraft</strong> stores all your projects, reference images, drawing strokes, grid settings, and preferences locally on your device using IndexedDB.
          </p>
          <p style={{ marginBottom: 12 }}>
            <strong>100% Ad-Free:</strong> No ads, no pop-up messages, no tracking scripts, and no third-party advertising SDKs are allowed in this project.
          </p>
          <p>
            No photos or personal data are uploaded to any server. Camera access is used strictly in real time inside the Compare overlay and released immediately when closed.
          </p>
        </div>
      )}

      {/* Quick Tutorial */}
      {subView === 'tutorial' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: 18, display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13.5, color: '#dce3eb', lineHeight: 1.5 }}>
          {[
            ['1. Canvas', 'Crop with 8 touch handles, pick paper presets (A0–A5, inch, Default, FreeSize, Custom), flip, straighten, and add borders.'],
            ['2. Adjust', 'Fine-tune Brightness, Contrast, Saturation, and Hue with live numeric values plus Grayscale, Invert, and Reset.'],
            ['3. Grid', 'Pick Square, Rectangle, or Rows×Cols; choose Solid/Dash/Point lines, labels, diagonals, opacity, and independent layer colors.'],
            ['4. Tools', 'Pinch-to-zoom & pan with sticky edge labels, toggle Draw mode for touch Pen/Line/Eraser with Undo/Redo/Clear, Compare on camera, Find Colour, or use Real Size.'],
            ['5. Export', 'Choose filename, .png/.jpg/.pdf format, and aspect-locked pixel resolution to Download, Print, or Share with your grid & marks.']
          ].map(([title, body]) => (
            <div key={title} style={{ padding: 12, borderRadius: 10, background: '#111C2E', border: '1px solid #263449' }}>
              <div style={{ fontWeight: 600, color: '#2583F5', marginBottom: 4 }}>{title}</div>
              <div>{body}</div>
            </div>
          ))}
        </div>
      )}

      {/* Rate App */}
      {subView === 'rate' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, textAlign: 'center' }}>
          <div style={{ fontSize: 18, fontWeight: 600 }}>Enjoying GridKraft?</div>
          <div style={{ fontSize: 13, color: '#AAB5C5' }}>Tap a star to save your rating locally</div>
          <div style={{ display: 'flex', gap: 10 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`Rate ${n} stars`}
                onClick={() => {
                  setRating(n);
                  try { localStorage.setItem('grid_app_rating', String(n)); } catch { /* ignore */ }
                  flash(`Saved ${n}-star rating — thank you!`);
                }}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 4 }}
              >
                <Star size={34} color={n <= rating ? '#FFC107' : '#536176'} fill={n <= rating ? '#FFC107' : 'transparent'} />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Features & Tools */}
      {subView === 'more_apps' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[
            { name: 'Real Size Calibration', desc: 'Measure the diagonal line with a ruler for exact 1:1 boxes.', action: onOpenCalibrateRealSize }
          ].map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={item.action}
              style={{
                textAlign: 'left',
                padding: 14,
                borderRadius: 10,
                background: '#111C2E',
                border: '1px solid #263449',
                color: '#FFFFFF',
                cursor: 'pointer'
              }}
            >
              <div style={{ fontSize: 14.5, fontWeight: 600, marginBottom: 4 }}>{item.name}</div>
              <div style={{ fontSize: 12.5, color: '#AAB5C5' }}>{item.desc}</div>
            </button>
          ))}
        </div>
      )}

      {/* About */}
      {subView === 'about' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: 18, lineHeight: 1.6, fontSize: 13.5, color: '#dce3eb' }}>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#FFFFFF', marginBottom: 4 }}>
            GridKraft
          </div>
          <div style={{ fontSize: 12.5, color: '#AAB5C5', marginBottom: 14 }}>Grid Drawing &amp; Kraft Sketching · v1.0.0</div>
          <p>
            Designed specifically for Android phones, iPhones, and tablets. Crop canvases, tune image values, overlay custom grids, mark directly with touch drawing tools, compare on camera, match pigment colors, and export high-resolution PNG/JPG/PDF sheets.
          </p>
        </div>
      )}

      {toast && (
        <div
          style={{
            position: 'absolute',
            bottom: 22,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '8px 16px',
            borderRadius: 18,
            background: '#2583F5',
            color: '#FFFFFF',
            fontSize: 12.5,
            fontWeight: 500,
            boxShadow: '0 4px 16px rgba(0,0,0,0.45)',
            whiteSpace: 'nowrap'
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
};
