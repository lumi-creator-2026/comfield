/**
 * BRUME — design tokens (single source of truth).
 * CSS mirrors these in src/styles/tokens.css.
 */
export const palette = {
  night: '#0D1B1E', // Nuit marine
  sea: '#2E4A50', // Mer du Nord
  mist: '#C9D2D1', // Brume
  sand: '#E9E1D3', // Sable
  ember: '#C8643B', // Braise — only for heat & CTA
  /** Hot counterparts used when the Rituel slider warms the page. */
  nightHot: '#24110B',
  seaHot: '#5A2A18',
} as const

/** One easing curve for the whole site. */
export const ease = {
  css: 'cubic-bezier(0.65, 0, 0.35, 1)',
  bezier: [0.65, 0, 0.35, 1] as const,
  gsap: 'brume',
}

/** Three coherent durations (seconds). */
export const dur = { s: 0.6, m: 1.2, l: 1.8 } as const

/** Real-world data. Nothing invented. */
export const place = {
  coords: { lat: 51.2333, lon: 2.9667, label: '51°14′N — 2°58′E' },
  guests: 2,
  bedrooms: 1,
  bathrooms: 1,
  rating: 4.74,
  reviews: 237,
  beachM: 700,
  tramM: 500,
  ostendKm: 7,
  brugesKm: 16,
  hostYears: 7,
  airbnbId: '1083388817350372106',
} as const

export const airbnbUrl = (lang: 'fr' | 'nl' | 'en') => {
  const host = lang === 'fr' ? 'www.airbnb.fr' : lang === 'nl' ? 'www.airbnb.nl' : 'www.airbnb.com'
  return `https://${host}/rooms/${place.airbnbId}`
}
