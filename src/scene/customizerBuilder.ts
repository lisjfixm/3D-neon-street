import * as THREE from 'three';
import { createV2RainCurtain, createV2SteamPlumeMaterial } from './aaaShaders';
import {
  CustomAccentPalette,
  CustomAtmosphereAddon,
  CustomSignStyle,
  CustomStreetKit,
  CustomizableSceneId,
  SceneCustomization,
  getPaletteColors,
} from './customizerConfig';
import { addContactShadow, createChamferedBoxGeometry, tagMesh } from './geometryBuilders';
import { SceneMaterialLibrary } from './materials';
import {
  createAFrameMenuBoard,
  createCommuterBicycle,
  createDeliveryCrateStack,
  createFallenLeafCluster,
  createSmallPlanterPot,
} from './microDetails';
import { computeNeonFlickerFactor } from './neonFlicker';
import { createSoftMoteField } from './sceneOptimizer';
import { LightingSettings } from './types';

export interface CustomSceneHandle {
  group: THREE.Group;
  wireframeGroup: THREE.Group;
  setLightsVisible: (visible: boolean) => void;
  update: (dt: number, elapsed: number, lighting: LightingSettings) => void;
  dispose: () => void;
}

interface SceneAnchorLayout {
  signPos: [number, number, number];
  signRotY: number;
  signScale: number;
  kitPos: [number, number, number];
  kitRotY: number;
  atmoPos: [number, number, number];
  atmoSpan: number;
}

const SCENE_ANCHORS: Record<CustomizableSceneId, SceneAnchorLayout> = {
  courtyard: {
    signPos: [5.1, 8.65, -10.35],
    signRotY: 0,
    signScale: 1.0,
    kitPos: [-4.8, 0.04, 0.6],
    kitRotY: 0.72,
    atmoPos: [0.2, 0.04, -2.0],
    atmoSpan: 11.0,
  },
  street: {
    signPos: [-5.1, 5.2, 1.6],
    signRotY: Math.PI / 2,
    signScale: 0.96,
    kitPos: [-4.65, 0.18, 3.6],
    kitRotY: 0.95,
    atmoPos: [0.2, 0.05, 1.8],
    atmoSpan: 9.2,
  },
  konbini: {
    signPos: [2.8, 4.78, -0.9],
    signRotY: -0.42,
    signScale: 0.94,
    kitPos: [-6.0, 0.22, 0.8],
    kitRotY: 0.58,
    atmoPos: [-0.2, 0.08, 1.4],
    atmoSpan: 9.6,
  },
};

function makeCustomNeonMat(hex: number, intensity: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: intensity,
    roughness: 0.16,
    metalness: 0.12,
    flatShading: false,
  });
}

