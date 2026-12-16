import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeChargingBarPulse,
  computeDeliveryBotPatrolState,
  computeHoloKoiSwimState,
  computeHorrorConsoleState,
  computeTramGlideOffset,
} from './acts/v24ActsPhase';
import { CINEMATIC_MOOD_BUNDLES, getCinematicMoodBundle } from './cinematicBundles';
import { HERO_MODEL_CATALOG, filterHeroModels } from './modelCatalog';
import {
  COLOR_FILTERS,
  COMPOSITION_GUIDES,
  buildUrlHashState,
  parseUrlHashState,
} from './photoStudio';
import { evaluatePhotoMissions } from './photoMissions';
import {
  DEFAULT_EXPLORATION_PROGRESS,
  EXPLORATION_BADGES,
  evaluateUnlockedBadges,
  sanitizeExplorationProgress,
} from './explorationData';

test('v24ActsPhase pure math functions stay bounded and safe on NaN/Infinity', () => {
  for (const t of [0, 1.25, 9.7, 42.3, Number.NaN, Number.POSITIVE_INFINITY]) {
    const tram = computeTramGlideOffset(t, 10, 0.5);
    assert.ok(Number.isFinite(tram.offset) && Math.abs(tram.offset) <= 5.01);
    assert.ok(Number.isFinite(tram.sparkScale) && tram.sparkScale >= 0.25 && tram.sparkScale <= 1.75);

    const koi = computeHoloKoiSwimState(t, 1.1);
    assert.ok(Number.isFinite(koi.x) && Math.abs(koi.x) <= 0.75);
    assert.ok(Number.isFinite(koi.z) && Math.abs(koi.z) <= 0.45);
    assert.ok(Number.isFinite(koi.tailYawRad) && Math.abs(koi.tailYawRad) <= 0.36);

    const bot = computeDeliveryBotPatrolState(t, 4, 0.2);
    assert.ok(Number.isFinite(bot.offset) && Math.abs(bot.offset) <= 2.01);
    assert.ok(Number.isFinite(bot.lidarYawRad));

    const pulse = computeChargingBarPulse(t, 0.4);
    assert.ok(Number.isFinite(pulse) && pulse >= 0.4 && pulse <= 1.01);

    const con = computeHorrorConsoleState(t, 0.7);
    assert.ok(Number.isFinite(con.reelAngleRad));
    assert.ok(Number.isFinite(con.strobeScale) && con.strobeScale >= 0.64 && con.strobeScale <= 1.31);
  }
});

test('CINEMATIC_MOOD_BUNDLES exposes 4 valid curated bundles', () => {
  assert.equal(CINEMATIC_MOOD_BUNDLES.length, 6);
  for (const b of CINEMATIC_MOOD_BUNDLES) {
    assert.equal(getCinematicMoodBundle(b.id)?.label, b.label);
    assert.ok(b.timeOfDayHour >= 0 && b.timeOfDayHour < 24);
    assert.ok(b.fov >= 24 && b.fov <= 85);
  }
  assert.equal(getCinematicMoodBundle('nonexistent'), undefined);
});

test('v2.4 catalog (40 models), photoStudio (6 guides / 7 filters / tod hash), 8 missions & 24 badges', () => {
  assert.equal(HERO_MODEL_CATALOG.length, 50);
  assert.equal(new Set(HERO_MODEL_CATALOG.map((m) => m.id)).size, 50);
  assert.ok(filterHeroModels('all', '叮叮電車').some((m) => m.id === 'cyber-tram-car'));
  assert.ok(filterHeroModels('horror', '停屍櫃').some((m) => m.id === 'horror-morgue-drawer-wall'));

  assert.equal(COMPOSITION_GUIDES.length, 7);
  assert.equal(COLOR_FILTERS.length, 8);

  const hash = buildUrlHashState({
    sceneId: 'street',
    quality: 'high',
    filter: 'hongkong_amber',
    fov: 38,
    tod: 18.5,
  });
  const parsed = parseUrlHashState(hash);
  assert.deepEqual(parsed, {
    sceneId: 'street',
    quality: 'high',
    filter: 'hongkong_amber',
    fov: 38,
    tod: 18.5,
  });

  assert.equal(EXPLORATION_BADGES.length, 28);
  const progress = sanitizeExplorationProgress({
    ...DEFAULT_EXPLORATION_PROGRESS,
    moodBundleUsed: true,
    specCopiedCount: 2,
    visitedSceneIds: [
      'street', 'rooftop', 'canal', 'skybar', 'market', 'overpass',
      'station', 'courtyard', 'boardwalk', 'dock', 'garage', 'village',
    ],
  });
  const badges = evaluateUnlockedBadges(progress);
  assert.ok(badges.includes('mood-stylist'));
  assert.ok(badges.includes('spec-analyst'));
  assert.ok(badges.includes('tram-watcher'));

  const missions = evaluatePhotoMissions(progress, 3);
  assert.equal(missions.length, 10);
  assert.equal(missions.find((m) => m.id === 'mission-mood-stylist')?.completed, true);
  assert.equal(missions.find((m) => m.id === 'mission-spec-archivist')?.completed, true);
});
