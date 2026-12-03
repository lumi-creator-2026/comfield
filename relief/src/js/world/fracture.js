/**
 * LA FRACTURE — le sol se fend autour du monolithe, puis tombe dans le puits.
 *
 *  - Les éclats sont les cellules de Voronoï du bouchon (germes communs avec
 *    le sol, config.js), découpées par son bord irrégulier. Leur dessus porte
 *    exactement la matière du sol (même shader, position « au repos ») : au
 *    moment de la rupture, rien ne saute. Leurs flancs sont de la terre puis
 *    de la roche, en lits.
 *  - La rupture suit le défilement (b) : chaque éclat cède à son tour. Une fois
 *    détaché, il tombe pour de vrai, en temps réel (pesanteur, rebonds contre
 *    les parois, rotation), jusqu'au fond du puits, où le noyau l'avale. Si l'on
 *    remonte avant qu'il ait cédé, il reprend sa place : le sol se reforme.
 *  - Sous le bouchon : le puits, une paroi de strates qui descend vers une
 *    lueur orange (le noyau, tout au fond).
 *  - Poussière de roche soulevée par la chute (de grandes bouffées douces,
 *    éclairées à contre-jour) et graviers qui tombent dans le vide.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  NormalBlending,
  Points,
  PointLight,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import { H0, plugR } from './config.js';
import { K, wallR, vnoise3 } from './strata.js';
import { CORE_D, CORE_R } from './core.js';
import { state } from '../state.js';

const { clamp, smoothstep } = MathUtils;

const ROCK_NOISE = /* glsl */ `
float rh3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float rn3(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(rh3(i), rh3(i + vec3(1, 0, 0)), f.x), mix(rh3(i + vec3(0, 1, 0)), rh3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(rh3(i + vec3(0, 0, 1)), rh3(i + vec3(1, 0, 1)), f.x), mix(rh3(i + vec3(0, 1, 1)), rh3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;
/** La matière d'une cassure de roche, attachée à l'éclat (elle tourne avec lui) : grain, lits, fissures, relief fin. */
const rockDetail = (sh) => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vLoc;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = position;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vLoc;\n' + ROCK_NOISE)
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        float n1 = rn3(vLoc * 3.1);
        float n2 = rn3(vLoc * 11.0 + 4.0);
        float lits = 0.5 + 0.5 * sin(vLoc.y * 9.0 + rn3(vLoc * 1.3) * 4.0);
        diffuseColor.rgb *= (0.7 + 0.45 * n1 + 0.16 * (n2 - 0.5)) * (0.9 + 0.12 * lits);
        float crk = 1.0 - smoothstep(0.0, 0.03, abs(rn3(vLoc * 1.6 + 9.0) - 0.5));
        diffuseColor.rgb *= 1.0 - crk * 0.5;
      }`
    )
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      {
        float hb = rn3(vLoc * 4.6) * 0.65 + rn3(vLoc * 14.0) * 0.35;
        vec3 dpx = dFdx(-vViewPosition);
        vec3 dpy = dFdy(-vViewPosition);
        float dhx = dFdx(hb);
        float dhy = dFdy(hb);
        vec3 r1 = cross(dpy, normal);
        vec3 r2 = cross(normal, dpx);
        float det = dot(dpx, r1);
        vec3 grd = sign(det) * (dhx * r1 + dhy * r2);
        normal = normalize(abs(det) * normal - grd * 0.22);
      }`
    );
};

const sstep = (a, b, x) => smoothstep(x, a, b);

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Découpe d'un polygone convexe par le demi-plan des points plus proches de a que de b. */
function clipHalf(poly, a, b) {
  const mx = (a[0] + b[0]) / 2;
  const mz = (a[1] + b[1]) / 2;
  const nx = b[0] - a[0];
  const nz = b[1] - a[1];
  const side = (p) => (p[0] - mx) * nx + (p[1] - mz) * nz; // < 0 : côté a
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const sp = side(p);
    const sq = side(q);
    if (sp <= 0) out.push(p);
    if (sp * sq < 0) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

/**
 * Cellule de Voronoï du germe i, intersectée avec le bouchon (non convexe,
 * mais étoilé autour du centre) : on découpe un grand carré par les
 * bissectrices, puis on remplace la partie hors du bouchon par son bord.
 */
function cell(seeds, i) {
  let poly = [
    [-30, -30],
    [30, -30],
    [30, 30],
    [-30, 30],
  ];
  for (let j = 0; j < seeds.length; j++) if (j !== i) poly = clipHalf(poly, seeds[i], seeds[j]);
  // échantillonne le contour finement, puis ramène chaque point dans le bouchon
  const dense = [];
  for (let k = 0; k < poly.length; k++) {
    const p = poly[k];
    const q = poly[(k + 1) % poly.length];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const n = Math.max(1, Math.ceil(L / 0.35));
    for (let s = 0; s < n; s++) dense.push([p[0] + ((q[0] - p[0]) * s) / n, p[1] + ((q[1] - p[1]) * s) / n]);
  }
  const out = dense.map(([x, z]) => {
    const a = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    const R = plugR(a);
    return r > R ? [(x / r) * R, (z / r) * R] : [x, z];
  });
  // retire les doublons consécutifs (les points ramenés sur le bord se superposent)
  return out.filter((p, k) => {
    const q = out[(k + 1) % out.length];
    return Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.02;
  });
}

export function makeFracture({ land, isMobile, uniforms: TU }) {
  const group = new Group();
  const seeds = land.seeds.map((v) => [v.x, v.y]);
  const rnd = rng(77);

  /* ── Matières ── */
  // le dessus : la matière du sol, attachée à sa position d'origine
  const topMat = new ShaderMaterial({
    vertexShader: land.material.vertexShader,
    fragmentShader: land.material.fragmentShader,
    uniforms: land.material.uniforms,
    defines: { SHARD: 1 },
    toneMapped: false,
  });
  // les flancs : terre humide et racines en haut, roche litée dessous ; la chaleur du fond les rougit
  const sideMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: true });
  sideMat.onBeforeCompile = rockDetail;
  sideMat.customProgramCacheKey = () => 'relief-shard-rock';

  /* ── Les éclats ── */
  const shards = [];
  for (let i = 0; i < seeds.length; i++) {
    const poly = cell(seeds, i);
    if (poly.length < 3) continue;
    let cx = 0;
    let cz = 0;
    for (const [x, z] of poly) {
      cx += x;
      cz += z;
    }
    cx /= poly.length;
    cz /= poly.length;
    const cy = land.ground(cx, cz);
    const depth = 1.6 + rnd() * 1.6;

    // dessus : éventail depuis le centre, avec un anneau intermédiaire (suit les ondulations du sol)
    const pos = [];
    const rest = [];
    const nrm = [];
    const hgt = [];
    const occ = [];
    const shLo = [];
    const shHi = [];
    const sides = [];
    const sideCol = [];
    const addTop = (x, z) => {
      const y = land.ground(x, z);
      pos.push(x - cx, y - cy, z - cz);
      rest.push(x, y, z);
      const e = 0.5;
      const nx = (land.ground(x - e, z) - land.ground(x + e, z)) / (2 * e);
      const nz = (land.ground(x, z - e) - land.ground(x, z + e)) / (2 * e);
      const l = Math.hypot(nx, 1, nz);
      nrm.push(nx / l, 1 / l, nz / l);
      hgt.push(y);
      const [lo, hi, oc] = land.shadeAt(x, z);
      shLo.push(lo);
      shHi.push(hi);
      occ.push(oc);
    };
    const n = poly.length;
    addTop(cx, cz);
    for (const [x, z] of poly) addTop(cx + (x - cx) * 0.55, cz + (z - cz) * 0.55);
    for (const [x, z] of poly) addTop(x, z);
    const idx = [];
    for (let k = 0; k < n; k++) {
      const k2 = (k + 1) % n;
      idx.push(0, 1 + k2, 1 + k);
      const a = 1 + k;
      const b = 1 + k2;
      const c = 1 + n + k;
      const d = 1 + n + k2;
      idx.push(a, b, c, b, d, c);
    }
    const top = new BufferGeometry();
    top.setAttribute('position', new Float32BufferAttribute(pos, 3));
    top.setAttribute('normal', new Float32BufferAttribute(nrm, 3));
    top.setAttribute('aRest', new Float32BufferAttribute(rest, 3));
    top.setAttribute('aHeight', new Float32BufferAttribute(hgt, 1));
    top.setAttribute('aOcc', new Float32BufferAttribute(occ, 1));
    top.setAttribute('aShLo', new Float32BufferAttribute(shLo, 1));
    top.setAttribute('aShHi', new Float32BufferAttribute(shHi, 1));
    top.setIndex(idx);

    // flancs et dessous : un bloc de terre et de roche, au fond irrégulier
    const soil = new Color('#3a2516');
    const rock = new Color('#6b4b36');
    const deep = new Color('#2a1a12');
    const tmpC = new Color();
    const bottomY = [];
    for (let k = 0; k < n; k++) bottomY.push(-depth * (0.75 + 0.5 * rnd()));
    const VV = 5;
    const vert = (x, z, yt, yb, v) => {
      // la cassure bombe ou se creuse vers le milieu du flanc (jamais au bord : il colle au dessus et au dessous)
      const y = yt + (yb - yt) * v;
      const d = (vnoise3(x * 1.3 + i * 7.1, y * 1.6, z * 1.3) - 0.5) * 0.75 * Math.sin(Math.PI * v);
      const rx = x - cx;
      const rz = z - cz;
      const rl = Math.hypot(rx, rz) || 1;
      return [rx + (rx / rl) * d, y, rz + (rz / rl) * d, v];
    };
    for (let k = 0; k < n; k++) {
      const k2 = (k + 1) % n;
      const [x1, z1] = poly[k];
      const [x2, z2] = poly[k2];
      const y1 = land.ground(x1, z1) - cy;
      const y2 = land.ground(x2, z2) - cy;
      for (let j = 0; j < VV; j++) {
        const va = j / VV;
        const vb = (j + 1) / VV;
        const A = vert(x1, z1, y1, bottomY[k], va);
        const B = vert(x2, z2, y2, bottomY[k2], va);
        const C = vert(x2, z2, y2, bottomY[k2], vb);
        const D = vert(x1, z1, y1, bottomY[k], vb);
        for (const P of [A, B, C, A, C, D]) {
          sides.push(P[0], P[1], P[2]);
          // la terre sous l'herbe, puis la roche, plus sombre en profondeur
          const t = P[3];
          if (t < 0.2) tmpC.copy(soil);
          else tmpC.copy(rock).lerp(deep, (t - 0.2) / 0.8);
          tmpC.multiplyScalar(0.85 + rnd() * 0.3);
          sideCol.push(tmpC.r, tmpC.g, tmpC.b);
        }
      }
    }
    // dessous (éventail)
    for (let k = 0; k < n; k++) {
      const k2 = (k + 1) % n;
      sides.push(0, -depth, 0, poly[k2][0] - cx, bottomY[k2], poly[k2][1] - cz, poly[k][0] - cx, bottomY[k], poly[k][1] - cz);
      for (let j = 0; j < 3; j++) sideCol.push(deep.r, deep.g, deep.b);
    }
    const sideGeo = new BufferGeometry();
    sideGeo.setAttribute('position', new Float32BufferAttribute(sides, 3));
    sideGeo.setAttribute('color', new Float32BufferAttribute(sideCol, 3));
    sideGeo.computeVertexNormals();

    const g = new Group();
    g.position.set(cx, cy, cz);
    // chaque éclat a ses matières : il s'assombrit en tombant, rougeoit près du noyau, fond dedans
    const tu = { uDark: { value: 1 }, uShardGlow: { value: 0 } };
    const myTop = new ShaderMaterial({
      vertexShader: topMat.vertexShader,
      fragmentShader: topMat.fragmentShader,
      uniforms: { ...land.material.uniforms, ...tu },
      defines: { SHARD: 1 },
      toneMapped: false,
    });
    const mySide = sideMat.clone();
    mySide.onBeforeCompile = rockDetail;
    mySide.customProgramCacheKey = () => 'relief-shard-rock';
    mySide.emissive = new Color('#ff5a1f');
    mySide.emissiveIntensity = 0;
    const topMesh = new Mesh(top, myTop);
    const sideMesh = new Mesh(sideGeo, mySide);
    sideMesh.castShadow = !isMobile;
    sideMesh.receiveShadow = !isMobile;
    g.add(topMesh, sideMesh);
    g.visible = false;
    group.add(g);
    const r = Math.hypot(cx, cz);
    let ext = 0;
    for (const [x, z] of poly) ext = Math.max(ext, Math.hypot(x - cx, z - cz));
    shards.push({
      g,
      tu,
      side: mySide,
      // le rayon de collision : la moitié du bloc (il bascule, il n'est pas rond)
      rad: Math.max(0.6, Math.min(2.2, Math.max(ext, depth) * 0.55)),
      mode: 'rest',
      p: new Vector3(),
      v: new Vector3(),
      w: new Vector3(),
      q: new Quaternion(),
      melt: 0,
      rest: new Vector3(cx, cy, cz),
      r,
      // les éclats proches du monolithe cèdent d'abord ; un peu de hasard
      delay: (r / 11) * 0.5 + rnd() * 0.12,
      fall: 0.8 + rnd() * 0.6,
      out: new Vector3(cx, 0, cz).normalize().multiplyScalar(-0.6 - rnd() * 1.2),
      axis: new Vector3(rnd() - 0.5, rnd() * 0.3, rnd() - 0.5).normalize(),
      spin: (rnd() - 0.5) * 5,
    });
  }

  // la chaleur du fond, sur la face cachée des éclats et le dessous du monolithe
  const heat = new PointLight('#ff5a1f', 0, 40, 1.4);
  heat.position.set(0, H0 - 6, 0);
  group.add(heat);

  /* ── Poussière soulevée (bouffées) et graviers qui tombent ── */
  const DUST = isMobile ? 70 : 160;
  const GRAVEL = isMobile ? 160 : 420;
  const N = DUST + GRAVEL;
  const pPos = new Float32Array(N * 3);
  const pData = new Float32Array(N * 4); // départ (x, z), seed, type
  // l'heure à laquelle chaque grain s'est détaché (−1 : encore au sol) ; ensuite il vit en temps réel
  const pRel = new Float32Array(N).fill(-1);
  const pT0 = new Float32Array(N);
  const drnd = rng(5);
  for (let i = 0; i < N; i++) {
    const a = drnd() * Math.PI * 2;
    const dust = i < DUST;
    const r = dust ? plugR(a) * (0.35 + drnd() * 0.75) : plugR(a) * Math.sqrt(drnd());
    pData[i * 4] = Math.cos(a) * r;
    pData[i * 4 + 1] = Math.sin(a) * r;
    pData[i * 4 + 2] = drnd();
    pData[i * 4 + 3] = dust ? 1 : 0;
    pT0[i] = (r / 11) * 0.45 + pData[i * 4 + 2] * 0.12;
  }
  const pGeo = new BufferGeometry();
  pGeo.setAttribute('position', new BufferAttribute(pPos, 3));
  pGeo.setAttribute('aData', new BufferAttribute(pData, 4));
  pGeo.setAttribute('aRel', new BufferAttribute(pRel, 1));
  const dustUniforms = {
    uB: { value: 0 },
    uTime: TU.uTime,
    uSunCol: TU.uSunCol,
    uSkySun: TU.uSkySun,
    uHorizon: TU.uHorizon,
    uDpr: { value: 1 },
    uH0: { value: H0 },
    uClock: { value: 0 },
  };
  const dust = new Points(
    pGeo,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: NormalBlending,
      toneMapped: false,
      uniforms: dustUniforms,
      vertexShader: /* glsl */ `
        attribute vec4 aData;
        attribute float aRel;
        uniform float uClock;
        uniform float uB;
        uniform float uTime;
        uniform float uDpr;
        uniform float uH0;
        uniform vec3 uSkySun;
        varying float vA;
        varying float vType;
        varying float vBack;
        void main() {
          float seed = aData.z;
          float isDust = aData.w;
          vec2 o = aData.xy;
          // chaque grain part à son heure (les bords cèdent après le centre), puis vit en temps réel
          float age = aRel < 0.0 ? -1.0 : uClock - aRel;
          float t = age < 0.0 ? 0.0 : clamp(age / (isDust > 0.5 ? 3.0 + seed * 1.6 : 2.8), 0.0, 1.0);
          vec3 p;
          if (isDust > 0.5) {
            // une bouffée monte, s'étale, dérive et retombe lentement
            vec2 dir = normalize(o + vec2(0.001));
            float up = (1.0 - (1.0 - t) * (1.0 - t)) * (2.5 + seed * 3.5) - t * t * 2.0;
            vec2 xz = o + dir * t * (1.5 + seed * 3.0);
            xz += vec2(sin(uTime * 0.3 + seed * 20.0), cos(uTime * 0.23 + seed * 13.0)) * t * 0.8;
            p = vec3(xz.x, uH0 + 0.3 + up, xz.y);
            vA = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.55, 1.0, t)) * (0.12 + seed * 0.1);
            gl_PointSize = (120.0 + seed * 220.0) * (0.4 + t) * uDpr;
          } else {
            // les graviers tombent dans le vide
            // la pesanteur, pour de vrai
            float fall = 0.5 * ${(9.81 * 1.25).toFixed(2)} * age * age * (0.85 + seed * 0.3);
            p = vec3(o.x, uH0 - 0.2 - fall, o.y);
            vA = step(0.001, t) * (1.0 - smoothstep(0.7, 1.0, t));
            gl_PointSize = (2.0 + seed * 5.0) * uDpr;
          }
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize *= clamp(14.0 / -mv.z, 0.05, 3.0);
          vType = isDust;
          vec3 toP = normalize(p - cameraPosition);
          vBack = pow(max(dot(toP, uSkySun), 0.0), 4.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunCol;
        uniform vec3 uHorizon;
        varying float vA;
        varying float vType;
        varying float vBack;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c) * 2.0;
          if (d > 1.0) discard;
          if (vType > 0.5) {
            // poussière : ocre, translucide, illuminée quand on regarde vers le soleil
            float a = (1.0 - smoothstep(0.1, 1.0, d)) * vA;
            vec3 col = mix(vec3(0.16, 0.11, 0.08), uHorizon * 0.9, 0.5) + uSunCol * vBack * 1.4;
            gl_FragColor = vec4(col, a);
          } else {
            float a = (1.0 - smoothstep(0.55, 1.0, d)) * vA;
            gl_FragColor = vec4(vec3(0.06, 0.04, 0.03), a);
          }
          #include <colorspace_fragment>
        }`,
    })
  );
  dust.frustumCulled = false;
  dust.renderOrder = 5;
  dust.visible = false;
  group.add(dust);

  /**
   * b : progression de la rupture (0 → 1). Les éclats cèdent, basculent et
   * tombent ; la poussière monte ; le puits apparaît.
   */
  /* ── La poussière de roche soulevée à chaque choc contre la paroi ── */
  const PUFF = isMobile ? 16 : 32;
  const puffPos = new Float32Array(PUFF * 3).fill(-9999);
  const puffT0 = new Float32Array(PUFF).fill(-99);
  const puffSeed = new Float32Array(PUFF).map(() => Math.random());
  const puffGeo = new BufferGeometry();
  puffGeo.setAttribute('position', new BufferAttribute(puffPos, 3));
  puffGeo.setAttribute('aT0', new BufferAttribute(puffT0, 1));
  puffGeo.setAttribute('aSeed', new BufferAttribute(puffSeed, 1));
  const puffU = { uClock: { value: 0 }, uDpr: dustUniforms.uDpr, uH0: { value: H0 } };
  const puffs = new Points(
    puffGeo,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: NormalBlending,
      toneMapped: false,
      uniforms: puffU,
      vertexShader: /* glsl */ `
        attribute float aT0;
        attribute float aSeed;
        uniform float uClock;
        uniform float uDpr;
        uniform float uH0;
        varying float vA;
        varying float vL;
        void main() {
          float age = uClock - aT0;
          float life = 1.4 + aSeed * 0.8;
          float t = clamp(age / life, 0.0, 1.0);
          vec3 p = position + vec3(sin(aSeed * 40.0), 0.6 + aSeed, cos(aSeed * 30.0)) * (1.0 - (1.0 - t) * (1.0 - t)) * 1.6;
          vA = step(0.0, age) * (1.0 - t) * (1.0 - t) * 0.42;
          // la lumière du jour en haut du puits, la pénombre plus bas
          vL = 0.25 + 0.75 * exp(-max(0.0, uH0 - p.y) / 16.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (60.0 + 260.0 * t) * (0.7 + aSeed * 0.6) * uDpr * clamp(10.0 / -mv.z, 0.02, 3.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        varying float vL;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0) discard;
          float a = (1.0 - smoothstep(0.15, 1.0, d)) * vA;
          gl_FragColor = vec4(vec3(0.34, 0.25, 0.18) * vL, a);
          #include <colorspace_fragment>
        }`,
    })
  );
  puffs.frustumCulled = false;
  puffs.renderOrder = 5;
  group.add(puffs);
  let puffNext = 0;
  const puff = (x, y, z) => {
    const i = puffNext++ % PUFF;
    puffPos.set([x, y, z], i * 3);
    puffT0[i] = clock;
    puffGeo.attributes.position.needsUpdate = true;
    puffGeo.attributes.aT0.needsUpdate = true;
  };

  /* ── La chute, pour de vrai ── */
  const G = 9.81 * K; // la pesanteur, en unités du monde
  const coreC = new Vector3(0, H0 - CORE_D * K, 0);
  const floorY = H0 - 145 * K;
  const n = new Vector3();
  const dq = new Quaternion();
  const tmp = new Vector3();
  let lastHit = 0;
  let lastKick = 0;
  let clock = 0;
  let first = true;
  const hit = (s, speed, camera) => {
    // un nuage de poussière s'élève de la paroi
    if (speed > 4) puff(s.p.x - n.x * s.rad, s.p.y - n.y * s.rad, s.p.z - n.z * s.rad);
    // le choc résonne dans le puits (moins fort de loin) ; jamais plus d'un toutes les 60 ms
    if (speed < 2.5 || clock - lastHit < 0.06) return;
    lastHit = clock;
    const d = camera ? s.p.distanceTo(camera.position) : 30;
    state.rockGain = Math.min(1, speed / 22) / (1 + d / 28);
    state.rockHit = (state.rockHit || 0) + 1;
  };
  const step = (s, h, camera) => {
    const { p, v, w } = s;
    v.y -= G * h;
    v.multiplyScalar(1 - 0.015 * h);
    p.addScaledVector(v, h);
    // contre la paroi (le puits, ses salles, puis la cuvette qui se referme)
    if (p.y < H0 - 0.6) {
      const dM = (H0 - p.y) / K;
      const a = Math.atan2(p.z, p.x);
      const rho = Math.hypot(p.x, p.z);
      const R = wallR(a, dM);
      const pen = rho + s.rad - R;
      if (pen > 0) {
        const dRdy = -(wallR(a, dM + 0.4) - R) / (0.4 * K);
        n.set(-p.x / Math.max(rho, 1e-3), dRdy, -p.z / Math.max(rho, 1e-3)).normalize();
        p.addScaledVector(n, pen * 0.9);
        const vn = v.dot(n);
        if (vn < 0) {
          hit(s, -vn, camera);
          v.addScaledVector(n, -1.32 * vn); // rebond (30 % de l'élan)
          tmp.copy(n).multiplyScalar(v.dot(n));
          v.sub(tmp).multiplyScalar(0.78).add(tmp); // frottement
          w.x += (Math.random() - 0.5) * -vn * 0.35;
          w.z += (Math.random() - 0.5) * -vn * 0.35;
        }
      }
    }
    // le noyau l'avale (ou le fond de la cuvette)
    if (s.melt === 0 && (p.distanceTo(coreC) < CORE_R + s.rad * 0.6 || p.y < floorY)) {
      s.melt = 0.001;
      v.multiplyScalar(0.12);
      if (clock - lastKick > 0.5) {
        lastKick = clock;
        state.coreBeat = (state.coreBeat || 0) + 1;
      }
    }
    w.multiplyScalar(1 - 0.08 * h);
    const wl = w.length();
    if (wl > 1e-4) {
      dq.setFromAxisAngle(tmp.copy(w).divideScalar(wl), wl * h);
      s.q.premultiply(dq);
    }
    if (s.melt > 0) s.melt = Math.min(1, s.melt + h / 1.6);
    if (s.melt >= 1) s.mode = 'gone';
  };
  const release = (s) => {
    s.mode = 'fall';
    s.melt = 0;
    s.p.copy(s.rest);
    const a = Math.random() * Math.PI * 2;
    const k = 0.6 + Math.random() * 2.2;
    // il part vers le vide, en basculant
    s.v.set(s.out.x * 1.4 + Math.cos(a) * k, -0.4 - s.fall * 0.6, s.out.z * 1.4 + Math.sin(a) * k);
    s.w.copy(s.axis).multiplyScalar(s.spin * 0.8);
    s.q.identity();
  };
  // un éclat dans la lumière du jour en haut, dans la pénombre plus bas, rougi près du noyau
  const shade = (s) => {
    const depth = Math.max(0, H0 - s.p.y);
    const dark = 0.3 + 0.7 * Math.exp(-depth / 14);
    const near = Math.max(0, 1 - s.p.distanceTo(coreC) / 34);
    const glow = near * near * 0.35 + Math.sin(Math.min(1, s.melt) * Math.PI) * 1.6 + s.melt * 0.6;
    s.tu.uDark.value = dark;
    s.tu.uShardGlow.value = glow;
    s.side.color.setScalar(dark);
    s.side.emissiveIntensity = glow * 0.6;
    s.g.scale.setScalar(1 - Math.pow(s.melt, 1.5) * 0.92);
  };

  const update = ({ b, fall: bf = b, crack, time, dpr, dt = 0, camera }) => {
    dustUniforms.uB.value = b;
    dustUniforms.uDpr.value = dpr;
    const broken = b > 0.001;
    TU.uBreak.value = broken ? 1 : 0;
    dust.visible = broken;
    heat.intensity = (crack * 18 + b * 40) * (isMobile ? 0.8 : 1);
    clock += dt;
    puffU.uClock.value = clock;
    dustUniforms.uClock.value = clock;
    // les grains et la poussière : détachés au défilement, puis livrés à eux-mêmes
    let changed = false;
    for (let i = 0; i < N; i++) {
      if (b >= pT0[i]) {
        if (pRel[i] < 0) {
          pRel[i] = first && bf > 1.5 ? clock - 100 : clock;
          changed = true;
        }
      } else if (pRel[i] >= 0) {
        pRel[i] = -1;
        changed = true;
      }
    }
    if (changed) pGeo.attributes.aRel.needsUpdate = true;
    // arrivé directement plus bas dans la page : ce qui est déjà tombé est déjà au fond
    const settle = first && bf > 1.5;
    first = false;
    const h = Math.min(dt, 0.05) / 3;
    for (const s of shards) {
      if (!broken || bf < s.delay) {
        // au repos dans le sol : un frémissement avant de céder
        s.mode = 'rest';
        s.melt = 0;
        s.g.visible = broken;
        if (!broken) continue;
        const pre = clamp(bf / Math.max(s.delay, 0.01), 0, 1);
        const shake = pre * pre * 0.05;
        s.g.position.set(s.rest.x + Math.sin(time * 40 + s.r) * shake, s.rest.y + Math.sin(time * 33 + s.r * 2) * shake, s.rest.z);
        s.g.quaternion.identity();
        s.g.scale.setScalar(1);
        s.tu.uDark.value = 1;
        s.tu.uShardGlow.value = 0;
        s.side.color.setScalar(1);
        s.side.emissiveIntensity = 0;
        continue;
      }
      if (s.mode === 'rest') {
        release(s);
        if (settle) s.mode = 'gone';
      }
      if (s.mode === 'fall') for (let k = 0; k < 3; k++) step(s, h, camera);
      s.g.visible = s.mode === 'fall';
      if (s.mode !== 'fall') continue;
      s.g.position.copy(s.p);
      s.g.quaternion.copy(s.q);
      shade(s);
    }
  };

  return { group, shards, heat, update };
}

export { sstep };
