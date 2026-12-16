import test from 'node:test';
import assert from 'node:assert/strict';
import { auroraShimmer, auroraWave } from './auroraWave';

test('auroraWave returns zero at origin and stays within ±2.4 bounds', () => {
  assert.equal(auroraWave(0, 0, 0), 0);
  for (let i = 0; i < 400; i++) {
    const w = auroraWave(i * 0.37, (i % 101) / 100, (i % 7) * 0.9);
    assert.ok(Number.isFinite(w));
    assert.ok(Math.abs(w) <= 2.4);
  }
});

test('auroraWave sanitizes non-finite inputs to safe defaults', () => {
  assert.equal(auroraWave(Number.NaN, 0.5, 1), auroraWave(0, 0.5, 1));
  assert.equal(auroraWave(3, Number.POSITIVE_INFINITY, 1), auroraWave(3, 0, 1));
  assert.equal(auroraWave(3, 0.5, Number.NaN), auroraWave(3, 0.5, 0));
});

test('auroraWave clamps u into [0,1]', () => {
  assert.equal(auroraWave(2.5, 7, 0.4), auroraWave(2.5, 1, 0.4));
  assert.equal(auroraWave(2.5, -3, 0.4), auroraWave(2.5, 0, 0.4));
});

test('auroraWave is deterministic and phase-shifted ribbons differ', () => {
  assert.equal(auroraWave(4.2, 0.3, 1.1), auroraWave(4.2, 0.3, 1.1));
  assert.notEqual(auroraWave(4.2, 0.3, 0), auroraWave(4.2, 0.3, 2.1));
});

test('auroraShimmer stays within [0,1] and handles non-finite time', () => {
  for (let i = 0; i < 400; i++) {
    const s = auroraShimmer(i * 0.53, (i % 5) * 1.3);
    assert.ok(s >= 0 && s <= 1);
  }
  assert.ok(Number.isFinite(auroraShimmer(Number.NaN, Number.POSITIVE_INFINITY)));
});

test('auroraShimmer is deterministic', () => {
  assert.equal(auroraShimmer(7.7, 2.2), auroraShimmer(7.7, 2.2));
});
