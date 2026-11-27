import { useEffect } from 'react';
import { live, useExperience, type Quality } from '../state/store';

/** Picks an initial render tier from device signals (refined at runtime by PerformanceMonitor). */
export function detectQuality(): Quality {
  const forced = new URLSearchParams(location.search).get('quality');
  if (forced === 'high' || forced === 'medium' || forced === 'low') return forced;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const cores = nav.hardwareConcurrency ?? 4;
  const mem = nav.deviceMemory ?? 8;
  let gpuWeak = false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    const r = ext && gl ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    gpuWeak = /swiftshader|llvmpipe|software|mali-4|adreno \(tm\) 3/i.test(r);
  } catch {
    /* ignore */
  }
  if (gpuWeak || (coarse && small) || cores <= 4 || mem <= 3) return 'low';
  if (coarse || cores <= 6 || mem <= 4) return 'medium';
  return 'high';
}

export function useEnvironment() {
  const setReducedMotion = useExperience((s) => s.setReducedMotion);
  const setQuality = useExperience((s) => s.setQuality);
  useEffect(() => {
    setQuality(detectQuality());
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReducedMotion(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    const onMove = (e: PointerEvent) => {
      live.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      live.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      mq.removeEventListener('change', apply);
      window.removeEventListener('pointermove', onMove);
    };
  }, [setQuality, setReducedMotion]);
}

/** Reveal-on-view for any element carrying `data-reveal`. */
export function useReveal() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add('is-in')),
      { threshold: 0.2, rootMargin: '0px 0px -8% 0px' },
    );
    const scan = () => document.querySelectorAll('[data-reveal]:not(.is-in)').forEach((el) => io.observe(el));
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);
}

/** Magnetic hover for buttons (desktop pointers only). */
export function magnetic(el: HTMLElement | null, strength = 0.28) {
  if (!el || window.matchMedia('(pointer: coarse)').matches) return;
  const move = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    const x = e.clientX - (r.left + r.width / 2);
    const y = e.clientY - (r.top + r.height / 2);
    el.style.transform = `translate(${x * strength}px, ${y * strength}px)`;
  };
  const leave = () => (el.style.transform = '');
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
}
