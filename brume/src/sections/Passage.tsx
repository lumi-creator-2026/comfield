import { useLayoutEffect, useRef } from 'react'
import { gsap, ScrollTrigger } from '../lib/motion'
import { world } from '../lib/store'
import { useLang } from '../lib/i18n'
import { prefersReducedMotion } from '../lib/device'
import { place } from '../lib/tokens'
import './passage.css'

/**
 * Pinned. The scroll walks the camera from the beach to the bath.
 * The distance counts down 700 m → 0 m while the light warms.
 */
export function Passage() {
  const { t } = useLang()
  const root = useRef<HTMLElement>(null)
  const counter = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const el = root.current!
    const chapters = el.querySelectorAll<HTMLElement>('.ps__chapter')
    const ticks = el.querySelectorAll<HTMLElement>('.ps__tick')
    const bar = el.querySelector<HTMLElement>('.ps__bar i')!
    const ctx = gsap.context(() => {
      let current = -1
      const show = (i: number) => {
        if (i === current) return
        chapters.forEach((c, k) => {
          const on = k === i
          gsap.to(c.querySelectorAll('.ps__reveal'), {
            yPercent: on ? 0 : k < i ? -110 : 110,
            opacity: on ? 1 : 0,
            duration: prefersReducedMotion ? 0 : on ? 1.2 : 0.6,
            stagger: on ? 0.06 : 0,
            overwrite: true,
          })
          c.setAttribute('aria-hidden', String(!on))
        })
        ticks.forEach((tk, k) => tk.classList.toggle('is-on', k <= i))
        current = i
      }
      gsap.set(el.querySelectorAll('.ps__reveal'), { yPercent: 110, opacity: 0 })

      ScrollTrigger.create({
        trigger: el,
        start: 'top top',
        end: 'bottom bottom',
        toggleClass: { targets: document.documentElement, className: 'hud-quiet' },
        onUpdate: (s) => {
          const p = s.progress
          world.passage = p
          world.veil = 0.08
          const m = Math.round(place.beachM * (1 - Math.min(1, p / 0.96)))
          if (counter.current) counter.current.textContent = String(m)
          bar.style.transform = `scaleX(${p})`
          show(Math.min(3, Math.floor(p * 4 * 0.999)))
        },
        onLeaveBack: () => {
          world.passage = 0
        },
      })
      show(0)
    }, el)
    return () => ctx.revert()
  }, [t])

  return (
    <section className="ps" id="passage" ref={root} data-index="03" data-label={t.passage.label}>
      <div className="ps__sticky">
        <div className="ps__chapters">
          {t.passage.chapters.map((c, i) => (
            <article className="ps__chapter" key={i} aria-hidden={i !== 0}>
              <span className="ps__mask">
                <span className="ps__reveal ps__num">0{i + 1} / 04</span>
              </span>
              <h2 className="ps__mask serif">
                <span className="ps__reveal ps__title italic">{c.t}</span>
              </h2>
              <span className="ps__mask">
                <span className="ps__reveal ps__line">{c.l}</span>
              </span>
            </article>
          ))}
        </div>

        <div className="ps__distance" aria-live="off">
          <span className="ps__count serif">
            <span ref={counter}>{place.beachM}</span>
            <small> m</small>
          </span>
          <span className="ps__to eyebrow">{t.passage.toSteam}</span>
        </div>

        <div className="ps__track" aria-hidden="true">
          <div className="ps__bar"><i /></div>
          {t.passage.chapters.map((c, i) => (
            <span className="ps__tick" key={i} style={{ left: `${(i / 3) * 100}%` }}>
              <b />
              <em>{c.t}</em>
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
