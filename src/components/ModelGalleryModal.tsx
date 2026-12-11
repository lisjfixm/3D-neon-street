import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Box,
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  Grid3X3,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  HERO_MODEL_CATALOG,
  HeroModelEntry,
  MODEL_CATEGORIES,
  MODEL_VERSIONS,
  ModelCategoryId,
  ModelVersionId,
  filterHeroModels,
} from '../scene/modelCatalog';
import { createMaterialLibrary } from '../scene/materials';
import { SCENE_CONFIGS, SceneId } from '../scene/types';
import { formatMeshDimensions, formatTriangleCount } from '../scene/atmospherePresets';

interface ModelGalleryModalProps {
  open: boolean;
  onClose: () => void;
  onTeleportToScene: (sceneId: SceneId) => void;
  onModelInspected?: (modelId: string) => void;
}

interface ModelMetrics {
  meshes: number;
  triangles: number;
  vertices: number;
  dimensions: [number, number, number];
}

const SPIN_SPEEDS = [0.5, 1, 2] as const;

function measureObject(root: THREE.Object3D): ModelMetrics {
  root.updateMatrixWorld(true);
  let meshes = 0;
  let triangles = 0;
  let vertices = 0;

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry) {
      meshes += 1;
      const geo = obj.geometry;
      const pos = geo.getAttribute('position');
      if (pos) vertices += pos.count;
      if (geo.index) {
        triangles += Math.round(geo.index.count / 3);
      } else if (pos) {
        triangles += Math.round(pos.count / 3);
      }
    }
  });

  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  if (!box.isEmpty()) {
    box.getSize(size);
  }
  return {
    meshes,
    triangles,
    vertices,
    dimensions: [size.x, size.y, size.z],
  };
}

function disposeObjectTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
      if (obj.geometry) geometries.add(obj.geometry);
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m) materials.add(m);
      }
    }
  });
  for (const g of geometries) g.dispose();
  for (const m of materials) m.dispose();
}

