import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { STORY_HEIGHT } from './streetCurve';
import { DynamicWireframeItem, WorldSceneBundle } from './types';
import {
  addContactShadow,
  addSkyMoonCloudsBirds,
  animateCarRig,
  animatePedestrianRig,
  buildLayerEdgeWireframes,
  createBlockyBicycle,
  createBuildingBlock,
  createChamferedBoxGeometry,
  createCrateCluster,
  createCurvedArmLamppost,
  createGableRoofGeometry,
  createLowPolyCar,
  createScalePedestrian,
  createWoodenPallet,
  tagMesh,
} from './geometryBuilders';

/**
 * Attaches a low-poly curved mesh (`qualityTier: 'low'`) and a co-located
 * cinema-grade high-polygon twin (`qualityTier: 'high'`) with identical
 * transform, material, shadow flags, and parent group.
 */
function addDualTierCurvedMesh(
  parent: THREE.Object3D,
  lowGeo: THREE.BufferGeometry,
  highGeo: THREE.BufferGeometry,
  material: THREE.Material,
  options: {
    position?: [number, number, number] | THREE.Vector3;
    rotation?: [number, number, number];
    scale?: [number, number, number];
    castShadow?: boolean;
    receiveShadow?: boolean;
    isEmissive?: boolean;
  } = {},
): THREE.Mesh {
  const lowMesh = tagMesh(new THREE.Mesh(lowGeo, material), {
    isEmissive: options.isEmissive,
    qualityTier: 'low',
  });
  const highMesh = tagMesh(new THREE.Mesh(highGeo, material), {
    isEmissive: options.isEmissive,
    qualityTier: 'high',
  });
  for (const mesh of [lowMesh, highMesh]) {
    if (options.position) {
      if (options.position instanceof THREE.Vector3) {
        mesh.position.copy(options.position);
      } else {
        mesh.position.set(options.position[0], options.position[1], options.position[2]);
      }
    }
    if (options.rotation) {
      mesh.rotation.set(options.rotation[0], options.rotation[1], options.rotation[2]);
    }
    if (options.scale) {
      mesh.scale.set(options.scale[0], options.scale[1], options.scale[2]);
    }
    if (options.castShadow) mesh.castShadow = true;
    if (options.receiveShadow) mesh.receiveShadow = true;
    parent.add(mesh);
  }
  return lowMesh;
}

const EMBANKMENT_Y = 1.65;
const RAILING_HEIGHT = 1.02; // Chest height relative to 1.24m person
const CANAL_HALF_WIDTH = 7.4; // 14.8m wide canal (main barge ~4.6m wide = ~2 shop fronts)

// Gently curving canal spline leading from foreground into distant bridge & city haze
const CANAL_POINTS = [
  new THREE.Vector3(-2.6, 0, 26),
  new THREE.Vector3(-1.8, 0, 12),
  new THREE.Vector3(-1.6, 0, -2),
  new THREE.Vector3(-1.0, 0, -18),
  new THREE.Vector3(0.8, 0, -36),
  new THREE.Vector3(4.2, 0, -58),
  new THREE.Vector3(9.5, 0, -88),
];
const canalCurve = new THREE.CatmullRomCurve3(CANAL_POINTS, false, 'catmullrom', 0.5);
const _up = new THREE.Vector3(0, 1, 0);

function getCanalFrame(t: number) {
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
  const pos = canalCurve.getPointAt(clamped);
  const tangent = canalCurve.getTangentAt(clamped).setY(0).normalize();
  const right = new THREE.Vector3().crossVectors(tangent, _up).normalize();
  const angleY = Math.atan2(tangent.x, tangent.z);
  return { pos, tangent, right, angleY };
}

function getCanalOffset(t: number, lateral: number, y = 0) {
  const frame = getCanalFrame(t);
  const pos = frame.pos.clone().addScaledVector(frame.right, lateral);
  pos.y = y;
  return { pos, frame };
}

function buildCanalRibbon(
  t0: number,
  t1: number,
  segments: number,
  latL: number,
  latR: number,
  yBot: number,
  yTop: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const rings = segments + 1;
  const hasVol = yTop > yBot + 0.001;

  if (!hasVol) {
    for (let i = 0; i < rings; i++) {
      const u = i / segments;
      const f = getCanalFrame(THREE.MathUtils.lerp(t0, t1, u));
      const pL = f.pos.clone().addScaledVector(f.right, latL);
      const pR = f.pos.clone().addScaledVector(f.right, latR);
      positions.push(pL.x, yTop, pL.z, pR.x, yTop, pR.z);
      uvs.push(0, u * 12, 1, u * 12);
    }
    for (let i = 0; i < segments; i++) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  } else {
    for (let i = 0; i < rings; i++) {
      const u = i / segments;
      const f = getCanalFrame(THREE.MathUtils.lerp(t0, t1, u));
      const pL = f.pos.clone().addScaledVector(f.right, latL);
      const pR = f.pos.clone().addScaledVector(f.right, latR);
      positions.push(
        pL.x, yBot, pL.z,
        pL.x, yTop, pL.z,
        pR.x, yTop, pR.z,
        pR.x, yBot, pR.z,
      );
      uvs.push(0, u * 12, 0.25, u * 12, 0.75, u * 12, 1, u * 12);
    }
    for (let i = 0; i < segments; i++) {
      const b = i * 4;
      const n = (i + 1) * 4;
      indices.push(b + 0, n + 0, b + 1, b + 1, n + 0, n + 1);
      indices.push(b + 1, n + 1, b + 2, b + 2, n + 1, n + 2);
      indices.push(b + 2, n + 2, b + 3, b + 3, n + 2, n + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Subdivided faceted low-poly water surface grid along the canal spline
 * so vertices can undulate into visible traveling low-poly waves in real time.
 */
function buildAnimatedCanalWaterGrid(
  t0: number,
  t1: number,
  lenSegs: number,
  widthSegs: number,
  latL: number,
  latR: number,
): { geo: THREE.BufferGeometry; baseU: Float32Array; baseV: Float32Array } {
  const rows = lenSegs + 1;
  const cols = widthSegs + 1;
  const vertCount = rows * cols;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const baseU = new Float32Array(vertCount);
  const baseV = new Float32Array(vertCount);
  const indices: number[] = [];

  let ptr = 0;
  for (let i = 0; i < rows; i++) {
    const u = i / lenSegs;
    const f = getCanalFrame(THREE.MathUtils.lerp(t0, t1, u));
    for (let j = 0; j < cols; j++) {
      const v = j / widthSegs;
      const lat = THREE.MathUtils.lerp(latL, latR, v);
      const px = f.pos.x + f.right.x * lat;
      const pz = f.pos.z + f.right.z * lat;
      positions[ptr * 3] = px;
      positions[ptr * 3 + 1] = 0;
      positions[ptr * 3 + 2] = pz;
      uvs[ptr * 2] = v;
      uvs[ptr * 2 + 1] = u * 12;
      baseU[ptr] = u;
      baseV[ptr] = v;
      ptr++;
    }
  }

  for (let i = 0; i < lenSegs; i++) {
    for (let j = 0; j < widthSegs; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, baseU, baseV };
}

/**
 * Canal Night Sky: deep blue-to-purple gradient, polygonal stars, thin cloud blocks, round moon & triangular bird silhouettes.
 */
function buildCanalSky(mats: SceneMaterialLibrary): THREE.Group {
  const skyGroup = new THREE.Group();

  const skyGeo = new THREE.SphereGeometry(225, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x090c22) },
      midColor: { value: new THREE.Color(0x161a42) },
      horizonColor: { value: new THREE.Color(0x281e50) },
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
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = mix(horizonColor, midColor, smoothstep(-0.04, 0.24, h));
        col = mix(col, topColor, smoothstep(0.22, 0.72, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  mats.allMaterials.push(skyMat);
  skyGroup.add(tagMesh(new THREE.Mesh(skyGeo, skyMat), { isSky: true }));

  const starCount = 46;
  const starGeo = new THREE.OctahedronGeometry(0.42, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xe3ecff, fog: false });
  mats.allMaterials.push(starMat);

  const starMesh = new THREE.InstancedMesh(starGeo, starMat, starCount);
  starMesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < starCount; i++) {
    const angle = ((i * 137.508 + 42) % 360) * (Math.PI / 180);
    const elev = 0.22 + (((i * 31) % 100) / 100) * 0.56;
    const dist = 175;
    const horiz = Math.cos(elev) * dist;
    dummy.position.set(Math.cos(angle) * horiz, Math.sin(elev) * dist, Math.sin(angle) * horiz);
    dummy.rotation.set(i * 0.5, i * 0.9, 0);
    const s = i % 5 === 0 ? 1.4 : 0.75;
    dummy.scale.set(s, s * 1.35, s);
    dummy.updateMatrix();
    starMesh.setMatrixAt(i, dummy.matrix);
    c.setHex(i % 6 === 0 ? 0xffd0ee : i % 4 === 0 ? 0xa3f5ff : 0xe0e8ff);
    starMesh.setColorAt(i, c);
  }
  starMesh.instanceMatrix.needsUpdate = true;
  if (starMesh.instanceColor) starMesh.instanceColor.needsUpdate = true;
  starMesh.computeBoundingSphere();
  tagMesh(starMesh as unknown as THREE.Mesh, { isSky: true });
  skyGroup.add(starMesh);

  addSkyMoonCloudsBirds(skyGroup, mats, {
    moonPos: [-34, 58, -138],
    moonRadius: 5.0,
    includeBirds: true,
    birdCenter: [-8, 20, -48],
  });

  return skyGroup;
}

/**
 * Focal Subject #1: Low Blocky Moored Barge (width ~4.6m = ~2 narrow shop fronts, length 10.6m).
 * Local +Z points toward the bow (front). Floats at water level y = 0.
 */
function createMainBarge(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const w = 4.6;
  const len = 10.6;

  // 1. Tapered low blocky dark hull via ExtrudeGeometry
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-w * 0.44, -len * 0.48);
  hullShape.lineTo(w * 0.44, -len * 0.48);
  hullShape.lineTo(w * 0.5, -len * 0.25);
  hullShape.lineTo(w * 0.5, len * 0.28);
  hullShape.lineTo(w * 0.24, len * 0.52);
  hullShape.lineTo(-w * 0.24, len * 0.52);
  hullShape.lineTo(-w * 0.5, len * 0.28);
  hullShape.lineTo(-w * 0.5, -len * 0.25);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.25,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 1,
  });
  hullGeo.rotateX(-Math.PI / 2);
  hullGeo.translate(0, -0.25, 0);
  hullGeo.computeVertexNormals();
  const hull = tagMesh(new THREE.Mesh(hullGeo, mats.bargeHull));
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // Subtle horizontal trim band along waterline/gunwale
  const trim = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.16, len * 0.62), mats.awningOchre));
  trim.position.set(0, 0.92, 0.1);
  group.add(trim);

  // 2. Wooden plank deck block + cargo hatch cover
  const deck = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w - 0.55, 0.14, len * 0.78), mats.bargeDeck));
  deck.position.set(0, 1.08, 0.15);
  deck.receiveShadow = true;
  group.add(deck);

  const hatch = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(w * 0.56, 0.48, 3.2, 0.08), mats.woodBrown),
  );
  hatch.position.set(0, 1.15, 1.5);
  hatch.castShadow = true;
  group.add(hatch);

  // 3. Aft small wheelhouse cabin + chamfered roof + warm/dark windows + chimney
  const cabin = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(3.1, 2.05, 2.8, 0.1), mats.wallDarkB),
  );
  cabin.position.set(0, 1.15, -2.6);
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  group.add(cabin);

  const cabinRoof = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.18, 3.05), mats.roofDark));
  cabinRoof.position.set(0, 3.24, -2.6);
  group.add(cabinRoof);

  // Cabin front warm lit window + side dark windows
  const frontWin = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.68, 0.14), mats.windowWarm), {
    isEmissive: true,
  });
  frontWin.position.set(0, 2.38, -1.18);
  group.add(frontWin);

  for (const sx of [-1.56, 1.56]) {
    const sWin = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 1.35), mats.windowDark));
    sWin.position.set(sx, 2.38, -2.6);
    group.add(sWin);
  }

  // Slim cylindrical chimney + smoke collar
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.18, 0.22, 1.45, 8),
    new THREE.CylinderGeometry(0.18, 0.22, 1.45, 28),
    mats.metalPole,
    { position: [-0.78, 3.85, -3.25], castShadow: true },
  );
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.24, 0.24, 0.12, 8),
    new THREE.CylinderGeometry(0.24, 0.24, 0.12, 28),
    mats.awningMagenta,
    { position: [-0.78, 4.32, -3.25] },
  );

  // Small angled flag on cabin mast
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.035, 0.045, 1.75, 5),
    new THREE.CylinderGeometry(0.035, 0.045, 1.75, 24),
    mats.metalPole,
    { position: [0.95, 4.1, -3.4] },
  );
  const flag = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.38, 0.05), mats.awningTeal));
  flag.position.set(1.36, 4.65, -3.42);
  flag.rotation.y = 0.22;
  group.userData.bargeFlag = flag;
  group.add(flag);

  // 4. KEY WARM YELLOW BOW LAMP on a bow stanchion post + soft warm halo
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.055, 0.075, 1.55, 6),
    new THREE.CylinderGeometry(0.055, 0.075, 1.55, 24),
    mats.metalPole,
    { position: [0, 1.85, len * 0.42] },
  );
  addDualTierCurvedMesh(
    group,
    new THREE.ConeGeometry(0.32, 0.22, 6),
    new THREE.ConeGeometry(0.32, 0.22, 28),
    mats.metalPole,
    { position: [0, 2.66, len * 0.42] },
  );
  const bowLamp = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mats.pavilionCoreGlow), {
    isEmissive: true,
  });
  bowLamp.position.set(0, 2.46, len * 0.42);
  const bowHalo = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.8), mats.haloWarm), {
    isOverlay: true,
  });
  bowHalo.position.set(0, 2.45, len * 0.44);
  bowHalo.rotation.y = 0.55;
  bowHalo.renderOrder = 3;
  group.add(bowLamp, bowHalo);

  // Coiled mooring rope on foredeck
  for (let r = 0; r < 3; r++) {
    addDualTierCurvedMesh(
      group,
      new THREE.TorusGeometry(0.34 - r * 0.04, 0.045, 5, 10),
      new THREE.TorusGeometry(0.34 - r * 0.04, 0.045, 16, 36),
      mats.awningOchre,
      { position: [1.05, 1.18 + r * 0.075, 3.35], rotation: [Math.PI / 2, 0, 0] },
    );
  }

  // Hanging black tire fenders along the quay-facing side (+X)
  const tireGeo = new THREE.TorusGeometry(0.28, 0.1, 5, 8);
  const tireHighGeo = new THREE.TorusGeometry(0.28, 0.1, 16, 32);
  for (const tz of [-2.4, 0.4, 2.9]) {
    addDualTierCurvedMesh(group, tireGeo, tireHighGeo, mats.tireDark, {
      position: [w * 0.5 + 0.12, 0.65, tz],
      rotation: [0, Math.PI / 2, 0],
    });
  }

  return group;
}

