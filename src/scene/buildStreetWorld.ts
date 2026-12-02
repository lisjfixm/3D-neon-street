import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import {
  CURB_HEIGHT,
  ROAD_WIDTH,
  SIDEWALK_WIDTH,
  STORY_HEIGHT,
  getStreetFrame,
  getStreetOffsetPoint,
  mainStreetCurve,
} from './streetCurve';
import { DynamicWireframeItem, WorldSceneBundle } from './types';
import {
  BuildingSpec,
  addContactShadow,
  animateCarRig,
  animatePedestrianRig,
  buildLayerEdgeWireframes,
  createBlockyBicycle,
  createBuildingBlock,
  createChamferedBoxGeometry,
  createCrateCluster,
  createLandmarkShop,
  createLamppost,
  createLowPolyCar,
  createScalePedestrian,
  createVendingMachine,
  tagMesh,
} from './geometryBuilders';
import {
  createCurbDrain,
  createHangingPowerCable,
  createHorizonMistBand,
  createServiceKioskBox,
  createTrafficCone,
} from './sceneOptimizer';

/**
 * Low-poly night market awning stall interior: stall mat, square wooden table & benches,
 * stacked cargo crates, and small bowls/bottles.
 */
function createMarketAwningInterior(mats: SceneMaterialLibrary, variant: number): THREE.Group {
  const group = new THREE.Group();

  // Woven stall mat laying flat beneath the awning
  const matMesh = tagMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(2.65, 0.03, 1.55),
      variant % 2 === 0 ? mats.burlapTan : mats.sofaPlum,
    ),
  );
  matMesh.position.set(0, 0.015, 0);
  matMesh.receiveShadow = true;
  group.add(matMesh);

  // Square wooden table (height 0.72m)
  const tableTop = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.92, 0.07, 0.92, 0.02), mats.woodBrown));
  tableTop.position.set(-0.35, 0.68, 0.05);
  tableTop.castShadow = true;
  group.add(tableTop);
  for (const [lx, lz] of [
    [-0.36, -0.36],
    [0.36, -0.36],
    [-0.36, 0.36],
    [0.36, 0.36],
  ]) {
    const leg = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.68, 0.055), mats.benchWood));
    leg.position.set(-0.35 + lx, 0.34, 0.05 + lz);
    group.add(leg);
  }

  // Two low wooden benches tucked beside the square table
  for (const bx of [-1.05, 0.35]) {
    const bTop = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.86), mats.woodBrown));
    bTop.position.set(bx, 0.42, 0.05);
    bTop.castShadow = true;
    const legA = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.4, 0.06), mats.benchWood));
    legA.position.set(bx, 0.2, -0.3);
    const legB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.4, 0.06), mats.benchWood));
    legB.position.set(bx, 0.2, 0.4);
    group.add(bTop, legA, legB);
  }

  // Rows of tiny ceramic bowls & colored bottle blocks on the table
  const bottleMats = [mats.neonCyan, mats.awningOchre, mats.neonMagenta, mats.containerTeal];
  for (let i = 0; i < 3; i++) {
    const bowl = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.05, 0.07, 6), mats.ceramicCream));
    bowl.position.set(-0.56 + i * 0.21, 0.78, -0.1);
    group.add(bowl);
  }
  for (let i = 0; i < 3; i++) {
    const bMat = bottleMats[(i + variant) % bottleMats.length];
    const bottle = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.19, 6), bMat), {
      isEmissive: bMat === mats.neonCyan || bMat === mats.neonMagenta,
    });
    bottle.position.set(-0.52 + i * 0.16, 0.84, 0.22);
    group.add(bottle);
  }

  // Stacked market cargo boxes beside the table inside the awning bay
  const box1 = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.58, 0.48, 0.56, 0.04), mats.crateDark));
  box1.position.set(0.95, 0.03, -0.18);
  box1.castShadow = true;
  const box2 = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.46, 0.38, 0.46, 0.04), mats.awningOchre));
  box2.position.set(0.92, 0.51, -0.15);
  box2.rotation.y = 0.22;
  group.add(box1, box2);

  return group;
}

/**
 * Low-poly roadside market pushcart with 2 faceted wheels, handles, cargo crates, and warm stall lamp.
 */
function createMarketPushcart(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const bed = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.1, 0.52, 1.75, 0.06), mats.woodBrown));
  bed.position.set(0, 0.42, 0);
  bed.castShadow = true;
  group.add(bed);

  // Two large faceted side wheels + rear stand legs
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.1, 8);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wx of [-0.6, 0.6]) {
    const wheel = tagMesh(new THREE.Mesh(wheelGeo, mats.tireDark));
    wheel.position.set(wx, 0.32, 0.12);
    const hub = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 6).rotateZ(Math.PI / 2), mats.ductMetal));
    hub.position.set(wx, 0.32, 0.12);
    const handle = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.72), mats.benchWood));
    handle.position.set(wx * 0.68, 0.72, -1.16);
    handle.rotation.x = 0.15;
    const leg = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.44, 0.07), mats.metalPole));
    leg.position.set(wx * 0.7, 0.22, -0.66);
    group.add(wheel, hub, handle, leg);
  }

  // Stacked market crates & small bottle color blocks inside cart bed
  const cargoA = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.56, 0.42, 0.62, 0.04), mats.crateMid));
  cargoA.position.set(-0.14, 0.94, 0.32);
  const cargoB = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.5, 0.36, 0.52, 0.04), mats.awningTeal));
  cargoB.position.set(0.18, 0.94, -0.32);
  cargoB.rotation.y = 0.16;
  const lampPost = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.85, 5), mats.metalPole));
  lampPost.position.set(0.45, 1.32, 0.72);
  const lampGlow = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mats.neonYellow), {
    isEmissive: true,
  });
  lampGlow.position.set(0.45, 1.72, 0.72);
  group.add(cargoA, cargoB, lampPost, lampGlow);

  addContactShadow(group, mats, 1.65, 2.35, 0.014);
  return group;
}

/**
 * Low-poly street recycling bin: slatted dark body, lid, teal accent band & drop slit.
 */
function createStreetBin(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const body = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.42, 0.6, 0.42, 0.04), mats.metalPole));
  body.position.y = 0;
  body.castShadow = true;
  const lid = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.47, 0.08, 0.47, 0.03), mats.wallDarkB));
  lid.position.y = 0.6;
  const accent = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.15, 0.06), mats.containerTeal),
    { isEmissive: true },
  );
  accent.position.set(0, 0.38, 0.22);
  const slit = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.05), mats.wallForeground));
  slit.position.set(0, 0.55, 0.22);
  group.add(body, lid, accent, slit);
  addContactShadow(group, mats, 0.62, 0.62, 0.012);
  return group;
}

/**
 * Warm bulb string catenary draping between two 3D world points.
 */
function createStreetBulbString(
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
  group.add(tagMesh(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.018, 4, false), mats.metalPole)));

  const bulbGeo = new THREE.OctahedronGeometry(0.085, 0);
  for (let i = 1; i <= bulbCount; i++) {
    const pt = curve.getPoint(i / (bulbCount + 1));
    const bulb = tagMesh(new THREE.Mesh(bulbGeo, i % 4 === 0 ? mats.neonOrange : mats.neonYellow), {
      isEmissive: true,
    });
    bulb.position.set(pt.x, pt.y - 0.07, pt.z);
    group.add(bulb);
  }
  return group;
}

/**
 * Generates a curved ribbon BufferGeometry along the main street spline.
 */
