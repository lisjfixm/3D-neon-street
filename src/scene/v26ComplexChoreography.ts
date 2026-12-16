import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { SceneId, WorldSceneBundle } from './types';
import { tagMesh } from './geometryBuilders';

type Mat = THREE.MeshStandardMaterial;
type Tick = (t: number) => void;
const TAU = Math.PI * 2;
const SHOW_SCENES: readonly SceneId[] = ['amusement', 'temple', 'waterstage', 'racetrack'];
const ROBOT_SCENES: readonly SceneId[] = ['skyport', 'crystal', 'racetrack', 'orbital', 'aurora'];
function dyn<T extends THREE.Object3D>(o: T): T { o.userData.isDynamic = true; return o; }
function box(w: number, h: number, d: number, mat: Mat, x = 0, y = 0, z = 0, glow = false) { const m = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), { isEmissive: glow }); m.position.set(x, y, z); return m; }
function ball(r: number, mat: Mat, glow = false) { return tagMesh(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat), { isEmissive: glow }); }
function drone(mats: SceneMaterialLibrary, accent: Mat) {
  const g = new THREE.Group(); const rotors: THREE.Mesh[] = [];
  g.add(box(0.42, 0.14, 0.32, mats.carBodySlate));
  for (const x of [-0.34, 0.34]) { const r = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 5, 12), accent), { isEmissive: true }); r.rotation.x = Math.PI / 2; r.position.x = x; g.add(r); rotors.push(r); }
  g.add(box(0.22, 0.04, 0.04, accent, 0, -0.1, 0.18, true));
  g.userData.rotors = rotors; return dyn(g);
}
function bird(mats: SceneMaterialLibrary, accent: Mat) { const g = new THREE.Group(); const body = ball(0.14, mats.carBodySlate); body.scale.z = 1.8; g.add(body); const left = box(0.58, 0.035, 0.28, accent, -0.33, 0, 0, true); const right = box(0.58, 0.035, 0.28, accent, 0.33, 0, 0, true); g.add(left, right); g.userData.wings = [left, right]; return dyn(g); }
function paradeFloat(mats: SceneMaterialLibrary, accent: Mat, seed: number) {
  const g = dyn(new THREE.Group()); g.add(box(2.6, 0.5, 1.4, seed % 2 ? mats.carBodyPlum : mats.containerTeal, 0, 0.55)); g.add(box(2.8, 0.08, 1.55, accent, 0, 0.82, 0, true));
  for (const x of [-0.9, 0.9]) for (const z of [-0.62, 0.62]) { const w = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 10), mats.tireDark)); w.rotation.x = Math.PI / 2; w.position.set(x, 0.28, z); g.add(w); }
  const arch = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.07, 7, 24, Math.PI), accent), { isEmissive: true }); arch.position.y = 0.9; g.add(arch);
  const beacon = ball(0.2, seed % 2 ? mats.neonYellow : mats.neonMagenta, true); beacon.position.y = 2; g.add(beacon);
  const performers: THREE.Object3D[] = []; for (const x of [-0.5, 0.5]) { const p = new THREE.Group(); p.position.set(x, 0.9, 0); p.add(box(0.24, 0.62, 0.22, mats.awningOchre, 0, 0.35)); const head = ball(0.15, mats.burlapTan); head.position.y = 0.85; p.add(head); const arm = box(0.09, 0.55, 0.09, mats.awningMagenta, 0.22, 0.62); arm.geometry.translate(0, 0.24, 0); p.add(arm); g.add(p); performers.push(arm); }
  g.userData.beacon = beacon; g.userData.performers = performers; return g;
}
function repairRobot(mats: SceneMaterialLibrary, accent: Mat) {
  const g = dyn(new THREE.Group()); g.add(box(0.85, 0.4, 0.72, mats.ductMetal, 0, 0.42)); g.add(box(0.58, 0.52, 0.48, mats.carBodySlate, 0, 0.88)); g.add(box(0.38, 0.12, 0.05, accent, 0, 1.02, 0.27, true));
  const shoulder = new THREE.Group(); shoulder.position.set(0.42, 1.1, 0); shoulder.add(box(0.18, 0.85, 0.18, mats.safetyYellow, 0, 0.36)); const elbow = new THREE.Group(); elbow.position.y = 0.78; elbow.add(box(0.15, 0.72, 0.15, mats.ductMetal, 0, 0.3)); const tool = ball(0.18, accent, true); tool.position.y = 0.72; elbow.add(tool); shoulder.add(elbow); g.add(shoulder);
  const wheels: THREE.Object3D[] = []; for (const x of [-0.32, 0.32]) for (const z of [-0.32, 0.32]) { const w = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 10), mats.tireDark)); w.rotation.z = Math.PI / 2; w.position.set(x, 0.18, z); g.add(w); wheels.push(w); }
  g.userData.shoulder = shoulder; g.userData.elbow = elbow; g.userData.wheels = wheels; return g;
}
function manta(mats: SceneMaterialLibrary, accent: Mat) { const g = new THREE.Group(); const body = ball(0.32, mats.carBodySlate); body.scale.set(1.5, 0.35, 1.8); g.add(body); const left = box(0.9, 0.06, 0.85, accent, -0.65, 0, 0, true); const right = box(0.9, 0.06, 0.85, accent, 0.65, 0, 0, true); g.add(left, right, box(0.05, 0.05, 1.5, mats.carBodySlate, 0, 0, 1.1)); g.userData.wings = [left, right]; return dyn(g); }

