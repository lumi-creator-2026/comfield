import { gsap } from './scroll.js';
import { $, $$, reducedMotion } from './env.js';

/**
 * Préchargement (≤ 1,5 s) : le relief se construit couche par couche (du grand
 * carré brun au sommet blanc), les lettres se tracent, le point du « i » tombe
 * avec un rebond, puis le rideau s'ouvre vers le haut.
 * La promesse est résolue au moment où le hero commence à apparaître.
 * Joué une fois par session (les visites suivantes arrivent directement).
 */
export function runPreloader() {
  const root = $('[data-preloader]');
  let seen = false;
  try {
    seen = sessionStorage.getItem('relief:seen') === '1';
    sessionStorage.setItem('relief:seen', '1');
  } catch {
    /* navigation privée : on joue l'animation */
  }

  if (!root || reducedMotion || seen) {
    if (root) root.hidden = true;
    document.documentElement.classList.add('no-preloader');
    return Promise.resolve();
  }
  root.style.animation = 'none'; // le JS prend la main sur le filet de sécurité CSS

  const layers = $$('.logo__layer', root);
  const letters = $$('.logo__word path', root);
  const dot = $('.logo__dot', root);
  const panel = $('.preloader__panel', root);
  const curtain = $$('.preloader__curtain i', root).reverse();

  gsap.set(layers, { scale: 0, transformOrigin: '0% 0%' });
  gsap.set(letters, { strokeDasharray: 1, strokeDashoffset: 1 });
  gsap.set(dot, { y: -260, opacity: 0 });

  return new Promise((resolve) => {
    gsap
      .timeline({ defaults: { ease: 'power3.out' }, onComplete: () => (root.hidden = true) })
      .to(layers, { scale: 1, duration: 0.38, stagger: 0.055, ease: 'back.out(1.5)' }, 0.04)
      .to(letters, { strokeDashoffset: 0, duration: 0.36, stagger: 0.04, ease: 'power2.inOut' }, 0.26)
      .to(dot, { y: 0, opacity: 1, duration: 0.34, ease: 'bounce.out' }, 0.66)
      .add(resolve, 1.0)
      .to(panel, { yPercent: -100, duration: 0.5, ease: 'expo.inOut' }, 0.96)
      .to(curtain, { yPercent: -100, duration: 0.48, stagger: 0.04, ease: 'expo.inOut' }, 0.99);
  });
}
