import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { DynamicWireframeItem, WorldSceneBundle } from './types';
import {
  addContactShadow,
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
import { createHangingPowerCable } from './sceneOptimizer';
import { createPacer } from './miniLifeActs';

const CEILING_Y = 3.85;
const RAILING_H = 0.96; // Waist-height railing along ramp

/**
 * Low-poly parking barrier block (black & safety-yellow striped solid).
 */
function createBarrierBlock(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const base = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.55, 0.72, 0.44, 0.05), mats.stoneEmbankmentDark));
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  for (let i = 0; i < 3; i++) {
    const stripe = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.48), mats.safetyYellow));
    stripe.position.set(-0.46 + i * 0.46, 0.48, 0);
    group.add(stripe);
  }
  addContactShadow(group, mats, 1.85, 0.78, 0.012);
  return group;
}

/**
 * Corner oil drums + red fire-extinguisher cabinet & cylinder blocks.
 */
function createSafetyCornerProps(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();

  // Two matte dark steel oil drums
  const drumGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.92, 8);
  const drum1 = tagMesh(new THREE.Mesh(drumGeo, mats.containerTeal));
  drum1.position.set(-0.45, 0.46, 0.12);
  drum1.castShadow = true;
  const drum2 = tagMesh(new THREE.Mesh(drumGeo, mats.stoneEmbankmentDark));
  drum2.position.set(0.28, 0.46, -0.18);
  drum2.castShadow = true;

  // Rib bands on drums
  for (const [dx, dz] of [
    [-0.45, 0.12],
    [0.28, -0.18],
  ]) {
    for (const ry of [0.28, 0.64]) {
      const band = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 8), mats.metalPole));
      band.position.set(dx, ry, dz);
      group.add(band);
    }
  }
  group.add(drum1, drum2);

  // Red fire extinguisher stand & two slim cylinders
  const stand = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.62, 0.12, 0.42, 0.03), mats.metalPole));
  stand.position.set(1.05, 0, 0.15);
  group.add(stand);

  for (const fx of [0.9, 1.2]) {
    const body = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.52, 7), mats.fireRed));
    body.position.set(fx, 0.38, 0.15);
    body.castShadow = true;
    const nozzle = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.12), mats.metalPole));
    nozzle.position.set(fx, 0.68, 0.17);
    group.add(body, nozzle);
  }

  addContactShadow(group, mats, 2.4, 1.3, 0.012);
  return group;
}

/**
 * Stacked spare tires with one leaning against the pile (grounded at y = 0).
 */
function createTireStack(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const tireGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.18, 8);
  const hubGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.19, 8);
  for (let i = 0; i < 3; i++) {
    const tire = tagMesh(new THREE.Mesh(tireGeo, mats.tireDark));
    tire.position.y = 0.09 + i * 0.18;
    tire.castShadow = true;
    const hub = tagMesh(new THREE.Mesh(hubGeo, mats.metalPole));
    hub.position.y = 0.09 + i * 0.18;
    group.add(tire, hub);
  }
  const lean = tagMesh(new THREE.Mesh(tireGeo, mats.tireDark));
  lean.position.set(0.42, 0.34, 0.05);
  lean.rotation.z = 0.5;
  lean.castShadow = true;
  group.add(lean);
  addContactShadow(group, mats, 1.1, 1.0, 0.012);
  return group;
}

/**
 * Mobile steel tool chest with drawer fronts, top tray & side handle (grounded y = 0).
 */
