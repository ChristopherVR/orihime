import * as THREE from 'three';

// The atlas and the full-frame Earth share a single 3D noise texture. Repeating
// eight hashes per noise lookup makes first-use compilation very expensive.
// Cache a cube of the same lattice values and let the GPU interpolate them.
export const GRID = 96;
let grid: THREE.Data3DTexture | undefined;
export function planetGrid(): THREE.Data3DTexture {
  if (grid) return grid;
  const a = new Uint8Array(GRID ** 3);
  const axis = Float32Array.from({ length: GRID }, (_, i) => {
    const x = Math.fround((i < GRID / 2 ? i : i - GRID) * Math.fround(0.1031));
    return x - Math.floor(x);
  });
  const f = Math.fround;
  let i = 0;
  for (const z of axis)
    for (const y of axis) {
      const yy = y * f(y + 31.32);
      for (let j = 0; j < GRID; j++) {
        const x = axis[j]!;
        const d = f(x * f(z + 31.32) + yy + z * f(x + 31.32));
        const n = f(f(f(x + d) + f(y + d)) * f(z + d));
        a[i++] = Math.round((n - Math.floor(n)) * 255);
      }
    }
  grid = new THREE.Data3DTexture(a, GRID, GRID, GRID);
  grid.format = THREE.RedFormat;
  grid.wrapS = grid.wrapT = grid.wrapR = THREE.RepeatWrapping;
  grid.minFilter = grid.magFilter = THREE.LinearFilter;
  grid.needsUpdate = true;
  return grid;
}
