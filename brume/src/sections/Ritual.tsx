import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gsap, ScrollTrigger } from '../lib/motion'
import { setHeat, world } from '../lib/store'
import { useLang } from '../lib/i18n'
import { prefersReducedMotion } from '../lib/device'
import { useSplit } from '../lib/useSplit'
import './ritual.css'

/**
 * The signature interaction: a Froid ↔ Chaud slider.
 * Sliding it warms the whole page, turns brume into steam,
 * and crossfades the waves into the crackle of heat.
 */
export function Ritual() {
  const { t } = useLang()
  const root = useRef<HTMLElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const [heat, setH] = useState(world.heat)
  const split = useSplit(title, 'chars')

  useLayoutEffect(() => {
    const el = root.current!
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: el,
        start: 'top 60%',
        end: 'bottom 40%',
        toggleClass: { targets: document.documentElement, className: 'hud-quiet' },
        onEnter: () => (world.veil = 0.3),
        onEnterBack: () => (world.veil = 0.3),
      })
      // hand the 3D scene over to the editorial pages through a mist dissolve
      ScrollTrigger.create({
        trigger: el,
        start: 'bottom 85%',
        end: 'bottom top',
        scrub: true,
        onUpdate: (s) => {
          world.dissolve = s.progress
          const active = s.progress < 0.999
          if (active !== world.canvasActive) {
            world.canvasActive = active
            setHeat(world.heat) // notify listeners
          }
        },
      })
      if (prefersReducedMotion) return
      gsap.from(el.querySelectorAll('[data-rise]'), {
        y: 40,
        opacity: 0,
        stagger: 0.08,
        scrollTrigger: { trigger: el, start: 'top 45%' },
      })
    }, el)
    return () => ctx.revert()
  }, [t])

  useEffect(() => {
    if (!split?.chars || prefersReducedMotion) return
    const tw = gsap.from(split.chars, {
      yPercent: 110,
      stagger: 0.04,
      duration: 1.2,
      scrollTrigger: { trigger: title.current, start: 'top 80%' },
    })
    return () => {
      tw.scrollTrigger?.kill()
      tw.kill()
    }
  }, [split])

  const onInput = (v: number) => {
    setH(v)
    setHeat(v)
  }

  // Pointer drag on the whole rail: works with a finger on iOS, keeps the input for keyboard/VoiceOver
  const rail = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = rail.current
    if (!el) return
    let startX = 0, startY = 0, active = false, decided = false
    const valueAt = (x: number) => {
      const r = el.getBoundingClientRect()
      const thumb = 64
      return Math.min(1, Math.max(0, (x - r.left - thumb / 2) / (r.width - thumb)))
    }
    const down = (e: PointerEvent) => {
      startX = e.clientX
      startY = e.clientY
      active = true
      decided = e.pointerType === 'mouse'
      if (decided) {
        el.setPointerCapture(e.pointerId)
        el.classList.add('is-dragging')
        onInput(valueAt(e.clientX))
      }
    }
    const move = (e: PointerEvent) => {
      if (!active) return
      if (!decided) {
        const dx = Math.abs(e.clientX - startX), dy = Math.abs(e.clientY - startY)
        if (dx < 6 && dy < 6) return
        if (dy > dx) return void (active = false) // vertical: let the page scroll
        decided = true
        el.setPointerCapture(e.pointerId)
        el.classList.add('is-dragging')
      }
      onInput(valueAt(e.clientX))
    }
    const up = (e: PointerEvent) => {
      if (active && !decided && e.pointerType !== 'mouse') onInput(valueAt(e.clientX)) // a tap jumps there
      active = false
      el.classList.remove('is-dragging')
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <section className="rt" id="rituel" ref={root} data-index="04" data-label={t.ritual.label}>
      <div className="rt__inner">
        <p className="eyebrow" data-rise>
          04 — {t.ritual.label}
        </p>
        <div className="rt__head">
          <h2 className="rt__title serif" ref={title}>
            {t.ritual.title[0]} <span className="italic">{t.ritual.title[1]}</span>
          </h2>
          <p className="rt__intro" data-rise>
            {t.ritual.intro}
          </p>
        </div>
        <ul className="rt__items">
          {t.ritual.items.map((it, i) => (
            <li key={i} data-rise>
              <span className="rt__k serif">{it.k}</span>
              <span className="rt__v">{it.v}</span>
            </li>
          ))}
        </ul>

        <div className="rt__slider" data-rise data-cursor="drag" style={{ ['--h' as string]: heat }}>
          <div className="rt__ends">
            <span>{t.ritual.cold}</span>
            <span className="rt__state serif italic" aria-hidden="true">
              {t.ritual.states[heat < 0.5 ? 0 : 1]}
            </span>
            <span>{t.ritual.hot}</span>
          </div>
          <div className="rt__rail" ref={rail}>
            <div className="rt__fill" />
            <div className="rt__thumb">
              <i />
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(heat * 100)}
              aria-label={t.ritual.sliderLabel}
              aria-valuetext={`${Math.round(heat * 100)} %`}
              onChange={(e) => onInput(+e.target.value / 100)}
            />
          </div>
          <p className="rt__hint">{t.ritual.hint} →</p>
        </div>
      </div>
    </section>
  )
}
