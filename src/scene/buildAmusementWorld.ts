import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { WorldSceneBundle } from './types';
import { baseWorld, finishWorld, addCommon, satelliteDistrict, Motion, box, cyl, orb, ring, beam, booth, TAU } from './v26WorldShared';

export function buildAmusementWorld(mats: SceneMaterialLibrary, isSoftwareGl: boolean): WorldSceneBundle {
  const world = baseWorld(mats, 200, mats.pavement, isSoftwareGl);
  const motions: Motion[] = [];
  const particles: THREE.Points[] = [];
  const wheelBase = new THREE.Group(); wheelBase.position.set(0, 7.2, -8); const rim = ring(6.1, 0.16, mats.neonMagenta); const rim2 = ring(5.75, 0.06, mats.neonCyan); wheelBase.add(rim, rim2);
  const cabins: THREE.Group[] = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; wheelBase.add(beam(new THREE.Vector3(), new THREE.Vector3(Math.cos(a) * 6, Math.sin(a) * 6, 0), 0.035, i % 2 ? mats.neonCyan : mats.metalPole, i % 2 === 0)); const cabin = new THREE.Group(); cabin.position.set(Math.cos(a) * 6, Math.sin(a) * 6, 0); cabin.add(box(0.9, 0.75, 0.8, i % 2 ? mats.carBodyYellow : mats.carBodyPlum, 0, -0.42)); cabin.add(box(1, 0.08, 0.9, mats.neonCyan, 0, 0.02, 0, true)); wheelBase.add(cabin); cabins.push(cabin); }
  wheelBase.add(orb(0.48, mats.neonOrange, 0, 0, 0, 2, true)); world.focalGroup.add(wheelBase); motions.push({ obj: wheelBase, kind: 'spinZ', speed: 0.07, phase: 0, radius: 0, baseY: 0, centerX: 0, centerZ: 0, upright: cabins });
  for (const x of [-3.2, 3.2]) world.focalGroup.add(beam(new THREE.Vector3(x, 0, -8), new THREE.Vector3(0, 7.2, -8), 0.18, mats.ductMetal));
  const carousel = new THREE.Group(); carousel.position.set(10, 0, -1); carousel.add(cyl(3, 3.2, 0.45, mats.awningViolet, 0, 0.22)); carousel.add(cyl(0.12, 0.12, 4.5, mats.metalPole, 0, 2.25)); const roof = cyl(0, 3.4, 1.3, mats.awningMagenta, 0, 4.1, 0, 16); carousel.add(roof);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; carousel.add(cyl(0.035, 0.035, 3, mats.neonYellow, Math.cos(a) * 2.2, 1.9, Math.sin(a) * 2.2, 6, true)); carousel.add(box(0.85, 0.4, 0.32, i % 2 ? mats.ceramicCream : mats.containerTeal, Math.cos(a) * 2.2, 1.05, Math.sin(a) * 2.2)); } world.focalGroup.add(carousel); motions.push({ obj: carousel, kind: 'spinY', speed: 0.18, phase: 0, radius: 0, baseY: 0, centerX: 0, centerZ: 0 });
  for (let i = 0; i < 6; i++) { const b = booth(mats, i % 2 ? mats.neonCyan : mats.neonMagenta, i); b.position.set(-10.5, 0, 7 - i * 4); b.rotation.y = Math.PI / 2; world.focalGroup.add(b); }
  const gate = new THREE.Group(); for (const x of [-4.5, 4.5]) gate.add(box(0.45, 4.8, 0.45, mats.ductMetal, x, 2.4)); gate.add(box(9.5, 0.45, 0.55, mats.neonMagenta, 0, 4.7, 0, true)); for (let i = 0; i < 9; i++) gate.add(orb(0.12, i % 2 ? mats.neonCyan : mats.neonYellow, -4 + i, 4.25, 0.3, 0, true)); gate.position.z = 10; world.focalGroup.add(gate); addCommon(world, mats, 200, mats.neonMagenta, motions);
  satelliteDistrict('amusement', world, mats, motions);
  return finishWorld(world, mats, motions, particles);
}
