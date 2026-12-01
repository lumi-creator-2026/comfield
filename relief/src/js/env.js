// Détection des capacités, partagée par tous les modules.
const mq = (q) => window.matchMedia(q);

export const reducedMotion = mq('(prefers-reduced-motion: reduce)').matches;
export const finePointer = mq('(hover: hover) and (pointer: fine)').matches;
export const isMobile = mq('(max-width: 767px)').matches || !finePointer;

/*
 * Taille stable des toiles WebGL. Sur téléphone, la barre d'adresse apparaît et
 * disparaît pendant le défilement : la hauteur visible change sans cesse. Les
 * toiles prennent la plus grande hauteur possible (100lvh) et ne sont
 * redimensionnées que si la largeur change vraiment : l'image ne saute jamais.
 */
let probe = null;
export function viewport() {
  if (finePointer) return { w: innerWidth, h: innerHeight };
  if (!probe) {
    probe = document.createElement('div');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100vh;height:100lvh;visibility:hidden;pointer-events:none';
    document.body.appendChild(probe);
  }
  return { w: innerWidth, h: Math.max(innerHeight, probe.offsetHeight || 0) };
}
export function onViewportResize(fn) {
  let last = viewport();
  window.addEventListener('resize', () => {
    const v = viewport();
    // la barre d'adresse qui se replie ou revient ne compte pas ; un écran qui grandit, si
    if (finePointer || v.w !== last.w || v.h > last.h || last.h - v.h > 160) {
      last = v;
      fn(v);
    }
  });
}

/** Fixe la hauteur affichée d'une toile (téléphones) : elle correspond toujours à l'image calculée. */
export function fitCanvas(canvas, h) {
  if (!finePointer) canvas.style.height = `${h}px`;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