function buildHeroSign(
  style: CustomSignStyle,
  primaryMat: THREE.MeshStandardMaterial,
  secondaryMat: THREE.MeshStandardMaterial,
  mats: SceneMaterialLibrary,
  animatedParts: Array<{ obj: THREE.Object3D; mode: 'spin' | 'bob' | 'sway'; speed: number; amp: number }>,
): THREE.Group {
  const g = new THREE.Group();

  // Steel mounting base frame
  const mount = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.45, 0.52, 0.36, 0.03), mats.metalPole));
  mount.position.y = 0;
  g.add(mount);

  if (style === 'cyber_wings') {
    // Sleek angled double-wing neon bars flanking a glowing core diamond
    const backplate = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(3.4, 1.25, 0.22, 0.04), mats.wallDarkA));
    backplate.position.set(0, 0.45, 0);
    backplate.castShadow = true;
    g.add(backplate);

    const frameTop = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.09, 0.28), primaryMat), { isEmissive: true });
    frameTop.position.set(0, 1.72, 0.02);
    const frameBot = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.09, 0.28), secondaryMat), { isEmissive: true });
    frameBot.position.set(0, 0.45, 0.02);
    g.add(frameTop, frameBot);

    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const wing = tagMesh(
          new THREE.Mesh(new THREE.BoxGeometry(1.05 - i * 0.18, 0.11, 0.12), i % 2 === 0 ? primaryMat : secondaryMat),
          { isEmissive: true },
        );
        wing.position.set(side * (1.28 + i * 0.14), 1.38 - i * 0.28, 0.14);
        wing.rotation.z = side * (0.22 - i * 0.04);
        g.add(wing);
      }
    }

    const coreDiamond = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), primaryMat), {
      isEmissive: true,
    });
    coreDiamond.position.set(0, 1.08, 0.22);
    coreDiamond.userData.isDynamic = true;
    g.add(coreDiamond);
    animatedParts.push({ obj: coreDiamond, mode: 'spin', speed: 0.9, amp: 1 });
  } else if (style === 'prism_frame') {
    // Layered geometric neon hexagon emblem with floating inner crystal
    const ringOuter = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.075, 6, 6), primaryMat), {
      isEmissive: true,
    });
    ringOuter.position.set(0, 1.25, 0.12);
    const ringInner = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.055, 6, 6), secondaryMat), {
      isEmissive: true,
    });
    ringInner.position.set(0, 1.25, 0.18);
    ringInner.rotation.z = Math.PI / 6;

    const backing = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.04, 0.16, 6), mats.wallDarkB));
    backing.rotation.x = Math.PI / 2;
    backing.position.set(0, 1.25, 0);

    const core = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), secondaryMat), {
      isEmissive: true,
    });
    core.position.set(0, 1.25, 0.26);
    core.userData.isDynamic = true;
    animatedParts.push({ obj: core, mode: 'spin', speed: 1.15, amp: 1 });

    // Side accent brackets
    for (const side of [-1, 1]) {
      const bar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.1), primaryMat), { isEmissive: true });
      bar.position.set(side * 1.48, 1.25, 0.12);
      g.add(bar);
    }

    g.add(backing, ringOuter, ringInner, core);
  } else {
    // Retro vertical illuminated lantern signboard with segmented horizontal neon rungs
    const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.75, 0.14), mats.metalPole));
    post.position.set(-0.56, 1.38, 0);
    const box = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.92, 2.38, 0.34, 0.04), mats.wallDarkA));
    box.position.set(0.08, 0.36, 0);
    box.castShadow = true;
    g.add(post, box);

    for (let i = 0; i < 4; i++) {
      const rung = tagMesh(
        new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.26, 0.38), i % 2 === 0 ? primaryMat : secondaryMat),
        { isEmissive: true },
      );
      rung.position.set(0.08, 0.72 + i * 0.48, 0);
      g.add(rung);
    }
    const topper = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 8), secondaryMat), {
      isEmissive: true,
    });
    topper.position.set(0.08, 2.86, 0);
    g.add(topper);
  }

  return g;
}

