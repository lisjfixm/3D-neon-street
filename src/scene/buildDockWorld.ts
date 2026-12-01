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
import {
  createCoiledRope,
  createHangingPowerCable,
  createHorizonMistBand,
  createLifebuoyBlock,
} from './sceneOptimizer';

const EMBANKMENT_Y = 1.65;
const RAILING_HEIGHT = 1.02; // Chest height relative to 1.24m person
const RIVER_HALF_WIDTH = 8.4; // Wide industrial waterfront river

// Curving industrial river spline leading from foreground toward distant bridge & haze
const DOCK_RIVER_POINTS = [
  new THREE.Vector3(-2.4, 0, 26),
  new THREE.Vector3(-1.8, 0, 12),
  new THREE.Vector3(-1.2, 0, -4),
  new THREE.Vector3(-0.2, 0, -22),
  new THREE.Vector3(2.2, 0, -42),
  new THREE.Vector3(6.2, 0, -66),
  new THREE.Vector3(12.0, 0, -96),
];
const riverCurve = new THREE.CatmullRomCurve3(DOCK_RIVER_POINTS, false, 'catmullrom', 0.5);
const _up = new THREE.Vector3(0, 1, 0);

function getRiverFrame(t: number) {
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
  const pos = riverCurve.getPointAt(clamped);
  const tangent = riverCurve.getTangentAt(clamped).setY(0).normalize();
  const right = new THREE.Vector3().crossVectors(tangent, _up).normalize();
  const angleY = Math.atan2(tangent.x, tangent.z);
  return { pos, tangent, right, angleY };
}

function getRiverOffset(t: number, lateral: number, y = 0) {
  const frame = getRiverFrame(t);
  const pos = frame.pos.clone().addScaledVector(frame.right, lateral);
  pos.y = y;
  return { pos, frame };
}

function buildRiverRibbon(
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
      const f = getRiverFrame(THREE.MathUtils.lerp(t0, t1, u));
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
      const f = getRiverFrame(THREE.MathUtils.lerp(t0, t1, u));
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
 * Subdivided faceted low-poly river surface grid along the dock river spline
 * for real-time traveling low-poly waves and dynamic flat-shaded light ripples.
 */
function buildAnimatedRiverWaterGrid(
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
    const f = getRiverFrame(THREE.MathUtils.lerp(t0, t1, u));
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

function buildDockSky(mats: SceneMaterialLibrary): THREE.Group {
  const skyGroup = new THREE.Group();

  const skyGeo = new THREE.SphereGeometry(225, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x090c22) },
      midColor: { value: new THREE.Color(0x161942) },
      horizonColor: { value: new THREE.Color(0x281e52) },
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

  const starCount = 48;
  const starGeo = new THREE.OctahedronGeometry(0.42, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xe3ecff, fog: false });
  mats.allMaterials.push(starMat);

  const starMesh = new THREE.InstancedMesh(starGeo, starMat, starCount);
  starMesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < starCount; i++) {
    const angle = ((i * 137.508 + 25) % 360) * (Math.PI / 180);
    const elev = 0.22 + (((i * 29) % 100) / 100) * 0.56;
    const dist = 175;
    const horiz = Math.cos(elev) * dist;
    dummy.position.set(Math.cos(angle) * horiz, Math.sin(elev) * dist, Math.sin(angle) * horiz);
    dummy.rotation.set(i * 0.5, i * 0.9, 0);
    const s = i % 5 === 0 ? 1.4 : 0.76;
    dummy.scale.set(s, s * 1.35, s);
    dummy.updateMatrix();
    starMesh.setMatrixAt(i, dummy.matrix);
    c.setHex(i % 6 === 0 ? 0xffc9ee : i % 4 === 0 ? 0xa3f5ff : 0xe0e8ff);
    starMesh.setColorAt(i, c);
  }
  starMesh.instanceMatrix.needsUpdate = true;
  if (starMesh.instanceColor) starMesh.instanceColor.needsUpdate = true;
  starMesh.computeBoundingSphere();
  tagMesh(starMesh as unknown as THREE.Mesh, { isSky: true });
  skyGroup.add(starMesh);

  addSkyMoonCloudsBirds(skyGroup, mats, {
    moonPos: [-42, 58, -142],
    moonRadius: 4.5,
    includeBirds: false,
  });

  return skyGroup;
}

/**
 * Low blocky industrial warehouse unit (dark brown-red brick or dark gray),
 * sloped roof, roller shutter (door above head ~3.2m), glowing warm high windows,
 * exterior industrial pipes, rooftop antenna, and magenta/cyan wall neon strip.
 */
function createIndustrialWarehouse(
  mats: SceneMaterialLibrary,
  options: {
    width: number;
    depth: number;
    height: number;
    isBrick: boolean;
    shutterRaised: boolean;
    neonColor: 'magenta' | 'cyan';
    hasAntenna?: boolean;
  },
): THREE.Group {
  const group = new THREE.Group();
  const { width: w, depth: d, height: h } = options;

  const wallMat = options.isBrick ? mats.brickRedDark : mats.stoneEmbankment;
  const body = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(w, h, d, 0.14), wallMat));
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Sloped gable roof
  const roof = tagMesh(new THREE.Mesh(createGableRoofGeometry(w, 2.05, d, 0.3), mats.roofDark));
  roof.position.y = h - 0.04;
  roof.castShadow = true;
  group.add(roof);

  // Wide Roller Shutter Door (height 3.1m — well above adult head)
  const doorW = 3.5;
  const doorH = 3.1;
  const frame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.3, doorH + 0.22, 0.22), mats.metalPole));
  frame.position.set(-0.5, doorH * 0.5, d * 0.5 + 0.03);
  group.add(frame);

  if (options.shutterRaised) {
    const glowDoor = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(doorW, 1.9, 0.16), mats.kioskGlow), {
      isEmissive: true,
    });
    glowDoor.position.set(-0.5, 0.98, d * 0.5 + 0.07);
    group.add(glowDoor);
    for (let i = 0; i < 4; i++) {
      const slat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.22, 0.22), mats.ductMetal));
      slat.position.set(-0.5, 2.15 + i * 0.25, d * 0.5 + 0.1);
      group.add(slat);
    }
  } else {
    for (let i = 0; i < 9; i++) {
      const slat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.26, 0.18), mats.ductMetal));
      slat.position.set(-0.5, 0.28 + i * 0.32, d * 0.5 + 0.08);
      group.add(slat);
    }
  }

  // Row of glowing small warm-yellow high windows above the shutter line
  const winCount = 4;
  for (let i = 0; i < winCount; i++) {
    const wx = -w * 0.36 + (i / (winCount - 1)) * (w * 0.72);
    const isLit = i !== 2;
    const win = tagMesh(
      new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.62, 0.16), isLit ? mats.windowWarm : mats.windowDark),
      { isEmissive: isLit },
    );
    win.position.set(wx, h - 0.82, d * 0.5 + 0.04);
    group.add(win);
  }

  // Vertical exterior industrial pipes running up the facade
  for (const px of [w * 0.42, w * 0.34]) {
    const pipe = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, h + 0.6, 6), mats.ductMetal));
    pipe.position.set(px, h * 0.5 + 0.2, d * 0.5 + 0.18);
    group.add(pipe);
  }
  const topPipe = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 0.26), mats.metalPole));
  topPipe.position.set(w * 0.38, h - 0.25, d * 0.5 + 0.22);
  group.add(topPipe);

  // Full continuous wall neon sign strips extending along eaves AND angled up both gable slopes (zero text)
  const neonMat = options.neonColor === 'magenta' ? mats.neonMagenta : mats.neonCyan;
  const accentNeon = options.neonColor === 'magenta' ? mats.neonCyan : mats.neonMagenta;
  // Full-width horizontal eave neon strip along front fascia
  const eaveFront = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w + 0.36, 0.14, 0.14), neonMat), {
    isEmissive: true,
  });
  eaveFront.position.set(0, h - 0.08, d * 0.5 + 0.18);
  group.add(eaveFront);
  // Side eave neon strips continuing along both sides
  for (const sx of [-1, 1]) {
    const sideEave = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, d + 0.3), neonMat), {
      isEmissive: true,
    });
    sideEave.position.set(sx * (w * 0.5 + 0.16), h - 0.08, 0);
    group.add(sideEave);
  }
  // Angled gable rake neon strips climbing up both roof slopes on the front facade
  const ridgeH = 2.05;
  const halfSpan = w * 0.5 + 0.18;
  const slopeLen = Math.hypot(halfSpan, ridgeH);
  const slopeAngle = Math.atan2(ridgeH, halfSpan);
  for (const sx of [-1, 1]) {
    const gableStrip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.13, 0.14), neonMat), {
      isEmissive: true,
    });
    gableStrip.position.set(sx * halfSpan * 0.5, h + ridgeH * 0.5 - 0.04, d * 0.5 + 0.18);
    gableStrip.rotation.z = -sx * slopeAngle;
    group.add(gableStrip);
  }
  // Abstract glowing geometric gable-peak sign block (zero text)
  const gableBadge = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.32, 0.16), accentNeon), {
    isEmissive: true,
  });
  gableBadge.position.set(0, h + 0.72, d * 0.5 + 0.14);
  group.add(gableBadge);

  // Optional slim rooftop antenna
  if (options.hasAntenna) {
    const mast = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.065, 3.4, 5), mats.metalPole));
    mast.position.set(-w * 0.28, h + 2.5, -0.8);
    const bar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.05), mats.metalPole));
    bar.position.set(-w * 0.28, h + 3.6, -0.8);
    group.add(mast, bar);
  }

  return group;
}

