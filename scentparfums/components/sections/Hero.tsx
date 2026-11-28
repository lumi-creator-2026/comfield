'use client';

import { gsap } from 'gsap';
import { useEffect, useRef } from 'react';
import { productsBySlug } from '@/data/products';
import { formatPrix, useExperience } from '@/lib/store';
import { scrollToId } from '@/lib/useSection';

const TITLE = 'Scentparfums';

export function Hero() {
  const loaded = useExperience((s) => s.loaded);
  const reduced = useExperience((s) => s.reducedMotion);
  const root = useRef<HTMLElement>(null);
  const dafwa = productsBySlug.dafwa;

  useEffect(() => {
    if (!loaded || !root.current) return;
    const ctx = gsap.context(() => {
      const d = reduced ? 0.01 : 1;
      gsap
        .timeline({ defaults: { ease: 'expo.out' } })
        .fromTo('[data-hero-char]', { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.4 * d, stagger: 0.045 * d }, 0.2)
        .fromTo('[data-hero-fade]', { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 1.2 * d, stagger: 0.12 * d }, 0.7)
        .fromTo('[data-hero-line]', { scaleY: 0 }, { scaleY: 1, duration: 1.2 * d, ease: 'power3.out' }, 1.1);
      // l'en-tête se dissout lorsque la caméra recule
      gsap.to('[data-hero-content]', {
        opacity: 0,
        y: -60,
        ease: 'none',
        scrollTrigger: { trigger: root.current, start: 'top top', end: '60% top', scrub: true },
      });
    }, root);
    return () => ctx.revert();
  }, [loaded, reduced]);

  return (
    <section ref={root} id="accueil" aria-labelledby="hero-title" className="pointer-events-none relative h-[100svh]">
      <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-full bg-gradient-to-r from-ivoire/80 via-ivoire/30 to-transparent md:w-[55%]" />
      <div data-hero-content className="relative flex h-full flex-col justify-between px-5 pb-8 pt-28 md:px-12 md:pb-12 md:pt-32">
        <div className="max-w-[48rem]">
          <p data-hero-fade className="mb-5 font-sans text-[11px] uppercase tracking-[0.35em] text-or-profond opacity-0">
            Maison de parfums rares
          </p>
          <h1 id="hero-title" className="overflow-hidden whitespace-nowrap pb-[0.08em] font-serif text-[clamp(2.9rem,7.6vw,7.4rem)] font-light leading-[0.95] tracking-[-0.02em] text-encre">
            <span className="sr-only">{TITLE}</span>
            <span aria-hidden className="inline-flex">
              {[...TITLE].map((c, i) => (
                <span key={i} data-hero-char className="inline-block opacity-0">
                  {c}
                </span>
              ))}
            </span>
          </h1>
          <p data-hero-fade className="mt-4 font-serif text-[clamp(1.25rem,2.4vw,1.9rem)] italic text-encre/80 opacity-0">
            L’art du parfum d’exception
          </p>
          <div data-hero-fade className="pointer-events-auto mt-9 flex flex-wrap items-center gap-4 opacity-0">
            <button type="button" onClick={() => scrollToId('oman-150')} data-cursor="Découvrir" className="btn-gold">
              Explorer la collection
            </button>
            <button
              type="button"
              onClick={() => useExperience.getState().openProduct('dafwa')}
              data-cursor="Découvrir"
              className="btn-ghost"
            >
              Dafwa · {formatPrix(dafwa.prix)}
            </button>
          </div>
        </div>

        <div className="flex items-end justify-between gap-6">
          <div data-hero-fade className="hidden max-w-[16rem] font-sans text-[13px] leading-relaxed text-encre/70 opacity-0 md:block">
            <span className="mb-2 block font-serif text-lg italic text-encre">Dafwa — 150 ml</span>
            {dafwa.accroche} Saisissez le flacon et faites-le tourner.
          </div>
          <div className="mx-auto flex flex-col items-center gap-3 md:mx-0">
            <span data-hero-fade className="font-sans text-[10px] uppercase tracking-[0.4em] text-encre/60 opacity-0">
              Défiler
            </span>
            <span data-hero-line className="scroll-line block h-14 w-px origin-top bg-encre/20" />
          </div>
        </div>
      </div>
    </section>
  );
}
