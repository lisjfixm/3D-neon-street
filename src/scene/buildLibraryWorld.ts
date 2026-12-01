import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { DynamicWireframeItem, WorldSceneBundle } from './types';
import {
  addContactShadow,
  animatePedestrianRig,
  buildLayerEdgeWireframes,
  createChamferedBoxGeometry,
  createScalePedestrian,
  tagMesh,
} from './geometryBuilders';
import type { PedestrianRig } from './geometryBuilders';
import { addGroundReflectionBand } from './neonSceneHelpers';

const CEILING_Y = 7.4; // Accommodates ~2-story tall bookshelves (6.4m)
const SHELF_H = 6.35; // ~2 stories high
const TABLE_H = 0.78; // Waist height

/**
 * Builds a ~2-story tall wooden library bookshelf block filled with simplified colored book blocks
 * and slim cyan/magenta neon accent strips along its vertical aisle edge.
 */
function createTallBookshelf(
  mats: SceneMaterialLibrary,
  length: number,
  neonMat: THREE.MeshStandardMaterial,
  seed: number,
): THREE.Group {
  const g = new THREE.Group();
  const depth = 0.78;

  // Main wooden cabinet body & top cornice
  const back = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(depth, SHELF_H, length, 0.05), mats.woodBrown));
  back.castShadow = true;
  back.receiveShadow = true;
  g.add(back);

  const crown = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(depth + 0.14, 0.22, length + 0.14), mats.benchWood));
  crown.position.y = SHELF_H + 0.08;
  g.add(crown);

  // Horizontal shelf ledges + simplified small colored book-row blocks on both sides
  const bookMats = [
    mats.brickRedDark,
    mats.containerTeal,
    mats.awningOchre,
    mats.awningViolet,
    mats.ceramicCream,
    mats.carBodyNavy,
  ];
  const tiers = 7;
  for (let t = 0; t < tiers; t++) {
    const sy = 0.56 + t * 0.82;
    const ledge = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(depth + 0.06, 0.07, length - 0.12), mats.benchWood));
    ledge.position.y = sy;
    g.add(ledge);

    // 4 neat book clusters per tier on each side
    const segs = Math.max(3, Math.floor(length / 1.15));
    for (let s = 0; s < segs; s++) {
      const bz = -length * 0.42 + (s / Math.max(1, segs - 1)) * (length * 0.84);
      const bMat = bookMats[(t * 5 + s * 3 + seed) % bookMats.length];
      const bh = 0.42 + ((t + s + seed) % 3) * 0.08;
      const bw = 0.56 + ((t * 2 + s) % 3) * 0.14;
      const books = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(depth + 0.1, bh, bw), bMat));
      books.position.set(0, sy + bh * 0.5 + 0.03, bz);
      g.add(books);
    }
  }

  // Slim neon edge strips framing the front/end aisle edge of the tall shelf
  for (const ez of [-length * 0.5 - 0.02, length * 0.5 + 0.02]) {
    const strip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, SHELF_H - 0.5, 0.06), neonMat), {
      isEmissive: true,
    });
    strip.position.set(0, SHELF_H * 0.5, ez);
    g.add(strip);
  }
  const topEdgeStrip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, length - 0.2), neonMat), {
    isEmissive: true,
  });
  topEdgeStrip.position.set(depth * 0.5 + 0.05, SHELF_H - 0.15, 0);
  g.add(topEdgeStrip);

  addContactShadow(g, mats, depth + 0.45, length + 0.35, 0.014);
  return g;
}

/**
 * Long wooden reading table (waist height 0.78m) with chairs, stacked small book blocks,
 * warm yellow banker desk lamps, and suspended warm yellow hanging pendant lamps overhead.
 */
