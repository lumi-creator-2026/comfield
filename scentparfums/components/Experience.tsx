'use client';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { byCollection, productsBySlug } from '@/data/products';
import { runtime } from '@/lib/runtime';
import { useExperience, type Quality } from '@/lib/store';
import { useInteractions } from '@/lib/useInteractions';
import { Coffret } from './sections/Coffret';
import { Curtain } from './sections/Curtain';
import { Footer } from './sections/Footer';
import { Hero } from './sections/Hero';
import { Reassurance } from './sections/Reassurance';
import { Showcase } from './sections/Showcase';
import { CartDrawer } from './ui/CartDrawer';
import { Cursor } from './ui/Cursor';
import { FlyToCart } from './ui/FlyToCart';
import { Grain } from './ui/Grain';
import { Header } from './ui/Header';
import { Loader } from './ui/Loader';
import { ProductPanel } from './ui/ProductPanel';

gsap.registerPlugin(ScrollTrigger);

const Scene = dynamic(() => import('./three/Scene'), { ssr: false });

/** L'historique peut être verrouillé (page intégrée dans un cadre) : la fiche reste utilisable. */
function safePush(url: URL) {
  try {
    window.history.pushState(null, '', url);
  } catch {
    /* sans historique : pas de lien direct, rien d'autre ne change */
  }
}

function detectWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') ?? c.getContext('webgl');
    return !!gl;
  } catch {
    return false;
  }
}

function initialQuality(mobile: boolean): Quality {
  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  // Mobile : une seule passe de rendu (pas de transmission ni de post-production),
  // antialiasing matériel, marbre précalculé : fluide sur iPhone et Android.
  if (mobile) return 'low';
  if (cores <= 4 || memory <= 3) return 'medium';
  return 'ultra';
}

export default function Experience({ initialSlug }: { initialSlug?: string }) {
  const webgl = useExperience((s) => s.webgl);
  const loaded = useExperience((s) => s.loaded);
  const activeSlug = useExperience((s) => s.activeSlug);
  const cartOpen = useExperience((s) => s.cartOpen);
  const [fontsReady, setFontsReady] = useState(false);

  useInteractions();

  /* ── environnement : WebGL, mobile, mouvement réduit, qualité ── */
  useEffect(() => {
    const mobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const q = initialQuality(mobile);
    useExperience.getState().setEnv({
      webgl: detectWebGL(),
      isMobile: mobile,
      reducedMotion: rm.matches,
      quality: q,
      maxQuality: mobile ? 'low' : q === 'low' ? 'medium' : q,
      // pleine définition de l'écran (Retina compris), plafonnée à 2
      dprCap: Math.min(2, window.devicePixelRatio || 1),
    });
    const onRm = () => useExperience.getState().setEnv({ reducedMotion: rm.matches });
    rm.addEventListener('change', onRm);
    let alive = true;
    document.fonts.ready.then(() => alive && setFontsReady(true)).catch(() => alive && setFontsReady(true));
    return () => {
      alive = false;
      rm.removeEventListener('change', onRm);
    };
  }, []);

  /* ── défilement doux (Lenis) relié à ScrollTrigger ── */
  useEffect(() => {
    try {
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    } catch {
      /* cadre restreint */
    }
    window.scrollTo(0, 0);
    if (useExperience.getState().reducedMotion) return;
    const lenis = new Lenis({ duration: 1.25, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
    runtime.lenis = lenis;
    lenis.stop();
    lenis.on('scroll', ScrollTrigger.update);
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
      runtime.lenis = null;
    };
  }, []);

  /* ── verrouillage du scroll pendant le loader, la fiche et le panier ── */
  useEffect(() => {
    const locked = !loaded || !!activeSlug || cartOpen;
    document.documentElement.classList.toggle('is-locked', locked);
    if (locked) runtime.lenis?.stop();
    else runtime.lenis?.start();
  }, [loaded, activeSlug, cartOpen]);

  /* ── recalcul des déclencheurs une fois la page en place ── */
  useEffect(() => {
    if (!loaded) return;
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    // la scène se met en pause quand le footer recouvre tout l'écran
    const st = ScrollTrigger.create({
      trigger: '#apres',
      start: 'top top',
      onToggle: (s) => useExperience.getState().setPaused(s.isActive),
    });
    return () => {
      cancelAnimationFrame(id);
      st.kill();
    };
  }, [loaded, webgl]);

  /* ── fiche produit ↔ URL (?parfum=slug), bouton retour du mobile ── */
  useEffect(() => {
    if (!loaded) return;
    const fromUrl = new URLSearchParams(window.location.search).get('parfum') ?? initialSlug;
    if (fromUrl && productsBySlug[fromUrl]) useExperience.getState().openProduct(fromUrl);
    const onPop = () => {
      const slug = new URLSearchParams(window.location.search).get('parfum');
      const s = useExperience.getState();
      if (slug && productsBySlug[slug]) s.openProduct(slug);
      else s.closeProduct();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [loaded, initialSlug]);

  useEffect(() => {
    if (!loaded) return;
    const url = new URL(window.location.href);
    const current = url.searchParams.get('parfum');
    if (activeSlug && current !== activeSlug) {
      url.searchParams.set('parfum', activeSlug);
      safePush(url);
      document.title = `${productsBySlug[activeSlug].nom} — ${productsBySlug[activeSlug].maison} · Scentparfums`;
    } else if (!activeSlug && current) {
      url.searchParams.delete('parfum');
      safePush(url);
    }
    if (!activeSlug) document.title = 'Scentparfums — Parfums de luxe & niche';
  }, [activeSlug, loaded]);

  return (
    <>
      <a href="#contenu" className="skip-link">
        Aller au contenu
      </a>
      <Loader fontsReady={fontsReady} />
      {webgl && fontsReady && <Scene />}
      {webgl === false && (
        <div className="fixed inset-0 -z-0" aria-hidden>
          <Image src="/images/collection.webp" alt="" fill priority sizes="100vw" className="object-cover opacity-30" />
          <div className="absolute inset-0 bg-gradient-to-b from-ivoire/40 via-ivoire/70 to-ivoire" />
        </div>
      )}
      <Header />
      <main
        id="contenu"
        tabIndex={-1}
        className={`relative z-10 outline-none transition-opacity duration-1000 ease-expo ${activeSlug ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
        aria-hidden={activeSlug ? true : undefined}
      >
        <Hero />
        <Curtain />
        <Showcase
          id="oman-150"
          eyebrow="Oman Luxury · 150 ml"
          title="Les Grands Flacons"
          intro="Cinq essences de l’Orient précieux, en flacons de verre épais couronnés d’or. Chacune porte un nom arabe, comme une promesse."
          items={byCollection('oman-150')}
          mode="row"
        />
        <Showcase
          id="oman-100"
          eyebrow="Oman Luxury · 100 ml"
          title="L’Heure Ambrée"
          intro="Quatre compositions plus intimes, sous une lumière d’ambre. Des parfums de peau, à garder pour soi."
          items={byCollection('oman-100')}
          mode="row"
          tone="amber"
        />
        <Showcase
          id="maisons"
          eyebrow="Sospiro · Xerjoff · Matière Première · Rosendo Mateu"
          title="Les Maisons d’exception"
          intro="Six signatures choisies chez les maisons de niche les plus désirées. Faites tourner la vitrine."
          items={byCollection('maisons')}
          mode="ring"
        />
        <Coffret />
        <div id="apres">
          <Reassurance />
          <Footer />
        </div>
      </main>
      <ProductPanel />
      <CartDrawer />
      <FlyToCart />
      <Cursor />
      <Grain />
    </>
  );
}
