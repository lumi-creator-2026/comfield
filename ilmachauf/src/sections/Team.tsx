import { useEffect, useRef } from 'react'
import { useI18n } from '../i18n'
import { Photo } from '../components/Photo'
import { RevealText, Rise } from '../components/Reveal'
import { gsap } from '../lib/smooth'
import { prefersReducedMotion } from '../lib/device'

export function Team() {
  const { t } = useI18n()
  const mask = useRef<HTMLDivElement>(null)
  const img = useRef<HTMLDivElement>(null)
  const stock = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (prefersReducedMotion() || !mask.current) return
    const ctx = gsap.context(() => {
      gsap.fromTo(
        mask.current,
        { clipPath: 'inset(22% 18% 22% 18% round 28px)' },
        { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: { trigger: mask.current, start: 'top 85%', end: 'top 15%', scrub: true } },
      )
      gsap.fromTo(img.current, { scale: 1.25, yPercent: -6 }, { scale: 1.02, yPercent: 6, ease: 'none', scrollTrigger: { trigger: mask.current, start: 'top bottom', end: 'bottom top', scrub: true } })
      gsap.fromTo(
        stock.current,
        { yPercent: -8 },
        { yPercent: 8, ease: 'none', scrollTrigger: { trigger: stock.current, start: 'top bottom', end: 'bottom top', scrub: true } },
      )
    })
    return () => ctx.revert()
  }, [])

  return (
    <section className="team" id="equipe" aria-labelledby="team-title" tabIndex={-1}>
      <div className="section__head team__head">
        <p className="eyebrow">{t.team.eyebrow}</p>
        <RevealText as="h2" className="display display--lg" id="team-title">
          {t.team.title}
        </RevealText>
      </div>
      <div className="team__mask" ref={mask}>
        <div className="team__img" ref={img}>
          <Photo slot="equipe" alt={t.team.title} sizes="100vw" />
        </div>
      </div>
      <div className="team__intro">
        <RevealText className="lead lead--lg">{t.team.body}</RevealText>
      </div>
      <div className="stock">
        <div className="stock__media">
          <div ref={stock} className="stock__parallax">
            <Photo slot="entrepot-techniciens" alt={t.team.stockTitle} sizes="(min-width: 960px) 55vw, 100vw" />
          </div>
        </div>
        <div className="stock__text">
          <RevealText as="h3" className="display display--sm">
            {t.team.stockTitle}
          </RevealText>
          <Rise>
            <p className="lead">{t.team.stockBody}</p>
          </Rise>
        </div>
      </div>
    </section>
  )
}
