import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { createSmoothBevelBox } from './highPolyModels';

function makeTagged(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  opts?: { isEmissive?: boolean },
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData = {
    originalMaterial: material,
    isEmissive: Boolean(opts?.isEmissive),
    isReflection: false,
    isOverlay: false,
  };
  return mesh;
}

export interface HoverTaxiRig {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  thrusterGlows: THREE.Mesh[];
}

/**
 * 1. Cyber Hover-Taxi (v2.3) — Sculpted VTOL chassis, dual thruster pods, roof lightbar,
 * split-glass cockpit & pulsing underglow emitters.
 */
export function createCyberHoverTaxi(mats: SceneMaterialLibrary): HoverTaxiRig {
  const group = new THREE.Group();
  group.name = 'v23CyberHoverTaxi';

  const bodyRoot = new THREE.Group();
  bodyRoot.position.y = 0.72;
  group.add(bodyRoot);

  // Sculpted tapered fuselage
  const lowerHull = makeTagged(createSmoothBevelBox(1.74, 0.34, 3.65, 0.08, 5), mats.carBodyYellow);
  lowerHull.position.set(0, 0.04, 0);
  const sideStripeL = makeTagged(createSmoothBevelBox(0.05, 0.1, 2.8, 0.015, 4), mats.neonCyan, {
    isEmissive: true,
  });
  sideStripeL.position.set(-0.88, 0.06, 0);
  const sideStripeR = sideStripeL.clone();
  sideStripeR.position.x = 0.88;

  // Panoramic canopy cabin
  const cabin = makeTagged(createSmoothBevelBox(1.42, 0.44, 1.82, 0.1, 5), mats.carGlass);
  cabin.position.set(0, 0.36, -0.14);
  const roofCap = makeTagged(createSmoothBevelBox(1.18, 0.07, 1.38, 0.02, 4), mats.carBodyNavy);
  roofCap.position.set(0, 0.6, -0.16);

  // Roof TAXI neon sign
  const signBase = makeTagged(createSmoothBevelBox(0.64, 0.06, 0.24, 0.015, 4), mats.metalPole);
  signBase.position.set(0, 0.66, -0.12);
  const signGlow = makeTagged(createSmoothBevelBox(0.56, 0.14, 0.16, 0.025, 4), mats.neonYellow, {
    isEmissive: true,
  });
  signGlow.position.set(0, 0.74, -0.12);

  // Headlight bar & taillight bar
  const frontLight = makeTagged(createSmoothBevelBox(1.46, 0.09, 0.08, 0.02, 4), mats.headlightWarm, {
    isEmissive: true,
  });
  frontLight.position.set(0, 0.08, 1.82);
  const rearLight = makeTagged(createSmoothBevelBox(1.46, 0.1, 0.08, 0.02, 4), mats.taillightRed, {
    isEmissive: true,
  });
  rearLight.position.set(0, 0.12, -1.82);

  bodyRoot.add(lowerHull, sideStripeL, sideStripeR, cabin, roofCap, signBase, signGlow, frontLight, rearLight);

  // 4 Articulated VTOL thruster nacelles
  const thrusterGlows: THREE.Mesh[] = [];
  const podCoords: ReadonlyArray<[number, number]> = [
    [-1.04, 1.12],
    [1.04, 1.12],
    [-1.04, -1.12],
    [1.04, -1.12],
  ];
  for (const [px, pz] of podCoords) {
    const arm = makeTagged(createSmoothBevelBox(0.28, 0.12, 0.32, 0.02, 4), mats.metalPole);
    arm.position.set(px * 0.82, -0.02, pz);
    const shroud = makeTagged(new THREE.CylinderGeometry(0.26, 0.22, 0.28, 32, 2), mats.ductMetal);
    shroud.position.set(px, -0.04, pz);
    const nozzle = makeTagged(new THREE.CylinderGeometry(0.18, 0.16, 0.06, 28, 2), mats.neonCyan, {
      isEmissive: true,
    });
    nozzle.position.set(px, -0.19, pz);
    thrusterGlows.push(nozzle);
    bodyRoot.add(arm, shroud, nozzle);
  }

  return { group, bodyRoot, thrusterGlows };
}

