import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { DynamicWireframeItem, WorldSceneBundle } from './types';
import {
  addContactShadow,
  animatePedestrianRig,
  buildLayerEdgeWireframes,
  createChamferedBoxGeometry,
  createGableRoofGeometry,
  createScalePedestrian,
  tagMesh,
} from './geometryBuilders';

const SHORE_Y = 1.25;

/**
 * Adds a low-poly mesh (qualityTier: 'low') and a co-located high-polygon twin (qualityTier: 'high')
 * with identical transform, material, shadow flags, and parent group.
 */
function addDualTierMesh(
  parent: THREE.Object3D,
  lowGeo: THREE.BufferGeometry,
  highGeo: THREE.BufferGeometry,
  material: THREE.Material,
  configure?: (mesh: THREE.Mesh) => void,
  tagOptions?: { isEmissive?: boolean; isOverlay?: boolean },
): void {
  const lowMesh = tagMesh(new THREE.Mesh(lowGeo, material), { ...tagOptions, qualityTier: 'low' });
  const highMesh = tagMesh(new THREE.Mesh(highGeo, material), { ...tagOptions, qualityTier: 'high' });
  if (configure) {
    configure(lowMesh);
    configure(highMesh);
  }
  parent.add(lowMesh, highMesh);
}

/**
 * Low-poly rural night sky with deep blue-purple gradient, polygonal stars & thin clouds.
 */
function buildVillageSky(mats: SceneMaterialLibrary): THREE.Group {
  const skyGroup = new THREE.Group();
  const skyGeo = new THREE.SphereGeometry(175, 22, 14);
  const posAttr = skyGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cHorizon = new THREE.Color(0x281e4f);
  const cMid = new THREE.Color(0x161942);
  const cZenith = new THREE.Color(0x0b0d28);
  const tmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const ny = THREE.MathUtils.clamp((posAttr.getY(i) + 12) / 150, 0, 1);
    if (ny < 0.35) tmp.copy(cHorizon).lerp(cMid, ny / 0.35);
    else tmp.copy(cMid).lerp(cZenith, (ny - 0.35) / 0.65);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const skyDome = tagMesh(
    new THREE.Mesh(
      skyGeo,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
    ),
    { isSky: true },
  );
  skyGroup.add(skyDome);

  // Polygonal stars
  const starGeo = new THREE.OctahedronGeometry(0.24, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xe8f0ff, fog: false });
  const stars = new THREE.InstancedMesh(starGeo, starMat, 110);
  const dummy = new THREE.Object3D();
  let s = 31337;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 110; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = 0.2 + rand() * 0.95;
    const r = 132 + rand() * 14;
    dummy.position.set(r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) + 14, r * Math.sin(phi) * Math.sin(theta));
    dummy.scale.setScalar(0.55 + rand() * 1.15);
    dummy.updateMatrix();
    stars.setMatrixAt(i, dummy.matrix);
  }
  stars.instanceMatrix.needsUpdate = true;
  skyGroup.add(stars);

  // Thin flat low-poly cloud blocks
  for (const [cx, cy, cz, cw, ch, cd] of [
    [-36, 36, -92, 28, 1.7, 7],
    [22, 42, -98, 32, 1.9, 8],
    [-8, 30, -84, 20, 1.4, 5],
    [48, 34, -80, 22, 1.5, 6],
  ]) {
    const c = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), mats.cloudBlock), { isSky: true });
    c.position.set(cx, cy, cz);
    skyGroup.add(c);
  }
  return skyGroup;
}

/**
 * Geometric faceted dark-green tree clump (3-5 stacked low-poly canopies on brown trunk).
 */
