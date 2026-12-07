import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeHoverShadowFade,
  HOVER_SHADOW_MIN_HEIGHT,
  HOVER_SHADOW_FADE_MIN,
  HOVER_SHADOW_FADE_MAX,
  HOVER_SHADOW_FADE_RATE,
} from './hoverShadow';

test('computeHoverShadowFade holds a constant value at or below the minimum hover height', () => {
  const atMin = 1 - HOVER_SHADOW_MIN_HEIGHT * HOVER_SHADOW_FADE_RATE;
  for (const h of [0, -0.2, HOVER_SHADOW_MIN_HEIGHT]) {
    assert.ok(Math.abs(computeHoverShadowFade(h) - atMin) < 1e-12);
  }
});

test('computeHoverShadowFade fades linearly between the floor and the min factor', () => {
  const atMin = HOVER_SHADOW_MIN_HEIGHT;
  const mid = HOVER_SHADOW_MIN_HEIGHT + 1;
  const expectedMid = 1 - mid * HOVER_SHADOW_FADE_RATE;
  assert.ok(expectedMid > HOVER_SHADOW_FADE_MIN && expectedMid < HOVER_SHADOW_FADE_MAX);
  assert.ok(Math.abs(computeHoverShadowFade(mid) - expectedMid) < 1e-12);
  assert.ok(computeHoverShadowFade(mid) < computeHoverShadowFade(atMin));
});

test('computeHoverShadowFade clamps to the minimum factor for high hover', () => {
  for (const h of [6, 10, 50]) {
    assert.equal(computeHoverShadowFade(h), HOVER_SHADOW_FADE_MIN);
  }
});

test('computeHoverShadowFade output is always within the valid factor range', () => {
  for (let h = -1; h <= 12; h += 0.25) {
    const f = computeHoverShadowFade(h);
    assert.ok(f >= HOVER_SHADOW_FADE_MIN && f <= HOVER_SHADOW_FADE_MAX);
  }
});
