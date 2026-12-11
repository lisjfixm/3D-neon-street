import { SCENE_CONFIGS, SceneId } from './types';

const FAVORITES_STORAGE_KEY = 'neon-street-favorite-scenes-v23';

export function loadFavoriteScenes(storage?: Pick<Storage, 'getItem'>): SceneId[] {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return [];
    const raw = store.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<SceneId>();
    const out: SceneId[] = [];
    for (const item of parsed) {
      if (
        typeof item === 'string' &&
        Object.prototype.hasOwnProperty.call(SCENE_CONFIGS, item) &&
        !seen.has(item as SceneId)
      ) {
        seen.add(item as SceneId);
        out.push(item as SceneId);
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function persistFavoriteScenes(
  favorites: readonly SceneId[],
  storage?: Pick<Storage, 'setItem'>,
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return;
    store.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
  } catch {
    // ignore storage errors
  }
}

export function toggleFavoriteScene(
  favorites: readonly SceneId[],
  sceneId: SceneId,
): SceneId[] {
  if (favorites.includes(sceneId)) {
    return favorites.filter((id) => id !== sceneId);
  }
  return [...favorites, sceneId];
}
