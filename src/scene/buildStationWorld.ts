import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { STORY_HEIGHT } from './streetCurve';
import { DynamicWireframeItem, WorldSceneBundle } from './types';
import {
  PedestrianRig,
  addContactShadow,
  addSkyMoonCloudsBirds,
  animatePedestrianRig,
  buildLayerEdgeWireframes,
  createBuildingBlock,
  createChamferedBoxGeometry,
  createScalePedestrian,
  tagMesh,
} from './geometryBuilders';
import { createHorizonMistBand } from './sceneOptimizer';

const PLATFORM_Y = 1.15;
const RAIL_TOP_Y = 0.14;

/**
 * Deep blue-to-purple gradient night sky with thin cloud blocks and polygonal stars.
 */
function buildStationSky(mats: SceneMaterialLibrary): THREE.Group {
  const skyGroup = new THREE.Group();

  const skyGeo = new THREE.SphereGeometry(225, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x080b21) },
      midColor: { value: new THREE.Color(0x161942) },
      horizonColor: { value: new THREE.Color(0x281c50) },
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

  // Polygonal stars
  const starCount = 52;
  const starGeo = new THREE.OctahedronGeometry(0.42, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xe3ecff, fog: false });
  mats.allMaterials.push(starMat);

  const starMesh = new THREE.InstancedMesh(starGeo, starMat, starCount);
  starMesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < starCount; i++) {
    const angle = ((i * 137.508 + 12) % 360) * (Math.PI / 180);
    const elev = 0.2 + (((i * 33) % 100) / 100) * 0.56;
    const dist = 175;
    const horiz = Math.cos(elev) * dist;
    dummy.position.set(Math.cos(angle) * horiz, Math.sin(elev) * dist, Math.sin(angle) * horiz);
    dummy.rotation.set(i * 0.5, i * 0.8, 0);
    const s = i % 5 === 0 ? 1.4 : 0.78;
    dummy.scale.set(s, s * 1.35, s);
    dummy.updateMatrix();
    starMesh.setMatrixAt(i, dummy.matrix);
    c.setHex(i % 6 === 0 ? 0xffc8ee : i % 4 === 0 ? 0xa2f4ff : 0xe0e8ff);
    starMesh.setColorAt(i, c);
  }
  starMesh.instanceMatrix.needsUpdate = true;
  if (starMesh.instanceColor) starMesh.instanceColor.needsUpdate = true;
  starMesh.computeBoundingSphere();
  tagMesh(starMesh as unknown as THREE.Mesh, { isSky: true });
  skyGroup.add(starMesh);

  // Thin cloud blocks + subtle distant moon tucked high left
  addSkyMoonCloudsBirds(skyGroup, mats, {
    moonPos: [-56, 62, -148],
    moonRadius: 4.2,
    includeBirds: false,
  });

  return skyGroup;
}

/**
 * Low blocky multi-car metro/commuter train (width 3.5m, door frame 2.25m above platform).
 * Local +Z points toward the front cab (headlamp end).
 */
function createLowPolyTrain(
  mats: SceneMaterialLibrary,
  carCount: number,
  isDynamicTrain = false,
): THREE.Group {
  const train = new THREE.Group();
  if (isDynamicTrain) train.userData.isDynamic = true;

  const carW = 3.5;
  const carH = 3.15;
  const carLen = 11.4;
  const gap = 0.65;

  for (let c = 0; c < carCount; c++) {
    const car = new THREE.Group();
    const cz = -c * (carLen + gap);
    car.position.set(0, RAIL_TOP_Y + 0.52, cz);

    // Lower dark bogies / wheel skirts
    const under = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(carW - 0.55, 0.52, carLen - 0.8), mats.metalPole));
    under.position.y = -0.22;
    car.add(under);

    // 4 wheel bogie pairs per car
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, carW - 0.35, 8);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const wz of [-carLen * 0.35, -carLen * 0.22, carLen * 0.22, carLen * 0.35]) {
      const axle = tagMesh(new THREE.Mesh(wheelGeo, mats.tireDark));
      axle.position.set(0, -0.22, wz);
      car.add(axle);
    }

    // Main dark geometric carriage body
    const body = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(carW, carH, carLen, 0.16), mats.wallDarkB),
    );
    body.castShadow = true;
    body.receiveShadow = true;
    car.add(body);

    // Subtle dark metallic roof shroud & HVAC pods
    const roof = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(carW * 0.78, 0.32, carLen - 0.9, 0.08), mats.roofDark),
    );
    roof.position.y = carH - 0.02;
    car.add(roof);
    for (const az of [-2.4, 2.4]) {
      const ac = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 1.9), mats.ductMetal));
      ac.position.set(0, carH + 0.26, az);
      car.add(ac);
    }

    // Horizontal cyan accent trim line along lower waist
    for (const sx of [-1, 1]) {
      const stripe = tagMesh(
        new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, carLen - 0.3), mats.neonCyan),
        { isEmissive: true },
      );
      stripe.position.set(sx * (carW * 0.5 + 0.01), 0.78, 0);
      car.add(stripe);
    }

    // Carriage doorways (height 2.25m, well above 1.24m adult head), door seams & divided warm windows
    for (const sx of [-1, 1]) {
      const xFace = sx * (carW * 0.5 + 0.02);
      // Two recessed sliding door frames per car with crisp center door seam
      for (const dz of [-2.8, 2.8]) {
        const doorFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.25, 1.48), mats.wallForeground));
        doorFrame.position.set(xFace, 1.48, dz);
        const doorWin = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 1.02), mats.windowWarm), {
          isEmissive: true,
        });
        doorWin.position.set(xFace, 1.92, dz);
        // Center vertical sliding door seam & top/bottom jamb bars
        const doorSeam = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.24, 0.055), mats.metalPole));
        doorSeam.position.set(xFace, 1.48, dz);
        const doorTopTrim = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 1.5), mats.metalPole));
        doorTopTrim.position.set(xFace, 2.6, dz);
        const doorEdgeL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.13, 2.24, 0.045), mats.metalPole));
        doorEdgeL.position.set(xFace, 1.48, dz - 0.72);
        const doorEdgeR = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.13, 2.24, 0.045), mats.metalPole));
        doorEdgeR.position.set(xFace, 1.48, dz + 0.72);
        car.add(doorFrame, doorWin, doorSeam, doorTopTrim, doorEdgeL, doorEdgeR);
      }

      // Rows of warm yellow square passenger windows with crisp low-poly window dividers
      const winZs = [-4.65, -0.95, 0.95, 4.65];
      for (const wz of winZs) {
        const winFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.06, 1.24), mats.wallForeground));
        winFrame.position.set(xFace, 1.9, wz);
        const win = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.96, 1.14), mats.windowWarm), {
          isEmissive: true,
        });
        win.position.set(xFace, 1.9, wz);
        // Vertical mullion + upper horizontal transom divider
        const mullionV = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.98, 0.05), mats.wallForeground));
        mullionV.position.set(xFace, 1.9, wz);
        const transomH = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.045, 1.16), mats.wallForeground));
        transomH.position.set(xFace, 2.12, wz);
        car.add(winFrame, win, mullionV, transomH);
      }
    }

    // Inter-car accordion coupler bellows
    if (c < carCount - 1) {
      const coupler = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(carW * 0.62, carH * 0.78, gap + 0.15), mats.wallForeground));
      coupler.position.set(0, carH * 0.45, -carLen * 0.5 - gap * 0.5);
      car.add(coupler);
    }

    // Front cab nose & two small warm headlamps on first car (+Z end)
    if (c === 0) {
      const cabGlass = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(carW * 0.78, 1.05, 0.18), mats.carGlass));
      cabGlass.position.set(0, 2.02, carLen * 0.5 + 0.02);
      const cabDivider = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.08, 0.21), mats.wallForeground));
      cabDivider.position.set(0, 2.02, carLen * 0.5 + 0.03);
      // Abstract cyan destination block (zero text)
      const destSign = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.24, 0.14), mats.neonCyan), {
        isEmissive: true,
      });
      destSign.position.set(0, 2.74, carLen * 0.5 + 0.04);
      // Two small bright warm headlamps with dark housing bezels
      for (const hx of [-1.02, 1.02]) {
        const bezel = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.12), mats.metalPole));
        bezel.position.set(hx, 0.86, carLen * 0.5 + 0.02);
        const head = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.15), mats.headlightWarm), {
          isEmissive: true,
        });
        head.position.set(hx, 0.86, carLen * 0.5 + 0.05);
        car.add(bezel, head);
      }
      // Front coupling skirt block
      const noseSkirt = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.36, 0.16), mats.wallForeground));
      noseSkirt.position.set(0, 0.34, carLen * 0.5 + 0.04);
      car.add(cabGlass, cabDivider, destSign, noseSkirt);
    }

    // Rear red/magenta tail lamps on last car (-Z end)
    if (c === carCount - 1) {
      for (const tx of [-0.95, 0.95]) {
        const tail = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.14), mats.taillightRed), {
          isEmissive: true,
        });
        tail.position.set(tx, 0.88, -carLen * 0.5 - 0.04);
        car.add(tail);
      }
    }

    train.add(car);
  }

  return train;
}

