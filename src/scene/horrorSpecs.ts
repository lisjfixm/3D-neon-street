import { SceneId } from './types';

export type HorrorSceneId = 'z30' | 'z32' | 'z35' | 'z38' | 'z40' | 'z43';

export const HORROR_SCENE_IDS: readonly HorrorSceneId[] = [
  'z30',
  'z32',
  'z35',
  'z38',
  'z40',
  'z43',
] as const;

export function isHorrorInteriorSceneId(id: SceneId): id is HorrorSceneId {
  return (
    id === 'z30' ||
    id === 'z32' ||
    id === 'z35' ||
    id === 'z38' ||
    id === 'z40' ||
    id === 'z43'
  );
}

export interface HorrorRoomSpec {
  id: HorrorSceneId;
  code: string;
  /** X span in meters */
  width: number;
  /** Z span in meters */
  depth: number;
  /** Ceiling height in meters */
  ceilingHeight: number;
  /** Eye-height standard (1.7m) */
  eyeHeight: number;
  /** Primary light color temperature in Kelvin */
  primaryKelvin: number;
  /** Vertical FOV in degrees calibrated for 68-72 deg horizontal lens on 16:9 */
  heroVerticalFov: number;
}

export const HORROR_ROOM_SPECS: Record<HorrorSceneId, HorrorRoomSpec> = {
  z30: {
    id: 'z30',
    code: 'Z30',
    width: 3.5,
    depth: 3.0,
    ceilingHeight: 2.7,
    eyeHeight: 1.7,
    primaryKelvin: 4200,
    heroVerticalFov: 44,
  },
  z32: {
    id: 'z32',
    code: 'Z32',
    width: 3.5,
    depth: 6.0,
    ceilingHeight: 2.7,
    eyeHeight: 1.7,
    primaryKelvin: 4000,
    heroVerticalFov: 44,
  },
  z35: {
    id: 'z35',
    code: 'Z35',
    width: 5.0,
    depth: 4.0,
    ceilingHeight: 2.9,
    eyeHeight: 1.7,
    primaryKelvin: 2700,
    heroVerticalFov: 44,
  },
  z38: {
    id: 'z38',
    code: 'Z38',
    width: 5.0,
    depth: 4.5,
    ceilingHeight: 2.9,
    eyeHeight: 1.7,
    primaryKelvin: 4000,
    heroVerticalFov: 44,
  },
  z40: {
    id: 'z40',
    code: 'Z40',
    width: 4.5,
    depth: 4.0,
    ceilingHeight: 2.9,
    eyeHeight: 1.7,
    primaryKelvin: 4500,
    heroVerticalFov: 44,
  },
  z43: {
    id: 'z43',
    code: 'Z43',
    width: 3.0,
    depth: 8.0,
    ceilingHeight: 3.4,
    eyeHeight: 1.7,
    primaryKelvin: 4100,
    heroVerticalFov: 44,
  },
};

/**
 * Converts a Three.js vertical FOV (degrees) and viewport aspect ratio
 * into the resulting horizontal lens FOV (degrees).
 * On 16:9 (1.7778), vertical 43-45 deg produces ~69.2-71.9 deg horizontal FOV.
 */
export function verticalToHorizontalFovDeg(verticalFovDeg: number, aspect = 16 / 9): number {
  const vRad = (verticalFovDeg * Math.PI) / 180;
  const hRad = 2 * Math.atan(Math.tan(vRad / 2) * aspect);
  return (hRad * 180) / Math.PI;
}

/**
 * Returns muted, realistic institutional lamp hex colors for a given Kelvin temperature,
 * optionally tinted slightly green for clinical fluorescent reagent hoods (e.g., Z40 4500K).
 */
export function kelvinToMutedLampHex(kelvin: number, greenishClinical = false): number {
  if (greenishClinical) {
    return 0xc6dec4;
  }
  if (kelvin <= 2900) {
    // 2700K warm amber tungsten work lamp
    return 0xe5ae6c;
  }
  if (kelvin <= 4050) {
    // 4000K cool institutional fluorescent
    return 0xd6dfd8;
  }
  // 4200K+ cold industrial T8 fluorescent
  return 0xcfdbe2;
}

/**
 * Checks whether a camera position sits strictly inside a room's interior bounds
 * with at least `margin` meters clearance from walls, floor, and ceiling.
 */
export function isPositionInsideRoom(
  pos: [number, number, number],
  spec: HorrorRoomSpec,
  margin = 0.12,
): boolean {
  const [x, y, z] = pos;
  const halfW = spec.width * 0.5 - margin;
  const halfD = spec.depth * 0.5 - margin;
  return (
    x >= -halfW &&
    x <= halfW &&
    z >= -halfD &&
    z <= halfD &&
    y >= margin &&
    y <= spec.ceilingHeight - margin
  );
}

/**
 * Returns OrbitControls and camera clipping parameters adapted to compact
 * institutional interiors vs. expansive urban/outdoor scenes.
 */
export function getCameraRigLimits(sceneId: SceneId): {
  near: number;
  far: number;
  minDistance: number;
  maxDistance: number;
  maxPolarAngle: number;
} {
  if (isHorrorInteriorSceneId(sceneId)) {
    return {
      near: 0.06,
      far: 90,
      minDistance: 0.45,
      maxDistance: 13.5,
      maxPolarAngle: Math.PI * 0.52,
    };
  }
  return {
    near: 0.25,
    far: 340,
    minDistance: 4.5,
    maxDistance: 78,
    maxPolarAngle: Math.PI * 0.486,
  };
}
