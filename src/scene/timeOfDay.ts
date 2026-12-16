import { LightingSettings } from './types';

export interface TimeOfDayKeyframe {
  hour: number;
  label: string;
  swatchHex: string;
  ambientIntensity: number;
  keyLightIntensity: number;
  neonGlowIntensity: number;
  fogScale: number;
  exposureScale: number;
}

export const TIME_OF_DAY_PRESETS: readonly TimeOfDayKeyframe[] = [
  {
    hour: 0,
    label: '深夜霓虹',
    swatchHex: '#38bdf8',
    ambientIntensity: 0.92,
    keyLightIntensity: 0.95,
    neonGlowIntensity: 1.38,
    fogScale: 1.08,
    exposureScale: 1.0,
  },
  {
    hour: 5.5,
    label: '微光藍調',
    swatchHex: '#6366f1',
    ambientIntensity: 1.12,
    keyLightIntensity: 1.15,
    neonGlowIntensity: 1.18,
    fogScale: 1.25,
    exposureScale: 1.06,
  },
  {
    hour: 7.5,
    label: '黃金黎明',
    swatchHex: '#f59e0b',
    ambientIntensity: 1.38,
    keyLightIntensity: 1.52,
    neonGlowIntensity: 0.72,
    fogScale: 0.85,
    exposureScale: 1.14,
  },
  {
    hour: 12.5,
    label: '陰雲正午',
    swatchHex: '#cbd5e1',
    ambientIntensity: 1.65,
    keyLightIntensity: 1.72,
    neonGlowIntensity: 0.55,
    fogScale: 0.65,
    exposureScale: 1.18,
  },
  {
    hour: 18.5,
    label: '暮色黃昏',
    swatchHex: '#fb7185',
    ambientIntensity: 1.18,
    keyLightIntensity: 1.32,
    neonGlowIntensity: 1.08,
    fogScale: 1.15,
    exposureScale: 1.08,
  },
  {
    hour: 21.5,
    label: '霓虹初上',
    swatchHex: '#e879f9',
    ambientIntensity: 0.98,
    keyLightIntensity: 1.02,
    neonGlowIntensity: 1.3,
    fogScale: 1.05,
    exposureScale: 1.02,
  },
] as const;

export function normalizeHour(hour: number): number {
  if (!Number.isFinite(hour)) return 0;
  return ((hour % 24) + 24) % 24;
}

export function formatTimeOfDay(hour: number): string {
  const h = normalizeHour(hour);
  const wholeHours = Math.floor(h);
  const mins = Math.floor((h - wholeHours) * 60);
  return `${String(wholeHours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function getTimeOfDayLabel(hour: number): string {
  const h = normalizeHour(hour);
  if (h < 4.5 || h >= 22.5) return '深夜霓虹';
  if (h < 6.5) return '微光藍調';
  if (h < 9.5) return '黃金黎明';
  if (h < 16.5) return '陰雲正午';
  if (h < 19.8) return '暮色黃昏';
  return '霓虹初上';
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Smoothly interpolates LightingSettings across a 24-hour cycle, preserving the user's
 * current flickerIntensity and rainIntensity sliders.
 */
export function evaluateTimeOfDayLighting(
  hour: number,
  base: LightingSettings,
): LightingSettings {
  const h = normalizeHour(hour);
  const frames = TIME_OF_DAY_PRESETS;

  let prev = frames[frames.length - 1];
  let next = frames[0];
  let span = 24 - prev.hour + next.hour;
  let offset = h >= prev.hour ? h - prev.hour : h + (24 - prev.hour);

  for (let i = 0; i < frames.length; i++) {
    const a = frames[i];
    const b = frames[(i + 1) % frames.length];
    const bHour = b.hour <= a.hour ? b.hour + 24 : b.hour;
    const testH = h < a.hour && bHour > 24 ? h + 24 : h;
    if (testH >= a.hour && testH <= bHour) {
      prev = a;
      next = b;
      span = Math.max(0.01, bHour - a.hour);
      offset = testH - a.hour;
      break;
    }
  }

  const t = Math.max(0, Math.min(1, offset / span));
  // Smoothstep easing for gentle twilight transitions
  const s = t * t * (3 - 2 * t);

  return {
    ...base,
    ambientIntensity: Number(lerp(prev.ambientIntensity, next.ambientIntensity, s).toFixed(2)),
    keyLightIntensity: Number(lerp(prev.keyLightIntensity, next.keyLightIntensity, s).toFixed(2)),
    neonGlowIntensity: Number(lerp(prev.neonGlowIntensity, next.neonGlowIntensity, s).toFixed(2)),
    fogScale: Number(lerp(prev.fogScale, next.fogScale, s).toFixed(2)),
    exposureScale: Number(lerp(prev.exposureScale, next.exposureScale, s).toFixed(2)),
  };
}
