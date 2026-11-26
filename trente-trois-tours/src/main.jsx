import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import Site from './site/Site'
import { webglAvailable } from './experience/Stage'
import './styles.css'

// « / » : l'expérience immersive (photos en relief). « /restaurant » : le site classique.
// Sans WebGL, on bascule automatiquement sur le site classique.
const Experience = lazy(() => import('./experience/Experience'))
const path = window.location.pathname.replace(/\/+$/, '')
const immersive = (path === '' || path === '/experience') && webglAvailable()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {immersive ? (
      <Suspense fallback={<div style={{ position: 'fixed', inset: 0, background: '#2a3a24' }} />}>
        <Experience />
      </Suspense>
    ) : (
      <Site />
    )}
  </StrictMode>
)
