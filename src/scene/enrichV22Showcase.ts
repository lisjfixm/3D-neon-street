import * as THREE from 'three';
import { SceneId, WorldSceneBundle } from './types';
import { SceneMaterialLibrary } from './materials';
import { ActHandle } from './acts/actHandle';
import { appendStaticWireframesToLayer } from './sceneOptimizer';
import {
  createCyberDeliveryScooter,
  createHorrorDecontaminationArch,
  createHorrorEmergencyGenerator,
  createIzakayaLanternArch,
  createMonorailSignalPylon,
  createStreetKioskStand,
  createSubwayEntranceCanopy,
} from './sculptedPropsV22';
import {
  createEmergencyBeaconAct,
  createHarborBuoyAct,
  createHoloBillboardAct,
  createNeonMothSwarmAct,
  createRadarDishAct,
} from './acts/v22Acts';

/**
 * Attaches curated v2.2.0 sculpted hero models and micro-life animations
 * across all 24 scenes (18 Neon City + 6 Z-series Horror Interiors).
 */
export function attachV22Showcase(
  sceneId: SceneId,
  world: WorldSceneBundle,
  mats: SceneMaterialLibrary,
): void {
  const staticAdded: THREE.Object3D[] = [];
  const acts: ActHandle[] = [];

  const placeStatic = (obj: THREE.Object3D, x: number, y: number, z: number, ry = 0, scale = 1) => {
    obj.position.set(x, y, z);
    obj.rotation.y = ry;
    if (scale !== 1) obj.scale.setScalar(scale);
    world.propsGroup.add(obj);
    staticAdded.push(obj);
  };

  const addAct = (handle: ActHandle) => {
    world.propsGroup.add(handle.group);
    acts.push(handle);
    staticAdded.push(handle.group);
  };

  switch (sceneId) {
    case 'street':
      placeStatic(createCyberDeliveryScooter(mats, 'magenta'), 4.4, 0, 2.8, -0.55);
      addAct(createHoloBillboardAct(mats, -6.2, 0, -3.5, 'cyan', 0.4));
      addAct(createNeonMothSwarmAct(mats, -4.6, 3.8, 5.2, 4, 1.1));
      break;
    case 'rooftop':
      addAct(createRadarDishAct(mats, 5.2, 0, -4.4, -0.8, 0.6));
      addAct(createNeonMothSwarmAct(mats, 1.8, 2.5, -2.0, 4, 2.0));
      break;
    case 'canal':
      addAct(createHarborBuoyAct(mats, -4.8, -0.1, -6.5, 0.3));
      placeStatic(createIzakayaLanternArch(mats), 6.4, 0.5, -3.2, -Math.PI / 2, 0.85);
      break;
    case 'station':
      placeStatic(createSubwayEntranceCanopy(mats), 5.8, 0, 2.5, -0.35, 0.85);
      placeStatic(createMonorailSignalPylon(mats), -6.4, 0, -4.8, 0.2, 0.9);
      break;
    case 'dock':
      addAct(createHarborBuoyAct(mats, -7.2, -0.15, -4.2, 1.2));
      addAct(createRadarDishAct(mats, 6.2, 0, 3.5, -2.1, 0.9));
      break;
    case 'skybar':
      addAct(createHoloBillboardAct(mats, -5.2, 0, -4.2, 'magenta', 1.5));
      addAct(createNeonMothSwarmAct(mats, 2.4, 2.4, -1.6, 4, 0.8));
      break;
    case 'garage':
      placeStatic(createCyberDeliveryScooter(mats, 'amber'), 3.6, 0, 3.8, -1.2);
      addAct(createEmergencyBeaconAct(mats, -3.4, 2.9, -4.2, 0.5));
      break;
    case 'village':
      placeStatic(createIzakayaLanternArch(mats), -2.4, 0, 4.4, 0.25, 0.85);
      addAct(createNeonMothSwarmAct(mats, 2.4, 2.2, 2.8, 4, 1.7));
      break;
    case 'konbini':
      placeStatic(createCyberDeliveryScooter(mats, 'cyan'), -3.4, 0, 3.4, 0.65);
      placeStatic(createStreetKioskStand(mats), 6.6, 0, 2.6, -0.45, 0.9);
      break;
    case 'boardwalk':
      addAct(createHarborBuoyAct(mats, 6.4, -0.2, -14.0, 2.1));
      placeStatic(createStreetKioskStand(mats), -5.4, 0, -4.5, 0.8, 0.85);
      break;
    case 'cinema':
      addAct(createHoloBillboardAct(mats, -5.8, 0, 1.8, 'amber', 0.9));
      placeStatic(createCyberDeliveryScooter(mats, 'magenta'), 5.8, 0, 3.6, -0.9);
      break;
    case 'gasstation':
      placeStatic(createCyberDeliveryScooter(mats, 'amber'), -4.4, 0, 3.2, 0.5);
      placeStatic(createMonorailSignalPylon(mats), -7.8, 0, -6.4, 0.35, 0.85);
      break;
    case 'courtyard':
      placeStatic(createStreetKioskStand(mats), -6.2, 0, -3.8, 0.7, 0.88);
      addAct(createNeonMothSwarmAct(mats, -4.6, 2.4, 6.2, 4, 0.5));
      break;
    case 'riverside':
      addAct(createHarborBuoyAct(mats, -6.2, -0.15, -5.8, 0.7));
      placeStatic(createIzakayaLanternArch(mats), 5.6, 0, 2.2, -0.8, 0.85);
      break;
    case 'overpass':
      placeStatic(createMonorailSignalPylon(mats), 6.2, 0, -3.4, -0.4, 0.95);
      placeStatic(createCyberDeliveryScooter(mats, 'cyan'), -3.6, 0, 5.2, 0.9);
      break;
    case 'library':
      placeStatic(createSubwayEntranceCanopy(mats), -6.4, 0, 3.2, 0.55, 0.82);
      addAct(createRadarDishAct(mats, 6.4, 0, -4.5, -1.6, 1.3));
      break;
    case 'terminal':
      addAct(createHoloBillboardAct(mats, 5.6, 0, 3.2, 'cyan', 2.2));
      placeStatic(createMonorailSignalPylon(mats), -6.8, 0, -5.4, 0.3, 0.9);
      break;
    case 'market':
      placeStatic(createIzakayaLanternArch(mats), 0.2, 0, 5.4, 0.05, 0.92);
      placeStatic(createStreetKioskStand(mats), -5.8, 0, -1.8, 0.9, 0.9);
      break;
    // Z-Series Institutional Horror Rooms (scaled cleanly within compact interior dimensions)
    case 'z30':
      addAct(createEmergencyBeaconAct(mats, 1.35, 2.55, 1.05, 0.3));
      break;
    case 'z32':
      placeStatic(createHorrorDecontaminationArch(mats), 0, 0, 1.95, 0, 0.92);
      addAct(createEmergencyBeaconAct(mats, 1.35, 2.55, -2.2, 1.1));
      break;
    case 'z35':
      placeStatic(createHorrorEmergencyGenerator(mats), 1.65, 0, 1.1, -Math.PI / 2, 0.78);
      addAct(createEmergencyBeaconAct(mats, -1.95, 2.75, 1.45, 0.7));
      break;
    case 'z38':
      placeStatic(createHorrorEmergencyGenerator(mats), 1.65, 0, 1.35, -Math.PI / 2, 0.78);
      addAct(createEmergencyBeaconAct(mats, 1.85, 2.75, -1.65, 1.9));
      break;
    case 'z40':
      placeStatic(createHorrorDecontaminationArch(mats), 0, 0, 1.35, 0, 0.92);
      addAct(createEmergencyBeaconAct(mats, -1.75, 2.75, 1.35, 2.4));
      break;
    case 'z43':
      placeStatic(createHorrorDecontaminationArch(mats), 0, 0, -1.6, 0, 0.92);
      placeStatic(createHorrorEmergencyGenerator(mats), 0.82, 0, 2.2, Math.PI, 0.72);
      addAct(createEmergencyBeaconAct(mats, -0.95, 3.15, -5.2, 0.9));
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
