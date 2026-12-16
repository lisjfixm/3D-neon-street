import * as THREE from 'three';
import { createChamferedBoxGeometry, tagMesh } from './geometryBuilders';
import { HorrorMaterialSuite } from './horrorPalette';
import { SceneMaterialLibrary } from './materials';
import { MoteFieldHandle, createSoftMoteField } from './sceneOptimizer';

export interface RoomShellOptions {
  width: number;
  depth: number;
  height: number;
  floorMat: THREE.Material;
  ceilingMat: THREE.Material;
  northWallMat: THREE.Material;
  southWallMat: THREE.Material;
  eastWallMat: THREE.Material;
  westWallMat: THREE.Material;
  kickBandWalls?: Array<'north' | 'south' | 'east' | 'west'>;
  kickBandMat?: THREE.Material;
  kickBandHeight?: number;
  beamCount?: number;
  floorFogOpacity?: number;
}

/**
 * Builds an enclosed institutional interior shell with inward-facing FrontSide outer planes
 * so interior 1.7m cameras see solid walls/ceilings while exterior aerial cameras act as crisp cutaways.
 */
export function buildInstitutionalRoomShell(
  opts: RoomShellOptions,
  hm: HorrorMaterialSuite,
  mats: SceneMaterialLibrary,
  groundGroup: THREE.Group,
  surroundGroup: THREE.Group,
  scaleGridGroup: THREE.Group,
): { fogSheets: THREE.Mesh[] } {
  const { width: W, depth: D, height: H } = opts;
  const hw = W * 0.5;
  const hd = D * 0.5;

  // Floor slab (thin beveled slab underneath + top surface at y = 0)
  const floorPlane = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(W, D), opts.floorMat));
  floorPlane.rotation.x = -Math.PI / 2;
  floorPlane.receiveShadow = true;
  groundGroup.add(floorPlane);

  // Subtle exterior foundation lip so aerial cutaway has clean architectural thickness
  const plinth = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(W + 0.16, 0.14, D + 0.16), hm.concreteDark),
  );
  plinth.position.y = -0.075;
  groundGroup.add(plinth);

  // 4 inward-facing perimeter walls (FrontSide -> visible from inside, cutaway from outside!)
  const makeWall = (
    w: number,
    h: number,
    mat: THREE.Material,
    pos: [number, number, number],
    rotY: number,
  ) => {
    const m = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat));
    m.position.set(...pos);
    m.rotation.y = rotY;
    m.receiveShadow = true;
    surroundGroup.add(m);
    return m;
  };

  makeWall(W, H, opts.northWallMat, [0, H * 0.5, -hd], 0); // North (-Z), faces +Z
  makeWall(W, H, opts.southWallMat, [0, H * 0.5, hd], Math.PI); // South (+Z), faces -Z
  makeWall(D, H, opts.eastWallMat, [hw, H * 0.5, 0], -Math.PI / 2); // East (+X), faces -X
  makeWall(D, H, opts.westWallMat, [-hw, H * 0.5, 0], Math.PI / 2); // West (-X), faces +X

  // Inward-facing ceiling plane (faces -Y)
  const ceiling = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(W, D), opts.ceilingMat));
  ceiling.position.set(0, H, 0);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.receiveShadow = true;
  surroundGroup.add(ceiling);

  // Optional lower kick-paint / tile skirt band along selected walls
  if (opts.kickBandWalls && opts.kickBandWalls.length > 0 && opts.kickBandMat) {
    const kh = opts.kickBandHeight ?? 1.15;
    const inset = 0.008;
    for (const side of opts.kickBandWalls) {
      if (side === 'north') {
        const b = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(W - 0.02, kh), opts.kickBandMat));
        b.position.set(0, kh * 0.5, -hd + inset);
        b.receiveShadow = true;
        surroundGroup.add(b);
      } else if (side === 'south') {
        const b = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(W - 0.02, kh), opts.kickBandMat));
        b.position.set(0, kh * 0.5, hd - inset);
        b.rotation.y = Math.PI;
        b.receiveShadow = true;
        surroundGroup.add(b);
      } else if (side === 'east') {
        const b = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(D - 0.02, kh), opts.kickBandMat));
        b.position.set(hw - inset, kh * 0.5, 0);
        b.rotation.y = -Math.PI / 2;
        b.receiveShadow = true;
        surroundGroup.add(b);
      } else {
        const b = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(D - 0.02, kh), opts.kickBandMat));
        b.position.set(-hw + inset, kh * 0.5, 0);
        b.rotation.y = Math.PI / 2;
        b.receiveShadow = true;
        surroundGroup.add(b);
      }
    }
  }

  // Beveled dark concrete baseboard skirting + subtle corner pilasters for refined low-poly facets
  const skirtH = 0.095;
  const skirtT = 0.024;
  const skN = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(W, skirtH, skirtT), hm.concreteDark));
  skN.position.set(0, skirtH * 0.5, -hd + skirtT * 0.5);
  const skS = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(W, skirtH, skirtT), hm.concreteDark));
  skS.position.set(0, skirtH * 0.5, hd - skirtT * 0.5);
  const skE = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(skirtT, skirtH, D), hm.concreteDark));
  skE.position.set(hw - skirtT * 0.5, skirtH * 0.5, 0);
  const skW = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(skirtT, skirtH, D), hm.concreteDark));
  skW.position.set(-hw + skirtT * 0.5, skirtH * 0.5, 0);
  surroundGroup.add(skN, skS, skE, skW);

  // Corner beveled structural concrete columns (slim 0.11m columns give crisp planar corner shadows)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const col = tagMesh(
        new THREE.Mesh(createChamferedBoxGeometry(0.11, H, 0.11, 0.02), hm.concreteDark),
      );
      col.position.set(sx * (hw - 0.055), 0, sz * (hd - 0.055));
      col.receiveShadow = true;
      surroundGroup.add(col);
    }
  }

  // Subtle recessed concrete ceiling cross-beams
  const beamCount = opts.beamCount ?? 2;
  for (let i = 0; i < beamCount; i++) {
    const t = (i + 1) / (beamCount + 1);
    const bz = -hd + t * D;
    const beam = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(W - 0.06, 0.13, 0.18, 0.02), hm.concreteDark),
    );
    beam.position.set(0, H - 0.13, bz);
    beam.receiveShadow = true;
    surroundGroup.add(beam);
  }

  // Low drifting floor fog sheets hugging the floor (2 staggered translucent shader planes)
  const fogSheets: THREE.Mesh[] = [];
  const fogLevels = [0.11, 0.27];
  for (let i = 0; i < fogLevels.length; i++) {
    const fPlane = tagMesh(
      new THREE.Mesh(new THREE.PlaneGeometry(W * 0.96, D * 0.96), hm.floorFogSheet),
      { isOverlay: true },
    );
    fPlane.rotation.x = -Math.PI / 2;
    fPlane.position.y = fogLevels[i];
    fPlane.renderOrder = 3 + i;
    fPlane.userData.isDynamic = true;
    groundGroup.add(fPlane);
    fogSheets.push(fPlane);
  }

  // Compact architectural 0.5m scale reference grid for the HUD Scale Grid layer toggle
  const maxSpan = Math.ceil(Math.max(W, D));
  const grid = new THREE.GridHelper(maxSpan, maxSpan * 2, 0x6b7c74, 0x39443f);
  grid.position.y = 0.008;
  scaleGridGroup.add(grid);

  // Subtle human eye-height reference post (1.7m tall) ONLY visible when Scale Grid layer is turned on
  const postMat = mats.wireframeLine;
  const eyeMarkerPts = [
    new THREE.Vector3(-hw + 0.12, 0, -hd + 0.12),
    new THREE.Vector3(-hw + 0.12, 1.7, -hd + 0.12),
    new THREE.Vector3(-hw + 0.12, 1.7, -hd + 0.12),
    new THREE.Vector3(-hw + 0.42, 1.7, -hd + 0.12),
  ];
  const eyeLine = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(eyeMarkerPts),
    postMat,
  );
  scaleGridGroup.add(eyeLine);

  return { fogSheets };
}

