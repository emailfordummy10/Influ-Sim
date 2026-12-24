/** Grid A* over the floor, with line-of-sight smoothing. */
export type P = [number, number];
export type Rect = number[]; // [x0, z0, x1, z1]

const CELL = 0.16;
const BODY = 0.2;

export function createNav(half: number, obstacles: Rect[]) {
  const min = -half + BODY, max = half - BODY;
  const n = Math.floor((max - min) / CELL) + 1;
  const world = (i: number) => min + i * CELL;
  const free = (x: number, z: number) =>
    x >= min - 1e-6 && x <= max + 1e-6 && z >= min - 1e-6 && z <= max + 1e-6 &&
    !obstacles.some((r) => x > r[0] - BODY && x < r[2] + BODY && z > r[1] - BODY && z < r[3] + BODY);
  const cells = Array.from({ length: n * n }, (_, k) => free(world(k % n), world(Math.floor(k / n))));

  const nearest = ([x, z]: P): number => {
    let best = -1, bd = Infinity;
    cells.forEach((ok, k) => {
      if (!ok) return;
      const d = (world(k % n) - x) ** 2 + (world(Math.floor(k / n)) - z) ** 2;
      if (d < bd) { bd = d; best = k; }
    });
    return best;
  };

  const sight = (a: P, b: P) => {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05);
    for (let i = 1; i <= steps; i++)
      if (!free(a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps)) return false;
    return true;
  };

  function path(from: P, to: P): P[] {
    const start = nearest(from), goal = nearest(to);
    const g = new Map<number, number>([[start, 0]]);
    const parent = new Map<number, number>();
    const open = new Set<number>([start]);
    const closed = new Set<number>();
    const h = (k: number) => Math.hypot((k % n) - (goal % n), Math.floor(k / n) - Math.floor(goal / n));
    while (open.size) {
      let cur = -1, bf = Infinity;
      for (const k of open) {
        const f = g.get(k)! + h(k);
        if (f < bf) { bf = f; cur = k; }
      }
      if (cur === goal) break;
      open.delete(cur);
      closed.add(cur);
      const ci = cur % n, cj = Math.floor(cur / n);
      for (let di = -1; di <= 1; di++)
        for (let dj = -1; dj <= 1; dj++) {
          const i = ci + di, j = cj + dj, k = j * n + i;
          if ((!di && !dj) || i < 0 || j < 0 || i >= n || j >= n || !cells[k] || closed.has(k)) continue;
          if (di && dj && (!cells[cj * n + i] || !cells[j * n + ci])) continue;
          const cost = g.get(cur)! + Math.hypot(di, dj);
          if (cost < (g.get(k) ?? Infinity)) { g.set(k, cost); parent.set(k, cur); open.add(k); }
        }
    }
    if (goal !== start && !parent.has(goal)) return [];
    const raw: P[] = [];
    for (let k: number | undefined = goal; k !== undefined; k = parent.get(k)) raw.unshift([world(k % n), world(Math.floor(k / n))]);
    if (free(to[0], to[1])) raw.push(to);
    const out: P[] = [];
    let anchor = from;
    for (let i = 0; i < raw.length; i++)
      if (i === raw.length - 1 || !sight(anchor, raw[i + 1])) { out.push(raw[i]); anchor = raw[i]; }
    return out;
  }

  return { path, free };
}
