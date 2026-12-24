import { Node, ball, box, cyl, node } from '../engine/scene';

export type Pose = 'stand' | 'walk' | 'sit' | 'sleep';

export interface Character { root: Node; pose: (p: Pose, t: number) => void }

export function createCharacter(): Character {
  const SKIN = '#f2bd95', SHIRT = '#e8a13c', PANTS = '#4b5f86', HAIR = '#4a2f25';
  const leg = (x: number) => node([
    box(0.15, 0.3, 0.17, 0, -0.3, 0, PANTS, { r: 0.06 }),
    box(0.17, 0.1, 0.24, 0, -0.38, 0.03, '#ece6da', { r: 0.045 }),
  ], [x, 0.39, 0]);
  const arm = (x: number) => node([
    box(0.12, 0.22, 0.14, 0, -0.2, 0, SHIRT, { r: 0.055 }),
    ball(0.062, 0, -0.25, 0, SKIN),
  ], [x, 0.77, 0]);
  const head = node([
    ball(0.27, 0, 0.24, 0, SKIN),
    ball(0.285, 0, 0.31, -0.055, HAIR),
    ball(0.15, 0.1, 0.48, 0.07, HAIR),
    ball(0.13, -0.11, 0.47, 0.08, HAIR),
    ball(0.033, -0.095, 0.24, 0.255, '#2b1d18'),
    ball(0.033, 0.095, 0.24, 0.255, '#2b1d18'),
    ball(0.011, -0.084, 0.255, 0.285, '#ffffff', { glow: 1 }),
    ball(0.011, 0.106, 0.255, 0.285, '#ffffff', { glow: 1 }),
    ball(0.035, -0.17, 0.165, 0.2, '#ef9a86'),
    ball(0.035, 0.17, 0.165, 0.2, '#ef9a86'),
    box(0.07, 0.018, 0.02, 0, 0.13, 0.258, '#a85a4c', { r: 0.008 }),
  ], [0, 0.82, 0]);
  const legL = leg(-0.1), legR = leg(0.1), armL = arm(-0.24), armR = arm(0.24);
  const torso = node([
    box(0.38, 0.42, 0.26, 0, 0.38, 0, SHIRT, { r: 0.11 }),
    cyl(0.07, 0.07, 0.06, 0, 0.78, 0, SKIN),
  ]);
  const body = node([], [0, 0, 0], [torso, head, legL, legR, armL, armR]);
  const root = node([], [0, 0, 0], [body]);

  return {
    root,
    pose(p, t) {
      const swing = p === 'walk' ? Math.sin(t * 10) * 0.75 : 0;
      body.rot = [0, 0, 0];
      body.pos = [0, p === 'walk' ? Math.abs(Math.sin(t * 10)) * 0.045 : Math.sin(t * 2) * 0.008, 0];
      legL.rot = [swing, 0, 0];
      legR.rot = [-swing, 0, 0];
      armL.rot = [-swing * 0.8, 0, -0.08];
      armR.rot = [swing * 0.8, 0, 0.08];
      head.rot = [0, p === 'stand' ? Math.sin(t * 0.6) * 0.25 : 0, 0];
      if (p === 'sit') {
        body.pos = [0, 0.12, 0];
        legL.rot = legR.rot = [-1.5, 0, 0];
        armL.rot = [-1.15 + Math.sin(t * 17) * 0.12, 0, 0];
        armR.rot = [-1.15 - Math.sin(t * 17) * 0.12, 0, 0];
      }
      if (p === 'sleep') {
        body.pos = [0, 0.82, 0.55];
        body.rot = [-Math.PI / 2, 0, 0];
        head.rot = [0, 0.3, 0];
      }
    },
  };
}
