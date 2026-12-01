// État partagé entre les animations DOM et la scène 3D.
export const state = {
  methodProgress: 0, // 0 → 1 pendant la Méthode (le relief se reconstruit)
  giantHover: false, // survol du mot géant du pied de page
  level: 0, // palier en cours (0 = départ … 6 = sommet), valeur continue
  bgHex: '#0a0a0c', // couleur du fond au palier en cours
  lineHex: '#ff5a1f', // couleur des courbes de niveau du paysage
  inkDark: 0, // 1 quand l'encre est foncée (paliers clairs)
};
