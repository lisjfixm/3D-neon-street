import { HORROR_ROOM_SPECS, isHorrorInteriorSceneId } from './horrorSpecs';
import { SCENE_CONFIGS, SceneId } from './types';

export type CameraNavMode = 'orbit' | 'walk' | 'fly';
export type TourSpeed = 0.5 | 1 | 2;

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

/** 自動巡覽姿態：位置與注視點，可重用輸出避免每幀配置。 */
export interface AutoTourPose {
  position: [number, number, number];
  target: [number, number, number];
}

/**
 * Clamps a camera position during Free-Walk or Drone-Fly mode so the user never clips
 * outside horror institutional room walls or falls beneath the street pavement.
 */
export function clampCameraNavPosition(
  sceneId: SceneId,
  mode: CameraNavMode,
  x: number,
  y: number,
  z: number,
): Vec3Tuple {
  if (isHorrorInteriorSceneId(sceneId)) {
    const spec = HORROR_ROOM_SPECS[sceneId];
    const margin = 0.34;
    const hw = Math.max(0.4, spec.width * 0.5 - margin);
    const hd = Math.max(0.4, spec.depth * 0.5 - margin);
    const minY = mode === 'walk' ? 1.62 : 0.45;
    const maxY = mode === 'walk' ? 1.72 : Math.max(1.8, spec.ceilingHeight - 0.32);
    return {
      x: Math.max(-hw, Math.min(hw, x)),
      y: Math.max(minY, Math.min(maxY, y)),
      z: Math.max(-hd, Math.min(hd, z)),
    };
  }

  const maxRadius = 44;
  const minY = mode === 'walk' ? 1.65 : 0.65;
  const maxY = mode === 'walk' ? 2.4 : 34;
  return {
    x: Math.max(-maxRadius, Math.min(maxRadius, x)),
    y: Math.max(minY, Math.min(maxY, y)),
    z: Math.max(-maxRadius, Math.min(maxRadius, z)),
  };
}

/**
 * Computes a smooth cinematic auto-tour camera position and look-at target for any of the 24 scenes.
 * Automatically adapts to compact horror interiors vs wide outdoor neon streets.
 */
export function computeAutoTourPose(
  sceneId: SceneId,
  tourTime: number,
  speed: TourSpeed = 1,
  out?: AutoTourPose,
): AutoTourPose {
  const pose: AutoTourPose = out ?? { position: [0, 0, 0], target: [0, 0, 0] };
  const hero = SCENE_CONFIGS[sceneId].presets.hero;
  const t = (Number.isFinite(tourTime) ? tourTime : 0) * speed;

  if (isHorrorInteriorSceneId(sceneId)) {
    const spec = HORROR_ROOM_SPECS[sceneId];
    const rx = Math.max(0.25, spec.width * 0.22);
    const rz = Math.max(0.25, spec.depth * 0.22);
    const px = Math.sin(t * 0.28) * rx;
    const pz = Math.cos(t * 0.22) * rz + spec.depth * 0.12;
    const py = 1.68 + Math.sin(t * 0.45) * 0.08;
    const clamped = clampCameraNavPosition(sceneId, 'fly', px, py, pz);
    pose.position[0] = clamped.x; pose.position[1] = clamped.y; pose.position[2] = clamped.z;
    pose.target[0] = hero.target[0] + Math.sin(t * 0.19) * 0.35;
    pose.target[1] = hero.target[1] + Math.cos(t * 0.31) * 0.08;
    pose.target[2] = hero.target[2];
    return pose;
  }

  const dx = hero.position[0] - hero.target[0];
  const dz = hero.position[2] - hero.target[2];
  const baseRadius = Math.max(6, Math.hypot(dx, dz));
  const baseAngle = Math.atan2(dx, dz);
  const angle = baseAngle + Math.sin(t * 0.16) * 0.72 + t * 0.08;
  const radius = baseRadius * (0.94 + Math.sin(t * 0.24) * 0.1);
  const py = Math.max(1.8, hero.position[1] + Math.sin(t * 0.3) * 1.15);

  pose.position[0] = hero.target[0] + Math.sin(angle) * radius;
  pose.position[1] = py;
  pose.position[2] = hero.target[2] + Math.cos(angle) * radius;
  pose.target[0] = hero.target[0] + Math.sin(t * 0.14) * 0.6;
  pose.target[1] = hero.target[1];
  pose.target[2] = hero.target[2] + Math.cos(t * 0.14) * 0.6;
  return pose;
}
