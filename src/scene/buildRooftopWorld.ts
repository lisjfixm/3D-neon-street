import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { STORY_HEIGHT } from './streetCurve';
import { DynamicWireframeItem, WorldSceneBundle } from './types';
import {
  PedestrianRig,
  addContactShadow,
  addSkyMoonCloudsBirds,
  animateCarRig,
  animatePedestrianRig,
  buildLayerEdgeWireframes,
  createBlockyBicycle,
  createChamferedBoxGeometry,
  createLowPolyCar,
  createScalePedestrian,
  createWoodenPallet,
  tagMesh,
} from './geometryBuilders';

const RAILING_BAY_WIDTH = 1.65;
const RAILING_HEIGHT = 1.02; // Chest height relative to 1.24m person
const BRICK_WALL_HEIGHT = 0.42;
const WATER_TOWER_DIAMETER = 3.1;

/**
 * Attaches a cinema-grade high-polygon twin (qualityTier: 'high') co-located with a low-poly mesh.
 */
function addHighPolyTwin(
  parent: THREE.Object3D,
  lowMesh: THREE.Mesh,
  highGeo: THREE.BufferGeometry,
  options: { isEmissive?: boolean; isOverlay?: boolean } = {},
): THREE.Mesh {
  const highMesh = tagMesh(new THREE.Mesh(highGeo, lowMesh.material), {
    ...options,
    qualityTier: 'high',
  });
  highMesh.position.copy(lowMesh.position);
  highMesh.rotation.copy(lowMesh.rotation);
  highMesh.scale.copy(lowMesh.scale);
  highMesh.castShadow = lowMesh.castShadow;
  highMesh.receiveShadow = lowMesh.receiveShadow;
  highMesh.renderOrder = lowMesh.renderOrder;
  parent.add(highMesh);
  return highMesh;
}

/**
 * Sky dome with deep blue-to-purple gradient, thin cloud blocks, polygonal stars, high round moon & haze.
 */
function buildRooftopSky(mats: SceneMaterialLibrary): THREE.Group {
  const skyGroup = new THREE.Group();

  const skyGeo = new THREE.SphereGeometry(225, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x080b20) },
      midColor: { value: new THREE.Color(0x161942) },
      horizonColor: { value: new THREE.Color(0x281e52) },
      hazeBandColor: { value: new THREE.Color(0x3a2a68) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 hazeBandColor;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = dir.y;
        vec3 col = mix(horizonColor, midColor, smoothstep(-0.04, 0.24, h));
        col = mix(col, topColor, smoothstep(0.22, 0.72, h));
        float haze = exp(-pow((h - 0.02) * 12.0, 2.0));
        col = mix(col, hazeBandColor, haze * 0.42);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  mats.allMaterials.push(skyMat);
  skyGroup.add(tagMesh(new THREE.Mesh(skyGeo, skyMat), { isSky: true }));

  // Crisp polygonal stars
  const starCount = 54;
  const starGeo = new THREE.OctahedronGeometry(0.42, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xe3ecff, fog: false });
  mats.allMaterials.push(starMat);

  const starMesh = new THREE.InstancedMesh(starGeo, starMat, starCount);
  starMesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();

  for (let i = 0; i < starCount; i++) {
    const angle = ((i * 137.508 + 18) % 360) * (Math.PI / 180);
    const elev = 0.2 + (((i * 37) % 100) / 100) * 0.56;
    const dist = 175;
    const horiz = Math.cos(elev) * dist;
    dummy.position.set(Math.cos(angle) * horiz, Math.sin(elev) * dist, Math.sin(angle) * horiz);
    dummy.rotation.set(i * 0.6, i * 1.1, 0);
    const s = i % 6 === 0 ? 1.45 : i % 3 === 0 ? 1.0 : 0.68;
    dummy.scale.set(s, s * 1.35, s);
    dummy.updateMatrix();
    starMesh.setMatrixAt(i, dummy.matrix);

    if (i % 7 === 0) c.setHex(0xffd2ee);
    else if (i % 5 === 0) c.setHex(0x9ef5ff);
    else c.setHex(0xdfe8ff);
    starMesh.setColorAt(i, c);
  }
  starMesh.instanceMatrix.needsUpdate = true;
  if (starMesh.instanceColor) starMesh.instanceColor.needsUpdate = true;
  starMesh.computeBoundingSphere();
  tagMesh(starMesh as unknown as THREE.Mesh, { isSky: true });
  skyGroup.add(starMesh);

  // High round moon & thin flat-shaded cloud blocks
  addSkyMoonCloudsBirds(skyGroup, mats, {
    moonPos: [42, 62, -135],
    moonRadius: 5.2,
    includeBirds: false,
  });

  return skyGroup;
}

/**
 * Helper to create a warm string light catenary between two world points.
 */
function createStringLightRun(
  pA: THREE.Vector3,
  pB: THREE.Vector3,
  sag: number,
  bulbCount: number,
  mats: SceneMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  const mid = pA.clone().lerp(pB, 0.5);
  mid.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);

  const wire = tagMesh(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.018, 4, false), mats.metalPole), {
    qualityTier: 'low',
  });
  group.add(wire);
  addHighPolyTwin(group, wire, new THREE.TubeGeometry(curve, 32, 0.018, 12, false));

  const bulbGeo = new THREE.OctahedronGeometry(0.085, 0);
  for (let i = 1; i <= bulbCount; i++) {
    const t = i / (bulbCount + 1);
    const pt = curve.getPoint(t);
    const bulb = tagMesh(new THREE.Mesh(bulbGeo, mats.neonYellow), { isEmissive: true });
    bulb.position.set(pt.x, pt.y - 0.07, pt.z);
    group.add(bulb);
  }

  return group;
}

/**
 * Center-Right Focal Subject #1: Hexagonal Pavilion with Warm String Lights along Eaves & Interior Lamp.
 * Door frame height = 2.65m (well above head of 1.24m scale figure).
 */
function createHexPavilion(mats: SceneMaterialLibrary): {
  group: THREE.Group;
  eaveCorners: THREE.Vector3[];
  flag: THREE.Mesh;
} {
  const group = new THREE.Group();
  const plinthR = 2.65;
  const colR = 2.25;
  const colH = 2.65;

  // 1. Stepped hexagonal concrete & brick plinth
  const step1 = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(plinthR + 0.24, plinthR + 0.34, 0.14, 6), mats.rooftopCementAlt),
    { qualityTier: 'low' },
  );
  step1.position.y = 0.07;
  step1.receiveShadow = true;
  const step2 = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(plinthR, plinthR + 0.06, 0.16, 6), mats.rooftopBrick),
    { qualityTier: 'low' },
  );
  step2.position.y = 0.22;
  step2.receiveShadow = true;
  group.add(step1, step2);
  addHighPolyTwin(group, step1, new THREE.CylinderGeometry(plinthR + 0.24, plinthR + 0.34, 0.14, 24));
  addHighPolyTwin(group, step2, new THREE.CylinderGeometry(plinthR, plinthR + 0.06, 0.16, 24));

  // 2. Six dark timber/metal posts
  const floorY = 0.3;
  const vertices: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const vx = Math.cos(a) * colR;
    const vz = Math.sin(a) * colR;
    vertices.push(new THREE.Vector3(vx, floorY, vz));

    const shoe = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.22, 6), mats.rooftopWallDark), {
      qualityTier: 'low',
    });
    shoe.position.set(vx, floorY + 0.11, vz);
    const post = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, colH, 6), mats.woodBrown), {
      qualityTier: 'low',
    });
    post.position.set(vx, floorY + colH * 0.5, vz);
    post.castShadow = true;
    post.receiveShadow = true;
    group.add(shoe, post);
    addHighPolyTwin(group, shoe, new THREE.CylinderGeometry(0.16, 0.19, 0.22, 24));
    addHighPolyTwin(group, post, new THREE.CylinderGeometry(0.11, 0.12, colH, 24));
  }

  // Top beams + built-in low knee-walls on rear bays (leaving front-left open toward camera!)
  const openBayIndices = new Set([1, 2]);
  for (let i = 0; i < 6; i++) {
    const pA = vertices[i];
    const pB = vertices[(i + 1) % 6];
    const mid = pA.clone().add(pB).multiplyScalar(0.5);
    const edge = pB.clone().sub(pA);
    const len = edge.length();
    const angle = Math.atan2(edge.x, edge.z);

    const topBeam = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, len + 0.12), mats.woodBrown));
    topBeam.position.set(mid.x, floorY + colH - 0.08, mid.z);
    topBeam.rotation.y = angle;
    topBeam.castShadow = true;
    group.add(topBeam);

    if (!openBayIndices.has(i)) {
      const rail = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.54, len - 0.14), mats.rooftopWallDark));
      rail.position.set(mid.x, floorY + 0.34, mid.z);
      rail.rotation.y = angle;
      group.add(rail);
    }
  }

  // 3. Pitched hexagonal roof + eaves + small breeze flag on finial
  const roofBaseY = floorY + colH;
  const warmCeiling = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(colR * 0.9, colR * 0.9, 0.08, 6), mats.windowWarm),
    { isEmissive: true, qualityTier: 'low' },
  );
  warmCeiling.position.y = roofBaseY - 0.04;
  group.add(warmCeiling);
  addHighPolyTwin(group, warmCeiling, new THREE.CylinderGeometry(colR * 0.9, colR * 0.9, 0.08, 24), {
    isEmissive: true,
  });

  const eavesTrim = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(2.85, 3.16, 0.22, 6), mats.roofDark),
    { qualityTier: 'low' },
  );
  eavesTrim.position.y = roofBaseY + 0.12;
  eavesTrim.castShadow = true;
  group.add(eavesTrim);
  addHighPolyTwin(group, eavesTrim, new THREE.CylinderGeometry(2.85, 3.16, 0.22, 28));

  const roofMain = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(3.08, 1.5, 6), mats.wallDarkB), {
    qualityTier: 'low',
  });
  roofMain.position.y = roofBaseY + 0.96;
  roofMain.castShadow = true;
  roofMain.receiveShadow = true;
  group.add(roofMain);
  addHighPolyTwin(group, roofMain, new THREE.ConeGeometry(3.08, 1.5, 28));

  // Small mast + fluttering low-poly breeze flag atop the pavilion roof
  const mast = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.95, 5), mats.metalPole), {
    qualityTier: 'low',
  });
  mast.position.y = roofBaseY + 2.05;
  const flag = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.32, 0.05), mats.awningMagenta));
  flag.userData.isDynamic = true;
  flag.position.set(0.36, roofBaseY + 2.34, 0.06);
  flag.rotation.y = -0.22;
  flag.rotation.z = 0.08;
  group.add(mast, flag);
  addHighPolyTwin(group, mast, new THREE.CylinderGeometry(0.035, 0.045, 0.95, 24));

  // 4. Warm String Lights draped along all 6 pavilion eaves
  const eaveCorners: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    eaveCorners.push(new THREE.Vector3(Math.cos(a) * 3.06, roofBaseY + 0.02, Math.sin(a) * 3.06));
  }
  for (let i = 0; i < 6; i++) {
    const p1 = eaveCorners[i];
    const p2 = eaveCorners[(i + 1) % 6];
    group.add(createStringLightRun(p1, p2, 0.24, 4, mats));
  }

  // 5. Central warm pavilion hanging lantern + soft halo
  const stem = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.45, 6), mats.metalPole), {
    qualityTier: 'low',
  });
  stem.position.y = roofBaseY - 0.25;
  const lanternCore = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.56, 6), mats.pavilionCoreGlow),
    { isEmissive: true, qualityTier: 'low' },
  );
  lanternCore.position.y = roofBaseY - 0.72;
  const lanternCap = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.08, 6), mats.metalPole), {
    qualityTier: 'low',
  });
  lanternCap.position.y = roofBaseY - 0.44;
  group.add(stem, lanternCap, lanternCore);
  addHighPolyTwin(group, stem, new THREE.CylinderGeometry(0.035, 0.035, 0.45, 24));
  addHighPolyTwin(group, lanternCore, new THREE.CylinderGeometry(0.36, 0.32, 0.56, 28), { isEmissive: true });
  addHighPolyTwin(group, lanternCap, new THREE.CylinderGeometry(0.44, 0.44, 0.08, 28));

  const haloA = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(5.6, 4.4), mats.haloWarm), {
    isOverlay: true,
  });
  haloA.position.set(0, floorY + 1.6, 0);
  haloA.rotation.y = Math.PI / 4;
  haloA.renderOrder = 3;
  group.add(haloA);

  return { group, eaveCorners, flag };
}

