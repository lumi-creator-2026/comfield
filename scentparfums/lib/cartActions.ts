'use client';

import { impulse, runtime } from './runtime';
import { useCart, useExperience } from './store';

/** Ajoute au panier et fait s'envoler le flacon vers l'icône panier. */
export function addToCart(slug: string, quantite = 1, fallbackEl?: HTMLElement | null) {
  useCart.getState().add(slug, quantite);
  let pt = useExperience.getState().webgl ? runtime.project?.(slug) ?? null : null;
  if (!pt && fallbackEl) {
    const r = fallbackEl.getBoundingClientRect();
    pt = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  pt ??= { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  useExperience.getState().flyToCart(slug, pt.x, pt.y);
  impulse(slug, 9);
}
