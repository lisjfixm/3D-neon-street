import React from 'react';
import { CompositionGuideId } from '../scene/photoStudio';

interface CompositionOverlayProps {
  guide: CompositionGuideId;
}

export const CompositionOverlay: React.FC<CompositionOverlayProps> = ({ guide }) => {
  if (guide === 'none') return null;

  if (guide === 'cinema239') {
    return (
      <div
        className="pointer-events-none fixed inset-0 z-[5] flex flex-col justify-between"
        aria-hidden="true"
      >
        <div className="h-[11vh] w-full border-b border-white/12 bg-[#03050d]/92" />
        <div className="relative flex-1">
          <svg className="h-full w-full" preserveAspectRatio="none" viewBox="0 0 100 100">
            <path
              d="M3 8 V3 H8 M92 3 H97 V8 M3 92 V97 H8 M92 97 H97 V92"
              fill="none"
              stroke="rgba(148, 226, 255, 0.35)"
              strokeWidth="0.22"
            />
            <line
              x1="49"
              y1="50"
              x2="51"
              y2="50"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="0.16"
            />
            <line
              x1="50"
              y1="48.5"
              x2="50"
              y2="51.5"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="0.16"
            />
          </svg>
        </div>
        <div className="h-[11vh] w-full border-t border-white/12 bg-[#03050d]/92" />
      </div>
    );
  }

  if (guide === 'square11') {
    return (
      <div
        className="pointer-events-none fixed inset-0 z-[5] flex items-center justify-center"
        aria-hidden="true"
      >
        <div className="h-full flex-1 border-r border-white/15 bg-[#03050d]/82" />
        <div className="aspect-square h-full max-w-full shrink-0 border-x border-cyan-300/25" />
        <div className="h-full flex-1 border-l border-white/15 bg-[#03050d]/82" />
      </div>
    );
  }

  if (guide === 'diagonal') {
    return (
      <div className="pointer-events-none fixed inset-0 z-[5]" aria-hidden="true">
        <svg className="h-full w-full" preserveAspectRatio="none" viewBox="0 0 100 100">
          <line x1="0" y1="0" x2="100" y2="100" stroke="rgba(56, 189, 248, 0.36)" strokeWidth="0.16" />
          <line x1="100" y1="0" x2="0" y2="100" stroke="rgba(56, 189, 248, 0.36)" strokeWidth="0.16" />
          <line x1="0" y1="100" x2="61.8" y2="0" stroke="rgba(244, 114, 182, 0.24)" strokeWidth="0.12" strokeDasharray="1.2 1.2" />
          <line x1="38.2" y1="100" x2="100" y2="0" stroke="rgba(244, 114, 182, 0.24)" strokeWidth="0.12" strokeDasharray="1.2 1.2" />
          <circle cx="50" cy="50" r="0.9" fill="none" stroke="rgba(186, 230, 253, 0.6)" strokeWidth="0.16" />
        </svg>
      </div>
    );
  }

  if (guide === 'crosshair') {
    return (
      <div className="pointer-events-none fixed inset-0 z-[5]" aria-hidden="true">
        <svg className="h-full w-full" preserveAspectRatio="none" viewBox="0 0 100 100">
          {/* Horizon leveling line with center break */}
          <line x1="12" y1="50" x2="46" y2="50" stroke="rgba(56, 189, 248, 0.42)" strokeWidth="0.16" />
          <line x1="54" y1="50" x2="88" y2="50" stroke="rgba(56, 189, 248, 0.42)" strokeWidth="0.16" />
          {/* Vertical plumb line with center break */}
          <line x1="50" y1="12" x2="50" y2="44" stroke="rgba(56, 189, 248, 0.35)" strokeWidth="0.14" />
          <line x1="50" y1="56" x2="50" y2="88" stroke="rgba(56, 189, 248, 0.35)" strokeWidth="0.14" />
          {/* Center precision bracket */}
          <circle cx="50" cy="50" r="1.4" fill="none" stroke="rgba(186, 230, 253, 0.65)" strokeWidth="0.18" />
          <circle cx="50" cy="50" r="0.24" fill="rgba(56, 189, 248, 0.9)" />
          {/* Safe-frame architectural corner ticks */}
          <path
            d="M8 14 V8 H14 M86 8 H92 V14 M8 86 V92 H14 M86 92 H92 V86"
            fill="none"
            stroke="rgba(186, 230, 253, 0.38)"
            strokeWidth="0.18"
          />
        </svg>
      </div>
    );
  }

  const lines = guide === 'thirds' ? [33.333, 66.667] : [38.196, 61.804];

  return (
    <div className="pointer-events-none fixed inset-0 z-[5]" aria-hidden="true">
      <svg className="h-full w-full" preserveAspectRatio="none" viewBox="0 0 100 100">
        {lines.map((pos) => (
          <React.Fragment key={pos}>
            <line
              x1={pos}
              y1="0"
              x2={pos}
              y2="100"
              stroke="rgba(186, 230, 253, 0.32)"
              strokeWidth="0.16"
            />
            <line
              x1="0"
              y1={pos}
              x2="100"
              y2={pos}
              stroke="rgba(186, 230, 253, 0.32)"
              strokeWidth="0.16"
            />
          </React.Fragment>
        ))}
        {/* Intersection focus rings */}
        {lines.map((x) =>
          lines.map((y) => (
            <circle
              key={`${x}-${y}`}
              cx={x}
              cy={y}
              r="0.55"
              fill="none"
              stroke="rgba(56, 189, 248, 0.55)"
              strokeWidth="0.18"
            />
          )),
        )}
      </svg>
    </div>
  );
};