/**
 * 2. Capsule Hotel Pod Stack (v2.3) — 2-tier modular Tokyo cyber-sleep capsules with
 * rounded porthole doors, side access ladder & numbered neon status strips.
 */
export function createCapsuleHotelPodStack(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v23CapsuleHotelPodStack';

  const plinth = makeTagged(createSmoothBevelBox(2.55, 0.16, 2.25, 0.03, 4), mats.concreteLight);
  plinth.position.y = 0.08;
  group.add(plinth);

  const podWidth = 1.16;
  const podHeight = 1.04;
  const podDepth = 2.08;

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const px = col === 0 ? -0.62 : 0.62;
      const py = 0.16 + podHeight * 0.5 + row * (podHeight + 0.08);

      const shell = makeTagged(
        createSmoothBevelBox(podWidth, podHeight, podDepth, 0.12, 5),
        row === 0 ? mats.ceramicCream : mats.wallDarkA,
      );
      shell.position.set(px, py, 0);

      // Porthole recessed door ring
      const doorFrame = makeTagged(
        new THREE.TorusGeometry(0.32, 0.045, 18, 40),
        mats.ductMetal,
      );
      doorFrame.position.set(px, py, podDepth * 0.5 + 0.01);

      const windowPane = makeTagged(
        new THREE.CylinderGeometry(0.29, 0.29, 0.04, 36, 2),
        (row + col) % 2 === 0 ? mats.windowWarm : mats.windowCyan,
        { isEmissive: true },
      );
      windowPane.rotation.x = Math.PI / 2;
      windowPane.position.set(px, py, podDepth * 0.5 - 0.01);

      // Status badge LED above door
      const badge = makeTagged(
        createSmoothBevelBox(0.36, 0.07, 0.04, 0.01, 4),
        col === 0 ? mats.neonCyan : mats.neonMagenta,
        { isEmissive: true },
      );
      badge.position.set(px, py + 0.39, podDepth * 0.5 + 0.02);

      group.add(shell, doorFrame, windowPane, badge);
    }
  }

  // Side stainless steel access ladder
  for (const lz of [-0.18, 0.18]) {
    const rail = makeTagged(new THREE.CylinderGeometry(0.025, 0.025, 2.25, 24, 2), mats.ductMetal);
    rail.position.set(1.32, 1.24, lz + 0.6);
    group.add(rail);
  }
  for (let r = 0; r < 6; r++) {
    const rung = makeTagged(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 24, 2), mats.metalPole);
    rung.rotation.x = Math.PI / 2;
    rung.position.set(1.32, 0.35 + r * 0.34, 0.6);
    group.add(rung);
  }

  return group;
}

/**
 * 3. Street Torii Neon Gate (v2.3) — Sculpted cyber-shrine torii gate with double-curved
 * kasagi crossbeam, plinth shoes, and vermilion/cyan neon tube accent bars.
 */
