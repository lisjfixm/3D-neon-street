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

const RAILING_HEIGHT = 1.02;
const BAR_COUNTER_HEIGHT = 1.04; // Chest height relative to 1.24m adult figure

function buildSkybarSky(mats: SceneMaterialLibrary): THREE.Group {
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
        float h = normalize(vWorldPos).y;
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

  const starCount = 54;
  const starGeo = new THREE.OctahedronGeometry(0.42, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xe3ecff, fog: false });
  mats.allMaterials.push(starMat);

  const starMesh = new THREE.InstancedMesh(starGeo, starMat, starCount);
  starMesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < starCount; i++) {
    const angle = ((i * 137.508 + 14) % 360) * (Math.PI / 180);
    const elev = 0.2 + (((i * 37) % 100) / 100) * 0.56;
    const dist = 175;
    const horiz = Math.cos(elev) * dist;
    dummy.position.set(Math.cos(angle) * horiz, Math.sin(elev) * dist, Math.sin(angle) * horiz);
    dummy.rotation.set(i * 0.6, i * 1.0, 0);
    const s = i % 6 === 0 ? 1.45 : 0.78;
    dummy.scale.set(s, s * 1.35, s);
    dummy.updateMatrix();
    starMesh.setMatrixAt(i, dummy.matrix);
    c.setHex(i % 7 === 0 ? 0xffd0ee : i % 5 === 0 ? 0x9ef5ff : 0xdfe8ff);
    starMesh.setColorAt(i, c);
  }
  starMesh.instanceMatrix.needsUpdate = true;
  if (starMesh.instanceColor) starMesh.instanceColor.needsUpdate = true;
  starMesh.computeBoundingSphere();
  tagMesh(starMesh as unknown as THREE.Mesh, { isSky: true });
  skyGroup.add(starMesh);

  addSkyMoonCloudsBirds(skyGroup, mats, {
    moonPos: [44, 60, -135],
    moonRadius: 5.2,
    includeBirds: false,
  });

  return skyGroup;
}

/**
 * Warm string light catenary run.
 */
function createStringLightSpan(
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
  addDualTierCurvedMesh(
    group,
    new THREE.TubeGeometry(curve, 10, 0.018, 4, false),
    new THREE.TubeGeometry(curve, 28, 0.018, 12, false),
    mats.metalPole,
  );

  const bulbGeo = new THREE.OctahedronGeometry(0.08, 0);
  for (let i = 1; i <= bulbCount; i++) {
    const pt = curve.getPoint(i / (bulbCount + 1));
    const bulb = tagMesh(new THREE.Mesh(bulbGeo, mats.neonYellow), { isEmissive: true });
    bulb.position.set(pt.x, pt.y - 0.065, pt.z);
    group.add(bulb);
  }
  return group;
}

/**
 * Low-poly high bar stool (seat at adult waist height ~0.72m).
 */
function createHighStool(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.22, 0.2, 0.075, 8),
    new THREE.CylinderGeometry(0.22, 0.2, 0.075, 28),
    mats.woodBrown,
    { position: [0, 0.72, 0], castShadow: true },
  );

  for (const [lx, lz] of [
    [-0.14, -0.14],
    [0.14, -0.14],
    [-0.14, 0.14],
    [0.14, 0.14],
  ]) {
    const leg = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 0.04), mats.metalPole));
    leg.position.set(lx, 0.36, lz);
    group.add(leg);
  }
  addDualTierCurvedMesh(
    group,
    new THREE.TorusGeometry(0.18, 0.02, 4, 8),
    new THREE.TorusGeometry(0.18, 0.02, 14, 32),
    mats.metalPole,
    { position: [0, 0.26, 0], rotation: [Math.PI / 2, 0, 0] },
  );
  addContactShadow(group, mats, 0.62, 0.62, 0.012);
  return group;
}

/**
 * Small simplified drink blocks & cups for tables and bar counter.
 */
function createDrinkCluster(mats: SceneMaterialLibrary, seed = 0): THREE.Group {
  const group = new THREE.Group();
  const cupColors = [mats.neonCyan, mats.neonMagenta, mats.neonYellow, mats.awningOchre];
  const count = 3;
  for (let i = 0; i < count; i++) {
    const angle = i * 2.1 + seed;
    const r = 0.12 + (i % 2) * 0.06;
    const mat = cupColors[(i + seed) % cupColors.length];
    const isTall = i === 0;
    const cupTopR = isTall ? 0.042 : 0.048;
    const cupH = isTall ? 0.16 : 0.11;
    addDualTierCurvedMesh(
      group,
      new THREE.CylinderGeometry(cupTopR, 0.036, cupH, 6),
      new THREE.CylinderGeometry(cupTopR, 0.036, cupH, 24),
      mat,
      {
        position: [Math.cos(angle) * r, isTall ? 0.08 : 0.055, Math.sin(angle) * r],
        isEmissive: i < 2,
      },
    );
  }
  return group;
}

/**
 * Focal Point: Semi-Open Rooftop Bar, Long Counter (~chest height 1.04m),
 * Stepped Bottle Rack with Rows of Colored Bottle Blocks, Sloped Canopy with Neon Trim,
 * Warm Hanging Lamps, and Speaker Blocks.
 */
