import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { DynamicWireframeItem, SceneId, WorldSceneBundle } from './types';
import { addContactShadow, buildLayerEdgeWireframes, createChamferedBoxGeometry, tagMesh } from './geometryBuilders';
import { addGroundReflectionBand, buildNeonNightSky } from './neonSceneHelpers';

export type V26SceneId = Extract<SceneId, 'greenhouse' | 'amusement' | 'temple' | 'skyport' | 'aquarium' | 'crystal' | 'racetrack' | 'waterstage' | 'rainforest' | 'orbital'>;
type Mat = THREE.MeshStandardMaterial;
type Motion = { obj: THREE.Object3D; kind: 'spinY' | 'spinZ' | 'hover' | 'orbit' | 'pulse' | 'elevator' | 'boat'; speed: number; phase: number; radius: number; baseY: number; centerX: number; centerZ: number; aspect?: number; upright?: THREE.Object3D[] };

const TAU = Math.PI * 2;
function seeded(seed: number) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function box(w: number, h: number, d: number, mat: Mat, x = 0, y = h / 2, z = 0, emissive = false) {
  const m = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(w, h, d, Math.min(0.06, w * 0.04, h * 0.08, d * 0.04)), mat), { isEmissive: emissive });
  m.position.set(x, y, z); m.castShadow = !emissive; m.receiveShadow = !emissive; return m;
}
function cyl(rt: number, rb: number, h: number, mat: Mat, x = 0, y = h / 2, z = 0, sides = 12, emissive = false) {
  const m = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, sides), mat), { isEmissive: emissive });
  m.position.set(x, y, z); m.castShadow = !emissive; return m;
}
function orb(r: number, mat: Mat, x = 0, y = r, z = 0, detail = 1, emissive = false) {
  const m = tagMesh(new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), mat), { isEmissive: emissive });
  m.position.set(x, y, z); m.castShadow = !emissive; return m;
}
function ring(r: number, tube: number, mat: Mat, emissive = true, segments = 40) {
  return tagMesh(new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, segments), mat), { isEmissive: emissive });
}
function beam(a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: Mat, emissive = false) {
  const delta = b.clone().sub(a); const m = cyl(radius, radius, delta.length(), mat, 0, 0, 0, 8, emissive);
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); return m;
}
function glowTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64; const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32); grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.25, 'rgba(255,255,255,.65)'); grad.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = grad; ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}
function particleField(color: number, count: number, spread: [number, number, number], seed: number) {
  const rand = seeded(seed); const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { positions[i * 3] = (rand() - 0.5) * spread[0]; positions[i * 3 + 1] = rand() * spread[1]; positions[i * 3 + 2] = (rand() - 0.5) * spread[2]; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color, size: 0.18, map: glowTexture(), transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(geo, mat); pts.userData.isOverlay = true; return pts;
}
function building(mats: SceneMaterialLibrary, w: number, h: number, d: number, seed = 1) {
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
function tree(mats: SceneMaterialLibrary, scale = 1, seed = 1) {
  const g = new THREE.Group(); g.add(cyl(0.14 * scale, 0.22 * scale, 2.6 * scale, mats.woodBrown, 0, 1.3 * scale, 0, 7));
  for (let i = 0; i < 4; i++) { const a = i * 2.4 + seed; const leaf = orb((0.85 + (i % 2) * 0.2) * scale, i % 2 ? mats.shrubTeal : mats.plantLeafGreen, Math.sin(a) * 0.48 * scale, (2.35 + i * 0.36) * scale, Math.cos(a) * 0.48 * scale, 1); leaf.scale.y = 1.25; g.add(leaf); }
  addContactShadow(g, mats, 1.5 * scale, 1.5 * scale, 0.015); return g;
}
function lamp(mats: SceneMaterialLibrary, color: Mat, h = 3.4) {
  const g = new THREE.Group(); g.add(cyl(0.055, 0.09, h, mats.metalPole, 0, h / 2, 0, 8));
  g.add(box(0.75, 0.06, 0.08, mats.metalPole, 0.32, h - 0.06)); g.add(box(0.4, 0.14, 0.22, color, 0.58, h - 0.17, 0, true));
  g.add(ring(0.18, 0.025, color).rotateX(Math.PI / 2).translateY(h - 0.45)); addContactShadow(g, mats, 0.55, 0.55, 0.01); return g;
}
function person(mats: SceneMaterialLibrary, seed = 1) {
  const g = new THREE.Group(); const cloth = seed % 2 ? mats.pedestrianMid : mats.carBodyPlum;
  g.add(cyl(0.16, 0.21, 0.72, cloth, 0, 0.83, 0, 7)); g.add(orb(0.17, mats.burlapTan, 0, 1.34, 0, 1));
  for (const sx of [-1, 1]) { const leg = box(0.11, 0.56, 0.12, mats.pedestrianDark, sx * 0.09, 0.3); leg.rotation.z = sx * 0.06; g.add(leg); }
  addContactShadow(g, mats, 0.5, 0.5, 0.01); return g;
}
function booth(mats: SceneMaterialLibrary, accent: Mat, seed = 1) {
  const g = new THREE.Group(); g.add(box(2.5, 0.85, 1.6, mats.woodBrown, 0, 0.43)); g.add(box(2.75, 0.12, 1.9, accent, 0, 2.25));
  for (const x of [-1.12, 1.12]) for (const z of [-0.67, 0.67]) g.add(box(0.07, 2.2, 0.07, mats.metalPole, x, 1.1, z));
  for (let i = 0; i < 8; i++) g.add(box(0.2, 0.18 + (i % 3) * 0.08, 0.22, [mats.ceramicCream, mats.containerTeal, mats.awningOchre][(i + seed) % 3], -0.86 + (i % 4) * 0.56, 0.96, -0.35 + Math.floor(i / 4) * 0.65));
  for (let i = 0; i < 5; i++) g.add(orb(0.07, mats.pavilionCoreGlow, -0.9 + i * 0.45, 2.05, 0.84, 0, true)); addContactShadow(g, mats, 2.8, 1.9, 0.01); return g;
}
function holoPylon(mats: SceneMaterialLibrary, accent: Mat, motions: Motion[], seed = 1) {
  const g = new THREE.Group(); g.add(cyl(0.52, 0.72, 0.36, mats.ductMetal, 0, 0.18)); g.add(cyl(0.1, 0.18, 2.2, mats.metalPole, 0, 1.4));
  const pivot = new THREE.Group(); pivot.position.y = 2.45; const r1 = ring(0.72, 0.035, accent); const r2 = ring(0.46, 0.025, mats.neonMagenta); r2.rotation.x = Math.PI / 2; pivot.add(r1, r2, orb(0.18, accent, 0, 0, 0, 1, true)); g.add(pivot);
  motions.push({ obj: pivot, kind: 'spinY', speed: 0.7 + seed * 0.03, phase: seed, radius: 0, baseY: 0, centerX: 0, centerZ: 0 }); addContactShadow(g, mats, 1.4, 1.4, 0.01); return g;
}
function shuttle(mats: SceneMaterialLibrary, accent: Mat) {
  const g = new THREE.Group(); const body = box(3.6, 0.75, 1.35, mats.carBodySlate, 0, 0.9); body.scale.x = 1; g.add(body);
  const nose = cyl(0, 0.67, 1.25, mats.carBodySlate, -2.35, 0.9, 0, 8); nose.rotation.z = Math.PI / 2; g.add(nose);
  g.add(box(1.4, 0.42, 1.1, mats.carGlass, -0.4, 1.45)); for (const z of [-0.86, 0.86]) { g.add(box(2.4, 0.12, 0.75, mats.carBodyNavy, 0.25, 0.75, z)); g.add(cyl(0.2, 0.2, 0.5, accent, 1.5, 0.86, z, 12, true).rotateZ(Math.PI / 2)); }
  g.add(box(2.7, 0.08, 0.08, accent, 0, 0.78, 0.72, true)); return g;
}
function addSkyline(world: WorldSceneBundle, mats: SceneMaterialLibrary, seed: number, software: boolean) {
  const rand = seeded(seed); const count = software ? 12 : 20;
  for (let i = 0; i < count; i++) { const a = (i / count) * TAU; const r = 34 + rand() * 16; const h = 7 + rand() * 17; const b = building(mats, 4 + rand() * 4, h, 4 + rand() * 4, seed + i); b.position.set(Math.sin(a) * r, 0, -8 + Math.cos(a) * r); b.rotation.y = -a + Math.PI; world.surroundGroup.add(b); }
}
function addCommon(world: WorldSceneBundle, mats: SceneMaterialLibrary, seed: number, accent: Mat, motions: Motion[]) {
  const rand = seeded(seed); for (let i = 0; i < 14; i++) { const side = i % 2 ? 1 : -1; const l = lamp(mats, i % 3 ? accent : mats.neonMagenta, 3 + (i % 3) * 0.25); l.position.set(side * (8.8 + (i % 3)), 0, 13 - i * 2.7); l.rotation.y = side > 0 ? Math.PI : 0; world.propsGroup.add(l); }
  for (let i = 0; i < 18; i++) { const p = person(mats, seed + i); p.position.set((rand() - 0.5) * 13, 0.03, 12 - rand() * 29); p.rotation.y = rand() * TAU; world.propsGroup.add(p); }
  for (let i = 0; i < 12; i++) { const strip = box(0.09, 0.025, 1.6, i % 2 ? accent : mats.neonMagenta, i % 2 ? -4.8 : 4.8, 0.03, 13 - i * 3.1, true); world.groundGroup.add(strip); }
  for (let i = 0; i < 8; i++) { const crate = box(0.65 + rand() * 0.35, 0.45 + rand() * 0.35, 0.65, i % 2 ? mats.crateMid : mats.containerTeal, (i % 2 ? -1 : 1) * (10.8 + rand() * 2), 0.3, 7 - i * 4); crate.rotation.y = rand() * 0.7; world.propsGroup.add(crate); }
  for (const x of [-7.2, 7.2]) { const h = holoPylon(mats, accent, motions, seed + Math.round(x)); h.position.set(x, 0, 7.2); world.propsGroup.add(h); }
  addGroundReflectionBand(world.groundGroup, -2.4, 0.035, 2, 2.4, 12, mats.reflCyan); addGroundReflectionBand(world.groundGroup, 2.4, 0.035, -7, 2.4, 13, mats.reflMagenta);
}
function baseWorld(mats: SceneMaterialLibrary, seed: number, groundMat: Mat, isSoftwareGl: boolean) {
  const world: WorldSceneBundle = { rootGroup: new THREE.Group(), skyGroup: buildNeonNightSky(mats, { seed }), groundGroup: new THREE.Group(), focalGroup: new THREE.Group(), surroundGroup: new THREE.Group(), propsGroup: new THREE.Group(), scaleGridGroup: new THREE.Group(), lightsGroup: new THREE.Group(), wireframeGroup: new THREE.Group(), dynamicWireframes: [], update: () => {}, nightBgHex: 0x080d24, nightFogHex: 0x121936, nightFogDensity: 0.011, bloomStrength: 0.32, bloomThreshold: 0.82 };
  world.rootGroup.add(world.skyGroup, world.groundGroup, world.focalGroup, world.surroundGroup, world.propsGroup, world.scaleGridGroup, world.lightsGroup, world.wireframeGroup);
  const groundGeo = new THREE.PlaneGeometry(180, 180); groundGeo.rotateX(-Math.PI / 2); const ground = tagMesh(new THREE.Mesh(groundGeo, groundMat)); ground.position.z = -15; ground.receiveShadow = true; world.groundGroup.add(ground);
  const hemi = new THREE.HemisphereLight(0x6278bd, 0x10162b, 0.56); const key = new THREE.DirectionalLight(0xa9c7ff, 0.72); key.position.set(-18, 30, 16); key.castShadow = !isSoftwareGl; world.lightsGroup.add(hemi, key);
  const grid = new THREE.GridHelper(60, 60, 0x45dffc, 0x29365b); grid.position.y = 0.06; (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.22; world.scaleGridGroup.add(grid); world.scaleGridGroup.visible = false;
  addSkyline(world, mats, seed, isSoftwareGl); return world;
}
function finishWorld(world: WorldSceneBundle, mats: SceneMaterialLibrary, motions: Motion[], particles: THREE.Points[]) {
  for (const motion of motions) motion.obj.userData.isDynamic = true;
  for (let i = 0; i < 4; i++) { const pt = new THREE.PointLight([0x36dfff, 0xff45a8, 0xffc36b, 0x796dff][i], 11, 19, 1.8); pt.position.set((i % 2 ? 1 : -1) * 7, 5 + (i % 2), 4 - Math.floor(i / 2) * 13); world.lightsGroup.add(pt); }
  buildLayerEdgeWireframes(world.focalGroup, world.wireframeGroup, world.dynamicWireframes, 'focal', mats.wireframeLine); buildLayerEdgeWireframes(world.groundGroup, world.wireframeGroup, world.dynamicWireframes, 'ground', mats.wireframeLine); buildLayerEdgeWireframes(world.propsGroup, world.wireframeGroup, world.dynamicWireframes, 'props', mats.wireframeLine); buildLayerEdgeWireframes(world.surroundGroup, world.wireframeGroup, world.dynamicWireframes, 'surround', mats.wireframeLine); world.wireframeGroup.visible = false;
  world.update = (_dt, t) => { for (const m of motions) { if (m.kind === 'spinY') m.obj.rotation.y = t * m.speed + m.phase; else if (m.kind === 'spinZ') { m.obj.rotation.z = t * m.speed + m.phase; if (m.upright) for (const child of m.upright) child.rotation.z = -m.obj.rotation.z; } else if (m.kind === 'hover') m.obj.position.y = m.baseY + Math.sin(t * m.speed + m.phase) * 0.35; else if (m.kind === 'pulse') { const s = 1 + Math.sin(t * m.speed + m.phase) * 0.08; m.obj.scale.setScalar(s); } else if (m.kind === 'orbit') { const a = t * m.speed + m.phase; m.obj.position.set(m.centerX + Math.cos(a) * m.radius, m.baseY + Math.sin(a * 2) * 0.18, m.centerZ + Math.sin(a) * m.radius * (m.aspect ?? 1)); m.obj.rotation.y = -a; } else if (m.kind === 'elevator') m.obj.position.y = m.baseY + (Math.sin(t * m.speed + m.phase) * 0.5 + 0.5) * m.radius; else if (m.kind === 'boat') { m.obj.position.x = m.centerX + Math.sin(t * m.speed + m.phase) * m.radius; m.obj.position.y = m.baseY + Math.sin(t * 1.2 + m.phase) * 0.08; m.obj.rotation.z = Math.sin(t * 0.8 + m.phase) * 0.025; } } for (let i = 0; i < particles.length; i++) { particles[i].rotation.y = t * (0.018 + i * 0.007); particles[i].position.y = Math.sin(t * 0.3 + i) * 0.18; } };
  return world;
}

function greenhouse(world: WorldSceneBundle, mats: SceneMaterialLibrary, motions: Motion[], particles: THREE.Points[]) {
  const accent = mats.neonTeal; const terrace = cyl(10.8, 11.4, 0.55, mats.sidewalk, 0, 0.27, -5, 48); world.focalGroup.add(terrace);
  const dome = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(7.2, 40, 20, 0, TAU, 0, Math.PI / 2), mats.glassPaleBlue)); dome.position.set(0, 0.55, -5); dome.scale.y = 0.78; world.focalGroup.add(dome);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; const rib = ring(7.23, 0.045, i % 4 ? mats.metalPole : accent, i % 4 === 0, 56); rib.position.set(0, 0.55, -5); rib.scale.y = 0.78; rib.rotation.y = a; world.focalGroup.add(rib); }
  for (const y of [0.65, 2.1, 3.55, 4.9]) { const rr = 7.25 * Math.sqrt(Math.max(0.05, 1 - ((y - 0.55) / 5.65) ** 2)); const hoop = ring(rr, 0.045, accent); hoop.rotation.x = Math.PI / 2; hoop.position.set(0, y, -5); world.focalGroup.add(hoop); }
  for (let i = 0; i < 34; i++) { const a = i * 2.4; const r = 1.2 + (i % 6) * 0.83; const tr = tree(mats, 0.42 + (i % 4) * 0.11, i); tr.position.set(Math.cos(a) * r, 0.58, -5 + Math.sin(a) * r); world.focalGroup.add(tr); }
  for (const x of [-4.5, 4.5]) { world.focalGroup.add(box(0.65, 0.18, 12, mats.canalWater, x, 0.7, -5)); for (let i = 0; i < 5; i++) world.focalGroup.add(box(1.6, 0.12, 0.6, mats.woodBrown, x, 0.83, -9 + i * 2)); }
  for (const x of [-11.5, 11.5]) { const lab = building(mats, 5.2, 4.4, 5, 192 + Math.round(x)); lab.position.set(x, 0, -6); world.focalGroup.add(lab); const bridge = box(4.5, 0.25, 1.5, mats.metalPole, x * 0.64, 3.2, -5); world.focalGroup.add(bridge); }
  const pollen = particleField(0x9dffcf, 150, [19, 8, 22], 1901); pollen.position.set(0, 0.4, -5); world.propsGroup.add(pollen); particles.push(pollen);
  addCommon(world, mats, 190, accent, motions);
}

