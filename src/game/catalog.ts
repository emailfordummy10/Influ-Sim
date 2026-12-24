/**
 * Every piece of furniture is its own 3D object built from small parts.
 * To add an upgrade: add an entry here with the same `slot`, then point the room
 * layout (room.ts) at its id. Nothing else needs to change.
 */
import { Node, Part, Pattern, ball, box, cyl, node } from '../engine/scene';
import type { Vec3 } from '../engine/math';

export type Interaction = 'sleep' | 'computer' | 'fridge' | 'fan' | 'curtain' | 'lamp' | 'boxes';

export interface ItemDef {
  slot: string;
  name: string;
  size: Vec3; // width, height, depth before rotation
  solid: boolean;
  interaction?: Interaction;
  approach?: [number, number]; // local x,z where the character stands to use it
  marker?: Vec3; // local position of the tap label
  build: () => Node;
}

const WOOD = '#7a5236', WOOD_D = '#5a3a27', WOOD_L = '#9a6d47';

const bedOld: ItemDef = {
  slot: 'bed', name: 'เตียงเก่า', size: [1.5, 0.9, 2.4], solid: true, interaction: 'sleep',
  approach: [1.1, 0.35], marker: [0, 0.95, 0.2],
  build: () => {
    const p: Part[] = [];
    for (const x of [-0.68, 0.68]) for (const z of [-1.13, 1.13]) p.push(box(0.12, 0.24, 0.12, x, 0, z, WOOD_D));
    p.push(
      box(1.5, 0.18, 2.4, 0, 0.2, 0, WOOD, { pattern: Pattern.Grain }),
      box(1.5, 0.66, 0.1, 0, 0.3, -1.19, WOOD, { pattern: Pattern.Grain, r: 0.05 }),
      box(1.0, 0.14, 0.12, 0, 0.92, -1.19, WOOD_D, { r: 0.06 }),
      box(1.5, 0.3, 0.1, 0, 0.26, 1.19, WOOD_D, { r: 0.04 }),
      box(1.38, 0.22, 2.24, 0, 0.36, 0, '#d8cdb8', { r: 0.09 }),
      box(0.84, 0.15, 0.46, 0.03, 0.55, -0.82, '#e8dfcc', { r: 0.075, rot: [0, 0.07, 0] }),
      box(1.45, 0.1, 1.42, 0, 0.55, 0.37, '#8d9d83', { pattern: Pattern.Plaid, r: 0.05 }),
      box(1.45, 0.07, 0.2, 0, 0.6, -0.37, '#c9bea4', { r: 0.035 }),
      box(0.04, 0.3, 1.38, 0.72, 0.32, 0.38, '#7f8f77', { pattern: Pattern.Plaid }),
      box(0.28, 0.02, 0.24, -0.3, 0.645, 0.62, '#b98b62', { rot: [0, 0.35, 0] }), // patch
    );
    return node(p);
  },
};

