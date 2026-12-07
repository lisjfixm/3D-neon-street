import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  getStreetFrame,
  getStreetOffsetPoint,
  ROAD_WIDTH,
  SIDEWALK_WIDTH,
  PEDESTRIAN_HEIGHT,
  CAR_LENGTH,
} from './streetCurve';

const vecFinite = (v: THREE.Vector3): boolean =>
  Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);

test('scale constants keep the architectural reference dimensions', () => {
  assert.equal(ROAD_WIDTH, 9.0);
  assert.equal(SIDEWALK_WIDTH, 3.2);
  assert.ok(PEDESTRIAN_HEIGHT > 1.0 && PEDESTRIAN_HEIGHT < 1.4);
  assert.equal(CAR_LENGTH, 4.3);
});

test('getStreetFrame clamps t to [0,1] and returns a finite orthonormal basis', () => {
  for (const t of [-0.5, 0, 0.25, 0.5, 0.75, 1, 1.5]) {
    const frame = getStreetFrame(t);
    assert.ok(vecFinite(frame.position), 'position must be finite');
    assert.ok(vecFinite(frame.tangent), 'tangent must be finite');
    assert.ok(vecFinite(frame.right), 'right normal must be finite');
    assert.ok(Math.abs(frame.tangent.length() - 1) < 1e-6, 'tangent normalized');
    assert.ok(Math.abs(frame.tangent.dot(frame.right)) < 1e-6, 'tangent perpendicular to right');
    assert.ok(Number.isFinite(frame.angleY));
  }
});

test('getStreetOffsetPoint applies lateral offset along the right normal and keeps height', () => {
  const center = getStreetFrame(0.5);
  const offset = getStreetOffsetPoint(0.5, 2.0, 1.5);
  const lateral = offset.position.clone().sub(center.position).dot(center.right);
  assert.ok(Math.abs(lateral - 2.0) < 1e-5, 'offset matches lateral distance');
  assert.equal(offset.position.y, 1.5);

  const onCenter = getStreetOffsetPoint(0.5, 0, 0);
  assert.ok(onCenter.position.distanceTo(center.position) < 1e-5, 'zero lateral stays on centerline');

  // Negative lateral shifts to the opposite side of the centerline.
  const left = getStreetOffsetPoint(0.5, -2.0, 0);
  assert.ok(left.position.clone().sub(center.position).dot(center.right) < 0);
});