/**
 * Cylindrical Water Tower with Metal Ladder Frame, Climbing Ladder, Side Storage Tank, Faucet,
 * and a Base Uplight Spotlight sweeping upward to outline its crisp 12 low-poly facets!
 */
function createWaterTowerWithAnnex(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const radius = WATER_TOWER_DIAMETER * 0.5; // 1.55m
  const legHeight = 2.25;
  const tankHeight = 3.25;

  // Concrete pad
  const pad = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.45, radius + 0.52, 0.22, 8), mats.rooftopCementAlt),
    { qualityTier: 'low' },
  );
  pad.position.y = 0.11;
  pad.receiveShadow = true;
  group.add(pad);
  addHighPolyTwin(group, pad, new THREE.CylinderGeometry(radius + 0.45, radius + 0.52, 0.22, 32));

  // Six support legs + perimeter bracing
  const legRingR = radius * 0.85;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const lx = Math.cos(a) * legRingR;
    const lz = Math.sin(a) * legRingR;

    const leg = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, legHeight, 6), mats.metalPole), {
      qualityTier: 'low',
    });
    leg.position.set(lx, 0.2 + legHeight * 0.5, lz);
    leg.castShadow = true;
    group.add(leg);
    addHighPolyTwin(group, leg, new THREE.CylinderGeometry(0.11, 0.14, legHeight, 24));

    const aNext = ((i + 1) / 6) * Math.PI * 2;
    const nx = Math.cos(aNext) * legRingR;
    const nz = Math.sin(aNext) * legRingR;
    const span = Math.hypot(nx - lx, nz - lz);
    const brace = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, span), mats.metalPole));
    brace.position.set((lx + nx) * 0.5, 1.25, (lz + nz) * 0.5);
    brace.rotation.y = Math.atan2(nx - lx, nz - lz);
    group.add(brace);
  }

  // Platform & 12-faceted cylindrical tank
  const deckY = 0.2 + legHeight;
  const platform = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.34, radius + 0.34, 0.16, 12), mats.rooftopWallDark),
    { qualityTier: 'low' },
  );
  platform.position.y = deckY;
  platform.castShadow = true;
  group.add(platform);
  addHighPolyTwin(group, platform, new THREE.CylinderGeometry(radius + 0.34, radius + 0.34, 0.16, 36));

  const tankBottomY = deckY + 0.08;
  const tank = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, tankHeight, 12), mats.waterTowerBody),
    { qualityTier: 'low' },
  );
  tank.position.y = tankBottomY + tankHeight * 0.5;
  tank.castShadow = true;
  tank.receiveShadow = true;
  group.add(tank);
  addHighPolyTwin(group, tank, new THREE.CylinderGeometry(radius, radius, tankHeight, 36));

  for (const hFrac of [0.24, 0.56, 0.84]) {
    const hoop = tagMesh(
      new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.055, radius + 0.055, 0.11, 12), mats.metalPole),
      { qualityTier: 'low' },
    );
    hoop.position.y = tankBottomY + tankHeight * hFrac;
    group.add(hoop);
    addHighPolyTwin(group, hoop, new THREE.CylinderGeometry(radius + 0.055, radius + 0.055, 0.11, 36));
  }

  // Conical roof cap + hatch
  const tankTopY = tankBottomY + tankHeight;
  const roofCap = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(radius + 0.18, 1.0, 12), mats.roofDark), {
    qualityTier: 'low',
  });
  roofCap.position.y = tankTopY + 0.5;
  roofCap.castShadow = true;
  group.add(roofCap);
  addHighPolyTwin(group, roofCap, new THREE.ConeGeometry(radius + 0.18, 1.0, 36));

  // Metal ladder frame & climbing ladder with protective safety hoops on the front-left side
  const ladderGroup = new THREE.Group();
  ladderGroup.position.set(-radius - 0.26, 0, 0.45);
  ladderGroup.rotation.y = -Math.PI / 2 + 0.28;
  const railH = tankTopY - 0.15;
  for (const rx of [-0.24, 0.24]) {
    const rail = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.055, railH, 0.055), mats.metalPole));
    rail.position.set(rx, railH * 0.5, 0);
    ladderGroup.add(rail);
  }
  for (let ry = 0.42; ry < railH - 0.15; ry += 0.42) {
    const rung = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.04), mats.metalPole));
    rung.position.set(0, ry, 0);
    ladderGroup.add(rung);
  }
  // Safety cage frame hoops along upper ladder
  for (const cy of [2.6, 3.6, 4.6]) {
    const cage = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.028, 4, 8, Math.PI), mats.metalPole), {
      qualityTier: 'low',
    });
    cage.rotation.x = Math.PI / 2;
    cage.position.set(0, cy, 0.12);
    ladderGroup.add(cage);
    addHighPolyTwin(ladderGroup, cage, new THREE.TorusGeometry(0.36, 0.028, 14, 28, Math.PI));
  }
  group.add(ladderGroup);

  // Side Storage Tank beside the water tower + connecting pipe
  const sideTank = new THREE.Group();
  sideTank.position.set(-radius - 1.35, 0, -0.55);
  const stStand = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.34, 1.15), mats.metalPole));
  stStand.position.y = 0.17;
  const stCyl = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.52, 10), mats.ductMetal), {
    qualityTier: 'low',
  });
  stCyl.position.y = 1.08;
  stCyl.castShadow = true;
  const stPipe = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.25, 6), mats.metalPole), {
    qualityTier: 'low',
  });
  stPipe.rotation.z = Math.PI / 2;
  stPipe.position.set(0.82, 1.5, 0.2);
  sideTank.add(stStand, stCyl, stPipe);
  addHighPolyTwin(sideTank, stCyl, new THREE.CylinderGeometry(0.56, 0.56, 1.52, 32));
  addHighPolyTwin(sideTank, stPipe, new THREE.CylinderGeometry(0.06, 0.06, 1.25, 24));
  group.add(sideTank);

  // Standpipe Faucet right beside the tower base
  const faucetGroup = new THREE.Group();
  faucetGroup.position.set(0.45, 0, radius + 0.65);
  const fPipe = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.72, 6), mats.metalPole), {
    qualityTier: 'low',
  });
  fPipe.position.y = 0.36;
  addHighPolyTwin(faucetGroup, fPipe, new THREE.CylinderGeometry(0.045, 0.05, 0.72, 24));
  const fSpout = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.28), mats.ductMetal));
  fSpout.position.set(0, 0.68, 0.12);
  const fHandle = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.05), mats.awningMagenta));
  fHandle.position.set(0, 0.76, 0.06);
  faucetGroup.add(fPipe, fSpout, fHandle);
  group.add(faucetGroup);

  // Old shallow metal drip tray resting directly beneath the faucet & beside the tank
  const dripTray = new THREE.Group();
  dripTray.position.set(0.45, 0, radius + 0.85);
  const trayBase = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.52), mats.ductMetal));
  trayBase.position.y = 0.025;
  const trayRimL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.52), mats.metalPole));
  trayRimL.position.set(-0.29, 0.045, 0);
  const trayRimR = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.52), mats.metalPole));
  trayRimR.position.set(0.29, 0.045, 0);
  const trayWater = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.42), mats.puddleSurface), {
    isReflection: true,
  });
  trayWater.position.y = 0.058;
  dripTray.add(trayBase, trayRimL, trayRimR, trayWater);
  group.add(dripTray);

  // Heavy chamfered concrete utility lid resting beside the side storage tank
  const concreteLid = new THREE.Group();
  concreteLid.position.set(-radius - 1.35, 0, 1.05);
  const lidCurb = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.18, 0.16, 1.18, 0.04), mats.rooftopCementAlt));
  const lidSlab = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.02, 0.1, 1.02, 0.03), mats.rooftopCement));
  lidSlab.position.y = 0.15;
  const lidHandle = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.06), mats.metalPole));
  lidHandle.position.set(0, 0.27, 0);
  concreteLid.add(lidCurb, lidSlab, lidHandle);
  group.add(concreteLid);

  // Small Spotlight at the Tower Base sweeping upward to outline its facets!
  const spotHousing = new THREE.Group();
  spotHousing.position.set(-0.65, 0.12, radius + 0.95);
  const sBase = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.32), mats.metalPole));
  const sHead = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.28, 6), mats.metalPole), {
    qualityTier: 'low',
  });
  sHead.position.set(0, 0.18, -0.05);
  sHead.rotation.x = -0.52;
  const sLens = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 6), mats.windowColdWhite), {
    isEmissive: true,
    qualityTier: 'low',
  });
  sLens.position.set(0, 0.29, -0.13);
  sLens.rotation.x = -0.52;
  spotHousing.add(sBase, sHead, sLens);
  addHighPolyTwin(spotHousing, sHead, new THREE.CylinderGeometry(0.16, 0.12, 0.28, 24));
  addHighPolyTwin(spotHousing, sLens, new THREE.CylinderGeometry(0.14, 0.14, 0.05, 24), { isEmissive: true });
  group.add(spotHousing);

  // Subtle upward spotlight beam cone visual accent
  const coneGeo = new THREE.ConeGeometry(1.55, 5.2, 8, 1, true);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0x9cd8ff,
    transparent: true,
    opacity: 0.08,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  mats.allMaterials.push(coneMat);
  const beamCone = tagMesh(new THREE.Mesh(coneGeo, coneMat), { isOverlay: true, qualityTier: 'low' });
  beamCone.position.set(-0.25, 2.75, radius + 0.22);
  beamCone.rotation.x = Math.PI - 0.18;
  beamCone.renderOrder = 3;
  group.add(beamCone);
  addHighPolyTwin(group, beamCone, new THREE.ConeGeometry(1.55, 5.2, 28, 1, true), { isOverlay: true });

  return group;
}

