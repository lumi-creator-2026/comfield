import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { live, useExperience } from '../state/store';
import { lockScroll } from '../hooks/scroller';
import { Logo } from './Logo';

const BOOT = [
  'Site model',
  'Docks 01 — 12',
  'Fleet & yard',
  'Storage & racking',
  'Internal flows',
  'Network',
];

/**
 * Arrival sequence: the experience "initialises" — systems come online
 * one by one while the camera approaches the site from far away.
 */
export function Intro() {
  const reduced = useExperience((s) => s.reducedMotion);
  const setIntroDone = useExperience((s) => s.setIntroDone);
  const root = useRef<HTMLDivElement>(null!);
  const [step, setStep] = useState(0);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          setIntroDone();
          lockScroll(false);
          setGone(true);
        },
      });
      const k = reduced ? 0.15 : 1;
      tl.set(live, { intro: reduced ? 1 : 0 });
      tl.from('.intro__grid', { opacity: 0, duration: 1.2 * k, ease: 'power2.out' });
      BOOT.forEach((_, i) => tl.call(() => setStep(i + 1), undefined, 0.5 * k + i * 0.42 * k));
      tl.to('.intro__bar i', { scaleX: 1, duration: BOOT.length * 0.42 * k, ease: 'none' }, 0.5 * k);
      if (!reduced) tl.to(live, { intro: 1, duration: 6.2, ease: 'power2.inOut' }, 0.9);
      tl.fromTo('.intro__logo', { opacity: 0, y: 24, filter: 'blur(12px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.2 * k, ease: 'power3.out' }, 1.6 * k);
      tl.fromTo('.intro__title', { opacity: 0, letterSpacing: '0.6em' }, { opacity: 1, letterSpacing: '0.32em', duration: 1.4 * k, ease: 'power3.out' }, 2.0 * k);
      tl.fromTo('.intro__place', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 1 * k, ease: 'power3.out' }, 2.6 * k);
      tl.to('.intro__boot', { opacity: 0, duration: 0.6 * k }, 3.6 * k);
      tl.to(root.current, { opacity: 0, duration: 1.4 * k, ease: 'power2.inOut' }, reduced ? 0.8 : 4.6);
    }, root);
    return () => ctx.revert();
  }, [reduced, setIntroDone]);

  if (gone) return null;
  return (
    <div ref={root} className="intro" role="status" aria-live="polite">
      <div className="intro__grid" aria-hidden="true" />
      <div className="intro__center">
        <div className="intro__logo">
          <Logo className="logo--xl" />
        </div>
        <p className="intro__title">DSV LOGISTICS</p>
        <p className="intro__place">SENEFFE — BELGIUM</p>
      </div>
      <div className="intro__boot">
        <div className="intro__bar" aria-hidden="true">
          <i />
        </div>
        <ul>
          {BOOT.map((b, i) => (
            <li key={b} className={i < step ? 'on' : ''}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              {b}
              <em>{i < step ? 'online' : '···'}</em>
            </li>
          ))}
        </ul>
        <p className="sr-only">Loading the 3D experience</p>
      </div>
    </div>
  );
}
