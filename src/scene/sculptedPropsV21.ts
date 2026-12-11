import * as THREE from 'three';
import { addContactShadow, tagMesh } from './geometryBuilders';
import { createSmoothBevelBox } from './highPolyModels';
import { SceneMaterialLibrary } from './materials';

/**
 * 3D Neon Street v2.1 — Sculpted Procedural Hero Prop Library.
 * 10 high-craft, grounded (y = 0) composite 3D models designed to elevate silhouette richness
 * across both Neon City outdoor districts and Abandoned Facility (Z30-Z43) interiors.
 * All meshes are tagged for clay/wireframe/lightmap/quality breakdown modes.
 */

function makeTagged(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  opts: { isEmissive?: boolean; castShadow?: boolean; receiveShadow?: boolean } = {},
): THREE.Mesh {
  const mesh = tagMesh(new THREE.Mesh(geo, mat), { isEmissive: opts.isEmissive ?? false });
  mesh.castShadow = opts.castShadow ?? true;
  mesh.receiveShadow = opts.receiveShadow ?? true;
  return mesh;
}

/**
 * 3.1 Articulated Traffic Signal Gantry with 3-aspect hooded lenses, crosswalk box & controller cabinet.
 * Returns lens mesh handles so `trafficSignalAct` can animate synchronized phases.
 */
export interface TrafficSignalRig {
  group: THREE.Group;
  redLens: THREE.Mesh;
  amberLens: THREE.Mesh;
  greenLens: THREE.Mesh;
  walkIndicator: THREE.Mesh;
}

export function createTrafficSignalGantry(
  mats: SceneMaterialLibrary,
  armLength = 2.8,
): TrafficSignalRig {
  const group = new THREE.Group();
  group.name = 'v21_traffic_signal_gantry';

  // Concrete anchor plinth + bolted base flange
  const plinth = makeTagged(createSmoothBevelBox(0.54, 0.24, 0.54, 0.03, 4), mats.concreteLight);
  group.add(plinth);

  // Tapered main steel mast
  const mastH = 5.4;
  const mast = makeTagged(new THREE.CylinderGeometry(0.085, 0.125, mastH, 28), mats.metalPole);
  mast.position.y = 0.22 + mastH * 0.5;
  group.add(mast);

  // Side electrical signal controller cabinet
  const cabinet = makeTagged(createSmoothBevelBox(0.42, 0.78, 0.3, 0.025, 4), mats.ductMetal);
  cabinet.position.set(0.28, 0.92, 0);
  const statusLed = makeTagged(new THREE.SphereGeometry(0.024, 20, 14), mats.neonTeal, {
    isEmissive: true,
    castShadow: false,
  });
  statusLed.position.set(0.49, 1.56, 0.08);
  group.add(cabinet, statusLed);

  // Pedestrian crossing countdown box on lower mast
  const pedBox = makeTagged(createSmoothBevelBox(0.28, 0.42, 0.2, 0.02, 4), mats.wallDarkC);
  pedBox.position.set(0, 2.55, 0.16);
  const walkIndicator = makeTagged(
    new THREE.BoxGeometry(0.16, 0.24, 0.04),
    mats.neonCyan.clone(),
    { isEmissive: true, castShadow: false },
  );
  walkIndicator.position.set(0, 2.75, 0.26);
  group.add(pedBox, walkIndicator);

  // Cantilevered horizontal signal arm + gusset collar
  const arm = makeTagged(new THREE.CylinderGeometry(0.055, 0.075, armLength, 24), mats.metalPole);
  arm.rotation.z = Math.PI / 2;
  arm.position.set(-armLength * 0.5, mastH - 0.18, 0);
  const collar = makeTagged(new THREE.TorusGeometry(0.11, 0.025, 14, 32), mats.ductMetal);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, mastH - 0.18, 0);
  group.add(arm, collar);

  // 3-aspect horizontal hooded signal head mounted along cantilever arm
  const headX = -armLength * 0.68;
  const headY = mastH - 0.46;
  const housing = makeTagged(createSmoothBevelBox(1.12, 0.42, 0.34, 0.03, 4), mats.wallDarkA);
  housing.position.set(headX, headY - 0.21, 0);
  group.add(housing);

  const lensGeo = new THREE.SphereGeometry(0.105, 28, 20);
  const visorGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.18, 28, 1, true, -Math.PI * 0.55, Math.PI * 1.1);
  visorGeo.rotateX(Math.PI / 2);

  const makeLens = (lx: number, baseMat: THREE.MeshStandardMaterial) => {
    const mat = baseMat.clone();
    const lens = makeTagged(lensGeo.clone(), mat, { isEmissive: true, castShadow: false });
    lens.scale.set(1, 1, 0.45);
    lens.position.set(headX + lx, headY, 0.17);
    const visor = makeTagged(visorGeo.clone(), mats.metalPole, { castShadow: false });
    visor.position.set(headX + lx, headY + 0.02, 0.22);
    group.add(lens, visor);
    return lens;
  };

  const redLens = makeLens(-0.32, mats.taillightRed);
  const amberLens = makeLens(0.0, mats.neonOrange);
  const greenLens = makeLens(0.32, mats.neonTeal);
  lensGeo.dispose();
  visorGeo.dispose();

  addContactShadow(group, mats, 0.9, 0.9, 0.015);
  return { group, redLens, amberLens, greenLens, walkIndicator };
}