function createSemiOpenSkybar(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const barLen = 6.8;
  const canopyW = 7.6;
  const canopyD = 4.6;
  const colH = 2.95; // Opening height well above 1.24m adult head

  // 1. Raised low-poly dark timber bar deck
  const deck = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(canopyW + 0.4, 0.14, canopyD + 0.6, 0.04), mats.rooftopWallDark),
  );
  deck.receiveShadow = true;
  group.add(deck);

  // 2. Four dark metal canopy columns + sloped low-poly roof
  const colPositions: [number, number][] = [
    [-canopyW * 0.46, -canopyD * 0.46],
    [canopyW * 0.46, -canopyD * 0.46],
    [-canopyW * 0.46, canopyD * 0.46],
    [canopyW * 0.46, canopyD * 0.46],
  ];
  for (const [cx, cz] of colPositions) {
    const col = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, colH, 0.22), mats.metalPole));
    col.position.set(cx, 0.14 + colH * 0.5, cz);
    col.castShadow = true;
    group.add(col);
  }

  const roof = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(canopyW + 0.7, 0.24, canopyD + 0.7, 0.06), mats.roofDark),
  );
  roof.position.set(0, 0.14 + colH + 0.1, 0);
  roof.rotation.x = -0.1; // Gentle slope toward rear
  roof.castShadow = true;
  group.add(roof);

  // Magenta & Electric Cyan neon strips wrapping the canopy edge
  const frontCyan = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(canopyW + 0.72, 0.1, 0.12), mats.neonCyan),
    { isEmissive: true },
  );
  frontCyan.position.set(0, 0.14 + colH + 0.34, canopyD * 0.5 + 0.36);
  const sideMagL = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, canopyD + 0.65), mats.neonMagenta),
    { isEmissive: true },
  );
  sideMagL.position.set(-(canopyW * 0.5 + 0.36), 0.14 + colH + 0.14, 0);
  sideMagL.rotation.x = -0.1;
  const sideMagR = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, canopyD + 0.65), mats.neonMagenta),
    { isEmissive: true },
  );
  sideMagR.position.set(canopyW * 0.5 + 0.36, 0.14 + colH + 0.14, 0);
  sideMagR.rotation.x = -0.1;
  group.add(frontCyan, sideMagL, sideMagR);

  // Abstract glowing geometric neon sign color block mounted atop the canopy front (NO text!)
  const signBack = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.92, 0.16), mats.wallForeground));
  signBack.position.set(0, 0.14 + colH + 0.85, canopyD * 0.45);
  const signBlockA = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.24, 0.2), mats.neonMagenta), {
    isEmissive: true,
  });
  signBlockA.position.set(-0.22, 0.14 + colH + 1.0, canopyD * 0.46);
  const signBlockB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 0.2), mats.neonCyan), {
    isEmissive: true,
  });
  signBlockB.position.set(0.55, 0.14 + colH + 0.68, canopyD * 0.46);
  group.add(signBack, signBlockA, signBlockB);

  // 3. Long Dark Bar Counter (chest height 1.04m) + wooden top + subtle warm under-strip
  const counterBase = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(barLen, BAR_COUNTER_HEIGHT - 0.08, 0.82, 0.05), mats.wallDarkC),
  );
  counterBase.position.set(0, 0.14, 1.05);
  counterBase.castShadow = true;
  counterBase.receiveShadow = true;
  const counterTop = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(barLen + 0.24, 0.1, 1.02, 0.03), mats.woodBrown),
  );
  counterTop.position.set(0, 0.14 + BAR_COUNTER_HEIGHT - 0.1, 1.05);
  counterTop.castShadow = true;
  const underGlow = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(barLen - 0.25, 0.06, 0.08), mats.neonYellow),
    { isEmissive: true },
  );
  underGlow.position.set(0, 0.14 + BAR_COUNTER_HEIGHT - 0.18, 1.48);
  group.add(counterBase, counterTop, underGlow);

  // Drink clusters & small glowing table lamp on bar counter
  for (const [dx, seed] of [
    [-2.1, 1],
    [0.5, 2],
    [2.3, 3],
  ]) {
    const drinks = createDrinkCluster(mats, seed);
    drinks.position.set(dx, 0.14 + BAR_COUNTER_HEIGHT, 1.12);
    group.add(drinks);
  }

  // 4. Back Bar Wall: Full Neon Sign Block (ZERO text) & 4 Dense Layered Bottle Rows
  const backWall = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(barLen - 0.1, 2.75, 0.56, 0.06), mats.wallDarkB),
  );
  backWall.position.set(0, 0.14, -1.65);
  backWall.castShadow = true;
  group.add(backWall);

  // Full-width abstract geometric neon sign block mounted on the upper bar back wall (zero legible text)
  const wallSignFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(barLen - 0.55, 0.72, 0.12), mats.wallForeground));
  wallSignFrame.position.set(0, 2.46, -1.33);
  const signFrameTop = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(barLen - 0.65, 0.075, 0.16), mats.neonCyan), {
    isEmissive: true,
  });
  signFrameTop.position.set(0, 2.78, -1.32);
  const signFrameBot = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(barLen - 0.65, 0.075, 0.16), mats.neonMagenta), {
    isEmissive: true,
  });
  signFrameBot.position.set(0, 2.14, -1.32);
  const wallNeonLeft = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.24, 0.18), mats.neonMagenta), {
    isEmissive: true,
  });
  wallNeonLeft.position.set(-1.65, 2.48, -1.31);
  const wallNeonCenter = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.34, 0.18), mats.neonYellow), {
    isEmissive: true,
  });
  wallNeonCenter.position.set(0.05, 2.48, -1.31);
  const wallNeonRight = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.22, 0.18), mats.neonCyan), {
    isEmissive: true,
  });
  wallNeonRight.position.set(1.7, 2.48, -1.31);
  group.add(wallSignFrame, signFrameTop, signFrameBot, wallNeonLeft, wallNeonCenter, wallNeonRight);

  // Warm backlit stepped shelf panel
  const rackBackGlow = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(barLen - 0.72, 1.38, 0.08), mats.kioskGlow),
    { isEmissive: true },
  );
  rackBackGlow.position.set(0, 1.42, -1.35);
  group.add(rackBackGlow);

  const bottleMats = [
    mats.neonCyan,
    mats.awningOchre,
    mats.neonMagenta,
    mats.containerTeal,
    mats.neonYellow,
    mats.containerRust,
    mats.ceramicCream,
  ];
  // 4 layered staggered bottle rows (stepped depth + double rows on lower tiers)
  for (let row = 0; row < 4; row++) {
    const sy = 0.88 + row * 0.34;
    const shelfZ = -1.16 - row * 0.055;
    const shelf = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(barLen - 0.65, 0.05, 0.36), mats.woodBrown));
    shelf.position.set(0, sy, shelfZ);
    group.add(shelf);

    // Front & back staggered bottle blocks per shelf
    const count = 15;
    for (let i = 0; i < count; i++) {
      if ((i + row * 3) % 7 === 0) continue;
      const bx = -2.75 + (i / (count - 1)) * 5.5;
      const bH = 0.17 + ((i * 7 + row * 5) % 4) * 0.036;
      const bMat = bottleMats[(i + row * 2) % bottleMats.length];
      const zOff = i % 2 === 0 ? 0.06 : -0.05;
      addDualTierCurvedMesh(
        group,
        new THREE.CylinderGeometry(0.032, 0.044, bH, 6),
        new THREE.CylinderGeometry(0.032, 0.044, bH, 24),
        bMat,
        {
          position: [bx, sy + 0.025 + bH * 0.5, shelfZ + zOff],
          isEmissive: bMat === mats.neonCyan || bMat === mats.neonMagenta || bMat === mats.neonYellow,
        },
      );
    }
  }

  // 5. Three Warm Yellow Hanging Pendant Lamps inside the bar canopy
  for (const lx of [-2.1, 0, 2.1]) {
    addDualTierCurvedMesh(
      group,
      new THREE.CylinderGeometry(0.015, 0.015, 0.65, 4),
      new THREE.CylinderGeometry(0.015, 0.015, 0.65, 16),
      mats.metalPole,
      { position: [lx, 0.14 + colH - 0.26, 0.95] },
    );
    addDualTierCurvedMesh(
      group,
      new THREE.ConeGeometry(0.24, 0.18, 6),
      new THREE.ConeGeometry(0.24, 0.18, 28),
      mats.metalPole,
      { position: [lx, 0.14 + colH - 0.6, 0.95] },
    );
    const bulb = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mats.pavilionCoreGlow), {
      isEmissive: true,
    });
    bulb.position.set(lx, 0.14 + colH - 0.72, 0.95);
    group.add(bulb);
  }

  // Warm soft glow halo inside the bar
  const barHalo = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3.8), mats.haloWarm), {
    isOverlay: true,
  });
  barHalo.position.set(0, 1.9, 0.9);
  barHalo.renderOrder = 3;
  group.add(barHalo);

  // 6. Two Faceted Speaker Blocks mounted on canopy side columns
  for (const sx of [-canopyW * 0.46 + 0.28, canopyW * 0.46 - 0.28]) {
    const spk = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.46, 0.78, 0.42, 0.05), mats.wallForeground));
    spk.position.set(sx, 0.14 + colH - 0.95, canopyD * 0.34);
    addDualTierCurvedMesh(
      group,
      new THREE.CylinderGeometry(0.15, 0.15, 0.06, 8),
      new THREE.CylinderGeometry(0.15, 0.15, 0.06, 28),
      mats.ductMetal,
      { position: [sx, 0.14 + colH - 0.74, canopyD * 0.34 + 0.2], rotation: [Math.PI / 2, 0, 0] },
    );
    group.add(spk);
  }

  // 7. Row of 4 High Stools lined up in front of the bar counter
  for (const sx of [-2.3, -0.75, 0.85, 2.35]) {
    const stool = createHighStool(mats);
    stool.position.set(sx, 0, 2.15);
    group.add(stool);
  }

  return group;
}

/**
 * Foreground Long Bar Table + High Stools + Drink Blocks + Small Warm Table Lamp.
 */
