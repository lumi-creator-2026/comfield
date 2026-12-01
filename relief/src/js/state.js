// État partagé entre les animations DOM et la scène 3D.
export const state = {
  methodProgress: 0, // 0 → 1 pendant la section Méthode (le relief se reconstruit)
  giantHover: false, // survol du mot géant du pied de page
};
