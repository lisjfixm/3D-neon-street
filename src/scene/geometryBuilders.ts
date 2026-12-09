import * as THREE from 'three';
import { SceneMaterialLibrary } from './materials';
import {
  DynamicWireframeItem,
  NeonSignStyle,
  QualityTier,
  SceneLayerName,
  TaggedMeshData,
  VendingMachineVariant,
} from './types';
import { GROUND_STORY_HEIGHT, STORY_HEIGHT, PEDESTRIAN_HEIGHT, CAR_LENGTH } from './streetCurve';
import {
  attachHighPolyBicycle,
  attachHighPolyCar,
  attachHighPolyLamppost,
  attachHighPolyNeonSign,
  attachHighPolyPedestrian,
  attachHighPolyVendingMachine,
} from './highPolyModels';

/** 線框覆蓋層：接觸陰影平面的渲染順序。 */
const CONTACT_SHADOW_RENDER_ORDER = 2;
/** 線框覆蓋層：半透疊加層（光晕、燈錐等）的渲染順序。 */
const OVERLAY_RENDER_ORDER = 3;

/** 線框邊緣偵測角度門檻（度）：一般低模用較小角度，高模用較大角度以抑制碎邊。 */
const EDGE_ANGLE_THRESHOLD_LOW = 20;
const EDGE_ANGLE_THRESHOLD_HIGH = 24;

/** 線性同餘亂數：模數、乘數與取樣偏移（與既有種子隨機行為一致）。 */
const RNG_MODULUS = 2147483647;
const RNG_MULTIPLIER = 16807;
const RNG_SAMPLE_OFFSET = 1;

/**
 * 為網格寫入 `userData.breakdown` 標記中繼資料，供 LOD 切換、線框與材質覆寫使用。
 * 高模網格（qualityTier === 'high'）預設隱藏，待 V2 高模啟用時才顯示。
 */
export function tagMesh(
  mesh: THREE.Mesh,
  options: {
    isEmissive?: boolean;
    isReflection?: boolean;
    isSky?: boolean;
    isOverlay?: boolean;
    qualityTier?: QualityTier;
  } = {},
): THREE.Mesh {
  const qualityTier = options.qualityTier ?? 'both';
  mesh.userData.breakdown = {
    originalMaterial: mesh.material,
    isEmissive: options.isEmissive ?? false,
    isReflection: options.isReflection ?? false,
    isSky: options.isSky ?? false,
    isOverlay: options.isOverlay ?? false,
    qualityTier,
  } satisfies TaggedMeshData;
  if (qualityTier === 'high') {
    mesh.visible = false;
  }
  return mesh;
}

/**
 * Creates a clean low-poly chamfered architectural block (1 bevel segment for sharp facets)
 * Pivoted at bottom-center (y = 0..height, centered in X and Z).
 */
export function createChamferedBoxGeometry(
  width: number,
  height: number,
  depth: number,
  bevel = 0.14,
): THREE.BufferGeometry {
  const b = Math.min(bevel, width * 0.2, depth * 0.2, height * 0.2);
  const hw = width * 0.5 - b;
  const hd = depth * 0.5 - b;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hd);
  shape.lineTo(hw, -hd);
  shape.lineTo(hw, hd);
  shape.lineTo(-hw, hd);
  shape.closePath();

  const extrudeDepth = Math.max(0.05, height - b * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 1,
  });

  // Rotate so extrusion runs upward along +Y, and bottom sits cleanly at y = 0
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, b, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a crisp triangular prism gable roof, pivoted at bottom-center (y = 0).
 */
export function createGableRoofGeometry(
  width: number,
  ridgeHeight: number,
  depth: number,
  overhang = 0.25,
): THREE.BufferGeometry {
  const w = width + overhang * 2;
  const d = depth + overhang * 2;
  const shape = new THREE.Shape();
  shape.moveTo(-w * 0.5, 0);
  shape.lineTo(w * 0.5, 0);
  shape.lineTo(0, ridgeHeight);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -d * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Adds a soft radial contact shadow plane at y = 0.015 beneath a prop.
 */
export function addContactShadow(
  parent: THREE.Group,
  mats: SceneMaterialLibrary,
  width: number,
  depth: number,
  y = 0.015,
): void {
  const geo = new THREE.PlaneGeometry(width, depth);
  geo.rotateX(-Math.PI / 2);
  const shadow = tagMesh(new THREE.Mesh(geo, mats.contactShadow), { isOverlay: true });
  shadow.position.y = y;
  shadow.renderOrder = CONTACT_SHADOW_RENDER_ORDER;
  parent.add(shadow);
}

/**
 * Builds abstract geometric glowing neon signs on slim dark metal brackets.
 * Strictly NO legible text — pure geometric light-blocks for modeling reference.
 */
export function createAbstractNeonSign(
  style: NeonSignStyle,
  primaryMat: THREE.MeshStandardMaterial,
  edgeMat: THREE.MeshStandardMaterial,
  mats: SceneMaterialLibrary,
  scale = 1,
): THREE.Group {
  const group = new THREE.Group();

  // Slim dark metal mounting brackets (2 horizontal arms extending from local Z=0 to Z=+1.1)
  const bracketGeo = new THREE.BoxGeometry(0.08, 0.08, 0.9);
  const topBracket = tagMesh(new THREE.Mesh(bracketGeo, mats.metalPole), { qualityTier: 'low' });
  topBracket.position.set(0, 0.55, 0.45);
  const botBracket = tagMesh(new THREE.Mesh(bracketGeo, mats.metalPole), { qualityTier: 'low' });
  botBracket.position.set(0, -0.55, 0.45);
  group.add(topBracket, botBracket);

  if (style === 'verticalBars') {
    const housing = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(0.24, 2.3, 0.85, 0.05), mats.metalPole),
      { qualityTier: 'low' },
    );
    housing.position.set(0, -1.15, 0.85);
    group.add(housing);

    // 3 abstract glowing horizontal capsules on both faces
    for (let i = 0; i < 3; i++) {
      const barH = i === 1 ? 0.42 : 0.34;
      const barW = i === 1 ? 0.52 : 0.62;
      const bar = tagMesh(
        new THREE.Mesh(new THREE.BoxGeometry(0.29, barH, barW), primaryMat),
        { isEmissive: true, qualityTier: 'low' },
      );
      bar.position.set(0, 0.65 - i * 0.65, 0.85);
      group.add(bar);
    }

    // Crisp glowing edge frame strips
    const topEdge = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.9), edgeMat), {
      isEmissive: true,
      qualityTier: 'low',
    });
    topEdge.position.set(0, 1.16, 0.85);
    const botEdge = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.9), edgeMat), {
      isEmissive: true,
      qualityTier: 'low',
    });
    botEdge.position.set(0, -1.16, 0.85);
    group.add(topEdge, botEdge);
  } else if (style === 'diamondBadge') {
    const housing = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.1, 1.1), mats.metalPole), {
      qualityTier: 'low',
    });
    housing.rotation.x = Math.PI / 4;
    housing.position.set(0, 0, 0.95);
    group.add(housing);

    const outerDiamond = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.86, 0.86), edgeMat), {
      isEmissive: true,
      qualityTier: 'low',
    });
    outerDiamond.rotation.x = Math.PI / 4;
    outerDiamond.position.set(0, 0, 0.95);
    group.add(outerDiamond);

    const innerDiamond = tagMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.46, 0.46), primaryMat),
      { isEmissive: true, qualityTier: 'low' },
    );
    innerDiamond.rotation.x = Math.PI / 4;
    innerDiamond.position.set(0, 0, 0.95);
    group.add(innerDiamond);
  } else if (style === 'ringBlock') {
    const cylHousing = tagMesh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.22, 8), mats.metalPole),
      { qualityTier: 'low' },
    );
    cylHousing.rotation.z = Math.PI / 2;
    cylHousing.position.set(0, 0, 0.95);
    group.add(cylHousing);

    const ringGlow = tagMesh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.26, 8), primaryMat),
      { isEmissive: true, qualityTier: 'low' },
    );
    ringGlow.rotation.z = Math.PI / 2;
    ringGlow.position.set(0, 0, 0.95);
    group.add(ringGlow);

    const centerBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.8), edgeMat), {
      isEmissive: true,
      qualityTier: 'low',
    });
    centerBar.position.set(0, 0, 0.95);
    group.add(centerBar);
  } else {
    // steppedFrame
    const body = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 1.05), mats.metalPole), {
      qualityTier: 'low',
    });
    body.position.set(0, 0, 0.92);
    group.add(body);

    const blockA = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.56, 0.84), primaryMat), {
      isEmissive: true,
      qualityTier: 'low',
    });
    blockA.position.set(0, 0.34, 0.92);
    const blockB = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.34, 0.56), edgeMat), {
      isEmissive: true,
      qualityTier: 'low',
    });
    blockB.position.set(0, -0.34, 0.92);
    group.add(blockA, blockB);
  }

  // Version 2 sculpted 3D glass-tube neon sign replacement
  attachHighPolyNeonSign(group, style, primaryMat, edgeMat, mats);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Center-Right Two-Story Landmark Shop (Focal Point)
 * Local +Z faces directly toward the main street.
 * Composite 20+ faceted geometric parts:
 * - Chamfered two-story body + cornice + roof parapet + rooftop AC/vent units
 * - Prominent Magenta Neon Sign Frame with Electric Cyan Edge Lines (abstract geometry, zero text)
 * - Glowing Snack Kiosk at the entrance with striped low-poly awning, warm glowing counter, & blocky stools
 * - Projecting double-sided magenta/cyan blade sign
 */
