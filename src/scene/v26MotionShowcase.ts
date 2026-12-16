import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { SceneId, WorldSceneBundle } from './types';
import { tagMesh } from './geometryBuilders';

type Mat = THREE.MeshStandardMaterial;
type Walker = { group: THREE.Group; leftLeg: THREE.Object3D; rightLeg: THREE.Object3D; leftArm: THREE.Object3D; rightArm: THREE.Object3D; lane: number; offset: number; speed: number; baseZ: number; direction: number; range: number; groundY: number };
type Orbiter = { group: THREE.Object3D; radiusX: number; radiusZ: number; speed: number; phase: number; height: number; centerZ: number; centerX?: number };
type Spinner = { obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number; phase: number };
type Floater = { obj: THREE.Object3D; x: number; y: number; z: number; speed: number; phase: number; amplitude: number };
type Scanner = { obj: THREE.Object3D; baseY: number; phase: number };

const NEW_SCENES: readonly SceneId[] = ['greenhouse', 'amusement', 'temple', 'skyport', 'aquarium', 'crystal', 'racetrack', 'waterstage', 'rainforest', 'orbital', 'aurora'];
const HORROR: readonly SceneId[] = ['z30', 'z32', 'z35', 'z38', 'z40', 'z43'];
function box(w: number, h: number, d: number, mat: Mat, x = 0, y = 0, z = 0, glow = false) {
  const mesh = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), { isEmissive: glow }); mesh.position.set(x, y, z); return mesh;
}
function cylinder(r: number, h: number, mat: Mat, x = 0, y = 0, z = 0, glow = false) {
  const mesh = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, h, 8), mat), { isEmissive: glow }); mesh.position.set(x, y, z); return mesh;
}
function dynamic<T extends THREE.Object3D>(obj: T): T { obj.userData.isDynamic = true; return obj; }
function walker(mats: SceneMaterialLibrary, seed: number, lane: number, offset: number): Walker {
  const group = dynamic(new THREE.Group()); const cloth = [mats.carBodyPlum, mats.containerTeal, mats.awningOchre, mats.pedestrianMid][seed % 4];
  group.add(cylinder(0.16, 0.64, cloth, 0, 0.9)); const head = tagMesh(new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), mats.burlapTan)); head.position.y = 1.36; group.add(head);
  const leftLeg = box(0.11, 0.54, 0.12, mats.pedestrianDark, -0.09, 0.35); const rightLeg = box(0.11, 0.54, 0.12, mats.pedestrianDark, 0.09, 0.35);
  const leftArm = box(0.09, 0.52, 0.1, cloth, -0.23, 0.91); const rightArm = box(0.09, 0.52, 0.1, cloth, 0.23, 0.91); group.add(leftLeg, rightLeg, leftArm, rightArm);
  if (seed % 3 === 0) { group.add(box(0.25, 0.32, 0.14, mats.containerRust, 0.29, 0.66)); group.add(box(0.12, 0.32, 0.05, mats.neonCyan, 0, 1.05, -0.18, true)); }
  return { group, leftLeg, rightLeg, leftArm, rightArm, lane, offset, speed: 0.18 + (seed % 4) * 0.025, baseZ: -4 + (seed % 3) * 3.2, direction: seed % 2 ? 1 : -1, range: 12, groundY: 0.03 };
}
function hoverCar(mats: SceneMaterialLibrary, accent: Mat) {
  const g = dynamic(new THREE.Group()); g.add(box(1.8, 0.35, 0.8, mats.carBodySlate, 0, 0)); g.add(box(0.9, 0.28, 0.62, mats.carGlass, -0.1, 0.28));
  g.add(box(2.2, 0.08, 0.32, mats.carBodyNavy, 0.1, -0.05)); g.add(box(1.25, 0.06, 0.06, accent, 0, -0.08, 0.43, true));
  for (const x of [-0.65, 0.65]) { const jet = cylinder(0.13, 0.22, accent, x, -0.23, 0, true); g.add(jet); } return g;
}
function fan(mats: SceneMaterialLibrary, accent: Mat) {
  const g = dynamic(new THREE.Group()); const frame = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.07, 7, 24), mats.ductMetal)); g.add(frame);
  const rotor = new THREE.Group(); for (let i = 0; i < 6; i++) { const blade = box(0.62, 0.16, 0.06, i % 2 ? mats.solarPanelGlass : accent, 0.36, 0, 0, i % 2 === 0); blade.rotation.z = i / 6 * Math.PI * 2; blade.position.set(Math.cos(i / 6 * Math.PI * 2) * 0.34, Math.sin(i / 6 * Math.PI * 2) * 0.34, 0); rotor.add(blade); } g.add(rotor); g.userData.rotor = rotor; return g;
}
function jellyfish(mats: SceneMaterialLibrary, accent: Mat, seed: number) {
  const g = dynamic(new THREE.Group()); const cap = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), accent), { isEmissive: true }); cap.scale.y = 0.65; g.add(cap);
  const tentacles: THREE.Object3D[] = []; for (let i = 0; i < 6; i++) { const t = cylinder(0.018, 0.75 + (i % 3) * 0.18, i % 2 ? mats.neonCyan : mats.neonMagenta, Math.cos(i / 6 * Math.PI * 2) * 0.22, -0.42, Math.sin(i / 6 * Math.PI * 2) * 0.22, true); g.add(t); tentacles.push(t); } g.userData.tentacles = tentacles; g.userData.seed = seed; return g;
}
function butterfly(mats: SceneMaterialLibrary, seed: number) {
  const g = dynamic(new THREE.Group()); const mat = seed % 2 ? mats.neonYellow : mats.neonCyan; const left = box(0.22, 0.025, 0.3, mat, -0.13, 0, 0, true); const right = box(0.22, 0.025, 0.3, mat, 0.13, 0, 0, true); left.rotation.z = 0.25; right.rotation.z = -0.25; g.add(left, right, box(0.04, 0.04, 0.25, mats.pedestrianDark)); g.userData.wings = [left, right]; return g;
}
function spotlight(mats: SceneMaterialLibrary, accent: Mat) {
  const g = dynamic(new THREE.Group()); g.add(cylinder(0.24, 0.35, mats.ductMetal, 0, 0.18)); const pivot = new THREE.Group(); pivot.position.y = 0.55; pivot.add(box(0.45, 0.38, 0.55, mats.metalPole));
  const cone = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.75, 5, 16, 1, true), mats.lightConeCyan)); cone.position.set(0, 2.4, 0.7); cone.rotation.x = -0.3; pivot.add(cone); pivot.add(box(0.3, 0.22, 0.06, accent, 0, 0, 0.31, true)); g.add(pivot); g.userData.pivot = pivot; return g;
}
function radar(mats: SceneMaterialLibrary, accent: Mat) {
  const g = dynamic(new THREE.Group()); g.add(cylinder(0.12, 3.4, mats.ductMetal, 0, 1.7)); const head = new THREE.Group(); head.position.y = 3.55;
  const dish = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3), mats.solarPanelGlass)); dish.scale.z = 0.35; dish.rotation.x = Math.PI / 2; head.add(dish, box(1.9, 0.08, 0.08, accent, 0, 0.2, 0, true)); g.add(head); g.userData.head = head; return g;
}

