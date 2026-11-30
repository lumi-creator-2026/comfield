import { useEffect, useRef } from 'react'
import { useI18n } from '../i18n'
import { ScrollTrigger } from '../lib/smooth'
import { stage } from '../lib/stage'
import { RevealText } from '../components/Reveal'

/** Section longue : sa progression pilote la vue éclatée 3D (stage.explode). */
export function Anatomy({ staticImage }: { staticImage?: string }) {
  const { t } = useI18n()
  const ref = useRef<HTMLElement>(null)
  const bar = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!ref.current) return
    const st = ScrollTrigger.create({
      trigger: ref.current,
      start: 'top bottom',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (s) => {
        // 0 → 0.18 : la page entre ; 0.18 → 1 : éclatement
        stage.explode = Math.min(1, Math.max(0, (s.progress - 0.12) / 0.8))
        if (bar.current) bar.current.style.transform = `scaleX(${stage.explode})`
      },
    })
    return () => st.kill()
  }, [])
  const parts = Object.values(t.anatomy.parts)
  return (
    <section ref={ref} className={`anatomy ${staticImage ? 'anatomy--static' : ''}`} id="anatomie" aria-labelledby="anatomy-title" tabIndex={-1}>
      <div className="anatomy__sticky">
        <div className="anatomy__head">
          <p className="eyebrow">{t.anatomy.eyebrow}</p>
          <RevealText as="h2" className="display display--md" id="anatomy-title">
            {t.anatomy.title}
          </RevealText>
          <RevealText className="lead" delay={0.15}>
            {t.anatomy.body}
          </RevealText>
        </div>
        {staticImage && <img className="anatomy__img" src={staticImage} alt="" loading="lazy" width={1600} height={1000} />}
        <ol className={`anatomy__list ${staticImage ? '' : 'sr-only'}`}>
          {parts.map(([name, desc]) => (
            <li key={name}>
              <strong>{name}</strong> — {desc}
            </li>
          ))}
        </ol>
        <div className="anatomy__progress" aria-hidden>
          <span ref={bar} />
        </div>
      </div>
    </section>
  )
}