function amusement(world: WorldSceneBundle, mats: SceneMaterialLibrary, motions: Motion[]) {
  const wheelBase = new THREE.Group(); wheelBase.position.set(0, 7.2, -8); const rim = ring(6.1, 0.16, mats.neonMagenta); const rim2 = ring(5.75, 0.06, mats.neonCyan); wheelBase.add(rim, rim2);
  const cabins: THREE.Group[] = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; wheelBase.add(beam(new THREE.Vector3(), new THREE.Vector3(Math.cos(a) * 6, Math.sin(a) * 6, 0), 0.035, i % 2 ? mats.neonCyan : mats.metalPole, i % 2 === 0)); const cabin = new THREE.Group(); cabin.position.set(Math.cos(a) * 6, Math.sin(a) * 6, 0); cabin.add(box(0.9, 0.75, 0.8, i % 2 ? mats.carBodyYellow : mats.carBodyPlum, 0, -0.42)); cabin.add(box(1, 0.08, 0.9, mats.neonCyan, 0, 0.02, 0, true)); wheelBase.add(cabin); cabins.push(cabin); }
  wheelBase.add(orb(0.48, mats.neonOrange, 0, 0, 0, 2, true)); world.focalGroup.add(wheelBase); motions.push({ obj: wheelBase, kind: 'spinZ', speed: 0.07, phase: 0, radius: 0, baseY: 0, centerX: 0, centerZ: 0, upright: cabins });
  for (const x of [-3.2, 3.2]) world.focalGroup.add(beam(new THREE.Vector3(x, 0, -8), new THREE.Vector3(0, 7.2, -8), 0.18, mats.ductMetal));
  const carousel = new THREE.Group(); carousel.position.set(10, 0, -1); carousel.add(cyl(3, 3.2, 0.45, mats.awningViolet, 0, 0.22)); carousel.add(cyl(0.12, 0.12, 4.5, mats.metalPole, 0, 2.25)); const roof = cyl(0, 3.4, 1.3, mats.awningMagenta, 0, 4.1, 0, 16); carousel.add(roof);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; carousel.add(cyl(0.035, 0.035, 3, mats.neonYellow, Math.cos(a) * 2.2, 1.9, Math.sin(a) * 2.2, 6, true)); carousel.add(box(0.85, 0.4, 0.32, i % 2 ? mats.ceramicCream : mats.containerTeal, Math.cos(a) * 2.2, 1.05, Math.sin(a) * 2.2)); } world.focalGroup.add(carousel); motions.push({ obj: carousel, kind: 'spinY', speed: 0.18, phase: 0, radius: 0, baseY: 0, centerX: 0, centerZ: 0 });
  for (let i = 0; i < 6; i++) { const b = booth(mats, i % 2 ? mats.neonCyan : mats.neonMagenta, i); b.position.set(-10.5, 0, 7 - i * 4); b.rotation.y = Math.PI / 2; world.focalGroup.add(b); }
  const gate = new THREE.Group(); for (const x of [-4.5, 4.5]) gate.add(box(0.45, 4.8, 0.45, mats.ductMetal, x, 2.4)); gate.add(box(9.5, 0.45, 0.55, mats.neonMagenta, 0, 4.7, 0, true)); for (let i = 0; i < 9; i++) gate.add(orb(0.12, i % 2 ? mats.neonCyan : mats.neonYellow, -4 + i, 4.25, 0.3, 0, true)); gate.position.z = 10; world.focalGroup.add(gate); addCommon(world, mats, 200, mats.neonMagenta, motions);
}

