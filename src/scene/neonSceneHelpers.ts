import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import { addContactShadow, createChamferedBoxGeometry, tagMesh } from './geometryBuilders';
import {
  attachHighPolyBench,
  attachHighPolyLamppost,
  attachHighPolyNoticeBoard,
  attachHighPolyShrub,
  attachHighPolyTree,
} from './highPolyModels';

/**
 * Builds a clean deep blue-to-purple low-poly night sky dome with crisp geometric stars
 * and thin drifting cloud slabs (auto-animated by animateSkyClouds in sceneOptimizer).
 */
export function buildNeonNightSky(
  mats: SceneMaterialLibrary,
  options: {
    horizonHex?: number;
    midHex?: number;
    zenithHex?: number;
    starCount?: number;
    seed?: number;
  } = {},
): THREE.Group {
  const skyGroup = new THREE.Group();
  const {
    horizonHex = 0x2c1d56,
    midHex = 0x171844,
    zenithHex = 0x0a0b24,
    starCount = 95,
    seed = 42,
  } = options;

  const skyGeo = new THREE.SphereGeometry(185, 22, 14);
  const posAttr = skyGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cHorizon = new THREE.Color(horizonHex);
  const cMid = new THREE.Color(midHex);
  const cZenith = new THREE.Color(zenithHex);
  const tmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const ny = THREE.MathUtils.clamp((posAttr.getY(i) + 14) / 160, 0, 1);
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
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          side: THREE.BackSide,
          fog: false,
          depthWrite: false,
        }),
      ),
      { isSky: true },
    ),
  );

  // Crisp low-poly geometric star dots across the upper hemisphere
  let s = seed * 16807;
  const rand = () => {
    s = (s * 48271) % 2147483647;
    return (s & 0x7fffffff) / 2147483647;
  };
  const starGeo = new THREE.OctahedronGeometry(0.32, 0);
  const starInst = new THREE.InstancedMesh(starGeo, mats.moonGlow, starCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = 0.14 + rand() * 0.68; // Upper sky arc
    const r = 162;
    dummy.position.set(
      Math.cos(theta) * Math.sin(phi) * r,
      Math.cos(phi) * r + 10,
      Math.sin(theta) * Math.sin(phi) * r,
    );
    const sc = 0.55 + rand() * 0.95;
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    starInst.setMatrixAt(i, dummy.matrix);
  }
  starInst.instanceMatrix.needsUpdate = true;
  starInst.computeBoundingSphere();
  tagMesh(starInst, { isSky: true });
  skyGroup.add(starInst);

  // Thin flat-shaded cloud slabs (automatically drifted by animateSkyClouds)
  for (const [cx, cy, cz, cw, ch, cd] of [
    [-42, 38, -96, 30, 1.8, 7.5],
    [24, 43, -104, 34, 2.0, 8.2],
    [-8, 31, -88, 22, 1.4, 5.8],
    [54, 34, -92, 24, 1.6, 6.2],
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
 * Faceted dark-green low-poly tree clump (bottom-center pivot at y = 0).
 */
export function createFacetedTree(
  mats: SceneMaterialLibrary,
  scale = 1,
  variant = 0,
): THREE.Group {
  const g = new THREE.Group();
  const trunkH = 1.65 * scale;
  const trunk = tagMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.22 * scale, trunkH, 5), mats.woodBrown),
    { qualityTier: 'low' },
  );
  trunk.position.y = trunkH * 0.5;
  trunk.castShadow = true;
  g.add(trunk);

  const canopyMat = variant % 2 === 0 ? mats.shrubDark : mats.plantLeafGreen;
  const c1 = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(1.05 * scale, 0), canopyMat), {
    qualityTier: 'low',
  });
  c1.position.set(0, trunkH + 0.65 * scale, 0);
  c1.scale.set(1.05, 0.9, 1.0);
  c1.castShadow = true;
  c1.receiveShadow = true;

  const c2 = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.76 * scale, 0), mats.shrubTeal), {
    qualityTier: 'low',
  });
  c2.position.set(0.55 * scale, trunkH + 0.35 * scale, 0.32 * scale);
  c2.castShadow = true;

  const c3 = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.68 * scale, 0), canopyMat), {
    qualityTier: 'low',
  });
  c3.position.set(-0.5 * scale, trunkH + 0.48 * scale, -0.28 * scale);
  c3.castShadow = true;

  g.add(c1, c2, c3);

  // Version 2 Organic Multi-Branch Sculpted Tree
  attachHighPolyTree(g, mats, scale, variant);

  addContactShadow(g, mats, 2.2 * scale, 2.2 * scale, 0.015);
  return g;
}

