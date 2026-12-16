import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { NeonSignStyle, TaggedMeshData, VendingMachineVariant } from './types';

/**
 * 為 V2 高模網格寫入 `userData.breakdown` 標記（qualityTier 固定為 'high'）。
 * 高模預設隱藏，待高模階段啟用時才顯示。
 */
function tagHigh(
  mesh: THREE.Mesh,
  options: { isEmissive?: boolean; isOverlay?: boolean } = {},
): THREE.Mesh {
  mesh.userData.breakdown = {
    originalMaterial: mesh.material,
    isEmissive: options.isEmissive ?? false,
    isReflection: false,
    isSky: false,
    isOverlay: options.isOverlay ?? false,
    qualityTier: 'high',
  } satisfies TaggedMeshData;
  mesh.visible = false; // Hidden by default until Version 2 is activated
  return mesh;
}

/**
 * Smooth multi-segment chamfered box for Version 2 sculpted architectural & prop modeling.
 * Pivoted at bottom-center (y = 0..height).
 */
export function createSmoothBevelBox(
  width: number,
  height: number,
  depth: number,
  bevel = 0.06,
  bevelSegments = 5,
): THREE.BufferGeometry {
  const b = Math.min(bevel, width * 0.22, depth * 0.22, height * 0.22);
  const hw = Math.max(0.01, width * 0.5 - b);
  const hd = Math.max(0.01, depth * 0.5 - b);

  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hd);
  shape.lineTo(hw, -hd);
  shape.lineTo(hw, hd);
  shape.lineTo(-hw, hd);
  shape.closePath();

  const extrudeDepth = Math.max(0.02, height - b * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments,
    curveSegments: 12,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, b, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Attaches sculpted Version 2 neo-noir fastback coupe geometry directly onto the shared
 * animated CarRig pivots (`bodyGroup` + 4 `wheelPivots`). Local +Z = forward, grounded at y = 0.
 */
export function attachHighPolyCar(
  bodyGroup: THREE.Group,
  wheelPivots: THREE.Object3D[],
  mats: SceneMaterialLibrary,
  bodyKey: 'carBodyNavy' | 'carBodySlate' | 'carBodyPlum' | 'carBodyYellow',
  len: number,
  wid: number,
  wheelRadius: number,
): void {
  const bodyMat = mats[bodyKey];
  const halfLen = len * 0.5;
  const halfWid = wid * 0.5;

  // 1. Sculpted aerodynamic side-profile lower body extruded along X with smooth multi-segment bevel
  const bodyProfile = new THREE.Shape();
  bodyProfile.moveTo(-halfLen + 0.08, 0.28);
  bodyProfile.lineTo(halfLen - 0.14, 0.28);
  bodyProfile.quadraticCurveTo(halfLen + 0.02, 0.32, halfLen - 0.02, 0.56);
  bodyProfile.quadraticCurveTo(halfLen - 0.08, 0.82, halfLen - 0.45, 0.88);
  // Gently rising sleek hood to cowl
  bodyProfile.lineTo(0.75, 0.94);
  // Beltline across doors & sculpted rear haunch
  bodyProfile.lineTo(-halfLen + 0.42, 0.98);
  bodyProfile.quadraticCurveTo(-halfLen + 0.04, 0.94, -halfLen + 0.02, 0.68);
  bodyProfile.lineTo(-halfLen + 0.08, 0.28);

  const chassisGeo = new THREE.ExtrudeGeometry(bodyProfile, {
    depth: wid - 0.16,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.075,
    bevelSegments: 5,
    curveSegments: 18,
  });
  // ExtrudeGeometry extrudes along +Z; rotate -90° around Y so profile X maps to car +Z (forward)
  chassisGeo.translate(0, 0, -(wid - 0.16) * 0.5);
  chassisGeo.rotateY(-Math.PI / 2);
  chassisGeo.computeVertexNormals();
  const chassis = tagHigh(new THREE.Mesh(chassisGeo, bodyMat));
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // 2. Sculpted fastback cabin greenhouse roof extruded along X
  const cabinProfile = new THREE.Shape();
  cabinProfile.moveTo(-1.42, 0.92);
  cabinProfile.lineTo(0.86, 0.9);
  // Swept windshield A-pillar
  cabinProfile.quadraticCurveTo(0.54, 1.32, 0.18, 1.44);
  // Sleek curved roofline
  cabinProfile.quadraticCurveTo(-0.35, 1.5, -0.82, 1.42);
  // Fastback C-pillar down to rear deck
  cabinProfile.quadraticCurveTo(-1.18, 1.24, -1.42, 0.92);

  const cabinGeo = new THREE.ExtrudeGeometry(cabinProfile, {
    depth: wid * 0.72,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.06,
    bevelSegments: 5,
    curveSegments: 18,
  });
  cabinGeo.translate(0, 0, -(wid * 0.72) * 0.5);
  cabinGeo.rotateY(-Math.PI / 2);
  cabinGeo.computeVertexNormals();
  const cabin = tagHigh(new THREE.Mesh(cabinGeo, bodyMat));
  cabin.castShadow = true;
  bodyGroup.add(cabin);

  // 3. Tinted wraparound curved glass canopy inset slightly proud of cabin flanks
  const glassProfile = new THREE.Shape();
  glassProfile.moveTo(-1.26, 0.96);
  glassProfile.lineTo(0.76, 0.95);
  glassProfile.quadraticCurveTo(0.48, 1.28, 0.14, 1.37);
  glassProfile.quadraticCurveTo(-0.34, 1.41, -0.78, 1.35);
  glassProfile.quadraticCurveTo(-1.08, 1.2, -1.26, 0.96);

  const glassGeo = new THREE.ExtrudeGeometry(glassProfile, {
    depth: wid * 0.78,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 4,
    curveSegments: 16,
  });
  glassGeo.translate(0, 0, -(wid * 0.78) * 0.5);
  glassGeo.rotateY(-Math.PI / 2);
  glassGeo.computeVertexNormals();
  const glass = tagHigh(new THREE.Mesh(glassGeo, mats.carGlass));
  bodyGroup.add(glass);

  // 4. Sculpted flared wheel-arch fender brows & recessed wheel wells
  const archGeo = new THREE.TorusGeometry(wheelRadius + 0.075, 0.055, 16, 28, Math.PI);
  archGeo.rotateY(Math.PI / 2);
  const wheelZPositions = [len * 0.31, -len * 0.31];
  for (const wz of wheelZPositions) {
    for (const sx of [-1, 1]) {
      const brow = tagHigh(new THREE.Mesh(archGeo.clone(), mats.metalPole));
      brow.position.set(sx * (halfWid - 0.02), wheelRadius + 0.01, wz);
      bodyGroup.add(brow);
    }
  }
  archGeo.dispose();

  // 5. Front aerodynamic splitter, recessed grille & sculpted side rocker skirts
  const frontSplitter = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(wid + 0.04, 0.11, 0.28, 0.025, 4), mats.metalPole),
  );
  frontSplitter.position.set(0, 0.22, halfLen - 0.06);
  bodyGroup.add(frontSplitter);

  const frontGrille = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(wid * 0.62, 0.2, 0.12, 0.02, 4), mats.tireDark),
  );
  frontGrille.position.set(0, 0.38, halfLen - 0.01);
  bodyGroup.add(frontGrille);

  const rearDiffuser = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(wid + 0.02, 0.18, 0.22, 0.025, 4), mats.metalPole),
  );
  rearDiffuser.position.set(0, 0.24, -halfLen + 0.06);
  bodyGroup.add(rearDiffuser);

  // Twin metallic rear exhaust pipes
  const exhaustGeo = new THREE.CylinderGeometry(0.052, 0.058, 0.22, 24);
  exhaustGeo.rotateX(Math.PI / 2);
  for (const ex of [-0.52, 0.52]) {
    const pipe = tagHigh(new THREE.Mesh(exhaustGeo.clone(), mats.ductMetal));
    pipe.position.set(ex, 0.31, -halfLen - 0.03);
    bodyGroup.add(pipe);
  }
  exhaustGeo.dispose();

  // Aerodynamic side mirrors (stalk + tapered pod)
  for (const sx of [-1, 1]) {
    const mirrorPod = tagHigh(
      new THREE.Mesh(createSmoothBevelBox(0.18, 0.1, 0.14, 0.03, 4), bodyMat),
    );
    mirrorPod.position.set(sx * (halfWid * 0.88 + 0.08), 0.96, 0.42);
    bodyGroup.add(mirrorPod);
  }

  // Sculpted rear aerodynamic wing spoiler on twin struts
  const wing = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(wid * 0.88, 0.055, 0.22, 0.018, 4), mats.metalPole),
  );
  wing.position.set(0, 1.07, -halfLen + 0.2);
  wing.rotation.x = 0.08;
  bodyGroup.add(wing);
  for (const px of [-0.56, 0.56]) {
    const pylon = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.15, 0.14), mats.metalPole));
    pylon.position.set(px, 1.0, -halfLen + 0.2);
    bodyGroup.add(pylon);
  }

  // Shark-fin roof antenna
  const fin = tagHigh(new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 8), mats.metalPole));
  fin.scale.set(0.55, 1, 1.8);
  fin.position.set(0, 1.5, -0.78);
  bodyGroup.add(fin);

  // 6. Dual sleek LED projector headlights + glowing front DRL strips + full-width neon taillight blade + illuminated plate
  for (const hx of [-0.62, 0.62]) {
    const lens = tagHigh(
      new THREE.Mesh(createSmoothBevelBox(0.38, 0.11, 0.1, 0.025, 4), mats.headlightWarm),
      { isEmissive: true },
    );
    lens.position.set(hx, 0.58, halfLen - 0.02);
    bodyGroup.add(lens);

    // Sleek cyan/white LED DRL eyebrow strip above each projector headlamp
    const drl = tagHigh(
      new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.026, 0.06), mats.warmWhiteGlow),
      { isEmissive: true },
    );
    drl.position.set(hx, 0.655, halfLen - 0.015);
    bodyGroup.add(drl);

    // Volumetric forward headlight beam cone sweeping across the wet street!
    const beamGeo = new THREE.CylinderGeometry(0.11, 0.88, 3.6, 28, 1, true);
    beamGeo.rotateX(Math.PI / 2);
    const beam = tagHigh(new THREE.Mesh(beamGeo, mats.lightConeWarm), { isOverlay: true });
    beam.position.set(hx * 0.94, 0.44, halfLen + 1.82);
    beam.rotation.x = 0.09;
    beam.renderOrder = 4;
    bodyGroup.add(beam);
  }

  // Sculpted hood power-bulge crease + side door handles
  const hoodCrease = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(wid * 0.44, 0.045, len * 0.28, 0.015, 4), bodyMat),
  );
  hoodCrease.position.set(0, 0.89, halfLen * 0.44);
  bodyGroup.add(hoodCrease);

  for (const sx of [-1, 1]) {
    const handle = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.18), mats.ductMetal));
    handle.position.set(sx * (halfWid + 0.01), 0.84, -0.14);
    bodyGroup.add(handle);
  }

  const tailBlade = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(wid * 0.88, 0.095, 0.08, 0.02, 4), mats.taillightRed),
    { isEmissive: true },
  );
  tailBlade.position.set(0, 0.68, -halfLen - 0.02);
  bodyGroup.add(tailBlade);

  const rearPlate = tagHigh(
    new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.03), mats.warmWhiteGlow),
    { isEmissive: true },
  );
  rearPlate.position.set(0, 0.47, -halfLen - 0.01);
  bodyGroup.add(rearPlate);

  // v2.1 Sculpted cockpit interior (glowing dashboard cluster, steering wheel & twin bucket seats)
  const dashGlow = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(wid * 0.58, 0.08, 0.16, 0.015, 4), mats.windowCyan),
    { isEmissive: true },
  );
  dashGlow.position.set(0, 1.0, 0.44);
  bodyGroup.add(dashGlow);

  const steerWheel = tagHigh(
    new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 12, 24), mats.tireDark),
  );
  steerWheel.position.set(-0.28, 1.06, 0.34);
  steerWheel.rotation.x = 0.42;
  bodyGroup.add(steerWheel);

  for (const sx of [-0.28, 0.28]) {
    const seatBack = tagHigh(
      new THREE.Mesh(createSmoothBevelBox(0.32, 0.34, 0.1, 0.025, 4), mats.tireDark),
    );
    seatBack.position.set(sx, 0.96, -0.22);
    seatBack.rotation.x = -0.18;
    bodyGroup.add(seatBack);
  }

  // v2.1 Sculpted side fender vents, metallic rocker blades & subtle underbody accent strip
  for (const sx of [-1, 1]) {
    const rockerBlade = tagHigh(
      new THREE.Mesh(createSmoothBevelBox(0.08, 0.065, len * 0.48, 0.015, 4), mats.ductMetal),
    );
    rockerBlade.position.set(sx * (halfWid + 0.015), 0.25, 0);
    bodyGroup.add(rockerBlade);

    for (let v = 0; v < 3; v++) {
      const vent = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.045), mats.tireDark));
      vent.position.set(sx * (halfWid - 0.01), 0.56, 0.55 - v * 0.085);
      vent.rotation.x = 0.28;
      bodyGroup.add(vent);
    }
  }

  const underGlow = tagHigh(
    new THREE.Mesh(new THREE.BoxGeometry(wid * 0.72, 0.024, len * 0.52), mats.neonCyan),
    { isEmissive: true },
  );
  underGlow.position.set(0, 0.21, 0);
  bodyGroup.add(underGlow);

  // Rear diffuser vertical aerodynamic strakes
  for (const fx of [-0.28, -0.1, 0.1, 0.28]) {
    const finStrake = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.14, 0.18), mats.tireDark));
    finStrake.position.set(fx, 0.29, -halfLen + 0.02);
    bodyGroup.add(finStrake);
  }

  // 7. Four sculpted 20-segment smooth tires with ventilated brake discs, red calipers & split alloy rims
  const tirePts = [
    new THREE.Vector2(wheelRadius * 0.62, -0.125),
    new THREE.Vector2(wheelRadius * 0.94, -0.125),
    new THREE.Vector2(wheelRadius, -0.095),
    new THREE.Vector2(wheelRadius, 0.095),
    new THREE.Vector2(wheelRadius * 0.94, 0.125),
    new THREE.Vector2(wheelRadius * 0.62, 0.125),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 40);
  tireGeo.rotateZ(Math.PI / 2);

  const rimGeo = new THREE.CylinderGeometry(wheelRadius * 0.64, wheelRadius * 0.64, 0.21, 32);
  rimGeo.rotateZ(Math.PI / 2);

  const rotorGeo = new THREE.CylinderGeometry(wheelRadius * 0.48, wheelRadius * 0.48, 0.14, 28);
  rotorGeo.rotateZ(Math.PI / 2);

  const caliperGeo = new THREE.BoxGeometry(0.19, wheelRadius * 0.34, wheelRadius * 0.22);

  const hubGeo = new THREE.CylinderGeometry(wheelRadius * 0.22, wheelRadius * 0.22, 0.26, 24);
  hubGeo.rotateZ(Math.PI / 2);

  const spokeGeo = new THREE.BoxGeometry(0.24, wheelRadius * 1.14, 0.048);

  for (const pivot of wheelPivots) {
    const tire = tagHigh(new THREE.Mesh(tireGeo.clone(), mats.tireDark));
    const rim = tagHigh(new THREE.Mesh(rimGeo.clone(), mats.ductMetal));
    const rotor = tagHigh(new THREE.Mesh(rotorGeo.clone(), mats.metalPole));
    const caliper = tagHigh(new THREE.Mesh(caliperGeo.clone(), mats.fireRed));
    caliper.position.set(0, 0.04, wheelRadius * 0.34);
    const hub = tagHigh(new THREE.Mesh(hubGeo.clone(), mats.concreteLight));
    pivot.add(tire, rim, rotor, caliper, hub);

    for (let s = 0; s < 5; s++) {
      const spoke = tagHigh(new THREE.Mesh(spokeGeo.clone(), mats.concreteLight));
      spoke.rotation.x = (s * Math.PI) / 5;
      pivot.add(spoke);
    }
  }
  tireGeo.dispose();
  rimGeo.dispose();
  rotorGeo.dispose();
  caliperGeo.dispose();
  hubGeo.dispose();
  spokeGeo.dispose();

  // v2.2 Aerodynamic rear spoiler wing, dual strut mounts, quad exhaust tips & diffuser fins
  const spoilerBlade = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(1.52, 0.05, 0.22, 0.014, 4), bodyMat),
  );
  spoilerBlade.position.set(0, 1.06, -1.96);
  spoilerBlade.rotation.x = -0.1;
  bodyGroup.add(spoilerBlade);
  for (const sx of [-0.52, 0.52]) {
    const strut = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.19, 0.14), mats.metalPole));
    strut.position.set(sx, 0.96, -1.94);
    const endplate = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.26), mats.metalPole));
    endplate.position.set(sx > 0 ? 0.77 : -0.77, 1.06, -1.96);
    bodyGroup.add(strut, endplate);
  }
  const quadExhaustGeo = new THREE.CylinderGeometry(0.044, 0.048, 0.16, 20);
  quadExhaustGeo.rotateX(Math.PI / 2);
  for (const ex of [-0.56, -0.44, 0.44, 0.56]) {
    const tip = tagHigh(new THREE.Mesh(quadExhaustGeo.clone(), mats.ductMetal));
    tip.position.set(ex, 0.27, -2.14);
    bodyGroup.add(tip);
  }
  quadExhaustGeo.dispose();
  for (const fx of [-0.24, 0, 0.24]) {
    const fin = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.12, 0.16), mats.metalPole));
    fin.position.set(fx, 0.26, -2.12);
    bodyGroup.add(fin);
  }

  // v2.5 Carbon GT rear spoiler wing, dual titanium exhaust tips & roof shark-fin antenna
  const spoilerWing = tagHigh(
    new THREE.Mesh(new THREE.BoxGeometry(wid * 0.88, 0.032, 0.24), mats.ductMetal),
  );
  spoilerWing.position.set(0, 1.18, -halfLen + 0.26);
  spoilerWing.rotation.x = 0.08;
  bodyGroup.add(spoilerWing);
  for (const sx of [-wid * 0.28, wid * 0.28]) {
    const pylon = tagHigh(
      new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.24, 0.14), mats.metalPole),
    );
    pylon.position.set(sx, 1.05, -halfLen + 0.28);
    bodyGroup.add(pylon);
    const tip = tagHigh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.16, 20), mats.metalPole),
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.set(sx * 0.92, 0.34, -halfLen - 0.02);
    bodyGroup.add(tip);
    const tipGlow = tagHigh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 20), mats.neonCyan),
      { isEmissive: true },
    );
    tipGlow.rotation.x = Math.PI / 2;
    tipGlow.position.set(sx * 0.92, 0.34, -halfLen - 0.09);
    bodyGroup.add(tipGlow);
  }
  const sharkFin = tagHigh(
    new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 8), mats.ductMetal),
  );
  sharkFin.position.set(0, 1.52, -0.58);
  sharkFin.rotation.x = -0.35;
  bodyGroup.add(sharkFin);

  // v2.4 Aerodynamic side skirts, underglow neon accent, front intercooler grille & rear reverse LEDs
  for (const sx of [-halfWid + 0.03, halfWid - 0.03]) {
    const skirtV24 = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, len * 0.54), mats.metalPole));
    skirtV24.position.set(sx, 0.27, 0);
    bodyGroup.add(skirtV24);
    const underglowV24 = tagHigh(
      new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, len * 0.48), mats.neonCyan),
      { isEmissive: true },
    );
    underglowV24.position.set(sx * 0.94, 0.21, 0);
    bodyGroup.add(underglowV24);
  }
  const intercoolerV24 = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(wid * 0.56, 0.14, 0.05), mats.ductMetal));
  intercoolerV24.position.set(0, 0.36, halfLen - 0.04);
  bodyGroup.add(intercoolerV24);
  for (const rx of [-0.34, 0.34]) {
    const revLedV24 = tagHigh(
      new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.03), mats.warmWhiteGlow),
      { isEmissive: true },
    );
    revLedV24.position.set(rx, 0.44, -halfLen + 0.01);
    bodyGroup.add(revLedV24);
  }

  // v2.3 Roof cyber lightbar, dual windshield wiper blades, glowing license plates & brake calipers
  const roofBarMount = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(0.56, 0.045, 0.16, 0.012, 4), mats.metalPole),
  );
  roofBarMount.position.set(0, 1.43, -0.18);
  const roofBarGlow = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(0.44, 0.075, 0.11, 0.015, 4), mats.neonCyan),
    { isEmissive: true },
  );
  roofBarGlow.position.set(0, 1.48, -0.18);
  bodyGroup.add(roofBarMount, roofBarGlow);

  for (const wx of [-0.28, 0.24]) {
    const wiper = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.018, 0.022), mats.tireDark));
    wiper.position.set(wx, 0.99, 0.84);
    wiper.rotation.z = 0.16;
    bodyGroup.add(wiper);
  }
  for (const pz of [halfLen + 0.01, -halfLen - 0.01]) {
    const plate = tagHigh(
      new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.02), mats.warmWhiteGlow),
      { isEmissive: true },
    );
    plate.position.set(0, 0.36, pz);
    bodyGroup.add(plate);
  }
  for (const wz of wheelZPositions) {
    for (const sx of [-1, 1]) {
      const caliper = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.09), mats.fireRed));
      caliper.position.set(sx * (halfWid - 0.1), wheelRadius + 0.02, wz + 0.08);
      bodyGroup.add(caliper);
    }
  }
}