/**
 * Low dark brown-red brick parapet wall + connected dark small-block chain railing + exposed drainpipes.
 */
function createBrickWallAndChainRailing(
  bays: number,
  mats: SceneMaterialLibrary,
  isForegroundDark: boolean,
  withDrainpipes = false,
): THREE.Group {
  const group = new THREE.Group();
  const totalLen = bays * RAILING_BAY_WIDTH;

  // Low brick wall (dark brown-red geometric blocks with coping cap)
  const brickBase = tagMesh(
    new THREE.Mesh(
      createChamferedBoxGeometry(totalLen, BRICK_WALL_HEIGHT, 0.36, 0.04),
      isForegroundDark ? mats.rooftopBrick : mats.rooftopBrick,
    ),
  );
  brickBase.position.set(totalLen * 0.5, 0, 0);
  brickBase.castShadow = true;
  brickBase.receiveShadow = true;
  group.add(brickBase);

  // Coping stone cap
  const coping = tagMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(totalLen + 0.04, 0.07, 0.42),
      isForegroundDark ? mats.wallForeground : mats.rooftopWallDark,
    ),
  );
  coping.position.set(totalLen * 0.5, BRICK_WALL_HEIGHT + 0.03, 0);
  group.add(coping);

  const postH = RAILING_HEIGHT - BRICK_WALL_HEIGHT;
  // Stanchion posts + chain railing (connected dark small faceted blocks in gentle catenary sag)
  for (let b = 0; b <= bays; b++) {
    const px = b * RAILING_BAY_WIDTH;
    const post = tagMesh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, postH, 6), mats.metalPole),
      { qualityTier: 'low' },
    );
    post.position.set(px, BRICK_WALL_HEIGHT + postH * 0.5, 0);
    post.castShadow = true;
    const finial = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.1), mats.metalPole));
    finial.position.set(px, RAILING_HEIGHT + 0.02, 0);
    group.add(post, finial);
    addHighPolyTwin(group, post, new THREE.CylinderGeometry(0.042, 0.048, postH, 24));

    if (b < bays) {
      // Upper & lower chain links (connected dark small blocks)
      const linkCount = 7;
      for (const rowOffset of [0, -0.26]) {
        for (let k = 0; k < linkCount; k++) {
          const u = (k + 0.5) / linkCount;
          const sag = Math.sin(u * Math.PI) * 0.12;
          const lx = px + u * RAILING_BAY_WIDTH;
          const ly = RAILING_HEIGHT - 0.06 + rowOffset - sag;
          const link = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.055), mats.metalPole));
          link.position.set(lx, ly, 0);
          link.rotation.z = (0.5 - u) * 0.25;
          group.add(link);
        }
      }
    }

    if (withDrainpipes && b > 0 && b < bays && b % 4 === 0) {
      const pipe = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.62, 6), mats.ductMetal), {
        qualityTier: 'low',
      });
      pipe.position.set(px + 0.35, 0.24, -0.22);
      const spout = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.24), mats.metalPole));
      spout.position.set(px + 0.35, 0.08, -0.3);
      group.add(pipe, spout);
      addHighPolyTwin(group, pipe, new THREE.CylinderGeometry(0.065, 0.065, 0.62, 24));
    }
  }

  return group;
}

/**
 * Small square table & two waist-height chairs around the pavilion.
 */
function createTableAndTwoChairs(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();

  // Small square table (height 0.72m)
  const top = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.95, 0.07, 0.95, 0.02), mats.woodBrown));
  top.position.y = 0.68;
  top.castShadow = true;
  group.add(top);
  for (const [lx, lz] of [
    [-0.38, -0.38],
    [0.38, -0.38],
    [-0.38, 0.38],
    [0.38, 0.38],
  ]) {
    const leg = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 0.06), mats.metalPole));
    leg.position.set(lx, 0.34, lz);
    group.add(leg);
  }

  // Two chairs (backrest ~0.78m = waist height relative to 1.24m person)
  const addChair = (cx: number, cz: number, rotY: number) => {
    const chair = new THREE.Group();
    const seat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.46), mats.benchWood));
    seat.position.y = 0.42;
    seat.castShadow = true;
    const back = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.055), mats.benchWood));
    back.position.set(0, 0.64, -0.2);
    back.castShadow = true;
    for (const [lx, lz] of [
      [-0.18, -0.18],
      [0.18, -0.18],
      [-0.18, 0.18],
      [0.18, 0.18],
    ]) {
      const l = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.42, 0.045), mats.metalPole));
      l.position.set(lx, 0.21, lz);
      chair.add(l);
    }
    chair.add(seat, back);
    chair.position.set(cx, 0, cz);
    chair.rotation.y = rotY;
    group.add(chair);
  };

  addChair(-0.82, 0.1, Math.PI / 2 - 0.15);
  addChair(0.82, -0.08, -Math.PI / 2 + 0.2);

  addContactShadow(group, mats, 2.4, 1.5, 0.014);
  return group;
}

/**
 * Low-poly rooftop bench.
 */
function createRooftopBench(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const len = 1.85;
  for (const lx of [-0.72, 0.72]) {
    const leg = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.5), mats.metalPole));
    leg.position.set(lx, 0.21, 0);
    const backPost = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.42, 0.065), mats.metalPole));
    backPost.position.set(lx, 0.6, -0.2);
    backPost.rotation.x = -0.14;
    group.add(leg, backPost);
  }
  for (let i = 0; i < 3; i++) {
    const slat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(len, 0.055, 0.13), mats.woodBrown));
    slat.position.set(0, 0.44, -0.15 + i * 0.15);
    slat.castShadow = true;
    group.add(slat);
  }
  for (let i = 0; i < 2; i++) {
    const bSlat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(len, 0.11, 0.05), mats.woodBrown));
    bSlat.position.set(0, 0.59 + i * 0.15, -0.21 - i * 0.02);
    bSlat.rotation.x = -0.14;
    group.add(bSlat);
  }
  addContactShadow(group, mats, len + 0.35, 0.9, 0.014);
  return group;
}

/**
 * Geometric shrubs (~knee-high 0.48m), leafy potted plants, and empty planters.
 */
function createPlanterSet(
  mats: SceneMaterialLibrary,
  mode: 'shrub' | 'leafy' | 'empty',
  length = 1.75,
  seed = 1,
): THREE.Group {
  const group = new THREE.Group();
  const boxH = 0.38;

  if (mode === 'empty') {
    // Hollow dark planter box (4 walls + dark recessed floor)
    const wallT = 0.1;
    const wFront = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(length, boxH, wallT), mats.rooftopWallDark));
    wFront.position.set(0, boxH * 0.5, 0.31);
    const wBack = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(length, boxH, wallT), mats.rooftopWallDark));
    wBack.position.set(0, boxH * 0.5, -0.31);
    const wLeft = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(wallT, boxH, 0.68), mats.rooftopWallDark));
    wLeft.position.set(-length * 0.5 + wallT * 0.5, boxH * 0.5, 0);
    const wRight = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(wallT, boxH, 0.68), mats.rooftopWallDark));
    wRight.position.set(length * 0.5 - wallT * 0.5, boxH * 0.5, 0);
    const floor = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(length - 0.16, 0.08, 0.52), mats.wallForeground));
    floor.position.y = 0.06;
    group.add(wFront, wBack, wLeft, wRight, floor);
  } else {
    const box = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(length, boxH, 0.68, 0.04), mats.rooftopWallDark),
    );
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);

    if (mode === 'shrub') {
      const count = 4;
      for (let i = 0; i < count; i++) {
        const u = (i / (count - 1)) * 2 - 1;
        const geo = i % 2 === 0 ? new THREE.IcosahedronGeometry(0.24, 0) : new THREE.DodecahedronGeometry(0.22, 0);
        const shrub = tagMesh(new THREE.Mesh(geo, i % 2 === 0 ? mats.plantLeafGreen : mats.shrubDark));
        shrub.position.set(u * (length * 0.33), boxH + 0.14, ((i % 3) - 1) * 0.08);
        shrub.rotation.set(i + seed, i * 0.9, 0.2);
        shrub.scale.set(1.12, 0.85, 1.0);
        shrub.castShadow = true;
        group.add(shrub);
      }
    } else {
      // Leafy faceted low-poly fronds (~knee-high to mid-thigh)
      for (let c = -1; c <= 1; c++) {
        const cx = c * (length * 0.28);
        for (let f = 0; f < 5; f++) {
          const a = (f / 5) * Math.PI * 2 + seed;
          const frond = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.05), mats.plantLeafGreen));
          frond.position.set(cx + Math.cos(a) * 0.12, boxH + 0.18, Math.sin(a) * 0.12);
          frond.rotation.y = -a;
          frond.rotation.z = 0.45;
          frond.castShadow = true;
          group.add(frond);
        }
      }
    }
  }

  addContactShadow(group, mats, length + 0.28, 0.96, 0.014);
  return group;
}

