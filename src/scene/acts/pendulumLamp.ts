import * as THREE from 'three';
import type { SceneMaterialLibrary } from '../materials';
import type { ActHandle } from './actHandle';

export interface PendulumLampOptions {
  /** Ceiling / overhang anchor the cord hangs from. */
  pos: THREE.Vector3;
  seed?: number;
  /** Cord drop length in metres. */
  drop?: number;
  mat?: THREE.MeshStandardMaterial;
}

/**
 * A hanging pendant lamp whose cord and head swing as one pendulum around the
 * anchor. The head and shade are children of the pivot group, so they inherit
 * the sway together without per-frame recomputation of local offsets.
 */
export function createPendulumLamp(
  mats: SceneMaterialLibrary,
  opts: PendulumLampOptions,
): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;

  const seed = opts.seed ?? 0;
  const drop = opts.drop ?? 0.55;
  const bulbMat = opts.mat ?? mats.kioskGlow;

  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, drop, 4),
    mats.metalPole,
  );
  cord.position.y = -drop * 0.5;

  const head = new THREE.Group();
  head.position.y = -drop;
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.16, 8),
    mats.ductMetal,
  );
  shade.position.y = -0.04;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), bulbMat);
  bulb.position.y = -0.13;
  head.add(shade, bulb);

  group.add(cord, head);
  group.position.copy(opts.pos);

  const update = (_dt: number, elapsed: number) => {
    group.rotation.x = Math.sin(elapsed * 0.8 + seed) * 0.12;
    group.rotation.z = Math.cos(elapsed * 0.6 + seed) * 0.09;
  };

  return { group, update };
}
