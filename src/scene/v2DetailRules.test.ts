import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyV2Candidate,
  computeBuildingDetailPlan,
  getSceneV2MoodConfig,
  resolveQualityVisibility,
} from './v2DetailRules';
import { SceneId } from './types';

test('classifyV2Candidate routes architectural structures, windows, posts, and props accurately', () => {
  assert.equal(
    classifyV2Candidate({ bucket: 'archWall', w: 8, h: 9.5, d: 6, worldBottomY: 0 }),
    'building',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'archWall', w: 0.8, h: 1.2, d: 0.8, worldBottomY: 0 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'canopy', w: 4.5, h: 0.24, d: 2.2, worldBottomY: 2.8 }),
    'canopy',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'windowLit', w: 1.2, h: 1.4, d: 0.16, worldBottomY: 2.1 }),
    'window',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'windowDark', w: 0.16, h: 1.1, d: 0.9, worldBottomY: 3.0 }),
    'window',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'post', w: 0.18, h: 4.8, d: 0.18, worldBottomY: 0 }),
    'post',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'foliage', w: 1.6, h: 1.8, d: 1.5, worldBottomY: 0.4 }),
    'foliage',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'vehicle', w: 1.9, h: 0.9, d: 4.2, worldBottomY: 0.3 }),
    'vehicle',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'furniture', w: 1.5, h: 0.8, d: 0.65, worldBottomY: 0 }),
    'furniture',
  );
  // Streetlamp downward-facing diffuser bulb
  assert.equal(
    classifyV2Candidate({ bucket: 'lampBulb', w: 0.36, h: 0.1, d: 0.48, worldBottomY: 5.33 }),
    'lampBulb',
  );
  // Reject tiny string-light bulb, vertical clock emblem, and low ground light
  assert.equal(
    classifyV2Candidate({ bucket: 'lampBulb', w: 0.17, h: 0.17, d: 0.17, worldBottomY: 4.1 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'lampBulb', w: 0.92, h: 0.92, d: 0.2, worldBottomY: 6.2 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'lampBulb', w: 0.42, h: 0.12, d: 0.22, worldBottomY: 1.4 }),
    'none',
  );
});

test('computeBuildingDetailPlan enables rooftop HVAC, conduits, and AC units only on outdoor multi-story buildings', () => {
  const outdoorTower = computeBuildingDetailPlan(8.0, 11.2, 6.2, 0.0, false, 0.72);
  assert.equal(outdoorTower.stories, 3);
  assert.equal(outdoorTower.hasPilasters, true);
  assert.equal(outdoorTower.hasPlinth, true);
  assert.equal(outdoorTower.hasRooftopMechanical, true);
  assert.equal(outdoorTower.hasRooftopWaterTank, true);
  assert.equal(outdoorTower.hasRooftopMast, true);
  assert.equal(outdoorTower.hasRoofBillboard, true);
  assert.equal(outdoorTower.hasFireEscape, true);
  assert.equal(outdoorTower.hasDownspout, true);
  assert.equal(outdoorTower.wallAcCount, 2);
  assert.equal(outdoorTower.hasRoofNeonTrim, true);

  const indoorWall = computeBuildingDetailPlan(8.0, 7.5, 5.0, 0.0, true, 0.9);
  assert.equal(indoorWall.hasRooftopMechanical, false);
  assert.equal(indoorWall.hasRooftopWaterTank, false);
  assert.equal(indoorWall.hasRooftopMast, false);
  assert.equal(indoorWall.hasRoofBillboard, false);
  assert.equal(indoorWall.hasFireEscape, false);
  assert.equal(indoorWall.hasDownspout, false);
  assert.equal(indoorWall.wallAcCount, 0);
  assert.equal(indoorWall.hasRoofNeonTrim, false);
});

test('resolveQualityVisibility cleanly isolates Version 1 low-poly and Version 2 high-poly meshes', () => {
  assert.equal(resolveQualityVisibility(undefined, 'low'), true);
  assert.equal(resolveQualityVisibility(undefined, 'high'), true);
  assert.equal(resolveQualityVisibility('both', 'low'), true);
  assert.equal(resolveQualityVisibility('both', 'high'), true);
  assert.equal(resolveQualityVisibility('low', 'low'), true);
  assert.equal(resolveQualityVisibility('low', 'high'), false);
  assert.equal(resolveQualityVisibility('high', 'low'), false);
  assert.equal(resolveQualityVisibility('high', 'high'), true);
});

test('getSceneV2MoodConfig returns valid mood grading for all 24 scenes', () => {
  const allScenes: SceneId[] = [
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
    'z30',
    'z32',
    'z35',
    'z38',
    'z40',
    'z43',
  ];
  const horrorSet = new Set<SceneId>(['z30', 'z32', 'z35', 'z38', 'z40', 'z43']);

  for (const id of allScenes) {
    const mood = getSceneV2MoodConfig(id);
    assert.ok(mood.moteCount >= 100 && mood.moteCount <= 200);
    if (horrorSet.has(id)) {
      assert.equal(mood.isIndoor, true);
      assert.equal(mood.rainStreakCount, 0);
      assert.ok(mood.exposure >= 0.9 && mood.exposure <= 0.98);
      assert.ok(mood.bloomMultiplier <= 0.85);
    } else {
      assert.ok(mood.exposure >= 1.0 && mood.exposure <= 1.15);
      assert.ok(mood.coolRimIntensity > 0 && mood.warmCrossIntensity > 0);
      assert.equal(mood.isIndoor, id === 'garage' || id === 'library');
      if (mood.isIndoor) {
        assert.equal(mood.rainStreakCount, 0);
      } else {
        assert.ok(mood.rainStreakCount >= 600);
      }
    }
  }
});
