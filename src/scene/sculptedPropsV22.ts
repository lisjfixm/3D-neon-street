import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { createSmoothBevelBox } from './highPolyModels';
import { TaggedMeshData } from './types';

function makeTagged(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  opts?: { isEmissive?: boolean; castShadow?: boolean },
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = opts?.castShadow ?? true;
  mesh.receiveShadow = true;
  const meta: TaggedMeshData = {
    originalMaterial: mat,
    isEmissive: opts?.isEmissive ?? false,
    isReflection: false,
    isOverlay: false,
  };
  mesh.userData = meta;
  return mesh;
}

/**
 * 1. Cyber Delivery Scooter (賽博電動外送機車)
 * Sculpted fairing, twin disc wheels, rear thermal delivery box, windscreen, mirrors & LEDs.
 */
export function createCyberDeliveryScooter(
  mats: SceneMaterialLibrary,
  accent: 'cyan' | 'magenta' | 'amber' = 'cyan',
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v22CyberDeliveryScooter';
  const accentMat =
    accent === 'magenta'
      ? mats.neonMagenta
      : accent === 'amber'
        ? mats.neonOrange
        : mats.neonCyan;

  // Twin wheels with brake discs & hubs
  const tireGeo = new THREE.TorusGeometry(0.24, 0.075, 22, 40);
  tireGeo.rotateY(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.08, 32);
  rimGeo.rotateZ(Math.PI / 2);

  for (const wz of [-0.56, 0.56]) {
    const tire = makeTagged(tireGeo.clone(), mats.tireDark);
    tire.position.set(0, 0.31, wz);
    const rim = makeTagged(rimGeo.clone(), mats.ductMetal);
    rim.position.set(0, 0.31, wz);
    group.add(tire, rim);
  }
  tireGeo.dispose();
  rimGeo.dispose();

  // Chassis floorboard & sculpted side panels
  const deck = makeTagged(createSmoothBevelBox(0.42, 0.12, 1.04, 0.025, 4), mats.metalPole);
  deck.position.set(0, 0.34, 0);
  const rearBody = makeTagged(createSmoothBevelBox(0.46, 0.36, 0.72, 0.04, 4), mats.neonTeal);
  rearBody.position.set(0, 0.56, -0.34);
  const seat = makeTagged(createSmoothBevelBox(0.36, 0.12, 0.56, 0.03, 4), mats.tireDark);
  seat.position.set(0, 0.78, -0.18);
  group.add(deck, rearBody, seat);

  // Front fairing, stem, handlebar & windscreen
  const frontShield = makeTagged(createSmoothBevelBox(0.42, 0.64, 0.24, 0.04, 4), mats.neonTeal);
  frontShield.position.set(0, 0.72, 0.46);
  frontShield.rotation.x = -0.22;
  const handlebar = makeTagged(new THREE.CylinderGeometry(0.022, 0.022, 0.64, 24), mats.ductMetal);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 1.06, 0.38);
  const windscreen = makeTagged(
    createSmoothBevelBox(0.38, 0.3, 0.03, 0.008, 4),
    mats.windowWarm ?? mats.concreteLight,
  );
  windscreen.position.set(0, 1.18, 0.44);
  windscreen.rotation.x = -0.3;
  group.add(frontShield, handlebar, windscreen);

  // Headlight, tail light & side neon trim
  const headlight = makeTagged(createSmoothBevelBox(0.24, 0.09, 0.06, 0.015, 4), mats.neonYellow, {
    isEmissive: true,
  });
  headlight.position.set(0, 0.88, 0.58);
  const tailLight = makeTagged(
    createSmoothBevelBox(0.26, 0.06, 0.04, 0.008, 4).translate(0, -0.03, 0),
    mats.neonMagenta,
    {
      isEmissive: true,
    },
  );
  tailLight.position.set(0, 0.68, -0.71);
  group.add(headlight, tailLight);

  // Rear insulated delivery cargo box with glowing logo stripe
  const cargoBox = makeTagged(createSmoothBevelBox(0.48, 0.46, 0.48, 0.03, 4), mats.concreteLight);
  cargoBox.position.set(0, 1.02, -0.58);
  const cargoStripe = makeTagged(
    createSmoothBevelBox(0.5, 0.06, 0.5, 0.008, 4).translate(0, -0.03, 0),
    accentMat,
    {
      isEmissive: true,
    },
  );
  cargoStripe.position.set(0, 1.04, -0.58);
  group.add(cargoBox, cargoStripe);

  // Side kickstand
  const stand = makeTagged(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 20), mats.metalPole);
  stand.position.set(-0.22, 0.16, -0.1);
  stand.rotation.z = 0.42;
  group.add(stand);

  return group;
}

