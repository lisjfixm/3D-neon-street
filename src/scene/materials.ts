import * as THREE from 'three';
import { RenderQuality } from './types';
import {
  applyAaaArchitectureShader,
  applyAaaFoliageShader,
  applyAaaWetGroundShader,
  applyInteriorMappingWindowShader,
  createV2GroundMistMaterial,
  createV2SteamPlumeMaterial,
} from './aaaShaders';
import { computeNeonFlickerFactor } from './neonFlicker';
import { HorrorMaterialSuite, createHorrorMaterialSuite } from './horrorPalette';

export interface SceneMaterialLibrary {
  // Base 60%: dark deep blue-purple matte & damp pavement
  pavement: THREE.MeshStandardMaterial;
  curb: THREE.MeshStandardMaterial;
  sidewalk: THREE.MeshStandardMaterial;
  sidewalkDark: THREE.MeshStandardMaterial;
  crosswalk: THREE.MeshStandardMaterial;
  manhole: THREE.MeshStandardMaterial;
  wallDarkA: THREE.MeshStandardMaterial;
  wallDarkB: THREE.MeshStandardMaterial;
  wallDarkC: THREE.MeshStandardMaterial;
  wallLandmark: THREE.MeshStandardMaterial;
  wallForeground: THREE.MeshStandardMaterial;
  wallDistant: THREE.MeshStandardMaterial;
  roofDark: THREE.MeshStandardMaterial;
  windowDark: THREE.MeshStandardMaterial;
  metalPole: THREE.MeshStandardMaterial;
  crateDark: THREE.MeshStandardMaterial;
  crateMid: THREE.MeshStandardMaterial;

  // Awning / accent matte color blocks
  awningMagenta: THREE.MeshStandardMaterial;
  awningTeal: THREE.MeshStandardMaterial;
  awningOchre: THREE.MeshStandardMaterial;
  awningViolet: THREE.MeshStandardMaterial;

  // 30% Neon (magenta, electric cyan, vivid purple)
  neonMagenta: THREE.MeshStandardMaterial;
  neonCyan: THREE.MeshStandardMaterial;
  neonPurple: THREE.MeshStandardMaterial;

  // 10% Warm accents (orange, mustard-yellow)
  neonOrange: THREE.MeshStandardMaterial;
  neonYellow: THREE.MeshStandardMaterial;
  windowWarm: THREE.MeshStandardMaterial;
  windowCyan: THREE.MeshStandardMaterial;
  kioskGlow: THREE.MeshStandardMaterial;
  headlightWarm: THREE.MeshStandardMaterial;
  taillightRed: THREE.MeshStandardMaterial;

  // Vehicles & scale silhouettes
  carBodyNavy: THREE.MeshStandardMaterial;
  carBodySlate: THREE.MeshStandardMaterial;
  carBodyPlum: THREE.MeshStandardMaterial;
  carBodyYellow: THREE.MeshStandardMaterial;
  carGlass: THREE.MeshStandardMaterial;
  tireDark: THREE.MeshStandardMaterial;
  pedestrianDark: THREE.MeshStandardMaterial;
  pedestrianMid: THREE.MeshStandardMaterial;

  // Rooftop cement, brick, metal, solar, foliage & puddles
  rooftopCement: THREE.MeshStandardMaterial;
  rooftopCementAlt: THREE.MeshStandardMaterial;
  rooftopCrack: THREE.MeshStandardMaterial;
  rooftopBrick: THREE.MeshStandardMaterial;
  rooftopWallDark: THREE.MeshStandardMaterial;
  waterTowerBody: THREE.MeshStandardMaterial;
  ductMetal: THREE.MeshStandardMaterial;
  solarPanelGlass: THREE.MeshStandardMaterial;
  shrubDark: THREE.MeshStandardMaterial;
  shrubTeal: THREE.MeshStandardMaterial;
  plantLeafGreen: THREE.MeshStandardMaterial;
  benchWood: THREE.MeshStandardMaterial;
  woodBrown: THREE.MeshStandardMaterial;
  pavilionCoreGlow: THREE.MeshStandardMaterial;
  windowColdWhite: THREE.MeshStandardMaterial;
  warmWhiteGlow: THREE.MeshStandardMaterial;
  neonTeal: THREE.MeshStandardMaterial;
  signBlue: THREE.MeshStandardMaterial;
  puddleSurface: THREE.MeshStandardMaterial;

  // Canal, lake, sea, indoor garage, village, cinema & gas station materials
  canalWater: THREE.MeshStandardMaterial;
  stoneEmbankment: THREE.MeshStandardMaterial;
  stoneEmbankmentDark: THREE.MeshStandardMaterial;
  bargeHull: THREE.MeshStandardMaterial;
  bargeDeck: THREE.MeshStandardMaterial;
  lifebuoyOrange: THREE.MeshStandardMaterial;
  bucketBlue: THREE.MeshStandardMaterial;
  netDark: THREE.MeshStandardMaterial;
  cloudBlock: THREE.MeshBasicMaterial;
  moonGlow: THREE.MeshBasicMaterial;
  safetyYellow: THREE.MeshStandardMaterial;
  brickRedDark: THREE.MeshStandardMaterial;
  containerTeal: THREE.MeshStandardMaterial;
  containerRust: THREE.MeshStandardMaterial;
  oilStain: THREE.MeshStandardMaterial;
  burlapTan: THREE.MeshStandardMaterial;
  sofaPlum: THREE.MeshStandardMaterial;
  ceramicCream: THREE.MeshStandardMaterial;
  slateBoard: THREE.MeshStandardMaterial;
  fireRed: THREE.MeshStandardMaterial;
  glassPaleBlue: THREE.MeshStandardMaterial;
  awningRedBrown: THREE.MeshStandardMaterial;
  grassDark: THREE.MeshStandardMaterial;
  mountainDark: THREE.MeshStandardMaterial;
  soilBrown: THREE.MeshStandardMaterial;
  concreteLight: THREE.MeshStandardMaterial;
  rainLine: THREE.LineBasicMaterial;

  // Stylized pavement & water reflections, mist & shadows
  reflMagenta: THREE.MeshBasicMaterial;
  reflCyan: THREE.MeshBasicMaterial;
  reflPurple: THREE.MeshBasicMaterial;
  reflWarm: THREE.MeshBasicMaterial;
  reflCold: THREE.MeshBasicMaterial;
  waterReflMagenta: THREE.MeshBasicMaterial;
  waterReflCyan: THREE.MeshBasicMaterial;
  waterReflWarm: THREE.MeshBasicMaterial;
  waterReflPurple: THREE.MeshBasicMaterial;
  waterReflCold: THREE.MeshBasicMaterial;
  haloMagenta: THREE.MeshBasicMaterial;
  haloWarm: THREE.MeshBasicMaterial;
  mistMagenta: THREE.MeshBasicMaterial;
  mistCyan: THREE.MeshBasicMaterial;
  mistPurple: THREE.MeshBasicMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  lightConeWarm: THREE.ShaderMaterial;
  lightConeCyan: THREE.ShaderMaterial;
  lightConeMagenta: THREE.ShaderMaterial;
  steamPlume: THREE.ShaderMaterial;
  groundMist: THREE.ShaderMaterial;

  // Breakdown view overrides
  clayOverride: THREE.MeshStandardMaterial;
  clayAccent: THREE.MeshStandardMaterial;
  lightmapDarkOverride: THREE.MeshStandardMaterial;
  wireframeLine: THREE.LineBasicMaterial;

  // Advances shared GPU vertex & fragment shader time for water, puddles, reflection distortion & V2 motes
  uShaderTime: { value: number };
  uV2Quality: { value: number };
  updateShaders: (elapsed: number) => void;
  // Non-destructively scales emissive glow materials, additive halos, and neon reflection bands
  setNeonGlowScale: (scale: number) => void;
  // Controls aged neon tube electrical instability flicker intensity (0 = steady, 1 = strong aging sputter)
  setNeonFlicker: (intensity: number) => void;
  // Switches between Version 1 (flat-shaded low-poly) and Version 2 (cinema-grade stylized PBR)
  setQualityMode: (quality: RenderQuality) => void;

  // Lazy shared PBR & shader suite for survival-horror interior rooms (Z30-Z43)
  getHorrorSuite: () => HorrorMaterialSuite;
  peekHorrorSuite: () => HorrorMaterialSuite | null;
  disposeHorrorSuite: () => void;

  textures: THREE.Texture[];
  allMaterials: THREE.Material[];
}

function createDampPavementRoughnessMap(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Smooth damp asphalt base with subtle longitudinal tire-track sheen variation
  ctx.fillStyle = '#484848';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle damp bands (kept clean and stylized, no photoreal noise)
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#5a5a5a');
  grad.addColorStop(0.22, '#343434');
  grad.addColorStop(0.45, '#4c4c4c');
  grad.addColorStop(0.74, '#303030');
  grad.addColorStop(1, '#585858');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle low-poly geometric puddle facets
  ctx.fillStyle = '#242424';
  ctx.fillRect(28, 30, 54, 190);
  ctx.fillRect(156, 12, 62, 220);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Converts a grayscale heightfield canvas into a crisp tangent-space Normal Map via 3x3 Sobel gradients.
 */
function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  repeatX: number,
  repeatY: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  return tex;
}

interface ProceduralPbrSet {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

function createArchConcretePbrSet(maxAniso: number): ProceduralPbrSet {
  const size = 512;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  hCtx.fillStyle = '#c8c8c8';
  hCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = '#f2f3f7';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#cccccc';
  rCtx.fillRect(0, 0, size, size);

  // Sleek modern architectural precast concrete panels with subtle weathering streaks
  const rows = 4;
  const rowH = size / rows;
  const panelW = 256;
  const offsets = [0, 128, 64, 192];
  const shades = ['#f6f7fb', '#eceef5', '#f3f5fa', '#e7eaf2'];
  const hShades = ['#d4d4d4', '#c6c6c6', '#cfcfcf', '#c2c2c2'];
  const rShades = ['#c4c4c4', '#d6d6d6', '#bcbcbc', '#d2d2d2'];

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const xOff = offsets[r];
    for (let c = -1; c < 3; c++) {
      const x = c * panelW + xOff;
      const idx = (r * 3 + c + 4) % 4;
      aCtx.fillStyle = shades[idx];
      aCtx.fillRect(x + 3, y + 3, panelW - 6, rowH - 6);

      // Soft top-to-bottom rain weathering gradient inside each panel
      const wGrad = aCtx.createLinearGradient(0, y + 3, 0, y + rowH - 3);
      wGrad.addColorStop(0.0, 'rgba(140,150,178,0.14)');
      wGrad.addColorStop(0.22, 'rgba(255,255,255,0.03)');
      wGrad.addColorStop(0.85, 'rgba(255,255,255,0.0)');
      wGrad.addColorStop(1.0, 'rgba(130,140,168,0.1)');
      aCtx.fillStyle = wGrad;
      aCtx.fillRect(x + 3, y + 3, panelW - 6, rowH - 6);

      hCtx.fillStyle = hShades[idx];
      hCtx.fillRect(x + 3, y + 3, panelW - 6, rowH - 6);
      // Crisp micro-bevel highlight on upper edge of panel
      hCtx.fillStyle = '#e5e5e5';
      hCtx.fillRect(x + 4, y + 4, panelW - 8, 3);

      rCtx.fillStyle = rShades[idx];
      rCtx.fillRect(x + 3, y + 3, panelW - 6, rowH - 6);

      // Architectural formwork tie-rod dimples (clean pair per panel)
      for (const tx of [x + 42, x + panelW - 42]) {
        hCtx.fillStyle = '#585858';
        hCtx.beginPath();
        hCtx.arc(tx, y + rowH * 0.5, 4.5, 0, Math.PI * 2);
        hCtx.fill();

        aCtx.fillStyle = '#bec5d6';
        aCtx.beginPath();
        aCtx.arc(tx, y + rowH * 0.5, 3.8, 0, Math.PI * 2);
        aCtx.fill();
      }
    }
  }

