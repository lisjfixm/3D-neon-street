import { CameraPose, SCENE_CONFIGS, SceneId } from './types';

export interface StoryboardKeyframe {
  id: string;
  label: string;
  pose: CameraPose;
}

export type StoryboardMap = Partial<Record<SceneId, StoryboardKeyframe[]>>;

export const MAX_STORYBOARD_KEYFRAMES = 6;
const STORYBOARD_STORAGE_KEY = 'neon-street-storyboard-v23';

export function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Samples a smooth eased camera pose along an ordered list of keyframes.
 * `progress01` runs from 0 (first keyframe) to 1 (last keyframe).
 */
export function sampleStoryboardPose(
  keyframes: readonly StoryboardKeyframe[],
  progress01: number,
): CameraPose | null {
  if (keyframes.length === 0) return null;
  if (keyframes.length === 1) return keyframes[0].pose;

  const p = Math.max(0, Math.min(1, Number.isFinite(progress01) ? progress01 : 0));
  const segCount = keyframes.length - 1;
  const scaled = p * segCount;
  const segIdx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = easeInOutCubic(scaled - segIdx);

  const a = keyframes[segIdx].pose;
  const b = keyframes[segIdx + 1].pose;

  return {
    position: [
      lerpNum(a.position[0], b.position[0], localT),
      lerpNum(a.position[1], b.position[1], localT),
      lerpNum(a.position[2], b.position[2], localT),
    ],
    target: [
      lerpNum(a.target[0], b.target[0], localT),
      lerpNum(a.target[1], b.target[1], localT),
      lerpNum(a.target[2], b.target[2], localT),
    ],
    rotation: [
      lerpNum(a.rotation[0], b.rotation[0], localT),
      lerpNum(a.rotation[1], b.rotation[1], localT),
      lerpNum(a.rotation[2], b.rotation[2], localT),
    ],
    fov: lerpNum(a.fov, b.fov, localT),
  };
}

/**
 * Creates a ready-to-play 3-shot cinematic storyboard from a scene's curated presets
 * (hero -> focal -> aerial) so users can test Director Mode in 1 click.
 */
export function createPresetStoryboard(sceneId: SceneId): StoryboardKeyframe[] {
  const cfg = SCENE_CONFIGS[sceneId];
  const order = ['hero', 'focal', 'aerial'] as const;
  return order.map((presetId, idx) => {
    const p = cfg.presets[presetId];
    return {
      id: `preset-${sceneId}-${presetId}`,
      label: `鏡位 ${idx + 1} · ${p.label}`,
      pose: {
        position: [...p.position] as [number, number, number],
        target: [...p.target] as [number, number, number],
        rotation: [0, 0, 0],
        fov: p.fov ?? 46,
      },
    };
  });
}

function isValidVec3(v: unknown): v is [number, number, number] {
  return (
    Array.isArray(v) &&
    v.length === 3 &&
    v.every((n) => typeof n === 'number' && Number.isFinite(n))
  );
}

export function loadStoryboards(storage?: Pick<Storage, 'getItem'>): StoryboardMap {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return {};
    const raw = store.getItem(STORYBOARD_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};

    const out: StoryboardMap = {};
    for (const [sceneKey, list] of Object.entries(parsed)) {
      if (!Object.prototype.hasOwnProperty.call(SCENE_CONFIGS, sceneKey)) continue;
      if (!Array.isArray(list)) continue;
      const valid: StoryboardKeyframe[] = [];
      for (const item of list) {
        if (!item || typeof item !== 'object') continue;
        const obj = item as Record<string, unknown>;
        const pose = obj.pose as Record<string, unknown> | undefined;
        if (
          typeof obj.id === 'string' &&
          typeof obj.label === 'string' &&
          pose &&
          isValidVec3(pose.position) &&
          isValidVec3(pose.target) &&
          isValidVec3(pose.rotation) &&
          typeof pose.fov === 'number' &&
          Number.isFinite(pose.fov)
        ) {
          valid.push({
            id: obj.id,
            label: obj.label,
            pose: {
              position: pose.position,
              target: pose.target,
              rotation: pose.rotation,
              fov: pose.fov,
            },
          });
        }
        if (valid.length >= MAX_STORYBOARD_KEYFRAMES) break;
      }
      if (valid.length > 0) {
        out[sceneKey as SceneId] = valid;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function persistStoryboards(
  map: StoryboardMap,
  storage?: Pick<Storage, 'setItem'>,
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return;
    store.setItem(STORYBOARD_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}
