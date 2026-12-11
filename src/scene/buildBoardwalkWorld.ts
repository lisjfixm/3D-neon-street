import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { DynamicWireframeItem, WorldSceneBundle } from './types';
import {
  addContactShadow,
  addSkyMoonCloudsBirds,
  animatePedestrianRig,
  buildLayerEdgeWireframes,
  createChamferedBoxGeometry,
  createScalePedestrian,
  tagMesh,
} from './geometryBuilders';
import { createSmallPlanterPot } from './microDetails';

const DECK_Y = 2.0;
const WALKWAY_W = 6.2;

type DualTierTagOptions = {
  isEmissive?: boolean;
  isReflection?: boolean;
  isSky?: boolean;
  isOverlay?: boolean;
};

/**
 * Adds a Version 1 low-poly curved mesh (`qualityTier: 'low'`) paired with a
 * co-located Version 2 cinema-grade high-poly twin (`qualityTier: 'high'`)
 * sharing identical transform, material, shadow flags, and parent group.
 */
function addDualTierCurvedMesh(
  parent: THREE.Object3D,
  lowGeo: THREE.BufferGeometry,
  highGeo: THREE.BufferGeometry,
  material: THREE.Material,
  configure?: (mesh: THREE.Mesh) => void,
  tagOptions: DualTierTagOptions = {},
): THREE.Mesh {
  const lowMesh = tagMesh(new THREE.Mesh(lowGeo, material), {
    ...tagOptions,
    qualityTier: 'low',
  });
  const highMesh = tagMesh(new THREE.Mesh(highGeo, material), {
    ...tagOptions,
    qualityTier: 'high',
  });
  if (configure) {
    configure(lowMesh);
    configure(highMesh);
  }
  parent.add(lowMesh, highMesh);
  return lowMesh;
}

/**
 * Deep blue-to-purple coastal night sky with stars, high round moon, thin clouds, and gliding seabirds.
 */
function buildSeasideSky(mats: SceneMaterialLibrary): {
  skyGroup: THREE.Group;
  birds: THREE.Group[];
} {
  const skyGroup = new THREE.Group();

  const skyGeo = new THREE.SphereGeometry(195, 24, 16);
  const posAttr = skyGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cHorizon = new THREE.Color(0x281e54);
  const cMid = new THREE.Color(0x161a48);
  const cZenith = new THREE.Color(0x090c26);
  const tmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const ny = THREE.MathUtils.clamp((posAttr.getY(i) + 12) / 165, 0, 1);
    if (ny < 0.34) tmp.copy(cHorizon).lerp(cMid, ny / 0.34);
    else tmp.copy(cMid).lerp(cZenith, (ny - 0.34) / 0.66);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  skyGroup.add(
    tagMesh(
      new THREE.Mesh(
        skyGeo,
        new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
      ),
      { isSky: true },
    ),
  );

  // Sparse coastal stars
  const starGeo = new THREE.BufferGeometry();
  const starCount = 190;
  const starPos = new Float32Array(starCount * 3);
  let seed = 8243;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < starCount; i++) {
    const theta = rnd() * Math.PI * 2;
    const phi = 0.1 + rnd() * 0.72;
    const r = 172;
    starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
    starPos[i * 3 + 1] = Math.sin(phi) * r + 14;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  skyGroup.add(
    new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xe6eeff, size: 1.05, sizeAttenuation: true, fog: false }),
    ),
  );

  // High round cold moon & thin flat clouds
  addSkyMoonCloudsBirds(skyGroup, mats, {
    moonPos: [20, 44, -124],
    moonRadius: 5.0,
    includeBirds: false,
  });

  // Animated triangular seabird silhouettes gliding across the sea sky
  const birds: THREE.Group[] = [];
  const birdConfigs: Array<[number, number, number, number]> = [
    [-16, 15.5, -52, 1.05],
    [-12.5, 16.8, -56, 0.88],
    [-19.5, 14.6, -59, 0.92],
    [14, 18.2, -66, 0.84],
    [17.8, 17.0, -70, 0.76],
  ];
  for (const [bx, by, bz, sc] of birdConfigs) {
    const bird = new THREE.Group();
    const wingL = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.05, 3), mats.wallForeground), {
      isSky: true,
    });
    wingL.rotation.z = Math.PI * 0.43;
    wingL.position.set(-0.4, 0.08, 0);
    const wingR = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.05, 3), mats.wallForeground), {
      isSky: true,
    });
    wingR.rotation.z = -Math.PI * 0.43;
    wingR.position.set(0.4, 0.08, 0);
    bird.add(wingL, wingR);
    bird.position.set(bx, by, bz);
    bird.scale.setScalar(sc);
    bird.userData = { baseX: bx, baseY: by, baseZ: bz, wingL, wingR };
    skyGroup.add(bird);
    birds.push(bird);
  }

  return { skyGroup, birds };
}

