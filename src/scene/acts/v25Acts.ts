import * as THREE from 'three';
import { SceneMaterialLibrary } from '../materials';
import { ActHandle } from './actHandle';
import {
  createAutonomousDroneDock,
  createCyberNightMarketStall,
  createCyberPoliceHoverbike,
  createHoloBillboardTower,
  createHorrorServerRackWall,
} from '../sculptedPropsV25';
import {
  computeDroneDockCycleState,
  computeHoloBillboardSweepState,
  computeHorrorServerBlinkState,
  computeHoverbikePatrolState,
  computeNightMarketSteamState,
} from './v25ActsPhase';

/**
 * 1. Cyber Police Hoverbike Patrol Act (警用懸浮重機巡弋與紅藍爆閃)
 */
export function createHoverbikePatrolAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  patrolSpan = 4.2,
  phase = 0,
  scale = 1,
): ActHandle {
  const rig = createCyberPoliceHoverbike(mats);
  rig.group.position.set(x, y, z);
  rig.group.rotation.y = rotY;
  rig.group.scale.setScalar(scale);

  return {
    group: rig.group,
    update(_dt: number, elapsed: number) {
      const s = computeHoverbikePatrolState(elapsed, patrolSpan, phase);
      rig.bikeRoot.position.z = s.offsetZ;
      rig.bikeRoot.position.y = 0.56 + s.hoverY;
      rig.bikeRoot.rotation.z = s.bankRad;
      rig.beaconRed.scale.setScalar(s.redScale);
      rig.beaconBlue.scale.setScalar(s.blueScale);
      rig.thrusterGlow.scale.set(1, 1, 0.9 + Math.abs(s.bankRad) * 1.4);
    },
  };
}

/**
 * 2. Autonomous Drone Dock Takeoff/Landing Cycle Act (無人機停機塢起降循環)
 */
export function createDroneDockCycleAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  maxHeight = 2.4,
  phase = 0,
  scale = 1,
): ActHandle {
  const rig = createAutonomousDroneDock(mats);
  rig.group.position.set(x, y, z);
  rig.group.rotation.y = rotY;
  rig.group.scale.setScalar(scale);

  return {
    group: rig.group,
    update(_dt: number, elapsed: number) {
      const s = computeDroneDockCycleState(elapsed, maxHeight, phase);
      rig.droneRoot.position.y = 0.62 + s.liftY;
      rig.padHalo.scale.setScalar(s.padScale);
      for (const rotor of rig.rotors) {
        rotor.rotation.y = s.rotorAngle;
      }
    },
  };
}

/**
 * 3. Giant Hologram Billboard Tower Sweep Act (全息廣告塔光環掃描)
 */
export function createHoloBillboardSweepAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  phase = 0,
  scale = 1,
): ActHandle {
  const rig = createHoloBillboardTower(mats);
  rig.group.position.set(x, y, z);
  rig.group.rotation.y = rotY;
  rig.group.scale.setScalar(scale);

  return {
    group: rig.group,
    update(_dt: number, elapsed: number) {
      const s = computeHoloBillboardSweepState(elapsed, phase);
      rig.orbitRingA.rotation.y = s.ringAYaw;
      rig.orbitRingB.rotation.y = s.ringBYaw;
      rig.scanBar.position.y = 5.2 + s.scanOffsetY;
    },
  };
}

/**
 * 4. Cyber Night Market Stall Steam & Lantern Sway Act (賽博大排檔鍋氣與燈籠微擺)
 */
export function createNightMarketSteamAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  phase = 0,
  scale = 1,
): ActHandle {
  const rig = createCyberNightMarketStall(mats);
  rig.group.position.set(x, y, z);
  rig.group.rotation.y = rotY;
  rig.group.scale.setScalar(scale);

  return {
    group: rig.group,
    update(_dt: number, elapsed: number) {
      const s = computeNightMarketSteamState(elapsed, phase);
      for (let i = 0; i < rig.steamPlumes.length; i++) {
        rig.steamPlumes[i].position.y = 1.38 + s.plumeOffsetsY[i];
        rig.steamPlumes[i].scale.setScalar(s.plumeScales[i]);
      }
      for (let i = 0; i < rig.lanterns.length; i++) {
        rig.lanterns[i].rotation.z = s.lanternSwayRad * (i % 2 === 0 ? 1 : -0.85);
      }
    },
  };
}

/**
 * 5. Z-Series Abandoned Tape Server Rack Blink Act (廢棄磁帶機房磁帶輪轉與錯誤燈)
 */
export function createHorrorServerBlinkAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  phase = 0,
  scale = 1,
): ActHandle {
  const rig = createHorrorServerRackWall(mats);
  rig.group.position.set(x, y, z);
  rig.group.rotation.y = rotY;
  rig.group.scale.setScalar(scale);

  return {
    group: rig.group,
    update(_dt: number, elapsed: number) {
      const s = computeHorrorServerBlinkState(elapsed, rig.statusLeds.length, phase);
      rig.reelLeft.rotation.z = s.reelAngle;
      rig.reelRight.rotation.z = -s.reelAngle * 0.85;
      for (let i = 0; i < rig.statusLeds.length; i++) {
        rig.statusLeds[i].scale.setScalar(s.ledScales[i] ?? 1);
      }
    },
  };
}
