import { EXPLORATION_LANDMARKS, ExplorationLandmark } from './explorationData';
import { SceneId } from './types';

export interface SpeedScoutStats {
  bestTimeSec: number | null;
  completedRuns: number;
}

export interface SpeedScoutRun {
  targets: ExplorationLandmark[];
  completedIds: string[];
  startedAtMs: number;
  finishedAtMs: number | null;
}

const CHALLENGE_STORAGE_KEY = 'neon-street-speed-scout-v22';

/**
 * Generates a 3-target Speed-Scout exploration run starting with the current scene's
 * landmarks first (so the player can begin hunting immediately without mandatory loading).
 */
export function createSpeedScoutRun(
  activeScene: SceneId,
  nowMs = Date.now(),
  seed = nowMs,
): SpeedScoutRun {
  const local = EXPLORATION_LANDMARKS.filter((l) => l.sceneId === activeScene);
  const others = EXPLORATION_LANDMARKS.filter((l) => l.sceneId !== activeScene);

  // Pick 2 from current scene + 1 deterministic neighbor scene landmark
  const picked: ExplorationLandmark[] = local.slice(0, 2);
  if (others.length > 0) {
    const idx = Math.abs(Math.floor(seed)) % others.length;
    picked.push(others[idx]);
  }
  return {
    targets: picked,
    completedIds: [],
    startedAtMs: nowMs,
    finishedAtMs: null,
  };
}

export function markSpeedScoutTarget(
  run: SpeedScoutRun,
  landmarkId: string,
  nowMs = Date.now(),
): { nextRun: SpeedScoutRun; matched: boolean; justCompleted: boolean } {
  if (run.finishedAtMs !== null) {
    return { nextRun: run, matched: false, justCompleted: false };
  }
  const isTarget = run.targets.some((t) => t.id === landmarkId);
  if (!isTarget || run.completedIds.includes(landmarkId)) {
    return { nextRun: run, matched: false, justCompleted: false };
  }
  const completedIds = [...run.completedIds, landmarkId];
  const justCompleted = completedIds.length >= run.targets.length;
  return {
    nextRun: {
      ...run,
      completedIds,
      finishedAtMs: justCompleted ? nowMs : null,
    },
    matched: true,
    justCompleted,
  };
}

export function formatChallengeDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00.0';
  const mins = Math.floor(seconds / 60);
  const rem = seconds - mins * 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
}

export function loadSpeedScoutStats(storage?: Pick<Storage, 'getItem'>): SpeedScoutStats {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return { bestTimeSec: null, completedRuns: 0 };
    const raw = store.getItem(CHALLENGE_STORAGE_KEY);
    if (!raw) return { bestTimeSec: null, completedRuns: 0 };
    const obj = JSON.parse(raw) as Record<string, unknown>;
    const bestTimeSec =
      typeof obj.bestTimeSec === 'number' && Number.isFinite(obj.bestTimeSec) && obj.bestTimeSec > 0
        ? obj.bestTimeSec
        : null;
    const completedRuns =
      typeof obj.completedRuns === 'number' &&
      Number.isFinite(obj.completedRuns) &&
      obj.completedRuns >= 0
        ? Math.floor(obj.completedRuns)
        : 0;
    return { bestTimeSec, completedRuns };
  } catch {
    return { bestTimeSec: null, completedRuns: 0 };
  }
}

export function persistSpeedScoutStats(
  stats: SpeedScoutStats,
  storage?: Pick<Storage, 'setItem'>,
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return;
    store.setItem(CHALLENGE_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}