/**
 * 3.2 Sculpted Night Ramen / Takoyaki Street Cart with timber frame, spoked wheels,
 * curved noren curtain panels, steaming cauldron, paper lantern bar & counter stools.
 */
export function createSculptedRamenCart(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v21_ramen_cart';

  // Lower timber chassis + recessed serving counter
  const chassis = makeTagged(createSmoothBevelBox(2.05, 0.88, 1.02, 0.035, 4), mats.woodBrown);
  chassis.position.set(0, 0.24, 0);
  const counterTop = makeTagged(createSmoothBevelBox(2.24, 0.08, 1.24, 0.02, 4), mats.benchWood);
  counterTop.position.set(0, 1.12, 0.08);
  group.add(chassis, counterTop);

  // Two large spoked wooden cart wheels on left & right axles
  const wheelGeo = new THREE.TorusGeometry(0.34, 0.038, 16, 36);
  const spokeGeo = new THREE.BoxGeometry(0.025, 0.64, 0.025);
  for (const wx of [-0.74, 0.74]) {
    const wGrp = new THREE.Group();
    wGrp.position.set(wx, 0.36, 0.56);
    wGrp.add(makeTagged(wheelGeo.clone(), mats.tireDark));
    for (let s = 0; s < 4; s++) {
      const sp = makeTagged(spokeGeo.clone(), mats.benchWood);
      sp.rotation.z = (s * Math.PI) / 4;
      wGrp.add(sp);
    }
    group.add(wGrp);
  }
  wheelGeo.dispose();
  spokeGeo.dispose();

  // Four vertical corner timber posts + pitched roof canopy
  for (const px of [-0.94, 0.94]) {
    for (const pz of [-0.44, 0.44]) {
      const post = makeTagged(new THREE.CylinderGeometry(0.036, 0.04, 1.32, 20), mats.woodBrown);
      post.position.set(px, 1.78, pz);
      group.add(post);
    }
  }
  const roof = makeTagged(createSmoothBevelBox(2.38, 0.16, 1.36, 0.04, 4), mats.awningRedBrown);
  roof.position.set(0, 2.38, 0.04);
  group.add(roof);

  // 4 hanging fabric noren curtain panels along the front eave
  for (let i = 0; i < 4; i++) {
    const nx = -0.78 + i * 0.52;
    const noren = makeTagged(createSmoothBevelBox(0.44, 0.42, 0.03, 0.01, 4), mats.awningMagenta);
    noren.position.set(nx, 1.94, 0.62);
    group.add(noren);
  }

  // Steaming stainless broth cauldron + warm under-canopy lightbar + 2 glowing red/amber paper lanterns
  const pot = makeTagged(new THREE.CylinderGeometry(0.24, 0.21, 0.26, 32), mats.ductMetal);
  pot.position.set(-0.42, 1.32, -0.08);
  const broth = makeTagged(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 32), mats.windowWarm, {
    isEmissive: true,
    castShadow: false,
  });
  broth.position.set(-0.42, 1.44, -0.08);
  const warmBar = makeTagged(new THREE.BoxGeometry(1.72, 0.05, 0.06), mats.kioskGlow, {
    isEmissive: true,
    castShadow: false,
  });
  warmBar.position.set(0, 2.32, 0.24);
  group.add(pot, broth, warmBar);

  for (const lx of [-1.06, 1.06]) {
    const lantern = makeTagged(new THREE.SphereGeometry(0.14, 28, 20), mats.neonOrange, {
      isEmissive: true,
      castShadow: false,
    });
    lantern.scale.set(0.88, 1.25, 0.88);
    lantern.position.set(lx, 2.02, 0.64);
    group.add(lantern);
  }

  // 2 foldable counter stools in front of the cart
  for (const sx of [-0.52, 0.52]) {
    const seat = makeTagged(new THREE.CylinderGeometry(0.17, 0.17, 0.045, 24), mats.benchWood);
    seat.position.set(sx, 0.56, 1.02);
    const leg = makeTagged(new THREE.CylinderGeometry(0.03, 0.04, 0.54, 20), mats.metalPole);
    leg.position.set(sx, 0.27, 1.02);
    group.add(seat, leg);
  }

  addContactShadow(group, mats, 2.5, 1.8, 0.015);
  return group;
}

