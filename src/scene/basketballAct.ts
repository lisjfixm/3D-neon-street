import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { createScalePedestrian } from './geometryBuilders';
import type { PedestrianRig } from './geometryBuilders';

/**
 * Animated low-poly basketball one-on-one act.
 *
 * A small state machine drives two blocky players through a realistic loop:
 * dribble advance -> defensive containment -> windup -> jump shot ->
 * make/miss resolve -> rebound scramble. The ball follows a held dribble,
 * a shot parabola, and a gravity drop with decaying bounces. Scoring outcome
 * is randomized each possession, so make / rim-out / rebound differ run to run.
 */

export interface BasketballMatchHandle {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

interface Player {
  group: THREE.Group;
  rig: PedestrianRig;
  pos: THREE.Vector3;
  facing: number;
  walkPhase: number;
}

type Stage = 'advance' | 'windup' | 'shoot' | 'resolve' | 'rebound';

interface BallRuntime {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  state: 'held' | 'flight' | 'drop' | 'ground';
  flightT: number;
  flightFrom: THREE.Vector3;
  flightTo: THREE.Vector3;
  arc: number;
  bounces: number;
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();

function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.damp(current, target, lambda, dt);
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, lambda * dt);
}

function createPlayer(
  mats: SceneMaterialLibrary,
  jersey: THREE.Material,
  shorts: THREE.Material,
): Player {
  const group = createScalePedestrian(mats, false);
  const rig = group.userData.pedRig as PedestrianRig;

  // Jersey vest over the torso + shorts block at the hips, so the two teams read apart.
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.22), jersey);
  vest.position.set(0, 0.06, 0);
  rig.upperBody.add(vest);

  const short = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.2), shorts);
  short.position.set(0, 0.4, 0);
  group.add(short);

  return {
    group,
    rig,
    pos: new THREE.Vector3(),
    facing: 0,
    walkPhase: 0,
  };
}

function applyPlayerPose(
  p: Player,
  mode: 'dribble' | 'defend' | 'shoot' | 'contest' | 'idle',
  speed: number,
  dt: number,
  elapsed: number,
  seed: number,
): void {
  const rig = p.rig;
  const blend = THREE.MathUtils.clamp(speed / 0.6, 0, 1);
  const swing = Math.sin(p.walkPhase) * 0.55 * blend;
  rig.legL.rotation.x = swing;
  rig.legR.rotation.x = -swing;

  // Arm defaults: natural walking arm swing; per-mode overrides below.
  let armL = -swing * 0.75;
  let armR = swing * 0.75;
  let bodyLift = 0;

  if (mode === 'shoot') {
    // Both arms follow through overhead after the release.
    armL = -2.35;
    armR = -2.35;
    bodyLift = 0.1;
  } else if (mode === 'contest') {
    // Defender jumps and reaches one arm high to block.
    armL = -2.5;
    armR = -0.5;
    bodyLift = 0.12;
  } else if (mode === 'defend') {
    armL = -1.15;
    armR = -0.9;
  } else if (mode === 'dribble') {
    armR = -0.35; // dribbling arm stays low toward the ball
  }

  rig.armL.rotation.x = damp(rig.armL.rotation.x, armL, 12, dt);
  rig.armR.rotation.x = damp(rig.armR.rotation.x, armR, 12, dt);

  const strideBob = Math.abs(Math.sin(p.walkPhase)) * 0.045 * blend;
  const idleBreath = Math.sin(elapsed * 2.1 + seed) * 0.012 * (1 - blend);
  rig.upperBody.position.y = rig.baseUpperY + strideBob + idleBreath + bodyLift;
  rig.upperBody.rotation.z = Math.sin(p.walkPhase) * 0.03 * blend;
  rig.upperBody.rotation.x = 0.05 * blend;
  rig.head.rotation.y = Math.sin(elapsed * 0.7 + seed) * 0.18;
}

