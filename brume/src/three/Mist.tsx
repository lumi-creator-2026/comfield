import { useMemo } from 'react'
import { DoubleSide, ShaderMaterial } from 'three'
import { atmos } from './atmos'
import { atmosphere, noise } from './shaders/common'

/** Volumetric-looking brume: stacked fbm sheets hugging the ground + drifting veils. */

const vert = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;
void main(){
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

const frag = /* glsl */ `
${noise}
${atmosphere}
uniform float uDensity;
uniform float uSeed;
uniform float uScale;
varying vec2 vUv;
varying vec3 vWorld;
void main(){
  vec2 p = vWorld.xz * uScale + vec2(uTime * 0.018, uTime * 0.006) + uSeed;
  float n = fbm5(p + fbm3(p * 0.7 - uTime * 0.01) * 1.4);
  float a = smoothstep(0.38, 0.85, n);
  // fade at sheet borders and close to the camera (no hard intersections)
  vec2 e = smoothstep(0.0, 0.22, vUv) * smoothstep(0.0, 0.22, 1.0 - vUv);
  float dist = length(vWorld - cameraPosition);
  a *= e.x * e.y * smoothstep(6.0, 30.0, dist) * uDensity * uMist;
  if (a < 0.002) discard;
  vec3 dir = normalize(vWorld - cameraPosition);
  float s = max(dot(dir, uSunDir), 0.0);
  vec3 mistCol = mix(srgb(vec3(0.62, 0.69, 0.70)) * 0.5, sunColor() * 0.8, pow(s, 6.0) * 0.7);
  mistCol = mix(mistCol, srgb(vec3(0.95, 0.62, 0.45)) * 0.7, uWarm * 0.7);
  gl_FragColor = vec4(mistCol, a * 0.42);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

const SHEETS = [
  { y: 0.9, x: 40, z: -110, w: 260, d: 420, density: 0.85, scale: 0.035 },
  { y: 2.6, x: 50, z: -140, w: 240, d: 380, density: 0.6, scale: 0.022 },
  { y: 5.5, x: 70, z: -230, w: 300, d: 360, density: 0.45, scale: 0.015 },
  { y: 1.6, x: -120, z: -260, w: 400, d: 500, density: 0.5, scale: 0.012 },
]

export function Mist({ layers = SHEETS.length }: { layers?: number }) {
  const mats = useMemo(
    () =>
      SHEETS.slice(0, layers).map(
        (s, i) =>
          new ShaderMaterial({
            uniforms: { ...atmos, uDensity: { value: s.density }, uSeed: { value: i * 17.3 }, uScale: { value: s.scale } },
            vertexShader: vert,
            fragmentShader: frag,
            transparent: true,
            depthWrite: false,
            side: DoubleSide,
          }),
      ),
    [layers],
  )
  return (
    <group>
      {SHEETS.slice(0, layers).map((s, i) => (
        <mesh key={i} material={mats[i]} position={[s.x, s.y, s.z]} rotation-x={-Math.PI / 2} renderOrder={6 + i}>
          <planeGeometry args={[s.w, s.d, 1, 1]} />
        </mesh>
      ))}
    </group>
  )
}
