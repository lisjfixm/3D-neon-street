import { QualityTier, RenderQuality, SceneId } from './types';

export type V2MaterialBucket =
  | 'archWall'
  | 'canopy'
  | 'windowLit'
  | 'windowDark'
  | 'post'
  | 'lampBulb'
  | 'foliage'
  | 'vehicle'
  | 'furniture'
  | 'other';

export type V2DetailCategory =
  | 'building'
  | 'canopy'
  | 'window'
  | 'post'
  | 'lampBulb'
  | 'foliage'
  | 'vehicle'
  | 'furniture'
  | 'none';

export interface V2CandidateDims {
  bucket: V2MaterialBucket;
  w: number;
  h: number;
  d: number;
  worldBottomY: number;
}

export interface BuildingDetailPlan {
  stories: number;
  hasPilasters: boolean;
  hasPlinth: boolean;
  hasRooftopMechanical: boolean;
  hasRooftopWaterTank: boolean;
  hasRooftopMast: boolean;
  hasRoofBillboard: boolean;
  hasFireEscape: boolean;
  hasDownspout: boolean;
  wallAcCount: number;
  hasRoofNeonTrim: boolean;
}

/**
 * Pure deterministic Dual-LOD visibility rule:
 * - 'both' (or undefined) meshes render in both Version 1 and Version 2.
 * - 'low' meshes render exclusively in Version 1 (Low-Poly Base).
 * - 'high' meshes render exclusively in Version 2 (Sculpted High-Poly Overhaul).
 */
export function resolveQualityVisibility(
  tier: QualityTier | undefined,
  activeQuality: RenderQuality,
): boolean {
  if (!tier || tier === 'both') return true;
  return tier === activeQuality;
}

export interface SceneV2MoodConfig {
  isIndoor: boolean;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  coolRimHex: number;
  coolRimIntensity: number;
  warmCrossHex: number;
  warmCrossIntensity: number;
  heroFillHex: number;
  heroFillIntensity: number;
  heroFillPos: [number, number, number];
  motePrimaryHex: number;
  moteSecondaryHex: number;
  moteCount: number;
  rainStreakCount: number;
  bloomMultiplier: number;
  bloomThreshold: number;
  exposure: number;
  envBoost: number;
  fogDensityScale: number;
  ledAccent: 'cyan' | 'warm' | 'magenta';
}

/**
 * Pure deterministic classifier mapping a captured static mesh candidate
 * to its Version 2 architectural/prop detail generator category.
 */
export function classifyV2Candidate(dims: V2CandidateDims): V2DetailCategory {
  const { bucket, w, h, d, worldBottomY } = dims;
  const maxDim = Math.max(w, h, d);
  const minHoriz = Math.min(w, d);
  const maxHoriz = Math.max(w, d);

  if (
    bucket === 'archWall' &&
    h >= 2.1 &&
    w >= 1.4 &&
    d >= 1.4 &&
    w <= 30 &&
    d <= 30 &&
    h <= 32
  ) {
    return 'building';
  }

  if (
    bucket === 'canopy' &&
    h >= 0.07 &&
    h <= 0.85 &&
    w >= 1.6 &&
    d >= 1.2 &&
    worldBottomY >= 1.55 &&
    w * d <= 185
  ) {
    return 'canopy';
  }

  if (
    (bucket === 'windowLit' || bucket === 'windowDark') &&
    h >= 0.38 &&
    h <= 4.0 &&
    minHoriz <= 0.48 &&
    maxHoriz >= 0.44 &&
    maxHoriz <= 8.0
  ) {
    return 'window';
  }

  if (
    bucket === 'post' &&
    h >= 1.5 &&
    w <= 0.78 &&
    d <= 0.78 &&
    w >= 0.06 &&
    d >= 0.06
  ) {
    return 'post';
  }

  if (
    bucket === 'lampBulb' &&
    worldBottomY >= 3.0 &&
    worldBottomY <= 6.8 &&
    h >= 0.06 &&
    h <= 0.36 &&
    maxHoriz >= 0.26 &&
    maxHoriz <= 0.74 &&
    minHoriz >= 0.16 &&
    minHoriz <= 0.62 &&
    maxHoriz >= h * 1.4
  ) {
    return 'lampBulb';
  }

  if (bucket === 'foliage' && maxDim >= 0.42 && maxDim <= 6.2) {
    return 'foliage';
  }

  if (bucket === 'vehicle' && maxHoriz >= 1.45 && h >= 0.42 && h <= 2.6) {
    return 'vehicle';
  }

  if (
    bucket === 'furniture' &&
    h >= 0.32 &&
    h <= 4.4 &&
    w >= 0.42 &&
    d >= 0.32 &&
    maxHoriz <= 6.8
  ) {
    return 'furniture';
  }

  return 'none';
}

