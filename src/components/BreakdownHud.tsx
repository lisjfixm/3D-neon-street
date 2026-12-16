import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Aperture,
  Bookmark,
  Box,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock,
  Compass,
  Crown,
  Dices,
  Eye,
  EyeOff,
  Film,
  Flame,
  Footprints,
  HelpCircle,
  Layers,
  Link2,
  MapPin,
  Orbit,
  Pause,
  Pencil,
  Play,
  Plus,
  Radar,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  Shield,
  Sliders,
  Sparkles,
  Square,
  Sun,
  Target,
  Timer,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  CameraPresetId,
  InspectedObjectInfo,
  LayerVisibility,
  LightingSettings,
  RenderQuality,
  SCENE_CONFIGS,
  SavedCameraView,
  SceneId,
  TelemetrySnapshot,
  ViewMode,
} from '../scene/types';
import {
  CUSTOM_ACCENT_PALETTES,
  CUSTOM_ATMOSPHERE_OPTIONS,
  CustomizableSceneId,
  CUSTOM_SIGN_OPTIONS,
  CUSTOM_STREET_KIT_OPTIONS,
  SceneCustomization,
  SceneCustomizationsMap,
  isCustomizableSceneId,
  isCustomizationModified,
} from '../scene/customizerConfig';
import { CameraNavMode, TourSpeed } from '../scene/cameraModes';
import { ATMOSPHERE_PRESETS, AtmospherePresetId } from '../scene/atmospherePresets';
import {
  BadgeIconId,
  EXPLORATION_BADGES,
  EXPLORATION_LANDMARKS,
  ExplorationLandmark,
  ExplorationProgress,
  evaluateUnlockedBadges,
  getLandmarksForScene,
  getPhotographerRank,
} from '../scene/explorationData';
import {
  COLOR_FILTERS,
  COMPOSITION_GUIDES,
  ColorFilterId,
  CompositionGuideId,
  verticalFovToFocalLengthMm,
} from '../scene/photoStudio';
import {
  SpeedScoutRun,
  SpeedScoutStats,
  formatChallengeDuration,
} from '../scene/challengeData';
import {
  TIME_OF_DAY_PRESETS,
  formatTimeOfDay,
  getTimeOfDayLabel,
} from '../scene/timeOfDay';
import {
  MAX_STORYBOARD_KEYFRAMES,
  StoryboardKeyframe,
} from '../scene/storyboardData';
import { evaluatePhotoMissions } from '../scene/photoMissions';
import { CINEMATIC_MOOD_BUNDLES, CinematicMoodBundle } from '../scene/cinematicBundles';
import { formatCameraAngles } from '../scene/savedViewsStorage';
import { InspectorCard } from './InspectorCard';
import { TelemetryPill } from './TelemetryPill';

export type DrawerId =
  | 'layers'
  | 'atmosphere'
  | 'photo'
  | 'director'
  | 'customize'
  | 'bookmarks'
  | 'codex'
  | null;

type CodexTab = 'missions' | 'landmarks' | 'badges';

export interface BreakdownHudProps {
  activeScene: SceneId;
  sceneLoading: boolean;
  activeDrawer: DrawerId;
  viewMode: ViewMode;
  renderQuality: RenderQuality;
  activePreset: CameraPresetId | null;
  savedViews: SavedCameraView[];
  activeBookmarkId: string | null;
  layers: LayerVisibility;
  lightingSettings: LightingSettings;
  sceneCustomizations: SceneCustomizationsMap;
  hudCollapsed: boolean;
  animationPlaying: boolean;
  cameraNavMode: CameraNavMode;
  autoTourActive: boolean;
  tourSpeed: TourSpeed;
  inspectMode: boolean;
  inspectedObject: InspectedObjectInfo | null;
  explorationOverlay: boolean;
  explorationProgress: ExplorationProgress;
  audioEnabled: boolean;
  audioVolume: number;
  showTelemetry: boolean;
  telemetry: TelemetrySnapshot | null;
  compositionGuide: CompositionGuideId;
  colorFilter: ColorFilterId;
  cameraFov: number;
  activeChallenge: SpeedScoutRun | null;
  challengeElapsedSec: number;
  speedScoutStats: SpeedScoutStats;
  timeOfDayHour: number;
  timeAutoCycle: boolean;
  storyboardKeyframes: StoryboardKeyframe[];
  directorPlaying: boolean;
  directorSegmentSec: number;
  directorLoop: boolean;
  favoriteSceneCount: number;
  onChangeDrawer: (drawer: DrawerId) => void;
  onSelectScene: (sceneId: SceneId) => void;
  onStepScene: (delta: -1 | 1) => void;
  onOpenCommandPalette: () => void;
  onOpenModelGallery: () => void;
  onOpenShortcuts: () => void;
  onToggleCollapse: () => void;
  onSelectViewMode: (mode: ViewMode) => void;
  onSelectRenderQuality: (quality: RenderQuality) => void;
  onSelectPreset: (preset: CameraPresetId) => void;
  onSaveCurrentView: (customName: string) => void;
  onSelectSavedView: (view: SavedCameraView) => void;
  onUpdateSavedViewPose: (viewId: string) => void;
  onRenameSavedView: (viewId: string, nextName: string) => void;
  onDeleteSavedView: (viewId: string) => void;
  onToggleLayer: (key: keyof LayerVisibility) => void;
  onChangeLighting: (key: keyof LightingSettings, value: number) => void;
  onApplyAtmospherePreset: (presetId: AtmospherePresetId) => void;
  onResetLighting: () => void;
  onChangeTimeOfDay: (hour: number) => void;
  onToggleTimeAutoCycle: () => void;
  onRecordDirectorKeyframe: () => void;
  onApplyPresetStoryboard: () => void;
  onPlayStopDirector: () => void;
  onJumpToDirectorKeyframe: (keyframe: StoryboardKeyframe) => void;
  onDeleteDirectorKeyframe: (id: string) => void;
  onClearStoryboard: () => void;
  onChangeDirectorSegmentSec: (sec: number) => void;
  onToggleDirectorLoop: () => void;
  onChangeCustomization: (
    sceneId: CustomizableSceneId,
    patch: Partial<SceneCustomization>,
  ) => void;
  onRandomizeCustomization: (sceneId: CustomizableSceneId) => void;
  onResetCustomization: (sceneId: CustomizableSceneId) => void;
  onToggleAnimation: () => void;
  onResetCamera: () => void;
  onExportImage: () => void;
  onCopyShareLink: () => void;
  onApplyCinematicBundle: (bundle: CinematicMoodBundle) => void;
  onCopyInspectedSpecs: () => void;
  onSelectCompositionGuide: (guide: CompositionGuideId) => void;
  onSelectColorFilter: (filter: ColorFilterId) => void;
  onChangeCameraFov: (fov: number) => void;
  onResetCameraFov: () => void;
  onCycleNavMode: () => void;
  onToggleAutoTour: () => void;
  onCycleTourSpeed: () => void;
  onToggleInspectMode: () => void;
  onFocusInspected: () => void;
  onClearInspected: () => void;
  onToggleExplorationOverlay: () => void;
  onFocusLandmark: (landmark: ExplorationLandmark) => void;
  onStartSpeedScout: () => void;
  onCancelSpeedScout: () => void;
  onToggleAudio: () => void;
  onChangeAudioVolume: (volume: number) => void;
  onToggleTelemetry: () => void;
}

