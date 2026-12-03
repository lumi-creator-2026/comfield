/**
 * LES OFFRES — trois strates.
 *
 *  - Les prix roulent comme un compteur mécanique quand les cartes arrivent.
 *  - Au survol (souris), la carte s'incline vers le curseur ; un reflet
 *    spéculaire suit la main sur la face et sur la tranche, et les couches
 *    de l'échantillon se décollent en profondeur (CSS, translateZ).
 *  - Mouvement réduit ou écran tactile : cartes posées, prix fixes.
 */
import { gsap, ScrollTrigger } from './scroll.js';
import { $, $$, finePointer, reducedMotion } from './env.js';
import { EASE, DUR, STAGGER } from './motion.js';
import { odometer } from './editorial.js';

export function initOffers() {
  const grid = $('.offers-grid');
  if (!grid) return;

  /* ── Prix qui roulent ── */
  if (!reducedMotion) {
    const odos = $$('[data-count]', grid).map((el) => {
      const final = el.textContent.trim();
      const o = odometer(el);
      o.set(final.replace(/\d/g, '0'), { instant: true });
      return { o, final };
    });
    ScrollTrigger.create({
      trigger: grid,
      start: 'top 78%',
      once: true,
      onEnter: () => odos.forEach(({ o, final }, i) => gsap.delayedCall(0.25 + i * STAGGER.line, () => o.set(final))),
    });
  }

  /* ── Inclinaison 3D + reflet qui suit la souris ── */
  if (!finePointer || reducedMotion) return;
  $$('[data-tilt]', grid).forEach((card) => {
    const box = card.parentElement; // le cadre ne bouge pas : la mesure reste juste
    gsap.set(card, { transformPerspective: 1100, transformOrigin: '50% 50%' });
    const rx = gsap.quickTo(card, 'rotationX', { duration: DUR.base, ease: EASE.out });
    const ry = gsap.quickTo(card, 'rotationY', { duration: DUR.base, ease: EASE.out });
    card.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = box.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      rx((0.5 - y) * 9);
      ry((x - 0.5) * 11);
      card.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
      card.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
    });
    card.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && card.classList.add('is-tilting'));
    card.addEventListener('pointerleave', () => {
      rx(0);
      ry(0);
      card.classList.remove('is-tilting');
    });
  });
}
