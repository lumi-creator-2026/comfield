'use client';

import { useCallback, useMemo, useRef } from 'react';
import type { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Product } from '@/data/products';
import { addToCart } from '@/lib/cartActions';
import { RING_STEP, stopIndex } from '@/lib/stops';
import { runtime, type Navigator, type SectionId } from '@/lib/runtime';
import { formatPrix, useExperience } from '@/lib/store';
import { scrollToStop, useSection } from '@/lib/useSection';
import { ProductPhoto } from '@/components/ui/ProductPhoto';
import { IconArrow, IconRotate } from '@/components/ui/Icons';
import { cn } from '@/lib/cn';

interface Props {
  id: Extract<SectionId, 'oman-150' | 'oman-100' | 'maisons'>;
  eyebrow: string;
  title: string;
  intro: string;
  items: Product[];
  mode: 'row' | 'ring';
  tone?: 'ivory' | 'amber';
}

/**
 * Section épinglée : le scroll vertical fait défiler la caméra devant chaque
 * flacon (rangée) ou fait tourner la vitrine en arc (carrousel). Le swipe
 * horizontal et les flèches naviguent d'un flacon à l'autre.
 */
export function Showcase({ id, eyebrow, title, intro, items, mode, tone = 'ivory' }: Props) {
  const webgl = useExperience((s) => s.webgl);
  const focusSlug = useExperience((s) => s.focusSlug);
  const n = items.length;
  const stRef = useRef<() => ScrollTrigger | null>(() => null);

  const makeNav = useCallback(
    (getST: () => ScrollTrigger | null): Navigator => {
      stRef.current = getST;
      const current = () => Math.round(stopIndex(runtime.scroll[id].inner, n));
      if (mode === 'ring') {
        return {
          go: (dir) => {
            runtime.carouselVel = 0;
            runtime.carouselOffset -= dir * RING_STEP;
          },
          dragEmpty: (dx, last, vx) => {
            runtime.carouselDragging = !last;
            runtime.carouselOffset += dx * 0.006;
            if (last) runtime.carouselVel = vx * 1000 * 0.006;
          },
        };
      }
      return { go: (dir) => scrollToStop(getST(), Math.max(0, Math.min(n - 1, current() + dir)), n) };
    },
    [id, mode, n],
  );
  const ref = useSection(id, { navigator: makeNav, enabled: webgl !== false });

  const focusIndex = Math.max(0, items.findIndex((p) => p.slug === focusSlug));
  const product = items[focusIndex];

  const goTo = (i: number) => {
    if (mode === 'ring') {
      const cur = focusIndex;
      let diff = i - cur;
      if (diff > n / 2) diff -= n;
      if (diff < -n / 2) diff += n;
      runtime.carouselVel = 0;
      runtime.carouselOffset -= diff * RING_STEP;
    } else {
      scrollToStop(stRef.current(), i, n);
    }
  };
  const step = (dir: 1 | -1) => {
    if (mode === 'ring') goTo((focusIndex + dir + n) % n);
    else goTo(Math.max(0, Math.min(n - 1, focusIndex + dir)));
  };

  const height = useMemo(() => `${100 + n * 70}vh`, [n]);

  if (webgl === false) return <StaticShowcase id={id} eyebrow={eyebrow} title={title} intro={intro} items={items} />;

  return (
    <section ref={ref} id={id} aria-labelledby={`${id}-title`} className="pointer-events-none relative" style={{ height }}>
      <div className="sticky top-0 flex h-[100svh] flex-col justify-between overflow-hidden px-5 pb-6 pt-24 md:px-12 md:pb-10 md:pt-28">
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 hidden w-[42%] bg-gradient-to-r from-ivoire/75 via-ivoire/25 to-transparent md:block" />
        {/* en-tête de section */}
        <header className="relative max-w-md">
          <p className={cn('eyebrow', tone === 'amber' && 'text-[#8a5a17]')}>{eyebrow}</p>
          <h2 id={`${id}-title`} className="mt-3 font-serif text-[clamp(2.2rem,5vw,4.2rem)] font-light leading-[0.95] text-encre">
            {title}
          </h2>
          <p className="mt-4 hidden max-w-sm font-sans text-[15px] leading-relaxed text-encre/70 md:block">{intro}</p>
        </header>

        {/* carte du flacon au centre */}
        <div className="relative flex items-end justify-between gap-6">
          <article
            key={product.slug}
            className="glass-card pointer-events-auto w-full max-w-[24rem] animate-rise p-4 md:p-6"
            aria-live="polite"
          >
            <div className="flex items-baseline justify-between font-sans text-[11px] uppercase tracking-[0.3em] text-encre/55">
              <span>{product.maison}</span>
              <span>
                {String(focusIndex + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}
              </span>
            </div>
            <h3 className="mt-2 font-serif text-[26px] uppercase leading-none tracking-parfum text-encre md:text-[32px]">{product.nom}</h3>
            <p className="mt-1.5 font-serif text-[17px] italic leading-snug text-encre/75 md:text-lg">{product.accroche}</p>
            {/* photo réelle du flacon, sous son nom */}
            <div className="mt-2.5 flex justify-center rounded-2xl bg-gradient-to-b from-white/70 to-marbre/60 py-1.5 md:mt-3 md:py-2">
              <ProductPhoto product={product} className="h-[76px] w-full md:h-28" sizes="120px" priority />
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-encre/10 pt-3 md:mt-4 md:pt-4">
              <span className="font-sans text-sm text-encre/60">{product.contenance} ml</span>
              <span className="font-serif text-2xl text-encre">{formatPrix(product.prix)}</span>
            </div>
            <div className="mt-3 flex gap-3 md:mt-4">
              <button
                type="button"
                className="btn-gold flex-1"
                data-cursor="Découvrir"
                onClick={() => useExperience.getState().openProduct(product.slug)}
              >
                Découvrir
              </button>
              <button
                type="button"
                className="btn-ghost"
                data-cursor="Ajouter"
                aria-label={`Ajouter ${product.nom} au panier`}
                onClick={(e) => addToCart(product.slug, 1, e.currentTarget)}
              >
                Ajouter
              </button>
            </div>
            <p className="mt-4 hidden items-center gap-2 font-sans text-[12px] text-encre/55 md:flex">
              <IconRotate className="h-4 w-4 text-or" /> Touchez le flacon pour le faire tourner
            </p>
          </article>

          {/* navigation */}
          <nav aria-label={`Parfums — ${title}`} className="pointer-events-auto hidden flex-col items-end gap-5 md:flex">
            <ol className="flex flex-col items-end gap-1.5">
              {items.map((p, i) => (
                <li key={p.slug}>
                  <button
                    type="button"
                    onClick={() => goTo(i)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && i === focusIndex) {
                        e.preventDefault();
                        useExperience.getState().openProduct(p.slug);
                      }
                    }}
                    aria-current={i === focusIndex ? 'true' : undefined}
                    data-cursor="Découvrir"
                    className={cn(
                      'group flex items-center gap-3 py-0.5 font-sans text-[11px] uppercase tracking-[0.28em] transition-colors duration-700 ease-expo',
                      i === focusIndex ? 'text-encre' : 'text-encre/40 hover:text-encre/80',
                    )}
                  >
                    {p.nom}
                    <span className={cn('h-px bg-current transition-all duration-700 ease-expo', i === focusIndex ? 'w-10 bg-or' : 'w-4')} />
                  </button>
                </li>
              ))}
            </ol>
            <div className="flex gap-2">
              <button type="button" className="btn-round" aria-label="Parfum précédent" onClick={() => step(-1)}>
                <IconArrow dir="left" className="h-4 w-4" />
              </button>
              <button type="button" className="btn-round" aria-label="Parfum suivant" onClick={() => step(1)}>
                <IconArrow className="h-4 w-4" />
              </button>
            </div>
          </nav>
        </div>

        {/* points de progression (mobile) */}
        <div className="pointer-events-auto absolute inset-x-0 top-[34%] flex justify-between px-2 md:hidden">
          <button type="button" className="btn-round h-10 w-10 bg-ivoire/40" aria-label="Parfum précédent" onClick={() => step(-1)}>
            <IconArrow dir="left" className="h-4 w-4" />
          </button>
          <button type="button" className="btn-round h-10 w-10 bg-ivoire/40" aria-label="Parfum suivant" onClick={() => step(1)}>
            <IconArrow className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}