export function createStreetToriiNeonGate(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v23StreetToriiNeonGate';

  const span = 3.1;
  const colH = 3.55;

  for (const sx of [-1, 1]) {
    const x = sx * (span * 0.5);
    const stoneShoe = makeTagged(new THREE.CylinderGeometry(0.24, 0.28, 0.42, 28, 2), mats.stoneEmbankmentDark);
    stoneShoe.position.set(x, 0.21, 0);

    const pillar = makeTagged(new THREE.CylinderGeometry(0.16, 0.19, colH, 32, 3), mats.fireRed);
    pillar.position.set(x, 0.42 + colH * 0.5, 0);
    pillar.rotation.z = sx * 0.035;

    const neonStrip = makeTagged(new THREE.CylinderGeometry(0.028, 0.028, colH * 0.72, 24, 2), mats.neonMagenta, {
      isEmissive: true,
    });
    neonStrip.position.set(x - sx * 0.18, 0.42 + colH * 0.48, 0.06);

    group.add(stoneShoe, pillar, neonStrip);
  }

  // Lower nuki tie-beam
  const nuki = makeTagged(createSmoothBevelBox(span + 0.85, 0.18, 0.16, 0.025, 4), mats.fireRed);
  nuki.position.set(0, 3.22, 0);

  // Upper kasagi beam + upturned wing tips
  const kasagi = makeTagged(createSmoothBevelBox(span + 1.35, 0.22, 0.32, 0.03, 5), mats.wallDarkA);
  kasagi.position.set(0, 3.92, 0);
  const kasagiUnder = makeTagged(createSmoothBevelBox(span + 1.1, 0.16, 0.22, 0.02, 4), mats.fireRed);
  kasagiUnder.position.set(0, 3.74, 0);

  for (const sx of [-1, 1]) {
    const tip = makeTagged(createSmoothBevelBox(0.46, 0.16, 0.3, 0.02, 4), mats.wallDarkA);
    tip.position.set(sx * (span * 0.5 + 0.82), 4.02, 0);
    tip.rotation.z = sx * 0.28;
    group.add(tip);
  }

  // Center plaque + neon rim
  const plaque = makeTagged(createSmoothBevelBox(0.48, 0.56, 0.12, 0.02, 4), mats.wallDarkB);
  plaque.position.set(0, 3.52, 0.06);
  const plaqueGlow = makeTagged(createSmoothBevelBox(0.32, 0.4, 0.04, 0.01, 4), mats.neonOrange, {
    isEmissive: true,
  });
  plaqueGlow.position.set(0, 3.52, 0.13);

  group.add(nuki, kasagi, kasagiUnder, plaque, plaqueGlow);
  return group;
}

/**
 * 4. Elevated Monorail Car (v2.3) — Sleek futuristic transit coach with panoramic nose glass,
 * illuminated passenger windows, roof HVAC pods & glowing cyan transit stripe.
 */
export function createElevatedMonorailCar(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v23ElevatedMonorailCar';

  const body = makeTagged(createSmoothBevelBox(2.25, 1.95, 7.6, 0.22, 5), mats.ceramicCream);
  body.position.y = 1.48;

  const lowerSkirt = makeTagged(createSmoothBevelBox(2.12, 0.58, 7.2, 0.1, 5), mats.carBodyNavy);
  lowerSkirt.position.y = 0.46;

  // Glowing cyan transit belt along both sides
  for (const sx of [-1, 1]) {
    const stripe = makeTagged(createSmoothBevelBox(0.05, 0.11, 7.05, 0.015, 4), mats.neonCyan, {
      isEmissive: true,
    });
    stripe.position.set(sx * 1.13, 1.05, 0);
    group.add(stripe);

    // 4 panoramic passenger windows per side
    for (let w = 0; w < 4; w++) {
      const win = makeTagged(createSmoothBevelBox(0.06, 0.62, 1.24, 0.02, 4), mats.windowWarm, {
        isEmissive: true,
      });
      win.position.set(sx * 1.12, 1.62, -2.25 + w * 1.5);
      group.add(win);
    }
  }

  // Front & rear panoramic cockpit windshields + LED headlamps
  for (const sz of [-1, 1]) {
    const windshield = makeTagged(createSmoothBevelBox(1.86, 0.78, 0.16, 0.04, 5), mats.carGlass);
    windshield.position.set(0, 1.64, sz * 3.78);
    const lamp = makeTagged(
      createSmoothBevelBox(1.38, 0.12, 0.08, 0.02, 4),
      sz > 0 ? mats.headlightWarm : mats.taillightRed,
      { isEmissive: true },
    );
    lamp.position.set(0, 0.96, sz * 3.8);
    group.add(windshield, lamp);
  }

  // Roof HVAC modules
  for (const rz of [-1.8, 1.8]) {
    const hvac = makeTagged(createSmoothBevelBox(1.28, 0.24, 1.65, 0.04, 4), mats.ductMetal);
    hvac.position.set(0, 2.54, rz);
    group.add(hvac);
  }

  group.add(body, lowerSkirt);
  return group;
}

