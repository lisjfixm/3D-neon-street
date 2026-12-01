import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { DynamicWireframeItem, WorldSceneBundle } from './types';
import {
  addContactShadow,
  animatePedestrianRig,
  buildLayerEdgeWireframes,
  createBuildingBlock,
  createChamferedBoxGeometry,
  createScalePedestrian,
  tagMesh,
} from './geometryBuilders';
import type { PedestrianRig } from './geometryBuilders';
import {
  addGroundReflectionBand,
  buildNeonNightSky,
  createFacetedTree,
  createNeonLampPost,
  createWoodBench,
} from './neonSceneHelpers';

const PLAT_Y = 0.28;
const RAIL_H = 1.02;

/**
 * Builds a blocky low-poly city transit bus (~10.8m long ≈ 3 bay slots, 2.55m wide, 3.05m tall)
 * with flat color body, warm lit interior passenger windows, headlights/taillights, and 4 dark wheels.
 */
function createLowPolyBus(
  mats: SceneMaterialLibrary,
  bodyMat: THREE.MeshStandardMaterial,
  stripeMat: THREE.MeshStandardMaterial,
  isDynamic = false,
): THREE.Group {
  const g = new THREE.Group();
  if (isDynamic) g.userData.isDynamic = true;

  const W = 2.55;
  const H = 2.72;
  const L = 10.6;

  // Main chassis body block
  const body = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(W, H, L, 0.14), bodyMat));
  body.position.y = 0.42;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Horizontal livery accent stripe along sides
  const stripe = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(W + 0.05, 0.28, L - 0.35), stripeMat));
  stripe.position.y = 1.25;
  g.add(stripe);

  // Rooftop AC pod blocks
  const ac1 = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.65, 0.28, 2.4, 0.06), mats.wallDarkC));
  ac1.position.set(0, H + 0.4, -1.6);
  const ac2 = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.45, 0.24, 1.8, 0.06), mats.ductMetal));
  ac2.position.set(0, H + 0.4, 1.8);
  g.add(ac1, ac2);

  // Warm yellow lit side passenger window row
  for (let i = 0; i < 5; i++) {
    const wz = -3.7 + i * 1.85;
    const win = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(W + 0.06, 0.92, 1.48), mats.windowWarm), {
      isEmissive: true,
    });
    win.position.set(0, 2.12, wz);
    g.add(win);
  }

  // Front windshield + warm glowing destination box (abstract color block, NO text!)
  const frontGlass = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(W - 0.28, 1.12, 0.12), mats.carGlass));
  frontGlass.position.set(0, 2.08, L * 0.5 + 0.02);
  const destBox = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.24, 0.14), mats.neonOrange), {
    isEmissive: true,
  });
  destBox.position.set(0, 2.86, L * 0.5 + 0.03);
  g.add(frontGlass, destBox);

  // Headlights (+Z) & red taillights (-Z)
  for (const hx of [-0.88, 0.88]) {
    const hl = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.12), mats.headlightWarm), {
      isEmissive: true,
    });
    hl.position.set(hx, 0.92, L * 0.5 + 0.03);
    const tl = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.12), mats.taillightRed), {
      isEmissive: true,
    });
    tl.position.set(hx, 1.0, -L * 0.5 - 0.03);
    g.add(hl, tl);
  }

  // 4 simplified octagonal dark tires
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 8);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheels: THREE.Mesh[] = [];
  for (const [wx, wz] of [
    [-W * 0.48, 3.1],
    [W * 0.48, 3.1],
    [-W * 0.48, -3.1],
    [W * 0.48, -3.1],
  ]) {
    const w = tagMesh(new THREE.Mesh(wheelGeo, mats.tireDark));
    w.position.set(wx, 0.46, wz);
    g.add(w);
    wheels.push(w);
  }
  if (isDynamic) {
    g.userData.wheels = wheels;
    for (const w of wheels) w.userData.isDynamic = true;
  }

  addContactShadow(g, mats, W + 0.9, L + 0.9, 0.015);
  return g;
}

