/**
 * LA VIE DU SOL — une vraie lande d'altitude, habitée, qui répond à la main.
 *
 *  - Des épicéas, construits branche par branche : un tronc, des étages de
 *    branches qui retombent, couverts d'aiguilles (texture dessinée à
 *    l'ouverture, aucune image téléchargée). À contre-jour, la lumière
 *    traverse les aiguilles. Leurs ombres portées s'allongent sur la lande.
 *  - Des touffes d'herbe (molinie) : chaque brin est éclairé, translucide,
 *    de la couleur exacte du pré où il pousse. Le vent les parcourt en
 *    vagues ; elles se couchent sous la souris puis se relèvent ; un clic
 *    lance une onde de vent.
 *  - Frôlés, les arbres plient et oscillent avant de revenir.
 *  - Des lucioles dans la vallée sombre (elles viennent tourner autour de la
 *    lumière de la souris) ; de jour, des aigrettes que le vent emporte.
 *
 * Tout est éclairé exactement comme le sol (soleil, ombres précalculées,
 * ombres des nuages, brume, perspective atmosphérique).
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearMipmapLinearFilter,
  Mesh,
  Points,
  ShaderMaterial,
  Sphere,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import { GLSL_SKY } from './sky.js';
import { GLSL_NOISE, GLSL_MEADOW } from './nature.js';
import { glslShafts } from './light.js';

/* ───────────────────────── Hasard et bruit (déterministes) ───────────────────────── */

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const sm = (t) => t * t * (3 - 2 * t);
function noise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = sm(x - ix);
  const fy = sm(y - iy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const fbm = (x, y) => noise(x, y) * 0.62 + noise(x * 2.07 + 3.7, y * 2.07 - 1.3) * 0.38;
const sstep = (a, b, x) => sm(Math.min(1, Math.max(0, (x - a) / (b - a))));
const breathe = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
// le calcul est découpé en tranches de 8 ms : l'animation de la page ne saccade jamais
function slicer() {
  let t0 = performance.now();
  return async () => {
    if (performance.now() - t0 < 8) return;
    await breathe();
    t0 = performance.now();
  };
}

// même bruit que la matière du sol (nature.js), pour que chaque touffe ait la couleur de son pré
const fr = (v) => v - Math.floor(v);
function hash12(x, y) {
  let a = fr(x * 0.1031);
  let b = fr(y * 0.1031);
  let c = fr(x * 0.1031);
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  a += d;
  b += d;
  c += d;
  return fr((a + b) * c);
}
function vnoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const ux = sm(x - ix);
  const uy = sm(y - iy);
  const a = hash12(ix, iy);
  const b = hash12(ix + 1, iy);
  const c = hash12(ix, iy + 1);
  const d = hash12(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy - 0.5;
}
function fbm3(x, y) {
  let v = 0;
  let a = 0.5;
  let f = 1;
  for (let i = 0; i < 3; i++) {
    v += a * vnoise(x * f + i * 17.31, y * f + i * 17.31);
    f *= 2.03;
    a *= 0.5;
  }
  return v;
}

/* ───────────────────────── GLSL commun ───────────────────────── */

const COMMON = /* glsl */ `
uniform vec3 uBase;
uniform vec3 uLine;
uniform vec3 uHorizon;
uniform vec3 uSunCol;
uniform vec3 uSunDir;
uniform vec3 uSkySun;
uniform float uGlow;
uniform float uSunInt;
uniform float uAmb;
uniform float uExpo;
uniform float uShMix;
uniform float uTime;
uniform float uLamp;
uniform float uCloud;
uniform float uFog;
uniform float uHaze;
uniform vec3 uLampPos;
uniform vec2 uWindDir;
uniform float uWind;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), u.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), u.x), u.y);
}
// rafales : des vagues qui courent sur la lande dans le sens du vent
float gustAt(vec2 xz) {
  float g = vn(xz * 0.045 - uWindDir * uTime * 0.9) * 0.7 + vn(xz * 0.11 - uWindDir * uTime * 1.7 + 3.1) * 0.3;
  return g * g;
}
float cloudAt(vec2 xz) {
  vec2 cq = xz * 0.012 + uTime * vec2(0.021, 0.009);
  return smoothstep(0.5, 0.78, vn(cq) * 0.7 + vn(cq * 2.3 + 4.1) * 0.3);
}
float driftAt(vec2 xz) {
  return vn(xz * 0.032 + uTime * vec2(0.045, 0.018)) * 0.65 + vn(xz * 0.085 - uTime * vec2(0.025, 0.05)) * 0.35;
}
`;

const fragChunk = (steps) => /* glsl */ `
${GLSL_SKY}
${GLSL_NOISE}
${glslShafts(steps, 340)}
// brume de vallée + perspective atmosphérique : identiques au sol
vec3 atmosphere(vec3 col, vec3 W, float drift) {
  vec3 toCam = cameraPosition - W;
  float dist = length(toCam);
  vec3 rd = -toCam / dist;
  vec3 air = uHorizon + skyGlow(rd, uSkySun, uSunCol, uGlow);
  float b = 0.27;
  float ey = exp(-b * max(W.y, 0.0));
  float layer = abs(rd.y) > 0.01 ? (ey - exp(-b * cameraPosition.y)) / (b * -rd.y) : dist * ey;
  float mist = 1.0 - exp(-max(layer, 0.0) * 0.024 * mix(0.15, 1.8, drift) * uHaze);
  col = mix(col, air, mist * 0.85);
  float fog = 1.0 - exp(-pow(dist * uHaze / uFog, 2.2));
  return mix(col, air, fog) + shafts(W, dist);
}
float lampAt(vec3 W) {
  vec3 dm = W - uLampPos;
  return exp(-dot(dm, dm) / 70.0) * uLamp;
}
// hautes lumières adoucies, comme sur une pellicule (identique au sol)
vec3 filmic(vec3 c) { return c / (1.0 + max(c - vec3(0.75), vec3(0.0)) * 0.9); }
`;

const DITHER = /* glsl */ `gl_FragColor.rgb += (h2(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0;`;

/* ───────────────────────── Aiguilles (texture dessinée) ───────────────────────── */

/**
 * Un rameau d'épicéa vu de dessus : un axe, des rameaux secondaires, et des
 * milliers d'aiguilles. Le canal rouge porte la nuance (aiguilles jeunes plus
 * claires au bout), l'alpha la silhouette.
 */
function needleTexture(size) {
  const W = size;
  const H = size / 2;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const r = rng(31);
  const cy = H / 2;
  const env = (u) => (H * 0.47) * Math.pow(1 - u, 0.55) * Math.min(1, u / 0.06) + 2;
  const needle = (x, y, ang, len, tone) => {
    const v = Math.round(tone * 255);
    g.strokeStyle = `rgb(${v},${v},${v})`;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    g.stroke();
  };
  const twig = (x0, y0, ang, len, depth) => {
    g.lineWidth = Math.max(1, W / 320) * (depth ? 1 : 1.8);
    g.strokeStyle = 'rgb(40,40,40)';
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len);
    g.stroke();
    const step = W / 170;
    g.lineWidth = Math.max(1, W / 210);
    for (let t = 0; t < len; t += step) {
      const k = t / len;
      const x = x0 + Math.cos(ang) * t;
      const y = y0 + Math.sin(ang) * t;
      const nl = (W / 40) * (0.75 + r() * 0.5) * (1 - k * 0.3);
      // les aiguilles jeunes, au bout des rameaux, sont plus claires
      const tone = 0.3 + 0.3 * r() + 0.25 * k * (depth ? 1 : 0.4);
      for (const s of [-1, 1]) needle(x, y, ang + s * (0.75 + r() * 0.5) - 0.25 * s * k, nl, Math.min(1, tone));
      if (r() < 0.5) needle(x, y, ang + (r() - 0.5) * 0.6, nl * 0.7, Math.min(1, tone + 0.1));
    }
  };
  // rameaux secondaires, de part et d'autre de l'axe, dirigés vers l'avant
  for (let u = 0.04; u < 0.94; u += 0.05 + r() * 0.025) {
    const x = u * W;
    const len = env(u) * (0.85 + r() * 0.2);
    for (const s of [-1, 1]) twig(x, cy, s * (0.6 + r() * 0.35), len / Math.sin(0.75), 1);
  }
  twig(2, cy, 0, W * 0.96, 0);
  const t = new CanvasTexture(c);
  t.generateMipmaps = true;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

/* ───────────────────────── Géométries ───────────────────────── */

const rot = (v, k, a) => {
  // rotation de Rodrigues : v autour de l'axe unitaire k
  const c = Math.cos(a);
  const s = Math.sin(a);
  const d = v[0] * k[0] + v[1] * k[1] + v[2] * k[2];
  return [
    v[0] * c + (k[1] * v[2] - k[2] * v[1]) * s + k[0] * d * (1 - c),
    v[1] * c + (k[2] * v[0] - k[0] * v[2]) * s + k[1] * d * (1 - c),
    v[2] * c + (k[0] * v[1] - k[1] * v[0]) * s + k[2] * d * (1 - c),
  ];
};
const norm3 = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Un épicéa de hauteur 1 : tronc effilé, étages de branches qui retombent, rameaux en croix. */
function spruceGeometry({ whorls, per, cross, seed }) {
  const r = rng(seed);
  const P = [];
  const NR = [];
  const UV = [];
  const AH = [];
  const AR = [];
  const AK = [];
  const idx = [];
  const vert = (p, n, u, v, h, rad, kind) => {
    P.push(...p);
    NR.push(...n);
    UV.push(u, v);
    AH.push(h);
    AR.push(rad);
    AK.push(kind);
    return P.length / 3 - 1;
  };
  // tronc
  const sides = 7;
  const ring = [];
  for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    ring.push([vert([cx * 0.016, 0, cz * 0.016], [cx, 0, cz], i / sides, 0, 0, 0, 0), vert([cx * 0.002, 1, cz * 0.002], [cx, 0, cz], i / sides, 1, 1, 0, 0)]);
  }
  for (let i = 0; i < sides; i++) idx.push(ring[i][0], ring[i + 1][0], ring[i + 1][1], ring[i][0], ring[i + 1][1], ring[i][1]);
  // cœur de la couronne : un cône dense (aiguilles serrées près du tronc), invisible derrière les branches
  const cs = 9;
  const core = [];
  for (let i = 0; i <= cs; i++) {
    const a = (i / cs) * Math.PI * 2;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const col = [];
    for (let k = 0; k <= 4; k++) {
      const y = 0.16 + (0.97 - 0.16) * (k / 4);
      const rr = (0.23 * Math.pow(1 - y, 0.95) + 0.01) * 0.62;
      col.push(vert([cx * rr, y - 0.03, cz * rr], norm3([cx, 0.45, cz]), 0.02 + (i / cs) * 0.3, 0.35 + (k / 4) * 0.3, y, 0.45, 2));
    }
    core.push(col);
  }
  for (let i = 0; i < cs; i++) {
    for (let k = 0; k < 4; k++) idx.push(core[i][k], core[i + 1][k], core[i + 1][k + 1], core[i][k], core[i + 1][k + 1], core[i][k + 1]);
  }
  // branches
  const card = (root, dir, side, L, hw) => {
    const n = norm3(cross3(dir, side));
    const nn = n[1] < 0 ? [-n[0], -n[1], -n[2]] : n;
    const tip = [root[0] + dir[0] * L, root[1] + dir[1] * L, root[2] + dir[2] * L];
    const radTip = Math.min(1, Math.hypot(tip[0], tip[2]) / Math.max(0.02, 0.24 * (1 - root[1]) + 0.02));
    const a = vert([root[0] - side[0] * hw * 0.5, root[1] - side[1] * hw * 0.5, root[2] - side[2] * hw * 0.5], nn, 0, 0, root[1], 0.15, 1);
    const b = vert([root[0] + side[0] * hw * 0.5, root[1] + side[1] * hw * 0.5, root[2] + side[2] * hw * 0.5], nn, 0, 1, root[1], 0.15, 1);
    const c = vert([tip[0] + side[0] * hw, tip[1] + side[1] * hw, tip[2] + side[2] * hw], nn, 1, 1, tip[1], radTip, 1);
    const d = vert([tip[0] - side[0] * hw, tip[1] - side[1] * hw, tip[2] - side[2] * hw], nn, 1, 0, tip[1], radTip, 1);
    idx.push(a, b, c, a, c, d);
  };
  for (let w = 0; w < whorls; w++) {
    const y = 0.1 + 0.86 * Math.pow(w / (whorls - 1), 0.9) + (r() - 0.5) * 0.015;
    const crownR = 0.23 * Math.pow(1 - y, 0.95) + 0.018;
    for (let b = 0; b < per; b++) {
      const ang = (b / per) * Math.PI * 2 + w * 2.39996 + (r() - 0.5) * 0.6;
      const L = crownR * (0.8 + r() * 0.35);
      // les branches basses retombent davantage
      const droop = 0.12 + 0.5 * (1 - y) + r() * 0.08;
      const dir = norm3([Math.cos(ang), -droop, Math.sin(ang)]);
      const len = L / Math.cos(Math.atan(droop));
      const side0 = [-Math.sin(ang), 0, Math.cos(ang)];
      const root = [Math.cos(ang) * 0.008, y, Math.sin(ang) * 0.008];
      // trois rameaux en étoile autour de la branche : dense sous tous les angles
      card(root, dir, rot(side0, dir, (r() - 0.5) * 0.5), len, len * 0.62);
      if (cross) {
        card(root, dir, rot(side0, dir, 1.05 + (r() - 0.5) * 0.3), len * 0.95, len * 0.5);
        card(root, dir, rot(side0, dir, -1.05 + (r() - 0.5) * 0.3), len * 0.95, len * 0.5);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(NR), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(UV), 2));
  g.setAttribute('aH', new BufferAttribute(new Float32Array(AH), 1));
  g.setAttribute('aRad', new BufferAttribute(new Float32Array(AR), 1));
  g.setAttribute('aKind', new BufferAttribute(new Float32Array(AK), 1));
  g.setIndex(idx);
  return g;
}

/** Une touffe de molinie : des brins fins et souples, courbés vers l'extérieur. */
function grassClump(blades) {
  const r = rng(7);
  const pos = [];
  const nor = [];
  const t = [];
  const idx = [];
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + r() * 0.9;
    const rad = 0.03 + r() * 0.22;
    const ox = Math.cos(a) * rad;
    const oz = Math.sin(a) * rad;
    const face = a + Math.PI / 2 + (r() - 0.5) * 0.8;
    const fx = Math.cos(face);
    const fz = Math.sin(face);
    const lean = 0.25 + r() * 0.45;
    const lx = Math.cos(a);
    const lz = Math.sin(a);
    const hgt = 0.32 + r() * 0.55;
    const w = 0.03 + r() * 0.022;
    const base = pos.length / 3;
    const levels = [[0, 1], [0.35, 0.9], [0.7, 0.6], [1, 0]];
    for (const [tt, wf] of levels) {
      const cx = ox + lx * lean * tt * tt * hgt;
      const cz = oz + lz * lean * tt * tt * hgt;
      const cy = tt * hgt * (1 - 0.25 * lean * tt);
      // normale de la lame : perpendiculaire à sa largeur, inclinée selon sa courbure
      const nx = lx * (1 - tt * lean);
      const nz = lz * (1 - tt * lean);
      const ny = 0.35 + tt * lean;
      const nl = Math.hypot(nx, ny, nz);
      if (wf > 0) {
        pos.push(cx - fx * w * wf, cy, cz - fz * w * wf, cx + fx * w * wf, cy, cz + fz * w * wf);
        nor.push(nx / nl, ny / nl, nz / nl, nx / nl, ny / nl, nz / nl);
        t.push(tt, tt);
      } else {
        pos.push(cx, cy, cz);
        nor.push(nx / nl, ny / nl, nz / nl);
        t.push(tt);
      }
    }
    idx.push(base, base + 1, base + 3, base, base + 3, base + 2, base + 2, base + 3, base + 5, base + 2, base + 5, base + 4, base + 4, base + 5, base + 6);
  }
  return {
    position: new BufferAttribute(new Float32Array(pos), 3),
    normal: new BufferAttribute(new Float32Array(nor), 3),
    aT: new BufferAttribute(new Float32Array(t), 1),
    index: new BufferAttribute(new Uint16Array(idx), 1),
  };
}