/**
 * 2. Izakaya Lantern Arch (居酒屋木構暖簾門廊)
 * Twin timber posts, double crossbeams, diagonal knee braces, 3 hanging glowing lanterns & noren curtains.
 */
export function createIzakayaLanternArch(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v22IzakayaLanternArch';

  // Stone base plinths & timber posts
  for (const sx of [-1.25, 1.25]) {
    const plinth = makeTagged(createSmoothBevelBox(0.32, 0.24, 0.32, 0.025, 4), mats.concreteLight);
    plinth.position.set(sx, 0.12, 0);
    const post = makeTagged(new THREE.CylinderGeometry(0.085, 0.095, 2.85, 28), mats.woodBrown);
    post.position.set(sx, 1.62, 0);
    const brace = makeTagged(
      createSmoothBevelBox(0.07, 0.56, 0.07, 0.01, 4).translate(0, -0.28, 0),
      mats.woodBrown,
    );
    brace.position.set(sx > 0 ? sx - 0.18 : sx + 0.18, 2.52, 0);
    brace.rotation.z = sx > 0 ? -0.7 : 0.7;
    group.add(plinth, post, brace);
  }

  // Top curved lintel beam & lower tie beam
  const topBeam = makeTagged(createSmoothBevelBox(3.15, 0.18, 0.22, 0.03, 4), mats.woodBrown);
  topBeam.position.set(0, 3.04, 0);
  const lowerBeam = makeTagged(createSmoothBevelBox(2.65, 0.12, 0.14, 0.02, 4), mats.woodBrown);
  lowerBeam.position.set(0, 2.58, 0);
  const signboard = makeTagged(createSmoothBevelBox(0.92, 0.34, 0.08, 0.018, 4), mats.neonOrange, {
    isEmissive: true,
  });
  signboard.position.set(0, 2.82, 0.04);
  group.add(topBeam, lowerBeam, signboard);

  // 4 Noren cloth curtain flaps
  for (let i = 0; i < 4; i++) {
    const nx = -0.78 + i * 0.52;
    const flap = makeTagged(createSmoothBevelBox(0.44, 0.56, 0.025, 0.008, 4), mats.carBodyNavy);
    flap.position.set(nx, 2.26, 0.04);
    group.add(flap);
  }

  // 3 Hanging glowing red/amber paper lanterns
  const lanternGeo = new THREE.SphereGeometry(0.14, 32, 24);
  lanternGeo.scale(0.88, 1.35, 0.88);
  for (const lx of [-0.92, 0, 0.92]) {
    const cord = makeTagged(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 16), mats.metalPole);
    cord.position.set(lx, 2.42, 0.18);
    const body = makeTagged(lanternGeo.clone(), mats.neonOrange, { isEmissive: true });
    body.position.set(lx, 2.18, 0.18);
    const capTop = makeTagged(new THREE.CylinderGeometry(0.065, 0.08, 0.04, 28), mats.metalPole);
    capTop.position.set(lx, 2.34, 0.18);
    const capBot = makeTagged(new THREE.CylinderGeometry(0.08, 0.065, 0.04, 28), mats.metalPole);
    capBot.position.set(lx, 2.02, 0.18);
    group.add(cord, body, capTop, capBot);
  }
  lanternGeo.dispose();

  return group;
}

/**
 * 3. Monorail Signal Pylon (高架單軌導引光柱)
 * Lattice steel mast, illuminated altitude ticks, dual signal heads, antenna mast & aviation beacon.
 */