/**
 * 5. Harbor Cargo Crane (v2.3) — Compact industrial dockside A-frame gantry crane with
 * lattice legs, operator cabin, cantilevered boom & suspended container spreader.
 */
export function createHarborCargoCrane(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v23HarborCargoCrane';

  // Dual rail bogies
  for (const sx of [-1.45, 1.45]) {
    const bogie = makeTagged(createSmoothBevelBox(0.36, 0.34, 2.4, 0.04, 4), mats.metalPole);
    bogie.position.set(sx, 0.17, 0);
    group.add(bogie);

    // A-frame angled steel legs
    for (const sz of [-0.9, 0.9]) {
      const leg = makeTagged(createSmoothBevelBox(0.18, 4.35, 0.18, 0.018, 4), mats.containerRust);
      leg.position.set(sx, 2.3, sz * 0.62);
      leg.rotation.x = sz > 0 ? 0.18 : -0.18;
      group.add(leg);
    }
  }

  // Cross portal beam & cantilevered crane boom
  const portal = makeTagged(createSmoothBevelBox(3.4, 0.34, 0.52, 0.03, 4), mats.containerRust);
  portal.position.set(0, 4.25, 0);
  const boom = makeTagged(createSmoothBevelBox(0.46, 0.42, 5.4, 0.04, 5), mats.safetyYellow);
  boom.position.set(0, 4.58, 1.15);

  // Operator glass cabin
  const cabin = makeTagged(createSmoothBevelBox(0.88, 0.92, 1.1, 0.04, 5), mats.wallDarkA);
  cabin.position.set(0.68, 3.72, 0.45);
  const cabWin = makeTagged(createSmoothBevelBox(0.76, 0.46, 0.98, 0.02, 4), mats.windowWarm, {
    isEmissive: true,
  });
  cabWin.position.set(0.72, 3.74, 0.56);

  // Trolley & suspended spreader
  const trolley = makeTagged(createSmoothBevelBox(0.74, 0.24, 0.9, 0.02, 4), mats.metalPole);
  trolley.position.set(0, 4.26, 2.6);
  for (const cx of [-0.24, 0.24]) {
    const cable = makeTagged(new THREE.CylinderGeometry(0.018, 0.018, 1.65, 24, 2), mats.ductMetal);
    cable.position.set(cx, 3.35, 2.6);
    group.add(cable);
  }
  const spreader = makeTagged(createSmoothBevelBox(1.45, 0.18, 0.72, 0.02, 4), mats.safetyYellow);
  spreader.position.set(0, 2.48, 2.6);

  // Top red aviation warning beacon
  const beacon = makeTagged(new THREE.SphereGeometry(0.11, 28, 20), mats.taillightRed, {
    isEmissive: true,
  });
  beacon.position.set(0, 4.92, 3.75);

  group.add(portal, boom, cabin, cabWin, trolley, spreader, beacon);
  return group;
}

/**
 * 6. Neon Ramen Vending Kiosk (v2.3) — Walk-up automated noodle booth with curved awning,
 * glowing kanji-style menu panels, stainless counter, 2 bar stools & exhaust chimney.
 */
