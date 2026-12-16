import { LightingSettings } from './types';

export type AtmospherePresetId =
  | 'classic_neon'
  | 'cyber_storm'
  | 'cold_mist'
  | 'golden_dusk'
  | 'blackout_alert'
  | 'studio_bright';

export interface AtmospherePreset {
  id: AtmospherePresetId;
  label: string;
  summary: string;
  swatchHex: string;
  settings: LightingSettings;
}

export const ATMOSPHERE_PRESETS: readonly AtmospherePreset[] = [
  {
    id: 'classic_neon',
    label: '經典霓虹夜',
    summary: '平衡主光、霓虹泛光與柔和微閃爍',
    swatchHex: '#ff2a9d',
    settings: {
      ambientIntensity: 1.0,
      keyLightIntensity: 1.0,
      neonGlowIntensity: 1.0,
      flickerIntensity: 0.3,
      fogScale: 1.0,
      exposureScale: 1.0,
      rainIntensity: 0.2,
    },
  },
  {
    id: 'cyber_storm',
    label: '暴雨賽博',
    summary: '強化霓虹倒影、濃雨幕與高對比閃爍',
    swatchHex: '#00e8ff',
    settings: {
      ambientIntensity: 0.75,
      keyLightIntensity: 0.9,
      neonGlowIntensity: 1.45,
      flickerIntensity: 0.65,
      fogScale: 1.35,
      exposureScale: 1.05,
      rainIntensity: 0.95,
    },
  },
  {
    id: 'cold_mist',
    label: '迷霧寒夜',
    summary: '深濃大氣薄霧、微弱主光與低頻泛光',
    swatchHex: '#60a5fa',
    settings: {
      ambientIntensity: 0.85,
      keyLightIntensity: 0.7,
      neonGlowIntensity: 0.95,
      flickerIntensity: 0.2,
      fogScale: 1.85,
      exposureScale: 0.95,
      rainIntensity: 0.35,
    },
  },
  {
    id: 'golden_dusk',
    label: '黃金黃昏',
    summary: '高環境補光、柔和低霧與溫暖曝光',
    swatchHex: '#f59e0b',
    settings: {
      ambientIntensity: 1.55,
      keyLightIntensity: 1.35,
      neonGlowIntensity: 0.8,
      flickerIntensity: 0.1,
      fogScale: 0.65,
      exposureScale: 1.18,
      rainIntensity: 0.0,
    },
  },
  {
    id: 'blackout_alert',
    label: '斷電警戒',
    summary: '極低環境光、不穩閃爍與高張力陰影',
    swatchHex: '#ef4444',
    settings: {
      ambientIntensity: 0.35,
      keyLightIntensity: 0.55,
      neonGlowIntensity: 1.25,
      flickerIntensity: 0.95,
      fogScale: 1.4,
      exposureScale: 0.88,
      rainIntensity: 0.5,
    },
  },
  {
    id: 'studio_bright',
    label: '棚拍檢視',
    summary: '高亮度低霧零雨，便於檢視 3D 模型細節',
    swatchHex: '#e2e8f0',
    settings: {
      ambientIntensity: 1.85,
      keyLightIntensity: 1.45,
      neonGlowIntensity: 0.75,
      flickerIntensity: 0.0,
      fogScale: 0.3,
      exposureScale: 1.25,
      rainIntensity: 0.0,
    },
  },
] as const;

export function getAtmospherePreset(id: AtmospherePresetId): AtmospherePreset {
  return ATMOSPHERE_PRESETS.find((p) => p.id === id) ?? ATMOSPHERE_PRESETS[0];
}

export function formatMeshDimensions(w: number, h: number, d: number): string {
  const f = (n: number) => (Number.isFinite(n) ? Math.max(0, n).toFixed(2) : '0.00');
  return `${f(w)} × ${f(h)} × ${f(d)} m`;
}

export function formatTriangleCount(triangles: number): string {
  if (!Number.isFinite(triangles) || triangles <= 0) return '0';
  const rounded = Math.round(triangles);
  if (rounded >= 10000) return `${(Math.round(rounded / 100) / 10).toFixed(1)}k`;
  return rounded.toLocaleString('en-US');
}
