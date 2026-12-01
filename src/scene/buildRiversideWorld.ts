import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { DynamicWireframeItem, WorldSceneBundle } from './types';
import {
  addContactShadow,
  animatePedestrianRig,
  buildLayerEdgeWireframes,
  createChamferedBoxGeometry,
  createScalePedestrian,
  tagMesh,
} from './geometryBuilders';
import type { PedestrianRig } from './geometryBuilders';
import {
  addGroundReflectionBand,
  buildNeonNightSky,
  createFacetedShrub,
  createFacetedTree,
  createNeonLampPost,
  createWoodBench,
} from './neonSceneHelpers';

const BANK_Y = 1.2;
const WATER_Y = 0.0;
const RAIL_H = 1.04; // Chest height

/**
 * Curving riverside shoreline X coordinate as a function of Z.
 * Park bank lies on X < curveX(z), river lies on X > curveX(z).
 */
function riverEdgeX(z: number): number {
  return 2.2 + Math.sin(z * 0.075) * 3.4 - z * 0.04;
}

/**
 * Low-poly moored riverside wooden dinghy (bottom pivot at waterline).
 */
function createMooredDinghy(mats: SceneMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.userData.isDynamic = true;

  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, 1.55);
  hullShape.lineTo(0.68, 0.72);
  hullShape.lineTo(0.62, -1.18);
  hullShape.lineTo(0.42, -1.45);
  hullShape.lineTo(-0.42, -1.45);
  hullShape.lineTo(-0.62, -1.18);
  hullShape.lineTo(-0.68, 0.72);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 1,
  });
  hullGeo.rotateX(Math.PI / 2);
  const hull = tagMesh(new THREE.Mesh(hullGeo, mats.woodBrown));
  hull.position.y = 0.28;
  hull.castShadow = true;

  const seatA = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 0.34), mats.benchWood));
  seatA.position.set(0, 0.24, 0.22);
  const seatB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 0.34), mats.benchWood));
  seatB.position.set(0, 0.24, -0.58);

  const bowLamp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), mats.neonYellow), {
    isEmissive: true,
  });
  bowLamp.position.set(0, 0.44, 1.18);

  g.add(hull, seatA, seatB, bowLamp);
  return g;
}

/**
 * Tiny low-poly park duck (body pivot at waterline) drifting on the pond.
 */
function createParkDuck(mats: SceneMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.userData.isDynamic = true;
  const body = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.2, 0.13, 0.3, 0.04), mats.ceramicCream));
  body.position.y = 0.06;
  const head = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.1, 0.1, 0.1, 0.03), mats.ceramicCream));
  head.position.set(0, 0.17, 0.14);
  const beak = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.07), mats.neonOrange));
  beak.position.set(0, 0.15, 0.22);
  const tail = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.1), mats.ceramicCream));
  tail.position.set(0, 0.12, -0.16);
  tail.rotation.x = -0.4;
  g.add(body, head, beak, tail);
  return g;
}

/**
 * Builds Scene 14: Neon Riverside Park at Night.
 */
