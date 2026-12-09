import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkPlus,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  Grid3x3,
  Layers,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CUSTOMIZABLE_SCENE_IDS,
  CUSTOM_ACCENT_PALETTES,
  CUSTOM_ATMOSPHERE_OPTIONS,
  CUSTOM_SIGN_OPTIONS,
  CUSTOM_STREET_KIT_OPTIONS,
  CustomizableSceneId,
  SceneCustomization,
  SceneCustomizationsMap,
  isCustomizableSceneId,
  isCustomizationModified,
} from '../scene/customizerConfig';
import { formatCameraAngles } from '../scene/savedViewsStorage';
import { HORROR_SCENE_IDS, isHorrorInteriorSceneId } from '../scene/horrorSpecs';
import {
  CameraPresetId,
  DEFAULT_LIGHTING_SETTINGS,
  LayerVisibility,
  LightingSettings,
  RenderQuality,
  SCENE_CONFIGS,
  SavedCameraView,
  SceneId,
  ViewMode,
} from '../scene/types';

interface BreakdownHudProps {
  activeScene: SceneId;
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
  onSelectScene: (sceneId: SceneId) => void;
  onToggleCollapse: () => void;
  onToggleAnimation: () => void;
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
  onResetLighting: () => void;
  onChangeCustomization: (
    sceneId: CustomizableSceneId,
    patch: Partial<SceneCustomization>,
  ) => void;
  onResetCustomization: (sceneId: CustomizableSceneId) => void;
  onResetCamera: () => void;
  onExportImage: () => void;
}

const VIEW_MODES: Array<{ id: ViewMode; label: string }> = [
  { id: 'lit', label: '完稿光影' },
  { id: 'clay', label: '白模塊體' },
  { id: 'wireframe', label: '線框拓撲' },
  { id: 'lightmap', label: '發光分佈' },
];

const CAMERA_LIST: CameraPresetId[] = ['hero', 'focal', 'scale', 'aerial'];
const SCENE_LIST: SceneId[] = [
  'street',
  'rooftop',
  'canal',
  'station',
  'dock',
  'skybar',
  'garage',
  'village',
  'konbini',
  'boardwalk',
  'cinema',
  'gasstation',
  'courtyard',
  'riverside',
  'overpass',
  'library',
  'terminal',
  'market',
];
const LAYER_KEYS: Array<keyof LayerVisibility> = [
  'focal',
  'surround',
  'ground',
  'props',
  'scaleGrid',
];

const LIGHTING_SLIDERS: Array<{
  key: keyof LightingSettings;
  label: string;
  hint: string;
  max: number;
}> = [
  { key: 'ambientIntensity', label: '環境光亮度', hint: '調整夜空環境光、月光補光與環境反射強度', max: 200 },
  { key: 'keyLightIntensity', label: '局部主光', hint: '調整路燈、店面與室內點光源的照明強度', max: 200 },
  { key: 'neonGlowIntensity', label: '霓虹發光', hint: '調整自發光色塊、泛光暈開與積水倒影亮度', max: 200 },
  { key: 'flickerIntensity', label: '動態閃爍', hint: '模擬老化霓虹燈管的微弱電流不穩定與隨機閃爍效果', max: 100 },
];

