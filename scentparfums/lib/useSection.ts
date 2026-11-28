'use client';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useRef } from 'react';
import { runtime, type Navigator, type SectionId } from './runtime';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

/**
 * Relie une section DOM « épinglée » (sticky) à la scène 3D :
 *  - enter : 0 → 1 pendant que la section monte dans l'écran
 *  - inner : 0 → 1 pendant la phase épinglée
 * Enregistre aussi le navigateur (flèches, swipe) actif pendant la section.
 */
export function useSection(id: SectionId, opts: { navigator?: (inner: () => ScrollTrigger | null) => Navigator; enabled?: boolean } = {}) {
  const ref = useRef<HTMLElement>(null);
  const innerST = useRef<ScrollTrigger | null>(null);
  const enabled = opts.enabled ?? true;
  const makeNav = opts.navigator;

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    const nav = makeNav?.(() => innerST.current) ?? null;
    const enter = ScrollTrigger.create({
      trigger: el,
      start: 'top bottom',
      end: 'top top',
      onUpdate: (s) => {
        runtime.scroll[id].enter = s.progress;
      },
      onRefresh: (s) => {
        runtime.scroll[id].enter = s.progress;
      },
    });
    const inner = ScrollTrigger.create({
      trigger: el,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (s) => {
        runtime.scroll[id].inner = s.progress;
      },
      onRefresh: (s) => {
        runtime.scroll[id].inner = s.progress;
      },
      onToggle: (s) => {
        if (s.isActive) {
          runtime.activeSection = id;
          runtime.navigator = nav;
        } else if (runtime.navigator === nav) {
          runtime.navigator = null;
        }
      },
    });
    innerST.current = inner;
    return () => {
      enter.kill();
      inner.kill();
      innerST.current = null;
      if (runtime.navigator === nav) runtime.navigator = null;
    };
  }, [id, enabled, makeNav]);

  return ref;
}

/** Fait défiler (en douceur via Lenis) jusqu'à l'arrêt `index` d'une section épinglée. */
export function scrollToStop(st: ScrollTrigger | null, index: number, n: number) {
  if (!st) return;
  const inner = (index + 0.25) / (n - 1 + 0.5);
  const y = st.start + inner * (st.end - st.start);
  if (runtime.lenis) runtime.lenis.scrollTo(y, { duration: 1.3 });
  else window.scrollTo({ top: y, behavior: 'smooth' });
}

export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  if (runtime.lenis) runtime.lenis.scrollTo(el, { duration: 1.8 });
  else el.scrollIntoView({ behavior: 'smooth' });
}
