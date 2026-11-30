import * as THREE from 'three';
import { addContactShadow, createChamferedBoxGeometry, tagMesh } from './geometryBuilders';
import { SceneMaterialLibrary } from './materials';
import { isHorrorInteriorSceneId } from './horrorSpecs';
import { SceneId } from './types';

/**
 * Compact cast-iron street fire hydrant (~0.68m tall) with side nozzles and flanged cap.
 */
export function createFireHydrant(mats: SceneMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const base = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.1, 6), mats.fireRed));
  base.position.y = 0.05;
  const barrel = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.44, 6), mats.fireRed));
  barrel.position.y = 0.32;
  barrel.castShadow = true;
  const collar = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.06, 6), mats.metalPole));
  collar.position.y = 0.54;
  const cap = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, 0.11, 6), mats.fireRed));
  cap.position.y = 0.625;
  const nozzle = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.34, 6), mats.ductMetal));
  nozzle.rotation.z = Math.PI / 2;
  nozzle.position.y = 0.4;
  g.add(base, barrel, collar, cap, nozzle);
  addContactShadow(g, mats, 0.46, 0.46, 0.012);
  return g;
}

/**
 * Stacked plastic milk / beverage delivery crates with tiny glass bottle necks peeking out (~0.62m).
 */
export function createDeliveryCrateStack(
  mats: SceneMaterialLibrary,
  accentMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const crateA = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.46, 0.28, 0.36, 0.025), accentMat));
  crateA.castShadow = true;
  const crateB = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.44, 0.27, 0.34, 0.025), mats.crateMid));
  crateB.position.set(0.02, 0.28, -0.01);
  crateB.rotation.y = 0.14;
  crateB.castShadow = true;
  g.add(crateA, crateB);

  // Tiny glass bottles nestled inside upper crate
  for (let ix = -1; ix <= 1; ix++) {
    for (let iz = -0.5; iz <= 0.5; iz += 1) {
      const bottle = tagMesh(
        new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.16, 5), mats.glassPaleBlue),
      );
      bottle.position.set(0.02 + ix * 0.11, 0.54, -0.01 + iz * 0.11);
      g.add(bottle);
    }
  }
  addContactShadow(g, mats, 0.66, 0.56, 0.012);
  return g;
}

/**
 * Hinged sidewalk A-frame chalkboard / glowing menu easel (~0.84m tall).
 */
export function createAFrameMenuBoard(
  mats: SceneMaterialLibrary,
  glowMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  for (const side of [-1, 1]) {
    const leg = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.84, 0.045), mats.woodBrown));
    leg.position.set(0, 0.41, side * 0.15);
    leg.rotation.x = side * -0.2;
    leg.castShadow = true;
    g.add(leg);

    const board = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.015), mats.slateBoard));
    board.position.set(0, 0.44, side * 0.18);
    board.rotation.x = side * -0.2;
    g.add(board);

    const header = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.018), glowMat), {
      isEmissive: true,
    });
    header.position.set(0, 0.61, side * 0.165);
    header.rotation.x = side * -0.2;
    g.add(header);
  }
  addContactShadow(g, mats, 0.72, 0.58, 0.012);
  return g;
}

/**
 * Compact urban commuter bicycle (~0.98m tall, ~1.38m long) with wheel rims, diamond frame, handlebars & mini headlamp.
 */