/**
 * Places a non-Z-fighting surface grime, moisture, mold, rust, or scuff decal on a floor or wall.
 */
export function addSurfaceDecal(
  parent: THREE.Group,
  mat: THREE.Material,
  w: number,
  h: number,
  pos: [number, number, number],
  rot: [number, number, number],
): THREE.Mesh {
  const m = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), { isOverlay: true });
  m.position.set(...pos);
  m.rotation.set(...rot);
  m.renderOrder = 2;
  parent.add(m);
  return m;
}

/**
 * Builds an institutional heavy steel door assembly with jamb frame, hinges, recessed panel,
 * optional frosted glass upper pane or viewing slot, dark backing void, and optional half-open swing.
 */
export function createSteelDoorAssembly(
  hm: HorrorMaterialSuite,
  options: {
    width?: number;
    height?: number;
    openAngle?: number;
    frostedUpper?: boolean;
    viewingSlot?: boolean;
    hangApron?: boolean;
  } = {},
): THREE.Group {
  const g = new THREE.Group();
  const dw = options.width ?? 0.92;
  const dh = options.height ?? 2.08;
  const frameT = 0.075;
  const frameD = 0.11;

  // Dark backing recess behind door opening so half-open doors look into dark corridor/antechamber
  const darkVoid = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(dw, dh), hm.concreteDark));
  darkVoid.position.set(0, dh * 0.5, -0.045);
  g.add(darkVoid);

  // Heavy beveled steel jambs + header
  const leftJamb = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(frameT, dh + frameT, frameD, 0.012), hm.steelDarkRack),
  );
  leftJamb.position.set(-dw * 0.5 - frameT * 0.5, 0, 0);
  const rightJamb = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(frameT, dh + frameT, frameD, 0.012), hm.steelDarkRack),
  );
  rightJamb.position.set(dw * 0.5 + frameT * 0.5, 0, 0);
  const topHeader = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(dw + frameT * 2, frameT, frameD, 0.012), hm.steelDarkRack),
  );
  topHeader.position.set(0, dh, 0);
  g.add(leftJamb, rightJamb, topHeader);

  // Hinged leaf pivoted at left jamb (-dw/2)
  const leafPivot = new THREE.Group();
  leafPivot.position.set(-dw * 0.5, 0, 0.01);
  leafPivot.rotation.y = options.openAngle ?? 0;

  const leafThick = 0.048;
  const leaf = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(dw - 0.015, dh - 0.015, leafThick, 0.01), hm.steelDoorHeavy),
  );
  leaf.position.set(dw * 0.5, 0.008, 0);
  leaf.castShadow = true;
  leaf.receiveShadow = true;
  leafPivot.add(leaf);

  // Lower kick plate
  const kickPlate = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(dw - 0.08, 0.24, 0.008), hm.steelOxidized));
  kickPlate.position.set(dw * 0.5, 0.14, leafThick * 0.5 + 0.004);
  leafPivot.add(kickPlate);

  if (options.frostedUpper) {
    // Institutional frosted glass upper window panel with steel mullion surround
    const frameGlass = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.64, 0.064), hm.steelDarkRack));
    frameGlass.position.set(dw * 0.5, 1.54, 0);
    const pane = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.072), hm.frostedGlass));
    pane.position.set(dw * 0.5, 1.54, 0);
    leafPivot.add(frameGlass, pane);
  } else if (options.viewingSlot) {
    // Small narrow concrete/steel viewing slot at eye height
    const slotFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.068), hm.steelDarkRack));
    slotFrame.position.set(dw * 0.5, 1.56, 0);
    const slotGlass = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.062, 0.074), hm.concreteDark));
    slotGlass.position.set(dw * 0.5, 1.56, 0);
    leafPivot.add(slotFrame, slotGlass);
  } else {
    // Recessed industrial panel moldings
    const upperMold = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(dw - 0.18, 0.72, 0.01), hm.steelDarkRack));
    upperMold.position.set(dw * 0.5, 1.48, leafThick * 0.5 + 0.004);
    leafPivot.add(upperMold);
  }

  // Brass/steel lever handle + lock escutcheon
  const plate = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.012), hm.steelOxidized));
  plate.position.set(dw - 0.1, 0.98, leafThick * 0.5 + 0.008);
  const lever = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.022, 0.055), hm.brassAged));
  lever.position.set(dw - 0.14, 1.0, leafThick * 0.5 + 0.032);
  leafPivot.add(plate, lever);

  // 3 cylindrical barrel hinges along left edge
  for (const hy of [0.32, 1.04, 1.76]) {
    const hinge = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.09, 18), hm.steelDarkRack));
    hinge.position.set(0.01, hy, leafThick * 0.5 + 0.006);
    leafPivot.add(hinge);
  }

  // Optional worn rubber/canvas lab apron hanging on a door hook (Z40)
  if (options.hangApron) {
    const hook = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.04, 0.055), hm.steelOxidized));
    hook.position.set(dw * 0.48, 1.62, leafThick * 0.5 + 0.028);
    const strap = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.01, 12, 24, Math.PI), hm.apronWorn));
    strap.position.set(dw * 0.48, 1.54, leafThick * 0.5 + 0.045);
    const bib = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(0.32, 0.78, 0.045, 0.015), hm.apronWorn),
    );
    bib.position.set(dw * 0.48, 0.78, leafThick * 0.5 + 0.042);
    bib.rotation.z = 0.05;
    leafPivot.add(hook, strap, bib);
  }

  g.add(leafPivot);
  return g;
}