/**
 * Simplified Dark Steel Dock Crane Frame (~2 stories tall = 7.2m) with Glowing Neon Sign Block (NO text)
 * and suspended hoist rope + pulley + geometric hook block.
 */
function createDockCrane(
  mats: SceneMaterialLibrary,
  primary: THREE.MeshStandardMaterial,
  accent: THREE.MeshStandardMaterial,
): { group: THREE.Group; hookRig: THREE.Group } {
  const group = new THREE.Group();

  // Portal gantry legs (~2 stories = 7.2m high)
  for (const [lx, lz] of [
    [-1.1, -1.1],
    [1.1, -1.1],
    [-1.1, 1.1],
    [1.1, 1.1],
  ]) {
    const leg = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.4, 0.16), mats.metalPole));
    leg.position.set(lx, 2.2, lz);
    leg.castShadow = true;
    group.add(leg);
  }
  const deck = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(2.5, 0.34, 2.5, 0.06), mats.metalPole));
  deck.position.y = 4.35;
  group.add(deck);

  // Operator cabin & upper boom reaching out over the river (+Z)
  const cab = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.5, 1.4, 1.6, 0.06), mats.wallDarkB));
  cab.position.set(0, 4.68, 0.2);
  const cabWin = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.55, 0.12), mats.windowWarm), {
    isEmissive: true,
  });
  cabWin.position.set(0, 5.42, 1.02);
  group.add(cab, cabWin);

  const mast = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.6, 0.28), mats.metalPole));
  mast.position.set(0, 6.0, -0.4);
  const boom = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 6.2), mats.metalPole));
  boom.position.set(0, 7.1, 2.1);
  boom.rotation.x = -0.26;
  boom.castShadow = true;
  // Diagonal stay cables from mast top to boom tip
  const stayCurve = new THREE.LineCurve3(new THREE.Vector3(0, 7.2, -0.35), new THREE.Vector3(0, 7.82, 4.95));
  const stayCable = tagMesh(new THREE.Mesh(new THREE.TubeGeometry(stayCurve, 4, 0.025, 4, false), mats.metalPole));
  group.add(mast, boom, stayCable);

  // Suspended hoist ropes, pulley sheave block & low-poly crane hook (dynamic sway)
  const hookRig = new THREE.Group();
  hookRig.userData.isDynamic = true;
  hookRig.position.set(0, 7.82, 4.95);
  for (const rx of [-0.08, 0.08]) {
    const hoistRope = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 3.1, 5), mats.burlapTan));
    hoistRope.position.set(rx, -1.55, 0);
    hookRig.add(hoistRope);
  }
  const pulleyBlock = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.42, 0.48, 0.28, 0.04), mats.safetyYellow));
  pulleyBlock.position.set(0, -3.35, 0);
  pulleyBlock.castShadow = true;
  const pulleyBand = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.31), mats.metalPole));
  pulleyBand.position.set(0, -3.12, 0);
  // Crisp geometric C-hook block suspended beneath the pulley
  const hookStem = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.11), mats.metalPole));
  hookStem.position.set(0, -3.48, 0);
  const hookBendA = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.11), mats.metalPole));
  hookBendA.position.set(0.09, -3.68, 0);
  hookBendA.rotation.z = 0.65;
  const hookBendB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.11), mats.metalPole));
  hookBendB.position.set(0.03, -3.84, 0);
  const hookTip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.1), mats.metalPole));
  hookTip.position.set(-0.11, -3.75, 0);
  hookTip.rotation.z = -0.35;
  hookRig.add(pulleyBlock, pulleyBand, hookStem, hookBendA, hookBendB, hookTip);
  group.add(hookRig);

  // Abstract glowing sign color block mounted on the crane frame (NO text!)
  const signBack = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.45, 2.1), mats.wallForeground));
  signBack.position.set(-1.18, 5.2, 0.6);
  const signA = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.55, 1.75), primary), {
    isEmissive: true,
  });
  signA.position.set(-1.18, 5.5, 0.6);
  const signB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.36, 1.15), accent), {
    isEmissive: true,
  });
  signB.position.set(-1.18, 4.88, 0.6);
  group.add(signBack, signA, signB);

  return { group, hookRig };
}

/**
 * Hollow empty low-poly industrial shipping container with swung-open end doors.
 */
function createEmptyCargoContainer(
  mats: SceneMaterialLibrary,
  mat: THREE.MeshStandardMaterial,
  openDoors = true,
): THREE.Group {
  const group = new THREE.Group();
  const w = 2.35;
  const h = 2.35;
  const len = 5.4;
  const thick = 0.12;

  if (!openDoors) {
    const box = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(w, h, len, 0.08), mat));
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);
  } else {
    // Hollow shell so viewer clearly sees empty interior
    const floor = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w, thick, len), mats.woodBrown));
    floor.position.y = thick * 0.5;
    const roof = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w, thick, len), mat));
    roof.position.y = h - thick * 0.5;
    roof.castShadow = true;
    const wallL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(thick, h, len), mat));
    wallL.position.set(-w * 0.5 + thick * 0.5, h * 0.5, 0);
    wallL.castShadow = true;
    const wallR = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(thick, h, len), mat));
    wallR.position.set(w * 0.5 - thick * 0.5, h * 0.5, 0);
    wallR.castShadow = true;
    const wallBack = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w, h, thick), mat));
    wallBack.position.set(0, h * 0.5, -len * 0.5 + thick * 0.5);
    group.add(floor, roof, wallL, wallR, wallBack);

    // Two swung-open container doors at +Z end
    const doorW = w * 0.48;
    const doorL = new THREE.Group();
    doorL.position.set(-w * 0.5 + 0.06, h * 0.5, len * 0.5);
    doorL.rotation.y = -2.15;
    const panelL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(doorW, h - 0.16, 0.09), mat));
    panelL.position.x = doorW * 0.5;
    doorL.add(panelL);

    const doorR = new THREE.Group();
    doorR.position.set(w * 0.5 - 0.06, h * 0.5, len * 0.5);
    doorR.rotation.y = 1.85;
    const panelR = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(doorW, h - 0.16, 0.09), mat));
    panelR.position.x = -doorW * 0.5;
    doorR.add(panelR);
    group.add(doorL, doorR);
  }

  // Subtle structural vertical ribs
  for (let rz = -2.1; rz <= 2.15; rz += 0.85) {
    const ribL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, h - 0.2, 0.1), mats.wallForeground));
    ribL.position.set(-w * 0.5 - 0.02, h * 0.5, rz);
    const ribR = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, h - 0.2, 0.1), mats.wallForeground));
    ribR.position.set(w * 0.5 + 0.02, h * 0.5, rz);
    group.add(ribL, ribR);
  }
  return group;
}

/**
 * Cluster of low-poly faceted industrial oil drums lining the bank.
 */
function createOilDrumCluster(mats: SceneMaterialLibrary, seed = 0): THREE.Group {
  const group = new THREE.Group();
  const drumMats = [mats.containerRust, mats.containerTeal, mats.ductMetal, mats.wallDarkB];
  const specs: Array<[number, number, number, boolean]> = [
    [-0.36, 0, 0, false],
    [0.34, 0.12, 1, false],
    [-0.04, -0.58, 2, false],
    [0.82, -0.35, 3, seed % 2 === 0], // occasional lying drum
  ];
  for (const [dx, dz, idx, lying] of specs) {
    const drum = new THREE.Group();
    const mat = drumMats[(idx + seed) % drumMats.length];
    const body = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.88, 8), mat));
    body.position.y = 0.44;
    body.castShadow = true;
    const ribA = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.055, 8), mats.metalPole));
    ribA.position.y = 0.28;
    const ribB = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.055, 8), mats.metalPole));
    ribB.position.y = 0.6;
    drum.add(body, ribA, ribB);
    if (lying) {
      drum.rotation.z = Math.PI / 2;
      drum.rotation.y = 0.4;
      drum.position.set(dx, 0.28, dz);
    } else {
      drum.position.set(dx, 0, dz);
    }
    group.add(drum);
  }
  addContactShadow(group, mats, 1.85, 1.45, 0.015);
  return group;
}

/**
 * Small faceted harbor lighthouse block standing on the bank with a glowing warm top lamp.
 */