export function createNeonRamenVendingKiosk(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v23NeonRamenVendingKiosk';

  const base = makeTagged(createSmoothBevelBox(2.2, 2.28, 1.28, 0.05, 5), mats.wallDarkB);
  base.position.y = 1.14;

  const counter = makeTagged(createSmoothBevelBox(2.34, 0.1, 0.62, 0.02, 4), mats.benchWood);
  counter.position.set(0, 0.92, 0.82);

  // Glowing menu lightboxes
  const menuMain = makeTagged(createSmoothBevelBox(1.88, 0.44, 0.08, 0.02, 4), mats.neonOrange, {
    isEmissive: true,
  });
  menuMain.position.set(0, 1.92, 0.66);

  const pickupBay = makeTagged(createSmoothBevelBox(0.92, 0.56, 0.14, 0.02, 4), mats.kioskGlow, {
    isEmissive: true,
  });
  pickupBay.position.set(-0.42, 1.28, 0.62);

  const touchScreen = makeTagged(createSmoothBevelBox(0.46, 0.52, 0.06, 0.015, 4), mats.neonCyan, {
    isEmissive: true,
  });
  touchScreen.position.set(0.56, 1.32, 0.65);

  // Angled magenta awning
  const awning = makeTagged(createSmoothBevelBox(2.44, 0.12, 0.96, 0.025, 5), mats.awningMagenta);
  awning.position.set(0, 2.34, 0.84);
  awning.rotation.x = 0.22;

  // Stainless exhaust chimney
  const flue = makeTagged(new THREE.CylinderGeometry(0.11, 0.13, 0.95, 28, 2), mats.ductMetal);
  flue.position.set(0.72, 2.7, -0.25);

  // Two counter bar stools
  for (const sx of [-0.52, 0.52]) {
    const stem = makeTagged(new THREE.CylinderGeometry(0.04, 0.05, 0.64, 24, 2), mats.metalPole);
    stem.position.set(sx, 0.32, 1.18);
    const foot = makeTagged(new THREE.CylinderGeometry(0.18, 0.2, 0.05, 28, 2), mats.metalPole);
    foot.position.set(sx, 0.025, 1.18);
    const seat = makeTagged(new THREE.CylinderGeometry(0.21, 0.19, 0.08, 32, 2), mats.fireRed);
    seat.position.set(sx, 0.66, 1.18);
    group.add(stem, foot, seat);
  }

  group.add(base, counter, menuMain, pickupBay, touchScreen, awning, flue);
  return group;
}

export interface CyberKobanRig {
  group: THREE.Group;
  globePivot: THREE.Group;
}

/**
 * 7. Cyber Police Koban Box (v2.3) — Neighborhood futuristic police booth with angled roof,
 * illuminated glass front, glowing crest badge & rotating crimson patrol globe.
 */
export function createCyberPoliceKobanBox(mats: SceneMaterialLibrary): CyberKobanRig {
  const group = new THREE.Group();
  group.name = 'v23CyberPoliceKobanBox';

  const plinth = makeTagged(createSmoothBevelBox(2.35, 0.16, 2.15, 0.03, 4), mats.concreteLight);
  plinth.position.y = 0.08;

  const lowerWall = makeTagged(createSmoothBevelBox(2.12, 1.05, 1.92, 0.04, 5), mats.carBodyNavy);
  lowerWall.position.y = 0.68;

  const upperGlass = makeTagged(createSmoothBevelBox(1.98, 1.12, 1.78, 0.03, 4), mats.windowCyan, {
    isEmissive: true,
  });
  upperGlass.position.y = 1.76;

  // Corner mullions
  for (const sx of [-0.98, 0.98]) {
    for (const sz of [-0.88, 0.88]) {
      const mullion = makeTagged(createSmoothBevelBox(0.12, 1.2, 0.12, 0.015, 4), mats.ductMetal);
      mullion.position.set(sx, 1.76, sz);
      group.add(mullion);
    }
  }

  // Cantilevered slanted roof visor
  const roof = makeTagged(createSmoothBevelBox(2.65, 0.22, 2.55, 0.04, 5), mats.wallDarkA);
  roof.position.set(0, 2.46, 0.12);
  roof.rotation.x = -0.06;

  // Glowing golden crest emblem on front fascia
  const crest = makeTagged(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 24, 2), mats.neonYellow, {
    isEmissive: true,
  });
  crest.rotation.x = Math.PI / 2;
  crest.position.set(0, 2.48, 1.41);

  // Rotating crimson patrol globe assembly
  const globePivot = new THREE.Group();
  globePivot.position.set(-0.78, 2.72, 1.18);
  const stalk = makeTagged(new THREE.CylinderGeometry(0.045, 0.06, 0.24, 24, 2), mats.metalPole);
  stalk.position.y = -0.06;
  const globe = makeTagged(new THREE.SphereGeometry(0.18, 32, 24), mats.taillightRed, {
    isEmissive: true,
  });
  globe.position.y = 0.12;
  const flareL = makeTagged(new THREE.ConeGeometry(0.12, 0.42, 24, 2), mats.taillightRed, {
    isEmissive: true,
  });
  flareL.rotation.z = Math.PI / 2;
  flareL.position.set(0.28, 0.12, 0);
  const flareR = flareL.clone();
  flareR.rotation.z = -Math.PI / 2;
  flareR.position.set(-0.28, 0.12, 0);
  globePivot.add(stalk, globe, flareL, flareR);

  group.add(plinth, lowerWall, upperGlass, roof, crest, globePivot);
  return { group, globePivot };
}

