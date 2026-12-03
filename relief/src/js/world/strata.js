/**
 * LES STRATES — la coupe géologique que la caméra traverse sous la surface.
 *
 * Un seul puits, de la fracture jusqu'au noyau ; il s'évase en une salle à
 * chaque chapitre du site et se resserre entre deux. Chaque strate a sa
 * matière, sa lumière et son ambiance, aux couleurs de la marque
 * (#5A1C07 → #FFB08A) :
 *   1. Manifeste   — grès chaud et racines ; le dernier jour tombe de l'ouverture.
 *   2. Services    — schiste sombre ; quatre lits de pierre aux couleurs du
 *                    relief, piqués de mica qui scintille sous la lampe.
 *   3. Méthode     — roche rouille ; une veine de résine descend en spirale
 *                    le long de la paroi et s'allume au fil du défilement,
 *                    avec quatre lueurs : les quatre étapes.
 *   4. Réalisations — roche orangée (les vitrines y seront incrustées).
 *   5. Offres      — une géode : des cristaux de verre orange tapissent la salle.
 *   6. Contact     — la chaleur monte ; tout au fond, la lueur du noyau.
 *
 * La souris est une lampe : la paroi qu'elle touche s'éclaire, ses veines
 * et son mica réagissent, les cristaux s'allument. De la poussière de roche
 * flotte dans le faisceau.
 */
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  CatmullRomCurve3,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  MathUtils,
  MeshStandardMaterial,
  PMREMGenerator,
  Mesh,
  MeshPhysicalMaterial,
  Object3D,
  PointLight,
  Points,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  Vector4,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { H0, plugR } from './config.js';
import { GLSL_NOISE, GLSL_BUMP } from './nature.js';

const { clamp, smoothstep } = MathUtils;
/** Unités 3D par mètre de profondeur affiché par le profondimètre. */
export const K = 1.25;
export const SHAFT_DEPTH = 184; // unités (la cuvette du noyau se referme vers −146 m)
/** Les salles : [profondeur (m), évasement] — une par chapitre. */
const CHAMBERS = [
  [30, 1.8],
  [50, 2.0],
  [70, 1.9],
  [90, 2.1],
  [110, 2.05],
  [126, 2.6],
];
/** Facteur d'évasement du puits à une profondeur (m). */
export function shaftF(dM) {
  let f = 1.04;
  for (const [d, w] of CHAMBERS) f += (w - 1.04) * Math.exp(-(((dM - d) / 7.5) ** 2));
  // tout au fond, la cuvette du noyau se referme
  if (dM > 130) f *= Math.sqrt(Math.max(0.0004, 1 - ((dM - 130) / 16) ** 2));
  return f;
}
/** Rayon moyen du puits à une profondeur (m). */
export const shaftR = (dM) => 9.6 * shaftF(dM);
/** Services : quatre corniches de pierre qui avancent dans le puits (0 → 1 sur un lit). */
function ledge(dM) {
  if (dM < 42.5 || dM > 57.5) return 0;
  const local = (dM - 43) / 3.6;
  if (local < 0 || local > 4) return 0;
  const f = local - Math.floor(local);
  const sm = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  return sm(0, 0.04, f) * sm(0.9, 0.84, f) * (0.92 + 0.08 * Math.sin(f * Math.PI));
}
/** Les réalisations : quatre niches taillées dans la paroi de la salle (−90 m). */
export const WORK = { d: 90, a0: 2.25, step: 0.5, n: 4, pw: 7.2, ph: 4.5 };
/** Rayon de la paroi (régulière) dans la salle des réalisations. */
export const workR = () => 9.6 * shaftF(WORK.d);
const sm01 = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/* ── La roche : un vrai relief (bancs durs en saillie, bancs tendres creusés, blocs, diaclases) ── */
const hash3 = (x, y, z) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Bruit de valeur 3D (lissé) : continu tout autour du puits (aucune couture). */
export function vnoise3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  let fx = x - ix;
  let fy = y - iy;
  let fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(ix + dx, iy + dy, iz + dz);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), fx), l(c(0, 1, 0), c(1, 1, 0), fx), fy),
    l(l(c(0, 0, 1), c(1, 0, 1), fx), l(c(0, 1, 1), c(1, 1, 1), fx), fy),
    fz
  );
}
// les orgues de basalte, près du cœur : autant de colonnes tout autour du puits
const BASALT_COLS = 64;
// les bancs de roche, de la surface au fond : épaisseur (m) et dureté
const BEDS = (() => {
  const out = [];
  let d = -2;
  let s = 11;
  const r = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  while (d < 160) {
    const t = 1.1 + r() * 2.0;
    out.push([d, t, r()]);
    d += t;
  }
  return out;
})();
const bedAt = (d) => {
  let lo = 0;
  let hi = BEDS.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (BEDS[m][0] <= d) lo = m;
    else hi = m - 1;
  }
  return lo;
};
/**
 * Le relief de la roche (unités, + = la paroi recule), hors des endroits taillés
 * (corniches des services, niches des réalisations, bord de l'ouverture, fond de la cuvette).
 */
export function rockRelief(a, dM) {
  const mask = sm01(0.5, 4, dM) * (1 - sm01(40, 42, dM) * sm01(60, 58.5, dM)) * (1 - sm01(82.5, 84.5, dM) * sm01(97.5, 95.5, dM)) * sm01(146, 139, dM);
  if (mask <= 0.001) return 0;
  const Rb = 9.6 * shaftF(dM);
  const cx = Math.cos(a) * Rb;
  const cz = Math.sin(a) * Rb;
  // les limites des bancs ondulent doucement
  const d = dM + (vnoise3(cx * 0.06, dM * 0.04, cz * 0.06) - 0.5) * 1.6;
  const k = bedAt(d);
  const [d0, t, hard] = BEDS[k];
  const f = (d - d0) / t;
  const vary = 0.5 + 0.5 * vnoise3(cx * 0.16, k * 1.7, cz * 0.16);
  let r;
  if (hard > 0.5) {
    // banc dur : il avance, sa face est plane, ses arêtes ébréchées
    const prof = sm01(0, 0.1, f) * sm01(1, 0.88, f);
    r = -(hard - 0.3) * 1.05 * prof * vary;
  } else {
    // banc tendre : l'érosion l'a creusé en gorge
    r = (0.5 - hard) * 1.2 * Math.sin(f * Math.PI) * (0.4 + 0.6 * vary);
  }
  // près du cœur, du basalte : plus de bancs, des orgues (colonnes verticales, chacune son avancée)
  const basalt = sm01(98, 108, dM);
  r *= 1 - 0.8 * basalt;
  if (basalt > 0) {
    const u = (a / (Math.PI * 2) + 0.5) * BASALT_COLS;
    const col = Math.floor(u + 0.35 * Math.sin(u * 2.3 + 1.7));
    r += (hash3(col, 3.7, 1.1) - 0.5) * 0.7 * basalt;
  }
  // des blocs
  const bn = vnoise3(cx * 0.32, dM * 0.42, cz * 0.32);
  r += (Math.abs(bn * 2 - 1) - 0.5) * 0.6 * (1 - 0.5 * basalt);
  // des diaclases : de fines fissures verticales
  const jn = vnoise3(cx * 0.22, dM * 0.05, cz * 0.22);
  r += Math.max(0, 1 - Math.abs(jn - 0.5) / 0.05) * 0.45 * (1 - basalt);
  return r * mask;
}

