import assert from 'node:assert/strict';
import test from 'node:test';
import { wrap01, wrap02 } from './acts/actPhase';

const approx = (a: number, b: number) => Math.abs(a - b) < 1e-9;

test('wrap01 maps values into the half-open [0, 1) interval', () => {
  assert.equal(wrap01(0), 0);
  assert.equal(wrap01(1), 0);
  assert.equal(wrap01(0.5), 0.5);
  assert.ok(approx(wrap01(1.2), 0.2));
  assert.ok(approx(wrap01(-0.2), 0.8));
  for (let v = -3; v <= 3; v += 0.13) {
    const w = wrap01(v);
    assert.ok(w >= 0 && w < 1);
  }
});

test('wrap02 maps values into the half-open [0, 2) interval', () => {
  assert.equal(wrap02(0), 0);
  assert.equal(wrap02(2), 0);
  assert.equal(wrap02(1), 1);
  assert.equal(wrap02(2.5), 0.5);
  assert.equal(wrap02(-0.5), 1.5);
  for (let v = -4; v <= 4; v += 0.17) {
    const w = wrap02(v);
    assert.ok(w >= 0 && w < 2);
  }
});