function createVillageTree(mats: SceneMaterialLibrary, scale = 1, seed = 1): THREE.Group {
  const group = new THREE.Group();
  addDualTierMesh(
    group,
    new THREE.CylinderGeometry(0.14, 0.22, 1.25, 6),
    new THREE.CylinderGeometry(0.14, 0.22, 1.25, 24),
    mats.woodBrown,
    (m) => {
      m.position.y = 0.62;
      m.castShadow = true;
    },
  );

  const cMat = seed % 2 === 0 ? mats.plantLeafGreen : mats.shrubDark;
  const tier1 = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), cMat));
  tier1.position.set(0, 1.55, 0);
  tier1.scale.set(1.1, 0.85, 1.05);
  tier1.castShadow = true;
  const tier2 = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 0), mats.shrubTeal));
  tier2.position.set(0.35, 2.1, -0.2);
  tier2.castShadow = true;
  const tier3 = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), cMat));
  tier3.position.set(-0.32, 2.25, 0.18);
  group.add(tier1, tier2, tier3);

  group.scale.setScalar(scale);
  addContactShadow(group, mats, 2.1, 2.1, 0.015);
  return group;
}

/**
 * Pitched-roof blocky hillside house with warm glowing windows, dark roof tiles,
 * door frame above head (~2.15m), wood eaves & stone plinth.
 */
function createVillageHouse(
  mats: SceneMaterialLibrary,
  w: number,
  d: number,
  h: number,
  isShopShed = false,
): THREE.Group {
  const group = new THREE.Group();
  // Stone foundation plinth
  const plinth = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(w + 0.22, 0.55, d + 0.22, 0.06), mats.stoneEmbankmentDark));
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Main matte wall block
  const wall = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(w, h, d, 0.1), isShopShed ? mats.woodBrown : mats.wallDarkB));
  wall.position.y = 0.52;
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  // Pitched dark tile gable roof
  const roofH = Math.min(2.1, w * 0.34);
  const roof = tagMesh(new THREE.Mesh(createGableRoofGeometry(w, roofH, d, 0.38), mats.roofDark));
  roof.position.y = 0.52 + h - 0.04;
  roof.castShadow = true;
  group.add(roof);

  // Timber ridge beam & door frame (above head height ~2.15m)
  const doorFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.15, 0.18), mats.woodBrown));
  doorFrame.position.set(-w * 0.22, 0.52 + 1.08, d * 0.5 + 0.02);
  const doorGlow = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.88, 0.12), isShopShed ? mats.kioskGlow : mats.windowWarm),
    { isEmissive: true },
  );
  doorGlow.position.set(-w * 0.22, 0.52 + 1.05, d * 0.5 + 0.08);
  group.add(doorFrame, doorGlow);

  if (isShopShed) {
    // Projecting wooden shop awning & counter
    const awning = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.16, 1.1), mats.awningOchre));
    awning.position.set(0, 0.52 + 2.38, d * 0.5 + 0.48);
    awning.rotation.x = 0.22;
    const counter = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.85, 0.55), mats.benchWood));
    counter.position.set(0.35, 0.52 + 0.42, d * 0.5 + 0.28);
    group.add(awning, counter);
  }

  // Warm yellow lit windows (high-saturation dots)
  const winCount = Math.max(1, Math.floor(w / 2.2));
  for (let i = 0; i < winCount; i++) {
    const wx = w * 0.22 + (i - (winCount - 1) * 0.5) * 1.45;
    if (Math.abs(wx - -w * 0.22) < 0.85) continue;
    const win = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.14), mats.windowWarm), {
      isEmissive: true,
    });
    win.position.set(wx, 0.52 + h * 0.56, d * 0.5 + 0.04);
    const frame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.1), mats.woodBrown));
    frame.position.set(wx, 0.52 + h * 0.56, d * 0.5 + 0.02);
    group.add(frame, win);
  }

  // Warm side window on lake-facing flank
  const sideWin = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.72), mats.windowWarm), {
    isEmissive: true,
  });
  sideWin.position.set(-w * 0.5 - 0.03, 0.52 + h * 0.56, 0.2);
  group.add(sideWin);

  // Small chimney block
  const chim = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.3, 0.52), mats.stoneEmbankment));
  chim.position.set(w * 0.28, 0.52 + h + roofH * 0.65, -d * 0.15);
  group.add(chim);

  return group;
}

/**
 * Stone village well with timber canopy roof and bucket.
 */
