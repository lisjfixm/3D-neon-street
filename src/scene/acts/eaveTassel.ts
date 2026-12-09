import * as THREE from 'three';
import type { SceneMaterialLibrary } from '../materials';
import type { ActHandle } from './actHandle';

export interface EaveTasselOptions {
  /** Eave / awning anchor the cord hangs from. */
  pos: THREE.Vector3;
  seed?: number;
  /** Cord drop length in metres. */
  drop?: number;
  /** Faceted bead material override. */
  beadMat?: THREE.MeshStandardMaterial;
  /** Fabric pendant material override. */
  clothMat?: THREE.MeshStandardMaterial;
  /** Tassel strand material override. */
  strandMat?: THREE.MeshStandardMaterial;
}

/**
 * A small hanging eave ornament: a short cord, a faceted bead, a fabric pendant
 * and a loose tassel of strands. The whole ornament swings as one pendulum
 * around the anchor while the strands add a lighter secondary sway. It is
 * distinct from the metal wind chime, the pendant lamp and the hanging plant.
 * The update closure only mutates existing group transforms, so it allocates
 * no objects or vectors per frame.
 */
export function createEaveTassel(
  mats: SceneMaterialLibrary,
  opts: EaveTasselOptions,
): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;

  const seed = opts.seed ?? 0;
  const drop = opts.drop ?? 0.45;
  const beadMat = opts.beadMat ?? mats.neonOrange;
  const clothMat = opts.clothMat ?? mats.awningMagenta;
  const strandMat = opts.strandMat ?? mats.burlapTan;

  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, drop, 4),
    mats.metalPole,
  );
  cord.position.y = -drop * 0.5;
  group.add(cord);

  const ornament = new THREE.Group();
  ornament.position.y = -drop;

  const bead = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.07, 0),
    beadMat,
  );
  ornament.add(bead);

  const cloth = new THREE.Mesh(
    new THREE.ConeGeometry(0.09, 0.14, 6),
    clothMat,
  );
  cloth.position.y = -0.14;
  ornament.add(cloth);

  const strandGeo = new THREE.CylinderGeometry(0.008, 0.006, 0.22, 4);
  const strandPivots: THREE.Group[] = [];
  const strandOffsets: Array<[number, number]> = [
    [-0.04, 0],
    [-0.013, 0.03],
    [0.013, -0.03],
    [0.04, 0],
  ];
  for (const [ox, oz] of strandOffsets) {
    const pivot = new THREE.Group();
    pivot.position.set(ox, -0.2, oz);
    const strand = new THREE.Mesh(strandGeo, strandMat);
    strand.position.y = -0.11;
    pivot.add(strand);
    ornament.add(pivot);
    strandPivots.push(pivot);
  }

  group.add(ornament);
  group.position.copy(opts.pos);

  const update = (_dt: number, elapsed: number) => {
    group.rotation.x = Math.sin(elapsed * 0.7 + seed) * 0.1;
    group.rotation.z = Math.cos(elapsed * 0.55 + seed) * 0.08;

    for (let i = 0; i < strandPivots.length; i++) {
      const pivot = strandPivots[i];
      pivot.rotation.x = Math.sin(elapsed * 1.1 + seed + i * 0.6) * 0.12;
      pivot.rotation.z = Math.cos(elapsed * 0.9 + seed + i * 0.5) * 0.1;
    }
  };

  return { group, update };
}
