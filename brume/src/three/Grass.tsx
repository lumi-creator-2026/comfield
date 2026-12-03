import { useMemo } from 'react'
import {
  DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, ShaderMaterial,
} from 'three'
import { atmos } from './atmos'
import { atmosphere, noise } from './shaders/common'
import { GARDEN, duneMask, heightAt, shore } from './terrain'

/** Marram grass (oyats) — instanced blades, swayed by the sea wind in the vertex shader. */

const vert = /* glsl */ `
${noise}
uniform float uTime;
attribute vec3 aOffset;
attribute vec4 aParams; // rot, height, lean, tone
varying float vH;
varying float vTone;
varying vec3 vWorld;
void main(){
  vec3 p = position;
  float h = p.y;
  p.y *= aParams.y;
  float c = cos(aParams.x), s = sin(aParams.x);
  p = vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z);
  // gusts travelling inland from the sea (+x)
  float gust = vnoise(vec2(aOffset.x * 0.04 - uTime * 0.55, aOffset.z * 0.04));
  float wind = sin(uTime * 1.6 + aOffset.x * 0.18 + aOffset.z * 0.07) * 0.25 + gust * 1.1;
  float bend = (aParams.z + wind * 0.55) * h * h * aParams.y;
  p.x += bend;
  p.z += bend * 0.25 + sin(uTime * 2.3 + aOffset.z) * 0.05 * h;
  p.y -= abs(bend) * 0.35 * h;
  vec3 w = aOffset + p;
  vH = h;
  vTone = aParams.w;
  vWorld = w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`

const frag = /* glsl */ `
${noise}
${atmosphere}
varying float vH;
varying float vTone;
varying vec3 vWorld;
void main(){
  vec3 base = srgb(vec3(0.22, 0.24, 0.17));
  vec3 tip  = mix(srgb(vec3(0.70, 0.66, 0.48)), srgb(vec3(0.55, 0.58, 0.40)), vTone);
  vec3 col = mix(base, tip, smoothstep(0.0, 1.0, vH)) * 0.75;
  vec3 V = normalize(cameraPosition - vWorld);
  // translucency: backlit by the low sun
  float back = pow(max(dot(-V, uSunDir), 0.0), 5.0);
  col *= mix(srgb(vec3(0.30,0.38,0.40)), vec3(1.0), 0.5) + sunColor() * (0.55 + back * 2.2 * vH);
  col = applyFog(col, vWorld, cameraPosition);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

function bladeGeometry() {
  const SEG = 4
  const pos: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= SEG; i++) {
    const y = i / SEG
    const w = 0.045 * (1 - y * 0.92)
    pos.push(-w, y, 0, w, y, 0)
  }
  for (let i = 0; i < SEG; i++) {
    const a = i * 2
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
  }
  return { pos: new Float32Array(pos), idx }
}

let seed = 7
const rand = () => {
  seed = (seed * 16807) % 2147483647
  return (seed - 1) / 2147483646
}

export function Grass({ count = 32000 }: { count?: number }) {
  const geo = useMemo(() => {
    const blade = bladeGeometry()
    const g = new InstancedBufferGeometry()
    g.setAttribute('position', new BufferAttribute(blade.pos, 3))
    g.setIndex(blade.idx)
    const off = new Float32Array(count * 3)
    const par = new Float32Array(count * 4)
    let n = 0, guard = 0
    while (n < count && guard++ < count * 20) {
      const z = 70 - rand() * 300
      const x = shore(z) + 8 + rand() * 72
      const e = duneMask(x, z)
      const gd = Math.hypot(x - GARDEN.x, z - GARDEN.z)
      if (gd < 15) continue
      if (rand() > e * 0.9 + 0.04) continue
      const clump = 6 + Math.floor(rand() * 18)
      for (let k = 0; k < clump && n < count; k++) {
        const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 0.75
        const bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r
        off[n * 3] = bx
        off[n * 3 + 1] = heightAt(bx, bz) - 0.05
        off[n * 3 + 2] = bz
        par[n * 4] = rand() * Math.PI
        par[n * 4 + 1] = 0.55 + rand() * 0.75
        par[n * 4 + 2] = 0.15 + rand() * 0.3
        par[n * 4 + 3] = rand()
        n++
      }
    }
    g.setAttribute('aOffset', new InstancedBufferAttribute(off, 3))
    g.setAttribute('aParams', new InstancedBufferAttribute(par, 4))
    g.instanceCount = n
    return g
  }, [count])
  const mat = useMemo(
    () =>
      new ShaderMaterial({ uniforms: { ...atmos }, vertexShader: vert, fragmentShader: frag, side: DoubleSide }),
    [],
  )
  return <mesh geometry={geo} material={mat} frustumCulled={false} />
}
