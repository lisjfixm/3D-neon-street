import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { WorldSceneBundle } from './types';
import { baseWorld, finishWorld, addCommon, satelliteDistrict, Motion, box, cyl, orb, particleField, tree, lamp } from './v26WorldShared';

export function buildTempleWorld(mats: SceneMaterialLibrary, isSoftwareGl: boolean): WorldSceneBundle {
  const world = baseWorld(mats, 210, mats.pavement, isSoftwareGl);
  const motions: Motion[] = [];
  const particles: THREE.Points[] = [];
  for (let i = 0; i < 22; i++) world.groundGroup.add(box(10 + i * 0.14, 0.18 + i * 0.1, 0.85, mats.stoneEmbankment, 0, 0.09 + i * 0.05, 12 - i * 0.85));
  for (let g = 0; g < 5; g++) { const torii = new THREE.Group(); const w = 7.8 - g * 0.35; for (const x of [-w / 2, w / 2]) { torii.add(cyl(0.18, 0.24, 4.6, mats.fireRed, x, 2.3)); torii.add(cyl(0.34, 0.42, 0.3, mats.stoneEmbankmentDark, x, 0.15)); } torii.add(box(w + 1.5, 0.35, 0.45, mats.fireRed, 0, 4.45)); torii.add(box(w + 2.2, 0.22, 0.62, mats.roofDark, 0, 4.85)); torii.add(box(w * 0.7, 0.25, 0.35, mats.fireRed, 0, 3.8)); torii.position.set(0, g * 0.55, 8 - g * 4.4); world.focalGroup.add(torii); }
  const hall = new THREE.Group(); hall.position.set(0, 2.5, -14); hall.add(box(11, 4.5, 7.5, mats.woodBrown, 0, 2.25)); hall.add(box(13, 0.45, 9.3, mats.roofDark, 0, 4.75)); hall.add(box(10.5, 0.4, 7.2, mats.fireRed, 0, 5.2)); hall.add(box(12, 0.2, 0.25, mats.neonOrange, 0, 4.85, 4.5, true));
  for (let i = 0; i < 6; i++) hall.add(box(1.05, 2.4, 0.12, i % 2 ? mats.windowWarm : mats.awningRedBrown, -3.5 + i * 1.4, 2.0, 3.82, i % 2 === 1)); world.focalGroup.add(hall);
  for (let i = 0; i < 28; i++) { const side = i % 2 ? 1 : -1; const row = Math.floor(i / 2); const l = lamp(mats, row % 3 ? mats.neonOrange : mats.neonMagenta, 2.7); l.position.set(side * 6.1, row * 0.11, 11 - row * 1.8); world.propsGroup.add(l); const lantern = orb(0.22, mats.pavilionCoreGlow, side * 5.65, 2.3 + row * 0.11, 11 - row * 1.8, 1, true); world.propsGroup.add(lantern); motions.push({ obj: lantern, kind: 'pulse', speed: 1.1, phase: row, radius: 0, baseY: 0, centerX: 0, centerZ: 0 }); }
  for (let i = 0; i < 18; i++) { const tr = tree(mats, 0.8 + (i % 4) * 0.15, i); tr.position.set((i % 2 ? 1 : -1) * (9 + (i % 3) * 2), 0, 10 - Math.floor(i / 2) * 4); world.surroundGroup.add(tr); }
  for (let i = 0; i < 12; i++) world.propsGroup.add(box(0.55, 0.4, 0.06, mats.woodBrown, -4 + (i % 6) * 0.7, 1.5 + Math.floor(i / 6) * 0.55, -8.5));
  const motes = particleField(0xffd78a, 120, [24, 10, 34], 2101); motes.position.z = -5; world.propsGroup.add(motes); particles.push(motes); addCommon(world, mats, 210, mats.neonOrange, motions);
  satelliteDistrict('temple', world, mats, motions);
  return finishWorld(world, mats, motions, particles);
}
