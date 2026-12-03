import { useEffect, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode } from 'postprocessing'
import { NoToneMapping } from 'three'
import { prefersReducedMotion, quality } from '../lib/device'
import { subscribe, world } from '../lib/store'
import { World } from './World'

function Invalidator() {
  // reduced motion: render on demand only (scroll / slider changes)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    if (!prefersReducedMotion) return
    invalidate()
    const un = subscribe(() => invalidate())
    const onScroll = () => invalidate()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      un()
      window.removeEventListener('scroll', onScroll)
    }
  }, [invalidate])
  return null
}

export default function Experience() {
  const hi = quality === 'high'
  const maxDpr = hi ? 2 : 1.5
  const [dpr, setDpr] = useState(Math.min(window.devicePixelRatio, maxDpr))
  const [active, setActive] = useState(true)
  const [shown, setShown] = useState(false)
  useEffect(() => subscribe(() => setActive(world.canvasActive)), [])

  return (
    <Canvas
      className="webgl"
      dpr={dpr}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false, alpha: false }}
      camera={{ fov: 40, near: 0.5, far: 6000, position: [0, 3.2, 42] }}
      frameloop={prefersReducedMotion ? 'demand' : active ? 'always' : 'never'}
      onCreated={({ gl }) => {
        gl.toneMapping = NoToneMapping
        requestAnimationFrame(() => setShown(true))
      }}
      style={{ opacity: shown ? 1 : 0, transition: 'opacity 1.2s cubic-bezier(0.65, 0, 0.35, 1)' }}
      aria-hidden="true"
    >
      <PerformanceMonitor
        onDecline={() => setDpr((d) => Math.max(1, d - 0.35))}
        onIncline={() => setDpr((d) => Math.min(maxDpr, d + 0.25))}
        flipflops={3}
      />
      <Invalidator />
      <World />
      <EffectComposer multisampling={hi ? 4 : 0} enableNormalPass={false}>
        <Bloom intensity={hi ? 0.7 : 0.5} luminanceThreshold={0.82} luminanceSmoothing={0.25} mipmapBlur radius={0.72} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <Vignette offset={0.25} darkness={0.6} />
        <Noise opacity={0.16} blendFunction={BlendFunction.SOFT_LIGHT} />
      </EffectComposer>
    </Canvas>
  )
}
