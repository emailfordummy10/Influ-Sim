import { buildMesh } from './geometry';
import { Mat4, Vec3, lookAt, multiply, normalize, ortho, scale, add, transform, dot, sub } from './math';
import type { Node, Part, Shape } from './scene';

export interface PointLight { pos: Vec3; color: Vec3; radius: number }
export interface Glow { pos: Vec3; color: Vec3; size: number }
export interface Environment {
  sunDir: Vec3;
  sunColor: Vec3;
  sky: Vec3;
  ground: Vec3;
  windowSky: Vec3;
  half: number; // room half-width, used for corner shading
  lights: PointLight[]; // max 4
  glows: Glow[];
  occluders: number[][]; // floor footprints [x0,z0,x1,z1] for soft contact shadows
  /** Patch of sun/moonlight that falls through the window onto the floor. */
  patch: { rect: number[]; wallZ: number; dir: Vec3; color: Vec3 };
  tint: Record<string, { color: string; glow: number }>;
}

export function linear(hex: string): Vec3 {
  return [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2)) as Vec3;
}

const VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
uniform mat4 uModel, uViewProj, uLightViewProj;
out vec3 vPos, vNormal, vLocal;
out vec4 vShadow;
void main(){
  vec4 w = uModel * vec4(aPos, 1.0);
  vPos = w.xyz;
  vLocal = aPos;
  vNormal = mat3(uModel) * aNormal;
  vShadow = uLightViewProj * vec4(w.xyz + normalize(vNormal) * 0.025, 1.0);
  gl_Position = uViewProj * w;
}`;

const FS = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vPos, vNormal, vLocal;
in vec4 vShadow;
uniform vec3 uColor, uSunDir, uSunColor, uSky, uGround;
uniform float uGlow;
uniform int uPattern;
uniform vec3 uLightPos[4], uLightColor[4];
uniform float uLightRadius[4];
uniform vec4 uOcc[16];
uniform int uOccCount;
uniform vec4 uPatchRect;
uniform vec3 uPatchDir, uPatchColor;
uniform float uPatchZ, uHalf;
uniform sampler2DShadow uShadowMap;
out vec4 outColor;

float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+1.0), f.x), f.y);
}

void main(){
  vec3 n = normalize(vNormal);
  vec3 base = uColor;
  if (uPattern == 1) { // old floor planks
    float row = floor(vPos.x / 0.34);
    float z = vPos.z / 1.5 + hash(vec2(row, 3.0));
    float tone = hash(vec2(row, floor(z)));
    base *= 0.78 + tone * 0.38;
    base *= 0.9 + 0.2 * noise(vec2(vPos.x * 38.0, vPos.z * 3.0));
    float gap = min(fract(vPos.x / 0.34) * 0.34, fract(z) * 1.5);
    base *= mix(0.45, 1.0, smoothstep(0.004, 0.018, gap));
  } else if (uPattern == 2) { // aged plaster
    vec2 p = vec2(vPos.x + vPos.z, vPos.y);
    base *= 0.92 + 0.1 * noise(p * 2.3) + 0.05 * noise(p * 21.0);
    base *= 1.0 - 0.22 * smoothstep(0.62, 0.9, noise(p * 1.1 + 7.0)) * (1.0 - smoothstep(0.0, 1.6, vPos.y));
  } else if (uPattern == 3) { // plaid blanket
    vec2 c = floor((vLocal.xz + 10.0) / 0.3);
    float a = mod(c.x, 2.0), b = mod(c.y, 2.0);
    base *= 1.0 - 0.18 * (a + b) + 0.06 * noise(vPos.xz * 40.0);
  } else if (uPattern == 4) { // wood grain
    base *= 0.85 + 0.25 * noise(vec2((vPos.x + vPos.z) * 4.0, vPos.y * 40.0 + vPos.z * 25.0));
  } else if (uPattern == 5) { // view outside the window
    float t = clamp(vLocal.y + 0.5, 0.0, 1.0);
    base *= 0.65 + 0.7 * t;
  }

  vec3 sc = vShadow.xyz / vShadow.w * 0.5 + 0.5;
  float lit = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++)
    lit += texture(uShadowMap, vec3(sc.xy + vec2(x, y) * 0.0014, sc.z - 0.0015));
  lit /= 9.0;

  vec3 light = mix(uGround, uSky, n.y * 0.5 + 0.5);
  light *= 1.0 - 0.1 * abs(n.x); // separate the two visible faces
  light += uSunColor * max(dot(n, uSunDir), 0.0) * lit;
  for (int i = 0; i < 4; i++) {
    vec3 d = uLightPos[i] - vPos;
    float dist = length(d);
    float fall = clamp(1.0 - dist / uLightRadius[i], 0.0, 1.0);
    float wrap = max(dot(n, d / max(dist, 0.001)) * 0.75 + 0.25, 0.0);
    light += uLightColor[i] * wrap * fall * fall;
  }

  // ambient occlusion: floor near furniture, walls near corners and floor
  float ao = 1.0;
  if (vPos.y < 0.03 && n.y > 0.5) {
    for (int i = 0; i < 16; i++) {
      if (i >= uOccCount) break;
      vec2 d = max(max(uOcc[i].xy - vPos.xz, vPos.xz - uOcc[i].zw), 0.0);
      ao *= mix(0.55, 1.0, smoothstep(0.0, 0.32, length(d)));
    }
    ao *= mix(0.65, 1.0, smoothstep(0.0, 0.7, min(vPos.x + uHalf, vPos.z + uHalf)));
  } else if (uPattern == 2) {
    ao *= mix(0.68, 1.0, smoothstep(0.0, 0.6, vPos.y));
    ao *= mix(0.68, 1.0, smoothstep(0.0, 0.9, abs(n.x) > 0.5 ? vPos.z + uHalf : vPos.x + uHalf));
  }
  light *= ao;

  if (n.y > 0.5 && vPos.y < 0.06 && uPatchDir.z > 0.05) {
    float t = (vPos.z - uPatchZ) / uPatchDir.z;
    vec3 h = vPos + uPatchDir * t;
    float e = 0.04 + t * 0.02;
    float m = smoothstep(uPatchRect.x - e, uPatchRect.x + e, h.x) * (1.0 - smoothstep(uPatchRect.z - e, uPatchRect.z + e, h.x))
            * smoothstep(uPatchRect.y - e, uPatchRect.y + e, h.y) * (1.0 - smoothstep(uPatchRect.w - e, uPatchRect.w + e, h.y));
    float cx = (uPatchRect.x + uPatchRect.z) * 0.5, cy = (uPatchRect.y + uPatchRect.w) * 0.5;
    m *= smoothstep(0.015, 0.045, abs(h.x - cx)) * smoothstep(0.015, 0.045, abs(h.y - cy));
    light += uPatchColor * m * mix(0.35, 1.0, lit);
  }

  vec3 col = mix(base * light, base, uGlow);
  col = col / (1.0 + col * 0.18) * 1.12; // gentle highlight roll-off
  outColor = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
}`;

