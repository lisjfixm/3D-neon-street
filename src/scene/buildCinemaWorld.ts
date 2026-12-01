import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { DynamicWireframeItem, WorldSceneBundle } from './types';
import {
  addContactShadow,
  animatePedestrianRig,
  buildLayerEdgeWireframes,
  createBuildingBlock,
  createChamferedBoxGeometry,
  createScalePedestrian,
  tagMesh,
} from './geometryBuilders';
import type { PedestrianRig } from './geometryBuilders';

const PLAZA_Y = 0.0;
const UPPER_PLAZA_Y = 0.36; // 2 low steps (0.18m each, below knee)
const LOBBY_Y = 0.9; // 3 entrance steps above upper plaza (0.18m each)

/**
 * Nostalgic deep blue-to-purple night sky with subtle stars & thin flat cloud blocks.
 */
function buildCinemaSky(mats: SceneMaterialLibrary): THREE.Group {
  const skyGroup = new THREE.Group();

  const skyGeo = new THREE.SphereGeometry(180, 22, 14);
  const posAttr = skyGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cHorizon = new THREE.Color(0x2d1d54);
  const cMid = new THREE.Color(0x191844);
  const cZenith = new THREE.Color(0x0b0c26);
  const tmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const ny = THREE.MathUtils.clamp((posAttr.getY(i) + 12) / 155, 0, 1);
    if (ny < 0.36) tmp.copy(cHorizon).lerp(cMid, ny / 0.36);
    else tmp.copy(cMid).lerp(cZenith, (ny - 0.36) / 0.64);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  skyGroup.add(
    tagMesh(
      new THREE.Mesh(
        skyGeo,
        new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
      ),
      { isSky: true },
    ),
  );

  // Thin drifting cloud slabs
  for (const [cx, cy, cz, cw, ch, cd] of [
    [-34, 34, -84, 32, 1.9, 8],
    [22, 39, -92, 36, 2.2, 9],
    [-6, 28, -78, 22, 1.5, 6],
  ]) {
    const cloud = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), mats.cloudBlock), {
      isSky: true,
    });
    cloud.position.set(cx, cy, cz);
    skyGroup.add(cloud);
  }

  return skyGroup;
}

/**
 * Vintage blocky theater facade (centered at local origin, facing +Z).
 * Features stepped Art-Deco crown, side columns, wall lamp rows, overhanging awning,
 * marquee bulb rows & abstract magenta/cyan/orange neon blocks (zero text),
 * glazed ticket booth, wide entrance steps (0.18m rise each), door frames above head (2.65m),
 * warm glowing lobby interior, and slim dark queue rails.
 */