/**
 * Two-story-tall coastal lamp post (~6.5m) with dark gray geometric block shaft & warm yellow lantern head.
 */
function createBoardwalkLampPost(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();

  const plinth = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.38, 0.68, 0.38, 0.04), mats.wallDarkC));
  plinth.castShadow = true;
  group.add(plinth);

  const shaft = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 5.4, 0.18), mats.wallDarkB));
  shaft.position.y = 3.32;
  shaft.castShadow = true;
  group.add(shaft);

  const collar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.34), mats.metalPole));
  collar.position.y = 5.96;
  group.add(collar);

  // Lantern housing
  const lantern = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.36), mats.neonYellow), {
    isEmissive: true,
  });
  lantern.position.y = 6.26;
  group.add(lantern);

  const cap = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.28, 4), mats.metalPole));
  cap.rotation.y = Math.PI / 4;
  cap.position.y = 6.62;
  group.add(cap);

  addContactShadow(group, mats, 0.8, 0.8, 0.015);
  return group;
}

/**
 * Wooden bench with dark iron legs (seat height ~0.46m).
 */
function createBoardwalkBench(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  for (const lx of [-0.74, 0.74]) {
    const leg = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.48), mats.metalPole));
    leg.position.set(lx, 0.22, 0);
    leg.castShadow = true;
    group.add(leg);

    const backPost = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.08), mats.metalPole));
    backPost.position.set(lx, 0.66, -0.22);
    backPost.rotation.x = -0.15;
    group.add(backPost);
  }
  for (const sz of [-0.12, 0.12]) {
    const seat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.08, 0.2), mats.benchWood));
    seat.position.set(0, 0.46, sz);
    seat.castShadow = true;
    group.add(seat);
  }
  const backSlat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.22, 0.07), mats.benchWood));
  backSlat.position.set(0, 0.78, -0.24);
  backSlat.rotation.x = -0.15;
  group.add(backSlat);

  addContactShadow(group, mats, 2.0, 0.8, 0.014);
  return group;
}

/**
 * Small railing planter box with faceted dark green coastal foliage blocks.
 */
function createRailingPlanter(mats: SceneMaterialLibrary, seed = 1): THREE.Group {
  const group = new THREE.Group();
  const box = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.95, 0.44, 0.46, 0.04), mats.woodBrown));
  box.castShadow = true;
  group.add(box);

  const f1 = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), mats.shrubDark));
  f1.position.set(-0.22, 0.56, 0);
  const f2 = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), mats.plantLeafGreen));
  f2.position.set(0.16, 0.62, 0.02);
  f2.rotation.y = seed * 0.9;
  const f3 = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), mats.shrubTeal));
  f3.position.set(0.0, 0.52, -0.06);
  group.add(f1, f2, f3);

  addContactShadow(group, mats, 1.15, 0.68, 0.012);
  return group;
}

/**
 * Small seaside kiosk block along the boardwalk with warm service window.
 */
function createBoardwalkKiosk(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();

  const body = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(3.4, 2.55, 2.2, 0.08), mats.woodBrown));
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Pitched dark roof block
  const roof = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.95, 0.24, 2.85), mats.roofDark));
  roof.position.set(0, 2.66, 0.14);
  roof.rotation.x = 0.14;
  roof.castShadow = true;
  group.add(roof);

  // Warm glowing serving window facing the boardwalk (+X / +Z)
  const winGlow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.05, 0.14), mats.windowWarm), {
    isEmissive: true,
  });
  winGlow.position.set(0, 1.56, 1.06);
  group.add(winGlow);

  // Counter ledge
  const counter = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.12, 0.44), mats.benchWood));
  counter.position.set(0, 1.0, 1.24);
  group.add(counter);

  // Slim dark window mullion
  const mullion = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.18), mats.metalPole));
  mullion.position.set(0, 1.56, 1.08);
  group.add(mullion);

  // Small awning flap
  const awning = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 0.72), mats.awningTeal));
  awning.position.set(0, 2.22, 1.38);
  awning.rotation.x = 0.28;
  group.add(awning);

  addContactShadow(group, mats, 3.8, 2.7, 0.015);
  return group;
}

