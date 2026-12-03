import { useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, ShaderMaterial } from 'three'
import { atmos } from './atmos'
import { noise } from './shaders/common'
import { world } from '../lib/store'
import { palette } from '../lib/tokens'

/**
 * Screen-space quad: a dark legibility veil and the fbm "mist dissolve"
 * used to hand the scene over to the editorial sections.
 */
const frag = /* glsl */ `
${noise}
uniform float uTime;
uniform float uVeil;
uniform float uDissolve;
uniform float uAspect;
uniform vec3 uColor;
uniform vec3 uMistColor;
varying vec2 vUv;
void main(){
  vec2 p = vec2(vUv.x * uAspect, vUv.y) * 2.4;
  float n = fbm5(p + vec2(uTime * 0.02, -uTime * 0.035));
  float front = uDissolve * 1.45 - 0.25 + (1.0 - vUv.y) * 0.3;
  float m = smoothstep(n - 0.1, n + 0.05, front);
  float edge = smoothstep(n - 0.18, n - 0.02, front) - m;
  float a = max(uVeil, m);
  vec3 col = mix(uColor, uMistColor, clamp(edge, 0.0, 1.0) * 0.55);
  gl_FragColor = vec4(col, clamp(a + edge * 0.4, 0.0, 1.0));
  #include <colorspace_fragment>
}`

export function Veil() {
  const { size } = useThree()
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTime: atmos.uTime,
          uVeil: { value: 0 },
          uDissolve: { value: 0 },
          uAspect: { value: 1 },
          uColor: { value: new Color(palette.night) },
          uMistColor: { value: new Color(palette.mist) },
        },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: frag,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    [],
  )
  const cold = useMemo(() => new Color(palette.night), [])
  const hot = useMemo(() => new Color(palette.nightHot), [])
  useFrame((_, dt) => {
    const u = mat.uniforms
    u.uVeil.value += (world.veil - u.uVeil.value) * (1 - Math.exp(-dt * 6))
    u.uDissolve.value += (world.dissolve - u.uDissolve.value) * (1 - Math.exp(-dt * 8))
    u.uAspect.value = size.width / size.height
    u.uColor.value.copy(cold).lerp(hot, world.heat)
  })
  return (
    <mesh material={mat} frustumCulled={false} renderOrder={1000}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  )
}
