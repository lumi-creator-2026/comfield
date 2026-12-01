/**
 * LE CIEL — une heure du jour par palier.
 *
 * Départ de nuit, l'aube derrière la montagne, puis le jour qui se lève à
 * mesure qu'on monte, jusqu'à la lumière blanche du sommet. Le pied de page
 * retombe dans la nuit. Ces palettes sont partagées par le fond (le ciel
 * peint) et par la scène 3D (lumière, brume, perspective atmosphérique), pour
 * que l'horizon soit continu entre les deux.
 */

// couleur du haut du ciel = couleur du palier (voir levels.js)
export const SKY_TOP = ['#0a0a0c', '#5a1c07', '#9a3510', '#d9481a', '#ff5a1f', '#ffb08a', '#f4f1ec', '#0a0a0c'];
// bande lumineuse de l'horizon
export const HORIZON = ['#34180f', '#86452a', '#ad643f', '#d68d63', '#eeb087', '#f6d3b9', '#fbf0e4', '#34180f'];
// couleur du soleil (disque, halo, lumière)
export const SUN_COL = ['#ff7d40', '#ff9458', '#ffae7a', '#ffc9a2', '#ffdfc6', '#fff0e3', '#fffaf4', '#ff7d40'];
// hauteur de la lumière (degrés) : les ombres raccourcissent à mesure qu'on monte
export const LIGHT_EL = [7, 9, 12, 16, 21, 27, 34, 7];
// hauteur du disque dans le ciel (degrés) : posé sur l'horizon au départ
export const SKY_EL = [2.8, 3.8, 6, 11, 17, 23, 30, -1.5];
// force du halo
export const GLOW = [1, 0.9, 0.7, 0.55, 0.45, 0.4, 0.35, 1];
// contraste soleil / ombre : dramatique à l'aube, doux en plein jour
export const SUN_INT = [2.4, 2.1, 1.7, 1.25, 0.95, 0.7, 0.55, 2.4];
export const AMB = [0.85, 0.88, 0.9, 0.92, 0.95, 0.97, 1, 0.85];

// le soleil se lève à droite de la montagne, face au plan d'ouverture : la lande est à contre-jour
export const SUN_AZ = 182;
// les ombres portées sont précalculées pour ces deux hauteurs, puis fondues
export const LOW_EL = 7;
export const HIGH_EL = 34;

const toLin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
/** '#rrggbb' → [r, g, b] linéaires (espace de calcul de la lumière). */
export const linear = (hex) => [1, 3, 5].map((i) => toLin(parseInt(hex.slice(i, i + 2), 16) / 255));

/** Direction (x, y, z) d'un astre à l'azimut / la hauteur donnés (degrés). */
export function sunDir(az, el, out = [0, 0, 0]) {
  const a = (az * Math.PI) / 180;
  const e = (el * Math.PI) / 180;
  out[0] = Math.sin(a) * Math.cos(e);
  out[1] = Math.sin(e);
  out[2] = Math.cos(a) * Math.cos(e);
  return out;
}

/** Valeur d'une palette pour un palier continu (0 … 7). */
export function at(arr, lv) {
  const i = Math.max(0, Math.min(arr.length - 1, Math.floor(lv)));
  const j = Math.min(arr.length - 1, i + 1);
  const f = Math.max(0, Math.min(1, lv - i));
  return arr[i] + (arr[j] - arr[i]) * f;
}

/*
 * Halo du soleil (GLSL, couleurs linéaires) — la même fonction sert au ciel
 * et à la brume du paysage : le lointain se fond exactement dans le ciel.
 *   rd : direction du regard, sd : direction du soleil.
 */
export const GLSL_SKY = /* glsl */ `
vec3 skyGlow(vec3 rd, vec3 sd, vec3 sunCol, float amt) {
  float c = max(dot(rd, sd), 0.0);
  float c2 = c * c, c4 = c2 * c2, c8 = c4 * c4, c16 = c8 * c8, c64 = c16 * c16 * c16 * c16;
  float c512 = c64 * c64; c512 *= c512; c512 *= c512;
  vec2 a = rd.xz / max(length(rd.xz), 1e-4);
  vec2 b = sd.xz / max(length(sd.xz), 1e-4);
  float az = max(dot(a, b), 0.0);
  float az2 = az * az;
  // bande chaude le long de l'horizon, plus vive du côté du soleil
  float band = exp(-abs(rd.y + 0.012) * 16.0) * (0.25 + 0.75 * az2 * az2 * az2);
  return sunCol * amt * (0.035 * c4 + 0.11 * c16 + 0.36 * c64 + 1.1 * c512 + 0.2 * band);
}
vec3 skyColor(vec3 rd, vec3 top, vec3 hor) {
  float f = 1.0 - exp(-max(rd.y + 0.012, 0.0) * 7.5);
  return mix(hor, top, f);
}
`;