/**
 * Moored low-poly wooden dinghy floating gently in the sea.
 */
function createSeasideDinghy(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.userData.isDynamic = true;

  const hull = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.55, 0.54, 3.3, 0.12), mats.woodBrown));
  hull.position.y = -0.12;
  hull.castShadow = true;
  group.add(hull);

  const bow = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.84, 1.05, 4), mats.woodBrown));
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1.0, 1.0, 0.55);
  bow.position.set(0, 0.12, 2.02);
  group.add(bow);

  const interior = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.18, 2.65), mats.wallForeground));
  interior.position.set(0, 0.36, -0.05);
  group.add(interior);

  for (const sz of [-0.65, 0.45]) {
    const bench = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.08, 0.28), mats.benchWood));
    bench.position.set(0, 0.44, sz);
    group.add(bench);
  }

  // Small warm bow lantern dot
  const lamp = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), mats.neonYellow), {
    isEmissive: true,
  });
  lamp.position.set(0, 0.62, 1.65);
  group.add(lamp);

  return group;
}

/**
 * Small blocky coastal lighthouse at the far end of the boardwalk with rotating/glowing top lamp.
 */
function createSmallLighthouse(mats: SceneMaterialLibrary): {
  group: THREE.Group;
  beaconGroup: THREE.Group;
} {
  const group = new THREE.Group();

  // Octagonal stone base plinth (cylindrical high-poly twin in V2)
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(2.5, 2.95, 2.2, 8),
    new THREE.CylinderGeometry(2.5, 2.95, 2.2, 32),
    mats.stoneEmbankment,
    (m) => {
      m.position.y = 1.1;
      m.castShadow = true;
      m.receiveShadow = true;
    },
  );

  // Lower dark tower shaft
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(1.85, 2.28, 4.2, 8),
    new THREE.CylinderGeometry(1.85, 2.28, 4.2, 32),
    mats.wallDarkB,
    (m) => {
      m.position.y = 4.25;
      m.castShadow = true;
    },
  );

  // Mid light contrast band (classic architectural block cue)
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(1.68, 1.85, 1.5, 8),
    new THREE.CylinderGeometry(1.68, 1.85, 1.5, 32),
    mats.concreteLight,
    (m) => {
      m.position.y = 7.05;
      m.castShadow = true;
    },
  );

  // Upper shaft
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(1.48, 1.68, 2.1, 8),
    new THREE.CylinderGeometry(1.48, 1.68, 2.1, 32),
    mats.wallDarkB,
    (m) => {
      m.position.y = 8.8;
      m.castShadow = true;
    },
  );

  // Door block (height > person)
  const door = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.1, 0.35), mats.woodBrown));
  door.position.set(0, 1.15, 2.55);
  group.add(door);

  // Small lit staircase window dots
  for (const wy of [4.2, 7.1]) {
    const win = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.2), mats.windowWarm), {
      isEmissive: true,
    });
    win.position.set(0, wy, wy < 5 ? 2.08 : 1.78);
    group.add(win);
  }

  // Observation gallery deck & slim metal railing
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(2.1, 1.72, 0.36, 8),
    new THREE.CylinderGeometry(2.1, 1.72, 0.36, 32),
    mats.stoneEmbankmentDark,
    (m) => {
      m.position.y = 10.0;
    },
  );

  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.85, 0.07), mats.metalPole));
    post.position.set(Math.cos(ang) * 1.92, 10.56, Math.sin(ang) * 1.92);
    group.add(post);
  }
  addDualTierCurvedMesh(
    group,
    new THREE.TorusGeometry(1.92, 0.045, 5, 8),
    new THREE.TorusGeometry(1.92, 0.045, 16, 36),
    mats.metalPole,
    (m) => {
      m.rotation.x = Math.PI / 2;
      m.position.y = 10.95;
    },
  );

  // Glowing top lantern room
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(1.02, 1.02, 1.45, 8),
    new THREE.CylinderGeometry(1.02, 1.02, 1.45, 32),
    mats.warmWhiteGlow,
    (m) => {
      m.position.y = 10.9;
    },
    { isEmissive: true },
  );

  // Dark mullions around lantern
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const bar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.5, 0.08), mats.metalPole));
    bar.position.set(Math.cos(ang) * 1.08, 10.9, Math.sin(ang) * 1.08);
    group.add(bar);
  }

  // Conical roof & finial
  addDualTierCurvedMesh(
    group,
    new THREE.ConeGeometry(1.42, 1.35, 8),
    new THREE.ConeGeometry(1.42, 1.35, 28),
    mats.roofDark,
    (m) => {
      m.position.y = 12.28;
    },
  );

  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.04, 0.08, 0.85, 5),
    new THREE.CylinderGeometry(0.04, 0.08, 0.85, 24),
    mats.metalPole,
    (m) => {
      m.position.y = 13.3;
    },
  );

  // Soft sweeping beacon glow cones
  const beaconGroup = new THREE.Group();
  beaconGroup.userData.isDynamic = true;
  beaconGroup.position.set(0, 10.95, 0);
  const beamGeoLow = new THREE.ConeGeometry(2.6, 15.0, 10, 1, true);
  beamGeoLow.translate(0, -7.5, 0);
  beamGeoLow.rotateX(Math.PI / 2);
  const beamGeoHigh = new THREE.ConeGeometry(2.6, 15.0, 32, 1, true);
  beamGeoHigh.translate(0, -7.5, 0);
  beamGeoHigh.rotateX(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe4a8,
    transparent: true,
    opacity: 0.09,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  addDualTierCurvedMesh(beaconGroup, beamGeoLow, beamGeoHigh, beamMat, undefined, { isOverlay: true });
  addDualTierCurvedMesh(
    beaconGroup,
    beamGeoLow,
    beamGeoHigh,
    beamMat,
    (m) => {
      m.rotation.y = Math.PI;
    },
    { isOverlay: true },
  );
  group.add(beaconGroup);

  // Soft warm halo at lantern top
  const halo = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), mats.haloWarm), {
    isOverlay: true,
  });
  halo.position.set(0, 10.95, 1.3);
  halo.renderOrder = 3;
  group.add(halo);

  return { group, beaconGroup };
}

