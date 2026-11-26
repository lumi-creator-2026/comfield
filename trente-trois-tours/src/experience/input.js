import * as THREE from 'three'
// État d'entrée partagé (mutable, hors React pour éviter les re-rendus à 60 i/s)
export const input = {
  move: { x: 0, y: 0 }, // joystick : x = latéral, y = avant
  keys: new Set(),
  look: { dx: 0, dy: 0 },
  wheel: 0,
  interacted: 0, // horodatage de la dernière action utilisateur (arrête la visite auto)
}
export const focus = { target: new THREE.Vector3(0, 1, -5), distance: 3 }