const deskOld: ItemDef = {
  slot: 'computer', name: 'คอมพิวเตอร์รุ่นเก่า', size: [1.6, 0.8, 0.78], solid: true, interaction: 'computer',
  approach: [-0.72, 0.76], marker: [-0.1, 1.6, -0.1],
  build: () => {
    const p: Part[] = [box(1.6, 0.08, 0.78, 0, 0.72, 0, WOOD_L, { pattern: Pattern.Grain })];
    for (const x of [-0.73, 0.73]) for (const z of [-0.32, 0.32]) p.push(box(0.08, 0.72, 0.08, x, 0, z, WOOD_D));
    p.push(
      box(0.42, 0.36, 0.64, 0.5, 0.36, 0, WOOD, { pattern: Pattern.Grain }),
      box(0.14, 0.03, 0.02, 0.5, 0.53, 0.33, '#c9a36a'),
      // chunky CRT monitor
      box(0.3, 0.06, 0.24, -0.15, 0.8, -0.1, '#b9ad92'),
      box(0.64, 0.5, 0.2, -0.15, 0.86, -0.05, '#cfc3a5', { r: 0.05 }),
      box(0.46, 0.38, 0.22, -0.15, 0.9, -0.22, '#c0b498', { r: 0.08 }),
      box(0.5, 0.36, 0.02, -0.15, 0.93, 0.055, '#1d2a2c', { tag: 'screen' }),
      ball(0.012, 0.11, 0.89, 0.055, '#7dff8a', { glow: 1 }),
      // keyboard + mouse
      box(0.52, 0.045, 0.19, -0.15, 0.8, 0.23, '#bfb398'),
      box(0.46, 0.012, 0.13, -0.15, 0.842, 0.23, '#8f8570'),
      box(0.08, 0.045, 0.12, 0.25, 0.8, 0.24, '#c9bda0', { r: 0.022 }),
      // beige tower under the desk
      box(0.22, 0.5, 0.48, -0.5, 0, -0.08, '#c3b79a'),
      box(0.16, 0.035, 0.01, -0.5, 0.39, 0.165, '#6f6655'),
      // mug and notebook
      cyl(0.055, 0.05, 0.11, -0.63, 0.8, 0.14, '#b8574a'),
      box(0.22, 0.03, 0.28, 0.55, 0.8, 0.05, '#46657a', { rot: [0, -0.25, 0] }),
    );
    return node(p);
  },
};

const chairOld: ItemDef = {
  slot: 'chair', name: 'เก้าอี้ไม้', size: [0.55, 1, 0.55], solid: false,
  build: () => {
    const p: Part[] = [box(0.52, 0.07, 0.5, 0, 0.42, 0, WOOD_L, { pattern: Pattern.Grain })];
    for (const x of [-0.21, 0.21]) {
      p.push(box(0.055, 0.42, 0.055, x, 0, -0.2, WOOD_D), box(0.055, 0.42, 0.055, x, 0, 0.2, WOOD_D));
      p.push(box(0.055, 0.5, 0.055, x, 0.48, 0.22, WOOD_D));
    }
    p.push(box(0.52, 0.16, 0.05, 0, 0.8, 0.22, WOOD), box(0.4, 0.05, 0.4, 0, 0.48, -0.02, '#a8574c', { r: 0.025 }));
    return node(p);
  },
};

const fridgeMini: ItemDef = {
  slot: 'fridge', name: 'ตู้เย็นเล็ก', size: [0.72, 1.05, 0.68], solid: true, interaction: 'fridge',
  approach: [0, 0.78], marker: [0, 1.45, 0],
  build: () => node([
    box(0.72, 1.0, 0.64, 0, 0.05, -0.02, '#b9cfc4', { r: 0.08 }),
    box(0.7, 0.66, 0.06, 0, 0.09, 0.31, '#c6dbd0', { r: 0.03 }),
    box(0.7, 0.25, 0.06, 0, 0.77, 0.31, '#c6dbd0', { r: 0.03 }),
    box(0.04, 0.26, 0.05, 0.27, 0.4, 0.36, '#8d9490'),
    box(0.04, 0.12, 0.05, 0.27, 0.83, 0.36, '#8d9490'),
    box(0.11, 0.11, 0.015, -0.16, 0.55, 0.345, '#e2a04c'),
    box(0.09, 0.12, 0.015, 0.0, 0.4, 0.345, '#e6e0d2', { rot: [0, 0, 0.14] }),
    box(0.06, 0.05, 0.06, -0.26, 0, 0.22, '#3b3a38'), box(0.06, 0.05, 0.06, 0.26, 0, 0.22, '#3b3a38'),
    cyl(0.1, 0.075, 0.15, -0.15, 1.05, -0.05, '#b4694a'), // plant pot on top
    ball(0.11, -0.15, 1.27, -0.05, '#5f8a4c'), ball(0.08, -0.07, 1.36, -0.02, '#72a05a'),
    cyl(0.06, 0.06, 0.17, 0.18, 1.05, 0.05, '#cf6a4c'), // instant noodle cup
  ]),
};

