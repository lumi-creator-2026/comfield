/**
 * LA VERSION FIXE — sans 3D (pas de WebGL) ou avec « réduire les animations ».
 *
 * Le même voyage, en sept images photographiées dans le monde 3D : la surface
 * à l'aube, le manifeste sous le rai de jour, les corniches des services, la
 * veine de la méthode, les niches des réalisations, la géode, le cœur. Chaque section pose
 * la sienne en fond, en fondu (aucun mouvement). Les images arrivent au fil
 * de la descente : seule la première est chargée d'emblée, la suivante juste
 * avant qu'on l'atteigne.
 */
import { $ } from './env.js';

// strate (data-at, posé par levels.js) → image
// (les réalisations : les niches vides, éclairées — les cartes des projets s'affichent par-dessus)
const STILLS = ['surface', 'manifeste', 'services', 'methode', 'realisations', 'offres', 'noyau', 'noyau'];
const NAMES = [...new Set(STILLS)];

export function initStills() {
  const root = document.documentElement;
  const backdrop = $('[data-backdrop]');
  if (!backdrop || $('.stills')) return;
  const portrait = matchMedia('(max-aspect-ratio: 4/5)');
  const wrap = document.createElement('div');
  wrap.className = 'stills';
  wrap.setAttribute('aria-hidden', 'true');
  const layers = new Map(
    NAMES.map((k) => {
      const el = document.createElement('div');
      el.className = 'stills__img';
      wrap.appendChild(el);
      return [k, el];
    })
  );
  backdrop.after(wrap);
  root.classList.add('has-stills', 'has-world');

  // (le prototype en un seul fichier embarque ses images : window.__RELIEF_STILLS)
  const url = (k) => {
    const name = `${portrait.matches ? 'm' : 'd'}-${k}`;
    return window.__RELIEF_STILLS?.[name] || `${import.meta.env.BASE_URL}stills/${name}.webp`;
  };
  const load = (k) => {
    const el = layers.get(k);
    const u = url(k);
    if (!el || el.dataset.src === u) return;
    el.dataset.src = u;
    el.style.backgroundImage = `url("${u}")`;
  };
  let current = '';
  const show = () => {
    const at = Math.max(0, Math.min(STILLS.length - 1, +(root.dataset.at || 0)));
    const k = STILLS[at];
    load(k);
    // la suivante se charge pendant qu'on lit celle-ci
    load(STILLS[Math.min(STILLS.length - 1, at + 1)]);
    if (k === current) return;
    current = k;
    layers.forEach((el, name) => el.classList.toggle('is-on', name === k));
  };
  new MutationObserver(show).observe(root, { attributes: true, attributeFilter: ['data-at'] });
  portrait.addEventListener('change', () => {
    layers.forEach((el, k) => el.dataset.src && load(k));
  });
  show();
}
