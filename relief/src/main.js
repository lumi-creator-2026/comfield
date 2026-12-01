import { initCommon, curtainIn, deployLogo, $ } from './js/common.js';
import { runPreloader } from './js/preloader.js';
import { heroIntro, initReveals, initRidge, initManifesto, initMethod, initWork, initStrata, initPeaks } from './js/sections.js';
import { initLevels } from './js/levels.js';
import { initSound, hintSound } from './js/sound.js';
import { initForm } from './js/form.js';
import { ScrollTrigger } from './js/scroll.js';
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

runPreloader().then(() => {
  curtainIn();
  heroIntro();
  initReveals();
  deployLogo($('.nav .logo'));
  ScrollTrigger.refresh();
  startWorld();
  hintSound();
});

/**
 * Le monde 3D (three.js, ≈ 150 Ko gzip) se télécharge à l'ouverture du rideau,
 * une fois le premier affichage terminé. Sans carte graphique ou sans WebGL,
 * l'illustration statique du hero reste en place.
 */
function startWorld() {
  const canvas = $('[data-world]');
  if (!canvas) return;
  import('./js/world.js')
    .then(({ initWorld }) => initWorld({ canvas, reducedMotion, isMobile, ScrollTrigger }))
    .catch((err) => console.warn('[Relief] Scène 3D indisponible, repli statique.', err));
}

// Recalcule les positions une fois les polices chargées (hauteurs de titres).
document.fonts?.ready.then(() => ScrollTrigger.refresh());