/**
 * Builds Scene 10: Seaside Boardwalk at Night.
 * Wooden plank walkway extending over animated GPU-rippling sea toward a small lighthouse block,
 * chest-high dark railings, two-story lamp posts with draped string lights, foreground bollards & bench,
 * railing planters, small seaside kiosk, gently bobbing moored dinghy, long moonlight & warm lamp reflections,
 * straight hazy horizon with opposite-bank silhouettes, high round moon, stars, clouds, and gliding seabirds.
 */
export function buildBoardwalkWorld(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const rootGroup = new THREE.Group();
  const { skyGroup, birds } = buildSeasideSky(mats);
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
  // 1. EXPANSIVE GPU-RIPPLING SEA SURFACE & LONG REFLECTION BANDS
  // =========================================================================
  const seaGeo = new THREE.PlaneGeometry(240, 220, 72, 64);
  seaGeo.rotateX(-Math.PI / 2);
  const sea = tagMesh(new THREE.Mesh(seaGeo, mats.canalWater));
  sea.position.set(0, 0.0, -64);
  sea.receiveShadow = true;
  groundGroup.add(sea);

  // Long shimmering cold moonlight reflection corridor stretching across the sea
  const moonReflSpecs: Array<[number, number, number, number]> = [
    [13.5, -56, 7.5, 86],
    [10.2, -32, 4.8, 42],
    [16.8, -74, 5.4, 54],
  ];
  for (const [rx, rz, rw, rl] of moonReflSpecs) {
    const rGeo = new THREE.PlaneGeometry(rw, rl, 6, 26);
    rGeo.rotateX(-Math.PI / 2);
    const refl = tagMesh(new THREE.Mesh(rGeo, mats.waterReflCold), { isReflection: true });
    refl.position.set(rx, 0.06, rz);
    refl.renderOrder = 3;
    groundGroup.add(refl);
  }

  // Warm lamp reflections on sea flanking both sides of the boardwalk + lighthouse reflection
  const lampReflPositions: Array<[number, number, number, number]> = [
    [-5.8, 3.0, 2.4, 11.5],
    [5.8, 3.0, 2.4, 11.5],
    [-6.2, -9.5, 2.6, 13.0],
    [6.2, -9.5, 2.6, 13.0],
    [-6.0, -22.0, 2.8, 14.5],
    [6.0, -22.0, 2.8, 14.5],
    [0.0, -28.0, 4.4, 24.0],
    [8.2, -42.0, 3.6, 18.0],
  ];
  for (const [rx, rz, rw, rl] of lampReflPositions) {
    const rGeo = new THREE.PlaneGeometry(rw, rl, 4, 16);
    rGeo.rotateX(-Math.PI / 2);
    const refl = tagMesh(new THREE.Mesh(rGeo, mats.waterReflWarm), { isReflection: true });
    refl.position.set(rx, 0.055, rz);
    refl.renderOrder = 3;
    groundGroup.add(refl);
  }

  // =========================================================================
  // 2. WOODEN PLANK BOARDWALK, TIMBER PILINGS & PIER PLATFORM
  // =========================================================================
  // Timber cross-beams & pilings standing in the sea
  const pilingGeoLow = new THREE.CylinderGeometry(0.18, 0.21, 3.4, 6);
  const pilingGeoHigh = new THREE.CylinderGeometry(0.18, 0.21, 3.4, 24);
  for (let z = 16; z >= -36; z -= 4.0) {
    for (const px of [-2.75, 0, 2.75]) {
      addDualTierCurvedMesh(groundGroup, pilingGeoLow, pilingGeoHigh, mats.wallForeground, (m) => {
        m.position.set(px, 0.35, z);
        m.castShadow = true;
      });
    }
    const girder = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(WALKWAY_W + 0.2, 0.24, 0.28), mats.woodBrown));
    girder.position.set(0, DECK_Y - 0.16, z);
    groundGroup.add(girder);
  }

  // Longitudinal stringers
  for (const sx of [-2.7, 2.7]) {
    const stringer = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 54.0), mats.wallForeground));
    stringer.position.set(sx, DECK_Y - 0.18, -10.5);
    groundGroup.add(stringer);
  }

  // Individual blocky wooden planks along the boardwalk (clear low-poly rhythm)
  const plankCount = 64;
  for (let i = 0; i < plankCount; i++) {
    const pz = 16.5 - i * 0.84;
    const isAlt = i % 3 === 0;
    const plank = tagMesh(
      new THREE.Mesh(
        new THREE.BoxGeometry(WALKWAY_W, 0.12, 0.76),
        isAlt ? mats.benchWood : mats.woodBrown,
      ),
    );
    plank.position.set(0, DECK_Y - 0.06, pz);
    plank.receiveShadow = true;
    plank.castShadow = true;
    groundGroup.add(plank);
  }

  // Broadened stone/timber lighthouse pier head at far end (z = -37..-48)
  const pierHead = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(11.4, DECK_Y + 0.1, 11.4, 0.14), mats.stoneEmbankment),
  );
  pierHead.position.set(0, 0, -42.5);
  pierHead.receiveShadow = true;
  pierHead.castShadow = true;
  groundGroup.add(pierHead);

  // Chest-high dark railings along both sides of the boardwalk (~1.02m above deck)
  const RAIL_H = 1.02;
  for (const side of [-1, 1]) {
    const rx = side * (WALKWAY_W * 0.5 - 0.14);
    const topBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 53.5), mats.metalPole));
    topBar.position.set(rx, DECK_Y + RAIL_H, -10.2);
    const midBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 53.5), mats.metalPole));
    midBar.position.set(rx, DECK_Y + RAIL_H * 0.52, -10.2);
    groundGroup.add(topBar, midBar);

    for (let pz = 16.0; pz >= -36.5; pz -= 2.65) {
      const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, RAIL_H + 0.08, 0.12), mats.metalPole));
      post.position.set(rx, DECK_Y + RAIL_H * 0.5, pz);
      post.castShadow = true;
      groundGroup.add(post);
    }
  }

  // Pier head perimeter railing
  for (const [bx, bz, bw, bd] of [
    [-5.45, -42.5, 0.1, 10.8],
    [5.45, -42.5, 0.1, 10.8],
    [0, -47.9, 10.9, 0.1],
  ]) {
    const r = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(bw, 0.09, bd), mats.metalPole));
    r.position.set(bx, DECK_Y + RAIL_H, bz);
    groundGroup.add(r);
  }

  // =========================================================================
  // 3. FOCAL: LAMP POST ROWS, STRING LIGHTS, KIOSK & FAR-END LIGHTHOUSE
  // =========================================================================
  const lampZs = [7.5, -4.5, -16.5, -28.5];
  for (const lz of lampZs) {
    for (const side of [-1, 1]) {
      const lp = createBoardwalkLampPost(mats);
      lp.position.set(side * (WALKWAY_W * 0.5 - 0.25), DECK_Y, lz);
      focalGroup.add(lp);
    }
  }

  // Draped warm string lights between consecutive lamp posts on both sides + crossing festoons
  const bulbGeo = new THREE.OctahedronGeometry(0.085, 0);
  for (let i = 0; i < lampZs.length - 1; i++) {
    const zA = lampZs[i];
    const zB = lampZs[i + 1];
    for (const side of [-1, 1]) {
      const sx = side * (WALKWAY_W * 0.5 - 0.25);
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(sx, DECK_Y + 5.75, zA),
        new THREE.Vector3(sx, DECK_Y + 4.85, (zA + zB) * 0.5),
        new THREE.Vector3(sx, DECK_Y + 5.75, zB),
      );
      addDualTierCurvedMesh(
        focalGroup,
        new THREE.TubeGeometry(curve, 10, 0.018, 4, false),
        new THREE.TubeGeometry(curve, 30, 0.018, 16, false),
        mats.metalPole,
      );
      for (let b = 1; b <= 6; b++) {
        const pt = curve.getPoint(b / 7);
        const bulb = tagMesh(new THREE.Mesh(bulbGeo, mats.neonYellow), { isEmissive: true });
        bulb.position.set(pt.x, pt.y - 0.08, pt.z);
        focalGroup.add(bulb);
      }
    }
  }
  // Overhead zig-zag string lights across the walkway at lamp pairs
  for (const lz of lampZs) {
    const crossCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-(WALKWAY_W * 0.5 - 0.25), DECK_Y + 5.75, lz),
      new THREE.Vector3(0, DECK_Y + 5.15, lz),
      new THREE.Vector3(WALKWAY_W * 0.5 - 0.25, DECK_Y + 5.75, lz),
    );
    addDualTierCurvedMesh(
      focalGroup,
      new THREE.TubeGeometry(crossCurve, 8, 0.016, 4, false),
      new THREE.TubeGeometry(crossCurve, 24, 0.016, 16, false),
      mats.metalPole,
    );
    for (let b = 1; b <= 5; b++) {
      const pt = crossCurve.getPoint(b / 6);
      const bulb = tagMesh(new THREE.Mesh(bulbGeo, mats.neonYellow), { isEmissive: true });
      bulb.position.set(pt.x, pt.y - 0.08, pt.z);
      focalGroup.add(bulb);
    }
  }

  // Small lighthouse at far end of pier
  const { group: lighthouse, beaconGroup } = createSmallLighthouse(mats);
  lighthouse.position.set(0, DECK_Y, -42.5);
  focalGroup.add(lighthouse);

  // Small kiosk on an expanded side deck bump in the midground (right side, z = -12)
  const kioskBump = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(3.4, DECK_Y, 5.2, 0.08), mats.woodBrown),
  );
  kioskBump.position.set(4.7, 0, -12.0);
  groundGroup.add(kioskBump);

  const kiosk = createBoardwalkKiosk(mats);
  kiosk.position.set(4.5, DECK_Y, -12.0);
  kiosk.rotation.y = -Math.PI / 2;
  focalGroup.add(kiosk);

  // =========================================================================
  // 4. FOREGROUND & MIDGROUND PROPS: BOLLARDS, BENCH, PLANTERS, DINGHY, PEOPLE
  // =========================================================================
  // Foreground mooring bollards
  const bollardStemGeoLow = new THREE.CylinderGeometry(0.14, 0.18, 0.52, 6);
  const bollardStemGeoHigh = new THREE.CylinderGeometry(0.14, 0.18, 0.52, 24);
  const bollardHeadGeoLow = new THREE.CylinderGeometry(0.22, 0.16, 0.12, 6);
  const bollardHeadGeoHigh = new THREE.CylinderGeometry(0.22, 0.16, 0.12, 24);
  for (const [bx, bz] of [
    [-2.55, 11.4],
    [2.55, 9.6],
    [-2.55, 2.2],
    [2.55, -2.6],
    [-2.55, -18.5],
  ]) {
    const bollard = new THREE.Group();
    addDualTierCurvedMesh(bollard, bollardStemGeoLow, bollardStemGeoHigh, mats.metalPole, (m) => {
      m.position.y = 0.26;
      m.castShadow = true;
    });
    addDualTierCurvedMesh(bollard, bollardHeadGeoLow, bollardHeadGeoHigh, mats.metalPole, (m) => {
      m.position.y = 0.54;
    });
    bollard.position.set(bx, DECK_Y, bz);
    propsGroup.add(bollard);
  }

  // Foreground wooden bench on left side + midground bench
  const fgBench = createBoardwalkBench(mats);
  fgBench.position.set(-2.22, DECK_Y, 6.2);
  fgBench.rotation.y = Math.PI / 2;
  propsGroup.add(fgBench);

  const midBench = createBoardwalkBench(mats);
  midBench.position.set(-2.22, DECK_Y, -11.4);
  midBench.rotation.y = Math.PI / 2;
  propsGroup.add(midBench);

  // Railing planters with dark green faceted foliage
  for (const [px, pz, rot, sd] of [
    [2.45, 5.2, Math.PI / 2, 1],
    [-2.45, -1.2, Math.PI / 2, 2],
    [2.45, -7.8, Math.PI / 2, 3],
    [-2.45, -14.2, Math.PI / 2, 4],
    [2.45, -22.5, Math.PI / 2, 5],
    [-2.45, -26.5, Math.PI / 2, 6],
  ]) {
    const planter = createRailingPlanter(mats, sd);
    planter.position.set(px, DECK_Y, pz);
    planter.rotation.y = rot;
    propsGroup.add(planter);
  }

  // Moored wooden dinghy bobbing softly beside the boardwalk (left midground)
  const dinghy = createSeasideDinghy(mats);
  dinghy.position.set(-5.3, 0.08, -7.2);
  dinghy.rotation.y = 0.22;
  propsGroup.add(dinghy);

  // Mooring rope from boardwalk bollard to dinghy bow
  const ropeCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-2.55, DECK_Y + 0.42, -5.2),
    new THREE.Vector3(-4.0, 0.95, -5.4),
    new THREE.Vector3(-5.0, 0.48, -5.5),
  );
  addDualTierCurvedMesh(
    propsGroup,
    new THREE.TubeGeometry(ropeCurve, 8, 0.025, 4, false),
    new THREE.TubeGeometry(ropeCurve, 24, 0.025, 16, false),
    mats.burlapTan,
  );

  // Scale reference pedestrians (height 1.24m = ~1/3 story; railing at 1.02m = chest height)
  const walker = createScalePedestrian(mats, false);
  walker.position.set(-0.6, DECK_Y, -2.0);
  walker.rotation.y = Math.PI;
  propsGroup.add(walker);

  const railViewer = createScalePedestrian(mats, true);
  railViewer.position.set(2.15, DECK_Y, -19.5);
  railViewer.rotation.y = Math.PI * 0.48;
  propsGroup.add(railViewer);

  // Extra static furnishings: planters on the lighthouse pier head, clear of the tower
  // plinth and perimeter railings.
  const pierPlanterL = createSmallPlanterPot(mats, true);
  pierPlanterL.position.set(-3.2, DECK_Y, -38.6);
  pierPlanterL.rotation.y = 0.2;
  propsGroup.add(pierPlanterL);

  const pierPlanterR = createSmallPlanterPot(mats, false);
  pierPlanterR.position.set(3.2, DECK_Y, -38.6);
  pierPlanterR.rotation.y = -0.3;
  propsGroup.add(pierPlanterR);

  // =========================================================================
  // 5. DISTANT STRAIGHT HORIZON & OPPOSITE-BANK SILHOUETTES IN HAZE
  // =========================================================================
  const oppositeSilhouettes: Array<[number, number, number, number, number]> = [
    [-72, -138, 34, 8.5, 12],
    [-38, -142, 42, 11.5, 14],
    [-4, -146, 36, 7.2, 11],
    [32, -144, 46, 12.8, 15],
    [68, -138, 38, 9.4, 13],
    [102, -134, 34, 6.8, 11],
  ];
  for (const [sx, sz, sw, sh, sd] of oppositeSilhouettes) {
    const ridge = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(sw * 0.68, sh, 4), mats.mountainDark));
    ridge.scale.set(1.2, 1.0, sd / (sw * 0.68));
    ridge.position.set(sx, sh * 0.44, sz);
    surroundGroup.add(ridge);
  }

  // Tiny sparse distant harbor lights along the opposite shoreline
  for (const [hx, hz] of [
    [-46, -130],
    [-22, -132],
    [28, -132],
    [52, -129],
  ]) {
    const dot = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), mats.windowWarm), {
      isEmissive: true,
    });
    dot.position.set(hx, 1.1, hz);
    surroundGroup.add(dot);
  }

  // =========================================================================
  // 6. SCALE GRID & LIGHTING (SOFT MOONLIGHT + WARM WALKWAY LAMPS)
  // =========================================================================
  const grid = new THREE.GridHelper(60, 60, 0x38bdf8, 0x263258);
  grid.position.set(0, DECK_Y + 0.02, -12);
  scaleGridGroup.add(grid);

  const hemi = new THREE.HemisphereLight(0x5b74c8, 0x222044, 0.58);
  lightsGroup.add(hemi);

  const moonLight = new THREE.DirectionalLight(0xa4c4ff, 0.68);
  moonLight.position.set(18, 34, -46);
  if (!isSoftwareGl) {
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(1024, 1024);
    moonLight.shadow.camera.near = 6;
    moonLight.shadow.camera.far = 115;
    moonLight.shadow.camera.left = -28;
    moonLight.shadow.camera.right = 28;
    moonLight.shadow.camera.top = 34;
    moonLight.shadow.camera.bottom = -34;
    moonLight.shadow.bias = -0.0005;
    moonLight.shadow.normalBias = 0.036;
    moonLight.shadow.radius = 4.5;
  }
  lightsGroup.add(moonLight);

  // Soft shadowless cool fill from opposite angle so shadows are never harsh
  const bounceFill = new THREE.DirectionalLight(0x6e82d4, 0.24);
  bounceFill.position.set(-16, 12, 22);
  lightsGroup.add(bounceFill);

  // Warm key pools along the walkway, kiosk & lighthouse
  const warmLights: Array<[number, number, number, number, number]> = [
    [0, DECK_Y + 5.8, 7.5, 4.4, 16],
    [0, DECK_Y + 5.8, -4.5, 4.6, 17],
    [2.6, DECK_Y + 2.4, -12.0, 4.2, 14],
    [0, DECK_Y + 5.8, -16.5, 4.4, 17],
    [0, DECK_Y + 5.8, -28.5, 4.0, 16],
    [0, DECK_Y + 11.4, -42.5, 5.2, 22],
  ];
  for (const [lx, ly, lz, intensity, dist] of warmLights) {
    const pt = new THREE.PointLight(0xffbe68, intensity, dist, 1.55);
    pt.position.set(lx, ly, lz);
    lightsGroup.add(pt);
  }

  // =========================================================================
  // 7. WIREFRAME OVERLAYS & GENTLE COASTAL ANIMATION LOOP
  // =========================================================================
  const dynamicWireframes: DynamicWireframeItem[] = [];
  buildLayerEdgeWireframes(focalGroup, wireframeGroup, dynamicWireframes, 'focal', mats.wireframeLine);
  buildLayerEdgeWireframes(surroundGroup, wireframeGroup, dynamicWireframes, 'surround', mats.wireframeLine);
  buildLayerEdgeWireframes(groundGroup, wireframeGroup, dynamicWireframes, 'ground', mats.wireframeLine);
  buildLayerEdgeWireframes(propsGroup, wireframeGroup, dynamicWireframes, 'props', mats.wireframeLine);

  const update = (dt: number, elapsed: number) => {
    // Slow lighthouse beacon sweep
    beaconGroup.rotation.y += dt * 0.42;

    // Gentle ocean swell bobbing on moored dinghy
    dinghy.position.y = 0.08 + Math.sin(elapsed * 1.35) * 0.07;
    dinghy.rotation.z = Math.sin(elapsed * 1.15 + 0.5) * 0.045;
    dinghy.rotation.x = Math.cos(elapsed * 0.95) * 0.025;

    // Strolling pedestrian patrolling calmly along the boardwalk
    const cycle = (elapsed * 0.032) % 1;
    const walkZ = 6.0 - Math.abs(cycle * 2 - 1) * 28.0;
    const goingFar = cycle < 0.5;
    walker.position.z = walkZ;
    walker.rotation.y = goingFar ? Math.PI : 0;
    animatePedestrianRig(walker, elapsed * 4.4, 0.85, elapsed, 2.1);

    // Rail viewer gentle idle look-out over the sea
    animatePedestrianRig(railViewer, 0, 0, elapsed, 4.6);

    // Slow gliding coastal seabirds
    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      const { baseX, baseY, baseZ, wingL, wingR } = b.userData as {
        baseX: number;
        baseY: number;
        baseZ: number;
        wingL: THREE.Mesh;
        wingR: THREE.Mesh;
      };
      const span = 76;
      const x = ((baseX + elapsed * (1.8 + i * 0.14) + span * 0.5) % span) - span * 0.5;
      b.position.set(x, baseY + Math.sin(elapsed * 1.1 + i * 1.3) * 0.45, baseZ);
      const flap = Math.sin(elapsed * 4.2 + i * 1.6) * 0.28;
      wingL.rotation.z = Math.PI * 0.43 + flap;
      wingR.rotation.z = -Math.PI * 0.43 - flap;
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
    nightBgHex: 0x0b102a,
    nightFogHex: 0x161c42,
    nightFogDensity: 0.0086,
    bloomStrength: 0.25,
    bloomThreshold: 0.88,
  };
}