/**
 * Platform wooden bench (waist-high backrest ~0.78m, darker foreground contrast option).
 */
function createPlatformBench(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const len = 2.3;
  for (const lx of [-0.88, 0.88]) {
    const leg = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.54), mats.metalPole));
    leg.position.set(lx, 0.22, 0);
    const backPost = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.08), mats.metalPole));
    backPost.position.set(lx, 0.62, -0.22);
    backPost.rotation.x = -0.12;
    group.add(leg, backPost);
  }
  for (let i = 0; i < 3; i++) {
    const seat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.15), mats.woodBrown));
    seat.position.set(0, 0.46, -0.16 + i * 0.16);
    seat.castShadow = true;
    group.add(seat);
  }
  for (let i = 0; i < 2; i++) {
    const back = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.055), mats.woodBrown));
    back.position.set(0, 0.61 + i * 0.16, -0.23 - i * 0.02);
    back.rotation.x = -0.12;
    group.add(back);
  }
  addContactShadow(group, mats, len + 0.35, 0.95, 0.014);
  return group;
}

/**
 * Low-poly blocky rolling suitcase.
 */
function createSuitcase(mats: SceneMaterialLibrary, matKey: 'awningTeal' | 'awningOchre' = 'awningOchre'): THREE.Group {
  const group = new THREE.Group();
  const body = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.46, 0.58, 0.26, 0.04), mats[matKey]));
  body.position.y = 0.06;
  body.castShadow = true;
  const strap = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.28), mats.metalPole));
  strap.position.y = 0.36;
  const handleL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.03), mats.metalPole));
  handleL.position.set(-0.1, 0.78, 0);
  const handleR = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.03), mats.metalPole));
  handleR.position.set(0.1, 0.78, 0);
  const grip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.05), mats.metalPole));
  grip.position.set(0, 0.95, 0);
  group.add(body, strap, handleL, handleR, grip);
  return group;
}

/**
 * Builds Scene 04: Nighttime Low-Poly Train Platform, Parked & Passing Trains,
 * Neon-Trimmed Shelter Columns, Ticket Booth, Foreground Bench & Suitcase,
 * Converging Rails, Signal Lights, and Hazy City Silhouettes.
 */
