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

function addBevelBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  bevel = 0.04,
  bevelSegments = 4,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  const geo = createSmoothBevelBox(w, h, d, bevel, bevelSegments);
  geo.translate(0, -h * 0.5, 0);
  const m = new THREE.Mesh(geo, mat);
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

export interface CyberTramRig {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  sparkGlow: THREE.Mesh;
}

/**
 * 1. Hong Kong / Neo-Tokyo Double-Decker Cyber Neon Tram (賽博雙層霓虹叮叮電車)
 */
export function createCyberTramCar(mats: SceneMaterialLibrary): CyberTramRig {
  const group = new THREE.Group();
  group.name = 'CyberTramCar';

  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // Underframe & twin bogie wheels
  addBox(bodyRoot, 1.56, 0.24, 5.2, mats.metalPole, 0, 0.34, 0);
  for (const bz of [-1.65, 1.65]) {
    addBox(bodyRoot, 1.48, 0.22, 1.15, mats.ductMetal, 0, 0.22, bz);
    for (const wz of [-0.36, 0.36]) {
      for (const wx of [-0.74, 0.74]) {
        addCyl(bodyRoot, 0.22, 0.22, 0.12, mats.metalPole, wx, 0.22, bz + wz, 32, 0, 0, Math.PI / 2);
      }
    }
  }

  // Lower deck sculpted body
  const lowerHull = new THREE.Mesh(createSmoothBevelBox(1.72, 1.38, 5.55, 0.08, 5), mats.containerTeal);
  lowerHull.position.set(0, 0.44, 0);
  lowerHull.castShadow = true;
  lowerHull.receiveShadow = true;
  bodyRoot.add(lowerHull);

  // Upper deck sculpted body
  const upperHull = new THREE.Mesh(createSmoothBevelBox(1.68, 1.34, 5.42, 0.08, 5), mats.carBodyNavy);
  upperHull.position.set(0, 1.84, 0);
  upperHull.castShadow = true;
  upperHull.receiveShadow = true;
  bodyRoot.add(upperHull);

  // Mid-belt neon advert strip along both sides
  for (const sx of [-0.88, 0.88]) {
    addBox(bodyRoot, 0.05, 0.24, 4.9, mats.neonCyan, sx, 1.86, 0);
    addBox(bodyRoot, 0.05, 0.08, 4.95, mats.neonMagenta, sx, 3.16, 0);
  }

  // Lit passenger window bays on both decks
  for (const side of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      addBox(bodyRoot, 0.05, 0.62, 0.78, mats.warmWhiteGlow, side * 0.87, 1.24, i * 0.96);
      addBox(bodyRoot, 0.05, 0.58, 0.76, mats.kioskGlow, side * 0.85, 2.58, i * 0.94);
    }
  }

  // Front & rear windshields, LED destination boards & headlamps
  for (const endZ of [-1, 1]) {
    addBox(bodyRoot, 1.36, 0.64, 0.06, mats.glassPaleBlue, 0, 1.26, endZ * 2.78);
    addBox(bodyRoot, 1.32, 0.58, 0.06, mats.glassPaleBlue, 0, 2.54, endZ * 2.72);
    addBox(bodyRoot, 0.92, 0.2, 0.07, mats.neonOrange, 0, 2.04, endZ * 2.76);
    addCyl(bodyRoot, 0.14, 0.14, 0.08, mats.warmWhiteGlow, 0, 0.78, endZ * 2.79, 28, Math.PI / 2, 0, 0);
    for (const lx of [-0.54, 0.54]) {
      addBox(bodyRoot, 0.16, 0.1, 0.06, endZ > 0 ? mats.warmWhiteGlow : mats.fireRed, lx, 0.62, endZ * 2.79);
    }
  }

  // Rooftop AC pods & articulated pantograph
  addBevelBox(bodyRoot, 1.12, 0.26, 1.5, mats.rooftopCementAlt, 0, 3.3, -1.2, 0.045, 4);
  addBevelBox(bodyRoot, 1.12, 0.26, 1.5, mats.rooftopCementAlt, 0, 3.3, 1.2, 0.045, 4);
  addBox(bodyRoot, 0.06, 0.75, 0.06, mats.ductMetal, -0.35, 3.55, 0, 0, 0, 0.42);
  addBox(bodyRoot, 0.06, 0.75, 0.06, mats.ductMetal, 0.35, 3.55, 0, 0, 0, -0.42);
  addBox(bodyRoot, 1.1, 0.05, 0.12, mats.metalPole, 0, 3.92, 0);

  const sparkGlow = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 2), mats.neonCyan);
  sparkGlow.position.set(0, 3.98, 0);
  bodyRoot.add(sparkGlow);

  return { group, bodyRoot, sparkGlow };
}

