'use client';

import { useEffect, useRef, useState } from 'react';
import { cartCount, useCart, useExperience } from '@/lib/store';
import { scrollToId } from '@/lib/useSection';
import { cn } from '@/lib/cn';
import { IconBag } from './Icons';
import { Logo } from './Logo';

const LINKS = [
  { id: 'oman-150', label: 'Collections' },
  { id: 'maisons', label: 'Maisons' },
  { id: 'coffret', label: 'Coffret' },
];

export function Header() {
  const [compact, setCompact] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const rawCount = useCart((s) => cartCount(s.lines));
  const pulse = useExperience((s) => s.cartPulse);
  const badge = useRef<HTMLSpanElement>(null);

  const count = hydrated ? rawCount : 0;

  useEffect(() => {
    setHydrated(true);
    const onScroll = () => setCompact(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!pulse || !badge.current) return;
    badge.current.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.6)' }, { transform: 'scale(1)' }],
      { duration: 700, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    );
  }, [pulse]);

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-40 transition-all duration-1000 ease-expo',
        compact ? 'py-2.5' : 'py-5 md:py-7',
      )}
    >
      <div
        className={cn(
          'mx-3 flex items-center justify-between rounded-full px-4 transition-all duration-1000 ease-expo md:mx-8 md:px-6',
          compact ? 'border border-white/50 bg-ivoire/60 py-2 shadow-[0_10px_40px_-20px_rgba(26,22,18,0.35)] backdrop-blur-xl' : 'border border-transparent py-1',
        )}
      >
        <a href="#accueil" onClick={(e) => { e.preventDefault(); scrollToId('accueil'); }} aria-label="Scentparfums — accueil" data-cursor="Accueil" className="block origin-left transition-transform duration-1000 ease-expo" style={{ transform: compact ? 'scale(0.82)' : 'scale(1)' }}>
          <Logo size="sm" tone="ink" />
        </a>
        <nav aria-label="Navigation principale" className="hidden md:block">
          <ul className="flex gap-10">
            {LINKS.map((l) => (
              <li key={l.id}>
                <a
                  href={`#${l.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    useExperience.getState().closeProduct();
                    scrollToId(l.id);
                  }}
                  data-cursor="Découvrir"
                  className="link-underline font-sans text-[11px] uppercase tracking-[0.32em] text-encre/80 hover:text-encre"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <button
          id="cart-button"
          type="button"
          onClick={() => useExperience.getState().setCartOpen(true)}
          aria-label={`Ouvrir le panier (${count} article${count > 1 ? 's' : ''})`}
          data-cursor="Panier"
          className="relative flex h-11 w-11 items-center justify-center rounded-full text-encre transition-colors hover:text-or"
        >
          <IconBag className="h-[22px] w-[22px]" />
          <span
            ref={badge}
            aria-hidden
            className={cn(
              'absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-or px-1 font-sans text-[10px] font-semibold text-laque transition-opacity duration-500',
              count > 0 ? 'opacity-100' : 'opacity-0',
            )}
          >
            {count}
          </span>
        </button>
      </div>
    </header>
  );
}
