import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { createScalePedestrian, animatePedestrianRig } from './geometryBuilders';
import type { SceneId, WorldSceneBundle } from './types';

/**
 * Lightweight themed micro-life acts for the non-basketball scenes:
 * pacing pedestrians, bobbing boats on the water, and gently swaying lantern
 * strings. Each act returns a group plus an update callback; the host world's
 * extra update loop drives them every frame.
 */

export interface ActHandle {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

export interface PacerOptions {
  from: THREE.Vector3;
  to: THREE.Vector3;
  period?: number;
  seed?: number;
  dark?: boolean;
}

export function createPacer(mats: SceneMaterialLibrary, opts: PacerOptions): ActHandle {
  const ped = createScalePedestrian(mats, opts.dark ?? false);
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  group.add(ped);
  const from = opts.from.clone();
  const to = opts.to.clone();
  const period = opts.period ?? 9;
  const seed = opts.seed ?? 0;
  let walkPhase = 0;

  const dir = new THREE.Vector3().subVectors(to, from);
  const baseFacing = Math.atan2(dir.x, dir.z);

  const update = (_dt: number, elapsed: number) => {
    const raw = (elapsed / period) % 2;
    const s = raw < 1 ? raw : 2 - raw;
    const goingTo = raw < 1;
    const pos = new THREE.Vector3().lerpVectors(from, to, s);
    ped.position.copy(pos);

    const facing = goingTo ? baseFacing : baseFacing + Math.PI;
    ped.rotation.y = THREE.MathUtils.damp(ped.rotation.y, facing, 8, _dt);

    // Constant-ish pace; blend keeps the rig in a walk cycle while moving.
    walkPhase += _dt * 4.2;
    animatePedestrianRig(ped, walkPhase, 0.8, elapsed, seed);
  };

  return { group, update };
}

export interface BoatOptions {
  base: THREE.Vector3;
  scale?: number;
  seed?: number;
}

export function createBobbingBoat(mats: SceneMaterialLibrary, opts: BoatOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const scale = opts.scale ?? 1;
  const seed = opts.seed ?? 0;

  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5 * scale, 0.34 * scale, 0.62 * scale), mats.bargeHull);
  hull.position.y = 0.17 * scale;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.5 * scale, 0.3 * scale, 0.42 * scale), mats.bargeDeck);
  cabin.position.set(-0.2 * scale, 0.46 * scale, 0);
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.05 * scale, 0.7 * scale, 0.05 * scale), mats.metalPole);
  mast.position.set(0.35 * scale, 0.6 * scale, 0);
  group.add(hull, cabin, mast);

  const base = opts.base.clone();
  const update = (_dt: number, elapsed: number) => {
    const wave = Math.sin(elapsed * 0.9 + seed);
    const wave2 = Math.cos(elapsed * 0.6 + seed * 1.3);
    group.position.set(
      base.x + wave2 * 0.25,
      base.y + wave * 0.08,
      base.z + Math.sin(elapsed * 0.5 + seed) * 0.2,
    );
    group.rotation.z = wave * 0.06;
    group.rotation.x = wave2 * 0.05;
  };

  return { group, update };
}

/** Tiny swaying string of facet lanterns strung between two points. */
export function createLanternString(
  mats: SceneMaterialLibrary,
  opts: { from: THREE.Vector3; to: THREE.Vector3; count?: number; seed?: number },
): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const count = opts.count ?? 6;
  const seed = opts.seed ?? 0;
  const from = opts.from.clone();
  const to = opts.to.clone();
  const lanterns: THREE.Mesh[] = [];

  for (let i = 0; i < count; i++) {
    const k = count === 1 ? 0.5 : i / (count - 1);
    const p = new THREE.Vector3().lerpVectors(from, to, k);
    p.y -= Math.sin(k * Math.PI) * 0.25; // sag
    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.16, 0.12),
      i % 2 === 0 ? mats.kioskGlow : mats.neonCyan,
    );
    lamp.position.copy(p);
    group.add(lamp);
    lanterns.push(lamp);
  }

  const update = (_dt: number, elapsed: number) => {
    for (let i = 0; i < lanterns.length; i++) {
      const lamp = lanterns[i];
      lamp.rotation.z = Math.sin(elapsed * 1.4 + seed + i * 0.6) * 0.18;
    }
  };

  return { group, update };
}

/**
 * Builds the themed micro-life acts for a scene and returns the combined update.
 * Acts are placed in world space; each scene gets a small, restrained set so
 * silhouettes stay clean and the reference composition is unchanged.
 */
export function attachMiniLife(
  id: SceneId,
  world: WorldSceneBundle,
  mats: SceneMaterialLibrary,
): (dt: number, elapsed: number) => void {
  const acts: ActHandle[] = [];
  const ground = 0.05;

  const push = (act: ActHandle, layer: 'props' | 'focal' | 'ground') => {
    if (layer === 'focal') world.focalGroup.add(act.group);
    else if (layer === 'ground') world.groundGroup.add(act.group);
    else world.propsGroup.add(act.group);
    acts.push(act);
  };

  switch (id) {
    case 'canal':
    case 'dock':
    case 'boardwalk':
    case 'riverside':
    case 'village': {
      const boat = createBobbingBoat(mats, {
        base: new THREE.Vector3(2.5, 0.1, -6.5),
        scale: 0.9,
        seed: id.length,
      });
      push(boat, 'ground');
      break;
    }
    case 'market':
    case 'cinema':
    case 'terminal':
    case 'station':
    case 'konbini':
    case 'street': {
      const string = createLanternString(mats, {
        from: new THREE.Vector3(-4.5, 2.6, 2.5),
        to: new THREE.Vector3(4.5, 2.6, -2.5),
        count: 6,
        seed: id.length,
      });
      push(string, 'props');
      const pacer = createPacer(mats, {
        from: new THREE.Vector3(-3.4, ground, 3.0),
        to: new THREE.Vector3(3.4, ground, -3.0),
        period: 11,
        seed: id.length,
      });
      push(pacer, 'props');
      break;
    }
    default:
      break;
  }

  return (dt: number, elapsed: number) => {
    for (const act of acts) act.update(dt, elapsed);
  };
}
