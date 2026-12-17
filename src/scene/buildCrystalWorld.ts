import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { WorldSceneBundle } from './types';
import { baseWorld, finishWorld, addCommon, satelliteDistrict, Motion, addContactShadow, box, cyl, ring, beam, particleField } from './v26WorldShared';

export function buildCrystalWorld(mats: SceneMaterialLibrary, isSoftwareGl: boolean): WorldSceneBundle {
  const world = baseWorld(mats, 240, mats.mountainDark, isSoftwareGl);
  const motions: Motion[] = [];
  const particles: THREE.Points[] = [];
  const makeCluster = (scale: number, seed: number) => { const g = new THREE.Group(); for (let i = 0; i < 9; i++) { const a = i * 2.4; const h = scale * (1.4 + (i % 4) * 0.6); const c = cyl(0, scale * (0.28 + (i % 3) * 0.08), h, i % 2 ? mats.neonPurple : mats.neonCyan, Math.cos(a) * scale * 0.65, h / 2, Math.sin(a) * scale * 0.65, 5, true); c.rotation.z = Math.sin(a) * 0.22; g.add(c); } addContactShadow(g, mats, scale * 2.4, scale * 2.4, 0.02); return g; };
  const hero = makeCluster(2.2, 1); hero.position.set(0, 0.2, -6); world.focalGroup.add(hero); motions.push({ obj: hero, kind: 'pulse', speed: 0.8, phase: 0, radius: 0, baseY: 0, centerX: 0, centerZ: 0 });
  for (let i = 0; i < 26; i++) { const c = makeCluster(0.45 + (i % 4) * 0.16, i); c.position.set((i % 2 ? 1 : -1) * (7 + (i % 5) * 1.7), 0, 11 - Math.floor(i / 2) * 3.1); world.surroundGroup.add(c); }
  for (let r = 0; r < 4; r++) { const reactor = ring(4.2 + r * 0.55, 0.1, r % 2 ? mats.neonMagenta : mats.neonPurple); reactor.position.set(0, 3.4, -6); reactor.rotation.x = r * 0.4; reactor.rotation.y = r * 0.7; world.focalGroup.add(reactor); motions.push({ obj: reactor, kind: 'spinY', speed: (r % 2 ? -1 : 1) * (0.15 + r * 0.05), phase: r, radius: 0, baseY: 0, centerX: 0, centerZ: 0 }); }
  for (const x of [-11, 11]) { const rig = new THREE.Group(); rig.position.set(x, 0, -8); for (const sx of [-1.6, 1.6]) rig.add(beam(new THREE.Vector3(sx, 0, 0), new THREE.Vector3(0, 8.5, 0), 0.13, mats.ductMetal)); rig.add(box(5, 0.35, 0.45, mats.safetyYellow, 0, 8.1)); rig.add(cyl(0.08, 0.08, 5.5, mats.metalPole, 0, 5.4)); rig.add(box(1.5, 0.9, 1.3, mats.containerRust, 0, 2.6)); world.focalGroup.add(rig); }
  for (let i = 0; i < 7; i++) { const pipe = cyl(0.18, 0.18, 14, i % 2 ? mats.ductMetal : mats.neonPurple, -9 + i * 3, 0.65, -15, 10, i % 2 === 0); pipe.rotation.x = Math.PI / 2; world.focalGroup.add(pipe); }
  for (let i = 0; i < 5; i++) { const cart = new THREE.Group(); cart.add(box(1.8, 0.8, 1.2, mats.containerRust, 0, 0.75)); cart.add(makeCluster(0.35, i)); for (const x of [-0.65, 0.65]) for (const z of [-0.5, 0.5]) cart.add(cyl(0.18, 0.18, 0.16, mats.tireDark, x, 0.22, z, 10).rotateX(Math.PI / 2)); world.propsGroup.add(cart); motions.push({ obj: cart, kind: 'boat', speed: 0.22 + i * 0.02, phase: i, radius: 8, baseY: 0, centerX: 0, centerZ: 8 - i * 2.1 }); }
  const sparks = particleField(0xc58aff, 180, [28, 12, 35], 2401); sparks.position.set(0, 0, -6); world.propsGroup.add(sparks); particles.push(sparks); addCommon(world, mats, 240, mats.neonPurple, motions);
  satelliteDistrict('crystal', world, mats, motions);
  return finishWorld(world, mats, motions, particles);
}
