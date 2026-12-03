import { useLang } from '../lib/i18n'
import { airbnbUrl } from '../lib/tokens'
import { Magnetic } from '../components/Magnetic'
import { SplitTitle } from '../components/SplitTitle'
import { MistSeam } from '../components/MistSeam'
import './book.css'

export function Book() {
  const { t, lang } = useLang()
  return (
    <section className="bk" id="reserver" data-index="09" data-label={t.book.label}>
      <MistSeam />
      <p className="eyebrow">09 — {t.book.label}</p>
      <SplitTitle className="bk__title">
        {t.book.title[0]} <span className="italic">{t.book.title[1]}</span>
      </SplitTitle>
      <Magnetic strength={0.45} className="bk__mag">
        <a className="bk__cta" href={airbnbUrl(lang)} target="_blank" rel="noopener" data-cursor="book" aria-describedby="bk-note">
          <span className="bk__cta-label">{t.book.cta}</span>
          <svg className="bk__arrow" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 18L18 6M9 6h9v9" fill="none" stroke="currentColor" strokeWidth="1.2" />
          </svg>
        </a>
      </Magnetic>
      <p className="bk__note" id="bk-note">
        {t.book.note}
      </p>
    </section>
  )
}
