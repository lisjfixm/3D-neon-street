import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createDefaultViewName,
  formatCameraAngles,
  loadSavedCameraViews,
  persistSavedCameraViews,
} from './savedViewsStorage';
import { SavedCameraView, SceneId } from './types';

const STORAGE_KEY = 'lowpoly-night-saved-views-v1';

function makeView(id: string, sceneId: SceneId, name: string): SavedCameraView {
  return {
    id,
    name,
    sceneId,
    createdAt: 1700000000000,
    position: [1, 2, 3],
    target: [0, 1, 0],
    rotation: [0.1, 0.2, 0],
    fov: 55,
  };
}

function installLocalStorageStub() {
  const map = new Map<string, string>();
  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
      setItem: (key: string, value: string) => map.set(key, value),
      removeItem: (key: string) => map.delete(key),
    },
  };
  return map;
}

function uninstallLocalStorageStub() {
  delete (globalThis as { window?: unknown }).window;
}

test('formatCameraAngles wraps yaw into 0..359 and labels pitch direction', () => {
  assert.deepEqual(formatCameraAngles([0, Math.PI / 2, 0]), {
    yawDeg: 90,
    pitchLabel: '水平 0°',
  });
  // Negative yaw wraps around to the equivalent positive bearing.
  assert.equal(formatCameraAngles([0, -Math.PI / 2, 0]).yawDeg, 270);
  assert.equal(formatCameraAngles([0.2, 0, 0]).pitchLabel, '仰角 11°');
  assert.equal(formatCameraAngles([-0.2, 0, 0]).pitchLabel, '俯角 11°');
});

test('createDefaultViewName numbers views per scene and skips taken names', () => {
  assert.equal(createDefaultViewName('street', []), '霓虹街景 視角 1');

  const oneExisting = [makeView('v1', 'street', '霓虹街景 視角 1')];
  assert.equal(createDefaultViewName('street', oneExisting), '霓虹街景 視角 2');

  // Count alone would suggest 3, and both 1 and 2 are already taken.
  const taken = [
    makeView('v1', 'street', '霓虹街景 視角 1'),
    makeView('v2', 'street', '霓虹街景 視角 2'),
  ];
  assert.equal(createDefaultViewName('street', taken), '霓虹街景 視角 3');

  // Views from other scenes do not consume this scene's numbering.
  const otherScene = [makeView('v9', 'rooftop', '天台涼亭 視角 1')];
  assert.equal(createDefaultViewName('street', otherScene), '霓虹街景 視角 1');
});

test('persist then load round-trips valid saved views', () => {
  const map = installLocalStorageStub();
  try {
    const views = [makeView('v1', 'street', '街口'), makeView('v2', 'garage', '車庫')];
    persistSavedCameraViews(views);
    const loaded = loadSavedCameraViews();
    assert.equal(loaded.length, 2);
    assert.deepEqual(loaded.map((v) => v.name), ['街口', '車庫']);
    assert.ok(map.has(STORAGE_KEY));
  } finally {
    uninstallLocalStorageStub();
  }
});

test('loadSavedCameraViews drops malformed entries and non-array payloads', () => {
  installLocalStorageStub();
  const setRaw = (value: unknown) => {
    (globalThis as { window: { localStorage: { setItem: (k: string, v: string) => void } } })
      .window.localStorage.setItem(STORAGE_KEY, typeof value === 'string' ? value : JSON.stringify(value));
  };
  try {
    const valid = makeView('ok', 'street', '有效');
    const corrupt: SavedCameraView[] = [
      { ...valid, id: '' }, // empty id
      { ...valid, sceneId: 'not-a-scene' as SceneId }, // unknown scene
      { ...valid, fov: NaN }, // non-finite fov
      { ...valid, position: [1, 2] as unknown as [number, number, number] }, // short vec3
      { ...valid, target: [1, 2, Infinity] }, // non-finite target
    ];
    setRaw([valid, ...corrupt]);

    const loaded = loadSavedCameraViews();
    assert.equal(loaded.length, 1);
    assert.equal(loaded[0].id, 'ok');

    setRaw('{not-json');
    assert.deepEqual(loadSavedCameraViews(), []);

    setRaw({ foo: 1 });
    assert.deepEqual(loadSavedCameraViews(), []);
  } finally {
    uninstallLocalStorageStub();
  }
});

test('persistSavedCameraViews caps the stored list at the maximum', () => {
  installLocalStorageStub();
  try {
    const many = Array.from({ length: 60 }, (_, i) => makeView(`v${i}`, 'street', `視角 ${i}`));
    persistSavedCameraViews(many);
    assert.equal(loadSavedCameraViews().length, 48);
  } finally {
    uninstallLocalStorageStub();
  }
});