/** 高模行人要掛載到的既有低模骨架樞紐（與 PedestrianRig 對應）。 */
export interface HighPolyPedestrianTargets {
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  upperBody: THREE.Group;
  head: THREE.Object3D;
}

/**
 * Attaches a sculpted, rounded, stylized urban pedestrian model directly onto the shared
 * animated PedestrianRig pivots so walking stride, breathing & head glances animate identically.
 */
export function attachHighPolyPedestrian(
  rig: HighPolyPedestrianTargets,
  mats: SceneMaterialLibrary,
  darkVariant: boolean,
  h: number,
): void {
  const jacketMat = darkVariant ? mats.pedestrianDark : mats.pedestrianMid;
  const pantsMat = mats.pedestrianDark;
  const accentMat = darkVariant ? mats.carBodySlate : mats.awningTeal;

  const legH = h * 0.42;
  const torsoH = h * 0.36;
  const armH = torsoH * 0.84;

  // 1. Sculpted tapered legs + rounded sneakers on hip pivots
  const thighGeo = new THREE.CapsuleGeometry(0.058, Math.max(0.05, legH - 0.18), 12, 24);
  const shoeGeo = createSmoothBevelBox(0.11, 0.085, 0.19, 0.03, 4);

  for (const legPivot of [rig.legL, rig.legR]) {
    const legMesh = tagHigh(new THREE.Mesh(thighGeo.clone(), pantsMat));
    legMesh.position.set(0, -legH * 0.46, 0);
    legMesh.castShadow = true;
    const shoe = tagHigh(new THREE.Mesh(shoeGeo.clone(), mats.concreteLight));
    shoe.position.set(0, -legH, 0.032);
    legPivot.add(legMesh, shoe);
  }
  thighGeo.dispose();
  shoeGeo.dispose();

  // 2. Sculpted tailored jacket torso (LatheGeometry human shoulder-to-waist taper + collar + urban backpack)
  const torsoPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.145, 0.015),
    new THREE.Vector2(0.155, torsoH * 0.22),
    new THREE.Vector2(0.148, torsoH * 0.56),
    new THREE.Vector2(0.172, torsoH * 0.86),
    new THREE.Vector2(0.125, torsoH * 0.98),
    new THREE.Vector2(0.06, torsoH),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 32);
  torsoGeo.scale(1.06, 1.0, 0.68);
  const torso = tagHigh(new THREE.Mesh(torsoGeo, jacketMat));
  torso.castShadow = true;
  rig.upperBody.add(torso);

  // Upturned jacket collar, scarf lapel, waist belt & sleek urban tech daypack with reflective strip
  const collar = tagHigh(
    new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.03, 16, 28), accentMat),
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, torsoH - 0.01, 0);
  rig.upperBody.add(collar);

  // Waist belt + metallic buckle + front jacket placket
  const belt = tagHigh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.045, 28), mats.tireDark),
  );
  belt.scale.set(1.08, 1, 0.72);
  belt.position.set(0, torsoH * 0.14, 0);
  const buckle = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.05, 0.04), mats.ductMetal));
  buckle.position.set(0, torsoH * 0.14, 0.115);
  rig.upperBody.add(belt, buckle);

  const backpack = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(0.24, torsoH * 0.68, 0.12, 0.036, 5), accentMat),
  );
  backpack.position.set(0, torsoH * 0.16, -0.145);
  backpack.castShadow = true;
  const packStrip = tagHigh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.022, 0.02),
      darkVariant ? mats.neonCyan : mats.neonMagenta,
    ),
    { isEmissive: true },
  );
  packStrip.position.set(0, torsoH * 0.64, -0.21);
  rig.upperBody.add(backpack, packStrip);

  // 3. Smooth capsule arms with shoulder pads, cuffs & rounded hands (+ glowing smartphone in right hand)
  const armGeo = new THREE.CapsuleGeometry(0.045, Math.max(0.05, armH - 0.11), 12, 24);
  const cuffGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.045, 20);
  const handGeo = new THREE.SphereGeometry(0.042, 20, 16);
  const armPivots = [rig.armL, rig.armR];
  for (let ai = 0; ai < armPivots.length; ai++) {
    const armPivot = armPivots[ai];
    const sleeve = tagHigh(new THREE.Mesh(armGeo.clone(), jacketMat));
    sleeve.position.set(0, -armH * 0.44, 0);
    sleeve.castShadow = true;
    const cuff = tagHigh(new THREE.Mesh(cuffGeo.clone(), accentMat));
    cuff.position.set(0, -armH * 0.8, 0);
    const hand = tagHigh(new THREE.Mesh(handGeo.clone(), mats.ceramicCream));
    hand.position.set(0, -armH * 0.92, 0.01);
    armPivot.add(sleeve, cuff, hand);

    // Subtle glowing smartphone screen held by right hand on select pedestrians
    if (ai === 1 && !darkVariant) {
      const phone = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.085, 0.012), mats.windowCyan), {
        isEmissive: true,
      });
      phone.position.set(-0.01, -armH * 0.9, 0.055);
      phone.rotation.x = -0.45;
      armPivot.add(phone);
    }
  }
  armGeo.dispose();
  cuffGeo.dispose();
  handGeo.dispose();

  // 4. Sculpted neck, smooth spherical head, layered hair crown + headphones/beanie detail
  const headR = h * 0.095;
  const neck = tagHigh(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.054, 0.065, 24), mats.ceramicCream));
  neck.position.set(0, 0.01, 0);
  const headBall = tagHigh(new THREE.Mesh(new THREE.SphereGeometry(headR, 32, 24), mats.ceramicCream));
  headBall.position.set(0, headR + 0.02, 0);
  headBall.scale.set(0.92, 1.07, 0.96);
  headBall.castShadow = true;

  // Sculpted stylized hair volume wrapping crown & back of head + front fringe lock
  const hairCap = tagHigh(
    new THREE.Mesh(
      new THREE.SphereGeometry(headR * 1.08, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.64),
      mats.pedestrianDark,
    ),
  );
  hairCap.position.set(0, headR + 0.028, -0.014);
  hairCap.rotation.x = -0.22;

  const hairFringe = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(headR * 1.55, headR * 0.42, headR * 0.65, 0.02, 4), mats.pedestrianDark),
  );
  hairFringe.position.set(0, headR * 1.56, headR * 0.46);
  hairFringe.rotation.x = 0.25;

  // v2.1 Backpack shoulder straps connecting daypack cleanly to jacket shoulders
  for (const sx of [-0.085, 0.085]) {
    const strap = tagHigh(
      new THREE.Mesh(createSmoothBevelBox(0.036, torsoH * 0.62, 0.24, 0.01, 4), mats.tireDark),
    );
    strap.position.set(sx, torsoH * 0.34, -0.015);
    rig.upperBody.add(strap);
  }

  // Sleek over-ear headphones band + glowing accent earcups on darkVariant pedestrians
  if (darkVariant) {
    const band = tagHigh(
      new THREE.Mesh(new THREE.TorusGeometry(headR * 1.12, 0.014, 12, 28, Math.PI), mats.ductMetal),
    );
    band.position.set(0, headR + 0.03, 0);
    rig.head.add(band);
    for (const ex of [-1, 1]) {
      const cup = tagHigh(
        new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.026, 20), mats.metalPole),
      );
      cup.rotation.z = Math.PI / 2;
      cup.position.set(ex * (headR * 1.06), headR + 0.025, 0);
      const cupRing = tagHigh(
        new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 12, 20), mats.neonCyan),
        { isEmissive: true },
      );
      cupRing.rotation.y = Math.PI / 2;
      cupRing.position.set(ex * (headR * 1.18), headR + 0.025, 0);
      rig.head.add(cup, cupRing);
    }
  }

  rig.head.add(neck, headBall, hairCap, hairFringe);

  // v2.2 Crossbody messenger bag + glowing cyber wrist communicator band
  const messengerBag = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(0.11, 0.18, 0.22, 0.02, 4), mats.woodBrown),
  );
  messengerBag.position.set(-0.22, 0.06, -0.02);
  messengerBag.rotation.z = 0.08;
  const bagStrap = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.36, 0.03), mats.metalPole));
  bagStrap.position.set(-0.04, 0.2, 0.12);
  bagStrap.rotation.z = -0.58;
  rig.upperBody.add(messengerBag, bagStrap);

  const wristBand = tagHigh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.032, 20), mats.neonCyan),
    { isEmissive: true },
  );
  wristBand.position.set(0, -0.34, 0);
  rig.armL.add(wristBand);

  // v2.5 Tactical cyber collar scarf, left holo-wristwatch & articulated kneepads
  const cyberScarf = tagHigh(
    new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.036, 16, 32), mats.ductMetal),
  );
  cyberScarf.rotation.x = Math.PI / 2;
  cyberScarf.position.set(0, 0.56, 0.01);
  rig.upperBody.add(cyberScarf);
  const holoWatch = tagHigh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.045, 24), mats.neonCyan),
    { isEmissive: true },
  );
  holoWatch.position.set(0, -0.44, 0);
  rig.armL.add(holoWatch);
  for (const leg of [rig.legL, rig.legR]) {
    const kneepad = tagHigh(
      new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.05), mats.metalPole),
    );
    kneepad.position.set(0, -0.34, 0.07);
    leg.add(kneepad);
  }

  // v2.4 Cyber backpack with glowing status strip & sculpted sneaker soles
  const packV24 = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.13), mats.metalPole));
  packV24.position.set(0, 0.24, -0.15);
  rig.upperBody.add(packV24);
  const packLedV24 = tagHigh(
    new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.02), mats.neonTeal),
    { isEmissive: true },
  );
  packLedV24.position.set(0, 0.33, -0.22);
  rig.upperBody.add(packLedV24);
  for (const legPivot of [rig.legL, rig.legR]) {
    const soleV24 = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.22), mats.ceramicCream));
    soleV24.position.set(0, -0.74, 0.03);
    legPivot.add(soleV24);
  }

  // v2.3 Sculpted jacket collar, glowing smart-visor glasses & right-hand mobile terminal
  const hoodieCollar = tagHigh(
    new THREE.Mesh(new THREE.TorusGeometry(headR * 0.72, 0.036, 12, 24), mats.pedestrianDark),
  );
  hoodieCollar.rotation.x = Math.PI / 2;
  hoodieCollar.position.set(0, torsoH * 0.94, 0);
  rig.upperBody.add(hoodieCollar);

  const smartVisor = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(headR * 1.48, 0.055, 0.08, 0.014, 4), mats.neonCyan),
    { isEmissive: true },
  );
  smartVisor.position.set(0, 0.02, headR * 0.76);
  rig.head.add(smartVisor);

  const phone = tagHigh(
    new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.015), mats.windowCyan),
    { isEmissive: true },
  );
  phone.position.set(0, -0.38, 0.05);
  rig.armR.add(phone);
}

