import * as THREE from 'three';
import { buildLayerEdgeWireframes, tagMesh } from './geometryBuilders';
import { SceneMaterialLibrary } from './materials';
import { DynamicWireframeItem, TaggedMeshData, WorldSceneBundle } from './types';

export function createBaseBundleGroups() {
  const rootGroup = new THREE.Group();
  const skyGroup = new THREE.Group();
  const groundGroup = new THREE.Group();
  const focalGroup = new THREE.Group();
  const surroundGroup = new THREE.Group();
  const propsGroup = new THREE.Group();
  const scaleGridGroup = new THREE.Group();
  const lightsGroup = new THREE.Group();
  const wireframeGroup = new THREE.Group();
  const dynamicWireframes: DynamicWireframeItem[] = [];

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
  scaleGridGroup.visible = false;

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
  };
}

function buildHighPolyCurvedGeometry(geo: THREE.BufferGeometry): THREE.BufferGeometry | null {
  if (geo instanceof THREE.ConeGeometry) {
    const p = geo.parameters;
    const radSeg = p.radialSegments ?? 8;
    if (radSeg > 16) return null;
    const highRad = Math.min(36, Math.max(28, Math.round(radSeg * 3)));
    return new THREE.ConeGeometry(
      p.radius,
      p.height,
      highRad,
      p.heightSegments ?? 1,
      p.openEnded ?? false,
      p.thetaStart ?? 0,
      p.thetaLength ?? Math.PI * 2,
    );
  }
  if (geo instanceof THREE.CylinderGeometry) {
    const p = geo.parameters;
    const radSeg = p.radialSegments ?? 8;
    if (radSeg > 16) return null;
    const highRad = Math.min(36, Math.max(24, Math.round(radSeg * 3)));
    return new THREE.CylinderGeometry(
      p.radiusTop,
      p.radiusBottom,
      p.height,
      highRad,
      p.heightSegments ?? 1,
      p.openEnded ?? false,
      p.thetaStart ?? 0,
      p.thetaLength ?? Math.PI * 2,
    );
  }
  if (geo instanceof THREE.SphereGeometry) {
    const p = geo.parameters;
    const wSeg = p.widthSegments ?? 8;
    const hSeg = p.heightSegments ?? 6;
    if (wSeg > 16 && hSeg > 12) return null;
    const highW = Math.min(36, Math.max(24, Math.round(wSeg * 3)));
    const highH = Math.min(24, Math.max(18, Math.round(hSeg * 3)));
    return new THREE.SphereGeometry(
      p.radius,
      highW,
      highH,
      p.phiStart ?? 0,
      p.phiLength ?? Math.PI * 2,
      p.thetaStart ?? 0,
      p.thetaLength ?? Math.PI,
    );
  }
  if (geo instanceof THREE.TorusGeometry) {
    const p = geo.parameters;
    const rSeg = p.radialSegments ?? 6;
    const tSeg = p.tubularSegments ?? 12;
    if (rSeg > 12 && tSeg > 16) return null;
    const highR = Math.min(20, Math.max(16, Math.round(rSeg * 3)));
    const highT = Math.min(42, Math.max(32, Math.round(tSeg * 3)));
    return new THREE.TorusGeometry(p.radius, p.tube, highR, highT, p.arc ?? Math.PI * 2);
  }
  if (geo instanceof THREE.LatheGeometry) {
    const p = geo.parameters;
    const segs = p.segments ?? 12;
    if (segs > 16) return null;
    const highSegs = Math.min(36, Math.max(24, Math.round(segs * 3)));
    return new THREE.LatheGeometry(p.points, highSegs, p.phiStart ?? 0, p.phiLength ?? Math.PI * 2);
  }
  if (geo instanceof THREE.TubeGeometry) {
    const p = geo.parameters;
    const tSeg = p.tubularSegments ?? 16;
    const rSeg = p.radialSegments ?? 8;
    if (rSeg > 12 && tSeg > 24) return null;
    const highT = Math.min(72, Math.max(36, Math.round(tSeg * 2)));
    const highR = Math.min(20, Math.max(16, Math.round(rSeg * 3)));
    return new THREE.TubeGeometry(p.path, highT, p.radius, highR, p.closed ?? false);
  }
  return null;
}

