import { lazy, Suspense, useMemo } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Restaurant from './pages/Restaurant'
import MenuPage from './pages/MenuPage'
import ReservationPage from './pages/ReservationPage'
import Contact from './pages/Contact'
import Fallback from './pages/Fallback'

// La 3D (Three.js) n'est chargée que pour /experience
const Experience = lazy(() => import('./experience/Experience'))

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2')) || !!c.getContext('webgl')
  } catch {
    return false
  }
}

function ExperienceRoute() {
  const ok = useMemo(hasWebGL, [])
  if (!ok || new URLSearchParams(location.search).has('photos')) return <Fallback />
  return (
    <Suspense fallback={<div className="loader"><div><div className="record" /><h1>TRENTE TROIS TOURS</h1><p>Entrez dans l’expérience</p></div></div>}>
      <Experience />
    </Suspense>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/experience" replace />} />
        <Route path="/experience" element={<ExperienceRoute />} />
        <Route path="/restaurant" element={<Restaurant />} />
        <Route path="/menu" element={<MenuPage />} />
        <Route path="/reservation" element={<ReservationPage />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="*" element={<Navigate to="/experience" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