/** Large choreographed events: formation flight, parades, articulated robots, schools and timed show sequences. */
export function attachV26ComplexChoreography(sceneId: SceneId, world: WorldSceneBundle, mats: SceneMaterialLibrary): void {
  if (!['greenhouse', 'amusement', 'temple', 'skyport', 'aquarium', 'crystal', 'racetrack', 'waterstage', 'rainforest', 'orbital', 'aurora'].includes(sceneId)) return;
  const ticks: Tick[] = []; const accent = ['crystal', 'orbital'].includes(sceneId) ? mats.neonPurple : ['amusement', 'temple', 'waterstage'].includes(sceneId) ? mats.neonMagenta : mats.neonCyan;

  // Fourteen drones continually change between arrow, ring and double-wave formations.
  for (let i = 0; i < 14; i++) {
    const d = drone(mats, i % 3 ? accent : mats.neonMagenta); world.propsGroup.add(d); const phase = i / 14 * TAU;
    ticks.push((t) => { const mode = Math.floor((t + 4) / 12) % 3; const a = t * 0.09 + phase * 0.15; let fx = 0; let fz = 0; let fy = 0;
      if (mode === 0) { const row = Math.floor(i / 2); fx = (i % 2 ? 1 : -1) * row * 1.2; fz = row * 1.1 - 4; fy = row * 0.12; }
      else if (mode === 1) { fx = Math.cos(phase) * 7; fz = Math.sin(phase) * 7; fy = Math.sin(phase * 2) * 0.8; }
      else { fx = (i - 6.5) * 1.1; fz = Math.sin(i * 0.85 + t * 0.8) * 3; fy = Math.cos(i * 0.7 + t) * 0.7; }
      d.position.set(Math.cos(a) * 20 + fx * 0.55, 12 + fy + Math.sin(t + phase) * 0.25, -7 + Math.sin(a) * 24 + fz * 0.55); d.rotation.y = -a + Math.PI / 2; d.rotation.z = Math.sin(t * 1.2 + phase) * 0.12;
      const rotors = d.userData.rotors as THREE.Mesh[];
      for (let r = 0; r < rotors.length; r++) rotors[r].rotation.z = t * 9 + phase;
    });
  }

  if (SHOW_SCENES.includes(sceneId)) {
    for (let i = 0; i < 6; i++) { const float = paradeFloat(mats, i % 2 ? accent : mats.neonYellow, i); world.propsGroup.add(float); const phase = i / 6 * TAU;
      ticks.push((t) => { const a = t * 0.075 + phase; const rx = sceneId === 'racetrack' ? 22 : 17; const rz = sceneId === 'waterstage' ? 24 : 20; float.position.set(Math.cos(a) * rx, sceneId === 'waterstage' ? 0.28 : 0.05, -5 + Math.sin(a) * rz); float.rotation.y = -a; (float.userData.beacon as THREE.Object3D).rotation.y = t * 2 + i; (float.userData.beacon as THREE.Object3D).scale.setScalar(1 + Math.sin(t * 3 + i) * 0.15); const arms = float.userData.performers as THREE.Object3D[]; for (let j = 0; j < arms.length; j++) arms[j].rotation.z = -0.6 + Math.sin(t * 3.5 + i + j) * 0.7; });
    }
  }

  if (sceneId === 'greenhouse' || sceneId === 'rainforest') {
    for (let i = 0; i < 12; i++) { const b = bird(mats, i % 2 ? mats.neonYellow : accent); world.propsGroup.add(b); const phase = i / 12 * TAU;
      ticks.push((t) => { const a = t * 0.18 + phase * 0.25; const flock = Math.floor(i / 4); b.position.set(Math.cos(a) * (12 + flock * 3) + Math.sin(phase) * 2, 7 + flock * 1.5 + Math.sin(t * 0.8 + phase) * 1.2, -6 + Math.sin(a) * (15 + flock * 2)); b.rotation.y = -a; const wings = b.userData.wings as THREE.Object3D[]; wings[0].rotation.z = Math.sin(t * 10 + phase) * 0.65; wings[1].rotation.z = -wings[0].rotation.z; });
    }
  }

  if (ROBOT_SCENES.includes(sceneId)) {
    for (let i = 0; i < 6; i++) { const robot = repairRobot(mats, i % 2 ? mats.neonOrange : accent); world.propsGroup.add(robot); const side = i % 2 ? 1 : -1; const row = Math.floor(i / 2);
      ticks.push((t) => { const travel = Math.sin(t * 0.18 + i) * 7; robot.position.set(side * (sceneId === 'racetrack' ? 24 : 15.5), 0.03, 8 - row * 10 + travel); robot.rotation.y = Math.cos(t * 0.18 + i) > 0 ? 0 : Math.PI; (robot.userData.shoulder as THREE.Object3D).rotation.z = -0.6 + Math.sin(t * 1.1 + i) * 0.55; (robot.userData.elbow as THREE.Object3D).rotation.z = 0.4 + Math.cos(t * 1.45 + i) * 0.65; for (const w of robot.userData.wheels as THREE.Object3D[]) w.rotation.x = t * 2; });
    }
  }

  if (sceneId === 'aquarium') {
    for (let i = 0; i < 9; i++) { const ray = manta(mats, i % 2 ? mats.neonCyan : mats.neonPurple); world.propsGroup.add(ray); const phase = i / 9 * TAU;
      ticks.push((t) => { const a = t * 0.16 + phase; const schoolWave = Math.sin(t * 0.35) * 1.5; ray.position.set(Math.cos(a) * (5 + schoolWave), 2.2 + (i % 3) * 1.1 + Math.sin(t + phase) * 0.4, -7 + Math.sin(a) * 7); ray.rotation.y = -a; const wings = ray.userData.wings as THREE.Object3D[]; wings[0].rotation.z = Math.sin(t * 2.5 + phase) * 0.32; wings[1].rotation.z = -wings[0].rotation.z; });
    }
  }

  if (sceneId === 'crystal' || sceneId === 'orbital') {
    for (let i = 0; i < 28; i++) { const packet = dyn(ball(0.09 + (i % 3) * 0.025, i % 2 ? accent : mats.neonMagenta, true)); world.propsGroup.add(packet); const phase = i / 28;
      ticks.push((t) => { const f = (t * 0.08 + phase) % 1; const a = f * TAU; const radius = sceneId === 'crystal' ? 6.5 : 8.5; packet.position.set(Math.cos(a) * radius, 1.2 + Math.sin(f * Math.PI) * (sceneId === 'orbital' ? 15 : 6), -7 + Math.sin(a) * radius); packet.scale.setScalar(0.65 + Math.sin(f * Math.PI) * 1.2); });
    }
  }

  if (sceneId === 'skyport') {
    for (let i = 0; i < 2; i++) { const craft = drone(mats, i ? mats.neonMagenta : accent); craft.scale.setScalar(3.2); world.propsGroup.add(craft);
      ticks.push((t) => { const cycle = (t * 0.055 + i * 0.5) % 1; const angle = cycle * TAU; const takeoff = Math.sin(cycle * Math.PI); craft.position.set(Math.cos(angle) * 18, 1.2 + takeoff * takeoff * 14, -4 + Math.sin(angle) * 18); craft.rotation.y = -angle; craft.rotation.z = Math.sin(cycle * TAU) * 0.16; });
    }
  }

  if (sceneId === 'racetrack') {
    const lights: THREE.Object3D[] = []; for (let i = 0; i < 5; i++) { const light = dyn(ball(0.24, i < 3 ? mats.taillightRed : mats.neonCyan, true)); light.position.set(-2 + i, 5.8, 12); world.propsGroup.add(light); lights.push(light); }
    ticks.push((t) => { const phase = t % 10; for (let i = 0; i < lights.length; i++) { const active = phase < 5 ? phase > i * 0.8 : phase > 6; const s = active ? 1.35 + Math.sin(t * 8) * 0.12 : 0.45; lights[i].scale.setScalar(s); } });
  }

  if (sceneId === 'waterstage') {
    for (let i = 0; i < 20; i++) { const jet = dyn(box(0.07, 1, 0.07, i % 2 ? mats.neonCyan : mats.neonMagenta, 0, 0, 0, true)); jet.geometry.translate(0, 0.5, 0); jet.position.set(-8 + (i % 10) * 1.8, 0.25, -15 + Math.floor(i / 10) * 12); world.propsGroup.add(jet);
      ticks.push((t) => { const beat = Math.sin(t * 1.7 - i * 0.42); const height = 0.4 + Math.max(0, beat) * (3 + (i % 4)); jet.scale.y = height; jet.rotation.z = Math.sin(t * 0.9 + i) * 0.12; });
    }
  }

  const previous = world.update; world.update = (dt, elapsed) => { previous(dt, elapsed); for (const tick of ticks) tick(elapsed); };
}