/**
 * 2. Multi-Tier Cyber Bamboo Neon Scaffolding (賽博霓虹竹棚鷹架)
 */
export function createBambooNeonScaffolding(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'BambooNeonScaffolding';

  const width = 3.2;
  const depth = 1.15;
  const height = 4.6;

  // Vertical bamboo / steel poles
  for (const x of [-width / 2, -width / 6, width / 6, width / 2]) {
    for (const z of [-depth / 2, depth / 2]) {
      addCyl(group, 0.045, 0.052, height, mats.woodBrown, x, height / 2, z, 24);
    }
  }

  // Horizontal ledgers, transoms & plank walkways (3 tiers)
  for (const y of [1.45, 2.9, 4.35]) {
    for (const z of [-depth / 2, depth / 2]) {
      addCyl(group, 0.036, 0.036, width + 0.3, mats.woodBrown, 0, y, z, 24, 0, 0, Math.PI / 2);
    }
    for (const x of [-width / 2, -width / 6, width / 6, width / 2]) {
      addCyl(group, 0.032, 0.032, depth + 0.18, mats.woodBrown, x, y, 0, 24, Math.PI / 2, 0, 0);
    }
    addBox(group, width - 0.12, 0.05, depth - 0.16, mats.ductMetal, 0, y + 0.04, 0);
  }

  // Diagonal cross-braces
  addCyl(group, 0.032, 0.032, 3.7, mats.woodBrown, 0, 2.2, depth / 2 + 0.03, 24, 0, 0, 0.78);
  addCyl(group, 0.032, 0.032, 3.7, mats.woodBrown, 0, 2.2, depth / 2 + 0.03, 24, 0, 0, -0.78);

  // Safety green mesh screen panels on upper bays
  addBox(group, width - 0.14, 1.32, 0.03, mats.plantLeafGreen, 0, 3.62, depth / 2 + 0.05);

  // Hanging neon warning sign + overhead work floodlights
  addBevelBox(group, 1.48, 0.46, 0.08, mats.metalPole, 0, 2.25, depth / 2 + 0.12, 0.025, 4);
  addBox(group, 1.36, 0.34, 0.04, mats.safetyYellow, 0, 2.25, depth / 2 + 0.16);
  addBox(group, 1.24, 0.08, 0.05, mats.neonOrange, 0, 2.25, depth / 2 + 0.18);

  for (const fx of [-0.95, 0.95]) {
    addBevelBox(group, 0.34, 0.18, 0.14, mats.metalPole, fx, 4.58, depth / 2 + 0.14, 0.025, 4, 0.35, 0, 0);
    addBox(group, 0.28, 0.12, 0.04, mats.warmWhiteGlow, fx, 4.56, depth / 2 + 0.2, 0.35, 0, 0);
  }

  return group;
}

/**
 * 3. Twin Retro-Futuristic Arcade Cabinet Row (深夜街機雙聯機台)
 */
