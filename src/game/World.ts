/** The 3D world: owns the scene, the character and the render loop. React only talks to this class. */
import { Environment, Renderer, linear } from '../engine/renderer';
import type { Vec3 } from '../engine/math';
import type { Node } from '../engine/scene';
import { CATALOG, ItemDef, Interaction } from './catalog';
import { RoomDef, buildShell } from './room';
import { createCharacter, Pose } from './character';
import { createNav, P, Rect } from './pathfinding';
import { daylight } from './daylight';

export interface Flags { fan: boolean; lamp: boolean; curtain: boolean }

export interface Marker { id: Interaction; label: string; x: number; y: number }

interface Placed { def: ItemDef; node: Node; x: number; z: number; rot: number; rect: Rect }

const LABELS: Record<Interaction, string> = {
  sleep: 'เตียง', computer: 'คอม', fridge: 'ตู้เย็น', fan: 'พัดลม', curtain: 'ม่าน', lamp: 'โคมไฟ', boxes: 'กล่อง',
};

const rotate = (x: number, z: number, a: number): P => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];

export class World {
  private renderer: Renderer;
  private items: Placed[] = [];
  private roots: Node[] = [];
  private curtains: [Node, Node];
  private hero = createCharacter();
  private nav;
  private pos: P;
  private heading = Math.PI / 4;
  private path: P[] = [];
  private onArrive: (() => void) | null = null;
  private pose: Pose = 'stand';
  private locked = false;
  private flags: Flags = { fan: true, lamp: false, curtain: true };
  private minutes = 990;
  private curtainAmount = 1;
  private fanAngle = 0;
  private last = 0;
  private raf = 0;
  private dest: P | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    private room: RoomDef,
    private events: { select: (i: Interaction) => void; destination: (p: [number, number] | null) => void },
  ) {
    this.renderer = new Renderer(canvas);
    const { shell, curtains } = buildShell(room);
    this.curtains = curtains;
    this.roots.push(shell, ...curtains);
    for (const place of room.layout) {
      const def: ItemDef = CATALOG[place.item];
      const n = def.build();
      n.pos = [place.x, 0, place.z];
      n.rot = [0, place.rot, 0];
      const turned = Math.abs(Math.sin(place.rot)) > 0.5;
      const hw = (turned ? def.size[2] : def.size[0]) / 2, hd = (turned ? def.size[0] : def.size[2]) / 2;
      this.items.push({ def, node: n, x: place.x, z: place.z, rot: place.rot, rect: [place.x - hw, place.z - hd, place.x + hw, place.z + hd] });
      this.roots.push(n);
    }
    this.roots.push(this.hero.root);
    this.nav = createNav(room.half, this.items.filter((i) => i.def.solid).map((i) => i.rect));
    this.pos = [...room.start];
  }

  resize(insetTop: number, insetBottom: number): Marker[] {
    const h = this.room.half + 0.3, H = this.room.wallHeight + 0.2;
    this.renderer.fit([[-h, H, -h], [-h, H, h], [h, H, -h], [-h, -0.55, h], [h, -0.55, h], [h, -0.55, -h]], insetTop, insetBottom);
    const markers: Marker[] = [];
    const push = (id: Interaction, p: Vec3) => {
      const [x, y] = this.renderer.project(p);
      markers.push({ id, label: LABELS[id], x, y });
    };
    for (const it of this.items) {
      if (!it.def.interaction || !it.def.marker) continue;
      const [dx, dz] = rotate(it.def.marker[0], it.def.marker[2], it.rot);
      push(it.def.interaction, [it.x + dx, it.def.marker[1], it.z + dz]);
    }
    const w = this.room.window;
    push('curtain', [w.x, w.y + w.height + 0.4, -this.room.half + 0.2]);
    return markers;
  }

  start() {
    const loop = (ms: number) => {
      const dt = Math.min((ms - this.last) / 1000 || 0, 0.05);
      this.last = ms;
      this.update(dt, ms / 1000);
      this.draw(ms / 1000);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  dispose() { cancelAnimationFrame(this.raf); }

  setEnvironment(minutes: number, flags: Flags) {
    this.minutes = minutes;
    this.flags = flags;
  }

  /** Walk to an item, then call `then`. */
  goTo(id: Interaction, then: () => void) {
    if (this.locked) return;
    let target: P, face: P;
    if (id === 'curtain') {
      target = [this.room.window.x, -this.room.half + 0.65];
      face = [this.room.window.x, -this.room.half];
    } else {
      const it = this.items.find((i) => i.def.interaction === id);
      if (!it) return;
      const [dx, dz] = rotate(...(it.def.approach ?? [0, 1]), it.rot);
      target = [it.x + dx, it.z + dz];
      face = [it.x, it.z];
    }
    this.walk(target, () => {
      this.heading = Math.atan2(face[0] - this.pos[0], face[1] - this.pos[1]);
      then();
    });
  }

  private walk(to: P, then: (() => void) | null) {
    this.path = this.nav.path(this.pos, to);
    this.onArrive = then;
    this.pose = 'walk';
    this.dest = this.path.length ? this.path[this.path.length - 1] : null;
    this.events.destination(this.dest ? this.renderer.project([this.dest[0], 0.03, this.dest[1]]) : null);
  }

  /** Put the character into the chair or bed; `release` stands them back up. */
  perform(kind: 'work' | 'sleep') {
    this.path = [];
    this.onArrive = null;
    this.locked = true;
    const slot = kind === 'work' ? 'chair' : 'bed';
    const it = this.items.find((i) => i.def.slot === slot)!;
    const back: P = [...this.pos];
    this.pos = kind === 'work' ? [it.x, it.z + 0.02] : [it.x, it.z + 0.05];
    this.heading = kind === 'work' ? Math.PI : 0;
    this.pose = kind === 'work' ? 'sit' : 'sleep';
    this.events.destination(null);
    return () => {
      this.pos = back;
      this.pose = 'stand';
      this.locked = false;
    };
  }

  /** A tap on the canvas: furniture opens its action, bare floor moves the character. */
  tap(px: number, py: number) {
    if (this.locked) return;
    const { origin, dir } = this.renderer.ray(px, py);
    const hit = (lo: Vec3, hi: Vec3) => {
      let near = 0, far = Infinity;
      for (let a = 0; a < 3; a++) {
        const t1 = (lo[a] - origin[a]) / dir[a], t2 = (hi[a] - origin[a]) / dir[a];
        near = Math.max(near, Math.min(t1, t2));
        far = Math.min(far, Math.max(t1, t2));
      }
      return near <= far ? near : null;
    };
    let best: { id: Interaction; t: number } | null = null;
    const test = (id: Interaction, lo: Vec3, hi: Vec3) => {
      const t = hit(lo, hi);
      if (t !== null && (!best || t < best.t)) best = { id, t };
    };
    for (const it of this.items) {
      const id = it.def.slot === 'chair' ? 'computer' : it.def.interaction;
      const h = it.def.slot === 'computer' ? 1.35 : it.def.slot === 'lamp' ? 0.95 : it.def.size[1];
      if (id) test(id, [it.rect[0], 0, it.rect[1]], [it.rect[2], h, it.rect[3]]);
    }
    const w = this.room.window, z = -this.room.half;
    test('curtain', [w.x - w.width / 2 - 0.3, w.y - 0.1, z], [w.x + w.width / 2 + 0.3, w.y + w.height + 0.2, z + 0.25]);
    const found = best as { id: Interaction; t: number } | null;
    if (found) return this.goTo(found.id, () => this.events.select(found.id));
    const t = -origin[1] / dir[1];
    const x = origin[0] + dir[0] * t, fz = origin[2] + dir[2] * t;
    if (Math.abs(x) <= this.room.half && Math.abs(fz) <= this.room.half) this.walk([x, fz], null);
  }

  private update(dt: number, time: number) {
    if (this.pose === 'walk') {
      let step = 2.1 * dt;
      while (step > 0 && this.path.length) {
        const [tx, tz] = this.path[0];
        const dx = tx - this.pos[0], dz = tz - this.pos[1];
        const d = Math.hypot(dx, dz);
        if (d > 0.001) {
          const want = Math.atan2(dx, dz);
          const diff = Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading));
          this.heading += diff * Math.min(1, dt * 14);
        }
        if (d <= step) { this.pos = [tx, tz]; this.path.shift(); step -= d; }
        else { this.pos = [this.pos[0] + (dx / d) * step, this.pos[1] + (dz / d) * step]; step = 0; }
      }
      if (!this.path.length) {
        this.pose = 'stand';
        this.events.destination(null);
        const done = this.onArrive;
        this.onArrive = null;
        done?.();
      }
    }
    this.hero.root.pos = [this.pos[0], 0, this.pos[1]];
    this.hero.root.rot = [0, this.heading, 0];
    this.hero.pose(this.pose, time);

    if (this.flags.fan) this.fanAngle += dt * 16;
    const fan = this.items.find((i) => i.def.slot === 'fan');
    if (fan?.node.children[0]) fan.node.children[0].rot = [0, 0, this.fanAngle];

    this.curtainAmount += ((this.flags.curtain ? 1 : 0) - this.curtainAmount) * Math.min(1, dt * 7);
    const w = this.room.window;
    this.curtains.forEach((c, i) => {
      const side = i ? 1 : -1;
      const open = this.curtainAmount;
      // open: bunched beside the window, closed: stretched across half of it
      c.pos = [w.x + side * (w.width / 2 + 0.2 - (1 - open) * (w.width / 4 + 0.2)), 0, -this.room.half + 0.19];
      const squeeze = 0.55 + (1 - open) * 0.52;
      c.parts.forEach((p, k) => (p.pos = [(k * 0.11 - 0.275) * squeeze * 1.05, p.pos[1], p.pos[2]]));
    });
  }

  private draw(time: number) {
    const d = daylight(this.minutes);
    const open = this.curtainAmount;
    const lampOn = this.flags.lamp;
    const lamp = this.items.find((i) => i.def.slot === 'lamp')!;
    const desk = this.items.find((i) => i.def.slot === 'computer')!;
    const w = this.room.window, z = -this.room.half;
    const flicker = 0.93 + Math.sin(time * 7.3) * 0.04 + Math.sin(time * 13.1) * 0.03;
    const warm = linear('#ffb868'), blue = linear('#8fd0ff');
    const env: Environment = {
      half: this.room.half,
      sunDir: d.sunDir,
      sunColor: d.sunColor,
      sky: d.sky,
      ground: d.ground,
      windowSky: d.windowSky,
      lights: [
        { pos: [lamp.x + 0.05, 0.9, lamp.z + 0.2], color: warm.map((c) => c * (lampOn ? 3.6 : 0)) as Vec3, radius: 3.8 },
        { pos: [desk.x - 0.15, 1.15, desk.z + 0.45], color: blue.map((c) => c * (d.night ? 0.9 : 0.15) * flicker) as Vec3, radius: 1.8 },
        { pos: [w.x, w.y + 0.5, z + 0.5], color: d.windowSky.map((c) => c * 0.8 * (0.2 + open * 0.8)) as Vec3, radius: 3 },
      ],
      glows: [
        ...(lampOn ? [{ pos: [lamp.x, 0.82, lamp.z] as Vec3, color: [0.36, 0.2, 0.07] as Vec3, size: 0.75 }] : []),
        ...(d.night ? [{ pos: [desk.x - 0.15, 1.1, desk.z + 0.1] as Vec3, color: [0.03, 0.09, 0.14] as Vec3, size: 0.65 }] : []),
      ],
      occluders: [
        ...this.items.map((i) => (i.def.slot === 'chair' ? [i.x - 0.15, i.z - 0.15, i.x + 0.15, i.z + 0.15] : i.rect)),
        [this.pos[0] - 0.05, this.pos[1] - 0.05, this.pos[0] + 0.05, this.pos[1] + 0.05],
      ],
      patch: {
        rect: [w.x - w.width / 2, w.y, w.x + w.width / 2, w.y + w.height],
        wallZ: z,
        dir: d.patchDir,
        color: d.patchColor.map((c) => c * open) as Vec3,
      },
      tint: {
        screen: this.pose === 'sit' ? { color: '#bfe8ff', glow: 1 } : { color: '#4f8f9a', glow: 0.75 },
        shade: lampOn ? { color: '#ffe2ad', glow: 0.92 } : { color: '#d9c49a', glow: 0 },
      },
    };
    this.renderer.render(this.roots, env);
  }
}