/**
 * Small blocky wooden dinghy moored behind the main barge with a glowing warm lantern block at its bow.
 */
function createSmallBoat(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const w = 1.85;
  const len = 4.2;

  // Tapered open dinghy hull
  const shape = new THREE.Shape();
  shape.moveTo(-w * 0.42, -len * 0.48);
  shape.lineTo(w * 0.42, -len * 0.48);
  shape.lineTo(w * 0.5, 0.2);
  shape.lineTo(w * 0.18, len * 0.5);
  shape.lineTo(-w * 0.18, len * 0.5);
  shape.lineTo(-w * 0.5, 0.2);
  shape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.68,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 1,
  });
  hullGeo.rotateX(-Math.PI / 2);
  hullGeo.translate(0, -0.15, 0);
  hullGeo.computeVertexNormals();
  const hull = tagMesh(new THREE.Mesh(hullGeo, mats.woodBrown));
  hull.castShadow = true;
  group.add(hull);

  // Dark recessed interior cockpit + 2 wooden rowing thwarts (benches)
  const inner = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 0.14, len * 0.68), mats.bargeHull));
  inner.position.set(0, 0.48, -0.08);
  group.add(inner);
  for (const bz of [-0.85, 0.45]) {
    const bench = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.08, 0.34), mats.benchWood));
    bench.position.set(0, 0.56, bz);
    group.add(bench);
  }
  // Resting wooden oar inside dinghy
  const oar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 2.2), mats.burlapTan));
  oar.position.set(0.35, 0.64, -0.15);
  oar.rotation.y = 0.08;
  group.add(oar);

  // Glowing warm lantern block mounted on a small stanchion at the dinghy bow (+Z)
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.035, 0.045, 0.72, 6),
    new THREE.CylinderGeometry(0.035, 0.045, 0.72, 24),
    mats.metalPole,
    { position: [0, 0.85, len * 0.41] },
  );
  const lanternCap = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.26), mats.metalPole));
  lanternCap.position.set(0, 1.24, len * 0.41);
  const lanternGlow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.22), mats.pavilionCoreGlow), {
    isEmissive: true,
  });
  lanternGlow.position.set(0, 1.08, len * 0.41);
  const bowHalo = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.2), mats.haloWarm), {
    isOverlay: true,
  });
  bowHalo.position.set(0, 1.1, len * 0.42);
  bowHalo.rotation.y = 0.5;
  bowHalo.renderOrder = 3;
  group.add(lanternCap, lanternGlow, bowHalo);

  return group;
}

/**
 * Cruising low-poly canal motorboat / utility skiff with warm cabin window,
 * bow lantern & dynamic V-shaped water wake trailing behind the stern.
 */
function createCruisingCanalBoat(
  mats: SceneMaterialLibrary,
  hullMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
): { group: THREE.Group; wake: THREE.Group } {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const w = 2.15;
  const len = 5.4;

  const shape = new THREE.Shape();
  shape.moveTo(-w * 0.42, -len * 0.48);
  shape.lineTo(w * 0.42, -len * 0.48);
  shape.lineTo(w * 0.5, 0.22);
  shape.lineTo(w * 0.2, len * 0.52);
  shape.lineTo(-w * 0.2, len * 0.52);
  shape.lineTo(-w * 0.5, 0.22);
  shape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.78,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 1,
  });
  hullGeo.rotateX(-Math.PI / 2);
  hullGeo.translate(0, -0.18, 0);
  hullGeo.computeVertexNormals();
  const hull = tagMesh(new THREE.Mesh(hullGeo, hullMat));
  hull.castShadow = true;
  group.add(hull);

  // Wooden foredeck & wheelhouse cabin
  const deck = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w - 0.36, 0.1, len * 0.72), mats.bargeDeck));
  deck.position.set(0, 0.62, 0.05);
  const cabin = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.42, 1.12, 1.85, 0.06), mats.wallDarkC));
  cabin.position.set(0, 0.65, -0.68);
  cabin.castShadow = true;
  const cabWin = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.44, 0.14), mats.windowWarm), {
    isEmissive: true,
  });
  cabWin.position.set(0, 1.32, 0.22);
  const roofTrim = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.1, 1.96), accentMat), {
    isEmissive: true,
  });
  roofTrim.position.set(0, 1.8, -0.68);
  // Warm bow headlamp & halo
  const bowLight = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.22), mats.headlightWarm), {
    isEmissive: true,
  });
  bowLight.position.set(0, 0.78, len * 0.46);
  const bowHalo = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), mats.haloWarm), {
    isOverlay: true,
  });
  bowHalo.position.set(0, 0.85, len * 0.5);
  bowHalo.renderOrder = 3;
  group.add(deck, cabin, cabWin, roofTrim, bowLight, bowHalo);

  // Trailing V-shaped low-poly water wake behind stern (-Z)
  const wake = new THREE.Group();
  for (const sx of [-1, 1]) {
    const ribbon = tagMesh(
      new THREE.Mesh(new THREE.PlaneGeometry(0.55, 4.4).rotateX(-Math.PI / 2), mats.reflCyan),
      { isReflection: true },
    );
    ribbon.position.set(sx * 1.15, 0.08, -len * 0.5 - 1.9);
    ribbon.rotation.y = sx * 0.34;
    ribbon.renderOrder = 2;
    wake.add(ribbon);
  }
  const sternFoam = tagMesh(
    new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.8).rotateX(-Math.PI / 2), mats.waterReflWarm),
    { isReflection: true },
  );
  sternFoam.position.set(0, 0.075, -len * 0.5 - 1.45);
  sternFoam.renderOrder = 2;
  wake.add(sternFoam);
  group.add(wake);

  return { group, wake };
}

