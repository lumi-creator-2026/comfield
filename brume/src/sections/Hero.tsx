import { useLayoutEffect, useRef } from 'react'
import { gsap, ScrollTrigger, scrollTo } from '../lib/motion'
import { world } from '../lib/store'
import { useLang } from '../lib/i18n'
import { prefersReducedMotion } from '../lib/device'
import { dur, place } from '../lib/tokens'
import './hero.css'

const LETTERS = ['B', 'R', 'U', 'M', 'E']

export function Hero() {
  const { t, lang } = useLang()
  const root = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const el = root.current!
    const chars = el.querySelectorAll<HTMLElement>('.hero__char')
    const fades = el.querySelectorAll<HTMLElement>('[data-fade]')
    const ctx = gsap.context(() => {
      if (!prefersReducedMotion) {
        gsap.set(chars, { yPercent: 105 })
        gsap.set(fades, { autoAlpha: 0, y: 14 })
      }
      const enter = () => {
        if (prefersReducedMotion) return
        gsap.to(chars, { yPercent: 0, duration: dur.l, stagger: { each: 0.07, from: 'center' } })
        gsap.to(fades, { autoAlpha: 1, y: 0, duration: dur.m, stagger: 0.08, delay: 0.5 })
      }
      if (document.body.classList.contains('is-loading')) window.addEventListener('brume:enter', enter, { once: true })
      else enter()

      // the title dissolves like condensation on glass
      ScrollTrigger.create({
        trigger: el,
        start: 'top top',
        end: 'bottom top',
        scrub: true,
        onUpdate: (s) => {
          world.hero = s.progress
        },
      })
      if (!prefersReducedMotion) {
        const tl = gsap.timeline({
          scrollTrigger: { trigger: el, start: 'top top', end: '75% top', scrub: 0.6 },
          defaults: { ease: 'none' },
        })
        chars.forEach((c, i) => {
          const off = i - (chars.length - 1) / 2
          tl.to(
            c.querySelector('span'),
            { yPercent: -18 - Math.abs(off) * 6, xPercent: off * 8, opacity: 0, filter: 'blur(22px)', scale: 1.08, duration: 1 },
            Math.abs(off) * 0.08,
          )
        })
        tl.to(fades, { autoAlpha: 0, y: -20, duration: 0.5, stagger: 0.04 }, 0)
      }
    }, el)
    return () => ctx.revert()
  }, [lang])

  return (
    <section className="hero" id="top" ref={root} data-index="01" data-label="Brume">
      <p className="hero__kicker eyebrow" data-fade>
        {t.hero.kicker}
      </p>
      <h1 className="hero__title serif" aria-label={`BRUME — ${t.hero.kicker}, ${t.hero.sub}`}>
        {LETTERS.map((l, i) => (
          <span className={`hero__char ${i === 2 ? 'italic' : ''}`} key={i} aria-hidden="true">
            <span>{l}</span>
          </span>
        ))}
      </h1>
      <div className="hero__meta">
        <p data-fade>{t.hero.sub}</p>
        <p data-fade className="hero__rating">
          <span className="serif">{place.rating.toLocaleString(lang === 'en' ? 'en-GB' : lang)}</span> / 5 · {place.reviews}{' '}
          {t.reviews.count}
        </p>
      </div>
      <button className="hero__scroll" data-fade onClick={() => scrollTo('#manifeste')}>
        <span>{t.hero.scroll}</span>
        <i aria-hidden="true" />
      </button>
    </section>
  )
}
