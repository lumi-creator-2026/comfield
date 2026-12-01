import { initCommon, curtainIn, deployLogo, $ } from './js/common.js';
import { runPreloader } from './js/preloader.js';
import { heroIntro, initReveals, initMarquee, initManifesto, initTilt, initMethod, initWork } from './js/sections.js';
import { initForm } from './js/form.js';
import { ScrollTrigger } from './js/scroll.js';
import { reducedMotion, isMobile } from './js/env.js';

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
  loadHero3D();
});

/**
 * Three.js (≈ 150 Ko gzip) est chargé en différé : à la première interaction
 * (souris, toucher, molette, clavier, défilement). D'ici là, un repli statique
 * en CSS occupe la scène — le premier affichage reste ultra léger.
 */
function loadHero3D() {
  const stage = $('[data-stage]');
  if (!stage) return;
  const events = ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'keydown', 'scroll'];
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    events.forEach((ev) => removeEventListener(ev, start));
    import('./js/hero3d.js')
      .then(({ initHero3D }) => initHero3D(stage, { reducedMotion, isMobile, ScrollTrigger }))
      .catch((err) => console.warn('[Relief] Scène 3D indisponible, repli statique.', err));
  };
  events.forEach((ev) => addEventListener(ev, start, { passive: true, once: true }));
  if (reducedMotion || new URLSearchParams(location.search).has('3d')) start();
}

// Recalcule les positions une fois les polices chargées (hauteurs de titres).
document.fonts?.ready.then(() => ScrollTrigger.refresh());
