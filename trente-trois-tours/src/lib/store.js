import { useSyncExternalStore } from 'react'
import { BOOKED_TONIGHT } from '../data/tables'

// Petit store global (sans dépendance) partagé entre la scène 3D et l'interface.
// phase : loading → street → entering → inside ⇄ table → seated ; inside ⇄ bar ; tour
const listeners = new Set()
let state = {
  phase: 'loading',
  ready: false,
  focusTable: null, // table regardée / sélectionnée
  nearby: null, // { kind: 'table'|'bar', id }
  hoverTable: null,
  menuOpen: null, // null | 'restaurant' | 'bar'
  reserveOpen: false,
  tableChosen: null,
  touring: false,
  doorOpen: false,
  quality: 'high',
  muted: true,
  reservations: loadReservations(),
}

function loadReservations() {
  try {
    return JSON.parse(localStorage.getItem('ttt-reservations') || '[]')
  } catch {
    return []
  }
}

export function getState() {
  return state
}

export function setState(patch) {
  const next = typeof patch === 'function' ? patch(state) : patch
  state = { ...state, ...next }
  if (next.reservations) {
    try {
      localStorage.setItem('ttt-reservations', JSON.stringify(state.reservations))
    } catch {
      /* stockage indisponible : la réservation reste en mémoire */
    }
  }
  listeners.forEach((l) => l())
}

export function subscribe(l) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useStore(selector = (s) => s) {
  return useSyncExternalStore(subscribe, () => selector(state), () => selector(state))
}

const today = () => new Date().toISOString().slice(0, 10)

export function isBooked(tableId, date = today()) {
  if (date === today() && BOOKED_TONIGHT.has(tableId)) return true
  return state.reservations.some((r) => r.table === tableId && r.date === date)
}

export function addReservation(r) {
  const ref = 'TTT-' + Math.random().toString(36).slice(2, 7).toUpperCase()
  setState((s) => ({ reservations: [...s.reservations, { ...r, ref }] }))
  return ref
}

// Accès de débogage : ajoutez ?debug à l'URL
if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug')) {
  window.__ttt = { getState, setState }
}
