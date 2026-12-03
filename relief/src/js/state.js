// État partagé entre les animations DOM et la scène 3D.
export const state = {
  level: 0, // strate en cours (0 = surface … 7 = fond), valeur continue
  bgHex: '#0a0a0c', // couleur du fond au palier en cours
  depth: 0, // profondeur affichée par le profondimètre (m) : la caméra la suit
  method: 0, // avancée de la méthode (0 → 1) : la veine de résine se dessine
  coreBeat: 0, // un choix dans le formulaire : le noyau bat plus fort
  coreBurst: 0, // la demande est envoyée : le noyau répond
  heartbeat: 0, // chaque battement du noyau (pour le son)
  rockHit: 0, // un éclat du sol heurte la paroi en tombant (pour le son)
  rockGain: 0, // … et la force du choc, atténuée par la distance
};
