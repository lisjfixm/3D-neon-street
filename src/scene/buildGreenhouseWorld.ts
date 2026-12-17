import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { WorldSceneBundle } from './types';
import { tagMesh } from './geometryBuilders';
import { baseWorld, finishWorld, addCommon, satelliteDistrict, Motion, cyl, ring, particleField, building, tree, box, TAU } from './v26WorldShared';

export function buildGreenhouseWorld(mats: SceneMaterialLibrary, isSoftwareGl: boolean): WorldSceneBundle {
  const world = baseWorld(mats, 190, mats.pavement, isSoftwareGl);
  const motions: Motion[] = [];
  const particles: THREE.Points[] = [];
  const accent = mats.neonTeal; const terrace = cyl(10.8, 11.4, 0.55, mats.sidewalk, 0, 0.27, -5, 48); world.focalGroup.add(terrace);
  const dome = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(7.2, 40, 20, 0, TAU, 0, Math.PI / 2), mats.glassPaleBlue)); dome.position.set(0, 0.55, -5); dome.scale.y = 0.78; world.focalGroup.add(dome);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; const rib = ring(7.23, 0.045, i % 4 ? mats.metalPole : accent, i % 4 === 0, 56); rib.position.set(0, 0.55, -5); rib.scale.y = 0.78; rib.rotation.y = a; world.focalGroup.add(rib); }
  for (const y of [0.65, 2.1, 3.55, 4.9]) { const rr = 7.25 * Math.sqrt(Math.max(0.05, 1 - ((y - 0.55) / 5.65) ** 2)); const hoop = ring(rr, 0.045, accent); hoop.rotation.x = Math.PI / 2; hoop.position.set(0, y, -5); world.focalGroup.add(hoop); }
  for (let i = 0; i < 34; i++) { const a = i * 2.4; const r = 1.2 + (i % 6) * 0.83; const tr = tree(mats, 0.42 + (i % 4) * 0.11, i); tr.position.set(Math.cos(a) * r, 0.58, -5 + Math.sin(a) * r); world.focalGroup.add(tr); }
  for (const x of [-4.5, 4.5]) { world.focalGroup.add(box(0.65, 0.18, 12, mats.canalWater, x, 0.7, -5)); for (let i = 0; i < 5; i++) world.focalGroup.add(box(1.6, 0.12, 0.6, mats.woodBrown, x, 0.83, -9 + i * 2)); }
  for (const x of [-11.5, 11.5]) { const lab = building(mats, 5.2, 4.4, 5, 192 + Math.round(x)); lab.position.set(x, 0, -6); world.focalGroup.add(lab); const bridge = box(4.5, 0.25, 1.5, mats.metalPole, x * 0.64, 3.2, -5); world.focalGroup.add(bridge); }
  const pollen = particleField(0x9dffcf, 150, [19, 8, 22], 1901); pollen.position.set(0, 0.4, -5); world.propsGroup.add(pollen); particles.push(pollen);
  addCommon(world, mats, 190, accent, motions);
  satelliteDistrict('greenhouse', world, mats, motions);
  return finishWorld(world, mats, motions, particles);
}
