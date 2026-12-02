/**
 * LA SCÈNE — un seul moteur WebGL et une seule boucle de rendu pour tout le site.
 *
 * Le monde (le voyage : surface, fracture, puits) est dessiné derrière toute
 * la page. Tant que la galerie des réalisations est à l'écran, c'est elle
 * qui occupe le moteur (elle rejoindra le monde, dans la roche). La boucle
 * s'arrête quand l'onglet est caché.
 */
import { WebGLRenderer, SRGBColorSpace, NeutralToneMapping, PCFShadowMap } from 'three';
import { gsap } from './scroll.js';

export function createStage({ canvas, isMobile }) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance', stencil: false });
  } catch {
    return null;
  }
  // Pas de carte graphique (rendu logiciel) : on garde le rendu statique.
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '';
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu) && !/[?&]3d\b/.test(location.search)) {
    renderer.dispose();
    return null;
  }
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.setClearColor(0x000000, 0);
  if (!isMobile) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
  }

  const parts = { world: null, gallery: null };
  let running = !document.hidden;
  document.addEventListener('visibilitychange', () => (running = !document.hidden));

  // compteur de test (adresse + « ?fps ») : fluidité réelle, résolution, scène dessinée, carte graphique
  let meter = null;
  let mFrames = 0;
  let mTime = 0;
  let mWorst = 0;
  let drawn = '';
  if (/[?&]fps\b/.test(location.search)) {
    meter = document.createElement('div');
    meter.setAttribute('aria-hidden', 'true');
    meter.style.cssText =
      'position:fixed;left:12px;bottom:12px;z-index:99999;padding:8px 12px;border-radius:10px;background:rgba(10,10,12,.82);color:#f4f1ec;font:500 12px/1.5 ui-monospace,monospace;pointer-events:none;white-space:pre';
    document.body.appendChild(meter);
  }
  const meterTick = (dtMs) => {
    mFrames++;
    mTime += dtMs;
    mWorst = Math.max(mWorst, dtMs);
    if (mTime < 1000) return;
    const fps = Math.round((mFrames * 1000) / mTime);
    meter.textContent = `${fps} images/s · pire image ${Math.round(mWorst)} ms\nrendu ${renderer.getPixelRatio().toFixed(2)}x · ${drawn || 'rien'}${parts.world?.quality ? ` · ${parts.world.quality()}` : ''}\n${gpu.replace(/ANGLE \(|\)$/g, '').slice(0, 64) || 'carte graphique inconnue'}`;
    mFrames = mTime = mWorst = 0;
  };

  const loop = (_t, dtMs) => {
    if (!running) return;
    if (meter) meterTick(dtMs);
    if (parts.gallery?.active()) {
      drawn = 'galerie';
      parts.gallery.frame(dtMs);
      return;
    }
    parts.gallery?.rest();
    if (parts.world) {
      drawn = 'monde';
      parts.world.frame(dtMs);
    } else drawn = '';
  };
  gsap.ticker.add(loop);

  return {
    renderer,
    gpu,
    setWorld(w) {
      parts.world = w;
    },
    setGallery(g) {
      parts.gallery = g;
    },
  };
}