/**
 * Creates a ruffled botanical leaf-cluster geometry (organically displaced geodesic foliage spray)
 * so AAA trees and shrubs read as authentic layered botanical foliage instead of smooth toy spheres.
 */
function createOrganicLeafClusterGeo(seedOffset: number): THREE.BufferGeometry {
  // Indexed SphereGeometry ensures smooth shared-vertex normals (zero hard low-poly facets!)
  const geo = new THREE.SphereGeometry(1, 24, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Multi-frequency organic botanical frond undulation (soft flattened undersides, lifted crown lobes)
    const ruffle =
      1.0 +
      Math.sin(x * 3.8 + y * 2.8 + seedOffset) * 0.11 +
      Math.cos(z * 4.4 - y * 3.2 + seedOffset * 1.7) * 0.09 +
      Math.sin((x - z) * 5.6 + seedOffset * 0.6) * 0.045;
    const droop = y < -0.15 ? 0.84 : 1.0;
    pos.setXYZ(i, x * ruffle, y * ruffle * droop, z * ruffle);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Attaches an AAA sculpted botanical Version 2 tree with buttress roots, curved bark trunk,
 * 5 diverging boughs, 14 layered ruffled botanical foliage sprays across 3 tonal depths,
 * and a cast-iron architectural sidewalk tree grate.
 */
export function attachHighPolyTree(
  parent: THREE.Group,
  mats: SceneMaterialLibrary,
  scale = 1,
  variant = 0,
): void {
  const trunkH = 1.68 * scale;

  // 1. Flared organic root base (LatheGeometry) + 4 exposed buttress root ridges
  const rootPts = [
    new THREE.Vector2(0.34 * scale, 0),
    new THREE.Vector2(0.25 * scale, 0.22 * scale),
    new THREE.Vector2(0.18 * scale, 0.55 * scale),
    new THREE.Vector2(0.15 * scale, 0.9 * scale),
  ];
  const rootBase = tagHigh(new THREE.Mesh(new THREE.LatheGeometry(rootPts, 28), mats.woodBrown));
  rootBase.castShadow = true;
  rootBase.receiveShadow = true;
  parent.add(rootBase);

  // 2. Gracefully curved organic trunk via TubeGeometry
  const lean = variant % 2 === 0 ? 0.12 * scale : -0.1 * scale;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.5 * scale, 0),
    new THREE.Vector3(lean * 0.5, trunkH * 0.55, 0.06 * scale),
    new THREE.Vector3(lean, trunkH * 0.95, -0.04 * scale),
    new THREE.Vector3(lean * 0.6, trunkH + 0.25 * scale, 0),
  ]);
  const trunkTube = tagHigh(
    new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 24, 0.135 * scale, 20, false), mats.woodBrown),
  );
  trunkTube.castShadow = true;
  parent.add(trunkTube);

  // 3. Five diverging primary & secondary boughs reaching into the botanical crown
  const branchDirs: Array<[number, number, number, number]> = [
    [0.64, 0.56, 0.36, 0.065],
    [-0.6, 0.62, -0.32, 0.062],
    [0.14, 0.7, -0.58, 0.06],
    [-0.42, 0.52, 0.48, 0.052],
    [0.36, 0.88, -0.18, 0.048],
  ];
  for (const [bx, by, bz, br] of branchDirs) {
    const bCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(lean * 0.8, trunkH * 0.78, 0),
      new THREE.Vector3(bx * 0.55 * scale, trunkH + by * 0.45 * scale, bz * 0.55 * scale),
      new THREE.Vector3(bx * scale, trunkH + by * scale, bz * scale),
    ]);
    const bMesh = tagHigh(
      new THREE.Mesh(new THREE.TubeGeometry(bCurve, 14, br * scale, 14, false), mats.woodBrown),
    );
    bMesh.castShadow = true;
    parent.add(bMesh);
  }

  // 4. Sculpted 14-cluster ruffled organic botanical canopy (shadow core + mid sprays + outer moonlit fronds)
  const clusterGeoA = createOrganicLeafClusterGeo(variant * 1.9 + 0.5);
  const clusterGeoB = createOrganicLeafClusterGeo(variant * 2.7 + 3.1);
  const shadowMat = mats.shrubDark;
  const midMat = mats.shrubTeal;
  const tipMat = mats.plantLeafGreen;

  const clusters: Array<[number, number, number, number, number, number, number, THREE.Material]> = [
    // Deep shadow core + lower bough sprays
    [0, trunkH + 0.76 * scale, 0, 0.92, 0.64, 0.88, 0, shadowMat],
    [0.66 * scale, trunkH + 0.44 * scale, 0.38 * scale, 0.68, 0.48, 0.64, 1.1, shadowMat],
    [-0.64 * scale, trunkH + 0.5 * scale, -0.34 * scale, 0.66, 0.46, 0.62, 2.2, shadowMat],
    [0.16 * scale, trunkH + 0.52 * scale, -0.64 * scale, 0.64, 0.46, 0.6, 3.3, midMat],
    [-0.44 * scale, trunkH + 0.42 * scale, 0.56 * scale, 0.62, 0.44, 0.58, 4.4, shadowMat],
    // Mid-crown layered foliage shelves
    [0.48 * scale, trunkH + 0.88 * scale, -0.28 * scale, 0.62, 0.46, 0.58, 0.8, midMat],
    [-0.46 * scale, trunkH + 0.92 * scale, 0.24 * scale, 0.6, 0.44, 0.56, 2.5, midMat],
    [0.18 * scale, trunkH + 0.78 * scale, 0.62 * scale, 0.54, 0.4, 0.52, 4.1, midMat],
    [-0.18 * scale, trunkH + 0.84 * scale, -0.52 * scale, 0.54, 0.42, 0.52, 5.2, tipMat],
    // Upper sun/moonlit botanical leaf-crown tips
    [0.24 * scale, trunkH + 1.2 * scale, 0.16 * scale, 0.58, 0.44, 0.54, 1.4, tipMat],
    [-0.24 * scale, trunkH + 1.14 * scale, -0.2 * scale, 0.54, 0.42, 0.5, 2.9, tipMat],
    [0.54 * scale, trunkH + 0.98 * scale, 0.28 * scale, 0.46, 0.36, 0.44, 3.8, tipMat],
    [-0.52 * scale, trunkH + 0.96 * scale, -0.28 * scale, 0.46, 0.36, 0.44, 0.4, midMat],
    [0.02 * scale, trunkH + 1.38 * scale, -0.04 * scale, 0.44, 0.34, 0.42, 1.9, tipMat],
  ];
  for (let i = 0; i < clusters.length; i++) {
    const [lx, ly, lz, sx, sy, sz, rotY, mat] = clusters[i];
    const lobe = tagHigh(new THREE.Mesh((i % 2 === 0 ? clusterGeoA : clusterGeoB).clone(), mat));
    lobe.position.set(lx, ly, lz);
    lobe.scale.set(sx * scale, sy * scale, sz * scale);
    lobe.rotation.set((i % 3) * 0.14, rotY, ((i + 1) % 3) * 0.1);
    lobe.castShadow = true;
    lobe.receiveShadow = true;
    parent.add(lobe);
  }
  clusterGeoA.dispose();
  clusterGeoB.dispose();

  // 5. Architectural carved stone tree-pit border + cast-iron inner tree grate bars
  const pitFrame = tagHigh(
    new THREE.Mesh(
      createSmoothBevelBox(1.06 * scale, 0.09 * scale, 1.06 * scale, 0.025 * scale, 4),
      mats.stoneEmbankmentDark,
    ),
  );
  pitFrame.position.y = 0.0;
  pitFrame.receiveShadow = true;
  const innerGrate = tagHigh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.42 * scale, 0.42 * scale, 0.04 * scale, 24), mats.metalPole),
  );
  innerGrate.position.y = 0.08 * scale;
  parent.add(pitFrame, innerGrate);

  // v2.5 Trunk cyber-sensor bark strap with telemetry LED & cast-iron root grate ring
  const sensorStrap = tagHigh(
    new THREE.Mesh(new THREE.TorusGeometry(0.24 * scale, 0.025 * scale, 16, 32), mats.metalPole),
  );
  sensorStrap.rotation.x = Math.PI / 2;
  sensorStrap.position.set(0, 1.35 * scale, 0);
  const sensorLed = tagHigh(
    new THREE.Mesh(new THREE.BoxGeometry(0.05 * scale, 0.08 * scale, 0.04 * scale), mats.neonCyan),
    { isEmissive: true },
  );
  sensorLed.position.set(0, 1.35 * scale, 0.25 * scale);
  const rootGrate = tagHigh(
    new THREE.Mesh(new THREE.RingGeometry(0.45 * scale, 0.88 * scale, 32), mats.ductMetal),
  );
  rootGrate.rotation.x = -Math.PI / 2;
  rootGrate.position.set(0, 0.03 * scale, 0);
  parent.add(sensorStrap, sensorLed, rootGrate);

  // v2.4 Stone planter curb border & recessed uplight emitter ring
  const curbV24 = tagHigh(new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.14, 24), mats.stoneEmbankmentDark));
  curbV24.position.set(0, 0.07, 0);
  parent.add(curbV24);
  const uplightRingV24 = tagHigh(
    new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 12, 32), mats.warmWhiteGlow),
    { isEmissive: true },
  );
  uplightRingV24.rotation.x = Math.PI / 2;
  uplightRingV24.position.set(0, 0.15, 0);
  parent.add(uplightRingV24);

  // v2.3 Warm street string-light bulbs suspended around canopy perimeter
  const bulbGeo = new THREE.SphereGeometry(0.045 * scale, 12, 10);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bulb = tagHigh(new THREE.Mesh(bulbGeo.clone(), mats.warmWhiteGlow), { isEmissive: true });
    bulb.position.set(
      Math.cos(a) * 0.95 * scale,
      (2.45 + (i % 2) * 0.18) * scale,
      Math.sin(a) * 0.95 * scale,
    );
    parent.add(bulb);
  }
  bulbGeo.dispose();
}

