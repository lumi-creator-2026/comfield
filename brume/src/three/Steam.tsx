import { useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, BufferAttribute, BufferGeometry, NormalBlending, PerspectiveCamera, ShaderMaterial, Vector3 } from 'three'
import { atmos } from './atmos'
import { atmosphere, noise } from './shaders/common'
import { world } from '../lib/store'

/** Steam rising from the bath — particles driven entirely on the GPU. */

const vert = /* glsl */ `
${noise}
uniform float uTime;
uniform float uHeat;
uniform vec3 uOrigin;
uniform float uRadius;
uniform float uRise;
uniform float uSize;
uniform float uPx;
attribute vec4 aRand;
varying float vAlpha;
varying float vSeed;
varying vec3 vWorld;
void main(){
  float speed = 0.045 + aRand.w * 0.04;
  float life = fract(uTime * speed * (0.8 + uHeat * 0.6) + aRand.w * 7.13);
  vec3 pos = uOrigin + vec3(aRand.x, 0.0, aRand.z) * uRadius;
  float h = life * uRise * (0.75 + 0.6 * uHeat);
  pos.y += h;
  float n1 = vnoise(vec2(aRand.w * 11.0, uTime * 0.18 + life * 2.0)) - 0.5;
  float n2 = vnoise(vec2(uTime * 0.14 + life * 2.4, aRand.w * 23.0)) - 0.5;
  pos.x += (n1 * 2.2 + life * life * 1.6) * h * 0.32;
  pos.z += (n2 * 2.2 - life * life * 0.4) * h * 0.32;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = mix(0.5, 3.4, life) * (0.75 + aRand.y * 0.5) * uSize;
  gl_PointSize = min(size * uPx / -mv.z, 512.0);
  // fade particles that come too close to the lens (no grey blobs)
  float near = smoothstep(3.0, 11.0, -mv.z);
  vAlpha = smoothstep(0.0, 0.1, life) * (1.0 - smoothstep(0.35, 1.0, life)) * near;
  vSeed = aRand.w;
  vWorld = pos;
}`

const frag = /* glsl */ `
${noise}
${atmosphere}
uniform float uHeat;
uniform float uOpacity;
varying float vAlpha;
varying float vSeed;
varying vec3 vWorld;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c);
  float soft = smoothstep(0.5, 0.0, r);
  float n = fbm3(gl_PointCoord * 2.6 + vSeed * 31.0 + uTime * 0.05);
  float a = soft * soft * (0.35 + 0.65 * n) * vAlpha * uOpacity * (0.55 + 0.6 * uHeat);
  if (a < 0.003) discard;
  vec3 cool = srgb(vec3(0.80, 0.84, 0.83));
  vec3 warm = srgb(vec3(1.0, 0.74, 0.56));
  // lit from below by the warm bath, brighter at the base of the plume
  vec3 col = mix(cool, warm, 0.35 + uHeat * 0.6) * (0.75 + 0.35 * uHeat);
  col = applyFog(col, vWorld, cameraPosition);
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

type Props = { origin: Vector3; count: number; radius?: number; rise?: number; size?: number; opacity?: number; additive?: boolean }

export function Steam({ origin, count, radius = 0.8, rise = 9, size = 1, opacity = 0.5, additive = false }: Props) {
  const { size: vp, camera, gl } = useThree()
  const geo = useMemo(() => {
    const g = new BufferGeometry()
    const r = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random())
      r[i * 4] = Math.cos(a) * d
      r[i * 4 + 1] = Math.random()
      r[i * 4 + 2] = Math.sin(a) * d
      r[i * 4 + 3] = Math.random()
    }
    g.setAttribute('aRand', new BufferAttribute(r, 4))
    g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3))
    return g
  }, [count])
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          ...atmos,
          uHeat: { value: 0 },
          uOrigin: { value: origin },
          uRadius: { value: radius },
          uRise: { value: rise },
          uSize: { value: size },
          uPx: { value: 1000 },
          uOpacity: { value: opacity },
        },
        vertexShader: vert,
        fragmentShader: frag,
        transparent: true,
        depthWrite: false,
        blending: additive ? AdditiveBlending : NormalBlending,
      }),
    [origin, radius, rise, size, opacity, additive],
  )
  useFrame((_, dt) => {
    const cam = camera as PerspectiveCamera
    mat.uniforms.uPx.value = (vp.height * gl.getPixelRatio()) / (2 * Math.tan((cam.fov * Math.PI) / 360))
    mat.uniforms.uHeat.value += (world.heat - mat.uniforms.uHeat.value) * (1 - Math.exp(-dt * 3))
  })
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />
}
