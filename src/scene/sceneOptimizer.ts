import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SceneMaterialLibrary } from './materials';
import { computeNeonFlickerFactor } from './neonFlicker';
import { LightingSettings, QualityTier, TaggedMeshData, WorldSceneBundle } from './types';
import { addContactShadow, createChamferedBoxGeometry, tagMesh } from './geometryBuilders';

const _invLayerMat = new THREE.Matrix4();
const _relMat = new THREE.Matrix4();
const _identityMat = new THREE.Matrix4();

// Identical repeated parts across every builder instance: built once and shared.
// Flagged to survive world eviction so a later rebuild reuses the same GPU buffer.
const lifebuoyBandGeo = new THREE.BoxGeometry(0.11, 0.16, 0.17);
const drainBarGeo = new THREE.BoxGeometry(0.045, 0.038, 0.38);
lifebuoyBandGeo.userData.keepOnDispose = true;
drainBarGeo.userData.keepOnDispose = true;

let _softParticleTexture: THREE.CanvasTexture | null = null;

function getSoftParticleTexture(): THREE.CanvasTexture {
  if (_softParticleTexture) return _softParticleTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.68)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.18)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _softParticleTexture = tex;
  return tex;
}

let _glowSpriteTexture: THREE.CanvasTexture | null = null;

/** v2.6+ 粒子場共用的加法光暈 sprite：只建一次，跨世界逐出存活。 */
export function getGlowSpriteTexture(): THREE.CanvasTexture {
  if (_glowSpriteTexture) return _glowSpriteTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,.65)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 64, 64);
  _glowSpriteTexture = new THREE.CanvasTexture(canvas);
  return _glowSpriteTexture;
}

/**
 * Normalizes a BufferGeometry into a non-indexed geometry with strictly matching
 * position, normal, and uv attributes so BufferGeometryUtils.mergeGeometries succeeds reliably.
 */
function normalizeGeometryForMerge(
  source: THREE.BufferGeometry,
  transform: THREE.Matrix4,
): THREE.BufferGeometry | null {
  if (!source.attributes.position || source.attributes.position.count === 0) return null;
  const geo = source.index ? source.toNonIndexed() : source.clone();
  geo.applyMatrix4(transform);

  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }
  const vertexCount = geo.attributes.position.count;
  if (!geo.attributes.uv) {
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vertexCount * 2), 2));
  }

  // Strip any extra attributes (e.g., color, tangent) so all geometries in a batch share identical schema
  for (const attrName of Object.keys(geo.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
      geo.deleteAttribute(attrName);
    }
  }
  geo.morphAttributes = {};
  geo.clearGroups();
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

interface MergeBucket {
  material: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  isEmissive: boolean;
  isOverlay: boolean;
  qualityTier: QualityTier;
  renderOrder: number;
  meshes: THREE.Mesh[];
}

/**
 * Automatically batches static solid meshes AND order-independent static transparent overlays
 * (contact shadows and additive glow halos/cones) inside a layer group into merged BufferGeometry draw calls.
 * Preserves all dynamic actors, instanced meshes, custom shader water/puddles, reflections, and view-mode tags.
 */
