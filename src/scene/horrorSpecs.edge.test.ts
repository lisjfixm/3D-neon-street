import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HORROR_ROOM_SPECS,
  HORROR_SCENE_IDS,
  getCameraRigLimits,
  isHorrorInteriorSceneId,
  isPositionInsideRoom,
  kelvinToMutedLampHex,
} from './horrorSpecs';
import { SceneId } from './types';

test('isHorrorInteriorSceneId matches exactly the six horror rooms and rejects every outdoor id', () => {
  for (const id of HORROR_SCENE_IDS) {
    assert.equal(isHorrorInteriorSceneId(id), true, `${id} should be a horror interior`);
  }
  const outdoorIds: SceneId[] = [
    'street',
    'rooftop',
    'canal',
    'station',
    'dock',
    'skybar',
    'garage',
    'village',
    'konbini',
    'boardwalk',
    'cinema',
    'gasstation',
    'courtyard',
    'riverside',
    'overpass',
    'library',
    'terminal',
    'market',
  ];
  for (const id of outdoorIds) {
    assert.equal(isHorrorInteriorSceneId(id), false, `${id} must not be a horror interior`);
  }
});

test('kelvinToMutedLampHex falls into the warm band for non-positive / low Kelvin values', () => {
  assert.equal(kelvinToMutedLampHex(0), 0xe5ae6c);
  assert.equal(kelvinToMutedLampHex(-273), 0xe5ae6c);
  // Clinical green tint overrides the banding even at a very high Kelvin.
  assert.equal(kelvinToMutedLampHex(8000, true), 0xc6dec4);
});

test('isPositionInsideRoom applies the default 0.12m margin on a long narrow room', () => {
  const z32 = HORROR_ROOM_SPECS.z32; // depth 6.0, width 3.5, ceiling 2.7
  // Centre eye-height point is inside with the default margin.
  assert.equal(isPositionInsideRoom([0, 1.7, 0], z32), true);

  // A point on the raw front/back wall centreline is pushed out by the margin.
  assert.equal(isPositionInsideRoom([0, 1.7, z32.depth * 0.5], z32), false);
  assert.equal(isPositionInsideRoom([0, 1.7, -z32.depth * 0.5], z32), false);

  // Raw side wall and ceiling likewise excluded by the default clearance.
  assert.equal(isPositionInsideRoom([z32.width * 0.5, 1.7, 0], z32), false);
  assert.equal(isPositionInsideRoom([0, z32.ceilingHeight, 0], z32), false);
  assert.equal(isPositionInsideRoom([0, 0, 0], z32), false);
});

test('getCameraRigLimits returns the compact interior rig for horror and the wide outdoor rig otherwise', () => {
  for (const id of HORROR_SCENE_IDS) {
    const rig = getCameraRigLimits(id);
    assert.equal(rig.near, 0.06);
    assert.equal(rig.far, 90);
    assert.ok(rig.minDistance < 1.0);
    assert.ok(rig.maxDistance < 20);
    assert.ok(rig.maxPolarAngle > Math.PI * 0.5);
  }

  const outdoor = getCameraRigLimits('street');
  assert.equal(outdoor.near, 0.25);
  assert.equal(outdoor.far, 340);
  assert.equal(outdoor.minDistance, 4.5);
  assert.ok(outdoor.maxDistance > 70);
  assert.ok(outdoor.maxPolarAngle < Math.PI * 0.5);

  // Garage / library are indoor but not horror, so they still take the outdoor rig profile.
  for (const id of ['garage', 'library'] as SceneId[]) {
    const rig = getCameraRigLimits(id);
    assert.equal(rig.near, 0.25);
    assert.equal(rig.far, 340);
  }
});
