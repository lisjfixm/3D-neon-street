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
  for (let i = 0; i < slotAngles.length; i++) {
    const th = slotAngles[i];
    const [sx, sz] = arcPoint(rOut - 0.02, th);
    const slotFrame = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(0.06, 0.42, 0.16, 0.01), hm.steelDarkRack),
    );
    slotFrame.position.set(sx, 1.38, sz);
    slotFrame.rotation.y = -th;
    const slotLamp = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.32, 0.09), hm.lampWallSlot), {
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
    const cGlow = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.028, 10), hm.lampWallSlot), {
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
  g.focalGroup.add(buildCurtainCluster(rIn + 0.18, 0.155, hm.curtainHeavyDark, false));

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
  };

  return finalizeHorrorBundle(g, mats, update, {
    nightBgHex: 0x090b0b,
    nightFogHex: 0x111514,
    nightFogDensity: 0.058,
    bloomStrength: 0.11,
    bloomThreshold: 0.91,
  });
}
