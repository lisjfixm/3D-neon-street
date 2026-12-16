import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { SceneId, WorldSceneBundle } from './types';
import { appendStaticWireframesToLayer } from './sceneOptimizer';
import { ActHandle } from './acts/actHandle';
import {
  createCyberBulletTrainNose,
  createCyberSubwayEntrance,
  createHorrorDecontamChamber,
  createNeonDragonArchway,
  createNeonKoiPondPavilion,
} from './sculptedPropsV25';
import {
  createDroneDockCycleAct,
  createHoloBillboardSweepAct,
  createHorrorServerBlinkAct,
  createHoverbikePatrolAct,
  createNightMarketSteamAct,
} from './acts/v25Acts';

/**
 * Attaches V2.5 sculpted hero models & 5 new modular micro-life acts across all 24 scenes
 * (18 Neon City exteriors + 6 Z-series Horror Interiors).
 */
export function attachV25Showcase(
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
      placeStatic(createNeonDragonArchway(mats), 0.2, 0, -14.2, 0, 0.92);
      addAct(createNightMarketSteamAct(mats, -5.2, 0, 5.4, Math.PI / 2, 0.3, 0.88));
      addAct(createHoverbikePatrolAct(mats, 4.9, 0.1, -3.5, 0, 5.2, 0.5, 0.9));
      break;
    case 'rooftop':
      addAct(createDroneDockCycleAct(mats, -5.8, 0, 4.6, 0.4, 2.6, 0.4, 0.92));
      addAct(createHoloBillboardSweepAct(mats, 7.6, 0, -6.8, -0.5, 0.9, 0.86));
      break;
    case 'canal':
      placeStatic(createNeonKoiPondPavilion(mats), -6.2, 0, -4.6, 0.35, 0.88);
      addAct(createHoverbikePatrolAct(mats, 5.6, 0.2, 2.4, Math.PI / 2, 4.8, 1.1, 0.88));
      break;
    case 'skybar':
      placeStatic(createNeonKoiPondPavilion(mats), 6.4, 0, 4.2, -0.45, 0.86);
      addAct(createDroneDockCycleAct(mats, -6.6, 0, 3.8, 0.6, 2.2, 1.4, 0.9));
      break;
    case 'station':
      placeStatic(createCyberBulletTrainNose(mats), -6.8, 0, -6.4, 0.28, 0.95);
      placeStatic(createCyberSubwayEntrance(mats), 6.2, 0, 4.8, -Math.PI / 2, 0.9);
      break;
    case 'market':
      placeStatic(createNeonDragonArchway(mats), 0, 0, -11.4, 0, 0.9);
      addAct(createNightMarketSteamAct(mats, 4.6, 0, 4.8, -Math.PI / 2, 0.8, 0.92));
      break;
    case 'dock':
      addAct(createDroneDockCycleAct(mats, 6.2, 0, -4.2, -0.5, 2.8, 0.6, 0.95));
      addAct(createHoloBillboardSweepAct(mats, -7.8, 0, -7.2, 0.45, 1.2, 0.9));
      break;
    case 'konbini':
      addAct(createNightMarketSteamAct(mats, -5.6, 0, 3.6, 0.45, 1.5, 0.88));
      addAct(createHoverbikePatrolAct(mats, 5.2, 0.1, -2.8, 0, 4.0, 0.7, 0.88));
      break;
    case 'garage':
      addAct(createHoverbikePatrolAct(mats, -4.8, 0.1, 3.4, Math.PI / 2, 3.8, 1.7, 0.92));
      addAct(createDroneDockCycleAct(mats, 5.8, 0, -4.4, -0.35, 1.8, 0.9, 0.88));
      break;
    case 'overpass':
      placeStatic(createCyberBulletTrainNose(mats), 6.6, 0, -7.2, -Math.PI / 2, 0.92);
      addAct(createHoloBillboardSweepAct(mats, -7.2, 0, -5.8, 0.4, 0.4, 0.92));
      break;
    case 'cinema':
      addAct(createHoloBillboardSweepAct(mats, 6.8, 0, -5.2, -0.55, 1.8, 0.88));
      placeStatic(createCyberSubwayEntrance(mats), -6.4, 0, 4.6, Math.PI / 2, 0.88);
      break;
    case 'courtyard':
      placeStatic(createNeonKoiPondPavilion(mats), -6.8, 0, -5.2, 0.4, 0.9);
      addAct(createNightMarketSteamAct(mats, 6.4, 0, 4.6, -0.6, 0.5, 0.85));
      break;
    case 'gasstation':
      addAct(createHoverbikePatrolAct(mats, -5.6, 0.1, 4.2, Math.PI / 2, 4.4, 0.3, 0.9));
      addAct(createDroneDockCycleAct(mats, 6.4, 0, -4.6, -0.4, 2.2, 1.1, 0.9));
      break;
    case 'library':
      placeStatic(createCyberSubwayEntrance(mats), -6.6, 0, 5.2, 0.45, 0.86);
      placeStatic(createNeonKoiPondPavilion(mats), 6.2, 0, -4.8, -0.3, 0.84);
      break;
    case 'village':
      placeStatic(createNeonDragonArchway(mats), 0, 0, -10.8, 0, 0.86);
      addAct(createNightMarketSteamAct(mats, -5.4, 0, 4.2, 0.5, 1.2, 0.86));
      break;
    case 'boardwalk':
      addAct(createHoloBillboardSweepAct(mats, -7.4, 0, -6.4, 0.5, 2.1, 0.88));
      addAct(createDroneDockCycleAct(mats, 6.4, 0, 3.8, -0.5, 2.5, 0.8, 0.9));
      break;
    case 'terminal':
      placeStatic(createCyberBulletTrainNose(mats), -6.2, 0, -6.8, 0.35, 0.94);
      addAct(createDroneDockCycleAct(mats, 6.6, 0, 4.2, -0.45, 2.3, 1.3, 0.92));
      break;
    case 'riverside':
      placeStatic(createNeonKoiPondPavilion(mats), 5.8, 0, -4.8, -0.5, 0.9);
      addAct(createHoverbikePatrolAct(mats, -5.8, 0.15, 3.6, Math.PI / 2, 4.6, 0.9, 0.88));
      break;
    case 'z30':
      placeStatic(createHorrorDecontamChamber(mats), -2.4, 0, -4.2, 0.25, 0.84);
      addAct(createHorrorServerBlinkAct(mats, 2.5, 0, -5.4, -0.25, 0.4, 0.82));
      break;
    case 'z32':
      addAct(createHorrorServerBlinkAct(mats, -2.6, 0, -3.6, 0.35, 0.9, 0.82));
      placeStatic(createHorrorDecontamChamber(mats), 2.8, 0, -4.6, -0.35, 0.82);
      break;
    case 'z35':
      placeStatic(createHorrorDecontamChamber(mats), -2.2, 0, -3.8, 0.3, 0.84);
      addAct(createHorrorServerBlinkAct(mats, 2.4, 0, -4.4, -0.3, 1.4, 0.82));
      break;
    case 'z38':
      addAct(createHorrorServerBlinkAct(mats, -2.1, 0, -3.9, 0.25, 1.9, 0.82));
      placeStatic(createHorrorDecontamChamber(mats), 2.3, 0, -4.2, -0.25, 0.82);
      break;
    case 'z40':
      placeStatic(createHorrorDecontamChamber(mats), -2.5, 0, -4.4, 0.3, 0.84);
      addAct(createHorrorServerBlinkAct(mats, 2.6, 0, -4.8, -0.3, 2.3, 0.82));
      break;
    case 'z43':
      addAct(createHorrorServerBlinkAct(mats, -2.4, 0, -4.2, 0.25, 2.8, 0.82));
      placeStatic(createHorrorDecontamChamber(mats), 2.5, 0, -4.6, -0.25, 0.84);
      break;
  }

  if (staticAdded.length > 0 && world.wireframeGroup) {
    appendStaticWireframesToLayer(staticAdded, world.wireframeGroup, 'props', mats.wireframeLine);
  }

  if (acts.length > 0) {
    const prevUpdate = world.update;
    world.update = (dt: number, elapsed: number) => {
      if (typeof prevUpdate === 'function') {
        prevUpdate(dt, elapsed);
      }
      for (let i = 0; i < acts.length; i++) {
        acts[i].update(dt, elapsed);
      }
    };
  }
}
