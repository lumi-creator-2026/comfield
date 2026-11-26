import { StrictMode, Suspense, lazy, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import Site from './site/Site'
import { webglAvailable } from './experience/Stage'
import './styles.css'

// Deux vues : la visite immersive (par défaut, ou #visite) et le site classique
// (chemin /restaurant, ou une ancre de section : #restaurant, #carte, #horaires…).
const Experience = lazy(() => import('./experience/Experience'))
const SITE_ANCHORS = ['restaurant', 'top', 'maison', 'carte', 'lieux', 'horaires', 'reserver', 'acces']
const canImmerse = webglAvailable()

function viewFromLocation() {
  const h = window.location.hash.slice(1)
  if (h === 'visite') return canImmerse ? 'xp' : 'site'
  if (SITE_ANCHORS.includes(h)) return 'site'
  if (window.location.pathname.replace(/\/+$/, '').endsWith('/restaurant')) return 'site'
  return canImmerse ? 'xp' : 'site'
}

function App() {
  const [view, setView] = useState(viewFromLocation)
  useEffect(() => {
    const on = () => {
      const h = window.location.hash.slice(1)
      if (h === 'visite' || SITE_ANCHORS.includes(h)) setView(viewFromLocation())
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  // en arrivant sur le site classique par une ancre, on va à la bonne section
  useEffect(() => {
    if (view !== 'site') return
    const h = window.location.hash.slice(1)
    const t = setTimeout(() => {
      const el = h && h !== 'restaurant' ? document.getElementById(h) : null
      if (el) el.scrollIntoView()
      else window.scrollTo(0, 0)
    }, 60)
    return () => clearTimeout(t)
  }, [view])
  if (view === 'xp')
    return (
      <Suspense fallback={<div style={{ position: 'fixed', inset: 0, background: '#2a3a24' }} />}>
        <Experience onFail={() => setView('site')} />
      </Suspense>
    )
  return <Site />
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
)
