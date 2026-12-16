import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { createScalePedestrian, animatePedestrianRig, tagMesh } from './geometryBuilders';
import type { SceneId, WorldSceneBundle } from './types';
import { computeHoverShadowFade, HOVER_SHADOW_MIN_HEIGHT } from './hoverShadow';
import { keepSharedGeometry } from './sceneOptimizer';
import type { ActHandle } from './acts/actHandle';
import { createWaterRipple } from './acts/waterRipples';
import { createPendulumLamp } from './acts/pendulumLamp';
import { createWavingFlag } from './acts/wavingFlag';
import { createStrayDog } from './acts/strayDog';
import { createWindSpinner } from './acts/windSpinner';
import { createButterfly } from './acts/butterfly';
import { createHoveringInsect } from './acts/hoveringInsect';
import { createEaveTassel } from './acts/eaveTassel';

export type { ActHandle };

// Shared soft blob shadow plane for hovering actors. The shadow sits on the
// floor plane inside a wrapper group, so it follows the actor's horizontal
// motion without inheriting its vertical bob, yaw or breathing scale.
const hoverShadowGeo = new THREE.PlaneGeometry(0.82, 0.82);
hoverShadowGeo.rotateX(-Math.PI / 2);
keepSharedGeometry(hoverShadowGeo);

// Cloned (non-shared) shadow material so per-actor height fade does not mutate
// the shared contactShadow library material; the clone is disposed with the world.
function createHoverShadow(
  mats: SceneMaterialLibrary,
  baseY: number,
  floorY: number,
): THREE.Mesh {
  const hoverH = Math.max(HOVER_SHADOW_MIN_HEIGHT, baseY - floorY);
  const fade = computeHoverShadowFade(hoverH);
  const mat = mats.contactShadow.clone();
  mat.opacity = mats.contactShadow.opacity * fade;
  const shadow = tagMesh(new THREE.Mesh(hoverShadowGeo, mat), { isOverlay: true });
  shadow.position.y = floorY - baseY;
  shadow.renderOrder = 2;
  shadow.scale.setScalar(fade);
  return shadow;
}

/**
 * Lightweight themed micro-life acts for the non-basketball scenes:
 * pacing pedestrians, bobbing boats on the water, and gently swaying lantern
 * strings. Each act returns a group plus an update callback; the host world's
 * extra update loop drives them every frame.
 */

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
    ped.position.lerpVectors(from, to, s);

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
  mat?: THREE.MeshStandardMaterial;
}

export function createBirdFlyby(mats: SceneMaterialLibrary, opts: BirdFlybyOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;
  const period = opts.period ?? 22;
  const range = opts.range ?? 18;
  const arc = opts.arc ?? 1.1;
  const dir = opts.reverse ? -1 : 1;

  const bodyMat = opts.mat ?? mats.pedestrianDark;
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
  /** Floor plane Y the ground shadow rests on; defaults to the shared street floor. */
  floorY?: number;
}

export function createHoverHoloPanel(mats: SceneMaterialLibrary, opts: HoloPanelOptions): ActHandle {
  const floorY = opts.floorY ?? 0.05;
  const wrapper = new THREE.Group();
  wrapper.userData.isDynamic = true;
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  wrapper.add(group);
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
  wrapper.position.copy(base);
  const shadow = createHoverShadow(mats, base.y, floorY);
  wrapper.add(shadow);

  const update = (_dt: number, elapsed: number) => {
    const bob = Math.sin(elapsed * 0.9 + seed) * 0.14;
    group.position.set(0, bob, 0);
    group.rotation.y = Math.sin(elapsed * 0.4 + seed) * 0.28;
    group.scale.setScalar(1 + Math.sin(elapsed * 1.25 + seed) * 0.04);
    // Shadow stays on the floor under the panel; shrink slightly as it bobs up.
    shadow.scale.setScalar(computeHoverShadowFade(base.y + bob - floorY));
  };

  return { group: wrapper, update };
}

/** A small surveillance drone that hovers in a slow patrol orbit with spinning rotors. */
export interface HoverDroneOptions {
  pos: THREE.Vector3;
  radius?: number;
  orbitSpeed?: number;
  seed?: number;
  scale?: number;
  /** Floor plane Y the ground shadow rests on; defaults to the shared street floor. */
  floorY?: number;
}

export function createHoverDrone(mats: SceneMaterialLibrary, opts: HoverDroneOptions): ActHandle {
  const floorY = opts.floorY ?? 0.05;
  const wrapper = new THREE.Group();
  wrapper.userData.isDynamic = true;
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  wrapper.add(group);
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
  wrapper.position.copy(base);
  const shadow = createHoverShadow(mats, base.y, floorY);
  wrapper.add(shadow);

  const update = (_dt: number, elapsed: number) => {
    const ang = elapsed * orbitSpeed + seed;
    const ox = Math.cos(ang) * radius;
    const oz = Math.sin(ang) * radius;
    const bob = Math.sin(elapsed * 1.1 + seed) * 0.08;
    group.position.set(ox, bob, oz);
    group.rotation.y = -ang;
    for (const rotor of rotors) rotor.rotation.y = elapsed * 28 + seed;
    // Ground shadow tracks the orbit's horizontal offset at floor level.
    shadow.position.x = ox;
    shadow.position.z = oz;
    shadow.scale.setScalar(computeHoverShadowFade(base.y + bob - floorY));
  };

  return { group: wrapper, update };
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

/** A seated low-poly cat that breathes, swishes its tail and slowly looks around. */
export interface SittingCatOptions {
  pos: THREE.Vector3;
  facing?: number;
  seed?: number;
  mat?: THREE.MeshStandardMaterial;
}

export function createSittingCat(mats: SceneMaterialLibrary, opts: SittingCatOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;
  const bodyMat = opts.mat ?? mats.burlapTan;

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.26), bodyMat);
  body.position.y = 0.15;
  const head = new THREE.Group();
  head.position.set(0, 0.34, 0.06);
  const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), bodyMat);
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.09, 4), bodyMat);
  earL.position.set(-0.06, 0.12, 0);
  const earR = earL.clone();
  earR.position.x = 0.06;
  head.add(headBox, earL, earR);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.14, -0.14);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.26, 4), bodyMat);
  tail.position.z = -0.08;
  tail.rotation.x = -0.7;
  tailPivot.add(tail);

  group.add(body, head, tailPivot);
  group.position.copy(opts.pos);
  group.rotation.y = opts.facing ?? 0;

  const update = (_dt: number, elapsed: number) => {
    tailPivot.rotation.y = Math.sin(elapsed * 1.6 + seed) * 0.5;
    head.rotation.y = Math.sin(elapsed * 0.5 + seed) * 0.35;
    body.scale.y = 1 + Math.sin(elapsed * 1.3 + seed) * 0.03;
  };

  return { group, update };
}

