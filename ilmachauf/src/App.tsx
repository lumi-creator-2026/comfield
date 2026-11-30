import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useI18n } from './i18n'
import { detectTier, prefersReducedMotion, type Tier } from './lib/device'
import { gsap, initSmoothScroll, lenis, ScrollTrigger } from './lib/smooth'
import { stage } from './lib/stage'
import { Cursor } from './components/Cursor'
import { Nav, MobileBar } from './components/Nav'
import { Intro } from './components/Intro'
import { Hero } from './sections/Hero'
import { Anatomy } from './sections/Anatomy'
import { Services } from './sections/Services'
import { BeforeAfter } from './sections/BeforeAfter'
import { Precision } from './sections/Precision'
import { Team } from './sections/Team'
import { Backstage } from './sections/Backstage'
import { Stats } from './sections/Stats'
import { Reviews } from './sections/Reviews'
import { FinalCta } from './sections/FinalCta'
import { Footer } from './sections/Footer'

// Lu une seule fois (StrictMode rejoue les effets) : intro raccourcie si déjà vue dans la session.
const REPEAT_VISIT = (() => {
  try {
    const seen = sessionStorage.getItem('ilm-intro') === '1'
    sessionStorage.setItem('ilm-intro', '1')
    return seen
  } catch {
    return false
  }
})()

const Scene = lazy(() => import('./three/Scene'))

const renders = import.meta.glob('./assets/renders/{hero-boiler,anatomy}-1600.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const renderUrl = (n: string) => Object.entries(renders).find(([k]) => k.includes(n))?.[1]

export default function App() {
  const { t } = useI18n()
  const reduced = useMemo(prefersReducedMotion, [])
  const tier = useMemo<Tier>(detectTier, [])
  const playIntro = tier !== 'none' && !reduced
  const [introDone, setIntroDone] = useState(!playIntro)

  // Défilement fluide + pointeur → scène
  useEffect(() => {
    initSmoothScroll()
    const move = (e: PointerEvent) => {
      stage.pointer.x = (e.clientX / innerWidth) * 2 - 1
      stage.pointer.y = -((e.clientY / innerHeight) * 2 - 1)
    }
    addEventListener('pointermove', move, { passive: true })
    return () => removeEventListener('pointermove', move)
  }, [])

  // Intro : collecteur qui se dessine → chauffe → logo → chaudière
  useEffect(() => {
    const heroEls = document.querySelectorAll<HTMLElement>('[data-hero]')
    const heroLines = document.querySelectorAll<HTMLElement>('[data-hero-line]')
    if (!playIntro) {
      stage.intro = 1
      stage.heroIn = 1
      return
    }
    const speed = REPEAT_VISIT ? 0.55 : 1
    lenis?.stop()
    document.documentElement.classList.add('is-locked')
    gsap.set(heroLines, { yPercent: 110 })
    gsap.set(heroEls, { opacity: 0, y: 24 })
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
    tl.to(stage, { intro: 1, duration: 3.0 * speed, ease: 'power2.inOut' })
      .call(() => setIntroDone(true), [], `-=${0.2 * speed}`)
      .to(stage, { heroIn: 1, duration: 2.0 * speed, ease: 'power3.inOut' }, '<')
      .to(heroLines, { yPercent: 0, duration: 1.3, stagger: 0.1 }, `-=${1.0 * speed}`)
      .to(heroEls, { opacity: 1, y: 0, duration: 1.1, stagger: 0.08 }, '<0.2')
      .call(() => {
        lenis?.start()
        document.documentElement.classList.remove('is-locked')
      }, [], '<')
    // Accessibilité : la touche Échap ou un clic passe l'intro.
    const skip = () => tl.progress() < 0.6 && tl.timeScale(4)
    addEventListener('keydown', skip, { once: true })
    addEventListener('pointerdown', skip, { once: true })
    return () => {
      tl.kill()
      removeEventListener('keydown', skip)
      removeEventListener('pointerdown', skip)
    }
  }, [playIntro])

  // La scène 3D ne rend que tant que hero + vue éclatée sont visibles.
  useEffect(() => {
    if (tier === 'none') return
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: '#anatomie',
        start: 'bottom 80%',
        end: 'bottom top',
        onEnter: () => document.documentElement.classList.add('stage-off'),
        onLeaveBack: () => document.documentElement.classList.remove('stage-off'),
        onLeave: () => dispatchEvent(new CustomEvent('stage-active', { detail: false })),
        onEnterBack: () => dispatchEvent(new CustomEvent('stage-active', { detail: true })),
      })
      ScrollTrigger.create({
        trigger: '#anatomie',
        start: 'bottom bottom',
        end: 'bottom top',
        scrub: true,
        onUpdate: (s) => (stage.heroOut = s.progress),
      })
      gsap.to('.hero__inner', { opacity: 0, y: -60, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom 30%', scrub: true } })
    })
    return () => ctx.revert()
  }, [tier])

  useEffect(() => {
    // Les hauteurs changent quand polices et images arrivent.
    document.fonts?.ready.then(() => ScrollTrigger.refresh())
    addEventListener('load', () => ScrollTrigger.refresh(), { once: true })
  }, [])

  return (
    <>
      <a className="skip" href="#main">
        {t.skip}
      </a>
      <Cursor />
      <div className="grain" aria-hidden />
      {tier !== 'none' && (
        <div className="stage-wrap" aria-hidden>
          <Suspense fallback={null}>
            <Scene tier={tier} parts={t.anatomy.parts} reduced={reduced} />
          </Suspense>
          <div className="stage-vignette" />
        </div>
      )}
      {playIntro && <Intro done={introDone} />}
      <Nav />
      <main id="main" tabIndex={-1}>
        <Hero poster={tier === 'none' ? renderUrl('hero-boiler') : undefined} />
        <Anatomy staticImage={tier === 'none' ? renderUrl('anatomy') : undefined} />
        <div className="solid">
          <Services />
          <BeforeAfter />
          <Precision />
          <Team />
          <Backstage />
          <Stats />
          <Reviews />
          <FinalCta />
        </div>
      </main>
      <Footer />
      <MobileBar />
    </>
  )
}
