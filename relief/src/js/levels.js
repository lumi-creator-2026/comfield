/**
 * LA DESCENTE — chaque section est une strate.
 *
 * Le fond glisse très lentement d'une strate à l'autre : du noir de la
 * surface vers un noir chaud, puis un brun très sombre au fond. Le
 * profondimètre suit la descente : chaque section a sa profondeur
 * (0 m, −20 m … −120 m) et la valeur affichée passe de l'une à l'autre en
 * continu, en accord avec les repères écrits dans les sections.
 */
import { gsap, ScrollTrigger } from './scroll.js';
import { $, $$, clamp } from './env.js';
import { state } from './state.js';

// strate → couleur de fond (de la surface au fond)
const COLORS = ['#0a0a0c', '#0c0b0b', '#0e0b0a', '#100c0a', '#130d0a', '#150e0a', '#180f0a', '#1b100a'];
// profondeur de chaque strate (m)
const DEPTHS = [0, 20, 40, 60, 80, 100, 120, 120];
// nom de la couche affiché sous le profondimètre
const NAMES = ['Surface', 'Manifeste', 'Services', 'Méthode', 'Réalisations', 'Offres', 'Contact', 'Fond'];

const rgb = COLORS.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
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
  // le début de chaque strate (première section de chaque niveau) : ancre du profondimètre
  let anchors = [];
  const measure = () => {
    bounds = sections.map(({ el, lv }) => {
      const r = el.getBoundingClientRect();
      return { lv, top: r.top + scrollY, bottom: r.bottom + scrollY };
    });
    anchors = [];
    bounds.forEach((b) => {
      if (!anchors.length || anchors[anchors.length - 1].lv !== b.lv) anchors.push({ lv: b.lv, y: b.top });
    });
    force = true;
  };
  const levelAt = (docY) => {
    const b = bounds.find((s) => docY < s.bottom);
    return b ? b.lv : bounds[bounds.length - 1].lv;
  };

  let force = true;
  let lastY = -1;
  let lastKey = '';

  const update = () => {
    const y = scrollY;
    if (y === lastY && !force) return;
    lastY = y;
    force = false;
    const H = innerHeight;
    const maxY = document.documentElement.scrollHeight - H;
    root.classList.toggle('at-end', y > maxY - 160);

    /* ── strate « continue » au centre de l'écran ── */
    const probe = y + H * 0.5;
    const blend = H * 0.6;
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
    // le fond glisse d'une strate à l'autre, sans jamais trancher
    backdrop.style.backgroundColor = hex(c);
    state.bgHex = hex(c);
    state.level = Math.min(level, 6);

    const navLv = levelAt(y + 38);
    const hudLv = levelAt(y + H - 40);
    const at = Math.round(level);
    const key = `${navLv}|${hudLv}|${at}`;
    if (key !== lastKey) {
      lastKey = key;
      root.style.setProperty('--nav-bg-now', COLORS[navLv]);
      root.style.setProperty('--bg-now', COLORS[hudLv]);
      root.dataset.at = String(at);
      root.dataset.navAt = String(navLv);
      if (nameEl) nameEl.textContent = NAMES[at];
      stops.forEach((s) => s.classList.toggle('is-current', +s.dataset.hudStop === Math.min(at, 6)));
    }

    /* ── profondimètre : d'ancre en ancre, en accord avec les repères des sections ── */
    let depth = 0;
    const atBottom = y >= maxY - 2;
    if (atBottom) depth = DEPTHS[7];
    else {
      let k = anchors.findIndex((a) => probe < a.y);
      if (k === -1) depth = DEPTHS[anchors[anchors.length - 1].lv];
      else if (k === 0) depth = 0;
      else {
        const a = anchors[k - 1];
        const b = anchors[k];
        // la descente ralentit au cœur de chaque chapitre (le temps de lire) et accélère entre deux
        const t = clamp((probe - a.y) / (b.y - a.y), 0, 1);
        const e = t + (0.45 * Math.sin(2 * Math.PI * t)) / (2 * Math.PI);
        depth = DEPTHS[a.lv] + (DEPTHS[b.lv] - DEPTHS[a.lv]) * e;
      }
    }
    state.depth = depth;
    const d = Math.round(depth);
    const txt = d ? `−${d}` : '0';
    if (altEl && altEl.textContent !== txt) altEl.textContent = txt;
    if (profile) profile.style.setProperty('--p', (depth / DEPTHS[7]).toFixed(4));
  };

  measure();
  ScrollTrigger.addEventListener('refresh', measure);
  window.addEventListener('resize', measure);
  gsap.ticker.add(update);
  update();
}