/**
 * Computes which rich architectural sub-assemblies a building block receives in Version 2
 * based on its physical dimensions and whether the scene is indoor or outdoor.
 */
export function computeBuildingDetailPlan(
  w: number,
  h: number,
  d: number,
  worldBottomY: number,
  isIndoor: boolean,
  randVal: number,
): BuildingDetailPlan {
  const stories = Math.min(5, Math.max(1, Math.floor(h / 3.4)));
  const hasPilasters = w >= 2.0 && d >= 2.0 && h >= 2.6;
  const hasPlinth = worldBottomY <= 0.5 && worldBottomY >= -0.9;
  const hasRooftopMechanical = !isIndoor && w >= 3.2 && d >= 2.6 && h >= 3.8;
  const hasRooftopWaterTank = !isIndoor && w >= 4.4 && d >= 3.6 && h >= 6.4 && randVal > 0.52;
  const hasRooftopMast = !isIndoor && h >= 6.8 && w >= 3.0 && randVal > 0.36;
  const hasRoofBillboard = !isIndoor && h >= 7.2 && Math.max(w, d) >= 5.2 && randVal > 0.58;
  const hasFireEscape = !isIndoor && h >= 7.4 && Math.max(w, d) >= 4.6 && randVal > 0.44;
  const hasDownspout = !isIndoor && h >= 3.6 && Math.min(w, d) >= 2.0;
  const wallAcCount =
    !isIndoor && h >= 4.2 && Math.max(w, d) >= 3.4
      ? Math.min(3, Math.max(1, Math.floor(h / 4.2)))
      : 0;
  const hasRoofNeonTrim = !isIndoor && h >= 3.4 && Math.max(w, d) >= 3.8 && randVal > 0.42;

  return {
    stories,
    hasPilasters,
    hasPlinth,
    hasRooftopMechanical,
    hasRooftopWaterTank,
    hasRooftopMast,
    hasRoofBillboard,
    hasFireEscape,
    hasDownspout,
    wallAcCount,
    hasRoofNeonTrim,
  };
}

/**
 * Returns scene-tailored cinematic dual-tone rim/bounce lighting, bokeh mote palette,
 * and post-processing calibration for Version 2 across all 18 scenes.
 */