export function buildRiversideWorld(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const rootGroup = new THREE.Group();
  const skyGroup = buildNeonNightSky(mats, { seed: 141 });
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
  // 1. RIVER WATER, CURVING PARK BANK, STONE WALKWAY, BOARDWALK & SMALL POND
  // =========================================================================
  // Wide calm river with GPU ripple shader
  const riverGeo = new THREE.PlaneGeometry(86, 130, 32, 48);
  riverGeo.rotateX(-Math.PI / 2);
  const river = tagMesh(new THREE.Mesh(riverGeo, mats.canalWater));
  river.position.set(22, WATER_Y, -24);
  river.receiveShadow = true;
  groundGroup.add(river);

  // Park bank lawn & stone embankment built in smooth curved segments
  const segCount = 26;
  const zStart = 20;
  const zEnd = -56;
  const dz = (zEnd - zStart) / segCount;

  for (let i = 0; i < segCount; i++) {
    const z0 = zStart + i * dz;
    const z1 = z0 + dz;
    const zm = (z0 + z1) * 0.5;
    const ex = riverEdgeX(zm);
    const nextEx = riverEdgeX(z1);
    const yaw = Math.atan2(nextEx - ex, dz);
    const segLen = Math.hypot(nextEx - ex, dz) + 0.35;

    // Stone embankment lip
    const curb = tagMesh(
      new THREE.Mesh(new THREE.BoxGeometry(1.4, BANK_Y + 0.35, segLen), mats.stoneEmbankment),
    );
    curb.position.set(ex - 0.65, (BANK_Y - 0.35) * 0.5, zm);
    curb.rotation.y = yaw;
    curb.receiveShadow = true;
    groundGroup.add(curb);

    // Curving stone park walkway (leading line!)
    const pathBlock = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, segLen + 0.12), mats.sidewalk));
    pathBlock.position.set(ex - 2.9, BANK_Y + 0.02, zm);
    pathBlock.rotation.y = yaw;
    pathBlock.receiveShadow = true;
    groundGroup.add(pathBlock);

    // Faceted lawn terrace stretching inland on the left
    const lawn = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(36, BANK_Y + 0.2, segLen + 0.4), mats.grassDark));
    lawn.position.set(ex - 22.4, (BANK_Y - 0.2) * 0.5, zm);
    lawn.rotation.y = yaw;
    lawn.receiveShadow = true;
    groundGroup.add(lawn);

    // Chest-height river railing wrapped in alternating magenta & cyan neon strips
    if (zm <= 15 && zm >= -40) {
      const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, RAIL_H, 0.11), mats.metalPole));
      post.position.set(ex - 0.22, BANK_Y + RAIL_H * 0.5, zm);
      post.castShadow = true;

      const topRail = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, segLen + 0.1), mats.metalPole));
      topRail.position.set(ex - 0.22, BANK_Y + RAIL_H, zm);
      topRail.rotation.y = yaw;

      const midRail = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, segLen + 0.1), mats.metalPole));
      midRail.position.set(ex - 0.22, BANK_Y + RAIL_H * 0.52, zm);
      midRail.rotation.y = yaw;

      const neonMat = i % 2 === 0 ? mats.neonCyan : mats.neonMagenta;
      const neonStrip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.065, segLen * 0.92), neonMat), {
        isEmissive: true,
      });
      neonStrip.position.set(ex - 0.15, BANK_Y + RAIL_H - 0.14, zm);
      neonStrip.rotation.y = yaw;

      focalGroup.add(post, topRail, midRail, neonStrip);
    }
  }

  // Midground wooden boardwalk pier jutting slightly over the river with moored dinghy
  const pierZ = -4.2;
  const pierX = riverEdgeX(pierZ);
  const pierGroup = new THREE.Group();
  pierGroup.position.set(pierX + 1.65, BANK_Y - 0.52, pierZ);
  for (let p = 0; p < 12; p++) {
    const plank = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 0.52), mats.woodBrown));
    plank.position.set(0, 0, -3.2 + p * 0.58);
    plank.receiveShadow = true;
    plank.castShadow = true;
    pierGroup.add(plank);
  }
  for (const [px, pz] of [
    [-1.4, -3.0],
    [1.4, -3.0],
    [-1.4, 3.0],
    [1.4, 3.0],
    [1.4, 0],
  ]) {
    const pile = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.4, 6), mats.woodBrown));
    pile.position.set(px, -0.55, pz);
    pierGroup.add(pile);
  }
  // Neon cyan boardwalk edge strip
  const pierNeon = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 6.8), mats.neonCyan), {
    isEmissive: true,
  });
  pierNeon.position.set(1.72, -0.02, 0);
  pierGroup.add(pierNeon);
  focalGroup.add(pierGroup);

  // Moored dinghy gently floating beside boardwalk
  const dinghy = createMooredDinghy(mats);
  dinghy.position.set(pierX + 4.35, WATER_Y + 0.04, pierZ - 0.4);
  dinghy.rotation.y = 0.16;
  propsGroup.add(dinghy);

  // Slack mooring rope from dinghy bow to the pier pile
  const moorCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(pierX + 4.3, WATER_Y + 0.42, pierZ + 0.7),
    new THREE.Vector3(pierX + 3.7, WATER_Y + 0.24, pierZ + 0.4),
    new THREE.Vector3(pierX + 3.05, BANK_Y - 0.4, pierZ),
  );
  const moorRope = tagMesh(new THREE.Mesh(new THREE.TubeGeometry(moorCurve, 8, 0.022, 4, false), mats.burlapTan));
  propsGroup.add(moorRope);

  // Warm bollard lamps at the pier entrance corners
  for (const bx of [-1.5, 1.5]) {
    const bollard = new THREE.Group();
    const stem = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.5, 6), mats.metalPole));
    stem.position.y = 0.31;
    const cap = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.12), mats.neonYellow), {
      isEmissive: true,
    });
    cap.position.y = 0.6;
    bollard.add(stem, cap);
    bollard.position.set(bx, 0.06, -3.0);
    pierGroup.add(bollard);
  }

  // Patient angler at the pier end with rod, line & bobber over the river
  const anglerX = pierX + 2.65;
  const anglerZ = pierZ + 2.4;
  const pierDeckY = BANK_Y - 0.46;
  const angler = createScalePedestrian(mats, true);
  angler.position.set(anglerX, pierDeckY, anglerZ);
  angler.rotation.y = Math.PI / 2; // face the river (+X)
  propsGroup.add(angler);
  const anglerRig = angler.userData.pedRig as PedestrianRig;

  const rodPivot = new THREE.Group();
  rodPivot.userData.isDynamic = true;
  rodPivot.position.set(anglerX + 0.28, pierDeckY + 0.72, anglerZ);
  const rodGeo = new THREE.CylinderGeometry(0.012, 0.02, 1.7, 5);
  rodGeo.translate(0, 0.85, 0);
  const rod = tagMesh(new THREE.Mesh(rodGeo, mats.woodBrown));
  rodPivot.add(rod);
  rodPivot.rotation.z = -1.02; // lean out over the water
  propsGroup.add(rodPivot);

  const rodTip = new THREE.Vector3(
    anglerX + 0.28 + Math.sin(1.02) * 1.7,
    pierDeckY + 0.72 + Math.cos(1.02) * 1.7,
    anglerZ,
  );
  const bobber = tagMesh(new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), mats.lifebuoyOrange), {
    isEmissive: true,
  });
  bobber.userData.isDynamic = true;
  bobber.position.set(rodTip.x + 0.25, WATER_Y + 0.05, anglerZ + 0.1);
  propsGroup.add(bobber);
  const lineLen = rodTip.y - (WATER_Y + 0.05);
  const fishLine = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.008, lineLen, 0.008), mats.metalPole));
  fishLine.position.set(rodTip.x + 0.12, WATER_Y + 0.05 + lineLen * 0.5, anglerZ + 0.05);
  fishLine.rotation.z = 0.075;
  propsGroup.add(fishLine);

  // Duck family drifting in slow circles on the park pond
  const ducks: Array<{ g: THREE.Group; r: number; speed: number; phase: number }> = [];
  for (const [r, speed, phase] of [
    [1.7, 0.16, 0.0],
    [2.1, 0.13, 2.2],
    [2.45, 0.11, 4.1],
  ]) {
    const duck = createParkDuck(mats);
    ducks.push({ g: duck, r, speed, phase });
    propsGroup.add(duck);
  }

  // Small park pond inland (left midground) reflecting warm yellow park lamps
  const pondX = -8.6;
  const pondZ = -4.5;
  const pondRim = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(3.85, 4.1, 0.24, 9), mats.stoneEmbankmentDark));
  pondRim.position.set(pondX, BANK_Y + 0.02, pondZ);
  const pondWaterGeo = new THREE.CylinderGeometry(3.45, 3.45, 0.06, 12);
  const pondWater = tagMesh(new THREE.Mesh(pondWaterGeo, mats.puddleSurface), { isReflection: true });
  pondWater.position.set(pondX, BANK_Y + 0.11, pondZ);
  groundGroup.add(pondRim, pondWater);

  // Pond & river vertical reflection bands
  addGroundReflectionBand(groundGroup, pondX + 0.6, BANK_Y + 0.16, pondZ - 0.2, 1.4, 3.8, mats.waterReflWarm);
  addGroundReflectionBand(groundGroup, pondX - 0.7, BANK_Y + 0.16, pondZ + 0.3, 1.2, 3.2, mats.waterReflCyan);

  for (const [rx, rz, rw, rl, mat] of [
    [6.8, 4.0, 2.8, 12.0, mats.waterReflWarm],
    [8.2, -3.5, 2.6, 14.0, mats.waterReflCyan],
    [6.2, -12.0, 2.8, 15.0, mats.waterReflMagenta],
    [9.4, -22.5, 3.2, 16.0, mats.waterReflWarm],
    [7.6, -32.0, 2.8, 14.0, mats.waterReflCyan],
  ] as Array<[number, number, number, number, THREE.MeshBasicMaterial]>) {
    addGroundReflectionBand(groundGroup, rx, WATER_Y + 0.06, rz, rw, rl, mat);
  }
  // Paving reflections along the stone walkway
  addGroundReflectionBand(groundGroup, riverEdgeX(2.0) - 2.6, BANK_Y + 0.1, 2.0, 1.8, 5.2, mats.reflWarm);
  addGroundReflectionBand(groundGroup, riverEdgeX(-8.0) - 2.6, BANK_Y + 0.1, -8.0, 1.8, 5.6, mats.reflMagenta);

  // =========================================================================
  // 2. FOREGROUND & MIDGROUND PARK PROPS: FLOWER BEDS, TRASH BIN, BENCHES, LAMPS, TREES
  // =========================================================================
  // Foreground stone flower-bed blocks with faceted foliage & colorful accent blocks
  for (const [fx, fz] of [
    [-5.8, 8.2],
    [-6.6, 3.4],
  ]) {
    const bed = new THREE.Group();
    const box = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(2.6, 0.44, 1.45, 0.05), mats.stoneEmbankment));
    box.castShadow = true;
    const soil = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 1.15), mats.soilBrown));
    soil.position.y = 0.44;
    bed.add(box, soil);
    const sh1 = createFacetedShrub(mats, 0.72);
    sh1.position.set(-0.55, 0.42, 0);
    const sh2 = createFacetedShrub(mats, 0.65);
    sh2.position.set(0.55, 0.42, 0.06);
    bed.add(sh1, sh2);
    bed.position.set(fx, BANK_Y, fz);
    bed.rotation.y = 0.18;
    propsGroup.add(bed);
  }

  // Foreground trash bin block beside the stone walkway
  const binGroup = new THREE.Group();
  const binBody = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.56, 0.88, 0.52, 0.04), mats.containerTeal));
  binBody.castShadow = true;
  const binLid = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.58), mats.metalPole));
  binLid.position.y = 0.92;
  binGroup.add(binBody, binLid);
  addContactShadow(binGroup, mats, 0.8, 0.8, 0.014);
  binGroup.position.set(riverEdgeX(7.4) - 4.8, BANK_Y, 7.4);
  propsGroup.add(binGroup);

  // Park benches facing the river along the curving path
  for (const bz of [5.2, -2.0, -11.5, -21.0]) {
    const bx = riverEdgeX(bz) - 5.1;
    const bench = createWoodBench(mats, 2.0);
    bench.position.set(bx, BANK_Y, bz);
    bench.rotation.y = Math.PI * 0.5;
    propsGroup.add(bench);
  }

  // Warm yellow park lamp posts with magenta & cyan neon wrap strips
  const lampZs = [7.8, 0.4, -7.2, -15.4, -24.2, -33.0];
  for (let i = 0; i < lampZs.length; i++) {
    const lz = lampZs[i];
    const lx = riverEdgeX(lz) - 4.7;
    const lamp = createNeonLampPost(mats, 4.5, i % 2 === 0 ? mats.neonMagenta : mats.neonCyan);
    lamp.position.set(lx, BANK_Y, lz);
    lamp.rotation.y = 0.1;
    propsGroup.add(lamp);
  }

  // Faceted dark-green trees framing the park lawn & pond
  for (const [tx, tz, sc, v] of [
    [-9.6, 8.8, 1.32, 0],
    [-12.8, 1.8, 1.45, 1],
    [-13.4, -8.2, 1.38, 0],
    [-8.2, -13.6, 1.24, 1],
    [-11.8, -21.4, 1.4, 0],
    [-9.4, -30.5, 1.28, 1],
  ]) {
    const tree = createFacetedTree(mats, sc, v);
    tree.position.set(tx, BANK_Y, tz);
    propsGroup.add(tree);
  }

  // Opposite-bank dark purple tree & hill silhouettes across the river
  const farBank = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(28, 1.6, 128), mats.wallDistant));
  farBank.position.set(36, 0.5, -24);
  surroundGroup.add(farBank);
  for (let i = 0; i < 16; i++) {
    const fz = 16 - i * 5.2;
    const h = 4.2 + ((i * 7) % 5) * 1.4;
    const sil = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(2.6 + (i % 3) * 0.7, h, 5), mats.mountainDark));
    sil.position.set(26 + (i % 3) * 3.8, h * 0.5 + 0.8, fz);
    surroundGroup.add(sil);
  }

  // Two park walkers strolling peacefully along the curved riverside walkway
  const walkerA = createScalePedestrian(mats, true);
  walkerA.position.set(riverEdgeX(1.5) - 2.6, BANK_Y + 0.08, 1.5);
  const walkerB = createScalePedestrian(mats, false);
  walkerB.position.set(riverEdgeX(-11.0) - 3.2, BANK_Y + 0.08, -11.0);
  propsGroup.add(walkerA, walkerB);

  // =========================================================================
  // 3. LIGHTING RIG (60% Dark Base, 20% Warm Yellow Lamps, 20% Neon Accents)
  // =========================================================================
  const hemi = new THREE.HemisphereLight(0x4b5ca6, 0x13162a, 0.36);
  const moonKey = new THREE.DirectionalLight(0x88a4e6, 0.3);
  moonKey.position.set(16, 26, 12);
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
    [riverEdgeX(5.0) - 3.6, BANK_Y + 4.0, 5.0, 0xffc660, 16, 17],
    [riverEdgeX(-6.0) - 3.6, BANK_Y + 4.0, -6.0, 0xffc660, 17, 18],
    [riverEdgeX(-18.0) - 3.6, BANK_Y + 4.0, -18.0, 0xffc660, 15, 17],
    [pierX + 1.8, BANK_Y + 2.2, pierZ, 0x1ee2ff, 12, 15],
    [riverEdgeX(-11.0) - 1.0, BANK_Y + 2.4, -11.0, 0xff3aa8, 12, 15],
  ]) {
    const pt = new THREE.PointLight(col, int, dist, 1.72);
    pt.position.set(px, py, pz);
    lightsGroup.add(pt);
  }

  // =========================================================================
  // 4. SCALE GRID & WIREFRAMES
  // =========================================================================
  const grid = new THREE.GridHelper(36, 36, 0x18e0ff, 0x263252);
  grid.position.set(-2, BANK_Y + 0.14, -4);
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

  let phaseA = 0;
  let phaseB = 2.0;
  let lastZA = 1.5;
  let lastZB = -11.0;

  const update = (dt: number, elapsed: number) => {
    // 1. Gentle bobbing moored dinghy on river ripples
    dinghy.position.y = WATER_Y + 0.04 + Math.sin(elapsed * 1.35) * 0.045;
    dinghy.rotation.z = Math.sin(elapsed * 1.05 + 0.4) * 0.045;
    dinghy.rotation.x = Math.cos(elapsed * 0.85) * 0.028;

    // 1b. Angler idle breathing, rod micro-sway & bobber ripple bobbing
    animatePedestrianRig(angler, 0, 0, elapsed, 3.1);
    anglerRig.armR.rotation.x = -0.85 + Math.sin(elapsed * 0.9) * 0.03;
    anglerRig.armL.rotation.x = -0.35;
    rodPivot.rotation.z = -1.02 + Math.sin(elapsed * 0.9 + 0.6) * 0.02;
    bobber.position.y = WATER_Y + 0.05 + Math.sin(elapsed * 2.2) * 0.02;
    bobber.rotation.y += dt * 0.4;

    // 1c. Duck family paddling slow circles on the pond
    for (let i = 0; i < ducks.length; i++) {
      const d = ducks[i];
      const a = elapsed * d.speed + d.phase;
      d.g.position.set(
        pondX + Math.cos(a) * d.r,
        BANK_Y + 0.13 + Math.sin(elapsed * 1.8 + d.phase) * 0.012,
        pondZ + Math.sin(a) * d.r,
      );
      d.g.rotation.y = -a; // face along the tangent of travel
      d.g.rotation.z = Math.sin(elapsed * 2.4 + d.phase) * 0.05;
    }

    // 2. Evening park walkers following the curving riverside path
    const nextZA = -1.2 + (Math.tanh(Math.sin(elapsed * 0.22) * 2.0) / Math.tanh(2.0)) * 7.2;
    const vzA = (nextZA - lastZA) / Math.max(dt, 0.001);
    lastZA = nextZA;
    walkerA.position.set(riverEdgeX(nextZA) - 2.6, BANK_Y + 0.08, nextZA);
    const spdA = Math.abs(vzA);
    const blendA = THREE.MathUtils.clamp(spdA / 0.55, 0, 1);
    if (blendA > 0.08) {
      walkerA.rotation.y = THREE.MathUtils.lerp(walkerA.rotation.y, vzA > 0 ? 0 : Math.PI, Math.min(1, dt * 5));
      phaseA += spdA * dt * 5.0;
    }
    animatePedestrianRig(walkerA, phaseA, blendA, elapsed, 0.5);

    const nextZB = -12.5 + (Math.tanh(Math.cos(elapsed * 0.18) * 2.0) / Math.tanh(2.0)) * 6.0;
    const vzB = (nextZB - lastZB) / Math.max(dt, 0.001);
    lastZB = nextZB;
    walkerB.position.set(riverEdgeX(nextZB) - 3.3, BANK_Y + 0.08, nextZB);
    const spdB = Math.abs(vzB);
    const blendB = THREE.MathUtils.clamp(spdB / 0.55, 0, 1);
    if (blendB > 0.08) {
      walkerB.rotation.y = THREE.MathUtils.lerp(walkerB.rotation.y, vzB > 0 ? 0 : Math.PI, Math.min(1, dt * 5));
      phaseB += spdB * dt * 5.0;
    }
    animatePedestrianRig(walkerB, phaseB, blendB, elapsed, 2.4);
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
    nightFogHex: 0x151738,
    nightFogDensity: 0.0145,
    bloomStrength: 0.26,
    bloomThreshold: 0.88,
  };
}
