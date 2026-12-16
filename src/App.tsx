import { useCallback, useEffect, useRef, useState } from 'react';
import { BreakdownHud, DrawerId } from './components/BreakdownHud';
import { CommandPalette } from './components/CommandPalette';
import { CompositionOverlay } from './components/CompositionOverlay';
import { ModelGalleryModal } from './components/ModelGalleryModal';
import { ShortcutModal } from './components/ShortcutModal';
import { createStreetScene } from './scene/createStreetScene';
import {
  CUSTOM_ACCENT_PALETTES,
  CUSTOM_ATMOSPHERE_OPTIONS,
  CustomizableSceneId,
  DEFAULT_SCENE_CUSTOMIZATIONS,
  CUSTOM_SIGN_OPTIONS,
  CUSTOM_STREET_KIT_OPTIONS,
  SceneCustomization,
  SceneCustomizationsMap,
  loadSceneCustomizations,
  persistSceneCustomizations,
} from './scene/customizerConfig';
import {
  MAX_SAVED_VIEWS,
  createDefaultViewName,
  loadSavedCameraViews,
  persistSavedCameraViews,
} from './scene/savedViewsStorage';
import { CameraNavMode, TourSpeed } from './scene/cameraModes';
import { AtmospherePresetId, getAtmospherePreset } from './scene/atmospherePresets';
import {
  ExplorationLandmark,
  ExplorationProgress,
  loadExplorationProgress,
  persistExplorationProgress,
} from './scene/explorationData';
import {
  ColorFilterId,
  CompositionGuideId,
  buildUrlHashState,
  compositePhotoScreenshot,
  getColorFilterCss,
  parseUrlHashState,
} from './scene/photoStudio';
import {
  SpeedScoutRun,
  SpeedScoutStats,
  createSpeedScoutRun,
  formatChallengeDuration,
  loadSpeedScoutStats,
  markSpeedScoutTarget,
  persistSpeedScoutStats,
} from './scene/challengeData';
import {
  TIME_OF_DAY_PRESETS,
  evaluateTimeOfDayLighting,
  getTimeOfDayLabel,
  normalizeHour,
} from './scene/timeOfDay';
import {
  MAX_STORYBOARD_KEYFRAMES,
  StoryboardKeyframe,
  StoryboardMap,
  createPresetStoryboard,
  loadStoryboards,
  persistStoryboards,
  sampleStoryboardPose,
} from './scene/storyboardData';
import { CinematicMoodBundle } from './scene/cinematicBundles';
import {
  loadFavoriteScenes,
  persistFavoriteScenes,
  toggleFavoriteScene,
} from './scene/favoritesStorage';
import {
  CameraPresetId,
  DEFAULT_LAYER_VISIBILITY,
  DEFAULT_LIGHTING_SETTINGS,
  InspectedObjectInfo,
  LayerVisibility,
  LightingSettings,
  RenderQuality,
  SCENE_CONFIGS,
  SavedCameraView,
  SceneController,
  SceneId,
  TelemetrySnapshot,
  ViewMode,
} from './scene/types';
import { AmbientAudioEngine } from './utils/ambientAudio';

const ALL_SCENE_IDS = Object.keys(SCENE_CONFIGS) as SceneId[];
const NAV_MODE_CYCLE: readonly CameraNavMode[] = ['orbit', 'walk', 'fly'];
const TOUR_SPEED_CYCLE: readonly TourSpeed[] = [0.5, 1, 2];
const VIEW_MODE_CYCLE: readonly ViewMode[] = ['lit', 'clay', 'wireframe', 'lightmap'];

