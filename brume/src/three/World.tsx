import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { prefersReducedMotion, quality } from '../lib/device'
import { world } from '../lib/store'
import { atmos } from './atmos'
import { Sky } from './Sky'
import { Sea } from './Sea'
import { Terrain } from './Terrain'
import { Grass } from './Grass'
import { House, gardenToWorld, SPOTS } from './House'
import { Steam } from './Steam'
import { Mist } from './Mist'
import { Veil } from './Veil'
import { CameraRig } from './CameraRig'

export function World() {
  const hi = quality === 'high'
  const tubSteam = useMemo(() => gardenToWorld(SPOTS.tub[0], 1.05, SPOTS.tub[2]), [])
  const chimney = useMemo(() => gardenToWorld(SPOTS.chimney[0], SPOTS.chimney[1], SPOTS.chimney[2]), [])

  useFrame((state, dt) => {
    if (!prefersReducedMotion) atmos.uTime.value += Math.min(dt, 0.05)
    else atmos.uTime.value = 14
    // light warms along the passage, then follows the Rituel slider
    const warm = Math.max(world.passage * 0.35, world.heat)
    const k = prefersReducedMotion ? 1 : 1 - Math.exp(-dt * 3)
    atmos.uWarm.value += (warm - atmos.uWarm.value) * k
    atmos.uMist.value += (1 - world.heat * 0.45 - atmos.uMist.value) * k
    if (!world.sceneReady && state.clock.elapsedTime > 0.2) world.sceneReady = true
  })

  return (
    <>
      <fogExp2 attach="fog" args={['#53625f', 0.0026]} />
      <hemisphereLight args={['#5b7880', '#2e2a26', 0.8]} />
      <directionalLight position={[-55, 30, -78]} color="#ffb37a" intensity={2.2} />
      <CameraRig />
      <Sky />
      <Sea />
      <Terrain />
      {hi && <Grass count={34000} />}
      <House />
      <Steam origin={tubSteam} count={hi ? 1100 : 320} radius={1.0} rise={17} size={1.9} opacity={0.75} />
      <Steam origin={chimney} count={hi ? 260 : 90} radius={0.1} rise={10} size={1.1} opacity={0.5} />
      <Mist layers={hi ? 4 : 2} />
      <Veil />
    </>
  )
}
