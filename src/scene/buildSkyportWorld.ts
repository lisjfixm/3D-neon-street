import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { WorldSceneBundle } from './types';
import { baseWorld, finishWorld, addCommon, satelliteDistrict, Motion, box, cyl, orb, ring, shuttle, TAU } from './v26WorldShared';

export function buildSkyportWorld(mats: SceneMaterialLibrary, isSoftwareGl: boolean): WorldSceneBundle {
  const world = baseWorld(mats, 220, mats.pavement, isSoftwareGl);
  const motions: Motion[] = [];
  const particles: THREE.Points[] = [];
  const terminal = new THREE.Group(); terminal.position.set(0, 0, -13); terminal.add(box(20, 4.2, 7, mats.wallDarkB, 0, 2.1)); terminal.add(box(22, 0.38, 8.5, mats.solarPanelGlass, 0, 4.6)); terminal.add(box(20.5, 0.08, 0.15, mats.neonCyan, 0, 4.5, 4.15, true));
  for (let i = 0; i < 12; i++) terminal.add(box(1.1, 2.1, 0.08, i % 3 ? mats.windowCyan : mats.windowWarm, -8.5 + i * 1.55, 2.2, 3.55, true)); world.focalGroup.add(terminal);
  const tower = new THREE.Group(); tower.position.set(-13, 0, -10); tower.add(cyl(1.3, 2.3, 12, mats.ductMetal, 0, 6)); tower.add(cyl(3.2, 2.4, 2.2, mats.glassPaleBlue, 0, 12.4)); tower.add(cyl(3.5, 3.5, 0.25, mats.neonCyan, 0, 13.6, 0, 24, true)); tower.add(cyl(0.08, 0.08, 4, mats.metalPole, 0, 15.6)); world.focalGroup.add(tower);
  for (let p = 0; p < 3; p++) { const x = -9 + p * 9; const pad = new THREE.Group(); pad.position.set(x, 0.1, 2); pad.add(cyl(3.6, 3.8, 0.35, mats.sidewalk, 0, 0.17, 0, 40)); const rr = ring(3.15, 0.07, p % 2 ? mats.neonMagenta : mats.neonCyan); rr.rotation.x = Math.PI / 2; rr.position.y = 0.4; pad.add(rr); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; pad.add(orb(0.08, mats.neonYellow, Math.cos(a) * 3.45, 0.46, Math.sin(a) * 3.45, 0, true)); } const craft = shuttle(mats, p % 2 ? mats.neonMagenta : mats.neonCyan); craft.position.y = 0.65; pad.add(craft); motions.push({ obj: craft, kind: 'hover', speed: 1.1 + p * 0.2, phase: p, radius: 0, baseY: 0.65, centerX: 0, centerZ: 0 }); world.focalGroup.add(pad); const bridge = box(1.4, 0.25, 7, mats.metalPole, x, 2.2, -5); world.focalGroup.add(bridge); }
  const moving = shuttle(mats, mats.neonMagenta); world.propsGroup.add(moving); motions.push({ obj: moving, kind: 'orbit', speed: 0.12, phase: 1, radius: 21, baseY: 9, centerX: 0, centerZ: -7 });
  for (let i = 0; i < 14; i++) world.propsGroup.add(box(1.1, 0.7 + (i % 3) * 0.3, 0.9, i % 2 ? mats.containerTeal : mats.containerRust, -14 + (i % 4) * 1.25, 0.4, 9 - Math.floor(i / 4) * 1.1)); addCommon(world, mats, 220, mats.neonCyan, motions);
  satelliteDistrict('skyport', world, mats, motions);
  return finishWorld(world, mats, motions, particles);
}