function createLongBarTableSet(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const len = 3.2;
  const h = 1.02;

  const top = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(len, 0.08, 0.76, 0.03), mats.woodBrown));
  top.position.y = h - 0.04;
  top.castShadow = true;
  group.add(top);

  for (const lx of [-len * 0.44, len * 0.44]) {
    const legA = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.07), mats.metalPole));
    legA.position.set(lx, h * 0.5, -0.3);
    const legB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.07), mats.metalPole));
    legB.position.set(lx, h * 0.5, 0.3);
    const tie = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.6), mats.metalPole));
    tie.position.set(lx, 0.25, 0);
    group.add(legA, legB, tie);
  }
  const footRail = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(len - 0.3, 0.05, 0.05), mats.metalPole));
  footRail.position.set(0, 0.25, 0);
  group.add(footRail);

  // Small warm table lamp + drink blocks
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.09, 0.11, 0.08, 6),
    new THREE.CylinderGeometry(0.09, 0.11, 0.08, 24),
    mats.metalPole,
    { position: [0, h + 0.04, 0] },
  );
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.07, 0.08, 0.22, 6),
    new THREE.CylinderGeometry(0.07, 0.08, 0.22, 24),
    mats.pavilionCoreGlow,
    { position: [0, h + 0.18, 0], isEmissive: true },
  );

  const dL = createDrinkCluster(mats, 1);
  dL.position.set(-0.95, h, 0.08);
  const dR = createDrinkCluster(mats, 4);
  dR.position.set(0.95, h, -0.06);
  group.add(dL, dR);

  // 3 high stools along the table
  for (const sx of [-1.05, 0.05, 1.08]) {
    const s = createHighStool(mats);
    s.position.set(sx, 0, -0.66);
    group.add(s);
  }

  addContactShadow(group, mats, len + 0.5, 1.8, 0.014);
  return group;
}

/**
 * Low table + two waist-height folding chairs + small warm table light.
 */
function createLowTableAndFoldingChairs(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const top = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.92, 0.065, 0.92, 0.025), mats.woodBrown));
  top.position.y = 0.58;
  top.castShadow = true;
  group.add(top);
  for (const [lx, lz] of [
    [-0.36, -0.36],
    [0.36, -0.36],
    [-0.36, 0.36],
    [0.36, 0.36],
  ]) {
    const leg = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.58, 0.05), mats.metalPole));
    leg.position.set(lx, 0.29, lz);
    group.add(leg);
  }

  // Tiny warm table candle/lamp block + drinks
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.06, 0.07, 0.18, 6),
    new THREE.CylinderGeometry(0.06, 0.07, 0.18, 24),
    mats.pavilionCoreGlow,
    { position: [0, 0.69, 0], isEmissive: true },
  );
  const drinks = createDrinkCluster(mats, 2);
  drinks.position.set(0.24, 0.61, 0.16);
  group.add(drinks);

  const addFoldingChair = (cx: number, cz: number, ry: number) => {
    const ch = new THREE.Group();
    const seat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.44), mats.awningTeal));
    seat.position.y = 0.42;
    const back = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.045), mats.awningTeal));
    back.position.set(0, 0.65, -0.2);
    back.rotation.x = -0.15;
    for (const sx of [-0.21, 0.21]) {
      const l1 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.56, 0.035), mats.metalPole));
      l1.position.set(sx, 0.24, 0);
      l1.rotation.x = 0.4;
      const l2 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.72, 0.035), mats.metalPole));
      l2.position.set(sx, 0.34, -0.06);
      l2.rotation.x = -0.32;
      ch.add(l1, l2);
    }
    ch.add(seat, back);
    ch.position.set(cx, 0, cz);
    ch.rotation.y = ry;
    group.add(ch);
  };
  addFoldingChair(-0.85, 0.1, Math.PI / 2 - 0.12);
  addFoldingChair(0.85, -0.12, -Math.PI / 2 + 0.16);
  addContactShadow(group, mats, 2.3, 1.4, 0.014);
  return group;
}

/**
 * Dark green geometric shrub planter & faceted grass clumps.
 */
function createBarPlanter(mats: SceneMaterialLibrary, len: number, seed: number): THREE.Group {
  const group = new THREE.Group();
  const boxH = 0.4;
  const box = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(len, boxH, 0.64, 0.04), mats.wallForeground));
  box.castShadow = true;
  group.add(box);

  for (let i = 0; i < 4; i++) {
    const u = (i / 3) * 2 - 1;
    const geo = i % 2 === 0 ? new THREE.IcosahedronGeometry(0.24, 0) : new THREE.DodecahedronGeometry(0.2, 0);
    const shrub = tagMesh(new THREE.Mesh(geo, i % 2 === 0 ? mats.plantLeafGreen : mats.shrubDark));
    shrub.position.set(u * (len * 0.35), boxH + 0.15, ((i % 3) - 1) * 0.07);
    shrub.rotation.set(i + seed, i * 0.8, 0.2);
    shrub.castShadow = true;
    group.add(shrub);
  }
  // Low grass clump wedges
  for (let g = 0; g < 5; g++) {
    addDualTierCurvedMesh(
      group,
      new THREE.ConeGeometry(0.08, 0.36, 4),
      new THREE.ConeGeometry(0.08, 0.36, 16),
      mats.shrubTeal,
      {
        position: [-len * 0.32 + g * (len * 0.16), boxH + 0.14, 0.14],
        rotation: [0, 0, (g % 2 === 0 ? 1 : -1) * 0.24],
      },
    );
  }
  addContactShadow(group, mats, len + 0.25, 0.9, 0.014);
  return group;
}

/**
 * Tall architectural terrace-edge planter box with faceted dark-green shrubs & vertical fronds.
 */
function createTallTerracePlanter(mats: SceneMaterialLibrary, seed: number): THREE.Group {
  const group = new THREE.Group();
  const potH = 1.04;
  const pot = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.76, potH, 0.76, 0.04), mats.wallForeground));
  pot.castShadow = true;
  const rim = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.84), mats.metalPole));
  rim.position.y = potH + 0.02;
  group.add(pot, rim);

  // Tall faceted shrubs + spiky architectural fronds
  const core = tagMesh(new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 0), mats.plantLeafGreen));
  core.position.set(0, potH + 0.32, 0);
  core.rotation.set(seed * 0.7, seed * 1.1, 0.2);
  core.castShadow = true;
  group.add(core);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + seed * 0.4;
    const frondH = 0.74 + (i % 2) * 0.22;
    addDualTierCurvedMesh(
      group,
      new THREE.ConeGeometry(0.11, frondH, 4),
      new THREE.ConeGeometry(0.11, frondH, 16),
      i % 2 === 0 ? mats.shrubTeal : mats.shrubDark,
      {
        position: [Math.cos(a) * 0.18, potH + 0.44, Math.sin(a) * 0.18],
        rotation: [Math.sin(a) * 0.34, 0, -Math.cos(a) * 0.34],
      },
    );
  }
  addContactShadow(group, mats, 1.05, 1.05, 0.014);
  return group;
}

/**
 * Low-poly hanging pod chair suspended from a curved dark metal stand (optional seated guest silhouette).
 */
