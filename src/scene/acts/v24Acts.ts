import { SceneMaterialLibrary } from '../materials';
import { ActHandle } from './actHandle';
import {
  createAutonomousDeliveryBot,
  createCyberChargingTotem,
  createCyberTramCar,
  createFloatingHologramKoiGate,
  createHorrorObservationConsole,
} from '../sculptedPropsV24';
import {
  computeChargingBarPulse,
  computeDeliveryBotPatrolState,
  computeHoloKoiSwimState,
  computeHorrorConsoleState,
  computeTramGlideOffset,
} from './v24ActsPhase';

/**
 * 1. Double-Decker Cyber Neon Tram Glide Act (v2.4)
 */
export function createCyberTramGlideAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  travelSpan = 10,
  seed = 0,
  scale = 1,
): ActHandle {
  const rig = createCyberTramCar(mats);
  rig.group.position.set(x, y, z);
  rig.group.rotation.y = rotY;
  rig.group.scale.setScalar(scale);

  return {
    group: rig.group,
    update: (_dt, elapsed) => {
      const m = computeTramGlideOffset(elapsed, travelSpan, seed);
      rig.bodyRoot.position.z = m.offset;
      rig.sparkGlow.scale.setScalar(m.sparkScale);
    },
  };
}

/**
 * 2. Floating Hologram Koi Archway Orbit Act (v2.4)
 */
export function createHoloKoiOrbitAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  seed = 0,
  scale = 1,
): ActHandle {
  const rig = createFloatingHologramKoiGate(mats);
  rig.group.position.set(x, y, z);
  rig.group.rotation.y = rotY;
  rig.group.scale.setScalar(scale);

  return {
    group: rig.group,
    update: (_dt, elapsed) => {
      const s = computeHoloKoiSwimState(elapsed, seed);
      rig.koiGroup.position.set(s.x, 2.55 + s.y, s.z);
      rig.koiGroup.rotation.y = s.yawRad;
      rig.tailPivot.rotation.y = s.tailYawRad;
      rig.rippleRing.scale.setScalar(s.rippleScale);
    },
  };
}

/**
 * 3. Six-Wheel Autonomous Delivery Bot Patrol Act (v2.4)
 */
export function createDeliveryBotPatrolAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  patrolDist = 4.5,
  seed = 0,
  scale = 1,
): ActHandle {
  const rig = createAutonomousDeliveryBot(mats);
  rig.group.position.set(x, y, z);
  rig.group.rotation.y = rotY;
  rig.group.scale.setScalar(scale);

  return {
    group: rig.group,
    update: (_dt, elapsed) => {
      const st = computeDeliveryBotPatrolState(elapsed, patrolDist, seed);
      rig.bodyRoot.position.z = st.offset;
      rig.bodyRoot.rotation.y = st.facingForward ? 0 : Math.PI;
      rig.lidarTurret.rotation.y = st.lidarYawRad;
      for (let i = 0; i < rig.wheels.length; i++) {
        rig.wheels[i].rotation.x = st.wheelAngleRad;
      }
    },
  };
}

/**
 * 4. Cyber Charging Totem Pulse Act (v2.4)
 */
export function createChargingTotemPulseAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  seed = 0,
  scale = 1,
): ActHandle {
  const rig = createCyberChargingTotem(mats);
  rig.group.position.set(x, y, z);
  rig.group.rotation.y = rotY;
  rig.group.scale.setScalar(scale);

  return {
    group: rig.group,
    update: (_dt, elapsed) => {
      const hScale = computeChargingBarPulse(elapsed, seed);
      for (let i = 0; i < rig.energyBars.length; i++) {
        rig.energyBars[i].scale.set(1, hScale, 1);
      }
    },
  };
}

/**
 * 5. Z-Series Horror Observation Console Strobe & Tape Reel Act (v2.4)
 */
export function createHorrorConsoleStrobeAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  seed = 0,
  scale = 1,
): ActHandle {
  const rig = createHorrorObservationConsole(mats);
  rig.group.position.set(x, y, z);
  rig.group.rotation.y = rotY;
  rig.group.scale.setScalar(scale);

  return {
    group: rig.group,
    update: (_dt, elapsed) => {
      const st = computeHorrorConsoleState(elapsed, seed);
      rig.leftReel.rotation.z = st.reelAngleRad;
      rig.rightReel.rotation.z = st.reelAngleRad * 1.15;
      rig.strobeBulb.scale.setScalar(st.strobeScale);
    },
  };
}
