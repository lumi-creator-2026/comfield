import { gsap } from './scroll.js';
import { $, reducedMotion } from './env.js';

/**
 * Le suivi du chargement : chaque étape réelle (polices, moteur 3D, scène,
 * compilation, première image) a un poids. Le pourcentage affiché ne dépasse
 * jamais le travail réellement fait ; il s'en approche en douceur.
 */
export function createProgress() {
  const steps = new Map();
  let listener = null;
  const value = () => {
    let total = 0;
    let done = 0;
    steps.forEach(({ weight, part }) => {
      total += weight;
      done += weight * part;
    });
    return total ? done / total : 0;
  };
  const emit = () => listener?.(value());
  return {
    add(name, weight) {
      if (!steps.has(name)) steps.set(name, { weight, part: 0 });
      emit();
    },
    set(name, part) {
      const s = steps.get(name);
      if (!s) return;
      s.part = Math.max(s.part, Math.min(1, part));
      emit();
    },
    done(name) {
      this.set(name, 1);
    },
    value,
    onChange(fn) {
      listener = fn;
      fn(value());
    },
  };
}

/**
 * Préchargement minimaliste : un vrai pourcentage, une ligne fine, et le
 * profondimètre à 0 m. Il s'efface dès que la scène est prête — ou au bout de
 * 2,4 s au plus : le texte de la page n'attend jamais la 3D.
 * Joué une fois par session (les visites suivantes arrivent directement).
 *
 * Renvoie { played, gone } : gone est résolue quand le rideau est levé.
 */
export function runPreloader(progress, { max = 2400 } = {}) {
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
    return { played: false, gone: Promise.resolve() };
  }
  root.style.animation = 'none'; // le JS prend la main sur le filet de sécurité CSS

  const pctEl = $('[data-pre-pct]', root);
  const bar = $('[data-pre-bar]', root);
  const shown = { v: 0 };
  let target = 0;
  const paint = () => {
    const v = Math.round(shown.v * 100);
    if (pctEl.textContent !== String(v)) pctEl.textContent = String(v);
    bar.style.transform = `scaleX(${shown.v.toFixed(4)})`;
  };
  // l'affichage rattrape le travail réel, sans jamais le dépasser
  const follow = () => {
    shown.v += (target - shown.v) * 0.16;
    if (target - shown.v < 0.002) shown.v = target;
    paint();
  };
  gsap.ticker.add(follow);
  progress.onChange((v) => (target = v));

  const t0 = performance.now();
  const gone = new Promise((resolve) => {
    const leave = () => {
      gsap.ticker.remove(follow);
      gsap
        .timeline({ onComplete: () => ((root.hidden = true), resolve()) })
        .to(shown, { v: Math.max(shown.v, target), duration: 0.25, ease: 'power2.out', onUpdate: paint })
        // fondu au noir : le monde s'allume ensuite depuis la nuit
        .to(root.children, { opacity: 0, y: -8, duration: 0.45, ease: 'power2.in', stagger: 0.04 }, '+=0.05')
        .to(root, { opacity: 0, duration: 0.5, ease: 'power1.out' }, '+=0.05');
    };
    const check = () => {
      const t = performance.now() - t0;
      // au moins 0,9 s (pas de flash), au plus « max » (le texte n'attend jamais la 3D trop longtemps)
      if ((target >= 0.999 && t > 900) || t > max) leave();
      else requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  });
  return { played: true, gone };
}
