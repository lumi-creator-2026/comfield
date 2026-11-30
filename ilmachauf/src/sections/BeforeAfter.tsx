import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useI18n } from '../i18n'
import { Photo } from '../components/Photo'
import { RevealText } from '../components/Reveal'
import { gsap } from '../lib/smooth'
import { prefersReducedMotion } from '../lib/device'

/** Comparateur plein écran : glisser révèle l'« après », la teinte passe du glacier à l'ambre. */
export function BeforeAfter() {
  const { t } = useI18n()
  const wrap = useRef<HTMLDivElement>(null)
  const [p, setP] = useState(50)
  const dragging = useRef(false)

  const setFromX = useCallback((clientX: number) => {
    const r = wrap.current!.getBoundingClientRect()
    setP(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)))
  }, [])

  useEffect(() => {
    const up = () => (dragging.current = false)
    const move = (e: PointerEvent) => dragging.current && setFromX(e.clientX)
    addEventListener('pointerup', up)
    addEventListener('pointermove', move)
    return () => {
      removeEventListener('pointerup', up)
      removeEventListener('pointermove', move)
    }
  }, [setFromX])

  // Petite démonstration à l'arrivée : le curseur « respire » pour inviter au geste.
  useEffect(() => {
    if (!wrap.current || prefersReducedMotion()) return
    const o = { v: 50 }
    const tl = gsap.timeline({
      scrollTrigger: { trigger: wrap.current, start: 'top 55%', once: true },
      onUpdate: () => {
        if (!dragging.current) setP(o.v)
      },
    })
    tl.to(o, { v: 22, duration: 0.9, ease: 'power3.inOut' }).to(o, { v: 74, duration: 1.2, ease: 'power3.inOut' }).to(o, { v: 50, duration: 0.9, ease: 'power3.inOut' })
    return () => {
      tl.scrollTrigger?.kill()
      tl.kill()
    }
  }, [])

  const key = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 2
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') setP((v) => Math.max(0, v - step))
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') setP((v) => Math.min(100, v + step))
    else if (e.key === 'Home') setP(0)
    else if (e.key === 'End') setP(100)
    else return
    e.preventDefault()
  }

  return (
    <section className="ba" id="avant-apres" aria-labelledby="ba-title" tabIndex={-1}>
      <div className="ba__head">
        <p className="eyebrow">{t.beforeAfter.eyebrow}</p>
        <RevealText as="h2" className="display display--lg" id="ba-title">
          {t.beforeAfter.title}
        </RevealText>
      </div>
      <div
        ref={wrap}
        className="ba__frame"
        style={{ ['--p' as string]: `${p}%`, ['--warm' as string]: String(p / 100) }}
        onPointerDown={(e) => {
          dragging.current = true
          setFromX(e.clientX)
        }}
        data-cursor
      >
        <Photo slot="apres" alt={t.beforeAfter.afterCap} className="ba__after" sizes="100vw" />
        <div className="ba__before">
          <Photo slot="avant" alt={t.beforeAfter.beforeCap} sizes="100vw" />
        </div>
        <span className="ba__tint" aria-hidden />
        <span className="ba__label ba__label--before" aria-hidden>
          {t.beforeAfter.before}
          <em>{t.beforeAfter.beforeCap}</em>
        </span>
        <span className="ba__label ba__label--after" aria-hidden>
          {t.beforeAfter.after}
          <em>{t.beforeAfter.afterCap}</em>
        </span>
        <div
          className="ba__handle"
          role="slider"
          tabIndex={0}
          aria-label={t.beforeAfter.sliderLabel}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(p)}
          aria-valuetext={`${Math.round(p)} %`}
          onKeyDown={key}
        >
          <span className="ba__knob">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
              <path d="M9 6l-6 6 6 6M15 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </div>
        <span className="ba__hint" aria-hidden>
          {t.beforeAfter.hint}
        </span>
      </div>
      <p className="ba__caption">
        <b>{t.beforeAfter.before}</b> — {t.beforeAfter.beforeCap} <span aria-hidden>·</span> <b>{t.beforeAfter.after}</b> — {t.beforeAfter.afterCap}
      </p>
    </section>
  )
}