/**
 * Attaches an AAA ruffled botanical Version 2 ornamental shrub with natural foliage clusters.
 */
export function attachHighPolyShrub(
  parent: THREE.Group,
  mats: SceneMaterialLibrary,
  scale = 1,
): void {
  const clusterGeo = createOrganicLeafClusterGeo(4.2);
  const mounds: Array<[number, number, number, number, number, number, number, THREE.Material]> = [
    [0, 0.34 * scale, 0, 0.56, 0.38, 0.52, 0.2, mats.shrubDark],
    [0.42 * scale, 0.26 * scale, 0.16 * scale, 0.42, 0.32, 0.38, 1.3, mats.plantLeafGreen],
    [-0.4 * scale, 0.26 * scale, -0.12 * scale, 0.4, 0.3, 0.38, 2.4, mats.shrubTeal],
    [0.14 * scale, 0.52 * scale, -0.08 * scale, 0.36, 0.28, 0.34, 3.5, mats.plantLeafGreen],
    [-0.2 * scale, 0.44 * scale, 0.24 * scale, 0.34, 0.26, 0.32, 4.6, mats.shrubTeal],
    [0.08 * scale, 0.22 * scale, -0.34 * scale, 0.34, 0.24, 0.3, 5.7, mats.shrubDark],
    [-0.14 * scale, 0.24 * scale, 0.34 * scale, 0.32, 0.24, 0.3, 0.9, mats.plantLeafGreen],
  ];
  for (const [mx, my, mz, sx, sy, sz, rotY, mat] of mounds) {
    const mound = tagHigh(new THREE.Mesh(clusterGeo.clone(), mat));
    mound.position.set(mx, my, mz);
    mound.scale.set(sx * scale, sy * scale, sz * scale);
    mound.rotation.y = rotY;
    mound.castShadow = true;
    mound.receiveShadow = true;
    parent.add(mound);
  }
  clusterGeo.dispose();
}

