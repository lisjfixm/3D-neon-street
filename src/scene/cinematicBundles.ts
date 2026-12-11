import { AtmospherePresetId } from './atmospherePresets';
import { ColorFilterId, CompositionGuideId } from './photoStudio';

export interface CinematicMoodBundle {
  id: string;
  label: string;
  summary: string;
  swatchHex: string;
  timeOfDayHour: number;
  atmosphereId: AtmospherePresetId;
  filterId: ColorFilterId;
  guideId: CompositionGuideId;
  fov: number;
}

/**
 * 4 curated 1-click Cinematic Mood Packages combining Time-of-Day, Atmosphere,
 * Film Color Filter, Composition Guide & Lens FOV.
 */
export const CINEMATIC_MOOD_BUNDLES: readonly CinematicMoodBundle[] = [
  {
    id: 'wong_rain_night',
    label: '王家衛雨夜',
    summary: '深夜霓虹 + 暴雨賽博 + 港風暖綠 + 2.39:1 電影寬幕 + 38° 焦距',
    swatchHex: '#34d399',
    timeOfDayHour: 23.0,
    atmosphereId: 'cyber_storm',
    filterId: 'wong_green',
    guideId: 'cinema239',
    fov: 38,
  },
  {
    id: 'blade_2049',
    label: '銀翼迷霧',
    summary: '暮色黃昏 + 黃金黃昏 + 港夜琥珀 + 三分構圖 + 54° 廣角',
    swatchHex: '#f59e0b',
    timeOfDayHour: 18.5,
    atmosphereId: 'golden_dusk',
    filterId: 'hongkong_amber',
    guideId: 'thirds',
    fov: 54,
  },
  {
    id: 'cyber_dawn',
    label: '賽博清晨',
    summary: '微光藍調 + 經典霓虹 + 蒸氣紫霓 + 黃金比例 + 45° 標準',
    swatchHex: '#c084fc',
    timeOfDayHour: 5.5,
    atmosphereId: 'classic_neon',
    filterId: 'synth_vapor',
    guideId: 'golden',
    fov: 45,
  },
  {
    id: 'noir_archive',
    label: '銀鹽紀實',
    summary: '霓虹初上 + 迷霧寒夜 + 銀鹽黑白 + 1:1 方形畫幅 + 42°',
    swatchHex: '#e2e8f0',
    timeOfDayHour: 21.5,
    atmosphereId: 'cold_mist',
    filterId: 'noir_film',
    guideId: 'square11',
    fov: 42,
  },
  {
    id: 'cyber_tokyo_rain',
    label: '東京雨夜藍調',
    summary: '深夜霓虹 + 暴雨賽博 + 賽博冷青 + 對角線構圖 + 35° 廣角',
    swatchHex: '#38bdf8',
    timeOfDayHour: 22.5,
    atmosphereId: 'cyber_storm',
    filterId: 'cyber_cyan',
    guideId: 'diagonal',
    fov: 35,
  },
  {
    id: 'ghost_neon_lab',
    label: '廢棄冷霧實驗室',
    summary: '凌晨低光 + 迷霧寒夜 + 矩陣翠綠 + 水平準星 + 40° 鏡頭',
    swatchHex: '#10b981',
    timeOfDayHour: 2.5,
    atmosphereId: 'cold_mist',
    filterId: 'emerald_matrix',
    guideId: 'crosshair',
    fov: 40,
  },
] as const;

export function getCinematicMoodBundle(id: string): CinematicMoodBundle | undefined {
  return CINEMATIC_MOOD_BUNDLES.find((b) => b.id === id);
}