/**
 * Upright wooden fishing-net drying rack with draped low-poly net folds & cork floats.
 */
function createFishingNetRack(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const w = 2.35;
  const h = 2.05;

  for (const sx of [-w * 0.5, w * 0.5]) {
    const legA = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.09, h, 0.09), mats.woodBrown));
    legA.position.set(sx, h * 0.5, -0.22);
    legA.rotation.x = 0.14;
    legA.castShadow = true;
    const legB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.09, h, 0.09), mats.woodBrown));
    legB.position.set(sx, h * 0.5, 0.22);
    legB.rotation.x = -0.14;
    group.add(legA, legB);
  }
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.055, 0.055, w + 0.45, 6),
    new THREE.CylinderGeometry(0.055, 0.055, w + 0.45, 24),
    mats.woodBrown,
    { position: [0, h - 0.06, 0], rotation: [0, 0, Math.PI / 2] },
  );

  // Draped faceted low-poly fishing net panels hanging down over the crossbar
  for (let i = 0; i < 4; i++) {
    const nx = -0.78 + i * 0.52;
    const panel = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.48 - (i % 2) * 0.16, 0.14), mats.netDark));
    panel.position.set(nx, h - 0.84, (i % 2 === 0 ? 1 : -1) * 0.04);
    panel.rotation.x = (i % 2 === 0 ? 1 : -1) * 0.08;
    panel.castShadow = true;
    group.add(panel);
  }
  // Small orange cork float blocks along net top
  for (let f = 0; f < 5; f++) {
    const cork = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.12), mats.lifebuoyOrange));
    cork.position.set(-0.9 + f * 0.45, h - 0.02, 0.08);
    group.add(cork);
  }

  addContactShadow(group, mats, w + 0.45, 1.0, 0.012);
  return group;
}

/**
 * Stacked low-poly sandbag pile & hollow empty wooden dock crates.
 */
function createSandbagsAndEmptyCrates(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();

  // Sandbag pyramid (7 chamfered burlap blocks)
  const bagOffsets: Array<[number, number, number, number]> = [
    [-0.42, 0, 0.12, 0.08],
    [0.14, 0, 0.14, -0.06],
    [0.68, 0, 0.08, 0.12],
    [-0.32, 0, -0.34, -0.05],
    [0.26, 0, -0.32, 0.09],
    [-0.14, 0.22, -0.08, 0.04],
    [0.42, 0.22, -0.1, -0.08],
    [0.12, 0.44, -0.1, 0.02],
  ];
  for (const [bx, by, bz, ry] of bagOffsets) {
    const bag = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.54, 0.22, 0.36, 0.07), mats.burlapTan));
    bag.position.set(bx, by, bz);
    bag.rotation.y = ry;
    bag.castShadow = true;
    group.add(bag);
  }

  // Two open/hollow empty wooden crates resting beside the sandbags
  const addEmptyCrate = (cx: number, cz: number, ry: number, tilt = 0) => {
    const crate = new THREE.Group();
    const s = 0.64;
    const h = 0.52;
    const t = 0.06;
    const bot = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(s, t, s), mats.woodBrown));
    bot.position.y = t * 0.5;
    const w1 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(s, h, t), mats.benchWood));
    w1.position.set(0, h * 0.5, s * 0.5 - t * 0.5);
    const w2 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(s, h, t), mats.benchWood));
    w2.position.set(0, h * 0.5, -s * 0.5 + t * 0.5);
    const w3 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(t, h, s), mats.woodBrown));
    w3.position.set(s * 0.5 - t * 0.5, h * 0.5, 0);
    const w4 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(t, h, s), mats.woodBrown));
    w4.position.set(-s * 0.5 + t * 0.5, h * 0.5, 0);
    crate.add(bot, w1, w2, w3, w4);
    crate.position.set(cx, 0, cz);
    crate.rotation.y = ry;
    crate.rotation.z = tilt;
    group.add(crate);
  };
  addEmptyCrate(-1.18, -0.05, 0.25);
  addEmptyCrate(-1.32, 0.66, -0.35);

  addContactShadow(group, mats, 3.0, 1.6, 0.012);
  return group;
}

/**
 * Focal Subject #2: Single-Story Pitched-Roof Canal Warehouse.
 * Local +Z faces the canal & moored barge.
 */
function createCanalWarehouse(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const w = 9.8;
  const d = 7.4;
  const h = 4.2;

  // 1. Matte dark gray main structure + pitched gable roof
  const body = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(w, h, d, 0.14), mats.stoneEmbankment));
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const roof = tagMesh(new THREE.Mesh(createGableRoofGeometry(w, 2.25, d, 0.34), mats.roofDark));
  roof.position.y = h - 0.04;
  roof.castShadow = true;
  group.add(roof);

  // Rooftop slim antenna
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.04, 0.06, 3.2, 5),
    new THREE.CylinderGeometry(0.04, 0.06, 3.2, 24),
    mats.metalPole,
    { position: [2.8, h + 2.4, -1.2] },
  );
  const antBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.05), mats.metalPole));
  antBar.position.set(2.8, h + 3.5, -1.2);
  group.add(antBar);

  // 2. Wide Roller Shutter Door (partially raised) + BRIGHT WARM YELLOW DOORWAY LIGHT!
  const doorW = 3.8;
  const doorH = 3.1;
  const doorFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.32, doorH + 0.24, 0.24), mats.metalPole));
  doorFrame.position.set(-0.6, doorH * 0.5, d * 0.5 + 0.04);
  group.add(doorFrame);

  // Glowing warm interior doorway opening (lower half)
  const warmDoorOpening = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(doorW, 2.05, 0.18), mats.kioskGlow),
    { isEmissive: true },
  );
  warmDoorOpening.position.set(-0.6, 1.05, d * 0.5 + 0.08);
  group.add(warmDoorOpening);

  // Partially lowered corrugated roller shutter slats (upper half)
  for (let i = 0; i < 4; i++) {
    const slat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.22, 0.22), mats.ductMetal));
    slat.position.set(-0.6, 2.24 + i * 0.25, d * 0.5 + 0.12);
    group.add(slat);
  }

  // Warm doorway lamp hood & glowing fixture above shutter + halo
  const lampHood = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.42), mats.metalPole));
  lampHood.position.set(-0.6, 3.45, d * 0.5 + 0.26);
  const lampGlow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.26), mats.pavilionCoreGlow), {
    isEmissive: true,
  });
  lampGlow.position.set(-0.6, 3.38, d * 0.5 + 0.28);
  const doorHalo = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(5.8, 4.0), mats.haloWarm), {
    isOverlay: true,
  });
  doorHalo.position.set(-0.6, 1.85, d * 0.5 + 0.48);
  doorHalo.renderOrder = 3;
  group.add(lampHood, lampGlow, doorHalo);

  // 3. Awning Color Blocks over the side bay & small office window
  const awningA = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.2, 1.25), mats.awningTeal));
  awningA.position.set(-0.6, 3.62, d * 0.5 + 0.62);
  awningA.rotation.x = 0.24;
  awningA.castShadow = true;
  const awningB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 1.05), mats.awningOchre));
  awningB.position.set(2.95, 3.15, d * 0.5 + 0.52);
  awningB.rotation.x = 0.24;
  group.add(awningA, awningB);

  const officeWin = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.05, 0.16), mats.windowWarm), {
    isEmissive: true,
  });
  officeWin.position.set(2.95, 2.2, d * 0.5 + 0.04);
  group.add(officeWin);

  // 4. AC-unit blocks mounted on the side wall
  for (const ay of [1.2, 2.2]) {
    const ac = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.55, 0.68, 0.95, 0.05), mats.ductMetal));
    ac.position.set(-w * 0.5 - 0.28, ay, 1.4);
    ac.castShadow = true;
    group.add(ac);
  }

  // 5. Loading Apron Pallets & Cargo Crates right in front of the warehouse
  const pallet = createWoodenPallet(mats, 2);
  pallet.position.set(2.9, 0, d * 0.5 + 1.25);
  const cargo = createCrateCluster(mats, 0);
  cargo.position.set(2.9, 0.32, d * 0.5 + 1.25);
  cargo.scale.setScalar(0.82);
  group.add(pallet, cargo);

  return group;
}

/**
 * Simplified Dark Steel Quay Crane Frame holding a Glowing Abstract Sign Color Block (NO legible text!).
 */
