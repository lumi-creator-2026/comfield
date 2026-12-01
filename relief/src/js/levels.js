/**
 * L'ASCENSION — chaque section est un palier du relief.
 *
 * Le fond de la page monte à travers les 6 couleurs du logo (du noir au blanc
 * cassé du sommet). Les transitions sont calculées au défilement autour de
 * chaque frontière de section, et partagées avec la scène 3D (brouillard,
 * lignes de niveau, repère « vous êtes ici »).
 * L'altimètre et le profil d'altitude (marge droite) suivent la progression.
 */
import { gsap, ScrollTrigger } from './scroll.js';
import { $, $$, clamp } from './env.js';
import { state } from './state.js';

// palier → couleur de fond, altitude, nom affiché par l'altimètre
const COLORS = ['#0a0a0c', '#5a1c07', '#9a3510', '#d9481a', '#ff5a1f', '#ffb08a', '#f4f1ec', '#0a0a0c'];
const ALT = [0, 140, 280, 410, 530, 620, 694, 694];
const NAMES = ['Départ', 'Manifeste', 'Services', 'Méthode', 'Réalisations', 'Offres', 'Sommet', 'Vue d’en haut'];

const rgb = COLORS.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const lum = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
const smooth = (t) => t * t * (3 - 2 * t);
const hex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

export function initLevels() {
  const root = document.documentElement;
  const backdrop = $('[data-backdrop]');
  const sections = $$('[data-level]').map((el) => ({ el, lv: +el.dataset.level }));
  if (!backdrop || !sections.length) return;

  const altEl = $('[data-hud-alt]');
  const nameEl = $('[data-hud-level]');
  const profile = $('[data-hud-profile]');
  const stops = $$('[data-hud-stop]');

  let bounds = [];
  const measure = () => {
    bounds = sections.map(({ el, lv }) => {
      const r = el.getBoundingClientRect();
      return { lv, top: r.top + scrollY, bottom: r.bottom + scrollY };
    });
  };
  measure();
  ScrollTrigger.addEventListener('refresh', measure);
  window.addEventListener('resize', measure);

  let lastY = -1;
  let lastKey = '';
  const update = (force) => {
    const y = scrollY;
    if (!force && y === lastY) return;
    lastY = y;
    const probe = y + innerHeight * 0.5;
    const blend = innerHeight * 0.45;

    let i = bounds.findIndex((b) => probe < b.bottom);
    if (i < 0) i = bounds.length - 1;
    const cur = bounds[i];
    let from = cur.lv;
    let to = cur.lv;
    let t = 0;
    const prev = bounds[i - 1];
    const next = bounds[i + 1];
    if (prev && prev.lv !== cur.lv && probe - cur.top < blend / 2) {
      from = prev.lv;
      t = 0.5 + (probe - cur.top) / blend;
    } else if (next && next.lv !== cur.lv && cur.bottom - probe < blend / 2) {
      to = next.lv;
      t = 0.5 - (cur.bottom - probe) / blend;
    }
    t = smooth(clamp(t, 0, 1));

    const c = rgb[from].map((v, k) => v + (rgb[to][k] - v) * t);
    const level = from + (to - from) * t;
    const alt = ALT[from] + (ALT[to] - ALT[from]) * t;
    const dark = lum(c) > 0.42;

    const bg = hex(c);
    backdrop.style.backgroundColor = bg;
    state.bgHex = bg;
    state.level = Math.min(level, 6);
    state.inkDark = dark ? 1 : 0;

    const at = Math.round(level);
    const key = `${dark}|${at}`;
    if (key !== lastKey) {
      lastKey = key;
      root.style.setProperty('--ink-now', dark ? '#0a0a0c' : '#f4f1ec');
      root.style.setProperty('--ink-now-soft', dark ? 'rgba(10,10,12,.62)' : 'rgba(244,241,236,.62)');
      root.dataset.at = String(at);
      if (nameEl) nameEl.textContent = NAMES[at];
      stops.forEach((s) => s.classList.toggle('is-current', +s.dataset.hudStop === Math.min(at, 6)));
    }
    root.style.setProperty('--bg-now', bg);
    if (altEl) altEl.textContent = String(Math.round(alt));
    if (profile) {
      const max = document.documentElement.scrollHeight - innerHeight;
      profile.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : '0');
    }
  };

  gsap.ticker.add(() => update(false));
  window.addEventListener('resize', () => update(true));
  update(true);
}