function createVintageCinemaFacade(mats: SceneMaterialLibrary): {
  group: THREE.Group;
  marqueeBulbs: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const marqueeBulbs: THREE.Mesh[] = [];

  const W = 15.6;
  const H = 11.4;
  const D = 8.4;

  // 1. Main stepped dark theater auditorium & facade block
  const mainBody = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(W, H, D, 0.18), mats.wallDarkA));
  mainBody.position.set(0, LOBBY_Y - 0.05, -D * 0.5);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  group.add(mainBody);

  // Art-Deco stepped upper crown & vertical central fin
  const crownA = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(10.6, 1.85, D * 0.72, 0.14), mats.wallDarkC));
  crownA.position.set(0, LOBBY_Y + H - 0.1, -D * 0.45);
  crownA.castShadow = true;
  const crownB = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(5.8, 1.45, D * 0.56, 0.12), mats.wallDarkB));
  crownB.position.set(0, LOBBY_Y + H + 1.65, -D * 0.4);
  crownB.castShadow = true;
  group.add(crownA, crownB);

  // Side architectural fluted columns & flanking pilasters
  for (const sx of [-7.35, -5.65, 5.65, 7.35]) {
    const col = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.86, H + 0.55, 0.92, 0.08), mats.wallDarkC));
    col.position.set(sx, LOBBY_Y - 0.05, 0.2);
    col.castShadow = true;
    col.receiveShadow = true;
    group.add(col);
  }

  // Tall vertical retro neon fin rising from marquee to crown (magenta + cyan + orange blocks, NO text)
  const finBacking = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.55, 6.4, 0.9, 0.08), mats.wallForeground));
  finBacking.position.set(0, LOBBY_Y + 6.75, 0.52);
  finBacking.castShadow = true;
  group.add(finBacking);

  // Cyan vertical rim strips on the fin
  for (const fx of [-0.82, 0.82]) {
    const rim = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 6.3, 0.98), mats.neonCyan), {
      isEmissive: true,
    });
    rim.position.set(fx, LOBBY_Y + 9.95, 0.52);
    group.add(rim);
  }
  // Abstract glowing geometric color blocks stacked vertically inside the fin (no text)
  const finBlocks: Array<[number, number, THREE.MeshStandardMaterial]> = [
    [12.15, 0.85, mats.neonMagenta],
    [11.05, 0.85, mats.neonOrange],
    [9.95, 0.85, mats.neonMagenta],
    [8.85, 0.85, mats.neonCyan],
    [7.75, 0.85, mats.neonMagenta],
  ];
  for (const [fy, fh, mat] of finBlocks) {
    const blk = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.92, fh, 1.04), mat), { isEmissive: true });
    blk.position.set(0, LOBBY_Y + fy - 0.1, 0.52);
    group.add(blk);
  }

  // Upper facade decorative neon accent bands & small warm square windows
  for (const side of [-1, 1]) {
    const neonBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 0.16), mats.neonCyan), {
      isEmissive: true,
    });
    neonBar.position.set(side * 3.1, LOBBY_Y + 9.4, 0.14);
    const neonSub = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.16), mats.neonMagenta), {
      isEmissive: true,
    });
    neonSub.position.set(side * 3.1, LOBBY_Y + 8.75, 0.14);
    group.add(neonBar, neonSub);

    for (let c = 0; c < 2; c++) {
      const win = tagMesh(
        new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.86, 0.16), c === 0 ? mats.windowWarm : mats.windowDark),
        { isEmissive: c === 0 },
      );
      win.position.set(side * (2.5 + c * 1.45), LOBBY_Y + 7.4, 0.08);
      group.add(win);
    }
  }

  // Wall lamp rows along left & right side columns
  for (const sx of [-6.5, 6.5]) {
    for (let r = 0; r < 4; r++) {
      const wy = LOBBY_Y + 2.3 + r * 2.05;
      const sconce = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.24), mats.metalPole));
      sconce.position.set(sx, wy, 0.22);
      const lamp = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mats.neonYellow), {
        isEmissive: true,
      });
      lamp.position.set(sx, wy + 0.18, 0.24);
      group.add(sconce, lamp);
    }
  }

  // 2. GRAND RETRO MARQUEE AWNING WITH BULB ROWS & NEON COLOR BLOCKS (NO TEXT)
  const marqueeY = LOBBY_Y + 3.95;
  const marqueeW = 10.6;
  const marqueeD = 3.2;

  // Heavy brown/dark tiered awning slab
  const marqueeBody = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(marqueeW, 1.55, marqueeD, 0.1), mats.awningRedBrown),
  );
  marqueeBody.position.set(0, marqueeY, marqueeD * 0.5 - 0.1);
  marqueeBody.castShadow = true;
  marqueeBody.receiveShadow = true;
  group.add(marqueeBody);

  // Dark fascia recessed panel on front and sides
  const frontPanel = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(marqueeW - 0.5, 1.05, 0.16), mats.wallForeground));
  frontPanel.position.set(0, marqueeY + 0.78, marqueeD - 0.05);
  group.add(frontPanel);

  // Abstract horizontal neon color blocks across the marquee face (NO text!)
  const frontBlocks: Array<[number, number, number, THREE.MeshStandardMaterial]> = [
    [-3.15, 0.18, 2.35, mats.neonCyan],
    [0.0, 0.18, 2.8, mats.neonMagenta],
    [3.15, 0.18, 2.35, mats.neonOrange],
    [-2.4, -0.22, 1.9, mats.neonMagenta],
    [0.4, -0.22, 2.2, mats.neonCyan],
    [2.9, -0.22, 1.5, mats.neonMagenta],
  ];
  for (const [bx, by, bw, mat] of frontBlocks) {
    const blk = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(bw, 0.24, 0.18), mat), { isEmissive: true });
    blk.position.set(bx, marqueeY + 0.78 + by, marqueeD + 0.03);
    group.add(blk);
  }

  // Side marquee abstract neon panels
  for (const side of [-1, 1]) {
    const sBlkA = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 2.1), mats.neonMagenta), {
      isEmissive: true,
    });
    sBlkA.position.set(side * (marqueeW * 0.5 + 0.02), marqueeY + 0.92, marqueeD * 0.5);
    const sBlkB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 1.6), mats.neonCyan), {
      isEmissive: true,
    });
    sBlkB.position.set(side * (marqueeW * 0.5 + 0.02), marqueeY + 0.58, marqueeD * 0.5);
    group.add(sBlkA, sBlkB);
  }

  // Rows of high-saturation marquee bulb dots along upper & lower front edges + soffit grid
  const bulbGeo = new THREE.OctahedronGeometry(0.085, 0);
  for (let i = 0; i < 19; i++) {
    const bx = -4.95 + i * 0.55;
    for (const by of [marqueeY + 1.44, marqueeY + 0.12]) {
      const b = tagMesh(new THREE.Mesh(bulbGeo, mats.neonYellow), { isEmissive: true });
      b.userData.isDynamic = true;
      b.position.set(bx, by, marqueeD + 0.05);
      group.add(b);
      marqueeBulbs.push(b);
    }
  }
  // Under-marquee warm ceiling bulb grid
  for (let gx = -4.0; gx <= 4.0; gx += 1.6) {
    for (let gz = 0.6; gz <= 2.4; gz += 0.9) {
      const sb = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), mats.warmWhiteGlow), {
        isEmissive: true,
      });
      sb.position.set(gx, marqueeY - 0.05, gz);
      group.add(sb);
    }
  }

  // Slim dark metal support columns beneath the outer marquee corners
  for (const cx of [-4.95, 4.95]) {
    const col = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, marqueeY - LOBBY_Y + 0.15, 6), mats.metalPole));
    col.position.set(cx, LOBBY_Y + (marqueeY - LOBBY_Y) * 0.5, marqueeD - 0.25);
    col.castShadow = true;
    group.add(col);
  }

  // 3. WARM YELLOW GLOWING ENTRANCE LOBBY, DOORS ABOVE HEAD (2.65m) & TICKET WINDOW
  const lobbyGlow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(9.4, 3.25, 0.26), mats.windowWarm), {
    isEmissive: true,
  });
  lobbyGlow.position.set(0, LOBBY_Y + 1.65, -0.02);
  group.add(lobbyGlow);

  // Dark theater entrance door frames (2.65m tall, clearly above 1.24m person!)
  for (const dx of [-3.4, -2.15, 2.15, 3.4]) {
    const doorFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.65, 0.2), mats.metalPole));
    doorFrame.position.set(dx, LOBBY_Y + 1.32, 0.14);
    const doorInner = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.88, 2.38, 0.24), mats.kioskGlow), {
      isEmissive: true,
    });
    doorInner.position.set(dx, LOBBY_Y + 1.28, 0.15);
    group.add(doorFrame, doorInner);
  }

  // Central projecting retro ticket window booth
  const boothBase = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.85, 1.15, 1.55, 0.06), mats.woodBrown));
  boothBase.position.set(0, LOBBY_Y, 1.15);
  boothBase.castShadow = true;
  group.add(boothBase);

  const boothGlass = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.32, 1.32), mats.windowWarm), {
    isEmissive: true,
  });
  boothGlass.position.set(0, LOBBY_Y + 1.76, 1.15);
  group.add(boothGlass);

  const boothRoof = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(2.05, 0.34, 1.75, 0.05), mats.awningRedBrown));
  boothRoof.position.set(0, LOBBY_Y + 2.42, 1.15);
  group.add(boothRoof);

  // Slim ticket booth mullions
  for (const bx of [-0.82, 0.82]) {
    for (const bz of [0.48, 1.82]) {
      const m = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.36, 0.08), mats.metalPole));
      m.position.set(bx, LOBBY_Y + 1.76, bz);
      group.add(m);
    }
  }

  // Illuminated facade display poster boxes flanking the entrance (abstract color blocks, zero text)
  for (const side of [-1, 1]) {
    const px = side * 6.5;
    const frame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.88, 0.16), mats.metalPole));
    frame.position.set(px, LOBBY_Y + 1.62, 0.18);
    const poster = tagMesh(
      new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.62, 0.18), side < 0 ? mats.neonMagenta : mats.neonCyan),
      { isEmissive: true },
    );
    poster.position.set(px, LOBBY_Y + 1.62, 0.2);
    const stripe = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.34, 0.2), mats.neonOrange), {
      isEmissive: true,
    });
    stripe.position.set(px, LOBBY_Y + 1.35, 0.21);
    group.add(frame, poster, stripe);
  }

  // 4. WIDE ENTRANCE STEPS (3 steps, 0.18m each — below knee) + QUEUE RAILS
  for (let s = 0; s < 3; s++) {
    const stepH = 0.18;
    const stepD = 0.56;
    const step = tagMesh(
      new THREE.Mesh(new THREE.BoxGeometry(12.2 - s * 0.2, stepH, 4.2 + (2 - s) * stepD), mats.stoneEmbankment),
    );
    step.position.set(0, UPPER_PLAZA_Y + stepH * (s + 0.5), 1.65 + (2 - s) * stepD * 0.5);
    step.receiveShadow = true;
    step.castShadow = true;
    group.add(step);
  }

  // Slim dark metal queue rails guiding guests toward the ticket window
  for (const side of [-1, 1]) {
    const qx = side * 1.45;
    for (const qz of [2.45, 3.6, 4.75]) {
      const post = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.88, 6), mats.metalPole));
      post.position.set(qx, UPPER_PLAZA_Y + 0.44 + (qz < 3.5 ? 0.36 : 0.0), qz);
      group.add(post);
    }
    const bar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 2.35), mats.metalPole));
    bar.position.set(qx, UPPER_PLAZA_Y + 0.86, 3.6);
    bar.rotation.x = 0.16;
    group.add(bar);
  }

  // Soft warm glow halo across entrance & marquee
  const warmHalo = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(11.5, 5.2), mats.haloWarm), {
    isOverlay: true,
  });
  warmHalo.position.set(0, LOBBY_Y + 2.2, 2.8);
  warmHalo.renderOrder = 3;
  group.add(warmHalo);

  return { group, marqueeBulbs };
}

