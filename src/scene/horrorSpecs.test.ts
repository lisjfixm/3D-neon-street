import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HORROR_ROOM_SPECS,
  HORROR_SCENE_IDS,
  getCameraRigLimits,
  isHorrorInteriorSceneId,
  isPositionInsideRoom,
  kelvinToMutedLampHex,
  verticalToHorizontalFovDeg,
} from './horrorSpecs';
import { SCENE_CONFIGS } from './types';

test('HORROR_SCENE_IDS defines all 6 institutional rooms with exact requested dimensions', () => {
  assert.deepEqual([...HORROR_SCENE_IDS], ['z30', 'z32', 'z35', 'z38', 'z40', 'z43']);
  assert.equal(isHorrorInteriorSceneId('z30'), true);
  assert.equal(isHorrorInteriorSceneId('z43'), true);
  assert.equal(isHorrorInteriorSceneId('street'), false);
  assert.equal(isHorrorInteriorSceneId('courtyard'), false);

  assert.deepEqual(
    [HORROR_ROOM_SPECS.z30.width, HORROR_ROOM_SPECS.z30.depth, HORROR_ROOM_SPECS.z30.ceilingHeight],
    [3.5, 3.0, 2.7],
  );
  assert.deepEqual(
    [HORROR_ROOM_SPECS.z32.width, HORROR_ROOM_SPECS.z32.depth, HORROR_ROOM_SPECS.z32.ceilingHeight],
    [3.5, 6.0, 2.7],
  );
  assert.deepEqual(
    [HORROR_ROOM_SPECS.z35.width, HORROR_ROOM_SPECS.z35.depth, HORROR_ROOM_SPECS.z35.ceilingHeight],
    [5.0, 4.0, 2.9],
  );
  assert.deepEqual(
    [HORROR_ROOM_SPECS.z38.width, HORROR_ROOM_SPECS.z38.depth, HORROR_ROOM_SPECS.z38.ceilingHeight],
    [5.0, 4.5, 2.9],
  );
  assert.deepEqual(
    [HORROR_ROOM_SPECS.z40.width, HORROR_ROOM_SPECS.z40.depth, HORROR_ROOM_SPECS.z40.ceilingHeight],
    [4.5, 4.0, 2.9],
  );
  assert.deepEqual(
    [HORROR_ROOM_SPECS.z43.width, HORROR_ROOM_SPECS.z43.depth, HORROR_ROOM_SPECS.z43.ceilingHeight],
    [3.0, 8.0, 3.4],
  );
});

test('all 6 horror hero cameras sit at 1.7m eye height inside room bounds with 68-72 deg 16:9 lens', () => {
  for (const id of HORROR_SCENE_IDS) {
    const spec = HORROR_ROOM_SPECS[id];
    const cfg = SCENE_CONFIGS[id];
    assert.ok(cfg, `Missing SCENE_CONFIGS entry for ${id}`);
    const hero = cfg.presets.hero;
    assert.equal(hero.position[1], 1.7, `${id} hero eye height must be 1.7m`);
    assert.equal(
      isPositionInsideRoom(hero.position, spec, 0.15),
      true,
      `${id} hero camera ${JSON.stringify(hero.position)} must sit inside room bounds`,
    );
    const hFov = verticalToHorizontalFovDeg(hero.fov, 16 / 9);
    assert.ok(
      hFov >= 68 && hFov <= 72.5,
      `${id} 16:9 horizontal FOV ${hFov.toFixed(1)} deg must stay within 68-72 deg lens lock`,
    );
  }
});

test('kelvinToMutedLampHex and getCameraRigLimits produce distinct calibrated institutional values', () => {
  assert.equal(kelvinToMutedLampHex(2700), 0xe5ae6c);
  assert.equal(kelvinToMutedLampHex(4000), 0xd6dfd8);
  assert.equal(kelvinToMutedLampHex(4200), 0xcfdbe2);
  assert.equal(kelvinToMutedLampHex(4500, true), 0xc6dec4);

  const horrorLimits = getCameraRigLimits('z30');
  const streetLimits = getCameraRigLimits('street');
  assert.ok(horrorLimits.minDistance < 1.0);
  assert.ok(horrorLimits.near < 0.1);
  assert.equal(streetLimits.minDistance, 4.5);
});

test('verticalToHorizontalFovDeg keeps identity at square aspect and widens with aspect', () => {
  // Square frame: horizontal FOV matches the vertical FOV.
  const square = verticalToHorizontalFovDeg(60, 1);
  assert.ok(Math.abs(square - 60) < 1e-9, `square hFOV ${square} must equal vFOV 60`);

  // 16:9 frame widens the horizontal FOV above the vertical one, and a wider
  // aspect yields a still wider horizontal FOV (monotonic, non-decreasing).
  const wide = verticalToHorizontalFovDeg(60, 16 / 9);
  assert.ok(wide > 60, `16:9 hFOV ${wide} must exceed vFOV 60`);
  const ultra = verticalToHorizontalFovDeg(60, 21 / 9);
  assert.ok(ultra >= wide - 1e-9, 'wider aspect must not shrink the horizontal FOV');

  // Zero / near-zero vertical FOV stays finite and non-negative.
  assert.equal(verticalToHorizontalFovDeg(0, 16 / 9), 0);
});

test('isPositionInsideRoom respects walls, floor, ceiling and the clearance margin', () => {
  const spec = HORROR_ROOM_SPECS.z30; // width 3.5, depth 3.0, ceiling 2.7

  // Centre of the room at eye height: comfortably inside.
  assert.equal(isPositionInsideRoom([0, 1.7, 0], spec, 0.12), true);

  // Pressed against a side wall or pushed past the front/back wall: outside.
  assert.equal(isPositionInsideRoom([spec.width * 0.5, 1.7, 0], spec, 0.12), false);
  assert.equal(isPositionInsideRoom([0, 1.7, spec.depth * 0.5], spec, 0.12), false);

  // Below the floor or above the ceiling: outside.
  assert.equal(isPositionInsideRoom([0, 0.05, 0], spec, 0.12), false);
  assert.equal(isPositionInsideRoom([0, spec.ceilingHeight, 0], spec, 0.12), false);

  // The clearance margin keeps a point just inside the raw wall out as well.
  const halfW = spec.width * 0.5 - 0.12;
  assert.equal(isPositionInsideRoom([halfW - 0.001, 1.7, 0], spec, 0.12), true);
  assert.equal(isPositionInsideRoom([halfW + 0.001, 1.7, 0], spec, 0.12), false);
});

test('kelvinToMutedLampHex resolves the 2900K and 4050K calibration boundaries', () => {
  // Warm tungsten band up to and including 2900K; cool fluorescent above it.
  assert.equal(kelvinToMutedLampHex(2899), 0xe5ae6c);
  assert.equal(kelvinToMutedLampHex(2900), 0xe5ae6c);
  assert.equal(kelvinToMutedLampHex(3000), 0xd6dfd8);
  // 4000K cool band up to and including 4050K; cold T8 above it.
  assert.equal(kelvinToMutedLampHex(4050), 0xd6dfd8);
  assert.equal(kelvinToMutedLampHex(4051), 0xcfdbe2);
  // Clinical green tint overrides the Kelvin banding entirely.
  assert.equal(kelvinToMutedLampHex(2700, true), 0xc6dec4);
  assert.equal(kelvinToMutedLampHex(6000, true), 0xc6dec4);
});
