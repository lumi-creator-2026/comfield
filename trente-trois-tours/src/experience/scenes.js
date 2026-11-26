// Scènes = vraies photos du restaurant + carte de profondeur (public/depth).
// Les positions (u, v) sont en fraction de la photo : 0,0 = coin haut gauche.
import { asset } from '../lib/asset'

const S = (id, file, extra) => ({ id, img: asset(`images/${file}.jpg`), depth: asset(`depth/${file}.png`), ...extra })

export const SCENES = {
  rue: S('rue', 'facade-nuit', {
    title: 'Place Communale',
    focus: [0.5, 0.55],
    cam: { y: -0.2, os: 1.05 },
    par: { kf: 0.3, kn: 1.1, px: 0.05, gain: 1.25 },
    door: [0.208, 0.555],
  }),
  salle: S('salle', 'salle', {
    title: 'La salle',
    focus: [0.5, 0.45],
    cam: { y: -0.05 },
    par: { kf: 0.25, kn: 0.95, px: 0.04 },
    bar: [0.16, 0.5],
    exits: [{ to: 'terrasse', u: 0.645, v: 0.415, label: 'La terrasse' }],
  }),
  veranda: S('veranda', 'veranda', {
    title: 'La véranda',
    focus: [0.55, 0.42],
    cam: { y: 0 },
    par: { kf: 0.25, kn: 1.0, px: 0.04 },
    exits: [],
  }),
  terrasse: S('terrasse', 'facade-jour', {
    title: 'La terrasse',
    focus: [0.5, 0.5],
    cam: { y: 0.1 },
    par: { kf: 0.25, kn: 1.0, px: 0.04, gain: 1.15 },
    exits: [{ to: 'salle', u: 0.12, v: 0.37, label: 'Entrer dans la salle' }],
  }),
  // vues « assis à table »
  assis1: S('assis1', 'cotes-agneau', { focus: [0.55, 0.62], par: { kf: 0.3, kn: 1.2, px: 0.05 } }),
  assis2: S('assis2', 'brochettes-agneau-aperitif', { focus: [0.5, 0.7], par: { kf: 0.3, kn: 1.2, px: 0.05 } }),
}

export const SPACES = ['salle', 'veranda', 'terrasse']

// Plan de salle. `seat` = vue utilisée une fois assis.
export const TABLES = [
  { id: 1, scene: 'salle', u: 0.475, v: 0.475, min: 2, max: 4, label: 'Côté vitrine', seat: 'assis1' },
  { id: 2, scene: 'salle', u: 0.66, v: 0.485, min: 2, max: 4, label: 'Banquette', seat: 'assis1' },
  { id: 3, scene: 'salle', u: 0.74, v: 0.525, min: 2, max: 4, label: 'Banquette', seat: 'assis1' },
  { id: 4, scene: 'salle', u: 0.84, v: 0.585, min: 2, max: 4, label: 'Banquette', seat: 'assis1' },
  { id: 5, scene: 'salle', u: 0.9, v: 0.69, min: 2, max: 4, label: 'Banquette', seat: 'assis1' },
  { id: 6, scene: 'veranda', u: 0.27, v: 0.585, min: 2, max: 4, label: 'Table haute', seat: 'assis2' },
  { id: 7, scene: 'veranda', u: 0.53, v: 0.42, min: 8, max: 12, label: 'Grande tablée', seat: 'assis2' },
  { id: 8, scene: 'veranda', u: 0.79, v: 0.395, min: 10, max: 16, label: 'Grande tablée', seat: 'assis2' },
  { id: 9, scene: 'veranda', u: 0.88, v: 0.545, min: 6, max: 8, label: 'Table ovale', seat: 'assis2' },
  { id: 10, scene: 'terrasse', u: 0.53, v: 0.6, min: 2, max: 4, label: 'Terrasse', seat: 'assis1' },
  { id: 11, scene: 'terrasse', u: 0.13, v: 0.56, min: 2, max: 4, label: 'Terrasse', seat: 'assis1' },
  { id: 12, scene: 'terrasse', u: 0.33, v: 0.52, min: 2, max: 4, label: 'Terrasse', seat: 'assis1' },
  { id: 13, scene: 'terrasse', u: 0.63, v: 0.525, min: 2, max: 4, label: 'Terrasse', seat: 'assis1' },
]

// Démonstration de l'état « indisponible » : à relier au vrai planning de réservations.
export const BOOKED_TONIGHT = new Set([3, 8, 12])

export const pad = (n) => String(n).padStart(2, '0')
export const capacity = (t) => (t.min === t.max ? `${t.min} personnes` : `${t.min} — ${t.max} personnes`)
export const spaceName = (id) => SCENES[id]?.title
