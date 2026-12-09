import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CUSTOMIZABLE_SCENE_IDS,
  CUSTOM_ACCENT_PALETTES,
  DEFAULT_SCENE_CUSTOMIZATIONS,
  cloneDefaultCustomizations,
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

test('cloneDefaultCustomizations returns an isolated fresh copy of all three scenes', () => {
  const fresh = cloneDefaultCustomizations();
  assert.deepEqual(Object.keys(fresh).sort(), [...CUSTOMIZABLE_SCENE_IDS].sort());
  for (const id of CUSTOMIZABLE_SCENE_IDS) {
    assert.equal(isCustomizationModified(id, fresh[id]), false);
  }

  const clone = cloneDefaultCustomizations();
  // Mutating the clone must not leak back into the defaults or a second clone.
  clone.street.streetKit = 'vending_bike';
  clone.courtyard.atmosphereAddon = 'steam_pennants';
  const second = cloneDefaultCustomizations();
  assert.equal(second.street.streetKit, DEFAULT_SCENE_CUSTOMIZATIONS.street.streetKit);
  assert.equal(
    second.courtyard.atmosphereAddon,
    DEFAULT_SCENE_CUSTOMIZATIONS.courtyard.atmosphereAddon,
  );
});

test('getPaletteColors falls back to the first palette for an unknown id', () => {
  const fallback = getPaletteColors('does_not_exist' as never);
  assert.equal(fallback.id, CUSTOM_ACCENT_PALETTES[0].id);
  const real = getPaletteColors(CUSTOM_ACCENT_PALETTES[1].id);
  assert.equal(real.id, CUSTOM_ACCENT_PALETTES[1].id);
});

test('sanitizeCustomization rejects null/non-object payloads and unknown palette', () => {
  const fromNull = sanitizeCustomization('street', null);
  assert.deepEqual(fromNull, DEFAULT_SCENE_CUSTOMIZATIONS.street);

  const unknownPalette = sanitizeCustomization('street', { accentPalette: 'neon_ghost' });
  assert.equal(unknownPalette.accentPalette, DEFAULT_SCENE_CUSTOMIZATIONS.street.accentPalette);

  const unknownKit = sanitizeCustomization('street', { streetKit: 'hover_cart' });
  assert.equal(unknownKit.streetKit, DEFAULT_SCENE_CUSTOMIZATIONS.street.streetKit);
});