export const ModelGalleryModal: React.FC<ModelGalleryModalProps> = ({
  open,
  onClose,
  onTeleportToScene,
  onModelInspected,
}) => {
  const [category, setCategory] = useState<ModelCategoryId>('all');
  const [versionFilter, setVersionFilter] = useState<ModelVersionId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(HERO_MODEL_CATALOG[0].id);
  const [autoSpin, setAutoSpin] = useState(true);
  const [spinSpeed, setSpinSpeed] = useState<(typeof SPIN_SPEEDS)[number]>(1);
  const [wireframe, setWireframe] = useState(false);
  const [studioLight, setStudioLight] = useState(false);
  const [metrics, setMetrics] = useState<ModelMetrics | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [snapshotNotice, setSnapshotNotice] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const autoSpinRef = useRef(autoSpin);
  const spinSpeedRef = useRef(spinSpeed);
  const wireframeRef = useRef(wireframe);
  const studioLightRef = useRef(studioLight);
  const resetViewRef = useRef<(() => void) | null>(null);

  autoSpinRef.current = autoSpin;
  spinSpeedRef.current = spinSpeed;
  wireframeRef.current = wireframe;
  studioLightRef.current = studioLight;

  const filteredModels = useMemo(
    () => filterHeroModels(category, searchQuery, versionFilter),
    [category, searchQuery, versionFilter],
  );

  // Bug 1.6 fix: keep selectedId synchronized when filter changes
  useEffect(() => {
    if (filteredModels.length > 0 && !filteredModels.some((m) => m.id === selectedId)) {
      setSelectedId(filteredModels[0].id);
    }
  }, [filteredModels, selectedId]);

  const activeModel: HeroModelEntry = useMemo(() => {
    return (
      filteredModels.find((m) => m.id === selectedId) ??
      filteredModels[0] ??
      HERO_MODEL_CATALOG[0]
    );
  }, [filteredModels, selectedId]);

  const stepModel = (delta: -1 | 1) => {
    if (filteredModels.length <= 1) return;
    const idx = filteredModels.findIndex((m) => m.id === activeModel.id);
    const nextIdx = (idx + delta + filteredModels.length) % filteredModels.length;
    setSelectedId(filteredModels[nextIdx].id);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target instanceof HTMLInputElement) {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepModel(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepModel(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleCaptureTurntablePng = () => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    try {
      const url = renderer.domElement.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `model-${activeModel.id}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setSnapshotNotice('已匯出模型展示台 PNG');
      window.setTimeout(() => setSnapshotNotice(null), 2000);
    } catch {
      setSnapshotNotice('匯出失敗');
      window.setTimeout(() => setSnapshotNotice(null), 2000);
    }
  };

  // Dedicated lightweight WebGL turntable renderer, strictly disposed on close or model switch
  useEffect(() => {
    if (!open) return;
    const mount = stageRef.current;
    if (!mount) return;

    setWebglUnavailable(false);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    rendererRef.current = renderer;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(mount.clientWidth || 520, mount.clientHeight || 380);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      40,
      (mount.clientWidth || 520) / Math.max(1, mount.clientHeight || 380),
      0.05,
      120,
    );

    const pedestalGroup = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(1.45, 1.52, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.005;
    pedestalGroup.add(ring);

    const grid = new THREE.GridHelper(6, 12, 0x334155, 0x1e293b);
    pedestalGroup.add(grid);
    scene.add(pedestalGroup);

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.85);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
    keyLight.position.set(5, 8, 6);
    const rimCyan = new THREE.DirectionalLight(0x22d3ee, 1.15);
    rimCyan.position.set(-6, 4, -4);
    const rimMagenta = new THREE.DirectionalLight(0xf43f5e, 0.9);
    rimMagenta.position.set(5, 3, -6);
    scene.add(hemi, keyLight, rimCyan, rimMagenta);

    const mats = createMaterialLibrary(renderer);
    const modelPivot = new THREE.Group();
    const built = activeModel.build(mats);

    built.updateMatrixWorld(true);
    const rawBox = new THREE.Box3().setFromObject(built);
    const rawCenter = new THREE.Vector3();
    const rawSize = new THREE.Vector3();
    if (!rawBox.isEmpty()) {
      rawBox.getCenter(rawCenter);
      rawBox.getSize(rawSize);
      built.position.x -= rawCenter.x;
      built.position.z -= rawCenter.z;
      built.position.y -= rawBox.min.y;
    }

    setMetrics(measureObject(built));

    const maxExtent = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.5);
    const normScale = maxExtent > 3.2 ? 3.2 / maxExtent : maxExtent < 1.1 ? 1.5 / maxExtent : 1;
    built.scale.multiplyScalar(normScale);

    const scaledH = rawSize.y * normScale;
    const focusY = Math.max(0.45, scaledH * 0.48);

    modelPivot.add(built);
    scene.add(modelPivot);

    let yaw = 0.65;
    let pitch = 0.28;
    let distance = Math.max(3.1, Math.min(7.2, maxExtent * normScale * 1.95));
    const defaultDistance = distance;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    resetViewRef.current = () => {
      yaw = 0.65;
      pitch = 0.28;
      distance = defaultDistance;
    };

    const dom = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      dom.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      yaw -= dx * 0.0085;
      pitch = Math.max(-0.25, Math.min(1.18, pitch + dy * 0.0075));
    };
    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      try {
        dom.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      distance = Math.max(1.8, Math.min(11, distance + e.deltaY * 0.004));
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const resizeObserver = new ResizeObserver(() => {
      const w = mount.clientWidth || 520;
      const h = Math.max(1, mount.clientHeight || 380);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(mount);

    let rafId = 0;
    let lastTs = performance.now();
    let appliedWireframe: boolean | null = null;

    const applyWireframeFlag = (flag: boolean) => {
      built.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const list = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of list) {
            if (mat && 'wireframe' in mat) {
              (mat as THREE.MeshStandardMaterial).wireframe = flag;
            }
          }
        }
      });
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (autoSpinRef.current && !dragging) {
        yaw += dt * 0.55 * spinSpeedRef.current;
      }

      if (appliedWireframe !== wireframeRef.current) {
        appliedWireframe = wireframeRef.current;
        applyWireframeFlag(appliedWireframe);
      }

      if (studioLightRef.current) {
        hemi.intensity = 1.25;
        keyLight.intensity = 1.9;
        rimCyan.intensity = 0.25;
        rimMagenta.intensity = 0.15;
      } else {
        hemi.intensity = 0.78;
        keyLight.intensity = 1.25;
        rimCyan.intensity = 1.35;
        rimMagenta.intensity = 1.05;
      }

      const cosP = Math.cos(pitch);
      camera.position.set(
        Math.sin(yaw) * cosP * distance,
        focusY + Math.sin(pitch) * distance,
        Math.cos(yaw) * cosP * distance,
      );
      camera.lookAt(0, focusY, 0);

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      resetViewRef.current = null;
      rendererRef.current = null;
      disposeObjectTree(modelPivot);
      ringGeo.dispose();
      ringMat.dispose();
      grid.geometry.dispose();
      if (Array.isArray(grid.material)) {
        grid.material.forEach((m) => m.dispose());
      } else {
        grid.material.dispose();
      }
      mats.disposeHorrorSuite();
      for (const m of mats.allMaterials) m.dispose();
      for (const t of mats.textures) t.dispose();
      renderer.dispose();
      mount.innerHTML = '';
    };
  }, [open, activeModel]);

  useEffect(() => {
    if (open && activeModel) {
      onModelInspected?.(activeModel.id);
    }
  }, [open, activeModel, onModelInspected]);

  if (!open) return null;

  const featuredCfg = SCENE_CONFIGS[activeModel.featuredScene];
  const currentIdx = Math.max(0, filteredModels.findIndex((m) => m.id === activeModel.id));

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#040714]/78 p-3 backdrop-blur-md sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="3D 精雕模型鑑賞室"
    >
      <div
        className="flex h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#090d20]/96 shadow-[0_28px_90px_rgba(0,0,0,0.8)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-400/15 text-cyan-300 ring-1 ring-cyan-400/35">
              <Box className="h-4 w-4" />
            </span>
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                3D 精雕模型鑑賞室
                <span className="rounded-md border border-cyan-400/35 bg-cyan-400/15 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200">
                  {HERO_MODEL_CATALOG.length} 款程序化主角模型
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                拖曳旋轉 360° · 支援左右鍵快速翻閱與轉盤 PNG 匯出
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/15 hover:text-white"
            aria-label="關閉模型鑑賞室"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category Filter Strip + Live Search */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.02] px-4 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {MODEL_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  category === cat.id
                    ? 'bg-cyan-400/20 text-cyan-100 ring-1 ring-cyan-400/40'
                    : 'text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1">
            <Search className="h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="篩選名稱、版本(v2.5)..."
              className="w-40 bg-transparent text-xs text-white placeholder-slate-400 outline-none"
            />
          </div>
        </div>

        {/* Version Filter Strip (v2.5) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#070b1a]/80 px-4 py-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {MODEL_VERSIONS.map((ver) => (
              <button
                key={ver.id}
                type="button"
                onClick={() => setVersionFilter(ver.id)}
                className={`rounded-md px-2 py-0.5 font-mono text-[11px] transition ${
                  versionFilter === ver.id
                    ? 'bg-fuchsia-400/20 text-fuchsia-100 ring-1 ring-fuchsia-400/40'
                    : 'text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                {ver.label}
              </button>
            ))}
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            顯示 {filteredModels.length} / {HERO_MODEL_CATALOG.length}
          </span>
        </div>

        {/* Split Body: Left Model List + Right Live 3D Turntable */}
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-12">
          {/* Model List */}
          <div className="min-h-0 overflow-y-auto border-b border-white/10 p-2.5 md:col-span-4 md:border-r md:border-b-0">
            {filteredModels.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                找不到符合「{searchQuery}」的模型。
              </div>
            ) : (
              <div className="space-y-1">
                {filteredModels.map((entry) => {
                  const isSelected = entry.id === activeModel.id;
                  const badgeStyle =
                    entry.version === 'v2.4'
                      ? 'bg-cyan-500/25 text-cyan-100 ring-1 ring-cyan-400/40'
                      : entry.version === 'v2.2'
                        ? 'bg-fuchsia-500/25 text-fuchsia-200 ring-1 ring-fuchsia-400/35'
                        : 'bg-white/10 text-slate-300';
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => setSelectedId(entry.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                        isSelected
                          ? 'border-cyan-400/45 bg-cyan-400/15 text-white'
                          : 'border-white/5 bg-white/[0.02] text-slate-300 hover:border-white/15 hover:bg-white/[0.07]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold">{entry.name}</div>
                        <div className="truncate text-[10px] text-slate-400">
                          {SCENE_CONFIGS[entry.featuredScene]?.shortLabel}
                        </div>
                      </div>
                      <span className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold ${badgeStyle}`}>
                        {entry.version}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Live 3D Turntable Stage */}
          <div className="relative flex min-h-[280px] flex-col md:col-span-8">
            <div className="relative flex-1 overflow-hidden bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.12)_0%,rgba(9,13,32,0.98)_72%)]">
              <div
                ref={stageRef}
                className="h-full w-full cursor-grab active:cursor-grabbing"
                aria-label="3D 模型即時旋轉檢視畫布"
              />

              {webglUnavailable && (
                <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-xs text-slate-400">
                  目前瀏覽器無法建立額外 WebGL 預覽視窗。
                </div>
              )}

              {snapshotNotice && (
                <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full border border-cyan-400/40 bg-[#090d20]/90 px-3 py-1 text-[11px] text-cyan-100">
                  {snapshotNotice}
                </div>
              )}

              {/* Top-Left Prev / Next Model Stepper */}
              <div className="absolute top-3 left-3 flex items-center gap-1 rounded-xl border border-white/12 bg-[#090d20]/85 p-1 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => stepModel(-1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white"
                  title="上一款模型 (←)"
                  aria-label="上一款模型"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="px-1.5 font-mono text-[10px] text-slate-300">
                  {currentIdx + 1}/{Math.max(1, filteredModels.length)}
                </span>
                <button
                  type="button"
                  onClick={() => stepModel(1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white"
                  title="下一款模型 (→)"
                  aria-label="下一款模型"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Floating Stage Controls */}
              <div className="absolute top-3 right-3 flex items-center gap-1 rounded-xl border border-white/12 bg-[#090d20]/85 p-1 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => setAutoSpin((prev) => !prev)}
                  className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                    autoSpin
                      ? 'bg-cyan-400/20 text-cyan-200'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                  title="自動旋轉展示台"
                >
                  {autoSpin ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  旋轉
                </button>
                {autoSpin && (
                  <button
                    type="button"
                    onClick={() =>
                      setSpinSpeed((prev) => {
                        const i = SPIN_SPEEDS.indexOf(prev);
                        return SPIN_SPEEDS[(i + 1) % SPIN_SPEEDS.length];
                      })
                    }
                    className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200 hover:bg-white/20"
                    title="切換轉盤速度"
                  >
                    {spinSpeed}×
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setWireframe((prev) => !prev)}
                  className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                    wireframe
                      ? 'bg-fuchsia-500/25 text-fuchsia-200'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                  title="切換線框拓撲檢視"
                >
                  <Grid3X3 className="h-3 w-3" />
                  線框
                </button>
                <button
                  type="button"
                  onClick={() => setStudioLight((prev) => !prev)}
                  className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                    studioLight
                      ? 'bg-amber-400/20 text-amber-200'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                  title="切換棚拍白光 / 賽博霓虹光"
                >
                  {studioLight ? <Sun className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />}
                  {studioLight ? '棚拍光' : '霓虹光'}
                </button>
                <button
                  type="button"
                  onClick={handleCaptureTurntablePng}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-cyan-200"
                  title="擷取模型展示台 PNG"
                  aria-label="擷取模型展示台 PNG"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => resetViewRef.current?.()}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white"
                  title="重設展示台鏡頭"
                  aria-label="重設展示台鏡頭"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              </div>
            </div>

            {/* Model Details & Teleport Bar */}
            <div className="border-t border-white/10 bg-[#070b1a] px-4 py-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-white">{activeModel.name}</h3>
                    <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200">
                      {activeModel.version}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    {activeModel.summary}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onTeleportToScene(activeModel.featuredScene);
                    onClose();
                  }}
                  className="flex shrink-0 items-center gap-1.5 rounded-xl bg-cyan-400/20 px-3 py-2 text-xs font-semibold text-cyan-100 ring-1 ring-cyan-400/45 transition hover:bg-cyan-400/30"
                >
                  <Compass className="h-3.5 w-3.5" />
                  前往「{featuredCfg?.shortLabel}」實景
                </button>
              </div>

              {metrics && (
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-lg border border-white/8 bg-white/[0.03] px-2.5 py-1.5">
                    <div className="text-[9px] text-slate-400">三角面數</div>
                    <div className="font-mono text-xs font-semibold text-white">
                      {formatTriangleCount(metrics.triangles)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/8 bg-white/[0.03] px-2.5 py-1.5">
                    <div className="text-[9px] text-slate-400">頂點總數</div>
                    <div className="font-mono text-xs font-semibold text-white">
                      {formatTriangleCount(metrics.vertices)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/8 bg-white/[0.03] px-2.5 py-1.5">
                    <div className="flex items-center gap-1 text-[9px] text-slate-400">
                      <Layers className="h-2.5 w-2.5" />
                      子零件數
                    </div>
                    <div className="font-mono text-xs font-semibold text-white">
                      {metrics.meshes} 個網格
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/8 bg-white/[0.03] px-2.5 py-1.5">
                    <div className="text-[9px] text-slate-400">實體尺寸（寬×高×深）</div>
                    <div className="truncate font-mono text-[11px] font-medium text-cyan-200">
                      {formatMeshDimensions(
                        metrics.dimensions[0],
                        metrics.dimensions[1],
                        metrics.dimensions[2],
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
