import * as THREE from 'three';
import type { Product } from '@/data/products';
import type { Quality } from '@/lib/store';

/* ─────────────────────────────── Verre ─────────────────────────────── */

export function createGlass(product: Product, quality: Quality, opts: { tint?: string } = {}) {
  const teinte = product.verreTeinte;
  const attenuation = new THREE.Color(teinte ? product.couleurVerre : product.couleurJus);
  if (quality === 'low') {
    // Sans transmission : verre transparent classique, beaucoup plus léger.
    const m = new THREE.MeshPhysicalMaterial({
      color: teinte ? product.couleurVerre : '#ffffff',
      transparent: true,
      opacity: teinte ? 0.92 : 0.28,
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
    color: opts.tint ?? (teinte ? new THREE.Color(product.couleurVerre).lerp(new THREE.Color('#ffffff'), 0.25) : '#ffffff'),
    transmission: 1,
    thickness: 1.5,
    roughness: 0.05,
    metalness: 0,
    ior: 1.5,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    attenuationColor: attenuation,
    attenuationDistance: teinte ? 0.35 : 2.6,
    specularIntensity: 1,
    envMapIntensity: 1.25,
  });
  m.userData.baseEnv = 1.25;
  return m;
}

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

export function createVelvet(color: string) {
  const base = new THREE.Color(color);
  const sheen = base.clone().lerp(new THREE.Color('#ffffff'), 0.55);
  const m = new THREE.MeshPhysicalMaterial({
    color: base,
    roughness: 0.82,
    metalness: 0,
    sheen: 1,
    sheenRoughness: 0.6,
    sheenColor: sheen,
    envMapIntensity: 0.9,
  });
  m.userData.baseEnv = 0.9;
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
}

/**
 * Jus du parfum : mesh intérieur séparé, surface animée par un shader de vague
 * (amplitude pilotée par la vitesse de rotation) et léger ménisque sur les bords.
 */
export function createLiquid(color: string, top: number, half: [number, number], round = false) {
  const uniforms: LiquidUniforms = {
    uTime: { value: 0 },
    uSlosh: { value: 0 },
    uTilt: { value: new THREE.Vector2() },
    uTop: { value: top },
    uHalf: { value: new THREE.Vector2(half[0], half[1]) },
    uRound: { value: round ? 1 : 0 },
  };
  const c = new THREE.Color(color);
  const m = new THREE.MeshPhysicalMaterial({
    color: c,
    roughness: 0.08,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    emissive: c.clone().multiplyScalar(0.12),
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
        if (position.y > uTop - 0.0005) transformed.y += liquidHeight(position.xz);`,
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
