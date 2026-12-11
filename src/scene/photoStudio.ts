import { AtmospherePresetId, ATMOSPHERE_PRESETS } from './atmospherePresets';
import { RenderQuality, SCENE_CONFIGS, SceneId } from './types';

export type CompositionGuideId =
  | 'none'
  | 'thirds'
  | 'golden'
  | 'cinema239'
  | 'crosshair'
  | 'square11'
  | 'diagonal';

export type ColorFilterId =
  | 'none'
  | 'cyber_cyan'
  | 'wong_green'
  | 'hongkong_amber'
  | 'synth_vapor'
  | 'noir_film'
  | 'night_vision'
  | 'emerald_matrix';

export interface ColorFilterDef {
  id: ColorFilterId;
  label: string;
  cssFilter: string;
  swatch: string;
}

export const COMPOSITION_GUIDES: ReadonlyArray<{ id: CompositionGuideId; label: string }> = [
  { id: 'none', label: '無輔助線' },
  { id: 'thirds', label: '三分構圖' },
  { id: 'golden', label: '黃金比例' },
  { id: 'cinema239', label: '2.39:1 寬幕' },
  { id: 'crosshair', label: '水平準星' },
  { id: 'square11', label: '1:1 畫幅' },
  { id: 'diagonal', label: '對角線構圖' },
];

export const COLOR_FILTERS: readonly ColorFilterDef[] = [
  { id: 'none', label: '原色實景', cssFilter: 'none', swatch: '#94a3b8' },
  {
    id: 'cyber_cyan',
    label: '賽博冷青',
    cssFilter: 'contrast(1.1) saturate(1.22) hue-rotate(-8deg)',
    swatch: '#22d3ee',
  },
  {
    id: 'wong_green',
    label: '港風暖綠',
    cssFilter: 'contrast(1.12) saturate(1.15) sepia(0.18) hue-rotate(36deg)',
    swatch: '#34d399',
  },
  {
    id: 'hongkong_amber',
    label: '港夜琥珀',
    cssFilter: 'contrast(1.14) saturate(1.24) sepia(0.28) hue-rotate(-14deg)',
    swatch: '#f59e0b',
  },
  {
    id: 'synth_vapor',
    label: '蒸氣紫霓',
    cssFilter: 'contrast(1.15) saturate(1.32) hue-rotate(24deg)',
    swatch: '#c084fc',
  },
  {
    id: 'noir_film',
    label: '銀鹽黑白',
    cssFilter: 'grayscale(1) contrast(1.28) brightness(0.98)',
    swatch: '#e2e8f0',
  },
  {
    id: 'night_vision',
    label: '夜視儀綠',
    cssFilter: 'grayscale(1) sepia(1) hue-rotate(78deg) saturate(2.6) contrast(1.18)',
    swatch: '#4ade80',
  },
  {
    id: 'emerald_matrix',
    label: '矩陣翠綠',
    cssFilter: 'contrast(1.22) saturate(1.38) hue-rotate(64deg) brightness(0.95)',
    swatch: '#10b981',
  },
] as const;

const VALID_FILTER_IDS = new Set<string>(COLOR_FILTERS.map((f) => f.id));

export function getColorFilterCss(id: ColorFilterId): string {
  return COLOR_FILTERS.find((f) => f.id === id)?.cssFilter ?? 'none';
}

/**
 * Converts a Three.js vertical FOV (degrees) into an approximate 35mm full-frame focal length (mm).
 */
export function verticalFovToFocalLengthMm(fovDeg: number): number {
  const clamped = Number.isFinite(fovDeg) ? Math.max(15, Math.min(110, fovDeg)) : 48;
  const rad = (clamped * Math.PI) / 180;
  // 35mm full-frame sensor height = 24mm
  const mm = 24 / (2 * Math.tan(rad / 2));
  return Math.round(mm);
}

export interface DeepLinkState {
  sceneId?: SceneId;
  quality?: RenderQuality;
  atmosphere?: AtmospherePresetId;
  filter?: ColorFilterId;
  fov?: number;
  tod?: number;
}