/** A parked bicycle gently rocking on its kickstand, wheels and frame in low-poly blocks. */
export interface ParkedBikeOptions {
  pos: THREE.Vector3;
  facing?: number;
  seed?: number;
}

export function createParkedBike(mats: SceneMaterialLibrary, opts: ParkedBikeOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;

  const wheelGeo = new THREE.TorusGeometry(0.32, 0.035, 6, 12);
  const wheelL = new THREE.Mesh(wheelGeo, mats.tireDark);
  wheelL.position.set(-0.34, 0.32, 0);
  const wheelR = new THREE.Mesh(wheelGeo, mats.tireDark);
  wheelR.position.set(0.34, 0.32, 0);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.06), mats.metalPole);
  frame.position.y = 0.42;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.08), mats.tireDark);
  seat.position.set(-0.12, 0.6, 0);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.22), mats.metalPole);
  bar.position.set(0.3, 0.58, 0);
  group.add(wheelL, wheelR, frame, seat, bar);

  group.position.copy(opts.pos);
  group.rotation.y = opts.facing ?? 0;
  const baseRock = 0;

  const update = (_dt: number, elapsed: number) => {
    group.rotation.z = baseRock + Math.sin(elapsed * 0.8 + seed) * 0.03;
  };

  return { group, update };
}

/** A small vent fan whose three blades spin on a fixed housing. */
export interface VentFanOptions {
  pos: THREE.Vector3;
  seed?: number;
  speed?: number;
  scale?: number;
}

export function createVentFan(mats: SceneMaterialLibrary, opts: VentFanOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;
  const speed = opts.speed ?? 6;
  const s = opts.scale ?? 1;

  const housing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24 * s, 0.24 * s, 0.08 * s, 8),
    mats.ductMetal,
  );
  const rotor = new THREE.Group();
  const bladeGeo = new THREE.BoxGeometry(0.06 * s, 0.02 * s, 0.34 * s);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(bladeGeo, mats.metalPole);
    blade.rotation.y = (i / 3) * Math.PI * 2;
    blade.position.z = 0.12 * s;
    const holder = new THREE.Group();
    holder.rotation.y = (i / 3) * Math.PI * 2;
    holder.add(blade);
    rotor.add(holder);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.06 * s, 0.1 * s, 6), mats.tireDark);
  group.add(housing, rotor, hub);
  group.position.copy(opts.pos);

  const update = (_dt: number, elapsed: number) => {
    rotor.rotation.y = elapsed * speed + seed;
  };

  return { group, update };
}

/** A hanging wind chime: a top bar with four tubes swinging in a slow breeze. */
export interface WindChimeOptions {
  pos: THREE.Vector3;
  seed?: number;
}

export function createWindChime(mats: SceneMaterialLibrary, opts: WindChimeOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;

  const top = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.08), mats.metalPole);
  top.position.y = 0.42;
  const tubes: THREE.Group[] = [];
  const offsets: Array<[number, number]> = [
    [-0.15, 0],
    [-0.05, 0.04],
    [0.05, -0.04],
    [0.15, 0],
  ];
  for (const [ox, oz] of offsets) {
    const pivot = new THREE.Group();
    pivot.position.set(ox, 0.4, oz);
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.28 + Math.abs(ox) * 0.4, 4),
      mats.metalPole,
    );
    tube.position.y = -0.16;
    pivot.add(tube);
    group.add(pivot);
    tubes.push(pivot);
  }
  const clapper = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), mats.tireDark);
  clapper.position.y = 0.12;
  group.add(top, clapper);

  group.position.copy(opts.pos);

  const update = (_dt: number, elapsed: number) => {
    for (let i = 0; i < tubes.length; i++) {
      const t = tubes[i];
      t.rotation.x = Math.sin(elapsed * 0.9 + seed + i * 0.5) * 0.12;
      t.rotation.z = Math.cos(elapsed * 0.7 + seed + i * 0.4) * 0.1;
    }
    clapper.rotation.y = elapsed * 0.4;
  };

  return { group, update };
}

/** A distant hot-air balloon drifting slowly across the sky with a gentle vertical bob. */
export interface DistantBalloonOptions {
  base: THREE.Vector3;
  range?: number;
  period?: number;
  seed?: number;
  reverse?: boolean;
  mat?: THREE.MeshStandardMaterial;
}

export function createDistantBalloon(mats: SceneMaterialLibrary, opts: DistantBalloonOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;
  const range = opts.range ?? 26;
  const period = opts.period ?? 60;
  const dir = opts.reverse ? -1 : 1;

  const envelope = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 8, 6),
    opts.mat ?? mats.neonOrange,
  );
  envelope.scale.y = 1.15;
  const basket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.22), mats.woodBrown);
  basket.position.y = -0.72;
  const ropeL = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.3, 4), mats.metalPole);
  ropeL.position.set(-0.1, -0.45, 0);
  const ropeR = ropeL.clone();
  ropeR.position.x = 0.1;
  group.add(envelope, basket, ropeL, ropeR);

  const base = opts.base.clone();
  const update = (_dt: number, elapsed: number) => {
    const t = (elapsed / period) % 1;
    group.position.set(
      base.x + (t - 0.5) * 2 * range * dir,
      base.y + Math.sin(elapsed * 0.4 + seed) * 0.3,
      base.z,
    );
    group.rotation.y = Math.sin(elapsed * 0.2 + seed) * 0.1;
  };

  return { group, update };
}

/** A fish that leaps out of the water on a repeating arc, then slips back below the surface. */
export interface FishLeapOptions {
  base: THREE.Vector3;
  seed?: number;
  period?: number;
}

export function createFishLeap(mats: SceneMaterialLibrary, opts: FishLeapOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;
  const period = opts.period ?? 7;

  const body = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 6), mats.lifebuoyOrange);
  body.rotation.z = Math.PI / 2;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.1), mats.lifebuoyOrange);
  tail.position.x = -0.18;
  group.add(body, tail);
  const base = opts.base.clone();

  const update = (_dt: number, elapsed: number) => {
    const t = (elapsed + seed * period) % period / period;
    const arc = Math.sin(t * Math.PI);
    group.position.set(
      base.x + (t - 0.5) * 0.6,
      base.y + arc * 0.7,
      base.z + Math.sin(t * Math.PI * 2 + seed) * 0.15,
    );
    group.rotation.z = -Math.PI / 2 + arc * 0.6;
    group.visible = arc > 0.08;
  };

  return { group, update };
}

