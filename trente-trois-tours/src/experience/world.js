import { TABLES } from '../data/tables'

// Géométrie de référence de la scène (mètres).
export const EYE = 1.62
export const ROOM = { x0: -4.8, x1: 4.8, z0: -15, z1: 0, h: 3.3 }
export const VERANDA = { x0: -4.6, x1: 4.6, z0: -25, z1: -15.2, h: 3.4 }
export const DOOR = { x: -4.0, w: 1.15 } // porte d'entrée (côté gauche de la façade, comme sur la photo)

export const STREET_CAM = { pos: [0, 1.55, 12.5], look: [0, 2.7, 0] }
export const INSIDE_START = { pos: [-3.3, EYE, -1.3], look: [-0.6, 1.45, -9] }
export const BAR_VIEW = { pos: [-1.75, 1.5, -7.6], look: [-4.7, 1.55, -7.8] }

// Zones où l'on peut marcher
const WALK = [
  { x0: -4.45, x1: 4.45, z0: -14.75, z1: -0.35 },
  { x0: -0.85, x1: 0.85, z0: -15.8, z1: -14.5 }, // passage vers la véranda
  { x0: -4.25, x1: 4.25, z0: -24.6, z1: -15.7 },
]

// Obstacles (rectangles) : bar, banquette, tables + chaises
const OBST = [
  { x0: -4.9, x1: -1.9, z0: -12.3, z1: -3.7 },
  { x0: 4.1, x1: 4.9, z0: -14.2, z1: -2.9 },
  ...TABLES.map((t) => {
    if (t.shape === 'rect') return { x0: t.x - 0.95, x1: t.x + 0.6, z0: t.z - 0.75, z1: t.z + 0.75 }
    if (t.shape === 'long') return { x0: t.x - 1.0, x1: t.x + 1.0, z0: t.z - 2.9, z1: t.z + 2.9 }
    return { x0: t.x - t.r - 0.45, x1: t.x + t.r + 0.45, z0: t.z - t.r - 0.45, z1: t.z + t.r + 0.45 }
  }),
]

const R = 0.22
const inRect = (x, z, r, pad = 0) => x >= r.x0 + pad && x <= r.x1 - pad && z >= r.z0 + pad && z <= r.z1 - pad
export function canStand(x, z) {
  if (!WALK.some((w) => inRect(x, z, w))) return false
  return !OBST.some((o) => x > o.x0 - R && x < o.x1 + R && z > o.z0 - R && z < o.z1 + R)
}

// Visite automatique : positions + points regardés
export const TOUR = [
  { pos: [-3.2, EYE, -1.4], look: [0, 1.5, -9] },
  { pos: [-0.8, EYE, -3.0], look: [3.6, 1.0, -4.2] },
  { pos: [-1.2, 1.55, -6.0], look: [-4.6, 1.6, -7.2] },
  { pos: [0.4, EYE, -8.6], look: [3.6, 1.1, -10.6] },
  { pos: [-0.6, 1.7, -12.4], look: [-4.2, 1.8, -9.5] },
  { pos: [0, 1.7, -15.2], look: [0, 1.9, -22] },
  { pos: [0.1, 1.8, -17.2], look: [-2.2, 0.9, -20.5] },
  { pos: [0.2, 1.7, -22.8], look: [1.9, 0.8, -21.4] },
  { pos: [0.1, 1.75, -19], look: [0, 1.6, -6] },
  { pos: [1.2, EYE, -11], look: [0.4, 1.5, -1] },
  { pos: [0.6, EYE, -4.2], look: [-3.2, 1.4, -1.2] },
]
