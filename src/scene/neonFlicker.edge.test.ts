import test from 'node:test';
import assert from 'node:assert/strict';
import { computeNeonFlickerFactor } from './neonFlicker';

test('computeNeonFlickerFactor clamps intensity above 1 while staying inside physical bounds', () => {
  for (const intensity of [1, 1.25, 2, 5]) {
    for (let i = 0; i < 120; i++) {
      const f = computeNeonFlickerFactor(i * 0.07, 1.1, intensity);
      assert.ok(Number.isFinite(f), 'factor must be finite');
      assert.ok(f >= 0.16 && f <= 1.12, `factor ${f} out of bounds`);
    }
  }
});

test('computeNeonFlickerFactor is deterministic for identical inputs', () => {
  for (let i = 0; i < 40; i++) {
    const elapsed = i * 0.13;
    const a = computeNeonFlickerFactor(elapsed, 3.4, 0.8);
    const b = computeNeonFlickerFactor(elapsed, 3.4, 0.8);
    assert.equal(a, b);
  }
});

test('computeNeonFlickerFactor keeps the 0.16 floor and 1.12 ceiling across a long timeline', () => {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < 2000; i++) {
    const f = computeNeonFlickerFactor(i * 0.03, 7.9, 1);
    if (f < min) min = f;
    if (f > max) max = f;
  }
  assert.ok(min >= 0.16 - 1e-12, `floor breached: ${min}`);
  assert.ok(max <= 1.12 + 1e-12, `ceiling breached: ${max}`);
});

test('computeNeonFlickerFactor propagates non-finite inputs as NaN instead of throwing', () => {
  // NaN intensity / elapsed flow through the hash and math untouched; the current
  // contract pins them to NaN rather than a silently clamped steady factor.
  assert.equal(Number.isNaN(computeNeonFlickerFactor(1, 1.1, NaN)), true);
  assert.equal(Number.isNaN(computeNeonFlickerFactor(NaN, 1.1, 0.75)), true);
  assert.equal(Number.isFinite(computeNeonFlickerFactor(Infinity, 1.1, 0.75)), false);
});
