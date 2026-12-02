import { initCommon, curtainIn, deployLogo, $ } from './js/common.js';
import { runPreloader, createProgress } from './js/preloader.js';
import { heroIntro, initReveals, initRidge, initManifesto, initMethod, initWork, initStrata, initPeaks } from './js/sections.js';
import { initLevels } from './js/levels.js';
import { initSound, hintSound } from './js/sound.js';
import { initForm } from './js/form.js';
import { gsap, ScrollTrigger } from './js/scroll.js';
import { reducedMotion, isMobile } from './js/env.js';

initCommon();
initRidge();
initManifesto();
initMethod();
initWork();
initStrata();
initPeaks();
initForm();
initLevels();
initSound();

/*
 * L'ordre d'arrivée : le texte d'abord (il est dans le HTML), puis l'objet 3D
 * du hero (chargé à la demande), enfin le paysage du reste de la page, quand
 * le hero est en place et que le visiteur lit.
 */
const root = document.documentElement;
const progress = createProgress();
progress.add('polices', 1);
progress.add('moteur', 4);
progress.add('scene', 5);
document.fonts?.ready.then(() => progress.done('polices'));
if (!document.fonts) progress.done('polices');

const pre = runPreloader(progress);
const canvas = $('[data-world]');
const cover = $('[data-cover]');
const noStage = () => {
  root.classList.add('no-stage', 'no-world');
  progress.done('moteur');
  progress.done('scene');
};

let hero = null;
let stage = null;
const heroReady = (async () => {
  if (!canvas) return noStage();
  try {
    const [{ createStage }, { createHero }, { LoadingManager }] = await Promise.all([
      import('./js/stage.js'),
      import('./js/hero3d.js'),
      import('three'),
    ]);
    progress.done('moteur');
    stage = createStage({ canvas, isMobile });
    if (!stage) return noStage();
    const manager = new LoadingManager();
    manager.onProgress = (_url, loaded, total) => progress.set('scene', loaded / Math.max(total, 6));
    hero = await createHero({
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
    stage.setHero(hero);
    if (/[?&]debug\b/.test(location.search)) window.__hero = hero;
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
  // l'objet arrive : chute des dalles à la première visite, simple apparition ensuite
  const intro = pre.played && !reducedMotion;
  heroIntro({ delay: intro ? 0.35 : 0.05 });
  initReveals();
  deployLogo($('.nav .logo'));
  ScrollTrigger.refresh();
  hintSound();
  const h = await heroReady;
  if (h) {
    if (intro && scrollY < innerHeight * 0.3) await h.intro();
    else h.placeAll();
  }
  // le paysage se prépare pendant que le visiteur lit le hero
  setTimeout(startWorld, reducedMotion ? 0 : 1200);
});

/**
 * Le paysage du reste de la page (three.js est déjà chargé par le hero). Sans
 * hero (pas de WebGL), rien n'est chargé : la page garde ses fonds de couleur.
 */
function startWorld() {
  if (!stage || reducedMotion) return;
  import('./js/world.js')
    .then(({ initWorld }) => initWorld({ canvas, renderer: stage.renderer, reducedMotion, isMobile, ScrollTrigger }))
    .then((world) => {
      if (world) stage.setWorld(world);
    })
    .catch((err) => console.warn('[Relief] Paysage indisponible, fonds simples.', err));
}

// Recalcule les positions une fois les polices chargées (hauteurs de titres).
document.fonts?.ready.then(() => ScrollTrigger.refresh());
