import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { createSmoothBevelBox } from './highPolyModels';

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addCyl(
  parent: THREE.Object3D,
  rt: number,
  rb: number,
  h: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  seg = 28,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * 1. Cyber Maglev Bullet Train Nose (賽博磁浮子彈列車頭)
 */
export function createCyberBulletTrainNose(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'hero_v25_cyber_bullet_train_nose';
  group.userData.inspectLabel = '賽博磁浮子彈列車頭';

  // Maglev concrete guideway plinth & twin inductive rails
  addBox(group, 2.2, 0.24, 5.2, mats.curb, 0, 0.12, 0);
  for (const rx of [-0.62, 0.62]) {
    addBox(group, 0.14, 0.12, 5.1, mats.metalPole, rx, 0.3, 0);
    addBox(group, 0.05, 0.05, 5.0, mats.neonCyan, rx, 0.38, 0);
  }

  // Aerodynamic fuselage main body
  const cabin = new THREE.Mesh(createSmoothBevelBox(1.96, 1.52, 3.2, 0.16, 5), mats.carBodySlate);
  cabin.position.set(0, 0.48, -0.75);
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  group.add(cabin);

  // Tapered bullet nose cone
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.94, 2.2, 36), mats.carBodySlate);
  nose.rotation.x = Math.PI / 2;
  nose.scale.set(1.02, 1, 0.72);
  nose.position.set(0, 1.06, 1.92);
  nose.castShadow = true;
  group.add(nose);

  // Wrap-around dark cockpit visor & neon speed stripes
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.82, 32, 20, 0, Math.PI, 0, Math.PI * 0.5), mats.carGlass);
  visor.scale.set(1.06, 0.75, 1.55);
  visor.position.set(0, 1.38, 0.72);
  group.add(visor);

  for (const sx of [-0.99, 0.99]) {
    addBox(group, 0.04, 0.12, 3.1, mats.neonCyan, sx, 1.04, -0.68);
    addBox(group, 0.04, 0.06, 2.8, mats.neonMagenta, sx, 0.84, -0.62);
    // Side passenger tinted windows
    for (let i = 0; i < 3; i++) {
      addBox(group, 0.05, 0.44, 0.68, mats.carGlass, sx, 1.44, -1.75 + i * 0.92);
    }
  }
  // Twin LED laser headlights
  for (const hx of [-0.46, 0.46]) {
    addBox(group, 0.24, 0.09, 0.16, mats.headlightWarm, hx, 0.95, 2.18, 0, hx < 0 ? -0.25 : 0.25, 0);
  }
  // Roof pantograph / maglev telemetry fin
  addBox(group, 0.72, 0.14, 1.2, mats.ductMetal, 0, 2.06, -1.1);
  addBox(group, 0.1, 0.22, 0.55, mats.neonOrange, 0, 2.2, -1.25);

  return group;
}

/**
 * 2. Neon Twin-Dragon Cyber Archway (霓虹雙龍牌樓)
 */
export function createNeonDragonArchway(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'hero_v25_neon_dragon_archway';
  group.userData.inspectLabel = '霓虹雙龍牌樓';

  // Twin cyber pillars with stone plinths
  for (const px of [-2.05, 2.05]) {
    addBox(group, 0.66, 0.42, 0.66, mats.curb, px, 0.21, 0);
    addCyl(group, 0.21, 0.25, 3.65, mats.ductMetal, px, 2.24, 0, 20);
    // Spiral neon accent rings up pillar
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.025, 16, 36), i % 2 === 0 ? mats.neonMagenta : mats.neonCyan);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(px, 0.9 + i * 0.78, 0);
      group.add(ring);
    }
    // Pillar lantern bracket
    addBox(group, 0.36, 0.06, 0.06, mats.metalPole, px * 0.85, 3.2, 0);
    addCyl(group, 0.11, 0.11, 0.34, mats.headlightWarm, px * 0.76, 2.98, 0, 24);
  }

  // Lower lintel beam & glowing plaque
  addBox(group, 4.65, 0.34, 0.42, mats.roofDark, 0, 3.72, 0);
  addBox(group, 2.4, 0.58, 0.16, mats.ductMetal, 0, 3.85, 0.24);
  addBox(group, 2.18, 0.42, 0.06, mats.neonMagenta, 0, 3.85, 0.34);

  // Swept pagoda double eaves
  addBox(group, 5.2, 0.2, 0.82, mats.roofDark, 0, 4.22, 0);
  addBox(group, 5.32, 0.06, 0.08, mats.neonCyan, 0, 4.14, 0.42);
  addBox(group, 5.32, 0.06, 0.08, mats.neonCyan, 0, 4.14, -0.42);
  for (const sx of [-2.68, 2.68]) {
    addBox(group, 0.48, 0.14, 0.78, mats.roofDark, sx, 4.35, 0, 0, 0, sx < 0 ? -0.36 : 0.36);
  }

  // Twin stylized geometric dragon crests facing a glowing pearl
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 28, 22), mats.neonOrange);
  pearl.position.set(0, 4.62, 0);
  group.add(pearl);
  for (const dir of [-1, 1]) {
    const crest = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.065, 16, 32, Math.PI * 1.15), mats.neonCyan);
    crest.position.set(dir * 0.72, 4.54, 0);
    crest.rotation.z = dir < 0 ? 0.35 : Math.PI - 0.35;
    group.add(crest);
  }

  return group;
}

