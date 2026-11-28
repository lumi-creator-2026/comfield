'use client';

import { gsap } from 'gsap';
import { useEffect } from 'react';
import { allSlugs } from '@/lib/stops';
import { products, valeurCoffret } from '@/data/products';
import { impulse } from '@/lib/runtime';
import { formatPrix, useCart, useExperience } from '@/lib/store';
import { useSection } from '@/lib/useSection';
import { ProductPhoto } from '@/components/ui/ProductPhoto';

/** Le Coffret : les quinze flacons s'envolent et se rassemblent en une composition finale. */
export function Coffret() {
  const webgl = useExperience((s) => s.webgl);
  const reduced = useExperience((s) => s.reducedMotion);
  const ref = useSection('coffret', { enabled: webgl !== false });

  useEffect(() => {
    const el = ref.current;
    if (!el || webgl === false) return;
    const ctx = gsap.context(() => {
      gsap
        .timeline({ scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: reduced ? true : 1 } })
        .fromTo('[data-coffret-title]', { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power3.out' }, 0.05)
        .fromTo('[data-coffret-cta]', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.25, ease: 'power3.out' }, 0.55)
        .to({}, { duration: 0.2 });
    }, el);
    return () => ctx.revert();
  }, [ref, webgl, reduced]);

  const addAll = () => {
    useCart.getState().addMany(allSlugs);
    allSlugs.forEach((s, i) => setTimeout(() => impulse(s, 7), i * 60));
    const ui = useExperience.getState();
    ui.pulseCart();
    setTimeout(() => ui.setCartOpen(true), 900);
  };

  const content = (
    <>
      <div data-coffret-title className="mx-auto max-w-2xl text-center">
        <p className="eyebrow">La composition finale</p>
        <h2 id="coffret-title" className="mt-3 font-serif text-[clamp(2.2rem,4.6vw,3.8rem)] font-light leading-[0.95] text-encre [text-shadow:0_1px_30px_rgba(246,241,233,0.95)]">
          Le Coffret Scentparfums
        </h2>
        <p className="mt-4 font-serif text-xl italic text-encre/75">Quinze flacons d’exception, réunis pour la première fois.</p>
      </div>
      <div data-coffret-cta className="pointer-events-auto mx-auto mt-auto flex max-w-xl flex-col items-center gap-4 text-center">
        <p className="font-sans text-[11px] uppercase tracking-[0.35em] text-encre/60">Valeur totale</p>
        <p className="font-serif text-[clamp(2.2rem,4.5vw,3.4rem)] leading-none text-encre [text-shadow:0_1px_30px_rgba(246,241,233,0.95)]">{formatPrix(valeurCoffret)}</p>
        <button type="button" onClick={addAll} data-cursor="Ajouter" className="btn-gold">
          Ajouter les 15 flacons au panier
        </button>
        <p className="font-sans text-[12px] text-encre/55">Écrin de laque noire, carte manuscrite, échantillons offerts.</p>
      </div>
    </>
  );

  if (webgl === false) {
    return (
      <section id="coffret" aria-labelledby="coffret-title" className="relative flex flex-col gap-12 bg-marbre px-5 py-24 md:px-12">
        {content}
        <ul className="mx-auto grid max-w-4xl grid-cols-5 gap-3">
          {products.map((p) => (
            <li key={p.slug} className="flex justify-center">
              <ProductPhoto product={p} className="h-28 w-16" sizes="64px" />
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <section ref={ref} id="coffret" aria-labelledby="coffret-title" className="pointer-events-none relative h-[260vh]">
      <div className="sticky top-0 flex h-[100svh] flex-col px-5 pb-10 pt-24 md:px-12 md:pb-12 md:pt-28">{content}</div>
    </section>
  );
}
