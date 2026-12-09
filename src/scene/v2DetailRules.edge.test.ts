import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyV2Candidate,
  computeBuildingDetailPlan,
  resolveQualityVisibility,
} from './v2DetailRules';

const base = { w: 8, h: 9.5, d: 6, worldBottomY: 0 };

test('classifyV2Candidate rejects archWall candidates below minimum or above maximum dimensions', () => {
  // Below each minimum threshold.
  assert.equal(classifyV2Candidate({ bucket: 'archWall', ...base, h: 2.09 }), 'none');
  assert.equal(classifyV2Candidate({ bucket: 'archWall', ...base, w: 1.39 }), 'none');
  assert.equal(classifyV2Candidate({ bucket: 'archWall', ...base, d: 1.39 }), 'none');
  // Above each maximum threshold.
  assert.equal(classifyV2Candidate({ bucket: 'archWall', ...base, w: 30.1 }), 'none');
  assert.equal(classifyV2Candidate({ bucket: 'archWall', ...base, d: 30.1 }), 'none');
  assert.equal(classifyV2Candidate({ bucket: 'archWall', ...base, h: 32.1 }), 'none');
});

test('classifyV2Candidate rejects canopy, window, and post candidates on dimension boundaries', () => {
  // Canopy: too low / too tall / narrow plan / low mount / oversized footprint.
  assert.equal(
    classifyV2Candidate({ bucket: 'canopy', w: 4.5, h: 0.06, d: 2.2, worldBottomY: 2.8 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'canopy', w: 4.5, h: 0.86, d: 2.2, worldBottomY: 2.8 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'canopy', w: 1.5, h: 0.24, d: 2.2, worldBottomY: 2.8 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'canopy', w: 4.5, h: 0.24, d: 1.1, worldBottomY: 2.8 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'canopy', w: 4.5, h: 0.24, d: 2.2, worldBottomY: 1.54 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'canopy', w: 14, h: 0.24, d: 14, worldBottomY: 2.8 }),
    'none',
  );

  // Window: outside height band, too wide / too narrow horizontal span.
  assert.equal(
    classifyV2Candidate({ bucket: 'windowLit', w: 1.2, h: 0.37, d: 0.16, worldBottomY: 2.1 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'windowDark', w: 1.2, h: 4.01, d: 0.16, worldBottomY: 2.1 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'windowLit', w: 0.6, h: 1.1, d: 0.6, worldBottomY: 2.1 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'windowDark', w: 8.1, h: 1.1, d: 0.16, worldBottomY: 2.1 }),
    'none',
  );

  // Post: too short, over-thick in either axis, under-thin in either axis.
  assert.equal(
    classifyV2Candidate({ bucket: 'post', w: 0.18, h: 1.49, d: 0.18, worldBottomY: 0 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'post', w: 0.79, h: 4.8, d: 0.18, worldBottomY: 0 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'post', w: 0.18, h: 4.8, d: 0.79, worldBottomY: 0 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'post', w: 0.05, h: 4.8, d: 0.18, worldBottomY: 0 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'post', w: 0.18, h: 4.8, d: 0.05, worldBottomY: 0 }),
    'none',
  );
});

test('classifyV2Candidate rejects lampBulb, foliage, vehicle, and furniture on the other side of each rule', () => {
  // Lamp bulb: mount height / bulb height / horizontal ratio out of band.
  assert.equal(
    classifyV2Candidate({ bucket: 'lampBulb', w: 0.36, h: 0.1, d: 0.48, worldBottomY: 2.9 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'lampBulb', w: 0.36, h: 0.1, d: 0.48, worldBottomY: 6.9 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'lampBulb', w: 0.36, h: 0.37, d: 0.48, worldBottomY: 5.3 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'lampBulb', w: 0.12, h: 0.1, d: 0.12, worldBottomY: 5.3 }),
    'none',
  );
  // maxHoriz must be >= h * 1.4; a nearly cubic bulb fails this ratio.
  assert.equal(
    classifyV2Candidate({ bucket: 'lampBulb', w: 0.2, h: 0.18, d: 0.2, worldBottomY: 5.3 }),
    'none',
  );

  // Foliage: below / above the size band.
  assert.equal(classifyV2Candidate({ bucket: 'foliage', w: 0.41, h: 0.41, d: 0.41, worldBottomY: 0 }), 'none');
  assert.equal(classifyV2Candidate({ bucket: 'foliage', w: 6.3, h: 6.3, d: 6.3, worldBottomY: 0 }), 'none');

  // Vehicle: narrow footprint, too short, or too tall.
  assert.equal(
    classifyV2Candidate({ bucket: 'vehicle', w: 1.2, h: 0.9, d: 1.4, worldBottomY: 0.3 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'vehicle', w: 1.9, h: 0.41, d: 4.2, worldBottomY: 0.3 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'vehicle', w: 1.9, h: 2.61, d: 4.2, worldBottomY: 0.3 }),
    'none',
  );

  // Furniture: too short, too tall, narrow plan, or oversized footprint.
  assert.equal(
    classifyV2Candidate({ bucket: 'furniture', w: 1.5, h: 0.31, d: 0.65, worldBottomY: 0 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'furniture', w: 1.5, h: 4.41, d: 0.65, worldBottomY: 0 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'furniture', w: 0.41, h: 0.8, d: 0.65, worldBottomY: 0 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'furniture', w: 1.5, h: 0.8, d: 0.31, worldBottomY: 0 }),
    'none',
  );
  assert.equal(
    classifyV2Candidate({ bucket: 'furniture', w: 6.9, h: 0.8, d: 2.0, worldBottomY: 0 }),
    'none',
  );

  // Any bucket outside the recognized set routes to 'none'.
  assert.equal(classifyV2Candidate({ bucket: 'other', w: 5, h: 5, d: 5, worldBottomY: 0 }), 'none');
});