/* ───────────────────────── La vie ───────────────────────── */

export async function makeLife({ land, peak, isMobile, uniforms: TU, keepClear = () => false, close = [] }) {
  const group = new Group();
  const { ground, shadeAt } = land;
  // les rayons de soleil : moins d'échantillons sur l'herbe et les arbres (ils se superposent)
  const FRAG_C = fragChunk(0);
  const yieldNow = slicer();

  // uniformes partagés avec le sol (mêmes objets : tout reste synchrone)
  const shared = {};
  for (const k of ['uBase', 'uLine', 'uHorizon', 'uSunCol', 'uSunDir', 'uSkySun', 'uGlow', 'uSunInt', 'uAmb', 'uExpo', 'uShMix', 'uTime', 'uLamp', 'uCloud', 'uFog', 'uHaze', 'uLampPos', 'uShadowH', 'uVol']) {
    shared[k] = TU[k];
  }
  const windDir = new Vector2(0.82, -0.57).normalize();
  shared.uWindDir = { value: windDir };
  shared.uWind = { value: 0.4 };

  const normalAt = (x, z, out) => {
    const e = 0.6;
    const nx = (ground(x - e, z) - ground(x + e, z)) / (2 * e);
    const nz = (ground(x, z - e) - ground(x, z + e)) / (2 * e);
    const l = Math.hypot(nx, 1, nz);
    return out.set(nx / l, 1 / l, nz / l);
  };
  const nrm = new Vector3();
  const meadowAt = (x, z) => sstep(0.36, 0.6, fbm(x * 0.034 + 5.1, z * 0.034 - 3.3));
  // des forêts en massifs (et des lisières franches), plus denses sur les collines lointaines
  const forestAt = (x, z) => {
    const r = Math.hypot(x, z);
    return Math.min(1, sstep(0.5, 0.62, fbm(x * 0.021 - 7.4, z * 0.021 + 2.2)) + 0.35 * sstep(95, 125, r) * sstep(0.4, 0.55, fbm(x * 0.05, z * 0.05)));
  };

  /* ── Interaction : sillage, poussées, onde ── */
  const trail = Array.from({ length: 8 }, () => new Vector4(999, 999, 3, 0));
  const push = Array.from({ length: 8 }, () => new Vector4(999, 999, -99, 0));
  const ripple = new Vector4(999, 999, 9, 0);
  const rippleT = new Vector4(999, 999, -99, 0);

  /* ── Les clairières (les oiseaux s'y posent ; l'herbe y est rase) ── */
  const rand = rng(1234);
  const clearings = [];
  const cGrid = new Map();
  const key = (x, z) => `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
  for (let k = 0; k < 30000 && clearings.length < 900; k++) {
    const a = rand() * Math.PI * 2;
    const r = 16 + Math.sqrt(rand()) * 100;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    const h = ground(x, z);
    normalAt(x, z, nrm);
    if (nrm.y < 0.9 || h > peak * 0.8 || forestAt(x, z) > 0.12) continue;
    const v = new Vector3(x, h, z);
    clearings.push(v);
    const kk = key(x, z);
    if (!cGrid.has(kk)) cGrid.set(kk, []);
    cGrid.get(kk).push(v);
  }
  const nearClearing = (x, z) => {
    let best = 99;
    const gx = Math.floor(x / 8);
    const gz = Math.floor(z / 8);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const l = cGrid.get(`${gx + i},${gz + j}`);
        if (l) for (const c of l) best = Math.min(best, Math.hypot(c.x - x, c.z - z));
      }
    }
    return best;
  };

  /* ── Les épicéas ── */
  await breathe();
  const trees = [];
  const tr = rng(99);
  const maxTrees = isMobile ? 520 : 1600;
  const tCand = isMobile ? 16000 : 30000;
  const tGrid = new Map();
  const tooClose = (x, z, d) => {
    const gx = Math.floor(x / 4);
    const gz = Math.floor(z / 4);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const l = tGrid.get(`${gx + i},${gz + j}`);
        if (l) for (const t of l) if (Math.hypot(t.x - x, t.z - z) < d) return true;
      }
    }
    return false;
  };
  for (let k = 0; k < tCand && trees.length < maxTrees; k++) {
    if (k % 200 === 0) await yieldNow();
    const a = tr() * Math.PI * 2;
    const r = 13 + Math.sqrt(tr()) * 152;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    const h = ground(x, z);
    normalAt(x, z, nrm);
    const f = forestAt(x, z);
    const base = sstep(0.74, 0.88, nrm.y) * (1 - sstep(peak * 0.62, peak * 0.82, h)) * (nearClearing(x, z) < 5 ? 0 : 1);
    // des massifs, et quelques arbres isolés au milieu de la lande
    const p = base * Math.max(f, 0.035);
    if (tr() >= p) continue;
    const H = (6.5 + 9 * Math.pow(tr(), 0.8)) * (0.75 + 0.25 * f);
    const R = H * 0.23;
    if (tooClose(x, z, 1.6 + R * 0.45)) continue;
    if (keepClear(x, h, z, H, R)) continue;
    const t = { x, y: h - 0.15, z, h: H, r: R, rot: tr() * Math.PI * 2, rnd: tr() };
    trees.push(t);
    const kk = `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
    if (!tGrid.has(kk)) tGrid.set(kk, []);
    tGrid.get(kk).push(t);
  }
  // leurs ombres s'allongent sur la lande (puis chaque arbre lit l'ombre de ses voisins)
  await land.bakeShadows(trees);
  for (const t of trees) {
    const [lo, hi] = shadeAt(t.x, t.z);
    t.lo = lo;
    t.hi = hi;
  }

  const needles = needleTexture(isMobile ? 256 : 512);
  const treeUniforms = {
    ...shared,
    uNeedles: { value: needles },
    uTexSize: { value: new Vector2(needles.image.width, needles.image.height) },
    uPush: { value: push },
    uRippleT: { value: rippleT },
  };
  const treeMat = new ShaderMaterial({
    side: DoubleSide,
    toneMapped: false,
    alphaToCoverage: true,
    uniforms: treeUniforms,
    vertexShader: /* glsl */ `
      ${COMMON}
      attribute float aH;
      attribute float aRad;
      attribute float aKind;
      attribute vec4 aPos;
      attribute vec4 aData;
      uniform vec4 uPush[8];
      uniform vec4 uRippleT;
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vN;
      varying vec3 vOut;
      varying float vH;
      varying float vRad;
      varying float vKind;
      varying float vSh;
      varying float vCloud;
      varying float vDrift;
      varying float vTint;
      void main() {
        float H = aPos.w;
        float wf = 0.85 + 0.3 * fract(aData.y * 13.7);
        vec3 base = aPos.xyz;
        float c = cos(aData.x), sn = sin(aData.x);
        mat2 R = mat2(c, sn, -sn, c);
        vec3 p = position;
        p.xz *= wf;
        p.xz = R * p.xz;
        vec3 n = normal;
        n.xz = R * n.xz;
        // vers l'extérieur de la couronne (éclairage « en volume » du feuillage)
        vOut = normalize(vec3(p.x, 0.0, p.z) / max(length(p.xz), 1e-3) * 0.8 + vec3(0.0, 0.6, 0.0));
        // le vent berce l'arbre ; la main le fait plier, puis il oscille et revient
        vec2 bend = uWindDir * (0.006 + 0.03 * gustAt(base.xz)) * uWind;
        for (int i = 0; i < 8; i++) {
          vec4 pu = uPush[i];
          vec2 d = base.xz - pu.xy;
          float r2 = dot(d, d);
          float age = uTime - pu.z;
          if (age >= 0.0 && age < 6.0) bend += d * inversesqrt(r2 + 0.5) * exp(-r2 / 14.0) * pu.w * exp(-1.3 * age) * sin(5.2 * age + 1.2) * 0.09;
        }
        {
          vec2 d = base.xz - uRippleT.xy;
          float rr = length(d);
          float tp = uTime - uRippleT.z - rr / 14.0;
          if (tp > 0.0 && tp < 6.0) bend += d / max(rr, 0.5) * exp(-1.2 * tp) * sin(5.0 * tp) * uRippleT.w * 0.07 * (1.0 - smoothstep(10.0, 45.0, rr));
        }
        vec3 pw = p * H;
        pw.xz += bend * H * position.y * position.y;
        // les rameaux frémissent
        pw += vec3(sin(uTime * 2.7 + aData.y * 30.0 + position.y * 9.0), 0.0, cos(uTime * 2.3 + aData.y * 20.0 + position.y * 7.0)) * 0.012 * uv.x * H * step(0.5, aKind) * step(aKind, 1.5) * (0.4 + uWind);
        vec3 w = base + pw;
        vN = n;
        vUv = uv;
        vH = aH;
        vRad = aRad;
        vKind = aKind;
        vSh = mix(aData.z, aData.w, uShMix);
        vCloud = cloudAt(base.xz);
        vDrift = driftAt(base.xz);
        vTint = fract(aData.y * 7.31);
        vW = w;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      ${FRAG_C}
      uniform sampler2D uNeedles;
      uniform vec2 uTexSize;
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vN;
      varying vec3 vOut;
      varying float vH;
      varying float vRad;
      varying float vKind;
      varying float vSh;
      varying float vCloud;
      varying float vDrift;
      varying float vTint;
      void main() {
        float a = 1.0;
        float tone = 0.45;
        if (vKind > 0.5 && vKind < 1.5) {
          vec4 tx = texture2D(uNeedles, vUv);
          // au loin, la texture se moyenne : on compense pour garder un feuillage dense
          vec2 sz = vUv * uTexSize;
          float mip = max(0.0, log2(max(length(dFdx(sz)), length(dFdy(sz)))));
          a = tx.a * (1.0 + mip * 0.5);
          // net de près, doux au loin (pas de « poils » quand la texture est réduite)
          float sharp = (a - 0.5) / max(fwidth(a), 1e-4) + 0.5;
          a = mix(sharp, smoothstep(0.22, 0.62, a), smoothstep(0.8, 2.2, mip));
          if (a < 0.02) discard;
          tone = tx.r;
        }
        vec3 rd = normalize(vW - cameraPosition);
        vec3 bark = srgb(vec3(0.25, 0.21, 0.18));
        vec3 needle = mix(srgb(vec3(0.07, 0.1, 0.06)), srgb(vec3(0.2, 0.25, 0.12)), smoothstep(0.2, 0.9, tone)) * (0.85 + 0.3 * vTint);
        float leafy = min(vKind, 1.0);
        vec3 albedo = mix(bark, needle * (vKind > 1.5 ? 0.6 : 1.0), leafy);
        vec3 nf = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 out_ = normalize(vOut);
        vec3 N = normalize(mix(nf, out_, leafy * 0.7));
        float ndl = dot(N, uSunDir);
        float wrap = clamp((ndl + 0.4) / 1.4, 0.0, 1.0);
        // l'intérieur de la couronne, côté opposé au soleil, est dans l'ombre des branches
        float selfSh = mix(0.25, 1.0, smoothstep(-0.25, 0.55, dot(out_, uSunDir)));
        float sun = mix(max(ndl, 0.0), wrap * selfSh, leafy) * vSh * (1.0 - vCloud * uCloud);
        vec3 skyAmb = uHorizon * 1.2 + uSunCol * 0.12 + uBase * 0.2;
        skyAmb = mix(vec3(dot(skyAmb, vec3(0.2126, 0.7152, 0.0722))), skyAmb, 0.45);
        float ao = mix(0.5, mix(0.3, 1.0, vRad), leafy) * mix(0.55, 1.0, vH);
        vec3 col = albedo * (uSunCol * uSunInt * sun + skyAmb * ao * uAmb * 1.6);
        // à contre-jour, la lumière traverse les aiguilles du bord de la couronne
        float back = max(dot(rd, uSkySun), 0.0);
        float edge = pow(1.0 - abs(dot(out_, -rd)), 2.0);
        col += srgb(vec3(0.45, 0.42, 0.16)) * uSunCol * pow(back, 5.0) * vSh * vRad * leafy * uSunInt * 0.4 * edge * (0.4 + tone);
        col = filmic(col * uExpo);
        col += albedo * vec3(1.0, 0.6, 0.32) * lampAt(vW) * 1.1;
        gl_FragColor = vec4(atmosphere(col, vW, vDrift), clamp(a, 0.0, 1.0));
        #include <colorspace_fragment>
        ${DITHER}
      }`,
  });

  // deux niveaux de détail : complet près de la caméra, allégé au loin (réparti à la volée)
  const T = trees.length;
  const makeLod = (geo) => {
    const g = new InstancedBufferGeometry();
    g.setIndex(geo.index);
    for (const k of ['position', 'normal', 'uv', 'aH', 'aRad', 'aKind']) g.setAttribute(k, geo.attributes[k]);
    const aPos = new InstancedBufferAttribute(new Float32Array(T * 4), 4).setUsage(DynamicDrawUsage);
    const aData = new InstancedBufferAttribute(new Float32Array(T * 4), 4).setUsage(DynamicDrawUsage);
    g.setAttribute('aPos', aPos);
    g.setAttribute('aData', aData);
    g.instanceCount = 0;
    const mesh = new Mesh(g, treeMat);
    mesh.frustumCulled = false;
    group.add(mesh);
    return { g, aPos, aData, mesh };
  };
  const nearLod = makeLod(spruceGeometry(isMobile ? { whorls: 14, per: 5, cross: true, seed: 5 } : { whorls: 24, per: 6, cross: true, seed: 5 }));
  const farLod = makeLod(spruceGeometry(isMobile ? { whorls: 8, per: 4, cross: false, seed: 9 } : { whorls: 13, per: 5, cross: true, seed: 9 }));
  let NEAR = isMobile ? 70 : 100;
  const lastPart = new Vector3(1e9, 0, 0);
  const partition = (cam) => {
    let n = 0;
    let f = 0;
    for (const t of trees) {
      const near = Math.hypot(t.x - cam.x, t.y + t.h * 0.5 - cam.y, t.z - cam.z) < NEAR;
      const L = near ? nearLod : farLod;
      const i = near ? n++ : f++;
      L.aPos.array.set([t.x, t.y, t.z, t.h], i * 4);
      L.aData.array.set([t.rot, t.rnd, t.lo, t.hi], i * 4);
    }
    for (const [L, c] of [[nearLod, n], [farLod, f]]) {
      L.g.instanceCount = c;
      L.mesh.visible = c > 0;
      L.aPos.needsUpdate = true;
      L.aData.needsUpdate = true;
    }
    lastPart.copy(cam);
  };

  /* ── L'herbe ── */
  await breathe();
  const RADIUS = 160;
  const CH = isMobile ? 40 : 32;
  const density = isMobile ? 0.7 : 2.3;
  const clump = grassClump(isMobile ? 5 : 7);
  const grassUniforms = {
    ...shared,
    uTrail: { value: trail },
    uRipple: { value: ripple },
    uDensity: { value: 1 },
    uFar: { value: isMobile ? 200 : 180 },
  };
  const grassMat = new ShaderMaterial({
    side: DoubleSide,
    toneMapped: false,
    uniforms: grassUniforms,
    vertexShader: /* glsl */ `
      ${COMMON}
      attribute float aT;
      attribute vec4 aPos;
      attribute vec4 aData;
      attribute vec3 aNrm;
      attribute vec3 aMeadow;
      uniform vec4 uTrail[8];
      uniform vec4 uRipple;
      uniform float uDensity;
      uniform float uFar;
      varying vec3 vW;
      varying vec3 vN;
      varying vec3 vGN;
      varying vec3 vM;
      varying float vT;
      varying float vSh;
      varying float vCloud;
      varying float vDrift;
      varying float vRnd;
      varying float vOcc;
      void main() {
        vec3 base = aPos.xyz;
        // au loin, l'herbe s'éclaircit touffe par touffe (sans clignoter)
        float d = distance(cameraPosition, base);
        float dens = uDensity * mix(1.0, 0.4, smoothstep(50.0, 150.0, d)) * (1.0 - smoothstep(uFar * 0.75, uFar, d));
        float s = aPos.w * clamp((dens - aData.y) / 0.05, 0.0, 1.0);
        float c = cos(aData.x), sn = sin(aData.x);
        mat2 R = mat2(c, sn, -sn, c);
        vec3 p = position;
        p.xz = R * p.xz;
        p *= s;
        vec3 n = normal;
        n.xz = R * n.xz;
        // le vent : des rafales qui courent sur la lande, et chaque touffe qui frémit
        vec2 bend = uWindDir * (0.15 + 1.0 * gustAt(base.xz)) * uWind;
        bend += vec2(sin(uTime * 2.3 + aData.y * 40.0), cos(uTime * 1.9 + aData.y * 29.0)) * 0.06 * (0.4 + uWind);
        // la main : les herbes se couchent sur le passage de la souris, puis se relèvent
        for (int i = 0; i < 8; i++) {
          vec4 tr = uTrail[i];
          vec2 dv = base.xz - tr.xy;
          float r2 = dot(dv, dv);
          bend += dv * inversesqrt(r2 + 0.08) * tr.w * exp(-r2 / tr.z);
        }
        // l'onde du clic
        vec2 dv = base.xz - uRipple.xy;
        float r = length(dv);
        bend += dv / max(r, 0.2) * exp(-pow((r - uRipple.z) / 2.6, 2.0)) * uRipple.w * 1.3;
        float bl = length(bend);
        if (bl > 1.5) { bend *= 1.5 / bl; bl = 1.5; }
        float h = p.y;
        p.xz += bend * h * aT;
        p.y = h / sqrt(1.0 + bl * bl * aT * aT * 0.9);
        vec3 w = base + p;
        vN = normalize(n + vec3(bend.x, 0.0, bend.y) * aT * 0.5);
        vGN = vec3(aNrm.x, sqrt(max(0.0, 1.0 - aNrm.x * aNrm.x - aNrm.y * aNrm.y)), aNrm.y);
        vOcc = aNrm.z;
        vM = aMeadow;
        vT = aT;
        vSh = mix(aData.z, aData.w, uShMix);
        vCloud = cloudAt(base.xz);
        vDrift = driftAt(base.xz);
        vRnd = fract(aData.y * 7.13);
        vW = w;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      ${FRAG_C}
      ${GLSL_MEADOW}
      varying vec3 vW;
      varying vec3 vN;
      varying vec3 vGN;
      varying vec3 vM;
      varying float vT;
      varying float vSh;
      varying float vCloud;
      varying float vDrift;
      varying float vRnd;
      varying float vOcc;
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        // la couleur exacte du pré où pousse la touffe ; pointes plus sèches, base plus sombre
        vec3 meadow = meadowColor(vM.x, vM.y, vM.z);
        vec3 tip = mix(meadow, srgb(vec3(0.8, 0.71, 0.5)), 0.25 + 0.35 * vRnd);
        vec3 albedo = mix(meadow * 0.78, tip, smoothstep(0.0, 1.0, vT)) * (0.85 + 0.3 * fract(vRnd * 5.3));
        vec3 nb = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 N = normalize(mix(nb, vGN, 0.4));
        float ndl = max(dot(N, uSunDir), 0.0);
        float sun = ndl * vSh * (1.0 - vCloud * uCloud);
        vec3 skyAmb = uHorizon * 1.2 + uSunCol * 0.12 + uBase * 0.2;
        skyAmb = mix(vec3(dot(skyAmb, vec3(0.2126, 0.7152, 0.0722))), skyAmb, 0.45);
        float ao = mix(0.55, 1.05, vT) * mix(0.65, 1.0, vOcc);
        vec3 col = albedo * (uSunCol * uSunInt * sun + skyAmb * ao * uAmb * 1.7);
        // la lumière traverse les brins (contre-jour) ; un léger reflet sur les lames
        float back = max(dot(-V, uSkySun), 0.0);
        col += albedo * uSunCol * pow(back, 4.0) * vT * vSh * uSunInt * 0.9;
        vec3 Hh = normalize(uSunDir + V);
        col += uSunCol * pow(max(dot(N, Hh), 0.0), 40.0) * 0.06 * vSh * vT * uSunInt;
        col = filmic(col * uExpo);
        col += albedo * vec3(1.0, 0.6, 0.32) * lampAt(vW) * 1.1;
        gl_FragColor = vec4(atmosphere(col, vW, vDrift), 1.0);
        #include <colorspace_fragment>
        ${DITHER}
      }`,
  });

  const grassP = (x, z, out) => {
    const r = Math.hypot(x, z);
    if (r < 11 || r > RADIUS) return 0;
    const h = ground(x, z);
    normalAt(x, z, out);
    const flat = sstep(0.8, 0.92, out.y);
    const edge = 1 - sstep(RADIUS - 30, RADIUS, r);
    const high = 1 - sstep(peak * 0.75, peak * 0.97, h);
    const glade = sstep(1.6, 3.6, nearClearing(x, z));
    return flat * edge * high * glade * (1 - 0.7 * forestAt(x, z)) * (0.4 + 0.6 * meadowAt(x, z));
  };

  const chunks = [];
  const n = Math.ceil((RADIUS * 2) / CH);
  for (let cj = 0; cj < n; cj++) {
    for (let ci = 0; ci < n; ci++) {
      const x0 = -RADIUS + ci * CH;
      const z0 = -RADIUS + cj * CH;
      const cx = x0 + CH / 2;
      const cz = z0 + CH / 2;
      if (Math.hypot(cx, cz) - CH * 0.71 > RADIUS) continue;
      await yieldNow();
      const list = [];
      // près des points de vue rapprochés, la prairie est plus fournie
      const boostAt = (x, z) => {
        let b = 1;
        if (!isMobile) for (const c of close) b = Math.max(b, 1 + 2.2 * Math.exp(-((x - c.x) ** 2 + (z - c.z) ** 2) / (2 * 34 * 34)));
        return b;
      };
      // le maximum du renfort sur ce carré (au point le plus proche)
      let boost = 1;
      for (const c of close) boost = Math.max(boost, boostAt(Math.min(x0 + CH, Math.max(x0, c.x)), Math.min(z0 + CH, Math.max(z0, c.z))));
      const cand = Math.round(CH * CH * density * boost);
      let ymin = Infinity;
      let ymax = -Infinity;
      for (let k = 0; k < cand; k++) {
        const x = x0 + rand() * CH;
        const z = z0 + rand() * CH;
        const p = grassP(x, z, nrm);
        if (rand() * boost >= p * boostAt(x, z)) continue;
        const y = ground(x, z);
        const [lo, hi, occ] = shadeAt(x, z);
        const m1 = fbm3(x * 0.016, z * 0.016);
        const m2 = fbm3(x * 0.06 + 13.1, z * 0.06 + 13.1);
        const m3 = fbm3(x * 0.42 - 4.7, z * 0.42 - 4.7);
        list.push([x, y, z, (0.8 + rand() * 0.6) * (0.7 + 0.3 * p), rand() * Math.PI * 2, rand(), lo, hi, nrm.x, nrm.z, occ, m1, m2, m3]);
        ymin = Math.min(ymin, y);
        ymax = Math.max(ymax, y);
      }
      if (!list.length) continue;
      list.sort((a, b) => a[5] - b[5]);
      const m = list.length;
      const aPos = new Float32Array(m * 4);
      const aData = new Float32Array(m * 4);
      const aNrm = new Float32Array(m * 3);
      const aMeadow = new Float32Array(m * 3);
      const rnds = new Float32Array(m);
      list.forEach((g, i) => {
        aPos.set([g[0], g[1], g[2], g[3]], i * 4);
        aData.set([g[4], g[5], g[6], g[7]], i * 4);
        aNrm.set([g[8], g[9], g[10]], i * 3);
        aMeadow.set([g[11], g[12], g[13]], i * 3);
        rnds[i] = g[5];
      });
      const geo = new InstancedBufferGeometry();
      geo.setIndex(clump.index);
      geo.setAttribute('position', clump.position);
      geo.setAttribute('normal', clump.normal);
      geo.setAttribute('aT', clump.aT);
      geo.setAttribute('aPos', new InstancedBufferAttribute(aPos, 4));
      geo.setAttribute('aData', new InstancedBufferAttribute(aData, 4));
      geo.setAttribute('aNrm', new InstancedBufferAttribute(aNrm, 3));
      geo.setAttribute('aMeadow', new InstancedBufferAttribute(aMeadow, 3));
      geo.instanceCount = m;
      const cy = (ymin + ymax) / 2;
      geo.boundingSphere = new Sphere(new Vector3(cx, cy, cz), Math.hypot(CH * 0.71, (ymax - ymin) / 2 + 3) + 2);
      const mesh = new Mesh(geo, grassMat);
      group.add(mesh);
      chunks.push({ mesh, geo, cx, cy, cz, r: geo.boundingSphere.radius, rnds, m });
    }
  }

  /* ── Lucioles (la nuit) / aigrettes (le jour) ── */
  const F = isMobile ? 140 : 420;
  const frr = rng(4242);
  const home = new Float32Array(F * 3);
  const fPos = new Float32Array(F * 3);
  const fVel = new Float32Array(F * 3);
  const fGlow = new Float32Array(F);
  const fSeed = new Float32Array(F);
  for (let i = 0; i < F; i++) {
    // la moitié du côté du plan d'ouverture : là où le regard se pose en arrivant
    const a = i % 2 === 0 ? ((10 + frr() * 50) * Math.PI) / 180 : frr() * Math.PI * 2;
    const r = 14 + frr() * (i % 2 === 0 ? 70 : 85);
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    const y = ground(x, z) + 0.6 + frr() * 2.6;
    home.set([x, y, z], i * 3);
    fPos.set([x, y, z], i * 3);
    fSeed[i] = frr();
  }
  const fGeo = new BufferGeometry();
  const fPosAttr = new BufferAttribute(fPos, 3).setUsage(DynamicDrawUsage);
  const fGlowAttr = new BufferAttribute(fGlow, 1).setUsage(DynamicDrawUsage);
  fGeo.setAttribute('position', fPosAttr);
  fGeo.setAttribute('aGlow', fGlowAttr);
  fGeo.setAttribute('aSeed', new BufferAttribute(fSeed, 1));
  const fireUniforms = { uDpr: { value: 1 }, uNight: { value: 1 }, uFog: TU.uFog };
  const fireflies = new Points(
    fGeo,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      premultipliedAlpha: true, // (alpha 0 : ajout pur, ONE + ONE)
      toneMapped: false,
      uniforms: fireUniforms,
      vertexShader: /* glsl */ `
        attribute float aGlow;
        uniform float uDpr;
        uniform float uNight;
        uniform float uFog;
        varying float vA;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float d = -mv.z;
          vA = aGlow * uNight * (1.0 - smoothstep(uFog * 0.35, uFog * 0.8, d));
          gl_PointSize = (3.0 + 8.0 * aGlow) * uDpr * clamp(55.0 / d, 0.7, 3.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float core = exp(-d * d * 9.0);
          float halo = exp(-d * d * 2.2) * 0.35;
          vec3 col = mix(vec3(1.0, 0.62, 0.25), vec3(1.0, 0.95, 0.75), core);
          gl_FragColor = vec4(col * (core + halo) * vA, 0.0);
        }`,
    })
  );
  fireflies.frustumCulled = false;
  const seedUniforms = { uDpr: fireUniforms.uDpr, uDay: { value: 0 }, uFog: TU.uFog };
  const seeds = new Points(
    fGeo,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      uniforms: seedUniforms,
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uDpr;
        uniform float uDay;
        uniform float uFog;
        varying float vA;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float d = -mv.z;
          vA = uDay * (0.45 + 0.55 * aSeed) * (1.0 - smoothstep(uFog * 0.25, uFog * 0.6, d));
          gl_PointSize = (1.6 + 1.6 * aSeed) * uDpr * clamp(40.0 / d, 0.6, 3.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(vec3(1.0, 0.97, 0.92), (1.0 - smoothstep(0.3, 1.0, d)) * vA);
        }`,
    })
  );
  seeds.frustumCulled = false;
  group.add(fireflies, seeds);

  /* ───────────────────────── Interaction ───────────────────────── */

  let head = 0;
  let pushHead = 0;
  const lastTouch = new Vector2(999, 999);
  const lastPush = new Vector2(999, 999);
  let touching = false;
  const touchPt = new Vector3();
  let rustle = 0;
  let rippleAge = 99;
  let now = 0;

  /** La souris frôle le sol : sillage dans l'herbe, arbres poussés. */
  const touch = (p, dt) => {
    touching = true;
    touchPt.copy(p);
    const moved = Math.hypot(p.x - lastTouch.x, p.z - lastTouch.y);
    if (moved > 30) {
      lastTouch.set(p.x, p.z);
      lastPush.set(p.x, p.z);
      return;
    }
    const speed = Math.min(1, moved / Math.max(dt, 1e-3) / 18);
    // le point courant suit la souris ; on en laisse un tous les 0,7 unité (le sillage)
    const cur = trail[head];
    cur.set(p.x, p.z, 3.2, Math.max(cur.w, 0.55 + 0.6 * speed));
    if (Math.hypot(p.x - lastTouch.x, p.z - lastTouch.y) > 0.7) {
      lastTouch.set(p.x, p.z);
      head = (head + 1) % trail.length;
      trail[head].set(p.x, p.z, 3.2, 0.55 + 0.6 * speed);
    }
    // une poussée sur les arbres tous les 2 m parcourus (chaque arbre frôlé plie puis oscille)
    if (Math.hypot(p.x - lastPush.x, p.z - lastPush.y) > 2) {
      lastPush.set(p.x, p.z);
      pushHead = (pushHead + 1) % push.length;
      push[pushHead].set(p.x, p.z, now, 0.5 + 0.8 * speed);
    }
    rustle = Math.max(rustle, speed);
  };

  /** Un clic sur le paysage : une onde de vent part du point touché. */
  const burst = (p) => {
    rippleAge = 0;
    ripple.x = p.x;
    ripple.y = p.z;
    rippleT.set(p.x, p.z, now, 1);
    for (let i = 0; i < F; i++) {
      const dx = fPos[i * 3] - p.x;
      const dy = fPos[i * 3 + 1] - p.y;
      const dz = fPos[i * 3 + 2] - p.z;
      const r = Math.hypot(dx, dy, dz);
      if (r > 16) continue;
      const k = ((1 - r / 16) * 10) / Math.max(r, 0.5);
      fVel[i * 3] += dx * k;
      fVel[i * 3 + 1] += Math.abs(dy) * k + 3 * (1 - r / 16);
      fVel[i * 3 + 2] += dz * k;
    }
  };

  let quality = 1;
  const cam = new Vector3();

  const update = ({ dt, time, camera, wind, night, reduced }) => {
    now = time;
    shared.uWind.value = reduced ? 0.25 : wind;
    for (const t of trail) t.w *= Math.exp(-dt * 1.3);
    rustle *= Math.exp(-dt * (touching ? 2 : 4));
    rippleAge += dt;
    ripple.z = rippleAge * 14;
    ripple.w = rippleAge < 2.6 ? 1 - rippleAge / 2.6 : 0;

    camera.getWorldPosition(cam);
    // arbres : détail complet près de la caméra
    if (cam.distanceTo(lastPart) > 5) partition(cam);

    // herbe : seules les touffes utiles sont envoyées à la carte graphique
    const far = grassUniforms.uFar.value;
    for (const c of chunks) {
      const d = Math.max(0, Math.hypot(cam.x - c.cx, cam.y - c.cy, cam.z - c.cz) - c.r);
      const dens = quality * (1 - 0.6 * sstep(50, 150, d)) * (1 - sstep(far * 0.75, far, d));
      let lo = 0;
      let hi = c.m;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (c.rnds[mid] < dens) lo = mid + 1;
        else hi = mid;
      }
      c.geo.instanceCount = lo;
      c.mesh.visible = lo > 0;
    }
    grassUniforms.uDensity.value = quality;

    // lucioles : elles errent près du sol ; la nuit, la lampe les attire ; le jour, le vent emporte les aigrettes
    const sdt = Math.min(dt, 1 / 30);
    const day = 1 - night;
    for (let i = 0; i < F; i++) {
      const k = i * 3;
      const sd = fSeed[i];
      const tt = time * (0.25 + sd * 0.3) + sd * 50;
      let tx = home[k] + Math.sin(tt) * 2.4 + Math.sin(tt * 0.37 + 2) * 1.6;
      let ty = home[k + 1] + Math.sin(tt * 0.8 + 1) * 0.7;
      let tz = home[k + 2] + Math.cos(tt * 0.9) * 2.4 + Math.cos(tt * 0.41 + 1) * 1.6;
      if (day > 0.5) {
        const drift = ((time * (1.5 + sd) + sd * 40) % 30) - 15;
        tx += windDir.x * drift;
        tz += windDir.y * drift;
        ty += 1.2 + Math.sin(time * 0.6 + sd * 9) * 0.6;
      }
      let ax = (tx - fPos[k]) * 0.9;
      let ay = (ty - fPos[k + 1]) * 0.9;
      let az = (tz - fPos[k + 2]) * 0.9;
      let glow = 0.4 + 0.6 * Math.max(0, Math.sin(time * (1.2 + sd * 2.2) + sd * 30)) ** 6;
      if (touching) {
        const dx = touchPt.x - fPos[k];
        const dy = touchPt.y + 1.4 - fPos[k + 1];
        const dz = touchPt.z - fPos[k + 2];
        const r = Math.hypot(dx, dy, dz) + 1e-3;
        if (r < 18) {
          const w = 1 - r / 18;
          if (night > 0.3) {
            // elles viennent tourner autour de la lumière
            const orbit = 1.6 + sd * 2.2;
            ax += (dx / r) * (r - orbit) * 2.2 * w - (dz / r) * 3.2 * w;
            ay += (dy / r) * (r - orbit) * 2.2 * w;
            az += (dz / r) * (r - orbit) * 2.2 * w + (dx / r) * 3.2 * w;
            glow = Math.max(glow, 0.5 + 0.5 * w);
          } else if (r < 5) {
            ax -= (dx / r) * (5 - r) * 6;
            ay += (5 - r) * 2;
            az -= (dz / r) * (5 - r) * 6;
          }
        }
      }
      const damp = Math.exp(-sdt * 1.6);
      fVel[k] = (fVel[k] + ax * sdt) * damp;
      fVel[k + 1] = (fVel[k + 1] + ay * sdt) * damp;
      fVel[k + 2] = (fVel[k + 2] + az * sdt) * damp;
      fPos[k] += fVel[k] * sdt;
      fPos[k + 1] += fVel[k + 1] * sdt;
      fPos[k + 2] += fVel[k + 2] * sdt;
      const floor = ground(fPos[k], fPos[k + 2]) + 0.25;
      if (fPos[k + 1] < floor) {
        fPos[k + 1] = floor;
        fVel[k + 1] = Math.abs(fVel[k + 1]) * 0.3;
      }
      fGlow[i] += (glow - fGlow[i]) * (1 - Math.exp(-dt * 6));
    }
    fPosAttr.needsUpdate = true;
    fGlowAttr.needsUpdate = true;
    fireUniforms.uNight.value = night > 0.25 ? Math.min(1, (night - 0.25) / 0.4) : 0;
    // pas d'aigrettes au vent : de jour, aucun point flottant qui ressemblerait à des particules
    seedUniforms.uDay.value = 0;
    seeds.visible = false;
    fireflies.visible = night > 0.25;
    touching = false;
  };

  return {
    group,
    clearings,
    trees,
    touch,
    burst,
    update,
    stats: () => ({
      clumps: chunks.reduce((a, c) => a + c.m, 0),
      drawn: chunks.reduce((a, c) => a + c.geo.instanceCount, 0),
      trees: T,
      near: nearLod.g.instanceCount,
      clearings: clearings.length,
    }),
    get rustle() {
      return rustle;
    },
    setDpr(d) {
      fireUniforms.uDpr.value = d;
    },
    /** Qualité adaptative : moins d'herbe (jamais moins de la moitié). */
    lower() {
      if (quality > 0.5) {
        quality = 0.5;
        return true;
      }
      if (NEAR > 0) {
        NEAR = 0;
        lastPart.set(1e9, 0, 0);
        return true;
      }
      return false;
    },
  };
}
