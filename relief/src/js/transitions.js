import { gsap } from './scroll.js';
import { $, $$, reducedMotion } from './env.js';

/**
 * Transitions entre pages en rideau orange : les couches (brun → orange)
 * montent et couvrent l'écran, la page suivante s'ouvre en les retirant.
 * Le bord qui avance est bombé, comme une matière souple qui coule, et
 * s'aplatit en arrivant (variables --wt / --wb, en vh).
 */
const KEY = 'relief:curtain';

export function curtainIn() {
  const curtain = $('[data-curtain]');
  let pending = false;
  try {
    pending = sessionStorage.getItem(KEY) === '1';
    sessionStorage.removeItem(KEY);
  } catch {
    /* rien */
  }
  if (!curtain || !pending || reducedMotion) return;
  const layers = $$('i', curtain);
  curtain.classList.add('is-covering');
  gsap.set(layers, { yPercent: 0, '--wt': 0, '--wb': 0 });
  const tl = gsap.timeline({
    delay: 0.05,
    onComplete: () => {
      curtain.classList.remove('is-covering');
      gsap.set(layers, { clearProps: 'transform,--wt,--wb' });
    },
  });
  layers
    .slice()
    .reverse()
    .forEach((l, i) => {
      tl.to(l, { yPercent: -100, duration: 0.8, ease: 'expo.inOut' }, i * 0.06)
        // le bord du bas traîne en se courbant pendant la montée
        .to(l, { '--wb': 16, duration: 0.4, ease: 'power2.in' }, i * 0.06)
        .to(l, { '--wb': 0, duration: 0.4, ease: 'power2.out' }, i * 0.06 + 0.4);
    });
}

export function initPageTransitions() {
  const curtain = $('[data-curtain]');
  if (!curtain || reducedMotion) return;
  const layers = $$('i', curtain);

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target === '_blank' || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname) return; // simple ancre : géré par Lenis
    e.preventDefault();
    try {
      sessionStorage.setItem(KEY, '1');
    } catch {
      /* rien */
    }
    curtain.classList.add('is-covering');
    const tl = gsap.timeline({ onComplete: () => (location.href = url.href) });
    layers.forEach((l, i) => {
      tl.fromTo(l, { yPercent: 100, '--wt': 0, '--wb': 0 }, { yPercent: 0, duration: 0.7, ease: 'expo.inOut' }, i * 0.06)
        // le bord qui monte se bombe, puis s'aplatit en couvrant l'écran
        .to(l, { '--wt': 18, duration: 0.35, ease: 'power2.in' }, i * 0.06)
        .to(l, { '--wt': 0, duration: 0.35, ease: 'power2.out' }, i * 0.06 + 0.35);
    });
  });

  // retour arrière depuis le cache : on retire le rideau
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
      curtain.classList.remove('is-covering');
      gsap.set(layers, { clearProps: 'transform,--wt,--wb' });
    }
  });
}