export interface NightMarketStallRig {
  group: THREE.Group;
  steamPlumes: THREE.Mesh[];
  lanterns: THREE.Object3D[];
}

/**
 * 3. Cyber Night Market Street Food Stall (深夜賽博大排檔攤車)
 */
export function createCyberNightMarketStall(mats: SceneMaterialLibrary): NightMarketStallRig {
  const group = new THREE.Group();
  group.name = 'hero_v25_cyber_night_market_stall';
  group.userData.inspectLabel = '深夜賽博大排檔攤車';

  // Stainless steel cart chassis + 4 caster wheels
  const cart = new THREE.Mesh(createSmoothBevelBox(2.2, 0.94, 1.12, 0.05, 4), mats.ductMetal);
  cart.position.set(0, 0.16, 0);
  cart.castShadow = true;
  group.add(cart);
  for (const wx of [-0.88, 0.88]) {
    for (const wz of [-0.42, 0.42]) {
      addCyl(group, 0.12, 0.12, 0.09, mats.tireDark, wx, 0.12, wz, 24, 0, 0, Math.PI / 2);
    }
  }
  // Glowing front menu fascia
  addBox(group, 1.9, 0.44, 0.05, mats.neonOrange, 0, 0.66, 0.58);
  addBox(group, 1.96, 0.05, 0.06, mats.neonMagenta, 0, 0.96, 0.58);

  // Wok burner, copper broth pot & condiment jars
  addCyl(group, 0.28, 0.22, 0.18, mats.metalPole, -0.46, 1.19, 0.05, 32);
  addCyl(group, 0.22, 0.22, 0.26, mats.ductMetal, 0.38, 1.23, 0.02, 28);
  addBox(group, 0.54, 0.28, 0.34, mats.carGlass, 0.8, 1.24, 0.2);

  // 4 corner awning posts & pitched neon canopy
  for (const px of [-1.02, 1.02]) {
    for (const pz of [-0.48, 0.48]) {
      addCyl(group, 0.032, 0.032, 1.38, mats.metalPole, px, 1.78, pz, 18);
    }
  }
  addBox(group, 2.48, 0.14, 1.46, mats.roofDark, 0, 2.46, 0.06, 0.12, 0, 0);
  addBox(group, 2.34, 0.26, 0.08, mats.neonCyan, 0, 2.66, 0.62);

  // 3 hanging warm lanterns
  const lanterns: THREE.Object3D[] = [];
  for (let i = -1; i <= 1; i++) {
    const lPivot = new THREE.Group();
    lPivot.position.set(i * 0.72, 2.34, 0.66);
    addCyl(lPivot, 0.11, 0.11, 0.28, mats.headlightWarm, 0, -0.18, 0, 24);
    addBox(lPivot, 0.14, 0.04, 0.14, mats.metalPole, 0, -0.04, 0);
    group.add(lPivot);
    lanterns.push(lPivot);
  }

  // 3 rising steam plume puffs above wok
  const steamPlumes: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.13, 2),
      new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.48,
        roughness: 0.9,
      }),
    );
    puff.position.set(-0.46 + (i - 1) * 0.08, 1.42 + i * 0.28, 0.05);
    group.add(puff);
    steamPlumes.push(puff);
  }

  // 2 low plastic stools in front
  for (const sx of [-0.52, 0.52]) {
    addCyl(group, 0.18, 0.16, 0.42, mats.neonMagenta, sx, 0.21, 1.05, 24);
  }

  return { group, steamPlumes, lanterns };
}

