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
import { DynamicWireframeItem, WorldSceneBundle } from './types';

function createBaseBundleGroups() {
  const rootGroup = new THREE.Group();
  const skyGroup = new THREE.Group();
  const groundGroup = new THREE.Group();
  const focalGroup = new THREE.Group();
  const surroundGroup = new THREE.Group();
  const propsGroup = new THREE.Group();
  const scaleGridGroup = new THREE.Group();
  const lightsGroup = new THREE.Group();
  const wireframeGroup = new THREE.Group();
  const dynamicWireframes: DynamicWireframeItem[] = [];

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
  scaleGridGroup.visible = false;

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
  };
}

function finalizeHorrorBundle(
  g: ReturnType<typeof createBaseBundleGroups>,
  mats: SceneMaterialLibrary,
  update: (dt: number, elapsed: number) => void,
  opts: {
    nightBgHex: number;
    nightFogHex: number;
    nightFogDensity: number;
    bloomStrength?: number;
    bloomThreshold?: number;
  },
): WorldSceneBundle {
  buildLayerEdgeWireframes(g.groundGroup, g.wireframeGroup, g.dynamicWireframes, 'ground', mats.wireframeLine);
  buildLayerEdgeWireframes(g.focalGroup, g.wireframeGroup, g.dynamicWireframes, 'focal', mats.wireframeLine);
  buildLayerEdgeWireframes(g.surroundGroup, g.wireframeGroup, g.dynamicWireframes, 'surround', mats.wireframeLine);
  buildLayerEdgeWireframes(g.propsGroup, g.wireframeGroup, g.dynamicWireframes, 'props', mats.wireframeLine);
  g.wireframeGroup.visible = false;

  return {
    rootGroup: g.rootGroup,
    skyGroup: g.skyGroup,
    groundGroup: g.groundGroup,
    focalGroup: g.focalGroup,
    surroundGroup: g.surroundGroup,
    propsGroup: g.propsGroup,
    scaleGridGroup: g.scaleGridGroup,
    lightsGroup: g.lightsGroup,
    wireframeGroup: g.wireframeGroup,
    dynamicWireframes: g.dynamicWireframes,
    update,
    nightBgHex: opts.nightBgHex,
    nightFogHex: opts.nightFogHex,
    nightFogDensity: opts.nightFogDensity,
    bloomStrength: opts.bloomStrength ?? 0.12,
    bloomThreshold: opts.bloomThreshold ?? 0.92,
  };
}

function setShadowCasting(light: THREE.PointLight | THREE.SpotLight, isSoftwareGl: boolean) {
  if (isSoftwareGl) return;
  light.castShadow = true;
  light.shadow.mapSize.set(512, 512);
  light.shadow.bias = -0.0012;
  light.shadow.normalBias = 0.025;
}

// =========================================================================
// Z30 警衛值班崗 — 3.5 x 3.0 m, 2.7 m ceiling
// =========================================================================
export function buildZ30GuardBooth(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const hm: HorrorMaterialSuite = mats.getHorrorSuite();
  const g = createBaseBundleGroups();
  const { width: W, depth: D, ceilingHeight: H } = HORROR_ROOM_SPECS.z30;
  const hw = W * 0.5;
  const hd = D * 0.5;

  buildInstitutionalRoomShell(
    {
      width: W,
      depth: D,
      height: H,
      floorMat: hm.linoleumWorn,
      ceilingMat: hm.concreteCeiling,
      northWallMat: hm.concreteWall,
      southWallMat: hm.concreteWall,
      eastWallMat: hm.concreteWall,
      westWallMat: hm.concreteWall,
      kickBandWalls: ['west', 'north', 'east'],
      kickBandMat: hm.concreteKickBand,
      kickBandHeight: 1.12,
      beamCount: 2,
    },
    hm,
    mats,
    g.groundGroup,
    g.surroundGroup,
    g.scaleGridGroup,
  );

  // --- NORTH WALL: Steel duty bench + bank of 6 CRT surveillance monitors + wall clock ---
  const benchW = 2.55;
  const benchH = 0.78;
  const benchD = 0.66;
  const benchZ = -hd + benchD * 0.5 + 0.04;

  const benchGroup = new THREE.Group();
  const benchTop = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(benchW, 0.055, benchD, 0.012), hm.steelOxidized),
  );
  benchTop.position.set(0, benchH - 0.055, benchZ);
  benchTop.castShadow = true;
  benchTop.receiveShadow = true;
  benchGroup.add(benchTop);

  // Heavy steel drawer pedestals & central knee recess
  for (const sx of [-1, 1]) {
    const ped = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(0.52, benchH - 0.06, benchD - 0.06, 0.014), hm.steelDarkRack),
    );
    ped.position.set(sx * (benchW * 0.5 - 0.28), 0, benchZ);
    ped.castShadow = true;
    ped.receiveShadow = true;
    benchGroup.add(ped);

    for (let dr = 0; dr < 3; dr++) {
      const pull = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, 0.024), hm.brassAged));
      pull.position.set(sx * (benchW * 0.5 - 0.28), 0.17 + dr * 0.2, benchZ + benchD * 0.5 - 0.02);
      benchGroup.add(pull);
    }
  }
  const backModesty = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(benchW - 0.9, 0.45, 0.028), hm.steelDarkRack),
  );
  backModesty.position.set(0, 0.48, benchZ - benchD * 0.42);
  benchGroup.add(backModesty);
  g.focalGroup.add(benchGroup);

  // Monitor mounting rack frame on north wall above bench (2 rows x 3 monitors)
  const rackFrame = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(1.78, 0.96, 0.42, 0.016), hm.steelDarkRack),
  );
  rackFrame.position.set(-0.08, 1.06, -hd + 0.22);
  rackFrame.castShadow = true;
  g.focalGroup.add(rackFrame);

  const monitorMats = [
    hm.crtStaticSnow,
    hm.crtCorridorStillA,
    hm.crtStaticSnow,
    hm.crtCorridorStillB,
    hm.crtStaticSnow,
    hm.crtStaticSnow,
  ];
  let mIdx = 0;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const mon = createCrtMonitorUnit(hm, monitorMats[mIdx++], 0.46, 0.36, 0.34);
      mon.position.set(-0.62 + col * 0.54, 1.12 + row * 0.43, -hd + 0.27);
      mon.rotation.x = 0.06;
      g.focalGroup.add(mon);
    }
  }

  // Open duty register book on bench (two slightly angled cream pages, zero legible text)
  const registerGroup = new THREE.Group();
  const cover = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.014, 0.28), hm.woodAged));
  const leftPage = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.016, 0.26), hm.paperRegister));
  leftPage.position.set(-0.1, 0.012, 0);
  leftPage.rotation.z = 0.04;
  const rightPage = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.016, 0.26), hm.paperRegister));
  rightPage.position.set(0.1, 0.012, 0);
  rightPage.rotation.z = -0.04;
  const pen = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 5), hm.steelDarkRack));
  pen.rotation.z = Math.PI / 2;
  pen.rotation.y = 0.35;
  pen.position.set(0.08, 0.025, 0.04);
  registerGroup.add(cover, leftPage, rightPage, pen);
  registerGroup.position.set(-0.14, benchH + 0.008, benchZ + 0.08);
  registerGroup.rotation.y = -0.08;
  g.propsGroup.add(registerGroup);

  // Desk radio (beveled institutional transceiver + whip antenna + speaker grille)
  const radioGroup = new THREE.Group();
  const rBody = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.28, 0.14, 0.18, 0.012), hm.steelDarkRack));
  const rGrill = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.085, 0.014), hm.concreteDark));
  rGrill.position.set(-0.045, 0.072, 0.092);
  const rDial = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 8), hm.brassAged));
  rDial.rotation.x = Math.PI / 2;
  rDial.position.set(0.075, 0.068, 0.096);
  const rAnt = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.44, 5), hm.steelOxidized));
  rAnt.position.set(0.1, 0.33, -0.05);
  rAnt.rotation.z = -0.14;
  radioGroup.add(rBody, rGrill, rDial, rAnt);
  radioGroup.position.set(-0.84, benchH, benchZ - 0.06);
  radioGroup.rotation.y = 0.28;
  g.propsGroup.add(radioGroup);

  // Tin mug on bench
  const mugGroup = new THREE.Group();
  const mugBody = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.039, 0.092, 10), hm.steelOxidized));
  mugBody.position.y = 0.046;
  const mugRim = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.041, 0.004, 5, 10), hm.concreteDark));
  mugRim.rotation.x = Math.PI / 2;
  mugRim.position.y = 0.091;
  const mugHandle = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.005, 5, 8, Math.PI), hm.steelOxidized));
  mugHandle.rotation.z = -Math.PI / 2;
  mugHandle.position.set(0.042, 0.048, 0);
  mugGroup.add(mugBody, mugRim, mugHandle);
  mugGroup.position.set(0.46, benchH, benchZ + 0.09);
  g.propsGroup.add(mugGroup);

  // Wall clock on north wall (right of monitors — hands only, zero digits)
  const clockGroup = new THREE.Group();
  const clockRim = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.048, 16), hm.steelDarkRack));
  clockRim.rotation.x = Math.PI / 2;
  const clockFace = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.052, 16), hm.paperRegister));
  clockFace.rotation.x = Math.PI / 2;
  const hourHand = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.078, 0.008), hm.concreteDark));
  hourHand.position.set(-0.024, 0.024, 0.03);
  hourHand.rotation.z = 0.72;
  const minHand = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.11, 0.008), hm.concreteDark));
  minHand.position.set(0.032, 0.035, 0.033);
  minHand.rotation.z = -0.68;
  clockGroup.add(clockRim, clockFace, hourHand, minHand);
  clockGroup.position.set(1.22, 1.88, -hd + 0.03);
  g.propsGroup.add(clockGroup);

  // Dusty small wall/desk fan near upper north-east corner (slowly turning rotor)
  const fanGroup = new THREE.Group();
  const fanMount = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.09), hm.steelDarkRack));
  const fanCage = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.009, 6, 14), hm.steelOxidized));
  fanCage.position.set(0, -0.02, 0.12);
  const fanRotor = new THREE.Group();
  fanRotor.position.set(0, -0.02, 0.11);
  fanRotor.userData.isDynamic = true;
  const fanHub = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.035, 8), hm.steelDarkRack));
  fanHub.rotation.x = Math.PI / 2;
  fanRotor.add(fanHub);
  for (let b = 0; b < 4; b++) {
    const blade = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.115, 0.008), hm.steelOxidized));
    const ang = (b * Math.PI) / 2;
    blade.position.set(Math.cos(ang) * 0.068, Math.sin(ang) * 0.068, 0);
    blade.rotation.z = ang + Math.PI / 2;
    blade.rotation.y = 0.25;
    fanRotor.add(blade);
  }
  fanGroup.add(fanMount, fanCage, fanRotor);
  fanGroup.position.set(1.28, 2.28, -hd + 0.06);
  fanGroup.rotation.y = -0.45;
  fanGroup.rotation.x = 0.28;
  g.propsGroup.add(fanGroup);

  // --- EAST WALL: Key cabinet with small brass hooks + baton rack with one wooden baton ---
  const keyCab = new THREE.Group();
  const kcBox = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.12, 0.56, 0.44, 0.012), hm.steelOxidized));
  kcBox.castShadow = true;
  const kcBack = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.48, 0.36), hm.concreteDark));
  kcBack.position.set(-0.04, 0.28, 0);
  // Slightly open cabinet door revealing brass hooks inside
  const kcDoor = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.52, 0.42), hm.steelDarkRack));
  kcDoor.position.set(-0.22, 0.28, -0.2);
  kcDoor.rotation.y = -0.95;
  keyCab.add(kcBox, kcBack, kcDoor);

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const hook = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.035, 5), hm.brassAged));
      hook.rotation.z = Math.PI / 2;
      hook.position.set(-0.065, 0.16 + row * 0.12, -0.12 + col * 0.08);
      keyCab.add(hook);
      if ((row + col) % 2 === 0) {
        const keyTag = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.044, 0.018), hm.brassAged));
        keyTag.position.set(-0.072, 0.135 + row * 0.12, -0.12 + col * 0.08);
        keyCab.add(keyTag);
      }
    }
  }
  keyCab.position.set(hw - 0.065, 1.24, -0.18);
  g.focalGroup.add(keyCab);

  // Baton rack with one turned wooden baton
  const batonRack = new THREE.Group();
  const rackPlate = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.04, 0.58, 0.26, 0.008), hm.woodAged));
  const baton = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.015, 0.52, 8), hm.woodBaton));
  baton.position.set(-0.04, 0.29, -0.05);
  const grip = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.14, 8), hm.rubberMatDark));
  grip.position.set(-0.04, 0.11, -0.05);
  batonRack.add(rackPlate, baton, grip);
  batonRack.position.set(hw - 0.03, 1.12, 0.44);
  g.propsGroup.add(batonRack);

  // Dropped flashlight on floor near east cabinet
  const flashGroup = new THREE.Group();
  const fBody = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.24, 8), hm.steelDarkRack));
  fBody.rotation.z = Math.PI / 2;
  const fHead = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.025, 0.06, 8), hm.steelOxidized));
  fHead.rotation.z = Math.PI / 2;
  fHead.position.x = -0.14;
  const fLens = tagMesh(new THREE.Mesh(new THREE.CircleGeometry(0.03, 8), hm.lamp4200K), { isEmissive: true });
  fLens.rotation.y = -Math.PI / 2;
  fLens.position.x = -0.171;
  flashGroup.add(fBody, fHead, fLens);
  flashGroup.position.set(hw - 0.48, 0.028, -0.05);
  flashGroup.rotation.y = 0.62;
  g.propsGroup.add(flashGroup);

  // --- SOUTH WALL: Half-open steel door toward abandoned lobby + folding metal chair ---
  const southDoor = createSteelDoorAssembly(hm, { width: 0.9, height: 2.06, openAngle: 0.68 });
  southDoor.position.set(0.62, 0, hd - 0.045);
  southDoor.rotation.y = Math.PI;
  g.surroundGroup.add(southDoor);

  const chair = createFoldingMetalChair(hm);
  chair.position.set(-0.22, 0, -0.22);
  chair.rotation.y = Math.PI + 0.34; // Facing the bench at slight angle
  g.propsGroup.add(chair);

  // --- WEST WALL: Blurred illegible rota chart pinned in a dark frame + wall cable conduit ---
  const rotaGroup = new THREE.Group();
  const rotaFrame = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.04, 0.72, 0.92, 0.008), hm.steelDarkRack));
  const rotaPaper = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.64), hm.chartIllegible));
  rotaPaper.rotation.y = Math.PI / 2;
  rotaPaper.position.set(0.024, 0.36, 0);
  rotaGroup.add(rotaFrame, rotaPaper);
  rotaGroup.position.set(-hw + 0.022, 1.18, -0.22);
  g.focalGroup.add(rotaGroup);

  const wallConduit = createCableConduitRun(hm, 2.6, 'z', 0.016, true);
  wallConduit.position.set(-hw + 0.025, 2.24, 0);
  g.surroundGroup.add(wallConduit);
  const dropConduit = createCableConduitRun(hm, 1.35, 'y', 0.014, false);
  dropConduit.position.set(-hw + 0.025, 1.56, -0.95);
  g.surroundGroup.add(dropConduit);

  // --- CEILING: Single enclosed cold 4200K T8 fixture over bench ---
  // Clone the shared lamp material so the brownout pulse never mutates the cached suite.
  const tubeLampMat = hm.lamp4200K.clone();
  const { group: t8Fixture } = createEnclosedTubeFixture(hm, {
    length: 1.25,
    lampMat: tubeLampMat,
    beamMat: hm.beamCold,
    beamHeight: 2.15,
    beamRadiusBottom: 1.15,
  });
  t8Fixture.position.set(-0.08, H, benchZ + 0.25);
  g.focalGroup.add(t8Fixture);

  // Stacked old duty ledgers on the east end of the bench
  const ledgerStack = new THREE.Group();
  const ledgerPages = [hm.paperRegister, hm.woodAged, hm.paperRegister];
  for (let li = 0; li < 3; li++) {
    const ledger = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(0.34 - li * 0.02, 0.022, 0.24, 0.006), ledgerPages[li]),
    );
    ledger.position.set(li * 0.012, 0.012 + li * 0.022, -li * 0.01);
    ledger.rotation.y = li * 0.07;
    ledgerStack.add(ledger);
  }
  ledgerStack.position.set(0.92, benchH, benchZ + 0.06);
  ledgerStack.rotation.y = -0.12;
  g.propsGroup.add(ledgerStack);

  // Heavy damp coat hanging on a west-wall hook beside the rota chart
  const coatGroup = new THREE.Group();
  const coatHook = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.05), hm.brassAged));
  const coatBody = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.12, 0.72, 0.34, 0.02), hm.curtainDampCloth),
  );
  coatBody.position.y = -0.38;
  coatBody.castShadow = true;
  const coatCollar = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.1, 0.12, 0.2, 0.015), hm.curtainDampCloth),
  );
  coatCollar.position.y = -0.06;
  coatGroup.add(coatHook, coatBody, coatCollar);
  coatGroup.position.set(-hw + 0.035, 1.62, 0.55);
  g.propsGroup.add(coatGroup);

  // Crumpled discarded paper on the floor by the chair
  const crumple = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), hm.paperRegister));
  crumple.scale.set(1, 0.55, 0.9);
  crumple.position.set(-0.55, 0.035, 0.34);
  crumple.rotation.y = 0.7;
  g.propsGroup.add(crumple);

  // Cross-ceiling exposed conduit run with junction box near the north wall
  const ceilConduit = createCableConduitRun(hm, W - 0.3, 'x', 0.015, true);
  ceilConduit.position.set(0, H - 0.07, -hd + 0.52);
  g.surroundGroup.add(ceilConduit);

  // Surface grime/scuff/moisture decals
  addSurfaceDecal(g.groundGroup, hm.decalScuff, 1.1, 0.95, [-0.2, 0.005, -0.18], [-Math.PI / 2, 0, 0.2]);
  addSurfaceDecal(g.groundGroup, hm.decalScuff, 0.85, 0.7, [0.58, 0.005, 0.88], [-Math.PI / 2, 0, -0.3]);
  addSurfaceDecal(g.surroundGroup, hm.decalRustStreak, 0.45, 0.95, [hw - 0.008, 0.95, -0.2], [0, -Math.PI / 2, 0]);
  addSurfaceDecal(g.surroundGroup, hm.decalMoldPatch, 0.72, 0.56, [-hw + 0.008, 0.38, 0.72], [0, Math.PI / 2, 0]);
  addSurfaceDecal(g.surroundGroup, hm.decalMoldPatch, 0.62, 0.5, [-0.72, 0.46, -hd + 0.008], [0, 0, 0]);
  addSurfaceDecal(g.groundGroup, hm.decalScuff, 0.9, 0.7, [0.7, 0.005, 0.95], [-Math.PI / 2, 0, 0.4]);

  // Dust drifting in the T8 tube light beam
  const dust = createRoomDustField([-0.08, 1.48, benchZ + 0.28], [1.9, 1.9, 1.5], 0xb8c5c2, 65, 301, g.propsGroup);

  // --- LIGHTING: 1 primary cold 4200K tube over bench + 1 weak blue-white monitor spill + crushed corners ---
  const primaryLight = new THREE.PointLight(0xd2dee4, 7.6, 6.2, 1.85);
  primaryLight.position.set(-0.08, H - 0.24, benchZ + 0.25);
  primaryLight.userData.baseIntensity = primaryLight.intensity;
  setShadowCasting(primaryLight, isSoftwareGl);

  const monitorSpill = new THREE.PointLight(0x88aab8, 1.85, 3.6, 2.0);
  monitorSpill.position.set(-0.08, 1.38, -hd + 0.96);
  monitorSpill.userData.baseIntensity = monitorSpill.intensity;

  const hemiDim = new THREE.HemisphereLight(0x3a4345, 0x161918, 0.22);
  hemiDim.userData.baseIntensity = hemiDim.intensity;
  g.lightsGroup.add(primaryLight, monitorSpill, hemiDim);

  const update = (dt: number, elapsed: number) => {
    dust.update(elapsed);
    fanRotor.rotation.z -= dt * 1.4;
    // Weak irregular brownout on the ageing T8 tube (slow hum + occasional brief dip)
    const tubeBlip = Math.sin(elapsed * 13.7) > 0.93 ? -0.24 : 0;
    const tubeLevel = Math.max(0.62, 0.96 + 0.04 * Math.sin(elapsed * 3.1) + tubeBlip);
    primaryLight.intensity = (primaryLight.userData.baseIntensity as number) * tubeLevel;
    tubeLampMat.emissiveIntensity = 1.5 + tubeLevel * 0.6;
    // Very slight monitor scanline flux on the weak blue-white fill
    monitorSpill.intensity =
      (monitorSpill.userData.baseIntensity as number) * (0.94 + 0.06 * Math.sin(elapsed * 7.5));
  };

  return finalizeHorrorBundle(g, mats, update, {
    nightBgHex: 0x0d100f,
    nightFogHex: 0x141816,
    nightFogDensity: 0.055,
    bloomStrength: 0.11,
    bloomThreshold: 0.91,
  });
}