  // Deep recessed panel expansion joints
  hCtx.strokeStyle = '#323232';
  hCtx.lineWidth = 5;
  aCtx.strokeStyle = '#b4bacb';
  aCtx.lineWidth = 4;
  rCtx.strokeStyle = '#ececec';
  rCtx.lineWidth = 5;
  for (let r = 0; r <= rows; r++) {
    const y = r * rowH;
    hCtx.beginPath();
    hCtx.moveTo(0, y);
    hCtx.lineTo(size, y);
    hCtx.stroke();

    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.lineTo(size, y);
    aCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(0, y);
    rCtx.lineTo(size, y);
    rCtx.stroke();
  }
  for (let r = 0; r < rows; r++) {
    const y0 = r * rowH;
    const y1 = y0 + rowH;
    const xOff = offsets[r];
    for (let c = 0; c < 3; c++) {
      const x = (c * panelW + xOff) % size;
      hCtx.beginPath();
      hCtx.moveTo(x, y0);
      hCtx.lineTo(x, y1);
      hCtx.stroke();

      aCtx.beginPath();
      aCtx.moveTo(x, y0);
      aCtx.lineTo(x, y1);
      aCtx.stroke();
    }
  }

  // Fine architectural concrete aggregate grain
  let s = 1337;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 1200; i++) {
    const gx = rand() * size;
    const gy = rand() * size;
    const gw = 2 + rand() * 5;
    const gh = 1 + rand() * 3;
    const dark = rand() > 0.5;
    hCtx.fillStyle = dark ? 'rgba(92,92,92,0.16)' : 'rgba(236,236,236,0.14)';
    hCtx.fillRect(gx, gy, gw, gh);
    aCtx.fillStyle = dark ? 'rgba(175,182,204,0.08)' : 'rgba(255,255,255,0.08)';
    aCtx.fillRect(gx, gy, gw, gh);
  }

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(2, 2);
  albedo.anisotropy = maxAniso;

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(2, 2);
  roughness.anisotropy = maxAniso;

  const normal = heightCanvasToNormalTexture(hCanvas, 2.4, 2, 2, maxAniso);
  return { albedo, normal, roughness };
}

/**
 * Dedicated 512x512 urban stone / plaza paver tile PBR set for sidewalks, plazas, curbs, and stonework.
 * Features staggered bevelled slabs, damp mortar joints, and subtle rain-damp sheen variation.
 */
function createSidewalkPaverPbrSet(maxAniso: number): ProceduralPbrSet {
  const size = 512;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  // Damp recessed grout base
  hCtx.fillStyle = '#323232';
  hCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = '#a4acc2';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#525252';
  rCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const tileW = size / cols;
  const tileH = size / rows;
  const shades = ['#f4f6fb', '#e6eaf4', '#eef1f9', '#dfe5f2'];
  const roughShades = ['#969696', '#b2b2b2', '#828282', '#a6a6a6'];

  for (let r = 0; r < rows; r++) {
    const xOff = r % 2 === 0 ? 0 : tileW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * tileW + xOff;
      const y = r * tileH;
      const idx = Math.abs(r * 5 + c * 3) % 4;
      aCtx.fillStyle = shades[idx];
      aCtx.fillRect(x + 3, y + 3, tileW - 6, tileH - 6);

      hCtx.fillStyle = idx % 2 === 0 ? '#d8d8d8' : '#cbcbcb';
      hCtx.fillRect(x + 3, y + 3, tileW - 6, tileH - 6);
      // Bevel catch-light on top & left slab edges
      hCtx.fillStyle = '#efefef';
      hCtx.fillRect(x + 4, y + 4, tileW - 8, 2);
      hCtx.fillRect(x + 4, y + 4, 2, tileH - 8);

      rCtx.fillStyle = roughShades[idx];
      rCtx.fillRect(x + 3, y + 3, tileW - 6, tileH - 6);
    }
  }

  // Subtle damp rain-sheen patches across plaza pavers (lower roughness = neon reflection glints!)
  const dampPatches = [
    [120, 140, 110],
    [360, 320, 130],
    [250, 440, 95],
  ];
  for (const [cx, cy, rad] of dampPatches) {
    const pGrad = rCtx.createRadialGradient(cx, cy, 8, cx, cy, rad);
    pGrad.addColorStop(0.0, 'rgba(34,34,34,0.85)');
    pGrad.addColorStop(0.6, 'rgba(56,56,56,0.45)');
    pGrad.addColorStop(1.0, 'rgba(140,140,140,0)');
    rCtx.fillStyle = pGrad;
    rCtx.beginPath();
    rCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(3, 3);
  albedo.anisotropy = maxAniso;

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(3, 3);
  roughness.anisotropy = maxAniso;

  const normal = heightCanvasToNormalTexture(hCanvas, 2.5, 3, 3, maxAniso);
  return { albedo, normal, roughness };
}

function createBrickMasonryPbrSet(maxAniso: number): ProceduralPbrSet {
  const size = 512;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  // Recessed mortar background
  hCtx.fillStyle = '#323232';
  hCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = '#9fa2b0';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#f0f0f0';
  rCtx.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 6;
  const bw = size / cols;
  const bh = size / rows;
  const brickTints = ['#f8f1ee', '#e9deda', '#f2e8e4', '#dfd2cd', '#ede3df'];
  const brickHeights = ['#dcdcdc', '#cacaca', '#e4e4e4', '#c2c2c2', '#d4d4d4'];

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : bw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + offset;
      const y = r * bh;
      const idx = Math.abs(r * 7 + c * 3) % brickTints.length;
      aCtx.fillStyle = brickTints[idx];
      aCtx.fillRect(x + 4, y + 4, bw - 8, bh - 8);

      hCtx.fillStyle = brickHeights[idx];
      hCtx.fillRect(x + 4, y + 4, bw - 8, bh - 8);

      // Crisp upper-edge bevel highlight on each brick
      hCtx.fillStyle = '#f0f0f0';
      hCtx.fillRect(x + 5, y + 5, bw - 10, 3);

      rCtx.fillStyle = idx % 2 === 0 ? '#b6b6b6' : '#c9c9c9';
      rCtx.fillRect(x + 4, y + 4, bw - 8, bh - 8);
    }
  }

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(2.5, 2.5);
  albedo.anisotropy = maxAniso;

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(2.5, 2.5);
  roughness.anisotropy = maxAniso;

  const normal = heightCanvasToNormalTexture(hCanvas, 3.0, 2.5, 2.5, maxAniso);
  return { albedo, normal, roughness };
}

function createTimberPlankPbrSet(maxAniso: number): ProceduralPbrSet {
  const size = 512;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  const planks = 8;
  const ph = size / planks;
  const tones = ['#f8f2ea', '#e8ddd1', '#f2e8dd', '#dfd2c4'];

  for (let i = 0; i < planks; i++) {
    const y = i * ph;
    aCtx.fillStyle = tones[i % tones.length];
    aCtx.fillRect(0, y, size, ph - 4);
    hCtx.fillStyle = i % 2 === 0 ? '#dadada' : '#cacaca';
    hCtx.fillRect(0, y, size, ph - 4);
    rCtx.fillStyle = i % 2 === 0 ? '#787878' : '#909090';
    rCtx.fillRect(0, y, size, ph - 4);

    // Rich wood grain fibers
    for (let g = 0; g < 10; g++) {
      const gy = y + 5 + g * ((ph - 12) / 10);
      aCtx.fillStyle = g % 2 === 0 ? 'rgba(145,118,96,0.18)' : 'rgba(255,250,244,0.14)';
      aCtx.fillRect(0, gy, size, 2.5);
      hCtx.fillStyle = g % 2 === 0 ? 'rgba(122,122,122,0.34)' : 'rgba(240,240,240,0.22)';
      hCtx.fillRect(0, gy, size, 2.5);
    }

    // Recessed plank bevel groove
    aCtx.fillStyle = '#928274';
    aCtx.fillRect(0, y + ph - 4, size, 4);
    hCtx.fillStyle = '#242424';
    hCtx.fillRect(0, y + ph - 4, size, 4);
    rCtx.fillStyle = '#eaeaea';
    rCtx.fillRect(0, y + ph - 4, size, 4);

    // Staggered butt joint + subtle nail pins
    const bx = ((i * 137 + 64) % (size - 48)) + 24;
    hCtx.fillStyle = '#323232';
    hCtx.fillRect(bx, y, 3, ph - 4);
    aCtx.fillStyle = '#9a8a7c';
    aCtx.fillRect(bx, y, 3, ph - 4);
    for (const ny of [y + 12, y + ph - 16]) {
      hCtx.fillStyle = '#484848';
      hCtx.beginPath();
      hCtx.arc(bx + 10, ny, 2.5, 0, Math.PI * 2);
      hCtx.fill();
    }
  }

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(2, 2);
  albedo.anisotropy = maxAniso;

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(2, 2);
  roughness.anisotropy = maxAniso;

  const normal = heightCanvasToNormalTexture(hCanvas, 2.7, 2, 2, maxAniso);
  return { albedo, normal, roughness };
}

function createBrushedMetalPbrSet(maxAniso: number): ProceduralPbrSet {
  const size = 512;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  hCtx.fillStyle = '#b8b8b8';
  hCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = '#f2f4f8';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#686868';
  rCtx.fillRect(0, 0, size, size);

  // Corrugated industrial metal ribs + brushed micro-sheen
  for (let x = 0; x < size; x += 32) {
    const grad = hCtx.createLinearGradient(x, 0, x + 32, 0);
    grad.addColorStop(0.0, '#707070');
    grad.addColorStop(0.28, '#e2e2e2');
    grad.addColorStop(0.72, '#e2e2e2');
    grad.addColorStop(1.0, '#707070');
    hCtx.fillStyle = grad;
    hCtx.fillRect(x, 0, 32, size);

    const rGrad = rCtx.createLinearGradient(x, 0, x + 32, 0);
    rGrad.addColorStop(0.0, '#969696');
    rGrad.addColorStop(0.4, '#4e4e4e');
    rGrad.addColorStop(0.6, '#4e4e4e');
    rGrad.addColorStop(1.0, '#969696');
    rCtx.fillStyle = rGrad;
    rCtx.fillRect(x, 0, 32, size);
  }

  // Fine brushed directional streaks
  let s = 7919;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 360; i++) {
    const y = rand() * size;
    aCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(130,145,175,0.08)';
    aCtx.fillRect(0, y, size, 1.5);
  }

  // Horizontal bolted seam + rivets
  hCtx.fillStyle = '#3c3c3c';
  hCtx.fillRect(0, 252, size, 6);
  aCtx.fillStyle = '#bfc8da';
  aCtx.fillRect(0, 253, size, 4);
  for (let rx = 16; rx < size; rx += 32) {
    hCtx.fillStyle = '#efefef';
    hCtx.beginPath();
    hCtx.arc(rx, 240, 3.5, 0, Math.PI * 2);
    hCtx.arc(rx, 270, 3.5, 0, Math.PI * 2);
    hCtx.fill();
  }

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(2, 2);
  albedo.anisotropy = maxAniso;

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(2, 2);
  roughness.anisotropy = maxAniso;

  const normal = heightCanvasToNormalTexture(hCanvas, 2.0, 2, 2, maxAniso);
  return { albedo, normal, roughness };
}