export function createArcadeCabinetRow(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ArcadeCabinetRow';

  const accents = [mats.neonCyan, mats.neonMagenta] as const;
  const screenMats = [mats.kioskGlow, mats.neonTeal] as const;

  for (let i = 0; i < 2; i++) {
    const cx = i === 0 ? -0.52 : 0.52;
    const cab = new THREE.Group();
    cab.position.set(cx, 0, 0);
    group.add(cab);

    // Lower coin-op pedestal
    const base = new THREE.Mesh(createSmoothBevelBox(0.84, 0.92, 0.82, 0.04, 5), mats.carBodyNavy);
    base.castShadow = true;
    base.receiveShadow = true;
    cab.add(base);

    // Coin door & glowing reject buttons
    addBox(cab, 0.46, 0.42, 0.04, mats.metalPole, 0, 0.46, 0.42);
    addBox(cab, 0.06, 0.08, 0.03, mats.neonOrange, -0.1, 0.54, 0.44);
    addBox(cab, 0.06, 0.08, 0.03, mats.neonOrange, 0.1, 0.54, 0.44);

    // Angled joystick control deck
    addBevelBox(cab, 0.86, 0.12, 0.42, mats.ductMetal, 0, 0.96, 0.32, 0.025, 4, 0.18, 0, 0);
    for (const jx of [-0.2, 0.16]) {
      addCyl(cab, 0.014, 0.014, 0.1, mats.ductMetal, jx, 1.06, 0.34, 24);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.034, 24, 18), accents[i]);
      ball.position.set(jx, 1.12, 0.34);
      cab.add(ball);
    }

    // Upper monitor hood & recessed tilted CRT screen
    addBevelBox(cab, 0.84, 0.95, 0.66, mats.metalPole, 0, 1.44, -0.06, 0.04, 4);
    addBox(cab, 0.68, 0.56, 0.05, screenMats[i], 0, 1.38, 0.25, -0.22, 0, 0);

    // Illuminated top marquee header
    addBevelBox(cab, 0.82, 0.24, 0.14, mats.metalPole, 0, 1.92, 0.22, 0.025, 4);
    addBox(cab, 0.74, 0.17, 0.04, accents[i], 0, 1.92, 0.29);

    // Neon side trim strips
    for (const sx of [-0.43, 0.43]) {
      addBox(cab, 0.03, 1.88, 0.04, accents[i], sx, 1.0, 0.34);
    }

    // Matching arcade stool in front
    addCyl(cab, 0.035, 0.045, 0.54, mats.ductMetal, 0, 0.27, 0.92, 24);
    addCyl(cab, 0.22, 0.24, 0.04, mats.metalPole, 0, 0.02, 0.92, 32);
    addCyl(cab, 0.2, 0.18, 0.08, i === 0 ? mats.carBodyPlum : mats.containerRust, 0, 0.56, 0.92, 32);
  }

  return group;
}

export interface HoloKoiGateRig {
  group: THREE.Group;
  koiGroup: THREE.Group;
  tailPivot: THREE.Group;
  rippleRing: THREE.Mesh;
}

/**
 * 4. Floating Hologram Koi Neon Archway (全息錦鯉浮空拱門)
 */
export function createFloatingHologramKoiGate(mats: SceneMaterialLibrary): HoloKoiGateRig {
  const group = new THREE.Group();
  group.name = 'FloatingHologramKoiGate';

  // Twin armored projector pillars
  for (const sx of [-1.75, 1.75]) {
    const base = new THREE.Mesh(createSmoothBevelBox(0.62, 0.44, 0.62, 0.05, 5), mats.stoneEmbankmentDark);
    base.position.set(sx, 0, 0);
    base.castShadow = true;
    group.add(base);
    addBevelBox(group, 0.36, 3.25, 0.36, mats.metalPole, sx, 2.02, 0, 0.035, 4);
    addBox(group, 0.06, 2.9, 0.08, mats.neonCyan, sx * 0.89, 2.02, 0);
  }

  // Sweeping cyber arch beam
  addBevelBox(group, 4.1, 0.32, 0.48, mats.metalPole, 0, 3.68, 0, 0.045, 4);
  addBox(group, 3.8, 0.08, 0.52, mats.neonMagenta, 0, 3.86, 0);
  addBox(group, 3.4, 0.07, 0.12, mats.neonCyan, 0, 3.48, 0);

  // Suspended holographic ripple ring
  const rippleRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.032, 24, 72), mats.neonTeal);
  rippleRing.position.set(0, 2.38, 0);
  rippleRing.rotation.x = Math.PI / 2;
  group.add(rippleRing);

  // Sculpted Holographic Koi Fish
  const koiGroup = new THREE.Group();
  koiGroup.position.set(0, 2.55, 0);
  group.add(koiGroup);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 36, 26), mats.neonOrange);
  body.scale.set(0.75, 0.92, 2.35);
  koiGroup.add(body);

  // Dorsal & pectoral fins
  addBox(koiGroup, 0.03, 0.2, 0.42, mats.neonCyan, 0, 0.24, -0.05, -0.18, 0, 0);
  for (const fx of [-1, 1]) {
    addBox(koiGroup, 0.32, 0.025, 0.2, mats.neonCyan, fx * 0.24, -0.04, 0.14, 0, fx * 0.42, fx * -0.2);
  }

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.52);
  koiGroup.add(tailPivot);
  addBox(tailPivot, 0.04, 0.36, 0.34, mats.neonMagenta, 0, 0.04, -0.18, 0.24, 0, 0);
  addBox(tailPivot, 0.04, 0.26, 0.28, mats.neonCyan, 0, -0.1, -0.16, -0.24, 0, 0);

  return { group, koiGroup, tailPivot, rippleRing };
}

