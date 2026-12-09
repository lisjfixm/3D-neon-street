import * as THREE from 'three';
import type { SceneMaterialLibrary } from '../materials';
import type { ActHandle } from './actHandle';

export interface ButterflyOptions {
  /** Hover centre in world space. */
  pos: THREE.Vector3;
  seed?: number;
  /** Horizontal figure-eight radius on each axis. */
  radiusX?: number;
  radiusZ?: number;
  /** Average hover height above the supplied base position. */
  hoverHeight?: number;
  /** Cruise speed multiplier. */
  speed?: number;
  wingMat?: THREE.MeshStandardMaterial;
  accentMat?: THREE.MeshStandardMaterial;
}

/**
 * A small low-poly butterfly that hovers on a gentle figure-eight loop and
 * flaps its two shared-geometry wings. The update closure only mutates group
 * transforms and rotations, so it allocates no objects or vectors per frame.
 */
export function createButterfly(
  mats: SceneMaterialLibrary,
  opts: ButterflyOptions,
): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;

  const seed = opts.seed ?? 0;
  const radiusX = opts.radiusX ?? 0.7;
  const radiusZ = opts.radiusZ ?? 0.5;
  const hoverHeight = opts.hoverHeight ?? 0.62;
  const speed = opts.speed ?? 0.9;
  const wingMat = opts.wingMat ?? mats.neonMagenta;
  const accentMat = opts.accentMat ?? mats.neonCyan;

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.035, 0.05, 0.16),
    mats.pedestrianMid,
  );
  bodyGroup.add(body);

  const wingGeo = new THREE.BoxGeometry(0.17, 0.012, 0.1);
  const wingL = new THREE.Group();
  const wingLMesh = new THREE.Mesh(wingGeo, wingMat);
  wingLMesh.position.x = -0.09;
  wingL.add(wingLMesh);
  const wingR = new THREE.Group();
  const wingRMesh = new THREE.Mesh(wingGeo, accentMat);
  wingRMesh.position.x = 0.09;
  wingR.add(wingRMesh);
  bodyGroup.add(wingL, wingR);

  group.position.copy(opts.pos);

  const update = (_dt: number, elapsed: number) => {
    const t = elapsed * speed + seed;
    const bx = Math.sin(t) * radiusX;
    const bz = Math.sin(2 * t) * radiusZ;
    const by = hoverHeight + Math.sin(2 * t) * 0.12;

    bodyGroup.position.set(bx, by, bz);
    bodyGroup.rotation.y = Math.cos(t) * 0.7;

    const flap = Math.sin(t * 9.0) * 0.85;
    wingL.rotation.z = flap;
    wingR.rotation.z = -flap;
  };

  return { group, update };
}
