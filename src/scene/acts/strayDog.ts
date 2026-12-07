import * as THREE from 'three';
import type { SceneMaterialLibrary } from '../materials';
import type { ActHandle } from './actHandle';
import { wrap02 } from './actPhase';

export interface StrayDogOptions {
  from: THREE.Vector3;
  to: THREE.Vector3;
  period?: number;
  seed?: number;
  mat?: THREE.MeshStandardMaterial;
}

/**
 * A low-poly stray dog walking a short back-and-forth path. The body bobs with
 * a walk cadence, the tail wags and the head turns slowly; leg blocks stay
 * posed to keep the mesh cheap. Position lerp and facing mirror the pacer act.
 */
export function createStrayDog(
  mats: SceneMaterialLibrary,
  opts: StrayDogOptions,
): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;

  const bodyMat = opts.mat ?? mats.burlapTan;
  const seed = opts.seed ?? 0;
  const period = opts.period ?? 12;
  const from = opts.from.clone();
  const to = opts.to.clone();

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.42), bodyMat);
  body.position.y = 0.26;
  group.add(body);

  const head = new THREE.Group();
  head.position.set(0, 0.36, 0.24);
  const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), bodyMat);
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 4), bodyMat);
  earL.position.set(-0.05, 0.1, 0);
  const earR = earL.clone();
  earR.position.x = 0.05;
  head.add(headBox, earL, earR);
  group.add(head);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.3, -0.22);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.22, 4), bodyMat);
  tail.position.z = -0.08;
  tail.rotation.x = -0.7;
  tailPivot.add(tail);
  group.add(tailPivot);

  const legGeo = new THREE.BoxGeometry(0.06, 0.18, 0.06);
  for (const [lx, lz] of [
    [-0.06, 0.14],
    [0.06, 0.14],
    [-0.06, -0.14],
    [0.06, -0.14],
  ]) {
    const leg = new THREE.Mesh(legGeo, bodyMat);
    leg.position.set(lx, 0.09, lz);
    group.add(leg);
  }

  const dir = new THREE.Vector3().subVectors(to, from);
  const baseFacing = Math.atan2(dir.x, dir.z);
  let stepPhase = 0;

  const update = (dt: number, elapsed: number) => {
    const raw = wrap02((elapsed + seed * period) / period);
    const s = raw < 1 ? raw : 2 - raw;
    const goingTo = raw < 1;
    group.position.lerpVectors(from, to, s);
    group.rotation.y = goingTo ? baseFacing : baseFacing + Math.PI;

    stepPhase += dt * 6.0;
    body.position.y = 0.26 + Math.abs(Math.sin(stepPhase)) * 0.03;
    tailPivot.rotation.y = Math.sin(elapsed * 3.2 + seed) * 0.5;
    head.rotation.y = Math.sin(elapsed * 0.7 + seed) * 0.3;
  };

  return { group, update };
}