/**
 * 5. Rooftop Neon Slatted Water Tower (天台霓虹木構水塔)
 */
export function createRooftopWaterTowerNeon(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'RooftopWaterTowerNeon';

  // Steel trestle legs & cross-bracing
  for (const lx of [-0.82, 0.82]) {
    for (const lz of [-0.82, 0.82]) {
      addBox(group, 0.14, 2.0, 0.14, mats.ductMetal, lx, 1.0, lz);
      addBox(group, 0.28, 0.12, 0.28, mats.stoneEmbankmentDark, lx, 0.06, lz);
    }
  }
  addBevelBox(group, 1.9, 0.14, 1.9, mats.metalPole, 0, 2.02, 0, 0.03, 4);
  // X-braces
  addBox(group, 2.15, 0.06, 0.06, mats.ductMetal, 0, 1.05, 0.82, 0, 0, 0.72);
  addBox(group, 2.15, 0.06, 0.06, mats.ductMetal, 0, 1.05, -0.82, 0, 0, -0.72);

  // Cylindrical wooden tank + iron tension hoops + neon ring band
  addCyl(group, 1.02, 1.06, 2.15, mats.woodBrown, 0, 3.16, 0, 36);
  for (const hy of [2.45, 3.15, 3.82]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.028, 20, 64), mats.metalPole);
    hoop.position.set(0, hy, 0);
    hoop.rotation.x = Math.PI / 2;
    group.add(hoop);
  }
  const neonBand = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.035, 20, 64), mats.neonCyan);
  neonBand.position.set(0, 3.48, 0);
  neonBand.rotation.x = Math.PI / 2;
  group.add(neonBand);

  // Conical galvanized roof & lightning mast
  addCyl(group, 0.06, 1.24, 0.88, mats.containerRust, 0, 4.66, 0, 36);
  addCyl(group, 0.025, 0.035, 0.65, mats.ductMetal, 0, 5.38, 0, 24);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 24, 18), mats.fireRed);
  beacon.position.set(0, 5.72, 0);
  group.add(beacon);

  // Side access steel ladder
  for (const rx of [-0.16, 0.16]) {
    addBox(group, 0.035, 4.1, 0.035, mats.ductMetal, rx, 2.15, 1.12);
  }
  for (let i = 0; i < 11; i++) {
    addBox(group, 0.34, 0.028, 0.028, mats.ductMetal, 0, 0.4 + i * 0.35, 1.12);
  }

  return group;
}

export interface DeliveryBotRig {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  lidarTurret: THREE.Group;
  wheels: THREE.Mesh[];
}

/**
 * 6. Six-Wheel Autonomous Sidewalk Delivery Bot (六輪無人配送機器人)
 */
