import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { CustomEase } from 'gsap/CustomEase'
import Lenis from 'lenis'
import { dur } from './tokens'
import { prefersReducedMotion } from './device'

gsap.registerPlugin(ScrollTrigger, CustomEase)
CustomEase.create('brume', 'M0,0 C0.65,0 0.35,1 1,1')
gsap.defaults({ ease: 'brume', duration: dur.m })
// iOS Safari resizes the viewport when its toolbars collapse: don't recompute every trigger for that
ScrollTrigger.config({ ignoreMobileResize: true })

export let lenis: Lenis | null = null

export function initSmoothScroll() {
  if (prefersReducedMotion || lenis) return lenis
  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, touchMultiplier: 1.4 })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((t) => lenis?.raf(t * 1000))
  gsap.ticker.lagSmoothing(0)
  return lenis
}

export function scrollTo(target: string | number | HTMLElement) {
  if (lenis) lenis.scrollTo(target as never, { duration: dur.l * 1.2, easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) })
  else if (typeof target === 'number') window.scrollTo({ top: target })
  else (typeof target === 'string' ? document.querySelector(target) : target)?.scrollIntoView()
}

export { gsap, ScrollTrigger }
