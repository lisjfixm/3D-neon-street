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
import {
  addGroundReflectionBand,
  buildNeonNightSky,
  createFacetedShrub,
  createFacetedTree,
  createNeonLampPost,
  createNoticeBoardBlock,
  createWoodBench,
} from './neonSceneHelpers';
import { createSmallPlanterPot } from './microDetails';

const STORY_H = 3.6;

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
 * Builds a 2- to 3-story blocky school classroom wing with recessed exterior corridors,
 * waist/chest corridor railings, neon rail strips, uniform window grids (sparse warm lights),
 * and a head-clearing entrance door frame (2.45m).
 */
function createClassroomWing(
  mats: SceneMaterialLibrary,
  options: {
    width: number;
    depth: number;
    stories: number;
    neonMat: THREE.MeshStandardMaterial;
    includeEntrance?: boolean;
    seed?: number;
  },
): THREE.Group {
  const g = new THREE.Group();
  const { width, depth, stories, neonMat, includeEntrance = false, seed = 7 } = options;
  const totalH = stories * STORY_H;

  // Main classroom block
  const body = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(width, totalH, depth, 0.14), mats.wallDarkA),
  );
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Roof parapet & stairwell penthouse block
  const parapet = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(width + 0.24, 0.56, depth + 0.24, 0.08), mats.roofDark),
  );
  parapet.position.y = totalH - 0.06;
  g.add(parapet);

  // Exterior cantilevered corridor slabs + railings on upper floors (facing +Z)
  for (let s = 1; s < stories; s++) {
    const floorY = s * STORY_H;
    const corridorSlab = tagMesh(
      new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.26, 1.55), mats.stoneEmbankmentDark),
    );
    corridorSlab.position.set(0, floorY, depth * 0.5 + 0.72);
    corridorSlab.castShadow = true;
    corridorSlab.receiveShadow = true;
    g.add(corridorSlab);

    // Corridor railing wall + slim dark metal top rail + neon accent strip
    const railLow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.74, 0.12), mats.wallDarkC));
    railLow.position.set(0, floorY + 0.5, depth * 0.5 + 1.44);
    const railTop = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 0.08, 0.14), mats.metalPole));
    railTop.position.set(0, floorY + 1.02, depth * 0.5 + 1.44);
    const neonStrip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(width - 0.6, 0.07, 0.08), neonMat), {
      isEmissive: true,
    });
    neonStrip.position.set(0, floorY + 0.9, depth * 0.5 + 1.52);
    g.add(railLow, railTop, neonStrip);

    // Slim corridor ceiling light blocks
    const cols = Math.max(3, Math.floor(width / 4.2));
    for (let i = 0; i < cols; i++) {
      const lx = -width * 0.38 + (i / Math.max(1, cols - 1)) * (width * 0.76);
      const colPost = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, STORY_H, 0.18), mats.wallDarkB));
      colPost.position.set(lx, floorY - STORY_H * 0.5, depth * 0.5 + 1.38);
      g.add(colPost);

      if ((i + s + seed) % 2 === 0) {
        const lamp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.09, 0.22), mats.windowWarm), {
          isEmissive: true,
        });
        lamp.position.set(lx, floorY - 0.16, depth * 0.5 + 0.75);
        g.add(lamp);
      }
    }
  }

  // Uniform classroom window grids across all stories (sparse warm yellow lit squares)
  const bayCount = Math.max(4, Math.floor((width - 2.2) / 2.65));
  for (let s = 0; s < stories; s++) {
    const winY = s * STORY_H + 1.85;
    for (let b = 0; b < bayCount; b++) {
      const wx = -width * 0.42 + (b / Math.max(1, bayCount - 1)) * (width * 0.84);
      // Leave central ground bay open for entrance canopy when requested
      if (includeEntrance && s === 0 && Math.abs(wx) < 2.3) continue;

      const hash = (b * 17 + s * 31 + seed * 13) % 11;
      const isLit = hash === 1 || hash === 4 || hash === 8;
      const winFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.42, 0.14), mats.metalPole));
      winFrame.position.set(wx, winY, depth * 0.5 + 0.02);
      const winPane = tagMesh(
        new THREE.Mesh(
          new THREE.BoxGeometry(1.56, 1.24, 0.18),
          isLit ? mats.windowWarm : mats.windowDark,
        ),
        { isEmissive: isLit },
      );
      winPane.position.set(wx, winY, depth * 0.5 + 0.04);

      // Clean grid mullion bars
      const mulV = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.28, 0.21), mats.metalPole));
      mulV.position.set(wx, winY, depth * 0.5 + 0.05);
      const mulH = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.21), mats.metalPole));
      mulH.position.set(wx, winY, depth * 0.5 + 0.05);
      g.add(winFrame, winPane, mulV, mulH);
    }
  }

  // Head-clearing entrance porch & warm glowing vestibule (door frame 2.45m > 1.24m person)
  if (includeEntrance) {
    const canopy = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(4.4, 0.34, 2.2, 0.06), mats.wallDarkC),
    );
    canopy.position.set(0, 2.85, depth * 0.5 + 1.05);
    canopy.castShadow = true;

    const canopyNeon = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 0.09), mats.neonCyan), {
      isEmissive: true,
    });
    canopyNeon.position.set(0, 3.04, depth * 0.5 + 2.16);

    const doorFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.55, 0.22), mats.metalPole));
    doorFrame.position.set(0, 1.28, depth * 0.5 + 0.04);
    const doorGlass = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.48, 2.38, 0.26), mats.windowWarm), {
      isEmissive: true,
    });
    doorGlass.position.set(0, 1.22, depth * 0.5 + 0.06);

    // Abstract geometric clock/emblem block above entrance (strictly NO text)
    addDualTierMesh(
      g,
      new THREE.CylinderGeometry(0.58, 0.58, 0.16, 8),
      new THREE.CylinderGeometry(0.58, 0.58, 0.16, 32),
      mats.metalPole,
      (m) => {
        m.rotation.x = Math.PI / 2;
        m.position.set(0, totalH - 1.15, depth * 0.5 + 1.54);
      },
    );
    addDualTierMesh(
      g,
      new THREE.CylinderGeometry(0.46, 0.46, 0.2, 8),
      new THREE.CylinderGeometry(0.46, 0.46, 0.2, 32),
      mats.warmWhiteGlow,
      (m) => {
        m.rotation.x = Math.PI / 2;
        m.position.set(0, totalH - 1.15, depth * 0.5 + 1.56);
      },
      { isEmissive: true },
    );

    g.add(canopy, canopyNeon, doorFrame, doorGlass);
  }

  return g;
}

