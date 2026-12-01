import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { DynamicWireframeItem, WorldSceneBundle } from './types';
import {
  addContactShadow,
  animateCarRig,
  animatePedestrianRig,
  buildLayerEdgeWireframes,
  createBuildingBlock,
  createChamferedBoxGeometry,
  createLamppost,
  createLowPolyCar,
  createScalePedestrian,
  tagMesh,
} from './geometryBuilders';
import type { PedestrianRig } from './geometryBuilders';

const SIDEWALK_Y = 0.22;

/**
 * Rainy night sky dome with deep blue-to-purple gradient & thin clouds.
 */
function buildRainySky(mats: SceneMaterialLibrary): THREE.Group {
  const skyGroup = new THREE.Group();
  const skyGeo = new THREE.SphereGeometry(165, 20, 14);
  const posAttr = skyGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cH = new THREE.Color(0x281c4c);
  const cM = new THREE.Color(0x16173d);
  const cZ = new THREE.Color(0x0b0c26);
  const tmp = new THREE.Color();
  for (let i = 0; i < posAttr.count; i++) {
    const ny = THREE.MathUtils.clamp((posAttr.getY(i) + 10) / 145, 0, 1);
    if (ny < 0.36) tmp.copy(cH).lerp(cM, ny / 0.36);
    else tmp.copy(cM).lerp(cZ, (ny - 0.36) / 0.64);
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

  for (const [cx, cy, cz, cw, ch, cd] of [
    [-28, 32, -82, 30, 1.8, 8],
    [20, 36, -88, 34, 2.0, 9],
    [-4, 26, -72, 24, 1.5, 6],
  ]) {
    const c = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), mats.cloudBlock), { isSky: true });
    c.position.set(cx, cy, cz);
    skyGroup.add(c);
  }
  return skyGroup;
}

/**
 * Low-poly pedestrian holding a blocky rain umbrella.
 */
function createUmbrellaPedestrian(mats: SceneMaterialLibrary): THREE.Group {
  const ped = createScalePedestrian(mats, false);
  const pole = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.92, 5), mats.metalPole));
  pole.position.set(0.24, 1.24, 0.14);
  const canopy = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.24, 7), mats.awningTeal));
  canopy.position.set(0.24, 1.66, 0.14);
  canopy.castShadow = true;
  ped.add(pole, canopy);
  return ped;
}

/**
 * Builds Scene 09: Rainy Corner Convenience Store at Night.
 * Corner convenience store in midground with pale-blue glass storefront & door, awning columns,
 * cold-white glowing interior revealing shelf blocks & drink fridges, magenta/cyan/orange neon strips,
 * outdoor cooler, menu board blocks (zero text), umbrella stand, foreground wet street, crosswalk blocks,
 * bus-stop bench & sign pole (no text), GPU-rippling puddles reflecting cold white + neon,
 * fine animated rain lines falling under lights, and distant rainy curving street towers.
 */
