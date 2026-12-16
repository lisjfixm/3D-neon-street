import * as THREE from 'three';
import { tagMesh } from '../geometryBuilders';
import { SceneMaterialLibrary } from '../materials';
import { ActHandle } from './actHandle';
import { computeCctvPanAngle } from './v21ActsPhase';

export interface CctvSweepActOptions {
  pos: THREE.Vector3;
  baseYaw?: number;
  maxYawRad?: number;
  speed?: number;
  seed?: number;
  showCone?: boolean;
}

export function createCctvSweepAct(
  mats: SceneMaterialLibrary,
  opts: CctvSweepActOptions,
): ActHandle {
  const group = new THREE.Group();
  group.name = 'v21_cctv_sweep_act';
  group.userData.isDynamic = true;
  group.position.copy(opts.pos);
  group.rotation.y = opts.baseYaw ?? 0;

  // Wall bracket arm
  const plate = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.04), mats.metalPole));
  const arm = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 8), mats.ductMetal));
  arm.rotation.x = Math.PI / 2;
  arm.position.set(0, 0, 0.12);
  group.add(plate, arm);

  // Articulated pan-head pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, -0.04, 0.24);
  headPivot.rotation.x = 0.28; // tilted slightly downward

  const body = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, 0.26), mats.concreteLight));
  const hood = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 0.31), mats.wallDarkA));
  hood.position.set(0, 0.055, 0.02);
  const lens = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.06, 10), mats.tireDark));
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, -0.01, 0.14);

  const recMat = mats.taillightRed.clone();
  const recLed = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), recMat), {
    isEmissive: true,
  });
  recLed.position.set(0.045, 0.02, 0.135);
  headPivot.add(body, hood, lens, recLed);

  if (opts.showCone !== false) {
    const coneGeo = new THREE.ConeGeometry(0.45, 2.2, 12, 1, true);
    coneGeo.rotateX(-Math.PI / 2);
    const cone = tagMesh(new THREE.Mesh(coneGeo, mats.lightConeCyan), { isOverlay: true });
    cone.position.set(0, -0.01, 1.24);
    cone.renderOrder = 4;
    headPivot.add(cone);
  }

  group.add(headPivot);

  const maxYaw = opts.maxYawRad ?? 0.62;
  const speed = opts.speed ?? 0.55;
  const seed = opts.seed ?? 0;

  const update = (_dt: number, elapsed: number) => {
    headPivot.rotation.y = computeCctvPanAngle(elapsed, maxYaw, speed, seed);
    const blink = Math.sin(elapsed * 4.2 + seed) > 0.15 ? 2.5 : 0.12;
    recMat.emissiveIntensity = blink;
  };

  update(0, 0);
  return { group, update };
}