export interface HoloBillboardTowerRig {
  group: THREE.Group;
  orbitRingA: THREE.Mesh;
  orbitRingB: THREE.Mesh;
  scanBar: THREE.Mesh;
}

/**
 * 4. Giant Hologram Billboard Tower (全息巨型廣告塔)
 */
export function createHoloBillboardTower(mats: SceneMaterialLibrary): HoloBillboardTowerRig {
  const group = new THREE.Group();
  group.name = 'hero_v25_holo_billboard_tower';
  group.userData.inspectLabel = '全息巨型廣告塔';

  // Heavy industrial base + lattice steel truss pylon
  addBox(group, 1.5, 0.44, 1.5, mats.curb, 0, 0.22, 0);
  for (const x of [-0.46, 0.46]) {
    for (const z of [-0.46, 0.46]) {
      addCyl(group, 0.055, 0.075, 4.4, mats.metalPole, x, 2.6, z, 18);
    }
  }
  for (let y = 1.0; y <= 3.8; y += 0.9) {
    addBox(group, 1.0, 0.06, 1.0, mats.ductMetal, 0, y, 0);
  }

  // Emitter core prism
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 1),
    mats.neonCyan,
  );
  core.position.set(0, 4.85, 0);
  group.add(core);

  // Double-sided holo screen panel
  const holoMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x22d3ee,
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.45,
    roughness: 0.2,
  });
  addBox(group, 2.5, 1.48, 0.08, holoMat, 0, 5.2, 0);
  addBox(group, 2.62, 0.08, 0.14, mats.neonMagenta, 0, 5.96, 0);
  addBox(group, 2.62, 0.08, 0.14, mats.neonMagenta, 0, 4.44, 0);

  // Animated rotating data rings & vertical scanline bar
  const orbitRingA = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.032, 16, 64), mats.neonCyan);
  orbitRingA.position.set(0, 5.2, 0);
  orbitRingA.rotation.x = Math.PI * 0.38;
  group.add(orbitRingA);

  const orbitRingB = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.026, 16, 56), mats.neonMagenta);
  orbitRingB.position.set(0, 5.2, 0);
  orbitRingB.rotation.x = -Math.PI * 0.32;
  group.add(orbitRingB);

  const scanBar = addBox(group, 2.54, 0.07, 0.14, mats.neonOrange, 0, 5.2, 0);

  return { group, orbitRingA, orbitRingB, scanBar };
}

export interface AutonomousDroneDockRig {
  group: THREE.Group;
  droneRoot: THREE.Group;
  rotors: THREE.Object3D[];
  padHalo: THREE.Mesh;
}

/**
 * 5. Autonomous Charging Drone Dock (無人機自動充電停機塢)
 */
