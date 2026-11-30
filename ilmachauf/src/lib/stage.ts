/** Mutable store shared between DOM (GSAP/ScrollTrigger) and the WebGL loop — no React re-renders. */
export const stage = {
  intro: 0, // 0 → 1 : la ligne de cuivre se dessine et chauffe
  heroIn: 0, // 0 → 1 : passage du collecteur à la chaudière
  explode: 0, // 0 → 1 : vue éclatée pilotée au scroll
  heroOut: 0, // 0 → 1 : la scène s'efface après la vue éclatée
  pointer: { x: 0, y: 0 }, // -1 … 1
  active: true, // false = la scène 3D est hors champ → on arrête le rendu
}
if (import.meta.env.DEV) Object.assign(window, { __stage: stage })
export type Stage = typeof stage