/**
 * Small popcorn stall block near the theater entrance.
 */
function createPopcornStall(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const base = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.75, 0.98, 1.12, 0.05), mats.awningRedBrown));
  base.castShadow = true;
  group.add(base);

  const glassCase = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.88, 0.88), mats.windowWarm), {
    isEmissive: true,
  });
  glassCase.position.set(0, 1.42, 0);
  group.add(glassCase);

  for (const sx of [-0.74, 0.74]) {
    for (const sz of [-0.44, 0.44]) {
      const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.25, 0.06), mats.metalPole));
      post.position.set(sx, 1.56, sz);
      group.add(post);
    }
  }
  const roof = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.22, 1.42), mats.awningOchre));
  roof.position.set(0, 2.24, 0);
  roof.castShadow = true;
  group.add(roof);

  const trim = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.08, 1.46), mats.neonOrange), {
    isEmissive: true,
  });
  trim.position.set(0, 2.12, 0);
  group.add(trim);

  addContactShadow(group, mats, 2.1, 1.5, 0.014);
  return group;
}

/**
 * Builds Scene 11: Vintage Cinema Facade at Night.
 * Retro blocky theater facade with marquee bulb rows, abstract magenta/cyan/orange neon blocks (no text),
 * ticket window, entrance steps (below knee), queue rails, warm yellow interior light, popcorn stall,
 * hanging string lights, foreground paved plaza, long stair railing, bench, poster stand, newspaper rack,
 * subtle rippling plaza puddles, and distant curving street with low building silhouettes.
 */
