import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { DynamicWireframeItem, WorldSceneBundle } from './types';
import {
  addContactShadow,
  animatePedestrianRig,
  buildLayerEdgeWireframes,
  createBuildingBlock,
  createChamferedBoxGeometry,
  createCrateCluster,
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

const TABLE_H = 0.86; // Stall table to waist

/**
 * Low-poly night flea market stall: slim dark metal frame posts, waist-high wooden display table,
 * draped cloth block, faceted awning/umbrella roof, warm bulb string, magenta/cyan neon edge strip,
 * and simplified stacked small goods blocks.
 */
function createFleaMarketStall(
  mats: SceneMaterialLibrary,
  options: {
    canopyMat: THREE.MeshStandardMaterial;
    clothMat: THREE.MeshStandardMaterial;
    neonMat: THREE.MeshStandardMaterial;
    useUmbrella?: boolean;
    seed?: number;
  },
): THREE.Group {
  const g = new THREE.Group();
  const { canopyMat, clothMat, neonMat, useUmbrella = false, seed = 1 } = options;
  const W = 2.1;
  const L = 3.6;

  // Wooden waist-high display table + draped cloth skirt
  const tableTop = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(W * 0.72, 0.1, L - 0.2, 0.025), mats.woodBrown));
  tableTop.position.set(-0.2, TABLE_H - 0.1, 0);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;

  const clothDrape = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(W * 0.68, TABLE_H - 0.16, L - 0.34), clothMat));
  clothDrape.position.set(-0.2, (TABLE_H - 0.16) * 0.5, 0);
  clothDrape.castShadow = true;
  g.add(tableTop, clothDrape);

  // Stacked simplified small goods blocks on the stall table
  const goodsMats = [
    mats.ceramicCream,
    mats.containerTeal,
    mats.awningOchre,
    mats.brickRedDark,
    mats.burlapTan,
    mats.sofaPlum,
  ];
  for (let i = 0; i < 6; i++) {
    const gz = -L * 0.36 + (i / 5) * (L * 0.72);
    const gw = 0.28 + ((i + seed) % 3) * 0.1;
    const gh = 0.18 + ((i * 2 + seed) % 3) * 0.1;
    const gd = 0.28 + ((i + seed * 2) % 2) * 0.14;
    const item = tagMesh(
      new THREE.Mesh(new THREE.BoxGeometry(gw, gh, gd), goodsMats[(i + seed) % goodsMats.length]),
    );
    item.position.set(-0.22 + ((i % 2) - 0.5) * 0.34, TABLE_H + gh * 0.5, gz);
    item.rotation.y = ((i + seed) % 4) * 0.22 - 0.3;
    item.castShadow = true;
    g.add(item);
  }

  // Side display rack behind table
  const rackFrameL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.75, 0.06), mats.metalPole));
  rackFrameL.position.set(-W * 0.45, 0.88, -1.2);
  const rackFrameR = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.75, 0.06), mats.metalPole));
  rackFrameR.position.set(-W * 0.45, 0.88, 1.2);
  const rackBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 2.45), mats.metalPole));
  rackBar.position.set(-W * 0.45, 1.65, 0);
  g.add(rackFrameL, rackFrameR, rackBar);

  if (useUmbrella) {
    // Faceted octagonal market umbrella
    const pole = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.85, 6), mats.metalPole));
    pole.position.set(-0.1, 1.42, 0);
    const umbrella = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(2.05, 0.72, 6), canopyMat));
    umbrella.position.set(-0.1, 2.75, 0);
    umbrella.castShadow = true;
    // Neon strip wrapped vertically on umbrella post
    const postNeon = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.08), neonMat), {
      isEmissive: true,
    });
    postNeon.position.set(-0.04, 1.72, 0);
    g.add(pole, umbrella, postNeon);
  } else {
    // 4 slim metal canopy posts + sloped low-poly stall canopy + neon front fascia strip
    for (const [px, pz] of [
      [-W * 0.48, -L * 0.48],
      [W * 0.48, -L * 0.48],
      [-W * 0.48, L * 0.48],
      [W * 0.48, L * 0.48],
    ]) {
      const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.68, 0.07), mats.metalPole));
      post.position.set(px, 1.34, pz);
      post.castShadow = true;
      g.add(post);
    }
    const roof = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(W + 0.35, 0.12, L + 0.25), canopyMat));
    roof.position.set(0.04, 2.72, 0);
    roof.rotation.z = -0.14;
    roof.castShadow = true;
    g.add(roof);

    const neonTrim = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, L + 0.12), neonMat), {
      isEmissive: true,
    });
    neonTrim.position.set(W * 0.56, 2.54, 0);
    g.add(neonTrim);
  }

  // Row of 4 warm yellow hanging stall bulbs under canopy/umbrella
  for (let b = 0; b < 4; b++) {
    const bz = -1.25 + b * 0.84;
    const bulb = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), mats.pavilionCoreGlow), {
      isEmissive: true,
    });
    bulb.position.set(0.45, 2.38, bz);
    g.add(bulb);
  }

  addContactShadow(g, mats, W + 0.6, L + 0.5, 0.015);
  return g;
}

