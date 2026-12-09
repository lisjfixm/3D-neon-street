import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import type { GTAOPass as GTAOPassType } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { createCinematicFinishShader, createNeonCityEnvironment } from './aaaShaders';
import {
  CachedLightEntry,
  CachedPointLightEntry,
  CachedTaggedMeshEntry,
  CameraPose,
  CameraPresetId,
  DEFAULT_LAYER_VISIBILITY,
  DEFAULT_LIGHTING_SETTINGS,
  LayerVisibility,
  LightingSettings,
  QualityTier,
  RenderQuality,
  SCENE_CONFIGS,
  SceneController,
  SceneId,
  TaggedMeshData,
  ViewMode,
  WorldSceneBundle,
} from './types';
import { SceneMaterialLibrary, createMaterialLibrary } from './materials';
import { enrichSceneWorld } from './enrichScenes';
import {
  buildHighQualityUpgradeFromCandidates,
  captureHighDetailCandidates,
  ensureHighDetailWireframes,
} from './highQualityUpgrade';
import {
  animateLightBreathing,
  disposeSharedOptimizerResources,
  disposeWorldResources,
  optimizeStaticWorld,
} from './sceneOptimizer';
import { CustomSceneHandle, buildSceneCustomizationLayer } from './customizerBuilder';
import {
  CustomizableSceneId,
  SceneCustomization,
  SceneCustomizationsMap,
  cloneDefaultCustomizations,
  isCustomizableSceneId,
} from './customizerConfig';
import { getSceneV2MoodConfig, resolveQualityVisibility } from './v2DetailRules';
import { getCameraRigLimits, isHorrorInteriorSceneId } from './horrorSpecs';

type WorldBuilderFn = (mats: SceneMaterialLibrary, isSoftwareGl: boolean) => WorldSceneBundle;

// Dynamic code-split loaders for all 18 worlds so initial JS bundle only loads the active scene
const WORLD_LOADERS: Record<SceneId, () => Promise<WorldBuilderFn>> = {
  street: () => import('./buildStreetWorld').then((m) => m.buildStreetWorld),
  rooftop: () => import('./buildRooftopWorld').then((m) => m.buildRooftopWorld),
  canal: () => import('./buildCanalWorld').then((m) => m.buildCanalWorld),
  station: () => import('./buildStationWorld').then((m) => m.buildStationWorld),
  dock: () => import('./buildDockWorld').then((m) => m.buildDockWorld),
  skybar: () => import('./buildSkybarWorld').then((m) => m.buildSkybarWorld),
  garage: () => import('./buildGarageWorld').then((m) => m.buildGarageWorld),
  village: () => import('./buildVillageWorld').then((m) => m.buildVillageWorld),
  konbini: () => import('./buildKonbiniWorld').then((m) => m.buildKonbiniWorld),
  boardwalk: () => import('./buildBoardwalkWorld').then((m) => m.buildBoardwalkWorld),
  cinema: () => import('./buildCinemaWorld').then((m) => m.buildCinemaWorld),
  gasstation: () => import('./buildGasStationWorld').then((m) => m.buildGasStationWorld),
  courtyard: () => import('./buildCourtyardWorld').then((m) => m.buildCourtyardWorld),
  riverside: () => import('./buildRiversideWorld').then((m) => m.buildRiversideWorld),
  overpass: () => import('./buildOverpassWorld').then((m) => m.buildOverpassWorld),
  library: () => import('./buildLibraryWorld').then((m) => m.buildLibraryWorld),
  terminal: () => import('./buildTerminalWorld').then((m) => m.buildTerminalWorld),
  market: () => import('./buildMarketWorld').then((m) => m.buildMarketWorld),
  z30: () => import('./buildHorrorWorlds').then((m) => m.buildZ30GuardBooth),
  z32: () => import('./buildHorrorWorlds').then((m) => m.buildZ32SharedBathroom),
  z35: () => import('./buildHorrorWorlds').then((m) => m.buildZ35TapeArchive),
  z38: () => import('./buildHorrorWorlds').then((m) => m.buildZ38SurveillanceRoom),
  z40: () => import('./buildHorrorWorlds').then((m) => m.buildZ40SpecimenRoom),
  z43: () => import('./buildHorrorWorlds').then((m) => m.buildZ43ObservationCorridor),
};

const MAX_RESIDENT_WORLDS = 4;

// Zero-GC reusable math & atmosphere instances
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _captureEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _bgColor = new THREE.Color(0x0c1026);
const _nightFog = new THREE.FogExp2(0x0c1026, 0.01);

// Reject malformed / non-finite pose vectors so a corrupt saved view cannot
// push NaN into the camera or controls.
function isValidPoseVec3(value: unknown): value is [number, number, number] {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((n) => typeof n === 'number' && Number.isFinite(n))
  );
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface CreateStreetSceneOptions {
  container: HTMLElement;
  initialSceneId?: SceneId;
  initialCustomizations?: SceneCustomizationsMap;
  onCameraInteract?: () => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
  onWebGLError?: () => void;
  onSceneLoadError?: (sceneId: SceneId) => void;
}

