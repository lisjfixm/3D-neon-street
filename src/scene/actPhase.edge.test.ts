import test from 'node:test';
import assert from 'node:assert/strict';
import { wrap01, wrap02 } from './acts/actPhase';

test('wrap01 maps exact integer multiples back to 0 for large magnitudes', () => {
  for (const v of [0, 1, 2, 5, -1, -4, 100, -100]) {
    assert.equal(wrap01(v), 0);
  }
  // Non-integer multiples keep the fractional part.
  assert.ok(Math.abs(wrap01(7.25) - 0.25) < 1e-9);
  assert.ok(Math.abs(wrap01(-7.25) - 0.75) < 1e-9);
});

test('wrap02 maps even multiples of 2 back to 0 and keeps the half-period', () => {
  for (const v of [0, 2, 4, 10, -2, -8]) {
    assert.equal(wrap02(v), 0);
  }
  assert.ok(Math.abs(wrap02(5.5) - 1.5) < 1e-9);
  assert.ok(Math.abs(wrap02(-5.5) - 0.5) < 1e-9);
});

test('wrap01 and wrap02 propagate non-finite inputs as NaN instead of throwing', () => {
  assert.equal(Number.isNaN(wrap01(NaN)), true);
  assert.equal(Number.isNaN(wrap02(NaN)), true);
  assert.equal(Number.isFinite(wrap01(Infinity)), false);
  assert.equal(Number.isFinite(wrap02(Infinity)), false);
});