export function createMonorailSignalPylon(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v22MonorailSignalPylon';

  const base = makeTagged(createSmoothBevelBox(0.76, 0.36, 0.76, 0.03, 4), mats.concreteLight);
  base.position.set(0, 0.18, 0);
  group.add(base);

  // Twin vertical truss rails + cross rungs
  for (const sx of [-0.18, 0.18]) {
    const rail = makeTagged(new THREE.CylinderGeometry(0.045, 0.055, 5.2, 24), mats.metalPole);
    rail.position.set(sx, 2.85, 0);
    group.add(rail);
  }
  for (let i = 0; i < 6; i++) {
    const y = 0.8 + i * 0.78;
    const rung = makeTagged(
      createSmoothBevelBox(0.42, 0.045, 0.06, 0.008, 4).translate(0, -0.0225, 0),
      mats.ductMetal,
    );
    rung.position.set(0, y, 0);
    group.add(rung);
    if (i >= 1 && i <= 4) {
      const tick = makeTagged(
        createSmoothBevelBox(0.28, 0.045, 0.09, 0.008, 4).translate(0, -0.0225, 0),
        mats.neonCyan,
        {
          isEmissive: true,
        },
      );
      tick.position.set(0, y + 0.32, 0);
      group.add(tick);
    }
  }

  // Upper signal visor housing & aviation red beacon
  const visor = makeTagged(createSmoothBevelBox(0.68, 0.86, 0.34, 0.03, 4), mats.metalPole);
  visor.position.set(0, 4.65, 0.16);
  const lensTop = makeTagged(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 32), mats.neonCyan, {
    isEmissive: true,
  });
  lensTop.rotation.x = Math.PI / 2;
  lensTop.position.set(0, 4.86, 0.33);
  const lensBot = makeTagged(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 32), mats.neonOrange, {
    isEmissive: true,
  });
  lensBot.rotation.x = Math.PI / 2;
  lensBot.position.set(0, 4.46, 0.33);
  const spire = makeTagged(new THREE.CylinderGeometry(0.018, 0.03, 0.9, 24), mats.ductMetal);
  spire.position.set(0, 5.85, 0);
  const beacon = makeTagged(new THREE.SphereGeometry(0.075, 28, 20), mats.neonMagenta, {
    isEmissive: true,
  });
  beacon.position.set(0, 6.32, 0);

  group.add(visor, lensTop, lensBot, spire, beacon);
  return group;
}

/**
 * 4. Holographic Billboard Tower (全息立體霓虹廣告塔)
 * Returns group + rotating holoRing & floating core for micro-life animation.
 */
export function createHoloBillboardTower(
  mats: SceneMaterialLibrary,
  accent: 'cyan' | 'magenta' | 'amber' = 'cyan',
): { group: THREE.Group; holoRing: THREE.Object3D; holoCore: THREE.Object3D } {
  const group = new THREE.Group();
  group.name = 'v22HoloBillboardTower';
  const accentMat =
    accent === 'magenta'
      ? mats.neonMagenta
      : accent === 'amber'
        ? mats.neonOrange
        : mats.neonCyan;

  const pedestal = makeTagged(new THREE.CylinderGeometry(0.65, 0.82, 0.42, 32), mats.metalPole);
  pedestal.position.set(0, 0.21, 0);
  const projectorRim = makeTagged(new THREE.TorusGeometry(0.56, 0.04, 20, 44), accentMat, {
    isEmissive: true,
  });
  projectorRim.rotation.x = Math.PI / 2;
  projectorRim.position.set(0, 0.44, 0);
  group.add(pedestal, projectorRim);

  // 4 corner structural struts
  for (const sx of [-0.46, 0.46]) {
    for (const sz of [-0.46, 0.46]) {
      const strut = makeTagged(new THREE.CylinderGeometry(0.028, 0.036, 2.2, 24), mats.ductMetal);
      strut.position.set(sx, 1.5, sz);
      group.add(strut);
    }
  }

  const crown = makeTagged(createSmoothBevelBox(1.12, 0.16, 1.12, 0.025, 4), mats.metalPole);
  crown.position.set(0, 2.66, 0);
  group.add(crown);

  // Floating animated hologram ring + octahedron prism core
  const holoRing = new THREE.Group();
  holoRing.position.set(0, 1.65, 0);
  const ringOuter = makeTagged(new THREE.TorusGeometry(0.54, 0.025, 20, 56), accentMat, {
    isEmissive: true,
    castShadow: false,
  });
  const ringInner = makeTagged(new THREE.TorusGeometry(0.36, 0.018, 20, 48), mats.neonYellow, {
    isEmissive: true,
    castShadow: false,
  });
  ringInner.rotation.x = Math.PI / 3;
  holoRing.add(ringOuter, ringInner);
  group.add(holoRing);

  const holoCore = makeTagged(new THREE.OctahedronGeometry(0.24, 0), accentMat, {
    isEmissive: true,
    castShadow: false,
  });
  holoCore.position.set(0, 1.65, 0);
  group.add(holoCore);

  return { group, holoRing, holoCore };
}

