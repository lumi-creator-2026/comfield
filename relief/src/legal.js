import { initCommon, curtainIn, deployLogo, $ } from './js/common.js';
import { initReveals } from './js/sections.js';
import { initLineReveals } from './js/editorial.js';

initCommon();
curtainIn();
deployLogo($('.nav .logo'));
// les titres se composent avec leurs vraies polices avant d'être découpés en lignes
(document.fonts?.ready ?? Promise.resolve()).then(() => {
  initLineReveals();
  initReveals();
});
