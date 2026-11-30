import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CUSTOMIZABLE_SCENE_IDS,
  CUSTOM_ACCENT_PALETTES,
  DEFAULT_SCENE_CUSTOMIZATIONS,
  getPaletteColors,
  isCustomizableSceneId,
  isCustomizationModified,
  sanitizeCustomization,
} from './customizerConfig';

test('CUSTOMIZABLE_SCENE_IDS exposes exactly 3 flagship scenes and guards non-customizable IDs', () => {
  assert.equal(CUSTOMIZABLE_SCENE_IDS.length, 3);
  assert.equal(isCustomizableSceneId('street'), true);
  assert.equal(isCustomizableSceneId('konbini'), true);
  assert.equal(isCustomizableSceneId('courtyard'), true);
  assert.equal(isCustomizableSceneId('garage'), false);
  assert.equal(isCustomizableSceneId('library'), false);
});

test('sanitizeCustomization falls back cleanly on invalid or partial payloads', () => {
  const res = sanitizeCustomization('street', {
    heroSignStyle: 'invalid_style',
    accentPalette: 'amber_gold',
    streetKit: null,
    atmosphereAddon: 'rain_leaves',
  });
  assert.equal(res.heroSignStyle, DEFAULT_SCENE_CUSTOMIZATIONS.street.heroSignStyle);
  assert.equal(res.accentPalette, 'amber_gold');
  assert.equal(res.streetKit, DEFAULT_SCENE_CUSTOMIZATIONS.street.streetKit);
  assert.equal(res.atmosphereAddon, 'rain_leaves');
});

test('isCustomizationModified and getPaletteColors behave deterministically', () => {
  const def = { ...DEFAULT_SCENE_CUSTOMIZATIONS.courtyard };
  assert.equal(isCustomizationModified('courtyard', def), false);
  assert.equal(
    isCustomizationModified('courtyard', { ...def, streetKit: 'ramen_cart' }),
    true,
  );
  for (const p of CUSTOM_ACCENT_PALETTES) {
    const resolved = getPaletteColors(p.id);
    assert.equal(resolved.id, p.id);
    assert.ok(resolved.primaryHex > 0 && resolved.secondaryHex > 0);
  }
});
