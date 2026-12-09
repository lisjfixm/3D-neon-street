import * as THREE from 'three';
import type { SceneMaterialLibrary } from '../materials';
import type { ActHandle } from './actHandle';

export interface WindSpinnerOptions {
  /** Pole base position on the ground. */
  pos: THREE.Vector3;
  seed?: number;
  /** Steady rotor speed in radians per second. */
  speed?: number;
  /** Pole height in metres. */
  height?: number;
  /** Alternating rotor blade materials (cycled around the rotor). */
  mats?: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial];
}

/**
 * A low-poly garden pinwheel: a slim pole carrying a two-colour four-blade rotor
 * that spins steadily in the breeze. The rotor blades share one geometry and
 * the per-frame update only rotates the rotor group, so the act allocates no
 * objects or vectors after construction.
 */
export function createWindSpinner(
  mats: SceneMaterialLibrary,
  opts: WindSpinnerOptions,
): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;

  const seed = opts.seed ?? 0;
  const speed = opts.speed ?? 3.4;
  const height = opts.height ?? 1.5;
  const [bladeA, bladeB] = opts.mats ?? [mats.neonCyan, mats.neonMagenta];

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.026, height, 6),
    mats.metalPole,
  );
  pole.position.y = height * 0.5;
  group.add(pole);

  const rotor = new THREE.Group();
  rotor.position.y = height;

  const bladeGeo = new THREE.BoxGeometry(0.16, 0.06, 0.012);
  for (let i = 0; i < 4; i++) {
    const holder = new THREE.Group();
    holder.rotation.z = (i / 4) * Math.PI * 2;
    const blade = new THREE.Mesh(bladeGeo, i % 2 === 0 ? bladeA : bladeB);
    blade.position.x = 0.1;
    blade.rotation.z = 0.28;
    holder.add(blade);
    rotor.add(holder);
  }

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.08, 6),
    mats.woodBrown,
  );
  hub.rotation.x = Math.PI / 2;
  rotor.add(hub);

  group.add(rotor);
  group.position.copy(opts.pos);

  const update = (_dt: number, elapsed: number) => {
    rotor.rotation.z = elapsed * speed + seed;
  };

  return { group, update };
}