/** A periodic firework burst: emissive facets expanding radially and fading into the dark. */
export interface FireworkBurstOptions {
  pos: THREE.Vector3;
  mat: THREE.MeshStandardMaterial;
  seed?: number;
  count?: number;
  period?: number;
}

export function createFireworkBurst(opts: FireworkBurstOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;
  const count = opts.count ?? 10;
  const period = opts.period ?? 8;
  const rise = 1.7;

  // One shared additive material for the whole burst: every spark fades by the same factor.
  const burstMat = new THREE.MeshBasicMaterial({
    color: opts.mat.emissive.clone(),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparks: Array<{ mesh: THREE.Mesh; dir: THREE.Vector3 }> = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const elev = (i % 3) / 3 - 0.3;
    const dir = new THREE.Vector3(Math.cos(a), elev, Math.sin(a)).normalize();
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), burstMat);
    group.add(mesh);
    sparks.push({ mesh, dir });
  }

  const base = opts.pos.clone();
  const update = (_dt: number, elapsed: number) => {
    const cycle = (elapsed + seed * period) % period;
    const active = cycle < rise;
    group.visible = active;
    if (!active) return;
    const k = cycle / rise;
    const ease = 1 - (1 - k) * (1 - k);
    burstMat.opacity = (1 - k) * 0.9;
    for (const sp of sparks) {
      sp.mesh.position.copy(sp.dir).multiplyScalar(ease * 1.7);
      sp.mesh.scale.setScalar(1 + k * 0.5);
    }
  };

  group.position.copy(base);
  return { group, update };
}

/** A small potted shrub whose crown sways in a slow breeze. */
export interface PlanterSwayOptions {
  pos: THREE.Vector3;
  seed?: number;
}

export function createPlanterSway(mats: SceneMaterialLibrary, opts: PlanterSwayOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;

  const pot = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.36, 0.5),
    mats.stoneEmbankmentDark,
  );
  pot.position.y = 0.18;
  const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4, 0), mats.plantLeafGreen);
  crown.position.y = 0.72;
  group.add(pot, crown);
  group.position.copy(opts.pos);

  const update = (_dt: number, elapsed: number) => {
    group.rotation.z = Math.sin(elapsed * 1.1 + seed) * 0.05;
    group.rotation.x = Math.cos(elapsed * 0.85 + seed) * 0.035;
  };

  return { group, update };
}

/** A string of triangular bunting flags strung between two points, fluttering in the breeze. */
export interface BuntingFlagsOptions {
  from: THREE.Vector3;
  to: THREE.Vector3;
  count?: number;
  seed?: number;
  mats: SceneMaterialLibrary;
}

export function createBuntingFlags(opts: BuntingFlagsOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const count = opts.count ?? 7;
  const seed = opts.seed ?? 0;
  const palette = [opts.mats.neonMagenta, opts.mats.neonTeal, opts.mats.neonOrange, opts.mats.neonYellow];
  const flags: THREE.Mesh[] = [];
  const from = opts.from.clone();
  const to = opts.to.clone();

  for (let i = 0; i < count; i++) {
    const k = count === 1 ? 0.5 : i / (count - 1);
    const p = new THREE.Vector3().lerpVectors(from, to, k);
    p.y -= Math.sin(k * Math.PI) * 0.18;
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.012), palette[i % palette.length]);
    flag.position.copy(p);
    group.add(flag);
    flags.push(flag);
  }

  const update = (_dt: number, elapsed: number) => {
    for (let i = 0; i < flags.length; i++) {
      const f = flags[i];
      f.rotation.z = Math.sin(elapsed * 1.6 + seed + i * 0.5) * 0.22;
      f.rotation.y = Math.cos(elapsed * 1.1 + seed + i * 0.4) * 0.18;
    }
  };

  return { group, update };
}

/** A warm sky lantern rising slowly on a long loop, gently swaying as it climbs. */
export interface SkyLanternOptions {
  base: THREE.Vector3;
  seed?: number;
  rise?: number;
  period?: number;
}

export function createSkyLantern(mats: SceneMaterialLibrary, opts: SkyLanternOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;
  const rise = opts.rise ?? 4.5;
  const period = opts.period ?? 16;

  const body = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.4, 6), mats.kioskGlow);
  const baseRing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.16), mats.metalPole);
  baseRing.position.y = -0.2;
  group.add(body, baseRing);
  const base = opts.base.clone();

  const update = (_dt: number, elapsed: number) => {
    const t = ((elapsed + seed * period) % period) / period;
    group.position.set(
      base.x + Math.sin(t * Math.PI * 2 + seed) * 0.5,
      base.y + t * rise,
      base.z + Math.cos(t * Math.PI * 2 + seed) * 0.3,
    );
    group.rotation.z = Math.sin(elapsed * 0.8 + seed) * 0.08;
    group.scale.setScalar(1 - t * 0.15);
  };

  return { group, update };
}

/** A few flat paper scraps tumbling along the ground in a light breeze, looping in place. */
export interface PaperScrapsOptions {
  pos: THREE.Vector3;
  seed?: number;
  count?: number;
}

export function createPaperScraps(mats: SceneMaterialLibrary, opts: PaperScrapsOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;
  const count = opts.count ?? 3;
  const scraps: Array<{ mesh: THREE.Mesh; phase: number; off: THREE.Vector3 }> = [];

  for (let i = 0; i < count; i++) {
    const mat = i % 2 === 0 ? mats.crateMid : mats.wallForeground;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.14), mat);
    const off = new THREE.Vector3((i - 1) * 0.3, 0, (i % 2) * 0.25 - 0.1);
    mesh.position.copy(off);
    group.add(mesh);
    scraps.push({ mesh, phase: seed + i * 0.9, off });
  }

  const base = opts.pos.clone();
  const update = (_dt: number, elapsed: number) => {
    group.position.copy(base);
    for (const s of scraps) {
      const t = elapsed * 0.7 + s.phase;
      s.mesh.position.x = s.off.x + Math.sin(t) * 0.35;
      s.mesh.position.z = s.off.z + Math.cos(t * 0.8) * 0.25;
      s.mesh.position.y = 0.03 + Math.abs(Math.sin(t * 1.3)) * 0.12;
      s.mesh.rotation.y = t * 1.4;
      s.mesh.rotation.z = Math.sin(t * 1.1) * 0.5;
    }
  };

  return { group, update };
}

/** A small luggage cart rolling back and forth along a platform, wheels spinning. */
export interface LuggageCartOptions {
  from: THREE.Vector3;
  to: THREE.Vector3;
  period?: number;
  seed?: number;
}