/**
 * 5. Subway Entrance Canopy (地鐵地下道玻璃雨棚入口)
 * Curved stainless ribs, glass canopy roof, illuminated station header box, twin handrails & stairwell block.
 */
export function createSubwayEntranceCanopy(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v22SubwayEntranceCanopy';

  // Concrete stairwell surround walls
  for (const sx of [-1.25, 1.25]) {
    const wall = makeTagged(createSmoothBevelBox(0.22, 0.92, 3.2, 0.025, 4), mats.concreteLight);
    wall.position.set(sx, 0.46, 0);
    const handrail = makeTagged(new THREE.CylinderGeometry(0.024, 0.024, 3.1, 24), mats.ductMetal);
    handrail.rotation.x = Math.PI / 2;
    handrail.position.set(sx, 1.04, 0);
    group.add(wall, handrail);
  }

  // Descending stair treads inside the entrance
  for (let i = 0; i < 4; i++) {
    const step = makeTagged(
      createSmoothBevelBox(2.26, 0.14, 0.45, 0.018, 4).translate(0, -0.07, 0),
      mats.concreteLight,
    );
    step.position.set(0, 0.07 - i * 0.08, 0.9 - i * 0.45);
    group.add(step);
  }

  // 4 Curved stainless arch ribs + tilted roof panel
  for (let i = 0; i < 4; i++) {
    const rz = -1.35 + i * 0.9;
    const rib = makeTagged(
      new THREE.TorusGeometry(1.26, 0.045, 20, 40, Math.PI),
      mats.ductMetal,
    );
    rib.position.set(0, 1.55, rz);
    group.add(rib);
  }
  const roof = makeTagged(createSmoothBevelBox(2.64, 0.08, 3.24, 0.02, 4), mats.metalPole);
  roof.position.set(0, 2.82, 0);
  group.add(roof);

  // Illuminated subway sign lightbox above entrance
  const signBox = makeTagged(createSmoothBevelBox(2.35, 0.36, 0.24, 0.025, 4), mats.metalPole);
  signBox.position.set(0, 2.52, 1.54);
  const signGlow = makeTagged(
    createSmoothBevelBox(2.14, 0.22, 0.05, 0.008, 4).translate(0, -0.11, 0),
    mats.neonCyan,
    {
      isEmissive: true,
    },
  );
  signGlow.position.set(0, 2.52, 1.66);
  group.add(signBox, signGlow);

  return group;
}

/**
 * 6. Harbor Navigation Buoy (港灣浮標警示燈塔)
 * Returns group + lanternMesh for maritime wave bobbing and rhythmic beacon flash.
 */
export function createHarborNavigationBuoy(
  mats: SceneMaterialLibrary,
): { group: THREE.Group; lanternMesh: THREE.Mesh } {
  const group = new THREE.Group();
  group.name = 'v22HarborNavigationBuoy';

  const floatBody = makeTagged(new THREE.CylinderGeometry(0.68, 0.54, 0.62, 32), mats.fireRed);
  floatBody.position.set(0, 0.22, 0);
  const bumperRing = makeTagged(new THREE.TorusGeometry(0.72, 0.08, 20, 40), mats.tireDark);
  bumperRing.rotation.x = Math.PI / 2;
  bumperRing.position.set(0, 0.28, 0);
  group.add(floatBody, bumperRing);

  // 4-legged lattice tower
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const leg = makeTagged(new THREE.CylinderGeometry(0.026, 0.036, 1.48, 24), mats.fireRed);
    leg.position.set(Math.cos(a) * 0.28, 1.18, Math.sin(a) * 0.28);
    leg.rotation.z = Math.cos(a) * 0.16;
    leg.rotation.x = -Math.sin(a) * 0.16;
    group.add(leg);
  }

  const gallery = makeTagged(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 32), mats.ductMetal);
  gallery.position.set(0, 1.88, 0);
  const lanternMesh = makeTagged(new THREE.CylinderGeometry(0.14, 0.14, 0.26, 32), mats.neonOrange, {
    isEmissive: true,
    castShadow: false,
  });
  lanternMesh.position.set(0, 2.06, 0);
  const topCap = makeTagged(new THREE.ConeGeometry(0.2, 0.18, 32), mats.metalPole);
  topCap.position.set(0, 2.28, 0);
  group.add(gallery, lanternMesh, topCap);

  return { group, lanternMesh };
}

