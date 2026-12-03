import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BackSide, Mesh, ShaderMaterial } from 'three'
import { atmos } from './atmos'
import { atmosphere, noise } from './shaders/common'

const vert = /* glsl */ `
varying vec3 vDir;
void main(){
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww; // pinned to the far plane
}`

const frag = /* glsl */ `
${noise}
${atmosphere}
varying vec3 vDir;
void main(){
  vec3 dir = normalize(vDir);
  vec3 col = skyColor(dir);
  // thin stratus bands lit by the low sun
  if (dir.y > 0.0) {
    vec2 uv = dir.xz / (dir.y + 0.06);
    float c = fbm5(uv * vec2(0.22, 1.4) + vec2(uTime * 0.004, 0.0));
    c = smoothstep(0.52, 0.82, c) * smoothstep(0.0, 0.05, dir.y) * (1.0 - smoothstep(0.18, 0.5, dir.y));
    float s = max(dot(dir, uSunDir), 0.0);
    vec3 lit = mix(srgb(vec3(0.20,0.26,0.28)), sunColor() * 1.4, pow(s, 6.0));
    col = mix(col, lit, c * 0.55);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function Sky() {
  const ref = useRef<Mesh>(null)
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { ...atmos },
        vertexShader: vert,
        fragmentShader: frag,
        side: BackSide,
        depthWrite: false,
      }),
    [],
  )
  useFrame(({ camera }) => ref.current?.position.copy(camera.position))
  return (
    <mesh ref={ref} material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[1500, 48, 24]} />
    </mesh>
  )
}
