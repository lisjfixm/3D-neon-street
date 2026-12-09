import { useCallback, useEffect, useRef, useState } from 'react';
import { BreakdownHud } from './components/BreakdownHud';
import { createStreetScene } from './scene/createStreetScene';
import {
  CustomizableSceneId,
  DEFAULT_SCENE_CUSTOMIZATIONS,
  SceneCustomization,
  SceneCustomizationsMap,
  loadSceneCustomizations,
  persistSceneCustomizations,
} from './scene/customizerConfig';
import {
  createDefaultViewName,
  loadSavedCameraViews,
  persistSavedCameraViews,
} from './scene/savedViewsStorage';
import {
  CameraPresetId,
  DEFAULT_LIGHTING_SETTINGS,
  DEFAULT_LAYER_VISIBILITY,
  LayerVisibility,
  LightingSettings,
  RenderQuality,
  SavedCameraView,
  SceneController,
  SceneId,
  ViewMode,
} from './scene/types';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SceneController | null>(null);

  // Default to Z30 (Guard Booth) in the new abandoned institutional survival-horror series; all 24 scenes remain 1 click away
  const [activeScene, setActiveScene] = useState<SceneId>('z30');
  const [viewMode, setViewMode] = useState<ViewMode>('lit');
  const [renderQuality, setRenderQuality] = useState<RenderQuality>('low');
  const [activePreset, setActivePreset] = useState<CameraPresetId | null>('hero');
  const [savedViews, setSavedViews] = useState<SavedCameraView[]>(() => loadSavedCameraViews());
  const [activeBookmarkId, setActiveBookmarkId] = useState<string | null>(null);
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [animationPlaying, setAnimationPlaying] = useState(true);
  const [webglError, setWebglError] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [sceneLoadError, setSceneLoadError] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [layers, setLayers] = useState<LayerVisibility>({
    ...DEFAULT_LAYER_VISIBILITY,
  });
  const [lightingSettings, setLightingSettings] = useState<LightingSettings>({
    ...DEFAULT_LIGHTING_SETTINGS,
  });
  const [sceneCustomizations, setSceneCustomizations] = useState<SceneCustomizationsMap>(() =>
    loadSceneCustomizations(),
  );
  const sceneCustomizationsRef = useRef<SceneCustomizationsMap>(sceneCustomizations);
  const initialCustomizationsRef = useRef<SceneCustomizationsMap>(sceneCustomizations);
  const savedViewsRef = useRef<SavedCameraView[]>(savedViews);
  const layersRef = useRef<LayerVisibility>(layers);
  const lightingRef = useRef<LightingSettings>(lightingSettings);
  const animationPlayingRef = useRef(animationPlaying);
  const renderQualityRef = useRef(renderQuality);
  const exportTimerRef = useRef<number | null>(null);

  // Mount Three.js once in an isolated ref container so React HUD state never resets WebGL
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const controller = createStreetScene({
      container: mount,
      initialSceneId: 'z30',
      initialCustomizations: initialCustomizationsRef.current,
      onCameraInteract: () => {
        setActiveBookmarkId(null);
        setActivePreset(null);
      },
      onContextLost: () => setContextLost(true),
      onContextRestored: () => setContextLost(false),
      onWebGLError: () => setWebglError(true),
      onSceneLoadError: () => setSceneLoadError(true),
    });

    if (!controller) {
      setWebglError(true);
      return;
    }

    controllerRef.current = controller;
    return () => {
      controller.dispose();
      controllerRef.current = null;
      if (exportTimerRef.current !== null) {
        window.clearTimeout(exportTimerRef.current);
        exportTimerRef.current = null;
      }
    };
  }, []);

  const handleSelectScene = useCallback((sceneId: SceneId) => {
    setActiveScene(sceneId);
    setActivePreset('hero');
    setActiveBookmarkId(null);
    setSceneLoadError(false);
    controllerRef.current?.setActiveScene(sceneId);
  }, []);

  const handleSelectViewMode = useCallback((mode: ViewMode) => {
    setViewMode(mode);
    controllerRef.current?.setViewMode(mode);
  }, []);

  const handleSelectRenderQuality = useCallback((quality: RenderQuality) => {
    renderQualityRef.current = quality;
    setRenderQuality(quality);
    controllerRef.current?.setRenderQuality(quality);
  }, []);

  const handleSelectPreset = useCallback((preset: CameraPresetId) => {
    setActivePreset(preset);
    setActiveBookmarkId(null);
    controllerRef.current?.setCameraPreset(preset);
  }, []);

  const handleSaveCurrentView = useCallback(
    (customName: string) => {
      const pose = controllerRef.current?.getCameraPose();
      if (!pose) return;
      const trimmed = customName.trim();
      const id = `view-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const prev = savedViewsRef.current;
      const name = trimmed.length > 0 ? trimmed : createDefaultViewName(activeScene, prev);
      const entry: SavedCameraView = {
        id,
        name,
        sceneId: activeScene,
        createdAt: Date.now(),
        ...pose,
      };
      const next = [entry, ...prev];
      savedViewsRef.current = next;
      persistSavedCameraViews(next);
      setSavedViews(next);
      setActivePreset(null);
      setActiveBookmarkId(id);
    },
    [activeScene],
  );

  const handleSelectSavedView = useCallback((view: SavedCameraView) => {
    setActiveScene(view.sceneId);
    setActivePreset(null);
    setActiveBookmarkId(view.id);
    setSceneLoadError(false);
    controllerRef.current?.setActiveScene(view.sceneId, view);
  }, []);

  const handleUpdateSavedViewPose = useCallback(
    (viewId: string) => {
      const pose = controllerRef.current?.getCameraPose();
      if (!pose) return;
      const next = savedViewsRef.current.map((v) =>
        v.id === viewId
          ? {
              ...v,
              sceneId: activeScene,
              ...pose,
            }
          : v,
      );
      savedViewsRef.current = next;
      persistSavedCameraViews(next);
      setSavedViews(next);
      setActivePreset(null);
      setActiveBookmarkId(viewId);
    },
    [activeScene],
  );

  const handleRenameSavedView = useCallback((viewId: string, nextName: string) => {
    const trimmed = nextName.trim();
    if (!trimmed) return;
    const next = savedViewsRef.current.map((v) => (v.id === viewId ? { ...v, name: trimmed } : v));
    savedViewsRef.current = next;
    persistSavedCameraViews(next);
    setSavedViews(next);
  }, []);

  const handleDeleteSavedView = useCallback((viewId: string) => {
    const next = savedViewsRef.current.filter((v) => v.id !== viewId);
    savedViewsRef.current = next;
    persistSavedCameraViews(next);
    setSavedViews(next);
    setActiveBookmarkId((prev) => (prev === viewId ? null : prev));
  }, []);

  const handleToggleLayer = useCallback((key: keyof LayerVisibility) => {
    const next = { ...layersRef.current, [key]: !layersRef.current[key] };
    layersRef.current = next;
    setLayers(next);
    controllerRef.current?.setLayerVisibility(next);
  }, []);

  const handleChangeLighting = useCallback((key: keyof LightingSettings, value: number) => {
    const next = { ...lightingRef.current, [key]: value };
    lightingRef.current = next;
    setLightingSettings(next);
    controllerRef.current?.setLightingSettings(next);
  }, []);

  const handleResetLighting = useCallback(() => {
    const next = { ...DEFAULT_LIGHTING_SETTINGS };
    lightingRef.current = next;
    setLightingSettings(next);
    controllerRef.current?.setLightingSettings(next);
  }, []);

  const handleChangeCustomization = useCallback(
    (sceneId: CustomizableSceneId, patch: Partial<SceneCustomization>) => {
      const prev = sceneCustomizationsRef.current;
      const updatedScene: SceneCustomization = {
        ...prev[sceneId],
        ...patch,
      };
      const nextMap: SceneCustomizationsMap = {
        ...prev,
        [sceneId]: updatedScene,
      };
      sceneCustomizationsRef.current = nextMap;
      setSceneCustomizations(nextMap);
      persistSceneCustomizations(nextMap);
      controllerRef.current?.setSceneCustomization(sceneId, updatedScene);
    },
    [],
  );

  const handleResetCustomization = useCallback((sceneId: CustomizableSceneId) => {
    const def = { ...DEFAULT_SCENE_CUSTOMIZATIONS[sceneId] };
    const nextMap: SceneCustomizationsMap = {
      ...sceneCustomizationsRef.current,
      [sceneId]: def,
    };
    sceneCustomizationsRef.current = nextMap;
    setSceneCustomizations(nextMap);
    persistSceneCustomizations(nextMap);
    controllerRef.current?.setSceneCustomization(sceneId, def);
  }, []);

  const handleResetCamera = useCallback(() => {
    setActivePreset('hero');
    setActiveBookmarkId(null);
    controllerRef.current?.resetCamera();
  }, []);

  const handleToggleAnimation = useCallback(() => {
    const next = !animationPlayingRef.current;
    animationPlayingRef.current = next;
    setAnimationPlaying(next);
    controllerRef.current?.setAnimationPlaying(next);
  }, []);

  // Track the transient export-message timer so it is cancelled on unmount and
  // superseded by a later export, avoiding a stale callback touching state.
  const clearExportTimer = useCallback(() => {
    if (exportTimerRef.current !== null) {
      window.clearTimeout(exportTimerRef.current);
      exportTimerRef.current = null;
    }
  }, []);

  const flashExportMessage = useCallback(
    (message: string) => {
      setExportMessage(message);
      clearExportTimer();
      exportTimerRef.current = window.setTimeout(() => {
        exportTimerRef.current = null;
        setExportMessage(null);
      }, 2600);
    },
    [clearExportTimer],
  );

  const handleExportImage = useCallback(() => {
    const dataUrl = controllerRef.current?.captureScreenshot();
    if (!dataUrl || dataUrl.length < 1000) {
      flashExportMessage('擷取失敗，請再試一次');
      return;
    }
    const versionTag = renderQuality === 'high' ? 'v2-high' : 'v1-low';
    const slug = [activeScene, versionTag, viewMode, activePreset ?? 'custom']
      .map((part) => part.toLowerCase().replace(/[^a-z0-9-]+/g, '-'))
      .join('-');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `scene-${slug}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    flashExportMessage('參考圖已匯出');
  }, [activePreset, activeScene, renderQuality, viewMode, flashExportMessage]);

  const handleRetrySceneLoad = useCallback(() => {
    setSceneLoadError(false);
    controllerRef.current?.setActiveScene(activeScene);
  }, [activeScene]);

  // Keyboard shortcuts: Space toggles animation, Q toggles Low/High quality, H hides/shows HUD, R resets view, 1-4 switch camera presets
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.closest(
          'button, a, [role="button"], [role="tab"], [role="radio"], [role="checkbox"], [role="switch"], [role="option"], [role="menuitem"], [contenteditable="true"]',
        )
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleToggleAnimation();
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'q') {
        const next: RenderQuality = renderQualityRef.current === 'low' ? 'high' : 'low';
        renderQualityRef.current = next;
        setRenderQuality(next);
        controllerRef.current?.setRenderQuality(next);
      } else if (key === 'h') {
        setHudCollapsed((prev) => !prev);
      } else if (key === 'r') {
        handleResetCamera();
      } else if (key === '1') {
        handleSelectPreset('hero');
      } else if (key === '2') {
        handleSelectPreset('focal');
      } else if (key === '3') {
        handleSelectPreset('scale');
      } else if (key === '4') {
        handleSelectPreset('aerial');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleResetCamera, handleSelectPreset, handleToggleAnimation]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0c1026]">
      {/* Isolated full-bleed WebGL canvas mount */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 h-full w-full"
        aria-label="低多邊形 3D 建模拆解互動檢視區"
      />

      {/* Graceful fallback if WebGL is unavailable or context lost */}
      {(webglError || contextLost) && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0c1026] p-6" role="alert">
          <div className="max-w-md rounded-xl border border-[#8a9ee0]/25 bg-[#121733] p-6 text-center">
            <h2 className="text-base font-semibold text-[#f0f3fc]">
              {webglError ? '無法啟動 WebGL 3D 渲染環境' : 'WebGL 繪圖內容暫時中斷'}
            </h2>
            <p className="mt-2 text-sm text-[#9eaad0]">
              {webglError
                ? '請確認瀏覽器已啟用硬體加速或 WebGL 支援後重新整理頁面。'
                : '系統正在嘗試恢復 3D 場景渲染，若持續無畫面請重新整理頁面。'}
            </p>
          </div>
        </div>
      )}

      {/* Scene chunk failed to load: offer an explicit retry instead of a blank view */}
      {sceneLoadError && !webglError && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0c1026]/85 p-6" role="alert">
          <div className="max-w-md rounded-xl border border-[#8a9ee0]/25 bg-[#121733] p-6 text-center">
            <h2 className="text-base font-semibold text-[#f0f3fc]">場景載入失敗</h2>
            <p className="mt-2 text-sm text-[#9eaad0]">
              場景資料未能從網路載入，可能是暫時的網路問題。請確認連線後重試。
            </p>
            <button
              type="button"
              onClick={handleRetrySceneLoad}
              className="mt-4 rounded-lg bg-[#5b7cfa] px-4 py-2 text-sm font-medium text-white hover:bg-[#4a68e0]"
            >
              重試載入
            </button>
          </div>
        </div>
      )}

      {/* Transient export status toast */}
      {exportMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-30 -translate-x-1/2 rounded-lg border border-[#8a9ee0]/25 bg-[#121733]/95 px-4 py-2 text-sm text-[#f0f3fc] shadow-lg"
        >
          {exportMessage}
        </div>
      )}

      {/* Compact viewport-first modeling breakdown HUD. Kept mounted even under the
          WebGL error overlay so drawer / rename / input local state is not reset. */}
      <BreakdownHud
          activeScene={activeScene}
          viewMode={viewMode}
          renderQuality={renderQuality}
          activePreset={activePreset}
          savedViews={savedViews}
          activeBookmarkId={activeBookmarkId}
          layers={layers}
          lightingSettings={lightingSettings}
          sceneCustomizations={sceneCustomizations}
          hudCollapsed={hudCollapsed}
          animationPlaying={animationPlaying}
          onSelectScene={handleSelectScene}
          onToggleCollapse={() => setHudCollapsed((prev) => !prev)}
          onToggleAnimation={handleToggleAnimation}
          onSelectViewMode={handleSelectViewMode}
          onSelectRenderQuality={handleSelectRenderQuality}
          onSelectPreset={handleSelectPreset}
          onSaveCurrentView={handleSaveCurrentView}
          onSelectSavedView={handleSelectSavedView}
          onUpdateSavedViewPose={handleUpdateSavedViewPose}
          onRenameSavedView={handleRenameSavedView}
          onDeleteSavedView={handleDeleteSavedView}
          onToggleLayer={handleToggleLayer}
          onChangeLighting={handleChangeLighting}
          onResetLighting={handleResetLighting}
          onChangeCustomization={handleChangeCustomization}
          onResetCustomization={handleResetCustomization}
          onResetCamera={handleResetCamera}
          onExportImage={handleExportImage}
        />
    </main>
  );
}
