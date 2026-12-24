/** A home is data: size, window and which catalog item sits where. New homes = new RoomDef. */
import { Node, Part, Pattern, box, cyl, node } from '../engine/scene';
import type { ItemId } from './catalog';

export interface Placement { item: ItemId; x: number; z: number; rot: number }

export interface RoomDef {
  name: string;
  half: number; // floor spans -half..half
  wallHeight: number;
  window: { x: number; y: number; width: number; height: number };
  layout: Placement[];
  start: [number, number];
}

export const RENTAL_ROOM: RoomDef = {
  name: 'ห้องเช่าเก่า',
  half: 3,
  wallHeight: 2.9,
  window: { x: -0.15, y: 1.15, width: 1.3, height: 1.15 },
  start: [0.3, 0.7],
  layout: [
    { item: 'bed_old', x: -2.18, z: -1.73, rot: 0 },
    { item: 'lamp_crate', x: -1.05, z: -2.68, rot: 0 },
    { item: 'desk_old', x: 1.75, z: -2.58, rot: 0 },
    { item: 'chair_wood', x: 1.6, z: -1.85, rot: 0 },
    { item: 'fridge_mini', x: -2.62, z: 1.75, rot: Math.PI / 2 },
    { item: 'fan_old', x: -2.55, z: 0.45, rot: Math.PI / 2 },
    { item: 'boxes_moving', x: 2.4, z: 1.2, rot: 0 },
  ],
};

export function buildShell(def: RoomDef) {
  const h = def.half, H = def.wallHeight, T = 0.26;
  const WALL = '#b7a58c', CAP = '#8b7a68';
  const w = def.window;
  const parts: Part[] = [
    box(h * 2 + T, 0.34, h * 2 + T, -T / 2, -0.34, -T / 2, '#a9764a', { pattern: Pattern.Planks, shadow: false }),
    box(h * 2 + T + 0.1, 0.2, h * 2 + T + 0.1, -T / 2, -0.55, -T / 2, '#4a382e', { r: 0.06, shadow: false }),
    // the two back walls with rounded caps
    box(T, H, h * 2, -h - T / 2, 0, 0, WALL, { pattern: Pattern.Plaster, shadow: false }),
    box(h * 2 + T, H, T, -T / 2, 0, -h - T / 2, WALL, { pattern: Pattern.Plaster, shadow: false }),
    box(T + 0.1, 0.16, h * 2 + T + 0.1, -h - T / 2, H, -T / 2, CAP, { r: 0.07, shadow: false }),
    box(h * 2 + T + 0.1, 0.16, T + 0.1, -T / 2, H, -h - T / 2, CAP, { r: 0.07, shadow: false }),
    box(0.05, 0.14, h * 2, -h + 0.025, 0, 0, '#6d5140'),
    box(h * 2, 0.14, 0.05, 0, 0, -h + 0.025, '#6d5140'),
  ];

  // window
  const z = -h;
  parts.push(
    box(w.width, w.height, 0.02, w.x, w.y, z + 0.01, '#88bbee', { tag: 'sky', pattern: Pattern.Sky, glow: 1, r: 0, shadow: false }),
    box(w.width + 0.18, 0.09, 0.11, w.x, w.y + w.height, z + 0.055, '#e0d5bf'),
    box(w.width + 0.3, 0.08, 0.22, w.x, w.y - 0.08, z + 0.11, '#e0d5bf'),
    box(0.09, w.height, 0.11, w.x - w.width / 2 - 0.045, w.y, z + 0.055, '#e0d5bf'),
    box(0.09, w.height, 0.11, w.x + w.width / 2 + 0.045, w.y, z + 0.055, '#e0d5bf'),
    box(0.045, w.height, 0.05, w.x, w.y, z + 0.04, '#e0d5bf'),
    box(w.width, 0.045, 0.05, w.x, w.y + w.height / 2, z + 0.04, '#e0d5bf'),
    cyl(0.07, 0.055, 0.11, w.x + 0.45, w.y, z + 0.15, '#b4694a'),
    cyl(0.045, 0.045, 0.14, w.x + 0.45, w.y + 0.1, z + 0.15, '#5f8a4c'),
  );

  // curtains: two groups so they can slide open and closed
  const curtain = () => {
    const folds: Part[] = [];
    for (let i = 0; i < 6; i++)
      folds.push(box(0.13, w.height + 0.34, 0.07, i * 0.11 - 0.275, w.y - 0.2, i % 2 ? 0.025 : 0, i % 2 ? '#b9735a' : '#a9654f', { r: 0.035 }));
    return node(folds, [0, 0, z + 0.19]);
  };
  const curtains: [Node, Node] = [curtain(), curtain()];
  parts.push(box(w.width + 0.9, 0.04, 0.04, w.x, w.y + w.height + 0.17, z + 0.2, '#5a3a27'));

  // lived-in details
  const left = -h + 0.012;
  parts.push(
    // poster, a bit crooked
    box(0.02, 0.85, 0.62, left, 1.35, 0.75, '#e4d9c0', { rot: [0.05, 0, 0], shadow: false }),
    box(0.025, 0.42, 0.5, left, 1.66, 0.75, '#d9815a', { rot: [0.05, 0, 0], shadow: false }),
    box(0.03, 0.09, 0.4, left, 1.47, 0.76, '#46657a', { rot: [0.05, 0, 0], shadow: false }),
    // shelf with a few books
    box(0.28, 0.06, 1.1, -h + 0.14, 1.75, -1.0, '#7a5236', { pattern: Pattern.Grain }),
    ...['#a8574c', '#46657a', '#d1a352', '#6f8a5c'].map((c, i) => box(0.2, 0.34 - (i % 2) * 0.06, 0.09, -h + 0.13, 1.81, -1.4 + i * 0.11, c)),
    cyl(0.08, 0.065, 0.12, -h + 0.14, 1.81, -0.65, '#c7bba2'),
    // wall clock
    cyl(0.23, 0.23, 0.05, 1.75, 2.15, -h + 0.025, '#5a3a27'),
  );
  // the cylinder above is upright; tip it to face into the room
  Object.assign(parts[parts.length - 1], { rot: [Math.PI / 2, 0, 0], pos: [2.4, 2.2, -h + 0.03] });
  parts.push(
    cyl(0.19, 0.19, 0.012, 2.4, 0, 0, '#eee6d2', { rot: [Math.PI / 2, 0, 0], shadow: false }),
    box(0.02, 0.13, 0.01, 2.4, 2.19, -h + 0.075, '#3b332c', { r: 0, shadow: false }),
    box(0.1, 0.02, 0.01, 2.44, 2.19, -h + 0.077, '#3b332c', { r: 0, shadow: false }),
  );
  parts[parts.length - 3].pos = [2.4, 2.2, -h + 0.062];

  // round rag rug and slippers
  parts.push(
    cyl(1.05, 1.05, 0.012, 0.25, 0, 0.35, '#b98b6a', { shadow: false }),
    cyl(0.78, 0.78, 0.016, 0.25, 0, 0.35, '#d9c6a3', { shadow: false }),
    cyl(0.5, 0.5, 0.02, 0.25, 0, 0.35, '#8a9a82', { shadow: false }),
    box(0.13, 0.05, 0.28, -1.05, 0, -0.55, '#c8745c', { r: 0.025, rot: [0, 0.2, 0] }),
    box(0.13, 0.05, 0.28, -0.85, 0, -0.5, '#c8745c', { r: 0.025, rot: [0, -0.1, 0] }),
  );
  return { shell: node(parts), curtains };
}