function createHangingChair(
  mats: SceneMaterialLibrary,
  withSeatedGuest = false,
): { group: THREE.Group; pod: THREE.Group; seatedGuest?: THREE.Group } {
  const group = new THREE.Group();
  // Circular dark metal base + curved C-arm stand
  addDualTierCurvedMesh(
    group,
    new THREE.TorusGeometry(0.56, 0.045, 5, 10),
    new THREE.TorusGeometry(0.56, 0.045, 16, 36),
    mats.metalPole,
    { position: [0, 0.045, 0], rotation: [Math.PI / 2, 0, 0] },
  );
  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.05, -0.54),
    new THREE.Vector3(0, 0.95, -0.74),
    new THREE.Vector3(0, 1.82, -0.54),
    new THREE.Vector3(0, 2.08, 0.04),
  ]);
  addDualTierCurvedMesh(
    group,
    new THREE.TubeGeometry(spineCurve, 12, 0.045, 6, false),
    new THREE.TubeGeometry(spineCurve, 36, 0.045, 18, false),
    mats.metalPole,
    { castShadow: true },
  );

  // Dynamic swaying hanging chair pod
  const pod = new THREE.Group();
  pod.userData.isDynamic = true;
  pod.position.set(0, 2.05, 0.04);

  addDualTierCurvedMesh(
    pod,
    new THREE.CylinderGeometry(0.02, 0.02, 0.46, 5),
    new THREE.CylinderGeometry(0.02, 0.02, 0.46, 20),
    mats.metalPole,
    { position: [0, -0.23, 0] },
  );
  // Faceted egg-pod basket (back shell, seat bowl, side arms, top arch)
  const seatPan = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.86, 0.14, 0.78, 0.05), mats.woodBrown));
  seatPan.position.set(0, -1.52, 0.02);
  seatPan.castShadow = true;
  const backShell = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.92, 1.06, 0.16, 0.06), mats.woodBrown));
  backShell.position.set(0, -1.46, -0.34);
  backShell.rotation.x = -0.14;
  backShell.castShadow = true;
  const topHood = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.84, 0.14, 0.68, 0.05), mats.woodBrown));
  topHood.position.set(0, -0.52, -0.06);
  for (const sx of [-0.42, 0.42]) {
    const sideRib = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.96, 0.52), mats.woodBrown));
    sideRib.position.set(sx, -0.96, -0.06);
    pod.add(sideRib);
  }
  const cushion = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.74, 0.14, 0.68, 0.05), mats.sofaPlum));
  cushion.position.set(0, -1.39, 0.04);
  const pillow = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.68, 0.44, 0.16, 0.05), mats.sofaPlum));
  pillow.position.set(0, -1.32, -0.2);
  pillow.rotation.x = -0.18;
  pod.add(seatPan, backShell, topHood, cushion, pillow);

  let seatedGuest: THREE.Group | undefined;
  if (withSeatedGuest) {
    seatedGuest = createScalePedestrian(mats, false);
    // Seat hips squarely on the cushion & pose legs forward
    seatedGuest.position.set(0, -1.66, 0.08);
    const rig = seatedGuest.userData.pedRig as PedestrianRig | undefined;
    if (rig) {
      rig.legL.rotation.x = -1.25;
      rig.legR.rotation.x = -1.18;
      rig.armL.rotation.x = -0.42;
      rig.armR.rotation.x = -0.48;
      rig.upperBody.rotation.x = -0.1;
    }
    pod.add(seatedGuest);
  }

  group.add(pod);
  addContactShadow(group, mats, 1.35, 1.35, 0.014);
  return { group, pod, seatedGuest };
}

/**
 * Round high cocktail table with drinks + optional tabletop warm lamp.
 */
function createHighCocktailTable(mats: SceneMaterialLibrary, seed: number): THREE.Group {
  const group = new THREE.Group();
  const h = 1.02;
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.32, 0.36, 0.06, 8),
    new THREE.CylinderGeometry(0.32, 0.36, 0.06, 28),
    mats.metalPole,
    { position: [0, 0.03, 0] },
  );
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.055, 0.065, h - 0.08, 6),
    new THREE.CylinderGeometry(0.055, 0.065, h - 0.08, 24),
    mats.metalPole,
    { position: [0, h * 0.5, 0] },
  );
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.46, 0.44, 0.07, 8),
    new THREE.CylinderGeometry(0.46, 0.44, 0.07, 28),
    mats.woodBrown,
    { position: [0, h - 0.035, 0], castShadow: true },
  );
  const drinks = createDrinkCluster(mats, seed);
  drinks.position.set(0.08, h, 0.04);
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.05, 0.055, 0.14, 6),
    new THREE.CylinderGeometry(0.05, 0.055, 0.14, 24),
    mats.pavilionCoreGlow,
    { position: [-0.14, h + 0.07, -0.06], isEmissive: true },
  );
  group.add(drinks);
  addContactShadow(group, mats, 1.0, 1.0, 0.014);
  return group;
}

/**
 * Faceted metallic champagne bucket block on a slim stand with ice block & tilted bottle.
 */
function createChampagneBucketStand(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.2, 0.24, 0.05, 8),
    new THREE.CylinderGeometry(0.2, 0.24, 0.05, 28),
    mats.metalPole,
    { position: [0, 0.025, 0] },
  );
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.03, 0.035, 0.68, 6),
    new THREE.CylinderGeometry(0.03, 0.035, 0.68, 24),
    mats.metalPole,
    { position: [0, 0.36, 0] },
  );
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.18, 0.13, 0.32, 8),
    new THREE.CylinderGeometry(0.18, 0.13, 0.32, 28),
    mats.ductMetal,
    { position: [0, 0.84, 0], castShadow: true },
  );
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.16, 0.16, 0.06, 8),
    new THREE.CylinderGeometry(0.16, 0.16, 0.06, 28),
    mats.windowColdWhite,
    { position: [0, 0.99, 0], isEmissive: true },
  );
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.028, 0.052, 0.36, 6),
    new THREE.CylinderGeometry(0.028, 0.052, 0.36, 24),
    mats.plantLeafGreen,
    { position: [0.04, 1.08, 0.02], rotation: [0, 0, -0.34] },
  );
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.03, 0.032, 0.09, 6),
    new THREE.CylinderGeometry(0.03, 0.032, 0.09, 24),
    mats.neonYellow,
    { position: [0.09, 1.22, 0.02], rotation: [0, 0, -0.34], isEmissive: true },
  );
  addContactShadow(group, mats, 0.62, 0.62, 0.014);
  return group;
}

/**
 * Corner low-poly small stage with steps, edge light strip & stacked PA speaker blocks.
 */
function createCornerStageAndSpeakers(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  // Main corner stage deck
  const deck = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(3.2, 0.42, 2.8, 0.04), mats.rooftopWallDark));
  deck.receiveShadow = true;
  deck.castShadow = true;
  const edgeGlow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.055, 0.07), mats.neonMagenta), {
    isEmissive: true,
  });
  edgeGlow.position.set(0, 0.37, 1.41);
  // Two wide low-poly wooden stage steps stepping down on the front-right side
  const step1 = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(2.1, 0.24, 0.46, 0.03), mats.woodBrown));
  step1.position.set(0.25, 0, 1.63);
  const step2 = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(2.1, 0.12, 0.46, 0.03), mats.woodBrown));
  step2.position.set(0.25, 0, 2.08);
  group.add(deck, edgeGlow, step1, step2);

  // Stacked PA Speaker tower + angled floor monitor block
  const sub = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.76, 0.84, 0.64, 0.04), mats.wallForeground));
  sub.position.set(-1.02, 0.42, -0.65);
  sub.castShadow = true;
  const topSpk = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.62, 0.88, 0.52, 0.04), mats.wallDarkC));
  topSpk.position.set(-1.02, 1.26, -0.68);
  topSpk.castShadow = true;
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.22, 0.22, 0.06, 8),
    new THREE.CylinderGeometry(0.22, 0.22, 0.06, 28),
    mats.ductMetal,
    { position: [-1.02, 0.84, -0.32], rotation: [Math.PI / 2, 0, 0] },
  );
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.18, 0.18, 0.06, 8),
    new THREE.CylinderGeometry(0.18, 0.18, 0.06, 28),
    mats.ductMetal,
    { position: [-1.02, 1.62, -0.4], rotation: [Math.PI / 2, 0, 0] },
  );
  const monitor = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.68, 0.34, 0.46, 0.04), mats.wallForeground));
  monitor.position.set(0.95, 0.42, 0.68);
  monitor.rotation.y = -0.45;
  // Slim mic stand on the corner stage
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.18, 0.2, 0.04, 6),
    new THREE.CylinderGeometry(0.18, 0.2, 0.04, 24),
    mats.metalPole,
    { position: [0.2, 0.44, -0.1] },
  );
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.02, 0.025, 1.28, 5),
    new THREE.CylinderGeometry(0.02, 0.025, 1.28, 20),
    mats.metalPole,
    { position: [0.2, 1.08, -0.1] },
  );
  group.add(sub, topSpk, monitor);
  return group;
}

/**
 * Small chalkboard sign hanging by the railing with abstract chalk strokes (strictly ZERO text).
 */