export function buildStationWorld(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'scene-station';

  const skyGroup = buildStationSky(mats);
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
  // 1. CONCRETE PLATFORM, YELLOW LINE, CRACKS, PUDDLES & TRACK BED
  // =========================================================================
  // Extended dark ground base
  const groundBase = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(360, 360), mats.wallForeground));
  groundBase.rotation.x = -Math.PI / 2;
  groundBase.position.set(0, -0.05, -40);
  groundGroup.add(groundBase);

  // Ballast track bed along both tracks
  const ballast = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.12, 160), mats.sidewalkDark));
  ballast.position.set(-5.2, 0.02, -38);
  ballast.receiveShadow = true;
  groundGroup.add(ballast);

  // Main Platform structure (x = 0..8.0, z = +18..-38, darkened far end beyond z = -22)
  const platMain = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(8.0, PLATFORM_Y, 40, 0.06), mats.rooftopCement),
  );
  platMain.position.set(4.0, 0, -2.0); // z from -22 to +18
  platMain.receiveShadow = true;
  groundGroup.add(platMain);

  // Slightly darkened platform end receding toward distance
  const platFar = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(8.0, PLATFORM_Y, 18, 0.06), mats.wallForeground),
  );
  platFar.position.set(4.0, 0, -31.0); // z from -40 to -22
  platFar.receiveShadow = true;
  groundGroup.add(platFar);

  // Concrete paving slabs & tone contrast across platform deck
  for (let iz = 0; iz < 14; iz++) {
    const zPos = 16.0 - iz * 3.6;
    const isDarkEnd = zPos < -20;
    for (let ix = 0; ix < 2; ix++) {
      const slab = tagMesh(
        new THREE.Mesh(
          new THREE.BoxGeometry(3.65, 0.04, 3.48),
          isDarkEnd ? mats.sidewalkDark : (ix + iz) % 2 === 0 ? mats.rooftopCement : mats.rooftopCementAlt,
        ),
      );
      slab.position.set(2.05 + ix * 3.8, PLATFORM_Y + 0.01, zPos);
      slab.receiveShadow = true;
      groundGroup.add(slab);
    }
  }

  // Platform edge yellow safety line + raised tactile paving strips
  const yellowLine = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.024, 56), mats.safetyYellow));
  yellowLine.position.set(0.42, PLATFORM_Y + 0.032, -10.5);
  groundGroup.add(yellowLine);

  // Tactile paving block strip running parallel inside the yellow line
  for (let tz = 16.2; tz >= -36.5; tz -= 0.72) {
    const tile = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.026, 0.58), mats.safetyYellow));
    tile.position.set(0.84, PLATFORM_Y + 0.033, tz);
    groundGroup.add(tile);
    for (const rx of [-0.08, 0.08]) {
      const rib = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.018, 0.48), mats.awningOchre));
      rib.position.set(0.84 + rx, PLATFORM_Y + 0.049, tz);
      groundGroup.add(rib);
    }
  }

  // Concrete crack lines separated in tone
  const cracks: Array<[number, number, number, number, number]> = [
    [2.2, 11.4, 2.5, 0.055, 0.34],
    [3.8, 7.6, 1.9, 0.05, -0.45],
    [1.7, 3.2, 2.3, 0.055, 0.22],
    [4.4, -4.8, 2.6, 0.055, -0.28],
    [2.1, -11.5, 2.2, 0.05, 0.42],
  ];
  for (const [cx, cz, len, w, rotY] of cracks) {
    const crack = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(len, 0.015, w), mats.rooftopCrack));
    crack.position.set(cx, PLATFORM_Y + 0.036, cz);
    crack.rotation.y = rotY;
    groundGroup.add(crack);
  }

  // Puddles on concrete platform carrying simplified reflections of warm lamps & magenta/cyan neon
  const addPlatformPuddle = (
    x: number,
    z: number,
    w: number,
    l: number,
    reflMat: THREE.MeshBasicMaterial,
    reflMat2?: THREE.MeshBasicMaterial,
  ) => {
    const pGeo = new THREE.PlaneGeometry(w, l, 6, 8);
    pGeo.rotateX(-Math.PI / 2);
    const p = tagMesh(new THREE.Mesh(pGeo, mats.puddleSurface), { isReflection: true });
    p.position.set(x, PLATFORM_Y + 0.038, z);
    const b1 = tagMesh(new THREE.Mesh(pGeo, reflMat), { isReflection: true });
    b1.position.set(x, PLATFORM_Y + 0.044, z);
    b1.renderOrder = 2;
    groundGroup.add(p, b1);
    if (reflMat2) {
      const b2Geo = new THREE.PlaneGeometry(w * 0.6, l * 0.82, 4, 6);
      b2Geo.rotateX(-Math.PI / 2);
      const b2 = tagMesh(new THREE.Mesh(b2Geo, reflMat2), { isReflection: true });
      b2.position.set(x - w * 0.2, PLATFORM_Y + 0.046, z + 0.15);
      b2.renderOrder = 2;
      groundGroup.add(b2);
    }
  };
  addPlatformPuddle(1.85, 10.2, 1.55, 2.9, mats.reflCyan, mats.reflWarm);
  addPlatformPuddle(2.4, 5.1, 1.8, 3.6, mats.reflMagenta, mats.reflWarm);
  addPlatformPuddle(1.6, -1.8, 1.7, 3.4, mats.reflWarm, mats.reflCyan);
  addPlatformPuddle(2.8, -8.8, 1.5, 3.2, mats.reflMagenta, mats.reflCyan);

  // Thin low-lying mist hugging the platform edge and near track bed
  const platMistA = createHorizonMistBand(mats, 8.5, 2.2, 'cyan');
  platMistA.position.set(1.2, PLATFORM_Y + 0.9, 6.0);
  groundGroup.add(platMistA);
  const platMistB = createHorizonMistBand(mats, 10.5, 2.6, 'magenta');
  platMistB.position.set(-1.0, 1.5, -10.0);
  groundGroup.add(platMistB);

  // Twin Slim Dark Steel Rails + Cross-Sleepers + Simplified Rail Reflection Bands
  const trackCentersX = [-2.5, -8.2];
  for (const tx of trackCentersX) {
    for (const rx of [-0.75, 0.75]) {
      const rail = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 152), mats.metalPole));
      rail.position.set(tx + rx, RAIL_TOP_Y * 0.5 + 0.06, -42);
      surroundGroup.add(rail);
    }
    // Sleepers
    for (let sz = 24; sz >= -110; sz -= 1.35) {
      const sleeper = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 0.24), mats.rooftopWallDark));
      sleeper.position.set(tx, 0.08, sz);
      surroundGroup.add(sleeper);
    }
    // Subtle reflected color streaks shimmering along the wet rails
    const rStreak1 = tagMesh(
      new THREE.Mesh(new THREE.PlaneGeometry(1.9, 14).rotateX(-Math.PI / 2), mats.reflWarm),
      { isReflection: true },
    );
    rStreak1.position.set(tx, 0.16, 4.5);
    rStreak1.renderOrder = 2;
    const rStreak2 = tagMesh(
      new THREE.Mesh(new THREE.PlaneGeometry(1.9, 16).rotateX(-Math.PI / 2), mats.reflCyan),
      { isReflection: true },
    );
    rStreak2.position.set(tx, 0.16, -24.0);
    rStreak2.renderOrder = 2;
    const rStreak3 = tagMesh(
      new THREE.Mesh(new THREE.PlaneGeometry(1.9, 16).rotateX(-Math.PI / 2), mats.reflMagenta),
      { isReflection: true },
    );
    rStreak3.position.set(tx, 0.16, -46.0);
    rStreak3.renderOrder = 2;
    groundGroup.add(rStreak1, rStreak2, rStreak3);
  }

  // Opposite low platform curb & dark retaining wall framing the left side of tracks
  const oppWall = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 110), mats.wallDarkC));
  oppWall.position.set(-12.8, 1.1, -30);
  surroundGroup.add(oppWall);

  // =========================================================================
  // 2. FOCAL POINT: MIDGROUND PARKED TRAIN, SHELTER COLUMNS, NEON STRIPS & TICKET BOOTH
  // =========================================================================
  // Hero 3-car low blocky train standing cleanly at the platform (headlamp facing +Z foreground!)
  const heroTrain = createLowPolyTrain(mats, 3, false);
  heroTrain.position.set(-2.5, 0, 1.8);
  focalGroup.add(heroTrain);

  // Secondary Express Train gliding smoothly along Track 2 for continuous dynamic motion!
  const passingTrain = createLowPolyTrain(mats, 3, true);
  passingTrain.position.set(-8.2, 0, -48);
  surroundGroup.add(passingTrain);

  // Platform Shelter: Sloped Roof, Thick Columns with Magenta/Cyan Neon Trim Strips & Cold White Tubes
  const shelterZStart = 8.5;
  const shelterZEnd = -23.5;
  const shelterLen = shelterZStart - shelterZEnd;
  const shelterCenterZ = (shelterZStart + shelterZEnd) * 0.5;

  // Sloped geometric canopy roof
  const canopyRoof = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(6.4, 0.28, shelterLen, 0.06), mats.roofDark),
  );
  canopyRoof.position.set(3.9, PLATFORM_Y + 3.85, shelterCenterZ);
  canopyRoof.rotation.z = -0.14; // Slopes gracefully away from the track edge
  canopyRoof.castShadow = true;
  focalGroup.add(canopyRoof);

  // Electric Cyan fascia neon trim along the front canopy edge
  const canopyCyanEdge = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, shelterLen - 0.2), mats.neonCyan),
    { isEmissive: true },
  );
  canopyCyanEdge.position.set(0.78, PLATFORM_Y + 4.24, shelterCenterZ);
  focalGroup.add(canopyCyanEdge);

  // Thick shelter columns with vertical Magenta & Electric Cyan neon trim strips + overhead cold-white ceiling tubes
  const flickerTubes: Array<{ mesh: THREE.Mesh; base: number; seed: number }> = [];
  const colZs = [6.8, 0.6, -5.6, -11.8, -18.0, -22.8];
  for (let i = 0; i < colZs.length; i++) {
    const cz = colZs[i];
    const col = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(0.56, 3.9, 0.56, 0.06), mats.wallDarkC),
    );
    col.position.set(3.55, PLATFORM_Y, cz);
    col.castShadow = true;
    focalGroup.add(col);

    // Alternating magenta & electric cyan slim neon trim strips wrapping each column
    const stripMat = i % 2 === 0 ? mats.neonMagenta : mats.neonCyan;
    const stripFront = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.95, 0.11), stripMat), {
      isEmissive: true,
    });
    stripFront.position.set(3.25, PLATFORM_Y + 1.95, cz);
    const stripSide = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.85, 0.08), stripMat), {
      isEmissive: true,
    });
    stripSide.position.set(3.55, PLATFORM_Y + 1.95, cz + 0.29);
    const stripCap = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.1, 0.64), stripMat), {
      isEmissive: true,
    });
    stripCap.position.set(3.55, PLATFORM_Y + 3.45, cz);
    focalGroup.add(stripFront, stripSide, stripCap);

    // Cold white fluorescent shelter ceiling tube between columns (independent cloned material for subtle rhythmic flicker)
    if (i < colZs.length - 1) {
      const midZ = (cz + colZs[i + 1]) * 0.5;
      const tubeHousing = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 2.6), mats.metalPole));
      tubeHousing.position.set(2.45, PLATFORM_Y + 3.84, midZ);
      const tubeMat = mats.windowColdWhite.clone();
      const tubeGlow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 2.45), tubeMat), {
        isEmissive: true,
      });
      tubeGlow.position.set(2.45, PLATFORM_Y + 3.76, midZ);
      focalGroup.add(tubeHousing, tubeGlow);
      flickerTubes.push({ mesh: tubeGlow, base: tubeMat.emissiveIntensity, seed: i * 1.31 });
    }
  }

  // Hanging Rectangular Timetable Light Box under the canopy (strictly abstract schedule rows, NO text!)
  const timetableGroup = new THREE.Group();
  timetableGroup.position.set(2.15, PLATFORM_Y + 3.05, 2.85);
  for (const rx of [-0.68, 0.68]) {
    const rod = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.92, 5), mats.metalPole));
    rod.position.set(rx, 0.62, 0);
    timetableGroup.add(rod);
  }
  const ttBody = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.78, 0.64, 0.22, 0.03), mats.wallForeground));
  ttBody.position.y = -0.32;
  timetableGroup.add(ttBody);
  // Glowing front & back faces with abstract horizontal schedule bars (zero text)
  for (const sz of [-1, 1]) {
    const face = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.5, 0.03), mats.windowColdWhite), {
      isEmissive: true,
    });
    face.position.set(0, 0, sz * 0.11);
    const barTop = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.08, 0.045), mats.neonCyan), {
      isEmissive: true,
    });
    barTop.position.set(0, 0.14, sz * 0.118);
    const barMid = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.07, 0.045), mats.wallForeground));
    barMid.position.set(-0.2, 0.0, sz * 0.12);
    const dotMid = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.045), mats.neonMagenta), {
      isEmissive: true,
    });
    dotMid.position.set(0.56, 0.0, sz * 0.12);
    const barBot = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.07, 0.045), mats.wallForeground));
    barBot.position.set(-0.12, -0.14, sz * 0.12);
    const dotBot = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.07, 0.045), mats.neonYellow), {
      isEmissive: true,
    });
    dotBot.position.set(0.62, -0.14, sz * 0.12);
    timetableGroup.add(face, barTop, barMid, dotMid, barBot, dotBot);
  }
  focalGroup.add(timetableGroup);

  // Hanging Vertical Sign Pole from the canopy further along the platform (abstract directional blocks, NO text)
  const signPoleGroup = new THREE.Group();
  signPoleGroup.position.set(2.35, PLATFORM_Y + 3.02, -7.8);
  const hangPole = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.35, 6), mats.metalPole));
  hangPole.position.y = 0.25;
  const poleCross = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.06, 0.06), mats.metalPole));
  poleCross.position.y = -0.12;
  const signBlade = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.38, 0.42, 0.14, 0.025), mats.wallDarkC));
  signBlade.position.y = -0.34;
  const bladeCyan = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.17), mats.neonCyan), {
    isEmissive: true,
  });
  bladeCyan.position.set(-0.22, -0.1, 0);
  const bladeMag = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.17), mats.neonMagenta), {
    isEmissive: true,
  });
  bladeMag.position.set(0.42, -0.1, 0);
  signPoleGroup.add(hangPole, poleCross, signBlade, bladeCyan, bladeMag);
  focalGroup.add(signPoleGroup);

  // Stairway to Underpass at the far end of the platform (z = -24.5..-32.5) with slim neon railings
  const underpassGroup = new THREE.Group();
  underpassGroup.position.set(4.15, PLATFORM_Y, -27.2);
  // Recessed dark stairwell pit housing & descending portal hood
  const pitWallL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.05, 6.2), mats.wallForeground));
  pitWallL.position.set(-1.38, 0.52, 0);
  const pitWallR = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.05, 6.2), mats.wallForeground));
  pitWallR.position.set(1.38, 0.52, 0);
  const pitBack = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.35, 0.32), mats.wallDarkC));
  pitBack.position.set(0, 1.18, -3.05);
  const portalRoof = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(3.2, 0.24, 3.0, 0.05), mats.roofDark));
  portalRoof.position.set(0, 2.25, -1.7);
  portalRoof.rotation.x = 0.08;
  // Dark underpass void & warm/cyan inner depth glow at the bottom of the stairs
  const voidBox = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.48, 1.5, 1.6), mats.wallForeground));
  voidBox.position.set(0, 0.35, -2.15);
  const portalGlow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.14), mats.neonCyan), {
    isEmissive: true,
  });
  portalGlow.position.set(0, 1.98, -0.35);
  const deepGlow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 0.12), mats.kioskGlow), {
    isEmissive: true,
  });
  deepGlow.position.set(0, 0.25, -2.84);
  underpassGroup.add(pitWallL, pitWallR, pitBack, portalRoof, voidBox, portalGlow, deepGlow);

  // Stepped low-poly stairs descending into the underpass
  for (let s = 0; s < 7; s++) {
    const step = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.14, 0.44), s % 2 === 0 ? mats.rooftopCement : mats.sidewalkDark));
    step.position.set(0, -0.02 - s * 0.13, 2.45 - s * 0.52);
    const nosing = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.025, 0.06), mats.safetyYellow));
    nosing.position.set(0, 0.055 - s * 0.13, 2.66 - s * 0.52);
    underpassGroup.add(step, nosing);
  }

  // Dark steel handrails wrapping the stairwell with slim cyan & magenta neon strips
  for (const sx of [-1.38, 1.38]) {
    const topRail = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 6.2), mats.metalPole));
    topRail.position.set(sx, 1.24, 0);
    const neonRail = tagMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 5.9), sx < 0 ? mats.neonCyan : mats.neonMagenta),
      { isEmissive: true },
    );
    neonRail.position.set(sx + (sx < 0 ? -0.06 : 0.06), 1.12, 0);
    underpassGroup.add(topRail, neonRail);
    for (let pz = -2.8; pz <= 2.9; pz += 1.45) {
      const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.24, 0.08), mats.metalPole));
      post.position.set(sx, 0.62, pz);
      underpassGroup.add(post);
    }
  }
  // Center dividing handrail down the middle of the stairway
  const centerRail = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 4.2), mats.metalPole));
  centerRail.position.set(0, 0.42, 0.65);
  centerRail.rotation.x = 0.24;
  underpassGroup.add(centerRail);
  focalGroup.add(underpassGroup);

  // Rear Platform Wall along x = 7.7 with abstract neon sign color blocks (NO legible text!)
  const backWall = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.55, 42), mats.wallDarkA));
  backWall.position.set(7.75, PLATFORM_Y + 1.77, -3.5);
  backWall.receiveShadow = true;
  focalGroup.add(backWall);

  // Abstract wall sign color blocks (strictly geometric, zero text)
  for (const [sz, primary, edge] of [
    [4.0, mats.neonCyan, mats.neonMagenta] as const,
    [-9.2, mats.neonMagenta, mats.neonCyan] as const,
    [-16.4, mats.neonCyan, mats.neonYellow] as const,
  ]) {
    const frame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 2.8), mats.metalPole));
    frame.position.set(7.48, PLATFORM_Y + 2.2, sz);
    const blkA = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 2.2), primary), {
      isEmissive: true,
    });
    blkA.position.set(7.46, PLATFORM_Y + 2.42, sz);
    const blkB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 1.35), edge), {
      isEmissive: true,
    });
    blkB.position.set(7.46, PLATFORM_Y + 1.92, sz - 0.35);
    focalGroup.add(frame, blkA, blkB);
  }

  // Ticket Booth Block on Platform with Warm Yellow Inner Lamp!
  const booth = new THREE.Group();
  booth.position.set(5.95, PLATFORM_Y, -2.5);
  const boothBody = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(2.6, 2.85, 3.6, 0.1), mats.wallDarkB),
  );
  boothBody.castShadow = true;
  booth.add(boothBody);
  const boothWin = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.35, 2.3), mats.kioskGlow), {
    isEmissive: true,
  });
  boothWin.position.set(-1.28, 1.65, 0);
  const boothLedge = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 2.55), mats.woodBrown));
  boothLedge.position.set(-1.42, 0.96, 0);
  const boothCrown = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.16, 3.85), mats.neonMagenta), {
    isEmissive: true,
  });
  boothCrown.position.set(0, 2.88, 0);
  const boothHalo = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.2), mats.haloWarm), {
    isOverlay: true,
  });
  boothHalo.position.set(-1.55, 1.65, 0);
  boothHalo.rotation.y = -Math.PI / 2;
  boothHalo.renderOrder = 3;
  booth.add(boothWin, boothLedge, boothCrown, boothHalo);
  focalGroup.add(booth);

  // =========================================================================
  // 3. FOREGROUND PROPS: BENCH, SUITCASE, ILLUMINATED SIGN BOX, BUMPER & BARRIER BLOCKS
  // =========================================================================
  // Foreground wooden bench framing the right foreground (stronger contrast)
  const fgBench = createPlatformBench(mats);
  fgBench.position.set(4.1, PLATFORM_Y, 10.6);
  fgBench.rotation.y = -Math.PI / 2 + 0.08;
  propsGroup.add(fgBench);

  // One blocky suitcase resting neatly beside the foreground bench + waiting blocky passenger silhouette
  const fgSuitcase = createSuitcase(mats, 'awningOchre');
  fgSuitcase.position.set(3.08, PLATFORM_Y, 9.45);
  fgSuitcase.rotation.y = 0.35;
  propsGroup.add(fgSuitcase);

  const waitingPassenger = createScalePedestrian(mats, true);
  waitingPassenger.position.set(3.32, PLATFORM_Y, 10.22);
  waitingPassenger.rotation.y = -Math.PI / 2 - 0.18;
  propsGroup.add(waitingPassenger);

  // Second bench further down the platform
  const midBench = createPlatformBench(mats);
  midBench.position.set(5.4, PLATFORM_Y, 3.2);
  midBench.rotation.y = -Math.PI / 2;
  propsGroup.add(midBench);

  // Slim steel handrail guarding the platform track edge through the foreground-midground stretch
  const edgeRail = new THREE.Group();
  for (const rz of [5.5, 8.5, 11.5]) {
    const railPost = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.08), mats.metalPole));
    railPost.position.set(1.15, PLATFORM_Y + 0.46, rz);
    edgeRail.add(railPost);
  }
  const railTop = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 6.2), mats.metalPole));
  railTop.position.set(1.15, PLATFORM_Y + 0.92, 8.5);
  edgeRail.add(railTop);
  propsGroup.add(edgeRail);

  // Upright information notice post by the rear wall (abstract color panels, zero text)
  const infoPost = new THREE.Group();
  infoPost.position.set(6.8, PLATFORM_Y, 6.5);
  infoPost.rotation.y = -Math.PI / 2;
  const infoPole = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.9, 0.1), mats.metalPole));
  infoPole.position.y = 0.95;
  const infoPanel = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.15, 1.05, 0.1, 0.03), mats.wallForeground));
  infoPanel.position.y = 1.45;
  const infoCyan = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 0.12), mats.neonCyan), {
    isEmissive: true,
  });
  infoCyan.position.set(0, 1.66, 0.02);
  const infoMag = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.12), mats.neonMagenta), {
    isEmissive: true,
  });
  infoMag.position.set(-0.18, 1.3, 0.02);
  infoPost.add(infoPole, infoPanel, infoCyan, infoMag);
  propsGroup.add(infoPost);

  // Platform litter bin beside the foreground bench
  const trashCan = new THREE.Group();
  const canBody = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.58, 8), mats.metalPole));
  canBody.position.y = 0.29;
  canBody.castShadow = true;
  const canLid = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 8), mats.wallDarkB));
  canLid.position.y = 0.6;
  const canBand = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.13, 0.06), mats.containerTeal), {
    isEmissive: true,
  });
  canBand.position.set(0, 0.36, 0.2);
  trashCan.add(canBody, canLid, canBand);
  addContactShadow(trashCan, mats, 0.6, 0.6, 0.012);
  trashCan.position.set(5.3, PLATFORM_Y, 11.6);
  propsGroup.add(trashCan);

  // Foreground illuminated abstract sign box (pedestal totem, zero text)
  const signTotem = new THREE.Group();
  signTotem.position.set(5.85, PLATFORM_Y, 12.2);
  signTotem.rotation.y = -0.35;
  const totemBase = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.95, 2.35, 0.34, 0.05), mats.wallForeground));
  totemBase.castShadow = true;
  const totemGlowA = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.85, 0.38), mats.neonCyan), {
    isEmissive: true,
  });
  totemGlowA.position.set(0, 1.62, 0);
  const totemGlowB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.36, 0.38), mats.neonMagenta), {
    isEmissive: true,
  });
  totemGlowB.position.set(0, 0.92, 0);
  signTotem.add(totemBase, totemGlowA, totemGlowB);
  propsGroup.add(signTotem);

  // Foreground safety barrier blocks along the platform entrance edge
  for (let b = 0; b < 3; b++) {
    const barrier = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(1.15, 0.78, 0.32, 0.05), mats.wallForeground),
    );
    barrier.position.set(1.6 + b * 1.45, PLATFORM_Y, 14.6);
    barrier.castShadow = true;
    const stripe = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.35), mats.safetyYellow));
    stripe.position.set(1.6 + b * 1.45, PLATFORM_Y + 0.52, 14.6);
    propsGroup.add(barrier, stripe);
  }

  // Heavy low-poly track bumper block at the foreground stub of Track 1 (z = +13.6)
  const bumper = new THREE.Group();
  bumper.position.set(-2.5, RAIL_TOP_Y, 13.6);
  const bumpBeam = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.42, 0.38), mats.wallForeground));
  bumpBeam.position.set(0, 0.78, 0);
  const bumpStripe = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.41), mats.safetyYellow));
  bumpStripe.position.set(0, 0.78, 0);
  for (const bx of [-0.82, 0.82]) {
    const legA = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.16), mats.metalPole));
    legA.position.set(bx, 0.44, -0.25);
    legA.rotation.x = 0.42;
    const legB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.16), mats.metalPole));
    legB.position.set(bx, 0.44, 0.25);
    legB.rotation.x = -0.42;
    bumper.add(legA, legB);
  }
  const bumpLight = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), mats.neonMagenta), {
    isEmissive: true,
  });
  bumpLight.position.set(0, 1.15, 0);
  bumper.add(bumpBeam, bumpStripe, bumpLight);
  propsGroup.add(bumper);

  // =========================================================================
  // 4. MOVING PLATFORM PASSENGERS (WITH LUGGAGE FOR SCALE REFERENCE)
  // =========================================================================
  interface StationWalker {
    mesh: THREE.Group;
    x: number;
    z: number;
    zMin: number;
    zMax: number;
    dir: 1 | -1;
    speed: number;
    walkPhase: number;
    seed: number;
    hasLuggage?: boolean;
  }
  const stationWalkers: StationWalker[] = [];

  // Primary scale-reference passenger walking with a small suitcase along the platform
  const luggagePerson = createScalePedestrian(mats, true);
  luggagePerson.position.set(1.65, PLATFORM_Y, 4.2);
  const handBag = createSuitcase(mats, 'awningTeal');
  handBag.scale.setScalar(0.68);
  const lugRig = luggagePerson.userData.pedRig as PedestrianRig | undefined;
  if (lugRig) {
    handBag.position.set(0.08, -0.7, 0.04);
    lugRig.armR.add(handBag);
  } else {
    handBag.position.set(0.32, 0, 0);
    luggagePerson.add(handBag);
  }
  propsGroup.add(luggagePerson);
  stationWalkers.push({
    mesh: luggagePerson,
    x: 1.65,
    z: 4.2,
    zMin: -9.5,
    zMax: 8.4,
    dir: -1,
    speed: 1.05,
    walkPhase: 0.4,
    seed: 1.1,
    hasLuggage: true,
  });

  // Additional commuters strolling calmly along the platform
  for (const [wx, wz, zMin, zMax, dir, speed, dark, seed] of [
    [2.75, -6.5, -18.5, 5.5, 1, 1.2, false, 2.7] as const,
    [4.45, -13.0, -21.0, 2.5, -1, 1.12, true, 4.3] as const,
    [2.2, -4.0, -16.0, 6.0, 1, 1.1, false, 5.6] as const,
    [3.6, -10.0, -19.0, -2.0, -1, 1.05, true, 6.8] as const,
  ]) {
    const p = createScalePedestrian(mats, dark);
    p.position.set(wx, PLATFORM_Y, wz);
    propsGroup.add(p);
    stationWalkers.push({
      mesh: p,
      x: wx,
      z: wz,
      zMin,
      zMax,
      dir,
      speed,
      walkPhase: seed,
      seed,
    });
  }

  // Standing waiting commuters: idle by the train doors, bench, and ticket booth
  const stationIdlePeds: Array<{ mesh: THREE.Group; seed: number }> = [];
  const idleSpecs: Array<{ x: number; z: number; rotY: number; dark: boolean; seed: number }> = [
    { x: 1.4, z: 3.6, rotY: -Math.PI / 2 - 0.12, dark: false, seed: 5.6 },
    { x: 4.6, z: 2.6, rotY: -Math.PI / 2 + 0.3, dark: true, seed: 6.8 },
    { x: 5.0, z: -1.2, rotY: Math.PI / 2, dark: true, seed: 7.9 },
  ];
  for (const s of idleSpecs) {
    const p = createScalePedestrian(mats, s.dark);
    p.position.set(s.x, PLATFORM_Y, s.z);
    p.rotation.y = s.rotY;
    propsGroup.add(p);
    stationIdlePeds.push({ mesh: p, seed: s.seed });
  }

  // =========================================================================
  // 5. DISTANT VIEW: SIGNAL LIGHTS, CONTINUOUS FAR LIGHT LINE & CITY SILHOUETTES
  // =========================================================================
  // Magenta & electric cyan trackside signal light posts dotting the line in a clear receding series
  const signalSpecs: Array<{ x: number; z: number; mat: THREE.MeshStandardMaterial; sub: THREE.MeshStandardMaterial }> = [
    { x: -5.4, z: -18, mat: mats.neonCyan, sub: mats.neonMagenta },
    { x: -5.4, z: -30, mat: mats.neonMagenta, sub: mats.neonCyan },
    { x: -5.4, z: -44, mat: mats.neonCyan, sub: mats.neonMagenta },
    { x: -5.4, z: -58, mat: mats.neonMagenta, sub: mats.neonCyan },
    { x: -5.4, z: -74, mat: mats.neonCyan, sub: mats.neonMagenta },
    { x: -5.4, z: -90, mat: mats.neonMagenta, sub: mats.neonCyan },
    { x: 0.25, z: -36, mat: mats.neonMagenta, sub: mats.neonCyan },
    { x: 0.25, z: -56, mat: mats.neonCyan, sub: mats.neonMagenta },
    { x: 0.25, z: -78, mat: mats.neonMagenta, sub: mats.neonCyan },
    { x: -11.2, z: -26, mat: mats.neonCyan, sub: mats.neonMagenta },
    { x: -11.2, z: -48, mat: mats.neonMagenta, sub: mats.neonCyan },
    { x: -11.2, z: -70, mat: mats.neonCyan, sub: mats.neonMagenta },
  ];
  for (const sig of signalSpecs) {
    const pole = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.4, 6), mats.metalPole));
    pole.position.set(sig.x, 2.2, sig.z);
    const box = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.96, 0.28), mats.wallForeground));
    box.position.set(sig.x, 4.2, sig.z);
    const lamp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.34), sig.mat), {
      isEmissive: true,
    });
    lamp.position.set(sig.x, 4.42, sig.z);
    const subLamp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.32), sig.sub), {
      isEmissive: true,
    });
    subLamp.position.set(sig.x, 4.04, sig.z);
    surroundGroup.add(pole, box, lamp, subLamp);
  }

  // Deep purple-blue far track haze veils pressing the track end into atmospheric depth
  for (const [hx, hy, hz, hw, hh] of [
    [-5.0, 5.8, -46, 36, 15],
    [-4.5, 7.2, -64, 48, 20],
    [-4.0, 8.8, -84, 62, 24],
  ]) {
    const hazePlane = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(hw, hh), mats.mistPurple), {
      isOverlay: true,
    });
    hazePlane.position.set(hx, hy, hz);
    hazePlane.renderOrder = 4;
    surroundGroup.add(hazePlane);
  }

  // Far trackside & platform-extension lamps forming a continuous receding light line
  for (let lz = -28; lz >= -96; lz -= 8.5) {
    const poleR = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 4.6, 6), mats.metalPole));
    poleR.position.set(4.2, 2.3, lz);
    const bulbR = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.55), mats.windowColdWhite), {
      isEmissive: true,
    });
    bulbR.position.set(3.55, 4.55, lz);
    surroundGroup.add(poleR, bulbR);

    const poleL = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 4.4, 6), mats.metalPole));
    poleL.position.set(-11.8, 2.2, lz);
    const bulbL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.45), mats.neonYellow), {
      isEmissive: true,
    });
    bulbL.position.set(-11.2, 4.35, lz);
    surroundGroup.add(poleL, bulbL);
  }

  // Distant purple-blue city silhouette towers pressed along the horizon
  const skyline = [
    { x: -34, z: -64, w: 14, d: 11, stories: 8, seed: 601 },
    { x: -18, z: -76, w: 15, d: 12, stories: 10, seed: 602 },
    { x: -2, z: -88, w: 16, d: 12, stories: 11, seed: 603 },
    { x: 16, z: -78, w: 15, d: 12, stories: 9, seed: 604 },
    { x: 30, z: -62, w: 14, d: 11, stories: 8, seed: 605 },
    { x: 24, z: -32, w: 12, d: 10, stories: 6, seed: 606 },
    { x: -26, z: -38, w: 12, d: 10, stories: 6, seed: 607 },
  ];
  for (const s of skyline) {
    const b = createBuildingBlock(
      {
        width: s.w,
        depth: s.d,
        stories: s.stories,
        roofType: s.stories % 2 === 0 ? 'stepped' : 'flat',
        wallMatKey: 'wallDistant',
        seed: s.seed,
        isDistant: true,
        hasAntenna: s.stories >= 8,
      },
      mats,
    );
    b.position.set(s.x, 0, s.z);
    surroundGroup.add(b);
  }

  // =========================================================================
  // 6. LAYERED LIGHTING RIG (60% Dark Base, 20% Warm Yellow Key, 20% Neon)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0x5b6ec0, 0x282148, 0.56);
  hemiLight.position.set(0, 38, 0);
  lightsGroup.add(hemiLight);

  const moonLight = new THREE.DirectionalLight(0x96aef4, 0.40);
  moonLight.position.set(18, 30, 16);
  moonLight.target.position.set(0, 0, -6);
  if (!isSoftwareGl) {
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(2048, 2048);
    moonLight.shadow.radius = 4.5;
    moonLight.shadow.camera.near = 6;
    moonLight.shadow.camera.far = 80;
    const d = 24;
    moonLight.shadow.camera.left = -d;
    moonLight.shadow.camera.right = d;
    moonLight.shadow.camera.top = d;
    moonLight.shadow.camera.bottom = -d;
    moonLight.shadow.bias = -0.0005;
    moonLight.shadow.normalBias = 0.036;
  }
  const softBounceFill = new THREE.DirectionalLight(0x6f7ed4, 0.22);
  softBounceFill.position.set(-18, 16, -16);
  lightsGroup.add(moonLight, moonLight.target, softBounceFill);

  // KEY 1: Warm yellow light spilling from train windows & ticket booth
  const trainGlowA = new THREE.PointLight(0xffcb54, 15, 15, 1.72);
  trainGlowA.position.set(-0.2, PLATFORM_Y + 1.8, 1.2);
  const trainGlowB = new THREE.PointLight(0xffcb54, 14, 15, 1.72);
  trainGlowB.position.set(-0.2, PLATFORM_Y + 1.8, -11.5);
  const boothLight = new THREE.PointLight(0xffb840, 16, 14, 1.72);
  boothLight.position.set(4.1, PLATFORM_Y + 1.8, -2.5);
  lightsGroup.add(trainGlowA, trainGlowB, boothLight);

  // KEY 2: Cold white shelter ceiling tube wash
  const shelterColdA = new THREE.PointLight(0xcde4ff, 11, 13, 1.75);
  shelterColdA.position.set(2.5, PLATFORM_Y + 3.4, 3.6);
  const shelterColdB = new THREE.PointLight(0xcde4ff, 10, 13, 1.75);
  shelterColdB.position.set(2.5, PLATFORM_Y + 3.4, -9.0);
  lightsGroup.add(shelterColdA, shelterColdB);

  // FILL: Magenta & electric cyan neon column strips
  const magColumnLight = new THREE.PointLight(0xff2aa4, 11, 12, 1.78);
  magColumnLight.position.set(2.6, PLATFORM_Y + 2.4, 6.8);
  const cyanColumnLight = new THREE.PointLight(0x00ecff, 11, 12, 1.78);
  cyanColumnLight.position.set(2.6, PLATFORM_Y + 2.4, 0.6);
  const magFarLight = new THREE.PointLight(0xff2aa4, 10, 12, 1.78);
  magFarLight.position.set(2.6, PLATFORM_Y + 2.4, -14.5);
  lightsGroup.add(magColumnLight, cyanColumnLight, magFarLight);

  // =========================================================================
  // 7. SCALE REFERENCE GRID & DYNAMIC-SAFE WIREFRAME OVERLAYS
  // =========================================================================
  const gridHelper = new THREE.GridHelper(40, 40, 0x00e8ff, 0x304075);
  gridHelper.position.set(2.0, PLATFORM_Y + 0.05, -4.0);
  (gridHelper.material as THREE.Material).transparent = true;
  (gridHelper.material as THREE.Material).opacity = 0.32;
  scaleGridGroup.add(gridHelper);

  const rulerPts: number[] = [
    0, 0, 0, 0, STORY_HEIGHT * 2, 0,
    -0.4, 0.46, 0, 0.4, 0.46, 0,
    -0.5, 2.25, 0, 0.5, 2.25, 0,
    -0.65, STORY_HEIGHT, 0, 0.65, STORY_HEIGHT, 0,
  ];
  const rulerGeo = new THREE.BufferGeometry();
  rulerGeo.setAttribute('position', new THREE.Float32BufferAttribute(rulerPts, 3));
  const rulerLines = new THREE.LineSegments(rulerGeo, new THREE.LineBasicMaterial({ color: 0x00f0ff }));
  rulerLines.position.set(0.85, PLATFORM_Y + 0.04, 6.2);
  scaleGridGroup.add(rulerLines);
  scaleGridGroup.visible = false;

  const dynamicWireframes: DynamicWireframeItem[] = [];
  buildLayerEdgeWireframes(focalGroup, wireframeGroup, dynamicWireframes, 'focal', mats.wireframeLine);
  buildLayerEdgeWireframes(groundGroup, wireframeGroup, dynamicWireframes, 'ground', mats.wireframeLine);
  buildLayerEdgeWireframes(propsGroup, wireframeGroup, dynamicWireframes, 'props', mats.wireframeLine);
  buildLayerEdgeWireframes(surroundGroup, wireframeGroup, dynamicWireframes, 'surround', mats.wireframeLine);
  wireframeGroup.visible = false;

  let passingTrainZ = -48;

  const update = (dt: number, elapsed: number) => {
    // 1. Express train glides smoothly along Track 2 into the distance and loops cleanly
    passingTrainZ += 11.5 * dt;
    if (passingTrainZ > 48) {
      passingTrainZ = -96;
    }
    passingTrain.position.z = passingTrainZ;
    passingTrain.position.y = Math.sin(elapsed * 14) * 0.012;

    // 2. Waiting passenger silhouette by foreground bench & suitcase (gentle idle glance)
    animatePedestrianRig(waitingPassenger, 0, 0, elapsed, 0.5);

    // Standing waiting commuters keep a relaxed idle stance with subtle look-around
    for (const s of stationIdlePeds) {
      animatePedestrianRig(s.mesh, 0, 0, elapsed, s.seed);
    }

    // 3. Platform passengers strolling cleanly along the platform (including suitcase silhouette)
    for (const w of stationWalkers) {
      const ds = w.speed * dt;
      w.z += ds * w.dir;
      if (w.z >= w.zMax) {
        w.z = w.zMax;
        w.dir = -1;
      } else if (w.z <= w.zMin) {
        w.z = w.zMin;
        w.dir = 1;
      }
      w.mesh.position.set(w.x, PLATFORM_Y, w.z);
      w.mesh.rotation.y = w.dir === 1 ? 0 : Math.PI;
      w.walkPhase += ds * 5.2;
      animatePedestrianRig(w.mesh, w.walkPhase, 1, elapsed, w.seed);
    }

    // 4. Shelter ceiling tubes breathe with a slow phase-staggered pulse and occasional faint dip
    for (const t of flickerTubes) {
      const mat = t.mesh.material as THREE.MeshStandardMaterial;
      const slow = 0.93 + 0.07 * Math.sin(elapsed * 2.0 + t.seed);
      const dip = Math.sin(elapsed * 7.3 + t.seed * 2.1) > 0.965 ? 0.72 : 1;
      mat.emissiveIntensity = t.base * slow * dip;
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
    nightBgHex: 0x111030,
    nightFogHex: 0x1c1442,
    nightFogDensity: 0.0148,
    bloomStrength: 0.3,
    bloomThreshold: 0.94,
  };
}