/**
 * 3.3 Sculpted Utility Transformer Pole with lathe porcelain insulators, twin crossarms & oil drum.
 */
export function createUtilityTransformerPole(
  mats: SceneMaterialLibrary,
  height = 7.4,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v21_utility_transformer_pole';

  const pole = makeTagged(new THREE.CylinderGeometry(0.1, 0.15, height, 28), mats.concreteLight);
  pole.position.y = height * 0.5;
  group.add(pole);

  // High-visibility black/yellow hazard collar near base
  const hazardBand = makeTagged(new THREE.CylinderGeometry(0.148, 0.152, 0.52, 28), mats.safetyYellow);
  hazardBand.position.y = 1.25;
  group.add(hazardBand);

  // Cylindrical oil transformer drum strapped to upper shaft
  const drum = makeTagged(new THREE.CylinderGeometry(0.32, 0.32, 0.92, 32), mats.wallDarkC);
  drum.position.set(0.36, height - 1.75, 0);
  const drumCap = makeTagged(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 32), mats.ductMetal);
  drumCap.position.set(0.36, height - 1.28, 0);
  group.add(drum, drumCap);

  // Twin steel crossarms + lathe-turned ceramic insulators
  const insPts = [
    new THREE.Vector2(0.025, 0),
    new THREE.Vector2(0.055, 0.03),
    new THREE.Vector2(0.03, 0.06),
    new THREE.Vector2(0.052, 0.095),
    new THREE.Vector2(0.022, 0.14),
  ];
  const insGeo = new THREE.LatheGeometry(insPts, 28);

  for (const cy of [height - 0.55, height - 1.1]) {
    const crossarm = makeTagged(createSmoothBevelBox(2.1, 0.1, 0.1, 0.015, 4), mats.metalPole);
    crossarm.position.set(0, cy, 0);
    group.add(crossarm);

    for (const ix of [-0.88, -0.44, 0.44, 0.88]) {
      const ins = makeTagged(insGeo.clone(), mats.ceramicCream, { castShadow: false });
      ins.position.set(ix, cy + 0.09, 0);
      group.add(ins);
    }
  }
  insGeo.dispose();

  addContactShadow(group, mats, 0.85, 0.85, 0.015);
  return group;
}

/**
 * 3.4 Neon Holographic Wayfinder Totem with monolithic aluminum chassis & illuminated city-map pane.
 */
export function createNeonWayfinderTotem(
  mats: SceneMaterialLibrary,
  accentMat?: THREE.MeshStandardMaterial,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v21_neon_wayfinder_totem';
  const glow = accentMat ?? mats.neonCyan;

  const plinth = makeTagged(createSmoothBevelBox(0.98, 0.18, 0.44, 0.03, 4), mats.metalPole);
  const body = makeTagged(createSmoothBevelBox(0.84, 2.28, 0.26, 0.04, 4), mats.wallDarkA);
  body.position.y = 0.16;
  group.add(plinth, body);

  // Glowing header crown & vertical edge strips
  const crown = makeTagged(createSmoothBevelBox(0.86, 0.12, 0.28, 0.02, 4), glow, {
    isEmissive: true,
    castShadow: false,
  });
  crown.position.y = 2.42;
  group.add(crown);

  for (const sx of [-0.43, 0.43]) {
    const strip = makeTagged(new THREE.BoxGeometry(0.03, 1.95, 0.05), glow, {
      isEmissive: true,
      castShadow: false,
    });
    strip.position.set(sx, 1.32, 0);
    group.add(strip);
  }

  // Dual-sided illuminated map display panes
  for (const sz of [-0.135, 0.135]) {
    const screen = makeTagged(new THREE.BoxGeometry(0.66, 1.32, 0.025), mats.windowCyan, {
      isEmissive: true,
      castShadow: false,
    });
    screen.position.set(0, 1.46, sz);
    group.add(screen);
  }

  addContactShadow(group, mats, 1.25, 0.72, 0.015);
  return group;
}

