import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { DynamicWireframeItem, WorldSceneBundle } from './types';
import {
  addContactShadow,
  animateCarRig,
  animatePedestrianRig,
  buildLayerEdgeWireframes,
  createChamferedBoxGeometry,
  createLowPolyCar,
  createScalePedestrian,
  createVendingMachine,
  tagMesh,
} from './geometryBuilders';
import type { PedestrianRig } from './geometryBuilders';

const PAD_Y = 0.1;

/**
 * Open rural night sky with deep blue-to-purple gradient, stars, and thin clouds.
 */
function buildHighwaySky(mats: SceneMaterialLibrary): THREE.Group {
  const skyGroup = new THREE.Group();

  const skyGeo = new THREE.SphereGeometry(200, 24, 16);
  const posAttr = skyGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cHorizon = new THREE.Color(0x281e52);
  const cMid = new THREE.Color(0x161942);
  const cZenith = new THREE.Color(0x090b22);
  const tmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const ny = THREE.MathUtils.clamp((posAttr.getY(i) + 12) / 170, 0, 1);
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

  // Open rural starfield
  const starGeo = new THREE.BufferGeometry();
  const starCount = 220;
  const starPos = new Float32Array(starCount * 3);
  let seed = 4729;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < starCount; i++) {
    const theta = rnd() * Math.PI * 2;
    const phi = 0.08 + rnd() * 0.74;
    const r = 178;
    starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
    starPos[i * 3 + 1] = Math.sin(phi) * r + 14;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  skyGroup.add(
    new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xe8f0ff, size: 1.05, sizeAttenuation: true, fog: false }),
    ),
  );

  // Thin flat-shaded night cloud bands
  for (const [cx, cy, cz, cw, ch, cd] of [
    [-42, 34, -96, 36, 2.0, 8],
    [18, 40, -104, 42, 2.2, 9],
    [62, 30, -86, 28, 1.8, 7],
    [-12, 28, -92, 24, 1.6, 6],
  ]) {
    const cloud = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), mats.cloudBlock), {
      isSky: true,
    });
    cloud.position.set(cx, cy, cz);
    skyGroup.add(cloud);
  }

  return skyGroup;
}

/**
 * Low-poly rural tree silhouette (dark green faceted blocks).
 */
function createRuralTree(mats: SceneMaterialLibrary, scale = 1, conifer = true): THREE.Group {
  const group = new THREE.Group();
  const trunk = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.6, 5), mats.woodBrown));
  trunk.position.y = 0.8;
  trunk.castShadow = true;
  group.add(trunk);

  if (conifer) {
    const c1 = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.2, 6), mats.shrubDark));
    c1.position.y = 2.15;
    c1.castShadow = true;
    const c2 = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.9, 6), mats.plantLeafGreen));
    c2.position.y = 3.35;
    c2.castShadow = true;
    group.add(c1, c2);
  } else {
    const f1 = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), mats.shrubDark));
    f1.position.set(0, 2.25, 0);
    f1.castShadow = true;
    const f2 = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 0), mats.plantLeafGreen));
    f2.position.set(0.55, 2.55, 0.25);
    group.add(f1, f2);
  }
  group.scale.setScalar(scale);
  return group;
}

/**
 * Low-poly fuel dispenser pump block (zero text; tiny blue & warm-white display blocks).
 */
function createFuelPump(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();

  const plinth = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.96, 0.24, 0.66, 0.03), mats.metalPole));
  const body = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.86, 1.56, 0.56, 0.05), mats.wallDarkC));
  body.position.y = 0.24;
  body.castShadow = true;
  const topCap = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.92, 0.24, 0.62, 0.04), mats.signBlue), {
    isEmissive: true,
  });
  topCap.position.y = 1.78;
  group.add(plinth, body, topCap);

  // Small display screen blocks on both faces (front & back, no text)
  for (const fz of [-0.29, 0.29]) {
    const screen = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.04), mats.warmWhiteGlow), {
      isEmissive: true,
    });
    screen.position.set(0, 1.38, fz);
    const pad = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.04), mats.metalPole));
    pad.position.set(0, 1.0, fz);
    group.add(screen, pad);
  }

  // Stylized hose loop on side
  const hoseCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0.45, 1.48, 0),
    new THREE.Vector3(0.72, 0.92, 0.08),
    new THREE.Vector3(0.46, 0.66, 0.02),
  );
  group.add(tagMesh(new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 8, 0.028, 4, false), mats.tireDark)));

  return group;
}

