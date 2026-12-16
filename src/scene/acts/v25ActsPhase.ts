/**
 * Pure NaN/Infinity-safe mathematical phase evaluators for V2.5 modular micro-life acts.
 */

function safeFinite(v: number, fallback = 0): number {
  return Number.isFinite(v) ? v : fallback;
}

export interface HoverbikePatrolState {
  offsetZ: number;
  hoverY: number;
  bankRad: number;
  redScale: number;
  blueScale: number;
}

export function computeHoverbikePatrolState(
  elapsed: number,
  patrolSpan = 4.2,
  phase = 0,
): HoverbikePatrolState {
  const t = safeFinite(elapsed, 0);
  const span = Math.max(0.5, Math.min(20, safeFinite(patrolSpan, 4.2)));
  const p = safeFinite(phase, 0);
  const w = t * 0.55 + p;
  const offsetZ = Math.sin(w) * (span * 0.5);
  const hoverY = Math.sin(t * 2.8 + p) * 0.09;
  const bankRad = Math.cos(w) * 0.14;
  const flash = Math.sin(t * 9.5 + p) >= 0;
  return {
    offsetZ,
    hoverY,
    bankRad,
    redScale: flash ? 1.25 : 0.65,
    blueScale: flash ? 0.65 : 1.25,
  };
}

export interface DroneDockCycleState {
  liftY: number;
  rotorAngle: number;
  padScale: number;
}

export function computeDroneDockCycleState(
  elapsed: number,
  maxHeight = 2.4,
  phase = 0,
): DroneDockCycleState {
  const t = safeFinite(elapsed, 0);
  const h = Math.max(0.4, Math.min(8, safeFinite(maxHeight, 2.4)));
  const p = safeFinite(phase, 0);
  const cycle = (Math.sin(t * 0.65 + p) + 1) * 0.5;
  // Smooth ease-in-out dwell near dock and apex
  const eased = cycle * cycle * (3 - 2 * cycle);
  return {
    liftY: eased * h,
    rotorAngle: (t * 14.0 + p) % (Math.PI * 2),
    padScale: 0.94 + Math.sin(t * 3.4 + p) * 0.06,
  };
}

export interface HoloBillboardSweepState {
  ringAYaw: number;
  ringBYaw: number;
  scanOffsetY: number;
}

export function computeHoloBillboardSweepState(
  elapsed: number,
  phase = 0,
): HoloBillboardSweepState {
  const t = safeFinite(elapsed, 0);
  const p = safeFinite(phase, 0);
  return {
    ringAYaw: (t * 0.85 + p) % (Math.PI * 2),
    ringBYaw: (-t * 1.15 + p) % (Math.PI * 2),
    scanOffsetY: Math.sin(t * 1.9 + p) * 0.66,
  };
}

export interface NightMarketSteamState {
  plumeOffsetsY: [number, number, number];
  plumeScales: [number, number, number];
  lanternSwayRad: number;
}

export function computeNightMarketSteamState(
  elapsed: number,
  phase = 0,
): NightMarketSteamState {
  const t = safeFinite(elapsed, 0);
  const p = safeFinite(phase, 0);
  const evalPuff = (idx: number) => {
    const raw = (t * 0.55 + p + idx * 0.333) % 1;
    const u = raw < 0 ? raw + 1 : raw;
    return {
      y: u * 0.85,
      s: 0.65 + Math.sin(u * Math.PI) * 0.65,
    };
  };
  const a = evalPuff(0);
  const b = evalPuff(1);
  const c = evalPuff(2);
  return {
    plumeOffsetsY: [a.y, b.y, c.y],
    plumeScales: [a.s, b.s, c.s],
    lanternSwayRad: Math.sin(t * 1.7 + p) * 0.12,
  };
}

export interface HorrorServerBlinkState {
  reelAngle: number;
  ledScales: number[];
}

export function computeHorrorServerBlinkState(
  elapsed: number,
  ledCount = 6,
  phase = 0,
): HorrorServerBlinkState {
  const t = safeFinite(elapsed, 0);
  const count = Math.max(1, Math.min(12, Math.floor(safeFinite(ledCount, 6))));
  const p = safeFinite(phase, 0);
  const ledScales: number[] = [];
  for (let i = 0; i < count; i++) {
    const wave = Math.sin(t * (2.6 + i * 0.7) + p + i * 1.1);
    ledScales.push(wave > 0.15 ? 1.25 : 0.45);
  }
  return {
    reelAngle: (t * 2.2 + p) % (Math.PI * 2),
    ledScales,
  };
}