/**
 * 7. Street Kiosk Stand (深夜報刊花藝亭)
 * Striped awning, tiered display shelves, glowing warm interior counter & flower buckets.
 */
export function createStreetKioskStand(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v22StreetKioskStand';

  const body = makeTagged(createSmoothBevelBox(2.1, 1.05, 1.18, 0.03, 4), mats.woodBrown);
  body.position.set(0, 0.525, 0);
  const counter = makeTagged(createSmoothBevelBox(2.26, 0.09, 1.32, 0.02, 4), mats.concreteLight);
  counter.position.set(0, 1.08, 0.04);
  group.add(body, counter);

  // Corner posts & pitched awning
  for (const sx of [-0.98, 0.98]) {
    for (const sz of [-0.52, 0.52]) {
      const post = makeTagged(new THREE.CylinderGeometry(0.032, 0.032, 1.32, 24), mats.metalPole);
      post.position.set(sx, 1.72, sz);
      group.add(post);
    }
  }
  const awning = makeTagged(createSmoothBevelBox(2.44, 0.14, 1.62, 0.03, 4), mats.fireRed);
  awning.position.set(0, 2.42, 0.12);
  awning.rotation.x = 0.16;
  const interiorLight = makeTagged(
    createSmoothBevelBox(1.72, 0.06, 0.14, 0.008, 4).translate(0, -0.03, 0),
    mats.neonYellow,
    {
      isEmissive: true,
    },
  );
  interiorLight.position.set(0, 2.24, 0.08);
  group.add(awning, interiorLight);

  // Magazine rack & 3 front flower buckets
  for (let i = 0; i < 3; i++) {
    const bx = -0.68 + i * 0.68;
    const bucket = makeTagged(new THREE.CylinderGeometry(0.14, 0.1, 0.34, 28), mats.ductMetal);
    bucket.position.set(bx, 0.17, 0.78);
    const bloom = makeTagged(
      new THREE.DodecahedronGeometry(0.15, 1),
      i === 1 ? mats.neonMagenta : mats.plantLeafGreen,
      { isEmissive: i === 1 },
    );
    bloom.position.set(bx, 0.42, 0.78);
    group.add(bucket, bloom);
  }

  return group;
}

/**
 * 8. Rooftop Satellite Dish (天台拋物面通訊碟型天線)
 * Returns group + azimuthPivot for smooth radar/telemetry scanning rotation.
 */
export function createRooftopSatelliteDish(
  mats: SceneMaterialLibrary,
): { group: THREE.Group; azimuthPivot: THREE.Group } {
  const group = new THREE.Group();
  group.name = 'v22RooftopSatelliteDish';

  const base = makeTagged(new THREE.CylinderGeometry(0.42, 0.54, 0.28, 32), mats.concreteLight);
  base.position.set(0, 0.14, 0);
  const mast = makeTagged(new THREE.CylinderGeometry(0.12, 0.16, 0.78, 28), mats.metalPole);
  mast.position.set(0, 0.65, 0);
  group.add(base, mast);

  const azimuthPivot = new THREE.Group();
  azimuthPivot.position.set(0, 1.08, 0);
  group.add(azimuthPivot);

  // Parabolic dish via LatheGeometry (refined parabolic profile)
  const dishPts = [
    new THREE.Vector2(0.02, 0.0),
    new THREE.Vector2(0.15, 0.012),
    new THREE.Vector2(0.28, 0.042),
    new THREE.Vector2(0.42, 0.092),
    new THREE.Vector2(0.54, 0.155),
    new THREE.Vector2(0.66, 0.242),
    new THREE.Vector2(0.76, 0.34),
    new THREE.Vector2(0.79, 0.36),
    new THREE.Vector2(0.755, 0.372),
    new THREE.Vector2(0.72, 0.36),
    new THREE.Vector2(0.6, 0.26),
    new THREE.Vector2(0.48, 0.18),
    new THREE.Vector2(0.26, 0.075),
    new THREE.Vector2(0.02, 0.04),
  ];
  const dish = makeTagged(new THREE.LatheGeometry(dishPts, 40), mats.concreteLight);
  dish.rotation.x = Math.PI * 0.32;
  dish.position.set(0, 0.24, 0.08);
  azimuthPivot.add(dish);

  // Feed horn & tripod struts
  const feedStem = makeTagged(new THREE.CylinderGeometry(0.022, 0.026, 0.62, 24), mats.ductMetal);
  feedStem.rotation.x = Math.PI * 0.32;
  feedStem.position.set(0, 0.42, 0.36);
  const feedTip = makeTagged(new THREE.SphereGeometry(0.065, 28, 20), mats.neonCyan, {
    isEmissive: true,
  });
  feedTip.position.set(0, 0.58, 0.58);
  azimuthPivot.add(feedStem, feedTip);

  return { group, azimuthPivot };
}

