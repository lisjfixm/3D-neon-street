import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBuoyWaveState,
  computeEmergencyBeaconAngle,
  computeHoloFloatState,
  computeRadarSweepAngle,
} from './acts/v22ActsPhase';
import { HERO_MODEL_CATALOG, filterHeroModels } from './modelCatalog';
import {
  COLOR_FILTERS,
  COMPOSITION_GUIDES,
  buildUrlHashState,
  getColorFilterCss,
  parseUrlHashState,
  verticalFovToFocalLengthMm,
} from './photoStudio';
import {
  createSpeedScoutRun,
  formatChallengeDuration,
  loadSpeedScoutStats,
  markSpeedScoutTarget,
  persistSpeedScoutStats,
} from './challengeData';

test('v22ActsPhase pure functions stay bounded and resilient against NaN/Infinity', () => {
  const holo = computeHoloFloatState(Number.NaN, 1);
  assert.equal(Number.isFinite(holo.ringYaw), true);
  assert.equal(Number.isFinite(holo.bobY), true);

  const buoy = computeBuoyWaveState(1.2, 0.5);
  assert.equal(Math.abs(buoy.pitchRad) <= 0.12, true);
  assert.equal(Math.abs(buoy.rollRad) <= 0.1, true);
  assert.equal(typeof buoy.beaconOn, 'boolean');

  for (let t = 0; t < 20; t += 0.7) {
    const yaw = computeRadarSweepAngle(t, 1.1, 0.2);
    assert.equal(yaw >= -1.1 && yaw <= 1.1, true);
    const angle = computeEmergencyBeaconAngle(t, 3.0, 0);
    assert.equal(angle >= 0 && angle < Math.PI * 2, true);
  }
});

test('HERO_MODEL_CATALOG exposes 30 unique sculpted models across all categories', () => {
  assert.equal(HERO_MODEL_CATALOG.length, 50);
  const ids = new Set(HERO_MODEL_CATALOG.map((m) => m.id));
  assert.equal(ids.size, 50);
  assert.equal(filterHeroModels('all').length, 50);
  assert.equal(filterHeroModels('horror').length, 10);
  assert.equal(filterHeroModels('vehicle').length, 8);
});

test('photoStudio guides, filters, focal-length math, and URL hash round-trip safely', () => {
  assert.equal(COMPOSITION_GUIDES.length, 7);
  assert.equal(COLOR_FILTERS.length, 8);
  assert.equal(getColorFilterCss('none'), 'none');
  assert.ok(getColorFilterCss('noir_film').includes('grayscale'));

  const mm50 = verticalFovToFocalLengthMm(27);
  assert.ok(mm50 >= 48 && mm50 <= 52);
  assert.equal(verticalFovToFocalLengthMm(Number.NaN), verticalFovToFocalLengthMm(48));

  const hash = buildUrlHashState({ sceneId: 'rooftop', quality: 'high', atmosphere: 'cyber_storm' });
  const parsed = parseUrlHashState(hash);
  assert.deepEqual(parsed, { sceneId: 'rooftop', quality: 'high', atmosphere: 'cyber_storm' });

  const malformed = parseUrlHashState('#scene=not_real&quality=ultra&atmo=unknown');
  assert.deepEqual(malformed, {});
});

test('Speed-Scout challenge tracks 3 targets, completion, duration format, and storage', () => {
  const run = createSpeedScoutRun('street', 1000, 7);
  assert.equal(run.targets.length, 3);
  assert.equal(run.targets[0].sceneId, 'street');

  const step1 = markSpeedScoutTarget(run, run.targets[0].id, 2500);
  assert.equal(step1.matched, true);
  assert.equal(step1.justCompleted, false);

  const step2 = markSpeedScoutTarget(step1.nextRun, run.targets[1].id, 4000);
  const step3 = markSpeedScoutTarget(step2.nextRun, run.targets[2].id, 6200);
  assert.equal(step3.justCompleted, true);
  assert.equal(step3.nextRun.finishedAtMs, 6200);
  assert.equal(formatChallengeDuration(65.4), '01:05.4');
  assert.equal(formatChallengeDuration(-5), '00:00.0');

  const mem = new Map<string, string>();
  const mockStore = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };
  persistSpeedScoutStats({ bestTimeSec: 18.4, completedRuns: 3 }, mockStore);
  assert.deepEqual(loadSpeedScoutStats(mockStore), { bestTimeSec: 18.4, completedRuns: 3 });
});