function buildStreetKit(
  kit: CustomStreetKit,
  primaryMat: THREE.MeshStandardMaterial,
  secondaryMat: THREE.MeshStandardMaterial,
  mats: SceneMaterialLibrary,
  animatedParts: Array<{ obj: THREE.Object3D; mode: 'spin' | 'bob' | 'sway'; speed: number; amp: number }>,
): THREE.Group {
  const g = new THREE.Group();

  if (kit === 'ramen_cart') {
    // Late-night illuminated micro food cart with canopy, paper lanterns, stools & warm counter glow
    const body = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.72, 0.94, 0.92, 0.04), mats.woodBrown));
    body.position.y = 0.22;
    body.castShadow = true;
    body.receiveShadow = true;
    const counter = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.9, 0.09, 1.12, 0.025), mats.ceramicCream));
    counter.position.y = 1.15;
    counter.castShadow = true;

    // Twin cart wheels
    for (const wx of [-0.62, 0.62]) {
      const wheel = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 6, 12), mats.tireDark));
      wheel.position.set(wx, 0.24, 0.48);
      g.add(wheel);
    }

    // 4 slim timber posts + striped awning canopy
    for (const px of [-0.82, 0.82]) {
      for (const pz of [-0.42, 0.42]) {
        const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.15, 0.06), mats.woodBrown));
        post.position.set(px, 1.72, pz);
        g.add(post);
      }
    }
    const roof = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(2.04, 0.16, 1.24, 0.03), mats.awningRedBrown));
    roof.position.y = 2.26;
    roof.rotation.x = 0.08;
    roof.castShadow = true;

    // Glowing fascia bar & hanging warm mini paper lanterns
    const fascia = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.12, 0.08), primaryMat), {
      isEmissive: true,
    });
    fascia.position.set(0, 2.22, 0.62);

    for (const lx of [-0.68, 0, 0.68]) {
      const lantern = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 8), secondaryMat), {
        isEmissive: true,
      });
      lantern.position.set(lx, 1.98, 0.56);
      lantern.userData.isDynamic = true;
      g.add(lantern);
      animatedParts.push({ obj: lantern, mode: 'sway', speed: 2.0 + lx, amp: 0.07 });
    }

    // Steaming broth pot + 2 bar stools in front
    const pot = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.22, 8), mats.ductMetal));
    pot.position.set(-0.35, 1.34, 0);
    for (const sx of [-0.48, 0.48]) {
      const seat = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.06, 8), mats.woodBrown));
      seat.position.set(sx, 0.62, 0.92);
      const leg = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.6, 6), mats.metalPole));
      leg.position.set(sx, 0.3, 0.92);
      g.add(seat, leg);
    }

    g.add(body, counter, roof, fascia, pot);
    addContactShadow(g, mats, 2.35, 1.85, 0.015);
  } else if (kit === 'vending_bike') {
    // Illuminated modern beverage vending machine + twin recycling bins + commuter bike + crates
    const body = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.16, 1.96, 0.78, 0.045), mats.wallDarkC));
    body.castShadow = true;
    body.receiveShadow = true;
    const trimTop = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 0.8), primaryMat), { isEmissive: true });
    trimTop.position.y = 1.9;
    const display = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.92, 0.04), secondaryMat), {
      isEmissive: true,
    });
    display.position.set(-0.04, 1.28, 0.38);

    // Colorful miniature drink rows across backlit window
    const canMats = [mats.fireRed, mats.neonCyan, mats.safetyYellow, mats.awningMagenta];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const can = tagMesh(
          new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.11, 5), canMats[(r + c) % canMats.length]),
        );
        can.position.set(-0.32 + c * 0.19, 1.0 + r * 0.28, 0.415);
        g.add(can);
      }
    }

    const slot = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.05), mats.tireDark));
    slot.position.set(-0.04, 0.42, 0.38);
    g.add(body, trimTop, display, slot);

    const bin = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.46, 0.76, 0.44, 0.03), mats.containerTeal));
    bin.position.set(0.92, 0, 0.06);
    bin.castShadow = true;
    g.add(bin);

    const bike = createCommuterBicycle(mats, primaryMat);
    bike.position.set(-1.18, 0, 0.36);
    bike.rotation.y = 0.65;
    g.add(bike);

    const crates = createDeliveryCrateStack(mats, mats.awningOchre);
    crates.position.set(0.96, 0, -0.58);
    g.add(crates);

    addContactShadow(g, mats, 2.75, 1.45, 0.015);
  } else {
    // Illuminated cyber info totem + layered timber herb planter bench + glowing bollards + A-frame board
    const totem = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.68, 2.15, 0.26, 0.04), mats.metalPole));
    totem.position.set(-0.75, 0, -0.2);
    totem.castShadow = true;
    const screen = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.24, 0.29), secondaryMat), {
      isEmissive: true,
    });
    screen.position.set(-0.75, 1.28, -0.2);
    const crown = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.1, 0.3), primaryMat), { isEmissive: true });
    crown.position.set(-0.75, 2.14, -0.2);

    const planterBox = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.48, 0.52, 0.64, 0.035), mats.woodBrown));
    planterBox.position.set(0.42, 0, -0.1);
    planterBox.castShadow = true;
    const strip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.05, 0.66), primaryMat), { isEmissive: true });
    strip.position.set(0.42, 0.44, -0.1);

    for (const px of [-0.05, 0.42, 0.88]) {
      const pot = createSmallPlanterPot(mats, px > 0.2);
      pot.position.set(px, 0.5, -0.1);
      g.add(pot);
    }

    const board = createAFrameMenuBoard(mats, primaryMat);
    board.position.set(1.45, 0, 0.35);
    board.rotation.y = -0.45;

    // Pair of low warm bollard path lights
    for (const bx of [-0.35, 0.95]) {
      const bollard = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.66, 7), mats.metalPole));
      bollard.position.set(bx, 0.33, 0.64);
      const glow = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 7), secondaryMat), {
        isEmissive: true,
      });
      glow.position.set(bx, 0.56, 0.64);
      g.add(bollard, glow);
    }

    g.add(totem, screen, crown, planterBox, strip, board);
    addContactShadow(g, mats, 2.8, 1.65, 0.015);
  }

  return g;
}