function temple(world: WorldSceneBundle, mats: SceneMaterialLibrary, motions: Motion[], particles: THREE.Points[]) {
  for (let i = 0; i < 22; i++) world.groundGroup.add(box(10 + i * 0.14, 0.18 + i * 0.1, 0.85, mats.stoneEmbankment, 0, 0.09 + i * 0.05, 12 - i * 0.85));
  for (let g = 0; g < 5; g++) { const torii = new THREE.Group(); const w = 7.8 - g * 0.35; for (const x of [-w / 2, w / 2]) { torii.add(cyl(0.18, 0.24, 4.6, mats.fireRed, x, 2.3)); torii.add(cyl(0.34, 0.42, 0.3, mats.stoneEmbankmentDark, x, 0.15)); } torii.add(box(w + 1.5, 0.35, 0.45, mats.fireRed, 0, 4.45)); torii.add(box(w + 2.2, 0.22, 0.62, mats.roofDark, 0, 4.85)); torii.add(box(w * 0.7, 0.25, 0.35, mats.fireRed, 0, 3.8)); torii.position.set(0, g * 0.55, 8 - g * 4.4); world.focalGroup.add(torii); }
  const hall = new THREE.Group(); hall.position.set(0, 2.5, -14); hall.add(box(11, 4.5, 7.5, mats.woodBrown, 0, 2.25)); hall.add(box(13, 0.45, 9.3, mats.roofDark, 0, 4.75)); hall.add(box(10.5, 0.4, 7.2, mats.fireRed, 0, 5.2)); hall.add(box(12, 0.2, 0.25, mats.neonOrange, 0, 4.85, 4.5, true));
  for (let i = 0; i < 6; i++) hall.add(box(1.05, 2.4, 0.12, i % 2 ? mats.windowWarm : mats.awningRedBrown, -3.5 + i * 1.4, 2.0, 3.82, i % 2 === 1)); world.focalGroup.add(hall);
  for (let i = 0; i < 28; i++) { const side = i % 2 ? 1 : -1; const row = Math.floor(i / 2); const l = lamp(mats, row % 3 ? mats.neonOrange : mats.neonMagenta, 2.7); l.position.set(side * 6.1, row * 0.11, 11 - row * 1.8); world.propsGroup.add(l); const lantern = orb(0.22, mats.pavilionCoreGlow, side * 5.65, 2.3 + row * 0.11, 11 - row * 1.8, 1, true); world.propsGroup.add(lantern); motions.push({ obj: lantern, kind: 'pulse', speed: 1.1, phase: row, radius: 0, baseY: 0, centerX: 0, centerZ: 0 }); }
  for (let i = 0; i < 18; i++) { const tr = tree(mats, 0.8 + (i % 4) * 0.15, i); tr.position.set((i % 2 ? 1 : -1) * (9 + (i % 3) * 2), 0, 10 - Math.floor(i / 2) * 4); world.surroundGroup.add(tr); }
  for (let i = 0; i < 12; i++) world.propsGroup.add(box(0.55, 0.4, 0.06, mats.woodBrown, -4 + (i % 6) * 0.7, 1.5 + Math.floor(i / 6) * 0.55, -8.5));
  const motes = particleField(0xffd78a, 120, [24, 10, 34], 2101); motes.position.z = -5; world.propsGroup.add(motes); particles.push(motes); addCommon(world, mats, 210, mats.neonOrange, motions);
}