/**
 * Low-poly luggage / suitcase cluster for the bus platform.
 */
function createLuggageCluster(mats: SceneMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const caseA = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.54, 0.72, 0.3, 0.04), mats.containerRust));
  caseA.castShadow = true;
  const handleA = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.05), mats.metalPole));
  handleA.position.set(0, 0.78, 0);

  const caseB = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.46, 0.52, 0.28, 0.04), mats.containerTeal));
  caseB.position.set(0.48, 0, 0.14);
  caseB.rotation.y = -0.35;
  caseB.castShadow = true;

  g.add(caseA, handleA, caseB);
  addContactShadow(g, mats, 1.35, 0.85, 0.014);
  return g;
}

/**
 * Builds Scene 17: Neon Bus Terminal at Night.
 */
export function buildTerminalWorld(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const rootGroup = new THREE.Group();
  const skyGroup = buildNeonNightSky(mats, { seed: 171 });
  const groundGroup = new THREE.Group();
  const focalGroup = new THREE.Group();
  const surroundGroup = new THREE.Group();
  const propsGroup = new THREE.Group();
  const scaleGridGroup = new THREE.Group();
  const lightsGroup = new THREE.Group();
  const wireframeGroup = new THREE.Group();

  rootGroup.add(
    skyGroup,
    groundGroup,
    focalGroup,
    surroundGroup,
    propsGroup,
    scaleGridGroup,
    lightsGroup,
    wireframeGroup,
  );

  // =========================================================================
  // 1. TERMINAL ASPHALT APRON, RAISED PLATFORM & BAY MARKINGS (LEADING LINE)
  // =========================================================================
  const apronGeo = new THREE.PlaneGeometry(110, 130);
  apronGeo.rotateX(-Math.PI / 2);
  const apron = tagMesh(new THREE.Mesh(apronGeo, mats.pavement));
  apron.position.set(0, 0, -24);
  apron.receiveShadow = true;
  groundGroup.add(apron);

  // Raised concrete boarding platform along the left side (x = -12..-1.2)
  const platform = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(10.8, PLAT_Y, 64, 0.05), mats.sidewalk),
  );
  platform.position.set(-6.6, 0, -14);
  platform.receiveShadow = true;
  groundGroup.add(platform);

  // Safety yellow tactile strip along platform edge (leading line!)
  const yellowEdge = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 62), mats.safetyYellow));
  yellowEdge.position.set(-1.45, PLAT_Y + 0.012, -14);
  groundGroup.add(yellowEdge);

  // Painted bay slot dividers (3 slots ≈ 1 bus length = ~10.8m) & outer lane dashes
  for (let bz = 14; bz >= -42; bz -= 3.6) {
    const slotTick = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.02, 0.12), mats.crosswalk));
    slotTick.position.set(1.2, 0.015, bz);
    groundGroup.add(slotTick);
  }
  for (let dz = 18; dz >= -58; dz -= 4.8) {
    const laneDash = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 2.2), mats.safetyYellow));
    laneDash.position.set(6.4, 0.015, dz);
    groundGroup.add(laneDash);
  }

  // Simplified ground reflections from warm bus windows & neon canopy edges
  addGroundReflectionBand(groundGroup, 1.4, 0.026, 4.5, 2.6, 8.5, mats.reflWarm);
  addGroundReflectionBand(groundGroup, 1.4, 0.026, -8.5, 2.8, 9.0, mats.reflCyan);
  addGroundReflectionBand(groundGroup, 1.4, 0.026, -21.5, 2.6, 8.5, mats.reflMagenta);
  addGroundReflectionBand(groundGroup, 7.6, 0.026, -4.0, 2.4, 12.0, mats.reflWarm);

  // =========================================================================
  // 2. OVERHANGING TERMINAL SHELTER CANOPY, COLUMNS, WAITING KIOSK, DISPLAY BOARD & BUSES
  // =========================================================================
  const canopyH = 4.6;
  const canopyRoof = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(8.6, 0.34, 48, 0.08), mats.roofDark),
  );
  canopyRoof.position.set(-4.2, canopyH, -12);
  canopyRoof.castShadow = true;
  focalGroup.add(canopyRoof);

  // Continuous magenta & cyan neon strips along shelter canopy edges
  const canopyNeonF = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 47.2), mats.neonCyan), {
    isEmissive: true,
  });
  canopyNeonF.position.set(0.12, canopyH + 0.16, -12);
  const canopyNeonB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 47.2), mats.neonMagenta), {
    isEmissive: true,
  });
  canopyNeonB.position.set(-8.52, canopyH + 0.16, -12);
  focalGroup.add(canopyNeonF, canopyNeonB);

  // Structural dark shelter columns + bay indicator sign blocks (pure color blocks, NO text!)
  const bayZs = [8, -4, -16, -28];
  for (let i = 0; i < bayZs.length; i++) {
    const cz = bayZs[i];
    const col = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.46, canopyH - PLAT_Y, 0.46, 0.04), mats.wallDarkC));
    col.position.set(-4.4, PLAT_Y, cz);
    col.castShadow = true;
    focalGroup.add(col);

    // Overhead warm yellow platform ceiling strip at each bay
    const lamp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.09, 0.36), mats.neonYellow), {
      isEmissive: true,
    });
    lamp.position.set(-2.6, canopyH - 0.06, cz - 1.5);
    focalGroup.add(lamp);

    // Hanging bay sign block (abstract color block, NO text)
    const signBox = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 1.35), mats.metalPole));
    signBox.position.set(-1.3, canopyH - 0.55, cz);
    const signGlow = tagMesh(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.32, 1.15),
        i % 2 === 0 ? mats.neonOrange : mats.neonCyan,
      ),
      { isEmissive: true },
    );
    signGlow.position.set(-1.3, canopyH - 0.55, cz);
    focalGroup.add(signBox, signGlow);
  }

  // Midground Waiting Kiosk & Illuminated Departure Display Board (pure geometric bars, NO text!)
  const kiosk = new THREE.Group();
  kiosk.position.set(-7.2, PLAT_Y, -6.5);
  const kBody = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(3.4, 3.1, 6.2, 0.08), mats.wallDarkA));
  kBody.castShadow = true;
  const kWindow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.65, 4.4), mats.windowWarm), {
    isEmissive: true,
  });
  kWindow.position.set(1.72, 1.55, 0);
  const kNeon = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 5.8), mats.neonMagenta), {
    isEmissive: true,
  });
  kNeon.position.set(1.74, 2.86, 0);
  kiosk.add(kBody, kWindow, kNeon);
  focalGroup.add(kiosk);

  // Overhead Departure Display Board hanging across platform midground (abstract glowing schedule rows, NO text)
  const boardGroup = new THREE.Group();
  boardGroup.position.set(-2.8, canopyH - 0.78, 1.8);
  const boardFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.92, 0.18), mats.metalPole));
  boardGroup.add(boardFrame);
  const boardBars: THREE.Mesh[] = [];
  for (let row = 0; row < 3; row++) {
    const bar = tagMesh(
      new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 0.12, 0.22),
        row === 0 ? mats.neonCyan : row === 1 ? mats.neonOrange : mats.windowWarm,
      ),
      { isEmissive: true },
    );
    bar.position.set(0, 0.22 - row * 0.22, 0);
    bar.userData.isDynamic = true;
    boardGroup.add(bar);
    boardBars.push(bar);
  }
  focalGroup.add(boardGroup);

  // Platform safety railings with magenta & cyan neon strips along waiting bay dividers
  for (const [rzStart, rzLen, nMat] of [
    [9.8, 5.2, mats.neonMagenta],
    [-1.5, 4.6, mats.neonCyan],
    [-13.5, 4.8, mats.neonMagenta],
  ] as Array<[number, number, THREE.MeshStandardMaterial]>) {
    const topBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, rzLen), mats.metalPole));
    topBar.position.set(-1.62, PLAT_Y + RAIL_H, rzStart);
    const midBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, rzLen), mats.metalPole));
    midBar.position.set(-1.62, PLAT_Y + RAIL_H * 0.52, rzStart);
    const nStrip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.065, rzLen - 0.2), nMat), {
      isEmissive: true,
    });
    nStrip.position.set(-1.55, PLAT_Y + RAIL_H - 0.14, rzStart);
    focalGroup.add(topBar, midBar, nStrip);
    for (const pz of [rzStart - rzLen * 0.45, rzStart, rzStart + rzLen * 0.45]) {
      const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, RAIL_H, 0.08), mats.metalPole));
      post.position.set(-1.62, PLAT_Y + RAIL_H * 0.5, pz);
      focalGroup.add(post);
    }
  }

  // Row of 3 blocky buses parked neatly in bays (each bus ≈ 3 bay slots)
  const busSpecs: Array<[number, number, THREE.MeshStandardMaterial, THREE.MeshStandardMaterial]> = [
    [1.85, 3.8, mats.carBodyNavy, mats.neonCyan],
    [1.85, -9.4, mats.carBodySlate, mats.neonOrange],
    [1.85, -22.6, mats.carBodyPlum, mats.neonMagenta],
  ];
  for (const [bx, bz, bodyMat, stripeMat] of busSpecs) {
    const bus = createLowPolyBus(mats, bodyMat, stripeMat, false);
    bus.position.set(bx, 0, bz);
    focalGroup.add(bus);
  }

  // One departing bus gliding smoothly along the outer departure lane
  const movingBus = createLowPolyBus(mats, mats.carBodyNavy, mats.neonYellow, true);
  movingBus.position.set(9.4, 0, -28);
  propsGroup.add(movingBus);

  // =========================================================================
  // 3. FOREGROUND BENCH, LUGGAGE, LAMPS, DISTANT TREES & BUILDINGS, PASSENGERS
  // =========================================================================
  const fgBench = createWoodBench(mats, 2.2);
  fgBench.position.set(-3.4, PLAT_Y, 8.2);
  fgBench.rotation.y = Math.PI * 0.5;
  propsGroup.add(fgBench);

  const midBench = createWoodBench(mats, 2.2);
  midBench.position.set(-3.4, PLAT_Y, -1.6);
  midBench.rotation.y = Math.PI * 0.5;
  propsGroup.add(midBench);

  const luggage1 = createLuggageCluster(mats);
  luggage1.position.set(-2.9, PLAT_Y, 6.4);
  luggage1.rotation.y = 0.28;
  const luggage2 = createLuggageCluster(mats);
  luggage2.position.set(-3.1, PLAT_Y, -3.4);
  luggage2.rotation.y = -0.4;
  propsGroup.add(luggage1, luggage2);

  // Outer lane tall lamp posts
  for (const [lx, lz, nMat] of [
    [14.2, 8.0, mats.neonCyan],
    [14.2, -8.0, mats.neonMagenta],
    [14.2, -24.0, mats.neonCyan],
  ] as Array<[number, number, THREE.MeshStandardMaterial]>) {
    const lamp = createNeonLampPost(mats, 5.4, nMat);
    lamp.position.set(lx, 0, lz);
    lamp.rotation.y = Math.PI;
    propsGroup.add(lamp);
  }

  // Waiting passengers on the platform
  const passA = createScalePedestrian(mats, true);
  passA.position.set(-2.4, PLAT_Y + 0.01, 4.4);
  const passB = createScalePedestrian(mats, false);
  passB.position.set(-3.6, PLAT_Y + 0.01, -9.2);
  propsGroup.add(passA, passB);

  // A tired traveller seated on the foreground bench, facing the bays
  const benchSitter = createScalePedestrian(mats, false);
  benchSitter.position.set(-3.4, PLAT_Y + 0.44 - 1.24 * 0.42, 8.2);
  benchSitter.rotation.y = Math.PI * 0.5; // face +X toward the buses
  propsGroup.add(benchSitter);
  const sitterRig = benchSitter.userData.pedRig as PedestrianRig;
  sitterRig.legL.rotation.x = -1.25;
  sitterRig.legR.rotation.x = -1.25;

  // A passenger studying the overhead departure board, head tilted up
  const boardWatcher = createScalePedestrian(mats, true);
  boardWatcher.position.set(-3.3, PLAT_Y + 0.01, 2.9);
  boardWatcher.rotation.y = Math.PI; // face -Z toward the board
  propsGroup.add(boardWatcher);
  const watcherRig = boardWatcher.userData.pedRig as PedestrianRig;

  // Distant silhouettes: sparse lit urban blocks & tree silhouettes along far perimeter
  for (const [tx, tz, sc, v] of [
    [17.5, 4.0, 1.35, 0],
    [18.2, -12.0, 1.45, 1],
    [17.8, -28.0, 1.38, 0],
    [-16.5, -24.0, 1.4, 1],
  ]) {
    const tree = createFacetedTree(mats, sc, v);
    tree.position.set(tx, 0, tz);
    surroundGroup.add(tree);
  }

  for (const [bx, bz, bw, stories, bd] of [
    [-22, -44, 14, 4, 10],
    [2, -56, 16, 5, 10],
    [24, -46, 14, 4, 10],
    [26, -18, 11, 3, 12],
  ]) {
    const bld = createBuildingBlock(
      {
        width: bw,
        depth: bd,
        stories,
        roofType: 'flat',
        wallMatKey: 'wallDistant',
        seed: Math.abs(bx + bz) + 1,
        isDistant: true,
        shopfrontGlow: 'none',
      },
      mats,
    );
    bld.position.set(bx, 0, bz);
    surroundGroup.add(bld);
  }

  // =========================================================================
  // 4. LIGHTING RIG (60% Dark Base, 20% Warm Platform/Bus Windows, 20% Neon)
  // =========================================================================
  const hemi = new THREE.HemisphereLight(0x5062a8, 0x161428, 0.36);
  const moonKey = new THREE.DirectionalLight(0x8ba4e6, 0.3);
  moonKey.position.set(16, 26, 14);
  if (!isSoftwareGl) {
    moonKey.castShadow = true;
    moonKey.shadow.mapSize.set(2048, 2048);
    moonKey.shadow.radius = 4.5;
    moonKey.shadow.camera.near = 4;
    moonKey.shadow.camera.far = 78;
    const d = 24;
    moonKey.shadow.camera.left = -d;
    moonKey.shadow.camera.right = d;
    moonKey.shadow.camera.top = d;
    moonKey.shadow.camera.bottom = -d;
    moonKey.shadow.bias = -0.0005;
    moonKey.shadow.normalBias = 0.035;
  }
  lightsGroup.add(hemi, moonKey);

  for (const [px, py, pz, col, int, dist] of [
    [-2.4, 4.1, 6.2, 0xffc660, 17, 18],
    [-2.4, 4.1, -5.8, 0xffc660, 18, 19],
    [-2.4, 4.1, -18.0, 0xffc660, 16, 18],
    [2.6, 3.6, 0.5, 0x22e0ff, 12, 16],
    [-5.8, 3.4, -7.0, 0xff3aa8, 12, 15],
  ]) {
    const pt = new THREE.PointLight(col, int, dist, 1.72);
    pt.position.set(px, py, pz);
    lightsGroup.add(pt);
  }

  // =========================================================================
  // 5. SCALE GRID & WIREFRAMES
  // =========================================================================
  const grid = new THREE.GridHelper(38, 38, 0x22e0ff, 0x283252);
  grid.position.set(0, 0.05, -8);
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.28;
  scaleGridGroup.add(grid);
  scaleGridGroup.visible = false;

  const dynamicWireframes: DynamicWireframeItem[] = [];
  buildLayerEdgeWireframes(focalGroup, wireframeGroup, dynamicWireframes, 'focal', mats.wireframeLine);
  buildLayerEdgeWireframes(groundGroup, wireframeGroup, dynamicWireframes, 'ground', mats.wireframeLine);
  buildLayerEdgeWireframes(propsGroup, wireframeGroup, dynamicWireframes, 'props', mats.wireframeLine);
  buildLayerEdgeWireframes(surroundGroup, wireframeGroup, dynamicWireframes, 'surround', mats.wireframeLine);
  wireframeGroup.visible = false;

  let busZ = -42;
  let phaseA = 0;
  let phaseB = 1.5;
  let lastZA = 4.4;
  let lastZB = -9.2;

  const update = (dt: number, elapsed: number) => {
    // 1. Departing bus gliding smoothly along the outer departure lane
    busZ += 4.2 * dt;
    if (busZ > 26) busZ = -54;
    movingBus.position.set(9.4, 0, busZ);
    const busWheels = movingBus.userData.wheels as THREE.Mesh[] | undefined;
    if (busWheels) {
      for (const w of busWheels) w.rotation.x += (4.2 * dt) / 0.46;
    }

    // 2. Passengers walking calmly along the platform
    const nextZA = 3.2 + (Math.tanh(Math.sin(elapsed * 0.24) * 2.0) / Math.tanh(2.0)) * 5.2;
    const vzA = (nextZA - lastZA) / Math.max(dt, 0.001);
    lastZA = nextZA;
    passA.position.z = nextZA;
    const spdA = Math.abs(vzA);
    const blendA = THREE.MathUtils.clamp(spdA / 0.5, 0, 1);
    if (blendA > 0.08) {
      passA.rotation.y = THREE.MathUtils.lerp(passA.rotation.y, vzA > 0 ? 0 : Math.PI, Math.min(1, dt * 5));
      phaseA += spdA * dt * 5.0;
    }
    animatePedestrianRig(passA, phaseA, blendA, elapsed, 0.5);

    const nextZB = -10.5 + (Math.tanh(Math.cos(elapsed * 0.2) * 2.0) / Math.tanh(2.0)) * 4.5;
    const vzB = (nextZB - lastZB) / Math.max(dt, 0.001);
    lastZB = nextZB;
    passB.position.z = nextZB;
    const spdB = Math.abs(vzB);
    const blendB = THREE.MathUtils.clamp(spdB / 0.5, 0, 1);
    if (blendB > 0.08) {
      passB.rotation.y = THREE.MathUtils.lerp(passB.rotation.y, vzB > 0 ? 0 : Math.PI, Math.min(1, dt * 5));
      phaseB += spdB * dt * 5.0;
    }
    animatePedestrianRig(passB, phaseB, blendB, elapsed, 2.1);

    // 3. Bench sitter resting, hands on knees, occasional slow glance around
    animatePedestrianRig(benchSitter, 0, 0, elapsed, 3.7);
    sitterRig.legL.rotation.x = -1.25;
    sitterRig.legR.rotation.x = -1.25;
    sitterRig.armL.rotation.x = -0.7;
    sitterRig.armR.rotation.x = -0.7;
    sitterRig.upperBody.rotation.x = 0.12;

    // 4. Board watcher gazing up at the departure rows
    animatePedestrianRig(boardWatcher, 0, 0, elapsed, 4.9);
    watcherRig.head.rotation.x = -0.38 + Math.sin(elapsed * 0.5) * 0.04;
    watcherRig.armL.rotation.x = -0.15;

    // 5. Departure board rows refreshing with staggered width flickers
    for (let i = 0; i < boardBars.length; i++) {
      const refresh = Math.sin(elapsed * (0.9 + i * 0.35) + i * 2.1);
      boardBars[i].scale.x = refresh > 0.92 ? 0.55 : 0.82 + 0.18 * Math.abs(refresh);
    }
  };

  return {
    rootGroup,
    skyGroup,
    groundGroup,
    focalGroup,
    surroundGroup,
    propsGroup,
    scaleGridGroup,
    lightsGroup,
    wireframeGroup,
    dynamicWireframes,
    update,
    nightBgHex: 0x0b0e26,
    nightFogHex: 0x16163a,
    nightFogDensity: 0.0145,
    bloomStrength: 0.26,
    bloomThreshold: 0.88,
  };
}