/**
 * Builds the complete real-time customizable 3D layer (3 items: Hero Sign + Accent Palette,
 * Street-Life Kit, and Atmospheric Micro-Detail) for one of the 3 customizable flagship scenes.
 */
export function buildSceneCustomizationLayer(
  sceneId: CustomizableSceneId,
  customization: SceneCustomization,
  mats: SceneMaterialLibrary,
): CustomSceneHandle {
  const anchor = SCENE_ANCHORS[sceneId];
  const palette = getPaletteColors(customization.accentPalette);

  const root = new THREE.Group();
  root.name = `customizer-${sceneId}`;
  const wireframeGroup = new THREE.Group();
  wireframeGroup.name = `customizer-wire-${sceneId}`;

  const ownedMaterials: THREE.Material[] = [];
  const ownedGeometries: THREE.BufferGeometry[] = [];
  const animatedParts: Array<{ obj: THREE.Object3D; mode: 'spin' | 'bob' | 'sway'; speed: number; amp: number }> = [];
  const moteUpdates: Array<(elapsed: number) => void> = [];

  const primaryNeon = makeCustomNeonMat(palette.primaryHex, 2.05);
  const secondaryNeon = makeCustomNeonMat(palette.secondaryHex, 1.85);
  ownedMaterials.push(primaryNeon, secondaryNeon);

  // 1. Customizable Hero Neon Signage
  const signGroup = buildHeroSign(
    customization.heroSignStyle,
    primaryNeon,
    secondaryNeon,
    mats,
    animatedParts,
  );
  signGroup.position.set(...anchor.signPos);
  signGroup.rotation.y = anchor.signRotY;
  signGroup.scale.setScalar(anchor.signScale);
  root.add(signGroup);

  // Local subtle accent point light illuminating surfaces beneath the hero sign
  const signLight = new THREE.PointLight(palette.primaryHex, 1.8, 9.5, 2.0);
  signLight.position.set(anchor.signPos[0], anchor.signPos[1] + 0.6, anchor.signPos[2] + 0.8);
  root.add(signLight);

  // 2. Customizable Street-Life Micro-Props Kit
  const kitGroup = buildStreetKit(
    customization.streetKit,
    primaryNeon,
    secondaryNeon,
    mats,
    animatedParts,
  );
  kitGroup.position.set(...anchor.kitPos);
  kitGroup.rotation.y = anchor.kitRotY;
  root.add(kitGroup);

  const kitLight = new THREE.PointLight(palette.secondaryHex, 1.45, 7.2, 2.0);
  kitLight.position.set(anchor.kitPos[0], anchor.kitPos[1] + 1.6, anchor.kitPos[2] + 0.4);
  root.add(kitLight);

  // 3. Customizable Atmospheric Micro-Detail Addon
  const atmoGroup = new THREE.Group();
  atmoGroup.position.set(...anchor.atmoPos);
  root.add(atmoGroup);

  let customSteamMat: THREE.ShaderMaterial | null = null;
  let customRainCurtain: THREE.LineSegments | null = null;

  if (customization.atmosphereAddon === 'motes_mist') {
    const primaryMotes = createSoftMoteField({
      count: 42,
      center: [0, 2.5, 0],
      spread: [anchor.atmoSpan, 3.6, anchor.atmoSpan],
      colorHex: palette.primaryHex,
      size: 0.22,
      opacity: 0.36,
      mode: 'firefly',
      seed: 4101 + sceneId.length * 17,
    });
    const secondaryMotes = createSoftMoteField({
      count: 34,
      center: [0, 1.8, 0],
      spread: [anchor.atmoSpan * 0.9, 2.6, anchor.atmoSpan * 0.9],
      colorHex: palette.secondaryHex,
      size: 0.18,
      opacity: 0.3,
      mode: 'mote',
      seed: 4207 + sceneId.length * 23,
    });
    atmoGroup.add(primaryMotes.points, secondaryMotes.points);
    moteUpdates.push(primaryMotes.update, secondaryMotes.update);
  } else if (customization.atmosphereAddon === 'rain_leaves') {
    // Local slanted nocturnal rain curtain + wet puddle discs + drifting autumn/neon leaves
    customRainCurtain = createV2RainCurtain(
      260,
      mats.uShaderTime,
      palette.secondaryHex,
      palette.primaryHex,
      701 + sceneId.length * 31,
    );
    customRainCurtain.userData.breakdown = {
      originalMaterial: customRainCurtain.material,
      isOverlay: true,
    };
    atmoGroup.add(customRainCurtain);

    for (const [px, pz, rad] of [
      [-1.8, 1.2, 1.15],
      [1.9, -0.8, 1.35],
      [0.2, 2.6, 0.92],
    ]) {
      const puddle = tagMesh(new THREE.Mesh(new THREE.CircleGeometry(rad, 12), mats.puddleSurface), {
        isReflection: true,
      });
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(px, 0.018, pz);
      atmoGroup.add(puddle);
    }

    const leavesA = createFallenLeafCluster(mats, 14, false, 901);
    leavesA.position.set(-1.4, 0.012, 1.6);
    const leavesB = createFallenLeafCluster(mats, 12, false, 947);
    leavesB.position.set(1.6, 0.012, -0.6);
    atmoGroup.add(leavesA, leavesB);

    const driftingLeaves = createSoftMoteField({
      count: 26,
      center: [0, 2.2, 0],
      spread: [anchor.atmoSpan, 3.2, anchor.atmoSpan],
      colorHex: palette.primaryHex,
      size: 0.16,
      opacity: 0.32,
      mode: 'mote',
      seed: 4309,
    });
    atmoGroup.add(driftingLeaves.points);
    moteUpdates.push(driftingLeaves.update);
  } else {
    // Sidewalk steam grate + GPU rising steam plumes + strung mini-lantern & pennant garland
    const grate = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.62), mats.metalPole));
    grate.position.set(-1.4, 0.02, 1.2);
    atmoGroup.add(grate);

    customSteamMat = createV2SteamPlumeMaterial(mats.uShaderTime, palette.secondaryHex);
    ownedMaterials.push(customSteamMat);
    const plumeGeo = new THREE.PlaneGeometry(1.15, 2.6);
    ownedGeometries.push(plumeGeo);
    for (const rotY of [0, Math.PI / 2]) {
      const plume = tagMesh(new THREE.Mesh(plumeGeo, customSteamMat), { isOverlay: true });
      plume.position.set(-1.4, 1.32, 1.2);
      plume.rotation.y = rotY;
      atmoGroup.add(plume);
    }

    // Overhead strung pennant & warm glowing mini-lantern garland
    const span = anchor.atmoSpan * 0.42;
    const pStart = new THREE.Vector3(-span, 3.9, 1.6);
    const pMid = new THREE.Vector3(0, 3.15, 0.8);
    const pEnd = new THREE.Vector3(span, 3.9, 0.0);
    const cordCurve = new THREE.QuadraticBezierCurve3(pStart, pMid, pEnd);
    const cord = tagMesh(new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 14, 0.018, 4, false), mats.metalPole));
    atmoGroup.add(cord);

    for (let i = 1; i <= 7; i++) {
      const t = i / 8;
      const pt = cordCurve.getPoint(t);
      const pennantMat = i % 2 === 0 ? primaryNeon : secondaryNeon;
      const pennant = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 3), pennantMat), {
        isEmissive: true,
      });
      pennant.position.set(pt.x, pt.y - 0.14, pt.z);
      pennant.rotation.x = Math.PI;
      pennant.userData.isDynamic = true;
      atmoGroup.add(pennant);
      animatedParts.push({ obj: pennant, mode: 'sway', speed: 2.2 + i * 0.25, amp: 0.12 });
    }
  }

  // Generate clean wireframe overlay edges for all custom solid meshes
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const meta = obj.userData.breakdown as { isOverlay?: boolean; isReflection?: boolean } | undefined;
    if (meta?.isOverlay || meta?.isReflection) return;
    const edgesGeo = new THREE.EdgesGeometry(obj.geometry, 26);
    ownedGeometries.push(edgesGeo);
    const line = new THREE.LineSegments(edgesGeo, mats.wireframeLine);
    line.applyMatrix4(obj.matrixWorld);
    wireframeGroup.add(line);
  });

  const setLightsVisible = (visible: boolean) => {
    signLight.visible = visible;
    kitLight.visible = visible;
  };

  const update = (dt: number, elapsed: number, lighting: LightingSettings) => {
    const glowScale = Math.max(0, lighting.neonGlowIntensity);
    const flickerAmt = lighting.flickerIntensity ?? 0;
    const fPrimary =
      flickerAmt > 0.001 ? computeNeonFlickerFactor(elapsed, 3.7, flickerAmt) : 1.0;
    const fSecondary =
      flickerAmt > 0.001 ? computeNeonFlickerFactor(elapsed, 6.4, flickerAmt) : 1.0;

    primaryNeon.emissiveIntensity = 2.05 * glowScale * fPrimary;
    secondaryNeon.emissiveIntensity = 1.85 * glowScale * fSecondary;
    signLight.intensity = 1.8 * lighting.keyLightIntensity * fPrimary;
    kitLight.intensity = 1.45 * lighting.keyLightIntensity * fSecondary;

    for (let i = 0; i < animatedParts.length; i++) {
      const p = animatedParts[i];
      if (p.mode === 'spin') {
        p.obj.rotation.y += dt * p.speed;
      } else if (p.mode === 'sway') {
        p.obj.rotation.z = Math.sin(elapsed * p.speed + i) * p.amp;
      }
    }

    for (let i = 0; i < moteUpdates.length; i++) {
      moteUpdates[i](elapsed);
    }
  };

  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.LineSegments) {
        obj.geometry.dispose();
        if (obj instanceof THREE.Points || obj === customRainCurtain) {
          const mat = obj.material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat.dispose();
        }
      }
    });
    for (const g of ownedGeometries) g.dispose();
    for (const m of ownedMaterials) m.dispose();
  };

  return { group: root, wireframeGroup, setLightsVisible, update, dispose };
}
