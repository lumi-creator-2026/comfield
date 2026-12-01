import { gsap } from './scroll.js';
import { $, $$, reducedMotion } from './env.js';

/**
 * Transitions entre pages en rideau orange : les couches (brun → orange)
 * montent et couvrent l'écran, la page suivante s'ouvre en les retirant.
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
  gsap.set(layers, { yPercent: 0 });
  gsap.to(layers.slice().reverse(), {
    yPercent: -100,
    duration: 0.7,
    stagger: 0.06,
    ease: 'expo.inOut',
    delay: 0.05,
    onComplete: () => {
      curtain.classList.remove('is-covering');
      gsap.set(layers, { clearProps: 'transform' });
    },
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
    gsap.fromTo(
      layers,
      { yPercent: 100 },
      {
        yPercent: 0,
        duration: 0.6,
        stagger: 0.06,
        ease: 'expo.inOut',
        onComplete: () => (location.href = url.href),
      }
    );
  });

  // retour arrière depuis le cache : on retire le rideau
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
      curtain.classList.remove('is-covering');
      gsap.set(layers, { clearProps: 'transform' });
    }
  });
}