export function createLuggageCart(mats: SceneMaterialLibrary, opts: LuggageCartOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;
  const period = opts.period ?? 12;
  const from = opts.from.clone();
  const to = opts.to.clone();

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.7), mats.metalPole);
  body.position.y = 0.38;
  const caseBox = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.5), mats.containerRust);
  caseBox.position.y = 0.72;
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), mats.metalPole);
  handle.position.set(0, 0.6, -0.38);
  const wheelGeo = new THREE.TorusGeometry(0.12, 0.03, 6, 10);
  const wheels: THREE.Mesh[] = [];
  for (const wx of [-0.22, 0.22]) {
    const wheel = new THREE.Mesh(wheelGeo, mats.tireDark);
    wheel.position.set(wx, 0.12, 0.28);
    group.add(wheel);
    wheels.push(wheel);
  }
  group.add(body, caseBox, handle);

  const dir = new THREE.Vector3().subVectors(to, from);
  const baseFacing = Math.atan2(dir.x, dir.z);
  const update = (_dt: number, elapsed: number) => {
    const raw = ((elapsed + seed * period) / period) % 2;
    const s = raw < 1 ? raw : 2 - raw;
    const goingTo = raw < 1;
    group.position.lerpVectors(from, to, s);
    group.rotation.y = goingTo ? baseFacing : baseFacing + Math.PI;
    const spin = elapsed * (goingTo ? 1 : -1) * 2.4;
    for (const wheel of wheels) wheel.rotation.x = spin;
  };

  return { group, update };
}

/** A rooftop radar mast whose sweep arm rotates horizontally with a glowing tip. */
export interface RadarSweepOptions {
  pos: THREE.Vector3;
  seed?: number;
  speed?: number;
  scale?: number;
}

export function createRadarSweep(mats: SceneMaterialLibrary, opts: RadarSweepOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;
  const speed = opts.speed ?? 1.2;
  const s = opts.scale ?? 1;

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.3 * s, 0.16 * s, 0.3 * s), mats.ductMetal);
  base.position.y = 0.08 * s;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.07 * s, 0.7 * s, 6), mats.metalPole);
  pole.position.y = 0.5 * s;
  const rotor = new THREE.Group();
  rotor.position.y = 0.88 * s;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.7 * s, 0.04 * s, 0.08 * s), mats.metalPole);
  const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.07 * s, 0), mats.neonCyan);
  tip.position.x = 0.36 * s;
  rotor.add(arm, tip);
  group.add(base, pole, rotor);
  group.position.copy(opts.pos);

  const update = (_dt: number, elapsed: number) => {
    rotor.rotation.y = elapsed * speed + seed;
  };

  return { group, update };
}

/** A channel buoy bobbing and tilting on the water with a glowing beacon top. */
export interface ChannelBuoyOptions {
  base: THREE.Vector3;
  seed?: number;
  mat?: THREE.MeshStandardMaterial;
}

export function createChannelBuoy(mats: SceneMaterialLibrary, opts: ChannelBuoyOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;

  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.4, 8), opts.mat ?? mats.bargeHull);
  hull.position.y = 0.16;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 5), mats.metalPole);
  mast.position.y = 0.5;
  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), mats.neonOrange);
  beacon.position.y = 0.72;
  group.add(hull, mast, beacon);

  const base = opts.base.clone();
  const update = (_dt: number, elapsed: number) => {
    const wave = Math.sin(elapsed * 0.9 + seed);
    const wave2 = Math.cos(elapsed * 0.65 + seed * 1.2);
    group.position.set(base.x, base.y + wave * 0.07, base.z + wave2 * 0.12);
    group.rotation.z = wave * 0.08;
    group.rotation.x = wave2 * 0.06;
    beacon.scale.setScalar(1 + Math.sin(elapsed * 2.2 + seed) * 0.18);
  };

  return { group, update };
}

/** A freestanding vertical neon sign disc that spins slowly on its mount. */
export interface RotatingNeonSignOptions {
  pos: THREE.Vector3;
  mat: THREE.MeshStandardMaterial;
  seed?: number;
  speed?: number;
}

export function createRotatingNeonSign(mats: SceneMaterialLibrary, opts: RotatingNeonSignOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;
  const speed = opts.speed ?? 0.7;

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), mats.metalPole);
  post.position.y = 0.7;
  const spinner = new THREE.Group();
  spinner.position.y = 1.5;
  const panelA = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.05), opts.mat);
  const panelB = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.7, 0.5), opts.mat);
  spinner.add(panelA, panelB);
  group.add(post, spinner);
  group.position.copy(opts.pos);

  const update = (_dt: number, elapsed: number) => {
    spinner.rotation.y = elapsed * speed + seed;
  };

  return { group, update };
}

/** A hanging potted plant suspended from a point, swaying gently in the breeze. */
export interface HangingPlantOptions {
  pos: THREE.Vector3;
  seed?: number;
}

export function createHangingPlant(mats: SceneMaterialLibrary, opts: HangingPlantOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;

  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.4, 4), mats.metalPole);
  chain.position.y = -0.2;
  const pot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.3), mats.woodBrown);
  pot.position.y = -0.52;
  const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), mats.plantLeafGreen);
  foliage.position.y = -0.78;
  group.add(chain, pot, foliage);
  group.position.copy(opts.pos);

  const update = (_dt: number, elapsed: number) => {
    group.rotation.z = Math.sin(elapsed * 0.9 + seed) * 0.09;
    group.rotation.x = Math.cos(elapsed * 0.7 + seed) * 0.06;
  };

  return { group, update };
}

/** A small pigeon pecking and hopping on the pavement in a slow idle loop. */
export interface PigeonOptions {
  pos: THREE.Vector3;
  seed?: number;
  mat?: THREE.MeshStandardMaterial;
}