export function createStreetScene(options: CreateStreetSceneOptions): SceneController | null {
  const {
    container,
    initialSceneId = 'gasstation',
    initialCustomizations,
    onCameraInteract,
    onContextLost,
    onContextRestored,
    onWebGLError,
    onSceneLoadError,
  } = options;

  const isSoftwareGl = detectSoftwareWebGL();
  let renderer: THREE.WebGLRenderer;

  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      // Keep the drawing buffer so screenshot export (toDataURL) does not read a cleared buffer.
      preserveDrawingBuffer: true,
    });
  } catch {
    onWebGLError?.();
    return null;
  }

  let viewportWidth = Math.max(container.clientWidth, 1);
  let viewportHeight = Math.max(container.clientHeight, 1);

  const getMaxTargetDpr = (quality: RenderQuality): number => {
    if (isSoftwareGl) return 1;
    const nativeDpr = window.devicePixelRatio || 1;
    // Slightly tighter DPR cap in High mode when GTAO is active cuts fragment fill-rate ~44% with crisp AA
    return Math.min(nativeDpr, quality === 'high' ? 1.5 : 1.75);
  };

  let currentDpr = getMaxTargetDpr('low');

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.93;
  renderer.setPixelRatio(currentDpr);
  renderer.setSize(viewportWidth, viewportHeight);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';

  const scene = new THREE.Scene();
  scene.background = _bgColor;

  // Mandatory Studio PBR environment reflection via RoomEnvironment (V1) + lazy HDR Neon-City PMREM (V2)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  let envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.24;
  pmremGenerator.dispose();

  let neonCityEnvRT: THREE.WebGLRenderTarget | null = null;
  const ensureNeonCityEnv = (): THREE.Texture => {
    if (!neonCityEnvRT) {
      neonCityEnvRT = createNeonCityEnvironment(renderer);
    }
    return neonCityEnvRT.texture;
  };

  // Shared PBR material library (Version 2 PBR textures synthesized lazily on demand)
  const mats = createMaterialLibrary(renderer);

  // Materials owned by the shared library (including the lazy horror suite) must not be
  // disposed when a single world is evicted; only per-world owned materials are released.
  const sharedWorldMaterials = (): THREE.Material[] => {
    const horror = mats.peekHorrorSuite();
    return horror ? mats.allMaterials.concat(horror.allMaterials) : mats.allMaterials;
  };

  // LRU-bounded world cache + resolved builder module cache
  const builderCache: Partial<Record<SceneId, WorldBuilderFn>> = {};
  const worlds: Partial<Record<SceneId, WorldSceneBundle>> = {};
  const customHandles: Partial<Record<CustomizableSceneId, CustomSceneHandle>> = {};
  const currentCustomizations: SceneCustomizationsMap = initialCustomizations
    ? {
        courtyard: { ...initialCustomizations.courtyard },
        street: { ...initialCustomizations.street },
        konbini: { ...initialCustomizations.konbini },
      }
    : cloneDefaultCustomizations();
  const worldLruOrder: SceneId[] = [];
  let sceneLoadToken = 0;
  // Latest requested camera pose per scene while its chunk is still loading, so a
  // second bookmarked switch to the same in-flight scene updates the pose instead of
  // restarting the load or dropping the requested pose.
  const pendingPoseByScene = new Map<SceneId, CameraPose>();
  const loadingSceneIds = new Set<SceneId>();

  let currentLighting: LightingSettings = { ...DEFAULT_LIGHTING_SETTINGS };
  let currentQuality: RenderQuality = 'low';
  let activeSceneId: SceneId = initialSceneId;

  const disposeCustomHandle = (sceneId: CustomizableSceneId, world?: WorldSceneBundle) => {
    const existing = customHandles[sceneId];
    if (!existing) return;
    if (world) {
      world.propsGroup.remove(existing.group);
      world.rootGroup.remove(existing.wireframeGroup);
    } else {
      existing.group.parent?.remove(existing.group);
      existing.wireframeGroup.parent?.remove(existing.wireframeGroup);
    }
    existing.dispose();
    delete customHandles[sceneId];
  };

  const applyCustomizationToWorld = (sceneId: SceneId, world: WorldSceneBundle) => {
    if (!isCustomizableSceneId(sceneId)) return;
    disposeCustomHandle(sceneId, world);
    const handle = buildSceneCustomizationLayer(sceneId, currentCustomizations[sceneId], mats);
    world.propsGroup.add(handle.group);
    world.rootGroup.add(handle.wireframeGroup);
    handle.update(0, simTime, currentLighting);
    customHandles[sceneId] = handle;
    rebuildWorldCaches(world);
  };

  const rebuildWorldCaches = (world: WorldSceneBundle) => {
    const allLights: CachedLightEntry[] = [];
    const pointLights: CachedPointLightEntry[] = [];
    const lightGroups = world.highLightsGroup
      ? [world.lightsGroup, world.highLightsGroup]
      : [world.lightsGroup];

    for (const grp of lightGroups) {
      grp.traverse((obj) => {
        if (!(obj instanceof THREE.Light)) return;
        if (typeof obj.userData.baseIntensity !== 'number') {
          obj.userData.baseIntensity = obj.intensity;
        }
        const baseIntensity = obj.userData.baseIntensity as number;
        const isAmbient =
          obj instanceof THREE.HemisphereLight ||
          obj instanceof THREE.DirectionalLight ||
          obj instanceof THREE.AmbientLight;
        allLights.push({ light: obj, isAmbient, baseIntensity });
        if (obj instanceof THREE.PointLight && grp === world.lightsGroup) {
          pointLights.push({ light: obj, baseIntensity });
        }
      });
    }

    const taggedMeshes: CachedTaggedMeshEntry[] = [];
    const overlayPoints: THREE.Object3D[] = [];
    const inspectGroups: THREE.Group[] = [
      world.groundGroup,
      world.focalGroup,
      world.surroundGroup,
      world.propsGroup,
    ];
    if (world.highDetailGroup) {
      inspectGroups.push(world.highDetailGroup);
    }

    for (const grp of inspectGroups) {
      grp.traverse((obj) => {
        if (obj instanceof THREE.Points || obj instanceof THREE.LineSegments) {
          const meta = obj.userData.breakdown as TaggedMeshData | undefined;
          if (meta?.isOverlay) {
            overlayPoints.push(obj);
          }
          return;
        }
        if (obj instanceof THREE.Mesh) {
          const meta = obj.userData.breakdown as TaggedMeshData | undefined;
          if (meta) {
            taggedMeshes.push({ mesh: obj, meta });
          }
        }
      });
    }

    world.cachedAllLights = allLights;
    world.cachedPointLights = pointLights;
    world.cachedTaggedMeshes = taggedMeshes;
    world.cachedOverlayPoints = overlayPoints;
  };

  const applyWorldLighting = (world: WorldSceneBundle) => {
    const cached = world.cachedAllLights;
    if (!cached) return;
    const ambScale = currentLighting.ambientIntensity;
    const keyScale = currentLighting.keyLightIntensity;
    for (let i = 0; i < cached.length; i++) {
      const entry = cached[i];
      entry.light.intensity = entry.baseIntensity * (entry.isAmbient ? ambScale : keyScale);
    }
  };

  const touchWorldLru = (id: SceneId) => {
    const idx = worldLruOrder.indexOf(id);
    if (idx !== -1) {
      worldLruOrder.splice(idx, 1);
    }
    worldLruOrder.push(id);

    // Evict least-recently-used inactive worlds beyond MAX_RESIDENT_WORLDS to cap GPU VRAM
    while (worldLruOrder.length > MAX_RESIDENT_WORLDS) {
      const oldestId = worldLruOrder[0];
      if (oldestId === activeSceneId) break;
      worldLruOrder.shift();
      const evicted = worlds[oldestId];
      if (evicted) {
        if (isCustomizableSceneId(oldestId)) {
          disposeCustomHandle(oldestId, evicted);
        }
        scene.remove(evicted.rootGroup);
        disposeWorldResources(evicted, sharedWorldMaterials());
        delete worlds[oldestId];
      }
    }
  };

  const ensureHighDetailForWorld = (id: SceneId, world: WorldSceneBundle) => {
    let changed = false;
    if (currentQuality === 'high' && !world.highDetailBuilt) {
      buildHighQualityUpgradeFromCandidates(id, world, mats);
      changed = true;
    }
    if (currentQuality === 'high' && currentViewMode === 'wireframe' && !world.highWireframeBuilt) {
      ensureHighDetailWireframes(world, mats);
    }
    if (changed) {
      rebuildWorldCaches(world);
    }
  };

  const constructWorld = (id: SceneId, builder: WorldBuilderFn): WorldSceneBundle => {
    const w = builder(mats, isSoftwareGl);
    const extraUpdate = enrichSceneWorld(id, w, mats);
    const baseUpdate = w.update;
    w.update = (dt: number, elapsed: number) => {
      baseUpdate(dt, elapsed);
      extraUpdate(dt, elapsed);
    };
    // Capture lightweight bounding-box snapshots BEFORE static batching; build high-poly meshes lazily on demand
    captureHighDetailCandidates(w);
    optimizeStaticWorld(w, mats.wireframeLine);
    rebuildWorldCaches(w);
    applyWorldLighting(w);
    w.rootGroup.visible = false;
    worlds[id] = w;
    scene.add(w.rootGroup);
    return w;
  };

  const initialHero = SCENE_CONFIGS[activeSceneId].presets.hero;
  const initialRig = getCameraRigLimits(activeSceneId);
  const camera = new THREE.PerspectiveCamera(
    initialHero.fov,
    viewportWidth / viewportHeight,
    initialRig.near,
    initialRig.far,
  );
  camera.position.set(...initialHero.position);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...initialHero.target);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.075;
  controls.maxPolarAngle = initialRig.maxPolarAngle;
  controls.minPolarAngle = 0.14;
  controls.minDistance = initialRig.minDistance;
  controls.maxDistance = initialRig.maxDistance;
  controls.panSpeed = 0.85;
  controls.rotateSpeed = 0.78;
  controls.update();

  // Neutral clay-mode studio lighting rig (shared across all scenes)
  const clayKeyLight = new THREE.DirectionalLight(0xedf2ff, 1.45);
  clayKeyLight.position.set(16, 28, 20);
  const clayFillLight = new THREE.HemisphereLight(0xcbd7f5, 0x2c344d, 0.95);
  const clayLightGroup = new THREE.Group();
  clayLightGroup.add(clayKeyLight, clayFillLight);
  clayLightGroup.visible = false;
  scene.add(clayLightGroup);

  // Post-processing Bloom (GPU only) + lazy GTAO + AAA Cinematic Finish Pass (V2 GPU)
  let composer: EffectComposer | null = null;
  let gtaoPass: GTAOPassType | null = null;
  let gtaoLoading = false;
  let bloomPass: UnrealBloomPass | null = null;
  let cinematicPass: ShaderPass | null = null;

  if (!isSoftwareGl) {
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(currentDpr);
    composer.setSize(viewportWidth, viewportHeight);

    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.floor(viewportWidth * 0.5), Math.floor(viewportHeight * 0.5)),
      0.24,
      0.62,
      0.87,
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());

    cinematicPass = new ShaderPass(createCinematicFinishShader());
    cinematicPass.uniforms.uResolution.value.set(viewportWidth, viewportHeight);
    cinematicPass.enabled = false;
    composer.addPass(cinematicPass);
  }

  const ensureGtaoPassLoaded = () => {
    if (isSoftwareGl || !composer || gtaoPass || gtaoLoading) return;
    gtaoLoading = true;
    import('three/addons/postprocessing/GTAOPass.js')
      .then(({ GTAOPass }) => {
        if (disposed || !composer) return;
        const aoW = Math.max(1, Math.floor(viewportWidth * 0.75));
        const aoH = Math.max(1, Math.floor(viewportHeight * 0.75));
        const pass = new GTAOPass(scene, camera, aoW, aoH);
        pass.output = GTAOPass.OUTPUT.Default;
        pass.blendIntensity = 0.58;
        pass.updateGtaoMaterial({
          radius: 0.56,
          distanceExponent: 1.5,
          thickness: 1.15,
          scale: 1.2,
          samples: 8,
          distanceFallOff: 1.0,
        });
        pass.updatePdMaterial({
          lumaPhi: 10,
          depthPhi: 2,
          normalPhi: 3,
          radius: 8,
          samples: 8,
        });
        pass.enabled =
          currentQuality === 'high' &&
          currentViewMode !== 'clay' &&
          currentViewMode !== 'lightmap';
        // Insert right after RenderPass (index 1), before UnrealBloomPass & OutputPass
        composer.insertPass(pass, 1);
        gtaoPass = pass;
        gtaoLoading = false;
        requestRender();
      })
      .catch(() => {
        gtaoLoading = false;
      });
  };

  // =========================================================================
  // ON-DEMAND COALESCED RENDER LOOP + ADAPTIVE RESOLUTION SCALING (DRS)
  // =========================================================================
  let disposed = false;
  let rafId = 0;
  let timeoutId = 0;
  let renderBusy = false;
  let renderDirty = false;
  let lastTime = performance.now();
  let simTime = 0;
  let animationPlaying = true;

  // Lightweight rolling FPS tracker for automatic GPU pixel-ratio adaptation
  let drsFrameCount = 0;
  let drsAccumMs = 0;
  let drsLowStreak = 0;
  let drsHighStreak = 0;

  let transitioning = false;
  let targetFov = initialHero.fov;
  let currentViewMode: ViewMode = 'lit';
  let currentLayers: LayerVisibility = {
    ...DEFAULT_LAYER_VISIBILITY,
  };

  const clayFog = new THREE.FogExp2(0x1d2338, 0.0082);
  const lightmapFog = new THREE.FogExp2(0x060814, 0.01);

  function applyEffectiveDpr(nextDpr: number) {
    const clamped = Math.round(THREE.MathUtils.clamp(nextDpr, 1, getMaxTargetDpr(currentQuality)) * 4) / 4;
    if (Math.abs(clamped - currentDpr) < 0.05) return;
    currentDpr = clamped;
    renderer.setPixelRatio(currentDpr);
    renderer.setSize(viewportWidth, viewportHeight);
    if (composer) {
      composer.setPixelRatio(currentDpr);
      composer.setSize(viewportWidth, viewportHeight);
    }
    if (gtaoPass) {
      gtaoPass.setSize(
        Math.max(1, Math.floor(viewportWidth * 0.75)),
        Math.max(1, Math.floor(viewportHeight * 0.75)),
      );
    }
  }

  function afterDraw(cb: () => void) {
    if (disposed) return;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      timeoutId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        timeoutId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        timeoutId = window.setTimeout(cb, renderDirty ? 16 : 80);
      }
    };
    timeoutId = window.setTimeout(poll, 5);
  }

  function renderFrame() {
    const needsBloom = Boolean(bloomPass) && currentLighting.neonGlowIntensity > 0.01;
    const needsGtao = Boolean(gtaoPass && gtaoPass.enabled);
    const needsCinematic = Boolean(cinematicPass && cinematicPass.enabled);
    // Bypass EffectComposer cleanly when in clay mode or when no post-processing passes are active
    if (composer && currentViewMode !== 'clay' && (needsBloom || needsGtao || needsCinematic)) {
      if (bloomPass) {
        bloomPass.enabled = needsBloom;
      }
      if (cinematicPass && needsCinematic) {
        cinematicPass.uniforms.uTime.value = simTime;
      }
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  }

  function requestRender() {
    if (disposed) return;
    if (renderBusy) {
      renderDirty = true;
      return;
    }
    renderBusy = true;
    rafId = requestAnimationFrame(() => {
      if (disposed) return;
      renderDirty = false;
      const now = performance.now();
      const rawMs = now - lastTime;
      const dt = Math.min(rawMs / 1000, 0.05);
      lastTime = now;

      let needsNextFrame = false;
      const activeWorld = worlds[activeSceneId];

      if (activeWorld && animationPlaying && !document.hidden) {
        simTime += dt;
        mats.updateShaders(simTime);
        activeWorld.update(dt, simTime);
        animateLightBreathing(activeWorld, simTime, currentLighting);
        if (isCustomizableSceneId(activeSceneId)) {
          customHandles[activeSceneId]?.update(dt, simTime, currentLighting);
        }
        needsNextFrame = true;

        // Smooth adaptive resolution scaling on GPU during continuous playback
        if (!isSoftwareGl && rawMs > 2 && rawMs < 180) {
          drsAccumMs += rawMs;
          drsFrameCount++;
          if (drsFrameCount >= 30) {
            const avgMs = drsAccumMs / drsFrameCount;
            drsAccumMs = 0;
            drsFrameCount = 0;
            const maxDpr = getMaxTargetDpr(currentQuality);
            if (avgMs > 28 && currentDpr > 1.0) {
              drsLowStreak++;
              drsHighStreak = 0;
              if (drsLowStreak >= 2) {
                drsLowStreak = 0;
                applyEffectiveDpr(currentDpr - 0.25);
              }
            } else if (avgMs < 16.5 && currentDpr < maxDpr) {
              drsHighStreak++;
              drsLowStreak = 0;
              if (drsHighStreak >= 3) {
                drsHighStreak = 0;
                applyEffectiveDpr(currentDpr + 0.25);
              }
            } else {
              drsLowStreak = 0;
              drsHighStreak = 0;
            }
          }
        }
      }

      if (transitioning) {
        if (isSoftwareGl) {
          camera.position.copy(_targetPos);
          controls.target.copy(_targetLook);
          camera.fov = targetFov;
          camera.updateProjectionMatrix();
          transitioning = false;
        } else {
          const lambda = 6.5;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, lambda, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, lambda, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, lambda, dt);

          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, lambda, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, lambda, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, lambda, dt);

          camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, lambda, dt);
          camera.updateProjectionMatrix();

          const posDist = camera.position.distanceToSquared(_targetPos);
          const lookDist = controls.target.distanceToSquared(_targetLook);
          const fovDiff = Math.abs(camera.fov - targetFov);
          if (posDist < 0.0015 && lookDist < 0.0015 && fovDiff < 0.02) {
            camera.position.copy(_targetPos);
            controls.target.copy(_targetLook);
            camera.fov = targetFov;
            camera.updateProjectionMatrix();
            transitioning = false;
          } else {
            needsNextFrame = true;
          }
        }
      }

      const controlsChanged = controls.update();
      if (controlsChanged && !isSoftwareGl) {
        needsNextFrame = true;
      }

      renderFrame();

      const done = () => {
        renderBusy = false;
        if (renderDirty || needsNextFrame) {
          requestRender();
        }
      };

      if (isSoftwareGl) afterDraw(done);
      else done();
    });
  }

  const onControlStart = () => {
    transitioning = false;
    onCameraInteract?.();
  };
  const onControlChange = () => {
    requestRender();
  };
  controls.addEventListener('start', onControlStart);
  controls.addEventListener('change', onControlChange);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(rafId);
    clearTimeout(timeoutId);
    rafId = 0;
    timeoutId = 0;
    // Unblock the render loop: a context loss that interrupts an in-flight frame
    // would otherwise leave renderBusy stuck true and deadlock the next render.
    renderBusy = false;
    renderDirty = true;
    onContextLost?.();
  };
  // After a WebGL context loss, GPU-side render targets and PMREM textures are not
  // automatically rebuilt. Regenerate the environment, clear the cached neon-city RT so
  // it rebuilds on next use, force composer target reallocation, and recompile the scene.
  const rebuildAfterContextRestore = () => {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      // Rebuild the PMREM target before releasing the old one, so a failed
      // regeneration cannot leave a dead environment target bound to the scene.
      const rebuilt = pmrem.fromScene(new RoomEnvironment(), 0.04);
      pmrem.dispose();
      envRT.dispose();
      envRT = rebuilt;
      scene.environment = envRT.texture;
    } catch {
      // Keep the previous environment fallback if regeneration fails.
    }
    if (neonCityEnvRT) {
      neonCityEnvRT.dispose();
      neonCityEnvRT = null;
    }
    if (composer) {
      composer.setSize(viewportWidth, viewportHeight);
    }
    if (gtaoPass) {
      gtaoPass.setSize(
        Math.max(1, Math.floor(viewportWidth * 0.75)),
        Math.max(1, Math.floor(viewportHeight * 0.75)),
      );
    }
    if (bloomPass) {
      bloomPass.resolution.set(
        Math.max(1, Math.floor(viewportWidth * 0.5)),
        Math.max(1, Math.floor(viewportHeight * 0.5)),
      );
    }
    // Re-resolve the current atmosphere: the just-disposed neon-city RT may still be
    // referenced by scene.environment, so rebuild it lazily and restore env/fog/bloom.
    applyGlobalAtmosphere(currentViewMode);
    renderer.compile(scene, camera);
  };

  const handleContextRestored = () => {
    onContextRestored?.();
    renderBusy = false;
    rebuildAfterContextRestore();
    requestRender();
  };
  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

  const handleResize = () => {
    if (disposed) return;
    viewportWidth = Math.max(container.clientWidth, 1);
    viewportHeight = Math.max(container.clientHeight, 1);
    camera.aspect = viewportWidth / viewportHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(viewportWidth, viewportHeight);
    if (composer) {
      composer.setSize(viewportWidth, viewportHeight);
    }
    if (gtaoPass) {
      gtaoPass.setSize(
        Math.max(1, Math.floor(viewportWidth * 0.75)),
        Math.max(1, Math.floor(viewportHeight * 0.75)),
      );
    }
    if (bloomPass) {
      bloomPass.resolution.set(
        Math.max(1, Math.floor(viewportWidth * 0.5)),
        Math.max(1, Math.floor(viewportHeight * 0.5)),
      );
    }
    if (cinematicPass) {
      cinematicPass.uniforms.uResolution.value.set(viewportWidth, viewportHeight);
    }
    requestRender();
  };
  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(container);

  const handleVisibilityChange = () => {
    if (!document.hidden && animationPlaying && !disposed) {
      lastTime = performance.now();
      requestRender();
    }
  };
  document.addEventListener('visibilitychange', handleVisibilityChange);

  // =========================================================================
  // VIEW MODE, LAYER BREAKDOWN & LAZY ASYNC SCENE SWITCHING
  // =========================================================================
  function syncWorldLayers(world: WorldSceneBundle) {
    const isHigh = currentQuality === 'high';
    const isWire = currentViewMode === 'wireframe';

    world.groundGroup.visible = currentLayers.ground;
    world.focalGroup.visible = currentLayers.focal;
    world.surroundGroup.visible = currentLayers.surround;
    world.propsGroup.visible = currentLayers.props;
    world.scaleGridGroup.visible = currentLayers.scaleGrid;

    if (world.highDetailGroup) {
      world.highDetailGroup.visible = isHigh;
      for (const child of world.highDetailGroup.children) {
        if (child.name === 'focal') child.visible = currentLayers.focal;
        else if (child.name === 'surround') child.visible = currentLayers.surround;
        else if (child.name === 'ground') child.visible = currentLayers.ground;
        else if (child.name === 'props') child.visible = currentLayers.props;
      }
    }

    for (const child of world.wireframeGroup.children) {
      let layerVisible = true;
      if (child.name === 'focal') layerVisible = currentLayers.focal;
      else if (child.name === 'surround') layerVisible = currentLayers.surround;
      else if (child.name === 'ground') layerVisible = currentLayers.ground;
      else if (child.name === 'props') layerVisible = currentLayers.props;
      child.visible = layerVisible;
      if (layerVisible) {
        for (let j = 0; j < child.children.length; j++) {
          const line = child.children[j];
          line.visible = resolveQualityVisibility(
            line.userData.qualityTier as QualityTier | undefined,
            currentQuality,
          );
        }
      }
    }

    if (world.highWireframeGroup) {
      world.highWireframeGroup.visible = isHigh && isWire;
      for (const child of world.highWireframeGroup.children) {
        if (child.name === 'focal') child.visible = currentLayers.focal;
        else if (child.name === 'surround') child.visible = currentLayers.surround;
        else if (child.name === 'ground') child.visible = currentLayers.ground;
        else if (child.name === 'props') child.visible = currentLayers.props;
      }
    }

    for (let i = 0; i < world.dynamicWireframes.length; i++) {
      const dw = world.dynamicWireframes[i];
      dw.line.visible =
        isWire &&
        currentLayers[dw.layer] &&
        resolveQualityVisibility(dw.qualityTier, currentQuality);
    }

    if (isCustomizableSceneId(activeSceneId)) {
      const custom = customHandles[activeSceneId];
      if (custom) {
        custom.wireframeGroup.visible = isWire && currentLayers.props;
      }
    }
  }

  function applyWorldViewMode(world: WorldSceneBundle, mode: ViewMode) {
    ensureHighDetailForWorld(activeSceneId, world);

    const isClay = mode === 'clay';
    const isWire = mode === 'wireframe';
    const isLightmap = mode === 'lightmap';
    const isHigh = currentQuality === 'high';

    world.lightsGroup.visible = !isClay && !isLightmap;
    if (world.highLightsGroup) {
      world.highLightsGroup.visible = isHigh && !isClay && !isLightmap;
    }
    if (isCustomizableSceneId(activeSceneId)) {
      customHandles[activeSceneId]?.setLightsVisible(!isClay && !isLightmap);
    }
    world.wireframeGroup.visible = isWire;
    if (world.highWireframeGroup) {
      world.highWireframeGroup.visible = isHigh && isWire;
    }
    world.skyGroup.visible = !isClay;

    const overlayPoints = world.cachedOverlayPoints;
    if (overlayPoints) {
      for (let i = 0; i < overlayPoints.length; i++) {
        overlayPoints[i].visible = !isClay;
      }
    }

    const taggedMeshes = world.cachedTaggedMeshes;
    if (taggedMeshes) {
      for (let i = 0; i < taggedMeshes.length; i++) {
        const { mesh, meta } = taggedMeshes[i];
        if (!resolveQualityVisibility(meta.qualityTier, currentQuality)) {
          mesh.visible = false;
          continue;
        }
        if (isClay) {
          if (meta.isReflection || meta.isOverlay) {
            mesh.visible = false;
          } else {
            mesh.visible = true;
            mesh.material = meta.isEmissive ? mats.clayAccent : mats.clayOverride;
          }
        } else if (isLightmap) {
          mesh.visible = true;
          if (meta.isOverlay || meta.isEmissive || meta.isReflection) {
            mesh.material = meta.originalMaterial;
          } else {
            mesh.material = mats.lightmapDarkOverride;
          }
        } else {
          mesh.visible = true;
          mesh.material = meta.originalMaterial;
        }
      }
    }

    syncWorldLayers(world);
  }

  function applyGlobalAtmosphere(mode: ViewMode) {
    const activeWorld = worlds[activeSceneId];
    const isClay = mode === 'clay';
    const isWire = mode === 'wireframe';
    const isLightmap = mode === 'lightmap';
    const isHigh = currentQuality === 'high';

    clayLightGroup.visible = isClay;
    if (gtaoPass) {
      gtaoPass.enabled = isHigh && !isClay && !isLightmap;
    }
    if (cinematicPass) {
      cinematicPass.enabled = isHigh && !isClay && !isLightmap;
    }

    if (isClay) {
      scene.environment = envRT.texture;
      _bgColor.setHex(0x1b2135);
      scene.background = _bgColor;
      scene.fog = clayFog;
      scene.environmentIntensity = isHigh ? 0.5 : 0.42;
      renderer.toneMappingExposure = 1.05;
    } else if (isLightmap) {
      scene.environment = envRT.texture;
      _bgColor.setHex(0x050712);
      scene.background = _bgColor;
      scene.fog = lightmapFog;
      scene.environmentIntensity = 0.02;
      renderer.toneMappingExposure = 1.02;
      if (bloomPass) {
        bloomPass.strength = 0.42 * currentLighting.neonGlowIntensity;
        bloomPass.radius = isHigh ? 0.54 : 0.62;
        bloomPass.threshold = 0.86;
      }
    } else if (activeWorld) {
      const isHorror = isHorrorInteriorSceneId(activeSceneId);
      scene.environment = isHigh && !isHorror ? ensureNeonCityEnv() : envRT.texture;
      const mood = isHigh ? getSceneV2MoodConfig(activeSceneId) : null;
      _bgColor.setHex(activeWorld.nightBgHex);
      if (isHigh && !isHorror) {
        // Subtle nocturnal midnight depth grading in Version 2
        _bgColor.multiplyScalar(0.84);
      }
      scene.background = _bgColor;
      _nightFog.color.setHex(activeWorld.nightFogHex);
      if (isHigh && !isHorror) {
        _nightFog.color.multiplyScalar(0.88);
      }
      _nightFog.density = activeWorld.nightFogDensity * (mood ? mood.fogDensityScale : 1.0);
      scene.fog = _nightFog;

      const envQualityBoost = mood ? mood.envBoost : 1.0;
      const baseEnvIntensity = isHorror ? (isWire ? 0.14 : 0.1) : isWire ? 0.18 : 0.28;
      scene.environmentIntensity =
        baseEnvIntensity * envQualityBoost * currentLighting.ambientIntensity;
      renderer.toneMappingExposure = isWire
        ? 0.85
        : mood
          ? mood.exposure
          : isHorror
            ? 0.92
            : 0.93;
      if (bloomPass) {
        const baseBloom = isWire ? activeWorld.bloomStrength * 0.65 : activeWorld.bloomStrength;
        const v2BloomScale = mood ? mood.bloomMultiplier : 1.0;
        const rawStrength = baseBloom * v2BloomScale * currentLighting.neonGlowIntensity;
        bloomPass.strength = isHorror ? Math.min(rawStrength, 0.14) : rawStrength;
        bloomPass.radius = isHorror ? 0.45 : isHigh ? 0.72 : 0.62;
        bloomPass.threshold = mood ? mood.bloomThreshold : activeWorld.bloomThreshold;
      }
    }
  }

  function activateLoadedWorld(
    sceneId: SceneId,
    world: WorldSceneBundle,
    initialPose?: CameraPose,
    isFirstBoot = false,
  ) {
    // Hide every other resident world to guarantee only one scene renders
    for (const [id, w] of Object.entries(worlds) as Array<[SceneId, WorldSceneBundle | undefined]>) {
      if (w) {
        w.rootGroup.visible = id === sceneId;
      }
    }

    touchWorldLru(sceneId);
    const rig = getCameraRigLimits(sceneId);
    if (camera.near !== rig.near || camera.far !== rig.far) {
      camera.near = rig.near;
      camera.far = rig.far;
      camera.updateProjectionMatrix();
    }
    controls.minDistance = rig.minDistance;
    controls.maxDistance = rig.maxDistance;
    controls.maxPolarAngle = rig.maxPolarAngle;

    if (isCustomizableSceneId(sceneId) && !customHandles[sceneId]) {
      applyCustomizationToWorld(sceneId, world);
    }
    ensureHighDetailForWorld(sceneId, world);
    applyGlobalAtmosphere(currentViewMode);
    applyWorldLighting(world);
    applyWorldViewMode(world, currentViewMode);

    if (isFirstBoot && !isSoftwareGl) {
      mats.updateShaders(0);
      renderer.compile(scene, camera);
    }

    lastTime = performance.now();
    if (initialPose) {
      setCameraPose(initialPose, true);
    } else {
      setCameraPreset('hero', true);
    }
  }

  function loadAndActivateWorld(sceneId: SceneId, initialPose?: CameraPose, isFirstBoot = false) {
    const token = ++sceneLoadToken;
    activeSceneId = sceneId;
    if (initialPose) pendingPoseByScene.set(sceneId, initialPose);
    const pose = pendingPoseByScene.get(sceneId);

    // Fast synchronous path if world is already resident in LRU cache
    const cachedWorld = worlds[sceneId];
    if (cachedWorld) {
      pendingPoseByScene.delete(sceneId);
      loadingSceneIds.delete(sceneId);
      activateLoadedWorld(sceneId, cachedWorld, pose, isFirstBoot);
      return;
    }

    // Fast synchronous path if module is already imported
    const cachedBuilder = builderCache[sceneId];
    if (cachedBuilder) {
      const built = constructWorld(sceneId, cachedBuilder);
      pendingPoseByScene.delete(sceneId);
      loadingSceneIds.delete(sceneId);
      activateLoadedWorld(sceneId, built, pose, isFirstBoot);
      return;
    }

    // Async code-split chunk load (race-safe via sceneLoadToken)
    loadingSceneIds.add(sceneId);
    WORLD_LOADERS[sceneId]()
      .then((builder) => {
        if (disposed) return;
        builderCache[sceneId] = builder;
        loadingSceneIds.delete(sceneId);
        // Stale token: the load was superseded by a newer scene switch. Purge any
        // stashed pose so an old saved view cannot later be re-applied to this scene.
        if (token !== sceneLoadToken) {
          pendingPoseByScene.delete(sceneId);
          return;
        }
        const world = worlds[sceneId] ?? constructWorld(sceneId, builder);
        const pending = pendingPoseByScene.get(sceneId);
        pendingPoseByScene.delete(sceneId);
        activateLoadedWorld(sceneId, world, pending, isFirstBoot);
      })
      .catch((err) => {
        loadingSceneIds.delete(sceneId);
        // A stale token means the load was superseded by a newer scene switch: ignore it.
        if (disposed || token !== sceneLoadToken) {
          pendingPoseByScene.delete(sceneId);
          return;
        }
        // Otherwise this is a real chunk network/parse failure: surface it so the UI can retry.
        console.error(`[scene] failed to load ${sceneId}`, err);
        onSceneLoadError?.(sceneId);
      });
  }

  function setViewMode(mode: ViewMode) {
    currentViewMode = mode;
    applyGlobalAtmosphere(mode);
    const activeWorld = worlds[activeSceneId];
    if (activeWorld) {
      applyWorldViewMode(activeWorld, mode);
    }
    requestRender();
  }

  function setRenderQuality(quality: RenderQuality) {
    if (quality === currentQuality) return;
    currentQuality = quality;
    mats.setQualityMode(quality);

    // Adjust DPR ceiling for High mode & lazily load GTAOPass on GPU
    applyEffectiveDpr(getMaxTargetDpr(quality));
    if (quality === 'high') {
      ensureGtaoPassLoaded();
    }

    const activeWorld = worlds[activeSceneId];
    if (activeWorld) {
      ensureHighDetailForWorld(activeSceneId, activeWorld);
      applyGlobalAtmosphere(currentViewMode);
      applyWorldLighting(activeWorld);
      applyWorldViewMode(activeWorld, currentViewMode);
    }
    requestRender();
  }

  function setLayerVisibility(next: LayerVisibility) {
    currentLayers = { ...next };
    const activeWorld = worlds[activeSceneId];
    if (activeWorld) {
      syncWorldLayers(activeWorld);
    }
    requestRender();
  }

  function setLightingSettings(next: LightingSettings) {
    currentLighting = {
      ambientIntensity: THREE.MathUtils.clamp(next.ambientIntensity, 0, 2),
      keyLightIntensity: THREE.MathUtils.clamp(next.keyLightIntensity, 0, 2),
      neonGlowIntensity: THREE.MathUtils.clamp(next.neonGlowIntensity, 0, 2),
      flickerIntensity: THREE.MathUtils.clamp(next.flickerIntensity ?? 0, 0, 1),
    };
    mats.setNeonGlowScale(currentLighting.neonGlowIntensity);
    mats.setNeonFlicker(currentLighting.flickerIntensity);
    applyGlobalAtmosphere(currentViewMode);
    const activeWorld = worlds[activeSceneId];
    if (activeWorld) {
      applyWorldLighting(activeWorld);
      if (isCustomizableSceneId(activeSceneId)) {
        customHandles[activeSceneId]?.update(0, simTime, currentLighting);
      }
    }
    requestRender();
  }

  function setSceneCustomization(
    sceneId: CustomizableSceneId,
    customization: SceneCustomization,
  ) {
    currentCustomizations[sceneId] = { ...customization };
    const world = worlds[sceneId];
    if (world) {
      applyCustomizationToWorld(sceneId, world);
      if (sceneId === activeSceneId) {
        applyWorldLighting(world);
        applyWorldViewMode(world, currentViewMode);
        requestRender();
      }
    }
  }

  function setCameraPose(pose: CameraPose, instant = false) {
    if (!isValidPoseVec3(pose.position) || !isValidPoseVec3(pose.target)) return;
    if (typeof pose.fov !== 'number' || !Number.isFinite(pose.fov)) return;
    _targetPos.set(...pose.position);
    _targetLook.set(...pose.target);
    targetFov = THREE.MathUtils.clamp(pose.fov, 20, 100);

    if (instant || isSoftwareGl) {
      camera.position.copy(_targetPos);
      controls.target.copy(_targetLook);
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
      controls.update();
      transitioning = false;
    } else {
      transitioning = true;
      lastTime = performance.now();
    }
    requestRender();
  }

  function getCameraPose(): CameraPose {
    controls.update();
    camera.updateMatrixWorld();
    _captureEuler.setFromQuaternion(camera.quaternion, 'YXZ');
    const round4 = (n: number) => Math.round(n * 10000) / 10000;
    return {
      position: [round4(camera.position.x), round4(camera.position.y), round4(camera.position.z)],
      target: [round4(controls.target.x), round4(controls.target.y), round4(controls.target.z)],
      rotation: [round4(_captureEuler.x), round4(_captureEuler.y), round4(_captureEuler.z)],
      fov: round4(camera.fov),
    };
  }

  function setCameraPreset(presetId: CameraPresetId, instant = false) {
    const preset = SCENE_CONFIGS[activeSceneId].presets[presetId];
    if (!preset) return;
    setCameraPose(
      {
        position: preset.position,
        target: preset.target,
        rotation: [0, 0, 0],
        fov: preset.fov,
      },
      instant,
    );
  }

  function setActiveScene(sceneId: SceneId, initialPose?: CameraPose) {
    if (sceneId === activeSceneId) {
      if (worlds[sceneId]) {
        // Resident: apply the requested pose immediately.
        if (initialPose) setCameraPose(initialPose, false);
        return;
      }
      if (loadingSceneIds.has(sceneId)) {
        // Still loading: stash the pose for the in-flight chunk instead of
        // restarting the load.
        if (initialPose) pendingPoseByScene.set(sceneId, initialPose);
        return;
      }
      // Active but not resident: the earlier chunk load failed (or was evicted
      // unexpectedly). Fall through to reload so the retry button actually
      // re-fetches the scene instead of being swallowed by the same-scene guard.
    }
    loadAndActivateWorld(sceneId, initialPose, false);
  }

  function setAnimationPlaying(playing: boolean) {
    animationPlaying = playing;
    if (playing) {
      lastTime = performance.now();
      requestRender();
    }
  }

  function resetCamera() {
    setCameraPreset('hero', false);
  }

  function captureScreenshot(): string | null {
    if (disposed) return null;
    renderFrame();
    try {
      return renderer.domElement.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  function dispose() {
    disposed = true;
    cancelAnimationFrame(rafId);
    clearTimeout(timeoutId);
    rafId = 0;
    timeoutId = 0;
    renderBusy = false;
    renderDirty = false;
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    resizeObserver.disconnect();
    controls.removeEventListener('start', onControlStart);
    controls.removeEventListener('change', onControlChange);
    controls.dispose();
    renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

    // Drop all in-flight scene bookkeeping so a late async chunk callback cannot
    // observe half-loaded state after teardown.
    loadingSceneIds.clear();
    pendingPoseByScene.clear();
    worldLruOrder.length = 0;

    for (const [id, handle] of Object.entries(customHandles) as Array<
      [CustomizableSceneId, CustomSceneHandle | undefined]
    >) {
      if (handle) {
        disposeCustomHandle(id, worlds[id]);
      }
    }

    for (const w of Object.values(worlds)) {
      if (w) {
        scene.remove(w.rootGroup);
        disposeWorldResources(w, sharedWorldMaterials());
      }
    }
    mats.disposeHorrorSuite();
    for (const m of mats.allMaterials) {
      m.dispose();
    }
    for (const t of mats.textures) {
      t.dispose();
    }
    disposeSharedOptimizerResources();
    envRT.dispose();
    neonCityEnvRT?.dispose();
    gtaoPass?.dispose();
    cinematicPass?.dispose();
    bloomPass?.dispose();
    composer?.dispose();
    renderer.dispose();
    container.innerHTML = '';
  }

  // Kick off initial scene dynamically with zero blocking of main bundle parse
  mats.setNeonGlowScale(currentLighting.neonGlowIntensity);
  mats.setNeonFlicker(currentLighting.flickerIntensity);
  loadAndActivateWorld(initialSceneId, undefined, true);

  return {
    setActiveScene,
    setViewMode,
    setRenderQuality,
    setLayerVisibility,
    setLightingSettings,
    setSceneCustomization,
    setCameraPreset,
    setCameraPose,
    getCameraPose,
    setAnimationPlaying,
    resetCamera,
    captureScreenshot,
    dispose,
  };
}