function skyport(world: WorldSceneBundle, mats: SceneMaterialLibrary, motions: Motion[]) {
  const terminal = new THREE.Group(); terminal.position.set(0, 0, -13); terminal.add(box(20, 4.2, 7, mats.wallDarkB, 0, 2.1)); terminal.add(box(22, 0.38, 8.5, mats.solarPanelGlass, 0, 4.6)); terminal.add(box(20.5, 0.08, 0.15, mats.neonCyan, 0, 4.5, 4.15, true));
  for (let i = 0; i < 12; i++) terminal.add(box(1.1, 2.1, 0.08, i % 3 ? mats.windowCyan : mats.windowWarm, -8.5 + i * 1.55, 2.2, 3.55, true)); world.focalGroup.add(terminal);
  const tower = new THREE.Group(); tower.position.set(-13, 0, -10); tower.add(cyl(1.3, 2.3, 12, mats.ductMetal, 0, 6)); tower.add(cyl(3.2, 2.4, 2.2, mats.glassPaleBlue, 0, 12.4)); tower.add(cyl(3.5, 3.5, 0.25, mats.neonCyan, 0, 13.6, 0, 24, true)); tower.add(cyl(0.08, 0.08, 4, mats.metalPole, 0, 15.6)); world.focalGroup.add(tower);
  for (let p = 0; p < 3; p++) { const x = -9 + p * 9; const pad = new THREE.Group(); pad.position.set(x, 0.1, 2); pad.add(cyl(3.6, 3.8, 0.35, mats.sidewalk, 0, 0.17, 0, 40)); const rr = ring(3.15, 0.07, p % 2 ? mats.neonMagenta : mats.neonCyan); rr.rotation.x = Math.PI / 2; rr.position.y = 0.4; pad.add(rr); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; pad.add(orb(0.08, mats.neonYellow, Math.cos(a) * 3.45, 0.46, Math.sin(a) * 3.45, 0, true)); } const craft = shuttle(mats, p % 2 ? mats.neonMagenta : mats.neonCyan); craft.position.y = 0.65; pad.add(craft); motions.push({ obj: craft, kind: 'hover', speed: 1.1 + p * 0.2, phase: p, radius: 0, baseY: 0.65, centerX: 0, centerZ: 0 }); world.focalGroup.add(pad); const bridge = box(1.4, 0.25, 7, mats.metalPole, x, 2.2, -5); world.focalGroup.add(bridge); }
  const moving = shuttle(mats, mats.neonMagenta); world.propsGroup.add(moving); motions.push({ obj: moving, kind: 'orbit', speed: 0.12, phase: 1, radius: 21, baseY: 9, centerX: 0, centerZ: -7 });
  for (let i = 0; i < 14; i++) world.propsGroup.add(box(1.1, 0.7 + (i % 3) * 0.3, 0.9, i % 2 ? mats.containerTeal : mats.containerRust, -14 + (i % 4) * 1.25, 0.4, 9 - Math.floor(i / 4) * 1.1)); addCommon(world, mats, 220, mats.neonCyan, motions);
}