export interface HelipadBeaconRig {
  group: THREE.Group;
  perimeterLights: THREE.Mesh[];
  windsockPivot: THREE.Group;
}

/**
 * 8. Rooftop Helipad Beacon Platform (v2.3) — Octagonal steel landing pad with raised H marking,
 * 8 perimeter sequential approach beacons & articulated windsock mast.
 */
export function createRooftopHelipadBeacon(mats: SceneMaterialLibrary): HelipadBeaconRig {
  const group = new THREE.Group();
  group.name = 'v23RooftopHelipadBeacon';

  const pad = makeTagged(new THREE.CylinderGeometry(2.45, 2.6, 0.24, 32, 2), mats.rooftopCementAlt);
  pad.position.y = 0.12;

  const ring = makeTagged(new THREE.TorusGeometry(1.72, 0.06, 20, 56), mats.safetyYellow);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.25;

  // Raised H marking
  const hLeft = makeTagged(createSmoothBevelBox(0.22, 0.04, 1.56, 0.01, 4), mats.neonYellow, {
    isEmissive: true,
  });
  hLeft.position.set(-0.48, 0.26, 0);
  const hRight = hLeft.clone();
  hRight.position.x = 0.48;
  const hBar = makeTagged(createSmoothBevelBox(1.02, 0.04, 0.22, 0.01, 4), mats.neonYellow, {
    isEmissive: true,
  });
  hBar.position.set(0, 0.26, 0);

  group.add(pad, ring, hLeft, hRight, hBar);

  // 8 Perimeter approach beacon housings
  const perimeterLights: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const bx = Math.cos(angle) * 2.22;
    const bz = Math.sin(angle) * 2.22;
    const housing = makeTagged(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 24, 2), mats.metalPole);
    housing.position.set(bx, 0.3, bz);
    const bulb = makeTagged(new THREE.SphereGeometry(0.075, 24, 18), mats.neonCyan, {
      isEmissive: true,
    });
    bulb.position.set(bx, 0.38, bz);
    perimeterLights.push(bulb);
    group.add(housing, bulb);
  }

  // Windsock mast
  const mast = makeTagged(new THREE.CylinderGeometry(0.035, 0.05, 2.35, 24, 2), mats.ductMetal);
  mast.position.set(2.35, 1.18, -1.35);
  const windsockPivot = new THREE.Group();
  windsockPivot.position.set(2.35, 2.25, -1.35);
  const sock = makeTagged(new THREE.ConeGeometry(0.16, 0.85, 28, 3, true), mats.lifebuoyOrange);
  sock.rotation.z = -Math.PI / 2;
  sock.position.x = 0.45;
  windsockPivot.add(sock);
  group.add(mast, windsockPivot);

  return { group, perimeterLights, windsockPivot };
}

export interface HorrorCryoRig {
  group: THREE.Group;
  scanRing: THREE.Mesh;
  statusLamp: THREE.Mesh;
}

/**
 * 9. Z-Series Horror Cryo Stasis Chamber (v2.3) — Heavy bolted containment pod with
 * frost-tinted glass cylinder, dual coolant tanks, vital-sign CRT & animated scan ring.
 */