// =========================================================================
// Z32 公用盥洗浴室 — 3.5 x 6.0 m, 2.7 m ceiling
// =========================================================================
export function buildZ32SharedBathroom(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const hm: HorrorMaterialSuite = mats.getHorrorSuite();
  const g = createBaseBundleGroups();
  const { width: W, depth: D, ceilingHeight: H } = HORROR_ROOM_SPECS.z32;
  const hw = W * 0.5;
  const hd = D * 0.5;

  buildInstitutionalRoomShell(
    {
      width: W,
      depth: D,
      height: H,
      floorMat: hm.tileFloorDamp,
      ceilingMat: hm.concreteCeiling,
      northWallMat: hm.tileYellowedWall,
      southWallMat: hm.tileYellowedWall,
      eastWallMat: hm.tileYellowedWall,
      westWallMat: hm.tileYellowedWall,
      beamCount: 3,
    },
    hm,
    mats,
    g.groundGroup,
    g.surroundGroup,
    g.scaleGridGroup,
  );

  // --- EAST WALL: 3 shower stalls separated by half-height tiled partitions + pleated curtains (1 drawn aside) ---
  const stallDepth = 1.08;
  const stallLen = 1.42;
  const partH = 1.88;
  const stallZCenters = [-1.72, -0.3, 1.12];

  // Partition walls between stalls (4 dividers along east side)
  for (let i = 0; i < 4; i++) {
    const pz = -2.43 + i * stallLen;
    const part = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(stallDepth, partH, 0.09, 0.014), hm.tileYellowedWall),
    );
    part.position.set(hw - stallDepth * 0.5, 0, pz);
    part.castShadow = true;
    part.receiveShadow = true;
    g.focalGroup.add(part);

    const cap = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(stallDepth + 0.02, 0.04, 0.11), hm.steelOxidized));
    cap.position.set(hw - stallDepth * 0.5, partH + 0.02, pz);
    g.focalGroup.add(cap);
  }

  // Curtain rail running along all 3 stalls
  const curtainRail = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, stallLen * 3 + 0.1, 6), hm.steelOxidized),
  );
  curtainRail.rotation.x = Math.PI / 2;
  curtainRail.position.set(hw - stallDepth + 0.04, 2.02, -0.3);
  g.focalGroup.add(curtainRail);

  for (let s = 0; s < 3; s++) {
    const cz = stallZCenters[s];
    // Shower pipe + angled showerhead + valve on east wall
    const pipe = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.05, 6), hm.steelOxidized));
    pipe.position.set(hw - 0.06, 1.56, cz);
    const arm = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 6), hm.steelOxidized));
    arm.rotation.z = Math.PI / 2 + 0.25;
    arm.position.set(hw - 0.16, 2.06, cz);
    const head = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.065, 8), hm.steelOxidized));
    head.rotation.z = -0.35;
    head.position.set(hw - 0.26, 2.01, cz);
    const valve = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 6), hm.brassAged));
    valve.rotation.z = Math.PI / 2;
    valve.position.set(hw - 0.05, 1.08, cz);
    g.focalGroup.add(pipe, arm, head, valve);

    // Rust streak running downward from shower valve
    addSurfaceDecal(g.surroundGroup, hm.decalRustStreak, 0.28, 0.92, [hw - 0.008, 0.62, cz], [0, -Math.PI / 2, 0]);

    // Pleated cloth shower curtains hanging to the floor; middle stall (s === 1) drawn aside!
    const drawnAside = s === 1;
    const pleatCount = drawnAside ? 5 : 9;
    const zStart = cz - stallLen * 0.45;
    const zSpan = drawnAside ? 0.34 : stallLen * 0.9;
    for (let p = 0; p < pleatCount; p++) {
      const f = pleatCount > 1 ? p / (pleatCount - 1) : 0;
      const pz = zStart + f * zSpan;
      const pxOffset = (p % 2 === 0 ? 1 : -1) * 0.032;
      const pleat = tagMesh(
        new THREE.Mesh(
          createChamferedBoxGeometry(0.038, 1.98, zSpan / pleatCount + 0.028, 0.008),
          hm.curtainDampCloth,
        ),
      );
      pleat.position.set(hw - stallDepth + 0.04 + pxOffset, 0.02, pz);
      pleat.castShadow = true;
      pleat.receiveShadow = true;
      g.focalGroup.add(pleat);
    }
  }

  // --- WEST WALL: Row of 3 chipped ceramic washbasins, dripping taps & long foggy mirror ---
  const basinZPositions = [-1.48, -0.28, 0.92];
  const drips: Array<{ mesh: THREE.Mesh; startY: number; phase: number; speed: number }> = [];

  for (let b = 0; b < basinZPositions.length; b++) {
    const bz = basinZPositions[b];
    const basin = new THREE.Group();

    const bowl = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(0.46, 0.2, 0.56, 0.028), hm.ceramicChipped),
    );
    bowl.position.set(0.24, 0.72, 0);
    bowl.castShadow = true;
    bowl.receiveShadow = true;

    const recess = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.4), hm.concreteDark));
    recess.position.set(0.26, 0.905, 0);

    const trap = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.38, 6), hm.steelOxidized));
    trap.position.set(0.18, 0.53, 0);
    const trapElbow = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.22, 6), hm.steelOxidized));
    trapElbow.rotation.z = Math.PI / 2;
    trapElbow.position.set(0.09, 0.36, 0);

    const tapPost = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.14, 6), hm.steelOxidized));
    tapPost.position.set(0.09, 0.98, 0);
    const tapSpout = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.02, 0.022), hm.steelOxidized));
    tapSpout.position.set(0.15, 1.03, 0);

    basin.add(bowl, recess, trap, trapElbow, tapPost, tapSpout);
    basin.position.set(-hw, 0, bz);
    g.focalGroup.add(basin);

    // Animated water droplet falling from dripping tap into basin
    const drop = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.009, 0), hm.decalWaterPuddle), {
      isOverlay: true,
    });
    drop.position.set(-hw + 0.21, 1.0, bz);
    drop.userData.isDynamic = true;
    g.propsGroup.add(drop);
    drips.push({ mesh: drop, startY: 1.01, phase: b * 0.37, speed: 0.72 + b * 0.14 });

    // Rust & water drip marks down the wall under each basin
    addSurfaceDecal(g.surroundGroup, hm.decalRustStreak, 0.34, 0.76, [-hw + 0.008, 0.44, bz], [0, Math.PI / 2, 0]);
  }

  // Long foggy mirror above the 3 washbasins
  const mirrorFrame = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.045, 0.84, 3.16, 0.01), hm.steelOxidized),
  );
  mirrorFrame.position.set(-hw + 0.025, 1.24, -0.28);
  const mirrorGlass = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(3.04, 0.74), hm.mirrorFoggy));
  mirrorGlass.rotation.y = Math.PI / 2;
  mirrorGlass.position.set(-hw + 0.052, 1.66, -0.28);
  g.focalGroup.add(mirrorFrame, mirrorGlass);

  // --- NORTH WALL: Floor drain channel along base + mop and bucket in corner + dropped towel ---
  const drainTrough = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(W - 0.24, 0.018, 0.18), hm.steelDarkRack));
  drainTrough.position.set(0, 0.01, -hd + 0.2);
  g.groundGroup.add(drainTrough);
  for (let gx = -1.45; gx <= 1.45; gx += 0.14) {
    const bar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.022, 0.14), hm.steelOxidized));
    bar.position.set(gx, 0.012, -hd + 0.2);
    g.groundGroup.add(bar);
  }

  // Mop & galvanized steel bucket in northwest corner
  const bucketGroup = new THREE.Group();
  const bucket = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.125, 0.31, 10), hm.steelOxidized));
  bucket.position.y = 0.155;
  bucket.castShadow = true;
  const bucketWater = tagMesh(new THREE.Mesh(new THREE.CircleGeometry(0.145, 10), hm.liquidMurky));
  bucketWater.rotation.x = -Math.PI / 2;
  bucketWater.position.y = 0.22;
  const mopStick = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.38, 6), hm.woodAged));
  mopStick.position.set(0.06, 0.72, 0.02);
  mopStick.rotation.z = -0.18;
  mopStick.rotation.x = 0.08;
  const mopHead = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.18, 0.08, 0.16, 0.02), hm.towelDamp));
  mopHead.position.set(-0.04, 0.08, -0.02);
  bucketGroup.add(bucket, bucketWater, mopStick, mopHead);
  bucketGroup.position.set(-hw + 0.44, 0, -hd + 0.56);
  g.propsGroup.add(bucketGroup);

  // Dropped damp towels + scattered toothbrush near basins
  const makeDroppedTowel = (x: number, z: number, rotY: number) => {
    const t = new THREE.Group();
    const foldA = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.46, 0.042, 0.32, 0.014), hm.towelDamp));
    const foldB = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.28, 0.036, 0.24, 0.012), hm.towelDamp));
    foldB.position.set(0.08, 0.03, 0.04);
    foldB.rotation.y = 0.32;
    t.add(foldA, foldB);
    t.position.set(x, 0.004, z);
    t.rotation.y = rotY;
    g.propsGroup.add(t);
  };
  makeDroppedTowel(-0.18, -hd + 0.82, 0.45);
  makeDroppedTowel(-0.76, 0.42, -0.58);

  // Small dropped toothbrush near washbasin
  const brushGroup = new THREE.Group();
  const brushHandle = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.01, 0.014), hm.ceramicChipped));
  const brushHead = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.016, 0.014), hm.towelDamp));
  brushHead.position.set(0.064, 0.008, 0);
  brushGroup.add(brushHandle, brushHead);
  brushGroup.position.set(-0.92, 0.008, 0.85);
  brushGroup.rotation.y = 1.1;
  g.propsGroup.add(brushGroup);

  // --- SOUTH WALL: Heavy steel entry door with frosted glass upper panel ---
  const entryDoor = createSteelDoorAssembly(hm, {
    width: 0.96,
    height: 2.1,
    openAngle: 0.16,
    frostedUpper: true,
  });
  entryDoor.position.set(-0.22, 0, hd - 0.045);
  entryDoor.rotation.y = Math.PI;
  g.surroundGroup.add(entryDoor);

  // --- CEILING: Two enclosed 4000K tubes (north steady primary, south actively flickering) + vent grille ---
  const { group: tubeSteady } = createEnclosedTubeFixture(hm, {
    length: 1.32,
    lampMat: hm.lamp4000K,
    beamMat: hm.beamCold,
    beamHeight: 2.3,
    beamRadiusBottom: 1.25,
  });
  tubeSteady.rotation.y = Math.PI / 2;
  tubeSteady.position.set(-0.28, H, -0.95);
  g.focalGroup.add(tubeSteady);

  // Clone the shared flicker-tube material so sputter only drives this scene's diffuser.
  const flickerLampMat = hm.lamp4000KFlicker.clone();
  const { group: tubeFlicker, tubeMesh: flickerTubeMesh } = createEnclosedTubeFixture(hm, {
    length: 1.32,
    lampMat: flickerLampMat,
  });
  tubeFlicker.rotation.y = Math.PI / 2;
  tubeFlicker.position.set(-0.28, H, 1.35);
  flickerTubeMesh.userData.isDynamic = true;
  g.focalGroup.add(tubeFlicker);

  // Ventilation grille above the showers
  const vent = createWallVentGrille(hm, 0.56, 0.36);
  vent.rotation.x = Math.PI / 2;
  vent.position.set(hw - 0.58, H - 0.02, -0.35);
  g.surroundGroup.add(vent);

  // Overhead lagged water pipes running along the shower side with clamps + valve
  const showerPipes: Array<[number, number]> = [
    [hw - 0.14, 0.035],
    [hw - 0.26, 0.026],
  ];
  for (const [px, pr] of showerPipes) {
    const pipe = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(pr, pr, D - 0.5, 8), hm.pipeLagged));
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(px, 2.32, 0);
    g.surroundGroup.add(pipe);
    for (let cz = -hd + 0.5; cz <= hd - 0.5; cz += 1.2) {
      const clamp = tagMesh(
        new THREE.Mesh(new THREE.BoxGeometry(pr * 2 + 0.02, 0.05, 0.05), hm.steelDarkRack),
      );
      clamp.position.set(px, 2.32, cz);
      g.surroundGroup.add(clamp);
    }
  }
  const showerPipeValve = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 8), hm.brassAged),
  );
  showerPipeValve.rotation.x = Math.PI / 2;
  showerPipeValve.position.set(hw - 0.14, 2.32, -0.3);
  g.surroundGroup.add(showerPipeValve);

  // Soap dish with cracked soap on the middle washbasin ledge
  const soapDish = new THREE.Group();
  const dish = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.16, 0.025, 0.11, 0.008), hm.ceramicChipped),
  );
  const soap = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.09, 0.03, 0.06, 0.01), hm.towelDamp),
  );
  soap.position.set(0.01, 0.026, 0);
  soapDish.add(dish, soap);
  soapDish.position.set(-hw + 0.24, 0.84, -0.28);
  g.propsGroup.add(soapDish);

  // Damp towel hanging on a west-wall hook, swaying gently in the stale air
  const hangTowel = new THREE.Group();
  const towelHook = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 0.045), hm.brassAged));
  const towelCloth = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.045, 0.6, 0.34, 0.012), hm.towelDamp),
  );
  towelCloth.position.y = -0.33;
  towelCloth.castShadow = true;
  hangTowel.add(towelHook, towelCloth);
  hangTowel.position.set(-hw + 0.035, 1.52, 0.32);
  hangTowel.userData.isDynamic = true;
  g.propsGroup.add(hangTowel);

  // Damp standing water puddles & wall mold patches
  addSurfaceDecal(g.groundGroup, hm.decalWaterPuddle, 1.4, 1.65, [-0.42, 0.005, -0.52], [-Math.PI / 2, 0, 0.12]);
  addSurfaceDecal(g.groundGroup, hm.decalWaterPuddle, 1.1, 1.25, [0.35, 0.005, -0.35], [-Math.PI / 2, 0, -0.4]);
  addSurfaceDecal(g.groundGroup, hm.decalWaterPuddle, 0.95, 1.05, [-0.25, 0.005, -2.05], [-Math.PI / 2, 0, 0.3]);
  addSurfaceDecal(g.surroundGroup, hm.decalMoldPatch, 0.9, 0.72, [0.15, 0.48, -hd + 0.008], [0, 0, 0]);
  addSurfaceDecal(g.surroundGroup, hm.decalMoldPatch, 0.85, 0.68, [-hw + 0.008, 2.24, -1.2], [0, Math.PI / 2, 0]);
  addSurfaceDecal(g.groundGroup, hm.decalWaterPuddle, 0.9, 1.0, [0.4, 0.005, 1.55], [-Math.PI / 2, 0, -0.2]);
  addSurfaceDecal(g.surroundGroup, hm.decalMoldPatch, 0.8, 0.6, [-0.3, 0.42, hd - 0.008], [0, Math.PI, 0]);

  const mistDust = createRoomDustField([-0.15, 1.15, -0.35], [2.4, 2.0, 4.4], 0xc2ceca, 80, 322, g.propsGroup);

  // --- LIGHTING: Primary cool 4000K tube + flickering second tube + faint cool ambient fill ---
  const primaryLight = new THREE.PointLight(0xd4ded8, 8.8, 7.6, 1.75);
  primaryLight.position.set(-0.28, H - 0.25, -0.95);
  primaryLight.userData.baseIntensity = primaryLight.intensity;
  setShadowCasting(primaryLight, isSoftwareGl);

  const flickerLight = new THREE.PointLight(0xc8d4cf, 2.6, 5.2, 1.9);
  flickerLight.position.set(-0.28, H - 0.25, 1.35);
  flickerLight.userData.baseIntensity = flickerLight.intensity;

  const hemiDim = new THREE.HemisphereLight(0x3a4440, 0x181c1a, 0.2);
  hemiDim.userData.baseIntensity = hemiDim.intensity;
  g.lightsGroup.add(primaryLight, flickerLight, hemiDim);

  const update = (_dt: number, elapsed: number) => {
    mistDust.update(elapsed);

    // Realistic aging fluorescent tube electrical sputter on south ceiling tube
    const wave =
      Math.sin(elapsed * 29.0) * 0.45 +
      Math.sin(elapsed * 61.0 + 1.3) * 0.35 +
      Math.sin(elapsed * 7.3) * 0.2;
    const dropout = wave < -0.35 ? 0.14 : wave > 0.42 ? 1.0 : 0.78;
    flickerLampMat.emissiveIntensity = 0.25 + dropout * 1.45;
    flickerLight.intensity = (flickerLight.userData.baseIntensity as number) * (0.15 + dropout * 0.85);

    // Falling water droplets from the 3 taps
    for (const d of drips) {
      const cycle = (elapsed * d.speed + d.phase) % 1.0;
      d.mesh.position.y = d.startY - cycle * cycle * 0.18;
      d.mesh.scale.setScalar(cycle > 0.92 ? 0.01 : 1.0);
    }

    // Hanging damp towel swings slowly with the stale air current
    hangTowel.rotation.x = 0.03 * Math.sin(elapsed * 0.7);
  };

  return finalizeHorrorBundle(g, mats, update, {
    nightBgHex: 0x0d1110,
    nightFogHex: 0x161c1a,
    nightFogDensity: 0.068,
    bloomStrength: 0.12,
    bloomThreshold: 0.9,
  });
}