const fanOld: ItemDef = {
  slot: 'fan', name: 'พัดลมเก่า', size: [0.55, 1.3, 0.5], solid: true, interaction: 'fan',
  approach: [0.25, 0.65], marker: [0, 1.6, 0],
  build: () => {
    const blades = node(
      [
        ...[0, 1, 2].map((i): Part => {
          const a = (i * Math.PI * 2) / 3;
          return box(0.13, 0.22, 0.015, -Math.sin(a) * 0.13, Math.cos(a) * 0.13 - 0.11, 0, '#7fb0c4', { r: 0.007, rot: [0, 0, a] });
        }),
        ball(0.06, 0, 0, 0.02, '#d9d2bf'),
      ],
      [0, 1.08, 0.1],
    );
    blades.parts.forEach((p) => (p.shadow = false));
    const cage: Part[] = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      cage.push(box(0.092, 0.018, 0.018, Math.cos(a) * 0.29, 1.071 + Math.sin(a) * 0.29, 0.13, '#cfc9b8', { r: 0.008, rot: [0, 0, a + Math.PI / 2] }));
    }
    for (let i = 0; i < 4; i++) cage.push(box(0.58, 0.008, 0.008, 0, 1.076, 0.14, '#cfc9b8', { r: 0, rot: [0, 0, (i * Math.PI) / 4], shadow: false }));
    const n = node([
      cyl(0.2, 0.25, 0.07, 0, 0, 0, '#d6ceb9'),
      cyl(0.03, 0.035, 0.95, 0, 0.07, 0, '#bdb6a4'),
      box(0.2, 0.2, 0.2, 0, 0.98, -0.04, '#d6ceb9', { r: 0.09 }),
      box(0.1, 0.05, 0.02, 0, 0.07, 0.23, '#a8574c'),
      ...cage,
    ]);
    n.children.push(blades);
    return n;
  },
};

const crateLamp: ItemDef = {
  slot: 'lamp', name: 'โคมไฟหัวเตียง', size: [0.52, 0.5, 0.52], solid: true, interaction: 'lamp',
  approach: [0.15, 0.75], marker: [0, 1.15, 0],
  build: () => node([
    box(0.52, 0.06, 0.52, 0, 0.44, 0, WOOD_L, { pattern: Pattern.Grain }),
    box(0.52, 0.06, 0.52, 0, 0.0, 0, WOOD_L),
    box(0.05, 0.4, 0.5, -0.23, 0.05, 0, WOOD), box(0.05, 0.4, 0.5, 0.23, 0.05, 0, WOOD),
    box(0.3, 0.06, 0.24, 0, 0.06, 0.05, '#a8574c'), box(0.28, 0.05, 0.22, 0.02, 0.12, 0.05, '#46657a'),
    cyl(0.09, 0.11, 0.04, 0, 0.5, 0, '#8a6a42'),
    cyl(0.02, 0.02, 0.17, 0, 0.54, 0, '#8a6a42'),
    cyl(0.11, 0.17, 0.23, 0, 0.68, 0, '#e9cf9c', { tag: 'shade', shadow: false }),
  ]),
};

const boxes: ItemDef = {
  slot: 'storage', name: 'กล่องย้ายบ้าน', size: [0.8, 0.9, 0.7], solid: true, interaction: 'boxes',
  approach: [-0.8, 0], marker: [0, 1.1, 0],
  build: () => node([
    box(0.72, 0.46, 0.6, 0, 0, 0, '#b08a5c'),
    box(0.14, 0.005, 0.61, 0, 0.46, 0, '#d8c08e'),
    box(0.48, 0.34, 0.44, -0.06, 0.465, 0.02, '#c09a69', { rot: [0, 0.28, 0] }),
    box(0.1, 0.006, 0.45, -0.06, 0.805, 0.02, '#d8c08e', { rot: [0, 0.28, 0] }),
  ]),
};

export const CATALOG = {
  bed_old: bedOld,
  desk_old: deskOld,
  chair_wood: chairOld,
  fridge_mini: fridgeMini,
  fan_old: fanOld,
  lamp_crate: crateLamp,
  boxes_moving: boxes,
} satisfies Record<string, ItemDef>;

export type ItemId = keyof typeof CATALOG;