/**
 * Builds an enclosed industrial T8 fluorescent ceiling fixture with optional downward volumetric dust cone.
 */
export function createEnclosedTubeFixture(
  hm: HorrorMaterialSuite,
  options: {
    length?: number;
    lampMat: THREE.Material;
    beamMat?: THREE.Material;
    beamHeight?: number;
    beamRadiusBottom?: number;
  },
): { group: THREE.Group; tubeMesh: THREE.Mesh } {
  const g = new THREE.Group();
  const len = options.length ?? 1.24;

  // Beveled steel ceiling housing
  const housing = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(len + 0.08, 0.075, 0.16, 0.014), hm.steelOxidized),
  );
  housing.position.y = -0.075;
  g.add(housing);

  // End caps
  for (const sx of [-1, 1]) {
    const cap = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.11, 0.175), hm.steelDarkRack));
    cap.position.set(sx * (len * 0.5 + 0.02), -0.065, 0);
    g.add(cap);
  }

  // Enclosed ribbed diffuser / glowing tube prism
  const tubeMesh = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(len, 0.052, 0.11, 0.015), options.lampMat),
    { isEmissive: true },
  );
  tubeMesh.position.y = -0.118;
  g.add(tubeMesh);

  if (options.beamMat) {
    const bh = options.beamHeight ?? 2.3;
    const rb = options.beamRadiusBottom ?? 1.05;
    const coneGeo = new THREE.CylinderGeometry(0.28, rb, bh, 28, 1, true);
    const beam = tagMesh(new THREE.Mesh(coneGeo, options.beamMat), { isOverlay: true });
    beam.position.y = -0.12 - bh * 0.5;
    beam.renderOrder = 4;
    beam.userData.isDynamic = true;
    g.add(beam);
  }

  return { group: g, tubeMesh };
}