function aquarium(world: WorldSceneBundle, mats: SceneMaterialLibrary, motions: Motion[], particles: THREE.Points[]) {
  const water = box(27, 0.18, 31, mats.canalWater, 0, 0.09, -5); world.groundGroup.add(water);
  const dome = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(10, 44, 22, 0, TAU, 0, Math.PI / 2), mats.glassPaleBlue)); dome.position.set(0, 0.2, -7); dome.scale.y = 0.62; world.focalGroup.add(dome);
  for (let i = 0; i < 20; i++) { const rib = ring(10.03, 0.05, i % 5 ? mats.metalPole : mats.neonCyan, i % 5 === 0, 56); rib.position.set(0, 0.2, -7); rib.scale.y = 0.62; rib.rotation.y = i / 20 * TAU; world.focalGroup.add(rib); }
  const tunnel = new THREE.Group(); for (let i = 0; i < 12; i++) { const arch = ring(2.2, 0.06, mats.neonCyan); arch.position.set(0, 2.35, 10 - i * 2); tunnel.add(arch); } tunnel.add(box(4.4, 0.18, 24, mats.sidewalk, 0, 0.18, -1)); world.focalGroup.add(tunnel);
  const whale = new THREE.Group(); const body = orb(1.5, mats.carBodySlate, 0, 0, 0, 2); body.scale.set(2.5, 0.72, 0.85); whale.add(body); const tail = cyl(0, 1.1, 1.8, mats.carBodySlate, 3.7, 0, 0, 3); tail.rotation.z = -Math.PI / 2; whale.add(tail); for (const z of [-1.2, 1.2]) { const fin = box(1.4, 0.12, 1.8, mats.carBodySlate, 0, -0.2, z); fin.rotation.x = z > 0 ? 0.25 : -0.25; whale.add(fin); } whale.position.set(-2, 4.5, -7); world.focalGroup.add(whale); motions.push({ obj: whale, kind: 'orbit', speed: 0.11, phase: 0, radius: 4.5, baseY: 4.2, centerX: 0, centerZ: -7 });
  for (let s = 0; s < 5; s++) { const school = new THREE.Group(); for (let i = 0; i < 14; i++) { const fish = orb(0.12 + (i % 3) * 0.04, s % 2 ? mats.neonYellow : mats.neonCyan, (i % 7) * 0.38, Math.floor(i / 7) * 0.35, (i % 4) * 0.26, 0, true); fish.scale.x = 1.8; school.add(fish); } world.propsGroup.add(school); motions.push({ obj: school, kind: 'orbit', speed: 0.17 + s * 0.02, phase: s * 1.25, radius: 3.5 + s, baseY: 2.2 + s * 0.55, centerX: 0, centerZ: -7 }); }
  for (let i = 0; i < 44; i++) { const a = i * 2.4; const r = 5 + (i % 5) * 0.8; const coral = new THREE.Group(); const mat = [mats.awningMagenta, mats.awningOchre, mats.containerTeal][i % 3]; for (let b = 0; b < 4; b++) { const c = cyl(0.04, 0.16, 0.7 + b * 0.18, mat, (b - 1.5) * 0.18, 0.4 + b * 0.08, 0, 6); c.rotation.z = (b - 1.5) * 0.2; coral.add(c); } coral.position.set(Math.cos(a) * r, 0.2, -7 + Math.sin(a) * r); world.focalGroup.add(coral); }
  const bubbles = particleField(0x79eaff, 190, [21, 8, 25], 2301); bubbles.position.set(0, 0.2, -6); world.propsGroup.add(bubbles); particles.push(bubbles); addCommon(world, mats, 230, mats.neonCyan, motions);
}