function createRailingChalkboard(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const frame = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.96, 0.72, 0.08, 0.02), mats.woodBrown));
  frame.position.y = -0.36;
  const board = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.6, 0.095), mats.slateBoard));
  // Hanging cords hooking onto the top railing
  for (const cx of [-0.34, 0.34]) {
    addDualTierCurvedMesh(
      group,
      new THREE.CylinderGeometry(0.012, 0.012, 0.24, 4),
      new THREE.CylinderGeometry(0.012, 0.012, 0.24, 16),
      mats.metalPole,
      { position: [cx, 0.44, 0] },
    );
  }
  // Abstract geometric chalk marks & cup emblem (zero legible text)
  const lineA = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.045, 0.11), mats.ceramicCream));
  lineA.position.set(-0.04, 0.14, 0);
  const lineB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.035, 0.11), mats.ceramicCream));
  lineB.position.set(-0.1, 0.0, 0);
  const lineC = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.035, 0.11), mats.ceramicCream));
  lineC.position.set(-0.05, -0.14, 0);
  const accentDot = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.11), mats.neonCyan), {
    isEmissive: true,
  });
  accentDot.position.set(0.28, -0.02, 0);
  group.add(frame, board, lineA, lineB, lineC, accentDot);
  return group;
}

/**
 * Warm hanging pendant light suspended from a slim railing bracket.
 */
function createRailingPendantLight(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const arm = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.62), mats.metalPole));
  arm.position.set(0, 2.38, 0.28);
  addDualTierCurvedMesh(
    group,
    new THREE.CylinderGeometry(0.012, 0.012, 0.48, 4),
    new THREE.CylinderGeometry(0.012, 0.012, 0.48, 16),
    mats.metalPole,
    { position: [0, 2.14, 0.56] },
  );
  addDualTierCurvedMesh(
    group,
    new THREE.ConeGeometry(0.18, 0.16, 6),
    new THREE.ConeGeometry(0.18, 0.16, 28),
    mats.metalPole,
    { position: [0, 1.88, 0.56] },
  );
  const bulb = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mats.pavilionCoreGlow), {
    isEmissive: true,
  });
  bulb.position.set(0, 1.78, 0.56);
  group.add(arm, bulb);
  return group;
}

/**
 * Distant high-angle city light sea tower with rooftop machinery, AC rows, antennas & uneven windows.
 */
