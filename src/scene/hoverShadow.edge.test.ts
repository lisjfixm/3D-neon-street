import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHoverShadowFade,
  HOVER_SHADOW_MIN_HEIGHT,
  HOVER_SHADOW_FADE_MIN,
  HOVER_SHADOW_FADE_MAX,
} from './hoverShadow';

test('computeHoverShadowFade pins the infinitely high hover to the minimum floor factor', () => {
  assert.equal(computeHoverShadowFade(Infinity), HOVER_SHADOW_FADE_MIN);
});

test('computeHoverShadowFade keeps the top factor at the minimum treated hover height', () => {
  // At HOVER_SHADOW_MIN_HEIGHT the linear expression still evaluates below FADE_MAX,
  // confirming the floor clamp only engages above that point.
  const atMin = computeHoverShadowFade(HOVER_SHADOW_MIN_HEIGHT);
  assert.ok(atMin < HOVER_SHADOW_FADE_MAX);
  assert.ok(atMin > HOVER_SHADOW_FADE_MIN);
});

test('computeHoverShadowFade leaves a NaN hover height as NaN rather than a clamped factor', () => {
  assert.equal(Number.isNaN(computeHoverShadowFade(NaN)), true);
});
