import * as THREE from 'three';

/**
 * Architectural scale constants (1 unit = 1 meter)
 * Kept strictly consistent for 3D modeling breakdown reference:
 * - 1 story = 3.6m
 * - Pedestrians = ~1.22m (~1/3 of one story)
 * - Cars = ~4.3m long (~1 shop front bay wide)
 */
export const STORY_HEIGHT = 3.6;
export const GROUND_STORY_HEIGHT = 3.8;
export const ROAD_WIDTH = 9.0;
export const SIDEWALK_WIDTH = 3.2;
export const CURB_HEIGHT = 0.22;
export const PEDESTRIAN_HEIGHT = 1.24;
export const CAR_LENGTH = 4.3;

// Control points for the gently curving main street:
// Enters from lower-left foreground, sweeps gently toward the center-right landmark shop,
// then curves smoothly away into the distant hazy city.
const STREET_CONTROL_POINTS = [
  new THREE.Vector3(-12.5, 0, 26.0),
  new THREE.Vector3(-7.6, 0, 15.0),
  new THREE.Vector3(-3.0, 0, 5.0),
  new THREE.Vector3(0.4, 0, -4.5),
  new THREE.Vector3(2.8, 0, -16.0),
  new THREE.Vector3(3.2, 0, -30.0),
  new THREE.Vector3(0.8, 0, -48.0),
  new THREE.Vector3(-4.2, 0, -72.0),
  new THREE.Vector3(-10.5, 0, -100.0),
];

export const mainStreetCurve = new THREE.CatmullRomCurve3(
  STREET_CONTROL_POINTS,
  false,
  'catmullrom',
  0.5,
);

export interface StreetFrame {
  position: THREE.Vector3;
  tangent: THREE.Vector3; // Points forward along the street (toward -Z / distance)
  right: THREE.Vector3;   // Points to the right side of the street (+X-ish)
  angleY: number;         // Y rotation so local +Z aligns with tangent
}

const _up = new THREE.Vector3(0, 1, 0);

/**
 * Samples position, forward tangent, right normal, and Y rotation along the main street.
 * t in [0, 1], where t=0 is foreground lower-left and t=1 is far distance.
 */
export function getStreetFrame(t: number): StreetFrame {
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
  const position = mainStreetCurve.getPointAt(clamped);
  const tangent = mainStreetCurve.getTangentAt(clamped).setY(0).normalize();
  const right = new THREE.Vector3().crossVectors(tangent, _up).normalize();
  const angleY = Math.atan2(tangent.x, tangent.z);

  return { position, tangent, right, angleY };
}

/**
 * Returns a world position offset laterally from the street centerline.
 * lateral > 0 is right side (landmark shop side); lateral < 0 is left side.
 */
export function getStreetOffsetPoint(
  t: number,
  lateral: number,
  y = 0,
): { position: THREE.Vector3; frame: StreetFrame } {
  const frame = getStreetFrame(t);
  const position = frame.position
    .clone()
    .addScaledVector(frame.right, lateral);
  position.y = y;
  return { position, frame };
}
