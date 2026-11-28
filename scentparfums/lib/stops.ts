import { byCollection, products } from '@/data/products';

/** Fonctions pures partagées par le DOM et la scène (sans dépendance à three). */

export const RING_STEP = (Math.PI * 2) / byCollection('maisons').length;
export const allSlugs = products.map((p) => p.slug);

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
export const clamp01 = (t: number) => clamp(t, 0, 1);
export const degToRad = (d: number) => (d * Math.PI) / 180;

/** Index flottant d'une rangée épinglée, avec un temps d'arrêt aux extrémités. */
export function stopIndex(inner: number, n: number) {
  const f = clamp01(inner) * (n - 1 + 0.5) - 0.25;
  return clamp(f, 0, n - 1);
}

/** Pondération qui « marque l'arrêt » devant chaque flacon (dérivée nulle aux entiers). */
export function dwell(f: number) {
  const i = Math.floor(f);
  const x = f - i;
  return i + x - Math.sin(x * Math.PI * 2) / (Math.PI * 2);
}
