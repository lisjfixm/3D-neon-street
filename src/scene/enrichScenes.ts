import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { applyUniversalMicroDetails } from './microDetails';
import { attachMiniLife } from './miniLifeActs';
import { attachV21Showcase } from './enrichV21Showcase';
import { attachV22Showcase } from './enrichV22Showcase';
import { attachV23Showcase } from './enrichV23Showcase';
import { attachV24Showcase } from './enrichV24Showcase';
import { attachV25Showcase } from './enrichV25Showcase';
import { attachV26Showcase } from './enrichV26Showcase';
import { attachV26MotionShowcase } from './v26MotionShowcase';
import { attachV26ComplexChoreography } from './v26ComplexChoreography';
import { createBasketballMatch } from './basketballAct';
import { isHorrorInteriorSceneId } from './horrorSpecs';
import { SceneId, WorldSceneBundle } from './types';
import { addContactShadow, createChamferedBoxGeometry, tagMesh } from './geometryBuilders';
import {
  MoteFieldHandle,
  appendStaticWireframesToLayer,
  createCoiledRope,
  createConvexMirror,
  createCurbDrain,
  createFirewoodStack,
  createHangingPowerCable,
  createHorizonMistBand,
  createLifebuoyBlock,
  createServiceKioskBox,
  createSoftMoteField,
  createTrafficCone,
} from './sceneOptimizer';

interface BeaconEntry {
  mesh: THREE.Mesh;
  speed: number;
  phase: number;
  minScale: number;
  maxScale: number;
}

/**
 * Adds bespoke low-poly geometric details, soft atmospheric depth bands, and subtle natural micro-life
 * tailored to each of the 12 scenes while keeping silhouettes clean, grounded, and camera-safe.
 * Appends edge wireframes for newly added static solids before the static batching optimizer runs.
 */