function buildCurvedStripGeometry(
  tStart: number,
  tEnd: number,
  segments: number,
  lateralLeft: number,
  lateralRight: number,
  yBottom: number,
  yTop: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const rings = segments + 1;
  const hasVolume = yTop > yBottom + 0.001;

  if (!hasVolume) {
    // Flat strip (pavement surface)
    for (let i = 0; i < rings; i++) {
      const u = i / segments;
      const t = THREE.MathUtils.lerp(tStart, tEnd, u);
      const frame = getStreetFrame(t);
      const pL = frame.position.clone().addScaledVector(frame.right, lateralLeft);
      const pR = frame.position.clone().addScaledVector(frame.right, lateralRight);
      positions.push(pL.x, yTop, pL.z, pR.x, yTop, pR.z);
      uvs.push(0, u * 16, 1, u * 16);
    }
    for (let i = 0; i < segments; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  } else {
    // Extruded curb/sidewalk box ribbon (top + inner side + outer side)
    // 4 vertices per cross-section: 0: left-bot, 1: left-top, 2: right-top, 3: right-bot
    for (let i = 0; i < rings; i++) {
      const u = i / segments;
      const t = THREE.MathUtils.lerp(tStart, tEnd, u);
      const frame = getStreetFrame(t);
      const pL = frame.position.clone().addScaledVector(frame.right, lateralLeft);
      const pR = frame.position.clone().addScaledVector(frame.right, lateralRight);

      positions.push(
        pL.x, yBottom, pL.z,
        pL.x, yTop, pL.z,
        pR.x, yTop, pR.z,
        pR.x, yBottom, pR.z,
      );
      uvs.push(0, u * 14, 0.25, u * 14, 0.75, u * 14, 1, u * 14);
    }
    for (let i = 0; i < segments; i++) {
      const base = i * 4;
      const next = (i + 1) * 4;
      // Left wall (0 -> 1)
      indices.push(base + 0, next + 0, base + 1, base + 1, next + 0, next + 1);
      // Top surface (1 -> 2)
      indices.push(base + 1, next + 1, base + 2, base + 2, next + 1, next + 2);
      // Right wall (2 -> 3)
      indices.push(base + 2, next + 2, base + 3, base + 3, next + 2, next + 3);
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
 * Creates a rounded-corner sidewalk slab using ExtrudeGeometry with quarter-circle chamfered corner.
 */
function createRoundedCornerSidewalk(
  sizeX: number,
  sizeZ: number,
  radius: number,
  height: number,
  mat: THREE.Material,
): THREE.Mesh {
  const shape = new THREE.Shape();
  const r = Math.min(radius, sizeX * 0.45, sizeZ * 0.45);
  shape.moveTo(0, 0);
  shape.lineTo(sizeX - r, 0);
  shape.absarc(sizeX - r, r, r, -Math.PI / 2, 0, false);
  shape.lineTo(sizeX, sizeZ);
  shape.lineTo(0, sizeZ);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 1,
    curveSegments: 5, // Clean low-poly faceted corner arc!
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  const mesh = tagMesh(new THREE.Mesh(geo, mat));
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Deep blue-to-purple gradient sky dome + crisp polygonal stars.
 */
function buildSkyAndStars(mats: SceneMaterialLibrary): {
  skyGroup: THREE.Group;
  starMesh: THREE.InstancedMesh;
} {
  const skyGroup = new THREE.Group();

  const skyGeo = new THREE.SphereGeometry(210, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x090d24) },
      midColor: { value: new THREE.Color(0x161942) },
      horizonColor: { value: new THREE.Color(0x271d4d) },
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
        vec3 col = mix(horizonColor, midColor, smoothstep(-0.02, 0.24, h));
        col = mix(col, topColor, smoothstep(0.22, 0.72, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  mats.allMaterials.push(skyMat);

  const skyDome = tagMesh(new THREE.Mesh(skyGeo, skyMat), { isSky: true });
  skyGroup.add(skyDome);

  // Simple crisp polygonal stars in the upper night sky
  const starCount = 56;
  const starGeo = new THREE.OctahedronGeometry(0.45, 0);
  const starMat = new THREE.MeshBasicMaterial({
    color: 0xdbe8ff,
    fog: false,
  });
  mats.allMaterials.push(starMat);

  const starMesh = new THREE.InstancedMesh(starGeo, starMat, starCount);
  starMesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < starCount; i++) {
    // Deterministic star placement concentrated in the sky hemisphere above the horizon
    const angle = ((i * 137.508) % 360) * (Math.PI / 180);
    const elev = 0.22 + ((i * 29) % 100) / 100 * 0.56;
    const dist = 165;
    const horiz = Math.cos(elev) * dist;
    dummy.position.set(
      Math.cos(angle) * horiz,
      Math.sin(elev) * dist,
      Math.sin(angle) * horiz - 20,
    );
    dummy.rotation.set(i * 0.7, i * 1.1, 0);
    const s = i % 5 === 0 ? 1.55 : i % 3 === 0 ? 1.05 : 0.7;
    dummy.scale.set(s, s * 1.35, s);
    dummy.updateMatrix();
    starMesh.setMatrixAt(i, dummy.matrix);

    if (i % 7 === 0) color.setHex(0xffc9ee);
    else if (i % 5 === 0) color.setHex(0xb3f6ff);
    else color.setHex(0xe2e8ff);
    starMesh.setColorAt(i, color);
  }
  starMesh.instanceMatrix.needsUpdate = true;
  if (starMesh.instanceColor) starMesh.instanceColor.needsUpdate = true;
  starMesh.computeBoundingSphere();
  tagMesh(starMesh as unknown as THREE.Mesh, { isSky: true });
  skyGroup.add(starMesh);

  return { skyGroup, starMesh };
}

/**
 * Builds the entire low-poly night street world organized into clean breakdown layers.
 */
export function buildStreetWorld(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'scene-street';

  const { skyGroup } = buildSkyAndStars(mats);
  const roadGroup = new THREE.Group();
  const landmarkGroup = new THREE.Group();
  const buildingsGroup = new THREE.Group();
  const propsGroup = new THREE.Group();
  const scaleGridGroup = new THREE.Group();
  const lightsGroup = new THREE.Group();
  const wireframeGroup = new THREE.Group();

  rootGroup.add(
    skyGroup,
    roadGroup,
    landmarkGroup,
    buildingsGroup,
    propsGroup,
    scaleGridGroup,
    lightsGroup,
    wireframeGroup,
  );

  // =========================================================================
  // 1. ROAD, CURBS, SIDEWALKS, ROUNDED CORNERS, CROSSWALKS, MANHOLES, REFLECTIONS
  // =========================================================================

  // Extended dark ground base plane below everything so horizon never exposes void
  const groundBase = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(340, 340), mats.wallForeground));
  groundBase.rotation.x = -Math.PI / 2;
  groundBase.position.set(0, -0.06, -40);
  groundBase.receiveShadow = true;
  roadGroup.add(groundBase);

  const halfRoad = ROAD_WIDTH * 0.5; // 4.5m

  // Gently curving damp dark pavement
  const roadMesh = tagMesh(
    new THREE.Mesh(
      buildCurvedStripGeometry(0, 1, 72, -halfRoad, halfRoad, 0, 0),
      mats.pavement,
    ),
  );
  roadMesh.receiveShadow = true;
  roadGroup.add(roadMesh);

  // Side street / alley branching off to the left at t ≈ 0.215 (foreground-midground intersection)
  const sideAlleyFrame = getStreetFrame(0.215);
  const sideRoad = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(18, 5.6), mats.pavement));
  sideRoad.rotation.x = -Math.PI / 2;
  sideRoad.rotation.z = -sideAlleyFrame.angleY;
  const sideRoadPos = sideAlleyFrame.position
    .clone()
    .addScaledVector(sideAlleyFrame.right, -(halfRoad + 8.6));
  sideRoad.position.set(sideRoadPos.x, 0.004, sideRoadPos.z);
  sideRoad.receiveShadow = true;
  roadGroup.add(sideRoad);

  // Left curbs & sidewalks (split cleanly at the side-street intersection for rounded corners!)
  const leftSegments: [number, number][] = [
    [0.0, 0.178],
    [0.252, 1.0],
  ];
  for (const [t0, t1] of leftSegments) {
    const segs = Math.max(8, Math.round((t1 - t0) * 60));
    const curbL = tagMesh(
      new THREE.Mesh(
        buildCurvedStripGeometry(t0, t1, segs, -(halfRoad + 0.34), -halfRoad, 0, CURB_HEIGHT),
        mats.curb,
      ),
    );
    curbL.receiveShadow = true;
    const walkL = tagMesh(
      new THREE.Mesh(
        buildCurvedStripGeometry(
          t0,
          t1,
          segs,
          -(halfRoad + 0.34 + SIDEWALK_WIDTH),
          -(halfRoad + 0.34),
          0,
          CURB_HEIGHT - 0.015,
        ),
        t0 < 0.18 ? mats.sidewalkDark : mats.sidewalk,
      ),
    );
    walkL.receiveShadow = true;
    roadGroup.add(curbL, walkL);
  }

  // Right curb & sidewalk (continuous along the landmark shop side, with wide plaza bay near landmark)
  const curbR = tagMesh(
    new THREE.Mesh(
      buildCurvedStripGeometry(0, 1, 72, halfRoad, halfRoad + 0.34, 0, CURB_HEIGHT),
      mats.curb,
    ),
  );
  curbR.receiveShadow = true;
  const walkR = tagMesh(
    new THREE.Mesh(
      buildCurvedStripGeometry(
        0,
        1,
        72,
        halfRoad + 0.34,
        halfRoad + 0.34 + SIDEWALK_WIDTH + 0.4,
        0,
        CURB_HEIGHT - 0.015,
      ),
      mats.sidewalk,
    ),
  );
  walkR.receiveShadow = true;
  roadGroup.add(curbR, walkR);

  // Rounded corner sidewalk blocks framing the side-alley intersection on the left
  const cornerNear = createRoundedCornerSidewalk(3.4, 3.6, 1.25, CURB_HEIGHT, mats.curb);
  const cNearPt = getStreetOffsetPoint(0.175, -(halfRoad + 3.45), 0);
  cornerNear.position.set(cNearPt.position.x, 0, cNearPt.position.z);
  cornerNear.rotation.y = cNearPt.frame.angleY;
  roadGroup.add(cornerNear);

  const cornerFar = createRoundedCornerSidewalk(3.4, 3.6, 1.25, CURB_HEIGHT, mats.curb);
  const cFarPt = getStreetOffsetPoint(0.256, -(halfRoad + 3.45), 0);
  cornerFar.position.set(cFarPt.position.x, 0, cFarPt.position.z);
  cornerFar.rotation.y = cFarPt.frame.angleY + Math.PI / 2;
  roadGroup.add(cornerFar);

  // Subtle sidewalk paving joint lines (clean low-poly block readability)
  const jointGeo = new THREE.BoxGeometry(SIDEWALK_WIDTH - 0.1, 0.02, 0.06);
  for (let i = 1; i < 32; i++) {
    const t = i / 36;
    if (t > 0.17 && t < 0.26) continue;
    const fL = getStreetOffsetPoint(t, -(halfRoad + 0.34 + SIDEWALK_WIDTH * 0.5), CURB_HEIGHT);
    const jL = tagMesh(new THREE.Mesh(jointGeo, mats.sidewalkDark));
    jL.position.copy(fL.position);
    jL.rotation.y = fL.frame.angleY;
    roadGroup.add(jL);

    const fR = getStreetOffsetPoint(t, halfRoad + 0.34 + SIDEWALK_WIDTH * 0.5, CURB_HEIGHT);
    const jR = tagMesh(new THREE.Mesh(jointGeo, mats.sidewalkDark));
    jR.position.copy(fR.position);
    jR.rotation.y = fR.frame.angleY;
    roadGroup.add(jR);
  }

  // Simplified crosswalk stripes across main street (near foreground-midground t = 0.20)
  const addCrosswalk = (t: number, stripeCount: number) => {
    const frame = getStreetFrame(t);
    const stripeW = 0.55;
    const stripeLen = 2.6;
    const span = ROAD_WIDTH - 1.5;
    for (let i = 0; i < stripeCount; i++) {
      const lateral = -span * 0.5 + (i / (stripeCount - 1)) * span;
      const pos = frame.position.clone().addScaledVector(frame.right, lateral);
      const stripe = tagMesh(
        new THREE.Mesh(new THREE.BoxGeometry(stripeW, 0.02, stripeLen), mats.crosswalk),
      );
      stripe.position.set(pos.x, 0.012, pos.z);
      stripe.rotation.y = frame.angleY;
      roadGroup.add(stripe);
    }
  };
  addCrosswalk(0.185, 6);
  addCrosswalk(0.425, 6);

  // Side-alley crosswalk stripes
  for (let i = 0; i < 4; i++) {
    const offsetZ = -1.6 + i * 1.05;
    const pos = sideAlleyFrame.position
      .clone()
      .addScaledVector(sideAlleyFrame.right, -(halfRoad + 1.35))
      .addScaledVector(sideAlleyFrame.tangent, offsetZ);
    const s = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.02, 0.45), mats.crosswalk));
    s.position.set(pos.x, 0.014, pos.z);
    s.rotation.y = sideAlleyFrame.angleY;
    roadGroup.add(s);
  }

  // Faceted Manhole Discs along the damp road
  const manholeTs = [0.11, 0.27, 0.37, 0.52];
  for (let i = 0; i < manholeTs.length; i++) {
    const lateral = i % 2 === 0 ? -1.0 : 1.15;
    const pt = getStreetOffsetPoint(manholeTs[i], lateral, 0.014);
    const disc = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.03, 10), mats.manhole));
    disc.position.copy(pt.position);
    const innerRing = tagMesh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 8), mats.metalPole),
    );
    innerRing.position.set(pt.position.x, 0.016, pt.position.z);
    roadGroup.add(disc, innerRing);
  }

  // =========================================================================
  // 2. CENTER-RIGHT TWO-STORY LANDMARK SHOP (BRIGHTEST FOCAL POINT)
  // =========================================================================
  const landmarkT = 0.275; // Placed right in the center-right midground focal pocket!
  const landmarkPt = getStreetOffsetPoint(landmarkT, halfRoad + SIDEWALK_WIDTH + 3.25, CURB_HEIGHT);
  const landmarkShop = createLandmarkShop(mats);
  landmarkShop.position.copy(landmarkPt.position);
  // Face local +Z toward -frame.right (directly toward the street centerline!)
  const landmarkFaceDir = landmarkPt.frame.right.clone().negate();
  landmarkShop.rotation.y = Math.atan2(landmarkFaceDir.x, landmarkFaceDir.z);
  landmarkGroup.add(landmarkShop);

  // =========================================================================
  // 3. SIMPLIFIED VERTICAL NEON REFLECTION BANDS ON DAMP PAVEMENT
  // =========================================================================
  const addReflectionStreak = (
    t: number,
    lateral: number,
    width: number,
    length: number,
    mat: THREE.MeshBasicMaterial,
  ) => {
    const pt = getStreetOffsetPoint(t, lateral, 0.02);
    const geo = new THREE.PlaneGeometry(width, length);
    geo.rotateX(-Math.PI / 2);
    const streak = tagMesh(new THREE.Mesh(geo, mat), { isReflection: true });
    streak.position.copy(pt.position);
    // Align streak roughly along camera-viewing/street axis so it mirrors vertically on damp asphalt
    streak.rotation.y = pt.frame.angleY + 0.06;
    streak.renderOrder = 2;
    roadGroup.add(streak);
  };

  // Hero Landmark Shop magenta + cyan + warm snack kiosk reflections on the damp road
  addReflectionStreak(0.262, 2.2, 3.2, 8.8, mats.reflMagenta);
  addReflectionStreak(0.278, 3.4, 1.35, 7.6, mats.reflCyan);
  addReflectionStreak(0.245, 3.1, 1.85, 6.2, mats.reflWarm);
  addReflectionStreak(0.295, 1.2, 1.6, 6.8, mats.reflMagenta);

  // Secondary cyan, purple, magenta, and warm lamppost reflection streaks along the curving road
  addReflectionStreak(0.155, -2.6, 1.5, 6.4, mats.reflCyan);
  addReflectionStreak(0.195, 2.6, 1.3, 5.2, mats.reflWarm);
  addReflectionStreak(0.325, -2.2, 1.9, 7.4, mats.reflPurple);
  addReflectionStreak(0.365, 2.3, 1.6, 6.6, mats.reflCyan);
  addReflectionStreak(0.415, -1.8, 1.8, 7.0, mats.reflMagenta);
  addReflectionStreak(0.465, 1.9, 1.5, 6.2, mats.reflPurple);
  addReflectionStreak(0.54, -1.2, 1.9, 7.5, mats.reflCyan);
  addReflectionStreak(0.61, 1.4, 2.0, 8.2, mats.reflMagenta);

  // Explicit dark faceted roadside puddles reflecting vivid magenta and cyan neon light!
  const addStreetPuddle = (
    t: number,
    lateral: number,
    rx: number,
    rz: number,
    primaryRefl: THREE.MeshBasicMaterial,
    secondaryRefl: THREE.MeshBasicMaterial,
  ) => {
    const pt = getStreetOffsetPoint(t, lateral, 0.018);
    const shape = new THREE.Shape();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const j = 0.84 + ((i * 17) % 5) * 0.06;
      const px = Math.cos(a) * rx * j;
      const pz = Math.sin(a) * rz * j;
      if (i === 0) shape.moveTo(px, pz);
      else shape.lineTo(px, pz);
    }
    shape.closePath();
    const pGeo = new THREE.ShapeGeometry(shape);
    pGeo.rotateX(-Math.PI / 2);
    const puddle = tagMesh(new THREE.Mesh(pGeo, mats.puddleSurface), { isReflection: true });
    puddle.position.copy(pt.position);
    puddle.rotation.y = pt.frame.angleY + 0.2;

    const r1 = tagMesh(
      new THREE.Mesh(new THREE.PlaneGeometry(rx * 1.15, rz * 1.5, 4, 8).rotateX(-Math.PI / 2), primaryRefl),
      { isReflection: true },
    );
    r1.position.set(pt.position.x, 0.025, pt.position.z);
    r1.rotation.y = pt.frame.angleY + 0.08;
    r1.renderOrder = 2;

    const r2 = tagMesh(
      new THREE.Mesh(new THREE.PlaneGeometry(rx * 0.72, rz * 1.05, 4, 6).rotateX(-Math.PI / 2), secondaryRefl),
      { isReflection: true },
    );
    r2.position.set(pt.position.x + 0.22, 0.027, pt.position.z - 0.14);
    r2.rotation.y = pt.frame.angleY + 0.08;
    r2.renderOrder = 2;
    roadGroup.add(puddle, r1, r2);
  };
  addStreetPuddle(0.165, 2.8, 1.35, 1.9, mats.reflMagenta, mats.reflCyan);
  addStreetPuddle(0.225, -2.9, 1.45, 2.1, mats.reflCyan, mats.reflMagenta);
  addStreetPuddle(0.315, 2.5, 1.5, 2.2, mats.reflMagenta, mats.reflCyan);
  addStreetPuddle(0.385, -2.4, 1.3, 1.85, mats.reflCyan, mats.reflMagenta);

  // Thin atmospheric night mist planes carrying soft magenta & cyan neon glow down the market street
  const mistSpots: Array<{ t: number; lateral: number; y: number; w: number; h: number; mat: THREE.MeshBasicMaterial }> = [
    { t: 0.26, lateral: 1.4, y: 2.3, w: 12, h: 5.5, mat: mats.mistMagenta },
    { t: 0.34, lateral: -1.8, y: 2.6, w: 13, h: 6.0, mat: mats.mistCyan },
    { t: 0.45, lateral: 0.6, y: 3.1, w: 16, h: 7.2, mat: mats.mistMagenta },
    { t: 0.56, lateral: -0.8, y: 3.6, w: 18, h: 8.2, mat: mats.mistCyan },
  ];
  for (const ms of mistSpots) {
    const pt = getStreetOffsetPoint(ms.t, ms.lateral, ms.y);
    const mist = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(ms.w, ms.h), ms.mat), {
      isOverlay: true,
    });
    mist.position.copy(pt.position);
    mist.rotation.y = pt.frame.angleY;
    mist.renderOrder = 4;
    roadGroup.add(mist);
  }

  // =========================================================================
  // 4. MIXED-HEIGHT 3–5 STORY RESIDENTIAL & SHOP BLOCKS + DISTANT SKYLINE
  // =========================================================================
  const placeBuilding = (
    t: number,
    side: 'left' | 'right',
    setbackExtra: number,
    spec: BuildingSpec,
  ) => {
    const lateral =
      side === 'right'
        ? halfRoad + SIDEWALK_WIDTH + spec.depth * 0.5 + 0.35 + setbackExtra
        : -(halfRoad + SIDEWALK_WIDTH + spec.depth * 0.5 + 0.35 + setbackExtra);
    const pt = getStreetOffsetPoint(t, lateral, spec.isDistant ? 0 : CURB_HEIGHT);
    const bldg = createBuildingBlock(spec, mats);
    bldg.position.copy(pt.position);
    const faceDir = side === 'right' ? pt.frame.right.clone().negate() : pt.frame.right.clone();
    bldg.rotation.y = Math.atan2(faceDir.x, faceDir.z);
    buildingsGroup.add(bldg);
  };

  // --- LEFT SIDE OF STREET (Foreground-left darker contrast -> Midground 3-5 stories -> Far) ---
  // Foreground-left darker block framing the lower-left entry
  placeBuilding(0.125, 'left', 0.1, {
    width: 7.4,
    depth: 6.8,
    stories: 4,
    roofType: 'flat',
    wallMatKey: 'wallForeground',
    awningMatKey: 'awningTeal',
    shopfrontGlow: 'none',
    neonSign: {
      style: 'diamondBadge',
      primary: 'neonCyan',
      edge: 'neonPurple',
      side: 'right',
      floor: 2,
    },
    seed: 101,
  });

  // Midground-left past the side alley (3-story gable-roof shop/residence)
  placeBuilding(0.295, 'left', 0.15, {
    width: 6.8,
    depth: 6.2,
    stories: 3,
    roofType: 'gable',
    wallMatKey: 'wallDarkA',
    awningMatKey: 'awningViolet',
    shopfrontGlow: 'cyan',
    neonSign: {
      style: 'verticalBars',
      primary: 'neonPurple',
      edge: 'neonCyan',
      side: 'right',
      floor: 2,
    },
    seed: 204,
  });

  // Midground-left taller 5-story residential block
  placeBuilding(0.375, 'left', 0.3, {
    width: 7.8,
    depth: 7.0,
    stories: 5,
    roofType: 'stepped',
    wallMatKey: 'wallDarkB',
    awningMatKey: 'awningOchre',
    shopfrontGlow: 'warm',
    hasAntenna: true,
    neonSign: {
      style: 'ringBlock',
      primary: 'neonOrange',
      edge: 'neonYellow',
      side: 'left',
      floor: 2,
    },
    seed: 309,
  });

  // Far-mid left 4-story gable block
  placeBuilding(0.46, 'left', 0.2, {
    width: 7.6,
    depth: 6.8,
    stories: 4,
    roofType: 'gable',
    wallMatKey: 'wallDarkC',
    awningMatKey: 'awningMagenta',
    shopfrontGlow: 'none',
    neonSign: {
      style: 'steppedFrame',
      primary: 'neonMagenta',
      edge: 'neonCyan',
      side: 'right',
      floor: 2,
    },
    seed: 412,
  });

  // Further down the curve on left (5-story & 4-story)
  placeBuilding(0.555, 'left', 0.3, {
    width: 8.4,
    depth: 7.4,
    stories: 5,
    roofType: 'flat',
    wallMatKey: 'wallDarkA',
    shopfrontGlow: 'cyan',
    hasAntenna: true,
    seed: 518,
  });

  placeBuilding(0.66, 'left', 0.5, {
    width: 9.0,
    depth: 8.0,
    stories: 4,
    roofType: 'stepped',
    wallMatKey: 'wallDarkC',
    seed: 622,
  });

  // --- RIGHT SIDE OF STREET (Flanking the 2-Story Landmark Shop with clear height contrast!) ---
  // Foreground-right dark low-contrast framing edge (kept slightly set back so hero view stays open)
  placeBuilding(0.155, 'right', 0.6, {
    width: 6.6,
    depth: 6.4,
    stories: 3,
    roofType: 'flat',
    wallMatKey: 'wallForeground',
    awningMatKey: 'awningOchre',
    shopfrontGlow: 'none',
    seed: 702,
  });

  // Right neighbor just past the 2-story landmark shop (4-story stepped block -> gives landmark 2F strong height silhouette!)
  placeBuilding(0.365, 'right', 0.25, {
    width: 7.4,
    depth: 6.8,
    stories: 4,
    roofType: 'stepped',
    wallMatKey: 'wallDarkB',
    awningMatKey: 'awningTeal',
    shopfrontGlow: 'cyan',
    neonSign: {
      style: 'steppedFrame',
      primary: 'neonCyan',
      edge: 'neonMagenta',
      side: 'left',
      floor: 2,
    },
    hasAntenna: true,
    seed: 805,
  });

  // Mid-far right 5-story residential block
  placeBuilding(0.455, 'right', 0.15, {
    width: 7.8,
    depth: 7.2,
    stories: 5,
    roofType: 'flat',
    wallMatKey: 'wallDarkA',
    awningMatKey: 'awningViolet',
    shopfrontGlow: 'warm',
    neonSign: {
      style: 'verticalBars',
      primary: 'neonPurple',
      edge: 'neonCyan',
      side: 'left',
      floor: 3,
    },
    seed: 911,
  });

  // Far right 3-story gable shop
  placeBuilding(0.55, 'right', 0.2, {
    width: 7.6,
    depth: 6.8,
    stories: 3,
    roofType: 'gable',
    wallMatKey: 'wallDarkC',
    shopfrontGlow: 'none',
    seed: 1015,
  });

  // Far right 5-story tower block
  placeBuilding(0.655, 'right', 0.4, {
    width: 8.8,
    depth: 7.8,
    stories: 5,
    roofType: 'stepped',
    wallMatKey: 'wallDarkB',
    hasAntenna: true,
    seed: 1120,
  });

  // Second-row background infill blocks behind the main street rows (prevents empty gaps!)
  const infillSpecs: Array<{ x: number; z: number; rotY: number; spec: BuildingSpec }> = [
    {
      x: 20.5,
      z: -6.5,
      rotY: -0.25,
      spec: {
        width: 9.0,
        depth: 8.0,
        stories: 5,
        roofType: 'stepped',
        wallMatKey: 'wallDarkC',
        hasAntenna: true,
        seed: 1201,
        isDistant: true,
      },
    },
    {
      x: 22.0,
      z: -22.0,
      rotY: -0.1,
      spec: {
        width: 10.0,
        depth: 8.5,
        stories: 6,
        roofType: 'flat',
        wallMatKey: 'wallDistant',
        hasAntenna: true,
        seed: 1202,
        isDistant: true,
      },
    },
    {
      x: -18.5,
      z: -8.0,
      rotY: 0.3,
      spec: {
        width: 9.2,
        depth: 8.0,
        stories: 5,
        roofType: 'gable',
        wallMatKey: 'wallDarkC',
        seed: 1203,
        isDistant: true,
      },
    },
    {
      x: -17.5,
      z: -26.0,
      rotY: 0.15,
      spec: {
        width: 10.5,
        depth: 9.0,
        stories: 6,
        roofType: 'stepped',
        wallMatKey: 'wallDistant',
        hasAntenna: true,
        seed: 1204,
        isDistant: true,
      },
    },
  ];
  for (const item of infillSpecs) {
    const b = createBuildingBlock(item.spec, mats);
    b.position.set(item.x, 0, item.z);
    b.rotation.y = item.rotY;
    buildingsGroup.add(b);
  }

  // --- DISTANT CITY SILHOUETTE TOWERS & ANTENNAS (In thin purple-blue haze) ---
  const distantTowers: Array<{ x: number; z: number; w: number; d: number; stories: number; seed: number; antenna?: boolean }> = [
    { x: -34, z: -56, w: 12, d: 10, stories: 7, seed: 2001, antenna: true },
    { x: -19, z: -64, w: 11, d: 11, stories: 9, seed: 2002, antenna: true },
    { x: -6, z: -72, w: 13, d: 11, stories: 8, seed: 2003, antenna: false },
    { x: 9, z: -66, w: 12, d: 10, stories: 10, seed: 2004, antenna: true },
    { x: 24, z: -60, w: 14, d: 11, stories: 8, seed: 2005, antenna: true },
    { x: 38, z: -54, w: 12, d: 10, stories: 7, seed: 2006, antenna: false },
    { x: -28, z: -86, w: 15, d: 13, stories: 11, seed: 2007, antenna: true },
    { x: -10, z: -94, w: 16, d: 14, stories: 13, seed: 2008, antenna: true },
    { x: 14, z: -88, w: 15, d: 13, stories: 12, seed: 2009, antenna: true },
    { x: 32, z: -82, w: 14, d: 12, stories: 9, seed: 2010, antenna: false },
  ];

  for (const t of distantTowers) {
    const tower = createBuildingBlock(
      {
        width: t.w,
        depth: t.d,
        stories: t.stories,
        roofType: t.stories % 2 === 0 ? 'stepped' : 'flat',
        wallMatKey: 'wallDistant',
        seed: t.seed,
        isDistant: true,
        hasAntenna: t.antenna ?? false,
      },
      mats,
    );
    tower.position.set(t.x, 0, t.z);
    buildingsGroup.add(tower);
  }

  // =========================================================================
  // 5. STREET FURNITURE, VEHICLES & SCALE PEDESTRIANS (PROPS LAYER)
  // =========================================================================

  // Slim Lampposts along both sides of the curving road (with warm-yellow fill lights)
  const lamppostPlacements: Array<{ t: number; side: 'left' | 'right'; addLight: boolean }> = [
    { t: 0.145, side: 'left', addLight: true },
    { t: 0.205, side: 'right', addLight: true },
    { t: 0.335, side: 'left', addLight: true },
    { t: 0.395, side: 'right', addLight: true },
    { t: 0.51, side: 'left', addLight: false },
    { t: 0.58, side: 'right', addLight: false },
  ];

  for (const lp of lamppostPlacements) {
    const lateral = lp.side === 'right' ? halfRoad + 0.58 : -(halfRoad + 0.58);
    const pt = getStreetOffsetPoint(lp.t, lateral, CURB_HEIGHT);
    const lamp = createLamppost(mats);
    lamp.position.copy(pt.position);
    const faceDir = lp.side === 'right' ? pt.frame.right.clone().negate() : pt.frame.right.clone();
    lamp.rotation.y = Math.atan2(faceDir.x, faceDir.z);
    propsGroup.add(lamp);

    if (lp.addLight) {
      const lightPos = pt.position.clone().addScaledVector(faceDir, 1.25);
      lightPos.y = CURB_HEIGHT + 5.1;
      const warmLampLight = new THREE.PointLight(0xffcb57, 8, 13, 1.75);
      warmLampLight.position.copy(lightPos);
      lightsGroup.add(warmLampLight);
    }
  }

  // Glowing Vending Machines tucked cleanly against shop facades
  const vendingSpecs: Array<{
    t: number;
    side: 'left' | 'right';
    variant: 'cyan' | 'orange' | 'magenta';
  }> = [
    { t: 0.322, side: 'right', variant: 'cyan' },
    { t: 0.268, side: 'left', variant: 'orange' },
    { t: 0.425, side: 'right', variant: 'magenta' },
  ];
  for (const vm of vendingSpecs) {
    const lateral =
      vm.side === 'right'
        ? halfRoad + SIDEWALK_WIDTH - 0.15
        : -(halfRoad + SIDEWALK_WIDTH - 0.15);
    const pt = getStreetOffsetPoint(vm.t, lateral, CURB_HEIGHT);
    const machine = createVendingMachine(mats, vm.variant);
    machine.position.copy(pt.position);
    const faceDir = vm.side === 'right' ? pt.frame.right.clone().negate() : pt.frame.right.clone();
    machine.rotation.y = Math.atan2(faceDir.x, faceDir.z);
    propsGroup.add(machine);
  }

  // Crate silhouettes near alleys & shop corners
  const crateSpots: Array<{ t: number; lateral: number; variant: number }> = [
    { t: 0.172, lateral: -(halfRoad + 2.45), variant: 0 },
    { t: 0.232, lateral: halfRoad + 2.65, variant: 1 },
    { t: 0.348, lateral: -(halfRoad + 2.55), variant: 0 },
    { t: 0.405, lateral: halfRoad + 2.55, variant: 1 },
  ];
  for (const cs of crateSpots) {
    const pt = getStreetOffsetPoint(cs.t, cs.lateral, CURB_HEIGHT);
    const crates = createCrateCluster(mats, cs.variant);
    crates.position.copy(pt.position);
    crates.rotation.y = pt.frame.angleY + cs.variant * 0.4;
    propsGroup.add(crates);
  }

  // Night Market Awning Interiors: square wooden tables & benches, stacked cargo & stall mats under shop awnings!
  const awningStalls: Array<{ t: number; side: 'left' | 'right'; variant: number }> = [
    { t: 0.295, side: 'left', variant: 0 },
    { t: 0.372, side: 'left', variant: 1 },
    { t: 0.362, side: 'right', variant: 2 },
    { t: 0.155, side: 'right', variant: 3 },
  ];
  for (const st of awningStalls) {
    const lateral =
      st.side === 'right'
        ? halfRoad + SIDEWALK_WIDTH - 0.18
        : -(halfRoad + SIDEWALK_WIDTH - 0.18);
    const pt = getStreetOffsetPoint(st.t, lateral, CURB_HEIGHT);
    const interior = createMarketAwningInterior(mats, st.variant);
    interior.position.copy(pt.position);
    const faceDir = st.side === 'right' ? pt.frame.right.clone().negate() : pt.frame.right.clone();
    interior.rotation.y = Math.atan2(faceDir.x, faceDir.z);
    propsGroup.add(interior);
  }

  // Small hanging flags & string ornaments beneath the side shop signs along the market street
  const hangingFlagMats = [mats.awningMagenta, mats.awningTeal, mats.awningOchre, mats.awningViolet];
  const buntingFlags: Array<{ mesh: THREE.Mesh; seed: number }> = [];
  for (const [ft, side] of [
    [0.125, 'left'] as const,
    [0.295, 'left'] as const,
    [0.365, 'right'] as const,
    [0.455, 'right'] as const,
  ]) {
    const lat = side === 'right' ? halfRoad + SIDEWALK_WIDTH - 0.45 : -(halfRoad + SIDEWALK_WIDTH - 0.45);
    const pt = getStreetOffsetPoint(ft, lat, CURB_HEIGHT + 3.05);
    const bunting = new THREE.Group();
    bunting.position.copy(pt.position);
    bunting.userData.isDynamic = true; // Pennants sway with the night breeze; keep local wireframe in sync
    const faceDir = side === 'right' ? pt.frame.right.clone().negate() : pt.frame.right.clone();
    bunting.rotation.y = Math.atan2(faceDir.x, faceDir.z);
    for (let i = 0; i < 6; i++) {
      const fx = -1.6 + i * 0.64;
      const pennant = tagMesh(
        new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 3), hangingFlagMats[i % hangingFlagMats.length]),
      );
      pennant.rotation.x = Math.PI;
      pennant.position.set(fx, -0.18, 0.25);
      bunting.add(pennant);
      buntingFlags.push({ mesh: pennant, seed: ft * 10 + i * 0.7 });
    }
    propsGroup.add(bunting);
  }

  // Blocky roadside market pushcart parked beside the curb near the landmark entrance
  const cartPt = getStreetOffsetPoint(0.225, halfRoad + 1.15, CURB_HEIGHT);
  const pushcart = createMarketPushcart(mats);
  pushcart.position.copy(cartPt.position);
  pushcart.rotation.y = cartPt.frame.angleY + 0.12;
  propsGroup.add(pushcart);

  // Wall-leaning low-poly blocky bicycle resting against the left shopfront wall by the roadside
  const bikePt = getStreetOffsetPoint(0.275, -(halfRoad + SIDEWALK_WIDTH - 0.15), CURB_HEIGHT);
  const marketBike = createBlockyBicycle(mats);
  marketBike.position.copy(bikePt.position);
  marketBike.rotation.y = bikePt.frame.angleY + Math.PI / 2 - 0.08;
  marketBike.rotation.x = -0.18; // Leaning against the shop wall
  propsGroup.add(marketBike);

  // Warm bulb strings draping from the landmark awning corners to adjacent shop awnings & lampposts!
  const awningCornerNear = getStreetOffsetPoint(0.246, halfRoad + 2.25, CURB_HEIGHT + 2.85).position;
  const awningCornerFar = getStreetOffsetPoint(0.304, halfRoad + 2.25, CURB_HEIGHT + 2.85).position;
  const lampNearRight = getStreetOffsetPoint(0.205, halfRoad + 0.62, CURB_HEIGHT + 4.3).position;
  const leftAwningMid = getStreetOffsetPoint(0.295, -(halfRoad + 2.15), CURB_HEIGHT + 2.95).position;
  const rightNextAwning = getStreetOffsetPoint(0.355, halfRoad + 2.25, CURB_HEIGHT + 2.9).position;
  propsGroup.add(
    createStreetBulbString(awningCornerNear, lampNearRight, 0.42, 7, mats),
    createStreetBulbString(awningCornerNear, leftAwningMid, 0.62, 10, mats),
    createStreetBulbString(awningCornerFar, rightNextAwning, 0.36, 7, mats),
  );

  // --- Overhead sagging utility cables spanning the road between opposite shopfronts ---
  for (const [ct, sag] of [
    [0.30, 0.95],
    [0.44, 1.05],
  ] as const) {
    const ptL = getStreetOffsetPoint(ct, -(halfRoad + SIDEWALK_WIDTH * 0.55), 6.3);
    const ptR = getStreetOffsetPoint(ct, halfRoad + SIDEWALK_WIDTH * 0.55, 6.0);
    buildingsGroup.add(
      createHangingPowerCable(
        [ptL.position.x, 6.3, ptL.position.z],
        [ptR.position.x, 6.0, ptR.position.z],
        sag,
        mats,
      ),
    );
  }

  // --- Flush curb storm drains tucked along the damp gutters ---
  for (const [dt, dlateral] of [
    [0.3, -(halfRoad + 0.3)],
    [0.48, halfRoad + 0.3],
  ] as const) {
    const pt = getStreetOffsetPoint(dt, dlateral, 0.012);
    const drain = createCurbDrain(mats);
    drain.position.copy(pt.position);
    drain.rotation.y = pt.frame.angleY;
    propsGroup.add(drain);
  }

  // --- Safety traffic cones marking the crosswalk edges & pushcart bay ---
  for (const [coneT, coneLateral] of [
    [0.185, halfRoad + 0.55],
    [0.185, -(halfRoad + 0.55)],
    [0.26, halfRoad + 0.7],
  ] as const) {
    const pt = getStreetOffsetPoint(coneT, coneLateral, 0);
    const cone = createTrafficCone(mats);
    cone.position.copy(pt.position);
    cone.rotation.y = pt.frame.angleY;
    propsGroup.add(cone);
  }

  // --- Wall-side utility / air-water stand & recycling bin grounded against shop facades ---
  const kioskPt = getStreetOffsetPoint(0.33, -(halfRoad + SIDEWALK_WIDTH - 0.25), CURB_HEIGHT);
  const serviceKiosk = createServiceKioskBox(mats);
  serviceKiosk.position.copy(kioskPt.position);
  const kioskFaceDir = kioskPt.frame.right.clone();
  serviceKiosk.rotation.y = Math.atan2(kioskFaceDir.x, kioskFaceDir.z);
  propsGroup.add(serviceKiosk);

  const binPt = getStreetOffsetPoint(0.4, halfRoad + SIDEWALK_WIDTH - 0.55, CURB_HEIGHT);
  const streetBin = createStreetBin(mats);
  streetBin.position.copy(binPt.position);
  const binFaceDir = binPt.frame.right.clone().negate();
  streetBin.rotation.y = Math.atan2(binFaceDir.x, binFaceDir.z);
  propsGroup.add(streetBin);

  // --- Distant blinking aviation-style beacons perched on far skyline towers ---
  const streetBeacons: Array<{ mesh: THREE.Mesh; speed: number; phase: number }> = [];
  // Heights sit just above the matching distant tower roofs (stories 9 flat ≈ 32.6m, stories 10 stepped ≈ 38.8m)
  const beaconSpecs: Array<{ x: number; y: number; z: number; mat: THREE.MeshStandardMaterial; speed: number; phase: number }> = [
    { x: -19, y: 33.3, z: -64, mat: mats.neonMagenta, speed: 1.3, phase: 0.2 },
    { x: 9, y: 39.5, z: -66, mat: mats.neonCyan, speed: 1.05, phase: 2.4 },
  ];
  for (const b of beaconSpecs) {
    const beacon = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), b.mat), {
      isEmissive: true,
    });
    beacon.position.set(b.x, b.y, b.z);
    beacon.userData.isDynamic = true;
    buildingsGroup.add(beacon);
    streetBeacons.push({ mesh: beacon, speed: b.speed, phase: b.phase });
  }

  // --- Thin extra cyan haze band softening the far midground street depth ---
  const farStreetMist = createHorizonMistBand(mats, 26, 6, 'cyan');
  farStreetMist.position.set(0, 3.4, -30);
  buildingsGroup.add(farStreetMist);

  // Low-poly Cars (~4.3m = ~1 shop bay wide) cruising smoothly along both road lanes
  const streetLength = mainStreetCurve.getLength();
  interface AnimatedStreetCar {
    mesh: THREE.Group;
    t: number;
    lateral: number;
    dir: 1 | -1;
    speedMps: number;
    wheelSpin: number;
    phase: number;
  }
  const animatedCars: AnimatedStreetCar[] = [];
  const carSpecs: Array<{
    t: number;
    lateral: number;
    dir: 1 | -1;
    speedMps: number;
    body: 'carBodyNavy' | 'carBodySlate' | 'carBodyPlum';
    phase: number;
  }> = [
    { t: 0.14, lateral: -2.05, dir: 1, speedMps: 6.2, body: 'carBodyNavy', phase: 0.2 },
    { t: 0.52, lateral: -1.95, dir: 1, speedMps: 6.2, body: 'carBodySlate', phase: 2.1 },
    { t: 0.34, lateral: 2.2, dir: -1, speedMps: 5.6, body: 'carBodyPlum', phase: 3.4 },
    { t: 0.72, lateral: 2.2, dir: -1, speedMps: 5.6, body: 'carBodyNavy', phase: 4.9 },
  ];
  for (const spec of carSpecs) {
    const pt = getStreetOffsetPoint(spec.t, spec.lateral, 0);
    const car = createLowPolyCar(mats, spec.body);
    car.position.copy(pt.position);
    car.rotation.y = pt.frame.angleY + (spec.dir === 1 ? 0 : Math.PI);
    propsGroup.add(car);
    animatedCars.push({
      mesh: car,
      t: spec.t,
      lateral: spec.lateral,
      dir: spec.dir,
      speedMps: spec.speedMps,
      wheelSpin: 0,
      phase: spec.phase,
    });
  }

  // Simplified Blocky Pedestrians (~1.24m = ~1/3 story tall) strolling sidewalks & idling at kiosk
  interface AnimatedStreetPed {
    mesh: THREE.Group;
    mode: 'walk' | 'idle';
    t: number;
    tMin: number;
    tMax: number;
    lateral: number;
    dir: 1 | -1;
    speedMps: number;
    walkPhase: number;
    rotOffset: number;
    seed: number;
  }
  const animatedPeds: AnimatedStreetPed[] = [];
  const pedSpecs: Array<{
    mode: 'walk' | 'idle';
    t: number;
    tMin: number;
    tMax: number;
    lateral: number;
    dir: 1 | -1;
    speedMps: number;
    rotOffset: number;
    dark: boolean;
    seed: number;
  }> = [
    // Two blocky back-view silhouettes browsing at stalls in the middle distance (scale reference)
    { mode: 'idle', t: 0.258, tMin: 0.25, tMax: 0.26, lateral: halfRoad + 1.52, dir: 1, speedMps: 0, rotOffset: Math.PI * 0.52, dark: false, seed: 1.1 },
    { mode: 'idle', t: 0.302, tMin: 0.30, tMax: 0.31, lateral: -(halfRoad + 1.62), dir: 1, speedMps: 0, rotOffset: -Math.PI * 0.55, dark: true, seed: 2.4 },
    // Foreground-left sidewalk walker (turns cleanly before the side alley)
    { mode: 'walk', t: 0.135, tMin: 0.055, tMax: 0.168, lateral: -(halfRoad + 1.65), dir: 1, speedMps: 1.25, rotOffset: 0, dark: true, seed: 3.2 },
    // Midground-left sidewalk walkers past the side alley
    { mode: 'walk', t: 0.355, tMin: 0.32, tMax: 0.58, lateral: -(halfRoad + 1.35), dir: -1, speedMps: 1.35, rotOffset: 0, dark: false, seed: 4.5 },
    { mode: 'walk', t: 0.44, tMin: 0.265, tMax: 0.62, lateral: -(halfRoad + 1.85), dir: 1, speedMps: 1.18, rotOffset: 0, dark: true, seed: 5.7 },
    // Right sidewalk walkers strolling past the landmark shop
    { mode: 'walk', t: 0.19, tMin: 0.07, tMax: 0.56, lateral: halfRoad + 1.85, dir: 1, speedMps: 1.32, rotOffset: 0, dark: false, seed: 6.3 },
    { mode: 'walk', t: 0.41, tMin: 0.08, tMax: 0.60, lateral: halfRoad + 1.35, dir: -1, speedMps: 1.22, rotOffset: 0, dark: true, seed: 7.9 },
    // Extra midground-left walker on the inner sidewalk lane
    { mode: 'walk', t: 0.4, tMin: 0.3, tMax: 0.55, lateral: -(halfRoad + 1.0), dir: 1, speedMps: 1.2, rotOffset: 0, dark: false, seed: 8.8 },
    // Extra right-side stroller browsing toward the shopfronts
    { mode: 'walk', t: 0.33, tMin: 0.22, tMax: 0.5, lateral: halfRoad + 2.2, dir: -1, speedMps: 1.15, rotOffset: 0, dark: true, seed: 9.6 },
    // Idle patron pausing at the right vending machine
    { mode: 'idle', t: 0.425, tMin: 0.42, tMax: 0.43, lateral: halfRoad + 1.4, dir: 1, speedMps: 0, rotOffset: Math.PI * 0.5, dark: false, seed: 10.2 },
  ];
  for (const p of pedSpecs) {
    const pt = getStreetOffsetPoint(p.t, p.lateral, CURB_HEIGHT);
    const ped = createScalePedestrian(mats, p.dark);
    ped.position.copy(pt.position);
    ped.rotation.y =
      p.mode === 'idle'
        ? pt.frame.angleY + p.rotOffset
        : pt.frame.angleY + (p.dir === 1 ? 0 : Math.PI);
    propsGroup.add(ped);
    animatedPeds.push({
      mesh: ped,
      mode: p.mode,
      t: p.t,
      tMin: p.tMin,
      tMax: p.tMax,
      lateral: p.lateral,
      dir: p.dir,
      speedMps: p.speedMps,
      walkPhase: p.seed * 1.4,
      rotOffset: p.rotOffset,
      seed: p.seed,
    });
  }

  // =========================================================================
  // 6. LAYERED LIGHTING RIG (60% Deep Night Base, 30% Magenta/Cyan, 10% Warm)
  // =========================================================================

  // Soft deep blue-purple ambient sky/ground bounce so shadowed facets stay dimensional
  const hemiLight = new THREE.HemisphereLight(0x5b6ec0, 0x282148, 0.56);
  hemiLight.position.set(0, 40, 0);
  lightsGroup.add(hemiLight);

  // Cool blue-indigo moonlight key/rim with feathered soft shadows
  const moonLight = new THREE.DirectionalLight(0x94acf4, 0.42);
  moonLight.position.set(-22, 34, 18);
  moonLight.target.position.set(2, 0, -6);
  if (!isSoftwareGl) {
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(2048, 2048);
    moonLight.shadow.radius = 4.5;
    moonLight.shadow.camera.near = 6;
    moonLight.shadow.camera.far = 90;
    const d = 32;
    moonLight.shadow.camera.left = -d;
    moonLight.shadow.camera.right = d;
    moonLight.shadow.camera.top = d;
    moonLight.shadow.camera.bottom = -d;
    moonLight.shadow.bias = -0.0005;
    moonLight.shadow.normalBias = 0.036;
  }
  const softBounceFill = new THREE.DirectionalLight(0x6f7ed4, 0.22);
  softBounceFill.position.set(20, 16, -18);
  lightsGroup.add(moonLight, moonLight.target, softBounceFill);

  // FOCAL MAGENTA KEY NEON LIGHT at the 2-story landmark shop (soft magenta halo across street)
  const landmarkKeyPos = landmarkPt.position
    .clone()
    .addScaledVector(landmarkFaceDir, 4.4);
  landmarkKeyPos.y = 5.6;
  const landmarkSpotLight = new THREE.PointLight(0xff2a9d, 22, 22, 1.7);
  landmarkSpotLight.position.copy(landmarkKeyPos);
  lightsGroup.add(landmarkSpotLight);

  // Warm-amber Snack Kiosk entrance fill light
  const kioskLightPos = landmarkPt.position
    .clone()
    .addScaledVector(landmarkFaceDir, 3.8)
    .addScaledVector(landmarkPt.frame.tangent, -1.6);
  kioskLightPos.y = 2.4;
  const kioskFillLight = new THREE.PointLight(0xffa436, 13, 14, 1.75);
  kioskFillLight.position.copy(kioskLightPos);
  lightsGroup.add(kioskFillLight);

  // Electric Cyan accent fill (foreground-left & mid-right signs)
  const cyanPtA = getStreetOffsetPoint(0.155, -4.4, 5.2);
  const cyanLightA = new THREE.PointLight(0x00ecff, 11, 15, 1.75);
  cyanLightA.position.copy(cyanPtA.position);
  lightsGroup.add(cyanLightA);

  const cyanPtB = getStreetOffsetPoint(0.36, 4.6, 5.4);
  const cyanLightB = new THREE.PointLight(0x00ecff, 12, 16, 1.75);
  cyanLightB.position.copy(cyanPtB.position);
  lightsGroup.add(cyanLightB);

  // Vivid Purple & Warm Orange midground fill signs
  const purplePt = getStreetOffsetPoint(0.305, -4.6, 5.6);
  const purpleLight = new THREE.PointLight(0xa347ff, 11, 16, 1.75);
  purpleLight.position.copy(purplePt.position);
  lightsGroup.add(purpleLight);

  const orangePt = getStreetOffsetPoint(0.38, -4.8, 5.2);
  const orangeLight = new THREE.PointLight(0xff8424, 9, 14, 1.8);
  orangeLight.position.copy(orangePt.position);
  lightsGroup.add(orangeLight);

  // =========================================================================
  // 7. MODELING REFERENCE SCALE GRID (Toggleable 1m Grid + Story Height Ticks)
  // =========================================================================
  const gridHelper = new THREE.GridHelper(64, 64, 0x00e8ff, 0x304075);
  gridHelper.position.set(0, 0.04, -10);
  (gridHelper.material as THREE.Material).transparent = true;
  (gridHelper.material as THREE.Material).opacity = 0.34;
  scaleGridGroup.add(gridHelper);

  // Story-height vertical reference ruler right next to the landmark shop (1F=3.6m, 2F=7.2m, 3F=10.8m, 4F=14.4m)
  const rulerBase = getStreetOffsetPoint(0.242, halfRoad + 1.0, CURB_HEIGHT);
  const rulerPts: number[] = [0, 0, 0, 0, STORY_HEIGHT * 4, 0];
  for (let s = 1; s <= 4; s++) {
    const sy = s * STORY_HEIGHT;
    rulerPts.push(-0.6, sy, 0, 0.6, sy, 0);
  }
  const rulerGeo = new THREE.BufferGeometry();
  rulerGeo.setAttribute('position', new THREE.Float32BufferAttribute(rulerPts, 3));
  const rulerLines = new THREE.LineSegments(
    rulerGeo,
    new THREE.LineBasicMaterial({ color: 0x00f0ff }),
  );
  rulerLines.position.copy(rulerBase.position);
  rulerLines.rotation.y = rulerBase.frame.angleY;
  scaleGridGroup.add(rulerLines);
  scaleGridGroup.visible = false; // Off by default so the default scene stays pure & uncluttered!

  // =========================================================================
  // 8. CLEAN LOW-POLY HARD-EDGE WIREFRAME OVERLAY (Static + Dynamic Attached)
  // =========================================================================
  const dynamicWireframes: DynamicWireframeItem[] = [];
  buildLayerEdgeWireframes(landmarkGroup, wireframeGroup, dynamicWireframes, 'focal', mats.wireframeLine);
  buildLayerEdgeWireframes(buildingsGroup, wireframeGroup, dynamicWireframes, 'surround', mats.wireframeLine);
  buildLayerEdgeWireframes(propsGroup, wireframeGroup, dynamicWireframes, 'props', mats.wireframeLine);
  wireframeGroup.visible = false;

  const update = (dt: number, elapsed: number) => {
    // 1. Cruise cars continuously along the curved two-lane main street
    const tMinCar = 0.03;
    const tMaxCar = 0.88;
    const tSpanCar = tMaxCar - tMinCar;
    for (const c of animatedCars) {
      const ds = c.speedMps * dt;
      c.t += (ds / streetLength) * c.dir;
      if (c.t > tMaxCar) c.t -= tSpanCar;
      if (c.t < tMinCar) c.t += tSpanCar;

      const pt = getStreetOffsetPoint(c.t, c.lateral, 0);
      c.mesh.position.copy(pt.position);
      c.mesh.rotation.y = pt.frame.angleY + (c.dir === 1 ? 0 : Math.PI);
      c.wheelSpin += ds / 0.34;
      animateCarRig(c.mesh, c.wheelSpin, elapsed, c.phase);
    }

    // 2. Walk sidewalk pedestrians & subtly animate kiosk patrons
    for (const p of animatedPeds) {
      if (p.mode === 'walk') {
        const ds = p.speedMps * dt;
        p.t += (ds / streetLength) * p.dir;
        if (p.t >= p.tMax) {
          p.t = p.tMax;
          p.dir = -1;
        } else if (p.t <= p.tMin) {
          p.t = p.tMin;
          p.dir = 1;
        }
        const pt = getStreetOffsetPoint(p.t, p.lateral, CURB_HEIGHT);
        p.mesh.position.copy(pt.position);
        p.mesh.rotation.y = pt.frame.angleY + (p.dir === 1 ? 0 : Math.PI);
        p.walkPhase += ds * 5.2;
        animatePedestrianRig(p.mesh, p.walkPhase, 1, elapsed, p.seed);
      } else {
        animatePedestrianRig(p.mesh, 0, 0, elapsed, p.seed);
      }
    }

    // 3. Bunting pennants sway gently on the night breeze
    for (const f of buntingFlags) {
      f.mesh.rotation.z = Math.sin(elapsed * 1.5 + f.seed) * 0.18;
      f.mesh.rotation.x = Math.PI + Math.sin(elapsed * 1.2 + f.seed) * 0.06;
    }

    // 4. Distant skyline beacons pulse on independent slow cycles
    for (const b of streetBeacons) {
      const pulse = 0.72 + 0.46 * (0.5 + 0.5 * Math.sin(elapsed * b.speed * Math.PI + b.phase));
      b.mesh.scale.setScalar(pulse);
    }
  };

  return {
    rootGroup,
    skyGroup,
    groundGroup: roadGroup,
    focalGroup: landmarkGroup,
    surroundGroup: buildingsGroup,
    propsGroup,
    scaleGridGroup,
    lightsGroup,
    wireframeGroup,
    dynamicWireframes,
    update,
    nightBgHex: 0x161436,
    nightFogHex: 0x211942,
    nightFogDensity: 0.0135,
    bloomStrength: 0.3,
    bloomThreshold: 0.94,
  };
}