/**
 * Dual-LOD geometric/organic shrub cluster (bottom-center pivot at y = 0).
 */
export function createFacetedShrub(mats: SceneMaterialLibrary, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const m1 = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.52 * scale, 0), mats.shrubDark), {
    qualityTier: 'low',
  });
  m1.position.set(0, 0.36 * scale, 0);
  m1.scale.set(1.2, 0.78, 1.05);
  m1.castShadow = true;
  const m2 = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.38 * scale, 0), mats.plantLeafGreen), {
    qualityTier: 'low',
  });
  m2.position.set(0.42 * scale, 0.28 * scale, 0.14 * scale);
  m2.castShadow = true;
  const m3 = tagMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.34 * scale, 0), mats.shrubTeal), {
    qualityTier: 'low',
  });
  m3.position.set(-0.38 * scale, 0.26 * scale, -0.1 * scale);
  m3.castShadow = true;
  g.add(m1, m2, m3);

  // Version 2 Sculpted Multi-Lobe Ornamental Shrub
  attachHighPolyShrub(g, mats, scale);

  addContactShadow(g, mats, 1.5 * scale, 1.2 * scale, 0.014);
  return g;
}

/**
 * Dual-LOD wooden park/plaza bench with dark metal legs (waist/seat proportion, pivot y = 0).
 */
export function createWoodBench(mats: SceneMaterialLibrary, length = 1.9): THREE.Group {
  const g = new THREE.Group();
  const seat = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(length, 0.1, 0.5, 0.025), mats.woodBrown), {
    qualityTier: 'low',
  });
  seat.position.set(0, 0.44, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;

  const back = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(length, 0.36, 0.08, 0.02), mats.woodBrown), {
    qualityTier: 'low',
  });
  back.position.set(0, 0.56, -0.22);
  back.rotation.x = -0.14;
  back.castShadow = true;

  for (const lx of [-length * 0.38, length * 0.38]) {
    const legF = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.08), mats.metalPole), {
      qualityTier: 'low',
    });
    legF.position.set(lx, 0.23, 0.18);
    const legB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.84, 0.08), mats.metalPole), {
      qualityTier: 'low',
    });
    legB.position.set(lx, 0.42, -0.2);
    g.add(legF, legB);
  }
  g.add(seat, back);

  // Version 2 Crafted Slatted Timber & Cast-Iron Scrollwork Park Bench
  attachHighPolyBench(g, mats, length);

  addContactShadow(g, mats, length + 0.3, 0.85, 0.014);
  return g;
}

/**
 * Dual-LOD street/park lamp post with warm yellow globe & optional magenta/cyan neon accent strip.
 */
