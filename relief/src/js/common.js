// Initialisation commune à toutes les pages (accueil + pages légales).
import { initScroll, initAnchors } from './scroll.js';
import { initNav } from './nav.js';
import { initCursor, initMagnetic } from './cursor.js';
import { initLogoHover, deployLogo } from './logo.js';
import { curtainIn, initPageTransitions } from './transitions.js';
import { initFooter } from './sections.js';
import { $ } from './env.js';

export function initCommon() {
  initScroll();
  initAnchors();
  initNav();
  initCursor();
  initMagnetic();
  initLogoHover();
  initPageTransitions();
  initFooter();
}

export { curtainIn, deployLogo, $ };