/** Rayon de la paroi dans la direction a, à la profondeur dM (sans le grain). */
export function wallR(a, dM) {
  const F = shaftF(dM);
  const lobe = 1 + (F - 1.04) * 0.18 * Math.sin(a * 3 + dM * 0.21) + (F - 1.04) * 0.1 * Math.sin(a * 5 - dM * 0.13);
  let R = plugR(a) * F * lobe * (1 - 0.055 * ledge(dM));
  // dans la salle des réalisations, la paroi est dressée (une surface régulière) et creusée de niches
  const band = 1 - sm01(5, 9, Math.abs(dM - WORK.d));
  if (band > 0) {
    const Rw = workR();
    R = R + (Rw - R) * band;
    const dy = (dM - WORK.d) * K;
    let near = 0;
    for (let i = 0; i < WORK.n; i++) {
      let da = a - (WORK.a0 + i * WORK.step);
      da = Math.atan2(Math.sin(da), Math.cos(da));
      const ds = da * Rw;
      const inX = 1 - sm01(WORK.pw / 2 + 0.05, WORK.pw / 2 + 0.45, Math.abs(ds));
      const inY = 1 - sm01(WORK.ph / 2 + 0.05, WORK.ph / 2 + 0.45, Math.abs(dy));
      R += 1.5 * inX * inY;
      // autour du cadre, la pierre reste plane (le cadre s'y appuie)
      near = Math.max(near, (1 - sm01(WORK.pw / 2 + 0.9, WORK.pw / 2 + 1.8, Math.abs(ds))) * (1 - sm01(WORK.ph / 2 + 2.4, WORK.ph / 2 + 3.2, Math.abs(dy))));
    }
    // ailleurs, la paroi dressée garde des reliefs de taille
    R += band * (1 - near) * (0.22 * Math.sin(a * 17 + dM * 1.3) + 0.14 * Math.sin(a * 31 - dM * 2.3) + 0.1 * Math.sin(a * 7 + dM * 3.1));
  }
  return R + rockRelief(a, dM);
}

/** Pour le cadrage : la même chose, en plus doux (entre deux salles, la caméra ne bascule jamais d'un coup). */
function chamberSoft(dM) {
  let c = 0;
  for (const [d] of CHAMBERS) c = Math.max(c, Math.exp(-(((dM - d) / 9.5) ** 2)));
  return c;
}

/** 0 dans les passages étroits, 1 au cœur d'une salle. */
export function chamberAt(dM) {
  let c = 0;
  for (const [d] of CHAMBERS) c = Math.max(c, Math.exp(-(((dM - d) / 6) ** 2)));
  return c;
}

