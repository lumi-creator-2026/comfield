// État partagé entre les animations DOM et la scène 3D.
export const state = {
  methodProgress: 0, // 0 → 1 pendant la Méthode (le relief se reconstruit)
  giantHover: false, // survol du mot géant du pied de page
  level: 0, // palier en cours (0 = départ … 6 = sommet), valeur continue
  bgHex: '#0a0a0c', // couleur du fond au palier en cours
  lineHex: '#ff5a1f', // couleur des courbes de niveau du paysage
  inkDark: 0, // 1 quand l'encre est foncée (paliers clairs)
  skyLevel: 0, // palier continu 0 … 7 (heure du jour)
  sky: null, // caméra et soleil de la scène 3D, pour peindre le ciel du fond
  worldLive: false, // la scène 3D anime le ciel image par image
  drawBackdrop: null, // peint le fond (fourni par levels.js)
  rustle: 0, // la main frôle les herbes (0 … 1), pour le son
  rustlePan: 0, // et à quel endroit de l'écran (−1 gauche … 1 droite)
  wind: 0, // force du vent sur la lande (rafales comprises)
  sfx: null, // bruitages ponctuels (fournis par sound.js)
};
