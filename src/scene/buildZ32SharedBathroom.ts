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

  const { group: tubeFlicker, tubeMesh: flickerTubeMesh } = createEnclosedTubeFixture(hm, {
    length: 1.32,
    lampMat: hm.lamp4000KFlicker,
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

  // Damp standing water puddles & wall mold patches
  addSurfaceDecal(g.groundGroup, hm.decalWaterPuddle, 1.4, 1.65, [-0.42, 0.005, -0.52], [-Math.PI / 2, 0, 0.12]);
  addSurfaceDecal(g.groundGroup, hm.decalWaterPuddle, 1.1, 1.25, [0.35, 0.005, -0.35], [-Math.PI / 2, 0, -0.4]);
  addSurfaceDecal(g.groundGroup, hm.decalWaterPuddle, 0.95, 1.05, [-0.25, 0.005, -2.05], [-Math.PI / 2, 0, 0.3]);
  addSurfaceDecal(g.surroundGroup, hm.decalMoldPatch, 0.9, 0.72, [0.15, 0.48, -hd + 0.008], [0, 0, 0]);
  addSurfaceDecal(g.surroundGroup, hm.decalMoldPatch, 0.85, 0.68, [-hw + 0.008, 2.24, -1.2], [0, Math.PI / 2, 0]);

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
    hm.lamp4000KFlicker.emissiveIntensity = 0.25 + dropout * 1.45;
    flickerLight.intensity = (flickerLight.userData.baseIntensity as number) * (0.15 + dropout * 0.85);

    // Falling water droplets from the 3 taps
    for (const d of drips) {
      const cycle = (elapsed * d.speed + d.phase) % 1.0;
      d.mesh.position.y = d.startY - cycle * cycle * 0.18;
      d.mesh.scale.setScalar(cycle > 0.92 ? 0.01 : 1.0);
    }
  };

  return finalizeHorrorBundle(g, mats, update, {
    nightBgHex: 0x0d1110,
    nightFogHex: 0x161c1a,
    nightFogDensity: 0.068,
    bloomStrength: 0.12,
    bloomThreshold: 0.9,
  });
}