function createHarborLighthouse(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  // Octagonal stone base plinth
  const plinth = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.56, 0.9, 8), mats.stoneEmbankmentDark));
  plinth.position.y = 0.45;
  plinth.castShadow = true;
  // Tapered octagonal lower & upper lighthouse shaft with dark-red accent band
  const shaftLow = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.2, 2.3, 8), mats.stoneEmbankment));
  shaftLow.position.y = 2.0;
  shaftLow.castShadow = true;
  const band = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.96, 0.95, 8), mats.brickRedDark));
  band.position.y = 3.58;
  const shaftTop = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.88, 1.25, 8), mats.ceramicCream));
  shaftTop.position.y = 4.66;
  // Small dark recessed doorway at the base
  const door = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.25, 0.24), mats.wallForeground));
  door.position.set(0, 1.52, 1.05);
  // Gallery balcony & railing
  const gallery = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(1.12, 0.94, 0.24, 8), mats.metalPole));
  gallery.position.y = 5.38;
  const galleryRail = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(1.04, 0.045, 4, 8), mats.metalPole));
  galleryRail.rotation.x = Math.PI / 2;
  galleryRail.position.y = 5.88;
  // Glowing top lantern room & pointed cap
  const lantern = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.96, 8), mats.pavilionCoreGlow), {
    isEmissive: true,
  });
  lantern.position.y = 5.98;
  const cap = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.86, 0.85, 8), mats.roofDark));
  cap.position.y = 6.86;
  const finial = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.55, 5), mats.metalPole));
  finial.position.y = 7.42;
  const topHalo = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), mats.haloWarm), {
    isOverlay: true,
  });
  topHalo.position.set(0, 6.0, 0.72);
  topHalo.renderOrder = 3;
  group.add(plinth, shaftLow, band, shaftTop, door, gallery, galleryRail, lantern, cap, finial, topHalo);
  return group;
}

/**
 * Dark Industrial Barge moored on the river (width ~4.6m = ~2 shop fronts,
 * dark hull, small cabin, warm bow lamp & small flag).
 */
function createDockBarge(mats: SceneMaterialLibrary): { group: THREE.Group; flag: THREE.Mesh } {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const w = 4.6;
  const len = 11.2;

  const hullShape = new THREE.Shape();
  hullShape.moveTo(-w * 0.45, -len * 0.48);
  hullShape.lineTo(w * 0.45, -len * 0.48);
  hullShape.lineTo(w * 0.5, -len * 0.24);
  hullShape.lineTo(w * 0.5, len * 0.28);
  hullShape.lineTo(w * 0.24, len * 0.52);
  hullShape.lineTo(-w * 0.24, len * 0.52);
  hullShape.lineTo(-w * 0.5, len * 0.28);
  hullShape.lineTo(-w * 0.5, -len * 0.24);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.32,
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

  // Deck + cargo hold blocks
  const deck = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, 0.14, len * 0.78), mats.bargeDeck));
  deck.position.set(0, 1.14, 0.1);
  group.add(deck);

  const cargoA = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(2.6, 0.9, 3.6, 0.08), mats.containerRust));
  cargoA.position.set(0, 1.2, 1.55);
  cargoA.castShadow = true;
  group.add(cargoA);

  // Small wheelhouse cabin + warm window + mast & flag
  const cabin = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(3.0, 2.0, 2.7, 0.1), mats.wallDarkC));
  cabin.position.set(0, 1.2, -2.85);
  cabin.castShadow = true;
  const cabWin = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.65, 0.14), mats.windowWarm), {
    isEmissive: true,
  });
  cabWin.position.set(0, 2.42, -1.48);
  group.add(cabin, cabWin);

  const mast = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.8, 5), mats.metalPole));
  mast.position.set(0.85, 4.05, -3.5);
  const flag = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.36, 0.05), mats.awningMagenta));
  flag.position.set(1.28, 4.65, -3.5);
  flag.rotation.y = 0.2;
  group.add(mast, flag);

  // Warm bow lamp + halo
  const bowPost = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.5, 6), mats.metalPole));
  bowPost.position.set(0, 1.9, len * 0.43);
  const bowBulb = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mats.pavilionCoreGlow), {
    isEmissive: true,
  });
  bowBulb.position.set(0, 2.58, len * 0.43);
  const bowHalo = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.6), mats.haloWarm), {
    isOverlay: true,
  });
  bowHalo.position.set(0, 2.55, len * 0.45);
  bowHalo.rotation.y = 0.5;
  bowHalo.renderOrder = 3;
  group.add(bowPost, bowBulb, bowHalo);

  // Tire fenders hanging along the embankment-facing side
  const tireGeo = new THREE.TorusGeometry(0.28, 0.1, 5, 8);
  for (const tz of [-2.6, 0.4, 3.1]) {
    const t = tagMesh(new THREE.Mesh(tireGeo, mats.tireDark));
    t.rotation.y = Math.PI / 2;
    t.position.set(w * 0.5 + 0.12, 0.65, tz);
    group.add(t);
  }

  return { group, flag };
}

/**
 * Cruising low-poly industrial harbor tugboat / river launch with glowing wheelhouse,
 * bow lamp, smokestack & trailing V-shaped water wake.
 */
function createCruisingHarborBoat(
  mats: SceneMaterialLibrary,
  hullMat: THREE.MeshStandardMaterial,
  neonTrim: THREE.MeshStandardMaterial,
  scale = 1,
): { group: THREE.Group; wake: THREE.Group } {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const w = 2.75 * scale;
  const len = 6.6 * scale;

  const shape = new THREE.Shape();
  shape.moveTo(-w * 0.44, -len * 0.48);
  shape.lineTo(w * 0.44, -len * 0.48);
  shape.lineTo(w * 0.5, 0.18);
  shape.lineTo(w * 0.22, len * 0.52);
  shape.lineTo(-w * 0.22, len * 0.52);
  shape.lineTo(-w * 0.5, 0.18);
  shape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.95 * scale,
    bevelEnabled: true,
    bevelThickness: 0.09 * scale,
    bevelSize: 0.08 * scale,
    bevelSegments: 1,
  });
  hullGeo.rotateX(-Math.PI / 2);
  hullGeo.translate(0, -0.22 * scale, 0);
  hullGeo.computeVertexNormals();
  const hull = tagMesh(new THREE.Mesh(hullGeo, hullMat));
  hull.castShadow = true;
  group.add(hull);

  const deck = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w - 0.36, 0.12 * scale, len * 0.74), mats.bargeDeck));
  deck.position.set(0, 0.78 * scale, 0.05);
  const cabin = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(1.75 * scale, 1.45 * scale, 2.1 * scale, 0.07), mats.wallDarkC),
  );
  cabin.position.set(0, 0.82 * scale, -0.45 * scale);
  cabin.castShadow = true;
  const cabWin = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(1.32 * scale, 0.5 * scale, 0.14), mats.windowWarm),
    { isEmissive: true },
  );
  cabWin.position.set(0, 1.72 * scale, 0.62 * scale);
  const stack = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.22 * scale, 1.15 * scale, 6), mats.metalPole));
  stack.position.set(0, 2.55 * scale, -0.95 * scale);
  const navStrip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.82 * scale, 0.1 * scale, 0.14), neonTrim), {
    isEmissive: true,
  });
  navStrip.position.set(0, 2.24 * scale, 0.6 * scale);
  const bowBulb = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.18 * scale, 0), mats.headlightWarm), {
    isEmissive: true,
  });
  bowBulb.position.set(0, 1.08 * scale, len * 0.46);
  const bowHalo = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(3.2 * scale, 2.6 * scale), mats.haloWarm), {
    isOverlay: true,
  });
  bowHalo.position.set(0, 1.12 * scale, len * 0.5);
  bowHalo.renderOrder = 3;
  group.add(deck, cabin, cabWin, stack, navStrip, bowBulb, bowHalo);

  // Trailing V-shaped water wake behind stern (-Z)
  const wake = new THREE.Group();
  for (const sx of [-1, 1]) {
    const ribbon = tagMesh(
      new THREE.Mesh(new THREE.PlaneGeometry(0.68 * scale, 5.2 * scale).rotateX(-Math.PI / 2), mats.reflCyan),
      { isReflection: true },
    );
    ribbon.position.set(sx * 1.45 * scale, 0.08, -len * 0.5 - 2.3 * scale);
    ribbon.rotation.y = sx * 0.34;
    ribbon.renderOrder = 2;
    wake.add(ribbon);
  }
  const sternFoam = tagMesh(
    new THREE.Mesh(new THREE.PlaneGeometry(1.35 * scale, 3.4 * scale).rotateX(-Math.PI / 2), mats.waterReflWarm),
    { isReflection: true },
  );
  sternFoam.position.set(0, 0.075, -len * 0.5 - 1.75 * scale);
  sternFoam.renderOrder = 2;
  wake.add(sternFoam);
  group.add(wake);

  return { group, wake };
}

/**
 * Low chest-high industrial quay railing.
 */
function createDockRailing(bays: number, bayW: number, mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const totalLen = bays * bayW;
  const curb = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(totalLen, 0.26, 0.32), mats.stoneEmbankmentDark));
  curb.position.set(totalLen * 0.5, 0.13, 0);
  const topBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(totalLen, 0.08, 0.1), mats.metalPole));
  topBar.position.set(totalLen * 0.5, RAILING_HEIGHT, 0);
  const midBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(totalLen, 0.06, 0.08), mats.metalPole));
  midBar.position.set(totalLen * 0.5, 0.62, 0);
  group.add(curb, topBar, midBar);

  for (let b = 0; b <= bays; b++) {
    const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, RAILING_HEIGHT + 0.04, 0.14), mats.metalPole));
    post.position.set(b * bayW, (RAILING_HEIGHT + 0.04) * 0.5, 0);
    group.add(post);
  }
  return group;
}