/**
 * Low-poly basketball hoop block with slim dark pole, pale glass backboard, and orange rim.
 */
function createBasketballHoop(mats: SceneMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const base = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.66, 0.42, 0.66, 0.04), mats.stoneEmbankmentDark));
  base.castShadow = true;

  const pole = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.35, 0.16), mats.metalPole));
  pole.position.set(0, 1.68, 0);
  pole.castShadow = true;

  const arm = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.92), mats.metalPole));
  arm.position.set(0, 3.22, 0.42);

  const boardFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.12, 0.09), mats.metalPole));
  boardFrame.position.set(0, 3.26, 0.86);
  const boardFace = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.96, 0.12), mats.glassPaleBlue));
  boardFace.position.set(0, 3.26, 0.87);

  addDualTierMesh(
    g,
    new THREE.TorusGeometry(0.26, 0.032, 5, 10),
    new THREE.TorusGeometry(0.26, 0.032, 16, 36),
    mats.neonOrange,
    (m) => {
      m.rotation.x = Math.PI / 2;
      m.position.set(0, 2.94, 1.18);
    },
    { isEmissive: true },
  );

  addDualTierMesh(
    g,
    new THREE.CylinderGeometry(0.24, 0.15, 0.42, 7, 1, true),
    new THREE.CylinderGeometry(0.24, 0.15, 0.42, 28, 1, true),
    mats.ceramicCream,
    (m) => {
      m.position.set(0, 2.72, 1.18);
    },
  );

  g.add(base, pole, arm, boardFrame, boardFace);
  addContactShadow(g, mats, 1.2, 1.2, 0.015);
  return g;
}

/**
 * Builds Scene 13: Neon School Courtyard at Night.
 */
