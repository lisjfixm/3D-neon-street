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

  addSurfaceDecal(g.groundGroup, hm.decalScuff, 1.4, 1.0, [-0.25, 0.005, -0.4], [-Math.PI / 2, 0, 0.08]);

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
  };

  return finalizeHorrorBundle(g, mats, update, {
    nightBgHex: 0x0c0f10,
    nightFogHex: 0x14181a,
    nightFogDensity: 0.064,
    bloomStrength: 0.13,
    bloomThreshold: 0.9,
  });
}