export function createAutonomousDroneDock(mats: SceneMaterialLibrary): AutonomousDroneDockRig {
  const group = new THREE.Group();
  group.name = 'hero_v25_autonomous_drone_dock';
  group.userData.inspectLabel = '無人機自動充電停機塢';

  // Dodecagonal charging pedestal & corner alignment bollards
  addCyl(group, 1.18, 1.32, 0.32, mats.curb, 0, 0.16, 0, 12);
  addCyl(group, 0.98, 1.04, 0.08, mats.ductMetal, 0, 0.36, 0, 28);
  const padHalo = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.038, 16, 56), mats.neonCyan);
  padHalo.rotation.x = Math.PI / 2;
  padHalo.position.set(0, 0.41, 0);
  group.add(padHalo);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    addCyl(group, 0.045, 0.055, 0.46, mats.metalPole, Math.cos(a) * 1.05, 0.52, Math.sin(a) * 1.05, 18);
    addBox(group, 0.07, 0.07, 0.07, mats.neonOrange, Math.cos(a) * 1.05, 0.78, Math.sin(a) * 1.05);
  }
  // Telemetry comms antenna mast
  addCyl(group, 0.03, 0.04, 1.45, mats.metalPole, -0.95, 1.04, -0.65, 18);
  addBox(group, 0.24, 0.16, 0.08, mats.neonMagenta, -0.95, 1.62, -0.65);

  // Quad-rotor autonomous cargo drone
  const droneRoot = new THREE.Group();
  droneRoot.position.set(0, 0.62, 0);
  group.add(droneRoot);

  const hull = new THREE.Mesh(createSmoothBevelBox(0.56, 0.22, 0.64, 0.05, 4), mats.carBodyNavy);
  hull.position.set(0, 0.08, 0);
  droneRoot.add(hull);
  addBox(group, 0.38, 0.18, 0.42, mats.neonOrange, 0, -0.05, 0); // underbelly cargo pod
  addBox(group, 0.28, 0.06, 0.06, mats.neonCyan, 0, 0.2, 0.33); // front optical visor

  const rotors: THREE.Object3D[] = [];
  for (const ax of [-0.42, 0.42]) {
    for (const az of [-0.42, 0.42]) {
      addBox(droneRoot, 0.44, 0.04, 0.05, mats.metalPole, ax * 0.55, 0.2, az * 0.55, 0, Math.atan2(ax, az), 0);
      const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 16, 32), mats.ductMetal);
      shroud.rotation.x = Math.PI / 2;
      shroud.position.set(ax, 0.22, az);
      droneRoot.add(shroud);

      const blade = new THREE.Group();
      blade.position.set(ax, 0.24, az);
      addBox(blade, 0.3, 0.015, 0.04, mats.neonCyan, 0, 0, 0);
      addBox(blade, 0.04, 0.015, 0.3, mats.neonCyan, 0, 0, 0);
      droneRoot.add(blade);
      rotors.push(blade);
    }
  }

  return { group, droneRoot, rotors, padHalo };
}

/**
 * 6. Cyber Subway Glass Canopy Entrance (賽博地鐵玻璃雨棚出入口)
 */
export function createCyberSubwayEntrance(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'hero_v25_cyber_subway_entrance';
  group.userData.inspectLabel = '賽博地鐵玻璃雨棚出入口';

  // Concrete stairwell parapet walls & descending steps
  for (const sx of [-1.25, 1.25]) {
    addBox(group, 0.24, 0.92, 3.2, mats.curb, sx, 0.46, 0);
    addBox(group, 0.28, 0.06, 3.24, mats.metalPole, sx, 0.95, 0);
  }
  addBox(group, 2.74, 0.92, 0.24, mats.curb, 0, 0.46, -1.52);
  for (let i = 0; i < 4; i++) {
    addBox(group, 2.24, 0.14, 0.34, mats.pavement, 0, 0.07 - i * 0.02, 1.15 - i * 0.48);
  }

  // Curved steel rib arches & angled glass rain canopy
  for (const rz of [-1.25, -0.35, 0.55, 1.45]) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.055, 16, 40, Math.PI), mats.ductMetal);
    arch.position.set(0, 1.05, rz);
    group.add(arch);
  }
  const glassCanopy = new THREE.Mesh(
    new THREE.CylinderGeometry(1.34, 1.34, 2.95, 32, 1, true, -Math.PI / 2, Math.PI),
    mats.carGlass,
  );
  glassCanopy.rotation.z = Math.PI / 2;
  glassCanopy.rotation.y = Math.PI / 2;
  glassCanopy.position.set(0, 1.05, 0.1);
  group.add(glassCanopy);

  // Front illuminated Metro M-line portal totem
  addBox(group, 2.55, 0.46, 0.18, mats.ductMetal, 0, 2.55, 1.52);
  addBox(group, 2.34, 0.28, 0.06, mats.neonCyan, 0, 2.55, 1.62);
  addBox(group, 0.42, 0.42, 0.08, mats.neonMagenta, -0.92, 2.55, 1.63);
  // Handrail center divider
  addCyl(group, 0.03, 0.03, 2.6, mats.metalPole, 0, 0.82, 0.2, 18, Math.PI / 2, 0, 0);

  return group;
}

/**
 * 7. Neon Koi Pond Glass Pavilion (霓虹錦鯉玻璃水景亭)
 */
