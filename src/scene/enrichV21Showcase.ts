import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { SceneId, WorldSceneBundle } from './types';
import { ActHandle } from './acts/actHandle';
import { createTrafficSignalAct } from './acts/trafficSignalAct';
import { createSteamVentAct } from './acts/steamVentAct';
import { createCctvSweepAct } from './acts/cctvSweepAct';
import {
  createCourierDroneAct,
  createExhaustFanAct,
  createFloatingLanternAct,
} from './acts/courierDroneAct';
import {
  createClassicPayphoneBooth,
  createHarborBollardCluster,
  createHorrorBioContainmentPod,
  createHorrorCctvConsoleRack,
  createNeonWayfinderTotem,
  createSculptedRamenCart,
  createStreetArcadeCabinet,
  createUtilityTransformerPole,
} from './sculptedPropsV21';
import { appendStaticWireframesToLayer } from './sceneOptimizer';

/**
 * 3D Neon Street v2.1 — Scene-wide Sculpted 3D Hero Prop & Micro-Life Showcase Enricher.
 * Places camera-safe, grounded V2.1 sculpted 3D models & zero-GC micro-life acts across
 * all 24 scenes (18 Neon City districts + 6 Abandoned Institutional Horror rooms).
 */
export function attachV21Showcase(
  id: SceneId,
  world: WorldSceneBundle,
  mats: SceneMaterialLibrary,
): (dt: number, elapsed: number) => void {
  const acts: ActHandle[] = [];
  const staticProps: THREE.Object3D[] = [];

  const placeProp = (obj: THREE.Object3D, x: number, y: number, z: number, rotY = 0) => {
    obj.position.set(x, y, z);
    obj.rotation.y = rotY;
    world.propsGroup.add(obj);
    staticProps.push(obj);
  };

  const addAct = (handle: ActHandle) => {
    world.propsGroup.add(handle.group);
    acts.push(handle);
  };

  switch (id) {
    case 'street': {
      addAct(
        createTrafficSignalAct(mats, {
          pos: new THREE.Vector3(-4.8, 0.02, 5.2),
          rotY: Math.PI * 0.5,
          armLength: 2.9,
          cycleSec: 12,
        }),
      );
      placeProp(createClassicPayphoneBooth(mats), -5.9, 0.02, 0.8, Math.PI * 0.48);
      placeProp(createNeonWayfinderTotem(mats, mats.neonCyan), 5.4, 0.02, 3.6, -Math.PI * 0.35);
      placeProp(createUtilityTransformerPole(mats, 7.6), -6.8, 0.02, -6.2, 0.2);
      addAct(createSteamVentAct({ pos: new THREE.Vector3(-3.2, 0.05, 1.8), seed: 1.1 }));
      addAct(
        createCourierDroneAct(mats, {
          center: new THREE.Vector3(0.4, 4.9, -2.5),
          radiusX: 2.6,
          radiusZ: 3.4,
          floorY: 0.04,
          seed: 0.5,
        }),
      );
      break;
    }
    case 'rooftop': {
      addAct(createExhaustFanAct(mats, { pos: new THREE.Vector3(-3.8, 0.02, -3.2), scale: 1.05, speed: 5.2 }));
      placeProp(createStreetArcadeCabinet(mats, mats.neonOrange), -4.6, 0.02, 1.4, Math.PI * 0.35);
      addAct(
        createCourierDroneAct(mats, {
          center: new THREE.Vector3(1.2, 4.2, -2.0),
          radiusX: 3.2,
          radiusZ: 2.4,
          floorY: 0.04,
          seed: 2.1,
        }),
      );
      break;
    }
    case 'canal': {
      placeProp(createHarborBollardCluster(mats), 7.2, 1.66, 0.4, -Math.PI * 0.5);
      addAct(
        createFloatingLanternAct(mats, {
          base: new THREE.Vector3(-0.6, 0.9, -4.5),
          count: 5,
          spreadX: 4.0,
          spreadZ: 6.0,
          seed: 3.2,
        }),
      );
      break;
    }
    case 'station': {
      placeProp(createNeonWayfinderTotem(mats, mats.neonMagenta), 3.6, 0.04, 5.2, -Math.PI * 0.45);
      placeProp(createClassicPayphoneBooth(mats), 4.4, 0.04, -0.8, -Math.PI * 0.5);
      addAct(
        createCctvSweepAct(mats, {
          pos: new THREE.Vector3(3.4, 3.6, 2.5),
          baseYaw: -Math.PI * 0.65,
          seed: 4.1,
        }),
      );
      break;
    }
    case 'dock': {
      placeProp(createHarborBollardCluster(mats), 6.2, 1.66, 3.4, -Math.PI * 0.5);
      addAct(createExhaustFanAct(mats, { pos: new THREE.Vector3(4.8, 1.66, -3.2), scale: 1.15, speed: 3.8 }));
      addAct(createSteamVentAct({ pos: new THREE.Vector3(5.4, 1.72, -1.2), seed: 5.2, riseHeight: 2.5 }));
      break;
    }
    case 'skybar': {
      placeProp(createNeonWayfinderTotem(mats, mats.neonCyan), -4.2, 0.02, 2.2, Math.PI * 0.3);
      addAct(
        createCourierDroneAct(mats, {
          center: new THREE.Vector3(1.5, 4.4, -3.2),
          radiusX: 3.0,
          radiusZ: 2.2,
          floorY: 0.04,
          seed: 6.4,
        }),
      );
      break;
    }
    case 'garage': {
      addAct(
        createCctvSweepAct(mats, {
          pos: new THREE.Vector3(-2.6, 3.25, 4.5),
          baseYaw: Math.PI * 0.25,
          seed: 7.1,
        }),
      );
      addAct(
        createCctvSweepAct(mats, {
          pos: new THREE.Vector3(4.4, 3.25, -5.5),
          baseYaw: -Math.PI * 0.75,
          seed: 7.8,
        }),
      );
      placeProp(createNeonWayfinderTotem(mats, mats.neonTeal), -5.2, 0.02, 2.4, Math.PI * 0.5);
      break;
    }
    case 'village': {
      placeProp(createSculptedRamenCart(mats), 2.4, 0.04, 2.8, -Math.PI * 0.25);
      addAct(createSteamVentAct({ pos: new THREE.Vector3(2.1, 1.48, 2.6), puffCount: 5, riseHeight: 1.7, colorHex: 0xffe4bc, seed: 8.2 }));
      addAct(
        createFloatingLanternAct(mats, {
          base: new THREE.Vector3(-4.5, 1.4, -3.0),
          count: 5,
          spreadX: 4.5,
          spreadZ: 5.0,
          seed: 8.9,
        }),
      );
      break;
    }
    case 'konbini': {
      addAct(
        createTrafficSignalAct(mats, {
          pos: new THREE.Vector3(-5.2, 0.02, 4.2),
          rotY: Math.PI * 0.45,
          armLength: 2.6,
          cycleSec: 11,
          offset: 0.35,
        }),
      );
      placeProp(createClassicPayphoneBooth(mats), -4.6, 0.02, -0.6, Math.PI * 0.35);
      placeProp(createStreetArcadeCabinet(mats, mats.neonCyan), 5.8, 0.02, 1.2, -Math.PI * 0.5);
      addAct(createSteamVentAct({ pos: new THREE.Vector3(-1.4, 0.05, 3.2), seed: 9.1 }));
      break;
    }
    case 'boardwalk': {
      placeProp(createHarborBollardCluster(mats), 3.4, 2.02, -4.5, -Math.PI * 0.5);
      addAct(
        createFloatingLanternAct(mats, {
          base: new THREE.Vector3(-5.2, 2.2, -12.0),
          count: 5,
          spreadX: 3.4,
          spreadZ: 7.5,
          seed: 10.3,
        }),
      );
      break;
    }
    case 'cinema': {
      placeProp(createClassicPayphoneBooth(mats), -5.4, 0.04, 3.4, Math.PI * 0.25);
      placeProp(createStreetArcadeCabinet(mats, mats.neonMagenta), 4.6, 0.04, 2.2, -Math.PI * 0.35);
      placeProp(createNeonWayfinderTotem(mats, mats.neonOrange), -3.8, 0.04, 5.4, Math.PI * 0.15);
      break;
    }
    case 'gasstation': {
      placeProp(createClassicPayphoneBooth(mats), -5.4, 0.02, -2.4, Math.PI * 0.35);
      placeProp(createUtilityTransformerPole(mats, 7.2), 7.8, 0.02, -6.8, -0.3);
      addAct(
        createCctvSweepAct(mats, {
          pos: new THREE.Vector3(2.8, 4.1, -1.8),
          baseYaw: -Math.PI * 0.35,
          seed: 12.1,
        }),
      );
      break;
    }
    case 'courtyard': {
      placeProp(createNeonWayfinderTotem(mats, mats.neonMagenta), -4.6, 0.04, 6.2, Math.PI * 0.25);
      placeProp(createStreetArcadeCabinet(mats, mats.neonCyan), -6.4, 0.04, 1.5, Math.PI * 0.5);
      addAct(
        createCourierDroneAct(mats, {
          center: new THREE.Vector3(-1.5, 5.2, -2.0),
          radiusX: 3.0,
          radiusZ: 2.6,
          floorY: 0.06,
          seed: 13.4,
        }),
      );
      break;
    }
    case 'riverside': {
      placeProp(createSculptedRamenCart(mats), -3.8, 0.04, 2.4, Math.PI * 0.42);
      addAct(createSteamVentAct({ pos: new THREE.Vector3(-3.9, 1.46, 2.1), puffCount: 5, riseHeight: 1.8, colorHex: 0xffe4bc, seed: 14.2 }));
      addAct(
        createFloatingLanternAct(mats, {
          base: new THREE.Vector3(3.8, 0.85, -4.0),
          count: 5,
          spreadX: 3.6,
          spreadZ: 6.5,
          seed: 14.8,
        }),
      );
      break;
    }
    case 'overpass': {
      addAct(
        createTrafficSignalAct(mats, {
          pos: new THREE.Vector3(-4.6, 0.02, 4.4),
          rotY: Math.PI * 0.5,
          armLength: 2.8,
          cycleSec: 10,
        }),
      );
      placeProp(createUtilityTransformerPole(mats, 7.6), 6.2, 0.02, -4.6, 0.15);
      addAct(createSteamVentAct({ pos: new THREE.Vector3(-2.4, 0.05, -0.8), seed: 15.1 }));
      break;
    }
    case 'library': {
      placeProp(createNeonWayfinderTotem(mats, mats.neonCyan), -4.2, 0.04, 5.0, Math.PI * 0.25);
      placeProp(createClassicPayphoneBooth(mats), 5.2, 0.04, 3.8, -Math.PI * 0.35);
      break;
    }
    case 'terminal': {
      placeProp(createNeonWayfinderTotem(mats, mats.neonCyan), -3.6, 0.04, 4.6, Math.PI * 0.2);
      addAct(
        createCctvSweepAct(mats, {
          pos: new THREE.Vector3(4.2, 3.8, 2.0),
          baseYaw: -Math.PI * 0.6,
          seed: 17.2,
        }),
      );
      addAct(createExhaustFanAct(mats, { pos: new THREE.Vector3(-5.8, 0.04, -3.5), scale: 1.0, speed: 4.4 }));
      break;
    }
    case 'market': {
      placeProp(createSculptedRamenCart(mats), -3.2, 0.04, 3.6, Math.PI * 0.35);
      addAct(createSteamVentAct({ pos: new THREE.Vector3(-3.3, 1.48, 3.3), puffCount: 6, riseHeight: 1.9, colorHex: 0xffe4bc, seed: 18.1 }));
      placeProp(createStreetArcadeCabinet(mats, mats.neonOrange), 4.2, 0.04, 2.2, -Math.PI * 0.45);
      break;
    }
    // Abandoned Institutional Survival-Horror Series (Z30–Z43)
    case 'z30': {
      placeProp(createHorrorCctvConsoleRack(mats), 1.32, 0.0, -1.25, -Math.PI * 0.25);
      addAct(
        createCctvSweepAct(mats, {
          pos: new THREE.Vector3(-1.55, 2.48, -1.45),
          baseYaw: Math.PI * 0.25,
          maxYawRad: 0.48,
          showCone: true,
          seed: 30.1,
        }),
      );
      break;
    }
    case 'z32': {
      addAct(
        createCctvSweepAct(mats, {
          pos: new THREE.Vector3(-1.85, 2.52, -2.55),
          baseYaw: Math.PI * 0.2,
          maxYawRad: 0.42,
          showCone: false,
          seed: 32.1,
        }),
      );
      addAct(createSteamVentAct({ pos: new THREE.Vector3(1.2, 0.15, -1.8), puffCount: 4, riseHeight: 1.4, colorHex: 0xb8cfc0, seed: 32.5 }));
      break;
    }
    case 'z35': {
      placeProp(createHorrorCctvConsoleRack(mats), -1.85, 0.0, -2.1, Math.PI * 0.35);
      addAct(
        createCctvSweepAct(mats, {
          pos: new THREE.Vector3(1.95, 2.56, -2.55),
          baseYaw: -Math.PI * 0.25,
          maxYawRad: 0.5,
          showCone: true,
          seed: 35.1,
        }),
      );
      break;
    }
    case 'z38': {
      placeProp(createHorrorCctvConsoleRack(mats), -1.78, 0.0, -1.75, Math.PI * 0.22);
      addAct(
        createCctvSweepAct(mats, {
          pos: new THREE.Vector3(1.78, 2.55, -2.1),
          baseYaw: -Math.PI * 0.3,
          maxYawRad: 0.55,
          showCone: true,
          seed: 38.1,
        }),
      );
      break;
    }
    case 'z40': {
      placeProp(createHorrorBioContainmentPod(mats), -1.42, 0.0, -1.95, Math.PI * 0.25);
      placeProp(createHorrorBioContainmentPod(mats), 1.42, 0.0, -1.95, -Math.PI * 0.25);
      addAct(
        createCctvSweepAct(mats, {
          pos: new THREE.Vector3(0, 2.62, -2.65),
          baseYaw: 0,
          maxYawRad: 0.58,
          showCone: true,
          seed: 40.1,
        }),
      );
      break;
    }
    case 'z43': {
      placeProp(createHorrorBioContainmentPod(mats), -0.78, 0.0, -4.2, Math.PI * 0.5);
      addAct(
        createCctvSweepAct(mats, {
          pos: new THREE.Vector3(0.82, 2.56, -6.2),
          baseYaw: -Math.PI * 0.12,
          maxYawRad: 0.38,
          showCone: true,
          seed: 43.1,
        }),
      );
      break;
    }
  }

  if (staticProps.length > 0) {
    appendStaticWireframesToLayer(staticProps, world.wireframeGroup, 'props', mats.wireframeLine);
  }

  return (dt: number, elapsed: number) => {
    for (let i = 0; i < acts.length; i++) {
      acts[i].update(dt, elapsed);
    }
  };
}
