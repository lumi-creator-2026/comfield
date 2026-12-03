/**
 * LE MONDE — mesures communes (fil principal et worker).
 *
 * Le monolithe se dresse au centre d'une clairière, sur un replat (H0). Le
 * soleil se lève derrière lui (azimut SUN_AZ, voir sky.js) : depuis la
 * caméra, le logo est à contre-jour, sa résine s'allume.
 *
 * Autour de lui, le « bouchon » : la zone de sol qui se fendra puis tombera
 * dans le puits. Son bord est irrégulier (quelques harmoniques) ; ses éclats
 * sont les cellules d'un diagramme de Voronoï dont les germes sont tirés une
 * fois pour toutes. Le même bord et les mêmes germes servent au sol (fissures
 * lumineuses, puis disparition), aux éclats (JS) et au puits.
 */

export const SIZE = 340; // côté du terrain (unités 3D ≈ mètres)
export const H0 = 6; // altitude de la clairière du monolithe
export const PLUG_R = 9.5; // rayon moyen du bouchon
export const SEEDS_N = 26; // nombre d'éclats

/** Rayon du bord du bouchon dans la direction a (radians). */
export function plugR(a) {
  return PLUG_R * (1 + 0.1 * Math.sin(3 * a + 1.1) + 0.06 * Math.sin(7 * a + 2.3) + 0.035 * Math.sin(13 * a + 0.4));
}

/** Le même bord, en GLSL (p = position xz relative au centre). */
export const GLSL_PLUG = /* glsl */ `
float plugR(float a) {
  return ${PLUG_R.toFixed(2)} * (1.0 + 0.1 * sin(3.0 * a + 1.1) + 0.06 * sin(7.0 * a + 2.3) + 0.035 * sin(13.0 * a + 0.4));
}
float plugDist(vec2 p) { return length(p) - plugR(atan(p.y, p.x)); }
`;

/** Germes des éclats (déterministes) : serrés près du monolithe, plus larges vers le bord. */
export function plugSeeds() {
  let s = 20260601;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [];
  let guard = 0;
  while (out.length < SEEDS_N && guard++ < 5000) {
    const a = rnd() * Math.PI * 2;
    const r = Math.pow(rnd(), 0.62) * PLUG_R * 1.02;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const minD = 1.6 + r * 0.18;
    if (out.some(([px, pz]) => Math.hypot(px - x, pz - z) < minD)) continue;
    out.push([x, z]);
  }
  return out;
}
