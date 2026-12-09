import test from 'node:test';
import assert from 'node:assert/strict';
import { formatCameraAngles, createDefaultViewName } from './savedViewsStorage';
import { SavedCameraView, SceneId } from './types';

function makeView(id: string, sceneId: SceneId, name: string): SavedCameraView {
  return {
    id,
    name,
    sceneId,
    createdAt: 1700000000000,
    position: [1, 2, 3],
    target: [0, 1, 0],
    rotation: [0, 0, 0],
    fov: 55,
  };
}

test('formatCameraAngles wraps yaw across full turns and keeps the zero pitch label', () => {
  assert.equal(formatCameraAngles([0, Math.PI, 0]).yawDeg, 180);
  assert.equal(formatCameraAngles([0, 2 * Math.PI, 0]).yawDeg, 0);
  assert.equal(formatCameraAngles([0, 10 * Math.PI, 0]).yawDeg, 0);
  // Exact zero pitch resolves to the neutral label, not a directional one.
  assert.equal(formatCameraAngles([0, 0, 0]).pitchLabel, '水平 0°');
});

test('formatCameraAngles rounds pitch and yaw to the nearest degree', () => {
  // 0.0873 rad ≈ 5.001 deg; small angle stays labelled by its rounded sign.
  const up = formatCameraAngles([0.0873, 0, 0]);
  assert.equal(up.pitchLabel, '仰角 5°');
  const down = formatCameraAngles([-0.0873, 0, 0]);
  assert.equal(down.pitchLabel, '俯角 5°');
});

test('createDefaultViewName numbers from count+1 and skips taken collisions', () => {
  // Two street views exist; the next candidate starts at 3 and skips a taken slot.
  const existing = [
    makeView('v1', 'street', '霓虹街景 視角 1'),
    makeView('v3', 'street', '霓虹街景 視角 3'),
  ];
  assert.equal(createDefaultViewName('street', existing), '霓虹街景 視角 4');
});

test('createDefaultViewName starts numbering at 1 for an empty scene list', () => {
  assert.equal(createDefaultViewName('konbini', []), '雨夜超商 視角 1');
  assert.equal(createDefaultViewName('courtyard', []), '霓虹校園 視角 1');
});