// =========================================================================
// Z35 磁帶存放庫 — 5.0 x 4.0 m, 2.9 m ceiling
// =========================================================================
export function buildZ35TapeArchive(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const hm: HorrorMaterialSuite = mats.getHorrorSuite();
  const g = createBaseBundleGroups();
  const { width: W, depth: D, ceilingHeight: H } = HORROR_ROOM_SPECS.z35;
  const hw = W * 0.5;
  const hd = D * 0.5;

  buildInstitutionalRoomShell(
    {
      width: W,
      depth: D,
      height: H,
      floorMat: hm.rubberMatDark,
      ceilingMat: hm.concreteCeiling,
      northWallMat: hm.concreteWall,
      southWallMat: hm.concreteWall,
      eastWallMat: hm.concreteWall,
      westWallMat: hm.concreteWall,
      beamCount: 2,
    },
    hm,
    mats,
    g.groundGroup,
    g.surroundGroup,
    g.scaleGridGroup,
  );

  // Curled dark rubber matting edge strips along the central aisle
  for (const [cx, cz, rz] of [
    [-1.4, -0.58, 0.14],
    [1.25, 0.56, -0.12],
    [-0.25, 0.62, 0.1],
  ]) {
    const curl = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.016, 0.14), hm.rubberMatDark));
    curl.position.set(cx, 0.018, cz);
    curl.rotation.x = rz;
    g.groundGroup.add(curl);
  }

  // --- NORTH & SOUTH WALLS: Two long rows of dark steel shelving packed with muted brown/grey/olive tape boxes ---
  const tapeMats = [hm.tapeBrown, hm.tapeGrey, hm.tapeOlive];
  const buildArchiveShelfRow = (zCenter: number, facingSign: number, seedOffset: number) => {
    const rowGroup = new THREE.Group();
    const bayW = 1.02;
    const shelfD = 0.52;
    const shelfH = 2.38;

    for (let bay = 0; bay < 4; bay++) {
      const bx = -1.56 + bay * (bayW + 0.04);

      // 4 steel upright angle posts
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.036, shelfH, 0.036), hm.steelDarkRack));
          post.position.set(bx + sx * (bayW * 0.5 - 0.02), shelfH * 0.5, zCenter + sz * (shelfD * 0.5 - 0.02));
          post.castShadow = true;
          rowGroup.add(post);
        }
      }

      // 6 horizontal shelf decks + tightly packed reel-to-reel tape boxes (no text)
      for (let tier = 0; tier < 6; tier++) {
        const ty = 0.16 + tier * 0.39;
        const deck = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(bayW, 0.026, shelfD), hm.steelOxidized));
        deck.position.set(bx, ty, zCenter);
        deck.receiveShadow = true;
        rowGroup.add(deck);

        if (tier < 5) {
          // 9 tape box clusters per tier (grouped cleanly in varied muted stripes with occasional gaps)
          let xCursor = bx - bayW * 0.45;
          for (let k = 0; k < 10; k++) {
            const hVal = (bay * 17 + tier * 11 + k * 7 + seedOffset) % 13;
            if (hVal === 0) {
              xCursor += 0.085;
              continue; // deliberate missing archive box gap
            }
            const boxW = 0.068 + (hVal % 2) * 0.016;
            const boxH = 0.27 + (hVal % 3) * 0.022;
            const tMat = tapeMats[(bay + tier + k + seedOffset) % 3];
            const box = tagMesh(
              new THREE.Mesh(createChamferedBoxGeometry(boxW, boxH, 0.31, 0.005), tMat),
            );
            box.position.set(
              xCursor + boxW * 0.5,
              ty + 0.014,
              zCenter + facingSign * ((hVal % 3) * 0.014 - 0.01),
            );
            box.castShadow = true;
            box.receiveShadow = true;
            rowGroup.add(box);
            xCursor += boxW + 0.014;
            if (xCursor > bx + bayW * 0.43) break;
          }
        }
      }
    }
    g.surroundGroup.add(rowGroup);
  };

  buildArchiveShelfRow(-hd + 0.34, 1, 1);
  buildArchiveShelfRow(hd - 0.34, -1, 5);

  // --- CENTER AISLE: Repair bench + reel-to-reel repair tape deck + spool + headphones + dust cloth + label box + notepad ---
  const benchW = 1.64;
  const benchH = 0.8;
  const benchD = 0.78;
  const benchGroup = new THREE.Group();

  const bTop = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(benchW, 0.055, benchD, 0.012), hm.woodAged),
  );
  bTop.position.y = benchH - 0.055;
  bTop.castShadow = true;
  bTop.receiveShadow = true;
  benchGroup.add(bTop);

  // Lower steel bench frame & shelf
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.048, benchH - 0.05, 0.048), hm.steelDarkRack));
      leg.position.set(sx * (benchW * 0.5 - 0.06), (benchH - 0.05) * 0.5, sz * (benchD * 0.5 - 0.06));
      leg.castShadow = true;
      benchGroup.add(leg);
    }
  }
  const lowerShelf = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(benchW - 0.14, 0.025, benchD - 0.14), hm.steelOxidized),
  );
  lowerShelf.position.y = 0.24;
  benchGroup.add(lowerShelf);

  // Spare archive box with loose reels on the lower bench shelf
  const spareBox = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.36, 0.2, 0.28, 0.008), hm.tapeOlive),
  );
  spareBox.position.set(0.42, 0.25, 0);
  benchGroup.add(spareBox);
  const spareReelA = createTapeReel(hm, 0.09);
  spareReelA.position.set(0.36, 0.46, 0.02);
  const spareReelB = createTapeReel(hm, 0.09);
  spareReelB.position.set(0.5, 0.46, -0.02);
  benchGroup.add(spareReelA, spareReelB);
  g.focalGroup.add(benchGroup);

  // Detailed reel-to-reel repair tape deck sitting centrally on the bench
  const deckGroup = new THREE.Group();
  const deckBase = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.58, 0.15, 0.44, 0.014), hm.steelDarkRack),
  );
  deckBase.castShadow = true;
  const deckFace = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.54, 0.28, 0.11, 0.012), hm.steelOxidized),
  );
  deckFace.position.set(0, 0.13, -0.11);
  deckFace.rotation.x = -0.22;
  deckGroup.add(deckBase, deckFace);

  // Two prominent mounted magnetic tape reels on the front tilted face (slowly rotating in update)
  const leftSpool = createTapeReel(hm, 0.11);
  leftSpool.rotation.x = Math.PI / 2 - 0.22;
  leftSpool.position.set(-0.135, 0.295, -0.025);
  leftSpool.userData.isDynamic = true;
  const rightSpool = createTapeReel(hm, 0.11);
  rightSpool.rotation.x = Math.PI / 2 - 0.22;
  rightSpool.position.set(0.135, 0.295, -0.025);
  rightSpool.userData.isDynamic = true;
  deckGroup.add(leftSpool, rightSpool);

  // Tape head cover, pinch rollers & magnetic tape bridge across the front deck
  const headCover = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.048, 0.065), hm.concreteDark));
  headCover.position.set(0, 0.165, 0.065);
  const tapeBridge = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.008, 0.012), hm.tapeSpoolDark));
  tapeBridge.position.set(0, 0.2, 0.052);
  deckGroup.add(headCover, tapeBridge);
  for (const vx of [-0.14, -0.02]) {
    const vu = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.038, 0.012), hm.lamp2700K), {
      isEmissive: true,
    });
    vu.position.set(vx, 0.088, 0.222);
    deckGroup.add(vu);
  }
  for (let btn = 0; btn < 5; btn++) {
    const key = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.018, 0.036), hm.steelOxidized));
    key.position.set(0.07 + btn * 0.038, 0.155, 0.14);
    deckGroup.add(key);
  }
  deckGroup.position.set(-0.12, benchH, -0.04);
  deckGroup.rotation.y = 0.28;
  g.focalGroup.add(deckGroup);

  // Extra loose tape spool on bench + folded dust cloth + label box + handwritten illegible notepad
  const benchSpool = createTapeReel(hm, 0.11);
  benchSpool.position.set(0.42, benchH, -0.14);
  g.propsGroup.add(benchSpool);

  const dustCloth = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.24, 0.026, 0.19, 0.008), hm.towelDamp),
  );
  dustCloth.position.set(-0.62, benchH, 0.16);
  dustCloth.rotation.y = 0.35;
  g.propsGroup.add(dustCloth);

  const labelBox = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.16, 0.068, 0.12, 0.008), hm.tapeOlive),
  );
  labelBox.position.set(0.56, benchH, 0.12);
  labelBox.rotation.y = -0.22;
  const labelBoxStrip = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.032), hm.labelStripBlurred));
  labelBoxStrip.position.set(0.56, benchH + 0.035, 0.182);
  labelBoxStrip.rotation.y = -0.22;
  g.propsGroup.add(labelBox, labelBoxStrip);

  const notepad = createRecordBoard(hm, 0.2, 0.26);
  notepad.position.set(0.26, benchH, 0.18);
  notepad.rotation.y = -0.32;
  g.propsGroup.add(notepad);

  // Headphones hanging on the front edge of the central repair bench
  const headphones = createHeadphones(hm);
  headphones.position.set(-0.48, benchH - 0.11, benchD * 0.5 + 0.045);
  headphones.rotation.x = 0.32;
  headphones.rotation.y = 0.25;
  g.propsGroup.add(headphones);

  // Scattered loose tape reels on the dark rubber floor
  for (const [rx, rz, tilt] of [
    [-0.95, 0.52, 0],
    [-0.78, 0.68, 0.06],
    [0.92, -0.58, 0],
    [0.58, 0.62, 0],
  ]) {
    const r = createTapeReel(hm, 0.115);
    r.position.set(rx, 0.004, rz);
    r.rotation.z = tilt;
    g.propsGroup.add(r);
  }

  // --- WEST WALL: Concrete/steel door with small viewing slot ---
  const westDoor = createSteelDoorAssembly(hm, {
    width: 0.94,
    height: 2.1,
    openAngle: 0.08,
    viewingSlot: true,
  });
  westDoor.position.set(-hw + 0.045, 0, 0);
  westDoor.rotation.y = Math.PI / 2;
  g.surroundGroup.add(westDoor);

  // --- EAST WALL: Embedded narrow hiding cabinet between the ends of the shelves ---
  const hideCab = new THREE.Group();
  const hcBody = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.58, 2.08, 0.64, 0.014), hm.steelDarkRack),
  );
  hcBody.castShadow = true;
  const hcRecess = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.96, 0.54), hm.concreteDark));
  hcRecess.position.set(-0.04, 1.04, 0);
  const hcDoor = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.032, 2.0, 0.6), hm.steelOxidized));
  hcDoor.position.set(-0.34, 1.04, 0.22);
  hcDoor.rotation.y = 0.52; // slightly ajar narrow hiding cabinet
  hideCab.add(hcBody, hcRecess, hcDoor);
  hideCab.position.set(hw - 0.3, 0, 0);
  g.focalGroup.add(hideCab);

  // --- CEILING: Lagged insulated pipe + single hanging 2700K amber work lamp over repair deck ---
  const laggedPipe = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, W - 0.12, 10), hm.pipeLagged),
  );
  laggedPipe.rotation.z = Math.PI / 2;
  laggedPipe.position.set(0, H - 0.16, -0.82);
  g.surroundGroup.add(laggedPipe);

  // Hanging 2700K amber work lamp centered over the bench repair deck
  // Clone the shared amber material so the tungsten hum dimming stays local.
  const workLampMat = hm.lamp2700K.clone();
  const lampGroup = new THREE.Group();
  const cord = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.92, 5), hm.concreteDark));
  cord.position.y = -0.46;
  const shade = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 10), hm.steelDarkRack));
  shade.position.y = -0.96;
  const bulb = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.058, 1), workLampMat), {
    isEmissive: true,
  });
  bulb.position.y = -1.03;
  const beamCone = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 1.18, 1.78, 12, 1, true), hm.beamWarm), {
    isOverlay: true,
  });
  beamCone.position.y = -1.03 - 0.89;
  beamCone.renderOrder = 4;
  beamCone.userData.isDynamic = true;
  lampGroup.add(cord, shade, bulb, beamCone);
  lampGroup.position.set(-0.08, H, 0);
  lampGroup.userData.isDynamic = true;
  g.focalGroup.add(lampGroup);

  // Stacked archive boxes on the aisle floor, one tilted against the pile
  const floorBoxes = new THREE.Group();
  const floorBoxMats = [hm.tapeBrown, hm.tapeGrey, hm.tapeOlive];
  for (let bi = 0; bi < 3; bi++) {
    const fb = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(0.42, 0.3, 0.32, 0.01), floorBoxMats[bi]),
    );
    fb.position.set((bi - 1) * 0.06, bi === 2 ? 0.3 : 0, -bi * 0.04);
    fb.rotation.y = bi * 0.09;
    fb.castShadow = true;
    floorBoxes.add(fb);
  }
  floorBoxes.position.set(-1.35, 0, 0.85);
  g.propsGroup.add(floorBoxes);

  // Dead unlit fluorescent fixture on the back shelf wall (failed tube, dark diffuser)
  const deadFixture = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.9, 0.09, 0.16, 0.012), hm.steelDarkRack),
  );
  deadFixture.position.set(0.4, 2.55, -hd + 0.12);
  const deadTube = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.8, 0.05, 0.1, 0.01), hm.concreteDark),
  );
  deadTube.position.set(0.4, 2.52, -hd + 0.12);
  g.surroundGroup.add(deadFixture, deadTube);

  addSurfaceDecal(g.groundGroup, hm.decalScuff, 1.5, 0.9, [0.1, 0.005, 0.65], [-Math.PI / 2, 0, 0.15]);
  addSurfaceDecal(g.surroundGroup, hm.decalMoldPatch, 0.85, 0.65, [hw - 0.008, 0.62, -0.9], [0, -Math.PI / 2, 0]);
  addSurfaceDecal(g.surroundGroup, hm.decalMoldPatch, 0.7, 0.55, [hw - 0.008, 0.55, -0.6], [0, -Math.PI / 2, 0]);
  addSurfaceDecal(g.groundGroup, hm.decalScuff, 1.0, 0.7, [-0.6, 0.005, -0.8], [-Math.PI / 2, 0, -0.2]);

  const warmDust = createRoomDustField([-0.08, 1.38, 0], [2.2, 1.65, 1.7], 0xd9b88c, 75, 355, g.propsGroup);

  // --- LIGHTING: Warm 2700K amber bench lamp primary + weak murky green shelf fill ---
  const amberPrimary = new THREE.PointLight(0xe6ac6a, 8.8, 6.8, 1.75);
  amberPrimary.position.set(-0.08, H - 1.08, 0);
  amberPrimary.userData.baseIntensity = amberPrimary.intensity;
  setShadowCasting(amberPrimary, isSoftwareGl);

  const murkyGreenFill = new THREE.PointLight(0x5f7460, 1.6, 5.2, 1.95);
  murkyGreenFill.position.set(1.15, 1.85, -1.15);
  murkyGreenFill.userData.baseIntensity = murkyGreenFill.intensity;

  const hemiDim = new THREE.HemisphereLight(0x3b382f, 0x161915, 0.18);
  hemiDim.userData.baseIntensity = hemiDim.intensity;
  g.lightsGroup.add(amberPrimary, murkyGreenFill, hemiDim);

  const update = (dt: number, elapsed: number) => {
    warmDust.update(elapsed);
    // Slow reel-to-reel transport spin
    leftSpool.rotation.y += dt * 0.42;
    rightSpool.rotation.y += dt * 0.48;
    // Hanging work lamp sways gently on its cord
    lampGroup.rotation.z = 0.03 * Math.sin(elapsed * 0.6);
    lampGroup.rotation.x = 0.02 * Math.sin(elapsed * 0.43);
    // Tungsten hum with occasional brief dimming
    const warmBlip = Math.sin(elapsed * 11.3) > 0.94 ? -0.18 : 0;
    const warmLevel = Math.max(0.72, 0.95 + 0.05 * Math.sin(elapsed * 4.2) + warmBlip);
    amberPrimary.intensity = (amberPrimary.userData.baseIntensity as number) * warmLevel;
    workLampMat.emissiveIntensity = 1.6 + warmLevel * 0.55;
  };

  return finalizeHorrorBundle(g, mats, update, {
    nightBgHex: 0x0e0d0b,
    nightFogHex: 0x181713,
    nightFogDensity: 0.06,
    bloomStrength: 0.13,
    bloomThreshold: 0.9,
  });
}