/**
 * 9. Horror Decontamination Arch (Z 系列廢棄設施消毒噴霧門框)
 * Compact institutional steel arch with 6 mist nozzles, hazard stripe, and emergency stop box.
 */
export function createHorrorDecontaminationArch(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v22HorrorDecontaminationArch';

  for (const sx of [-0.62, 0.62]) {
    const pillar = makeTagged(createSmoothBevelBox(0.14, 2.15, 0.28, 0.015, 4), mats.metalPole);
    pillar.position.set(sx, 1.075, 0);
    const stripe = makeTagged(
      createSmoothBevelBox(0.15, 0.22, 0.29, 0.012, 4).translate(0, -0.11, 0),
      mats.neonOrange,
      {
        isEmissive: true,
      },
    );
    stripe.position.set(sx, 0.55, 0);
    group.add(pillar, stripe);
  }
  const header = makeTagged(createSmoothBevelBox(1.42, 0.2, 0.32, 0.018, 4), mats.ductMetal);
  header.position.set(0, 2.18, 0);
  const statusBar = makeTagged(
    createSmoothBevelBox(0.86, 0.055, 0.04, 0.008, 4).translate(0, -0.0275, 0),
    mats.neonCyan,
    {
      isEmissive: true,
    },
  );
  statusBar.position.set(0, 2.18, 0.16);
  group.add(header, statusBar);

  // 6 Mist nozzles inside arch
  for (const ny of [0.85, 1.35, 1.85]) {
    for (const sx of [-0.52, 0.52]) {
      const nozzle = makeTagged(new THREE.CylinderGeometry(0.02, 0.032, 0.08, 24), mats.ductMetal);
      nozzle.rotation.z = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      nozzle.position.set(sx, ny, 0);
      group.add(nozzle);
    }
  }

  return group;
}

/**
 * 10. Horror Emergency Diesel Generator (Z 系列備用柴油發電機組)
 * Heavy steel housing, radiator grille slats, twin exhaust pipes, fuel tank, gauge panel & warning LED.
 */
export function createHorrorEmergencyGenerator(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v22HorrorEmergencyGenerator';

  const skid = makeTagged(createSmoothBevelBox(1.18, 0.12, 0.68, 0.018, 4), mats.metalPole);
  skid.position.set(0, 0.06, 0);
  const housing = makeTagged(createSmoothBevelBox(1.06, 0.66, 0.56, 0.025, 4), mats.ductMetal);
  housing.position.set(0, 0.45, 0);
  const fuelTank = makeTagged(new THREE.CylinderGeometry(0.14, 0.14, 0.72, 32), mats.fireRed);
  fuelTank.rotation.z = Math.PI / 2;
  fuelTank.position.set(-0.1, 0.88, -0.1);
  group.add(skid, housing, fuelTank);

  // Twin exhaust stacks
  for (const ez of [-0.14, 0.14]) {
    const pipe = makeTagged(new THREE.CylinderGeometry(0.032, 0.036, 0.48, 24), mats.metalPole);
    pipe.position.set(0.38, 1.0, ez);
    group.add(pipe);
  }

  // Control gauge panel & warning beacon
  const panel = makeTagged(createSmoothBevelBox(0.34, 0.28, 0.04, 0.008, 4), mats.metalPole);
  panel.position.set(-0.26, 0.52, 0.29);
  const gaugeGlow = makeTagged(new THREE.BoxGeometry(0.22, 0.12, 0.02), mats.neonOrange, {
    isEmissive: true,
  });
  gaugeGlow.position.set(-0.26, 0.54, 0.31);
  const alertLed = makeTagged(new THREE.SphereGeometry(0.045, 24, 18), mats.neonMagenta, {
    isEmissive: true,
  });
  alertLed.position.set(0.38, 0.84, 0.22);
  group.add(panel, gaugeGlow, alertLed);

  return group;
}
