import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { WorldSceneBundle } from './types';
import { baseWorld, finishWorld, addCommon, satelliteDistrict, Motion, box, cyl, beam, particleField, tree, booth, shuttle, seeded } from './v26WorldShared';

export function buildRainforestWorld(mats: SceneMaterialLibrary, isSoftwareGl: boolean): WorldSceneBundle {
  const world = baseWorld(mats, 270, mats.grassDark, isSoftwareGl);
  const motions: Motion[] = [];
  const particles: THREE.Points[] = [];
  world.groundGroup.add(box(58, 0.15, 64, mats.grassDark, 0, 0.07, -8));
  const rand = seeded(2701); for (let i = 0; i < 64; i++) { const tr = tree(mats, 0.85 + rand() * 1.3, i); const side = i % 2 ? 1 : -1; tr.position.set(side * (7 + rand() * 18), 0, 16 - rand() * 52); world.surroundGroup.add(tr); }
  for (let t = 0; t < 5; t++) { const x = (t % 2 ? 1 : -1) * (4 + (t % 3) * 3); const z = 7 - t * 6.2; const h = 6 + (t % 3) * 2; const tower = new THREE.Group(); tower.position.set(x, 0, z); tower.add(cyl(0.65, 1.1, h, mats.woodBrown, 0, h / 2, 0, 9)); tower.add(cyl(3.1, 3.4, 0.45, mats.woodBrown, 0, h, 0, 12)); tower.add(box(4.2, 2.3, 3.4, t % 2 ? mats.wallDarkB : mats.woodBrown, 0, h + 1.35)); const roof = cyl(0, 3.6, 1.8, mats.awningTeal, 0, h + 3.25, 0, 8); tower.add(roof); for (let i = 0; i < 6; i++) tower.add(box(0.45, 0.65, 0.06, mats.windowWarm, -1.45 + i * 0.58, h + 1.45, 1.73, true)); world.focalGroup.add(tower);
    if (t > 0) { const prevX = (t - 1) % 2 ? 1 : -1; const px = prevX * (4 + ((t - 1) % 3) * 3); const pz = 7 - (t - 1) * 6.2; const ph = 6 + ((t - 1) % 3) * 2; world.focalGroup.add(beam(new THREE.Vector3(px, ph, pz), new THREE.Vector3(x, h, z), 0.3, mats.woodBrown)); world.focalGroup.add(beam(new THREE.Vector3(px, ph + 1.1, pz), new THREE.Vector3(x, h + 1.1, z), 0.04, mats.neonTeal, true)); }
  }
  for (let i = 0; i < 20; i++) world.groundGroup.add(box(3.6, 0.18, 0.75, mats.woodBrown, Math.sin(i * 0.4) * 2.5, 0.25 + i * 0.06, 15 - i * 1.6));
  for (let i = 0; i < 6; i++) { const hut = booth(mats, mats.neonTeal, i); hut.position.set((i % 2 ? 1 : -1) * 12, 0, 9 - i * 5); world.propsGroup.add(hut); }
  const fireflies = particleField(0xa2ff9e, 230, [45, 13, 58], 2702); fireflies.position.set(0, 0, -7); world.propsGroup.add(fireflies); particles.push(fireflies);
  const drone = shuttle(mats, mats.neonTeal); drone.scale.setScalar(0.35); world.propsGroup.add(drone); motions.push({ obj: drone, kind: 'orbit', speed: 0.12, phase: 0, radius: 13, baseY: 8, centerX: 0, centerZ: -7 }); addCommon(world, mats, 270, mats.neonTeal, motions);
  satelliteDistrict('rainforest', world, mats, motions);
  return finishWorld(world, mats, motions, particles);
}
