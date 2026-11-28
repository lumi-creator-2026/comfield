import * as THREE from 'three';
import type { Product } from '@/data/products';
import type { Quality } from '@/lib/store';

/* ─────────────────────────────── Verre ─────────────────────────────── */

/**
 * Coque de verre « reflets » : noire et en mélange additif, elle n'ajoute que
 * les reflets spéculaires et l'effet de Fresnel (bords lumineux), comme un vrai
 * verre poli, tout en laissant voir le liquide transmissif derrière elle.
 * Utilisée en qualité moyenne, et comme repli du verre réfractant (qualité haute).
 */
export function createGlass(product: Product, quality: Quality, _opts: { tint?: string } = {}) {
  if (quality === 'low') {
    const m = new THREE.MeshPhysicalMaterial({
      color: product.verreTeinte ? product.couleurVerre : '#ffffff',
      transparent: true,
      opacity: product.verreTeinte ? 0.92 : 0.22,
      roughness: 0.05,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      ior: 1.5,
      specularIntensity: 1,
      envMapIntensity: 1.4,
      depthWrite: false,
    });
    m.userData.baseEnv = 1.4;
    return m;
  }
  const m = new THREE.MeshPhysicalMaterial({
    color: '#000000',
    roughness: 0.03,
    metalness: 0,
    ior: 1.5,
    specularIntensity: 1,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    envMapIntensity: 2.2,
  });
  m.userData.baseEnv = 2.2;
  return m;
}

/** Réglages du verre réfractant (MeshTransmissionMaterial, qualité haute). */
export const GLASS_MTM = {
  thickness: 0.4,
  roughness: 0.015,
  ior: 1.5,
  chromaticAberration: 0.03,
  anisotropicBlur: 0,
  distortion: 0,
  clearcoat: 1,
  clearcoatRoughness: 0.03,
  samples: 4,
  envMapIntensity: 1.35,
  attenuationDistance: 6,
  attenuationColor: '#fff8ee',
  color: '#ffffff',
  specularIntensity: 1,
} as const;

/* ─────────────────────────────── Or ─────────────────────────────── */

export function createGold(opts: { flat?: boolean; roughness?: number; color?: string } = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: opts.color ?? '#D4AF37',
    metalness: 1,
    roughness: opts.roughness ?? 0.25,
    flatShading: opts.flat ?? false,
    envMapIntensity: 1.3,
  });
  m.userData.baseEnv = 1.3;
  return m;
}

export function createLacquer(color = '#0b0a09', roughness = 0.12) {
  const m = new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness: 0.1,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.2,
  });
  m.userData.baseEnv = 1.2;
  return m;
}

/* ─────────────────────────────── Velours ─────────────────────────────── */