export const BreakdownHud: React.FC<BreakdownHudProps> = React.memo(({
  activeScene,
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
  onSelectScene,
  onToggleCollapse,
  onToggleAnimation,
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
  onResetLighting,
  onChangeCustomization,
  onResetCustomization,
  onResetCamera,
  onExportImage,
}) => {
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
        'button[role="radio"], button[role="tab"], button[aria-pressed]',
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

  const [activeDrawer, setActiveDrawer] = useState<
    'none' | 'layers' | 'lighting' | 'bookmarks' | 'customizer'
  >('none');
  const [sceneSeriesTab, setSceneSeriesTab] = useState<'horror' | 'neon'>(() =>
    isHorrorInteriorSceneId(activeScene) ? 'horror' : 'neon',
  );
  const [prevActiveScene, setPrevActiveScene] = useState<SceneId>(activeScene);
  if (activeScene !== prevActiveScene) {
    setPrevActiveScene(activeScene);
    const nextTab = isHorrorInteriorSceneId(activeScene) ? 'horror' : 'neon';
    if (nextTab !== sceneSeriesTab) {
      setSceneSeriesTab(nextTab);
    }
  }
  const [selectedCustomScene, setSelectedCustomScene] = useState<CustomizableSceneId>('courtyard');
  const [bookmarkNameInput, setBookmarkNameInput] = useState('');
  const [bookmarkFilter, setBookmarkFilter] = useState<'all' | 'current'>('all');
  const [editingViewId, setEditingViewId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  const sceneConfig = SCENE_CONFIGS[activeScene];
  const isHorrorActive = isHorrorInteriorSceneId(activeScene);
  const effectiveCustomScene: CustomizableSceneId = isCustomizableSceneId(activeScene)
    ? activeScene
    : selectedCustomScene;
  const activeCustomization = sceneCustomizations[effectiveCustomScene];
  const isCurrentCustomModified = isCustomizationModified(
    effectiveCustomScene,
    activeCustomization,
  );
  const isAnyCustomModified = CUSTOMIZABLE_SCENE_IDS.some((id) =>
    isCustomizationModified(id, sceneCustomizations[id]),
  );

  const isLightingModified =
    Math.abs(lightingSettings.ambientIntensity - DEFAULT_LIGHTING_SETTINGS.ambientIntensity) > 0.01 ||
    Math.abs(lightingSettings.keyLightIntensity - DEFAULT_LIGHTING_SETTINGS.keyLightIntensity) > 0.01 ||
    Math.abs(lightingSettings.neonGlowIntensity - DEFAULT_LIGHTING_SETTINGS.neonGlowIntensity) > 0.01 ||
    Math.abs(lightingSettings.flickerIntensity - DEFAULT_LIGHTING_SETTINGS.flickerIntensity) > 0.01;

  const currentSceneViewCount = useMemo(
    () => savedViews.filter((v) => v.sceneId === activeScene).length,
    [activeScene, savedViews],
  );

  const visibleSavedViews = useMemo(
    () =>
      bookmarkFilter === 'current'
        ? savedViews.filter((v) => v.sceneId === activeScene)
        : savedViews,
    [activeScene, bookmarkFilter, savedViews],
  );

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCurrentView(bookmarkNameInput);
    setBookmarkNameInput('');
  };

  const handleStartRename = (view: SavedCameraView) => {
    setEditingViewId(view.id);
    setEditingName(view.name);
  };

  const handleConfirmRename = (viewId: string) => {
    if (editingName.trim()) {
      onRenameSavedView(viewId, editingName);
    }
    setEditingViewId(null);
    setEditingName('');
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-5">
      {/* Top Header: Minimal Title (Left) + Version 1 Low-Poly / Version 2 High-Poly Switcher (Right) */}
      <header className="flex flex-wrap items-start justify-between gap-2.5">
        <div
          className="pointer-events-auto rounded-lg border px-3.5 py-2.5"
          style={{
            backgroundColor: 'rgba(11, 14, 29, 0.84)',
            borderColor: 'rgba(138, 158, 224, 0.2)',
          }}
        >
          <div className="flex items-center gap-2.5">
            {/* Inline geometric SVG mark (strictly SVG, zero emoji) */}
            <svg
              viewBox="0 0 20 20"
              className="h-4 w-4 shrink-0 text-[#ff3aa8]"
              fill="none"
              aria-hidden="true"
            >
              <polygon
                points="10,2 18,6.5 18,13.5 10,18 2,13.5 2,6.5"
                stroke={sceneConfig.accentHex}
                strokeWidth="1.6"
              />
              <polyline
                points="2,6.5 10,11 18,6.5"
                stroke={isHorrorActive ? '#8d9b8f' : '#00e8ff'}
                strokeWidth="1.4"
              />
              <line
                x1="10"
                y1="11"
                x2="10"
                y2="18"
                stroke={isHorrorActive ? '#8d9b8f' : '#00e8ff'}
                strokeWidth="1.4"
              />
            </svg>
            <h1 className="text-sm font-semibold tracking-wide text-[#f0f3fc] whitespace-nowrap">
              {sceneConfig.title}
            </h1>
          </div>
          <p className="mt-1 flex items-center gap-2 text-xs text-[#98a4c9] whitespace-nowrap">
            <span>拖曳旋轉</span>
            <span aria-hidden="true">·</span>
            <span>滾輪縮放</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-nums text-[#b8c4e8]">Q 切換版本</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-nums text-[#b8c4e8]">空白鍵 動態</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-nums text-[#b8c4e8]">H 隱藏介面</span>
          </p>
        </div>

        {/* Version 1 (Low-Poly Base) / Version 2 (High-Poly Stylized AAA) Instant Quality Switch */}
        <div
          className="pointer-events-auto rounded-lg border px-3 py-2"
          style={{
            backgroundColor: 'rgba(11, 14, 29, 0.88)',
            borderColor: 'rgba(138, 158, 224, 0.24)',
          }}
        >
          <div
            className="flex items-center gap-1 rounded-md bg-[#090c1b] p-0.5"
            role="radiogroup"
            aria-label="切換渲染精細度版本"
            onKeyDown={handleGroupArrowNav}
          >
            <button
              type="button"
              role="radio"
              aria-checked={renderQuality === 'low'}
              aria-keyshortcuts="q"
              aria-label="版本 1 · 低模基準"
              onClick={() => onSelectRenderQuality('low')}
              title="版本 1：低多邊形平面著色、清晰切面與精簡面數，維持完全一致的構圖與視角 (快捷鍵 Q)"
              style={
                renderQuality === 'low'
                  ? {
                      backgroundColor: sceneConfig.accentHex,
                      color: sceneConfig.accentTextHex,
                    }
                  : undefined
              }
              className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                renderQuality === 'low'
                  ? ''
                  : 'text-[#a5b2d6] hover:bg-[#161d3a] hover:text-white'
              }`}
            >
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" aria-hidden="true">
                <polygon
                  points="8,1.5 14,5 14,11 8,14.5 2,11 2,5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                />
                <polyline points="2,5 8,8.5 14,5" stroke="currentColor" strokeWidth="1.2" />
                <line x1="8" y1="8.5" x2="8" y2="14.5" stroke="currentColor" strokeWidth="1.2" />
              </svg>
              <span>版本 1 · 低模基準</span>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={renderQuality === 'high'}
              aria-keyshortcuts="q"
              aria-label="版本 2 · 電影高模"
              onClick={() => onSelectRenderQuality('high')}
              title="版本 2：電影高模大改版 — 升級 512 PBR 材質、窗景內構、建築機電構件、體積光錐、微塵粒子與雙色輪廓光影 (快捷鍵 Q)"
              style={
                renderQuality === 'high'
                  ? {
                      backgroundColor: sceneConfig.accentHex,
                      color: sceneConfig.accentTextHex,
                    }
                  : undefined
              }
              className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                renderQuality === 'high'
                  ? ''
                  : 'text-[#a5b2d6] hover:bg-[#161d3a] hover:text-white'
              }`}
            >
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" aria-hidden="true">
                <polygon
                  points="8,1.2 14.2,4.8 14.2,11.2 8,14.8 1.8,11.2 1.8,4.8"
                  stroke="currentColor"
                  strokeWidth="1.35"
                />
                <polygon
                  points="8,3.6 11.8,5.8 11.8,10.2 8,12.4 4.2,10.2 4.2,5.8"
                  stroke="currentColor"
                  strokeWidth="1.15"
                />
                <line x1="8" y1="1.2" x2="8" y2="3.6" stroke="currentColor" strokeWidth="1.1" />
                <line x1="14.2" y1="4.8" x2="11.8" y2="5.8" stroke="currentColor" strokeWidth="1.1" />
                <line x1="1.8" y1="4.8" x2="4.2" y2="5.8" stroke="currentColor" strokeWidth="1.1" />
              </svg>
              <span>版本 2 · 電影高模</span>
            </button>
          </div>
          <p className="mt-1.5 text-right text-[11px] text-[#98a4c9] whitespace-nowrap">
            {renderQuality === 'low'
              ? '同構圖鎖定 · 平面著色與清晰切面基準'
              : '同構圖鎖定 · 精細建築構件、512 PBR 材質、窗景內構與體積光影'}
          </p>
        </div>
      </header>

      {/* Unified Collapsible Bottom Control Dock (Zero side-panel occlusion) */}
      <div className="relative flex w-full flex-col items-center">
        {/* Minimal Bottom-Anchored Expand Handle (Visible only when bottom dock is collapsed) */}
        <button
          type="button"
          onClick={onToggleCollapse}
          title="展開下方場景列與工具控制列 (快捷鍵 H)"
          aria-expanded={!hudCollapsed}
          aria-controls="bottom-control-dock"
          aria-keyshortcuts="h"
          className={`absolute bottom-0 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-lg border px-4 py-2 text-xs font-medium text-[#d8e1fa] transition-[transform,opacity,visibility,color,border-color] duration-200 ease-out hover:border-[#00e8ff]/50 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
            hudCollapsed
              ? 'pointer-events-auto visible translate-y-0 opacity-100'
              : 'pointer-events-none invisible translate-y-3 opacity-0'
          }`}
          style={{
            backgroundColor: 'rgba(11, 14, 29, 0.9)',
            borderColor: 'rgba(138, 158, 224, 0.28)',
          }}
        >
          <ChevronUp className="h-3.5 w-3.5 text-[#00e8ff]" aria-hidden="true" />
          <span>展開控制列</span>
          <span className="text-[#68759c]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#98a4c9]">{sceneConfig.shortLabel}</span>
        </button>

        {/* Full Collapsible Bottom Dock (Collapse Handle + Drawers + 18-Scene Switcher + Core Dock) */}
        <div
          id="bottom-control-dock"
          aria-hidden={hudCollapsed}
          className={`flex w-full max-w-[1040px] flex-col items-center transition-[transform,opacity,visibility] duration-200 ease-out ${
            hudCollapsed
              ? 'pointer-events-none invisible translate-y-[calc(100%+28px)] opacity-0'
              : 'pointer-events-auto visible translate-y-0 opacity-100'
          }`}
        >
          {/* Compact Collapse Trigger Centered Above the Bottom Stack */}
          <div className="mb-1.5 flex items-center justify-center">
            <button
              type="button"
              onClick={onToggleCollapse}
              title="收合下方場景列與工具控制列 (快捷鍵 H)"
              className="flex items-center gap-1.5 rounded-md border px-3.5 py-1.5 text-xs font-medium text-[#c8d2f0] transition-colors hover:border-[#00e8ff]/45 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00e8ff]"
              style={{
                backgroundColor: 'rgba(11, 14, 29, 0.88)',
                borderColor: 'rgba(138, 158, 224, 0.24)',
              }}
              aria-expanded={!hudCollapsed}
              aria-controls="bottom-control-dock"
              aria-keyshortcuts="h"
            >
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>收合下方控制列</span>
            </button>
          </div>

          {/* Compact Series Switcher + Scene Grid (Abandoned Facility Z30-Z43 vs Neon City 01-18) */}
          <div className="mb-1.5 flex w-full flex-col items-center gap-1">
            <div
              className="inline-flex items-center gap-1 rounded-md border p-0.5"
              style={{
                backgroundColor: 'rgba(11, 14, 29, 0.9)',
                borderColor: 'rgba(138, 158, 224, 0.22)',
              }}
              role="tablist"
              aria-label="切換場景系列"
              onKeyDown={handleGroupArrowNav}
            >
              <button
                type="button"
                role="tab"
                aria-selected={sceneSeriesTab === 'horror'}
                onClick={() => {
                  setSceneSeriesTab('horror');
                  if (!isHorrorInteriorSceneId(activeScene)) {
                    onSelectScene('z30');
                  }
                }}
                className={`rounded px-2.5 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#8d9b8f] ${
                  sceneSeriesTab === 'horror'
                    ? 'bg-[#8d9b8f] text-[#0d100f]'
                    : 'text-[#9aa7c7] hover:bg-[#172040] hover:text-white'
                }`}
              >
                廢棄設施 · Z30–Z43（6 景）
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={sceneSeriesTab === 'neon'}
                onClick={() => {
                  setSceneSeriesTab('neon');
                  if (isHorrorInteriorSceneId(activeScene)) {
                    onSelectScene('courtyard');
                  }
                }}
                className={`rounded px-2.5 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                  sceneSeriesTab === 'neon'
                    ? 'bg-[#1f2c56] text-[#e6eeff]'
                    : 'text-[#9aa7c7] hover:bg-[#172040] hover:text-white'
                }`}
              >
                霓虹夜城 · 01–18（18 景）
              </button>
            </div>

            <div
              className="grid grid-cols-3 gap-1 rounded-md border p-1 sm:grid-cols-6"
              style={{
                backgroundColor: 'rgba(11, 14, 29, 0.9)',
                borderColor: 'rgba(138, 158, 224, 0.24)',
              }}
              role="tablist"
              aria-label="切換 3D 場景"
              onKeyDown={handleGroupArrowNav}
            >
              {(sceneSeriesTab === 'horror' ? HORROR_SCENE_IDS : SCENE_LIST).map((sid) => {
                const cfg = SCENE_CONFIGS[sid];
                const isSelected = activeScene === sid;
                return (
                  <button
                    key={sid}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-label={cfg.title}
                    title={cfg.title}
                    onClick={() => onSelectScene(sid)}
                    style={
                      isSelected
                        ? { backgroundColor: cfg.accentHex, color: cfg.accentTextHex }
                        : undefined
                    }
                    className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                      isSelected
                        ? ''
                        : 'text-[#a5b2d6] hover:bg-[#172040] hover:text-white'
                    }`}
                  >
                    {cfg.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Drawers + Core Single-Row Dock */}
          <div className="w-full">
            {/* Optional Layer Breakdown Drawer anchored seamlessly above the dock */}
            {activeDrawer === 'layers' && !hudCollapsed && (
            <div
              id="drawer-layers"
              role="region"
              aria-label="模型圖層拆解"
              className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2.5"
              style={{
                backgroundColor: 'rgba(11, 14, 29, 0.92)',
                borderColor: 'rgba(138, 158, 224, 0.24)',
              }}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-medium text-[#98a4c9] whitespace-nowrap">
                  模型圖層
                </span>
                {LAYER_KEYS.map((key) => {
                  const active = layers[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      role="checkbox"
                      aria-checked={active}
                      aria-label={`顯示${sceneConfig.layerLabels[key]}`}
                      onClick={() => onToggleLayer(key)}
                      className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                        active
                          ? 'border-[#00e8ff]/50 bg-[#19284d] text-[#eaf7ff]'
                          : 'border-white/10 bg-[#11152a] text-[#7c88ad] hover:text-[#c5d0ee]'
                      }`}
                    >
                      {active ? (
                        <Eye className="h-3.5 w-3.5 text-[#00e8ff]" aria-hidden="true" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{sceneConfig.layerLabels[key]}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2.5 text-xs text-[#98a4c9] whitespace-nowrap font-mono-nums">
                {sceneConfig.scaleSummary.map((item, idx) => (
                  <React.Fragment key={item}>
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <span>{item}</span>
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}

          {/* Optional Lighting Distribution Sliders Drawer anchored above the dock */}
          {activeDrawer === 'lighting' && !hudCollapsed && (
            <div
              id="drawer-lighting"
              role="region"
              aria-label="光影強度分佈調整"
              className="mb-2 rounded-lg border px-4 py-3"
              style={{
                backgroundColor: 'rgba(11, 14, 29, 0.93)',
                borderColor: 'rgba(138, 158, 224, 0.26)',
              }}
            >
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#d9e2fa] whitespace-nowrap">
                    光影強度分佈調整
                  </span>
                  {viewMode === 'clay' && (
                    <span className="text-xs text-[#98a4c9] whitespace-nowrap">
                      （切換至完稿光影、線框或發光分佈即可檢視即時變化）
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onResetLighting}
                  disabled={!isLightingModified}
                  className={`flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                    isLightingModified
                      ? 'border-[#00e8ff]/45 bg-[#15264a] text-[#dff8ff] hover:border-[#00e8ff]'
                      : 'cursor-default border-white/10 bg-[#10152a] text-[#667399]'
                  }`}
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>重設預設值</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:gap-5">
                {LIGHTING_SLIDERS.map((slider) => {
                  const rawValue = lightingSettings[slider.key];
                  const pct = Math.round(rawValue * 100);
                  return (
                    <label
                      key={slider.key}
                      title={slider.hint}
                      className="flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#b8c4e8] whitespace-nowrap">
                          {slider.label}
                        </span>
                        <span className="font-mono-nums text-[#eaf3ff]">{pct}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={slider.max}
                        step={5}
                        value={pct}
                        onChange={(e) => onChangeLighting(slider.key, Number(e.target.value) / 100)}
                        style={{ accentColor: sceneConfig.accentHex }}
                        className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#1d274a]"
                        aria-label={slider.label}
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optional 3-Scene x 3-Item Real-Time Scene Customizer Drawer */}
          {activeDrawer === 'customizer' && !hudCollapsed && (
            <div
              id="drawer-customizer"
              role="region"
              aria-label="場景定製工坊"
              className="mb-2 rounded-lg border px-4 py-3"
              style={{
                backgroundColor: 'rgba(11, 14, 29, 0.95)',
                borderColor: 'rgba(138, 158, 224, 0.28)',
              }}
            >
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-[#e6eeff] whitespace-nowrap">
                    場景定製工坊 · 3 專屬場景 × 3 項 3D 物件
                  </span>
                  <div
                    role="tablist"
                    aria-label="選擇定製專屬場景"
                    onKeyDown={handleGroupArrowNav}
                    className="flex items-center gap-1 rounded-md bg-[#090c1b] p-0.5"
                  >
                    {CUSTOMIZABLE_SCENE_IDS.map((cid) => {
                      const cfg = SCENE_CONFIGS[cid];
                      const isTarget = effectiveCustomScene === cid && activeScene === cid;
                      const modified = isCustomizationModified(cid, sceneCustomizations[cid]);
                      return (
                        <button
                          key={cid}
                          type="button"
                          role="tab"
                          aria-selected={isTarget}
                          onClick={() => {
                            setSelectedCustomScene(cid);
                            if (activeScene !== cid) {
                              onSelectScene(cid);
                            }
                          }}
                          className={`flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                            isTarget
                              ? 'bg-[#19284d] text-white'
                              : 'text-[#9aa7cc] hover:bg-[#131b36] hover:text-white'
                          }`}
                        >
                          <span>{cfg.shortLabel}</span>
                          {modified && (
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: cfg.accentHex }}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onResetCustomization(effectiveCustomScene)}
                  disabled={!isCurrentCustomModified}
                  className={`flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                    isCurrentCustomModified
                      ? 'border-[#00e8ff]/45 bg-[#15264a] text-[#dff8ff] hover:border-[#00e8ff]'
                      : 'cursor-default border-white/10 bg-[#10152a] text-[#667399]'
                  }`}
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>恢復本場景預設</span>
                </button>
              </div>

              {!isCustomizableSceneId(activeScene) && (
                <p className="mb-2.5 text-xs text-[#9eb4e8]">
                  目前檢視的是非定製場景；點擊上方任一專屬場景分頁或下方選項，將立即切換至該場景並套用即時 3D 變更。
                </p>
              )}

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {/* Item 1: Hero Neon Signage + Accent Palette */}
                <div className="rounded-md border border-white/10 bg-[#0d1226]/90 p-2.5">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-medium text-[#d8e3ff]">1. 主視覺霓虹招牌</span>
                    <div className="flex items-center gap-1" role="group" aria-label="霓虹主題配色" onKeyDown={handleGroupArrowNav}>
                      {CUSTOM_ACCENT_PALETTES.map((pal) => {
                        const active = activeCustomization.accentPalette === pal.id;
                        return (
                          <button
                            key={pal.id}
                            type="button"
                            title={`配色：${pal.label}`}
                            aria-label={`配色：${pal.label}`}
                            aria-pressed={active}
                            onClick={() => {
                              if (activeScene !== effectiveCustomScene) {
                                onSelectScene(effectiveCustomScene);
                              }
                              onChangeCustomization(effectiveCustomScene, {
                                accentPalette: pal.id,
                              });
                            }}
                            className={`flex h-4 w-6 items-center justify-center rounded border transition-transform ${
                              active
                                ? 'scale-105 border-white shadow-[0_0_8px_rgba(255,255,255,0.45)]'
                                : 'border-white/20 opacity-75 hover:opacity-100'
                            }`}
                            style={{
                              background: `linear-gradient(135deg, ${pal.swatchPrimary} 50%, ${pal.swatchSecondary} 50%)`,
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-1" role="group" aria-label="主視覺霓虹招牌樣式" onKeyDown={handleGroupArrowNav}>
                    {CUSTOM_SIGN_OPTIONS.map((opt) => {
                      const active = activeCustomization.heroSignStyle === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            if (activeScene !== effectiveCustomScene) {
                              onSelectScene(effectiveCustomScene);
                            }
                            onChangeCustomization(effectiveCustomScene, {
                              heroSignStyle: opt.id,
                            });
                          }}
                          className={`flex items-center justify-between rounded border px-2 py-1.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                            active
                              ? 'border-[#00e8ff]/65 bg-[#162950] text-white'
                              : 'border-white/8 bg-[#121833] text-[#aebbe0] hover:border-white/20 hover:text-white'
                          }`}
                        >
                          <span className="font-medium whitespace-nowrap">{opt.label}</span>
                          <span className="ml-2 truncate text-[11px] text-[#8392bc]">
                            {opt.summary}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Item 2: Street Life Micro-Props Kit */}
                <div className="rounded-md border border-white/10 bg-[#0d1226]/90 p-2.5">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-medium text-[#d8e3ff]">2. 街角生活微景模組</span>
                  </div>
                  <div className="grid grid-cols-1 gap-1" role="group" aria-label="街角生活微景模組" onKeyDown={handleGroupArrowNav}>
                    {CUSTOM_STREET_KIT_OPTIONS.map((opt) => {
                      const active = activeCustomization.streetKit === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            if (activeScene !== effectiveCustomScene) {
                              onSelectScene(effectiveCustomScene);
                            }
                            onChangeCustomization(effectiveCustomScene, {
                              streetKit: opt.id,
                            });
                          }}
                          className={`flex items-center justify-between rounded border px-2 py-1.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                            active
                              ? 'border-[#00e8ff]/65 bg-[#162950] text-white'
                              : 'border-white/8 bg-[#121833] text-[#aebbe0] hover:border-white/20 hover:text-white'
                          }`}
                        >
                          <span className="font-medium whitespace-nowrap">{opt.label}</span>
                          <span className="ml-2 truncate text-[11px] text-[#8392bc]">
                            {opt.summary}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Item 3: Atmospheric Micro-Detail Addon */}
                <div className="rounded-md border border-white/10 bg-[#0d1226]/90 p-2.5">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-medium text-[#d8e3ff]">3. 環境微動態氛圍</span>
                  </div>
                  <div className="grid grid-cols-1 gap-1" role="group" aria-label="環境微動態氛圍" onKeyDown={handleGroupArrowNav}>
                    {CUSTOM_ATMOSPHERE_OPTIONS.map((opt) => {
                      const active = activeCustomization.atmosphereAddon === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            if (activeScene !== effectiveCustomScene) {
                              onSelectScene(effectiveCustomScene);
                            }
                            onChangeCustomization(effectiveCustomScene, {
                              atmosphereAddon: opt.id,
                            });
                          }}
                          className={`flex items-center justify-between rounded border px-2 py-1.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                            active
                              ? 'border-[#00e8ff]/65 bg-[#162950] text-white'
                              : 'border-white/8 bg-[#121833] text-[#aebbe0] hover:border-white/20 hover:text-white'
                          }`}
                        >
                          <span className="font-medium whitespace-nowrap">{opt.label}</span>
                          <span className="ml-2 truncate text-[11px] text-[#8392bc]">
                            {opt.summary}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Optional My Views (Camera Bookmarks) Drawer anchored above the dock */}
          {activeDrawer === 'bookmarks' && !hudCollapsed && (
            <div
              id="drawer-bookmarks"
              role="region"
              aria-label="我的視角書籤"
              className="mb-2 rounded-lg border px-4 py-3"
              style={{
                backgroundColor: 'rgba(11, 14, 29, 0.94)',
                borderColor: 'rgba(138, 158, 224, 0.26)',
              }}
            >
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-medium text-[#d9e2fa] whitespace-nowrap">
                    我的視角書籤
                  </span>
                  <span className="text-xs text-[#98a4c9] whitespace-nowrap font-mono-nums">
                    共 {savedViews.length} 筆
                  </span>
                </div>

                {/* Scope Filter Segmented Control */}
                <div
                  className="flex items-center gap-1 rounded-md bg-[#090c1b] p-0.5"
                  role="radiogroup"
                  aria-label="書籤檢視範圍"
                  onKeyDown={handleGroupArrowNav}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={bookmarkFilter === 'all'}
                    onClick={() => setBookmarkFilter('all')}
                    className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                      bookmarkFilter === 'all'
                        ? 'bg-[#19284d] text-[#eaf7ff]'
                        : 'text-[#98a4c9] hover:text-white'
                    }`}
                  >
                    全部場景 ({savedViews.length})
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={bookmarkFilter === 'current'}
                    onClick={() => setBookmarkFilter('current')}
                    className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                      bookmarkFilter === 'current'
                        ? 'bg-[#19284d] text-[#eaf7ff]'
                        : 'text-[#98a4c9] hover:text-white'
                    }`}
                  >
                    目前場景 ({currentSceneViewCount})
                  </button>
                </div>
              </div>

              {/* Save Current Camera Position & Rotation Form */}
              <form onSubmit={handleSaveSubmit} className="mb-3 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={bookmarkNameInput}
                  onChange={(e) => setBookmarkNameInput(e.target.value)}
                  maxLength={32}
                  placeholder={`輸入書籤名稱（留空將以「${sceneConfig.shortLabel.split('·')[1]?.trim() ?? sceneConfig.shortLabel}」自動命名）`}
                  aria-label="視角書籤名稱"
                  className="min-w-[200px] flex-1 rounded-md border border-white/15 bg-[#0a0f22] px-3 py-1.5 text-xs text-[#f0f3fc] placeholder-[#7280a6] focus:border-[#00e8ff]/65 focus:outline-none"
                />
                <button
                  type="submit"
                  style={{
                    backgroundColor: sceneConfig.accentHex,
                    color: sceneConfig.accentTextHex,
                  }}
                  className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00e8ff]"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>儲存目前視角</span>
                </button>
              </form>

              {/* Saved Bookmarks Grid */}
              {visibleSavedViews.length === 0 ? (
                <p className="py-2 text-xs text-[#8f9cc2]">
                  {savedViews.length === 0
                    ? '尚未儲存任何視角書籤。調整至理想的攝影機位置與旋轉角度後，點擊「儲存目前視角」即可快速跨場景切換。'
                    : '目前場景尚未建立書籤，可儲存目前角度或切換至「全部場景」檢視其他觀測點。'}
                </p>
              ) : (
                <div className="grid max-h-[168px] grid-cols-1 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleSavedViews.map((view) => {
                    const isActive = activeBookmarkId === view.id;
                    const isEditing = editingViewId === view.id;
                    const viewScene = SCENE_CONFIGS[view.sceneId];
                    const { yawDeg, pitchLabel } = formatCameraAngles(view.rotation);

                    return (
                      <div
                        key={view.id}
                        className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 transition-colors ${
                          isActive
                            ? 'border-[#00e8ff]/60 bg-[#15264a]'
                            : 'border-white/10 bg-[#11172f] hover:border-white/25 hover:bg-[#161f3d]'
                        }`}
                      >
                        {isEditing ? (
                          <div className="flex flex-1 items-center gap-1.5">
                            <input
                              type="text"
                              value={editingName}
                              onChange={(e) => setEditingName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleConfirmRename(view.id);
                                } else if (e.key === 'Escape') {
                                  setEditingViewId(null);
                                  setEditingName('');
                                }
                              }}
                              maxLength={32}
                              autoFocus
                              aria-label="重新命名書籤"
                              className="min-w-0 flex-1 rounded border border-[#00e8ff]/50 bg-[#090d1e] px-2 py-1 text-xs text-[#f0f3fc] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleConfirmRename(view.id)}
                              title="確認名稱"
                              aria-label="確認名稱"
                              className="rounded p-1 text-[#7bf4ff] hover:bg-[#1e3563]"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingViewId(null);
                                setEditingName('');
                              }}
                              title="取消編輯"
                              aria-label="取消編輯"
                              className="rounded p-1 text-[#98a4c9] hover:bg-[#1c264a] hover:text-white"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => onSelectSavedView(view)}
                              aria-pressed={isActive}
                              className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-[#00e8ff]"
                              title={`切換至「${view.name}」（${viewScene.shortLabel}）`}
                            >
                              <div className="truncate text-xs font-medium text-[#f0f3fc]">
                                {view.name}
                              </div>
                              <div className="mt-0.5 truncate text-[11px] text-[#98a4c9] font-mono-nums">
                                <span>{viewScene.shortLabel}</span>
                                <span className="mx-1" aria-hidden="true">
                                  /
                                </span>
                                <span>方位 {yawDeg}°</span>
                                <span className="mx-1" aria-hidden="true">
                                  ·
                                </span>
                                <span>{pitchLabel}</span>
                              </div>
                            </button>

                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => onUpdateSavedViewPose(view.id)}
                                title="以目前的場景與鏡頭角度更新此書籤"
                                aria-label={`更新 ${view.name} 為目前視角`}
                                className="rounded p-1 text-[#8f9cc2] transition-colors hover:bg-[#1c284f] hover:text-[#7bf4ff] focus-visible:outline-2 focus-visible:outline-[#00e8ff]"
                              >
                                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStartRename(view)}
                                title="重新命名書籤"
                                aria-label={`重新命名 ${view.name}`}
                                className="rounded p-1 text-[#8f9cc2] transition-colors hover:bg-[#1c284f] hover:text-white focus-visible:outline-2 focus-visible:outline-[#00e8ff]"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteSavedView(view.id)}
                                title="刪除此視角書籤"
                                aria-label={`刪除 ${view.name}`}
                                className="rounded p-1 text-[#8f9cc2] transition-colors hover:bg-[#3a1a2e] hover:text-[#ff7b9c] focus-visible:outline-2 focus-visible:outline-[#00e8ff]"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Core Single-Row Dock */}
          <div
            className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5"
            style={{
              backgroundColor: 'rgba(11, 14, 29, 0.9)',
              borderColor: 'rgba(138, 158, 224, 0.24)',
            }}
          >
            {/* View Mode Segmented Control */}
            <div
              className="flex items-center gap-1 rounded-lg bg-[#090c1b] p-1"
              role="radiogroup"
              aria-label="切換檢視模式"
              onKeyDown={handleGroupArrowNav}
            >
              {VIEW_MODES.map((m) => {
                const isActive = viewMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => onSelectViewMode(m.id)}
                    style={
                      isActive
                        ? {
                            backgroundColor: sceneConfig.accentHex,
                            color: sceneConfig.accentTextHex,
                          }
                        : undefined
                    }
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                      isActive
                        ? ''
                        : 'text-[#a5b2d6] hover:bg-[#161d3a] hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            {/* Camera Presets */}
            <div
              className="flex items-center gap-1"
              role="radiogroup"
              aria-label="切換相機機位"
              onKeyDown={handleGroupArrowNav}
            >
              <Camera className="mr-1 hidden h-3.5 w-3.5 text-[#7f8db5] sm:block" aria-hidden="true" />
              {CAMERA_LIST.map((id, presetIndex) => {
                const preset = sceneConfig.presets[id];
                const isActive = activePreset === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    aria-keyshortcuts={String(presetIndex + 1)}
                    onClick={() => onSelectPreset(id)}
                    title={preset.description}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                      isActive
                        ? 'border-[#00e8ff]/60 bg-[#142547] text-[#e6fbff]'
                        : 'border-transparent bg-transparent text-[#a5b2d6] hover:bg-[#161d3a] hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Utility Actions: My Views, Layers, Lighting Sliders, Animation, Scale Grid, Reset, Export PNG */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setActiveDrawer((prev) => (prev === 'bookmarks' ? 'none' : 'bookmarks'))
                }
                title="儲存目前攝影機位置與旋轉角度，並跨場景快速切換"
                className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                  activeDrawer === 'bookmarks' || activeBookmarkId !== null
                    ? 'border-[#00e8ff]/55 bg-[#16274a] text-[#e6fbff]'
                    : 'border-white/12 bg-[#131933] text-[#c0cbe9] hover:border-white/25 hover:text-white'
                }`}
                aria-expanded={activeDrawer === 'bookmarks'}
                aria-controls="drawer-bookmarks"
              >
                <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  我的視角{savedViews.length > 0 ? ` (${savedViews.length})` : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setActiveDrawer((prev) => (prev === 'layers' ? 'none' : 'layers'))
                }
                title="切換模型圖層拆解面板"
                className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                  activeDrawer === 'layers'
                    ? 'border-[#00e8ff]/55 bg-[#16274a] text-white'
                    : 'border-white/12 bg-[#131933] text-[#c0cbe9] hover:border-white/25 hover:text-white'
                }`}
                aria-expanded={activeDrawer === 'layers'}
                aria-controls="drawer-layers"
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>圖層拆解</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setActiveDrawer((prev) => (prev === 'lighting' ? 'none' : 'lighting'))
                }
                title="調整環境光、局部主光、霓虹發光與動態閃爍強度"
                className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                  activeDrawer === 'lighting' || isLightingModified
                    ? 'border-[#00e8ff]/55 bg-[#16274a] text-[#e6fbff]'
                    : 'border-white/12 bg-[#131933] text-[#c0cbe9] hover:border-white/25 hover:text-white'
                }`}
                aria-expanded={activeDrawer === 'lighting'}
                aria-controls="drawer-lighting"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>光影強度</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (isCustomizableSceneId(activeScene)) {
                    setSelectedCustomScene(activeScene);
                  }
                  setActiveDrawer((prev) => (prev === 'customizer' ? 'none' : 'customizer'));
                }}
                title="開啟場景定製工坊：於 3 個專屬場景中實時定製 3 項 3D 物件與氛圍"
                className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                  activeDrawer === 'customizer' || isAnyCustomModified
                    ? 'border-[#ff2a9d]/65 bg-[#2a153a] text-[#ffe8f6]'
                    : 'border-white/12 bg-[#131933] text-[#c0cbe9] hover:border-white/25 hover:text-white'
                }`}
                aria-expanded={activeDrawer === 'customizer'}
                aria-controls="drawer-customizer"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>場景定製</span>
              </button>

              <button
                type="button"
                onClick={onToggleAnimation}
                title="播放或暫停場景人物與車輛動態 (Space)"
                className={`flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                  animationPlaying
                    ? 'border-[#00e8ff]/55 bg-[#14294d] text-[#7bf4ff]'
                    : 'border-white/12 bg-[#131933] text-[#c0cbe9] hover:border-white/25 hover:text-white'
                }`}
                aria-pressed={animationPlaying}
                aria-keyshortcuts="Space"
              >
                {animationPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>動態</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>已暫停</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onToggleLayer('scaleGrid')}
                title="切換 1 公尺地面網格與高度比例標尺"
                aria-pressed={layers.scaleGrid}
                aria-label="切換地面比例尺網格"
                className={`flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00e8ff] ${
                  layers.scaleGrid
                    ? 'border-[#00e8ff]/60 bg-[#14294d] text-[#7bf4ff]'
                    : 'border-white/12 bg-[#131933] text-[#c0cbe9] hover:border-white/25 hover:text-white'
                }`}
              >
                <Grid3x3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>比例尺</span>
              </button>

              <button
                type="button"
                onClick={onResetCamera}
                title="重置回預設主構圖視角 (R)"
                className="flex items-center justify-center rounded-md border border-white/12 bg-[#131933] p-1.5 text-[#c0cbe9] transition-colors hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-[#00e8ff]"
                aria-label="重置視角"
                aria-keyshortcuts="r"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onExportImage}
                title="下載目前視角的 PNG 建模參考圖"
                aria-label="匯出目前視角 PNG 參考圖"
                className="flex items-center gap-1.5 rounded-md border border-white/12 bg-[#131933] px-2.5 py-1.5 text-xs font-medium text-[#c0cbe9] transition-colors hover:border-white/25 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#00e8ff]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">匯出參考圖</span>
              </button>
            </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
});
