import { useEffect } from 'react'
import { gsap } from '../lib/motion'
import { world } from '../lib/store'
import { prefersReducedMotion } from '../lib/device'
import { useLang } from '../lib/i18n'
import { dur } from '../lib/tokens'

const TARGET = '51°14′N — 2°58′E'
const MIN = 1.2
const MAX = 1.8

/** Drives the inline #loader from index.html: horizon traces, coordinates roll, curtain opens. */
export function Loader({ onDone }: { onDone: () => void }) {
  const { t } = useLang()
  useEffect(() => {
    const root = document.getElementById('loader')
    if (!root) return onDone()
    const rule = root.querySelector<HTMLElement>('.rule')!
    const coords = root.querySelector<HTMLElement>('.coords')!
    const pct = root.querySelector<HTMLElement>('.pct')!
    const place = root.querySelector<HTMLElement>('.place')!
    place.textContent = t.loader.place

    if (prefersReducedMotion) {
      gsap.to(root, { autoAlpha: 0, duration: dur.s, delay: 0.3, onComplete: finish })
      return
    }

    const start = performance.now()
    let shown = 0
    let raf = 0
    let closed = false
    const tick = () => {
      const el = (performance.now() - start) / 1000
      const fonts = document.fonts?.status === 'loaded' ? 1 : 0
      const target = Math.min(1, (el / MIN) * 0.6 + fonts * 0.15 + (world.sceneReady ? 0.25 : 0))
      shown += (Math.min(target, el / MIN) - shown) * 0.12
      const p = el >= MAX ? 1 : Math.min(shown, 1)
      rule.style.transform = `scaleX(${p})`
      pct.textContent = String(Math.round(p * 100)).padStart(3, '0')
      // digits roll, then settle from left to right
      const settled = Math.floor(p * TARGET.length * 1.1)
      coords.textContent = TARGET.split('')
        .map((c, i) => (/\d/.test(c) && i >= settled ? String(Math.floor(Math.random() * 10)) : c))
        .join('')
      const done = el >= MAX || (el >= MIN && world.sceneReady && shown > 0.97)
      if (done && !closed) {
        closed = true
        rule.style.transform = 'scaleX(1)'
        coords.textContent = TARGET
        pct.textContent = '100'
        open()
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    function open() {
      const tl = gsap.timeline({ onComplete: finish })
      // total intro stays under 3 s: ≤1.8 s load + 1.2 s curtain
      tl.to([coords, place, pct], { autoAlpha: 0, y: -8, duration: dur.s * 0.6, stagger: 0.04 })
        .to(root!.querySelector('.top'), { yPercent: -100, duration: dur.m }, '-=0.25')
        .to(root!.querySelector('.bottom'), { yPercent: 100, duration: dur.m }, '<')
        .to(rule, { autoAlpha: 0, duration: dur.s }, '<+0.3')
      // let the hero start rising while the curtain opens
      tl.call(() => window.dispatchEvent(new Event('brume:enter')), [], '<-0.2')
    }
    function finish() {
      root?.remove()
      document.body.classList.remove('is-loading')
      if (prefersReducedMotion) window.dispatchEvent(new Event('brume:enter'))
      onDone()
    }
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return null
}