let fibre: THREE.Texture | null = null;
/** Micro-relief de fibres (carte de normales générée une fois). */
function velvetFibre() {
  if (fibre || typeof document === 'undefined') return fibre;
  const N = 256;
  const h = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) h[i] = Math.random();
  // léger flou pour des fibres douces
  const b = new Float32Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let s2 = 0;
      for (let k = -1; k <= 1; k++) s2 += h[((y + k + N) % N) * N + x] + h[y * N + ((x + k + N) % N)];
      b[y * N + x] = s2 / 6;
    }
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = b[y * N + ((x + 1) % N)] - b[y * N + ((x - 1 + N) % N)];
      const dy = b[((y + 1) % N) * N + x] - b[((y - 1 + N) % N) * N + x];
      const nx = -dx * 2;
      const ny = -dy * 2;
      const l = Math.hypot(nx, ny, 1);
      const i = (y * N + x) * 4;
      img.data[i] = ((nx / l) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((ny / l) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  fibre = new THREE.CanvasTexture(c);
  fibre.wrapS = fibre.wrapT = THREE.RepeatWrapping;
  fibre.repeat.set(10, 6);
  fibre.anisotropy = 4;
  return fibre;
}

export function createVelvet(color: string) {
  const base = new THREE.Color(color);
  const sheen = base.clone().lerp(new THREE.Color('#ffffff'), 0.5);
  const m = new THREE.MeshPhysicalMaterial({
    color: base.clone().multiplyScalar(0.86),
    roughness: 0.92,
    metalness: 0,
    sheen: 1,
    sheenRoughness: 0.55,
    sheenColor: sheen,
    normalMap: velvetFibre(),
    normalScale: new THREE.Vector2(0.35, 0.35),
    envMapIntensity: 0.8,
  });
  m.userData.baseEnv = 0.8;
  return m;
}

/* ─────────────────────────────── Liquide ─────────────────────────────── */

export interface LiquidUniforms {
  uTime: { value: number };
  uSlosh: { value: number };
  uTilt: { value: THREE.Vector2 };
  uTop: { value: number };
  uHalf: { value: THREE.Vector2 };
  uRound: { value: number };
  uGlow: { value: THREE.Color };
}

/**
 * Jus du parfum : mesh intérieur séparé, surface animée par un shader de vague
 * (amplitude pilotée par la vitesse de rotation) et léger ménisque sur les bords.
 */
export function createLiquid(color: string, top: number, half: [number, number], round = false, quality: Quality = 'high', depth = 0.35) {
  const uniforms: LiquidUniforms = {
    uGlow: { value: new THREE.Color(color).lerp(new THREE.Color('#ffd9a0'), 0.35) },
    uTime: { value: 0 },
    uSlosh: { value: 0 },
    uTilt: { value: new THREE.Vector2() },
    uTop: { value: top },
    uHalf: { value: new THREE.Vector2(half[0], half[1]) },
    uRound: { value: round ? 1 : 0 },
  };
  const c = new THREE.Color(color);
  // Qualité moyenne/haute : vrai liquide transmissif. La couleur traversée suit
  // la loi de Beer-Lambert : épaisseur = distance d'atténuation → teinte exacte du jus.
  const m =
    quality === 'low'
      ? new THREE.MeshPhysicalMaterial({
          color: c,
          roughness: 0.08,
          metalness: 0,
          clearcoat: 1,
          clearcoatRoughness: 0.05,
          emissive: c.clone().multiplyScalar(0.18),
          envMapIntensity: 1,
        })
      : new THREE.MeshPhysicalMaterial({
          color: '#ffffff',
          transmission: 1,
          thickness: depth,
          attenuationColor: c,
          attenuationDistance: depth,
          roughness: 0,
          metalness: 0,
          ior: 1.36,
          specularIntensity: 1,
          envMapIntensity: 1,
        });
  m.userData.baseEnv = 1;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform float uTime;
        uniform float uSlosh;
        uniform vec2 uTilt;
        uniform float uTop;
        uniform vec2 uHalf;
        uniform float uRound;
        float liquidHeight(vec2 p) {
          float w = sin(p.x * 9.0 + uTime * 5.2) * 0.6 + sin(p.y * 11.0 - uTime * 4.1 + 1.3) * 0.4
                  + sin((p.x + p.y) * 17.0 + uTime * 7.3) * 0.15;
          float edge = uRound > 0.5 ? (uHalf.x - length(p)) : min(uHalf.x - abs(p.x), uHalf.y - abs(p.y));
          float meniscus = 0.014 * (1.0 - smoothstep(0.0, 0.07, edge));
          return w * uSlosh * 0.03 + dot(p, uTilt) + meniscus;
        }`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        /* glsl */ `#include <beginnormal_vertex>
        if (position.y > uTop - 0.0005 && normal.y > 0.5) {
          float e = 0.01;
          float dx = (liquidHeight(position.xz + vec2(e, 0.0)) - liquidHeight(position.xz - vec2(e, 0.0))) / (2.0 * e);
          float dz = (liquidHeight(position.xz + vec2(0.0, e)) - liquidHeight(position.xz - vec2(0.0, e))) / (2.0 * e);
          objectNormal = normalize(vec3(-dx, 1.0, -dz));
        }`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vLiquidPos = position;
        if (position.y > uTop - 0.0005) transformed.y += liquidHeight(position.xz);`,
      )
      .replace('#include <common>', '#include <common>\nvarying vec3 vLiquidPos;');
    // Ombrage « photographique » du jus : plus dense sur les bords et en haut,
    // lumineux au cœur et vers la base, là où la lumière traverse le verre épais.
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vLiquidPos;
        uniform float uTop;
        uniform vec2 uHalf;
        uniform float uRound;
        uniform vec3 uGlow;`,
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        {
          float side = uRound > 0.5
            ? length(vLiquidPos.xz) / max(uHalf.x, 0.001)
            : max(abs(vLiquidPos.x) / max(uHalf.x, 0.001), abs(vLiquidPos.z) / max(uHalf.y, 0.001) * 0.6);
          float h = clamp(vLiquidPos.y / max(uTop, 0.001), 0.0, 1.0);
          float edge = 1.0 - 0.42 * pow(clamp(side, 0.0, 1.0), 2.4);
          float vertical = mix(1.18, 0.78, smoothstep(0.05, 1.0, h));
          outgoingLight *= edge * vertical;
          float core = (1.0 - smoothstep(0.0, 0.85, side)) * (1.0 - smoothstep(0.0, 0.55, h));
          outgoingLight += uGlow * core * 0.22;
        }
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'scent-liquid';
  return { material: m, uniforms };
}

/* ─────────────────────────────── Marbre Calacatta ─────────────────────────────── */

const NOISE_GLSL = /* glsl */ `
vec3 mPermute(vec3 x){ return mod(((x*34.0)+1.0)*x, 289.0); }
vec4 mPermute4(vec4 x){ return mod(((x*34.0)+1.0)*x, 289.0); }
vec4 mTaylor(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod(i, 289.0);
  vec4 p = mPermute4(mPermute4(mPermute4(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 1.0/7.0;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = mTaylor(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
float fbm(vec3 p){
  float f = 0.0; float a = 0.5;
  for (int i = 0; i < MARBLE_OCTAVES; i++){ f += a * snoise(p); p *= 2.03; a *= 0.5; }
  return f;
}
`;

/**
 * Marbre Calacatta procédural : fond ivoire, veines grises diffuses et veines
 * dorées métalliques (métal/rugosité modulés dans le shader PBR standard).
 * Remplaçable par une texture KTX2 (voir README).
 */
export function createMarble(opts: { scale?: number; seed?: number; tone?: string; polish?: number; octaves?: number } = {}) {
  const scale = opts.scale ?? 1;
  const octaves = opts.octaves ?? 5;
  const seed = opts.seed ?? 0;
  const m = new THREE.MeshPhysicalMaterial({
    color: opts.tone ?? '#f4efe6',
    roughness: 0.32,
    metalness: 0,
    clearcoat: opts.polish ?? 0.6,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.85,
  });
  m.userData.baseEnv = 0.85;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uMarbleScale = { value: scale };
    shader.uniforms.uMarbleSeed = { value: seed };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMarblePos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMarblePos = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        #define MARBLE_OCTAVES ${octaves}
        varying vec3 vMarblePos;
        uniform float uMarbleScale;
        uniform float uMarbleSeed;
        float goldVein = 0.0;
        ${NOISE_GLSL}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec3 p = vMarblePos * 0.55 * uMarbleScale + vec3(uMarbleSeed * 13.1);
          float warp = fbm(p * 0.8);
          float v1 = abs(sin((p.x * 0.9 + p.y * 1.6 + p.z * 0.7) + warp * 5.5));
          float grey = 1.0 - smoothstep(0.0, 0.09, v1);
          float soft = 1.0 - smoothstep(0.0, 0.5, v1);
          float v2 = abs(sin((p.x * 1.7 - p.y * 0.6 + p.z * 1.3) * 1.3 + fbm(p * 1.4 + 3.7) * 6.0));
          goldVein = (1.0 - smoothstep(0.0, 0.035, v2)) * smoothstep(-0.15, 0.35, fbm(p * 0.5 + 9.0));
          float cloud = fbm(p * 2.2) * 0.5 + 0.5;
          vec3 base = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.93, 0.91, 0.88), cloud * 0.35);
          base = mix(base, vec3(0.62, 0.6, 0.58), grey * 0.55 + soft * 0.08);
          base = mix(base, vec3(0.86, 0.66, 0.3), goldVein);
          diffuseColor.rgb = base;
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.28, goldVein);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 1.0, goldVein);`,
      );
  };
  m.customProgramCacheKey = () => `scent-marble-${octaves}`;
  return m;
}

/* ─────────────────────── Marbre précalculé (mobile) ─────────────────────── */

let marbleCanvas: HTMLCanvasElement | null = null;

/** Bruit de valeur périodique (raccord parfait quand la texture se répète). */
function periodicNoise(x: number, y: number, period: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const h = (i: number, j: number) => {
    const a = (((i % period) + period) % period) * 374761393 + (((j % period) + period) % period) * 668265263 + seed * 2147483647;
    let t = (a ^ (a >>> 13)) * 1274126177;
    t ^= t >>> 16;
    return (t & 0xffff) / 0xffff;
  };
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = h(xi, yi) + (h(xi + 1, yi) - h(xi, yi)) * sx;
  const b = h(xi, yi + 1) + (h(xi + 1, yi + 1) - h(xi, yi + 1)) * sx;
  return a + (b - a) * sy;
}
function periodicFbm(u: number, v: number, base: number, octaves: number, seed: number) {
  let f = 0;
  let amp = 0.5;
  let p = base;
  for (let o = 0; o < octaves; o++) {
    f += amp * periodicNoise(u * p, v * p, p, seed + o);
    p *= 2;
    amp *= 0.5;
  }
  return f;
}

/**
 * Le même Calacatta veiné d'or, mais peint une fois dans une texture
 * raccordable : quelques microsecondes par pixel au lieu de dizaines de bruits.
 */
function bakeMarble() {
  if (marbleCanvas || typeof document === 'undefined') return marbleCanvas;
  const N = 512;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(N, N);
  const TAU = Math.PI * 2;
  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const warp = periodicFbm(u, v, 4, 4, 1);
      const v1 = Math.abs(Math.sin(TAU * (2 * u + v) + warp * 6));
      const grey = 1 - Math.min(1, v1 / 0.08);
      const soft = 1 - Math.min(1, v1 / 0.45);
      const v2 = Math.abs(Math.sin(TAU * (u - 2 * v) + periodicFbm(u, v, 8, 3, 7) * 7));
      const goldMask = periodicFbm(u, v, 2, 2, 11);
      const gold = (1 - Math.min(1, v2 / 0.03)) * Math.max(0, Math.min(1, (goldMask - 0.45) * 4));
      const cloud = periodicFbm(u, v, 8, 3, 3);
      let r = 244 - cloud * 14;
      let g = 239 - cloud * 16;
      let b = 230 - cloud * 18;
      const gk = grey * 0.5 + soft * 0.07;
      r += (158 - r) * gk;
      g += (153 - g) * gk;
      b += (148 - b) * gk;
      r += (219 - r) * gold;
      g += (168 - g) * gold;
      b += (77 - b) * gold;
      const i = (y * N + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  marbleCanvas = c;
  return c;
}

export function createMarbleLite(opts: { repeat?: [number, number]; tone?: string } = {}) {
  const canvas = bakeMarble();
  const map = canvas ? new THREE.CanvasTexture(canvas) : null;
  if (map) {
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(...(opts.repeat ?? [1, 1]));
    map.anisotropy = 8;
  }
  const m = new THREE.MeshStandardMaterial({
    map,
    color: opts.tone ?? '#ffffff',
    roughness: 0.3,
    metalness: 0,
    envMapIntensity: 0.9,
  });
  m.userData.baseEnv = 0.9;
  m.addEventListener('dispose', () => map?.dispose());
  return m;
}