export function createLandmarkShop(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const w = 7.8;
  const d = 6.4;
  const h1 = GROUND_STORY_HEIGHT; // 3.8m
  const h2 = STORY_HEIGHT; // 3.6m
  const totalH = h1 + h2; // 7.4m (2 stories)

  // 1. Primary 2-story chamfered structural massing
  const mainBody = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(w, totalH, d, 0.18), mats.wallLandmark),
  );
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  group.add(mainBody);

  // 2. Stepped mid-floor fascia band (separates 1F shop & 2F sign wall)
  const midBand = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(w + 0.34, 0.38, d + 0.3, 0.08), mats.wallDarkC),
  );
  midBand.position.y = h1 - 0.14;
  midBand.castShadow = true;
  midBand.receiveShadow = true;
  group.add(midBand);

  // 3. Roof parapet walls + stepped crown
  const parapetBack = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.65, 0.36), mats.roofDark));
  parapetBack.position.set(0, totalH + 0.3, -d * 0.5 + 0.18);
  const parapetLeft = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.65, d + 0.18), mats.roofDark));
  parapetLeft.position.set(-w * 0.5 + 0.18, totalH + 0.3, 0);
  const parapetRight = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.65, d + 0.18), mats.roofDark));
  parapetRight.position.set(w * 0.5 - 0.18, totalH + 0.3, 0);
  const parapetFront = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.85, 0.36), mats.wallDarkA));
  parapetFront.position.set(0, totalH + 0.4, d * 0.5 - 0.14);
  group.add(parapetBack, parapetLeft, parapetRight, parapetFront);

  // Rooftop mechanical / AC block + vent chimney
  const roofUnit = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(2.1, 1.05, 1.7, 0.1), mats.wallDarkC),
  );
  roofUnit.position.set(1.8, totalH, -1.1);
  roofUnit.castShadow = true;
  const acBox = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(1.1, 0.72, 0.75, 0.08), mats.metalPole));
  acBox.position.set(-1.9, totalH, -1.2);
  group.add(roofUnit, acBox);

  // 4. Electric Cyan Edge Lines along architectural roofline & vertical corners
  const cyanRoofLine = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.12, 0.14), mats.neonCyan),
    { isEmissive: true },
  );
  cyanRoofLine.position.set(0, totalH + 0.86, d * 0.5 + 0.06);
  group.add(cyanRoofLine);

  const cyanCornerL = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.12, totalH + 0.6, 0.12), mats.neonCyan),
    { isEmissive: true },
  );
  cyanCornerL.position.set(-w * 0.5 - 0.02, (totalH + 0.6) * 0.5, d * 0.5 + 0.02);
  const cyanCornerR = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.12, totalH + 0.6, 0.12), mats.neonCyan),
    { isEmissive: true },
  );
  cyanCornerR.position.set(w * 0.5 + 0.02, (totalH + 0.6) * 0.5, d * 0.5 + 0.02);
  group.add(cyanCornerL, cyanCornerR);

  // 5. HERO MAGENTA NEON SIGN FRAME with Electric Cyan Edge Lines (2nd Floor Facade)
  const signGroup = new THREE.Group();
  signGroup.position.set(0, h1 + h2 * 0.54, d * 0.5 + 0.22);

  // Dark backing panel
  const signBack = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.35, 0.22), mats.wallForeground));
  signGroup.add(signBack);

  // Outer Electric Cyan Edge Lines framing the magenta sign
  const cyanFrameTop = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(6.62, 0.11, 0.28), mats.neonCyan), {
    isEmissive: true,
  });
  cyanFrameTop.position.set(0, 1.22, 0.05);
  const cyanFrameBot = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(6.62, 0.11, 0.28), mats.neonCyan), {
    isEmissive: true,
  });
  cyanFrameBot.position.set(0, -1.22, 0.05);
  const cyanFrameLeft = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.54, 0.28), mats.neonCyan), {
    isEmissive: true,
  });
  cyanFrameLeft.position.set(-3.26, 0, 0.05);
  const cyanFrameRight = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.54, 0.28), mats.neonCyan), {
    isEmissive: true,
  });
  cyanFrameRight.position.set(3.26, 0, 0.05);
  signGroup.add(cyanFrameTop, cyanFrameBot, cyanFrameLeft, cyanFrameRight);

  // Thick high-contrast Magenta Neon Inner Frame
  const magTop = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.22, 0.26), mats.neonMagenta), {
    isEmissive: true,
  });
  magTop.position.set(0, 0.94, 0.11);
  const magBot = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.22, 0.26), mats.neonMagenta), {
    isEmissive: true,
  });
  magBot.position.set(0, -0.94, 0.11);
  const magLeft = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.08, 0.26), mats.neonMagenta), {
    isEmissive: true,
  });
  magLeft.position.set(-2.94, 0, 0.11);
  const magRight = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.08, 0.26), mats.neonMagenta), {
    isEmissive: true,
  });
  magRight.position.set(2.94, 0, 0.11);
  signGroup.add(magTop, magBot, magLeft, magRight);

  // Abstract Geometric Emblem inside the Magenta Sign (zero text!)
  // Center diamond + flanking stepped glowing bars
  const emblemDiamond = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.86, 0.24), mats.neonMagenta), {
    isEmissive: true,
  });
  emblemDiamond.rotation.z = Math.PI / 4;
  emblemDiamond.position.set(0, 0, 0.14);
  const emblemCore = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.28), mats.neonCyan), {
    isEmissive: true,
  });
  emblemCore.rotation.z = Math.PI / 4;
  emblemCore.position.set(0, 0, 0.16);
  signGroup.add(emblemDiamond, emblemCore);

  const barOffsets = [
    { x: -1.7, y: 0.24, w: 1.5, h: 0.22 },
    { x: -1.5, y: -0.22, w: 1.1, h: 0.22 },
    { x: 1.7, y: 0.24, w: 1.5, h: 0.22 },
    { x: 1.5, y: -0.22, w: 1.1, h: 0.22 },
  ];
  for (const b of barOffsets) {
    const bar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, 0.22), mats.neonMagenta), {
      isEmissive: true,
    });
    bar.position.set(b.x, b.y, 0.14);
    signGroup.add(bar);
  }

  // Soft Magenta Key Halo behind/around the landmark sign
  const haloPlane = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(11.5, 6.2), mats.haloMagenta), {
    isOverlay: true,
  });
  haloPlane.position.set(0, 0, 0.34);
  haloPlane.renderOrder = OVERLAY_RENDER_ORDER;
  signGroup.add(haloPlane);

  // Small hanging flags & string ornaments suspended underneath the hero shop sign
  const flagMats = [mats.awningMagenta, mats.awningTeal, mats.awningOchre, mats.awningViolet];
  for (let i = 0; i < 9; i++) {
    const fx = -2.8 + i * 0.7;
    const cord = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 4), mats.metalPole));
    cord.position.set(fx, -1.36, 0.14);
    const flag = tagMesh(
      new THREE.Mesh(
        i % 2 === 0 ? new THREE.ConeGeometry(0.16, 0.36, 3) : new THREE.BoxGeometry(0.2, 0.34, 0.04),
        flagMats[i % flagMats.length],
      ),
    );
    flag.position.set(fx, -1.62, 0.14);
    if (i % 2 === 0) flag.rotation.x = Math.PI;
    signGroup.add(cord, flag);
  }
  // Small glowing bead ornaments hanging in pairs at sign ends
  for (const ox of [-3.1, 3.1]) {
    for (let k = 0; k < 3; k++) {
      const bead = tagMesh(
        new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), k % 2 === 0 ? mats.neonYellow : mats.neonCyan),
        { isEmissive: true },
      );
      bead.position.set(ox, -1.42 - k * 0.24, 0.14);
      signGroup.add(bead);
    }
  }

  group.add(signGroup);

  // 6. Projecting Vertical Pylon Sign on left corner (faces the approaching foreground view!)
  const bladeSign = createAbstractNeonSign('verticalBars', mats.neonMagenta, mats.neonCyan, mats, 1.18);
  bladeSign.position.set(-w * 0.5 - 0.04, h1 + 1.9, d * 0.5 - 0.55);
  bladeSign.rotation.y = -Math.PI / 2;
  group.add(bladeSign);

  // 7. GLOWING SNACK KIOSK AT ENTRANCE (1st floor, front-left to center)
  const kioskGroup = new THREE.Group();
  kioskGroup.position.set(-1.15, 0, d * 0.5);

  // Dark counter surround
  const kioskBase = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(4.1, 1.08, 0.72, 0.06), mats.wallDarkC),
  );
  kioskBase.position.set(0, 0, 0.28);
  kioskBase.castShadow = true;
  kioskGroup.add(kioskBase);

  // Bright warm glowing snack kiosk interior window
  const kioskWindow = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(3.65, 1.72, 0.22), mats.kioskGlow),
    { isEmissive: true },
  );
  kioskWindow.position.set(0, 1.92, -0.02);
  kioskGroup.add(kioskWindow);

  // Dark silhouette mullions & shelf inside the glowing kiosk for readable depth
  const kioskShelf = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.09, 0.26), mats.wallForeground));
  kioskShelf.position.set(0, 1.85, 0.04);
  const kioskMullionL = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.72, 0.26), mats.wallForeground));
  kioskMullionL.position.set(-1.15, 1.92, 0.04);
  const kioskMullionR = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.72, 0.26), mats.wallForeground));
  kioskMullionR.position.set(1.15, 1.92, 0.04);
  kioskGroup.add(kioskShelf, kioskMullionL, kioskMullionR);

  // Projecting serving counter ledge
  const counterLedge = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(4.25, 0.16, 0.92, 0.04), mats.awningOchre),
  );
  counterLedge.position.set(0, 1.04, 0.42);
  kioskGroup.add(counterLedge);

  // Low-poly two-tone striped kiosk awning + slim metal support struts
  const stripeCount = 7;
  const stripeW = 4.35 / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    const slatMat = i % 2 === 0 ? mats.awningMagenta : mats.awningOchre;
    const slat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(stripeW - 0.02, 0.14, 1.48), slatMat));
    slat.position.set(-4.35 * 0.5 + stripeW * (i + 0.5), 3.02, 0.64);
    slat.rotation.x = 0.28;
    slat.castShadow = true;
    kioskGroup.add(slat);
  }

  // Cyan under-awning neon accent strip
  const kioskCyanStrip = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.07, 0.09), mats.neonCyan),
    { isEmissive: true },
  );
  kioskCyanStrip.position.set(0, 2.74, 1.32);
  kioskGroup.add(kioskCyanStrip);

  // Slim metal awning struts
  for (const sx of [-1.95, 1.95]) {
    const strut = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.75, 6), mats.metalPole));
    strut.position.set(sx, 1.9, 1.24);
    kioskGroup.add(strut);
  }

  // Rows of small faceted bowls & colored bottle color blocks along and hanging under the stall!
  const bottleColors = [mats.neonCyan, mats.awningOchre, mats.neonMagenta, mats.containerTeal, mats.neonYellow];
  // 1) Row of small stacked bowls along the serving counter ledge
  for (let b = 0; b < 6; b++) {
    const bx = -1.65 + b * 0.62;
    const bowl = tagMesh(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.065, 0.09, 6),
        b % 2 === 0 ? mats.ceramicCream : mats.awningTeal,
      ),
    );
    bowl.position.set(bx, 1.16, 0.56);
    kioskGroup.add(bowl);
    if (b % 3 === 0) {
      const bowlTop = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.065, 0.08, 6), mats.ceramicCream));
      bowlTop.position.set(bx, 1.24, 0.56);
      kioskGroup.add(bowlTop);
    }
  }
  // 2) Hanging rail beneath the awning holding rows of small colored bottle & bowl color blocks
  const hangBar = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 3.85, 5), mats.metalPole));
  hangBar.rotation.z = Math.PI / 2;
  hangBar.position.set(0, 2.52, 1.06);
  kioskGroup.add(hangBar);
  for (let i = 0; i < 10; i++) {
    const hx = -1.72 + i * 0.38;
    const hook = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 4), mats.metalPole));
    hook.position.set(hx, 2.45, 1.06);
    const mat = bottleColors[i % bottleColors.length];
    const isBottle = i % 2 === 0;
    const item = tagMesh(
      new THREE.Mesh(
        isBottle
          ? new THREE.CylinderGeometry(0.038, 0.048, 0.22, 6)
          : new THREE.CylinderGeometry(0.085, 0.055, 0.11, 6),
        mat,
      ),
      { isEmissive: mat === mats.neonCyan || mat === mats.neonMagenta || mat === mats.neonYellow },
    );
    item.position.set(hx, isBottle ? 2.28 : 2.34, 1.06);
    kioskGroup.add(hook, item);
  }

  // Warm glowing bulb string draped along the front underside of the kiosk awning corners
  const kioskBulbCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-2.12, 2.66, 1.32),
    new THREE.Vector3(0, 2.32, 1.38),
    new THREE.Vector3(2.12, 2.66, 1.32),
  );
  kioskGroup.add(tagMesh(new THREE.Mesh(new THREE.TubeGeometry(kioskBulbCurve, 10, 0.016, 4, false), mats.metalPole)));
  const kBulbGeo = new THREE.OctahedronGeometry(0.075, 0);
  for (let i = 1; i <= 7; i++) {
    const pt = kioskBulbCurve.getPoint(i / 8);
    const bulb = tagMesh(new THREE.Mesh(kBulbGeo, mats.neonYellow), { isEmissive: true });
    bulb.position.set(pt.x, pt.y - 0.06, pt.z);
    kioskGroup.add(bulb);
  }

  // 2 blocky low-poly barstools in front of the snack kiosk (scale cues!)
  for (const stoolX of [-1.0, 0.6]) {
    const seat = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.1, 6), mats.awningMagenta));
    seat.position.set(stoolX, 0.72, 1.18);
    const leg = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 0.72, 6), mats.metalPole));
    leg.position.set(stoolX, 0.36, 1.18);
    kioskGroup.add(seat, leg);
  }

  // Warm soft glow halo over snack kiosk
  const warmHalo = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.6), mats.haloWarm), {
    isOverlay: true,
  });
  warmHalo.position.set(0, 1.85, 0.62);
  warmHalo.renderOrder = OVERLAY_RENDER_ORDER;
  kioskGroup.add(warmHalo);

  group.add(kioskGroup);

  // 8. Shop Entrance Doorway on the front-right side of 1st floor
  const doorFrame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.55, 0.24), mats.metalPole));
  doorFrame.position.set(2.35, 1.28, d * 0.5 + 0.02);
  const doorGlass = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.26, 0.18), mats.windowCyan), {
    isEmissive: true,
  });
  doorGlass.position.set(2.35, 1.24, d * 0.5 + 0.08);
  const doorAwning = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.18, 0.9), mats.awningTeal));
  doorAwning.position.set(2.35, 2.86, d * 0.5 + 0.42);
  doorAwning.rotation.x = 0.22;
  group.add(doorFrame, doorGlass, doorAwning);

  // Side facade small square windows (even spacing, sparse glow)
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const isLit = row === 1 && col === 0;
      const win = tagMesh(
        new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.85, 0.85),
          isLit ? mats.windowWarm : mats.windowDark,
        ),
        { isEmissive: isLit },
      );
      win.position.set(-w * 0.5 - 0.02, 2.1 + row * 3.1, -1.2 + col * 2.2);
      group.add(win);
    }
  }

  return group;
}