/**
 * Corner Rooftop Billboard Frame (steel truss + small abstract magenta/cyan sign color blocks, NO text).
 */
function createBillboardFrame(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();

  // Two vertical steel legs + angled rear struts
  for (const sx of [-1.65, 1.65]) {
    const leg = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.6, 0.1), mats.metalPole));
    leg.position.set(sx, 1.8, 0);
    leg.castShadow = true;
    const strut = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.5, 0.07), mats.metalPole));
    strut.position.set(sx, 1.15, -0.78);
    strut.rotation.x = 0.56;
    group.add(leg, strut);
  }
  // Horizontal steel frame bars
  for (const hy of [1.75, 2.65, 3.55]) {
    const bar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 0.08), mats.metalPole));
    bar.position.set(0, hy, 0);
    group.add(bar);
  }
  // Small abstract glowing cyan & magenta geometric color blocks (no legible text!)
  const cyanStrip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.1), mats.neonCyan), {
    isEmissive: true,
  });
  cyanStrip.position.set(-0.25, 3.12, 0.06);
  const magBlock = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 0.1), mats.neonMagenta), {
    isEmissive: true,
  });
  magBlock.position.set(0.95, 2.24, 0.06);
  group.add(cyanStrip, magBlock);

  return group;
}

/**
 * Utility floor props: blocky handcart, broom, mop, paint bucket, plastic buckets, folding chair, shoes, coiled pipe.
 */
function createHandcart(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const deck = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.08, 1.15), mats.ductMetal));
  deck.position.y = 0.24;
  deck.castShadow = true;
  const handleL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.85, 0.05), mats.metalPole));
  handleL.position.set(-0.34, 0.66, -0.52);
  const handleR = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.85, 0.05), mats.metalPole));
  handleR.position.set(0.34, 0.66, -0.52);
  const cross = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.05, 0.05), mats.metalPole));
  cross.position.set(0, 1.06, -0.52);
  const wheelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 8);
  wheelGeo.rotateZ(Math.PI / 2);
  const highWheelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 28);
  highWheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.36, 0.38],
    [0.36, 0.38],
    [-0.36, -0.38],
    [0.36, -0.38],
  ]) {
    const w = tagMesh(new THREE.Mesh(wheelGeo, mats.tireDark), { qualityTier: 'low' });
    w.position.set(wx, 0.14, wz);
    group.add(w);
    addHighPolyTwin(group, w, highWheelGeo);
  }
  // Small crate resting on handcart
  const box = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.56, 0.44, 0.56, 0.04), mats.crateMid));
  box.position.set(0, 0.28, 0.12);
  box.castShadow = true;
  group.add(deck, handleL, handleR, cross, box);
  addContactShadow(group, mats, 1.15, 1.45, 0.012);
  return group;
}

function createCleaningProps(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();

  // Paint bucket
  const bucket = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.34, 8), mats.bucketBlue), {
    qualityTier: 'low',
  });
  bucket.position.set(0, 0.17, 0);
  bucket.castShadow = true;
  const lidRim = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 8), mats.awningOchre), {
    qualityTier: 'low',
  });
  lidRim.position.set(0, 0.34, 0);
  group.add(bucket, lidRim);
  addHighPolyTwin(group, bucket, new THREE.CylinderGeometry(0.2, 0.16, 0.34, 28));
  addHighPolyTwin(group, lidRim, new THREE.CylinderGeometry(0.21, 0.21, 0.04, 28));

  // Mop resting in/beside paint bucket
  const mopStick = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.25, 5), mats.woodBrown), {
    qualityTier: 'low',
  });
  mopStick.position.set(0.12, 0.65, 0.05);
  mopStick.rotation.z = -0.18;
  const mopHead = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.16), mats.rooftopCement));
  mopHead.position.set(0.02, 0.1, 0.05);
  group.add(mopStick, mopHead);
  addHighPolyTwin(group, mopStick, new THREE.CylinderGeometry(0.022, 0.022, 1.25, 24));

  // Broom angled beside bucket
  const broomStick = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.22, 5), mats.woodBrown), {
    qualityTier: 'low',
  });
  broomStick.position.set(0.55, 0.6, -0.06);
  broomStick.rotation.z = 0.22;
  const bristles = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.09), mats.awningOchre));
  bristles.position.set(0.68, 0.08, -0.06);
  group.add(broomStick, bristles);
  addHighPolyTwin(group, broomStick, new THREE.CylinderGeometry(0.02, 0.02, 1.22, 24));

  addContactShadow(group, mats, 1.2, 0.7, 0.012);
  return group;
}

function createFoldingChairAndShoes(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();

  // Simple blocky folding chair
  const seat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.42), mats.awningTeal));
  seat.position.set(0, 0.4, 0);
  const back = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.04), mats.awningTeal));
  back.position.set(0, 0.64, -0.2);
  back.rotation.x = -0.18;
  for (const sx of [-0.21, 0.21]) {
    const leg1 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.56, 0.035), mats.metalPole));
    leg1.position.set(sx, 0.24, 0);
    leg1.rotation.x = 0.42;
    const leg2 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.72, 0.035), mats.metalPole));
    leg2.position.set(sx, 0.34, -0.06);
    leg2.rotation.x = -0.35;
    group.add(leg1, leg2);
  }
  group.add(seat, back);

  // Pair of small blocky shoes resting neatly on the floor next to the chair
  for (const [sx, sz, ry] of [
    [0.52, 0.16, 0.15],
    [0.68, 0.12, -0.1],
  ]) {
    const shoe = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.24), mats.pedestrianMid));
    shoe.position.set(sx, 0.04, sz);
    shoe.rotation.y = ry;
    group.add(shoe);
  }

  addContactShadow(group, mats, 1.2, 0.9, 0.012);
  return group;
}

/**
 * Corner clothes drying pole with blocky towels & cloths hanging in a breeze (animated!).
 */
function createClothesPoleWithCloths(mats: SceneMaterialLibrary): {
  group: THREE.Group;
  cloths: THREE.Group[];
} {
  const group = new THREE.Group();
  const span = 2.65;
  const h = 1.85;

  for (const sx of [-span * 0.5, span * 0.5]) {
    const base = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.18, 6), mats.rooftopCementAlt), {
      qualityTier: 'low',
    });
    base.position.set(sx, 0.09, 0);
    const pole = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, h, 6), mats.metalPole), {
      qualityTier: 'low',
    });
    pole.position.set(sx, h * 0.5 + 0.08, 0);
    pole.castShadow = true;
    group.add(base, pole);
    addHighPolyTwin(group, base, new THREE.CylinderGeometry(0.22, 0.26, 0.18, 24));
    addHighPolyTwin(group, pole, new THREE.CylinderGeometry(0.035, 0.042, h, 24));
  }
  const crossBar = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, span + 0.35, 6), mats.ductMetal), {
    qualityTier: 'low',
  });
  crossBar.rotation.z = Math.PI / 2;
  crossBar.position.set(0, h, 0);
  group.add(crossBar);
  addHighPolyTwin(group, crossBar, new THREE.CylinderGeometry(0.028, 0.028, span + 0.35, 24));

  // Blocky towels & hanging cloths pivoted at the top crossbar so they sway in the breeze
  const cloths: THREE.Group[] = [];
  const clothSpecs: Array<{ x: number; w: number; l: number; mat: THREE.MeshStandardMaterial }> = [
    { x: -0.92, w: 0.44, l: 0.72, mat: mats.ceramicCream },
    { x: -0.34, w: 0.52, l: 0.88, mat: mats.awningTeal },
    { x: 0.28, w: 0.46, l: 0.66, mat: mats.awningOchre },
    { x: 0.84, w: 0.42, l: 0.78, mat: mats.sofaPlum },
  ];
  for (const cs of clothSpecs) {
    const pivot = new THREE.Group();
    pivot.userData.isDynamic = true;
    pivot.position.set(cs.x, h - 0.02, 0);
    const body = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(cs.w, cs.l, 0.07), cs.mat));
    body.position.set(0, -cs.l * 0.5, 0);
    body.castShadow = true;
    const foldTop = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(cs.w + 0.02, 0.08, 0.1), cs.mat));
    foldTop.position.set(0, 0.01, 0);
    pivot.add(body, foldTop);
    group.add(pivot);
    cloths.push(pivot);
  }

  addContactShadow(group, mats, span + 0.5, 0.8, 0.012);
  return { group, cloths };
}

/**
 * Worn low-poly blocky sofa resting against the rooftop brick wall.
 */
