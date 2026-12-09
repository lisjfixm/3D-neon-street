import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { createScalePedestrian, tagMesh } from './geometryBuilders';
import type { PedestrianRig } from './geometryBuilders';
import { keepSharedGeometry } from './sceneOptimizer';

// Shared soft blob shadow plane for grounded players. It is a child of the
// player group, so it tracks movement and rotation on the flat court without
// any separate per-frame follow update; the shared contactShadow material is a
// shared-library material and is not disposed with the world.
const playerShadowGeo = new THREE.PlaneGeometry(0.74, 0.74);
playerShadowGeo.rotateX(-Math.PI / 2);

// Per-player jersey vest and shorts boxes are identical across the 12 squad
// members, so the geometry is built once and shared; flagged to survive world
// eviction alongside the shared contactShadow material.
const vestGeo = new THREE.BoxGeometry(0.34, 0.34, 0.22);
const shortGeo = new THREE.BoxGeometry(0.3, 0.16, 0.2);
keepSharedGeometry(playerShadowGeo);
keepSharedGeometry(vestGeo);
keepSharedGeometry(shortGeo);

/**
 * Animated low-poly basketball act with a rotating match schedule.
 *
 * Loop: a two-player 1v1 warm-up runs first, leaves the court, then a 5v5
 * squad (five magenta vs five blue) enters and plays a longer stretch before
 * leaving; the 1v1 pair returns and the cycle repeats.
 *
 * 5v5: ball-handlers swing the ball between teammates, occasionally throwing
 * an accidental interception to the opposition; defenders stay one arm-length
 * in front of the handler on the basket side; off-ball runners cut to elbows
 * and corners; possessions end in a jump shot with a distinct make (ball drops
 * through the net) / rim-out (ball pops off the iron) resolve; rebounders box
 * out around the falling ball.
 */

export interface BasketballMatchHandle {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

type Team = 0 | 1;
type PoseMode =
  | 'idle'
  | 'walk'
  | 'dribble'
  | 'pass'
  | 'catch'
  | 'shoot'
  | 'contest'
  | 'defend'
  | 'box';
type Squad = 'one' | 'five';
type Phase = 'one' | 'five';

interface Player {
  id: string;
  squad: Squad;
  team: Team;
  group: THREE.Group;
  rig: PedestrianRig;
  pos: THREE.Vector3;
  home: THREE.Vector3;
  cutSpot: THREE.Vector3;
  exitTarget: THREE.Vector3;
  facing: number;
  walkPhase: number;
  active: boolean;
  leaving: boolean;
  mode: PoseMode;
  modeHold: number;
  seed: number;
  dribbleCycle: number;
}

type BallState = 'held' | 'pass' | 'shot' | 'drop' | 'ground';

interface BallRuntime {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  state: BallState;
  passT: number;
  passFrom: THREE.Vector3;
  passTo: THREE.Vector3;
  passTarget: Player | null;
  shotT: number;
  shotFrom: THREE.Vector3;
  shotTo: THREE.Vector3;
  arc: number;
  bounces: number;
  made: boolean;
}

const _v1 = new THREE.Vector3();
const _target = new THREE.Vector3();

const ONE_DURATION = 18;
const FIVE_DURATION = 45;
const PASS_DURATION = 0.5;
const SHOT_DURATION = 0.72;
const TURN_OVER_PASS = 0.12; // chance a pass slips to the opposition
const MAKE_CHANCE = 0.55;
const DEFENDER_GAP = 0.78; // arm's length between defender and ball-handler
const PLAYER_SPACING = 0.55; // minimum separation to avoid overlap

function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.damp(current, target, lambda, dt);
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, lambda * dt);
}

function randInt(n: number): number {
  return Math.floor(Math.random() * n);
}

