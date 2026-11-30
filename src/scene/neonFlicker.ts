/**
 * Pure deterministic electrical-instability model for aging gas-discharge neon tubes.
 * Combines subtle high-frequency transformer hum with aperiodic brief voltage-drop sputters
 * and tiny recovery surges, producing distinct non-repeating behavior per tube seed.
 */
function hash11(x: number): number {
  const s = Math.sin(x * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Returns a luminance multiplier around 1.0 (e.g. 0.28..1.08) for a neon tube at time `elapsed`.
 * - `intensity = 0`: always returns exact 1.0 (steady current).
 * - `intensity` in (0, 1]: scales both subtle AC ballast hum and random aged-tube sputter drops.
 */
export function computeNeonFlickerFactor(
  elapsed: number,
  seed: number,
  intensity: number,
): number {
  const clamped = Math.max(0, Math.min(1, intensity));
  if (clamped <= 0.0001) return 1.0;

  const t = elapsed + seed * 17.31;

  // 1. Subtle unstable transformer / ballast hum (irregular overlapping harmonics)
  const hum =
    (Math.sin(t * 23.7 + seed * 4.1) * 0.55 +
      Math.sin(t * 41.3 + seed * 9.7) * 0.45) *
    0.032 *
    clamped;

  // 2. Slow irregular "fault window" (each tube spends most of the time steady,
  //    then occasionally enters a ~0.45s unstable aging sputter burst)
  const windowRate = 0.62 + (seed % 5) * 0.09;
  const windowIdx = Math.floor(t * windowRate);
  const windowPhase = t * windowRate - windowIdx;
  const windowRoll = hash11(windowIdx * 13.37 + seed * 29.1);

  // Higher intensity makes sputter bursts occur slightly more often and drop deeper
  const triggerThreshold = 0.78 - clamped * 0.24;
  let sputterDrop = 0;

  if (windowRoll > triggerThreshold) {
    // Active fault burst lasts the first 22%..48% of the window
    const burstLen = 0.22 + hash11(windowIdx * 5.1 + seed) * 0.26;
    if (windowPhase < burstLen) {
      const u = windowPhase / burstLen; // 0..1 inside the sputter burst
      // Rapid micro-stutter ticks (simulates gas arc breaking & re-igniting)
      const subTick = Math.floor(u * (5 + Math.floor(hash11(windowIdx + seed * 3.1) * 5)));
      const subRoll = hash11(windowIdx * 31.7 + subTick * 7.13 + seed * 11.3);
      if (subRoll > 0.42) {
        const dropDepth = (0.28 + subRoll * 0.48) * clamped;
        sputterDrop = -dropDepth;
      } else if (subRoll < 0.14) {
        // Tiny re-ignition voltage spike
        sputterDrop = 0.07 * clamped;
      }
    }
  }

  // 3. Occasional crisp single-frame micro-glitch
  const glitchSlot = Math.floor(t * 14.0);
  const glitchRoll = hash11(glitchSlot * 19.19 + seed * 43.7);
  const microGlitch =
    glitchRoll > 0.986 - clamped * 0.018 ? -(0.18 + clamped * 0.28) : 0;

  return Math.max(0.16, Math.min(1.12, 1.0 + hum + sputterDrop + microGlitch));
}