/** 建築塊體規格：尺度、樓層、屋頂類型、材質鍵、可選霓虹招牌與隨機種子。 */
export interface BuildingSpec {
  width: number;
  depth: number;
  stories: number; // 3 to 5 stories (or taller for distant towers)
  roofType: 'flat' | 'gable' | 'stepped';
  wallMatKey: 'wallDarkA' | 'wallDarkB' | 'wallDarkC' | 'wallForeground' | 'wallDistant';
  awningMatKey?: 'awningMagenta' | 'awningTeal' | 'awningOchre' | 'awningViolet';
  neonSign?: {
    style: NeonSignStyle;
    primary: 'neonCyan' | 'neonPurple' | 'neonOrange' | 'neonMagenta';
    edge: 'neonCyan' | 'neonMagenta' | 'neonYellow' | 'neonPurple';
    side: 'left' | 'right';
    floor: number;
  };
  seed: number;
  isDistant?: boolean;
  hasAntenna?: boolean;
  shopfrontGlow?: 'warm' | 'cyan' | 'none';
}

/** 以整數種子產生可重現的線性同餘亂數產生器，回傳 [0, 1) 區間值。 */
function seededRand(seed: number): () => number {
  let s = seed % RNG_MODULUS;
  if (s <= 0) s += RNG_MODULUS - RNG_SAMPLE_OFFSET;
  return () => {
    s = (s * RNG_MULTIPLIER) % RNG_MODULUS;
    return (s - RNG_SAMPLE_OFFSET) / (RNG_MODULUS - RNG_SAMPLE_OFFSET);
  };
}

