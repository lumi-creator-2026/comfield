import { useLayoutEffect, useRef } from 'react'
import { gsap, ScrollTrigger } from '../lib/motion'
import { world } from '../lib/store'
import { useLang } from '../lib/i18n'
import { prefersReducedMotion } from '../lib/device'
import './manifesto.css'

/** « Sept cents mètres de dunes. Deux heures de vapeur. Rien que pour vous deux. » — word by word. */
export function Manifesto() {
  const { t } = useLang()
  const root = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const el = root.current!
    const words = el.querySelectorAll<HTMLElement>('.mf__w')
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: el,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate: (s) => {
          world.manifesto = s.progress
          // darken the scene a touch for legibility while the text is on screen
          world.veil = Math.sin(Math.min(1, s.progress * 1.25) * Math.PI) * 0.42
        },
      })
      if (prefersReducedMotion) return
      gsap.fromTo(
        words,
        { opacity: 0.08, filter: 'blur(10px)', yPercent: 14 },
        {
          opacity: 1,
          filter: 'blur(0px)',
          yPercent: 0,
          ease: 'none',
          stagger: 0.12,
          scrollTrigger: { trigger: el.querySelector('.mf__sticky'), start: 'top 85%', end: 'bottom 40%', endTrigger: el, scrub: 0.8 },
        },
      )
    }, el)
    return () => ctx.revert()
  }, [t])

  return (
    <section className="mf" id="manifeste" ref={root} data-index="02" data-label={t.manifestoLabel}>
      <div className="mf__sticky">
        <p className="mf__text serif">
          {t.manifesto.map((sentence, si) => {
            const ws = sentence.split(' ')
            return (
              <span className="mf__line" key={si}>
                {ws.map((w, wi) => (
                  <span key={wi} className={`mf__w ${wi === ws.length - 1 ? 'italic' : ''}`}>
                    {w}
                    {wi < ws.length - 1 ? ' ' : ''}
                  </span>
                ))}
              </span>
            )
          })}
        </p>
      </div>
    </section>
  )
}
