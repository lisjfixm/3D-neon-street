import * as THREE from 'three';

/**
 * Pure shadow-fade tuning for actors that hover above the ground (drones,
 * holo panels, overhead props). Kept in a standalone, side-effect-free module
 * so the height-to-opacity/scale mapping can be unit-tested without building a
 * full material library or a 3D world.
 */

/** Minimum treated hover height; anything closer is clamped to this. */
export const HOVER_SHADOW_MIN_HEIGHT = 0.25;

/** Lowest shadow opacity/scale factor once the actor is high above the floor. */
export const HOVER_SHADOW_FADE_MIN = 0.4;

/** Fullest shadow factor for an actor right near the floor. */
export const HOVER_SHADOW_FADE_MAX = 1;

/** How quickly the shadow fades per metre of extra hover height. */
export const HOVER_SHADOW_FADE_RATE = 0.12;

/**
 * Fade factor for a ground shadow given the actor's current hover height.
 * Lower actors cast a fuller, darker blob; higher actors shrink and fade
 * toward the minimum floor factor.
 */
export function computeHoverShadowFade(hoverHeight: number): number {
  const h = Math.max(HOVER_SHADOW_MIN_HEIGHT, hoverHeight);
  return THREE.MathUtils.clamp(
    1 - h * HOVER_SHADOW_FADE_RATE,
    HOVER_SHADOW_FADE_MIN,
    HOVER_SHADOW_FADE_MAX,
  );
}
