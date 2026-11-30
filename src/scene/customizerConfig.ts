import { SceneId } from './types';

export type CustomizableSceneId = 'street' | 'konbini' | 'courtyard';

export type CustomSignStyle = 'cyber_wings' | 'prism_frame' | 'retro_vertical';
export type CustomAccentPalette =
  | 'magenta_cyan'
  | 'amber_gold'
  | 'ice_violet'
  | 'emerald_cyber';
export type CustomStreetKit = 'ramen_cart' | 'vending_bike' | 'lounge_planter';
export type CustomAtmosphereAddon = 'motes_mist' | 'rain_leaves' | 'steam_pennants';

export interface SceneCustomization {
  heroSignStyle: CustomSignStyle;
  accentPalette: CustomAccentPalette;
  streetKit: CustomStreetKit;
  atmosphereAddon: CustomAtmosphereAddon;
}

export type SceneCustomizationsMap = Record<CustomizableSceneId, SceneCustomization>;

export const CUSTOMIZABLE_SCENE_IDS: readonly CustomizableSceneId[] = [
  'courtyard',
  'street',
  'konbini',
] as const;

export function isCustomizableSceneId(id: SceneId): id is CustomizableSceneId {
  return id === 'street' || id === 'konbini' || id === 'courtyard';
}

export const DEFAULT_SCENE_CUSTOMIZATIONS: SceneCustomizationsMap = {
  courtyard: {
    heroSignStyle: 'prism_frame',
    accentPalette: 'magenta_cyan',
    streetKit: 'vending_bike',
    atmosphereAddon: 'motes_mist',
  },
  street: {
    heroSignStyle: 'cyber_wings',
    accentPalette: 'magenta_cyan',
    streetKit: 'ramen_cart',
    atmosphereAddon: 'steam_pennants',
  },
  konbini: {
    heroSignStyle: 'retro_vertical',
    accentPalette: 'ice_violet',
    streetKit: 'lounge_planter',
    atmosphereAddon: 'rain_leaves',
  },
};

export interface PaletteColorPair {
  id: CustomAccentPalette;
  label: string;
  primaryHex: number;
  secondaryHex: number;
  swatchPrimary: string;
  swatchSecondary: string;
}

export const CUSTOM_ACCENT_PALETTES: readonly PaletteColorPair[] = [
  {
    id: 'magenta_cyan',
    label: '洋紅電青',
    primaryHex: 0xff2a9d,
    secondaryHex: 0x00e8ff,
    swatchPrimary: '#ff2a9d',
    swatchSecondary: '#00e8ff',
  },
  {
    id: 'amber_gold',
    label: '琥珀暖金',
    primaryHex: 0xff9e2c,
    secondaryHex: 0xffe169,
    swatchPrimary: '#ff9e2c',
    swatchSecondary: '#ffe169',
  },
  {
    id: 'ice_violet',
    label: '冰藍紫電',
    primaryHex: 0x38bdf8,
    secondaryHex: 0xc084fc,
    swatchPrimary: '#38bdf8',
    swatchSecondary: '#c084fc',
  },
  {
    id: 'emerald_cyber',
    label: '翠綠賽博',
    primaryHex: 0x10f5a0,
    secondaryHex: 0x22d3ee,
    swatchPrimary: '#10f5a0',
    swatchSecondary: '#22d3ee',
  },
] as const;

export function getPaletteColors(palette: CustomAccentPalette): PaletteColorPair {
  return (
    CUSTOM_ACCENT_PALETTES.find((p) => p.id === palette) ?? CUSTOM_ACCENT_PALETTES[0]
  );
}

export const CUSTOM_SIGN_OPTIONS: ReadonlyArray<{
  id: CustomSignStyle;
  label: string;
  summary: string;
}> = [
  { id: 'cyber_wings', label: '賽博雙翼燈牌', summary: '斜翼霓虹燈條與核心稜框' },
  { id: 'prism_frame', label: '立體幾何燈箱', summary: '懸浮多面霓虹徽章外框' },
  { id: 'retro_vertical', label: '復古直式招牌', summary: '直立分段發光燈箱與鐵件支架' },
];