export function buildCourtyardWorld(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const rootGroup = new THREE.Group();
  const skyGroup = buildNeonNightSky(mats, { seed: 131 });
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
  // 1. COURTYARD GROUND, LEADING WALKWAY & BASKETBALL COURT BLOCK
  // =========================================================================
  const outerGroundGeo = new THREE.PlaneGeometry(140, 140);
  outerGroundGeo.rotateX(-Math.PI / 2);
  const outerGround = tagMesh(new THREE.Mesh(outerGroundGeo, mats.sidewalkDark));
  outerGround.position.set(0, -0.02, -16);
  outerGround.receiveShadow = true;
  groundGroup.add(outerGround);

  // Main courtyard matte paved slab
  const plazaSlab = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(34, 0.12, 38, 0.05), mats.pavement),
  );
  plazaSlab.position.set(0, -0.08, -6);
  plazaSlab.receiveShadow = true;
  groundGroup.add(plazaSlab);

  // Foreground paved walkway leading straight into the courtyard (leading line)
  const walkway = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.06, 26), mats.sidewalk));
  walkway.position.set(-4.2, 0.02, 1.2);
  walkway.receiveShadow = true;
  groundGroup.add(walkway);

  // Stone paving joints along walkway
  for (let wz = 12.5; wz >= -10.5; wz -= 2.2) {
    const seam = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.02, 0.08), mats.curb));
    seam.position.set(-4.2, 0.052, wz);
    groundGroup.add(seam);
  }

  // Midground basketball court block on center-right
  const courtSlab = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.06, 15.8), mats.rooftopCementAlt));
  courtSlab.position.set(5.4, 0.03, -4.4);
  courtSlab.receiveShadow = true;
  groundGroup.add(courtSlab);

  // Crisp court markings (boundary, center line, center ring, painted keys)
  const lineMat = mats.crosswalk;
  for (const [lx, lz, lw, ld] of [
    [5.4, 3.2, 10.6, 0.12],
    [5.4, -12.0, 10.6, 0.12],
    [0.1, -4.4, 0.12, 15.2],
    [10.7, -4.4, 0.12, 15.2],
    [5.4, -4.4, 10.6, 0.12],
  ]) {
    const ln = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(lw, 0.015, ld), lineMat));
    ln.position.set(lx, 0.068, lz);
    groundGroup.add(ln);
  }
  addDualTierMesh(
    groundGroup,
    new THREE.RingGeometry(1.45, 1.58, 12),
    new THREE.RingGeometry(1.45, 1.58, 36),
    lineMat,
    (m) => {
      m.rotation.x = -Math.PI / 2;
      m.position.set(5.4, 0.072, -4.4);
    },
  );

  // Simplified ground reflections from corridor warm lights & neon strips
  addGroundReflectionBand(groundGroup, -4.2, 0.058, 5.2, 2.2, 5.6, mats.reflWarm);
  addGroundReflectionBand(groundGroup, -2.6, 0.058, -3.5, 2.4, 6.4, mats.reflMagenta);
  addGroundReflectionBand(groundGroup, 4.8, 0.072, -2.5, 2.8, 7.2, mats.reflCyan);
  addGroundReflectionBand(groundGroup, 1.4, 0.068, -9.2, 2.4, 5.4, mats.reflWarm);

  // =========================================================================
  // 2. ENCLOSING 2- TO 3-STORY CLASSROOM BUILDINGS + PLAYGROUND FENCE
  // =========================================================================
  // Back 3-story main classroom wing (facing +Z across the courtyard)
  const mainWing = createClassroomWing(mats, {
    width: 26.0,
    depth: 7.4,
    stories: 3,
    neonMat: mats.neonMagenta,
    includeEntrance: true,
    seed: 13,
  });
  mainWing.position.set(1.0, 0, -20.2);
  focalGroup.add(mainWing);

  // Left 2-story classroom wing (enclosing the courtyard on -X)
  const leftWing = createClassroomWing(mats, {
    width: 20.4,
    depth: 6.4,
    stories: 2,
    neonMat: mats.neonCyan,
    includeEntrance: false,
    seed: 29,
  });
  leftWing.position.set(-14.6, 0, -7.2);
  leftWing.rotation.y = Math.PI / 2;
  focalGroup.add(leftWing);

  // Basketball hoops on both ends of midground court
  const hoopFar = createBasketballHoop(mats);
  hoopFar.position.set(5.4, 0.06, -12.4);
  focalGroup.add(hoopFar);

  const hoopNear = createBasketballHoop(mats);
  hoopNear.position.set(5.4, 0.06, 3.6);
  hoopNear.rotation.y = Math.PI;
  focalGroup.add(hoopNear);

  // Playground chain-link style perimeter fence enclosing right side of basketball court
  for (let fz = 4.6; fz >= -13.4; fz -= 3.0) {
    const fPost = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.9, 0.11), mats.metalPole));
    fPost.position.set(12.2, 1.45, fz);
    fPost.castShadow = true;
    focalGroup.add(fPost);
  }
  for (const fy of [0.5, 1.45, 2.82]) {
    const fBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 18.2), mats.metalPole));
    fBar.position.set(12.2, fy, -4.4);
    focalGroup.add(fBar);
  }
  // Neon cyan & magenta accent bars along playground fence top
  const fenceNeonA = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 8.2), mats.neonCyan), {
    isEmissive: true,
  });
  fenceNeonA.position.set(12.16, 2.62, -0.4);
  const fenceNeonB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 8.2), mats.neonMagenta), {
    isEmissive: true,
  });
  fenceNeonB.position.set(12.16, 2.62, -9.2);
  focalGroup.add(fenceNeonA, fenceNeonB);

  // =========================================================================
  // 3. FOREGROUND & MIDGROUND PROPS: BENCH, BULLETIN BOARD, SHRUBS, TREES, LAMPS, STUDENTS
  // =========================================================================
  // Foreground bulletin board (no text) & wooden bench framing the walkway
  const bulletin = createNoticeBoardBlock(mats, mats.neonMagenta);
  bulletin.position.set(-7.1, 0.04, 7.6);
  bulletin.rotation.y = 0.42;
  propsGroup.add(bulletin);

  const fgBench = createWoodBench(mats, 2.1);
  fgBench.position.set(-0.6, 0.04, 8.4);
  fgBench.rotation.y = -Math.PI * 0.5;
  propsGroup.add(fgBench);

  const midBench = createWoodBench(mats, 2.0);
  midBench.position.set(-7.6, 0.04, -1.6);
  midBench.rotation.y = Math.PI * 0.5;
  propsGroup.add(midBench);

  // Foreground geometric shrubs lining walkway edges
  for (const [sx, sz, sc] of [
    [-7.6, 10.6, 1.1],
    [-6.9, 5.1, 0.9],
    [-1.1, 10.8, 1.0],
    [1.8, 7.8, 1.15],
    [-8.4, 2.6, 0.95],
  ]) {
    const sh = createFacetedShrub(mats, sc);
    sh.position.set(sx, 0.04, sz);
    propsGroup.add(sh);
  }

  // Faceted dark green tree clumps around courtyard edges & behind fence
  for (const [tx, tz, sc, v] of [
    [14.4, 3.4, 1.25, 0],
    [15.2, -4.8, 1.38, 1],
    [14.2, -12.6, 1.2, 0],
    [-10.4, 8.6, 1.3, 1],
    [-9.8, -14.2, 1.15, 0],
    [12.8, -16.8, 1.25, 1],
  ]) {
    const tree = createFacetedTree(mats, sc, v);
    tree.position.set(tx, 0.02, tz);
    propsGroup.add(tree);
  }

  // Courtyard lamp posts with magenta & cyan neon strips
  for (const [lx, lz, rot, nMat] of [
    [-6.6, 6.2, 0, mats.neonCyan],
    [-1.6, 1.8, Math.PI, mats.neonMagenta],
    [-6.6, -7.2, 0, mats.neonMagenta],
    [11.4, 2.4, Math.PI, mats.neonCyan],
    [11.4, -10.8, Math.PI, mats.neonOrange],
  ] as Array<[number, number, number, THREE.MeshStandardMaterial]>) {
    const lamp = createNeonLampPost(mats, 4.6, nMat);
    lamp.position.set(lx, 0.04, lz);
    lamp.rotation.y = rot;
    propsGroup.add(lamp);
  }

  // Orange spare basketball resting on the court sideline (the live match ball is driven by the basketball act)
  const ball = tagMesh(new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 0), mats.lifebuoyOrange));
  ball.userData.isDynamic = true;
  ball.castShadow = true;
  ball.position.set(8.7, 0.18, 2.7);
  propsGroup.add(ball);

  // Two night campus figures (1.24m = 1/3 story) strolling calmly along the walkway
  const walkerA = createScalePedestrian(mats, true);
  walkerA.position.set(-4.6, 0.05, 4.2);
  const walkerB = createScalePedestrian(mats, false);
  walkerB.position.set(-3.1, 0.05, -6.2);
  propsGroup.add(walkerA, walkerB);

  // Extra static furnishings: planters flanking the main wing entrance forecourt,
  // kept off the walkway (-6.3..-2.1) and clear of the basketball court slab.
  const courtPlanterL = createSmallPlanterPot(mats, true);
  courtPlanterL.position.set(-7.5, 0.04, -16.8);
  courtPlanterL.rotation.y = 0.3;
  propsGroup.add(courtPlanterL);

  const courtPlanterR = createSmallPlanterPot(mats, false);
  courtPlanterR.position.set(8.0, 0.04, -16.8);
  courtPlanterR.rotation.y = -0.5;
  propsGroup.add(courtPlanterR);

  // Distant low-poly campus/neighborhood silhouette blocks fading into deep haze
  for (const [bx, bz, bw, bh, bd] of [
    [-26, -34, 14, 15, 10],
    [-6, -38, 18, 19, 10],
    [18, -36, 15, 14, 10],
    [28, -14, 12, 13, 16],
    [-28, -10, 11, 12, 18],
  ]) {
    const dist = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mats.wallDistant));
    dist.position.set(bx, bh * 0.5, bz);
    surroundGroup.add(dist);
  }

  // =========================================================================
  // 4. LIGHTING RIG (60% Dark Base, 20% Warm Yellow Key, 20% Neon Accents)
  // =========================================================================
  const hemi = new THREE.HemisphereLight(0x5264a8, 0x16142a, 0.36);
  const moonKey = new THREE.DirectionalLight(0x8fa8e8, 0.32);
  moonKey.position.set(-18, 28, 14);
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

  // Warm yellow key pools along corridor & courtyard lamps
  for (const [px, py, pz, col, int, dist] of [
    [1.0, 3.8, -14.2, 0xffc666, 18, 19],
    [-9.2, 4.2, -5.0, 0xffc666, 15, 17],
    [-4.2, 4.5, 4.8, 0xffca6e, 14, 15],
    [5.4, 5.2, -4.4, 0x26d8ff, 12, 17],
    [-1.4, 3.6, -12.8, 0xff3aa8, 12, 16],
  ]) {
    const pt = new THREE.PointLight(col, int, dist, 1.72);
    pt.position.set(px, py, pz);
    lightsGroup.add(pt);
  }

  // =========================================================================
  // 5. SCALE GRID & WIREFRAMES
  // =========================================================================
  const grid = new THREE.GridHelper(36, 36, 0x00e8ff, 0x293252);
  grid.position.set(0, 0.09, -4);
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.3;
  scaleGridGroup.add(grid);
  scaleGridGroup.visible = false;

  const dynamicWireframes: DynamicWireframeItem[] = [];
  buildLayerEdgeWireframes(focalGroup, wireframeGroup, dynamicWireframes, 'focal', mats.wireframeLine);
  buildLayerEdgeWireframes(groundGroup, wireframeGroup, dynamicWireframes, 'ground', mats.wireframeLine);
  buildLayerEdgeWireframes(propsGroup, wireframeGroup, dynamicWireframes, 'props', mats.wireframeLine);
  buildLayerEdgeWireframes(surroundGroup, wireframeGroup, dynamicWireframes, 'surround', mats.wireframeLine);
  wireframeGroup.visible = false;

  let walkPhaseA = 0;
  let walkPhaseB = 1.6;
  let lastZA = 4.2;
  let lastZB = -6.2;

  const update = (dt: number, elapsed: number) => {
    // 1. Calm campus pedestrian strolling up and down the paved walkway
    const tA = Math.tanh(Math.sin(elapsed * 0.24) * 2.0) / Math.tanh(2.0);
    const nextZA = 1.5 + tA * 6.8;
    const vzA = (nextZA - lastZA) / Math.max(dt, 0.001);
    lastZA = nextZA;
    walkerA.position.z = nextZA;
    const spdA = Math.abs(vzA);
    const blendA = THREE.MathUtils.clamp(spdA / 0.55, 0, 1);
    if (blendA > 0.08) {
      walkerA.rotation.y = THREE.MathUtils.lerp(walkerA.rotation.y, vzA > 0 ? 0 : Math.PI, Math.min(1, dt * 5));
      walkPhaseA += spdA * dt * 5.0;
    }
    animatePedestrianRig(walkerA, walkPhaseA, blendA, elapsed, 0.4);

    // 2. Second figure near courtyard center
    const tB = Math.tanh(Math.cos(elapsed * 0.2) * 2.0) / Math.tanh(2.0);
    const nextZB = -6.2 + tB * 4.2;
    const vzB = (nextZB - lastZB) / Math.max(dt, 0.001);
    lastZB = nextZB;
    walkerB.position.z = nextZB;
    const spdB = Math.abs(vzB);
    const blendB = THREE.MathUtils.clamp(spdB / 0.55, 0, 1);
    if (blendB > 0.08) {
      walkerB.rotation.y = THREE.MathUtils.lerp(walkerB.rotation.y, vzB > 0 ? 0 : Math.PI, Math.min(1, dt * 5));
      walkPhaseB += spdB * dt * 5.0;
    }
    animatePedestrianRig(walkerB, walkPhaseB, blendB, elapsed, 2.2);

    // 3. Subtle basketball idle roll/bob on the court
    ball.position.x = 4.6 + Math.sin(elapsed * 0.55) * 0.28;
    ball.rotation.z = -Math.sin(elapsed * 0.55) * 1.4;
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
    nightFogHex: 0x16163b,
    nightFogDensity: 0.0155,
    bloomStrength: 0.26,
    bloomThreshold: 0.88,
  };
}
