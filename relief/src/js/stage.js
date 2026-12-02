/**
 * LA SCÈNE — un seul moteur WebGL et une seule boucle de rendu pour tout le site.
 *
 * En haut de page, le hero (le logo devenu objet, éclairé comme en studio) ;
 * plus bas, la galerie des réalisations. Les deux partagent la même toile et
 * le même moteur : à chaque image, un seul des deux est dessiné, et seulement
 * s'il est à l'écran. La boucle s'arrête quand l'onglet est caché.
 */
import { WebGLRenderer, SRGBColorSpace, NeutralToneMapping, PCFShadowMap } from 'three';
import { gsap } from './scroll.js';

export function createStage({ canvas, isMobile }) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance', stencil: false });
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

  const parts = { hero: null, gallery: null };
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
    meter.textContent = `${fps} images/s · pire image ${Math.round(mWorst)} ms\nrendu ${renderer.getPixelRatio().toFixed(2)}x · ${drawn || 'rien'}${parts.hero?.quality ? ` · ${parts.hero.quality()}` : ''}\n${gpu.replace(/ANGLE \(|\)$/g, '').slice(0, 64) || 'carte graphique inconnue'}`;
    mFrames = mTime = mWorst = 0;
  };

  const root = document.documentElement;
  let heroLive = null;
  const loop = (_t, dtMs) => {
    if (!running) return;
    if (meter) meterTick(dtMs);
    const onHero = !!(parts.hero && parts.hero.active());
    if (onHero !== heroLive) {
      heroLive = onHero;
      root.classList.toggle('hero-live', onHero);
      // le hero s'efface : sa dernière image ne doit jamais rester derrière la page
      if (!onHero) {
        renderer.setRenderTarget(null);
        renderer.clear();
      }
    }
    if (onHero) {
      drawn = 'hero';
      parts.hero.frame(dtMs);
      return;
    }
    // après la plongée : la couverture s'efface sur la première strate
    parts.hero?.coverAfter(scrollY);
    if (parts.gallery?.active()) {
      drawn = 'galerie';
      parts.gallery.frame(dtMs);
    } else {
      drawn = '';
      parts.gallery?.rest();
    }
  };
  gsap.ticker.add(loop);

  return {
    renderer,
    gpu,
    setHero(h) {
      parts.hero = h;
    },
    setGallery(g) {
      parts.gallery = g;
    },
  };
}
