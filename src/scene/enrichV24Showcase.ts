import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { SceneId, WorldSceneBundle } from './types';
import { appendStaticWireframesToLayer } from './sceneOptimizer';
import { ActHandle } from './acts/actHandle';
import {
  createArcadeCabinetRow,
  createBambooNeonScaffolding,
  createHorrorMorgueDrawerWall,
  createNeonMahjongParlorSign,
  createRooftopWaterTowerNeon,
} from './sculptedPropsV24';
import {
  createChargingTotemPulseAct,
  createCyberTramGlideAct,
  createDeliveryBotPatrolAct,
  createHoloKoiOrbitAct,
  createHorrorConsoleStrobeAct,
} from './acts/v24Acts';

/**
 * Attaches V2.4 sculpted hero models & 5 new modular micro-life acts across all 24 scenes
 * (18 Neon City exteriors + 6 Z-series Horror Interiors).
 */
export function attachV24Showcase(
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
      addAct(createCyberTramGlideAct(mats, 0.4, 0, -9.2, Math.PI / 2, 11, 0.4, 0.86));
      placeStatic(createNeonMahjongParlorSign(mats), -4.6, 2.6, -2.8, Math.PI / 2, 0.86);
      addAct(createDeliveryBotPatrolAct(mats, 4.4, 0, 2.2, 0, 3.8, 0.6, 0.92));
      break;
    case 'rooftop':
      placeStatic(createRooftopWaterTowerNeon(mats), 6.2, 0, -5.6, -0.4, 0.95);
      addAct(createHoloKoiOrbitAct(mats, -4.8, 0, -3.2, 0.55, 0.8, 0.82));
      break;
    case 'canal':
      addAct(createHoloKoiOrbitAct(mats, 3.8, 0, -4.2, -0.45, 1.3, 0.9));
      addAct(createDeliveryBotPatrolAct(mats, -5.4, 0, 2.6, Math.PI / 2, 4.0, 1.1, 0.92));
      break;
    case 'skybar':
      placeStatic(createRooftopWaterTowerNeon(mats), -6.4, 0, -5.8, 0.3, 0.88);
      addAct(createHoloKoiOrbitAct(mats, 4.6, 0, -2.6, -0.6, 1.9, 0.84));
      break;
    case 'market':
      placeStatic(createNeonMahjongParlorSign(mats), 4.8, 2.4, -3.2, -Math.PI / 2, 0.85);
      placeStatic(createArcadeCabinetRow(mats), -4.8, 0, 1.8, Math.PI / 2, 0.9);
      break;
    case 'overpass':
      addAct(createCyberTramGlideAct(mats, 0, 0, -7.8, Math.PI / 2, 12, 1.2, 0.9));
      addAct(createChargingTotemPulseAct(mats, 5.4, 0, 2.8, -Math.PI / 2, 0.5, 0.92));
      break;
    case 'station':
      addAct(createCyberTramGlideAct(mats, 5.6, 0, -2.4, 0, 10, 2.1, 0.88));
      addAct(createDeliveryBotPatrolAct(mats, -4.8, 0, 3.4, 0, 4.2, 1.6, 0.92));
      break;
    case 'courtyard':
      addAct(createHoloKoiOrbitAct(mats, 3.6, 0, -3.4, -0.4, 2.4, 0.82));
      placeStatic(createBambooNeonScaffolding(mats), -5.6, 0, -4.2, Math.PI / 4, 0.82);
      break;
    case 'boardwalk':
      addAct(createDeliveryBotPatrolAct(mats, 4.2, 0, 1.6, Math.PI / 2, 4.4, 2.2, 0.94));
      addAct(createChargingTotemPulseAct(mats, -5.8, 0, -3.6, Math.PI / 3, 1.3, 0.9));
      break;
    case 'dock':
      placeStatic(createBambooNeonScaffolding(mats), -6.4, 0, -4.8, 0.35, 0.9);
      addAct(createChargingTotemPulseAct(mats, 4.8, 0, 2.6, -Math.PI / 2, 2.0, 0.94));
      break;
    case 'garage':
      addAct(createChargingTotemPulseAct(mats, -5.2, 0, 2.4, Math.PI / 2, 2.7, 0.92));
      placeStatic(createArcadeCabinetRow(mats), 5.0, 0, -2.4, -Math.PI / 2, 0.88);
      break;
    case 'village':
      placeStatic(createBambooNeonScaffolding(mats), 5.2, 0, -4.6, -0.4, 0.86);
      placeStatic(createNeonMahjongParlorSign(mats), -4.4, 2.5, -2.4, Math.PI / 2, 0.82);
      break;
    case 'cinema':
      placeStatic(createArcadeCabinetRow(mats), 5.2, 0, 2.2, -Math.PI / 2, 0.92);
      placeStatic(createNeonMahjongParlorSign(mats), -5.2, 2.8, -3.6, Math.PI / 2, 0.88);
      break;
    case 'gasstation':
      addAct(createChargingTotemPulseAct(mats, -5.4, 0, 2.2, Math.PI / 2, 3.1, 0.95));
      addAct(createDeliveryBotPatrolAct(mats, 4.4, 0, 3.2, Math.PI / 2, 3.6, 2.9, 0.9));
      break;
    case 'konbini':
      placeStatic(createArcadeCabinetRow(mats), -5.2, 0, 2.8, Math.PI / 2, 0.9);
      addAct(createDeliveryBotPatrolAct(mats, 4.6, 0, -1.8, 0, 3.8, 3.4, 0.92));
      break;
    case 'riverside':
      addAct(createHoloKoiOrbitAct(mats, 4.4, 0, -4.2, -0.5, 3.1, 0.88));
      placeStatic(createRooftopWaterTowerNeon(mats), -6.8, 0, -6.2, 0.4, 0.86);
      break;
    case 'terminal':
      addAct(createCyberTramGlideAct(mats, -5.6, 0, -1.2, 0, 9.5, 3.6, 0.88));
      addAct(createChargingTotemPulseAct(mats, 5.4, 0, 3.2, -Math.PI / 2, 3.8, 0.94));
      break;
    case 'library':
      placeStatic(createRooftopWaterTowerNeon(mats), -6.2, 0, -5.8, 0.25, 0.86);
      placeStatic(createArcadeCabinetRow(mats), 5.0, 0, 2.4, -Math.PI / 2, 0.88);
      break;

    // 6 Z-series Horror Interiors
    case 'z30':
      placeStatic(createHorrorMorgueDrawerWall(mats), 1.9, 0, -2.6, -Math.PI / 2, 0.72);
      addAct(createHorrorConsoleStrobeAct(mats, -1.5, 0, 0.9, 0.55, 0.5, 0.74));
      break;
    case 'z32':
      placeStatic(createHorrorMorgueDrawerWall(mats), -1.85, 0, -2.2, Math.PI / 2, 0.72);
      addAct(createHorrorConsoleStrobeAct(mats, 1.45, 0, 0.8, -0.55, 1.2, 0.74));
      break;
    case 'z35':
      placeStatic(createHorrorMorgueDrawerWall(mats), 1.95, 0, -2.8, -Math.PI / 2, 0.74);
      addAct(createHorrorConsoleStrobeAct(mats, -1.55, 0, 0.6, 0.5, 2.0, 0.76));
      break;
    case 'z38':
      placeStatic(createHorrorMorgueDrawerWall(mats), 1.85, 0, -1.9, -Math.PI / 2, 0.72);
      addAct(createHorrorConsoleStrobeAct(mats, -1.45, 0, 1.1, 0.6, 2.7, 0.74));
      break;
    case 'z40':
      placeStatic(createHorrorMorgueDrawerWall(mats), -1.95, 0, -2.5, Math.PI / 2, 0.76);
      addAct(createHorrorConsoleStrobeAct(mats, 1.6, 0, 0.8, -0.5, 3.4, 0.76));
      break;
    case 'z43':
      placeStatic(createHorrorMorgueDrawerWall(mats), 1.25, 0, -3.5, -Math.PI / 2, 0.68);
      addAct(createHorrorConsoleStrobeAct(mats, -1.1, 0, -1.2, 0.45, 4.1, 0.7));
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
