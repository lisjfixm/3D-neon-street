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

/** Small bird looping across the sky on a gentle arc, wings flapping. */
export interface BirdFlybyOptions {
  base: THREE.Vector3;
  range?: number;
  arc?: number;
  period?: number;
  seed?: number;
  reverse?: boolean;
}

export function createBirdFlyby(mats: SceneMaterialLibrary, opts: BirdFlybyOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;
  const period = opts.period ?? 22;
  const range = opts.range ?? 18;
  const arc = opts.arc ?? 1.1;
  const dir = opts.reverse ? -1 : 1;

  const bodyMat = mats.pedestrianDark;
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.22), bodyMat);
  const wingGeo = new THREE.BoxGeometry(0.02, 0.02, 0.16);
  const wingL = new THREE.Group();
  const wingLMesh = new THREE.Mesh(wingGeo, bodyMat);
  wingLMesh.position.z = 0.1;
  wingL.add(wingLMesh);
  const wingR = new THREE.Group();
  const wingRMesh = new THREE.Mesh(wingGeo, bodyMat);
  wingRMesh.position.z = -0.1;
  wingR.add(wingRMesh);
  group.add(body, wingL, wingR);

  const base = opts.base.clone();
  const update = (_dt: number, elapsed: number) => {
    const t = (elapsed / period) % 1;
    group.position.set(
      base.x + (t - 0.5) * 2 * range * dir,
      base.y + Math.sin(t * Math.PI) * arc,
      base.z + Math.sin(t * Math.PI * 2 + seed) * 0.8,
    );
    group.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    const flap = Math.sin(elapsed * 8.5 + seed) * 0.55;
    wingL.rotation.x = flap;
    wingR.rotation.x = -flap;
    group.rotation.z = Math.sin(elapsed * 0.9 + seed) * 0.08;
  };

  return { group, update };
}

/** A standing figure idling with breathing and a slow look-around. */
export interface IdleBystanderOptions {
  pos: THREE.Vector3;
  facing?: number;
  seed?: number;
  dark?: boolean;
  cup?: boolean;
}

export function createIdleBystander(mats: SceneMaterialLibrary, opts: IdleBystanderOptions): ActHandle {
  const ped = createScalePedestrian(mats, opts.dark ?? false);
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  group.add(ped);
  group.position.copy(opts.pos);
  group.rotation.y = opts.facing ?? 0;
  const seed = opts.seed ?? 0;
  let phase = 0;

  const update = (dt: number, elapsed: number) => {
    phase += dt * 1.15;
    animatePedestrianRig(ped, phase, 0.08, elapsed, seed, { holdRightCup: opts.cup });
  };

  return { group, update };
}

/** A small hovering holographic panel that bobs, slowly yaws and breathes in scale. */
export interface HoloPanelOptions {
  pos: THREE.Vector3;
  mat: THREE.MeshStandardMaterial;
  seed?: number;
  width?: number;
}

export function createHoverHoloPanel(opts: HoloPanelOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;
  const w = opts.width ?? 0.9;

  const holoMat = new THREE.MeshBasicMaterial({
    color: opts.mat.emissive.clone(),
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const panel = new THREE.Mesh(new THREE.BoxGeometry(w, w * 1.25, 0.04), holoMat);
  const inner = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, w * 0.7, 0.045), holoMat);
  group.add(panel, inner);

  const base = opts.pos.clone();
  const update = (_dt: number, elapsed: number) => {
    group.position.set(
      base.x,
      base.y + Math.sin(elapsed * 0.9 + seed) * 0.14,
      base.z,
    );
    group.rotation.y = Math.sin(elapsed * 0.4 + seed) * 0.28;
    group.scale.setScalar(1 + Math.sin(elapsed * 1.25 + seed) * 0.04);
  };

  return { group, update };
}

/** A small surveillance drone that hovers in a slow patrol orbit with spinning rotors. */
export interface HoverDroneOptions {
  pos: THREE.Vector3;
  radius?: number;
  orbitSpeed?: number;
  seed?: number;
  scale?: number;
}

export function createHoverDrone(mats: SceneMaterialLibrary, opts: HoverDroneOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;
  const radius = opts.radius ?? 1.1;
  const orbitSpeed = opts.orbitSpeed ?? 0.35;
  const s = opts.scale ?? 1;

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.34 * s, 0.14 * s, 0.3 * s), mats.metalPole);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12 * s, 0.1, 0.12 * s), mats.neonTeal);
  nose.position.set(0, 0.01, 0.18 * s);
  group.add(body, nose);

  const rotors: THREE.Group[] = [];
  const armGeo = new THREE.BoxGeometry(0.4 * s, 0.03 * s, 0.03 * s);
  const rotorGeo = new THREE.BoxGeometry(0.3 * s, 0.012 * s, 0.05 * s);
  const armPositions: Array<[number, number, number]> = [
    [0.16 * s, 0, 0.14 * s],
    [-0.16 * s, 0, 0.14 * s],
    [0.16 * s, 0, -0.14 * s],
    [-0.16 * s, 0, -0.14 * s],
  ];
  for (const [ax, ay, az] of armPositions) {
    const arm = new THREE.Mesh(armGeo, mats.metalPole);
    arm.position.set(ax, ay, az);
    arm.rotation.y = ax > 0 ? Math.PI / 4 : -Math.PI / 4;
    const rotor = new THREE.Group();
    rotor.position.set(ax * 1.35, 0.04 * s, az * 1.35);
    rotor.add(new THREE.Mesh(rotorGeo, mats.tireDark));
    group.add(arm, rotor);
    rotors.push(rotor);
  }

  const base = opts.pos.clone();
  const update = (_dt: number, elapsed: number) => {
    const ang = elapsed * orbitSpeed + seed;
    group.position.set(
      base.x + Math.cos(ang) * radius,
      base.y + Math.sin(elapsed * 1.1 + seed) * 0.08,
      base.z + Math.sin(ang) * radius,
    );
    group.rotation.y = -ang;
    for (const rotor of rotors) rotor.rotation.y = elapsed * 28 + seed;
  };

  return { group, update };
}