export function createCommuterBicycle(
  mats: SceneMaterialLibrary,
  frameMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const wheelGeo = new THREE.TorusGeometry(0.28, 0.035, 6, 12);
  const hubGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.08, 6);
  hubGeo.rotateX(Math.PI / 2);

  for (const wx of [-0.46, 0.46]) {
    const wheel = tagMesh(new THREE.Mesh(wheelGeo, mats.tireDark));
    wheel.position.set(wx, 0.3, 0);
    wheel.castShadow = true;
    const hub = tagMesh(new THREE.Mesh(hubGeo, mats.ductMetal));
    hub.position.set(wx, 0.3, 0);
    g.add(wheel, hub);
  }

  // Minimalist diamond frame
  const topTube = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.036, 0.036), frameMat));
  topTube.position.set(0.02, 0.62, 0);
  topTube.rotation.z = 0.08;
  const downTube = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.038, 0.038), frameMat));
  downTube.position.set(0.06, 0.44, 0);
  downTube.rotation.z = 0.56;
  const seatTube = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.48, 0.038), frameMat));
  seatTube.position.set(-0.16, 0.52, 0);
  seatTube.rotation.z = 0.24;
  const fork = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.58, 0.045), frameMat));
  fork.position.set(0.36, 0.58, 0);
  fork.rotation.z = 0.24;
  const rearStay = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.04), frameMat));
  rearStay.position.set(-0.32, 0.46, 0);
  rearStay.rotation.z = -0.78;
  const handlebar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.44), mats.ductMetal));
  handlebar.position.set(0.28, 0.87, 0);
  const saddle = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.045, 0.11), mats.tireDark));
  saddle.position.set(-0.22, 0.77, 0);
  const basket = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.22, 0.18, 0.26, 0.02), mats.metalPole));
  basket.position.set(0.43, 0.66, 0);
  const miniLamp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.06), mats.headlightWarm), {
    isEmissive: true,
  });
  miniLamp.position.set(0.55, 0.74, 0);

  g.add(topTube, downTube, seatTube, fork, rearStay, handlebar, saddle, basket, miniLamp);
  // Lean slightly on kickstand for lifelike realism
  g.rotation.x = 0.09;
  addContactShadow(g, mats, 1.38, 0.48, 0.012);
  return g;
}

/**
 * Small terracotta / stone potted herb & foliage planter (~0.48m tall).
 */
export function createSmallPlanterPot(
  mats: SceneMaterialLibrary,
  terracotta = true,
): THREE.Group {
  const g = new THREE.Group();
  const potMat = terracotta ? mats.awningRedBrown : mats.stoneEmbankmentDark;
  const pot = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.13, 0.26, 7), potMat));
  pot.position.y = 0.13;
  pot.castShadow = true;
  const rim = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.2, 0.05, 7), potMat));
  rim.position.y = 0.25;
  const soil = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 7), mats.soilBrown));
  soil.position.y = 0.265;
  const tuftA = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), mats.plantLeafGreen));
  tuftA.position.set(0, 0.38, 0);
  tuftA.scale.set(1.15, 0.88, 1.05);
  const tuftB = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), mats.shrubTeal));
  tuftB.position.set(0.11, 0.34, 0.07);
  g.add(pot, rim, soil, tuftA, tuftB);
  addContactShadow(g, mats, 0.44, 0.44, 0.012);
  return g;
}

/**
 * Compact galvanized electric meter / utility junction pedestal box with glowing status LED (~0.88m).
 */
export function createUtilityMeterBox(mats: SceneMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.12), mats.metalPole));
  post.position.y = 0.21;
  const box = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.42, 0.48, 0.26, 0.025), mats.ductMetal));
  box.position.y = 0.4;
  box.castShadow = true;
  const stripe = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.275), mats.safetyYellow));
  stripe.position.y = 0.56;
  const led = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.04), mats.neonTeal), {
    isEmissive: true,
  });
  led.position.set(0.12, 0.78, 0.13);
  g.add(post, box, stripe, led);
  addContactShadow(g, mats, 0.56, 0.42, 0.012);
  return g;
}

/**
 * Coin-op street newspaper / flyer vending box (~0.92m tall).
 */
export function createNewspaperStand(
  mats: SceneMaterialLibrary,
  accentMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const pedestal = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.24), mats.metalPole));
  pedestal.position.y = 0.18;
  const body = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.46, 0.56, 0.36, 0.03), accentMat));
  body.position.y = 0.36;
  body.castShadow = true;
  const windowPane = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.02), mats.glassPaleBlue));
  windowPane.position.set(0, 0.68, 0.185);
  const paperStack = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.24), mats.ceramicCream));
  paperStack.position.set(0, 0.56, 0.04);
  g.add(pedestal, body, windowPane, paperStack);
  addContactShadow(g, mats, 0.58, 0.5, 0.012);
  return g;
}

/**
 * Slim steel safety bollards with luminous collar rings (~0.72m tall).
 */
