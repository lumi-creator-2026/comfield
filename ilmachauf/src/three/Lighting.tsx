import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { stage } from '../lib/stage'
import { COLORS } from './materials'

const cold = new THREE.Color(COLORS.glacier)
const warm = new THREE.Color(COLORS.amber)

/** Studio d'éclairage entièrement local (pas de HDR téléchargé). Passe du froid au chaud. */
export function Lighting({ shadows = true, envOnly = false }: { shadows?: boolean; envOnly?: boolean }) {
  const cursor = useRef<THREE.PointLight>(null)
  const rim = useRef<THREE.DirectionalLight>(null)
  const key = useRef<THREE.DirectionalLight>(null)
  useFrame(() => {
    const w = THREE.MathUtils.smoothstep(stage.intro, 0.7, 1)
    if (rim.current) rim.current.color.copy(cold).lerp(warm, w * 0.25)
    if (key.current) key.current.intensity = 0.5 + 2.6 * stage.heroIn
    if (cursor.current) {
      cursor.current.position.x += (stage.pointer.x * 3.2 - cursor.current.position.x) * 0.08
      cursor.current.position.y += (stage.pointer.y * 2.2 + 0.4 - cursor.current.position.y) * 0.08
      cursor.current.intensity = 2.2 * stage.heroIn
    }
  })
  const env = (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={['#050506']} />
      <Lightformer form="rect" intensity={2.2} color="#fff4e8" position={[0, 3, 2]} scale={[6, 1.4, 1]} rotation-x={Math.PI / 2.4} />
      <Lightformer form="rect" intensity={1.4} color={COLORS.amber} position={[4, 0.5, 1]} scale={[1.2, 5, 1]} rotation-y={-Math.PI / 2.4} />
      <Lightformer form="rect" intensity={0.9} color={COLORS.glacier} position={[-4, 0.5, 0]} scale={[1.2, 5, 1]} rotation-y={Math.PI / 2.4} />
      <Lightformer form="ring" intensity={1.5} color="#ffffff" position={[0, 0, -5]} scale={3} />
    </Environment>
  )
  if (envOnly) return env
  return (
    <>
      <ambientLight intensity={0.12} color={COLORS.glacier} />
      <directionalLight
        ref={key}
        position={[3, 4, 4]}
        intensity={2}
        color="#FFE6CC"
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />
      <directionalLight ref={rim} position={[-4, 2, -3]} intensity={2.4} color={COLORS.glacier} />
      <pointLight ref={cursor} position={[0, 0.4, 3.2]} distance={9} decay={1.6} color={COLORS.amber} intensity={0} />
      {env}
    </>
  )
}