function createWornBlockySofa(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const base = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(2.05, 0.32, 0.86, 0.04), mats.woodBrown));
  base.position.y = 0.08;
  base.castShadow = true;
  group.add(base);

  // Two slightly uneven worn seat cushions
  for (const [cx, rot] of [
    [-0.44, 0.02],
    [0.44, -0.025],
  ]) {
    const cushion = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.84, 0.2, 0.72, 0.05), mats.sofaPlum));
    cushion.position.set(cx, 0.36, 0.04);
    cushion.rotation.z = rot;
    cushion.castShadow = true;
    group.add(cushion);
  }

  // Sloped chunky backrest & worn armrests
  const back = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.76, 0.56, 0.24, 0.05), mats.sofaPlum));
  back.position.set(0, 0.38, -0.32);
  back.rotation.x = -0.12;
  back.castShadow = true;
  for (const ax of [-0.94, 0.94]) {
    const arm = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.24, 0.52, 0.86, 0.05), mats.sofaPlum));
    arm.position.set(ax, 0.16, 0);
    arm.castShadow = true;
    group.add(arm);
  }
  // Small throw cloth draped over one armrest
  const throwCloth = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.44), mats.burlapTan));
  throwCloth.position.set(0.95, 0.52, 0.12);
  group.add(back, throwCloth);

  addContactShadow(group, mats, 2.35, 1.2, 0.014);
  return group;
}

/**
 * Small food bowl & blocky sitting cat silhouette beside the railing (with subtle animated tail!).
 */
function createCatAndBowl(mats: SceneMaterialLibrary): {
  group: THREE.Group;
  tail: THREE.Group;
} {
  const group = new THREE.Group();

  // Small cream food bowl
  const bowl = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.095, 0.07, 7), mats.ceramicCream), {
    qualityTier: 'low',
  });
  bowl.position.set(0.36, 0.035, 0.08);
  const food = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 7), mats.woodBrown), {
    qualityTier: 'low',
  });
  food.position.set(0.36, 0.068, 0.08);
  group.add(bowl, food);
  addHighPolyTwin(group, bowl, new THREE.CylinderGeometry(0.12, 0.095, 0.07, 28));
  addHighPolyTwin(group, food, new THREE.CylinderGeometry(0.09, 0.09, 0.02, 28));

  // Blocky low-poly sitting cat silhouette (~0.36m tall)
  const body = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.2, 0.26, 0.24, 0.04), mats.pedestrianDark));
  body.position.set(0, 0, 0);
  body.castShadow = true;
  const head = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.16, 0.15, 0.16, 0.03), mats.pedestrianDark));
  head.position.set(0, 0.24, 0.04);
  for (const ex of [-0.055, 0.055]) {
    const ear = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.08, 3), mats.pedestrianDark));
    ear.position.set(ex, 0.41, 0.04);
    group.add(ear);
  }
  // Articulated curled tail
  const tail = new THREE.Group();
  tail.userData.isDynamic = true;
  tail.position.set(0, 0.06, -0.12);
  const tailSeg1 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.18), mats.pedestrianDark));
  tailSeg1.position.set(0.04, 0.04, -0.08);
  tailSeg1.rotation.y = -0.35;
  const tailSeg2 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.04), mats.pedestrianDark));
  tailSeg2.position.set(0.09, 0.11, -0.16);
  tail.add(tailSeg1, tailSeg2);

  group.add(body, head, tail);
  addContactShadow(group, mats, 0.85, 0.55, 0.012);
  return { group, tail };
}

/**
 * Distant City High-Rise with uneven warm yellow + cold white windows (some rows fully dark),
 * rooftop machinery rooms, AC-unit rows, small terraces, and slim antennas.
 */
function createDistantCityTower(
  mats: SceneMaterialLibrary,
  w: number,
  d: number,
  stories: number,
  seed: number,
  options: { isOuterHaze?: boolean; hasAntenna?: boolean; hasTerrace?: boolean } = {},
): THREE.Group {
  const group = new THREE.Group();
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const totalH = stories * STORY_HEIGHT;
  const wallMat = options.isOuterHaze ? mats.wallDistant : seed % 2 === 0 ? mats.wallDarkB : mats.wallDarkC;

  const body = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(w, totalH, d, 0.12), wallMat));
  group.add(body);

  // Rooftop machinery room + AC-unit row
  const machRoom = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(w * 0.42, 2.2, d * 0.38, 0.08), mats.roofDark),
  );
  machRoom.position.set(-w * 0.18, totalH, -d * 0.12);
  group.add(machRoom);

  for (let i = 0; i < 3; i++) {
    const ac = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.65), mats.ductMetal));
    ac.position.set(w * 0.12 + i * 1.15, totalH + 0.36, d * 0.2);
    group.add(ac);
  }

  // Optional stepped small terrace
  if (options.hasTerrace && stories >= 6) {
    const terr = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 0.3, 1.4), mats.roofDark));
    terr.position.set(w * 0.15, (stories - 2) * STORY_HEIGHT, d * 0.5 + 0.55);
    group.add(terr);
  }

  // Optional slim antenna
  if (options.hasAntenna) {
    const antH = 4.5 + rand() * 5.0;
    const pole = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, antH, 5), mats.metalPole), {
      qualityTier: 'low',
    });
    pole.position.set(w * 0.28, totalH + antH * 0.5, -d * 0.2);
    group.add(pole);
    addHighPolyTwin(group, pole, new THREE.CylinderGeometry(0.05, 0.1, antH, 24));
  }

  // Warm yellow & cold white small window squares — increased staggered density with realistic dark rows!
  const cols = Math.max(2, Math.floor((w - 1.4) / 1.65));
  const stepX = (w - 1.8) / Math.max(1, cols - 1);
  for (let floor = 1; floor < stories; floor++) {
    // Keep ~22% of rows dark for staggered rhythm while increasing overall city light-sea density
    if (rand() < 0.22) continue;

    const fy = floor * STORY_HEIGHT + STORY_HEIGHT * 0.5;
    for (let c = 0; c < cols; c++) {
      if (rand() > (options.isOuterHaze ? 0.36 : 0.54)) continue;
      const wx = cols === 1 ? 0 : -(w - 1.8) * 0.5 + c * stepX;
      const winMat = rand() < 0.58 ? mats.windowWarm : mats.windowColdWhite;
      const win = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.14), winMat), {
        isEmissive: true,
      });
      win.position.set(wx, fy, d * 0.5 + 0.04);
      group.add(win);
    }
  }

  return group;
}

/**
 * Updated Scene 02: Rooftop Hexagonal Pavilion (Center-Right), Cylindrical Water Tower with Uplight,
 * Warm String Lights, Brick Wall & Chain Railing, Concrete Cracks & Puddles, Rich Rooftop Props,
 * Skybridges, and Distant City Light Sea.
 */
