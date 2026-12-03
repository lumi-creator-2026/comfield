import { lazy, Suspense, useEffect, useState } from 'react'
import { LangProvider, useLang } from './lib/i18n'
import { initSmoothScroll, ScrollTrigger } from './lib/motion'
import { world } from './lib/store'
import { Loader } from './components/Loader'
import { Hud } from './components/Hud'
import { Cursor } from './components/Cursor'
import { Grain } from './components/Grain'
import { Hero } from './sections/Hero'

const Experience = lazy(() => import('./three/Experience'))

function Story() {
  const { lang } = useLang()
  useEffect(() => {
    requestAnimationFrame(() => ScrollTrigger.refresh())
  }, [lang])
  return (
    <main id="main" key={lang}>
      <Hero />
      <section id="manifeste" style={{ height: '300vh' }} data-index="02" data-label="Manifeste" />
    </main>
  )
}

export default function App() {
  const [, setLoaded] = useState(false)
  useEffect(() => {
    initSmoothScroll()
    const onMove = (e: PointerEvent) => {
      world.pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      world.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  return (
    <LangProvider>
      <a className="skip" href="#main">Aller au contenu</a>
      <div className="stage">
        <Suspense fallback={null}>
          <Experience />
        </Suspense>
      </div>
      <Hud />
      <Story />
      <Grain />
      <Cursor />
      <Loader onDone={() => setLoaded(true)} />
    </LangProvider>
  )
}
