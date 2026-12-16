import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { SceneId, WorldSceneBundle } from './types';
import { addContactShadow, createChamferedBoxGeometry, tagMesh } from './geometryBuilders';
import { appendStaticWireframesToLayer } from './sceneOptimizer';

const NEW_SCENES: readonly SceneId[] = ['greenhouse', 'amusement', 'temple', 'skyport', 'aquarium', 'crystal', 'racetrack', 'waterstage', 'rainforest', 'orbital', 'aurora'];
const HORROR: readonly SceneId[] = ['z30', 'z32', 'z35', 'z38', 'z40', 'z43'];
type Mat = THREE.MeshStandardMaterial;
function box(w: number, h: number, d: number, mat: Mat, x = 0, y = h / 2, z = 0, glow = false) {
  const mesh = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(w, h, d, Math.min(0.035, w * 0.05, h * 0.08, d * 0.05)), mat), { isEmissive: glow });
  mesh.position.set(x, y, z); mesh.castShadow = !glow; mesh.receiveShadow = !glow; return mesh;
}
function cylinder(r: number, h: number, mat: Mat, x = 0, y = h / 2, z = 0, glow = false) {
  const mesh = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r, h, 10), mat), { isEmissive: glow });
  mesh.position.set(x, y, z); mesh.castShadow = !glow; return mesh;
}
function infoPylon(mats: SceneMaterialLibrary, accent: Mat) {
  const g = new THREE.Group(); g.add(box(0.75, 0.18, 0.65, mats.ductMetal, 0, 0.09)); g.add(box(0.16, 2.4, 0.16, mats.metalPole, 0, 1.35));
  g.add(box(1.3, 0.85, 0.09, mats.carGlass, 0, 2.05, 0.08)); g.add(box(1.42, 0.05, 0.12, accent, 0, 2.5, 0.1, true));
  for (let i = 0; i < 4; i++) g.add(box(0.82 - i * 0.1, 0.035, 0.025, i % 2 ? mats.neonCyan : mats.neonMagenta, -0.08, 2.28 - i * 0.15, 0.14, true));
  g.add(cylinder(0.09, 0.12, accent, 0.45, 2.65, 0, true)); addContactShadow(g, mats, 1.1, 0.9, 0.01); return g;
}
function serviceCluster(mats: SceneMaterialLibrary, accent: Mat, seed: number) {
  const g = new THREE.Group(); g.add(box(1.7, 0.12, 1.15, mats.sidewalkDark, 0, 0.06));
  for (let i = 0; i < 4; i++) { const crate = box(0.58 + (i % 2) * 0.16, 0.45 + (i % 3) * 0.14, 0.55, [mats.crateDark, mats.crateMid, mats.containerTeal][(i + seed) % 3], -0.5 + (i % 2) * 0.85, 0.34 + Math.floor(i / 2) * 0.24, -0.2 + Math.floor(i / 2) * 0.38); crate.rotation.y = (i - 1.5) * 0.09; g.add(crate); }
  g.add(cylinder(0.28, 0.85, seed % 2 ? mats.containerRust : mats.bucketBlue, 0.65, 0.54, -0.25));
  for (let i = 0; i < 3; i++) g.add(box(0.62, 0.035, 0.035, mats.safetyYellow, -0.5 + i * 0.48, 1.18, 0.52));
  g.add(box(0.08, 1.35, 0.08, mats.metalPole, -0.82, 0.75, 0.46)); g.add(box(0.65, 0.38, 0.06, mats.slateBoard, -0.48, 1.27, 0.47));
  g.add(box(0.45, 0.04, 0.025, accent, -0.48, 1.32, 0.51, true)); addContactShadow(g, mats, 2, 1.45, 0.01); return g;
}
function planterLounge(mats: SceneMaterialLibrary, seed: number) {
  const g = new THREE.Group(); g.add(box(2.4, 0.4, 0.85, mats.rooftopBrick, 0, 0.2));
  for (let i = 0; i < 5; i++) { const shrub = tagMesh(new THREE.Mesh(new THREE.IcosahedronGeometry(0.34 + (i % 2) * 0.09, 1), i % 2 ? mats.shrubTeal : mats.plantLeafGreen)); shrub.position.set(-0.9 + i * 0.45, 0.58 + (i % 2) * 0.08, 0); shrub.scale.y = 1.25; g.add(shrub); }
  g.add(box(2.2, 0.12, 0.52, mats.benchWood, 0, 0.56, 0.86)); g.add(box(2.2, 0.58, 0.1, mats.benchWood, 0, 0.84, 1.08));
  for (const x of [-0.82, 0.82]) { g.add(box(0.1, 0.52, 0.1, mats.metalPole, x, 0.28, 0.86)); g.add(box(0.12, 0.65, 0.55, mats.metalPole, x, 0.86, 0.78)); }
  addContactShadow(g, mats, 2.7, 2, 0.01); return g;
}
function lightString(mats: SceneMaterialLibrary, accent: Mat, seed: number) {
  const g = new THREE.Group(); const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) { const f = i / 24; pts.push(new THREE.Vector3(-11 + f * 22, 6.8 - Math.sin(f * Math.PI) * 1.35, 0)); }
  const cable = tagMesh(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.022, 5, false), mats.metalPole)); g.add(cable);
  for (let i = 0; i < 15; i++) { const f = (i + 0.5) / 15; const x = -11 + f * 22; const y = 6.8 - Math.sin(f * Math.PI) * 1.35; g.add(box(0.025, 0.32, 0.025, mats.metalPole, x, y - 0.16));
    const bulb = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.1 + (i % 3) * 0.015), [mats.pavilionCoreGlow, accent, mats.neonMagenta][(i + seed) % 3]), { isEmissive: true }); bulb.position.set(x, y - 0.38, 0); g.add(bulb);
    if (i % 3 === 0) { const pennant = box(0.34, 0.4, 0.035, i % 2 ? mats.awningTeal : mats.awningMagenta, x + 0.24, y - 0.55); pennant.rotation.z = 0.12; g.add(pennant); }
  } return g;
}
function drain(mats: SceneMaterialLibrary) {
  const g = new THREE.Group(); g.add(box(0.75, 0.025, 0.48, mats.manhole, 0, 0.012));
  for (let i = 0; i < 7; i++) g.add(box(0.055, 0.02, 0.42, mats.ductMetal, -0.3 + i * 0.1, 0.035)); return g;
}
function signatureStation(sceneId: SceneId, mats: SceneMaterialLibrary, accent: Mat) {
  const g = new THREE.Group(); const water = ['canal', 'dock', 'boardwalk', 'riverside'].includes(sceneId); const transit = ['station', 'terminal', 'overpass', 'street'].includes(sceneId); const leisure = ['skybar', 'rooftop', 'courtyard', 'market', 'village', 'cinema'].includes(sceneId);
  if (water) {
    g.add(box(3.2, 0.25, 1.3, mats.woodBrown, 0, 0.18)); for (let i = 0; i < 5; i++) { const buoy = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.075, 7, 16), i % 2 ? mats.lifebuoyOrange : mats.neonCyan), { isEmissive: i % 2 === 0 }); buoy.position.set(-1.1 + i * 0.55, 0.75, 0); g.add(buoy); }
    for (let i = 0; i < 4; i++) g.add(cylinder(0.08, 0.65, mats.woodBrown, -1.15 + i * 0.75, 0.45, 0.48));
  } else if (transit) {
    for (let i = 0; i < 3; i++) { g.add(box(0.5, 1.05, 0.8, mats.ductMetal, -0.8 + i * 0.8, 0.52)); g.add(box(0.34, 0.28, 0.05, mats.windowCyan, -0.8 + i * 0.8, 0.86, 0.43, true)); g.add(box(0.7, 0.05, 0.08, accent, -0.4 + i * 0.8, 0.72, 0, true)); }
  } else if (leisure) {
    g.add(cylinder(1.15, 0.18, mats.woodBrown, 0, 0.78)); g.add(cylinder(0.09, 0.75, mats.metalPole, 0, 0.38));
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; g.add(cylinder(0.28, 0.12, mats.sofaPlum, Math.cos(a) * 1.6, 0.62, Math.sin(a) * 1.6)); g.add(cylinder(0.06, 0.58, mats.metalPole, Math.cos(a) * 1.6, 0.29, Math.sin(a) * 1.6)); }
    for (let i = 0; i < 5; i++) g.add(cylinder(0.07, 0.18 + (i % 2) * 0.1, i % 2 ? mats.ceramicCream : mats.neonMagenta, -0.55 + i * 0.27, 0.98, 0, i % 2 === 0));
  } else {
    g.add(box(2.6, 1.55, 0.35, mats.ductMetal, 0, 0.8)); for (let i = 0; i < 8; i++) g.add(box(0.23, 0.32, 0.12, i % 2 ? mats.containerTeal : mats.fireRed, -0.95 + (i % 4) * 0.62, 0.55 + Math.floor(i / 4) * 0.58, 0.24));
    g.add(box(2.7, 0.06, 0.08, accent, 0, 1.62, 0.18, true));
  }
  addContactShadow(g, mats, 3.4, 3.4, 0.01); return g;
}
function microDrone(mats: SceneMaterialLibrary, accent: Mat) {
  const g = new THREE.Group(); g.add(box(0.75, 0.22, 0.52, mats.carBodySlate, 0, 0)); g.add(box(0.42, 0.12, 0.3, mats.carGlass, 0, 0.16));
  const rotors: THREE.Object3D[] = []; for (const x of [-0.58, 0.58]) for (const z of [-0.45, 0.45]) { g.add(box(0.55, 0.05, 0.05, mats.metalPole, x * 0.55, 0, z * 0.55)); const rotor = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 5, 16), accent), { isEmissive: true }); rotor.rotation.x = Math.PI / 2; rotor.position.set(x, 0.03, z); g.add(rotor); rotors.push(rotor); }
  g.userData.rotors = rotors; return g;
}
function horrorUpgrade(world: WorldSceneBundle, mats: SceneMaterialLibrary, sceneId: SceneId, added: THREE.Object3D[]) {
  const seed = HORROR.indexOf(sceneId); const accent = seed % 2 ? mats.neonOrange : mats.neonCyan;
  for (let i = 0; i < 4; i++) { const pipe = cylinder(0.045 + i * 0.008, 4.4, i === 0 ? accent : mats.ductMetal, -2.4 + i * 0.17, 2.2, -2.65, i === 0); world.propsGroup.add(pipe); added.push(pipe); }
  for (let i = 0; i < 12; i++) { const file = box(0.34, 0.05 + (i % 3) * 0.025, 0.46, i % 2 ? mats.burlapTan : mats.slateBoard, -1.8 + (i % 4) * 0.38, 0.1 + Math.floor(i / 4) * 0.07, 0.8); file.rotation.y = (i % 4 - 1.5) * 0.13; world.propsGroup.add(file); added.push(file); }
  const emergency = infoPylon(mats, accent); emergency.scale.setScalar(0.48); emergency.position.set(2.15, 0, -2.4); world.propsGroup.add(emergency); added.push(emergency);
  for (let i = 0; i < 3; i++) { const lamp = box(0.48, 0.12, 0.1, i === 1 ? mats.taillightRed : accent, -1 + i, 2.48, -2.75, true); world.propsGroup.add(lamp); added.push(lamp); }
}

