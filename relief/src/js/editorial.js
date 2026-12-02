/**
 * LE MOUVEMENT ÉDITORIAL — commun à toutes les sections.
 *
 *  - Les titres sortent de leur masque ligne par ligne (mêmes easing et
 *    durées que l'entrée du hero).
 *  - Les grands titres ont du relief : six couches de couleur, du brun au
 *    corail, s'écartent en profondeur quand le titre traverse l'écran.
 *  - Les boutons se remplissent comme un liquide depuis le point d'entrée
 *    du curseur (et s'y retirent à la sortie).
 *  - Les nombres roulent comme un compteur mécanique.
 */
import { gsap, ScrollTrigger } from './scroll.js';
import { $$, finePointer, reducedMotion } from './env.js';
import { EASE, DUR, STAGGER } from './motion.js';

/* ───────────── Lignes ───────────── */

/**
 * Découpe un texte en lignes affichées (celles que le navigateur a composées).
 * Les mots déjà isolés (span.w, ex. le manifeste) sont gardés tels quels.
 * unwrap() remet les mots à plat sans recréer les nœuds.
 */
export function splitLines(el) {
  let units = [...el.querySelectorAll('.w')];
  if (!units.length) {
    // chaque mot garde la classe de l'élément qui l'entourait (ex. une phrase en couleur)
    const words = [];
    el.childNodes.forEach((n) => {
      const cls = n.nodeType === 1 ? n.className : '';
      n.textContent
        .split(/\s+/)
        .filter(Boolean)
        .forEach((w) => words.push({ w, cls }));
    });
    el.textContent = '';
    units = words.map(({ w, cls }, i) => {
      const s = document.createElement('span');
      s.className = cls ? `lw ${cls}` : 'lw';
      s.textContent = w;
      el.append(s);
      if (i < words.length - 1) el.append(' ');
      return s;
    });
  }
  const lines = [];
  let top = null;
  units.forEach((u) => {
    if (u.offsetTop !== top) {
      top = u.offsetTop;
      lines.push([]);
    }
    lines[lines.length - 1].push(u);
  });
  el.textContent = '';
  const inners = lines.map((ws, li) => {
    const mask = document.createElement('span');
    mask.className = 'hl-mask';
    const inner = document.createElement('span');
    inner.className = 'hl-inner';
    ws.forEach((w, i) => {
      inner.append(w);
      if (i < ws.length - 1) inner.append(' ');
    });
    mask.append(inner);
    el.append(mask);
    if (li < lines.length - 1) el.append(' ');
    return inner;
  });
  const unwrap = () => {
    el.textContent = '';
    units.forEach((w, i) => {
      el.append(w);
      if (i < units.length - 1) el.append(' ');
    });
  };
  return { inners, unwrap };
}

const TITLES = '.section-title, .manifesto__title, .stratum__title, .stop__title, .offers__subtitle, .footer__signature, .footer__end';

/** Tous les titres sortent de leur masque, ligne par ligne, à leur arrivée à l'écran. */
export function initLineReveals() {
  const titles = $$(TITLES);
  titles.forEach((el) => {
    // la révélation ligne par ligne remplace l'apparition générique
    el.removeAttribute('data-reveal');
    el.style.animation = 'none';
    el.classList.add('lines-ready');
  });
  if (reducedMotion) return;
  const splits = titles.map((el) => {
    const s = splitLines(el);
    gsap.set(s.inners, { yPercent: 118 });
    ScrollTrigger.create({
      trigger: el,
      start: 'top 90%',
      once: true,
      onEnter: () =>
        gsap.to(s.inners, {
          yPercent: 0,
          duration: DUR.line,
          ease: EASE.out,
          stagger: STAGGER.line,
          // une fois sorties, les lignes ne sont plus masquées : la tranche en relief respire
          onComplete: () => el.classList.add('lines-done'),
        }),
    });
    return s;
  });
  // un changement de largeur recompose les titres librement (les masques ne servent qu'à l'entrée)
  let w = innerWidth;
  const onResize = () => {
    if (innerWidth === w) return;
    w = innerWidth;
    splits.forEach((s, i) => {
      gsap.killTweensOf(s.inners);
      gsap.set(s.inners, { yPercent: 0 });
      s.unwrap();
      titles[i].classList.add('lines-done');
    });
    window.removeEventListener('resize', onResize);
  };
  window.addEventListener('resize', onResize);
}

