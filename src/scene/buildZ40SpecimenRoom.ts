import * as THREE from 'three';
import {
  buildLayerEdgeWireframes,
  createChamferedBoxGeometry,
  tagMesh,
} from './geometryBuilders';
import { HorrorMaterialSuite } from './horrorPalette';
import {
  addSurfaceDecal,
  buildInstitutionalRoomShell,
  createCableConduitRun,
  createCrtMonitorUnit,
  createEnclosedTubeFixture,
  createFoldingMetalChair,
  createHeadphones,
  createRecordBoard,
  createRoomDustField,
  createSpecimenJar,
  createSteelDoorAssembly,
  createTapeReel,
  createWallVentGrille,
} from './horrorProps';
import { HORROR_ROOM_SPECS } from './horrorSpecs';
import { SceneMaterialLibrary } from './materials';
import { MoteFieldHandle } from './sceneOptimizer';
import { DynamicWireframeItem, TaggedMeshData, WorldSceneBundle } from './types';
import { createBaseBundleGroups, finalizeHorrorBundle, setShadowCasting } from './horrorShared';

export function buildZ40SpecimenRoom(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const hm: HorrorMaterialSuite = mats.getHorrorSuite();
  const g = createBaseBundleGroups();
  const { width: W, depth: D, ceilingHeight: H } = HORROR_ROOM_SPECS.z40;
  const hw = W * 0.5;
  const hd = D * 0.5;

  buildInstitutionalRoomShell(
    {
      width: W,
      depth: D,
      height: H,
      floorMat: hm.epoxyPaleStained,
      ceilingMat: hm.concreteCeiling,
      northWallMat: hm.tileYellowedWall,
      southWallMat: hm.concreteWall,
      eastWallMat: hm.tileYellowedWall,
      westWallMat: hm.tileYellowedWall,
      kickBandWalls: ['south'],
      kickBandMat: hm.tileSkirtStained,
      kickBandHeight: 1.22,
      beamCount: 2,
    },
    hm,
    mats,
    g.groundGroup,
    g.surroundGroup,
    g.scaleGridGroup,
  );

  // --- EAST WALL: Row of 3 open-front glass-door specimen cabinets holding sealed jars of muted silhouettes ---
  for (let c = 0; c < 3; c++) {
    const cz = -1.08 + c * 1.08;
    const cab = new THREE.Group();
    const cabW = 0.46;
    const cabH = 2.08;
    const cabD = 0.96;
    const wallT = 0.036;

    // Open-front structural steel cabinet box (back, top, bottom, north & south sides — west front open behind glass!)
    const cabBack = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(wallT, cabH, cabD), hm.concreteDark));
    cabBack.position.set(cabW * 0.5 - wallT * 0.5, cabH * 0.5, 0);
    const cabTop = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(cabW, wallT, cabD), hm.steelOxidized));
    cabTop.position.set(0, cabH - wallT * 0.5, 0);
    const cabBot = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(cabW, 0.1, cabD), hm.steelDarkRack));
    cabBot.position.set(0, 0.05, 0);
    const cabSideN = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(cabW, cabH, wallT), hm.steelOxidized));
    cabSideN.position.set(0, cabH * 0.5, -cabD * 0.5 + wallT * 0.5);
    const cabSideS = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(cabW, cabH, wallT), hm.steelOxidized));
    cabSideS.position.set(0, cabH * 0.5, cabD * 0.5 - wallT * 0.5);
    cab.add(cabBack, cabTop, cabBot, cabSideN, cabSideS);

    // 4 internal shelves + clearly visible sealed jars with murky liquid & vague muted silhouettes (NO organs/gore)
    for (let sh = 0; sh < 4; sh++) {
      const sy = 0.24 + sh * 0.44;
      const shelf = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(cabW - 0.06, 0.022, cabD - 0.08), hm.steelDarkRack));
      shelf.position.set(0.01, sy, 0);
      cab.add(shelf);

      for (let j = 0; j < 3; j++) {
        if (c === 1 && sh === 0 && j === 2) continue; // missing jar (tipped on floor beside cabinet!)
        const jar = createSpecimenJar(hm, 0.064 + ((c + j) % 2) * 0.01, 0.22 + ((sh + j) % 3) * 0.036, true);
        jar.position.set(-0.04, sy + 0.012, -0.27 + j * 0.27);
        cab.add(jar);
      }
    }

    // Framed transparent glass doors on the west-facing front of the cabinet
    const glassDoor = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.014, cabH - 0.14, cabD - 0.08), hm.jarGlass));
    glassDoor.position.set(-cabW * 0.5 + 0.01, cabH * 0.5 + 0.02, 0);
    const midMullion = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.028, cabH - 0.12, 0.034), hm.steelDarkRack));
    midMullion.position.set(-cabW * 0.5 + 0.012, cabH * 0.5 + 0.02, 0);
    const handleL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.014), hm.stainlessBench));
    handleL.position.set(-cabW * 0.5 - 0.01, 1.05, -0.045);
    const handleR = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.014), hm.stainlessBench));
    handleR.position.set(-cabW * 0.5 - 0.01, 1.05, 0.045);
    cab.add(glassDoor, midMullion, handleL, handleR);

    cab.position.set(hw - 0.26, 0, cz);
    g.focalGroup.add(cab);
  }

  // Tipped sealed specimen jar resting on floor beside east cabinet + darkened chemical spill
  const tippedJar = createSpecimenJar(hm, 0.068, 0.23, true);
  tippedJar.rotation.z = Math.PI / 2;
  tippedJar.rotation.y = 0.48;
  tippedJar.position.set(hw - 0.72, 0.068, 0.14);
  g.propsGroup.add(tippedJar);

  // --- CENTER: Stainless processing bench with analytical tray, brush, hanging latex gloves, record board, stirring container ---
  const benchW = 1.82;
  const benchH = 0.84;
  const benchD = 0.88;
  const benchGroup = new THREE.Group();
  const ssTop = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(benchW, 0.06, benchD, 0.012), hm.stainlessBench),
  );
  ssTop.position.y = benchH - 0.06;
  ssTop.castShadow = true;
  ssTop.receiveShadow = true;
  benchGroup.add(ssTop);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, benchH - 0.05, 8), hm.stainlessBench));
      leg.position.set(sx * (benchW * 0.5 - 0.08), (benchH - 0.05) * 0.5, sz * (benchD * 0.5 - 0.08));
      leg.castShadow = true;
      benchGroup.add(leg);
    }
  }
  const underShelf = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(benchW - 0.16, 0.024, benchD - 0.16), hm.steelOxidized));
  underShelf.position.y = 0.22;
  benchGroup.add(underShelf);
  g.focalGroup.add(benchGroup);

  // Analytical stainless tray on central bench
  const trayGroup = new THREE.Group();
  const trayBase = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.014, 0.34), hm.stainlessBench));
  for (const sz of [-0.165, 0.165]) {
    const rim = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.036, 0.012), hm.stainlessBench));
    rim.position.set(0, 0.018, sz);
    trayGroup.add(rim);
  }
  for (const sx of [-0.225, 0.225]) {
    const rim = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.036, 0.34), hm.stainlessBench));
    rim.position.set(sx, 0.018, 0);
    trayGroup.add(rim);
  }
  trayGroup.add(trayBase);
  trayGroup.position.set(-0.18, benchH + 0.008, 0.04);
  g.propsGroup.add(trayGroup);

  // Brush beside tray
  const brush = new THREE.Group();
  const bStick = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.016, 0.024), hm.woodAged));
  const bBristle = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.024, 0.028), hm.towelDamp));
  bBristle.position.set(0.12, 0, 0);
  brush.add(bStick, bBristle);
  brush.position.set(0.22, benchH + 0.01, 0.18);
  brush.rotation.y = 0.42;
  g.propsGroup.add(brush);

  // Stirring container (glass beaker with murky liquid + glass stirring rod)
  const stirJar = createSpecimenJar(hm, 0.075, 0.18, false);
  stirJar.position.set(0.38, benchH, -0.12);
  const stirRod = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.26, 6), hm.jarGlass));
  stirRod.position.set(0.4, benchH + 0.14, -0.12);
  stirRod.rotation.z = -0.24;
  g.propsGroup.add(stirJar, stirRod);

  // Record board on bench
  const labBoard = createRecordBoard(hm, 0.24, 0.33);
  labBoard.position.set(-0.62, benchH + 0.004, 0.16);
  labBoard.rotation.y = 0.26;
  g.propsGroup.add(labBoard);

  // Pale latex gloves hanging on a side hook of the central bench
  const gloveHook = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.018, 0.018), hm.steelOxidized));
  gloveHook.position.set(-benchW * 0.5 - 0.02, benchH - 0.08, 0.18);
  g.propsGroup.add(gloveHook);
  for (const gz of [0.15, 0.21]) {
    const glove = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(0.024, 0.24, 0.075, 0.008), hm.latexPale),
    );
    glove.position.set(-benchW * 0.5 - 0.032, benchH - 0.33, gz);
    glove.rotation.x = gz > 0.18 ? 0.08 : -0.06;
    g.propsGroup.add(glove);
  }

  // --- WEST WALL: Stainless wheeled trolley with sealed jars + labelled tool rack (blurred labels) ---
  const trolley = new THREE.Group();
  for (const ty of [0.18, 0.78]) {
    const shelf = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.52, 0.032, 0.84, 0.008), hm.stainlessBench));
    shelf.position.y = ty;
    trolley.add(shelf);
  }
  for (const sx of [-0.23, 0.23]) {
    for (const sz of [-0.39, 0.39]) {
      const post = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.86, 6), hm.stainlessBench));
      post.position.set(sx, 0.48, sz);
      const wheel = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.024, 8), hm.rubberMatDark));
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx, 0.038, sz);
      trolley.add(post, wheel);
    }
  }
  for (let j = 0; j < 4; j++) {
    const jar = createSpecimenJar(hm, 0.058, 0.19, true);
    jar.position.set(-0.08 + (j % 2) * 0.18, 0.812, -0.22 + Math.floor(j / 2) * 0.34);
    trolley.add(jar);
  }
  trolley.position.set(-hw + 0.44, 0, 0.46);
  trolley.rotation.y = 0.08;
  g.propsGroup.add(trolley);

  // Wall-mounted tool rack on west wall with blurred unreadable label strips
  const toolRack = new THREE.Group();
  const trBoard = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.035, 0.62, 1.05, 0.008), hm.steelOxidized));
  const trLabel = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.09), hm.labelStripBlurred));
  trLabel.rotation.y = Math.PI / 2;
  trLabel.position.set(0.022, 0.54, 0);
  toolRack.add(trBoard, trLabel);
  for (let t = 0; t < 5; t++) {
    const tool = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.28 + (t % 2) * 0.08, 0.026), hm.stainlessBench));
    tool.position.set(0.032, 0.28, -0.38 + t * 0.19);
    toolRack.add(tool);
  }
  toolRack.position.set(-hw + 0.022, 1.18, -0.42);
  g.focalGroup.add(toolRack);

  // --- NORTH WALL: Laboratory sink with dripping tap + glassware drying rack ---
  const sinkGroup = new THREE.Group();
  const sinkCab = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.16, 0.84, 0.58, 0.014), hm.steelOxidized));
  const sinkBowl = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.04, 0.4), hm.concreteDark));
  sinkBowl.position.set(-0.18, 0.835, 0.02);
  const gooseneck = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.28, 6), hm.stainlessBench));
  gooseneck.position.set(-0.18, 0.98, -0.18);
  const spout = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.16), hm.stainlessBench));
  spout.position.set(-0.18, 1.11, -0.11);
  sinkGroup.add(sinkCab, sinkBowl, gooseneck, spout);
  sinkGroup.position.set(-0.28, 0, -hd + 0.32);
  g.focalGroup.add(sinkGroup);

  // Dripping droplet from laboratory sink tap
  const labDrop = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.009, 0), hm.decalWaterPuddle), {
    isOverlay: true,
  });
  labDrop.position.set(-0.46, 1.08, -hd + 0.28);
  labDrop.userData.isDynamic = true;
  g.propsGroup.add(labDrop);

  // Pegboard glassware drying rack on north wall right of sink
  const dryRack = new THREE.Group();
  const drPanel = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.76, 0.62, 0.036, 0.008), hm.steelDarkRack));
  dryRack.add(drPanel);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const peg = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 5), hm.stainlessBench));
      peg.rotation.x = Math.PI / 2 - 0.4;
      peg.position.set(-0.25 + col * 0.17, 0.2 + row * 0.24, 0.06);
      dryRack.add(peg);
      if ((row + col) % 2 === 0) {
        const beaker = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.12, 8), hm.jarGlass));
        beaker.rotation.x = Math.PI / 2 - 0.4;
        beaker.position.set(-0.25 + col * 0.17, 0.24 + row * 0.24, 0.09);
        dryRack.add(beaker);
      }
    }
  }
  dryRack.position.set(0.72, 1.24, -hd + 0.03);
  g.propsGroup.add(dryRack);

  // --- SOUTH WALL: Steel entry door with worn apron hanging on the door ---
  const entryDoor = createSteelDoorAssembly(hm, {
    width: 0.94,
    height: 2.1,
    openAngle: 0.12,
    hangApron: true,
  });
  entryDoor.position.set(-0.18, 0, hd - 0.045);
  entryDoor.rotation.y = Math.PI;
  g.surroundGroup.add(entryDoor);

  // --- CEILING: Stainless exhaust hood duct + greenish 4500K hood lamp + slow extraction fan ---
  const hoodGroup = new THREE.Group();
  const hoodCanopy = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(1.76, 0.28, 0.96, 0.02), hm.steelOxidized),
  );
  hoodCanopy.position.y = H - 0.68;
  const hoodDuct = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.48, 0.42, 0.48, 0.015), hm.steelDarkRack),
  );
  hoodDuct.position.y = H - 0.42;
  const hoodLamp = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(1.18, 0.045, 0.14, 0.012), hm.lamp4500KGreen),
    { isEmissive: true },
  );
  hoodLamp.position.y = H - 0.71;
  const hoodBeam = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.32, 1.24, 1.48, 12, 1, true), hm.beamGreenish),
    { isOverlay: true },
  );
  hoodBeam.position.y = H - 0.72 - 0.74;
  hoodBeam.renderOrder = 4;
  hoodBeam.userData.isDynamic = true;
  hoodGroup.add(hoodCanopy, hoodDuct, hoodLamp, hoodBeam);
  g.focalGroup.add(hoodGroup);

  // Ceiling extraction fan housing + spinning rotor
  const fanHousing = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 12), hm.steelDarkRack));
  fanHousing.position.set(-1.25, H - 0.05, -0.95);
  const extractRotor = new THREE.Group();
  extractRotor.position.set(-1.25, H - 0.08, -0.95);
  extractRotor.userData.isDynamic = true;
  for (let b = 0; b < 4; b++) {
    const blade = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.01, 0.18), hm.steelOxidized));
    const ang = (b * Math.PI) / 2;
    blade.position.set(Math.cos(ang) * 0.1, 0, Math.sin(ang) * 0.1);
    blade.rotation.y = ang;
    extractRotor.add(blade);
  }
  g.surroundGroup.add(fanHousing, extractRotor);

  // Chemical spill decals around central bench & tipped jar + wall stains
  addSurfaceDecal(g.groundGroup, hm.decalChemicalSpill, 1.25, 1.05, [0.35, 0.005, 0.56], [-Math.PI / 2, 0, 0.35]);
  addSurfaceDecal(g.groundGroup, hm.decalChemicalSpill, 0.92, 0.85, [hw - 0.76, 0.005, 0.12], [-Math.PI / 2, 0, -0.25]);
  addSurfaceDecal(g.surroundGroup, hm.decalRustStreak, 0.42, 0.84, [-0.46, 0.55, -hd + 0.008], [0, 0, 0]);

  const labDust = createRoomDustField([0, 1.48, 0], [2.4, 1.6, 2.0], 0xb2cab0, 62, 404, g.propsGroup);

  // --- LIGHTING: Cool greenish 4500K hood lamp primary + weak reflection fill ---
  const hoodPrimary = new THREE.PointLight(0xc2dcc0, 8.6, 7.2, 1.75);
  hoodPrimary.position.set(0, H - 0.8, 0);
  hoodPrimary.userData.baseIntensity = hoodPrimary.intensity;
  setShadowCasting(hoodPrimary, isSoftwareGl);

  const sideBounce = new THREE.PointLight(0x98b49e, 2.3, 5.2, 1.85);
  sideBounce.position.set(1.38, 1.45, -0.15);
  sideBounce.userData.baseIntensity = sideBounce.intensity;

  const hemiDim = new THREE.HemisphereLight(0x36443a, 0x151916, 0.2);
  hemiDim.userData.baseIntensity = hemiDim.intensity;
  g.lightsGroup.add(hoodPrimary, sideBounce, hemiDim);

  const update = (dt: number, elapsed: number) => {
    labDust.update(elapsed);
    extractRotor.rotation.y += dt * 1.15;
    const cycle = (elapsed * 0.85) % 1.0;
    labDrop.position.y = 1.09 - cycle * cycle * 0.24;
    labDrop.scale.setScalar(cycle > 0.92 ? 0.01 : 1.0);
  };

  return finalizeHorrorBundle(g, mats, update, {
    nightBgHex: 0x0c100d,
    nightFogHex: 0x141b16,
    nightFogDensity: 0.044,
    bloomStrength: 0.11,
    bloomThreshold: 0.91,
  });
}