function createQuayCrane(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();

  // Base pedestal
  const base = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.45, 0.9, 1.45, 0.08), mats.metalPole));
  base.castShadow = true;
  group.add(base);

  // Vertical mast tower (4 slim dark legs + cross braces)
  for (const [lx, lz] of [
    [-0.36, -0.36],
    [0.36, -0.36],
    [-0.36, 0.36],
    [0.36, 0.36],
  ]) {
    const leg = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.09, 4.9, 0.09), mats.metalPole));
    leg.position.set(lx, 3.35, lz);
    leg.castShadow = true;
    group.add(leg);
  }
  for (const by of [2.1, 3.6, 5.1]) {
    const brace = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.84), mats.metalPole));
    brace.position.set(0, by, 0);
    group.add(brace);
  }

  // Angled jib boom reaching out over the canal (+Z)
  const boom = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 5.4), mats.metalPole));
  boom.position.set(0, 6.25, 2.0);
  boom.rotation.x = -0.34;
  boom.castShadow = true;
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.025, 0.025, 2.2, 5),
    new THREE.CylinderGeometry(0.025, 0.025, 2.2, 24),
    mats.metalPole,
    { position: [0, 5.8, 4.35] },
  );
  group.add(boom);

  // Glowing abstract geometric sign color block suspended / mounted on the crane mast (no text!)
  const signFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.55, 1.95), mats.metalPole));
  signFrame.position.set(0, 4.65, 1.25);
  const cyanGlow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.62, 1.65), mats.neonCyan), {
    isEmissive: true,
  });
  cyanGlow.position.set(0, 4.95, 1.25);
  const magGlow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 1.15), mats.neonMagenta), {
    isEmissive: true,
  });
  magGlow.position.set(0, 4.25, 1.25);
  group.add(signFrame, cyanGlow, magGlow);

  return group;
}

/**
 * Low stone railing run (chest height 1.02m above embankment) with dark stone posts & rails.
 */
function createStoneRailingRun(
  bays: number,
  bayW: number,
  mats: SceneMaterialLibrary,
  isForegroundDark: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const totalLen = bays * bayW;
  const stoneMat = isForegroundDark ? mats.stoneEmbankmentDark : mats.stoneEmbankment;

  const plinth = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(totalLen, 0.28, 0.34), stoneMat));
  plinth.position.set(totalLen * 0.5, 0.14, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const topRail = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(totalLen, 0.14, 0.24), stoneMat));
  topRail.position.set(totalLen * 0.5, RAILING_HEIGHT - 0.07, 0);
  topRail.castShadow = true;
  const midBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(totalLen, 0.07, 0.09), mats.metalPole));
  midBar.position.set(totalLen * 0.5, 0.58, 0);
  group.add(topRail, midBar);

  for (let b = 0; b <= bays; b++) {
    const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, RAILING_HEIGHT + 0.06, 0.32), stoneMat));
    post.position.set(b * bayW, (RAILING_HEIGHT + 0.06) * 0.5, 0);
    post.castShadow = true;
    group.add(post);
  }

  return group;
}

/**
 * Foreground dockside barrels, bucket, lifebuoy, and simplified fishing net.
 */
function createQuayPropsCluster(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();

  // Two low-poly wooden/metal barrels
  for (const [bx, bz, mat] of [
    [-0.45, 0.15, mats.woodBrown] as const,
    [0.32, -0.22, mats.ductMetal] as const,
  ]) {
    addDualTierCurvedMesh(
      group,
      new THREE.CylinderGeometry(0.32, 0.3, 0.86, 8),
      new THREE.CylinderGeometry(0.32, 0.3, 0.86, 28),
      mat,
      { position: [bx, 0.43, bz], castShadow: true },
    );
    addDualTierCurvedMesh(
      group,
      new THREE.CylinderGeometry(0.335, 0.335, 0.06, 8),
      new THREE.CylinderGeometry(0.335, 0.335, 0.06, 28),
      mats.metalPole,
      { position: [bx, 0.24, bz] },
    );
    addDualTierCurvedMesh(
      group,
      new THREE.CylinderGeometry(0.335, 0.335, 0.06, 8),
      new THREE.CylinderGeometry(0.335, 0.335, 0.06, 28),
      mats.metalPole,
      { position: [bx, 0.64, bz] },
    );
  }

  // Bucket beside barrels
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.19, 0.15, 0.34, 8),
    new THREE.CylinderGeometry(0.19, 0.15, 0.34, 28),
    mats.bucketBlue,
    { position: [-0.98, 0.17, 0.32] },
  );

  // Simplified low-poly draped fishing net (faceted folded wedge + crisscross cords)
  const netHeap = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), mats.netDark));
  netHeap.position.set(0.92, 0.22, 0.25);
  netHeap.scale.set(1.4, 0.55, 1.15);
  netHeap.castShadow = true;
  group.add(netHeap);

  addContactShadow(group, mats, 2.8, 1.6, 0.014);
  return group;
}

/**
 * Distant Small Arched/Truss Bridge crossing the canal around t = 0.58.
 */
function createDistantCanalBridge(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const span = CANAL_HALF_WIDTH * 2 + 2.4;

  // Slightly arched bridge deck (3 clean faceted segments)
  const midDeck = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(span * 0.46, 0.48, 3.6), mats.stoneEmbankmentDark));
  midDeck.position.set(0, EMBANKMENT_Y + 1.55, 0);
  const rampL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(span * 0.34, 0.48, 3.6), mats.stoneEmbankmentDark));
  rampL.position.set(-span * 0.36, EMBANKMENT_Y + 0.8, 0);
  rampL.rotation.z = 0.28;
  const rampR = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(span * 0.34, 0.48, 3.6), mats.stoneEmbankmentDark));
  rampR.position.set(span * 0.36, EMBANKMENT_Y + 0.8, 0);
  rampR.rotation.z = -0.28;
  group.add(midDeck, rampL, rampR);

  // Bridge side parapets & 2 tiny warm bridge lamps
  for (const bz of [-1.65, 1.65]) {
    const rail = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(span * 0.5, 0.85, 0.2), mats.metalPole));
    rail.position.set(0, EMBANKMENT_Y + 2.15, bz);
    group.add(rail);
  }
  for (const bx of [-3.4, 3.4]) {
    addDualTierCurvedMesh(
      group,
      new THREE.CylinderGeometry(0.06, 0.08, 2.2, 6),
      new THREE.CylinderGeometry(0.06, 0.08, 2.2, 24),
      mats.metalPole,
      { position: [bx, EMBANKMENT_Y + 2.8, 1.6] },
    );
    const lamp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), mats.neonYellow), {
      isEmissive: true,
    });
    lamp.position.set(bx, EMBANKMENT_Y + 3.95, 1.6);
    group.add(lamp);
  }

  return group;
}

/**
 * Builds Scene 03: Nighttime Canal, Moored Blocky Barge, Single-Story Warehouse, Quay Crane,
 * Stone Embankment & Railing, Curved-Arm Lampposts, Rippled Water Reflections, and Distant Bridge.
 */