/**
 * Mixed-height 3–5 story residential & shop blocks and distant silhouette towers.
 * Local +Z faces the main street.
 */
export function createBuildingBlock(
  spec: BuildingSpec,
  mats: SceneMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  const rand = seededRand(spec.seed);
  const wallMat = mats[spec.wallMatKey];
  const totalH = GROUND_STORY_HEIGHT + Math.max(0, spec.stories - 1) * STORY_HEIGHT;

  // 1. Primary chamfered block massing
  const body = tagMesh(
    new THREE.Mesh(
      createChamferedBoxGeometry(spec.width, totalH, spec.depth, spec.isDistant ? 0.1 : 0.16),
      wallMat,
    ),
  );
  if (!spec.isDistant) {
    body.castShadow = true;
    body.receiveShadow = true;
  }
  group.add(body);

  // 2. Roof structure (flat parapet, gable roof, or stepped setback)
  if (spec.roofType === 'gable') {
    const ridgeH = Math.min(2.6, spec.width * 0.28);
    const roof = tagMesh(
      new THREE.Mesh(createGableRoofGeometry(spec.width, ridgeH, spec.depth, 0.26), mats.roofDark),
    );
    roof.position.y = totalH - 0.04;
    if (!spec.isDistant) roof.castShadow = true;
    group.add(roof);
  } else if (spec.roofType === 'stepped') {
    const upperW = spec.width * 0.68;
    const upperD = spec.depth * 0.68;
    const upperH = STORY_HEIGHT * 0.72;
    const setback = tagMesh(
      new THREE.Mesh(createChamferedBoxGeometry(upperW, upperH, upperD, 0.12), mats.roofDark),
    );
    setback.position.set((rand() - 0.5) * 0.8, totalH, -0.3);
    group.add(setback);
  } else {
    // Flat roof with clean cornice rim + rooftop bulkhead / water tank
    const cornice = tagMesh(
      new THREE.Mesh(
        new THREE.BoxGeometry(spec.width + 0.28, 0.34, spec.depth + 0.28),
        mats.roofDark,
      ),
    );
    cornice.position.y = totalH + 0.12;
    group.add(cornice);

    if (!spec.isDistant) {
      const bulkhead = tagMesh(
        new THREE.Mesh(
          createChamferedBoxGeometry(spec.width * 0.34, 1.35, spec.depth * 0.32, 0.08),
          mats.wallDarkC,
        ),
      );
      bulkhead.position.set((rand() - 0.5) * spec.width * 0.3, totalH + 0.2, -spec.depth * 0.15);
      group.add(bulkhead);
    }
  }

  // Optional slim rooftop antenna (for skyline & tall towers)
  if (spec.hasAntenna) {
    const mastH = spec.isDistant ? 4.5 + rand() * 5.0 : 2.8 + rand() * 1.8;
    const mast = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, mastH, 5), mats.metalPole));
    mast.position.set(spec.width * 0.22, totalH + mastH * 0.5, -spec.depth * 0.12);
    group.add(mast);

    const crossBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.06), mats.metalPole));
    crossBar.position.set(spec.width * 0.22, totalH + mastH * 0.72, -spec.depth * 0.12);
    group.add(crossBar);

    if (spec.isDistant && rand() > 0.35) {
      const beacon = tagMesh(
        new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), mats.neonMagenta),
        { isEmissive: true },
      );
      beacon.position.set(spec.width * 0.22, totalH + mastH + 0.12, -spec.depth * 0.12);
      group.add(beacon);
    }
  }

  // 3. Ground floor shopfront & awning block (non-distant buildings)
  if (!spec.isDistant) {
    const shopW = spec.width * 0.76;
    const recess = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(shopW, 2.75, 0.2), mats.wallForeground));
    recess.position.set(0, 1.38, spec.depth * 0.5 + 0.02);
    group.add(recess);

    if (spec.shopfrontGlow && spec.shopfrontGlow !== 'none') {
      const glowMat = spec.shopfrontGlow === 'warm' ? mats.windowWarm : mats.windowCyan;
      const shopGlass = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(shopW * 0.72, 1.85, 0.14), glowMat), {
        isEmissive: true,
      });
      shopGlass.position.set(-shopW * 0.08, 1.35, spec.depth * 0.5 + 0.09);
      group.add(shopGlass);
    } else {
      const darkGlass = tagMesh(
        new THREE.Mesh(new THREE.BoxGeometry(shopW * 0.74, 1.9, 0.14), mats.windowDark),
      );
      darkGlass.position.set(0, 1.35, spec.depth * 0.5 + 0.08);
      group.add(darkGlass);
    }

    if (spec.awningMatKey) {
      const awning = tagMesh(
        new THREE.Mesh(
          new THREE.BoxGeometry(shopW + 0.35, 0.22, 1.15),
          mats[spec.awningMatKey],
        ),
      );
      awning.position.set(0, 2.95, spec.depth * 0.5 + 0.52);
      awning.rotation.x = 0.24;
      awning.castShadow = true;
      group.add(awning);
    }
  }

  // 4. Evenly spaced small square windows (sparse glowing warm yellow or cool cyan)
  const winSize = 0.78;
  const cols = Math.max(2, Math.floor((spec.width - 1.4) / 1.85));
  const spacingX = (spec.width - 1.6) / Math.max(1, cols - 1);
  const startStory = spec.isDistant ? 2 : 1;

  for (let floor = startStory; floor < spec.stories; floor++) {
    const fy = GROUND_STORY_HEIGHT + (floor - 1) * STORY_HEIGHT + STORY_HEIGHT * 0.52;

    // Optional clean horizontal balcony ledge on select floors
    if (!spec.isDistant && floor === 2 && spec.stories >= 4) {
      const ledge = tagMesh(
        new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.84, 0.18, 0.55), mats.wallDarkC),
      );
      ledge.position.set(0, fy - 0.72, spec.depth * 0.5 + 0.25);
      group.add(ledge);
    }

    for (let c = 0; c < cols; c++) {
      const wx = cols === 1 ? 0 : -((spec.width - 1.6) * 0.5) + c * spacingX;
      const roll = rand();
      const litChance = spec.isDistant ? 0.14 : 0.24;
      let winMat: THREE.MeshStandardMaterial = mats.windowDark;
      let isEmissive = false;

      if (roll < litChance) {
        isEmissive = true;
        winMat = rand() < 0.62 ? mats.windowWarm : mats.windowCyan;
      }

      const win = tagMesh(
        new THREE.Mesh(new THREE.BoxGeometry(winSize, winSize, 0.14), winMat),
        { isEmissive },
      );
      win.position.set(wx, fy, spec.depth * 0.5 + 0.03);
      group.add(win);
    }

    // Also add sparse side windows on non-distant blocks so 3/4 angles stay rich
    if (!spec.isDistant && floor < spec.stories) {
      const sideCols = Math.max(1, Math.floor((spec.depth - 1.8) / 2.2));
      for (const sideSign of [-1, 1]) {
        for (let sc = 0; sc < sideCols; sc++) {
          const wz =
            sideCols === 1
              ? 0
              : -((spec.depth - 2.0) * 0.5) + (sc / Math.max(1, sideCols - 1)) * (spec.depth - 2.0);
          const isLit = rand() < 0.16;
          const sMat = isLit ? (rand() < 0.6 ? mats.windowWarm : mats.windowCyan) : mats.windowDark;
          const swin = tagMesh(
            new THREE.Mesh(new THREE.BoxGeometry(0.14, winSize, winSize), sMat),
            { isEmissive: isLit },
          );
          swin.position.set(sideSign * (spec.width * 0.5 + 0.02), fy, wz);
          group.add(swin);
        }
      }
    }
  }

  // 5. Optional projecting abstract neon sign on brackets
  if (spec.neonSign) {
    const signObj = createAbstractNeonSign(
      spec.neonSign.style,
      mats[spec.neonSign.primary],
      mats[spec.neonSign.edge],
      mats,
      0.95,
    );
    const sx = spec.neonSign.side === 'left' ? -spec.width * 0.5 + 0.25 : spec.width * 0.5 - 0.25;
    const sy = GROUND_STORY_HEIGHT + (spec.neonSign.floor - 1) * STORY_HEIGHT + 1.2;
    signObj.position.set(sx, sy, spec.depth * 0.5);
    group.add(signObj);
  }

  return group;
}