/**
 * Attaches a crafted Version 2 park bench with multi-slat curved timber seat/backrest
 * and cast-iron scrollwork side armrests.
 */
export function attachHighPolyBench(
  parent: THREE.Group,
  mats: SceneMaterialLibrary,
  length = 1.9,
): void {
  // 4 sculpted rounded seat slats with natural light gaps
  const seatSlatGeo = createSmoothBevelBox(length, 0.042, 0.105, 0.012, 4);
  for (let i = 0; i < 4; i++) {
    const sz = -0.16 + i * 0.115;
    const sy = 0.43 + (i === 3 ? -0.015 : i === 0 ? -0.01 : 0.005);
    const slat = tagHigh(new THREE.Mesh(seatSlatGeo.clone(), mats.benchWood));
    slat.position.set(0, sy, sz);
    slat.castShadow = true;
    slat.receiveShadow = true;
    parent.add(slat);
  }
  seatSlatGeo.dispose();

  // 3 ergonomic tilted backrest slats
  const backSlatGeo = createSmoothBevelBox(length, 0.095, 0.038, 0.012, 4);
  for (let i = 0; i < 3; i++) {
    const by = 0.56 + i * 0.12;
    const bz = -0.21 - i * 0.025;
    const slat = tagHigh(new THREE.Mesh(backSlatGeo.clone(), mats.woodBrown));
    slat.position.set(0, by, bz);
    slat.rotation.x = -0.18;
    slat.castShadow = true;
    parent.add(slat);
  }
  backSlatGeo.dispose();

  // Cast-iron curved side frames, armrests, footpads & center support brace
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, 0.22),
    new THREE.Vector3(0, 0.44, 0.21),
    new THREE.Vector3(0, 0.64, 0.16),
    new THREE.Vector3(0, 0.66, -0.04),
    new THREE.Vector3(0, 0.58, -0.22),
    new THREE.Vector3(0, 0.9, -0.28),
  ]);
  const armGeo = new THREE.TubeGeometry(armCurve, 28, 0.032, 16, false);
  const rearLegCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, -0.22),
    new THREE.Vector3(0, 0.44, -0.19),
    new THREE.Vector3(0, 0.44, 0.21),
  ]);
  const rearLegGeo = new THREE.TubeGeometry(rearLegCurve, 20, 0.03, 16, false);

  for (const lx of [-length * 0.4, length * 0.4]) {
    const frame = tagHigh(new THREE.Mesh(armGeo.clone(), mats.metalPole));
    frame.position.x = lx;
    frame.castShadow = true;
    const brace = tagHigh(new THREE.Mesh(rearLegGeo.clone(), mats.metalPole));
    brace.position.x = lx;
    parent.add(frame, brace);
  }
  armGeo.dispose();
  rearLegGeo.dispose();

  // Horizontal steel under-seat stretcher bar
  const stretcher = tagHigh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, length * 0.82, 16), mats.ductMetal),
  );
  stretcher.rotation.z = Math.PI / 2;
  stretcher.position.set(0, 0.34, 0);
  parent.add(stretcher);

  // v2.5 Side inductive wireless charging pad with glowing halo & armrest end-caps
  const chargePad = tagHigh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.095, 0.02, 32), mats.ductMetal),
  );
  chargePad.position.set(0.72, 0.46, 0.04);
  const chargeHalo = tagHigh(
    new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.012, 16, 32), mats.neonCyan),
    { isEmissive: true },
  );
  chargeHalo.rotation.x = Math.PI / 2;
  chargeHalo.position.set(0.72, 0.475, 0.04);
  parent.add(chargePad, chargeHalo);
  for (const ax of [-0.94, 0.94]) {
    const cap = tagHigh(
      new THREE.Mesh(new THREE.SphereGeometry(0.042, 20, 16), mats.metalPole),
    );
    cap.position.set(ax, 0.64, 0.26);
    parent.add(cap);
  }

  // v2.4 Backrest steel reinforcement brackets & corner bolted foot plates
  for (const bx of [-0.62, 0.62]) {
    const bracketV24 = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.05), mats.ductMetal));
    bracketV24.position.set(bx, 0.64, -0.24);
    bracketV24.rotation.x = -0.18;
    parent.add(bracketV24);
    const footPlateV24 = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.48), mats.metalPole));
    footPlateV24.position.set(bx, 0.015, 0);
    parent.add(footPlateV24);
  }

  // v2.3 Cast-iron curved side armrests & recessed under-seat cyan LED strip
  for (const sx of [-1, 1]) {
    const armrest = tagHigh(
      new THREE.Mesh(createSmoothBevelBox(0.055, 0.045, 0.44, 0.012, 4), mats.metalPole),
    );
    armrest.position.set(sx * (length * 0.48), 0.66, 0.02);
    const armPost = tagHigh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 12), mats.metalPole),
    );
    armPost.position.set(sx * (length * 0.48), 0.55, 0.19);
    parent.add(armrest, armPost);
  }
  const underLed = tagHigh(
    new THREE.Mesh(new THREE.BoxGeometry(length * 0.78, 0.02, 0.035), mats.neonCyan),
    { isEmissive: true },
  );
  underLed.position.set(0, 0.41, 0.16);
  parent.add(underLed);
}

