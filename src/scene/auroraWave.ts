/** 極光光幕頂點波動：u 為沿光幕的水平參數（0–1），回傳垂直位移（公尺）。非有限輸入安全歸零。 */
export function auroraWave(t: number, u: number, phase: number): number {
  const tt = Number.isFinite(t) ? t : 0;
  const uu = Number.isFinite(u) ? Math.min(1, Math.max(0, u)) : 0;
  const pp = Number.isFinite(phase) ? phase : 0;
  return Math.sin(tt * 0.42 + uu * 6.2 + pp) * 1.6 + Math.sin(tt * 0.23 + uu * 11.4 + pp * 1.7) * 0.8;
}

/** 極光亮度閃爍係數：恆介於 0–1。 */
export function auroraShimmer(t: number, phase: number): number {
  const tt = Number.isFinite(t) ? t : 0;
  const pp = Number.isFinite(phase) ? phase : 0;
  return 0.5 + 0.5 * Math.sin(tt * 0.6 + pp * 2.3) * Math.sin(tt * 0.17 + pp);
}