/**
 * Builds an institutional CRT surveillance monitor in a dark beveled steel frame.
 */
export function createCrtMonitorUnit(
  hm: HorrorMaterialSuite,
  screenMat: THREE.Material,
  w = 0.42,
  h = 0.34,
  d = 0.36,
): THREE.Group {
  const g = new THREE.Group();

  const body = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(w, h, d, 0.018), hm.steelDarkRack),
  );
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Front bezel surround
  const bezel = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(w - 0.02, h - 0.02, 0.035, 0.008), hm.steelOxidized),
  );
  bezel.position.set(0, 0.01, d * 0.5 - 0.005);
  g.add(bezel);

  // Recessed CRT glass face (animated static snow or dim empty corridor still)
  const screen = tagMesh(
    new THREE.Mesh(new THREE.PlaneGeometry(w - 0.085, h - 0.1), screenMat),
    { isEmissive: true },
  );
  screen.position.set(0, h * 0.5 + 0.015, d * 0.5 + 0.016);
  if (screenMat === hm.crtStaticSnow) {
    screen.userData.isDynamic = true;
  }
  g.add(screen);

  // Tiny control dials along lower right bezel (no text)
  for (let i = 0; i < 3; i++) {
    const knob = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.01, 0.016, 18), hm.concreteDark));
    knob.rotation.x = Math.PI / 2;
    knob.position.set(w * 0.16 + i * 0.034, 0.035, d * 0.5 + 0.016);
    g.add(knob);
  }

  return g;
}