function createSkybarCityTower(
  mats: SceneMaterialLibrary,
  w: number,
  d: number,
  stories: number,
  seed: number,
  isOuterHaze = false,
): THREE.Group {
  const group = new THREE.Group();
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const totalH = stories * STORY_HEIGHT;
  const body = tagMesh(
    new THREE.Mesh(
      createChamferedBoxGeometry(w, totalH, d, 0.12),
      isOuterHaze ? mats.wallDistant : seed % 2 === 0 ? mats.wallDarkB : mats.wallDarkC,
    ),
  );
  group.add(body);

  // Rooftop machinery + AC row + slim antenna
  const mach = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(w * 0.4, 2.0, d * 0.38, 0.08), mats.roofDark));
  mach.position.set(-w * 0.16, totalH, -d * 0.12);
  group.add(mach);
  for (let i = 0; i < 3; i++) {
    const ac = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.68, 0.62), mats.ductMetal));
    ac.position.set(w * 0.1 + i * 1.12, totalH + 0.34, d * 0.18);
    group.add(ac);
  }
  if (stories >= 7) {
    const antH = 4.2 + rand() * 4.5;
    addDualTierCurvedMesh(
      group,
      new THREE.CylinderGeometry(0.05, 0.09, antH, 5),
      new THREE.CylinderGeometry(0.05, 0.09, antH, 24),
      mats.metalPole,
      { position: [w * 0.28, totalH + antH * 0.5, -d * 0.22] },
    );
  }

  // Warm yellow & cold white windows staggered, with some floors completely dark
  const cols = Math.max(2, Math.floor((w - 1.6) / 1.9));
  const stepX = (w - 2.0) / Math.max(1, cols - 1);
  for (let floor = 2; floor < stories; floor++) {
    if (rand() < 0.36) continue;
    const fy = floor * STORY_HEIGHT + STORY_HEIGHT * 0.5;
    for (let c = 0; c < cols; c++) {
      if (rand() > (isOuterHaze ? 0.22 : 0.38)) continue;
      const wx = cols === 1 ? 0 : -(w - 2.0) * 0.5 + c * stepX;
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
 * Builds Scene 06: Rooftop Semi-Open Bar, Long Counter & Bottle Rack, High-Stool Tables,
 * Neon-Trimmed Canopy & Railing, String Lights, Moving Bar Figures & Distant City Traffic.
 */
export function buildSkybarWorld(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'scene-skybar';

  const skyGroup = buildSkybarSky(mats);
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
  // 1. ROOFTOP DECK: MATTE DARK GRAY CONCRETE, CRACKS, PUDDLES & NEON RAILING
  // =========================================================================
  const minX = -9.6;
  const maxX = 9.6;
  const minZ = -7.4;
  const maxZ = 7.2;
  const deckW = maxX - minX;
  const deckD = maxZ - minZ;
  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;

  // Host high-rise building mass descending 7 stories into the city light sea
  const hostMass = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(deckW + 0.5, 26, deckD + 0.5, 0.16), mats.wallDarkC),
  );
  hostMass.position.set(centerX, -26, centerZ);
  groundGroup.add(hostMass);

  // Matte dark gray concrete floor slabs
  const cols = 6;
  const rows = 5;
  const slabW = (deckW - 0.6) / cols;
  const slabD = (deckD - 0.6) / rows;
  for (let ix = 0; ix < cols; ix++) {
    for (let iz = 0; iz < rows; iz++) {
      const slab = tagMesh(
        new THREE.Mesh(
          new THREE.BoxGeometry(slabW - 0.06, 0.08, slabD - 0.06),
          (ix + iz) % 2 === 0 ? mats.rooftopCement : mats.rooftopCementAlt,
        ),
      );
      slab.position.set(minX + 0.3 + (ix + 0.5) * slabW, -0.02, minZ + 0.3 + (iz + 0.5) * slabD);
      slab.receiveShadow = true;
      groundGroup.add(slab);
    }
  }

  // Distinct concrete cracks
  for (const [cx, cz, len, w, ry] of [
    [-2.6, 2.4, 2.5, 0.055, 0.32],
    [1.4, 3.6, 2.2, 0.05, -0.4],
    [-4.8, -1.2, 2.6, 0.055, -0.22],
    [5.1, 2.1, 1.9, 0.05, 0.55],
  ]) {
    const crack = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(len, 0.015, w), mats.rooftopCrack));
    crack.position.set(cx, 0.022, cz);
    crack.rotation.y = ry;
    groundGroup.add(crack);
  }

  // Small puddles on concrete reflecting bar warm lamps & neon strips
  const addPuddle = (
    x: number,
    z: number,
    rx: number,
    rz: number,
    rotY: number,
    mat1: THREE.MeshBasicMaterial,
    mat2?: THREE.MeshBasicMaterial,
  ) => {
    const shape = new THREE.Shape();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const jitter = 0.86 + ((i * 17) % 5) * 0.05;
      const px = Math.cos(a) * rx * jitter;
      const pz = Math.sin(a) * rz * jitter;
      if (i === 0) shape.moveTo(px, pz);
      else shape.lineTo(px, pz);
    }
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    const p = tagMesh(new THREE.Mesh(geo, mats.puddleSurface), { isReflection: true });
    p.position.set(x, 0.025, z);
    p.rotation.y = rotY;
    const b1 = tagMesh(
      new THREE.Mesh(new THREE.PlaneGeometry(rx * 1.15, rz * 1.5, 4, 8).rotateX(-Math.PI / 2), mat1),
      { isReflection: true },
    );
    b1.position.set(x, 0.032, z);
    b1.rotation.y = rotY + 0.25;
    b1.renderOrder = 2;
    groundGroup.add(p, b1);
    if (mat2) {
      const b2 = tagMesh(
        new THREE.Mesh(new THREE.PlaneGeometry(rx * 0.65, rz * 1.05, 4, 6).rotateX(-Math.PI / 2), mat2),
        { isReflection: true },
      );
      b2.position.set(x - rx * 0.18, 0.035, z + rz * 0.12);
      b2.rotation.y = rotY + 0.25;
      b2.renderOrder = 2;
      groundGroup.add(b2);
    }
  };
  addPuddle(-0.4, 2.2, 1.5, 1.05, -0.2, mats.reflWarm, mats.reflCyan);
  addPuddle(-3.6, 3.2, 1.25, 0.9, 0.3, mats.reflMagenta, mats.reflWarm);
  addPuddle(3.6, 3.8, 1.3, 0.85, -0.15, mats.reflCyan, mats.reflMagenta);
  addPuddle(-2.8, -2.6, 1.2, 0.9, 0.4, mats.reflCyan, mats.reflPurple);

  // Geometric Rug Color Block beneath the lounge seating area
  const rugGroup = new THREE.Group();
  rugGroup.position.set(-4.95, 0.026, 0.15);
  rugGroup.rotation.y = 0.12;
  const rugBase = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.024, 3.7), mats.sofaPlum));
  rugBase.receiveShadow = true;
  const rugBorder = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.028, 3.3), mats.awningViolet));
  const rugStripeA = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.032, 0.22), mats.awningOchre));
  rugStripeA.position.z = -1.2;
  const rugStripeB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.032, 0.22), mats.awningOchre));
  rugStripeB.position.z = 1.2;
  const rugCenter = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.032, 1.45), mats.awningTeal));
  rugGroup.add(rugBase, rugBorder, rugStripeA, rugStripeB, rugCenter);
  groundGroup.add(rugGroup);

  // Slim Emissive Floor Light Strips bordering the terrace walkways & bar deck
  const floorStripSpecs: Array<[number, number, number, number, THREE.MeshStandardMaterial]> = [
    [-1.3, 1.9, 0.08, 7.6, mats.neonCyan],
    [1.8, 4.9, 6.4, 0.08, mats.neonMagenta],
    [-2.4, -3.5, 5.2, 0.08, mats.neonCyan],
    [6.4, 1.2, 0.08, 6.2, mats.neonMagenta],
  ];
  for (const [fx, fz, fw, fd, fMat] of floorStripSpecs) {
    const fStrip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(fw, 0.028, fd), fMat), {
      isEmissive: true,
    });
    fStrip.position.set(fx, 0.034, fz);
    groundGroup.add(fStrip);
  }

  // Perimeter dark metal railing with electric cyan & magenta neon edge strips + warm string lights
  const addRailRun = (
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    neonMat: THREE.MeshStandardMaterial | null,
    isDarkFg: boolean,
  ) => {
    const dir = p2.clone().sub(p1);
    const len = dir.length();
    const angle = Math.atan2(dir.x, dir.z);
    const mid = p1.clone().lerp(p2, 0.5);

    const railGroup = new THREE.Group();
    railGroup.position.copy(mid);
    railGroup.rotation.y = angle;

    const curb = tagMesh(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.34, len),
        isDarkFg ? mats.wallForeground : mats.rooftopWallDark,
      ),
    );
    curb.position.y = 0.17;
    const topRail = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, len), mats.metalPole));
    topRail.position.y = RAILING_HEIGHT;
    const midRail = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, len), mats.metalPole));
    midRail.position.y = 0.64;
    railGroup.add(curb, topRail, midRail);

    const postCount = Math.max(2, Math.round(len / 2.2));
    for (let i = 0; i <= postCount; i++) {
      const pz = -len * 0.5 + (i / postCount) * len;
      const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.09, RAILING_HEIGHT, 0.09), mats.metalPole));
      post.position.set(0, RAILING_HEIGHT * 0.5, pz);
      railGroup.add(post);
    }

    if (neonMat) {
      const strip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, len - 0.3), neonMat), {
        isEmissive: true,
      });
      strip.position.y = RAILING_HEIGHT - 0.12;
      railGroup.add(strip);
    }

    groundGroup.add(railGroup);
  };

  addRailRun(new THREE.Vector3(minX, 0, maxZ), new THREE.Vector3(maxX, 0, maxZ), mats.neonMagenta, true);
  addRailRun(new THREE.Vector3(minX, 0, maxZ), new THREE.Vector3(minX, 0, minZ), mats.neonCyan, true);
  addRailRun(new THREE.Vector3(minX, 0, minZ), new THREE.Vector3(maxX, 0, minZ), mats.neonCyan, false);
  addRailRun(new THREE.Vector3(maxX, 0, maxZ), new THREE.Vector3(maxX, 0, minZ), mats.neonMagenta, false);

  // Railing warm string light poles & catenary runs along foreground-left & far skyline edge
  const stringPoles: [number, number][] = [
    [minX + 0.15, maxZ - 0.15],
    [minX + 0.15, 0.5],
    [minX + 0.15, minZ + 0.15],
    [-1.5, minZ + 0.15],
    [maxX - 0.15, minZ + 0.15],
    [maxX - 0.15, maxZ - 0.15],
  ];
  for (const [px, pz] of stringPoles) {
    addDualTierCurvedMesh(
      groundGroup,
      new THREE.CylinderGeometry(0.04, 0.05, 2.45, 6),
      new THREE.CylinderGeometry(0.04, 0.05, 2.45, 24),
      mats.metalPole,
      { position: [px, 1.22, pz] },
    );
  }
  focalGroup.add(
    createStringLightSpan(
      new THREE.Vector3(minX + 0.15, 2.38, maxZ - 0.15),
      new THREE.Vector3(minX + 0.15, 2.38, 0.5),
      0.28,
      6,
      mats,
    ),
    createStringLightSpan(
      new THREE.Vector3(minX + 0.15, 2.38, 0.5),
      new THREE.Vector3(minX + 0.15, 2.38, minZ + 0.15),
      0.3,
      7,
      mats,
    ),
    createStringLightSpan(
      new THREE.Vector3(minX + 0.15, 2.38, minZ + 0.15),
      new THREE.Vector3(-1.5, 2.38, minZ + 0.15),
      0.32,
      7,
      mats,
    ),
    createStringLightSpan(
      new THREE.Vector3(-1.5, 2.38, minZ + 0.15),
      new THREE.Vector3(maxX - 0.15, 2.38, minZ + 0.15),
      0.34,
      8,
      mats,
    ),
  );

  // Hanging warm pendant lights suspended along the railing poles
  for (const [px, pz, ry] of [
    [minX + 0.15, 3.6, Math.PI / 2],
    [minX + 0.15, -1.8, Math.PI / 2],
    [-4.8, minZ + 0.15, 0],
    [2.6, minZ + 0.15, 0],
    [maxX - 0.15, 3.2, -Math.PI / 2],
  ]) {
    const pendant = createRailingPendantLight(mats);
    pendant.position.set(px, 0, pz);
    pendant.rotation.y = ry;
    focalGroup.add(pendant);
  }

  // Small chalkboard sign hanging by the front-left railing (abstract chalk marks, ZERO text)
  const chalkboard = createRailingChalkboard(mats);
  chalkboard.position.set(minX + 0.24, 0.92, 4.15);
  chalkboard.rotation.y = Math.PI / 2;
  propsGroup.add(chalkboard);

  // =========================================================================
  // 2. FOCAL POINT: SEMI-OPEN BAR & HIGH-STOOL SEATING AREA
  // =========================================================================
  const barPos = new THREE.Vector3(2.8, 0, -2.2);
  const skybar = createSemiOpenSkybar(mats);
  skybar.position.copy(barPos);
  skybar.rotation.y = -0.22;
  focalGroup.add(skybar);

  // Corner hanging lamp pole spreading a warm glow near the lounge corner
  const cornerPolePos = new THREE.Vector3(-7.6, 0, -4.8);
  addDualTierCurvedMesh(
    focalGroup,
    new THREE.CylinderGeometry(0.05, 0.07, 3.25, 6),
    new THREE.CylinderGeometry(0.05, 0.07, 3.25, 24),
    mats.metalPole,
    { position: [cornerPolePos.x, 1.62, cornerPolePos.z] },
  );
  const cArm = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.06), mats.metalPole));
  cArm.position.set(cornerPolePos.x + 0.52, 3.18, cornerPolePos.z + 0.25);
  cArm.rotation.y = -0.42;
  const cBulb = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), mats.pavilionCoreGlow), {
    isEmissive: true,
  });
  cBulb.position.set(cornerPolePos.x + 0.96, 2.86, cornerPolePos.z + 0.45);
  focalGroup.add(cArm, cBulb);

  // =========================================================================
  // 3. FOREGROUND & MIDGROUND PROPS + MOVING BAR FIGURES
  // =========================================================================
  // Foreground long bar table + high stools + drinks framing the lower composition
  const fgBarTable = createLongBarTableSet(mats);
  fgBarTable.position.set(-2.9, 0, 4.9);
  fgBarTable.rotation.y = 0.24;
  propsGroup.add(fgBarTable);

  // Foreground geometric dark green shrubs & tall planters along the terrace edge
  const p1 = createBarPlanter(mats, 2.1, 1);
  p1.position.set(-6.4, 0, maxZ - 0.58);
  const p2 = createBarPlanter(mats, 2.0, 2);
  p2.position.set(2.4, 0, maxZ - 0.58);
  const p3 = createBarPlanter(mats, 1.9, 3);
  p3.position.set(minX + 0.58, 0, 2.2);
  p3.rotation.y = Math.PI / 2;
  const p4 = createBarPlanter(mats, 1.9, 4);
  p4.position.set(maxX - 0.58, 0, 1.6);
  p4.rotation.y = Math.PI / 2;
  propsGroup.add(p1, p2, p3, p4);

  // Tall architectural terrace-edge planters framing the skyline perimeter
  for (const [tx, tz, seed] of [
    [minX + 0.62, maxZ - 0.62, 1],
    [minX + 0.62, -0.5, 2],
    [-3.4, minZ + 0.62, 3],
    [0.8, minZ + 0.62, 4],
    [maxX - 0.62, minZ + 0.62, 5],
    [maxX - 0.62, maxZ - 0.62, 6],
  ]) {
    const tallPlanter = createTallTerracePlanter(mats, seed);
    tallPlanter.position.set(tx, 0, tz);
    propsGroup.add(tallPlanter);
  }

  // Two Hanging Pod Chairs over the rug lounge area — one with a seated guest silhouette (scale reference only)
  const { group: hangChairA, pod: hangPodA, seatedGuest } = createHangingChair(mats, true);
  hangChairA.position.set(-5.3, 0, 1.15);
  hangChairA.rotation.y = 0.68;

  const { group: hangChairB, pod: hangPodB } = createHangingChair(mats, false);
  hangChairB.position.set(-6.35, 0, -0.75);
  hangChairB.rotation.y = 1.05;
  propsGroup.add(hangChairA, hangChairB);

  // Additional High Cocktail Tables & Champagne Bucket Stand in the seating area
  const highTableA = createHighCocktailTable(mats, 2);
  highTableA.position.set(-0.3, 0, 3.45);
  const highTableB = createHighCocktailTable(mats, 5);
  highTableB.position.set(4.65, 0, 1.9);
  const champagneStand = createChampagneBucketStand(mats);
  champagneStand.position.set(0.42, 0, 3.25);
  propsGroup.add(highTableA, highTableB, champagneStand);

  // Corner Small Stage with Steps & Stacked PA Speaker Blocks beneath the corner lamp
  const cornerStage = createCornerStageAndSpeakers(mats);
  cornerStage.position.set(-7.1, 0, -5.0);
  cornerStage.rotation.y = 0.42;
  focalGroup.add(cornerStage);

  // Midground folding chairs & low tables with warm table lights
  const loungeA = createLowTableAndFoldingChairs(mats);
  loungeA.position.set(-3.75, 0, -0.6);
  loungeA.rotation.y = 0.35;
  const loungeB = createLowTableAndFoldingChairs(mats);
  loungeB.position.set(5.6, 0, 3.85);
  loungeB.rotation.y = -0.48;
  propsGroup.add(loungeA, loungeB);

  // Blocky bicycle resting casually against the left railing
  const bike = createBlockyBicycle(mats);
  bike.position.set(minX + 1.05, 0, -2.5);
  bike.rotation.y = Math.PI / 2 + 0.14;
  bike.rotation.x = 0.18;
  propsGroup.add(bike);

  // Moving Scale-Reference Figures:
  // 1) Blocky patron leaning at the bar counter holding a drink cup
  const barPatron = createScalePedestrian(mats, true);
  barPatron.position.set(1.4, 0.14, 0.45);
  barPatron.rotation.y = Math.PI - 0.22;
  const pRig = barPatron.userData.pedRig as PedestrianRig | undefined;
  if (pRig) {
    addDualTierCurvedMesh(
      pRig.armR,
      new THREE.CylinderGeometry(0.042, 0.036, 0.12, 6),
      new THREE.CylinderGeometry(0.042, 0.036, 0.12, 24),
      mats.neonCyan,
      { position: [0.01, -0.34, 0.09], isEmissive: true },
    );
  }
  propsGroup.add(barPatron);

  // 2) Bartender pacing smoothly behind the bar counter tending drinks
  const bartender = createScalePedestrian(mats, false);
  bartender.position.set(0, 0.14, -0.25);
  skybar.add(bartender);

  // 3) Rooftop guest strolling slowly along the skyline railing admiring the city light sea
  const railGuest = createScalePedestrian(mats, false);
  railGuest.position.set(-3.2, 0, minZ + 1.05);
  railGuest.rotation.y = Math.PI;
  propsGroup.add(railGuest);

  // =========================================================================
  // 4. DISTANT HIGH-ANGLE CITY LIGHT SEA & MOVING VALLEY TRAFFIC BELOW
  // =========================================================================
  const valleyFloor = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(380, 380), mats.wallForeground));
  valleyFloor.rotation.x = -Math.PI / 2;
  valleyFloor.position.set(0, -26, -42);
  surroundGroup.add(valleyFloor);

  const cityTowers = [
    { x: -40, z: -20, w: 12, d: 10, stories: 7, seed: 800, outer: false },
    { x: -24, z: -26, w: 11, d: 9.5, stories: 7, seed: 801, outer: false },
    { x: -6, z: -32, w: 12, d: 10, stories: 9, seed: 802, outer: false },
    { x: 12, z: -30, w: 11.5, d: 9.8, stories: 10, seed: 803, outer: false },
    { x: 28, z: -22, w: 11, d: 9.5, stories: 8, seed: 804, outer: false },
    { x: 42, z: -16, w: 12, d: 10, stories: 7, seed: 805, outer: false },
    { x: -48, z: -42, w: 14, d: 11, stories: 10, seed: 810, outer: true },
    { x: -32, z: -48, w: 14, d: 11, stories: 11, seed: 811, outer: true },
    { x: -12, z: -56, w: 15, d: 12, stories: 13, seed: 812, outer: true },
    { x: 10, z: -58, w: 15, d: 12, stories: 12, seed: 813, outer: true },
    { x: 32, z: -48, w: 14, d: 11, stories: 10, seed: 814, outer: true },
    { x: 48, z: -40, w: 14, d: 11, stories: 9, seed: 815, outer: true },
    { x: -42, z: -76, w: 17, d: 13, stories: 13, seed: 820, outer: true },
    { x: -20, z: -82, w: 18, d: 14, stories: 15, seed: 821, outer: true },
    { x: 6, z: -86, w: 18, d: 14, stories: 16, seed: 822, outer: true },
    { x: 30, z: -80, w: 17, d: 14, stories: 14, seed: 823, outer: true },
    { x: 50, z: -72, w: 17, d: 13, stories: 12, seed: 824, outer: true },
  ];
  for (const ct of cityTowers) {
    const t = createSkybarCityTower(mats, ct.w, ct.d, ct.stories, ct.seed, ct.outer);
    t.position.set(ct.x, -26, ct.z);
    surroundGroup.add(t);
  }

  // Moving low-poly city cars cruising along the avenue far below the rooftop
  const belowCars: Array<{
    mesh: THREE.Group;
    x: number;
    z: number;
    dir: 1 | -1;
    speed: number;
    spin: number;
    phase: number;
  }> = [];
  for (const [x, z, dir, speed, body, phase] of [
    [-28, -17.5, 1, 6.8, 'carBodyNavy', 0.3] as const,
    [16, -20.5, -1, 7.2, 'carBodyPlum', 1.8] as const,
    [-4, -17.5, 1, 6.8, 'carBodySlate', 3.4] as const,
  ]) {
    const car = createLowPolyCar(mats, body);
    car.position.set(x, -25.95, z);
    car.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    surroundGroup.add(car);
    belowCars.push({ mesh: car, x, z, dir, speed, spin: 0, phase });
  }

  // =========================================================================
  // 5. LAYERED LIGHTING RIG (60% Dark Base, 20% Warm Yellow Key, 20% Neon)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0x5b6ec0, 0x282148, 0.56);
  hemiLight.position.set(0, 38, 0);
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

  // KEY: Warm yellow bar hanging lamps, table lights & corner lamp
  const barKeyLight = new THREE.PointLight(0xffcb52, 21, 18, 1.7);
  barKeyLight.position.set(barPos.x, 2.35, barPos.z + 0.6);
  const fgTableLight = new THREE.PointLight(0xffc94d, 10, 11, 1.78);
  fgTableLight.position.set(-2.9, 1.5, 4.9);
  const cornerLampLight = new THREE.PointLight(0xffc247, 12, 13, 1.75);
  cornerLampLight.position.set(cornerPolePos.x + 0.96, 2.75, cornerPolePos.z + 0.45);
  lightsGroup.add(barKeyLight, fgTableLight, cornerLampLight);

  // FILL: Canopy & railing electric cyan and magenta neon strips
  const barCyanFill = new THREE.PointLight(0x00ecff, 10, 14, 1.78);
  barCyanFill.position.set(barPos.x - 1.5, 3.2, barPos.z + 2.4);
  const barMagFill = new THREE.PointLight(0xff2aa4, 11, 14, 1.78);
  barMagFill.position.set(barPos.x + 2.8, 3.0, barPos.z + 1.8);
  const railCyanFill = new THREE.PointLight(0x00ecff, 8, 12, 1.8);
  railCyanFill.position.set(-6.0, 1.4, -6.2);
  lightsGroup.add(barCyanFill, barMagFill, railCyanFill);

  // =========================================================================
  // 6. SCALE GRID & DYNAMIC-SAFE WIREFRAMES
  // =========================================================================
  const gridHelper = new THREE.GridHelper(20, 20, 0x00e8ff, 0x304075);
  gridHelper.position.set(centerX, 0.045, centerZ);
  (gridHelper.material as THREE.Material).transparent = true;
  (gridHelper.material as THREE.Material).opacity = 0.34;
  scaleGridGroup.add(gridHelper);

  const rulerPts: number[] = [
    0, 0, 0, 0, STORY_HEIGHT * 2, 0,
    -0.4, 0.72, 0, 0.4, 0.72, 0,
    -0.5, BAR_COUNTER_HEIGHT, 0, 0.5, BAR_COUNTER_HEIGHT, 0,
    -0.65, STORY_HEIGHT, 0, 0.65, STORY_HEIGHT, 0,
  ];
  const rulerGeo = new THREE.BufferGeometry();
  rulerGeo.setAttribute('position', new THREE.Float32BufferAttribute(rulerPts, 3));
  const rulerLines = new THREE.LineSegments(rulerGeo, new THREE.LineBasicMaterial({ color: 0x00f0ff }));
  rulerLines.position.set(-0.6, 0.05, 1.6);
  scaleGridGroup.add(rulerLines);
  scaleGridGroup.visible = false;

  const dynamicWireframes: DynamicWireframeItem[] = [];
  buildLayerEdgeWireframes(focalGroup, wireframeGroup, dynamicWireframes, 'focal', mats.wireframeLine);
  buildLayerEdgeWireframes(groundGroup, wireframeGroup, dynamicWireframes, 'ground', mats.wireframeLine);
  buildLayerEdgeWireframes(propsGroup, wireframeGroup, dynamicWireframes, 'props', mats.wireframeLine);
  buildLayerEdgeWireframes(surroundGroup, wireframeGroup, dynamicWireframes, 'surround', mats.wireframeLine);
  wireframeGroup.visible = false;

  let tenderWalkPhase = 0;
  let lastTenderX = 0;
  let guestWalkPhase = 0;
  let lastGuestX = -3.2;

  const update = (dt: number, elapsed: number) => {
    // 1. Patron leaning casually at the bar, sipping drink & glancing around
    animatePedestrianRig(barPatron, 0, 0, elapsed, 0.8, { holdRightCup: true });

    // 1b. Hanging pod chairs swaying gently in the high-altitude breeze + seated guest head glance
    hangPodA.rotation.z = Math.sin(elapsed * 1.15) * 0.042;
    hangPodA.rotation.x = Math.cos(elapsed * 0.85) * 0.025;
    hangPodB.rotation.z = Math.sin(elapsed * 1.05 + 1.6) * 0.048;
    hangPodB.rotation.x = Math.cos(elapsed * 0.78 + 0.9) * 0.028;
    if (seatedGuest) {
      const sRig = seatedGuest.userData.pedRig as PedestrianRig | undefined;
      if (sRig) {
        sRig.head.rotation.y = Math.sin(elapsed * 0.65 + 0.8) * 0.24;
        sRig.upperBody.rotation.x = -0.1 + Math.sin(elapsed * 1.6) * 0.022;
      }
    }

    // 2. Bartender pacing calmly behind the long bar counter
    const tRaw = Math.sin(elapsed * 0.36);
    const tEased = Math.tanh(tRaw * 2.1) / Math.tanh(2.1);
    const targetTX = tEased * 2.1;
    const tvx = (targetTX - lastTenderX) / Math.max(dt, 0.001);
    const tSpeed = Math.abs(tvx);
    lastTenderX = targetTX;
    bartender.position.x = targetTX;
    const tBlend = THREE.MathUtils.clamp(tSpeed / 0.5, 0, 1);
    if (tBlend > 0.08) {
      const yaw = tvx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      bartender.rotation.y = THREE.MathUtils.lerp(bartender.rotation.y, yaw, Math.min(1, dt * 5));
      tenderWalkPhase += tSpeed * dt * 5.2;
    } else {
      bartender.rotation.y = THREE.MathUtils.lerp(bartender.rotation.y, 0, Math.min(1, dt * 4));
    }
    animatePedestrianRig(bartender, tenderWalkPhase, tBlend, elapsed, 2.3);

    // 3. Rooftop guest strolling slowly along the far skyline railing
    const gRaw = Math.sin(elapsed * 0.22 + 1.1);
    const gEased = Math.tanh(gRaw * 1.9) / Math.tanh(1.9);
    const targetGX = -3.6 + gEased * 2.1;
    const gvx = (targetGX - lastGuestX) / Math.max(dt, 0.001);
    const gSpeed = Math.abs(gvx);
    lastGuestX = targetGX;
    railGuest.position.x = targetGX;
    const gBlend = THREE.MathUtils.clamp(gSpeed / 0.45, 0, 1);
    if (gBlend > 0.08) {
      const yaw = gvx > 0 ? Math.PI * 0.55 : -Math.PI * 0.55;
      railGuest.rotation.y = THREE.MathUtils.lerp(railGuest.rotation.y, yaw, Math.min(1, dt * 4));
      guestWalkPhase += gSpeed * dt * 5.2;
    } else {
      railGuest.rotation.y = THREE.MathUtils.lerp(railGuest.rotation.y, Math.PI, Math.min(1, dt * 3));
    }
    animatePedestrianRig(railGuest, guestWalkPhase, gBlend, elapsed, 4.1);

    // 4. Distant cars gliding along the dark avenue far below the rooftop
    for (const bc of belowCars) {
      const ds = bc.speed * dt;
      bc.x += ds * bc.dir;
      if (bc.x > 44) bc.x = -44;
      if (bc.x < -44) bc.x = 44;
      bc.mesh.position.x = bc.x;
      bc.spin += ds / 0.34;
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
    nightBgHex: 0x151334,
    nightFogHex: 0x221b48,
    nightFogDensity: 0.0112,
    bloomStrength: 0.3,
    bloomThreshold: 0.94,
  };
}
