import * as THREE from 'three';
import { createV2RainCurtain } from './aaaShaders';
import { tagMesh } from './geometryBuilders';
import { SceneMaterialLibrary } from './materials';
import { HORROR_ROOM_SPECS, isHorrorInteriorSceneId } from './horrorSpecs';
import { createSoftMoteField, mergeLayerWireframeGroup, optimizeStaticLayer } from './sceneOptimizer';
import { HighDetailCandidate, SceneId, TaggedMeshData, WorldSceneBundle } from './types';
import {
  V2MaterialBucket,
  classifyV2Candidate,
  computeBuildingDetailPlan,
  getSceneV2MoodConfig,
} from './v2DetailRules';

type DetailLayerName = 'focal' | 'surround' | 'ground' | 'props';

const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scl = new THREE.Vector3();
const _localCenter = new THREE.Vector3();
const _localSize = new THREE.Vector3();
const _worldCenter = new THREE.Vector3();

/**
 * High-poly Version 2 beveled architectural block with smooth multi-segment bevels and rounded corners.
 * Pivoted at bottom-center (y = 0..height, centered in X and Z).
 */
function createV2BeveledBoxGeometry(
  width: number,
  height: number,
  depth: number,
  bevel = 0.04,
  bevelSegments = 4,
  curveSegments = 12,
): THREE.BufferGeometry {
  const b = Math.min(bevel, width * 0.2, depth * 0.2, height * 0.2);
  const hw = Math.max(0.002, width * 0.5 - b);
  const hd = Math.max(0.002, depth * 0.5 - b);
  const r = Math.min(b * 0.65, hw * 0.45, hd * 0.45);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  shape.closePath();

  const extrudeDepth = Math.max(0.01, height - b * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments,
    curveSegments,
  });

  // Rotate so extrusion runs upward along +Y, and bottom sits cleanly at y = 0
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, b, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Centered high-poly Version 2 beveled architectural block (y = -height/2..+height/2).
 * Drop-in replacement for rough flat-box architectural trim, belts, sills, lintels, and caps.
 */
function createV2CenteredBeveledBoxGeometry(
  width: number,
  height: number,
  depth: number,
  bevel = 0.018,
  bevelSegments = 4,
  curveSegments = 12,
): THREE.BufferGeometry {
  const geo = createV2BeveledBoxGeometry(width, height, depth, bevel, bevelSegments, curveSegments);
  geo.translate(0, -height * 0.5, 0);
  return geo;
}

function isInsideDynamicBranch(obj: THREE.Object3D, stopRoot: THREE.Object3D): boolean {
  let curr: THREE.Object3D | null = obj;
  while (curr && curr !== stopRoot) {
    if (curr.userData?.isDynamic) return true;
    curr = curr.parent;
  }
  return false;
}

/**
 * Lightweight O(n) pre-batching snapshot of static mesh bounding boxes.
 * Must be called BEFORE `optimizeStaticWorld()` so individual static blocks can be recorded
 * with zero geometry allocations, allowing Version 2 high-poly detail generation to be deferred
 * lazily until the user switches to Version 2.
 */
export function captureHighDetailCandidates(
  world: WorldSceneBundle,
): HighDetailCandidate[] {
  const candidates: HighDetailCandidate[] = [];
  const sourceGroups: Array<{ group: THREE.Group; layer: DetailLayerName }> = [
    { group: world.focalGroup, layer: 'focal' },
    { group: world.propsGroup, layer: 'props' },
    { group: world.surroundGroup, layer: 'surround' },
  ];

  world.rootGroup.updateWorldMatrix(true, true);

  for (const { group, layer } of sourceGroups) {
    const maxDistSq = layer === 'surround' ? 46 * 46 : 68 * 68;

    group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj instanceof THREE.InstancedMesh) return;
      if (isInsideDynamicBranch(obj, group)) return;
      if (Array.isArray(obj.material)) return;

      const meta = obj.userData.breakdown as TaggedMeshData | undefined;
      if (!meta || meta.isSky || meta.isReflection || meta.isOverlay) return;
      // Skip V1-only low-poly stand-ins (replaced in V2) and already-sculpted V2 non-emissive models;
      // keep V2 emissive lamp bulbs so Fresnel volumetric light shafts hang beneath sculpted luminaires.
      if (meta.qualityTier === 'low') return;
      if (meta.qualityTier === 'high' && !meta.isEmissive) return;

      const geo = obj.geometry;
      if (!geo.boundingBox) {
        geo.computeBoundingBox();
      }
      const bb = geo.boundingBox;
      if (!bb) return;

      obj.matrixWorld.decompose(_pos, _quat, _scl);
      bb.getCenter(_localCenter);
      bb.getSize(_localSize);

      const w = Math.abs(_localSize.x * _scl.x);
      const h = Math.abs(_localSize.y * _scl.y);
      const d = Math.abs(_localSize.z * _scl.z);
      if (w < 0.04 || h < 0.04 || d < 0.04) return;

      _worldCenter.copy(_localCenter).multiply(_scl).applyQuaternion(_quat).add(_pos);
      if (_worldCenter.x * _worldCenter.x + _worldCenter.z * _worldCenter.z > maxDistSq) {
        return;
      }

      candidates.push({
        layer,
        mat: obj.material,
        worldCenter: [_worldCenter.x, _worldCenter.y, _worldCenter.z],
        quat: [_quat.x, _quat.y, _quat.z, _quat.w],
        w,
        h,
        d,
        worldBottomY: _worldCenter.y - h * 0.5,
      });
    });
  }

  world.highDetailCandidates = candidates;
  return candidates;
}

/**
 * Creates a single-draw-call GPU-animated atmospheric bokeh mote field for Version 2.
 * Uses `mats.uShaderTime` so per-frame animation requires zero CPU updates or GC allocations.
 */