// =========================================================================
// Z38 監視器機房 — 5.0 x 4.5 m, 2.9 m ceiling
// =========================================================================
export function buildZ38SurveillanceRoom(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const hm: HorrorMaterialSuite = mats.getHorrorSuite();
  const g = createBaseBundleGroups();
  const { width: W, depth: D, ceilingHeight: H } = HORROR_ROOM_SPECS.z38;
  const hw = W * 0.5;
  const hd = D * 0.5;

  buildInstitutionalRoomShell(
    {
      width: W,
      depth: D,
      height: H,
      floorMat: hm.epoxyDark,
      ceilingMat: hm.concreteCeiling,
      northWallMat: hm.concreteWall,
      southWallMat: hm.concreteWall,
      eastWallMat: hm.concreteWall,
      westWallMat: hm.concreteWall,
      beamCount: 3,
    },
    hm,
    mats,
    g.groundGroup,
    g.surroundGroup,
    g.scaleGridGroup,
  );

  // Yellow-black weathered hazard frame painted on dark epoxy floor around the north bench
  const frameZFront = -hd + 1.38;
  const hazStripFront = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(3.25, 0.14), hm.hazardFloorFrame), {
    isOverlay: true,
  });
  hazStripFront.rotation.x = -Math.PI / 2;
  hazStripFront.position.set(-0.22, 0.006, frameZFront);
  g.groundGroup.add(hazStripFront);
  for (const sx of [-1, 1]) {
    const sideStrip = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(0.14, 1.32), hm.hazardFloorFrame), {
      isOverlay: true,
    });
    sideStrip.rotation.x = -Math.PI / 2;
    sideStrip.position.set(-0.22 + sx * 1.55, 0.006, -hd + 0.72);
    g.groundGroup.add(sideStrip);
  }

  // --- NORTH WALL: Operator bench + display wall of 12 small CRT monitor screens (4 cols x 3 rows) ---
  const benchW = 2.92;
  const benchH = 0.78;
  const benchD = 0.72;
  const benchZ = -hd + 0.44;
  const benchTop = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(benchW, 0.055, benchD, 0.012), hm.steelOxidized),
  );
  benchTop.position.set(-0.22, benchH - 0.055, benchZ);
  benchTop.castShadow = true;
  benchTop.receiveShadow = true;
  g.focalGroup.add(benchTop);

  for (const lx of [-1.54, -0.22, 1.1]) {
    const leg = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.08, benchH - 0.05, benchD - 0.08, 0.01), hm.steelDarkRack));
    leg.position.set(lx, 0, benchZ);
    leg.castShadow = true;
    g.focalGroup.add(leg);
  }

  // Steel display wall backing + 12 small CRT monitors (4 x 3)
  const monWallChassis = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(2.58, 1.34, 0.42, 0.016), hm.steelDarkRack),
  );
  monWallChassis.position.set(-0.22, 0.94, -hd + 0.24);
  g.focalGroup.add(monWallChassis);

  const screenPattern: THREE.Material[] = [
    hm.crtStaticSnow, hm.crtCorridorStillA, hm.crtStaticSnow, hm.crtCorridorStillB,
    hm.crtCorridorStillB, hm.crtStaticSnow, hm.crtStaticSnow, hm.crtCorridorStillA,
    hm.crtStaticSnow, hm.crtStaticSnow, hm.crtCorridorStillA, hm.crtStaticSnow,
  ];
  let idx = 0;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const mon = createCrtMonitorUnit(hm, screenPattern[idx++], 0.52, 0.36, 0.34);
      mon.position.set(-1.12 + col * 0.6, 1.0 + row * 0.41, -hd + 0.28);
      g.focalGroup.add(mon);
    }
  }

  // Control switcher panel on bench with muted tactical keys and tiny status LEDs
  const switcherGroup = new THREE.Group();
  const switcher = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.76, 0.085, 0.3, 0.01), hm.steelDarkRack),
  );
  switcherGroup.add(switcher);
  for (let row = 0; row < 2; row++) {
    for (let k = 0; k < 8; k++) {
      const btn = tagMesh(
        new THREE.Mesh(
          new THREE.BoxGeometry(0.045, 0.018, 0.045),
          k === 2 && row === 0 ? hm.ledMutedGreen : k === 5 && row === 1 ? hm.ledMutedRed : hm.steelOxidized,
        ),
        k === 2 && row === 0 ? { isEmissive: true } : k === 5 && row === 1 ? { isEmissive: true } : {},
      );
      btn.position.set(-0.27 + k * 0.072, 0.09, -0.05 + row * 0.085);
      switcherGroup.add(btn);
    }
  }
  switcherGroup.position.set(-0.28, benchH, benchZ + 0.14);
  g.propsGroup.add(switcherGroup);

  // --- SOUTH WALL: Row of 4 tall VTR racks with tape decks & blinking red/green signal lamp columns ---
  const blinkLeds: Array<{ mesh: THREE.Mesh; phase: number; isRed: boolean }> = [];
  for (let r = 0; r < 4; r++) {
    const rx = -1.42 + r * 0.86;
    const rack = new THREE.Group();
    const body = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(0.74, 2.22, 0.68, 0.016), hm.steelDarkRack),
    );
    body.castShadow = true;
    body.receiveShadow = true;
    rack.add(body);

    // 2 VTR tape deck bays per rack with visible twin reels
    for (const dy of [0.68, 1.44]) {
      const face = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.44, 0.04), hm.steelOxidized));
      face.position.set(0, dy, -0.34);
      rack.add(face);
      for (const sx of [-0.14, 0.14]) {
        const reel = createTapeReel(hm, 0.088);
        reel.rotation.x = -Math.PI / 2;
        reel.position.set(sx, dy + 0.04, -0.37);
        rack.add(reel);
      }
    }

    // Vertical signal lamp column (blinking muted red & green LEDs)
    for (let l = 0; l < 6; l++) {
      const isRed = (r + l) % 3 === 0;
      const led = tagMesh(
        new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.016), isRed ? hm.ledMutedRed : hm.ledMutedGreen),
        { isEmissive: true },
      );
      led.position.set(0.28, 0.44 + l * 0.24, -0.355);
      led.userData.isDynamic = true;
      rack.add(led);
      blinkLeds.push({ mesh: led, phase: r * 1.7 + l * 0.9, isRed });
    }

    rack.position.set(rx, 0, hd - 0.4);
    g.focalGroup.add(rack);
  }

  // Overhead cable tray carrying dark cable bundles from VTR racks to north monitor wall
  const tray = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.055, D - 0.6), hm.steelOxidized));
  tray.position.set(-0.22, H - 0.34, 0);
  g.surroundGroup.add(tray);
  for (let c = -1; c <= 1; c++) {
    const bundle = tagMesh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, D - 0.55, 6), hm.rubberMatDark),
    );
    bundle.rotation.x = Math.PI / 2;
    bundle.position.set(-0.22 + c * 0.11, H - 0.3, 0);
    g.surroundGroup.add(bundle);
  }

  // --- EAST WALL: Duty bed with folded grey blanket & pillow + side table with record board & headphones ---
  const bedGroup = new THREE.Group();
  const bedFrame = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.92, 0.1, 1.94, 0.012), hm.steelDarkRack),
  );
  bedFrame.position.y = 0.36;
  const mattress = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.86, 0.16, 1.88, 0.025), hm.paperRegister),
  );
  mattress.position.y = 0.46;
  const foldedBlanket = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.84, 0.14, 0.68, 0.022), hm.blanketGrey),
  );
  foldedBlanket.position.set(0, 0.6, 0.46);
  const pillow = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.56, 0.12, 0.34, 0.028), hm.towelDamp),
  );
  pillow.position.set(0, 0.61, -0.64);
  for (const sx of [-0.42, 0.42]) {
    for (const sz of [-0.92, 0.92]) {
      const post = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, sz < 0 ? 0.86 : 0.62, 6), hm.steelOxidized));
      post.position.set(sx, sz < 0 ? 0.43 : 0.31, sz);
      bedGroup.add(post);
    }
  }
  bedGroup.add(bedFrame, mattress, foldedBlanket, pillow);
  bedGroup.position.set(hw - 0.56, 0, -0.35);
  g.focalGroup.add(bedGroup);

  // Side table beside duty bed with record board & headphone set
  const sideTable = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.46, 0.56, 0.46, 0.012), hm.steelOxidized),
  );
  sideTable.position.set(hw - 0.34, 0, 0.96);
  g.propsGroup.add(sideTable);

  const sideBoard = createRecordBoard(hm, 0.22, 0.3);
  sideBoard.position.set(hw - 0.36, 0.565, 0.88);
  sideBoard.rotation.y = -0.35;
  const sidePhones = createHeadphones(hm);
  sidePhones.position.set(hw - 0.32, 0.565, 1.07);
  sidePhones.rotation.x = Math.PI / 2;
  g.propsGroup.add(sideBoard, sidePhones);

  // --- WEST WALL: Half-open steel door toward monitoring centre + cable raceway + wall extinguisher ---
  const westDoor = createSteelDoorAssembly(hm, { width: 0.94, height: 2.1, openAngle: 0.54 });
  westDoor.position.set(-hw + 0.045, 0, 0.18);
  westDoor.rotation.y = Math.PI / 2;
  g.surroundGroup.add(westDoor);

  const raceway = createCableConduitRun(hm, 3.8, 'z', 0.028, true);
  raceway.position.set(-hw + 0.04, 2.38, 0);
  g.surroundGroup.add(raceway);

  // Muted dark-red institutional wall fire extinguisher
  const extGroup = new THREE.Group();
  const extTank = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.46, 10), hm.extinguisherMutedRed),
  );
  extTank.position.y = 0.23;
  const extCap = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.068, 0.08, 8), hm.steelDarkRack));
  extCap.position.y = 0.49;
  const extHose = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.28, 0.024), hm.rubberMatDark));
  extHose.position.set(0.06, 0.34, 0.04);
  extGroup.add(extTank, extCap, extHose);
  extGroup.position.set(-hw + 0.12, 0.96, -0.78);
  g.propsGroup.add(extGroup);

  // Wall-mounted record board beside the entry door (graphic marks only, no text)
  const wallBoard = createRecordBoard(hm, 0.24, 0.32);
  wallBoard.position.set(-hw + 0.035, 1.5, 0.95);
  wallBoard.rotation.order = 'YXZ';
  wallBoard.rotation.y = Math.PI / 2;
  wallBoard.rotation.x = -Math.PI / 2;
  g.focalGroup.add(wallBoard);

  // Scattered loose tape reels and tiny metallic screws on epoxy floor
  for (const [rx, rz] of [
    [-0.95, 0.42],
    [0.52, 0.58],
    [-0.12, 0.95],
  ]) {
    const r = createTapeReel(hm, 0.11);
    r.position.set(rx, 0.004, rz);
    g.propsGroup.add(r);
  }
  for (let s = 0; s < 8; s++) {
    const screw = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.028, 5), hm.steelOxidized));
    screw.rotation.z = Math.PI / 2;
    screw.rotation.y = s * 0.9;
    screw.position.set(-0.68 + s * 0.16, 0.008, -0.62 + ((s * 37) % 10) * 0.04);
    g.propsGroup.add(screw);
  }

  // Floor cable bundle running to the bench + loose coiled cable loop
  const floorCable = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, benchD + 0.2, 6), hm.rubberMatDark),
  );
  floorCable.rotation.x = Math.PI / 2;
  floorCable.position.set(-0.22, 0.04, benchZ);
  g.propsGroup.add(floorCable);
  const cableCoil = tagMesh(
    new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.024, 6, 12), hm.rubberMatDark),
  );
  cableCoil.rotation.x = Math.PI / 2;
  cableCoil.position.set(0.62, 0.03, benchZ + 0.1);
  g.propsGroup.add(cableCoil);

  // Chipped mug + stacked tape cassettes on the operator bench
  const benchMug = new THREE.Group();
  const mugBody = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.037, 0.09, 10), hm.steelOxidized),
  );
  mugBody.position.y = 0.045;
  const mugRim = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.004, 5, 10), hm.concreteDark));
  mugRim.rotation.x = Math.PI / 2;
  mugRim.position.y = 0.09;
  benchMug.add(mugBody, mugRim);
  benchMug.position.set(0.95, benchH, benchZ + 0.08);
  g.propsGroup.add(benchMug);

  for (let ci = 0; ci < 3; ci++) {
    const cassette = tagMesh(
      new THREE.Mesh(
        createChamferedBoxGeometry(0.11, 0.02, 0.07, 0.004),
        ci % 2 ? hm.tapeGrey : hm.tapeBrown,
      ),
    );
    cassette.position.set(-1.15, benchH + 0.012 + ci * 0.02, benchZ + 0.1);
    cassette.rotation.y = 0.12 * (ci - 1);
    g.propsGroup.add(cassette);
  }

  // Worn duty boot left on the floor beside the bed
  const boot = new THREE.Group();
  const bootSole = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.12, 0.035, 0.26, 0.01), hm.rubberMatDark),
  );
  const bootUpper = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.11, 0.16, 0.13, 0.012), hm.steelDarkRack),
  );
  bootUpper.position.set(0, 0.09, -0.05);
  boot.add(bootSole, bootUpper);
  boot.position.set(hw - 1.18, 0, 0.32);
  boot.rotation.y = -0.4;
  g.propsGroup.add(boot);

  // --- CEILING: 1 dim cool 4000K lamp over bench + AC vent + cable conduits ---
  const { group: ceilingLamp } = createEnclosedTubeFixture(hm, {
    length: 1.28,
    lampMat: hm.lamp4000K,
    beamMat: hm.beamCold,
    beamHeight: 2.35,
    beamRadiusBottom: 1.35,
  });
  ceilingLamp.position.set(-0.22, H, benchZ + 0.35);
  g.focalGroup.add(ceilingLamp);

  const acVent = createWallVentGrille(hm, 0.62, 0.42);
  acVent.rotation.x = Math.PI / 2;
  acVent.position.set(1.22, H - 0.02, -0.4);
  g.surroundGroup.add(acVent);

  // Second dead unlit ceiling tube opposite the working bench lamp
  const deadTubeFixture = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(1.1, 0.08, 0.16, 0.012), hm.steelDarkRack),
  );
  deadTubeFixture.position.set(0.9, H - 0.05, 0.9);
  const deadTubeGlass = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(1.0, 0.045, 0.1, 0.01), hm.concreteDark),
  );
  deadTubeGlass.position.set(0.9, H - 0.08, 0.9);
  g.surroundGroup.add(deadTubeFixture, deadTubeGlass);

  addSurfaceDecal(g.groundGroup, hm.decalScuff, 1.4, 1.0, [-0.25, 0.005, -0.4], [-Math.PI / 2, 0, 0.08]);
  addSurfaceDecal(g.surroundGroup, hm.decalRustStreak, 0.3, 0.7, [-hw + 0.008, 0.7, -0.78], [0, Math.PI / 2, 0]);
  addSurfaceDecal(g.surroundGroup, hm.decalMoldPatch, 0.7, 0.5, [1.6, 0.4, hd - 0.008], [0, Math.PI, 0]);

  const roomDust = createRoomDustField([-0.15, 1.35, -0.45], [3.2, 2.0, 2.8], 0xaebbc2, 85, 388, g.propsGroup);

  // --- LIGHTING: 4000K bench lamp + weak blue-white monitor wall fill + dim VTR accent ---
  const benchLamp = new THREE.PointLight(0xd2ddd8, 8.2, 7.6, 1.75);
  benchLamp.position.set(-0.22, H - 0.26, benchZ + 0.35);
  benchLamp.userData.baseIntensity = benchLamp.intensity;
  setShadowCasting(benchLamp, isSoftwareGl);

  const crtAmbient = new THREE.PointLight(0x88aab8, 2.3, 4.4, 1.85);
  crtAmbient.position.set(-0.22, 1.55, -hd + 0.85);
  crtAmbient.userData.baseIntensity = crtAmbient.intensity;

  const hemiDim = new THREE.HemisphereLight(0x364044, 0x151819, 0.2);
  hemiDim.userData.baseIntensity = hemiDim.intensity;
  g.lightsGroup.add(benchLamp, crtAmbient, hemiDim);

  const update = (_dt: number, elapsed: number) => {
    roomDust.update(elapsed);
    // Subtle intermittent blinking on VTR rack signal lamps
    for (const entry of blinkLeds) {
      const pulse = Math.sin(elapsed * (entry.isRed ? 2.4 : 3.6) + entry.phase);
      entry.mesh.visible = pulse > -0.25;
    }
    // Weak voltage dip on the bench lamp + faint CRT wall flux
    const benchLevel = 0.95 + 0.05 * Math.sin(elapsed * 2.6) + (Math.sin(elapsed * 12.1) > 0.95 ? -0.16 : 0);
    benchLamp.intensity = (benchLamp.userData.baseIntensity as number) * Math.max(0.75, benchLevel);
    crtAmbient.intensity = (crtAmbient.userData.baseIntensity as number) * (0.92 + 0.08 * Math.sin(elapsed * 6.8));
  };

  return finalizeHorrorBundle(g, mats, update, {
    nightBgHex: 0x0c0f10,
    nightFogHex: 0x14181a,
    nightFogDensity: 0.064,
    bloomStrength: 0.13,
    bloomThreshold: 0.9,
  });
}

