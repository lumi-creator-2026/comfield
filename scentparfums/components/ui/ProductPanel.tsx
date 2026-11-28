'use client';

import { gsap } from 'gsap';
import { useEffect, useRef, useState } from 'react';
import { productsBySlug, type Product } from '@/data/products';
import { addToCart } from '@/lib/cartActions';
import { runtime } from '@/lib/runtime';
import { formatPrix, useExperience } from '@/lib/store';
import { ProductPhoto } from './ProductPhoto';
import { IconArrow, IconClose, IconRotate } from './Icons';

/**
 * Fiche produit : la caméra a plongé vers le flacon (plein écran, manipulable),
 * un panneau de verre dépoli glisse depuis la droite (ou depuis le bas sur mobile).
 */
export function ProductPanel() {
  const slug = useExperience((s) => s.activeSlug);
  const webgl = useExperience((s) => s.webgl);
  const [shown, setShown] = useState<Product | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  // garde le contenu pendant l'animation de sortie
  useEffect(() => {
    if (slug) {
      lastFocus.current = document.activeElement as HTMLElement | null;
      setShown(productsBySlug[slug]);
      runtime.zoomTarget = 1;
    }
  }, [slug]);

  useEffect(() => {
    const el = panel.current;
    if (!el || !shown) return;
    const mobile = window.matchMedia('(max-width: 767px)').matches;
    const reduced = useExperience.getState().reducedMotion;
    const from = mobile ? { yPercent: 100, xPercent: 0 } : { xPercent: 105, yPercent: 0 };
    if (slug) {
      gsap.fromTo(el, { ...from, opacity: 0 }, { xPercent: 0, yPercent: 0, opacity: 1, duration: reduced ? 0.2 : 1.2, ease: 'expo.out', delay: reduced ? 0 : 0.35 });
      gsap.fromTo(
        el.querySelectorAll('[data-stagger]'),
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 1, ease: 'power3.out', stagger: 0.06, delay: reduced ? 0 : 0.6 },
      );
      gsap.fromTo(
        el.querySelectorAll('[data-note]'),
        { y: 10, opacity: 0, filter: 'blur(6px)' },
        { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.9, ease: 'power3.out', stagger: 0.09, delay: reduced ? 0 : 1.05 },
      );
      const t = setTimeout(() => title.current?.focus({ preventScroll: true }), 400);
      return () => clearTimeout(t);
    }
    gsap.to(el, {
      ...from,
      opacity: 0,
      duration: reduced ? 0.2 : 0.8,
      ease: 'power3.in',
      onComplete: () => setShown(null),
    });
    lastFocus.current?.focus?.({ preventScroll: true });
  }, [slug, shown]);

  if (!shown) return null;
  const p = shown;
  const close = () => useExperience.getState().closeProduct();

  return (
    <>
      {webgl === false && slug && (
        <div className="fixed inset-0 z-40 bg-marbre/95 md:pr-[460px]" aria-hidden>
          <ProductPhoto product={p} className="absolute inset-x-8 bottom-[60svh] top-20 md:inset-y-16 md:bottom-16" sizes="50vw" priority />
        </div>
      )}
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fiche-titre"
        onKeyDown={(e) => e.key === 'Escape' && close()}
        className="fixed inset-x-0 bottom-0 z-50 max-h-[58svh] overflow-y-auto overscroll-contain rounded-t-[28px] border border-white/50 bg-ivoire/55 opacity-0 shadow-[0_-20px_60px_-30px_rgba(26,22,18,0.45)] backdrop-blur-2xl md:inset-y-4 md:left-auto md:right-4 md:max-h-none md:w-[440px] md:rounded-[28px]"
      >
        <div className="sticky top-0 z-10 flex justify-center pt-2 md:hidden" aria-hidden>
          <span className="h-1 w-10 rounded-full bg-encre/20" />
        </div>
        <div className="flex min-h-full flex-col p-6 md:p-9">
          <div className="flex items-start justify-between" data-stagger>
            <p className="eyebrow">{p.maison}</p>
            <button type="button" onClick={close} aria-label="Fermer la fiche" data-cursor="Fermer" className="btn-round -mr-2 -mt-2 h-10 w-10">
              <IconClose className="h-4 w-4" />
            </button>
          </div>
          <h2
            id="fiche-titre"
            ref={title}
            tabIndex={-1}
            data-stagger
            className="mt-3 font-serif text-[40px] uppercase leading-none tracking-parfum text-encre outline-none md:text-[48px]"
          >
            {p.nom}
          </h2>
          <p data-stagger className="mt-3 font-serif text-xl italic text-encre/75">
            {p.accroche}
          </p>
          <div data-stagger className="mt-5 flex items-baseline justify-between border-y border-encre/10 py-4">
            <span className="font-sans text-[13px] uppercase tracking-[0.25em] text-encre/60">Eau de parfum · {p.contenance} ml</span>
            <span className="font-serif text-3xl text-encre">{formatPrix(p.prix)}</span>
          </div>
          <p data-stagger className="mt-5 font-sans text-[15px] leading-[1.65] text-encre/80">
            {p.description}
          </p>

          <Photos product={p} />

          <Pyramid product={p} />

          <Purchase key={p.slug} product={p} />

          <p data-stagger className="mt-5 flex items-center justify-center gap-2 font-sans text-[12px] text-encre/55">
            <IconRotate className="h-4 w-4 text-or" />
            {webgl === false ? 'Photo du flacon' : 'Faites tourner le flacon · pincez ou molette pour zoomer'}
          </p>
          <button type="button" onClick={close} data-stagger className="mt-4 flex items-center justify-center gap-2 font-sans text-[11px] uppercase tracking-[0.3em] text-encre/60 hover:text-encre">
            <IconArrow dir="left" className="h-4 w-4" /> Retour à la galerie
          </button>
        </div>
      </div>
    </>
  );
}