export function createHorrorCryoStasisChamber(mats: SceneMaterialLibrary): HorrorCryoRig {
  const group = new THREE.Group();
  group.name = 'v23HorrorCryoStasisChamber';

  const base = makeTagged(new THREE.CylinderGeometry(0.68, 0.76, 0.34, 36, 2), mats.metalPole);
  base.position.y = 0.17;
  const crown = makeTagged(new THREE.CylinderGeometry(0.66, 0.7, 0.28, 36, 2), mats.metalPole);
  crown.position.y = 2.24;

  const glassTube = makeTagged(
    new THREE.CylinderGeometry(0.54, 0.54, 1.76, 36, 4),
    mats.glassPaleBlue,
  );
  glassTube.position.y = 1.22;

  // Internal cryo core silhouette
  const innerCore = makeTagged(new THREE.CylinderGeometry(0.24, 0.2, 1.38, 32, 3), mats.neonTeal, {
    isEmissive: true,
  });
  innerCore.position.y = 1.22;

  // 3 heavy vertical structural ribs
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const rib = makeTagged(createSmoothBevelBox(0.09, 1.92, 0.14, 0.015, 4), mats.ductMetal);
    rib.position.set(Math.cos(a) * 0.6, 1.22, Math.sin(a) * 0.6);
    rib.rotation.y = -a;
    group.add(rib);
  }

  // Dual pressurized coolant cylinders on back
  for (const sx of [-0.32, 0.32]) {
    const tank = makeTagged(new THREE.CylinderGeometry(0.13, 0.13, 1.28, 28, 2), mats.containerTeal);
    tank.position.set(sx, 1.02, -0.68);
    group.add(tank);
  }

  // Animated cryo bio-scan ring
  const scanRing = makeTagged(new THREE.TorusGeometry(0.58, 0.025, 20, 56), mats.neonCyan, {
    isEmissive: true,
  });
  scanRing.rotation.x = Math.PI / 2;
  scanRing.position.y = 1.22;

  // Side vital-sign monitor console
  const monitor = makeTagged(createSmoothBevelBox(0.42, 0.32, 0.08, 0.015, 4), mats.wallDarkA);
  monitor.position.set(0.76, 1.36, 0.22);
  monitor.rotation.y = -0.45;
  const statusLamp = makeTagged(createSmoothBevelBox(0.32, 0.2, 0.03, 0.008, 4), mats.neonOrange, {
    isEmissive: true,
  });
  statusLamp.position.set(0.78, 1.36, 0.26);
  statusLamp.rotation.y = -0.45;

  group.add(base, crown, glassTube, innerCore, scanRing, monitor, statusLamp);
  return { group, scanRing, statusLamp };
}

/**
 * 10. Z-Series Horror Surgical Lamp Rig (v2.3) — Ceiling-mounted articulated surgical light
 * boom with counterweight arm, domed reflector hood & 6 sterile LED lens pods.
 */
export function createHorrorSurgicalLampRig(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v23HorrorSurgicalLampRig';

  // Ceiling anchor plate & vertical drop stem
  const mountPlate = makeTagged(new THREE.CylinderGeometry(0.24, 0.28, 0.12, 32, 2), mats.metalPole);
  mountPlate.position.y = 2.68;
  const dropStem = makeTagged(new THREE.CylinderGeometry(0.055, 0.055, 0.62, 24, 2), mats.ductMetal);
  dropStem.position.y = 2.34;

  // Articulated swing arm + knuckle joint
  const arm = makeTagged(createSmoothBevelBox(0.09, 0.09, 1.18, 0.018, 4), mats.ceramicCream);
  arm.position.set(0, 2.04, 0.42);
  arm.rotation.x = 0.16;

  // Main surgical lamp dome
  const dome = makeTagged(new THREE.CylinderGeometry(0.34, 0.46, 0.18, 36, 3), mats.ceramicCream);
  dome.position.set(0, 1.88, 0.95);
  const handle = makeTagged(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 24, 2), mats.ductMetal);
  handle.position.set(0, 1.72, 0.95);

  group.add(mountPlate, dropStem, arm, dome, handle);

  // 6 Sterile surgical lens pods underneath dome
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const lens = makeTagged(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 28, 2), mats.warmWhiteGlow, {
      isEmissive: true,
    });
    lens.position.set(Math.cos(a) * 0.24, 1.78, 0.95 + Math.sin(a) * 0.24);
    group.add(lens);
  }

  return group;
}
