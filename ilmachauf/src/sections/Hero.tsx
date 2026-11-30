import { useI18n } from '../i18n'
import { CallButton, QuoteButton } from '../components/Buttons'
import { scrollToId } from '../lib/smooth'

const Star = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden>
    <path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
  </svg>
)
const Check = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden>
    <path fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" d="M5 12.5l4.2 4.2L19 7" />
  </svg>
)

export function Hero({ poster }: { poster?: string }) {
  const { t } = useI18n()
  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      {poster && <img className="hero__poster" src={poster} alt="" aria-hidden width={1600} height={1000} {...{ fetchpriority: 'high' }} />}
      <div className="hero__inner">
        <p className="eyebrow hero__eyebrow" data-hero>
          <span className="dot dot--live" aria-hidden /> {t.hero.eyebrow}
        </p>
        <h1 id="hero-title" className="display hero__title">
          {t.hero.title.map((l, i) => (
            <span className="line" key={i}>
              <span className="line-in" data-hero-line>
                {i === 2 ? <em>{l}</em> : l}
              </span>
            </span>
          ))}
        </h1>
        <p className="hero__sub" data-hero>
          {t.hero.sub}
        </p>
        <div className="hero__ctas" data-hero>
          <CallButton label={t.call} />
          <QuoteButton label={t.quote} />
        </div>
        <ul className="badges" data-hero aria-label="Garanties">
          {t.hero.badges.map((b, i) => (
            <li key={b} className="badge">
              <span className="badge__icon">{i === 0 ? <Star /> : <Check />}</span>
              {b}
            </li>
          ))}
        </ul>
      </div>
      <button className="hero__scroll" data-hero onClick={() => scrollToId('anatomie')} aria-label={t.hero.scroll}>
        <span>{t.hero.scroll}</span>
        <span className="hero__scroll-line" aria-hidden />
      </button>
    </section>
  )
}
