/**
 * L'ASCENSION — chaque section est un palier du relief.
 *
 * Le fond de la page monte à travers les 6 couleurs du logo (du noir au blanc
 * cassé du sommet). Avec WebGL, chaque nouveau palier monte par le bas de
 * l'écran comme un terrain (voir terrain.js) ; sans WebGL, un fondu CSS prend
 * le relais. L'altimètre et le profil d'altitude suivent la progression, et
 * la scène 3D lit l'état partagé (couleur, palier en cours).
 */
import { gsap, ScrollTrigger } from './scroll.js';
import { $, $$, clamp, reducedMotion, isMobile } from './env.js';
import { state } from './state.js';
import { createTerrain } from './terrain.js';
import { linear } from './sky.js';

// palier → couleur de fond, altitude, nom affiché par l'altimètre
const COLORS = ['#0a0a0c', '#5a1c07', '#9a3510', '#d9481a', '#ff5a1f', '#ffb08a', '#f4f1ec', '#0a0a0c'];
// couleur des courbes de niveau du paysage, par palier
const LINES = ['#ff5a1f', '#ff5a1f', '#ffb08a', '#5a1c07', '#7a2a0c', '#d9481a', '#ff5a1f', '#ff5a1f'];
// nom de la couche affiché sous le profondimètre
const NAMES = ['Surface', 'Manifeste', 'Services', 'Méthode', 'Réalisations', 'Offres', 'Contact', 'Fond'];
// la descente : de 0 m (haut de page) à −120 m (bas de page)
const DEPTH = 120;

const rgb = COLORS.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const lin = COLORS.map(linear);
const lum = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
const isDark = rgb.map((c) => lum(c) > 0.42); // encre foncée sur ce palier ?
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

  // fond WebGL (montée des paliers), sinon fondu CSS
  let terrain = null;
  const canvas = $('[data-terrain]');
  if (canvas) {
    try {
      terrain = createTerrain(canvas);
    } catch (err) {
      console.warn('[Relief] Fond animé indisponible, fondu simple.', err);
    }
    if (terrain) root.classList.add('has-terrain');
  }
  const AMP = isMobile ? 90 : 150; // amplitude du bord organique (px)

  let bounds = [];
  let edges = [];
  const measure = () => {
    bounds = sections.map(({ el, lv }) => {
      const r = el.getBoundingClientRect();
      return { lv, top: r.top + scrollY, bottom: r.bottom + scrollY };
    });
    edges = [];
    for (let i = 1; i < bounds.length; i++) {
      if (bounds[i].lv !== bounds[i - 1].lv) edges.push({ y: bounds[i].top, from: bounds[i - 1].lv, to: bounds[i].lv });
    }
    force = true;
  };
  const levelAt = (docY) => {
    const b = bounds.find((s) => docY < s.bottom);
    return b ? b.lv : bounds[bounds.length - 1].lv;
  };

  const bands = { amp: AMP, y0: 1e6, y1: 1e6, c0: lin[0], c1: lin[0], c2: lin[0] };
  const draw = () => {
    bands.time = reducedMotion ? 0 : (performance.now() - t0) / 1000;
    bands.sky = state.sky;
    terrain.render(bands);
  };
  if (terrain) state.drawBackdrop = draw;

  let force = true;
  let lastY = -1;
  let lastKey = '';
  let animating = false;
  const t0 = performance.now();

  const update = () => {
    const y = scrollY;
    const moved = y !== lastY;
    if (!moved && !force && !animating) return;
    lastY = y;
    force = false;
    const H = innerHeight;
    // tout en bas, l'altimètre s'efface : il laisse la place aux mentions du pied de page
    root.classList.toggle('at-end', y > document.documentElement.scrollHeight - H - 160);

    /* ── fond : bandes de palier (et ciel peint, quand la scène 3D tourne) ── */
    if (terrain) {
      const vis = edges.filter((e) => e.y - y > -AMP && e.y - y < H + AMP).slice(0, 2);
      const top = vis[0] ? vis[0].from : levelAt(y + H / 2);
      const l1 = vis[0] ? vis[0].to : top;
      const l2 = vis[1] ? vis[1].to : l1;
      bands.y0 = vis[0] ? vis[0].y - y : 1e6;
      bands.y1 = vis[1] ? vis[1].y - y : 1e6;
      bands.c0 = lin[top];
      bands.c1 = lin[l1];
      bands.c2 = lin[l2];
      animating = vis.length > 0 && !reducedMotion;
      // quand la scène 3D tourne, c'est elle qui peint le ciel (même image que la caméra)
      if (!state.worldLive) draw();
    }

    /* ── palier « continu » au centre de l'écran (altimètre, scène 3D) ── */
    const probe = y + H * 0.5;
    const blend = H * 0.45;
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

    if (!terrain) backdrop.style.backgroundColor = hex(c);
    const centerLv = levelAt(probe);
    state.bgHex = terrain ? COLORS[centerLv] : hex(c);
    state.lineHex = LINES[centerLv];
    state.level = Math.min(level, 6);
    state.skyLevel = level;
    state.inkDark = isDark[centerLv] ? 1 : 0;

    // encres : la navigation lit le palier en haut d'écran, l'altimètre celui du bas
    const navLv = levelAt(y + 38);
    const hudLv = levelAt(y + H - 40);
    const at = Math.round(level);
    const key = `${navLv}|${hudLv}|${at}`;
    if (key !== lastKey) {
      lastKey = key;
      const ink = (lv) => (isDark[lv] ? '#0a0a0c' : '#f4f1ec');
      const soft = (lv) => (isDark[lv] ? 'rgba(10,10,12,.62)' : 'rgba(244,241,236,.62)');
      root.style.setProperty('--nav-ink-now', ink(navLv));
      root.style.setProperty('--nav-bg-now', COLORS[navLv]);
      root.style.setProperty('--ink-now', ink(hudLv));
      root.style.setProperty('--ink-now-soft', soft(hudLv));
      root.style.setProperty('--bg-now', COLORS[hudLv]);
      root.dataset.at = String(at);
      root.dataset.navAt = String(navLv);
      if (nameEl) nameEl.textContent = NAMES[at];
      stops.forEach((s) => s.classList.toggle('is-current', +s.dataset.hudStop === Math.min(at, 6)));
    }
    // profondimètre : la profondeur suit le défilement de toute la page
    const maxY = document.documentElement.scrollHeight - H;
    const depth = Math.round(DEPTH * clamp(maxY > 0 ? y / maxY : 0, 0, 1));
    const txt = depth ? `−${depth}` : '0';
    if (altEl && altEl.textContent !== txt) altEl.textContent = txt;
    if (profile) {
      const max = document.documentElement.scrollHeight - H;
      profile.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : '0');
    }
  };

  measure();
  ScrollTrigger.addEventListener('refresh', measure);
  window.addEventListener('resize', measure);
  gsap.ticker.add(update);
  update();
}