export function optimizeStaticLayer(layerGroup: THREE.Group): void {
  layerGroup.updateWorldMatrix(true, true);
  _invLayerMat.copy(layerGroup.matrixWorld).invert();

  const buckets = new Map<string, MergeBucket>();
  const singleStaticMeshes: THREE.Mesh[] = [];

  layerGroup.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj instanceof THREE.InstancedMesh) return;
    if (isInsideDynamicBranch(obj, layerGroup)) return;

    const meta = obj.userData.breakdown as TaggedMeshData | undefined;
    // Skip sky, reflections, or meshes without breakdown metadata
    if (!meta || meta.isSky || meta.isReflection) return;
    if (Array.isArray(obj.material)) return;

    const mat = obj.material;
    // Skip custom shader materials (water/puddle GPU shaders)
    if (mat.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey) {
      return;
    }

    const isOverlay = Boolean(meta.isOverlay);
    if (isOverlay || mat.transparent) {
      // Only batch mathematically order-independent static overlays:
      // 1) Coplanar ground contact shadows (depthWrite: false)
      // 2) Additive-blended halos & light cones (depthWrite: false, AdditiveBlending)
      const isOrderIndependentOverlay =
        isOverlay &&
        !mat.depthWrite &&
        (mat.blending === THREE.AdditiveBlending || mat.name === 'contactShadow');
      if (!isOrderIndependentOverlay) return;
    }

    const qualityTier: QualityTier = meta.qualityTier ?? 'both';
    const key = `${mat.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}|${meta.isEmissive ? 1 : 0}|${isOverlay ? 1 : 0}|${qualityTier}|${obj.renderOrder}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
        isEmissive: Boolean(meta.isEmissive),
        isOverlay,
        qualityTier,
        renderOrder: obj.renderOrder,
        meshes: [],
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(obj);
  });

  const removedGeos = new Set<THREE.BufferGeometry>();

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) {
      singleStaticMeshes.push(...bucket.meshes);
      continue;
    }

    const geos: THREE.BufferGeometry[] = [];
    for (const m of bucket.meshes) {
      _relMat.multiplyMatrices(_invLayerMat, m.matrixWorld);
      const normalized = normalizeGeometryForMerge(m.geometry, _relMat);
      if (normalized) geos.push(normalized);
    }
    if (geos.length < 2) {
      for (const g of geos) g.dispose();
      continue;
    }

    const mergedGeo = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!mergedGeo) continue;

    mergedGeo.computeBoundingBox();
    mergedGeo.computeBoundingSphere();

    const mergedMesh = tagMesh(new THREE.Mesh(mergedGeo, bucket.material), {
      isEmissive: bucket.isEmissive,
      isOverlay: bucket.isOverlay,
      qualityTier: bucket.qualityTier,
    });
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    mergedMesh.renderOrder = bucket.renderOrder;
    mergedMesh.matrixAutoUpdate = false;
    mergedMesh.updateMatrix();
    layerGroup.add(mergedMesh);

    // Detach original individual static meshes (defer geometry dispose until shared-ref check)
    for (const oldMesh of bucket.meshes) {
      if (oldMesh.parent) oldMesh.parent.remove(oldMesh);
      removedGeos.add(oldMesh.geometry);
    }
  }

  // Only dispose geometries that are no longer referenced by any surviving mesh in this layer
  if (removedGeos.size > 0) {
    layerGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh && removedGeos.has(obj.geometry)) {
        removedGeos.delete(obj.geometry);
      }
    });
    for (const geo of removedGeos) {
      if (geo.userData?.keepOnDispose !== true) {
        geo.dispose();
      }
    }
  }

  for (const s of singleStaticMeshes) {
    s.matrixAutoUpdate = false;
    s.updateMatrix();
  }
}

/**
 * Merges all static LineSegments inside each named layer sub-group of wireframeGroup
 * into a single LineSegments draw call per layer (cuts wireframe draw calls by >95%).
 */
export function mergeLayerWireframeGroup(
  wireframeGroup: THREE.Group,
  lineMat: THREE.LineBasicMaterial,
): void {
  for (const layerWire of wireframeGroup.children) {
    const byTier = new Map<QualityTier, { geos: THREE.BufferGeometry[]; oldLines: THREE.LineSegments[] }>();

    for (const child of layerWire.children) {
      if (child instanceof THREE.LineSegments && child.geometry.attributes.position) {
        const tier: QualityTier = (child.userData.qualityTier as QualityTier | undefined) ?? 'both';
        const g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
        child.updateMatrix();
        if (!child.matrix.equals(_identityMat)) {
          g.applyMatrix4(child.matrix);
        }
        for (const attr of Object.keys(g.attributes)) {
          if (attr !== 'position') g.deleteAttribute(attr);
        }
        let entry = byTier.get(tier);
        if (!entry) {
          entry = { geos: [], oldLines: [] };
          byTier.set(tier, entry);
        }
        entry.geos.push(g);
        entry.oldLines.push(child);
      }
    }

    for (const [tier, entry] of byTier.entries()) {
      if (entry.geos.length < 2) {
        for (const g of entry.geos) g.dispose();
        continue;
      }

      const merged = mergeGeometries(entry.geos, false);
      for (const g of entry.geos) g.dispose();
      if (!merged) continue;

      merged.computeBoundingSphere();
      for (const old of entry.oldLines) {
        layerWire.remove(old);
        old.geometry.dispose();
      }

      const combined = new THREE.LineSegments(merged, lineMat);
      combined.userData.qualityTier = tier;
      combined.matrixAutoUpdate = false;
      combined.updateMatrix();
      layerWire.add(combined);
    }
  }
}

/**
 * Adds edge wireframes for newly added static enrichment objects into an existing wireframe layer group.
 */
export function appendStaticWireframesToLayer(
  objects: THREE.Object3D[],
  wireframeGroup: THREE.Group,
  layerName: 'focal' | 'surround' | 'ground' | 'props',
  lineMat: THREE.LineBasicMaterial,
): void {
  const layerWire = wireframeGroup.children.find((c) => c.name === layerName);
  if (!layerWire) return;

  for (const root of objects) {
    root.updateWorldMatrix(true, true);
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const meta = obj.userData.breakdown as TaggedMeshData | undefined;
      if (meta?.isSky || meta?.isReflection || meta?.isOverlay) return;
      const edges = new THREE.EdgesGeometry(obj.geometry, 20);
      const line = new THREE.LineSegments(edges, lineMat);
      line.applyMatrix4(obj.matrixWorld);
      layerWire.add(line);
    });
  }
}

/**
 * Full static batching pass for a WorldSceneBundle (reduces draw calls by ~75–88%).
 */
export function optimizeStaticWorld(
  world: WorldSceneBundle,
  lineMat: THREE.LineBasicMaterial,
): void {
  optimizeStaticLayer(world.groundGroup);
  optimizeStaticLayer(world.focalGroup);
  optimizeStaticLayer(world.surroundGroup);
  optimizeStaticLayer(world.propsGroup);
  mergeLayerWireframeGroup(world.wireframeGroup, lineMat);

  // Freeze static scale-grid matrices to avoid per-frame matrix checks
  world.scaleGridGroup.traverse((obj) => {
    if (obj !== world.scaleGridGroup) {
      obj.matrixAutoUpdate = false;
      obj.updateMatrix();
    }
  });
}

/**
 * Marks a module-level geometry as shared across world instances. It is skipped
 * by `disposeWorldResources` so an evicted world cannot free a GPU buffer that
 * another resident or later-rebuilt world still references.
 */
export function keepSharedGeometry(geometry: THREE.BufferGeometry): void {
  geometry.userData.keepOnDispose = true;
}

/**
 * Releases all GPU geometries and per-world materials owned by a single WorldSceneBundle
 * (used by LRU eviction and full renderer teardown). Materials listed in `sharedMaterials`
 * belong to the shared library and are intentionally left intact; geometries flagged via
 * `keepSharedGeometry` are likewise preserved.
 */
export function disposeWorldResources(
  world: WorldSceneBundle,
  sharedMaterials?: readonly THREE.Material[],
): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const shared = new Set<THREE.Material>(sharedMaterials ?? []);
  const disposeMaterial = (material: THREE.Material | THREE.Material[]): void => {
    const list = Array.isArray(material) ? material : [material];
    for (const mat of list) {
      if (mat && !shared.has(mat) && !disposedMats.has(mat)) {
        disposedMats.add(mat);
        mat.dispose();
      }
    }
  };
  world.rootGroup.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments || obj instanceof THREE.Points) {
      if (
        obj.geometry &&
        !disposedGeos.has(obj.geometry) &&
        obj.geometry.userData?.keepOnDispose !== true
      ) {
        disposedGeos.add(obj.geometry);
        obj.geometry.dispose();
      }
      disposeMaterial(obj.material as THREE.Material | THREE.Material[]);
    }
  });
  world.cachedAllLights = undefined;
  world.cachedPointLights = undefined;
  world.cachedTaggedMeshes = undefined;
  world.cachedOverlayPoints = undefined;
  world.highDetailCandidates = undefined;
}

/**
 * Disposes module-level shared procedural textures created by sceneOptimizer.
 */
export function disposeSharedOptimizerResources(): void {
  if (_softParticleTexture) {
    _softParticleTexture.dispose();
    _softParticleTexture = null;
  }
  if (_glowSpriteTexture) {
    _glowSpriteTexture.dispose();
    _glowSpriteTexture = null;
  }
}

// =========================================================================
// SHARED AMBIENT MICRO-LIFE: SOFT MOTES, STEAM, CLOUD DRIFT & LIGHT BREATHING
// =========================================================================

export interface MoteFieldHandle {
  points: THREE.Points;
  update: (elapsed: number) => void;
}

export interface SoftMoteFieldOptions {
  count: number;
  center: [number, number, number];
  spread: [number, number, number];
  colorHex: number;
  size: number;
  opacity: number;
  mode: 'mote' | 'firefly' | 'steam';
  seed?: number;
}

/**
 * Zero-GC ambient micro-particle field (lamp dust motes, lakeside fireflies, or rising warm steam).
 */
export function createSoftMoteField(options: SoftMoteFieldOptions): MoteFieldHandle {
  const { count, center, spread, colorHex, size, opacity, mode, seed = 101 } = options;
  const positions = new Float32Array(count * 3);
  const basePos = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);

  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < count; i++) {
    const bx = center[0] + (rand() - 0.5) * spread[0];
    const by = center[1] + (rand() - 0.5) * spread[1];
    const bz = center[2] + (rand() - 0.5) * spread[2];
    basePos[i * 3] = bx;
    basePos[i * 3 + 1] = by;
    basePos[i * 3 + 2] = bz;
    positions[i * 3] = bx;
    positions[i * 3 + 1] = by;
    positions[i * 3 + 2] = bz;
    phases[i] = rand() * Math.PI * 2;
    speeds[i] = 0.55 + rand() * 0.75;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: colorHex,
    map: getSoftParticleTexture(),
    size,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });

  const points = new THREE.Points(geo, mat);
  points.userData.breakdown = {
    originalMaterial: mat,
    isOverlay: true,
  } satisfies TaggedMeshData;
  points.renderOrder = 4;

  const posAttr = geo.attributes.position as THREE.BufferAttribute;

  const update = (elapsed: number) => {
    if (mode === 'steam') {
      const riseSpan = Math.max(0.8, spread[1]);
      for (let i = 0; i < count; i++) {
        const t = ((elapsed * 0.24 * speeds[i] + phases[i]) % 1 + 1) % 1;
        const bx = basePos[i * 3];
        const by = center[1] - riseSpan * 0.5 + t * riseSpan;
        const bz = basePos[i * 3 + 2];
        const driftX = Math.sin(elapsed * 0.9 + phases[i] * 3) * (0.14 + t * 0.28);
        const driftZ = Math.cos(elapsed * 0.75 + phases[i] * 2) * (0.1 + t * 0.22);
        posAttr.setXYZ(i, bx + driftX, by, bz + driftZ);
      }
    } else if (mode === 'firefly') {
      for (let i = 0; i < count; i++) {
        const p = phases[i];
        const sp = speeds[i];
        const x = basePos[i * 3] + Math.sin(elapsed * 0.48 * sp + p) * 0.65;
        const y = basePos[i * 3 + 1] + Math.sin(elapsed * 0.72 * sp + p * 1.7) * 0.32;
        const z = basePos[i * 3 + 2] + Math.cos(elapsed * 0.42 * sp + p * 1.3) * 0.65;
        posAttr.setXYZ(i, x, y, z);
      }
      mat.opacity = opacity * (0.72 + 0.28 * Math.sin(elapsed * 1.4 + seed));
    } else {
      // Gentle lamp dust motes
      for (let i = 0; i < count; i++) {
        const p = phases[i];
        const sp = speeds[i];
        const x = basePos[i * 3] + Math.sin(elapsed * 0.35 * sp + p) * 0.32;
        const y = basePos[i * 3 + 1] + Math.cos(elapsed * 0.42 * sp + p * 1.4) * 0.22;
        const z = basePos[i * 3 + 2] + Math.sin(elapsed * 0.31 * sp + p * 0.9) * 0.32;
        posAttr.setXYZ(i, x, y, z);
      }
    }
    posAttr.needsUpdate = true;
  };

  return { points, update };
}

/**
 * Gently drifts flat-shaded sky cloud blocks horizontally across outdoor night skies.
 */
export function animateSkyClouds(
  skyGroup: THREE.Group,
  mats: SceneMaterialLibrary,
  dt: number,
): void {
  const children = skyGroup.children;
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (child instanceof THREE.Mesh && child.material === mats.cloudBlock) {
      child.position.x += dt * (0.28 + (i % 3) * 0.08);
      if (child.position.x > 78) {
        child.position.x = -78;
      }
    }
  }
}

/**
 * Applies ultra-subtle, phase-staggered natural light breathing (±3.5%) to local PointLights
 * multiplicatively on top of the user's LightingSettings so slider adjustments are always preserved.
 * Uses pre-cached PointLight arrays when available to avoid per-frame instanceof checks.
 */
export function animateLightBreathing(
  world: WorldSceneBundle,
  elapsed: number,
  lighting: LightingSettings,
): void {
  const keyScale = lighting.keyLightIntensity;
  const flickerAmt = lighting.flickerIntensity ?? 0;
  const cached = world.cachedPointLights;
  if (cached) {
    for (let i = 0; i < cached.length; i++) {
      const entry = cached[i];
      const breath = 1 + Math.sin(elapsed * (1.1 + (i % 4) * 0.22) + i * 1.73) * 0.036;
      const flicker =
        flickerAmt > 0.001
          ? 1 + (computeNeonFlickerFactor(elapsed, (i % 6) + 1.5, flickerAmt) - 1) * 0.42
          : 1;
      entry.light.intensity = entry.baseIntensity * keyScale * breath * flicker;
    }
    return;
  }

  let idx = 0;
  const children = world.lightsGroup.children;
  for (let i = 0; i < children.length; i++) {
    const obj = children[i];
    if (obj instanceof THREE.PointLight) {
      const base =
        typeof obj.userData.baseIntensity === 'number'
          ? (obj.userData.baseIntensity as number)
          : obj.intensity;
      const breath = 1 + Math.sin(elapsed * (1.1 + (idx % 4) * 0.22) + idx * 1.73) * 0.036;
      const flicker =
        flickerAmt > 0.001
          ? 1 + (computeNeonFlickerFactor(elapsed, (idx % 6) + 1.5, flickerAmt) - 1) * 0.42
          : 1;
      obj.intensity = base * keyScale * breath * flicker;
      idx++;
    }
  }
}

// =========================================================================
// SHARED COMPOSITE LOW-POLY DETAIL PROP BUILDERS (3–8 PARTS EACH)
// =========================================================================

/**
 * Sagging overhead power/utility cable between two world points with small insulator beads.
 */
export function createHangingPowerCable(
  from: [number, number, number],
  to: [number, number, number],
  sag: number,
  mats: SceneMaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  const vFrom = new THREE.Vector3(...from);
  const vTo = new THREE.Vector3(...to);
  const vMid = vFrom.clone().lerp(vTo, 0.5);
  vMid.y -= sag;

  const curve = new THREE.QuadraticBezierCurve3(vFrom, vMid, vTo);
  const cable = tagMesh(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.018, 4, false), mats.metalPole));
  group.add(cable);

  for (const t of [0.04, 0.96]) {
    const pt = curve.getPoint(t);
    const ins = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 6), mats.ceramicCream));
    ins.position.copy(pt);
    group.add(ins);
  }
  return group;
}

/**
 * Low-poly coiled mooring rope sitting flush on stone quay or timber deck (y = 0).
 */
export function createCoiledRope(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const r = 0.24 - i * 0.045;
    const coil = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(r, 0.042, 5, 10), mats.burlapTan));
    coil.rotation.x = Math.PI / 2;
    coil.position.y = 0.042 + i * 0.068;
    coil.castShadow = true;
    group.add(coil);
  }
  addContactShadow(group, mats, 0.72, 0.72, 0.012);
  return group;
}

/**
 * Coastal orange/cream lifebuoy ring mounted on a railing post or pier wall.
 */
export function createLifebuoyBlock(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const ring = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.075, 6, 10), mats.lifebuoyOrange));
  ring.castShadow = true;
  group.add(ring);
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const band = tagMesh(new THREE.Mesh(lifebuoyBandGeo, mats.ceramicCream));
    band.position.set(Math.cos(ang) * 0.28, Math.sin(ang) * 0.28, 0);
    band.rotation.z = ang;
    group.add(band);
  }
  return group;
}

/**
 * Stacked low-poly firewood logs sheltered beside a village cottage (y = 0).
 */
export function createFirewoodStack(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const logGeo = new THREE.CylinderGeometry(0.085, 0.09, 0.56, 6);
  logGeo.rotateX(Math.PI / 2);
  const rows = [
    { y: 0.09, xs: [-0.28, -0.09, 0.1, 0.29] },
    { y: 0.24, xs: [-0.19, 0.0, 0.19] },
    { y: 0.39, xs: [-0.1, 0.1] },
  ];
  for (const row of rows) {
    for (let i = 0; i < row.xs.length; i++) {
      const log = tagMesh(
        new THREE.Mesh(logGeo, i % 2 === 0 ? mats.woodBrown : mats.benchWood),
      );
      log.position.set(row.xs[i], row.y, 0);
      log.castShadow = true;
      group.add(log);
    }
  }
  addContactShadow(group, mats, 0.92, 0.78, 0.012);
  return group;
}

/**
 * Low-poly safety traffic cone with bright accent collar (y = 0).
 */
export function createTrafficCone(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const base = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.36), mats.tireDark));
  base.position.y = 0.03;
  const cone = tagMesh(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.58, 6), mats.lifebuoyOrange));
  cone.position.y = 0.34;
  cone.castShadow = true;
  const collar = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.108, 0.12, 6), mats.ceramicCream));
  collar.position.y = 0.36;
  group.add(base, cone, collar);
  addContactShadow(group, mats, 0.52, 0.52, 0.012);
  return group;
}

/**
 * Wall/column-mounted convex traffic mirror block for underground garages & corners.
 */
export function createConvexMirror(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const bracket = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.42), mats.metalPole));
  bracket.position.set(0, 0, 0.21);
  const rim = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.09, 10), mats.lifebuoyOrange));
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 0, 0.42);
  const mirror = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.11, 10), mats.carGlass));
  mirror.rotation.x = Math.PI / 2;
  mirror.position.set(0, 0, 0.43);
  group.add(bracket, rim, mirror);
  return group;
}

/**
 * Flush street/curb storm drain grate block.
 */
export function createCurbDrain(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const frame = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.03, 0.46), mats.manhole));
  frame.position.y = 0.015;
  group.add(frame);
  for (let i = -2; i <= 2; i++) {
    const bar = tagMesh(new THREE.Mesh(drainBarGeo, mats.metalPole));
    bar.position.set(i * 0.13, 0.02, 0);
    group.add(bar);
  }
  return group;
}

/**
 * Low-lying translucent atmospheric mist strip for subtle nocturnal depth layering.
 */
export function createHorizonMistBand(
  mats: SceneMaterialLibrary,
  width: number,
  height: number,
  tint: 'purple' | 'cyan' | 'magenta',
): THREE.Mesh {
  const mat =
    tint === 'cyan' ? mats.mistCyan : tint === 'magenta' ? mats.mistMagenta : mats.mistPurple;
  const mesh = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat), {
    isOverlay: true,
  });
  mesh.renderOrder = 4;
  return mesh;
}

/**
 * Small glowing geometric oil-bottle / service stand or air-water station box.
 */
export function createServiceKioskBox(mats: SceneMaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const plinth = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.74, 0.14, 0.54, 0.03), mats.metalPole));
  const body = tagMesh(new THREE.Mesh(createChamferedBoxGeometry(0.64, 1.18, 0.44, 0.04), mats.concreteLight));
  body.position.y = 0.14;
  body.castShadow = true;
  const topCap = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.18, 0.46), mats.signBlue), {
    isEmissive: true,
  });
  topCap.position.y = 1.38;
  const gauge = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 8), mats.warmWhiteGlow), {
    isEmissive: true,
  });
  gauge.rotation.x = Math.PI / 2;
  gauge.position.set(0, 1.02, 0.22);
  group.add(plinth, body, topCap, gauge);
  addContactShadow(group, mats, 0.96, 0.78, 0.014);
  return group;
}
