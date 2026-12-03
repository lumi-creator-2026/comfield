import { useEffect, useRef, useState } from 'react'
import { gsap, scrollTo } from '../lib/motion'
import { world } from '../lib/store'
import { ambience } from '../lib/audio'
import { LANGS, useLang } from '../lib/i18n'
import { airbnbUrl } from '../lib/tokens'
import { Magnetic } from './Magnetic'
import './hud.css'

/** Header + the horizon line that runs through the whole site. */
export function Hud() {
  const { t, lang, setLang } = useLang()
  const [sound, setSound] = useState(false)
  const line = useRef<HTMLDivElement>(null)
  const fill = useRef<HTMLSpanElement>(null)
  const [section, setSection] = useState({ n: '01', label: 'Brume' })

  // the horizon follows the projected 3D horizon while the scene is on screen
  useEffect(() => {
    let y = world.horizon
    const tick = () => {
      // over the 3D scene the line IS the sea horizon; on editorial pages it settles low and tracks progress
      const target = world.canvasActive && world.dissolve < 0.5 ? world.horizon : 0.955
      y += (Math.min(0.955, Math.max(0.08, target)) - y) * 0.1
      if (line.current) {
        line.current.style.transform = `translate3d(0, ${(y * window.innerHeight).toFixed(1)}px, 0)`
        line.current.classList.toggle('is-low', y > 0.9)
      }
      const max = document.documentElement.scrollHeight - window.innerHeight
      if (fill.current) fill.current.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`
    }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [])

  // iOS-style: the header slides away while reading down, returns as soon as you scroll up
  const header = useRef<HTMLElement>(null)
  useEffect(() => {
    let last = window.scrollY
    let hidden = false
    const tick = () => {
      const y = window.scrollY
      const d = y - last
      if (Math.abs(d) < 6) return
      const hide = d > 0 && y > 140
      if (hide !== hidden) {
        hidden = hide
        header.current?.classList.toggle('is-away', hide)
      }
      last = y
    }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [])

  // section index label
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            const el = e.target as HTMLElement
            setSection({ n: el.dataset.index ?? '', label: el.dataset.label ?? '' })
          }
        })
      },
      { rootMargin: '-50% 0px -50% 0px' },
    )
    const els = document.querySelectorAll('[data-index]')
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [lang])

  return (
    <>
      <header className="hud" role="banner" ref={header}>
        <a className="hud__brand serif" href="#top" onClick={(e) => { e.preventDefault(); scrollTo(0) }} aria-label="BRUME — haut de page">
          Brume
        </a>
        <nav className="hud__right" aria-label={t.nav.menuLang}>
          <ul className="hud__langs">
            {LANGS.map((l) => (
              <li key={l}>
                <button className={`ulink ${l === lang ? 'is-active' : ''}`} aria-pressed={l === lang} onClick={() => setLang(l)} lang={l}>
                  {l.toUpperCase()}
                </button>
              </li>
            ))}
          </ul>
          <button
            className={`hud__sound ${sound ? 'is-on' : ''}`}
            onClick={() => setSound(ambience.toggle())}
            aria-pressed={sound}
            aria-label={sound ? t.nav.soundOn : t.nav.soundOff}
            title={sound ? t.nav.soundOn : t.nav.soundOff}
          >
            {[0, 1, 2, 3].map((i) => (
              <i key={i} style={{ animationDelay: `${i * -0.23}s` }} />
            ))}
          </button>
          <Magnetic strength={0.3}>
            <a className="hud__book" href={airbnbUrl(lang)} target="_blank" rel="noopener" data-cursor="book">
              <span>{t.nav.book}</span>
            </a>
          </Magnetic>
        </nav>
      </header>
      <div className="horizon" ref={line} aria-hidden="true">
        <span className="horizon__fill" ref={fill} />
        <span className="horizon__label">
          <b>{section.n}</b> {section.label}
        </span>
        <span className="horizon__coords">51°14′N — 2°58′E</span>
      </div>
    </>
  )
}