/**
 * Small open moored wooden dinghy with two bench seats, stern outboard block and
 * a tiny bow lamp; bobs gently alongside the quay (driven by the world update).
 */
function createMooredDinghy(
  mats: SceneMaterialLibrary,
  hullMat: THREE.MeshStandardMaterial,
): { group: THREE.Group } {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const w = 1.5;
  const len = 3.2;

  const shape = new THREE.Shape();
  shape.moveTo(-w * 0.4, -len * 0.42);
  shape.lineTo(w * 0.4, -len * 0.42);
  shape.lineTo(w * 0.5, -len * 0.1);
  shape.lineTo(w * 0.2, len * 0.5);
  shape.lineTo(-w * 0.2, len * 0.5);
  shape.lineTo(-w * 0.5, -len * 0.1);
  shape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.52,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 1,
  });
  hullGeo.rotateX(-Math.PI / 2);
  hullGeo.translate(0, -0.1, 0);
  hullGeo.computeVertexNormals();
  const hull = tagMesh(new THREE.Mesh(hullGeo, hullMat));
  hull.castShadow = true;
  group.add(hull);

  // Open timber bench seats across the hull
  for (const bz of [-0.55, 0.5]) {
    const bench = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.06, 0.34), mats.woodBrown));
    bench.position.set(0, 0.36, bz);
    bench.castShadow = true;
    group.add(bench);
  }

  // Stern outboard motor block + cowling
  const motor = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.3), mats.metalPole));
  motor.position.set(0, 0.32, -len * 0.46);
  const cowling = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.26), mats.ductMetal));
  cowling.position.set(0, 0.56, -len * 0.46);
  group.add(motor, cowling);

  // Bow cleat + tiny warm bow lamp
  const cleat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.08), mats.metalPole));
  cleat.position.set(0, 0.4, len * 0.44);
  const bowLamp = tagMesh(
    new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), mats.headlightWarm),
    { isEmissive: true },
  );
  bowLamp.position.set(0, 0.56, len * 0.46);
  group.add(cleat, bowLamp);

  return { group };
}

/**
 * Faceted orange mooring buoy with white collar, short mast, blinking lamp and a
 * hanging mooring line; floats and rolls on the swell (driven by the world update).
 */
function createMooringBuoy(mats: SceneMaterialLibrary): { group: THREE.Group; lamp: THREE.Mesh } {
  const group = new THREE.Group();
  group.userData.isDynamic = true;

  const body = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.5, 8), mats.lifebuoyOrange),
  );
  body.position.y = 0.26;
  body.castShadow = true;
  const collar = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 4, 8), mats.ceramicCream));
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.34;
  const mast = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.34, 5), mats.metalPole));
  mast.position.y = 0.68;
  const lamp = tagMesh(
    new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), mats.neonYellow),
    { isEmissive: true },
  );
  lamp.position.y = 0.92;

  // Mooring line hanging from the buoy down toward the river bed
  const lineCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 0.05, 0),
    new THREE.Vector3(0.06, -0.5, 0.05),
    new THREE.Vector3(0, -1.05, 0),
  );
  const line = tagMesh(new THREE.Mesh(new THREE.TubeGeometry(lineCurve, 6, 0.014, 4, false), mats.burlapTan));
  group.add(body, collar, mast, lamp, line);
  return { group, lamp };
}

/**
 * Far bridge crossing the industrial river (with moving cars!).
 */
function createFarRiverBridge(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const span = RIVER_HALF_WIDTH * 2 + 4.0;
  const deck = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(span, 0.56, 4.2), mats.stoneEmbankmentDark));
  deck.position.set(0, EMBANKMENT_Y + 2.0, 0);
  group.add(deck);

  // Simple industrial steel side trusses
  for (const bz of [-1.95, 1.95]) {
    const topChord = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(span * 0.72, 0.18, 0.18), mats.metalPole));
    topChord.position.set(0, EMBANKMENT_Y + 4.2, bz);
    group.add(topChord);
    for (let px = -span * 0.34; px <= span * 0.35; px += 3.4) {
      const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.16), mats.metalPole));
      post.position.set(px, EMBANKMENT_Y + 3.1, bz);
      group.add(post);
    }
  }
  for (const lx of [-4.5, 0, 4.5]) {
    const lamp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.32), mats.neonYellow), {
      isEmissive: true,
    });
    lamp.position.set(lx, EMBANKMENT_Y + 4.45, 1.95);
    group.add(lamp);
  }
  return group;
}

/**
 * Builds Scene 05: Industrial Waterfront Row of Warehouses, Simplified Crane Frames,
 * Containers & Pallets, Moored Barge, Curving River Reflections, Moving Dock Workers & Bridge Cars.
 */
