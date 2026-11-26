import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Wordmark, Burger, NavSheet, LINKS } from '../ui/Nav'
import { INFO } from '../data/info'

export default function Layout({ children }) {
  const [nav, setNav] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => window.scrollTo(0, 0), [pathname])
  return (
    <div className="page">
      <header className="topbar">
        <Wordmark />
        <nav aria-label="Navigation principale">
          {LINKS.slice(1).map(([to, label]) => (
            <NavLink key={to} to={to}>{label}</NavLink>
          ))}
        </nav>
        <Link className="btn primary" to="/experience">Entrer en 3D</Link>
        <Burger onClick={() => setNav(true)} />
      </header>
      <main>{children}</main>
      <footer className="footer">
        <span>© {new Date().getFullYear()} {INFO.name} — {INFO.city}</span>
        <span style={{ display: 'flex', gap: 22 }}>
          <a href={INFO.instagram} target="_blank" rel="noreferrer">Instagram</a>
          <a href={INFO.facebook} target="_blank" rel="noreferrer">Facebook</a>
          <Link to="/contact">Contact</Link>
        </span>
      </footer>
      {nav && <NavSheet onClose={() => setNav(false)} />}
    </div>
  )
}
