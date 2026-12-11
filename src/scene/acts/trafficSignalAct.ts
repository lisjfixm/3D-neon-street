import * as THREE from 'three';
import { SceneMaterialLibrary } from '../materials';
import { createTrafficSignalGantry } from '../sculptedPropsV21';
import { ActHandle } from './actHandle';
import { computeTrafficSignalPhase, TrafficSignalState } from './v21ActsPhase';

export interface TrafficSignalActOptions {
  pos: THREE.Vector3;
  rotY?: number;
  armLength?: number;
  cycleSec?: number;
  offset?: number;
}

export function createTrafficSignalAct(
  mats: SceneMaterialLibrary,
  opts: TrafficSignalActOptions,
): ActHandle {
  const rig = createTrafficSignalGantry(mats, opts.armLength ?? 2.8);
  rig.group.userData.isDynamic = true;
  rig.group.position.copy(opts.pos);
  rig.group.rotation.y = opts.rotY ?? 0;

  const redMat = rig.redLens.material as THREE.MeshStandardMaterial;
  const amberMat = rig.amberLens.material as THREE.MeshStandardMaterial;
  const greenMat = rig.greenLens.material as THREE.MeshStandardMaterial;
  const walkMat = rig.walkIndicator.material as THREE.MeshStandardMaterial;

  const cycleSec = opts.cycleSec ?? 12;
  const offset = opts.offset ?? 0;
  let lastState: TrafficSignalState | null = null;

  const update = (_dt: number, elapsed: number) => {
    const state = computeTrafficSignalPhase(elapsed, cycleSec, offset);
    if (state === lastState) return;
    lastState = state;
    redMat.emissiveIntensity = state === 'red' ? 2.4 : 0.08;
    amberMat.emissiveIntensity = state === 'amber' ? 2.4 : 0.08;
    greenMat.emissiveIntensity = state === 'green' ? 2.2 : 0.08;
    walkMat.emissiveIntensity = state === 'red' ? 1.8 : 0.15;
  };

  update(0, 0);
  return { group: rig.group, update };
}