export function buildDockWorld(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'scene-dock';

  const skyGroup = buildDockSky(mats);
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
  // 1. RIVER WATER, DAMP STONE EMBANKMENTS, PUDDLES & RIPPLE REFLECTIONS
  // =========================================================================
  const darkBase = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(380, 380), mats.wallForeground));
  darkBase.rotation.x = -Math.PI / 2;
  darkBase.position.set(0, -0.5, -45);
  groundGroup.add(darkBase);

  // Subdivided GPU vertex-shader animated river surface grid
  const { geo: waterGeo } = buildAnimatedRiverWaterGrid(
    0,
    1,
    64,
    12,
    -RIVER_HALF_WIDTH - 0.5,
    RIVER_HALF_WIDTH + 0.5,
  );
  const waterMesh = tagMesh(new THREE.Mesh(waterGeo, mats.canalWater));
  waterMesh.receiveShadow = true;
  groundGroup.add(waterMesh);

  // Right & Left Matte Dark Gray Stone Embankments
  const rightBank = tagMesh(
    new THREE.Mesh(
      buildRiverRibbon(0, 1, 56, RIVER_HALF_WIDTH, RIVER_HALF_WIDTH + 24, -0.2, EMBANKMENT_Y),
      mats.stoneEmbankment,
    ),
  );
  rightBank.receiveShadow = true;
  const rightCoping = tagMesh(
    new THREE.Mesh(
      buildRiverRibbon(0, 1, 56, RIVER_HALF_WIDTH - 0.16, RIVER_HALF_WIDTH + 0.65, EMBANKMENT_Y - 0.18, EMBANKMENT_Y + 0.05),
      mats.stoneEmbankmentDark,
    ),
  );
  const leftBank = tagMesh(
    new THREE.Mesh(
      buildRiverRibbon(0, 1, 56, -(RIVER_HALF_WIDTH + 24), -RIVER_HALF_WIDTH, -0.2, EMBANKMENT_Y),
      mats.stoneEmbankment,
    ),
  );
  groundGroup.add(rightBank, rightCoping, leftBank);

  // Dark iron railings lining the stone embankment edge along multiple quay bays
  for (const [rt, bays, bayW] of [
    [0.075, 5, 2.0] as const,
    [0.335, 4, 2.1] as const,
    [0.485, 3, 2.0] as const,
  ]) {
    const rPt = getRiverOffset(rt, RIVER_HALF_WIDTH + 0.52, EMBANKMENT_Y);
    const rail = createDockRailing(bays, bayW, mats);
    rail.position.copy(rPt.pos);
    rail.rotation.y = rPt.frame.angleY - Math.PI / 2;
    groundGroup.add(rail);
  }

  // Hanging tire fenders bolted along the stone embankment wall face
  const fenderGeo = new THREE.TorusGeometry(0.28, 0.1, 5, 8);
  for (const ft of [0.14, 0.21, 0.28, 0.36, 0.44]) {
    const fp = getRiverOffset(ft, RIVER_HALF_WIDTH - 0.16, 1.02);
    const f = tagMesh(new THREE.Mesh(fenderGeo, mats.tireDark));
    f.position.copy(fp.pos);
    f.rotation.y = fp.frame.angleY + Math.PI / 2;
    groundGroup.add(f);
  }

  // Small puddles on damp embankment stone reflecting neon & bank lamp color blocks (GPU ripple shader)
  const addBankPuddle = (t: number, lat: number, w: number, l: number, reflMat: THREE.MeshBasicMaterial) => {
    const pt = getRiverOffset(t, lat, EMBANKMENT_Y + 0.02);
    const pGeo = new THREE.PlaneGeometry(w, l, 6, 8);
    pGeo.rotateX(-Math.PI / 2);
    const puddle = tagMesh(new THREE.Mesh(pGeo, mats.puddleSurface), { isReflection: true });
    puddle.position.copy(pt.pos);
    puddle.rotation.y = pt.frame.angleY + 0.15;
    const band = tagMesh(new THREE.Mesh(pGeo, reflMat), { isReflection: true });
    band.position.set(pt.pos.x, EMBANKMENT_Y + 0.028, pt.pos.z);
    band.rotation.y = pt.frame.angleY + 0.15;
    band.renderOrder = 2;
    groundGroup.add(puddle, band);
  };
  addBankPuddle(0.14, RIVER_HALF_WIDTH + 2.5, 1.9, 3.0, mats.reflWarm);
  addBankPuddle(0.23, RIVER_HALF_WIDTH + 2.2, 1.8, 3.4, mats.reflMagenta);
  addBankPuddle(0.32, RIVER_HALF_WIDTH + 2.6, 1.8, 3.2, mats.reflCyan);
  addBankPuddle(0.41, RIVER_HALF_WIDTH + 2.3, 1.6, 3.0, mats.reflWarm);

  // Separated dark faceted oil stains near oil drums & crane bases (clearly distinct from water puddles)
  const addOilStain = (t: number, lat: number, rx: number, rz: number, rotY: number) => {
    const pt = getRiverOffset(t, lat, EMBANKMENT_Y + 0.018);
    const shape = new THREE.Shape();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const rMod = 0.78 + ((i * 19) % 5) * 0.08;
      const sx = Math.cos(a) * rx * rMod;
      const sz = Math.sin(a) * rz * rMod;
      if (i === 0) shape.moveTo(sx, sz);
      else shape.lineTo(sx, sz);
    }
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    const stain = tagMesh(new THREE.Mesh(geo, mats.oilStain), { isReflection: true });
    stain.position.copy(pt.pos);
    stain.rotation.y = pt.frame.angleY + rotY;
    groundGroup.add(stain);
  };
  addOilStain(0.185, RIVER_HALF_WIDTH + 1.55, 1.15, 0.85, 0.25);
  addOilStain(0.285, RIVER_HALF_WIDTH + 2.8, 1.3, 0.95, -0.35);
  addOilStain(0.375, RIVER_HALF_WIDTH + 1.65, 1.05, 0.8, 0.4);
  addOilStain(0.455, RIVER_HALF_WIDTH + 2.9, 1.25, 0.9, -0.2);

  // Intermittent ripple-broken river reflection bands (GPU vertex + fragment ripple distortion)
  const addRiverReflection = (t: number, lat: number, w: number, l: number, mat: THREE.MeshBasicMaterial) => {
    const pt = getRiverOffset(t, lat, 0.08);
    const geo = new THREE.PlaneGeometry(w, l, 4, 18);
    geo.rotateX(-Math.PI / 2);
    const s = tagMesh(new THREE.Mesh(geo, mat), { isReflection: true });
    s.position.copy(pt.pos);
    s.rotation.y = pt.frame.angleY;
    s.renderOrder = 2;
    groundGroup.add(s);
  };
  addRiverReflection(0.18, 3.4, 2.3, 9.5, mats.waterReflWarm);
  addRiverReflection(0.24, 5.2, 2.2, 10.5, mats.waterReflMagenta);
  addRiverReflection(0.31, 4.8, 2.1, 10.0, mats.waterReflCyan);
  addRiverReflection(0.38, 5.0, 2.0, 9.8, mats.waterReflWarm);
  addRiverReflection(0.45, 4.2, 2.0, 10.0, mats.waterReflMagenta);
  addRiverReflection(0.25, -4.6, 2.2, 10.5, mats.waterReflCyan);
  addRiverReflection(0.40, -4.4, 2.2, 11.0, mats.waterReflPurple);
  addRiverReflection(0.55, 0.4, 2.6, 12.5, mats.waterReflWarm);
  addRiverReflection(0.66, -1.2, 2.4, 13.0, mats.waterReflCyan);

  // Drifting river current highlight ripples moving steadily along the water
  interface RiverRippleDrift {
    mesh: THREE.Mesh;
    t: number;
    lateral: number;
    speed: number;
  }
  const riverRipples: RiverRippleDrift[] = [];
  for (let i = 0; i < 16; i++) {
    const rt = 0.04 + (i / 16) * 0.84;
    const lat = -6.4 + ((i * 2.9) % 12.2);
    const ripGeo = new THREE.PlaneGeometry(0.5 + (i % 3) * 0.22, 2.6 + (i % 4) * 0.8);
    ripGeo.rotateX(-Math.PI / 2);
    const rip = tagMesh(new THREE.Mesh(ripGeo, i % 2 === 0 ? mats.waterReflCyan : mats.waterReflPurple), {
      isReflection: true,
    });
    const pt = getRiverOffset(rt, lat, 0.088);
    rip.position.copy(pt.pos);
    rip.rotation.y = pt.frame.angleY;
    rip.renderOrder = 2;
    groundGroup.add(rip);
    riverRipples.push({ mesh: rip, t: rt, lateral: lat, speed: 0.025 + (i % 3) * 0.005 });
  }

  // =========================================================================
  // 2. FOCAL POINT: FULL ROW OF INDUSTRIAL WAREHOUSES, CRANES, CONTAINERS & MOORED BARGE
  // =========================================================================
  const warehouseRow = [
    { t: 0.215, w: 9.4, d: 7.4, h: 4.5, isBrick: true, raised: true, neon: 'magenta' as const, ant: true },
    { t: 0.315, w: 9.0, d: 7.2, h: 4.2, isBrick: false, raised: false, neon: 'cyan' as const, ant: false },
    { t: 0.415, w: 9.6, d: 7.6, h: 4.7, isBrick: true, raised: true, neon: 'magenta' as const, ant: true },
    { t: 0.515, w: 9.2, d: 7.2, h: 4.3, isBrick: false, raised: false, neon: 'cyan' as const, ant: false },
  ];
  for (const wh of warehouseRow) {
    const pt = getRiverOffset(wh.t, RIVER_HALF_WIDTH + 6.9, EMBANKMENT_Y);
    const unit = createIndustrialWarehouse(mats, {
      width: wh.w,
      depth: wh.d,
      height: wh.h,
      isBrick: wh.isBrick,
      shutterRaised: wh.raised,
      neonColor: wh.neon,
      hasAntenna: wh.ant,
    });
    unit.position.copy(pt.pos);
    const face = pt.frame.right.clone().negate();
    unit.rotation.y = Math.atan2(face.x, face.z);
    // Stylized stretched crane-frame shadows projected onto the warehouse front walls behind Cranes 1 & 2
    if (wh.t === 0.315 || wh.t === 0.415) {
      const shadowOverlay = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(3.4, wh.h * 0.96), mats.contactShadow), {
        isOverlay: true,
      });
      shadowOverlay.position.set(1.2, wh.h * 0.48, wh.d * 0.5 + 0.12);
      shadowOverlay.rotation.z = -0.28;
      shadowOverlay.renderOrder = 2;
      unit.add(shadowOverlay);
    }
    focalGroup.add(unit);
  }

  // Two Simplified Crane Frames (~2 stories high) with rope & hook blocks along the quay apron
  const crane1Pt = getRiverOffset(0.28, RIVER_HALF_WIDTH + 1.9, EMBANKMENT_Y);
  const { group: crane1, hookRig: crane1Hook } = createDockCrane(mats, mats.neonCyan, mats.neonMagenta);
  crane1.position.copy(crane1Pt.pos);
  const c1Face = crane1Pt.frame.right.clone().negate();
  crane1.rotation.y = Math.atan2(c1Face.x, c1Face.z) + 0.12;
  focalGroup.add(crane1);

  const crane2Pt = getRiverOffset(0.455, RIVER_HALF_WIDTH + 1.9, EMBANKMENT_Y);
  const { group: crane2, hookRig: crane2Hook } = createDockCrane(mats, mats.neonMagenta, mats.neonCyan);
  crane2.position.copy(crane2Pt.pos);
  const c2Face = crane2Pt.frame.right.clone().negate();
  crane2.rotation.y = Math.atan2(c2Face.x, c2Face.z) - 0.14;
  focalGroup.add(crane2);

  // Three Staggered Empty Shipping Container Blocks stacked behind the crane/apron (open doors visible)
  const contBaseAPt = getRiverOffset(0.365, RIVER_HALF_WIDTH + 4.0, EMBANKMENT_Y);
  const contBaseA = createEmptyCargoContainer(mats, mats.containerTeal, true);
  contBaseA.position.copy(contBaseAPt.pos);
  contBaseA.rotation.y = contBaseAPt.frame.angleY + Math.PI + 0.06;

  const contBaseBPt = getRiverOffset(0.395, RIVER_HALF_WIDTH + 6.4, EMBANKMENT_Y);
  const contBaseB = createEmptyCargoContainer(mats, mats.wallDarkB, false);
  contBaseB.position.copy(contBaseBPt.pos);
  contBaseB.rotation.y = contBaseBPt.frame.angleY + Math.PI - 0.08;

  const contTopPt = getRiverOffset(0.376, RIVER_HALF_WIDTH + 4.9, EMBANKMENT_Y + 2.35);
  const contTop = createEmptyCargoContainer(mats, mats.containerRust, true);
  contTop.position.copy(contTopPt.pos);
  contTop.rotation.y = contTopPt.frame.angleY + Math.PI - 0.18;
  focalGroup.add(contBaseA, contBaseB, contTop);

  // Small Harbor Lighthouse Block standing on a projecting bank edge with warm top lamp
  const lighthousePt = getRiverOffset(0.535, RIVER_HALF_WIDTH + 0.9, EMBANKMENT_Y);
  const lighthouse = createHarborLighthouse(mats);
  lighthouse.position.copy(lighthousePt.pos);
  lighthouse.rotation.y = lighthousePt.frame.angleY + Math.PI;
  focalGroup.add(lighthouse);

  // Dark Moored Industrial Barge on the river beside the warehouse row
  const bargePt = getRiverOffset(0.26, 4.4, 0);
  const { group: dockBarge, flag: bargeFlag } = createDockBarge(mats);
  dockBarge.position.copy(bargePt.pos);
  dockBarge.rotation.y = bargePt.frame.angleY + Math.PI; // Bow facing foreground
  focalGroup.add(dockBarge);

  // Two actively cruising industrial river boats sailing smoothly past the quay & beneath the far bridge!
  interface CruisingDockBoat {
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
  const cruisingBoats: CruisingDockBoat[] = [];
  for (const spec of [
    { t: 0.16, tMin: 0.03, tMax: 0.87, lat: -2.4, dir: 1 as const, speed: 3.4, hull: mats.containerTeal, neon: mats.neonCyan, scale: 1.0, phase: 0.6 },
    { t: 0.68, tMin: 0.03, tMax: 0.87, lat: -5.4, dir: -1 as const, speed: 2.8, hull: mats.containerRust, neon: mats.neonMagenta, scale: 0.82, phase: 2.1 },
  ]) {
    const { group: rBoat, wake } = createCruisingHarborBoat(mats, spec.hull, spec.neon, spec.scale);
    const pt = getRiverOffset(spec.t, spec.lat, 0);
    rBoat.position.copy(pt.pos);
    rBoat.rotation.y = pt.frame.angleY + (spec.dir === 1 ? 0 : Math.PI);
    focalGroup.add(rBoat);
    cruisingBoats.push({
      group: rBoat,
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

  // Moored open dinghies bobbing alongside the quay apron, tied to shore bollards
  interface MooredDinghy {
    group: THREE.Group;
    t: number;
    lateral: number;
    phase: number;
  }
  const mooredDinghies: MooredDinghy[] = [];
  const dinghySpecs: Array<{ t: number; lat: number; phase: number; hull: THREE.MeshStandardMaterial }> = [
    { t: 0.135, lat: RIVER_HALF_WIDTH - 1.05, phase: 0.4, hull: mats.woodBrown },
    { t: 0.36, lat: RIVER_HALF_WIDTH - 1.15, phase: 1.9, hull: mats.containerTeal },
  ];
  for (const spec of dinghySpecs) {
    const { group: dinghy } = createMooredDinghy(mats, spec.hull);
    const pt = getRiverOffset(spec.t, spec.lat, 0);
    dinghy.position.copy(pt.pos);
    dinghy.rotation.y = pt.frame.angleY + Math.PI;
    focalGroup.add(dinghy);
    mooredDinghies.push({ group: dinghy, t: spec.t, lateral: spec.lat, phase: spec.phase });

    // Mooring rope from the nearest shore bollard down to the dinghy bow
    const bollard = getRiverOffset(spec.t, RIVER_HALF_WIDTH + 0.36, EMBANKMENT_Y);
    const bow = getRiverOffset(spec.t, spec.lat, 0.42);
    const ropeMid = bollard.pos.clone().lerp(bow.pos, 0.5);
    ropeMid.y -= 0.32;
    const ropeCurve = new THREE.QuadraticBezierCurve3(bollard.pos, ropeMid, bow.pos);
    const mooringRope = tagMesh(
      new THREE.Mesh(new THREE.TubeGeometry(ropeCurve, 8, 0.028, 4, false), mats.burlapTan),
    );
    focalGroup.add(mooringRope);

    // Dark water reflection band pooling beneath each dinghy
    addRiverReflection(spec.t, spec.lat, 1.3, 4.6, mats.waterReflWarm);
  }

  // Free-floating mooring buoys drifting gently on the swell with blinking top lamps
  interface MooredBuoy {
    group: THREE.Group;
    lamp: THREE.Mesh;
    t: number;
    lateral: number;
    phase: number;
  }
  const mooredBuoys: MooredBuoy[] = [];
  const buoySpecs: Array<{ t: number; lat: number; phase: number }> = [
    { t: 0.3, lat: -2.2, phase: 0.8 },
    { t: 0.55, lat: 2.8, phase: 2.6 },
  ];
  for (const spec of buoySpecs) {
    const { group: buoy, lamp } = createMooringBuoy(mats);
    const pt = getRiverOffset(spec.t, spec.lat, 0);
    buoy.position.copy(pt.pos);
    buoy.rotation.y = pt.frame.angleY;
    focalGroup.add(buoy);
    mooredBuoys.push({ group: buoy, lamp, t: spec.t, lateral: spec.lat, phase: spec.phase });
  }

  // Thin low-lying cyan mist band hugging the near river surface
  const nearWaterMist = createHorizonMistBand(mats, 22, 3.2, 'cyan');
  const mistPt = getRiverOffset(0.1, 0, 0.75);
  nearWaterMist.position.copy(mistPt.pos);
  nearWaterMist.rotation.y = mistPt.frame.angleY;
  surroundGroup.add(nearWaterMist);

  // Slow-blinking navigation beacon on the opposite dark bank
  const bankBeacons: Array<{ mesh: THREE.Mesh; phase: number; speed: number }> = [];
  const beaconPt = getRiverOffset(0.42, -(RIVER_HALF_WIDTH + 1.1), EMBANKMENT_Y + 2.7);
  const beaconMesh = tagMesh(
    new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), mats.neonCyan),
    { isEmissive: true },
  );
  beaconMesh.position.copy(beaconPt.pos);
  beaconMesh.userData.isDynamic = true;
  surroundGroup.add(beaconMesh);
  bankBeacons.push({ mesh: beaconMesh, phase: 0.7, speed: 1.4 });

  // =========================================================================
  // 3. FOREGROUND PROPS: BOLLARDS & ROPES, PALLETS, CRATES, BANK LAMP & MOVING WORKERS
  // =========================================================================
  const bollardTs = [0.165, 0.21, 0.305, 0.39];
  const bollardPts: THREE.Vector3[] = [];
  for (const bt of bollardTs) {
    const pt = getRiverOffset(bt, RIVER_HALF_WIDTH + 0.36, EMBANKMENT_Y);
    bollardPts.push(pt.pos.clone());
    const base = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.44, 8), mats.metalPole));
    base.position.set(pt.pos.x, EMBANKMENT_Y + 0.22, pt.pos.z);
    const cap = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.1, 8), mats.metalPole));
    cap.position.set(pt.pos.x, EMBANKMENT_Y + 0.48, pt.pos.z);
    propsGroup.add(base, cap);
  }

  const addRope = (from: THREE.Vector3, to: THREE.Vector3) => {
    const mid = from.clone().lerp(to, 0.5);
    mid.y -= 0.28;
    const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
    const rope = tagMesh(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.032, 4, false), mats.awningOchre));
    propsGroup.add(rope);
  };
  addRope(
    new THREE.Vector3(bollardPts[1].x, EMBANKMENT_Y + 0.36, bollardPts[1].z),
    getRiverOffset(0.215, 6.2, 1.2).pos,
  );
  addRope(
    new THREE.Vector3(bollardPts[2].x, EMBANKMENT_Y + 0.36, bollardPts[2].z),
    getRiverOffset(0.305, 6.3, 1.2).pos,
  );

  // Foreground bank curved-arm lamp casting warm yellow glow on damp stones
  const fgLampPt = getRiverOffset(0.145, RIVER_HALF_WIDTH + 1.2, EMBANKMENT_Y);
  const fgLamp = createCurvedArmLamppost(mats);
  fgLamp.position.copy(fgLampPt.pos);
  const fgLampDir = fgLampPt.frame.right.clone().negate();
  fgLamp.rotation.y = Math.atan2(fgLampDir.x, fgLampDir.z);
  propsGroup.add(fgLamp);

  // Pallets stacked in tall piles, crates, and oil drum clusters lining the bank
  const fgPallet1 = createWoodenPallet(mats, 5);
  const p1Pt = getRiverOffset(0.115, RIVER_HALF_WIDTH + 2.5, EMBANKMENT_Y);
  fgPallet1.position.copy(p1Pt.pos);
  fgPallet1.rotation.y = p1Pt.frame.angleY + 0.18;

  const fgPallet2 = createWoodenPallet(mats, 4);
  const p1bPt = getRiverOffset(0.128, RIVER_HALF_WIDTH + 3.9, EMBANKMENT_Y);
  fgPallet2.position.copy(p1bPt.pos);
  fgPallet2.rotation.y = p1bPt.frame.angleY - 0.12;

  const fgCrates = createCrateCluster(mats, 0);
  const cPt = getRiverOffset(0.165, RIVER_HALF_WIDTH + 3.2, EMBANKMENT_Y);
  fgCrates.position.copy(cPt.pos);
  fgCrates.rotation.y = cPt.frame.angleY - 0.2;

  const midPallet = createWoodenPallet(mats, 6);
  const p2Pt = getRiverOffset(0.235, RIVER_HALF_WIDTH + 2.4, EMBANKMENT_Y);
  midPallet.position.copy(p2Pt.pos);

  // Lifebuoy rings mounted on the quay railing faces above the water
  for (const buoyT of [0.075, 0.335]) {
    const buoyPt = getRiverOffset(buoyT, RIVER_HALF_WIDTH - 0.02, EMBANKMENT_Y + 0.62);
    const buoy = createLifebuoyBlock(mats);
    buoy.position.copy(buoyPt.pos);
    buoy.rotation.y = buoyPt.frame.angleY + Math.PI / 2;
    propsGroup.add(buoy);
  }

  // Coiled mooring rope resting on the damp apron near the far bollard
  const ropePt = getRiverOffset(0.39, RIVER_HALF_WIDTH + 0.85, EMBANKMENT_Y);
  const apronRope = createCoiledRope(mats);
  apronRope.position.copy(ropePt.pos);
  apronRope.rotation.y = ropePt.frame.angleY;
  propsGroup.add(apronRope);

  // Extra crate cluster stacked beside the middle warehouse door
  const apronCrates = createCrateCluster(mats, 2);
  const acPt = getRiverOffset(0.315, RIVER_HALF_WIDTH + 3.3, EMBANKMENT_Y);
  apronCrates.position.copy(acPt.pos);
  apronCrates.rotation.y = acPt.frame.angleY + 0.16;
  propsGroup.add(apronCrates);

  // Second curved-arm quay lamp further down the apron balancing the foreground lamp
  const midLampPt = getRiverOffset(0.44, RIVER_HALF_WIDTH + 1.2, EMBANKMENT_Y);
  const midLamp = createCurvedArmLamppost(mats);
  midLamp.position.copy(midLampPt.pos);
  const midLampDir = midLampPt.frame.right.clone().negate();
  midLamp.rotation.y = Math.atan2(midLampDir.x, midLampDir.z);
  propsGroup.add(midLamp);

  // Sagging overhead power cables bridging warehouse eaves to crane masts
  const cableA = createHangingPowerCable(
    [
      getRiverOffset(0.215, RIVER_HALF_WIDTH + 6.0, EMBANKMENT_Y + 4.3).pos.x,
      EMBANKMENT_Y + 4.3,
      getRiverOffset(0.215, RIVER_HALF_WIDTH + 6.0, EMBANKMENT_Y + 4.3).pos.z,
    ],
    [crane1Pt.pos.x, EMBANKMENT_Y + 6.6, crane1Pt.pos.z],
    0.85,
    mats,
  );
  const cableB = createHangingPowerCable(
    [crane2Pt.pos.x, EMBANKMENT_Y + 6.6, crane2Pt.pos.z],
    [
      getRiverOffset(0.415, RIVER_HALF_WIDTH + 6.0, EMBANKMENT_Y + 4.3).pos.x,
      EMBANKMENT_Y + 4.3,
      getRiverOffset(0.415, RIVER_HALF_WIDTH + 6.0, EMBANKMENT_Y + 4.3).pos.z,
    ],
    0.9,
    mats,
  );
  propsGroup.add(cableA, cableB);

  // Industrial oil drum clusters lining the quay bank edge
  for (const [dt, lat, seed] of [
    [0.185, RIVER_HALF_WIDTH + 1.35, 0],
    [0.33, RIVER_HALF_WIDTH + 1.45, 1],
    [0.475, RIVER_HALF_WIDTH + 1.55, 2],
  ]) {
    const dPt = getRiverOffset(dt, lat, EMBANKMENT_Y);
    const drums = createOilDrumCluster(mats, seed);
    drums.position.copy(dPt.pos);
    drums.rotation.y = dPt.frame.angleY + seed * 0.4;
    propsGroup.add(drums);
  }
  propsGroup.add(fgPallet1, fgPallet2, fgCrates, midPallet);

  // Dedicated scale-reference worker silhouette standing calmly by the staggered shipping containers
  const containerWorker = createScalePedestrian(mats, true);
  const cwPt = getRiverOffset(0.345, RIVER_HALF_WIDTH + 3.25, EMBANKMENT_Y);
  containerWorker.position.copy(cwPt.pos);
  containerWorker.rotation.y = cwPt.frame.angleY + Math.PI * 0.72;
  propsGroup.add(containerWorker);

  // Moving Dock-Worker Silhouettes patrolling by the warehouse doors & waterfront apron
  const riverLen = riverCurve.getLength();
  interface DockWorker {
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
  const dockWorkers: DockWorker[] = [];
  for (const [t, tMin, tMax, lat, dir, speed, dark, seed] of [
    [0.215, 0.175, 0.34, RIVER_HALF_WIDTH + 2.9, 1, 1.05, true, 1.2] as const,
    [0.39, 0.28, 0.48, RIVER_HALF_WIDTH + 2.4, -1, 1.15, false, 3.6] as const,
  ]) {
    const pt = getRiverOffset(t, lat, EMBANKMENT_Y);
    const worker = createScalePedestrian(mats, dark);
    worker.position.copy(pt.pos);
    worker.rotation.y = pt.frame.angleY + (dir === 1 ? 0 : Math.PI);
    propsGroup.add(worker);
    dockWorkers.push({
      mesh: worker,
      t,
      tMin,
      tMax,
      lateral: lat,
      dir,
      speed,
      walkPhase: seed,
      seed,
    });
  }

  // =========================================================================
  // 4. DISTANT VIEW: FAR BRIDGE WITH MOVING CARS & OPPOSITE BANK SILHOUETTES
  // =========================================================================
  const bridgePt = getRiverOffset(0.59, 0, 0);
  const farBridge = createFarRiverBridge(mats);
  farBridge.position.copy(bridgePt.pos);
  farBridge.rotation.y = bridgePt.frame.angleY;
  surroundGroup.add(farBridge);

  // Moving low-poly vehicles driving across the far industrial bridge
  const bridgeVehicles: Array<{
    mesh: THREE.Group;
    x: number;
    z: number;
    dir: 1 | -1;
    speed: number;
    spin: number;
    phase: number;
  }> = [];
  for (const [startX, zOff, dir, body, phase] of [
    [-9.5, -0.85, 1, 'carBodySlate', 0.4] as const,
    [8.2, 0.85, -1, 'carBodyNavy', 2.2] as const,
  ]) {
    const car = createLowPolyCar(mats, body);
    car.scale.setScalar(0.88);
    car.position.set(startX, EMBANKMENT_Y + 2.28, zOff);
    car.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    farBridge.add(car);
    bridgeVehicles.push({ mesh: car, x: startX, z: zOff, dir, speed: 5.8, spin: 0, phase });
  }

  // Opposite left-bank tower silhouettes with sparse glowing square windows
  const oppTowers = [
    { t: 0.22, w: 10.5, d: 8.5, stories: 5, seed: 701 },
    { t: 0.34, w: 11.2, d: 9.0, stories: 7, seed: 702 },
    { t: 0.46, w: 12.0, d: 9.2, stories: 6, seed: 703 },
    { t: 0.60, w: 13.0, d: 10.0, stories: 8, seed: 704 },
    { t: 0.74, w: 14.0, d: 11.0, stories: 9, seed: 705 },
  ];
  for (const ot of oppTowers) {
    const pt = getRiverOffset(ot.t, -(RIVER_HALF_WIDTH + 3.4 + ot.d * 0.5), EMBANKMENT_Y);
    const b = createBuildingBlock(
      {
        width: ot.w,
        depth: ot.d,
        stories: ot.stories,
        roofType: ot.stories % 2 === 0 ? 'stepped' : 'flat',
        wallMatKey: ot.t > 0.4 ? 'wallDistant' : 'wallDarkC',
        seed: ot.seed,
        isDistant: true,
        hasAntenna: ot.stories >= 6,
      },
      mats,
    );
    b.position.copy(pt.pos);
    b.rotation.y = Math.atan2(pt.frame.right.x, pt.frame.right.z);
    surroundGroup.add(b);
  }

  // Far horizon silhouettes
  for (const [fx, fz, st, seed] of [
    [-20, -86, 10, 711],
    [2, -92, 11, 712],
    [24, -84, 9, 713],
  ]) {
    const t = createBuildingBlock(
      {
        width: 15,
        depth: 12,
        stories: st,
        roofType: 'stepped',
        wallMatKey: 'wallDistant',
        seed,
        isDistant: true,
        hasAntenna: true,
      },
      mats,
    );
    t.position.set(fx, 0, fz);
    surroundGroup.add(t);
  }

  // =========================================================================
  // 5. LAYERED LIGHTING RIG (60% Dark Base, 20% Warm Yellow Key, 20% Neon)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0x5b6ec0, 0x282148, 0.56);
  hemiLight.position.set(0, 40, 0);
  lightsGroup.add(hemiLight);

  // Lower raking moonlight from river side with soft feathered crane shadows on warehouse walls
  const moonLight = new THREE.DirectionalLight(0x96aef4, 0.42);
  moonLight.position.set(-28, 17, 12);
  moonLight.target.position.set(10, 2, -16);
  if (!isSoftwareGl) {
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(2048, 2048);
    moonLight.shadow.radius = 4.5;
    moonLight.shadow.camera.near = 6;
    moonLight.shadow.camera.far = 96;
    const d = 32;
    moonLight.shadow.camera.left = -d;
    moonLight.shadow.camera.right = d;
    moonLight.shadow.camera.top = d;
    moonLight.shadow.camera.bottom = -d;
    moonLight.shadow.bias = -0.0005;
    moonLight.shadow.normalBias = 0.036;
  }
  const softBounceFill = new THREE.DirectionalLight(0x6f7ed4, 0.22);
  softBounceFill.position.set(26, 16, -12);
  lightsGroup.add(moonLight, moonLight.target, softBounceFill);

  // KEY: Warm yellow from bank lamp, warehouse doorway/high windows, barge bow lamp & lighthouse top lamp
  const fgLampLightPos = fgLampPt.pos.clone().addScaledVector(fgLampDir, 1.45);
  fgLampLightPos.y = EMBANKMENT_Y + 4.9;
  const fgLampLight = new THREE.PointLight(0xffcc54, 16, 15, 1.72);
  fgLampLight.position.copy(fgLampLightPos);

  const midLampLightPos = midLampPt.pos.clone().addScaledVector(midLampDir, 1.3);
  midLampLightPos.y = EMBANKMENT_Y + 4.6;
  const midLampLight = new THREE.PointLight(0xffcc54, 12, 13, 1.74);
  midLampLight.position.copy(midLampLightPos);

  const wh1LightPos = getRiverOffset(0.215, RIVER_HALF_WIDTH + 2.4, EMBANKMENT_Y + 3.2).pos;
  const wh1Light = new THREE.PointLight(0xffba44, 18, 17, 1.7);
  wh1Light.position.copy(wh1LightPos);

  const bowLightPos = getRiverOffset(0.21, 4.4, 2.7).pos;
  const bowLight = new THREE.PointLight(0xffcb52, 18, 16, 1.7);
  bowLight.position.copy(bowLightPos);

  const lighthouseLampLight = new THREE.PointLight(0xffd268, 21, 22, 1.68);
  lighthouseLampLight.position.set(lighthousePt.pos.x, EMBANKMENT_Y + 6.1, lighthousePt.pos.z);
  lightsGroup.add(fgLampLight, midLampLight, wh1Light, bowLight, lighthouseLampLight);

  // FILL: Magenta & electric cyan crane signs and warehouse wall strips
  const crane1Light = new THREE.PointLight(0x00ecff, 12, 15, 1.75);
  crane1Light.position.copy(getRiverOffset(0.28, RIVER_HALF_WIDTH + 0.5, EMBANKMENT_Y + 5.2).pos);
  const wh3MagLight = new THREE.PointLight(0xff2aa4, 13, 16, 1.75);
  wh3MagLight.position.copy(getRiverOffset(0.415, RIVER_HALF_WIDTH + 2.2, EMBANKMENT_Y + 4.8).pos);
  const crane2MagLight = new THREE.PointLight(0xff2aa4, 11, 15, 1.75);
  crane2MagLight.position.copy(getRiverOffset(0.455, RIVER_HALF_WIDTH + 0.5, EMBANKMENT_Y + 5.2).pos);
  lightsGroup.add(crane1Light, wh3MagLight, crane2MagLight);

  // =========================================================================
  // 6. SCALE GRID & DYNAMIC-SAFE WIREFRAMES
  // =========================================================================
  const gridHelper = new THREE.GridHelper(48, 48, 0x00e8ff, 0x304075);
  gridHelper.position.set(4, EMBANKMENT_Y + 0.04, -8);
  (gridHelper.material as THREE.Material).transparent = true;
  (gridHelper.material as THREE.Material).opacity = 0.32;
  scaleGridGroup.add(gridHelper);

  const rulerBase = getRiverOffset(0.21, RIVER_HALF_WIDTH + 1.4, EMBANKMENT_Y);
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

  const update = (dt: number, elapsed: number) => {
    // 0. Drifting river current highlight ripples (water waves & neon reflection distortion run on GPU shader!)
    for (const rp of riverRipples) {
      rp.t -= rp.speed * dt;
      if (rp.t < 0.03) rp.t = 0.87;
      const rpt = getRiverOffset(rp.t, rp.lateral, 0.088);
      rp.mesh.position.copy(rpt.pos);
      rp.mesh.rotation.y = rpt.frame.angleY;
    }

    // 1. River wave heave/roll/pitch on moored barge, flag breeze & crane hook pendulum sway
    dockBarge.position.y = Math.sin(elapsed * 1.35) * 0.068;
    dockBarge.rotation.z = Math.sin(elapsed * 0.95) * 0.024;
    dockBarge.rotation.x = Math.cos(elapsed * 1.15) * 0.015;
    bargeFlag.rotation.y = 0.2 + Math.sin(elapsed * 3.1) * 0.16;
    crane1Hook.rotation.z = Math.sin(elapsed * 1.25) * 0.055;
    crane1Hook.rotation.x = Math.cos(elapsed * 0.9) * 0.032;
    crane2Hook.rotation.z = Math.sin(elapsed * 1.15 + 1.4) * 0.05;
    crane2Hook.rotation.x = Math.cos(elapsed * 0.85 + 0.7) * 0.03;

    // 1b. Cruising harbor tugboat & river launch navigating smoothly along the river with pulsing wakes
    for (const cb of cruisingBoats) {
      const ds = cb.speed * dt;
      cb.t += (ds / riverLen) * cb.dir;
      if (cb.t > cb.tMax) cb.t = cb.tMin;
      if (cb.t < cb.tMin) cb.t = cb.tMax;
      const pt = getRiverOffset(cb.t, cb.lateral, Math.sin(elapsed * 2.2 + cb.phase) * 0.06);
      cb.group.position.copy(pt.pos);
      cb.group.rotation.set(
        Math.cos(elapsed * 1.9 + cb.phase) * 0.024,
        pt.frame.angleY + (cb.dir === 1 ? 0 : Math.PI),
        Math.sin(elapsed * 1.55 + cb.phase) * 0.038,
      );
      const wakePulse = 0.92 + Math.sin(elapsed * 4.4 + cb.phase) * 0.12;
      cb.wake.scale.set(wakePulse, 1, 0.94 + Math.cos(elapsed * 3.8 + cb.phase) * 0.08);
    }

    // 1c. Moored dinghies ride the anchored swell; free buoys bob and their lamps blink
    for (const d of mooredDinghies) {
      d.group.position.y = Math.sin(elapsed * 1.25 + d.phase) * 0.05;
      d.group.rotation.z = Math.sin(elapsed * 0.95 + d.phase) * 0.03;
      d.group.rotation.x = Math.cos(elapsed * 1.1 + d.phase) * 0.02;
    }
    for (const b of mooredBuoys) {
      b.group.position.y = Math.sin(elapsed * 1.05 + b.phase) * 0.06;
      b.group.rotation.z = Math.sin(elapsed * 0.85 + b.phase) * 0.05;
      b.group.rotation.x = Math.cos(elapsed * 0.75 + b.phase) * 0.04;
      const blink = Math.max(0, Math.sin(elapsed * 2.2 + b.phase));
      b.lamp.scale.setScalar(0.75 + blink * 0.55);
    }
    for (const bc of bankBeacons) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * bc.speed * 2 + bc.phase);
      bc.mesh.scale.setScalar(0.7 + pulse * 0.5);
    }

    // Standing worker silhouette by the containers (gentle idle glance)
    animatePedestrianRig(containerWorker, 0, 0, elapsed, 0.9);

    // 2. Dock workers walking along the warehouse quay apron
    for (const w of dockWorkers) {
      const ds = w.speed * dt;
      w.t += (ds / riverLen) * w.dir;
      if (w.t >= w.tMax) {
        w.t = w.tMax;
        w.dir = -1;
      } else if (w.t <= w.tMin) {
        w.t = w.tMin;
        w.dir = 1;
      }
      const pt = getRiverOffset(w.t, w.lateral, EMBANKMENT_Y);
      w.mesh.position.copy(pt.pos);
      w.mesh.rotation.y = pt.frame.angleY + (w.dir === 1 ? 0 : Math.PI);
      w.walkPhase += ds * 5.2;
      animatePedestrianRig(w.mesh, w.walkPhase, 1, elapsed, w.seed);
    }

    // 3. Vehicles crossing the far industrial bridge
    const bridgeHalf = RIVER_HALF_WIDTH + 3.2;
    for (const bv of bridgeVehicles) {
      const ds = bv.speed * dt;
      bv.x += ds * bv.dir;
      if (bv.x > bridgeHalf) bv.x = -bridgeHalf;
      if (bv.x < -bridgeHalf) bv.x = bridgeHalf;
      bv.mesh.position.x = bv.x;
      bv.spin += ds / 0.3;
      animateCarRig(bv.mesh, bv.spin, elapsed, bv.phase);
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
    nightFogDensity: 0.0122,
    bloomStrength: 0.3,
    bloomThreshold: 0.94,
  };
}
