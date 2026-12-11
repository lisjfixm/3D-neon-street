/**
 * Pure deterministic phase-math functions for v2.2.0 micro-life animations.
 * Keeps animation math unit-testable and guarded against NaN / Infinity.
 */

export function computeHoloFloatState(
  time: number,
  seed = 0,
): { ringYaw: number; coreYaw: number; bobY: number; scale: number } {
  const t = Number.isFinite(time) ? time : 0;
  const s = Number.isFinite(seed) ? seed : 0;
  return {
    ringYaw: (t * 0.72 + s) % (Math.PI * 2),
    coreYaw: (-t * 1.15 + s * 0.5) % (Math.PI * 2),
    bobY: Math.sin(t * 2.1 + s) * 0.14,
    scale: 1 + Math.sin(t * 3.4 + s) * 0.06,
  };
}

export function computeBuoyWaveState(
  time: number,
  seed = 0,
): { pitchRad: number; rollRad: number; bobY: number; beaconOn: boolean } {
  const t = Number.isFinite(time) ? time : 0;
  const s = Number.isFinite(seed) ? seed : 0;
  const cycle = (((t + s) % 2.8) + 2.8) % 2.8;
  return {
    pitchRad: Math.sin(t * 1.35 + s) * 0.11,
    rollRad: Math.cos(t * 1.08 + s * 1.3) * 0.09,
    bobY: Math.sin(t * 1.6 + s) * 0.09,
    beaconOn: cycle < 0.45 || (cycle > 0.75 && cycle < 1.1),
  };
}

export function computeRadarSweepAngle(
  time: number,
  maxYawRad = 1.15,
  seed = 0,
): number {
  const t = Number.isFinite(time) ? time : 0;
  const s = Number.isFinite(seed) ? seed : 0;
  const limit = Number.isFinite(maxYawRad) && maxYawRad > 0 ? maxYawRad : 1.15;
  // Smooth step-pause sweep: slows near endpoints like a real tracking dish
  const raw = Math.sin(t * 0.42 + s);
  const eased = Math.sign(raw) * Math.pow(Math.abs(raw), 0.75);
  return Math.max(-limit, Math.min(limit, eased * limit));
}

export function computeEmergencyBeaconAngle(time: number, speed = 3.4, seed = 0): number {
  const t = Number.isFinite(time) ? time : 0;
  const sp = Number.isFinite(speed) ? speed : 3.4;
  const s = Number.isFinite(seed) ? seed : 0;
  return (((t * sp + s) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
}
