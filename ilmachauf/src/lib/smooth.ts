import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { prefersReducedMotion } from './device'

gsap.registerPlugin(ScrollTrigger)

export let lenis: Lenis | null = null

export function initSmoothScroll() {
  if (prefersReducedMotion()) return
  lenis = new Lenis({ lerp: 0.09, smoothWheel: true })
  lenis.on('scroll', ScrollTrigger.update)
  if (import.meta.env.DEV) Object.assign(window, { __lenis: lenis })
  gsap.ticker.add((t) => lenis?.raf(t * 1000))
  gsap.ticker.lagSmoothing(0)
}

export function scrollToId(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  if (lenis) lenis.scrollTo(el, { offset: 0, duration: 1.4 })
  else el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  el.focus?.({ preventScroll: true })
}

export { gsap, ScrollTrigger }