/**
 * Warm-white forecourt / roadside lamp post.
 */
function createStationLampPost(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const base = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.55, 6), mats.wallDarkC));
  base.position.y = 0.275;
  const pole = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 5.8, 6), mats.metalPole));
  pole.position.y = 3.4;
  pole.castShadow = true;
  const arm = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.09, 0.1), mats.metalPole));
  arm.position.set(0.52, 6.22, 0);
  const hood = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.34), mats.metalPole));
  hood.position.set(1.06, 6.26, 0);
  const lamp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.09, 0.26), mats.warmWhiteGlow), {
    isEmissive: true,
  });
  lamp.position.set(1.06, 6.18, 0);
  group.add(base, pole, arm, hood, lamp);
  addContactShadow(group, mats, 0.95, 0.95, 0.015);
  return group;
}

/**
 * Builds Scene 12: Suburban Gas Station at Night.
 * Roadside blocky fuel canopy & island pumps (column spacing = 1 car ~4.8m, car width ~2 pump slots),
 * warm-white under-canopy lighting & lamp posts, 1 blocky car stopped at a pump, small convenience-store shed
 * with warm yellow windows, vending machine & trash bins, tall price sign light box (blue/warm blocks, no text),
 * foreground highway road edge, shoulder, concrete barriers & road-sign blocks, and distant open highway
 * extending into haze on both sides with rural fields, fences, bushes, low trees, and starry night sky.
 */