export function createAutonomousDeliveryBot(mats: SceneMaterialLibrary): DeliveryBotRig {
  const group = new THREE.Group();
  group.name = 'AutonomousDeliveryBot';

  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // Lower chassis tray
  addBevelBox(bodyRoot, 0.66, 0.16, 0.96, mats.metalPole, 0, 0.22, 0, 0.025, 4);

  // 6 articulated rover wheels
  const wheels: THREE.Mesh[] = [];
  for (const wz of [-0.34, 0, 0.34]) {
    for (const wx of [-0.38, 0.38]) {
      const wheel = addCyl(bodyRoot, 0.14, 0.14, 0.09, mats.metalPole, wx, 0.14, wz, 32, 0, 0, Math.PI / 2);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.105, 28), mats.neonCyan);
      wheel.add(hub);
      wheels.push(wheel);
    }
  }

  // Sculpted insulated cargo bay & glowing hatch rim
  const cargo = new THREE.Mesh(createSmoothBevelBox(0.72, 0.46, 0.92, 0.06, 5), mats.ceramicCream);
  cargo.position.set(0, 0.28, 0);
  cargo.castShadow = true;
  cargo.receiveShadow = true;
  bodyRoot.add(cargo);

  addBevelBox(bodyRoot, 0.66, 0.06, 0.86, mats.carBodyNavy, 0, 0.76, 0, 0.015, 4);
  addBox(bodyRoot, 0.68, 0.03, 0.88, mats.neonTeal, 0, 0.73, 0);

  // Front friendly LED sensor visor & dual eyes
  addBox(bodyRoot, 0.56, 0.16, 0.05, mats.metalPole, 0, 0.54, 0.47);
  addBox(bodyRoot, 0.14, 0.06, 0.04, mats.neonCyan, -0.14, 0.54, 0.49);
  addBox(bodyRoot, 0.14, 0.06, 0.04, mats.neonCyan, 0.14, 0.54, 0.49);

  // Rear safety flag whip & brake strip
  addBox(bodyRoot, 0.48, 0.05, 0.04, mats.fireRed, 0, 0.48, -0.47);
  addCyl(bodyRoot, 0.012, 0.012, 0.78, mats.ductMetal, -0.26, 1.12, -0.36, 24);
  addBox(bodyRoot, 0.02, 0.16, 0.22, mats.neonOrange, -0.26, 1.44, -0.46);

  // Rotating LiDAR sensor dome turret
  const lidarTurret = new THREE.Group();
  lidarTurret.position.set(0, 0.82, 0.22);
  bodyRoot.add(lidarTurret);
  addCyl(lidarTurret, 0.1, 0.12, 0.14, mats.metalPole, 0, 0.07, 0, 32);
  addBox(lidarTurret, 0.14, 0.05, 0.12, mats.neonMagenta, 0, 0.08, 0.05);

  return { group, bodyRoot, lidarTurret, wheels };
}

/**
 * 7. Overhanging Cantilevered Hong Kong Neon Mahjong Parlor Sign (立體懸挑霓虹雀館招牌)
 */
export function createNeonMahjongParlorSign(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'NeonMahjongParlorSign';

  // Rear steel wall-mount column & cantilevered truss arm
  addBevelBox(group, 0.22, 3.4, 0.22, mats.ductMetal, -1.65, 1.7, 0, 0.025, 4);
  addBox(group, 2.3, 0.12, 0.14, mats.ductMetal, -0.5, 2.85, 0);
  addBox(group, 2.3, 0.12, 0.14, mats.ductMetal, -0.5, 1.45, 0);
  addBox(group, 1.9, 0.08, 0.08, mats.ductMetal, -0.7, 2.15, 0, 0, 0, 0.62);

  // Multi-layered iconic neon signboard body
  const board = new THREE.Mesh(createSmoothBevelBox(2.2, 1.56, 0.28, 0.06, 5), mats.metalPole);
  board.position.set(0.35, 1.38, 0);
  board.castShadow = true;
  group.add(board);

  // Outer glowing border tubes (front & back)
  for (const sz of [-0.16, 0.16]) {
    addBox(group, 2.08, 0.07, 0.04, mats.neonOrange, 0.35, 2.86, sz);
    addBox(group, 2.08, 0.07, 0.04, mats.neonOrange, 0.35, 1.46, sz);
    addBox(group, 0.07, 1.44, 0.04, mats.neonOrange, -0.66, 2.16, sz);
    addBox(group, 0.07, 1.44, 0.04, mats.neonOrange, 1.36, 2.16, sz);

    // Inner jade-green neon frame
    addBox(group, 1.84, 0.05, 0.04, mats.neonTeal, 0.35, 2.72, sz);
    addBox(group, 1.84, 0.05, 0.04, mats.neonTeal, 0.35, 1.6, sz);

    // Sculpted Mahjong tile emblem in center
    addBevelBox(group, 0.56, 0.78, 0.05, mats.ceramicCream, 0.35, 2.16, sz, 0.012, 4);
    addBox(group, 0.36, 0.14, 0.06, mats.fireRed, 0.35, 2.28, sz);
    addBox(group, 0.12, 0.48, 0.06, mats.fireRed, 0.35, 2.14, sz);

    // Side glowing accent dots
    for (const dx of [-0.36, 1.06]) {
      for (const dy of [1.86, 2.16, 2.46]) {
        addBox(group, 0.14, 0.14, 0.05, mats.neonMagenta, dx, dy, sz);
      }
    }
  }

  return group;
}