export function createSafetyBollardRow(
  mats: SceneMaterialLibrary,
  count: number,
  spacing: number,
  ringMat?: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const collarMat = ringMat ?? mats.safetyYellow;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) * 0.5) * spacing;
    const post = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.7, 7), mats.metalPole));
    post.position.set(x, 0.35, 0);
    post.castShadow = true;
    const ring = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.09, 7), collarMat), {
      isEmissive: collarMat !== mats.safetyYellow,
    });
    ring.position.set(x, 0.58, 0);
    g.add(post, ring);
  }
  return g;
}

/**
 * Compact red fire extinguisher cylinder on a small safety stand (~0.66m tall).
 */
export function createExtinguisherStation(mats: SceneMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const tray = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.32), mats.metalPole));
  tray.position.y = 0.03;
  const tank = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.48, 8), mats.fireRed));
  tank.position.y = 0.3;
  tank.castShadow = true;
  const label = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.12, 8), mats.ceramicCream));
  label.position.y = 0.34;
  const valve = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.06), mats.tireDark));
  valve.position.y = 0.58;
  const nozzle = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.24, 5), mats.tireDark));
  nozzle.position.set(0.11, 0.46, 0);
  nozzle.rotation.z = -0.3;
  g.add(tray, tank, label, valve, nozzle);
  addContactShadow(g, mats, 0.44, 0.44, 0.012);
  return g;
}

/**
 * Maritime fishing tackle box, blue bait bucket, and glass float buoy (~0.42m tall).
 */
export function createTackleAndBucketSet(mats: SceneMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const bucket = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.3, 7), mats.bucketBlue));
  bucket.position.set(-0.18, 0.15, 0.04);
  bucket.castShadow = true;
  const box = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.38, 0.22, 0.22, 0.02), mats.awningRedBrown));
  box.position.set(0.18, 0, -0.05);
  box.rotation.y = 0.35;
  box.castShadow = true;
  const buoy = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mats.lifebuoyOrange));
  buoy.position.set(0.04, 0.11, 0.24);
  g.add(bucket, box, buoy);
  addContactShadow(g, mats, 0.76, 0.6, 0.012);
  return g;
}

/**
 * Rainy-night wire umbrella holder with 3 folded colorful umbrellas (~0.66m tall).
 */
export function createUmbrellaStand(mats: SceneMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const base = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.42, 7), mats.metalPole));
  base.position.y = 0.21;
  base.castShadow = true;
  const colors = [mats.awningMagenta, mats.awningTeal, mats.safetyYellow];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.3;
    const umb = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.04, 0.62, 5), colors[i]));
    umb.position.set(Math.cos(a) * 0.06, 0.35, Math.sin(a) * 0.06);
    umb.rotation.set(Math.sin(a) * 0.16, 0, Math.cos(a) * 0.16);
    g.add(umb);
  }
  g.add(base);
  addContactShadow(g, mats, 0.42, 0.42, 0.012);
  return g;
}

/**
 * Stacked hardcover library books + miniature warm brass reading lamp (~0.38m tall).
 */
export function createBookAndLampStack(mats: SceneMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const bookMats = [mats.brickRedDark, mats.containerTeal, mats.awningOchre];
  for (let i = 0; i < 3; i++) {
    const bk = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.055, 0.19), bookMats[i]));
    bk.position.set(-0.14, 0.028 + i * 0.056, 0);
    bk.rotation.y = (i - 1) * 0.18;
    g.add(bk);
  }
  const lampBase = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.04, 7), mats.ductMetal));
  lampBase.position.set(0.18, 0.02, 0.02);
  const stem = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.24, 5), mats.ductMetal));
  stem.position.set(0.18, 0.15, 0.02);
  const shade = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.1), mats.neonYellow), {
    isEmissive: true,
  });
  shade.position.set(0.18, 0.29, 0.02);
  g.add(lampBase, stem, shade);
  return g;
}

/**
 * Gas-station squeegee wash bucket & stacked motor-oil bottle tray (~0.76m tall).
 */
