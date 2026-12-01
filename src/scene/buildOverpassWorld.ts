import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { DynamicWireframeItem, WorldSceneBundle } from './types';
import {
  animateCarRig,
  animatePedestrianRig,
  buildLayerEdgeWireframes,
  createBuildingBlock,
  createChamferedBoxGeometry,
  createLowPolyCar,
  createScalePedestrian,
  tagMesh,
} from './geometryBuilders';
import type { PedestrianRig } from './geometryBuilders';
import {
  addGroundReflectionBand,
  buildNeonNightSky,
  createFacetedTree,
  createNeonLampPost,
  createNoticeBoardBlock,
} from './neonSceneHelpers';

const DECK_Y = 4.6;
const RAIL_H = 1.06; // Chest height

/**
 * Builds an angled low-poly stairway descending from the overpass deck to the sidewalk below.
 */
function createOverpassStairway(
  mats: SceneMaterialLibrary,
  neonMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();
  const steps = 18;
  const runTotal = 7.4;
  const stepRun = runTotal / steps;
  const stepRise = DECK_Y / steps;

  // Solid underside concrete stringer
  const stringer = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 8.9), mats.stoneEmbankmentDark));
  stringer.position.set(0, DECK_Y * 0.5 - 0.16, runTotal * 0.5);
  stringer.rotation.x = Math.atan2(DECK_Y, runTotal);
  stringer.castShadow = true;
  g.add(stringer);

  for (let i = 0; i < steps; i++) {
    const tread = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.34, stepRise * 0.85, stepRun + 0.05), mats.stoneEmbankment));
    tread.position.set(0, DECK_Y - (i + 0.5) * stepRise, (i + 0.5) * stepRun);
    tread.receiveShadow = true;
    g.add(tread);
  }

  // Handrails + neon edge strips along both sides of the stairway
  const slopeAngle = Math.atan2(DECK_Y, runTotal);
  const slopeLen = Math.hypot(DECK_Y, runTotal);
  for (const sx of [-1.14, 1.14]) {
    const rail = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, slopeLen), mats.metalPole));
    rail.position.set(sx, DECK_Y * 0.5 + RAIL_H, runTotal * 0.5);
    rail.rotation.x = slopeAngle;

    const strip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, slopeLen * 0.94), neonMat), {
      isEmissive: true,
    });
    strip.position.set(sx + (sx > 0 ? 0.05 : -0.05), DECK_Y * 0.5 + RAIL_H - 0.16, runTotal * 0.5);
    strip.rotation.x = slopeAngle;

    for (let p = 0; p <= 4; p++) {
      const f = p / 4;
      const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, RAIL_H, 0.08), mats.metalPole));
      post.position.set(sx, DECK_Y * (1 - f) + RAIL_H * 0.5, runTotal * f);
      g.add(post);
    }
    g.add(rail, strip);
  }
  return g;
}

/**
 * Builds Scene 15: Neon Pedestrian Overpass at Night.
 */