export function buildRooftopWorld(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'scene-rooftop';

  const skyGroup = buildRooftopSky(mats);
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
  // 1. ROOFTOP FLOOR: MATTE DARK GRAY CONCRETE, CRACKS, PUDDLES, BRICKS, COILED PIPE
  // =========================================================================
  const baysX = 12; // 12 * 1.65 = 19.8m -> x in [-10.0, +9.8]
  const baysZ = 9;  // 9 * 1.65 = 14.85m -> z in [-7.85, +7.0]
  const deckW = baysX * RAILING_BAY_WIDTH;
  const deckD = baysZ * RAILING_BAY_WIDTH;
  const minX = -10.0;
  const maxX = minX + deckW;
  const maxZ = 7.0;
  const minZ = maxZ - deckD;
  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;

  // Host building mass descending 7 stories below the rooftop deck
  const hostBuilding = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(deckW + 0.4, 26, deckD + 0.4, 0.16), mats.wallDarkC),
  );
  hostBuilding.position.set(centerX, -26.0, centerZ);
  hostBuilding.receiveShadow = true;
  groundGroup.add(hostBuilding);

  // Matte dark gray concrete slabs
  const cols = 6;
  const rows = 5;
  const slabW = (deckW - 0.8) / cols;
  const slabD = (deckD - 0.8) / rows;
  for (let ix = 0; ix < cols; ix++) {
    for (let iz = 0; iz < rows; iz++) {
      const slab = tagMesh(
        new THREE.Mesh(
          new THREE.BoxGeometry(slabW - 0.06, 0.08, slabD - 0.06),
          (ix + iz) % 2 === 0 ? mats.rooftopCement : mats.rooftopCementAlt,
        ),
      );
      slab.position.set(
        minX + 0.4 + (ix + 0.5) * slabW,
        -0.02,
        minZ + 0.4 + (iz + 0.5) * slabD,
      );
      slab.receiveShadow = true;
      groundGroup.add(slab);
    }
  }

  // Distinct geometric concrete crack lines (separated in tone)
  const crackSegments: Array<[number, number, number, number, number]> = [
    [-2.4, 2.2, 2.6, 0.06, 0.35],
    [-1.1, 2.65, 1.4, 0.05, -0.55],
    [1.8, 3.8, 2.2, 0.055, 0.18],
    [-5.2, -0.8, 2.8, 0.06, -0.25],
    [4.6, -3.4, 1.9, 0.05, 0.62],
  ];
  for (const [cx, cz, len, w, rotY] of crackSegments) {
    const crack = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(len, 0.015, w), mats.rooftopCrack));
    crack.position.set(cx, 0.022, cz);
    crack.rotation.y = rotY;
    groundGroup.add(crack);
  }

  // Small concrete puddles carrying simplified reflected color blocks
  const addPuddle = (
    x: number,
    z: number,
    rx: number,
    rz: number,
    rotY: number,
    reflMat: THREE.MeshBasicMaterial,
    reflMat2?: THREE.MeshBasicMaterial,
  ) => {
    const shape = new THREE.Shape();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const jitter = 0.85 + ((i * 19) % 5) * 0.06;
      const px = Math.cos(a) * rx * jitter;
      const pz = Math.sin(a) * rz * jitter;
      if (i === 0) shape.moveTo(px, pz);
      else shape.lineTo(px, pz);
    }
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    const pMesh = tagMesh(new THREE.Mesh(geo, mats.puddleSurface), { isReflection: true });
    pMesh.position.set(x, 0.025, z);
    pMesh.rotation.y = rotY;
    groundGroup.add(pMesh);

    const bGeo = new THREE.PlaneGeometry(rx * 1.1, rz * 1.5, 4, 8);
    bGeo.rotateX(-Math.PI / 2);
    const band = tagMesh(new THREE.Mesh(bGeo, reflMat), { isReflection: true });
    band.position.set(x, 0.032, z);
    band.rotation.y = rotY + 0.3;
    band.renderOrder = 2;
    groundGroup.add(band);

    if (reflMat2) {
      const b2Geo = new THREE.PlaneGeometry(rx * 0.6, rz * 1.0, 4, 6);
      b2Geo.rotateX(-Math.PI / 2);
      const band2 = tagMesh(new THREE.Mesh(b2Geo, reflMat2), { isReflection: true });
      band2.position.set(x - rx * 0.2, 0.035, z + rz * 0.1);
      band2.rotation.y = rotY + 0.3;
      band2.renderOrder = 2;
      groundGroup.add(band2);
    }
  };

  addPuddle(-0.5, 2.1, 1.45, 1.05, -0.2, mats.reflWarm, mats.reflCyan);
  addPuddle(-3.8, 3.6, 1.25, 0.88, 0.32, mats.reflWarm, mats.reflMagenta);
  addPuddle(-0.2, -1.8, 1.15, 0.85, -0.45, mats.reflCyan, mats.reflPurple);
  addPuddle(2.6, 3.9, 1.05, 0.72, 0.15, mats.reflWarm);

  // Scattered block bricks resting on the concrete floor
  const looseBricks: Array<[number, number, number]> = [
    [-4.6, 5.1, 0.25],
    [-4.35, 5.25, -0.4],
    [-4.5, 5.45, 0.8],
    [6.6, 4.9, 0.15],
    [6.85, 4.75, 0.65],
    [-2.1, -3.9, -0.3],
  ];
  for (const [bx, bz, ry] of looseBricks) {
    const brick = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.12), mats.rooftopBrick));
    brick.position.set(bx, 0.045, bz);
    brick.rotation.y = ry;
    groundGroup.add(brick);
  }

  // Coiled Pipe resting on the concrete floor
  const coilGroup = new THREE.Group();
  coilGroup.position.set(-4.2, 0.06, -1.9);
  for (let r = 0; r < 3; r++) {
    const ring = tagMesh(
      new THREE.Mesh(new THREE.TorusGeometry(0.42 - r * 0.03, 0.045, 5, 10), mats.metalPole),
      { qualityTier: 'low' },
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = r * 0.085;
    coilGroup.add(ring);
    addHighPolyTwin(coilGroup, ring, new THREE.TorusGeometry(0.42 - r * 0.03, 0.045, 16, 36));
  }
  groundGroup.add(coilGroup);

  // Perimeter: Low Dark Brown-Red Brick Wall, Chain Railing, Exposed Drainpipes & Antenna Poles
  const frontWall = createBrickWallAndChainRailing(baysX, mats, true, true);
  frontWall.position.set(minX, 0, maxZ);
  groundGroup.add(frontWall);

  const leftWall = createBrickWallAndChainRailing(baysZ, mats, true, false);
  leftWall.position.set(minX, 0, maxZ);
  leftWall.rotation.y = Math.PI / 2;
  groundGroup.add(leftWall);

  const farWall = createBrickWallAndChainRailing(baysX, mats, false, true);
  farWall.position.set(minX, 0, minZ);
  groundGroup.add(farWall);

  const rightWall = createBrickWallAndChainRailing(baysZ, mats, false, false);
  rightWall.position.set(maxX, 0, maxZ);
  rightWall.rotation.y = Math.PI / 2;
  groundGroup.add(rightWall);

  // Exposed horizontal metal drainpipe running continuously along the base of the left & far brick walls
  const basePipeLeft = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, deckD - 0.9, 6), mats.ductMetal),
    { qualityTier: 'low' },
  );
  basePipeLeft.rotation.x = Math.PI / 2;
  basePipeLeft.position.set(minX + 0.26, 0.12, centerZ);
  const basePipeFar = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, deckW - 0.9, 6), mats.ductMetal),
    { qualityTier: 'low' },
  );
  basePipeFar.rotation.z = Math.PI / 2;
  basePipeFar.position.set(centerX, 0.12, minZ + 0.26);
  groundGroup.add(basePipeLeft, basePipeFar);
  addHighPolyTwin(groundGroup, basePipeLeft, new THREE.CylinderGeometry(0.055, 0.055, deckD - 0.9, 24));
  addHighPolyTwin(groundGroup, basePipeFar, new THREE.CylinderGeometry(0.055, 0.055, deckW - 0.9, 24));
  for (let bx = minX + 1.5; bx < maxX - 1.0; bx += 3.2) {
    const clamp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.16), mats.metalPole));
    clamp.position.set(bx, 0.12, minZ + 0.26);
    groundGroup.add(clamp);
  }

  // Geometric dark-green weed tufts sprouting cleanly out of the brick wall base & concrete joints
  const weedSpots: Array<[number, number, number]> = [
    [-8.6, maxZ - 0.3, 0.9],
    [-2.8, maxZ - 0.28, 1.1],
    [4.4, maxZ - 0.3, 0.85],
    [minX + 0.32, 0.6, 1.0],
    [minX + 0.32, -2.8, 0.9],
    [-4.1, minZ + 0.32, 1.05],
    [2.6, minZ + 0.32, 0.85],
    [maxX - 0.32, -1.8, 0.95],
  ];
  for (const [wx, wz, sc] of weedSpots) {
    for (let b = 0; b < 3; b++) {
      const blade = tagMesh(
        new THREE.Mesh(
          new THREE.ConeGeometry(0.055 * sc, (0.22 + (b % 2) * 0.08) * sc, 4),
          b % 2 === 0 ? mats.plantLeafGreen : mats.shrubTeal,
        ),
      );
      blade.position.set(wx + (b - 1) * 0.06, 0.1 * sc, wz + (b === 1 ? 0.04 : -0.02));
      blade.rotation.z = (b - 1) * 0.34;
      blade.rotation.x = (b % 2 === 0 ? 1 : -1) * 0.16;
      groundGroup.add(blade);
    }
  }

  // Perimeter slim antenna poles on far corners
  for (const [ax, az] of [
    [minX + 0.3, minZ + 0.3],
    [maxX - 0.3, minZ + 0.3],
  ]) {
    const ant = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.05, 3.6, 5), mats.metalPole), {
      qualityTier: 'low',
    });
    ant.position.set(ax, 1.8 + BRICK_WALL_HEIGHT, az);
    const bar1 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.04, 0.04), mats.metalPole));
    bar1.position.set(ax, 3.1 + BRICK_WALL_HEIGHT, az);
    const bar2 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.04), mats.metalPole));
    bar2.position.set(ax, 3.5 + BRICK_WALL_HEIGHT, az);
    groundGroup.add(ant, bar1, bar2);
    addHighPolyTwin(groundGroup, ant, new THREE.CylinderGeometry(0.032, 0.05, 3.6, 24));
  }

  // =========================================================================
  // 2. FOCAL ANCHOR: CENTER-RIGHT HEXAGONAL PAVILION & CYLINDRICAL WATER TOWER
  // =========================================================================
  const pavPos = new THREE.Vector3(3.2, 0, -0.5);
  const { group: pavilion, eaveCorners, flag: pavilionFlag } = createHexPavilion(mats);
  pavilion.position.copy(pavPos);
  pavilion.rotation.y = -0.25;
  focalGroup.add(pavilion);

  const towerPos = new THREE.Vector3(-0.35, 0, -4.7);
  const waterTower = createWaterTowerWithAnnex(mats);
  waterTower.position.copy(towerPos);
  focalGroup.add(waterTower);

  // Warm String Lights running along the perimeter railing posts all the way to the Pavilion Eaves!
  pavilion.updateMatrixWorld(true);
  const cornerWorldA = eaveCorners[0].clone().applyMatrix4(pavilion.matrixWorld);
  const cornerWorldB = eaveCorners[5].clone().applyMatrix4(pavilion.matrixWorld);
  const cornerWorldC = eaveCorners[1].clone().applyMatrix4(pavilion.matrixWorld);
  const railAnchorRight = new THREE.Vector3(maxX - 0.1, RAILING_HEIGHT + 0.4, 2.0);
  const railAnchorRightFront = new THREE.Vector3(maxX - 0.1, RAILING_HEIGHT + 0.32, maxZ - 0.4);
  const railAnchorFrontMid = new THREE.Vector3(3.2, RAILING_HEIGHT + 0.25, maxZ - 0.1);
  const railAnchorFar = new THREE.Vector3(5.8, RAILING_HEIGHT + 0.35, minZ + 0.1);
  const railAnchorMidFar = new THREE.Vector3(1.6, RAILING_HEIGHT + 0.25, minZ + 0.1);
  const railAnchorLeftFar = new THREE.Vector3(-4.2, RAILING_HEIGHT + 0.25, minZ + 0.1);

  focalGroup.add(
    createStringLightRun(cornerWorldA, railAnchorRight, 0.32, 6, mats),
    createStringLightRun(cornerWorldB, railAnchorFar, 0.36, 7, mats),
    createStringLightRun(cornerWorldC, railAnchorFrontMid, 0.38, 7, mats),
    createStringLightRun(railAnchorRight, railAnchorRightFront, 0.22, 6, mats),
    createStringLightRun(railAnchorFar, railAnchorMidFar, 0.22, 6, mats),
    createStringLightRun(railAnchorMidFar, railAnchorLeftFar, 0.24, 6, mats),
  );

  // Corner Hanging Light pole near the terrace edge spreading a warm halo
  const hangPolePos = new THREE.Vector3(7.9, 0, 5.6);
  const hangPole = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 3.2, 6), mats.metalPole), {
    qualityTier: 'low',
  });
  hangPole.position.set(hangPolePos.x, 1.6, hangPolePos.z);
  const hangArm = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.055, 0.055), mats.metalPole));
  hangArm.position.set(hangPolePos.x - 0.5, 3.15, hangPolePos.z);
  const hangCord = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.35, 4), mats.metalPole), {
    qualityTier: 'low',
  });
  hangCord.position.set(hangPolePos.x - 1.0, 2.96, hangPolePos.z);
  const hangBulb = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), mats.pavilionCoreGlow), {
    isEmissive: true,
  });
  hangBulb.position.set(hangPolePos.x - 1.0, 2.74, hangPolePos.z);
  focalGroup.add(hangPole, hangArm, hangCord, hangBulb);
  addHighPolyTwin(focalGroup, hangPole, new THREE.CylinderGeometry(0.05, 0.07, 3.2, 24));
  addHighPolyTwin(focalGroup, hangCord, new THREE.CylinderGeometry(0.015, 0.015, 0.35, 16));

  // =========================================================================
  // 3. MIDGROUND & FOREGROUND PROPS + SCALE REFERENCES
  // =========================================================================
  // Foreground wall & dark green geometric shrubs, leafy plants & empty planters framing the view
  const planter1 = createPlanterSet(mats, 'shrub', 2.0, 1);
  planter1.position.set(-4.6, 0, maxZ - 0.62);
  const planter2 = createPlanterSet(mats, 'leafy', 1.8, 2);
  planter2.position.set(-1.1, 0, maxZ - 0.62);
  const planter3 = createPlanterSet(mats, 'empty', 1.6, 3);
  planter3.position.set(2.4, 0, maxZ - 0.62);
  const planter4 = createPlanterSet(mats, 'shrub', 1.9, 4);
  planter4.position.set(minX + 0.62, 0, 3.4);
  planter4.rotation.y = Math.PI / 2;
  const planter5 = createPlanterSet(mats, 'leafy', 1.7, 5);
  planter5.position.set(maxX - 0.62, 0, 1.2);
  planter5.rotation.y = Math.PI / 2;
  propsGroup.add(planter1, planter2, planter3, planter4, planter5);

  // Corner clutter zone (mid-left corner): old wooden pallets, crates, plastic buckets & billboard frame
  const palletStack = createWoodenPallet(mats, 3);
  palletStack.position.set(-8.1, 0, -4.6);
  palletStack.rotation.y = 0.14;
  propsGroup.add(palletStack);

  const cornerCrate1 = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.82, 0.72, 0.76, 0.05), mats.woodBrown),
  );
  cornerCrate1.position.set(-6.6, 0, -5.2);
  cornerCrate1.rotation.y = -0.18;
  cornerCrate1.castShadow = true;
  const cornerCrate2 = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.64, 0.56, 0.64, 0.04), mats.crateMid),
  );
  cornerCrate2.position.set(-6.5, 0.72, -5.15);
  cornerCrate2.rotation.y = 0.25;
  cornerCrate2.castShadow = true;
  propsGroup.add(cornerCrate1, cornerCrate2);

  // Plastic buckets beside corner pallets
  for (const [px, pz, mat] of [
    [-7.3, -3.5, mats.bucketBlue] as const,
    [-6.85, -3.3, mats.awningOchre] as const,
  ]) {
    const b = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.34, 8), mat), {
      qualityTier: 'low',
    });
    b.position.set(px, 0.17, pz);
    b.castShadow = true;
    propsGroup.add(b);
    addHighPolyTwin(propsGroup, b, new THREE.CylinderGeometry(0.19, 0.15, 0.34, 28));
  }

  // Corner Billboard Frame (far-left corner angled toward the terrace)
  const billboard = createBillboardFrame(mats);
  billboard.position.set(-7.2, 0, -6.4);
  billboard.rotation.y = 0.42;
  propsGroup.add(billboard);

  // Around the pavilion: benches, small square table & two chairs
  const tableChairs = createTableAndTwoChairs(mats);
  tableChairs.position.set(0.2, 0, 2.8);
  tableChairs.rotation.y = 0.28;
  propsGroup.add(tableChairs);

  const benchA = createRooftopBench(mats);
  benchA.position.set(5.4, 0, 3.6);
  benchA.rotation.y = -0.55;
  const benchB = createRooftopBench(mats);
  benchB.position.set(6.9, 0, -3.2);
  benchB.rotation.y = -Math.PI / 2 - 0.15;
  propsGroup.add(benchA, benchB);

  // Floor props: blocky handcart, broom, mop & paint bucket
  const handcart = createHandcart(mats);
  handcart.position.set(-3.4, 0, -0.8);
  handcart.rotation.y = 0.62;
  propsGroup.add(handcart);

  const cleaning = createCleaningProps(mats);
  cleaning.position.set(-1.8, 0, -2.1);
  cleaning.rotation.y = 0.45;
  propsGroup.add(cleaning);

  // Scale reference floor props: blocky bicycle + folding chair & pair of shoes
  const bike = createBlockyBicycle(mats);
  bike.position.set(-6.9, 0, 3.6);
  bike.rotation.y = 0.85;
  bike.rotation.x = 0.14; // Leaning casually on kickstand
  propsGroup.add(bike);

  const chairShoes = createFoldingChairAndShoes(mats);
  chairShoes.position.set(4.8, 0, 5.5);
  chairShoes.rotation.y = Math.PI - 0.35;
  propsGroup.add(chairShoes);

  // Corner Clothes Pole with blocky towels & cloths hanging in the rooftop breeze!
  const { group: clothesPole, cloths: hangingCloths } = createClothesPoleWithCloths(mats);
  clothesPole.position.set(-7.6, 0, 0.4);
  clothesPole.rotation.y = Math.PI / 2 - 0.14;
  propsGroup.add(clothesPole);

  // Worn blocky sofa tucked casually against the right-side perimeter brick wall
  const wornSofa = createWornBlockySofa(mats);
  wornSofa.position.set(maxX - 1.15, 0, -0.6);
  wornSofa.rotation.y = -Math.PI / 2;
  propsGroup.add(wornSofa);

  // Small bowl & blocky sitting cat silhouette resting near the foreground-left railing
  const { group: catGroup, tail: catTail } = createCatAndBowl(mats);
  catGroup.position.set(-2.9, 0, maxZ - 1.15);
  catGroup.rotation.y = 0.65;
  propsGroup.add(catGroup);

  // Single blocky back-view silhouette gently pacing & pausing by the far railing holding a cup (~1.24m)
  const person = createScalePedestrian(mats, true);
  person.position.set(4.1, 0, minZ + 0.78);
  person.rotation.y = Math.PI; // Back-view facing the distant city light sea
  const cup = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.11, 6), mats.windowColdWhite), {
    qualityTier: 'low',
  });
  const personRig = person.userData.pedRig as PedestrianRig | undefined;
  if (personRig) {
    cup.position.set(0.01, -0.34, 0.09);
    personRig.armR.add(cup);
    addHighPolyTwin(personRig.armR, cup, new THREE.CylinderGeometry(0.045, 0.038, 0.11, 24));
  } else {
    cup.position.set(0.24, 0.88, 0.14);
    person.add(cup);
    addHighPolyTwin(person, cup, new THREE.CylinderGeometry(0.045, 0.038, 0.11, 24));
  }
  propsGroup.add(person);

  // =========================================================================
  // 4. DISTANT CITY LIGHT SEA: HIGH-RISES, SKYBRIDGES, SIGN BLOCKS & HAZE
  // =========================================================================
  const valleyFloor = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(380, 380), mats.wallForeground));
  valleyFloor.rotation.x = -Math.PI / 2;
  valleyFloor.position.set(0, -26, -40);
  surroundGroup.add(valleyFloor);

  // Pair of mid-far high-rises connected by an elevated skybridge & slim neon color blocks!
  const twinLeft = createDistantCityTower(mats, 11.5, 10.0, 10, 401, {
    hasAntenna: true,
    hasTerrace: true,
  });
  twinLeft.position.set(-4.0, -26, -34.0);
  const twinRight = createDistantCityTower(mats, 11.0, 9.8, 11, 402, {
    hasAntenna: true,
    hasTerrace: true,
  });
  twinRight.position.set(14.5, -26, -33.0);
  surroundGroup.add(twinLeft, twinRight);

  // Elevated skybridge connecting the two high-rises + slim abstract cyan/magenta sign blocks
  const skybridge = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(8.6, 2.1, 2.8), mats.wallDarkB));
  skybridge.position.set(5.2, -26 + 7.2 * STORY_HEIGHT, -33.5);
  const bridgeWindowStrip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.65, 2.92), mats.windowWarm), {
    isEmissive: true,
  });
  bridgeWindowStrip.position.set(5.2, -26 + 7.2 * STORY_HEIGHT, -33.5);
  const bridgeCyanBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.18, 2.98), mats.neonCyan), {
    isEmissive: true,
  });
  bridgeCyanBar.position.set(5.2, -26 + 7.2 * STORY_HEIGHT - 1.05, -33.5);
  const towerMagSign = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.4, 1.8), mats.neonMagenta), {
    isEmissive: true,
  });
  towerMagSign.position.set(8.8, -26 + 8.8 * STORY_HEIGHT, -28.0);
  surroundGroup.add(skybridge, bridgeWindowStrip, bridgeCyanBar, towerMagSign);

  // Surrounding staggered city towers dissolving into purple-blue haze
  const citySpecs: Array<{
    x: number;
    z: number;
    w: number;
    d: number;
    stories: number;
    seed: number;
    outer?: boolean;
    antenna?: boolean;
    terrace?: boolean;
  }> = [
    { x: -24, z: -24, w: 11, d: 9.5, stories: 7, seed: 411, terrace: true },
    { x: 28, z: -20, w: 11, d: 9.5, stories: 8, seed: 412, antenna: true, terrace: true },
    { x: 30, z: -4, w: 10.5, d: 9.5, stories: 6, seed: 413 },
    { x: -30, z: -8, w: 10.5, d: 9.5, stories: 7, seed: 414 },
    { x: -34, z: -44, w: 13, d: 11, stories: 10, seed: 421, outer: true, antenna: true },
    { x: -16, z: -52, w: 14, d: 12, stories: 12, seed: 422, outer: true, antenna: true },
    { x: 6, z: -58, w: 15, d: 12, stories: 13, seed: 423, outer: true, antenna: true },
    { x: 28, z: -48, w: 14, d: 12, stories: 11, seed: 424, outer: true, antenna: true },
    { x: 46, z: -38, w: 13, d: 11, stories: 9, seed: 425, outer: true },
    { x: -26, z: -80, w: 18, d: 14, stories: 14, seed: 431, outer: true, antenna: true },
    { x: 0, z: -86, w: 18, d: 15, stories: 16, seed: 432, outer: true, antenna: true },
    { x: 26, z: -80, w: 17, d: 14, stories: 14, seed: 433, outer: true, antenna: true },
  ];

  for (const cs of citySpecs) {
    const t = createDistantCityTower(mats, cs.w, cs.d, cs.stories, cs.seed, {
      isOuterHaze: cs.outer,
      hasAntenna: cs.antenna,
      hasTerrace: cs.terrace,
    });
    t.position.set(cs.x, -26, cs.z);
    surroundGroup.add(t);
  }

  // Distant valley avenue cars gliding slowly between the high-rises far below
  const valleyCars: Array<{
    mesh: THREE.Group;
    x: number;
    z: number;
    dir: 1 | -1;
    speed: number;
    spin: number;
    phase: number;
  }> = [];
  const valleyCarSpecs: Array<{
    x: number;
    z: number;
    dir: 1 | -1;
    speed: number;
    body: 'carBodyNavy' | 'carBodyPlum' | 'carBodySlate';
    phase: number;
  }> = [
    { x: -24, z: -18.5, dir: 1, speed: 6.5, body: 'carBodyNavy', phase: 0.4 },
    { x: 18, z: -21.5, dir: -1, speed: 7.2, body: 'carBodyPlum', phase: 1.9 },
    { x: -4, z: -18.5, dir: 1, speed: 6.5, body: 'carBodySlate', phase: 3.3 },
  ];
  for (const vc of valleyCarSpecs) {
    const car = createLowPolyCar(mats, vc.body);
    car.position.set(vc.x, -25.95, vc.z);
    car.rotation.y = vc.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    surroundGroup.add(car);
    valleyCars.push({ mesh: car, x: vc.x, z: vc.z, dir: vc.dir, speed: vc.speed, spin: 0, phase: vc.phase });
  }

  // =========================================================================
  // 5. LAYERED LIGHTING RIG (65% Dark Base, 20% Warm Yellow Key, 15% Accents)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0x5b6ec0, 0x282148, 0.56);
  hemiLight.position.set(0, 36, 0);
  lightsGroup.add(hemiLight);

  const moonLight = new THREE.DirectionalLight(0x9cb4f6, 0.40);
  moonLight.position.set(22, 32, -24);
  moonLight.target.position.set(0, 0, 0);
  if (!isSoftwareGl) {
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(2048, 2048);
    moonLight.shadow.radius = 4.5;
    moonLight.shadow.camera.near = 6;
    moonLight.shadow.camera.far = 75;
    const d = 18;
    moonLight.shadow.camera.left = -d;
    moonLight.shadow.camera.right = d;
    moonLight.shadow.camera.top = d;
    moonLight.shadow.camera.bottom = -d;
    moonLight.shadow.bias = -0.0005;
    moonLight.shadow.normalBias = 0.034;
  }
  const softBounceFill = new THREE.DirectionalLight(0x6f7ed4, 0.22);
  softBounceFill.position.set(-20, 14, 22);
  lightsGroup.add(moonLight, moonLight.target, softBounceFill);

  // Key: Warm yellow from pavilion lamp & string lights spreading a soft halo
  const pavilionKeyLight = new THREE.PointLight(0xffcf54, 22, 18, 1.68);
  pavilionKeyLight.position.set(pavPos.x, 2.45, pavPos.z);
  lightsGroup.add(pavilionKeyLight);

  const stringFillLight = new THREE.PointLight(0xffc94d, 10, 12, 1.75);
  stringFillLight.position.set(5.4, 2.6, -4.4);
  lightsGroup.add(stringFillLight);

  // Corner hanging light warm key fill
  const cornerLight = new THREE.PointLight(0xffc447, 11, 12, 1.75);
  cornerLight.position.set(hangPolePos.x - 1.0, 2.55, hangPolePos.z);
  lightsGroup.add(cornerLight);

  // Fill: Small spotlight at the water tower base sweeping upward to outline its facets
  const towerUplight = new THREE.SpotLight(0xa8dcff, 16, 15, Math.PI / 5, 0.55, 1.65);
  towerUplight.position.set(towerPos.x - 0.65, 0.45, towerPos.z + WATER_TOWER_DIAMETER * 0.5 + 0.95);
  towerUplight.target.position.set(towerPos.x, 4.6, towerPos.z);
  lightsGroup.add(towerUplight, towerUplight.target);

  // Subtle cyan/magenta accent bounce near corner billboard
  const billboardAccent = new THREE.PointLight(0x2ce8ff, 7, 10, 1.8);
  billboardAccent.position.set(-6.4, 2.9, -5.6);
  lightsGroup.add(billboardAccent);

  // =========================================================================
  // 6. SCALE REFERENCE GRID & HARD-EDGE WIREFRAME OVERLAYS
  // =========================================================================
  const gridHelper = new THREE.GridHelper(20, 20, 0x00e8ff, 0x304075);
  gridHelper.position.set(centerX, 0.045, centerZ);
  (gridHelper.material as THREE.Material).transparent = true;
  (gridHelper.material as THREE.Material).opacity = 0.34;
  scaleGridGroup.add(gridHelper);

  // Height reference ticks: knee plant (0.48m), railing (1.02m), 1F (3.6m), 2F (7.2m)
  const rulerPts: number[] = [
    0, 0, 0, 0, STORY_HEIGHT * 2, 0,
    -0.4, 0.48, 0, 0.4, 0.48, 0,
    -0.5, RAILING_HEIGHT, 0, 0.5, RAILING_HEIGHT, 0,
    -0.65, STORY_HEIGHT, 0, 0.65, STORY_HEIGHT, 0,
    -0.65, STORY_HEIGHT * 2, 0, 0.65, STORY_HEIGHT * 2, 0,
  ];
  const rulerGeo = new THREE.BufferGeometry();
  rulerGeo.setAttribute('position', new THREE.Float32BufferAttribute(rulerPts, 3));
  const rulerLines = new THREE.LineSegments(rulerGeo, new THREE.LineBasicMaterial({ color: 0x00f0ff }));
  rulerLines.position.set(-1.5, 0.05, 0.8);
  scaleGridGroup.add(rulerLines);
  scaleGridGroup.visible = false;

  const dynamicWireframes: DynamicWireframeItem[] = [];
  buildLayerEdgeWireframes(focalGroup, wireframeGroup, dynamicWireframes, 'focal', mats.wireframeLine);
  buildLayerEdgeWireframes(groundGroup, wireframeGroup, dynamicWireframes, 'ground', mats.wireframeLine);
  buildLayerEdgeWireframes(propsGroup, wireframeGroup, dynamicWireframes, 'props', mats.wireframeLine);
  buildLayerEdgeWireframes(surroundGroup, wireframeGroup, dynamicWireframes, 'surround', mats.wireframeLine);
  wireframeGroup.visible = false;

  // Gentle rooftop animation state
  let personWalkPhase = 0;
  let lastPersonX = 4.1;

  const update = (dt: number, elapsed: number) => {
    // 1. Solitary rooftop figure slowly paces along the far railing, pauses to gaze out & sip cup
    const cycle = elapsed * 0.24;
    // Smooth plateau wave: holds near ends so person pauses to admire the skyline
    const raw = Math.sin(cycle);
    const eased = Math.tanh(raw * 2.1) / Math.tanh(2.1);
    const targetX = 3.5 + eased * 1.45;
    const vx = (targetX - lastPersonX) / Math.max(dt, 0.001);
    const speed = Math.abs(vx);
    lastPersonX = targetX;
    person.position.x = targetX;

    const walkBlend = THREE.MathUtils.clamp(speed / 0.55, 0, 1);
    if (walkBlend > 0.08) {
      const targetYaw = vx > 0 ? Math.PI * 0.55 : -Math.PI * 0.55;
      person.rotation.y = THREE.MathUtils.lerp(person.rotation.y, targetYaw, Math.min(1, dt * 4));
      personWalkPhase += speed * dt * 5.2;
    } else {
      person.rotation.y = THREE.MathUtils.lerp(person.rotation.y, Math.PI, Math.min(1, dt * 3));
    }
    animatePedestrianRig(person, personWalkPhase, walkBlend, elapsed, 1.2, { holdRightCup: true });

    // 2. Subtle night breeze flutter on the pavilion finial flag, hanging towels/cloths, & cat tail!
    pavilionFlag.rotation.y = -0.22 + Math.sin(elapsed * 2.8) * 0.14;
    pavilionFlag.rotation.z = 0.08 + Math.cos(elapsed * 3.4) * 0.05;
    for (let i = 0; i < hangingCloths.length; i++) {
      hangingCloths[i].rotation.x = 0.08 + Math.sin(elapsed * 2.1 + i * 0.85) * 0.13;
    }
    catTail.rotation.y = Math.sin(elapsed * 2.4) * 0.24;

    // 3. Distant cars gliding along the city avenue far below
    for (const vc of valleyCars) {
      const ds = vc.speed * dt;
      vc.x += ds * vc.dir;
      if (vc.x > 42) vc.x = -42;
      if (vc.x < -42) vc.x = 42;
      vc.mesh.position.x = vc.x;
      vc.spin += ds / 0.34;
      animateCarRig(vc.mesh, vc.spin, elapsed, vc.phase);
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
    nightBgHex: 0x151334,
    nightFogHex: 0x221b48,
    nightFogDensity: 0.0112,
    bloomStrength: 0.3,
    bloomThreshold: 0.94,
  };
}
