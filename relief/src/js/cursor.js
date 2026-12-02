import { gsap } from './scroll.js';
import { $, $$, finePointer, reducedMotion } from './env.js';

/**
 * Curseur : un point précis + un cercle qui suit avec retard.
 * Grossit sur les liens, devient une pastille « Voir » en relief sur les
 * projets, se resserre en un fin trait de lecture sur le texte.
 * Désactivé sur écrans tactiles et en mouvement réduit.
 */
export function initCursor() {
  const cursor = $('[data-cursor]');
  if (!cursor || !finePointer || reducedMotion) return;
  document.documentElement.classList.add('has-cursor');

  const dot = $('.cursor__dot', cursor);
  const ring = $('.cursor__ring', cursor);
  const pos = { x: innerWidth / 2, y: innerHeight / 2 };
  const ringPos = { ...pos };
  const setDot = { x: gsap.quickSetter(dot, 'x', 'px'), y: gsap.quickSetter(dot, 'y', 'px') };
  const setRing = { x: gsap.quickSetter(ring, 'x', 'px'), y: gsap.quickSetter(ring, 'y', 'px') };
  let visible = false;

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      pos.x = e.clientX;
      pos.y = e.clientY;
      if (!visible) {
        visible = true;
        ringPos.x = pos.x;
        ringPos.y = pos.y;
        cursor.classList.remove('is-hidden');
      }
    },
    { passive: true }
  );
  document.addEventListener('mouseleave', () => {
    visible = false;
    cursor.classList.add('is-hidden');
  });

  gsap.ticker.add((_, dt) => {
    const k = 1 - Math.pow(1 - 0.2, dt / 16.67); // amortissement indépendant du framerate
    ringPos.x += (pos.x - ringPos.x) * k;
    ringPos.y += (pos.y - ringPos.y) * k;
    setDot.x(pos.x);
    setDot.y(pos.y);
    setRing.x(ringPos.x);
    setRing.y(ringPos.y);
  });

  // États
  const linkSel = 'a, button, label, select, summary, input[type="checkbox"], input[type="radio"], [data-tilt]';
  const textSel = 'p, li, h1, h2, h3, blockquote, dd, dt, address, figcaption';
  document.addEventListener('pointerover', (e) => {
    const t = e.target;
    const view = !!t.closest('[data-project]');
    const link = !view && !!t.closest(linkSel);
    cursor.classList.toggle('is-view', view);
    cursor.classList.toggle('is-link', link);
    cursor.classList.toggle('is-text', !view && !link && !!t.closest(textSel));
  });
  $$('input[type="text"], input[type="email"], input[type="tel"], input[type="url"], textarea').forEach((el) => {
    el.addEventListener('pointerenter', () => cursor.classList.add('is-hidden'));
    el.addEventListener('pointerleave', () => cursor.classList.remove('is-hidden'));
  });
}

/** Boutons magnétiques : ils attirent légèrement le curseur. */
export function initMagnetic() {
  if (!finePointer || reducedMotion) return;
  $$('.magnetic').forEach((el) => {
    const strength = el.classList.contains('whatsapp') ? 0.3 : 0.22;
    // La propriété CSS « translate » est indépendante de « transform » :
    // l'attraction magnétique et l'enfoncement au clic se cumulent sans conflit.
    const state = { x: 0, y: 0 };
    const apply = () => (el.style.translate = `${state.x.toFixed(2)}px ${state.y.toFixed(2)}px`);
    const to = (x, y, d = 0.5) => gsap.to(state, { x, y, duration: d, ease: 'power3.out', overwrite: true, onUpdate: apply });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      to((e.clientX - (r.left + r.width / 2)) * strength, (e.clientY - (r.top + r.height / 2)) * strength);
    });
    el.addEventListener('pointerleave', () => to(0, 0, 0.7));
  });
}