function createPlayer(
  id: string,
  squad: Squad,
  team: Team,
  mats: SceneMaterialLibrary,
  jersey: THREE.Material,
  home: THREE.Vector3,
  cutSpot: THREE.Vector3,
  seed: number,
): Player {
  const group = createScalePedestrian(mats, false);
  const rig = group.userData.pedRig as PedestrianRig;

  const vest = new THREE.Mesh(vestGeo, jersey);
  vest.position.set(0, 0.06, 0);
  rig.upperBody.add(vest);

  // Team-coloured shorts matching the jersey kit.
  const short = new THREE.Mesh(shortGeo, jersey);
  short.position.set(0, 0.4, 0);
  group.add(short);

  // Grounded blob shadow that follows the player group; hidden together with
  // the rig when the player leaves the court.
  const shadow = tagMesh(new THREE.Mesh(playerShadowGeo, mats.contactShadow), {
    isOverlay: true,
  });
  shadow.position.y = 0.02;
  shadow.renderOrder = 2;
  group.add(shadow);

  const player: Player = {
    id,
    squad,
    team,
    group,
    rig,
    pos: home.clone(),
    home: home.clone(),
    cutSpot: cutSpot.clone(),
    exitTarget: new THREE.Vector3(),
    facing: 0,
    walkPhase: 0,
    active: false,
    leaving: false,
    mode: 'idle',
    modeHold: 0,
    seed,
    dribbleCycle: 0,
  };
  group.visible = false;
  return player;
}

function applyPlayerPose(
  p: Player,
  mode: PoseMode,
  speed: number,
  dt: number,
  elapsed: number,
): void {
  const rig = p.rig;
  const blend = THREE.MathUtils.clamp(speed / 0.6, 0, 1);
  const swing = Math.sin(p.walkPhase) * 0.55 * blend;
  rig.legL.rotation.x = swing;
  rig.legR.rotation.x = -swing;

  let armL = -swing * 0.75;
  let armR = swing * 0.75;
  let bodyLift = 0;
  let lean = 0.05 * blend;

  switch (mode) {
    case 'shoot':
      armL = -2.35;
      armR = -2.35;
      bodyLift = 0.1;
      break;
    case 'contest':
      armL = -2.5;
      armR = -0.5;
      bodyLift = 0.12;
      break;
    case 'defend':
      // Low containment stance: arms bent out forward, torso leaning in.
      armL = -1.1;
      armR = -0.85;
      lean = 0.18;
      break;
    case 'box':
      // Box-out: arms held wide to seal the opponent off the glass.
      armL = -1.35;
      armR = -1.15;
      lean = 0.14;
      break;
    case 'pass':
      // Two-handed chest push: both arms extend forward together.
      armL = -1.5;
      armR = -1.5;
      break;
    case 'catch':
      armL = -1.05;
      armR = -1.05;
      break;
    case 'dribble':
      // Ball-handling arm follows the bounce up and down; off-arm balances out.
      armR = -0.25 - p.dribbleCycle * 0.5;
      armL = -0.55;
      break;
    case 'idle':
    case 'walk':
    default:
      break;
  }

  rig.armL.rotation.x = damp(rig.armL.rotation.x, armL, 12, dt);
  rig.armR.rotation.x = damp(rig.armR.rotation.x, armR, 12, dt);

  const strideBob = Math.abs(Math.sin(p.walkPhase)) * 0.045 * blend;
  const idleBreath = Math.sin(elapsed * 2.1 + p.seed) * 0.012 * (1 - blend);
  rig.upperBody.position.y = rig.baseUpperY + strideBob + idleBreath + bodyLift;
  rig.upperBody.rotation.z = Math.sin(p.walkPhase) * 0.03 * blend;
  rig.upperBody.rotation.x = lean;
  rig.head.rotation.y = Math.sin(elapsed * 0.7 + p.seed) * 0.18;
}