/**
 * 3.5 Classic Cyberpunk Payphone Booth with ribbed frame, illuminated roof lightbox & handset unit.
 */
export function createClassicPayphoneBooth(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v21_classic_payphone_booth';

  const base = makeTagged(createSmoothBevelBox(1.04, 0.1, 1.04, 0.02, 4), mats.metalPole);
  group.add(base);

  // 4 corner vertical ribs
  for (const px of [-0.46, 0.46]) {
    for (const pz of [-0.46, 0.46]) {
      const post = makeTagged(createSmoothBevelBox(0.075, 2.24, 0.075, 0.012, 4), mats.metalPole);
      post.position.set(px, 0.1, pz);
      group.add(post);
    }
  }

  // Translucent pale-blue booth side panels (3 sides, open front +Z)
  const panelL = makeTagged(new THREE.BoxGeometry(0.03, 1.96, 0.86), mats.glassPaleBlue, {
    castShadow: false,
  });
  panelL.position.set(-0.46, 1.22, 0);
  const panelR = makeTagged(new THREE.BoxGeometry(0.03, 1.96, 0.86), mats.glassPaleBlue, {
    castShadow: false,
  });
  panelR.position.set(0.46, 1.22, 0);
  const panelBack = makeTagged(createSmoothBevelBox(0.86, 1.96, 0.04, 0.008, 4), mats.wallDarkC);
  panelBack.position.set(0, 0.24, -0.46);
  group.add(panelL, panelR, panelBack);

  // Glowing roof lightbox + warm interior ceiling bulb
  const roofBox = makeTagged(createSmoothBevelBox(1.08, 0.24, 1.08, 0.03, 4), mats.neonMagenta, {
    isEmissive: true,
    castShadow: false,
  });
  roofBox.position.y = 2.34;
  const ceilingGlow = makeTagged(new THREE.BoxGeometry(0.62, 0.04, 0.62), mats.warmWhiteGlow, {
    isEmissive: true,
    castShadow: false,
  });
  ceilingGlow.position.y = 2.31;
  group.add(roofBox, ceilingGlow);

  // Interior payphone unit + shelf + handset
  const shelf = makeTagged(createSmoothBevelBox(0.76, 0.06, 0.34, 0.015, 4), mats.ductMetal);
  shelf.position.set(0, 1.02, -0.26);
  const phoneBox = makeTagged(createSmoothBevelBox(0.32, 0.48, 0.18, 0.02, 4), mats.ductMetal);
  phoneBox.position.set(0, 1.24, -0.34);
  const keypadGlow = makeTagged(new THREE.BoxGeometry(0.14, 0.14, 0.03), mats.windowCyan, {
    isEmissive: true,
    castShadow: false,
  });
  keypadGlow.position.set(0.04, 1.52, -0.24);
  group.add(shelf, phoneBox, keypadGlow);

  addContactShadow(group, mats, 1.35, 1.35, 0.015);
  return group;
}

/**
 * 3.6 Rooftop Industrial Exhaust Turbine with galvanized shroud & spinning rotor handle.
 */
export interface ExhaustTurbineRig {
  group: THREE.Group;
  rotor: THREE.Group;
}

