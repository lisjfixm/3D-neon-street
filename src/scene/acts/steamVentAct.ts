import * as THREE from 'three';
import { keepSharedGeometry } from '../sceneOptimizer';
import { tagMesh } from '../geometryBuilders';
import { ActHandle } from './actHandle';
import { computeSteamPuffState } from './v21ActsPhase';

const sharedPuffGeo = new THREE.IcosahedronGeometry(0.18, 1);
keepSharedGeometry(sharedPuffGeo);

export interface SteamVentActOptions {
  pos: THREE.Vector3;
  puffCount?: number;
  riseHeight?: number;
  cycleSec?: number;
  colorHex?: number;
  seed?: number;
}

export function createSteamVentAct(opts: SteamVentActOptions): ActHandle {
  const group = new THREE.Group();
  group.name = 'v21_steam_vent_act';
  group.userData.isDynamic = true;
  group.position.copy(opts.pos);

  const count = opts.puffCount ?? 6;
  const riseHeight = opts.riseHeight ?? 2.3;
  const cycleSec = opts.cycleSec ?? 3.8;
  const seed = opts.seed ?? 0;

  const puffs: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; driftX: number; driftZ: number }> = [];

  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: opts.colorHex ?? 0xdce9ff,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = tagMesh(new THREE.Mesh(sharedPuffGeo, mat), { isOverlay: true });
    mesh.renderOrder = 4;
    group.add(mesh);
    puffs.push({
      mesh,
      mat,
      driftX: Math.sin(i * 2.1 + seed) * 0.28,
      driftZ: Math.cos(i * 1.7 + seed) * 0.24,
    });
  }

  const update = (_dt: number, elapsed: number) => {
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const st = computeSteamPuffState(elapsed + seed * 0.4, i, puffs.length, cycleSec, riseHeight);
      const frac = st.y / riseHeight;
      p.mesh.position.set(p.driftX * frac, st.y, p.driftZ * frac);
      p.mesh.scale.setScalar(st.scale);
      p.mesh.rotation.y = elapsed * 0.35 + i;
      p.mat.opacity = st.opacity;
    }
  };

  update(0, 0);
  return { group, update };
}
