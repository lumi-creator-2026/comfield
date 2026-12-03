export const prefersReducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const isTouch =
  typeof window !== 'undefined' && window.matchMedia('(hover: none), (pointer: coarse)').matches

export const isMobile =
  typeof window !== 'undefined' && (window.innerWidth < 820 || isTouch)

/** 'high' on laptops/desktops, 'low' on phones & small tablets */
export const quality: 'high' | 'low' = isMobile ? 'low' : 'high'