function createWetAsphaltNormalMap(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  let s = 4099;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = Math.floor(88 + rand() * 78);
    hCtx.fillStyle = `rgb(${v},${v},${v})`;
    hCtx.fillRect(x, y, 2, 2);
  }
  // Subtle tar-sealed asphalt expansion cracks
  hCtx.strokeStyle = '#3c3c3c';
  hCtx.lineWidth = 2.2;
  hCtx.beginPath();
  hCtx.moveTo(0, 172);
  hCtx.lineTo(190, 180);
  hCtx.lineTo(360, 168);
  hCtx.lineTo(512, 174);
  hCtx.stroke();

  hCtx.beginPath();
  hCtx.moveTo(220, 179);
  hCtx.lineTo(255, 290);
  hCtx.lineTo(240, 390);
  hCtx.stroke();

  return heightCanvasToNormalTexture(hCanvas, 1.5, 2, 14, maxAniso);
}

/**
 * Dramatic rain-slicked wet-asphalt roughness map for Version 2:
 * Mirror-like rain puddles & polished tire tracks contrasted against damp matte shoulders.
 */
function createRefinedWetPavementRoughnessMap(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#424242';
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0.0, '#5a5a5a');
  grad.addColorStop(0.18, '#101010');
  grad.addColorStop(0.42, '#3a3a3a');
  grad.addColorStop(0.68, '#0e0e0e');
  grad.addColorStop(0.86, '#282828');
  grad.addColorStop(1.0, '#545454');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Feathered mirror-smooth rainwater puddles catching neon speculars
  const pools = [
    [120, 168, 108],
    [368, 298, 118],
    [238, 424, 90],
    [320, 86, 76],
  ];
  for (const [cx, cy, r] of pools) {
    const pGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, r);
    pGrad.addColorStop(0.0, '#050505');
    pGrad.addColorStop(0.65, '#121212');
    pGrad.addColorStop(1.0, 'rgba(58,58,58,0)');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Procedural architectural interior-illusion emissive map for lit windows in Version 2:
 * Adds ceiling light falloff, upper venetian blind slats, subtle curtain drapes, and interior room depth.
 */
