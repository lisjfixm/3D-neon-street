import { wrap01 } from './actPhase';

export type TrafficSignalState = 'green' | 'amber' | 'red';

/**
 * Pure deterministic traffic-signal phase machine (default 12s full cycle:
 * 0.00..0.46 green, 0.46..0.58 amber, 0.58..1.00 red).
 */
export function computeTrafficSignalPhase(
  elapsed: number,
  cycleSec = 12,
  offset = 0,
): TrafficSignalState {
  if (!Number.isFinite(elapsed) || !Number.isFinite(cycleSec) || cycleSec <= 0) {
    return 'green';
  }
  const u = wrap01(elapsed / cycleSec + offset);
  if (u < 0.46) return 'green';
  if (u < 0.58) return 'amber';
  return 'red';
}

/**
 * Pure smooth sinusoidal CCTV sweep angle with dwell pause at both extremes.
 */
export function computeCctvPanAngle(
  elapsed: number,
  maxYawRad = 0.65,
  speed = 0.55,
  seed = 0,
): number {
  if (!Number.isFinite(elapsed)) return 0;
  const raw = Math.sin(elapsed * speed + seed);
  // Soft cubic shaping gives a natural pause at the sweep endpoints
  const shaped = Math.max(-1, Math.min(1, raw * 1.25));
  return shaped * maxYawRad;
}

/**
 * Pure normalized steam puff lifecycle (height, scale, opacity) for zero-GC pooled vents.
 */
export function computeSteamPuffState(
  elapsed: number,
  slotIndex: number,
  slotCount: number,
  cycleSec = 3.6,
  riseHeight = 2.2,
): { y: number; scale: number; opacity: number } {
  const safeCount = Math.max(1, slotCount);
  const u = wrap01(elapsed / Math.max(0.2, cycleSec) + slotIndex / safeCount);
  const y = u * riseHeight;
  const scale = 0.35 + u * 1.35;
  const opacity = Math.sin(u * Math.PI) * 0.38;
  return { y, scale, opacity };
}
