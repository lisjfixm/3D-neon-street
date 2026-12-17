import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { WorldSceneBundle } from './types';
import { tagMesh } from './geometryBuilders';
import { baseWorld, finishWorld, addCommon, satelliteDistrict, Motion, box, cyl, orb, ring, particleField, TAU } from './v26WorldShared';

export function buildAquariumWorld(mats: SceneMaterialLibrary, isSoftwareGl: boolean): WorldSceneBundle {
  const world = baseWorld(mats, 230, mats.pavement, isSoftwareGl);
  const motions: Motion[] = [];
  const particles: THREE.Points[] = [];
  const water = box(27, 0.18, 31, mats.canalWater, 0, 0.09, -5); world.groundGroup.add(water);
  const dome = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(10, 44, 22, 0, TAU, 0, Math.PI / 2), mats.glassPaleBlue)); dome.position.set(0, 0.2, -7); dome.scale.y = 0.62; world.focalGroup.add(dome);
  for (let i = 0; i < 20; i++) { const rib = ring(10.03, 0.05, i % 5 ? mats.metalPole : mats.neonCyan, i % 5 === 0, 56); rib.position.set(0, 0.2, -7); rib.scale.y = 0.62; rib.rotation.y = i / 20 * TAU; world.focalGroup.add(rib); }
  const tunnel = new THREE.Group(); for (let i = 0; i < 12; i++) { const arch = ring(2.2, 0.06, mats.neonCyan); arch.position.set(0, 2.35, 10 - i * 2); tunnel.add(arch); } tunnel.add(box(4.4, 0.18, 24, mats.sidewalk, 0, 0.18, -1)); world.focalGroup.add(tunnel);
  const whale = new THREE.Group(); const body = orb(1.5, mats.carBodySlate, 0, 0, 0, 2); body.scale.set(2.5, 0.72, 0.85); whale.add(body); const tail = cyl(0, 1.1, 1.8, mats.carBodySlate, 3.7, 0, 0, 3); tail.rotation.z = -Math.PI / 2; whale.add(tail); for (const z of [-1.2, 1.2]) { const fin = box(1.4, 0.12, 1.8, mats.carBodySlate, 0, -0.2, z); fin.rotation.x = z > 0 ? 0.25 : -0.25; whale.add(fin); } whale.position.set(-2, 4.5, -7); world.focalGroup.add(whale); motions.push({ obj: whale, kind: 'orbit', speed: 0.11, phase: 0, radius: 4.5, baseY: 4.2, centerX: 0, centerZ: -7 });
  for (let s = 0; s < 5; s++) { const school = new THREE.Group(); for (let i = 0; i < 14; i++) { const fish = orb(0.12 + (i % 3) * 0.04, s % 2 ? mats.neonYellow : mats.neonCyan, (i % 7) * 0.38, Math.floor(i / 7) * 0.35, (i % 4) * 0.26, 0, true); fish.scale.x = 1.8; school.add(fish); } world.propsGroup.add(school); motions.push({ obj: school, kind: 'orbit', speed: 0.17 + s * 0.02, phase: s * 1.25, radius: 3.5 + s, baseY: 2.2 + s * 0.55, centerX: 0, centerZ: -7 }); }
  for (let i = 0; i < 44; i++) { const a = i * 2.4; const r = 5 + (i % 5) * 0.8; const coral = new THREE.Group(); const mat = [mats.awningMagenta, mats.awningOchre, mats.containerTeal][i % 3]; for (let b = 0; b < 4; b++) { const c = cyl(0.04, 0.16, 0.7 + b * 0.18, mat, (b - 1.5) * 0.18, 0.4 + b * 0.08, 0, 6); c.rotation.z = (b - 1.5) * 0.2; coral.add(c); } coral.position.set(Math.cos(a) * r, 0.2, -7 + Math.sin(a) * r); world.focalGroup.add(coral); }
  const bubbles = particleField(0x79eaff, 190, [21, 8, 25], 2301); bubbles.position.set(0, 0.2, -6); world.propsGroup.add(bubbles); particles.push(bubbles); addCommon(world, mats, 230, mats.neonCyan, motions);
  satelliteDistrict('aquarium', world, mats, motions);
  return finishWorld(world, mats, motions, particles);
}
