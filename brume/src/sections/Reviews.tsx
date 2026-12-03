import { useLayoutEffect, useRef } from 'react'
import { gsap } from '../lib/motion'
import { useLang } from '../lib/i18n'
import { prefersReducedMotion } from '../lib/device'
import { place } from '../lib/tokens'
import { SplitTitle } from '../components/SplitTitle'
import { MistSeam } from '../components/MistSeam'
import './reviews.css'

/**
 * Real reviews only. Paste verbatim excerpts here (with first name and month) —
 * until then the marquee shows clearly marked placeholders.
 */
const REVIEWS: { quote: string; author: string; date: string }[] = []

export function Reviews() {
  const { t, lang } = useLang()
  const root = useRef<HTMLElement>(null)
  const score = useRef<HTMLSpanElement>(null)
  const locale = lang === 'en' ? 'en-GB' : lang
  const fmt = (n: number) => n.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  useLayoutEffect(() => {
    const el = root.current!
    const ctx = gsap.context(() => {
      const o = { v: prefersReducedMotion ? place.rating : 0 }
      if (score.current) score.current.textContent = fmt(o.v)
      if (prefersReducedMotion) return
      gsap.to(o, {
        v: place.rating,
        duration: 2.4,
        scrollTrigger: { trigger: el.querySelector('.rv__score'), start: 'top 80%' },
        onUpdate: () => {
          if (score.current) score.current.textContent = fmt(o.v)
        },
      })
      gsap.from(el.querySelectorAll('.rv__theme'), { yPercent: 100, stagger: 0.1, duration: 1.2, scrollTrigger: { trigger: el.querySelector('.rv__themes'), start: 'top 85%' } })
    }, el)
    return () => ctx.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang])

  const cards = REVIEWS.length
    ? REVIEWS.map((r) => ({ q: `« ${r.quote} »`, a: `${r.author} · ${r.date}`, ph: false }))
    : Array.from({ length: 6 }, (_, i) => ({ q: t.reviews.placeholder, a: `${t.reviews.placeholderNote} #${i + 1}`, ph: true }))

  return (
    <section className="rv" id="avis" ref={root} data-index="07" data-label={t.reviews.label}>
      <MistSeam />
      <div className="rv__top">
        <div>
          <p className="eyebrow">07 — {t.reviews.label}</p>
          <SplitTitle className="rv__title">
            {t.reviews.title[0]} <span className="italic">{t.reviews.title[1]}</span>
          </SplitTitle>
        </div>
        <p className="rv__score" aria-label={`${fmt(place.rating)} ${t.reviews.outOf}, ${place.reviews} ${t.reviews.count}`}>
          <span className="rv__num serif" ref={score} aria-hidden="true">
            {fmt(place.rating)}
          </span>
          <span className="rv__meta" aria-hidden="true">
            <span>{t.reviews.outOf}</span>
            <span className="rv__count serif">
              {place.reviews} <em>{t.reviews.count}</em>
            </span>
          </span>
        </p>
      </div>

      <div className="rv__themes">
        <p className="eyebrow">{t.reviews.themes}</p>
        <ul>
          {t.reviews.themeList.map((th, i) => (
            <li key={i} className="rv__theme-mask">
              <span className="rv__theme serif">
                {th}
                {i < t.reviews.themeList.length - 1 && <i aria-hidden="true">·</i>}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="rv__marquee" role="list" aria-label={t.reviews.label}>
        <div className="rv__track">
          {[0, 1].map((dup) =>
            cards.map((c, i) => (
              <blockquote className={`rv__card ${c.ph ? 'is-ph' : ''}`} key={`${dup}-${i}`} role="listitem" aria-hidden={dup === 1}>
                <p className="serif">{c.q}</p>
                <footer>{c.a}</footer>
              </blockquote>
            )),
          )}
        </div>
      </div>
    </section>
  )
}
