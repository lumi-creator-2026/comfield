'use client';

import { gsap } from 'gsap';
import { useEffect } from 'react';
import { useExperience } from '@/lib/store';
import { useSection } from '@/lib/useSection';

const WORDS = [
  { word: 'Rareté.', line: 'Des flacons choisis un à un, jamais en série.' },
  { word: 'Sillage.', line: 'Une trace qui reste quand vous êtes déjà parti.' },
  { word: 'Héritage.', line: 'Des maisons qui transmettent un savoir ancien.' },
];

/** Rideau narratif : la caméra recule, la galerie apparaît, trois mots se succèdent. */
export function Curtain() {
  const ref = useSection('curtain');
  const reduced = useExperience((s) => s.reducedMotion);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: reduced ? true : 1.2 },
      });
      WORDS.forEach((_, i) => {
        const w = `[data-word="${i}"]`;
        tl.fromTo(
          w,
          { opacity: 0, y: 60, filter: 'blur(14px)', letterSpacing: '0.08em' },
          { opacity: 1, y: 0, filter: 'blur(0px)', letterSpacing: '0em', duration: 1, ease: 'power3.out' },
        );
        tl.to(w, { opacity: 0, y: -50, filter: 'blur(10px)', duration: 0.8, ease: 'power2.in' }, '+=0.7');
      });
    }, el);
    return () => ctx.revert();
  }, [ref, reduced]);

  return (
    <section ref={ref} id="manifeste" aria-label="Manifeste" className="pointer-events-none relative h-[340vh]">
      <div className="sticky top-0 grid h-[100svh] place-items-center overflow-hidden px-6">
        {WORDS.map((w, i) => (
          <div key={w.word} data-word={i} className="col-start-1 row-start-1 text-center opacity-0">
            <p className="font-serif text-[clamp(4rem,14vw,12rem)] font-light italic leading-none text-encre [text-shadow:0_1px_40px_rgba(246,241,233,0.9)]">
              {w.word}
            </p>
            <p className="mx-auto mt-6 max-w-sm font-sans text-[15px] leading-relaxed text-encre/75">{w.line}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
