import { DOCKS, ENTRY_DOCK, STATIC_DOCKED } from './layout';

/** Mutable simulation state shared between animated objects (no React). */
export const sim = {
  /** Door openness per dock 0..1 (the camera's entry dock stays open). */
  doors: DOCKS.map((_, i): number => (STATIC_DOCKED.includes(i) || i === ENTRY_DOCK ? 1 : 0)),
  /** Live positions of people (for overlay rings). */
  people: [] as { x: number; z: number }[],
};