/* ── Les strates : de la surface au noyau ── */
// limites (m) entre deux strates ; matières en sRGB (converties en linéaire)
const BOUNDS = [14, 40, 60, 80, 100, 117];
const STRATA = [
  // surface : terre et racines
  { a: '#2b1c13', b: '#3a281b', acc: '#ff7a45', key: '#ffd2a8', keyAmt: 0.25, veins: 0, mica: 0, glow: 0 },
  // manifeste : grès chaud, sous le dernier jour
  { a: '#6a4c38', b: '#8a6448', acc: '#ff8a50', key: '#ffd8b0', keyAmt: 0.45, veins: 0.35, mica: 0.15, glow: 0.2 },
  // services : schiste sombre, mica ; quatre lits aux couleurs du relief
  { a: '#2a140c', b: '#3e1d11', acc: '#ffc9a6', key: '#ffb48a', keyAmt: 0.42, veins: 0.25, mica: 1, glow: 0.25 },
  // méthode : roche rouille, résine
  { a: '#4a1e0d', b: '#6a2c12', acc: '#ff6a1f', key: '#ff8a50', keyAmt: 0.36, veins: 0.7, mica: 0.2, glow: 0.4 },
  // réalisations : roche orangée
  { a: '#3a1a10', b: '#552616', acc: '#ff5a1f', key: '#ff9a6a', keyAmt: 0.22, veins: 0.45, mica: 0.2, glow: 0.3 },
  // offres : la géode, sombre, pour que les cristaux brillent
  { a: '#241008', b: '#3a160b', acc: '#ff5a1f', key: '#ff7a3a', keyAmt: 0.4, veins: 0.6, mica: 0.25, glow: 0.5 },
  // contact : la chaleur du noyau
  { a: '#2a0904', b: '#4a1205', acc: '#ff6a2a', key: '#ff5a1f', keyAmt: 0.46, veins: 0.35, mica: 0.1, glow: 0.5 },
];
const lin = (hex) => new Color(hex);
const v3 = (c) => `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
const arr = (key) => `vec3[7](${STRATA.map((s) => v3(lin(s[key]))).join(', ')})`;
const farr = (key) => `float[7](${STRATA.map((s) => s[key].toFixed(3)).join(', ')})`;
const BRAND = ['#5A1C07', '#9A3510', '#D9481A', '#FF5A1F'].map(lin);

const WALL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uTop;
uniform float uDay;
uniform float uLamp;
uniform float uMethod;
uniform vec3 uSunCol;
uniform vec3 uLampPos;
uniform vec3 uBeamO;
uniform vec3 uBeamD;
uniform float uBeamLen;
uniform float uBeam;
uniform vec4 uVit[4];
uniform float uPulse;
varying vec3 vW;
varying vec3 vN;
varying float vCav;
${GLSL_NOISE}
${GLSL_BUMP}
const vec3 SA[7] = ${arr('a')};
const vec3 SB[7] = ${arr('b')};
const vec3 SACC[7] = ${arr('acc')};
const vec3 SKEY[7] = ${arr('key')};
const float SKEYA[7] = ${farr('keyAmt')};
const float SVEIN[7] = ${farr('veins')};
const float SMICA[7] = ${farr('mica')};
const float SGLOW[7] = ${farr('glow')};
const float BOUND[6] = float[6](${BOUNDS.map((b) => b.toFixed(1)).join(', ')});
const vec3 BRAND[4] = vec3[4](${BRAND.map(v3).join(', ')});

float angDiff(float a, float b) { float d = a - b; return atan(sin(d), cos(d)); }

void main() {
  float dM = (uTop - vW.y) / ${K.toFixed(3)};
  float ang = atan(vW.z, vW.x);
  float fp = max(length(fwidth(vW)), 1e-4);

  // dans quelle strate sommes-nous (et le fondu avec la suivante)
  int i = 0;
  for (int k = 0; k < 6; k++) if (dM > BOUND[k]) i = k + 1;
  int j = min(i + 1, 6);
  float next = i < 6 ? BOUND[i] : 1e5;
  float f = smoothstep(next - 2.5, next + 2.5, dM);
  vec3 ca = mix(SA[i], SA[j], f);
  vec3 cb = mix(SB[i], SB[j], f);
  vec3 acc = mix(SACC[i], SACC[j], f);
  float veinAmt = mix(SVEIN[i], SVEIN[j], f);
  float micaAmt = mix(SMICA[i], SMICA[j], f);
  float glowAmt = mix(SGLOW[i], SGLOW[j], f);
  vec3 keyCol = mix(SKEY[i], SKEY[j], f) * mix(SKEYA[i], SKEYA[j], f);

  // les lits : ondulés, d'épaisseur variable ; chacun sa teinte
  // (coordonnées en mètres le long de la paroi : le grain de la pierre n'est jamais étiré)
  float rr = length(vW.xz);
  vec2 q = vec2(ang * rr, vW.y - rr * 0.8); // (le fond de la cuvette, presque plat, n'est pas étiré)
  float wav = fbmAA(vec2(ang * 3.0, vW.y * 0.05), fp * 0.3, 3) * 1.8;
  float lay = vW.y * 0.85 + wav;
  float lf = fract(lay);
  float tint = hash12(vec2(floor(lay), 3.7));
  vec3 col = mix(ca, cb, tint);
  // la pierre : de grandes plages, un grain fin, un réseau de fractures, des alvéoles
  float big = fbmAA(q * 0.11, fp * 0.11, 3);
  float g = fbmAA(q * vec2(0.4, 1.0) + big * 1.2, fp * 0.9, 4);
  float grain = fbmAA(q * 3.1, fp * 3.1, 2);
  float frac = 1.0 - smoothstep(0.0, 0.03 + fp * 0.5, abs(fbmAA(q * 0.32 + 7.1, fp * 0.32, 4)));
  float pit = smoothstep(0.32, 0.42, fbmAA(q * 1.3 - 3.3, fp * 1.3, 3));
  col *= 0.72 + 0.5 * g + 0.25 * grain + 0.25 * big;
  float onLedges = step(42.5, dM) * step(dM, 57.5);
  col *= 1.0 - (frac * 0.45 + pit * 0.25) * (1.0 - onLedges * 0.7);
  col *= 0.9 + 0.1 * smoothstep(0.0, 0.05, lf) * smoothstep(1.0, 0.95, lf);
  // la roche de près : un grain de sable, de fines lamines, des coulures sombres sous les bancs
  float nearR = 1.0 - smoothstep(0.012, 0.035, fp);
  col *= 1.0 + (hash12(floor(q * 16.0)) - 0.5) * 0.22 * nearR;
  float lam = smoothstep(0.32, 0.5, abs(fract(vW.y * 2.6 + wav * 0.4) - 0.5));
  col *= 1.0 - lam * 0.07 * (1.0 - smoothstep(0.05, 0.12, fp));
  float streak = vnoise(vec2(ang * rr * 1.3, vW.y * 0.05 + 3.0));
  col *= 0.84 + 0.16 * smoothstep(0.2, 0.8, streak);
  // l'ombre des creux, la lumière sur les arêtes qui avancent
  float cavv = clamp(vCav, -1.0, 1.0);
  col *= (1.0 - 0.45 * smoothstep(0.0, 0.9, cavv)) * (1.0 + 0.15 * smoothstep(0.0, 0.8, -cavv));
  // une vraie pierre n'est pas un aplat de couleur : moins saturée, certains bancs plus gris
  float bedGrey = hash12(vec2(floor(lay * 0.5), 9.1));
  col = mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, 0.66 + 0.24 * bedGrey);

  // trois roches selon la profondeur : du grès en haut, du schiste au milieu, du basalte en orgues près du cœur
  float wSand = smoothstep(10.0, 16.0, dM) * (1.0 - smoothstep(38.0, 44.0, dM));
  float wSchist = smoothstep(42.0, 50.0, dM) * (1.0 - smoothstep(80.0, 88.0, dM));
  float wBas = smoothstep(98.0, 108.0, dM);
  // grès : du sable déposé en lits fins, obliques d'un banc à l'autre
  float xb = sin((vW.y + q.x * 0.14 * sin(floor(lay) * 1.7 + 0.4)) * 7.0);
  col *= 1.0 + xb * 0.07 * wSand * (1.0 - smoothstep(0.05, 0.12, fp));
  // schiste : des feuillets serrés et ondulés
  float fol = sin((vW.y + wav * 0.6 + vnoise(q * 0.4) * 1.2) * 16.0);
  col *= 1.0 + fol * 0.1 * wSchist * (1.0 - smoothstep(0.03, 0.08, fp));
  // basalte : des colonnes sombres, chacune sa teinte, fendues en travers
  float cu0 = (ang / 6.2831853 + 0.5) * ${BASALT_COLS.toFixed(1)};
  // (des largeurs inégales, comme de vraies orgues)
  float cu = cu0 + 0.35 * sin(cu0 * 2.3 + 1.7);
  float cid = floor(cu);
  float chv = hash12(vec2(cid, 3.7));
  float cedge = min(fract(cu), 1.0 - fract(cu)) * 6.2831853 * rr / ${BASALT_COLS.toFixed(1)} / (1.0 + 0.8 * cos(cu0 * 2.3 + 1.7));
  // les joints se lisent de près ; de loin, ce sont les faces des colonnes qui font l'orgue (pas une grille)
  float joint = (1.0 - smoothstep(0.0, 0.05 + fp * 1.5, cedge)) * (1.0 - smoothstep(0.05, 0.16, fp));
  float cL = 3.0 + 3.0 * hash12(vec2(cid, 9.1));
  float hy = fract(vW.y / cL + hash12(vec2(cid, 5.3)));
  float xcr = (1.0 - smoothstep(0.0, 0.04 + fp, min(hy, 1.0 - hy) * cL)) * (1.0 - smoothstep(0.05, 0.16, fp));
  vec3 basaltCol = vec3(0.085, 0.066, 0.058) * (0.75 + 0.5 * chv) * (0.8 + 0.4 * g);
  col = mix(col, basaltCol, wBas * 0.75);
  col *= 1.0 - (joint * 0.6 + xcr * 0.45) * wBas;
  // de l'eau suinte en coulées le long des parois : la pierre mouillée est plus sombre, et brille
  float wetS = smoothstep(0.62, 0.86, vnoise(vec2(ang * rr * 1.7, vW.y * 0.035 + 11.0))) * smoothstep(18.0, 26.0, dM) * (1.0 - smoothstep(90.0, 98.0, dM));
  col *= 1.0 - 0.24 * wetS;

  // services : quatre lits épais aux couleurs du relief, polis comme de la résine
  float band = 0.0;
  float bandEdge = 0.0;
  vec3 bandSelf = vec3(0.0);
  if (dM > 42.5 && dM < 57.5) {
    float local = (dM - 43.0) / 3.6;
    int bi = int(clamp(floor(local), 0.0, 3.0));
    float bf = fract(local);
    float inBand = step(0.0, local) * step(local, 4.0) * smoothstep(0.0, 0.04, bf) * smoothstep(0.9, 0.84, bf);
    band = inBand;
    bandEdge = inBand * smoothstep(0.8, 0.86, bf) + inBand * (1.0 - smoothstep(0.04, 0.1, bf));
    // l'arête est ébréchée par endroits
    bandEdge *= smoothstep(-0.2, 0.15, vnoise(vec2(ang * rr * 0.8, float(bi) * 7.0)));
    col = mix(col, BRAND[bi] * (0.7 + 0.35 * g), inBand);
    bandSelf = BRAND[bi] * inBand * (0.16 + 0.1 * g);
  }

  // relief fin de la pierre (éclairé par la lampe)
  // le relief ne prend que les formes moyennes : le grain fin reste dans la couleur (pas de scintillement)
  // de près, un relief fin et anguleux (il s'efface au loin : aucun scintillement)
  float nearB = 1.0 - smoothstep(0.02, 0.06, fp);
  float rid = 1.0 - abs(fbmAA(q * 1.6 + 9.0, fp * 1.6, 3) * 2.0 - 1.0);
  float hgt = g * 0.6 + big * 0.8 - frac * 0.25 - pit * 0.15 + band * 0.2 + rid * 0.5 * nearB;
  vec3 N = bumpNormal(normalize(vN), vW, hgt, 0.9 * (1.0 - smoothstep(0.02, 0.08, fp)) + 0.25);
  N = normalize(N + vec3(-sin(ang), 0.0, cos(ang)) * (chv - 0.5) * 0.8 * wBas);
  vec3 V = normalize(cameraPosition - vW);

  // lumière : le jour qui tombe de l'ouverture, la lueur du noyau qui monte, la lampe de la main
  float day = exp(-dM * 0.085) * uDay;
  float fromTop = 0.45 + 0.55 * clamp(N.y + 0.3, 0.0, 1.0);
  float heat = smoothstep(110.0, 134.0, dM) * (0.8 + 0.4 * uPulse);
  vec3 amb = mix(vec3(0.04, 0.027, 0.021), vec3(0.1, 0.036, 0.015), smoothstep(40.0, 120.0, dM));
  vec3 L = uLampPos - vW;
  float ld = length(L);
  L /= max(ld, 1e-3);
  float lampFall = uLamp * 26.0 / (1.0 + ld * ld * 0.35);
  float react = uLamp * exp(-ld * ld / 22.0);
  // la lumière de la salle : douce, venue d'en haut et un peu de côté (elle sculpte les lits)
  // (plus directionnelle qu'enveloppante : le dessous des bancs tombe dans l'ombre, le relief se lit)
  // (même lumière moyenne qu'avant, mais les faces tournées vers le haut en reçoivent plus que les dessous)
  float keyWrap = 0.3 + 1.05 * pow(clamp(dot(N, normalize(vec3(0.3, 0.8, 0.2))) * 0.5 + 0.5, 0.0, 1.0), 1.6);
  vec3 light = amb
    + keyCol * keyWrap * (0.6 + 0.4 * g)
    + uSunCol * day * fromTop * 0.7
    + vec3(1.0, 0.34, 0.09) * heat * (0.55 + 0.45 * clamp(-N.y + 0.4, 0.0, 1.0))
    + vec3(1.0, 0.72, 0.5) * lampFall * max(dot(N, L), 0.0);
  // les vitrines des réalisations : leur lumière déborde sur la roche autour d'elles
  for (int k = 0; k < 4; k++) {
    vec3 dv = vW - uVit[k].xyz;
    light += vec3(1.0, 0.5, 0.24) * uVit[k].w * 7.0 / (1.0 + dot(dv, dv) * 0.22);
  }
  // le rai de jour qui tombe de l'ouverture : là où il touche la paroi, une flaque de lumière dorée
  vec3 bp = vW - uBeamO;
  float bt = dot(bp, uBeamD);
  float br = mix(2.2, 6.8, clamp(bt / uBeamLen, 0.0, 1.0));
  float bd = length(bp - uBeamD * bt);
  float pool = smoothstep(br + 1.6, br - 0.8, bd) * smoothstep(uBeamLen * 0.55, uBeamLen * 0.9, bt) * smoothstep(uBeamLen + 7.0, uBeamLen - 1.0, bt) * uBeam;
  light += uSunCol * pool * (1.2 + 0.6 * g) * (0.5 + 0.5 * max(dot(N, -uBeamD), 0.0));
  vec3 c = col * light + bandSelf;
  // un reflet mat, sur les faces tournées vers la lumière de la salle
  vec3 Hk = normalize(normalize(vec3(0.3, 0.8, 0.2)) + V);
  c += keyCol * pow(max(dot(N, Hk), 0.0), 18.0) * (0.06 + 0.1 * wSchist) * (0.5 + g);
  // la lampe : un reflet humide sur la pierre polie
  vec3 H = normalize(L + V);
  c += vec3(1.0, 0.7, 0.5) * lampFall * pow(max(dot(N, H), 0.0), 24.0) * (0.025 + band * 0.35);
  // les coulées d'eau : un reflet vif de la lumière de la salle et de la lampe
  c += (keyCol * pow(max(dot(N, Hk), 0.0), 60.0) * 0.7 + vec3(1.0, 0.78, 0.6) * lampFall * pow(max(dot(N, H), 0.0), 70.0) * 0.6) * wetS;

  // veines de résine : fines, orange ; plus vives près de la lampe et du noyau
  float vv = vW.y * 0.17 + wav * 0.06 + vnoise(q * 0.2) * 0.08;
  float vw = max(0.014, fwidth(vv) * 1.2);
  float vline = (1.0 - smoothstep(0.0, vw, abs(fract(vv) - 0.5))) * (0.014 / vw);
  // (des veines minérales : discontinues, discrètes ; elles ne s'allument que sous la lampe)
  float vein = vline * veinAmt * smoothstep(4.0, 12.0, dM) * smoothstep(0.42, 0.68, vnoise(q * 0.09 + 5.0));
  c += acc * vein * (0.05 + glowAmt * 0.25 + react * 1.5 + day * 0.35);
  // le liseré des lits polis (services) attrape la lumière
  c += mix(acc, BRAND[3], 0.5) * bandEdge * (0.18 + react * 1.4 + keyWrap * 0.12);

  // mica : de minuscules éclats qui scintillent sous la lampe
  if (micaAmt > 0.01) {
    vec3 cell = floor(vW * 9.0);
    float m = hash12(cell.xy + cell.z * 7.31);
    float spark = step(0.982, m) * pow(max(dot(N, H), 0.0), 18.0) * (1.0 - smoothstep(0.03, 0.07, fp));
    float tw = 0.6 + 0.4 * sin(uTime * 3.0 + m * 40.0);
    c += vec3(1.0, 0.86, 0.7) * spark * micaAmt * (lampFall * 1.4 + day * 0.4) * tw;
  }

  // méthode : une veine de résine en spirale, qui se dessine au fil des étapes
  if (dM > 61.0 && dM < 80.0) {
    float phi = 0.6 + (dM - 62.0) * 0.36;
    float r = length(vW.xz);
    float d = abs(angDiff(ang, phi)) * r;
    float w = 0.34;
    float ribbon = 1.0 - smoothstep(w * 0.4, w, d);
    float drawn = smoothstep(-0.02, 0.0, uMethod - (dM - 62.0) / 16.0);
    float halo = exp(-d * 1.4) * 0.35;
    vec3 rc = vec3(1.0, 0.42, 0.1);
    c += rc * (ribbon * 2.2 + halo) * drawn * (0.7 + 0.3 * sin(uTime * 1.5 - dM * 0.8));
    // les quatre étapes : quatre lueurs posées sur la veine
    for (int k = 0; k < 4; k++) {
      float sd = 64.0 + float(k) * 4.0;
      float sphi = 0.6 + (sd - 62.0) * 0.36;
      vec3 sp = vec3(cos(sphi), 0.0, sin(sphi)) * r;
      sp.y = uTop - sd * ${K.toFixed(3)};
      float dd = length(vW - sp);
      float on = smoothstep(-0.02, 0.0, uMethod - (sd - 62.0) / 16.0);
      c += vec3(1.0, 0.6, 0.3) * exp(-dd * dd * 1.2) * 3.0 * on;
    }
  }

  // le passage d'une strate à la suivante : un fin trait de lumière, ondulé, sur toute la paroi
  for (int k = 1; k < 6; k++) {
    float bd = dM + wav * 0.35 - BOUND[k];
    float lw = max(0.06, fwidth(dM) * 1.5);
    float line = exp(-bd * bd / (lw * lw)) * (0.06 / lw);
    c += mix(SACC[k], vec3(1.0, 0.55, 0.25), 0.3) * line * (0.42 + react * 1.6 + 0.12 * sin(uTime * 0.9 + ang * 2.0));
  }

  // près du cœur, la lave luit dans les joints des orgues
  c += vec3(1.0, 0.24, 0.04) * (joint + xcr * 0.5) * wBas * heat * 0.14 * smoothstep(126.0, 136.0, dM) * smoothstep(0.45, 0.7, vnoise(vec2(cid * 1.3, vW.y * 0.15)));
  // contact : la roche se fend, la chaleur passe
  if (heat > 0.0) {
    // quelques failles, seulement dans la cuvette autour du cœur : un fil chaud et sa lueur douce
    float fn = abs(fbmAA(q * 0.2 + 4.0, fp * 0.2, 4));
    float cr = (1.0 - smoothstep(0.0, 0.006 + fp * 0.3, fn)) * 0.7 + exp(-fn * 40.0) * 0.22;
    float spots = smoothstep(0.55, 0.75, vnoise(q * 0.045 + 11.0)) * smoothstep(127.0, 136.0, dM);
    c += vec3(1.0, 0.26, 0.04) * cr * spots * heat * (0.7 + 0.3 * sin(uTime * 0.8 + ang * 3.0));
  }

  // l'air du puits : chaud et sombre en profondeur
  float dist = length(vW - cameraPosition);
  float fog = 1.0 - exp(-dist * 0.017);
  // le jour éclaire l'air près de l'ouverture, pas au fond : en regardant vers le bas, le puits s'enfonce dans l'ombre
  float below = max(0.0, cameraPosition.y - vW.y);
  vec3 air = mix(vec3(0.02, 0.012, 0.009), vec3(0.22, 0.06, 0.015), heat) + uSunCol * day * 0.08 * exp(-below * 0.05);
  c = mix(c, air, fog * 0.8);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

const ROCK_NOISE = /* glsl */ `
float rh3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float rn3(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(rh3(i), rh3(i + vec3(1, 0, 0)), f.x), mix(rh3(i + vec3(0, 1, 0)), rh3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(rh3(i + vec3(0, 0, 1)), rh3(i + vec3(1, 0, 1)), f.x), mix(rh3(i + vec3(0, 1, 1)), rh3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;
/** La matière d'une cassure de roche, attachée à l'éclat (elle tourne avec lui) : grain, lits, fissures, relief fin. */
export const rockDetail = (sh) => {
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

export function makeStrata({ isMobile, uniforms: TU, renderer }) {
  const group = new Group();
  group.visible = false;

  /* ── La paroi ── */
  const SEG = isMobile ? 160 : 300;
  const ys = [];
  {
    let y = H0 - 0.25;
    while (y > H0 - SHAFT_DEPTH) {
      ys.push(y);
      const dM = (H0 - y) / K;
      // plus fin là où la paroi est taillée : les corniches des services, les niches des réalisations
      const fine = (dM > 41.5 && dM < 58.5) || (dM > 84 && dM < 96);
      y -= fine ? (isMobile ? 0.2 : 0.13) : isMobile ? 0.62 : 0.45;
    }
    ys.push(H0 - SHAFT_DEPTH);
  }
  const ROWS = ys.length - 1;
  const pos = [];
  const cav = [];
  const idx = [];
  let s = 31;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let j = 0; j <= ROWS; j++) {
    const y = ys[j];
    const dM = (H0 - y) / K;
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      // les salles ne sont pas des cylindres : la paroi ondule, se creuse, avance (et les corniches des services)
      const R = wallR(a, dM) + (rnd() - 0.5) * 0.1;
      pos.push(Math.cos(a) * R, y, Math.sin(a) * R);
      cav.push(Math.max(-1, Math.min(1, rockRelief(a, dM) / 0.7)));
    }
  }
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < SEG; i++) {
      const a = j * (SEG + 1) + i;
      const b = a + SEG + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('aCav', new Float32BufferAttribute(cav, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const uniforms = {
    uTime: TU.uTime,
    uSunCol: TU.uSunCol,
    uTop: { value: H0 },
    uDay: { value: 1 },
    uLamp: { value: 0 },
    uLampPos: { value: new Vector3(0, -999, 0) },
    uMethod: { value: 0 },
    uBeamO: { value: new Vector3() },
    uBeamD: { value: new Vector3(0, -1, 0) },
    uBeamLen: { value: 40 },
    uBeam: { value: 0 },
    uPulse: { value: 0 },
    uVit: { value: [new Vector4(0, -999, 0, 0), new Vector4(0, -999, 0, 0), new Vector4(0, -999, 0, 0), new Vector4(0, -999, 0, 0)] },
  };
  const wall = new Mesh(
    geo,
    new ShaderMaterial({
      side: DoubleSide,
      toneMapped: false,
      uniforms,
      vertexShader: /* glsl */ `
        attribute float aCav;
        varying vec3 vW;
        varying vec3 vN;
        varying float vCav;
        void main() {
          vCav = aCav;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          // la normale regarde vers l'intérieur du puits (vers la caméra)
          vec3 n = normalize(mat3(modelMatrix) * normal);
          vN = dot(n, -vec3(w.x, 0.0, w.z)) < 0.0 ? -n : n;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: WALL_FRAG,
    })
  );
  wall.frustumCulled = false;
  group.add(wall);

  /* ── La géode des offres : des cristaux de verre orange ── */
  const prism = new CylinderGeometry(0.34, 0.42, 1, 6, 1);
  prism.translate(0, 0.5, 0);
  const tip = new ConeGeometry(0.34, 0.62, 6, 1);
  tip.translate(0, 1.31, 0);
  const crystalGeo = mergeGeometries([prism.toNonIndexed(), tip.toNonIndexed()]);
  crystalGeo.computeVertexNormals();
  // l'environnement de la grotte (pour les reflets) : une pénombre chaude, quelques lueurs orange
  let caveEnv = null;
  if (renderer) {
    const envScene = new Scene();
    envScene.add(
      new Mesh(
        new SphereGeometry(10, 48, 24),
        new ShaderMaterial({
          side: BackSide,
          uniforms: {},
          vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: /* glsl */ `
            varying vec3 vD;
            void main() {
              vec3 d = normalize(vD);
              vec3 c = mix(vec3(0.1, 0.03, 0.01), vec3(0.02, 0.012, 0.01), smoothstep(-0.6, 0.8, d.y));
              c += vec3(1.6, 0.5, 0.12) * pow(max(dot(d, normalize(vec3(0.3, -0.8, 0.4))), 0.0), 18.0) * 2.0;
              c += vec3(1.2, 0.45, 0.15) * pow(max(dot(d, normalize(vec3(-0.7, 0.2, -0.5))), 0.0), 40.0) * 3.0;
              c += vec3(1.0, 0.7, 0.45) * pow(max(dot(d, normalize(vec3(0.5, 0.6, -0.6))), 0.0), 60.0) * 2.5;
              gl_FragColor = vec4(c, 1.0);
            }`,
        })
      )
    );
    const pm = new PMREMGenerator(renderer);
    caveEnv = pm.fromScene(envScene, 0, 0.1, 30).texture;
    pm.dispose();
  }
  const glass = !isMobile;
  const crystalMat = new MeshPhysicalMaterial({
    // (sur mobile, sans transmission : un orange plus profond, sinon il pâlit au rose)
    color: glass ? '#ff6a2a' : '#d9481a',
    roughness: 0.04,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    specularIntensity: 1,
    ior: 1.62,
    emissive: '#ff3a0a',
    emissiveIntensity: glass ? 0.05 : 0.06,
    flatShading: true,
    envMap: caveEnv,
    envMapIntensity: glass ? 1.5 : 0.9,
    // sur grand écran : du verre (la paroi se voit à travers, teintée d'orange)
    transmission: glass ? 0.88 : 0,
    thickness: 1.3,
    attenuationColor: new Color('#ff4a12'),
    attenuationDistance: 0.9,
  });
  // du verre : le cœur reste sombre et rouge, les arêtes s'allument (et brûlent près de la lampe)
  const grow = { value: 0 };
  crystalMat.onBeforeCompile = (sh) => {
    sh.uniforms.uGrow = grow;
    sh.uniforms.uLampPos = uniforms.uLampPos;
    sh.uniforms.uLamp = uniforms.uLamp;
    sh.uniforms.uPulse = uniforms.uPulse;
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'uniform float uGrow;\nvarying vec3 vCW;\nvoid main() {')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          // chaque cristal pousse à son tour, depuis sa base
          float h = fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453);
          float gr = clamp(uGrow * 1.6 - h * 0.6, 0.0, 1.0);
          transformed *= gr * gr * (3.0 - 2.0 * gr);
        }`
      )
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vCW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec3 uLampPos;\nuniform float uLamp;\nuniform float uPulse;\nvarying vec3 vCW;\nvoid main() {');
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      {
        vec3 vdir = normalize(vViewPosition);
        float fres = pow(1.0 - abs(dot(normal, vdir)), 2.5);
        totalEmissiveRadiance += vec3(1.0, 0.42, 0.12) * fres * ${glass ? '0.7' : '0.75'} + vec3(0.45, 0.06, 0.01) * (1.0 - fres) * ${glass ? '0.15' : '0.3'};
        // la lampe embrase les cristaux qu'elle approche
        vec3 dl = vCW - uLampPos;
        totalEmissiveRadiance += vec3(1.0, 0.5, 0.18) * uLamp * exp(-dot(dl, dl) / 18.0) * (0.6 + fres * 1.8);
        // la lumière du cœur monte d'en bas : les faces tournées vers le fond s'allument à chaque battement
        vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        float down = 1.0 - smoothstep(-0.8, 0.1, dot(normal, upV));
        float deep = 1.0 - smoothstep(${(H0 - 120 * K).toFixed(2)}, ${(H0 - 100 * K).toFixed(2)}, vCW.y);
        totalEmissiveRadiance += vec3(1.0, 0.36, 0.08) * down * (0.25 + 0.75 * deep) * (0.12 + 0.3 * uPulse) * (0.6 + fres);
      }`
    );
  };
  const COUNT = isMobile ? 130 : 300;
  const crystals = new InstancedMesh(crystalGeo, crystalMat, COUNT);
  const o = new Object3D();
  const up = new Vector3(0, 1, 0);
  const inward = new Vector3();
  const q = new Quaternion();
  const tilt = new Quaternion();
  let placed = 0;
  // trois grandes grappes (une par formule), puis des cristaux épars sur toute la salle
  const clusters = [
    [0.4, 106, 1.6],
    [2.5, 110, 1.9],
    [4.6, 114, 1.7],
    [1.5, 103, 1.2],
    [3.6, 104, 1.3],
    [5.6, 108, 1.2],
    [1.0, 116, 1.1],
    [3.1, 117, 1.0],
  ];
  const put = (a, dM, len, spread) => {
    if (placed >= COUNT) return;
    // la base est prise dans la roche
    const R = wallR(a, dM) * 0.995;
    const x = Math.cos(a) * R;
    const z = Math.sin(a) * R;
    const y = H0 - dM * K;
    inward.set(-x, (rnd() - 0.3) * 0.8, -z).normalize();
    q.setFromUnitVectors(up, inward);
    tilt.setFromAxisAngle(new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), (rnd() - 0.5) * spread);
    o.position.set(x, y, z);
    o.quaternion.copy(tilt).multiply(q);
    const w = 0.6 + len * 0.28;
    o.scale.set(w, len, w);
    o.updateMatrix();
    crystals.setMatrixAt(placed++, o.matrix);
  };
  for (const [a0, d0, big] of clusters) {
    for (let k = 0; k < Math.round((isMobile ? 14 : 28) * big); k++) {
      const r = Math.sqrt(rnd());
      put(a0 + (rnd() - 0.5) * 0.55 * r, d0 + (rnd() - 0.5) * 5 * r, (1.4 + rnd() * 2.4) * big * (1 - r * 0.6), 0.9);
    }
  }
  // de petites grappes ailleurs dans la salle (jamais un cristal seul en l'air)
  while (placed < COUNT) {
    const a0 = rnd() * Math.PI * 2;
    const d0 = 103 + rnd() * 14;
    for (let k = 0; k < 5 && placed < COUNT; k++) put(a0 + (rnd() - 0.5) * 0.18, d0 + (rnd() - 0.5) * 1.4, 0.5 + rnd() * 1.1, 0.9);
  }
  crystals.instanceMatrix.needsUpdate = true;
  crystals.computeBoundingSphere();
  group.add(crystals);

  /* ── Des éboulis : des pierres tombées, posées sur les replats de la paroi ── */
  {
    const NS = isMobile ? 130 : 340;
    const sGeo = new IcosahedronGeometry(1, 0);
    const sp = sGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) sp.setY(i, sp.getY(i) * 0.62);
    sGeo.computeVertexNormals();
    // la roche de la salle, éclairée par sa lumière (et par la lampe) ; jamais de brume de surface
    const sMat = new MeshStandardMaterial({ roughness: 0.95, metalness: 0, flatShading: true, fog: false });
    sMat.onBeforeCompile = (sh) => {
      rockDetail(sh);
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          totalEmissiveRadiance += diffuseColor.rgb * (0.15 + 0.5 * max(dot(normal, upV), 0.0));
        }`
      );
    };
    sMat.customProgramCacheKey = () => 'relief-scree';
    const scree = new InstancedMesh(sGeo, sMat, NS);
    const o2 = new Object3D();
    const c2 = new Color();
    const k2 = new Color();
    const stratumAt = (d) => BOUNDS.filter((b) => d > b).length;
    let placed2 = 0;
    for (let tries = 0; placed2 < NS && tries < NS * 80; tries++) {
      const dM = 6 + rnd() * 112;
      // là où la paroi est taillée (corniches, niches), rien ne traîne ; ni dans la cuvette du cœur
      if ((dM > 41 && dM < 59) || (dM > 83 && dM < 97)) continue;
      const a = rnd() * Math.PI * 2;
      // seulement sur un replat : plus bas, la paroi avance
      if (wallR(a, dM) - wallR(a, dM + 0.5) < 0.22) continue;
      const heap = 1 + Math.floor(rnd() * 4);
      for (let k = 0; k < heap && placed2 < NS; k++) {
        const aa = a + (rnd() - 0.5) * 0.06;
        const dd = dM + 0.4 + rnd() * 0.3;
        const R = wallR(aa, dd);
        const sz = 0.16 + rnd() * rnd() * 0.7;
        o2.position.set(Math.cos(aa) * (R - sz * 0.6), H0 - dd * K + sz * 0.35, Math.sin(aa) * (R - sz * 0.6));
        o2.rotation.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28);
        o2.scale.set(sz * (0.8 + rnd() * 0.5), sz * (0.7 + rnd() * 0.5), sz * (0.8 + rnd() * 0.5));
        o2.updateMatrix();
        scree.setMatrixAt(placed2, o2.matrix);
        const st = STRATA[stratumAt(dd)];
        c2.copy(lin(st.b)).multiplyScalar(0.85 + rnd() * 0.4);
        k2.copy(lin(st.key)).multiplyScalar(st.keyAmt * 0.9);
        k2.r += 0.08;
        k2.g += 0.08;
        k2.b += 0.08;
        c2.multiply(k2);
        // (moins saturées : la même pierre que la paroi)
        const lum = c2.r * 0.3 + c2.g * 0.59 + c2.b * 0.11;
        c2.lerp(k2.setRGB(lum, lum, lum), 0.32);
        scree.setColorAt(placed2, c2);
        placed2++;
      }
    }
    scree.count = placed2;
    scree.instanceMatrix.needsUpdate = true;
    if (scree.instanceColor) scree.instanceColor.needsUpdate = true;
    scree.computeBoundingSphere();
    group.add(scree);
  }

  /* ── Méthode : quatre pierres d'ambre, une par étape, posées sur la veine ── */
  const beads = [];
  for (let k = 0; k < 4; k++) {
    const sd = 64 + k * 4;
    const sphi = 0.6 + (sd - 62) * 0.36;
    const r = wallR(sphi, sd) * 0.985;
    const mat = new MeshStandardMaterial({ color: '#7a2a0c', roughness: 0.25, emissive: '#ff7a2a', emissiveIntensity: 0.15 });
    const m = new Mesh(new IcosahedronGeometry(0.55, 2), mat);
    m.position.set(Math.cos(sphi) * r, H0 - sd * K, Math.sin(sphi) * r);
    m.userData.at = (sd - 62) / 16;
    m.userData.on = 0;
    group.add(m);
    beads.push(m);
  }
  const beadLight = new PointLight('#ff8a3a', 0, 14, 1.6);
  group.add(beadLight);

  /* ── Manifeste : un rai de jour tombe de l'ouverture et traverse la salle ── */
  const beamHitA = 5.64;
  const beamHit = new Vector3(Math.cos(beamHitA) * wallR(beamHitA, 36), H0 - 36 * K, Math.sin(beamHitA) * wallR(beamHitA, 36));
  const beamO = new Vector3(Math.cos(beamHitA + Math.PI) * 4.5, H0 - 0.3, Math.sin(beamHitA + Math.PI) * 4.5);
  const beamDir = beamHit.clone().sub(beamO);
  const beamLen = beamDir.length();
  beamDir.normalize();
  uniforms.uBeamO.value.copy(beamO);
  uniforms.uBeamD.value.copy(beamDir);
  uniforms.uBeamLen.value = beamLen;
  const beamInside = { value: 0 };
  const beamGeo = new CylinderGeometry(2.2, 6.8, beamLen, 48, 1, true);
  beamGeo.translate(0, -beamLen / 2, 0);
  const beam = new Mesh(
    beamGeo,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      toneMapped: false,
      uniforms: { uTime: TU.uTime, uSunCol: TU.uSunCol, uBeam: uniforms.uBeam, uLen: { value: beamLen }, uInside: beamInside },
      vertexShader: /* glsl */ `
        uniform float uLen;
        varying vec3 vW;
        varying vec3 vN;
        varying float vT;
        void main() {
          vT = -position.y / uLen;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunCol;
        uniform float uBeam;
        uniform float uInside;
        varying vec3 vW;
        varying vec3 vN;
        varying float vT;
        ${GLSL_NOISE}
        void main() {
          vec3 V = normalize(cameraPosition - vW);
          // un volume : dense au cœur, transparent sur les bords
          float edge = pow(abs(dot(normalize(vN), V)), 1.4);
          // la poussière dérive dans la lumière
          float n = 0.55 + vnoise(vW.xz * 0.45 + vec2(0.0, uTime * 0.12)) * 0.6 + vnoise(vec2(vW.y * 0.3 - uTime * 0.2, vW.x * 0.4)) * 0.5;
          // dans la lumière, on ne voit plus le faisceau : à peine un voile (sinon tout l'écran blanchit)
          float a = edge * smoothstep(0.0, 0.1, vT) * (1.0 - smoothstep(0.8, 1.0, vT)) * n * uBeam * (1.0 - 0.85 * uInside);
          gl_FragColor = vec4(uSunCol * 0.55, a);
        }`,
    })
  );
  beam.position.copy(beamO);
  beam.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), beamDir);
  beam.renderOrder = 6;
  beam.frustumCulled = false;
  group.add(beam);

  /* ── Manifeste : des racines pendent du plafond de la salle ── */
  const rootGeos = [];
  const ROOTS = isMobile ? 16 : 38;
  for (let i = 0; i < ROOTS; i++) {
    const a = rnd() * Math.PI * 2;
    const d0 = 17 + rnd() * 5;
    const r0 = wallR(a, d0) * 0.98;
    const len = 2.5 + rnd() * 5.5;
    const start = new Vector3(Math.cos(a) * r0, H0 - d0 * K, Math.sin(a) * r0);
    const pts = [start];
    const inward = new Vector3(-Math.cos(a), 0, -Math.sin(a));
    for (let k = 1; k <= 4; k++) {
      const t = k / 4;
      pts.push(
        start
          .clone()
          .addScaledVector(inward, t * (0.6 + rnd() * 0.8))
          .add(new Vector3((rnd() - 0.5) * 0.5 * t, -len * t, (rnd() - 0.5) * 0.5 * t))
      );
    }
    const g = new TubeGeometry(new CatmullRomCurve3(pts), 14, 0.04 + rnd() * 0.09, 5, false);
    // la racine s'affine vers le bas
    const pa = g.attributes.position;
    const center = new Vector3();
    const v = new Vector3();
    const path = new CatmullRomCurve3(pts);
    for (let k = 0; k < pa.count; k++) {
      const seg = Math.floor(k / 6) / 14;
      path.getPoint(Math.min(1, seg), center);
      v.fromBufferAttribute(pa, k).sub(center).multiplyScalar(1 - seg * 0.75).add(center);
      pa.setXYZ(k, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    // le long de la racine (0 au plafond → 1 à la pointe), et une graine par racine
    const hang = new Float32Array(pa.count);
    const seed = new Float32Array(pa.count).fill(rnd());
    for (let k = 0; k < pa.count; k++) hang[k] = Math.floor(k / 6) / 14;
    g.setAttribute('aHang', new BufferAttribute(hang, 1));
    g.setAttribute('aSeed', new BufferAttribute(seed, 1));
    rootGeos.push(g);
  }
  const sway = { value: 0 };
  const rootMat = new MeshStandardMaterial({ color: '#2e1c12', roughness: 0.92 });
  rootMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = TU.uTime;
    sh.uniforms.uSway = sway;
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'attribute float aHang;\nattribute float aSeed;\nuniform float uTime;\nuniform float uSway;\nvoid main() {')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float hh = aHang * aHang;
        transformed.x += sin(uTime * 0.7 + aSeed * 6.28) * hh * (0.12 + uSway * 0.7);
        transformed.z += cos(uTime * 0.55 + aSeed * 4.1) * hh * (0.1 + uSway * 0.6);`
      );
  };
  const roots = new Mesh(mergeGeometries(rootGeos), rootMat);
  roots.frustumCulled = false;
  group.add(roots);

  /* ── Lumières : la lampe de la main, la chaleur du fond ── */
  const lamp = new PointLight('#ffb27a', 0, 30, 1.6);
  group.add(lamp);
  const coreLight = new PointLight('#ff5a1f', 0, 70, 1.3);
  coreLight.position.set(0, H0 - 112 * K, 0);
  group.add(coreLight);

  /* ── Poussière de roche, en suspension dans la lumière ── */
  const DUST = isMobile ? 110 : 240;
  const dPos = new Float32Array(DUST * 3);
  const dSeed = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) {
    dSeed[i] = rnd();
    dPos[i * 3] = (rnd() - 0.5) * 20;
    dPos[i * 3 + 1] = rnd() * 30;
    dPos[i * 3 + 2] = (rnd() - 0.5) * 20;
  }
  const dGeo = new BufferGeometry();
  const dPosAttr = new BufferAttribute(dPos, 3).setUsage(DynamicDrawUsage);
  dGeo.setAttribute('position', dPosAttr);
  dGeo.setAttribute('aSeed', new BufferAttribute(dSeed, 1));
  const dustU = {
    uDpr: { value: 1 },
    uLampPos: uniforms.uLampPos,
    uLamp: uniforms.uLamp,
    uTime: TU.uTime,
    uDay: uniforms.uDay,
    uTop: uniforms.uTop,
    uBeamO: uniforms.uBeamO,
    uBeamD: uniforms.uBeamD,
    uBeamLen: uniforms.uBeamLen,
    uBeam: uniforms.uBeam,
  };
  const dust = new Points(
    dGeo,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      premultipliedAlpha: true, // (alpha 0 : ajout pur, ONE + ONE)
      toneMapped: false,
      uniforms: dustU,
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uDpr;
        uniform vec3 uLampPos;
        uniform float uLamp;
        uniform float uTime;
        uniform float uDay;
        uniform float uTop;
        uniform vec3 uBeamO;
        uniform vec3 uBeamD;
        uniform float uBeamLen;
        uniform float uBeam;
        varying float vA;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vec3 bp = position - uBeamO;
          float bt = clamp(dot(bp, uBeamD), 0.0, uBeamLen);
          float br = mix(2.2, 6.8, bt / uBeamLen);
          float inBeam = smoothstep(br, br * 0.4, length(bp - uBeamD * bt)) * uBeam;
          float dl = length(position - uLampPos);
          float depth = (uTop - position.y) / ${K.toFixed(3)};
          float tw = 0.6 + 0.4 * sin(uTime * (0.8 + aSeed) + aSeed * 30.0);
          // visibles dans la lumière : celle de la lampe, celle du jour en haut, la lueur du fond
          vA = (uLamp * exp(-dl * dl / 30.0) * 0.9 + exp(-depth * 0.09) * uDay * 0.25 + inBeam * 1.3 + smoothstep(90.0, 125.0, depth) * 0.3) * tw;
          gl_PointSize = (1.4 + aSeed * 2.2) * uDpr * clamp(10.0 / -mv.z, 0.4, 2.2);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(vec3(1.0, 0.68, 0.45) * exp(-d * d * 4.0) * vA, 0.0);
        }`,
    })
  );
  dust.frustumCulled = false;
  group.add(dust);

  /* ── La lampe : où la souris touche la paroi ── */
  const hitWall = (ray, out) => {
    const o2 = ray.origin;
    const d = ray.direction;
    // marche le long du rayon jusqu'à sortir du puits (rayon variable avec la profondeur)
    let t = 0.5;
    for (let k = 0; k < 90; k++) {
      const x = o2.x + d.x * t;
      const y = o2.y + d.y * t;
      const z = o2.z + d.z * t;
      const dM = (H0 - y) / K;
      if (dM < 0 || dM > 130) return false;
      const R = plugR(Math.atan2(z, x)) * shaftF(dM) * 0.98;
      if (Math.hypot(x, z) > R) {
        out.set(x, y, z);
        return true;
      }
      t += 0.35;
    }
    return false;
  };

  let dustT = 0;
  const look = new Vector3();
  const tmpB = new Vector3();
  const update = ({ dt, camera, ray, lampOn, method, dpr, visible, speed = 0 }) => {
    group.visible = visible;
    if (!visible) return;
    const camD = (H0 - camera.position.y) / K;
    // la géode s'éveille à l'approche (et se rendort si l'on remonte)
    const gTarget = smoothstep(camD, 92, 104);
    grow.value += (gTarget - grow.value) * (1 - Math.exp(-dt * 1.6));
    // dépassée et hors du regard (la caméra plonge vers le cœur) : on ne la dessine plus — le verre
    // coûte un second rendu de toute la scène
    camera.getWorldDirection(look);
    const behind = camD > 121 && look.y < -0.15;
    crystals.visible = grow.value > 0.002 && !behind;
    sway.value += (Math.min(1, speed * 2) - sway.value) * (1 - Math.exp(-dt * 2));
    dustU.uDpr.value = dpr;
    uniforms.uMethod.value = method;
    uniforms.uBeam.value = 1;
    // la caméra est-elle dans le faisceau ?
    tmpB.copy(camera.position).sub(beamO);
    const bt = Math.min(1, Math.max(0, tmpB.dot(beamDir) / beamLen));
    const br = 2.2 + 4.6 * bt;
    const bd = tmpB.addScaledVector(beamDir, -bt * beamLen).length();
    beamInside.value = 1 - smoothstep(bd, br * 0.8, br * 1.7);
    // les pierres d'ambre s'allument quand la veine les atteint
    let lit = null;
    for (const b of beads) {
      const target = method >= b.userData.at - 0.01 ? 1 : 0;
      b.userData.on += (target - b.userData.on) * (1 - Math.exp(-dt * 4));
      const on = b.userData.on;
      b.material.emissiveIntensity = 0.15 + on * 3.2;
      b.scale.setScalar(0.75 + on * 0.35 + on * Math.sin(performance.now() * 0.002 + b.userData.at * 9) * 0.04);
      if (on > 0.5) lit = b;
    }
    beadLight.intensity = lit ? 30 : 0;
    if (lit) beadLight.position.copy(lit.position).multiplyScalar(0.92);
    // la lampe suit la main (plus lourdement qu'à la surface : on est sous terre)
    let target = 0;
    if (lampOn && ray && hitWall(ray, lamp.position)) {
      // un peu en retrait de la paroi, pour éclairer la pierre et pas l'intérieur du mur
      const p = lamp.position;
      const r = Math.hypot(p.x, p.z);
      p.x *= (r - 1.6) / r;
      p.z *= (r - 1.6) / r;
      target = 1;
    } else {
      lamp.position.copy(camera.position).add(new Vector3(0, -1, 0));
      target = 0.55;
    }
    uniforms.uLamp.value += (target - uniforms.uLamp.value) * (1 - Math.exp(-dt * 5));
    uniforms.uLampPos.value.lerp(lamp.position, 1 - Math.exp(-dt * 8));
    lamp.intensity = 40 * uniforms.uLamp.value;
    const dM = (H0 - camera.position.y) / K;
    coreLight.intensity = 400 * smoothstep(dM, 88, 118);
    coreLight.position.y = H0 - Math.min(130, dM + 18) * K;

    // la poussière entoure toujours la caméra (elle se recycle quand on descend)
    dustT += dt;
    const cy = camera.position.y;
    for (let i = 0; i < DUST; i++) {
      const k = i * 3;
      dPos[k] += Math.sin(dustT * 0.2 + dSeed[i] * 30) * 0.05 * dt;
      dPos[k + 1] -= (0.12 + dSeed[i] * 0.2) * dt;
      dPos[k + 2] += Math.cos(dustT * 0.17 + dSeed[i] * 20) * 0.05 * dt;
      const rel = dPos[k + 1] - cy;
      if (rel < -16) dPos[k + 1] += 32;
      else if (rel > 16) dPos[k + 1] -= 32;
      const R = shaftR(clamp((H0 - dPos[k + 1]) / K, 0, 130)) * 0.9;
      const r = Math.hypot(dPos[k], dPos[k + 2]);
      if (r > R) {
        dPos[k] *= (R / r) * 0.5;
        dPos[k + 2] *= (R / r) * 0.5;
      }
    }
    dPosAttr.needsUpdate = true;
  };

  /**
   * Où se tient la caméra à une profondeur (m) : elle tourne lentement autour
   * de l'axe du puits ; dans une salle, elle regarde la paroi d'en face ; dans
   * un passage, elle regarde vers le bas.
   */
  const pose = (dM, outPos, outLook) => {
    const R = shaftR(dM);
    const ch = chamberSoft(dM);
    const th = 0.9 + dM * 0.05;
    const y = H0 - dM * K;
    const rc = R * (0.1 + 0.3 * ch);
    outPos.set(Math.cos(th) * rc, y + 1.2 * ch, Math.sin(th) * rc);
    const la = th + Math.PI + 0.35;
    const lr = R * (0.32 + 0.68 * ch);
    outLook.set(Math.cos(la) * lr, y - (7.5 - 6.5 * ch), Math.sin(la) * lr);
    return ch;
  };

  return { group, wall, crystals, uniforms, update, pose, rockMaterial: wall.material };
}

