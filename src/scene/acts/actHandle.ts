import * as THREE from 'three';

/**
 * Handle returned by every micro-life act: a root group placed in the world and
 * a zero-allocation per-frame update. The host world's extra update loop drives
 * `update(dt, elapsed)`; disposal traverses the root group and releases any
 * non-shared geometry or material it owns.
 */
export interface ActHandle {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}