export function buildCanalWorld(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'scene-canal';

  const skyGroup = buildCanalSky(mats);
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
  // 1. CANAL WATER, DAMP STONE EMBANKMENTS, WALKWAY, PUDDLES & RIPPLE REFLECTIONS
  // =========================================================================
  // Deep base plane beneath horizon
  const darkBase = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(360, 360), mats.wallForeground));
  darkBase.rotation.x = -Math.PI / 2;
  darkBase.position.set(0, -0.5, -40);
  groundGroup.add(darkBase);

  // Subdivided GPU vertex-shader animated dark blue canal water grid
  const { geo: waterGeo } = buildAnimatedCanalWaterGrid(
    0,
    1,
    64,
    12,
    -CANAL_HALF_WIDTH - 0.5,
    CANAL_HALF_WIDTH + 0.5,
  );
  const waterMesh = tagMesh(new THREE.Mesh(waterGeo, mats.canalWater));
  waterMesh.receiveShadow = true;
  groundGroup.add(waterMesh);

  // Right & Left Stone Embankments (y = -0.2 to EMBANKMENT_Y = 1.65m)
  const rightBank = tagMesh(
    new THREE.Mesh(
      buildCanalRibbon(0, 1, 56, CANAL_HALF_WIDTH, CANAL_HALF_WIDTH + 22, -0.2, EMBANKMENT_Y),
      mats.stoneEmbankment,
    ),
  );
  rightBank.receiveShadow = true;
  const rightCoping = tagMesh(
    new THREE.Mesh(
      buildCanalRibbon(0, 1, 56, CANAL_HALF_WIDTH - 0.18, CANAL_HALF_WIDTH + 0.65, EMBANKMENT_Y - 0.16, EMBANKMENT_Y + 0.05),
      mats.stoneEmbankmentDark,
    ),
  );
  rightCoping.receiveShadow = true;

  const leftBank = tagMesh(
    new THREE.Mesh(
      buildCanalRibbon(0, 1, 56, -(CANAL_HALF_WIDTH + 22), -CANAL_HALF_WIDTH, -0.2, EMBANKMENT_Y),
      mats.stoneEmbankment,
    ),
  );
  leftBank.receiveShadow = true;
  const leftCoping = tagMesh(
    new THREE.Mesh(
      buildCanalRibbon(0, 1, 56, -(CANAL_HALF_WIDTH + 0.65), -(CANAL_HALF_WIDTH - 0.18), EMBANKMENT_Y - 0.16, EMBANKMENT_Y + 0.05),
      mats.stoneEmbankmentDark,
    ),
  );
  groundGroup.add(rightBank, rightCoping, leftBank, leftCoping);

  // Stone joint lines across the right embankment quay for low-poly block clarity
  const jointGeo = new THREE.BoxGeometry(7.5, 0.02, 0.07);
  for (let i = 1; i < 24; i++) {
    const t = i / 28;
    const pt = getCanalOffset(t, CANAL_HALF_WIDTH + 4.0, EMBANKMENT_Y + 0.01);
    const j = tagMesh(new THREE.Mesh(jointGeo, mats.stoneEmbankmentDark));
    j.position.copy(pt.pos);
    j.rotation.y = pt.frame.angleY;
    groundGroup.add(j);
  }

  // Wooden plank mooring walkway tucked along the lower waterline beside the main barge
  const walkwayPt = getCanalOffset(0.24, CANAL_HALF_WIDTH - 0.72, 0.82);
  const walkwayGroup = new THREE.Group();
  walkwayGroup.position.copy(walkwayPt.pos);
  walkwayGroup.rotation.y = walkwayPt.frame.angleY;
  for (let i = 0; i < 16; i++) {
    const plank = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.1, 0.68), mats.woodBrown));
    plank.position.set(0, 0, -5.6 + i * 0.75);
    plank.receiveShadow = true;
    walkwayGroup.add(plank);
  }
  for (const pz of [-5.2, -1.6, 2.0, 5.2]) {
    addDualTierCurvedMesh(
      walkwayGroup,
      new THREE.CylinderGeometry(0.14, 0.16, 1.4, 6),
      new THREE.CylinderGeometry(0.14, 0.16, 1.4, 24),
      mats.bargeDeck,
      { position: [-0.52, -0.35, pz] },
    );
  }
  groundGroup.add(walkwayGroup);

  // Foreground low stone railing (chest height) framing the foreground right embankment!
  const fgRailStart = getCanalOffset(0.08, CANAL_HALF_WIDTH + 0.55, EMBANKMENT_Y);
  const fgRailing = createStoneRailingRun(5, 2.1, mats, true);
  fgRailing.position.copy(fgRailStart.pos);
  fgRailing.rotation.y = fgRailStart.frame.angleY - Math.PI / 2;
  groundGroup.add(fgRailing);

  // Orange-red Lifebuoy mounted on the foreground stone railing
  const buoyPt = getCanalOffset(0.145, CANAL_HALF_WIDTH + 0.78, EMBANKMENT_Y + 0.62);
  addDualTierCurvedMesh(
    propsGroup,
    new THREE.TorusGeometry(0.3, 0.09, 6, 10),
    new THREE.TorusGeometry(0.3, 0.09, 16, 36),
    mats.lifebuoyOrange,
    { position: buoyPt.pos, rotation: [0, buoyPt.frame.angleY + Math.PI / 2, 0] },
  );

  // Small puddles in foreground stone joints reflecting lamplight & distant glow (GPU ripple shader)
  const addStonePuddle = (t: number, lat: number, w: number, l: number, reflMat: THREE.MeshBasicMaterial) => {
    const pt = getCanalOffset(t, lat, EMBANKMENT_Y + 0.02);
    const pGeo = new THREE.PlaneGeometry(w, l, 6, 8);
    pGeo.rotateX(-Math.PI / 2);
    const puddle = tagMesh(new THREE.Mesh(pGeo, mats.puddleSurface), { isReflection: true });
    puddle.position.copy(pt.pos);
    puddle.rotation.y = pt.frame.angleY + 0.2;
    const band = tagMesh(new THREE.Mesh(pGeo, reflMat), { isReflection: true });
    band.position.set(pt.pos.x, EMBANKMENT_Y + 0.028, pt.pos.z);
    band.rotation.y = pt.frame.angleY + 0.2;
    band.renderOrder = 2;
    groundGroup.add(puddle, band);
  };
  addStonePuddle(0.14, CANAL_HALF_WIDTH + 2.4, 1.8, 2.6, mats.reflWarm);
  addStonePuddle(0.21, CANAL_HALF_WIDTH + 1.8, 1.4, 2.0, mats.reflCyan);
  addStonePuddle(0.28, CANAL_HALF_WIDTH + 2.6, 1.7, 2.5, mats.reflWarm);

  // =========================================================================
  // 2. WATER REFLECTION BANDS (GPU Vertex + Fragment Ripple-Distorted Streaks)
  // =========================================================================
  const addWaterStreak = (
    t: number,
    lateral: number,
    width: number,
    length: number,
    mat: THREE.MeshBasicMaterial,
  ) => {
    const pt = getCanalOffset(t, lateral, 0.075);
    const geo = new THREE.PlaneGeometry(width, length, 4, 18);
    geo.rotateX(-Math.PI / 2);
    const streak = tagMesh(new THREE.Mesh(geo, mat), { isReflection: true });
    streak.position.copy(pt.pos);
    streak.rotation.y = pt.frame.angleY;
    streak.renderOrder = 2;
    groundGroup.add(streak);
  };

  // Calm water stretches reflections into long straight vertical bands along the canal!
  addWaterStreak(0.18, 2.6, 1.8, 13.5, mats.reflWarm);
  addWaterStreak(0.22, 4.6, 1.9, 14.5, mats.reflWarm);
  addWaterStreak(0.27, 4.2, 1.5, 13.0, mats.reflCyan);
  addWaterStreak(0.29, 3.2, 1.35, 11.5, mats.reflMagenta);
  addWaterStreak(0.21, -4.4, 1.75, 14.0, mats.reflCyan);
  addWaterStreak(0.32, -4.2, 1.8, 15.0, mats.reflMagenta);
  addWaterStreak(0.355, 3.8, 1.55, 11.5, mats.reflWarm); // Dinghy bow lantern straight reflection
  addWaterStreak(0.38, 3.6, 1.6, 13.5, mats.waterReflWarm);
  addWaterStreak(0.45, -3.5, 1.9, 14.5, mats.reflPurple);
  addWaterStreak(0.54, 1.8, 1.9, 15.0, mats.reflWarm);
  addWaterStreak(0.56, -2.2, 1.9, 15.0, mats.reflCyan);
  addWaterStreak(0.68, 0.8, 2.2, 16.0, mats.waterReflMagenta);

  // Subtle flowing low-poly ripple current lines drifting along the canal surface
  interface WaterRippleDrift {
    mesh: THREE.Mesh;
    t: number;
    lateral: number;
    speed: number;
  }
  const waterRipples: WaterRippleDrift[] = [];
  for (let i = 0; i < 14; i++) {
    const rt = 0.04 + (i / 14) * 0.82;
    const lat = -5.6 + ((i * 2.7) % 10.6);
    const ripGeo = new THREE.PlaneGeometry(0.45 + (i % 3) * 0.2, 2.4 + (i % 4) * 0.7);
    ripGeo.rotateX(-Math.PI / 2);
    const rip = tagMesh(new THREE.Mesh(ripGeo, i % 2 === 0 ? mats.waterReflCyan : mats.waterReflPurple), {
      isReflection: true,
    });
    const pt = getCanalOffset(rt, lat, 0.085);
    rip.position.copy(pt.pos);
    rip.rotation.y = pt.frame.angleY;
    rip.renderOrder = 2;
    groundGroup.add(rip);
    waterRipples.push({ mesh: rip, t: rt, lateral: lat, speed: 0.022 + (i % 3) * 0.005 });
  }

  // Thicker purple-blue night mist banks hovering low over the canal water near the far bridge!
  for (const [mt, lat, y, mw, mh] of [
    [0.50, 0.0, 2.6, 22, 7.2] as const,
    [0.555, -2.0, 3.0, 26, 8.5] as const,
    [0.61, 1.5, 3.4, 28, 9.5] as const,
    [0.68, 0.0, 4.0, 32, 11.0] as const,
  ]) {
    const pt = getCanalOffset(mt, lat, y);
    const mist = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), mats.mistPurple), {
      isOverlay: true,
    });
    mist.position.copy(pt.pos);
    mist.rotation.y = pt.frame.angleY;
    mist.renderOrder = 4;
    groundGroup.add(mist);
  }

  // =========================================================================
  // 3. FOCAL ANCHOR: MOORED BARGE (CENTER-LEFT), SECOND BOAT, WAREHOUSE & CRANE
  // =========================================================================
  // Main Low Blocky Barge moored beside the wooden walkway
  const bargePt = getCanalOffset(0.235, 3.55, 0);
  const mainBarge = createMainBarge(mats);
  mainBarge.position.copy(bargePt.pos);
  mainBarge.rotation.y = bargePt.frame.angleY + Math.PI; // Bow facing foreground toward camera!
  focalGroup.add(mainBarge);

  // Wooden gangplank bridging from barge deck to wooden walkway / embankment
  const gangplank = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.95), mats.woodBrown));
  const gpPt = getCanalOffset(0.238, CANAL_HALF_WIDTH - 1.4, 1.12);
  gangplank.position.copy(gpPt.pos);
  gangplank.rotation.y = gpPt.frame.angleY;
  gangplank.rotation.z = -0.14;
  focalGroup.add(gangplank);

  // Second smaller dinghy moored behind the main barge
  const boat2Pt = getCanalOffset(0.355, 3.8, 0);
  const boat2 = createSmallBoat(mats);
  boat2.position.copy(boat2Pt.pos);
  boat2.rotation.y = boat2Pt.frame.angleY + Math.PI + 0.08;
  focalGroup.add(boat2);

  // Two actively cruising canal boats gliding smoothly along the open left/center-left waterway!
  interface CruisingCanalBoat {
    group: THREE.Group;
    wake: THREE.Group;
    t: number;
    tMin: number;
    tMax: number;
    lateral: number;
    dir: 1 | -1;
    speed: number;
    phase: number;
  }
  const cruisingBoats: CruisingCanalBoat[] = [];
  for (const spec of [
    { t: 0.14, tMin: 0.03, tMax: 0.86, lat: -2.2, dir: 1 as const, speed: 3.1, hull: mats.bargeHull, accent: mats.neonCyan, phase: 0.4 },
    { t: 0.64, tMin: 0.03, tMax: 0.86, lat: -4.85, dir: -1 as const, speed: 2.6, hull: mats.woodBrown, accent: mats.neonMagenta, phase: 2.3 },
  ]) {
    const { group: cBoat, wake } = createCruisingCanalBoat(mats, spec.hull, spec.accent);
    const pt = getCanalOffset(spec.t, spec.lat, 0);
    cBoat.position.copy(pt.pos);
    cBoat.rotation.y = pt.frame.angleY + (spec.dir === 1 ? 0 : Math.PI);
    focalGroup.add(cBoat);
    cruisingBoats.push({
      group: cBoat,
      wake,
      t: spec.t,
      tMin: spec.tMin,
      tMax: spec.tMax,
      lateral: spec.lat,
      dir: spec.dir,
      speed: spec.speed,
      phase: spec.phase,
    });
  }

  // Single-story pitched-roof warehouse right beside the barge on the right embankment
  const whPt = getCanalOffset(0.268, CANAL_HALF_WIDTH + 6.4, EMBANKMENT_Y);
  const warehouse = createCanalWarehouse(mats);
  warehouse.position.copy(whPt.pos);
  const whFaceDir = whPt.frame.right.clone().negate();
  warehouse.rotation.y = Math.atan2(whFaceDir.x, whFaceDir.z);
  focalGroup.add(warehouse);

  // Simplified dark steel crane frame holding glowing abstract cyan/magenta sign color block
  const cranePt = getCanalOffset(0.325, CANAL_HALF_WIDTH + 1.55, EMBANKMENT_Y);
  const crane = createQuayCrane(mats);
  crane.position.copy(cranePt.pos);
  crane.rotation.y = Math.atan2(whFaceDir.x, whFaceDir.z) + 0.35;
  focalGroup.add(crane);

  // =========================================================================
  // 4. FOREGROUND QUAY FURNITURE, MOORING BOLLARDS & ROPES, LAMPS & SCALE FIGURE
  // =========================================================================
  // Cast-iron mooring bollards along the right embankment edge + mooring ropes to barge
  const bollardTs = [0.165, 0.205, 0.268, 0.315, 0.375];
  const bollardPts: THREE.Vector3[] = [];
  for (const bt of bollardTs) {
    const pt = getCanalOffset(bt, CANAL_HALF_WIDTH + 0.36, EMBANKMENT_Y);
    bollardPts.push(pt.pos.clone());
    addDualTierCurvedMesh(
      propsGroup,
      new THREE.CylinderGeometry(0.18, 0.24, 0.44, 8),
      new THREE.CylinderGeometry(0.18, 0.24, 0.44, 28),
      mats.metalPole,
      { position: [pt.pos.x, EMBANKMENT_Y + 0.22, pt.pos.z] },
    );
    addDualTierCurvedMesh(
      propsGroup,
      new THREE.CylinderGeometry(0.24, 0.2, 0.1, 8),
      new THREE.CylinderGeometry(0.24, 0.2, 0.1, 28),
      mats.metalPole,
      { position: [pt.pos.x, EMBANKMENT_Y + 0.48, pt.pos.z] },
    );
  }

  // Mooring ropes connecting bollards to the main barge bow & stern
  const addMooringRope = (from: THREE.Vector3, to: THREE.Vector3) => {
    const mid = from.clone().lerp(to, 0.5);
    mid.y -= 0.28;
    const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
    addDualTierCurvedMesh(
      propsGroup,
      new THREE.TubeGeometry(curve, 8, 0.032, 4, false),
      new THREE.TubeGeometry(curve, 24, 0.032, 14, false),
      mats.awningOchre,
    );
  };
  const bargeBowHook = getCanalOffset(0.195, 5.2, 1.15).pos;
  const bargeSternHook = getCanalOffset(0.275, 5.4, 1.15).pos;
  addMooringRope(new THREE.Vector3(bollardPts[1].x, EMBANKMENT_Y + 0.36, bollardPts[1].z), bargeBowHook);
  addMooringRope(new THREE.Vector3(bollardPts[2].x, EMBANKMENT_Y + 0.36, bollardPts[2].z), bargeSternHook);

  // Regular interval curved-arm lampposts marching along both stone embankments!
  const lamp1Pt = getCanalOffset(0.155, CANAL_HALF_WIDTH + 1.25, EMBANKMENT_Y);
  const lamp1 = createCurvedArmLamppost(mats);
  lamp1.position.copy(lamp1Pt.pos);
  const lamp1Dir = lamp1Pt.frame.right.clone().negate();
  lamp1.rotation.y = Math.atan2(lamp1Dir.x, lamp1Dir.z);
  propsGroup.add(lamp1);

  for (const rt of [0.30, 0.415, 0.515]) {
    const pt = getCanalOffset(rt, CANAL_HALF_WIDTH + 1.15, EMBANKMENT_Y);
    const l = createCurvedArmLamppost(mats);
    l.position.copy(pt.pos);
    const lDir = pt.frame.right.clone().negate();
    l.rotation.y = Math.atan2(lDir.x, lDir.z);
    propsGroup.add(l);
  }

  // Opposite left-bank interval lampposts
  for (const lt of [0.16, 0.28, 0.40, 0.52]) {
    const pt = getCanalOffset(lt, -(CANAL_HALF_WIDTH + 1.05), EMBANKMENT_Y);
    const l = createCurvedArmLamppost(mats);
    l.position.copy(pt.pos);
    l.rotation.y = Math.atan2(pt.frame.right.x, pt.frame.right.z);
    propsGroup.add(l);
  }

  // Several sturdy weathered wooden mooring/fender posts along the stone bank edge
  const woodPostTs = [0.185, 0.245, 0.34, 0.395, 0.465];
  let leaningPostPt = getCanalOffset(0.185, CANAL_HALF_WIDTH + 0.55, EMBANKMENT_Y);
  for (let i = 0; i < woodPostTs.length; i++) {
    const pt = getCanalOffset(woodPostTs[i], CANAL_HALF_WIDTH + 0.55, EMBANKMENT_Y);
    if (i === 0) leaningPostPt = pt;
    const postH = 1.25 + (i % 2) * 0.14;
    addDualTierCurvedMesh(
      propsGroup,
      new THREE.CylinderGeometry(0.13, 0.15, postH, 7),
      new THREE.CylinderGeometry(0.13, 0.15, postH, 28),
      mats.woodBrown,
      { position: [pt.pos.x, EMBANKMENT_Y + postH * 0.5, pt.pos.z], castShadow: true },
    );
    addDualTierCurvedMesh(
      propsGroup,
      new THREE.CylinderGeometry(0.145, 0.145, 0.1, 7),
      new THREE.CylinderGeometry(0.145, 0.145, 0.1, 28),
      mats.metalPole,
      { position: [pt.pos.x, EMBANKMENT_Y + postH - 0.18, pt.pos.z] },
    );
  }

  // Coiled mooring rope stacks resting on the stone bank beside the posts
  for (const [rt, lat] of [
    [0.195, CANAL_HALF_WIDTH + 1.05] as const,
    [0.335, CANAL_HALF_WIDTH + 1.15] as const,
  ]) {
    const pt = getCanalOffset(rt, lat, EMBANKMENT_Y);
    for (let r = 0; r < 3; r++) {
      addDualTierCurvedMesh(
        propsGroup,
        new THREE.TorusGeometry(0.36 - r * 0.04, 0.045, 5, 10),
        new THREE.TorusGeometry(0.36 - r * 0.04, 0.045, 16, 36),
        mats.awningOchre,
        { position: [pt.pos.x, EMBANKMENT_Y + 0.045 + r * 0.075, pt.pos.z], rotation: [Math.PI / 2, 0, 0] },
      );
    }
  }

  // Upright fishing-net drying rack standing on the embankment!
  const netRackPt = getCanalOffset(0.215, CANAL_HALF_WIDTH + 3.4, EMBANKMENT_Y);
  const netRack = createFishingNetRack(mats);
  netRack.position.copy(netRackPt.pos);
  netRack.rotation.y = netRackPt.frame.angleY + 0.28;
  propsGroup.add(netRack);

  // Sandbag piles & hollow empty crates resting by the dockside
  const sandbagPt = getCanalOffset(0.355, CANAL_HALF_WIDTH + 2.5, EMBANKMENT_Y);
  const sandbagsAndCrates = createSandbagsAndEmptyCrates(mats);
  sandbagsAndCrates.position.copy(sandbagPt.pos);
  sandbagsAndCrates.rotation.y = sandbagPt.frame.angleY - 0.22;
  propsGroup.add(sandbagsAndCrates);

  // Worker silhouette casually leaning against the foreground wooden bank post (scale reference only)
  const leaningWorker = createScalePedestrian(mats, true);
  leaningWorker.position.set(
    leaningPostPt.pos.x + 0.34,
    EMBANKMENT_Y,
    leaningPostPt.pos.z + 0.18,
  );
  leaningWorker.rotation.y = leaningPostPt.frame.angleY - Math.PI * 0.65;
  leaningWorker.rotation.z = 0.09; // Casual lean toward the wooden mooring post
  propsGroup.add(leaningWorker);

  // Foreground quay props: stacked wooden crates, barrels, bucket, simplified fishing net, bench & bicycle
  const fgCratesPt = getCanalOffset(0.125, CANAL_HALF_WIDTH + 2.35, EMBANKMENT_Y);
  const fgCrates = createCrateCluster(mats, 0);
  fgCrates.position.copy(fgCratesPt.pos);
  fgCrates.rotation.y = fgCratesPt.frame.angleY + 0.25;
  propsGroup.add(fgCrates);

  const fgBarrelsPt = getCanalOffset(0.172, CANAL_HALF_WIDTH + 2.6, EMBANKMENT_Y);
  const fgBarrels = createQuayPropsCluster(mats);
  fgBarrels.position.copy(fgBarrelsPt.pos);
  fgBarrels.rotation.y = fgBarrelsPt.frame.angleY - 0.15;
  propsGroup.add(fgBarrels);

  // Blocky bicycle leaning on the foreground stone railing
  const bikePt = getCanalOffset(0.118, CANAL_HALF_WIDTH + 1.02, EMBANKMENT_Y);
  const bike = createBlockyBicycle(mats);
  bike.position.copy(bikePt.pos);
  bike.rotation.y = bikePt.frame.angleY + Math.PI / 2 - 0.12;
  bike.rotation.x = -0.18; // Leaning against the stone rail
  propsGroup.add(bike);

  // Foreground dockside bench
  const benchPt = getCanalOffset(0.145, CANAL_HALF_WIDTH + 4.0, EMBANKMENT_Y);
  const bench = new THREE.Group();
  for (const lx of [-0.72, 0.72]) {
    const leg = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.48), mats.metalPole));
    leg.position.set(lx, 0.22, 0);
    bench.add(leg);
  }
  for (let i = 0; i < 3; i++) {
    const slat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.14), mats.woodBrown));
    slat.position.set(0, 0.46, -0.15 + i * 0.15);
    bench.add(slat);
  }
  bench.position.copy(benchPt.pos);
  bench.rotation.y = Math.atan2(lamp1Dir.x, lamp1Dir.z);
  addContactShadow(bench, mats, 2.2, 0.9, 0.014);
  propsGroup.add(bench);

  // Single blocky back-view silhouette strolling slowly on the barge foredeck (~1.24m)
  const deckPerson = createScalePedestrian(mats, true);
  deckPerson.position.set(-0.9, 1.15, 2.35);
  deckPerson.rotation.y = Math.PI + 0.35; // Back-view looking out down the canal
  mainBarge.add(deckPerson);

  // Walking quay pedestrians along the right & opposite stone embankments
  const canalLen = canalCurve.getLength();
  interface CanalWalker {
    mesh: THREE.Group;
    t: number;
    tMin: number;
    tMax: number;
    lateral: number;
    dir: 1 | -1;
    speed: number;
    walkPhase: number;
    seed: number;
  }
  const canalWalkers: CanalWalker[] = [];
  const walkerSpecs: Array<{
    t: number;
    tMin: number;
    tMax: number;
    lateral: number;
    dir: 1 | -1;
    speed: number;
    dark: boolean;
    seed: number;
  }> = [
    { t: 0.20, tMin: 0.135, tMax: 0.365, lateral: CANAL_HALF_WIDTH + 1.95, dir: 1, speed: 1.15, dark: false, seed: 1.5 },
    { t: 0.33, tMin: 0.145, tMax: 0.42, lateral: CANAL_HALF_WIDTH + 3.25, dir: -1, speed: 1.05, dark: true, seed: 3.8 },
    { t: 0.28, tMin: 0.16, tMax: 0.48, lateral: -(CANAL_HALF_WIDTH + 1.45), dir: 1, speed: 1.12, dark: false, seed: 5.2 },
  ];
  for (const ws of walkerSpecs) {
    const pt = getCanalOffset(ws.t, ws.lateral, EMBANKMENT_Y);
    const ped = createScalePedestrian(mats, ws.dark);
    ped.position.copy(pt.pos);
    ped.rotation.y = pt.frame.angleY + (ws.dir === 1 ? 0 : Math.PI);
    propsGroup.add(ped);
    canalWalkers.push({
      mesh: ped,
      t: ws.t,
      tMin: ws.tMin,
      tMax: ws.tMax,
      lateral: ws.lateral,
      dir: ws.dir,
      speed: ws.speed,
      walkPhase: ws.seed,
      seed: ws.seed,
    });
  }

  // =========================================================================
  // 5. DISTANT VIEW: STAGGERED BANKS, SMALL CANAL BRIDGE & HAZY SKYLINE TOWERS
  // =========================================================================
  // Distant small bridge crossing the canal (with moving low-poly cars!)
  const bridgePt = getCanalOffset(0.565, 0, 0);
  const bridge = createDistantCanalBridge(mats);
  bridge.position.copy(bridgePt.pos);
  bridge.rotation.y = bridgePt.frame.angleY;
  surroundGroup.add(bridge);

  const bridgeCars: Array<{
    mesh: THREE.Group;
    x: number;
    z: number;
    dir: 1 | -1;
    speed: number;
    spin: number;
    phase: number;
  }> = [];
  for (const [startX, zOff, dir, body, phase] of [
    [-9.5, -0.75, 1, 'carBodyNavy', 0.3] as const,
    [8.0, 0.75, -1, 'carBodyPlum', 2.4] as const,
  ]) {
    const bCar = createLowPolyCar(mats, body);
    bCar.scale.setScalar(0.86);
    bCar.position.set(startX, EMBANKMENT_Y + 0.3, zOff);
    bCar.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    bridge.add(bCar);
    bridgeCars.push({ mesh: bCar, x: startX, z: zOff, dir, speed: 5.2, spin: 0, phase });
  }

  // Left bank staggered warehouses & waterside houses
  const leftBankSpecs = [
    { t: 0.19, stories: 2, roof: 'gable' as const, w: 8.6, d: 6.8, awning: 'awningTeal' as const, sign: 'neonCyan' as const, seed: 501 },
    { t: 0.31, stories: 3, roof: 'flat' as const, w: 8.2, d: 7.0, awning: 'awningMagenta' as const, sign: 'neonMagenta' as const, seed: 502 },
    { t: 0.43, stories: 2, roof: 'gable' as const, w: 8.8, d: 6.8, awning: 'awningOchre' as const, sign: 'neonOrange' as const, seed: 503 },
    { t: 0.55, stories: 4, roof: 'stepped' as const, w: 9.2, d: 7.4, awning: undefined, sign: undefined, seed: 504 },
    { t: 0.68, stories: 5, roof: 'flat' as const, w: 10.0, d: 8.0, awning: undefined, sign: undefined, seed: 505 },
  ];
  for (const lb of leftBankSpecs) {
    const pt = getCanalOffset(lb.t, -(CANAL_HALF_WIDTH + 2.2 + lb.d * 0.5), EMBANKMENT_Y);
    const b = createBuildingBlock(
      {
        width: lb.w,
        depth: lb.d,
        stories: lb.stories,
        roofType: lb.roof,
        wallMatKey: lb.t > 0.5 ? 'wallDistant' : lb.stories % 2 === 0 ? 'wallDarkA' : 'wallDarkB',
        awningMatKey: lb.awning,
        shopfrontGlow: lb.t < 0.35 ? 'warm' : 'none',
        neonSign: lb.sign
          ? { style: 'steppedFrame', primary: lb.sign, edge: 'neonCyan', side: 'right', floor: 2 }
          : undefined,
        seed: lb.seed,
        isDistant: lb.t > 0.5,
        hasAntenna: lb.stories >= 4,
      },
      mats,
    );
    b.position.copy(pt.pos);
    b.rotation.y = Math.atan2(pt.frame.right.x, pt.frame.right.z);
    surroundGroup.add(b);
  }

  // Right bank buildings further down past the main warehouse
  const rightBankSpecs = [
    { t: 0.42, stories: 3, roof: 'gable' as const, w: 8.4, d: 7.0, seed: 511 },
    { t: 0.54, stories: 4, roof: 'flat' as const, w: 9.0, d: 7.4, seed: 512 },
    { t: 0.68, stories: 5, roof: 'stepped' as const, w: 10.2, d: 8.2, seed: 513 },
  ];
  for (const rb of rightBankSpecs) {
    const pt = getCanalOffset(rb.t, CANAL_HALF_WIDTH + 2.6 + rb.d * 0.5, EMBANKMENT_Y);
    const b = createBuildingBlock(
      {
        width: rb.w,
        depth: rb.d,
        stories: rb.stories,
        roofType: rb.roof,
        wallMatKey: rb.t > 0.5 ? 'wallDistant' : 'wallDarkC',
        seed: rb.seed,
        isDistant: rb.t > 0.5,
        hasAntenna: rb.stories >= 4,
      },
      mats,
    );
    b.position.copy(pt.pos);
    const face = pt.frame.right.clone().negate();
    b.rotation.y = Math.atan2(face.x, face.z);
    surroundGroup.add(b);
  }

  // Far skyline tower silhouettes dissolving into thin purple-blue haze
  const farTowers = [
    { x: -32, z: -64, w: 13, d: 11, stories: 8, seed: 521 },
    { x: -14, z: -74, w: 14, d: 12, stories: 10, seed: 522 },
    { x: 4, z: -84, w: 15, d: 12, stories: 11, seed: 523 },
    { x: 22, z: -76, w: 14, d: 12, stories: 9, seed: 524 },
    { x: 38, z: -66, w: 13, d: 11, stories: 8, seed: 525 },
  ];
  for (const ft of farTowers) {
    const tower = createBuildingBlock(
      {
        width: ft.w,
        depth: ft.d,
        stories: ft.stories,
        roofType: ft.stories % 2 === 0 ? 'stepped' : 'flat',
        wallMatKey: 'wallDistant',
        seed: ft.seed,
        isDistant: true,
        hasAntenna: true,
      },
      mats,
    );
    tower.position.set(ft.x, 0, ft.z);
    surroundGroup.add(tower);
  }

  // =========================================================================
  // 6. LAYERED LIGHTING RIG (65% Dark Base, 20% Warm Yellow Key, 15% Neon)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0x5b6ec0, 0x282148, 0.56);
  hemiLight.position.set(0, 40, 0);
  lightsGroup.add(hemiLight);

  const moonLight = new THREE.DirectionalLight(0x96aef4, 0.40);
  moonLight.position.set(-22, 34, -18);
  moonLight.target.position.set(2, 0, -4);
  if (!isSoftwareGl) {
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(2048, 2048);
    moonLight.shadow.radius = 4.5;
    moonLight.shadow.camera.near = 6;
    moonLight.shadow.camera.far = 85;
    const d = 26;
    moonLight.shadow.camera.left = -d;
    moonLight.shadow.camera.right = d;
    moonLight.shadow.camera.top = d;
    moonLight.shadow.camera.bottom = -d;
    moonLight.shadow.bias = -0.0005;
    moonLight.shadow.normalBias = 0.036;
  }
  const softBounceFill = new THREE.DirectionalLight(0x6f7ed4, 0.22);
  softBounceFill.position.set(22, 16, 18);
  lightsGroup.add(moonLight, moonLight.target, softBounceFill);

  // KEY 1: Warm yellow bow lamp on the main barge spreading a soft halo across bow & water
  const bowWorldPos = getCanalOffset(0.188, 3.55, 2.55).pos;
  const bowLight = new THREE.PointLight(0xffcb52, 19, 16, 1.7);
  bowLight.position.copy(bowWorldPos);
  lightsGroup.add(bowLight);

  // KEY 2: Warm yellow warehouse doorway light
  const whDoorLightPos = whPt.pos.clone().addScaledVector(whFaceDir, 4.4);
  whDoorLightPos.y = EMBANKMENT_Y + 2.8;
  const whDoorLight = new THREE.PointLight(0xffb842, 20, 18, 1.68);
  whDoorLight.position.copy(whDoorLightPos);
  lightsGroup.add(whDoorLight);

  // FILL 1: Foreground curved-arm lamppost casting a controlled warm pool on the embankment stones
  const fgLampLightPos = lamp1Pt.pos.clone().addScaledVector(lamp1Dir, 1.45);
  fgLampLightPos.y = EMBANKMENT_Y + 4.9;
  const fgLampLight = new THREE.PointLight(0xffcd59, 15, 14, 1.72);
  fgLampLight.position.copy(fgLampLightPos);
  lightsGroup.add(fgLampLight);

  // FILL 2: Cyan crane sign light & opposite bank neon fills
  const craneLightPos = cranePt.pos.clone().addScaledVector(whFaceDir, 1.8);
  craneLightPos.y = EMBANKMENT_Y + 4.8;
  const craneCyanLight = new THREE.PointLight(0x00ecff, 10, 14, 1.75);
  craneCyanLight.position.copy(craneLightPos);
  lightsGroup.add(craneCyanLight);

  const oppCyanPt = getCanalOffset(0.22, -(CANAL_HALF_WIDTH + 1.2), 5.5).pos;
  const oppCyanLight = new THREE.PointLight(0x00e8ff, 10, 16, 1.75);
  oppCyanLight.position.copy(oppCyanPt);
  lightsGroup.add(oppCyanLight);

  const oppOrangePt = getCanalOffset(0.42, -(CANAL_HALF_WIDTH + 1.2), 5.2).pos;
  const oppOrangeLight = new THREE.PointLight(0xff8a2b, 9, 14, 1.78);
  oppOrangeLight.position.copy(oppOrangePt);
  lightsGroup.add(oppOrangeLight);

  // =========================================================================
  // 7. MODELING REFERENCE SCALE GRID & HARD-EDGE WIREFRAME OVERLAYS
  // =========================================================================
  const gridHelper = new THREE.GridHelper(48, 48, 0x00e8ff, 0x304075);
  gridHelper.position.set(2, EMBANKMENT_Y + 0.04, -6);
  (gridHelper.material as THREE.Material).transparent = true;
  (gridHelper.material as THREE.Material).opacity = 0.32;
  scaleGridGroup.add(gridHelper);

  const rulerBase = getCanalOffset(0.21, CANAL_HALF_WIDTH + 1.2, EMBANKMENT_Y);
  const rulerPts: number[] = [
    0, 0, 0, 0, STORY_HEIGHT * 2, 0,
    -0.5, RAILING_HEIGHT, 0, 0.5, RAILING_HEIGHT, 0,
    -0.65, STORY_HEIGHT, 0, 0.65, STORY_HEIGHT, 0,
    -0.65, STORY_HEIGHT * 2, 0, 0.65, STORY_HEIGHT * 2, 0,
  ];
  const rulerGeo = new THREE.BufferGeometry();
  rulerGeo.setAttribute('position', new THREE.Float32BufferAttribute(rulerPts, 3));
  const rulerLines = new THREE.LineSegments(rulerGeo, new THREE.LineBasicMaterial({ color: 0x00f0ff }));
  rulerLines.position.copy(rulerBase.pos);
  scaleGridGroup.add(rulerLines);
  scaleGridGroup.visible = false;

  const dynamicWireframes: DynamicWireframeItem[] = [];
  buildLayerEdgeWireframes(focalGroup, wireframeGroup, dynamicWireframes, 'focal', mats.wireframeLine);
  buildLayerEdgeWireframes(groundGroup, wireframeGroup, dynamicWireframes, 'ground', mats.wireframeLine);
  buildLayerEdgeWireframes(propsGroup, wireframeGroup, dynamicWireframes, 'props', mats.wireframeLine);
  buildLayerEdgeWireframes(surroundGroup, wireframeGroup, dynamicWireframes, 'surround', mats.wireframeLine);
  wireframeGroup.visible = false;

  let deckWalkPhase = 0;
  let lastDeckZ = 2.35;

  const bargeFlag = mainBarge.userData.bargeFlag as THREE.Mesh | undefined;

  const update = (dt: number, elapsed: number) => {
    // 0. Subtle drifting current highlight ripples (water waves & neon reflection distortion run on GPU shader!)
    for (const rp of waterRipples) {
      rp.t -= rp.speed * dt;
      if (rp.t < 0.03) rp.t = 0.86;
      const rpt = getCanalOffset(rp.t, rp.lateral, 0.085);
      rp.mesh.position.copy(rpt.pos);
      rp.mesh.rotation.y = rpt.frame.angleY;
    }

    // 1. Natural buoyant heave, roll & pitch on moored barge & dinghy + flag flutter
    mainBarge.position.y = Math.sin(elapsed * 1.35) * 0.065;
    mainBarge.rotation.z = Math.sin(elapsed * 0.95) * 0.022;
    mainBarge.rotation.x = Math.cos(elapsed * 1.1) * 0.014;
    if (bargeFlag) {
      bargeFlag.rotation.y = 0.22 + Math.sin(elapsed * 3.1) * 0.16;
    }
    boat2.position.y = Math.sin(elapsed * 1.75 + 1.4) * 0.075;
    boat2.rotation.z = Math.sin(elapsed * 1.25 + 0.8) * 0.042;
    boat2.rotation.x = Math.cos(elapsed * 1.4 + 1.1) * 0.025;

    // 1b. Cruising canal boats gliding smoothly along the canal channel with pulsing wakes
    for (const cb of cruisingBoats) {
      const ds = cb.speed * dt;
      cb.t += (ds / canalLen) * cb.dir;
      if (cb.t > cb.tMax) cb.t = cb.tMin;
      if (cb.t < cb.tMin) cb.t = cb.tMax;
      const pt = getCanalOffset(cb.t, cb.lateral, Math.sin(elapsed * 2.1 + cb.phase) * 0.055);
      cb.group.position.copy(pt.pos);
      cb.group.rotation.set(
        Math.cos(elapsed * 1.8 + cb.phase) * 0.022,
        pt.frame.angleY + (cb.dir === 1 ? 0 : Math.PI),
        Math.sin(elapsed * 1.5 + cb.phase) * 0.035,
      );
      const wakePulse = 0.92 + Math.sin(elapsed * 4.2 + cb.phase) * 0.12;
      cb.wake.scale.set(wakePulse, 1, 0.95 + Math.cos(elapsed * 3.6 + cb.phase) * 0.08);
    }

    // 2. Barge deck figure gently strolls between hatch and bow lamp, pausing to watch the canal
    const raw = Math.sin(elapsed * 0.28);
    const eased = Math.tanh(raw * 2.0) / Math.tanh(2.0);
    const targetZ = 2.85 + eased * 0.85;
    const vz = (targetZ - lastDeckZ) / Math.max(dt, 0.001);
    const speed = Math.abs(vz);
    lastDeckZ = targetZ;
    deckPerson.position.z = targetZ;

    const walkBlend = THREE.MathUtils.clamp(speed / 0.45, 0, 1);
    if (walkBlend > 0.08) {
      const yaw = vz > 0 ? 0.1 : Math.PI - 0.1;
      deckPerson.rotation.y = THREE.MathUtils.lerp(deckPerson.rotation.y, yaw, Math.min(1, dt * 4));
      deckWalkPhase += speed * dt * 5.2;
    } else {
      deckPerson.rotation.y = THREE.MathUtils.lerp(deckPerson.rotation.y, Math.PI + 0.35, Math.min(1, dt * 3));
    }
    animatePedestrianRig(deckPerson, deckWalkPhase, walkBlend, elapsed, 2.1);
    animatePedestrianRig(leaningWorker, 0, 0, elapsed, 4.7);

    // 3. Quay pedestrians walking along both embankments
    for (const w of canalWalkers) {
      const ds = w.speed * dt;
      w.t += (ds / canalLen) * w.dir;
      if (w.t >= w.tMax) {
        w.t = w.tMax;
        w.dir = -1;
      } else if (w.t <= w.tMin) {
        w.t = w.tMin;
        w.dir = 1;
      }
      const pt = getCanalOffset(w.t, w.lateral, EMBANKMENT_Y);
      w.mesh.position.copy(pt.pos);
      w.mesh.rotation.y = pt.frame.angleY + (w.dir === 1 ? 0 : Math.PI);
      w.walkPhase += ds * 5.2;
      animatePedestrianRig(w.mesh, w.walkPhase, 1, elapsed, w.seed);
    }

    // 4. Cars driving smoothly across the distant arched canal bridge
    const spanHalf = CANAL_HALF_WIDTH + 4.8;
    for (const bc of bridgeCars) {
      const ds = bc.speed * dt;
      bc.x += ds * bc.dir;
      if (bc.x > spanHalf) bc.x = -spanHalf;
      if (bc.x < -spanHalf) bc.x = spanHalf;

      // Arched deck profile matching midDeck (+1.55) and side ramps
      const ax = Math.abs(bc.x);
      let deckY = EMBANKMENT_Y + 1.79;
      let pitch = 0;
      if (ax > 3.9) {
        const rampDist = Math.min(ax - 3.9, 5.2);
        deckY = EMBANKMENT_Y + 1.79 - rampDist * 0.285;
        pitch = (bc.x > 0 ? -0.26 : 0.26) * bc.dir;
      }
      bc.mesh.position.set(bc.x, deckY, bc.z);
      bc.mesh.rotation.set(0, bc.dir === 1 ? Math.PI / 2 : -Math.PI / 2, pitch);
      bc.spin += ds / 0.3;
      animateCarRig(bc.mesh, bc.spin, elapsed, bc.phase);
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
    nightBgHex: 0x131332,
    nightFogHex: 0x201a46,
    nightFogDensity: 0.012,
    bloomStrength: 0.3,
    bloomThreshold: 0.94,
  };
}
