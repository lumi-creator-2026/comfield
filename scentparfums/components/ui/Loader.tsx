'use client';

import { gsap } from 'gsap';
import { useEffect, useRef, useState } from 'react';
import { useExperience } from '@/lib/store';
import { Logo } from './Logo';

/**
 * Rituel d'ouverture : une goutte d'or tombe et remplit un flacon stylisé,
 * le pourcentage s'égrène en chiffres fins, le logo apparaît, puis un voile
 * doré se dissout sur la galerie.
 */
export function Loader({ fontsReady }: { fontsReady: boolean }) {
  const sceneReady = useExperience((s) => s.sceneReady);
  const webgl = useExperience((s) => s.webgl);
  const reduced = useExperience((s) => s.reducedMotion);
  const [pct, setPct] = useState(0);
  const [gone, setGone] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const progress = useRef({ v: 0 });
  const started = useRef(performance.now());
  const finished = useRef(false);

  // progression : polices → scène compilée (avec un temps minimal de rituel).
  // Avance au temps réel (et non par image) pour rester juste même si le GPU rame.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      const elapsed = now - started.current;
      const ready = fontsReady && (sceneReady || webgl === false || elapsed > 12000);
      let target = 8 + Math.min(1, elapsed / 2600) * 22;
      if (fontsReady) target = Math.max(target, 38 + Math.min(1, elapsed / 3000) * 34);
      if (ready) target = elapsed > (reduced ? 300 : 1800) ? 100 : Math.max(target, 86);
      const v = progress.current.v;
      const speed = target === 100 ? 90 : 40; // points par seconde, au plus
      progress.current.v = Math.min(target, v + Math.max(speed * 0.25, (target - v) * 3) * dt);
      setPct(Math.floor(progress.current.v));
      if (progress.current.v < 100) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [fontsReady, sceneReady, webgl, reduced]);

  useEffect(() => {
    if (pct < 100 || finished.current || !root.current) return;
    finished.current = true;
    const q = gsap.utils.selector(root.current);
    const d = reduced ? 0.2 : 1;
    gsap
      .timeline({
        onComplete: () => setGone(true),
      })
      .to(q('[data-loader-meter]'), { opacity: 0, y: -10, duration: 0.6 * d, ease: 'power3.out' })
      .fromTo(q('[data-loader-logo]'), { opacity: 0, letterSpacing: '0.2em', filter: 'blur(8px)' }, { opacity: 1, letterSpacing: '0em', filter: 'blur(0px)', duration: 1.1 * d, ease: 'expo.out' }, '<0.1')
      .add(() => useExperience.getState().setLoaded(true), `+=${0.35 * d}`)
      .to(q('[data-loader-veil]'), { opacity: 1, duration: 0.5 * d, ease: 'power2.in' }, '<')
      .to(root.current, { opacity: 0, duration: 1.1 * d, ease: 'power3.out' });
  }, [pct, reduced]);

  if (gone) return null;
  const fill = pct / 100;

  return (
    <div ref={root} role="status" aria-live="polite" aria-label={`Chargement ${pct} %`} className="fixed inset-0 z-[100] grid place-items-center bg-ivoire">
      <div data-loader-meter className="flex flex-col items-center">
        <svg viewBox="0 0 120 200" className="h-44 w-28 overflow-visible" aria-hidden>
          <defs>
            <clipPath id="loader-flask">
              <path d="M30 72 L38 64 H82 L90 72 V178 L82 186 H38 L30 178 Z" />
            </clipPath>
            <linearGradient id="loader-gold" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor="#E8CF8A" />
              <stop offset="0.5" stopColor="#C9A24B" />
              <stop offset="1" stopColor="#9c7a2e" />
            </linearGradient>
          </defs>
          {/* goutte */}
          <path className="loader-drop" d="M60 4 C 60 4 52 16 52 21 a8 8 0 0 0 16 0 C 68 16 60 4 60 4 Z" fill="url(#loader-gold)" />
          {/* bouchon */}
          <path d="M48 64 L46 44 L42 32 H78 L74 44 L72 64 Z" fill="none" stroke="#C9A24B" strokeWidth="1" />
          {/* liquide */}
          <g clipPath="url(#loader-flask)">
            <rect x="20" y={186 - 122 * fill} width="80" height="130" fill="url(#loader-gold)" opacity="0.85" />
            <path
              className="loader-wave"
              d={`M20 ${186 - 122 * fill} q 10 -4 20 0 t 20 0 t 20 0 t 20 0 t 20 0 v 8 H20 Z`}
              fill="#E8CF8A"
            />
          </g>
          <path d="M30 72 L38 64 H82 L90 72 V178 L82 186 H38 L30 178 Z" fill="none" stroke="#C9A24B" strokeWidth="1" />
        </svg>
        <p className="mt-8 font-sans text-[13px] font-extralight tabular-nums tracking-[0.4em] text-encre/70">
          {String(pct).padStart(3, '0')}
        </p>
      </div>
      <div data-loader-logo className="absolute opacity-0">
        <Logo size="xl" tone="ink" />
      </div>
      <div data-loader-veil aria-hidden className="pointer-events-none absolute inset-0 opacity-0 [background:radial-gradient(circle_at_50%_55%,rgba(232,207,138,0.95),rgba(201,162,75,0.7)_45%,rgba(246,241,233,0.2)_80%)]" />
    </div>
  );
}