/** A tethered cluster of faceted balloons swaying gently above an anchor point. */
export interface BalloonClusterOptions {
  pos: THREE.Vector3;
  mat: THREE.MeshStandardMaterial;
  seed?: number;
  count?: number;
  floatHeight?: number;
}

export function createBalloonCluster(mats: SceneMaterialLibrary, opts: BalloonClusterOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;
  const count = opts.count ?? 3;
  const floatH = opts.floatHeight ?? 1.7;
  const balloons: Array<{ mesh: THREE.Mesh; phase: number }> = [];

  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const off = new THREE.Vector3(Math.cos(ang) * 0.18, 0, Math.sin(ang) * 0.18);
    const balloon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), opts.mat);
    balloon.position.set(off.x, floatH + (i % 2) * 0.12, off.z);
    const string = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, floatH, 4),
      mats.metalPole,
    );
    string.position.set(off.x * 0.5, floatH * 0.5, off.z * 0.5);
    group.add(balloon, string);
    balloons.push({ mesh: balloon, phase: seed + i * 0.7 });
  }

  const base = opts.pos.clone();
  const update = (_dt: number, elapsed: number) => {
    group.position.copy(base);
    group.rotation.z = Math.sin(elapsed * 0.7 + seed) * 0.06;
    group.rotation.x = Math.cos(elapsed * 0.55 + seed) * 0.05;
    for (const b of balloons) {
      b.mesh.position.y = floatH + Math.sin(elapsed * 1.2 + b.phase) * 0.05;
    }
  };

  return { group, update };
}

/** Tiny swaying string of facet lanterns strung between two points. */
export interface LanternStringOptions {
  from: THREE.Vector3;
  to: THREE.Vector3;
  count?: number;
  seed?: number;
}