/* ───────────── Relief : couches décalées en profondeur au défilement ───────────── */
/**
 * Six couches posées derrière la face du titre, à des profondeurs
 * différentes : comme des plans en parallaxe, les plus profondes glissent
 * moins vite. Un titre qui entre par le bas montre une tranche presque
 * horizontale ; au centre, la diagonale de la marque ; en sortant par le
 * haut, la tranche plonge. L'écart s'ouvre un peu au passage du centre.
 */
export function initReliefTitles() {
  if (reducedMotion) return; // relief fixe, en diagonale (valeurs du CSS)
  $$('.section-title, .manifesto__title').forEach((el) => {
    let lx = -1;
    let ly = -1;
    const q = (v) => Math.round(v * 25) / 25;
    ScrollTrigger.create({
      trigger: el,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: ({ progress: p }) => {
        const ex = q(0.9 + 0.5 * Math.sin(p * Math.PI));
        const ey = q(Math.max(0.1, 1 + 0.9 * (2 * p - 1)));
        if (ex !== lx) el.style.setProperty('--ex', String((lx = ex)));
        if (ey !== ly) el.style.setProperty('--ey', String((ly = ey)));
      },
    });
  });
}

/* ───────────── Boutons : remplissage liquide depuis le curseur ───────────── */
export function initLiquidButtons() {
  if (!finePointer || reducedMotion) return;
  const at = (el, e) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--fx', `${(e.clientX - r.left).toFixed(1)}px`);
    el.style.setProperty('--fy', `${(e.clientY - r.top).toFixed(1)}px`);
  };
  $$('.btn').forEach((el) => {
    el.addEventListener('pointerenter', (e) => at(el, e));
    el.addEventListener('pointerleave', (e) => at(el, e));
  });
}

/* ───────────── Compteurs mécaniques ───────────── */

/**
 * Un nombre affiché en colonnes de chiffres qui roulent (comme un compteur
 * mécanique). Le texte réel reste dans la page pour les lecteurs d'écran ;
 * les colonnes sont décoratives.
 */
export function odometer(el) {
  let cols = [];
  let text = '';
  const sr = document.createElement('span');
  sr.className = 'sr-only';
  const build = (str) => {
    el.textContent = '';
    el.append(sr);
    cols = [...str].map((ch, i) => {
      const box = document.createElement('span');
      box.setAttribute('aria-hidden', 'true');
      if (/\d/.test(ch)) {
        box.className = 'odo__d';
        const strip = document.createElement('span');
        strip.className = 'odo__strip';
        strip.textContent = '0\n1\n2\n3\n4\n5\n6\n7\n8\n9';
        strip.style.setProperty('--i', String(i));
        box.append(strip);
        el.append(box);
        return { strip, digit: true };
      }
      box.className = 'odo__c';
      box.textContent = ch;
      el.append(box);
      return { digit: false, ch };
    });
  };
  return {
    /** Affiche str ; si le gabarit change (nombre de chiffres), les colonnes sont refaites. */
    set(str, { instant = false } = {}) {
      const same = str.length === text.length && [...str].every((ch, i) => /\d/.test(ch) === /\d/.test(text[i] || '') && (/\d/.test(ch) || ch === text[i]));
      if (!same) {
        build(str);
        // les colonnes neuves partent de 0 et roulent jusqu'à leur chiffre
        cols.forEach((c) => c.digit && (c.strip.style.transition = 'none', c.strip.style.setProperty('--v', '0')));
        void el.offsetWidth;
        cols.forEach((c) => c.digit && (c.strip.style.transition = ''));
      }
      text = str;
      sr.textContent = str;
      el.classList.add('odo');
      [...str].forEach((ch, i) => {
        const c = cols[i];
        if (!c?.digit) return;
        c.strip.style.transition = instant || reducedMotion ? 'none' : '';
        c.strip.style.setProperty('--v', ch);
      });
    },
    get text() {
      return text;
    },
  };
}