export function buildKonbiniWorld(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const rootGroup = new THREE.Group();
  const skyGroup = buildRainySky(mats);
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
  // 1. WET CORNER STREET, SIDEWALK CURB, CROSSWALK & RIPPLING PUDDLES
  // =========================================================================
  const roadGeo = new THREE.PlaneGeometry(88, 96);
  roadGeo.rotateX(-Math.PI / 2);
  const road = tagMesh(new THREE.Mesh(roadGeo, mats.pavement));
  road.position.set(-4, 0, -18);
  road.receiveShadow = true;
  groundGroup.add(road);

  // L-shaped corner concrete sidewalk platform (y = 0..SIDEWALK_Y)
  const swMain = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(22, SIDEWALK_Y, 22, 0.05), mats.sidewalk));
  swMain.position.set(5.6, 0, -5.8);
  swMain.receiveShadow = true;
  groundGroup.add(swMain);

  // Crisp curb bevel blocks framing the corner intersection
  const curbFront = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(22.2, SIDEWALK_Y + 0.02, 0.28), mats.curb));
  curbFront.position.set(5.6, SIDEWALK_Y * 0.5, 5.2);
  const curbLeft = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, SIDEWALK_Y + 0.02, 22.2), mats.curb));
  curbLeft.position.set(-5.4, SIDEWALK_Y * 0.5, -5.8);
  groundGroup.add(curbFront, curbLeft);

  // Foreground crosswalk blocks at the road edge
  for (let i = 0; i < 6; i++) {
    const stripe = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.024, 3.0), mats.crosswalk));
    stripe.position.set(-3.2 + i * 1.32, 0.015, 7.6);
    groundGroup.add(stripe);
  }
  for (let i = 0; i < 5; i++) {
    const stripe2 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.024, 0.68), mats.crosswalk));
    stripe2.position.set(-7.9, 0.015, 3.2 - i * 1.32);
    groundGroup.add(stripe2);
  }

  // Rippling puddles reflecting cold white interior light + magenta & cyan neon blocks!
  const addRainPuddle = (
    x: number,
    z: number,
    w: number,
    l: number,
    y: number,
    mat1: THREE.MeshBasicMaterial,
    mat2?: THREE.MeshBasicMaterial,
  ) => {
    const pGeo = new THREE.PlaneGeometry(w, l, 6, 8);
    pGeo.rotateX(-Math.PI / 2);
    const p = tagMesh(new THREE.Mesh(pGeo, mats.puddleSurface), { isReflection: true });
    p.position.set(x, y, z);
    const r1 = tagMesh(new THREE.Mesh(pGeo, mat1), { isReflection: true });
    r1.position.set(x, y + 0.006, z);
    r1.renderOrder = 2;
    groundGroup.add(p, r1);
    if (mat2) {
      const r2Geo = new THREE.PlaneGeometry(w * 0.68, l * 0.84, 4, 6);
      r2Geo.rotateX(-Math.PI / 2);
      const r2 = tagMesh(new THREE.Mesh(r2Geo, mat2), { isReflection: true });
      r2.position.set(x + 0.25, y + 0.009, z - 0.14);
      r2.renderOrder = 2;
      groundGroup.add(r2);
    }
  };
  addRainPuddle(-0.8, 9.8, 2.8, 4.2, 0.022, mats.reflCold, mats.reflCyan);
  addRainPuddle(-7.4, 6.2, 2.5, 4.4, 0.022, mats.reflMagenta, mats.reflCold);
  addRainPuddle(-7.8, -4.6, 2.6, 4.8, 0.022, mats.reflCyan, mats.reflMagenta);
  addRainPuddle(4.8, 7.2, 2.2, 3.6, 0.022, mats.reflCold, mats.reflWarm);
  addRainPuddle(1.2, 3.2, 1.8, 2.5, SIDEWALK_Y + 0.02, mats.reflCold, mats.reflCyan);

  // =========================================================================
  // 2. FOCAL POINT: CORNER CONVENIENCE STORE WITH VISIBLE COLD-WHITE INTERIOR
  // =========================================================================
  const storeGroup = new THREE.Group();
  storeGroup.position.set(4.8, SIDEWALK_Y, -4.8);

  const sw = 10.6;
  const sd = 8.4;
  const sh = 4.1;

  // Back & right solid dark gray walls + cold-white glowing interior ceiling/floor
  const backWall = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 0.38), mats.wallDarkB));
  backWall.position.set(0, sh * 0.5, -sd * 0.5 + 0.19);
  backWall.castShadow = true;
  const rightWall = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.38, sh, sd), mats.wallDarkA));
  rightWall.position.set(sw * 0.5 - 0.19, sh * 0.5, 0);
  rightWall.castShadow = true;
  const storeRoof = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(sw + 0.4, 0.65, sd + 0.4, 0.08), mats.roofDark));
  storeRoof.position.set(0, sh, 0);
  storeRoof.castShadow = true;
  const interiorFloor = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(sw - 0.4, 0.08, sd - 0.4), mats.concreteLight));
  interiorFloor.position.set(0, 0.04, 0);
  storeGroup.add(backWall, rightWall, storeRoof, interiorFloor);

  // Cold-white interior ceiling light panels
  for (const lz of [-1.8, 1.4]) {
    const panel = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.08, 0.46), mats.windowColdWhite), {
      isEmissive: true,
    });
    panel.position.set(-0.4, sh - 0.12, lz);
    storeGroup.add(panel);
  }

  // Interior Rows of Small Shelf Blocks + Colorful Product Blocks + Glowing Drink Fridges!
  for (const sz of [-0.6, 1.4]) {
    const shelf = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(4.2, 1.42, 0.68, 0.04), mats.stoneEmbankment));
    shelf.position.set(0.2, 0.08, sz);
    storeGroup.add(shelf);
    // Simplified small product color blocks along shelf rows
    const prodMats = [mats.neonOrange, mats.awningTeal, mats.neonMagenta, mats.safetyYellow, mats.ceramicCream];
    for (let p = 0; p < 7; p++) {
      const box = tagMesh(
        new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.24), prodMats[p % prodMats.length]),
      );
      box.position.set(-1.6 + p * 0.54, 1.56, sz + 0.12);
      storeGroup.add(box);
    }
  }
  // Glowing Cold-White Drink Fridges lining the back interior wall
  for (let f = 0; f < 5; f++) {
    const fx = -3.4 + f * 1.55;
    const fridgeFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.38, 2.45, 0.72), mats.metalPole));
    fridgeFrame.position.set(fx, 1.3, -sd * 0.5 + 0.76);
    const fridgeGlow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.16, 2.05, 0.14), mats.windowColdWhite), {
      isEmissive: true,
    });
    fridgeGlow.position.set(fx, 1.38, -sd * 0.5 + 1.1);
    storeGroup.add(fridgeFrame, fridgeGlow);
  }
  // Checkout counter near front-right corner
  const counter = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.1, 0.96, 3.2, 0.05), mats.stoneEmbankmentDark));
  counter.position.set(3.6, 0.08, 0.8);
  storeGroup.add(counter);

  // Storefront Glass Wall, Pale-Blue Glass Panes, Dark Metal Mullions & Entrance Door (door frame above head ~2.35m)
  const frontTopBeam = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(sw, 1.05, 0.34), mats.wallDarkA));
  frontTopBeam.position.set(0, sh - 0.52, sd * 0.5 - 0.14);
  const leftTopBeam = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.05, sd), mats.wallDarkA));
  leftTopBeam.position.set(-sw * 0.5 + 0.14, sh - 0.52, 0);
  storeGroup.add(frontTopBeam, leftTopBeam);

  // Pale-blue glass panes on both front (+Z) and side (-X) corner facades
  const frontGlass = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(sw - 0.8, 2.95, 0.08), mats.glassPaleBlue));
  frontGlass.position.set(0, 1.52, sd * 0.5 - 0.14);
  const sideGlass = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.95, sd - 0.8), mats.glassPaleBlue));
  sideGlass.position.set(-sw * 0.5 + 0.14, 1.52, 0);
  storeGroup.add(frontGlass, sideGlass);

  // Evenly spaced vertical metal window mullions + entrance door frame
  for (let mx = -sw * 0.5 + 0.18; mx <= sw * 0.5 - 0.18; mx += 1.72) {
    const mul = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 3.05, 0.18), mats.metalPole));
    mul.position.set(mx, 1.52, sd * 0.5 - 0.14);
    storeGroup.add(mul);
  }
  for (let mz = -sd * 0.5 + 0.18; mz <= sd * 0.5 - 0.18; mz += 1.65) {
    const mul = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.05, 0.11), mats.metalPole));
    mul.position.set(-sw * 0.5 + 0.14, 1.52, mz);
    storeGroup.add(mul);
  }
  // Entrance sliding door transom bar at y = 2.35m (above head)
  const doorHeader = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.24), mats.metalPole));
  doorHeader.position.set(-1.6, 2.38, sd * 0.5 - 0.12);
  storeGroup.add(doorHeader);

  // Twin sliding glass door panels under the header (auto open/close cycle)
  const doorPanelL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.98, 2.28, 0.06), mats.glassPaleBlue));
  doorPanelL.position.set(-2.1, 1.18, sd * 0.5 - 0.1);
  doorPanelL.userData.isDynamic = true;
  const doorPanelR = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.98, 2.28, 0.06), mats.glassPaleBlue));
  doorPanelR.position.set(-1.1, 1.18, sd * 0.5 - 0.1);
  doorPanelR.userData.isDynamic = true;
  const doorFrameL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.3, 0.1), mats.metalPole));
  doorFrameL.position.set(-0.46, 0, 0);
  const doorFrameR = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.3, 0.1), mats.metalPole));
  doorFrameR.position.set(0.46, 0, 0);
  doorPanelL.add(doorFrameL);
  doorPanelR.add(doorFrameR);
  storeGroup.add(doorPanelL, doorPanelR);

  // Wrap-Around Convenience Store Awning Block + Slim Support Columns + 3-Tone Neon Sign Strips (NO text!)
  const awningF = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(sw + 1.8, 0.62, 1.75), mats.wallDarkC));
  awningF.position.set(-0.6, 3.55, sd * 0.5 + 0.72);
  awningF.castShadow = true;
  const awningL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.62, sd + 1.8), mats.wallDarkC));
  awningL.position.set(-sw * 0.5 - 0.72, 3.55, 0.6);
  awningL.castShadow = true;
  storeGroup.add(awningF, awningL);

  // Crisp 3-stripe convenience store fascia neon strips (cyan, magenta, small orange accent — zero text)
  const fasciaStrips: Array<{ y: number; mat: THREE.MeshStandardMaterial }> = [
    { y: 3.74, mat: mats.neonCyan },
    { y: 3.54, mat: mats.neonMagenta },
    { y: 3.36, mat: mats.neonOrange },
  ];
  for (const fs of fasciaStrips) {
    const sf = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(sw + 1.84, 0.1, 0.08), fs.mat), { isEmissive: true });
    sf.position.set(-0.6, fs.y, sd * 0.5 + 1.6);
    const sl = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, sd + 1.84), fs.mat), { isEmissive: true });
    sl.position.set(-sw * 0.5 - 1.6, fs.y, 0.6);
    storeGroup.add(sf, sl);
  }

  // Awning support columns along the corner sidewalk
  for (const [cx, cz] of [
    [-sw * 0.5 - 1.4, sd * 0.5 + 1.4],
    [0.2, sd * 0.5 + 1.4],
    [sw * 0.5 + 0.1, sd * 0.5 + 1.4],
    [-sw * 0.5 - 1.4, -0.4],
    [-sw * 0.5 - 1.4, -sd * 0.5 + 0.2],
  ]) {
    const col = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.3, 0.18), mats.metalPole));
    col.position.set(cx, 1.65, cz);
    col.castShadow = true;
    storeGroup.add(col);
  }

  // Upper 2-story dark apartment block resting above the corner store for crisp vertical massing
  const upperMass = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(sw - 0.6, 6.2, sd - 0.6, 0.14), mats.wallDarkA));
  upperMass.position.set(0.2, sh + 0.6, -0.2);
  upperMass.castShadow = true;
  storeGroup.add(upperMass);
  for (let floor = 0; floor < 2; floor++) {
    for (let col = 0; col < 3; col++) {
      const lit = (floor === 0 && col === 1) || (floor === 1 && col === 2);
      const w = tagMesh(
        new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.86, 0.14), lit ? mats.windowWarm : mats.windowDark),
        { isEmissive: lit },
      );
      w.position.set(-2.4 + col * 2.5, sh + 2.2 + floor * 2.8, sd * 0.5 - 0.42);
      storeGroup.add(w);
    }
  }
  focalGroup.add(storeGroup);

  // =========================================================================
  // 3. MIDGROUND & FOREGROUND PROPS: OUTDOOR COOLER, MENU BOARD, UMBRELLA STAND, BUS STOP
  // =========================================================================
  // Outdoor glowing cooler & abstract menu board block outside the entrance
  const cooler = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.15, 1.85, 0.78, 0.05), mats.wallDarkB));
  cooler.position.set(7.6, SIDEWALK_Y, 0.05);
  cooler.castShadow = true;
  const coolerGlow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.25, 0.1), mats.windowColdWhite), {
    isEmissive: true,
  });
  coolerGlow.position.set(7.6, SIDEWALK_Y + 1.05, 0.44);
  propsGroup.add(cooler, coolerGlow);

  // Abstract A-frame menu board block (no text!)
  const menuBoard = new THREE.Group();
  menuBoard.position.set(1.2, SIDEWALK_Y, 1.9);
  menuBoard.rotation.y = -0.35;
  const boardBody = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.05, 0.12), mats.slateBoard));
  boardBody.position.y = 0.55;
  const boardBar1 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.15), mats.neonOrange), {
    isEmissive: true,
  });
  boardBar1.position.set(0, 0.76, 0);
  const boardBar2 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.15), mats.neonCyan), {
    isEmissive: true,
  });
  boardBar2.position.set(0, 0.52, 0);
  menuBoard.add(boardBody, boardBar1, boardBar2);
  propsGroup.add(menuBoard);

  // Umbrella stand with colorful folded umbrellas by the store entrance
  const uStand = new THREE.Group();
  uStand.position.set(4.5, SIDEWALK_Y, 0.55);
  const rack = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.34), mats.metalPole));
  rack.position.y = 0.26;
  uStand.add(rack);
  const uMats = [mats.awningMagenta, mats.awningTeal, mats.safetyYellow, mats.awningOchre];
  for (let u = 0; u < 4; u++) {
    const umb = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.78, 6), uMats[u]));
    umb.position.set(-0.2 + u * 0.13, 0.46, 0);
    umb.rotation.z = (u - 1.5) * 0.08;
    uStand.add(umb);
  }
  propsGroup.add(uStand);

  // Foreground Bus-Stop Bench & Sign Pole (zero text!)
  const busStop = new THREE.Group();
  busStop.position.set(-3.4, SIDEWALK_Y, 3.6);
  const bSeat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.52), mats.benchWood));
  bSeat.position.set(0, 0.46, 0);
  bSeat.castShadow = true;
  const bBack = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.44, 0.09), mats.benchWood));
  bBack.position.set(0, 0.74, -0.22);
  for (const lx of [-0.88, 0.88]) {
    const leg = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.46, 0.44), mats.metalPole));
    leg.position.set(lx, 0.23, 0);
    busStop.add(leg);
  }
  const signPole = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.85, 6), mats.metalPole));
  signPole.position.set(-1.35, 1.42, 0.1);
  const signDisc = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 8), mats.neonCyan), {
    isEmissive: true,
  });
  signDisc.rotation.x = Math.PI / 2;
  signDisc.position.set(-1.35, 2.7, 0.1);
  busStop.add(bSeat, bBack, signPole, signDisc);
  addContactShadow(busStop, mats, 2.6, 1.1, 0.012);
  propsGroup.add(busStop);

  // Street lamppost on the opposite corner
  const streetLamp = createLamppost(mats);
  streetLamp.position.set(-4.6, SIDEWALK_Y, -1.8);
  streetLamp.rotation.y = -Math.PI * 0.5;
  propsGroup.add(streetLamp);

  // Distant rainy corner towers curving into mist
  const distantTowers = [
    { x: -16, z: -14, w: 7.5, d: 6.5, s: 4, seed: 71 },
    { x: -18, z: -26, w: 8.5, d: 7.2, s: 5, seed: 72 },
    { x: -14, z: -38, w: 9.0, d: 7.5, s: 6, seed: 73 },
    { x: 18, z: -18, w: 8.2, d: 7.0, s: 5, seed: 74 },
    { x: 16, z: -34, w: 9.2, d: 7.6, s: 6, seed: 75 },
    { x: 2, z: -42, w: 11.0, d: 8.0, s: 7, seed: 76 },
  ];
  for (const dt of distantTowers) {
    const b = createBuildingBlock(
      {
        width: dt.w,
        depth: dt.d,
        stories: dt.s,
        roofType: dt.seed % 2 === 0 ? 'flat' : 'stepped',
        wallMatKey: 'wallDistant',
        seed: dt.seed,
        isDistant: true,
        hasAntenna: dt.s >= 6,
      },
      mats,
    );
    b.position.set(dt.x, 0, dt.z);
    surroundGroup.add(b);
  }

  // Animated umbrella pedestrian strolling along the wet sidewalk + browsing customer + passing car
  const umbrellaWalker = createUmbrellaPedestrian(mats);
  umbrellaWalker.position.set(-2.6, SIDEWALK_Y, 2.2);
  propsGroup.add(umbrellaWalker);

  const shopper = createScalePedestrian(mats, true);
  shopper.position.set(3.2, SIDEWALK_Y + 0.08, -3.2);
  shopper.rotation.y = Math.PI * 0.85;
  propsGroup.add(shopper);
  const shopperRig = shopper.userData.pedRig as PedestrianRig;

  // Store clerk minding the checkout counter inside the store
  const clerk = createScalePedestrian(mats, false);
  clerk.position.set(9.15, SIDEWALK_Y + 0.08, -4.0);
  clerk.rotation.y = -Math.PI * 0.5; // face -X across the counter
  propsGroup.add(clerk);
  const clerkRig = clerk.userData.pedRig as PedestrianRig;

  // Expanding raindrop ripple rings on two foreground puddles
  const ripples: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }> = [];
  for (const [px, pz, ph] of [
    [-0.8, 9.8, 0.0],
    [-0.4, 10.4, 0.45],
    [-1.3, 9.2, 0.75],
    [4.8, 7.2, 0.2],
    [5.2, 7.8, 0.6],
    [4.4, 6.7, 0.9],
  ]) {
    const rMat = (mats.reflCold as THREE.MeshBasicMaterial).clone();
    rMat.transparent = true;
    rMat.opacity = 0.4;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.14, 10), rMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(px, 0.035, pz);
    ring.userData.isDynamic = true;
    propsGroup.add(ring);
    ripples.push({ mesh: ring, mat: rMat, phase: ph });
  }

  const rainyCar = createLowPolyCar(mats, 'carBodySlate');
  rainyCar.position.set(-8.6, 0, -28);
  propsGroup.add(rainyCar);

  // =========================================================================
  // 4. FINE ANIMATED RAIN LINES UNDER LIGHTS (Sleek Thin Streaks)
  // =========================================================================
  const RAIN_COUNT = 260;
  const rainPositions = new Float32Array(RAIN_COUNT * 2 * 3);
  const rainSpeeds = new Float32Array(RAIN_COUNT);
  let rSeed = 9091;
  const rRand = () => {
    rSeed = (rSeed * 16807) % 2147483647;
    return (rSeed - 1) / 2147483646;
  };
  for (let i = 0; i < RAIN_COUNT; i++) {
    const rx = -14 + rRand() * 28;
    const ry = 0.6 + rRand() * 13.5;
    const rz = -16 + rRand() * 30;
    const len = 0.65 + rRand() * 0.55;
    rainPositions[i * 6] = rx;
    rainPositions[i * 6 + 1] = ry;
    rainPositions[i * 6 + 2] = rz;
    rainPositions[i * 6 + 3] = rx - 0.08;
    rainPositions[i * 6 + 4] = ry - len;
    rainPositions[i * 6 + 5] = rz + 0.04;
    rainSpeeds[i] = 11.5 + rRand() * 5.0;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainLines = new THREE.LineSegments(rainGeo, mats.rainLine);
  rainLines.frustumCulled = false;
  propsGroup.add(rainLines);

  // =========================================================================
  // 5. SOFT RAINY CORNER LIGHTING RIG (60% Dark Base, 20% Cold White, 20% Neon)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0x5b6ec0, 0x262044, 0.54);
  hemiLight.position.set(0, 36, 0);
  lightsGroup.add(hemiLight);

  const moonLight = new THREE.DirectionalLight(0x94acf4, 0.36);
  moonLight.position.set(-22, 28, 18);
  moonLight.target.position.set(4, 1, -4);
  if (!isSoftwareGl) {
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(2048, 2048);
    moonLight.shadow.radius = 4.5;
    moonLight.shadow.camera.near = 6;
    moonLight.shadow.camera.far = 82;
    const d = 24;
    moonLight.shadow.camera.left = -d;
    moonLight.shadow.camera.right = d;
    moonLight.shadow.camera.top = d;
    moonLight.shadow.camera.bottom = -d;
    moonLight.shadow.bias = -0.0005;
    moonLight.shadow.normalBias = 0.036;
  }
  const softBounce = new THREE.DirectionalLight(0x6c7bd0, 0.22);
  softBounce.position.set(20, 14, -18);
  lightsGroup.add(moonLight, moonLight.target, softBounce);

  // KEY: Cold white interior store light spilling softly onto the wet corner sidewalk
  const storeColdKey = new THREE.PointLight(0xd6ebff, 22, 18, 1.7);
  storeColdKey.position.set(3.2, 3.0, -1.6);
  const storeColdInside = new THREE.PointLight(0xd6ebff, 16, 14, 1.75);
  storeColdInside.position.set(5.2, 3.1, -5.2);
  // FILL: Magenta/cyan wall neon & warm street lamp
  const cornerCyanFill = new THREE.PointLight(0x00ecff, 11, 14, 1.78);
  cornerCyanFill.position.set(-1.6, 3.4, 0.4);
  const cornerMagFill = new THREE.PointLight(0xff2aa4, 11, 14, 1.78);
  cornerMagFill.position.set(3.4, 3.4, 1.2);
  const lampWarmFill = new THREE.PointLight(0xffc952, 11, 14, 1.75);
  lampWarmFill.position.set(-5.8, 5.1, -1.8);
  lightsGroup.add(storeColdKey, storeColdInside, cornerCyanFill, cornerMagFill, lampWarmFill);

  // Scale grid & wireframes
  const gridHelper = new THREE.GridHelper(38, 38, 0x00e8ff, 0x304075);
  gridHelper.position.set(0, 0.04, -2);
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

  const rainPosAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
  let pedPhase = 0;
  let lastPedX = -2.6;
  let carZ = -34;
  let carSpin = 0;

  const update = (dt: number, elapsed: number) => {
    // 1. Fine rain streaks falling smoothly through the cold white & neon lights
    for (let i = 0; i < RAIN_COUNT; i++) {
      const dy = rainSpeeds[i] * dt;
      let y0 = rainPosAttr.getY(i * 2) - dy;
      let y1 = rainPosAttr.getY(i * 2 + 1) - dy;
      if (y0 < 0.2) {
        const len = y0 - y1;
        y0 = 13.8;
        y1 = y0 - len;
      }
      rainPosAttr.setY(i * 2, y0);
      rainPosAttr.setY(i * 2 + 1, y1);
    }
    rainPosAttr.needsUpdate = true;

    // 2. Umbrella pedestrian strolling along the corner sidewalk
    const raw = Math.sin(elapsed * 0.28);
    const eased = Math.tanh(raw * 2.0) / Math.tanh(2.0);
    const targetX = 1.4 + eased * 4.8;
    const vx = (targetX - lastPedX) / Math.max(dt, 0.001);
    const spd = Math.abs(vx);
    lastPedX = targetX;
    umbrellaWalker.position.x = targetX;
    const blend = THREE.MathUtils.clamp(spd / 0.45, 0, 1);
    if (blend > 0.08) {
      umbrellaWalker.rotation.y = THREE.MathUtils.lerp(
        umbrellaWalker.rotation.y,
        vx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        Math.min(1, dt * 5),
      );
      pedPhase += spd * dt * 5.2;
    }
    animatePedestrianRig(umbrellaWalker, pedPhase, blend, elapsed, 0.9);

    // 2b. Inside shopper browsing the shelf: reach, inspect, put back
    animatePedestrianRig(shopper, 0, 0, elapsed, 3.1);
    const pick = 0.5 + 0.5 * Math.sin(elapsed * 0.5 + 0.8);
    shopperRig.armR.rotation.x = -0.3 - pick * 1.1;
    shopperRig.head.rotation.x = 0.08 + pick * 0.1;

    // 2c. Clerk at the counter: scanning items with small repeated arm sweeps
    animatePedestrianRig(clerk, 0, 0, elapsed, 5.2);
    clerkRig.armR.rotation.x = -0.75 + Math.sin(elapsed * 1.6) * 0.18;
    clerkRig.armL.rotation.x = -0.6 + Math.cos(elapsed * 1.3) * 0.1;
    clerkRig.head.rotation.x = 0.16;

    // 2d. Auto sliding entrance doors opening & closing on a gentle cycle
    const doorOpen = THREE.MathUtils.clamp((Math.sin(elapsed * 0.35) - 0.1) * 1.6, 0, 1);
    doorPanelL.position.x = -2.1 - doorOpen * 0.92;
    doorPanelR.position.x = -1.1 + doorOpen * 0.92;

    // 2e. Raindrop ripples expanding & fading on the puddles
    for (let i = 0; i < ripples.length; i++) {
      const rp = ripples[i];
      const t = (elapsed * 0.55 + rp.phase) % 1;
      const s = 0.5 + t * 3.2;
      rp.mesh.scale.setScalar(s);
      rp.mat.opacity = 0.42 * (1 - t);
    }

    // 3. Occasional car gliding down the wet side street
    const ds = 6.2 * dt;
    carZ += ds;
    if (carZ > 24) carZ = -48;
    rainyCar.position.set(-8.6, 0, carZ);
    carSpin += ds / 0.34;
    animateCarRig(rainyCar, carSpin, elapsed, 1.7);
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
    nightBgHex: 0x11122e,
    nightFogHex: 0x1d1842,
    nightFogDensity: 0.0155,
    bloomStrength: 0.28,
    bloomThreshold: 0.93,
  };
}