function createToolChest(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const body = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.92, 0.78, 0.46, 0.05), mats.ductMetal));
  body.position.y = 0.42;
  body.castShadow = true;
  group.add(body);

  for (let d = 0; d < 3; d++) {
    const drawer = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.18, 0.04), mats.metalPole));
    drawer.position.set(0, 0.26 + d * 0.22, 0.24);
    group.add(drawer);
    const pull = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.03), mats.safetyYellow));
    pull.position.set(0, 0.26 + d * 0.22, 0.27);
    group.add(pull);
  }

  const tray = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 0.5), mats.metalPole));
  tray.position.y = 0.84;
  group.add(tray);
  const handle = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.5), mats.metalPole));
  handle.position.set(-0.5, 0.62, 0);
  group.add(handle);

  for (const [cx, cz] of [
    [-0.38, -0.16],
    [0.38, -0.16],
    [-0.38, 0.16],
    [0.38, 0.16],
  ] as const) {
    const caster = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 6), mats.tireDark));
    caster.rotation.z = Math.PI / 2;
    caster.position.set(cx, 0.07, cz);
    group.add(caster);
  }
  addContactShadow(group, mats, 1.2, 0.8, 0.012);
  return group;
}

/**
 * Low-poly mechanic jack stand (base + telescopic post + saddle), grounded at y = 0.
 */
function createJackStand(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const base = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.42, 0.08, 0.42, 0.03), mats.metalPole));
  base.position.y = 0.04;
  const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.14), mats.ductMetal));
  post.position.y = 0.33;
  post.castShadow = true;
  const saddle = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.2), mats.metalPole));
  saddle.position.y = 0.6;
  group.add(base, post, saddle);
  addContactShadow(group, mats, 0.6, 0.6, 0.012);
  return group;
}

/**
 * Builds Scene 07: Underground Parking Garage at Night.
 * Indoor multi-level concrete garage (NO outdoor sky), rows of square columns spaced two cars wide,
 * ceiling cold-white fluorescent tubes, ventilation ducts & conduits, neatly parked blocky cars
 * (with small yellow accent cars), foreground parking lines/bumpers/barriers/oil stains/rippling puddles,
 * midground turning lane, exit ramp with waist railing, stairwell & elevator shaft blocks,
 * teal/yellow abstract indicators (zero text), distant dark repeating column grid.
 */
