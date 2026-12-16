import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCryoPulseState,
  computeHelipadChaseIndex,
  computeHoverTaxiMotion,
  computeKobanGlobeYaw,
  computeMonorailShuttleOffset,
} from './acts/v23ActsPhase';
import {
  TIME_OF_DAY_PRESETS,
  evaluateTimeOfDayLighting,
  formatTimeOfDay,
  getTimeOfDayLabel,
  normalizeHour,
} from './timeOfDay';
import {
  MAX_STORYBOARD_KEYFRAMES,
  createPresetStoryboard,
  easeInOutCubic,
  loadStoryboards,
  persistStoryboards,
  sampleStoryboardPose,
} from './storyboardData';
import { evaluatePhotoMissions } from './photoMissions';
import {
  loadFavoriteScenes,
  persistFavoriteScenes,
  toggleFavoriteScene,
} from './favoritesStorage';
import { filterHeroModels, HERO_MODEL_CATALOG } from './modelCatalog';
import { buildUrlHashState, parseUrlHashState } from './photoStudio';
import { DEFAULT_EXPLORATION_PROGRESS, EXPLORATION_BADGES, evaluateUnlockedBadges } from './explorationData';
import { DEFAULT_LIGHTING_SETTINGS } from './types';

test('v23ActsPhase pure math functions stay bounded and safe on non-finite inputs', () => {
  const m = computeHoverTaxiMotion(2.5, 0.4);
  assert.ok(Math.abs(m.bobY) <= 0.25 && Math.abs(m.rollRad) <= 0.1 && m.thrusterScale > 0.5);
  assert.deepEqual(computeHoverTaxiMotion(Number.NaN), { bobY: 0, rollRad: 0, thrusterScale: 1 });

  const offset = computeMonorailShuttleOffset(5, 12, 20, 0);
  assert.ok(Math.abs(offset) <= 12.001);
  assert.equal(computeMonorailShuttleOffset(1, 10, 0), 0);

  const idx = computeHelipadChaseIndex(3.4, 8, 5);
  assert.ok(idx >= 0 && idx < 8);
  assert.equal(computeHelipadChaseIndex(Number.NaN, 8), 0);

  assert.equal(computeKobanGlobeYaw(Number.POSITIVE_INFINITY), 0);
  const cryo = computeCryoPulseState(1.2, 0.5);
  assert.ok(cryo.scanY >= 0.4 && cryo.scanY <= 2.1 && cryo.lampScale > 0.5);
});

test('timeOfDay 24-hour interpolation wraps cleanly and preserves rain/flicker sliders', () => {
  assert.equal(TIME_OF_DAY_PRESETS.length, 6);
  assert.equal(normalizeHour(-1), 23);
  assert.equal(formatTimeOfDay(7.5), '07:30');
  assert.equal(getTimeOfDayLabel(13), '陰雲正午');
  assert.equal(getTimeOfDayLabel(0.5), '深夜霓虹');

  const base = { ...DEFAULT_LIGHTING_SETTINGS, rainIntensity: 0.77, flickerIntensity: 0.42 };
  const noon = evaluateTimeOfDayLighting(12.5, base);
  const midnight = evaluateTimeOfDayLighting(0, base);
  assert.equal(noon.rainIntensity, 0.77);
  assert.equal(noon.flickerIntensity, 0.42);
  assert.ok(noon.ambientIntensity > midnight.ambientIntensity);
  assert.ok(midnight.neonGlowIntensity > noon.neonGlowIntensity);
});

test('storyboardData eases keyframes smoothly and persists safely to storage', () => {
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(1), 1);
  const frames = createPresetStoryboard('street');
  assert.equal(frames.length, 3);
  const mid = sampleStoryboardPose(frames, 0.5);
  assert.ok(mid !== null);
  assert.ok(Math.abs(mid!.position[0] - frames[1].pose.position[0]) < 1e-6);

  const mem = new Map<string, string>();
  const storage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };
  persistStoryboards({ street: frames }, storage);
  const loaded = loadStoryboards(storage);
  assert.equal(loaded.street?.length, 3);
  assert.equal(MAX_STORYBOARD_KEYFRAMES, 6);
});

test('photoMissions, favoritesStorage, 30-model search, and extended URL hash work cleanly', () => {
  assert.equal(HERO_MODEL_CATALOG.length, 50);
  assert.ok(filterHeroModels('all', 'v2.3').length === 10);
  assert.ok(filterHeroModels('vehicle', '計程車').length >= 1);

  const hash = buildUrlHashState({
    sceneId: 'rooftop',
    quality: 'high',
    atmosphere: 'cyber_storm',
    filter: 'noir_film',
    fov: 38,
  });
  const parsed = parseUrlHashState(hash);
  assert.equal(parsed.sceneId, 'rooftop');
  assert.equal(parsed.quality, 'high');
  assert.equal(parsed.atmosphere, 'cyber_storm');
  assert.equal(parsed.filter, 'noir_film');
  assert.equal(parsed.fov, 38);

  const favs = toggleFavoriteScene(toggleFavoriteScene([], 'street'), 'rooftop');
  const mem = new Map<string, string>();
  const storage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };
  persistFavoriteScenes(favs, storage);
  assert.deepEqual(loadFavoriteScenes(storage), ['street', 'rooftop']);

  const missions = evaluatePhotoMissions(
    { ...DEFAULT_EXPLORATION_PROGRESS, screenshotsTaken: 3, timeOfDayUsed: true, directorPlayed: true },
    3,
  );
  assert.equal(missions.length, 10);
  assert.equal(missions.filter((m) => m.completed).length, 4);
  assert.equal(EXPLORATION_BADGES.length, 28);
  const badges = evaluateUnlockedBadges({
    ...DEFAULT_EXPLORATION_PROGRESS,
    timeOfDayUsed: true,
    directorPlayed: true,
    favoritesCount: 3,
  });
  assert.ok(badges.includes('time-sculptor'));
  assert.ok(badges.includes('cinematic-director'));
  assert.ok(badges.includes('scene-collector'));
});