/**
 * Slim low-poly street lamppost (6 composite parts, pivoted at bottom-center y = 0).
 * Local +Z points toward the road.
 */
export function createLamppost(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();

  // Version 1 Low-Poly Street Lamppost
  // 1. Octagonal plinth base
  const base = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.58, 6), mats.metalPole), {
    qualityTier: 'low',
  });
  base.position.y = 0.29;
  group.add(base);

  // 2. Slim tapered vertical pole
  const pole = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.9, 6), mats.metalPole), {
    qualityTier: 'low',
  });
  pole.position.y = 2.95;
  pole.castShadow = true;
  group.add(pole);

  // 3. Angled cantilevered arm extending toward street (+Z)
  const arm = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.35), mats.metalPole), {
    qualityTier: 'low',
  });
  arm.position.set(0, 5.42, 0.62);
  arm.rotation.x = -0.14;
  group.add(arm);

  // 4. Diagonal brace strut
  const brace = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.72), mats.metalPole), {
    qualityTier: 'low',
  });
  brace.position.set(0, 5.14, 0.28);
  brace.rotation.x = -0.68;
  group.add(brace);

  // 5. Chamfered lamp hood
  const hood = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.46, 0.16, 0.62, 0.04), mats.metalPole), {
    qualityTier: 'low',
  });
  hood.position.set(0, 5.42, 1.22);
  group.add(hood);

  // 6. Warm-yellow glowing lens block
  const bulb = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.48), mats.neonYellow), {
    isEmissive: true,
    qualityTier: 'low',
  });
  bulb.position.set(0, 5.38, 1.22);
  group.add(bulb);

  // Version 2 Sculpted Fluted Gooseneck Streetlamp
  attachHighPolyLamppost(group, mats, 'streetZ', 5.4);

  addContactShadow(group, mats, 0.9, 0.9, 0.014);
  return group;
}

/**
 * Glowing Vending Machine (6 composite parts, pivoted at bottom-center y = 0).
 * Local +Z faces the street.
 */
export function createVendingMachine(
  mats: SceneMaterialLibrary,
  variant: VendingMachineVariant,
): THREE.Group {
  const group = new THREE.Group();
  const glowMat =
    variant === 'cyan'
      ? mats.neonCyan
      : variant === 'orange'
        ? mats.neonOrange
        : mats.neonMagenta;
  const accentMat = variant === 'cyan' ? mats.neonYellow : mats.neonCyan;

  // Version 1 Low-Poly Vending Machine
  const cabinet = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(1.18, 2.08, 0.82, 0.06), mats.wallDarkB),
    { qualityTier: 'low' },
  );
  cabinet.castShadow = true;
  group.add(cabinet);

  const display = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.98, 0.08), glowMat), {
    isEmissive: true,
    qualityTier: 'low',
  });
  display.position.set(0, 1.38, 0.39);
  group.add(display);

  for (let i = 0; i < 3; i++) {
    const shelf = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.06, 0.1), mats.metalPole), {
      qualityTier: 'low',
    });
    shelf.position.set(0, 1.08 + i * 0.3, 0.41);
    group.add(shelf);
  }

  const slot = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.34, 0.12), mats.wallForeground), {
    qualityTier: 'low',
  });
  slot.position.set(0, 0.46, 0.37);
  group.add(slot);

  const pad = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), accentMat), {
    isEmissive: true,
    qualityTier: 'low',
  });
  pad.position.set(0.32, 0.8, 0.41);
  group.add(pad);

  // Version 2 Detailed Vending Kiosk with stocked drink vitrine
  attachHighPolyVendingMachine(group, mats, variant);

  addContactShadow(group, mats, 1.65, 1.35, 0.014);
  return group;
}

