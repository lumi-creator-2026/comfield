'use client';

import { gsap } from 'gsap';
import { useEffect, useRef, useState } from 'react';
import { productsBySlug } from '@/data/products';
import { useExperience } from '@/lib/store';
import { ProductPhoto } from './ProductPhoto';

/** Le flacon s'envole en arc vers l'icône panier, qui pulse à l'arrivée. */
export function FlyToCart() {
  const fly = useExperience((s) => s.fly);
  const reduced = useExperience((s) => s.reducedMotion);
  const el = useRef<HTMLDivElement>(null);
  const [slug, setSlug] = useState<string | null>(null);

  useEffect(() => {
    if (!fly) return;
    setSlug(fly.slug);
  }, [fly]);

  useEffect(() => {
    if (!fly || !el.current || slug !== fly.slug) return;
    const target = document.getElementById('cart-button')?.getBoundingClientRect();
    const tx = target ? target.left + target.width / 2 : window.innerWidth - 40;
    const ty = target ? target.top + target.height / 2 : 30;
    const node = el.current;
    const p = { t: 0 };
    const sx = fly.x;
    const sy = fly.y;
    const cx = (sx + tx) / 2 + 60;
    const cy = Math.min(sy, ty) - 180;
    gsap.killTweensOf(p);
    const tween = gsap.to(p, {
      t: 1,
      duration: reduced ? 0.3 : 1.15,
      ease: 'power3.inOut',
      onStart: () => {
        node.style.opacity = '1';
      },
      onUpdate: () => {
        const t = p.t;
        const x = (1 - t) * (1 - t) * sx + 2 * (1 - t) * t * cx + t * t * tx;
        const y = (1 - t) * (1 - t) * sy + 2 * (1 - t) * t * cy + t * t * ty;
        const s = 1 - t * 0.82;
        node.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${s}) rotate(${t * 18}deg)`;
        node.style.opacity = String(t > 0.85 ? (1 - t) / 0.15 : 1);
      },
      onComplete: () => {
        node.style.opacity = '0';
        useExperience.getState().pulseCart();
      },
    });
    return () => {
      tween.kill();
    };
  }, [fly, slug, reduced]);

  const product = slug ? productsBySlug[slug] : null;
  return (
    <div ref={el} aria-hidden className="pointer-events-none fixed left-0 top-0 z-[80] opacity-0 drop-shadow-[0_12px_30px_rgba(201,162,75,0.55)]">
      {product && <ProductPhoto product={product} className="h-40 w-24" sizes="96px" />}
    </div>
  );
}
