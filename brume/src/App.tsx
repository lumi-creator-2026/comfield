import { lazy, Suspense, useEffect, useState } from 'react'
import { LangProvider, useLang } from './lib/i18n'
import { initSmoothScroll, ScrollTrigger } from './lib/motion'
import { world } from './lib/store'
import { Loader } from './components/Loader'
import { Hud } from './components/Hud'
import { Cursor } from './components/Cursor'
import { Grain } from './components/Grain'
import { Hero } from './sections/Hero'
import { Manifesto } from './sections/Manifesto'
import { Passage } from './sections/Passage'
import { Ritual } from './sections/Ritual'
import { House } from './sections/House'
import { Around } from './sections/Around'
import { Reviews } from './sections/Reviews'
import { Host } from './sections/Host'
import { Book } from './sections/Book'
import { Footer } from './sections/Footer'
import { bindHeatToCss } from './lib/heat'

function SkipLink() {
  const { t } = useLang()
  return (
    <a className="skip" href="#main">
      {t.nav.skip}
    </a>
  )
}

const Experience = lazy(() => import('./three/Experience'))

function Story() {
  const { lang } = useLang()
  useEffect(() => {
    requestAnimationFrame(() => ScrollTrigger.refresh())
  }, [lang])
  return (
    <main id="main" key={lang}>
      <Hero />
      <Manifesto />
      <Passage />
      <Ritual />
      <House />
      <Around />
      <Reviews />
      <Host />
      <Book />
      <Footer />
    </main>
  )
}

export default function App() {
  const [, setLoaded] = useState(false)
  useEffect(() => {
    initSmoothScroll()
    const unbindHeat = bindHeatToCss()
    const onMove = (e: PointerEvent) => {
      world.pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      world.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      unbindHeat()
      window.removeEventListener('pointermove', onMove)
    }
  }, [])

  return (
    <LangProvider>
      <SkipLink />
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
