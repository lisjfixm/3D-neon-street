import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { SceneId, WorldSceneBundle } from './types';
import { appendStaticWireframesToLayer } from './sceneOptimizer';
import { ActHandle } from './acts/actHandle';
import {
  createCapsuleHotelPodStack,
  createHarborCargoCrane,
  createHorrorSurgicalLampRig,
  createNeonRamenVendingKiosk,
  createStreetToriiNeonGate,
} from './sculptedPropsV23';
import {
  createCyberKobanGlobeAct,
  createHelipadBeaconPulseAct,
  createHorrorCryoPulseAct,
  createHoverTaxiPatrolAct,
  createMonorailShuttleAct,
} from './acts/v23Acts';

/**
 * Attaches V2.3 sculpted hero models & 5 new modular micro-life acts across all 24 scenes
 * (18 Neon City exteriors + 6 Z-series Horror Interiors).
 */
export function attachV23Showcase(
  sceneId: SceneId,
  world: WorldSceneBundle,
  mats: SceneMaterialLibrary,
): void {
  const staticAdded: THREE.Object3D[] = [];
  const acts: ActHandle[] = [];

  const placeStatic = (
    obj: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    scale = 1,
  ) => {
    obj.position.set(x, y, z);
    obj.rotation.y = rotY;
    obj.scale.setScalar(scale);
    world.propsGroup.add(obj);
    staticAdded.push(obj);
  };

  const addAct = (handle: ActHandle) => {
    world.propsGroup.add(handle.group);
    acts.push(handle);
  };

  switch (sceneId) {
    case 'street':
      addAct(createHoverTaxiPatrolAct(mats, -1.6, 4.4, -4.5, 0.14, 0.3));
      addAct(createCyberKobanGlobeAct(mats, 5.4, 0, -2.2, -Math.PI / 2, 0.5));
      placeStatic(createNeonRamenVendingKiosk(mats), -5.6, 0, 4.2, Math.PI / 2, 0.9);
      break;
    case 'rooftop':
      addAct(createHelipadBeaconPulseAct(mats, 0.5, 0.02, -1.5, 0.4, 0.92));
      addAct(createHoverTaxiPatrolAct(mats, -6.2, 3.8, -5.5, 0.72, 1.1));
      break;
    case 'canal':
      placeStatic(createHarborCargoCrane(mats), -7.4, 0, -4.8, 0.35, 0.88);
      addAct(createHoverTaxiPatrolAct(mats, 2.2, 4.6, -6.4, -0.35, 1.7));
      break;
    case 'skybar':
      addAct(createHelipadBeaconPulseAct(mats, -4.6, 0.02, -4.4, 0.2, 0.78));
      addAct(createHoverTaxiPatrolAct(mats, 4.8, 3.2, -5.2, -0.6, 2.1));
      break;
    case 'market':
      placeStatic(createStreetToriiNeonGate(mats), 0, 0, -5.6, 0, 0.95);
      placeStatic(createNeonRamenVendingKiosk(mats), 4.6, 0, 2.8, -Math.PI / 2, 0.88);
      break;
    case 'overpass':
      addAct(createMonorailShuttleAct(mats, 0, 5.8, -3.2, Math.PI / 2, 11, 0.4));
      addAct(createCyberKobanGlobeAct(mats, -5.4, 0, 3.6, Math.PI / 2, 1.2));
      break;
    case 'station':
      addAct(createMonorailShuttleAct(mats, -6.4, 3.2, 0, 0, 9.5, 2.2));
      placeStatic(createCapsuleHotelPodStack(mats), 5.6, 0, -4.2, -Math.PI / 2, 0.92);
      break;
    case 'courtyard':
      placeStatic(createStreetToriiNeonGate(mats), 0, 0, -4.8, 0, 0.92);
      placeStatic(createCapsuleHotelPodStack(mats), -5.2, 0, 2.4, Math.PI / 2, 0.86);
      break;
    case 'boardwalk':
      placeStatic(createNeonRamenVendingKiosk(mats), -4.8, 0, -2.5, Math.PI / 3, 0.9);
      addAct(createHoverTaxiPatrolAct(mats, 3.6, 4.2, -6.5, -0.45, 2.8));
      break;
    case 'dock':
      placeStatic(createHarborCargoCrane(mats), 5.8, 0, -3.6, -Math.PI / 2, 1.0);
      addAct(createHelipadBeaconPulseAct(mats, -5.2, 0.02, -4.2, 0.6, 0.82));
      break;
    case 'garage':
      placeStatic(createCapsuleHotelPodStack(mats), -4.6, 0, -4.8, 0.2, 0.84);
      addAct(createCyberKobanGlobeAct(mats, 4.8, 0, 3.4, -Math.PI / 2, 3.1));
      break;
    case 'village':
      placeStatic(createStreetToriiNeonGate(mats), 0.2, 0, -6.2, 0.08, 0.94);
      placeStatic(createNeonRamenVendingKiosk(mats), -4.8, 0, 1.8, Math.PI / 2, 0.86);
      break;
    case 'cinema':
      addAct(createCyberKobanGlobeAct(mats, -5.6, 0, 2.6, Math.PI / 2, 0.9));
      addAct(createHoverTaxiPatrolAct(mats, 1.8, 4.8, -5.4, 0.25, 3.6));
      break;
    case 'gasstation':
      addAct(createHoverTaxiPatrolAct(mats, -4.2, 2.6, -3.4, 0.55, 4.2));
      placeStatic(createNeonRamenVendingKiosk(mats), 5.2, 0, -1.6, -Math.PI / 2, 0.9);
      break;
    case 'konbini':
      placeStatic(createCapsuleHotelPodStack(mats), -5.8, 0, -3.8, Math.PI / 3, 0.88);
      addAct(createCyberKobanGlobeAct(mats, 5.2, 0, 2.4, -Math.PI / 2, 1.8));
      break;
    case 'riverside':
      placeStatic(createStreetToriiNeonGate(mats), -4.2, 0, -4.6, 0.45, 0.88);
      addAct(createMonorailShuttleAct(mats, 0, 6.2, -9.5, Math.PI / 2, 13, 3.5));
      break;
    case 'terminal':
      placeStatic(createHarborCargoCrane(mats), -6.4, 0, -4.2, 0.25, 0.96);
      addAct(createMonorailShuttleAct(mats, 6.2, 4.2, 0, 0, 10, 1.4));
      break;
    case 'library':
      placeStatic(createCapsuleHotelPodStack(mats), 5.2, 0, -4.4, -Math.PI / 2, 0.88);
      addAct(createHelipadBeaconPulseAct(mats, -4.8, 0.02, -4.8, 0.3, 0.78));
      break;

    // 6 Z-series Horror Interiors
    case 'z30':
      addAct(createHorrorCryoPulseAct(mats, -1.65, 0, -2.2, 0.4, 0.78, 0.5));
      placeStatic(createHorrorSurgicalLampRig(mats), 0.35, 0, -0.8, 0.3, 0.88);
      break;
    case 'z32':
      addAct(createHorrorCryoPulseAct(mats, 1.65, 0, -1.8, -0.5, 0.8, 1.2));
      placeStatic(createHorrorSurgicalLampRig(mats), -0.4, 0, 0.5, -0.4, 0.86);
      break;
    case 'z35':
      addAct(createHorrorCryoPulseAct(mats, -1.8, 0, -2.5, 0.3, 0.82, 2.0));
      placeStatic(createHorrorSurgicalLampRig(mats), 0.2, 0, -1.2, 0.1, 0.9);
      break;
    case 'z38':
      addAct(createHorrorCryoPulseAct(mats, -1.7, 0, -1.6, 0.6, 0.78, 2.7));
      placeStatic(createHorrorSurgicalLampRig(mats), 0.4, 0, 0.2, -0.5, 0.85);
      break;
    case 'z40':
      addAct(createHorrorCryoPulseAct(mats, 1.85, 0, -2.4, -0.6, 0.84, 3.4));
      placeStatic(createHorrorSurgicalLampRig(mats), 0, 0, -0.6, 0, 0.92);
      break;
    case 'z43':
      addAct(createHorrorCryoPulseAct(mats, -1.15, 0, -3.4, 0.45, 0.8, 4.1));
      placeStatic(createHorrorSurgicalLampRig(mats), 0.25, 0, -2.2, 0.2, 0.88);
      break;
  }

  if (staticAdded.length > 0) {
    appendStaticWireframesToLayer(staticAdded, world.wireframeGroup, 'props', mats.wireframeLine);
  }

  if (acts.length > 0) {
    const prevUpdate = world.update;
    world.update = (dt: number, elapsed: number) => {
      prevUpdate(dt, elapsed);
      for (let i = 0; i < acts.length; i++) {
        acts[i].update(dt, elapsed);
      }
    };
  }
}