/**
 * Builds a straight metal cable conduit run with wall clamps and optional junction box.
 */
export function createCableConduitRun(
  hm: HorrorMaterialSuite,
  length: number,
  axis: 'x' | 'y' | 'z',
  radius = 0.016,
  withJunctionBox = false,
): THREE.Group {
  const g = new THREE.Group();
  const pipeGeo = new THREE.CylinderGeometry(radius, radius, length, 18);
  if (axis === 'x') pipeGeo.rotateZ(Math.PI / 2);
  else if (axis === 'z') pipeGeo.rotateX(Math.PI / 2);

  const pipe = tagMesh(new THREE.Mesh(pipeGeo, hm.steelOxidized));
  g.add(pipe);

  const clamps = Math.max(2, Math.floor(length / 0.85));
  for (let i = 0; i < clamps; i++) {
    const t = -length * 0.42 + (i / Math.max(1, clamps - 1)) * length * 0.84;
    const clamp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.044, 0.044), hm.steelDarkRack));
    if (axis === 'x') clamp.position.x = t;
    else if (axis === 'y') clamp.position.y = t;
    else clamp.position.z = t;
    g.add(clamp);
  }

  if (withJunctionBox) {
    const jbox = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(0.11, 0.11, 0.06, 0.01), hm.steelDarkRack),
    );
    jbox.position.y = -0.055;
    g.add(jbox);
  }

  return g;
}

/**
 * Builds a recessed metal ventilation grille / AC vent with angled louver slats.
 */
export function createWallVentGrille(hm: HorrorMaterialSuite, w = 0.48, h = 0.28): THREE.Group {
  const g = new THREE.Group();
  const frame = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(w, h, 0.036, 0.008), hm.steelOxidized));
  frame.position.y = -h * 0.5;
  const backing = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w - 0.05, h - 0.05, 0.022), hm.concreteDark));
  backing.position.z = 0.008;
  g.add(frame, backing);

  const slats = 5;
  for (let i = 0; i < slats; i++) {
    const sy = -h * 0.34 + (i / (slats - 1)) * (h * 0.68);
    const slat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.014, 0.026), hm.steelDarkRack));
    slat.position.set(0, sy, 0.016);
    slat.rotation.x = 0.38;
    g.add(slat);
  }
  return g;
}

/**
 * Builds a foldable institutional tubular steel chair (seat at y=0.45, backrest to y=0.82).
 */
export function createFoldingMetalChair(hm: HorrorMaterialSuite): THREE.Group {
  const g = new THREE.Group();
  const legGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.84, 18);
  const rearLegGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.52, 18);

  for (const sx of [-0.21, 0.21]) {
    // Tall front-to-backrest rail
    const mainLeg = tagMesh(new THREE.Mesh(legGeo, hm.steelOxidized));
    mainLeg.position.set(sx, 0.41, 0.02);
    mainLeg.rotation.x = -0.18;
    mainLeg.castShadow = true;

    // Crossed rear support leg
    const rearLeg = tagMesh(new THREE.Mesh(rearLegGeo, hm.steelOxidized));
    rearLeg.position.set(sx, 0.24, -0.05);
    rearLeg.rotation.x = 0.42;
    rearLeg.castShadow = true;

    g.add(mainLeg, rearLeg);
  }

  // Seat pan
  const seat = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.42, 0.032, 0.39, 0.008), hm.steelDarkRack));
  seat.position.set(0, 0.43, 0.03);
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  // Curved-feel backrest plate
  const back = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.42, 0.19, 0.028, 0.008), hm.steelDarkRack));
  back.position.set(0, 0.65, -0.13);
  back.rotation.x = -0.18;
  back.castShadow = true;
  g.add(back);

  return g;
}

/**
 * Builds an institutional clipboard / record board with steel clip and non-readable graphic marks only.
 */
export function createRecordBoard(hm: HorrorMaterialSuite, w = 0.24, h = 0.33): THREE.Group {
  const g = new THREE.Group();
  const backing = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(w, 0.012, h, 0.004), hm.woodAged));
  const sheet = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(w - 0.03, h - 0.045), hm.clipboardGraphic));
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.set(0, 0.014, 0.012);
  const clip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.016, 0.032), hm.steelOxidized));
  clip.position.set(0, 0.018, -h * 0.41);
  g.add(backing, sheet, clip);
  return g;
}