/**
 * Attaches an ornate Version 2 sculpted urban streetlamp (LatheGeometry fluted pedestal,
 * 16-segment tapered column, curved TubeGeometry gooseneck arm + scrollwork bracket,
 * domed luminaire hood, and glowing glass diffuser lens).
 */
export function attachHighPolyLamppost(
  parent: THREE.Group,
  mats: SceneMaterialLibrary,
  style: 'streetZ' | 'neonX' | 'curvedZ',
  height = 5.4,
  neonMat?: THREE.MeshStandardMaterial,
): void {
  // 1. Fluted cast-iron molded pedestal base via LatheGeometry
  const basePts = [
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.24, 0.14),
    new THREE.Vector2(0.19, 0.22),
    new THREE.Vector2(0.17, 0.54),
    new THREE.Vector2(0.13, 0.66),
    new THREE.Vector2(0.15, 0.72),
    new THREE.Vector2(0.1, 0.8),
  ];
  const pedestal = tagHigh(new THREE.Mesh(new THREE.LatheGeometry(basePts, 32), mats.metalPole));
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  parent.add(pedestal);

  // v2.1 Cast-iron flange anchor bolts, inspection hatch & pole-mounted control box
  for (let bi = 0; bi < 4; bi++) {
    const ang = (bi * Math.PI) / 2 + Math.PI / 4;
    const bolt = tagHigh(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.06, 12), mats.ductMetal));
    bolt.position.set(Math.cos(ang) * 0.21, 0.14, Math.sin(ang) * 0.21);
    parent.add(bolt);
  }
  const ctrlBox = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(0.2, 0.3, 0.14, 0.02, 4), mats.wallDarkC),
  );
  ctrlBox.position.set(0, 1.38, -0.14);
  const ctrlLed = tagHigh(new THREE.Mesh(new THREE.SphereGeometry(0.018, 16, 12), mats.neonTeal), {
    isEmissive: true,
  });
  ctrlLed.position.set(0.05, 1.56, -0.215);
  parent.add(ctrlBox, ctrlLed);

  // 2. Smooth 16-segment tapered vertical column + decorative mid & top collar rings
  const shaftH = height - 0.85;
  const shaft = tagHigh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.098, shaftH, 32), mats.metalPole),
  );
  shaft.position.y = 0.75 + shaftH * 0.5;
  shaft.castShadow = true;
  parent.add(shaft);

  const neckRing = tagHigh(
    new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.026, 16, 32), mats.ductMetal),
  );
  neckRing.rotation.x = Math.PI / 2;
  neckRing.position.y = height - 0.36;
  parent.add(neckRing);

  // 3. Swept curved gooseneck / arched cantilever arm + decorative scroll strut
  const armReach = style === 'neonX' ? 0.82 : style === 'curvedZ' ? 1.48 : 1.24;
  const armTopY = height + 0.12;
  const lampY = style === 'neonX' ? height - 0.24 : style === 'curvedZ' ? 5.22 : 5.4;

  const toVec = (reach: number, y: number) =>
    style === 'neonX' ? new THREE.Vector3(reach, y, 0) : new THREE.Vector3(0, y, reach);

  const armCurve = new THREE.CatmullRomCurve3([
    toVec(0, height - 0.38),
    toVec(armReach * 0.28, armTopY),
    toVec(armReach * 0.74, armTopY + 0.06),
    toVec(armReach, lampY + 0.14),
  ]);
  const armMesh = tagHigh(
    new THREE.Mesh(new THREE.TubeGeometry(armCurve, 28, 0.044, 20, false), mats.metalPole),
  );
  armMesh.castShadow = true;
  parent.add(armMesh);

  // Decorative curved scroll bracket under the arm
  const scrollCurve = new THREE.CatmullRomCurve3([
    toVec(0.05, height - 0.82),
    toVec(armReach * 0.34, height - 0.38),
    toVec(armReach * 0.58, armTopY - 0.02),
  ]);
  const scrollMesh = tagHigh(
    new THREE.Mesh(new THREE.TubeGeometry(scrollCurve, 20, 0.024, 16, false), mats.ductMetal),
  );
  parent.add(scrollMesh);

  // 4. Sculpted domed architectural luminaire cowl (LatheGeometry) + ornamental spire + glowing diffuser lens
  const hoodPts = [
    new THREE.Vector2(0.0, 0.34),
    new THREE.Vector2(0.032, 0.25),
    new THREE.Vector2(0.11, 0.21),
    new THREE.Vector2(0.24, 0.11),
    new THREE.Vector2(0.33, 0.03),
    new THREE.Vector2(0.31, 0.0),
    new THREE.Vector2(0.22, 0.0),
  ];
  const hood = tagHigh(new THREE.Mesh(new THREE.LatheGeometry(hoodPts, 32), mats.metalPole));
  hood.position.copy(toVec(armReach, lampY));
  hood.castShadow = true;
  parent.add(hood);

  // Decorative cast-iron lantern rim ring around the glass diffuser
  const cageRing = tagHigh(
    new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.016, 12, 28), mats.ductMetal),
  );
  cageRing.rotation.x = Math.PI / 2;
  cageRing.position.copy(toVec(armReach, lampY - 0.095));
  parent.add(cageRing);

  // Horizontal glowing glass diffuser (matches v2DetailRules 'lampBulb' dimensions cleanly for Fresnel cones!)
  const bulb = tagHigh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.11, 28), mats.neonYellow),
    { isEmissive: true },
  );
  bulb.position.copy(toVec(armReach, lampY - 0.045));
  parent.add(bulb);

  // Optional vertical glass neon light tube + stainless stand-off clamps (for createNeonLampPost)
  if (neonMat) {
    const tubeH = height * 0.48;
    const tubeY = height * 0.52;
    const tube = tagHigh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, tubeH, 24), neonMat),
      { isEmissive: true },
    );
    tube.position.set(0, tubeY, 0.11);
    parent.add(tube);

    for (const cy of [tubeY - tubeH * 0.44, tubeY + tubeH * 0.44]) {
      const clamp = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.14), mats.ductMetal));
      clamp.position.set(0, cy, 0.06);
      parent.add(clamp);
    }
  }

  // v2.2 Decorative cast-iron scroll brace under lamp arm + hanging vertical neon banner
  const scrollBrace = tagHigh(
    new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 12, 24, Math.PI * 0.55), mats.metalPole),
  );
  scrollBrace.position.copy(toVec(0.26, lampY - 0.28));
  parent.add(scrollBrace);

  const bannerH = Math.min(1.15, height * 0.26);
  const bannerY = height * 0.62;
  const bannerFrame = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(0.32, bannerH, 0.036, 0.008, 4), mats.metalPole),
  );
  bannerFrame.position.copy(toVec(-0.26, bannerY));
  const bannerGlow = tagHigh(
    new THREE.Mesh(new THREE.BoxGeometry(0.24, bannerH * 0.84, 0.044), neonMat ?? mats.neonCyan),
    { isEmissive: true },
  );
  bannerGlow.position.copy(toVec(-0.26, bannerY));
  parent.add(bannerFrame, bannerGlow);

  // v2.5 Vertical holographic street-number blade sign & base maintenance hatch LED
  const bladeBracket = tagHigh(
    new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.42), mats.metalPole),
  );
  bladeBracket.position.set(0, 2.75, 0.24);
  const holoBlade = tagHigh(
    new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.52, 0.28), mats.neonCyan),
    { isEmissive: true },
  );
  holoBlade.position.set(0, 2.48, 0.34);
  const hatchPlate = tagHigh(
    new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.03), mats.ductMetal),
  );
  hatchPlate.position.set(0, 0.56, 0.14);
  const hatchLed = tagHigh(
    new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.035), mats.neonOrange),
    { isEmissive: true },
  );
  hatchLed.position.set(0, 0.64, 0.155);
  parent.add(bladeBracket, holoBlade, hatchPlate, hatchLed);

  // v2.4 Overhead solar micro-panel & smart-city CCTV dome node
  const solarPanelV24 = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.28), mats.carBodyNavy));
  solarPanelV24.position.set(0.18, 4.95, 0);
  solarPanelV24.rotation.z = -0.24;
  parent.add(solarPanelV24);
  const cctvDomeV24 = tagHigh(new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 16), mats.metalPole));
  cctvDomeV24.position.set(-0.18, 3.62, 0.08);
  parent.add(cctvDomeV24);

  // v2.3 Mid-pole smart Wi-Fi relay box with dual antennas & base reflective safety ring
  const relayBox = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(0.18, 0.24, 0.14, 0.015, 4), mats.ductMetal),
  );
  relayBox.position.copy(toVec(0.16, height * 0.48));
  for (const ax of [-0.04, 0.04]) {
    const ant = tagHigh(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.26, 12), mats.metalPole));
    ant.position.copy(toVec(0.16 + ax, height * 0.48 + 0.24));
    parent.add(ant);
  }
  const baseSafetyRing = tagHigh(
    new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 12, 28), mats.safetyYellow),
  );
  baseSafetyRing.rotation.x = Math.PI / 2;
  baseSafetyRing.position.set(0, 0.78, 0);
  parent.add(relayBox, baseSafetyRing);
}

/**
 * Attaches a sculpted Version 2 Japanese/cyberpunk street vending kiosk with recessed glass
 * vitrine, 3 illuminated rows of miniature beverage cans/bottles, header lightbar & coin bezel.
 */