function crystal(world: WorldSceneBundle, mats: SceneMaterialLibrary, motions: Motion[], particles: THREE.Points[]) {
  const makeCluster = (scale: number, seed: number) => { const g = new THREE.Group(); for (let i = 0; i < 9; i++) { const a = i * 2.4; const h = scale * (1.4 + (i % 4) * 0.6); const c = cyl(0, scale * (0.28 + (i % 3) * 0.08), h, i % 2 ? mats.neonPurple : mats.neonCyan, Math.cos(a) * scale * 0.65, h / 2, Math.sin(a) * scale * 0.65, 5, true); c.rotation.z = Math.sin(a) * 0.22; g.add(c); } addContactShadow(g, mats, scale * 2.4, scale * 2.4, 0.02); return g; };
  const hero = makeCluster(2.2, 1); hero.position.set(0, 0.2, -6); world.focalGroup.add(hero); motions.push({ obj: hero, kind: 'pulse', speed: 0.8, phase: 0, radius: 0, baseY: 0, centerX: 0, centerZ: 0 });
  for (let i = 0; i < 26; i++) { const c = makeCluster(0.45 + (i % 4) * 0.16, i); c.position.set((i % 2 ? 1 : -1) * (7 + (i % 5) * 1.7), 0, 11 - Math.floor(i / 2) * 3.1); world.surroundGroup.add(c); }
  for (let r = 0; r < 4; r++) { const reactor = ring(4.2 + r * 0.55, 0.1, r % 2 ? mats.neonMagenta : mats.neonPurple); reactor.position.set(0, 3.4, -6); reactor.rotation.x = r * 0.4; reactor.rotation.y = r * 0.7; world.focalGroup.add(reactor); motions.push({ obj: reactor, kind: 'spinY', speed: (r % 2 ? -1 : 1) * (0.15 + r * 0.05), phase: r, radius: 0, baseY: 0, centerX: 0, centerZ: 0 }); }
  for (const x of [-11, 11]) { const rig = new THREE.Group(); rig.position.set(x, 0, -8); for (const sx of [-1.6, 1.6]) rig.add(beam(new THREE.Vector3(sx, 0, 0), new THREE.Vector3(0, 8.5, 0), 0.13, mats.ductMetal)); rig.add(box(5, 0.35, 0.45, mats.safetyYellow, 0, 8.1)); rig.add(cyl(0.08, 0.08, 5.5, mats.metalPole, 0, 5.4)); rig.add(box(1.5, 0.9, 1.3, mats.containerRust, 0, 2.6)); world.focalGroup.add(rig); }
  for (let i = 0; i < 7; i++) { const pipe = cyl(0.18, 0.18, 14, i % 2 ? mats.ductMetal : mats.neonPurple, -9 + i * 3, 0.65, -15, 10, i % 2 === 0); pipe.rotation.x = Math.PI / 2; world.focalGroup.add(pipe); }
  for (let i = 0; i < 5; i++) { const cart = new THREE.Group(); cart.add(box(1.8, 0.8, 1.2, mats.containerRust, 0, 0.75)); cart.add(makeCluster(0.35, i)); for (const x of [-0.65, 0.65]) for (const z of [-0.5, 0.5]) cart.add(cyl(0.18, 0.18, 0.16, mats.tireDark, x, 0.22, z, 10).rotateX(Math.PI / 2)); world.propsGroup.add(cart); motions.push({ obj: cart, kind: 'boat', speed: 0.22 + i * 0.02, phase: i, radius: 8, baseY: 0, centerX: 0, centerZ: 8 - i * 2.1 }); }
  const sparks = particleField(0xc58aff, 180, [28, 12, 35], 2401); sparks.position.set(0, 0, -6); world.propsGroup.add(sparks); particles.push(sparks); addCommon(world, mats, 240, mats.neonPurple, motions);
}