const VALID_ATMO_IDS = new Set<string>(ATMOSPHERE_PRESETS.map((p) => p.id));

/**
 * Safely parses a URL hash like `#scene=street&quality=high&atmo=cyber_storm&filter=cyber_cyan&fov=38&tod=18.5`.
 */
export function parseUrlHashState(hash: string): DeepLinkState {
  if (!hash || typeof hash !== 'string') return {};
  const cleaned = hash.startsWith('#') ? hash.slice(1) : hash;
  const params = new URLSearchParams(cleaned);
  const result: DeepLinkState = {};

  const scene = params.get('scene');
  if (scene && Object.prototype.hasOwnProperty.call(SCENE_CONFIGS, scene)) {
    result.sceneId = scene as SceneId;
  }
  const quality = params.get('quality');
  if (quality === 'low' || quality === 'high') {
    result.quality = quality;
  }
  const atmo = params.get('atmo');
  if (atmo && VALID_ATMO_IDS.has(atmo)) {
    result.atmosphere = atmo as AtmospherePresetId;
  }
  const filter = params.get('filter');
  if (filter && VALID_FILTER_IDS.has(filter)) {
    result.filter = filter as ColorFilterId;
  }
  const fovRaw = params.get('fov');
  if (fovRaw !== null) {
    const parsedFov = Number(fovRaw);
    if (Number.isFinite(parsedFov) && parsedFov >= 24 && parsedFov <= 85) {
      result.fov = Math.round(parsedFov);
    }
  }
  const todRaw = params.get('tod');
  if (todRaw !== null) {
    const parsedTod = Number(todRaw);
    if (Number.isFinite(parsedTod) && parsedTod >= 0 && parsedTod < 24) {
      result.tod = Number(parsedTod.toFixed(1));
    }
  }
  return result;
}

export function buildUrlHashState(state: DeepLinkState): string {
  const params = new URLSearchParams();
  if (state.sceneId) params.set('scene', state.sceneId);
  if (state.quality) params.set('quality', state.quality);
  if (state.atmosphere) params.set('atmo', state.atmosphere);
  if (state.filter && state.filter !== 'none') params.set('filter', state.filter);
  if (typeof state.fov === 'number' && Number.isFinite(state.fov)) {
    params.set('fov', String(Math.round(Math.max(24, Math.min(85, state.fov)))));
  }
  if (typeof state.tod === 'number' && Number.isFinite(state.tod)) {
    const clampedTod = ((state.tod % 24) + 24) % 24;
    params.set('tod', clampedTod.toFixed(1));
  }
  const str = params.toString();
  return str ? `#${str}` : '';
}

/**
 * Composites a raw WebGL dataURL onto an offscreen 2D canvas with the active Photo Studio
 * color filter and optional 2.39:1 cinema letterbox or 1:1 square pillarbox bars so exported PNGs are WYSIWYG.
 */
export function compositePhotoScreenshot(
  rawDataUrl: string,
  filterId: ColorFilterId,
  guideId: CompositionGuideId,
): Promise<string> {
  const cssFilter = getColorFilterCss(filterId);
  const needsLetterbox = guideId === 'cinema239';
  const needsSquareMatte = guideId === 'square11';
  if (cssFilter === 'none' && !needsLetterbox && !needsSquareMatte) {
    return Promise.resolve(rawDataUrl);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        if (cssFilter !== 'none') {
          ctx.filter = cssFilter;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        ctx.filter = 'none';
        if (needsLetterbox) {
          const barH = Math.round(canvas.height * 0.11);
          ctx.fillStyle = '#03050d';
          ctx.fillRect(0, 0, canvas.width, barH);
          ctx.fillRect(0, canvas.height - barH, canvas.width, barH);
        } else if (needsSquareMatte && canvas.width > canvas.height) {
          const sideW = Math.round((canvas.width - canvas.height) * 0.5);
          ctx.fillStyle = '#03050d';
          ctx.fillRect(0, 0, sideW, canvas.height);
          ctx.fillRect(canvas.width - sideW, 0, sideW, canvas.height);
        }
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}
