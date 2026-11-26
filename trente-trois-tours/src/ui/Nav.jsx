import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { INFO } from '../data/info'

export const LINKS = [
  ['/experience', 'Expérience'],
  ['/restaurant', 'Le restaurant'],
  ['/menu', 'La carte'],
  ['/reservation', 'Réserver'],
  ['/contact', 'Contact'],
]

export function Wordmark({ to = '/experience', small = true }) {
  return (
    <Link to={to} className="wordmark" aria-label="Trente Trois Tours — accueil">
      <span className="vinyl-dot" aria-hidden />
      <span>
        TRENTE TROIS TOURS
        {small && (
          <>
            <br />
            <small>{INFO.tagline}</small>
          </>
        )}
      </span>
    </Link>
  )
}

export function Burger({ onClick }) {
  return (
    <button className="burger label" onClick={onClick} aria-label="Ouvrir la navigation">
      <i aria-hidden /> Menu
    </button>
  )
}

export function NavSheet({ onClose }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="navsheet" role="dialog" aria-label="Navigation">
      <button className="close" style={{ top: 18, right: 18 }} onClick={onClose} aria-label="Fermer">✕</button>
      <ol>
        {LINKS.map(([to, label]) => (
          <li key={to}>
            <Link to={to} onClick={onClose}>{label}</Link>
          </li>
        ))}
      </ol>
      <div className="foot label">
        <span>{INFO.city} · Belgique</span>
        <span>{INFO.kitchen}</span>
      </div>
    </div>
  )
}