export function createFuelServiceBucket(mats: SceneMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const bucket = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.28), mats.bucketBlue));
  bucket.position.set(0, 0.18, 0);
  bucket.castShadow = true;
  const pole = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.68, 5), mats.ductMetal));
  pole.position.set(0.05, 0.42, 0);
  pole.rotation.z = -0.18;
  const sponge = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.06), mats.safetyYellow));
  sponge.position.set(0.11, 0.74, 0);
  const canA = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.08), mats.fireRed));
  canA.position.set(-0.26, 0.11, 0.06);
  const canB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.08), mats.safetyYellow));
  canB.position.set(-0.26, 0.11, -0.05);
  g.add(bucket, pole, sponge, canA, canB);
  addContactShadow(g, mats, 0.68, 0.48, 0.012);
  return g;
}

/**
 * Subtle scattered flat fallen leaves or street flyers resting lightly along curbs & walkways.
 */
export function createFallenLeafCluster(
  mats: SceneMaterialLibrary,
  count = 9,
  isFlyer = false,
  seed = 17,
): THREE.Group {
  const g = new THREE.Group();
  let s = (seed * 9137 + 19) % 2147483647;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const palette = isFlyer
    ? [mats.ceramicCream, mats.awningOchre, mats.glassPaleBlue]
    : [mats.awningOchre, mats.awningRedBrown, mats.shrubTeal];
  for (let i = 0; i < count; i++) {
    const mat = palette[i % palette.length];
    const w = isFlyer ? 0.14 + rand() * 0.07 : 0.08 + rand() * 0.06;
    const d = isFlyer ? 0.18 + rand() * 0.06 : 0.06 + rand() * 0.05;
    const leaf = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w, 0.008, d), mat));
    leaf.position.set((rand() - 0.5) * 1.9, 0.012, (rand() - 0.5) * 1.9);
    leaf.rotation.y = rand() * Math.PI * 2;
    g.add(leaf);
  }
  return g;
}

/**
 * Populates subtle, non-giant, human-scale storytelling micro-details into ALL 18 scenes.
 * Every prop is placed at verified ground height without obstructing hero composition lines.
 */
