'use client';

import { gsap } from 'gsap';
import { useEffect, useRef, useState } from 'react';
import { productsBySlug, type Product } from '@/data/products';
import { cartCount, cartTotal, formatPrix, useCart, useExperience } from '@/lib/store';
import { scrollToId } from '@/lib/useSection';
import { ProductPhoto } from './ProductPhoto';
import { IconClose } from './Icons';

/** Tiroir panier : photos des flacons, quantités, sous-total, finalisation. */
export function CartDrawer() {
  const open = useExperience((s) => s.cartOpen);
  const lines = useCart((s) => s.lines);
  const [hydrated, setHydrated] = useState(false);
  const [checkout, setCheckout] = useState<{ state: 'idle' | 'loading' | 'error'; message?: string }>({ state: 'idle' });
  const drawer = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const closeBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => setHydrated(true), []);

  useEffect(() => {
    const reduced = useExperience.getState().reducedMotion;
    if (open) {
      setMounted(true);
      return;
    }
    if (!drawer.current) return;
    gsap.to(drawer.current, { xPercent: 105, duration: reduced ? 0.15 : 0.8, ease: 'power3.in' });
    gsap.to(backdrop.current, { opacity: 0, duration: reduced ? 0.15 : 0.6, onComplete: () => setMounted(false) });
  }, [open]);

  useEffect(() => {
    if (!mounted || !open || !drawer.current) return;
    const reduced = useExperience.getState().reducedMotion;
    gsap.fromTo(drawer.current, { xPercent: 105, x: 0 }, { xPercent: 0, x: 0, duration: reduced ? 0.15 : 1.1, ease: 'expo.out' });
    gsap.fromTo(backdrop.current, { opacity: 0 }, { opacity: 1, duration: 0.6 });
    gsap.fromTo(drawer.current.querySelectorAll('[data-line]'), { x: 30, opacity: 0 }, { x: 0, opacity: 1, stagger: 0.07, duration: 0.9, ease: 'power3.out', delay: 0.25 });
    closeBtn.current?.focus({ preventScroll: true });
  }, [mounted, open]);

  if (!mounted) return null;
  const close = () => useExperience.getState().setCartOpen(false);
  const visibleLines = hydrated ? lines : [];
  const total = cartTotal(visibleLines);
  const count = cartCount(visibleLines);

  const finalize = async () => {
    setCheckout({ state: 'loading' });
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lines: visibleLines }),
      });
      const data = (await res.json()) as { url?: string; message?: string };
      if (res.ok && data.url) {
        window.location.assign(data.url);
        return;
      }
      setCheckout({ state: 'error', message: data.message ?? 'Le paiement est momentanément indisponible.' });
    } catch {
      setCheckout({ state: 'error', message: 'Connexion interrompue. Veuillez réessayer.' });
    }
  };

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-labelledby="panier-titre" onKeyDown={(e) => e.key === 'Escape' && close()}>
      <div ref={backdrop} className="absolute inset-0 bg-laque/30 backdrop-blur-[3px]" onClick={close} aria-hidden />
      <div ref={drawer} className="absolute inset-y-0 right-0 flex w-full max-w-[440px] flex-col bg-ivoire/90 shadow-[-30px_0_80px_-40px_rgba(14,12,10,0.6)] backdrop-blur-2xl">
        <div className="flex items-center justify-between border-b border-encre/10 px-6 py-6 md:px-8">
          <div>
            <h2 id="panier-titre" className="font-serif text-3xl text-encre">
              Votre sélection
            </h2>
            <p className="mt-1 font-sans text-[12px] uppercase tracking-[0.28em] text-encre/50">
              {count} flacon{count > 1 ? 's' : ''}
            </p>
          </div>
          <button ref={closeBtn} type="button" onClick={close} aria-label="Fermer le panier" data-cursor="Fermer" className="btn-round h-11 w-11">
            <IconClose className="h-4 w-4" />
          </button>
        </div>

        <div className="relative flex-1 overflow-y-auto overscroll-contain px-6 md:px-8" id="cart-scroll">
          {visibleLines.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-16 text-center">
              <p className="font-serif text-2xl italic text-encre/80">Votre écrin attend son premier flacon.</p>
              <button
                type="button"
                className="btn-gold mt-8"
                onClick={() => {
                  close();
                  scrollToId('oman-150');
                }}
              >
                Explorer la collection
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-encre/10">
              {visibleLines.map((l) => {
                const p = productsBySlug[l.slug];
                return <CartLineItem key={l.slug} product={p} quantite={l.quantite} />;
              })}
            </ul>
          )}
        </div>

        {visibleLines.length > 0 && (
          <div className="border-t border-encre/10 px-6 py-6 md:px-8">
            <div className="flex items-baseline justify-between">
              <span className="font-sans text-[12px] uppercase tracking-[0.3em] text-encre/60">Sous-total</span>
              <span className="font-serif text-3xl text-encre">{formatPrix(total)}</span>
            </div>
            <p className="mt-2 font-sans text-[12px] text-encre/55">Livraison soignée et échantillon offerts. Taxes incluses.</p>
            <button type="button" onClick={finalize} disabled={checkout.state === 'loading'} data-cursor="Commander" className="btn-gold mt-5 w-full">
              {checkout.state === 'loading' ? 'Préparation…' : 'Finaliser ma commande'}
            </button>
            {checkout.state === 'error' && (
              <p role="alert" className="mt-3 text-center font-sans text-[13px] text-[#8a3b2a]">
                {checkout.message}
              </p>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

function CartLineItem({ product, quantite }: { product: Product; quantite: number }) {
  const { setQuantite, remove } = useCart.getState();
  return (
    <li data-line className="flex gap-4 py-5">
      <div className="relative h-24 w-[72px] shrink-0 overflow-hidden rounded-2xl bg-gradient-to-b from-white/70 to-marbre">
        <ProductPhoto product={product} className="absolute inset-2" sizes="72px" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-sans text-[10px] uppercase tracking-[0.28em] text-encre/50">{product.maison}</p>
            <p className="mt-1 font-serif text-xl uppercase tracking-parfum text-encre">{product.nom}</p>
            <p className="font-sans text-[12px] text-encre/55">{product.contenance} ml</p>
          </div>
          <p className="font-serif text-lg text-encre">{formatPrix(product.prix * quantite)}</p>
        </div>
        <div className="mt-auto flex items-center justify-between pt-3">
          <div className="flex items-center rounded-full border border-encre/15" role="group" aria-label={`Quantité de ${product.nom}`}>
            <button type="button" className="h-8 w-8 text-encre/70 hover:text-encre disabled:opacity-30" onClick={() => setQuantite(product.slug, quantite - 1)} disabled={quantite <= 1} aria-label="Diminuer">
              −
            </button>
            <span className="w-5 text-center font-sans text-[13px] tabular-nums">{quantite}</span>
            <button type="button" className="h-8 w-8 text-encre/70 hover:text-encre disabled:opacity-30" onClick={() => setQuantite(product.slug, quantite + 1)} disabled={quantite >= 10} aria-label="Augmenter">
              +
            </button>
          </div>
          <button type="button" onClick={() => remove(product.slug)} className="font-sans text-[11px] uppercase tracking-[0.25em] text-encre/45 underline-offset-4 hover:text-encre hover:underline">
            Retirer
          </button>
        </div>
      </div>
    </li>
  );
}