export function buildOverpassWorld(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const rootGroup = new THREE.Group();
  const skyGroup = buildNeonNightSky(mats, { seed: 151 });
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
  // 1. MULTI-LANE NIGHT AVENUE BELOW THE OVERPASS (LEADING LINE ALONG -Z)
  // =========================================================================
  const roadGeo = new THREE.PlaneGeometry(16.4, 130);
  roadGeo.rotateX(-Math.PI / 2);
  const road = tagMesh(new THREE.Mesh(roadGeo, mats.pavement));
  road.position.set(0, 0, -18);
  road.receiveShadow = true;
  groundGroup.add(road);

  // Sidewalks flanking the street
  for (const sx of [-13.8, 13.8]) {
    const sw = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.24, 130), mats.sidewalk));
    sw.position.set(sx, 0.12, -18);
    sw.receiveShadow = true;
    groundGroup.add(sw);
  }

  // Yellow center double-line & dashed lane dividers receding into distance
  for (const cx of [-0.16, 0.16]) {
    const center = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 118), mats.safetyYellow));
    center.position.set(cx, 0.015, -18);
    groundGroup.add(center);
  }
  for (const lx of [-4.0, 4.0]) {
    for (let lz = 26; lz >= -64; lz -= 5.2) {
      const dash = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 2.2), mats.crosswalk));
      dash.position.set(lx, 0.015, lz);
      groundGroup.add(dash);
    }
  }

  // Simplified road reflections from under-bridge car lights & overpass neon strips
  addGroundReflectionBand(groundGroup, -2.4, 0.026, -6, 2.8, 12, mats.reflWarm);
  addGroundReflectionBand(groundGroup, 2.6, 0.026, -12, 2.8, 12, mats.reflMagenta);
  addGroundReflectionBand(groundGroup, -1.8, 0.026, 8, 2.4, 10, mats.reflCyan);
  addGroundReflectionBand(groundGroup, 3.2, 0.026, -24, 2.8, 14, mats.reflWarm);

  // =========================================================================
  // 2. ELEVATED OVERPASS DECK, PIERS, SHELTER, RAILINGS & DUAL STAIRWAYS
  // =========================================================================
  const spanW = 24.4;
  const deckD = 4.2;

  // Main concrete overpass deck girder
  const deckGirder = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(spanW, 0.52, deckD, 0.08), mats.stoneEmbankmentDark),
  );
  deckGirder.position.set(0, DECK_Y - 0.52, 0);
  deckGirder.castShadow = true;
  deckGirder.receiveShadow = true;
  focalGroup.add(deckGirder);

  // Foreground & midground wooden/composite deck planks across the bridge top
  for (let i = 0; i < 36; i++) {
    const px = -spanW * 0.48 + (i / 35) * (spanW * 0.96);
    const plank = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.06, deckD - 0.36), mats.benchWood));
    plank.position.set(px, DECK_Y + 0.02, 0);
    plank.receiveShadow = true;
    focalGroup.add(plank);
  }
  // Simplified reflections along bridge deck planks
  addGroundReflectionBand(groundGroup, -2.5, DECK_Y + 0.06, 0, 5.2, 2.2, mats.reflCyan);
  addGroundReflectionBand(groundGroup, 4.5, DECK_Y + 0.06, 0, 5.2, 2.2, mats.reflMagenta);

  // Concrete structural support piers (pair on each sidewalk)
  for (const px of [-9.4, 9.4]) {
    for (const pz of [-1.25, 1.25]) {
      const pier = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.76, DECK_Y - 0.3, 0.76, 0.06), mats.stoneEmbankment));
      pier.position.set(px, 0.16, pz);
      pier.castShadow = true;
      pier.receiveShadow = true;
      focalGroup.add(pier);
    }
    const crossCap = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, 3.8), mats.stoneEmbankmentDark));
    crossCap.position.set(px, DECK_Y - 0.55, 0);
    focalGroup.add(crossCap);
  }

  // Chest-height metal deck railings + continuous magenta & cyan neon strips along bridge edges
  for (const rz of [-deckD * 0.47, deckD * 0.47]) {
    const isFront = rz > 0;
    const topBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.09, 0.09), mats.metalPole));
    topBar.position.set(0, DECK_Y + RAIL_H, rz);
    const midBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.06, 0.06), mats.metalPole));
    midBar.position.set(0, DECK_Y + RAIL_H * 0.52, rz);
    const neonRail = tagMesh(
      new THREE.Mesh(new THREE.BoxGeometry(spanW - 0.4, 0.08, 0.08), isFront ? mats.neonMagenta : mats.neonCyan),
      { isEmissive: true },
    );
    neonRail.position.set(0, DECK_Y + RAIL_H - 0.16, rz + (isFront ? 0.07 : -0.07));

    const deckEdgeNeon = tagMesh(
      new THREE.Mesh(new THREE.BoxGeometry(spanW - 0.2, 0.1, 0.1), isFront ? mats.neonCyan : mats.neonMagenta),
      { isEmissive: true },
    );
    deckEdgeNeon.position.set(0, DECK_Y - 0.24, rz + (isFront ? 0.14 : -0.14));

    focalGroup.add(topBar, midBar, neonRail, deckEdgeNeon);

    for (let x = -11.6; x <= 11.6; x += 2.32) {
      const bal = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, RAIL_H, 0.08), mats.metalPole));
      bal.position.set(x, DECK_Y + RAIL_H * 0.5, rz);
      focalGroup.add(bal);
    }
  }

  // Midground overhead pedestrian shelter canopy spanning the central bridge section
  const shelterW = 12.6;
  const shelterH = 2.65;
  const shelterRoof = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(shelterW, 0.2, deckD + 0.4, 0.05), mats.roofDark),
  );
  shelterRoof.position.set(0, DECK_Y + shelterH, 0);
  shelterRoof.castShadow = true;
  focalGroup.add(shelterRoof);

  for (const sx of [-5.8, -1.9, 1.9, 5.8]) {
    for (const sz of [-deckD * 0.45, deckD * 0.45]) {
      const col = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, shelterH, 0.12), mats.metalPole));
      col.position.set(sx, DECK_Y + shelterH * 0.5, sz);
      focalGroup.add(col);
    }
    // Warm yellow ceiling strip under shelter
    const lamp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.24), mats.neonYellow), {
      isEmissive: true,
    });
    lamp.position.set(sx * 0.72, DECK_Y + shelterH - 0.06, 0);
    focalGroup.add(lamp);
  }
  const shelterNeon = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(shelterW - 0.2, 0.07, 0.08), mats.neonOrange), {
    isEmissive: true,
  });
  shelterNeon.position.set(0, DECK_Y + shelterH + 0.1, deckD * 0.5 + 0.22);
  focalGroup.add(shelterNeon);

  // Dual stairways descending on both sides of the street (leading lines!)
  const stairsRight = createOverpassStairway(mats, mats.neonCyan);
  stairsRight.position.set(11.1, 0, -2.1);
  stairsRight.rotation.y = Math.PI; // Descends toward -Z along far sidewalk
  focalGroup.add(stairsRight);

  const stairsLeft = createOverpassStairway(mats, mats.neonMagenta);
  stairsLeft.position.set(-11.1, 0, 2.1); // Descends toward +Z on near left sidewalk
  focalGroup.add(stairsLeft);

  // =========================================================================
  // 3. FOREGROUND DECK PROPS, STREET TREES, MOVING CARS BELOW & DISTANT BUILDINGS
  // =========================================================================
  // Foreground bridge lamp post & notice-board block (no text) on the near left deck
  const deckLamp = createNeonLampPost(mats, 3.6, mats.neonCyan);
  deckLamp.position.set(-8.6, DECK_Y + 0.04, 1.45);
  deckLamp.rotation.y = -Math.PI * 0.5;
  propsGroup.add(deckLamp);

  const deckLampFar = createNeonLampPost(mats, 3.6, mats.neonMagenta);
  deckLampFar.position.set(8.6, DECK_Y + 0.04, -1.45);
  deckLampFar.rotation.y = Math.PI * 0.5;
  propsGroup.add(deckLampFar);

  const notice = createNoticeBoardBlock(mats, mats.neonOrange);
  notice.position.set(-7.6, DECK_Y + 0.04, -1.55);
  notice.scale.setScalar(0.84);
  propsGroup.add(notice);

  // Street-level roadside trees below the overpass
  for (const [tx, tz, sc, v] of [
    [-10.4, -8.5, 1.25, 0],
    [-10.6, -21.0, 1.35, 1],
    [10.4, -14.0, 1.28, 0],
    [10.6, 8.5, 1.2, 1],
    [-10.2, 13.0, 1.22, 0],
  ]) {
    const tree = createFacetedTree(mats, sc, v);
    tree.position.set(tx, 0.24, tz);
    propsGroup.add(tree);
  }

  // Distant flanking urban building silhouettes with sparse warm/cyan lit windows
  for (const [bx, bz, bw, bh, bd, rot] of [
    [-19.5, -18, 9.5, 16, 9, Math.PI * 0.5],
    [-20.5, -34, 10.5, 22, 9.5, Math.PI * 0.5],
    [19.5, -16, 9.5, 18, 9, -Math.PI * 0.5],
    [20.5, -32, 11.0, 24, 10, -Math.PI * 0.5],
    [-16.0, -52, 13.0, 26, 10, 0],
    [2.0, -58, 15.0, 28, 10, 0],
    [18.0, -50, 12.0, 21, 10, 0],
  ]) {
    const isDist = Math.abs(bz) > 42;
    const bld = createBuildingBlock(
      {
        width: bw,
        depth: bd,
        stories: Math.max(3, Math.round(bh / 3.6)),
        roofType: isDist ? 'flat' : 'stepped',
        wallMatKey: isDist ? 'wallDistant' : 'wallDarkB',
        seed: Math.abs(Math.round(bx * 3 + bz * 7)) + 1,
        isDistant: isDist,
        shopfrontGlow: 'none',
      },
      mats,
    );
    bld.position.set(bx, 0, bz);
    bld.rotation.y = rot;
    surroundGroup.add(bld);
  }

  // 4 Moving blocky cars streaming below the overpass (warm headlights & red taillights)
  const carSpecs: Array<{
    car: THREE.Group;
    laneX: number;
    z: number;
    dir: 1 | -1;
    speed: number;
    spin: number;
  }> = [
    { car: createLowPolyCar(mats, 'carBodyNavy'), laneX: -5.6, z: -28, dir: 1, speed: 6.8, spin: 0 },
    { car: createLowPolyCar(mats, 'carBodySlate'), laneX: -2.2, z: 6, dir: 1, speed: 5.8, spin: 1 },
    { car: createLowPolyCar(mats, 'carBodyPlum'), laneX: 2.2, z: 22, dir: -1, speed: 6.4, spin: 2 },
    { car: createLowPolyCar(mats, 'carBodyYellow'), laneX: 5.6, z: -8, dir: -1, speed: 5.4, spin: 3 },
  ];
  for (const cs of carSpecs) {
    cs.car.position.set(cs.laneX, 0, cs.z);
    cs.car.rotation.y = cs.dir > 0 ? 0 : Math.PI;
    propsGroup.add(cs.car);
  }

  // Two pedestrians walking calmly across the elevated overpass deck
  const bridgeWalkerA = createScalePedestrian(mats, true);
  bridgeWalkerA.position.set(-2.2, DECK_Y + 0.05, 0.5);
  const bridgeWalkerB = createScalePedestrian(mats, false);
  bridgeWalkerB.position.set(4.5, DECK_Y + 0.05, -0.55);
  propsGroup.add(bridgeWalkerA, bridgeWalkerB);

  // A commuter climbing up & down the left stairway in a slow loop
  const stairWalker = createScalePedestrian(mats, false);
  stairWalker.position.set(-11.1, DECK_Y + 0.08, 2.1);
  propsGroup.add(stairWalker);

  // A rail leaner watching the traffic below from the front deck railing
  const railLeaner = createScalePedestrian(mats, true);
  railLeaner.position.set(6.2, DECK_Y + 0.05, 1.42);
  railLeaner.rotation.y = 0; // face +Z toward the front railing
  propsGroup.add(railLeaner);
  const leanerRig = railLeaner.userData.pedRig as PedestrianRig;

  // Street-level zebra crossing under the bridge & a pedestrian waiting to cross
  for (let zx = -7.2; zx <= 7.2; zx += 1.2) {
    const stripe = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.02, 3.0), mats.crosswalk));
    stripe.position.set(zx, 0.018, 10.4);
    groundGroup.add(stripe);
  }
  const curbWaiter = createScalePedestrian(mats, false);
  curbWaiter.position.set(-9.0, 0.24, 10.2);
  curbWaiter.rotation.y = Math.PI * 0.5; // face the crossing (+X)
  propsGroup.add(curbWaiter);

  // Deck trash bin beside the notice board
  const deckBin = new THREE.Group();
  const deckBinBody = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.5, 0.8, 0.46, 0.04), mats.containerTeal));
  deckBinBody.position.y = 0.4;
  deckBinBody.castShadow = true;
  const deckBinLid = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.52), mats.metalPole));
  deckBinLid.position.y = 0.84;
  deckBin.add(deckBinBody, deckBinLid);
  deckBin.position.set(-6.6, DECK_Y + 0.04, -1.5);
  propsGroup.add(deckBin);

  // =========================================================================
  // 4. LIGHTING RIG (60% Dark Base, 20% Warm Lamps & Car Lights, 20% Neon)
  // =========================================================================
  const hemi = new THREE.HemisphereLight(0x5262a8, 0x16142a, 0.36);
  const moonKey = new THREE.DirectionalLight(0x8fa6e8, 0.3);
  moonKey.position.set(-16, 28, 16);
  if (!isSoftwareGl) {
    moonKey.castShadow = true;
    moonKey.shadow.mapSize.set(2048, 2048);
    moonKey.shadow.radius = 4.5;
    moonKey.shadow.camera.near = 4;
    moonKey.shadow.camera.far = 75;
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
    [0, DECK_Y + 2.4, 0, 0xffc666, 18, 18],
    [-8.0, DECK_Y + 3.2, 0.5, 0x22e0ff, 13, 15],
    [8.0, DECK_Y + 3.2, -0.5, 0xff3aa8, 13, 15],
    [-3.0, 2.2, -4.0, 0xffc876, 15, 18],
    [3.0, 2.2, -12.0, 0xff9d4a, 14, 18],
  ]) {
    const pt = new THREE.PointLight(col, int, dist, 1.72);
    pt.position.set(px, py, pz);
    lightsGroup.add(pt);
  }

  // =========================================================================
  // 5. SCALE GRID & WIREFRAMES
  // =========================================================================
  const grid = new THREE.GridHelper(36, 36, 0xff3aa8, 0x283252);
  grid.position.set(0, DECK_Y + 0.09, 0);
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

  let walkPhaseA = 0;
  let walkPhaseB = 1.4;
  let lastXA = -2.2;
  let lastXB = 4.5;
  let stairPhase = 0;
  let lastStairF = 0;

  const update = (dt: number, elapsed: number) => {
    // 1. Traffic flowing steadily along the avenue below the overpass
    for (let i = 0; i < carSpecs.length; i++) {
      const cs = carSpecs[i];
      const ds = cs.speed * dt;
      cs.z += cs.dir * ds;
      if (cs.dir > 0 && cs.z > 32) cs.z = -56;
      if (cs.dir < 0 && cs.z < -56) cs.z = 32;
      cs.car.position.set(cs.laneX, 0, cs.z);
      cs.spin += ds / 0.34;
      animateCarRig(cs.car, cs.spin, elapsed, i * 1.1);
    }

    // 2. Pedestrians strolling along the elevated overpass deck
    const nextXA = (Math.tanh(Math.sin(elapsed * 0.22) * 2.0) / Math.tanh(2.0)) * 7.6;
    const vxA = (nextXA - lastXA) / Math.max(dt, 0.001);
    lastXA = nextXA;
    bridgeWalkerA.position.x = nextXA;
    const spdA = Math.abs(vxA);
    const blendA = THREE.MathUtils.clamp(spdA / 0.55, 0, 1);
    if (blendA > 0.08) {
      bridgeWalkerA.rotation.y = THREE.MathUtils.lerp(
        bridgeWalkerA.rotation.y,
        vxA > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        Math.min(1, dt * 5),
      );
      walkPhaseA += spdA * dt * 5.0;
    }
    animatePedestrianRig(bridgeWalkerA, walkPhaseA, blendA, elapsed, 0.6);

    const nextXB = (Math.tanh(Math.cos(elapsed * 0.19) * 2.0) / Math.tanh(2.0)) * 7.2;
    const vxB = (nextXB - lastXB) / Math.max(dt, 0.001);
    lastXB = nextXB;
    bridgeWalkerB.position.x = nextXB;
    const spdB = Math.abs(vxB);
    const blendB = THREE.MathUtils.clamp(spdB / 0.55, 0, 1);
    if (blendB > 0.08) {
      bridgeWalkerB.rotation.y = THREE.MathUtils.lerp(
        bridgeWalkerB.rotation.y,
        vxB > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        Math.min(1, dt * 5),
      );
      walkPhaseB += spdB * dt * 5.0;
    }
    animatePedestrianRig(bridgeWalkerB, walkPhaseB, blendB, elapsed, 2.3);

    // 3. Commuter looping up & down the left stairway (smooth slope walk)
    const stairF = (Math.tanh(Math.sin(elapsed * 0.11) * 2.0) / Math.tanh(2.0) + 1) * 0.5;
    const stairV = (stairF - lastStairF) / Math.max(dt, 0.001);
    lastStairF = stairF;
    const stairZ = 2.1 + stairF * 7.4;
    const stairY = DECK_Y * (1 - stairF) + 0.08;
    stairWalker.position.set(-11.1, stairY, stairZ);
    const stairSpd = Math.abs(stairV) * 7.4;
    const stairBlend = THREE.MathUtils.clamp(stairSpd / 0.5, 0, 1);
    if (stairBlend > 0.08) {
      stairWalker.rotation.y = THREE.MathUtils.lerp(
        stairWalker.rotation.y,
        stairV > 0 ? 0 : Math.PI,
        Math.min(1, dt * 5),
      );
      stairPhase += stairSpd * dt * 5.0;
    }
    animatePedestrianRig(stairWalker, stairPhase, stairBlend, elapsed, 4.2);

    // 4. Rail leaner resting arms on the top bar, watching traffic below
    animatePedestrianRig(railLeaner, 0, 0, elapsed, 5.5);
    leanerRig.armL.rotation.x = -1.12 + Math.sin(elapsed * 0.8) * 0.02;
    leanerRig.armR.rotation.x = -1.08 + Math.cos(elapsed * 0.7) * 0.02;
    leanerRig.upperBody.rotation.x = 0.1;

    // 5. Curb waiter idling by the zebra crossing, glancing along the road
    animatePedestrianRig(curbWaiter, 0, 0, elapsed, 6.8);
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
    nightBgHex: 0x0c0e28,
    nightFogHex: 0x17163b,
    nightFogDensity: 0.014,
    bloomStrength: 0.27,
    bloomThreshold: 0.87,
  };
}