export function createLanternString(
  mats: SceneMaterialLibrary,
  opts: LanternStringOptions,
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

  // --- New micro-life: sky flybys, idle bystanders, hovering holo panels ---
  const birdScenes: Array<[SceneId, THREE.Vector3, number, number, number, number]> = [
    ['rooftop', new THREE.Vector3(0, 7.5, -10), 16, 1.2, 24, 11],
    ['dock', new THREE.Vector3(0, 6.0, -12), 20, 1.1, 23, 13],
    ['riverside', new THREE.Vector3(0, 5.5, -12), 18, 1.0, 20, 15],
    ['village', new THREE.Vector3(0, 6.0, -10), 18, 1.1, 24, 16],
    ['station', new THREE.Vector3(0, 6.5, -12), 16, 0.9, 22, 17],
    ['courtyard', new THREE.Vector3(0, 7.0, -12), 18, 1.2, 23, 18],
    ['overpass', new THREE.Vector3(0, 8.0, -12), 20, 1.2, 25, 19],
    ['gasstation', new THREE.Vector3(0, 6.0, -12), 20, 1.0, 22, 20],
    ['skybar', new THREE.Vector3(0, 8.0, -12), 18, 1.1, 24, 21],
    ['street', new THREE.Vector3(0, 7.0, -10), 18, 1.0, 21, 22],
  ];
  for (const [sid, base, range, arc, period, seed] of birdScenes) {
    if (sid !== id) continue;
    push(
      createBirdFlyby(mats, { base, range, arc, period, seed }),
      'props',
    );
  }

  const bystanderScenes: Array<{
    sid: SceneId;
    pos: THREE.Vector3;
    facing: number;
    seed: number;
    dark?: boolean;
    cup?: boolean;
  }> = [
    { sid: 'street', pos: new THREE.Vector3(-2.7, ground, 1.8), facing: 0.6, seed: 31 },
    { sid: 'konbini', pos: new THREE.Vector3(2.6, ground, 1.4), facing: -0.5, seed: 32, dark: true },
    { sid: 'market', pos: new THREE.Vector3(-2.8, ground, -1.6), facing: 0.3, seed: 33 },
    { sid: 'cinema', pos: new THREE.Vector3(2.7, ground, 1.2), facing: -0.4, seed: 34, cup: true },
    { sid: 'terminal', pos: new THREE.Vector3(-2.6, ground, 1.8), facing: 0.5, seed: 35 },
    { sid: 'station', pos: new THREE.Vector3(2.8, ground, -1.4), facing: -0.6, seed: 36, dark: true },
    { sid: 'courtyard', pos: new THREE.Vector3(-2.6, ground, 2.2), facing: 0.2, seed: 37 },
    { sid: 'garage', pos: new THREE.Vector3(-3.2, 0.0, 2.0), facing: 0.7, seed: 38, dark: true },
    { sid: 'gasstation', pos: new THREE.Vector3(3.4, 0.02, 2.4), facing: -0.5, seed: 39 },
  ];
  for (const b of bystanderScenes) {
    if (b.sid !== id) continue;
    push(
      createIdleBystander(mats, { pos: b.pos, facing: b.facing, seed: b.seed, dark: b.dark, cup: b.cup }),
      'props',
    );
  }

  const holoScenes: Array<{
    sid: SceneId;
    pos: THREE.Vector3;
    mat: THREE.MeshStandardMaterial;
    seed: number;
  }> = [
    { sid: 'street', pos: new THREE.Vector3(0, 3.1, -1.5), mat: mats.neonMagenta, seed: 41 },
    { sid: 'skybar', pos: new THREE.Vector3(0, 2.6, -3.0), mat: mats.neonCyan, seed: 42 },
    { sid: 'terminal', pos: new THREE.Vector3(2.6, 3.0, -2.0), mat: mats.neonCyan, seed: 43 },
    { sid: 'market', pos: new THREE.Vector3(-2.4, 2.9, -2.0), mat: mats.neonOrange, seed: 44 },
    { sid: 'cinema', pos: new THREE.Vector3(0, 3.2, -1.0), mat: mats.neonMagenta, seed: 45 },
    { sid: 'boardwalk', pos: new THREE.Vector3(0, 3.0, -6.0), mat: mats.neonTeal, seed: 46 },
    { sid: 'overpass', pos: new THREE.Vector3(0, 3.4, -3.0), mat: mats.neonPurple, seed: 47 },
    { sid: 'courtyard', pos: new THREE.Vector3(0, 3.2, -6.0), mat: mats.neonTeal, seed: 48 },
    { sid: 'gasstation', pos: new THREE.Vector3(0, 3.0, -1.0), mat: mats.neonYellow, seed: 49 },
    { sid: 'konbini', pos: new THREE.Vector3(2.6, 3.0, -2.0), mat: mats.neonCyan, seed: 50 },
  ];
  for (const h of holoScenes) {
    if (h.sid !== id) continue;
    push(createHoverHoloPanel({ pos: h.pos, mat: h.mat, seed: h.seed }), 'props');
  }

  const droneScenes: Array<{
    sid: SceneId;
    pos: THREE.Vector3;
    seed: number;
  }> = [
    { sid: 'street', pos: new THREE.Vector3(0, 2.4, -2.0), seed: 61 },
    { sid: 'skybar', pos: new THREE.Vector3(0, 2.6, -2.0), seed: 62 },
    { sid: 'terminal', pos: new THREE.Vector3(2.2, 2.6, -2.0), seed: 63 },
    { sid: 'overpass', pos: new THREE.Vector3(0, 3.0, -2.0), seed: 64 },
    { sid: 'garage', pos: new THREE.Vector3(-1.5, 2.4, -2.0), seed: 65 },
    { sid: 'gasstation', pos: new THREE.Vector3(0, 2.6, -1.0), seed: 66 },
    { sid: 'konbini', pos: new THREE.Vector3(2.2, 2.9, -1.6), seed: 67 },
    { sid: 'market', pos: new THREE.Vector3(-2.2, 2.4, -1.6), seed: 68 },
  ];
  for (const d of droneScenes) {
    if (d.sid !== id) continue;
    push(createHoverDrone(mats, { pos: d.pos, seed: d.seed }), 'props');
  }

  const balloonScenes: Array<{
    sid: SceneId;
    pos: THREE.Vector3;
    mat: THREE.MeshStandardMaterial;
    seed: number;
  }> = [
    { sid: 'market', pos: new THREE.Vector3(-2.6, ground, 2.0), mat: mats.neonMagenta, seed: 71 },
    { sid: 'village', pos: new THREE.Vector3(2.6, ground, 2.0), mat: mats.neonYellow, seed: 72 },
    { sid: 'cinema', pos: new THREE.Vector3(2.6, ground, 2.0), mat: mats.neonCyan, seed: 73 },
    { sid: 'street', pos: new THREE.Vector3(2.6, ground, 2.2), mat: mats.neonOrange, seed: 74 },
    { sid: 'riverside', pos: new THREE.Vector3(-2.6, ground, 2.0), mat: mats.neonYellow, seed: 75 },
  ];
  for (const b of balloonScenes) {
    if (b.sid !== id) continue;
    push(createBalloonCluster(mats, { pos: b.pos, mat: b.mat, seed: b.seed }), 'props');
  }

  return (dt: number, elapsed: number) => {
    for (const act of acts) act.update(dt, elapsed);
  };
}
