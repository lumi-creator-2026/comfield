/**
 * Tiny mutable store shared by the DOM (GSAP/ScrollTrigger) and the WebGL loop.
 * Values are written by scroll handlers and read every frame — no React re-render.
 */
type Listener = () => void

export const world = {
  /** 0 → 1 while the hero scrolls away */
  hero: 0,
  /** 0 → 1 during the manifesto */
  manifesto: 0,
  /** 0 → 1 along the pinned passage */
  passage: 0,
  /** 0 (cold) → 1 (hot) — Rituel slider */
  heat: 0,
  /** dark veil over the canvas for legibility (0..1) */
  veil: 0,
  /** noise dissolve of the whole canvas (0..1) */
  dissolve: 0,
  /** normalized pointer, -1..1 */
  pointer: { x: 0, y: 0 },
  /** is the 3D canvas on screen at all */
  canvasActive: true,
  /** projected sea horizon, 0 (top) → 1 (bottom) of the viewport */
  horizon: 0.58,
  /** the WebGL scene has rendered its first frame */
  sceneReady: false,
}

const listeners = new Set<Listener>()
export const subscribe = (fn: Listener) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
export const emit = () => listeners.forEach((l) => l())

export function setHeat(v: number) {
  world.heat = Math.min(1, Math.max(0, v))
  emit()
}
