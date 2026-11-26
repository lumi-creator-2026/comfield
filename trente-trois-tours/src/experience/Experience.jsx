import { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { PerformanceMonitor, useProgress } from '@react-three/drei'
import Scene from './Scene'
import HUD from '../ui/HUD'
import { useStore, setState } from '../lib/store'
import { STREET_CAM } from './world'

function Ready() {
  // quelques images réellement rendues (shaders compilés) avant de lever le rideau
  const n = useRef(0)
  useFrame(() => {
    if (++n.current === 12) setState({ ready: true })
  })
  return null
}

export function Loader() {
  const ready = useStore((s) => s.ready)
  const phase = useStore((s) => s.phase)
  const { progress } = useProgress()
  const [minTime, setMinTime] = useState(false)
  const [fake, setFake] = useState(8)
  useEffect(() => {
    const t = setTimeout(() => setMinTime(true), 2200)
    const i = setInterval(() => setFake((f) => Math.min(92, f + Math.random() * 9)), 220)
    return () => (clearTimeout(t), clearInterval(i))
  }, [])
  const done = ready && minTime
  useEffect(() => {
    if (done && phase === 'loading') setState({ phase: 'street' })
  }, [done, phase])
  const pct = done ? 100 : Math.max(fake, progress * 0.95)
  return (
    <div className={`loader ${done ? 'out' : ''}`} aria-hidden={done}>
      <div>
        <div className="record" />
        <h1>TRENTE TROIS TOURS</h1>
        <p>Entrez dans l’expérience</p>
        <div className="bar"><i style={{ width: `${pct}%` }} /></div>
        <div className="pct">{String(Math.round(pct)).padStart(2, '0')}</div>
      </div>
    </div>
  )
}

async function loadFonts() {
  try {
    await Promise.all([
      document.fonts.load('150px "Archivo Black"'),
      document.fonts.load('600 20px Manrope'),
      document.fonts.load('italic 500 40px "Cormorant Garamond"'),
    ])
  } catch {
    /* les polices de secours prendront le relais */
  }
}

export default function Experience() {
  const [fontsReady, setFontsReady] = useState(false)
  const [quality, setQuality] = useState(() => {
    const forced = new URLSearchParams(window.location.search).get('q')
    if (forced === 'low' || forced === 'high') return forced
    const small = window.matchMedia('(max-width: 820px), (pointer: coarse)').matches
    const weak = (navigator.hardwareConcurrency || 8) <= 4
    return small || weak ? 'low' : 'high'
  })
  useEffect(() => {
    loadFonts().then(() => setFontsReady(true))
    return () => setState({ phase: 'loading', ready: false, menuOpen: null, reserveOpen: false, focusTable: null, nearby: null })
  }, [])
  const portrait = window.innerWidth / window.innerHeight < 0.9

  return (
    <div className="xp">
      {fontsReady && (
        <Canvas
          dpr={quality === 'low' ? [1, 1.4] : [1, 1.75]}
          gl={{ antialias: false, powerPreference: 'high-performance', stencil: false, alpha: false }}
          camera={{ fov: portrait ? 62 : 46, near: 0.05, far: 90, position: STREET_CAM.pos }}
          onPointerMissed={() => setState({ hoverTable: null })}
        >
          <PerformanceMonitor onDecline={() => setQuality('low')} flipflops={2} />
          <Suspense fallback={null}>
            <Scene quality={quality} />
            <Ready />
          </Suspense>
        </Canvas>
      )}
      <HUD />
      <Loader />
    </div>
  )
}