// =========================================================================
// Z40 標本處理室 — 4.5 x 4.0 m, 2.9 m ceiling
// =========================================================================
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

  // Low stainless stool beside the processing bench with a draped worn cloth
  const stool = new THREE.Group();
  const stoolSeat = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 10), hm.stainlessBench),
  );
  stoolSeat.position.y = 0.46;
  stool.add(stoolSeat);
  const stoolLegs: Array<[number, number]> = [
    [-0.13, -0.13],
    [0.13, -0.13],
    [-0.13, 0.13],
    [0.13, 0.13],
  ];
  for (const [sx, sz] of stoolLegs) {
    const leg = tagMesh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 6), hm.stainlessBench),
    );
    leg.position.set(sx, 0.22, sz);
    stool.add(leg);
  }
  stool.position.set(-0.95, 0, 0.2);
  stool.rotation.y = 0.3;
  g.propsGroup.add(stool);

  const stoolCloth = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.3, 0.24, 0.24, 0.015), hm.apronWorn),
  );
  stoolCloth.position.set(-0.95, 0.58, 0.2);
  stoolCloth.rotation.z = 0.08;
  g.propsGroup.add(stoolCloth);

  // Petri dish and small flask on the central bench
  const petri = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 10), hm.jarGlass),
  );
  petri.position.set(0.55, benchH + 0.012, 0.16);
  const petriFill = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 10), hm.liquidMurky),
  );
  petriFill.position.set(0.55, benchH + 0.01, 0.16);
  g.propsGroup.add(petri, petriFill);

  const flask = new THREE.Group();
  const flaskBody = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.13, 8), hm.jarGlass),
  );
  const flaskNeck = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 8), hm.jarGlass),
  );
  flaskNeck.position.y = 0.1;
  const flaskLiquid = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.048, 0.07, 8), hm.liquidMurky),
  );
  flaskLiquid.position.y = 0.02;
  flask.add(flaskBody, flaskNeck, flaskLiquid);
  flask.position.set(-0.55, benchH, -0.18);
  g.propsGroup.add(flask);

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

  // Wall conduit run along the west wall with junction box
  const westDuct = createCableConduitRun(hm, D - 0.5, 'z', 0.03, true);
  westDuct.position.set(-hw + 0.05, 2.42, 0);
  g.surroundGroup.add(westDuct);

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
  // Clone the shared hood-lamp material so the mains-hum dip only affects this fixture.
  const hoodLampMat = hm.lamp4500KGreen.clone();
  const hoodLamp = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(1.18, 0.045, 0.14, 0.012), hoodLampMat),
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
  addSurfaceDecal(g.surroundGroup, hm.decalMoldPatch, 0.75, 0.6, [0.6, 0.5, -hd + 0.008], [0, 0, 0]);
  addSurfaceDecal(g.groundGroup, hm.decalChemicalSpill, 0.8, 0.7, [-0.8, 0.005, 0.6], [-Math.PI / 2, 0, -0.3]);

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
    // Clinical hood lamp with faint mains hum and occasional brief dip
    const hoodBlip = Math.sin(elapsed * 14.2) > 0.94 ? -0.2 : 0;
    const hoodLevel = Math.max(0.7, 0.94 + 0.06 * Math.sin(elapsed * 5.4) + hoodBlip);
    hoodPrimary.intensity = (hoodPrimary.userData.baseIntensity as number) * hoodLevel;
    hoodLampMat.emissiveIntensity = 1.5 + hoodLevel * 0.55;
  };

  return finalizeHorrorBundle(g, mats, update, {
    nightBgHex: 0x0c100d,
    nightFogHex: 0x141b16,
    nightFogDensity: 0.044,
    bloomStrength: 0.11,
    bloomThreshold: 0.91,
  });
}

