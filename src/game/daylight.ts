import { linear } from '../engine/renderer';
import type { Vec3 } from '../engine/math';

interface Key { h: number; sun: string; si: number; sky: string; ground: string; amb: number; win: string; bg: [string, string] }

const KEYS: Key[] = [
  { h: 0, sun: '#8ea6ff', si: 0.3, sky: '#6a70c8', ground: '#4a3d68', amb: 0.62, win: '#1f2a5c', bg: ['#1a1b36', '#0a0a14'] },
  { h: 5, sun: '#8ea6ff', si: 0.3, sky: '#6a70c8', ground: '#4a3d68', amb: 0.62, win: '#2b3a70', bg: ['#1f2142', '#0c0c18'] },
  { h: 7, sun: '#ffc89a', si: 1.5, sky: '#d6cbe0', ground: '#8a6a5c', amb: 0.75, win: '#ffd9b0', bg: ['#a98a8c', '#54414e'] },
  { h: 11, sun: '#fff1da', si: 1.9, sky: '#dbe8ff', ground: '#a08468', amb: 0.85, win: '#bfe0ff', bg: ['#a9bfc6', '#66747e'] },
  { h: 15.5, sun: '#ffe2b4', si: 1.9, sky: '#d8ddf2', ground: '#9c7a5c', amb: 0.8, win: '#cfe4f5', bg: ['#b3aca4', '#675c5a'] },
  { h: 17.5, sun: '#ff9a4d', si: 1.9, sky: '#c4a4bc', ground: '#8a5c48', amb: 0.7, win: '#ffa860', bg: ['#a8685a', '#40283c'] },
  { h: 19, sun: '#9c8cff', si: 0.4, sky: '#8a78c0', ground: '#584468', amb: 0.62, win: '#5a4a90', bg: ['#38305a', '#141222'] },
  { h: 21, sun: '#8ea6ff', si: 0.3, sky: '#6a70c8', ground: '#4a3d68', amb: 0.62, win: '#1f2a5c', bg: ['#1a1b36', '#0a0a14'] },
  { h: 24, sun: '#8ea6ff', si: 0.3, sky: '#6a70c8', ground: '#4a3d68', amb: 0.62, win: '#1f2a5c', bg: ['#1a1b36', '#0a0a14'] },
];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: string, b: string, t: number, k = 1): Vec3 => {
  const x = linear(a), y = linear(b);
  return [0, 1, 2].map((i) => mix(x[i], y[i], t) * k) as Vec3;
};
const mixCss = (a: string, b: string, t: number) =>
  `rgb(${[1, 3, 5].map((i) => Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t))).join(',')})`;

export function daylight(minutes: number) {
  const hour = (minutes % 1440) / 60;
  const i = KEYS.findIndex((k) => k.h > hour);
  const a = KEYS[i - 1], b = KEYS[i];
  const t = (hour - a.h) / (b.h - a.h);
  const night = hour >= 18.3 || hour < 6;
  // The sun arcs across the window; at night a fixed moon takes over.
  const day = Math.min(Math.max((hour - 6) / 12, 0), 1);
  const sunDir: Vec3 = night ? [0.35, 0.85, 0.5] : [mix(-0.25, 0.85, day), 0.45 + Math.sin(day * Math.PI) * 0.55, 0.55];
  const patchDir: Vec3 = night ? [0.35, 0.62, -1] : [mix(-0.8, 0.8, day), 0.45 + Math.sin(day * Math.PI) * 0.4, -1];
  const si = mix(a.si, b.si, t);
  return {
    night,
    sunDir,
    sunColor: mix3(a.sun, b.sun, t, si),
    sky: mix3(a.sky, b.sky, t, mix(a.amb, b.amb, t)),
    ground: mix3(a.ground, b.ground, t, mix(a.amb, b.amb, t)),
    windowSky: mix3(a.win, b.win, t),
    // direction from the floor back through the window
    patchDir: [-patchDir[0], patchDir[1], -1] as Vec3,
    patchColor: mix3(a.sun, b.sun, t, night ? 0.35 : si * 0.75),
    background: `radial-gradient(120% 80% at 50% 45%, ${mixCss(a.bg[0], b.bg[0], t)}, ${mixCss(a.bg[1], b.bg[1], t)})`,
  };
}