function createWindowInteriorEmissiveMap(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm/neutral base vertical ceiling-lamp interior gradient
  const vGrad = ctx.createLinearGradient(0, 0, 0, size);
  vGrad.addColorStop(0.0, '#d8d8d8');
  vGrad.addColorStop(0.18, '#ffffff');
  vGrad.addColorStop(0.55, '#efefef');
  vGrad.addColorStop(0.85, '#c4c4c4');
  vGrad.addColorStop(1.0, '#8c8c8c');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, size, size);

  // Soft overhead interior light hotspot
  const glow = ctx.createRadialGradient(128, 86, 12, 128, 108, 130);
  glow.addColorStop(0.0, 'rgba(255,255,255,0.55)');
  glow.addColorStop(1.0, 'rgba(180,180,180,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Subtle silhouetted interior room shelf/desk depth along bottom
  ctx.fillStyle = 'rgba(72,72,82,0.38)';
  ctx.fillRect(16, 198, 84, 46);
  ctx.fillRect(156, 208, 84, 36);
  ctx.fillStyle = 'rgba(56,56,66,0.28)';
  ctx.fillRect(92, 168, 70, 76);

  // Delicate translucent curtain drapes on left and right margins
  const leftCurtain = ctx.createLinearGradient(0, 0, 44, 0);
  leftCurtain.addColorStop(0.0, 'rgba(58,58,68,0.68)');
  leftCurtain.addColorStop(0.55, 'rgba(85,85,95,0.34)');
  leftCurtain.addColorStop(1.0, 'rgba(85,85,95,0)');
  ctx.fillStyle = leftCurtain;
  ctx.fillRect(0, 0, 44, size);

  const rightCurtain = ctx.createLinearGradient(size, 0, size - 44, 0);
  rightCurtain.addColorStop(0.0, 'rgba(58,58,68,0.68)');
  rightCurtain.addColorStop(0.55, 'rgba(85,85,95,0.34)');
  rightCurtain.addColorStop(1.0, 'rgba(85,85,95,0)');
  ctx.fillStyle = rightCurtain;
  ctx.fillRect(size - 44, 0, 44, size);

  // Crisp upper venetian blind slats (top 32%)
  for (let y = 12; y < 84; y += 11) {
    ctx.fillStyle = 'rgba(55,58,68,0.46)';
    ctx.fillRect(8, y, size - 16, 4);
  }

  // Fine dark inner sash shadow border + subtle central cross muntin shadow
  ctx.strokeStyle = 'rgba(32,34,44,0.82)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  ctx.fillStyle = 'rgba(36,38,48,0.52)';
  ctx.fillRect(125, 8, 6, size - 16);
  ctx.fillRect(8, 114, size - 16, 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Procedural storefront / kiosk illuminated interior map with ceiling tube lights,
 * stocked counter depth silhouettes, and a crisp diagonal glass reflection streak.
 */
function createStorefrontInteriorMap(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0.0, '#ffffff');
  bg.addColorStop(0.35, '#f6f6f6');
  bg.addColorStop(0.75, '#d2d2d2');
  bg.addColorStop(1.0, '#969696');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Bright interior ceiling fluorescent strips
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(24, 18, 86, 10);
  ctx.fillRect(146, 18, 86, 10);

  // Horizontal stocked display shelf depth silhouettes
  for (const sy of [118, 164, 206]) {
    ctx.fillStyle = 'rgba(55,55,66,0.34)';
    ctx.fillRect(12, sy, size - 24, 6);
    for (let bx = 22; bx < size - 28; bx += 26) {
      const bh = 14 + ((bx * 7 + sy) % 14);
      ctx.fillStyle = 'rgba(68,68,82,0.28)';
      ctx.fillRect(bx, sy - bh, 18, bh);
    }
  }

  // Crisp diagonal glass reflection streak
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 140);
  ctx.lineTo(140, 0);
  ctx.lineTo(192, 0);
  ctx.lineTo(0, 192);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fill();
  ctx.restore();

  // Outer frame recess border
  ctx.strokeStyle = 'rgba(28,30,42,0.75)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Nocturnal glossy unlit window glass map with subtle diagonal sky/neon reflection glint.
 */
function createDarkGlassReflectiveMap(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0.0, '#c8d6f5');
  bg.addColorStop(0.55, '#8a98be');
  bg.addColorStop(1.0, '#626c8c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Diagonal specular skyline reflection streaks
  ctx.save();
  ctx.fillStyle = 'rgba(220,242,255,0.42)';
  ctx.beginPath();
  ctx.moveTo(0, 96);
  ctx.lineTo(96, 0);
  ctx.lineTo(132, 0);
  ctx.lineTo(0, 132);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255,190,235,0.26)';
  ctx.beginPath();
  ctx.moveTo(46, 256);
  ctx.lineTo(256, 46);
  ctx.lineTo(256, 76);
  ctx.lineTo(76, 256);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Subtle window frame recess border
  ctx.strokeStyle = 'rgba(20,24,40,0.85)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Incandescent neon glass-tube emissive profile (bright hot core + luminous saturated outer wall).
 */
function createNeonTubeEmissiveMap(maxAniso: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#c2c2c2');
  grad.addColorStop(0.22, '#f0f0f0');
  grad.addColorStop(0.5, '#ffffff');
  grad.addColorStop(0.78, '#f0f0f0');
  grad.addColorStop(1.0, '#c2c2c2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle vertical specular band along tube ends
  const hGrad = ctx.createLinearGradient(0, 0, size, 0);
  hGrad.addColorStop(0.0, 'rgba(180,180,180,0.22)');
  hGrad.addColorStop(0.12, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.88, 'rgba(255,255,255,0)');
  hGrad.addColorStop(1.0, 'rgba(180,180,180,0.22)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Silky Fresnel-faded volumetric light shaft ShaderMaterial for Version 2 streetlamps.
 * Softly fades silhouette edges via view-normal Fresnel so cones never exhibit harsh triangular borders,
 * while remaining batchable in a single draw call by optimizeStaticLayer.
 */
function createVolumetricShaftMaterial(
  colorHex: number,
  baseOpacity: number,
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: baseOpacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vViewNormal;
      varying vec3 vViewPos;

      void main() {
        vUv = uv;
        vViewNormal = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vViewNormal;
      varying vec3 vViewPos;

      void main() {
        vec3 n = normalize(vViewNormal);
        vec3 v = normalize(vViewPos);
        // Smooth radial silhouette edge fade (zero hard cone edges from any angle)
        float fresnel = pow(clamp(abs(dot(n, v)), 0.0, 1.0), 1.95);
        // Smooth vertical dissipation from luminaire top (vUv.y = 1) down to ground (vUv.y = 0)
        float topFade = smoothstep(1.0, 0.88, vUv.y);
        float bottomFade = pow(clamp(vUv.y, 0.0, 1.0), 1.55);
        float alpha = fresnel * topFade * bottomFade * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  mat.userData.baseOpacity = baseOpacity;
  return mat;
}

function createReflectionStreakTexture(
  hexColor: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 128, 256);

  // Soft feathered vertical neon reflection streak (zero hard edges)
  const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
  vGrad.addColorStop(0.18, hexColor);
  vGrad.addColorStop(0.5, hexColor);
  vGrad.addColorStop(0.82, hexColor);
  vGrad.addColorStop(1.0, 'rgba(255,255,255,0)');

  // Smooth Gaussian-like horizontal falloff
  const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
  hGrad.addColorStop(0.2, 'rgba(255,255,255,0.28)');
  hGrad.addColorStop(0.38, 'rgba(255,255,255,0.78)');
  hGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
  hGrad.addColorStop(0.62, 'rgba(255,255,255,0.78)');
  hGrad.addColorStop(0.8, 'rgba(255,255,255,0.28)');
  hGrad.addColorStop(1.0, 'rgba(0,0,0,0)');

  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 128, 256);

  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 128, 256);

  // Soft feathered horizontal ripple undulations instead of hard cutouts
  ctx.globalCompositeOperation = 'destination-out';
  const bands = [44, 86, 128, 170, 212];
  for (const y of bands) {
    const bGrad = ctx.createLinearGradient(0, y - 9, 0, y + 9);
    bGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
    bGrad.addColorStop(0.5, 'rgba(0,0,0,0.22)');
    bGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = bGrad;
    ctx.fillRect(0, y - 9, 128, 18);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createRadialGlowTexture(
  innerColor: string,
  midColor: string,
  outerColor: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0.0, innerColor);
  grad.addColorStop(0.32, midColor);
  grad.addColorStop(0.68, outerColor);
  grad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * GPU Vertex + Fragment Shader for Canal, River, Lake & Sea Water:
 * Slow, rhythmic multi-harmonic wave displacement with analytical smooth normals
 * and subtle micro-ripple normal perturbation so reflections glide fluidly without harsh facets.
 */
function applyWaterRippleShader(
  mat: THREE.MeshStandardMaterial,
  uTime: { value: number },
): void {
  mat.customProgramCacheKey = () => 'canal-water-ripple-v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;

    shader.vertexShader =
      `uniform float uTime;\nvarying vec3 vWaterWorldPos;\nvarying float vWaterWaveH;\nvarying vec3 vViewTanX;\nvarying vec3 vViewTanZ;\n` +
      shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `
      #include <beginnormal_vertex>
      vec3 wWaterBase = (modelMatrix * vec4(position, 1.0)).xyz;
      float bankMask = sin(clamp(uv.x, 0.0, 1.0) * 3.14159265);
      float tWater = uTime * 0.68;
      float ph1 = wWaterBase.z * 0.42 - tWater * 1.15 + wWaterBase.x * 0.18;
      float ph2 = wWaterBase.z * 0.25 - tWater * 0.72 - wWaterBase.x * 0.32;
      float ph3 = wWaterBase.x * 0.62 + wWaterBase.z * 0.54 - tWater * 1.38;
      float waterWaveH = (sin(ph1) * 0.052 + cos(ph2) * 0.036 + sin(ph3) * 0.016) * bankMask;
      float dhdx = (cos(ph1) * 0.052 * 0.18 + sin(ph2) * 0.036 * 0.32 + cos(ph3) * 0.016 * 0.62) * bankMask;
      float dhdz = (cos(ph1) * 0.052 * 0.42 - sin(ph2) * 0.036 * 0.25 + cos(ph3) * 0.016 * 0.54) * bankMask;
      objectNormal = normalize(vec3(-dhdx * 1.15, 1.0, -dhdz * 1.15));
      `,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      transformed.y += waterWaveH;
      vWaterWorldPos = wWaterBase + vec3(0.0, waterWaveH, 0.0);
      vWaterWaveH = waterWaveH;
      vViewTanX = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
      vViewTanZ = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
      `,
    );

    shader.fragmentShader =
      `uniform float uTime;\nvarying vec3 vWaterWorldPos;\nvarying float vWaterWaveH;\nvarying vec3 vViewTanX;\nvarying vec3 vViewTanZ;\n` +
      shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      float crestTint = smoothstep(-0.07, 0.08, vWaterWaveH);
      diffuseColor.rgb *= mix(0.88, 1.14, crestTint);
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `
      #include <normal_fragment_maps>
      float tMic = uTime * 0.64;
      float m1 = sin(vWaterWorldPos.x * 1.85 + vWaterWorldPos.z * 1.35 - tMic * 1.25);
      float m2 = cos(vWaterWorldPos.x * 1.2 - vWaterWorldPos.z * 2.15 + tMic * 0.88);
      normal = normalize(normal + vViewTanX * (m1 * 0.038) + vViewTanZ * (m2 * 0.038));
      `,
    );
  };
}

/**
 * GPU Vertex + Fragment Shader for Puddle Surfaces:
 * Slow, rhythmic concentric & breeze ripple displacement with soft normal shimmer.
 */
function applyPuddleRippleShader(
  mat: THREE.MeshStandardMaterial,
  uTime: { value: number },
): void {
  mat.customProgramCacheKey = () => 'puddle-ripple-v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;

    shader.vertexShader =
      `uniform float uTime;\nvarying vec3 vPuddleWorldPos;\nvarying vec2 vPuddleLocalXZ;\nvarying vec3 vPudTanX;\nvarying vec3 vPudTanZ;\n` +
      shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `
      #include <beginnormal_vertex>
      vec3 wPudBase = (modelMatrix * vec4(position, 1.0)).xyz;
      float tPud = uTime * 0.72;
      float rPud = length(position.xz);
      float ringPh = rPud * 6.8 - tPud * 1.65 + (wPudBase.x + wPudBase.z) * 0.45;
      float crossPh = wPudBase.x * 2.4 + wPudBase.z * 2.0 - tPud * 1.15;
      float pudWaveH = sin(ringPh) * 0.0042 + cos(crossPh) * 0.0026;
      float pudNx = cos(crossPh) * 0.045 + cos(ringPh) * 0.04 * (position.x / (rPud + 0.25));
      float pudNz = cos(crossPh) * 0.045 + cos(ringPh) * 0.04 * (position.z / (rPud + 0.25));
      objectNormal = normalize(vec3(-pudNx, 1.0, -pudNz));
      `,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      transformed.y += pudWaveH;
      vPuddleWorldPos = wPudBase;
      vPuddleLocalXZ = position.xz;
      vPudTanX = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
      vPudTanZ = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
      `,
    );

    shader.fragmentShader =
      `uniform float uTime;\nvarying vec3 vPuddleWorldPos;\nvarying vec2 vPuddleLocalXZ;\nvarying vec3 vPudTanX;\nvarying vec3 vPudTanZ;\n` +
      shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `
      #include <normal_fragment_maps>
      float tPF = uTime * 0.72;
      float rF = length(vPuddleLocalXZ);
      float ringF = cos(rF * 9.5 - tPF * 1.85 + (vPuddleWorldPos.x - vPuddleWorldPos.z) * 0.4) * 0.042;
      float breezeF = sin(vPuddleWorldPos.x * 3.1 - vPuddleWorldPos.z * 2.7 + tPF * 1.1) * 0.032;
      normal = normalize(normal + vPudTanX * (ringF + breezeF) + vPudTanZ * (ringF - breezeF));
      `,
    );
  };
}

/**
 * GPU Vertex + Fragment Shader for Reflected Neon & Lamp Color Bands:
 * Synchronizes gentle vertical/lateral wave motion with the water/puddle surface
 * and naturally warps reflection UVs with rhythmic liquid ripples + soft feathered edges.
 */
function applyReflectionRippleShader(
  mat: THREE.MeshBasicMaterial,
  uTime: { value: number },
  mode: 'water' | 'puddle',
): void {
  const isWater = mode === 'water';
  mat.customProgramCacheKey = () => (isWater ? 'water-refl-ripple-v2' : 'puddle-refl-ripple-v2');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;

    shader.vertexShader =
      `uniform float uTime;\nvarying vec3 vReflWorldPos;\nvarying vec2 vReflRawUv;\n` +
      shader.vertexShader;

    const vertBody = isWater
      ? `
      #include <begin_vertex>
      vec3 wReflPos = (modelMatrix * vec4(position, 1.0)).xyz;
      float tReflV = uTime * 0.68;
      float rPh1 = wReflPos.z * 0.42 - tReflV * 1.15 + wReflPos.x * 0.18;
      float rPh2 = wReflPos.z * 0.25 - tReflV * 0.72 - wReflPos.x * 0.32;
      transformed.y += sin(rPh1) * 0.044 + cos(rPh2) * 0.030;
      transformed.x += sin(wReflPos.z * 0.58 - tReflV * 1.05 + wReflPos.x * 0.25) * 0.09
                     + cos(wReflPos.z * 1.12 + tReflV * 0.68) * 0.038;
      vReflWorldPos = wReflPos;
      vReflRawUv = uv;
      `
      : `
      #include <begin_vertex>
      vec3 wReflPos = (modelMatrix * vec4(position, 1.0)).xyz;
      float tReflV = uTime * 0.72;
      transformed.y += sin(wReflPos.x * 2.4 + wReflPos.z * 2.0 - tReflV * 1.15) * 0.0035;
      transformed.x += sin(wReflPos.z * 1.65 - tReflV * 0.92 + wReflPos.x * 0.6) * 0.028;
      vReflWorldPos = wReflPos;
      vReflRawUv = uv;
      `;

    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', vertBody);

    shader.fragmentShader =
      `uniform float uTime;\nvarying vec3 vReflWorldPos;\nvarying vec2 vReflRawUv;\n` +
      shader.fragmentShader;

    const speedMul = isWater ? '0.78' : '0.68';
    const ampX = isWater ? '0.092' : '0.052';
    const ampY = isWater ? '0.022' : '0.014';
    const bandFreq1 = isWater ? '2.55' : '3.8';
    const bandFreq2 = isWater ? '4.4' : '5.8';

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      #ifdef USE_MAP
        float tR = uTime * ${speedMul};
        float w1 = sin(vReflWorldPos.z * 1.28 - tR * 1.25 + vReflWorldPos.x * 0.42);
        float w2 = cos(vReflWorldPos.z * 2.35 + tR * 0.85 - vReflWorldPos.x * 0.72);
        float w3 = sin((vReflWorldPos.x + vReflWorldPos.z) * 3.1 - tR * 1.52);
        vec2 warpedUv = vMapUv;
        warpedUv.x = clamp(warpedUv.x + (w1 * 0.56 + w2 * 0.30 + w3 * 0.14) * ${ampX}, 0.005, 0.995);
        warpedUv.y = clamp(warpedUv.y + (w2 * 0.62 + w3 * 0.38) * ${ampY}, 0.005, 0.995);
        vec4 sampledDiffuseColor = texture2D( map, warpedUv );
        #ifdef DECODE_VIDEO_TEXTURE
          sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
        #endif
        float bandRipple = 0.74 + 0.26 * sin(vReflWorldPos.z * ${bandFreq1} - tR * 1.35 + w1 * 1.3);
        float bandRipple2 = 0.84 + 0.16 * cos(vReflWorldPos.z * ${bandFreq2} + tR * 0.95 - vReflWorldPos.x * 1.15);
        float edgeX = smoothstep(0.0, 0.26, vReflRawUv.x) * smoothstep(1.0, 0.74, vReflRawUv.x);
        float edgeY = smoothstep(0.0, 0.20, vReflRawUv.y) * smoothstep(1.0, 0.80, vReflRawUv.y);
        diffuseColor.rgb *= sampledDiffuseColor.rgb;
        diffuseColor.a *= sampledDiffuseColor.a * bandRipple * bandRipple2 * edgeX * edgeY;
      #endif
      `,
    );
  };
}

export function createMaterialLibrary(
  renderer: THREE.WebGLRenderer,
): SceneMaterialLibrary {
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const textures: THREE.Texture[] = [];
  const allMaterials: THREE.Material[] = [];
  const uWaterTime = { value: 0 };

  const trackMat = <T extends THREE.Material>(m: T): T => {
    allMaterials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const pavementRoughMap = trackTex(createDampPavementRoughnessMap(maxAniso));
  // Version 2 procedural PBR & interior-illusion texture sets (512px Sobel normal maps + albedo/roughness/emissive maps)
  // Lazily synthesized ONLY on first switch to 'high' quality to preserve instant Version 1 startup & minimal VRAM.
  let highPbrAssets: {
    concretePbr: ProceduralPbrSet;
    paverPbr: ProceduralPbrSet;
    brickPbr: ProceduralPbrSet;
    timberPbr: ProceduralPbrSet;
    metalPbr: ProceduralPbrSet;
    wetAsphaltNormalMap: THREE.CanvasTexture;
    refinedWetPavementRoughMap: THREE.CanvasTexture;
    windowInteriorMap: THREE.CanvasTexture;
    storefrontInteriorMap: THREE.CanvasTexture;
    darkGlassMap: THREE.CanvasTexture;
    neonTubeMap: THREE.CanvasTexture;
  } | null = null;

  const ensureHighPbrAssets = () => {
    if (highPbrAssets) return highPbrAssets;
    const concretePbr = createArchConcretePbrSet(maxAniso);
    trackTex(concretePbr.albedo);
    trackTex(concretePbr.normal);
    trackTex(concretePbr.roughness);
    const paverPbr = createSidewalkPaverPbrSet(maxAniso);
    trackTex(paverPbr.albedo);
    trackTex(paverPbr.normal);
    trackTex(paverPbr.roughness);
    const brickPbr = createBrickMasonryPbrSet(maxAniso);
    trackTex(brickPbr.albedo);
    trackTex(brickPbr.normal);
    trackTex(brickPbr.roughness);
    const timberPbr = createTimberPlankPbrSet(maxAniso);
    trackTex(timberPbr.albedo);
    trackTex(timberPbr.normal);
    trackTex(timberPbr.roughness);
    const metalPbr = createBrushedMetalPbrSet(maxAniso);
    trackTex(metalPbr.albedo);
    trackTex(metalPbr.normal);
    trackTex(metalPbr.roughness);
    const wetAsphaltNormalMap = trackTex(createWetAsphaltNormalMap(maxAniso));
    const refinedWetPavementRoughMap = trackTex(createRefinedWetPavementRoughnessMap(maxAniso));
    const windowInteriorMap = trackTex(createWindowInteriorEmissiveMap(maxAniso));
    const storefrontInteriorMap = trackTex(createStorefrontInteriorMap(maxAniso));
    const darkGlassMap = trackTex(createDarkGlassReflectiveMap(maxAniso));
    const neonTubeMap = trackTex(createNeonTubeEmissiveMap(maxAniso));
    highPbrAssets = {
      concretePbr,
      paverPbr,
      brickPbr,
      timberPbr,
      metalPbr,
      wetAsphaltNormalMap,
      refinedWetPavementRoughMap,
      windowInteriorMap,
      storefrontInteriorMap,
      darkGlassMap,
      neonTubeMap,
    };
    return highPbrAssets;
  };
  const reflMagentaTex = trackTex(createReflectionStreakTexture('#ff3aa8', maxAniso));
  const reflCyanTex = trackTex(createReflectionStreakTexture('#1cf2ff', maxAniso));
  const reflPurpleTex = trackTex(createReflectionStreakTexture('#a75cff', maxAniso));
  const reflWarmTex = trackTex(createReflectionStreakTexture('#ffb347', maxAniso));
  const reflColdTex = trackTex(createReflectionStreakTexture('#d2e6ff', maxAniso));
  const haloMagentaTex = trackTex(
    createRadialGlowTexture(
      'rgba(255, 42, 157, 0.46)',
      'rgba(255, 42, 157, 0.18)',
      'rgba(255, 42, 157, 0.04)',
    ),
  );
  const haloWarmTex = trackTex(
    createRadialGlowTexture(
      'rgba(255, 198, 88, 0.40)',
      'rgba(255, 152, 56, 0.16)',
      'rgba(255, 130, 42, 0.03)',
    ),
  );
  const mistMagentaTex = trackTex(
    createRadialGlowTexture(
      'rgba(255, 58, 168, 0.20)',
      'rgba(182, 42, 168, 0.09)',
      'rgba(140, 32, 140, 0.02)',
    ),
  );
  const mistCyanTex = trackTex(
    createRadialGlowTexture(
      'rgba(24, 232, 255, 0.18)',
      'rgba(20, 140, 210, 0.08)',
      'rgba(16, 110, 180, 0.02)',
    ),
  );
  const mistPurpleTex = trackTex(
    createRadialGlowTexture(
      'rgba(62, 48, 122, 0.40)',
      'rgba(44, 34, 94, 0.18)',
      'rgba(32, 24, 72, 0.04)',
    ),
  );
  const contactShadowTex = trackTex(
    createRadialGlowTexture(
      'rgba(5, 7, 18, 0.56)',
      'rgba(5, 7, 18, 0.24)',
      'rgba(5, 7, 18, 0.05)',
    ),
  );

  const uV2Quality = { value: 0.0 };

  // Base 60%: Dark deep blue-purple base surfaces (MeshPhysicalMaterial unlocks wet clearcoat in V2!)
  const pavement = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x18203a,
      roughness: 0.34,
      roughnessMap: pavementRoughMap,
      metalness: 0.22,
      clearcoat: 0,
      clearcoatRoughness: 1.0,
      flatShading: true,
    }),
  );
  applyAaaWetGroundShader(pavement, uWaterTime, uV2Quality, 0.96, 'road');

  const curb = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x263154,
      roughness: 0.72,
      metalness: 0.12,
      clearcoat: 0,
      clearcoatRoughness: 1.0,
      flatShading: true,
    }),
  );
  applyAaaWetGroundShader(curb, uWaterTime, uV2Quality, 0.48, 'curb');

  const sidewalk = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e2745,
      roughness: 0.8,
      metalness: 0.08,
      clearcoat: 0,
      clearcoatRoughness: 1.0,
      flatShading: true,
    }),
  );
  applyAaaWetGroundShader(sidewalk, uWaterTime, uV2Quality, 0.72, 'sidewalk');

  const sidewalkDark = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x151c33,
      roughness: 0.84,
      metalness: 0.06,
      clearcoat: 0,
      clearcoatRoughness: 1.0,
      flatShading: true,
    }),
  );
  applyAaaWetGroundShader(sidewalkDark, uWaterTime, uV2Quality, 0.76, 'sidewalkDark');

  const crosswalk = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4c5a82,
      roughness: 0.66,
      metalness: 0.08,
      flatShading: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const manhole = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a3556,
      roughness: 0.4,
      metalness: 0.68,
      flatShading: true,
    }),
  );

  // Matte dark architectural walls (subtle facet variation across blocks + AAA V2 weathering/AO/rim)
  const wallDarkA = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x19203d,
      roughness: 0.88,
      metalness: 0.06,
      flatShading: true,
    }),
  );
  applyAaaArchitectureShader(wallDarkA, uV2Quality, 'wallA');

  const wallDarkB = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x21284a,
      roughness: 0.86,
      metalness: 0.08,
      flatShading: true,
    }),
  );
  applyAaaArchitectureShader(wallDarkB, uV2Quality, 'wallB');

  const wallDarkC = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161b36,
      roughness: 0.9,
      metalness: 0.05,
      flatShading: true,
    }),
  );
  applyAaaArchitectureShader(wallDarkC, uV2Quality, 'wallC');

  const wallLandmark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262d54,
      roughness: 0.78,
      metalness: 0.12,
      flatShading: true,
    }),
  );
  applyAaaArchitectureShader(wallLandmark, uV2Quality, 'wallLandmark');

  const wallForeground = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x101429,
      roughness: 0.9,
      metalness: 0.05,
      flatShading: true,
    }),
  );
  applyAaaArchitectureShader(wallForeground, uV2Quality, 'wallFg');

  const wallDistant = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161736,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true,
    }),
  );
  applyAaaArchitectureShader(wallDistant, uV2Quality, 'wallDist');

  const roofDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x12172e,
      roughness: 0.84,
      metalness: 0.14,
      flatShading: true,
    }),
  );

  const windowDark = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0d1226,
      roughness: 0.28,
      metalness: 0.35,
      clearcoat: 0,
      clearcoatRoughness: 1.0,
      flatShading: true,
    }),
  );

  const metalPole = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x11172b,
      roughness: 0.38,
      metalness: 0.78,
      clearcoat: 0,
      clearcoatRoughness: 1.0,
      flatShading: true,
    }),
  );

  const crateDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x222946,
      roughness: 0.85,
      metalness: 0.08,
      flatShading: true,
    }),
  );

  const crateMid = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x333b5e,
      roughness: 0.82,
      metalness: 0.1,
      flatShading: true,
    }),
  );

  // Awning color blocks
  const awningMagenta = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8a245d,
      roughness: 0.74,
      metalness: 0.05,
      flatShading: true,
    }),
  );

  const awningTeal = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x166478,
      roughness: 0.76,
      metalness: 0.05,
      flatShading: true,
    }),
  );

  const awningOchre = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa66b24,
      roughness: 0.76,
      metalness: 0.05,
      flatShading: true,
    }),
  );

  const awningViolet = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x462b73,
      roughness: 0.78,
      metalness: 0.05,
      flatShading: true,
    }),
  );

  // 30% Neon emissive blocks (high-saturation self-lit, balanced against bloom)
  const neonMagenta = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff4cb0,
      emissive: 0xff1f93,
      emissiveIntensity: 1.55,
      roughness: 0.28,
      metalness: 0.05,
      flatShading: true,
    }),
  );

  const neonCyan = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6ef7ff,
      emissive: 0x00d9f5,
      emissiveIntensity: 1.45,
      roughness: 0.26,
      metalness: 0.05,
      flatShading: true,
    }),
  );

  const neonPurple = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb77dff,
      emissive: 0x8f3dff,
      emissiveIntensity: 1.38,
      roughness: 0.3,
      metalness: 0.05,
      flatShading: true,
    }),
  );

  // 10% Warm orange & mustard-yellow accents
  const neonOrange = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffa652,
      emissive: 0xff7b1c,
      emissiveIntensity: 1.38,
      roughness: 0.3,
      metalness: 0.05,
      flatShading: true,
    }),
  );

  const neonYellow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffda70,
      emissive: 0xe8ac2c,
      emissiveIntensity: 1.38,
      roughness: 0.28,
      metalness: 0.05,
      flatShading: true,
    }),
  );

  const windowWarm = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf7d682,
      emissive: 0xe5a938,
      emissiveIntensity: 1.18,
      roughness: 0.34,
      metalness: 0.0,
      flatShading: true,
    }),
  );
  applyInteriorMappingWindowShader(windowWarm, uV2Quality, false, 'warm');

  const windowCyan = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7beeff,
      emissive: 0x18cbe8,
      emissiveIntensity: 1.15,
      roughness: 0.34,
      metalness: 0.0,
      flatShading: true,
    }),
  );
  applyInteriorMappingWindowShader(windowCyan, uV2Quality, false, 'cyan');

  const kioskGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf5c465,
      emissive: 0xe68b22,
      emissiveIntensity: 1.35,
      roughness: 0.28,
      metalness: 0.0,
      flatShading: true,
    }),
  );
  applyInteriorMappingWindowShader(kioskGlow, uV2Quality, true, 'kiosk');

  const headlightWarm = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe8b0,
      emissive: 0xf0be54,
      emissiveIntensity: 1.48,
      roughness: 0.24,
      metalness: 0.0,
    }),
  );

  const taillightRed = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff4281,
      emissive: 0xe81458,
      emissiveIntensity: 1.48,
      roughness: 0.24,
      metalness: 0.0,
    }),
  );

  // Vehicles & scale silhouettes (Physical clearcoat automotive lacquer in V2!)
  const carBodyNavy = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x263259,
      roughness: 0.36,
      metalness: 0.45,
      clearcoat: 0,
      clearcoatRoughness: 1.0,
      flatShading: true,
    }),
  );

  const carBodySlate = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x313d63,
      roughness: 0.4,
      metalness: 0.42,
      clearcoat: 0,
      clearcoatRoughness: 1.0,
      flatShading: true,
    }),
  );

  const carBodyPlum = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x3b2854,
      roughness: 0.38,
      metalness: 0.44,
      clearcoat: 0,
      clearcoatRoughness: 1.0,
      flatShading: true,
    }),
  );

  const carBodyYellow = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd4a428,
      roughness: 0.42,
      metalness: 0.28,
      clearcoat: 0,
      clearcoatRoughness: 1.0,
      flatShading: true,
    }),
  );

  const carGlass = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x101830,
      roughness: 0.14,
      metalness: 0.6,
      clearcoat: 0,
      clearcoatRoughness: 1.0,
      flatShading: true,
    }),
  );

  const tireDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b0e1a,
      roughness: 0.9,
      metalness: 0.05,
      flatShading: true,
    }),
  );

  const pedestrianDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x12182d,
      roughness: 0.85,
      metalness: 0.05,
      flatShading: true,
    }),
  );

  const pedestrianMid = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x232d4f,
      roughness: 0.82,
      metalness: 0.06,
      flatShading: true,
    }),
  );

  // Rooftop cement, brick, metal, solar, foliage & puddles
  const rooftopCement = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x2d354f,
      roughness: 0.82,
      metalness: 0.08,
      clearcoat: 0,
      clearcoatRoughness: 1.0,
      flatShading: true,
    }),
  );
  applyAaaWetGroundShader(rooftopCement, uWaterTime, uV2Quality, 0.72, 'roofA');

  const rooftopCementAlt = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x252d45,
      roughness: 0.86,
      metalness: 0.06,
      clearcoat: 0,
      clearcoatRoughness: 1.0,
      flatShading: true,
    }),
  );
  applyAaaWetGroundShader(rooftopCementAlt, uWaterTime, uV2Quality, 0.74, 'roofB');

  const rooftopBrick = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x352c44,
      roughness: 0.88,
      metalness: 0.05,
      flatShading: true,
    }),
  );
  applyAaaArchitectureShader(rooftopBrick, uV2Quality, 'roofBrick');

  const rooftopWallDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161c33,
      roughness: 0.88,
      metalness: 0.08,
      flatShading: true,
    }),
  );
  applyAaaArchitectureShader(rooftopWallDark, uV2Quality, 'roofWall');

  const waterTowerBody = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x232c4a,
      roughness: 0.54,
      metalness: 0.42,
      flatShading: true,
    }),
  );

  const ductMetal = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x2c3654,
      roughness: 0.44,
      metalness: 0.56,
      clearcoat: 0,
      clearcoatRoughness: 1.0,
      flatShading: true,
    }),
  );

  const solarPanelGlass = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x16284d,
      roughness: 0.16,
      metalness: 0.72,
      clearcoat: 0,
      clearcoatRoughness: 1.0,
      flatShading: true,
    }),
  );

  const shrubDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x162f3e,
      roughness: 0.86,
      metalness: 0.04,
      flatShading: true,
    }),
  );
  applyAaaFoliageShader(shrubDark, uV2Quality, 'shrub-dark');

  const shrubTeal = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e4352,
      roughness: 0.82,
      metalness: 0.04,
      flatShading: true,
    }),
  );
  applyAaaFoliageShader(shrubTeal, uV2Quality, 'shrub-teal');

  const benchWood = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x453445,
      roughness: 0.8,
      metalness: 0.06,
      flatShading: true,
    }),
  );

  const pavilionCoreGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe696,
      emissive: 0xf0b536,
      emissiveIntensity: 1.55,
      roughness: 0.26,
      metalness: 0.0,
      flatShading: true,
    }),
  );

  const puddleSurface = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x162242,
      roughness: 0.14,
      metalness: 0.48,
      flatShading: false,
      transparent: true,
      opacity: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  applyPuddleRippleShader(puddleSurface, uWaterTime);

  const rooftopCrack = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x121728,
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const plantLeafGreen = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1c4a3c,
      roughness: 0.84,
      metalness: 0.03,
      flatShading: true,
    }),
  );
  applyAaaFoliageShader(plantLeafGreen, uV2Quality, 'leaf-green');

  const woodBrown = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x54392e,
      roughness: 0.84,
      metalness: 0.05,
      flatShading: true,
    }),
  );

  const windowColdWhite = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4e6fa,
      emissive: 0xa9cbf0,
      emissiveIntensity: 1.08,
      roughness: 0.34,
      metalness: 0.0,
      flatShading: true,
    }),
  );
  applyInteriorMappingWindowShader(windowColdWhite, uV2Quality, false, 'cold');

  const warmWhiteGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff0d4,
      emissive: 0xf0d6a4,
      emissiveIntensity: 1.12,
      roughness: 0.32,
      metalness: 0.0,
      flatShading: true,
    }),
  );

  const neonTeal = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x45e8c8,
      emissive: 0x16c9a8,
      emissiveIntensity: 1.32,
      roughness: 0.28,
      metalness: 0.04,
      flatShading: true,
    }),
  );

  const signBlue = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4aa3ff,
      emissive: 0x2278e8,
      emissiveIntensity: 1.24,
      roughness: 0.3,
      metalness: 0.05,
      flatShading: true,
    }),
  );

  // Canal, river, lake & sea water (GPU vertex + fragment ripple shader for smooth rhythmic motion)
  const canalWater = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x101c3a,
      roughness: 0.18,
      metalness: 0.45,
      clearcoat: 0,
      clearcoatRoughness: 1.0,
      flatShading: false,
    }),
  );
  applyWaterRippleShader(canalWater, uWaterTime);

  const stoneEmbankment = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x293148,
      roughness: 0.84,
      metalness: 0.08,
      flatShading: true,
    }),
  );
  applyAaaArchitectureShader(stoneEmbankment, uV2Quality, 'stoneA');

  const stoneEmbankmentDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b2134,
      roughness: 0.88,
      metalness: 0.06,
      flatShading: true,
    }),
  );
  applyAaaArchitectureShader(stoneEmbankmentDark, uV2Quality, 'stoneB');

  const bargeHull = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x192036,
      roughness: 0.68,
      metalness: 0.24,
      flatShading: true,
    }),
  );

  const bargeDeck = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x47332c,
      roughness: 0.86,
      metalness: 0.04,
      flatShading: true,
    }),
  );

  const lifebuoyOrange = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd95626,
      roughness: 0.64,
      metalness: 0.06,
      flatShading: true,
    }),
  );

  const bucketBlue = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x21587a,
      roughness: 0.56,
      metalness: 0.08,
      flatShading: true,
    }),
  );

  const netDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2b3648,
      roughness: 0.9,
      metalness: 0.04,
      flatShading: true,
    }),
  );

  const cloudBlock = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x24214d,
      transparent: true,
      opacity: 0.42,
      fog: false,
      depthWrite: false,
    }),
  );

  const moonGlow = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf4f0d8,
      fog: false,
    }),
  );

  const safetyYellow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdca824,
      roughness: 0.72,
      metalness: 0.04,
      flatShading: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const brickRedDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4a242b,
      roughness: 0.88,
      metalness: 0.05,
      flatShading: true,
    }),
  );
  applyAaaArchitectureShader(brickRedDark, uV2Quality, 'brickRed');

  const containerTeal = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b485a,
      roughness: 0.7,
      metalness: 0.24,
      flatShading: true,
    }),
  );

  const containerRust = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c2f2a,
      roughness: 0.76,
      metalness: 0.2,
      flatShading: true,
    }),
  );

  const oilStain = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x090b16,
      roughness: 0.22,
      metalness: 0.38,
      flatShading: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const burlapTan = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b5a47,
      roughness: 0.9,
      metalness: 0.02,
      flatShading: true,
    }),
  );

  const sofaPlum = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x482c3f,
      roughness: 0.92,
      metalness: 0.03,
      flatShading: true,
    }),
  );

  const ceramicCream = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc9c2b2,
      roughness: 0.56,
      metalness: 0.06,
      flatShading: true,
    }),
  );

  const slateBoard = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161d29,
      roughness: 0.88,
      metalness: 0.06,
      flatShading: true,
    }),
  );

  const fireRed = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb82e36,
      roughness: 0.52,
      metalness: 0.22,
      flatShading: true,
    }),
  );

  const glassPaleBlue = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9ec8e8,
      emissive: 0x4f7ea8,
      emissiveIntensity: 0.35,
      roughness: 0.16,
      metalness: 0.25,
      transparent: true,
      opacity: 0.42,
      flatShading: true,
    }),
  );

  const awningRedBrown = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5e2c2a,
      roughness: 0.8,
      metalness: 0.04,
      flatShading: true,
    }),
  );

  const grassDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x162624,
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    }),
  );

  const mountainDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x141730,
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true,
    }),
  );

  const soilBrown = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x362a26,
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true,
    }),
  );

  const concreteLight = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3c4352,
      roughness: 0.84,
      metalness: 0.06,
      flatShading: true,
    }),
  );
  applyAaaArchitectureShader(concreteLight, uV2Quality, 'concreteLt');

  const rainLine = trackMat(
    new THREE.LineBasicMaterial({
      color: 0xb6d6ff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }),
  );

  // Soft feathered intermittent ripple reflection texture for canal, river, lake & sea water
  const createWaterRippleTexture = (hexColor: string): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 96, 256);

    for (let y = 14; y < 242; y += 13) {
      const t = y / 256;
      const alpha = Math.sin(t * Math.PI) * 0.82;
      const bandW = 28 + ((y * 19) % 34) * (1 - Math.abs(t - 0.5) * 0.85);
      const xOffset = (((y * 11) % 13) - 6) * 0.8;
      const cx = 48 + xOffset;
      const grad = ctx.createRadialGradient(cx, y, 2, cx, y, bandW * 0.55);
      grad.addColorStop(0.0, hexColor);
      grad.addColorStop(0.55, hexColor);
      grad.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.globalAlpha = alpha;
      ctx.fillStyle = grad;
      ctx.fillRect(cx - bandW * 0.58, y - 5, bandW * 1.16, 10);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return trackTex(tex);
  };

  // GPU shader-animated reflection streaks (softly distorting over time)
  const createReflMat = (
    tex: THREE.Texture,
    opacity: number,
    mode: 'water' | 'puddle',
  ) => {
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    applyReflectionRippleShader(mat, uWaterTime, mode);
    return mat;
  };

  const reflMagenta = createReflMat(reflMagentaTex, 0.40, 'puddle');
  const reflCyan = createReflMat(reflCyanTex, 0.36, 'puddle');
  const reflPurple = createReflMat(reflPurpleTex, 0.32, 'puddle');
  const reflWarm = createReflMat(reflWarmTex, 0.30, 'puddle');
  const reflCold = createReflMat(reflColdTex, 0.34, 'puddle');

  const waterReflMagenta = createReflMat(createWaterRippleTexture('#ff3aa8'), 0.44, 'water');
  const waterReflCyan = createReflMat(createWaterRippleTexture('#1cf2ff'), 0.42, 'water');
  const waterReflWarm = createReflMat(createWaterRippleTexture('#ffc64f'), 0.44, 'water');
  const waterReflPurple = createReflMat(createWaterRippleTexture('#9d54ff'), 0.36, 'water');
  const waterReflCold = createReflMat(createWaterRippleTexture('#cde4ff'), 0.38, 'water');

  const haloMagenta = trackMat(
    new THREE.MeshBasicMaterial({
      map: haloMagentaTex,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const haloWarm = trackMat(
    new THREE.MeshBasicMaterial({
      map: haloWarmTex,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const mistMagenta = trackMat(
    new THREE.MeshBasicMaterial({
      map: mistMagentaTex,
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const mistCyan = trackMat(
    new THREE.MeshBasicMaterial({
      map: mistCyanTex,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const mistPurple = trackMat(
    new THREE.MeshBasicMaterial({
      map: mistPurpleTex,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const contactShadow = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const lightConeWarm = trackMat(createVolumetricShaftMaterial(0xffcf78, 0.24));
  const lightConeCyan = trackMat(createVolumetricShaftMaterial(0x46ecff, 0.22));
  const lightConeMagenta = trackMat(createVolumetricShaftMaterial(0xff52b8, 0.2));
  const steamPlume = trackMat(createV2SteamPlumeMaterial(uWaterTime, 0x9ec8ff));
  // Low-lying drifting haze bank hugging the pavement (horizontal drift; distinct from rising vent steam)
  const groundMist = trackMat(createV2GroundMistMaterial(uWaterTime, 0x8fb6c9, 0.18));

  // Breakdown Mode Overrides
  const clayOverride = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7c89a8,
      roughness: 0.86,
      metalness: 0.04,
      flatShading: true,
    }),
  );

  const clayAccent = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa4b0cc,
      roughness: 0.78,
      metalness: 0.06,
      flatShading: true,
    }),
  );

  const lightmapDarkOverride = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x080a16,
      roughness: 0.96,
      metalness: 0.02,
      flatShading: true,
    }),
  );

  const wireframeLine = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x52e5ff,
      transparent: true,
      opacity: 0.52,
    }),
  );

  // Capture baseline emissive & additive glow values for non-destructive slider & quality scaling
  const emissiveBaselines: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = [];
  for (const m of allMaterials) {
    if (m instanceof THREE.MeshStandardMaterial && m.emissiveIntensity > 0) {
      emissiveBaselines.push({ mat: m, base: m.emissiveIntensity });
    }
  }
  const reflectionOverlayMats = new Set<THREE.MeshBasicMaterial>([
    reflMagenta,
    reflCyan,
    reflPurple,
    reflWarm,
    reflCold,
    waterReflMagenta,
    waterReflCyan,
    waterReflWarm,
    waterReflPurple,
    waterReflCold,
  ]);
  const glowOverlayBaselines: Array<{ mat: THREE.MeshBasicMaterial; base: number; isReflection: boolean }> = [
    reflMagenta,
    reflCyan,
    reflPurple,
    reflWarm,
    reflCold,
    waterReflMagenta,
    waterReflCyan,
    waterReflWarm,
    waterReflPurple,
    waterReflCold,
    haloMagenta,
    haloWarm,
  ].map((mat) => ({ mat, base: mat.opacity, isReflection: reflectionOverlayMats.has(mat) }));
  const volumetricConeMats = [lightConeWarm, lightConeCyan, lightConeMagenta];

  // Capture lossless baseline PBR properties for every MeshStandardMaterial
  interface StandardBaseline {
    mat: THREE.MeshStandardMaterial;
    flatShading: boolean;
    roughness: number;
    metalness: number;
    envMapIntensity: number;
    map: THREE.Texture | null;
    emissiveMap: THREE.Texture | null;
    normalMap: THREE.Texture | null;
    normalScaleX: number;
    normalScaleY: number;
    bumpMap: THREE.Texture | null;
    bumpScale: number;
    roughnessMap: THREE.Texture | null;
  }
  const standardBaselines: StandardBaseline[] = [];
  for (const m of allMaterials) {
    if (m instanceof THREE.MeshStandardMaterial) {
      standardBaselines.push({
        mat: m,
        flatShading: m.flatShading,
        roughness: m.roughness,
        metalness: m.metalness,
        envMapIntensity: m.envMapIntensity,
        map: m.map,
        emissiveMap: m.emissiveMap,
        normalMap: m.normalMap,
        normalScaleX: m.normalScale.x,
        normalScaleY: m.normalScale.y,
        bumpMap: m.bumpMap,
        bumpScale: m.bumpScale,
        roughnessMap: m.roughnessMap,
      });
    }
  }
  contactShadow.name = 'contactShadow';
  const baseContactShadowOpacity = contactShadow.opacity;

  // Cinema-Grade Stylized PBR Material Classes for Version 2
  const brickMats = new Set<THREE.MeshStandardMaterial>([rooftopBrick, brickRedDark]);
  const concretePanelMats = new Set<THREE.MeshStandardMaterial>([
    wallDarkA,
    wallDarkB,
    wallDarkC,
    wallLandmark,
    wallForeground,
    wallDistant,
    roofDark,
    rooftopWallDark,
    concreteLight,
    slateBoard,
  ]);
  const paverGroundMats = new Set<THREE.MeshStandardMaterial>([
    sidewalk,
    sidewalkDark,
    curb,
    rooftopCement,
    rooftopCementAlt,
    stoneEmbankment,
    stoneEmbankmentDark,
  ]);
  const matteFoliageMats = new Set<THREE.MeshStandardMaterial>([
    shrubDark,
    shrubTeal,
    plantLeafGreen,
    grassDark,
    mountainDark,
    soilBrown,
    tireDark,
    pedestrianDark,
    pedestrianMid,
    netDark,
    rooftopCrack,
    crosswalk,
    safetyYellow,
    burlapTan,
    sofaPlum,
    crateDark,
    crateMid,
  ]);
  const woodSheenMats = new Set<THREE.MeshStandardMaterial>([
    benchWood,
    woodBrown,
    bargeDeck,
  ]);
  const ribbedMetalMats = new Set<THREE.MeshStandardMaterial>([
    metalPole,
    manhole,
    ductMetal,
    waterTowerBody,
    containerTeal,
    containerRust,
    bargeHull,
  ]);
  const paintedSheenMats = new Set<THREE.MeshStandardMaterial>([
    carBodyNavy,
    carBodySlate,
    carBodyPlum,
    carBodyYellow,
    awningMagenta,
    awningTeal,
    awningOchre,
    awningViolet,
    awningRedBrown,
    lifebuoyOrange,
    bucketBlue,
    ceramicCream,
    fireRed,
  ]);
  const reflectiveMats = new Set<THREE.MeshStandardMaterial>([
    pavement,
    puddleSurface,
    canalWater,
    carGlass,
    solarPanelGlass,
    windowDark,
    glassPaleBlue,
    oilStain,
  ]);
  const litWindowMats = new Set<THREE.MeshStandardMaterial>([
    windowWarm,
    windowCyan,
    windowColdWhite,
  ]);
  const neonTubeMats = new Set<THREE.MeshStandardMaterial>([
    neonMagenta,
    neonCyan,
    neonPurple,
    neonOrange,
    neonYellow,
    neonTeal,
    signBlue,
    pavilionCoreGlow,
  ]);

  // Distinct deterministic ballast seeds per neon tube channel so signs sputter independently
  const neonTubeFlickerSeeds = new Map<THREE.MeshStandardMaterial, number>([
    [neonMagenta, 1.1],
    [neonCyan, 2.7],
    [neonPurple, 4.3],
    [neonOrange, 5.9],
    [neonYellow, 7.5],
    [neonTeal, 9.1],
    [signBlue, 10.7],
    [pavilionCoreGlow, 12.3],
  ]);

  // Synchronized road/water reflections & halos follow their corresponding neon channel seed
  const overlayFlickerSeeds = new Map<THREE.MeshBasicMaterial, number>([
    [reflMagenta, 1.1],
    [waterReflMagenta, 1.1],
    [haloMagenta, 1.1],
    [reflCyan, 2.7],
    [waterReflCyan, 2.7],
    [reflPurple, 4.3],
    [waterReflPurple, 4.3],
    [reflWarm, 5.9],
    [waterReflWarm, 5.9],
    [haloWarm, 5.9],
  ]);

  let currentNeonScale = 1;
  let currentFlickerIntensity = 0.3;
  let lastFlickerTime = 0;
  let currentQuality: RenderQuality = 'low';

  const applyEmissiveScale = (elapsed = lastFlickerTime) => {
    const qualityBoost = currentQuality === 'high' ? 1.24 : 1.0;
    const hasFlicker = currentFlickerIntensity > 0.001;
    for (const entry of emissiveBaselines) {
      let flickerMul = 1.0;
      if (hasFlicker) {
        const seed = neonTubeFlickerSeeds.get(entry.mat);
        if (seed !== undefined) {
          flickerMul = computeNeonFlickerFactor(elapsed, seed, currentFlickerIntensity);
        }
      }
      entry.mat.emissiveIntensity = entry.base * currentNeonScale * qualityBoost * flickerMul;
    }
  };

  const applyGlowOverlays = (elapsed = lastFlickerTime) => {
    const s = Math.max(0, currentNeonScale);
    const overlayFactor = s <= 0 ? 0 : Math.pow(s, 0.85);
    const qualityReflBoost = currentQuality === 'high' ? 1.38 : 1.0;
    const qualityHaloBoost = currentQuality === 'high' ? 1.22 : 1.0;
    const hasFlicker = currentFlickerIntensity > 0.001;
    for (const entry of glowOverlayBaselines) {
      const mul = entry.isReflection
        ? overlayFactor * qualityReflBoost
        : overlayFactor * qualityHaloBoost;
      let flickerMul = 1.0;
      if (hasFlicker) {
        const seed = overlayFlickerSeeds.get(entry.mat);
        if (seed !== undefined) {
          const rawFlicker = computeNeonFlickerFactor(elapsed, seed, currentFlickerIntensity);
          flickerMul = 1.0 + (rawFlicker - 1.0) * 0.72;
        }
      }
      entry.mat.opacity = Math.min(1, Math.max(0, entry.base * mul * flickerMul));
    }
    for (const coneMat of volumetricConeMats) {
      const baseOp = (coneMat.userData.baseOpacity as number) ?? 0.2;
      coneMat.uniforms.uOpacity.value = Math.min(0.42, baseOp * overlayFactor * qualityHaloBoost);
    }
  };

  const setNeonGlowScale = (scale: number) => {
    currentNeonScale = Math.max(0, scale);
    applyEmissiveScale();
    applyGlowOverlays();
  };

  const setNeonFlicker = (intensity: number) => {
    currentFlickerIntensity = Math.max(0, Math.min(1, intensity));
    applyEmissiveScale();
    applyGlowOverlays();
  };

  const setQualityMode = (quality: RenderQuality) => {
    if (quality === currentQuality) return;
    currentQuality = quality;
    const isHigh = quality === 'high';
    uV2Quality.value = isHigh ? 1.0 : 0.0;
    const highPbr = isHigh ? ensureHighPbrAssets() : null;

    for (const b of standardBaselines) {
      const m = b.mat;
      const prevFlat = m.flatShading;
      const prevMap = m.map;
      const prevEmissiveMap = m.emissiveMap;
      const prevNormal = m.normalMap;
      const prevBump = m.bumpMap;
      const prevRoughMap = m.roughnessMap;

      if (!isHigh || !highPbr) {
        // Version 1 (Low-Poly base): exact flat-shaded untextured low-poly restoration
        m.flatShading = b.flatShading;
        m.roughness = b.roughness;
        m.metalness = b.metalness;
        m.envMapIntensity = b.envMapIntensity;
        m.map = b.map;
        m.emissiveMap = b.emissiveMap;
        m.normalMap = b.normalMap;
        m.normalScale.set(b.normalScaleX, b.normalScaleY);
        m.bumpMap = b.bumpMap;
        m.bumpScale = b.bumpScale;
        m.roughnessMap = b.roughnessMap;
        if (m instanceof THREE.MeshPhysicalMaterial) {
          m.clearcoat = 0;
          m.clearcoatRoughness = 1.0;
        }
      } else {
        // Version 2 (AAA Cinema High-Poly PBR): 512px tactile maps + clearcoat + HDR Neon PMREM + AAA shaders
        m.bumpMap = null;
        m.bumpScale = 0;

        if (m === clayOverride || m === clayAccent) {
          m.flatShading = false;
          m.roughness = Math.max(0.62, b.roughness - 0.12);
          m.envMapIntensity = 1.28;
          m.map = null;
          m.emissiveMap = null;
          m.normalMap = null;
        } else if (m === lightmapDarkOverride) {
          m.flatShading = false;
        } else if (reflectiveMats.has(m)) {
          m.flatShading = false;
          if (m === pavement) {
            m.roughness = 0.42;
            m.metalness = 0.16;
            m.normalMap = highPbr.wetAsphaltNormalMap;
            m.normalScale.set(0.65, 0.65);
            m.roughnessMap = highPbr.refinedWetPavementRoughMap;
            m.envMapIntensity = 1.65;
            if (m instanceof THREE.MeshPhysicalMaterial) {
              m.clearcoat = 0.88;
              m.clearcoatRoughness = 0.05;
            }
          } else if (m === canalWater) {
            m.roughness = 0.06;
            m.metalness = 0.56;
            m.envMapIntensity = 1.65;
            if (m instanceof THREE.MeshPhysicalMaterial) {
              m.clearcoat = 1.0;
              m.clearcoatRoughness = 0.05;
            }
          } else if (m === puddleSurface) {
            // Balanced dark glassy rainwater (eliminates chrome swirl hotspots on V1 puddle discs)
            m.roughness = 0.14;
            m.metalness = 0.32;
            m.envMapIntensity = 0.95;
          } else if (m === windowDark) {
            m.roughness = 0.08;
            m.metalness = 0.62;
            m.map = highPbr.darkGlassMap;
            m.envMapIntensity = 1.85;
            if (m instanceof THREE.MeshPhysicalMaterial) {
              m.clearcoat = 1.0;
              m.clearcoatRoughness = 0.05;
            }
          } else if (m === glassPaleBlue) {
            m.roughness = 0.1;
            m.metalness = 0.36;
            m.map = highPbr.storefrontInteriorMap;
            m.envMapIntensity = 1.55;
          } else {
            m.roughness = Math.max(0.06, b.roughness * 0.5);
            m.metalness = Math.min(0.84, b.metalness + 0.16);
            m.envMapIntensity = 1.75;
            if (m instanceof THREE.MeshPhysicalMaterial) {
              m.clearcoat = 0.92;
              m.clearcoatRoughness = 0.06;
            }
          }
        } else if (brickMats.has(m)) {
          m.flatShading = false;
          m.roughness = 0.86;
          m.metalness = 0.04;
          m.envMapIntensity = 0.85;
          m.map = highPbr.brickPbr.albedo;
          m.normalMap = highPbr.brickPbr.normal;
          m.normalScale.set(1.18, 1.18);
          m.roughnessMap = highPbr.brickPbr.roughness;
        } else if (paverGroundMats.has(m)) {
          m.flatShading = false;
          m.roughness = 0.58;
          m.metalness = 0.08;
          m.envMapIntensity = 1.22;
          m.map = highPbr.paverPbr.albedo;
          m.normalMap = highPbr.paverPbr.normal;
          m.normalScale.set(1.02, 1.02);
          m.roughnessMap = highPbr.paverPbr.roughness;
          if (m instanceof THREE.MeshPhysicalMaterial) {
            // Modulated per-pixel by aaaPuddle in applyAaaWetGroundShader
            m.clearcoat = 0.72;
            m.clearcoatRoughness = 0.06;
          }
        } else if (concretePanelMats.has(m)) {
          m.flatShading = false;
          m.roughness = Math.min(0.86, Math.max(0.7, b.roughness * 0.92));
          m.metalness = Math.max(0.06, b.metalness);
          m.envMapIntensity = 1.05;
          m.map = highPbr.concretePbr.albedo;
          m.normalMap = highPbr.concretePbr.normal;
          m.normalScale.set(0.88, 0.88);
          m.roughnessMap = highPbr.concretePbr.roughness;
        } else if (woodSheenMats.has(m)) {
          m.flatShading = false;
          m.roughness = 0.52;
          m.metalness = 0.06;
          m.envMapIntensity = 1.25;
          m.map = highPbr.timberPbr.albedo;
          m.normalMap = highPbr.timberPbr.normal;
          m.normalScale.set(1.05, 1.05);
          m.roughnessMap = highPbr.timberPbr.roughness;
        } else if (ribbedMetalMats.has(m)) {
          m.flatShading = false;
          m.roughness = Math.max(0.2, b.roughness * 0.58);
          m.metalness = Math.min(0.9, b.metalness + 0.16);
          m.envMapIntensity = 1.75;
          m.map = highPbr.metalPbr.albedo;
          m.normalMap = highPbr.metalPbr.normal;
          m.normalScale.set(0.78, 0.78);
          m.roughnessMap = highPbr.metalPbr.roughness;
          if (m instanceof THREE.MeshPhysicalMaterial) {
            m.clearcoat = 0.28;
            m.clearcoatRoughness = 0.2;
          }
        } else if (paintedSheenMats.has(m)) {
          m.flatShading = false;
          const isCarBody =
            m === carBodyNavy ||
            m === carBodySlate ||
            m === carBodyPlum ||
            m === carBodyYellow;
          m.roughness = isCarBody ? 0.14 : Math.max(0.26, b.roughness * 0.65);
          m.metalness = isCarBody ? 0.72 : Math.min(0.42, b.metalness + 0.1);
          m.envMapIntensity = isCarBody ? 2.05 : 1.35;
          if (isCarBody && m instanceof THREE.MeshPhysicalMaterial) {
            m.clearcoat = 1.0;
            m.clearcoatRoughness = 0.06;
          }
        } else if (litWindowMats.has(m)) {
          m.flatShading = false;
          m.roughness = 0.08;
          m.metalness = 0.22;
          m.envMapIntensity = 1.55;
          m.map = highPbr.windowInteriorMap;
          m.emissiveMap = highPbr.windowInteriorMap;
        } else if (m === kioskGlow) {
          m.flatShading = false;
          m.roughness = 0.08;
          m.metalness = 0.24;
          m.envMapIntensity = 1.6;
          m.map = highPbr.storefrontInteriorMap;
          m.emissiveMap = highPbr.storefrontInteriorMap;
        } else if (neonTubeMats.has(m)) {
          m.flatShading = false;
          m.roughness = 0.12;
          m.metalness = 0.12;
          m.envMapIntensity = 1.45;
          m.emissiveMap = highPbr.neonTubeMap;
        } else if (matteFoliageMats.has(m)) {
          m.flatShading = false;
          m.roughness = Math.min(0.88, Math.max(0.76, b.roughness * 0.94));
          m.metalness = Math.min(0.04, b.metalness);
          m.envMapIntensity = 0.9;
        } else {
          // Other warm glows / headlights / taillights
          m.flatShading = false;
          m.roughness = Math.max(0.14, b.roughness * 0.74);
          m.envMapIntensity = 1.35;
        }
      }

      if (
        prevFlat !== m.flatShading ||
        prevMap !== m.map ||
        prevEmissiveMap !== m.emissiveMap ||
        prevNormal !== m.normalMap ||
        prevBump !== m.bumpMap ||
        prevRoughMap !== m.roughnessMap
      ) {
        m.needsUpdate = true;
      }
    }

    // Reinforce contact shadow grounding & neon luminance in Version 2
    contactShadow.opacity = isHigh ? Math.min(0.95, baseContactShadowOpacity * 1.32) : baseContactShadowOpacity;
    applyEmissiveScale();
    applyGlowOverlays();
  };

  let horrorSuite: HorrorMaterialSuite | null = null;

  return {
    pavement,
    curb,
    sidewalk,
    sidewalkDark,
    crosswalk,
    manhole,
    wallDarkA,
    wallDarkB,
    wallDarkC,
    wallLandmark,
    wallForeground,
    wallDistant,
    roofDark,
    windowDark,
    metalPole,
    crateDark,
    crateMid,
    awningMagenta,
    awningTeal,
    awningOchre,
    awningViolet,
    neonMagenta,
    neonCyan,
    neonPurple,
    neonOrange,
    neonYellow,
    windowWarm,
    windowCyan,
    kioskGlow,
    headlightWarm,
    taillightRed,
    carBodyNavy,
    carBodySlate,
    carBodyPlum,
    carBodyYellow,
    carGlass,
    tireDark,
    pedestrianDark,
    pedestrianMid,
    rooftopCement,
    rooftopCementAlt,
    rooftopCrack,
    rooftopBrick,
    rooftopWallDark,
    waterTowerBody,
    ductMetal,
    solarPanelGlass,
    shrubDark,
    shrubTeal,
    plantLeafGreen,
    benchWood,
    woodBrown,
    pavilionCoreGlow,
    windowColdWhite,
    warmWhiteGlow,
    neonTeal,
    signBlue,
    puddleSurface,
    canalWater,
    stoneEmbankment,
    stoneEmbankmentDark,
    bargeHull,
    bargeDeck,
    lifebuoyOrange,
    bucketBlue,
    netDark,
    cloudBlock,
    moonGlow,
    safetyYellow,
    brickRedDark,
    containerTeal,
    containerRust,
    oilStain,
    burlapTan,
    sofaPlum,
    ceramicCream,
    slateBoard,
    fireRed,
    glassPaleBlue,
    awningRedBrown,
    grassDark,
    mountainDark,
    soilBrown,
    concreteLight,
    rainLine,
    reflMagenta,
    reflCyan,
    reflPurple,
    reflWarm,
    reflCold,
    waterReflMagenta,
    waterReflCyan,
    waterReflWarm,
    waterReflPurple,
    waterReflCold,
    haloMagenta,
    haloWarm,
    mistMagenta,
    mistCyan,
    mistPurple,
    contactShadow,
    lightConeWarm,
    lightConeCyan,
    lightConeMagenta,
    steamPlume,
    groundMist,
    clayOverride,
    clayAccent,
    lightmapDarkOverride,
    wireframeLine,
    uShaderTime: uWaterTime,
    uV2Quality,
    updateShaders: (elapsed: number) => {
      uWaterTime.value = elapsed;
      lastFlickerTime = elapsed;
      if (currentFlickerIntensity > 0.001) {
        applyEmissiveScale(elapsed);
        applyGlowOverlays(elapsed);
      }
    },
    setNeonGlowScale,
    setNeonFlicker,
    setQualityMode,
    getHorrorSuite: () => {
      if (!horrorSuite) {
        horrorSuite = createHorrorMaterialSuite(uWaterTime);
      }
      return horrorSuite;
    },
    peekHorrorSuite: () => horrorSuite,
    disposeHorrorSuite: () => {
      if (horrorSuite) {
        horrorSuite.dispose();
        horrorSuite = null;
      }
    },
    textures,
    allMaterials,
  };
}