// =========================================================================
// Z43 單向玻璃觀察廊 — Curved 8.0 x 3.0 m arc, 3.4 m ceiling
// =========================================================================
export function buildZ43ObservationCorridor(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const hm: HorrorMaterialSuite = mats.getHorrorSuite();
  const g = createBaseBundleGroups();
  const { width: W, depth: D, ceilingHeight: H } = HORROR_ROOM_SPECS.z43;

  // Curved corridor geometry: sweeps ~31.5 deg arc around a dark core chamber to the West (-X)
  // Radius R_in = 13.0 (West one-way glass), R_mid = 14.5 (centerline), R_out = 16.0 (East concrete wall)
  // Local coordinates map center (R_mid, theta = 0) -> (x = 0, z = 0)
  const rMid = 14.5;
  const rIn = rMid - W * 0.5; // 13.0
  const rOut = rMid + W * 0.5; // 16.0
  const arcAngle = D / rMid; // ~0.5517 rad (~31.6 deg) -> 8.0m centerline arc
  const halfArc = arcAngle * 0.5;
  const segs = 12;

  const arcPoint = (radius: number, theta: number): [number, number] => [
    Math.cos(theta) * radius - rMid,
    Math.sin(theta) * radius,
  ];

  // Build segmented curved floor, ceiling, east concrete wall, west one-way glass, and near-black void behind glass
  for (let i = 0; i < segs; i++) {
    const t0 = -halfArc + (i / segs) * arcAngle;
    const t1 = -halfArc + ((i + 1) / segs) * arcAngle;
    const tm = (t0 + t1) * 0.5;
    const segArcLenMid = (t1 - t0) * rMid;
    const segArcLenOut = (t1 - t0) * rOut;
    const segArcLenIn = (t1 - t0) * rIn;

    // 1. Curved dark polished stone floor segment
    const [fx, fz] = arcPoint(rMid, tm);
    const floorSeg = tagMesh(
      new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, 0.08, segArcLenOut + 0.05), hm.stonePolishedDark),
    );
    floorSeg.position.set(fx, -0.04, fz);
    floorSeg.rotation.y = -tm;
    floorSeg.receiveShadow = true;
    g.groundGroup.add(floorSeg);

    // 2. Curved concrete ceiling segment (inward FrontSide plane for exterior aerial cutaway!)
    const ceilSeg = tagMesh(
      new THREE.Mesh(new THREE.PlaneGeometry(W + 0.08, segArcLenOut + 0.05), hm.concreteCeiling),
    );
    ceilSeg.position.set(fx, H, fz);
    ceilSeg.rotation.order = 'YXZ';
    ceilSeg.rotation.y = -tm;
    ceilSeg.rotation.x = Math.PI / 2;
    g.surroundGroup.add(ceilSeg);

    // 3. East outer curved dark concrete wall (FrontSide facing inward toward -X / center)
    const [ex, ez] = arcPoint(rOut, tm);
    const eastSeg = tagMesh(
      new THREE.Mesh(new THREE.PlaneGeometry(segArcLenOut + 0.04, H), hm.concreteDark),
    );
    eastSeg.position.set(ex, H * 0.5, ez);
    eastSeg.rotation.y = -tm - Math.PI / 2;
    eastSeg.receiveShadow = true;
    g.surroundGroup.add(eastSeg);

    // Curved steel handrail along East wall at y = 0.96m
    const [hrx, hrz] = arcPoint(rOut - 0.11, tm);
    const railBar = tagMesh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, segArcLenOut + 0.02, 6), hm.steelOxidized),
    );
    railBar.rotation.order = 'YXZ';
    railBar.rotation.y = -tm;
    railBar.rotation.x = Math.PI / 2;
    railBar.position.set(hrx, 0.96, hrz);
    g.focalGroup.add(railBar);

    if (i % 2 === 0) {
      const [bx, bz] = arcPoint(rOut - 0.055, tm);
      const bracket = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.03), hm.steelDarkRack));
      bracket.position.set(bx, 0.94, bz);
      bracket.rotation.y = -tm;
      g.focalGroup.add(bracket);
    }

    // 4. West inner curved wall: concrete sill (y=0..0.86) + continuous dark tinted one-way glass (y=0.86..2.78) + header
    const [wx, wz] = arcPoint(rIn, tm);
    const sill = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(0.16, 0.86, segArcLenIn + 0.04, 0.015), hm.concreteDark),
    );
    sill.position.set(wx - 0.06, 0, wz);
    sill.rotation.y = -tm;
    sill.receiveShadow = true;
    g.focalGroup.add(sill);

    const header = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(0.16, H - 2.78, segArcLenIn + 0.04, 0.014), hm.concreteDark),
    );
    header.position.set(wx - 0.06, 2.78, wz);
    header.rotation.y = -tm;
    g.surroundGroup.add(header);

    // Continuous dark tinted one-way glass panel
    const glassPane = tagMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.022, 1.92, segArcLenIn + 0.02), hm.oneWayGlass),
    );
    glassPane.position.set(wx, 1.82, wz);
    glassPane.rotation.y = -tm;
    g.focalGroup.add(glassPane);

    // Vertical dark steel mullion posts at segment joints
    const [mx, mz] = arcPoint(rIn + 0.01, t0);
    const mullion = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.96, 0.045), hm.steelDarkRack));
    mullion.position.set(mx, 1.82, mz);
    mullion.rotation.y = -t0;
    g.focalGroup.add(mullion);

    // Steel observation rail running right in front of the one-way glass (y = 0.94)
    const [grx, grz] = arcPoint(rIn + 0.2, tm);
    const glassRail = tagMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.036, segArcLenIn + 0.03), hm.steelOxidized),
    );
    glassRail.position.set(grx, 0.92, grz);
    glassRail.rotation.y = -tm;
    g.focalGroup.add(glassRail);

    // Near-black undistinguishable core chamber void behind the one-way glass (R = 9.2..13.0)
    const [vx, vz] = arcPoint(rIn - 3.6, tm);
    const voidBack = tagMesh(
      new THREE.Mesh(new THREE.PlaneGeometry(segArcLenMid + 0.2, H + 0.4), hm.concreteDark),
    );
    voidBack.position.set(vx, H * 0.5, vz);
    voidBack.rotation.y = -tm + Math.PI / 2;
    g.surroundGroup.add(voidBack);

    // Curved ceiling conduit following the corridor arc
    const [ccx, ccz] = arcPoint(rMid + 0.65, tm);
    const ceilConduit = tagMesh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, segArcLenMid + 0.04, 6), hm.steelOxidized),
    );
    ceilConduit.rotation.order = 'YXZ';
    ceilConduit.rotation.y = -tm;
    ceilConduit.rotation.x = Math.PI / 2;
    ceilConduit.position.set(ccx, H - 0.08, ccz);
    g.surroundGroup.add(ceilConduit);

    // Low drifting floor fog sheet along each curved segment
    const fogSeg = tagMesh(
      new THREE.Mesh(new THREE.PlaneGeometry(W * 0.94, segArcLenMid + 0.08), hm.floorFogSheet),
      { isOverlay: true },
    );
    fogSeg.rotation.order = 'YXZ';
    fogSeg.rotation.y = -tm;
    fogSeg.rotation.x = -Math.PI / 2;
    fogSeg.position.set(fx, 0.14, fz);
    fogSeg.renderOrder = 3;
    fogSeg.userData.isDynamic = true;
    g.groundGroup.add(fogSeg);
  }

  // Dark floor slab inside the void chamber behind glass (near-black)
  const [vFloorX, vFloorZ] = arcPoint(rIn - 1.9, 0);
  const voidFloor = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(3.8, D + 1.2), hm.concreteDark));
  voidFloor.rotation.x = -Math.PI / 2;
  voidFloor.position.set(vFloorX, -0.02, vFloorZ);
  g.surroundGroup.add(voidFloor);

  // --- EAST WALL: 5 recessed wall lamp slots + faint floor reflections + small wall-mounted graphic record board ---
  const slotAngles = [-0.21, -0.105, 0, 0.105, 0.21];
  // Clone the shared slot-lamp material so the voltage dip stays inside this corridor.
  const slotLampMat = hm.lampWallSlot.clone();
  for (let i = 0; i < slotAngles.length; i++) {
    const th = slotAngles[i];
    const [sx, sz] = arcPoint(rOut - 0.02, th);
    const slotFrame = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(0.06, 0.42, 0.16, 0.01), hm.steelDarkRack),
    );
    slotFrame.position.set(sx, 1.38, sz);
    slotFrame.rotation.y = -th;
    const slotLamp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.32, 0.09), slotLampMat), {
      isEmissive: true,
    });
    slotLamp.position.set(sx - 0.02, 1.59, sz);
    slotLamp.rotation.y = -th;
    g.focalGroup.add(slotFrame, slotLamp);

    // Faint vertical lamp reflection strip on polished dark stone floor
    const [rfx, rfz] = arcPoint(rOut - 0.55, th);
    const floorRefl = tagMesh(
      new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.22), hm.decalWaterPuddle),
      { isReflection: true, isOverlay: true },
    );
    floorRefl.rotation.order = 'YXZ';
    floorRefl.rotation.y = -th;
    floorRefl.rotation.x = -Math.PI / 2;
    floorRefl.position.set(rfx, 0.005, rfz);
    floorRefl.renderOrder = 2;
    g.groundGroup.add(floorRefl);

    // Ceiling ring of recessed dim lamps matching arc
    const [clx, clz] = arcPoint(rMid, th);
    const cRecess = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.025, 10), hm.steelDarkRack));
    cRecess.position.set(clx, H - 0.015, clz);
    const cGlow = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.028, 10), slotLampMat), {
      isEmissive: true,
    });
    cGlow.position.set(clx, H - 0.02, clz);
    g.surroundGroup.add(cRecess, cGlow);
  }

  // Small wall-mounted graphic-only record board on east wall (facing inward into corridor, no words)
  const [ebx, ebz] = arcPoint(rOut - 0.035, 0.06);
  const eastBoard = createRecordBoard(hm, 0.34, 0.44);
  eastBoard.position.set(ebx, 1.56, ebz);
  eastBoard.rotation.order = 'YXZ';
  eastBoard.rotation.y = -0.06 + Math.PI / 2;
  eastBoard.rotation.x = -Math.PI / 2;
  g.propsGroup.add(eastBoard);

  // --- CORRIDOR INTERIOR: Observation chair, record board on rail, heavy cloth curtain drawn at south alcove ---
  const [chx, chz] = arcPoint(rIn + 0.88, -0.02);
  const obsChair = createFoldingMetalChair(hm);
  obsChair.position.set(chx, 0, chz);
  obsChair.rotation.y = -Math.PI / 2 + 0.16; // Facing West one-way glass
  g.focalGroup.add(obsChair);

  const [rbx, rbz] = arcPoint(rIn + 0.2, -0.075);
  const railBoard = createRecordBoard(hm, 0.24, 0.32);
  railBoard.position.set(rbx, 0.945, rbz);
  railBoard.rotation.y = 0.38;
  g.propsGroup.add(railBoard);

  // Heavy dark cloth curtain drawn at the south end of the glass / curtained alcove
  const buildCurtainCluster = (
    radius: number,
    thetaStart: number,
    mat: THREE.Material,
    isGhost = false,
  ) => {
    const cg = new THREE.Group();
    for (let p = 0; p < 8; p++) {
      const th = thetaStart + p * 0.014;
      const [px, pz] = arcPoint(radius + (p % 2 === 0 ? 0.03 : -0.03), th);
      const pleat = tagMesh(
        new THREE.Mesh(createChamferedBoxGeometry(0.085, H - 0.12, 0.16, 0.018), mat),
        isGhost ? { isReflection: true, isOverlay: true } : {},
      );
      pleat.position.set(px, 0.04, pz);
      pleat.rotation.y = -th;
      if (!isGhost) {
        pleat.castShadow = true;
      }
      cg.add(pleat);
    }
    return cg;
  };
  const realCurtain = new THREE.Group();
  realCurtain.add(buildCurtainCluster(rIn + 0.18, 0.155, hm.curtainHeavyDark, false));
  realCurtain.userData.isDynamic = true;
  g.focalGroup.add(realCurtain);

  // Wall vent grille + conduit drop on the east curved wall
  const corridorVent = createWallVentGrille(hm, 0.5, 0.3);
  const [ventX, ventZ] = arcPoint(rOut - 0.03, 0.05);
  corridorVent.position.set(ventX, 1.7, ventZ);
  corridorVent.rotation.y = -Math.PI / 2;
  g.surroundGroup.add(corridorVent);

  const dropConduit = createCableConduitRun(hm, 1.5, 'y', 0.015, false);
  const [dcX, dcZ] = arcPoint(rOut - 0.04, -0.12);
  dropConduit.position.set(dcX, 1.7, dcZ);
  g.surroundGroup.add(dropConduit);

  // Waste bin along the east wall near the southern alcove
  const bin = new THREE.Group();
  const binBody = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.42, 10), hm.steelDarkRack),
  );
  binBody.position.y = 0.21;
  const binRim = tagMesh(
    new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.012, 6, 10), hm.steelOxidized),
  );
  binRim.rotation.x = Math.PI / 2;
  binRim.position.y = 0.42;
  bin.add(binBody, binRim);
  const [binX, binZ] = arcPoint(rOut - 0.35, 0.18);
  bin.position.set(binX, 0, binZ);
  g.propsGroup.add(bin);

  // Damp coat draped over the observation chair back
  const chairCoat = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(0.3, 0.5, 0.1, 0.015), hm.curtainDampCloth),
  );
  const [ccX, ccZ] = arcPoint(rIn + 0.88, -0.02);
  chairCoat.position.set(ccX, 0.72, ccZ);
  chairCoat.rotation.y = -Math.PI / 2 + 0.16;
  g.propsGroup.add(chairCoat);

  // --- ONE-WAY GLASS PALE-GREY MIRROR REFLECTION DUPLICATE (placed just behind glass as subtle ghost reflection!) ---
  const ghostGroup = new THREE.Group();
  // Mirrored observation chair reflection
  const [gchx, gchz] = arcPoint(rIn - 0.88, -0.02);
  const ghostChair = createFoldingMetalChair(hm);
  ghostChair.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.material = hm.mirrorGhostMat;
      o.castShadow = false;
      o.userData.breakdown = {
        originalMaterial: hm.mirrorGhostMat,
        isReflection: true,
        isOverlay: true,
      };
    }
  });
  ghostChair.position.set(gchx, 0, gchz);
  ghostChair.rotation.y = Math.PI / 2 - 0.16;
  ghostGroup.add(ghostChair);

  // Mirrored rail record board reflection
  const [grbx, grbz] = arcPoint(rIn - 0.2, -0.075);
  const ghostBoard = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.32), hm.mirrorGhostMat), {
    isReflection: true,
    isOverlay: true,
  });
  ghostBoard.position.set(grbx, 0.945, grbz);
  ghostBoard.rotation.y = -0.38;
  ghostGroup.add(ghostBoard);

  // Mirrored heavy curtain reflection + faint mirrored wall-slot light columns
  ghostGroup.add(buildCurtainCluster(rIn - 0.18, 0.155, hm.mirrorGhostMat, true));
  for (const th of slotAngles) {
    const [gsx, gsz] = arcPoint(rIn - W + 0.05, th);
    const gSlot = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.11), hm.mirrorGhostMat), {
      isReflection: true,
      isOverlay: true,
    });
    gSlot.position.set(gsx, 1.59, gsz);
    gSlot.rotation.y = -th;
    ghostGroup.add(gSlot);
  }
  g.propsGroup.add(ghostGroup);

  // --- NORTH END: Half-open steel door leading back to core chamber antechamber ---
  const [nx, nz] = arcPoint(rMid, -halfArc);
  const northEndWall = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(W + 0.1, H), hm.concreteDark));
  northEndWall.position.set(nx, H * 0.5, nz);
  northEndWall.rotation.y = halfArc;
  g.surroundGroup.add(northEndWall);

  const northDoor = createSteelDoorAssembly(hm, { width: 0.96, height: 2.16, openAngle: 0.58 });
  northDoor.position.set(nx + 0.22, 0, nz + 0.04);
  northDoor.rotation.y = halfArc;
  g.surroundGroup.add(northDoor);

  // --- SOUTH END: Curtained alcove end wall ---
  const [sEndX, sEndZ] = arcPoint(rMid, halfArc);
  const southEndWall = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(W + 0.1, H), hm.concreteDark));
  southEndWall.position.set(sEndX, H * 0.5, sEndZ);
  southEndWall.rotation.y = Math.PI - halfArc;
  g.surroundGroup.add(southEndWall);

  // Scuff marks along the observation rail on the polished stone floor
  for (const th of [-0.12, -0.02, 0.08]) {
    const [scx, scz] = arcPoint(rIn + 0.65, th);
    addSurfaceDecal(g.groundGroup, hm.decalScuff, 0.72, 1.1, [scx, 0.006, scz], [-Math.PI / 2, 0, -th]);
  }

  // Faint damp reflection pooling near the north end door
  const [npX, npZ] = arcPoint(rMid, -halfArc + 0.12);
  addSurfaceDecal(g.groundGroup, hm.decalWaterPuddle, 0.7, 0.9, [npX, 0.005, npZ], [-Math.PI / 2, 0, 0.2]);

  // Scale reference grid for Z43
  const grid = new THREE.GridHelper(10, 20, 0x6b7c74, 0x39443f);
  grid.position.y = 0.008;
  g.scaleGridGroup.add(grid);

  const corridorDust: MoteFieldHandle = createRoomDustField(
    [0, 1.45, -0.2],
    [2.4, 2.2, 6.4],
    0xafb8b0,
    90,
    433,
    g.propsGroup,
  );

  // --- LIGHTING: Dim wall-slot lamps along east curve + weak cool glass reflection fill (void behind glass stays black) ---
  const slotLightA = new THREE.PointLight(0xd4ccb8, 7.6, 7.2, 1.75);
  const [laX, laZ] = arcPoint(rOut - 0.42, -0.105);
  slotLightA.position.set(laX, 1.66, laZ);
  slotLightA.userData.baseIntensity = slotLightA.intensity;
  setShadowCasting(slotLightA, isSoftwareGl);

  const slotLightB = new THREE.PointLight(0xd0c8b2, 7.2, 7.2, 1.75);
  const [lbX, lbZ] = arcPoint(rOut - 0.42, 0.105);
  slotLightB.position.set(lbX, 1.66, lbZ);
  slotLightB.userData.baseIntensity = slotLightB.intensity;

  const glassCoolFill = new THREE.PointLight(0x94a4a6, 2.4, 6.2, 1.85);
  glassCoolFill.position.set(-0.35, 1.95, 0.25);
  glassCoolFill.userData.baseIntensity = glassCoolFill.intensity;

  const hemiDim = new THREE.HemisphereLight(0x3a4341, 0x151918, 0.24);
  hemiDim.userData.baseIntensity = hemiDim.intensity;
  g.lightsGroup.add(slotLightA, slotLightB, glassCoolFill, hemiDim);

  const update = (_dt: number, elapsed: number) => {
    corridorDust.update(elapsed);
    // Heavy curtain sways slowly in the still corridor air
    realCurtain.rotation.y = 0.012 * Math.sin(elapsed * 0.5);
    // Dim wall-slot lamp with an occasional brief voltage dip
    const slotBlip = Math.sin(elapsed * 10.6) > 0.95 ? -0.18 : 0;
    const slotLevel = Math.max(0.7, 0.93 + 0.07 * Math.sin(elapsed * 2.2) + slotBlip);
    slotLightA.intensity = (slotLightA.userData.baseIntensity as number) * slotLevel;
    slotLampMat.emissiveIntensity = 1.05 + slotLevel * 0.45;
  };

  return finalizeHorrorBundle(g, mats, update, {
    nightBgHex: 0x090b0b,
    nightFogHex: 0x111514,
    nightFogDensity: 0.058,
    bloomStrength: 0.11,
    bloomThreshold: 0.91,
  });
}