function createReadingTableBay(mats: SceneMaterialLibrary, length = 5.4, seed = 1): THREE.Group {
  const g = new THREE.Group();
  const width = 1.65;

  // Tabletop & legs
  const top = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(width, 0.1, length, 0.025), mats.woodBrown));
  top.position.y = TABLE_H - 0.1;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  // Subtle warm gloss reflection band across the tabletop
  addGroundReflectionBand(g, 0, TABLE_H + 0.012, 0, width * 0.65, length * 0.78, mats.reflWarm);

  for (const [lx, lz] of [
    [-width * 0.42, -length * 0.43],
    [width * 0.42, -length * 0.43],
    [-width * 0.42, length * 0.43],
    [width * 0.42, length * 0.43],
  ]) {
    const leg = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.1, TABLE_H - 0.08, 0.1), mats.metalPole));
    leg.position.set(lx, (TABLE_H - 0.08) * 0.5, lz);
    leg.castShadow = true;
    g.add(leg);
  }

  // Wooden reading chairs tucked neatly along both sides (seat 0.44m, back 0.84m = waist height)
  for (const side of [-1, 1]) {
    for (const cz of [-1.65, 0, 1.65]) {
      const chair = new THREE.Group();
      const seat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.46), mats.benchWood));
      seat.position.y = 0.44;
      seat.castShadow = true;
      const back = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.44), mats.benchWood));
      back.position.set(side * 0.2, 0.66, 0);
      back.castShadow = true;
      for (const [clx, clz] of [
        [-0.18, -0.18],
        [0.18, -0.18],
        [-0.18, 0.18],
        [0.18, 0.18],
      ]) {
        const leg = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 0.05), mats.metalPole));
        leg.position.set(clx, 0.22, clz);
        chair.add(leg);
      }
      chair.add(seat, back);
      chair.position.set(side * (width * 0.5 + 0.34), 0, cz);
      chair.rotation.y = (((cz * 10 + seed) % 3) - 1) * 0.08;
      g.add(chair);
    }
  }

  // Two warm yellow reading desk lamps along centerline
  for (const dz of [-1.35, 1.35]) {
    const base = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.05, 6), mats.metalPole));
    base.position.set(0, TABLE_H + 0.025, dz);
    const stem = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.38, 5), mats.metalPole));
    stem.position.set(0, TABLE_H + 0.22, dz);
    const shade = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.36), mats.awningTeal));
    shade.position.set(0, TABLE_H + 0.42, dz);
    const glow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.28), mats.neonYellow), {
      isEmissive: true,
    });
    glow.position.set(0, TABLE_H + 0.37, dz);
    g.add(base, stem, shade, glow);
  }

  // Simplified small book stacks on the table
  const bookColors = [mats.brickRedDark, mats.ceramicCream, mats.containerTeal, mats.awningOchre];
  for (const [bx, bz, stackN] of [
    [-0.42, -1.9, 3],
    [0.44, -0.4, 2],
    [-0.38, 1.5, 2],
    [0.42, 2.0, 3],
  ]) {
    for (let k = 0; k < stackN; k++) {
      const bk = tagMesh(
        new THREE.Mesh(
          new THREE.BoxGeometry(0.26, 0.055, 0.34),
          bookColors[(k + seed + Math.round(Math.abs(bz))) % bookColors.length],
        ),
      );
      bk.position.set(bx, TABLE_H + 0.03 + k * 0.058, bz);
      bk.rotation.y = (k - 1) * 0.16;
      g.add(bk);
    }
  }

  // Warm yellow hanging pendant lamps suspended from high ceiling over the table
  for (const pz of [-1.45, 1.45]) {
    const cordLen = CEILING_Y - 2.95;
    const cord = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, cordLen, 5), mats.metalPole));
    cord.position.set(0, 2.95 + cordLen * 0.5, pz);
    const shade = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.24, 6), mats.metalPole));
    shade.position.set(0, 2.96, pz);
    const bulb = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mats.pavilionCoreGlow), {
      isEmissive: true,
    });
    bulb.position.set(0, 2.82, pz);
    g.add(cord, shade, bulb);
  }

  addContactShadow(g, mats, width + 1.2, length + 0.4, 0.014);
  return g;
}

/**
 * Slim dark metal library step stool (pivot y = 0).
 */
function createStepStool(mats: SceneMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const s1 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.28), mats.woodBrown));
  s1.position.set(0, 0.28, 0.16);
  const s2 = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.3), mats.woodBrown));
  s2.position.set(0, 0.56, -0.06);
  for (const sx of [-0.24, 0.24]) {
    const legF = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.04), mats.metalPole));
    legF.position.set(sx, 0.15, 0.24);
    const legB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.88, 0.04), mats.metalPole));
    legB.position.set(sx, 0.44, -0.18);
    g.add(legF, legB);
  }
  const handle = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.04, 0.04), mats.metalPole));
  handle.position.set(0, 0.88, -0.18);
  g.add(s1, s2, handle);
  addContactShadow(g, mats, 0.75, 0.72, 0.014);
  return g;
}

