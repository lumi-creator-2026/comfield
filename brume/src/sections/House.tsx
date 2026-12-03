import { useEffect, useLayoutEffect, useRef } from 'react'
import { gsap } from '../lib/motion'
import { useLang } from '../lib/i18n'
import { gallery } from '../lib/photos'
import { isMobile, isTouch, prefersReducedMotion } from '../lib/device'
import { SplitTitle } from '../components/SplitTitle'
import { Reveal } from '../components/Reveal'
import { MistSeam } from '../components/MistSeam'
import './house.css'

export function House() {
  const { t } = useLang()
  const root = useRef<HTMLElement>(null)

  // WebGL water ripple on hover — loaded lazily, desktop only
  useEffect(() => {
    if (isTouch || prefersReducedMotion) return
    let offs: (() => void)[] = []
    let alive = true
    import('../lib/ripple').then(({ ripple }) => {
      if (!alive) return
      const figs = root.current!.querySelectorAll<HTMLElement>('[data-ripple]')
      offs = Array.from(figs).map((f) => ripple.attach(f, f.dataset.ripple!))
    })
    return () => {
      alive = false
      offs.forEach((o) => o())
    }
  }, [])

  // parallax + clip reveal
  useLayoutEffect(() => {
    if (prefersReducedMotion) return
    const el = root.current!
    const ctx = gsap.context(() => {
      el.querySelectorAll<HTMLElement>('.hs__fig').forEach((fig) => {
        const media = fig.querySelector('.hs__media')
        gsap.fromTo(media, { clipPath: 'inset(18% 8% 18% 8%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.8, scrollTrigger: { trigger: fig, start: 'top 90%' } })
        if (!isMobile) {
          const speed = +(fig.dataset.speed ?? 0)
          gsap.fromTo(fig, { y: speed * 60 }, { y: -speed * 60, ease: 'none', scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: true } })
          gsap.fromTo(fig.querySelector('img'), { scale: 1.15 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: true } })
        }
      })
      el.querySelectorAll<HTMLElement>('.hs__fact b').forEach((b) => {
        gsap.from(b, { yPercent: 100, duration: 1.8, scrollTrigger: { trigger: b, start: 'top 92%' } })
      })
    }, el)
    return () => ctx.revert()
  }, [])

  return (
    <section className="hs" id="maison" ref={root} data-index="05" data-label={t.house.label}>
      <MistSeam />
      <header className="hs__head">
        <p className="eyebrow">05 — {t.house.label}</p>
        <SplitTitle className="hs__title">
          {t.house.title[0]} <span className="italic">{t.house.title[1]}</span>
        </SplitTitle>
        <p className="hs__intro">{t.house.intro}</p>
      </header>

      <div className="hs__grid" aria-label={t.house.swipe}>
        {gallery.map((g, i) => (
          <figure className={`hs__fig hs__fig--${i + 1}`} key={g.key} data-speed={[0.4, -0.2, 0.7, 0.1, -0.4, 0.5][i]}>
            <div className="hs__media" data-ripple={g.src} data-cursor="view">
              <img
                src={g.src}
                width={g.w}
                height={g.h}
                alt={`${t.house.photos[g.key]} (${t.house.placeholder})`}
                loading="lazy"
                decoding="async"
              />
            </div>
            <figcaption>
              <span>0{i + 1}</span> {t.house.photos[g.key]}
            </figcaption>
          </figure>
        ))}
      </div>

      <div className="hs__facts">
        {t.house.facts.map((f, i) => (
          <p className="hs__fact" key={i}>
            <span className="hs__fact-mask">
              <b className="serif">{f.n}</b>
            </span>
            <span className="hs__fact-l">{f.l}</span>
          </p>
        ))}
      </div>
      <Reveal as="ul" className="hs__amen">
        {t.house.amenities.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </Reveal>
    </section>
  )
}
