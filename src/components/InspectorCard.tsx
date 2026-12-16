import React from 'react';
import { Box, Copy, Crosshair, Grid3X3, Layers, Sparkles, X } from 'lucide-react';
import { InspectedObjectInfo, SceneLayerName, ViewMode } from '../scene/types';
import { formatMeshDimensions, formatTriangleCount } from '../scene/atmospherePresets';

interface InspectorCardProps {
  info: InspectedObjectInfo;
  viewMode: ViewMode;
  onFocus: () => void;
  onToggleWireframe: () => void;
  onCopySpecs: () => void;
  onClose: () => void;
}

const LAYER_LABELS: Record<SceneLayerName | 'detail', string> = {
  focal: '核心地標層',
  surround: '周邊街廓層',
  ground: '地面與道路層',
  props: '街道道具層',
  detail: 'V2 高模細節層',
};

export const InspectorCard: React.FC<InspectorCardProps> = ({
  info,
  viewMode,
  onFocus,
  onToggleWireframe,
  onCopySpecs,
  onClose,
}) => {
  const isWireframe = viewMode === 'wireframe';

  return (
    <div className="pointer-events-auto w-72 rounded-2xl border border-cyan-400/35 bg-[#090d20]/90 p-3.5 text-slate-100 shadow-[0_14px_40px_rgba(0,0,0,0.6)] backdrop-blur-xl">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cyan-400/15 text-cyan-300 ring-1 ring-cyan-400/30">
            <Box className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-white">{info.name}</div>
            <div className="flex items-center gap-1 text-[10px] text-cyan-300">
              <Layers className="h-2.5 w-2.5" />
              {LAYER_LABELS[info.layer]}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 transition hover:bg-white/10 hover:text-white"
          aria-label="關閉物件檢視卡"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px]">
        <div className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5">
          <div className="text-[9px] text-slate-400">三角面數</div>
          <div className="font-mono text-xs font-semibold text-white">
            {formatTriangleCount(info.triangles)}
          </div>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5">
          <div className="text-[9px] text-slate-400">頂點數</div>
          <div className="font-mono text-xs font-semibold text-white">
            {formatTriangleCount(info.vertices)}
          </div>
        </div>
        <div className="col-span-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5">
          <div className="text-[9px] text-slate-400">包圍盒尺寸（寬 × 高 × 深）</div>
          <div className="font-mono text-[11px] font-medium text-cyan-200">
            {formatMeshDimensions(info.dimensions[0], info.dimensions[1], info.dimensions[2])}
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px]">
        <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-slate-300">
          {info.materialType}
        </span>
        {info.roughness !== null && (
          <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-slate-300">
            R {info.roughness}
          </span>
        )}
        {info.metalness !== null && (
          <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-slate-300">
            M {info.metalness}
          </span>
        )}
        {info.isEmissive && (
          <span className="inline-flex items-center gap-1 rounded-md border border-fuchsia-400/35 bg-fuchsia-400/15 px-2 py-0.5 text-fuchsia-200">
            <Sparkles className="h-2.5 w-2.5" />
            自發光
          </span>
        )}
      </div>

      <div className="mt-3 flex items-center gap-1.5">
        <button
          type="button"
          onClick={onFocus}
          className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-cyan-400/20 px-2 py-1.5 text-[11px] font-medium text-cyan-100 ring-1 ring-cyan-400/40 transition hover:bg-cyan-400/30"
        >
          <Crosshair className="h-3.5 w-3.5" />
          聚焦
        </button>
        <button
          type="button"
          onClick={onToggleWireframe}
          className={`flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
            isWireframe
              ? 'bg-fuchsia-500/25 text-fuchsia-100 ring-1 ring-fuchsia-400/45'
              : 'border border-white/12 bg-white/5 text-slate-200 hover:bg-white/15'
          }`}
          title="一鍵切換線框 / 實景對照"
        >
          <Grid3X3 className="h-3.5 w-3.5" />
          線框
        </button>
        <button
          type="button"
          onClick={onCopySpecs}
          className="flex items-center justify-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2 py-1.5 text-[11px] font-medium text-slate-200 transition hover:bg-white/15 hover:text-cyan-200"
          title="複製 3D 模型幾何與 PBR 規格"
        >
          <Copy className="h-3.5 w-3.5" />
          規格
        </button>
      </div>
    </div>
  );
};
