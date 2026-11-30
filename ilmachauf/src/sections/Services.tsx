import { useRef, type PointerEvent } from 'react'
import { useI18n } from '../i18n'
import { RevealText, Rise } from '../components/Reveal'
import { isTouch, prefersReducedMotion } from '../lib/device'

const ICONS = [
  // remplacement : flèches circulaires autour d'un boîtier
  <path key="0" d="M9 8h14v18H9z M12 22h8 M4 14a12 12 0 0 1 20-7 M28 18a12 12 0 0 1-20 7 M24 3v4h-4 M8 29v-4h4" />,
  // gaz : flamme géométrique sobre
  <path key="1" d="M16 4c4 5 8 8 8 14a8 8 0 0 1-16 0c0-3 1.5-5 3-6.5 0 3 1.5 4.5 3 4.5-1-4 0-8 2-12z" />,
  // pompe à chaleur : unité + hélice
  <path key="2" d="M3 8h26v16H3z M11 16m-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0 M11 11v10 M6 16h10 M21 12h5 M21 16h5 M21 20h5" />,
  // entretien : clé
  <path key="3" d="M21 4a7 7 0 0 0-6.6 9.3L4 23.7 8.3 28l10.4-10.4A7 7 0 0 0 28 11l-4 4-4-1-1-4 4-4a7 7 0 0 0-2-2z" />,
  // dépannage 24/7 : horloge
  <path key="4" d="M16 3a13 13 0 1 0 0 26a13 13 0 1 0 0-26z M16 9v7l5 3" />,
  // chauffe-eau : ballon + thermomètre
  <path key="5" d="M9 4h10a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z M14 10v9 M14 22a2 2 0 1 0 0 .1 M26 8v12" />,
]

function Card({ i, title, body, featured, featuredLabel }: { i: number; title: string; body: string; featured: boolean; featuredLabel: string }) {
  const ref = useRef<HTMLElement>(null)
  const still = isTouch() || prefersReducedMotion()
  const move = (e: PointerEvent) => {
    const el = ref.current
    if (!el || still) return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    el.style.setProperty('--mx', `${x * 100}%`)
    el.style.setProperty('--my', `${y * 100}%`)
    el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 7}deg) rotateY(${(x - 0.5) * 9}deg) translateZ(0)`
  }
  const leave = () => {
    if (ref.current) ref.current.style.transform = ''
  }
  return (
    <article ref={ref} className={`card ${featured ? 'card--featured' : ''}`} onPointerMove={move} onPointerLeave={leave} tabIndex={0}>
      <span className="card__halo" aria-hidden />
      <div className="card__top">
        <span className="card__index">{String(i + 1).padStart(2, '0')}</span>
        {featured && <span className="pill pill--water">{featuredLabel}</span>}
      </div>
      <svg className="card__icon" viewBox="0 0 32 32" aria-hidden>
        <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          {ICONS[i]}
        </g>
      </svg>
      <h3 className="card__title">{title}</h3>
      <p className="card__body">{body}</p>
    </article>
  )
}

export function Services() {
  const { t } = useI18n()
  return (
    <section className="section services" id="services" aria-labelledby="services-title" tabIndex={-1}>
      <div className="section__head">
        <p className="eyebrow">{t.services.eyebrow}</p>
        <RevealText as="h2" className="display display--md" id="services-title">
          {t.services.title}
        </RevealText>
      </div>
      <div className="services__grid">
        {t.services.items.map(([title, body], i) => (
          <Rise key={title} delay={(i % 3) * 0.08} className={`services__cell ${i === 0 ? 'services__cell--featured' : ''}`}>
            <Card i={i} title={title} body={body} featured={i === 0} featuredLabel={t.services.featured} />
          </Rise>
        ))}
      </div>
    </section>
  )
}
