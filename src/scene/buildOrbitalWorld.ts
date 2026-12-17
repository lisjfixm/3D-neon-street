import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { WorldSceneBundle } from './types';
import { baseWorld, finishWorld, addCommon, satelliteDistrict, Motion, box, cyl, ring, beam, particleField, building, shuttle, TAU } from './v26WorldShared';

export function buildOrbitalWorld(mats: SceneMaterialLibrary, isSoftwareGl: boolean): WorldSceneBundle {
  const world = baseWorld(mats, 280, mats.pavement, isSoftwareGl);
  const motions: Motion[] = [];
  const particles: THREE.Points[] = [];
  const base = new THREE.Group(); base.position.set(0, 0, -7); base.add(cyl(9, 11, 1.2, mats.ductMetal, 0, 0.6, 0, 32)); base.add(cyl(3.4, 5.2, 20, mats.wallDarkB, 0, 10.8, 0, 16));
  for (let y = 2; y < 20; y += 2.2) { const band = ring(3.7 + (20 - y) * 0.07, 0.07, y % 4 > 2 ? mats.neonMagenta : mats.neonCyan); band.rotation.x = Math.PI / 2; band.position.y = y; base.add(band); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; base.add(beam(new THREE.Vector3(Math.cos(a) * 8, 1, Math.sin(a) * 8), new THREE.Vector3(Math.cos(a) * 3.4, 19, Math.sin(a) * 3.4), 0.16, mats.ductMetal)); }
  base.add(cyl(0.12, 0.12, 48, mats.neonCyan, 0, 42, 0, 8, true)); world.focalGroup.add(base);
  for (let i = 0; i < 4; i++) { const halo = ring(6 + i * 1.25, 0.12, i % 2 ? mats.neonMagenta : mats.neonCyan); halo.position.set(0, 15 + i * 3.2, -7); halo.rotation.x = Math.PI / 2 + i * 0.14; world.focalGroup.add(halo); motions.push({ obj: halo, kind: 'spinY', speed: (i % 2 ? -1 : 1) * (0.11 + i * 0.03), phase: i, radius: 0, baseY: 0, centerX: 0, centerZ: 0 }); }
  const elevator = shuttle(mats, mats.neonCyan); elevator.scale.setScalar(0.6); elevator.position.set(0, 2, -3.8); world.propsGroup.add(elevator); motions.push({ obj: elevator, kind: 'elevator', speed: 0.25, phase: 0, radius: 20, baseY: 2, centerX: 0, centerZ: 0 });
  for (const x of [-15, 15]) { const hub = building(mats, 8, 5.2, 9, 280 + Math.round(x)); hub.position.set(x, 0, -8); world.focalGroup.add(hub); world.focalGroup.add(box(7, 0.4, 2.2, mats.metalPole, x * 0.55, 3.5, -7)); }
  for (let s = 0; s < 8; s++) { const solar = new THREE.Group(); solar.position.set((s % 2 ? 1 : -1) * (10 + (s % 3) * 3), 0, 8 - Math.floor(s / 2) * 5); for (let p = 0; p < 6; p++) { const panel = box(1.4, 0.08, 2.2, mats.solarPanelGlass, (p % 3 - 1) * 1.55, 1.4, Math.floor(p / 3) * 2.4); panel.rotation.x = -0.35; solar.add(panel); } solar.add(cyl(0.12, 0.18, 1.4, mats.metalPole, 0, 0.7)); world.propsGroup.add(solar); }
  for (let i = 0; i < 18; i++) world.propsGroup.add(box(1.2, 0.75 + (i % 3) * 0.35, 1, i % 2 ? mats.containerTeal : mats.containerRust, -17 + (i % 6) * 1.4, 0.4, 12 - Math.floor(i / 6) * 1.3));
  const stars = particleField(0x9fb7ff, 190, [38, 25, 42], 2801); stars.position.set(0, 4, -7); world.propsGroup.add(stars); particles.push(stars); addCommon(world, mats, 280, mats.neonCyan, motions);
  satelliteDistrict('orbital', world, mats, motions);
  return finishWorld(world, mats, motions, particles);
}