function racetrack(world: WorldSceneBundle, mats: SceneMaterialLibrary, motions: Motion[]) {
  const shape = new THREE.Shape(); shape.absellipse(0, 0, 15, 23, 0, TAU, false, 0); const hole = new THREE.Path(); hole.absellipse(0, 0, 9.2, 16.5, 0, TAU, true, 0); shape.holes.push(hole);
  const trackGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.06, bevelSegments: 1, curveSegments: 64 }); trackGeo.rotateX(Math.PI / 2); const track = tagMesh(new THREE.Mesh(trackGeo, mats.pavement)); track.position.set(0, 1.2, -5); track.receiveShadow = true; world.focalGroup.add(track);
  for (const [rx, rz, mat] of [[15, 23, mats.neonMagenta], [9.2, 16.5, mats.neonCyan]] as const) { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 80; i++) { const a = i / 80 * TAU; pts.push(new THREE.Vector3(Math.cos(a) * rx, 1.62, -5 + Math.sin(a) * rz)); } const line = tagMesh(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 120, 0.06, 6, true), mat), { isEmissive: true }); world.focalGroup.add(line); }
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; world.focalGroup.add(cyl(0.18, 0.25, 1.3, mats.ductMetal, Math.cos(a) * 12.2, 0.65, -5 + Math.sin(a) * 19.5, 8)); }
  for (let i = 0; i < 7; i++) { const garage = booth(mats, i % 2 ? mats.neonCyan : mats.neonMagenta, i); garage.scale.set(1.5, 1.3, 1.4); garage.position.set(-21, 0, 9 - i * 4); garage.rotation.y = Math.PI / 2; world.focalGroup.add(garage); }
  const stand = new THREE.Group(); stand.position.set(21, 0, -7); for (let s = 0; s < 6; s++) stand.add(box(4.5, 0.5 + s * 0.5, 18, s % 2 ? mats.wallDarkB : mats.sidewalk, s * 0.35, (0.5 + s * 0.5) / 2)); for (let i = 0; i < 30; i++) stand.add(box(0.45, 0.4, 0.45, i % 2 ? mats.awningMagenta : mats.awningTeal, 1.7, 1.2 + (i % 5) * 0.5, -14 + Math.floor(i / 5) * 2.5)); world.focalGroup.add(stand);
  const gate = new THREE.Group(); gate.position.set(0, 1.6, 12); for (const x of [-5, 5]) gate.add(box(0.35, 5.5, 0.35, mats.ductMetal, x, 2.75)); gate.add(box(10.5, 0.45, 0.6, mats.neonMagenta, 0, 5.2, 0, true)); for (let i = 0; i < 8; i++) gate.add(orb(0.12, i < 4 ? mats.taillightRed : mats.neonCyan, -2.8 + i * 0.8, 4.6, 0.3, 0, true)); world.focalGroup.add(gate);
  for (let i = 0; i < 8; i++) { const car = shuttle(mats, i % 2 ? mats.neonMagenta : mats.neonCyan); car.scale.setScalar(0.62); world.propsGroup.add(car); motions.push({ obj: car, kind: 'orbit', speed: 0.27 + (i % 3) * 0.025, phase: i / 8 * TAU, radius: 12.1 + (i % 2) * 1.2, baseY: 2.05, centerX: 0, centerZ: -5, aspect: 1.53 }); }
  addCommon(world, mats, 250, mats.neonMagenta, motions);
}

