'use client';

import { useEffect, useRef, useState } from 'react';
import { useExperience } from '@/lib/store';
import { cn } from '@/lib/cn';

/** Curseur : cercle doré fin, « Tourner ↻ » sur un flacon, « Découvrir » sur un lien. */
export function Cursor() {
  const ring = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [domLabel, setDomLabel] = useState<string | null>(null);
  const sceneLabel = useExperience((s) => s.cursorLabel);
  const label = domLabel ?? sceneLabel;

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)');
    setEnabled(fine.matches);
    const onChange = () => setEnabled(fine.matches);
    fine.addEventListener('change', onChange);
    return () => fine.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    document.documentElement.classList.add('has-custom-cursor');
    const pos = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const cur = { ...pos };
    let raf = 0;
    let visible = false;
    const move = (e: PointerEvent) => {
      pos.x = e.clientX;
      pos.y = e.clientY;
      if (!visible && ring.current && dot.current) {
        visible = true;
        ring.current.style.opacity = '1';
        dot.current.style.opacity = '1';
      }
      const t = (e.target as HTMLElement | null)?.closest?.('[data-cursor], a, button') as HTMLElement | null;
      setDomLabel(t ? t.dataset.cursor ?? 'Découvrir' : null);
    };
    const leave = () => {
      visible = false;
      if (ring.current && dot.current) {
        ring.current.style.opacity = '0';
        dot.current.style.opacity = '0';
      }
    };
    const loop = () => {
      cur.x += (pos.x - cur.x) * 0.18;
      cur.y += (pos.y - cur.y) * 0.18;
      if (ring.current) ring.current.style.transform = `translate3d(${cur.x}px, ${cur.y}px, 0)`;
      if (dot.current) dot.current.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', leave);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', leave);
      document.documentElement.classList.remove('has-custom-cursor');
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <>
      <div ref={ring} aria-hidden className="pointer-events-none fixed left-0 top-0 z-[90] opacity-0 transition-opacity duration-500">
        <div
          className={cn(
            'flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-or transition-all duration-700 ease-expo',
            label ? 'h-[86px] w-[86px] bg-ivoire/25 backdrop-blur-[2px]' : 'h-9 w-9',
          )}
        >
          <span className={cn('whitespace-nowrap font-sans text-[10px] uppercase tracking-[0.22em] text-encre transition-opacity duration-500', label ? 'opacity-100' : 'opacity-0')}>
            {label}
          </span>
        </div>
      </div>
      <div ref={dot} aria-hidden className="pointer-events-none fixed left-0 top-0 z-[90] opacity-0">
        <div className="h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-or" />
      </div>
    </>
  );
}
