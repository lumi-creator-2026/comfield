import { initCommon, curtainIn, deployLogo, $ } from './js/common.js';
import { runPreloader, createProgress } from './js/preloader.js';
import { heroIntro, initReveals, initRidge, initManifesto, initMethod, initWork, initStrata } from './js/sections.js';
import { initOffers } from './js/offers.js';
import { initLevels } from './js/levels.js';
import { initLineReveals, initReliefTitles } from './js/editorial.js';
import { initSound, hintSound } from './js/sound.js';
import { initForm } from './js/form.js';
import { gsap, ScrollTrigger } from './js/scroll.js';
import { reducedMotion, isMobile } from './js/env.js';

initCommon();
// tests : accès au temps des animations (adresse + « ?debug »)
if (/[?&]debug\b/.test(location.search)) window.__gsap = gsap;
initRidge();
initManifesto();
initMethod();
initWork();
initStrata();
initOffers();
initForm();
initLevels();
initSound();

/*
 * L'ordre d'arrivée : le texte d'abord (il est dans le HTML), puis le monde
 * 3D (chargé à la demande, la surface d'abord). Le pourcentage du
 * préchargement suit le vrai travail ; la page n'attend jamais plus de 9 s.
 */
const root = document.documentElement;
const progress = createProgress();
progress.add('polices', 1);
progress.add('moteur', 3);
progress.add('scene', 8);
document.fonts?.ready.then(() => progress.done('polices'));
if (!document.fonts) progress.done('polices');

const pre = runPreloader(progress, { max: 9000 });
const canvas = $('[data-world]');
const cover = $('[data-cover]');
const noStage = () => {
  root.classList.add('no-stage');
  progress.done('moteur');
  progress.done('scene');
};

let hero = null;
let stage = null;
const heroReady = (async () => {
  if (!canvas) return noStage();
  try {
    const [{ createStage }, { createJourney }, { LoadingManager }] = await Promise.all([
      import('./js/stage.js'),
      import('./js/world/journey.js'),
      import('three'),
    ]);
    progress.done('moteur');
    stage = createStage({ canvas, isMobile });
    if (!stage) return noStage();
    const manager = new LoadingManager();
    manager.onProgress = (_url, loaded, total) => progress.set('scene', loaded / Math.max(total, 8));
    hero = await createJourney({
      renderer: stage.renderer,
      isMobile,
      reducedMotion,
      manager,
      gsap,
      ScrollTrigger,
      onCover: (color, alpha) => {
        if (!cover) return;
        cover.style.backgroundColor = color;
        cover.style.opacity = alpha.toFixed(3);
      },
    });
    progress.done('scene');
    stage.setWorld(hero);
    // le hero épinglé arrive après les autres déclencheurs : on les remet dans l'ordre de la page
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
    if (/[?&]debug\b/.test(location.search)) {
      window.__hero = hero;
      import('./js/state.js').then((m) => (window.__state = m.state));
    }
    root.classList.add('has-stage');
    return hero;
  } catch (err) {
    console.warn('[Relief] Scène 3D indisponible, rendu statique.', err);
    return noStage();
  }
})();

pre.gone.then(async () => {
  curtainIn();
  await document.fonts?.ready;
  initLineReveals();
  initReliefTitles();
  initReveals();
  deployLogo($('.nav .logo'));
  ScrollTrigger.refresh();
  const h = root.classList.contains('has-stage') ? await heroReady : null;
  // les 5 premières secondes : l'aube se lève, les dalles s'assemblent, puis le titre et « Descendez »
  if (h && !reducedMotion && scrollY < innerHeight * 0.3) {
    root.classList.add('intro-play');
    await h.intro({
      onTitle: () => {
        root.classList.remove('intro-play');
        heroIntro({ delay: 0 });
      },
    });
  } else {
    h?.placeAll();
    heroIntro({ delay: 0.05 });
  }
  hintSound();
});

/*
 * Les réalisations en WebGL : chargées quand le visiteur approche de la
 * section, dessinées par le même moteur et la même boucle que le hero.
 * Sans WebGL ou en mouvement réduit, les cartes HTML restent telles quelles.
 */
// (phase 3 : les réalisations rejoindront le monde, incrustées dans la roche ; d'ici là, cartes HTML)
const work = /[?&]gallery\b/.test(location.search) ? $('[data-work]') : null;
if (work && !reducedMotion) {
  const io = new IntersectionObserver(
    async ([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      await heroReady;
      if (!stage) return;
      try {
        const { createGallery } = await import('./js/gallery.js');
        const g = createGallery({ renderer: stage.renderer, gsap, isMobile });
        if (g) stage.setGallery(g);
      } catch (err) {
        console.warn('[Relief] Galerie WebGL indisponible, cartes HTML.', err);
      }
    },
    { rootMargin: '150% 0px' }
  );
  io.observe(work);
}

// Recalcule les positions une fois les polices chargées (hauteurs de titres).
document.fonts?.ready.then(() => ScrollTrigger.refresh());