/**
 * Stacked low-poly crate silhouettes (4–5 chamfered blocks, grounded at y = 0).
 */
export function createCrateCluster(mats: SceneMaterialLibrary, variant = 0): THREE.Group {
  const group = new THREE.Group();

  const c1 = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.76, 0.64, 0.72, 0.05), mats.crateDark));
  c1.position.set(-0.32, 0, 0.08);
  c1.castShadow = true;

  const c2 = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.68, 0.56, 0.66, 0.05), mats.crateMid));
  c2.position.set(0.42, 0, -0.04);
  c2.rotation.y = 0.18;
  c2.castShadow = true;

  const c3 = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.6, 0.52, 0.58, 0.05), mats.crateMid));
  c3.position.set(-0.24, 0.64, 0.04);
  c3.rotation.y = -0.14;
  c3.castShadow = true;

  group.add(c1, c2, c3);

  if (variant % 2 === 0) {
    const c4 = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.5, 0.42, 0.5, 0.04), mats.awningOchre));
    c4.position.set(0.38, 0.56, -0.06);
    c4.rotation.y = 0.35;
    group.add(c4);
  }

  addContactShadow(group, mats, 1.9, 1.3, 0.012);
  return group;
}

/** 車輛動畫骨架：四個輪子樞紐、車身群組與輪徑。 */
export interface CarRig {
  wheels: THREE.Object3D[];
  bodyGroup: THREE.Group;
  wheelRadius: number;
}

/**
 * Dual-LOD Composite Car (~4.3m long = 1 shop front wide)
 * Version 1: 10-part low-poly faceted sedan. Version 2: sculpted aerodynamic fastback coupe with 5-spoke alloy wheels.
 * Local +Z points forward (direction of travel). Grounded at y = 0.
 */
export function createLowPolyCar(
  mats: SceneMaterialLibrary,
  bodyKey: 'carBodyNavy' | 'carBodySlate' | 'carBodyPlum' | 'carBodyYellow',
  isDynamic = true,
): THREE.Group {
  const group = new THREE.Group();
  group.userData.isDynamic = isDynamic;
  const len = CAR_LENGTH; // 4.3m
  const wid = 1.84;
  const wheelRadius = 0.34;

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // Version 1 Low-Poly Car Body
  const hull = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(wid, 0.64, len, 0.12), mats[bodyKey]),
    { qualityTier: 'low' },
  );
  hull.position.y = 0.34;
  hull.castShadow = true;
  hull.receiveShadow = true;
  bodyGroup.add(hull);

  const cabin = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(wid * 0.84, 0.56, len * 0.52, 0.12), mats[bodyKey]),
    { qualityTier: 'low' },
  );
  cabin.position.set(0, 0.92, -0.18);
  cabin.castShadow = true;
  bodyGroup.add(cabin);

  const glass = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(wid * 0.87, 0.38, len * 0.46, 0.06), mats.carGlass),
    { qualityTier: 'low' },
  );
  glass.position.set(0, 0.99, -0.18);
  bodyGroup.add(glass);

  const fBumper = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(wid + 0.06, 0.22, 0.24), mats.metalPole), {
    qualityTier: 'low',
  });
  fBumper.position.set(0, 0.36, len * 0.5 - 0.04);
  const rBumper = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(wid + 0.06, 0.22, 0.24), mats.metalPole), {
    qualityTier: 'low',
  });
  rBumper.position.set(0, 0.36, -len * 0.5 + 0.04);
  bodyGroup.add(fBumper, rBumper);

  // Four shared spinning wheel pivots (hold V1 octagonal tire + V2 sculpted alloy wheel)
  const wheelGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.24, 8);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelPositions: [number, number][] = [
    [-wid * 0.5 + 0.06, len * 0.31],
    [wid * 0.5 - 0.06, len * 0.31],
    [-wid * 0.5 + 0.06, -len * 0.31],
    [wid * 0.5 - 0.06, -len * 0.31],
  ];
  const wheels: THREE.Object3D[] = [];
  for (const [wx, wz] of wheelPositions) {
    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(wx, wheelRadius, wz);
    const lowWheel = tagMesh(new THREE.Mesh(wheelGeo, mats.tireDark), { qualityTier: 'low' });
    wheelPivot.add(lowWheel);
    group.add(wheelPivot);
    wheels.push(wheelPivot);
  }

  for (const hx of [-0.6, 0.6]) {
    const head = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), mats.headlightWarm), {
      isEmissive: true,
      qualityTier: 'low',
    });
    head.position.set(hx, 0.66, len * 0.5 + 0.02);
    bodyGroup.add(head);
  }
  const tailBar = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(wid * 0.82, 0.13, 0.08), mats.taillightRed), {
    isEmissive: true,
    qualityTier: 'low',
  });
  tailBar.position.set(0, 0.68, -len * 0.5 - 0.02);
  bodyGroup.add(tailBar);

  // Version 2 Sculpted Aerodynamic Fastback Coupe
  attachHighPolyCar(bodyGroup, wheels, mats, bodyKey, len, wid, wheelRadius);

  addContactShadow(group, mats, wid * 1.32, len * 1.15, 0.02);

  group.userData.carRig = {
    wheels,
    bodyGroup,
    wheelRadius,
  } satisfies CarRig;

  return group;
}

/**
 * Animates a dual-LOD car rig: spins wheels around local X and adds subtle road suspension bounce.
 */
export function animateCarRig(car: THREE.Group, wheelSpin: number, elapsed: number, phase = 0): void {
  const rig = car.userData.carRig as CarRig | undefined;
  if (!rig) return;
  for (const w of rig.wheels) {
    w.rotation.x = wheelSpin;
  }
  rig.bodyGroup.position.y = Math.sin(elapsed * 11.5 + phase) * 0.016;
  rig.bodyGroup.rotation.z = Math.sin(elapsed * 5.2 + phase) * 0.008;
}

/** 行人動畫骨架：雙腿、雙臂、上半身、頭部樞紐與上半身基準高度。 */
export interface PedestrianRig {
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  upperBody: THREE.Group;
  head: THREE.Object3D;
  baseUpperY: number;
}

/**
 * Dual-LOD Pedestrian Figure (~1.24m = ~1/3 of one story tall).
 * Version 1: simplified blocky low-poly figure. Version 2: sculpted rounded stylized urban figure with backpack & hair.
 * Both share identical articulated hip/shoulder/head pivots for seamless walking & idle animation.
 */