export interface ChargingTotemRig {
  group: THREE.Group;
  energyBars: THREE.Mesh[];
}

/**
 * 8. Futuristic Cyber EV / Hover-Bike Charging Totem (快充能源立柱)
 */
export function createCyberChargingTotem(mats: SceneMaterialLibrary): ChargingTotemRig {
  const group = new THREE.Group();
  group.name = 'CyberChargingTotem';

  // Ground dock pad with safety yellow bumper
  const pad = new THREE.Mesh(createSmoothBevelBox(1.55, 0.14, 1.35, 0.04, 5), mats.stoneEmbankmentDark);
  pad.receiveShadow = true;
  group.add(pad);
  addBox(group, 1.46, 0.04, 0.08, mats.safetyYellow, 0, 0.15, 0.62);

  // Main beveled power pylon
  const pylon = new THREE.Mesh(createSmoothBevelBox(0.76, 2.55, 0.44, 0.06, 5), mats.carBodyNavy);
  pylon.position.set(0, 0.14, -0.15);
  pylon.castShadow = true;
  pylon.receiveShadow = true;
  group.add(pylon);

  // Angled rain canopy with top neon lip
  addBevelBox(group, 1.68, 0.12, 1.36, mats.metalPole, 0, 2.74, 0.08, 0.025, 4, -0.08, 0, 0);
  addBox(group, 1.64, 0.05, 0.06, mats.neonCyan, 0, 2.68, 0.74);

  // Interactive status screen
  addBox(group, 0.48, 0.62, 0.04, mats.kioskGlow, 0, 1.65, 0.08);

  // Dual animated vertical charging energy bars
  const energyBars: THREE.Mesh[] = [];
  for (const bx of [-0.32, 0.32]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.55, 0.06), mats.neonTeal);
    bar.position.set(bx, 1.32, 0.08);
    group.add(bar);
    energyBars.push(bar);
  }

  // Side coiled cable holster & charging nozzle
  addBevelBox(group, 0.14, 0.42, 0.16, mats.ductMetal, 0.44, 1.42, -0.12, 0.02, 4);
  addCyl(group, 0.04, 0.035, 0.34, mats.neonOrange, 0.46, 1.18, -0.02, 28, 0.4, 0, 0);

  return { group, energyBars };
}

/**
 * 9. Z-Series Institutional Stainless Steel Morgue Drawer Wall (Z系列冷庫停屍櫃牆)
 */
