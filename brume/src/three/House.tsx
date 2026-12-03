import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  CanvasTexture, Color, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, ShaderMaterial, Vector3,
} from 'three'
import { atmos } from './atmos'
import { noise } from './shaders/common'
import { GARDEN } from './terrain'
import { world } from '../lib/store'

/** Local → world for anything placed in the garden group. */
export function gardenToWorld(x: number, y: number, z: number) {
  const c = Math.cos(GARDEN.rot), s = Math.sin(GARDEN.rot)
  return new Vector3(GARDEN.x + x * c + z * s, GARDEN.y + y, GARDEN.z - x * s + z * c)
}

export const SPOTS = {
  tub: [-2.2, 0, 1.4] as const,
  sauna: [3.4, 0, 1.8] as const,
  chimney: [3.9, 2.75, 1.8] as const,
}

function woodTexture(base: string, line: string, boards = 14) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = base
  g.fillRect(0, 0, 256, 256)
  const w = 256 / boards
  for (let i = 0; i < boards; i++) {
    g.globalAlpha = 0.08 + Math.random() * 0.12
    g.fillStyle = Math.random() > 0.5 ? '#000' : '#fff'
    g.fillRect(i * w, 0, w, 256)
    g.globalAlpha = 1
    g.fillStyle = line
    g.fillRect(i * w, 0, 1.5, 256)
  }
  for (let k = 0; k < 400; k++) {
    g.globalAlpha = 0.05
    g.fillStyle = '#000'
    g.fillRect(Math.random() * 256, Math.random() * 256, 1, 6 + Math.random() * 30)
  }
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}

