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
  const { group: t8Fixture } = createEnclosedTubeFixture(hm, {
    length: 1.25,
    lampMat: hm.lamp4200K,
    beamMat: hm.beamCold,
    beamHeight: 2.15,
    beamRadiusBottom: 1.15,
  });
  t8Fixture.position.set(-0.08, H, benchZ + 0.25);
  g.focalGroup.add(t8Fixture);

  // Surface grime/scuff/moisture decals
  addSurfaceDecal(g.groundGroup, hm.decalScuff, 1.1, 0.95, [-0.2, 0.005, -0.18], [-Math.PI / 2, 0, 0.2]);
  addSurfaceDecal(g.groundGroup, hm.decalScuff, 0.85, 0.7, [0.58, 0.005, 0.88], [-Math.PI / 2, 0, -0.3]);
  addSurfaceDecal(g.surroundGroup, hm.decalRustStreak, 0.45, 0.95, [hw - 0.008, 0.95, -0.2], [0, -Math.PI / 2, 0]);
  addSurfaceDecal(g.surroundGroup, hm.decalMoldPatch, 0.72, 0.56, [-hw + 0.008, 0.38, 0.72], [0, Math.PI / 2, 0]);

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