function createV2AtmosphericMotes(
  count: number,
  primaryHex: number,
  secondaryHex: number,
  isIndoor: boolean,
  uTime: { value: number },
  seedStart: number,
): THREE.Points {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const sizes = new Float32Array(count);

  const cPrimary = new THREE.Color(primaryHex);
  const cSecondary = new THREE.Color(secondaryHex);
  const cWarmWhite = new THREE.Color(0xfff1d6);
  const tmpColor = new THREE.Color();

  let s = (seedStart * 9973 + 137) % 2147483647;
  if (s <= 0) s += 2147483646;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const spreadX = isIndoor ? 24 : 42;
  const spreadZ = isIndoor ? 24 : 42;
  const minY = isIndoor ? 0.8 : 0.6;
  const maxY = isIndoor ? 6.5 : 13.5;

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rand() - 0.5) * spreadX;
    positions[i * 3 + 1] = minY + rand() * (maxY - minY);
    positions[i * 3 + 2] = (rand() - 0.5) * spreadZ;

    const roll = rand();
    if (roll < 0.48) tmpColor.copy(cPrimary);
    else if (roll < 0.84) tmpColor.copy(cSecondary);
    else tmpColor.copy(cWarmWhite);

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;

    phases[i] = rand() * Math.PI * 2;
    sizes[i] = 10 + rand() * 18;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime,
    },
    vertexShader: `
      uniform float uTime;
      attribute vec3 aColor;
      attribute float aPhase;
      attribute float aSize;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        float t = uTime * 0.42 + aPhase;
        p.x += sin(t * 0.9 + aPhase * 2.0) * 0.62;
        p.y += sin(t * 0.65 + aPhase) * 0.36;
        p.z += cos(t * 0.82 - aPhase * 1.5) * 0.55;

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        float dist = max(1.0, -mvPos.z);
        gl_PointSize = clamp(aSize * (16.0 / dist), 1.5, 11.0);
        gl_Position = projectionMatrix * mvPos;

        vColor = aColor;
        vAlpha = 0.24 + 0.32 * (0.5 + 0.5 * sin(uTime * 1.35 + aPhase * 3.1));
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float glow = pow(1.0 - d, 2.2);
        gl_FragColor = vec4(vColor, glow * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  points.name = 'v2AtmosphericMotes';
  points.frustumCulled = false;
  points.renderOrder = 5;
  points.userData.breakdown = {
    originalMaterial: mat,
    isOverlay: true,
  } satisfies TaggedMeshData;
  return points;
}

/**
 * Lazily builds Version 2 ("Cinema High-Poly Overhaul") architectural micro-assemblies,
 * volumetric streetlamp cones, HVAC/conduits, deep window frames, multi-tier foliage,
 * GPU atmospheric bokeh motes, and dual-tone cinematic rim/bounce lighting.
 * All static geometry & order-independent overlays are batch-merged per layer.
 */
export function buildHighQualityUpgradeFromCandidates(
  sceneId: SceneId,
  world: WorldSceneBundle,
  mats: SceneMaterialLibrary,
): void {
  if (world.highDetailBuilt) return;
  world.highDetailBuilt = true;

  const candidates = world.highDetailCandidates ?? [];
  const mood = getSceneV2MoodConfig(sceneId);
  const isIndoor = mood.isIndoor;

  const highDetailGroup = new THREE.Group();
  highDetailGroup.name = 'highDetailGroup';

  const detailLayers: Record<DetailLayerName, THREE.Group> = {
    focal: new THREE.Group(),
    surround: new THREE.Group(),
    ground: new THREE.Group(),
    props: new THREE.Group(),
  };
  for (const key of ['focal', 'surround', 'ground', 'props'] as DetailLayerName[]) {
    detailLayers[key].name = key;
    highDetailGroup.add(detailLayers[key]);
  }

  // Survival-horror abandoned institutional interiors (Z30-Z43): preserve strict muted palette,
  // deep crushed shadows, and zero neon; add only subtle room-scaled fine dust micro-motes.
  if (isHorrorInteriorSceneId(sceneId)) {
    const spec = HORROR_ROOM_SPECS[sceneId];
    const fineDust = createSoftMoteField({
      count: 64,
      center: [0, spec.ceilingHeight * 0.48, 0],
      spread: [spec.width * 0.82, spec.ceilingHeight * 0.72, spec.depth * 0.82],
      colorHex: mood.motePrimaryHex,
      size: 0.026,
      opacity: 0.28,
      mode: 'mote',
      seed: sceneId.charCodeAt(1) * 13 + sceneId.charCodeAt(2) * 31,
    });
    fineDust.points.userData.breakdown = {
      originalMaterial: fineDust.points.material,
      isOverlay: true,
    } satisfies TaggedMeshData;
    detailLayers.props.add(fineDust.points);

    const highLightsGroup = new THREE.Group();
    highLightsGroup.name = 'highLightsGroup';
    const subtleBounce = new THREE.HemisphereLight(
      mood.hemiSkyHex,
      mood.hemiGroundHex,
      0.08,
    );
    subtleBounce.userData.baseIntensity = subtleBounce.intensity;
    highLightsGroup.add(subtleBounce);

    highDetailGroup.visible = false;
    highLightsGroup.visible = false;
    world.highDetailGroup = highDetailGroup;
    world.highLightsGroup = highLightsGroup;
    world.highDetailCandidates = undefined;
    world.rootGroup.add(highDetailGroup, highLightsGroup);
    return;
  }

  // Material category lookup sets
  const archWallMats = new Set<THREE.Material>([
    mats.wallDarkA,
    mats.wallDarkB,
    mats.wallDarkC,
    mats.wallLandmark,
    mats.wallForeground,
    mats.rooftopWallDark,
    mats.rooftopBrick,
    mats.brickRedDark,
    mats.concreteLight,
    mats.stoneEmbankment,
    mats.stoneEmbankmentDark,
  ]);

  const canopyMats = new Set<THREE.Material>([
    mats.roofDark,
    mats.awningMagenta,
    mats.awningTeal,
    mats.awningOchre,
    mats.awningViolet,
    mats.awningRedBrown,
    mats.concreteLight,
  ]);

  const windowLitMats = new Set<THREE.Material>([
    mats.windowWarm,
    mats.windowCyan,
    mats.windowColdWhite,
    mats.kioskGlow,
    mats.glassPaleBlue,
  ]);

  const postMats = new Set<THREE.Material>([
    mats.metalPole,
    mats.concreteLight,
    mats.woodBrown,
    mats.waterTowerBody,
  ]);

  const furnitureMats = new Set<THREE.Material>([
    mats.benchWood,
    mats.woodBrown,
    mats.crateDark,
    mats.crateMid,
    mats.containerTeal,
    mats.containerRust,
    mats.sofaPlum,
    mats.bargeDeck,
  ]);

  const vehicleMats = new Set<THREE.Material>([
    mats.carBodyNavy,
    mats.carBodySlate,
    mats.carBodyPlum,
    mats.carBodyYellow,
    mats.bargeHull,
  ]);

  const foliageMats = new Set<THREE.Material>([
    mats.shrubDark,
    mats.shrubTeal,
    mats.plantLeafGreen,
  ]);

  const lampBulbMats = new Set<THREE.Material>([mats.neonYellow, mats.warmWhiteGlow]);

  const getBucket = (mat: THREE.Material): V2MaterialBucket => {
    if (archWallMats.has(mat)) return 'archWall';
    if (canopyMats.has(mat)) return 'canopy';
    if (windowLitMats.has(mat)) return 'windowLit';
    if (mat === mats.windowDark) return 'windowDark';
    if (postMats.has(mat)) return 'post';
    if (lampBulbMats.has(mat)) return 'lampBulb';
    if (foliageMats.has(mat)) return 'foliage';
    if (vehicleMats.has(mat)) return 'vehicle';
    if (furnitureMats.has(mat)) return 'furniture';
    return 'other';
  };

  const ledAccentMat =
    mood.ledAccent === 'warm'
      ? mats.neonYellow
      : mood.ledAccent === 'magenta'
        ? mats.neonMagenta
        : mats.neonCyan;

  const secondaryLedMat =
    mood.ledAccent === 'cyan' ? mats.neonMagenta : mats.neonCyan;

  // Shared unit geometries cloned/scaled cleanly per detail (disposed after batch merge)
  const tuftGeo = new THREE.IcosahedronGeometry(0.5, 2);
  const collarGeo = new THREE.CylinderGeometry(0.5, 0.58, 1, 24);
  const ringGeo = new THREE.CylinderGeometry(0.54, 0.54, 1, 24);
  const pipeGeo = new THREE.CylinderGeometry(0.042, 0.042, 1, 16);
  const branchGeo = new THREE.CylinderGeometry(0.04, 0.075, 1, 14);
  const torusRingGeo = new THREE.TorusGeometry(0.48, 0.11, 16, 32);
  torusRingGeo.rotateX(Math.PI / 2);
  const beaconGeo = new THREE.SphereGeometry(0.075, 20, 16);
  const acFanGrilleGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.04, 24);
  // Smooth open frustum cylinder gives artifact-free vertex normals for Fresnel volumetric edge softening
  const volConeGeo = new THREE.CylinderGeometry(0.14, 1.0, 1.0, 36, 4, true);
  // Ribbed cylindrical rooftop water tower LatheGeometry template (high-poly V2 profile)
  const waterTankPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.45, 0.0),
    new THREE.Vector2(0.48, 0.03),
    new THREE.Vector2(0.48, 0.08),
    new THREE.Vector2(0.46, 0.14),
    new THREE.Vector2(0.49, 0.32),
    new THREE.Vector2(0.49, 0.35),
    new THREE.Vector2(0.46, 0.38),
    new THREE.Vector2(0.49, 0.62),
    new THREE.Vector2(0.49, 0.65),
    new THREE.Vector2(0.46, 0.68),
    new THREE.Vector2(0.48, 0.86),
    new THREE.Vector2(0.52, 0.90),
    new THREE.Vector2(0.52, 0.94),
    new THREE.Vector2(0.40, 1.04),
    new THREE.Vector2(0.24, 1.15),
    new THREE.Vector2(0.10, 1.21),
    new THREE.Vector2(0.0, 1.24),
  ];
  const waterTankGeo = new THREE.LatheGeometry(waterTankPts, 32);
  const shadowPlaneGeo = new THREE.PlaneGeometry(1, 1);
  shadowPlaneGeo.rotateX(-Math.PI / 2);
  const glowPlaneGeo = new THREE.PlaneGeometry(1, 1);

  // Expanded budgets for rich AAA Version 2 architectural craftsmanship (all static-batched!)
  let budgetArch = 90;
  let budgetWindow = 165;
  let budgetWindowHalo = 28;
  let budgetBalcony = 22;
  let budgetFireEscape = 6;
  let budgetRoofBillboard = 5;
  let budgetSteam = 10;
  let budgetPost = 85;
  let budgetLampCone = 18;
  let budgetProp = 105;
  let budgetFoliage = 80;
  let budgetCanopy = 40;
  let budgetVehicle = 36;

  // Track elevated streetlamp world positions so we can drape AAA overhead catenary cables
  const lampTopPositions: THREE.Vector3[] = [];
  const steamPlaneGeo = new THREE.PlaneGeometry(1.4, 2.4);

  // Helper to spawn a GPU-animated rising steam plume (crossed additive quads)
  const addSteamPlume = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    scale = 1.0,
  ) => {
    for (const rotY of [0.35, 1.92]) {
      const quad = tagMesh(new THREE.Mesh(steamPlaneGeo.clone(), mats.steamPlume), {
        isOverlay: true,
      });
      quad.scale.set(scale, scale, 1);
      quad.position.set(x, y + 1.15 * scale, z);
      quad.rotation.y = rotY;
      quad.renderOrder = 5;
      parent.add(quad);
    }
  };

  // Deterministic seed per scene so every scene gets consistent curated details
  let seedCounter = 31;
  for (let i = 0; i < sceneId.length; i++) {
    seedCounter = (seedCounter * 31 + sceneId.charCodeAt(i)) % 2147483647;
  }
  const pseudoRand = () => {
    seedCounter = (seedCounter * 16807) % 2147483647;
    return (seedCounter - 1) / 2147483646;
  };

  for (let idx = 0; idx < candidates.length; idx++) {
    const c = candidates[idx];
    const { layer, mat, w, h, d, worldBottomY } = c;
    const bucket = getBucket(mat);
    const category = classifyV2Candidate({ bucket, w, h, d, worldBottomY });
    if (category === 'none') continue;

    const targetDetailLayer = detailLayers[layer];

    const createHolder = (): THREE.Group => {
      const holder = new THREE.Group();
      holder.position.set(c.worldCenter[0], c.worldCenter[1], c.worldCenter[2]);
      holder.quaternion.set(c.quat[0], c.quat[1], c.quat[2], c.quat[3]);
      targetDetailLayer.add(holder);
      return holder;
    };

    // =========================================================================
    // 1. ARCHITECTURAL BUILDINGS: Cornices, Pilasters, HVAC, Masts, AC Units, Conduits
    // =========================================================================
    if (category === 'building' && budgetArch > 0) {
      budgetArch--;
      const holder = createHolder();
      const plan = computeBuildingDetailPlan(w, h, d, worldBottomY, isIndoor, pseudoRand());
      const trimMat =
        mat === mats.brickRedDark || mat === mats.rooftopBrick ? mats.stoneEmbankment : mats.curb;
      const cornerMat = mats.stoneEmbankmentDark;

      // Double-stepped chamfered crown cornice + parapet coping
      const corniceLower = tagMesh(
        new THREE.Mesh(
          createV2BeveledBoxGeometry(w + 0.2, 0.16, d + 0.2, 0.035, 4, 12),
          trimMat,
        ),
      );
      corniceLower.position.set(0, h * 0.5 - 0.08, 0);
      corniceLower.castShadow = true;
      corniceLower.receiveShadow = true;
      holder.add(corniceLower);

      const copingCap = tagMesh(
        new THREE.Mesh(
          createV2BeveledBoxGeometry(w + 0.08, 0.1, d + 0.08, 0.02, 4, 12),
          mats.roofDark,
        ),
      );
      copingCap.position.set(0, h * 0.5 + 0.07, 0);
      copingCap.receiveShadow = true;
      holder.add(copingCap);

      // Subtle architectural rooftop neon edge accent on select modern blocks
      if (plan.hasRoofNeonTrim) {
        const alongX = w >= d;
        const trimSpan = (alongX ? w : d) * 0.86;
        const accentStrip = tagMesh(
          new THREE.Mesh(
            alongX
              ? new THREE.BoxGeometry(trimSpan, 0.055, 0.065)
              : new THREE.BoxGeometry(0.065, 0.055, trimSpan),
            pseudoRand() > 0.45 ? ledAccentMat : secondaryLedMat,
          ),
          { isEmissive: true },
        );
        accentStrip.position.set(
          alongX ? 0 : w * 0.5 + 0.06,
          h * 0.5 - 0.01,
          alongX ? d * 0.5 + 0.06 : 0,
        );
        holder.add(accentStrip);
      }

      // Horizontal story spandrel belt moldings
      for (let s = 1; s < plan.stories; s++) {
        const seamY = -h * 0.5 + s * (h / plan.stories);
        const belt = tagMesh(
          new THREE.Mesh(createV2CenteredBeveledBoxGeometry(w + 0.12, 0.09, d + 0.12, 0.018, 4, 12), trimMat),
        );
        belt.position.set(0, seamY, 0);
        belt.receiveShadow = true;
        holder.add(belt);
      }

      // Architectural corner pilasters with capital blocks
      if (plan.hasPilasters) {
        const pilW = Math.min(0.19, Math.min(w, d) * 0.058);
        const pilH = h - 0.18;
        const pilGeo = createV2CenteredBeveledBoxGeometry(pilW, pilH, pilW, Math.min(0.022, pilW * 0.18), 4, 12);
        const capGeo = createV2CenteredBeveledBoxGeometry(pilW + 0.06, 0.12, pilW + 0.06, 0.022, 4, 12);
        const ox = w * 0.5 - pilW * 0.2;
        const oz = d * 0.5 - pilW * 0.2;
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const pil = tagMesh(new THREE.Mesh(pilGeo.clone(), cornerMat));
            pil.position.set(sx * ox, 0, sz * oz);
            pil.receiveShadow = true;
            holder.add(pil);

            const cap = tagMesh(new THREE.Mesh(capGeo.clone(), trimMat));
            cap.position.set(sx * ox, h * 0.5 - 0.16, sz * oz);
            holder.add(cap);
          }
        }
        pilGeo.dispose();
        capGeo.dispose();
      }

      // Grounded chamfered stone plinth
      if (plan.hasPlinth) {
        const plinth = tagMesh(
          new THREE.Mesh(
            createV2BeveledBoxGeometry(w + 0.18, 0.28, d + 0.18, 0.035, 4, 12),
            cornerMat,
          ),
        );
        plinth.position.set(0, -h * 0.5 + 0.02, 0);
        plinth.receiveShadow = true;
        holder.add(plinth);
      }

      // Vertical rainwater downspout pipe + mounting collars on one facade corner
      if (plan.hasDownspout) {
        const sideX = pseudoRand() > 0.5 ? 1 : -1;
        const sideZ = pseudoRand() > 0.5 ? 1 : -1;
        const px = sideX * (w * 0.5 + 0.05);
        const pz = sideZ * (d * 0.5 - Math.min(0.45, d * 0.16));
        const downspout = tagMesh(new THREE.Mesh(pipeGeo.clone(), mats.ductMetal));
        downspout.scale.set(1.15, h - 0.3, 1.15);
        downspout.position.set(px, -0.05, pz);
        holder.add(downspout);

        const collarCount = Math.min(4, Math.max(2, Math.floor(h / 2.8)));
        for (let ci = 0; ci < collarCount; ci++) {
          const cy = -h * 0.42 + (ci / Math.max(1, collarCount - 1)) * (h * 0.8);
          const strap = tagMesh(new THREE.Mesh(ringGeo.clone(), mats.metalPole));
          strap.scale.set(0.13, 0.05, 0.13);
          strap.position.set(px, cy, pz);
          holder.add(strap);
        }
      }

      // Exterior wall-mounted mini-split AC outdoor condenser units
      if (plan.wallAcCount > 0) {
        const onZFace = w >= d;
        const faceSign = pseudoRand() > 0.35 ? 1 : -1;
        for (let a = 0; a < plan.wallAcCount; a++) {
          const acY = -h * 0.5 + 2.6 + a * 3.1;
          if (acY > h * 0.5 - 0.8) break;
          const alongOffset = (pseudoRand() - 0.5) * (onZFace ? w * 0.55 : d * 0.55);
          const acBox = tagMesh(
            new THREE.Mesh(
              onZFace
                ? createV2BeveledBoxGeometry(0.68, 0.44, 0.32, 0.025, 4, 12)
                : createV2BeveledBoxGeometry(0.32, 0.44, 0.68, 0.025, 4, 12),
              mats.concreteLight,
            ),
          );
          const ax = onZFace ? alongOffset : faceSign * (w * 0.5 + 0.16);
          const az = onZFace ? faceSign * (d * 0.5 + 0.16) : alongOffset;
          acBox.position.set(ax, acY - 0.22, az);
          acBox.castShadow = true;
          holder.add(acBox);

          // Dark recessed circular fan louver grille on AC front
          const fanGrille = tagMesh(new THREE.Mesh(acFanGrilleGeo.clone(), mats.metalPole));
          if (onZFace) fanGrille.rotation.x = Math.PI / 2;
          else fanGrille.rotation.z = Math.PI / 2;
          fanGrille.position.set(
            onZFace ? ax - 0.1 : ax + faceSign * 0.15,
            acY,
            onZFace ? az + faceSign * 0.15 : az - 0.1,
          );
          holder.add(fanGrille);

          // Under-unit steel support bracket
          const bracket = tagMesh(
            new THREE.Mesh(
              onZFace
                ? new THREE.BoxGeometry(0.6, 0.05, 0.34)
                : new THREE.BoxGeometry(0.34, 0.05, 0.6),
              mats.ductMetal,
            ),
          );
          bracket.position.set(ax, acY - 0.24, az);
          holder.add(bracket);
        }
      }

      // Rooftop HVAC mechanical condenser ensemble + exhaust duct
      if (plan.hasRooftopMechanical) {
        const hvacW = Math.min(1.65, w * 0.28);
        const hvacD = Math.min(1.25, d * 0.28);
        const hvacH = 0.72 + pseudoRand() * 0.35;
        const rx = (pseudoRand() - 0.5) * Math.max(0.4, w - hvacW - 1.2);
        const rz = (pseudoRand() - 0.5) * Math.max(0.4, d - hvacD - 1.2);

        const hvacBody = tagMesh(
          new THREE.Mesh(createV2BeveledBoxGeometry(hvacW, hvacH, hvacD, 0.04, 4, 12), mats.ductMetal),
        );
        hvacBody.position.set(rx, h * 0.5 + 0.08, rz);
        hvacBody.castShadow = true;
        hvacBody.receiveShadow = true;
        holder.add(hvacBody);

        // Rooftop fan shroud ring + curved torus rim on top of HVAC unit
        const fanRing = tagMesh(new THREE.Mesh(collarGeo.clone(), mats.metalPole));
        fanRing.scale.set(hvacW * 0.52, 0.14, hvacW * 0.52);
        fanRing.position.set(rx, h * 0.5 + hvacH + 0.14, rz);
        holder.add(fanRing);

        const fanLip = tagMesh(new THREE.Mesh(torusRingGeo.clone(), mats.ductMetal));
        fanLip.scale.set(hvacW * 0.52, 0.38, hvacW * 0.52);
        fanLip.position.set(rx, h * 0.5 + hvacH + 0.21, rz);
        holder.add(fanLip);

        // Side duct elbow trunk
        const duct = tagMesh(
          new THREE.Mesh(createV2CenteredBeveledBoxGeometry(hvacW * 0.45, 0.26, 0.26, 0.03, 4, 12), mats.metalPole),
        );
        duct.position.set(rx + hvacW * 0.58, h * 0.5 + 0.26, rz);
        holder.add(duct);
      }

      // Sculpted rooftop cylindrical water tower on quad steel support frame
      if (plan.hasRooftopWaterTank) {
        const tankR = Math.min(0.66, Math.min(w, d) * 0.14);
        const tankH = tankR * 2.25;
        const legH = 0.72;
        const wx = (pseudoRand() > 0.5 ? -1 : 1) * Math.max(0.4, w * 0.24);
        const wz = (pseudoRand() > 0.5 ? -1 : 1) * Math.max(0.4, d * 0.24);

        for (const lx of [-1, 1]) {
          for (const lz of [-1, 1]) {
            const leg = tagMesh(new THREE.Mesh(pipeGeo.clone(), mats.metalPole));
            leg.scale.set(0.85, legH, 0.85);
            leg.position.set(
              wx + lx * tankR * 0.62,
              h * 0.5 + 0.08 + legH * 0.5,
              wz + lz * tankR * 0.62,
            );
            leg.rotation.z = lx * 0.1;
            leg.rotation.x = -lz * 0.1;
            holder.add(leg);
          }
        }

        const platform = tagMesh(new THREE.Mesh(ringGeo.clone(), mats.ductMetal));
        platform.scale.set(tankR * 2.05, 0.07, tankR * 2.05);
        platform.position.set(wx, h * 0.5 + 0.08 + legH, wz);
        holder.add(platform);

        const drum = tagMesh(new THREE.Mesh(waterTankGeo.clone(), mats.waterTowerBody));
        drum.scale.set(tankR * 1.9, tankH, tankR * 1.9);
        drum.position.set(wx, h * 0.5 + 0.1 + legH, wz);
        drum.castShadow = true;
        drum.receiveShadow = true;
        holder.add(drum);
      }

      // Slender rooftop comms antenna mast + glowing aviation beacon
      if (plan.hasRooftopMast) {
        const mastH = 1.65 + pseudoRand() * 1.45;
        const mx = (pseudoRand() > 0.5 ? 1 : -1) * Math.max(0.35, w * 0.32);
        const mz = (pseudoRand() > 0.5 ? 1 : -1) * Math.max(0.35, d * 0.32);

        const mast = tagMesh(new THREE.Mesh(pipeGeo.clone(), mats.metalPole));
        mast.scale.set(0.85, mastH, 0.85);
        mast.position.set(mx, h * 0.5 + 0.08 + mastH * 0.5, mz);
        holder.add(mast);

        const crossBar = tagMesh(new THREE.Mesh(pipeGeo.clone(), mats.ductMetal));
        crossBar.scale.set(0.55, 0.62, 0.55);
        crossBar.rotation.z = Math.PI / 2;
        crossBar.position.set(mx, h * 0.5 + mastH * 0.72, mz);
        holder.add(crossBar);

        const beacon = tagMesh(
          new THREE.Mesh(beaconGeo.clone(), mats.neonMagenta),
          { isEmissive: true },
        );
        beacon.position.set(mx, h * 0.5 + 0.1 + mastH, mz);
        holder.add(beacon);
      }

      // Rising GPU volumetric steam exhaust plume above select rooftop HVAC condensers
      if (plan.hasRooftopMechanical && budgetSteam > 0 && pseudoRand() > 0.45) {
        budgetSteam--;
        addSteamPlume(holder, 0, h * 0.5 + 0.85, 0, 0.95 + pseudoRand() * 0.45);
      }

      // AAA Rooftop Steel Lattice Truss Neon Billboard crowning hero skyline blocks
      if (plan.hasRoofBillboard && budgetRoofBillboard > 0) {
        budgetRoofBillboard--;
        const alongX = w >= d;
        const boardW = Math.min(3.8, (alongX ? w : d) * 0.52);
        const boardH = 1.65;
        const boardBaseY = h * 0.5 + 0.62;
        const bbGroup = new THREE.Group();
        // Orient facing toward the scene center (0, 0)
        const localZ = new THREE.Vector3(0, 0, 1).applyQuaternion(holder.quaternion);
        const localX = new THREE.Vector3(1, 0, 0).applyQuaternion(holder.quaternion);
        if (!alongX) {
          bbGroup.rotation.y = Math.PI / 2;
        }
        const dotFace = alongX
          ? localZ.x * -c.worldCenter[0] + localZ.z * -c.worldCenter[2]
          : localX.x * -c.worldCenter[0] + localX.z * -c.worldCenter[2];
        const edgeSign = dotFace >= 0 ? 1 : -1;
        const edgeDist = (alongX ? d : w) * 0.32 * edgeSign;
        bbGroup.position.set(alongX ? 0 : edgeDist, boardBaseY, alongX ? edgeDist : 0);
        if (edgeSign < 0) bbGroup.rotation.y += Math.PI;
        holder.add(bbGroup);

        // Twin vertical steel truss masts + diagonal bracing struts
        for (const sx of [-boardW * 0.36, boardW * 0.36]) {
          const leg = tagMesh(new THREE.Mesh(pipeGeo.clone(), mats.metalPole));
          leg.scale.set(1.2, boardH + 0.65, 1.2);
          leg.position.set(sx, boardH * 0.34, -0.14);
          bbGroup.add(leg);

          const diag = tagMesh(new THREE.Mesh(pipeGeo.clone(), mats.ductMetal));
          diag.scale.set(0.8, 1.15, 0.8);
          diag.position.set(sx, 0.15, -0.45);
          diag.rotation.x = 0.52;
          bbGroup.add(diag);
        }

        // Beveled dark steel billboard frame + glowing geometric cyber neon graphics
        const frame = tagMesh(
          new THREE.Mesh(createV2BeveledBoxGeometry(boardW, boardH, 0.16, 0.03, 4, 12), mats.metalPole),
        );
        frame.position.set(0, 0, 0);
        frame.castShadow = true;
        bbGroup.add(frame);

        const primaryNeon = pseudoRand() > 0.5 ? ledAccentMat : secondaryLedMat;
        const altNeon = primaryNeon === ledAccentMat ? secondaryLedMat : ledAccentMat;
        const borderTop = tagMesh(
          new THREE.Mesh(new THREE.BoxGeometry(boardW * 0.9, 0.07, 0.06), primaryNeon),
          { isEmissive: true },
        );
        borderTop.position.set(0, boardH - 0.14, 0.09);
        const borderBot = tagMesh(
          new THREE.Mesh(new THREE.BoxGeometry(boardW * 0.9, 0.07, 0.06), primaryNeon),
          { isEmissive: true },
        );
        borderBot.position.set(0, 0.14, 0.09);
        const glyphMain = tagMesh(
          new THREE.Mesh(new THREE.BoxGeometry(boardW * 0.56, 0.24, 0.06), altNeon),
          { isEmissive: true },
        );
        glyphMain.position.set(-boardW * 0.12, boardH * 0.56, 0.09);
        const glyphSub = tagMesh(
          new THREE.Mesh(new THREE.BoxGeometry(boardW * 0.34, 0.14, 0.06), mats.warmWhiteGlow),
          { isEmissive: true },
        );
        glyphSub.position.set(boardW * 0.14, boardH * 0.32, 0.09);
        bbGroup.add(borderTop, borderBot, glyphMain, glyphSub);
      }

      // AAA Iron Fire-Escape Landings & Diagonal Zigzag Staircase on multi-story exterior facades
      if (plan.hasFireEscape && budgetFireEscape > 0 && plan.stories >= 2) {
        budgetFireEscape--;
        const onZFace = w >= d;
        const localNormal = onZFace ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
        localNormal.applyQuaternion(holder.quaternion);
        const dotC = localNormal.x * -c.worldCenter[0] + localNormal.z * -c.worldCenter[2];
        const outSign = dotC >= 0 ? 1 : -1;

        const feSpan = Math.min(2.6, (onZFace ? w : d) * 0.36);
        const feDepth = 0.62;
        const alongShift = (pseudoRand() > 0.5 ? 1 : -1) * ((onZFace ? w : d) * 0.22);
        const levels = Math.min(3, plan.stories);
        const stepH = h / (levels + 0.5);

        for (let lv = 1; lv <= levels; lv++) {
          const ly = -h * 0.5 + lv * stepH;
          if (ly > h * 0.5 - 0.8) break;
          const outMid = outSign * ((onZFace ? d : w) * 0.5 + feDepth * 0.5);
          const outFront = outSign * ((onZFace ? d : w) * 0.5 + feDepth - 0.03);

          // Grated iron balcony landing slab
          const deck = tagMesh(
            new THREE.Mesh(
              onZFace
                ? createV2CenteredBeveledBoxGeometry(feSpan, 0.075, feDepth, 0.014, 4, 12)
                : createV2CenteredBeveledBoxGeometry(feDepth, 0.075, feSpan, 0.014, 4, 12),
              mats.metalPole,
            ),
          );
          deck.position.set(onZFace ? alongShift : outMid, ly, onZFace ? outMid : alongShift);
          deck.castShadow = true;
          holder.add(deck);

          // Front safety tubular handrail + vertical balusters
          const rail = tagMesh(new THREE.Mesh(pipeGeo.clone(), mats.metalPole));
          rail.scale.set(0.5, feSpan, 0.5);
          if (onZFace) rail.rotation.z = Math.PI / 2;
          else rail.rotation.x = Math.PI / 2;
          rail.position.set(onZFace ? alongShift : outFront, ly + 0.56, onZFace ? outFront : alongShift);
          holder.add(rail);

          for (let p = 0; p < 5; p++) {
            const pu = (p / 4 - 0.5) * (feSpan - 0.08);
            const post = tagMesh(new THREE.Mesh(pipeGeo.clone(), mats.metalPole));
            post.scale.set(0.45, 0.56, 0.45);
            post.position.set(
              onZFace ? alongShift + pu : outFront,
              ly + 0.28,
              onZFace ? outFront : alongShift + pu,
            );
            holder.add(post);
          }

          // Diagonal iron stair stringer connecting to next landing above
          if (lv < levels) {
            const diagLen = Math.hypot(feSpan * 0.65, stepH);
            const stair = tagMesh(
              new THREE.Mesh(
                onZFace
                  ? new THREE.BoxGeometry(0.08, diagLen, 0.22)
                  : new THREE.BoxGeometry(0.22, diagLen, 0.08),
                mats.ductMetal,
              ),
            );
            stair.position.set(
              onZFace ? alongShift : outMid,
              ly + stepH * 0.5,
              onZFace ? outMid : alongShift,
            );
            const tilt = Math.atan2(feSpan * 0.65, stepH) * (lv % 2 === 0 ? 1 : -1);
            if (onZFace) stair.rotation.z = tilt;
            else stair.rotation.x = tilt;
            holder.add(stair);
          }
        }
      }
      continue;
    }

    // =========================================================================
    // 2. CANOPIES & AWNINGS: Fascia, Soffit Ribs, Tie-Rods & Under-Canopy LED Strip
    // =========================================================================
    if (category === 'canopy' && budgetCanopy > 0) {
      budgetCanopy--;
      const holder = createHolder();
      const fascia = tagMesh(
        new THREE.Mesh(
          createV2BeveledBoxGeometry(w + 0.14, 0.095, d + 0.14, 0.022, 4, 12),
          mats.metalPole,
        ),
      );
      fascia.position.set(0, -h * 0.5 - 0.02, 0);
      fascia.castShadow = true;
      holder.add(fascia);

      const alongX = w >= d;
      const span = alongX ? w : d;
      const depthSpan = alongX ? d : w;
      const ribCount = Math.min(5, Math.max(2, Math.floor(span / 2.2)));
      for (let r = 0; r < ribCount; r++) {
        const t = ribCount === 1 ? 0 : (r / (ribCount - 1) - 0.5) * 0.76;
        const rib = tagMesh(
          new THREE.Mesh(
            alongX
              ? new THREE.BoxGeometry(0.085, 0.1, d * 0.94)
              : new THREE.BoxGeometry(w * 0.94, 0.1, 0.085),
            mats.ductMetal,
          ),
        );
        rib.position.set(alongX ? t * w : 0, -h * 0.5 - 0.055, alongX ? 0 : t * d);
        holder.add(rib);
      }

      // Diagonal cantilever steel tension tie-rods near front corners
      for (const side of [-0.38, 0.38]) {
        const rod = tagMesh(new THREE.Mesh(pipeGeo.clone(), mats.ductMetal));
        rod.scale.set(0.62, Math.min(1.5, depthSpan * 0.85), 0.62);
        rod.position.set(
          alongX ? side * w : 0,
          h * 0.5 + 0.32,
          alongX ? 0 : side * d,
        );
        if (alongX) rod.rotation.x = Math.PI * 0.28;
        else rod.rotation.z = Math.PI * 0.28;
        holder.add(rod);
      }

      // Crisp under-canopy recessed linear architectural LED strip
      const ledStrip = tagMesh(
        new THREE.Mesh(
          alongX
            ? new THREE.BoxGeometry(w * 0.88, 0.038, 0.055)
            : new THREE.BoxGeometry(0.055, 0.038, d * 0.88),
          ledAccentMat,
        ),
        { isEmissive: true },
      );
      ledStrip.position.set(0, -h * 0.5 - 0.09, 0);
      holder.add(ledStrip);
      continue;
    }

    // =========================================================================
    // 3. WINDOWS & STOREFRONTS: Deep 4-Sided Jamb Frame, Lintel Hood, Mullions & Light Spill
    // =========================================================================
    if (category === 'window' && budgetWindow > 0) {
      budgetWindow--;
      const holder = createHolder();
      const facesZ = d <= w;
      const span = facesZ ? w : d;
      const thick = facesZ ? d : w;
      const frameDepth = thick + 0.13;

      // Projecting angled stone sill
      const sillW = facesZ ? span + 0.16 : frameDepth + 0.06;
      const sillD = facesZ ? frameDepth + 0.06 : span + 0.16;
      const sill = tagMesh(
        new THREE.Mesh(createV2CenteredBeveledBoxGeometry(sillW, 0.075, sillD, 0.015, 4, 12), mats.curb),
      );
      sill.position.set(0, -h * 0.5 - 0.028, 0);
      holder.add(sill);

      // Projecting dark metal rain-drip lintel hood
      const lintel = tagMesh(
        new THREE.Mesh(createV2CenteredBeveledBoxGeometry(sillW, 0.068, sillD * 0.94, 0.014, 4, 12), mats.metalPole),
      );
      lintel.position.set(0, h * 0.5 + 0.028, 0);
      holder.add(lintel);

      // Left & right deep vertical aluminum window jambs (creates crisp 3D recess!)
      const jambThick = 0.058;
      const jambW = facesZ ? jambThick : frameDepth;
      const jambD = facesZ ? frameDepth : jambThick;
      for (const side of [-1, 1]) {
        const jamb = tagMesh(
          new THREE.Mesh(new THREE.BoxGeometry(jambW, h + 0.04, jambD), mats.metalPole),
        );
        jamb.position.set(
          facesZ ? side * (span * 0.5 + jambThick * 0.35) : 0,
          0,
          facesZ ? 0 : side * (span * 0.5 + jambThick * 0.35),
        );
        holder.add(jamb);
      }

      // Interior cross mullions & upper transom bar
      if (span >= 0.86) {
        const mulW = facesZ ? 0.044 : thick + 0.07;
        const mulD = facesZ ? thick + 0.07 : 0.044;
        const vMullion = tagMesh(
          new THREE.Mesh(new THREE.BoxGeometry(mulW, h + 0.02, mulD), mats.metalPole),
        );
        holder.add(vMullion);
      }
      if (h >= 1.05) {
        const hBarW = facesZ ? span + 0.05 : thick + 0.07;
        const hBarD = facesZ ? thick + 0.07 : span + 0.05;
        const hMullion = tagMesh(
          new THREE.Mesh(new THREE.BoxGeometry(hBarW, 0.044, hBarD), mats.metalPole),
        );
        hMullion.position.set(0, h * 0.16, 0);
        holder.add(hMullion);
      }

      // Projecting Juliette balconies with balustrade railings on select elevated outdoor windows
      if (
        !isIndoor &&
        budgetBalcony > 0 &&
        worldBottomY >= 3.2 &&
        span >= 0.85 &&
        span <= 2.4 &&
        h >= 1.0 &&
        pseudoRand() > 0.64
      ) {
        budgetBalcony--;
        const localNormal = facesZ ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
        localNormal.applyQuaternion(holder.quaternion);
        const dotToCenter =
          localNormal.x * -c.worldCenter[0] + localNormal.z * -c.worldCenter[2];
        const outSign = dotToCenter >= 0 ? 1 : -1;

        const balDepth = 0.44;
        const balSpan = span + 0.22;
        const railH = 0.46;
        const outOffset = outSign * (thick * 0.5 + balDepth * 0.5 - 0.02);
        const frontOffset = outSign * (thick * 0.5 + balDepth - 0.045);

        // Cantilevered concrete balcony slab
        const deck = tagMesh(
          new THREE.Mesh(
            facesZ
              ? createV2BeveledBoxGeometry(balSpan, 0.09, balDepth, 0.018, 4, 12)
              : createV2BeveledBoxGeometry(balDepth, 0.09, balSpan, 0.018, 4, 12),
            mats.curb,
          ),
        );
        deck.position.set(
          facesZ ? 0 : outOffset,
          -h * 0.5 - 0.04,
          facesZ ? outOffset : 0,
        );
        deck.castShadow = true;
        deck.receiveShadow = true;
        holder.add(deck);

        // Front metallic tubular top handrail bar
        const topRail = tagMesh(new THREE.Mesh(pipeGeo.clone(), mats.metalPole));
        topRail.scale.set(0.52, balSpan - 0.04, 0.52);
        if (facesZ) topRail.rotation.z = Math.PI / 2;
        else topRail.rotation.x = Math.PI / 2;
        topRail.position.set(
          facesZ ? 0 : frontOffset,
          -h * 0.5 + railH,
          facesZ ? frontOffset : 0,
        );
        holder.add(topRail);

        // Side return tubular handrails
        for (const side of [-1, 1]) {
          const sideRail = tagMesh(new THREE.Mesh(pipeGeo.clone(), mats.metalPole));
          sideRail.scale.set(0.48, balDepth, 0.48);
          if (facesZ) sideRail.rotation.x = Math.PI / 2;
          else sideRail.rotation.z = Math.PI / 2;
          sideRail.position.set(
            facesZ ? side * (balSpan * 0.5 - 0.03) : outOffset,
            -h * 0.5 + railH,
            facesZ ? outOffset : side * (balSpan * 0.5 - 0.03),
          );
          holder.add(sideRail);
        }

        // Vertical slender balustrade pickets along front edge
        const picketCount = Math.max(4, Math.min(7, Math.round(balSpan / 0.24)));
        for (let pi = 0; pi < picketCount; pi++) {
          const u = (pi / (picketCount - 1) - 0.5) * (balSpan - 0.08);
          const picket = tagMesh(new THREE.Mesh(pipeGeo.clone(), mats.metalPole));
          picket.scale.set(0.45, railH, 0.45);
          picket.position.set(
            facesZ ? u : frontOffset,
            -h * 0.5 + railH * 0.5,
            facesZ ? frontOffset : u,
          );
          holder.add(picket);
        }
      }

      // Soft exterior interior-light spill halo on hero lit windows
      if (bucket === 'windowLit' && budgetWindowHalo > 0 && span >= 0.85 && pseudoRand() > 0.42) {
        budgetWindowHalo--;
        const haloMat =
          mat === mats.windowCyan ? mats.mistCyan : mats.haloWarm;
        const spill = tagMesh(new THREE.Mesh(glowPlaneGeo.clone(), haloMat), {
          isOverlay: true,
        });
        spill.scale.set(span * 1.9, h * 1.8, 1);
        if (!facesZ) {
          spill.rotation.y = Math.PI / 2;
          spill.position.set(thick * 0.5 + 0.08, 0, 0);
        } else {
          spill.position.set(0, 0, thick * 0.5 + 0.08);
        }
        spill.renderOrder = 4;
        holder.add(spill);
      }
      continue;
    }

    // =========================================================================
    // 4. LAMP POSTS & COLUMNS: Sleek Cast-Iron Pedestal Plinth & Top Neck Ring
    // =========================================================================
    if (category === 'post' && budgetPost > 0) {
      budgetPost--;
      const holder = createHolder();
      const diam = Math.max(w, d);

      // Two-step cast-iron base pedestal plinth
      const plinthLower = tagMesh(new THREE.Mesh(collarGeo.clone(), mats.metalPole));
      plinthLower.scale.set(diam + 0.2, 0.22, diam + 0.2);
      plinthLower.position.set(0, -h * 0.5 + 0.11, 0);
      plinthLower.receiveShadow = true;
      holder.add(plinthLower);

      const plinthUpper = tagMesh(new THREE.Mesh(collarGeo.clone(), mats.ductMetal));
      plinthUpper.scale.set(diam + 0.12, 0.14, diam + 0.12);
      plinthUpper.position.set(0, -h * 0.5 + 0.27, 0);
      holder.add(plinthUpper);

      // Decorative sculpted torus top collar neck ring
      const neck = tagMesh(new THREE.Mesh(torusRingGeo.clone(), mats.metalPole));
      neck.scale.set(diam + 0.08, 0.42, diam + 0.08);
      neck.position.set(0, h * 0.5 - Math.min(0.28, h * 0.12), 0);
      holder.add(neck);
      continue;
    }

    // =========================================================================
    // 4B. ELEVATED STREETLAMP BULBS: World-Vertical Fresnel Volumetric Light Shaft + Ground Pool
    // =========================================================================
    if (category === 'lampBulb' && !isIndoor && budgetLampCone > 0) {
      budgetLampCone--;
      const coneH = Math.min(worldBottomY - 0.02, 5.4);
      lampTopPositions.push(
        new THREE.Vector3(c.worldCenter[0], worldBottomY + 0.18, c.worldCenter[2]),
      );
      if (coneH >= 2.2) {
        const coneRadius = Math.min(2.05, coneH * 0.42);
        const coneMat =
          mood.ledAccent === 'cyan' && pseudoRand() > 0.6
            ? mats.lightConeCyan
            : mats.lightConeWarm;

        // Place strictly vertical in world space directly beneath the luminaire diffuser
        const cone = tagMesh(new THREE.Mesh(volConeGeo.clone(), coneMat), {
          isOverlay: true,
        });
        cone.scale.set(coneRadius, coneH, coneRadius);
        cone.position.set(
          c.worldCenter[0],
          worldBottomY - coneH * 0.5,
          c.worldCenter[2],
        );
        cone.renderOrder = 4;
        targetDetailLayer.add(cone);

        // Soft glowing ground light pool right beneath the luminaire
        const pool = tagMesh(
          new THREE.Mesh(
            shadowPlaneGeo.clone(),
            coneMat === mats.lightConeCyan ? mats.mistCyan : mats.haloWarm,
          ),
          { isOverlay: true },
        );
        pool.scale.set(coneRadius * 2.15, 1, coneRadius * 2.15);
        pool.position.set(c.worldCenter[0], 0.03, c.worldCenter[2]);
        pool.renderOrder = 3;
        targetDetailLayer.add(pool);
      }
      continue;
    }

    // =========================================================================
    // 5. FOLIAGE & TREES: 4–5 Tier Multi-Tone Organic Canopy + Branch Stubs + Planter Curb
    // =========================================================================
    if (category === 'foliage' && budgetFoliage > 0) {
      budgetFoliage--;
      const holder = createHolder();
      const highlightMat =
        mat === mats.shrubDark
          ? mats.shrubTeal
          : mat === mats.shrubTeal
            ? mats.plantLeafGreen
            : mats.shrubTeal;
      const shadowMat =
        mat === mats.plantLeafGreen ? mats.shrubDark : mats.shrubDark;

      const maxSpan = Math.max(w, h, d);
      const tuftCount = maxSpan >= 1.3 ? 5 : 3;
      for (let i = 0; i < tuftCount; i++) {
        const ang = (i / tuftCount) * Math.PI * 2 + pseudoRand() * 0.9;
        const isCrown = i === 0;
        const rScale = isCrown ? 0.54 + pseudoRand() * 0.14 : 0.4 + pseudoRand() * 0.18;
        const tuftMat = isCrown ? highlightMat : i === tuftCount - 1 ? shadowMat : mat;
        const tuft = tagMesh(new THREE.Mesh(tuftGeo.clone(), tuftMat));
        tuft.scale.set(w * rScale, h * (rScale * 0.9), d * rScale);
        tuft.position.set(
          isCrown ? (pseudoRand() - 0.5) * w * 0.14 : Math.cos(ang) * w * 0.28,
          isCrown ? h * 0.24 : (-0.1 + pseudoRand() * 0.28) * h,
          isCrown ? (pseudoRand() - 0.5) * d * 0.14 : Math.sin(ang) * d * 0.28,
        );
        tuft.rotation.set(pseudoRand() * 0.9, ang, pseudoRand() * 0.6);
        tuft.castShadow = true;
        tuft.receiveShadow = true;
        holder.add(tuft);
      }

      // Sculpted lower branch stub on elevated tree crowns
      if (worldBottomY >= 0.85 && maxSpan >= 1.1) {
        const branch = tagMesh(new THREE.Mesh(branchGeo.clone(), mats.woodBrown));
        branch.scale.set(1.1, Math.min(0.85, h * 0.52), 1.1);
        branch.position.set(0, -h * 0.36, 0);
        branch.rotation.z = (pseudoRand() - 0.5) * 0.45;
        holder.add(branch);
      }

      // Grounded stone planter border collar on low shrubs
      if (worldBottomY <= 0.3 && worldBottomY >= -0.25 && maxSpan <= 2.4) {
        const curbRing = tagMesh(new THREE.Mesh(collarGeo.clone(), mats.stoneEmbankmentDark));
        curbRing.scale.set(w * 0.95, 0.16, d * 0.95);
        curbRing.position.set(0, -h * 0.5 + 0.08, 0);
        curbRing.receiveShadow = true;
        holder.add(curbRing);
      }
      continue;
    }

    // =========================================================================
    // 6. VEHICLES & HULLS: Rocker Trim, Roof Rails, Side Mirrors & Subtle Ground Glow
    // =========================================================================
    if (category === 'vehicle' && budgetVehicle > 0) {
      budgetVehicle--;
      const holder = createHolder();
      const trim = tagMesh(
        new THREE.Mesh(createV2CenteredBeveledBoxGeometry(w + 0.06, 0.075, d + 0.06, 0.015, 4, 12), mats.ductMetal),
      );
      trim.position.set(0, -h * 0.14, 0);
      holder.add(trim);

      const roofRail = tagMesh(
        new THREE.Mesh(
          createV2BeveledBoxGeometry(w * 0.82, 0.055, d * 0.82, 0.015, 4, 12),
          mats.metalPole,
        ),
      );
      roofRail.position.set(0, h * 0.5 + 0.022, 0);
      holder.add(roofRail);

      // Subtle aerodynamic spoiler / light bar on rear edge
      const alongZ = d >= w;
      const spoiler = tagMesh(
        new THREE.Mesh(
          alongZ
            ? createV2CenteredBeveledBoxGeometry(w * 0.82, 0.06, 0.12, 0.015, 4, 12)
            : createV2CenteredBeveledBoxGeometry(0.12, 0.06, d * 0.82, 0.015, 4, 12),
          mats.metalPole,
        ),
      );
      spoiler.position.set(
        alongZ ? 0 : -w * 0.42,
        h * 0.48,
        alongZ ? -d * 0.42 : 0,
      );
      holder.add(spoiler);
      continue;
    }

    // =========================================================================
    // 7. FURNITURE, BENCHES, STALLS, CRATES & CONTAINERS: Bevel Caps, Corner Brackets & AO
    // =========================================================================
    if (category === 'furniture' && budgetProp > 0) {
      budgetProp--;
      const holder = createHolder();
      const isContainer = mat === mats.containerTeal || mat === mats.containerRust;
      const capMat = isContainer
        ? mats.metalPole
        : mat === mats.woodBrown
          ? mats.benchWood
          : mats.crateMid;

      const cap = tagMesh(
        new THREE.Mesh(
          createV2BeveledBoxGeometry(w + 0.065, 0.06, d + 0.065, 0.016, 4, 12),
          capMat,
        ),
      );
      cap.position.set(0, h * 0.5 + 0.016, 0);
      cap.receiveShadow = true;
      holder.add(cap);

      // Corner metallic structural brackets on containers & larger crates
      if (isContainer || (w >= 0.8 && d >= 0.6 && h >= 0.65)) {
        const postW = 0.065;
        const bGeo = new THREE.BoxGeometry(postW, h + 0.02, postW);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const corner = tagMesh(new THREE.Mesh(bGeo.clone(), mats.metalPole));
            corner.position.set(sx * (w * 0.5 - 0.01), 0, sz * (d * 0.5 - 0.01));
            holder.add(corner);
          }
        }
        bGeo.dispose();
      }

      if (worldBottomY <= 0.25 && worldBottomY >= -0.2) {
        const aoPad = tagMesh(new THREE.Mesh(shadowPlaneGeo.clone(), mats.contactShadow), {
          isOverlay: true,
        });
        aoPad.scale.set(w * 1.26, 1, d * 1.26);
        aoPad.position.set(0, -h * 0.5 + 0.016, 0);
        aoPad.renderOrder = 2;
        holder.add(aoPad);
      }
    }
  }

  // Overhead AAA catenary utility power cables draping between nearby elevated streetlamps
  if (!isIndoor && lampTopPositions.length >= 2) {
    let wirePairs = 0;
    for (let i = 0; i < lampTopPositions.length && wirePairs < 8; i++) {
      let bestJ = -1;
      let bestDistSq = 18 * 18;
      for (let j = i + 1; j < lampTopPositions.length; j++) {
        const dSq = lampTopPositions[i].distanceToSquared(lampTopPositions[j]);
        if (dSq > 3.5 * 3.5 && dSq < bestDistSq) {
          bestDistSq = dSq;
          bestJ = j;
        }
      }
      if (bestJ !== -1) {
        wirePairs++;
        const pA = lampTopPositions[i];
        const pB = lampTopPositions[bestJ];
        const mid = pA.clone().lerp(pB, 0.5);
        mid.y -= Math.min(0.95, Math.sqrt(bestDistSq) * 0.065);
        const curve = new THREE.CatmullRomCurve3([pA, mid, pB]);
        const cable = tagMesh(
          new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.018, 12, false), mats.metalPole),
        );
        detailLayers.props.add(cable);
      }
    }
  }

  // Ground-level rising street-vent atmospheric steam plumes near select streetlamps
  if (!isIndoor && budgetSteam > 0 && lampTopPositions.length > 0) {
    const streetSteamCount = Math.min(3, budgetSteam, lampTopPositions.length);
    for (let i = 0; i < streetSteamCount; i++) {
      const p = lampTopPositions[i * Math.max(1, Math.floor(lampTopPositions.length / streetSteamCount))];
      if (!p) continue;
      addSteamPlume(detailLayers.props, p.x * 0.72, 0.04, p.z * 0.85, 0.88);
    }
  }

  // Batch all Version 2 static geometry & order-independent overlays (light cones, halos, steam, contact AO) per layer
  for (const key of ['focal', 'surround', 'ground', 'props'] as DetailLayerName[]) {
    optimizeStaticLayer(detailLayers[key]);
  }

  // Add single-draw-call GPU-animated floating atmospheric bokeh motes
  const v2Motes = createV2AtmosphericMotes(
    mood.moteCount,
    mood.motePrimaryHex,
    mood.moteSecondaryHex,
    isIndoor,
    mats.uShaderTime,
    seedCounter,
  );
  detailLayers.props.add(v2Motes);

  // Add single-draw-call GPU-animated slanted nocturnal rain curtain on outdoor scenes
  if (!isIndoor && mood.rainStreakCount > 0) {
    const v2Rain = createV2RainCurtain(
      mood.rainStreakCount,
      mats.uShaderTime,
      mood.motePrimaryHex,
      mood.moteSecondaryHex,
      seedCounter + 17,
    );
    v2Rain.userData.breakdown = {
      originalMaterial: v2Rain.material,
      isOverlay: true,
    } satisfies TaggedMeshData;
    detailLayers.props.add(v2Rain);
  }

  // Dispose temporary unit template geometries
  tuftGeo.dispose();
  collarGeo.dispose();
  ringGeo.dispose();
  pipeGeo.dispose();
  branchGeo.dispose();
  torusRingGeo.dispose();
  beaconGeo.dispose();
  acFanGrilleGeo.dispose();
  volConeGeo.dispose();
  waterTankGeo.dispose();
  steamPlaneGeo.dispose();
  shadowPlaneGeo.dispose();
  glowPlaneGeo.dispose();

  // Release candidate snapshots now that high-detail geometry is built
  world.highDetailCandidates = undefined;

  // =========================================================================
  // CINEMATIC DUAL-TONE RIM & BOUNCE LIGHTING RIG FOR VERSION 2
  // Deep velvety shadows + razor-sharp cyan rim + contrasting magenta/amber cross-bounce
  // =========================================================================
  const highLightsGroup = new THREE.Group();
  highLightsGroup.name = 'highLightsGroup';

  const giBounceHemi = new THREE.HemisphereLight(
    mood.hemiSkyHex,
    mood.hemiGroundHex,
    mood.hemiIntensity,
  );
  giBounceHemi.userData.baseIntensity = giBounceHemi.intensity;
  highLightsGroup.add(giBounceHemi);

  const coolRimLight = new THREE.DirectionalLight(mood.coolRimHex, mood.coolRimIntensity);
  coolRimLight.position.set(-20, 24, -18);
  coolRimLight.userData.baseIntensity = coolRimLight.intensity;
  highLightsGroup.add(coolRimLight);

  const warmCrossLight = new THREE.DirectionalLight(mood.warmCrossHex, mood.warmCrossIntensity);
  warmCrossLight.position.set(18, 10, 16);
  warmCrossLight.userData.baseIntensity = warmCrossLight.intensity;
  highLightsGroup.add(warmCrossLight);

  const heroFillPoint = new THREE.PointLight(mood.heroFillHex, mood.heroFillIntensity, 24, 1.8);
  heroFillPoint.position.set(...mood.heroFillPos);
  heroFillPoint.userData.baseIntensity = heroFillPoint.intensity;
  highLightsGroup.add(heroFillPoint);

  highDetailGroup.visible = false;
  highLightsGroup.visible = false;

  world.highDetailGroup = highDetailGroup;
  world.highLightsGroup = highLightsGroup;

  world.rootGroup.add(highDetailGroup);
  world.rootGroup.add(highLightsGroup);
}

/**
 * Lazily builds edge wireframes for highDetailGroup only when BOTH Version 2 AND wireframe mode are active.
 * Extracting edges from already-batched layer meshes avoids hundreds of intermediate LineSegments.
 */
export function ensureHighDetailWireframes(
  world: WorldSceneBundle,
  mats: SceneMaterialLibrary,
): void {
  if (world.highWireframeBuilt || !world.highDetailGroup) return;
  world.highWireframeBuilt = true;

  const highWireframeGroup = new THREE.Group();
  highWireframeGroup.name = 'highWireframeGroup';

  world.rootGroup.updateWorldMatrix(true, true);

  const dstLayers: Record<string, THREE.Group> = {};
  for (const srcLayer of world.highDetailGroup.children) {
    const dstWire = new THREE.Group();
    dstWire.name = srcLayer.name;
    dstLayers[srcLayer.name] = dstWire;

    srcLayer.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const meta = obj.userData.breakdown as TaggedMeshData | undefined;
      if (meta?.isSky || meta?.isReflection || meta?.isOverlay) return;
      const edges = new THREE.EdgesGeometry(obj.geometry, 24);
      const line = new THREE.LineSegments(edges, mats.wireframeLine);
      line.applyMatrix4(obj.matrixWorld);
      dstWire.add(line);
    });

    highWireframeGroup.add(dstWire);
  }

  // Also include static qualityTier === 'high' sculpted models from base world layers
  const baseLayers: Array<{ group: THREE.Group; name: DetailLayerName }> = [
    { group: world.focalGroup, name: 'focal' },
    { group: world.surroundGroup, name: 'surround' },
    { group: world.groundGroup, name: 'ground' },
    { group: world.propsGroup, name: 'props' },
  ];

  for (const { group, name } of baseLayers) {
    const dstWire = dstLayers[name];
    if (!dstWire) continue;

    group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (isInsideDynamicBranch(obj, group)) return;
      const meta = obj.userData.breakdown as TaggedMeshData | undefined;
      if (!meta || meta.qualityTier !== 'high') return;
      if (meta.isSky || meta.isReflection || meta.isOverlay) return;
      const edges = new THREE.EdgesGeometry(obj.geometry, 24);
      const line = new THREE.LineSegments(edges, mats.wireframeLine);
      line.applyMatrix4(obj.matrixWorld);
      dstWire.add(line);
    });
  }

  mergeLayerWireframeGroup(highWireframeGroup, mats.wireframeLine);
  highWireframeGroup.visible = false;
  world.highWireframeGroup = highWireframeGroup;
  world.rootGroup.add(highWireframeGroup);
}

/**
 * Convenience eager wrapper kept for compatibility.
 */
export function buildHighQualityUpgrade(
  sceneId: SceneId,
  world: WorldSceneBundle,
  mats: SceneMaterialLibrary,
  _isSoftwareGl: boolean,
): void {
  captureHighDetailCandidates(world);
  buildHighQualityUpgradeFromCandidates(sceneId, world, mats);
}