/**
 * Builds a reel-to-reel magnetic tape spool (diameter ~0.24m).
 */
export function createTapeReel(hm: HorrorMaterialSuite, radius = 0.12): THREE.Group {
  const g = new THREE.Group();
  const flangeGeo = new THREE.CylinderGeometry(radius, radius, 0.006, 28);
  const bot = tagMesh(new THREE.Mesh(flangeGeo, hm.steelOxidized));
  bot.position.y = 0.003;
  const tapePack = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.78, radius * 0.78, 0.018, 28), hm.tapeSpoolDark),
  );
  tapePack.position.y = 0.014;
  const top = tagMesh(new THREE.Mesh(flangeGeo, hm.steelOxidized));
  top.position.y = 0.024;
  const hub = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.24, radius * 0.24, 0.028, 20), hm.concreteDark));
  hub.position.y = 0.014;
  g.add(bot, tapePack, top, hub);
  return g;
}

/**
 * Builds a sealed laboratory specimen jar with muted murky liquid and a vague, non-specific silhouette inside.
 * Strictly NO detailed anatomy, NO gore, NO blood, NO organs.
 */
export function createSpecimenJar(
  hm: HorrorMaterialSuite,
  radius = 0.068,
  height = 0.22,
  includeSilhouette = true,
): THREE.Group {
  const g = new THREE.Group();

  // Glass outer cylinder
  const glass = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.98, height, 24), hm.jarGlass));
  glass.position.y = height * 0.5;
  g.add(glass);

  // Murky translucent liquid fill
  const liquid = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.86, radius * 0.85, height * 0.78, 20), hm.liquidMurky),
  );
  liquid.position.y = height * 0.42;
  g.add(liquid);

  // Vague muted geometric silhouette suspended inside (pure abstract low-poly shape)
  if (includeSilhouette) {
    const sil = tagMesh(
      new THREE.Mesh(new THREE.DodecahedronGeometry(radius * 0.44, 0), hm.silhouetteMuted),
    );
    sil.scale.set(0.85, 1.35, 0.78);
    sil.position.y = height * 0.42;
    g.add(sil);
  }

  // Oxidized screw lid + blurred tape band
  const lid = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.94, radius * 0.94, 0.028, 24), hm.steelDarkRack),
  );
  lid.position.y = height + 0.012;
  g.add(lid);

  const label = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.015, radius * 1.015, height * 0.22, 24, 1, true, -0.8, 1.6), hm.labelStripBlurred),
  );
  label.position.y = height * 0.52;
  g.add(label);

  return g;
}

/**
 * Builds a set of studio-monitoring wired headphones (suitable for hanging on bench edge or resting on a table).
 */
export function createHeadphones(hm: HorrorMaterialSuite): THREE.Group {
  const g = new THREE.Group();
  const band = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.011, 16, 28, Math.PI), hm.steelDarkRack));
  band.position.y = 0.08;
  g.add(band);

  for (const sx of [-1, 1]) {
    const cup = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.036, 20), hm.concreteDark));
    cup.rotation.z = Math.PI / 2;
    cup.position.set(sx * 0.095, 0.068, 0);
    const pad = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.016, 20), hm.rubberMatDark));
    pad.rotation.z = Math.PI / 2;
    pad.position.set(sx * 0.075, 0.068, 0);
    g.add(cup, pad);
  }
  return g;
}

/**
 * Builds a subtle room-scale drifting dust field for survival-horror light beams.
 */
export function createRoomDustField(
  center: [number, number, number],
  spread: [number, number, number],
  colorHex: number,
  count: number,
  seed: number,
  propsGroup: THREE.Group,
): MoteFieldHandle {
  const handle = createSoftMoteField({
    count,
    center,
    spread,
    colorHex,
    size: 0.038,
    opacity: 0.42,
    mode: 'mote',
    seed,
  });
  handle.points.userData.breakdown = {
    originalMaterial: handle.points.material,
    isOverlay: true,
  };
  propsGroup.add(handle.points);
  return handle;
}