export function createNeonLampPost(
  mats: SceneMaterialLibrary,
  height = 4.6,
  neonMat?: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();
  const base = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.36, 0.42, 0.36, 0.04), mats.metalPole), {
    qualityTier: 'low',
  });
  base.castShadow = true;

  const pole = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, height, 6), mats.metalPole), {
    qualityTier: 'low',
  });
  pole.position.y = height * 0.5;
  pole.castShadow = true;

  const arm = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.09), mats.metalPole), {
    qualityTier: 'low',
  });
  arm.position.set(0.42, height - 0.14, 0);

  const hood = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.56, 0.14, 0.34, 0.03), mats.metalPole), {
    qualityTier: 'low',
  });
  hood.position.set(0.76, height - 0.24, 0);

  const bulb = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.22), mats.neonYellow), {
    isEmissive: true,
    qualityTier: 'low',
  });
  bulb.position.set(0.76, height - 0.28, 0);

  g.add(base, pole, arm, hood, bulb);

  if (neonMat) {
    const strip = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.09, height * 0.48, 0.12), neonMat), {
      isEmissive: true,
      qualityTier: 'low',
    });
    strip.position.set(0, height * 0.52, 0.08);
    g.add(strip);
  }

  // Version 2 Fluted Arched Urban Streetlamp with glass neon tube
  attachHighPolyLamppost(g, mats, 'neonX', height, neonMat);

  addContactShadow(g, mats, 0.85, 0.85, 0.014);
  return g;
}

/**
 * Dual-LOD bulletin / notice board block with purely geometric colored pin blocks (strictly NO text).
 */
export function createNoticeBoardBlock(
  mats: SceneMaterialLibrary,
  neonAccent?: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();
  for (const px of [-0.82, 0.82]) {
    const post = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.05, 0.11), mats.metalPole), {
      qualityTier: 'low',
    });
    post.position.set(px, 1.02, 0);
    post.castShadow = true;
    g.add(post);
  }
  const roof = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(2.15, 0.16, 0.58, 0.04), mats.roofDark), {
    qualityTier: 'low',
  });
  roof.position.set(0, 1.98, 0);
  roof.castShadow = true;

  const frame = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.78, 1.08, 0.16, 0.03), mats.woodBrown), {
    qualityTier: 'low',
  });
  frame.position.set(0, 0.88, 0);
  frame.castShadow = true;

  const backing = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.88, 0.19), mats.slateBoard), {
    qualityTier: 'low',
  });
  backing.position.set(0, 1.42, 0);

  const noteSpecs: Array<[number, number, number, number, THREE.MeshStandardMaterial]> = [
    [-0.46, 1.54, 0.36, 0.28, mats.ceramicCream],
    [0.02, 1.58, 0.42, 0.22, mats.windowWarm],
    [0.48, 1.48, 0.32, 0.34, mats.ceramicCream],
    [-0.36, 1.2, 0.44, 0.22, mats.burlapTan],
    [0.16, 1.22, 0.34, 0.24, mats.windowCyan],
  ];
  for (const [nx, ny, nw, nh, mat] of noteSpecs) {
    const note = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(nw, nh, 0.22), mat), {
      isEmissive: mat === mats.windowWarm || mat === mats.windowCyan,
      qualityTier: 'low',
    });
    note.position.set(nx, ny, 0);
    g.add(note);
  }

  if (neonAccent) {
    const trim = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.06, 0.08), neonAccent), {
      isEmissive: true,
      qualityTier: 'low',
    });
    trim.position.set(0, 2.04, 0.28);
    g.add(trim);
  }

  g.add(roof, frame, backing);

  // Version 2 Gabled Campus/Park Bulletin Kiosk
  attachHighPolyNoticeBoard(g, mats, neonAccent);

  addContactShadow(g, mats, 2.3, 0.85, 0.014);
  return g;
}

/**
 * Adds a simplified glowing ground reflection patch (GPU ripple shader compatible).
 */
export function addGroundReflectionBand(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  l: number,
  mat: THREE.MeshBasicMaterial,
  rotY = 0,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, l, 4, 6);
  geo.rotateX(-Math.PI / 2);
  const mesh = tagMesh(new THREE.Mesh(geo, mat), { isReflection: true });
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  mesh.renderOrder = 2;
  parent.add(mesh);
  return mesh;
}