test('computeBuildingDetailPlan clamps stories to 1..5 and honours the plinth height band', () => {
  const stub = computeBuildingDetailPlan(2, 0.1, 2, 0, false, 0.5);
  assert.equal(stub.stories, 1);

  const tower = computeBuildingDetailPlan(6, 40, 6, 0, false, 0.5);
  assert.equal(tower.stories, 5);

  // Plinth: inclusive band [-0.9, 0.5].
  assert.equal(computeBuildingDetailPlan(3, 5, 3, -0.9, false, 0.5).hasPlinth, true);
  assert.equal(computeBuildingDetailPlan(3, 5, 3, 0.5, false, 0.5).hasPlinth, true);
  assert.equal(computeBuildingDetailPlan(3, 5, 3, -0.91, false, 0.5).hasPlinth, false);
  assert.equal(computeBuildingDetailPlan(3, 5, 3, 0.51, false, 0.5).hasPlinth, false);
});

test('computeBuildingDetailPlan keeps rooftop features off below each randVal threshold (inclusive boundary)', () => {
  // Dimensions qualify, but the random roll sits exactly on the threshold: strict > rules reject it.
  const tank = computeBuildingDetailPlan(5, 7.0, 4.0, 0, false, 0.52);
  assert.equal(tank.hasRooftopWaterTank, false);
  const mast = computeBuildingDetailPlan(4, 7.0, 4.0, 0, false, 0.36);
  assert.equal(mast.hasRooftopMast, false);
  const billboard = computeBuildingDetailPlan(6, 7.2, 5.2, 0, false, 0.58);
  assert.equal(billboard.hasRoofBillboard, false);
  const fireEscape = computeBuildingDetailPlan(5, 7.4, 4.6, 0, false, 0.44);
  assert.equal(fireEscape.hasFireEscape, false);
  const trim = computeBuildingDetailPlan(5, 3.4, 3.8, 0, false, 0.42);
  assert.equal(trim.hasRoofNeonTrim, false);

  // Rolls just above the same thresholds enable the qualifying features.
  assert.equal(computeBuildingDetailPlan(5, 7.0, 4.0, 0, false, 0.53).hasRooftopWaterTank, true);
  assert.equal(computeBuildingDetailPlan(4, 7.0, 4.0, 0, false, 0.37).hasRooftopMast, true);
  assert.equal(computeBuildingDetailPlan(6, 7.2, 5.2, 0, false, 0.59).hasRoofBillboard, true);
  assert.equal(computeBuildingDetailPlan(5, 7.4, 4.6, 0, false, 0.45).hasFireEscape, true);
  assert.equal(computeBuildingDetailPlan(5, 3.4, 3.8, 0, false, 0.43).hasRoofNeonTrim, true);
});

test('computeBuildingDetailPlan indoor mode disables rooftop/AC features even on tall wide blocks', () => {
  const indoor = computeBuildingDetailPlan(8, 12, 6, 0, true, 0.99);
  assert.equal(indoor.hasRooftopMechanical, false);
  assert.equal(indoor.hasRooftopWaterTank, false);
  assert.equal(indoor.hasRooftopMast, false);
  assert.equal(indoor.hasRoofBillboard, false);
  assert.equal(indoor.hasFireEscape, false);
  assert.equal(indoor.hasDownspout, false);
  assert.equal(indoor.wallAcCount, 0);
  assert.equal(indoor.hasRoofNeonTrim, false);
  // Pilasters and plinth are structural, still resolved indoors.
  assert.equal(indoor.hasPilasters, true);
  assert.equal(indoor.hasPlinth, true);
});

test('resolveQualityVisibility treats an unknown tier value as its active quality only when equal', () => {
  assert.equal(resolveQualityVisibility('low', 'low'), true);
  assert.equal(resolveQualityVisibility('high', 'high'), true);
  assert.equal(resolveQualityVisibility('unknown' as never, 'low'), false);
  assert.equal(resolveQualityVisibility('unknown' as never, 'high'), false);
});
