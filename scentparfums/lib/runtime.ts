import type * as THREE from 'three';
import type Lenis from 'lenis';

/**
 * État mutable partagé entre le DOM (scroll, gestes) et la scène 3D.
 * Volontairement hors de React : lu et écrit à chaque frame sans re-render.
 */

export type SectionId = 'curtain' | 'oman-150' | 'oman-100' | 'maisons' | 'coffret';

export interface ScrollProgress {
  enter: number; // 0 → 1 pendant que la section entre dans l'écran
  inner: number; // 0 → 1 pendant la phase épinglée (sticky)
}

export interface BottlePhysics {
  rotY: number;
  rotX: number;
  velY: number;
  velX: number;
  grabbed: boolean;
  hover: number; // 0 → 1 amorti
  slosh: number; // amplitude du liquide
  sloshVel: number;
  lastInteraction: number;
}

export interface BottleHandle {
  slug: string;
  group: THREE.Object3D; // groupe positionné dans le monde (sans lévitation)
  physics: BottlePhysics;
}

export type Navigator = {
  /** index courant et nombre d'arrêts */
  go: (dir: 1 | -1) => void;
  /** drag sur zone vide (px, fin du geste, vélocité px/ms) */
  dragEmpty?: (dx: number, last: boolean, vx: number) => void;
};

export const runtime = {
  lenis: null as Lenis | null,
  scroll: {
    curtain: { enter: 0, inner: 0 },
    'oman-150': { enter: 0, inner: 0 },
    'oman-100': { enter: 0, inner: 0 },
    maisons: { enter: 0, inner: 0 },
    coffret: { enter: 0, inner: 0 },
  } as Record<SectionId, ScrollProgress>,
  /** Angle courant du carrousel des Maisons (radians). */
  ringAngle: 0,
  /** Progression du rassemblement final dans le Coffret (0 → 1). */
  gather: 0,
  /** Mise en lumière « hero » (rotation lente de Dafwa). */
  heroAmount: 1,
  /** Ambiance ambrée de la collection 100 ml (0 → 1). */
  amber: 0,
  /** Rotation libre supplémentaire du carrousel (drag sur zone vide). */
  carouselOffset: 0,
  carouselVel: 0,
  carouselDragging: false,
  /** Parallaxe normalisée −1 → 1 (curseur ou gyroscope). */
  parallax: { x: 0, y: 0 },
  parallaxTarget: { x: 0, y: 0 },
  /** Point de mise au point (profondeur de champ) en coordonnées monde. */
  focusPoint: { x: 0, y: 0.7, z: 0 },
  /** Zoom de la fiche produit (1 = défaut). */
  zoom: 1,
  zoomTarget: 1,
  bottles: new Map<string, BottleHandle>(),
  camera: null as THREE.PerspectiveCamera | null,
  /** Projection écran d'un flacon, fournie par la scène 3D. */
  project: null as ((slug: string) => { x: number; y: number } | null) | null,
  grabbedSlug: null as string | null,
  pointerDownAt: { x: 0, y: 0, t: 0 },
  dragDistance: 0,
  navigator: null as Navigator | null,
  activeSection: 'hero' as 'hero' | SectionId | 'after',
  /** true quand la scène est entièrement recouverte par le DOM (footer…). */
  canvasHidden: false,
};

export function impulse(slug: string | null, vy: number, vx = 0) {
  if (!slug) return;
  const b = runtime.bottles.get(slug);
  if (!b) return;
  b.physics.velY += vy;
  b.physics.velX += vx;
  b.physics.lastInteraction = performance.now();
}
