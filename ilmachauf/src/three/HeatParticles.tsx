import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { stage } from '../lib/stage'

const vert = /* glsl */ `
uniform float uTime, uPixel;
attribute float aSeed;
varying float vA;
void main(){
  float life = fract(aSeed * 7.13 + uTime * (0.05 + aSeed * 0.05));
  vec3 p = position;
  p.y += life * 4.2;
  p.x += sin(uTime * 0.7 + aSeed * 40.0) * 0.12 * life;
  p.z += cos(uTime * 0.5 + aSeed * 23.0) * 0.12 * life;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uPixel * (1.5 + aSeed * 3.5) * (6.0 / -mv.z);
  vA = smoothstep(0.0, 0.15, life) * (1.0 - smoothstep(0.55, 1.0, life));
}`
const frag = /* glsl */ `
uniform float uOpacity;
varying float vA;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vec3(1.0, 0.6, 0.3) * 1.4, a * vA * uOpacity);
}`

export function HeatParticles({ count = 360 }: { count?: number }) {
  const { geo, mat } = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const r = 0.3 + Math.random() * 1.1
      const a = Math.random() * Math.PI * 2
      pos.set([Math.cos(a) * r, -1.9 + Math.random() * 0.4, Math.sin(a) * r * 0.7], i * 3)
      seed[i] = Math.random()
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    const mat = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      uniforms: { uTime: { value: 0 }, uPixel: { value: 1 }, uOpacity: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    return { geo, mat }
  }, [count])

  useFrame((s) => {
    mat.uniforms.uTime.value = s.clock.elapsedTime
    mat.uniforms.uPixel.value = s.gl.getPixelRatio()
    mat.uniforms.uOpacity.value = 0.55 * stage.heroIn * (1 - stage.explode * 0.7)
  })
  return <points geometry={geo} material={mat} frustumCulled={false} />
}
