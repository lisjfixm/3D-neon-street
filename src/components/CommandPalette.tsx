import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Aperture,
  Box,
  Building2,
  Clapperboard,
  Compass,
  Eye,
  Film,
  Search,
  ShieldAlert,
  Shuffle,
  Sparkles,
  Star,
  Timer,
  X,
} from 'lucide-react';
import { SCENE_CONFIGS, SceneId } from '../scene/types';
import { isHorrorInteriorSceneId } from '../scene/horrorSpecs';
import { getLandmarksForScene } from '../scene/explorationData';

interface CommandPaletteProps {
  open: boolean;
  activeSceneId: SceneId;
  discoveredLandmarkIds: readonly string[];
  visitedSceneIds: readonly SceneId[];
  favoriteSceneIds: readonly SceneId[];
  onClose: () => void;
  onSelectScene: (sceneId: SceneId) => void;
  onToggleFavoriteScene: (sceneId: SceneId) => void;
  onToggleTour: () => void;
  onToggleInspect: () => void;
  onToggleExplore: () => void;
  onCycleQuality: () => void;
  onOpenModelGallery: () => void;
  onOpenPhotoStudio: () => void;
  onOpenDirector: () => void;
  onStartSpeedScout: () => void;
  onRandomScene: () => void;
}

type SeriesFilter = 'all' | 'neon' | 'horror' | 'favorites';