export function buildGasStationWorld(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const rootGroup = new THREE.Group();
  const skyGroup = buildHighwaySky(mats);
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
  // 1. RURAL FIELDS, OPEN TWO-LANE HIGHWAY, SHOULDER & STATION FORECOURT
  // =========================================================================
  const fieldGeo = new THREE.PlaneGeometry(240, 180);
  fieldGeo.rotateX(-Math.PI / 2);
  const fields = tagMesh(new THREE.Mesh(fieldGeo, mats.grassDark));
  fields.position.set(0, -0.04, -22);
  fields.receiveShadow = true;
  groundGroup.add(fields);

  // Straight open highway stretching left-right into haze (z = 4.6..13.2)
  const highwayGeo = new THREE.PlaneGeometry(210, 8.8);
  highwayGeo.rotateX(-Math.PI / 2);
  const highway = tagMesh(new THREE.Mesh(highwayGeo, mats.pavement));
  highway.position.set(0, 0.02, 8.9);
  highway.receiveShadow = true;
  groundGroup.add(highway);

  // Darker foreground gravel/asphalt shoulder (z = 13.2..19.5)
  const shoulderGeo = new THREE.PlaneGeometry(210, 6.2);
  shoulderGeo.rotateX(-Math.PI / 2);
  const shoulder = tagMesh(new THREE.Mesh(shoulderGeo, mats.sidewalkDark));
  shoulder.position.set(0, 0.005, 16.3);
  shoulder.receiveShadow = true;
  groundGroup.add(shoulder);

  // Highway center dashed lines & solid edge lines
  for (let hx = -84; hx <= 84; hx += 6.2) {
    const dash = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.02, 0.14), mats.safetyYellow));
    dash.position.set(hx, 0.03, 8.9);
    groundGroup.add(dash);
  }
  for (const ez of [4.85, 12.95]) {
    const edge = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(200, 0.02, 0.12), mats.crosswalk));
    edge.position.set(0, 0.03, ez);
    groundGroup.add(edge);
  }

  // Gas station paved forecourt apron connecting seamlessly to highway
  const forecourt = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(30, PAD_Y, 19.5, 0.05), mats.rooftopCement),
  );
  forecourt.position.set(1.5, 0, -5.0);
  forecourt.receiveShadow = true;
  groundGroup.add(forecourt);

  // Subtle damp reflection streaks under the fuel canopy & on the road edge
  const reflSpecs: Array<[number, number, number, number, 'warm' | 'cold']> = [
    [0.4, -0.2, 6.2, 4.4, 'warm'],
    [-2.8, 4.2, 4.4, 2.6, 'warm'],
    [5.8, -1.8, 4.8, 3.2, 'warm'],
    [-9.2, 3.2, 3.0, 4.2, 'cold'],
  ];
  for (const [rx, rz, rw, rl, tint] of reflSpecs) {
    const pGeo = new THREE.PlaneGeometry(rw, rl, 6, 8);
    pGeo.rotateX(-Math.PI / 2);
    const pMesh = tagMesh(new THREE.Mesh(pGeo, mats.puddleSurface), { isReflection: true });
    pMesh.position.set(rx, PAD_Y + 0.008, rz);
    pMesh.renderOrder = 2;
    groundGroup.add(pMesh);

    const rGeo = new THREE.PlaneGeometry(rw * 0.72, rl * 0.78, 4, 8);
    rGeo.rotateX(-Math.PI / 2);
    const rMesh = tagMesh(new THREE.Mesh(rGeo, tint === 'warm' ? mats.reflWarm : mats.reflCold), {
      isReflection: true,
    });
    rMesh.position.set(rx, PAD_Y + 0.018, rz);
    rMesh.renderOrder = 3;
    groundGroup.add(rMesh);
  }

  // =========================================================================
  // 2. FOCAL: ROADSIDE FUEL CANOPY, ISLAND PUMPS & CONVENIENCE-STORE SHED
  // =========================================================================
  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(0.2, PAD_Y, -1.4);

  // Raised concrete pump island curb (spanning 2 columns spaced 1 car apart ~5.2m)
  const islandCurb = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(10.6, 0.22, 1.55, 0.06), mats.concreteLight),
  );
  islandCurb.receiveShadow = true;
  islandCurb.castShadow = true;
  canopyGroup.add(islandCurb);

  // Two dark geometric structural columns (clear span = 5.0m ≈ 1 car length)
  const CANOPY_H = 4.35;
  for (const cx of [-2.8, 2.8]) {
    const colBase = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.72, 0.9, 0.72, 0.05), mats.wallDarkC));
    colBase.position.set(cx, 0.2, 0);
    const colShaft = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.56, CANOPY_H - 0.8, 0.56, 0.04), mats.wallDarkB));
    colShaft.position.set(cx, 1.0, 0);
    colShaft.castShadow = true;
    canopyGroup.add(colBase, colShaft);
  }

  // Thick blocky fuel canopy roof slab + slim blue accent fascia stripe (no text)
  const canopyRoof = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(13.8, 0.88, 6.8, 0.08), mats.wallDarkA),
  );
  canopyRoof.position.set(0, CANOPY_H, 0);
  canopyRoof.castShadow = true;
  canopyRoof.receiveShadow = true;
  canopyGroup.add(canopyRoof);

  // Slim glowing blue fascia strips wrapping front & sides
  const blueFront = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(13.92, 0.22, 0.09), mats.signBlue), {
    isEmissive: true,
  });
  blueFront.position.set(0, CANOPY_H + 0.44, 3.42);
  const blueBack = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(13.92, 0.22, 0.09), mats.signBlue), {
    isEmissive: true,
  });
  blueBack.position.set(0, CANOPY_H + 0.44, -3.42);
  const blueLeft = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 6.88), mats.signBlue), {
    isEmissive: true,
  });
  blueLeft.position.set(-6.94, CANOPY_H + 0.44, 0);
  const blueRight = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 6.88), mats.signBlue), {
    isEmissive: true,
  });
  blueRight.position.set(6.94, CANOPY_H + 0.44, 0);
  canopyGroup.add(blueFront, blueBack, blueLeft, blueRight);

  // Warm-white recessed under-canopy ceiling light panels
  for (const lx of [-4.4, -1.5, 1.5, 4.4]) {
    for (const lz of [-1.55, 1.55]) {
      const panel = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.06, 0.82), mats.warmWhiteGlow), {
        isEmissive: true,
      });
      panel.position.set(lx, CANOPY_H - 0.02, lz);
      canopyGroup.add(panel);
    }
  }

  // Row of 4 compact fuel pump blocks along the island (car width ≈ 2 pump slots)
  for (const px of [-4.15, -1.1, 1.1, 4.15]) {
    const pump = createFuelPump(mats);
    pump.position.set(px, 0.22, 0);
    canopyGroup.add(pump);
  }

  // Small protective yellow island bollards at both ends of pump island
  for (const bx of [-5.1, 5.1]) {
    for (const bz of [-0.52, 0.52]) {
      const bollard = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.86, 6), mats.safetyYellow));
      bollard.position.set(bx, 0.62, bz);
      canopyGroup.add(bollard);
    }
  }

  focalGroup.add(canopyGroup);

  // Small convenience-store shed behind the canopy (z = -10.8, 1 story = 3.6m tall)
  const storeGroup = new THREE.Group();
  storeGroup.position.set(3.2, PAD_Y, -10.6);

  const storeBody = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(10.6, 3.65, 5.2, 0.12), mats.wallDarkB));
  storeBody.castShadow = true;
  storeBody.receiveShadow = true;
  storeGroup.add(storeBody);

  // Flat roof fascia with slim blue sign accent
  const storeParapet = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.42, 5.6), mats.roofDark));
  storeParapet.position.set(0, 3.82, 0);
  const storeBlueBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(11.06, 0.16, 0.1), mats.signBlue), {
    isEmissive: true,
  });
  storeBlueBar.position.set(0, 3.74, 2.82);
  storeGroup.add(storeParapet, storeBlueBar);

  // Small rooftop AC box
  const storeAc = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.5, 0.68, 1.1, 0.06), mats.ductMetal));
  storeAc.position.set(-2.6, 3.96, -0.4);
  storeGroup.add(storeAc);

  // Warm yellow convenience-store front windows & door frame above head (2.4m)
  for (const wx of [-3.1, -1.1, 2.9]) {
    const winFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.85, 0.16), mats.metalPole));
    winFrame.position.set(wx, 1.72, 2.58);
    const winGlass = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.62, 0.18), mats.windowWarm), {
      isEmissive: true,
    });
    winGlass.position.set(wx, 1.72, 2.61);
    storeGroup.add(winFrame, winGlass);
  }
  const doorFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.45, 0.18), mats.metalPole));
  doorFrame.position.set(0.95, 1.24, 2.58);
  const doorGlow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.22, 0.2), mats.kioskGlow), {
    isEmissive: true,
  });
  doorGlow.position.set(0.95, 1.24, 2.61);
  storeGroup.add(doorFrame, doorGlow);

  // Overhanging store walkway awning
  const storeAwning = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.16, 1.45), mats.wallDarkC));
  storeAwning.position.set(0, 2.92, 3.25);
  storeAwning.castShadow = true;
  storeGroup.add(storeAwning);

  focalGroup.add(storeGroup);

  // Tall freestanding price sign light box block near highway entrance (NO text!)
  const signGroup = new THREE.Group();
  signGroup.position.set(-10.2, PAD_Y, 2.4);
  const pylon = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.4, 0.36), mats.metalPole));
  pylon.position.y = 3.2;
  pylon.castShadow = true;
  const lightBox = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(2.35, 3.15, 0.44, 0.06), mats.wallDarkC));
  lightBox.position.y = 3.85;
  lightBox.castShadow = true;
  signGroup.add(pylon, lightBox);

  // Abstract blue header block + 3 warm-white price rows on both faces (zero text!)
  const signRows: THREE.Mesh[] = [];
  for (const fz of [-0.23, 0.23]) {
    const header = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.72, 0.06), mats.signBlue), {
      isEmissive: true,
    });
    header.position.set(0, 6.42, fz);
    signGroup.add(header);
    for (let r = 0; r < 3; r++) {
      const rowBlock = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.38, 0.06), mats.warmWhiteGlow), {
        isEmissive: true,
      });
      rowBlock.position.set(0, 5.56 - r * 0.56, fz);
      signGroup.add(rowBlock);
      signRows.push(rowBlock);
    }
  }
  focalGroup.add(signGroup);

  // Forecourt warm-white lamp posts
  for (const [lx, lz, rot] of [
    [-11.8, -8.5, 0],
    [13.4, -7.8, Math.PI],
    [12.2, 2.6, Math.PI * 0.85],
  ]) {
    const lp = createStationLampPost(mats);
    lp.position.set(lx, PAD_Y, lz);
    lp.rotation.y = rot;
    focalGroup.add(lp);
  }

  // =========================================================================
  // 3. ONE BLOCKY CAR STOPPED AT PUMP, VENDING MACHINE, TRASH BINS & FOREGROUND
  // =========================================================================
  // One blocky car stopped neatly beside the front pump lane
  const stoppedCar = createLowPolyCar(mats, 'carBodySlate');
  stoppedCar.position.set(-1.3, PAD_Y, 0.65);
  stoppedCar.rotation.y = Math.PI / 2;
  propsGroup.add(stoppedCar);

  // Scale reference driver standing near the fuel pump (~1.24m = ~1/3 of 1 story)
  const driver = createScalePedestrian(mats, false);
  driver.position.set(-1.6, PAD_Y, -0.45);
  driver.rotation.y = Math.PI * 0.15;
  propsGroup.add(driver);
  const driverRig = driver.userData.pedRig as PedestrianRig;
  // Fuel nozzle gripped in the right hand
  const nozzle = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.12), mats.tireDark));
  nozzle.position.set(0, -0.48, 0.04);
  const nozzleTip = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 5), mats.metalPole));
  nozzleTip.position.set(0, 0.18, 0);
  nozzle.add(nozzleTip);
  driverRig.armR.add(nozzle);

  // Customer stepping up to the vending machine outside the store
  const vendingGuest = createScalePedestrian(mats, true);
  vendingGuest.position.set(-3.3, PAD_Y, -7.0);
  vendingGuest.rotation.y = Math.PI / 2;
  propsGroup.add(vendingGuest);
  const vendingRig = vendingGuest.userData.pedRig as PedestrianRig;

  // One car cruising along the highway past the station forecourt
  const passingCar = createLowPolyCar(mats, 'carBodyNavy');
  passingCar.position.set(-70, 0.02, 6.8);
  passingCar.rotation.y = Math.PI / 2;
  propsGroup.add(passingCar);

  // Vending machine & trash-bin blocks outside convenience store
  const vending = createVendingMachine(mats, 'cyan');
  vending.position.set(-2.6, PAD_Y, -7.4);
  propsGroup.add(vending);

  for (const [tx, tz] of [
    [6.6, -7.4],
    [7.45, -7.4],
    [5.8, -1.4],
  ]) {
    const bin = new THREE.Group();
    const body = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.56, 0.86, 0.52, 0.04), mats.wallDarkC));
    body.castShadow = true;
    const lid = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.58), mats.metalPole));
    lid.position.y = 0.88;
    bin.add(body, lid);
    addContactShadow(bin, mats, 0.78, 0.74, 0.012);
    bin.position.set(tx, PAD_Y, tz);
    propsGroup.add(bin);
  }

  // Foreground concrete Jersey barriers along the road shoulder (darker foreground contrast)
  for (const bx of [-13.5, -10.8, -8.1, 8.8, 11.5]) {
    const barrier = new THREE.Group();
    const base = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(2.35, 0.42, 0.62, 0.04), mats.stoneEmbankmentDark));
    const upper = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(2.3, 0.44, 0.34, 0.04), mats.stoneEmbankmentDark));
    upper.position.y = 0.4;
    base.castShadow = true;
    upper.castShadow = true;
    barrier.add(base, upper);
    barrier.position.set(bx, 0.02, 13.65);
    propsGroup.add(barrier);
  }

  // Foreground abstract road-sign blocks along the shoulder (strictly NO text)
  const roadSignSpecs: Array<[number, number, number, boolean]> = [
    [-6.2, 13.8, 0.15, true],
    [6.8, 13.9, -0.22, false],
  ];
  for (const [sx, sz, rot, blueTop] of roadSignSpecs) {
    const rSign = new THREE.Group();
    const pole = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 2.35, 5), mats.metalPole));
    pole.position.y = 1.18;
    const board = tagMesh(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.62, 0.07),
        blueTop ? mats.signBlue : mats.safetyYellow,
      ),
      { isEmissive: blueTop },
    );
    board.position.set(0, 2.15, 0);
    rSign.add(pole, board);
    rSign.position.set(sx, 0.02, sz);
    rSign.rotation.y = rot;
    propsGroup.add(rSign);
  }

  // =========================================================================
  // 4. DISTANT RURAL FENCE, BUSHES & LOW TREE SILHOUETTES
  // =========================================================================
  // Rural wooden fence behind & flanking the station lot
  for (let fx = -48; fx <= 48; fx += 3.4) {
    const fz = -16.8;
    const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.14), mats.woodBrown));
    post.position.set(fx, 0.56, fz);
    surroundGroup.add(post);
  }
  for (const ry of [0.46, 0.88]) {
    const rail = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(96, 0.08, 0.07), mats.woodBrown));
    rail.position.set(0, ry, -16.8);
    surroundGroup.add(rail);
  }

  // Low dark green geometric tree clumps & bushes across rural fields
  const treePositions: Array<[number, number, number, boolean]> = [
    [-26, -18, 1.35, true],
    [-21, -22, 1.15, false],
    [-16, -20, 1.45, true],
    [-8, -24, 1.25, true],
    [4, -22, 1.5, true],
    [12, -21, 1.2, false],
    [19, -19, 1.4, true],
    [25, -23, 1.3, true],
    [32, -16, 1.15, false],
    [-34, -12, 1.25, true],
    [-38, 18, 1.15, false],
    [34, 18, 1.25, true],
    [-46, -24, 1.6, true],
    [44, -24, 1.55, true],
  ];
  for (const [tx, tz, sc, conifer] of treePositions) {
    const tree = createRuralTree(mats, sc, conifer);
    tree.position.set(tx, -0.02, tz);
    surroundGroup.add(tree);
  }

  // Low geometric bushes along fence & road verge
  for (const [bx, bz, bs] of [
    [-18, -15.6, 0.72],
    [-13.5, -15.8, 0.58],
    [15.8, -14.8, 0.68],
    [18.2, -12.4, 0.62],
    [-18.5, 14.6, 0.65],
    [16.8, 14.8, 0.7],
  ]) {
    const bush = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(bs, 0), mats.shrubDark));
    bush.position.set(bx, bs * 0.55, bz);
    surroundGroup.add(bush);
  }

  // =========================================================================
  // 5. SCALE GRID & LIGHTING (WARM-WHITE UNDER-CANOPY + STORE WARM YELLOW)
  // =========================================================================
  const grid = new THREE.GridHelper(64, 64, 0x3b82f6, 0x263156);
  grid.position.set(0, PAD_Y + 0.02, 0);
  scaleGridGroup.add(grid);

  const hemi = new THREE.HemisphereLight(0x5568b8, 0x22203e, 0.52);
  lightsGroup.add(hemi);

  const moonLight = new THREE.DirectionalLight(0x90a8f0, 0.36);
  moonLight.position.set(-22, 32, 18);
  if (!isSoftwareGl) {
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(1024, 1024);
    moonLight.shadow.camera.near = 4;
    moonLight.shadow.camera.far = 92;
    moonLight.shadow.camera.left = -26;
    moonLight.shadow.camera.right = 26;
    moonLight.shadow.camera.top = 24;
    moonLight.shadow.camera.bottom = -22;
    moonLight.shadow.bias = -0.0005;
    moonLight.shadow.normalBias = 0.036;
    moonLight.shadow.radius = 4.5;
  }
  lightsGroup.add(moonLight);

  const bounceFill = new THREE.DirectionalLight(0x6e7ed4, 0.2);
  bounceFill.position.set(20, 12, 16);
  lightsGroup.add(bounceFill);

  // Key warm-white under-canopy lights + warm yellow store glow + blue sign accent
  const canopyLightL = new THREE.PointLight(0xfff1dc, 6.2, 22, 1.5);
  canopyLightL.position.set(-2.6, 3.8, -1.4);
  const canopyLightR = new THREE.PointLight(0xfff1dc, 6.2, 22, 1.5);
  canopyLightR.position.set(3.2, 3.8, -1.4);
  const storeLight = new THREE.PointLight(0xffbd5c, 4.6, 18, 1.55);
  storeLight.position.set(3.2, 2.4, -6.8);
  const lampPostLightA = new THREE.PointLight(0xffe8c8, 3.4, 18, 1.6);
  lampPostLightA.position.set(-10.8, 5.8, -8.5);
  const lampPostLightB = new THREE.PointLight(0xffe8c8, 3.4, 18, 1.6);
  lampPostLightB.position.set(12.2, 5.8, -7.8);
  const signBlueLight = new THREE.PointLight(0x3b82f6, 2.6, 14, 1.7);
  signBlueLight.position.set(-10.2, 5.6, 3.2);
  lightsGroup.add(
    canopyLightL,
    canopyLightR,
    storeLight,
    lampPostLightA,
    lampPostLightB,
    signBlueLight,
  );

  // =========================================================================
  // 6. WIREFRAMES & QUIET NIGHT IDLE ANIMATION
  // =========================================================================
  const dynamicWireframes: DynamicWireframeItem[] = [];
  buildLayerEdgeWireframes(focalGroup, wireframeGroup, dynamicWireframes, 'focal', mats.wireframeLine);
  buildLayerEdgeWireframes(surroundGroup, wireframeGroup, dynamicWireframes, 'surround', mats.wireframeLine);
  buildLayerEdgeWireframes(groundGroup, wireframeGroup, dynamicWireframes, 'ground', mats.wireframeLine);
  buildLayerEdgeWireframes(propsGroup, wireframeGroup, dynamicWireframes, 'props', mats.wireframeLine);

  const update = (_dt: number, elapsed: number) => {
    // Driver holding the nozzle toward the pump, other arm resting
    animatePedestrianRig(driver, 0, 0, elapsed, 2.7);
    driverRig.armR.rotation.x = -1.0 + Math.sin(elapsed * 1.1) * 0.05;
    driverRig.armL.rotation.x = -0.2;

    // Vending customer idling in front of the machine, occasionally reaching out
    animatePedestrianRig(vendingGuest, 0, 0, elapsed, 4.3);
    vendingRig.armL.rotation.x = -0.35;
    vendingRig.armR.rotation.x = Math.sin(elapsed * 0.9) > 0.6 ? -0.85 : -0.25;

    // Passing car cruising across the highway with spinning wheels
    const t = (elapsed * 0.055) % 1;
    passingCar.position.x = -70 + t * 140;
    const speed = 7.7;
    animateCarRig(passingCar, elapsed * speed / 0.34, elapsed, 1.2);

    // Price sign rows refreshing with a soft staggered pulse
    for (let i = 0; i < signRows.length; i++) {
      const pulse = 1 + 0.05 * Math.sin(elapsed * 1.8 - i * 0.7);
      signRows[i].scale.x = pulse;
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
    nightBgHex: 0x0a0d22,
    nightFogHex: 0x151838,
    nightFogDensity: 0.0095,
    bloomStrength: 0.24,
    bloomThreshold: 0.89,
  };
}