export function createScalePedestrian(
  mats: SceneMaterialLibrary,
  darkVariant = false,
): THREE.Group {
  const group = new THREE.Group();
  group.userData.isDynamic = true;
  const h = PEDESTRIAN_HEIGHT; // 1.24m
  const bodyMat = darkVariant ? mats.pedestrianDark : mats.pedestrianMid;

  // 1-2. Paired legs with shared hip pivots at y = legH
  const legH = h * 0.42;
  const legGeo = new THREE.BoxGeometry(0.12, legH, 0.13);

  const legL = new THREE.Group();
  legL.position.set(-0.085, legH, 0);
  const legLMesh = tagMesh(new THREE.Mesh(legGeo, mats.pedestrianDark), { qualityTier: 'low' });
  legLMesh.position.set(0, -legH * 0.5, 0);
  legL.add(legLMesh);

  const legR = new THREE.Group();
  legR.position.set(0.085, legH, 0);
  const legRMesh = tagMesh(new THREE.Mesh(legGeo, mats.pedestrianDark), { qualityTier: 'low' });
  legRMesh.position.set(0, -legH * 0.5, 0);
  legR.add(legRMesh);
  group.add(legL, legR);

  // Upper body pivot (allows subtle stride bounce & breathing sway)
  const torsoH = h * 0.36;
  const baseUpperY = legH - 0.02;
  const upperBody = new THREE.Group();
  upperBody.position.set(0, baseUpperY, 0);
  group.add(upperBody);

  // 3. Version 1 tapered torso wedge
  const torso = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.36, torsoH, 0.2, 0.04), bodyMat), {
    qualityTier: 'low',
  });
  torso.castShadow = true;
  upperBody.add(torso);

  // 4. Shared arm shoulder pivots near top of torso
  const armH = torsoH * 0.84;
  const armGeo = new THREE.BoxGeometry(0.09, armH, 0.1);
  const shoulderY = torsoH * 0.88;

  const armL = new THREE.Group();
  armL.position.set(-0.22, shoulderY, 0);
  const armLMesh = tagMesh(new THREE.Mesh(armGeo, bodyMat), { qualityTier: 'low' });
  armLMesh.position.set(0, -armH * 0.44, 0);
  armL.add(armLMesh);

  const armR = new THREE.Group();
  armR.position.set(0.22, shoulderY, 0);
  const armRMesh = tagMesh(new THREE.Mesh(armGeo, bodyMat), { qualityTier: 'low' });
  armRMesh.position.set(0, -armH * 0.44, 0);
  armR.add(armRMesh);
  upperBody.add(armL, armR);

  // 5. Shared head pivot holding Version 1 blocky head + Version 2 sculpted rounded head & hair
  const headPivot = new THREE.Group();
  headPivot.position.set(0, torsoH + 0.03, 0);
  const headSize = h * 0.19;
  const lowHead = tagMesh(
    new THREE.Mesh(createChamferedBoxGeometry(headSize, headSize, headSize, 0.04), bodyMat),
    { qualityTier: 'low' },
  );
  lowHead.castShadow = true;
  headPivot.add(lowHead);
  upperBody.add(headPivot);

  const rig: PedestrianRig = {
    legL,
    legR,
    armL,
    armR,
    upperBody,
    head: headPivot,
    baseUpperY,
  };

  // Version 2 Sculpted Stylized Urban Pedestrian
  attachHighPolyPedestrian(rig, mats, darkVariant, h);

  addContactShadow(group, mats, 0.72, 0.72, 0.012);
  group.userData.pedRig = rig;
  return group;
}

/**
 * Animates an articulated low-poly pedestrian rig.
 * walkBlend in [0, 1]: 1 = brisk walk cycle, 0 = relaxed standing idle with subtle look-around.
 */
export function animatePedestrianRig(
  ped: THREE.Group,
  walkPhase: number,
  walkBlend: number,
  elapsed: number,
  seed = 0,
  options?: { holdRightCup?: boolean },
): void {
  const rig = ped.userData.pedRig as PedestrianRig | undefined;
  if (!rig) return;

  const swing = Math.sin(walkPhase) * 0.56 * walkBlend;
  rig.legL.rotation.x = swing;
  rig.legR.rotation.x = -swing;

  rig.armL.rotation.x = -swing * 0.75 + Math.sin(elapsed * 1.4 + seed) * 0.04 * (1 - walkBlend);
  if (options?.holdRightCup) {
    // Keep right forearm raised slightly while holding a warm cup, lifting subtly on idle pauses
    const sipLift = Math.max(0, Math.sin(elapsed * 0.85 + seed)) * 0.22 * (1 - walkBlend);
    rig.armR.rotation.x = -0.58 - sipLift + swing * 0.22;
  } else {
    rig.armR.rotation.x = swing * 0.75 - Math.sin(elapsed * 1.3 + seed) * 0.04 * (1 - walkBlend);
  }

  // Natural double-frequency vertical stride bob while walking + soft breathing while standing
  const strideBob = Math.abs(Math.sin(walkPhase)) * 0.048 * walkBlend;
  const idleBreath = Math.sin(elapsed * 2.1 + seed) * 0.012 * (1 - walkBlend);
  rig.upperBody.position.y = rig.baseUpperY + strideBob + idleBreath;
  rig.upperBody.rotation.z = Math.sin(walkPhase) * 0.035 * walkBlend;
  rig.upperBody.rotation.x = 0.045 * walkBlend;

  // Gentle head look-around when idle or glancing while walking
  rig.head.rotation.y = Math.sin(elapsed * 0.75 + seed * 1.7) * (0.28 * (1 - walkBlend) + 0.08 * walkBlend);
}

/**
 * Builds crisp hard-edge wireframe overlays for a layer group.
 * Static meshes bake into wireframeGroup; meshes inside any ancestor tagged `userData.isDynamic`
 * get local-space LineSegments attached directly so wireframes move cleanly with animated cars & people.
 */
export function buildLayerEdgeWireframes(
  source: THREE.Group,
  wireframeGroup: THREE.Group,
  dynamicWireframes: DynamicWireframeItem[],
  layerName: SceneLayerName,
  lineMat: THREE.LineBasicMaterial,
): void {
  const layerWire = new THREE.Group();
  layerWire.name = layerName;
  source.updateWorldMatrix(true, true);

  const isInsideDynamic = (obj: THREE.Object3D): boolean => {
    let curr: THREE.Object3D | null = obj;
    while (curr && curr !== source) {
      if (curr.userData?.isDynamic) return true;
      curr = curr.parent;
    }
    return false;
  };

  source.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const meta = obj.userData.breakdown as TaggedMeshData | undefined;
    if (meta?.isSky || meta?.isReflection || meta?.isOverlay) return;

    const inDyn = isInsideDynamic(obj);
    // Defer static Version 2 high-poly wireframes lazily to ensureHighDetailWireframes
    if (!inDyn && meta?.qualityTier === 'high') return;

    const edgesGeo = new THREE.EdgesGeometry(
      obj.geometry,
      meta?.qualityTier === 'high' ? EDGE_ANGLE_THRESHOLD_HIGH : EDGE_ANGLE_THRESHOLD_LOW,
    );
    const lineSeg = new THREE.LineSegments(edgesGeo, lineMat);

    if (inDyn) {
      lineSeg.visible = false;
      obj.add(lineSeg);
      dynamicWireframes.push({ line: lineSeg, layer: layerName, qualityTier: meta?.qualityTier });
    } else {
      lineSeg.applyMatrix4(obj.matrixWorld);
      lineSeg.userData.qualityTier = meta?.qualityTier ?? 'both';
      layerWire.add(lineSeg);
    }
  });

  wireframeGroup.add(layerWire);
}

/**
 * Dual-LOD bicycle (grounded at y = 0, oriented along local X).
 * Version 1: blocky 10-part bicycle. Version 2: smooth tubular steel city bike with alloy rims & headlamp.
 */