const waterFrag = /* glsl */ `
${noise}
uniform float uTime;
uniform float uHeat;
varying vec2 vUv;
void main(){
  vec2 p = vUv * 6.0;
  float c = fbm3(p + vec2(uTime * 0.4, -uTime * 0.3));
  float caust = pow(smoothstep(0.35, 0.75, c), 2.0);
  vec3 cool = vec3(0.30, 0.52, 0.52);
  vec3 hot  = vec3(1.25, 0.46, 0.20);
  vec3 col = mix(cool, hot, uHeat) * (0.9 + caust * 1.6);
  float r = length(vUv - 0.5) * 2.0;
  col *= 1.0 - r * 0.35;
  gl_FragColor = vec4(col * 1.6, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function House() {
  const m = useMemo(() => {
    const cladding = woodTexture('#2a2725', '#141210', 16)
    cladding.repeat.set(2.5, 1)
    const cedar = woodTexture('#7b5a40', '#3d2a1d', 10)
    const tubWood = woodTexture('#5a4030', '#2a1d14', 24)
    tubWood.repeat.set(3, 1)
    return {
      body: new MeshStandardMaterial({ map: cladding, roughness: 0.85, color: '#c9c4bd' }),
      roof: new MeshStandardMaterial({ color: '#1b1d1d', roughness: 0.6, metalness: 0.3 }),
      frame: new MeshStandardMaterial({ color: '#111312', roughness: 0.7 }),
      deck: new MeshStandardMaterial({ map: cedar, roughness: 0.9 }),
      tub: new MeshStandardMaterial({ map: tubWood, roughness: 0.85 }),
      sauna: new MeshStandardMaterial({ map: cedar, roughness: 0.8, color: '#d8c4b0' }),
      window: new MeshStandardMaterial({ color: '#000', emissive: new Color('#ffb36b'), emissiveIntensity: 3.2 }),
      windowDim: new MeshStandardMaterial({ color: '#000', emissive: new Color('#ff9a52'), emissiveIntensity: 1.4 }),
      plants: ['#33452f', '#46573a', '#5b6643', '#3a4d42'].map(
        (c) => new MeshStandardMaterial({ color: c, roughness: 0.95 }),
      ),
      water: new ShaderMaterial({
        uniforms: { uTime: atmos.uTime, uHeat: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: waterFrag,
      }),
    }
  }, [])

  useFrame((_, dt) => {
    const u = m.water.uniforms.uHeat
    u.value += (world.heat - u.value) * (1 - Math.exp(-dt * 3))
    m.window.emissiveIntensity = 3.2 + world.heat * 1.5
  })

  const plants = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number]; m: number }[] = []
    let k = 3
    const r = () => ((k = (k * 9301 + 49297) % 233280) / 233280)
    // a sheltering arc of shrubs behind and around the bath — each one a cluster of facets
    for (let i = 0; i < 30; i++) {
      const a = -0.4 + (i / 30) * Math.PI * 1.55
      const rad = 7.5 + r() * 2.2
      const cx = -1 + Math.cos(a + Math.PI) * rad
      const cz = Math.sin(a + Math.PI) * rad * 0.8 + 1
      const base = 0.6 + r() * 0.9
      const tall = r() > 0.75
      for (let j = 0; j < 3; j++) {
        const sx = base * (0.6 + r() * 0.5)
        const sy = sx * (tall ? 1.8 + r() : 0.9 + r() * 0.4)
        out.push({ p: [cx + (r() - 0.5) * base * 1.6, sy * 0.85, cz + (r() - 0.5) * base * 1.2], s: [sx, sy, sx * (0.8 + r() * 0.4)], m: Math.floor(r() * 4) })
      }
    }
    return out
  }, [])

  const [tx, , tz] = SPOTS.tub
  const [sx, , sz] = SPOTS.sauna

  return (
    <group position={[GARDEN.x, GARDEN.y, GARDEN.z]} rotation-y={GARDEN.rot}>
      {/* tiny house */}
      <group position={[1.6, 0, -4.6]}>
        <mesh material={m.body} position={[0, 1.6, 0]}>
          <boxGeometry args={[7.2, 3.2, 3]} />
        </mesh>
        <mesh material={m.roof} position={[0, 3.42, 0]} rotation-x={-0.12}>
          <boxGeometry args={[7.8, 0.16, 3.9]} />
        </mesh>
        {/* lit picture window */}
        <mesh material={m.frame} position={[-0.9, 1.6, 1.51]}>
          <boxGeometry args={[2.7, 1.95, 0.06]} />
        </mesh>
        <mesh material={m.window} position={[-0.9, 1.6, 1.55]}>
          <planeGeometry args={[2.5, 1.75]} />
        </mesh>
        {/* glazed door */}
        <mesh material={m.frame} position={[2.1, 1.15, 1.51]}>
          <boxGeometry args={[1.1, 2.3, 0.06]} />
        </mesh>
        <mesh material={m.windowDim} position={[2.1, 1.15, 1.55]}>
          <planeGeometry args={[0.92, 2.12]} />
        </mesh>
        <mesh material={m.window} position={[-3.61, 2.0, -0.3]} rotation-y={-Math.PI / 2}>
          <planeGeometry args={[0.7, 1.0]} />
        </mesh>
      </group>

      {/* terrace */}
      <mesh material={m.deck} position={[0.6, 0.1, -0.6]}>
        <boxGeometry args={[10, 0.2, 5.4]} />
      </mesh>

      {/* canopy (auvent) over the bath */}
      <group position={[tx, 0, tz]}>
        {[[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]].map(([x, z], i) => (
          <mesh key={i} material={m.frame} position={[x, 1.35, z]}>
            <boxGeometry args={[0.1, 2.7 + (z < 0 ? 0.25 : 0), 0.1]} />
          </mesh>
        ))}
        <mesh material={m.roof} position={[0, 2.82, 0]} rotation-x={0.07}>
          <boxGeometry args={[4.3, 0.1, 4.3]} />
        </mesh>
        {/* hot tub */}
        <mesh material={m.tub} position={[0, 0.55, 0]}>
          <cylinderGeometry args={[1.1, 1.1, 1.0, 40, 1, true]} />
        </mesh>
        <mesh material={m.water} position={[0, 0.98, 0]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[1.06, 40]} />
        </mesh>
        <mesh material={m.frame} position={[0, 1.04, 0]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[1.05, 1.16, 40]} />
        </mesh>
      </group>
      <pointLight position={[tx, 1.6, tz]} color="#ffb47a" intensity={14} distance={9} decay={1.6} />

      {/* barrel sauna */}
      <group position={[sx, 0, sz]} rotation-y={0.5}>
        <mesh material={m.sauna} position={[0, 1.15, 0]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[1.05, 1.05, 2.5, 32]} />
        </mesh>
        <mesh material={m.windowDim} position={[1.26, 1.15, 0]} rotation-y={Math.PI / 2}>
          <circleGeometry args={[0.38, 24]} />
        </mesh>
        <mesh material={m.frame} position={[0.5, 2.5, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 1.1, 10]} />
        </mesh>
      </group>

      {/* sheltering plants */}
      {plants.map((pl, i) => (
        <mesh key={i} material={m.plants[pl.m]} position={pl.p} scale={pl.s} rotation-y={i}>
          <icosahedronGeometry args={[1, 2]} />
        </mesh>
      ))}

      <pointLight position={[0.7, 1.8, -2.4]} color="#ffb06a" intensity={8} distance={10} decay={1.8} />
    </group>
  )
}
