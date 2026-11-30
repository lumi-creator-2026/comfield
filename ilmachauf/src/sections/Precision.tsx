import { useEffect, useRef } from 'react'
import { useI18n } from '../i18n'
import { Photo } from '../components/Photo'
import { RevealText } from '../components/Reveal'
import { gsap, ScrollTrigger } from '../lib/smooth'
import { prefersReducedMotion } from '../lib/device'

/** Valeurs d'une mise en service type (indicatives, signalées comme telles). */
const READINGS = [
  { key: 'eff', value: 98.4, dec: 1, unit: '%', bar: 0.984 },
  { key: 'co', value: 12, dec: 0, unit: 'ppm', bar: 0.12 },
  { key: 'temp', value: 46.2, dec: 1, unit: '°C', bar: 0.46 },
  { key: 'o2', value: 4.8, dec: 1, unit: '%', bar: 0.32 },
] as const

export function Precision() {
  const { t, lang } = useI18n()
  const ref = useRef<HTMLElement>(null)
  const nums = useRef<(HTMLSpanElement | null)[]>([])
  const bars = useRef<(HTMLSpanElement | null)[]>([])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const fmt = (v: number, d: number) => v.toLocaleString(lang === 'nl' ? 'nl-BE' : 'fr-BE', { minimumFractionDigits: d, maximumFractionDigits: d })
    const reduced = prefersReducedMotion()
    let jitter = 0
    const show = () => {
      READINGS.forEach((r, i) => {
        const o = { v: 0 }
        gsap.to(o, {
          v: r.value,
          duration: reduced ? 0 : 2.2,
          delay: i * 0.18,
          ease: 'expo.out',
          onUpdate: () => {
            const n = nums.current[i]
            if (n) n.textContent = fmt(o.v, r.dec)
          },
        })
        gsap.fromTo(bars.current[i], { scaleX: 0 }, { scaleX: r.bar, duration: reduced ? 0 : 2, delay: i * 0.18, ease: 'expo.out' })
      })
      if (reduced) return
      // Micro-variations « en direct » de l'analyseur
      jitter = window.setInterval(() => {
        READINGS.forEach((r, i) => {
          const n = nums.current[i]
          if (!n) return
          const d = r.key === 'co' ? Math.round((Math.random() - 0.5) * 2) : (Math.random() - 0.5) * 0.2
          n.textContent = fmt(r.value + d, r.dec)
        })
      }, 1400)
    }
    const st = ScrollTrigger.create({ trigger: el, start: 'top 60%', once: true, onEnter: show })
    return () => {
      st.kill()
      clearInterval(jitter)
    }
  }, [lang])

  return (
    <section ref={ref} className="precision" aria-labelledby="precision-title">
      <div className="precision__media">
        <Photo slot="analyse-combustion" alt={t.precision.title} sizes="(min-width: 960px) 62vw, 100vw" />
        <div className="hud" aria-hidden>
          <span className="hud__corner hud__corner--tl" />
          <span className="hud__corner hud__corner--tr" />
          <span className="hud__corner hud__corner--bl" />
          <span className="hud__corner hud__corner--br" />
          <span className="hud__scan" />
          <span className="hud__target">
            <i />
          </span>
          <span className="hud__rec">
            <span className="dot dot--live" /> ANALYSE · LIVE
          </span>
        </div>
      </div>
      <div className="precision__text">
        <p className="eyebrow">{t.precision.eyebrow}</p>
        <RevealText as="h2" className="display display--md" id="precision-title">
          {t.precision.title}
        </RevealText>
        <RevealText className="lead" delay={0.1}>
          {t.precision.body}
        </RevealText>
        <dl className="readings">
          {READINGS.map((r, i) => (
            <div className="reading" key={r.key}>
              <dt>{t.precision.hud[r.key]}</dt>
              <dd>
                <span className="reading__num" ref={(n) => (nums.current[i] = n)}>
                  {r.value.toLocaleString(lang === 'nl' ? 'nl-BE' : 'fr-BE', { minimumFractionDigits: r.dec })}
                </span>
                <span className="reading__unit">{r.unit}</span>
              </dd>
              <span className="reading__bar" aria-hidden>
                <span ref={(b) => (bars.current[i] = b)} />
              </span>
            </div>
          ))}
        </dl>
        <p className="note">{t.precision.hudNote}</p>
      </div>
    </section>
  )
}