/**
 * Builds Scene 16: Neon Library Reading Room at Night (strictly indoor).
 */
export function buildLibraryWorld(
  mats: SceneMaterialLibrary,
  isSoftwareGl: boolean,
): WorldSceneBundle {
  const rootGroup = new THREE.Group();
  const skyGroup = new THREE.Group(); // Strictly indoor reading room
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
  // 1. INDOOR FLOOR, COFFERED CEILING, WALLS, HIGH CLERESTORY WINDOWS & FAR DOORWAY
  // =========================================================================
  const floorGeo = new THREE.PlaneGeometry(34, 66);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = tagMesh(new THREE.Mesh(floorGeo, mats.stoneEmbankmentDark));
  floor.position.set(0, 0, -14);
  floor.receiveShadow = true;
  groundGroup.add(floor);

  // Central polished matte reading aisle strip (leading line!)
  const aisleGeo = new THREE.PlaneGeometry(4.4, 62);
  aisleGeo.rotateX(-Math.PI / 2);
  const aisle = tagMesh(new THREE.Mesh(aisleGeo, mats.pavement));
  aisle.position.set(0, 0.012, -14);
  aisle.receiveShadow = true;
  groundGroup.add(aisle);

  // Simplified warm & neon reflections along the aisle floor
  addGroundReflectionBand(groundGroup, -0.4, 0.022, 3.2, 2.2, 6.0, mats.reflWarm);
  addGroundReflectionBand(groundGroup, 0.4, 0.022, -5.8, 2.2, 6.4, mats.reflCyan);
  addGroundReflectionBand(groundGroup, -0.3, 0.022, -14.8, 2.2, 6.2, mats.reflWarm);
  addGroundReflectionBand(groundGroup, 0.2, 0.022, -23.5, 2.0, 6.0, mats.reflMagenta);

  // Closed dark coffered ceiling & perimeter walls
  const ceiling = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(36, 0.5, 68), mats.wallForeground));
  ceiling.position.set(0, CEILING_Y + 0.25, -14);
  surroundGroup.add(ceiling);

  for (let bz = 14; bz >= -42; bz -= 6.5) {
    const beam = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(34, 0.42, 0.44), mats.rooftopWallDark));
    beam.position.set(0, CEILING_Y - 0.21, bz);
    surroundGroup.add(beam);
  }

  const leftWall = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.8, CEILING_Y, 68), mats.wallDarkC));
  leftWall.position.set(-15.6, CEILING_Y * 0.5, -14);
  const rightWall = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.8, CEILING_Y, 68), mats.wallDarkC));
  rightWall.position.set(15.6, CEILING_Y * 0.5, -14);
  const farWall = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(34, CEILING_Y, 0.8), mats.wallForeground));
  farWall.position.set(0, CEILING_Y * 0.5, -46);
  const backWall = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(34, CEILING_Y, 0.8), mats.wallForeground));
  backWall.position.set(0, CEILING_Y * 0.5, 18);
  surroundGroup.add(leftWall, rightWall, farWall, backWall);

  // High clerestory window blocks along left & right upper walls (muted deep-blue night glass)
  for (const side of [-1, 1]) {
    for (let wz = 6; wz >= -34; wz -= 6.5) {
      const frame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.25, 3.2), mats.metalPole));
      frame.position.set(side * 15.15, 5.45, wz);
      const pane = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.95, 2.85), mats.glassPaleBlue));
      pane.position.set(side * 15.12, 5.45, wz);
      surroundGroup.add(frame, pane);
    }
  }

  // Far end warm glowing doorway light block anchoring the aisle vanishing point
  const doorFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.4, 0.45), mats.woodBrown));
  doorFrame.position.set(0, 1.7, -45.4);
  const doorGlow = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.7, 3.05, 0.52), mats.windowWarm), {
    isEmissive: true,
  });
  doorGlow.position.set(0, 1.54, -45.35);
  surroundGroup.add(doorFrame, doorGlow);

  // =========================================================================
  // 2. TALL ~2-STORY BOOKSHELF ROWS (WITH CYAN & MAGENTA EDGE STRIPS) & READING TABLES
  // =========================================================================
  // Midground & distant tall bookshelf rows flanking the central reading room
  const shelfRowsZ = [6.5, -1.5, -9.5, -17.5, -25.5, -33.5];
  for (let i = 0; i < shelfRowsZ.length; i++) {
    const sz = shelfRowsZ[i];
    const targetGrp = i <= 3 ? focalGroup : surroundGroup;
    const neonL = i % 2 === 0 ? mats.neonCyan : mats.neonMagenta;
    const neonR = i % 2 === 0 ? mats.neonMagenta : mats.neonCyan;

    const shelfL = createTallBookshelf(mats, 5.8, neonL, i * 3 + 1);
    shelfL.position.set(-6.4, 0, sz);
    targetGrp.add(shelfL);

    const shelfR = createTallBookshelf(mats, 5.8, neonR, i * 3 + 2);
    shelfR.position.set(6.4, 0, sz);
    targetGrp.add(shelfR);

    // Outer deeper parallel stacks for authentic grand library depth
    const outerL = createTallBookshelf(mats, 5.4, neonR, i * 5 + 4);
    outerL.position.set(-11.4, 0, sz);
    surroundGroup.add(outerL);

    const outerR = createTallBookshelf(mats, 5.4, neonL, i * 5 + 7);
    outerR.position.set(11.4, 0, sz);
    surroundGroup.add(outerR);
  }

  // Long reading tables along the central reading bays (foreground & midground)
  for (const [tx, tz, seed] of [
    [-2.5, 7.6, 1],
    [2.5, 4.2, 2],
    [-2.5, -2.2, 3],
    [2.5, -5.6, 4],
    [-2.5, -12.6, 5],
    [2.5, -16.0, 6],
  ]) {
    const tableBay = createReadingTableBay(mats, 5.2, seed);
    tableBay.position.set(tx, 0, tz);
    focalGroup.add(tableBay);
  }

  // =========================================================================
  // 3. FOREGROUND SIDE FLOOR SHELF, STEP STOOLS & QUIET LATE-NIGHT READER
  // =========================================================================
  // Foreground low side floor shelf / book cart near right foreground
  const floorShelf = new THREE.Group();
  const fsBody = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.62, 1.15, 2.2, 0.04), mats.woodBrown));
  fsBody.castShadow = true;
  floorShelf.add(fsBody);
  for (let b = 0; b < 5; b++) {
    const bk = tagMesh(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.34, 0.32),
        b % 2 === 0 ? mats.brickRedDark : mats.containerTeal,
      ),
    );
    bk.position.set(0, 1.32, -0.78 + b * 0.38);
    floorShelf.add(bk);
  }
  const fsNeon = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 2.1), mats.neonCyan), {
    isEmissive: true,
  });
  fsNeon.position.set(0, 1.12, 0);
  floorShelf.add(fsNeon);
  addContactShadow(floorShelf, mats, 0.9, 2.4, 0.014);
  floorShelf.position.set(4.55, 0, 9.2);
  propsGroup.add(floorShelf);

  // Metal step stools placed beside midground tall bookshelves
  const stool1 = createStepStool(mats);
  stool1.position.set(-5.35, 0, 2.2);
  stool1.rotation.y = Math.PI * 0.45;
  const stool2 = createStepStool(mats);
  stool2.position.set(5.35, 0, -6.8);
  stool2.rotation.y = -Math.PI * 0.48;
  propsGroup.add(stool1, stool2);

  // Quiet late-night reader strolling calmly down the central aisle
  const reader = createScalePedestrian(mats, true);
  reader.position.set(0.15, 0.015, -4.5);
  propsGroup.add(reader);

  // Seated reader at the second reading table, hips on the chair seat
  const seatedReader = createScalePedestrian(mats, false);
  const seatX = 2.5 - (1.65 * 0.5 + 0.34);
  const seatZ = 4.2;
  seatedReader.position.set(seatX, 0.44 - 1.24 * 0.42, seatZ);
  seatedReader.rotation.y = Math.PI * 0.5; // face the table (+X)
  propsGroup.add(seatedReader);
  const seatedRig = seatedReader.userData.pedRig as PedestrianRig;
  seatedRig.legL.rotation.x = -1.25;
  seatedRig.legR.rotation.x = -1.25;

  // Open book resting on the tabletop in front of the seated reader
  const openBook = new THREE.Group();
  for (const side of [-1, 1]) {
    const page = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.24), mats.ceramicCream));
    page.position.set(side * 0.075, 0.02, 0);
    page.rotation.z = side * -0.18;
    openBook.add(page);
  }
  const spine = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.25), mats.brickRedDark));
  openBook.add(spine);
  openBook.position.set(seatX + 0.55, TABLE_H, seatZ);
  openBook.rotation.y = Math.PI * 0.5;
  propsGroup.add(openBook);

  // Browser reaching for a book at the left tall shelf
  const browser = createScalePedestrian(mats, true);
  browser.position.set(-5.55, 0.015, 1.6);
  browser.rotation.y = -Math.PI * 0.5; // face the shelf (-X)
  propsGroup.add(browser);
  const browserRig = browser.userData.pedRig as PedestrianRig;

  // Slowly rolling return cart gliding along the aisle edge
  const bookCart = new THREE.Group();
  bookCart.userData.isDynamic = true;
  const cartBody = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.5, 0.08, 0.92, 0.02), mats.metalPole));
  cartBody.position.y = 0.32;
  const cartTop = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.5, 0.08, 0.92, 0.02), mats.metalPole));
  cartTop.position.y = 0.72;
  bookCart.add(cartBody, cartTop);
  for (const [cx, cz] of [
    [-0.2, -0.4],
    [0.2, -0.4],
    [-0.2, 0.4],
    [0.2, 0.4],
  ]) {
    const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 0.04), mats.metalPole));
    post.position.set(cx, 0.36, cz);
    const wheel = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 6), mats.tireDark));
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(cx, 0.06, cz);
    bookCart.add(post, wheel);
  }
  const cartBooks = [mats.brickRedDark, mats.containerTeal, mats.awningOchre, mats.carBodyNavy];
  for (let k = 0; k < 4; k++) {
    const cb = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.16), cartBooks[k]));
    cb.position.set(0, 0.5, -0.3 + k * 0.2);
    cb.rotation.y = (k % 2) * 0.12;
    bookCart.add(cb);
  }
  const cartHandle = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.5), mats.metalPole));
  cartHandle.position.set(-0.27, 0.86, 0);
  bookCart.add(cartHandle);
  addContactShadow(bookCart, mats, 0.72, 1.1, 0.012);
  bookCart.position.set(1.15, 0.015, -8);
  propsGroup.add(bookCart);

  // =========================================================================
  // 4. LIGHTING RIG (60% Dark Base, 25% Warm Yellow Key, 15% Neon Accents)
  // =========================================================================
  const hemi = new THREE.HemisphereLight(0x5a6ba0, 0x191524, 0.34);
  const keyDir = new THREE.DirectionalLight(0xffd699, 0.28);
  keyDir.position.set(6, 12, 8);
  if (!isSoftwareGl) {
    keyDir.castShadow = true;
    keyDir.shadow.mapSize.set(2048, 2048);
    keyDir.shadow.radius = 4.5;
    keyDir.shadow.camera.near = 2;
    keyDir.shadow.camera.far = 48;
    const d = 20;
    keyDir.shadow.camera.left = -d;
    keyDir.shadow.camera.right = d;
    keyDir.shadow.camera.top = d;
    keyDir.shadow.camera.bottom = -d;
    keyDir.shadow.bias = -0.0005;
    keyDir.shadow.normalBias = 0.035;
  }
  lightsGroup.add(hemi, keyDir);

  // Warm yellow table & hanging lamp light pools along the reading aisle
  const warmPools: Array<{ light: THREE.PointLight; base: number; phase: number }> = [];
  for (const [px, py, pz, col, int, dist] of [
    [-2.0, 2.75, 6.8, 0xffc660, 16, 15],
    [2.0, 2.75, 3.8, 0xffc660, 16, 15],
    [-2.0, 2.75, -2.5, 0xffc660, 17, 16],
    [2.0, 2.75, -6.0, 0xffc660, 16, 15],
    [0, 2.8, -14.5, 0xffc660, 15, 16],
    [-5.4, 3.6, -2.0, 0x20dcff, 9, 13],
    [5.4, 3.6, -9.5, 0xff3aa8, 9, 13],
  ]) {
    const pt = new THREE.PointLight(col, int, dist, 1.75);
    pt.position.set(px, py, pz);
    lightsGroup.add(pt);
    if (col === 0xffc660) {
      warmPools.push({ light: pt, base: int, phase: warmPools.length * 1.3 });
    }
  }

  // =========================================================================
  // 5. SCALE GRID & WIREFRAMES
  // =========================================================================
  const grid = new THREE.GridHelper(32, 32, 0xffc85a, 0x293252);
  grid.position.set(0, 0.04, -8);
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.28;
  scaleGridGroup.add(grid);
  scaleGridGroup.visible = false;

  const dynamicWireframes: DynamicWireframeItem[] = [];
  buildLayerEdgeWireframes(focalGroup, wireframeGroup, dynamicWireframes, 'focal', mats.wireframeLine);
  buildLayerEdgeWireframes(groundGroup, wireframeGroup, dynamicWireframes, 'ground', mats.wireframeLine);
  buildLayerEdgeWireframes(propsGroup, wireframeGroup, dynamicWireframes, 'props', mats.wireframeLine);
  buildLayerEdgeWireframes(surroundGroup, wireframeGroup, dynamicWireframes, 'surround', mats.wireframeLine);
  wireframeGroup.visible = false;

  let walkPhase = 0;
  let lastZ = -4.5;
  let lastCartZ = -8;

  const update = (dt: number, elapsed: number) => {
    const nextZ = -6.0 + (Math.tanh(Math.sin(elapsed * 0.2) * 2.0) / Math.tanh(2.0)) * 7.5;
    const vz = (nextZ - lastZ) / Math.max(dt, 0.001);
    lastZ = nextZ;
    reader.position.z = nextZ;
    const spd = Math.abs(vz);
    const blend = THREE.MathUtils.clamp(spd / 0.5, 0, 1);
    if (blend > 0.08) {
      reader.rotation.y = THREE.MathUtils.lerp(reader.rotation.y, vz > 0 ? 0 : Math.PI, Math.min(1, dt * 5));
      walkPhase += spd * dt * 5.0;
    }
    animatePedestrianRig(reader, walkPhase, blend, elapsed, 1.1);

    // Seated reader: gentle breathing, arms resting toward the open book,
    // occasional slow page-turn tilt of the head.
    animatePedestrianRig(seatedReader, 0, 0, elapsed, 7.4);
    seatedRig.legL.rotation.x = -1.25;
    seatedRig.legR.rotation.x = -1.25;
    seatedRig.armL.rotation.x = -0.85 + Math.sin(elapsed * 0.55) * 0.03;
    seatedRig.armR.rotation.x = -0.8 + Math.cos(elapsed * 0.5) * 0.03;
    seatedRig.head.rotation.x = 0.22 + Math.sin(elapsed * 0.35) * 0.04;

    // Shelf browser: slowly reaching up for a book, then lowering the arm
    animatePedestrianRig(browser, 0, 0, elapsed, 8.9);
    const reach = 0.5 + 0.5 * Math.sin(elapsed * 0.45);
    browserRig.armR.rotation.x = -0.4 - reach * 1.7;
    browserRig.armL.rotation.x = -0.25;
    browserRig.head.rotation.x = -0.12 - reach * 0.18;

    // Return cart gliding slowly up & down the aisle edge
    const cartZ = -8 + (Math.tanh(Math.sin(elapsed * 0.09) * 2.0) / Math.tanh(2.0)) * 10.5;
    const cartV = (cartZ - lastCartZ) / Math.max(dt, 0.001);
    lastCartZ = cartZ;
    bookCart.position.z = cartZ;
    if (Math.abs(cartV) > 0.02) {
      bookCart.rotation.y = THREE.MathUtils.lerp(
        bookCart.rotation.y,
        cartV > 0 ? 0 : Math.PI,
        Math.min(1, dt * 3),
      );
    }

    // Pendant lamp pools breathing almost imperceptibly
    for (let i = 0; i < warmPools.length; i++) {
      const w = warmPools[i];
      w.light.intensity = w.base * (1 + Math.sin(elapsed * 0.8 + w.phase) * 0.045);
    }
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
    nightBgHex: 0x0a0c18,
    nightFogHex: 0x0e101f,
    nightFogDensity: 0.024,
    bloomStrength: 0.25,
    bloomThreshold: 0.89,
  };
}
