import Lenis from 'lenis';
import { SCENES } from '../data/content';
import { live, useExperience } from '../state/store';

/**
 * Scroll → scene coordinate. Each scene's anchor is the scroll position at
 * which the section's centre meets the viewport centre; `live.f` is the
 * piecewise-linear interpolation between anchors.
 */
let lenis: Lenis | null = null;
let anchors: number[] = [];
let raf = 0;

function measure() {
  const vh = window.innerHeight;
  const max = document.documentElement.scrollHeight - vh;
  anchors = SCENES.map((s) => {
    const el = document.getElementById(s.id);
    if (!el) return 0;
    const top = el.getBoundingClientRect().top + window.scrollY;
    return Math.min(max, Math.max(0, top + el.offsetHeight / 2 - vh / 2));
  });
  anchors[0] = 0;
  anchors[anchors.length - 1] = max;
  for (let i = 1; i < anchors.length; i++) anchors[i] = Math.max(anchors[i], anchors[i - 1] + 1);
}

function toF(y: number) {
  if (y <= anchors[0]) return 0;
  for (let i = 0; i < anchors.length - 1; i++) {
    if (y < anchors[i + 1]) return i + (y - anchors[i]) / (anchors[i + 1] - anchors[i]);
  }
  return anchors.length - 1;
}

export function startScroller() {
  const { reducedMotion } = useExperience.getState();
  lenis = reducedMotion ? null : new Lenis({ lerp: 0.075, smoothWheel: true, wheelMultiplier: 0.9, touchMultiplier: 1.4 });
  measure();
  const ro = new ResizeObserver(measure);
  ro.observe(document.body);
  window.addEventListener('resize', measure);

  const loop = (time: number) => {
    lenis?.raf(time);
    const y = lenis ? lenis.scroll : window.scrollY;
    live.f = toF(y);
    const active = Math.round(live.f);
    const st = useExperience.getState();
    if (st.activeScene !== active) st.setActiveScene(active);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  if (!useExperience.getState().introDone) lockScroll(true);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener('resize', measure);
    lenis?.destroy();
    lenis = null;
  };
}

export function lockScroll(lock: boolean) {
  document.documentElement.classList.toggle('is-locked', lock);
  if (lock) lenis?.stop();
  else lenis?.start();
}

export function scrollToId(id: string, opts: { duration?: number } = {}) {
  const el = document.getElementById(id);
  if (!el) return;
  const idx = SCENES.findIndex((s) => s.id === id);
  const y = idx >= 0 ? anchors[idx] : el.offsetTop;
  if (lenis) lenis.scrollTo(y, { duration: opts.duration ?? 2.6, easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
  else window.scrollTo({ top: y });
  // move keyboard focus to the section for screen readers
  const heading = el.querySelector<HTMLElement>('h1, h2');
  heading?.setAttribute('tabindex', '-1');
  heading?.focus({ preventScroll: true });
}