export function createBasketballMatch(
  mats: SceneMaterialLibrary,
  opts: { hoop: THREE.Vector3; groundY: number; homeA: THREE.Vector3; homeB: THREE.Vector3 },
): BasketballMatchHandle {
  const group = new THREE.Group();
  group.userData.isDynamic = true;

  const hoop = opts.hoop.clone();
  const groundY = opts.groundY;

  // Full court (28:15 proportions) centred on the court slab.
  const courtMinX = 1.4;
  const courtMaxX = 9.4;
  const courtMinZ = -11.8;
  const courtMaxZ = 3.0;
  const centreCourt = new THREE.Vector3(5.4, groundY, -4.4);
  const exitNear = new THREE.Vector3(5.4, groundY, 4.6);
  const exitFar = new THREE.Vector3(5.4, groundY, -13.4);

  // ---- Squads ----
  const players: Player[] = [];
  const addPlayer = (
    id: string,
    squad: Squad,
    team: Team,
    jersey: THREE.Material,
    home: THREE.Vector3,
    cutSpot: THREE.Vector3,
    seed: number,
  ) => {
    const p = createPlayer(id, squad, team, mats, jersey, home, cutSpot, seed);
    players.push(p);
    return p;
  };

  // 1v1 warm-up pair: magenta vs blue.
  const oneA = addPlayer('one-a', 'one', 0, mats.neonMagenta, opts.homeA.clone(), opts.homeA.clone(), 0.3);
  const oneB = addPlayer('one-b', 'one', 1, mats.signBlue, opts.homeB.clone(), opts.homeB.clone(), 1.7);

  // 5v5 squads lined up across the centre line: magenta in the backcourt
  // (attacking the near hoop +Z), blue holding the frontcourt.
  const pinkHomes = [
    new THREE.Vector3(5.4, groundY, -6.4),
    new THREE.Vector3(3.5, groundY, -5.6),
    new THREE.Vector3(7.3, groundY, -5.6),
    new THREE.Vector3(4.3, groundY, -7.8),
    new THREE.Vector3(6.5, groundY, -7.9),
  ];
  const blueHomes = [
    new THREE.Vector3(5.4, groundY, -2.4),
    new THREE.Vector3(7.3, groundY, -3.2),
    new THREE.Vector3(3.5, groundY, -3.2),
    new THREE.Vector3(6.5, groundY, -1.0),
    new THREE.Vector3(4.3, groundY, -1.1),
  ];
  // Off-ball cut spots: near elbows and corners the runners swing between.
  const pinkCuts = [
    new THREE.Vector3(4.6, groundY, -0.6),
    new THREE.Vector3(6.6, groundY, -1.6),
    new THREE.Vector3(4.2, groundY, -1.6),
    new THREE.Vector3(2.0, groundY, -0.2),
    new THREE.Vector3(8.8, groundY, -0.2),
  ];
  const blueCuts = [
    new THREE.Vector3(6.2, groundY, -6.6),
    new THREE.Vector3(3.8, groundY, -5.6),
    new THREE.Vector3(7.0, groundY, -5.6),
    new THREE.Vector3(2.2, groundY, -6.4),
    new THREE.Vector3(8.6, groundY, -6.4),
  ];
  const fivePink: Player[] = [];
  const fiveBlue: Player[] = [];
  for (let i = 0; i < 5; i++) {
    fivePink.push(addPlayer(`pink-${i}`, 'five', 0, mats.neonMagenta, pinkHomes[i], pinkCuts[i], 2.1 + i * 0.4));
    fiveBlue.push(addPlayer(`blue-${i}`, 'five', 1, mats.signBlue, blueHomes[i], blueCuts[i], 3.3 + i * 0.4));
  }

  group.add(...players.map((p) => p.group));

  // The 1v1 pair opens on court; the 5v5 squad waits off-court.
  oneA.active = true;
  oneA.group.visible = true;
  oneB.active = true;
  oneB.group.visible = true;

  // Ball: faceted orange low-poly sphere.
  const ballMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 0), mats.lifebuoyOrange);
  ballMesh.castShadow = true;
  group.add(ballMesh);

  const ball: BallRuntime = {
    mesh: ballMesh,
    // Resting centre keeps the ball radius (0.18) above the floor, not sunk into it.
    pos: new THREE.Vector3(centreCourt.x, groundY + 0.18, centreCourt.z),
    vel: new THREE.Vector3(),
    state: 'ground',
    passT: 0,
    passFrom: new THREE.Vector3(),
    passTo: new THREE.Vector3(),
    passTarget: null,
    shotT: 0,
    shotFrom: new THREE.Vector3(),
    shotTo: hoop.clone(),
    arc: 1.1,
    bounces: 0,
    made: false,
  };

  // ---- Match state ----
  let phase: Phase = 'one';
  let phaseT = 0;
  let handler: Player = oneA;
  let defender: Player = oneB;
  let possessionTimer = 0;
  let passCooldown = 0;

  // Reusable per-frame player lists (zero GC): rebuilt once each frame instead
  // of allocating a fresh filter array on every call.
  const activeList: Player[] = [];
  const teamList: Player[] = [];
  const rebuildActive = (): void => {
    activeList.length = 0;
    for (const p of players) {
      if (p.active) activeList.push(p);
    }
  };
  const teamOf = (team: Team): Player[] => {
    teamList.length = 0;
    for (const p of activeList) {
      if (p.team === team) teamList.push(p);
    }
    return teamList;
  };

  const clampCourt = (v: THREE.Vector3) => {
    v.x = THREE.MathUtils.clamp(v.x, courtMinX, courtMaxX);
    v.z = THREE.MathUtils.clamp(v.z, courtMinZ, courtMaxZ);
  };

  const setPhase = (next: Phase) => {
    // Leave the old squad, bring the new one in from the sideline.
    for (const p of players) {
      // Fix the exit/entry sideline once at the switch, so the live position
      // never flips the target between the two exits mid-walk.
      const exit = p.home.z < 0 ? exitNear : exitFar;
      p.exitTarget.copy(exit);
      if (p.squad === next) {
        p.active = true;
        p.leaving = false;
        p.group.visible = true;
        p.pos.copy(exit);
        p.mode = 'walk';
        p.modeHold = 0;
      } else if (p.active) {
        p.leaving = true;
        p.mode = 'walk';
      }
    }
    // Hand the ball to the new squad's opener.
    if (next === 'five') {
      handler = fivePink[0];
      defender = fiveBlue[0];
    } else {
      handler = oneA;
      defender = oneB;
    }
    possessionTimer = 0;
    ball.state = 'ground';
    ball.pos.set(centreCourt.x, groundY + 0.18, centreCourt.z);
    ball.vel.set(0, 0, 0);
    ball.passTarget = null;
    phase = next;
    phaseT = 0;
  };

  const pickPassTarget = (from: Player): Player => {
    const teammates = teamOf(from.team).filter((p) => p !== from);
    const foes = teamOf((1 - from.team) as Team);
    // Turnover: the pass slips to the opposition.
    if (Math.random() < TURN_OVER_PASS && foes.length > 0) {
      return foes[randInt(foes.length)];
    }
    if (teammates.length > 0) {
      return teammates[randInt(teammates.length)];
    }
    return from;
  };

  const nearestDefender = (h: Player): Player => {
    const foes = teamOf((1 - h.team) as Team);
    let best = foes[0];
    let bestD = Infinity;
    for (const f of foes) {
      const d = f.pos.distanceTo(h.pos);
      if (d < bestD) {
        bestD = d;
        best = f;
      }
    }
    return best ?? h;
  };

  const beginPass = () => {
    const target = pickPassTarget(handler);
    ball.state = 'pass';
    ball.passT = 0;
    ball.passFrom.set(handler.pos.x, groundY + 1.2, handler.pos.z);
    ball.passTo.set(target.pos.x, groundY + 1.2, target.pos.z);
    ball.passTarget = target;
    handler.mode = 'pass';
    handler.modeHold = PASS_DURATION;
    target.mode = 'catch';
    target.modeHold = PASS_DURATION;
  };

  const beginShot = () => {
    ball.state = 'shot';
    ball.shotT = 0;
    ball.shotFrom.set(handler.pos.x, groundY + 1.55, handler.pos.z);
    ball.shotTo.copy(hoop);
    ball.arc = 1.05 + Math.random() * 0.25;
    handler.mode = 'shoot';
    handler.modeHold = SHOT_DURATION;
    defender.mode = 'contest';
    defender.modeHold = SHOT_DURATION;
  };

  const updatePlayerTransform = (
    p: Player,
    dt: number,
    target: THREE.Vector3,
    facingTarget: number,
    clampTarget = true,
  ) => {
    _v1.copy(target);
    if (clampTarget) clampCourt(_v1);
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
    phaseT += dt;

    // Schedule the squad rotation.
    if (phase === 'one' && phaseT >= ONE_DURATION) setPhase('five');
    else if (phase === 'five' && phaseT >= FIVE_DURATION) setPhase('one');

    rebuildActive();
    possessionTimer += dt;
    passCooldown -= dt;

    defender = nearestDefender(handler);

    // Opening tip: the ball sits at centre court until the opener walks over
    // and secures it (no teleporting straight to a held ball).
    if (ball.state === 'ground') {
      if (handler.pos.distanceTo(ball.pos) < 0.34) {
        ball.state = 'held';
        possessionTimer = 0;
      }
    }

    // ---- Ball state machine ----
    if (ball.state === 'held') {
      const hasTeammates = teamOf(handler.team).length > 1;
      // 5v5: swing the ball between teammates; 1v1: dribble straight up.
      if (hasTeammates && passCooldown <= 0) {
        beginPass();
        passCooldown = 1.4 + Math.random() * 0.8;
      } else {
        handler.mode = 'dribble';
        // Dribble bounce beside the ball-handler; the cycle drives the arm pose.
        const dribbleCycle = Math.abs(Math.sin(elapsed * 6.5));
        handler.dribbleCycle = dribbleCycle;
        ball.pos.set(
          handler.pos.x + 0.22,
          groundY + 0.18 + dribbleCycle * 0.34,
          handler.pos.z + 0.05,
        );
        // After carrying the ball up, take the jumper.
        if (possessionTimer > 2.2) {
          beginShot();
          possessionTimer = 0;
        }
      }
    } else if (ball.state === 'pass') {
      ball.passT = Math.min(1, ball.passT + dt / PASS_DURATION);
      const bt = ball.passT;
      ball.pos.lerpVectors(ball.passFrom, ball.passTo, bt);
      ball.pos.y += Math.sin(bt * Math.PI) * 0.35;
      if (ball.passT >= 1 && ball.passTarget) {
        handler = ball.passTarget;
        defender = nearestDefender(handler);
        ball.state = 'held';
        ball.passTarget = null;
        possessionTimer = 0;
      }
    } else if (ball.state === 'shot') {
      ball.shotT = Math.min(1, ball.shotT + dt / SHOT_DURATION);
      const bt = ball.shotT;
      ball.pos.lerpVectors(ball.shotFrom, ball.shotTo, bt);
      ball.pos.y += Math.sin(bt * Math.PI) * ball.arc;
      if (ball.shotT >= 1) {
        const made = Math.random() < MAKE_CHANCE;
        ball.made = made;
        ball.state = 'drop';
        ball.bounces = 0;
        if (made) {
          // Clean make: ball threads the net and drops almost straight down.
          ball.vel.set((Math.random() - 0.5) * 0.25, -0.6, 0.15);
        } else {
          // Rim-out: ball pops off the iron sideways and back out to the floor.
          ball.vel.set((Math.random() - 0.5) * 1.4, 0.55, -0.9);
        }
      }
    } else if (ball.state === 'drop') {
      const landed = applyBallGravity(ball, dt, groundY);
      if (landed && possessionTimer > 0.4) {
        // Nearest active player secures the rebound.
        const act = activeList;
        let best = handler;
        let bestD = Infinity;
        for (const p of act) {
          const d = p.pos.distanceTo(ball.pos);
          if (d < bestD) {
            bestD = d;
            best = p;
          }
        }
        handler = best;
        defender = nearestDefender(handler);
        ball.state = 'held';
        possessionTimer = 0;
      }
    }

    // ---- Player placement & poses ----
    const attackFacing = Math.atan2(hoop.x - handler.pos.x, hoop.z - handler.pos.z);
    const defendFacing = Math.atan2(handler.pos.x - defender.pos.x, handler.pos.z - defender.pos.z);
    const scramble = ball.state === 'shot' || ball.state === 'drop';

    for (const p of players) {
      if (!p.active) continue;

      let target: THREE.Vector3;
      let facing: number;
      let roleMode: PoseMode;

      const opening = ball.state === 'ground';

      if (p.leaving) {
        target = p.exitTarget;
        facing = Math.atan2(target.x - p.pos.x, target.z - p.pos.z);
        roleMode = 'walk';
      } else if (opening) {
        // Before the tip: everyone holds their set spot; the opener walks over
        // to the loose ball at centre court and picks it up.
        if (p === handler) {
          target = ball.pos;
          facing = Math.atan2(ball.pos.x - p.pos.x, ball.pos.z - p.pos.z);
          roleMode = 'walk';
        } else {
          _target.copy(p.home);
          target = _target;
          facing = attackFacing;
          roleMode = 'idle';
        }
      } else if (p === handler) {
        // Ball-handler advances toward the hoop with a small lateral drift.
        const push = Math.min(1, possessionTimer / 2.2);
        _target.set(
          hoop.x + Math.sin(elapsed * 1.1 + p.seed) * 0.5,
          groundY,
          (courtMaxZ - 1.0) - (1 - push) * 2.2,
        );
        target = _target;
        facing = attackFacing;
        roleMode = scramble ? 'contest' : 'dribble';
      } else if (p === defender) {
        // Stick to the handler on the basket side, one arm-length away, facing him.
        _v1.set(hoop.x - handler.pos.x, 0, hoop.z - handler.pos.z);
        if (_v1.lengthSq() < 0.001) _v1.set(0, 0, -1);
        _v1.normalize().multiplyScalar(DEFENDER_GAP);
        _target.set(handler.pos.x + _v1.x, groundY, handler.pos.z + _v1.z);
        target = _target;
        facing = defendFacing;
        roleMode = scramble ? 'contest' : 'defend';
      } else if (p.team === handler.team) {
        // Off-ball teammates swing between their home spot and a cut to the
        // elbow or corner, drifting gently so the spacing feels alive.
        const cut = Math.sin(elapsed * 0.55 + p.seed) > 0.15;
        const base = cut ? p.cutSpot : p.home;
        _target.set(
          base.x + Math.sin(elapsed * 0.6 + p.seed) * 0.18,
          groundY,
          base.z + Math.cos(elapsed * 0.5 + p.seed) * 0.18,
        );
        target = _target;
        facing = attackFacing;
        roleMode = 'idle';
      } else {
        // Off-ball defenders hold their spacing, watching the ball-handler.
        _target.set(
          p.home.x + Math.sin(elapsed * 0.6 + p.seed) * 0.18,
          groundY,
          p.home.z + Math.cos(elapsed * 0.5 + p.seed) * 0.18,
        );
        target = _target;
        facing = Math.atan2(handler.pos.x - p.pos.x, handler.pos.z - p.pos.z);
        roleMode = 'idle';
      }

      // Rebound scramble: everyone closes out around the falling ball and boxes out.
      if (scramble && p !== handler) {
        const sideX = p.team === handler.team ? -0.35 : 0.35;
        const sideZ = Math.sin(p.seed * 12.9898) > 0 ? 0.3 : -0.3;
        _target.set(ball.pos.x + sideX, groundY, ball.pos.z + sideZ);
        target = _target;
        roleMode = 'box';
        facing = Math.atan2(ball.pos.x - p.pos.x, ball.pos.z - p.pos.z);
      }

      // Transient action poses (pass / catch / shoot / contest) hold for their
      // short window, then fall back to the role's default pose.
      p.modeHold -= dt;
      const transient =
        p.mode === 'pass' || p.mode === 'catch' || p.mode === 'shoot' || p.mode === 'contest';
      if (p.modeHold <= 0 || !transient) p.mode = roleMode;

      const speed = updatePlayerTransform(p, dt, target, facing, !p.leaving);
      applyPlayerPose(p, p.mode, speed, dt, elapsed);

      // Hide players who walked off the court.
      if (p.leaving && p.pos.distanceTo(target) < 0.25) {
        p.active = false;
        p.group.visible = false;
      }
    }

    // Anti-overlap: push active players apart when they crowd the same spot.
    const actives = activeList;
    for (let i = 0; i < actives.length; i++) {
      for (let j = i + 1; j < actives.length; j++) {
        const a = actives[i];
        const b = actives[j];
        _v1.set(b.pos.x - a.pos.x, 0, b.pos.z - a.pos.z);
        const dist = _v1.length();
        if (dist > 0.001 && dist < PLAYER_SPACING) {
          _v1.normalize().multiplyScalar((PLAYER_SPACING - dist) * 0.5);
          a.pos.sub(_v1);
          b.pos.add(_v1);
          if (!a.leaving) clampCourt(a.pos);
          if (!b.leaving) clampCourt(b.pos);
          a.group.position.set(a.pos.x, groundY, a.pos.z);
          b.group.position.set(b.pos.x, groundY, b.pos.z);
        }
      }
    }

    // Ball visuals: spin and place.
    ball.mesh.position.copy(ball.pos);
    ball.mesh.rotation.x += dt * 6;
    ball.mesh.rotation.z += dt * 3;
  };

  function applyBallGravity(b: BallRuntime, dt: number, ground: number): boolean {
    if (b.state === 'ground') return true;
    b.vel.y -= 9.8 * dt;
    b.pos.x += b.vel.x * dt;
    b.pos.z += b.vel.z * dt;
    b.pos.y += b.vel.y * dt;
    if (b.pos.y <= ground + 0.18) {
      b.pos.y = ground + 0.18;
      // A made ball settles quickly after dropping through the net; a rim-out
      // bounces out harder with extra floor contacts.
      const maxBounces = b.made ? 1 : 2;
      if (Math.abs(b.vel.y) > 0.6 && b.bounces < maxBounces) {
        b.vel.y = -b.vel.y * 0.45;
        b.vel.x *= 0.6;
        b.vel.z *= 0.6;
        b.bounces += 1;
      } else {
        b.vel.set(0, 0, 0);
        b.state = 'ground';
        b.pos.x = THREE.MathUtils.clamp(b.pos.x, courtMinX, courtMaxX);
        b.pos.z = THREE.MathUtils.clamp(b.pos.z, courtMinZ, courtMaxZ);
        return true;
      }
    }
    return false;
  }

  return { group, update };
}
