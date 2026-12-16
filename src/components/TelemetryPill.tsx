import React from 'react';
import { Activity } from 'lucide-react';
import { RenderQuality, TelemetrySnapshot } from '../scene/types';
import { CameraNavMode } from '../scene/cameraModes';
import { formatTriangleCount } from '../scene/atmospherePresets';

interface TelemetryPillProps {
  telemetry: TelemetrySnapshot;
  renderQuality: RenderQuality;
  cameraNavMode: CameraNavMode;
}

export const TelemetryPill: React.FC<TelemetryPillProps> = ({
  telemetry,
  renderQuality,
  cameraNavMode,
}) => {
  const fpsTone =
    telemetry.fps >= 48
      ? 'text-emerald-300'
      : telemetry.fps >= 28
        ? 'text-amber-300'
        : 'text-rose-300';

  const navLabel =
    cameraNavMode === 'walk' ? '漫遊' : cameraNavMode === 'fly' ? '飛行' : '軌道';

  const hdg =
    typeof telemetry.yawDeg === 'number'
      ? `${String(Math.round(((telemetry.yawDeg % 360) + 360) % 360)).padStart(3, '0')}°`
      : null;

  return (
    <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-white/12 bg-[#090d20]/82 px-3 py-1.5 font-mono text-[10px] text-slate-300 shadow-lg backdrop-blur-xl">
      <span className={`inline-flex items-center gap-1 font-semibold ${fpsTone}`}>
        <Activity className="h-3 w-3" />
        {telemetry.fps} FPS
      </span>
      <span className="h-3 w-px bg-white/15" />
      <span>DC {telemetry.drawCalls}</span>
      <span>TRI {formatTriangleCount(telemetry.triangles)}</span>
      <span className="hidden sm:inline">
        CAM {telemetry.cameraPos[0]}, {telemetry.cameraPos[1]}, {telemetry.cameraPos[2]}
      </span>
      {hdg && <span className="hidden text-emerald-200 md:inline">HDG {hdg}</span>}
      <span className="text-cyan-300">FOV {telemetry.fov}°</span>
      <span className="h-3 w-px bg-white/15" />
      <span className="text-fuchsia-200">{renderQuality === 'high' ? 'V2' : 'V1'}</span>
      <span className="text-slate-200">{navLabel}</span>
    </div>
  );
};
