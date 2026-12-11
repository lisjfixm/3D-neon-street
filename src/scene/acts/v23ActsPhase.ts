/**
 * Pure deterministic phase math for V2.3 micro-life animation acts.
 * Zero Three.js dependencies so all functions are unit-tested cleanly.
 */

export interface HoverTaxiMotionState {
  bobY: number;
  rollRad: number;
  thrusterScale: number;
}

export function computeHoverTaxiMotion(elapsed: number, seed = 0): HoverTaxiMotionState {
  if (!Number.isFinite(elapsed) || !Number.isFinite(seed)) {
    return { bobY: 0, rollRad: 0, thrusterScale: 1 };
  }
  const t = elapsed * 1.9 + seed;
  return {
    bobY: Math.sin(t) * 0.14 + Math.cos(t * 0.45) * 0.05,
    rollRad: Math.sin(t * 0.72) * 0.045,
    thrusterScale: 0.88 + 0.24 * (0.5 + 0.5 * Math.sin(elapsed * 9.5 + seed)),
  };
}

export function computeMonorailShuttleOffset(
  elapsed: number,
  travelHalfSpan = 14,
  periodSec = 18,
  seed = 0,
): number {
  if (
    !Number.isFinite(elapsed) ||
    !Number.isFinite(travelHalfSpan) ||
    !Number.isFinite(periodSec) ||
    !Number.isFinite(seed) ||
    periodSec <= 0
  ) {
    return 0;
  }
  const phase = ((elapsed + seed) / periodSec) * Math.PI * 2;
  return Math.sin(phase) * travelHalfSpan;
}

export function computeHelipadChaseIndex(
  elapsed: number,
  lightCount = 8,
  stepsPerSec = 5,
): number {
  if (
    !Number.isFinite(elapsed) ||
    !Number.isFinite(lightCount) ||
    !Number.isFinite(stepsPerSec) ||
    lightCount <= 0
  ) {
    return 0;
  }
  const count = Math.max(1, Math.floor(lightCount));
  const step = Math.floor(elapsed * stepsPerSec);
  return ((step % count) + count) % count;
}

export function computeKobanGlobeYaw(elapsed: number, speedRad = 4.2, seed = 0): number {
  if (!Number.isFinite(elapsed) || !Number.isFinite(speedRad) || !Number.isFinite(seed)) {
    return 0;
  }
  return (elapsed * speedRad + seed) % (Math.PI * 2);
}

export interface CryoPulseState {
  scanY: number;
  lampScale: number;
}

export function computeCryoPulseState(elapsed: number, seed = 0): CryoPulseState {
  if (!Number.isFinite(elapsed) || !Number.isFinite(seed)) {
    return { scanY: 1.22, lampScale: 1 };
  }
  const scanY = 1.22 + Math.sin(elapsed * 1.45 + seed) * 0.68;
  const lampScale = 0.85 + 0.25 * (0.5 + 0.5 * Math.sin(elapsed * 5.2 + seed));
  return { scanY, lampScale };
}