export function createBlockyBicycle(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const wheelR = 0.32;
  const wheelGeo = new THREE.TorusGeometry(wheelR, 0.04, 5, 10);

  const wFront = tagMesh(new THREE.Mesh(wheelGeo, mats.tireDark), { qualityTier: 'low' });
  wFront.position.set(0.52, wheelR, 0);
  const wRear = tagMesh(new THREE.Mesh(wheelGeo, mats.tireDark), { qualityTier: 'low' });
  wRear.position.set(-0.52, wheelR, 0);
  group.add(wFront, wRear);

  const downTube = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.055, 0.055), mats.awningTeal), {
    qualityTier: 'low',
  });
  downTube.position.set(0.05, 0.56, 0);
  downTube.rotation.z = 0.58;
  const topTube = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.05), mats.awningTeal), {
    qualityTier: 'low',
  });
  topTube.position.set(0.02, 0.74, 0);
  const seatTube = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.58, 0.055), mats.awningTeal), {
    qualityTier: 'low',
  });
  seatTube.position.set(-0.22, 0.58, 0);
  seatTube.rotation.z = 0.22;
  const fork = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.62, 0.06), mats.metalPole), {
    qualityTier: 'low',
  });
  fork.position.set(0.42, 0.58, 0);
  fork.rotation.z = 0.28;
  const rearStay = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.04, 0.08), mats.awningTeal), {
    qualityTier: 'low',
  });
  rearStay.position.set(-0.36, 0.48, 0);
  rearStay.rotation.z = -0.68;

  const seat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.14), mats.metalPole), {
    qualityTier: 'low',
  });
  seat.position.set(-0.28, 0.88, 0);
  const handle = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.52), mats.metalPole), {
    qualityTier: 'low',
  });
  handle.position.set(0.34, 0.9, 0);

  group.add(downTube, topTube, seatTube, fork, rearStay, seat, handle);

  // Version 2 Tubular City Bicycle
  attachHighPolyBicycle(group, mats);

  addContactShadow(group, mats, 1.5, 0.55, 0.012);
  return group;
}

/**
 * Low-poly stacked wooden pallet (grounded at y = 0).
 */
export function createWoodenPallet(
  mats: SceneMaterialLibrary,
  layers = 1,
): THREE.Group {
  const group = new THREE.Group();
  for (let l = 0; l < layers; l++) {
    const baseY = l * 0.16;
    for (const rz of [-0.46, 0, 0.46]) {
      const runner = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.09, 0.12), mats.woodBrown));
      runner.position.set(0, baseY + 0.045, rz);
      runner.castShadow = true;
      group.add(runner);
    }
    for (let i = 0; i < 5; i++) {
      const sx = -0.48 + i * 0.24;
      const slat = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 1.12), mats.benchWood));
      slat.position.set(sx, baseY + 0.115, 0);
      slat.castShadow = true;
      group.add(slat);
    }
  }
  addContactShadow(group, mats, 1.4, 1.3, 0.012);
  return group;
}

/**
 * Dual-LOD Curved-arm quay / street lamppost (local +Z extends lamp arm).
 */
export function createCurvedArmLamppost(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();

  const plinth = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.62, 8), mats.metalPole), {
    qualityTier: 'low',
  });
  plinth.position.y = 0.31;
  const shaft = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.1, 4.35, 6), mats.metalPole), {
    qualityTier: 'low',
  });
  shaft.position.y = 2.75;
  shaft.castShadow = true;
  group.add(plinth, shaft);

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 4.88, 0),
    new THREE.Vector3(0, 5.45, 0.35),
    new THREE.Vector3(0, 5.62, 0.98),
    new THREE.Vector3(0, 5.36, 1.48),
  ]);
  const arm = tagMesh(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.048, 5, false), mats.metalPole), {
    qualityTier: 'low',
  });
  arm.castShadow = true;
  group.add(arm);

  const hood = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.22, 8), mats.metalPole), {
    qualityTier: 'low',
  });
  hood.position.set(0, 5.28, 1.48);
  const bulb = tagMesh(new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), mats.neonYellow), {
    isEmissive: true,
    qualityTier: 'low',
  });
  bulb.position.set(0, 5.14, 1.48);
  group.add(hood, bulb);

  // Version 2 Fluted Quay Gooseneck Streetlamp
  attachHighPolyLamppost(group, mats, 'curvedZ', 5.45);

  addContactShadow(group, mats, 0.95, 0.95, 0.014);
  return group;
}

/**
 * Adds a high round low-poly moon, thin flat-shaded cloud blocks, and optional small triangular bird silhouettes to a skyGroup.
 */
export function addSkyMoonCloudsBirds(
  skyGroup: THREE.Group,
  mats: SceneMaterialLibrary,
  options: {
    moonPos: [number, number, number];
    moonRadius?: number;
    includeBirds?: boolean;
    birdCenter?: [number, number, number];
  },
): void {
  // Simple round low-poly moon
  const moonR = options.moonRadius ?? 4.6;
  const moon = tagMesh(new THREE.Mesh(new THREE.IcosahedronGeometry(moonR, 1), mats.moonGlow), {
    isSky: true,
  });
  moon.position.set(...options.moonPos);
  skyGroup.add(moon);

  // Subtle moon halo disc behind moon
  const moonHalo = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(moonR * 5.2, moonR * 5.2), mats.haloWarm), {
    isSky: true,
    isOverlay: true,
  });
  moonHalo.position.set(...options.moonPos);
  moonHalo.lookAt(0, 5, 0);
  skyGroup.add(moonHalo);

  // Thin flat-shaded geometric cloud blocks drifting in the upper night sky
  const cloudSpecs: Array<{ pos: [number, number, number]; scale: [number, number, number]; rotY: number }> = [
    { pos: [-44, 42, -108], scale: [24, 2.2, 6], rotY: 0.18 },
    { pos: [-26, 48, -118], scale: [18, 1.8, 5], rotY: 0.1 },
    { pos: [16, 44, -114], scale: [28, 2.4, 6.5], rotY: -0.14 },
    { pos: [48, 36, -102], scale: [20, 1.9, 5.2], rotY: -0.25 },
    { pos: [-8, 34, -122], scale: [16, 1.6, 4.5], rotY: 0.04 },
  ];
  for (const cs of cloudSpecs) {
    const cloud = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mats.cloudBlock), {
      isSky: true,
    });
    cloud.position.set(...cs.pos);
    cloud.scale.set(...cs.scale);
    cloud.rotation.y = cs.rotY;
    skyGroup.add(cloud);
  }

  // Optional small triangular bird silhouettes gliding high in the night sky
  if (options.includeBirds) {
    const [bx, by, bz] = options.birdCenter ?? [-10, 22, -55];
    const birdMat = mats.wallForeground;
    const offsets: Array<[number, number, number, number]> = [
      [0, 0, 0, 1.0],
      [2.8, 1.2, -3.2, 0.85],
      [-3.4, 0.9, -2.0, 0.9],
      [5.4, -0.6, -5.5, 0.72],
      [-1.5, 2.1, -6.4, 0.78],
    ];
    for (const [ox, oy, oz, sc] of offsets) {
      const bird = new THREE.Group();
      const wingL = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 3), birdMat), { isSky: true });
      wingL.rotation.z = Math.PI * 0.42;
      wingL.position.set(-0.35, 0.08, 0);
      const wingR = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 3), birdMat), { isSky: true });
      wingR.rotation.z = -Math.PI * 0.42;
      wingR.position.set(0.35, 0.08, 0);
      bird.add(wingL, wingR);
      bird.position.set(bx + ox, by + oy, bz + oz);
      bird.scale.setScalar(sc);
      bird.rotation.y = 0.35;
      skyGroup.add(bird);
    }
  }
}