export function applyUniversalMicroDetails(
  id: SceneId,
  mats: SceneMaterialLibrary,
  addProp: (obj: THREE.Object3D) => void,
  addGround: (obj: THREE.Object3D) => void,
): void {
  if (isHorrorInteriorSceneId(id)) return;
  const place = (
    obj: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    target: 'prop' | 'ground' = 'prop',
  ) => {
    obj.position.set(x, y, z);
    obj.rotation.y = rotY;
    if (target === 'ground') addGround(obj);
    else addProp(obj);
  };

  switch (id) {
    case 'street':
      place(createFireHydrant(mats), -4.55, 0.18, 8.9, 0.2);
      place(createAFrameMenuBoard(mats, mats.neonOrange), 4.65, 0.18, -1.6, -0.5);
      place(createDeliveryCrateStack(mats, mats.containerTeal), 5.65, 0.18, 2.2, 0.35);
      place(createCommuterBicycle(mats, mats.containerTeal), -4.95, 0.18, 7.6, 1.35);
      place(createFallenLeafCluster(mats, 10, true, 101), -4.1, 0.015, 6.2, 0, 'ground');
      break;

    case 'rooftop':
      place(createSmallPlanterPot(mats, true), -3.2, 0.02, 4.1, 0.3);
      place(createSmallPlanterPot(mats, false), -2.55, 0.02, 4.35, 1.1);
      place(createDeliveryCrateStack(mats, mats.awningOchre), 3.6, 0.02, 2.8, -0.4);
      place(createUtilityMeterBox(mats), -4.8, 0.02, -2.4, Math.PI / 2);
      place(createFallenLeafCluster(mats, 8, false, 202), 1.4, 0.02, 3.2, 0, 'ground');
      break;

    case 'canal':
      place(createTackleAndBucketSet(mats), 7.85, 1.66, 5.4, -0.4);
      place(createSafetyBollardRow(mats, 2, 1.15, mats.neonCyan), 7.4, 1.66, 7.6, Math.PI / 2);
      place(createDeliveryCrateStack(mats, mats.containerRust), 8.65, 1.66, -3.2, 0.25);
      place(createFallenLeafCluster(mats, 9, false, 303), 7.9, 1.665, 0.2, 0, 'ground');
      break;

    case 'station':
      place(createUmbrellaStand(mats), 2.95, 1.02, 4.6, 0.4);
      place(createExtinguisherStation(mats), 3.4, 1.02, -1.8, -0.3);
      place(createNewspaperStand(mats, mats.signBlue), 3.35, 1.02, 8.2, -Math.PI / 2);
      place(createDeliveryCrateStack(mats, mats.crateDark), 4.2, 1.02, -7.8, 0.2);
      break;

    case 'dock':
      place(createExtinguisherStation(mats), 7.85, 1.66, -4.6, 0.5);
      place(createTackleAndBucketSet(mats), 7.35, 1.66, 4.6, -0.35);
      place(createDeliveryCrateStack(mats, mats.containerRust), 8.6, 1.66, 0.8, 0.15);
      place(createUtilityMeterBox(mats), 8.45, 1.66, -8.8, -Math.PI / 2);
      break;

    case 'skybar':
      place(createSmallPlanterPot(mats, false), -4.8, 0.02, 4.4, 0.2);
      place(createSmallPlanterPot(mats, true), 4.6, 0.02, 3.8, 1.4);
      place(createDeliveryCrateStack(mats, mats.crateDark), 5.2, 0.02, -3.2, -0.3);
      place(createUmbrellaStand(mats), -4.2, 0.02, 1.2, 0.8);
      break;

    case 'garage':
      place(createExtinguisherStation(mats), -4.85, 0.0, 5.4, 0.4);
      place(createExtinguisherStation(mats), 4.85, 0.0, -5.6, -0.4);
      place(createSafetyBollardRow(mats, 3, 0.85, mats.safetyYellow), 4.8, 0.0, 8.8, 0);
      place(createUtilityMeterBox(mats), -5.4, 0.0, 0.6, Math.PI / 2);
      break;

    case 'village':
      place(createSmallPlanterPot(mats, true), 4.4, 1.26, 4.2, 0.2);
      place(createSmallPlanterPot(mats, true), 5.1, 1.26, 3.7, 1.1);
      place(createTackleAndBucketSet(mats), -1.1, 1.32, 4.8, 0.5);
      place(createDeliveryCrateStack(mats, mats.awningOchre), 7.8, 1.62, 1.4, -0.25);
      place(createFallenLeafCluster(mats, 10, false, 808), 3.6, 1.27, 5.4, 0, 'ground');
      break;

    case 'konbini':
      place(createUmbrellaStand(mats), 1.65, 0.22, -0.35, 0.2);
      place(createAFrameMenuBoard(mats, mats.neonCyan), 0.3, 0.22, 1.15, -0.55);
      place(createDeliveryCrateStack(mats, mats.containerTeal), 6.2, 0.22, 0.65, 0.12);
      place(createCommuterBicycle(mats, mats.fireRed), -2.4, 0.22, 0.4, 0.85);
      place(createFireHydrant(mats), -3.25, 0.22, 5.2, 0);
      break;

    case 'boardwalk':
      place(createTackleAndBucketSet(mats), 1.95, 2.01, 7.6, -0.6);
      place(createSmallPlanterPot(mats, false), -2.15, 2.01, 6.2, 0.4);
      place(createSmallPlanterPot(mats, true), 2.15, 2.01, -4.4, 1.2);
      place(createSafetyBollardRow(mats, 2, 1.1, mats.neonYellow), -2.15, 2.01, 1.6, Math.PI / 2);
      break;

    case 'cinema':
      place(createAFrameMenuBoard(mats, mats.neonMagenta), -3.65, 0.36, 2.35, 0.38);
      place(createUmbrellaStand(mats), 3.25, 0.36, 1.45, -0.2);
      place(createFireHydrant(mats), -7.8, 0.36, 5.2, 0);
      place(createNewspaperStand(mats, mats.fireRed), 7.4, 0.36, 4.6, -0.45);
      place(createFallenLeafCluster(mats, 10, true, 1102), -2.8, 0.37, 4.8, 0, 'ground');
      break;

    case 'gasstation':
      place(createFuelServiceBucket(mats), -2.35, 0.1, -0.95, 0.4);
      place(createFuelServiceBucket(mats), 2.85, 0.1, -1.65, -0.35);
      place(createExtinguisherStation(mats), -4.6, 0.1, -3.1, 0.2);
      place(createDeliveryCrateStack(mats, mats.signBlue), 7.4, 0.1, -5.8, -0.2);
      place(createSafetyBollardRow(mats, 2, 0.9, mats.safetyYellow), -7.6, 0.1, 3.6, 0.3);
      break;

    case 'courtyard':
      place(createCommuterBicycle(mats, mats.containerTeal), -6.4, 0.04, -2.4, 1.18);
      place(createCommuterBicycle(mats, mats.awningOchre), -6.0, 0.04, -3.6, 1.35);
      place(createSmallPlanterPot(mats, true), -2.1, 0.04, -9.2, 0.2);
      place(createSmallPlanterPot(mats, true), 3.6, 0.04, -9.2, 1.4);
      place(createAFrameMenuBoard(mats, mats.neonMagenta), -3.1, 0.04, -5.6, 0.42);
      place(createUmbrellaStand(mats), 0.95, 0.04, -9.35, 0);
      place(createFallenLeafCluster(mats, 12, false, 1303), 4.8, 0.045, 2.4, 0, 'ground');
      break;

    case 'riverside':
      place(createCommuterBicycle(mats, mats.fireRed), -2.8, 0.14, 7.6, -0.8);
      place(createTackleAndBucketSet(mats), 3.65, 0.72, -3.4, 0.3);
      place(createSmallPlanterPot(mats, true), -1.8, 0.14, 1.2, 0.5);
      place(createFallenLeafCluster(mats, 12, false, 1404), -0.6, 0.15, 5.2, 0, 'ground');
      break;

    case 'overpass':
      place(createFireHydrant(mats), -8.2, 0.02, 7.8, 0.3);
      place(createNewspaperStand(mats, mats.containerTeal), -6.8, 0.02, 7.2, 0.4);
      place(createSafetyBollardRow(mats, 3, 0.85, mats.neonPurple), -7.4, 0.02, 5.6, 0.2);
      place(createUtilityMeterBox(mats), 6.2, 0.02, 5.8, -0.5);
      place(createAFrameMenuBoard(mats, mats.neonCyan), -8.8, 4.66, 0.8, 0.6);
      break;

    case 'library':
      place(createBookAndLampStack(mats), -2.4, 0.79, 4.4, 0.15);
      place(createBookAndLampStack(mats), 2.4, 0.79, -1.6, -0.2);
      place(createSmallPlanterPot(mats, false), -1.55, 0.02, 7.8, 0.3);
      place(createSmallPlanterPot(mats, false), 1.55, 0.02, 7.8, 1.2);
      place(createUmbrellaStand(mats), -1.4, 0.02, -11.4, 0);
      place(createDeliveryCrateStack(mats, mats.woodBrown), 1.65, 0.02, 4.8, -0.3);
      break;

    case 'terminal':
      place(createNewspaperStand(mats, mats.signBlue), -3.8, 0.28, 7.2, 0.3);
      place(createSafetyBollardRow(mats, 3, 1.05, mats.safetyYellow), -1.25, 0.28, 8.6, Math.PI / 2);
      place(createUmbrellaStand(mats), -3.5, 0.28, 3.8, 0.2);
      place(createExtinguisherStation(mats), -3.6, 0.28, -2.4, 0.4);
      place(createFallenLeafCluster(mats, 8, true, 1707), -2.4, 0.29, 5.4, 0, 'ground');
      break;

    case 'market':
      place(createAFrameMenuBoard(mats, mats.neonMagenta), -1.85, 0.04, 8.2, 0.35);
      place(createSmallPlanterPot(mats, true), 2.6, 0.04, 6.8, 0.4);
      place(createDeliveryCrateStack(mats, mats.awningOchre), -3.8, 0.04, 4.6, 0.22);
      place(createCommuterBicycle(mats, mats.containerTeal), 4.6, 0.04, 7.4, -0.95);
      place(createFallenLeafCluster(mats, 11, false, 1808), 0.4, 0.045, 6.6, 0, 'ground');
      break;
  }
}