/**
 * Builds Scene 18: Neon Flea Market Plaza at Night.
 */
export function buildMarketWorld(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const rootGroup = new THREE.Group();
  const skyGroup = buildNeonNightSky(mats, { seed: 181 });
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
  // 1. OPEN PAVED MARKET PLAZA & CENTRAL MARKET AISLE (LEADING LINE)
  // =========================================================================
  const plazaGeo = new THREE.PlaneGeometry(110, 120);
  plazaGeo.rotateX(-Math.PI / 2);
  const plaza = tagMesh(new THREE.Mesh(plazaGeo, mats.pavement));
  plaza.position.set(0, 0, -16);
  plaza.receiveShadow = true;
  groundGroup.add(plaza);

  // Subtle paved plaza stone blocks framing the central market aisle
  const centralWalk = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.04, 56), mats.sidewalk));
  centralWalk.position.set(0, 0.015, -10);
  centralWalk.receiveShadow = true;
  groundGroup.add(centralWalk);

  for (let wz = 15; wz >= -34; wz -= 3.2) {
    const seam = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.015, 0.08), mats.curb));
    seam.position.set(0, 0.038, wz);
    groundGroup.add(seam);
  }

  // Simplified paving reflections from stall warm bulbs & neon strips
  addGroundReflectionBand(groundGroup, -1.6, 0.046, 4.5, 2.2, 6.2, mats.reflWarm);
  addGroundReflectionBand(groundGroup, 1.6, 0.046, -1.5, 2.2, 6.5, mats.reflMagenta);
  addGroundReflectionBand(groundGroup, -1.4, 0.046, -8.5, 2.2, 6.8, mats.reflCyan);
  addGroundReflectionBand(groundGroup, 1.4, 0.046, -16.0, 2.2, 6.8, mats.reflWarm);

  // =========================================================================
  // 2. MIDGROUND STALL ROWS, UMBRELLAS & OVERHEAD CRISSCROSSING BULB STRINGS
  // =========================================================================
  const canopyPalette = [mats.awningMagenta, mats.awningTeal, mats.awningOchre, mats.awningRedBrown];
  const clothPalette = [mats.burlapTan, mats.sofaPlum, mats.containerTeal, mats.awningViolet];
  const stallZs = [6.4, 1.4, -3.6, -8.6, -13.6, -18.6, -23.6];
  const stringBulbs: Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; phase: number }> = [];

  for (let i = 0; i < stallZs.length; i++) {
    const sz = stallZs[i];
    const targetGrp = i <= 4 ? focalGroup : surroundGroup;

    // Left row stalls (facing +X into the central market aisle)
    const stallL = createFleaMarketStall(mats, {
      canopyMat: canopyPalette[i % canopyPalette.length],
      clothMat: clothPalette[(i + 1) % clothPalette.length],
      neonMat: i % 2 === 0 ? mats.neonMagenta : mats.neonCyan,
      useUmbrella: i % 3 === 1,
      seed: i * 3 + 1,
    });
    stallL.position.set(-4.8, 0.03, sz);
    targetGrp.add(stallL);

    // Right row stalls (facing -X into the central market aisle)
    const stallR = createFleaMarketStall(mats, {
      canopyMat: canopyPalette[(i + 2) % canopyPalette.length],
      clothMat: clothPalette[(i + 2) % clothPalette.length],
      neonMat: i % 2 === 0 ? mats.neonCyan : mats.neonMagenta,
      useUmbrella: i % 3 === 2,
      seed: i * 3 + 2,
    });
    stallR.position.set(4.8, 0.03, sz);
    stallR.rotation.y = Math.PI;
    targetGrp.add(stallR);

    // Overhead crisscrossing warm bulb strings draped across the central market aisle
    if (i < stallZs.length - 1) {
      const p0 = new THREE.Vector3(-3.8, 2.85, sz);
      const p1 = new THREE.Vector3(0, 2.42, (sz + stallZs[i + 1]) * 0.5);
      const p2 = new THREE.Vector3(3.8, 2.85, stallZs[i + 1]);
      const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
      const wire = tagMesh(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.018, 4, false), mats.metalPole));
      targetGrp.add(wire);

      for (let b = 1; b <= 5; b++) {
        const pt = curve.getPoint(b / 6);
        const bulb = tagMesh(
          new THREE.Mesh(
            new THREE.OctahedronGeometry(0.075, 0),
            b === 3 && i % 2 === 0 ? mats.neonOrange : mats.pavilionCoreGlow,
          ),
          { isEmissive: true },
        );
        bulb.position.copy(pt);
        bulb.userData.isDynamic = true;
        targetGrp.add(bulb);
        stringBulbs.push({ mesh: bulb, baseX: pt.x, baseY: pt.y, phase: i * 0.9 + b * 0.55 });
      }
    }
  }

  // Secondary outer plaza stalls for rich flea-market depth
  for (const [ox, oz, rot, seed] of [
    [-11.2, -1.2, 0.12, 21],
    [-11.2, -8.8, -0.08, 22],
    [11.2, -2.0, Math.PI - 0.1, 23],
    [11.2, -9.6, Math.PI + 0.08, 24],
  ]) {
    const outerStall = createFleaMarketStall(mats, {
      canopyMat: canopyPalette[seed % canopyPalette.length],
      clothMat: clothPalette[seed % clothPalette.length],
      neonMat: seed % 2 === 0 ? mats.neonCyan : mats.neonMagenta,
      useUmbrella: true,
      seed,
    });
    outerStall.position.set(ox, 0.02, oz);
    outerStall.rotation.y = rot;
    surroundGroup.add(outerStall);
  }

  // =========================================================================
  // 3. FOREGROUND BENCH, CRATES, DRAPED STALL CLOTHS, LAMPS, DISTANT SILHOUETTES & SHOPPERS
  // =========================================================================
  const fgBench = createWoodBench(mats, 2.1);
  fgBench.position.set(-2.2, 0.03, 10.6);
  fgBench.rotation.y = 0.25;
  propsGroup.add(fgBench);

  // Foreground wooden crates & draped market cloth bundles
  const cratesL = createCrateCluster(mats, 0);
  cratesL.position.set(-5.8, 0.03, 9.6);
  const cratesR = createCrateCluster(mats, 1);
  cratesR.position.set(4.6, 0.03, 9.8);
  cratesR.rotation.y = -0.35;
  propsGroup.add(cratesL, cratesR);

  // Draped foreground display cloth mat on plaza corner with small flea-market blocks
  const matCloth = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 1.5), mats.burlapTan));
  matCloth.position.set(2.4, 0.05, 10.2);
  matCloth.rotation.y = -0.18;
  const matBox1 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.34), mats.ceramicCream));
  matBox1.position.set(2.1, 0.18, 10.1);
  const matBox2 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.36), mats.containerTeal));
  matBox2.position.set(2.7, 0.22, 10.35);
  propsGroup.add(matCloth, matBox1, matBox2);

  // Plaza corner neon lamp posts
  for (const [lx, lz, rot, nMat] of [
    [-7.8, 8.2, 0, mats.neonCyan],
    [7.8, 8.2, Math.PI, mats.neonMagenta],
    [-7.8, -14.5, 0, mats.neonMagenta],
    [7.8, -14.5, Math.PI, mats.neonCyan],
  ] as Array<[number, number, number, THREE.MeshStandardMaterial]>) {
    const lamp = createNeonLampPost(mats, 4.8, nMat);
    lamp.position.set(lx, 0.02, lz);
    lamp.rotation.y = rot;
    propsGroup.add(lamp);
  }

  // Distant low building silhouettes & trees along far plaza edge
  for (const [tx, tz, sc, v] of [
    [-14.5, -24.0, 1.35, 0],
    [14.5, -24.0, 1.32, 1],
    [-16.2, 6.0, 1.25, 1],
    [16.2, 4.0, 1.28, 0],
  ]) {
    const tree = createFacetedTree(mats, sc, v);
    tree.position.set(tx, 0, tz);
    surroundGroup.add(tree);
  }

  for (const [bx, bz, bw, stories, bd] of [
    [-19, -36, 12, 3, 9],
    [-5, -39, 13, 2, 9],
    [9, -38, 12, 3, 9],
    [22, -35, 11, 2, 9],
  ]) {
    const bld = createBuildingBlock(
      {
        width: bw,
        depth: bd,
        stories,
        roofType: 'flat',
        wallMatKey: 'wallDistant',
        seed: Math.abs(bx * 3 + bz) + 1,
        isDistant: true,
        shopfrontGlow: 'none',
      },
      mats,
    );
    bld.position.set(bx, 0, bz);
    surroundGroup.add(bld);
  }

  // 3 flea market visitors strolling down the bustling central aisle
  const visitors = [
    { rig: createScalePedestrian(mats, true), x: -1.35, baseZ: 3.5, amp: 5.5, speed: 0.24, phase: 0.2, walkP: 0, lastZ: 3.5 },
    { rig: createScalePedestrian(mats, false), x: 1.4, baseZ: -6.5, amp: 6.2, speed: 0.2, phase: 1.8, walkP: 1.4, lastZ: -6.5 },
    { rig: createScalePedestrian(mats, true), x: -0.25, baseZ: -15.5, amp: 4.8, speed: 0.22, phase: 3.3, walkP: 2.6, lastZ: -15.5 },
  ];
  for (const v of visitors) {
    v.rig.position.set(v.x, 0.04, v.baseZ);
    propsGroup.add(v.rig);
  }

  // The middle visitor carries a small paper shopping bag in the right hand
  const shopperRig = visitors[1].rig.userData.pedRig as PedestrianRig;
  const shopBag = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.16, 0.2, 0.1, 0.02), mats.burlapTan));
  shopBag.position.set(0, -0.46, 0.02);
  shopperRig.armR.add(shopBag);

  // Stall vendors minding their tables (left & right rows)
  const vendorL = createScalePedestrian(mats, false);
  vendorL.position.set(-5.75, 0.04, 6.4);
  vendorL.rotation.y = Math.PI * 0.5; // face the aisle (+X)
  const vendorR = createScalePedestrian(mats, true);
  vendorR.position.set(5.75, 0.04, -3.6);
  vendorR.rotation.y = -Math.PI * 0.5; // face the aisle (-X)
  propsGroup.add(vendorL, vendorR);
  const vendorLRig = vendorL.userData.pedRig as PedestrianRig;
  const vendorRRig = vendorR.userData.pedRig as PedestrianRig;

  // A shopper browsing the goods at the left second stall
  const browseShopper = createScalePedestrian(mats, true);
  browseShopper.position.set(-3.55, 0.04, 1.4);
  browseShopper.rotation.y = -Math.PI * 0.5; // face the stall (-X)
  propsGroup.add(browseShopper);
  const browseRig = browseShopper.userData.pedRig as PedestrianRig;

  // =========================================================================
  // 4. LIGHTING RIG (60% Dark Base, 20% Warm Stall Bulbs, 20% Neon Accents)
  // =========================================================================
  const hemi = new THREE.HemisphereLight(0x5260a8, 0x16142a, 0.36);
  const moonKey = new THREE.DirectionalLight(0x8fa4e6, 0.28);
  moonKey.position.set(-16, 26, 14);
  if (!isSoftwareGl) {
    moonKey.castShadow = true;
    moonKey.shadow.mapSize.set(2048, 2048);
    moonKey.shadow.radius = 4.5;
    moonKey.shadow.camera.near = 4;
    moonKey.shadow.camera.far = 76;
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
    [0, 3.2, 4.5, 0xffc660, 17, 17],
    [0, 3.2, -5.5, 0xffc660, 18, 18],
    [0, 3.2, -16.0, 0xffc660, 16, 17],
    [-4.2, 2.8, 0.5, 0xff3aa8, 12, 15],
    [4.2, 2.8, -9.5, 0x22e0ff, 12, 15],
  ]) {
    const pt = new THREE.PointLight(col, int, dist, 1.72);
    pt.position.set(px, py, pz);
    lightsGroup.add(pt);
  }

  // =========================================================================
  // 5. SCALE GRID & WIREFRAMES
  // =========================================================================
  const grid = new THREE.GridHelper(36, 36, 0xff4cb0, 0x283252);
  grid.position.set(0, 0.06, -6);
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

  const update = (dt: number, elapsed: number) => {
    for (let i = 0; i < visitors.length; i++) {
      const v = visitors[i];
      const nextZ = v.baseZ + (Math.tanh(Math.sin(elapsed * v.speed + v.phase) * 2.0) / Math.tanh(2.0)) * v.amp;
      const vz = (nextZ - v.lastZ) / Math.max(dt, 0.001);
      v.lastZ = nextZ;
      v.rig.position.z = nextZ;
      const spd = Math.abs(vz);
      const blend = THREE.MathUtils.clamp(spd / 0.52, 0, 1);
      if (blend > 0.08) {
        v.rig.rotation.y = THREE.MathUtils.lerp(v.rig.rotation.y, vz > 0 ? 0 : Math.PI, Math.min(1, dt * 5));
        v.walkP += spd * dt * 5.0;
      }
      animatePedestrianRig(v.rig, v.walkP, blend, elapsed, v.phase);
    }

    // Stall vendors: idle breathing with occasional tidying / beckoning gestures
    animatePedestrianRig(vendorL, 0, 0, elapsed, 9.2);
    vendorLRig.armR.rotation.x = -0.3 - (0.5 + 0.5 * Math.sin(elapsed * 0.5)) * 0.9;
    vendorLRig.armL.rotation.x = -0.2;
    animatePedestrianRig(vendorR, 0, 0, elapsed, 10.7);
    vendorRRig.armL.rotation.x = -0.3 - (0.5 + 0.5 * Math.sin(elapsed * 0.42 + 1.2)) * 0.8;
    vendorRRig.armR.rotation.x = -0.25;

    // Browsing shopper leaning in, reaching toward the goods then stepping back
    animatePedestrianRig(browseShopper, 0, 0, elapsed, 11.4);
    const lean = 0.5 + 0.5 * Math.sin(elapsed * 0.38 + 0.7);
    browseRig.armR.rotation.x = -0.3 - lean * 1.0;
    browseRig.upperBody.rotation.x = 0.06 + lean * 0.1;
    browseRig.head.rotation.x = 0.1 + lean * 0.12;

    // Overhead bulb strings swaying gently in the night breeze
    for (let i = 0; i < stringBulbs.length; i++) {
      const sb = stringBulbs[i];
      sb.mesh.position.x = sb.baseX + Math.sin(elapsed * 1.1 + sb.phase) * 0.03;
      sb.mesh.position.y = sb.baseY + Math.sin(elapsed * 1.4 + sb.phase * 1.3) * 0.025;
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
    nightBgHex: 0x0b0d26,
    nightFogHex: 0x17153a,
    nightFogDensity: 0.015,
    bloomStrength: 0.27,
    bloomThreshold: 0.87,
  };
}
