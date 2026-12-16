import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCctvPanAngle,
  computeSteamPuffState,
  computeTrafficSignalPhase,
} from './acts/v21ActsPhase';

test('computeTrafficSignalPhase cycles cleanly through green, amber, and red', () => {
  assert.equal(computeTrafficSignalPhase(0, 12, 0), 'green');
  assert.equal(computeTrafficSignalPhase(5.0, 12, 0), 'green');
  assert.equal(computeTrafficSignalPhase(6.0, 12, 0), 'amber');
  assert.equal(computeTrafficSignalPhase(8.5, 12, 0), 'red');
  assert.equal(computeTrafficSignalPhase(12.0, 12, 0), 'green');
  assert.equal(computeTrafficSignalPhase(Number.NaN, 12, 0), 'green');
});

test('computeCctvPanAngle stays within [-maxYawRad, maxYawRad] and handles non-finite inputs', () => {
  for (let t = 0; t < 20; t += 0.37) {
    const yaw = computeCctvPanAngle(t, 0.65, 0.55, 1.2);
    assert.ok(yaw >= -0.65 && yaw <= 0.65, `yaw out of bounds: ${yaw}`);
  }
  assert.equal(computeCctvPanAngle(Number.POSITIVE_INFINITY, 0.65), 0);
});

test('computeSteamPuffState returns bounded non-negative height, scale and opacity', () => {
  for (let slot = 0; slot < 6; slot++) {
    const st = computeSteamPuffState(1.23, slot, 6, 3.6, 2.2);
    assert.ok(st.y >= 0 && st.y <= 2.2);
    assert.ok(st.scale >= 0.35 && st.scale <= 1.75);
    assert.ok(st.opacity >= 0 && st.opacity <= 0.4);
  }
});
