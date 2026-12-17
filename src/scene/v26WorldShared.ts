import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { SceneId, WorldSceneBundle } from './types';
import { addContactShadow, buildLayerEdgeWireframes, createChamferedBoxGeometry, tagMesh } from './geometryBuilders';
export { addContactShadow };
import { addGroundReflectionBand, buildNeonNightSky } from './neonSceneHelpers';
import { getGlowSpriteTexture } from './sceneOptimizer';

export type V26SceneId = Extract<SceneId, 'greenhouse' | 'amusement' | 'temple' | 'skyport' | 'aquarium' | 'crystal' | 'racetrack' | 'waterstage' | 'rainforest' | 'orbital'>;
export type Mat = THREE.MeshStandardMaterial;
export type Motion = { obj: THREE.Object3D; kind: 'spinY' | 'spinZ' | 'hover' | 'orbit' | 'pulse' | 'elevator' | 'boat'; speed: number; phase: number; radius: number; baseY: number; centerX: number; centerZ: number; aspect?: number; upright?: THREE.Object3D[] };

export const TAU = Math.PI * 2;
export function seeded(seed: number) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function box(w: number, h: number, d: number, mat: Mat, x = 0, y = h / 2, z = 0, emissive = false) {
  const m = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(w, h, d, Math.min(0.06, w * 0.04, h * 0.08, d * 0.04)), mat), { isEmissive: emissive });
  m.position.set(x, y, z); m.castShadow = !emissive; m.receiveShadow = !emissive; return m;
}
export function cyl(rt: number, rb: number, h: number, mat: Mat, x = 0, y = h / 2, z = 0, sides = 12, emissive = false) {
  const m = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, sides), mat), { isEmissive: emissive });
  m.position.set(x, y, z); m.castShadow = !emissive; return m;
}
export function orb(r: number, mat: Mat, x = 0, y = r, z = 0, detail = 1, emissive = false) {
  const m = tagMesh(new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), mat), { isEmissive: emissive });
  m.position.set(x, y, z); m.castShadow = !emissive; return m;
}
export function ring(r: number, tube: number, mat: Mat, emissive = true, segments = 40) {
  return tagMesh(new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, segments), mat), { isEmissive: emissive });
}
export function beam(a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: Mat, emissive = false) {
  const delta = b.clone().sub(a); const m = cyl(radius, radius, delta.length(), mat, 0, 0, 0, 8, emissive);
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); return m;
}
export function particleField(color: number, count: number, spread: [number, number, number], seed: number) {
  const rand = seeded(seed); const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { positions[i * 3] = (rand() - 0.5) * spread[0]; positions[i * 3 + 1] = rand() * spread[1]; positions[i * 3 + 2] = (rand() - 0.5) * spread[2]; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color, size: 0.18, map: getGlowSpriteTexture(), transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(geo, mat); pts.userData.isOverlay = true; return pts;
}
export function building(mats: SceneMaterialLibrary, w: number, h: number, d: number, seed = 1) {
  const g = new THREE.Group(); const rand = seeded(seed); const wall = [mats.wallDarkA, mats.wallDarkB, mats.wallDarkC][seed % 3];
  g.add(box(w, h, d, wall)); g.add(box(w + 0.22, 0.18, d + 0.22, mats.roofDark, 0, h + 0.09));
  const floors = Math.max(2, Math.floor(h / 2.3)); const cols = Math.max(2, Math.floor(w / 1.5));
  for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
    const wm = rand() > 0.38 ? (rand() > 0.5 ? mats.windowWarm : mats.windowCyan) : mats.windowDark;
    const win = box(Math.min(0.8, w / cols * 0.56), 0.65, 0.05, wm, -w * 0.38 + c * w * 0.76 / Math.max(1, cols - 1), 1.15 + f * (h - 1.5) / floors, d / 2 + 0.03, wm !== mats.windowDark); g.add(win);
  }
  for (const sx of [-1, 1]) g.add(box(0.1, h, 0.12, seed % 2 ? mats.neonCyan : mats.neonMagenta, sx * (w / 2 + 0.04), h / 2, d / 2 + 0.05, true));
  g.add(box(w * 0.32, 0.65, d * 0.3, mats.ductMetal, 0, h + 0.42)); g.add(cyl(0.05, 0.05, 2.2, mats.metalPole, w * 0.25, h + 1.1, 0, 8));
  g.add(orb(0.12, mats.neonOrange, w * 0.25, h + 2.25, 0, 0, true)); addContactShadow(g, mats, w + 0.4, d + 0.4, 0.01); return g;
}
export function tree(mats: SceneMaterialLibrary, scale = 1, seed = 1) {
  const g = new THREE.Group(); g.add(cyl(0.14 * scale, 0.22 * scale, 2.6 * scale, mats.woodBrown, 0, 1.3 * scale, 0, 7));
  for (let i = 0; i < 4; i++) { const a = i * 2.4 + seed; const leaf = orb((0.85 + (i % 2) * 0.2) * scale, i % 2 ? mats.shrubTeal : mats.plantLeafGreen, Math.sin(a) * 0.48 * scale, (2.35 + i * 0.36) * scale, Math.cos(a) * 0.48 * scale, 1); leaf.scale.y = 1.25; g.add(leaf); }
  addContactShadow(g, mats, 1.5 * scale, 1.5 * scale, 0.015); return g;
}
export function lamp(mats: SceneMaterialLibrary, color: Mat, h = 3.4) {
  const g = new THREE.Group(); g.add(cyl(0.055, 0.09, h, mats.metalPole, 0, h / 2, 0, 8));
  g.add(box(0.75, 0.06, 0.08, mats.metalPole, 0.32, h - 0.06)); g.add(box(0.4, 0.14, 0.22, color, 0.58, h - 0.17, 0, true));
  g.add(ring(0.18, 0.025, color).rotateX(Math.PI / 2).translateY(h - 0.45)); addContactShadow(g, mats, 0.55, 0.55, 0.01); return g;
}
export function person(mats: SceneMaterialLibrary, seed = 1) {
  const g = new THREE.Group(); const cloth = seed % 2 ? mats.pedestrianMid : mats.carBodyPlum;
  g.add(cyl(0.16, 0.21, 0.72, cloth, 0, 0.83, 0, 7)); g.add(orb(0.17, mats.burlapTan, 0, 1.34, 0, 1));
  for (const sx of [-1, 1]) { const leg = box(0.11, 0.56, 0.12, mats.pedestrianDark, sx * 0.09, 0.3); leg.rotation.z = sx * 0.06; g.add(leg); }
  addContactShadow(g, mats, 0.5, 0.5, 0.01); return g;
}
export function booth(mats: SceneMaterialLibrary, accent: Mat, seed = 1) {
  const g = new THREE.Group(); g.add(box(2.5, 0.85, 1.6, mats.woodBrown, 0, 0.43)); g.add(box(2.75, 0.12, 1.9, accent, 0, 2.25));
  for (const x of [-1.12, 1.12]) for (const z of [-0.67, 0.67]) g.add(box(0.07, 2.2, 0.07, mats.metalPole, x, 1.1, z));
  for (let i = 0; i < 8; i++) g.add(box(0.2, 0.18 + (i % 3) * 0.08, 0.22, [mats.ceramicCream, mats.containerTeal, mats.awningOchre][(i + seed) % 3], -0.86 + (i % 4) * 0.56, 0.96, -0.35 + Math.floor(i / 4) * 0.65));
  for (let i = 0; i < 5; i++) g.add(orb(0.07, mats.pavilionCoreGlow, -0.9 + i * 0.45, 2.05, 0.84, 0, true)); addContactShadow(g, mats, 2.8, 1.9, 0.01); return g;
}
export function holoPylon(mats: SceneMaterialLibrary, accent: Mat, motions: Motion[], seed = 1) {
  const g = new THREE.Group(); g.add(cyl(0.52, 0.72, 0.36, mats.ductMetal, 0, 0.18)); g.add(cyl(0.1, 0.18, 2.2, mats.metalPole, 0, 1.4));
  const pivot = new THREE.Group(); pivot.position.y = 2.45; const r1 = ring(0.72, 0.035, accent); const r2 = ring(0.46, 0.025, mats.neonMagenta); r2.rotation.x = Math.PI / 2; pivot.add(r1, r2, orb(0.18, accent, 0, 0, 0, 1, true)); g.add(pivot);
  motions.push({ obj: pivot, kind: 'spinY', speed: 0.7 + seed * 0.03, phase: seed, radius: 0, baseY: 0, centerX: 0, centerZ: 0 }); addContactShadow(g, mats, 1.4, 1.4, 0.01); return g;
}
export function shuttle(mats: SceneMaterialLibrary, accent: Mat) {
  const g = new THREE.Group(); const body = box(3.6, 0.75, 1.35, mats.carBodySlate, 0, 0.9); body.scale.x = 1; g.add(body);
  const nose = cyl(0, 0.67, 1.25, mats.carBodySlate, -2.35, 0.9, 0, 8); nose.rotation.z = Math.PI / 2; g.add(nose);
  g.add(box(1.4, 0.42, 1.1, mats.carGlass, -0.4, 1.45)); for (const z of [-0.86, 0.86]) { g.add(box(2.4, 0.12, 0.75, mats.carBodyNavy, 0.25, 0.75, z)); g.add(cyl(0.2, 0.2, 0.5, accent, 1.5, 0.86, z, 12, true).rotateZ(Math.PI / 2)); }
  g.add(box(2.7, 0.08, 0.08, accent, 0, 0.78, 0.72, true)); return g;
}
function addSkyline(world: WorldSceneBundle, mats: SceneMaterialLibrary, seed: number, software: boolean) {
  const rand = seeded(seed); const count = software ? 12 : 20;
  for (let i = 0; i < count; i++) { const a = (i / count) * TAU; const r = 34 + rand() * 16; const h = 7 + rand() * 17; const b = building(mats, 4 + rand() * 4, h, 4 + rand() * 4, seed + i); b.position.set(Math.sin(a) * r, 0, -8 + Math.cos(a) * r); b.rotation.y = -a + Math.PI; world.surroundGroup.add(b); }
}
export function addCommon(world: WorldSceneBundle, mats: SceneMaterialLibrary, seed: number, accent: Mat, motions: Motion[]) {
  const rand = seeded(seed); for (let i = 0; i < 14; i++) { const side = i % 2 ? 1 : -1; const l = lamp(mats, i % 3 ? accent : mats.neonMagenta, 3 + (i % 3) * 0.25); l.position.set(side * (8.8 + (i % 3)), 0, 13 - i * 2.7); l.rotation.y = side > 0 ? Math.PI : 0; world.propsGroup.add(l); }
  for (let i = 0; i < 18; i++) { const p = person(mats, seed + i); p.position.set((rand() - 0.5) * 13, 0.03, 12 - rand() * 29); p.rotation.y = rand() * TAU; world.propsGroup.add(p); }
  for (let i = 0; i < 12; i++) { const strip = box(0.09, 0.025, 1.6, i % 2 ? accent : mats.neonMagenta, i % 2 ? -4.8 : 4.8, 0.03, 13 - i * 3.1, true); world.groundGroup.add(strip); }
  for (let i = 0; i < 8; i++) { const crate = box(0.65 + rand() * 0.35, 0.45 + rand() * 0.35, 0.65, i % 2 ? mats.crateMid : mats.containerTeal, (i % 2 ? -1 : 1) * (10.8 + rand() * 2), 0.3, 7 - i * 4); crate.rotation.y = rand() * 0.7; world.propsGroup.add(crate); }
  for (const x of [-7.2, 7.2]) { const h = holoPylon(mats, accent, motions, seed + Math.round(x)); h.position.set(x, 0, 7.2); world.propsGroup.add(h); }
  addGroundReflectionBand(world.groundGroup, -2.4, 0.035, 2, 2.4, 12, mats.reflCyan); addGroundReflectionBand(world.groundGroup, 2.4, 0.035, -7, 2.4, 13, mats.reflMagenta);
}
export function baseWorld(mats: SceneMaterialLibrary, seed: number, groundMat: Mat, isSoftwareGl: boolean) {
  const world: WorldSceneBundle = { rootGroup: new THREE.Group(), skyGroup: buildNeonNightSky(mats, { seed }), groundGroup: new THREE.Group(), focalGroup: new THREE.Group(), surroundGroup: new THREE.Group(), propsGroup: new THREE.Group(), scaleGridGroup: new THREE.Group(), lightsGroup: new THREE.Group(), wireframeGroup: new THREE.Group(), dynamicWireframes: [], update: () => {}, nightBgHex: 0x080d24, nightFogHex: 0x121936, nightFogDensity: 0.011, bloomStrength: 0.32, bloomThreshold: 0.82 };
  world.rootGroup.add(world.skyGroup, world.groundGroup, world.focalGroup, world.surroundGroup, world.propsGroup, world.scaleGridGroup, world.lightsGroup, world.wireframeGroup);
  const groundGeo = new THREE.PlaneGeometry(180, 180); groundGeo.rotateX(-Math.PI / 2); const ground = tagMesh(new THREE.Mesh(groundGeo, groundMat)); ground.position.z = -15; ground.receiveShadow = true; world.groundGroup.add(ground);
  const hemi = new THREE.HemisphereLight(0x6278bd, 0x10162b, 0.56); const key = new THREE.DirectionalLight(0xa9c7ff, 0.72); key.position.set(-18, 30, 16); key.castShadow = !isSoftwareGl; world.lightsGroup.add(hemi, key);
  const grid = new THREE.GridHelper(60, 60, 0x45dffc, 0x29365b); grid.position.y = 0.06; (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.22; world.scaleGridGroup.add(grid); world.scaleGridGroup.visible = false;
  addSkyline(world, mats, seed, isSoftwareGl); return world;
}
export function finishWorld(world: WorldSceneBundle, mats: SceneMaterialLibrary, motions: Motion[], particles: THREE.Points[]) {
  for (const motion of motions) motion.obj.userData.isDynamic = true;
  for (let i = 0; i < 4; i++) { const pt = new THREE.PointLight([0x36dfff, 0xff45a8, 0xffc36b, 0x796dff][i], 11, 19, 1.8); pt.position.set((i % 2 ? 1 : -1) * 7, 5 + (i % 2), 4 - Math.floor(i / 2) * 13); world.lightsGroup.add(pt); }
  buildLayerEdgeWireframes(world.focalGroup, world.wireframeGroup, world.dynamicWireframes, 'focal', mats.wireframeLine); buildLayerEdgeWireframes(world.groundGroup, world.wireframeGroup, world.dynamicWireframes, 'ground', mats.wireframeLine); buildLayerEdgeWireframes(world.propsGroup, world.wireframeGroup, world.dynamicWireframes, 'props', mats.wireframeLine); buildLayerEdgeWireframes(world.surroundGroup, world.wireframeGroup, world.dynamicWireframes, 'surround', mats.wireframeLine); world.wireframeGroup.visible = false;
  world.update = (_dt, t) => { for (const m of motions) { if (m.kind === 'spinY') m.obj.rotation.y = t * m.speed + m.phase; else if (m.kind === 'spinZ') { m.obj.rotation.z = t * m.speed + m.phase; if (m.upright) for (const child of m.upright) child.rotation.z = -m.obj.rotation.z; } else if (m.kind === 'hover') m.obj.position.y = m.baseY + Math.sin(t * m.speed + m.phase) * 0.35; else if (m.kind === 'pulse') { const s = 1 + Math.sin(t * m.speed + m.phase) * 0.08; m.obj.scale.setScalar(s); } else if (m.kind === 'orbit') { const a = t * m.speed + m.phase; m.obj.position.set(m.centerX + Math.cos(a) * m.radius, m.baseY + Math.sin(a * 2) * 0.18, m.centerZ + Math.sin(a) * m.radius * (m.aspect ?? 1)); m.obj.rotation.y = -a; } else if (m.kind === 'elevator') m.obj.position.y = m.baseY + (Math.sin(t * m.speed + m.phase) * 0.5 + 0.5) * m.radius; else if (m.kind === 'boat') { m.obj.position.x = m.centerX + Math.sin(t * m.speed + m.phase) * m.radius; m.obj.position.y = m.baseY + Math.sin(t * 1.2 + m.phase) * 0.08; m.obj.rotation.z = Math.sin(t * 0.8 + m.phase) * 0.025; } } for (let i = 0; i < particles.length; i++) { particles[i].rotation.y = t * (0.018 + i * 0.007); particles[i].position.y = Math.sin(t * 0.3 + i) * 0.18; } };
  return world;
}

export function satelliteDistrict(sceneId: V26SceneId, world: WorldSceneBundle, mats: SceneMaterialLibrary, motions: Motion[]) {
  const accent = ['temple', 'amusement', 'waterstage'].includes(sceneId) ? mats.neonOrange : ['crystal', 'orbital'].includes(sceneId) ? mats.neonPurple : mats.neonCyan;
  const outer = ['racetrack', 'waterstage', 'rainforest'].includes(sceneId) ? 29 : 18;
  const stations: Array<[number, number, number]> = [[-outer, 3, 0.18], [outer, 2, -0.2], [-outer, -19, 0.42], [outer, -20, -0.35]];
  for (let s = 0; s < stations.length; s++) {
    const [x, z, rot] = stations[s]; const station = new THREE.Group(); station.position.set(x, 0, z); station.rotation.y = rot;
    station.add(box(7.2, 0.35, 5.8, s % 2 ? mats.sidewalkDark : mats.stoneEmbankmentDark, 0, 0.17));
    for (const px of [-2.8, 2.8]) for (const pz of [-2, 2]) station.add(box(0.16, 3.5, 0.16, mats.ductMetal, px, 1.95, pz));
    station.add(box(6.6, 0.22, 5.1, sceneId === 'temple' ? mats.fireRed : sceneId === 'rainforest' ? mats.woodBrown : mats.roofDark, 0, 3.8));
    station.add(box(6.8, 0.06, 0.12, accent, 0, 3.72, 2.58, true));
    for (let j = 0; j < 8; j++) {
      const px = -2.35 + (j % 4) * 1.55; const pz = -1.2 + Math.floor(j / 4) * 2.1;
      if (sceneId === 'greenhouse' || sceneId === 'rainforest') {
        station.add(cyl(0.5, 0.5, 0.42, mats.rooftopBrick, px, 0.55, pz)); const plant = tree(mats, 0.28 + (j % 3) * 0.08, j); plant.position.set(px, 0.75, pz); station.add(plant);
      } else if (sceneId === 'aquarium') {
        station.add(cyl(0.52, 0.52, 0.9, mats.glassPaleBlue, px, 0.82, pz)); station.add(ring(0.55, 0.035, accent).rotateX(Math.PI / 2).translateX(px).translateY(1.68).translateZ(pz)); station.add(orb(0.13, mats.neonYellow, px, 1.0, pz, 0, true));
      } else if (sceneId === 'crystal') {
        const shard = cyl(0, 0.35 + (j % 3) * 0.1, 1.1 + (j % 4) * 0.32, j % 2 ? mats.neonPurple : mats.neonCyan, px, 0.9, pz, 5, true); shard.rotation.z = (j % 3 - 1) * 0.16; station.add(shard);
      } else if (sceneId === 'skyport' || sceneId === 'orbital') {
        station.add(box(0.95, 0.7 + (j % 3) * 0.25, 0.85, j % 2 ? mats.containerTeal : mats.containerRust, px, 0.72, pz)); station.add(box(0.72, 0.05, 0.06, accent, px, 1.15, pz + 0.45, true));
      } else if (sceneId === 'racetrack') {
        station.add(box(1.15, 0.48, 0.72, j % 2 ? mats.carBodyPlum : mats.carBodyYellow, px, 0.63, pz)); station.add(box(0.72, 0.28, 0.6, mats.carGlass, px, 1.0, pz)); station.add(box(0.9, 0.06, 0.06, accent, px, 0.52, pz + 0.38, true));
      } else if (sceneId === 'waterstage') {
        station.add(cyl(0.4, 0.4, 0.3, mats.woodBrown, px, 0.6, pz)); station.add(orb(0.24, j % 2 ? mats.pavilionCoreGlow : mats.neonMagenta, px, 1.25, pz, 1, true)); station.add(cyl(0.025, 0.025, 0.7, mats.metalPole, px, 0.95, pz));
      } else if (sceneId === 'temple') {
        station.add(box(0.85, 1.15, 0.65, mats.woodBrown, px, 0.93, pz)); station.add(box(1.15, 0.16, 0.9, mats.fireRed, px, 1.6, pz)); station.add(orb(0.12, mats.pavilionCoreGlow, px, 1.15, pz + 0.38, 0, true));
      } else {
        station.add(box(1.15, 0.8, 0.85, j % 2 ? mats.awningMagenta : mats.awningTeal, px, 0.77, pz)); station.add(box(0.9, 0.4, 0.06, mats.windowWarm, px, 1.0, pz + 0.46, true));
      }
    }
    for (let j = 0; j < 6; j++) station.add(orb(0.09, j % 2 ? accent : mats.pavilionCoreGlow, -2.5 + j, 3.45, 2.4, 0, true));
    addContactShadow(station, mats, 7.4, 6, 0.01); world.surroundGroup.add(station);
    const path = box(2.1, 0.06, Math.max(3, Math.abs(z + 4)), mats.sidewalk, x * 0.72, 0.04, (z - 4) / 2); path.rotation.y = -rot * 0.5; world.groundGroup.add(path);
  }
  for (let i = 0; i < 24; i++) {
    const side = i % 2 ? 1 : -1; const row = Math.floor(i / 2); const z = 16 - row * 3.2;
    const bollard = new THREE.Group(); bollard.add(cyl(0.08, 0.08, 0.55, mats.ductMetal, 0, 0.28)); bollard.add(cyl(0.105, 0.105, 0.12, accent, 0, 0.52, 0, 8, true));
    bollard.position.set(side * 6.2, 0, z); world.propsGroup.add(bollard);
    if (i % 4 === 0) { const banner = box(0.55, 1.1, 0.05, i % 8 ? mats.awningViolet : mats.awningTeal, side * 6.2, 2.25, z); banner.rotation.y = side * 0.12; world.propsGroup.add(banner); }
  }
  const beacon = holoPylon(mats, accent, motions, 390); beacon.scale.setScalar(1.35); beacon.position.set(0, 0, 13.5); world.propsGroup.add(beacon);
}
