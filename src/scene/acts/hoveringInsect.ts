import * as THREE from 'three';
import type { SceneMaterialLibrary } from '../materials';
import type { ActHandle } from './actHandle';

export interface HoveringInsectOptions {
  /** Hover centre in world space. */
  pos: THREE.Vector3;
  seed?: number;
  /** Tight hover-loop radius on the ground plane in metres. */
  radius?: number;
  /** Average hover height above the supplied base position. */
  hoverHeight?: number;
  /** Cruise speed multiplier. */
  speed?: number;
  /** Body material override. */
  bodyMat?: THREE.MeshStandardMaterial;
  /** Wing material override. */
  wingMat?: THREE.MeshStandardMaterial;
}

/**
 * A small low-poly insect that hovers on a tight circular loop above a flower
 * bed, with a rapid wing buzz and a slight vertical bob. Unlike the butterfly
 * (wide figure-eight, slow broad flaps) the insect stays low and close to its
 * anchor. The update closure only mutates existing group transforms and
 * rotations, so it allocates no objects or vectors per frame.
 */
export function createHoveringInsect(
  mats: SceneMaterialLibrary,
  opts: HoveringInsectOptions,
): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;

  const seed = opts.seed ?? 0;
  const radius = opts.radius ?? 0.28;
  const hoverHeight = opts.hoverHeight ?? 0.5;
  const speed = opts.speed ?? 1.1;
  const bodyMat = opts.bodyMat ?? mats.pedestrianDark;
  const wingMat = opts.wingMat ?? mats.windowColdWhite;

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.05, 0.1),
    bodyMat,
  );
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.045, 0.045, 0.045),
    bodyMat,
  );
  head.position.z = 0.065;
  bodyGroup.add(body, head);

  const eyeGeo = new THREE.SphereGeometry(0.012, 6, 4);
  const eyeL = new THREE.Mesh(eyeGeo, mats.neonYellow);
  eyeL.position.set(-0.018, 0.012, 0.088);
  const eyeR = new THREE.Mesh(eyeGeo, mats.neonYellow);
  eyeR.position.set(0.018, 0.012, 0.088);
  bodyGroup.add(eyeL, eyeR);

  const wingGeo = new THREE.BoxGeometry(0.1, 0.008, 0.06);
  const wingL = new THREE.Group();
  const wingLMesh = new THREE.Mesh(wingGeo, wingMat);
  wingLMesh.position.x = -0.055;
  wingL.add(wingLMesh);
  const wingR = new THREE.Group();
  const wingRMesh = new THREE.Mesh(wingGeo, wingMat);
  wingRMesh.position.x = 0.055;
  wingR.add(wingRMesh);
  bodyGroup.add(wingL, wingR);

  const base = opts.pos.clone();
  group.position.copy(base);

  const update = (_dt: number, elapsed: number) => {
    const t = elapsed * speed + seed;
    const bx = Math.cos(t) * radius;
    const bz = Math.sin(t) * radius;
    const by = hoverHeight + Math.sin(2 * t) * 0.05;

    bodyGroup.position.set(bx, by, bz);
    // Tangent heading around the circle: yaw = -angle.
    bodyGroup.rotation.y = -t;

    const buzz = Math.sin(t * 24.0) * 0.35;
    wingL.rotation.z = buzz;
    wingR.rotation.z = -buzz;
  };

  return { group, update };
}