export function createNeonKoiPondPavilion(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'hero_v25_neon_koi_pond_pavilion';
  group.userData.inspectLabel = '霓虹錦鯉玻璃水景亭';

  // Stone basin & glowing cyan water surface
  addBox(group, 2.8, 0.36, 2.8, mats.curb, 0, 0.18, 0);
  addBox(group, 2.42, 0.08, 2.42, mats.neonCyan, 0, 0.34, 0);

  // 3 stylized sculpted koi silhouettes swimming just below surface
  const koiCoords: Array<[number, number, number, boolean]> = [
    [-0.55, 0.41, 0.35, true],
    [0.48, 0.41, -0.42, false],
    [0.12, 0.41, 0.58, true],
  ];
  for (const [kx, ky, kz, warm] of koiCoords) {
    const koi = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 20), warm ? mats.neonOrange : mats.neonMagenta);
    koi.rotation.z = Math.PI / 2;
    koi.rotation.y = kx * 1.4;
    koi.position.set(kx, ky, kz);
    group.add(koi);
  }

  // 4 slender cyber pavilion columns & cantilevered floating roof
  for (const cx of [-1.18, 1.18]) {
    for (const cz of [-1.18, 1.18]) {
      addCyl(group, 0.06, 0.075, 2.5, mats.ductMetal, cx, 1.56, cz, 20);
      addBox(group, 0.03, 1.8, 0.03, mats.neonCyan, cx * 0.94, 1.55, cz * 0.94);
    }
  }
  addBox(group, 3.1, 0.14, 3.1, mats.roofDark, 0, 2.86, 0);
  addBox(group, 2.2, 0.12, 2.2, mats.carGlass, 0, 2.98, 0);
  const topRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.032, 16, 56), mats.neonMagenta);
  topRing.rotation.x = Math.PI / 2;
  topRing.position.set(0, 2.8, 0);
  group.add(topRing);

  return group;
}

export interface CyberPoliceHoverbikeRig {
  group: THREE.Group;
  bikeRoot: THREE.Group;
  beaconRed: THREE.Mesh;
  beaconBlue: THREE.Mesh;
  thrusterGlow: THREE.Mesh;
}

/**
 * 8. Cyber Police Hoverbike (賽博警用懸浮重機)
 */
export function createCyberPoliceHoverbike(mats: SceneMaterialLibrary): CyberPoliceHoverbikeRig {
  const group = new THREE.Group();
  group.name = 'hero_v25_cyber_police_hoverbike';
  group.userData.inspectLabel = '賽博警用懸浮重機';

  const bikeRoot = new THREE.Group();
  bikeRoot.position.set(0, 0.56, 0);
  group.add(bikeRoot);

  // Sleek armored fuselage & dual forward fork blades
  const chassis = new THREE.Mesh(createSmoothBevelBox(0.62, 0.44, 1.95, 0.09, 5), mats.carBodyNavy);
  chassis.position.set(0, 0, 0);
  bikeRoot.add(chassis);
  for (const fx of [-0.26, 0.26]) {
    addBox(bikeRoot, 0.14, 0.24, 0.82, mats.ductMetal, fx, 0.14, 1.05, 0.14, 0, 0);
    addBox(bikeRoot, 0.04, 0.06, 0.72, mats.neonCyan, fx * 1.25, 0.18, 1.02, 0.14, 0, 0);
  }
  // Smoked aero windscreen & ergonomic handlebars
  addBox(bikeRoot, 0.44, 0.34, 0.06, mats.carGlass, 0, 0.54, 0.56, -0.58, 0, 0);
  addCyl(bikeRoot, 0.025, 0.025, 0.78, mats.metalPole, 0, 0.56, 0.36, 18, 0, 0, Math.PI / 2);

  // Twin anti-grav hover pods (front & rear)
  for (const hz of [-0.68, 0.76]) {
    const pod = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 16, 32), mats.ductMetal);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(0, -0.06, hz);
    bikeRoot.add(pod);
  }

  // Alternating red/blue police strobe beacons
  const beaconRed = addBox(bikeRoot, 0.14, 0.1, 0.12, mats.neonMagenta, -0.22, 0.52, -0.82);
  const beaconBlue = addBox(bikeRoot, 0.14, 0.1, 0.12, mats.neonCyan, 0.22, 0.52, -0.82);

  // Rear plasma thruster nozzle
  const thrusterGlow = addCyl(bikeRoot, 0.14, 0.18, 0.22, mats.neonCyan, 0, 0.18, -1.04, 28, Math.PI / 2, 0, 0);

  return { group, bikeRoot, beaconRed, beaconBlue, thrusterGlow };
}