export function buildCinemaWorld(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const rootGroup = new THREE.Group();
  const skyGroup = buildCinemaSky(mats);
  const groundGroup = new THREE.Group();
  const focalGroup = new THREE.Group();
  const surroundGroup = new THREE.Group();
  const propsGroup = new THREE.Group();
  const scaleGridGroup = new THREE.Group();
  const lightsGroup = new THREE.Group();
  const wireframeGroup = new THREE.Group();

  rootGroup.add(
    skyGroup,
    groundGroup,
    focalGroup,
    surroundGroup,
    propsGroup,
    scaleGridGroup,
    lightsGroup,
    wireframeGroup,
  );

  // =========================================================================
  // 1. FOREGROUND PAVED PLAZA, LONG PLAZA STEPS, STREET & RIPPLING PUDDLES
  // =========================================================================
  const groundBaseGeo = new THREE.PlaneGeometry(140, 120);
  groundBaseGeo.rotateX(-Math.PI / 2);
  const groundBase = tagMesh(new THREE.Mesh(groundBaseGeo, mats.pavement));
  groundBase.position.set(0, PLAZA_Y, -16);
  groundBase.receiveShadow = true;
  groundGroup.add(groundBase);

  // Darker foreground plaza tiles (stronger contrast)
  const fgPlaza = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(34, 0.14, 15, 0.04), mats.sidewalkDark),
  );
  fgPlaza.position.set(0, PLAZA_Y - 0.06, 11.2);
  fgPlaza.receiveShadow = true;
  groundGroup.add(fgPlaza);

  // 2 long low plaza terrace steps leading up to the theater forecourt (0.18m each)
  for (let s = 0; s < 2; s++) {
    const step = tagMesh(
      new THREE.Mesh(
        createChamferedBoxGeometry(30, 0.18, 12.6 - s * 0.65, 0.03),
        s === 0 ? mats.sidewalkDark : mats.sidewalk,
      ),
    );
    step.position.set(0, PLAZA_Y + s * 0.18, -0.4 - s * 0.32);
    step.receiveShadow = true;
    groundGroup.add(step);
  }

  // Long stair railing spanning left & right edges of the foreground plaza steps
  for (const [rxStart, rxEnd] of [
    [-13.5, -4.6],
    [4.6, 13.5],
  ]) {
    const len = rxEnd - rxStart;
    const midX = (rxStart + rxEnd) * 0.5;
    const railTop = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.07), mats.metalPole));
    railTop.position.set(midX, UPPER_PLAZA_Y + 0.88, 5.25);
    const railMid = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(len, 0.045, 0.045), mats.metalPole));
    railMid.position.set(midX, UPPER_PLAZA_Y + 0.48, 5.25);
    groundGroup.add(railTop, railMid);

    const posts = 4;
    for (let i = 0; i <= posts; i++) {
      const px = rxStart + (i / posts) * len;
      const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.08), mats.metalPole));
      post.position.set(px, UPPER_PLAZA_Y + 0.46, 5.25);
      post.castShadow = true;
      groundGroup.add(post);
    }
  }

  // Subtle damp plaza puddles & soft reflections from marquee neon + warm lobby
  const puddles: Array<[number, number, number, number, number, 'warm' | 'magenta' | 'cyan']> = [
    [-4.2, 8.2, 4.4, 2.5, PLAZA_Y + 0.09, 'magenta'],
    [2.6, 9.4, 4.8, 2.8, PLAZA_Y + 0.09, 'warm'],
    [6.4, 7.6, 3.4, 2.1, PLAZA_Y + 0.09, 'cyan'],
    [-1.4, 3.2, 4.2, 2.2, UPPER_PLAZA_Y + 0.015, 'warm'],
  ];
  for (const [px, pz, pw, pd, py, tint] of puddles) {
    const pGeo = new THREE.PlaneGeometry(pw, pd, 8, 8);
    pGeo.rotateX(-Math.PI / 2);
    const pMesh = tagMesh(new THREE.Mesh(pGeo, mats.puddleSurface), { isReflection: true });
    pMesh.position.set(px, py, pz);
    pMesh.renderOrder = 2;
    groundGroup.add(pMesh);

    const rGeo = new THREE.PlaneGeometry(pw * 0.72, pd * 0.85, 4, 8);
    rGeo.rotateX(-Math.PI / 2);
    const rMat =
      tint === 'magenta' ? mats.reflMagenta : tint === 'cyan' ? mats.reflCyan : mats.reflWarm;
    const rMesh = tagMesh(new THREE.Mesh(rGeo, rMat), { isReflection: true });
    rMesh.position.set(px, py + 0.012, pz);
    rMesh.renderOrder = 3;
    groundGroup.add(rMesh);
  }

  // =========================================================================
  // 2. FOCAL: VINTAGE CINEMA FACADE, POPCORN STALL & HANGING STRING LIGHTS
  // =========================================================================
  const { group: cinemaFacade, marqueeBulbs } = createVintageCinemaFacade(mats);
  cinemaFacade.position.set(0, 0, -4.6);
  focalGroup.add(cinemaFacade);

  // Small popcorn stall block on right side of entrance forecourt
  const popcorn = createPopcornStall(mats);
  popcorn.position.set(7.4, UPPER_PLAZA_Y, 1.2);
  popcorn.rotation.y = -0.25;
  focalGroup.add(popcorn);

  // Side light poles & hanging string lights stretching from marquee corners to side poles
  const stringBulbGeo = new THREE.OctahedronGeometry(0.075, 0);
  const stringBulbs: Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; phase: number }> = [];
  for (const side of [-1, 1]) {
    const poleX = side * 11.4;
    const poleZ = 3.2;
    const pole = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 5.4, 6), mats.metalPole));
    pole.position.set(poleX, UPPER_PLAZA_Y + 2.7, poleZ);
    pole.castShadow = true;
    focalGroup.add(pole);

    const topCap = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), mats.neonYellow), {
      isEmissive: true,
    });
    topCap.position.set(poleX, UPPER_PLAZA_Y + 5.5, poleZ);
    focalGroup.add(topCap);

    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(side * 5.2, LOBBY_Y + 4.9, -1.6),
      new THREE.Vector3(side * 8.4, LOBBY_Y + 3.85, 0.8),
      new THREE.Vector3(poleX, UPPER_PLAZA_Y + 5.2, poleZ),
    );
    focalGroup.add(tagMesh(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.016, 4, false), mats.metalPole)));
    for (let i = 1; i <= 7; i++) {
      const pt = curve.getPoint(i / 8);
      const b = tagMesh(new THREE.Mesh(stringBulbGeo, mats.neonYellow), { isEmissive: true });
      b.position.set(pt.x, pt.y - 0.08, pt.z);
      b.userData.isDynamic = true;
      focalGroup.add(b);
      stringBulbs.push({ mesh: b, baseX: pt.x, baseY: pt.y - 0.08, phase: i * 0.6 + side * 1.3 });
    }
  }

  // =========================================================================
  // 3. FOREGROUND PLAZA PROPS: BENCH, POSTER STAND, NEWSPAPER RACK & GUESTS
  // =========================================================================
  // Foreground bench (left-center plaza)
  const bench = new THREE.Group();
  for (const lx of [-0.75, 0.75]) {
    const leg = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.46), mats.metalPole));
    leg.position.set(lx, 0.22, 0);
    bench.add(leg);
  }
  const bSeat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.09, 0.44), mats.benchWood));
  bSeat.position.set(0, 0.46, 0);
  bSeat.castShadow = true;
  const bBack = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.3, 0.08), mats.benchWood));
  bBack.position.set(0, 0.74, -0.2);
  bBack.rotation.x = -0.14;
  bench.add(bSeat, bBack);
  addContactShadow(bench, mats, 2.05, 0.76, 0.014);
  bench.position.set(-6.8, PLAZA_Y + 0.08, 7.6);
  bench.rotation.y = 0.28;
  propsGroup.add(bench);

  // Foreground freestanding poster stand (abstract glowing color blocks, zero text)
  const posterStand = new THREE.Group();
  const psBase = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.15, 0.24, 0.48, 0.04), mats.metalPole));
  const psFrame = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.08, 1.62, 0.16, 0.03), mats.wallDarkC));
  psFrame.position.set(0, 0.24, 0);
  psFrame.castShadow = true;
  const psFace = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.32, 0.2), mats.neonCyan), {
    isEmissive: true,
  });
  psFace.position.set(0, 1.05, 0);
  const psAccent = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.22), mats.neonMagenta), {
    isEmissive: true,
  });
  psAccent.position.set(0, 1.24, 0);
  posterStand.add(psBase, psFrame, psFace, psAccent);
  addContactShadow(posterStand, mats, 1.4, 0.72, 0.014);
  posterStand.position.set(-2.8, PLAZA_Y + 0.08, 7.2);
  posterStand.rotation.y = 0.18;
  propsGroup.add(posterStand);

  // Small newspaper rack block on foreground right
  const newsRack = new THREE.Group();
  const nrBody = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.72, 1.12, 0.54, 0.04), mats.awningTeal));
  nrBody.castShadow = true;
  const nrWindow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.44, 0.08), mats.ceramicCream));
  nrWindow.position.set(0, 0.78, 0.26);
  const nrSlot = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.08), mats.metalPole));
  nrSlot.position.set(0, 0.46, 0.26);
  newsRack.add(nrBody, nrWindow, nrSlot);
  addContactShadow(newsRack, mats, 0.96, 0.8, 0.014);
  newsRack.position.set(5.2, PLAZA_Y + 0.08, 6.9);
  newsRack.rotation.y = -0.32;
  propsGroup.add(newsRack);

  // Scale reference movie-goers (1.24m = ~1/3 story; theater doors 2.65m clearly above head)
  const guestTicket = createScalePedestrian(mats, false);
  guestTicket.position.set(-0.6, UPPER_PLAZA_Y + 0.54, -1.5);
  guestTicket.rotation.y = Math.PI * 0.92;
  propsGroup.add(guestTicket);
  const ticketRig = guestTicket.userData.pedRig as PedestrianRig;

  // Second movie-goer waiting in the queue behind the ticket buyer
  const guestQueue = createScalePedestrian(mats, true);
  guestQueue.position.set(0.5, UPPER_PLAZA_Y + 0.36, -0.9);
  guestQueue.rotation.y = Math.PI * 0.97;
  propsGroup.add(guestQueue);

  const guestPopcorn = createScalePedestrian(mats, true);
  guestPopcorn.position.set(5.8, UPPER_PLAZA_Y, 2.0);
  guestPopcorn.rotation.y = Math.PI * 0.35;
  propsGroup.add(guestPopcorn);
  const popcornRig = guestPopcorn.userData.pedRig as PedestrianRig;
  // Popcorn box held in the left hand
  const popcornBox = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.16), mats.ceramicCream));
  popcornBox.position.set(0, -0.46, 0.03);
  const popcornTop = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.09, 0), mats.neonYellow), {
    isEmissive: true,
  });
  popcornTop.position.set(0, 0.12, 0);
  popcornBox.add(popcornTop);
  popcornRig.armL.add(popcornBox);

  // A guest relaxing on the plaza bench before the show
  const guestBench = createScalePedestrian(mats, false);
  guestBench.position.set(-6.8, PLAZA_Y + 0.08 + 0.46 - 1.24 * 0.42, 7.6);
  guestBench.rotation.y = 0.28;
  propsGroup.add(guestBench);
  const benchRig = guestBench.userData.pedRig as PedestrianRig;
  benchRig.legL.rotation.x = -1.25;
  benchRig.legR.rotation.x = -1.25;

  const guestStroll = createScalePedestrian(mats, false);
  guestStroll.position.set(-4.5, PLAZA_Y + 0.08, 8.6);
  propsGroup.add(guestStroll);

  // =========================================================================
  // 4. DISTANT CURVING STREET & LOW BUILDING SILHOUETTES
  // =========================================================================
  const sideBuildings: Array<{
    x: number;
    z: number;
    rotY: number;
    w: number;
    d: number;
    stories: number;
    seed: number;
    distant?: boolean;
  }> = [
    { x: -13.6, z: -7.6, rotY: 0.18, w: 8.6, d: 7.4, stories: 3, seed: 301 },
    { x: -21.8, z: -12.4, rotY: 0.34, w: 9.2, d: 7.6, stories: 2, seed: 302 },
    { x: -29.2, z: -19.8, rotY: 0.48, w: 9.8, d: 8.2, stories: 4, seed: 303, distant: true },
    { x: 13.8, z: -7.8, rotY: -0.18, w: 8.8, d: 7.4, stories: 3, seed: 304 },
    { x: 22.0, z: -12.6, rotY: -0.34, w: 9.0, d: 7.8, stories: 3, seed: 305 },
    { x: 29.8, z: -20.2, rotY: -0.5, w: 10.2, d: 8.4, stories: 4, seed: 306, distant: true },
    { x: -12.0, z: -26.5, rotY: 0.1, w: 11.0, d: 8.0, stories: 4, seed: 307, distant: true },
    { x: 12.5, z: -27.2, rotY: -0.1, w: 11.2, d: 8.0, stories: 3, seed: 308, distant: true },
  ];
  for (const b of sideBuildings) {
    const blk = createBuildingBlock(
      {
        width: b.w,
        depth: b.d,
        stories: b.stories,
        roofType: b.seed % 2 === 0 ? 'flat' : 'stepped',
        wallMatKey: b.distant ? 'wallDistant' : 'wallDarkB',
        seed: b.seed,
        isDistant: b.distant,
        shopfrontGlow: b.distant ? 'none' : b.seed % 2 === 0 ? 'warm' : 'none',
      },
      mats,
    );
    blk.position.set(b.x, PLAZA_Y, b.z);
    blk.rotation.y = b.rotY;
    surroundGroup.add(blk);
  }

  // =========================================================================
  // 5. SCALE GRID & LIGHTING (SOFT KEY FOCUSED ON FACADE)
  // =========================================================================
  const grid = new THREE.GridHelper(54, 54, 0xff2a9d, 0x2a264d);
  grid.position.set(0, PLAZA_Y + 0.04, -2);
  scaleGridGroup.add(grid);

  const hemi = new THREE.HemisphereLight(0x5b6ec4, 0x261f46, 0.56);
  lightsGroup.add(hemi);

  const moonLight = new THREE.DirectionalLight(0x94a8f0, 0.42);
  moonLight.position.set(-16, 26, 20);
  if (!isSoftwareGl) {
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(1024, 1024);
    moonLight.shadow.camera.near = 4;
    moonLight.shadow.camera.far = 75;
    moonLight.shadow.camera.left = -24;
    moonLight.shadow.camera.right = 24;
    moonLight.shadow.camera.top = 24;
    moonLight.shadow.camera.bottom = -20;
    moonLight.shadow.bias = -0.0005;
    moonLight.shadow.normalBias = 0.036;
    moonLight.shadow.radius = 4.5;
  }
  lightsGroup.add(moonLight);

  const bounceFill = new THREE.DirectionalLight(0x6e7ad4, 0.22);
  bounceFill.position.set(18, 12, 16);
  lightsGroup.add(bounceFill);

  // Focused warm lobby + marquee light + magenta/cyan neon fills
  const lobbyLight = new THREE.PointLight(0xffb85c, 6.2, 24, 1.5);
  lobbyLight.position.set(0, 3.6, -1.4);
  const marqueeMagenta = new THREE.PointLight(0xff3ca6, 4.4, 20, 1.6);
  marqueeMagenta.position.set(-3.2, 6.8, -0.6);
  const marqueeCyan = new THREE.PointLight(0x18e0f5, 3.8, 19, 1.6);
  marqueeCyan.position.set(3.4, 6.8, -0.6);
  const popcornLight = new THREE.PointLight(0xffb44c, 3.0, 12, 1.6);
  popcornLight.position.set(7.4, 2.5, 1.6);
  lightsGroup.add(lobbyLight, marqueeMagenta, marqueeCyan, popcornLight);

  // =========================================================================
  // 6. WIREFRAMES & GENTLE ANIMATION LOOP
  // =========================================================================
  const dynamicWireframes: DynamicWireframeItem[] = [];
  buildLayerEdgeWireframes(focalGroup, wireframeGroup, dynamicWireframes, 'focal', mats.wireframeLine);
  buildLayerEdgeWireframes(surroundGroup, wireframeGroup, dynamicWireframes, 'surround', mats.wireframeLine);
  buildLayerEdgeWireframes(groundGroup, wireframeGroup, dynamicWireframes, 'ground', mats.wireframeLine);
  buildLayerEdgeWireframes(propsGroup, wireframeGroup, dynamicWireframes, 'props', mats.wireframeLine);

  const update = (_dt: number, elapsed: number) => {
    // Gentle classic theater marquee bulb shimmer (subtle scale pulse, zero harsh strobe)
    for (let i = 0; i < marqueeBulbs.length; i++) {
      const wave = 0.92 + 0.14 * Math.sin(elapsed * 3.2 - i * 0.55);
      marqueeBulbs[i].scale.setScalar(wave);
    }

    // String bulbs swaying softly over the plaza
    for (let i = 0; i < stringBulbs.length; i++) {
      const sb = stringBulbs[i];
      sb.mesh.position.x = sb.baseX + Math.sin(elapsed * 1.15 + sb.phase) * 0.03;
      sb.mesh.position.y = sb.baseY + Math.sin(elapsed * 1.4 + sb.phase * 1.3) * 0.022;
    }

    // Ticket buyer raising the right hand to hand over money / stub
    animatePedestrianRig(guestTicket, 0, 0, elapsed, 1.4);
    ticketRig.armR.rotation.x = -0.95 + Math.sin(elapsed * 1.6) * 0.08;
    ticketRig.armL.rotation.x = -0.25;

    // Queue guest waiting calmly
    animatePedestrianRig(guestQueue, 0, 0, elapsed, 2.7);

    // Popcorn guest holding the box at chest height
    animatePedestrianRig(guestPopcorn, 0, 0, elapsed, 3.2);
    popcornRig.armL.rotation.x = -0.55;
    popcornRig.armR.rotation.x = -0.3;

    // Bench guest relaxing, hands resting on lap
    animatePedestrianRig(guestBench, 0, 0, elapsed, 6.1);
    benchRig.legL.rotation.x = -1.25;
    benchRig.legR.rotation.x = -1.25;
    benchRig.armL.rotation.x = -0.55;
    benchRig.armR.rotation.x = -0.55;

    const t = (elapsed * 0.045) % 1;
    const strollX = -8.5 + Math.abs(t * 2 - 1) * 16.0;
    const goingRight = t >= 0.5;
    guestStroll.position.x = strollX;
    guestStroll.rotation.y = THREE.MathUtils.lerp(
      guestStroll.rotation.y,
      goingRight ? Math.PI / 2 : -Math.PI / 2,
      Math.min(1, _dt * 4),
    );
    animatePedestrianRig(guestStroll, elapsed * 4.5, 0.85, elapsed, 5.1);
  };

  return {
    rootGroup,
    skyGroup,
    groundGroup,
    focalGroup,
    surroundGroup,
    propsGroup,
    scaleGridGroup,
    lightsGroup,
    wireframeGroup,
    dynamicWireframes,
    update,
    nightBgHex: 0x0c0f26,
    nightFogHex: 0x1a193f,
    nightFogDensity: 0.0118,
    bloomStrength: 0.27,
    bloomThreshold: 0.87,
  };
}