export function buildGarageWorld(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const rootGroup = new THREE.Group();
  const skyGroup = new THREE.Group(); // Empty — strictly indoor garage, no outdoor sky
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
  // 1. INDOOR FLOOR, CEILING SLAB, STRUCTURAL BEAMS & PERIMETER WALLS
  // =========================================================================
  const floorGeo = new THREE.PlaneGeometry(54, 88);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = tagMesh(new THREE.Mesh(floorGeo, mats.stoneEmbankmentDark));
  floor.position.set(0, 0, -24);
  floor.receiveShadow = true;
  groundGroup.add(floor);

  // Darker driving lane asphalt strip down the center (leading line)
  const laneGeo = new THREE.PlaneGeometry(7.2, 82);
  laneGeo.rotateX(-Math.PI / 2);
  const lane = tagMesh(new THREE.Mesh(laneGeo, mats.pavement));
  lane.position.set(0, 0.012, -24);
  lane.receiveShadow = true;
  groundGroup.add(lane);

  // Closed concrete ceiling slab (strictly indoor, zero outdoor sky)
  const ceiling = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(56, 0.6, 90), mats.wallForeground));
  ceiling.position.set(0, CEILING_Y + 0.3, -24);
  surroundGroup.add(ceiling);

  // Perimeter retaining walls (left, right, far end, and behind camera)
  const leftWall = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.8, CEILING_Y + 0.4, 90), mats.wallDarkC));
  leftWall.position.set(-22, CEILING_Y * 0.5, -24);
  leftWall.receiveShadow = true;
  const rightWall = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.8, CEILING_Y + 0.4, 90), mats.wallDarkC));
  rightWall.position.set(22, CEILING_Y * 0.5, -24);
  rightWall.receiveShadow = true;
  const farWall = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(46, CEILING_Y + 0.4, 1.0), mats.wallForeground));
  farWall.position.set(0, CEILING_Y * 0.5, -68);
  const backWall = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(46, CEILING_Y + 0.4, 1.0), mats.wallForeground));
  backWall.position.set(0, CEILING_Y * 0.5, 20);
  surroundGroup.add(leftWall, rightWall, farWall, backWall);

  // =========================================================================
  // 2. REPEATING SQUARE COLUMN GRID (Spaced 2 Cars Wide = ~6.4m), BEAMS, DUCTS & TUBES
  // =========================================================================
  const colXs = [-14.2, -4.6, 4.6, 14.2];
  const colZs = [12, 4.5, -3.0, -10.5, -18.0, -25.5, -33.0, -40.5, -48.0, -55.5];

  for (let zi = 0; zi < colZs.length; zi++) {
    const cz = colZs[zi];
    const isMidground = zi >= 1 && zi <= 5;
    const targetGrp = isMidground ? focalGroup : surroundGroup;

    // Transverse overhead concrete beam connecting each column row
    const beam = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(44, 0.46, 0.52), mats.rooftopWallDark));
    beam.position.set(0, CEILING_Y - 0.23, cz);
    targetGrp.add(beam);

    for (let xi = 0; xi < colXs.length; xi++) {
      const cx = colXs[xi];
      const col = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.82, CEILING_Y, 0.82, 0.05), mats.stoneEmbankment));
      col.position.set(cx, 0, cz);
      if (zi <= 5) {
        col.castShadow = true;
        col.receiveShadow = true;
      }
      targetGrp.add(col);

      // Matte concrete bumper plinth + subtle teal/yellow zone stripe on aisle-facing columns
      const plinth = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.52, 0.92), mats.stoneEmbankmentDark));
      plinth.position.set(cx, 0.26, cz);
      targetGrp.add(plinth);

      if (Math.abs(cx) < 6 && zi >= 1 && zi <= 6) {
        const stripeMat = zi % 2 === 0 ? mats.safetyYellow : mats.containerTeal;
        const band = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.26, 0.86), stripeMat));
        band.position.set(cx, 1.32, cz);
        targetGrp.add(band);

        // Small abstract square indicator light block mounted on column (NO text)
        if (zi <= 4) {
          const ind = tagMesh(
            new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.08), zi % 2 === 0 ? mats.neonTeal : mats.neonYellow),
            { isEmissive: true },
          );
          ind.position.set(cx, 2.38, cz + 0.43);
          targetGrp.add(ind);
        }
      }
    }
  }

  // Longitudinal overhead beams + galvanized ventilation ducts & exposed conduits along column tops
  for (const bx of [-4.6, 4.6]) {
    const longBeam = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.42, 82), mats.rooftopWallDark));
    longBeam.position.set(bx, CEILING_Y - 0.21, -24);
    focalGroup.add(longBeam);

    // Rectangular ventilation duct running alongside the column top
    const ductX = bx > 0 ? bx + 1.05 : bx - 1.05;
    const duct = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 76), mats.ductMetal));
    duct.position.set(ductX, CEILING_Y - 0.56, -24);
    focalGroup.add(duct);

    // Duct hanger brackets + collar joints
    for (let jz = 10; jz >= -52; jz -= 7.5) {
      const collar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.5, 0.14), mats.metalPole));
      collar.position.set(ductX, CEILING_Y - 0.56, jz);
      focalGroup.add(collar);
    }

    // Twin slim exposed cable conduits along the inner column edge
    for (const cy of [CEILING_Y - 0.54, CEILING_Y - 0.72]) {
      const pipe = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 76, 6), mats.metalPole));
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(bx + (bx > 0 ? -0.46 : 0.46), cy, -24);
      focalGroup.add(pipe);
    }
  }

  // Ceiling Cold-White Fluorescent Tube Light Rows (slim cold white glowing strips)
  const tubeZs = [8.2, 0.8, -6.7, -14.2, -21.7, -29.2, -36.7, -44.2, -51.7];
  for (let i = 0; i < tubeZs.length; i++) {
    const tz = tubeZs[i];
    // Center driving lane tube + flanking bay tubes
    for (const tx of [-9.4, 0, 9.4]) {
      const housing = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.1, 0.24), mats.metalPole));
      housing.position.set(tx, CEILING_Y - 0.06, tz);
      const isLit = i <= 6 || tx === 0;
      const strip = tagMesh(
        new THREE.Mesh(
          new THREE.BoxGeometry(2.2, 0.07, 0.14),
          isLit ? mats.windowColdWhite : mats.concreteLight,
        ),
        { isEmissive: isLit },
      );
      strip.position.set(tx, CEILING_Y - 0.12, tz);
      (i <= 5 ? focalGroup : surroundGroup).add(housing, strip);
    }
  }

  // Hanging abstract direction / bay-indicator light boxes (blue-green & yellow, strictly NO text)
  const addDirectionBox = (x: number, y: number, z: number, colorMat: THREE.MeshStandardMaterial) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const housing = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.38, 0.18), mats.metalPole));
    const panel = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.24, 0.22), colorMat), { isEmissive: true });
    // Abstract geometric chevron block (no text!)
    const chev = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.25), mats.windowColdWhite), {
      isEmissive: true,
    });
    chev.rotation.z = Math.PI / 4;
    chev.position.x = 0.36;
    for (const rx of [-0.48, 0.48]) {
      const rod = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.65, 5), mats.metalPole));
      rod.position.set(rx, 0.45, 0);
      g.add(rod);
    }
    g.add(housing, panel, chev);
    focalGroup.add(g);
  };
  addDirectionBox(0, CEILING_Y - 0.72, -2.5, mats.neonTeal);
  addDirectionBox(-2.2, CEILING_Y - 0.72, -17.5, mats.neonTeal);
  addDirectionBox(2.4, CEILING_Y - 0.72, -25.0, mats.neonYellow);

  // =========================================================================
  // 3. PARKING LINES, TIRE BUMPERS, TURNING LANE MARKERS, OIL STAINS & RIPPLING PUDDLES
  // =========================================================================
  const lineMat = mats.concreteLight;
  // Longitudinal aisle boundary lines
  for (const lx of [-3.65, 3.65]) {
    const border = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 74), lineMat));
    border.position.set(lx, 0.015, -22);
    groundGroup.add(border);
  }
  // Center dashed lane dividers + turning lane arrow blocks (abstract chevrons)
  for (let dz = 14; dz >= -54; dz -= 4.2) {
    const dash = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.022, 1.9), mats.safetyYellow));
    dash.position.set(0, 0.016, dz);
    groundGroup.add(dash);
  }

  // Stall divider lines & concrete tire bumper blocks on both sides (2 stalls per 7.5m column bay)
  for (let bay = 0; bay < 8; bay++) {
    const bayStartZ = 12.0 - bay * 7.5;
    for (let slot = 0; slot < 2; slot++) {
      const slotZ = bayStartZ - 1.95 - slot * 3.55;
      // Skip right-side ramp entrance zone (bay 3-4)
      const skipRight = bay >= 3 && bay <= 4;

      // Left stall divider line + tire bumper
      const lLine = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.02, 0.12), lineMat));
      lLine.position.set(-6.9, 0.015, slotZ + 1.75);
      groundGroup.add(lLine);

      const lBumper = tagMesh(
        new THREE.Mesh(createChamferedBoxGeometry(0.24, 0.16, 1.85, 0.04), mats.concreteLight),
      );
      lBumper.position.set(-9.1, 0, slotZ);
      lBumper.castShadow = true;
      groundGroup.add(lBumper);

      if (!skipRight) {
        const rLine = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.02, 0.12), lineMat));
        rLine.position.set(6.9, 0.015, slotZ + 1.75);
        groundGroup.add(rLine);

        const rBumper = tagMesh(
          new THREE.Mesh(createChamferedBoxGeometry(0.24, 0.16, 1.85, 0.04), mats.concreteLight),
        );
        rBumper.position.set(9.1, 0, slotZ);
        rBumper.castShadow = true;
        groundGroup.add(rBumper);
      }
    }
  }

  // Foreground dark oil-stain patches in parking bays
  const addOilPatch = (x: number, z: number, rx: number, rz: number, rot: number) => {
    const shape = new THREE.Shape();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = 0.8 + ((i * 13) % 5) * 0.07;
      if (i === 0) shape.moveTo(Math.cos(a) * rx * r, Math.sin(a) * rz * r);
      else shape.lineTo(Math.cos(a) * rx * r, Math.sin(a) * rz * r);
    }
    shape.closePath();
    const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
    const m = tagMesh(new THREE.Mesh(g, mats.oilStain), { isReflection: true });
    m.position.set(x, 0.019, z);
    m.rotation.y = rot;
    groundGroup.add(m);
  };
  addOilPatch(-6.4, 9.8, 1.05, 0.78, 0.3);
  addOilPatch(6.2, 6.4, 0.92, 0.72, -0.4);
  addOilPatch(-1.6, 5.2, 0.85, 0.65, 0.2);
  addOilPatch(5.8, -4.6, 1.1, 0.82, 0.5);

  // Small indoor puddles reflecting cold fluorescent tube light & teal indicators (GPU ripple shader!)
  const addGaragePuddle = (
    x: number,
    z: number,
    w: number,
    l: number,
    mat1: THREE.MeshBasicMaterial,
    mat2?: THREE.MeshBasicMaterial,
  ) => {
    const pGeo = new THREE.PlaneGeometry(w, l, 6, 8);
    pGeo.rotateX(-Math.PI / 2);
    const p = tagMesh(new THREE.Mesh(pGeo, mats.puddleSurface), { isReflection: true });
    p.position.set(x, 0.022, z);
    const r1 = tagMesh(new THREE.Mesh(pGeo, mat1), { isReflection: true });
    r1.position.set(x, 0.028, z);
    r1.renderOrder = 2;
    groundGroup.add(p, r1);
    if (mat2) {
      const r2Geo = new THREE.PlaneGeometry(w * 0.65, l * 0.82, 4, 6);
      r2Geo.rotateX(-Math.PI / 2);
      const r2 = tagMesh(new THREE.Mesh(r2Geo, mat2), { isReflection: true });
      r2.position.set(x + 0.15, 0.031, z - 0.1);
      r2.renderOrder = 2;
      groundGroup.add(r2);
    }
  };
  addGaragePuddle(1.2, 7.2, 1.8, 3.2, mats.reflCold);
  addGaragePuddle(-1.5, 1.4, 1.9, 3.8, mats.reflCold, mats.reflCyan);
  addGaragePuddle(1.4, -7.2, 2.0, 4.0, mats.reflCold);
  addGaragePuddle(-1.2, -14.8, 1.8, 3.6, mats.reflCold, mats.reflCyan);

  // =========================================================================
  // 4. MIDGROUND EXIT RAMP (WITH WAIST RAILING), STAIRWELL & ELEVATOR SHAFT BLOCKS
  // =========================================================================
  // Sloped exit ramp rising along the right side (x = 7.2..12.8, z = -10..-23)
  const rampGroup = new THREE.Group();
  const rampDeck = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.36, 14.5), mats.stoneEmbankment));
  rampDeck.position.set(10.2, 1.95, -17.2);
  rampDeck.rotation.x = 0.27;
  rampDeck.receiveShadow = true;
  rampDeck.castShadow = true;
  rampGroup.add(rampDeck);

  // Ramp side concrete curb wall & waist-height metal railing
  for (const rx of [7.55, 12.85]) {
    const curbWall = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.52, 14.4), mats.stoneEmbankmentDark));
    curbWall.position.set(rx, 2.25, -17.2);
    curbWall.rotation.x = 0.27;
    rampGroup.add(curbWall);

    const railTop = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 14.2), mats.metalPole));
    railTop.position.set(rx, 2.25 + RAILING_H * 0.72, -17.2);
    railTop.rotation.x = 0.27;
    rampGroup.add(railTop);
  }
  // Glowing teal exit portal strip at top of ramp
  const exitGlow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.26, 0.14), mats.neonTeal), {
    isEmissive: true,
  });
  exitGlow.position.set(10.2, 3.45, -23.8);
  rampGroup.add(exitGlow);
  focalGroup.add(rampGroup);

  // Midground Stairwell & Elevator Shaft Core Block on far-left bay (x = -14.8, z = -18..-26)
  const coreGroup = new THREE.Group();
  coreGroup.position.set(-14.6, 0, -21.5);
  const shaftBlock = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(5.4, CEILING_Y, 8.6, 0.12), mats.wallDarkB),
  );
  shaftBlock.castShadow = true;
  shaftBlock.receiveShadow = true;
  coreGroup.add(shaftBlock);

  // Elevator recessed door pair + glowing teal call indicator
  const elevFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.45, 2.15), mats.metalPole));
  elevFrame.position.set(2.7, 1.24, 1.8);
  const elevDoorL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.28, 0.92), mats.ductMetal));
  elevDoorL.position.set(2.74, 1.15, 1.32);
  const elevDoorR = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.28, 0.92), mats.ductMetal));
  elevDoorR.position.set(2.74, 1.15, 2.28);
  const elevIndicator = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.56), mats.neonTeal), {
    isEmissive: true,
  });
  elevIndicator.position.set(2.76, 2.68, 1.8);

  // Stairwell access door + cold-white transom window
  const stairDoor = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.3, 1.25), mats.containerTeal));
  stairDoor.position.set(2.74, 1.15, -2.1);
  const stairLight = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 1.25), mats.windowColdWhite), {
    isEmissive: true,
  });
  stairLight.position.set(2.74, 2.62, -2.1);
  coreGroup.add(elevFrame, elevDoorL, elevDoorR, elevIndicator, stairDoor, stairLight);
  focalGroup.add(coreGroup);

  // =========================================================================
  // 5. NEATLY PARKED BLOCKY CARS (DARK BODIES + YELLOW ACCENT CARS) & PROPS
  // =========================================================================
  const parkedCars: Array<{
    x: number;
    z: number;
    rotY: number;
    body: 'carBodyNavy' | 'carBodySlate' | 'carBodyPlum' | 'carBodyYellow';
  }> = [
    // Foreground anchor car on left stall (nose toward aisle)
    { x: -7.1, z: 6.45, rotY: Math.PI * 0.5, body: 'carBodySlate' },
    // Midground left stalls (including bright yellow accent car!)
    { x: -7.1, z: -1.1, rotY: Math.PI * 0.5, body: 'carBodyYellow' },
    { x: -7.1, z: -4.65, rotY: Math.PI * 0.5, body: 'carBodyNavy' },
    { x: -7.1, z: -12.15, rotY: -Math.PI * 0.5, body: 'carBodyPlum' },
    { x: -7.1, z: -27.2, rotY: Math.PI * 0.5, body: 'carBodySlate' },
    // Right side stalls
    { x: 7.1, z: 2.85, rotY: -Math.PI * 0.5, body: 'carBodyNavy' },
    { x: 7.1, z: -4.65, rotY: -Math.PI * 0.5, body: 'carBodyYellow' },
    { x: 7.1, z: -27.2, rotY: -Math.PI * 0.5, body: 'carBodyPlum' },
    { x: 7.1, z: -34.7, rotY: -Math.PI * 0.5, body: 'carBodyNavy' },
  ];

  for (const spec of parkedCars) {
    const car = createLowPolyCar(mats, spec.body);
    car.position.set(spec.x, 0, spec.z);
    car.rotation.y = spec.rotY;
    propsGroup.add(car);
  }

  // Slowly cruising dark car gliding along the central aisle
  const cruisingCar = createLowPolyCar(mats, 'carBodyNavy');
  cruisingCar.position.set(1.45, 0, -26);
  propsGroup.add(cruisingCar);

  // Foreground barrier blocks & corner oil drums + fire extinguishers
  const barrier1 = createBarrierBlock(mats);
  barrier1.position.set(5.45, 0, 9.6);
  barrier1.rotation.y = -0.22;
  const barrier2 = createBarrierBlock(mats);
  barrier2.position.set(-5.35, 0, 10.6);
  barrier2.rotation.y = 0.16;
  propsGroup.add(barrier1, barrier2);

  const cornerProps = createSafetyCornerProps(mats);
  cornerProps.position.set(-5.7, 0, 3.6);
  cornerProps.rotation.y = 0.35;
  propsGroup.add(cornerProps);

  // Repair-bay props: spare tire stack, mobile tool chest, jack stands beside a midground car,
  // a pallet stack by the stair core and a parked bicycle against the left wall
  const tireStack = createTireStack(mats);
  tireStack.position.set(-11.8, 0, 6.0);
  tireStack.rotation.y = 0.3;
  propsGroup.add(tireStack);

  const toolChest = createToolChest(mats);
  toolChest.position.set(-11.6, 0, -1.4);
  toolChest.rotation.y = 0.18;
  propsGroup.add(toolChest);

  for (const [jx, jz, jr] of [
    [-5.9, -11.6, 0.1],
    [-5.9, -13.0, -0.2],
  ] as const) {
    const stand = createJackStand(mats);
    stand.position.set(jx, 0, jz);
    stand.rotation.y = jr;
    propsGroup.add(stand);
  }

  const pallet = createWoodenPallet(mats, 2);
  pallet.position.set(-11.6, 0, -16.2);
  pallet.rotation.y = -0.12;
  propsGroup.add(pallet);

  const bike = createBlockyBicycle(mats);
  bike.position.set(-11.9, 0, -25.0);
  bike.rotation.y = Math.PI * 0.5;
  propsGroup.add(bike);

  // Sagging overhead service cables anchoring to the transverse beam rows across the aisle
  const cableA = createHangingPowerCable([-14.2, 3.3, 4.5], [14.2, 3.3, 4.5], 0.55, mats);
  const cableB = createHangingPowerCable([-14.2, 3.3, -10.5], [14.2, 3.3, -10.5], 0.5, mats);
  surroundGroup.add(cableA, cableB);

  // Mechanic pacing the left repair bay, plus an idle worker standing by the tool chest
  const mechanicPacer = createPacer(mats, {
    from: new THREE.Vector3(-4.6, 0, 2.0),
    to: new THREE.Vector3(-4.6, 0, -7.5),
    period: 12,
    seed: 3.1,
    dark: true,
  });
  propsGroup.add(mechanicPacer.group);

  const bayWorker = createScalePedestrian(mats, true);
  bayWorker.position.set(-10.5, 0, -0.4);
  bayWorker.rotation.y = -Math.PI * 0.5;
  propsGroup.add(bayWorker);

  // One solitary scale-reference figure walking calmly near the elevator core
  const garageWalker = createScalePedestrian(mats, true);
  garageWalker.position.set(-4.0, 0, -14.0);
  propsGroup.add(garageWalker);

  // =========================================================================
  // 6. SOFT INDOOR FLUORESCENT LIGHTING RIG (65% Dark Gray, 20% Cold White, 15% Accents)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0x88a2cc, 0x1d2230, 0.44);
  hemiLight.position.set(0, CEILING_Y, 0);
  lightsGroup.add(hemiLight);

  // Soft angled ceiling key casting gentle feathered shadows across the midground cars & columns
  const ceilingKey = new THREE.DirectionalLight(0xcbe0ff, 0.38);
  ceilingKey.position.set(8, 14, 6);
  ceilingKey.target.position.set(0, 0, -12);
  if (!isSoftwareGl) {
    ceilingKey.castShadow = true;
    ceilingKey.shadow.mapSize.set(2048, 2048);
    ceilingKey.shadow.radius = 4.5;
    ceilingKey.shadow.camera.near = 2;
    ceilingKey.shadow.camera.far = 48;
    const d = 22;
    ceilingKey.shadow.camera.left = -d;
    ceilingKey.shadow.camera.right = d;
    ceilingKey.shadow.camera.top = d;
    ceilingKey.shadow.camera.bottom = -d;
    ceilingKey.shadow.bias = -0.0005;
    ceilingKey.shadow.normalBias = 0.036;
  }
  const softBounce = new THREE.DirectionalLight(0x526585, 0.18);
  softBounce.position.set(-10, 8, -16);
  lightsGroup.add(ceilingKey, ceilingKey.target, softBounce);

  // Evenly spaced cold-white fluorescent tube pools along the driving aisle (gentle decay, no glare)
  for (const lz of [4.2, -5.8, -16.5, -28.0]) {
    const tubeLight = new THREE.PointLight(0xd4e8ff, 14, 15, 1.75);
    tubeLight.position.set(0, CEILING_Y - 0.45, lz);
    lightsGroup.add(tubeLight);
  }
  // Subtle teal fill near exit ramp & elevator indicator
  const tealRampLight = new THREE.PointLight(0x1fd8b8, 9, 13, 1.8);
  tealRampLight.position.set(8.6, 3.0, -21.0);
  const tealCoreLight = new THREE.PointLight(0x1fd8b8, 8, 12, 1.8);
  tealCoreLight.position.set(-10.8, 2.6, -19.8);
  lightsGroup.add(tealRampLight, tealCoreLight);

  // Cool hard work-pool over the left repair bay / tool chest area
  const workBayLight = new THREE.PointLight(0xcfe4ff, 9, 12, 1.75);
  workBayLight.position.set(-10.6, 2.6, 2.0);
  lightsGroup.add(workBayLight);

  // =========================================================================
  // 7. SCALE GRID & WIREFRAMES
  // =========================================================================
  const gridHelper = new THREE.GridHelper(36, 36, 0x38d8c0, 0x2c3448);
  gridHelper.position.set(0, 0.04, -10);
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

  let carZ = -26;
  let carSpin = 0;
  let walkPhase = 0;
  let lastWalkZ = -14;

  const update = (dt: number, elapsed: number) => {
    // 1. Slow cruising car gliding smoothly down the aisle and looping quietly
    const ds = 3.4 * dt;
    carZ += ds;
    if (carZ > 14) carZ = -52;
    cruisingCar.position.set(1.5, 0, carZ);
    cruisingCar.rotation.y = 0;
    carSpin += ds / 0.34;
    animateCarRig(cruisingCar, carSpin, elapsed, 0.4);

    // 2. Solitary scale figure strolling gently between elevator shaft and midground bay
    const raw = Math.sin(elapsed * 0.25);
    const eased = Math.tanh(raw * 2.0) / Math.tanh(2.0);
    const targetZ = -15.5 + eased * 4.5;
    const vz = (targetZ - lastWalkZ) / Math.max(dt, 0.001);
    const spd = Math.abs(vz);
    lastWalkZ = targetZ;
    garageWalker.position.z = targetZ;
    const blend = THREE.MathUtils.clamp(spd / 0.5, 0, 1);
    if (blend > 0.08) {
      garageWalker.rotation.y = THREE.MathUtils.lerp(
        garageWalker.rotation.y,
        vz > 0 ? 0 : Math.PI,
        Math.min(1, dt * 5),
      );
      walkPhase += spd * dt * 5.2;
    }
    animatePedestrianRig(garageWalker, walkPhase, blend, elapsed, 1.3);

    // 3. Mechanic pacing the repair bay; idle worker breathes and glances around the chest
    mechanicPacer.update(dt, elapsed);
    animatePedestrianRig(bayWorker, 0, 0, elapsed, 5.4);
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
    nightBgHex: 0x0b0e16,
    nightFogHex: 0x0e121c,
    nightFogDensity: 0.022,
    bloomStrength: 0.28,
    bloomThreshold: 0.92,
  };
}