export function enrichSceneWorld(
  id: SceneId,
  world: WorldSceneBundle,
  mats: SceneMaterialLibrary,
): (dt: number, elapsed: number) => void {
  const v21ShowcaseUpdate = attachV21Showcase(id, world, mats);
  attachV22Showcase(id, world, mats);
    attachV23Showcase(id, world, mats);
  attachV24Showcase(id, world, mats);
  attachV25Showcase(id, world, mats);
  attachV26Showcase(id, world, mats);
  attachV26MotionShowcase(id, world, mats);
  attachV26ComplexChoreography(id, world, mats);
  if (isHorrorInteriorSceneId(id)) {
    return v21ShowcaseUpdate;
  }

  // Themed micro-life acts (pacing figures, bobbing boats, swaying lantern strings, birds, drones, …)
  const miniLifeUpdate = attachMiniLife(id, world, mats);

  // Animated basketball match on the courtyard court (players, dribble, jump shot, make/miss resolve).
  const basketballHandles: Array<{ update: (dt: number, elapsed: number) => void }> = [];
  if (id === 'courtyard') {
    const courtGroundY = 0.06;
    const basketball = createBasketballMatch(mats, {
      hoop: new THREE.Vector3(5.4, 3.0, 2.42),
      groundY: courtGroundY,
      homeA: new THREE.Vector3(5.4, courtGroundY, -6.2),
      homeB: new THREE.Vector3(5.4, courtGroundY, -2.6),
    });
    world.propsGroup.add(basketball.group);
    basketballHandles.push(basketball);
  }

  const motes: MoteFieldHandle[] = [];
  const beacons: BeaconEntry[] = [];
  const swayObjects: Array<{ obj: THREE.Object3D; amp: number; speed: number; phase: number }> = [];
  const mistDrift: Array<{ mesh: THREE.Mesh; baseX: number; amp: number; speed: number; phase: number }> = [];

  const addedProps: THREE.Object3D[] = [];
  const addedFocal: THREE.Object3D[] = [];
  const addedGround: THREE.Object3D[] = [];
  const addedSurround: THREE.Object3D[] = [];

  const addProp = (obj: THREE.Object3D) => {
    world.propsGroup.add(obj);
    addedProps.push(obj);
  };
  const addFocal = (obj: THREE.Object3D) => {
    world.focalGroup.add(obj);
    addedFocal.push(obj);
  };
  const addGround = (obj: THREE.Object3D) => {
    world.groundGroup.add(obj);
    addedGround.push(obj);
  };
  const addSurround = (obj: THREE.Object3D) => {
    world.surroundGroup.add(obj);
    addedSurround.push(obj);
  };

  const addBeacon = (
    parent: THREE.Group,
    pos: [number, number, number],
    radius: number,
    mat: THREE.Material,
    speed: number,
    phase: number,
  ) => {
    const b = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(radius, 0), mat), {
      isEmissive: true,
    });
    b.userData.isDynamic = true;
    b.position.set(...pos);
    parent.add(b);
    beacons.push({ mesh: b, speed, phase, minScale: 0.72, maxScale: 1.18 });
  };

  // Soft balanced bloom tuning across all 12 scenes (gentle halation, zero harsh clipping)
  world.bloomStrength = Math.min(world.bloomStrength, 0.27);
  world.bloomThreshold = Math.max(world.bloomThreshold, 0.87);

  if (id === 'street') {
    // 1. Overhead sagging utility cables framing the midground street silhouette
    addSurround(createHangingPowerCable([-8.6, 8.6, 5.2], [7.8, 8.2, 1.4], 1.15, mats));
    addSurround(createHangingPowerCable([-8.8, 9.2, -5.8], [8.2, 8.8, -8.5], 1.3, mats));

    // 2. Curb storm drains along the damp road gutters
    for (const [dx, dz, rot] of [
      [-4.1, 7.6, Math.PI / 2],
      [4.2, 3.8, Math.PI / 2],
      [-3.8, -4.6, Math.PI / 2],
    ]) {
      const drain = createCurbDrain(mats);
      drain.position.set(dx, 0.01, dz);
      drain.rotation.y = rot;
      addGround(drain);
    }

    // 3. Soft warm rising steam wisps above the landmark snack kiosk counter + subtle lamp dust motes
    const steam = createSoftMoteField({
      count: 18,
      center: [5.4, 2.3, -3.5],
      spread: [1.8, 1.6, 1.2],
      colorHex: 0xffe4be,
      size: 0.42,
      opacity: 0.16,
      mode: 'steam',
      seed: 101,
    });
    world.propsGroup.add(steam.points);
    motes.push(steam);

    const streetMotes = createSoftMoteField({
      count: 28,
      center: [1.0, 3.8, -2.5],
      spread: [14, 4.2, 18],
      colorHex: 0xcfe8ff,
      size: 0.16,
      opacity: 0.22,
      mode: 'mote',
      seed: 102,
    });
    world.propsGroup.add(streetMotes.points);
    motes.push(streetMotes);

    // 4. Distant purple atmospheric mist band softening far street buildings
    const mist = createHorizonMistBand(mats, 42, 9, 'purple');
    mist.position.set(-1.0, 4.2, -32.0);
    world.surroundGroup.add(mist);
    mistDrift.push({ mesh: mist, baseX: -1.0, amp: 1.4, speed: 0.12, phase: 0.3 });
  } else if (id === 'rooftop') {
    // 1. Rooftop ventilation elbow pipes & small metal utility toolbox near water tower base
    const ventGroup = new THREE.Group();
    const pipeV = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.05, 6), mats.ductMetal));
    pipeV.position.y = 0.52;
    const pipeH = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.24, 0.28), mats.ductMetal));
    pipeH.position.set(0.14, 1.06, 0);
    ventGroup.add(pipeV, pipeH);
    addContactShadow(ventGroup, mats, 0.65, 0.65, 0.015);
    ventGroup.position.set(-4.6, 0.02, -4.8);
    addProp(ventGroup);

    // Small low-poly toolbox block near pavilion edge
    const toolbox = new THREE.Group();
    const tbBody = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.56, 0.28, 0.28, 0.03), mats.fireRed));
    tbBody.castShadow = true;
    const tbHandle = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.05), mats.metalPole));
    tbHandle.position.y = 0.31;
    toolbox.add(tbBody, tbHandle);
    addContactShadow(toolbox, mats, 0.72, 0.48, 0.014);
    toolbox.position.set(-1.6, 0.02, 2.8);
    toolbox.rotation.y = 0.42;
    addProp(toolbox);

    // 2. Subtle warm dust motes around the hexagonal pavilion string lights
    const roofMotes = createSoftMoteField({
      count: 26,
      center: [1.6, 2.4, -1.6],
      spread: [9.5, 2.8, 9.5],
      colorHex: 0xffd78a,
      size: 0.15,
      opacity: 0.24,
      mode: 'mote',
      seed: 201,
    });
    world.propsGroup.add(roofMotes.points);
    motes.push(roofMotes);

    // 3. Distant skyline slow-breathing aviation beacons
    addBeacon(world.surroundGroup, [-16, 18.2, -38], 0.24, mats.neonMagenta, 1.25, 0.2);
    addBeacon(world.surroundGroup, [18, 22.0, -44], 0.26, mats.neonOrange, 1.05, 2.1);
    addBeacon(world.surroundGroup, [2, 16.5, -52], 0.24, mats.neonCyan, 0.9, 4.0);
  } else if (id === 'canal') {
    // 1. Coiled mooring ropes & lifebuoy on stone quay near bollards
    const rope1 = createCoiledRope(mats);
    rope1.position.set(8.2, 1.66, 4.2);
    addProp(rope1);

    const rope2 = createCoiledRope(mats);
    rope2.position.set(7.9, 1.66, -6.4);
    addProp(rope2);

    const buoy = createLifebuoyBlock(mats);
    buoy.position.set(7.65, 2.38, 1.4);
    buoy.rotation.y = Math.PI / 2;
    addProp(buoy);

    // 2. Low-lying soft canal mist bands gliding slowly over the distant water
    const canalMist = createHorizonMistBand(mats, 34, 5.5, 'cyan');
    canalMist.position.set(-1.5, 1.5, -24.0);
    world.surroundGroup.add(canalMist);
    mistDrift.push({ mesh: canalMist, baseX: -1.5, amp: 1.6, speed: 0.14, phase: 1.0 });

    const lampMotes = createSoftMoteField({
      count: 22,
      center: [3.2, 2.4, -2.0],
      spread: [12, 2.6, 16],
      colorHex: 0xffe0a0,
      size: 0.14,
      opacity: 0.2,
      mode: 'mote',
      seed: 301,
    });
    world.propsGroup.add(lampMotes.points);
    motes.push(lampMotes);
  } else if (id === 'station') {
    // 1. Overhead catenary wire gantry stanchions spanning the rail tracks
    for (const gz of [-14.0, 2.0]) {
      const gantry = new THREE.Group();
      const postL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 6.2, 0.18), mats.metalPole));
      postL.position.set(-7.6, 3.1, gz);
      const beam = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.14, 0.14), mats.metalPole));
      beam.position.set(-3.0, 5.95, gz);
      const wire = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 18), mats.metalPole));
      wire.position.set(-4.2, 5.55, gz - 6);
      gantry.add(postL, beam, wire);
      addSurround(gantry);
    }

    // 2. Subtle warm dust motes drifting under the platform canopy lamps
    const stationMotes = createSoftMoteField({
      count: 28,
      center: [1.6, 3.2, -1.5],
      spread: [6.5, 2.4, 18],
      colorHex: 0xffd594,
      size: 0.14,
      opacity: 0.22,
      mode: 'mote',
      seed: 401,
    });
    world.propsGroup.add(stationMotes.points);
    motes.push(stationMotes);

    // 3. Distant rail haze band
    const railMist = createHorizonMistBand(mats, 38, 8, 'purple');
    railMist.position.set(-2.0, 3.4, -36.0);
    world.surroundGroup.add(railMist);
    mistDrift.push({ mesh: railMist, baseX: -2.0, amp: 1.2, speed: 0.1, phase: 0.5 });
  } else if (id === 'dock') {
    // 1. Safety traffic cones, coiled rope & mounted lifebuoy along industrial quay
    for (const [cx, cz] of [
      [8.2, 6.8],
      [8.7, 6.1],
      [7.8, -11.4],
    ]) {
      const cone = createTrafficCone(mats);
      cone.position.set(cx, 1.66, cz);
      addProp(cone);
    }
    const dockRope = createCoiledRope(mats);
    dockRope.position.set(7.5, 1.66, 2.2);
    addProp(dockRope);

    const dockBuoy = createLifebuoyBlock(mats);
    dockBuoy.position.set(7.35, 2.38, -2.4);
    dockBuoy.rotation.y = Math.PI / 2;
    addProp(dockBuoy);

    // 2. Slow-blinking crane apex warning beacon & distant river mist band
    addBeacon(world.focalGroup, [5.6, 9.6, -5.8], 0.2, mats.neonOrange, 1.5, 0.7);

    const riverMist = createHorizonMistBand(mats, 44, 6.5, 'purple');
    riverMist.position.set(-2.0, 1.8, -28.0);
    world.surroundGroup.add(riverMist);
    mistDrift.push({ mesh: riverMist, baseX: -2.0, amp: 1.8, speed: 0.11, phase: 2.2 });
  } else if (id === 'skybar') {
    // 1. Slim perimeter windbreak glass dividers along terrace edge + warm table candle dots
    for (let i = -3; i <= 3; i++) {
      const divider = tagMesh(
        new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 0.05), mats.glassPaleBlue),
      );
      divider.position.set(i * 2.2, 1.38, -5.65);
      world.focalGroup.add(divider);
    }

    // Tiny warm ambient candle dots on seating tables
    for (const [cx, cy, cz] of [
      [-3.1, 1.08, 2.6],
      [-0.4, 1.08, 3.2],
      [2.6, 1.08, 2.2],
    ]) {
      const candle = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.12, 6), mats.neonYellow), {
        isEmissive: true,
      });
      candle.position.set(cx, cy, cz);
      addProp(candle);
    }

    // 2. High-altitude gentle warm terrace dust motes & distant skyline blinking beacons
    const skyMotes = createSoftMoteField({
      count: 24,
      center: [0.5, 2.2, -0.5],
      spread: [11, 2.6, 10],
      colorHex: 0xffd2a6,
      size: 0.14,
      opacity: 0.22,
      mode: 'mote',
      seed: 601,
    });
    world.propsGroup.add(skyMotes.points);
    motes.push(skyMotes);

    addBeacon(world.surroundGroup, [-22, 14.5, -42], 0.28, mats.neonMagenta, 1.15, 0.4);
    addBeacon(world.surroundGroup, [20, 18.0, -46], 0.28, mats.neonOrange, 1.35, 1.9);
    addBeacon(world.surroundGroup, [-4, 12.0, -54], 0.26, mats.neonCyan, 0.95, 3.4);
  } else if (id === 'garage') {
    // 1. Pure geometric painted chevron turn-arrow color blocks on the central driving lane (NO text!)
    for (const az of [5.5, -4.5, -14.5]) {
      const chevGroup = new THREE.Group();
      const legL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.015, 1.05), mats.crosswalk));
      legL.position.set(-0.34, 0.01, 0);
      legL.rotation.y = 0.58;
      const legR = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.015, 1.05), mats.crosswalk));
      legR.position.set(0.34, 0.01, 0);
      legR.rotation.y = -0.58;
      chevGroup.add(legL, legR);
      chevGroup.position.set(0, 0.008, az);
      addGround(chevGroup);
    }

    // 2. Wall/column-mounted convex traffic mirrors at turning lane & exit ramp corner
    const mirrorA = createConvexMirror(mats);
    mirrorA.position.set(-4.6, 2.55, -8.0);
    mirrorA.rotation.y = 0.65;
    addFocal(mirrorA);

    const mirrorB = createConvexMirror(mats);
    mirrorB.position.set(4.6, 2.55, -16.0);
    mirrorB.rotation.y = -0.65;
    addFocal(mirrorB);

    // 3. Safety traffic cones near the foreground barrier & corner utility area
    for (const [cx, cz] of [
      [5.4, 7.2],
      [6.2, 6.4],
      [-5.6, -2.4],
    ]) {
      const cone = createTrafficCone(mats);
      cone.position.set(cx, 0.0, cz);
      addProp(cone);
    }

    // 4. Subtle overhead cold-white light-dust motes & gentle exit indicator pulse
    const garageMotes = createSoftMoteField({
      count: 24,
      center: [0, 2.2, -4.0],
      spread: [12, 2.4, 24],
      colorHex: 0xd4e6ff,
      size: 0.11,
      opacity: 0.16,
      mode: 'mote',
      seed: 701,
    });
    world.propsGroup.add(garageMotes.points);
    motes.push(garageMotes);

    addBeacon(world.focalGroup, [4.6, 3.15, -16.4], 0.12, mats.neonTeal, 1.6, 0.5);
  } else if (id === 'village') {
    // 1. Stacked firewood beside terraced cottages + coiled rope on wooden boardwalk + lakeside reed clumps
    for (const [fx, fy, fz, rot] of [
      [6.2, 1.26, 2.8, 0.3],
      [10.4, 2.86, -4.6, -0.2],
    ]) {
      const stack = createFirewoodStack(mats);
      stack.position.set(fx, fy, fz);
      stack.rotation.y = rot;
      addProp(stack);
    }

    const shoreRope = createCoiledRope(mats);
    shoreRope.position.set(-0.6, 1.32, 6.4);
    addProp(shoreRope);

    // Lakeside faceted reed stalks gently swaying near the embankment waterline
    for (const [rx, rz, ph] of [
      [-3.8, 4.6, 0.2],
      [-4.2, -1.8, 1.4],
      [-3.4, -8.2, 2.7],
    ]) {
      const reedClump = new THREE.Group();
      reedClump.userData.isDynamic = true;
      for (let k = 0; k < 4; k++) {
        const stalk = tagMesh(
          new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.95 + (k % 2) * 0.28, 4), mats.shrubDark),
        );
        stalk.position.set((k - 1.5) * 0.14, 0.45, (k % 2) * 0.12);
        stalk.rotation.z = (k - 1.5) * 0.08;
        reedClump.add(stalk);
      }
      reedClump.position.set(rx, 0.05, rz);
      world.propsGroup.add(reedClump);
      swayObjects.push({ obj: reedClump, amp: 0.06, speed: 1.35, phase: ph });
    }

    // 2. Soft golden fireflies drifting over the lakeside garden plots & boardwalk
    const fireflies = createSoftMoteField({
      count: 34,
      center: [3.2, 2.6, 0.8],
      spread: [16, 3.2, 18],
      colorHex: 0xffe278,
      size: 0.22,
      opacity: 0.42,
      mode: 'firefly',
      seed: 801,
    });
    world.propsGroup.add(fireflies.points);
    motes.push(fireflies);

    // Gentle rising hearth smoke wisp from an upper hillside cottage chimney
    const chimneySmoke = createSoftMoteField({
      count: 14,
      center: [12.0, 7.6, -7.2],
      spread: [0.9, 3.2, 0.9],
      colorHex: 0xc2cce8,
      size: 0.56,
      opacity: 0.13,
      mode: 'steam',
      seed: 802,
    });
    world.propsGroup.add(chimneySmoke.points);
    motes.push(chimneySmoke);

    // Soft distant valley mist over the opposite lake shore
    const lakeMist = createHorizonMistBand(mats, 68, 8.5, 'purple');
    lakeMist.position.set(-14.0, 2.6, -42.0);
    world.surroundGroup.add(lakeMist);
    mistDrift.push({ mesh: lakeMist, baseX: -14.0, amp: 2.2, speed: 0.09, phase: 0.8 });
  } else if (id === 'konbini') {
    // 1. Rooftop AC condenser units & slim ventilation hood on the corner convenience store
    const roofAc = new THREE.Group();
    const ac1 = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.4, 0.72, 0.92, 0.06), mats.ductMetal));
    ac1.position.set(-1.6, 0, -0.8);
    const ac2 = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.15, 0.64, 0.84, 0.06), mats.wallDarkC));
    ac2.position.set(0.6, 0, -1.2);
    const vent = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.85, 6), mats.metalPole));
    vent.position.set(2.4, 0.42, -0.6);
    roofAc.add(ac1, ac2, vent);
    roofAc.position.set(4.8, 4.42, -4.8);
    addFocal(roofAc);

    // 2. Pair of curb recycling / trash bins & storm drain by the rainy sidewalk edge
    for (const [bx, bz, mat] of [
      [-1.1, 1.8, mats.containerTeal],
      [-0.35, 1.8, mats.wallDarkC],
    ] as Array<[number, number, THREE.MeshStandardMaterial]>) {
      const bin = new THREE.Group();
      const body = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.54, 0.84, 0.48, 0.04), mat));
      body.castShadow = true;
      const hood = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.52), mats.metalPole));
      hood.position.y = 0.86;
      bin.add(body, hood);
      addContactShadow(bin, mats, 0.76, 0.7, 0.012);
      bin.position.set(bx, 0.22, bz);
      addProp(bin);
    }

    const drain = createCurbDrain(mats);
    drain.position.set(-2.6, 0.01, 4.4);
    addGround(drain);

    // 3. Rainy street mist band receding down the wet corner street
    const rainMist = createHorizonMistBand(mats, 48, 9.5, 'cyan');
    rainMist.position.set(-6.0, 4.2, -32.0);
    world.surroundGroup.add(rainMist);
    mistDrift.push({ mesh: rainMist, baseX: -6.0, amp: 1.6, speed: 0.15, phase: 1.4 });
  } else if (id === 'boardwalk') {
    // 1. Diagonal timber cross-bracing under boardwalk pilings + railing lifebuoys + coiled mooring ropes
    for (const bz of [4.0, -8.0, -20.0]) {
      const brace = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.12, 0.12), mats.woodBrown));
      brace.position.set(0, 1.05, bz);
      brace.rotation.z = 0.24;
      addGround(brace);
    }

    for (const [lx, lz, rot] of [
      [-2.94, 4.2, Math.PI / 2],
      [2.94, -15.4, Math.PI / 2],
      [-2.94, -29.8, Math.PI / 2],
    ]) {
      const buoy = createLifebuoyBlock(mats);
      buoy.position.set(lx, 2.58, lz);
      buoy.rotation.y = rot;
      addProp(buoy);
    }

    const pierRope = createCoiledRope(mats);
    pierRope.position.set(-2.05, 2.01, 10.6);
    addProp(pierRope);

    // 2. Distant blinking harbor channel buoys on the sea + sea-horizon mist strip
    addBeacon(world.surroundGroup, [-22, 0.85, -48], 0.24, mats.neonOrange, 1.4, 0.3);
    addBeacon(world.surroundGroup, [26, 0.85, -56], 0.24, mats.neonTeal, 1.2, 2.0);

    const seaMist = createHorizonMistBand(mats, 96, 8.0, 'purple');
    seaMist.position.set(0, 3.2, -78.0);
    world.surroundGroup.add(seaMist);
    mistDrift.push({ mesh: seaMist, baseX: 0, amp: 2.8, speed: 0.08, phase: 0.4 });

    // Subtle warm motes drifting around the walkway lanterns
    const pierMotes = createSoftMoteField({
      count: 24,
      center: [0, 6.2, -10.0],
      spread: [7.5, 2.6, 26],
      colorHex: 0xffe296,
      size: 0.16,
      opacity: 0.22,
      mode: 'mote',
      seed: 1001,
    });
    world.propsGroup.add(pierMotes.points);
    motes.push(pierMotes);
  } else if (id === 'cinema') {
    // 1. Draped velvet-style queue cords between queue rail posts + subtle curb tree planters along street
    for (const side of [-1, 1]) {
      const qx = side * 1.45;
      const cordCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(qx, 1.15, -2.15),
        new THREE.Vector3(qx, 0.92, -1.0),
        new THREE.Vector3(qx, 0.98, 0.15),
      );
      addFocal(tagMesh(new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 8, 0.025, 4, false), mats.fireRed)));
    }

    // Small faceted sidewalk planter boxes flanking the outer cinema plaza
    for (const px of [-10.8, 10.8]) {
      const planter = new THREE.Group();
      const box = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.25, 0.56, 1.25, 0.05), mats.stoneEmbankmentDark));
      box.castShadow = true;
      const foliage = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), mats.shrubDark));
      foliage.position.y = 0.98;
      foliage.castShadow = true;
      planter.add(box, foliage);
      addContactShadow(planter, mats, 1.5, 1.5, 0.014);
      planter.position.set(px, 0.36, 4.1);
      addProp(planter);
    }

    // 2. Warm marquee & lobby dust motes + soft curving street mist
    const cinemaMotes = createSoftMoteField({
      count: 26,
      center: [0, 3.6, -0.5],
      spread: [12, 3.2, 10],
      colorHex: 0xffd699,
      size: 0.15,
      opacity: 0.24,
      mode: 'mote',
      seed: 1101,
    });
    world.propsGroup.add(cinemaMotes.points);
    motes.push(cinemaMotes);

    const streetMist = createHorizonMistBand(mats, 52, 9.0, 'magenta');
    streetMist.position.set(0, 4.2, -26.0);
    world.surroundGroup.add(streetMist);
    mistDrift.push({ mesh: streetMist, baseX: 0, amp: 1.5, speed: 0.1, phase: 1.1 });
  } else if (id === 'gasstation') {
    // 1. Highway roadside reflector posts receding into the rural night haze on both sides
    for (const hx of [-38, -28, -19, 18, 27, 36, 46]) {
      const post = new THREE.Group();
      const stem = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.88, 0.08), mats.concreteLight));
      stem.position.y = 0.44;
      const reflector = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.1), mats.safetyYellow), {
        isEmissive: true,
      });
      reflector.position.y = 0.78;
      post.add(stem, reflector);
      post.position.set(hx, 0.02, 13.45);
      addSurround(post);
    }

    // 2. Air/water service box beside the convenience store + overhead canopy under-soffit structural ribs
    const airWater = createServiceKioskBox(mats);
    airWater.position.set(9.4, 0.1, -8.2);
    airWater.rotation.y = -0.3;
    addProp(airWater);

    for (const rx of [-5.2, -2.6, 0, 2.6, 5.2]) {
      const rib = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 6.4), mats.metalPole));
      rib.position.set(0.2 + rx, 4.38, -1.4);
      addFocal(rib);
    }

    // 3. Subtle warm moth/dust motes drifting gently around the under-canopy lamps + rural horizon mist
    const canopyMotes = createSoftMoteField({
      count: 26,
      center: [0.2, 3.3, -1.4],
      spread: [11, 1.8, 5.5],
      colorHex: 0xfff0d0,
      size: 0.14,
      opacity: 0.24,
      mode: 'mote',
      seed: 1201,
    });
    world.propsGroup.add(canopyMotes.points);
    motes.push(canopyMotes);

    const highwayMist = createHorizonMistBand(mats, 88, 8.5, 'purple');
    highwayMist.position.set(0, 3.6, -42.0);
    world.surroundGroup.add(highwayMist);
    mistDrift.push({ mesh: highwayMist, baseX: 0, amp: 2.2, speed: 0.09, phase: 0.6 });
  } else if (id === 'courtyard') {
    // Subtle campus firefly/dust motes & distant campus horizon haze
    const campusMotes = createSoftMoteField({
      count: 26,
      center: [-1.5, 3.0, -4.0],
      spread: [16, 3.2, 18],
      colorHex: 0xffd992,
      size: 0.15,
      opacity: 0.22,
      mode: 'mote',
      seed: 1301,
    });
    world.propsGroup.add(campusMotes.points);
    motes.push(campusMotes);

    const campusMist = createHorizonMistBand(mats, 58, 9.0, 'purple');
    campusMist.position.set(0, 4.6, -32.0);
    world.surroundGroup.add(campusMist);
    mistDrift.push({ mesh: campusMist, baseX: 0, amp: 1.8, speed: 0.09, phase: 0.4 });
  } else if (id === 'riverside') {
    // Coiled rope on riverside boardwalk + swaying riverside reeds + fireflies + river mist
    const rope = createCoiledRope(mats);
    rope.position.set(4.1, 0.72, -2.1);
    addProp(rope);

    for (const [rx, rz, ph] of [
      [4.2, 6.2, 0.3],
      [4.8, -11.5, 1.5],
      [3.6, -21.0, 2.6],
    ]) {
      const reedClump = new THREE.Group();
      reedClump.userData.isDynamic = true;
      for (let k = 0; k < 4; k++) {
        const stalk = tagMesh(
          new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.92 + (k % 2) * 0.26, 4), mats.shrubDark),
        );
        stalk.position.set((k - 1.5) * 0.14, 0.44, (k % 2) * 0.12);
        stalk.rotation.z = (k - 1.5) * 0.08;
        reedClump.add(stalk);
      }
      reedClump.position.set(rx, 0.06, rz);
      world.propsGroup.add(reedClump);
      swayObjects.push({ obj: reedClump, amp: 0.06, speed: 1.3, phase: ph });
    }

    const parkFireflies = createSoftMoteField({
      count: 30,
      center: [-3.5, 2.8, -4.0],
      spread: [14, 2.8, 22],
      colorHex: 0xffe484,
      size: 0.2,
      opacity: 0.36,
      mode: 'firefly',
      seed: 1401,
    });
    world.propsGroup.add(parkFireflies.points);
    motes.push(parkFireflies);

    const riverMist = createHorizonMistBand(mats, 56, 7.2, 'cyan');
    riverMist.position.set(14.0, 2.4, -34.0);
    world.surroundGroup.add(riverMist);
    mistDrift.push({ mesh: riverMist, baseX: 14.0, amp: 2.0, speed: 0.1, phase: 1.2 });
  } else if (id === 'overpass') {
    // Distant skyline aviation beacons, city haze & soft street motes
    addBeacon(world.surroundGroup, [-16, 26.8, -52], 0.28, mats.neonMagenta, 1.15, 0.3);
    addBeacon(world.surroundGroup, [2, 28.8, -58], 0.28, mats.neonOrange, 1.35, 1.8);
    addBeacon(world.surroundGroup, [18, 21.8, -50], 0.26, mats.neonCyan, 0.95, 3.1);

    const bridgeMotes = createSoftMoteField({
      count: 26,
      center: [0, 6.2, -1.5],
      spread: [18, 3.0, 12],
      colorHex: 0xffe0b0,
      size: 0.14,
      opacity: 0.2,
      mode: 'mote',
      seed: 1501,
    });
    world.propsGroup.add(bridgeMotes.points);
    motes.push(bridgeMotes);

    const avenueMist = createHorizonMistBand(mats, 58, 9.5, 'purple');
    avenueMist.position.set(0, 4.8, -44.0);
    world.surroundGroup.add(avenueMist);
    mistDrift.push({ mesh: avenueMist, baseX: 0, amp: 1.6, speed: 0.1, phase: 0.9 });
  } else if (id === 'library') {
    // Soft warm floating dust motes illuminated by library pendant lamps
    const dustMotes = createSoftMoteField({
      count: 34,
      center: [0, 2.4, -4.5],
      spread: [10, 2.8, 22],
      colorHex: 0xffe4a8,
      size: 0.12,
      opacity: 0.24,
      mode: 'mote',
      seed: 1601,
    });
    world.propsGroup.add(dustMotes.points);
    motes.push(dustMotes);
  } else if (id === 'terminal') {
    // Safety cones at bay edge, gentle bay indicator beacon, terminal dust motes & lane mist
    for (const [cx, cz] of [
      [-1.0, 11.4],
      [4.2, 11.8],
    ]) {
      const cone = createTrafficCone(mats);
      cone.position.set(cx, 0.0, cz);
      addProp(cone);
    }

    addBeacon(world.focalGroup, [-1.3, 4.95, 8.0], 0.12, mats.neonCyan, 1.5, 0.4);

    const termMotes = createSoftMoteField({
      count: 26,
      center: [0.5, 3.2, -6.0],
      spread: [12, 2.6, 24],
      colorHex: 0xffe2a8,
      size: 0.14,
      opacity: 0.2,
      mode: 'mote',
      seed: 1701,
    });
    world.propsGroup.add(termMotes.points);
    motes.push(termMotes);

    const laneMist = createHorizonMistBand(mats, 64, 8.5, 'purple');
    laneMist.position.set(2.0, 3.8, -42.0);
    world.surroundGroup.add(laneMist);
    mistDrift.push({ mesh: laneMist, baseX: 2.0, amp: 1.8, speed: 0.09, phase: 1.5 });
  } else if (id === 'market') {
    // Warm market bulb dust motes & thin mist at the distant plaza edge
    const marketMotes = createSoftMoteField({
      count: 30,
      center: [0, 2.6, -4.5],
      spread: [12, 2.4, 24],
      colorHex: 0xffd890,
      size: 0.15,
      opacity: 0.25,
      mode: 'mote',
      seed: 1801,
    });
    world.propsGroup.add(marketMotes.points);
    motes.push(marketMotes);

    const plazaMist = createHorizonMistBand(mats, 58, 7.8, 'magenta');
    plazaMist.position.set(0, 3.6, -32.0);
    world.surroundGroup.add(plazaMist);
    mistDrift.push({ mesh: plazaMist, baseX: 0, amp: 1.6, speed: 0.1, phase: 0.7 });
  }

  // Universal subtle human-scale storytelling micro-details across all 18 scenes
  applyUniversalMicroDetails(id, mats, addProp, addGround);

  // Protect animated mist bands & swaying foliage from static overlay/solid batching
  for (let i = 0; i < mistDrift.length; i++) {
    mistDrift[i].mesh.userData.isDynamic = true;
  }
  for (let i = 0; i < swayObjects.length; i++) {
    swayObjects[i].obj.userData.isDynamic = true;
  }

  // Pre-cache outdoor sky cloud meshes once so per-frame drift avoids instanceof scanning
  const cloudMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < world.skyGroup.children.length; i++) {
    const child = world.skyGroup.children[i];
    if (child instanceof THREE.Mesh && child.material === mats.cloudBlock) {
      cloudMeshes.push(child);
    }
  }

  // Register newly added static props into the wireframe layer groups BEFORE wireframe batching merges them
  if (addedProps.length > 0) {
    appendStaticWireframesToLayer(addedProps, world.wireframeGroup, 'props', mats.wireframeLine);
  }
  if (addedFocal.length > 0) {
    appendStaticWireframesToLayer(addedFocal, world.wireframeGroup, 'focal', mats.wireframeLine);
  }
  if (addedGround.length > 0) {
    appendStaticWireframesToLayer(addedGround, world.wireframeGroup, 'ground', mats.wireframeLine);
  }
  if (addedSurround.length > 0) {
    appendStaticWireframesToLayer(addedSurround, world.wireframeGroup, 'surround', mats.wireframeLine);
  }

  // Unified zero-GC extra micro-life update callback
  return (dt: number, elapsed: number) => {
    // 0. Themed micro-life acts (pacing figures, bobbing boats, swaying lantern strings, …)
    miniLifeUpdate(dt, elapsed);
    v21ShowcaseUpdate(dt, elapsed);

    // 0b. Live basketball match on the courtyard court
    for (let i = 0; i < basketballHandles.length; i++) {
      basketballHandles[i].update(dt, elapsed);
    }

    // 1. Slow natural sky cloud drift across all outdoor scenes (cached array, zero instanceof)
    for (let i = 0; i < cloudMeshes.length; i++) {
      const cloud = cloudMeshes[i];
      cloud.position.x += dt * (0.28 + (i % 3) * 0.08);
      if (cloud.position.x > 78) {
        cloud.position.x = -78;
      }
    }

    // 2. Soft dust motes / fireflies / rising kiosk & chimney steam
    for (let i = 0; i < motes.length; i++) {
      motes[i].update(elapsed);
    }

    // 3. Slow aviation / buoy / exit beacons
    for (let i = 0; i < beacons.length; i++) {
      const b = beacons[i];
      const wave = 0.5 + 0.5 * Math.sin(elapsed * b.speed + b.phase);
      const sc = b.minScale + (b.maxScale - b.minScale) * wave;
      b.mesh.scale.setScalar(sc);
    }

    // 4. Gentle lakeside reed / foliage breeze sway
    for (let i = 0; i < swayObjects.length; i++) {
      const sw = swayObjects[i];
      sw.obj.rotation.z = Math.sin(elapsed * sw.speed + sw.phase) * sw.amp;
      sw.obj.rotation.x = Math.cos(elapsed * sw.speed * 0.78 + sw.phase) * sw.amp * 0.5;
    }

    // 5. Barely-perceptible mist horizon drift
    for (let i = 0; i < mistDrift.length; i++) {
      const m = mistDrift[i];
      m.mesh.position.x = m.baseX + Math.sin(elapsed * m.speed + m.phase) * m.amp;
    }
  };
}
