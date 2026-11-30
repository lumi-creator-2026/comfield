import { useEffect, useState } from 'react'
import { Logo } from './Logo'
import { useI18n, langHref } from '../i18n'
import { CallButton } from './Buttons'
import { scrollToId } from '../lib/smooth'

export function Nav() {
  const { t, lang } = useI18n()
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(scrollY > 40)
    on()
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [])
  const links: [string, string][] = [
    ['services', t.nav.services],
    ['avant-apres', t.nav.work],
    ['equipe', t.nav.team],
    ['devis', t.nav.contact],
  ]
  return (
    <header className={`nav ${scrolled ? 'nav--scrolled' : ''}`}>
      <a href={langHref(lang)} className="nav__logo" aria-label="ILMACHAUF — accueil">
        <Logo />
      </a>
      <nav aria-label="Navigation principale" className="nav__links">
        {links.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            onClick={(e) => {
              e.preventDefault()
              scrollToId(id)
            }}
          >
            {label}
          </a>
        ))}
      </nav>
      <div className="nav__right">
        <a className="nav__lang" href={langHref(lang === 'fr' ? 'nl' : 'fr')} hrefLang={lang === 'fr' ? 'nl' : 'fr'} lang={lang === 'fr' ? 'nl' : 'fr'}>
          {t.langSwitch}
          <span className="sr-only"> — {t.langSwitchLabel}</span>
        </a>
        <CallButton label={t.callShort} className="btn--sm nav__call" />
      </div>
    </header>
  )
}

export function MobileBar() {
  const { t } = useI18n()
  return (
    <div className="mobilebar" role="region" aria-label={t.nav.contact}>
      <CallButton label={t.callShort} className="mobilebar__btn" />
      <a
        className="btn btn--ghost mobilebar__btn"
        href="#devis"
        onClick={(e) => {
          e.preventDefault()
          scrollToId('devis')
        }}
      >
        <span className="btn__label">{t.quoteShort}</span>
      </a>
    </div>
  )
}
