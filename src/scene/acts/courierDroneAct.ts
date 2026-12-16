import * as THREE from 'three';
import { tagMesh } from '../geometryBuilders';
import { SceneMaterialLibrary } from '../materials';
import { createRooftopExhaustTurbine } from '../sculptedPropsV21';
import { computeHoverShadowFade, HOVER_SHADOW_MIN_HEIGHT } from '../hoverShadow';
import { keepSharedGeometry } from '../sceneOptimizer';
import { ActHandle } from './actHandle';

const sharedCourierShadowGeo = new THREE.PlaneGeometry(0.95, 0.95);
sharedCourierShadowGeo.rotateX(-Math.PI / 2);
keepSharedGeometry(sharedCourierShadowGeo);

export interface CourierDroneActOptions {
  center: THREE.Vector3;
  radiusX?: number;
  radiusZ?: number;
  speed?: number;
  floorY?: number;
  seed?: number;
}

export function createCourierDroneAct(
  mats: SceneMaterialLibrary,
  opts: CourierDroneActOptions,
): ActHandle {
  const wrapper = new THREE.Group();
  wrapper.name = 'v21_courier_drone_act';
  wrapper.userData.isDynamic = true;
  const bodyGrp = new THREE.Group();
  wrapper.add(bodyGrp);

  const floorY = opts.floorY ?? 0.05;
  const radiusX = opts.radiusX ?? 2.4;
  const radiusZ = opts.radiusZ ?? 1.8;
  const speed = opts.speed ?? 0.42;
  const seed = opts.seed ?? 0;

  // Sculpted quad-rotor frame + underside neon cargo pod
  const chassis = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.48), mats.wallDarkA));
  const cargoPod = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.3), mats.neonOrange), {
    isEmissive: true,
  });
  cargoPod.position.set(0, -0.15, 0);
  const headStrip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.05), mats.neonCyan), {
    isEmissive: true,
  });
  headStrip.position.set(0, 0.01, 0.25);
  bodyGrp.add(chassis, cargoPod, headStrip);

  const rotors: THREE.Group[] = [];
  const armGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6);
  const discGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.012, 12);
  const corners: Array<[number, number]> = [
    [0.24, 0.24],
    [-0.24, 0.24],
    [0.24, -0.24],
    [-0.24, -0.24],
  ];
  for (const [cx, cz] of corners) {
    const arm = tagMesh(new THREE.Mesh(armGeo.clone(), mats.ductMetal));
    arm.position.set(cx * 0.6, 0.02, cz * 0.6);
    arm.rotation.z = cx > 0 ? -Math.PI / 2.4 : Math.PI / 2.4;
    const rotor = new THREE.Group();
    rotor.position.set(cx * 1.15, 0.08, cz * 1.15);
    const blade = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.01, 0.045), mats.tireDark));
    const disc = tagMesh(new THREE.Mesh(discGeo.clone(), mats.glassPaleBlue), { isOverlay: true });
    rotor.add(blade, disc);
    bodyGrp.add(arm, rotor);
    rotors.push(rotor);
  }
  armGeo.dispose();
  discGeo.dispose();

  const shadowMat = mats.contactShadow.clone();
  const shadow = tagMesh(new THREE.Mesh(sharedCourierShadowGeo, shadowMat), { isOverlay: true });
  shadow.renderOrder = 2;
  wrapper.add(shadow);

  const center = opts.center.clone();

  const update = (dt: number, elapsed: number) => {
    const t = elapsed * speed + seed;
    const x = center.x + Math.cos(t) * radiusX;
    const z = center.z + Math.sin(t) * radiusZ;
    const y = center.y + Math.sin(elapsed * 2.1 + seed) * 0.18;
    const dx = -Math.sin(t) * radiusX;
    const dz = Math.cos(t) * radiusZ;

    bodyGrp.position.set(x, y, z);
    bodyGrp.rotation.y = Math.atan2(dx, dz);
    bodyGrp.rotation.x = 0.08;
    for (let i = 0; i < rotors.length; i++) {
      rotors[i].rotation.y += dt * (i % 2 === 0 ? 28 : -28);
    }

    const fade = computeHoverShadowFade(Math.max(HOVER_SHADOW_MIN_HEIGHT, y - floorY));
    shadow.position.set(x, floorY, z);
    shadow.scale.setScalar(fade);
    shadowMat.opacity = mats.contactShadow.opacity * fade;
  };

  update(0, 0);
  return { group: wrapper, update };
}

export interface FloatingLanternActOptions {
  base: THREE.Vector3;
  count?: number;
  spreadX?: number;
  spreadZ?: number;
  seed?: number;
}

export function createFloatingLanternAct(
  mats: SceneMaterialLibrary,
  opts: FloatingLanternActOptions,
): ActHandle {
  const group = new THREE.Group();
  group.name = 'v21_floating_lantern_act';
  group.userData.isDynamic = true;

  const count = opts.count ?? 4;
  const spreadX = opts.spreadX ?? 3.6;
  const spreadZ = opts.spreadZ ?? 3.2;
  const seed = opts.seed ?? 0;

  const entries: Array<{ grp: THREE.Group; bx: number; by: number; bz: number; phase: number }> = [];
  for (let i = 0; i < count; i++) {
    const lGrp = new THREE.Group();
    const shell = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.24, 8), mats.neonOrange), {
      isEmissive: true,
    });
    const core = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), mats.warmWhiteGlow), {
      isEmissive: true,
    });
    core.position.y = -0.02;
    lGrp.add(shell, core);
    group.add(lGrp);

    const bx = opts.base.x + Math.sin(i * 2.3 + seed) * spreadX * 0.5;
    const by = opts.base.y + (i % 3) * 0.45;
    const bz = opts.base.z + Math.cos(i * 1.9 + seed) * spreadZ * 0.5;
    entries.push({ grp: lGrp, bx, by, bz, phase: i * 1.4 + seed });
  }

  const update = (_dt: number, elapsed: number) => {
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      e.grp.position.set(
        e.bx + Math.sin(elapsed * 0.35 + e.phase) * 0.42,
        e.by + Math.sin(elapsed * 0.7 + e.phase) * 0.22,
        e.bz + Math.cos(elapsed * 0.3 + e.phase) * 0.38,
      );
      e.grp.rotation.z = Math.sin(elapsed * 0.9 + e.phase) * 0.09;
      e.grp.rotation.y = elapsed * 0.25 + e.phase;
    }
  };

  update(0, 0);
  return { group, update };
}

export interface ExhaustFanActOptions {
  pos: THREE.Vector3;
  scale?: number;
  speed?: number;
}

export function createExhaustFanAct(
  mats: SceneMaterialLibrary,
  opts: ExhaustFanActOptions,
): ActHandle {
  const rig = createRooftopExhaustTurbine(mats, opts.scale ?? 1);
  rig.group.userData.isDynamic = true;
  rig.group.position.copy(opts.pos);
  const speed = opts.speed ?? 4.8;
  const update = (dt: number) => {
    rig.rotor.rotation.y += dt * speed;
  };
  return { group: rig.group, update };
}
