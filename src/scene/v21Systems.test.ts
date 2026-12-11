import test from 'node:test';
import assert from 'node:assert/strict';
import { clampCameraNavPosition, computeAutoTourPose } from './cameraModes';
import { ATMOSPHERE_PRESETS, formatMeshDimensions, formatTriangleCount, getAtmospherePreset } from './atmospherePresets';
import {
  DEFAULT_EXPLORATION_PROGRESS,
  EXPLORATION_BADGES,
  EXPLORATION_LANDMARKS,
  evaluateUnlockedBadges,
  getLandmarksForScene,
  getPhotographerRank,
  loadExplorationProgress,
  persistExplorationProgress,
  sanitizeExplorationProgress,
} from './explorationData';
import { HORROR_ROOM_SPECS, HORROR_SCENE_IDS } from './horrorSpecs';
import { SCENE_CONFIGS, SceneId } from './types';
import { selectAudioProfile } from '../utils/ambientAudio';

test('clampCameraNavPosition keeps horror interior walks strictly inside room walls', () => {
  for (const id of HORROR_SCENE_IDS) {
    const spec = HORROR_ROOM_SPECS[id];
    const clamped = clampCameraNavPosition(id, 'walk', 99, 50, -99);
    assert.ok(Math.abs(clamped.x) < spec.width * 0.5);
    assert.ok(Math.abs(clamped.z) < spec.depth * 0.5);
    assert.ok(clamped.y >= 1.6 && clamped.y <= 1.75);
  }
});

test('computeAutoTourPose produces finite camera coordinates for all 24 scenes', () => {
  const allIds = Object.keys(SCENE_CONFIGS) as SceneId[];
  for (const id of allIds) {
    const pose = computeAutoTourPose(id, 4.2, 1);
    assert.ok(pose.position.every(Number.isFinite));
    assert.ok(pose.target.every(Number.isFinite));
  }
});

test('ATMOSPHERE_PRESETS defines 6 calibrated presets and formatting helpers handle edge values', () => {
  assert.equal(ATMOSPHERE_PRESETS.length, 6);
  const storm = getAtmospherePreset('cyber_storm');
  assert.equal(storm.id, 'cyber_storm');
  assert.ok((storm.settings.rainIntensity ?? 0) > 0.8);
  assert.equal(formatMeshDimensions(1.5, 2.25, 3), '1.50 × 2.25 × 3.00 m');
  assert.equal(formatTriangleCount(12450), '12.5k');
  assert.equal(formatTriangleCount(320), '320');
});

test('EXPLORATION_LANDMARKS covers all 24 scenes with 48 unique landmarks and 12 badges', () => {
  assert.equal(EXPLORATION_LANDMARKS.length, 48);
  assert.equal(EXPLORATION_BADGES.length, 28);
  const ids = new Set(EXPLORATION_LANDMARKS.map((l) => l.id));
  assert.equal(ids.size, 48);
  for (const sid of Object.keys(SCENE_CONFIGS) as SceneId[]) {
    assert.equal(getLandmarksForScene(sid).length, 2, `scene ${sid} should have 2 landmarks`);
  }
});

test('evaluateUnlockedBadges & exploration storage round-trip and reject corrupt entries', () => {
  const mem = new Map<string, string>();
  const store = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };
  const prog = {
    ...DEFAULT_EXPLORATION_PROGRESS,
    discoveredLandmarkIds: ['lm-street-1', 'lm-street-2', 'lm-rooftop-1', 'lm-rooftop-2', 'lm-canal-1'],
    visitedSceneIds: [...HORROR_SCENE_IDS],
    inspectedCount: 4,
    screenshotsTaken: 1,
    highPolyUsed: true,
  };
  persistExplorationProgress(prog, store);
  const loaded = loadExplorationProgress(store);
  assert.deepEqual(loaded.discoveredLandmarkIds, prog.discoveredLandmarkIds);

  const badges = evaluateUnlockedBadges(loaded);
  assert.ok(badges.includes('first-scan'));
  assert.ok(badges.includes('scout-5'));
  assert.ok(badges.includes('horror-agent'));
  assert.ok(badges.includes('inspector-pro'));
  assert.ok(badges.includes('highpoly-fan'));
  assert.ok(badges.includes('shutterbug'));
  assert.equal(getPhotographerRank(48), 'S 級 · 霓虹總建築師');

  const sanitized = sanitizeExplorationProgress({
    discoveredLandmarkIds: ['lm-street-1', 'invalid-id', 123],
    visitedSceneIds: ['street', 'nope'],
    inspectedCount: -5,
  });
  assert.deepEqual(sanitized.discoveredLandmarkIds, ['lm-street-1']);
  assert.deepEqual(sanitized.visitedSceneIds, ['street']);
  assert.equal(sanitized.inspectedCount, 0);
});

test('selectAudioProfile routes horror rooms and neon city scenes accurately', () => {
  assert.equal(selectAudioProfile('z30'), 'horror_facility');
  assert.equal(selectAudioProfile('z43'), 'horror_facility');
  assert.equal(selectAudioProfile('street'), 'neon_city');
  assert.equal(selectAudioProfile('courtyard'), 'neon_city');
});