/** V2.6 density pass: meaningful service infrastructure, social spaces, signage, wear and micro-life for every original scene. */
export function attachV26Showcase(sceneId: SceneId, world: WorldSceneBundle, mats: SceneMaterialLibrary): void {
  if (NEW_SCENES.includes(sceneId)) return;
  const added: THREE.Object3D[] = []; if (HORROR.includes(sceneId)) { horrorUpgrade(world, mats, sceneId, added); }
  else {
    const order = (Object.keys(world).length + sceneId.length) % 3; const accent = order === 0 ? mats.neonCyan : order === 1 ? mats.neonMagenta : mats.neonOrange;
    for (let i = 0; i < 2; i++) { const p = infoPylon(mats, accent); p.position.set(i ? 8.4 : -8.4, 0.03, i ? -7.2 : 5.8); p.rotation.y = i ? -0.35 : 0.35; world.propsGroup.add(p); added.push(p); }
    for (let i = 0; i < 4; i++) { const c = serviceCluster(mats, accent, i + sceneId.length); c.position.set((i % 2 ? 1 : -1) * (10.4 + (i % 3) * 0.5), 0.02, 8 - Math.floor(i / 2) * 15 - (i % 2) * 3); c.rotation.y = (i % 2 ? -1 : 1) * 0.28; world.propsGroup.add(c); added.push(c); }
    for (let i = 0; i < 3; i++) { const p = planterLounge(mats, i); p.position.set((i % 2 ? 1 : -1) * 7.4, 0.02, 9 - i * 10); p.rotation.y = i % 2 ? -Math.PI / 2 : Math.PI / 2; world.propsGroup.add(p); added.push(p); }
    for (let i = 0; i < 2; i++) { const s = lightString(mats, accent, i + sceneId.length); s.position.set(0, 0, 1 - i * 13); s.rotation.y = (i ? -1 : 1) * 0.08; world.surroundGroup.add(s); added.push(s); }
    for (let i = 0; i < 8; i++) { const d = drain(mats); d.position.set(i % 2 ? 4.1 : -4.1, 0.025, 11 - i * 4.2); d.rotation.y = i % 2 ? 0.1 : -0.1; world.groundGroup.add(d); added.push(d); }
    const signature = signatureStation(sceneId, mats, accent); signature.position.set(-6.4, 0.03, -2.8); signature.scale.setScalar(0.82); world.propsGroup.add(signature); added.push(signature);
    const drone = microDrone(mats, accent); drone.userData.isDynamic = true; drone.position.set(0, 5.5, -3); world.propsGroup.add(drone); const prev = world.update;
    world.update = (dt, elapsed) => { prev(dt, elapsed); drone.position.set(Math.sin(elapsed * 0.17 + sceneId.length) * 7.5, 5.4 + Math.sin(elapsed * 0.8) * 0.35, -4 + Math.cos(elapsed * 0.17 + sceneId.length) * 6); drone.rotation.y = -elapsed * 0.17; for (const rotor of drone.userData.rotors as THREE.Object3D[]) rotor.rotation.z = elapsed * 12; };
  }
  if (added.length && world.wireframeGroup) appendStaticWireframesToLayer(added, world.wireframeGroup, 'props', mats.wireframeLine);
}