function createVillageWell(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  addDualTierMesh(
    group,
    new THREE.CylinderGeometry(0.72, 0.78, 0.88, 8),
    new THREE.CylinderGeometry(0.72, 0.78, 0.88, 32),
    mats.stoneEmbankment,
    (m) => {
      m.position.y = 0.44;
      m.castShadow = true;
    },
  );
  addDualTierMesh(
    group,
    new THREE.CylinderGeometry(0.8, 0.8, 0.14, 8),
    new THREE.CylinderGeometry(0.8, 0.8, 0.14, 32),
    mats.stoneEmbankmentDark,
    (m) => {
      m.position.y = 0.92;
    },
  );
  addDualTierMesh(
    group,
    new THREE.CylinderGeometry(0.56, 0.56, 0.06, 8),
    new THREE.CylinderGeometry(0.56, 0.56, 0.06, 32),
    mats.puddleSurface,
    (m) => {
      m.position.y = 0.76;
    },
  );

  for (const px of [-0.66, 0.66]) {
    const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.45, 0.12), mats.woodBrown));
    post.position.set(px, 1.62, 0);
    group.add(post);
  }
  const roof = tagMesh(new THREE.Mesh(createGableRoofGeometry(1.55, 0.65, 1.25, 0.14), mats.roofDark));
  roof.position.y = 2.28;
  group.add(roof);

  const lantern = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.22), mats.neonYellow), {
    isEmissive: true,
  });
  lantern.position.set(0.54, 2.02, 0.18);
  group.add(lantern);

  addContactShadow(group, mats, 1.9, 1.9, 0.015);
  return group;
}

/**
 * Small moored wooden lake rowboat / dinghy with bow lantern.
 */
function createLakeBoat(mats: SceneMaterialLibrary, scale = 1): THREE.Group {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const hull = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.38, 0.52, 3.6, 0.12), mats.woodBrown));
  hull.position.y = -0.14;
  hull.castShadow = true;
  const inner = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.14, 2.95), mats.bargeDeck));
  inner.position.y = 0.14;
  const seat1 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.34), mats.benchWood));
  seat1.position.set(0, 0.3, 0.4);
  const seat2 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.34), mats.benchWood));
  seat2.position.set(0, 0.3, -0.65);
  const bowLamp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.22), mats.neonYellow), {
    isEmissive: true,
  });
  bowLamp.position.set(0, 0.54, 1.48);
  group.add(hull, inner, seat1, seat2, bowLamp);
  group.scale.setScalar(scale);
  return group;
}

/**
 * Builds Scene 08: Hillside Village by the Lake at Night.
 * Terraced slopes curving along a calm night lake, staggered pitched-roof blocky houses,
 * climbing stone steps (below knee), stone well, warm lamp strings climbing the path,
 * foreground stone embankment, wooden boardwalk, small wooden bridge over a side ditch,
 * moored boat + dinghy & fishing posts, planters, shop shed, garden plots, geometric tree clumps,
 * calm GPU-animated lake stretching warm reflections, opposite-bank mountain silhouettes & thin mist.
 */
