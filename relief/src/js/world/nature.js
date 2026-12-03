/**
 * LA MATIÈRE DU PAYSAGE (GLSL partagé) — un vrai sol de lande d'altitude,
 * façon Hautes Fagnes à l'aube :
 *  - des prés d'herbe dorée (molinie), plus verts dans les creux, piqués de
 *    fougères rousses et de bruyère brunie ;
 *  - des bancs de roche stratifiée sur les ressauts (grès, schiste), avec
 *    leurs lits, leurs fissures et leurs éboulis ;
 *  - de la terre nue au pied des ressauts.
 * Tout est procédural (aucune image à télécharger) et anti-crénelé : le
 * détail fin s'efface de lui-même quand il devient plus petit qu'un pixel.
 */

export const GLSL_NOISE = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y) - 0.5;
}
// bruit fractal centré (≈ -0.5 … 0.5) ; fp = taille d'un pixel dans l'unité du bruit
float fbmAA(vec2 p, float fp, int oct) {
  float v = 0.0, a = 0.5, f = 1.0;
  for (int i = 0; i < 6; i++) {
    if (i >= oct) break;
    v += a * vnoise(p * f + float(i) * 17.31) * (1.0 - smoothstep(0.3, 0.7, fp * f));
    f *= 2.03;
    a *= 0.5;
  }
  return v;
}
vec3 srgb(vec3 c) { return pow(c, vec3(2.2)); }
`;

/*
 * Couleurs de la lande (sRGB → linéaire). m1, m2 : variations à grande et
 * moyenne échelle (les mêmes pour le sol et pour les brins d'herbe posés dessus).
 */
export const GLSL_MEADOW = /* glsl */ `
vec3 meadowColor(float m1, float m2, float m3) {
  vec3 gold = srgb(vec3(0.66, 0.56, 0.31));
  vec3 straw = srgb(vec3(0.76, 0.67, 0.45));
  vec3 olive = srgb(vec3(0.43, 0.42, 0.23));
  vec3 deep = srgb(vec3(0.24, 0.27, 0.14));
  vec3 bracken = srgb(vec3(0.56, 0.31, 0.15));
  vec3 heath = srgb(vec3(0.36, 0.26, 0.2));
  vec3 c = mix(olive, gold, smoothstep(-0.18, 0.2, m1));
  c = mix(c, deep, smoothstep(0.05, 0.3, -m1 - m2 * 0.6) * 0.8);
  c = mix(c, straw, smoothstep(0.12, 0.32, m2) * 0.55);
  // fougères rousses et bruyère : par plaques
  c = mix(c, bracken, smoothstep(0.16, 0.3, m2 - m1 * 0.5) * 0.85);
  c = mix(c, heath, smoothstep(0.2, 0.34, -m2 + m1 * 0.3) * 0.7);
  return c * (0.82 + 0.4 * m3);
}
`;

/** Normale perturbée par une hauteur scalaire (gradient de surface, sans tangentes). */
export const GLSL_BUMP = /* glsl */ `
vec3 bumpNormal(vec3 n, vec3 pos, float h, float k) {
  vec3 dpdx = dFdx(pos);
  vec3 dpdy = dFdy(pos);
  float dhdx = dFdx(h);
  float dhdy = dFdy(h);
  vec3 r1 = cross(dpdy, n);
  vec3 r2 = cross(n, dpdx);
  float det = dot(dpdx, r1);
  vec3 grad = sign(det) * (dhdx * r1 + dhdy * r2);
  return normalize(abs(det) * n - k * grad);
}
`;