function waterstage(world: WorldSceneBundle, mats: SceneMaterialLibrary, motions: Motion[], particles: THREE.Points[]) {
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
}

function rainforest(world: WorldSceneBundle, mats: SceneMaterialLibrary, motions: Motion[], particles: THREE.Points[]) {
  world.groundGroup.add(box(58, 0.15, 64, mats.grassDark, 0, 0.07, -8));
  const rand = seeded(2701); for (let i = 0; i < 64; i++) { const tr = tree(mats, 0.85 + rand() * 1.3, i); const side = i % 2 ? 1 : -1; tr.position.set(side * (7 + rand() * 18), 0, 16 - rand() * 52); world.surroundGroup.add(tr); }
  for (let t = 0; t < 5; t++) { const x = (t % 2 ? 1 : -1) * (4 + (t % 3) * 3); const z = 7 - t * 6.2; const h = 6 + (t % 3) * 2; const tower = new THREE.Group(); tower.position.set(x, 0, z); tower.add(cyl(0.65, 1.1, h, mats.woodBrown, 0, h / 2, 0, 9)); tower.add(cyl(3.1, 3.4, 0.45, mats.woodBrown, 0, h, 0, 12)); tower.add(box(4.2, 2.3, 3.4, t % 2 ? mats.wallDarkB : mats.woodBrown, 0, h + 1.35)); const roof = cyl(0, 3.6, 1.8, mats.awningTeal, 0, h + 3.25, 0, 8); tower.add(roof); for (let i = 0; i < 6; i++) tower.add(box(0.45, 0.65, 0.06, mats.windowWarm, -1.45 + i * 0.58, h + 1.45, 1.73, true)); world.focalGroup.add(tower);
    if (t > 0) { const prevX = (t - 1) % 2 ? 1 : -1; const px = prevX * (4 + ((t - 1) % 3) * 3); const pz = 7 - (t - 1) * 6.2; const ph = 6 + ((t - 1) % 3) * 2; world.focalGroup.add(beam(new THREE.Vector3(px, ph, pz), new THREE.Vector3(x, h, z), 0.3, mats.woodBrown)); world.focalGroup.add(beam(new THREE.Vector3(px, ph + 1.1, pz), new THREE.Vector3(x, h + 1.1, z), 0.04, mats.neonTeal, true)); }
  }
  for (let i = 0; i < 20; i++) world.groundGroup.add(box(3.6, 0.18, 0.75, mats.woodBrown, Math.sin(i * 0.4) * 2.5, 0.25 + i * 0.06, 15 - i * 1.6));
  for (let i = 0; i < 6; i++) { const hut = booth(mats, mats.neonTeal, i); hut.position.set((i % 2 ? 1 : -1) * 12, 0, 9 - i * 5); world.propsGroup.add(hut); }
  const fireflies = particleField(0xa2ff9e, 230, [45, 13, 58], 2702); fireflies.position.set(0, 0, -7); world.propsGroup.add(fireflies); particles.push(fireflies);
  const drone = shuttle(mats, mats.neonTeal); drone.scale.setScalar(0.35); world.propsGroup.add(drone); motions.push({ obj: drone, kind: 'orbit', speed: 0.12, phase: 0, radius: 13, baseY: 8, centerX: 0, centerZ: -7 }); addCommon(world, mats, 270, mats.neonTeal, motions);
}

function orbital(world: WorldSceneBundle, mats: SceneMaterialLibrary, motions: Motion[], particles: THREE.Points[]) {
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
}

function satelliteDistrict(sceneId: V26SceneId, world: WorldSceneBundle, mats: SceneMaterialLibrary, motions: Motion[]) {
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

export function buildV26World(sceneId: V26SceneId, mats: SceneMaterialLibrary, isSoftwareGl: boolean): WorldSceneBundle {
  const seed = 190 + (['greenhouse', 'amusement', 'temple', 'skyport', 'aquarium', 'crystal', 'racetrack', 'waterstage', 'rainforest', 'orbital'] as V26SceneId[]).indexOf(sceneId) * 10;
  const ground = sceneId === 'rainforest' ? mats.grassDark : sceneId === 'crystal' ? mats.mountainDark : mats.pavement;
  const world = baseWorld(mats, seed, ground, isSoftwareGl); const motions: Motion[] = []; const particles: THREE.Points[] = [];
  if (sceneId === 'greenhouse') greenhouse(world, mats, motions, particles);
  else if (sceneId === 'amusement') amusement(world, mats, motions);
  else if (sceneId === 'temple') temple(world, mats, motions, particles);
  else if (sceneId === 'skyport') skyport(world, mats, motions);
  else if (sceneId === 'aquarium') aquarium(world, mats, motions, particles);
  else if (sceneId === 'crystal') crystal(world, mats, motions, particles);
  else if (sceneId === 'racetrack') racetrack(world, mats, motions);
  else if (sceneId === 'waterstage') waterstage(world, mats, motions, particles);
  else if (sceneId === 'rainforest') rainforest(world, mats, motions, particles);
  else orbital(world, mats, motions, particles);
  satelliteDistrict(sceneId, world, mats, motions);
  return finishWorld(world, mats, motions, particles);
}