export function attachHighPolyVendingMachine(
  parent: THREE.Group,
  mats: SceneMaterialLibrary,
  variant: VendingMachineVariant,
): void {
  const glowMat =
    variant === 'cyan'
      ? mats.neonCyan
      : variant === 'orange'
        ? mats.neonOrange
        : mats.neonMagenta;
  const accentMat = variant === 'cyan' ? mats.neonYellow : mats.neonCyan;

  // 4 rubber leveling feet + smooth beveled steel cabinet body
  for (const fx of [-0.46, 0.46]) {
    for (const fz of [-0.28, 0.28]) {
      const foot = tagHigh(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.08, 20), mats.tireDark));
      foot.position.set(fx, 0.04, fz);
      parent.add(foot);
    }
  }

  const cabinet = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(1.18, 2.02, 0.82, 0.065, 5), mats.wallDarkB),
  );
  cabinet.position.y = 0.06;
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  parent.add(cabinet);

  // Glowing header marquee strip
  const header = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(1.02, 0.14, 0.08, 0.02, 4), glowMat),
    { isEmissive: true },
  );
  header.position.set(0, 1.88, 0.4);
  parent.add(header);

  // Recessed illuminated backing panel inside the vitrine
  const backing = tagHigh(
    new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.94, 0.04), mats.warmWhiteGlow),
    { isEmissive: true },
  );
  backing.position.set(0, 1.34, 0.36);
  parent.add(backing);

  // 3 shelves stocked with individual miniature colorful beverage cans!
  const canGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.13, 20);
  const canMats = [mats.neonCyan, mats.neonOrange, mats.neonMagenta, mats.neonYellow, mats.awningTeal];
  for (let row = 0; row < 3; row++) {
    const sy = 1.0 + row * 0.31;
    const shelf = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.035, 0.12), mats.ductMetal));
    shelf.position.set(0, sy, 0.4);
    parent.add(shelf);

    for (let col = 0; col < 7; col++) {
      const cx = -0.36 + col * 0.12;
      const can = tagHigh(
        new THREE.Mesh(canGeo.clone(), canMats[(row * 3 + col) % canMats.length]),
      );
      can.position.set(cx, sy + 0.085, 0.41);
      parent.add(can);
    }
  }
  canGeo.dispose();

  // Vitrine frame mullions + illuminated digital coin/NFC pad + recessed stainless pickup flap
  const frameTop = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.06, 0.1), mats.metalPole));
  frameTop.position.set(0, 1.82, 0.42);
  const frameBot = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.06, 0.1), mats.metalPole));
  frameBot.position.set(0, 0.86, 0.42);
  parent.add(frameTop, frameBot);

  const pad = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(0.24, 0.16, 0.06, 0.015, 4), accentMat),
    { isEmissive: true },
  );
  pad.position.set(0.32, 0.65, 0.41);
  parent.add(pad);

  // v2.1 Top condenser cooling unit & side ventilation louver slats
  const condenser = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(0.92, 0.14, 0.56, 0.025, 4), mats.metalPole),
  );
  condenser.position.set(0, 2.08, -0.04);
  parent.add(condenser);

  const coinSlot = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(0.14, 0.22, 0.045, 0.01, 4), mats.metalPole),
  );
  coinSlot.position.set(0.32, 0.42, 0.415);
  const coinLed = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.018, 0.052), mats.neonYellow), {
    isEmissive: true,
  });
  coinLed.position.set(0.32, 0.58, 0.42);
  parent.add(coinSlot, coinLed);

  const chute = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(0.84, 0.32, 0.1, 0.025, 4), mats.ductMetal),
  );
  chute.position.set(0, 0.24, 0.38);
  parent.add(chute);

  // v2.2 Side metal bottle/can recycling bin + illuminated header strip
  const recycleBin = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(0.38, 0.78, 0.44, 0.025, 4), mats.metalPole),
  );
  recycleBin.position.set(0.76, 0.39, 0.06);
  const recycleLid = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(0.4, 0.08, 0.46, 0.02, 4), mats.ductMetal),
  );
  recycleLid.position.set(0.76, 0.81, 0.06);
  const recycleHole = tagHigh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.09, 20), mats.tireDark),
  );
  recycleHole.position.set(0.76, 0.82, 0.14);
  const recycleBadge = tagHigh(
    new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.02), accentMat),
    { isEmissive: true },
  );
  recycleBadge.position.set(0.76, 0.56, 0.29);
  parent.add(recycleBin, recycleLid, recycleHole, recycleBadge);

  // v2.5 Contactless NFC payment pad, thermal receipt slot & side condensation louvers
  const nfcPad = tagHigh(
    new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.025), mats.neonCyan),
    { isEmissive: true },
  );
  nfcPad.position.set(0.36, 1.08, 0.435);
  const receiptSlot = tagHigh(
    new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.03), mats.ductMetal),
  );
  receiptSlot.position.set(0.36, 0.92, 0.43);
  parent.add(nfcPad, receiptSlot);
  for (let i = 0; i < 3; i++) {
    const louver = tagHigh(
      new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.04, 0.46), mats.metalPole),
    );
    louver.position.set(0.555, 0.45 + i * 0.11, 0);
    parent.add(louver);
  }

  // v2.4 Acrylic product shelf dividers & backlit coin-slot bezel
  for (const sy of [0.98, 1.24, 1.5]) {
    const shelfV24 = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.02, 0.04), mats.glassPaleBlue));
    shelfV24.position.set(0, sy, 0.39);
    parent.add(shelfV24);
  }
  const coinBezelV24 = tagHigh(
    new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.03), mats.neonOrange),
    { isEmissive: true },
  );
  coinBezelV24.position.set(0.36, 1.02, 0.4);
  parent.add(coinBezelV24);

  // v2.3 Rooftop neon status beacon & chilled front frame trim
  const topBeacon = tagHigh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.1, 20), glowMat),
    { isEmissive: true },
  );
  topBeacon.position.set(-0.42, 2.08, 0.22);
  const trimTop = tagHigh(
    new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.035, 0.04), mats.ductMetal),
  );
  trimTop.position.set(0, 1.72, 0.43);
  parent.add(topBeacon, trimTop);
}

/**
 * Attaches a crafted Version 2 campus/park bulletin kiosk with pitched gable canopy,
 * fluted steel posts, beveled timber frame, pinned layered flyers & reading lightbar.
 */
export function attachHighPolyNoticeBoard(
  parent: THREE.Group,
  mats: SceneMaterialLibrary,
  neonAccent?: THREE.MeshStandardMaterial,
): void {
  // Fluted posts with cast-iron plinth bases
  for (const px of [-0.84, 0.84]) {
    const base = tagHigh(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.18, 24), mats.metalPole));
    base.position.set(px, 0.09, 0);
    const post = tagHigh(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 2.04, 24), mats.metalPole));
    post.position.set(px, 1.06, 0);
    post.castShadow = true;
    parent.add(base, post);
  }

  // Pitched gable canopy roof extruded cleanly along X
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.36, 0);
  roofShape.lineTo(0.36, 0);
  roofShape.lineTo(0, 0.24);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 2.22,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 4,
  });
  roofGeo.translate(0, 0, -1.11);
  roofGeo.rotateY(Math.PI / 2);
  roofGeo.computeVertexNormals();
  const roof = tagHigh(new THREE.Mesh(roofGeo, mats.roofDark));
  roof.position.set(0, 1.98, 0);
  roof.castShadow = true;
  parent.add(roof);

  // Beveled timber cabinet frame + slate backing + layered notice flyers
  const frame = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(1.8, 1.1, 0.18, 0.035, 5), mats.woodBrown),
  );
  frame.position.set(0, 0.86, 0);
  frame.castShadow = true;
  parent.add(frame);

  const backing = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.88, 0.2), mats.slateBoard));
  backing.position.set(0, 1.41, 0);
  parent.add(backing);

  const noteSpecs: Array<[number, number, number, number, number, THREE.MeshStandardMaterial]> = [
    [-0.46, 1.54, 0.36, 0.28, 0.03, mats.ceramicCream],
    [0.02, 1.58, 0.42, 0.22, -0.02, mats.windowWarm],
    [0.48, 1.48, 0.32, 0.34, 0.04, mats.ceramicCream],
    [-0.36, 1.2, 0.44, 0.22, -0.03, mats.burlapTan],
    [0.16, 1.22, 0.34, 0.24, 0.02, mats.windowCyan],
  ];
  for (const [nx, ny, nw, nh, rot, mat] of noteSpecs) {
    const note = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(nw, nh, 0.22), mat), {
      isEmissive: mat === mats.windowWarm || mat === mats.windowCyan,
    });
    note.position.set(nx, ny, 0);
    note.rotation.z = rot;
    parent.add(note);
  }

  // Under-eave linear reading light tube
  const lightBar = tagHigh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 1.88, 20),
      neonAccent ?? mats.warmWhiteGlow,
    ),
    { isEmissive: true },
  );
  lightBar.rotation.z = Math.PI / 2;
  lightBar.position.set(0, 1.98, 0.28);
  parent.add(lightBar);
}

/**
 * Attaches a sleek Version 2 tubular city bicycle with 20-segment tires, metallic alloy rims,
 * smooth steel tube diamond frame, curved handlebars, sculpted saddle & glowing headlamp.
 */