export function createRooftopExhaustTurbine(
  mats: SceneMaterialLibrary,
  scale = 1,
): ExhaustTurbineRig {
  const group = new THREE.Group();
  group.name = 'v21_rooftop_exhaust_turbine';

  const base = makeTagged(createSmoothBevelBox(1.18, 0.46, 1.18, 0.04, 4), mats.wallDarkC);
  const shroud = makeTagged(
    new THREE.CylinderGeometry(0.48, 0.52, 0.34, 36, 1, true),
    mats.ductMetal,
  );
  shroud.position.y = 0.62;
  const ringTop = makeTagged(new THREE.TorusGeometry(0.48, 0.032, 16, 36), mats.metalPole);
  ringTop.rotation.x = Math.PI / 2;
  ringTop.position.y = 0.78;
  group.add(base, shroud, ringTop);

  // Spinning 6-blade extractor fan
  const rotor = new THREE.Group();
  rotor.userData.isDynamic = true;
  rotor.position.y = 0.64;
  const hub = makeTagged(new THREE.CylinderGeometry(0.1, 0.1, 0.14, 24), mats.metalPole);
  rotor.add(hub);
  const bladeGeo = new THREE.BoxGeometry(0.36, 0.022, 0.13);
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI * 2) / 6;
    const bPivot = new THREE.Group();
    bPivot.rotation.y = ang;
    const blade = makeTagged(bladeGeo.clone(), mats.concreteLight, { castShadow: false });
    blade.position.x = 0.24;
    blade.rotation.x = 0.36;
    bPivot.add(blade);
    rotor.add(bPivot);
  }
  bladeGeo.dispose();
  group.add(rotor);

  addContactShadow(group, mats, 1.4, 1.4, 0.015);
  group.scale.setScalar(scale);
  return { group, rotor };
}

/**
 * 3.7 Retro Upright Street Arcade Cabinet with glowing marquee, slanted CRT screen & joystick deck.
 */
export function createStreetArcadeCabinet(
  mats: SceneMaterialLibrary,
  marqueeMat?: THREE.MeshStandardMaterial,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v21_street_arcade_cabinet';
  const marquee = marqueeMat ?? mats.neonMagenta;

  const lower = makeTagged(createSmoothBevelBox(0.76, 0.88, 0.72, 0.03, 4), mats.wallDarkA);
  const upper = makeTagged(createSmoothBevelBox(0.76, 0.94, 0.56, 0.03, 4), mats.wallDarkB);
  upper.position.set(0, 0.86, -0.08);
  const canopy = makeTagged(createSmoothBevelBox(0.78, 0.22, 0.72, 0.025, 4), mats.wallDarkA);
  canopy.position.set(0, 1.76, 0);
  group.add(lower, upper, canopy);

  // Glowing top marquee header
  const header = makeTagged(new THREE.BoxGeometry(0.68, 0.14, 0.04), marquee, {
    isEmissive: true,
    castShadow: false,
  });
  header.position.set(0, 1.87, 0.35);

  // Slanted glowing CRT screen
  const screen = makeTagged(new THREE.BoxGeometry(0.58, 0.46, 0.04), mats.windowCyan, {
    isEmissive: true,
    castShadow: false,
  });
  screen.position.set(0, 1.34, 0.22);
  screen.rotation.x = -0.26;

  // Control deck + joysticks + glowing coin slot
  const deck = makeTagged(createSmoothBevelBox(0.74, 0.08, 0.26, 0.02, 4), mats.metalPole);
  deck.position.set(0, 0.86, 0.26);
  for (const jx of [-0.18, 0.12]) {
    const stick = makeTagged(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 16), mats.ductMetal);
    stick.position.set(jx, 0.97, 0.3);
    const ball = makeTagged(new THREE.SphereGeometry(0.024, 20, 14), mats.fireRed);
    ball.position.set(jx, 1.02, 0.3);
    group.add(stick, ball);
  }
  const coinDoor = makeTagged(new THREE.BoxGeometry(0.18, 0.22, 0.03), mats.neonOrange, {
    isEmissive: true,
    castShadow: false,
  });
  coinDoor.position.set(0, 0.48, 0.36);

  group.add(header, screen, deck, coinDoor);
  addContactShadow(group, mats, 0.95, 0.95, 0.015);
  return group;
}

/**
 * 3.8 Harbor Heavy Twin-Horn Bollard Cluster with coiled hawser rope & glowing dock edge marker.
 */
