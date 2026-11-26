import * as THREE from 'three'
import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { EffectComposer, Bloom, N8AO, DepthOfField, Vignette, Noise, ToneMapping, SMAA } from '@react-three/postprocessing'
import { ToneMappingMode, BlendFunction } from 'postprocessing'
import Street from './Street'
import Interior from './Interior'
import { DiningTable } from './Furniture'
import CameraRig from './CameraRig'
import { TABLES } from '../data/tables'
import { useStore, setState, getState, isBooked } from '../lib/store'
import { focus } from './input'
import { setAnisotropy } from './textures'

function Tables() {
  const hoverTable = useStore((s) => s.hoverTable)
  const focusTable = useStore((s) => s.focusTable)
  const nearby = useStore((s) => s.nearby)
  useStore((s) => s.reservations) // re-rendu quand une réservation est ajoutée
  const interactive = (p) => p === 'inside' || p === 'tour'
  return TABLES.map((t) => (
    <DiningTable
      key={t.id}
      t={t}
      booked={isBooked(t.id)}
      hovered={hoverTable === t.id || (nearby?.kind === 'table' && nearby.id === t.id)}
      selected={focusTable === t.id}
      onOver={(id) => {
        if (!interactive(getState().phase)) return
        setState({ hoverTable: id })
        document.body.style.cursor = 'pointer'
      }}
      onOut={(id) => {
        if (getState().hoverTable === id) setState({ hoverTable: null })
        document.body.style.cursor = ''
      }}
      onClick={(id) => {
        if (!interactive(getState().phase)) return
        document.body.style.cursor = ''
        setState({ phase: 'table', focusTable: id, hoverTable: null, menuOpen: null })
      }}
    />
  ))
}

function Setup({ quality }) {
  const { gl, scene } = useThree()
  useEffect(() => {
    setAnisotropy(Math.min(8, gl.capabilities.getMaxAnisotropy()))
    scene.fog = new THREE.FogExp2('#04060c', quality === 'low' ? 0.03 : 0.024)
    scene.background = new THREE.Color('#020308')
  }, [gl, scene, quality])
  return null
}

function Effects({ quality }) {
  const phase = useStore((s) => s.phase)
  if (new URLSearchParams(window.location.search).has('nofx')) return null
  const dof = quality === 'high' && ['table', 'seated', 'bar'].includes(phase)
  if (quality === 'low') {
    return (
      <EffectComposer multisampling={0} disableNormalPass>
        <Bloom mipmapBlur luminanceThreshold={1} intensity={0.8} radius={0.7} />
        <Vignette offset={0.3} darkness={0.75} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    )
  }
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO halfRes aoRadius={0.6} intensity={2.2} distanceFalloff={0.6} quality="medium" />
      <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.95} radius={0.72} />
      {dof ? <DepthOfField target={focus.target} focalLength={0.06} bokehScale={2.2} height={480} /> : <></>}
      <Vignette offset={0.28} darkness={0.78} />
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.22} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
    </EffectComposer>
  )
}

export default function Scene({ quality }) {
  return (
    <>
      <Setup quality={quality} />
      <CameraRig />
      {/* Environnement de reflets : sources douces chaudes + touches bleues et rouges */}
      <Environment resolution={quality === 'low' ? 64 : 128} frames={1}>
        <color attach="background" args={['#05060a']} />
        <Lightformer form="rect" intensity={2.5} color="#ff9a4a" position={[3, 2, -4]} scale={[4, 1, 1]} />
        <Lightformer form="rect" intensity={3} color="#ff2a50" position={[-4, 2, -2]} scale={[1, 6, 1]} />
        <Lightformer form="rect" intensity={2} color="#3f7bff" position={[0, 4, 6]} scale={[10, 1, 1]} />
        <Lightformer form="circle" intensity={1.5} color="#ffd2a0" position={[0, 5, 0]} scale={3} />
      </Environment>
      <Street quality={quality} />
      <Interior quality={quality} />
      <Tables />
      <Effects quality={quality} />
    </>
  )
}