export function attachHighPolyBicycle(
  parent: THREE.Group,
  mats: SceneMaterialLibrary,
): void {
  const wheelR = 0.32;
  const tireGeo = new THREE.TorusGeometry(wheelR, 0.036, 18, 40);
  const rimGeo = new THREE.TorusGeometry(wheelR - 0.035, 0.016, 16, 40);
  const hubGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.09, 20);
  hubGeo.rotateX(Math.PI / 2);

  for (const wx of [-0.52, 0.52]) {
    const tire = tagHigh(new THREE.Mesh(tireGeo.clone(), mats.tireDark));
    tire.position.set(wx, wheelR, 0);
    const rim = tagHigh(new THREE.Mesh(rimGeo.clone(), mats.ductMetal));
    rim.position.set(wx, wheelR, 0);
    const hub = tagHigh(new THREE.Mesh(hubGeo.clone(), mats.concreteLight));
    hub.position.set(wx, wheelR, 0);
    parent.add(tire, rim, hub);
  }
  tireGeo.dispose();
  rimGeo.dispose();
  hubGeo.dispose();

  const addTube = (
    p1: [number, number, number],
    p2: [number, number, number],
    r: number,
    mat: THREE.Material,
  ) => {
    const v1 = new THREE.Vector3(...p1);
    const v2 = new THREE.Vector3(...p2);
    const dir = v2.clone().sub(v1);
    const len = dir.length();
    const cyl = tagHigh(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 20), mat));
    cyl.position.copy(v1).add(v2).multiplyScalar(0.5);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    parent.add(cyl);
  };

  // Classic tubular steel diamond frame
  addTube([-0.52, wheelR, 0], [-0.14, 0.36, 0], 0.018, mats.awningTeal);
  addTube([-0.52, wheelR, 0], [-0.24, 0.74, 0], 0.016, mats.awningTeal);
  addTube([-0.14, 0.36, 0], [-0.26, 0.84, 0], 0.022, mats.awningTeal);
  addTube([-0.14, 0.36, 0], [0.36, 0.76, 0], 0.024, mats.awningTeal);
  addTube([-0.24, 0.74, 0], [0.36, 0.76, 0], 0.02, mats.awningTeal);
  addTube([0.52, wheelR, 0], [0.34, 0.88, 0], 0.02, mats.ductMetal);

  // Sculpted saddle + curved handlebars + warm front headlamp
  const saddle = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(0.25, 0.055, 0.13, 0.022, 4), mats.woodBrown),
  );
  saddle.position.set(-0.28, 0.84, 0);
  parent.add(saddle);

  const barCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.28, 0.88, -0.26),
    new THREE.Vector3(0.35, 0.9, -0.1),
    new THREE.Vector3(0.35, 0.9, 0.1),
    new THREE.Vector3(0.28, 0.88, 0.26),
  ]);
  const bars = tagHigh(
    new THREE.Mesh(new THREE.TubeGeometry(barCurve, 24, 0.02, 16, false), mats.ductMetal),
  );
  parent.add(bars);

  // v2.1 Front commuter basket, rear cargo rack, chainring sprocket, mudguards & red tail reflector
  const basket = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(0.24, 0.18, 0.28, 0.015, 4), mats.metalPole),
  );
  basket.position.set(0.5, 0.66, 0);
  const rearRack = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(0.42, 0.035, 0.16, 0.01, 4), mats.ductMetal),
  );
  rearRack.position.set(-0.52, 0.68, 0);
  const sprocket = tagHigh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 24), mats.ductMetal),
  );
  sprocket.rotation.x = Math.PI / 2;
  sprocket.position.set(-0.14, 0.36, 0.035);
  const mudGuardGeo = new THREE.TorusGeometry(wheelR + 0.03, 0.018, 12, 24, Math.PI * 0.78);
  for (const mx of [-0.52, 0.52]) {
    const mg = tagHigh(new THREE.Mesh(mudGuardGeo.clone(), mats.wallDarkC));
    mg.position.set(mx, wheelR, 0);
    mg.rotation.z = Math.PI * 0.11;
    parent.add(mg);
  }
  mudGuardGeo.dispose();
  const tailRefl = tagHigh(new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.045, 0.06), mats.taillightRed), {
    isEmissive: true,
  });
  tailRefl.position.set(-0.74, 0.68, 0);
  parent.add(basket, rearRack, sprocket, tailRefl);

  const lamp = tagHigh(new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 16), mats.headlightWarm), {
    isEmissive: true,
  });
  lamp.position.set(0.42, 0.78, 0);
  parent.add(lamp);
}

/**
 * Attaches a sculpted Version 2 true 3D glass-tube neon blade sign with tubular steel
 * truss brackets, wall flange plates, beveled backing box & rounded glowing neon tubes.
 */
export function attachHighPolyNeonSign(
  parent: THREE.Group,
  style: NeonSignStyle,
  primaryMat: THREE.MeshStandardMaterial,
  edgeMat: THREE.MeshStandardMaterial,
  mats: SceneMaterialLibrary,
): void {
  // Tubular steel mounting brackets + wall flange plates
  const pipeGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.92, 20);
  pipeGeo.rotateX(Math.PI / 2);
  const flangeGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.05, 24);
  flangeGeo.rotateX(Math.PI / 2);

  for (const by of [-0.55, 0.55]) {
    const rod = tagHigh(new THREE.Mesh(pipeGeo.clone(), mats.metalPole));
    rod.position.set(0, by, 0.45);
    const flange = tagHigh(new THREE.Mesh(flangeGeo.clone(), mats.ductMetal));
    flange.position.set(0, by, 0.025);
    parent.add(rod, flange);
  }
  pipeGeo.dispose();
  flangeGeo.dispose();

  // v2.1 High-voltage transformer junction box & diagonal steel tension brace
  const junctionBox = tagHigh(
    new THREE.Mesh(createSmoothBevelBox(0.24, 0.32, 0.18, 0.025, 4), mats.wallDarkC),
  );
  junctionBox.position.set(0, -0.16, 0.1);
  const tensionRod = tagHigh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.18, 16), mats.ductMetal),
  );
  tensionRod.position.set(0, 0.0, 0.45);
  tensionRod.rotation.x = Math.PI / 4;
  parent.add(junctionBox, tensionRod);

  if (style === 'verticalBars') {
    const housing = tagHigh(
      new THREE.Mesh(createSmoothBevelBox(0.22, 2.32, 0.86, 0.055, 5), mats.metalPole),
    );
    housing.position.set(0, -1.16, 0.85);
    parent.add(housing);

    // 3 sculpted rounded capsule neon glass tubes protruding slightly on both faces
    for (let i = 0; i < 3; i++) {
      const tubeLen = i === 1 ? 0.5 : 0.6;
      const cap = tagHigh(
        new THREE.Mesh(new THREE.CapsuleGeometry(0.11, tubeLen * 0.5, 12, 24), primaryMat),
        { isEmissive: true },
      );
      cap.rotation.x = Math.PI / 2;
      cap.position.set(0, 0.65 - i * 0.65, 0.85);
      cap.scale.set(1.35, 1.0, 1.0);
      parent.add(cap);
    }

    // Continuous rounded neon edge tubes top & bottom
    const edgeTubeGeo = new THREE.CapsuleGeometry(0.042, 0.84, 12, 20);
    edgeTubeGeo.rotateX(Math.PI / 2);
    for (const ey of [1.17, -1.17]) {
      const eTube = tagHigh(new THREE.Mesh(edgeTubeGeo.clone(), edgeMat), { isEmissive: true });
      eTube.position.set(0, ey, 0.85);
      eTube.scale.set(3.2, 1, 1);
      parent.add(eTube);
    }
    edgeTubeGeo.dispose();
  } else if (style === 'ringBlock') {
    const drum = tagHigh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.22, 40), mats.metalPole),
    );
    drum.rotation.z = Math.PI / 2;
    drum.position.set(0, 0, 0.95);
    parent.add(drum);

    // True 3D glowing neon glass torus rings on both faces!
    const ringGeo = new THREE.TorusGeometry(0.54, 0.058, 16, 44);
    ringGeo.rotateY(Math.PI / 2);
    for (const sx of [-0.125, 0.125]) {
      const ring = tagHigh(new THREE.Mesh(ringGeo.clone(), primaryMat), { isEmissive: true });
      ring.position.set(sx, 0, 0.95);
      parent.add(ring);
    }
    ringGeo.dispose();

    const bar = tagHigh(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.58, 12, 24), edgeMat),
      { isEmissive: true },
    );
    bar.rotation.x = Math.PI / 2;
    bar.scale.set(2.1, 1, 1);
    bar.position.set(0, 0, 0.95);
    parent.add(bar);
  } else if (style === 'diamondBadge') {
    const housing = tagHigh(
      new THREE.Mesh(createSmoothBevelBox(0.2, 1.12, 1.12, 0.05, 5), mats.metalPole),
    );
    housing.position.set(0, -0.56, 0);
    const holder = new THREE.Group();
    holder.position.set(0, 0, 0.95);
    holder.rotation.x = Math.PI / 4;
    holder.add(housing);

    const outer = tagHigh(
      new THREE.Mesh(createSmoothBevelBox(0.26, 0.84, 0.84, 0.05, 5), edgeMat),
      { isEmissive: true },
    );
    outer.position.set(0, -0.42, 0);
    const inner = tagHigh(
      new THREE.Mesh(new THREE.SphereGeometry(0.28, 28, 24), primaryMat),
      { isEmissive: true },
    );
    inner.scale.set(0.65, 1, 1);
    holder.add(outer, inner);
    parent.add(holder);
  } else {
    // steppedFrame
    const body = tagHigh(
      new THREE.Mesh(createSmoothBevelBox(0.22, 1.54, 1.06, 0.05, 5), mats.metalPole),
    );
    body.position.set(0, -0.77, 0.92);
    parent.add(body);

    const tubeA = tagHigh(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.52, 12, 24), primaryMat),
      { isEmissive: true },
    );
    tubeA.rotation.x = Math.PI / 2;
    tubeA.scale.set(1.1, 1, 1);
    tubeA.position.set(0, 0.34, 0.92);

    const tubeB = tagHigh(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.36, 12, 24), edgeMat),
      { isEmissive: true },
    );
    tubeB.rotation.x = Math.PI / 2;
    tubeB.scale.set(1.4, 1, 1);
    tubeB.position.set(0, -0.34, 0.92);
    parent.add(tubeA, tubeB);
  }
}