export function createHarborBollardCluster(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v21_harbor_bollard_cluster';

  const plate = makeTagged(createSmoothBevelBox(0.92, 0.1, 0.52, 0.025, 4), mats.metalPole);
  group.add(plate);

  for (const bx of [-0.24, 0.24]) {
    const post = makeTagged(new THREE.CylinderGeometry(0.11, 0.135, 0.46, 28), mats.metalPole);
    post.position.set(bx, 0.32, 0);
    const cap = makeTagged(new THREE.CylinderGeometry(0.15, 0.12, 0.09, 28), mats.ductMetal);
    cap.position.set(bx, 0.56, 0);
    group.add(post, cap);
  }

  // Coiled hawser rope torus loops
  for (let i = 0; i < 3; i++) {
    const coil = makeTagged(new THREE.TorusGeometry(0.22 - i * 0.03, 0.036, 16, 36), mats.burlapTan);
    coil.rotation.x = Math.PI / 2;
    coil.position.set(0.68, 0.04 + i * 0.06, 0.12);
    group.add(coil);
  }

  // Low glowing amber safety edge marker
  const marker = makeTagged(createSmoothBevelBox(0.14, 0.12, 0.14, 0.018, 4), mats.neonOrange, {
    isEmissive: true,
    castShadow: false,
  });
  marker.position.set(-0.56, 0.06, 0.18);
  group.add(marker);

  addContactShadow(group, mats, 1.5, 0.85, 0.015);
  return group;
}

/**
 * 3.9 Horror Series Sculpted 19-inch CCTV & Oscilloscope Console Rack.
 */
export function createHorrorCctvConsoleRack(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v21_horror_cctv_rack';

  const frame = makeTagged(createSmoothBevelBox(0.76, 1.82, 0.58, 0.025, 4), mats.wallDarkA);
  group.add(frame);

  // Dual recessed CRT monitors with subtle phosphor teal/amber scanline glow
  for (let i = 0; i < 2; i++) {
    const my = 1.06 + i * 0.46;
    const bezel = makeTagged(createSmoothBevelBox(0.64, 0.38, 0.08, 0.02, 4), mats.metalPole);
    bezel.position.set(0, my, 0.27);
    const crt = makeTagged(
      new THREE.BoxGeometry(0.5, 0.28, 0.04),
      i === 0 ? mats.windowCyan : mats.windowWarm,
      { isEmissive: true, castShadow: false },
    );
    crt.position.set(0, my + 0.19, 0.305);
    group.add(bezel, crt);
  }

  // Patch bay dials & red recording indicator LEDs
  const patchPanel = makeTagged(createSmoothBevelBox(0.64, 0.34, 0.06, 0.015, 4), mats.ductMetal);
  patchPanel.position.set(0, 0.62, 0.27);
  group.add(patchPanel);

  for (let k = 0; k < 4; k++) {
    const led = makeTagged(
      new THREE.SphereGeometry(0.018, 16, 12),
      k === 0 ? mats.taillightRed : mats.neonTeal,
      { isEmissive: true, castShadow: false },
    );
    led.position.set(-0.2 + k * 0.13, 0.84, 0.31);
    group.add(led);
  }

  addContactShadow(group, mats, 0.92, 0.76, 0.015);
  return group;
}

/**
 * 3.10 Horror Series Sculpted Bio-Containment Specimen Cylinder with bolted flanges & glowing core.
 */
export function createHorrorBioContainmentPod(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v21_horror_bio_pod';

  const base = makeTagged(new THREE.CylinderGeometry(0.42, 0.48, 0.34, 32), mats.metalPole);
  base.position.y = 0.17;
  const cap = makeTagged(new THREE.CylinderGeometry(0.46, 0.42, 0.26, 32), mats.metalPole);
  cap.position.y = 1.72;
  group.add(base, cap);

  // 4 vertical structural tie-rods
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const rod = makeTagged(new THREE.CylinderGeometry(0.022, 0.022, 1.38, 20), mats.ductMetal);
    rod.position.set(Math.cos(ang) * 0.39, 1.0, Math.sin(ang) * 0.39);
    group.add(rod);
  }

  // Translucent outer glass cylinder
  const glass = makeTagged(new THREE.CylinderGeometry(0.32, 0.32, 1.24, 36), mats.glassPaleBlue, {
    castShadow: false,
  });
  glass.position.y = 0.98;
  group.add(glass);

  // Suspended glowing specimen core inside cylinder
  const core = makeTagged(new THREE.OctahedronGeometry(0.14, 3), mats.neonTeal, {
    isEmissive: true,
    castShadow: false,
  });
  core.scale.set(0.85, 1.55, 0.85);
  core.position.y = 0.98;
  group.add(core);

  addContactShadow(group, mats, 1.05, 1.05, 0.015);
  return group;
}
