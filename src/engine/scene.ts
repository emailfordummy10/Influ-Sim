import type { Vec3 } from './math';

/** Geometry is described by a key so the renderer can cache GPU buffers. */
export type Shape =
  | { kind: 'box'; size: Vec3; radius: number }
  | { kind: 'cylinder'; top: number; bottom: number; height: number }
  | { kind: 'sphere'; radius: number };

export const enum Pattern { Flat = 0, Planks = 1, Plaster = 2, Plaid = 3, Grain = 4, Sky = 5 }

export interface Part {
  shape: Shape;
  pos: Vec3; // centre of the shape, local to its node
  rot?: Vec3;
  color: string;
  pattern?: Pattern;
  glow?: number; // 0 = lit surface, 1 = fully self-lit
  shadow?: boolean; // casts a shadow (default true)
  tag?: string; // lets game logic recolour parts (screens, lampshades)
}

export interface Node {
  pos: Vec3;
  rot: Vec3;
  parts: Part[];
  children: Node[];
  visible: boolean;
}

export const node = (parts: Part[] = [], pos: Vec3 = [0, 0, 0], children: Node[] = []): Node => ({
  pos, rot: [0, 0, 0], parts, children, visible: true,
});

type Opts = Partial<Omit<Part, 'shape' | 'pos' | 'color'>> & { r?: number };

/** Box whose `y` is its bottom face, which makes stacking furniture easy. */
export function box(w: number, h: number, d: number, x: number, y: number, z: number, color: string, o: Opts = {}): Part {
  const { r = 0.02, ...rest } = o;
  return { shape: { kind: 'box', size: [w, h, d], radius: Math.min(r, w / 2, h / 2, d / 2) }, pos: [x, y + h / 2, z], color, ...rest };
}

export function cyl(top: number, bottom: number, h: number, x: number, y: number, z: number, color: string, o: Opts = {}): Part {
  return { shape: { kind: 'cylinder', top, bottom, height: h }, pos: [x, y + h / 2, z], color, ...o };
}

export function ball(radius: number, x: number, y: number, z: number, color: string, o: Opts = {}): Part {
  return { shape: { kind: 'sphere', radius }, pos: [x, y, z], color, ...o };
}