export function getSceneV2MoodConfig(sceneId: SceneId): SceneV2MoodConfig {
  if (
    sceneId === 'z30' ||
    sceneId === 'z32' ||
    sceneId === 'z35' ||
    sceneId === 'z38' ||
    sceneId === 'z40' ||
    sceneId === 'z43'
  ) {
    const isWarmArchive = sceneId === 'z35';
    const isGreenishLab = sceneId === 'z40';
    return {
      isIndoor: true,
      hemiSkyHex: isWarmArchive ? 0x4b4336 : isGreenishLab ? 0x3b493d : 0x3b4446,
      hemiGroundHex: 0x151817,
      hemiIntensity: 0.14,
      coolRimHex: isWarmArchive ? 0xc2a178 : isGreenishLab ? 0xa3bca4 : 0x99aeb4,
      coolRimIntensity: 0.16,
      warmCrossHex: isWarmArchive ? 0xb58d5e : 0x7b857e,
      warmCrossIntensity: 0.12,
      heroFillHex: isWarmArchive ? 0xd9a86c : isGreenishLab ? 0xaec6ae : 0xaabac0,
      heroFillIntensity: 0.35,
      heroFillPos: [0, 2.2, 0],
      motePrimaryHex: isWarmArchive ? 0xc9b08e : isGreenishLab ? 0xa9bda7 : 0xaab4b2,
      moteSecondaryHex: 0x747e7a,
      moteCount: 105,
      rainStreakCount: 0,
      bloomMultiplier: 0.72,
      bloomThreshold: 0.91,
      exposure: 0.94,
      envBoost: 0.38,
      fogDensityScale: 1.04,
      ledAccent: 'warm',
    };
  }

  const isIndoor = sceneId === 'garage' || sceneId === 'library';

  if (isIndoor) {
    const isLibrary = sceneId === 'library';
    return {
      isIndoor: true,
      hemiSkyHex: isLibrary ? 0x6f8cc8 : 0x5c7eb8,
      hemiGroundHex: isLibrary ? 0x4b3222 : 0x262f44,
      hemiIntensity: 0.2,
      coolRimHex: isLibrary ? 0x8cb8ff : 0x56d8ff,
      coolRimIntensity: 0.48,
      warmCrossHex: isLibrary ? 0xffb35c : 0xff62a8,
      warmCrossIntensity: 0.34,
      heroFillHex: isLibrary ? 0xffc878 : 0x38e4ff,
      heroFillIntensity: 1.5,
      heroFillPos: [0, 5.2, 2.2],
      motePrimaryHex: isLibrary ? 0xffd27a : 0x4ae8ff,
      moteSecondaryHex: isLibrary ? 0x89c4ff : 0xff52b2,
      moteCount: 110,
      rainStreakCount: 0,
      bloomMultiplier: 1.26,
      bloomThreshold: 0.76,
      exposure: 1.04,
      envBoost: 1.56,
      fogDensityScale: 0.92,
      ledAccent: isLibrary ? 'warm' : 'cyan',
    };
  }

  const warmRetroScenes: SceneId[] = ['rooftop', 'village', 'cinema', 'market', 'riverside'];
  const coastalCyanScenes: SceneId[] = ['canal', 'dock', 'boardwalk', 'konbini', 'station', 'terminal'];

  if (warmRetroScenes.includes(sceneId)) {
    return {
      isIndoor: false,
      hemiSkyHex: 0x5c79c9,
      hemiGroundHex: 0x4f3024,
      hemiIntensity: 0.22,
      coolRimHex: 0x7cb8ff,
      coolRimIntensity: 0.62,
      warmCrossHex: 0xffa654,
      warmCrossIntensity: 0.44,
      heroFillHex: 0xffb860,
      heroFillIntensity: 1.75,
      heroFillPos: [1.5, 6.2, 3.2],
      motePrimaryHex: 0xffcf70,
      moteSecondaryHex: 0x54e5ff,
      moteCount: 150,
      rainStreakCount: 680,
      bloomMultiplier: 1.34,
      bloomThreshold: 0.75,
      exposure: 1.06,
      envBoost: 1.68,
      fogDensityScale: 1.06,
      ledAccent: 'warm',
    };
  }

  if (coastalCyanScenes.includes(sceneId)) {
    return {
      isIndoor: false,
      hemiSkyHex: 0x4f78c4,
      hemiGroundHex: 0x25384c,
      hemiIntensity: 0.21,
      coolRimHex: 0x52dcff,
      coolRimIntensity: 0.68,
      warmCrossHex: 0xff5ca8,
      warmCrossIntensity: 0.4,
      heroFillHex: 0x3ce6ff,
      heroFillIntensity: 1.7,
      heroFillPos: [-1.5, 6.0, 3.5],
      motePrimaryHex: 0x4cf0ff,
      moteSecondaryHex: 0xff62b6,
      moteCount: 155,
      rainStreakCount: 820,
      bloomMultiplier: 1.38,
      bloomThreshold: 0.74,
      exposure: 1.06,
      envBoost: 1.74,
      fogDensityScale: 1.08,
      ledAccent: 'cyan',
    };
  }

  // Cyber-neon hero scenes (street, courtyard, skybar, gasstation, overpass)
  return {
    isIndoor: false,
    hemiSkyHex: 0x5e76cc,
    hemiGroundHex: 0x42243b,
    hemiIntensity: 0.21,
    coolRimHex: 0x6cd2ff,
    coolRimIntensity: 0.7,
    warmCrossHex: 0xff4fa8,
    warmCrossIntensity: 0.46,
    heroFillHex: 0xff5cb4,
    heroFillIntensity: 1.75,
    heroFillPos: [0.8, 6.4, 3.6],
    motePrimaryHex: 0xff5eb8,
    moteSecondaryHex: 0x44eeff,
    moteCount: 165,
    rainStreakCount: 860,
    bloomMultiplier: 1.4,
    bloomThreshold: 0.73,
    exposure: 1.07,
    envBoost: 1.72,
    fogDensityScale: 1.08,
    ledAccent: 'magenta',
  };
}
