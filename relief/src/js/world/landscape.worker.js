// Calcul du paysage hors du fil principal : l'animation ne saccade jamais au chargement.
import { generateLandscape } from './landscape-gen.js';

self.onmessage = (e) => {
  const out = generateLandscape(e.data);
  const buffers = new Set([out.y.buffer, out.raw.buffer, out.occ.buffer, out.shadowLo.buffer, out.shadowHi.buffer]);
  self.postMessage(out, [...buffers]);
};
