import * as THREE from 'three';
import type { SceneMaterialLibrary } from '../materials';
import type { ActHandle } from './actHandle';

export interface WavingFlagOptions {
  /** Pole base position. */
  pos: THREE.Vector3;
  mat: THREE.MeshStandardMaterial;
  seed?: number;
  /** Yaw of the pole/flag in radians. */
  facing?: number;
  height?: number;
}

/**
 * A slim flagpole with a two-segment cloth that ripples in the breeze. The
 * outer cloth segment is nested under the inner one so its wave compounds,
 * reading as a light low-poly fabric rather than a rigid board.
 */
export function createWavingFlag(
  mats: SceneMaterialLibrary,
  opts: WavingFlagOptions,
): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;

  const seed = opts.seed ?? 0;
  const height = opts.height ?? 1.7;

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.035, height, 6),
    mats.metalPole,
  );
  pole.position.y = height * 0.5;
  group.add(pole);

  const clothGeo = new THREE.BoxGeometry(0.34, 0.22, 0.012);
  const seg1 = new THREE.Group();
  seg1.position.y = height - 0.18;
  const c1 = new THREE.Mesh(clothGeo, opts.mat);
  c1.position.x = 0.17;
  seg1.add(c1);

  const seg2 = new THREE.Group();
  seg2.position.x = 0.34;
  const c2 = new THREE.Mesh(clothGeo, opts.mat);
  c2.position.x = 0.17;
  seg2.add(c2);
  seg1.add(seg2);
  group.add(seg1);

  group.position.copy(opts.pos);
  group.rotation.y = opts.facing ?? 0;

  const update = (_dt: number, elapsed: number) => {
    seg1.rotation.y = Math.sin(elapsed * 1.7 + seed) * 0.18;
    seg2.rotation.y = Math.sin(elapsed * 1.7 + seed + 0.7) * 0.28;
    c1.rotation.z = Math.sin(elapsed * 1.2 + seed) * 0.05;
  };

  return { group, update };
}
