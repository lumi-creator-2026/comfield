/**
 * LE MOUVEMENT — un seul système d'easing et de durées pour tout le site
 * (les mêmes que l'entrée du hero ; équivalents CSS : --ease-out,
 * --ease-in-out, --dur-fast, --dur, --dur-slow dans main.css).
 */
export const EASE = {
  out: 'expo.out', // entrées, révélations
  inOut: 'expo.inOut', // rideaux, transitions plein écran
  soft: 'power3.out', // petites réactions (survol, ressorts courts)
};
export const DUR = {
  fast: 0.45, // réactions immédiates
  base: 0.8, // états, survols
  line: 1.15, // une ligne de titre qui sort de son masque
  slow: 1.4, // grands mouvements
};
export const STAGGER = {
  line: 0.11, // d'une ligne à la suivante
  item: 0.08, // d'un élément au suivant
};
