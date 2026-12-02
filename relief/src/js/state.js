// État partagé entre les animations DOM et la scène 3D.
export const state = {
  methodProgress: 0, // 0 → 1 pendant la Méthode (le relief se reconstruit)
  level: 0, // strate en cours (0 = surface … 7 = fond), valeur continue
  bgHex: '#0a0a0c', // couleur du fond au palier en cours
};