export default function App() {
  const initialHashRef = useRef(
    typeof window !== 'undefined' ? parseUrlHashState(window.location.hash) : {},
  );
  const initialSceneId: SceneId = initialHashRef.current.sceneId ?? 'street';
  const initialQuality: RenderQuality = initialHashRef.current.quality ?? 'low';
  const initialAtmo: AtmospherePresetId | undefined = initialHashRef.current.atmosphere;
  const initialFilter: ColorFilterId = initialHashRef.current.filter ?? 'none';
  const initialFov: number =
    initialHashRef.current.fov ?? SCENE_CONFIGS[initialSceneId].presets.hero.fov ?? 46;
  const initialTod: number = initialHashRef.current.tod ?? 22.5;

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SceneController | null>(null);
  const audioRef = useRef<AmbientAudioEngine | null>(null);

  const [activeScene, setActiveScene] = useState<SceneId>(initialSceneId);
  const [sceneLoading, setSceneLoading] = useState(false);
  const [activeDrawer, setActiveDrawer] = useState<DrawerId>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('lit');
  const [renderQuality, setRenderQuality] = useState<RenderQuality>(initialQuality);
  const [activePreset, setActivePreset] = useState<CameraPresetId | null>('hero');
  const [savedViews, setSavedViews] = useState<SavedCameraView[]>(() => loadSavedCameraViews());
  const [activeBookmarkId, setActiveBookmarkId] = useState<string | null>(null);
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [animationPlaying, setAnimationPlaying] = useState(true);
  const [webglError, setWebglError] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [sceneLoadError, setSceneLoadError] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [layers, setLayers] = useState<LayerVisibility>({ ...DEFAULT_LAYER_VISIBILITY });
  const [activeAtmosphereId, setActiveAtmosphereId] = useState<AtmospherePresetId | undefined>(
    initialAtmo,
  );
  const [lightingSettings, setLightingSettings] = useState<LightingSettings>(() =>
    initialAtmo ? { ...getAtmospherePreset(initialAtmo).settings } : { ...DEFAULT_LIGHTING_SETTINGS },
  );
  const [sceneCustomizations, setSceneCustomizations] = useState<SceneCustomizationsMap>(() =>
    loadSceneCustomizations(),
  );

  // V2.1 + V2.2 Interactive States
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [modelGalleryOpen, setModelGalleryOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [cameraNavMode, setCameraNavMode] = useState<CameraNavMode>('orbit');
  const [autoTourActive, setAutoTourActive] = useState(false);
  const [tourSpeed, setTourSpeed] = useState<TourSpeed>(1);
  const [inspectMode, setInspectMode] = useState(false);
  const [inspectedObject, setInspectedObject] = useState<InspectedObjectInfo | null>(null);
  const [explorationOverlay, setExplorationOverlay] = useState(false);
  const [favoriteSceneIds, setFavoriteSceneIds] = useState<SceneId[]>(() => loadFavoriteScenes());
  const [explorationProgress, setExplorationProgress] = useState<ExplorationProgress>(() => {
    const loaded = loadExplorationProgress();
    const favCount = loadFavoriteScenes().length;
    let next = loaded;
    if (!loaded.visitedSceneIds.includes(initialSceneId)) {
      next = { ...next, visitedSceneIds: [...next.visitedSceneIds, initialSceneId] };
    }
    if ((next.favoritesCount ?? 0) !== favCount) {
      next = { ...next, favoritesCount: favCount };
    }
    if (next !== loaded) {
      persistExplorationProgress(next);
    }
    return next;
  });
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [audioVolume, setAudioVolume] = useState(0.45);
  const [showTelemetry, setShowTelemetry] = useState(false);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot | null>(null);

  // V2.2 Photo Studio & Speed-Scout Challenge States
  const [compositionGuide, setCompositionGuide] = useState<CompositionGuideId>('none');
  const [colorFilter, setColorFilter] = useState<ColorFilterId>(initialFilter);
  const [cameraFov, setCameraFov] = useState<number>(initialFov);
  const [activeChallenge, setActiveChallenge] = useState<SpeedScoutRun | null>(null);
  const [challengeElapsedSec, setChallengeElapsedSec] = useState(0);
  const [speedScoutStats, setSpeedScoutStats] = useState<SpeedScoutStats>(() =>
    loadSpeedScoutStats(),
  );

  // V2.3 Time-of-Day & Director Storyboard States
  const [timeOfDayHour, setTimeOfDayHour] = useState<number>(initialTod);
  const [timeAutoCycle, setTimeAutoCycle] = useState<boolean>(false);
  const [storyboards, setStoryboards] = useState<StoryboardMap>(() => loadStoryboards());
  const [directorPlaying, setDirectorPlaying] = useState<boolean>(false);
  const [directorSegmentSec, setDirectorSegmentSec] = useState<number>(4);
  const [directorLoop, setDirectorLoop] = useState<boolean>(true);

  const sceneCustomizationsRef = useRef<SceneCustomizationsMap>(sceneCustomizations);
  const initialCustomizationsRef = useRef<SceneCustomizationsMap>(sceneCustomizations);
  const savedViewsRef = useRef<SavedCameraView[]>(savedViews);
  const layersRef = useRef<LayerVisibility>(layers);
  const lightingRef = useRef<LightingSettings>(lightingSettings);
  const animationPlayingRef = useRef(animationPlaying);
  const renderQualityRef = useRef(renderQuality);
  const viewModeRef = useRef(viewMode);
  const activeSceneRef = useRef<SceneId>(activeScene);
  const cameraNavModeRef = useRef<CameraNavMode>(cameraNavMode);
  const autoTourRef = useRef(autoTourActive);
  const inspectModeRef = useRef(inspectMode);
  const explorationOverlayRef = useRef(explorationOverlay);
  const explorationProgressRef = useRef<ExplorationProgress>(explorationProgress);
  const activeChallengeRef = useRef<SpeedScoutRun | null>(activeChallenge);
  const speedScoutStatsRef = useRef<SpeedScoutStats>(speedScoutStats);
  const timeOfDayHourRef = useRef<number>(timeOfDayHour);
  const storyboardsRef = useRef<StoryboardMap>(storyboards);
  const directorPlayingRef = useRef<boolean>(directorPlaying);
  const favoriteSceneIdsRef = useRef<SceneId[]>(favoriteSceneIds);
  const toastTimerRef = useRef<number | null>(null);

  const flashToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToastMessage(null);
    }, 2800);
  }, []);

  const updateExploration = useCallback(
    (updater: (prev: ExplorationProgress) => ExplorationProgress) => {
      const next = updater(explorationProgressRef.current);
      explorationProgressRef.current = next;
      setExplorationProgress(next);
      persistExplorationProgress(next);
      controllerRef.current?.setExplorationOverlay(
        explorationOverlayRef.current,
        next.discoveredLandmarkIds,
      );
    },
    [],
  );

  const advanceSpeedScoutIfMatching = useCallback(
    (landmarkId: string) => {
      const current = activeChallengeRef.current;
      if (!current) return;
      const { nextRun, matched, justCompleted } = markSpeedScoutTarget(current, landmarkId, Date.now());
      if (!matched) return;

      if (justCompleted && nextRun.finishedAtMs !== null) {
        const elapsedSec = Math.max(0.1, (nextRun.finishedAtMs - nextRun.startedAtMs) / 1000);
        const prevStats = speedScoutStatsRef.current;
        const nextStats: SpeedScoutStats = {
          bestTimeSec:
            prevStats.bestTimeSec === null
              ? elapsedSec
              : Math.min(prevStats.bestTimeSec, elapsedSec),
          completedRuns: prevStats.completedRuns + 1,
        };
        speedScoutStatsRef.current = nextStats;
        setSpeedScoutStats(nextStats);
        persistSpeedScoutStats(nextStats);
        activeChallengeRef.current = null;
        setActiveChallenge(null);
        setChallengeElapsedSec(0);
        updateExploration((prev) => ({
          ...prev,
          speedScoutWins: (prev.speedScoutWins ?? 0) + 1,
        }));
        audioRef.current?.playChallengeCompleteFanfare();
        flashToast(`限時勘景完賽！耗時 ${formatChallengeDuration(elapsedSec)}`);
      } else {
        activeChallengeRef.current = nextRun;
        setActiveChallenge(nextRun);
        flashToast(
          `勘景目標達成 (${nextRun.completedIds.length}/${nextRun.targets.length})`,
        );
      }
    },
    [flashToast, updateExploration],
  );

  // Initialize procedural ambient audio engine lazily & clean up on unmount
  useEffect(() => {
    const engine = new AmbientAudioEngine();
    audioRef.current = engine;
    const onVis = () => {
      engine.setHidden(document.hidden);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      engine.dispose();
      audioRef.current = null;
    };
  }, []);

  // Speed-Scout elapsed clock (100ms precision only while active)
  useEffect(() => {
    if (!activeChallenge) return;
    const id = window.setInterval(() => {
      setChallengeElapsedSec(Math.max(0, (Date.now() - activeChallenge.startedAtMs) / 1000));
    }, 100);
    return () => window.clearInterval(id);
  }, [activeChallenge]);

  // V2.3 Time-of-Day Auto-Cycle (200ms smooth step)
  useEffect(() => {
    if (!timeAutoCycle) return;
    const id = window.setInterval(() => {
      const nextHour = normalizeHour(timeOfDayHourRef.current + 0.1);
      timeOfDayHourRef.current = nextHour;
      setTimeOfDayHour(nextHour);
      const nextLight = evaluateTimeOfDayLighting(nextHour, lightingRef.current);
      lightingRef.current = nextLight;
      setLightingSettings(nextLight);
      controllerRef.current?.setLightingSettings(nextLight);
    }, 200);
    return () => window.clearInterval(id);
  }, [timeAutoCycle]);

  // V2.3 Director Storyboard Keyframe Playback RAF loop
  useEffect(() => {
    if (!directorPlaying) return;
    const keyframes = storyboardsRef.current[activeSceneRef.current] ?? [];
    if (keyframes.length < 2) {
      directorPlayingRef.current = false;
      setDirectorPlaying(false);
      return;
    }

    const totalMs = Math.max(1, keyframes.length - 1) * directorSegmentSec * 1000;
    const startedAt = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      if (!directorPlayingRef.current) return;
      const elapsed = now - startedAt;
      let progress01 = elapsed / totalMs;
      if (progress01 >= 1) {
        if (directorLoop) {
          progress01 = progress01 % 1;
        } else {
          const finalPose = sampleStoryboardPose(keyframes, 1);
          if (finalPose) {
            controllerRef.current?.setCameraPose(finalPose, true);
            setCameraFov(finalPose.fov);
          }
          directorPlayingRef.current = false;
          setDirectorPlaying(false);
          return;
        }
      }
      const pose = sampleStoryboardPose(keyframes, progress01);
      if (pose) {
        controllerRef.current?.setCameraPose(pose, true);
        setCameraFov(pose.fov);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [directorPlaying, directorSegmentSec, directorLoop, activeScene]);

  // Mount Three.js once in an isolated ref container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const controller = createStreetScene({
      container: mount,
      initialSceneId,
      initialCustomizations: initialCustomizationsRef.current,
      onCameraInteract: () => {
        setActiveBookmarkId(null);
        setActivePreset(null);
        if (directorPlayingRef.current) {
          directorPlayingRef.current = false;
          setDirectorPlaying(false);
        }
      },
      onContextLost: () => setContextLost(true),
      onContextRestored: () => setContextLost(false),
      onWebGLError: () => setWebglError(true),
      onSceneLoadError: () => setSceneLoadError(true),
      onSceneLoadingChange: (loading) => setSceneLoading(loading),
      onAutoTourStopped: () => {
        autoTourRef.current = false;
        setAutoTourActive(false);
      },
      onObjectInspected: (info) => {
        setInspectedObject(info);
        if (info) {
          updateExploration((prev) => ({
            ...prev,
            inspectedCount: prev.inspectedCount + 1,
          }));
        }
      },
      onLandmarkDiscovered: (landmark) => {
        const already = explorationProgressRef.current.discoveredLandmarkIds.includes(landmark.id);
        if (!already) {
          updateExploration((prev) => ({
            ...prev,
            discoveredLandmarkIds: [...prev.discoveredLandmarkIds, landmark.id],
          }));
          audioRef.current?.playDiscoverChime();
          flashToast(`已收錄地標：${landmark.title}`);
        } else if (!activeChallengeRef.current) {
          flashToast(`已收錄過：${landmark.title}`);
        }
        advanceSpeedScoutIfMatching(landmark.id);
      },
    });

    if (!controller) {
      setWebglError(true);
      return;
    }

    controllerRef.current = controller;

    // Synchronize persisted discovered landmarks immediately on mount
    controller.setExplorationOverlay(
      explorationOverlayRef.current,
      explorationProgressRef.current.discoveredLandmarkIds,
    );

    // Apply initial URL hash quality, atmosphere & FOV if supplied
    if (initialQuality === 'high') {
      controller.setRenderQuality('high');
    }
    if (initialAtmo) {
      controller.setLightingSettings(lightingRef.current);
    }
    if (initialHashRef.current.fov !== undefined) {
      controller.setCameraFov(initialHashRef.current.fov);
    }
    if (initialHashRef.current.tod !== undefined) {
      const todLight = evaluateTimeOfDayLighting(initialHashRef.current.tod, lightingRef.current);
      lightingRef.current = todLight;
      setLightingSettings(todLight);
      controller.setLightingSettings(todLight);
    }

    return () => {
      controller.dispose();
      controllerRef.current = null;
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, [advanceSpeedScoutIfMatching, flashToast, initialAtmo, initialQuality, initialSceneId, updateExploration]);

  // Poll telemetry at 4Hz whenever telemetry pill is visible OR Walk/Fly live compass is active
  useEffect(() => {
    if (!showTelemetry && cameraNavMode === 'orbit') return;
    const sample = () => {
      const snap = controllerRef.current?.getTelemetry() ?? null;
      setTelemetry(snap);
    };
    sample();
    const id = window.setInterval(sample, 250);
    return () => window.clearInterval(id);
  }, [showTelemetry, cameraNavMode]);

  const handleSelectScene = useCallback(
    (sceneId: SceneId) => {
      if (directorPlayingRef.current) {
        directorPlayingRef.current = false;
        setDirectorPlaying(false);
      }
      activeSceneRef.current = sceneId;
      setActiveScene(sceneId);
      setActivePreset('hero');
      setActiveBookmarkId(null);
      setSceneLoadError(false);
      setInspectedObject(null);
      setCameraFov(SCENE_CONFIGS[sceneId].presets.hero.fov ?? 46);
      controllerRef.current?.setActiveScene(sceneId);
      audioRef.current?.setSceneProfile(sceneId);
      if (!explorationProgressRef.current.visitedSceneIds.includes(sceneId)) {
        updateExploration((prev) => ({
          ...prev,
          visitedSceneIds: [...prev.visitedSceneIds, sceneId],
        }));
      }
    },
    [updateExploration],
  );

  const handleStepScene = useCallback(
    (delta: -1 | 1) => {
      const idx = ALL_SCENE_IDS.indexOf(activeSceneRef.current);
      const nextIdx = (idx + delta + ALL_SCENE_IDS.length) % ALL_SCENE_IDS.length;
      handleSelectScene(ALL_SCENE_IDS[nextIdx]);
    },
    [handleSelectScene],
  );

  const handleToggleFavoriteScene = useCallback(
    (sceneId: SceneId) => {
      const next = toggleFavoriteScene(favoriteSceneIdsRef.current, sceneId);
      const added = next.length > favoriteSceneIdsRef.current.length;
      favoriteSceneIdsRef.current = next;
      setFavoriteSceneIds(next);
      persistFavoriteScenes(next);
      updateExploration((prev) => ({ ...prev, favoritesCount: next.length }));
      flashToast(
        added
          ? `已收藏場景：${SCENE_CONFIGS[sceneId].shortLabel}`
          : `已取消收藏：${SCENE_CONFIGS[sceneId].shortLabel}`,
      );
    },
    [flashToast, updateExploration],
  );

  const handleSelectViewMode = useCallback((mode: ViewMode) => {
    viewModeRef.current = mode;
    setViewMode(mode);
    controllerRef.current?.setViewMode(mode);
  }, []);

  const handleCycleViewMode = useCallback(() => {
    const idx = VIEW_MODE_CYCLE.indexOf(viewModeRef.current);
    const next = VIEW_MODE_CYCLE[(idx + 1) % VIEW_MODE_CYCLE.length];
    handleSelectViewMode(next);
    const labels: Record<ViewMode, string> = {
      lit: '實景',
      clay: '黏土',
      wireframe: '線框',
      lightmap: '光圖',
    };
    flashToast(`著色模式：${labels[next]}`);
  }, [flashToast, handleSelectViewMode]);

  const handleSelectRenderQuality = useCallback(
    (quality: RenderQuality) => {
      renderQualityRef.current = quality;
      setRenderQuality(quality);
      controllerRef.current?.setRenderQuality(quality);
      if (quality === 'high' && !explorationProgressRef.current.highPolyUsed) {
        updateExploration((prev) => ({ ...prev, highPolyUsed: true }));
      }
    },
    [updateExploration],
  );

  const handleSelectPreset = useCallback((preset: CameraPresetId) => {
    if (directorPlayingRef.current) {
      directorPlayingRef.current = false;
      setDirectorPlaying(false);
    }
    setActivePreset(preset);
    setActiveBookmarkId(null);
    const presetFov = SCENE_CONFIGS[activeSceneRef.current].presets[preset].fov ?? 46;
    setCameraFov(presetFov);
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
      const next = [entry, ...prev].slice(0, MAX_SAVED_VIEWS);
      savedViewsRef.current = next;
      persistSavedCameraViews(next);
      setSavedViews(next);
      setActivePreset(null);
      setActiveBookmarkId(id);
      flashToast(`已儲存視角書籤：${name}`);
    },
    [activeScene, flashToast],
  );

  const handleSelectSavedView = useCallback((view: SavedCameraView) => {
    if (directorPlayingRef.current) {
      directorPlayingRef.current = false;
      setDirectorPlaying(false);
    }
    activeSceneRef.current = view.sceneId;
    setActiveScene(view.sceneId);
    setActivePreset(null);
    setActiveBookmarkId(view.id);
    setSceneLoadError(false);
    setCameraFov(view.fov);
    controllerRef.current?.setActiveScene(view.sceneId, view);
    audioRef.current?.setSceneProfile(view.sceneId);
  }, []);

  const handleUpdateSavedViewPose = useCallback(
    (viewId: string) => {
      const pose = controllerRef.current?.getCameraPose();
      if (!pose) return;
      const next = savedViewsRef.current.map((v) =>
        v.id === viewId ? { ...v, sceneId: activeScene, ...pose } : v,
      );
      savedViewsRef.current = next;
      persistSavedCameraViews(next);
      setSavedViews(next);
      setActivePreset(null);
      setActiveBookmarkId(viewId);
      flashToast('已更新書籤視角');
    },
    [activeScene, flashToast],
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
    setTimeAutoCycle(false);
    const next = { ...lightingRef.current, [key]: value };
    lightingRef.current = next;
    setActiveAtmosphereId(undefined);
    setLightingSettings(next);
    controllerRef.current?.setLightingSettings(next);
    if (typeof next.rainIntensity === 'number') audioRef.current?.setRainIntensity(next.rainIntensity);
  }, []);

  const handleApplyAtmospherePreset = useCallback(
    (presetId: AtmospherePresetId) => {
      setTimeAutoCycle(false);
      const preset = getAtmospherePreset(presetId);
      const next: LightingSettings = { ...preset.settings };
      lightingRef.current = next;
      setActiveAtmosphereId(presetId);
      setLightingSettings(next);
      controllerRef.current?.setLightingSettings(next);
      if (typeof next.rainIntensity === 'number') audioRef.current?.setRainIntensity(next.rainIntensity);
      flashToast(`已套用氛圍：${preset.label}`);
    },
    [flashToast],
  );

  const handleResetLighting = useCallback(() => {
    setTimeAutoCycle(false);
    const next = { ...DEFAULT_LIGHTING_SETTINGS };
    lightingRef.current = next;
    setActiveAtmosphereId(undefined);
    setLightingSettings(next);
    controllerRef.current?.setLightingSettings(next);
    if (typeof next.rainIntensity === 'number') audioRef.current?.setRainIntensity(next.rainIntensity);
  }, []);

  const handleChangeTimeOfDay = useCallback(
    (hour: number) => {
      const normalized = normalizeHour(hour);
      timeOfDayHourRef.current = normalized;
      setTimeOfDayHour(normalized);
      const nextLight = evaluateTimeOfDayLighting(normalized, lightingRef.current);
      lightingRef.current = nextLight;
      setActiveAtmosphereId(undefined);
      setLightingSettings(nextLight);
      controllerRef.current?.setLightingSettings(nextLight);
      if (!explorationProgressRef.current.timeOfDayUsed) {
        updateExploration((prev) => ({ ...prev, timeOfDayUsed: true }));
      }
    },
    [updateExploration],
  );

  const handleToggleTimeAutoCycle = useCallback(() => {
    setTimeAutoCycle((prev) => {
      const next = !prev;
      if (next && !explorationProgressRef.current.timeOfDayUsed) {
        updateExploration((p) => ({ ...p, timeOfDayUsed: true }));
      }
      flashToast(next ? '已開啟 24H 晝夜時間流逝' : '已暫停晝夜時間流逝');
      return next;
    });
  }, [flashToast, updateExploration]);

  const handleCycleTimeOfDayPreset = useCallback(() => {
    setTimeAutoCycle(false);
    const current = timeOfDayHourRef.current;
    const nextPreset =
      TIME_OF_DAY_PRESETS.find((p) => p.hour > current + 0.3) ?? TIME_OF_DAY_PRESETS[0];
    handleChangeTimeOfDay(nextPreset.hour);
    flashToast(`晝夜時刻：${getTimeOfDayLabel(nextPreset.hour)}`);
  }, [flashToast, handleChangeTimeOfDay]);

  // Director Storyboard Handlers
  const updateActiveStoryboard = useCallback((nextList: StoryboardKeyframe[]) => {
    const sceneId = activeSceneRef.current;
    const nextMap: StoryboardMap = {
      ...storyboardsRef.current,
      [sceneId]: nextList,
    };
    storyboardsRef.current = nextMap;
    setStoryboards(nextMap);
    persistStoryboards(nextMap);
  }, []);

  const handleRecordDirectorKeyframe = useCallback(() => {
    const pose = controllerRef.current?.getCameraPose();
    if (!pose) return;
    const current = storyboardsRef.current[activeSceneRef.current] ?? [];
    if (current.length >= MAX_STORYBOARD_KEYFRAMES) {
      flashToast(`每個場景最多可記錄 ${MAX_STORYBOARD_KEYFRAMES} 個關鍵鏡位`);
      return;
    }
    const nextFrame: StoryboardKeyframe = {
      id: `kf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: `自訂鏡位 ${current.length + 1}`,
      pose,
    };
    updateActiveStoryboard([...current, nextFrame]);
    flashToast(`已加入運鏡關鍵影格 (${current.length + 1}/${MAX_STORYBOARD_KEYFRAMES})`);
  }, [flashToast, updateActiveStoryboard]);

  const handleApplyPresetStoryboard = useCallback(() => {
    const presetFrames = createPresetStoryboard(activeSceneRef.current);
    updateActiveStoryboard(presetFrames);
    flashToast('已套用 3 鏡電影運鏡劇本');
  }, [flashToast, updateActiveStoryboard]);

  const handlePlayStopDirector = useCallback(() => {
    if (directorPlayingRef.current) {
      directorPlayingRef.current = false;
      setDirectorPlaying(false);
      flashToast('已停止導演運鏡播放');
      return;
    }
    const frames = storyboardsRef.current[activeSceneRef.current] ?? [];
    if (frames.length < 2) {
      flashToast('請至少記錄 2 個鏡位，或點擊「套用 3 鏡劇本」');
      return;
    }
    if (autoTourRef.current) {
      autoTourRef.current = false;
      setAutoTourActive(false);
      controllerRef.current?.setAutoTour(false);
    }
    if (cameraNavModeRef.current !== 'orbit') {
      cameraNavModeRef.current = 'orbit';
      setCameraNavMode('orbit');
      controllerRef.current?.setCameraNavMode('orbit');
    }
    directorPlayingRef.current = true;
    setDirectorPlaying(true);
    setActiveDrawer(null);
    if (!explorationProgressRef.current.directorPlayed) {
      updateExploration((prev) => ({ ...prev, directorPlayed: true }));
    }
    flashToast('開始播放電影關鍵影格運鏡');
  }, [flashToast, updateExploration]);

  const handleJumpToDirectorKeyframe = useCallback((kf: StoryboardKeyframe) => {
    if (directorPlayingRef.current) {
      directorPlayingRef.current = false;
      setDirectorPlaying(false);
    }
    setActivePreset(null);
    setCameraFov(kf.pose.fov);
    controllerRef.current?.setCameraPose(kf.pose, false);
  }, []);

  const handleDeleteDirectorKeyframe = useCallback(
    (id: string) => {
      const current = storyboardsRef.current[activeSceneRef.current] ?? [];
      const next = current.filter((k) => k.id !== id);
      if (next.length < 2 && directorPlayingRef.current) {
        directorPlayingRef.current = false;
        setDirectorPlaying(false);
      }
      updateActiveStoryboard(next);
    },
    [updateActiveStoryboard],
  );

  const handleClearStoryboard = useCallback(() => {
    if (directorPlayingRef.current) {
      directorPlayingRef.current = false;
      setDirectorPlaying(false);
    }
    updateActiveStoryboard([]);
    flashToast('已清空本場景運鏡劇本');
  }, [flashToast, updateActiveStoryboard]);

  const handleChangeCustomization = useCallback(
    (sceneId: CustomizableSceneId, patch: Partial<SceneCustomization>) => {
      const prev = sceneCustomizationsRef.current;
      const updatedScene: SceneCustomization = { ...prev[sceneId], ...patch };
      const nextMap: SceneCustomizationsMap = { ...prev, [sceneId]: updatedScene };
      sceneCustomizationsRef.current = nextMap;
      setSceneCustomizations(nextMap);
      persistSceneCustomizations(nextMap);
      controllerRef.current?.setSceneCustomization(sceneId, updatedScene);
    },
    [],
  );

  const handleRandomizeCustomization = useCallback(
    (sceneId: CustomizableSceneId) => {
      const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
      handleChangeCustomization(sceneId, {
        heroSignStyle: pick(CUSTOM_SIGN_OPTIONS).id,
        accentPalette: pick(CUSTOM_ACCENT_PALETTES).id,
        streetKit: pick(CUSTOM_STREET_KIT_OPTIONS).id,
        atmosphereAddon: pick(CUSTOM_ATMOSPHERE_OPTIONS).id,
      });
      flashToast('已套用隨機場景組合');
    },
    [handleChangeCustomization, flashToast],
  );

  const handleResetCustomization = useCallback((sceneId: CustomizableSceneId) => {
    const def = { ...DEFAULT_SCENE_CUSTOMIZATIONS[sceneId] };
    const nextMap: SceneCustomizationsMap = { ...sceneCustomizationsRef.current, [sceneId]: def };
    sceneCustomizationsRef.current = nextMap;
    setSceneCustomizations(nextMap);
    persistSceneCustomizations(nextMap);
    controllerRef.current?.setSceneCustomization(sceneId, def);
  }, []);

  const handleResetCamera = useCallback(() => {
    if (directorPlayingRef.current) {
      directorPlayingRef.current = false;
      setDirectorPlaying(false);
    }
    setActivePreset('hero');
    setActiveBookmarkId(null);
    const defaultFov = SCENE_CONFIGS[activeSceneRef.current].presets.hero.fov ?? 46;
    setCameraFov(defaultFov);
    controllerRef.current?.resetCamera();
  }, []);

  const handleToggleAnimation = useCallback(() => {
    const next = !animationPlayingRef.current;
    animationPlayingRef.current = next;
    setAnimationPlaying(next);
    controllerRef.current?.setAnimationPlaying(next);
  }, []);

  // Bug 1.2 fix: WYSIWYG PNG export compositing active film filter & 2.39:1 letterbox
  const handleExportImage = useCallback(async () => {
    const rawDataUrl = controllerRef.current?.captureScreenshot();
    if (!rawDataUrl || rawDataUrl.length < 1000) {
      flashToast('擷取失敗，請再試一次');
      return;
    }
    audioRef.current?.playShutterClick();
    const finalDataUrl = await compositePhotoScreenshot(rawDataUrl, colorFilter, compositionGuide);
    const versionTag = renderQuality === 'high' ? 'v2-high' : 'v1-low';
    const slug = [activeScene, versionTag, viewMode, activePreset ?? 'custom']
      .map((part) => part.toLowerCase().replace(/[^a-z0-9-]+/g, '-'))
      .join('-');
    const link = document.createElement('a');
    link.href = finalDataUrl;
    link.download = `scene-${slug}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    updateExploration((prev) => ({ ...prev, screenshotsTaken: prev.screenshotsTaken + 1 }));
    flashToast(
      colorFilter !== 'none' || compositionGuide === 'cinema239' || compositionGuide === 'square11'
        ? '已合成濾鏡與構圖並匯出 PNG 參考圖'
        : '高畫質 PNG 參考圖已匯出',
    );
  }, [
    activePreset,
    activeScene,
    colorFilter,
    compositionGuide,
    renderQuality,
    viewMode,
    flashToast,
    updateExploration,
  ]);

  const handleCopyShareLink = useCallback(() => {
    const hash = buildUrlHashState({
      sceneId: activeSceneRef.current,
      quality: renderQualityRef.current,
      atmosphere: activeAtmosphereId,
      filter: colorFilter,
      fov: cameraFov,
      tod: timeOfDayHourRef.current,
    });
    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    const fullUrl = `${baseUrl}${hash}`;
    window.history.replaceState(null, '', hash || window.location.pathname);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(fullUrl)
        .then(() => flashToast('已複製目前場景分享連結（含濾鏡與焦距）'))
        .catch(() => flashToast('已更新網址列分享連結'));
    } else {
      flashToast('已更新網址列分享連結');
    }
  }, [activeAtmosphereId, cameraFov, colorFilter, flashToast]);

  const handleApplyCinematicBundle = useCallback(
    (bundle: CinematicMoodBundle) => {
      setTimeAutoCycle(false);
      const preset = getAtmospherePreset(bundle.atmosphereId);
      const todLight = evaluateTimeOfDayLighting(bundle.timeOfDayHour, preset.settings);
      timeOfDayHourRef.current = bundle.timeOfDayHour;
      setTimeOfDayHour(bundle.timeOfDayHour);
      lightingRef.current = todLight;
      setActiveAtmosphereId(bundle.atmosphereId);
      setLightingSettings(todLight);
      controllerRef.current?.setLightingSettings(todLight);
      if (typeof todLight.rainIntensity === 'number') {
        audioRef.current?.setRainIntensity(todLight.rainIntensity);
      }
      setColorFilter(bundle.filterId);
      setCompositionGuide(bundle.guideId);
      setCameraFov(bundle.fov);
      controllerRef.current?.setCameraFov(bundle.fov);
      updateExploration((prev) => ({
        ...prev,
        photoStudioUsed: true,
        timeOfDayUsed: true,
        moodBundleUsed: true,
      }));
      flashToast(`已套用電影風格：${bundle.label}`);
    },
    [flashToast, updateExploration],
  );

  const handleCopyInspectedSpecs = useCallback(() => {
    if (!inspectedObject) return;
    const specText = [
      `物件：${inspectedObject.name}`,
      `圖層：${inspectedObject.layer}`,
      `三角面：${inspectedObject.triangles} | 頂點：${inspectedObject.vertices}`,
      `尺寸(m)：${inspectedObject.dimensions.map((n) => n.toFixed(2)).join(' × ')}`,
      `材質：${inspectedObject.materialType} (R=${inspectedObject.roughness ?? '-'}, M=${inspectedObject.metalness ?? '-'})`,
    ].join('\n');
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(specText).catch(() => {});
    }
    updateExploration((prev) => ({
      ...prev,
      specCopiedCount: (prev.specCopiedCount ?? 0) + 1,
    }));
    flashToast(`已複製「${inspectedObject.name}」3D 規格`);
  }, [flashToast, inspectedObject, updateExploration]);

  const handleSelectCompositionGuide = useCallback(
    (guide: CompositionGuideId) => {
      setCompositionGuide(guide);
      if (guide !== 'none' && !explorationProgressRef.current.photoStudioUsed) {
        updateExploration((prev) => ({ ...prev, photoStudioUsed: true }));
      }
    },
    [updateExploration],
  );

  const handleSelectColorFilter = useCallback(
    (filter: ColorFilterId) => {
      setColorFilter(filter);
      if (filter !== 'none' && !explorationProgressRef.current.photoStudioUsed) {
        updateExploration((prev) => ({ ...prev, photoStudioUsed: true }));
      }
    },
    [updateExploration],
  );

  const handleChangeCameraFov = useCallback(
    (fov: number) => {
      setCameraFov(fov);
      controllerRef.current?.setCameraFov(fov);
      if (!explorationProgressRef.current.photoStudioUsed) {
        updateExploration((prev) => ({ ...prev, photoStudioUsed: true }));
      }
    },
    [updateExploration],
  );

  const handleResetCameraFov = useCallback(() => {
    const defaultFov = SCENE_CONFIGS[activeSceneRef.current].presets.hero.fov ?? 46;
    setCameraFov(defaultFov);
    controllerRef.current?.setCameraFov(defaultFov);
  }, []);

  const handleOpenModelGallery = useCallback(() => {
    setModelGalleryOpen(true);
    if (!explorationProgressRef.current.galleryOpened) {
      updateExploration((prev) => ({ ...prev, galleryOpened: true }));
    }
  }, [updateExploration]);

  const inspectedModelIdsRef = useRef<Set<string>>(new Set());

  const handleModelInspected = useCallback(
    (modelId: string) => {
      if (!inspectedModelIdsRef.current.has(modelId)) {
        inspectedModelIdsRef.current.add(modelId);
        const count = inspectedModelIdsRef.current.size;
        updateExploration((prev) => ({
          ...prev,
          modelsInspectedCount: Math.max(prev.modelsInspectedCount ?? 0, count),
        }));
      }
    },
    [updateExploration],
  );

  const handleRandomSceneJump = useCallback(() => {
    const allIds = Object.keys(SCENE_CONFIGS) as SceneId[];
    const current = activeSceneRef.current;
    const visited = new Set(explorationProgressRef.current.visitedSceneIds);
    const unvisited = allIds.filter((id) => id !== current && !visited.has(id));
    const pool = unvisited.length > 0 ? unvisited : allIds.filter((id) => id !== current);
    if (pool.length === 0) return;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    handleSelectScene(picked);
    updateExploration((prev) => ({
      ...prev,
      randomJumpsCount: (prev.randomJumpsCount ?? 0) + 1,
    }));
    flashToast(`驚喜探索：已前往「${SCENE_CONFIGS[picked].shortLabel}」`);
  }, [handleSelectScene, updateExploration, flashToast]);

  const handleStartSpeedScout = useCallback(() => {
    const run = createSpeedScoutRun(activeSceneRef.current, Date.now());
    activeChallengeRef.current = run;
    setActiveChallenge(run);
    setChallengeElapsedSec(0);
    if (!explorationOverlayRef.current) {
      explorationOverlayRef.current = true;
      setExplorationOverlay(true);
      controllerRef.current?.setExplorationOverlay(
        true,
        explorationProgressRef.current.discoveredLandmarkIds,
      );
    }
    flashToast('限時勘景開始！點擊或聚焦 3 座目標地標信標');
  }, [flashToast]);

  const handleCancelSpeedScout = useCallback(() => {
    activeChallengeRef.current = null;
    setActiveChallenge(null);
    setChallengeElapsedSec(0);
    flashToast('已結束限時勘景挑戰');
  }, [flashToast]);

  const handleCycleNavMode = useCallback(() => {
    if (directorPlayingRef.current) {
      directorPlayingRef.current = false;
      setDirectorPlaying(false);
    }
    if (autoTourRef.current) {
      autoTourRef.current = false;
      setAutoTourActive(false);
      controllerRef.current?.setAutoTour(false);
    }
    const idx = NAV_MODE_CYCLE.indexOf(cameraNavModeRef.current);
    const next = NAV_MODE_CYCLE[(idx + 1) % NAV_MODE_CYCLE.length];
    cameraNavModeRef.current = next;
    setCameraNavMode(next);
    controllerRef.current?.setCameraNavMode(next);
    const label = next === 'walk' ? '街頭漫遊' : next === 'fly' ? '無人機飛行' : '軌道視角';
    flashToast(`導覽模式：${label}`);
  }, [flashToast]);

  const handleToggleAutoTour = useCallback(() => {
    if (directorPlayingRef.current) {
      directorPlayingRef.current = false;
      setDirectorPlaying(false);
    }
    const next = !autoTourRef.current;
    autoTourRef.current = next;
    setAutoTourActive(next);
    controllerRef.current?.setAutoTour(next);
  }, []);

  const handleCycleTourSpeed = useCallback(() => {
    setTourSpeed((prev) => {
      const idx = TOUR_SPEED_CYCLE.indexOf(prev);
      const next = TOUR_SPEED_CYCLE[(idx + 1) % TOUR_SPEED_CYCLE.length];
      controllerRef.current?.setTourSpeed(next);
      return next;
    });
  }, []);

  const handleToggleInspectMode = useCallback(() => {
    const next = !inspectModeRef.current;
    inspectModeRef.current = next;
    setInspectMode(next);
    controllerRef.current?.setInspectMode(next);
    if (!next) setInspectedObject(null);
  }, []);

  const handleFocusInspected = useCallback(() => {
    if (!inspectedObject) return;
    controllerRef.current?.focusOnPoint(
      inspectedObject.center,
      Math.max(3.2, inspectedObject.radius * 2.6),
    );
  }, [inspectedObject]);

  const handleClearInspected = useCallback(() => {
    setInspectedObject(null);
    controllerRef.current?.clearInspection();
  }, []);

  const handleToggleExplorationOverlay = useCallback(() => {
    const next = !explorationOverlayRef.current;
    explorationOverlayRef.current = next;
    setExplorationOverlay(next);
    controllerRef.current?.setExplorationOverlay(
      next,
      explorationProgressRef.current.discoveredLandmarkIds,
    );
    flashToast(next ? '已開啟 3D 地標探索信標' : '已隱藏 3D 地標信標');
  }, [flashToast]);

  const handleFocusLandmark = useCallback(
    (landmark: ExplorationLandmark) => {
      if (!explorationOverlayRef.current) {
        explorationOverlayRef.current = true;
        setExplorationOverlay(true);
        controllerRef.current?.setExplorationOverlay(
          true,
          explorationProgressRef.current.discoveredLandmarkIds,
        );
      }
      controllerRef.current?.focusOnPoint(landmark.position, 4.4);
      if (!explorationProgressRef.current.discoveredLandmarkIds.includes(landmark.id)) {
        updateExploration((prev) => ({
          ...prev,
          discoveredLandmarkIds: [...prev.discoveredLandmarkIds, landmark.id],
        }));
        audioRef.current?.playDiscoverChime();
        flashToast(`已收錄地標：${landmark.title}`);
      }
      advanceSpeedScoutIfMatching(landmark.id);
    },
    [advanceSpeedScoutIfMatching, flashToast, updateExploration],
  );

  const handleToggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      const next = !prev;
      audioRef.current?.setSceneProfile(activeSceneRef.current);
      audioRef.current?.setEnabled(next);
      audioRef.current?.setVolume(audioVolume);
      flashToast(next ? '已開啟程序化環境音' : '已靜音環境音');
      return next;
    });
  }, [audioVolume, flashToast]);

  const handleChangeAudioVolume = useCallback((vol: number) => {
    setAudioVolume(vol);
    audioRef.current?.setVolume(vol);
  }, []);

  const handleRetrySceneLoad = useCallback(() => {
    setSceneLoadError(false);
    controllerRef.current?.setActiveScene(activeScene);
  }, [activeScene]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.closest('[contenteditable="true"]')
      ) {
        return;
      }

      if (e.key === 'Escape') {
        setCommandPaletteOpen(false);
        setModelGalleryOpen(false);
        setShortcutsOpen(false);
        setActiveDrawer(null);
        if (directorPlayingRef.current) {
          directorPlayingRef.current = false;
          setDirectorPlaying(false);
        }
        if (inspectModeRef.current) {
          inspectModeRef.current = false;
          setInspectMode(false);
          setInspectedObject(null);
          controllerRef.current?.setInspectMode(false);
        }
        return;
      }

      if (commandPaletteOpen || modelGalleryOpen || shortcutsOpen) return;
      if (
        target?.closest(
          'button, a, [role="button"], [role="tab"], [role="radio"], [role="checkbox"], [role="switch"], [role="option"], [role="menuitem"], [contenteditable="true"]',
        )
      )
        return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleToggleAnimation();
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'k' || e.key === '/') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      } else if (key === 'b') {
        e.preventDefault();
        if (modelGalleryOpen) {
          setModelGalleryOpen(false);
        } else {
          handleOpenModelGallery();
        }
      } else if (key === 'o') {
        e.preventDefault();
        setActiveDrawer((prev) => (prev === 'photo' ? null : 'photo'));
      } else if (key === 'd' && cameraNavModeRef.current === 'orbit') {
        e.preventDefault();
        setActiveDrawer((prev) => (prev === 'director' ? null : 'director'));
      } else if (key === 'c' && cameraNavModeRef.current !== 'fly') {
        e.preventDefault();
        handleCycleTimeOfDayPreset();
      } else if (key === 'v') {
        e.preventDefault();
        handleCycleViewMode();
      } else if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      } else if (key === 'x') {
        e.preventDefault();
        handleRandomSceneJump();
      } else if (e.key === '[') {
        handleStepScene(-1);
      } else if (e.key === ']') {
        handleStepScene(1);
      } else if (key === 'q') {
        handleSelectRenderQuality(renderQualityRef.current === 'low' ? 'high' : 'low');
      } else if (key === 'h') {
        setHudCollapsed((prev) => !prev);
      } else if (key === 'r') {
        handleResetCamera();
      } else if (key === 'f') {
        handleCycleNavMode();
      } else if (key === 't') {
        handleToggleAutoTour();
      } else if (key === 'i') {
        handleToggleInspectMode();
      } else if (key === 'e' && cameraNavModeRef.current === 'orbit') {
        handleToggleExplorationOverlay();
      } else if (key === 'g') {
        handleToggleLayer('scaleGrid');
      } else if (key === 'm') {
        handleToggleAudio();
      } else if (key === 'p') {
        setShowTelemetry((prev) => !prev);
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
  }, [
    handleCycleNavMode,
    handleCycleTimeOfDayPreset,
    handleCycleViewMode,
    handleOpenModelGallery,
    handleResetCamera,
    handleSelectPreset,
    handleSelectRenderQuality,
    handleRandomSceneJump,
    handleStepScene,
    handleToggleAnimation,
    handleToggleAudio,
    handleToggleAutoTour,
    handleToggleExplorationOverlay,
    handleToggleInspectMode,
    handleToggleLayer,
    commandPaletteOpen,
    modelGalleryOpen,
    shortcutsOpen,
  ]);

  const filterCss = getColorFilterCss(colorFilter);
  const activeStoryboard = storyboards[activeScene] ?? [];

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0c1026]">
      {/* Isolated full-bleed WebGL canvas mount with real-time Photo Studio color grading */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 h-full w-full transition-[filter] duration-200"
        style={filterCss !== 'none' ? { filter: filterCss } : undefined}
        aria-label="3D 霓虹街景與廢棄機構互動檢視區"
      />

      {/* Crisp SVG Composition Guides & 2.39:1 Cinema Letterbox */}
      <CompositionOverlay guide={compositionGuide} />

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

      {/* Scene chunk load error retry */}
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

      {/* Transient toast notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed top-16 left-1/2 z-30 -translate-x-1/2 rounded-full border border-cyan-400/35 bg-[#090d20]/92 px-4 py-1.5 text-xs font-medium text-cyan-100 shadow-lg backdrop-blur-xl"
        >
          {toastMessage}
        </div>
      )}

      {/* Viewport-first V2.3 Breakdown HUD */}
      <BreakdownHud
        activeScene={activeScene}
        sceneLoading={sceneLoading}
        activeDrawer={activeDrawer}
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
        cameraNavMode={cameraNavMode}
        autoTourActive={autoTourActive}
        tourSpeed={tourSpeed}
        inspectMode={inspectMode}
        inspectedObject={inspectedObject}
        explorationOverlay={explorationOverlay}
        explorationProgress={explorationProgress}
        audioEnabled={audioEnabled}
        audioVolume={audioVolume}
        showTelemetry={showTelemetry}
        telemetry={telemetry}
        compositionGuide={compositionGuide}
        colorFilter={colorFilter}
        cameraFov={cameraFov}
        activeChallenge={activeChallenge}
        challengeElapsedSec={challengeElapsedSec}
        speedScoutStats={speedScoutStats}
        timeOfDayHour={timeOfDayHour}
        timeAutoCycle={timeAutoCycle}
        storyboardKeyframes={activeStoryboard}
        directorPlaying={directorPlaying}
        directorSegmentSec={directorSegmentSec}
        directorLoop={directorLoop}
        favoriteSceneCount={favoriteSceneIds.length}
        onChangeDrawer={setActiveDrawer}
        onSelectScene={handleSelectScene}
        onStepScene={handleStepScene}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onOpenModelGallery={handleOpenModelGallery}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onToggleCollapse={() => setHudCollapsed((prev) => !prev)}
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
        onApplyAtmospherePreset={handleApplyAtmospherePreset}
        onResetLighting={handleResetLighting}
        onChangeTimeOfDay={handleChangeTimeOfDay}
        onToggleTimeAutoCycle={handleToggleTimeAutoCycle}
        onRecordDirectorKeyframe={handleRecordDirectorKeyframe}
        onApplyPresetStoryboard={handleApplyPresetStoryboard}
        onPlayStopDirector={handlePlayStopDirector}
        onJumpToDirectorKeyframe={handleJumpToDirectorKeyframe}
        onDeleteDirectorKeyframe={handleDeleteDirectorKeyframe}
        onClearStoryboard={handleClearStoryboard}
        onChangeDirectorSegmentSec={setDirectorSegmentSec}
        onToggleDirectorLoop={() => setDirectorLoop((prev) => !prev)}
        onChangeCustomization={handleChangeCustomization}
        onRandomizeCustomization={handleRandomizeCustomization}
        onResetCustomization={handleResetCustomization}
        onToggleAnimation={handleToggleAnimation}
        onResetCamera={handleResetCamera}
        onExportImage={handleExportImage}
        onCopyShareLink={handleCopyShareLink}
        onApplyCinematicBundle={handleApplyCinematicBundle}
        onCopyInspectedSpecs={handleCopyInspectedSpecs}
        onSelectCompositionGuide={handleSelectCompositionGuide}
        onSelectColorFilter={handleSelectColorFilter}
        onChangeCameraFov={handleChangeCameraFov}
        onResetCameraFov={handleResetCameraFov}
        onCycleNavMode={handleCycleNavMode}
        onToggleAutoTour={handleToggleAutoTour}
        onCycleTourSpeed={handleCycleTourSpeed}
        onToggleInspectMode={handleToggleInspectMode}
        onFocusInspected={handleFocusInspected}
        onClearInspected={handleClearInspected}
        onToggleExplorationOverlay={handleToggleExplorationOverlay}
        onFocusLandmark={handleFocusLandmark}
        onStartSpeedScout={handleStartSpeedScout}
        onCancelSpeedScout={handleCancelSpeedScout}
        onToggleAudio={handleToggleAudio}
        onChangeAudioVolume={handleChangeAudioVolume}
        onToggleTelemetry={() => setShowTelemetry((prev) => !prev)}
      />

      {/* Frosted-Glass Command Palette (K / /) */}
      <CommandPalette
        open={commandPaletteOpen}
        activeSceneId={activeScene}
        discoveredLandmarkIds={explorationProgress.discoveredLandmarkIds}
        visitedSceneIds={explorationProgress.visitedSceneIds}
        favoriteSceneIds={favoriteSceneIds}
        onClose={() => setCommandPaletteOpen(false)}
        onSelectScene={handleSelectScene}
        onToggleFavoriteScene={handleToggleFavoriteScene}
        onToggleTour={handleToggleAutoTour}
        onToggleInspect={handleToggleInspectMode}
        onToggleExplore={handleToggleExplorationOverlay}
        onCycleQuality={() =>
          handleSelectRenderQuality(renderQualityRef.current === 'low' ? 'high' : 'low')
        }
        onOpenModelGallery={handleOpenModelGallery}
        onOpenPhotoStudio={() => setActiveDrawer('photo')}
        onOpenDirector={() => setActiveDrawer('director')}
        onStartSpeedScout={handleStartSpeedScout}
        onRandomScene={handleRandomSceneJump}
      />

      {/* 3D Sculpted Model Turntable Gallery Modal (B) */}
      <ModelGalleryModal
        open={modelGalleryOpen}
        onClose={() => setModelGalleryOpen(false)}
        onTeleportToScene={handleSelectScene}
        onModelInspected={handleModelInspected}
      />

      {/* Shortcut Reference Modal (?) */}
      <ShortcutModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </main>
  );
}