const ALL_SCENE_IDS = Object.keys(SCENE_CONFIGS) as SceneId[];

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  activeSceneId,
  discoveredLandmarkIds,
  visitedSceneIds,
  favoriteSceneIds,
  onClose,
  onSelectScene,
  onToggleFavoriteScene,
  onToggleTour,
  onToggleInspect,
  onToggleExplore,
  onCycleQuality,
  onOpenModelGallery,
  onOpenPhotoStudio,
  onOpenDirector,
  onStartSpeedScout,
  onRandomScene,
}) => {
  const [query, setQuery] = useState('');
  const [series, setSeries] = useState<SeriesFilter>('all');
  const [highlightIndex, setHighlightIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setHighlightIndex(0);
      const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  const discoveredSet = useMemo(() => new Set(discoveredLandmarkIds), [discoveredLandmarkIds]);
  const visitedSet = useMemo(() => new Set(visitedSceneIds), [visitedSceneIds]);
  const favoriteSet = useMemo(() => new Set(favoriteSceneIds), [favoriteSceneIds]);

  const filteredScenes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_SCENE_IDS.filter((id) => {
      const isHorror = isHorrorInteriorSceneId(id);
      if (series === 'neon' && isHorror) return false;
      if (series === 'horror' && !isHorror) return false;
      if (series === 'favorites' && !favoriteSet.has(id)) return false;
      if (!q) return true;
      const cfg = SCENE_CONFIGS[id];
      return (
        id.toLowerCase().includes(q) ||
        cfg.shortLabel.toLowerCase().includes(q) ||
        cfg.title.toLowerCase().includes(q)
      );
    });
  }, [query, series, favoriteSet]);

  useEffect(() => {
    setHighlightIndex(0);
  }, [query, series]);

  // Bug 1.7 fix: auto-scroll highlighted item into view
  useEffect(() => {
    itemRefs.current[highlightIndex]?.scrollIntoView({ block: 'nearest' });
  }, [highlightIndex]);

  if (!open) return null;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-start justify-center bg-[#040714]/70 px-4 pt-14 backdrop-blur-md sm:pt-20"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="場景與功能指令面板"
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-[#090d20]/95 shadow-[0_24px_80px_rgba(0,0,0,0.72)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search header */}
        <div className="flex items-center gap-2.5 border-b border-white/10 px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-cyan-300" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown' && filteredScenes.length > 0) {
                e.preventDefault();
                setHighlightIndex((prev) => (prev + 1) % filteredScenes.length);
              } else if (e.key === 'ArrowUp' && filteredScenes.length > 0) {
                e.preventDefault();
                setHighlightIndex(
                  (prev) => (prev - 1 + filteredScenes.length) % filteredScenes.length,
                );
              } else if (e.key === 'Enter' && filteredScenes.length > 0) {
                e.preventDefault();
                const target = filteredScenes[highlightIndex] ?? filteredScenes[0];
                onSelectScene(target);
                onClose();
              }
            }}
            placeholder="搜尋 24 個 3D 場景（輸入名稱或代號如 street、rooftop、z38）..."
            className="w-full bg-transparent text-sm text-white placeholder-slate-400 outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/15 hover:text-white"
            aria-label="關閉指令面板"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Series tabs + Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.02] px-4 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: '全部 24' },
                { id: 'neon', label: '霓虹街景 18' },
                { id: 'horror', label: '廢棄機構 6' },
                { id: 'favorites', label: `收藏 ${favoriteSceneIds.length}` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSeries(tab.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  series === tab.id
                    ? 'bg-cyan-400/20 text-cyan-200 ring-1 ring-cyan-400/40'
                    : 'text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onOpenModelGallery();
                onClose();
              }}
              className="flex items-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-400/12 px-2 py-1 text-[11px] text-cyan-100 transition hover:bg-cyan-400/25"
            >
              <Box className="h-3 w-3 text-cyan-300" />
              50 款模型庫
            </button>
            <button
              type="button"
              onClick={() => {
                onRandomScene();
                onClose();
              }}
              className="flex items-center gap-1 rounded-lg border border-fuchsia-400/30 bg-fuchsia-400/12 px-2 py-1 text-[11px] text-fuchsia-100 transition hover:bg-fuchsia-400/25"
            >
              <Shuffle className="h-3 w-3 text-fuchsia-300" />
              驚喜探索 (X)
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenDirector();
                onClose();
              }}
              className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-200 transition hover:bg-white/15"
            >
              <Clapperboard className="h-3 w-3 text-amber-300" />
              導演運鏡
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenPhotoStudio();
                onClose();
              }}
              className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-200 transition hover:bg-white/15"
            >
              <Aperture className="h-3 w-3 text-sky-300" />
              攝影工坊
            </button>
            <button
              type="button"
              onClick={() => {
                onStartSpeedScout();
                onClose();
              }}
              className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-200 transition hover:bg-white/15"
            >
              <Timer className="h-3 w-3 text-emerald-300" />
              限時勘景
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleTour();
                onClose();
              }}
              className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-200 transition hover:bg-white/15"
            >
              <Film className="h-3 w-3 text-cyan-300" />
              自動巡覽
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleInspect();
                onClose();
              }}
              className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-200 transition hover:bg-white/15"
            >
              <Eye className="h-3 w-3 text-fuchsia-300" />
              物件檢視
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleExplore();
                onClose();
              }}
              className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-200 transition hover:bg-white/15"
            >
              <Compass className="h-3 w-3 text-emerald-300" />
              地標探索
            </button>
            <button
              type="button"
              onClick={() => {
                onCycleQuality();
                onClose();
              }}
              className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-200 transition hover:bg-white/15"
            >
              <Sparkles className="h-3 w-3 text-amber-300" />
              切換高模
            </button>
          </div>
        </div>

        {/* Scene Grid */}
        <div className="max-h-[55vh] overflow-y-auto p-3">
          {filteredScenes.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              {series === 'favorites'
                ? '尚未收藏任何場景，點擊場景右側星號即可加入收藏。'
                : `找不到符合「${query}」的場景，請嘗試其他關鍵字。`}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {filteredScenes.map((id, idx) => {
                const cfg = SCENE_CONFIGS[id];
                const isActive = id === activeSceneId;
                const isHighlighted = idx === highlightIndex;
                const isHorror = isHorrorInteriorSceneId(id);
                const sceneLms = getLandmarksForScene(id);
                const foundCount = sceneLms.filter((lm) => discoveredSet.has(lm.id)).length;
                const visited = visitedSet.has(id);
                const isFav = favoriteSet.has(id);

                return (
                  <div
                    key={id}
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
                    onMouseEnter={() => setHighlightIndex(idx)}
                    className={`group flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 transition ${
                      isActive
                        ? 'border-cyan-400/50 bg-cyan-400/15 text-white'
                        : isHighlighted
                          ? 'border-white/25 bg-white/[0.1] text-white'
                          : 'border-white/5 bg-white/[0.03] text-slate-200 hover:border-white/15 hover:bg-white/[0.08]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectScene(id);
                        onClose();
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10"
                        style={{ backgroundColor: `${cfg.accentHex}22`, color: cfg.accentHex }}
                      >
                        {isHorror ? (
                          <ShieldAlert className="h-3.5 w-3.5" />
                        ) : (
                          <Building2 className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold">{cfg.shortLabel}</div>
                        <div className="truncate text-[10px] text-slate-400">{cfg.title}</div>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <div className="flex items-center gap-1" title={`地標進度 ${foundCount}/${sceneLms.length}`}>
                        {sceneLms.map((lm) => (
                          <span
                            key={lm.id}
                            className={`h-1.5 w-1.5 rounded-full ${
                              discoveredSet.has(lm.id) ? 'bg-emerald-400' : 'bg-white/15'
                            }`}
                          />
                        ))}
                      </div>
                      {visited && (
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-slate-300">
                          已訪
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleFavoriteScene(id)}
                        className={`flex h-6 w-6 items-center justify-center rounded-md transition ${
                          isFav
                            ? 'text-amber-300 hover:bg-amber-400/15'
                            : 'text-slate-500 hover:bg-white/10 hover:text-amber-200'
                        }`}
                        aria-label={isFav ? '取消收藏此場景' : '收藏此場景'}
                        title={isFav ? '取消收藏' : '加入收藏'}
                      >
                        <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-300' : ''}`} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer hint */}
        <div className="flex items-center justify-between border-t border-white/10 bg-white/[0.02] px-4 py-2 text-[10px] text-slate-400">
          <span>方向鍵選擇 · Enter 立即前往 · Esc 關閉</span>
          <span>支援 B 模型庫 · D 導演運鏡 · C 晝夜時段</span>
        </div>
      </div>
    </div>
  );
};