/** V2.6.1: visibly animated crowds, transport, machinery, fauna, scanners and scene-specific choreography. */
export function attachV26MotionShowcase(sceneId: SceneId, world: WorldSceneBundle, mats: SceneMaterialLibrary): void {
  const walkers: Walker[] = []; const orbiters: Orbiter[] = []; const spinners: Spinner[] = []; const floaters: Floater[] = []; const scanners: Scanner[] = [];
  const accent = ['temple', 'amusement', 'waterstage'].includes(sceneId) ? mats.neonOrange : ['crystal', 'orbital'].includes(sceneId) ? mats.neonPurple : mats.neonCyan;
  if (HORROR.includes(sceneId)) {
    for (let i = 0; i < 5; i++) { const scan = box(1.4, 0.025, 0.04, i % 2 ? mats.taillightRed : accent, 0, 0.65 + i * 0.38, -2.72, true); world.propsGroup.add(dynamic(scan)); scanners.push({ obj: scan, baseY: scan.position.y, phase: i * 0.8 }); }
  } else {
    const crowdCount = NEW_SCENES.includes(sceneId) ? 9 : 5;
    for (let i = 0; i < crowdCount; i++) {
      let lane = (i % 3 - 1) * 3.2;
      if (sceneId === 'racetrack') lane = (i % 2 ? 1 : -1) * (19 + (i % 3));
      else if (sceneId === 'waterstage' || sceneId === 'aquarium') lane = (i % 2 ? 1 : -1) * 5.2;
      else if (sceneId === 'greenhouse' || sceneId === 'orbital') lane = (i % 2 ? 1 : -1) * (8.2 + (i % 3));
      else if (sceneId === 'crystal') lane = (i % 2 ? 1 : -1) * (5.8 + (i % 2));
      else if (sceneId === 'skyport') lane = (i % 2 ? 1 : -1) * 4.5;
      else if (sceneId === 'aurora') lane = (i % 2 ? 1 : -1) * (11.8 + (i % 3));
      const w = walker(mats, i + sceneId.length, lane, i * 1.7);
      if (sceneId === 'waterstage' || sceneId === 'aquarium') { w.baseZ = 5; w.range = 7; w.groundY = 0.22; }
      if (sceneId === 'rainforest') w.groundY = 0.18;
      if (sceneId === 'racetrack') { w.baseZ = -3; w.range = 13; }
      w.group.position.set(w.lane, w.groundY, 12 - i * 2.4); world.propsGroup.add(w.group); walkers.push(w);
    }
    const trafficCount = NEW_SCENES.includes(sceneId) ? 3 : 1;
    for (let i = 0; i < trafficCount; i++) { const car = hoverCar(mats, i % 2 ? mats.neonMagenta : accent); world.propsGroup.add(car); orbiters.push({ group: car, radiusX: 27 + i * 3.5, radiusZ: 33 + i * 2, speed: 0.08 + i * 0.02, phase: i * 2.2, height: 11 + i * 1.8, centerZ: -6 }); }
    for (let i = 0; i < 3; i++) { const panel = box(1.5, 0.75, 0.05, mats.carGlass, -7 + i * 7, 2.3, 5 - i * 8); const scan = box(1.35, 0.045, 0.065, accent, -7 + i * 7, 2.05, 5.04 - i * 8, true); world.propsGroup.add(dynamic(panel), dynamic(scan)); scanners.push({ obj: scan, baseY: 2.05, phase: i * 1.6 }); }
  }

  if (sceneId === 'greenhouse') {
    for (let i = 0; i < 4; i++) { const f = fan(mats, accent); f.position.set(-4.5 + i * 3, 4.1, -5); world.propsGroup.add(f); spinners.push({ obj: f.userData.rotor as THREE.Object3D, axis: 'z', speed: 2.2 + i * 0.25, phase: i }); }
  } else if (sceneId === 'amusement') {
    for (let i = 0; i < 9; i++) { const balloon = dynamic(new THREE.Group()); balloon.add(tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), i % 2 ? mats.neonMagenta : mats.neonYellow), { isEmissive: true })); balloon.add(cylinder(0.012, 1.8, mats.metalPole, 0, -1)); world.propsGroup.add(balloon); floaters.push({ obj: balloon, x: -9 + (i % 5) * 4.2, y: 3.5 + (i % 3), z: 8 - Math.floor(i / 3) * 8, speed: 0.8, phase: i, amplitude: 0.5 }); }
    for (let i = 0; i < 5; i++) { const bumper = hoverCar(mats, i % 2 ? mats.neonMagenta : mats.neonCyan); bumper.scale.setScalar(0.55); world.propsGroup.add(bumper); orbiters.push({ group: bumper, radiusX: 3.3, radiusZ: 2.1, speed: 0.55 + i * 0.05, phase: i * 1.25, height: 0.6, centerZ: 7, centerX: 10 }); }
  } else if (sceneId === 'temple') {
    for (let i = 0; i < 16; i++) { const lantern = dynamic(new THREE.Group()); lantern.add(cylinder(0.18, 0.48, i % 2 ? mats.pavilionCoreGlow : mats.neonOrange, 0, 0, 0, true)); lantern.add(cylinder(0.03, 0.5, mats.metalPole, 0, 0.46)); lantern.position.set((i % 2 ? 1 : -1) * 5.6, 3.2, 9 - Math.floor(i / 2) * 3); world.propsGroup.add(lantern); floaters.push({ obj: lantern, x: lantern.position.x, y: lantern.position.y, z: lantern.position.z, speed: 0.7, phase: i * 0.45, amplitude: 0.12 }); }
  } else if (sceneId === 'skyport') {
    for (let i = 0; i < 3; i++) { const r = radar(mats, accent); r.position.set(-14 + i * 14, 0, -18); world.propsGroup.add(r); spinners.push({ obj: r.userData.head as THREE.Object3D, axis: 'y', speed: 0.6 + i * 0.18, phase: i }); }
    for (let i = 0; i < 4; i++) { const cart = hoverCar(mats, mats.neonYellow); cart.scale.setScalar(0.42); world.propsGroup.add(cart); orbiters.push({ group: cart, radiusX: 11, radiusZ: 5 + i, speed: 0.25, phase: i * 1.4, height: 0.5, centerZ: 4 }); }
  } else if (sceneId === 'aurora') {
    for (let i = 0; i < 3; i++) { const r = radar(mats, accent); r.position.set(-12 + i * 12, 0, -17); world.propsGroup.add(r); spinners.push({ obj: r.userData.head as THREE.Object3D, axis: 'y', speed: 0.5 + i * 0.15, phase: i }); }
    for (let i = 0; i < 2; i++) { const sled = hoverCar(mats, mats.neonTeal); sled.scale.setScalar(0.45); world.propsGroup.add(sled); orbiters.push({ group: sled, radiusX: 19 + i * 2, radiusZ: 13 + i, speed: 0.2 + i * 0.05, phase: i * 2.4, height: 0.45, centerZ: -2 }); }
  } else if (sceneId === 'aquarium') {
    for (let i = 0; i < 10; i++) { const jelly = jellyfish(mats, i % 2 ? mats.neonMagenta : mats.neonCyan, i); world.propsGroup.add(jelly); floaters.push({ obj: jelly, x: -7 + (i % 5) * 3.4, y: 1.5 + (i % 4), z: -12 + Math.floor(i / 5) * 9, speed: 0.55 + i * 0.025, phase: i, amplitude: 0.7 }); }
  } else if (sceneId === 'crystal') {
    for (let i = 0; i < 4; i++) { const arm = dynamic(new THREE.Group()); arm.position.set((i % 2 ? 1 : -1) * 11, 4.5, -4 - Math.floor(i / 2) * 10); arm.add(box(4.8, 0.3, 0.35, mats.safetyYellow, 2.2)); arm.add(cylinder(0.28, 2.2, mats.ductMetal, 4.4, -1.1)); arm.add(box(0.9, 0.7, 0.8, accent, 4.4, -2.1, 0, true)); world.propsGroup.add(arm); spinners.push({ obj: arm, axis: 'y', speed: (i % 2 ? -1 : 1) * 0.22, phase: i }); }
  } else if (sceneId === 'racetrack') {
    for (let i = 0; i < 8; i++) { const beacon = dynamic(new THREE.Group()); beacon.add(cylinder(0.12, 1.2, mats.ductMetal, 0, 0.6)); const light = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.2), i % 2 ? mats.neonMagenta : mats.neonCyan), { isEmissive: true }); light.position.y = 1.35; beacon.add(light); beacon.position.set(-18, 0, 9 - i * 3.5); world.propsGroup.add(beacon); spinners.push({ obj: light, axis: 'y', speed: 3 + i * 0.2, phase: i }); floaters.push({ obj: light, x: 0, y: 1.35, z: 0, speed: 2.5, phase: i, amplitude: 0.12 }); }
  } else if (sceneId === 'waterstage') {
    for (let i = 0; i < 8; i++) { const spot = spotlight(mats, i % 2 ? mats.neonMagenta : mats.neonCyan); spot.position.set(-10.5 + (i % 4) * 7, 0.2, -15 + Math.floor(i / 4) * 15); world.propsGroup.add(spot); spinners.push({ obj: spot.userData.pivot as THREE.Object3D, axis: 'y', speed: 0.32 + i * 0.03, phase: i }); }
  } else if (sceneId === 'rainforest') {
    for (let i = 0; i < 18; i++) { const b = butterfly(mats, i); world.propsGroup.add(b); floaters.push({ obj: b, x: -12 + (i % 7) * 4, y: 1.5 + (i % 5) * 1.2, z: 10 - Math.floor(i / 4) * 7, speed: 0.7 + (i % 4) * 0.1, phase: i, amplitude: 0.8 }); }
  } else if (sceneId === 'orbital') {
    for (let i = 0; i < 6; i++) { const array = dynamic(new THREE.Group()); for (let p = 0; p < 4; p++) array.add(box(1.3, 0.07, 2, mats.solarPanelGlass, (p % 2 - 0.5) * 1.5, 0, (Math.floor(p / 2) - 0.5) * 2.2)); array.add(box(3.2, 0.05, 0.06, accent, 0, 0.08, 0, true)); array.position.set((i % 2 ? 1 : -1) * 14, 2.2, 9 - Math.floor(i / 2) * 8); world.propsGroup.add(array); spinners.push({ obj: array, axis: 'y', speed: 0.08, phase: i }); }
    for (let i = 0; i < 4; i++) { const cargo = hoverCar(mats, accent); cargo.scale.setScalar(0.65); world.propsGroup.add(cargo); orbiters.push({ group: cargo, radiusX: 7 + i, radiusZ: 7 + i, speed: 0.16, phase: i * 1.5, height: 10 + i * 3, centerZ: -7 }); }
  }

  const previous = world.update;
  world.update = (dt, elapsed) => {
    previous(dt, elapsed);
    for (const w of walkers) { const travel = Math.sin(elapsed * w.speed + w.offset) * w.range; w.group.position.x = w.lane + Math.sin(elapsed * 0.23 + w.offset) * 0.45; w.group.position.z = w.baseZ + travel * w.direction; w.group.rotation.y = Math.cos(elapsed * w.speed + w.offset) * w.direction > 0 ? 0 : Math.PI; const step = Math.sin(elapsed * 5.2 + w.offset) * 0.55; w.leftLeg.rotation.x = step; w.rightLeg.rotation.x = -step; w.leftArm.rotation.x = -step * 0.75; w.rightArm.rotation.x = step * 0.75; w.group.position.y = w.groundY + Math.abs(Math.sin(elapsed * 5.2 + w.offset)) * 0.035; }
    for (const o of orbiters) { const a = elapsed * o.speed + o.phase; o.group.position.set((o.centerX ?? 0) + Math.cos(a) * o.radiusX, o.height + Math.sin(a * 2) * 0.18, o.centerZ + Math.sin(a) * o.radiusZ); o.group.rotation.y = -Math.atan2(Math.cos(a) * o.radiusZ, -Math.sin(a) * o.radiusX); }
    for (const s of spinners) s.obj.rotation[s.axis] = elapsed * s.speed + s.phase;
    for (const f of floaters) { f.obj.position.set(f.x + Math.sin(elapsed * f.speed * 0.43 + f.phase) * 0.35, f.y + Math.sin(elapsed * f.speed + f.phase) * f.amplitude, f.z + Math.cos(elapsed * f.speed * 0.37 + f.phase) * 0.28); f.obj.rotation.z = Math.sin(elapsed * f.speed + f.phase) * 0.12; const wings = f.obj.userData.wings as THREE.Object3D[] | undefined; if (wings) { wings[0].rotation.z = Math.sin(elapsed * 12 + f.phase) * 0.75; wings[1].rotation.z = -wings[0].rotation.z; } const tentacles = f.obj.userData.tentacles as THREE.Object3D[] | undefined; if (tentacles) tentacles.forEach((t, i) => { t.rotation.z = Math.sin(elapsed * 1.8 + i) * 0.18; }); }
    for (const s of scanners) { s.obj.position.y = s.baseY + (Math.sin(elapsed * 2.4 + s.phase) * 0.5 + 0.5) * 0.5; s.obj.scale.x = 0.75 + Math.sin(elapsed * 3.2 + s.phase) * 0.22; }
  };
}
