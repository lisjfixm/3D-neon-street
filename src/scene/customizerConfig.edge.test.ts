import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CUSTOMIZABLE_SCENE_IDS,
  CUSTOM_ACCENT_PALETTES,
  DEFAULT_SCENE_CUSTOMIZATIONS,
  cloneDefaultCustomizations,
  getPaletteColors,
  isCustomizationModified,
  sanitizeCustomization,
} from './customizerConfig';

test('sanitizeCustomization resolves each scene against its own default on an unknown payload', () => {
  for (const id of CUSTOMIZABLE_SCENE_IDS) {
    const fromNull = sanitizeCustomization(id, null);
    assert.deepEqual(fromNull, DEFAULT_SCENE_CUSTOMIZATIONS[id]);

    const fromEmpty = sanitizeCustomization(id, {});
    assert.deepEqual(fromEmpty, DEFAULT_SCENE_CUSTOMIZATIONS[id]);

    const fromUnknown = sanitizeCustomization(id, {
      heroSignStyle: 'ghost_sign',
      accentPalette: 'ghost_palette',
      streetKit: 'ghost_kit',
      atmosphereAddon: 'ghost_atmo',
    });
    assert.deepEqual(fromUnknown, DEFAULT_SCENE_CUSTOMIZATIONS[id]);
  }
});

test('sanitizeCustomization passes every valid choice through unchanged', () => {
  const valid = sanitizeCustomization('konbini', {
    heroSignStyle: 'prism_frame',
    accentPalette: 'emerald_cyber',
    streetKit: 'ramen_cart',
    atmosphereAddon: 'motes_mist',
  });
  assert.equal(valid.heroSignStyle, 'prism_frame');
  assert.equal(valid.accentPalette, 'emerald_cyber');
  assert.equal(valid.streetKit, 'ramen_cart');
  assert.equal(valid.atmosphereAddon, 'motes_mist');
});

test('isCustomizationModified flags a flip on any single field and nothing else', () => {
  const sibling: Record<keyof typeof DEFAULT_SCENE_CUSTOMIZATIONS.street, string[]> = {
    heroSignStyle: ['cyber_wings', 'prism_frame', 'retro_vertical'],
    accentPalette: ['magenta_cyan', 'amber_gold', 'ice_violet', 'emerald_cyber'],
    streetKit: ['ramen_cart', 'vending_bike', 'lounge_planter'],
    atmosphereAddon: ['motes_mist', 'rain_leaves', 'steam_pennants'],
  };
  for (const id of CUSTOMIZABLE_SCENE_IDS) {
    const def = DEFAULT_SCENE_CUSTOMIZATIONS[id];
    assert.equal(isCustomizationModified(id, { ...def }), false);

    for (const field of Object.keys(sibling) as Array<keyof typeof sibling>) {
      const alternatives = sibling[field].filter((v) => v !== def[field]);
      assert.ok(alternatives.length > 0);
      const flipped = { ...def, [field]: alternatives[0] };
      assert.equal(isCustomizationModified(id, flipped), true);
    }
  }
});

test('getPaletteColors resolves all palettes with matching swatch strings and positive hex values', () => {
  for (const palette of CUSTOM_ACCENT_PALETTES) {
    const resolved = getPaletteColors(palette.id);
    assert.equal(resolved.id, palette.id);
    assert.equal(resolved.swatchPrimary, `#${resolved.primaryHex.toString(16).padStart(6, '0')}`);
    assert.equal(resolved.swatchSecondary, `#${resolved.secondaryHex.toString(16).padStart(6, '0')}`);
    assert.ok(resolved.primaryHex > 0);
    assert.ok(resolved.secondaryHex > 0);
  }
});

test('cloneDefaultCustomizations deep-matches the frozen defaults for every scene', () => {
  const fresh = cloneDefaultCustomizations();
  for (const id of CUSTOMIZABLE_SCENE_IDS) {
    assert.deepEqual(fresh[id], DEFAULT_SCENE_CUSTOMIZATIONS[id]);
  }
});
