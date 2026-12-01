import { initCommon, curtainIn, deployLogo, $ } from './js/common.js';
import { runPreloader } from './js/preloader.js';
import { heroIntro, initReveals, initMarquee, initManifesto, initTilt, initMethod, initWork } from './js/sections.js';
import { initForm } from './js/form.js';
import { ScrollTrigger } from './js/scroll.js';
import { reducedMotion, isMobile } from './js/env.js';

const worldModule = import('./js/world.js');

initCommon();
initMarquee();
initManifesto();
initTilt();
initMethod();
initWork();
initForm();

runPreloader().then(() => {
  curtainIn();
  heroIntro();
  initReveals();
  deployLogo($('.nav .logo'));
  ScrollTrigger.refresh();
  startWorld();
});

/**
 * Le monde 3D (three.js, ≈ 150 Ko gzip) se télécharge pendant le préchargement,
 * puis démarre à l'ouverture du rideau. Sans carte graphique ou sans WebGL,
 * l'illustration statique du hero reste en place.
 */
function startWorld() {
  const canvas = $('[data-world]');
  const backdrop = $('[data-backdrop]');
  if (!canvas) return;
  worldModule
    .then(({ initWorld }) => initWorld({ canvas, backdrop, reducedMotion, isMobile, ScrollTrigger }))
    .catch((err) => console.warn('[Relief] Scène 3D indisponible, repli statique.', err));
}

// Recalcule les positions une fois les polices chargées (hauteurs de titres).
document.fonts?.ready.then(() => ScrollTrigger.refresh());
