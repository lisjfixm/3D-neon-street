import * as THREE from 'three';
import { SceneMaterialLibrary } from '../materials';
import { ActHandle } from './actHandle';
import {
  createCyberHoverTaxi,
  createCyberPoliceKobanBox,
  createElevatedMonorailCar,
  createHorrorCryoStasisChamber,
  createRooftopHelipadBeacon,
} from '../sculptedPropsV23';
import {
  computeCryoPulseState,
  computeHelipadChaseIndex,
  computeHoverTaxiMotion,
  computeKobanGlobeYaw,
  computeMonorailShuttleOffset,
} from './v23ActsPhase';

/**
 * 1. Hover-Taxi VTOL Patrol Act (v2.3) — Gentle hover bob, subtle roll & pulsing thruster nozzles.
 */
export function createHoverTaxiPatrolAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  seed = 0,
): ActHandle {
  const rig = createCyberHoverTaxi(mats);
  rig.group.position.set(x, y, z);
  rig.group.rotation.y = rotY;
  const baseY = rig.bodyRoot.position.y;

  return {
    group: rig.group,
    update: (_dt, elapsed) => {
      const m = computeHoverTaxiMotion(elapsed, seed);
      rig.bodyRoot.position.y = baseY + m.bobY;
      rig.bodyRoot.rotation.z = m.rollRad;
      for (let i = 0; i < rig.thrusterGlows.length; i++) {
        rig.thrusterGlows[i].scale.set(1, m.thrusterScale, 1);
      }
    },
  };
}

/**
 * 2. Elevated Monorail Shuttle Act (v2.3) — Smooth bidirectional transit car gliding on elevated axis.
 */
export function createMonorailShuttleAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  halfSpan = 12,
  seed = 0,
): ActHandle {
  const group = new THREE.Group();
  group.name = 'v23MonorailShuttleAct';
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const car = createElevatedMonorailCar(mats);
  group.add(car);

  return {
    group,
    update: (_dt, elapsed) => {
      car.position.z = computeMonorailShuttleOffset(elapsed, halfSpan, 20, seed);
    },
  };
}

/**
 * 3. Rooftop Helipad Beacon Chase Act (v2.3) — Sequential chasing approach lights + swaying windsock.
 */
export function createHelipadBeaconPulseAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  scale = 1,
): ActHandle {
  const rig = createRooftopHelipadBeacon(mats);
  rig.group.position.set(x, y, z);
  rig.group.rotation.y = rotY;
  rig.group.scale.setScalar(scale);

  return {
    group: rig.group,
    update: (_dt, elapsed) => {
      const activeIdx = computeHelipadChaseIndex(elapsed, rig.perimeterLights.length, 5);
      for (let i = 0; i < rig.perimeterLights.length; i++) {
        const isLit = i === activeIdx || i === (activeIdx + 4) % rig.perimeterLights.length;
        const s = isLit ? 1.45 : 0.72;
        rig.perimeterLights[i].scale.setScalar(s);
      }
      rig.windsockPivot.rotation.y = Math.sin(elapsed * 1.35) * 0.42;
      rig.windsockPivot.rotation.z = -0.12 + Math.sin(elapsed * 3.1) * 0.08;
    },
  };
}

/**
 * 4. Cyber Police Koban Globe Act (v2.3) — Rotating crimson patrol globe on neighborhood koban booth.
 */
export function createCyberKobanGlobeAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  seed = 0,
): ActHandle {
  const rig = createCyberPoliceKobanBox(mats);
  rig.group.position.set(x, y, z);
  rig.group.rotation.y = rotY;

  return {
    group: rig.group,
    update: (_dt, elapsed) => {
      rig.globePivot.rotation.y = computeKobanGlobeYaw(elapsed, 4.4, seed);
    },
  };
}

/**
 * 5. Z-Series Horror Cryo Stasis Pulse Act (v2.3) — Vertical bio-scanner ring & vital-sign flicker.
 */
export function createHorrorCryoPulseAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  scale = 0.86,
  seed = 0,
): ActHandle {
  const rig = createHorrorCryoStasisChamber(mats);
  rig.group.position.set(x, y, z);
  rig.group.rotation.y = rotY;
  rig.group.scale.setScalar(scale);

  return {
    group: rig.group,
    update: (_dt, elapsed) => {
      const st = computeCryoPulseState(elapsed, seed);
      rig.scanRing.position.y = st.scanY;
      rig.statusLamp.scale.set(1, st.lampScale, 1);
    },
  };
}
