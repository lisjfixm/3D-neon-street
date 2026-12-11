import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDroneDockCycleState,
  computeHoloBillboardSweepState,
  computeHorrorServerBlinkState,
  computeHoverbikePatrolState,
  computeNightMarketSteamState,
} from './acts/v25ActsPhase';
import {
  HERO_MODEL_CATALOG,
  MODEL_VERSIONS,
  filterHeroModels,
} from './modelCatalog';
import { CINEMATIC_MOOD_BUNDLES, getCinematicMoodBundle } from './cinematicBundles';
import {
  COLOR_FILTERS,
  COMPOSITION_GUIDES,
  getColorFilterCss,
  parseUrlHashState,
} from './photoStudio';
import { evaluatePhotoMissions } from './photoMissions';
import {
  DEFAULT_EXPLORATION_PROGRESS,
  EXPLORATION_BADGES,
  evaluateUnlockedBadges,
  sanitizeExplorationProgress,
} from './explorationData';

test('v25ActsPhase pure math functions stay bounded and safe on NaN/Infinity', () => {
  for (const t of [0, 0.5, 4.2, 99.9, -3.1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    const bike = computeHoverbikePatrolState(t, 5.0, 0.4);
    assert.ok(Number.isFinite(bike.offsetZ) && Math.abs(bike.offsetZ) <= 2.51);
    assert.ok(Number.isFinite(bike.hoverY) && Math.abs(bike.hoverY) <= 0.1);
    assert.ok(Number.isFinite(bike.bankRad) && Math.abs(bike.bankRad) <= 0.2);

    const drone = computeDroneDockCycleState(t, 2.4, 0.2);
    assert.ok(Number.isFinite(drone.liftY) && drone.liftY >= 0 && drone.liftY <= 2.41);
    assert.ok(Number.isFinite(drone.rotorAngle));
    assert.ok(Number.isFinite(drone.padScale) && drone.padScale >= 0.85 && drone.padScale <= 1.05);

    const holo = computeHoloBillboardSweepState(t, 0.3);
    assert.ok(Number.isFinite(holo.ringAYaw) && Number.isFinite(holo.ringBYaw));
    assert.ok(Number.isFinite(holo.scanOffsetY) && Math.abs(holo.scanOffsetY) <= 0.7);

    const steam = computeNightMarketSteamState(t, 0.1);
    assert.equal(steam.plumeOffsetsY.length, 3);
    assert.ok(steam.plumeOffsetsY.every((y) => Number.isFinite(y) && y >= 0 && y <= 0.86));
    assert.ok(Number.isFinite(steam.lanternSwayRad) && Math.abs(steam.lanternSwayRad) <= 0.15);

    const srv = computeHorrorServerBlinkState(t, 6, 0.5);
    assert.equal(srv.ledScales.length, 6);
    assert.ok(Number.isFinite(srv.reelAngle));
    assert.ok(srv.ledScales.every((s) => Number.isFinite(s) && s >= 0.4 && s <= 1.3));
  }
});

test('HERO_MODEL_CATALOG exposes 50 unique models and version + category + query filtering', () => {
  assert.equal(HERO_MODEL_CATALOG.length, 50);
  const ids = new Set(HERO_MODEL_CATALOG.map((m) => m.id));
  assert.equal(ids.size, 50);
  assert.equal(MODEL_VERSIONS.length, 6);

  const v25Only = filterHeroModels('all', '', 'v2.5');
  assert.equal(v25Only.length, 10);
  assert.ok(v25Only.every((m) => m.version === 'v2.5'));

  const v25Horror = filterHeroModels('horror', '', 'v2.5');
  assert.equal(v25Horror.length, 2);

  const searchKoi = filterHeroModels('all', '錦鯉', 'v2.5');
  assert.equal(searchKoi.length, 1);
  assert.equal(searchKoi[0].id, 'neon-koi-pond-pavilion');
});

test('v2.5 cinematic bundles (6), photoStudio (7 guides / 8 filters) & safe hash fallback', () => {
  assert.equal(CINEMATIC_MOOD_BUNDLES.length, 6);
  assert.ok(getCinematicMoodBundle('cyber_tokyo_rain'));
  assert.ok(getCinematicMoodBundle('ghost_neon_lab'));

  assert.equal(COMPOSITION_GUIDES.length, 7);
  assert.ok(COMPOSITION_GUIDES.some((g) => g.id === 'diagonal'));

  assert.equal(COLOR_FILTERS.length, 8);
  assert.ok(COLOR_FILTERS.some((f) => f.id === 'emerald_matrix'));
  assert.notEqual(getColorFilterCss('emerald_matrix'), 'none');

  const parsed = parseUrlHashState('#scene=street&filter=emerald_matrix&fov=35&tod=22.5');
  assert.equal(parsed.filter, 'emerald_matrix');
  assert.equal(parsed.fov, 35);
  assert.equal(parsed.tod, 22.5);

  const badParsed = parseUrlHashState('#scene=unknown&filter=nonexistent');
  assert.equal(badParsed.sceneId, undefined);
  assert.equal(badParsed.filter, undefined);
});

test('v2.5 exploration progress sanitization, 10 missions & 28 pure-SVG badges', () => {
  assert.equal(EXPLORATION_BADGES.length, 28);

  const sanitized = sanitizeExplorationProgress({
    randomJumpsCount: 3.9,
    modelsInspectedCount: -5,
  });
  assert.equal(sanitized.randomJumpsCount, 3);
  assert.equal(sanitized.modelsInspectedCount, 0);

  const prog = {
    ...DEFAULT_EXPLORATION_PROGRESS,
    galleryOpened: true,
    randomJumpsCount: 2,
    modelsInspectedCount: 6,
  };
  const missions = evaluatePhotoMissions(prog, 0);
  assert.equal(missions.length, 10);
  assert.ok(missions.find((m) => m.id === 'mission-random-explorer')?.completed);
  assert.ok(missions.find((m) => m.id === 'mission-model-connoisseur')?.completed);

  const badges = evaluateUnlockedBadges(prog);
  assert.ok(badges.includes('random-hopper'));
  assert.ok(badges.includes('gallery-curator'));
});