export function createHorrorMorgueDrawerWall(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'HorrorMorgueDrawerWall';

  // Main stainless institutional refrigerated cabinet housing
  const housing = new THREE.Mesh(createSmoothBevelBox(2.45, 2.25, 1.15, 0.04, 5), mats.ductMetal);
  housing.castShadow = true;
  housing.receiveShadow = true;
  group.add(housing);

  // 3 columns × 2 rows of refrigerated vault doors
  for (let col = 0; col < 3; col++) {
    const dx = (col - 1) * 0.76;
    for (let row = 0; row < 2; row++) {
      const dy = 0.62 + row * 0.92;
      const isPulledOpen = col === 1 && row === 0;
      if (isPulledOpen) {
        // Dark interior recess + half-pulled stainless gurney tray
        addBox(group, 0.66, 0.78, 0.08, mats.metalPole, dx, dy, 0.54);
        addBox(group, 0.62, 0.06, 0.92, mats.rooftopCementAlt, dx, dy - 0.24, 0.92);
        addBevelBox(group, 0.64, 0.12, 0.05, mats.ductMetal, dx, dy - 0.18, 1.38, 0.012, 4);
        addBox(group, 0.28, 0.04, 0.05, mats.metalPole, dx, dy - 0.18, 1.43);
      } else {
        addBevelBox(group, 0.66, 0.78, 0.06, mats.rooftopCementAlt, dx, dy, 0.59, 0.014, 4);
        // Heavy chrome latch handle & specimen tag card
        addBox(group, 0.05, 0.24, 0.06, mats.metalPole, dx + 0.22, dy, 0.64);
        addBox(group, 0.2, 0.11, 0.03, mats.ceramicCream, dx - 0.1, dy + 0.16, 0.63);
      }
    }
  }

  // Top cooling vent grille & eerie cold status LED
  addBevelBox(group, 2.15, 0.18, 0.06, mats.metalPole, 0, 2.1, 0.58, 0.015, 4);
  addBox(group, 0.14, 0.06, 0.04, mats.neonTeal, -0.95, 2.1, 0.62);

  return group;
}

export interface HorrorConsoleRig {
  group: THREE.Group;
  leftReel: THREE.Group;
  rightReel: THREE.Group;
  strobeBulb: THREE.Mesh;
}

/**
 * 10. Z-Series Dual-CRT Institutional Observation Console (Z系列雙屏監控審訊台)
 */
export function createHorrorObservationConsole(mats: SceneMaterialLibrary): HorrorConsoleRig {
  const group = new THREE.Group();
  group.name = 'HorrorObservationConsole';

  // Heavy steel institutional console desk
  const desk = new THREE.Mesh(createSmoothBevelBox(1.92, 0.88, 0.86, 0.04, 5), mats.metalPole);
  desk.castShadow = true;
  desk.receiveShadow = true;
  group.add(desk);

  // Slanted control panel with indicator buttons
  addBevelBox(group, 1.78, 0.18, 0.42, mats.ductMetal, 0, 0.94, 0.14, 0.025, 4, 0.28, 0, 0);
  for (let i = -3; i <= 3; i++) {
    addBox(
      group,
      0.08,
      0.04,
      0.08,
      i % 2 === 0 ? mats.neonOrange : mats.neonTeal,
      i * 0.2,
      1.01,
      0.22,
      0.28,
      0,
      0,
    );
  }

  // Twin bulky CRT security monitors
  for (const mx of [-0.52, 0.52]) {
    addBevelBox(group, 0.58, 0.52, 0.48, mats.rooftopCementAlt, mx, 1.24, -0.14, 0.04, 4);
    addBox(group, 0.46, 0.36, 0.04, mats.kioskGlow, mx, 1.24, 0.11);
  }

  // Center reel-to-reel institutional tape recorder
  addBevelBox(group, 0.38, 0.44, 0.24, mats.ductMetal, 0, 1.18, -0.16, 0.025, 4);
  const makeReel = (rx: number): THREE.Group => {
    const r = new THREE.Group();
    r.position.set(rx, 1.26, -0.02);
    addCyl(r, 0.085, 0.085, 0.03, mats.metalPole, 0, 0, 0, 32, Math.PI / 2, 0, 0);
    addBox(r, 0.15, 0.025, 0.036, mats.ceramicCream, 0, 0, 0);
    group.add(r);
    return r;
  };
  const leftReel = makeReel(-0.095);
  const rightReel = makeReel(0.095);

  // Top amber warning strobe dome
  addCyl(group, 0.06, 0.08, 0.08, mats.metalPole, 0.78, 1.54, -0.18, 28);
  const strobeBulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 28, 20), mats.fireRed);
  strobeBulb.position.set(0.78, 1.62, -0.18);
  group.add(strobeBulb);

  return { group, leftReel, rightReel, strobeBulb };
}