export function buildVillageWorld(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const rootGroup = new THREE.Group();
  const skyGroup = buildVillageSky(mats);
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
  // 1. CALM ANIMATED NIGHT LAKE (GPU VERTEX SHADER) & TERRACED SHORELINE SLOPES
  // =========================================================================
  const lakeGeo = new THREE.PlaneGeometry(110, 115, 48, 48);
  lakeGeo.rotateX(-Math.PI / 2);
  const lake = tagMesh(new THREE.Mesh(lakeGeo, mats.canalWater));
  lake.position.set(-22, 0, -24);
  lake.receiveShadow = true;
  groundGroup.add(lake);

  // Stone embankment curving along the right shoreline (x = 0..42, z = 18..-48)
  const terraceConfigs = [
    // Tier 0: Waterfront stone embankment (y = SHORE_Y = 1.25)
    { x: 12, y: SHORE_Y, z: -10, w: 22, d: 68, mat: mats.stoneEmbankment },
    // Tier 1: Mid-lower terrace (y = 3.2)
    { x: 18, y: 3.2, z: -12, w: 20, d: 58, mat: mats.grassDark },
    // Tier 2: Mid-upper hillside terrace (y = 5.4)
    { x: 24.5, y: 5.4, z: -15, w: 20, d: 52, mat: mats.grassDark },
    // Tier 3: High village ridge behind (y = 8.0)
    { x: 32, y: 8.0, z: -18, w: 22, d: 56, mat: mats.mountainDark },
  ];
  for (const tc of terraceConfigs) {
    const slab = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(tc.w, tc.y + 0.5, tc.d, 0.18), tc.mat));
    slab.position.set(tc.x, -0.5, tc.z);
    slab.receiveShadow = true;
    slab.castShadow = true;
    groundGroup.add(slab);
  }

  // Stone retaining walls along terrace lips
  for (const [wx, wy, wz, wd] of [
    [8.0, 3.32, -12, 54],
    [14.5, 5.52, -15, 48],
  ]) {
    const wall = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.68, wd), mats.stoneEmbankmentDark));
    wall.position.set(wx, wy, wz);
    wall.castShadow = true;
    groundGroup.add(wall);
  }

  // Foreground Wooden Boardwalk extending along the curved lakeshore (x = 1.2, y = SHORE_Y + 0.08)
  for (let i = 0; i < 34; i++) {
    const pz = 14.5 - i * 1.15;
    const curveX = 1.6 - Math.sin(i * 0.09) * 1.35;
    const plank = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.14, 1.02), mats.woodBrown));
    plank.position.set(curveX, SHORE_Y + 0.07, pz);
    plank.receiveShadow = true;
    groundGroup.add(plank);

    // Timber pilings dipping into the lake edge
    if (i % 3 === 0) {
      addDualTierMesh(
        groundGroup,
        new THREE.CylinderGeometry(0.12, 0.14, SHORE_Y + 0.65, 6),
        new THREE.CylinderGeometry(0.12, 0.14, SHORE_Y + 0.65, 24),
        mats.bargeDeck,
        (m) => {
          m.position.set(curveX - 1.15, SHORE_Y * 0.5 - 0.15, pz);
        },
      );
    }
    // Low lakeside wooden rail + planters along rail
    if (i % 2 === 0 && i < 28) {
      const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.96, 0.11), mats.woodBrown));
      post.position.set(curveX - 1.2, SHORE_Y + 0.56, pz);
      groundGroup.add(post);
      if (i % 6 === 2) {
        const planter = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.34, 0.42), mats.benchWood));
        planter.position.set(curveX - 0.85, SHORE_Y + 0.25, pz);
        const bush = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), mats.plantLeafGreen));
        bush.position.set(curveX - 0.85, SHORE_Y + 0.54, pz);
        propsGroup.add(planter, bush);
      }
    }
  }
  // Continuous top boardwalk rail bar
  const railBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 31.5), mats.benchWood));
  railBar.position.set(-0.32, SHORE_Y + 0.98, -0.5);
  railBar.rotation.y = 0.04;
  groundGroup.add(railBar);

  // Foreground Small Side Ditch & Arched Low-Poly Wooden Bridge crossing it (z = 8.4)
  const ditchWater = tagMesh(
    new THREE.Mesh(new THREE.PlaneGeometry(8.5, 2.2, 6, 4).rotateX(-Math.PI / 2), mats.puddleSurface),
    { isReflection: true },
  );
  ditchWater.position.set(4.5, SHORE_Y + 0.03, 8.6);
  groundGroup.add(ditchWater);

  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(3.8, SHORE_Y + 0.16, 8.6);
  for (let b = -4; b <= 4; b++) {
    const archY = Math.cos((b / 4) * (Math.PI * 0.42)) * 0.38;
    const bPlank = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.12, 0.32), mats.woodBrown));
    bPlank.position.set(0, archY, b * 0.36);
    bPlank.castShadow = true;
    bridgeGroup.add(bPlank);
  }
  for (const bx of [-1.08, 1.08]) {
    for (const bz of [-1.2, 0, 1.2]) {
      const bp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.92, 0.11), mats.woodBrown));
      bp.position.set(bx, 0.46 + (bz === 0 ? 0.34 : 0.12), bz);
      bridgeGroup.add(bp);
    }
    const bRail = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 2.65), mats.benchWood));
    bRail.position.set(bx, 1.08, 0);
    bridgeGroup.add(bRail);
  }
  focalGroup.add(bridgeGroup);

  // =========================================================================
  // 2. CLIMBING STONE STEPS (EACH STEP BELOW KNEE ~0.18m), STONE WELL & LAMP STRINGS
  // =========================================================================
  // Lower staircase climbing from Shore (y=1.25) to Tier 1 (y=3.2) -> 11 steps
  for (let s = 0; s < 11; s++) {
    const sy = SHORE_Y + (s + 1) * 0.18;
    const step = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 2.55), mats.stoneEmbankment));
    step.position.set(4.8 + s * 0.46, sy - 0.09, -1.6 - s * 0.18);
    step.receiveShadow = true;
    focalGroup.add(step);
  }
  // Upper staircase climbing from Tier 1 (y=3.2) to Tier 2 (y=5.4) -> 12 steps
  for (let s = 0; s < 12; s++) {
    const sy = 3.2 + (s + 1) * 0.185;
    const step = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.185, 2.4), mats.stoneEmbankment));
    step.position.set(11.4 + s * 0.46, sy - 0.09, -6.2 - s * 0.22);
    step.receiveShadow = true;
    focalGroup.add(step);
  }

  // Stone village well beside the mid-terrace landing
  const well = createVillageWell(mats);
  well.position.set(10.4, 3.2, -3.4);
  focalGroup.add(well);

  // Warm lamp posts & climbing string lights guiding the eye up the stone steps
  const lampAnchors: THREE.Vector3[] = [
    new THREE.Vector3(2.8, SHORE_Y + 3.2, 4.2),
    new THREE.Vector3(5.6, SHORE_Y + 3.6, -0.8),
    new THREE.Vector3(9.4, 3.2 + 3.4, -3.2),
    new THREE.Vector3(13.6, 3.2 + 3.6, -6.6),
    new THREE.Vector3(17.8, 5.4 + 3.4, -10.4),
  ];
  for (const anc of lampAnchors) {
    const groundY = anc.y - 3.3;
    addDualTierMesh(
      focalGroup,
      new THREE.CylinderGeometry(0.06, 0.08, 3.3, 6),
      new THREE.CylinderGeometry(0.06, 0.08, 3.3, 24),
      mats.woodBrown,
      (m) => {
        m.position.set(anc.x, groundY + 1.65, anc.z);
        m.castShadow = true;
      },
    );
    const lamp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.26), mats.neonYellow), {
      isEmissive: true,
    });
    lamp.position.set(anc.x, anc.y - 0.12, anc.z);
    focalGroup.add(lamp);
  }
  const bulbGeo = new THREE.OctahedronGeometry(0.085, 0);
  for (let i = 0; i < lampAnchors.length - 1; i++) {
    const a = lampAnchors[i];
    const b = lampAnchors[i + 1];
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= 0.48;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    addDualTierMesh(
      focalGroup,
      new THREE.TubeGeometry(curve, 10, 0.018, 4, false),
      new THREE.TubeGeometry(curve, 30, 0.018, 12, false),
      mats.metalPole,
    );
    for (let k = 1; k <= 5; k++) {
      const pt = curve.getPoint(k / 6);
      const bulb = tagMesh(new THREE.Mesh(bulbGeo, mats.neonYellow), { isEmissive: true });
      bulb.position.set(pt.x, pt.y - 0.06, pt.z);
      focalGroup.add(bulb);
    }
  }

  // =========================================================================
  // 3. STAGGERED PITCHED-ROOF HOUSES, SHOP SHED, GARDEN PLOTS & TREE CLUMPS
  // =========================================================================
  const houseSpecs = [
    // Waterside houses & small shop shed on Shore Tier (y = SHORE_Y)
    { x: 5.6, y: SHORE_Y, z: 3.2, w: 4.4, d: 3.8, h: 2.8, rotY: -Math.PI * 0.48, shop: true },
    { x: 5.2, y: SHORE_Y, z: -8.8, w: 4.8, d: 4.2, h: 3.0, rotY: -Math.PI * 0.44, shop: false },
    { x: 4.4, y: SHORE_Y, z: -18.5, w: 4.6, d: 4.0, h: 2.8, rotY: -Math.PI * 0.52, shop: false },
    // Mid-terrace houses (Tier 1, y = 3.2)
    { x: 12.2, y: 3.2, z: 2.6, w: 5.0, d: 4.2, h: 3.1, rotY: -Math.PI * 0.46, shop: false },
    { x: 11.8, y: 3.2, z: -12.4, w: 5.2, d: 4.4, h: 3.2, rotY: -Math.PI * 0.48, shop: false },
    { x: 11.2, y: 3.2, z: -22.2, w: 4.8, d: 4.0, h: 3.0, rotY: -Math.PI * 0.5, shop: false },
    // Upper hillside houses (Tier 2, y = 5.4)
    { x: 19.2, y: 5.4, z: -3.2, w: 5.4, d: 4.4, h: 3.3, rotY: -Math.PI * 0.48, shop: false },
    { x: 18.8, y: 5.4, z: -15.6, w: 5.2, d: 4.4, h: 3.2, rotY: -Math.PI * 0.45, shop: false },
    { x: 18.2, y: 5.4, z: -26.4, w: 5.0, d: 4.2, h: 3.1, rotY: -Math.PI * 0.52, shop: false },
  ];
  for (const hs of houseSpecs) {
    const house = createVillageHouse(mats, hs.w, hs.d, hs.h, hs.shop);
    house.position.set(hs.x, hs.y, hs.z);
    house.rotation.y = hs.rotY;
    focalGroup.add(house);
  }

  // Garden plots & low wooden fences enclosing yards
  for (const [gx, gy, gz] of [
    [10.2, 3.2, 7.2],
    [16.8, 5.4, 2.2],
    [16.4, 5.4, -8.8],
  ]) {
    const soil = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 2.4), mats.soilBrown));
    soil.position.set(gx, gy + 0.07, gz);
    groundGroup.add(soil);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const veg = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), mats.plantLeafGreen));
        veg.position.set(gx - 1.0 + c * 0.65, gy + 0.24, gz - 0.7 + r * 0.7);
        propsGroup.add(veg);
      }
    }
    // Simple wooden fence along front edge
    for (let f = -1.5; f <= 1.5; f += 0.75) {
      const p = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.08), mats.woodBrown));
      p.position.set(gx - 1.65, gy + 0.36, gz + f);
      propsGroup.add(p);
    }
    const bar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 3.1), mats.benchWood));
    bar.position.set(gx - 1.65, gy + 0.55, gz);
    propsGroup.add(bar);
  }

  // Geometric dark-green tree clumps nestled between hillside houses
  for (const [tx, ty, tz, sc, sd] of [
    [8.2, SHORE_Y, -4.4, 1.0, 1],
    [7.8, SHORE_Y, -14.2, 1.15, 2],
    [14.2, 3.2, -7.8, 1.25, 3],
    [13.8, 3.2, -17.6, 1.1, 4],
    [21.6, 5.4, 1.4, 1.35, 5],
    [22.4, 5.4, -9.8, 1.4, 6],
    [21.5, 5.4, -21.2, 1.3, 7],
    [27.5, 8.0, -6.5, 1.65, 8],
    [26.8, 8.0, -18.5, 1.7, 9],
  ]) {
    const tree = createVillageTree(mats, sc, sd);
    tree.position.set(tx, ty, tz);
    propsGroup.add(tree);
  }

  // =========================================================================
  // 4. MOORED SMALL BOAT, DINGHY, FISHING POSTS, LAKE REFLECTIONS & DISTANT MOUNTAINS
  // =========================================================================
  const mooredBoat = createLakeBoat(mats, 1.12);
  mooredBoat.position.set(-2.4, 0, 4.4);
  mooredBoat.rotation.y = 0.25;
  focalGroup.add(mooredBoat);

  const mooredDinghy = createLakeBoat(mats, 0.76);
  mooredDinghy.position.set(-3.2, 0, -5.8);
  mooredDinghy.rotation.y = -0.18;
  propsGroup.add(mooredDinghy);

  // Wooden fishing posts sticking out of shallow water near the shore
  for (const [px, pz, ph] of [
    [-1.4, 7.6, 1.85],
    [-2.6, 1.2, 1.65],
    [-2.0, -2.4, 1.75],
    [-2.8, -9.2, 1.8],
    [-2.2, -14.8, 1.6],
  ]) {
    addDualTierMesh(
      propsGroup,
      new THREE.CylinderGeometry(0.08, 0.1, ph, 6),
      new THREE.CylinderGeometry(0.08, 0.1, ph, 24),
      mats.woodBrown,
      (m) => {
        m.position.set(px, ph * 0.5 - 0.2, pz);
      },
    );
  }

  // Long vertical lake reflection bands (GPU vertex + fragment ripple distortion!)
  for (const [rx, rz, rw, rl, mat] of [
    [-2.4, 4.2, 1.8, 9.5, mats.waterReflWarm],
    [-4.8, -1.2, 2.2, 13.5, mats.waterReflWarm],
    [-6.5, -7.8, 2.4, 15.0, mats.waterReflWarm],
    [-8.2, -15.5, 2.6, 16.5, mats.waterReflWarm],
    [-11.5, -23.0, 2.8, 18.0, mats.waterReflWarm],
    [-16.0, -32.0, 3.0, 20.0, mats.waterReflCold],
  ] as const) {
    const rGeo = new THREE.PlaneGeometry(rw, rl, 4, 18);
    rGeo.rotateX(-Math.PI / 2);
    const r = tagMesh(new THREE.Mesh(rGeo, mat), { isReflection: true });
    r.position.set(rx, 0.075, rz);
    r.renderOrder = 2;
    groundGroup.add(r);
  }

  // Opposite-bank geometric mountain silhouettes & thin mist over distant lake
  for (const [mx, mz, mr, mh] of [
    [-42, -56, 20, 16],
    [-22, -64, 24, 21],
    [2, -68, 26, 24],
    [-58, -36, 18, 14],
    [-64, -12, 22, 17],
  ]) {
    addDualTierMesh(
      surroundGroup,
      new THREE.ConeGeometry(mr, mh, 5),
      new THREE.ConeGeometry(mr, mh, 28),
      mats.mountainDark,
      (m) => {
        m.position.set(mx, mh * 0.5 - 1.2, mz);
        m.rotation.y = mx * 0.15;
      },
    );
  }
  for (const [mx, my, mz, mw, mh] of [
    [-22, 3.0, -44, 42, 9.5],
    [-40, 3.6, -28, 36, 9.0],
  ]) {
    const mist = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), mats.mistPurple), { isOverlay: true });
    mist.position.set(mx, my, mz);
    mist.rotation.y = 0.42;
    mist.renderOrder = 3;
    surroundGroup.add(mist);
  }

  // Scale reference villager strolling calmly along the boardwalk
  const villager = createScalePedestrian(mats, false);
  villager.position.set(1.8, SHORE_Y + 0.14, 1.5);
  propsGroup.add(villager);

  // =========================================================================
  // 5. SOFT RURAL NIGHT LIGHTING RIG (60% Dark Base, 25% Warm Yellow, 15% Accents)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0x5b6ec0, 0x262044, 0.54);
  hemiLight.position.set(0, 40, 0);
  lightsGroup.add(hemiLight);

  const moonLight = new THREE.DirectionalLight(0x96aef4, 0.38);
  moonLight.position.set(-26, 30, -20);
  moonLight.target.position.set(8, 2, -6);
  if (!isSoftwareGl) {
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(2048, 2048);
    moonLight.shadow.radius = 4.5;
    moonLight.shadow.camera.near = 6;
    moonLight.shadow.camera.far = 92;
    const d = 30;
    moonLight.shadow.camera.left = -d;
    moonLight.shadow.camera.right = d;
    moonLight.shadow.camera.top = d;
    moonLight.shadow.camera.bottom = -d;
    moonLight.shadow.bias = -0.0005;
    moonLight.shadow.normalBias = 0.036;
  }
  const softBounce = new THREE.DirectionalLight(0x6c7bd0, 0.2);
  softBounce.position.set(24, 14, 22);
  lightsGroup.add(moonLight, moonLight.target, softBounce);

  // Warm yellow village lamp pools ascending the shoreline & hillside steps
  const warmLights: Array<[number, number, number, number]> = [
    [2.6, SHORE_Y + 3.0, 3.6, 17],
    [8.8, 5.6, -3.4, 18],
    [15.8, 8.2, -9.8, 17],
    [-2.4, 1.6, 4.6, 11],
  ];
  for (const [lx, ly, lz, inten] of warmLights) {
    const pt = new THREE.PointLight(0xffc952, inten, 17, 1.75);
    pt.position.set(lx, ly, lz);
    lightsGroup.add(pt);
  }

  // Scale grid & wireframes
  const gridHelper = new THREE.GridHelper(44, 44, 0xf2c14e, 0x304075);
  gridHelper.position.set(8, SHORE_Y + 0.04, -6);
  (gridHelper.material as THREE.Material).transparent = true;
  (gridHelper.material as THREE.Material).opacity = 0.3;
  scaleGridGroup.add(gridHelper);
  scaleGridGroup.visible = false;

  const dynamicWireframes: DynamicWireframeItem[] = [];
  buildLayerEdgeWireframes(focalGroup, wireframeGroup, dynamicWireframes, 'focal', mats.wireframeLine);
  buildLayerEdgeWireframes(groundGroup, wireframeGroup, dynamicWireframes, 'ground', mats.wireframeLine);
  buildLayerEdgeWireframes(propsGroup, wireframeGroup, dynamicWireframes, 'props', mats.wireframeLine);
  buildLayerEdgeWireframes(surroundGroup, wireframeGroup, dynamicWireframes, 'surround', mats.wireframeLine);
  wireframeGroup.visible = false;

  let walkPhase = 0;
  let lastZ = 1.5;

  const update = (dt: number, elapsed: number) => {
    // 1. Gentle rhythmic lake bobbing on moored boat & dinghy
    mooredBoat.position.y = Math.sin(elapsed * 1.15) * 0.055;
    mooredBoat.rotation.z = Math.sin(elapsed * 0.85) * 0.025;
    mooredBoat.rotation.x = Math.cos(elapsed * 0.95) * 0.015;

    mooredDinghy.position.y = Math.sin(elapsed * 1.35 + 1.4) * 0.06;
    mooredDinghy.rotation.z = Math.sin(elapsed * 1.05 + 0.7) * 0.032;

    // 2. Villager strolling along the wooden boardwalk
    const raw = Math.sin(elapsed * 0.24);
    const eased = Math.tanh(raw * 2.0) / Math.tanh(2.0);
    const targetZ = 1.5 + eased * 4.2;
    const vz = (targetZ - lastZ) / Math.max(dt, 0.001);
    const spd = Math.abs(vz);
    lastZ = targetZ;
    villager.position.z = targetZ;
    const blend = THREE.MathUtils.clamp(spd / 0.45, 0, 1);
    if (blend > 0.08) {
      villager.rotation.y = THREE.MathUtils.lerp(villager.rotation.y, vz > 0 ? 0 : Math.PI, Math.min(1, dt * 4));
      walkPhase += spd * dt * 5.2;
    } else {
      villager.rotation.y = THREE.MathUtils.lerp(villager.rotation.y, -Math.PI * 0.5, Math.min(1, dt * 3));
    }
    animatePedestrianRig(villager, walkPhase, blend, elapsed, 2.2);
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
    nightBgHex: 0x121330,
    nightFogHex: 0x1e1a44,
    nightFogDensity: 0.0115,
    bloomStrength: 0.28,
    bloomThreshold: 0.93,
  };
}
