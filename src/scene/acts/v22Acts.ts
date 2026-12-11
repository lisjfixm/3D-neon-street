import * as THREE from 'three';
import { ActHandle } from './actHandle';
import { SceneMaterialLibrary } from '../materials';
import {
  createHarborNavigationBuoy,
  createHoloBillboardTower,
  createRooftopSatelliteDish,
} from '../sculptedPropsV22';
import {
  computeBuoyWaveState,
  computeEmergencyBeaconAngle,
  computeHoloFloatState,
  computeRadarSweepAngle,
} from './v22ActsPhase';

/** 1. Animated Holographic Billboard Tower Act */
export function createHoloBillboardAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  accent: 'cyan' | 'magenta' | 'amber' = 'cyan',
  seed = 0,
): ActHandle {
  const { group, holoRing, holoCore } = createHoloBillboardTower(mats, accent);
  group.position.set(x, y, z);
  const baseRingY = holoRing.position.y;
  const baseCoreY = holoCore.position.y;

  return {
    group,
    update: (_dt, elapsed) => {
      const st = computeHoloFloatState(elapsed, seed);
      holoRing.rotation.y = st.ringYaw;
      holoRing.position.y = baseRingY + st.bobY;
      holoCore.rotation.y = st.coreYaw;
      holoCore.rotation.x = st.ringYaw * 0.5;
      holoCore.position.y = baseCoreY - st.bobY * 0.7;
      holoCore.scale.setScalar(st.scale);
    },
  };
}

/** 2. Animated Harbor Navigation Buoy Act */
export function createHarborBuoyAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  seed = 0,
): ActHandle {
  const { group, lanternMesh } = createHarborNavigationBuoy(mats);
  group.position.set(x, y, z);

  return {
    group,
    update: (_dt, elapsed) => {
      const st = computeBuoyWaveState(elapsed, seed);
      group.position.y = y + st.bobY;
      group.rotation.x = st.pitchRad;
      group.rotation.z = st.rollRad;
      lanternMesh.scale.setScalar(st.beaconOn ? 1.15 : 0.72);
    },
  };
}

/** 3. Animated Rooftop Satellite Dish Scanning Act */
export function createRadarDishAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  baseYaw = 0,
  seed = 0,
): ActHandle {
  const { group, azimuthPivot } = createRooftopSatelliteDish(mats);
  group.position.set(x, y, z);
  group.rotation.y = baseYaw;

  return {
    group,
    update: (_dt, elapsed) => {
      azimuthPivot.rotation.y = computeRadarSweepAngle(elapsed, 1.1, seed);
    },
  };
}

/** 4. Rotating Institutional Emergency Warning Beacon (for Z-Series Rooms) */
export function createEmergencyBeaconAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  seed = 0,
): ActHandle {
  const group = new THREE.Group();
  group.name = 'v22EmergencyBeaconAct';
  group.position.set(x, y, z);

  const housing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.11, 0.08, 10),
    mats.metalPole,
  );
  const dome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.075, 0.12, 10),
    mats.neonOrange,
  );
  dome.position.y = -0.09;
  dome.userData = { originalMaterial: mats.neonOrange, isEmissive: true, isReflection: false, isOverlay: false };

  const beamPivot = new THREE.Group();
  beamPivot.position.y = -0.1;
  const coneGeo = new THREE.ConeGeometry(0.28, 1.05, 10, 1, true);
  coneGeo.rotateZ(Math.PI / 2);
  coneGeo.translate(0.54, 0, 0);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xff8c2b,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(coneGeo, coneMat);
  beam.userData = { originalMaterial: coneMat, isEmissive: true, isReflection: false, isOverlay: true };
  beamPivot.add(beam);
  group.add(housing, dome, beamPivot);

  return {
    group,
    update: (_dt, elapsed) => {
      beamPivot.rotation.y = computeEmergencyBeaconAngle(elapsed, 2.8, seed);
    },
  };
}

/** 5. Neon Moth Swarm Orbiting Street Lamps */
export function createNeonMothSwarmAct(
  mats: SceneMaterialLibrary,
  x: number,
  y: number,
  z: number,
  count = 4,
  seed = 0,
): ActHandle {
  const group = new THREE.Group();
  group.name = 'v22NeonMothSwarmAct';
  group.position.set(x, y, z);

  const mothGeo = new THREE.OctahedronGeometry(0.032, 0);
  const moths: Array<{ mesh: THREE.Mesh; radius: number; speed: number; phase: number; yAmp: number }> = [];
  for (let i = 0; i < count; i++) {
    const mat = i % 2 === 0 ? mats.neonYellow : mats.neonCyan;
    const mesh = new THREE.Mesh(mothGeo.clone(), mat);
    mesh.userData = { originalMaterial: mat, isEmissive: true, isReflection: false, isOverlay: false };
    group.add(mesh);
    moths.push({
      mesh,
      radius: 0.35 + i * 0.14,
      speed: 2.2 + i * 0.45,
      phase: seed + i * 1.7,
      yAmp: 0.14 + (i % 2) * 0.08,
    });
  }
  mothGeo.dispose();

  return {
    group,
    update: (_dt, elapsed) => {
      for (let i = 0; i < moths.length; i++) {
        const m = moths[i];
        const a = elapsed * m.speed + m.phase;
        m.mesh.position.set(
          Math.cos(a) * m.radius,
          Math.sin(a * 1.7) * m.yAmp,
          Math.sin(a * 0.85) * m.radius,
        );
        m.mesh.rotation.y = -a;
      }
    },
  };
}
