import { SCENE_CONFIGS, SavedCameraView, SceneId } from './types';

const STORAGE_KEY = 'lowpoly-night-saved-views-v1';
export const MAX_SAVED_VIEWS = 48;

function isValidVec3(value: unknown): value is [number, number, number] {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((n) => typeof n === 'number' && Number.isFinite(n))
  );
}

function isValidSceneId(value: unknown): value is SceneId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(SCENE_CONFIGS, value);
}

export function loadSavedCameraViews(): SavedCameraView[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const valid: SavedCameraView[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      if (
        typeof rec.id === 'string' &&
        rec.id.trim().length > 0 &&
        typeof rec.name === 'string' &&
        rec.name.trim().length > 0 &&
        isValidSceneId(rec.sceneId) &&
        isValidVec3(rec.position) &&
        isValidVec3(rec.target) &&
        isValidVec3(rec.rotation) &&
        typeof rec.fov === 'number' &&
        Number.isFinite(rec.fov) &&
        rec.fov >= 20 &&
        rec.fov <= 100
      ) {
        valid.push({
          id: rec.id,
          name: rec.name.trim(),
          sceneId: rec.sceneId,
          position: rec.position,
          target: rec.target,
          rotation: rec.rotation,
          fov: rec.fov,
          createdAt: typeof rec.createdAt === 'number' && Number.isFinite(rec.createdAt) ? rec.createdAt : Date.now(),
        });
      }
    }
    return valid.slice(0, MAX_SAVED_VIEWS);
  } catch {
    return [];
  }
}

export function persistSavedCameraViews(views: SavedCameraView[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(views.slice(0, MAX_SAVED_VIEWS)));
  } catch {
    // Ignore storage quota or private-browsing errors gracefully
  }
}

export function formatCameraAngles(rotation: [number, number, number]): {
  yawDeg: number;
  pitchLabel: string;
} {
  const [pitchRad, yawRad] = rotation;
  const rawYaw = Math.round((yawRad * 180) / Math.PI);
  const yawDeg = ((rawYaw % 360) + 360) % 360;
  const pitchDeg = Math.round((pitchRad * 180) / Math.PI);
  const pitchLabel =
    pitchDeg < 0
      ? `俯角 ${Math.abs(pitchDeg)}°`
      : pitchDeg > 0
        ? `仰角 ${pitchDeg}°`
        : '水平 0°';

  return { yawDeg, pitchLabel };
}

export function createDefaultViewName(sceneId: SceneId, existingViews: SavedCameraView[]): string {
  const label = SCENE_CONFIGS[sceneId].shortLabel;
  const sceneName = label.includes('·') ? label.split('·')[1].trim() : label;
  const existingCount = existingViews.filter((v) => v.sceneId === sceneId).length;
  let index = existingCount + 1;
  let candidate = `${sceneName} 視角 ${index}`;
  const used = new Set(existingViews.map((v) => v.name));
  while (used.has(candidate)) {
    index += 1;
    candidate = `${sceneName} 視角 ${index}`;
  }
  return candidate;
}