const VIEW_MODES: ReadonlyArray<{ id: ViewMode; label: string }> = [
  { id: 'lit', label: '實景' },
  { id: 'clay', label: '黏土' },
  { id: 'wireframe', label: '線框' },
  { id: 'lightmap', label: '光圖' },
];

const PRESET_ORDER: readonly CameraPresetId[] = ['hero', 'focal', 'scale', 'aerial'];
const DIRECTOR_DURATIONS: readonly number[] = [2, 4, 6];

const LIGHTING_SLIDERS: ReadonlyArray<{
  key: keyof LightingSettings;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultVal: number;
  format: (v: number) => string;
}> = [
  { key: 'ambientIntensity', label: '環境光', min: 0, max: 2, step: 0.05, defaultVal: 1, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'keyLightIntensity', label: '主光源', min: 0, max: 2, step: 0.05, defaultVal: 1, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'neonGlowIntensity', label: '霓虹輝光', min: 0, max: 2, step: 0.05, defaultVal: 1, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'flickerIntensity', label: '燈管閃爍', min: 0, max: 1, step: 0.05, defaultVal: 0.3, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'fogScale', label: '大氣霧濃', min: 0.2, max: 2.5, step: 0.05, defaultVal: 1, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'exposureScale', label: '鏡頭曝光', min: 0.5, max: 1.6, step: 0.05, defaultVal: 1, format: (v) => `${v.toFixed(2)}×` },
  { key: 'rainIntensity', label: '夜間雨勢', min: 0, max: 1, step: 0.05, defaultVal: 0.2, format: (v) => `${Math.round(v * 100)}%` },
];

const COMPASS_SECTORS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

function formatCompassHeading(yawDeg: number): string {
  const norm = ((yawDeg % 360) + 360) % 360;
  const idx = Math.round(norm / 45) % 8;
  return `${COMPASS_SECTORS[idx]} ${String(Math.round(norm)).padStart(3, '0')}°`;
}

function renderBadgeIcon(icon: BadgeIconId) {
  const cls = 'h-3.5 w-3.5';
  switch (icon) {
    case 'compass': return <Compass className={cls} />;
    case 'aperture': return <Aperture className={cls} />;
    case 'layers': return <Layers className={cls} />;
    case 'zap': return <Zap className={cls} />;
    case 'eye': return <Eye className={cls} />;
    case 'shield': return <Shield className={cls} />;
    case 'sparkles': return <Sparkles className={cls} />;
    case 'crown': return <Crown className={cls} />;
    case 'radar': return <Radar className={cls} />;
    case 'flame': return <Flame className={cls} />;
    case 'cube': return <Box className={cls} />;
    case 'trophy': return <Trophy className={cls} />;
  }
}

