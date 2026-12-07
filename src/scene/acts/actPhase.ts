/**
 * Small pure cycle wrappers shared by micro-life acts. Keeping them here makes
 * the ping-pong and loop boundaries testable without building a scene or a
 * material library.
 */

/** Wrap a progress value into the half-open interval [0, 1). Handles negative offsets. */
export function wrap01(value: number): number {
  return ((value % 1) + 1) % 1;
}

/** Wrap a progress value into the half-open interval [0, 2), for back-and-forth ping-pong cycles. */
export function wrap02(value: number): number {
  return ((value % 2) + 2) % 2;
}
