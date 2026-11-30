import { useEffect, useRef } from 'react'
import { useI18n } from '../i18n'
import { SITE } from '../config/site'
import { RevealText } from '../components/Reveal'

/**
 * Avis : uniquement la note réelle et, si configuré, le widget officiel choisi par ILMACHAUF.
 * Aucun avis n'est rédigé ou recopié ici.
 */
export function Reviews() {
  const { t, lang } = useI18n()
  const holder = useRef<HTMLDivElement>(null)
  const w = SITE.reviewsWidget

  useEffect(() => {
    if (!w || !holder.current) return
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const s = document.createElement('script')
      s.src = w.scriptSrc
      s.async = true
      document.body.appendChild(s)
    }, { rootMargin: '400px' })
    io.observe(holder.current)
    return () => io.disconnect()
  }, [w])

  const stars = Math.round(SITE.rating.value * 2) / 2
  return (
    <section className="section reviews" aria-labelledby="reviews-title">
      <div className="reviews__grid">
        <div>
          <p className="eyebrow">{t.reviews.eyebrow}</p>
          <RevealText as="h2" className="display display--md" id="reviews-title">
            {t.reviews.title}
          </RevealText>
          <p className="lead">{t.reviews.body}</p>
        </div>
        <div className="rating-card">
          <div className="rating-card__g" aria-hidden>
            G
          </div>
          <div className="rating-card__score">
            {SITE.rating.value.toLocaleString(lang === 'nl' ? 'nl-BE' : 'fr-BE', { minimumFractionDigits: 1 })}
            <span>/5</span>
          </div>
          <div className="rating-card__stars" role="img" aria-label={`${SITE.rating.value} / 5`}>
            {Array.from({ length: 5 }, (_, i) => (
              <span key={i} className={i + 1 <= stars ? 'on' : i + 0.5 === stars ? 'half' : ''}>
                ★
              </span>
            ))}
          </div>
          <p className="rating-card__basis">{t.reviews.basedOn}</p>
          <a className="btn btn--ghost btn--sm" href={SITE.googleReviewsUrl} target="_blank" rel="noopener noreferrer">
            <span className="btn__label">{t.reviews.cta} ↗</span>
          </a>
        </div>
      </div>
      {w && <div ref={holder} className={`reviews__widget ${w.containerClass}`} />}
    </section>
  )
}