export function createPigeon(mats: SceneMaterialLibrary, opts: PigeonOptions): ActHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const seed = opts.seed ?? 0;
  const bodyMat = opts.mat ?? mats.pedestrianDark;

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.22), bodyMat);
  body.position.y = 0.12;
  const head = new THREE.Group();
  head.position.set(0, 0.22, 0.1);
  const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), bodyMat);
  head.add(headBox);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.12), bodyMat);
  tail.position.set(0, 0.14, -0.16);
  group.add(body, head, tail);
  group.position.copy(opts.pos);

  const update = (_dt: number, elapsed: number) => {
    const t = elapsed + seed * 3;
    const peck = Math.max(0, Math.sin(t * 1.6));
    head.rotation.x = peck * 0.7;
    const hop = Math.max(0, Math.sin(t * 0.9)) ** 3;
    group.position.y = opts.pos.y + hop * 0.08;
    group.rotation.y = Math.sin(t * 0.4) * 0.3;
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
    push(createHoverHoloPanel(mats, { pos: h.pos, mat: h.mat, seed: h.seed }), 'props');
  }

  const droneScenes: Array<{
    sid: SceneId;
    pos: THREE.Vector3;
    seed: number;
    floorY?: number;
  }> = [
    { sid: 'street', pos: new THREE.Vector3(0, 2.4, -2.0), seed: 61 },
    { sid: 'skybar', pos: new THREE.Vector3(0, 2.6, -2.0), seed: 62 },
    { sid: 'terminal', pos: new THREE.Vector3(2.2, 2.6, -2.0), seed: 63 },
    { sid: 'overpass', pos: new THREE.Vector3(0, 3.0, -2.0), seed: 64 },
    { sid: 'garage', pos: new THREE.Vector3(-1.5, 2.4, -2.0), seed: 65, floorY: 0.0 },
    { sid: 'gasstation', pos: new THREE.Vector3(0, 2.6, -1.0), seed: 66 },
    { sid: 'konbini', pos: new THREE.Vector3(2.2, 2.9, -1.6), seed: 67 },
    { sid: 'market', pos: new THREE.Vector3(-2.2, 2.4, -1.6), seed: 68 },
  ];
  for (const d of droneScenes) {
    if (d.sid !== id) continue;
    push(createHoverDrone(mats, { pos: d.pos, seed: d.seed, floorY: d.floorY }), 'props');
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

  const catScenes: Array<{ sid: SceneId; pos: THREE.Vector3; facing: number; seed: number; mat?: THREE.MeshStandardMaterial }> = [
    { sid: 'street', pos: new THREE.Vector3(-2.2, ground, -1.2), facing: 0.4, seed: 81 },
    { sid: 'konbini', pos: new THREE.Vector3(2.0, ground, 2.4), facing: -0.6, seed: 82, mat: mats.pedestrianDark },
    { sid: 'market', pos: new THREE.Vector3(2.4, ground, 1.6), facing: 0.2, seed: 83 },
    { sid: 'rooftop', pos: new THREE.Vector3(-2.6, 0.02, 1.4), facing: -0.3, seed: 84 },
    { sid: 'courtyard', pos: new THREE.Vector3(2.8, ground, -2.2), facing: 0.5, seed: 85, mat: mats.pedestrianMid },
    { sid: 'riverside', pos: new THREE.Vector3(-2.8, ground, 1.8), facing: -0.4, seed: 86 },
  ];
  for (const c of catScenes) {
    if (c.sid !== id) continue;
    push(createSittingCat(mats, { pos: c.pos, facing: c.facing, seed: c.seed, mat: c.mat }), 'ground');
  }

  const bikeScenes: Array<{ sid: SceneId; pos: THREE.Vector3; facing: number; seed: number }> = [
    { sid: 'street', pos: new THREE.Vector3(2.8, ground, 0.8), facing: -0.2, seed: 91 },
    { sid: 'riverside', pos: new THREE.Vector3(3.0, ground, -3.0), facing: 0.3, seed: 92 },
    { sid: 'konbini', pos: new THREE.Vector3(-2.2, ground, 2.6), facing: -0.4, seed: 93 },
    { sid: 'courtyard', pos: new THREE.Vector3(-3.0, ground, -1.6), facing: 0.1, seed: 94 },
    { sid: 'station', pos: new THREE.Vector3(-2.8, ground, -3.0), facing: 0.5, seed: 95 },
  ];
  for (const b of bikeScenes) {
    if (b.sid !== id) continue;
    push(createParkedBike(mats, { pos: b.pos, facing: b.facing, seed: b.seed }), 'ground');
  }

  const fanScenes: Array<{ sid: SceneId; pos: THREE.Vector3; seed: number }> = [
    { sid: 'garage', pos: new THREE.Vector3(4.0, 3.3, -12.0), seed: 101 },
    { sid: 'rooftop', pos: new THREE.Vector3(-4.2, 1.2, -4.4), seed: 102 },
    { sid: 'konbini', pos: new THREE.Vector3(4.8, 4.9, -4.8), seed: 103 },
    { sid: 'terminal', pos: new THREE.Vector3(0.0, 4.4, -4.0), seed: 104 },
    { sid: 'overpass', pos: new THREE.Vector3(-3.0, 3.7, 0.0), seed: 105 },
  ];
  for (const f of fanScenes) {
    if (f.sid !== id) continue;
    push(createVentFan(mats, { pos: f.pos, seed: f.seed }), 'props');
  }

  const chimeScenes: Array<{ sid: SceneId; pos: THREE.Vector3; seed: number }> = [
    { sid: 'skybar', pos: new THREE.Vector3(-2.0, 2.2, -4.0), seed: 111 },
    { sid: 'village', pos: new THREE.Vector3(2.0, 2.4, 1.0), seed: 112 },
    { sid: 'boardwalk', pos: new THREE.Vector3(0.0, 2.6, -6.0), seed: 113 },
    { sid: 'courtyard', pos: new THREE.Vector3(0.0, 2.6, -3.0), seed: 114 },
    { sid: 'market', pos: new THREE.Vector3(-1.6, 2.4, 0.0), seed: 115 },
  ];
  for (const c of chimeScenes) {
    if (c.sid !== id) continue;
    push(createWindChime(mats, { pos: c.pos, seed: c.seed }), 'props');
  }

  const skyBalloonScenes: Array<{ sid: SceneId; base: THREE.Vector3; range: number; seed: number; mat: THREE.MeshStandardMaterial }> = [
    { sid: 'rooftop', base: new THREE.Vector3(0, 9.5, -24), range: 24, seed: 121, mat: mats.neonOrange },
    { sid: 'skybar', base: new THREE.Vector3(0, 10.0, -26), range: 26, seed: 122, mat: mats.neonMagenta },
    { sid: 'overpass', base: new THREE.Vector3(0, 11.0, -28), range: 28, seed: 123, mat: mats.neonCyan },
    { sid: 'boardwalk', base: new THREE.Vector3(0, 9.0, -30), range: 28, seed: 124, mat: mats.neonYellow },
    { sid: 'village', base: new THREE.Vector3(0, 8.0, -22), range: 24, seed: 125, mat: mats.neonTeal },
  ];
  for (const b of skyBalloonScenes) {
    if (b.sid !== id) continue;
    push(createDistantBalloon(mats, { base: b.base, range: b.range, seed: b.seed, mat: b.mat }), 'props');
  }

  const fishScenes: Array<{ sid: SceneId; base: THREE.Vector3; seed: number }> = [
    { sid: 'canal', base: new THREE.Vector3(-2.0, 0.1, -4.0), seed: 131 },
    { sid: 'dock', base: new THREE.Vector3(2.0, 0.1, -8.0), seed: 132 },
    { sid: 'boardwalk', base: new THREE.Vector3(0.0, 0.1, -10.0), seed: 133 },
    { sid: 'riverside', base: new THREE.Vector3(6.0, 0.0, -6.0), seed: 134 },
  ];
  for (const f of fishScenes) {
    if (f.sid !== id) continue;
    push(createFishLeap(mats, { base: f.base, seed: f.seed }), 'ground');
  }

  const fireworkScenes: Array<{ sid: SceneId; pos: THREE.Vector3; mat: THREE.MeshStandardMaterial; seed: number }> = [
    { sid: 'market', pos: new THREE.Vector3(0.0, 6.0, -14), mat: mats.neonMagenta, seed: 141 },
    { sid: 'village', pos: new THREE.Vector3(2.0, 6.5, -16), mat: mats.neonYellow, seed: 142 },
    { sid: 'cinema', pos: new THREE.Vector3(0.0, 6.2, -12), mat: mats.neonCyan, seed: 143 },
    { sid: 'street', pos: new THREE.Vector3(-2.0, 6.0, -12), mat: mats.neonOrange, seed: 144 },
    { sid: 'riverside', pos: new THREE.Vector3(2.0, 5.8, -14), mat: mats.neonTeal, seed: 145 },
  ];
  for (const f of fireworkScenes) {
    if (f.sid !== id) continue;
    push(createFireworkBurst({ pos: f.pos, mat: f.mat, seed: f.seed }), 'props');
  }

  const planterScenes: Array<{ sid: SceneId; pos: THREE.Vector3; seed: number }> = [
    { sid: 'cinema', pos: new THREE.Vector3(-3.0, 0.05, -2.0), seed: 151 },
    { sid: 'courtyard', pos: new THREE.Vector3(3.2, ground, 1.0), seed: 152 },
    { sid: 'street', pos: new THREE.Vector3(-3.2, ground, -2.0), seed: 153 },
    { sid: 'market', pos: new THREE.Vector3(2.8, ground, -1.0), seed: 154 },
    { sid: 'gasstation', pos: new THREE.Vector3(-3.0, 0.02, 2.0), seed: 155 },
  ];
  for (const p of planterScenes) {
    if (p.sid !== id) continue;
    push(createPlanterSway(mats, { pos: p.pos, seed: p.seed }), 'ground');
  }

  const buntingScenes: Array<{ sid: SceneId; from: THREE.Vector3; to: THREE.Vector3; seed: number }> = [
    { sid: 'market', from: new THREE.Vector3(-3.5, 2.6, 2.0), to: new THREE.Vector3(3.5, 2.6, -2.0), seed: 161 },
    { sid: 'village', from: new THREE.Vector3(-3.0, 2.6, 2.0), to: new THREE.Vector3(3.0, 2.6, -2.0), seed: 162 },
    { sid: 'cinema', from: new THREE.Vector3(-3.0, 2.8, 1.0), to: new THREE.Vector3(3.0, 2.8, -1.0), seed: 163 },
    { sid: 'street', from: new THREE.Vector3(-3.5, 2.6, 2.5), to: new THREE.Vector3(3.5, 2.6, -2.5), seed: 164 },
    { sid: 'courtyard', from: new THREE.Vector3(-3.0, 2.6, 2.0), to: new THREE.Vector3(3.0, 2.6, -2.0), seed: 165 },
  ];
  for (const b of buntingScenes) {
    if (b.sid !== id) continue;
    push(createBuntingFlags({ from: b.from, to: b.to, seed: b.seed, mats }), 'props');
  }

  const lanternScenes: Array<{ sid: SceneId; base: THREE.Vector3; seed: number }> = [
    { sid: 'village', base: new THREE.Vector3(0.0, 2.5, -8.0), seed: 171 },
    { sid: 'riverside', base: new THREE.Vector3(3.0, 2.5, -8.0), seed: 172 },
    { sid: 'market', base: new THREE.Vector3(0.0, 2.5, -10.0), seed: 173 },
    { sid: 'street', base: new THREE.Vector3(-1.0, 2.5, -8.0), seed: 174 },
    { sid: 'boardwalk', base: new THREE.Vector3(0.0, 2.5, -12.0), seed: 175 },
  ];
  for (const l of lanternScenes) {
    if (l.sid !== id) continue;
    push(createSkyLantern(mats, { base: l.base, seed: l.seed }), 'props');
  }

  const scrapScenes: Array<{ sid: SceneId; pos: THREE.Vector3; seed: number }> = [
    { sid: 'street', pos: new THREE.Vector3(2.0, ground, -1.0), seed: 181 },
    { sid: 'konbini', pos: new THREE.Vector3(-1.6, ground, 2.0), seed: 182 },
    { sid: 'cinema', pos: new THREE.Vector3(-2.4, ground, 1.0), seed: 183 },
    { sid: 'overpass', pos: new THREE.Vector3(2.0, 0.02, -2.0), seed: 184 },
    { sid: 'gasstation', pos: new THREE.Vector3(2.4, 0.02, 1.6), seed: 185 },
  ];
  for (const s of scrapScenes) {
    if (s.sid !== id) continue;
    push(createPaperScraps(mats, { pos: s.pos, seed: s.seed }), 'ground');
  }

  const cartScenes: Array<{ sid: SceneId; from: THREE.Vector3; to: THREE.Vector3; seed: number }> = [
    { sid: 'terminal', from: new THREE.Vector3(2.0, 0, -2.0), to: new THREE.Vector3(2.0, 0, -8.0), seed: 191 },
    { sid: 'garage', from: new THREE.Vector3(-3.0, 0, 4.0), to: new THREE.Vector3(3.0, 0, 4.0), seed: 192 },
    { sid: 'konbini', from: new THREE.Vector3(-1.6, ground, 2.6), to: new THREE.Vector3(1.6, ground, 2.6), seed: 193 },
    { sid: 'market', from: new THREE.Vector3(-2.4, ground, 1.0), to: new THREE.Vector3(2.4, ground, 1.0), seed: 194 },
  ];
  for (const c of cartScenes) {
    if (c.sid !== id) continue;
    push(createLuggageCart(mats, { from: c.from, to: c.to, seed: c.seed }), 'ground');
  }

  const radarScenes: Array<{ sid: SceneId; pos: THREE.Vector3; seed: number }> = [
    { sid: 'rooftop', pos: new THREE.Vector3(-4.0, 0.02, -4.0), seed: 201 },
    { sid: 'overpass', pos: new THREE.Vector3(4.0, 4.6, 0.0), seed: 202 },
    { sid: 'dock', pos: new THREE.Vector3(6.0, 1.66, -4.0), seed: 203 },
    { sid: 'skybar', pos: new THREE.Vector3(3.0, 0.2, -1.5), seed: 204 },
  ];
  for (const r of radarScenes) {
    if (r.sid !== id) continue;
    push(createRadarSweep(mats, { pos: r.pos, seed: r.seed }), 'props');
  }

  const buoyScenes: Array<{ sid: SceneId; base: THREE.Vector3; seed: number }> = [
    { sid: 'canal', base: new THREE.Vector3(-3.0, 0.1, -8.0), seed: 211 },
    { sid: 'dock', base: new THREE.Vector3(-3.0, 0.1, -9.0), seed: 212 },
    { sid: 'boardwalk', base: new THREE.Vector3(3.0, 0.1, -14.0), seed: 213 },
    { sid: 'riverside', base: new THREE.Vector3(7.0, 0.0, -10.0), seed: 214 },
  ];
  for (const b of buoyScenes) {
    if (b.sid !== id) continue;
    push(createChannelBuoy(mats, { base: b.base, seed: b.seed }), 'ground');
  }

  const signScenes: Array<{ sid: SceneId; pos: THREE.Vector3; mat: THREE.MeshStandardMaterial; seed: number }> = [
    { sid: 'street', pos: new THREE.Vector3(-3.4, ground, 0.5), mat: mats.neonMagenta, seed: 221 },
    { sid: 'konbini', pos: new THREE.Vector3(2.8, ground, 1.0), mat: mats.neonCyan, seed: 222 },
    { sid: 'cinema', pos: new THREE.Vector3(-3.2, ground, 1.6), mat: mats.neonMagenta, seed: 223 },
    { sid: 'market', pos: new THREE.Vector3(2.6, ground, -2.0), mat: mats.neonOrange, seed: 224 },
    { sid: 'gasstation', pos: new THREE.Vector3(-3.4, 0.02, 0.5), mat: mats.neonCyan, seed: 225 },
  ];
  for (const s of signScenes) {
    if (s.sid !== id) continue;
    push(createRotatingNeonSign(mats, { pos: s.pos, mat: s.mat, seed: s.seed }), 'props');
  }

  const hangPlantScenes: Array<{ sid: SceneId; pos: THREE.Vector3; seed: number }> = [
    { sid: 'skybar', pos: new THREE.Vector3(-3.0, 2.2, -1.2), seed: 231 },
    { sid: 'courtyard', pos: new THREE.Vector3(-2.6, 2.6, -2.0), seed: 232 },
    { sid: 'cinema', pos: new THREE.Vector3(3.0, 2.6, 0.0), seed: 233 },
    { sid: 'market', pos: new THREE.Vector3(-2.8, 2.4, 1.0), seed: 234 },
    { sid: 'village', pos: new THREE.Vector3(-2.4, 2.4, 0.0), seed: 235 },
  ];
  for (const h of hangPlantScenes) {
    if (h.sid !== id) continue;
    push(createHangingPlant(mats, { pos: h.pos, seed: h.seed }), 'props');
  }

  const pigeonScenes: Array<{ sid: SceneId; pos: THREE.Vector3; seed: number }> = [
    { sid: 'street', pos: new THREE.Vector3(1.8, ground, -1.6), seed: 241 },
    { sid: 'dock', pos: new THREE.Vector3(6.5, 1.66, 4.0), seed: 242 },
    { sid: 'market', pos: new THREE.Vector3(1.6, ground, 2.2), seed: 243 },
    { sid: 'courtyard', pos: new THREE.Vector3(2.2, ground, 2.4), seed: 244 },
    { sid: 'station', pos: new THREE.Vector3(2.6, ground, -2.0), seed: 245 },
  ];
  for (const p of pigeonScenes) {
    if (p.sid !== id) continue;
    push(createPigeon(mats, { pos: p.pos, seed: p.seed }), 'ground');
  }

  // Expanding water rings over canal / dock / sea / river / lake surfaces.
  const rippleScenes: Array<{ sid: SceneId; base: THREE.Vector3; seed: number }> = [
    { sid: 'canal', base: new THREE.Vector3(-1.5, 0.1, -5.0), seed: 251 },
    { sid: 'dock', base: new THREE.Vector3(1.5, 0.1, -6.0), seed: 252 },
    { sid: 'boardwalk', base: new THREE.Vector3(1.0, 0.1, -14.0), seed: 253 },
    { sid: 'riverside', base: new THREE.Vector3(6.5, 0.0, -8.0), seed: 254 },
    { sid: 'village', base: new THREE.Vector3(3.0, 0.1, -4.0), seed: 255 },
  ];
  for (const r of rippleScenes) {
    if (r.sid !== id) continue;
    push(createWaterRipple(mats, { base: r.base, seed: r.seed }), 'ground');
  }

  // Swinging pendant lamps hanging from overhangs and reading tables.
  const lampScenes: Array<{ sid: SceneId; pos: THREE.Vector3; seed: number; mat: THREE.MeshStandardMaterial }> = [
    { sid: 'skybar', pos: new THREE.Vector3(-1.2, 2.4, 0.0), seed: 262, mat: mats.neonYellow },
    { sid: 'rooftop', pos: new THREE.Vector3(1.2, 2.2, -1.2), seed: 263, mat: mats.kioskGlow },
    { sid: 'boardwalk', pos: new THREE.Vector3(0.0, 3.0, -18.0), seed: 264, mat: mats.neonYellow },
    { sid: 'cinema', pos: new THREE.Vector3(1.6, 3.0, -1.0), seed: 265, mat: mats.kioskGlow },
  ];
  for (const l of lampScenes) {
    if (l.sid !== id) continue;
    push(createPendulumLamp(mats, { pos: l.pos, seed: l.seed, mat: l.mat }), 'props');
  }

  // Waving pennant flags on slim poles.
  const flagScenes: Array<{ sid: SceneId; pos: THREE.Vector3; facing: number; seed: number; mat: THREE.MeshStandardMaterial }> = [
    { sid: 'rooftop', pos: new THREE.Vector3(-3.6, 0.02, -3.0), facing: 0.3, seed: 271, mat: mats.awningMagenta },
    { sid: 'village', pos: new THREE.Vector3(5.0, 1.3, 1.6), facing: -0.2, seed: 272, mat: mats.awningOchre },
    { sid: 'boardwalk', pos: new THREE.Vector3(-2.6, 2.0, -24.0), facing: 0.1, seed: 273, mat: mats.awningTeal },
    { sid: 'courtyard', pos: new THREE.Vector3(-3.2, ground, -3.0), facing: -0.3, seed: 274, mat: mats.awningViolet },
    { sid: 'gasstation', pos: new THREE.Vector3(-6.0, 0.02, 3.0), facing: 0.5, seed: 275, mat: mats.awningTeal },
  ];
  for (const f of flagScenes) {
    if (f.sid !== id) continue;
    push(createWavingFlag(mats, { pos: f.pos, facing: f.facing, seed: f.seed, mat: f.mat }), 'props');
  }

  // Stray dogs pacing short routes along open plazas and walks.
  const dogScenes: Array<{ sid: SceneId; from: THREE.Vector3; to: THREE.Vector3; seed: number }> = [
    { sid: 'street', from: new THREE.Vector3(-3.0, ground, -0.5), to: new THREE.Vector3(3.0, ground, 1.0), seed: 281 },
    { sid: 'riverside', from: new THREE.Vector3(-3.5, ground, 0.0), to: new THREE.Vector3(3.5, ground, -3.0), seed: 282 },
    { sid: 'market', from: new THREE.Vector3(-2.6, ground, -2.0), to: new THREE.Vector3(2.6, ground, -1.0), seed: 283 },
    { sid: 'courtyard', from: new THREE.Vector3(-3.0, ground, -3.0), to: new THREE.Vector3(3.0, ground, -1.0), seed: 284 },
    { sid: 'konbini', from: new THREE.Vector3(-1.8, ground, 1.0), to: new THREE.Vector3(1.8, ground, 2.6), seed: 285 },
  ];
  for (const d of dogScenes) {
    if (d.sid !== id) continue;
    push(createStrayDog(mats, { from: d.from, to: d.to, seed: d.seed }), 'ground');
  }

  // Pale seagulls drifting over open water scenes.
  const seagullScenes: Array<{ sid: SceneId; base: THREE.Vector3; seed: number }> = [
    { sid: 'canal', base: new THREE.Vector3(0, 5.0, -10), seed: 291 },
    { sid: 'boardwalk', base: new THREE.Vector3(0, 5.5, -16), seed: 292 },
    { sid: 'dock', base: new THREE.Vector3(0, 5.2, -10), seed: 293 },
    { sid: 'riverside', base: new THREE.Vector3(0, 5.0, -12), seed: 294 },
  ];
  for (const g of seagullScenes) {
    if (g.sid !== id) continue;
    push(
      createBirdFlyby(mats, { base: g.base, range: 16, arc: 0.9, period: 20, seed: g.seed, mat: mats.ceramicCream }),
      'props',
    );
  }

  // Colourful garden pinwheels spinning on open walks and plazas.
  const spinnerScenes: Array<{ sid: SceneId; pos: THREE.Vector3; seed: number }> = [
    { sid: 'street', pos: new THREE.Vector3(3.2, ground, 1.6), seed: 301 },
    { sid: 'courtyard', pos: new THREE.Vector3(3.4, ground, 1.6), seed: 302 },
    { sid: 'boardwalk', pos: new THREE.Vector3(-2.0, 2.01, 8.0), seed: 303 },
    { sid: 'riverside', pos: new THREE.Vector3(3.6, ground, 2.0), seed: 304 },
    { sid: 'village', pos: new THREE.Vector3(-2.8, ground, 3.2), seed: 305 },
  ];
  for (const s of spinnerScenes) {
    if (s.sid !== id) continue;
    push(createWindSpinner(mats, { pos: s.pos, seed: s.seed }), 'ground');
  }

  // Butterflies drifting over garden planters and open walks.
  const butterflyScenes: Array<{ sid: SceneId; pos: THREE.Vector3; seed: number }> = [
    { sid: 'courtyard', pos: new THREE.Vector3(3.4, ground, 1.6), seed: 401 },
    { sid: 'village', pos: new THREE.Vector3(-2.8, ground, 3.2), seed: 402 },
    { sid: 'riverside', pos: new THREE.Vector3(3.6, ground, 2.0), seed: 403 },
    { sid: 'market', pos: new THREE.Vector3(2.6, ground, 1.8), seed: 404 },
    { sid: 'boardwalk', pos: new THREE.Vector3(-2.0, 2.01, 8.0), seed: 405 },
  ];
  for (const s of butterflyScenes) {
    if (s.sid !== id) continue;
    push(createButterfly(mats, { pos: s.pos, seed: s.seed }), 'ground');
  }

  // Small insects hovering in a tight circle over flower beds and open walks.
  const insectScenes: Array<{ sid: SceneId; pos: THREE.Vector3; seed: number }> = [
    { sid: 'courtyard', pos: new THREE.Vector3(2.8, ground, 0.8), seed: 411 },
    { sid: 'village', pos: new THREE.Vector3(-2.4, ground, 2.6), seed: 412 },
    { sid: 'riverside', pos: new THREE.Vector3(3.2, ground, 1.6), seed: 413 },
    { sid: 'market', pos: new THREE.Vector3(2.2, ground, 1.4), seed: 414 },
    { sid: 'boardwalk', pos: new THREE.Vector3(-1.6, 2.01, 7.4), seed: 415 },
  ];
  for (const s of insectScenes) {
    if (s.sid !== id) continue;
    push(createHoveringInsect(mats, { pos: s.pos, seed: s.seed }), 'ground');
  }

  // Hanging eave ornaments swinging from awnings and upper overhangs.
  const tasselScenes: Array<{ sid: SceneId; pos: THREE.Vector3; seed: number }> = [
    { sid: 'skybar', pos: new THREE.Vector3(1.8, 2.4, -1.6), seed: 421 },
    { sid: 'cinema', pos: new THREE.Vector3(-2.4, 2.6, 0.6), seed: 422 },
    { sid: 'konbini', pos: new THREE.Vector3(-2.4, 2.6, 1.4), seed: 423 },
    { sid: 'market', pos: new THREE.Vector3(2.4, 2.4, 0.8), seed: 424 },
    { sid: 'village', pos: new THREE.Vector3(2.2, 2.4, 1.0), seed: 425 },
    { sid: 'courtyard', pos: new THREE.Vector3(2.4, 2.6, -1.6), seed: 426 },
  ];
  for (const t of tasselScenes) {
    if (t.sid !== id) continue;
    push(createEaveTassel(mats, { pos: t.pos, seed: t.seed }), 'props');
  }

  return (dt: number, elapsed: number) => {
    for (const act of acts) act.update(dt, elapsed);
  };
}
