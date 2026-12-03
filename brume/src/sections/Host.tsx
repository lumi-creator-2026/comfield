import { useLayoutEffect, useRef } from 'react'
import { gsap } from '../lib/motion'
import { useLang } from '../lib/i18n'
import { prefersReducedMotion } from '../lib/device'
import { hostPortrait } from '../lib/photos'
import { SplitTitle } from '../components/SplitTitle'
import { MistSeam } from '../components/MistSeam'
import './host.css'

export function Host() {
  const { t } = useLang()
  const root = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (prefersReducedMotion) return
    const el = root.current!
    const ctx = gsap.context(() => {
      gsap.fromTo(el.querySelector('.ho__portrait'), { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.8, scrollTrigger: { trigger: el, start: 'top 60%' } })
      gsap.fromTo(el.querySelector('.ho__portrait img'), { scale: 1.25 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } })
      gsap.from(el.querySelectorAll('.ho__facts li'), { y: 40, opacity: 0, stagger: 0.1, scrollTrigger: { trigger: el.querySelector('.ho__facts'), start: 'top 85%' } })
    }, el)
    return () => ctx.revert()
  }, [])
  return (
    <section className="ho" id="hote" ref={root} data-index="08" data-label={t.host.label}>
      <MistSeam color="var(--sand)" />
      <div className="ho__portrait" data-cursor="view">
        <img src={hostPortrait.src} width={hostPortrait.w} height={hostPortrait.h} alt={t.host.portraitAlt} loading="lazy" decoding="async" />
      </div>
      <div className="ho__body">
        <p className="eyebrow">08 — {t.host.label}</p>
        <SplitTitle className="ho__name">
          <span className="italic">{t.host.title}</span>
        </SplitTitle>
        <p className="ho__intro">{t.host.intro}</p>
        <ul className="ho__facts">
          {t.host.facts.map((f, i) => (
            <li key={i}>
              <span className="ho__k serif">{f.k}</span>
              <span className="ho__v">{f.v}</span>
            </li>
          ))}
        </ul>
        <p className="ho__langs">{t.host.langs}</p>
      </div>
    </section>
  )
}
