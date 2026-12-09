import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  getStreetFrame,
  getStreetOffsetPoint,
  STORY_HEIGHT,
  GROUND_STORY_HEIGHT,
  CURB_HEIGHT,
  ROAD_WIDTH,
  SIDEWALK_WIDTH,
} from './streetCurve';

const vecFinite = (v: THREE.Vector3): boolean =>
  Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);

test('street scale constants keep the architectural reference ratios', () => {
  assert.equal(STORY_HEIGHT, 3.6);
  assert.equal(GROUND_STORY_HEIGHT, 3.8);
  assert.equal(CURB_HEIGHT, 0.22);
  // Sidewalk sits inside the road width envelope.
  assert.ok(SIDEWALK_WIDTH < ROAD_WIDTH);
  assert.ok(CURB_HEIGHT < STORY_HEIGHT);
});

test('getStreetFrame endpoint t=0 matches the first control point and stays flat on Y', () => {
  const frame = getStreetFrame(0);
  assert.ok(vecFinite(frame.position));
  // First control point: (-12.5, 0, 26.0).
  assert.ok(Math.abs(frame.position.x + 12.5) < 1e-6);
  assert.ok(Math.abs(frame.position.z - 26.0) < 1e-6);
  assert.equal(frame.position.y, 0);
  // Tangent and right lie flat on the XZ plane.
  assert.ok(Math.abs(frame.tangent.y) < 1e-6);
  assert.ok(Math.abs(frame.right.y) < 1e-6);
});

test('getStreetOffsetPoint defaults the height to 0 and mirrors lateral offsets', () => {
  const center = getStreetFrame(0.5);
  const positive = getStreetOffsetPoint(0.5, 2.4);
  const negative = getStreetOffsetPoint(0.5, -2.4);

  assert.equal(positive.position.y, 0);
  // Both offsets sit 2.4m from the centreline on opposite sides.
  assert.ok(
    Math.abs(positive.position.clone().sub(center.position).dot(center.right) - 2.4) < 1e-5,
  );
  assert.ok(
    Math.abs(negative.position.clone().sub(center.position).dot(center.right) + 2.4) < 1e-5,
  );
  // Symmetric offsets are equidistant from the centreline.
  assert.ok(Math.abs(positive.position.distanceTo(center.position) - negative.position.distanceTo(center.position)) < 1e-5);
});

test('getStreetFrame keeps an orthonormal basis along the full sampled curve', () => {
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const frame = getStreetFrame(t);
    assert.ok(vecFinite(frame.position));
    assert.ok(Math.abs(frame.tangent.length() - 1) < 1e-6);
    assert.ok(Math.abs(frame.right.length() - 1) < 1e-6);
    assert.ok(Math.abs(frame.tangent.dot(frame.right)) < 1e-6);
    // right should be tangent x up: its horizontal orientation is consistent.
    const cross = new THREE.Vector3().crossVectors(frame.tangent, new THREE.Vector3(0, 1, 0));
    assert.ok(frame.right.distanceTo(cross.normalize()) < 1e-6);
  }
});
