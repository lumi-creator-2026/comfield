import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { reducedMotion } from './env.js';

gsap.registerPlugin(ScrollTrigger);

/** Défilement fluide Lenis, synchronisé avec le ticker GSAP / ScrollTrigger. */
export let lenis = null;

export function initScroll() {
  if (reducedMotion) return null;
  lenis = new Lenis({
    duration: 1.15,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  return lenis;
}

/** Défile jusqu'à une cible (élément ou sélecteur), avec ou sans Lenis. */
export function scrollToTarget(target, { offset = -90, onComplete } = {}) {
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (!el) return;
  if (lenis) {
    lenis.scrollTo(el, { offset, duration: 1.4, onComplete });
  } else {
    const y = el.getBoundingClientRect().top + window.scrollY + offset;
    window.scrollTo({ top: y, behavior: reducedMotion ? 'auto' : 'smooth' });
    if (onComplete) setTimeout(onComplete, reducedMotion ? 0 : 700);
  }
}

/** Les liens d'ancre internes passent par Lenis et déplacent le focus clavier sur la cible. */
export function initAnchors() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href*="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const url = new URL(a.href, location.href);
    if (url.pathname !== location.pathname || !url.hash || url.hash === '#') return;
    const target = document.querySelector(url.hash);
    if (!target) return;
    e.preventDefault();
    scrollToTarget(target, {
      onComplete: () => {
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      },
    });
    history.replaceState(null, '', url.hash);
  });
}

export { gsap, ScrollTrigger };
