import assert from 'node:assert/strict';
import test from 'node:test';
import { computeNeonFlickerFactor } from './neonFlicker';

test('computeNeonFlickerFactor returns exact 1.0 when flicker intensity is 0', () => {
  for (let t = 0; t < 20; t += 0.37) {
    assert.equal(computeNeonFlickerFactor(t, 1.1, 0), 1.0);
    assert.equal(computeNeonFlickerFactor(t, 4.3, -0.5), 1.0);
  }
});

test('computeNeonFlickerFactor produces realistic bounded dips and independent per-seed trajectories', () => {
  let minVal = Infinity;
  let maxVal = -Infinity;
  let dipCount = 0;
  let divergenceCount = 0;

  for (let i = 0; i < 400; i++) {
    const t = i * 0.05;
    const fA = computeNeonFlickerFactor(t, 1.1, 0.75);
    const fB = computeNeonFlickerFactor(t, 2.7, 0.75);

    assert.ok(Number.isFinite(fA), 'factor must be finite');
    assert.ok(fA >= 0.16 && fA <= 1.12, `factor ${fA} out of expected physical bounds`);
    if (fA < minVal) minVal = fA;
    if (fA > maxVal) maxVal = fA;
    if (fA < 0.85) dipCount++;
    if (Math.abs(fA - fB) > 0.02) divergenceCount++;
  }

  assert.ok(minVal < 0.8, `expected aged neon sputter dips below 0.8, got min ${minVal}`);
  assert.ok(maxVal > 0.99, `expected steady/surge recovery near 1.0, got max ${maxVal}`);
  assert.ok(dipCount > 3 && dipCount < 280, `expected intermittent dips (not constant blackout), got ${dipCount}`);
  assert.ok(divergenceCount > 100, 'different neon channels should flicker independently');
});
