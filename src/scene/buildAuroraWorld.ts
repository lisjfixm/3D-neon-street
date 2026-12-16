import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { WorldSceneBundle } from './types';
import { addContactShadow, buildLayerEdgeWireframes, createChamferedBoxGeometry, tagMesh } from './geometryBuilders';
import { addGroundReflectionBand, buildNeonNightSky } from './neonSceneHelpers';
import { createSoftMoteField, getGlowSpriteTexture, MoteFieldHandle } from './sceneOptimizer';
import { auroraShimmer, auroraWave } from './auroraWave';

type Mat = THREE.MeshStandardMaterial;
type Spin = { obj: THREE.Object3D; speed: number; phase: number };
type Pulse = { obj: THREE.Object3D; speed: number; phase: number };
type Hover = { obj: THREE.Object3D; baseY: number; speed: number; phase: number; amp: number };
type Patrol = { obj: THREE.Object3D; rx: number; rz: number; speed: number; phase: number; baseY: number; cx: number; cz: number };
type Gondola = { obj: THREE.Object3D; ax: number; ay: number; az: number; bx: number; by: number; bz: number; speed: number; phase: number; yaw: number };
type Ribbon = { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; base: Float32Array; us: Float32Array; phase: number };
type Snow = { pts: THREE.Points; pos: Float32Array; baseX: Float32Array; speeds: Float32Array; phases: Float32Array; top: number };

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
function beam(a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: Mat) {
  const delta = b.clone().sub(a); const m = cyl(radius, radius, delta.length(), mat, 0, 0, 0, 8);
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); return m;
}
function lamp(mats: SceneMaterialLibrary, color: Mat, h = 3.4) {
  const g = new THREE.Group(); g.add(cyl(0.055, 0.09, h, mats.metalPole, 0, h / 2, 0, 8));
  g.add(box(0.75, 0.06, 0.08, mats.metalPole, 0.32, h - 0.06)); g.add(box(0.4, 0.14, 0.22, color, 0.58, h - 0.17, 0, true));
  const halo = ring(0.18, 0.025, color); halo.rotation.x = Math.PI / 2; halo.position.set(0.58, h - 0.45, 0); g.add(halo);
  addContactShadow(g, mats, 0.55, 0.55, 0.01); return g;
}
function labModule(mats: SceneMaterialLibrary, w: number, h: number, d: number, seed: number) {
  const g = new THREE.Group(); const rand = seeded(seed);
  g.add(box(w, h, d, mats.wallDarkB)); g.add(box(w + 0.24, 0.16, d + 0.24, mats.roofDark, 0, h + 0.08));
  const cols = Math.max(2, Math.floor(w / 1.4));
  for (let c = 0; c < cols; c++) { const wm = rand() > 0.3 ? mats.windowWarm : mats.windowDark; g.add(box(0.7, 0.6, 0.05, wm, -w * 0.36 + c * (w * 0.72) / Math.max(1, cols - 1), h * 0.55, d / 2 + 0.03, wm !== mats.windowDark)); }
  for (const sx of [-1, 1]) g.add(box(0.09, h, 0.1, mats.neonTeal, sx * (w / 2 + 0.04), h / 2, d / 2 + 0.04, true));
  g.add(cyl(0.05, 0.05, 1.6, mats.metalPole, w * 0.25, h + 0.8, 0, 8)); g.add(orb(0.1, mats.neonTeal, w * 0.25, h + 1.65, 0, 0, true));
  addContactShadow(g, mats, w + 0.4, d + 0.4, 0.01); return g;
}
function snowmobile(mats: SceneMaterialLibrary, accent: Mat) {
  const g = new THREE.Group();
  g.add(box(1.7, 0.42, 0.7, mats.carBodyPlum, 0, 0.55)); g.add(box(0.8, 0.3, 0.6, mats.carBodySlate, -0.35, 0.86));
  g.add(box(0.5, 0.28, 0.55, mats.carGlass, -0.62, 1.0)); g.add(box(0.55, 0.3, 0.62, mats.tireDark, 0.72, 0.32));
  for (const z of [-0.32, 0.32]) g.add(box(1.5, 0.07, 0.14, mats.ductMetal, 0.15, 0.16, z));
  g.add(box(0.08, 0.1, 0.4, mats.warmWhiteGlow, -0.88, 0.62, 0, true)); g.add(box(1.2, 0.05, 0.06, accent, 0, 0.78, 0.36, true));
  addContactShadow(g, mats, 2, 1, 0.01); return g;
}
function auroraRibbon(radius: number, height: number, arc: number, phase: number, lowHex: number, highHex: number): Ribbon {
  const segs = 96; const verts = (segs + 1) * 2;
  const positions = new Float32Array(verts * 3); const colors = new Float32Array(verts * 3); const us = new Float32Array(verts);
  const cLow = new THREE.Color(lowHex); const cHigh = new THREE.Color(highHex);
  for (let i = 0; i <= segs; i++) {
    const u = i / segs; const a = (u - 0.5) * arc;
    const x = Math.sin(a) * radius; const z = -6 - Math.cos(a) * radius;
    for (let j = 0; j < 2; j++) {
      const k = i * 2 + j;
      positions[k * 3] = x; positions[k * 3 + 1] = height + j * 7 + Math.sin(u * Math.PI) * 4; positions[k * 3 + 2] = z;
      us[k] = u; const c = j === 0 ? cLow : cHigh;
      colors[k * 3] = c.r; colors[k * 3 + 1] = c.g; colors[k * 3 + 2] = c.b;
    }
  }
  const index: number[] = [];
  for (let i = 0; i < segs; i++) { const k = i * 2; index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const geo = new THREE.BufferGeometry(); geo.setIndex(index);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const mesh = tagMesh(new THREE.Mesh(geo, mat), { isEmissive: true });
  mesh.userData.isOverlay = true; mesh.userData.isDynamic = true;
  return { mesh, mat, base: positions.slice(), us, phase };
}
function snowField(count: number, spread: [number, number, number], seed: number): Snow {
  const rand = seeded(seed); const pos = new Float32Array(count * 3);
  const baseX = new Float32Array(count); const speeds = new Float32Array(count); const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const x = (rand() - 0.5) * spread[0];
    pos[i * 3] = x; pos[i * 3 + 1] = rand() * spread[1]; pos[i * 3 + 2] = (rand() - 0.5) * spread[2];
    baseX[i] = x; speeds[i] = 0.55 + rand() * 0.95; phases[i] = rand() * TAU;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: 0xeaf4ff, size: 0.16, map: getGlowSpriteTexture(), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(geo, mat); pts.userData.isOverlay = true;
  return { pts, pos, baseX, speeds, phases, top: spread[1] };
}

/** 29 · 極光冰原站：觀測穹頂、極光光幕、補給纜車、雪橇巡邏與結冰湖。 */
export function buildAuroraWorld(mats: SceneMaterialLibrary, isSoftwareGl: boolean): WorldSceneBundle {
  const seed = 290;
  const world: WorldSceneBundle = { rootGroup: new THREE.Group(), skyGroup: buildNeonNightSky(mats, { horizonHex: 0x14304a, midHex: 0x0d1b3a, zenithHex: 0x05070f, starCount: 140, seed }), groundGroup: new THREE.Group(), focalGroup: new THREE.Group(), surroundGroup: new THREE.Group(), propsGroup: new THREE.Group(), scaleGridGroup: new THREE.Group(), lightsGroup: new THREE.Group(), wireframeGroup: new THREE.Group(), dynamicWireframes: [], update: () => {}, nightBgHex: 0x050a16, nightFogHex: 0x0b1524, nightFogDensity: 0.0085, bloomStrength: 0.42, bloomThreshold: 0.78 };
  world.rootGroup.add(world.skyGroup, world.groundGroup, world.focalGroup, world.surroundGroup, world.propsGroup, world.scaleGridGroup, world.lightsGroup, world.wireframeGroup);
  const groundGeo = new THREE.PlaneGeometry(180, 180); groundGeo.rotateX(-Math.PI / 2);
  const ground = tagMesh(new THREE.Mesh(groundGeo, mats.concreteLight)); ground.position.z = -15; ground.receiveShadow = true; world.groundGroup.add(ground);
  const hemi = new THREE.HemisphereLight(0x7fa8d9, 0x1a2438, 0.6);
  const key = new THREE.DirectionalLight(0xbfd9ff, 0.7); key.position.set(-18, 30, 16); key.castShadow = !isSoftwareGl;
  world.lightsGroup.add(hemi, key);
  const ptColors = [0x3affc4, 0x7a5cff, 0x9fd9ff, 0xffc36b];
  for (let i = 0; i < 4; i++) { const pt = new THREE.PointLight(ptColors[i], 10, 20, 1.8); pt.position.set((i % 2 ? 1 : -1) * 7, 5 + (i % 2), 4 - Math.floor(i / 2) * 13); world.lightsGroup.add(pt); }
  const grid = new THREE.GridHelper(60, 60, 0x45dffc, 0x29365b); grid.position.y = 0.06;
  (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.22;
  world.scaleGridGroup.add(grid); world.scaleGridGroup.visible = false;

  const spins: Spin[] = []; const pulses: Pulse[] = []; const hovers: Hover[] = [];
  const patrols: Patrol[] = []; const gondolas: Gondola[] = []; const ribbons: Ribbon[] = []; const steam: MoteFieldHandle[] = [];

  // 觀測穹頂
  world.focalGroup.add(cyl(7.6, 8.2, 0.5, mats.sidewalk, 0, 0.25, -6, 48));
  const dome = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(6.8, 36, 18, 0, TAU, 0, Math.PI / 2), mats.glassPaleBlue));
  dome.position.set(0, 0.5, -6); dome.scale.y = 0.8; world.focalGroup.add(dome);
  for (let i = 0; i < 12; i++) { const rib = ring(6.83, 0.045, i % 3 ? mats.metalPole : mats.neonTeal, i % 3 === 0, 48); rib.position.set(0, 0.5, -6); rib.scale.y = 0.8; rib.rotation.y = i / 12 * TAU; world.focalGroup.add(rib); }
  for (const y of [1.2, 2.8, 4.2]) { const rr = 6.85 * Math.sqrt(Math.max(0.05, 1 - ((y - 0.5) / 5.44) ** 2)); const hoop = ring(rr, 0.04, mats.neonTeal); hoop.rotation.x = Math.PI / 2; hoop.position.set(0, y, -6); world.focalGroup.add(hoop); }
  const core = orb(0.5, mats.warmWhiteGlow, 0, 1.4, -6, 1, true); world.focalGroup.add(core);
  hovers.push({ obj: core, baseY: 1.4, speed: 0.9, phase: 0, amp: 0.12 });
  for (const x of [-1.8, 1.8]) world.focalGroup.add(box(1.4, 0.8, 0.6, mats.ductMetal, x, 0.9, -4.2));
  world.focalGroup.add(box(1.6, 2.2, 0.3, mats.carGlass, 0, 1.6, 0.85));

  // 雷達桅杆
  const mast = new THREE.Group(); mast.position.set(-7.5, 0, -13);
  mast.add(cyl(0.09, 0.16, 10, mats.metalPole, 0, 5));
  const dishPivot = new THREE.Group(); dishPivot.position.y = 10.1;
  const dish = cyl(0.02, 0.85, 0.5, mats.ductMetal, 0, 0.25, 0, 14); dish.rotation.x = 1.05; dishPivot.add(dish);
  dishPivot.add(orb(0.09, mats.neonTeal, 0, 0.55, 0.35, 0, true));
  mast.add(dishPivot); spins.push({ obj: dishPivot, speed: 0.55, phase: 0 });
  const beacon = orb(0.14, mats.taillightRed, 0, 10.9, 0, 0, true); mast.add(beacon);
  pulses.push({ obj: beacon, speed: 2.4, phase: 0 });
  world.focalGroup.add(mast);

  // 補給纜車線
  const pylonA: [number, number, number] = [-16, 9, 3]; const pylonB: [number, number, number] = [13, 9, -15];
  for (const p of [pylonA, pylonB]) {
    const tower = new THREE.Group(); tower.position.set(p[0], 0, p[2]);
    tower.add(box(0.5, 9, 0.5, mats.ductMetal, 0, 4.5)); tower.add(box(2.2, 0.18, 0.3, mats.metalPole, 0, 8.9));
    tower.add(box(0.9, 0.06, 0.12, mats.neonTeal, 0, 8.6, 0.2, true));
    addContactShadow(tower, mats, 1.2, 1.2, 0.01); world.focalGroup.add(tower);
  }
  world.focalGroup.add(beam(new THREE.Vector3(...pylonA), new THREE.Vector3(...pylonB), 0.03, mats.metalPole));
  const gondola = new THREE.Group();
  gondola.add(box(0.06, 0.7, 0.06, mats.metalPole, 0, -0.35));
  gondola.add(box(1.15, 0.95, 0.9, mats.carBodyYellow, 0, -1.15));
  gondola.add(box(0.9, 0.4, 0.92, mats.carGlass, 0, -1.0));
  gondola.add(box(1.2, 0.06, 0.1, mats.neonTeal, 0, -0.72, 0.42, true));
  gondola.position.set(pylonA[0], pylonA[1], pylonA[2]); gondola.userData.isDynamic = true;
  world.focalGroup.add(gondola);
  gondolas.push({ obj: gondola, ax: pylonA[0], ay: pylonA[1], az: pylonA[2], bx: pylonB[0], by: pylonB[1], bz: pylonB[2], speed: 0.11, phase: 0, yaw: Math.atan2(pylonB[0] - pylonA[0], pylonB[2] - pylonA[2]) });

  // 結冰湖與跑道
  world.groundGroup.add(cyl(8.5, 8.5, 0.06, mats.canalWater, 10, 0.03, 7, 40));
  const rim = ring(8.6, 0.09, mats.concreteLight, false, 48); rim.rotation.x = Math.PI / 2; rim.position.set(10, 0.05, 7); world.groundGroup.add(rim);
  addGroundReflectionBand(world.groundGroup, 10, 0.075, 7, 3, 12, mats.reflCold);
  world.groundGroup.add(box(3.2, 0.05, 26, mats.pavement, -12, 0.03, -2));
  for (let i = 0; i < 9; i++) for (const sx of [-1, 1]) world.groundGroup.add(orb(0.07, mats.neonTeal, -12 + sx * 1.7, 0.1, 10 - i * 3, 0, true));
  addGroundReflectionBand(world.groundGroup, -2.4, 0.035, 2, 2.4, 12, mats.reflCold);
  addGroundReflectionBand(world.groundGroup, 2.4, 0.035, -7, 2.4, 13, mats.reflPurple);

  // 研究艙與冰稜山脊
  const moduleSpots: Array<[number, number, number]> = [[-14, -11, 0.3], [14, -13, -0.25], [17, -3, -0.5]];
  for (let i = 0; i < moduleSpots.length; i++) { const [mx, mz, rot] = moduleSpots[i]; const lab = labModule(mats, 5 + i, 3.6 + (i % 2), 4.4, seed + i); lab.position.set(mx, 0, mz); lab.rotation.y = rot; world.surroundGroup.add(lab); }
  const ridgeRand = seeded(seed + 9); const ridgeCount = isSoftwareGl ? 10 : 16;
  for (let i = 0; i < ridgeCount; i++) {
    const a = i / ridgeCount * TAU; const r = 38 + ridgeRand() * 14; const h = 8 + ridgeRand() * 12; const w = 6 + ridgeRand() * 7;
    const peak = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(w, h, 6), mats.mountainDark));
    peak.position.set(Math.sin(a) * r, h / 2, -8 + Math.cos(a) * r); peak.rotation.y = ridgeRand() * TAU; world.surroundGroup.add(peak);
    const cap = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(w * 0.45, h * 0.4, 6), mats.concreteLight));
    cap.position.set(peak.position.x, h * 0.8, peak.position.z); cap.rotation.y = peak.rotation.y; world.surroundGroup.add(cap);
  }

  // 加熱管線與蒸汽排口
  world.propsGroup.add(beam(new THREE.Vector3(-5.5, 0.35, -8), new THREE.Vector3(-13, 0.35, -10.5), 0.14, mats.ductMetal));
  world.propsGroup.add(beam(new THREE.Vector3(5.5, 0.35, -8), new THREE.Vector3(13, 0.35, -12.5), 0.14, mats.ductMetal));
  for (const sx of [-6.5, 6.5]) {
    world.propsGroup.add(cyl(0.22, 0.28, 0.7, mats.ductMetal, sx, 0.35, -9, 10));
    const vent = createSoftMoteField({ count: 26, center: [sx, 1.1, -9], spread: [0.7, 2.2, 0.7], colorHex: 0xcfe4f2, size: 0.5, opacity: 0.32, mode: 'steam', seed: sx > 0 ? 292 : 291 });
    world.propsGroup.add(vent.points); steam.push(vent);
  }

  // 冰晶簇、雪橇、燈柱與補給箱
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU;
    const shard = cyl(0, 0.3 + (i % 3) * 0.09, 1 + (i % 4) * 0.3, i % 2 ? mats.neonTeal : mats.neonPurple, Math.cos(a) * 9.6, 0.55, -6 + Math.sin(a) * 9.6, 5, true);
    shard.rotation.z = (i % 3 - 1) * 0.15; world.propsGroup.add(shard); pulses.push({ obj: shard, speed: 1.2, phase: i });
  }
  const parked = snowmobile(mats, mats.neonTeal); parked.position.set(-12, 0.05, 8); parked.rotation.y = 0.4; world.propsGroup.add(parked);
  for (let i = 0; i < 2; i++) {
    const sm = snowmobile(mats, i ? mats.neonPurple : mats.neonTeal); sm.userData.isDynamic = true;
    const p: Patrol = { obj: sm, rx: 22, rz: 17, speed: 0.14 + i * 0.035, phase: i * 2.8, baseY: 0.05, cx: 0, cz: -2 };
    sm.position.set(p.cx + Math.cos(p.phase) * p.rx, p.baseY, p.cz + Math.sin(p.phase) * p.rz);
    world.propsGroup.add(sm); patrols.push(p);
  }
  for (let i = 0; i < 10; i++) { const side = i % 2 ? 1 : -1; const l = lamp(mats, i % 3 ? mats.neonTeal : mats.neonPurple); l.position.set(side * 15.5, 0, 12 - i * 2.9); l.rotation.y = side > 0 ? Math.PI : 0; world.propsGroup.add(l); }
  const rand = seeded(seed + 5);
  for (let i = 0; i < 8; i++) { const crate = box(0.6 + rand() * 0.3, 0.45 + rand() * 0.3, 0.6, i % 2 ? mats.crateMid : mats.containerTeal, (i % 2 ? -1 : 1) * (16.5 + rand() * 2), 0.3, 8 - i * 3.6); crate.rotation.y = rand() * 0.7; world.propsGroup.add(crate); }
  const holo = new THREE.Group(); holo.position.set(0, 0, 13.5);
  holo.add(cyl(0.5, 0.7, 0.34, mats.ductMetal, 0, 0.17)); holo.add(cyl(0.09, 0.16, 2.1, mats.metalPole, 0, 1.35));
  const holoPivot = new THREE.Group(); holoPivot.position.y = 2.4;
  const hr2 = ring(0.45, 0.025, mats.neonPurple); hr2.rotation.x = Math.PI / 2;
  holoPivot.add(ring(0.7, 0.035, mats.neonTeal), hr2, orb(0.16, mats.neonTeal, 0, 0, 0, 1, true)); holo.add(holoPivot);
  spins.push({ obj: holoPivot, speed: 0.75, phase: 1 });
  addContactShadow(holo, mats, 1.4, 1.4, 0.01); world.propsGroup.add(holo);

  // 極光光幕與落雪
  const ribbonSpecs: Array<[number, number, number, number, number, number]> = [[52, 24, 2.2, 0, 0x3affc4, 0x7a5cff], [58, 28, 1.8, 2.1, 0x54ffd0, 0xb44dff], [64, 32, 2.6, 4.2, 0x2fe8a8, 0x4d7bff]];
  for (const [r, h, arc, ph, cA, cB] of ribbonSpecs) { const rb = auroraRibbon(r, h, arc, ph, cA, cB); world.skyGroup.add(rb.mesh); ribbons.push(rb); }
  const snow = snowField(isSoftwareGl ? 140 : 260, [46, 16, 52], seed + 21);
  snow.pts.position.set(0, 0.2, -4); world.propsGroup.add(snow.pts);

  for (const s of spins) s.obj.userData.isDynamic = true;
  for (const h of hovers) h.obj.userData.isDynamic = true;
  for (const p of pulses) p.obj.userData.isDynamic = true;
  buildLayerEdgeWireframes(world.focalGroup, world.wireframeGroup, world.dynamicWireframes, 'focal', mats.wireframeLine);
  buildLayerEdgeWireframes(world.groundGroup, world.wireframeGroup, world.dynamicWireframes, 'ground', mats.wireframeLine);
  buildLayerEdgeWireframes(world.propsGroup, world.wireframeGroup, world.dynamicWireframes, 'props', mats.wireframeLine);
  buildLayerEdgeWireframes(world.surroundGroup, world.wireframeGroup, world.dynamicWireframes, 'surround', mats.wireframeLine);
  world.wireframeGroup.visible = false;

  world.update = (dt, t) => {
    for (let i = 0; i < spins.length; i++) spins[i].obj.rotation.y = t * spins[i].speed + spins[i].phase;
    for (let i = 0; i < hovers.length; i++) { const h = hovers[i]; h.obj.position.y = h.baseY + Math.sin(t * h.speed + h.phase) * h.amp; }
    for (let i = 0; i < pulses.length; i++) { const p = pulses[i]; p.obj.scale.setScalar(1 + Math.sin(t * p.speed + p.phase) * 0.08); }
    for (let i = 0; i < patrols.length; i++) { const p = patrols[i]; const a = t * p.speed + p.phase; p.obj.position.set(p.cx + Math.cos(a) * p.rx, p.baseY + Math.sin(t * 2.2 + p.phase) * 0.03, p.cz + Math.sin(a) * p.rz); p.obj.rotation.y = -a; }
    for (let i = 0; i < gondolas.length; i++) { const g = gondolas[i]; const s = Math.sin(t * g.speed + g.phase) * 0.5 + 0.5; g.obj.position.set(g.ax + (g.bx - g.ax) * s, g.ay + (g.by - g.ay) * s - Math.sin(s * Math.PI) * 1.1, g.az + (g.bz - g.az) * s); g.obj.rotation.y = g.yaw; g.obj.rotation.z = Math.sin(t * 1.1 + g.phase) * 0.05; }
    for (let i = 0; i < ribbons.length; i++) {
      const rb = ribbons[i]; const attr = rb.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let k = 0; k < rb.us.length; k++) arr[k * 3 + 1] = rb.base[k * 3 + 1] + auroraWave(t, rb.us[k], rb.phase);
      attr.needsUpdate = true;
      rb.mat.opacity = 0.4 + auroraShimmer(t, rb.phase) * 0.25;
    }
    const sp = snow.pos;
    for (let i = 0; i < snow.speeds.length; i++) {
      let y = sp[i * 3 + 1] - snow.speeds[i] * dt; if (y < 0) y += snow.top;
      sp[i * 3 + 1] = y; sp[i * 3] = snow.baseX[i] + Math.sin(t * 0.6 + snow.phases[i]) * 0.5;
    }
    (snow.pts.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    for (let i = 0; i < steam.length; i++) steam[i].update(t);
  };
  return world;
}