export function upgradeHorrorCurvedMeshesToDualTier(groups: THREE.Group[]): number {
  const candidates: THREE.Mesh[] = [];
  for (const group of groups) {
    group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.parent) return;
      const meta = obj.userData.breakdown as TaggedMeshData | undefined;
      if (meta?.isSky || meta?.isReflection) return;
      if (meta?.qualityTier === 'low' || meta?.qualityTier === 'high') return;
      candidates.push(obj);
    });
  }

  let upgradedCount = 0;
  for (const mesh of candidates) {
    const parent = mesh.parent;
    if (!parent) continue;
    const highGeo = buildHighPolyCurvedGeometry(mesh.geometry);
    if (!highGeo) continue;

    const meta = (mesh.userData.breakdown as TaggedMeshData | undefined) ?? {
      originalMaterial: mesh.material,
    };
    tagMesh(mesh, {
      isEmissive: meta.isEmissive,
      isReflection: meta.isReflection,
      isSky: meta.isSky,
      isOverlay: meta.isOverlay,
      qualityTier: 'low',
    });

    const highMesh = tagMesh(new THREE.Mesh(highGeo, mesh.material), {
      isEmissive: meta.isEmissive,
      isReflection: meta.isReflection,
      isSky: meta.isSky,
      isOverlay: meta.isOverlay,
      qualityTier: 'high',
    });
    highMesh.position.copy(mesh.position);
    highMesh.rotation.copy(mesh.rotation);
    highMesh.scale.copy(mesh.scale);
    highMesh.castShadow = mesh.castShadow;
    highMesh.receiveShadow = mesh.receiveShadow;
    highMesh.renderOrder = mesh.renderOrder;
    if (mesh.userData.isDynamic) {
      highMesh.userData.isDynamic = true;
    }
    parent.add(highMesh);
    upgradedCount++;
  }
  return upgradedCount;
}

export function finalizeHorrorBundle(
  g: ReturnType<typeof createBaseBundleGroups>,
  mats: SceneMaterialLibrary,
  update: (dt: number, elapsed: number) => void,
  opts: {
    nightBgHex: number;
    nightFogHex: number;
    nightFogDensity: number;
    bloomStrength?: number;
    bloomThreshold?: number;
  },
): WorldSceneBundle {
  upgradeHorrorCurvedMeshesToDualTier([g.groundGroup, g.focalGroup, g.surroundGroup, g.propsGroup]);
  buildLayerEdgeWireframes(g.groundGroup, g.wireframeGroup, g.dynamicWireframes, 'ground', mats.wireframeLine);
  buildLayerEdgeWireframes(g.focalGroup, g.wireframeGroup, g.dynamicWireframes, 'focal', mats.wireframeLine);
  buildLayerEdgeWireframes(g.surroundGroup, g.wireframeGroup, g.dynamicWireframes, 'surround', mats.wireframeLine);
  buildLayerEdgeWireframes(g.propsGroup, g.wireframeGroup, g.dynamicWireframes, 'props', mats.wireframeLine);
  g.wireframeGroup.visible = false;

  return {
    rootGroup: g.rootGroup,
    skyGroup: g.skyGroup,
    groundGroup: g.groundGroup,
    focalGroup: g.focalGroup,
    surroundGroup: g.surroundGroup,
    propsGroup: g.propsGroup,
    scaleGridGroup: g.scaleGridGroup,
    lightsGroup: g.lightsGroup,
    wireframeGroup: g.wireframeGroup,
    dynamicWireframes: g.dynamicWireframes,
    update,
    nightBgHex: opts.nightBgHex,
    nightFogHex: opts.nightFogHex,
    nightFogDensity: opts.nightFogDensity,
    bloomStrength: opts.bloomStrength ?? 0.12,
    bloomThreshold: opts.bloomThreshold ?? 0.92,
  };
}

export function setShadowCasting(light: THREE.PointLight | THREE.SpotLight, isSoftwareGl: boolean) {
  if (isSoftwareGl) return;
  light.castShadow = true;
  light.shadow.mapSize.set(512, 512);
  light.shadow.bias = -0.0012;
  light.shadow.normalBias = 0.025;
}