const DEPTH_VS = `#version 300 es
layout(location=0) in vec3 aPos;
uniform mat4 uModel, uViewProj;
void main(){ gl_Position = uViewProj * uModel * vec4(aPos, 1.0); }`;
const DEPTH_FS = `#version 300 es
precision mediump float;
void main(){}`;

const GLOW_VS = `#version 300 es
uniform mat4 uViewProj;
uniform vec3 uCenter, uRight, uUp;
uniform float uSize;
out vec2 vUv;
void main(){
  vUv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  gl_Position = uViewProj * vec4(uCenter + (uRight * vUv.x + uUp * vUv.y) * uSize, 1.0);
}`;
const GLOW_FS = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform vec3 uColor;
out vec4 outColor;
void main(){
  float a = max(1.0 - length(vUv), 0.0);
  outColor = vec4(uColor * a * a, 1.0);
}`;

const SHADOW_SIZE = 2048;

export class Renderer {
  private gl: WebGL2RenderingContext;
  private meshes = new Map<string, { vao: WebGLVertexArrayObject; count: number }>();
  private main; private depth; private glow;
  private shadowTex: WebGLTexture;
  private fbo: WebGLFramebuffer;
  private viewProj: Mat4 = new Float32Array(16);
  private basis = lookAt([1, 1, 1], [0, 0, 0]);
  private bounds = { l: -5, r: 5, b: -5, t: 5 };

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, preserveDrawingBuffer: false });
    if (!gl) throw new Error('อุปกรณ์นี้ไม่รองรับ WebGL2');
    this.gl = gl;
    this.main = this.program(VS, FS);
    this.depth = this.program(DEPTH_VS, DEPTH_FS);
    this.glow = this.program(GLOW_VS, GLOW_FS);

    this.shadowTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  private program(vs: string, fs: string) {
    const gl = this.gl;
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader error');
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link error');
    const cache = new Map<string, WebGLUniformLocation | null>();
    const u = (name: string) => {
      if (!cache.has(name)) cache.set(name, gl.getUniformLocation(p, name));
      return cache.get(name)!;
    };
    return { p, u };
  }

  private mesh(shape: Shape) {
    const key = JSON.stringify(shape);
    let m = this.meshes.get(key);
    if (!m) {
      const gl = this.gl;
      const { data, index } = buildMesh(shape);
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      m = { vao, count: index.length };
      this.meshes.set(key, m);
    }
    return m;
  }

  /**
   * Isometric camera that fits `points` into the canvas, leaving room
   * (in CSS pixels) for the HUD at the top and bottom.
   */
  fit(points: Vec3[], insetTop: number, insetBottom: number) {
    const cssW = this.canvas.clientWidth || 1, cssH = this.canvas.clientHeight || 1;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);

    this.basis = lookAt([12, 10, 12], [0, 0, 0]);
    const xs: number[] = [], ys: number[] = [];
    for (const p of points) {
      const q = sub(p, [12, 10, 12]);
      xs.push(dot(q, this.basis.right));
      ys.push(dot(q, this.basis.up));
    }
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const usableH = Math.max(cssH - insetTop - insetBottom, 100);
    const unit = Math.min((cssW - 12) / (maxX - minX), usableH / (maxY - minY)); // px per world unit
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2 + (insetTop - insetBottom) / 2 / unit;
    this.bounds = { l: cx - cssW / 2 / unit, r: cx + cssW / 2 / unit, b: cy - cssH / 2 / unit, t: cy + cssH / 2 / unit };
    const { l, r, b, t } = this.bounds;
    this.viewProj = multiply(ortho(l, r, b, t, 0.1, 60), this.basis.view);
  }

  /** World position -> CSS pixel on the canvas. */
  project(p: Vec3): [number, number] {
    const m = this.viewProj;
    const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
    const y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
    return [((x + 1) / 2) * this.canvas.clientWidth, ((1 - y) / 2) * this.canvas.clientHeight];
  }

  /** CSS pixel -> world ray (all rays are parallel in isometric view). */
  ray(px: number, py: number): { origin: Vec3; dir: Vec3 } {
    const { l, r, b, t } = this.bounds;
    const x = l + (px / this.canvas.clientWidth) * (r - l);
    const y = t - (py / this.canvas.clientHeight) * (t - b);
    const origin = add([12, 10, 12], add(scale(this.basis.right, x), scale(this.basis.up, y)));
    return { origin, dir: scale(this.basis.back, -1) };
  }

  render(roots: Node[], env: Environment) {
    const gl = this.gl;
    const list: { part: Part; model: Mat4 }[] = [];
    const walk = (n: Node, parent: Mat4 | null) => {
      if (!n.visible) return;
      const local = transform(n.pos, n.rot);
      const m = parent ? multiply(parent, local) : local;
      for (const part of n.parts) list.push({ part, model: multiply(m, transform(part.pos, part.rot)) });
      n.children.forEach((c) => walk(c, m));
    };
    roots.forEach((n) => walk(n, null));

    const sunDir = normalize(env.sunDir);
    const eye = scale(sunDir, 15);
    const lightVP = multiply(ortho(-6, 6, -6, 6, 1, 30), lookAt(eye, [0, 0, 0]).view);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.depth.p);
    gl.uniformMatrix4fv(this.depth.u('uViewProj'), false, lightVP);
    for (const { part, model } of list) {
      if (part.shadow === false) continue;
      const m = this.mesh(part.shape);
      gl.bindVertexArray(m.vao);
      gl.uniformMatrix4fv(this.depth.u('uModel'), false, model);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const u = this.main.u;
    gl.useProgram(this.main.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.uniform1i(u('uShadowMap'), 0);
    gl.uniformMatrix4fv(u('uViewProj'), false, this.viewProj);
    gl.uniformMatrix4fv(u('uLightViewProj'), false, lightVP);
    gl.uniform3fv(u('uSunDir'), sunDir);
    gl.uniform3fv(u('uSunColor'), env.sunColor);
    gl.uniform3fv(u('uSky'), env.sky);
    gl.uniform3fv(u('uGround'), env.ground);
    for (let i = 0; i < 4; i++) {
      const l = env.lights[i];
      gl.uniform3fv(u(`uLightPos[${i}]`), l?.pos ?? [0, 0, 0]);
      gl.uniform3fv(u(`uLightColor[${i}]`), l?.color ?? [0, 0, 0]);
      gl.uniform1f(u(`uLightRadius[${i}]`), l?.radius ?? 1);
    }
    const occ = env.occluders.slice(0, 16);
    gl.uniform1i(u('uOccCount'), occ.length);
    if (occ.length) gl.uniform4fv(u('uOcc[0]'), occ.flat());
    gl.uniform1f(u('uHalf'), env.half);
    gl.uniform4fv(u('uPatchRect'), env.patch.rect);
    gl.uniform1f(u('uPatchZ'), env.patch.wallZ);
    gl.uniform3fv(u('uPatchDir'), normalize(env.patch.dir));
    gl.uniform3fv(u('uPatchColor'), env.patch.color);

    for (const { part, model } of list) {
      const tint = part.tag ? env.tint[part.tag] : undefined;
      const color = part.tag === 'sky' ? env.windowSky : linear(tint?.color ?? part.color);
      const m = this.mesh(part.shape);
      gl.bindVertexArray(m.vao);
      gl.uniformMatrix4fv(u('uModel'), false, model);
      gl.uniform3fv(u('uColor'), color);
      gl.uniform1f(u('uGlow'), tint?.glow ?? part.glow ?? 0);
      gl.uniform1i(u('uPattern'), part.pattern ?? 0);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    }

    gl.bindVertexArray(null);
    gl.useProgram(this.glow.p);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.uniformMatrix4fv(this.glow.u('uViewProj'), false, this.viewProj);
    gl.uniform3fv(this.glow.u('uRight'), this.basis.right);
    gl.uniform3fv(this.glow.u('uUp'), this.basis.up);
    for (const g of env.glows) {
      // nudge toward the camera so the halo is not cut by its own lamp
      gl.uniform3fv(this.glow.u('uCenter'), add(g.pos, scale(this.basis.back, 0.35)));
      gl.uniform3fv(this.glow.u('uColor'), g.color);
      gl.uniform1f(this.glow.u('uSize'), g.size);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.BLEND);
    gl.depthMask(true);
  }
}
