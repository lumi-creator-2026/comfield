import { gsap } from './scroll.js';
import { lenis } from './scroll.js';
import { $, $$, reducedMotion } from './env.js';

/** Barre collante : fond flouté dès qu'on quitte le haut, masquée en descendant. */
export function initNav() {
  const nav = $('[data-nav]');
  if (!nav) return;
  let lastY = window.scrollY;
  const onScroll = () => {
    const y = window.scrollY;
    nav.classList.toggle('is-scrolled', y > 24);
    const goingDown = y > lastY + 4;
    const goingUp = y < lastY - 4;
    if (goingDown && y > 420 && !document.documentElement.classList.contains('menu-open')) nav.classList.add('is-hidden');
    if (goingUp) nav.classList.remove('is-hidden');
    lastY = y;
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  nav.addEventListener('focusin', () => nav.classList.remove('is-hidden'));
  onScroll();
  initMenu();
}

/** Menu plein écran (mobile) : couches qui descendent puis liens géants. */
function initMenu() {
  const burger = $('[data-burger]');
  const menu = $('[data-menu]');
  if (!burger || !menu) return;
  const html = document.documentElement;
  const layers = $$('.menu__stack i', menu);
  const links = $$('.menu__link span, .menu__contact', menu);
  let open = false;
  let tl = null;

  const setOpen = (value, { focusBurger = true } = {}) => {
    if (open === value) return;
    open = value;
    burger.setAttribute('aria-expanded', String(open));
    $('.sr-only', burger).textContent = open ? 'Fermer le menu' : 'Ouvrir le menu';
    html.classList.toggle('menu-open', open);
    tl?.kill();

    if (open) {
      menu.hidden = false;
      lenis?.stop();
      if (reducedMotion) {
        $('a', menu)?.focus();
        return;
      }
      tl = gsap
        .timeline()
        .fromTo(layers, { scaleY: 0, transformOrigin: 'top' }, { scaleY: 1, duration: 0.55, stagger: 0.06, ease: 'expo.inOut' })
        .fromTo(links, { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.6, stagger: 0.05, ease: 'power4.out' }, '-=0.25')
        .add(() => $('a', menu)?.focus(), 0.3);
    } else {
      lenis?.start();
      const done = () => {
        menu.hidden = true;
        if (focusBurger) burger.focus();
      };
      if (reducedMotion) return done();
      tl = gsap
        .timeline({ onComplete: done })
        .to(links, { yPercent: -40, opacity: 0, duration: 0.25, stagger: 0.02, ease: 'power2.in' })
        .to(layers.slice().reverse(), { scaleY: 0, transformOrigin: 'bottom', duration: 0.45, stagger: 0.05, ease: 'expo.inOut' }, '-=0.1');
    }
  };

  burger.addEventListener('click', () => setOpen(!open));
  menu.addEventListener('click', (e) => {
    if (e.target.closest('a')) setOpen(false, { focusBurger: false });
  });
  document.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') setOpen(false);
    if (e.key === 'Tab') {
      // piège de focus : menu + bouton de fermeture
      const items = [burger, ...$$('a', menu)];
      const i = items.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        items[items.length - 1].focus();
      } else if (!e.shiftKey && i === items.length - 1) {
        e.preventDefault();
        items[0].focus();
      }
    }
  });
  window.matchMedia('(min-width: 960px)').addEventListener('change', (e) => e.matches && setOpen(false, { focusBurger: false }));
}
