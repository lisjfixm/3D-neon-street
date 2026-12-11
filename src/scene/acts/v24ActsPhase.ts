/**
 * Pure deterministic animation math for V2.4 modular micro-life acts.
 * All helpers guard against NaN/Infinity and stay strictly bounded.
 */

function safeNum(v: number, fallback = 0): number {
  return Number.isFinite(v) ? v : fallback;
}

/**
 * Smooth back-and-forth rail offset for the Double-Decker Cyber Neon Tram.
 */
export function computeTramGlideOffset(
  elapsedSec: number,
  travelSpan: number,
  seed = 0,
): { offset: number; sparkScale: number } {
  const t = safeNum(elapsedSec, 0);
  const span = Math.max(0.5, safeNum(travelSpan, 8));
  const s = safeNum(seed, 0);
  const phase = t * 0.24 + s;
  const offset = Math.sin(phase) * (span * 0.5);
  // Occasional brief pantograph arc spark near rail joints
  const sparkRaw = Math.pow(Math.max(0, Math.sin(t * 7.3 + s * 3.1)), 14);
  const sparkScale = 0.25 + sparkRaw * 1.45;
  return { offset, sparkScale };
}

/**
 * Figure-8 / elliptical swimming motion & tail wag for the Floating Hologram Koi.
 */
export function computeHoloKoiSwimState(
  elapsedSec: number,
  seed = 0,
): {
  x: number;
  y: number;
  z: number;
  yawRad: number;
  tailYawRad: number;
  rippleScale: number;
} {
  const t = safeNum(elapsedSec, 0) * 0.95 + safeNum(seed, 0);
  const rx = 0.72;
  const rz = 0.42;
  const x = Math.sin(t) * rx;
  const z = Math.sin(t * 2) * rz;
  const y = Math.sin(t * 1.6) * 0.14;

  const dx = Math.cos(t) * rx;
  const dz = Math.cos(t * 2) * 2 * rz;
  const yawRad = Math.atan2(dx, dz);
  const tailYawRad = Math.sin(t * 6.5) * 0.34;
  const rippleScale = 0.92 + 0.12 * Math.sin(t * 2.2);

  return { x, y, z, yawRad, tailYawRad, rippleScale };
}

/**
 * Six-wheel sidewalk delivery bot patrol offset, facing yaw, wheel roll & LiDAR spin.
 */
export function computeDeliveryBotPatrolState(
  elapsedSec: number,
  patrolDist: number,
  seed = 0,
): {
  offset: number;
  facingForward: boolean;
  wheelAngleRad: number;
  lidarYawRad: number;
} {
  const t = safeNum(elapsedSec, 0);
  const dist = Math.max(0.5, safeNum(patrolDist, 4));
  const s = safeNum(seed, 0);
  const phase = t * 0.45 + s;
  const offset = Math.sin(phase) * (dist * 0.5);
  const velocity = Math.cos(phase);
  const facingForward = velocity >= 0;
  const wheelAngleRad = (offset / 0.14) % (Math.PI * 2);
  const lidarYawRad = (t * 3.8 + s) % (Math.PI * 2);
  return { offset, facingForward, wheelAngleRad, lidarYawRad };
}

/**
 * Pulsing energy bar height scale for the Cyber Charging Totem.
 */
export function computeChargingBarPulse(elapsedSec: number, seed = 0): number {
  const t = safeNum(elapsedSec, 0);
  const s = safeNum(seed, 0);
  return 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(t * 2.4 + s));
}

/**
 * Reel-to-reel tape rotation & institutional warning strobe scale for Horror Observation Console.
 */
export function computeHorrorConsoleState(
  elapsedSec: number,
  seed = 0,
): { reelAngleRad: number; strobeScale: number } {
  const t = safeNum(elapsedSec, 0);
  const s = safeNum(seed, 0);
  const reelAngleRad = (t * 2.1 + s) % (Math.PI * 2);
  const pulse = 0.5 + 0.5 * Math.sin(t * 5.2 + s * 2.0);
  const strobeScale = 0.65 + pulse * 0.65;
  return { reelAngleRad, strobeScale };
}