export const CUSTOM_STREET_KIT_OPTIONS: ReadonlyArray<{
  id: CustomStreetKit;
  label: string;
  summary: string;
}> = [
  { id: 'ramen_cart', label: '深夜餐車角', summary: '暖光攤車、燈籠串與立食凳' },
  { id: 'vending_bike', label: '販賣機單車角', summary: '背光飲料機、回收桶與通勤單車' },
  { id: 'lounge_planter', label: '植栽休憩角', summary: '發光導覽柱、木作花槽與矮柱燈' },
];

export const CUSTOM_ATMOSPHERE_OPTIONS: ReadonlyArray<{
  id: CustomAtmosphereAddon;
  label: string;
  summary: string;
}> = [
  { id: 'motes_mist', label: '霓虹浮塵薄霧', summary: '隨主色調變化的漂浮微光塵' },
  { id: 'rain_leaves', label: '夜雨落葉反光', summary: '局部細雨幕、反光水窪與飄葉' },
  { id: 'steam_pennants', label: '蒸氣管線掛旗', summary: '地面蒸氣格柵與空中暖光小掛旗' },
];

const STORAGE_KEY = 'neon-poly-scene-customizations-v1';

export function cloneDefaultCustomizations(): SceneCustomizationsMap {
  return {
    courtyard: { ...DEFAULT_SCENE_CUSTOMIZATIONS.courtyard },
    street: { ...DEFAULT_SCENE_CUSTOMIZATIONS.street },
    konbini: { ...DEFAULT_SCENE_CUSTOMIZATIONS.konbini },
  };
}

export function isCustomizationModified(
  sceneId: CustomizableSceneId,
  value: SceneCustomization,
): boolean {
  const def = DEFAULT_SCENE_CUSTOMIZATIONS[sceneId];
  return (
    value.heroSignStyle !== def.heroSignStyle ||
    value.accentPalette !== def.accentPalette ||
    value.streetKit !== def.streetKit ||
    value.atmosphereAddon !== def.atmosphereAddon
  );
}

const VALID_SIGNS = new Set<string>(['cyber_wings', 'prism_frame', 'retro_vertical']);
const VALID_PALETTES = new Set<string>([
  'magenta_cyan',
  'amber_gold',
  'ice_violet',
  'emerald_cyber',
]);
const VALID_KITS = new Set<string>(['ramen_cart', 'vending_bike', 'lounge_planter']);
const VALID_ATMO = new Set<string>(['motes_mist', 'rain_leaves', 'steam_pennants']);

export function sanitizeCustomization(
  sceneId: CustomizableSceneId,
  raw: unknown,
): SceneCustomization {
  const def = DEFAULT_SCENE_CUSTOMIZATIONS[sceneId];
  if (!raw || typeof raw !== 'object') return { ...def };
  const obj = raw as Record<string, unknown>;
  return {
    heroSignStyle: VALID_SIGNS.has(String(obj.heroSignStyle))
      ? (obj.heroSignStyle as CustomSignStyle)
      : def.heroSignStyle,
    accentPalette: VALID_PALETTES.has(String(obj.accentPalette))
      ? (obj.accentPalette as CustomAccentPalette)
      : def.accentPalette,
    streetKit: VALID_KITS.has(String(obj.streetKit))
      ? (obj.streetKit as CustomStreetKit)
      : def.streetKit,
    atmosphereAddon: VALID_ATMO.has(String(obj.atmosphereAddon))
      ? (obj.atmosphereAddon as CustomAtmosphereAddon)
      : def.atmosphereAddon,
  };
}

export function loadSceneCustomizations(): SceneCustomizationsMap {
  const base = cloneDefaultCustomizations();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return base;
    for (const id of CUSTOMIZABLE_SCENE_IDS) {
      base[id] = sanitizeCustomization(id, parsed[id]);
    }
    return base;
  } catch {
    return base;
  }
}

export function persistSceneCustomizations(map: SceneCustomizationsMap): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}