/**
 * 9. Z-Series Institutional Decontamination Airlock Chamber (Z系列隔離除污氣閘艙)
 */
export function createHorrorDecontamChamber(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'hero_v25_horror_decontam_chamber';
  group.userData.inspectLabel = 'Z系列隔離除污氣閘艙';

  // Grated metal floor sump & heavy bulkhead frame
  addBox(group, 1.68, 0.14, 1.68, mats.ductMetal, 0, 0.07, 0);
  addBox(group, 1.68, 0.18, 1.68, mats.ductMetal, 0, 2.38, 0);
  for (const px of [-0.76, 0.76]) {
    for (const pz of [-0.76, 0.76]) {
      addBox(group, 0.14, 2.24, 0.14, mats.metalPole, px, 1.24, pz);
    }
  }
  // Frosted reinforced glass side panels
  for (const sx of [-0.76, 0.76]) {
    addBox(group, 0.05, 1.96, 1.36, mats.carGlass, sx, 1.22, 0);
  }
  addBox(group, 1.36, 1.96, 0.05, mats.carGlass, 0, 1.22, -0.76);

  // Overhead misting nozzles & amber biohazard status bar
  for (const nx of [-0.36, 0, 0.36]) {
    addCyl(group, 0.04, 0.08, 0.16, mats.metalPole, nx, 2.22, 0, 20);
  }
  addBox(group, 1.18, 0.1, 0.08, mats.neonOrange, 0, 2.38, 0.86);
  // Side pressure gauge & emergency shutoff wheel
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 16, 32), mats.neonMagenta);
  wheel.rotation.y = Math.PI / 2;
  wheel.position.set(0.86, 1.28, 0.32);
  group.add(wheel);

  return group;
}

export interface HorrorServerRackWallRig {
  group: THREE.Group;
  reelLeft: THREE.Mesh;
  reelRight: THREE.Mesh;
  statusLeds: THREE.Mesh[];
}

/**
 * 10. Z-Series Abandoned Magnetic Tape Server Rack Wall (Z系列廢棄磁帶機房牆)
 */
export function createHorrorServerRackWall(mats: SceneMaterialLibrary): HorrorServerRackWallRig {
  const group = new THREE.Group();
  group.name = 'hero_v25_horror_server_rack_wall';
  group.userData.inspectLabel = 'Z系列廢棄磁帶機房牆';

  // Twin steel mainframe cabinets
  for (const cx of [-0.58, 0.58]) {
    const cab = new THREE.Mesh(createSmoothBevelBox(1.06, 2.22, 0.68, 0.04, 4), mats.ductMetal);
    cab.position.set(cx, 0, 0);
    cab.castShadow = true;
    group.add(cab);
    // Horizontal ventilation grilles
    for (let i = 0; i < 4; i++) {
      addBox(group, 0.88, 0.08, 0.04, mats.metalPole, cx, 0.28 + i * 0.18, 0.35);
    }
  }

  // Dual animated magnetic tape reels behind upper bay
  const reelLeft = addCyl(group, 0.18, 0.18, 0.06, mats.metalPole, -0.78, 1.66, 0.36, 32, Math.PI / 2, 0, 0);
  const reelRight = addCyl(group, 0.18, 0.18, 0.06, mats.metalPole, -0.38, 1.66, 0.36, 32, Math.PI / 2, 0, 0);
  addBox(group, 0.06, 0.32, 0.07, mats.neonOrange, -0.78, 1.66, 0.37);
  addBox(group, 0.06, 0.32, 0.07, mats.neonCyan, -0.38, 1.66, 0.37);

  // Right cabinet CRT diagnostic monitor
  addBox(group, 0.68, 0.44, 0.06, mats.neonCyan, 0.58, 1.66, 0.35);

  // 6 staggered blinking diagnostic LEDs across both bays
  const statusLeds: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const mat = i % 3 === 0 ? mats.neonMagenta : i % 3 === 1 ? mats.neonOrange : mats.neonCyan;
    const led = addBox(group, 0.08, 0.05, 0.05, mat, -0.82 + i * 0.32, 1.18, 0.36);
    statusLeds.push(led);
  }

  return { group, reelLeft, reelRight, statusLeds };
}
