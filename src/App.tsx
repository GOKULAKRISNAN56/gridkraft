import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdjustmentsState,
  AppSettings,
  CanvasState,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_SETTINGS,
  DrawingState,
  EditorTab,
  GridState,
  Project,
  ViewportState
} from './types/project';
import { getThemeById } from './data/themes';
import {
  buildSampleArtDataUrl,
  clearAllStoredProjects,
  createProjectFromImage,
  estimateStorageUsageLabel,
  loadProjects,
  loadSettings,
  processImageFile,
  saveProjects,
  saveSettings
} from './utils/storage';
import { toMm } from './utils/units';
import { TopNavBar } from './components/TopNavBar';
import { HomeScreen } from './components/HomeScreen';
import { AllProjectsModal } from './components/AllProjectsModal';
import { SettingsModal } from './components/SettingsModal';
import { BottomNavBar } from './components/BottomNavBar';
import { CanvasTab } from './components/CanvasTab';
import { AdjustmentsTab } from './components/AdjustmentsTab';
import { GridTab } from './components/GridTab';
import { ToolsTab } from './components/ToolsTab';
import { CompareCameraModal } from './components/CompareCameraModal';
import { ColorIdentifierModal } from './components/ColorIdentifierModal';
import { ExportTab } from './components/ExportTab';
import { CalibrateRealSizeModal } from './components/CalibrateRealSizeModal';
import { SplashScreen } from './components/SplashScreen';

