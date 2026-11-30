import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import { Boiler } from './Boiler'
import { HeatParticles } from './HeatParticles'
import { HeatHaze } from './HeatHaze'
import { Lighting } from './Lighting'
import { ScannedBoiler } from './ScannedBoiler'
import { stage } from '../lib/stage'
import { SITE } from '../config/site'
import type { Tier } from '../lib/device'
import type { Dict } from '../i18n/dict'

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** Positions de caméra : intro (gros plan cuivre) → hero → plongée éclatée. */
const CAM = {
  intro: { pos: v(0.55, -1.32, 1.55), look: v(0, -1.42, -0.15) },
  hero: { pos: v(0, 0.1, 7.6), look: v(0, 0.05, 0) },
  dive: { pos: v(0, 0.15, 3.1), look: v(0, 0.1, 0) },
  explode: { pos: v(0, 0.15, 7.2), look: v(0, 0.05, 0) },
}

function Content({ tier, parts, reduced }: { tier: Tier; parts?: Dict['anatomy']['parts']; reduced: boolean }) {
  return (
    <>
      <Lighting shadows={tier === 'high'} />
      <RigGroup reduced={reduced}>
        <Suspense fallback={null}>{SITE.boilerGlb ? <ScannedBoiler url={SITE.boilerGlb} /> : <Boiler parts={parts} />}</Suspense>
        <HeatParticles count={tier === 'high' ? 380 : 140} />
      </RigGroup>
      {tier === 'high' && <ContactShadows position={[0, -2.35, 0]} opacity={0.35} scale={8} blur={2.6} far={3} />}
      {tier === 'high' && !reduced && <HeatHaze />}
    </>
  )
}

/** Groupe unique transformé par le RigDriver (caméra + parallaxe + vue éclatée). */
function RigGroup({ reduced, children }: { reduced: boolean; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  return (
    <>
      <RigDriver reduced={reduced} groupRef={ref} />
      <group ref={ref}>{children}</group>
    </>
  )
}

function RigDriver({ reduced, groupRef }: { reduced: boolean; groupRef: React.RefObject<THREE.Group> }) {
  const { camera, size, scene } = useThree()
  const tmpP = useRef(v(0, 0, 0)).current
  const tmpL = useRef(v(0, 0, 0)).current
  const proj = useRef(v(0, 0, 0)).current
  const smooth = useRef({ x: 0, y: 0 }).current
  const center = useRef(new THREE.Vector2(0.5, 0.3)).current

  useFrame((s, dt) => {
    const g = groupRef.current
    if (!g) return
    const narrow = size.width / size.height < 0.9
    const k = Math.min(1, dt * 4)
    smooth.x += (stage.pointer.x - smooth.x) * k
    smooth.y += (stage.pointer.y - smooth.y) * k

    const hi = ease(stage.heroIn)
    const ex = stage.explode
    const dive = ease(THREE.MathUtils.clamp(ex / 0.35, 0, 1))
    const out = ease(THREE.MathUtils.clamp((ex - 0.3) / 0.55, 0, 1))

    tmpP.copy(CAM.intro.pos).lerp(CAM.hero.pos, hi)
    tmpL.copy(CAM.intro.look).lerp(CAM.hero.look, hi)
    if (narrow) tmpP.z += 8 * hi
    tmpP.lerp(CAM.dive.pos, dive * (1 - out))
    tmpP.lerp(narrow ? v(0, 0.15, 10.5) : CAM.explode.pos, out)
    tmpL.lerp(CAM.explode.look, Math.max(dive, out))
    tmpL.x += (narrow ? 0 : 0.6) * Math.max(dive, out)
    tmpP.x += (narrow ? 0 : 0.6) * Math.max(dive, out)
    camera.position.copy(tmpP)
    camera.position.x += smooth.x * 0.25 * hi
    camera.position.y += smooth.y * 0.15 * hi
    camera.lookAt(tmpL)

    const t = s.clock.elapsedTime
    const away = Math.max(dive, out)
    const heroX = narrow ? 0 : 1.5
    const heroY = narrow ? 2.95 : -0.1
    // Vue éclatée : le modèle reste à droite pour laisser respirer le titre.
    g.position.x = heroX * hi * (1 - away) + (narrow ? 0 : 1.3) * away
    g.position.y = heroY * hi * (1 - away) - stage.heroOut * 0.8
    const idle = reduced ? -0.35 : Math.sin(t * 0.22) * 0.32 - 0.25
    g.rotation.y = THREE.MathUtils.lerp(idle * hi, -0.38, away) + smooth.x * 0.28 * (1 - away * 0.6)
    g.rotation.x = -smooth.y * 0.06
    g.updateMatrixWorld()
    proj.set(0, hi > 0.5 ? -0.2 : -1.4, 0).applyMatrix4(g.matrixWorld).project(camera)
    center.set(proj.x * 0.5 + 0.5, proj.y * 0.5 + 0.5)
    scene.userData.hazeCenter = center
  })
  return null
}

export default function Scene({ tier, parts, reduced, preserve = false }: { tier: Tier; parts?: Dict['anatomy']['parts']; reduced: boolean; preserve?: boolean }) {
  const [active, setActive] = useState(true)
  useEffect(() => {
    const on = (e: Event) => setActive((e as CustomEvent<boolean>).detail)
    window.addEventListener('stage-active', on)
    return () => window.removeEventListener('stage-active', on)
  }, [])
  return (
    <Canvas
      className="stage-canvas"
      frameloop={active ? 'always' : 'never'}
      dpr={tier === 'high' ? [1, 1.75] : [1, 1.25]}
      shadows={tier === 'high'}
      camera={{ fov: 35, near: 0.1, far: 50, position: [0.55, -1.32, 1.55] }}
      gl={{ preserveDrawingBuffer: preserve, antialias: tier !== 'high', powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      aria-hidden
    >
      <Content tier={tier} parts={parts} reduced={reduced} />
    </Canvas>
  )
}