/** Photos réelles : le flacon, et son coffret quand il existe. Clic = agrandir. */
function Photos({ product }: { product: Product }) {
  const [zoom, setZoom] = useState<'flacon' | 'coffret' | null>(null);
  const variants: ('flacon' | 'coffret')[] = product.photoCoffret ? ['flacon', 'coffret'] : ['flacon'];
  return (
    <section aria-label="Photos du parfum" data-stagger className="mt-6">
      <ul className="flex gap-3">
        {variants.map((v) => (
          <li key={v} className="flex-1">
            <button
              type="button"
              onClick={() => setZoom(v)}
              data-cursor="Agrandir"
              aria-label={v === 'flacon' ? 'Agrandir la photo du flacon' : 'Agrandir la photo avec le coffret'}
              className="group relative block h-40 w-full overflow-hidden rounded-2xl border border-white/60 bg-gradient-to-b from-white/80 to-marbre/70"
            >
              <ProductPhoto product={product} variant={v} className="absolute inset-3 transition-transform duration-1000 ease-expo group-hover:scale-105" sizes="200px" priority />
              <span className="absolute bottom-2 left-3 font-sans text-[10px] uppercase tracking-[0.28em] text-encre/50">
                {v === 'flacon' ? 'Photo' : 'Avec son coffret'}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {zoom && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Photo agrandie"
          className="fixed inset-0 z-[75] grid animate-rise place-items-center bg-ivoire/95 p-6 backdrop-blur-xl"
          onClick={() => setZoom(null)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              setZoom(null);
            }
          }}
        >
          <ProductPhoto product={product} variant={zoom} className="h-[82svh] w-full max-w-3xl" sizes="(max-width: 768px) 100vw, 768px" priority />
          <button type="button" autoFocus onClick={() => setZoom(null)} aria-label="Fermer la photo" className="btn-round absolute right-5 top-5">
            <IconClose className="h-4 w-4" />
          </button>
        </div>
      )}
    </section>
  );
}

/** Pyramide olfactive : les notes apparaissent en cascade, de la tête au fond. */
function Pyramid({ product }: { product: Product }) {
  const tiers = [
    { label: 'Notes de tête', notes: product.notesTete, width: '62%' },
    { label: 'Notes de cœur', notes: product.notesCoeur, width: '81%' },
    { label: 'Notes de fond', notes: product.notesFond, width: '100%' },
  ];
  return (
    <section aria-labelledby="pyramide-titre" className="mt-7">
      <div data-stagger className="flex items-center justify-between">
        <h3 id="pyramide-titre" className="font-sans text-[11px] uppercase tracking-[0.32em] text-encre/60">
          Pyramide olfactive
        </h3>
        {product.notesAValider && process.env.NODE_ENV !== 'production' && (
          <span className="rounded-full border border-or/60 px-2 py-0.5 font-sans text-[10px] text-or-profond" title="Pyramide à valider avec la fiche officielle">
            [À COMPLÉTER]
          </span>
        )}
      </div>
      <ol className="mt-4 flex flex-col items-center gap-2.5">
        {tiers.map((t, i) => (
          <li key={t.label} data-note className="relative w-full text-center" style={{ maxWidth: t.width }}>
            <div className="rounded-2xl border border-or/30 bg-gradient-to-b from-white/55 to-white/20 px-4 py-3">
              <p className="font-sans text-[10px] uppercase tracking-[0.3em] text-or-profond">{t.label}</p>
              <p className="mt-1 font-serif text-[17px] leading-snug text-encre">{t.notes.join(' · ')}</p>
            </div>
            {i < 2 && <span aria-hidden className="mx-auto mt-2.5 block h-2.5 w-px bg-or/50" />}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Purchase({ product }: { product: Product }) {
  const [qte, setQte] = useState(1);
  const [added, setAdded] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  return (
    <div data-stagger className="mt-7 flex items-stretch gap-3">
      <div className="flex items-center rounded-full border border-encre/15" role="group" aria-label="Quantité">
        <button type="button" className="h-12 w-11 font-sans text-lg text-encre/70 hover:text-encre disabled:opacity-30" onClick={() => setQte((q) => Math.max(1, q - 1))} disabled={qte <= 1} aria-label="Diminuer la quantité">
          −
        </button>
        <output aria-live="polite" className="w-6 text-center font-sans text-[15px] tabular-nums text-encre">
          {qte}
        </output>
        <button type="button" className="h-12 w-11 font-sans text-lg text-encre/70 hover:text-encre disabled:opacity-30" onClick={() => setQte((q) => Math.min(10, q + 1))} disabled={qte >= 10} aria-label="Augmenter la quantité">
          +
        </button>
      </div>
      <button
        ref={btn}
        type="button"
        data-cursor="Ajouter"
        className="btn-gold flex-1"
        onClick={() => {
          addToCart(product.slug, qte, btn.current);
          setAdded(true);
          setTimeout(() => setAdded(false), 2200);
        }}
      >
        {added ? 'Ajouté — merci' : `Ajouter au panier · ${formatPrix(product.prix * qte)}`}
      </button>
    </div>
  );
}