/** Repli sans WebGL : grille éditoriale avec silhouettes vectorielles. */
function StaticShowcase({ id, eyebrow, title, intro, items }: Omit<Props, 'mode' | 'tone'>) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="relative bg-ivoire/90 px-5 py-24 md:px-12">
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={`${id}-title`} className="mt-3 font-serif text-[clamp(2.2rem,5vw,4.2rem)] font-light text-encre">
        {title}
      </h2>
      <p className="mt-4 max-w-md font-sans text-[15px] leading-relaxed text-encre/70">{intro}</p>
      <ul className="mt-12 grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-5">
        {items.map((p) => (
          <li key={p.slug} className="glass-card flex flex-col items-center p-5 text-center">
            <ProductPhoto product={p} className="h-48 w-full" sizes="(max-width: 768px) 45vw, 200px" />
            <h3 className="mt-4 font-serif text-xl uppercase tracking-parfum text-encre">{p.nom}</h3>
            <p className="font-sans text-xs uppercase tracking-[0.25em] text-encre/50">{p.maison}</p>
            <p className="mt-2 font-serif text-lg text-encre">
              {p.contenance} ml · {formatPrix(p.prix)}
            </p>
            <button type="button" className="btn-gold mt-4 w-full" onClick={() => useExperience.getState().openProduct(p.slug)}>
              Découvrir
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
