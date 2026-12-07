import * as THREE from 'three';
import type { SceneMaterialLibrary } from '../materials';
import type { ActHandle } from './actHandle';
import { wrap01 } from './actPhase';

export interface WaterRippleOptions {
  /** Water-surface anchor point; rings expand around this position. */
  base: THREE.Vector3;
  seed?: number;
  /** Seconds for one ring to expand and fade out. */
  period?: number;
  /** Number of staggered concentric rings. */
  rings?: number;
  colorHex?: number;
}

/**
 * A small set of concentric additive rings expanding over the water surface,
 * staggered on a loop. Each ring owns a cloned additive material so its fade
 * stays independent; the clones are released with the world on disposal.
 */
export function createWaterRipple(
  _mats: SceneMaterialLibrary,
  opts: WaterRippleOptions,
): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;

  const seed = opts.seed ?? 0;
  const period = opts.period ?? 5;
  const ringCount = opts.rings ?? 3;
  const color = opts.colorHex ?? 0x9fdcff;

  const ringGeo = new THREE.RingGeometry(0.12, 0.2, 24);
  ringGeo.rotateX(-Math.PI / 2);

  const rings: THREE.Mesh[] = [];
  const ringMats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < ringCount; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(ringGeo, mat);
    group.add(mesh);
    rings.push(mesh);
    ringMats.push(mat);
  }

  const base = opts.base.clone();

  const update = (_dt: number, elapsed: number) => {
    group.position.copy(base);
    for (let i = 0; i < rings.length; i++) {
      const k = wrap01(elapsed / period + i / ringCount + seed * 0.13);
      const ease = 1 - (1 - k) * (1 - k);
      rings[i].scale.setScalar(0.4 + ease * 1.8);
      ringMats[i].opacity = (1 - k) * 0.32;
    }
  };

  return { group, update };
}
