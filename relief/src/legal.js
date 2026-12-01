import { initCommon, curtainIn, deployLogo, $ } from './js/common.js';
import { initReveals } from './js/sections.js';

initCommon();
curtainIn();
initReveals();
deployLogo($('.nav .logo'));
