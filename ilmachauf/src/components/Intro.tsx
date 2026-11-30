import { LogoMark } from './Logo'
import { useI18n } from '../i18n'

/** Calque de l'intro : le collecteur 3D est dessiné par le canvas derrière ; ici le logo et le voile. */
export function Intro({ done }: { done: boolean }) {
  const { t } = useI18n()
  return (
    <div className={`intro ${done ? 'intro--done' : ''}`} aria-hidden>
      <div className="intro__logo">
        <LogoMark draw />
        <span className="intro__word">ILMACHAUF</span>
      </div>
      <div className="intro__status">
        <span className="intro__bar" />
        <span>{t.intro.loading}</span>
      </div>
    </div>
  )
}
