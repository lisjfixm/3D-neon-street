import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { WorldSceneBundle } from './types';
import { baseWorld, finishWorld, addCommon, satelliteDistrict, Motion, box, cyl, ring, particleField } from './v26WorldShared';

export function buildWaterstageWorld(mats: SceneMaterialLibrary, isSoftwareGl: boolean): WorldSceneBundle {
  const world = baseWorld(mats, 260, mats.pavement, isSoftwareGl);
  const motions: Motion[] = [];
  const particles: THREE.Points[] = [];
  world.groundGroup.add(box(50, 0.18, 60, mats.canalWater, 0, 0.09, -8));
  const stage = new THREE.Group(); stage.position.set(0, 0.25, -9); stage.add(cyl(8, 8.6, 0.65, mats.woodBrown, 0, 0.32, 0, 40)); stage.add(cyl(6.8, 7.2, 0.25, mats.awningViolet, 0, 0.78, 0, 40));
  for (let i = 0; i < 3; i++) { const arch = ring(5.4 + i * 0.65, 0.09, i % 2 ? mats.neonMagenta : mats.neonCyan); arch.position.y = 1; arch.scale.y = 0.8; stage.add(arch); }
  for (let i = 0; i < 14; i++) { const a = Math.PI * (0.1 + i / 15 * 0.8); stage.add(box(0.12, 3.5 + (i % 3), 0.12, i % 2 ? mats.neonCyan : mats.neonMagenta, Math.cos(a) * 6.2, 2.1, -Math.sin(a) * 3.5, true)); }
  world.focalGroup.add(stage);
  for (let row = 0; row < 6; row++) for (let i = 0; i < 16; i++) { const a = Math.PI * (0.12 + i / 17 * 0.76); const r = 12 + row * 1.25; const seat = box(0.65, 0.45 + row * 0.12, 0.7, row % 2 ? mats.woodBrown : mats.sidewalk, Math.cos(a) * r, 0.35 + row * 0.08, -6 + Math.sin(a) * r); seat.rotation.y = -a; world.focalGroup.add(seat); }
  for (const x of [-5.2, 5.2]) world.focalGroup.add(box(1.4, 0.35, 28, mats.woodBrown, x, 0.38, 4));
  for (let i = 0; i < 12; i++) { const fountain = cyl(0.04, 0.13, 2.8 + (i % 3), i % 2 ? mats.neonCyan : mats.glassPaleBlue, -7.7 + (i % 6) * 3.1, 1.6, -14 + Math.floor(i / 6) * 10, 8, true); world.propsGroup.add(fountain); motions.push({ obj: fountain, kind: 'pulse', speed: 1.2, phase: i * 0.5, radius: 0, baseY: 0, centerX: 0, centerZ: 0 }); }
  for (let i = 0; i < 7; i++) { const boat = new THREE.Group(); boat.add(box(2.5, 0.45, 1.1, i % 2 ? mats.carBodyPlum : mats.woodBrown, 0, 0.35)); boat.add(box(1.5, 0.85, 0.85, mats.windowWarm, 0, 0.95, 0, true)); boat.add(cyl(0.04, 0.04, 2, mats.metalPole, 0, 1.8)); world.propsGroup.add(boat); motions.push({ obj: boat, kind: 'boat', speed: 0.15, phase: i, radius: 11, baseY: 0.2, centerX: 0, centerZ: 9 - i * 3.2 }); }
  const mist = particleField(0xffb9df, 160, [32, 9, 36], 2601); mist.position.set(0, 0, -6); world.propsGroup.add(mist); particles.push(mist); addCommon(world, mats, 260, mats.neonMagenta, motions);
  satelliteDistrict('waterstage', world, mats, motions);
  return finishWorld(world, mats, motions, particles);
}