export const BreakdownHud: React.FC<BreakdownHudProps> = ({
  activeScene,
  sceneLoading,
  activeDrawer,
  viewMode,
  renderQuality,
  activePreset,
  savedViews,
  activeBookmarkId,
  layers,
  lightingSettings,
  sceneCustomizations,
  hudCollapsed,
  animationPlaying,
  cameraNavMode,
  autoTourActive,
  tourSpeed,
  inspectMode,
  inspectedObject,
  explorationOverlay,
  explorationProgress,
  audioEnabled,
  audioVolume,
  showTelemetry,
  telemetry,
  compositionGuide,
  colorFilter,
  cameraFov,
  activeChallenge,
  challengeElapsedSec,
  speedScoutStats,
  timeOfDayHour,
  timeAutoCycle,
  storyboardKeyframes,
  directorPlaying,
  directorSegmentSec,
  directorLoop,
  favoriteSceneCount,
  onChangeDrawer,
  onSelectScene,
  onStepScene,
  onOpenCommandPalette,
  onOpenModelGallery,
  onOpenShortcuts,
  onToggleCollapse,
  onSelectViewMode,
  onSelectRenderQuality,
  onSelectPreset,
  onSaveCurrentView,
  onSelectSavedView,
  onUpdateSavedViewPose,
  onRenameSavedView,
  onDeleteSavedView,
  onToggleLayer,
  onChangeLighting,
  onApplyAtmospherePreset,
  onResetLighting,
  onChangeTimeOfDay,
  onToggleTimeAutoCycle,
  onRecordDirectorKeyframe,
  onApplyPresetStoryboard,
  onPlayStopDirector,
  onJumpToDirectorKeyframe,
  onDeleteDirectorKeyframe,
  onClearStoryboard,
  onChangeDirectorSegmentSec,
  onToggleDirectorLoop,
  onChangeCustomization,
  onRandomizeCustomization,
  onResetCustomization,
  onToggleAnimation,
  onResetCamera,
  onExportImage,
  onCopyShareLink,
  onApplyCinematicBundle,
  onCopyInspectedSpecs,
  onSelectCompositionGuide,
  onSelectColorFilter,
  onChangeCameraFov,
  onResetCameraFov,
  onCycleNavMode,
  onToggleAutoTour,
  onCycleTourSpeed,
  onToggleInspectMode,
  onFocusInspected,
  onClearInspected,
  onToggleExplorationOverlay,
  onFocusLandmark,
  onStartSpeedScout,
  onCancelSpeedScout,
  onToggleAudio,
  onChangeAudioVolume,
  onToggleTelemetry,
}) => {
  const [newViewName, setNewViewName] = useState('');
  const [editingViewId, setEditingViewId] = useState<string | null>(null);
  const [editingViewName, setEditingViewName] = useState('');
  const [codexTab, setCodexTab] = useState<CodexTab>('landmarks');

  const sceneConfig = SCENE_CONFIGS[activeScene];
  const customizable = isCustomizableSceneId(activeScene);
  const activeCustomization = customizable ? sceneCustomizations[activeScene] : null;
  const sceneLandmarks = useMemo(() => getLandmarksForScene(activeScene), [activeScene]);
  const discoveredSet = useMemo(
    () => new Set(explorationProgress.discoveredLandmarkIds),
    [explorationProgress.discoveredLandmarkIds],
  );
  const unlockedBadges = useMemo(
    () => new Set(evaluateUnlockedBadges(explorationProgress)),
    [explorationProgress],
  );
  const explorerRank = useMemo(
    () => getPhotographerRank(explorationProgress.discoveredLandmarkIds.length),
    [explorationProgress.discoveredLandmarkIds.length],
  );
  const photoMissions = useMemo(
    () => evaluatePhotoMissions(explorationProgress, favoriteSceneCount),
    [explorationProgress, favoriteSceneCount],
  );
  const completedMissionsCount = useMemo(
    () => photoMissions.filter((m) => m.completed).length,
    [photoMissions],
  );

  // Auto-close customize drawer when switching to a non-customizable scene
  useEffect(() => {
    if (activeDrawer === 'customize' && !customizable) {
      onChangeDrawer(null);
    }
  }, [activeDrawer, customizable, onChangeDrawer]);

  const toggleDrawer = (id: Exclude<DrawerId, null>) => {
    onChangeDrawer(activeDrawer === id ? null : id);
  };

  // Arrow-key navigation for radio/tab/toolbar toggle groups: move focus between
  // siblings and activate. Home/End jump to first/last; Left/Right wrap around.
  const handleGroupArrowNav = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (
      e.key !== 'ArrowLeft' &&
      e.key !== 'ArrowRight' &&
      e.key !== 'ArrowUp' &&
      e.key !== 'ArrowDown' &&
      e.key !== 'Home' &&
      e.key !== 'End'
    )
      return;
    const buttons = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>(
        'button[role="radio"], button[role="tab"], button[role="checkbox"], button[aria-pressed]',
      ),
    );
    if (buttons.length === 0) return;
    e.preventDefault();
    const activeEl = document.activeElement as HTMLButtonElement | null;
    let current = buttons.indexOf(activeEl ?? buttons[0]);
    if (current < 0) current = 0;
    let next = current;
    if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = buttons.length - 1;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (current + 1) % buttons.length;
    else next = (current - 1 + buttons.length) % buttons.length;
    buttons[next].focus();
    buttons[next].click();
  };

  if (hudCollapsed) {
    return (
      <div className="pointer-events-none fixed inset-0 z-10 flex items-end justify-end p-4">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#090d20]/80 px-3 py-1.5 text-xs font-medium text-slate-200 shadow-lg backdrop-blur-xl transition hover:border-cyan-400/40 hover:text-white"
        >
          <Eye className="h-3.5 w-3.5 text-cyan-300" />
          顯示介面 (H)
        </button>
      </div>
    );
  }

  const navLabel =
    cameraNavMode === 'walk' ? '漫遊' : cameraNavMode === 'fly' ? '飛行' : '軌道';

  const nextChallengeTarget = activeChallenge
    ? activeChallenge.targets.find((t) => !activeChallenge.completedIds.includes(t.id)) ?? null
    : null;

  const photoActive = compositionGuide !== 'none' || colorFilter !== 'none';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
      {/* TOP BAR: Ultra-minimal Left Scene Pill + Optional Center Challenge Pill + Right Quick Strip */}
      <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left Scene Pill */}
        <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-white/12 bg-[#090d20]/82 p-1 shadow-[0_10px_30px_rgba(0,0,0,0.45)] backdrop-blur-xl">
          <button
            type="button"
            onClick={() => onStepScene(-1)}
            className="flex h-8 w-7 items-center justify-center rounded-xl text-slate-300 transition hover:bg-white/10 hover:text-white"
            aria-label="上一個場景"
            title="上一個場景 ([)"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="flex items-center gap-2 rounded-xl px-2.5 py-1 text-left transition hover:bg-white/10"
            title="開啟 35 場景搜尋面板 (K)"
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${sceneLoading ? 'animate-ping' : ''}`}
              style={{
                backgroundColor: sceneConfig.accentHex,
                boxShadow: `0 0 10px ${sceneConfig.accentHex}`,
              }}
            />
            <span className="max-w-[130px] truncate text-xs font-semibold text-white sm:max-w-[200px]">
              {sceneConfig.shortLabel}
            </span>
            <span className="hidden rounded-md border border-cyan-400/30 bg-cyan-400/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-cyan-200 sm:inline">
              v2.6
            </span>
            <Search className="h-3.5 w-3.5 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={() => onStepScene(1)}
            className="flex h-8 w-7 items-center justify-center rounded-xl text-slate-300 transition hover:bg-white/10 hover:text-white"
            aria-label="下一個場景"
            title="下一個場景 (])"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Top-Center: Sleek Speed-Scout Challenge Pill (visible on all viewports when active) */}
        {activeChallenge && nextChallengeTarget && (
          <div className="pointer-events-auto flex max-w-full items-center gap-2 rounded-2xl border border-emerald-400/35 bg-[#090d20]/88 px-2.5 py-1.5 text-xs text-slate-100 shadow-[0_10px_30px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:gap-2.5 sm:px-3">
            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs font-semibold text-emerald-300">
              <Timer className="h-3.5 w-3.5" />
              {formatChallengeDuration(challengeElapsedSec)}
            </span>
            <span className="h-3.5 w-px bg-white/15" />
            <div className="flex shrink-0 items-center gap-1" title="勘景進度">
              {activeChallenge.targets.map((t) => {
                const done = activeChallenge.completedIds.includes(t.id);
                return (
                  <span
                    key={t.id}
                    className={`h-2 w-2 rounded-full ${
                      done ? 'bg-emerald-400' : 'bg-white/25'
                    }`}
                  />
                );
              })}
            </div>
            <span className="max-w-[130px] truncate text-[11px] text-white sm:max-w-[190px]">
              目標：{nextChallengeTarget.title}
            </span>
            {nextChallengeTarget.sceneId !== activeScene && (
              <button
                type="button"
                onClick={() => onSelectScene(nextChallengeTarget.sceneId)}
                className="shrink-0 rounded-lg bg-emerald-400/20 px-2 py-0.5 text-[10px] font-medium text-emerald-100 ring-1 ring-emerald-400/40 transition hover:bg-emerald-400/30"
              >
                前往 {SCENE_CONFIGS[nextChallengeTarget.sceneId]?.shortLabel}
              </button>
            )}
            <button
              type="button"
              onClick={onCancelSpeedScout}
              className="shrink-0 rounded-md p-0.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
              title="結束限時勘景挑戰"
              aria-label="結束限時勘景挑戰"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Top-Right Compact Controls + Optional Floating Telemetry & Inspector */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-white/12 bg-[#090d20]/82 p-1 shadow-[0_10px_30px_rgba(0,0,0,0.45)] backdrop-blur-xl">
            <button
              type="button"
              onClick={onOpenModelGallery}
              className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-cyan-100 transition hover:bg-cyan-400/20"
              title="開啟 40 座 3D 精雕模型鑑賞室 (B)"
            >
              <Box className="h-3.5 w-3.5 text-cyan-300" />
              <span className="hidden sm:inline">模型庫</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectRenderQuality(renderQuality === 'low' ? 'high' : 'low')}
              aria-pressed={renderQuality === 'high'}
              className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition ${
                renderQuality === 'high'
                  ? 'bg-fuchsia-500/25 text-fuchsia-100 ring-1 ring-fuchsia-400/45'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
              title="切換版本 1 低模 / 版本 2 電影高模 (Q)"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{renderQuality === 'high' ? 'V2 高模' : 'V1 低模'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleAudio}
              aria-pressed={audioEnabled}
              className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${
                audioEnabled
                  ? 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-400/35'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
              aria-label={audioEnabled ? '靜音環境音效' : '開啟程序化環境音'}
              title="環境音開關 (M)"
            >
              {audioEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={onToggleTelemetry}
              aria-pressed={showTelemetry}
              className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${
                showTelemetry
                  ? 'bg-cyan-400/20 text-cyan-200 ring-1 ring-cyan-400/35'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
              aria-label="切換效能遙測顯示"
              title="效能遙測 (P)"
            >
              <Activity className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onOpenShortcuts}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-300 transition hover:bg-white/10 hover:text-white"
              aria-label="檢視快捷鍵"
              title="快捷鍵一覽 (?)"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleCollapse}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-300 transition hover:bg-white/10 hover:text-white"
              aria-label="純淨模式隱藏介面"
              title="純淨模式 (H)"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          </div>

          {showTelemetry && telemetry && (
            <TelemetryPill
              telemetry={telemetry}
              renderQuality={renderQuality}
              cameraNavMode={cameraNavMode}
            />
          )}

          {inspectedObject && (
            <InspectorCard
              info={inspectedObject}
              viewMode={viewMode}
              onFocus={onFocusInspected}
              onToggleWireframe={() =>
                onSelectViewMode(viewMode === 'wireframe' ? 'lit' : 'wireframe')
              }
              onCopySpecs={onCopyInspectedSpecs}
              onClose={onClearInspected}
            />
          )}
        </div>
      </div>

      {/* BOTTOM AREA: Optional Collapsible Drawer + Single-Row Dock */}
      <div className="flex flex-col items-center gap-2">
        {/* Unobtrusive mode guidance pill with live compass & altitude when Walk/Fly or Inspect is active */}
        {(cameraNavMode !== 'orbit' || inspectMode || directorPlaying) && !activeDrawer && (
          <div className="pointer-events-none flex flex-wrap items-center justify-center gap-2 rounded-full border border-cyan-400/25 bg-[#090d20]/82 px-3 py-1 text-[11px] text-cyan-100 backdrop-blur-md">
            {directorPlaying && (
              <span className="inline-flex items-center gap-1 text-amber-200">
                <Clapperboard className="h-3 w-3" />
                導演運鏡播放中（拖曳畫面或按 Esc 停止）
              </span>
            )}
            {cameraNavMode !== 'orbit' && (
              <span className="inline-flex items-center gap-2">
                <span>
                  {cameraNavMode === 'walk'
                    ? '街頭漫遊：WASD 移動 · Shift 加速 · 滑鼠轉向'
                    : '無人機飛行：WASD 水平 · E/C 升降 · Shift 加速'}
                </span>
                {telemetry && typeof telemetry.yawDeg === 'number' && typeof telemetry.altitude === 'number' && (
                  <span className="rounded-md bg-cyan-400/15 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200">
                    {formatCompassHeading(telemetry.yawDeg)} · Y {telemetry.altitude.toFixed(1)}m
                  </span>
                )}
              </span>
            )}
            {cameraNavMode !== 'orbit' && inspectMode && <span className="text-white/30">|</span>}
            {inspectMode && <span>檢視模式：點擊畫面上任意 3D 模型查看拓撲與 PBR 材質</span>}
          </div>
        )}

        {/* COLLAPSIBLE DRAWERS (Max 1 open at a time) */}
        {activeDrawer === 'layers' && (
          <div className="pointer-events-auto w-full max-w-md rounded-2xl border border-white/15 bg-[#090d20]/92 p-3.5 shadow-[0_18px_50px_rgba(0,0,0,0.65)] backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Layers className="h-3.5 w-3.5 text-cyan-300" />
                圖層拆解與尺度比例
              </div>
              <button
                type="button"
                onClick={() => onChangeDrawer(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div
              className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3"
              role="group"
              aria-label="圖層拆解開關"
              onKeyDown={handleGroupArrowNav}
            >
              {(['focal', 'surround', 'ground', 'props', 'scaleGrid'] as const).map((key) => {
                const active = layers[key];
                return (
                  <button
                    key={key}
                    type="button"
                    role="checkbox"
                    aria-checked={active}
                    onClick={() => onToggleLayer(key)}
                    className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-xs transition ${
                      active
                        ? 'border-cyan-400/40 bg-cyan-400/15 text-white'
                        : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="truncate">{sceneConfig.layerLabels[key]}</span>
                    <span
                      className={`h-2 w-2 rounded-full ${active ? 'bg-cyan-300' : 'bg-white/20'}`}
                    />
                  </button>
                );
              })}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-white/10 pt-2">
              {sceneConfig.scaleSummary.map((item) => (
                <span
                  key={item}
                  className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-slate-300"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        )}

        {activeDrawer === 'atmosphere' && (
          <div className="pointer-events-auto max-h-[68vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/15 bg-[#090d20]/92 p-3.5 shadow-[0_18px_50px_rgba(0,0,0,0.65)] backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Sun className="h-3.5 w-3.5 text-amber-300" />
                光影氛圍、24H 晝夜與動態天氣
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onResetLighting}
                  className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] text-slate-300 hover:bg-white/15 hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" />
                  重設
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDrawer(null)}
                  className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* 24-Hour Time-of-Day Scrubber */}
            <div className="mt-2.5 rounded-xl border border-amber-400/20 bg-amber-400/[0.05] px-3 py-2">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <div className="flex items-center gap-1.5 text-amber-100">
                  <Clock className="h-3 w-3 text-amber-300" />
                  <span className="font-semibold">晝夜時刻</span>
                  <span className="font-mono text-amber-200">{formatTimeOfDay(timeOfDayHour)}</span>
                  <span className="text-slate-300">· {getTimeOfDayLabel(timeOfDayHour)}</span>
                </div>
                <button
                  type="button"
                  onClick={onToggleTimeAutoCycle}
                  aria-pressed={timeAutoCycle}
                  className={`flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium transition ${
                    timeAutoCycle
                      ? 'bg-amber-400/25 text-amber-100 ring-1 ring-amber-400/45'
                      : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/15'
                  }`}
                >
                  {timeAutoCycle ? <Pause className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5" />}
                  時間流逝
                </button>
              </div>
              <input
                type="range"
                min={0}
                max={23.9}
                step={0.1}
                value={Number(timeOfDayHour.toFixed(1))}
                onChange={(e) => onChangeTimeOfDay(parseFloat(e.target.value))}
                className="mt-1.5 h-1.5 w-full cursor-pointer accent-amber-400"
              />
              <div
                className="mt-2 grid grid-cols-3 gap-1 sm:grid-cols-6"
                role="radiogroup"
                aria-label="晝夜時刻預設"
                onKeyDown={handleGroupArrowNav}
              >
                {TIME_OF_DAY_PRESETS.map((tp) => {
                  const active = Math.abs(timeOfDayHour - tp.hour) < 0.6;
                  return (
                    <button
                      key={tp.label}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => onChangeTimeOfDay(tp.hour)}
                      className={`flex items-center justify-center gap-1 rounded-lg border px-1.5 py-1 text-[9px] font-medium transition ${
                        active
                          ? 'border-amber-400/50 bg-amber-400/20 text-amber-100'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: tp.swatchHex }}
                      />
                      <span className="truncate">{tp.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 6 Curated Atmosphere Presets */}
            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
              {ATMOSPHERE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyAtmospherePreset(preset.id)}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-left transition hover:border-cyan-400/40 hover:bg-white/10"
                  title={preset.summary}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: preset.swatchHex }}
                  />
                  <span className="truncate text-[11px] font-medium text-slate-100">
                    {preset.label}
                  </span>
                </button>
              ))}
            </div>

            {/* Sliders */}
            <div className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
              {LIGHTING_SLIDERS.map((slider) => {
                const rawValue = lightingSettings[slider.key] ?? slider.defaultVal;
                return (
                  <label key={slider.key} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-slate-300">{slider.label}</span>
                      <span className="font-mono text-cyan-200">{slider.format(rawValue)}</span>
                    </div>
                    <input
                      type="range"
                      min={slider.min}
                      max={slider.max}
                      step={slider.step}
                      value={rawValue}
                      onChange={(e) => onChangeLighting(slider.key, parseFloat(e.target.value))}
                      className="h-1.5 w-full cursor-pointer accent-cyan-400"
                    />
                  </label>
                );
              })}

              {/* Ambient audio volume slider */}
              <label className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-300">環境音量</span>
                  <span className="font-mono text-emerald-200">{Math.round(audioVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioVolume}
                  onChange={(e) => onChangeAudioVolume(parseFloat(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-emerald-400"
                />
              </label>
            </div>
          </div>
        )}

        {activeDrawer === 'photo' && (
          <div className="pointer-events-auto w-full max-w-lg rounded-2xl border border-white/15 bg-[#090d20]/92 p-3.5 shadow-[0_18px_50px_rgba(0,0,0,0.65)] backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Aperture className="h-3.5 w-3.5 text-sky-300" />
                攝影工坊 · 構圖線、濾鏡與焦距
              </div>
              <button
                type="button"
                onClick={() => onChangeDrawer(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-2.5 space-y-3 text-[11px]">
              {/* 4 One-Click Cinematic Mood Bundles */}
              <div>
                <div className="mb-1 text-[10px] text-slate-400">一鍵電影風格套組（聯動時刻、氛圍、濾鏡、構圖與焦距）</div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {CINEMATIC_MOOD_BUNDLES.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => onApplyCinematicBundle(b)}
                      title={b.summary}
                      className="flex items-center gap-1.5 rounded-lg border border-amber-400/25 bg-amber-400/[0.06] px-2 py-1.5 text-[10px] font-medium text-amber-100 transition hover:border-amber-400/50 hover:bg-amber-400/15"
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: b.swatchHex }}
                      />
                      <span className="truncate">{b.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Composition Guides */}
              <div>
                <div className="mb-1 text-[10px] text-slate-400">構圖輔助線與畫幅遮罩（匯出 PNG 時自動合成寬幕／1:1 黑邊）</div>
                <div
                  className="grid grid-cols-3 gap-1.5"
                  role="radiogroup"
                  aria-label="構圖輔助線"
                  onKeyDown={handleGroupArrowNav}
                >
                  {COMPOSITION_GUIDES.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      role="radio"
                      aria-checked={compositionGuide === g.id}
                      onClick={() => onSelectCompositionGuide(g.id)}
                      className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                        compositionGuide === g.id
                          ? 'border-sky-400/50 bg-sky-400/20 text-white'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Color Grading Filters */}
              <div>
                <div className="mb-1 text-[10px] text-slate-400">即時底片色彩濾鏡（所見即所得匯出）</div>
                <div
                  className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
                  role="radiogroup"
                  aria-label="底片色彩濾鏡"
                  onKeyDown={handleGroupArrowNav}
                >
                  {COLOR_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      role="radio"
                      aria-checked={colorFilter === f.id}
                      onClick={() => onSelectColorFilter(f.id)}
                      className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] font-medium transition ${
                        colorFilter === f.id
                          ? 'border-cyan-400/50 bg-cyan-400/20 text-white'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: f.swatch }}
                      />
                      <span className="truncate">{f.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Live FOV / 35mm Focal Length */}
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-300">鏡頭廣角 / 等效 35mm 焦距</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-cyan-200">
                      {Math.round(cameraFov)}° · 等效 {verticalFovToFocalLengthMm(cameraFov)}mm
                    </span>
                    <button
                      type="button"
                      onClick={onResetCameraFov}
                      className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[9px] text-slate-300 hover:bg-white/15"
                    >
                      還原
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={24}
                  max={85}
                  step={1}
                  value={Math.round(cameraFov)}
                  onChange={(e) => onChangeCameraFov(parseFloat(e.target.value))}
                  className="mt-1.5 h-1.5 w-full cursor-pointer accent-sky-400"
                />
              </div>

              {/* Capture & Share Actions */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onExportImage}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-cyan-400/20 px-3 py-2 text-xs font-semibold text-cyan-100 ring-1 ring-cyan-400/45 transition hover:bg-cyan-400/30"
                >
                  <Camera className="h-3.5 w-3.5" />
                  匯出 PNG 參考圖
                </button>
                <button
                  type="button"
                  onClick={onCopyShareLink}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/15"
                >
                  <Link2 className="h-3.5 w-3.5 text-sky-300" />
                  複製場景連結
                </button>
              </div>
            </div>
          </div>
        )}

        {activeDrawer === 'director' && (
          <div className="pointer-events-auto w-full max-w-lg rounded-2xl border border-white/15 bg-[#090d20]/92 p-3.5 shadow-[0_18px_50px_rgba(0,0,0,0.65)] backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Clapperboard className="h-3.5 w-3.5 text-amber-300" />
                電影運鏡導演 · {sceneConfig.shortLabel}
                <span className="font-mono text-[10px] text-slate-400">
                  ({storyboardKeyframes.length}/{MAX_STORYBOARD_KEYFRAMES})
                </span>
              </div>
              <button
                type="button"
                onClick={() => onChangeDrawer(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Action Toolbar */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onRecordDirectorKeyframe}
                disabled={storyboardKeyframes.length >= MAX_STORYBOARD_KEYFRAMES}
                className="flex items-center gap-1 rounded-xl bg-cyan-400/20 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-100 ring-1 ring-cyan-400/40 transition hover:bg-cyan-400/30 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                記錄目前鏡位
              </button>

              <button
                type="button"
                onClick={onApplyPresetStoryboard}
                className="flex items-center gap-1 rounded-xl border border-white/12 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition hover:bg-white/12"
              >
                <Sparkles className="h-3 w-3 text-amber-300" />
                套用 3 鏡劇本
              </button>

              <button
                type="button"
                onClick={onPlayStopDirector}
                aria-pressed={directorPlaying}
                disabled={storyboardKeyframes.length < 2 && !directorPlaying}
                className={`ml-auto flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  directorPlaying
                    ? 'bg-rose-500/25 text-rose-100 ring-1 ring-rose-400/45 hover:bg-rose-500/35'
                    : 'bg-amber-400/25 text-amber-100 ring-1 ring-amber-400/45 hover:bg-amber-400/35'
                }`}
              >
                {directorPlaying ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                {directorPlaying ? '停止播放' : '播放運鏡'}
              </button>
            </div>

            {/* Timing & Loop Controls */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/8 bg-white/[0.03] px-2.5 py-1.5 text-[10px]">
              <div
                className="flex items-center gap-1.5"
                role="radiogroup"
                aria-label="段間轉場秒數"
                onKeyDown={handleGroupArrowNav}
              >
                <span className="text-slate-400">段間轉場：</span>
                {DIRECTOR_DURATIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    role="radio"
                    aria-checked={directorSegmentSec === sec}
                    onClick={() => onChangeDirectorSegmentSec(sec)}
                    className={`rounded-md px-2 py-0.5 font-mono transition ${
                      directorSegmentSec === sec
                        ? 'bg-amber-400/25 text-amber-100 ring-1 ring-amber-400/40'
                        : 'text-slate-400 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleDirectorLoop}
                  aria-pressed={directorLoop}
                  className={`flex items-center gap-1 rounded-md px-2 py-0.5 transition ${
                    directorLoop
                      ? 'bg-cyan-400/20 text-cyan-200 ring-1 ring-cyan-400/35'
                      : 'text-slate-400 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Repeat className="h-3 w-3" />
                  循環
                </button>
                {storyboardKeyframes.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearStoryboard}
                    className="rounded-md px-2 py-0.5 text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-200"
                  >
                    清空
                  </button>
                )}
              </div>
            </div>

            {/* Keyframe Timeline List */}
            <div className="mt-2.5 max-h-40 space-y-1.5 overflow-y-auto pr-1">
              {storyboardKeyframes.length === 0 ? (
                <div className="py-4 text-center text-[11px] text-slate-400">
                  尚未建立關鍵影格。可點擊「記錄目前鏡位」或「套用 3 鏡劇本」立即體驗平滑運鏡。
                </div>
              ) : (
                storyboardKeyframes.map((kf, idx) => (
                  <div
                    key={kf.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => onJumpToDirectorKeyframe(kf)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left transition hover:text-cyan-200"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-amber-400/20 font-mono text-[10px] font-semibold text-amber-200">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-white">{kf.label}</div>
                        <div className="font-mono text-[9px] text-slate-400">
                          POS ({kf.pose.position[0].toFixed(1)}, {kf.pose.position[1].toFixed(1)},{' '}
                          {kf.pose.position[2].toFixed(1)}) · FOV {Math.round(kf.pose.fov)}°
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDirectorKeyframe(kf.id)}
                      className="rounded p-1 text-slate-400 transition hover:bg-white/10 hover:text-rose-300"
                      title="刪除此鏡位"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeDrawer === 'customize' && customizable && activeCustomization && (
          <div className="pointer-events-auto w-full max-w-lg rounded-2xl border border-white/15 bg-[#090d20]/92 p-3.5 shadow-[0_18px_50px_rgba(0,0,0,0.65)] backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Sliders className="h-3.5 w-3.5 text-fuchsia-300" />
                旗艦場景定製 · {sceneConfig.shortLabel}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onRandomizeCustomization(activeScene)}
                  className="flex items-center gap-1 rounded-lg border border-fuchsia-400/35 bg-fuchsia-400/15 px-2 py-1 text-[10px] font-medium text-fuchsia-100 hover:bg-fuchsia-400/25"
                >
                  <Dices className="h-3 w-3" />
                  隨機組合
                </button>
                {isCustomizationModified(activeScene, activeCustomization) && (
                  <button
                    type="button"
                    onClick={() => onResetCustomization(activeScene)}
                    className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] text-slate-300 hover:bg-white/15"
                  >
                    <RotateCcw className="h-3 w-3" />
                    還原
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onChangeDrawer(null)}
                  className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-2.5 space-y-2.5 text-[11px]">
              <div>
                <div className="mb-1 text-[10px] text-slate-400">主視覺霓虹招牌</div>
                <div
                  className="grid grid-cols-3 gap-1.5"
                  role="radiogroup"
                  aria-label="主視覺霓虹招牌"
                  onKeyDown={handleGroupArrowNav}
                >
                  {CUSTOM_SIGN_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={activeCustomization.heroSignStyle === opt.id}
                      onClick={() => onChangeCustomization(activeScene, { heroSignStyle: opt.id })}
                      className={`rounded-lg border px-2 py-1.5 transition ${
                        activeCustomization.heroSignStyle === opt.id
                          ? 'border-fuchsia-400/50 bg-fuchsia-500/20 text-white'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 text-[10px] text-slate-400">霓虹主色盤</div>
                <div
                  className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
                  role="radiogroup"
                  aria-label="霓虹主色盤"
                  onKeyDown={handleGroupArrowNav}
                >
                  {CUSTOM_ACCENT_PALETTES.map((pal) => (
                    <button
                      key={pal.id}
                      type="button"
                      role="radio"
                      aria-checked={activeCustomization.accentPalette === pal.id}
                      onClick={() => onChangeCustomization(activeScene, { accentPalette: pal.id })}
                      className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 transition ${
                        activeCustomization.accentPalette === pal.id
                          ? 'border-cyan-400/50 bg-cyan-400/15 text-white'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: pal.swatchPrimary }} />
                      <span className="truncate">{pal.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <div className="mb-1 text-[10px] text-slate-400">街頭道具組</div>
                  <div
                    className="grid grid-cols-3 gap-1"
                    role="radiogroup"
                    aria-label="街頭道具組"
                    onKeyDown={handleGroupArrowNav}
                  >
                    {CUSTOM_STREET_KIT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={activeCustomization.streetKit === opt.id}
                        onClick={() => onChangeCustomization(activeScene, { streetKit: opt.id })}
                        className={`rounded-lg border px-1.5 py-1.5 text-[10px] transition ${
                          activeCustomization.streetKit === opt.id
                            ? 'border-cyan-400/50 bg-cyan-400/15 text-white'
                            : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1 text-[10px] text-slate-400">氛圍粒子層</div>
                  <div
                    className="grid grid-cols-3 gap-1"
                    role="radiogroup"
                    aria-label="氛圍粒子層"
                    onKeyDown={handleGroupArrowNav}
                  >
                    {CUSTOM_ATMOSPHERE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={activeCustomization.atmosphereAddon === opt.id}
                        onClick={() => onChangeCustomization(activeScene, { atmosphereAddon: opt.id })}
                        className={`rounded-lg border px-1.5 py-1.5 text-[10px] transition ${
                          activeCustomization.atmosphereAddon === opt.id
                            ? 'border-cyan-400/50 bg-cyan-400/15 text-white'
                            : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeDrawer === 'bookmarks' && (
          <div className="pointer-events-auto w-full max-w-md rounded-2xl border border-white/15 bg-[#090d20]/92 p-3.5 shadow-[0_18px_50px_rgba(0,0,0,0.65)] backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Bookmark className="h-3.5 w-3.5 text-cyan-300" />
                攝影機視角書籤（{savedViews.length}）
              </div>
              <button
                type="button"
                onClick={() => onChangeDrawer(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <form
              className="mt-2.5 flex gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                onSaveCurrentView(newViewName);
                setNewViewName('');
              }}
            >
              <input
                type="text"
                value={newViewName}
                onChange={(e) => setNewViewName(e.target.value)}
                placeholder="輸入書籤名稱（留空自動編號）..."
                className="flex-1 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white placeholder-slate-400 outline-none focus:border-cyan-400/50"
              />
              <button
                type="submit"
                className="flex items-center gap-1 rounded-xl bg-cyan-400/20 px-3 py-1.5 text-xs font-medium text-cyan-100 ring-1 ring-cyan-400/40 hover:bg-cyan-400/30"
              >
                <Plus className="h-3.5 w-3.5" />
                儲存
              </button>
            </form>

            <div className="mt-2.5 max-h-48 space-y-1.5 overflow-y-auto pr-1">
              {savedViews.length === 0 ? (
                <div className="py-5 text-center text-[11px] text-slate-400">
                  尚未儲存任何攝影機構圖，調整視角後按「儲存」即可隨時重現。
                </div>
              ) : (
                savedViews.map((v) => {
                  const isEditing = editingViewId === v.id;
                  const angles = formatCameraAngles(v.rotation);
                  return (
                    <div
                      key={v.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 ${
                        activeBookmarkId === v.id
                          ? 'border-cyan-400/45 bg-cyan-400/15'
                          : 'border-white/8 bg-white/[0.03]'
                      }`}
                    >
                      {isEditing ? (
                        <form
                          className="flex flex-1 items-center gap-1"
                          onSubmit={(e) => {
                            e.preventDefault();
                            onRenameSavedView(v.id, editingViewName);
                            setEditingViewId(null);
                          }}
                        >
                          <input
                            type="text"
                            value={editingViewName}
                            onChange={(e) => setEditingViewName(e.target.value)}
                            className="flex-1 rounded bg-white/10 px-2 py-0.5 text-xs text-white outline-none"
                            autoFocus
                          />
                          <button
                            type="submit"
                            className="rounded p-1 text-emerald-300 hover:bg-white/10"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSelectSavedView(v)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="truncate text-xs font-medium text-white">{v.name}</div>
                          <div className="truncate font-mono text-[9px] text-slate-400">
                            {SCENE_CONFIGS[v.sceneId]?.shortLabel} · {`${angles.yawDeg}° ${angles.pitchLabel}`} · FOV {Math.round(v.fov)}°
                          </div>
                        </button>
                      )}

                      {!isEditing && (
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => onUpdateSavedViewPose(v.id)}
                            className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-cyan-200"
                            title="以目前視角覆寫"
                          >
                            <RefreshCw className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingViewId(v.id);
                              setEditingViewName(v.name);
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                            title="重新命名"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSavedView(v.id)}
                            className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-rose-300"
                            title="刪除書籤"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {activeDrawer === 'codex' && (
          <div className="pointer-events-auto max-h-[68vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/15 bg-[#090d20]/92 p-3.5 shadow-[0_18px_50px_rgba(0,0,0,0.65)] backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Compass className="h-3.5 w-3.5 text-emerald-300" />
                探索圖鑑與攝影任務 · {explorerRank}
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-emerald-300">
                  {explorationProgress.discoveredLandmarkIds.length} / {EXPLORATION_LANDMARKS.length}
                </span>
                <button
                  type="button"
                  onClick={() => onChangeDrawer(null)}
                  className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Progress bar */}
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
                style={{
                  width: `${Math.round(
                    (explorationProgress.discoveredLandmarkIds.length / EXPLORATION_LANDMARKS.length) *
                      100,
                  )}%`,
                }}
              />
            </div>

            {/* Clean 3-Tab Switcher to keep vertical height compact */}
            <div
              className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl bg-white/[0.04] p-1"
              role="radiogroup"
              aria-label="探索圖鑑分頁"
              onKeyDown={handleGroupArrowNav}
            >
              <button
                type="button"
                role="radio"
                aria-checked={codexTab === 'landmarks'}
                onClick={() => setCodexTab('landmarks')}
                className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition ${
                  codexTab === 'landmarks'
                    ? 'bg-emerald-400/20 text-emerald-100 ring-1 ring-emerald-400/40'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <MapPin className="h-3 w-3" />
                地標與勘景
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={codexTab === 'missions'}
                onClick={() => setCodexTab('missions')}
                className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition ${
                  codexTab === 'missions'
                    ? 'bg-cyan-400/20 text-cyan-100 ring-1 ring-cyan-400/40'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Target className="h-3 w-3" />
                攝影任務 ({completedMissionsCount}/{photoMissions.length})
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={codexTab === 'badges'}
                onClick={() => setCodexTab('badges')}
                className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition ${
                  codexTab === 'badges'
                    ? 'bg-amber-400/20 text-amber-100 ring-1 ring-amber-400/40'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Trophy className="h-3 w-3" />
                徽章 ({unlockedBadges.size}/{EXPLORATION_BADGES.length})
              </button>
            </div>

            {codexTab === 'landmarks' && (
              <>
                {/* Speed-Scout Time-Attack Mini-Game Launch Card */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/25 bg-emerald-400/8 px-3 py-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-100">
                      <Timer className="h-3.5 w-3.5 text-emerald-300" />
                      限時勘景挑戰（3 地標計時賽）
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-slate-300">
                      最佳紀錄：
                      {speedScoutStats.bestTimeSec !== null
                        ? formatChallengeDuration(speedScoutStats.bestTimeSec)
                        : '尚無紀錄'}{' '}
                      · 已完賽 {speedScoutStats.completedRuns} 次
                    </div>
                  </div>
                  {activeChallenge ? (
                    <button
                      type="button"
                      onClick={onCancelSpeedScout}
                      className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 text-[11px] font-medium text-rose-100 transition hover:bg-rose-500/30"
                    >
                      放棄進行中挑戰
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onStartSpeedScout();
                        onChangeDrawer(null);
                      }}
                      className="rounded-lg bg-emerald-400/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 ring-1 ring-emerald-400/45 transition hover:bg-emerald-400/30"
                    >
                      開始限時挑戰
                    </button>
                  )}
                </div>

                {/* Current Scene Landmarks */}
                <div className="mt-3">
                  <div className="mb-1.5 flex items-center justify-between text-[10px] text-slate-400">
                    <span>目前場景地標（開啟 3D 信標點擊或漫遊靠近即可收錄）</span>
                    <button
                      type="button"
                      onClick={onToggleExplorationOverlay}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-medium transition ${
                        explorationOverlay
                          ? 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-400/40'
                          : 'bg-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      {explorationOverlay ? '3D 信標：開啟' : '3D 信標：關閉'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {sceneLandmarks.map((lm) => {
                      const found = discoveredSet.has(lm.id);
                      return (
                        <div
                          key={lm.id}
                          className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 ${
                            found
                              ? 'border-emerald-400/35 bg-emerald-400/10'
                              : 'border-white/10 bg-white/[0.03]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                              <MapPin
                                className={`h-3 w-3 shrink-0 ${
                                  found ? 'text-emerald-300' : 'text-cyan-300'
                                }`}
                              />
                              <span className="truncate">{lm.title}</span>
                            </div>
                            <p className="mt-1 text-[10px] leading-relaxed text-slate-300">{lm.tip}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onFocusLandmark(lm)}
                            className="shrink-0 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] text-cyan-200 transition hover:bg-cyan-400/20"
                          >
                            聚焦
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {codexTab === 'missions' && (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {photoMissions.map((m) => {
                  const pct = Math.round((m.current / m.target) * 100);
                  return (
                    <div
                      key={m.id}
                      className={`rounded-xl border p-2.5 ${
                        m.completed
                          ? 'border-emerald-400/40 bg-emerald-400/10'
                          : 'border-white/10 bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{m.title}</span>
                        <span
                          className={`font-mono text-[10px] ${
                            m.completed ? 'text-emerald-300' : 'text-cyan-200'
                          }`}
                        >
                          {m.completed ? '已完成' : `${m.current}/${m.target}`}
                        </span>
                      </div>
                      <p className="mt-1 text-[10px] leading-relaxed text-slate-300">
                        {m.description}
                      </p>
                      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            m.completed ? 'bg-emerald-400' : 'bg-cyan-400'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {codexTab === 'badges' && (
              <div className="mt-3">
                <div className="mb-1.5 text-[10px] text-slate-400">
                  探索成就徽章（已解鎖 {unlockedBadges.size} / {EXPLORATION_BADGES.length}）
                </div>
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                  {EXPLORATION_BADGES.map((badge) => {
                    const unlocked = unlockedBadges.has(badge.id);
                    return (
                      <div
                        key={badge.id}
                        title={badge.description}
                        className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] ${
                          unlocked
                            ? 'border-amber-400/40 bg-amber-400/12 text-amber-100'
                            : 'border-white/5 bg-white/[0.02] text-slate-500'
                        }`}
                      >
                        <span className={unlocked ? 'text-amber-300' : 'text-slate-600'}>
                          {renderBadgeIcon(badge.icon)}
                        </span>
                        <span className="truncate font-medium">{badge.title}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SINGLE-ROW BOTTOM DOCK */}
        <div className="pointer-events-auto flex max-w-[96vw] flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/12 bg-[#090d20]/84 px-2 py-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.58)] backdrop-blur-xl">
          {/* View Mode */}
          <div className="flex items-center rounded-xl bg-white/[0.04] p-0.5">
            {VIEW_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectViewMode(m.id)}
                className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                  viewMode === m.id
                    ? 'bg-cyan-400/25 text-white ring-1 ring-cyan-400/40'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <span className="hidden h-5 w-px bg-white/10 sm:inline-block" />

          {/* Camera Presets 1-4 */}
          <div className="flex items-center gap-0.5">
            {PRESET_ORDER.map((presetId, idx) => {
              const p = sceneConfig.presets[presetId];
              return (
                <button
                  key={presetId}
                  type="button"
                  onClick={() => onSelectPreset(presetId)}
                  title={`${p.label}（快捷鍵 ${idx + 1}）：${p.description}`}
                  className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                    activePreset === presetId
                      ? 'bg-white/18 text-white'
                      : 'text-slate-400 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <span className="hidden h-5 w-px bg-white/10 sm:inline-block" />

          {/* Interactive Playability Controls */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onCycleNavMode}
              title="切換攝影機導覽模式：軌道 / 街頭漫遊 / 無人機飛行 (F)"
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                cameraNavMode !== 'orbit'
                  ? 'bg-cyan-400/25 text-cyan-100 ring-1 ring-cyan-400/45'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {cameraNavMode === 'walk' ? (
                <Footprints className="h-3.5 w-3.5" />
              ) : cameraNavMode === 'fly' ? (
                <Wind className="h-3.5 w-3.5" />
              ) : (
                <Orbit className="h-3.5 w-3.5" />
              )}
              <span>{navLabel}</span>
            </button>

            <div className="flex items-center">
              <button
                type="button"
                onClick={onToggleAutoTour}
                title="電影自動運鏡巡覽 (T)"
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                  autoTourActive
                    ? 'bg-amber-400/25 text-amber-100 ring-1 ring-amber-400/45'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Film className="h-3.5 w-3.5" />
                <span>巡覽</span>
              </button>
              {autoTourActive && (
                <button
                  type="button"
                  onClick={onCycleTourSpeed}
                  className="ml-0.5 rounded-md bg-amber-400/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-200 hover:bg-amber-400/25"
                  title="切換巡覽速度"
                >
                  {tourSpeed}×
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleInspectMode}
              title="點擊 3D 模型檢視面數與 PBR 材質 (I)"
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                inspectMode
                  ? 'bg-fuchsia-500/25 text-fuchsia-100 ring-1 ring-fuchsia-400/45'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              <span>檢視</span>
            </button>

            <button
              type="button"
              onClick={() => toggleDrawer('codex')}
              title="3D 建模地標探索、攝影任務與成就圖鑑"
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                activeDrawer === 'codex' || explorationOverlay || activeChallenge
                  ? 'bg-emerald-400/20 text-emerald-100 ring-1 ring-emerald-400/40'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>圖鑑</span>
              <span className="font-mono text-[10px] opacity-80">
                {explorationProgress.discoveredLandmarkIds.length}/{EXPLORATION_LANDMARKS.length}
              </span>
            </button>
          </div>

          <span className="hidden h-5 w-px bg-white/10 sm:inline-block" />

          {/* Collapsible Drawer Triggers */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => toggleDrawer('layers')}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                activeDrawer === 'layers'
                  ? 'bg-white/20 text-white'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span className="hidden md:inline">圖層</span>
            </button>

            <button
              type="button"
              onClick={() => toggleDrawer('atmosphere')}
              title="光影氛圍與 24H 晝夜循環 (C)"
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                activeDrawer === 'atmosphere' || timeAutoCycle
                  ? 'bg-amber-400/20 text-amber-100 ring-1 ring-amber-400/35'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span className="hidden md:inline">氛圍</span>
            </button>

            <button
              type="button"
              onClick={() => toggleDrawer('photo')}
              title="攝影工坊：構圖輔助線、底片濾鏡與焦距 (O)"
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                activeDrawer === 'photo' || photoActive
                  ? 'bg-sky-400/20 text-sky-100 ring-1 ring-sky-400/40'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Aperture className="h-3.5 w-3.5" />
              <span className="hidden md:inline">攝影</span>
            </button>

            <button
              type="button"
              onClick={() => toggleDrawer('director')}
              title="電影運鏡導演：關鍵影格運鏡劇本 (D)"
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                activeDrawer === 'director' || directorPlaying
                  ? 'bg-amber-400/20 text-amber-100 ring-1 ring-amber-400/40'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Clapperboard className="h-3.5 w-3.5" />
              <span className="hidden md:inline">導演</span>
            </button>

            {customizable && (
              <button
                type="button"
                onClick={() => toggleDrawer('customize')}
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                  activeDrawer === 'customize'
                    ? 'bg-fuchsia-500/25 text-fuchsia-100'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                <span className="hidden md:inline">定製</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => toggleDrawer('bookmarks')}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                activeDrawer === 'bookmarks'
                  ? 'bg-white/20 text-white'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span className="hidden md:inline">書籤</span>
            </button>
          </div>

          <span className="hidden h-5 w-px bg-white/10 sm:inline-block" />

          {/* Utility Actions: Play/Pause, Reset, Screenshot */}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={onToggleAnimation}
              aria-pressed={animationPlaying}
              title={animationPlaying ? '暫停動態 (Space)' : '繼續動態 (Space)'}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white"
              aria-label={animationPlaying ? '暫停動態' : '繼續動態'}
            >
              {animationPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onResetCamera}
              title="重設視角 (R)"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white"
              aria-label="重設視角"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onExportImage}
              title="匯出高畫質 PNG 參考圖（所見即所得濾鏡合成）"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-cyan-200"
              aria-label="匯出 PNG 參考圖"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
