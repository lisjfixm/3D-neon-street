import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { WorldSceneBundle } from './types';
import { tagMesh } from './geometryBuilders';
import { baseWorld, finishWorld, addCommon, satelliteDistrict, Motion, box, cyl, orb, booth, shuttle, TAU } from './v26WorldShared';

export function buildRacetrackWorld(mats: SceneMaterialLibrary, isSoftwareGl: boolean): WorldSceneBundle {
  const world = baseWorld(mats, 250, mats.pavement, isSoftwareGl);
  const motions: Motion[] = [];
  const particles: THREE.Points[] = [];
  const shape = new THREE.Shape(); shape.absellipse(0, 0, 15, 23, 0, TAU, false, 0); const hole = new THREE.Path(); hole.absellipse(0, 0, 9.2, 16.5, 0, TAU, true, 0); shape.holes.push(hole);
  const trackGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.06, bevelSegments: 1, curveSegments: 64 }); trackGeo.rotateX(Math.PI / 2); const track = tagMesh(new THREE.Mesh(trackGeo, mats.pavement)); track.position.set(0, 1.2, -5); track.receiveShadow = true; world.focalGroup.add(track);
  for (const [rx, rz, mat] of [[15, 23, mats.neonMagenta], [9.2, 16.5, mats.neonCyan]] as const) { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 80; i++) { const a = i / 80 * TAU; pts.push(new THREE.Vector3(Math.cos(a) * rx, 1.62, -5 + Math.sin(a) * rz)); } const line = tagMesh(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 120, 0.06, 6, true), mat), { isEmissive: true }); world.focalGroup.add(line); }
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; world.focalGroup.add(cyl(0.18, 0.25, 1.3, mats.ductMetal, Math.cos(a) * 12.2, 0.65, -5 + Math.sin(a) * 19.5, 8)); }
  for (let i = 0; i < 7; i++) { const garage = booth(mats, i % 2 ? mats.neonCyan : mats.neonMagenta, i); garage.scale.set(1.5, 1.3, 1.4); garage.position.set(-21, 0, 9 - i * 4); garage.rotation.y = Math.PI / 2; world.focalGroup.add(garage); }
  const stand = new THREE.Group(); stand.position.set(21, 0, -7); for (let s = 0; s < 6; s++) stand.add(box(4.5, 0.5 + s * 0.5, 18, s % 2 ? mats.wallDarkB : mats.sidewalk, s * 0.35, (0.5 + s * 0.5) / 2)); for (let i = 0; i < 30; i++) stand.add(box(0.45, 0.4, 0.45, i % 2 ? mats.awningMagenta : mats.awningTeal, 1.7, 1.2 + (i % 5) * 0.5, -14 + Math.floor(i / 5) * 2.5)); world.focalGroup.add(stand);
  const gate = new THREE.Group(); gate.position.set(0, 1.6, 12); for (const x of [-5, 5]) gate.add(box(0.35, 5.5, 0.35, mats.ductMetal, x, 2.75)); gate.add(box(10.5, 0.45, 0.6, mats.neonMagenta, 0, 5.2, 0, true)); for (let i = 0; i < 8; i++) gate.add(orb(0.12, i < 4 ? mats.taillightRed : mats.neonCyan, -2.8 + i * 0.8, 4.6, 0.3, 0, true)); world.focalGroup.add(gate);
  for (let i = 0; i < 8; i++) { const car = shuttle(mats, i % 2 ? mats.neonMagenta : mats.neonCyan); car.scale.setScalar(0.62); world.propsGroup.add(car); motions.push({ obj: car, kind: 'orbit', speed: 0.27 + (i % 3) * 0.025, phase: i / 8 * TAU, radius: 12.1 + (i % 2) * 1.2, baseY: 2.05, centerX: 0, centerZ: -5, aspect: 1.53 }); }
  addCommon(world, mats, 250, mats.neonMagenta, motions);
  satelliteDistrict('racetrack', world, mats, motions);
  return finishWorld(world, mats, motions, particles);
}
