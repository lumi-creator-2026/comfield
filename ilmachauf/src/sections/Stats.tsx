import { useEffect, useRef } from 'react'
import { useI18n } from '../i18n'
import { gsap, ScrollTrigger } from '../lib/smooth'
import { SITE, yearsOfExperience } from '../config/site'
import { prefersReducedMotion } from '../lib/device'

type Stat = { value: number; dec?: number; suffix?: string; prefix?: string; label: string; display?: string }

export function Stats() {
  const { t, lang } = useI18n()
  const ref = useRef<HTMLElement>(null)
  const stats: Stat[] = [
    { value: SITE.rating.value, dec: 1, suffix: ' ★', label: t.stats.rating },
    { value: SITE.rating.count, label: t.stats.reviews },
    { value: 24, suffix: ' h/24', label: t.stats.available, display: lang === 'nl' ? '24/7' : undefined },
    { value: yearsOfExperience(), label: t.stats.years },
    ...(SITE.stats.boilersInstalled ? [{ value: SITE.stats.boilersInstalled, suffix: '+', label: t.stats.boilers }] : [{ value: SITE.stats.technicians, label: t.stats.techs }]),
  ]
  const fmt = (v: number, d = 0) => v.toLocaleString(lang === 'nl' ? 'nl-BE' : 'fr-BE', { minimumFractionDigits: d, maximumFractionDigits: d })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const nodes = Array.from(el.querySelectorAll<HTMLElement>('[data-count]'))
    if (prefersReducedMotion()) return
    nodes.forEach((n) => {
      if (n.dataset.display) return
      n.textContent = fmt(0, Number(n.dataset.dec ?? 0))
    })
    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top 75%',
      once: true,
      onEnter: () =>
        nodes.forEach((n, i) => {
          if (n.dataset.display) return
          const o = { v: 0 }
          const end = Number(n.dataset.count)
          const d = Number(n.dataset.dec ?? 0)
          gsap.to(o, { v: end, duration: 2.2, delay: i * 0.12, ease: 'expo.out', onUpdate: () => {
            n.textContent = fmt(o.v, d)
          } })
        }),
    })
    return () => st.kill()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang])

  return (
    <section ref={ref} className="stats" aria-label={t.stats.eyebrow}>
      <p className="eyebrow">{t.stats.eyebrow}</p>
      <ul className="stats__list">
        {stats.map((s) => (
          <li className="stat" key={s.label}>
            <span className="stat__value">
              <span data-count={s.value} data-dec={s.dec ?? 0} data-display={s.display}>
                {s.display ?? fmt(s.value, s.dec)}
              </span>
              {!s.display && s.suffix && <span className="stat__suffix">{s.suffix}</span>}
            </span>
            <span className="stat__label">{s.label}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
