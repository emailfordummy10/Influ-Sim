import type { Shape } from './scene';

export interface Mesh { data: Float32Array; index: Uint16Array } // data: position(3) + normal(3)

export function buildMesh(shape: Shape): Mesh {
  const v: number[] = [];
  const idx: number[] = [];
  const grid = (cols: number, rows: number, at: (i: number, j: number) => number[]) => {
    const base = v.length / 6;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) v.push(...at(i, j));
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const a = base + j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
  };

  if (shape.kind === 'box') {
    // Rounded box: sample each face densely near its edges, then pull vertices onto the rounded surface.
    const half = shape.size.map((s) => s / 2);
    const r = shape.radius;
    const stops = (h: number) => (r > 0 ? [-h, -h + r * 0.3, -h + r, h - r, h - r * 0.3, h] : [-h, h]);
    for (let axis = 0; axis < 3; axis++)
      for (const side of [-1, 1]) {
        const u = (axis + (side > 0 ? 1 : 2)) % 3;
        const w = (axis + (side > 0 ? 2 : 1)) % 3;
        const su = stops(half[u]), sw = stops(half[w]);
        grid(su.length - 1, sw.length - 1, (i, j) => {
          const p = [0, 0, 0];
          p[axis] = side * half[axis];
          p[u] = su[i];
          p[w] = sw[j];
          const inner = p.map((c, k) => Math.max(-half[k] + r, Math.min(half[k] - r, c)));
          let n = p.map((c, k) => c - inner[k]);
          const len = Math.hypot(n[0], n[1], n[2]);
          if (r > 0 && len > 1e-6) n = n.map((c) => c / len);
          else { n = [0, 0, 0]; n[axis] = side; }
          const pos = r > 0 ? inner.map((c, k) => c + n[k] * r) : p;
          return [...pos, ...n];
        });
      }
  } else if (shape.kind === 'cylinder') {
    const N = 24;
    const { top, bottom, height: h } = shape;
    const slope = (bottom - top) / h;
    const ring = (i: number) => [Math.cos((-i / N) * Math.PI * 2), Math.sin((-i / N) * Math.PI * 2)];
    grid(N, 1, (i, j) => {
      const [c, s] = ring(i);
      const rad = j ? top : bottom;
      const len = Math.hypot(1, slope);
      return [c * rad, j ? h / 2 : -h / 2, s * rad, c / len, slope / len, s / len];
    });
    for (const side of [-1, 1])
      grid(N, 1, (i, j) => {
        const [c, s] = ring(i);
        const rad = (side > 0 ? 1 - j : j) * (side > 0 ? top : bottom);
        return [c * rad, (side * h) / 2, s * rad, 0, side, 0];
      });
  } else {
    const R = shape.radius;
    grid(20, 14, (i, j) => {
      const a = (-i / 20) * Math.PI * 2, b = (j / 14) * Math.PI - Math.PI / 2;
      const n = [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)];
      return [n[0] * R, n[1] * R, n[2] * R, ...n];
    });
  }
  return { data: new Float32Array(v), index: new Uint16Array(idx) };
}