export function createBasketballMatch(
  mats: SceneMaterialLibrary,
  opts: { hoop: THREE.Vector3; groundY: number; homeA: THREE.Vector3; homeB: THREE.Vector3 },
): BasketballMatchHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;

  const hoop = opts.hoop.clone();
  const groundY = opts.groundY;

  const attacker = createPlayer(mats, mats.neonMagenta, mats.pedestrianDark);
  const defender = createPlayer(mats, mats.neonCyan, mats.pedestrianDark);
  attacker.pos.copy(opts.homeA);
  defender.pos.copy(opts.homeB);
  group.add(attacker.group, defender.group);

  // Ball: faceted orange low-poly sphere.
  const ballMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.18, 0),
    mats.lifebuoyOrange,
  );
  ballMesh.castShadow = true;
  group.add(ballMesh);

  const ball: BallRuntime = {
    mesh: ballMesh,
    pos: new THREE.Vector3(opts.homeA.x, groundY + 0.4, opts.homeA.z),
    vel: new THREE.Vector3(),
    state: 'held',
    flightT: 0,
    flightFrom: new THREE.Vector3(),
    flightTo: hoop.clone(),
    arc: 1.1,
    bounces: 0,
  };

  // ---- Match state ----
  let stage: Stage = 'advance';
  let stageT = 0;
  let advanceDuration = 2.8;
  let possessionA = true; // A = attacker has the ball
  let madeLast = false;
  let shooter: Player = attacker;
  let defenderP: Player = defender;
  let reboundTarget = new THREE.Vector3();
  let scoreA = 0;
  let scoreB = 0;

  const clampCourt = (v: THREE.Vector3) => {
    v.x = THREE.MathUtils.clamp(v.x, 3.9, 6.7);
    v.z = THREE.MathUtils.clamp(v.z, -1.7, 1.7);
  };

  const resetStage = (next: Stage) => {
    stage = next;
    stageT = 0;
  };

  const startPossession = () => {
    possessionA = Math.random() < 0.5;
    shooter = possessionA ? attacker : defender;
    defenderP = possessionA ? defender : attacker;
    advanceDuration = 2.3 + Math.random() * 1.3;
    resetStage('advance');
  };

  const updatePlayerTransform = (p: Player, dt: number, target: THREE.Vector3, facingTarget: number) => {
    _v1.copy(target);
    clampCourt(_v1);
    const prevX = p.pos.x;
    const prevZ = p.pos.z;
    p.pos.x = damp(p.pos.x, _v1.x, 6, dt);
    p.pos.z = damp(p.pos.z, _v1.z, 6, dt);
    const moved = Math.hypot(p.pos.x - prevX, p.pos.z - prevZ);
    const speed = moved / Math.max(dt, 0.001);
    p.walkPhase += speed * dt * 5.0;
    p.group.position.set(p.pos.x, groundY, p.pos.z);
    p.facing = dampAngle(p.facing, facingTarget, 8, dt);
    p.group.rotation.y = p.facing;
    return speed;
  };

  const update = (dt: number, elapsed: number) => {
    stageT += dt;
    const t = stageT;

    // Facing: ball-handler looks at the hoop; defender looks at the ball-handler.
    const attackFacing = Math.atan2(hoop.x - shooter.pos.x, hoop.z - shooter.pos.z);
    const defendFacing = Math.atan2(shooter.pos.x - defenderP.pos.x, shooter.pos.z - defenderP.pos.z);

    let attackTarget = _v2.copy(shooter.pos);
    let defTarget = new THREE.Vector3(defenderP.pos.x, 0, defenderP.pos.z);
    let attackMode: 'dribble' | 'defend' | 'shoot' | 'contest' | 'idle' = 'dribble';
    let defMode: 'dribble' | 'defend' | 'shoot' | 'contest' | 'idle' = 'defend';

    if (stage === 'advance') {
      // Ball-handler dribbles up toward the hoop with small lateral changes; defender slides to cut the lane.
      const push = Math.min(1, t / advanceDuration);
      const az = -1.4 + push * 1.5;
      const ax = shooter.pos.x + Math.sin(elapsed * 1.1) * 0.25;
      attackTarget = new THREE.Vector3(ax, 0, az);
      defTarget = new THREE.Vector3(
        shooter.pos.x + 0.5,
        0,
        shooter.pos.z + 0.9,
      );
      attackMode = 'dribble';
      defMode = 'defend';

      // Held dribble: ball bounces on the ball-handler's side.
      const dribbleCycle = Math.abs(Math.sin(elapsed * 6.5));
      ball.state = 'held';
      ball.pos.set(
        shooter.pos.x + 0.22,
        groundY + 0.14 + dribbleCycle * 0.34,
        shooter.pos.z + 0.05,
      );

      if (t >= advanceDuration) {
        resetStage('windup');
      }
    } else if (stage === 'windup') {
      attackMode = 'idle';
      defMode = 'defend';
      attackTarget = new THREE.Vector3(shooter.pos.x, 0, shooter.pos.z);
      defTarget = new THREE.Vector3(defenderP.pos.x, 0, defenderP.pos.z);
      // Ball raised to chest then overhead during windup.
      const k = Math.min(1, t / 0.45);
      ball.pos.set(
        shooter.pos.x,
        groundY + 1.1 + k * 0.5,
        shooter.pos.z,
      );
      if (t >= 0.45) {
        // Release the shot.
        madeLast = Math.random() < 0.55;
        ball.state = 'flight';
        ball.flightT = 0;
        ball.flightFrom.set(shooter.pos.x, groundY + 1.55, shooter.pos.z);
        ball.flightTo.copy(hoop);
        ball.arc = 1.05 + Math.random() * 0.25;
        resetStage('shoot');
      }
    } else if (stage === 'shoot') {
      attackMode = 'shoot';
      defMode = 'contest';
      attackTarget = new THREE.Vector3(shooter.pos.x, 0, shooter.pos.z);
      defTarget = new THREE.Vector3(defenderP.pos.x, 0, defenderP.pos.z);

      // Shot parabola toward the rim.
      ball.flightT = Math.min(1, ball.flightT + dt / 0.72);
      const bt = ball.flightT;
      ball.pos.lerpVectors(ball.flightFrom, ball.flightTo, bt);
      ball.pos.y += Math.sin(bt * Math.PI) * ball.arc;

      if (ball.flightT >= 1) {
        if (madeLast) {
          if (possessionA) scoreA += 2; else scoreB += 2;
          // Swish: ball drops through the net and falls to the ground.
          ball.state = 'drop';
          ball.bounces = 0;
          ball.vel.set((Math.random() - 0.5) * 0.4, 0, 0.2);
        } else {
          // Rim-out: deflect off the front rim toward the near side.
          ball.state = 'drop';
          ball.bounces = 0;
          ball.vel.set((Math.random() - 0.5) * 1.2, 0, -0.9);
        }
        resetStage('resolve');
      }
    } else if (stage === 'resolve') {
      // Ball falls under gravity with decaying bounces; players hold briefly.
      attackMode = 'idle';
      defMode = 'idle';
      applyBallGravity(ball, dt, groundY);
      if (ball.state === 'ground' && t > 0.9) {
        reboundTarget.copy(ball.pos);
        resetStage('rebound');
      }
    } else if (stage === 'rebound') {
      // Both scramble to the loose ball; whoever reaches it picks it up.
      attackTarget = new THREE.Vector3(reboundTarget.x, 0, reboundTarget.z);
      defTarget = new THREE.Vector3(reboundTarget.x, 0, reboundTarget.z);
      attackMode = 'dribble';
      defMode = 'dribble';
      const reachShooter = shooter.pos.distanceTo(reboundTarget);
      const reachDef = defenderP.pos.distanceTo(reboundTarget);
      const winnerIsA = reachShooter <= reachDef;
      if (t > 1.1) {
        possessionA = winnerIsA ? (shooter === attacker) : (defenderP === attacker);
        startPossession();
      }
    }

    const spdShoot = updatePlayerTransform(shooter, dt, attackTarget, attackFacing);
    const spdDef = updatePlayerTransform(defenderP, dt, defTarget, defendFacing);

    applyPlayerPose(shooter, attackMode, spdShoot, dt, elapsed, 0.3);
    applyPlayerPose(defenderP, defMode, spdDef, dt, elapsed, 1.7);

    // Ball visuals: spin and place.
    ball.mesh.position.copy(ball.pos);
    ball.mesh.rotation.x += dt * 6;
    ball.mesh.rotation.z += dt * 3;
  };

  function applyBallGravity(b: BallRuntime, dt: number, ground: number): void {
    if (b.state === 'ground') return;
    b.vel.y -= 9.8 * dt;
    b.pos.x += b.vel.x * dt;
    b.pos.z += b.vel.z * dt;
    b.pos.y += b.vel.y * dt;
    if (b.pos.y <= ground + 0.18) {
      b.pos.y = ground + 0.18;
      if (Math.abs(b.vel.y) > 0.6 && b.bounces < 2) {
        b.vel.y = -b.vel.y * 0.45;
        b.vel.x *= 0.6;
        b.vel.z *= 0.6;
        b.bounces += 1;
      } else {
        b.vel.set(0, 0, 0);
        b.state = 'ground';
      }
    }
  }

  // Expose a tiny debug readout without changing UI.
  void scoreA;
  void scoreB;

  return { group, update };
}