export const App: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<EditorTab>('canvas');
  const [showAllProjects, setShowAllProjects] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showCalibrate, setShowCalibrate] = useState(false);
  const [ready, setReady] = useState(false);
  const [minSplashDone, setMinSplashDone] = useState(false);
  const [splashMounted, setSplashMounted] = useState(true);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [toast, setToast] = useState<{ msg: string; kind: 'info' | 'error' } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setMinSplashDone(true), 2950);
    return () => window.clearTimeout(timer);
  }, []);

  // Navigation history stack so Android/browser Back steps back through every visited
  // module & modal one by one (e.g., Canvas -> Tools -> Back -> Tools -> Canvas -> Home).
  type NavEntry = { tab: EditorTab; isFullscreen: boolean };
  const navStackRef = useRef<NavEntry[]>([]);
  const historyStateRef = useRef({
    activeProjectId: null as string | null,
    activeTab: 'canvas' as EditorTab,
    showAllProjects: false,
    showSettings: false,
    showCompare: false,
    showColorPicker: false,
    showCalibrate: false
  });
  historyStateRef.current = {
    activeProjectId,
    activeTab,
    showAllProjects,
    showSettings,
    showCompare,
    showColorPicker,
    showCalibrate
  };

  const pushHistoryMark = (tag: string) => {
    try {
      window.history.pushState({ gk: tag }, '');
    } catch {
      // ignore
    }
  };

  const openModal = (setter: React.Dispatch<React.SetStateAction<boolean>>, tag: string) => {
    setter(true);
    pushHistoryMark(tag);
  };

  useEffect(() => {
    const handlePopState = () => {
      const s = historyStateRef.current;

      // 1) Close topmost open modal first
      if (s.showCalibrate) {
        setShowCalibrate(false);
        return;
      }
      if (s.showColorPicker) {
        setShowColorPicker(false);
        return;
      }
      if (s.showCompare) {
        setShowCompare(false);
        return;
      }
      if (s.showSettings) {
        setShowSettings(false);
        return;
      }
      if (s.showAllProjects) {
        setShowAllProjects(false);
        return;
      }

      // 2) Step back one by one through visited editor modules
      if (s.activeProjectId) {
        if (navStackRef.current.length > 1) {
          navStackRef.current.pop();
          const prev = navStackRef.current[navStackRef.current.length - 1];
          setActiveTab(prev.tab);
          setProjects((list) =>
            list.map((p) =>
              p.id === s.activeProjectId
                ? { ...p, viewport: { ...p.viewport, isFullscreen: prev.tab === 'tools' && prev.isFullscreen } }
                : p
            )
          );
          return;
        }
        // Last editor entry -> return cleanly to Home
        navStackRef.current = [];
        setActiveProjectId(null);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const showToast = (msg: string, kind: 'info' | 'error' = 'info') => {
    setToast({ msg, kind });
    window.setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 2600);
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [loadedSettings, loadedProjects] = await Promise.all([
        loadSettings(),
        loadProjects()
      ]);
      if (!mounted) return;
      setSettings(loadedSettings);

      if (loadedProjects.length === 0) {
        const titles = ['Blue Rain Study', 'Portrait Red', 'Warm Studio', 'Profile Sketch'];
        const samples = titles.map((t, i) => {
          const img = buildSampleArtDataUrl(i);
          return createProjectFromImage(
            t,
            img.sourceDataUrl,
            img.thumbnailDataUrl,
            img.width,
            img.height,
            loadedSettings.defaultUnit,
            loadedSettings.defaultGrid
          );
        });
        setProjects(samples);
        await saveProjects(samples);
      } else {
        // Never reopen trapped in fullscreen from persisted state
        setProjects(
          loadedProjects.map((p) =>
            p.viewport.isFullscreen
              ? { ...p, viewport: { ...p.viewport, isFullscreen: false } }
              : p
          )
        );
      }
      setReady(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const theme = useMemo(() => getThemeById(settings.themeId), [settings.themeId]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId]
  );

  const storageSummary = useMemo(
    () => ({
      projectCount: projects.length,
      usageLabel: estimateStorageUsageLabel(projects)
    }),
    [projects]
  );

  const saveTimerRef = useRef<number | null>(null);

  const schedulePersistProjects = (next: Project[]) => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      saveProjects(next).catch(() => {
        showToast('Storage quota reached — could not save changes.', 'error');
      });
    }, 120);
  };

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const persistProjects = (next: Project[]) => {
    setProjects(next);
    schedulePersistProjects(next);
  };

  const updateActiveProject = (updater: (p: Project) => Project) => {
    if (!activeProjectId) return;
    setProjects((prev) => {
      const next = prev.map((p) =>
        p.id === activeProjectId
          ? { ...updater(p), updatedAt: new Date().toISOString() }
          : p
      );
      schedulePersistProjects(next);
      return next;
    });
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    const next: AppSettings = {
      ...settings,
      ...patch,
      defaultGrid: patch.defaultGrid
        ? { ...settings.defaultGrid, ...patch.defaultGrid }
        : settings.defaultGrid
    };
    setSettings(next);
    saveSettings(next).catch(() => {
      showToast('Could not save settings locally.', 'error');
    });
  };

  const handleImportFile = async (file: File) => {
    setIsProcessingImage(true);
    try {
      const processed = await processImageFile(file);
      const title = file.name.replace(/\.[^.]+$/, '') || 'New Project';
      const newProj = createProjectFromImage(
        title,
        processed.sourceDataUrl,
        processed.thumbnailDataUrl,
        processed.width,
        processed.height,
        settings.defaultUnit,
        settings.defaultGrid
      );
      const next = [newProj, ...projects];
      persistProjects(next);
      navStackRef.current = [{ tab: 'canvas', isFullscreen: false }];
      pushHistoryMark('project');
      setActiveProjectId(newProj.id);
      setActiveTab('canvas');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not open that image file.', 'error');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleReplaceImage = async (file: File) => {
    if (!activeProject) return;
    setIsProcessingImage(true);
    try {
      const processed = await processImageFile(file);
      const title = file.name.replace(/\.[^.]+$/, '') || activeProject.title;
      updateActiveProject((p) => ({
        ...p,
        title,
        sourceDataUrl: processed.sourceDataUrl,
        thumbnailDataUrl: processed.thumbnailDataUrl,
        imageWidth: processed.width,
        imageHeight: processed.height,
        canvas: {
          ...p.canvas,
          preset: 'Default',
          canvasUnit: 'px',
          widthMm: toMm(processed.width, 'px'),
          heightMm: toMm(processed.height, 'px'),
          orientation: processed.height >= processed.width ? 'portrait' : 'landscape',
          cropRect: { left: 0, top: 0, right: 1, bottom: 1 },
          rotationDeg: 0,
          quarterTurns: 0,
          flipHorizontal: false
        },
        drawing: { strokes: [], redoStack: [] }
      }));
      showToast('Image replaced');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not replace image.', 'error');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleResetImageSettings = () => {
    if (!activeProject) return;
    updateActiveProject((p) => ({
      ...p,
      canvas: {
        ...p.canvas,
        preset: 'Default',
        canvasUnit: 'px',
        widthMm: toMm(p.imageWidth || 600, 'px'),
        heightMm: toMm(p.imageHeight || 840, 'px'),
        orientation: (p.imageHeight || 840) >= (p.imageWidth || 600) ? 'portrait' : 'landscape',
        borderValue: 0,
        borderOpacity: 0,
        cropRect: { left: 0, top: 0, right: 1, bottom: 1 },
        rotationDeg: 0,
        quarterTurns: 0,
        flipHorizontal: false
      },
      adjustments: { ...DEFAULT_ADJUSTMENTS },
      viewport: {
        ...p.viewport,
        scale: 1,
        offsetX: 0,
        offsetY: 0,
        viewQuarterTurns: 0,
        isRealSize: false,
        isFullscreen: false
      }
    }));
    showToast('Image settings reset');
  };

  // Opening a recent project lands directly in Tools Fullscreen (matching reference flow)
  const handleOpenProject = (id: string) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === id
          ? { ...p, viewport: { ...p.viewport, isFullscreen: true } }
          : p
      )
    );
    navStackRef.current = [{ tab: 'tools', isFullscreen: true }];
    pushHistoryMark('project');
    setActiveProjectId(id);
    setActiveTab('tools');
    setShowAllProjects(false);
  };

  // Navigate to a module and record it in the Back history stack
  const handleSelectTab = (nextTab: EditorTab) => {
    if (nextTab === activeTab && !activeProject?.viewport.isFullscreen) return;
    if (nextTab !== 'tools' && activeProject?.viewport.isFullscreen) {
      updateActiveProject((p) => ({
        ...p,
        viewport: { ...p.viewport, isFullscreen: false }
      }));
    }
    const top = navStackRef.current[navStackRef.current.length - 1];
    if (!top || top.tab !== nextTab || top.isFullscreen !== false) {
      navStackRef.current.push({ tab: nextTab, isFullscreen: false });
      pushHistoryMark(`tab_${nextTab}`);
    }
    setActiveTab(nextTab);
  };

  const handleDeleteProject = (id: string) => {
    const next = projects.filter((p) => p.id !== id);
    persistProjects(next);
    if (activeProjectId === id) {
      setActiveProjectId(null);
    }
  };

  const handleDeleteProjects = (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const next = projects.filter((p) => !idSet.has(p.id));
    persistProjects(next);
    if (activeProjectId && idSet.has(activeProjectId)) {
      setActiveProjectId(null);
    }
    showToast(
      ids.length === 1 ? '1 project deleted' : `${ids.length} projects deleted`
    );
  };

  const handleRemoveActiveImage = () => {
    if (!activeProjectId) return;
    handleDeleteProject(activeProjectId);
    setShowCompare(false);
    setShowColorPicker(false);
    showToast('Image removed');
  };

  const handleClearAllProjects = async () => {
    await clearAllStoredProjects();
    setProjects([]);
    setActiveProjectId(null);
    setShowCompare(false);
    setShowColorPicker(false);
    showToast('All stored projects cleared');
  };

  const handleUpdateCanvas = (patch: Partial<CanvasState>) =>
    updateActiveProject((p) => ({ ...p, canvas: { ...p.canvas, ...patch } }));

  const handleUpdateAdjustments = (patch: Partial<AdjustmentsState>) =>
    updateActiveProject((p) => ({ ...p, adjustments: { ...p.adjustments, ...patch } }));

  const handleUpdateGrid = (patch: Partial<GridState>) =>
    updateActiveProject((p) => ({
      ...p,
      grid: { ...p.grid, isCustomized: true, ...patch },
      viewport:
        patch.visible === true && (p.viewport.gridMasterOpacity ?? 1) < 0.05
          ? { ...p.viewport, gridMasterOpacity: 1 }
          : p.viewport
    }));

  const handleUpdateViewport = (patch: Partial<ViewportState>) => {
    if (typeof patch.isFullscreen === 'boolean' && activeTab === 'tools') {
      const top = navStackRef.current[navStackRef.current.length - 1];
      if (!top || top.tab !== 'tools' || top.isFullscreen !== patch.isFullscreen) {
        navStackRef.current.push({ tab: 'tools', isFullscreen: patch.isFullscreen });
        pushHistoryMark(patch.isFullscreen ? 'tools_full' : 'tools_restore');
      }
    }
    updateActiveProject((p) => ({ ...p, viewport: { ...p.viewport, ...patch } }));
  };

  const handleUpdateDrawing = (drawing: DrawingState) =>
    updateActiveProject((p) => ({ ...p, drawing }));

  const handleToggleGridVisibility = () => {
    if (!activeProject) return;
    const nextVisible = !activeProject.grid.visible;
    updateActiveProject((p) => ({
      ...p,
      grid: { ...p.grid, isCustomized: true, visible: nextVisible },
      viewport:
        nextVisible && (p.viewport.gridMasterOpacity ?? 1) < 0.05
          ? { ...p.viewport, gridMasterOpacity: 1 }
          : p.viewport
    }));
  };

  const showSplash = !ready || !minSplashDone;
  const isToolsFullscreen = Boolean(
    activeProject && activeTab === 'tools' && activeProject.viewport.isFullscreen
  );

  return (
    <div className="app-outer">
      {ready && (
        <div className="app-shell" style={{ background: theme.backgroundCss }}>
        {/* Compact Mobile Top Navigation (hidden only in Tools Fullscreen mode) */}
        {!isToolsFullscreen && (
          <TopNavBar
            projectTitle={activeProject?.title}
            isEditorActive={!!activeProject}
            isGridVisible={activeProject?.grid.visible ?? true}
            onGoHome={() => {
              navStackRef.current = [];
              setShowCompare(false);
              setShowColorPicker(false);
              setActiveProjectId(null);
            }}
            onReplaceImage={handleReplaceImage}
            onResetImageSettings={handleResetImageSettings}
            onRemoveImage={handleRemoveActiveImage}
            onToggleGrid={handleToggleGridVisibility}
            onOpenSettings={() => openModal(setShowSettings, 'settings')}
          />
        )}

        {!activeProject ? (
          <HomeScreen
            theme={theme}
            projects={projects}
            onOpenProject={handleOpenProject}
            onImportFile={handleImportFile}
            onOpenAllProjects={() => openModal(setShowAllProjects, 'all_projects')}
          />
        ) : (
          <div
            style={{
              flex: 1,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              position: 'relative',
              paddingTop: isToolsFullscreen ? 'var(--safe-top)' : 0,
              background: isToolsFullscreen ? '#000000' : undefined
            }}
          >
            {activeTab === 'canvas' && (
              <CanvasTab
                project={activeProject}
                theme={theme}
                onUpdateCanvas={handleUpdateCanvas}
                onOpenColorIdentifier={() => openModal(setShowColorPicker, 'color_picker')}
              />
            )}
            {activeTab === 'adjustments' && (
              <AdjustmentsTab
                project={activeProject}
                theme={theme}
                onUpdateAdjustments={handleUpdateAdjustments}
                onUpdateViewport={handleUpdateViewport}
              />
            )}
            {activeTab === 'grid' && (
              <GridTab
                project={activeProject}
                theme={theme}
                onUpdateGrid={handleUpdateGrid}
                onUpdateViewport={handleUpdateViewport}
                onOpenColorIdentifier={() => openModal(setShowColorPicker, 'color_picker')}
              />
            )}
            {activeTab === 'tools' && (
              <ToolsTab
                project={activeProject}
                theme={theme}
                dpiCalibrationFactor={settings.dpiCalibrationFactor}
                onUpdateViewport={handleUpdateViewport}
                onUpdateGrid={handleUpdateGrid}
                onUpdateDrawing={handleUpdateDrawing}
                onOpenCalibrateRealSize={() => openModal(setShowCalibrate, 'calibrate')}
                onOpenCompare={() => openModal(setShowCompare, 'compare')}
                onOpenFindColour={() => openModal(setShowColorPicker, 'color_picker')}
              />
            )}
            {activeTab === 'export' && (
              <ExportTab
                project={activeProject}
                theme={theme}
                onUpdateViewport={handleUpdateViewport}
              />
            )}

            {!isToolsFullscreen && (
              <BottomNavBar
                activeTab={activeTab}
                onSelectTab={handleSelectTab}
                theme={theme}
              />
            )}
          </div>
        )}

        {/* Loading overlay while processing large uploaded images */}
        {isProcessingImage && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(8, 15, 28, 0.78)',
              zIndex: 90,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              color: '#FFFFFF'
            }}
          >
            <div className="spinner" />
            <span style={{ fontSize: 13, fontWeight: 500 }}>Processing image…</span>
          </div>
        )}

        {/* Global Error / Feedback Toast */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            style={{
              position: 'absolute',
              top: 'calc(58px + var(--safe-top))',
              left: '50%',
              transform: 'translateX(-50%)',
              padding: '8px 14px',
              borderRadius: 10,
              background: toast.kind === 'error' ? '#dc2626' : '#2583F5',
              color: '#FFFFFF',
              fontSize: 12.5,
              fontWeight: 500,
              boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
              zIndex: 95,
              maxWidth: 'calc(100vw - 28px)',
              textAlign: 'center'
            }}
          >
            {toast.msg}
          </div>
        )}

        {/* Modals */}
        {showAllProjects && (
          <AllProjectsModal
            theme={theme}
            projects={projects}
            onClose={() => setShowAllProjects(false)}
            onOpenProject={handleOpenProject}
            onDeleteProjects={handleDeleteProjects}
          />
        )}

        {showSettings && (
          <SettingsModal
            theme={theme}
            settings={settings}
            storageSummary={storageSummary}
            onUpdateSettings={handleUpdateSettings}
            onClearAllProjects={handleClearAllProjects}
            onOpenCalibrateRealSize={() => openModal(setShowCalibrate, 'calibrate')}
            onClose={() => setShowSettings(false)}
          />
        )}

        {showCompare && activeProject && (
          <CompareCameraModal
            project={activeProject}
            theme={theme}
            onUpdateGrid={handleUpdateGrid}
            onClose={() => setShowCompare(false)}
            onFindColour={() => openModal(setShowColorPicker, 'color_picker')}
            onSelectTab={handleSelectTab}
          />
        )}

        {showColorPicker && activeProject && (
          <ColorIdentifierModal
            project={activeProject}
            onClose={() => setShowColorPicker(false)}
          />
        )}

        {showCalibrate && (
          <CalibrateRealSizeModal
            currentFactor={settings.dpiCalibrationFactor}
            onCalibrate={(dpiCalibrationFactor) => {
              handleUpdateSettings({ dpiCalibrationFactor });
              setShowCalibrate(false);
            }}
            onRestore={() => {
              handleUpdateSettings({ dpiCalibrationFactor: 1.0 });
              setShowCalibrate(false);
            }}
            onClose={() => setShowCalibrate(false)}
          />
        )}
      </div>
      )}

      {/* Root-level Launch Splash Overlay — stays mounted smoothly across ready transition */}
      {splashMounted && (
        <SplashScreen
          visible={showSplash}
          onExited={() => setSplashMounted(false)}
        />
      )}
    </div>
  );
};

export default App;
