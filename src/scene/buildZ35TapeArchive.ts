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
  const lampGroup = new THREE.Group();
  const cord = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.92, 5), hm.concreteDark));
  cord.position.y = H - 0.46;
  const shade = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 10), hm.steelDarkRack));
  shade.position.y = H - 0.96;
  const bulb = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.058, 1), hm.lamp2700K), {
    isEmissive: true,
  });
  bulb.position.y = H - 1.03;
  const beamCone = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 1.18, 1.78, 12, 1, true), hm.beamWarm), {
    isOverlay: true,
  });
  beamCone.position.y = H - 1.03 - 0.89;
  beamCone.renderOrder = 4;
  beamCone.userData.isDynamic = true;
  lampGroup.add(cord, shade, bulb, beamCone);
  lampGroup.position.set(-0.08, 0, 0);
  g.focalGroup.add(lampGroup);

  addSurfaceDecal(g.groundGroup, hm.decalScuff, 1.5, 0.9, [0.1, 0.005, 0.65], [-Math.PI / 2, 0, 0.15]);
  addSurfaceDecal(g.surroundGroup, hm.decalMoldPatch, 0.85, 0.65, [hw - 0.008, 0.62, -0.9], [0, -Math.PI / 2, 0]);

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
  };

  return finalizeHorrorBundle(g, mats, update, {
    nightBgHex: 0x0e0d0b,
    nightFogHex: 0x181713,
    nightFogDensity: 0.06,
    bloomStrength: 0.13,
    bloomThreshold: 0.9,
  });
}
