'use client';

import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { productsBySlug } from '@/data/products';

/* ───────────────────────────── Panier (persisté) ───────────────────────────── */

export interface CartLine {
  slug: string;
  quantite: number;
}

interface CartState {
  lines: CartLine[];
  add: (slug: string, quantite?: number) => void;
  addMany: (slugs: string[]) => void;
  setQuantite: (slug: string, quantite: number) => void;
  remove: (slug: string) => void;
  clear: () => void;
}

/** localStorage peut être indisponible (navigation privée, iframe, quota) : tout est protégé. */
const safeStorage: StateStorage = {
  getItem: (name) => {
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      window.localStorage.setItem(name, value);
    } catch {
      /* stockage indisponible : le panier reste en mémoire */
    }
  },
  removeItem: (name) => {
    try {
      window.localStorage.removeItem(name);
    } catch {
      /* rien */
    }
  },
};

const MAX_QTE = 10;
const clampQte = (q: number) => Math.max(1, Math.min(MAX_QTE, Math.round(q)));

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      add: (slug, quantite = 1) =>
        set((s) => {
          if (!productsBySlug[slug]) return s;
          const existing = s.lines.find((l) => l.slug === slug);
          if (existing) {
            return {
              lines: s.lines.map((l) =>
                l.slug === slug ? { ...l, quantite: clampQte(l.quantite + quantite) } : l,
              ),
            };
          }
          return { lines: [...s.lines, { slug, quantite: clampQte(quantite) }] };
        }),
      addMany: (slugs) =>
        set((s) => {
          const lines = [...s.lines];
          for (const slug of slugs) {
            if (!productsBySlug[slug]) continue;
            const i = lines.findIndex((l) => l.slug === slug);
            if (i >= 0) lines[i] = { ...lines[i], quantite: clampQte(lines[i].quantite + 1) };
            else lines.push({ slug, quantite: 1 });
          }
          return { lines };
        }),
      setQuantite: (slug, quantite) =>
        set((s) => ({
          lines: s.lines.map((l) => (l.slug === slug ? { ...l, quantite: clampQte(quantite) } : l)),
        })),
      remove: (slug) => set((s) => ({ lines: s.lines.filter((l) => l.slug !== slug) })),
      clear: () => set({ lines: [] }),
    }),
    {
      name: 'scentparfums-panier',
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => ({ lines: s.lines }),
      // Sécurité : on ignore les lignes dont le produit n'existe plus.
      merge: (persisted, current) => {
        const p = persisted as Partial<CartState> | undefined;
        const lines = Array.isArray(p?.lines)
          ? p!.lines.filter((l) => l && productsBySlug[l.slug]).map((l) => ({ slug: l.slug, quantite: clampQte(l.quantite) }))
          : [];
        return { ...current, lines };
      },
    },
  ),
);

export const cartCount = (lines: CartLine[]) => lines.reduce((s, l) => s + l.quantite, 0);
export const cartTotal = (lines: CartLine[]) =>
  lines.reduce((s, l) => s + (productsBySlug[l.slug]?.prix ?? 0) * l.quantite, 0);

/* ─────────────────────────── Expérience (non persisté) ─────────────────────────── */

/**
 * Paliers de rendu, du plus riche au plus léger. On retire d'abord les effets
 * (profondeur de champ, occlusion, caustiques), puis la réfraction, et la
 * résolution en tout dernier : la netteté passe avant les effets.
 *  - ultra  : verre réfractant + AO + profondeur de champ + caustiques
 *  - high   : verre réfractant, bloom
 *  - medium : reflets + jus transmissif, bloom
 *  - low    : matériaux légers, sans post-production
 */
export type Quality = 'ultra' | 'high' | 'medium' | 'low';

/** Les matériaux des flacons ne distinguent pas ultra et high (aucune recompilation). */
export const materialTier = (q: Quality): Exclude<Quality, 'ultra'> => (q === 'ultra' ? 'high' : q);

interface ExperienceState {
  loaded: boolean;
  loadedAt: number;
  sceneReady: boolean;
  heroActive: boolean;
  /** Plafond de densité de pixels du Canvas (abaissé seulement en dernier recours). */
  dprCap: number;
  paused: boolean;
  webgl: boolean | null;
  quality: Quality;
  maxQuality: Quality;
  isMobile: boolean;
  reducedMotion: boolean;
  activeSlug: string | null;
  hoveredSlug: string | null;
  focusSlug: string;
  cartOpen: boolean;
  cursorLabel: string | null;
  fly: { slug: string; x: number; y: number; id: number } | null;
  cartPulse: number;
  setLoaded: (v: boolean) => void;
  setHeroActive: (v: boolean) => void;
  setDprCap: (v: number) => void;
  setSceneReady: (v: boolean) => void;
  setPaused: (v: boolean) => void;
  setEnv: (v: Partial<Pick<ExperienceState, 'webgl' | 'quality' | 'maxQuality' | 'isMobile' | 'reducedMotion' | 'dprCap'>>) => void;
  setQuality: (q: Quality) => void;
  openProduct: (slug: string) => void;
  closeProduct: () => void;
  setHovered: (slug: string | null) => void;
  setFocus: (slug: string) => void;
  setCartOpen: (v: boolean) => void;
  setCursorLabel: (v: string | null) => void;
  flyToCart: (slug: string, x: number, y: number) => void;
  pulseCart: () => void;
}

export const useExperience = create<ExperienceState>()((set) => ({
  loaded: false,
  loadedAt: 0,
  sceneReady: false,
  heroActive: true,
  dprCap: 2,
  paused: false,
  webgl: null,
  quality: 'ultra',
  maxQuality: 'ultra',
  isMobile: false,
  reducedMotion: false,
  activeSlug: null,
  hoveredSlug: null,
  focusSlug: 'dafwa',
  cartOpen: false,
  cursorLabel: null,
  fly: null,
  cartPulse: 0,
  setLoaded: (loaded) => set({ loaded, loadedAt: loaded ? performance.now() : 0 }),
  setHeroActive: (heroActive) => set((s) => (s.heroActive === heroActive ? s : { heroActive })),
  setDprCap: (dprCap) => set({ dprCap }),
  setSceneReady: (sceneReady) => set({ sceneReady }),
  setPaused: (paused) => set((s) => (s.paused === paused ? s : { paused })),
  setEnv: (v) => set(v),
  setQuality: (quality) => set({ quality }),
  openProduct: (activeSlug) => set({ activeSlug, cartOpen: false }),
  closeProduct: () => set({ activeSlug: null }),
  setHovered: (hoveredSlug) => set({ hoveredSlug }),
  setFocus: (focusSlug) => set((s) => (s.focusSlug === focusSlug ? s : { focusSlug })),
  setCartOpen: (cartOpen) => set({ cartOpen }),
  setCursorLabel: (cursorLabel) => set((s) => (s.cursorLabel === cursorLabel ? s : { cursorLabel })),
  flyToCart: (slug, x, y) => set({ fly: { slug, x, y, id: Date.now() } }),
  pulseCart: () => set((s) => ({ cartPulse: s.cartPulse + 1 })),
}));

export const formatPrix = (n: number) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
